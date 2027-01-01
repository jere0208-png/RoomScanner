/**
 * LE BLEU DES POIGNÉES EN SOMBRE — relevé du 1/01/2027. « Tourner » portait le
 * bleu clair dans la fiche et l'ancien, plus éteint, sur le plan : 3,2:1 pour
 * la même flèche, à deux centimètres l'une de l'autre.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { ObjectData } from 'react-native-room-scan';
import { Path } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import type { WallSeg } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { dark, light } from '../src/theme';
import { paletteTeintee } from '../src/ui/accents';
import { ICONE_TOURNER } from '../src/ui/iconesOuvertures';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r', deuxFaces: true,
});
const LIT = { id: 'lit', category: 'bed', width: 1.4, depth: 1.9, height: 0.5, roomId: 'r', transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2.5, 0.25, 2, 1] } as ObjectData;

it.each([['en sombre', true], ['en clair', false]] as [string, boolean][])('%s, la flèche et les bords tirables ont le bleu de la fiche', (_nom, sombre) => {
  const c = paletteTeintee(sombre ? dark : light, 'bleu', sombre ? 'sombre' : 'clair');
  act(() => {
    useScanStore.getState().ouvrirExemple();
    useScanStore.setState({
      themePref: sombre ? 'dark' : 'light', accentPref: 'bleu',
      walls: [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('w', 0, 4, 0, 0)],
      openings: [], fixtures: [], ceiling: [], photos: [], objects: [LIT], niveauCourant: 0,
      rooms: [{ id: 'r', name: 'Chambre', wallIds: ['n', 'e', 's', 'w'] }],
    } as never);
  });
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 800 } } });
  });
  act(() => t.root.find((n) => n.props.label === 'Édition' && typeof n.props.onPress === 'function').props.onPress());
  const plan = () => t.root.findByType(FloorplanEditor);
  const fleches = () => plan().findAllByType(Path).filter((p) => p.props.d === ICONE_TOURNER).map((p) => p.props.fill);
  /** Le filet des petits blancs qu'on tire : barres d'un meuble, coins d'un mur, rond qui tourne. */
  const filets = () =>
    plan().findAllByType(View).map((n) => StyleSheet.flatten(n.props.style) ?? {})
      .filter((s) => (s.width as number) <= 30 && (s.borderWidth as number) >= 1.5 && s.backgroundColor === c.surface).map((s) => s.borderColor);

  act(() => plan().props.onSelectObject('lit'));
  act(() => t.root.findAll((n) => n.props.accessibilityLabel === 'Mesures du meuble' && typeof n.props.onPress === 'function')[0].props.onPress());
  expect(fleches()).toEqual([c.bleuTexte]);
  expect(filets().length).toBeGreaterThan(1);
  expect(new Set(filets())).toEqual(new Set([c.bleuTexte]));
  act(() => plan().props.onSelectObject(null));
  act(() => plan().props.onSelectWall('n'));
  expect(fleches()).toEqual([c.bleuTexte]);
  // Le rond qui tourne et les deux coins.
  expect(filets().length).toBeGreaterThan(1);
  expect(new Set(filets())).toEqual(new Set([c.bleuTexte]));
  act(() => t.unmount());
});
