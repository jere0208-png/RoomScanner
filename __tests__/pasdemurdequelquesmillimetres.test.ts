/**
 * UN MUR DÉCALÉ NE LAISSE PAS UN MUR DE CINQ MILLIMÈTRES — banc du hasard, graines
 * 5150231 et 88123477 : décalé de 51 cm vers un coin à 50,5, il s'arrêtait juste
 * avant et laissait là un bout de mur que personne ne voit ni ne touche.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import { roomParts, segLength, type Pt } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const pres = (p: Pt, x: number, z: number) => Math.hypot(p.x - x, p.z - z) < 1e-3;
/** Un séjour 5 × 4 et, dessous, une pièce dont le mur d'est dépasse de `saillie`. */
const marche = (saillie: number) => {
  st().reset();
  const w = (id: string, ax: number, az: number, bx: number, bz: number) => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 });
  const X = 5 + saillie;
  useScanStore.setState({
    walls: [w('n', 0, 0, 5, 0), w('e', 5, 0, 5, 4), w('s', 5, 4, 0, 4), w('o', 0, 4, 0, 0), w('pas', 5, 4, X, 4), w('e2', X, 4, X, 7), w('s2', X, 7, 0, 7), w('o2', 0, 7, 0, 4)] as never,
    rooms: [{ id: 'haut', name: 'Séjour', wallIds: ['n', 'e', 's', 'o'], floor: null }, { id: 'bas', name: 'Chambre', wallIds: ['s', 'pas', 'e2', 's2', 'o2'], floor: null }] as never,
  });
};
const courts = () => st().walls.filter((w) => segLength(w) < 0.01).map((w) => w.id);
const exactes = () => roomParts(st().walls, st().rooms).every((p) => p.surface?.exact);

it.each([
  [0.505, -0.51], [0.505, -0.5], [0.5, -0.495], [0.5, -0.509], [0.3, -0.3], [0.3, -0.2999],
])('marche de %s, décalée de %s : le mur s’aligne, sans bout', (saillie, d) => {
  marche(saillie);
  st().moveWall('e2', d, 0, false);
  expect(courts()).toEqual([]);
  const e2 = st().walls.find((w) => w.id === 'e2')!;
  expect([e2.a, e2.b].some((p) => pres(p, 5, 4))).toBe(true);
  // D'aplomb : on a posé le mur, pas tordu.
  expect(Math.abs(e2.a.x - e2.b.x)).toBeLessThan(1e-9);
  expect(exactes()).toBe(true);
});

it.each([[0.505, -0.3], [0.505, -0.48], [0.5, 0.2], [0.5, -0.9]])('marche de %s, décalée de %s : pile la cote demandée', (saillie, d) => {
  marche(saillie);
  st().moveWall('e2', d, 0, false);
  expect(st().walls.find((w) => w.id === 'e2')!.a.x).toBeCloseTo(5 + saillie + d, 6);
});

it('centimètre par centimètre, le mur passe le coin sans y rester collé', () => {
  marche(0.05);
  for (let i = 0; i < 12; i++) st().moveWall('e2', -0.01, 0, false);
  expect(st().walls.find((w) => w.id === 'e2')!.a.x).toBeLessThan(4.95);
  expect(courts()).toEqual([]);
});

it.each([0.004, 0.006, 0.009])('une longueur tapée à %s du coin reste celle qu’on a tapée', (reste) => {
  marche(0.505);
  const bas = st().walls.find((w) => w.id === 's2')!;
  const L = segLength(bas) - 0.505 + reste;
  st().setWallLength('s2', L);
  expect(segLength(st().walls.find((w) => w.id === 's2')!)).toBeCloseTo(L, 6);
});

it('un mur épaissi ne glisse pas vers le coin', () => {
  marche(0.012);
  const x = () => st().walls.find((w) => w.id === 'e2')!.a.x;
  const avant = x();
  st().moveWall('e2', -0.005, 0, false, 'epaisseur:e2');
  expect(x()).toBeCloseTo(avant - 0.005, 6);
});
