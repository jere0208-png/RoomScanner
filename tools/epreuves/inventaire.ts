/**
 * CE QU'UN LOGEMENT CONTIENT, CONTRE CE QUE LE PLAN EN DIT.
 *
 * Les autres bancs partent d'un lecteur et lui cherchent des pièges. Celui-ci
 * part du logement : dix choses qu'on y trouve, qu'un visiteur voit, et que le
 * plan devrait porter. Il ne connaît aucun lecteur. Une pièce entière se filme
 * (`camera.ts`), passe par ce que le natif envoie aujourd'hui, puis par le vrai
 * chemin de l'app ; le juge ne regarde que le plan fini (`docs/qualite/inventaire.md`).
 *
 * `matiere` compte à part ce que le LiDAR a vu de la chose : dans la mémoire du
 * natif, puis dans ce qui passe au JavaScript. Une chose vue et absente du plan
 * se corrige avec ce qu'on a déjà ; une chose jamais vue, non.
 *
 * CE QU'IL NE PROUVE PAS : ce que RoomPlan rend de chaque chose est une
 * SUPPOSITION, écrite dans `roomplan` de chaque scène ; aucun relevé réel ne l'a
 * confirmée. Repère d'une pièce : `x` et `z` au sol, `y` depuis le sol. Mètres.
 */
import type { DevantDeMur, ObjectData, ScanResult, SurfaceData, VolumeReleve } from 'react-native-room-scan';
import { pointInPolygon } from '../../src/geometry/appearance';
import type { CelluleDeMur } from '../../src/geometry/retours';
import { carteDuPlafondVu, type EmpriseAuSol } from './carteDuPlafond';
import { baveDuScan, filmer, retenir, type Prise, type Reglages, type V3 } from './camera';
import { plier } from './scenesDesMurs';
import { plierHaut } from './scenesDesRetombees';
import type { hasard } from './scenesDuScan';

type Hasard = ReturnType<typeof hasard>;
type Vu = ReturnType<typeof retenir>[number];
type Bornes = [de: number, a: number];
type Coin = [x: number, z: number];

/** Un volume plein, d'équerre avec la pièce. */
interface Boite { x: Bornes; y: Bornes; z: Bornes }
/** Un rideau pendu devant le mur du fond (`z = 0`), plissé. */
interface Tissu { x: Bornes; y: Bornes; z: number; pli: number; onde: number }
/** Un creux dans un mur : une niche, ou une baie dans son embrasure (`verre` : rien n'en revient). */
interface Creux { mur: number; u: Bornes; v: Bornes; fond: number; verre?: boolean }

/** Ce que RoomPlan saurait dire d'une surface. `polygone` et `courbe` existent chez Apple ; notre natif ne les passe pas. */
interface SurfaceApple {
  type: SurfaceData['type'];
  a: Coin;
  b: Coin;
  bas: number;
  haut: number;
  porteur?: number;
  polygone?: [u: number, v: number][];
  courbe?: { rayon: number };
}

export interface Piece {
  L: number;
  P: number;
  H: number;
  pleins: Boite[];
  tissus: Tissu[];
  creux: Creux[];
  /** Un rampant : le plafond monte de `y0` au mur du fond, de `pente` par mètre. */
  rampant?: { y0: number; pente: number };
}

export const FAMILLES = [
  'radiateur', 'retombee', 'gaine', 'fauxPlafond', 'poutre', 'rampant', 'marche', 'arrondi', 'niche', 'embrasure',
] as const;
export type FamilleDuLogement = (typeof FAMILLES)[number];

export interface SceneDuLogement {
  famille: FamilleDuLogement;
  piece: Piece;
  apple: SurfaceApple[];
  sols?: { coins: Coin[]; y: number }[];
  objets?: { category: string; boite: Boite }[];
  /** Les points qui sont de la chose cherchée. */
  sien: (p: V3) => boolean;
  /** Où elle est vraiment, quand c'est un volume ; ou le vrai contour de la pièce. De quoi éprouver le juge lui-même. */
  choses?: Boite[];
  contour?: Coin[];
  /** Le plan la porte-t-il ? */
  juge: (p: PlanRendu) => boolean;
}

/** Le plan fini, ramené dans le repère de la pièce. */
export interface PlanRendu {
  murs: { a: Coin; b: Coin; hauteur: number; pied: number; epaisseur?: number }[];
  baies: { type: string; m: Coin; niche: boolean }[];
  objets: { category: string; modele?: string; nom?: string; c: V3; large: number; profond: number; haut: number; cap: number }[];
  pieces: { nom: string; aire: number; pts: Coin[]; plafond?: { hMin: number; hMax: number; surfaceHabitable: number | null } | null; pied?: number }[];
  /** La hauteur libre que le plan annonce en ce point. */
  hauteur: (x: number, z: number) => number;
  /** Le sol que la 3D y dessine, au-dessus du plus bas. */
  sol: (x: number, z: number) => number;
}

