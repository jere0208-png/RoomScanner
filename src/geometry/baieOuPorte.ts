/**
 * BAIE VITRÉE OU DOUBLE PORTE ? RoomPlan dit « porte » des deux. Relevé du
 * patron : « la baie vitrée a été considérée comme une porte double, peut-être
 * parce qu'il fait nuit dehors ». Sa pièce ne s'était pas refermée : l'app ne
 * savait plus ce qui est dehors, et n'écoutait que la largeur.
 *
 * ON PÈSE TOUT CE QU'ON SAIT, ET AUCUN INDICE NE DÉCIDE SEUL : il faut trois
 * points, le plus lourd en vaut deux, et un au moins vient de l'ouverture
 * elle-même. Ne se pèsent que les largeurs disputées, de 1,05 à 1,80 m ; les
 * autres sont tranchées ailleurs (voir `baiesVitrees`).
 *
 * LE LIDAR NE VOTE JAMAIS CONTRE. Au premier vrai relevé de nuit, l'iPhone a
 * rendu une surface pleine sur la vitre : « plein » ne dit pas « porte ». Un
 * volet fermé derrière elle se lit pareil.
 */
import type { ObjectData } from 'react-native-room-scan';
import { insidePoly, pointOnSeg, segLength, WALL_T, type Pt, type WallSeg } from './floorplan';
import { LARGEUR_QUI_COULISSE } from './modelesOuvertures';

/** Ce qui fait pencher vers la baie (+) ou vers la porte (−). */
export interface IndicesDeBaie {
  /** De l'ouverture : plus large que les doubles portes courantes ; un coffre ou un volet, peut-être ; son image. */
  large: 0 | 2;
  coffre: 0 | 1 | 2;
  vitre: 0 | 1;
  /** De la pièce : rien de l'autre côté ; un séjour sans une seule fenêtre. */
  facade: 0 | 1;
  sansJour: 0 | 1;
  /** Une pièce derrière elle, aperçue ou bâtie ; on n'entre que par elle ; le jour vient déjà d'ailleurs. */
  derriere: 0 | -2;
  seuleEntree: 0 | -1;
  jourAilleurs: 0 | -1;
}
export const SEUIL_DE_BAIE = 3;

const UN_SEUL_VANTAIL = 1.05;
/** Entre la plus grande double porte courante, 1,53 m avec son huisserie, et la porte-fenêtre de 1,60. */
const LARGE = 1.56;
/** En dessous, deux panneaux qui coulissent ne laissent pas passer. */
const COULISSE_AU_MOINS = 1.5;
const SEJOUR = /sofa|couch|television/i;
const SE_POUSSE = /chair|stool/i;

const mediane = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const clarte = (h: string) => 0.2126 * parseInt(h.slice(1, 3), 16) + 0.7152 * parseInt(h.slice(3, 5), 16) + 0.0722 * parseInt(h.slice(5, 7), 16);

/**
 * SON IMAGE EST-ELLE CELLE D'UNE VITRE ? La couleur d'une porte est celle de
 * son mur entier : on lit donc les cases du mur qui tombent dans la baie. La
 * nuit, une vitre est noire par endroits et éclairée à d'autres ; le jour, elle
 * éblouit quand le mur, lui, ne l'est pas ; et parfois rien n'en revient. Une
 * porte foncée est foncée partout, un miroir montre la pièce.
 */
