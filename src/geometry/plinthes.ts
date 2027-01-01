/**
 * LES PLINTHES — relevé du patron (30/12/2026) : « Tu n'as pas pensé à tout :
 * les plinthes, pourtant toujours présentes dans un logement. »
 *
 * Personne ne les pose : elles viennent avec la pièce, au pied de chaque mur,
 * côté pièce seulement. C'est un HABILLAGE DU RENDU, pour la carte graphique
 * (3D et visite) : aucun mur ne bouge, aucune mesure, aucune surface, aucun
 * document ne la connaît.
 *
 * COMMENT ELLE SE TROUVE. On part du nu des murs tel que la scène le dessine
 * (`wallQuads`) : ses deux faces et ses deux bouts. On en retire ce qui est
 * enfoui dans un autre mur, ce qu'une porte, un passage ou une baie au sol
 * ouvre, et ce qu'une baignoire ou un meuble de cuisine cache ; on ne garde
 * que ce qui regarde une pièce. Restent des bandes, qui se rejoignent à
 * l'onglet dans les angles, rentrants, sortants ou biais.
 */
import { pointInPolygon } from './appearance';
import type { Pt, WallQuad, WallSeg } from './floorplan';
import type { Face3D, P3, WallHole } from './scene3d';
import type { ParEtapes } from './parEtapes';

/** Huit centimètres sur douze millimètres : la plinthe courante du neuf (de 7 à 10 cm). */
export const PLINTHE_H = 0.08;
export const PLINTHE_EP = 0.012;
/** Le chant du haut, abattu à 45° : c'est lui qui prend la lumière. Vu de derrière un mur voilé, il disparaît. */
const CHANFREIN = PLINTHE_EP;
/** Ce que le chambranle d'une porte couvre du mur, de chaque côté (voir `porte3d`, dans `modeles3d`). */
export const CHAMBRANLE = 0.055;
/** Plus court, un bout de plinthe est une miette. */
const MIETTE = 0.02;

/** Le bâti tel que la scène le dessine. */
export interface Batis {
  walls: WallSeg[];
  quads: Map<string, WallQuad>;
  holes: Map<string, WallHole[]>;
  /** Les cœurs de jonction, maçonnés eux aussi (voir `jonctionsDeMurs`). */
  jonctions: Pt[][];
  /** L'abscisse du trait d'un mur, reportée d'équerre sur un de ses nus. */
  auNu: (axe: { a: Pt; b: Pt }, A: Pt, B: Pt, t: number) => Pt;
}

export interface EntreesDesPlinthes extends Batis {
  /** Les pièces qui en ont une, leur contour, et sa teinte. */
  pieces: { roomId: string; contour: Pt[]; teinte: string }[];
  /** Ce qui se pose contre le mur jusqu'au sol, et prend la place de la plinthe. */
  encastres: Pt[][];
  /** Une ouverture qu'on traverse sans porte : la plinthe tourne dans son tableau. */
  traversante: (o: WallSeg) => boolean;
  /** Une porte à chambranle : la plinthe s'arrête contre lui. */
  chambranle: (o: WallSeg) => boolean;
}

export type Intervalle = [number, number];
interface Bande {
  p: Pt;
  q: Pt;
  /** Vers la pièce. */
  n: Pt;
  wallId: string;
  roomId: string;
  teinte: string;
}

export const long = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.z - a.z);
export const entre = (p: Pt, q: Pt, t: number): Pt => ({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t });
export const avance = (p: Pt, n: Pt, d: number): Pt => ({ x: p.x + n.x * d, z: p.z + n.z * d });

/** Les parts de `p`→`q` qui tombent dans un contour, quel qu'il soit. */
export function dedans(p: Pt, q: Pt, poly: Pt[]): Intervalle[] {
  const dx = q.x - p.x;
  const dz = q.z - p.z;
  const ts = [0, 1];
  let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const c of poly) {
    x0 = Math.min(x0, c.x);
    x1 = Math.max(x1, c.x);
    z0 = Math.min(z0, c.z);
    z1 = Math.max(z1, c.z);
  }
  if (Math.max(p.x, q.x) < x0 || Math.min(p.x, q.x) > x1 || Math.max(p.z, q.z) < z0 || Math.min(p.z, q.z) > z1) return [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-12) continue;
    const t = ((a.x - p.x) * ez - (a.z - p.z) * ex) / den;
    const u = ((a.x - p.x) * dz - (a.z - p.z) * dx) / den;
    if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t);
  }
  ts.sort((x, y) => x - y);
  const out: Intervalle[] = [];
  for (let i = 1; i < ts.length; i++) {
    if (ts[i] - ts[i - 1] < 1e-9 || !pointInPolygon(entre(p, q, (ts[i] + ts[i - 1]) / 2), poly)) continue;
    const avant = out[out.length - 1];
    if (avant && ts[i - 1] - avant[1] < 1e-9) avant[1] = ts[i];
    else out.push([ts[i - 1], ts[i]]);
  }
  return out;
}

