import fs from 'node:fs';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import type { CookList, RecipeDetail, RecipeList } from '@mes-recettes/shared';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { recipes, users } from '../src/db/schema';
import { DEMO_RECIPES } from '../src/demo/seed';
import type { AuthConfig } from '../src/env';
import { hashPassword } from '../src/lib/password';
import type { FetchFn } from '../src/lib/safeFetch';
import {
  createDemoAccount,
  DEMO_TTL_MS,
  MAX_ACTIVE_DEMO_ACCOUNTS,
  MAX_DEMO_RECIPES,
  purgeExpiredDemoAccounts,
} from '../src/services/demo';
import { bootstrapAdmin } from '../src/services/users';
import { createTestContext, FAKE_JPEG, jsonRequest, sessionHeaders, withSession } from './helpers';

const auth: AuthConfig = { enabled: true, sessionSecret: 'x'.repeat(32), secureCookie: false };
const ADMIN = { email: 'admin@example.fr', password: 'mot-de-passe-admin' };
let adminHash: string;

beforeAll(async () => {
  adminHash = await hashPassword(ADMIN.password);
});

const CURRY_URL = 'https://jow.fr/fr/recipes/poulet-au-curry-89y06dxjhfua0twu16x5';
const curryHtml = fs.readFileSync(
  path.join(import.meta.dirname, 'fixtures/jow/poulet-au-curry-89y06dxjhfua0twu16x5.html'),
);
const fakeJow = vi.fn<FetchFn>(
  async () => new Response(curryHtml, { headers: { 'content-type': 'text/html; charset=utf-8' } }),
);

/** Démo active, administrateur initialisé avec une recette privée. */
async function setup(options: { demoEnabled?: boolean } = {}) {
  const context = createTestContext({
    auth,
    demoEnabled: options.demoEnabled ?? true,
    fetch: fakeJow,
  });
  bootstrapAdmin(context.db, { email: ADMIN.email, passwordHash: adminHash });
  const login = await context.app.request('/api/auth/login', jsonRequest('POST', ADMIN));
  const admin = sessionHeaders(login);
  const res = await context.app.request(
    '/api/recipes',
    withSession(
      jsonRequest('POST', { title: 'Recette secrète', servings: 2, ingredients: [] }),
      admin,
    ),
  );
  expect(res.status).toBe(201);
  return { ...context, admin };
}

type App = Awaited<ReturnType<typeof setup>>['app'];

async function startDemo(app: App): Promise<RequestInit> {
  const res = await app.request('/api/auth/demo', { method: 'POST' });
  expect(res.status).toBe(201);
  return sessionHeaders(res);
}

