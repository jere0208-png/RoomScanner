jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
import { duPlusPres } from '../src/components/FloorplanEditor';

/** L'ordre d'avant : toute la grille, triée d'un coup. */
function dUnCoup(b: { x: number; y: number; w: number; h: number }, c: { x: number; z: number }, pas: number) {
  const out: [number, number][] = [];
  for (let x = b.x + pas; x < b.x + b.w; x += pas) for (let z = b.y + pas; z < b.y + b.h; z += pas) out.push([x - c.x, z - c.z]);
  return out.sort((p, q) => Math.hypot(p[0], p[1]) - Math.hypot(q[0], q[1]));
}

const aPlat = (places: ReturnType<typeof duPlusPres>) => [...places].flatMap((couronne) => couronne.map((e) => [e[0], e[1]]));

it.each([
  ['au milieu', { x: 0, y: 0, w: 5, h: 4 }, { x: 2.5, z: 2 }],
  ['de côté', { x: -3.1, y: 2.2, w: 1.37, h: 6.03 }, { x: -2.9, z: 7 }],
  ['dehors', { x: 0, y: 0, w: 2, h: 2 }, { x: 5, z: 5 }],
  ['plus petite que le pas', { x: 0, y: 0, w: 0.04, h: 2 }, { x: 0, z: 1 }],
])('le même ordre que le tri entier, et deux fois de suite : %s', (_, b, c) => {
  const places = duPlusPres(b, c, 0.05);
  expect(aPlat(places)).toEqual(dUnCoup(b, c, 0.05));
  expect(aPlat(places)).toEqual(dUnCoup(b, c, 0.05));
});
