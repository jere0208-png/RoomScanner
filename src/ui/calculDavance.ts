/**
 * UN CALCUL PRÉPARÉ AU REPOS, DÛ TOUT DE SUITE SI ON LE DEMANDE.
 *
 * Demande du patron (31/12/2026) : « que tout soit préchargé et fluide ». La
 * maquette et la visite d'un grand logement coûtent une seconde de JavaScript ;
 * d'un trait, le doigt attendrait. `repos` : par tranches, et rien sous un doigt.
 * `maintenant` : l'appui est arrivé, on finit d'un trait ce qui était commencé.
 * `non` : rien, et l'on oublie.
 */
import { useEffect, useRef, useState } from 'react';
import { auRepos, dunTrait, type ParEtapes } from '../geometry/parEtapes';

export type Quand = 'maintenant' | 'repos' | 'non';

/** `recette` : ce dont le calcul dépend ; la même, le même résultat. */
export function useCalculDavance<T>(recette: unknown, calcul: () => ParEtapes<T>, quand: Quand, occupe?: () => boolean): T | null {
  const fait = useRef<{ recette: unknown; valeur: T } | null>(null);
  const enCours = useRef<{ recette: unknown; etapes: ParEtapes<T> } | null>(null);
  const [, redessiner] = useState(0);
  const lire = useRef({ calcul, occupe });
  lire.current = { calcul, occupe };
  /** Ce qui était commencé se reprend où il en était. */
  const etapesDe = (): ParEtapes<T> => {
    const deja = enCours.current;
    return deja && deja.recette === recette ? deja.etapes : lire.current.calcul();
  };
  const pret = () => (fait.current && fait.current.recette === recette ? fait.current : null);
  if (quand === 'non') {
    fait.current = null;
    enCours.current = null;
  } else if (quand === 'maintenant' && !pret()) {
    fait.current = { recette, valeur: dunTrait(etapesDe()) };
    enCours.current = null;
  }
  useEffect(() => {
    if (quand !== 'repos' || pret()) return;
    const etapes = etapesDe();
    enCours.current = { recette, etapes };
    return auRepos(
      etapes,
      () => !!lire.current.occupe?.(),
      (valeur) => {
        enCours.current = null;
        fait.current = { recette, valeur };
        redessiner((n) => n + 1);
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recette, quand]);
  return pret()?.valeur ?? null;
}
