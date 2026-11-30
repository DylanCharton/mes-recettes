import type { CreatedInvitation, RecipeDetail, ShoppingList } from '@mes-recettes/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type { AuthConfig } from '../src/env';
import { hashPassword } from '../src/lib/password';
import { bootstrapAdmin } from '../src/services/users';
import { createTestContext, jsonRequest, sessionHeaders, withSession } from './helpers';

type App = ReturnType<typeof createTestContext>['app'];

async function createRecipe(app: App, title: string, ingredients: string[], servings = 2) {
  const res = await app.request(
    '/api/recipes',
    jsonRequest('POST', { title, servings, ingredients: ingredients.map((text) => ({ text })) }),
  );
  expect(res.status).toBe(201);
  return (await res.json()) as RecipeDetail;
}

const getList = async (app: App) =>
  (await (await app.request('/api/shopping-list')).json()) as ShoppingList;

const add = (app: App, body: object) =>
  app.request('/api/shopping-list/recipes', jsonRequest('POST', body));

const linesOf = (list: ShoppingList) =>
  Object.fromEntries(
    list.groups.map((g) => [g.ingredientName, g.lines.map((l) => l.label).join(' · ')]),
  );

describe('API /api/shopping-list (CA-F9)', () => {
  it('fusionne les ingrédients de plusieurs recettes et met à l’échelle', async () => {
    const { app } = createTestContext();
    const a = await createRecipe(app, 'Curry', ['200 g de carottes', '150 g de riz', 'sel']);
    const b = await createRecipe(app, 'Soupe', ['300 g de carottes', '2 carottes', 'sel'], 4);

    const added = await add(app, { recipeId: a.id, servings: 4 });
    expect(added.status).toBe(201);
    // Le client lit le corps de la réponse : il doit contenir la liste, pas être vide.
    expect(((await added.json()) as ShoppingList).recipes).toHaveLength(1);
    expect((await add(app, { recipeIds: [b.id] })).status).toBe(201);

    const list = await getList(app);
    expect(list.recipes).toMatchObject([
      { recipeId: a.id, title: 'Curry', servings: 4 },
      { recipeId: b.id, title: 'Soupe', servings: 4 },
    ]);
    expect(linesOf(list)).toMatchObject({ Carottes: '700 g · 2', Riz: '300 g' });
    const salt = list.groups.find((g) => /sel/i.test(g.ingredientName))!;
    expect(salt.lines).toHaveLength(1);
  });

  it('recalcule quand on change les portions ou retire une recette', async () => {
    const { app } = createTestContext();
    const a = await createRecipe(app, 'Curry', ['200 g de riz']);
    await add(app, { recipeId: a.id });
    const [entry] = (await getList(app)).recipes;

    await app.request(
      `/api/shopping-list/recipes/${entry!.id}`,
      jsonRequest('PATCH', { servings: 3 }),
    );
    expect(linesOf(await getList(app))).toEqual({ Riz: '300 g' });

    const res = await app.request(`/api/shopping-list/recipes/${entry!.id}`, { method: 'DELETE' });
    expect(res.status).toBe(204);
    expect((await getList(app)).groups).toEqual([]);
  });

  it('refuse une recette inconnue sans rien ajouter', async () => {
    const { app } = createTestContext();
    const a = await createRecipe(app, 'Curry', ['200 g de riz']);
    expect((await add(app, { recipeIds: [a.id, 9999] })).status).toBe(404);
    expect((await getList(app)).recipes).toEqual([]);
  });

  it('coche, gère les articles libres, retire les cochés puis vide la liste', async () => {
    const { app } = createTestContext();
    const a = await createRecipe(app, 'Curry', ['200 g de riz']);
    const b = await createRecipe(app, 'Pâtes', ['250 g de pâtes']);
    await add(app, { recipeIds: [a.id, b.id] });

    const riz = (await getList(app)).groups.find((g) => g.ingredientName === 'Riz')!.lines[0]!;
    const put = await app.request(`/api/shopping-list/checks/${encodeURIComponent(riz.key)}`, {
      method: 'PUT',
    });
    expect(put.status).toBe(204);

    const item = await app.request(
      '/api/shopping-list/items',
      jsonRequest('POST', { label: '  Papier   cuisson ' }),
    );
    expect(await item.json()).toMatchObject({ label: 'Papier cuisson', checked: false });
    const { id } = (await getList(app)).manualItems[0]!;
    await app.request(`/api/shopping-list/items/${id}`, jsonRequest('PATCH', { checked: true }));
    await app.request('/api/shopping-list/items', jsonRequest('POST', { label: 'Éponges' }));

    let list = await getList(app);
    expect(list.groups.find((g) => g.ingredientName === 'Riz')!.lines[0]!.checked).toBe(true);

    list = (await (
      await app.request('/api/shopping-list/clear-checked', { method: 'POST' })
    ).json()) as ShoppingList;
    expect(list.recipes.map((r) => r.title)).toEqual(['Pâtes']);
    expect(list.manualItems.map((i) => i.label)).toEqual(['Éponges']);
    expect(list.groups.flatMap((g) => g.lines).every((l) => !l.checked)).toBe(true);

    expect((await app.request('/api/shopping-list', { method: 'DELETE' })).status).toBe(204);
    expect(await getList(app)).toEqual({ recipes: [], groups: [], pantry: [], manualItems: [] });
  });

  it('suit la suppression d’une recette et refuse une clé de ligne invalide', async () => {
    const { app } = createTestContext();
    const a = await createRecipe(app, 'Curry', ['200 g de riz']);
    await add(app, { recipeId: a.id });
    await app.request(`/api/recipes/${a.id}`, { method: 'DELETE' });
    expect((await getList(app)).recipes).toEqual([]);

    const res = await app.request('/api/shopping-list/checks/nimporte', { method: 'PUT' });
    expect(res.status).toBe(400);
  });
});

