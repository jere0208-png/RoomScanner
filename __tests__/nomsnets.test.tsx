/**
 * AU REPOS, AUCUN MOT N'EST FAIT D'UN AGRANDISSEMENT ET D'UNE RÉDUCTION.
 *
 * Le patron, sur son iPhone 15 Pro (31/12/2026) : « en zoomant, sur un nom de
 * pièces, celui-ci devient illisible ». Le nom était à la bonne taille, mais une
 * vue l'agrandissait et la suivante le réduisait d'autant : l'iPhone rangeait
 * l'image entre les deux, trop petite. Nos bancs lisaient la taille finale ;
 * ici, on lit chaque étage.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { StyleSheet } from 'react-native';
import { Svg } from 'react-native-svg';
import { act, type ReactTestInstance } from 'react-test-renderer';
import { EtiquetteDuPlan, MiseAuNet } from '../src/components/EtiquetteDuPlan';
import { useScanStore } from '../src/store/scanStore';
import { encreDe, etagesDuMot } from '../tools/epreuves/feuille';
import { monterLePlan } from '../tools/epreuves/motsDuPlan';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
let demonter: (() => void) | null = null;
afterEach(() => {
  demonter?.();
  demonter = null;
});
const papiers = (r: ReactTestInstance) =>
  r.findAll((n) => n.type === (EtiquetteDuPlan as unknown)).map((n) => ({ mots: String(n.props.mots).replace(/\n/g, ' / '), svg: n.findAllByType(Svg)[0] }));
const deTravers = (r: ReactTestInstance) =>
  papiers(r).flatMap(({ mots, svg }) => {
    const e = etagesDuMot(svg);
    return e.some((x) => Math.abs(x.seule - 1) > 0.01 || Math.abs(x.cumulee - 1) > 0.01) ? [`${mots} : ${e.map((x) => x.seule.toFixed(2)).join(' × ')}`] : [];
  });
const poser = () => act(() => jest.advanceTimersByTime(3000));

describe.each([['en lecture', false], ['en Édition', true]] as const)('%s', (_, editable) => {
  it('de ×1 à ×5, tourné, et retour : chaque vue au-dessus d’un mot vaut 1', () => {
    const { r, doigts, demonter: d } = monterLePlan({ editable, showCeiling: true, showFixtures: true });
    demonter = d;
    poser();
    expect(papiers(r).length).toBeGreaterThan(8);
    expect(deTravers(r)).toEqual([]);
    for (const [k, a] of [[1.6, 0], [1.7, 0.02], [1.8, -0.01], [0.6, 0.5], [0.5, 0], [0.5, 0]]) {
      doigts.pincer(k, a)();
      poser();
      expect(deTravers(r)).toEqual([]);
    }
  });
});

it('au lâcher, le mot a déjà sa taille ; au net, il ne change ni de place ni de taille', () => {
  const { r, doigts, demonter: d } = monterLePlan({ editable: false });
  demonter = d;
  poser();
  doigts.pincer(3)();
  const vu = () => papiers(r).map(({ mots, svg }) => `${mots} ${encreDe(svg.children[0] as ReactTestInstance).toFixed(3)}`).sort();
  const cumul = () => papiers(r).map(({ svg }) => etagesDuMot(svg).pop()!.cumulee);
  expect(cumul().every((x) => Math.abs(x - 1) < 0.01)).toBe(true);
  act(() => jest.advanceTimersByTime(230));
  const avant = vu();
  poser();
  expect(vu()).toEqual(avant);
  expect(deTravers(r)).toEqual([]);
});

it('un mot ne s’agrandit qu’en largeur et en hauteur : `scale`, qui agrandit aussi en profondeur, le fait aplatir', () => {
  const { r, doigts, demonter: d } = monterLePlan({ editable: false });
  demonter = d;
  doigts.pincer(3)();
  const vues = papiers(r).flatMap(({ svg }) => {
    const l: string[] = [];
    for (let a = svg.parent; a && a.props.testID !== 'mots-du-plan'; a = a.parent) l.push(...((StyleSheet.flatten(a.props.style)?.transform ?? []) as unknown as object[]).flatMap(Object.keys));
    return l;
  });
  expect(vues).toContain('scaleX');
  expect(vues).not.toContain('scale');
});

it('les choses du mot déjà choisi, distances et mur, sont au net aussi', () => {
  act(() => useScanStore.getState().ouvrirExemple());
  const lit = useScanStore.getState().objects.find((o) => /lit/.test(o.id))!.id;
  const { r, doigts, demonter: d } = monterLePlan({ editable: true, selectedObjectId: lit, showObjectDims: true } as never);
  demonter = d;
  doigts.pincer(3.5)();
  poser();
  expect(deTravers(r)).toEqual([]);
});

describe('la mise au net', () => {
  it('attend que les doigts soient partis, et n’en refait que quelques-uns par image', () => {
    const net = new MiseAuNet();
    let faits = 0;
    net.tenir();
    for (let i = 0; i < 20; i++) net.demander(() => faits++);
    jest.advanceTimersByTime(5000);
    expect(faits).toBe(0);
    net.lacher();
    jest.advanceTimersByTime(200);
    expect(faits).toBe(0);
    jest.advanceTimersByTime(60);
    expect(faits).toBe(6);
    net.tenir();
    jest.advanceTimersByTime(5000);
    expect(faits).toBe(6);
    net.lacher();
    jest.advanceTimersByTime(1000);
    expect(faits).toBe(20);
  });
  it('un mot parti entre-temps ne se refait pas', () => {
    const net = new MiseAuNet();
    let faits = 0;
    net.demander(() => faits++)();
    jest.advanceTimersByTime(5000);
    expect(faits).toBe(0);
  });
});
