/**
 * POSER AU MUR — demande du patron : « créer des étagères et voir le rendu en
 * temps réel sur un mur en 3D, avec les cotes qui s'affichent en temps réel,
 * pour un placement parfait ».
 *
 * UNE SEULE MAIN pour tout ce qui tient au mur : étagère, télé, cadre, miroir,
 * applique, meuble haut, tringle, prise. Elle ne connaît ni l'écran ni le
 * magasin : un mur vu de la pièce (`FaceDePose`), un objet (ses cotes), un point
 * voulu ; elle rend la place permise, ce qui l'a attirée, et les distances à lire.
 *
 * LE REPÈRE est celui de qui regarde le mur : x court de gauche à droite depuis
 * le nu du mur d'angle, y monte depuis le sol fini. Une pose est le CENTRE de
 * l'objet en x, son DESSOUS en y.
 *
 * L'ordre ne change jamais : d'abord une place permise, la plus proche du doigt ;
 * puis l'aimant, s'il mène lui aussi à une place permise ; enfin le centimètre
 * rond. Rien ne se pose donc sur une porte, ni attiré, ni arrondi.
 */
import {
  facesDesMurs,
  segLength,
  wallQuadsOf,
  type Pt,
  type WallSeg,
} from './floorplan';
import type { ObjectData } from 'react-native-room-scan';
import { wallFace } from './electrical';
import { assignOpenings, type P3 } from './scene3d';
import { avecArticle } from './catalogue';

// -------------------------------------------------------------- le mur

/** Un mur vu de la pièce, d'angle à angle. */
export interface FaceDePose {
  /** Le mur touché, et ceux qui le prolongent sans rupture (une cloison derrière les a coupés). */
  mur: string;
  murs: string[];
  /** Le bas du bord gauche, au nu. */
  A: Pt;
  ux: number;
  uz: number;
  /** Vers la pièce. */
  nx: number;
  nz: number;
  len: number;
  /** Le dessous du plafond, en ligne brisée : deux points s'il est plat, davantage sous un rampant. */
  plafond: { x: number; h: number }[];
}

/** Deux nus confondus à cet écart près sont le même mur (m). */
const MEME_NU = 0.015;
/** Deux bouts de mur qui se touchent à cet écart près se suivent ; une cloison de ce côté-ci les sépare. */
const SE_SUIVENT = 0.03;

const faceBrute = (walls: WallSeg[], w: WallSeg, side: 1 | -1) => wallFace(w, wallQuadsOf(walls).get(w.id), side);

/**
 * LE MUR, DU CÔTÉ DE `vers` (un point de la pièce qu'on regarde). Une cloison a
 * deux faces : c'est le regard qui choisit, pas le sens du trait.
 */
export function faceDePose(
  walls: WallSeg[],
  murId: string,
  vers: Pt,
  plafond?: (p: Pt) => number | undefined,
): FaceDePose | null {
  const w = walls.find((x) => x.id === murId);
  if (!w || w.type !== 'wall' || segLength(w) < 1e-3) return null;
  const cote = (-(w.b.z - w.a.z) * (vers.x - w.a.x) + (w.b.x - w.a.x) * (vers.z - w.a.z)) >= 0 ? 1 : -1;
  const f = faceBrute(walls, w, cote);
  const s = (p: Pt) => (p.x - f.A.x) * f.ux + (p.z - f.A.z) * f.uz;
  const loin = (p: Pt) => Math.abs((p.x - f.A.x) * f.nx + (p.z - f.A.z) * f.nz);
  let [x0, x1, haut] = [0, f.len, w.height];
  const murs = [w.id];
  // Ce qui prolonge ce nu sans rupture.
  const reste = walls.flatMap((x) => {
    if (x === w || x.type !== 'wall' || segLength(x) < 1e-3) return [];
    return ([1, -1] as const).flatMap((c) => {
      const g = faceBrute(walls, x, c);
      if (g.nx * f.nx + g.nz * f.nz < 0.9995 || loin(g.A) > MEME_NU || loin(g.B) > MEME_NU) return [];
      return [{ id: x.id, x0: s(g.A), x1: s(g.B), h: x.height }];
    });
  });
  for (let encore = true; encore; ) {
    encore = false;
    for (let i = 0; i < reste.length; i++) {
      const r = reste[i];
      if (r.x0 > x1 + SE_SUIVENT || r.x1 < x0 - SE_SUIVENT) continue;
      // Entièrement dedans : un mur confondu, il n'ajoute rien.
      x0 = Math.min(x0, r.x0);
      x1 = Math.max(x1, r.x1);
      haut = Math.min(haut, r.h);
      murs.push(r.id);
      reste.splice(i, 1);
      encore = true;
      break;
    }
  }
  const A = { x: f.A.x + f.ux * x0, z: f.A.z + f.uz * x0 };
  const len = x1 - x0;
  return { mur: w.id, murs, A, ux: f.ux, uz: f.uz, nx: f.nx, nz: f.nz, len, plafond: profilDuPlafond(A, f, len, haut, plafond) };
}

/** Le plafond lu tous les vingt centimètres, à vingt du mur ; les points sur une même ligne se retirent. */
function profilDuPlafond(
  A: Pt,
  f: { ux: number; uz: number; nx: number; nz: number },
  len: number,
  haut: number,
  plafond?: (p: Pt) => number | undefined,
): { x: number; h: number }[] {
  const plat = [{ x: 0, h: haut }, { x: len, h: haut }];
  if (!plafond) return plat;
  const n = Math.max(1, Math.round(len / 0.2));
  const lus: { x: number; h: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * len;
    const la = Math.min(len - 0.02, Math.max(0.02, x));
    const h = plafond({ x: A.x + f.ux * la + f.nx * 0.2, z: A.z + f.uz * la + f.nz * 0.2 });
    if (h !== undefined && h > 0.3) lus.push({ x, h: Math.min(h, haut) });
  }
  if (lus.length < 2) return plat;
  lus[0] = { x: 0, h: lus[0].h };
  lus[lus.length - 1] = { x: len, h: lus[lus.length - 1].h };
  const out = [lus[0]];
  for (let i = 1; i < lus.length - 1; i++) {
    const [p, q, r] = [out[out.length - 1], lus[i], lus[i + 1]];
    if (Math.abs(p.h + ((r.h - p.h) * (q.x - p.x)) / (r.x - p.x) - q.h) > 0.005) out.push(q);
  }
  out.push(lus[lus.length - 1]);
  return out;
}

/** La hauteur sous plafond à l'abscisse `x`. */
export function plafondA(face: FaceDePose, x: number): number {
  const p = face.plafond;
  if (x <= p[0].x) return p[0].h;
  for (let i = 1; i < p.length; i++) {
    if (x <= p[i].x) return p[i - 1].h + ((p[i].h - p[i - 1].h) * (x - p[i - 1].x)) / Math.max(1e-9, p[i].x - p[i - 1].x);
  }
  return p[p.length - 1].h;
}

