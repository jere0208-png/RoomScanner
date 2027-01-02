/**
 * VUE DE DEHORS, LA MAQUETTE N'A PAS DE JOUR À SES ANGLES (02/01/2027).
 *
 * Les façades s'épaississent vers le dehors ; un mur dont on sait l'épaisseur garde la
 * sienne. Leur angle se défaisait : dix centimètres ouverts, et l'on voyait les meubles par là.
 */
import { buildScene } from '../src/geometry/scene3d';
import type { WallSeg } from '../src/geometry/floorplan';

jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));

const palette = new Proxy({}, { get: () => '#ffffff' });
type P = { x: number; z: number };
const murs = (pts: [number, number][], dites: Record<number, Partial<WallSeg>> = {}): WallSeg[] =>
  pts.map(([x, z], i) => {
    const [bx, bz] = pts[(i + 1) % pts.length];
    return { id: `m${i}`, type: 'wall', a: { x, z }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, confidence: 'high', ...dites[i] } as WallSeg;
  });

/** Des rayons horizontaux, du dehors vers la pièce : le premier mur touché montre-t-il sa face, ou son dos ? */
function jours(walls: WallSeg[]): number {
  const { faces } = buildScene(walls, [], [], { palette, rooms: undefined } as never);
  const pans = faces.filter((f) => f.normal && Math.abs(f.normal.y) < 0.1 && f.pts.length >= 3 && Math.max(...f.pts.map((p) => p.y)) > 1.5 && Math.min(...f.pts.map((p) => p.y)) < 1)
    .map((f) => {
      const t = [...f.pts].sort((a, b) => (a.x - b.x) * f.normal!.z - (a.z - b.z) * f.normal!.x);
      return { a: t[0] as P, b: t[t.length - 1] as P, n: f.normal! };
    });
  const X = walls.flatMap((w) => [w.a.x, w.b.x]);
  const Z = walls.flatMap((w) => [w.a.z, w.b.z]);
  const c = { x: (Math.min(...X) + Math.max(...X)) / 2, z: (Math.min(...Z) + Math.max(...Z)) / 2 };
  let fautes = 0;
  for (let k = 0; k < 360; k++) {
    for (const ecart of [-1.9, -1.2, -0.4, 0.3, 1.1, 1.8]) {
      const u = { x: Math.cos((k * Math.PI) / 180 + 0.003), z: Math.sin((k * Math.PI) / 180 + 0.003) };
      const o = { x: c.x - u.x * 12 - u.z * ecart, z: c.z - u.z * 12 + u.x * ecart };
      const pres = { face: Infinity, dos: Infinity };
      for (const { a, b, n } of pans) {
        const e = { x: b.x - a.x, z: b.z - a.z };
        const det = u.x * e.z - u.z * e.x;
        if (Math.abs(det) < 1e-9) continue;
        const t = ((a.x - o.x) * e.z - (a.z - o.z) * e.x) / det;
        const s = ((a.x - o.x) * u.z - (a.z - o.z) * u.x) / det;
        const cote = n.x * u.x + n.z * u.z > 0 ? 'dos' : 'face';
        const bord = (cote === 'dos' ? 0.01 : -0.002) / (Math.hypot(e.x, e.z) || 1);
        if (s < bord || s > 1 - bord || t < 0) continue;
        pres[cote] = Math.min(pres[cote], t);
      }
      // Deux centimètres, et pas au ras d'un bout : un rayon qui frôle une arête n'est pas un jour.
      if (pres.dos < pres.face - 0.02) fautes++;
    }
  }
  return fautes;
}

const RECT: [number, number][] = [[0, 0], [4, 0], [4, 3], [0, 3]];
/** Une entrée en retrait, et un placard de l'autre côté de son retour de 30 cm. */
const DECROCHE: [number, number][] = [[0, 0], [4, 0], [4, 3.4], [1.5, 3.4], [1.5, 3.1], [0, 3.1]];

describe('vue de dehors, la maquette est close', () => {
  it('toutes ses façades d’une même épaisseur', () => {
    expect(jours(murs(RECT))).toBe(0);
    expect(jours(murs(DECROCHE))).toBe(0);
  });
  it('un mur dont on a dit l’épaisseur, mince ou épais, chacun son tour', () => {
    for (const [tour, pts] of [RECT, DECROCHE].entries()) {
      for (let i = 0; i < pts.length; i++) for (const epaisseur of [0.07, 0.14, 0.2, 0.35]) expect([tour, i, epaisseur, jours(murs(pts, { [i]: { epaisseur } }))]).toEqual([tour, i, epaisseur, 0]);
    }
  });
  it('le retour complété derrière une armoire : mince, son épaisseur côté pièce', () => {
    expect(jours(murs(DECROCHE, { 3: {}, 4: {}, 5: {} }))).toBe(0);
    for (const s of [1, -1]) expect(jours(murs(DECROCHE, { 3: { epaisseur: 0.07, faceTenue: true, vu: { x: s, z: 0 } } }))).toBe(0);
  });
  it('un angle qui n’est pas droit', () => {
    const biais: [number, number][] = [[0, 0], [4.4, 0], [3.6, 3], [0, 3.3]];
    for (let i = 0; i < 4; i++) expect([i, jours(murs(biais, { [i]: { epaisseur: 0.2 } }))]).toEqual([i, 0]);
  });
});
