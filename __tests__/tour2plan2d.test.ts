/**
 * TOUR 2, PLAN 2D — la cloison qui bute au milieu d'un mur se cote de nu à
 * nu, et le contour fermé en tirant un coin fait sa pièce.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { longueurCotee, roomParts, type WallSeg } from '../src/geometry/floorplan';
import { libelleDuGeste } from '../src/store/libelleDuGeste';

const st = () => useScanStore.getState();
const cote = (w: WallSeg) => longueurCotee(st().walls, w, roomParts(st().walls, st().rooms));

/** Un séjour de 5,00 × 4,00 au nu ; rend sa boîte à l'axe. */
const sejour = () => {
  st().commencerAuClavier();
  st().addRoomLibre(5, 4, 'Séjour', { auNu: true });
  const pts = st().walls.flatMap((w) => [w.a, w.b]);
  return {
    x0: Math.min(...pts.map((p) => p.x)),
    x1: Math.max(...pts.map((p) => p.x)),
    z0: Math.min(...pts.map((p) => p.z)),
    z1: Math.max(...pts.map((p) => p.z)),
  };
};

it('une cloison qui part du milieu d’un mur se cote depuis sa face', () => {
  const b = sejour();
  const x = (b.x0 + b.x1) / 2;
  const demi = (b.z1 - b.z0 - 4) / 2; // demi-mur, de l'axe au nu
  expect(demi).toBeGreaterThan(0.02);
  const avant = new Set(st().walls.map((w) => w.id));
  st().addWallBetween({ x, z: b.z0 }, { x, z: b.z0 + demi + 3 }, { epaisseur: 0.07 });
  const neuf = st().walls.find((w) => !avant.has(w.id) && Math.abs(w.a.x - w.b.x) < 0.01)!;
  expect(cote(neuf)).toBeCloseTo(3, 2);
  // Et la cote tapée est celle qui se relit.
  st().setWallLength(neuf.id, 2.5, { auNu: true });
  expect(cote(st().walls.find((w) => w.id === neuf.id)!)).toBeCloseTo(2.5, 2);
});

it('tirer la cloison jusqu’au mur d’en face fait deux pièces, et un seul « Annuler » défait tout', () => {
  const b = sejour();
  const x = b.x0 + 2;
  st().addWallBetween({ x, z: b.z0 }, { x, z: b.z0 + 3 }, { epaisseur: 0.07 });
  const w = st().walls.find((m) => Math.abs(m.a.x - x) < 0.01 && Math.abs(m.b.x - x) < 0.01)!;
  const bout = w.a.z > w.b.z ? 'a' : 'b';
  const avant = JSON.stringify([st().walls, st().rooms]);
  expect(st().rooms).toHaveLength(1);
  // Un coin tiré sans rien fermer ne touche pas aux pièces.
  st().poserLeCoin(w.id, bout, { x, z: b.z0 + 2.5 });
  expect(st().rooms).toHaveLength(1);
  st().undo();
  st().poserLeCoin(w.id, bout, { x, z: b.z1 });
  expect(st().rooms).toHaveLength(2);
  expect(st().rooms.some((r) => r.name === 'Séjour')).toBe(true);
  st().undo();
  expect(JSON.stringify([st().walls, st().rooms])).toBe(avant);
});

it('« Annuler » nomme la copie d’un meuble, pas un déplacement', () => {
  expect(libelleDuGeste('copieMeuble:mb-1')).toBe('copie du meuble');
});
