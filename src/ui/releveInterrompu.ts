/**
 * UN RELEVÉ INTERROMPU NE S'EFFACE PAS SANS QU'ON LE DEMANDE.
 *
 * Revue « Agathe » : seule la tuile « Scanner » posait la question. « Dessiner
 * un plan », « Voir un exemple », l'action d'une
 * notification et « Dis Siri, nouveau relevé » remettaient tout à zéro,
 * brouillon compris — le relevé de la veille, perdu d'un appui.
 *
 * Une seule garde, que chaque porte appelle : une porte qui naîtrait demain
 * n'aurait qu'à faire de même.
 */
import { useScanStore } from '../store/scanStore';
import { alerte } from './alerte';

/**
 * ATTEND QUE LE DISQUE SOIT LU — agent « casseur » : une tuile touchée dès que
 * l'accueil paraît ne voyait pas encore le plan en cours, et l'effaçait sans
 * question. Un seul geste attend : le dernier touché.
 */
let enAttente: (() => void) | null = null;
export function quandLu(suite: () => void): void {
  if (!useScanStore.getState().lectureEnCours) {
    suite();
    return;
  }
  const premier = !enAttente;
  enAttente = suite;
  if (!premier) return;
  const fin = useScanStore.subscribe((s) => {
    if (s.lectureEnCours) return;
    fin();
    const geste = enAttente;
    enAttente = null;
    geste?.();
  });
}

/**
 * Fait `suite` — après avoir demandé, si un relevé interrompu attend.
 *
 * `quoi` dit ce qui l'effacera — « le remplacera » ne disait pas qu'on le perd — (« Un nouveau scan »), `geste` nomme le
 * bouton qui confirme (« Nouveau scan »).
 */
export function sansPerdreLeReleve(suite: () => void, quoi: string, geste: string): void {
  if (useScanStore.getState().lectureEnCours) {
    quandLu(() => sansPerdreLeReleve(suite, quoi, geste));
    return;
  }
  if (!useScanStore.getState().brouillon) {
    suite();
    return;
  }
  alerte(
    'Un plan en cours vous attend',
    `${quoi} l’effacera : il n’est pas enregistré. Vous pouvez aussi le reprendre là où il en était.`,
    [
      { label: 'Annuler' },
      { label: 'Reprendre', onPress: () => useScanStore.getState().reprendreBrouillon() },
      { label: geste, danger: true, onPress: suite },
    ],
  );
}
