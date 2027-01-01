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
  pas: 0.8,
  /** Un écart pareil d'une image à l'autre (m) : le suivi a sauté, et ce que l'image ne montre pas ne se sait plus. */
  saut: 0.015,
  /** Après un saut, ce qui n'est pas redit n'entre pas s'il tombe à plus de ça de ce que la mémoire tient déjà (m). */
  ecarte: 0.01,
  /** Une direction perdue se redit avec moins de preuves. */
  perdue: 0.04,
  /** Tant qu'elle ne l'est pas, ce que la mémoire n'a jamais vu par là reste dehors ; tant d'images au plus, ou une pièce neuve n'entrerait pas. */
  attendre: 40,
};
export interface SuiteDuRecalage { corrections: V3[]; doutes: number; ecartes: number; refus: Record<string, number> }

const med = (x: number[]) => { const s = [...x].sort((a, b) => a - b); return s[s.length >> 1]; };
/** `x`, moins ce qu'il a le long de ces directions, d'équerre entre elles. */
const sans = (directions: V3[], x: V3): V3 => directions.reduce((s, v) => { const q = x[0] * v[0] + x[1] * v[1] + x[2] * v[2]; return [s[0] - q * v[0], s[1] - q * v[1], s[2] - q * v[2]]; }, x);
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
  // Ce que la mémoire native tient : cinq points par case, et où ils regardent.
  const cases = new Map<number, { lot: V3[]; n: V3[]; vus: number }>();
  const cle = (p: V3) => ((Math.floor(p[0] / R.case) + 512) * 1024 + Math.floor(p[1] / R.case) + 512) * 1024 + Math.floor(p[2] / R.case) + 512;
  let graine = 7;
  const sort = (n: number) => (graine = (graine * 48271) % 2147483647) % n;
  let d: V3 = [0, 0, 0];
  /** Les directions que rien n'a redites depuis le dernier saut. */
  let tues: V3[] = [];
  let depuis = 0;
  const suite: SuiteDuRecalage = { corrections: [], doutes: 0, ecartes: 0, refus: {} };
  const sortie: PointVu[] = [];
  const doute = (r: string) => { suite.doutes++; suite.refus[r] = (suite.refus[r] ?? 0) + 1; };
  for (const im of images) {
    // Des murs et des plafonds : d'une surface penchée, la mémoire ne garde pas la pente.
    const choix = im.filter((p, k) => p.sur && k % 7 === 0 && (Math.abs(p.n[1]) < 0.2 || p.n[1] < -0.95))
      .map(({ p, n }) => { if (n[1] < -0.5) return { p, n: [0, -1, 0] as V3 }; const a = Math.hypot(n[0], n[2]); return { p, n: [n[0] / a, 0, n[2] / a] as V3 }; });
    /** À quelle distance de `q`, le long de `n`, la mémoire tient la même surface ; l'infini : nulle part. */
    const ecart = (q: V3, n: V3) => {
        let mieux = Infinity;
        for (let k = -R.portee; k <= R.portee; k++) {
          const a = cases.get(cle([q[0] + n[0] * k * R.case, q[1] + n[1] * k * R.case, q[2] + n[2] * k * R.case]));
          if (!a) continue;
          let [t, m] = [0, 0];
          for (let i = 0; i < a.lot.length; i++) {
            if (a.n[i][0] * n[0] + a.n[i][1] * n[1] + a.n[i][2] * n[2] < 0.9) continue;
            t += (a.lot[i][0] - q[0]) * n[0] + (a.lot[i][1] - q[1]) * n[1] + (a.lot[i][2] - q[2]) * n[2];
            m++;
          }
          if (m >= 2 && Math.abs(t / m) < Math.abs(mieux)) mieux = t / m;
        }
        return mieux;
    };
    const mesurer = (c: V3) => choix.flatMap(({ p, n }) => {
      const s = ecart([p[0] + c[0], p[1] + c[1], p[2] + c[2]], n);
      return Number.isFinite(s) ? [{ n, s }] : [];
    });
    let c: V3 = [...d];
    let bon = false;
    let vues: V3[] = [];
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
          vues = [];
          for (let k = 0; k < 3; k++) if (l[k] > (Math.hypot(...sans(tues, [v[0][k], v[1][k], v[2][k]])) < 0.5 ? R.perdue : R.direction) * tot) {
            const x = (v[0][k] * b[0] + v[1][k] * b[1] + v[2][k] * b[2]) / l[k];
            for (let i = 0; i < 3; i++) t[i] += v[i][k] * x;
            vues.push([v[0][k], v[1][k], v[2][k]]);
          }
          c = [c[0] + t[0], c[1] + t[1], c[2] + t[2]];
          e = mesurer(c);
          if (Math.hypot(...t) < 0.0005) break;
        }
        if (Math.hypot(...c) > R.max) doute('trop');
        else if (e.length < R.compares || med(e.map((x) => Math.abs(x.s))) > R.reste) doute('reste');
        else bon = true;
      }
      // Redire enfin une direction perdue n'est pas un saut : sinon la hauteur ferait oublier les murs, et les murs la hauteur.
      if (bon && Math.hypot(...sans(tues, [c[0] - d[0], c[1] - d[1], c[2] - d[2]])) > R.saut) {
        // Ce que l'image ne montre pas datait d'avant le saut : plus rien ne le dit.
        const garder = (x: V3): V3 => vues.reduce((s, v) => { const q = x[0] * v[0] + x[1] * v[1] + x[2] * v[2]; return [s[0] + q * v[0], s[1] + q * v[1], s[2] + q * v[2]]; }, [0, 0, 0] as V3);
        d = garder(d);
        c = garder(c);
        tues = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
        depuis = 0;
      }
      // Ce que cette image montre est redit ; il reste ce qu'elle ne montre pas.
      if (bon) tues = tues.reduce<V3[]>((reste, t) => {
        const r = sans(reste, sans(vues, t));
        const l = Math.hypot(...r);
        return l > 0.3 ? [...reste, [r[0] / l, r[1] / l, r[2] / l]] : reste;
      }, []);
      if (bon) d = [d[0] + R.pas * (c[0] - d[0]), d[1] + R.pas * (c[1] - d[1]), d[2] + R.pas * (c[2] - d[2])];
    }
    if (++depuis > R.attendre) tues = [];
    suite.corrections.push([...d]);
    for (const x of im) {
      const p: V3 = [x.p[0] + d[0], x.p[1] + d[1], x.p[2] + d[2]];
      const n0: V3 = x.n[1] < -Math.SQRT1_2 ? [0, -1, 0] : (() => { const h = Math.hypot(x.n[0], x.n[2]) || 1; return [x.n[0] / h, 0, x.n[2] / h] as V3; })();
      if (x.n[1] <= Math.SQRT1_2 && tues.some((t) => Math.abs(t[0] * n0[0] + t[1] * n0[1] + t[2] * n0[2]) > 0.3)) {
        const e = Math.abs(ecart(p, n0));
        if (!(e <= R.ecarte)) { suite.ecartes++; continue; }
      }
      sortie.push({ ...x, p });
      if (!x.sur || x.n[1] > Math.SQRT1_2) continue;
      const k = cle(p);
      let a = cases.get(k);
      if (!a) cases.set(k, (a = { lot: [], n: [], vus: 0 }));
      a.vus++;
      const place = a.lot.length < 5 ? a.lot.length : sort(a.vus);
      if (place < 5) { a.lot[place] = p; a.n[place] = n0; }
    }
  }
  return { points: sortie, suite };
}