/** Les conditions d'un scan ordinaire. `images` : regards sur chaque mur de quatre mètres ; `passages` : en combien d'allers et retours, chacun avec son glissement ; `bave` : le flou que lirait une pièce meublée, ou vide une porte ouverte (sinon on ne lit que ce qu'elle montre). */
export const CONDITIONS_DU_LOGEMENT: Record<string, Partial<Reglages> & { images?: number; passages?: number; bave?: number; viseHaut?: number; rideaux?: boolean; meubles?: boolean }> = {
  'bon scan': {},
  'rideaux': { rideaux: true },
  'peu de lumière': { moyens: 0.7, flou: 1, bruitLent: 0.008 },
  'meubles devant': { meubles: true },
  'passage rapide': { images: 12, flou: 1 },
  'haut jamais visé': { viseHaut: 1.5 },
  // Le premier relevé reçu : du bruit, et un suivi qui glisse de quelques centimètres d'un passage à l'autre.
  'vrai relevé': { images: 56, passages: 4, flou: 1, bruitLent: 0.018, grain: 0.004, derive: 0.05, moyens: 0.25 },
  'vrai relevé, porte ouverte': { images: 56, passages: 4, flou: 1, bruitLent: 0.018, grain: 0.004, derive: 0.05, moyens: 0.25, bave: 1 },
  'vrai relevé, flou 2 px': { images: 56, passages: 4, flou: 2, bruitLent: 0.018, grain: 0.004, derive: 0.05, moyens: 0.25 },
};
/** Trois fois moins d'images, nettes : de quoi tenir dans la suite de tests. */
const SURVOL = { images: 8 };

const dans = (v: number, [a, b]: Bornes, jeu = 0) => v > a - jeu && v < b + jeu;
const contourDe = (p: Piece): Coin[] => [[0, 0], [p.L, 0], [p.L, p.P], [0, p.P]];
const longueurs = (p: Piece) => [p.L, p.P, p.L, p.P];
/** Des murs de RoomPlan le long d'un contour. */
export const mursLeLong = (c: Coin[], haut: number): SurfaceApple[] => c.map((a, i) => ({ type: 'wall', a, b: c[(i + 1) % c.length], bas: 0, haut }));
/** Le long du mur `i`, depuis son pied, vers la pièce. */
function chezLeMur(p: Piece, i: number, [x, y, z]: V3): V3 {
  return i === 0 ? [x, y, z] : i === 1 ? [z, y, p.L - x] : i === 2 ? [p.L - x, y, p.P - z] : [p.P - z, y, x];
}
const versLaPiece = (i: number, [u, y, w]: V3): V3 => (i === 0 ? [u, y, w] : i === 1 ? [-w, y, u] : i === 2 ? [-u, y, -w] : [w, y, -u]);
const plafondNu = (p: Piece, z: number) => (p.rampant ? Math.min(p.H, p.rampant.y0 + p.rampant.pente * z) : p.H);
/** La hauteur libre vraie, sous tout ce qui pend. */
export function hauteurVraie(p: Piece, x: number, z: number): number {
  const pend = p.pleins.filter((b) => b.y[1] >= p.H - 0.01 && b.y[0] > 1.5 && dans(x, b.x) && dans(z, b.z)).map((b) => b.y[0]);
  return Math.min(plafondNu(p, z), ...pend);
}

/** Le premier point que touche un rayon, en `t` ; `null` : une vitre. */
function toucher(p: Piece, o: V3, d: V3): number | null {
  let t = Infinity;
  for (const b of p.pleins) {
    let [de, a] = [0, Infinity];
    [b.x, b.y, b.z].forEach(([min, max], i) => {
      const [q, r] = [(min - o[i]) / d[i], (max - o[i]) / d[i]];
      de = Math.max(de, Math.min(q, r));
      a = Math.min(a, Math.max(q, r));
    });
    if (de <= a && de > 1e-6 && de < t) t = de;
  }
  for (const f of p.tissus) {
    let k = (f.z - o[2]) / d[2];
    for (let i = 0; i < 6; i++) k = (f.z + f.pli * Math.sin((o[0] + d[0] * k) * f.onde) - o[2]) / d[2];
    if (k > 1e-6 && k < t && dans(o[0] + d[0] * k, f.x) && dans(o[1] + d[1] * k, f.y)) t = k;
  }
  // Sol, plafond, rampant.
  const k = d[1] < 0 ? -o[1] / d[1] : (p.H - o[1]) / d[1];
  if (k > 0 && k < t) t = k;
  if (p.rampant) {
    const q = (p.rampant.y0 + p.rampant.pente * o[2] - o[1]) / (d[1] - p.rampant.pente * d[2]);
    if (q > 1e-6 && q < t) t = q;
  }
  // Les quatre murs, et ce qui y est creusé.
  for (let i = 0; i < 4; i++) {
    const [q, e] = [chezLeMur(p, i, o), versLeMur(i, d)];
    if (e[2] >= 0) continue;
    const m = -q[2] / e[2];
    if (m >= t) continue;
    const c = p.creux.find((x) => x.mur === i && dans(q[0] + e[0] * m, x.u) && dans(q[1] + e[1] * m, x.v));
    if (!c) { t = m; continue; }
    const fond = (-c.fond - q[2]) / e[2];
    const joue = ((e[0] > 0 ? c.u[1] : c.u[0]) - q[0]) / e[0];
    const tablette = ((e[1] > 0 ? c.v[1] : c.v[0]) - q[1]) / e[1];
    const bord = Math.min(joue > 0 ? joue : Infinity, tablette > 0 ? tablette : Infinity);
    if (c.verre && fond < bord) return null;
    t = Math.min(fond, bord);
  }
  return t;
}
/** Une direction, dans le repère du mur `i`. */
const versLeMur = (i: number, [x, y, z]: V3): V3 => (i === 0 ? [x, y, z] : i === 1 ? [z, y, -x] : i === 2 ? [-x, y, -z] : [-z, y, x]);

