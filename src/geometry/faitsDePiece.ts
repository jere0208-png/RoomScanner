/**
 * CE QU'IL Y A DANS LA PIÈCE, LU MUR PAR MUR — les faits, avant toute décision.
 *
 * Demande du patron (31/12/2026) : le placement électrique « doit être
 * intelligent […] en comprenant la pièce ». Comprendre, c'est savoir de quel
 * côté est la tête du lit, sur quel mur est la télévision, où l'on s'assoit et
 * par où l'on entre. RoomPlan ne dit que « storage » ou « table » : l'usage se
 * lit au modèle quand on l'a, sinon à la taille et à la pièce.
 *
 * Rien ici ne parle de prises ni de lampes : l'éclairage peut lire les mêmes
 * faits.
 */
import type { Pt, WallSeg } from './floorplan';
import { perpOf, segLength } from './floorplan';
import type { RoomUse } from './nfc15100';
import type { Battant } from './passage';

export interface MeublePose {
  width: number;
  depth: number;
  height: number;
  transform: number[];
  category?: string;
  modele?: string;
}

/** Un mur vu de la pièce : `u` le long du segment, `n` vers l'intérieur. */
export interface MurLu {
  wall: WallSeg;
  len: number;
  side: 1 | -1;
  u: Pt;
  n: Pt;
}

export function lireLeMur(wall: WallSeg, interieur: Pt): MurLu {
  const len = segLength(wall) || 1e-6;
  const u = { x: (wall.b.x - wall.a.x) / len, z: (wall.b.z - wall.a.z) / len };
  const p = perpOf(u);
  const mid = { x: (wall.a.x + wall.b.x) / 2, z: (wall.a.z + wall.b.z) / 2 };
  const side: 1 | -1 = (interieur.x - mid.x) * p.x + (interieur.z - mid.z) * p.z >= 0 ? 1 : -1;
  return { wall, len, side, u, n: { x: p.x * side, z: p.z * side } };
}

/** L'abscisse d'un point le long du mur, et sa distance au mur, vers la pièce. */
export const surLeMur = (m: MurLu, p: Pt): { t: number; d: number } => ({
  t: (p.x - m.wall.a.x) * m.u.x + (p.z - m.wall.a.z) * m.u.z,
  d: (p.x - m.wall.a.x) * m.n.x + (p.z - m.wall.a.z) * m.n.z,
});

/** Le point du sol à l'abscisse `t`, à `d` mètres du mur. */
export const devantLeMur = (m: MurLu, t: number, d = 0): Pt => ({
  x: m.wall.a.x + m.u.x * t + m.n.x * d,
  z: m.wall.a.z + m.u.z * t + m.n.z * d,
});

export const centreDe = (o: { transform: number[] }): Pt => ({ x: o.transform[12], z: o.transform[14] });
export const dessusDe = (o: MeublePose, sol: number): number => o.transform[13] + o.height / 2 - sol;

/** L'emprise d'un meuble le long d'un mur : ses abscisses, le jour qui l'en sépare, sa profondeur. */
export function empriseAuMur(o: { width: number; depth: number; transform: number[] }, m: MurLu) {
  const yaw = Math.atan2(o.transform[2], o.transform[0]);
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const le = (v: Pt) => Math.abs(cos * v.x + sin * v.z) * (o.width / 2) + Math.abs(-sin * v.x + cos * v.z) * (o.depth / 2);
  const demiU = le(m.u);
  const demiN = le(m.n);
  const { t, d } = surLeMur(m, centreDe(o));
  return { t, t0: t - demiU, t1: t + demiU, jour: d - demiN, prof: 2 * demiN };
}

/** Le meuble touche ce mur (à un doigt près : un relevé n'est jamais plaqué) et le longe vraiment. */
export function contreLeMur(o: MeublePose, m: MurLu, jeu = 0.35): boolean {
  const e = empriseAuMur(o, m);
  return e.jour <= jeu && e.jour > -0.4 && e.t > -0.05 && e.t < m.len + 0.05;
}

export type RoleDeMeuble = 'lit' | 'tv' | 'meubleTv' | 'canape' | 'bureau' | 'table' | 'chevet' | 'vasque' | 'autre';

/**
 * À QUOI SERT CE MEUBLE. Le modèle choisi au catalogue ne se discute pas ; sans
 * lui, une « table » de chambre ou de bureau est un bureau, une table de moins
 * de 55 cm une table basse, et un meuble bas et long de séjour porte la télé.
 */
