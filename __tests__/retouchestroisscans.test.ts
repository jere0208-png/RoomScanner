/**
 * CE QU'ON A RÉGLÉ RESTE RÉGLÉ, AU TROISIÈME SCAN AUSSI.
 *
 * Le passage suivant respectait la retouche, puis la notait comme si l'iPhone
 * l'avait rendue : celui d'après la défaisait. Le canapé reprenait sa place, la
 * table retirée revenait (voir `Bruts`, dans `geometry/retouches`).
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import type { SurfaceData } from 'react-native-room-scan';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
/** Un identifiant de RoomPlan : le plan reconnaît à sa forme ce qui vient du relevé. */
const idDe = (court: string) => {
  const hex = [...court].map((x) => x.charCodeAt(0).toString(16)).join('').padEnd(12, '0').slice(0, 12);
  return `00000000-0000-4000-8000-${hex}`;
};
const surface = (id: string, type: string, [ax, az, bx, bz]: number[], h = 2.5, yc = 0): SurfaceData => {
  const L = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / L, (bz - az) / L];
  return { id: idDe(id), type, length: L, height: h, confidence: 'high', category: type,
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, yc, (az + bz) / 2, 1] } as unknown as SurfaceData;
};
const LOGEMENT = () => [
  ...[[0, 0, 8, 0], [8, 0, 8, 3], [8, 3, 0, 3], [0, 3, 0, 0]].map((m, i) => surface(`m${i}`, 'wall', m)),
  ...[0, 1, 2, 3].map((i) => surface(`f${i}`, 'window', [0.5 + 1.9 * i, 0, 1.7 + 1.9 * i, 0], 1.2, 0.2)),
];
const baie = (id: string) => st().openings.find((o) => o.id === idDe(id))!;

it('ce qu’on a réglé, retiré ou déplacé à la main le reste au troisième scan aussi', () => {
  const objects = ['sofa', 'table'].map((category, i) => ({
    id: idDe(category), category, width: 1, depth: 0.8, height: 0.8, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2 + 3 * i, -0.85, 1.5, 1],
  }));
  const D = (passages: number) => ({ modelPath: '', passages, surfaces: LOGEMENT(), objects }) as never;
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  st().finalize(D(1));
  const mur = st().walls[0].id;
  st().setWallHeight(mur, 2.2);
  st().setObjectCenter(idDe('sofa'), 1.6, 1.9);
  st().removeObject(idDe('table'));
  const place = () => st().objects.map((o) => [o.category, o.transform[12].toFixed(2), o.transform[14].toFixed(2)]);
  const range = place();
  expect(range).toHaveLength(1);
  st().toggleDetecteurOuverture(idDe('f1'));
  st().removeOpening(idDe('f3'));
  for (const passages of [2, 3, 4]) {
    st().finalizeMerge(D(passages));
    expect(place()).toEqual(range);
    expect(baie('f1').detecteur).toBe(true);
    expect(baie('f3')).toBeUndefined();
    expect(st().walls.find((w) => w.id === mur)?.height).toBeCloseTo(2.2, 3);
  }
});
