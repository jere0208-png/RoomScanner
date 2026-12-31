/**
 * LA CARTE DU PLAFOND, TIRÉE DE LA PROFONDEUR (`carteDuPlafond`,
 * `RoomScanAbords.swift`), refaite ici : mêmes points, mêmes seuils. Le Swift a
 * ses propres essais (`tools/essais-swift/abords.swift`) ; ce double sert aux
 * bancs qui filment une pièce entière.
 */
import type { VolumeReleve } from 'react-native-room-scan';
import type { V3 } from './camera';

const PAS = 0.25;
/** Une colonne de cinq centimètres garde ce qu'elle a de plus haut : le plafond, pas la table dessous. */
const COL = 0.05;
const PAR_CARREAU = 5;

export interface EmpriseAuSol { c: [number, number]; u: [number, number]; large: number; profond: number; bas: number; haut: number }

export function carteDuPlafondVu(
  vus: readonly { p: V3; n: V3 }[], murs: readonly EmpriseAuSol[], meubles: readonly EmpriseAuSol[],
): VolumeReleve | undefined {
  if (!murs.length) return undefined;
  const bas = murs.map((m) => m.bas).sort((a, b) => a - b);
  const sol = bas[Math.floor(bas.length / 2)];
  const bouts = murs.flatMap((m) => [-1, 1].map((s) => [m.c[0] + (s * m.u[0] * m.large) / 2, m.c[1] + (s * m.u[1] * m.large) / 2]));
  const mini = [0, 1].map((k) => Math.floor((Math.min(...bouts.map((b) => b[k])) - 0.1) / PAS));
  const maxi = [0, 1].map((k) => Math.floor((Math.max(...bouts.map((b) => b[k])) + 0.1) / PAS));
  const [cols, rows] = [maxi[0] - mini[0] + 1, maxi[1] - mini[1] + 1];
  if (cols * rows > 60_000) return undefined;
  const fin = cols * PAR_CARREAU;
  const hauts = new Float32Array(fin * rows * PAR_CARREAU).fill(-Infinity);
  const sommes = new Float32Array(hauts.length);
  const comptes = new Uint16Array(hauts.length);
  const ici = vus.filter(({ p, n }) => {
    if (n[1] > -Math.SQRT1_2 || p[1] < sol + 0.6 || p[1] > sol + 6) return false;
    return !meubles.some((m) => {
      const [dx, dz] = [p[0] - m.c[0], p[2] - m.c[1]];
      return p[1] < m.haut + 0.05 && Math.abs(dx * m.u[0] + dz * m.u[1]) < m.large / 2 + 0.05 && Math.abs(dz * m.u[0] - dx * m.u[1]) < m.profond / 2 + 0.05;
    });
  });
  const rang = (p: V3) => {
    const [i, j] = [Math.floor(p[0] / COL) - mini[0] * PAR_CARREAU, Math.floor(p[2] / COL) - mini[1] * PAR_CARREAU];
    return i < 0 || j < 0 || i >= fin || j >= rows * PAR_CARREAU ? -1 : j * fin + i;
  };
  for (const { p } of ici) { const k = rang(p); if (k >= 0) hauts[k] = Math.max(hauts[k], p[1]); }
  for (const { p } of ici) { const k = rang(p); if (k >= 0 && p[1] > hauts[k] - 0.05) { sommes[k] += p[1]; comptes[k]++; } }
  const h = new Array<number>(cols * rows).fill(0);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let ys: number[] = [];
    for (let j = 0; j < PAR_CARREAU; j++) for (let i = 0; i < PAR_CARREAU; i++) {
      const k = (r * PAR_CARREAU + j) * fin + c * PAR_CARREAU + i;
      if (comptes[k] >= 2) ys.push(sommes[k] / comptes[k] - sol);
    }
    // Une marche dans le carreau, et le bas trop bas pour un plafond : le bord d'un meuble haut. Il n'en reste que le dessus.
    ys.sort((a, b) => a - b);
    const marche = ys.findIndex((y, i) => i > 0 && y - ys[i - 1] > 0.15 && ys[i - 1] < 1.9);
    if (marche > 0) ys = ys.slice(marche);
    if (ys.length >= 4) h[r * cols + c] = Math.round((ys.reduce((s, y) => s + y, 0) / ys.length) * 100);
  }
  // Sous 1,90 m, ce n'est un plafond que si l'on y descend de proche en proche : un rampant, pas une étagère.
  const pris = h.map((v) => v >= 190);
  const file = pris.flatMap((x, k) => (x ? [k] : []));
  while (file.length) {
    const k = file.pop()!;
    const [c, r] = [k % cols, Math.floor(k / cols)];
    for (const [x, y] of [[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]]) {
      const q = y * cols + x;
      if (x < 0 || y < 0 || x >= cols || y >= rows || pris[q] || h[q] < 60 || Math.abs(h[q] - h[k]) > 30) continue;
      pris[q] = true;
      file.push(q);
    }
  }
  const plafond = h.map((v, k) => (pris[k] ? v : 0));
  // Ce qui pend au milieu, loin des murs et sous un mètre carré : un lustre, une hotte. Pas un plafond.
  const autour = (k: number, n: number) => {
    const [c, r] = [k % cols, Math.floor(k / cols)];
    const out: number[] = [];
    for (let y = Math.max(0, r - n); y <= Math.min(rows - 1, r + n); y++) for (let x = Math.max(0, c - n); x <= Math.min(cols - 1, c + n); x++) out.push(y * cols + x);
    return out;
  };
  const contreUnMur = (k: number) => {
    const [x, z] = [(mini[0] + (k % cols) + 0.5) * PAS, (mini[1] + Math.floor(k / cols) + 0.5) * PAS];
    return murs.some((m) => {
      const [dx, dz] = [x - m.c[0], z - m.c[1]];
      return Math.abs(dx * m.u[0] + dz * m.u[1]) < m.large / 2 + 0.2 && Math.abs(dz * m.u[0] - dx * m.u[1]) < 0.35;
    });
  };
  const basIci = plafond.map((v, k) => v > 0 && autour(k, 4).some((q) => plafond[q] > v + 15));
  for (let k0 = 0; k0 < basIci.length; k0++) {
    if (!basIci[k0]) continue;
    const ile = [k0];
    basIci[k0] = false;
    for (let i = 0; i < ile.length; i++) for (const q of autour(ile[i], 1)) if (basIci[q]) { basIci[q] = false; ile.push(q); }
    if (ile.length <= 16 && !ile.some(contreUnMur)) for (const k of ile) plafond[k] = 0;
  }
  return plafond.some((v) => v > 0) ? { sol, pas: PAS, minX: mini[0] * PAS, minZ: mini[1] * PAS, cols, rows, plafond, profondeur: true } : undefined;
}