/** Des parts, moins une autre. */
export const sans = (parts: Intervalle[], [a, b]: Intervalle): Intervalle[] =>
  b <= a ? parts : parts.flatMap(([x, y]): Intervalle[] => [[x, Math.min(y, a)], [Math.max(x, b), y]]).filter(([x, y]) => y - x > 1e-9);

/** Le point commun de deux droites, `null` si elles sont parallèles. */
function croisement(a: Pt, da: Pt, b: Pt, db: Pt): Pt | null {
  const den = da.x * db.z - da.z * db.x;
  if (Math.abs(den) < 1e-6) return null;
  const t = ((b.x - a.x) * db.z - (b.z - a.z) * db.x) / den;
  return { x: a.x + da.x * t, z: a.z + da.z * t };
}

/** Une face de maçonnerie, de `p` à `q`, la pièce à sa gauche (voir `outwardOf`), et ce qui en reste à l'air libre. */
export interface Nu {
  wallId: string;
  p: Pt;
  q: Pt;
  /** Vers la pièce. */
  n: Pt;
  L: number;
  libre: Intervalle[];
}

/** Lit une face de mur, sans ce qu'un autre mur en recouvre. */
export function lecteurDesNus(o: Batis): (wallId: string, p: Pt, q: Pt) => Nu | null {
  const corps = o.walls
    .filter((w) => w.type === 'wall')
    .flatMap((w) => {
      const q = o.quads.get(w.id);
      return q ? [{ id: w.id, poly: [q.a1, q.b1, q.b2, q.a2] }] : [];
    });
  corps.push(...o.jonctions.map((poly) => ({ id: '', poly })));
  return (wallId, p, q) => {
    const L = long(p, q);
    if (L < 1e-3) return null;
    const n = { x: -(q.z - p.z) / L, z: (q.x - p.x) / L };
    let libre: Intervalle[] = [[0, 1]];
    for (const c of corps) {
      if (c.id === wallId || libre.length === 0) continue;
      for (const t of dedans(avance(p, n, 0.003), avance(q, n, 0.003), c.poly)) libre = sans(libre, t);
    }
    return { wallId, p, q, n, L, libre };
  };
}

/** La part d'une face que prend une baie, élargie de `marge` mètres de chaque côté. */
export function largeurDeLaBaie(o: Batis, w: WallSeg, A: Pt, B: Pt, h: WallHole, marge = 0): Intervalle {
  const m = marge / (long(w.a, w.b) || 1);
  const l = long(A, B) || 1;
  const [t0, t1] = [h.t0 - m, h.t1 + m].map((t) => long(A, o.auNu(w, A, B, Math.max(0, Math.min(1, t)))) / l);
  return [Math.min(t0, t1), Math.max(t0, t1)];
}

function* bandes(o: EntreesDesPlinthes): ParEtapes<Bande[]> {
  const lire = lecteurDesNus(o);
  const out: Bande[] = [];
  const face = (wallId: string, p: Pt, q: Pt, trous: Intervalle[]) => {
    const nu = lire(wallId, p, q);
    if (!nu) return;
    const { n, L } = nu;
    let libre = nu.libre;
    for (const t of trous) libre = sans(libre, t);
    const devant = (d: number) => [avance(p, n, d), avance(q, n, d)] as const;
    const contreLui = devant(0.03);
    for (const c of o.encastres) for (const t of dedans(contreLui[0], contreLui[1], c)) libre = sans(libre, t);
    // Deux murs confondus, relevés chacun par sa pièce : une seule plinthe.
    for (const b of out) {
      if (libre.length === 0) return;
      if (b.n.x * n.x + b.n.z * n.z < 0.999 || Math.abs((b.p.x - p.x) * n.x + (b.p.z - p.z) * n.z) > 0.006) continue;
      const le = (c: Pt) => ((c.x - p.x) * (q.x - p.x) + (c.z - p.z) * (q.z - p.z)) / (L * L);
      libre = sans(libre, [le(b.p), le(b.q)]);
    }
    const chez = devant(0.05);
    for (const piece of o.pieces) {
      if (libre.length === 0) return;
      for (const [a, b] of dedans(chez[0], chez[1], piece.contour)) {
        for (const [x, y] of libre) {
          const t0 = Math.max(a, x);
          const t1 = Math.min(b, y);
          if ((t1 - t0) * L < MIETTE) continue;
          out.push({ p: entre(p, q, t0), q: entre(p, q, t1), n, wallId, roomId: piece.roomId, teinte: piece.teinte });
        }
        libre = sans(libre, [a, b]);
      }
    }
  };
  for (const w of o.walls) {
    yield;
    const q = o.quads.get(w.id);
    if (w.type !== 'wall' || !q || w.height < PLINTHE_H * 2) continue;
    // Ce qui s'ouvre au pied : une porte, un passage, une baie au sol. Sous une fenêtre, elle passe.
    const auSol = (o.holes.get(w.id) ?? []).filter((h) => h.y0 < PLINTHE_H + 0.02);
    const trous = (A: Pt, B: Pt) => auSol.map((h) => largeurDeLaBaie(o, w, A, B, h, o.chambranle(h.seg) ? CHAMBRANLE : 0));
    face(w.id, q.a1, q.b1, trous(q.a1, q.b1));
    face(w.id, q.b2, q.a2, trous(q.b2, q.a2));
    face(w.id, q.a2, q.a1, []);
    face(w.id, q.b1, q.b2, []);
    // Un passage sans porte : elle tourne dans l'épaisseur, d'une pièce à l'autre.
    for (const h of auSol) {
      if (!o.traversante(h.seg)) continue;
      const bord = (t: number) => [o.auNu(w, q.a1, q.b1, t), o.auNu(w, q.a2, q.b2, t)] as const;
      const seul = (t: number) => auSol.every((k) => k === h || t < k.t0 - 1e-4 || t > k.t1 + 1e-4);
      if (h.t0 > 1e-4 && seul(h.t0)) face(w.id, bord(h.t0)[0], bord(h.t0)[1], []);
      if (h.t1 < 1 - 1e-4 && seul(h.t1)) face(w.id, bord(h.t1)[1], bord(h.t1)[0], []);
    }
  }
  return out;
}

