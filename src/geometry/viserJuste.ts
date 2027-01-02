/**
 * CE QUI EST DESSINÉ SE TOUCHE — du doigt à ce qu'on voit, en points d'écran.
 *
 * L'écart à une menuiserie se comptait depuis son trait relevé, qui longe la
 * face intérieure du mur. De près, la moitié extérieure d'une fenêtre était à
 * plus de treize points de ce trait, et ne répondait plus. Il se compte donc
 * depuis le DESSIN : nul dessus, et sa distance au bord à côté.
 */
type P = { x: number; y: number };

/** La moitié des quarante-quatre points qu'Apple demande à une cible. */
export const DEMI_DOIGT = 22;

/**
 * Jusqu'où, autour de son bord, un dessin répond encore : ce qu'il lui manque
 * pour faire quarante-quatre points. Huit au moins, le tremblement du doigt.
 */
export const porteeAutour = (demiCorps: number) => Math.max(8, DEMI_DOIGT - demiCorps);

/** La distance à une ligne brisée. */
export function ecartAuTrait(p: P, pts: readonly P[]): number {
  let min = pts.length === 1 ? Math.hypot(pts[0].x - p.x, pts[0].y - p.y) : Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
    min = Math.min(min, Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y));
  }
  return min;
}

/** La distance à une surface faite de contours en pair-impair (le poché et ses trous) ; nulle dedans. */
export function ecartALaSurface(p: P, contours: readonly (readonly P[])[]): number {
  let dedans = false;
  let min = Infinity;
  for (const l of contours) {
    if (l.length < 3) continue;
    for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
      const [a, b] = [l[j], l[i]];
      if (a.y > p.y !== b.y > p.y && p.x < ((a.x - b.x) * (p.y - b.y)) / (a.y - b.y) + b.x) dedans = !dedans;
    }
    min = Math.min(min, ecartAuTrait(p, [...l, l[0]]));
  }
  return dedans ? 0 : min;
}

/** Le vantail et son arc, en ligne brisée : un quart de cercle, du bout ouvert au bout fermé. */
export function traitDuVantail(f: { pivot: P; bout: P; autre: P; r: number }): P[] {
  const pts: P[] = [f.pivot];
  for (let i = 0; i <= 8; i++) {
    const d = { x: f.bout.x + ((f.autre.x - f.bout.x) * i) / 8 - f.pivot.x, y: f.bout.y + ((f.autre.y - f.bout.y) * i) / 8 - f.pivot.y };
    const l = Math.hypot(d.x, d.y) || 1;
    pts.push({ x: f.pivot.x + (d.x / l) * f.r, y: f.pivot.y + (d.y / l) * f.r });
  }
  return pts;
}
