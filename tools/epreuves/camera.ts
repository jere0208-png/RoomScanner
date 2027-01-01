/**
 * LA CAMÉRA DE PROFONDEUR D'UN IPHONE TENU DEBOUT, simulée image par image.
 *
 * 192 × 256 points, projection vraie, et ce qui trompe un lecteur : le FLOU
 * des arêtes (la profondeur d'Apple est devinée entre deux points de laser),
 * le bruit lent d'une image, la dérive du suivi d'un passage à l'autre, les
 * points dont l'iPhone doute. Puis le tri du natif : portée, arêtes, normale.
 * Idée du contre-expert (`juge-scan`, 31/12/2026).
 *
 * Rien ici ne remplace un relevé réel : aucun de ces réglages n'est mesuré.
 */
import type { hasard } from './scenesDuScan';

type Hasard = ReturnType<typeof hasard>;
export type V3 = [number, number, number];
/** Une image : d'où, vers quoi, dans quel passage. */
export interface Prise { oeil: V3; vise: V3; passage: number }
export interface Reglages {
  /** Flou des arêtes (écart type, en pixels de profondeur). */
  flou: number;
  /** Bruit d'une image, doux ; grain d'un pixel ; bosses fixes (m). */
  bruitLent: number;
  grain: number;
  /** Ce que le suivi glisse d'un passage à l'autre (± m). */
  derive: number;
  /** Part des points que l'iPhone dit « moyens » : plus bruités, plus flous. */
  moyens: number;
}
export const NET: Reglages = { flou: 0, bruitLent: 0.005, grain: 0.002, derive: 0.01, moyens: 0 };

/** Un point gardé : sa place, où regarde la surface, d'où on l'a vu, et si l'iPhone en est sûr. */
export interface PointVu { p: V3; n: V3; oeil: V3; sur: boolean; loin: boolean }
/** À plat, de l'œil au point : au-delà, il se dit vu de loin (`LOIN`, `RoomScanMemoire.swift`), en mètres. */
const LOIN = 2.4;

const [L, H, F] = [192, 256, 193];
const croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norme = (a: V3): V3 => { const n = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };

/** Une moyenne douce, sur 1/z comme le ferait un réseau ; les trous restent des trous. */
function flouter(z: Float64Array, sigma: number): Float64Array {
  if (sigma <= 0) return z;
  const R = Math.ceil(2.5 * sigma);
  const w = Array.from({ length: 2 * R + 1 }, (_, a) => Math.exp(-((a - R) ** 2) / (2 * sigma * sigma)));
  const passe = (de: Float64Array, dx: number, dy: number) => {
    const out = new Float64Array(L * H).fill(NaN);
    for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) {
      if (!(de[j * L + i] > 0)) continue;
      let [a, b] = [0, 0];
      for (let e = -R; e <= R; e++) {
        const [ii, jj] = [i + e * dx, j + e * dy];
        const y = ii >= 0 && jj >= 0 && ii < L && jj < H ? de[jj * L + ii] : NaN;
        if (y > 0) { a += w[e + R] / y; b += w[e + R]; }
      }
      out[j * L + i] = b / a;
    }
    return out;
  };
  return passe(passe(z, 1, 0), 0, 1);
}

/**
 * CE QUE BAVE CHAQUE ARÊTE FRANCHE (pixels, écart type) : la mesure du natif
 * (`mesurerLesAretes`, `RoomScanMemoire.swift`), refaite ici ligne pour ligne.
 */