/** Le plus bas du plafond entre deux abscisses : ce sont les bouts d'une étagère qui touchent un rampant. */
function plafondSur(face: FaceDePose, x0: number, x1: number): number {
  let h = Math.min(plafondA(face, x0), plafondA(face, x1));
  for (const p of face.plafond) if (p.x > x0 && p.x < x1) h = Math.min(h, p.h);
  return h;
}

/** Un point du mur, à `out` mètres devant lui, dans le repère de la 3D (sol à zéro). */
export const pointDuMur = (f: FaceDePose, x: number, y: number, out = 0): P3 => ({
  x: f.A.x + f.ux * x + f.nx * out,
  y,
  z: f.A.z + f.uz * x + f.nz * out,
});

// ------------------------------------------------------------ du doigt au mur

export interface Rayon {
  o: P3;
  d: P3;
}

/**
 * L'INVERSE DE `projeterParLaCamera` : le rayon qui part de l'œil et passe sous le
 * doigt. Sans perspective (recul nul), il part du plan de l'écran, droit devant.
 */
export function rayonDuDoigt(cam: number[], ecran: { sx: number; sy: number }, layout: { w: number; h: number }): Rayon {
  const [tx, ty, tz, vx, vy, vz, hx, hy, hz, demi, recul = 0] = cam;
  const [dx, dy, dz] = [hy * vz - hz * vy, hz * vx - hx * vz, hx * vy - hy * vx];
  const k = (2 * demi) / layout.h;
  const [a, b] = [(ecran.sx - layout.w / 2) * k, -(ecran.sy - layout.h / 2) * k];
  const p = { x: tx + dx * a + hx * b, y: ty + dy * a + hy * b, z: tz + dz * a + hz * b };
  if (recul <= 0) return { o: { x: p.x + vx * 100, y: p.y + vy * 100, z: p.z + vz * 100 }, d: { x: -vx, y: -vy, z: -vz } };
  const o = { x: tx + vx * recul, y: ty + vy * recul, z: tz + vz * recul };
  const l = Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z) || 1;
  return { o, d: { x: (p.x - o.x) / l, y: (p.y - o.y) / l, z: (p.z - o.z) / l } };
}

/** Où le rayon perce le plan du mur, hors de ses bords aussi. Null s'il lui tourne le dos ou le longe. */
export function toucherLeMur(r: Rayon, f: FaceDePose): { x: number; y: number; loin: number } | null {
  const face = r.d.x * f.nx + r.d.z * f.nz;
  if (face > -0.02) return null;
  const t = ((f.A.x - r.o.x) * f.nx + (f.A.z - r.o.z) * f.nz) / face;
  if (t <= 0) return null;
  const p = { x: r.o.x + r.d.x * t, y: r.o.y + r.d.y * t, z: r.o.z + r.d.z * t };
  return { x: (p.x - f.A.x) * f.ux + (p.z - f.A.z) * f.uz, y: p.y, loin: t };
}

/** Le doigt garde le mur qu'il tient jusque-là au-delà de son bord (m) : au coin, l'objet ne saute pas d'un mur à l'autre. */
const GARDE_LE_MUR = 0.12;

/** LE MUR SOUS LE DOIGT : le premier qui nous regarde. Celui qu'on tient le reste un peu au-delà de son bord. */
export function murSousLeDoigt(r: Rayon, faces: FaceDePose[], tenu?: string): { face: FaceDePose; x: number; y: number } | null {
  let mieux: { face: FaceDePose; x: number; y: number; loin: number } | null = null;
  for (const face of faces) {
    const p = toucherLeMur(r, face);
    if (!p) continue;
    const m = face.mur === tenu ? GARDE_LE_MUR : 0;
    if (p.x < -m || p.x > face.len + m || p.y < -m || p.y > plafondA(face, p.x) + m) continue;
    if (face.mur === tenu) return { face, x: p.x, y: p.y };
    if (!mieux || p.loin < mieux.loin) mieux = { face, ...p };
  }
  return mieux && { face: mieux.face, x: mieux.x, y: mieux.y };
}

/**
 * CE QU'UN MUR ÔTÉ LAISSE VOIR — la façade qui nous tourne le dos ne se dessine pas, mais
 * sa porte, sa télévision, son étagère restent là, et on les touche : c'est leur mur qu'on
 * veut (superviseur, 02/01/2027). `pris` : ce que chaque mur porte, vu de face.
 */
export function murDeCeQuOnTouche(
  r: Rayon,
  faces: FaceDePose[],
  pris: (f: FaceDePose) => { x0: number; x1: number; y0: number; y1: number }[],
): { face: FaceDePose; x: number; y: number } | null {
  let mieux: { face: FaceDePose; x: number; y: number; loin: number } | null = null;
  for (const face of faces) {
    const p = toucherLeMur(r, { ...face, nx: -face.nx, nz: -face.nz });
    if (!p || (mieux && mieux.loin <= p.loin)) continue;
    if (pris(face).some((b) => p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1)) mieux = { face, ...p };
  }
  return mieux && { face: mieux.face, x: mieux.x, y: mieux.y };
}

/** Un doigt (points) : de dessus, un mur n'est qu'un trait. */
const DOIGT_SUR_LE_TRAIT = 24;

/**
 * VU DE DESSUS, un mur ne montre que sa tranche : le doigt qui s'y pose veut ce
 * mur-là, du côté où il est tombé. `versLEcran` projette un point de la maquette.
 */
export function murVuDeDessus(
  r: Rayon,
  faces: FaceDePose[],
  doigt: { sx: number; sy: number },
  versLEcran: (p: { x: number; y: number; z: number }) => { sx: number; sy: number },
): { face: FaceDePose; x: number; y: number } | null {
  if (r.d.y > -0.8) return null;
  let mieux: { face: FaceDePose; x: number; y: number; loin: number } | null = null;
  for (const face of faces) {
    const [a, b] = [0, face.len].map((x) => versLEcran(pointDuMur(face, x, plafondA(face, x))));
    const [dx, dy] = [b.sx - a.sx, b.sy - a.sy];
    const k = ((doigt.sx - a.sx) * dx + (doigt.sy - a.sy) * dy) / (dx * dx + dy * dy || 1);
    if (k < 0 || k > 1) continue;
    const loin = Math.hypot(a.sx + dx * k - doigt.sx, a.sy + dy * k - doigt.sy);
    if (loin <= DOIGT_SUR_LE_TRAIT && (!mieux || loin < mieux.loin)) mieux = { face, x: face.len * k, y: 1.5, loin };
  }
  return mieux && { face: mieux.face, x: mieux.x, y: mieux.y };
}

/**
 * LE MEUBLE SOUS LE DOIGT : le premier que le rayon perce, sa boîte tournée comme
 * lui, et à quelle distance. `sol` : l'altitude du plancher, zéro de la maquette.
 */
