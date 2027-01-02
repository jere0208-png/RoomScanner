/**
 * « RÉPÉTER » VA JUSQU'AU BOUT DU MUR, PUIS DIT POURQUOI IL S'ARRÊTE — liste des
 * impasses, lot 3 (02/01/2027) : au bout, il glissait les copies entre les
 * précédentes, puis se cachait ou se taisait. Au bouton, puis sur les logements
 * prêts et des relevés au hasard, graine écrite.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { WallElevation } from '../src/components/WallElevation';
import { FIXTURES, faceX, fromFaceX, motDuMurPlein, overlaps, PAS_SERIE, placeRepetee, wallFace, type Fixture } from '../src/geometry/electrical';
import { segLength, wallQuadsOf, type WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { hasard, PRETS, RELEVES } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
let heure = 1e12;
beforeEach(() => void jest.spyOn(Date, 'now').mockImplementation(() => (heure += 5000)));
let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  jest.restoreAllMocks();
});
const faceDe = (f: Fixture) => {
  const mur = st().walls.find((w) => w.id === f.wallId)!;
  return wallFace(mur, wallQuadsOf(st().walls).get(mur.id), f.side);
};
const X = (f: Fixture) => faceX(faceDe(f), f.along);

describe('au bouton, sur un mur de quatre mètres', () => {
  const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1' });
  it.each([0.2, 0.3, 0.6, 1.1])('au pas de %s m : régulière, jusqu’aux deux bouts, puis le mot', (pas) => {
    st().reset();
    useScanStore.setState({
      walls: [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 4), mur('s', 4, 4, 0, 4), mur('o', 0, 4, 0, 0)],
      rooms: [{ id: 'r1', name: 'Séjour', floor: null }] as never,
      fixtures: [1, 1 + pas].map((along, i) => ({ id: `p${i}`, kind: 'prise', wallId: 'n', along, height: 0.25, side: 1 })),
    });
    const Mur = () => {
      const [sel, setSel] = React.useState<string | null>('p1');
      return <WallElevation wallId="n" selectedId={sel} onSelect={setSel} onClose={() => {}} />;
    };
    act(() => void (arbre = TestRenderer.create(<Mur />)));
    act(() => arbre!.root.findAll((n) => typeof n.props.onLayout === 'function' && typeof n.type !== 'string')[0].props.onLayout({ nativeEvent: { layout: { width: 390, height: 380 } } }));
    const encore = () => act(() => arbre!.root.findAll((n) => typeof n.props.onPress === 'function' && n.props.accessibilityLabel === 'Répéter', { deep: false })[0].props.onPress());
    let avant = 0;
    for (let i = 0; i < 40 && st().fixtures.length !== avant; i++) {
      avant = st().fixtures.length;
      encore();
    }
    const xs = st().fixtures.map(X).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeCloseTo(pas, 6);
    const [w, len] = [FIXTURES.prise.w, faceDe(st().fixtures[0]).len];
    expect([xs[0] < pas + w / 2, len - xs[xs.length - 1] < pas + w / 2]).toEqual([true, true]);
    expect(JSON.stringify(arbre!.toJSON())).toContain(`Mur plein à ${Math.round(pas * 100)}\u00a0cm d’écart.`);
  });
});

const PLANS: [string, () => void][] = [
  ...Object.entries(PRETS),
  ...Object.entries(RELEVES).flatMap(([n, f]) => [1, 2, 3].map((g): [string, () => void] => [`${n}, graine ${g}`, () => f(g, g * 13)])),
];
it('une autre prise à l’autre bout du mur ne fait pas une série : on repart au pas ordinaire, sans « Mur plein à 396 cm »', () => {
  const face = { largeur: FIXTURES.prise.w, longueur: 4.93, hauteur: 0.25, occupe: [], pleins: [] };
  expect(placeRepetee({ ...face, x0: 0.44, serie: [4.72] })).toBeCloseTo(0.44 + PAS_SERIE, 6);
  expect(motDuMurPlein(0.44, [4.72])).toBe('Mur plein à 60\u00a0cm d’écart.');
  // Deux écarts égaux : c'en est une, on la tient.
  expect(placeRepetee({ ...face, longueur: 4, x0: 2, serie: [0.2, 3.8] })).toBeNull();
  // À ce pas, il reste de la place : deux mètres, comme la personne l'a montré.
  expect(placeRepetee({ ...face, x0: 2.4, serie: [0.4] })).toBeCloseTo(4.4, 6);
});

it.each(PLANS)('%s : sur chaque mur, portes et fenêtres comprises, jamais plus serré que le pas', (_nom, ouvrir) => {
  ouvrir();
  const h = hasard(11);
  for (const w of st().walls.filter((x) => segLength(x) > 1)) {
    useScanStore.setState({ fixtures: [] });
    const pas = 0.25 + h() * 0.6;
    const un = st().addFixture('prise', w.id, segLength(w) * h());
    if (!un) continue;
    st().addFixture('tableau', w.id, segLength(w) * h(), st().fixtures[0].side, 0.25);
    let id: string | null = un;
    const premier = st().repeterFixture(un);
    if (premier) {
      // La personne règle le deuxième : c'est lui qui donne le pas.
      const f = st().fixtures.find((x) => x.id === un)!;
      st().moveFixture(premier, fromFaceX(faceDe(f), X(f) + pas), f.height);
      st().rangerLAppareil?.(premier);
      id = premier;
    }
    const serie = () => st().fixtures.filter((f) => f.kind === 'prise').map(X).sort((a, b) => a - b);
    const ecart = (xs: number[]) => xs.slice(1).reduce((m, x, i) => Math.min(m, x - xs[i]), Infinity);
    const mini = ecart(serie());
    for (let i = 0; i < 60 && id; i++) id = st().repeterFixture(id);
    expect([w.id, id]).toEqual([w.id, null]);
    expect([w.id, ecart(serie()) >= Math.min(mini, 0.3) - 1e-6]).toEqual([w.id, true]);
    const l = st().fixtures.map((f) => ({ x: X(f), y: f.height, kind: f.kind }));
    const tableau = l.find((f) => f.kind === 'tableau');
    if (tableau) expect([w.id, l.filter((f) => f.kind === 'prise' && f.y === l[0].y && overlaps(f, tableau)).length]).toEqual([w.id, 0]);
  }
});
