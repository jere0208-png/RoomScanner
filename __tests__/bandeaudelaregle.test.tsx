/**
 * LE BANDEAU « MESURER » TIENT SA PLACE.
 *
 * Il se pose au pied du plan, sur la ligne des outils, comme la carte d'un
 * mur ; mais lui seul ne les faisait pas s'effacer : un bout de « Dimensions »
 * dépassait dessous. Et sous sa pastille ronde, « Recommencer » se lisait
 * « Recomme… » : la borne d'une cellule est de 62 points. Le mot écrit est
 * court, la voix garde la phrase (voir `mot`, dans `StripBar`).
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { ResultScreen } from '../src/screens/ResultScreen';
import { Toolbar2D } from '../src/screens/result/ResultToolbar';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let t: TestRenderer.ReactTestRenderer;
beforeEach(() => {
  act(() => {
    useScanStore.getState().ouvrirExemple();
    t = TestRenderer.create(<ResultScreen />);
  });
});
afterEach(() => act(() => t.unmount()));

const bouton = (nom: string) => t.root.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function')[0];
/** Les outils du bas : visibles et touchables ? */
const outils = () => {
  const cadre = t.root.findAllByType(View).filter((n) => n.findAllByType(Toolbar2D).length > 0).pop()!;
  return { opacite: StyleSheet.flatten(cadre.props.style).opacity ?? 1, doigt: cadre.props.pointerEvents };
};

it('les outils s’effacent sous la règle, et reviennent avec sa croix', () => {
  expect(outils()).toEqual({ opacite: 1, doigt: 'box-none' });
  act(() => bouton('Mesurer').props.onPress());
  expect(outils()).toEqual({ opacite: 0, doigt: 'none' });
  act(() => bouton('Fermer la sélection').props.onPress());
  expect(outils()).toEqual({ opacite: 1, doigt: 'box-none' });
});

it('« Recommencer » se dit en entier, et s’écrit en un mot qui tient', () => {
  act(() => bouton('Mesurer').props.onPress());
  act(() => t.root.findAllByType(FloorplanEditor)[0].props.onRegleTap({ x: 1, z: 1 }, 0.1));
  expect(bouton('Recommencer')).toBeDefined();
  const mots = t.root.findAllByType(Text).map((n) => n.props.children);
  expect(mots).toContain('Effacer');
  expect(mots).not.toContain('Recommencer');
});