export function meubleSousLeDoigt<T extends ObjectData>(r: Rayon, meubles: readonly T[], sol: number): { meuble: T; loin: number } | null {
  let mieux: { meuble: T; loin: number } | null = null;
  for (const o of meubles) {
    const t = o.transform;
    const l = Math.hypot(t[0], t[2]) || 1;
    const [ux, uz] = [t[0] / l, t[2] / l];
    const [ox, oz] = [r.o.x - t[12], r.o.z - t[14]];
    // Le rayon dans le repère du meuble, puis entre ses trois paires de faces.
    const axes = [
      [ox * ux + oz * uz, r.d.x * ux + r.d.z * uz, o.width / 2],
      [r.o.y - (t[13] - sol), r.d.y, Math.max(o.height, 0.03) / 2],
      [-ox * uz + oz * ux, -r.d.x * uz + r.d.z * ux, o.depth / 2],
    ];
    let [entre, sort] = [0, Infinity];
    for (const [p, d, demi] of axes) {
      if (Math.abs(d) < 1e-9) {
        if (Math.abs(p) > demi) sort = -1;
        continue;
      }
      const [a, b] = [(-demi - p) / d, (demi - p) / d];
      entre = Math.max(entre, Math.min(a, b));
      sort = Math.min(sort, Math.max(a, b));
    }
    if (entre <= sort && (!mieux || entre < mieux.loin)) mieux = { meuble: o, loin: entre };
  }
  return mieux;
}

/** À quelle distance le rayon touche ce mur, de face ou de dos ; `Infinity` s'il le longe. */
export const loinDuMur = (r: Rayon, f: FaceDePose): number =>
  (toucherLeMur(r, f) ?? toucherLeMur(r, { ...f, nx: -f.nx, nz: -f.nz }))?.loin ?? Infinity;

/** Le point du plancher sous le doigt. */
export const solSousLeDoigt = (r: Rayon): Pt | null => (r.d.y > -1e-3 ? null : { x: r.o.x - (r.d.x * r.o.y) / r.d.y, z: r.o.z - (r.d.z * r.o.y) / r.d.y });

// ------------------------------------------------------------- ce qui occupe

/** Ce qui se tient sur le mur ou devant lui, vu de face. */
export interface Repere {
  id: string;
  nom: string;
  genre: 'porte' | 'fenetre' | 'baie' | 'meuble';
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** De combien il s'écarte du nu : son dos, et son avant (m). */
  z0: number;
  z1: number;
  /** Le haut de la menuiserie elle-même, sans son habillage. */
  haut?: number;
}

/** L'habillage d'une porte ou d'une fenêtre, qui déborde de son trou (voir `plinthes`). */
const HABILLAGE = 0.04;
/** Au-delà, un meuble n'est plus devant ce mur : il est dans la pièce (m). */
const DEVANT = 0.75;

/** « Canapé 2 places » se dit « canapé » : ses cotes n'aident pas à le reconnaître. */
const nomCourt = (nom: string): string => nom.replace(/\s+(\d.*|sur mesure)$/i, '');

/** « du canapé », « de la télévision », « des patères ». */
export function duMeuble(nom: string): string {
  const a = avecArticle(nomCourt(nom), 'le');
  if (a.startsWith('le ')) return `du ${a.slice(3)}`;
  return a.startsWith('les ') ? `des ${a.slice(4)}` : `de ${a}`;
}

export interface MeubleVu {
  id: string;
  width: number;
  depth: number;
  height: number;
  transform: number[];
}

/** TOUT CE QUI SE TIENT SUR CE MUR OU DEVANT, de la pièce : menuiseries et meubles. */
export function reperesDuMur<O extends MeubleVu>(
  face: FaceDePose,
  walls: WallSeg[],
  openings: WallSeg[],
  objets: O[],
  nomDe: (o: O) => string,
  solY = 0,
): Repere[] {
  const out: Repere[] = [];
  const s = (p: Pt) => (p.x - face.A.x) * face.ux + (p.z - face.A.z) * face.uz;
  const n = (p: Pt) => (p.x - face.A.x) * face.nx + (p.z - face.A.z) * face.nz;
  const trous = assignOpenings(walls, openings, solY);
  const vus = new Set<string>();
  for (const id of face.murs) {
    for (const t of trous.get(id) ?? []) {
      if (vus.has(t.seg.id)) continue;
      vus.add(t.seg.id);
      const [a, b] = [s(t.seg.a), s(t.seg.b)];
      const genre = t.seg.type === 'door' ? 'porte' : t.seg.type === 'window' ? 'fenetre' : 'baie';
      const e = genre === 'baie' ? 0 : HABILLAGE;
      const bas = t.y0 > 0.02 ? t.y0 - e : 0;
      out.push({
        id: t.seg.id, genre, nom: genre === 'porte' ? 'porte' : genre === 'fenetre' ? 'fenêtre' : 'passage',
        x0: Math.max(0, Math.min(a, b) - e), x1: Math.min(face.len, Math.max(a, b) + e), y0: bas, y1: t.y1 + e, haut: t.y1,
        // Une menuiserie arrête tout, si mince que soit l'objet.
        z0: 0, z1: DEVANT,
      });
    }
  }
  for (const o of objets) {
    const yaw = Math.atan2(o.transform[2], o.transform[0]);
    const [c, k] = [Math.cos(yaw), Math.sin(yaw)];
    const coins = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
      const [lx, lz] = [(i * o.width) / 2, (j * o.depth) / 2];
      return { x: o.transform[12] + lx * c - lz * k, z: o.transform[14] + lx * k + lz * c };
    });
    const [xs, zs] = [coins.map(s), coins.map(n)];
    const [z0, z1] = [Math.min(...zs), Math.max(...zs)];
    // De l'autre côté du mur, ou trop loin devant.
    if (z1 < 0.01 || (z0 + z1) / 2 < 0 || z0 > DEVANT) continue;
    const [x0, x1] = [Math.max(0, Math.min(...xs)), Math.min(face.len, Math.max(...xs))];
    if (x1 - x0 < 0.01) continue;
    const bas = o.transform[13] - o.height / 2 - solY;
    // Un tapis n'arrête rien et n'aligne rien : filmée, l'étagère s'arrêtait au « Bord du tapis ».
    if (bas + o.height < 0.05) continue;
    out.push({ id: o.id, genre: 'meuble', nom: nomDe(o), x0, x1, y0: Math.max(0, bas), y1: bas + o.height, z0, z1 });
  }
  return out;
}

/** Un contact n'est pas un chevauchement (m). */
const JEU = 0.002;
/** Ce qui arrête un objet de cette profondeur : il ne passe ni dedans, ni devant ce qui est plus profond que lui. */
export const obstaclesPour = (reperes: Repere[], profondeur: number, sauf?: string): Repere[] =>
  reperes.filter((r) => r.id !== sauf && r.z0 < profondeur - JEU && r.z1 > JEU);

