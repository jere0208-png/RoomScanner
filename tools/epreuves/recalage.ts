/**
 * LE SUIVI GLISSE D'UN PASSAGE À L'AUTRE : chaque image se recale sur ce que la
 * mémoire tient déjà (`RoomScanRecalage.swift`), refait ici pour le banc.
 *
 * On compare des SURFACES au même endroit, jamais deux plans de loin : un
 * doublage de cinq centimètres n'est pas un glissement. Et l'on ne corrige que
 * dans les directions que l'image montre : un mur nu ne dit rien de sa longueur.
 */
import type { PointVu, V3 } from './camera';

export const RECALAGE = {
  case: 0.05,
  /** Jamais plus que ça, en tout (m). Au-delà, on ne corrige rien. */
  max: 0.07,
  /** Jusqu'où l'on cherche la même surface, le long de sa normale (cases). */
  portee: 2,
  /** Il en faut tant de comparés, et cette part des points de l'image. */
  compares: 120,
  part: 0.35,
  /** Une direction compte si elle porte cette part des surfaces comparées. */
  direction: 0.12,
  /** Ce qui reste d'écart, en médiane, une fois recalé (m) : au-delà, ce n'est pas un glissement. */
  reste: 0.016,
  /** Part du chemin faite à chaque image. */
  pas: 0.5,
};
export interface SuiteDuRecalage { corrections: V3[]; doutes: number; refus: Record<string, number> }

const med = (x: number[]) => { const s = [...x].sort((a, b) => a - b); return s[s.length >> 1]; };
/** Valeurs et vecteurs propres d'une matrice symétrique de trois (Jacobi). */
function propres(a: number[][]): { l: number[]; v: number[][] } {
  const m = a.map((r) => [...r]);
  const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let n = 0; n < 12; n++) for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
    if (Math.abs(m[p][q]) < 1e-9) continue;
    const t = 0.5 * Math.atan2(2 * m[p][q], m[q][q] - m[p][p]);
    const [c, s] = [Math.cos(t), Math.sin(t)];
    for (let k = 0; k < 3; k++) { const [x, y] = [m[k][p], m[k][q]]; m[k][p] = c * x - s * y; m[k][q] = s * x + c * y; }
    for (let k = 0; k < 3; k++) { const [x, y] = [m[p][k], m[q][k]]; m[p][k] = c * x - s * y; m[q][k] = s * x + c * y; }
    for (let k = 0; k < 3; k++) { const [x, y] = [v[k][p], v[k][q]]; v[k][p] = c * x - s * y; v[k][q] = s * x + c * y; }
  }
  return { l: [m[0][0], m[1][1], m[2][2]], v };
}

/** Les points, image après image, recalés ; `suite` : de combien, et pourquoi pas. */
export function recaler(points: PointVu[], R = RECALAGE): { points: PointVu[]; suite: SuiteDuRecalage } {
  const images: PointVu[][] = [];
  for (const p of points) { if (images[images.length - 1]?.[0].oeil !== p.oeil) images.push([]); images[images.length - 1].push(p); }
  // Par case : la somme des places et des normales, et combien. Assez pour un plan local.
  const cases = new Map<number, { s: V3; n: V3; k: number }>();
  const cle = (p: V3) => ((Math.floor(p[0] / R.case) + 512) * 1024 + Math.floor(p[1] / R.case) + 512) * 1024 + Math.floor(p[2] / R.case) + 512;
  let d: V3 = [0, 0, 0];
  const suite: SuiteDuRecalage = { corrections: [], doutes: 0, refus: {} };
  const sortie: PointVu[] = [];
  const doute = (r: string) => { suite.doutes++; suite.refus[r] = (suite.refus[r] ?? 0) + 1; };
  for (const im of images) {
    const choix = im.filter((p, k) => p.sur && k % 7 === 0 && p.n[1] <= Math.SQRT1_2);
    const mesurer = (c: V3) => {
      const e: { n: V3; s: number }[] = [];
      for (const { p, n } of choix) {
        const q: V3 = [p[0] + c[0], p[1] + c[1], p[2] + c[2]];
        let mieux = Infinity;
        for (let k = -R.portee; k <= R.portee; k++) {
          const a = cases.get(cle([q[0] + n[0] * k * R.case, q[1] + n[1] * k * R.case, q[2] + n[2] * k * R.case]));
          if (!a || a.k < 3) continue;
          const nn = Math.hypot(a.n[0], a.n[1], a.n[2]);
          if ((a.n[0] * n[0] + a.n[1] * n[1] + a.n[2] * n[2]) / nn < 0.9) continue;
          // L'écart se prend le long de la normale tenue en mémoire : elle est moyennée, celle de l'image tremble.
          const s = ((a.s[0] / a.k - q[0]) * a.n[0] + (a.s[1] / a.k - q[1]) * a.n[1] + (a.s[2] / a.k - q[2]) * a.n[2]) / nn;
          if (Math.abs(s) < Math.abs(mieux)) mieux = s;
        }
        if (Number.isFinite(mieux)) e.push({ n, s: mieux });
      }
      return e;
    };
    let c: V3 = [...d];
    let bon = false;
    if (cases.size) {
      let e = mesurer(c);
      if (e.length < R.compares || e.length < R.part * choix.length) doute('peu');
      else {
        for (let tour = 0; tour < 4; tour++) {
          const a = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
          const b = [0, 0, 0];
          const m = Math.max(0.01, 1.5 * med(e.map((x) => Math.abs(x.s))));
          for (const { n, s } of e) {
            const w = 1 / (1 + (s / m) ** 2);
            for (let i = 0; i < 3; i++) { b[i] += w * n[i] * s; for (let j = 0; j < 3; j++) a[i][j] += w * n[i] * n[j]; }
          }
          const { l, v } = propres(a);
          const tot = l[0] + l[1] + l[2];
          const t: V3 = [0, 0, 0];
          for (let k = 0; k < 3; k++) if (l[k] > R.direction * tot) {
            const x = (v[0][k] * b[0] + v[1][k] * b[1] + v[2][k] * b[2]) / l[k];
            for (let i = 0; i < 3; i++) t[i] += v[i][k] * x;
          }
          c = [c[0] + t[0], c[1] + t[1], c[2] + t[2]];
          e = mesurer(c);
          if (Math.hypot(...t) < 0.0005) break;
        }
        if (Math.hypot(...c) > R.max) doute('trop');
        else if (e.length < R.compares || med(e.map((x) => Math.abs(x.s))) > R.reste) doute('reste');
        else bon = true;
      }
      if (bon) d = [d[0] + R.pas * (c[0] - d[0]), d[1] + R.pas * (c[1] - d[1]), d[2] + R.pas * (c[2] - d[2])];
    }
    suite.corrections.push([...d]);
    for (const x of im) {
      const p: V3 = [x.p[0] + d[0], x.p[1] + d[1], x.p[2] + d[2]];
      sortie.push({ ...x, p });
      if (!x.sur || x.n[1] > Math.SQRT1_2) continue;
      const k = cle(p);
      let a = cases.get(k);
      if (!a) cases.set(k, (a = { s: [0, 0, 0], n: [0, 0, 0], k: 0 }));
      for (let i = 0; i < 3; i++) { a.s[i] += p[i]; a.n[i] += x.n[i]; }
      a.k++;
    }
  }
  return { points: sortie, suite };
}
