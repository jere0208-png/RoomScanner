/**
 * LÀ OÙ L'ON MARCHE, d'une porte à l'autre. Rien n'y pend à hauteur de coiffure :
 * une suspension y gêne même quand on passe dessous.
 */
import type { Pt } from './floorplan';

/** Une lampe plus haute que cela (m) ne se remarque plus en marchant. */
export const HAUT_DU_PASSAGE = 2.3;
/** La demi-largeur d'une personne qui marche (m). */
const DEMI_PASSAGE = 0.35;

/** D'un seuil à l'autre, tout droit. */
export function passagesEntre(ouvertures: readonly { a: Pt; b: Pt; type: string }[]): [Pt, Pt][] {
  const seuils = ouvertures.filter((o) => o.type === 'door' || o.type === 'opening').map((o) => ({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }));
  return seuils.flatMap((a, i) => seuils.slice(i + 1).map((b): [Pt, Pt] => [a, b]));
}

export const surUnPassage = (passages: readonly [Pt, Pt][], p: Pt, rayon: number): boolean => passages.some(([a, b]) => {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz) < DEMI_PASSAGE + rayon;
});
