import { Check, ChefHat, Clock, Star } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { RecipeCard as RecipeCardData } from '@mes-recettes/shared';
import { useLongPress } from '../hooks/useLongPress';
import { formatMinutes } from '../lib/format';

type Props = {
  recipe: RecipeCardData;
  /** Appui long : entre en mode sélection (ajout groupé à la liste de courses). */
  onLongPress?: () => void;
  /** En mode sélection, la carte coche/décoche au lieu d'ouvrir la fiche. */
  selection?: { selected: boolean; onToggle: () => void };
};

const cardClass =
  'group flex w-full flex-col overflow-hidden rounded-xl bg-zinc-50 text-left select-none [-webkit-touch-callout:none] dark:bg-zinc-800/60';

export function RecipeCard({ recipe, onLongPress, selection }: Props) {
  const longPress = useLongPress(onLongPress ?? (() => {}));

  if (selection) {
    return (
      <button
        type="button"
        onClick={selection.onToggle}
        aria-pressed={selection.selected}
        className={`${cardClass} outline-2 outline-offset-2 ${selection.selected ? 'outline outline-accent' : ''}`}
      >
        <CardContent recipe={recipe}>
          <span
            className={`absolute right-2 bottom-2 flex size-7 items-center justify-center rounded-full border-2 border-white shadow ${
              selection.selected ? 'bg-accent text-white' : 'bg-black/30'
            }`}
            aria-hidden
          >
            {selection.selected && <Check size={16} />}
          </span>
        </CardContent>
      </button>
    );
  }

  return (
    <Link to={`/recipes/${recipe.id}`} className={cardClass} {...(onLongPress ? longPress : {})}>
      <CardContent recipe={recipe} />
    </Link>
  );
}

function CardContent({ recipe, children }: { recipe: RecipeCardData; children?: ReactNode }) {
  return (
    <>
      <div className="relative aspect-[4/3] bg-zinc-200 dark:bg-zinc-800">
        {recipe.imageUrl ? (
          <img
            src={recipe.imageUrl}
            alt=""
            loading="lazy"
            draggable={false}
            className="size-full object-cover"
          />
        ) : (
          <ChefHat className="absolute inset-0 m-auto text-zinc-400" size={40} aria-hidden />
        )}
        {recipe.isFavorite && (
          <Star
            className="absolute right-2 top-2 fill-amber-400 text-amber-400 drop-shadow"
            size={22}
            aria-label="Favori"
          />
        )}
        {recipe.status === 'to_try' && (
          <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-xs font-medium text-zinc-800">
            À tester
          </span>
        )}
        {children}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <h2 className="line-clamp-2 font-medium leading-snug">{recipe.title}</h2>
        {recipe.tags.length > 0 && (
          <p className="line-clamp-1 text-xs text-zinc-500 dark:text-zinc-400">
            {recipe.tags
              .slice(0, 3)
              .map((tag) => tag.name)
              .join(' · ')}
          </p>
        )}
        {recipe.totalMinutes !== null && (
          <p className="mt-auto flex items-center gap-1 text-sm text-zinc-500 dark:text-zinc-400">
            <Clock size={14} aria-hidden />
            {formatMinutes(recipe.totalMinutes)}
          </p>
        )}
      </div>
    </>
  );
}