export function bavesDe(val: Float64Array, prise: number, sure: (i: number, j: number) => boolean = () => true): number[] {
  const [larg, haut] = [L, H];
  const out: number[] = [];
  const q0 = (i: number, j: number) => { const v = val[j * larg + i]; return v > 0.3 && v < 6 ? 1 / v : 0; };
  for (const debout of [false, true]) {
    const [n, lignes] = debout ? [haut, larg] : [larg, haut];
    const q = (i: number, j: number) => (debout ? q0(j, i) : q0(i, j));
    for (let j = 4 + (prise % 12); j < lignes - 2; j += 12) for (let i = 13; i < n - 14; i++) {
      const [g, d] = [q(i - 9, j), q(i + 10, j)];
      if (!(g > 0 && d > 0 && Math.max(g, d) > 1 / 3.5 && Math.abs(1 / g - 1 / d) > 0.15)) continue;
      const [marche, milieu, a, b] = [d - g, (d + g) / 2, q(i, j), q(i + 1, j)];
      if (!(a > 0 && b > 0 && (a - milieu) * (b - milieu) <= 0 && (b - a) * marche > 0
        && Math.abs(q(i - 12, j) - g) < 0.1 * Math.abs(marche) && Math.abs(q(i + 13, j) - d) < 0.1 * Math.abs(marche))) continue;
      const jusqua = (sens: 1 | -1, cible: number): number | null => {
        let [k, avant] = sens < 0 ? [i + 1, b] : [i, a];
        for (let e = 0; e < 10; e++) {
          const ici = q(k + sens, j);
          if (!(ici > 0)) return null;
          if ((ici - cible) * sens * Math.sign(marche) >= 0) return k + sens * (ici === avant ? 1 : (cible - avant) / (ici - avant));
          [k, avant] = [k + sens, ici];
        }
        return null;
      };
      const [de, a84] = [jusqua(-1, g + 0.16 * marche), jusqua(1, g + 0.84 * marche)];
      if (de === null || a84 === null) continue;
      // Une arête vaut son pixel le moins sûr : les moyennes se comptent à part, et ne décident de rien.
      let franche = true;
      for (let x = Math.round(de); x <= Math.round(a84); x++) franche &&= debout ? sure(j, x) : sure(x, j);
      if (!franche) continue;
      const [long, travers] = [q(i + 2, j) - q(i - 1, j), (q(i, j + 2) - q(i, j - 2)) * 0.75];
      out.push(((a84 - de) / 2) * Math.abs(long) / Math.max(1e-6, Math.hypot(long, travers)));
    }
  }
  return out;
}

/** Le bas du premier tas, au dixième de pixel comme le natif (`premierTas`) ; `undefined` : trop peu d'arêtes franches. */
export function baveDuScan(baves: readonly number[]): number | undefined {
  const rangs = new Array<number>(30).fill(0);
  for (const b of baves) { const k = Math.max(0, Math.floor(b * 10)); if (k < 30) rangs[k]++; }
  const n = rangs.reduce((a, b) => a + b, 0);
  if (n < 80) return undefined;
  let vus = 0;
  const k = rangs.findIndex((c) => (vus += c) >= 0.15 * n);
  const autour = rangs.slice(Math.max(0, k - 1), k + 5).reduce((a, b) => a + b, 0);
  return autour >= Math.max(48, 0.3 * n) ? (k + 0.5) / 10 : undefined;
}

/** `rayon` : la distance le long de `d` (l'axe de l'image compte pour 1), ou `null` (une vitre). */
export function filmer(rayon: (o: V3, d: V3) => number | null, prises: Prise[], h: Hasard, reglages: Partial<Reglages> = {}, baves?: number[]): PointVu[] {
  const r = { ...NET, ...reglages };
  const out: PointVu[] = [];
  const glisse = new Map<number, V3>();
  prises.forEach(({ oeil, vise, passage }, k) => {
    if (!glisse.has(passage)) glisse.set(passage, passage === 0 ? [0, 0, 0] : [0, 1, 2].map(() => h.entre(-r.derive, r.derive)) as V3);
    const gl = glisse.get(passage)!;
    const f = norme([vise[0] - oeil[0], vise[1] - oeil[1], vise[2] - oeil[2]]);
    const d = norme([-f[2], 0, f[0]]);
    const t = croix(d, f);
    const dir = (i: number, j: number): V3 => {
      const [x, y] = [(i + 0.5 - L / 2) / F, -(j + 0.5 - H / 2) / F];
      return [f[0] + d[0] * x + t[0] * y, f[1] + d[1] * x + t[1] * y, f[2] + d[2] * x + t[2] * y];
    };
    // Sans flou, seuls comptent les pixels que le tri lira : un sur quatre.
    const pas = r.flou > 0 || r.moyens > 0 || baves ? 1 : 2;
    const [i0, j0] = pas === 1 ? [0, 0] : [1 - (k % 2), 1 - ((k >> 1) % 2)];
    const vrai = new Float64Array(L * H).fill(NaN);
    for (let j = j0; j < H; j += pas) for (let i = i0; i < L; i += pas) vrai[j * L + i] = rayon(oeil, dir(i, j)) ?? NaN;
    const z = flouter(vrai, r.flou);
    const plusFlou = r.moyens > 0 ? flouter(vrai, r.flou + 1) : z;
    // Le bruit lent : une valeur tous les neuf pixels, reliées.
    const [a, b] = [Math.ceil(L / 9) + 2, Math.ceil(H / 9) + 2];
    const g = Float64Array.from({ length: a * b }, () => h.bruit(r.bruitLent));
    const doux = (i: number, j: number) => {
      const [x, y] = [i / 9, j / 9];
      const [x0, y0] = [Math.floor(x), Math.floor(y)];
      const [fx, fy] = [x - x0, y - y0];
      return (g[y0 * a + x0] * (1 - fx) + g[y0 * a + x0 + 1] * fx) * (1 - fy) + (g[(y0 + 1) * a + x0] * (1 - fx) + g[(y0 + 1) * a + x0 + 1] * fx) * fy;
    };
    // Les points moyens viennent par plaques.
    const [vx, vy] = [h.nu() * 40, h.nu() * 40];
    const moyen = (i: number, j: number) => r.moyens > 0 && 0.5 + 0.5 * Math.sin(i * 0.07 + vx) * Math.sin(j * 0.06 + vy) > 1 - quantile(r.moyens);
    const val = new Float64Array(L * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) {
      const m = j * L + i;
      val[m] = moyen(i, j) ? plusFlou[m] + 2 * doux(i, j) + h.bruit(2 * r.grain) : z[m] + doux(i, j) + h.bruit(r.grain);
    }
    if (baves) for (const x of bavesDe(val, k + 1, (i, j) => !moyen(i, j))) baves.push(x);
    const en = (i: number, j: number): V3 => {
      const [q, e] = [val[j * L + i], dir(i, j)];
      return [oeil[0] + e[0] * q, oeil[1] + e[1] * q, oeil[2] + e[2] * q];
    };
    for (let j = 3 + ((k >> 1) % 2); j < H - 3; j += 2) for (let i = 3 + (k % 2); i < L - 3; i += 2) {
      const m = j * L + i;
      const y = val[m];
      if (!(y > 0.3 && y < 3.5)) continue;
      const [e0, e1, e2, e3] = [val[m + 2], val[m - 2], val[m + 2 * L], val[m - 2 * L]];
      if (!(Math.abs(e0 + e1 - 2 * y) < 0.015 * y && Math.abs(e2 + e3 - 2 * y) < 0.015 * y && Math.abs(e0 - y) < 0.08 * y && Math.abs(e2 - y) < 0.08 * y)) continue;
      const [q0, q1, q2, q3] = [en(i + 2, j), en(i - 2, j), en(i, j - 2), en(i, j + 2)];
      const n = norme(croix([q0[0] - q1[0], q0[1] - q1[1], q0[2] - q1[2]], [q2[0] - q3[0], q2[1] - q3[1], q2[2] - q3[2]]));
      const p = en(i, j);
      out.push({ p: [p[0] + gl[0], p[1] + gl[1], p[2] + gl[2]], n, oeil, sur: !moyen(i, j), loin: Math.hypot(p[0] - oeil[0], p[2] - oeil[2]) > LOIN });
    }
  });
  return out;
}