/**
 * UNE ARMOIRE À VINGT CENTIMÈTRES DU MUR laisse passer un tableau derrière elle : il y entre, et
 * personne ne le voit. Pour la place qu'on PROPOSE, ce qui est haut et juste devant occupe son
 * pan de mur ; le doigt, lui, y va s'il veut.
 */
export const cacheSonMur = (reperes: Repere[]): Repere[] =>
  reperes.map((r) => (r.genre === 'meuble' && r.y0 < 0.3 && r.y1 > 1.5 && r.z0 > 0 && r.z0 < 0.6 ? { ...r, z0: 0 } : r));

// ---------------------------------------------------------------- la place

export interface Cotes {
  w: number;
  h: number;
  d: number;
}
/** Le centre en x, le dessous en y. */
export interface Place {
  x: number;
  y: number;
}
export type Pose = Cotes & Place;

const entre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** L'objet tient-il ici : dans le mur, sous le plafond, sur rien ? */
export function tientLa(face: FaceDePose, p: Pose, obstacles: Repere[]): boolean {
  const [x0, x1] = [p.x - p.w / 2, p.x + p.w / 2];
  if (x0 < -JEU || x1 > face.len + JEU || p.y < -JEU || p.y + p.h > plafondSur(face, x0, x1) + JEU) return false;
  return !obstacles.some((o) => x1 > o.x0 + JEU && x0 < o.x1 - JEU && p.y + p.h > o.y0 + JEU && p.y < o.y1 - JEU);
}

/** Passer de l'autre côté d'un obstacle se mérite : autant de mètres de plus que de rester du sien. */
const FRANCHIR = 0.06;

/** Le trajet du centre coupe-t-il l'obstacle, élargi de l'objet ? */
function traverse(a: Place, b: Place, c: Cotes, o: Repere): boolean {
  let [t0, t1] = [0, 1];
  for (const [p, d, lo, hi] of [
    [a.x, b.x - a.x, o.x0 - c.w / 2 + JEU, o.x1 + c.w / 2 - JEU],
    [a.y, b.y - a.y, o.y0 - c.h + JEU, o.y1 - JEU],
  ]) {
    if (Math.abs(d) < 1e-9) {
      if (p <= lo || p >= hi) return false;
      continue;
    }
    const [u, v] = [(lo - p) / d, (hi - p) / d];
    t0 = Math.max(t0, Math.min(u, v));
    t1 = Math.min(t1, Math.max(u, v));
  }
  return t1 - t0 > 1e-6;
}

/**
 * LA PLACE PERMISE LA PLUS PROCHE du point voulu. Elle est au point lui-même, ou au
 * bord de ce qui gêne : il suffit d'essayer les bords. `depuis` : où l'objet se
 * tient — on ne saute une porte que franchement. Null : rien ne le reçoit.
 */
export function placeLaPlusProche(
  face: FaceDePose,
  c: Cotes,
  voulu: Place,
  obstacles: Repere[],
  depuis?: Place,
): Place | null {
  const [g, d] = [c.w / 2, face.len - c.w / 2];
  if (d < g - JEU) return null;
  // Le doigt au-delà du mur vise son bord : c'est de là que les places se comparent.
  const vise = { x: entre(voulu.x, g, d), y: Math.max(0, voulu.y) };
  const xs = new Set([vise.x, g, d]);
  const ys = new Set([vise.y, 0]);
  for (const o of obstacles) {
    for (const x of [o.x0 - c.w / 2, o.x1 + c.w / 2]) if (x > g && x < d) xs.add(x);
    for (const y of [o.y0 - c.h, o.y1]) if (y > 0) ys.add(y);
  }
  // Sous un rampant : là où l'un des bouts touche, à chacune des hauteurs essayées.
  for (let i = 1; i < face.plafond.length; i++) {
    const [p, q] = [face.plafond[i - 1], face.plafond[i]];
    for (const bout of [c.w / 2, -c.w / 2]) xs.add(entre(q.x + bout, g, d));
    if (Math.abs(q.h - p.h) < 1e-6) continue;
    for (const y of [...ys]) {
      const x = p.x + ((y + c.h - p.h) * (q.x - p.x)) / (q.h - p.h);
      if (x < p.x || x > q.x) continue;
      for (const bout of [c.w / 2, -c.w / 2]) xs.add(entre(x + bout, g, d));
    }
  }
  let mieux: { x: number; y: number; cout: number } | null = null;
  for (const x of xs) {
    const sous = plafondSur(face, x - c.w / 2, x + c.w / 2) - c.h;
    if (sous < -JEU) continue;
    for (const y0 of [...ys, sous]) {
      const y = entre(y0, 0, Math.max(0, sous));
      let cout = Math.hypot(x - vise.x, y - vise.y);
      if (mieux && cout >= mieux.cout) continue;
      if (!tientLa(face, { ...c, x, y }, obstacles)) continue;
      if (depuis && obstacles.some((o) => traverse(depuis, { x, y }, c, o))) cout += FRANCHIR;
      if (!mieux || cout < mieux.cout) mieux = { x, y, cout };
    }
  }
  return mieux && { x: mieux.x, y: mieux.y };
}

// ------------------------------------------------------------- ce qu'il porte

/** Ce qu'un objet porte, vu de face : la lampe d'une étagère. `de` : où est l'étagère quand ils y sont. */
export interface Charge {
  de: Pose;
  boites: Pose[];
}

/**
 * CE QU'IL PORTE PASSE AVEC LUI : ce qui gênerait la lampe gêne l'étagère, décalé de
 * l'une à l'autre ; et le plafond descend de ce qui dépasse. Un voisin déjà mordu ne
 * retient pas : on doit pouvoir s'en dégager.
 */
function avecLaCharge(face: FaceDePose, c: Cotes, obstacles: Repere[], charge?: Charge): { face: FaceDePose; obstacles: Repere[] } {
  if (!charge || charge.boites.length === 0) return { face, obstacles };
  const { de } = charge;
  const depart = { ...c, x: de.x, y: de.y };
  const plus = charge.boites.flatMap((b) => {
    const [dx, dy] = [b.x - de.x, b.y - de.y];
    return obstacles
      .map((o) => ({ ...o, x0: o.x0 - dx - (b.w - c.w) / 2, x1: o.x1 - dx + (b.w - c.w) / 2, y0: o.y0 - dy - b.h + c.h, y1: o.y1 - dy }))
      .filter((o) => tientLa(face, depart, [o]) || !tientLa(face, depart, []));
  });
  const depasse = Math.max(0, ...charge.boites.map((b) => b.y + b.h - de.y - c.h));
  return { face: { ...face, plafond: face.plafond.map((p) => ({ ...p, h: p.h - depasse })) }, obstacles: [...obstacles, ...plus] };
}

// --------------------------------------------------------------- les aimants

