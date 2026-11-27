import { z } from 'zod';
import { MAX_TARGET_SERVINGS, MIN_TARGET_SERVINGS } from '../scaling';

export const SHOPPING_ITEM_MAX_LENGTH = 200;
/** Sélection multiple depuis la bibliothèque : borne haute raisonnable. */
export const SHOPPING_MAX_RECIPES_PER_ADD = 100;

const ServingsSchema = z.number().int().min(MIN_TARGET_SERVINGS).max(MAX_TARGET_SERVINGS);
const RecipeIdSchema = z.number().int().positive();

/** `{ recipeId, servings? }` depuis une fiche, ou `{ recipeIds }` depuis la sélection multiple. */
export const ShoppingListAddRecipesSchema = z.union([
  z.object({ recipeId: RecipeIdSchema, servings: ServingsSchema.optional() }),
  z.object({ recipeIds: z.array(RecipeIdSchema).min(1).max(SHOPPING_MAX_RECIPES_PER_ADD) }),
]);
export type ShoppingListAddRecipes = z.infer<typeof ShoppingListAddRecipesSchema>;

export const ShoppingListServingsSchema = z.object({ servings: ServingsSchema });

const ItemLabelSchema = z
  .string()
  .trim()
  .min(1, 'L’article est vide')
  .max(SHOPPING_ITEM_MAX_LENGTH)
  .transform((label) => label.replace(/\s+/g, ' '));

export const ShoppingItemCreateSchema = z.object({ label: ItemLabelSchema });

export const ShoppingItemPatchSchema = z
  .object({ label: ItemLabelSchema.optional(), checked: z.boolean().optional() })
  .refine((patch) => patch.label !== undefined || patch.checked !== undefined, {
    message: 'Rien à modifier',
  });

/** Clé d'une ligne calculée (`i:42|g`, `t:huile d olive|-`), voir `buildShoppingList`. */
export const ShoppingLineKeySchema = z
  .string()
  .min(3)
  .max(300)
  .regex(/^[it]:/, 'Clé de ligne invalide');

export type ShoppingListRecipe = {
  /** Identifiant de l'entrée dans la liste (une recette peut y figurer deux fois). */
  id: number;
  recipeId: number;
  title: string;
  servings: number;
};

export type ShoppingLine = {
  key: string;
  /** Quantité additionnée, déjà mise à l'échelle ; `null` pour « sel », « poivre »… */
  quantity: number | null;
  unit: string | null;
  /** Quantité prête à afficher (« 500 g », « 2 », « » sans quantité). */
  label: string;
  checked: boolean;
  /** Facultative seulement si toutes les recettes qui la demandent la disent facultative. */
  isOptional: boolean;
  /** Entrées de la liste (`ShoppingListRecipe.id`) qui demandent cette ligne. */
  fromRecipes: number[];
};

export type ShoppingGroup = { ingredientName: string; lines: ShoppingLine[] };

export type ShoppingManualItem = { id: number; label: string; checked: boolean };

export type ShoppingList = {
  recipes: ShoppingListRecipe[];
  groups: ShoppingGroup[];
  /** « À vérifier dans le placard » (sel, huile…). */
  pantry: ShoppingGroup[];
  manualItems: ShoppingManualItem[];
};