/** On longe chaque mur à l'aller, puis au retour, en balayant de haut en bas. */
function visiter(p: Piece, h: Hasard, reg: (typeof CONDITIONS_DU_LOGEMENT)[string], baves: number[]): Vu[] {
  const { images = 28, passages = 2, viseHaut = 2.2, viseBas = 0.4 } = { viseBas: 0.4, ...reg };
  const prises: Prise[] = [];
  for (let i = 0; i < 4; i++) {
    const [long, fond] = [longueurs(p)[i], longueurs(p)[(i + 1) % 4]];
    const parPassage = Math.max(3, Math.round((images * long) / (4 * passages)));
    const sens = h.nu() < 0.5 ? 1 : -1;
    for (let k = 0; k < passages * parPassage; k++) {
      const passage = Math.floor(k / parPassage);
      const s = ((k % parPassage) + h.nu()) / parPassage;
      const u = long / 2 + (passage % 2 ? -sens : sens) * (s - 0.5) * (long - 0.8);
      const [w, y] = [Math.min(fond - 0.4, h.entre(1.4, 2.4)), h.entre(1.35, 1.55)];
      const vise: V3 = [u + h.entre(-0.9, 0.9), viseBas + (viseHaut - viseBas) * (0.5 + 0.5 * Math.sin(k * 1.9 + sens)), 0];
      const enPiece = ([a, b, c]: V3): V3 => { const c0 = contourDe(p)[i]; const q = versLaPiece(i, [a, b, c]); return [c0[0] + q[0], b, c0[1] + q[2]]; };
      const oeil = enPiece([u, y, w]);
      // Sous un rampant, on se baisse : au-dessus de la pente, l'œil filmait le dessus du toit.
      prises.push({ oeil: [oeil[0], Math.min(oeil[1], plafondNu(p, oeil[2]) - 0.2), oeil[2]], vise: enPiece(vise), passage });
    }
  }
  return retenir(filmer((o, d) => toucher(p, o, d), prises, h, reg, baves), h);
}

/** Ce que `devant` (`RoomScanAbords.swift`) garde d'un mur : rien de couché, 3,20 m au plus haut, 88 cm devant, 40 derrière. */
function cellulesDuMur(p: Piece, i: number, vus: Vu[]): CelluleDeMur[] {
  const compte = new Map<string, CelluleDeMur>();
  for (const x of vus) {
    if (Math.abs(x.n[1]) > Math.SQRT1_2) continue;
    const [u, v, w] = chezLeMur(p, i, x.p);
    if (u < 0 || u >= longueurs(p)[i] || v < 0 || v >= 3.2 || w < -0.4 || w >= 0.88) continue;
    const n = versLeMur(i, x.n);
    const face = (Math.abs(n[2]) >= Math.abs(n[0]) ? (n[2] > 0 ? 0 : 1) : n[0] > 0 ? 2 : 3) as CelluleDeMur['face'];
    const c = { u: (Math.floor(u / 0.02) + 0.5) * 0.02, v: (Math.floor(v / 0.1) + 0.5) * 0.1, w: (Math.floor((w + 0.4) / 0.01) + 0.5) * 0.01 - 0.4, face, n: 1, seul: !x.deux, moyen: !x.sur };
    const cle = [c.u, c.v, c.w, face, c.seul, c.moyen].join();
    const deja = compte.get(cle);
    if (deja) deja.n = Math.min(7, deja.n + 1);
    else compte.set(cle, c);
  }
  return [...compte.values()];
}

/** Ce que `auDessus` garde du haut d'un mur, s'il est arrêté trop bas ou si quelque chose pend devant lui. */
function dessusDuMur(p: Piece, i: number, haut: number, tropBas: boolean, vus: Vu[]): string | null {
  const colonnes = new Set<number>();
  const lus = vus.flatMap((x) => {
    const [u, y, w] = chezLeMur(p, i, x.p);
    const v = y - haut;
    if (u < 0 || u > longueurs(p)[i] || v < -0.75 || v > 0.9 || w < -0.2 || w > 1.2) return [];
    const n = versLeMur(i, x.n);
    const quoi = Math.abs(n[1]) > Math.SQRT1_2 ? 3 : Math.abs(n[2]) >= Math.abs(n[0]) ? (n[2] > 0 ? 0 : 1) : 2;
    if (quoi === 3 && v < -0.08 && v > -0.65 && w > 0.04 && w < 0.6) colonnes.add(Math.floor(u * 10));
    return [{ u, v, w, quoi, moyen: !x.sur, loin: x.loin }];
  });
  if (!tropBas && colonnes.size < 6) return null;
  const garde = Math.min(lus.length, 5000);
  return plierHaut(Array.from({ length: garde }, (_, k) => lus[Math.floor((k * lus.length) / garde)]));
}

/** Ce que `auHaut` garde d'une baie : 75 cm de chaque côté, de 60 sous son haut à 76 au-dessus, 60 devant, 20 derrière. */
function hautDeLaBaie(p: Piece, i: number, m: number, large: number, haut: number, vus: Vu[]) {
  const [surs, moyens]: V3[][] = [[], []];
  for (const x of vus) {
    const [u, v, w] = chezLeMur(p, i, x.p);
    if (Math.abs(u - m) < large / 2 + 0.75 && v > haut - 0.6 && v < haut + 0.76 && w > -0.2 && w < 0.6) (x.sur ? surs : moyens).push([u - m, v - haut, w]);
  }
  const mm = (xs: V3[]) => { const n = Math.min(xs.length, 5000); return Array.from({ length: n }, (_, k) => xs[Math.floor((k * xs.length) / n)].map((v) => Math.round(v * 1000))).flat(); };
  return { profondeur: mm(surs), moyens: mm(moyens), maillage: [], regard: { champ: 20, pres: 20, lent: 20, lus: surs.length, faibles: moyens.length } };
}

const idDe = (k: number) => `00000000-0000-4000-8000-${String(k).padStart(12, '0')}`;
const RECUL_DU_SOL = 1.4;