export interface Aimant {
  axe: 'x' | 'y';
  v: number;
  /** Ce qu'on lit : « Centre du canapé ». */
  raison: string;
  /** Où tracer le repère, sur l'autre axe. */
  de: number;
  a: number;
  /** À distance égale, le plus petit l'emporte. */
  rang: number;
}

/** Posé au sol, ou accroché ? */
const auMur = (r: Repere) => r.genre === 'meuble' && r.y0 > 0.25;
const auSol = (r: Repere) => r.genre === 'meuble' && r.y0 <= 0.25;

/** Le vide à gauche et à droite d'une bande de hauteurs : ce qui touche l'objet de chaque côté. */
function bords(face: FaceDePose, p: Pose, obstacles: Repere[]): { g: number; d: number; aG?: Repere; aD?: Repere } {
  let [g, d] = [0, face.len];
  let [aG, aD]: (Repere | undefined)[] = [undefined, undefined];
  for (const o of obstacles) {
    if (o.y1 <= p.y + JEU || o.y0 >= p.y + p.h - JEU) continue;
    if (o.x1 <= p.x && o.x1 > g) [g, aG] = [o.x1, o];
    else if (o.x0 >= p.x && o.x0 < d) [d, aD] = [o.x0, o];
  }
  // Sous un rampant, le mur s'arrête là où le plafond descend sur l'objet.
  const haut = p.y + p.h;
  for (let i = 1; i < face.plafond.length; i++) {
    const [u, v] = [face.plafond[i - 1], face.plafond[i]];
    if ((u.h - haut) * (v.h - haut) >= 0) continue;
    const x = u.x + ((haut - u.h) * (v.x - u.x)) / (v.h - u.h);
    if (u.h < haut && x <= p.x && x > g) [g, aG] = [x, undefined];
    if (v.h < haut && x >= p.x && x < d) [d, aD] = [x, undefined];
  }
  return { g, d, aG, aD };
}

/** CE QUI COMPTE SUR CE MUR, pour un objet à cet endroit. */
export function aimantsDuMur(
  face: FaceDePose,
  p: Pose,
  reperes: Repere[],
  obstacles: Repere[],
  /** La hauteur de pose du catalogue. */
  habituelle?: number,
): Aimant[] {
  const out: Aimant[] = [];
  const x = (v: number, raison: string, de: number, a: number, rang: number) => out.push({ axe: 'x', v, raison, de, a, rang });
  const y = (v: number, raison: string, de: number, a: number, rang: number) => out.push({ axe: 'y', v, raison, de, a, rang });
  const sous = plafondA(face, face.len / 2);
  x(face.len / 2, 'Centre du mur', 0, sous, 2);
  for (const r of reperes) {
    const c = (r.x0 + r.x1) / 2;
    // Un petit bout de table, une chaise de passage ne commandent pas un mur.
    if (auSol(r) && r.x1 - r.x0 >= 0.5) x(c, `Centre ${duMeuble(r.nom)}`, r.y1 * 0.5, p.y + p.h, 0);
    if (r.genre === 'fenetre' && (p.y >= r.y1 - JEU || p.y + p.h <= r.y0 + JEU)) x(c, 'Centre de la fenêtre', r.y0, p.y + p.h, 1);
    if (r.genre === 'porte') y((r.haut ?? r.y1) - p.h, 'Haut de la porte', r.x0, r.x1, 2);
    if (!auMur(r)) continue;
    // Une au-dessus de l'autre, ou côte à côte.
    const empiles = r.x0 < p.x + p.w / 2 && r.x1 > p.x - p.w / 2;
    if (empiles) {
      x(c, `Centre ${duMeuble(r.nom)}`, Math.min(r.y0, p.y), Math.max(r.y1, p.y + p.h), 1);
      if (Math.abs(r.x1 - r.x0 - p.w) > 0.01) {
        x(r.x0 + p.w / 2, `Bord gauche ${duMeuble(r.nom)}`, Math.min(r.y0, p.y), Math.max(r.y1, p.y + p.h), 3);
        x(r.x1 - p.w / 2, `Bord droit ${duMeuble(r.nom)}`, Math.min(r.y0, p.y), Math.max(r.y1, p.y + p.h), 3);
      }
    }
    y(r.y0, `Même hauteur que ${avecArticle(nomCourt(r.nom), 'le')}`, Math.min(r.x0, p.x - p.w / 2), Math.max(r.x1, p.x + p.w / 2), 0);
    if (Math.abs(r.y1 - r.y0 - p.h) > 0.01) y(r.y1 - p.h, `Même haut que ${avecArticle(nomCourt(r.nom), 'le')}`, Math.min(r.x0, p.x - p.w / 2), Math.max(r.x1, p.x + p.w / 2), 1);
  }
  // LE MÊME ÉCART que deux objets déjà posés ont entre eux, à côté ou au-dessus.
  const murs = reperes.filter(auMur);
  for (const a of murs) {
    for (const b of murs) {
      if (a === b) continue;
      if (a.y0 < b.y1 && a.y1 > b.y0 && b.x0 - a.x1 > 0.01 && b.x0 - a.x1 < 1) {
        const e = b.x0 - a.x1;
        if (p.y < Math.max(a.y1, b.y1) && p.y + p.h > Math.min(a.y0, b.y0)) {
          x(b.x1 + e + p.w / 2, 'Même écart', p.y, p.y + p.h, 1);
          x(a.x0 - e - p.w / 2, 'Même écart', p.y, p.y + p.h, 1);
        }
      }
      if (a.x0 < b.x1 && a.x1 > b.x0 && b.y0 - a.y1 > 0.01 && b.y0 - a.y1 < 1) {
        const e = b.y0 - a.y1;
        if (p.x - p.w / 2 < Math.max(a.x1, b.x1) && p.x + p.w / 2 > Math.min(a.x0, b.x0)) {
          y(b.y1 + e, 'Même écart', p.x, p.x, 1);
          y(a.y0 - e - p.h, 'Même écart', p.x, p.x, 1);
        }
      }
    }
  }
  // Au milieu de la place libre, entre deux choses : pas entre les deux bouts du mur, c'est déjà son centre.
  const b = bords(face, p, obstacles);
  if (b.aG || b.aD) x((b.g + b.d) / 2, 'Même écart des deux côtés', p.y, p.y + p.h, 2);
  if (habituelle !== undefined) y(habituelle, 'Hauteur habituelle', p.x - p.w / 2, p.x + p.w / 2, 3);
  return out;
}

/**
 * Jusqu'où un repère attire, en mètres : sept points, huit centimètres au plus.
 * À dix points, sur un mur de cinq mètres vu entier, l'étagère qu'on tirait
 * lentement restait collée sept dixièmes de seconde au même repère (film).
 */
export const porteeDeLAimant = (pointsParMetre: number): number => Math.min(7 / pointsParMetre, 0.08);

/** Tenu par un aimant, on s'en détache un peu plus loin qu'on n'y est venu : il ne tremble pas au seuil. */
const TENUE = 1.6;

