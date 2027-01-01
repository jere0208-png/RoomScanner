/**
 * DE VRAIS VOLUMES — ce que les images ont montré, et qui se mesure.
 *
 * Une couronne d'olivier trouée, une tache noire au ras d'un canapé bas, une ombre en étoile sous
 * un lave-mains, un foyer vide, six plafonniers qui coûtaient plus que le lit et l'armoire.
 */
import { catalogItem } from '../src/geometry/catalogue';
import { luminaireParDefaut } from '../src/geometry/luminaires';
import { fabriquerLuminaire } from '../src/geometry/luminaires3d';
import { maillageDesMeubles, modeleDe, type PoseDeMeuble } from '../src/geometry/modeles3d';

const pose = (cle: string): PoseDeMeuble => {
  const i = catalogItem(cle)!;
  return { id: cle, category: i.category, modele: cle, width: i.w, depth: i.d, height: i.h, cx: 0, cz: 0, yaw: 0, yb: i.base ?? 0 } as PoseDeMeuble;
};
type Tri = { a: number[]; b: number[]; c: number[] };
const dansLeTriangle = (x: number, y: number, { a, b, c }: Tri): [number, number, number] | null => {
  const det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
  if (Math.abs(det) < 1e-12) return null;
  const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / det;
  const v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / det;
  return u >= -1e-9 && v >= -1e-9 && u + v <= 1 + 1e-9 ? [u, v, 1 - u - v] : null;
};

/** L'ombre de contact d'un article (code 9), et ce qu'elle assombrit en un point du sol. */
function ombre(cle: string) {
  const v = maillageDesMeubles([pose(cle)], [], true);
  const tris: Tri[] = [];
  for (let k = 0; k + 8 <= v.length; ) {
    const [nV, nI] = [v[k + 6], v[k + 7]];
    const p = (i: number) => { const o = k + 8 + i * 8; return [v[o], v[o + 2], v[o + 6], v[o + 7]]; };
    if (v[k] === 9) for (let j = k + 8 + nV * 8; j < k + 8 + nV * 8 + nI; j += 3) tris.push({ a: p(v[j]), b: p(v[j + 1]), c: p(v[j + 2]) });
    k += 8 + nV * 8 + nI;
  }
  return (x: number, z: number) => {
    let noir = 0;
    for (const t of tris) {
      const q = dansLeTriangle(x, z, t);
      if (!q) continue;
      const [u, w] = [2, 3].map((n) => q[0] * t.a[n] + q[1] * t.b[n] + q[2] * t.c[n]);
      const d = (Math.abs(2 * u - 1) ** 4 + Math.abs(2 * w - 1) ** 4) ** 0.25;
      noir = Math.max(noir, Math.min(1, Math.max(0, (1 - d) / 0.25)) ** 1.6);
    }
    return noir;
  };
}

describe('de vrais volumes', () => {
  it('la couronne de l’olivier ne laisse pas voir le mur', () => {
    const { groupes } = modeleDe(pose('olivier'));
    const H = catalogItem('olivier')!.h;
    const tris: Tri[] = groupes.filter((g) => g.mat === 'feuillage').flatMap((g) => Array.from({ length: g.i.length / 3 }, (_, k) => {
      const p = (i: number) => [g.v[g.i[k * 3 + i] * 8], g.v[g.i[k * 3 + i] * 8 + 1]];
      return { a: p(0), b: p(1), c: p(2) };
    }));
    let [plein, tout] = [0, 0];
    for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
      if (i * i + j * j > 36) continue;
      tout++;
      if (tris.some((t) => dansLeTriangle(i * 0.033, H - 0.31 + j * 0.033, t))) plein++;
    }
    expect(plein / tout).toBeGreaterThan(0.97);
  });

  it('l’ombre d’un canapé suit son contour : rien où il n’y a pas de meuble', () => {
    const point = (cle: string, x: number, z: number) => { const i = catalogItem(cle)!; return ombre(cle)(x * i.w, z * i.d); };
    // Entre les deux ailes du panoramique, le sol est libre ; sous elles, il est à l'ombre.
    expect(point('canapePanoramique', 0, -0.4)).toBeLessThan(0.1);
    for (const x of [-0.35, 0.35]) expect(point('canapePanoramique', x, -0.3)).toBeGreaterThan(0.9);
    // Le bout arrondi du courbe ne pose plus le coin d'un buffet.
    expect(point('canapeCourbe', 0.45, -0.4)).toBeLessThan(0.5);
    expect(point('canapeCourbe', 0, 0)).toBeGreaterThan(0.9);
    // La méridienne d'un canapé d'angle, d'un seul tenant jusqu'au bord.
    for (const x of [0.15, 0.3, 0.4, 0.46]) expect(point('canapeAngle', x, -0.3)).toBeGreaterThan(0.8);
  });

  it('plus un meuble est haut, plus son ombre s’étale', () => {
    const i = catalogItem('laveMains')!;
    expect(ombre('laveMains')(i.w * 0.58, 0)).toBeGreaterThan(0.1);
  });

  it('un feu brûle derrière la vitre des poêles et de la cheminée', () => {
    for (const cle of ['cheminee', 'poeleBois', 'poeleGranules']) expect(modeleDe(pose(cle)).groupes.some((g) => g.mat === 'lumiere')).toBe(true);
  });

  it('le chrome brille par bandes : clair au plafond, sombre vers le sol, et d’un seul dessin', () => {
    for (const cle of ['lavabo', 'douche', 'baignoire']) {
      const chrome = modeleDe(pose(cle)).groupes.filter((g) => g.mat === 'chrome');
      expect(chrome).toHaveLength(1);
      const jours = chrome[0].v.filter((_, k) => k % 8 === 6);
      expect(Math.max(...jours)).toBeGreaterThan(Math.min(...jours) * 2);
    }
  });

  it('un plafonnier ne coûte pas plus qu’une table', () => {
    for (const usage of ['sejour', 'chambre', 'cuisine', 'sdb'] as const) {
      const l = luminaireParDefaut('dcl', { usage } as never);
      expect(fabriquerLuminaire(l).triangles).toBeLessThan(930);
    }
  });
});
