/**
 * L'ÉTAGE SCANNÉ EST SUR LE DISQUE DÈS QU'IL EST AU PLAN — relevé du testeur
 * « robustesse » : en mode Électricité, vingt et une secondes entre l'arrivée
 * de l'étage et sa première écriture. Le premier scan, lui, s'écrit en une
 * demi-seconde. Un plantage dans l'intervalle, et tout l'étage est à refaire.
 */
const mockDisque = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    mockDisque.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockDisque.delete(k);
  }),
}));

import { niveauDe, type WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';

type S = [number, number, number, number];
const st = () => useScanStore.getState();
const releve = (murs: S[], plus: object = {}) =>
  ({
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
    ...plus,
  }) as never;

const RDC: S[] = [[0, 0, 8, 0], [8, 0, 8, 5], [8, 5, 0, 5], [0, 5, 0, 0]];
/** Le même étage, vu par une session partie de travers : il se redresse ensuite. */
const c = Math.cos(0.6);
const s = Math.sin(0.6);
const DE_TRAVERS = RDC.map(([ax, az, bx, bz]) => [ax * c - az * s, ax * s + az * c, bx * c - bz * s, bx * s + bz * c] as S);

const surLeDisque = () => {
  const brut = mockDisque.get('roomscanner.brouillon.v1');
  return brut ? (JSON.parse(brut).walls as WallSeg[]) : [];
};

beforeEach(async () => {
  st().reset();
  // Le ménage du brouillon part en différé : on le laisse finir.
  await new Promise((r) => setTimeout(r, 0));
  st().finalize(releve(RDC));
  await new Promise((r) => setTimeout(r, 700));
  mockDisque.clear();
});

it.each([
  ['d’équerre', RDC],
  ['de travers, une fois redressé', DE_TRAVERS],
])('un étage %s', (_nom, murs) => {
  st().finalizeEtage(releve(murs), 1);
  expect(st().walls.filter((w) => niveauDe(w) === 1).length).toBeGreaterThanOrEqual(4);
  expect(surLeDisque()).toEqual(JSON.parse(JSON.stringify(st().walls)));
});

it('un relevé complété', () => {
  st().finalizeMerge(releve([...RDC, [8, 0, 12, 0], [12, 0, 12, 5], [12, 5, 8, 5]], { passages: 2 }));
  expect(st().walls.length).toBeGreaterThan(4);
  expect(surLeDisque()).toEqual(JSON.parse(JSON.stringify(st().walls)));
});

it('une pièce posée à côté, quand l’iPhone a oublié les passages', () => {
  st().finalizeMerge(releve([[20, 0, 23, 0], [23, 0, 23, 3], [23, 3, 20, 3], [20, 3, 20, 0]], { passages: 1 }));
  expect(st().walls).toHaveLength(8);
  expect(surLeDisque()).toHaveLength(8);
});
