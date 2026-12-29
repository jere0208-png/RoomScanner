/**
 * LE PLACARD S'APPELLE « PLACARD » À TOUS LES NIVEAUX.
 *
 * Au premier scan, la niche fermée par une façade de placard porte son nom, et
 * la porte d'une pièce qu'on n'a pas relevée est marquée. À l'étage, ni l'un
 * ni l'autre ; sur un relevé complété, la niche redevenait « Pièce 2 ».
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { niveauDe } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';

type S = [number, number, number, number];
const st = () => useScanStore.getState();
const surface = (id: string, type: string, [ax, az, bx, bz]: S, h: number) => {
  const L = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / L;
  const uz = (bz - az) / L;
  return {
    id,
    type,
    length: L,
    height: h,
    confidence: 'high',
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, h / 2, (az + bz) / 2, 1],
  };
};
const PIECE: S[] = [[0, 0, 4, 0], [4, 0, 4, 3], [4, 3, 0, 3], [0, 3, 0, 0]];
const NICHE: S[] = [[2.2, 2.35, 4, 2.35], [2.2, 2.35, 2.2, 3]];
const murs = (l: S[]) => l.map((s, i) => surface(`mur-${i}`, 'wall', s, 2.5));
/** Une chambre et son placard : une façade de 1,50 m toute hauteur, et une porte vers une pièce non relevée. */
const avecPlacard = (plus: object = {}) =>
  ({
    surfaces: [
      ...murs([...PIECE, ...NICHE]),
      surface('facade', 'door', [2.35, 2.35, 3.85, 2.35], 2.4),
      surface('porte', 'door', [0.6, 0, 1.43, 0], 2.05),
    ],
    objects: [],
    portesVersNonReleve: ['porte'],
    ...plus,
  }) as never;
const sansPlacard = { surfaces: murs(PIECE), objects: [] } as never;

const noms = (n: number) => st().rooms.filter((r) => niveauDe(r) === n).map((r) => r.name);
const marquees = (n: number) => st().openings.filter((o) => niveauDe(o) === n && o.versNonReleve).length;

beforeEach(() => st().reset());

it('le témoin : au premier scan', () => {
  st().finalize(avecPlacard());
  expect(noms(0)).toContain('Placard');
  expect(marquees(0)).toBe(1);
});

it('à l’étage', () => {
  st().finalize(sansPlacard);
  st().finalizeEtage(avecPlacard(), 1);
  expect(noms(1)).toHaveLength(2);
  expect(noms(1)).toContain('Placard');
  expect(marquees(1)).toBe(1);
});

it('à l’étage d’un logement qui en a déjà un, sans deux fois le même nom', () => {
  st().finalize(avecPlacard());
  st().finalizeEtage(avecPlacard(), 1);
  expect(noms(1)).toContain('Placard 2');
});

it('sur un relevé qu’on complète', () => {
  st().finalize(sansPlacard);
  st().finalizeMerge(avecPlacard({ passages: 2 }));
  expect(noms(0)).toHaveLength(2);
  expect(noms(0)).toContain('Placard');
});