export function imageDeVitre(o: WallSeg, walls: readonly WallSeg[]): boolean {
  const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
  const mur =
    walls.find((w) => w.id === o.parentId && pointOnSeg(m, w.a, w.b).dist < 0.3) ??
    [...walls].filter((w) => w.type === 'wall').sort((p, q) => pointOnSeg(m, p.a, p.b).dist - pointOnSeg(m, q.a, q.b).dist)[0];
  const t = mur?.texture;
  if (!t?.cases || pointOnSeg(m, mur.a, mur.b).dist > 0.3) return false;
  const pied = mur.yCenter - mur.height / 2;
  const [dedans, autour]: [number[], number[]] = [[], []];
  let cachees = 0;
  let nues = 0;
  t.texels.forEach((h, i) => {
    const k = ((i % t.cols) + 0.5) / t.cols;
    const y = pied + mur.height * (1 - (Math.floor(i / t.cols) + 0.5) / t.rows);
    const p = { x: mur.a.x + (mur.b.x - mur.a.x) * k, z: mur.a.z + (mur.b.z - mur.a.z) * k };
    // Jamais lue, une case porte la teinte du mur entier.
    const vue = h !== mur.color;
    if (t.cases![i] === 1 && vue) autour.push(clarte(h));
    if (t.cases![i] !== 2 || pointOnSeg(p, o.a, o.b).dist > 0.12) return;
    if (vue) dedans.push(clarte(h));
    // Le bas se cache derrière un meuble : il ne dit pas que la vitre laisse passer.
    else if (y - pied > 0.8) cachees++;
    if (vue && y - pied > 0.8) nues++;
  });
  if (autour.length < 4) return false;
  const mural = mediane(autour);
  if (cachees >= 4 && cachees >= 2 * nues) return true;
  if (dedans.length < 4) return false;
  const part = (garde: (v: number) => boolean) => dedans.filter(garde).length / dedans.length;
  const nuit = part((v) => v < 60) >= 1 / 3 && Math.max(...dedans) - Math.min(...dedans) >= 80 && mediane(dedans) < 0.7 * mural;
  const jour = part((v) => v >= 245) >= 1 / 3 && mural <= 215;
  return nuit || jour;
}

/** Combien de regards sur trois, tirés droit d'un côté de l'ouverture, butent sur un mur. */
function buttes(o: WallSeg, walls: readonly WallSeg[], s: 1 | -1, portee: number): number {
  const l = segLength(o);
  const n = { x: (-(o.b.z - o.a.z) / l) * s, z: ((o.b.x - o.a.x) / l) * s };
  return [0.25, 0.5, 0.75].filter((k) => {
    const p = { x: o.a.x + (o.b.x - o.a.x) * k, z: o.a.z + (o.b.z - o.a.z) * k };
    return walls.some((w) => {
      const e = { x: w.b.x - w.a.x, z: w.b.z - w.a.z };
      const det = n.x * e.z - n.z * e.x;
      if (w.type !== 'wall' || Math.abs(det) < 1e-6) return false;
      const r = { x: w.a.x - p.x, z: w.a.z - p.z };
      const d = (r.x * e.z - r.z * e.x) / det;
      const t = (r.x * n.z - r.z * n.x) / det;
      // Plus près, c'est son propre mur.
      return d > 0.3 && d < portee && t >= 0 && t <= 1;
    });
  }).length;
}

/** Un meuble là où ses deux battants passeraient, d'un côté ou de l'autre. */
function battantsGenes(o: WallSeg, objets: readonly ObjectData[]): boolean {
  const l = segLength(o);
  const u = { x: (o.b.x - o.a.x) / l, z: (o.b.z - o.a.z) / l };
  const points: Pt[] = [];
  for (const s of [1, -1])
    for (const k of [0.15, 0.3, 0.7, 0.85])
      for (const d of [0.2, 0.4, 0.6]) {
        // Dans le quart de cercle du battant, depuis son gond.
        if (Math.hypot(Math.min(k, 1 - k) * l, d) > l / 2) continue;
        points.push({ x: o.a.x + u.x * l * k - u.z * d * s, z: o.a.z + u.z * l * k + u.x * d * s });
      }
  return objets.some((m) => {
    const t = m.transform;
    // Un luminaire, un meuble suspendu ne gênent pas ; une chaise se pousse.
    if (SE_POUSSE.test(m.category) || t[13] - m.height / 2 > o.yCenter - o.height / 2 + 0.5) return false;
    const c = Math.hypot(t[0], t[2]) || 1;
    const [ux, uz] = [t[0] / c, t[2] / c];
    return points.some((p) => {
      const [dx, dz] = [p.x - t[12], p.z - t[14]];
      return Math.abs(dx * ux + dz * uz) < m.width / 2 && Math.abs(-dx * uz + dz * ux) < m.depth / 2;
    });
  });
}

