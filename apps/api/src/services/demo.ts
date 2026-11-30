import { and, count, eq, inArray, isNotNull, lt } from 'drizzle-orm';
import { RecipeInputSchema } from '@mes-recettes/shared';
import type { Db } from '../db/client';
import { recipes, users } from '../db/schema';
import { DEMO_COOKS, DEMO_RECIPES } from '../demo/seed';
import type { ImageStore } from '../lib/imageStore';
import { addCook } from './cooks';
import { createRecipe } from './recipes';

// Comptes de démonstration (spec § 18.5) : un compte jetable par visiteur, sans e-mail ni mot de
// passe, rempli d'une bibliothèque d'exemple et supprimé avec toutes ses données au bout de 24 h.
// L'isolation entre comptes (déjà testée pour le multi-comptes) garantit qu'un visiteur ne voit
// jamais la bibliothèque réelle.

export const DEMO_TTL_MS = 24 * 60 * 60 * 1000;
/** Au-delà, la création est refusée : protège le disque d'un afflux de visiteurs (ou d'un robot). */
export const MAX_ACTIVE_DEMO_ACCOUNTS = 300;
/** Recettes au plus par compte de démonstration (bibliothèque d'exemple comprise). */
export const MAX_DEMO_RECIPES = 80;

const DAY_MS = 24 * 60 * 60 * 1000;
const SEED = DEMO_RECIPES.map((recipe) => RecipeInputSchema.parse(recipe));

export function countActiveDemoAccounts(db: Db): number {
  return db.select({ n: count() }).from(users).where(eq(users.isDemo, true)).get()!.n;
}

export function countRecipes(db: Db, userId: number): number {
  return db.select({ n: count() }).from(recipes).where(eq(recipes.userId, userId)).get()!.n;
}

/**
 * Crée un compte de démonstration et sa bibliothèque d'exemple. Chaque recette passe par
 * `createRecipe`, comme une saisie normale ; en cas d'échec, le compte à moitié rempli est supprimé.
 */
export function createDemoAccount(
  db: Db,
  now = new Date(),
): { id: number; sessionVersion: number } {
  const account = db
    .insert(users)
    .values({ name: 'Visiteur', isDemo: true, createdAt: now.toISOString() })
    .returning({ id: users.id, sessionVersion: users.sessionVersion })
    .get();

  try {
    // Ordre inverse : la première recette du fichier apparaît en tête (tri « récentes »).
    const ids = new Map<string, number>();
    for (const input of [...SEED].reverse()) {
      ids.set(input.title, createRecipe(db, account.id, input).id);
    }
    for (const { title, daysAgo } of DEMO_COOKS) {
      const recipeId = ids.get(title);
      if (recipeId) addCook(db, account.id, recipeId, new Date(now.getTime() - daysAgo * DAY_MS));
    }
  } catch (error) {
    db.delete(users).where(eq(users.id, account.id)).run();
    throw error;
  }
  return account;
}

/**
 * Supprime des comptes de démonstration et leurs données (recettes, tags, frise, courses par
 * cascade), puis les images qui ne sont plus utilisées par aucune recette.
 */
async function deleteDemoAccounts(db: Db, images: ImageStore, ids: number[]): Promise<number> {
  if (ids.length === 0) return 0;
  const imagePaths = db
    .selectDistinct({ path: recipes.imagePath })
    .from(recipes)
    .where(and(inArray(recipes.userId, ids), isNotNull(recipes.imagePath)))
    .all()
    .map((row) => row.path!);

  db.delete(users)
    .where(and(inArray(users.id, ids), eq(users.isDemo, true)))
    .run();

  for (const path of imagePaths) {
    const stillUsed = db
      .select({ id: recipes.id })
      .from(recipes)
      .where(eq(recipes.imagePath, path))
      .get();
    if (!stillUsed) await images.remove(path);
  }
  return ids.length;
}

/** Comptes de démonstration créés il y a plus de `ttlMs` : supprimés. Renvoie leur nombre. */
export async function purgeExpiredDemoAccounts(
  db: Db,
  images: ImageStore,
  now = new Date(),
  ttlMs = DEMO_TTL_MS,
): Promise<number> {
  const cutoff = new Date(now.getTime() - ttlMs).toISOString();
  const ids = db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.isDemo, true), lt(users.createdAt, cutoff)))
    .all()
    .map((row) => row.id);
  return deleteDemoAccounts(db, images, ids);
}

/** « Quitter la démo » : le compte est supprimé tout de suite plutôt qu'au bout de 24 h. */
export function deleteDemoAccount(db: Db, images: ImageStore, id: number): Promise<number> {
  return deleteDemoAccounts(db, images, [id]);
}
