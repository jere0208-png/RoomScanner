/**
 * LE PASSAGE DU PLAN À LA MAQUETTE, ET RETOUR — d'un seul mouvement.
 *
 * Demande du patron (31/12/2026) : « il faut vraiment améliorer la fluidité et
 * la rapidité du passage du 2D en 3D et inversement, sans défaut apparent ».
 * Le chemin se calcule ICI, une fois, à l'appui : une suite de poses que la
 * carte graphique parcourt seule (voir `RoomScanVisite.passer`). L'écran peut
 * se redessiner pendant ce temps, rien ne saccade ; et c'est elle qui dit
 * quand c'est fini, pas une horloge à côté.
 */
import { cameraOrbite } from '../geometry/maquette3d';
import { type View3DParams } from '../components/Iso3DView';
import { INCLINAISON_D_OUVERTURE, type CadreDeLaMaquette, vueEntre } from './vueMaquette';

export type SensDuPassage = 'monte' | 'descend';

/** En millisecondes. Le retour s'allonge avec le chemin à faire, sans dépasser `retourMax`. */
export const PASSAGE = { monte: 340, retourMin: 280, retourMax: 440, fonduDuPlan: 140, retourDuPlan: 150, noms: 160, calme: 160 } as const;

/** Combien de poses décrivent le chemin : la carte graphique lie l'une à l'autre. */
const POSES = 24;
/** Nombres par pose : l'avancée de la levée (0 à 1), puis l'orbite. */
export const TAILLE_DE_POSE = 12;

const borne = (t: number) => Math.min(1, Math.max(0, t));
const sortie = (t: number) => 1 - Math.pow(1 - borne(t), 3);
const douce = (t: number) => { const b = borne(t); return b * b * (3 - 2 * b); };

/**
 * L'œil. Au retour, départ franc, arrivée douce. À l'aller il PENCHE (vote 96) : il attend
 * que le plan, qui ne bouge pas, se soit effacé, sinon ses traits se dédoublent ; et il est
 * presque arrivé quand les noms paraissent (voir `departDesNoms`).
 */
export const avanceDeLOeil = (t: number, sens: SensDuPassage): number => (sens === 'monte' ? sortie(borne(t) * borne(t)) : sortie(t));

/**
 * Les murs. Ils se lèvent tout de suite ; au retour ils se replient quand
 * l'œil est presque à plomb, sinon la maison s'écraserait sous nos yeux. Déjà à
 * plomb, il n'y a rien à attendre : l'appui se voit aussitôt.
 */
export const avanceDesMurs = (t: number, sens: SensDuPassage, penche = 90): number => {
  if (sens === 'monte') return sortie(t);
  const attente = 0.2 * borne(penche / 20);
  return douce((t - attente) / (0.9 - attente));
};

/** À l'aller, les noms et les cotes paraissent à la fin de la course : plus tôt, la maquette glisserait encore dessous. */
export const departDesNoms = (duree: number): number => Math.max(0, duree - PASSAGE.noms);

/** Ce que dure le retour, selon ce qu'il reste à redresser et à tourner. De la vue d'ouverture, le plus court : il n'a pas à s'allonger parce qu'elle penche. */
export function dureeDuRetour(de: View3DParams, vers: View3DParams): number {
  const tour = Math.abs(((((vers.theta - de.theta + 180) % 360) + 360) % 360) - 180);
  return Math.round(Math.min(PASSAGE.retourMax, PASSAGE.retourMin + Math.max(0, Math.abs(de.tilt - vers.tilt) - INCLINAISON_D_OUVERTURE) * 2 + tour * 0.5));
}

export interface CheminDuPassage {
  sens: SensDuPassage;
  de: View3DParams;
  vers: View3DParams;
  duree: number;
}

/** La vue où l'on en est, `ms` après le départ : de quoi repartir dans l'autre sens. */
export function vueEnRoute(c: CheminDuPassage, ms: number): View3DParams {
  return vueEntre(c.de, c.vers, avanceDeLOeil(c.duree > 0 ? ms / c.duree : 1, c.sens));
}

/** Le chemin, à plat dans un seul tableau : `TAILLE_DE_POSE` nombres par pose. */
export function posesDuPassage(c: CheminDuPassage, cadre: CadreDeLaMaquette, hautDesMurs: number): number[] {
  const out: number[] = [];
  for (let i = 0; i <= POSES; i++) {
    const t = i / POSES;
    const vue = t >= 1 ? c.vers : vueEntre(c.de, c.vers, avanceDeLOeil(t, c.sens));
    out.push(avanceDesMurs(t, c.sens, Math.abs(c.de.tilt - c.vers.tilt)), ...cameraOrbite(vue, cadre.centre, cadre.rayon, cadre.layout, hautDesMurs));
  }
  return out;
}
