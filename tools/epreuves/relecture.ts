/**
 * LA RELECTURE DE L'IPHONE, refaite ici : `Reperes.defaut` et
 * `Reperes.autreEtage` (Swift) décident si une pièce se réunit au plan ou se pose à côté. Un banc qui
 * la saute juge des réunions que l'app ne fera jamais.
 *
 * Toute retouche de `RoomScanReperes.swift` se reporte ici, et l'inverse.
 */
import type { SurfaceData } from 'react-native-room-scan';
import type { Coin } from './retoursDeRoomPlan';

interface Mur { c: Coin; u: Coin; l: number; bas: number }
export interface Vu { murs: Mur[]; sol: Coin[] }

const [BORD, DEDANS, COMMUN] = [0.35, 0.04, 1.5];
/** D'un scan à l'autre, même origine prouvée : en deçà de six degrés, c'est la dérive, et le plan la reprend (`passagesRecales`). */
const [BIAIS, BIAIS_MEME_ORIGINE] = [0.998, Math.cos((6 * Math.PI) / 180)];

/** Ce qu'un scan a vu ; `n` : combien de ses premiers murs font le tour de sa pièce. */
export function vuDe(s: SurfaceData[], n: number): Vu {
  const murs = s.filter((x) => x.type === 'wall').map((x): Mur => {
    const t = x.transform!;
    return { c: [t[12], t[14]], u: [t[0], t[2]], l: x.length, bas: t[13] - x.height / 2 };
  });
  return { murs, sol: murs.slice(0, n).map((m) => [m.c[0] - (m.u[0] * m.l) / 2, m.c[1] - (m.u[1] * m.l) / 2]) };
}

const dedans = ([x, y]: Coin, s: Coin[]) => {
  let oui = false;
  s.forEach((a, i) => {
    const b = s[(i + 1) % s.length];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) oui = !oui;
  });
  return oui;
};
const auMilieu = (p: Coin, s: Coin[]) => dedans(p, s) && s.every((a, i) => {
  const b = s[(i + 1) % s.length];
  const v: Coin = [b[0] - a[0], b[1] - a[1]];
  const k = Math.max(0, Math.min(1, ((p[0] - a[0]) * v[0] + (p[1] - a[1]) * v[1]) / Math.max(1e-6, v[0] ** 2 + v[1] ** 2)));
  return Math.hypot(p[0] - a[0] - v[0] * k, p[1] - a[1] - v[1] * k) >= BORD;
});
const cos = (m: Mur, n: Mur) => Math.abs(m.u[0] * n.u[0] + m.u[1] * n.u[1]);
/** De combien le milieu de `m` est à côté de la droite de `n`, et ce que les deux partagent. */
const face = (m: Mur, n: Mur): [number, number] => {
  const d = [m.c[0] - n.c[0], m.c[1] - n.c[1]];
  const k = d[0] * n.u[0] + d[1] * n.u[1];
  return [Math.abs(d[1] * n.u[0] - d[0] * n.u[1]), Math.min(k + m.l / 2, n.l / 2) - Math.max(k - m.l / 2, -n.l / 2)];
};
function traverse(a: Vu, b: Vu): number {
  let [tout, en] = [0, 0];
  for (const m of a.murs) {
    const n = Math.max(1, Math.round(m.l / 0.1));
    for (let i = 0; i < n; i++) {
      const k = ((i + 0.5) / n - 0.5) * m.l;
      const p: Mur = { ...m, c: [m.c[0] + m.u[0] * k, m.c[1] + m.u[1] * k], l: 0 };
      tout++;
      if (auMilieu(p.c, b.sol) && !b.murs.some((w) => cos(p, w) > 0.98 && face(p, w)[0] < BORD && face(p, w)[1] > -BORD)) en++;
    }
  }
  return tout ? en / tout : 0;
}
const deBiais = (a: Mur[], b: Mur[], droit: number) =>
  a.some((m) => b.some((n) => cos(m, n) >= 0.96 && cos(m, n) <= droit && face(m, n)[0] < BORD && face(m, n)[1] > 0.5));
const commun = (a: Mur[], b: Mur[], droit: number) =>
  a.reduce((t, m) => t + Math.max(0, ...b.map((n) => (cos(m, n) > droit && face(m, n)[0] <= 0.3 ? face(m, n)[1] : 0))), 0);
function recouvre(a: Vu, b: Vu): number {
  const [xs, zs] = [b.sol.map((p) => p[0]), b.sol.map((p) => p[1])];
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  let [tout, dessus] = [0, 0];
  for (let i = 0; i < 24; i++) {
    for (let j = 0; j < 24; j++) {
      const q: Coin = [x0 + ((x1 - x0) * (i + 0.5)) / 24, z0 + ((z1 - z0) * (j + 0.5)) / 24];
      if (!dedans(q, b.sol)) continue;
      tout++;
      if (dedans(q, a.sol)) dessus++;
    }
  }
  return tout ? dessus / tout : 0;
}

const pres = (a: Vu, sol: number, ecart: number) =>
  a.murs.reduce((t, m) => t + (Math.abs(m.bas - sol) < ecart ? m.l : 0), 0) >= 0.25 * a.murs.reduce((t, m) => t + m.l, 0);
/** Ce scan est-il d'un autre étage que ceux du plan ? Un demi-niveau ne l'est que s'il est au-dessus d'une pièce. */
export function autreEtage(b: Vu, livres: Vu[]): boolean {
  const pieds = b.murs.map((m) => m.bas).sort((x, y) => x - y);
  const sol = pieds[Math.floor(pieds.length / 2)];
  return livres.some((a) => !pres(a, sol, 1.9) || (!pres(a, sol, 1.2) && Math.max(recouvre(a, b), recouvre(b, a)) > 0.15));
}

/** Ce qui cloche dans cette réunion, ou rien. `memeOrigine` : scans raccordés, sans coupure. */
export function defaut(r: Vu[], memeOrigine: boolean): string | null {
  const droit = memeOrigine ? BIAIS_MEME_ORIGINE : BIAIS;
  for (let i = 0; i < r.length; i++) {
    for (let j = i + 1; j < r.length; j++) {
      const [a, b] = [r[i], r[j]];
      if (traverse(a, b) > DEDANS || traverse(b, a) > DEDANS) return 'travers';
      if (deBiais(a.murs, b.murs, droit)) return 'biais';
      if (Math.max(recouvre(a, b), recouvre(b, a)) > 0.15 && commun(a.murs, b.murs, droit) < COMMUN) return 'recouvre';
    }
  }
  return null;
}
