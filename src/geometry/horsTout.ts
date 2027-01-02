/**
 * LA LARGEUR ET LA PROFONDEUR DU LOGEMENT, de nu extérieur à nu extérieur.
 *
 * Mesurées dans la trame du bâti, pas dans celle de l'écran : un plan tourné
 * garde ses vraies longueurs. Tracées dehors, au-delà des cotes de façade, du
 * côté du bas de l'écran pour l'une, de la gauche pour l'autre. Un balcon de ce
 * côté ne compte pas dans la longueur, mais la ligne passe au large de lui :
 * tracée au ras de la façade, elle le traversait et rayait son nom.
 */
import type { Pt } from './floorplan';

export interface CoteTotale {
  cle: 'largeur' | 'profondeur';
  /** Mètres. */
  longueur: number;
  /** Les deux bouts de la ligne, à l'écran. */
  a: { x: number; y: number };
  b: { x: number; y: number };
}

/** Du nu de la façade à la ligne, en points d'écran : au-delà des cotes des murs (9 points, puis leur texte). */
export const RECUL_TOTAL = 25;

export function horsToutDuPlan(
  contours: readonly (readonly Pt[])[],
  trame: number,
  toPx: (p: Pt) => { x: number; y: number },
  /** Ce qui dépasse des façades : les bouts des garde-corps. */
  saillies: readonly Pt[] = [],
): CoteTotale[] {
  const co = Math.cos(trame);
  const si = Math.sin(trame);
  let u0 = Infinity;
  let u1 = -Infinity;
  let v0 = Infinity;
  let v1 = -Infinity;
  for (const c of contours) {
    for (const p of c) {
      const u = p.x * co + p.z * si;
      const v = -p.x * si + p.z * co;
      u0 = Math.min(u0, u);
      u1 = Math.max(u1, u);
      v0 = Math.min(v0, v);
      v1 = Math.max(v1, v);
    }
  }
  if (!(u1 - u0 > 0.5) || !(v1 - v0 > 0.5)) return [];
  const px = (u: number, v: number) => toPx({ x: u * co - v * si, z: u * si + v * co });
  const c00 = px(u0, v0);
  const c10 = px(u1, v0);
  const c11 = px(u1, v1);
  const c01 = px(u0, v1);
  const centre = { x: (c00.x + c11.x) / 2, y: (c00.y + c11.y) / 2 };
  const cotes = [
    { a: c00, b: c10, longueur: u1 - u0 },
    { a: c10, b: c11, longueur: v1 - v0 },
    { a: c01, b: c11, longueur: u1 - u0 },
    { a: c00, b: c01, longueur: v1 - v0 },
  ].map((s) => {
    const m = { x: (s.a.x + s.b.x) / 2 - centre.x, y: (s.a.y + s.b.y) / 2 - centre.y };
    const l = Math.hypot(m.x, m.y) || 1;
    return { ...s, dehors: { x: m.x / l, y: m.y / l } };
  });
  // Le côté le plus bas de l'écran, puis, des deux qui lui font angle, le plus à gauche.
  const bas = cotes.reduce((m, s) => (s.dehors.y > m.dehors.y ? s : m));
  const gauche = cotes
    .filter((s) => Math.abs(s.dehors.x * bas.dehors.x + s.dehors.y * bas.dehors.y) < 0.5)
    .reduce((m, s) => (s.dehors.x < m.dehors.x ? s : m));
  const dehors = saillies.map(toPx);
  const poser = (s: (typeof cotes)[number], cle: CoteTotale['cle']): CoteTotale => {
    const depasse = dehors.map((p) => (p.x - s.a.x) * s.dehors.x + (p.y - s.a.y) * s.dehors.y);
    const recul = RECUL_TOTAL + Math.max(0, ...depasse);
    return {
      cle,
      longueur: s.longueur,
      a: { x: s.a.x + s.dehors.x * recul, y: s.a.y + s.dehors.y * recul },
      b: { x: s.b.x + s.dehors.x * recul, y: s.b.y + s.dehors.y * recul },
    };
  };
  return [poser(bas, 'largeur'), poser(gauche, 'profondeur')];
}
