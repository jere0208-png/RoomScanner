/**
 * AUCUN MOT DU PLAN N'EST AGRANDI EN PROFONDEUR.
 *
 * Le patron, sur son iPhone 15 Pro (31/12/2026) : « en zoomant, sur un nom de
 * pièces, celui-ci devient illisible ». Le nom avait la bonne taille : une vue
 * l'agrandissait, la suivante le réduisait d'autant. Mais `scale` agrandit aussi
 * en profondeur, et deux vues qui le font l'une dans l'autre sont, pour iOS, un
 * décor en trois dimensions : il range le mot dans une image sans finesse. Le
 * navigateur redessine et ne le montre pas ; ici, on lit chaque vue. L'œil, lui,
 * est sur l'iPhone simulé : `tools/pincer-simulateur`.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { StyleSheet } from 'react-native';
import { Svg } from 'react-native-svg';
import { act, type ReactTestInstance } from 'react-test-renderer';
import { EtiquetteDuPlan } from '../src/components/EtiquetteDuPlan';
import { useScanStore } from '../src/store/scanStore';
import { monterLePlan } from '../tools/epreuves/motsDuPlan';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
let demonter: (() => void) | null = null;
afterEach(() => {
  demonter?.();
  demonter = null;
});

/** Pour chaque mot : ce que portent les vues au-dessus de lui, et combien agrandissent en profondeur. */
const vuesDesMots = (r: ReactTestInstance) =>
  r
    .findAll((n) => n.type === (EtiquetteDuPlan as unknown))
    .map((n) => {
      const dansLeMot: string[] = [];
      for (let a = n.findAllByType(Svg)[0].parent; a && a.props.testID !== 'mots-du-plan'; a = a.parent)
        dansLeMot.push(...((StyleSheet.flatten(a.props.style)?.transform ?? []) as unknown as object[]).flatMap(Object.keys));
      return { mots: String(n.props.mots).replace(/\n/g, ' / '), dansLeMot };
    });
const enProfondeur = (r: ReactTestInstance) => vuesDesMots(r).filter((v) => v.dansLeMot.includes('scale')).map((v) => v.mots);

describe.each([['en lecture', false], ['en Édition', true]] as const)('%s', (_, editable) => {
  it('de ×1 à ×5, tourné, et retour : au lâcher et au repos', () => {
    const { r, doigts, demonter: d } = monterLePlan({ editable, showCeiling: true, showFixtures: true });
    demonter = d;
    expect(vuesDesMots(r).length).toBeGreaterThan(8);
    expect(vuesDesMots(r).every((v) => v.dansLeMot.includes('scaleX') && v.dansLeMot.includes('scaleY'))).toBe(true);
    expect(enProfondeur(r)).toEqual([]);
    for (const [k, a] of [[1.6, 0], [1.7, 0.02], [1.8, -0.01], [0.6, 0.5], [0.5, 0], [0.5, 0]]) {
      doigts.pincer(k, a)();
      expect(enProfondeur(r)).toEqual([]);
      act(() => jest.advanceTimersByTime(3000));
      expect(enProfondeur(r)).toEqual([]);
    }
  });
});

it('les distances d’un meuble choisi aussi', () => {
  act(() => useScanStore.getState().ouvrirExemple());
  const lit = useScanStore.getState().objects.find((o) => /lit/.test(o.id))!.id;
  const { r, doigts, demonter: d } = monterLePlan({ editable: true, selectedObjectId: lit, showObjectDims: true } as never);
  demonter = d;
  doigts.pincer(3.5)();
  expect(enProfondeur(r)).toEqual([]);
});
