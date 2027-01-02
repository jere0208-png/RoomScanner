/**
 * UN MUR POSÉ LE LONG D'UN REFEND N'EN FAIT QU'UN AVEC LUI (choix 77).
 *
 * 4,50 m tapés pour un mur posé sur un refend de 3,60 : il restait deux murs
 * l'un sur l'autre, ou le mur neuf prenait la place du refend et le séjour
 * passait de 20,36 à 19,11 m². C'est le refend qui reste, avec ses portes, ses
 * prises et les meubles qu'on y a mis ; il s'allonge de ce qui manque.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { pointOnSeg, roomParts, segLength, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { superposes } from '../tools/epreuves/superposes';

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number, plus: Partial<WallSeg> = {}): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...plus,
});
const aires = () => roomParts(st().walls, st().rooms).map((p) => [st().rooms.find((r) => r.id === p.roomId)?.name, p.surface?.exact, p.surface?.area.toFixed(2)]);
const ou = (wallId: string, along: number): Pt => {
  const w = st().walls.find((x) => x.id === wallId)!;
  const L = segLength(w);
  return { x: w.a.x + ((w.b.x - w.a.x) * along) / L, z: w.a.z + ((w.b.z - w.a.z) * along) / L };
};
const porte = () => ({
  baies: st().openings.map((o) => [o.id, ...[o.a.x, o.a.z, o.b.x, o.b.z].map((v) => v.toFixed(3))].join(' ')).sort(),
  prises: st().fixtures.map((f) => [f.id, ou(f.wallId, f.along).x.toFixed(2), ou(f.wallId, f.along).z.toFixed(2)].join(' ')).sort(),
  meubles: st().objects.map((o) => [o.id, o.transform[12].toFixed(3), o.transform[14].toFixed(3)].join(' ')).sort(),
});
const contenu = () => JSON.stringify([st().walls, st().openings, st().rooms, st().fixtures, st().objects], (_, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v));

/** Une pièce de 8 × 6, un refend de 3,60 à bout libre en son milieu, sa porte, ses prises des deux côtés, un meuble contre lui. */
const grande = (sens: 1 | -1, ecart: number, long: number, plus: Partial<WallSeg> = {}) => {
  st().reset();
  const x = 5 + ecart;
  useScanStore.setState({
    screen: 'result', dirty: true, niveauCourant: 0,
    walls: [
      mur('n1', 0, 0, 5, 0), mur('n2', 5, 0, 8, 0), mur('e', 8, 0, 8, 6), mur('s', 8, 6, 0, 6), mur('o', 0, 6, 0, 0), mur('refend', 5, 0, 5, 3.6, { deuxFaces: true }),
      sens === 1 ? mur('neuf', x, 0, x, long, plus) : mur('neuf', x, long, x, 0, plus),
    ],
    openings: [{ ...mur('porte', 5, 1, 5, 1.83, { height: 2.04, yCenter: 1.02 }), type: 'door' }] as never,
    rooms: [{ id: 'r', name: 'Séjour', floor: null, wallIds: ['n1', 'n2', 'e', 's', 'o', 'refend'] }] as never,
    fixtures: [
      { id: 'p1', kind: 'prise', wallId: 'refend', along: 3, height: 0.3, side: 1 },
      { id: 'p2', kind: 'prise', wallId: 'refend', along: 0.5, height: 0.3, side: -1 },
    ] as never,
    objects: [{ id: 'biblio', category: 'storage', modele: 'biblio', roomId: 'r', width: 0.8, depth: 0.3, height: 1.8, transform: [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 4.77, 0.9, 2.6, 1] }] as never,
    ceiling: [], photos: [],
  });
};

describe.each([['dans un sens', 1], ['dans l’autre', -1]] as const)('un refend de 3,60 à bout libre, le mur posé dessus %s', (_s, sens) => {
  it.each([[0, 2], [0, 3.6], [0.03, 3], [-0.03, 3.6], [0, 0.8]])('écart %s, long de %s m : 4,50 tapé ne laisse qu’un mur de 4,50', (ecart, long) => {
    grande(sens, ecart, long);
    const [plan, avant, tailles] = [contenu(), porte(), aires()];
    st().setWallLength('neuf', 4.5);
    const la = st().walls.filter((w) => Math.abs(w.a.x - 5) < 0.2 && Math.abs(w.b.x - 5) < 0.2);
    expect(la.map((w) => [w.id, segLength(w).toFixed(3)])).toEqual([['refend', '4.500']]);
    expect(la[0].a.x).toBeCloseTo(5, 6);
    expect(st().walls).toHaveLength(6);
    expect(superposes(st().walls)).toEqual([]);
    expect(porte()).toEqual(avant);
    expect(aires().map((a) => a.slice(0, 2))).toEqual(tailles.map((a) => a.slice(0, 2)));
    st().undo();
    expect(contenu()).toBe(plan);
  });
});

it('la porte et la prise que portait le mur posé passent au refend', () => {
  grande(1, 0.02, 3);
  useScanStore.setState({
    openings: [...st().openings, { ...mur('sienne', 5.02, 2.1, 5.02, 2.9, { height: 2.04, yCenter: 1.02 }), type: 'door' }] as never,
    fixtures: [...st().fixtures, { id: 'p3', kind: 'prise', wallId: 'neuf', along: 2, height: 0.3, side: 1 }] as never,
  });
  st().setWallLength('neuf', 4.5);
  expect(st().walls).toHaveLength(6);
  expect(st().fixtures.find((f) => f.id === 'p3')!.wallId).toBe('refend');
  const s = st().openings.find((o) => o.id === 'sienne')!;
  for (const p of [s.a, s.b]) expect(pointOnSeg(p, { x: 5, z: 0 }, { x: 5, z: 4.5 }).dist).toBeLessThan(1e-6);
});

it.each([0, 0.03])('dans l’exemple (écart %s) : aucune surface ne change, les portes et les prises restent', (ecart) => {
  st().ouvrirExemple();
  useScanStore.setState({ walls: [...st().walls, mur('neuf', 5 + ecart, 0, 5 + ecart, 3)] });
  const [plan, avant, tailles, n] = [contenu(), porte(), aires(), st().walls.length];
  st().setWallLength('neuf', 4.5);
  expect(st().walls.some((w) => w.id === 'neuf')).toBe(false);
  expect(st().walls).toHaveLength(n - 1);
  expect(superposes(st().walls)).toEqual([]);
  expect(aires()).toEqual(tailles);
  expect(porte()).toEqual(avant);
  st().undo();
  expect(contenu()).toBe(plan);
});

it('un vrai doublage, à dix centimètres, reste un mur à lui', () => {
  grande(1, 0.12, 2);
  st().setWallLength('neuf', 3);
  expect(segLength(st().walls.find((w) => w.id === 'neuf')!)).toBeCloseTo(3, 3);
  expect(segLength(st().walls.find((w) => w.id === 'refend')!)).toBeCloseTo(3.6, 6);
});