/**
 * CE QUE NOTRE NATIF PASSE D'UNE SURFACE (`surfacesJSON`, `RoomScanManager.swift`) :
 * une longueur, UNE hauteur, une place. `polygone` et `courbe` s'arrêtent là ;
 * `inventaire.test.ts` surveille le Swift, et ce traducteur changera avec lui.
 */
function traduire(s: SurfaceApple, k: number, tourner: (c: Coin) => Coin, h: Hasard): SurfaceData {
  const [a, b] = [s.a, s.b].map(([x, z]) => tourner([x + h.bruit(0.007), z + h.bruit(0.007)]));
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  return {
    id: idDe(k), type: s.type, category: s.type, confidence: 'high', length: L, height: s.haut - s.bas,
    ...(s.porteur !== undefined ? { parentId: idDe(s.porteur) } : {}),
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (a[0] + b[0]) / 2, (s.haut + s.bas) / 2 - RECUL_DU_SOL, (a[1] + b[1]) / 2, 1],
  } as SurfaceData;
}

export interface Releve { brut: ScanResult; cap: number; vus: Vu[] }

/** La pièce filmée, et ce que l'iPhone en enverrait. `maillage` : comme si ARKit avait rendu tout le plafond, ce qu'aucun relevé n'a encore montré. */
export function relever(s: SceneDuLogement, h: Hasard, condition: string = 'survol', maillage = false): Releve {
  const reg = CONDITIONS_DU_LOGEMENT[condition] ?? SURVOL;
  const cap = h.entre(0, Math.PI);
  const tourner = ([x, z]: Coin): Coin => [x * Math.cos(cap) - z * Math.sin(cap), x * Math.sin(cap) + z * Math.cos(cap)];
  const p: Piece = { ...s.piece, pleins: [...s.piece.pleins], tissus: [...s.piece.tissus] };
  const baie = p.creux.find((c) => c.verre && c.mur === 0);
  if (reg.rideaux && baie) {
    // Ouverts, poussés de chaque côté, comme on scanne de jour.
    for (const x of [[baie.u[0] - 0.3, baie.u[0] + 0.02], [baie.u[1] - 0.02, baie.u[1] + 0.3]] as Bornes[]) p.tissus.push({ x: [Math.max(0.02, x[0]), Math.min(p.L - 0.02, x[1])], y: [0.03, Math.min(p.H - 0.05, baie.v[1] + 0.12)], z: h.entre(0.17, 0.22), pli: h.entre(0.03, 0.05), onde: h.entre(60, 110) });
  }
  const objets = [...(s.objets ?? [])];
  if (reg.meubles) {
    // Une commode et une armoire, au tiers de chaque long mur ; RoomPlan les déclare.
    for (const [x, large, haut, fond] of [[p.L * 0.12, 0.9, 0.85, 0.42], [p.L * 0.62, 1, 1.95, 0.55]]) for (const avant of [true, false]) {
      const z0 = avant ? 0 : p.P;
      const b: Boite = { x: [x, x + large], y: [0, haut], z: avant ? [z0, z0 + fond] : [z0 - fond, z0] };
      p.pleins.push(b);
      objets.push({ category: 'storage', boite: b });
    }
  }
  // Ces deux-là se lisent dans ce que RoomPlan rend, pas dans la profondeur.
  const baves: number[] = [];
  const vus = s.famille === 'marche' || s.famille === 'arrondi' ? [] : visiter(p, h, reg, baves);
  const bave = reg.bave ?? baveDuScan(baves);
  const surfaces = s.apple.map((x, k) => traduire(x, k, tourner, h));
  const L = longueurs(p);
  const devants: DevantDeMur[] = vus.length === 0 ? [] : [0, 1, 2, 3].map((i) => {
    const t = surfaces[i].transform!;
    return {
      id: surfaces[i].id, longueur: L[i], hauteur: p.H, cote: 1, cases: plier(cellulesDuMur(p, i, vus)),
      baies: p.creux.filter((c) => c.mur === i && c.verre).map((c) => c.u.map((u) => Math.round(u * 1000))),
      meubles: objets.filter((o) => i % 2 === 0 && (i === 0 ? o.boite.z[0] < 0.1 : o.boite.z[1] > p.P - 0.1)).map((o) => (i === 0 ? o.boite.x : [p.L - o.boite.x[1], p.L - o.boite.x[0]]).map((u) => Math.round(u * 1000))),
      place: [t[12], t[14], t[0], t[2]],
    };
  });
  const hauts = s.apple.slice(0, 4).map((x) => x.haut);
  const dessusDesMurs = vus.length === 0 ? [] : [0, 1, 2, 3].flatMap((i) => {
    const t = surfaces[i].transform!;
    const d = dessusDuMur(p, i, hauts[i], hauts.some((y) => y > hauts[i] + 0.06 && y < hauts[i] + 0.9), vus);
    return d ? [{ id: surfaces[i].id, longueur: L[i], hauteur: hauts[i], cote: 1 as const, points: d, bave, place: [t[12], t[14], t[0], t[2]] }] : [];
  });
  const abords: ScanResult['abords'] = {};
  p.creux.filter((c) => c.verre).forEach((c) => {
    const k = s.apple.findIndex((x) => x.type === 'window' && x.porteur === c.mur);
    if (k >= 0 && vus.length) abords[idDe(k)] = hautDeLaBaie(p, c.mur, (c.u[0] + c.u[1]) / 2, c.u[1] - c.u[0], c.v[1], vus);
  });
  const objects = objets.map(({ category, boite: b }, k) => {
    const [x, z] = tourner([(b.x[0] + b.x[1]) / 2, (b.z[0] + b.z[1]) / 2]);
    return {
      id: idDe(900 + k), category, confidence: 'high', width: b.x[1] - b.x[0], height: b.y[1] - b.y[0], depth: b.z[1] - b.z[0],
      transform: [Math.cos(cap), 0, Math.sin(cap), 0, 0, 1, 0, 0, -Math.sin(cap), 0, Math.cos(cap), 0, x, (b.y[0] + b.y[1]) / 2 - RECUL_DU_SOL, z, 1],
    } as ObjectData;
  });
  /* La carte que le natif tire de cette profondeur, dans le repère du relevé. */
  const auSol = (t: number[], large: number, profond: number, haut: number): EmpriseAuSol => ({ c: [t[12], t[14]], u: [t[0], t[2]], large, profond, bas: t[13] - haut / 2, haut: t[13] + haut / 2 });
  const carte = carteDuPlafondVu(
    vus.map((x) => { const [a, b] = tourner([x.p[0], x.p[2]]); return { p: [a, x.p[1] - RECUL_DU_SOL, b] as V3, n: x.n }; }),
    surfaces.filter((x) => x.type === 'wall').map((x) => auSol(x.transform!, x.length, 0, x.height)),
    objects.map((o) => auSol(o.transform, o.width, o.depth, o.height)));
  return {
    cap, vus,
    brut: {
      ...(carte ? { volume: carte } : {}),
      modelPath: '', passages: 1, surfaces, objects, devants, abords, dessusDesMurs,
      ...(s.sols ? { sols: s.sols.map((x, k) => ({ id: idDe(800 + k), coins: x.coins.flatMap(tourner), y: x.y - RECUL_DU_SOL })) } : {}),
      ...(maillage ? { maillage: { ancres: 9, faces: 9, sommets: 9, classe: true, volume: carteDuPlafond(p, tourner) } } : {}),
    } as unknown as ScanResult,
  };
}

