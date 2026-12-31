/**
 * UN COFFRE POSÉ EST UN COFFRE — verdict du contre-expert, 30/12/2026.
 *
 * Le maillage enfin allumé réveille ce lecteur, écrit quand il n'arrivait
 * rien. Balayé sur des murs simulés (350 et 900 points au mètre carré, bruit
 * d'un centimètre, un cinquième de trous), il dessinait un coffre devant un
 * rideau tiré 82 à 100 fois sur 100, une cantonnière 88 à 100, un climatiseur
 * 98 à 100, un meuble haut 94 à 100, et ratait 9 à 22 vrais coffres sur 100.
 * Seuil : un inventé au plus, 97 vrais au moins.
 */
import { lireLeProfil, type ProfilDessus } from '../src/geometry/coffreLidar';

let e = 7;
const rnd = () => (e = (Math.imul(e, 1664525) + 1013904223) >>> 0) / 4294967296;
const bruit = (s: number) => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd()) * s;
const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

/** Une fenêtre de 1,20 m, dont le haut est à 2,10 m ; `u` depuis son axe, `v` depuis le sol. */
type Forme = (u: number, v: number) => number | null;
const L = 1.2;
const H = 2.1;

/** Ce que `profilsAuDessus` (Swift) rend d'un mur balayé ; `cadre` : l'erreur de RoomPlan sur le haut (m). */
function balayer(f: Forme, densite: number, cadre = 0): ProfilDessus {
  const n = 50;
  const a: number[][] = Array.from({ length: n }, () => []);
  const t: number[][] = Array.from({ length: n }, () => []);
  // La bande que le lecteur regarde, seule : le reste du mur ne compte pas.
  for (let i = 0; i < 2.4 * 1.1 * densite; i++) {
    const u = rnd() * 2.4 - 1.2;
    const v = H - 0.3 + rnd() * 1.1;
    if ((Math.floor((u + 5) / 0.3) * 7 + Math.floor((v + 5) / 0.3) * 3) % 5 === 0) continue;
    const w = f(u, v);
    const k = Math.floor((v - H - cadre + 0.1) / 0.02);
    if (w === null || k < 0 || k >= n) continue;
    if (Math.abs(u) <= L / 2 - 0.1) a[k].push(w + bruit(0.01));
    else if (Math.abs(u) >= L / 2 + 0.25 && Math.abs(u) <= L / 2 + 0.6) t[k].push(w + bruit(0.01));
  }
  const m = (x: number[][]) => x.map((y) => (y.length ? Math.round(med(y) * 100) : 0));
  const c = (x: number[][]) => x.map((y) => y.length);
  return { pas: 0.02, depuis: -0.1, ecarts: m(a), nombres: c(a), temoin: m(t), nombresTemoin: c(t), oriente: true };
}
const poses = (f: Forme, densite: number, cadre = 0) => {
  let n = 0;
  for (let i = 0; i < 100; i++) if (lireLeProfil(balayer(f, densite, cadre)).coffre) n++;
  return n;
};

const boite = (demi: number, bas: number, haut: number, avance: number): Forme => (u, v) =>
  Math.abs(u) < demi && v > H + bas && v < H + haut ? avance : 0;
/** La fenêtre en retrait du mur, ou la vitre que le LiDAR traverse. */
const avecBaie = (f: Forme, fond: number | null): Forme => (u, v) => {
  const w = f(u, v);
  return Math.abs(u) < L / 2 && v < H && v > 1 && !w ? fond : w;
};
const pli = (u: number) => Math.sin(u * 45);

const VRAIS: [string, Forme][] = [
  ['14 × 24', boite(0.65, 0, 0.24, 0.14)],
  ['22 × 24', boite(0.65, 0, 0.24, 0.22)],
  ['8 × 18', boite(0.65, 0, 0.18, 0.08)],
];
const PIEGES: [string, Forme][] = [
  ['mur nu', () => 0],
  ['coffre affleurant', boite(0.65, 0, 0.24, 0.01)],
  ['rideau, déborde 10 cm', (u, v) => (Math.abs(u) < 0.7 && v > 0.05 && v < H + 0.18 ? 0.1 + 0.03 * pli(u) : 0)],
  ['rideau, déborde 20 cm', (u, v) => (Math.abs(u) < 0.8 && v > 0.05 && v < H + 0.18 ? 0.1 + 0.03 * pli(u) : 0)],
  ['rideau, déborde 40 cm', (u, v) => (Math.abs(u) < 1 && v > 0.05 && v < H + 0.18 ? 0.1 + 0.03 * pli(u) : 0)],
  ['cantonnière', (u, v) => (Math.abs(u) < 0.72 && v > H - 0.05 && v < H + 0.2 ? 0.13 + 0.02 * pli(u) : 0)],
  ['store enrouleur', boite(0.65, 0, 0.1, 0.08)],
  ['meuble haut', boite(0.65, 0.03, 0.35, 0.32)],
  ['meuble haut peu profond', boite(0.65, 0.05, 0.4, 0.25)],
  ['climatiseur', boite(0.4, 0.08, 0.36, 0.2)],
  ['rideaux ouverts', (u, v) => (Math.abs(u) > 0.4 && Math.abs(u) < 0.75 && v > 0.05 && v < H + 0.18 ? 0.1 + 0.03 * pli(u) : 0)],
];

describe.each([350, 900])('%i points au mètre carré', (densite) => {
  it.each(VRAIS)('le coffre de %s se trouve', (_, f) => {
    // Menuiserie au nu du mur, en retrait de 12 cm, ou vitre sans un point.
    for (const g of [f, avecBaie(f, -0.12), avecBaie(f, null)]) expect(poses(g, densite)).toBeGreaterThanOrEqual(97);
  });
  it.each(PIEGES)('%s : un inventé au plus', (_, f) => {
    for (const g of [f, avecBaie(f, -0.12), avecBaie(f, null)]) expect(poses(g, densite)).toBeLessThanOrEqual(1);
  });
  it('deux centimètres d’erreur de cadrage, dans un sens ou l’autre, ne perdent pas un coffre', () => {
    for (const cadre of [-0.02, 0.02]) for (const x of [0, -0.12, null]) {
      expect(poses(avecBaie(VRAIS[0][1], x), densite, cadre)).toBeGreaterThanOrEqual(95);
    }
  });
  it('la fenêtre cadrée 6 cm trop bas ne perd pas un coffre dont la menuiserie est en retrait', () => {
    expect(poses(avecBaie(VRAIS[0][1], -0.12), densite, -0.06)).toBeGreaterThanOrEqual(97);
  });
});

if (process.env.MESURER) {
  it('ce que coûte la prudence', () => {
    const out: string[] = [];
    for (const cadre of [-0.1, -0.06, -0.04, -0.02, 0, 0.02, 0.04, 0.06])
      out.push(`cadre ${Math.round(cadre * 100)} cm : ` + ([[0, 'au nu'], [-0.12, 'en retrait'], [null, 'vitre']] as const)
        .map(([x, nom]) => `${nom} ${poses(avecBaie(VRAIS[0][1], x), 350, cadre)}`).join(', '));
    const c = (d: number): Forme => (u, v) => (Math.abs(u) < 0.72 && v > H + d && v < H + 0.2 ? 0.13 + 0.02 * pli(u) : 0);
    out.push('cantonnière au ras du haut : ' + poses(c(0), 350) + ', descend de 2 cm : ' + poses(c(-0.02), 350) + ', 3 cm : ' + poses(c(-0.03), 350));
    console.log(out.join('\n'));
  });
}
