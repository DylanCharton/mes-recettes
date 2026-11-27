import { ListChecks, Plus, ShoppingCart, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import type { ShoppingGroup, ShoppingList, ShoppingManualItem } from '@mes-recettes/shared';
import { errorMessage } from '../api/client';
import {
  useAddItem,
  useClearChecked,
  useClearList,
  useDeleteItem,
  useRemoveFromList,
  useSetListServings,
  useShoppingList,
  useToggleShopping,
} from '../api/shoppingList';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { LoadError, Loading } from '../components/QueryStatus';
import { ServingsStepper } from '../components/ServingsStepper';
import {
  iconButtonClass,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../components/ui';

export function ShoppingListPage() {
  const list = useShoppingList();

  return (
    <section className="flex flex-col gap-5 pb-8">
      <h1 className="text-2xl font-semibold">Courses</h1>
      {list.isPending && <Loading />}
      {list.isError && <LoadError error={list.error} onRetry={() => list.refetch()} />}
      {list.isSuccess && <ShoppingListView list={list.data} />}
    </section>
  );
}

function ShoppingListView({ list }: { list: ShoppingList }) {
  const toggle = useToggleShopping();
  const clearChecked = useClearChecked();
  const clearList = useClearList();
  const [confirmClear, setConfirmClear] = useState(false);

  const titles = new Map(list.recipes.map((entry) => [entry.id, entry.title]));
  const allLines = [...list.groups, ...list.pantry].flatMap((group) => group.lines);
  const checkedCount =
    allLines.filter((line) => line.checked).length +
    list.manualItems.filter((item) => item.checked).length;
  const isEmpty =
    list.recipes.length === 0 && list.manualItems.length === 0 && allLines.length === 0;
  const error = toggle.error ?? clearChecked.error ?? clearList.error;

  return (
    <>
      <AddItemForm />

      {isEmpty ? (
        <div className="flex flex-col items-center gap-4 py-12 text-center">
          <ShoppingCart size={40} className="text-zinc-400" aria-hidden />
          <p className="text-zinc-600 dark:text-zinc-300">
            La liste est vide. Ajoutez une recette depuis sa fiche, ou plusieurs d’un coup par un
            appui long dans la bibliothèque.
          </p>
          <Link to="/recipes" className={primaryButtonClass}>
            Voir les recettes
          </Link>
        </div>
      ) : (
        <>
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {errorMessage(error)}
            </p>
          )}

          <ul className="flex flex-col">
            {list.groups.map((group) => (
              <GroupRows
                key={group.ingredientName}
                group={group}
                titles={titles}
                onToggle={(key, checked) => toggle.mutate({ kind: 'line', key, checked })}
              />
            ))}
            {list.manualItems.map((item) => (
              <ManualItemRow
                key={item.id}
                item={item}
                onToggle={(checked) => toggle.mutate({ kind: 'item', id: item.id, checked })}
              />
            ))}
          </ul>

          {list.pantry.length > 0 && (
            <details>
              <summary className="cursor-pointer py-2 text-sm font-medium text-zinc-600 dark:text-zinc-300">
                À vérifier dans le placard ({list.pantry.length})
              </summary>
              <ul className="flex flex-col">
                {list.pantry.map((group) => (
                  <GroupRows
                    key={group.ingredientName}
                    group={group}
                    titles={titles}
                    onToggle={(key, checked) => toggle.mutate({ kind: 'line', key, checked })}
                  />
                ))}
              </ul>
            </details>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={secondaryButtonClass}
              disabled={checkedCount === 0 || clearChecked.isPending}
              onClick={() => clearChecked.mutate()}
            >
              <ListChecks size={18} aria-hidden />
              Retirer les cochés{checkedCount > 0 ? ` (${checkedCount})` : ''}
            </button>
            <button
              type="button"
              className={secondaryButtonClass}
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 size={18} aria-hidden />
              Vider la liste
            </button>
          </div>

          {list.recipes.length > 0 && <ListRecipes list={list} />}
        </>
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Vider la liste ?"
        message="Les recettes, articles et coches de la liste seront retirés. Les recettes restent dans la bibliothèque."
        confirmLabel="Vider"
        pending={clearList.isPending}
        onConfirm={() => clearList.mutate(undefined, { onSettled: () => setConfirmClear(false) })}
        onCancel={() => setConfirmClear(false)}
      />
    </>
  );
}

function AddItemForm() {
  const addItem = useAddItem();
  const [label, setLabel] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!label.trim()) return;
    addItem.mutate(label, { onSuccess: () => setLabel('') });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-1">
      <div className="flex gap-2">
        <label className="flex-1">
          <span className="sr-only">Ajouter un article</span>
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Ajouter un article (papier cuisson…)"
            maxLength={200}
            enterKeyHint="done"
            className={inputClass}
          />
        </label>
        <button
          type="submit"
          className={`${primaryButtonClass} shrink-0`}
          disabled={!label.trim() || addItem.isPending}
          aria-label="Ajouter l’article"
        >
          <Plus size={20} />
        </button>
      </div>
      {addItem.isError && (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(addItem.error)}
        </p>
      )}
    </form>
  );
}

const rowClass =
  'flex min-h-12 items-center gap-3 border-b border-zinc-200 py-2 dark:border-zinc-800';
const checkboxClass = 'size-5 shrink-0 accent-accent';

/** Un ingrédient ; plusieurs lignes quand les unités diffèrent (« 300 g » et « 2 »). */
function GroupRows({
  group,
  titles,
  onToggle,
}: {
  group: ShoppingGroup;
  titles: Map<number, string>;
  onToggle: (key: string, checked: boolean) => void;
}) {
  return group.lines.map((line) => {
    const from = line.fromRecipes.map((id) => titles.get(id)).filter(Boolean);
    return (
      <li key={line.key}>
        <label className={`${rowClass} ${line.checked ? 'text-zinc-400 dark:text-zinc-500' : ''}`}>
          <input
            type="checkbox"
            checked={line.checked}
            onChange={(e) => onToggle(line.key, e.target.checked)}
            className={checkboxClass}
          />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className={line.checked ? 'line-through' : ''}>
              {group.ingredientName}
              {line.isOptional && (
                <span className="text-sm text-zinc-500 dark:text-zinc-400"> (facultatif)</span>
              )}
            </span>
            {from.length > 0 && (
              <span className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                {from.join(' · ')}
              </span>
            )}
          </span>
          {line.label && (
            <span className="shrink-0 whitespace-nowrap tabular-nums text-zinc-600 dark:text-zinc-300">
              {line.label}
            </span>
          )}
        </label>
      </li>
    );
  });
}

function ManualItemRow({
  item,
  onToggle,
}: {
  item: ShoppingManualItem;
  onToggle: (checked: boolean) => void;
}) {
  const deleteItem = useDeleteItem();
  return (
    <li className={rowClass}>
      <label
        className={`flex min-w-0 flex-1 items-center gap-3 ${item.checked ? 'text-zinc-400 line-through dark:text-zinc-500' : ''}`}
      >
        <input
          type="checkbox"
          checked={item.checked}
          onChange={(e) => onToggle(e.target.checked)}
          className={checkboxClass}
        />
        <span className="min-w-0 break-words">{item.label}</span>
      </label>
      <button
        type="button"
        className={iconButtonClass}
        onClick={() => deleteItem.mutate(item.id)}
        disabled={deleteItem.isPending}
        aria-label={`Supprimer « ${item.label} »`}
      >
        <X size={18} />
      </button>
    </li>
  );
}

function ListRecipes({ list }: { list: ShoppingList }) {
  const setServings = useSetListServings();
  const remove = useRemoveFromList();

  return (
    <section aria-labelledby="list-recipes-title" className="flex flex-col gap-2">
      <h2 id="list-recipes-title" className="text-lg font-semibold">
        Recettes de la liste
      </h2>
      <ul className="flex flex-col gap-2">
        {list.recipes.map((entry) => (
          <li
            key={entry.id}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-zinc-50 p-3 dark:bg-zinc-800/60"
          >
            <Link to={`/recipes/${entry.recipeId}`} className="min-w-0 flex-1 font-medium">
              {entry.title}
            </Link>
            <ServingsStepper
              value={entry.servings}
              onChange={(servings) => setServings.mutate({ id: entry.id, servings })}
            />
            <button
              type="button"
              className={iconButtonClass}
              onClick={() => remove.mutate(entry.id)}
              disabled={remove.isPending}
              aria-label={`Retirer « ${entry.title} » de la liste`}
            >
              <Trash2 size={18} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