/**
 * LA MÉMOIRE DE PROFONDEUR (`RoomScanMemoire.swift`), refaite ici : des cases de
 * cinq centimètres, cinq points au plus tirés au sort, rien de ce qui regarde
 * vers le haut, un point sûr qui chasse les moyens, un point vu de près qui chasse
 * ceux qu'on a vus de loin, et « vu de deux endroits ».
 */
export function retenir(points: PointVu[], h: Hasard): { p: V3; n: V3; sur: boolean; loin: boolean; deux: boolean }[] {
  const cases = new Map<number, { vus: number; sur: boolean; loin: boolean; deux: boolean; premier: V3; lot: PointVu[] }>();
  const phase = [h.nu(), h.nu(), h.nu()];
  if (process.env.RECALE === '1') points = require('./recalage').recaler(points).points;
  for (const x of points) {
    if (x.n[1] > Math.SQRT1_2) continue;
    const r = (k: number) => Math.floor(x.p[k] / 0.05 + phase[k]) + 512;
    const cle = (r(0) * 1024 + r(1)) * 1024 + r(2);
    let c = cases.get(cle);
    if (!c || (x.sur && !c.sur)) cases.set(cle, (c = { vus: 0, sur: x.sur, loin: x.loin, deux: false, premier: x.oeil, lot: [] }));
    else if ((c.sur && !x.sur) || (!c.loin && x.loin)) continue;
    else if (c.loin && !x.loin) { c.loin = false; c.vus = 0; c.lot = []; }
    if (Math.hypot(x.oeil[0] - c.premier[0], x.oeil[2] - c.premier[2]) >= 0.5) c.deux = true;
    c.vus++;
    const place = c.lot.length < 5 ? c.lot.length : Math.floor(h.nu() * c.vus);
    if (place < 5) c.lot[place] = x;
  }
  const out: { p: V3; n: V3; sur: boolean; loin: boolean; deux: boolean }[] = [];
  for (const c of cases.values()) for (const x of c.lot) out.push({ p: x.p, n: x.n, sur: c.sur, loin: c.loin, deux: c.deux });
  return out;
}

/** Le seuil qui laisse à peu près cette part des points de côté (le produit de deux sinus se tasse au milieu). */
const quantile = (part: number) => 0.5 + 0.5 * (part >= 0.5 ? (part - 0.5) * 2 : -((0.5 - part) * 2)) * 0.8;
