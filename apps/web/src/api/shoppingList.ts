import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ShoppingList, ShoppingListAddRecipes } from '@mes-recettes/shared';
import { api, unwrap } from './client';

const KEY = ['shopping-list'] as const;

export function useShoppingList() {
  return useQuery({
    queryKey: KEY,
    queryFn: async (): Promise<ShoppingList> => unwrap(await api['shopping-list'].$get()),
  });
}

/** Mutation suivie d'un rechargement de la liste (la liste est calculée côté serveur). */
function useListMutation<T>(mutationFn: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export function useAddToShoppingList() {
  return useListMutation(async (input: ShoppingListAddRecipes) =>
    unwrap(await api['shopping-list'].recipes.$post({ json: input })),
  );
}

export function useSetListServings() {
  return useListMutation(async (input: { id: number; servings: number }) =>
    unwrap(
      await api['shopping-list'].recipes[':id'].$patch({
        param: { id: String(input.id) },
        json: { servings: input.servings },
      }),
    ),
  );
}

export function useRemoveFromList() {
  return useListMutation(async (id: number) =>
    unwrap(await api['shopping-list'].recipes[':id'].$delete({ param: { id: String(id) } })),
  );
}

export function useAddItem() {
  return useListMutation(async (label: string) =>
    unwrap(await api['shopping-list'].items.$post({ json: { label } })),
  );
}

export function useDeleteItem() {
  return useListMutation(async (id: number) =>
    unwrap(await api['shopping-list'].items[':id'].$delete({ param: { id: String(id) } })),
  );
}

export function useClearChecked() {
  return useListMutation(async () => unwrap(await api['shopping-list']['clear-checked'].$post()));
}

export function useClearList() {
  return useListMutation(async () => unwrap(await api['shopping-list'].$delete()));
}

type Toggle =
  { kind: 'line'; key: string; checked: boolean } | { kind: 'item'; id: number; checked: boolean };

/** Coche optimiste : en magasin, la case doit réagir tout de suite, même sur un réseau lent. */
export function useToggleShopping() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (toggle: Toggle) => {
      if (toggle.kind === 'item') {
        return unwrap(
          await api['shopping-list'].items[':id'].$patch({
            param: { id: String(toggle.id) },
            json: { checked: toggle.checked },
          }),
        );
      }
      // Le client Hono n'encode pas les paramètres : `|` et `:` sont encodés ici.
      const param = { key: encodeURIComponent(toggle.key) };
      return unwrap(
        toggle.checked
          ? await api['shopping-list'].checks[':key'].$put({ param })
          : await api['shopping-list'].checks[':key'].$delete({ param }),
      );
    },
    onMutate: async (toggle) => {
      await queryClient.cancelQueries({ queryKey: KEY });
      const previous = queryClient.getQueryData<ShoppingList>(KEY);
      if (previous) queryClient.setQueryData(KEY, applyToggle(previous, toggle));
      return { previous };
    },
    onError: (_error, _toggle, context) => {
      if (context?.previous) queryClient.setQueryData(KEY, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

function applyToggle(list: ShoppingList, toggle: Toggle): ShoppingList {
  if (toggle.kind === 'item') {
    return {
      ...list,
      manualItems: list.manualItems.map((item) =>
        item.id === toggle.id ? { ...item, checked: toggle.checked } : item,
      ),
    };
  }
  const update = (groups: ShoppingList['groups']) =>
    groups.map((group) => ({
      ...group,
      lines: group.lines.map((line) =>
        line.key === toggle.key ? { ...line, checked: toggle.checked } : line,
      ),
    }));
  return { ...list, groups: update(list.groups), pantry: update(list.pantry) };
}