/**
 * LES INDICES D'UNE OUVERTURE, ou `null` quand il n'y a rien à peser : entre
 * deux pièces relevées, c'est une porte, quoi qu'on y voie.
 */
export function indicesDeBaie(
  o: WallSeg,
  openings: readonly WallSeg[],
  walls: readonly WallSeg[],
  objets: readonly ObjectData[],
  contours: readonly Pt[][],
): IndicesDeBaie | null {
  const l = segLength(o);
  const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
  const d = (WALL_T / 2 + 0.25) / l;
  const cote = (s: number) => contours.find((c) => insidePoly({ x: m.x - (o.b.z - o.a.z) * d * s, z: m.z + (o.b.x - o.a.x) * d * s }, c));
  const [ici, la] = [cote(1), cote(-1)];
  if (ici && la) return null;
  const fermee = ici ?? la;
  const auBord = (c: readonly Pt[], x: WallSeg) => {
    const q = { x: (x.a.x + x.b.x) / 2, z: (x.a.z + x.b.z) / 2 };
    return c.some((p, k) => pointOnSeg(q, p, c[(k + 1) % c.length]).dist < WALL_T / 2 + 0.15);
  };
  // Sa pièce : son contour, ou tout ce qui n'est à aucune pièce refermée.
  const siennes = openings.filter((x) => x.id !== o.id && (fermee ? auBord(fermee, x) : !contours.some((c) => auBord(c, x))));
  const dedans = objets.filter((x) => {
    const p = { x: x.transform[12], z: x.transform[14] };
    return fermee ? insidePoly(p, fermee) : !contours.some((c) => insidePoly(p, c));
  });
  const jour = siennes.some((x) => x.type === 'window' || (x.type === 'door' && !x.placard && !x.modele && segLength(x) >= LARGEUR_QUI_COULISSE));
  const bati = fermee ? buttes(o, walls, ici ? -1 : 1, 2) >= 2 : buttes(o, walls, 1, 8) >= 2 && buttes(o, walls, -1, 8) >= 2;
  return {
    large: l >= LARGE ? 2 : 0,
    coffre: o.coffre || o.volet || o.hautVu === 'coffre' ? 2 : o.coffrePropose || o.hautVu === 'doute' ? 1 : 0,
    // Un panneau d'un mètre vingt a souvent son propre vitrage : une porte d'entrée.
    vitre: l >= 1.35 && imageDeVitre(o, walls) ? 1 : 0,
    facade: fermee ? 1 : 0,
    sansJour: !jour && dedans.some((x) => SEJOUR.test(x.category)) ? 1 : 0,
    derriere: o.versNonReleve || bati ? -2 : 0,
    seuleEntree: fermee && !siennes.some((x) => x.type !== 'window' && !x.placard && segLength(x) >= 0.6) ? -1 : 0,
    jourAilleurs: !fermee && jour ? -1 : 0,
  };
}

/**
 * CE QU'ON EN FAIT : `null`, la porte reste une porte ; sinon ce que la baie
 * porte de plus. Deux battants d'office, la porte-fenêtre du commerce à ces
 * largeurs ; deux panneaux qui coulissent quand un meuble occupe leur passage.
 */
export const peserLaBaie =
  (objets: readonly ObjectData[]) =>
  (o: WallSeg, openings: readonly WallSeg[], walls: readonly WallSeg[], contours: readonly Pt[][]): Pick<WallSeg, 'modele'> | null => {
    const l = segLength(o);
    if (l <= UN_SEUL_VANTAIL) return null;
    const i = indicesDeBaie(o, openings, walls, objets, contours);
    if (!i || i.large + i.coffre + i.vitre === 0) return null;
    if (Object.values(i).reduce((t: number, x) => t + x, 0) < SEUIL_DE_BAIE) return null;
    return l >= COULISSE_AU_MOINS && battantsGenes(o, objets) ? { modele: 'baie2' } : {};
  };