/** La carte de 25 cm que le maillage donnerait, parfaite. */
function carteDuPlafond(p: Piece, tourner: (c: Coin) => Coin): VolumeReleve {
  const pas = 0.25;
  const coins = contourDe(p).map(tourner);
  const [xs, zs] = [coins.map((c) => c[0]), coins.map((c) => c[1])];
  const [minX, minZ] = [Math.floor(Math.min(...xs) / pas) * pas, Math.floor(Math.min(...zs) / pas) * pas];
  const [cols, rows] = [Math.ceil((Math.max(...xs) - minX) / pas), Math.ceil((Math.max(...zs) - minZ) / pas)];
  const cases = Array.from({ length: cols * rows }, () => [0, 0]);
  for (let x = 0.02; x < p.L; x += 0.04) for (let z = 0.02; z < p.P; z += 0.04) {
    const [a, b] = tourner([x, z]);
    const c = cases[Math.floor((b - minZ) / pas) * cols + Math.floor((a - minX) / pas)];
    c[0] += hauteurVraie(p, x, z);
    c[1]++;
  }
  return { sol: -RECUL_DU_SOL, pas, minX, minZ, cols, rows, plafond: cases.map(([s, n]) => (n > 1 ? Math.round((100 * s) / n) : 0)) };
}

/** Ce que le LiDAR a vu de la chose : points gardés par le natif, et la part qui en passe au JavaScript. */
export function matiere(s: SceneDuLogement, r: Releve): { natif: number; passe: number } {
  const siens = r.vus.filter((x) => s.sien(x.p));
  const passe = siens.filter((x) => {
    const devant = [0, 1, 2, 3].some((i) => {
      const [u, v, w] = chezLeMur(s.piece, i, x.p);
      return Math.abs(x.n[1]) <= Math.SQRT1_2 && u >= 0 && u < longueurs(s.piece)[i] && v >= 0 && v < 3.2 && w >= -0.4 && w < 0.88;
    });
    const auHaut = s.piece.creux.some((c) => {
      const [u, v, w] = chezLeMur(s.piece, c.mur, x.p);
      return c.verre && dans(u, c.u, 0.75) && v > c.v[1] - 0.6 && v < c.v[1] + 0.76 && w > -0.2 && w < 0.6;
    });
    return devant || auHaut;
  });
  return { natif: siens.length, passe: passe.length };
}

interface MagasinLu {
  walls: { a: { x: number; z: number }; b: { x: number; z: number }; height: number; yCenter: number; epaisseur?: number }[];
  openings: { type: string; a: { x: number; z: number }; b: { x: number; z: number } }[];
  objects: ObjectData[];
  rooms: { id: string; name: string; wallIds?: string[]; releve?: { plafond?: PlanRendu['pieces'][number]['plafond'] } }[];
}