/** Les plinthes, en faces pour la carte graphique : un devant, un chant abattu, et le bout quand il se voit. */
export function* facesDesPlinthes(o: EntreesDesPlinthes): ParEtapes<Face3D[]> {
  if (o.pieces.length === 0) return [];
  const toutes = yield* bandes(o);
  const faces: Face3D[] = [];
  /** Le bout d'une bande : son point au nu, son point devant, et s'il est à l'onglet. */
  const bout = (b: Bande, fin: boolean): { nu: Pt; avant: Pt; onglet: boolean } => {
    const E = fin ? b.q : b.p;
    let voisine: Bande | null = null;
    let pres = MIETTE;
    for (const v of toutes) {
      if (v === b) continue;
      const d = long(fin ? v.p : v.q, E);
      if (d < pres) {
        pres = d;
        voisine = v;
      }
    }
    const droit = { nu: E, avant: avance(E, b.n, PLINTHE_EP), onglet: false };
    if (!voisine) return droit;
    const cos = b.n.x * voisine.n.x + b.n.z * voisine.n.z;
    // Dans le même plan : elles se touchent, rien à couper. Repliées l'une sur l'autre : deux bouts droits.
    if (cos > 0.9999) return { ...droit, onglet: true };
    if (cos < -0.9) return droit;
    const dir = (x: Bande) => ({ x: x.q.x - x.p.x, z: x.q.z - x.p.z });
    const nu = croisement(b.p, dir(b), voisine.p, dir(voisine)) ?? E;
    if (long(nu, E) > 0.05) return droit;
    const k = PLINTHE_EP / (1 + cos);
    return { nu, avant: { x: nu.x + (b.n.x + voisine.n.x) * k, z: nu.z + (b.n.z + voisine.n.z) * k }, onglet: true };
  };
  const en = (p: Pt, y: number): P3 => ({ x: p.x, y, z: p.z });
  for (const b of toutes) {
    yield;
    const A = bout(b, false);
    const B = bout(b, true);
    // Trop courte pour ses deux onglets : ses voisines se rejoignent sans elle.
    const u = { x: (b.q.x - b.p.x) / long(b.p, b.q), z: (b.q.z - b.p.z) / long(b.p, b.q) };
    if ((B.avant.x - A.avant.x) * u.x + (B.avant.z - A.avant.z) * u.z < 1e-3) continue;
    const poser = (pts: P3[], normal: P3) =>
      faces.push({ pts, fill: b.teinte, stroke: null, shade: true, normal, plinthe: true, wallId: b.wallId, roomId: b.roomId, roomSide: { x: b.n.x, y: 0, z: b.n.z } });
    const bas = PLINTHE_H - CHANFREIN;
    poser([en(A.avant, 0), en(B.avant, 0), en(B.avant, bas), en(A.avant, bas)], { x: b.n.x, y: 0, z: b.n.z });
    const r = Math.SQRT1_2;
    poser([en(A.avant, bas), en(B.avant, bas), en(B.nu, PLINTHE_H), en(A.nu, PLINTHE_H)], { x: b.n.x * r, y: r, z: b.n.z * r });
    for (const [c, s] of [[A, -1], [B, 1]] as const) {
      if (c.onglet) continue;
      poser([en(c.nu, 0), en(c.avant, 0), en(c.avant, bas), en(c.nu, PLINTHE_H)], { x: u.x * s, y: 0, z: u.z * s });
    }
  }
  return faces;
}