function attire(aimants: Aimant[], axe: 'x' | 'y', v: number, seuil: number, tenu?: string): Aimant[] {
  return aimants
    .filter((a) => a.axe === axe && Math.abs(a.v - v) < (a.raison === tenu ? seuil * TENUE : seuil))
    .sort((a, b) => {
      const e = Math.abs(a.v - v) - Math.abs(b.v - v);
      return Math.abs(e) > 0.005 ? e : a.rang - b.rang;
    });
}

const auCentimetre = (v: number) => Math.round(v * 100) / 100;

export interface Glisse {
  pose: Pose;
  /** Ce qui l'a attirée, sur chaque axe. */
  x?: Aimant;
  y?: Aimant;
  /** Un obstacle, un bord, le plafond la retiennent : le doigt est allé plus loin qu'elle. */
  butee: boolean;
}

/** LE GESTE : où va l'objet quand le doigt le veut là. Null si ce mur ne le reçoit nulle part. */
export function glisserAuMur(
  face: FaceDePose,
  c: Cotes,
  voulu: Place,
  reperes: Repere[],
  o: {
    /** Jusqu'où un repère attire (m) : dix points d'écran, à l'échelle de la vue. */
    seuil: number;
    depuis?: Place;
    tenu?: { x?: string; y?: string };
    habituelle?: number;
    /** L'objet qu'on déplace, s'il est déjà sur le plan. */
    sauf?: string;
    charge?: Charge;
  },
): Glisse | null {
  const autres = o.sauf ? reperes.filter((r) => r.id !== o.sauf) : reperes;
  const obstacles = obstaclesPour(autres, c.d);
  const avec = avecLaCharge(face, c, obstacles, o.charge);
  const p0 = placeLaPlusProche(avec.face, c, voulu, avec.obstacles, o.depuis);
  if (!p0) return null;
  const butee = Math.abs(p0.x - voulu.x) > 0.001 || Math.abs(p0.y - voulu.y) > 0.001;
  const bon = (x: number, y: number) => tientLa(avec.face, { ...c, x, y }, avec.obstacles);
  const aimants = aimantsDuMur(face, { ...c, ...p0 }, autres, obstacles, o.habituelle);
  let { x, y } = p0;
  const ax = attire(aimants, 'x', x, o.seuil, o.tenu?.x).find((a) => bon(a.v, y));
  if (ax) x = ax.v;
  const ay = attire(aimants, 'y', y, o.seuil, o.tenu?.y).find((a) => bon(x, a.v));
  if (ay) y = ay.v;
  // Le centimètre rond se compte depuis le bord qu'on lit, pas depuis le centre.
  if (!ax) {
    const g = bords(face, { ...c, x, y }, obstacles).g;
    const rond = g + auCentimetre(x - c.w / 2 - g) + c.w / 2;
    if (bon(rond, y)) x = rond;
  }
  if (!ay && bon(x, auCentimetre(y))) y = auCentimetre(y);
  return { pose: { ...c, x, y }, x: ax, y: ay, butee };
}

/**
 * LA MÊME POSE, PLUS LARGE OU PLUS ÉTROITE. Un rond grandit autant en hauteur, autour
 * de son milieu : on lui changeait la largeur seule, et le miroir se dessinait à 54 cm
 * dans un cadre resté haut de 70.
 */
const deLargeur = <T extends Cotes & { y: number }>(p: T, w: number, rond?: boolean): T => (rond ? { ...p, w, h: w, y: p.y + (p.h - w) / 2 } : { ...p, w });

/** Jusqu'où un rond grandit sans toucher ce qu'il a dessus ou dessous, au centimètre. */
function plusGrandRond(tient: (w: number) => boolean, min: number, max: number): number {
  if (tient(max)) return max;
  let [oui, non] = [Math.floor(min * 100), Math.ceil(max * 100)];
  while (non - oui > 1) {
    const m = Math.floor((oui + non) / 2);
    if (tient(m / 100)) oui = m;
    else non = m;
  }
  return Math.max(min, oui / 100);
}

/**
 * LA PREMIÈRE PLACE d'un objet qu'on vient de choisir. Trop large, ce qui se règle
 * se pose à la longueur qui tient, et le dit ; ce qui ne se règle pas rend la place
 * libre : « Place libre : 90 cm ».
 */
export function premierePlace(
  mur: FaceDePose,
  c: Cotes,
  voulu: Place,
  reperes: Repere[],
  reglage?: { min: number; rond?: boolean },
  charge?: Charge,
): { pose: Pose; raccourcie: boolean } | { pose: null; libre: number } {
  const { face, obstacles } = avecLaCharge(mur, c, obstaclesPour(reperes, c.d), charge);
  const p = placeLaPlusProche(face, c, voulu, obstacles);
  if (p) return { pose: { ...c, ...p }, raccourcie: false };
  const large = (w: number) => {
    const q = deLargeur({ ...c, ...voulu }, w, reglage?.rond);
    const ici = placeLaPlusProche(face, q, q, obstacles);
    return ici && { ...q, ...ici };
  };
  // La plus grande largeur qui entre quelque part : elle se cherche au centimètre, par moitiés.
  let [non, oui] = [Math.ceil(c.w * 100), 0];
  while (non - oui > 1) {
    const m = Math.floor((non + oui) / 2);
    if (large(m / 100)) oui = m;
    else non = m;
  }
  const libre = oui / 100;
  if (!reglage || libre < reglage.min) return { pose: null, libre };
  return { pose: large(libre)!, raccourcie: true };
}

/** TIRER UN BOUT : l'autre ne bouge pas ; un obstacle, un bord, le rampant arrêtent celui qu'on tient. */
export function tirerUnBout(
  face: FaceDePose,
  p: Pose,
  bout: 'gauche' | 'droite',
  /** Où le doigt veut ce bout, en abscisse. */
  voulu: number,
  reperes: Repere[],
  o: { seuil: number; min: number; max: number; rond?: boolean; sauf?: string; tenu?: string },
): Glisse {
  const s = bout === 'droite' ? 1 : -1;
  const fixe = p.x - (s * p.w) / 2;
  const autres = o.sauf ? reperes.filter((r) => r.id !== o.sauf) : reperes;
  const obstacles = obstaclesPour(autres, p.d);
  const b = bords(face, p, obstacles);
  const place = s > 0 ? b.d - fixe : fixe - b.g;
  const de = (w: number): Pose => ({ ...deLargeur(p, w, o.rond), x: fixe + (s * w) / 2 });
  const min = Math.min(o.min, place);
  const large = Math.min(o.max, place);
  const max = o.rond ? plusGrandRond((w) => tientLa(face, de(w), obstacles), min, large) : large;
  const w0 = s * (voulu - fixe);
  let w = entre(w0, min, max);
  const butee = Math.abs(w - w0) > 0.001;
  const aimants: Aimant[] = [];
  for (const r of autres) {
    if (r.genre !== 'meuble') continue;
    const bord = s > 0 ? r.x1 : r.x0;
    if (auMur(r)) aimants.push({ axe: 'x', v: r.x1 - r.x0, raison: `Même longueur que ${avecArticle(nomCourt(r.nom), 'le')}`, de: r.y0, a: p.y, rang: 0 });
    aimants.push({ axe: 'x', v: s * (bord - fixe), raison: `Bord ${duMeuble(r.nom)}`, de: r.y0, a: p.y + p.h, rang: 1 });
  }
  const a = attire(aimants, 'x', w, o.seuil, o.tenu).find((q) => q.v >= min - 1e-9 && q.v <= max + 1e-9);
  if (a) w = a.v;
  else if (auCentimetre(w) >= min && auCentimetre(w) <= max) w = auCentimetre(w);
  return { pose: de(w), x: a, butee };
}

