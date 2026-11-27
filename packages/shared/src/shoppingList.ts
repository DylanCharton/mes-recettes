import { formatQuantity } from './ingredients/format';
import { ingredientDisplayName, ingredientKey } from './ingredients/key';
import { servingsFactor } from './scaling';
import type {
  ShoppingGroup,
  ShoppingLine,
  ShoppingList,
  ShoppingListRecipe,
  ShoppingManualItem,
} from './schemas/shoppingList';

/** Une ligne d'ingrédient d'une recette de la liste, telle que lue en base. */
export type ShoppingSourceLine = {
  /** Entrée de la liste (`ShoppingListRecipe.id`). */
  entryId: number;
  /** Ingrédient canonique : `null` si la ligne n'a pas été rapprochée. */
  ingredientId: number | null;
  ingredientName: string | null;
  name: string;
  quantity: number | null;
  unit: string | null;
  isOptional: boolean;
  isPantry: boolean;
};

export type ShoppingListInput = {
  recipes: (ShoppingListRecipe & { recipeServings: number })[];
  lines: ShoppingSourceLine[];
  manualItems: ShoppingManualItem[];
  checkedKeys: ReadonlySet<string>;
};

type Accumulator = {
  key: string;
  groupKey: string;
  groupName: string;
  quantity: number | null;
  unit: string | null;
  isOptional: boolean;
  isPantry: boolean;
  fromRecipes: Set<number>;
};

/**
 * Clé de fusion (spec § 16.6). Ingrédient canonique connu → `i:<id>|<unité>` ; sinon le nom
 * normalisé → `t:<nom>|<unité>`. `-` marque une ligne sans quantité (une seule ligne « Sel »
 * même si trois recettes en demandent), une chaîne vide une quantité sans unité (« 2 carottes »).
 * Aucune conversion entre unités : « 2 carottes » et « 300 g de carottes » restent séparées.
 */
export function shoppingLineKey(
  line: Pick<ShoppingSourceLine, 'ingredientId' | 'name' | 'quantity' | 'unit'>,
): string {
  const unit = line.quantity === null ? '-' : (line.unit ?? '');
  return line.ingredientId !== null
    ? `i:${line.ingredientId}|${unit}`
    : `t:${ingredientKey(line.name)}|${unit}`;
}

const byName = (a: { ingredientName: string }, b: { ingredientName: string }) =>
  a.ingredientName.localeCompare(b.ingredientName, 'fr', { sensitivity: 'base' });

/** Liste de courses calculée à partir des recettes ajoutées (spec F9, § 16.6). */
export function buildShoppingList(input: ShoppingListInput): ShoppingList {
  const factors = new Map(
    input.recipes.map((entry) => [entry.id, servingsFactor(entry.recipeServings, entry.servings)]),
  );
  const accumulators = new Map<string, Accumulator>();

  for (const line of input.lines) {
    const factor = factors.get(line.entryId);
    if (factor === undefined) continue;

    const key = shoppingLineKey(line);
    const quantity = line.quantity === null ? null : line.quantity * factor;
    const existing = accumulators.get(key);
    if (existing) {
      if (existing.quantity !== null && quantity !== null) existing.quantity += quantity;
      existing.isOptional &&= line.isOptional;
      existing.isPantry &&= line.isPantry;
      existing.fromRecipes.add(line.entryId);
      continue;
    }

    const groupKey =
      line.ingredientId !== null ? `i:${line.ingredientId}` : `t:${ingredientKey(line.name)}`;
    accumulators.set(key, {
      key,
      groupKey,
      groupName: line.ingredientName ?? ingredientDisplayName(line.name),
      quantity,
      unit: line.unit,
      isOptional: line.isOptional,
      isPantry: line.isPantry,
      fromRecipes: new Set([line.entryId]),
    });
  }

  const groups = new Map<string, ShoppingGroup>();
  const pantry = new Map<string, ShoppingGroup>();
  for (const acc of accumulators.values()) {
    const target = acc.isPantry ? pantry : groups;
    const group = target.get(acc.groupKey) ?? { ingredientName: acc.groupName, lines: [] };
    group.lines.push(toLine(acc, input.checkedKeys));
    target.set(acc.groupKey, group);
  }

  return {
    recipes: input.recipes.map(({ recipeServings: _, ...entry }) => entry),
    groups: [...groups.values()].sort(byName),
    pantry: [...pantry.values()].sort(byName),
    manualItems: input.manualItems,
  };
}

function toLine(acc: Accumulator, checkedKeys: ReadonlySet<string>): ShoppingLine {
  return {
    key: acc.key,
    quantity: acc.quantity,
    unit: acc.unit,
    label: acc.quantity === null ? '' : formatQuantity(acc.quantity, acc.unit),
    checked: checkedKeys.has(acc.key),
    isOptional: acc.isOptional,
    fromRecipes: [...acc.fromRecipes],
  };
}

/**
 * Entrées de la liste dont toutes les lignes à acheter sont cochées (« Retirer les cochés »).
 * Les lignes du placard ne comptent que pour une recette qui n'a rien d'autre.
 */
export function fullyCheckedEntries(list: ShoppingList): number[] {
  const lines = (groups: ShoppingGroup[]) => groups.flatMap((group) => group.lines);
  const main = lines(list.groups);
  const pantry = lines(list.pantry);

  return list.recipes
    .map((entry) => entry.id)
    .filter((id) => {
      const own = main.filter((line) => line.fromRecipes.includes(id));
      const relevant = own.length > 0 ? own : pantry.filter((l) => l.fromRecipes.includes(id));
      return relevant.length > 0 && relevant.every((line) => line.checked);
    });
}
