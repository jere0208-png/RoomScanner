/**
 * LES VOLETS, FENÊTRE PAR FENÊTRE — où ils se posent, et comment ils se dessinent.
 *
 * Rien au relevé ne les dit : ils se choisissent, et une fenêtre n'en a pas tant
 * qu'on ne l'a pas dit. Ils se montrent OUVERTS : roulé en haut de la baie, ou
 * rabattus contre la façade.
 *
 * UN SEUL CALCUL (`posesDesVolets`) sert le plan, le PDF, le DXF, la 3D et la
 * visite. Le coffre mesuré par le scan (`WallSeg.coffre`) reste ce qu'il est :
 * un volet roulant montre ses coulisses et le bas de son tablier, jamais un
 * coffre qu'on n'aurait pas relevé. La commande électrique est un appareil à
 * part : choisir un volet n'en pose aucune.
 */
import { pointInPolygon } from './appearance';
import { epaisseurDe, estGardeCorps, jonctionsDeMurs, murPorteurDe, pointOnSeg, roomParts, segLength, wallQuads, type Pt, type RoomShape, type WallQuad, type WallSeg } from './floorplan';
import { estUnBalcon } from './gardecorps';
import { Atelier, TEINTES, type GroupeLocal } from './modeles3d';
import { modeleDe } from './modelesOuvertures';
import { facadesEpaisses, partsDedans, porteurDe } from './poche';

export type GenreDeVolet = 'roulant' | 'battant';

/** Ce qu'on lit dans l'app et au carnet des menuiseries. */
export const NOM_DU_VOLET: Record<GenreDeVolet, string> = { roulant: 'volet roulant', battant: 'volets battants' };

/** Ce que ce modèle peut recevoir : un hublot rien, une baie qui coulisse un volet roulant seulement. */
export function voletsPossibles(o: WallSeg, sol = 0): GenreDeVolet[] {
  if (o.type !== 'window') return [];
  const m = modeleDe(o, sol);
  if (m === 'hublot') return [];
  return m === 'baie2' || m === 'baie3' ? ['roulant'] : ['roulant', 'battant'];
}

/** Le volet d'une fenêtre, s'il va à son modèle. */
export const voletDe = (o: WallSeg, sol = 0): GenreDeVolet | null =>
  o.volet && voletsPossibles(o, sol).includes(o.volet) ? o.volet : null;

/** Aucun, roulant, battants, et l'on recommence. */
export function voletSuivant(o: WallSeg, sol = 0): GenreDeVolet | null {
  const choix = [null, ...voletsPossibles(o, sol)];
  return choix[(choix.indexOf(voletDe(o, sol)) + 1) % choix.length];
}

type Piece = RoomShape & { name?: string };

/** Les contours des pièces ; un balcon n'en est pas une, il est dehors. */
function contoursDedans(walls: WallSeg[], rooms: Piece[] | undefined): Pt[][] {
  const balcons = new Set((rooms ?? []).filter((r) => estUnBalcon(r.name)).map((r) => r.id));
  return roomParts(walls, rooms)
    .filter((p) => !balcons.has(p.roomId))
    .map((p) => p.surface?.pts)
    .filter((c): c is Pt[] => !!c && c.length >= 3);
}

/** Vers le dehors, ou rien : une fenêtre entre deux pièces n'a pas de volet. */
function versDehors(o: WallSeg, contours: Pt[][]): Pt | null {
  const L = segLength(o);
  if (L < 0.2) return null;
  const n = { x: -(o.b.z - o.a.z) / L, z: (o.b.x - o.a.x) / L };
  const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
  const d = epaisseurDe(o) / 2 + 0.2;
  const dedans = ([1, -1] as const).filter((s) => contours.some((c) => pointInPolygon({ x: m.x + n.x * s * d, z: m.z + n.z * s * d }, c)));
  return dedans.length === 1 ? { x: -n.x * dedans[0], z: -n.z * dedans[0] } : null;
}

