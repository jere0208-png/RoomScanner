/**
 * UNE CLOISON QUI DÉPASSE LES FAÇADES COUPE QUAND MÊME LA PIÈCE — tracée de
 * 30 cm dehors à 30 cm dehors, elle traversait les deux murs sans y faire de
 * coin : le plan gardait une seule pièce.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import { roomParts, segLength, type Pt } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const P = (x: number, z: number): Pt => ({ x, z });
const aires = () => roomParts(st().walls, st().rooms).map((p) => (expect(p.surface?.exact).toBe(true), Number(p.surface!.area.toFixed(2)))).sort((a, b) => b - a);
const sejour = () => {
  st().reset();
  st().commencerAuClavier();
  st().addRoomBox(5, 4, 'Séjour');
};
const GESTES: [string, (a: Pt, b: Pt) => void][] = [
  ['« Cloison »', (a, b) => void st().addWallBetween(a, b)],
  ['« Tracer des murs »', (a, b) => void st().poserLeTrace([a, b], { ferme: false })],
];
describe.each(GESTES)('%s', (_nom, tracer) => {
  it.each([[0, 4], [-0.3, 4.3], [-0.6, 4.7], [-0.6, 4], [0, 5], [-1.5, 5.5]])('de %s à %s : deux pièces, comme pile aux murs', (z0, z1) => {
    sejour();
    tracer(P(3, 0), P(3, 4));
    const juste = aires();
    expect(juste).toHaveLength(2);
    sejour();
    const avant = st().walls;
    tracer(P(3, z0), P(3, z1));
    expect(aires()).toEqual(juste);
    // Ce qui dépasse reste où on l'a tracé.
    const sur = st().walls.filter((w) => Math.abs(w.a.x - 3) < 1e-6 && Math.abs(w.b.x - 3) < 1e-6);
    expect(sur.reduce((t, w) => t + segLength(w), 0)).toBeCloseTo(z1 - z0, 1);
    expect(st().walls.filter((w) => segLength(w) < 0.02)).toEqual([]);
    st().undo();
    expect(st().walls).toEqual(avant);
  });

  it('en travers d’un refend déjà là : quatre pièces', () => {
    sejour();
    tracer(P(3, 0), P(3, 4));
    tracer(P(0, 2), P(5, 2));
    expect(aires()).toHaveLength(4);
  });

  it('par un coin de trois murs déjà là : il ne s’en fait pas un second', () => {
    sejour();
    tracer(P(3, 0), P(3, 2));
    tracer(P(0, 2), P(5, 2));
    expect(aires()).toHaveLength(3);
    expect(st().walls.filter((w) => segLength(w) < 0.05)).toEqual([]);
  });

  it('de biais, les deux bouts dehors', () => {
    sejour();
    tracer(P(1.5, -0.5), P(3.5, 4.6));
    expect(aires()).toHaveLength(2);
  });
});
