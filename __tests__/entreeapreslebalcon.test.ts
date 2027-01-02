/**
 * UN LOGEMENT COMMENCÉ PAR SON BALCON A UNE ENTRÉE.
 *
 * Constat (02/01/2027) : Balcon ou Placard d'abord, puis le séjour. Il avait sa
 * porte vers eux, et le logement aucune porte vers le dehors.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { insidePoly, roomParts } from '../src/geometry/floorplan';

const st = () => useScanStore.getState();
/** Les pièces qu'une porte joint au dehors. */
const entrees = () => {
  const sols = roomParts(st().walls, st().rooms).map((p) => ({ nom: st().rooms.find((r) => r.id === p.roomId)!.name, pts: p.surface!.pts }));
  return st().openings.filter((o) => o.type !== 'window').flatMap((o) => {
    const l = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z);
    const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
    const la = [0.25, -0.25].map((k) => sols.find((s) => insidePoly({ x: m.x - ((o.b.z - o.a.z) / l) * k, z: m.z + ((o.b.x - o.a.x) / l) * k }, s.pts))?.nom);
    return la.includes(undefined) ? la.filter((n) => n) : [];
  });
};

it.each(['Balcon', 'Terrasse', 'Placard'])('%s, puis séjour, puis chambre : on entre par le séjour, et par lui seul', (premiere) => {
  st().commencerAuClavier();
  st().poserUnePiece(2, 1, premiere);
  st().poserUnePiece(5, 4, 'Séjour');
  expect(entrees()).toEqual(['Séjour']);
  st().poserUnePiece(3, 3, 'Chambre');
  expect(entrees()).toEqual(['Séjour']);
});

it('commencé par le séjour, rien ne change : une seule entrée', () => {
  st().commencerAuClavier();
  st().poserUnePiece(5, 4, 'Séjour');
  expect(entrees()).toEqual(['Séjour']);
  st().poserUnePiece(3, 1, 'Balcon');
  expect(entrees()).toEqual(['Séjour']);
});