/** Les fenêtres du plan qui peuvent avoir un volet : elles donnent dehors, et leur modèle s'y prête. */
export function fenetresAVolet(walls: WallSeg[], openings: WallSeg[], rooms?: Piece[]): WallSeg[] {
  const contours = contoursDedans(walls, rooms);
  return openings.filter((o) => voletsPossibles(o, murPorteurDe(o, walls).sol).length > 0 && versDehors(o, contours));
}

/** Un vantail, à plat : son rectangle au sol. */
interface Vantail {
  /** Du gond vers le bout libre. */
  u: Pt;
  gond: Pt;
  largeur: number;
  /** D'où à où, le long de `n`, depuis le gond. */
  z0: number;
  z1: number;
}

export interface PoseDeVolet {
  id: string;
  murId: string;
  genre: GenreDeVolet;
  /** Les deux tableaux, au nu extérieur de la façade. */
  a: Pt;
  b: Pt;
  /** Le long de la baie, et vers le dehors. */
  u: Pt;
  n: Pt;
  y0: number;
  y1: number;
  vantaux: Vantail[];
}

const EP = 0.03;
/** Le volet roulant se loge juste derrière le nu : ses coulisses, et le bas de son tablier. */
const COULISSE = 0.045;
const RETRAIT = 0.02;
const PROF = 0.03;

const plus = (p: Pt, u: Pt, k: number, n?: Pt, h = 0): Pt => ({ x: p.x + u.x * k + (n ? n.x * h : 0), z: p.z + u.z * k + (n ? n.z * h : 0) });

/**
 * OÙ VA CHAQUE VOLET. `quads` : les murs tels qu'ils se dessinent, façades
 * épaissies. Un vantail se rabat contre la façade s'il y a de la façade à côté ;
 * sinon il se plie en deux, et sinon encore il reste d'équerre. Il ne passe donc
 * jamais devant la fenêtre voisine ni à travers un mur.
 */
