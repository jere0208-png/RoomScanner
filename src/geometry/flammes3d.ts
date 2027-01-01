/**
 * UN FEU DERRIÈRE SA VITRE : deux rideaux de flammes et leurs braises, d'une seule matière
 * lumineuse, du jaune du cœur au roux des pointes. Un foyer noir et vide ne disait pas une cheminée.
 */
import type { Atelier } from './modeles3d';
import type { V3 } from './formes3d';

export const FEU = '#FFB45E';

/** `l`, `h` : la largeur et la hauteur du feu ; le plan du fond est `z`, le feu avance de trois millimètres. */
export function feu(a: Atelier, xc: number, y: number, z: number, l: number, h: number) {
  const face: V3 = [0, 0, -1];
  // [place, hauteur, demi-largeur, penche, clarté, plan]
  const langues: [number, number, number, number, number, number][] = [
    [-0.3, 0.6, 0.15, 0.05, 0.4, 0], [0.02, 1, 0.2, -0.05, 0.5, 0], [0.31, 0.72, 0.15, 0.04, 0.42, 0],
    [-0.14, 0.42, 0.1, -0.03, 1, 1], [0.05, 0.6, 0.12, 0.04, 1.15, 1],
  ];
  const n = 6;
  for (const [p, hh, w, penche, clair, plan] of langues) {
    const zz = z - 0.0015 * (plan + 1);
    const cote = (s: number) => Array.from({ length: n + 1 }, (_, k): V3 => {
      const t = k / n;
      // Une goutte ronde : elle s'ouvre au quart, se referme lentement, et sa pointe ondule.
      const e = w * (k === n ? 0 : Math.cos(Math.max(0, t - 0.25) * 2.09) ** 1.15 * (0.8 + 0.2 * Math.min(1, t * 4)));
      return [xc + l * (p + penche * Math.sin(t * 5) * 1.2 + penche * t * t * 1.6 + s * e), y + h * hh * t, zz];
    });
    const [g, d] = [cote(-1), cote(1)];
    for (let k = 0; k < n; k++) {
      const jour = (t: number) => clair * (1 - 0.62 * t);
      a.bande([g[k], d[k]], [g[k + 1], d[k + 1]], [face, face], [face, face], 'lumiere', FEU, false, [jour(k / n), jour((k + 1) / n)]);
    }
  }
  // Le lit de braises.
  a.dansLOmbre(0.2, () => a.boite(xc - l * 0.5, xc + l * 0.5, y - h * 0.05, y + h * 0.03, z - 0.006, z, 'lumiere', FEU, { sans: ['arriere', 'bas', 'gauche', 'droite'] }));
}
