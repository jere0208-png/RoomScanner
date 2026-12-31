/**
 * LES CÔTÉS PAS VUS — ce que la page de fin de scan trace en tirets orange.
 * Un trait au mauvais endroit enverrait rescanner un mur qui n'existe pas :
 * quand rien ne dit où il passe, on n'en trace aucun.
 */
import type { WallSeg } from '../src/geometry/floorplan';
import { cotesManquants, type Cote } from '../src/geometry/manquants';

type T = [number, number, number, number, number?];
const murs = (l: T[]): WallSeg[] =>
  l.map(([ax, az, bx, bz, h = 2.5], i) => ({ id: `m${i}`, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: h, yCenter: h / 2 }) as WallSeg);
/** Un côté, au décimètre et sans sens de parcours. */
const dire = (l: Cote[]) =>
  l.map(({ a, b }) => [a, b].map((p) => `${(p.x + 0).toFixed(1)},${(p.z + 0).toFixed(1)}`.replace(/-0\.0/g, '0.0')).sort().join(' ')).sort();
const PIECE: T[] = [[0, 0, 4, 0], [4, 0, 4, 3], [4, 3, 0, 3], [0, 3, 0, 0]];

it('tout est fermé : rien', () => expect(cotesManquants(murs(PIECE))).toEqual([]));
it('un mur oublié : le voilà, d’un bout à l’autre', () => {
  expect(dire(cotesManquants(murs(PIECE.slice(0, 3))))).toEqual(['0.0,0.0 0.0,3.0']);
});
it('deux murs d’équerre : les deux autres', () => {
  expect(dire(cotesManquants(murs([PIECE[0], PIECE[3]])))).toEqual(['0.0,3.0 4.0,3.0', '4.0,0.0 4.0,3.0']);
});
it('deux murs face à face : les deux qui les relient', () => {
  expect(dire(cotesManquants(murs([PIECE[0], PIECE[2]])))).toEqual(['0.0,0.0 0.0,3.0', '4.0,0.0 4.0,3.0']);
});
it('la pièce d’à côté sans son fond : lui seul', () => {
  expect(dire(cotesManquants(murs([...PIECE, [4, 0, 9, 0], [9, 3, 4, 3]])))).toEqual(['9.0,0.0 9.0,3.0']);
});
it('un mur seul : du côté des meubles, et rien s’il n’y en a pas', () => {
  expect(cotesManquants(murs([PIECE[0]]))).toEqual([]);
  const l = cotesManquants(murs([PIECE[0]]), [{ x: 2, z: 1 }]);
  expect(l).toHaveLength(3);
  expect(l.every((c) => c.a.z >= -0.01 && c.b.z >= -0.01)).toBe(true);
});
it('un logement de biais : les traits suivent ses murs', () => {
  const c = Math.cos(0.4), s = Math.sin(0.4);
  const t = (x: number, z: number) => [x * c - z * s, x * s + z * c];
  const l = cotesManquants(murs([PIECE[0], PIECE[3]].map(([ax, az, bx, bz]) => [...t(ax, az), ...t(bx, bz)] as unknown as T)));
  const coin = t(4, 3);
  expect(l.some((k) => [k.a, k.b].some((p) => Math.hypot(p.x - coin[0], p.z - coin[1]) < 0.02))).toBe(true);
});
it('un muret de terrasse n’est pas un mur qui manque', () => {
  expect(cotesManquants(murs([...PIECE, [4, 0, 7, 0, 0.9], [7, 0, 7, 3, 0.9]]))).toEqual([]);
});
