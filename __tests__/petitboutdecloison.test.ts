/**
 * UN BOUT DE CLOISON DE 18 À 24 CM — vu de ses deux faces, il est sûr ; la
 * jonction en T le couchait pourtant sur le mur dont il part, et il disparaissait
 * du plan. D'un seul trait, il peut être une erreur de RoomPlan : rien ne change.
 */
import { type WallSeg } from '../src/geometry/floorplan';
import { releveSoude } from '../src/geometry/logique';

const L = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 0 });
const piece = [L('n', 0, 0, 5, 0), L('e', 5, 0, 5, 4), L('s', 5, 4, 0, 4), L('o', 0, 4, 0, 0)];
const bout = (murs: WallSeg[], long: number) =>
  releveSoude(murs, []).walls.filter((w) => Math.abs(w.a.x - w.b.x) < 0.02 && Math.abs(Math.hypot(w.a.x - w.b.x, w.a.z - w.b.z) - long) < 0.03 && Math.abs(w.a.x - 2) < 0.03);

it.each([0.19, 0.22, 0.24, 0.3])('vu de ses deux faces, un bout de %s m reste debout, à son épaisseur', (l) => {
  const deux = [L('f', 1.95, 0.004, 1.95, l), L('g', 2.05, l, 2.05, -0.003)];
  for (const murs of [deux, [...deux, L('h', 1.95, l, 2.05, l)]]) {
    const b = bout([...piece, ...murs], l);
    expect(b).toHaveLength(1);
    expect(b[0].epaisseur).toBeCloseTo(0.1, 1);
  }
});
it('un seul trait de 20 cm : rien ne dit qu’il est vrai, il ne se dresse pas', () => {
  expect(bout([...piece, L('f', 2, 0.004, 2, 0.2)], 0.2)).toHaveLength(0);
});
/** Deux joues écartées de 30 à 45 cm : une saillie (gaine, coffre) dont la face manque. La dresser en trait plein inventerait un mur massif. */
it.each([0.3, 0.38, 0.45])('deux joues écartées de %s m : ce n’est pas un bout de cloison, aucun trait épais', (e) => {
  const murs = releveSoude([...piece, L('f', 2 - e / 2, 0.004, 2 - e / 2, 0.22), L('g', 2 + e / 2, 0.22, 2 + e / 2, -0.003)], []).walls;
  expect(murs.filter((w) => (w.epaisseur ?? 0) >= 0.25 && Math.hypot(w.a.x - w.b.x, w.a.z - w.b.z) < 0.4)).toHaveLength(0);
});
