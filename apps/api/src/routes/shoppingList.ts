import { Hono } from 'hono';
import { z } from 'zod';
import {
  ShoppingItemCreateSchema,
  ShoppingItemPatchSchema,
  ShoppingLineKeySchema,
  ShoppingListAddRecipesSchema,
  ShoppingListServingsSchema,
} from '@mes-recettes/shared';
import type { AppDeps } from '../app';
import { AppError } from '../lib/errors';
import { validate } from '../lib/validate';
import {
  addItem,
  addRecipes,
  checkLine,
  clearChecked,
  clearList,
  deleteItem,
  getShoppingList,
  removeEntry,
  setEntryServings,
  uncheckLine,
  updateItem,
} from '../services/shoppingList';

const IdParamSchema = z.object({ id: z.coerce.number().int().positive() });
const KeyParamSchema = z.object({ key: ShoppingLineKeySchema });
const entryNotFound = () =>
  new AppError('NOT_FOUND', 404, 'Cette recette n’est plus dans la liste');
const itemNotFound = () => new AppError('NOT_FOUND', 404, 'Cet article n’existe plus');

/** Liste de courses (spec § 14.6) ; les modifications renvoient 204 (l'ajout de recettes : 201 + la liste), le client recharge la liste. */
export function shoppingListRoutes({ db }: AppDeps) {
  return new Hono()
    .get('/', (c) => c.json(getShoppingList(db, c.get('user').id)))
    .delete('/', (c) => {
      clearList(db, c.get('user').id);
      return c.body(null, 204);
    })
    .post('/recipes', validate('json', ShoppingListAddRecipesSchema), (c) => {
      const userId = c.get('user').id;
      addRecipes(db, userId, c.req.valid('json'));
      return c.json(getShoppingList(db, userId), 201);
    })
    .patch(
      '/recipes/:id',
      validate('param', IdParamSchema),
      validate('json', ShoppingListServingsSchema),
      (c) => {
        const ok = setEntryServings(
          db,
          c.get('user').id,
          c.req.valid('param').id,
          c.req.valid('json').servings,
        );
        if (!ok) throw entryNotFound();
        return c.body(null, 204);
      },
    )
    .delete('/recipes/:id', validate('param', IdParamSchema), (c) => {
      if (!removeEntry(db, c.get('user').id, c.req.valid('param').id)) throw entryNotFound();
      return c.body(null, 204);
    })
    .post('/items', validate('json', ShoppingItemCreateSchema), (c) => {
      return c.json(addItem(db, c.get('user').id, c.req.valid('json').label), 201);
    })
    .patch(
      '/items/:id',
      validate('param', IdParamSchema),
      validate('json', ShoppingItemPatchSchema),
      (c) => {
        const item = updateItem(db, c.get('user').id, c.req.valid('param').id, c.req.valid('json'));
        if (!item) throw itemNotFound();
        return c.json(item);
      },
    )
    .delete('/items/:id', validate('param', IdParamSchema), (c) => {
      if (!deleteItem(db, c.get('user').id, c.req.valid('param').id)) throw itemNotFound();
      return c.body(null, 204);
    })
    .put('/checks/:key', validate('param', KeyParamSchema), (c) => {
      checkLine(db, c.get('user').id, c.req.valid('param').key);
      return c.body(null, 204);
    })
    .delete('/checks/:key', validate('param', KeyParamSchema), (c) => {
      uncheckLine(db, c.get('user').id, c.req.valid('param').key);
      return c.body(null, 204);
    })
    .post('/clear-checked', (c) => c.json(clearChecked(db, c.get('user').id)));
}
