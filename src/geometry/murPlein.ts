/**
 * LE MUR PLEIN, À LA HAUTEUR OÙ L'ON PERCE — choix votés (02/01/2027).
 *
 * Une fenêtre barrait tout son mur, du sol au plafond : impossible de poser une
 * prise dans l'allège, où l'électricien en met tous les jours. Et le côté où une
 * porte à galandage se range passait pour du mur plein, alors qu'il est creux.
 *
 * Une seule règle pour la pose, le glissé, « Répéter », la copie, « Normes auto »
 * et le contrôle : la plaque ENTIÈRE dans le mur plein.
 */
import type { Masonry } from './electrical';
import { niveauDe, pointOnSeg, segLength, solDesMurs, type WallSeg } from './floorplan';
import { caissonsDuMur, ficheDe, modeleDe } from './modelesOuvertures';

/** Un endroit du mur où l'on ne perce pas : en mètres le long de la face, et depuis le sol. */
export interface Creux {
  id: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Le côté où une porte à galandage se range. */
  caisson?: true;
}

/** Le bas du vide d'une ouverture ; 0 sous une porte ou une porte-fenêtre : on passe là, il n'y a pas d'allège. */
export const basDuVide = (o: WallSeg, sol: number): number =>
  o.type !== 'window' || ficheDe(modeleDe(o, sol)).famille === 'baies' ? 0 : Math.max(0, o.yCenter - o.height / 2 - sol);

/** Les vides de ce mur : ses ouvertures, leur coffre de volet, et les caissons. `trait` : la face, ou l'axe du mur. */
export function creuxDuMur(
  wall: WallSeg,
  trait: { A: { x: number; z: number }; ux: number; uz: number; len: number },
  walls: readonly WallSeg[],
  openings: readonly WallSeg[],
): Creux[] {
  const L = segLength(wall);
  if (L < 1e-6) return [];
  const siens = walls.filter((w) => niveauDe(w) === niveauDe(wall));
  const sol = solDesMurs(siens.length > 0 ? siens : [wall]);
  const t = (p: { x: number; z: number }) => (p.x - trait.A.x) * trait.ux + (p.z - trait.A.z) * trait.uz;
  const baies = openings.flatMap((o): Creux[] => {
    const l = segLength(o);
    if (o.type === 'wall' || l < 1e-6 || niveauDe(o) !== niveauDe(wall)) return [];
    // La baie de CE mur, comme `wallRuns` la lit : à portée de sa ligne, et parallèle.
    if (pointOnSeg({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }, wall.a, wall.b).dist > 0.6) return [];
    if (Math.abs(((o.b.x - o.a.x) * trait.ux + (o.b.z - o.a.z) * trait.uz) / l) < 0.9) return [];
    const [x0, x1] = [Math.max(0, Math.min(t(o.a), t(o.b))), Math.min(trait.len, Math.max(t(o.a), t(o.b)))];
    if (x1 - x0 < 1e-3) return [];
    return [{ id: o.id, x0, x1, y0: basDuVide(o, sol), y1: o.yCenter + o.height / 2 - sol + (o.coffre ?? 0) }];
  });
  const caissons = caissonsDuMur(trait, wall, sol, siens, openings).map((q): Creux => ({ id: q.id, x0: q.de, x1: q.a, y0: 0, y1: q.y1, caisson: true }));
  return [...baies, ...caissons];
}

/** Ce que touche une plaque posée de `bas` à `haut`. */
const aHauteur = (creux: readonly Creux[], bas: number, haut: number): Creux[] => creux.filter((c) => c.y0 < haut - 1e-6 && c.y1 > bas + 1e-6);

/** Les morceaux de mur plein à cette hauteur ; vide, il n'y en a pas un. */
export function pleinsA(creux: readonly Creux[], len: number, bas: number, haut: number): Masonry[] {
  let libres: Masonry[] = [{ x0: 0, x1: len }];
  for (const c of aHauteur(creux, bas, haut)) {
    libres = libres.flatMap((p) =>
      c.x1 <= p.x0 || c.x0 >= p.x1 ? [p] : [{ x0: p.x0, x1: Math.min(p.x1, c.x0) }, { x0: Math.max(p.x0, c.x1), x1: p.x1 }].filter((q) => q.x1 - q.x0 > 0.01),
    );
  }
  return libres;
}

/** Ce qu'une plaque centrée en `x`, `y`, large de `w` et haute de `h`, entame. */
export const entames = (creux: readonly Creux[], x: number, y: number, w: number, h: number): Creux[] =>
  aHauteur(creux, y - h / 2, y + h / 2).filter((c) => c.x0 < x + w / 2 - 1e-6 && c.x1 > x - w / 2 + 1e-6);

/** Le même mur, en abscisse depuis `a` : celle que portent les appareils (`along`). */
export const creuxDepuisA = (w: WallSeg, walls: readonly WallSeg[], openings: readonly WallSeg[]): Creux[] => {
  const len = segLength(w) || 1;
  return creuxDuMur(w, { A: w.a, ux: (w.b.x - w.a.x) / len, uz: (w.b.z - w.a.z) / len, len }, walls, openings);
};
