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
import { dunTrait, enRendantLaMain, type ParEtapes } from '../geometry/parEtapes';

export type Quand = 'maintenant' | 'repos' | 'non';

/** `recette` : ce dont le calcul dépend ; la même, le même résultat. */
export function useCalculDavance<T>(recette: unknown, calcul: () => ParEtapes<T>, quand: Quand, occupe?: () => boolean): T | null {
  const fait = useRef<{ recette: unknown; valeur: T } | null>(null);
  const enCours = useRef<{ recette: unknown; etapes: ParEtapes<T> } | null>(null);
  const [, redessiner] = useState(0);
  const lire = useRef({ calcul, occupe });
  lire.current = { calcul, occupe };
  if (quand === 'non') {
    fait.current = null;
    enCours.current = null;
  } else if (quand === 'maintenant' && fait.current?.recette !== recette) {
    const commence = enCours.current?.recette === recette ? enCours.current.etapes : calcul();
    enCours.current = null;
    fait.current = { recette, valeur: dunTrait(commence) };
  }
  useEffect(() => {
    if (quand !== 'repos' || fait.current?.recette === recette) return;
    const etapes = enCours.current?.recette === recette ? enCours.current.etapes : lire.current.calcul();
    const mien = { recette, etapes };
    enCours.current = mien;
    enRendantLaMain(etapes, () => enCours.current === mien, () => !!lire.current.occupe?.()).then((r) => {
      if (!r || enCours.current !== mien) return;
      enCours.current = null;
      fait.current = { recette, valeur: r.valeur };
      redessiner((n) => n + 1);
    });
    // Reprise d'un trait, ou autre recette : la suite des tranches s'arrête là.
    return () => {
      if (enCours.current === mien) enCours.current = null;
    };
  }, [recette, quand]);
  return fait.current?.recette === recette ? fait.current.valeur : null;
}
