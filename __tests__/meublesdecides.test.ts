/**
 * QUAND LE NOM D'UN MEUBLE SE DÉCIDE : à la fin d'un scan, et à la première
 * ouverture d'un plan déjà fait. Jamais deux fois, et sans nouveau format de plan.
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
  multiGet: jest.fn(async (cles: string[]) => cles.map((k) => [k, mockDisque.get(k) ?? null] as const)),
}));

import type { ObjectData } from 'react-native-room-scan';
import { resetPersistCache, SCHEMA_PLAN, useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const boite = (n: number, category: string, x: number, z: number, [w, d, h]: number[], base = 0): ObjectData =>
  ({ id: uuid(n), category, width: w, depth: d, height: h, confidence: 'high', transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, base + h / 2, z, 1] }) as ObjectData;
const COMMODE = boite(1, 'storage', 1.2, 0.3, [1.3, 0.5, 0.85]);
const LIT = boite(2, 'bed', 2, 1.9, [1.6, 2, 0.5]);
const mur = (id: string, cx: number, cz: number, length: number, alongZ = false) => ({
  id, type: 'wall', length, height: 2.5, confidence: 'medium',
  transform: alongZ ? [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, cx, 1.25, cz, 1] : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, cx, 1.25, cz, 1],
});
const devines = (o: ObjectData[]) => o.filter((x) => x.category === 'storage').map((x) => x.devine);

beforeEach(() => {
  jest.useFakeTimers();
  mockDisque.clear();
  resetPersistCache();
  st().reset();
  useScanStore.setState({ saves: [], currentSaveId: null });
});
afterEach(() => jest.useRealTimers());

it('à la fin du scan, sur le plan ouvert et sur celui qui s’enregistre', () => {
  st().finalize({
    modelPath: '', objects: [COMMODE, LIT], sections: [], sols: [], trajet: [],
    surfaces: [mur('n', 2, 0, 4), mur('s', 2, 3, 4), mur('o', 0, 1.5, 3, true), mur('e', 4, 1.5, 3, true)],
  } as never);
  expect(devines(st().objects)).toEqual(['commodeLarge']);
  expect(devines(st().saves[0].objects)).toEqual(['commodeLarge']);
  // Le lit parti, la pièce renommée, le plan rouvert : toujours une commode.
  const id = st().currentSaveId!;
  useScanStore.setState({ saves: st().saves.map((s) => ({ ...s, objects: s.objects.filter((o) => o.category !== 'bed'), rooms: s.rooms.map((r) => ({ ...r, name: 'Cuisine' })) })) });
  st().reset();
  st().openSave(id);
  expect(devines(st().objects)).toEqual(['commodeLarge']);
});

it('un plan d’avant, déjà au format du jour : à sa première ouverture, et le même nom à chaque lancement', async () => {
  const w = (id: string, x0: number, z0: number, x1: number, z1: number) => ({ id, type: 'wall', a: { x: x0, z: z0 }, b: { x: x1, z: z1 }, height: 2.5, yCenter: 1.25 });
  const plan = {
    id: 'a', name: 'Maison', createdAt: 1, updatedAt: 1, modelPath: null, schema: SCHEMA_PLAN, openings: [],
    walls: [w('1', 0, 0, 4, 0), w('2', 4, 0, 4, 3), w('3', 4, 3, 0, 3), w('4', 0, 3, 0, 0)],
    rooms: [{ id: 'room-1', name: 'Chambre', floor: null, wallIds: ['1', '2', '3', '4'] }],
    // Le lit ne dit pas sa pièce : celle qui le contient.
    objects: [{ ...COMMODE, roomId: 'room-1' }, LIT],
  };
  mockDisque.set('roomscanner.scan.v2.a', JSON.stringify(plan));
  mockDisque.set('roomscanner.index.v2', JSON.stringify(['a']));
  for (let i = 0; i < 2; i++) {
    resetPersistCache();
    await st().loadSaves();
    expect(devines(st().saves[0].objects)).toEqual(['commodeLarge']);
  }
  expect(st().saves[0].schema).toBe(SCHEMA_PLAN);
});
