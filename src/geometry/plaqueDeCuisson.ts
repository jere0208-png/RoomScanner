/**
 * LA PLAQUE SUR LE PLAN DE TRAVAIL — vrai scan du patron : évier,
 * réfrigérateur, deux meubles bas, et pas un « stove » de RoomPlan.
 *
 * L'iPhone regarde le dessus de chaque meuble bas, case par case (voir
 * `RoomScanDessus.swift`) : sa clarté, et si la cuve d'un évier s'y creuse. Une
 * plaque s'y lit à quatre choses ensemble : nettement plus sombre que le plan,
 * d'un seul tenant, un vrai rectangle, aux cotes qui se vendent. Il en manque
 * une : pas de plaque. L'ombre sous un meuble haut est une bande ; un évier
 * sombre est creux ; un ordinateur, un plateau sont trop petits ; un plan de
 * travail noir ne laisse rien distinguer.
 */
import type { PlateauLu } from 'react-native-room-scan';

/** Dans le repère du meuble, du centre : `u` le long, `v` en profondeur, le dos en +. */
export interface Plaque {
  u0: number;
  u1: number;
  v0: number;
  v1: number;
}
export type RaisonDeLaPlaque = 'pasVu' | 'sombre' | 'rien' | 'forme' | 'taille' | 'place';

/** Part des cases vues en dessous de laquelle on ne conclut rien. */
const VU_MIN = 0.45;
/** La clarté (0 à 255) au-dessus de laquelle rien n'est un verre noir. */
const NOIR_MAX = 88;
/** Et ce qu'elle est, au plus, de celle du plan autour. */
const CONTRASTE = 0.6;

export function plaqueDuPlateau(
  p: PlateauLu,
  largeur: number,
  profondeur: number,
  indices: { hotte?: boolean } = {},
): { plaque: Plaque | null; raison?: RaisonDeLaPlaque } {
  const { cols, rows } = p;
  const n = cols * rows;
  if (!(cols > 2 && rows > 2) || p.clarte.length !== n) return { plaque: null, raison: 'pasVu' };
  const creux = (k: number) => (p.creux?.[k] ?? 0) >= 50;
  const vu = (k: number) => p.clarte[k] >= 0 && !creux(k);
  const clartes = p.clarte.filter((_, k) => vu(k)).sort((a, b) => a - b);
  if (clartes.length + p.clarte.filter((_, k) => creux(k)).length < n * VU_MIN || clartes.length < 12) return { plaque: null, raison: 'pasVu' };
  // Le plan de travail, et non la plaque qui peut en prendre plus de la moitié.
  const plan = clartes[Math.min(clartes.length - 1, Math.floor(clartes.length * 0.88))];
  if (plan < 70) return { plaque: null, raison: 'sombre' };
  const seuil = Math.min(NOIR_MAX, plan * CONTRASTE);
  const noir = (k: number) => vu(k) && p.clarte[k] <= seuil;

  const deja = new Uint8Array(n);
  let raison: RaisonDeLaPlaque = 'rien';
  let mieux: { plaque: Plaque; cases: number } | null = null;
  for (let depart = 0; depart < n; depart++) {
    if (deja[depart] || !noir(depart)) continue;
    const pile = [depart];
    deja[depart] = 1;
    let [c0, c1, r0, r1, cases] = [cols, -1, rows, -1, 0];
    while (pile.length) {
      const k = pile.pop()!;
      const [c, r] = [k % cols, Math.floor(k / cols)];
      [c0, c1, r0, r1] = [Math.min(c0, c), Math.max(c1, c), Math.min(r0, r), Math.max(r1, r)];
      cases++;
      for (const [x, y] of [[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]]) {
        const q = y * cols + x;
        if (x < 0 || y < 0 || x >= cols || y >= rows || deja[q] || !noir(q)) continue;
        deja[q] = 1;
        pile.push(q);
      }
    }
    if (cases < 12) continue;
    // Pleine : dans son rectangle, tout ce qu'on a vu est noir, et on en a vu plus de la moitié.
    let [connues, autour, clair] = [0, 0, 0];
    for (let r = r0 - 1; r <= r1 + 1; r++) {
      for (let c = c0 - 1; c <= c1 + 1; c++) {
        if (r < 0 || c < 0 || r >= rows || c >= cols || p.clarte[r * cols + c] < 0) continue;
        if (r >= r0 && r <= r1 && c >= c0 && c <= c1) connues++;
        else {
          autour++;
          if (!noir(r * cols + c)) clair++;
        }
      }
    }
    const boite = (c1 - c0 + 1) * (r1 - r0 + 1);
    const q: Plaque = {
      u0: (c0 / cols - 0.5) * largeur,
      u1: ((c1 + 1) / cols - 0.5) * largeur,
      v0: (r0 / rows - 0.5) * profondeur,
      v1: ((r1 + 1) / rows - 0.5) * profondeur,
    };
    const [l, d] = [q.u1 - q.u0, q.v1 - q.v0];
    if (cases < connues * 0.82 || connues < boite * 0.55) {
      raison = 'forme';
      continue;
    }
    // Soixante, quatre-vingts, et le deux-feux de trente d'une kitchenette, que seul un meuble haut au-dessus confirme.
    const entiere = l >= 0.46 && l <= 0.97;
    const deuxFeux = l >= 0.23 && l <= 0.37 && !!indices.hotte;
    if (!(entiere || deuxFeux) || d < 0.39 || d > 0.59) {
      raison = 'taille';
      continue;
    }
    // Le plan se voit autour : ce n'est pas un meuble au dessus noir, ni une ombre qui file jusqu'au bord.
    if (autour < 6 || clair < autour * 0.7) {
      raison = 'place';
      continue;
    }
    if (!mieux || cases > mieux.cases) mieux = { plaque: q, cases };
  }
  return mieux ? { plaque: mieux.plaque } : { plaque: null, raison };
}
