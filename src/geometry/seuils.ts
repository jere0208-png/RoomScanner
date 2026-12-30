/**
 * LE SOL SOUS UNE PORTE, ET SA BARRE DE SEUIL.
 *
 * Entre deux pièces, le pas de la porte était une dalle beige de deux
 * centimètres, comme un seuil de pierre à chaque porte intérieure ; un passage
 * sans porte montrait la coupe franche des deux sols. Chez soi, le sol de
 * chaque pièce file jusqu'au milieu du mur, et là où deux sols se rencontrent,
 * une barre de métal couvre le joint. Même sol, même sens de pose : rien.
 *
 * Pour la carte graphique seulement, comme les plinthes : le canevas garde son
 * seuil, qui y dit « ici, une porte ».
 */
import { pointInPolygon } from './appearance';
import type { Pt } from './floorplan';
import type { Face3D, P3 } from './scene3d';

export interface SolDePiece {
  roomId: string;
  contour: Pt[];
  teinte: string;
  matiere?: 'parquet' | 'carrelage';
  sens: 'x' | 'z';
}

/** Une barre de quatre centimètres, à peine bombée. */
const DEMI_BARRE = 0.02;
const BOMBE = 0.005;
/** Un souffle au-dessus du sol des pièces, qui va parfois jusqu'à l'axe du mur : les deux ne se disputent pas le pixel. */
const SOUFFLE = 0.0008;

/**
 * Le pas d'une baie entre deux pièces, `null` si l'un des côtés n'en est pas
 * une : la porte d'entrée et la porte-fenêtre gardent leur seuil.
 *
 * `baie` : ses quatre coins sur les deux nus du mur, `a1`→`b1` d'un côté,
 * `a2`→`b2` de l'autre.
 */
export function pasDePorte(baie: { a1: Pt; b1: Pt; b2: Pt; a2: Pt }, sols: SolDePiece[], barre: string): Face3D[] | null {
  const { a1, b1, b2, a2 } = baie;
  const mi = (p: Pt, q: Pt): Pt => ({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 });
  const [m1, m2] = [mi(a1, b1), mi(a2, b2)];
  const ep = Math.hypot(m1.x - m2.x, m1.z - m2.z);
  if (ep < 1e-3) return null;
  const n = { x: (m1.x - m2.x) / ep, z: (m1.z - m2.z) / ep };
  const du = (m: Pt, s: number) => sols.find((p) => pointInPolygon({ x: m.x + n.x * s, z: m.z + n.z * s }, p.contour));
  const [un, deux] = [du(m1, 0.08), du(m2, -0.08)];
  if (!un || !deux) return null;
  const [ma, mb] = [mi(a1, a2), mi(b1, b2)];
  const plat = (p: Pt, y: number): P3 => ({ x: p.x, y, z: p.z });
  const sol = (pts: Pt[], s: SolDePiece): Face3D => ({
    pts: pts.map((p) => plat(p, SOUFFLE)),
    fill: s.teinte,
    stroke: null,
    isFloor: true,
    matiere: s.matiere,
    sensLattes: s.sens,
    roomId: s.roomId,
  });
  const faces = [sol([a1, b1, mb, ma], un), sol([ma, mb, b2, a2], deux)];
  const pareils = un.teinte === deux.teinte && un.matiere === deux.matiere && (un.matiere !== 'parquet' || un.sens === deux.sens);
  if (pareils) return faces;
  for (const s of [1, -1] as const) {
    const bord = (p: Pt) => ({ x: p.x + n.x * s * DEMI_BARRE, z: p.z + n.z * s * DEMI_BARRE });
    const pente = Math.hypot(BOMBE, DEMI_BARRE);
    faces.push({
      pts: [plat(ma, BOMBE), plat(mb, BOMBE), plat(bord(mb), SOUFFLE), plat(bord(ma), SOUFFLE)],
      fill: barre,
      stroke: null,
      normal: { x: (n.x * s * BOMBE) / pente, y: DEMI_BARRE / pente, z: (n.z * s * BOMBE) / pente },
      // Comme une plinthe : aucune arête à elle.
      plinthe: true,
      roomId: s > 0 ? un.roomId : deux.roomId,
    });
  }
  return faces;
}