describe('démo publique (spec § 18.5)', () => {
  it('crée un compte jetable rempli de la bibliothèque d’exemple, sans la bibliothèque réelle', async () => {
    const { app } = await setup();
    const demo = await startDemo(app);

    const me = (await (await app.request('/api/auth/me', demo)).json()) as {
      demoEnabled: boolean;
      user: { isDemo: boolean; isAdmin: boolean; email: string | null };
    };
    expect(me.demoEnabled).toBe(true);
    expect(me.user).toMatchObject({ isDemo: true, isAdmin: false, email: null });

    const list = (await (await app.request('/api/recipes', demo)).json()) as RecipeList;
    expect(list.total).toBe(DEMO_RECIPES.length);
    expect(list.items[0]?.title).toBe(DEMO_RECIPES[0]?.title);
    expect(list.items.map((r) => r.title)).not.toContain('Recette secrète');

    const cooks = (await (await app.request('/api/cooks', demo)).json()) as CookList;
    expect(cooks.items.length).toBeGreaterThan(0);

    // Ingrédients analysés comme une saisie normale (quantité, unité, nom).
    const dahl = list.items.find((r) => r.title === 'Dahl de lentilles corail')!;
    const detail = (await (
      await app.request(`/api/recipes/${dahl.id}`, demo)
    ).json()) as RecipeDetail;
    expect(detail.ingredients[0]).toMatchObject({ quantity: 250, unit: 'g' });
    expect(detail.tags.map((t) => t.name)).toContain('Végétarien');
  });

  it('donne à chaque visiteur son propre compte', async () => {
    const { app } = await setup();
    const first = await startDemo(app);
    const second = await startDemo(app);

    const list = (await (await app.request('/api/recipes', first)).json()) as RecipeList;
    const target = list.items[0]!;
    const res = await app.request(
      `/api/recipes/${target.id}`,
      withSession({ method: 'DELETE' }, first),
    );
    expect(res.status).toBe(204);

    const other = (await (await app.request('/api/recipes', second)).json()) as RecipeList;
    expect(other.total).toBe(DEMO_RECIPES.length);
  });

  it('n’existe pas quand la démo est désactivée', async () => {
    const { app } = await setup({ demoEnabled: false });
    expect((await app.request('/api/auth/demo', { method: 'POST' })).status).toBe(404);
    expect(await (await app.request('/api/auth/me')).json()).toMatchObject({ demoEnabled: false });
  });

  it('refuse les actions sensibles aux comptes de démonstration', async () => {
    const { app } = await setup();
    const demo = await startDemo(app);

    const password = await app.request(
      '/api/auth/password',
      withSession(
        jsonRequest('POST', { currentPassword: 'x', newPassword: 'un-mot-de-passe-long' }),
        demo,
      ),
    );
    expect(password.status).toBe(403);
    expect(await password.json()).toMatchObject({ error: { code: 'DEMO_RESTRICTED' } });

    expect(
      (await app.request('/api/invitations', withSession({ method: 'POST' }, demo))).status,
    ).toBe(403);
  });

  it('accepte l’import d’un lien Jow', async () => {
    const { app } = await setup();
    const demo = await startDemo(app);
    const res = await app.request(
      '/api/imports/preview',
      withSession(jsonRequest('POST', { url: CURRY_URL }), demo),
    );
    expect(res.status).toBe(200);
  });

  it('limite le nombre de recettes d’un compte de démonstration', async () => {
    const { app, db } = await setup();
    const demo = await startDemo(app);
    const me = (await (await app.request('/api/auth/me', demo)).json()) as { user: { id: number } };
    const now = new Date().toISOString();
    const missing = MAX_DEMO_RECIPES - DEMO_RECIPES.length;
    db.insert(recipes)
      .values(
        Array.from({ length: missing }, (_, i) => ({
          userId: me.user.id,
          title: `Recette ${i}`,
          searchText: `recette ${i}`,
          createdAt: now,
          updatedAt: now,
        })),
      )
      .run();

    const res = await app.request(
      '/api/recipes',
      withSession(jsonRequest('POST', { title: 'Une de trop', servings: 2 }), demo),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: { code: 'DEMO_RESTRICTED' } });
  });

  it('refuse de nouveaux comptes au-delà de la capacité', async () => {
    const { app, db } = await setup();
    const now = new Date().toISOString();
    db.insert(users)
      .values(
        Array.from({ length: MAX_ACTIVE_DEMO_ACCOUNTS }, () => ({
          name: 'Visiteur',
          isDemo: true,
          createdAt: now,
        })),
      )
      .run();
    const res = await app.request('/api/auth/demo', { method: 'POST' });
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: { code: 'DEMO_FULL' } });
  });

  it('limite la création de comptes par adresse IP', async () => {
    const { app } = await setup();
    const fromIp = { method: 'POST', headers: { 'x-forwarded-for': '203.0.113.7' } };
    for (let i = 0; i < 5; i++) {
      expect((await app.request('/api/auth/demo', fromIp)).status).toBe(201);
    }
    expect((await app.request('/api/auth/demo', fromIp)).status).toBe(429);
  });

  it('supprime les comptes expirés avec leurs données et leurs images', async () => {
    const { app, db, images, admin } = await setup();
    const demo = await startDemo(app);

    // Une photo envoyée par le visiteur et rattachée à une recette.
    const form = new FormData();
    form.append('file', new File([FAKE_JPEG], 'photo.jpg', { type: 'image/jpeg' }));
    const upload = await app.request(
      '/api/images',
      withSession({ method: 'POST', body: form }, demo),
    );
    const { imagePath } = (await upload.json()) as { imagePath: string };
    await app.request(
      '/api/recipes',
      withSession(jsonRequest('POST', { title: 'Avec photo', servings: 2, imagePath }), demo),
    );
    expect(images.exists(imagePath)).toBe(true);

    // Compte récent : conservé.
    expect(await purgeExpiredDemoAccounts(db, images)).toBe(0);

    const later = new Date(Date.now() + DEMO_TTL_MS + 60_000);
    expect(await purgeExpiredDemoAccounts(db, images, later)).toBe(1);
    expect(images.exists(imagePath)).toBe(false);
    expect((await app.request('/api/recipes', demo)).status).toBe(401);
    expect(db.select().from(users).where(eq(users.isDemo, true)).all()).toHaveLength(0);

    // La bibliothèque réelle n'est pas touchée.
    const real = (await (await app.request('/api/recipes', admin)).json()) as RecipeList;
    expect(real.items.map((r) => r.title)).toEqual(['Recette secrète']);
  });

  it('« Quitter la démo » supprime le compte tout de suite', async () => {
    const { app, db } = await setup();
    const demo = await startDemo(app);
    expect(
      (await app.request('/api/auth/logout', withSession({ method: 'POST' }, demo))).status,
    ).toBe(204);
    expect(db.select().from(users).where(eq(users.isDemo, true)).all()).toHaveLength(0);
  });

  it('ne purge jamais un compte ordinaire', async () => {
    const { db, images } = await setup();
    createDemoAccount(db, new Date(Date.now() - 2 * DEMO_TTL_MS));
    const later = new Date(Date.now() + 10 * DEMO_TTL_MS);
    expect(await purgeExpiredDemoAccounts(db, images, later)).toBe(1);
    expect(
      db
        .select()
        .from(users)
        .all()
        .map((u) => u.isAdmin),
    ).toEqual([true]);
  });
});
