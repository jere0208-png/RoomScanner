/**
 * UN RELEVÉ INTERROMPU NE S'EFFACE PAS — et ne pose pas de question.
 *
 * Revue « Agathe » : « Dessiner un plan », « Voir un exemple », l'action d'une
 * notification et « Dis Siri, nouveau relevé » remettaient tout à zéro,
 * brouillon compris — le relevé de la veille, perdu d'un appui. On demandait
 * donc : « Un plan en cours vous attend », Annuler, Reprendre ou l'effacer.
 *
 * Demande du patron : « les questions restent des éléments intempestifs et
 * néfastes pour l'expérience utilisateur ». L'app RANGE le plan en cours dans
 * « Mes plans », le dit en passant, et fait ce qu'on a touché.
 *
 * Une seule garde, que chaque porte appelle : une porte qui naîtrait demain
 * n'aurait qu'à faire de même.
 */
import { useScanStore } from '../store/scanStore';
import { alerte } from './alerte';
import { astuce } from './astuce';
import { motDuRangement, rangerLePlanEnCours } from './miseDeCote';

/**
 * ATTEND QUE LE DISQUE SOIT LU — agent « casseur » : une tuile touchée dès que
 * l'accueil paraît ne voyait pas encore le plan en cours, et l'effaçait. Un
 * seul geste attend : le dernier touché.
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

/** Le geste qui part dès que le plan en cours est écrit ; `null` : rien ne s'écrit. */
let apresLeRangement: (() => unknown) | null = null;

/**
 * Fait `suite` — après avoir rangé, si un relevé interrompu attend.
 *
 * RIEN NE PART AVANT QUE LE PLAN SOIT SUR LE DISQUE : `suite` remet tout à
 * zéro, brouillon compris. Pas écrit (stockage plein), elle n'a pas lieu, et on
 * le dit. Un second appui pendant l'écriture remplace le premier : sans cela,
 * il ne voyait plus de brouillon et partait tout de suite.
 */
export function sansPerdreLeReleve(suite: () => unknown): void {
  if (useScanStore.getState().lectureEnCours) {
    quandLu(() => sansPerdreLeReleve(suite));
    return;
  }
  if (apresLeRangement) {
    apresLeRangement = suite;
    return;
  }
  const enCours = useScanStore.getState().brouillon;
  if (!enCours) {
    suite();
    return;
  }
  apresLeRangement = suite;
  rangerLePlanEnCours()
    .catch(() => 'echec' as const)
    .then(async (sorte) => {
      const geste = apresLeRangement;
      apresLeRangement = null;
      if (sorte === 'echec') {
        alerte(
          'Le plan en cours n’a pas pu être rangé',
          'Le stockage du téléphone est peut-être plein. Rien n’a été remplacé : libérez de la place, puis recommencez.',
        );
        return;
      }
      await geste?.();
      // Après, et non avant : un scan qui démarre fait taire ce qui attendait.
      if (sorte !== 'rien') astuce(motDuRangement(sorte, enCours.name ?? ''), { icone: 'save' });
    })
    .catch(() => {});
}
