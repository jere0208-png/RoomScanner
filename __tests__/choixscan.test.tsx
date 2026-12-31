/**
 * L'ARRIVAGE — ce que le magasin garde d'un scan qui vient de finir : le compte
 * des meubles détectés. Il n'ouvre plus de fenêtre (voir `finelecsansfenetre`) :
 * il dit au plan que l'installation n'est pas encore posée.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import type { ObjectData, SurfaceData } from 'react-native-room-scan';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
beforeEach(() => jest.advanceTimersByTime(2000));

/* Un mur tel que RoomPlan le livre — le même gabarit que scanStore.test. */
const surface = (
  id: string,
  cx: number,
  cz: number,
  length: number,
  alongZ = false,
): SurfaceData => ({
  id,
  type: 'wall',
  length,
  height: 2.5,
  transform: alongZ
    ? [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, cx, 1.25, cz, 1]
    : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, cx, 1.25, cz, 1],
});

const boite = (p: string, x: number, z: number, w: number, h: number) => [
  surface(`${p}n`, x + w / 2, z, w),
  surface(`${p}s`, x + w / 2, z + h, w),
  surface(`${p}w`, x, z + h / 2, h, true),
  surface(`${p}e`, x + w, z + h / 2, h, true),
];

const meuble = (id: string, x: number, z: number): ObjectData => ({
  id,
  category: 'storage',
  width: 0.8,
  height: 0.8,
  depth: 0.8,
  transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0.4, z, 1],
});

describe('le magasin, en fin de scan', () => {
  it('retient son arrivage : le compte des meubles détectés', () => {
    useScanStore.setState({ saves: [], objects: [], arrivage: null });
    useScanStore.getState().finalize({
      modelPath: '/tmp/scan.usdz',
      surfaces: boite('a', 0, 0, 4, 3),
      objects: [meuble('o1', 1, 1), meuble('o2', 2.5, 1.5)],
    });
    expect(useScanStore.getState().arrivage).toEqual({ meubles: 2 });
    useScanStore.getState().oublierArrivage();
    expect(useScanStore.getState().arrivage).toBeNull();
  });

  it('ne retient rien d’un scan vide', () => {
    useScanStore.setState({ saves: [], arrivage: null });
    useScanStore.getState().finalize({
      modelPath: '/tmp/vide.usdz',
      surfaces: [],
      objects: [],
    });
    expect(useScanStore.getState().arrivage).toBeNull();
  });

  it('sait retirer tous les meubles', () => {
    useScanStore.setState({ saves: [], arrivage: null });
    useScanStore.getState().finalize({
      modelPath: '/tmp/scan.usdz',
      surfaces: boite('a', 0, 0, 4, 3),
      objects: [meuble('o1', 1, 1)],
    });
    expect(useScanStore.getState().objects).toHaveLength(1);
    useScanStore.getState().retirerMeubles();
    expect(useScanStore.getState().objects).toHaveLength(0);
  });
});
