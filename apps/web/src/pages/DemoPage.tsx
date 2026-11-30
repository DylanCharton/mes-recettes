import { Loader2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router';
import { useSession, useStartDemo } from '../api/auth';
import { errorMessage } from '../api/client';
import { primaryButtonClass, secondaryButtonClass } from '../components/ui';

/**
 * Entrée de la démo publique (spec § 18.5) : chaque visite ouvre un carnet jetable, rempli de
 * recettes d'exemple et effacé au bout de 24 h. Un visiteur déjà en démo retrouve le sien.
 */
export function DemoPage() {
  const session = useSession();
  const startDemo = useStartDemo();
  const navigate = useNavigate();
  const started = useRef(false);

  const user = session.data?.user;
  const signedInForReal = session.data?.authenticated && user && !user.isDemo;
  const unavailable = session.data && !session.data.demoEnabled;

  const start = () =>
    startDemo.mutate(undefined, { onSuccess: () => navigate('/recipes', { replace: true }) });

  useEffect(() => {
    if (!session.data || started.current) return;
    if (session.data.authenticated && session.data.user?.isDemo) {
      navigate('/recipes', { replace: true });
      return;
    }
    if (session.data.authenticated || !session.data.demoEnabled) return;
    // Une seule création, même si l'effet est rejoué (StrictMode).
    started.current = true;
    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.data]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-5 px-4 text-center">
      <img src="/icons/icon-192.png" alt="" className="mx-auto size-16" />
      <h1 className="text-2xl font-semibold">Démo de Mes recettes</h1>

      {signedInForReal ? (
        <>
          <p className="text-zinc-600 dark:text-zinc-300">
            Vous êtes connecté à votre propre carnet. Ouvrir la démo vous en déconnecte sur cet
            appareil.
          </p>
          <button
            type="button"
            className={primaryButtonClass}
            onClick={start}
            disabled={startDemo.isPending}
          >
            {startDemo.isPending && <Loader2 size={18} className="animate-spin" aria-hidden />}
            Ouvrir la démo quand même
          </button>
          <Link to="/recipes" className={secondaryButtonClass}>
            Retour à mes recettes
          </Link>
        </>
      ) : unavailable ? (
        <p className="text-zinc-600 dark:text-zinc-300">La démo n’est pas disponible ici.</p>
      ) : startDemo.isError || session.isError ? (
        <>
          <p role="alert" className="text-red-600 dark:text-red-400">
            {errorMessage(startDemo.error ?? session.error)}
          </p>
          <button type="button" className={primaryButtonClass} onClick={start}>
            Réessayer
          </button>
        </>
      ) : (
        <>
          <p className="text-zinc-600 dark:text-zinc-300">
            Un carnet rien que pour vous se prépare, avec quatorze recettes d’exemple. Tout ce que
            vous y changez reste privé et sera effacé dans 24 heures.
          </p>
          <Loader2 size={28} className="mx-auto animate-spin text-accent" aria-label="Chargement" />
        </>
      )}
    </main>
  );
}
