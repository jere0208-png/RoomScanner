/**
 * UN COIN RESTÉ OUVERT SE FERME AUSSI À L'ÉTAGE ET SUR UN RELEVÉ COMPLÉTÉ.
 *
 * RoomPlan rend souvent un coin dont les deux murs s'arrêtent chacun à 20 cm
 * de l'angle. Le premier scan (`finalize`) les prolonge jusqu'à leur
 * rencontre (`joindreLesCoins`) ; l'étage et la pièce ajoutée ne le faisaient
 * pas : le même relevé, juste au rez-de-chaussée, perdait sa chambre de 12 m²
 * dès qu'il arrivait par un autre chemin.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { niveauDe, roomParts } from '../src/geometry/floorplan';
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

/** Les surfaces des pièces FERMÉES du niveau, de la plus grande à la plus petite. */
const aires = (n: number) =>
  roomParts(
    st().walls.filter((w) => niveauDe(w) === n),
    st().rooms.filter((r) => niveauDe(r) === n),
  )
    .filter((p) => p.surface?.exact)
    .map((p) => p.surface!.area)
    .sort((a, b) => b - a);

const SEJOUR: S[] = [[0, 0, 5, 0], [5, 0, 5, 4], [5, 4, 0, 4], [0, 4, 0, 0]];
const T = 0.2;
/** La chambre de 3 × 4, de l'autre côté d'une cloison de 10 cm : son coin nord-est est ouvert. */
const CHAMBRE: S[] = [[5.1, 0, 8.1 - T, 0], [8.1, T, 8.1, 4], [8.1, 4, 5.1, 4], [5.1, 4, 5.1, 0]];

beforeEach(() => st().reset());

it('le témoin : relevés d’une traite, le séjour et la chambre y sont', () => {
  st().finalize(releve([...SEJOUR, ...CHAMBRE]));
  const a = aires(0);
  expect(a).toHaveLength(2);
  expect(a[1]).toBeCloseTo(12, 1);
});

it('à l’étage, la chambre est là aussi', () => {
  st().finalize(releve(SEJOUR));
  st().finalizeEtage(releve([...SEJOUR, ...CHAMBRE]), 1);
  const a = aires(1);
  expect(a).toHaveLength(2);
  expect(a[0]).toBeCloseTo(20, 1);
  expect(a[1]).toBeCloseTo(12, 1);
});

it('et quand on complète le relevé', () => {
  st().finalize(releve(SEJOUR));
  st().finalizeMerge(releve([...SEJOUR, ...CHAMBRE], { passages: 2 }));
  const a = aires(0);
  expect(a).toHaveLength(2);
  expect(a[0]).toBeCloseTo(20, 1);
  expect(a[1]).toBeCloseTo(12, 1);
});