export function posesDesVolets(walls: WallSeg[], openings: WallSeg[], rooms: Piece[] | undefined, dessines?: Map<string, WallQuad>): PoseDeVolet[] {
  if (!openings.some((o) => o.volet)) return [];
  const quads = dessines ?? facadesEpaisses(walls, wallQuads(walls), partsDedans(walls, rooms, roomParts(walls, rooms)).map((p) => p.surface?.pts ?? []));
  const contours = contoursDedans(walls, rooms);
  const murs = walls.filter((w) => w.type === 'wall' && !estGardeCorps(w));
  // Les murs, et le coin que leurs onglets laissent entre eux à chaque rencontre.
  const pleins = [
    ...murs.flatMap((w) => {
      const q = quads.get(w.id);
      return q ? [[q.a1, q.b1, q.b2, q.a2]] : [];
    }),
    ...jonctionsDeMurs(murs, undefined, quads),
  ];
  const plein = (p: Pt) => pleins.some((c) => pointInPolygon(p, c));
  const out: PoseDeVolet[] = [];
  for (const o of openings) {
    const { sol } = murPorteurDe(o, walls);
    const genre = voletDe(o, sol);
    const n = genre && versDehors(o, contours);
    const w = n && porteurDe(o, murs);
    if (!genre || !n || !w) continue;
    const L = segLength(w);
    const uw = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
    const sur = (p: Pt) => plus(w.a, uw, (p.x - w.a.x) * uw.x + (p.z - w.a.z) * uw.z);
    const [a0, b0] = [sur(o.a), sur(o.b)];
    const l = Math.hypot(b0.x - a0.x, b0.z - a0.z);
    if (l < 0.2) continue;
    const u = { x: (b0.x - a0.x) / l, z: (b0.z - a0.z) / l };
    // Le nu de la façade se cherche à côté de la baie : deux murs l'un contre l'autre n'en font qu'un.
    const sort = (p: Pt) => {
      let d = 0;
      while (d < 0.7 && plein(plus(p, u, 0, n, d + 0.005))) d += 0.005;
      return d;
    };
    const nu = Math.max(sort(plus(a0, u, -0.03)), sort(plus(b0, u, 0.03)), epaisseurDe(w) / 2);
    const [a, b] = [plus(a0, u, 0, n, nu), plus(b0, u, 0, n, nu)];
    const bas = Math.max(0, o.yCenter - o.height / 2 - sol);
    const pose: PoseDeVolet = { id: o.id, murId: w.id, genre, a, b, u, n, y0: Math.max(0.03, bas), y1: bas + o.height, vantaux: [] };
    out.push(pose);
    if (genre !== 'battant') continue;
    // Les baies voisines sur la même façade, en distances depuis `a` ; celle qui a des battants garde la moitié du trumeau.
    const voisines = openings.flatMap((v) => {
      if (v.id === o.id || pointOnSeg(v.a, w.a, w.b).dist > 0.4) return [];
      const t = [v.a, v.b].map((p) => (p.x - a0.x) * u.x + (p.z - a0.z) * u.z).sort((x, y) => x - y);
      return [{ de: t[0], vers: t[1], partage: v.volet === 'battant' ? 0.5 : 1 }];
    });
    const libre = (gond: Pt, dir: 1 | -1, large: number): boolean => {
      const bord = dir > 0 ? l : 0;
      const place = Math.min(...voisines.map((v) => (dir > 0 ? (v.de >= l - 0.01 ? (v.de - bord) * v.partage : Infinity) : v.vers <= 0.01 ? (bord - v.vers) * v.partage : Infinity)));
      if (large > place) return false;
      for (let k = 1; k <= 6; k++) {
        const d = dir * (k === 6 ? large : (large * k) / 6 - 0.01);
        if (!plein(plus(gond, u, d, n, -0.04)) || plein(plus(gond, u, d, n, 0.08))) return false;
      }
      return true;
    };
    const seul = l < 0.75;
    const cotes: (1 | -1)[] = seul ? [libre(a, -1, l) || !libre(b, 1, l) ? -1 : 1] : [-1, 1];
    for (const dir of cotes) {
      const gond = dir > 0 ? b : a;
      const large = seul ? l : l / 2;
      const versLui = { x: u.x * dir, z: u.z * dir };
      if (libre(gond, dir, large)) pose.vantaux.push({ gond, u: versLui, largeur: large, z0: 0.01, z1: 0.01 + EP });
      else if (libre(gond, dir, large / 2)) pose.vantaux.push({ gond, u: versLui, largeur: large / 2, z0: 0.01, z1: 0.01 + 2 * EP });
      // D'équerre : le vantail file vers le dehors, contre le bord de la baie.
      else pose.vantaux.push({ gond, u: n, largeur: large, z0: 0, z1: EP });
    }
  }
  return out;
}

/** La normale d'un vantail : vers le dehors, ou le long de la façade quand il est d'équerre. */
function epaisseurVers(p: PoseDeVolet, v: Vantail): Pt {
  if (v.u !== p.n) return p.n;
  // D'équerre, son épaisseur part du côté de la façade, hors de la baie.
  const dir = v.gond === p.b ? 1 : -1;
  return { x: p.u.x * dir, z: p.u.z * dir };
}

/** Un trait du plan : fermé (un vantail), ou tireté (le tablier roulé, au-dessus du plan de coupe). */
export interface TraitDeVolet {
  pts: Pt[];
  tirete: boolean;
}

/** LA CONVENTION DU PLAN : les battants ouverts contre la façade, le volet roulant en tireté dans le tableau. */
export function traitsDuVolet(p: PoseDeVolet): TraitDeVolet[] {
  if (p.genre === 'roulant') return [{ pts: [plus(p.a, p.u, 0, p.n, -0.04), plus(p.b, p.u, 0, p.n, -0.04)], tirete: true }];
  return p.vantaux.map((v) => {
    const e = epaisseurVers(p, v);
    return {
      pts: [plus(v.gond, v.u, 0, e, v.z0), plus(v.gond, v.u, v.largeur, e, v.z0), plus(v.gond, v.u, v.largeur, e, v.z1), plus(v.gond, v.u, 0, e, v.z1), plus(v.gond, v.u, 0, e, v.z0)],
      tirete: false,
    };
  });
}

