/**
 * LE FIL DU TRACÉ : « ANNULER » ET « REFAIRE » SUIVENT LES GESTES, pas les
 * écritures du plan.
 *
 * Deux « Annuler » se partageaient l'écran pendant un tracé. Celui de la
 * barre retirait un coin, mais s'éteignait dès que la pièce se fermait ;
 * celui de la colonne restait éteint tant qu'on posait des coins, et, la
 * pièce fermée, il l'emportait avec tous ses coins : un appui de travers
 * coûtait la pièce entière. Un seul reste, et un geste vaut un retour — la
 * pièce fermée se rouvre, le mur tiré repart en entier.
 *
 * Un geste peut avoir écrit le plan (un tracé qui se pose, une pièce qui se
 * ferme) : le fil retient ce qu'était le plan avant et après, et fait faire
 * au magasin le nombre de retours qu'il faut. Il vit en mémoire : après une
 * reprise de brouillon, « Annuler » retire les coins un à un.
 */
import { useScanStore, type TraceEnCours } from '../store/scanStore';

const st = () => useScanStore.getState();
/** Ce qu'un geste peut changer du plan : les mêmes objets, donc la même chose. */
const planVu = () => {
  const s = st();
  return [s.walls, s.openings, s.objects, s.rooms, s.fixtures, s.ceiling, s.notes, s.niveauCourant] as const;
};
type Plan = ReturnType<typeof planVu>;
const memePlan = (a: Plan, b: Plan) => a.every((x, i) => x === b[i]);

interface Etat {
  coins: TraceEnCours['coins'];
  accroches: TraceEnCours['accroches'];
  plan: Plan;
}
const etat = (): Etat => {
  const t = st().traceEnCours;
  return { coins: t?.coins ?? [], accroches: t?.accroches ?? [], plan: planVu() };
};
/** Un geste ne pose pas plus de murs que son tracé n'en compte ; au-delà, on s'arrête. */
const RETOURS_MAX = 40;

export function creerFilDuTrace() {
  let faits: { avant: Etat; apres: Etat }[] = [];
  let defaits: { avant: Etat; apres: Etat }[] = [];
  const poser = (e: Etat) =>
    useScanStore.setState((s) => (s.traceEnCours ? { traceEnCours: { ...s.traceEnCours, coins: e.coins, accroches: e.accroches } } : {}));
  const aller = (vers: Etat, pas: () => void) => {
    for (let n = 0; n < RETOURS_MAX && !memePlan(planVu(), vers.plan); n++) pas();
    poser(vers);
  };
  return {
    /** L'outil se prend ou se range : rien d'avant ne se refait. */
    vider() {
      faits = [];
      defaits = [];
    },
    /** Joue un geste du tracé, et le retient s'il a changé quelque chose. */
    jouer(geste: () => void) {
      const avant = etat();
      geste();
      const apres = etat();
      if (avant.coins === apres.coins && memePlan(avant.plan, apres.plan)) return;
      faits.push({ avant, apres });
      defaits = [];
    },
    /** Rend faux s'il n'y avait rien à défaire ici : c'est au plan de le faire. */
    annuler(): boolean {
      const dernier = faits[faits.length - 1];
      if (dernier && memePlan(planVu(), dernier.apres.plan)) {
        faits.pop();
        defaits.push(dernier);
        aller(dernier.avant, () => st().undo());
        return true;
      }
      const ici = etat();
      if (!dernier && ici.coins.length > 0) {
        const avant = { ...ici, coins: ici.coins.slice(0, -1), accroches: ici.accroches.slice(0, -1) };
        defaits.push({ avant, apres: ici });
        poser(avant);
        return true;
      }
      // Le plan a changé par ailleurs (une pièce ajoutée au menu) : son tour d'abord.
      defaits = [];
      return false;
    },
    refaire(): boolean {
      const prochain = defaits[defaits.length - 1];
      if (!prochain || !memePlan(planVu(), prochain.avant.plan)) return false;
      defaits.pop();
      faits.push(prochain);
      aller(prochain.apres, () => st().redo());
      return true;
    },
    peutRefaire: () => defaits.length > 0,
  };
}
