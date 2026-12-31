/**
 * LE FILET QUI NE PEUT PAS S'ÉCRIRE — lecture « robustesse ».
 *
 * En mode Électricité, rien ne s'enregistre tout seul : le brouillon est seul
 * à garder le travail. Stockage plein, son échec se taisait, et l'app fermée
 * emportait tout.
 */
const mockDisque = new Map<string, string>();
/** Les clés que le stockage refuse d'écrire. */
let mockRefus: (cle: string) => boolean = () => false;
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    if (mockRefus(k)) throw new Error('disque plein');
    mockDisque.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockDisque.delete(k);
  }),
}));

import { resetPersistCache, useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import type { WallSeg } from '../src/geometry/floorplan';

const BROUILLON = 'roomscanner.brouillon.v1';
const st = () => useScanStore.getState();
const mur = (id: string, x: number): WallSeg => ({
  id, type: 'wall', a: { x: 0, z: 0 }, b: { x, z: 0 }, height: 2.5, yCenter: 1.25, roomId: 'r1',
});
const souffler = () => jest.advanceTimersByTimeAsync(3000);

beforeEach(() => {
  jest.useFakeTimers();
  mockDisque.clear();
  mockRefus = () => false;
  resetPersistCache();
  useUsage.setState({ modeElec: true });
  st().reset();
  useScanStore.setState({ saves: [], choixGarde: null, brouillon: null, panne: null });
});
afterEach(() => jest.useRealTimers());

describe('un filet qui rate le dit', () => {
  /** On change le plan, et le filet s'écrit. */
  const retoucher = async (x: number) => {
    useScanStore.setState({ walls: [mur('m', x)], currentSaveId: null, dirty: true });
    st().ecrireBrouillon();
    await souffler();
  };

  it('une fois, pas toutes les trente secondes', async () => {
    mockRefus = (k) => k === BROUILLON;
    await retoucher(4);
    expect(st().panne?.message).toMatch(/pas pu être gardés/);
    st().oublierPanne();
    await retoucher(5);
    await retoucher(6);
    expect(st().panne).toBeNull();
  });

  it('la place revenue, puis reperdue : il le redit', async () => {
    mockRefus = (k) => k === BROUILLON;
    await retoucher(4);
    st().oublierPanne();
    mockRefus = () => false;
    await retoucher(5);
    expect(JSON.parse(mockDisque.get(BROUILLON)!).walls[0].b.x).toBe(5);
    expect(st().panne).toBeNull();
    mockRefus = (k) => k === BROUILLON;
    await retoucher(6);
    expect(st().panne).toBeTruthy();
  });

  it('un filet qui s’écrit ne dit rien', async () => {
    await retoucher(4);
    expect(st().panne).toBeNull();
  });
});
