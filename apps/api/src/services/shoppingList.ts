import { and, asc, eq, inArray } from 'drizzle-orm';
import {
  buildShoppingList,
  fullyCheckedEntries,
  type ShoppingList,
  type ShoppingListAddRecipes,
  type ShoppingManualItem,
} from '@mes-recettes/shared';
import type { Db } from '../db/client';
import {
  ingredients,
  recipeIngredients,
  recipes,
  shoppingListChecks,
  shoppingListItems,
  shoppingListRecipes,
} from '../db/schema';
import { recipeNotFound } from '../lib/errors';

// Une liste courante par compte : toutes les fonctions prennent le compte en paramètre.

const now = () => new Date().toISOString();

export function getShoppingList(db: Db, userId: number): ShoppingList {
  const entries = db
    .select({
      id: shoppingListRecipes.id,
      recipeId: shoppingListRecipes.recipeId,
      title: recipes.title,
      servings: shoppingListRecipes.servings,
      recipeServings: recipes.servings,
    })
    .from(shoppingListRecipes)
    .innerJoin(recipes, eq(recipes.id, shoppingListRecipes.recipeId))
    .where(and(eq(shoppingListRecipes.userId, userId), eq(recipes.userId, userId)))
    .orderBy(asc(shoppingListRecipes.createdAt), asc(shoppingListRecipes.id))
    .all();

  const lines =
    entries.length === 0
      ? []
      : db
          .select({
            entryId: shoppingListRecipes.id,
            ingredientId: recipeIngredients.ingredientId,
            ingredientName: ingredients.name,
            name: recipeIngredients.name,
            quantity: recipeIngredients.quantity,
            unit: recipeIngredients.unit,
            isOptional: recipeIngredients.isOptional,
            isPantry: recipeIngredients.isPantry,
          })
          .from(shoppingListRecipes)
          .innerJoin(
            recipeIngredients,
            eq(recipeIngredients.recipeId, shoppingListRecipes.recipeId),
          )
          .leftJoin(ingredients, eq(ingredients.id, recipeIngredients.ingredientId))
          .where(
            inArray(
              shoppingListRecipes.id,
              entries.map((entry) => entry.id),
            ),
          )
          .orderBy(asc(recipeIngredients.position))
          .all();

  const manualItems: ShoppingManualItem[] = db
    .select({
      id: shoppingListItems.id,
      label: shoppingListItems.label,
      checked: shoppingListItems.checked,
    })
    .from(shoppingListItems)
    .where(eq(shoppingListItems.userId, userId))
    .orderBy(asc(shoppingListItems.id))
    .all();

  const checkedKeys = new Set(
    db
      .select({ key: shoppingListChecks.itemKey })
      .from(shoppingListChecks)
      .where(eq(shoppingListChecks.userId, userId))
      .all()
      .map((row) => row.key),
  );

  return buildShoppingList({ recipes: entries, lines, manualItems, checkedKeys });
}

/** Ajoute une ou plusieurs recettes du compte ; une recette absente ou d'un autre compte → 404. */
export function addRecipes(db: Db, userId: number, input: ShoppingListAddRecipes): void {
  const requested =
    'recipeId' in input
      ? [{ recipeId: input.recipeId, servings: input.servings }]
      : [...new Set(input.recipeIds)].map((recipeId) => ({ recipeId, servings: undefined }));

  db.transaction((tx) => {
    const owned = new Map(
      tx
        .select({ id: recipes.id, servings: recipes.servings })
        .from(recipes)
        .where(
          and(
            eq(recipes.userId, userId),
            inArray(
              recipes.id,
              requested.map((r) => r.recipeId),
            ),
          ),
        )
        .all()
        .map((row) => [row.id, row.servings]),
    );
    if (requested.some((r) => !owned.has(r.recipeId))) throw recipeNotFound();

    const createdAt = now();
    tx.insert(shoppingListRecipes)
      .values(
        requested.map((r) => ({
          userId,
          recipeId: r.recipeId,
          servings: r.servings ?? owned.get(r.recipeId)!,
          createdAt,
        })),
      )
      .run();
  });
}