/** Le plan fini, ramené dans la pièce. `parties` : `roomParts(walls, rooms)` ; `scene` : ce que la 3D dessine. */
export function planRendu(m: MagasinLu, parties: { surface?: { area: number; pts: { x: number; z: number }[] } | null }[], scene: { faces: { pts: { x: number; y: number; z: number }[] }[] }, cap: number): PlanRendu {
  const c = (q: { x: number; z: number }): Coin => [q.x * Math.cos(cap) + q.z * Math.sin(cap), q.z * Math.cos(cap) - q.x * Math.sin(cap)];
  const murs = m.walls.map((w) => ({ a: c(w.a), b: c(w.b), hauteur: w.height, pied: w.yCenter - w.height / 2, ...(w.epaisseur ? { epaisseur: w.epaisseur } : {}) }));
  const sol = Math.min(...murs.map((w) => w.pied));
  const objets = m.objects.map((o) => {
    const [x, z] = c({ x: o.transform[12], z: o.transform[14] });
    return { category: o.category, modele: o.modele, nom: o.nom, c: [x, o.transform[13] - sol, z] as V3, large: o.width, profond: o.depth, haut: o.height, cap: Math.atan2(o.transform[2], o.transform[0]) - cap };
  });
  const plafonds = m.rooms.map((r) => r.releve?.plafond ?? null);
  const nu = plafonds.find((x) => x)?.hMax ?? Math.max(...murs.map((w) => w.hauteur));
  return {
    murs, objets,
    baies: m.openings.map((o) => ({ type: o.type, m: c({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }), niche: /niche/i.test(JSON.stringify(o)) })),
    pieces: m.rooms.map((r, i) => ({ nom: r.name, aire: parties[i]?.surface?.area ?? 0, pts: (parties[i]?.surface?.pts ?? []).map(c), plafond: plafonds[i] })),
    hauteur: (x, z) => {
      const pend = objets.filter((o) => {
        if (o.c[1] + o.haut / 2 < 1.9 || !/caisson|poutre|plafond|retomb/i.test(`${o.category} ${o.modele} ${o.nom}`)) return false;
        const [dx, dz] = [x - o.c[0], z - o.c[2]];
        return Math.abs(dx * Math.cos(o.cap) + dz * Math.sin(o.cap)) < o.large / 2 && Math.abs(dz * Math.cos(o.cap) - dx * Math.sin(o.cap)) < o.profond / 2;
      });
      return Math.min(nu, ...pend.map((o) => o.c[1] - o.haut / 2));
    },
    sol: (x, z) => {
      const ici = { x: x * Math.cos(cap) - z * Math.sin(cap), z: x * Math.sin(cap) + z * Math.cos(cap) };
      const plats = scene.faces.filter((f) => f.pts.length > 2 && f.pts.every((q) => Math.abs(q.y - f.pts[0].y) < 0.005 && q.y < 0.8) && pointInPolygon(ici, f.pts));
      return Math.max(...plats.map((f) => f.pts[0].y));
    },
  };
}

/* ------------------------------------------------------------------ les dix */

const PRES = 0.06;
/** La hauteur libre est-elle la bonne, sous la chose et à côté ? */
const hauteursJustes = (p: Piece, points: Coin[]) => (r: PlanRendu) => points.every(([x, z]) => Math.abs(r.hauteur(x, z) - hauteurVraie(p, x, z)) < PRES);
const surUneFace = (b: Boite, [x, y, z]: V3) => dans(x, b.x, 0.03) && dans(y, b.y, 0.03) && dans(z, b.z, 0.03);

/** Les quatre murs de la pièce, et ses baies. `haut` : la hauteur que RoomPlan donne au mur `i`. */
function roomplanDe(p: Piece, haut: (i: number) => number = () => p.H): SurfaceApple[] {
  const c = contourDe(p);
  const murs: SurfaceApple[] = c.map((a, i) => ({ type: 'wall', a, b: c[(i + 1) % 4], bas: 0, haut: haut(i) }));
  const baies = p.creux.filter((x) => x.verre).map((x): SurfaceApple => {
    const au = (u: number): Coin => { const q = versLaPiece(x.mur, [u, 0, 0]); return [c[x.mur][0] + q[0], c[x.mur][1] + q[2]]; };
    return { type: 'window', a: au(x.u[0]), b: au(x.u[1]), bas: x.v[0], haut: x.v[1], porteur: x.mur };
  });
  const au = p.P * 0.4;
  return [...murs, ...baies, { type: 'door', a: [p.L, au], b: [p.L, au + 0.83], bas: 0, haut: 2.04, porteur: 1 }];
}

/** Une pièce ordinaire, une fenêtre au mur du fond dans son embrasure. */
function piece(h: Hasard, { H = h.entre(2.4, 2.7), fenetre = h.entre(1, 1.6), embrasure = h.entre(0.08, 0.2) } = {}): Piece {
  const [L, P] = [h.entre(3.4, 4.8), h.entre(2.9, 4)];
  const u = h.entre(0.6, L - fenetre - 0.6);
  return { L, P, H, pleins: [], tissus: [], creux: [{ mur: 0, u: [u, u + fenetre], v: [0.95, 2.15], fond: embrasure, verre: true }] };
}