describe('liste de courses et comptes (§ 18.4)', () => {
  const auth: AuthConfig = { enabled: true, sessionSecret: 'x'.repeat(32), secureCookie: false };
  const ADMIN = { email: 'admin@example.fr', password: 'mot-de-passe-admin' };
  let adminHash: string;
  beforeAll(async () => {
    adminHash = await hashPassword(ADMIN.password);
  });

  it('isole la liste, les articles et les recettes ajoutables de chaque compte', async () => {
    const { app, db } = createTestContext({ auth });
    bootstrapAdmin(db, { email: ADMIN.email, passwordHash: adminHash });
    const admin = sessionHeaders(await app.request('/api/auth/login', jsonRequest('POST', ADMIN)));
    const { token } = (await (
      await app.request('/api/invitations', withSession({ method: 'POST' }, admin))
    ).json()) as CreatedInvitation;
    const friend = sessionHeaders(
      await app.request(
        `/api/auth/invitations/${token}/accept`,
        jsonRequest('POST', {
          name: 'Camille',
          email: 'camille@example.fr',
          password: 'mot-de-passe-ami',
        }),
      ),
    );

    const recipe = (await (
      await app.request(
        '/api/recipes',
        withSession(
          jsonRequest('POST', {
            title: 'Curry',
            servings: 2,
            ingredients: [{ text: '200 g de riz' }],
          }),
          admin,
        ),
      )
    ).json()) as RecipeDetail;
    await app.request(
      '/api/shopping-list/recipes',
      withSession(jsonRequest('POST', { recipeId: recipe.id }), admin),
    );
    await app.request(
      '/api/shopping-list/items',
      withSession(jsonRequest('POST', { label: 'Café' }), admin),
    );
    const adminList = (await (
      await app.request('/api/shopping-list', admin)
    ).json()) as ShoppingList;

    // Le second compte ne voit rien, ne peut ni ajouter la recette ni toucher aux articles.
    const friendList = (await (
      await app.request('/api/shopping-list', friend)
    ).json()) as ShoppingList;
    expect(friendList).toEqual({ recipes: [], groups: [], pantry: [], manualItems: [] });
    const steal = await app.request(
      '/api/shopping-list/recipes',
      withSession(jsonRequest('POST', { recipeId: recipe.id }), friend),
    );
    expect(steal.status).toBe(404);
    const patch = await app.request(
      `/api/shopping-list/items/${adminList.manualItems[0]!.id}`,
      withSession(jsonRequest('PATCH', { checked: true }), friend),
    );
    expect(patch.status).toBe(404);
    const remove = await app.request(
      `/api/shopping-list/recipes/${adminList.recipes[0]!.id}`,
      withSession({ method: 'DELETE' }, friend),
    );
    expect(remove.status).toBe(404);
    await app.request('/api/shopping-list', withSession({ method: 'DELETE' }, friend));

    expect(await (await app.request('/api/shopping-list', admin)).json()).toEqual(adminList);
  });
});