// -------------------------------------------------------------- les distances

export type CleDeDistance = 'sol' | 'gauche' | 'droite' | 'longueur';

export interface Distance {
  cle: CleDeDistance;
  /** Du nu (ou de l'obstacle) à l'objet, sur le mur. */
  de: Place;
  a: Place;
  valeur: number;
  /** Ce qu'elle touche à l'autre bout ; absent, le mur ou le sol. */
  contre?: string;
}

/** Plus court, il n'y a rien à lire : l'objet touche. */
const TOUCHE = 0.005;

/** LES DISTANCES À LIRE : quatre au plus, du bord de l'objet au premier obstacle. */
export function distancesDuMur(face: FaceDePose, p: Pose, reperes: Repere[], o: { sauf?: string; longueur?: boolean } = {}): Distance[] {
  const b = bords(face, p, obstaclesPour(reperes, p.d, o.sauf));
  const [x0, x1, m] = [p.x - p.w / 2, p.x + p.w / 2, p.y + p.h / 2];
  const out: Distance[] = [];
  if (p.y > TOUCHE) out.push({ cle: 'sol', de: { x: p.x, y: 0 }, a: { x: p.x, y: p.y }, valeur: p.y });
  if (x0 - b.g > TOUCHE) out.push({ cle: 'gauche', de: { x: b.g, y: m }, a: { x: x0, y: m }, valeur: x0 - b.g, contre: b.aG?.id });
  if (b.d - x1 > TOUCHE) out.push({ cle: 'droite', de: { x: b.d, y: m }, a: { x: x1, y: m }, valeur: b.d - x1, contre: b.aD?.id });
  if (o.longueur) out.push({ cle: 'longueur', de: { x: x0, y: p.y + p.h }, a: { x: x1, y: p.y + p.h }, valeur: p.w });
  return out;
}

/**
 * UNE DISTANCE ÉCRITE. L'objet bouge si la valeur est possible, le long de cet axe
 * seulement ; sinon il ne bouge pas, et l'on rend ce qui l'est : « 2,10 m au plus ».
 */
export function ecrireUneDistance(
  face: FaceDePose,
  p: Pose,
  cle: CleDeDistance,
  valeur: number,
  reperes: Repere[],
  o: { sauf?: string; min?: number; max?: number; rond?: boolean; charge?: Charge } = {},
): { pose: Pose } | { auPlus: number } | { auMoins: number } {
  const obstacles = obstaclesPour(reperes, p.d, o.sauf);
  const b = bords(face, p, obstacles);
  // La distance se compte du même bord ; ce qu'il porte peut l'arrêter plus tôt.
  const avec = avecLaCharge(face, p, obstacles, o.charge);
  const b2 = bords(avec.face, p, avec.obstacles);
  // Le centimètre écrit vaut le millimètre près : un mur de 2,999 m reçoit « 3 m ».
  const dans = (min: number, max: number, faire: (v: number) => Pose) => {
    if (valeur > max + 0.005) return { auPlus: Math.floor(max * 100 + 0.5) / 100 };
    if (valeur < min - 0.005) return { auMoins: Math.ceil(min * 100 - 0.5) / 100 };
    return { pose: faire(entre(valeur, min, max)) };
  };
  if (cle === 'gauche') return dans(b2.g - b.g, Math.max(0, b2.d - b.g - p.w), (v) => ({ ...p, x: b.g + v + p.w / 2 }));
  if (cle === 'droite') return dans(b.d - b2.d, Math.max(0, b.d - b2.g - p.w), (v) => ({ ...p, x: b.d - v - p.w / 2 }));
  if (cle === 'longueur') {
    const large = (w: number): Pose => {
      // Elle s'allonge vers la droite, puis reprend à gauche ce qui manque.
      const x0 = Math.max(b.g, Math.min(p.x - p.w / 2, b.d - w));
      return { ...deLargeur(p, w, o.rond), x: x0 + w / 2 };
    };
    const [min, max] = [o.min ?? 0.1, Math.min(o.max ?? Infinity, b.d - b.g)];
    return dans(min, o.rond ? plusGrandRond((w) => tientLa(face, large(w), obstacles), min, max) : max, large);
  }
  // La hauteur : entre ce qui est dessous et ce qui est dessus, à l'aplomb.
  const [x0, x1] = [p.x - p.w / 2, p.x + p.w / 2];
  let [bas, haut] = [0, plafondSur(avec.face, x0, x1)];
  for (const r of avec.obstacles) {
    if (r.x1 <= x0 + JEU || r.x0 >= x1 - JEU) continue;
    if (r.y1 <= p.y + JEU) bas = Math.max(bas, r.y1);
    else if (r.y0 >= p.y + p.h - JEU) haut = Math.min(haut, r.y0);
  }
  return dans(bas, Math.max(bas, haut - p.h), (y) => ({ ...p, y }));
}

// ------------------------------------------------------------- vers le plan

/** La pose dans le repère du logement : son centre, son cap (le dos au mur), son dessous. */
export function poseDansLaPiece(f: FaceDePose, p: Pose): { cx: number; cz: number; yaw: number; base: number } {
  const c = pointDuMur(f, p.x, p.y, p.d / 2);
  return { cx: c.x, cz: c.z, yaw: Math.atan2(f.nx, -f.nz), base: p.y };
}

/** L'objet à sa nouvelle pose : le reste de ce qu'il est ne change pas. */
export function objetSurLaFace(o: ObjectData, face: FaceDePose, p: Pose, solY: number): ObjectData {
  const q = poseDansLaPiece(face, p);
  const [c, s] = [Math.cos(q.yaw), Math.sin(q.yaw)];
  const t = [...o.transform];
  [t[0], t[2], t[8], t[10]] = [c, s, -s, c];
  [t[12], t[13], t[14]] = [q.cx, solY + q.base + p.h / 2, q.cz];
  return { ...o, width: p.w, height: p.h, depth: p.d, transform: t };
}

