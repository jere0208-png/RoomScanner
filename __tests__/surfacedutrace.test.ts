/**
 * « PIÈCE TRACÉE : 35,93 m² » QUAND LE PLAN DIT 13,93 — la surface annoncée se
 * lisait avant que la pièce qu'on entoure ne lui soit retirée.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import { roomParts } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';

const st = () => useScanStore.getState();
const P = (x: number, z: number) => ({ x, z });
const dite = () => /Pièce tracée : ([\d,]+) m²/.exec(JSON.stringify(useAstuce.getState()))?.[1];
const auPlan = (id: string) => roomParts(st().walls, st().rooms).find((p) => p.roomId === id)!.surface!.area.toFixed(2).replace('.', ',');

it.each([
  ['à côté', [P(8, 0), P(11, 0), P(11, 4), P(8, 4)]],
  ['tout autour de la pièce', [P(-1, -1), P(7, -1), P(7, 6), P(-1, 6)]],
  ['autour, appuyée sur un côté', [P(0, 0), P(7, 0), P(7, 6), P(0, 6)]],
  ['dedans, dans un coin', [P(0, 0), P(2, 0), P(2, 2), P(0, 2)]],
  ['à cheval sur un mur', [P(3, 1), P(8, 1), P(8, 3), P(3, 3)]],
  ['en L autour', [P(5, 0), P(7, 0), P(7, 6), P(0, 6), P(0, 4), P(5, 4)]],
] as const)('%s : la surface dite est celle du plan', (_nom, coins) => {
  st().reset();
  useAstuce.setState({ courante: null, file: [] } as never);
  st().commencerAuClavier();
  st().addRoomBox(5, 4, 'Séjour');
  const r = st().poserLeTrace([...coins], { ferme: true, accroche: true });
  expect(r?.roomId).toBeTruthy();
  expect(dite()).toBe(auPlan(r!.roomId!));
});

it('la cloison tracée avant le tour : la surface dite n’est pas celle des deux pièces réunies', () => {
  st().reset();
  useAstuce.setState({ courante: null, file: [] } as never);
  st().commencerAuClavier();
  st().poserLeTrace([P(3, 0), P(3, 5)], { ferme: false });
  const r = st().poserLeTrace([P(0, 0), P(8, 0), P(8, 5), P(0, 5)], { ferme: true, accroche: false });
  expect(roomParts(st().walls, st().rooms)).toHaveLength(2);
  expect(dite()).toBe(auPlan(r!.roomId!));
});