const ownedEntry = (userId: number, id: number) =>
  and(eq(shoppingListRecipes.id, id), eq(shoppingListRecipes.userId, userId));

export function setEntryServings(db: Db, userId: number, id: number, servings: number): boolean {
  return (
    db
      .update(shoppingListRecipes)
      .set({ servings })
      .where(ownedEntry(userId, id))
      .returning({ id: shoppingListRecipes.id })
      .get() !== undefined
  );
}

export function removeEntry(db: Db, userId: number, id: number): boolean {
  return (
    db
      .delete(shoppingListRecipes)
      .where(ownedEntry(userId, id))
      .returning({ id: shoppingListRecipes.id })
      .get() !== undefined
  );
}

export function addItem(db: Db, userId: number, label: string): ShoppingManualItem {
  return db
    .insert(shoppingListItems)
    .values({ userId, label, createdAt: now() })
    .returning({
      id: shoppingListItems.id,
      label: shoppingListItems.label,
      checked: shoppingListItems.checked,
    })
    .get();
}

const ownedItem = (userId: number, id: number) =>
  and(eq(shoppingListItems.id, id), eq(shoppingListItems.userId, userId));

export function updateItem(
  db: Db,
  userId: number,
  id: number,
  patch: { label?: string; checked?: boolean },
): ShoppingManualItem | null {
  return (
    db
      .update(shoppingListItems)
      .set(patch)
      .where(ownedItem(userId, id))
      .returning({
        id: shoppingListItems.id,
        label: shoppingListItems.label,
        checked: shoppingListItems.checked,
      })
      .get() ?? null
  );
}

export function deleteItem(db: Db, userId: number, id: number): boolean {
  return (
    db
      .delete(shoppingListItems)
      .where(ownedItem(userId, id))
      .returning({ id: shoppingListItems.id })
      .get() !== undefined
  );
}

/** Idempotent : cocher deux fois une ligne ne change rien. */
export function checkLine(db: Db, userId: number, itemKey: string): void {
  db.insert(shoppingListChecks)
    .values({ userId, itemKey, checkedAt: now() })
    .onConflictDoNothing()
    .run();
}

export function uncheckLine(db: Db, userId: number, itemKey: string): void {
  db.delete(shoppingListChecks)
    .where(and(eq(shoppingListChecks.userId, userId), eq(shoppingListChecks.itemKey, itemKey)))
    .run();
}

/**
 * « Retirer les cochés » : articles libres cochés et recettes dont toutes les lignes sont
 * cochées disparaissent, puis les coches sont purgées (les lignes restantes repartent à zéro).
 */
export function clearChecked(db: Db, userId: number): ShoppingList {
  const done = fullyCheckedEntries(getShoppingList(db, userId));
  db.transaction((tx) => {
    if (done.length > 0) {
      tx.delete(shoppingListRecipes)
        .where(and(eq(shoppingListRecipes.userId, userId), inArray(shoppingListRecipes.id, done)))
        .run();
    }
    tx.delete(shoppingListItems)
      .where(and(eq(shoppingListItems.userId, userId), eq(shoppingListItems.checked, true)))
      .run();
    tx.delete(shoppingListChecks).where(eq(shoppingListChecks.userId, userId)).run();
  });
  return getShoppingList(db, userId);
}

export function clearList(db: Db, userId: number): void {
  db.transaction((tx) => {
    tx.delete(shoppingListRecipes).where(eq(shoppingListRecipes.userId, userId)).run();
    tx.delete(shoppingListItems).where(eq(shoppingListItems.userId, userId)).run();
    tx.delete(shoppingListChecks).where(eq(shoppingListChecks.userId, userId)).run();
  });
}
