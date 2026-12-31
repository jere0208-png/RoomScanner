/**
 * DEUX CLOISONS DE PART ET D'AUTRE D'UN MUR, PAS EN FACE L'UNE DE L'AUTRE.
 * Décalées de 10 à 20 cm, elles se soudaient en un point : les deux pièces
 * d'angle gagnaient ou perdaient 4 à 6 % (contre-expertise du 31/12/2026).
 */
import { detectRooms, type WallSeg } from '../src/geometry/floorplan';
import { releveSoude } from '../src/geometry/logique';

/** Quatre pièces en croix, cloisons de 7 cm ; celle du bas part `d` plus loin. */
const plan = (d: number, bruit = 0) => {
  let s = 7;
  const g = () => bruit * ((s = (s * 1103515245 + 12345) % 2147483648) / 1073741824 - 1);
  let k = 0;
  const murs = [[0, 0, 3, 4], [3.07, 0, 7, 4], [0, 4.07, 3 + d, 8], [3.07 + d, 4.07, 7, 8]].flatMap(([x0, z0, x1, z1]) => {
    const c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    return c.map((p, i) => ({ id: `w${k++}`, type: 'wall', a: { x: p[0] + g(), z: p[1] + g() }, b: { x: c[(i + 1) % 4][0] + g(), z: c[(i + 1) % 4][1] + g() }, height: 2.5, yCenter: 0 }) as WallSeg);
  });
  const portes = [1, 5].map((x) => ({ id: `p${x}`, type: 'door', a: { x, z: 4.035 }, b: { x: x + 0.8, z: 4.035 }, height: 2.04, yCenter: -0.23 }) as WallSeg);
  const r = releveSoude(murs, portes);
  const cloisons = r.walls.filter((w) => Math.abs(w.a.x - w.b.x) < 0.1 && Math.abs(w.a.z - w.b.z) > 2 && w.a.x > 1 && w.a.x < 5).sort((v, w) => v.a.z + v.b.z - w.a.z - w.b.z);
  return { pieces: detectRooms(r.walls, undefined, r.openings).length, x: cloisons.map((w) => [w.a.x, w.b.x]) };
};

it.each([0.1, 0.12, 0.15, 0.18, 0.25])('décalées de %s m : chacune reste où elle est, et droite', (d) => {
  for (const bruit of [0, 0.01]) {
    const { pieces, x } = plan(d, bruit);
    expect(pieces).toBe(4);
    expect(x).toHaveLength(2);
    for (const v of x[0]) expect(Math.abs(v - 3.035)).toBeLessThan(0.025);
    for (const v of x[1]) expect(Math.abs(v - 3.035 - d)).toBeLessThan(0.025);
  }
});

it.each([0, 0.02])('décalées de %s m : une seule cloison relevée deux fois, un seul point', (d) => {
  const { pieces, x } = plan(d, 0.007);
  expect(pieces).toBe(4);
  expect(Math.min(...x[0].flatMap((v) => x[1].map((w) => Math.abs(v - w))))).toBeLessThan(1e-6);
});
