/**
 * LE GRAND PAN OUBLIÉ SE DIT AUSSI — spécialiste LiDAR, 30/12/2026.
 *
 * « Il manque un mur » ne voyait que deux bouts libres à moins de 3,50 m :
 * un mur de 4 m oublié passait sous silence. Le Swift ne s'exécute pas ici :
 * ce fichier en porte le jumeau, avec les réglages LUS dans le Swift. Il
 * éprouve la règle, pas le binaire.
 */
import * as fs from 'fs';
import * as path from 'path';

const swift = fs.readFileSync(
  path.join(__dirname, '..', 'modules', 'react-native-room-scan', 'ios', 'RoomScanTraversee.swift'),
  'utf8',
);
const reglage = (nom: string) => {
  const m = swift.match(new RegExp(`private static let ${nom}(?:: Float)? = ([\\d.]+)`));
  if (!m) throw new Error(`réglage introuvable : ${nom}`);
  return Number(m[1]);
};
const N = reglage('rayonsDuTour');
const ALLONGE = reglage('allongeDuTour');
const MINI = reglage('trouMini');
const VOIX = reglage('voixMini');

type P = [number, number];
type S = [P, P];
const D = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function trouVu(murs: S[], chemin: P[]): number {
  if (murs.length < 3) return 0;
  const cases = new Set<string>();
  const points = chemin.filter((p) => {
    const k = `${Math.floor(p[0] / 0.75)}:${Math.floor(p[1] / 0.75)}`;
    return cases.has(k) ? false : cases.add(k);
  });
  const longs = murs.map(([a, b]): S => {
    const u = [((b[0] - a[0]) / D(a, b)) * ALLONGE, ((b[1] - a[1]) / D(a, b)) * ALLONGE];
    return [[a[0] - u[0], a[1] - u[1]], [b[0] + u[0], b[1] + u[1]]];
  });
  const regards = Array.from({ length: N }, (_, k): P => [Math.cos((2 * Math.PI * k) / N), Math.sin((2 * Math.PI * k) / N)]);
  const trous: { a: P; b: P; voix: number }[] = [];
  for (const o of points) {
    const touches = regards.map((d) => {
      let pres = Infinity;
      let lequel = -1;
      longs.forEach(([a, b], i) => {
        const e = [b[0] - a[0], b[1] - a[1]];
        const den = d[0] * e[1] - d[1] * e[0];
        if (Math.abs(den) < 1e-6) return;
        const w = [a[0] - o[0], a[1] - o[1]];
        const t = (w[0] * e[1] - w[1] * e[0]) / den;
        const s = (w[0] * d[1] - w[1] * d[0]) / den;
        if (t > 0 && s >= 0 && s <= 1 && t < pres) {
          pres = t;
          lequel = i;
        }
      });
      return lequel;
    });
    const vide = touches.filter((x) => x < 0).length;
    if (vide === 0 || vide * 20 > N * 9) continue;
    const bord = (k: number, sens: number): P => {
      const c = (e: P) => sens * (regards[k][0] * (e[1] - o[1]) - regards[k][1] * (e[0] - o[0]));
      const [a, b] = murs[touches[k]];
      return c(a) > c(b) ? a : b;
    };
    for (let k = 0; k < N; k++) {
      if (touches[k] < 0 || touches[(k + 1) % N] >= 0) continue;
      let j = (k + 1) % N;
      while (touches[j] < 0) j = (j + 1) % N;
      const a = bord(k, 1);
      const b = bord(j, -1);
      if (D(a, b) < MINI) continue;
      const connu = trous.find((t) => D(t.a, a) < 0.3 && D(t.b, b) < 0.3);
      if (connu) connu.voix++;
      else trous.push({ a, b, voix: 1 });
    }
  }
  return trous
    .filter((t) => t.voix >= VOIX)
    .reduce((m, t) => (t.voix > m.voix || (t.voix === m.voix && D(t.a, t.b) > m.d) ? { voix: t.voix, d: D(t.a, t.b) } : m), { voix: 0, d: 0 }).d;
}

const contour = (pts: P[], sauf = -1): S[] =>
  pts.map((a, i): S => [a, pts[(i + 1) % pts.length]]).filter((_, i) => i !== sauf);
const marche = (pts: P[]): P[] =>
  pts.slice(1).flatMap((b, i) => Array.from({ length: 20 }, (_, k): P => [pts[i][0] + ((b[0] - pts[i][0]) * k) / 20, pts[i][1] + ((b[1] - pts[i][1]) * k) / 20]));

const SEJOUR: P[] = [[0, 0], [6, 0], [6, 5], [0, 5]];
const PAS = marche([[1, 1], [4.5, 1.2], [4.5, 3.8], [1.2, 3.8]]);
const EN_U: P[] = [[0, 0], [2, 0], [2, 3], [4, 3], [4, 0], [6, 0], [6, 5], [0, 5]];

describe('le mur oublié, vu depuis le chemin', () => {
  it.each([[0, 6], [1, 5], [2, 6], [3, 5]])('le pan %i du séjour (%i m) se dit, à dix centimètres près', (pan, taille) => {
    expect(Math.abs(trouVu(contour(SEJOUR, pan), PAS) - taille)).toBeLessThan(0.1);
  });

  it('rien quand tout est fermé, même avec des bouts de mur trop courts de 12 cm', () => {
    const court = (s: S[]): S[] =>
      s.map(([a, b]) => {
        const u = [((b[0] - a[0]) / D(a, b)) * 0.12, ((b[1] - a[1]) / D(a, b)) * 0.12];
        return [[a[0] + u[0], a[1] + u[1]], [b[0] - u[0], b[1] - u[1]]];
      });
    expect(trouVu(court(contour(SEJOUR)), PAS)).toBe(0);
    expect(trouVu(court(contour(EN_U)), marche([[1, 1], [1, 4], [5, 4], [5, 1]]))).toBe(0);
  });

  it('un relevé qui commence, ou un chemin dehors, ne juge pas', () => {
    expect(trouVu(contour(SEJOUR).slice(0, 2), PAS)).toBe(0);
    expect(trouVu(contour(SEJOUR, 1), marche([[9, -4], [12, -4]]))).toBe(0);
  });
});
