/**
 * LE LINGE QUI TOMBE — vêtements sur un cintre, abat-jour, couvre-lit : des étoffes, jamais des plaques.
 */
import type { Atelier, Matiere } from './modeles3d';
import type { V3 } from './formes3d';
import { TEINTES, tonDe } from './teintes';

/** Les teintes d'une penderie : trois étoffes qui servent déjà dans la chambre, et leurs tons. */
export const PENDERIE = [TEINTES.ecru, tonDe(TEINTES.ardoiseBleue, 0.62), TEINTES.terreCuite, TEINTES.ardoiseBleue, tonDe(TEINTES.ecru, 0.78), tonDe(TEINTES.ardoiseBleue, 1.2), tonDe(TEINTES.ecru, 0.6), tonDe(TEINTES.terreCuite, 0.72)];

/**
 * UN VÊTEMENT SUR SON CINTRE, vu par la tranche : les épaules tombent, la manche épaissit le
 * haut, l'ourlet flotte en plis. `y` : la tringle ; le vêtement va de `z0` à `z1`.
 */
export function vetement(a: Atelier, x: number, y: number, z0: number, z1: number, long: number, couleur: string, hasard: () => number) {
  const [zc, l] = [(z0 + z1) / 2, (z1 - z0) / 2];
  const n = 8;
  const p = hasard() * 6;
  const epaule = y - 0.055;
  // [hauteur, demi-largeur, demi-épaisseur, plis, jour]
  const rangs: [number, number, number, number, number][] = [[epaule, 0.18, 0.008, 0, 0.9], [epaule - 0.045, 0.82, 0.02, 0, 1], [epaule - 0.16, 1, 0.032, 0.1, 1], [epaule - Math.max(0.24, long * 0.55), 0.86, 0.026, 0.25, 0.92], [epaule - long, 0.93, 0.03, 0.5, 0.8]];
  const contours = rangs.map(([yy, w, e, plis]) => Array.from({ length: n }, (_, k): { p: V3; n: V3 } => {
    const t = ((k + 0.5) / n) * Math.PI * 2;
    const onde = 1 + plis * Math.sin(t * 3 + p);
    const [c, s] = [Math.cos(t), Math.sin(t)];
    return { p: [x + c * e * onde, yy, zc + s * l * w], n: [c, 0.15, s * 0.45] };
  }));
  for (let k = 0; k + 1 < contours.length; k++) a.bande(contours[k].map((q) => q.p), contours[k + 1].map((q) => q.p), contours[k].map((q) => q.n), contours[k + 1].map((q) => q.n), 'tissu', couleur, true, [rangs[k][4], rangs[k + 1][4]]);
  a.tube([x, epaule - 0.005, zc], [x, y + 0.012, zc], 0.0028, 0.0028, 'inox', TEINTES.inox, { seg: 3, bouts: 'aucun' });
}

/**
 * UN ABAT-JOUR : une étoffe que le jour traverse (`voile`), plus claire au ventre qu'aux bords,
 * bordée de deux galons. Gris et mat comme un seau, on ne savait pas qu'il éclairait.
 */
export function abatJour(a: Atelier, r0: number, r1: number, y0: number, y1: number, couleur: string, seg = 24, cz = 0) {
  const h = y1 - y0;
  const r = (t: number) => r0 + (r1 - r0) * t;
  const g = Math.min(0.008, h * 0.05) / h;
  const rang = (t: number, e: number, s: number, jour: number) => Array.from({ length: seg + 1 }, (_, k): [number, number, number, number, number] => {
    const [c, q] = [Math.cos((k / seg) * Math.PI * 2), Math.sin((k / seg) * Math.PI * 2)];
    return [c * (r(t) - e), cz + q * (r(t) - e), c * s, q * s, jour];
  });
  const faire = (t0: number, t1: number, e: number, s: number, j0: number, j1: number) => a.nappe(rang(t0, e, s, j0), y0 + h * t0, y0 + h * t1, 'voile', couleur, rang(t1, e, s, j1));
  faire(0, g, 0, 1, 0.74, 0.74);
  faire(g, 0.42, 0, 1, 1.02, 1.22);
  faire(0.42, 1 - g, 0, 1, 1.22, 0.98);
  faire(1 - g, 1, 0, 1, 0.74, 0.74);
  faire(0.25, 1, 0.002, -1, 1.3, 1.02);
}

/**
 * LE COUVRE-LIT D'UN LIT DE JOUR : il couvre le matelas de bout en bout, retombe devant en
 * plis souples, et ses piqûres courent d'un bord à l'autre. Le matelas se devine dessous.
 */
export function couvreLit(a: Atelier, x0: number, x1: number, yBas: number, yHaut: number, zAv: number, zAr: number, couleur: string, mat: Matiere = 'tissu') {
  const n = Math.max(8, Math.round((x1 - x0) / 0.16));
  const R = Math.min(0.045, (yHaut - yBas) * 0.4);
  const ligne: [number, number, number][] = [[yBas, zAv, 1], [yHaut - R * 2, zAv + 0.002, 0.6], [yHaut - R, zAv + 0.006, 0.2], [yHaut - R * 0.3, zAv + R * 0.35, 0], [yHaut, zAv + R * 1.2, 0], [yHaut + 0.006, (zAv + zAr) / 2, 0], [yHaut - 0.004, zAr, 0]];
  a.drap(n, ligne.length - 1, (i, j) => {
    const [y, z, flanc] = ligne[j];
    const pli = Math.sin(i * 2.1 + 0.6);
    return [x0 + ((x1 - x0) * i) / n, y + (j === 0 ? 0.008 * pli : flanc ? 0 : (i % 2 ? 0.003 : -0.003)), z + flanc * 0.007 * (1 + pli)];
  }, mat, couleur, (i, j) => (ligne[j][2] ? 0.9 + 0.1 * Math.sin(i * 2.1 + 0.6) * ligne[j][2] : i % 2 ? 1 : 0.93));
}
