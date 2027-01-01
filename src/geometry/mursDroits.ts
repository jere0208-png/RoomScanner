/** « MURS DROITS » : le plan remis d'équerre, et s'il y a de quoi le remettre. */
import { straightenWalls, weldCorners, type WallSeg } from './floorplan';

const ecart = (v: WallSeg, w: WallSeg) =>
  Math.max(Math.hypot(w.a.x - v.a.x, w.a.z - v.a.z), Math.hypot(w.b.x - v.b.x, w.b.z - v.b.z));

/**
 * JUSQU'À CE QUE ÇA TIENNE — revue « Camille » : la soudure des coins qui suit
 * le redressement rebiaisait le plan (1,95° → 2,29°), et il fallait un second
 * appui. On redresse et l'on soude jusqu'à ce que plus rien ne bouge, trois
 * fois au plus.
 */
export function mursDroits(murs: WallSeg[]): WallSeg[] {
  let droits = straightenWalls(murs);
  for (let k = 0; k < 2; k++) {
    const soudes = straightenWalls(weldCorners(droits));
    const avant = droits;
    if (soudes.length !== avant.length || !soudes.some((w, i) => ecart(avant[i], w) > 1e-4)) break;
    droits = soudes;
  }
  return droits;
}

/** Un mur, au moins, bougerait d'un demi-centimètre : le bouton a quelque chose à faire. */
export function aRedresser(murs: WallSeg[]): boolean {
  if (murs.length === 0) return false;
  const avant = new Map(murs.map((w) => [w.id, w]));
  return mursDroits(murs).some((w) => {
    const v = avant.get(w.id);
    return !v || ecart(v, w) > 0.005;
  });
}
