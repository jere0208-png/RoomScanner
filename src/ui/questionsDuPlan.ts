/**
 * CE QUE LE SCAN CROIT AVOIR VU, DEMANDÉ SUR LE PLAN — un coffre de volet.
 *
 * Une question à la fois, dans la bulle des astuces, la baie entourée sur le
 * plan. Laissée sans réponse, elle revient à la prochaine ouverture de l'app ;
 * « Non » est retenu sur la baie et ne se redemande jamais.
 */
import { coffresADemander, questionDuCoffre } from '../geometry/coffreLidar';
import type { WallSeg } from '../geometry/floorplan';
import { astuce, useAstuce } from './astuce';

/** Déjà montrées depuis l'ouverture de l'app. */
const montrees = new Set<string>();

export function demanderLesCoffres(baies: readonly WallSeg[], repondre: (id: string, oui: boolean) => void) {
  for (const o of coffresADemander(baies)) {
    if (montrees.has(o.id)) continue;
    montrees.add(o.id);
    astuce(questionDuCoffre(o), {
      icone: 'coffre',
      cible: o.id,
      action: { label: 'Oui', faire: () => repondre(o.id, true) },
      refus: { label: 'Non', faire: () => repondre(o.id, false) },
    });
  }
}

/** On quitte le plan, l'étage ou la 2D : celles qu'on n'a pas vues passer attendront le retour. */
export function rangerLesQuestions() {
  for (const { cible } of useAstuce.getState().file) if (cible) montrees.delete(cible);
  useAstuce.getState().oublierLesQuestions();
}