export const SCENES_DU_LOGEMENT: Record<FamilleDuLogement, (h: Hasard, i: number) => SceneDuLogement> = {
  /** Sous la fenêtre deux fois sur trois, à 3 cm du mur. RoomPlan n'a pas de radiateur. */
  radiateur: (h, i) => {
    const p = piece(h);
    const [large, haut, fond, bas] = [h.entre(0.5, 1.3), h.entre(0.45, 0.65), h.entre(0.08, 0.14), h.entre(0.1, 0.18)];
    const f = p.creux[0].u;
    const x = i % 3 < 2 ? (f[0] + f[1] - large) / 2 : p.L - large - 0.15;
    const b: Boite = { x: [x, x + large], y: [bas, bas + haut], z: [0.03, 0.03 + fond] };
    p.pleins.push(b);
    return {
      famille: 'radiateur', piece: p, choses: [b], apple: roomplanDe(p), sien: (q) => surUneFace(b, q) && q[2] > 0.05,
      juge: (r) => r.objets.some((o) => /radiateur|heater/i.test(`${o.category} ${o.modele} ${o.nom}`) && Math.hypot(o.c[0] - x - large / 2, o.c[2] - fond / 2) < 0.2 && Math.abs(o.large - large) < 0.15),
    };
  },
  /** Une retombée en placo : le long d'un mur sans baie, d'un bout à l'autre ; en L sur deux murs ; ou arrêtée au milieu. */
  retombee: (h, i) => {
    const p = piece(h);
    const [bas, fond] = [h.entre(0.18, 0.4), h.entre(0.2, 0.6)];
    const y: Bornes = [p.H - bas, p.H];
    const bs: Boite[] = [{ x: i % 3 === 2 ? [0, p.L * h.entre(0.45, 0.65)] : [0, p.L], y, z: [p.P - fond, p.P] }];
    if (i % 3 === 1) bs.push({ x: [0, fond], y, z: [0, p.P - fond] });
    p.pleins.push(...bs);
    // RoomPlan arrête parfois le mur dessous, parfois non.
    const arrete = h.nu() < 0.5;
    const points: Coin[] = [[p.L / 2, p.P / 2], ...bs.map((b): Coin => [(b.x[0] + b.x[1]) / 2, (b.z[0] + b.z[1]) / 2])];
    return {
      famille: 'retombee', piece: p, choses: bs, apple: roomplanDe(p, (k) => (arrete && k === 2 && i % 3 !== 2 ? y[0] : p.H)),
      sien: (q) => bs.some((b) => surUneFace(b, q)) && q[1] < p.H - 0.03, juge: hauteursJustes(p, points),
    };
  },
  /** Une gaine d'angle, un poteau en façade, un coffre de cheminée. RoomPlan lisse : il rend quatre murs. */
  gaine: (h, i) => {
    const p = piece(h);
    const large = [h.entre(0.3, 0.6), h.entre(0.2, 0.4), h.entre(1, 1.5)][i % 3];
    const fond = [h.entre(0.2, 0.45), h.entre(0.12, 0.3), h.entre(0.3, 0.5)][i % 3];
    const x = i % 3 === 0 ? 0 : h.entre(0.7, p.L - large - 0.7);
    const b: Boite = { x: [x, x + large], y: [0, p.H], z: [p.P - fond, p.P] };
    p.pleins.push(b);
    const aire = p.L * p.P - large * fond;
    return {
      famille: 'gaine', piece: p,
      contour: [[0, 0], [p.L, 0], [p.L, p.P], [x + large, p.P], [x + large, p.P - fond], [x, p.P - fond], ...(x > 0 ? [[x, p.P], [0, p.P]] as Coin[] : [])], apple: roomplanDe(p), sien: (q) => surUneFace(b, q) && (q[2] < p.P - 0.03),
      juge: (r) => r.pieces.length === 1 && Math.abs(r.pieces[0].aire - aire) < 0.3 * large * fond + 0.03 && r.murs.length >= (i % 3 === 0 ? 6 : 8),
    };
  },
  /** Un plafond à deux hauteurs : au-dessus de la cuisine, du lit, de l'entrée. */
  fauxPlafond: (h) => {
    const p = piece(h, { H: h.entre(2.5, 2.9) });
    const [bas, part] = [h.entre(0.12, 0.35), h.entre(1.2, p.L * 0.5)];
    const b: Boite = { x: [0, part], y: [p.H - bas, p.H], z: [0, p.P] };
    p.pleins.push(b);
    p.creux[0].u = [p.L - 1.5, p.L - 0.4];
    return {
      famille: 'fauxPlafond', piece: p, choses: [b], apple: roomplanDe(p), sien: (q) => surUneFace(b, q) && q[1] < p.H - 0.03 && q[0] > 0.05 && q[2] > 0.05 && q[2] < p.P - 0.05,
      juge: hauteursJustes(p, [[part / 2, p.P / 2], [part * 0.8, p.P * 0.3], [(part + p.L) / 2, p.P / 2]]),
    };
  },
  /** Une poutre qui traverse la pièce, une solive porteuse, ce qui reste d'un mur ouvert. */
  poutre: (h) => {
    const p = piece(h);
    const [large, bas] = [h.entre(0.15, 0.35), h.entre(0.15, 0.35)];
    const x = h.entre(p.L * 0.35, p.L * 0.6);
    const b: Boite = { x: [x, x + large], y: [p.H - bas, p.H], z: [0, p.P] };
    p.pleins.push(b);
    return {
      famille: 'poutre', piece: p, choses: [b], apple: roomplanDe(p), sien: (q) => surUneFace(b, q) && q[1] < p.H - 0.03 && q[2] > 0.05 && q[2] < p.P - 0.05,
      juge: hauteursJustes(p, [[x + large / 2, p.P / 2], [x / 2, p.P / 2], [(x + large + p.L) / 2, p.P / 2]]),
    };
  },
  /** Sous les toits : une jambette, une pente de 35 à 50°. Apple rend les pignons en polygones ; notre natif, en rectangles. */
  rampant: (h) => {
    const [y0, pente] = [h.entre(0.8, 1.3), Math.tan((h.entre(35, 50) * Math.PI) / 180)];
    const p = piece(h, { H: h.entre(2.35, 2.55) });
    p.rampant = { y0, pente };
    p.creux[0].mur = 2;
    const z1 = Math.min(p.P, (p.H - y0) / pente);
    const debout = p.L * (p.P - Math.max(0, (1.8 - y0) / pente));
    const apple = roomplanDe(p, (i) => (i === 0 ? y0 : p.H));
    apple[1].polygone = [[0, 0], [p.P, 0], [p.P, p.H], [z1, p.H], [0, y0]];
    apple[3].polygone = [[0, 0], [p.P, 0], [p.P, y0], [p.P - z1, p.H], [0, p.H]];
    return {
      famille: 'rampant', piece: p, apple, sien: (q) => q[2] > 0.05 && q[2] < z1 - 0.05 && Math.abs(q[1] - y0 - pente * q[2]) < 0.04 && q[0] > 0.05 && q[0] < p.L - 0.05,
      juge: (r) => r.pieces.length === 1 && Math.abs((r.pieces[0].plafond?.surfaceHabitable ?? r.pieces[0].aire) - debout) < 0.06 * debout,
    };
  },
  /** Une ou deux marches entre deux pièces. RoomPlan rend chaque sol à sa hauteur, et les murs partent du leur. */
  marche: (h) => {
    const p = piece(h);
    const [marche, L2, e] = [h.entre(0.12, 0.36), h.entre(2.8, 3.8), h.entre(0.1, 0.25)];
    const x0 = p.L + e;
    const c: Coin[] = [[x0, 0], [x0 + L2, 0], [x0 + L2, p.P], [x0, p.P]];
    const apple = roomplanDe(p);
    apple.push(...c.map((a, i): SurfaceApple => ({ type: 'wall', a, b: c[(i + 1) % 4], bas: marche, haut: p.H })));
    return {
      famille: 'marche', piece: p, apple, sols: [{ coins: contourDe(p), y: 0 }, { coins: c, y: marche }], sien: () => false,
      // Les murs gardent chacun leur pied ; c'est le SOL qu'un visiteur voit.
      juge: (r) => r.pieces.length === 2 && Math.abs(r.sol(x0 + L2 / 2, p.P / 2) - r.sol(p.L / 2, p.P / 2) - marche) < 0.03,
    };
  },
  /** Un angle arrondi, une tourelle, un mur courbe d'immeuble des années trente. RoomPlan rend la corde et son rayon. */
  arrondi: (h) => {
    const p = piece(h);
    const R = h.entre(1, Math.min(p.L, p.P) * 0.6);
    const c: Coin[] = [[0, 0], [p.L, 0], [p.L, p.P - R], [p.L - R, p.P], [0, p.P]];
    const apple = c.map((a, i): SurfaceApple => ({ type: 'wall', a, b: c[(i + 1) % 5], bas: 0, haut: p.H, ...(i === 2 ? { courbe: { rayon: R } } : {}) }));
    p.creux = [];
    const aire = p.L * p.P - R * R * (1 - Math.PI / 4);
    const arc = Array.from({ length: 9 }, (_, k): Coin => [p.L - R + R * Math.cos((k * Math.PI) / 16), p.P - R + R * Math.sin((k * Math.PI) / 16)]);
    return {
      famille: 'arrondi', piece: p, contour: [[0, 0], [p.L, 0], ...arc, [0, p.P]], apple, sien: () => false, // La corde oublie 0,29 R² : on en veut les trois quarts, et un mur qui tourne.
      juge: (r) => r.pieces.length === 1 && Math.abs(r.pieces[0].aire - aire) < 0.07 * R * R && r.murs.length >= 7,
    };
  },
  /** Une niche à mi-hauteur : bibliothèque, télévision, douche ; ou l'allège creusée sous la fenêtre. */
  niche: (h, i) => {
    const p = piece(h);
    const [large, fond] = [h.entre(0.4, 1.2), h.entre(0.12, 0.3)];
    const sousFenetre = i % 3 === 2;
    const u = sousFenetre ? p.creux[0].u : ([h.entre(0.4, p.L - large - 0.4), 0] as Bornes);
    if (!sousFenetre) u[1] = u[0] + large;
    const c: Creux = { mur: sousFenetre ? 0 : 2, u, v: sousFenetre ? [0.02, 0.88] : [h.entre(0.7, 1.1), h.entre(1.6, 2)], fond };
    p.creux.push(c);
    const m = (u[0] + u[1]) / 2;
    const [x, z] = sousFenetre ? [m, 0] : [p.L - m, p.P];
    return {
      famille: 'niche', piece: p, choses: [{ x: [x - large / 2, x + large / 2], y: c.v, z: sousFenetre ? [-fond, 0] : [p.P, p.P + fond] }], apple: roomplanDe(p),
      sien: (q) => { const [a, b, w] = chezLeMur(p, c.mur, q); return dans(a, c.u, 0.03) && dans(b, c.v, 0.03) && w < -0.04; },
      juge: (r) => r.objets.some((o) => /niche/i.test(`${o.category} ${o.modele} ${o.nom}`) && Math.hypot(o.c[0] - x, o.c[2] - z) < 0.4) || r.baies.some((b) => b.niche && Math.hypot(b.m[0] - x, b.m[1] - z) < 0.3),
    };
  },
  /** L'embrasure d'une fenêtre : 20 cm dans le neuf isolé, 50 dans la pierre. Elle dit l'épaisseur de la façade. */
  embrasure: (h, i) => {
    const fond = i % 2 ? h.entre(0.18, 0.26) : h.entre(0.3, 0.38);
    const p = piece(h, { embrasure: fond });
    const c = p.creux[0];
    return {
      famille: 'embrasure', piece: p, apple: roomplanDe(p),
      sien: ([x, y, z]) => z < -0.04 && dans(x, c.u, 0.03) && dans(y, c.v, 0.03),
      // La menuiserie est au nu extérieur, ou à dix centimètres de lui : la façade fait au moins l'embrasure.
      juge: (r) => r.murs.some((m) => Math.abs(m.a[1]) < 0.35 && Math.abs(m.b[1]) < 0.35 && (m.epaisseur ?? 0) > fond - 0.03 && (m.epaisseur ?? 0) < fond + 0.15),
    };
  },
};
