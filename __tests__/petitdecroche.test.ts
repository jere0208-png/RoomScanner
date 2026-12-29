/**
 * LE PETIT DÉCROCHÉ RELEVÉ RESTE SUR LE PLAN.
 *
 * Un doublage arrêté, une gaine : un retour de 6 à 16 cm entre deux coins.
 * La soudure des coins sait le respecter — deux bouts reliés par un mur sont
 * deux coins — mais seulement quand les bouts coïncident au dixième de
 * millimètre. Or un relevé ne les rend jamais ainsi : à 1 mm d'écart, les
 * deux coins du retour n'en faisaient plus qu'un, et le décroché s'aplatissait.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { roomParts, weldCorners, type WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';

type S = [number, number, number, number];
const st = () => useScanStore.getState();
const scanner = (murs: S[]) =>
  st().finalize({
    surfaces: murs.map(([ax, az, bx, bz], i) => {
      const L = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / L;
      const uz = (bz - az) / L;
      return {
        id: `mur-${i}`,
        type: 'wall',
        length: L,
        height: 2.5,
        confidence: 'high',
        transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, 1.25, (az + bz) / 2, 1],
      };
    }),
    objects: [],
  } as never);

/** Un tremblement rejouable, à ±`mm` millimètres. */
const trembler = (graine: number, mm: number) => {
  let g = graine * 7919 + 13;
  return (v: number) => {
    g = (g * 16807) % 2147483647;
    return v + ((g / 2147483647) * 2 - 1) * (mm / 1000);
  };
};
const contour = (pts: [number, number][]): S[] => pts.map((p, i) => [...p, ...pts[(i + 1) % pts.length]] as S);

/** Le z du mur couché qui passe à l'aplomb de `x`, du côté sud. */
const faceSud = (x: number) => {
  const zs = st()
    .walls.filter((w) => Math.abs(w.b.x - w.a.x) > 0.2 && Math.min(w.a.x, w.b.x) < x && Math.max(w.a.x, w.b.x) > x)
    .map((w) => w.a.z + ((x - w.a.x) / (w.b.x - w.a.x)) * (w.b.z - w.a.z));
  return Math.max(...zs);
};
const aire = () => roomParts(st().walls, st().rooms).find((p) => p.surface?.exact)?.surface?.area ?? 0;

const DECROCHE = (d: number) => contour([[0, 0], [5, 0], [5, 4 - d], [2, 4 - d], [2, 4], [0, 4]]);
const GAINE = contour([[0, 0], [5, 0], [5, 4], [3, 4], [3, 3.88], [2.4, 3.88], [2.4, 4], [0, 4]]);

beforeEach(() => st().reset());

describe('un décroché, les coins à un millimètre près', () => {
  it.each([0.06, 0.08, 0.12, 0.16])('de %s m garde sa profondeur', (d) => {
    for (let g = 1; g <= 8; g++) {
      const j = trembler(g, 1);
      scanner(DECROCHE(d).map((s) => s.map(j) as S));
      expect(Math.abs(faceSud(1) - faceSud(3.5) - d)).toBeLessThan(0.01);
      expect(aire()).toBeCloseTo(20 - 3 * d, 1);
    }
  });

  it('et la gaine de 60 × 12 aussi', () => {
    for (let g = 1; g <= 8; g++) {
      const j = trembler(g, 1);
      scanner(GAINE.map((s) => s.map(j) as S));
      expect(Math.abs(faceSud(1) - faceSud(2.7) - 0.12)).toBeLessThan(0.01);
      expect(Math.abs(faceSud(4) - faceSud(2.7) - 0.12)).toBeLessThan(0.01);
    }
  });
});

describe('ce que la soudure ne doit pas perdre pour autant', () => {
  const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
    id,
    type: 'wall',
    a: { x: ax, z: az },
    b: { x: bx, z: bz },
    height: 2.5,
    yCenter: 1.25,
  });

  it('un coin ouvert de 12 cm se referme toujours', () => {
    const [n, e] = weldCorners([mur('n', 0, 0, 3.92, 0), mur('e', 4, 0.09, 4, 3)]);
    expect(n.b).toEqual(e.a);
  });

  it('des coins déjà joints ne bougent pas d’un bit', () => {
    // Des nombres sans écriture binaire exacte : une moyenne les décalerait.
    const murs = [mur('n', 0.1, 0.2, 5.1, 0.2), mur('r', 5.1, 0.2, 5.1, 0.3), mur('e', 5.1, 0.3, 9.7, 0.3)];
    const r = weldCorners(murs, 0.03);
    expect(r.map((w) => [w.a, w.b])).toEqual(murs.map((w) => [w.a, w.b]));
  });
});