/** L'inverse : la pose d'un objet déjà sur ce mur. */
export function poseSurLeMur(f: FaceDePose, o: MeubleVu, solY = 0): Pose {
  return {
    w: o.width,
    h: o.height,
    d: o.depth,
    x: (o.transform[12] - f.A.x) * f.ux + (o.transform[14] - f.A.z) * f.uz,
    y: o.transform[13] - o.height / 2 - solY,
  };
}

/** Sur quel mur un objet est accroché : le plus proche de son dos, à moins de cinq centimètres, et du même cap. */
export function murDeLObjet(walls: WallSeg[], o: MeubleVu): { mur: string; vers: Pt } | null {
  const yaw = Math.atan2(o.transform[2], o.transform[0]);
  // Le dos est en +z local ; la pièce, de l'autre côté.
  const n = { x: Math.sin(yaw), z: -Math.cos(yaw) };
  const dos = { x: o.transform[12] - (n.x * o.depth) / 2, z: o.transform[14] - (n.z * o.depth) / 2 };
  const faces = facesDesMurs(walls);
  let mieux: { mur: string; e: number } | null = null;
  for (const w of walls) {
    const L = segLength(w);
    if (w.type !== 'wall' || L < 1e-3) continue;
    const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
    const plus = { x: -u.z, z: u.x };
    const sens = plus.x * n.x + plus.z * n.z;
    if (Math.abs(sens) < 0.99) continue;
    const s = (dos.x - w.a.x) * u.x + (dos.z - w.a.z) * u.z;
    if (s < -0.02 || s > L + 0.02) continue;
    const f = faces.get(w.id);
    const e = Math.abs(((dos.x - w.a.x) * plus.x + (dos.z - w.a.z) * plus.z) * Math.sign(sens) - (sens > 0 ? f?.plus ?? 0 : f?.moins ?? 0));
    if (e < 0.05 && (!mieux || e < mieux.e)) mieux = { mur: w.id, e };
  }
  return mieux && { mur: mieux.mur, vers: { x: dos.x + n.x, z: dos.z + n.z } };
}

/** Ce que cette place couvre d'une porte ou d'une fenêtre, et de combien il faut mordre pour le dire (m). */
const MORD = 0.03;
export const baieSous = (p: Pose, reperes: Repere[]): Repere | null =>
  reperes.find(
    (r) =>
      r.genre !== 'meuble' && r.z1 > 0 &&
      Math.min(p.x + p.w / 2, r.x1) - Math.max(p.x - p.w / 2, r.x0) > MORD && Math.min(p.y + p.h, r.y1) - Math.max(p.y, r.y0) > MORD,
  ) ?? null;

/**
 * UNE PORTE AJOUTÉE LÀ OÙ UN OBJET EST ACCROCHÉ — il ne s'efface pas : il glisse
 * à côté (voir `aCoteDeLaBaie`), et on le dit.
 */
export function accrochesSurUneBaie<O extends MeubleVu>(walls: WallSeg[], openings: WallSeg[], objets: O[], solY = 0): { objet: O; baie: Repere }[] {
  return objets.flatMap((objet) => {
    const m = objet.transform[13] - objet.height / 2 - solY > 0.25 ? murDeLObjet(walls, objet) : null;
    const face = m && faceDePose(walls, m.mur, m.vers);
    const baie = face && baieSous(poseSurLeMur(face, objet, solY), reperesDuMur(face, walls, openings, [], () => '', solY));
    return baie ? [{ objet, baie }] : [];
  });
}

/** L'objet décalé à la place libre la plus proche, sur le même mur. Null : ce mur n'en a plus. */
export function aCoteDeLaBaie(walls: WallSeg[], openings: WallSeg[], objets: ObjectData[], o: ObjectData, solY = 0): ObjectData | null {
  const m = murDeLObjet(walls, o);
  const face = m && faceDePose(walls, m.mur, m.vers);
  if (!face) return null;
  const p = poseSurLeMur(face, o, solY);
  const obstacles = obstaclesPour(cacheSonMur(reperesDuMur(face, walls, openings, objets, () => '', solY)), p.d, o.id);
  // À sa hauteur d'abord : un tableau ne monte pas au plafond pour une porte.
  const ailleurs = [...obstacles.flatMap((r) => [r.x0 - p.w / 2, r.x1 + p.w / 2])].map((x) => ({ ...p, x })).filter((q) => tientLa(face, q, obstacles));
  const la = ailleurs.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
  return la ? objetSurLaFace(o, face, la, solY) : null;
}

// ------------------------------------------------------------- le double

/** L'écart qu'un double prend quand rien d'autre n'en donne un : entre deux cadres, entre deux étagères. */
const ECART_COTE = 0.1;
const ECART_DESSUS = 0.3;

/**
 * OÙ VA LE DOUBLE (vote 47) : aligné sur le premier, et à l'écart déjà pris sur ce
 * mur par ses pareils. Une étagère se double au-dessus ou au-dessous ; un cadre, à
 * côté. Null si rien de sa taille n'entre plus ici.
 */
export function placeDuDouble(mur: FaceDePose, p: Pose, reperes: Repere[], id: string, charge?: Charge): Pose | null {
  // Le premier compte comme les autres : le double ne se pose pas dessus.
  const moi: Repere = { id, nom: '', genre: 'meuble', x0: p.x - p.w / 2, x1: p.x + p.w / 2, y0: p.y, y1: p.y + p.h, z0: 0, z1: p.d };
  const { face, obstacles } = avecLaCharge(mur, p, obstaclesPour([...reperes.filter((r) => r.id !== id), moi], p.d), charge);
  const pareils = reperes.filter((r) => r.id !== id && auMur(r));
  const ecart = (axe: 'x' | 'y', sinon: number) => {
    const e = pareils
      .filter((r) => (axe === 'x' ? r.y0 < moi.y1 && r.y1 > moi.y0 : r.x0 < moi.x1 && r.x1 > moi.x0))
      .map((r) => (axe === 'x' ? Math.max(r.x0 - moi.x1, moi.x0 - r.x1) : Math.max(r.y0 - moi.y1, moi.y0 - r.y1)))
      .filter((v) => v > 0.01 && v < 1);
    return e.length > 0 ? Math.min(...e) : sinon;
  };
  const [ex, ey] = [ecart('x', ECART_COTE), ecart('y', ECART_DESSUS)];
  const cote = [{ ...p, x: p.x + p.w + ex }, { ...p, x: p.x - p.w - ex }];
  const aplomb = [{ ...p, y: p.y + p.h + ey }, { ...p, y: p.y - p.h - ey }];
  const couchee = p.w >= 0.6 && p.h < 0.45 && p.d > 0.1;
  const essais = couchee ? [...aplomb, ...cote] : [...cote, ...aplomb];
  const mieux = essais.find((q) => q.y > 0.25 && tientLa(face, q, obstacles));
  if (mieux) return mieux;
  const q = placeLaPlusProche(face, p, p, obstacles);
  return q && { ...p, ...q };
}