export function roleDuMeuble(o: MeublePose, use: RoomUse, sol: number): RoleDeMeuble {
  const cat = o.category ?? '';
  const mod = o.modele ?? '';
  if (cat === 'bed') return 'lit';
  if (cat === 'television') return 'tv';
  if (cat === 'sofa') return 'canape';
  if (/^meubleTv/.test(mod)) return 'meubleTv';
  if (/^chevet/.test(mod)) return 'chevet';
  if (/^(lavabo|meubleVasque|doubleVasque)/.test(mod)) return 'vasque';
  const haut = dessusDe(o, sol);
  if (cat === 'sink') return use === 'sdb' ? 'vasque' : 'autre';
  if (cat === 'table') {
    if (/^(tableBasse|boutCanape|console|coiffeuse|tableHaute)/.test(mod) || haut < 0.55) return 'autre';
    if (/bureau/i.test(mod)) return 'bureau';
    return !mod && (use === 'bureau' || use === 'chambre') ? 'bureau' : 'table';
  }
  if (cat === 'storage' && !mod) {
    const large = Math.max(o.width, o.depth);
    const etroit = Math.min(o.width, o.depth);
    if (use === 'chambre' && large <= 0.62 && haut <= 0.72) return 'chevet';
    if (use === 'sejour' && haut <= 0.65 && large >= 1 && etroit <= 0.55) return 'meubleTv';
  }
  return 'autre';
}

export interface LitAuMur {
  o: MeublePose;
  mur: MurLu;
  /** Ses deux bords le long du mur de tête. */
  t0: number;
  t1: number;
  /** Assez large pour deux dormeurs. */
  double: boolean;
}

/**
 * LE MUR DE LA TÊTE : celui que touche un des petits côtés du lit. Un lit dans
 * un angle touche deux murs ; c'est sa longueur qui dit lequel est à sa tête.
 * Au scan, la boîte s'arrête au matelas : tête de lit et coussins laissent
 * quarante centimètres et plus.
 */
export function litContreSonMur(o: MeublePose, murs: MurLu[]): LitAuMur | null {
  const large = Math.min(o.width, o.depth);
  const long = Math.max(o.width, o.depth);
  const bons = murs
    .filter((m) => contreLeMur(o, m, 0.6))
    .map((m) => ({ m, e: empriseAuMur(o, m) }))
    .filter(({ e }) => long - large < 0.25 || Math.abs(e.prof - long) < 0.25)
    .sort((a, b) => a.e.jour - b.e.jour);
  const bon = bons[0];
  return bon ? { o, mur: bon.m, t0: bon.e.t0, t1: bon.e.t1, double: large >= 1.3 } : null;
}

/** Le mur qu'on a en face quand on est dos au point `p`, tourné selon `n` — et l'abscisse visée. */
export function murEnFace(p: Pt, n: Pt, murs: MurLu[]): { m: MurLu; t: number; d: number } | null {
  let out: { m: MurLu; t: number; d: number } | null = null;
  for (const m of murs) {
    const face = n.x * m.n.x + n.z * m.n.z;
    if (face > -0.7) continue;
    const { d } = surLeMur(m, p);
    const pas = d / -face;
    if (pas < 0.8) continue;
    const { t } = surLeMur(m, { x: p.x + n.x * pas, z: p.z + n.z * pas });
    if (t < 0 || t > m.len) continue;
    if (!out || pas < out.d) out = { m, t, d: pas };
  }
  return out;
}

/** Caché par le vantail quand la porte est ouverte : on ne s'y branche pas, on n'y allume pas. */
export function derriereUnePorte(battants: Battant[], p: Pt): boolean {
  return battants.some((b) => {
    const dx = b.ouvert.x - b.pivot.x;
    const dz = b.ouvert.z - b.pivot.z;
    const l2 = dx * dx + dz * dz || 1;
    const t = ((p.x - b.pivot.x) * dx + (p.z - b.pivot.z) * dz) / l2;
    if (t < 0 || t > 1.02) return false;
    // Du côté opposé au passage : entre le vantail ouvert et le mur.
    const cote = (q: Pt) => dx * (q.z - b.pivot.z) - dz * (q.x - b.pivot.x);
    const ecart = Math.abs(cote(p)) / Math.sqrt(l2);
    return ecart < 0.3 && (ecart < 0.04 || Math.sign(cote(p)) !== Math.sign(cote(b.ferme)));
  });
}
