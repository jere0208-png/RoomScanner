/**
 * TOUTES LES CASES À LA FOIS : flou × glissement × bruit × densité × marche.
 *
 * Tiré condition par condition, le lecteur du haut des murs était juste partout où
 * l'on regardait, et faux à côté : chaque tirage neuf y trouvait un bandeau. Ici
 * chaque scène tombe dans une case, bords compris, et l'on compte les cases vides.
 *
 * `partDeLaGrille(p, n)` rend la part `p` sur `n` ; `moitie` partage les graines :
 * on règle sur la première, et l'on n'ouvre la seconde qu'une fois.
 */
import { hasard } from './scenesDuScan';
import type { ReglagesDuMur } from './scenesDesMurs';
import { autourDeLaScene, filmerHaut, filmerHautSelon, tirerHaut, type SceneDeHaut } from './scenesDesRetombees';

export const AXES = {
  /** Le dernier flou que le lecteur accepte est entre le troisième et le quatrième. */
  flou: [0.6, 1, 1.15, 2],
  glisse: [0, 0.01, 0.02, 0.035, 0.05, 0.07],
  /** Ce que l'image flotte, et le grain d'un pixel (m). */
  bruit: [[0.005, 0.002], [0.01, 0.003], [0.018, 0.004], [0.026, 0.006]],
  /** Combien d'images, en combien de passages. */
  images: [[14, 2], [28, 2], [56, 4], [90, 4]],
  /** À combien du mur, et de combien on regarde de côté. */
  marche: [[0.8, 1.4, 0], [1.4, 2.6, 0], [2.6, 3.3, 0], [0.8, 1.4, 1.2], [1.4, 2.6, 2], [2.6, 3.3, 2.5], [1.2, 3.3, 0.8]],
} as const;
export const CASES = Object.values(AXES).reduce((n, a) => n * a.length, 1);
type Famille = SceneDeHaut['famille'];
const CREUX: Famille[] = ['cantonniere', 'cantonniereRigide', 'bandeauMurAMur', 'lameMince'];
const AUTRES: Famille[] = ['corniche', 'climatiseur', 'meubleHaut', 'cuisine', 'placardToit', 'poutreEnTravers', 'rampant', 'rampantDoux', 'petitRampant', 'nu', 'rideauAuPlafond', 'voilageTendu', 'fauxPlafond', 'fauxPlafondLarge', 'ilot'];
const VRAIS: Famille[] = ['murAMur', 'murAMurRideaux', 'enAngle', 'caissonnage', 'poutre', 'arreteTropHaut', 'debordant', 'aMiMur'];

/** Les dix scènes d'une case : quatre creux, trois autres pièges, trois vrais. Les familles tournent d'une case à l'autre. */
const famillesDe = (c: number): Famille[] => [
  ...CREUX, ...[0, 1, 2].map((k) => AUTRES[(c * 5 + k * 4 + Math.floor(c / 12)) % AUTRES.length]), ...[0, 1, 2].map((k) => VRAIS[(c * 3 + k * 3 + Math.floor(c / 8)) % VRAIS.length]),
];

export function reglagesDe(c: number): { rangs: number[]; reglages: ReglagesDuMur } {
  const rangs: number[] = [];
  for (const a of Object.values(AXES)) { rangs.push(c % a.length); c = Math.floor(c / a.length); }
  const [f, g, b, i, m] = rangs;
  const [bruit, images, marche] = [AXES.bruit[b], AXES.images[i], AXES.marche[m]];
  return {
    rangs,
    reglages: {
      flou: AXES.flou[f], derive: AXES.glisse[g], bruitLent: bruit[0], grain: bruit[1], moyens: 0.25,
      images: images[0], passages: images[1], recul: [marche[0], marche[1]], biais: marche[2],
    },
  };
}

/** Une scène de la grille, filmée. `bave` : ce que lirait une mesure pessimiste, 7 % trop court. */
export function sceneDeLaGrille(c: number, k: number, tirage: number) {
  const { rangs, reglages } = reglagesDe(c);
  const famille = famillesDe(c)[k];
  const h = hasard(tirage * 15485863 + c * 104729 + k * 1299709 + 17);
  const s = tirerHaut(famille, h);
  const d = { ...filmerHaut(s, h, reglages), bave: reglages.flou! * 0.93 };
  return { c, k, rangs, famille, piege: k < 7, moitie: (c + k) % 2, s, d, autour: autourDeLaScene(s) };
}

/** Une scène de la grille, au flou qu'on veut, lue selon plusieurs idées du « vu de loin ». */
export function sceneSelon(c: number, k: number, tirage: number, flou: number, loins: Parameters<typeof filmerHautSelon>[3]) {
  const { rangs, reglages } = reglagesDe(c);
  const famille = famillesDe(c)[k];
  const h = hasard(tirage * 15485863 + c * 104729 + k * 1299709 + 17);
  const s = tirerHaut(famille, h);
  return { rangs, famille, piege: k < 7, s, lus: filmerHautSelon(s, h, { ...reglages, flou }, loins), autour: autourDeLaScene(s) };
}
