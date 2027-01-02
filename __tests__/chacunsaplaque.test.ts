/**
 * UNE PRISE ET UN INTERRUPTEUR À LA MÊME HAUTEUR : CHACUN SA PLAQUE, côte à côte —
 * choix voté (02/01/2027). Deux du même genre (prise et prise, prise et RJ45 ou TV,
 * interrupteur et interrupteur) restent sous une plaque commune, quatre au plus. Les
 * plaques déjà réunies d'un plan enregistré ne changent pas.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import { ENTRAXE, FIXTURES, faceX, fromFaceX, overlaps, type Fixture, type FixtureKind } from '../src/geometry/electrical';
import { segLength } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { faceDe, malPoses, percee } from '../tools/epreuves/plaquesAuMur';
import { PRETS, RELEVES } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
let heure = 1e12;
beforeEach(() => void jest.spyOn(Date, 'now').mockImplementation(() => (heure += 5)));
afterEach(() => jest.restoreAllMocks());
const lui = (id: string) => st().fixtures.find((f) => f.id === id)!;
const X = (f: Fixture) => faceX(faceDe(st().walls, f), f.along);

const PLANS: [string, () => void][] = [
  ...Object.entries(PRETS),
  ...Object.entries(RELEVES).flatMap(([n, f]) => [1, 2].map((g): [string, () => void] => [`${n}, graine ${g}`, () => f(g, g * 13)])),
];
const PRISES: FixtureKind[] = ['prise', 'rj45', 'tv'];
const INTERS: FixtureKind[] = ['inter', 'va', 'poussoir', 'variateur', 'volet', 'interGeneral'];

it.each(PLANS)('%s : toutes les paires, glissées l’une sur l’autre à 1,10 m', (_nom, ouvrir) => {
  ouvrir();
  // Le plus long mur, loin de ses baies.
  const mur = st().walls.filter((w) => w.type === 'wall').sort((a, b) => segLength(b) - segLength(a)).find((w) => !st().openings.some((o) => percee(o, w))) ?? st().walls[0];
  const tous = [...PRISES, ...INTERS];
  for (const k1 of tous) {
    for (const k2 of tous) {
      useScanStore.setState({ fixtures: [], openings: [] });
      const a = st().addFixture(k1, mur.id, 1, 1, 1.1)!;
      const b = st().addFixture(k2, mur.id, 0.3, 1, 1.1)!;
      const avant = st().fixtures;
      const depuis = { x: X(lui(b)), y: 1.1 };
      heure += 5000;
      st().moveFixture(b, fromFaceX(faceDe(st().walls, lui(b)), X(lui(a)) + 0.02), 1.1);
      st().rangerLAppareil(b, { depuis });
      const memeGenre = PRISES.includes(k1) === PRISES.includes(k2);
      const ecart = Math.abs(X(lui(a)) - X(lui(b)));
      expect([k1, k2, !!lui(b).group && lui(b).group === lui(a).group]).toEqual([k1, k2, memeGenre]);
      if (memeGenre) expect(ecart).toBeCloseTo(ENTRAXE, 6);
      else {
        expect([k1, k2, overlaps({ x: X(lui(a)), y: 1.1, kind: k1 }, { x: X(lui(b)), y: lui(b).height, kind: k2 })]).toEqual([k1, k2, false]);
        // Juste à côté, pas à l'autre bout du mur, à la même hauteur.
        expect([ecart < (FIXTURES[k1].w + FIXTURES[k2].w) / 2 + 0.03, lui(b).height]).toEqual([true, 1.1]);
      }
      expect(malPoses(st(), st().fixtures)).toEqual([]);
      st().undo();
      expect(st().fixtures).toEqual(avant);
    }
  }
});

it('posé d’un appui sur l’autre : pareil', () => {
  PRETS.dessiné();
  const mur = st().walls.find((w) => segLength(w) > 4)!;
  st().addFixture('prise', mur.id, 2, 1, 1.1);
  st().addFixture('inter', mur.id, 2, 1, 1.1);
  expect(st().fixtures.map((f) => f.group)).toEqual([undefined, undefined]);
  expect(st().pendingJoin).toBeNull();
});

it('une plaque mêlée d’un plan enregistré reste entière ; ce qu’on glisse dessus va à côté', () => {
  PRETS.dessiné();
  const mur = st().walls.find((w) => segLength(w) > 4)!;
  const f = (id: string, kind: FixtureKind, along: number, group?: string): Fixture => ({ id, kind, wallId: mur.id, side: 1, along, height: 1.1, ...(group ? { group } : {}) });
  useScanStore.setState({ openings: [], fixtures: [f('a', 'inter', 2, 'g'), f('b', 'prise', 2 + ENTRAXE, 'g'), f('c', 'prise', 3.5), f('d', 'inter', 1)] });
  const plaque = () => [lui('a').group, lui('b').group, Math.abs(lui('b').along - lui('a').along).toFixed(4)];
  for (const id of ['c', 'd']) {
    const depuis = { x: X(lui(id)), y: 1.1 };
    heure += 5000;
    st().moveFixture(id, 2 + ENTRAXE / 2, 1.1);
    st().rangerLAppareil(id, { depuis });
    expect([id, lui(id).group, ...plaque()]).toEqual([id, undefined, 'g', 'g', ENTRAXE.toFixed(4)]);
  }
  // Déplacée, elle part d'un bloc.
  heure += 5000;
  st().moveFixture('a', 3.2, 1.1);
  st().rangerLAppareil('a');
  expect(plaque()).toEqual(['g', 'g', ENTRAXE.toFixed(4)]);
});
