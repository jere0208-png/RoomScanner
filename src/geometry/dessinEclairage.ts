/**
 * LA LUMIÈRE SUR LE PLAN — la tache que chaque point dessine au sol, pour la
 * carte d'une proposition. Un spot fait un rond net, un abat-jour un halo, une
 * applique une lueur contre son mur. Géométrie pure : l'écran et le banc
 * d'images dessinent la même chose.
 */
import type { Pt } from './floorplan';
import { modeleDe } from './luminaires';
import type { PointPropose } from './propositionsLumiere';

/** Le plus grand halo dessiné (m) : au-delà, la carte ne serait qu'une nappe jaune. */
const HALO_MAX = 1.5;

export function faisceauAuSol(p: PointPropose, hauteur: number): { rayon: number; trace?: Pt[] } {
  if (p.trace) return { rayon: 0.35, trace: p.ferme ? [...p.trace, p.trace[0]] : p.trace };
  const m = modeleDe(p.luminaire.modele);
  if (p.mur) return { rayon: 0.55 };
  const f = m?.faisceau ?? 60;
  // Au plan utile (0,75 m), là où l'on voit la lumière.
  const h = Math.max(0.5, hauteur - (p.luminaire.descente ?? 0) - 0.75);
  return { rayon: Math.min(HALO_MAX, f >= 150 ? HALO_MAX : h * Math.tan((f * Math.PI) / 360)) };
}