/** Du nu de la façade au dehors d'un battant rabattu, plié en deux compris. */
const SAILLIE_DES_BATTANTS = 0.01 + 2 * EP;

/**
 * CE QUE LES COTES ÉVITENT. Des battants rabattus : les cotes de façade se
 * comptent alors depuis le volet, toutes, pour rester alignées. Et les vantaux
 * restés d'équerre, qu'une cote contourne comme un meuble.
 */
export function voletsDesCotes(poses: readonly PoseDeVolet[]): { recul: number; equerre: Pt[][] } {
  let recul = 0;
  const equerre: Pt[][] = [];
  for (const p of poses) {
    p.vantaux.forEach((v, i) => {
      if (v.u === p.n) equerre.push(traitsDuVolet(p)[i].pts);
      else recul = SAILLIE_DES_BATTANTS;
    });
  }
  return { recul, equerre };
}

/** Une pièce du volet, dans le repère de son vantail (ou de sa baie) : x le long, y debout, z vers le dehors. */
export interface PieceDeVolet {
  origine: Pt;
  u: Pt;
  n: Pt;
  boite: [number, number, number, number, number, number];
}

/** De quoi il est fait : lames et barres pour un battant, coulisses et bas de tablier pour un roulant. */
export function piecesDuVolet(p: PoseDeVolet): PieceDeVolet[] {
  if (p.genre === 'roulant') {
    const l = Math.hypot(p.b.x - p.a.x, p.b.z - p.a.z);
    const [z0, z1] = [-RETRAIT - PROF, -RETRAIT];
    const piece = (boite: PieceDeVolet['boite']): PieceDeVolet => ({ origine: p.a, u: p.u, n: p.n, boite });
    const out = [piece([0, COULISSE, p.y0, p.y1, z0, z1]), piece([l - COULISSE, l, p.y0, p.y1, z0, z1])];
    // Trois lames qui dépassent du linteau, et la lame finale, plus épaisse.
    for (let k = 0; k < 3; k++) out.push(piece([COULISSE, l - COULISSE, p.y1 - (k + 1) * 0.045 + 0.005, p.y1 - k * 0.045, z0 + 0.008, z1 - 0.008]));
    out.push(piece([COULISSE, l - COULISSE, p.y1 - 0.175, p.y1 - 0.14, z0 + 0.003, z1 - 0.003]));
    return out;
  }
  return p.vantaux.flatMap((v) => {
    const n = epaisseurVers(p, v);
    const piece = (boite: PieceDeVolet['boite']): PieceDeVolet => ({ origine: v.gond, u: v.u, n, boite });
    const lames = Math.max(2, Math.round(v.largeur / 0.12));
    const pas = v.largeur / lames;
    const [y0, y1] = [p.y0 + 0.01, p.y1 - 0.01];
    const out = Array.from({ length: lames }, (_, k) => piece([k * pas + 0.003, (k + 1) * pas - 0.003, y0, y1, v.z0, v.z1]));
    for (const y of [y0 + (y1 - y0) * 0.14, y1 - (y1 - y0) * 0.14]) out.push(piece([0.02, v.largeur - 0.02, y - 0.045, y + 0.045, v.z1, v.z1 + 0.014]));
    return out;
  });
}

/** Anthracite, comme le garde-corps : en blanc, un volet se perdait sur la façade. */
export const TEINTE_DU_VOLET = TEINTES.anthracite;

/** TOUS LES VOLETS EN UN SEUL GROUPE, posé dans la scène (voir `Scene.ouvrages`). */
export function groupesDesVolets(poses: readonly PoseDeVolet[]): GroupeLocal[] {
  if (poses.length === 0) return [];
  const at = new Atelier();
  for (const p of poses) {
    for (const { origine: o, u, n, boite } of piecesDuVolet(p)) {
      at.avec([u.x, 0, n.x, o.x, 0, 1, 0, 0, u.z, 0, n.z, o.z], () => at.boite(...boite, 'laque', TEINTE_DU_VOLET));
    }
  }
  return at.finir().groupes;
}
