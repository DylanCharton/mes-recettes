import { describe, expect, it } from 'vitest';
import {
  buildShoppingList,
  fullyCheckedEntries,
  shoppingLineKey,
  type ShoppingListInput,
  type ShoppingSourceLine,
} from './shoppingList';

const CARROT = { ingredientId: 1, ingredientName: 'Carotte' };

function line(entryId: number, partial: Partial<ShoppingSourceLine>): ShoppingSourceLine {
  return {
    entryId,
    ingredientId: null,
    ingredientName: null,
    name: 'carottes',
    quantity: null,
    unit: null,
    isOptional: false,
    isPantry: false,
    ...partial,
  };
}

function input(lines: ShoppingSourceLine[], extra: Partial<ShoppingListInput> = {}) {
  return {
    recipes: [
      { id: 10, recipeId: 1, title: 'A', servings: 2, recipeServings: 2 },
      { id: 11, recipeId: 2, title: 'B', servings: 2, recipeServings: 2 },
    ],
    lines,
    manualItems: [],
    checkedKeys: new Set<string>(),
    ...extra,
  };
}

describe('shoppingLineKey (§ 16.6)', () => {
  it('distingue ingrédient canonique, texte brut, unité et absence de quantité', () => {
    expect(shoppingLineKey({ ingredientId: 42, name: 'x', quantity: 200, unit: 'g' })).toBe(
      'i:42|g',
    );
    expect(shoppingLineKey({ ingredientId: 42, name: 'x', quantity: 2, unit: null })).toBe('i:42|');
    expect(shoppingLineKey({ ingredientId: 42, name: 'x', quantity: null, unit: null })).toBe(
      'i:42|-',
    );
    expect(
      shoppingLineKey({ ingredientId: null, name: 'Huile d’olive', quantity: null, unit: null }),
    ).toBe('t:huile d olive|-');
  });
});

describe('buildShoppingList (CA-F9)', () => {
  it('additionne les mêmes ingrédients dans la même unité', () => {
    const list = buildShoppingList(
      input([
        line(10, { ...CARROT, quantity: 200, unit: 'g' }),
        line(11, { ...CARROT, quantity: 300, unit: 'g' }),
      ]),
    );
    expect(list.groups).toEqual([
      {
        ingredientName: 'Carotte',
        lines: [
          expect.objectContaining({
            key: 'i:1|g',
            quantity: 500,
            label: '500 g',
            fromRecipes: [10, 11],
          }),
        ],
      },
    ]);
  });

  it('garde deux lignes sous le même ingrédient quand les unités diffèrent', () => {
    const list = buildShoppingList(
      input([
        line(10, { ...CARROT, quantity: 2 }),
        line(11, { ...CARROT, quantity: 300, unit: 'g' }),
      ]),
    );
    expect(list.groups).toHaveLength(1);
    expect(list.groups[0]!.lines.map((l) => l.label)).toEqual(['2', '300 g']);
  });

  it('met à l’échelle selon les portions de la liste', () => {
    const list = buildShoppingList({
      ...input([line(10, { ...CARROT, quantity: 200, unit: 'g' })]),
      recipes: [{ id: 10, recipeId: 1, title: 'A', servings: 6, recipeServings: 2 }],
    });
    expect(list.groups[0]!.lines[0]!.quantity).toBe(600);
  });

  it('une ligne sans quantité n’apparaît qu’une fois', () => {
    const salt = { ingredientId: 7, ingredientName: 'Sel', name: 'sel' };
    const list = buildShoppingList(input([line(10, salt), line(11, salt)]));
    expect(list.groups[0]!.lines).toEqual([
      expect.objectContaining({ key: 'i:7|-', quantity: null, label: '', fromRecipes: [10, 11] }),
    ]);
  });

  it('range le placard à part et fusionne le facultatif avec le non-facultatif', () => {
    const list = buildShoppingList(
      input([
        line(10, { ingredientId: 3, ingredientName: 'Huile d’olive', isPantry: true }),
        line(10, {
          ingredientId: 4,
          ingredientName: 'Coriandre',
          quantity: 1,
          unit: 'bunch',
          isOptional: true,
        }),
        line(11, { ingredientId: 4, ingredientName: 'Coriandre', quantity: 1, unit: 'bunch' }),
      ]),
    );
    expect(list.pantry.map((g) => g.ingredientName)).toEqual(['Huile d’olive']);
    expect(list.groups[0]!.lines[0]).toMatchObject({ label: '2 bouquets', isOptional: false });
  });

  it('lignes brutes : regroupées par nom normalisé, triées par ordre alphabétique', () => {
    const list = buildShoppingList(
      input([
        line(10, { name: 'Papier cuisson' }),
        line(11, { name: 'épices cajun', quantity: 1, unit: 'tsp' }),
        line(11, { name: 'papier cuisson' }),
      ]),
    );
    expect(list.groups.map((g) => g.ingredientName)).toEqual(['Épices cajun', 'Papier cuisson']);
    expect(list.groups[1]!.lines[0]!.fromRecipes).toEqual([10, 11]);
  });

  it('marque les lignes cochées et repère les recettes entièrement cochées', () => {
    const list = buildShoppingList(
      input(
        [
          line(10, { ...CARROT, quantity: 200, unit: 'g' }),
          line(11, { ...CARROT, quantity: 300, unit: 'g' }),
          line(11, { ingredientId: 9, ingredientName: 'Riz', quantity: 150, unit: 'g' }),
          line(11, { ingredientId: 3, ingredientName: 'Sel', isPantry: true }),
        ],
        { checkedKeys: new Set(['i:1|g']) },
      ),
    );
    expect(list.groups.find((g) => g.ingredientName === 'Carotte')!.lines[0]!.checked).toBe(true);
    expect(fullyCheckedEntries(list)).toEqual([10]);
  });
});
