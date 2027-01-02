/**
 * UNE CLOISON TRACÉE EN DEUX FOIS RESTE UNE CLOISON.
 *
 * Constat (02/01/2027) : tracée de 2 m puis prolongée de 1 m, 3,50 tapé. « Une
 * cloison coupe ce mur en deux », et rien ne la coupait ; la carte restait à 2,95.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';
import { longueurCotee, roomParts } from '../src/geometry/floorplan';

const st = () => useScanStore.getState();
const mot = () => useAstuce.getState().courante?.texte ?? '';
const lue = (id: string) => longueurCotee(st().walls, st().walls.find((w) => w.id === id)!, roomParts(st().walls, st().rooms));
const plan = () => JSON.stringify([st().walls, st().rooms]);

beforeEach(() => {
  useAstuce.setState({ courante: null, file: [] });
  st().commencerAuClavier();
  st().poserUnePiece(5, 4, 'Séjour');
});

it('3,50 tapé : un seul mur de 3,50, sans un mot, et un seul « Annuler »', () => {
  const un = st().addWallBetween({ x: 2.9, z: 0 }, { x: 2.9, z: 2 })!;
  const murs = st().walls.length;
  // Comme au doigt : le second morceau part du bout du premier, et reste un mur à lui.
  const deux = { ...st().walls.find((w) => w.id === un)!, id: 'suite', a: { x: 2.9, z: 2 }, b: { x: 2.9, z: 3 } };
  useScanStore.setState({ walls: [...st().walls, deux], rooms: st().rooms.map((r) => ({ ...r, wallIds: [...(r.wallIds ?? []), 'suite'] })) });
  const avant = plan();
  st().setWallLength(un, 3.5, { auNu: false });
  expect(mot()).toBe('');
  expect(st().walls).toHaveLength(murs);
  expect(lue(un)).toBeCloseTo(3.5, 2);
  st().undo();
  expect(plan()).toBe(avant);
});

it('le refend de l’exemple, où la cloison du séjour arrive vraiment : le mot reste', () => {
  st().ouvrirExemple();
  useAstuce.setState({ courante: null, file: [] });
  st().setWallLength('refend', 4.5);
  expect(lue('refend')).toBeLessThan(4.4);
  expect(mot()).toContain('m en tout : une cloison coupe ce mur en deux.');
});
