/**
 * MEUBLER DEPUIS UNE FICHE OUVERTE AU TOUCHER. L'Édition ne tenait qu'au meuble
 * touché : la fiche du suivant fermée, elle s'en allait avec la séance de
 * meublage, et le catalogue ne rouvrait plus où l'on en était. Un doigt sur la
 * rangée d'outils la gardait ; VoiceOver, qui n'en pose pas, non.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import { Rect } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { catalogItem } from '../src/geometry/catalogue';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';
import { ResultScreen } from '../src/screens/ResultScreen';
import { Toolbar2D } from '../src/screens/result/ResultToolbar';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let arbre: TestRenderer.ReactTestRenderer;
beforeEach(() => {
  act(() => {
    useUsage.setState({ modeElec: false });
    useScanStore.getState().reset();
    useScanStore.getState().ouvrirExemple();
    arbre = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of arbre.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 520 } } });
  });
});
afterEach(() => act(() => arbre.unmount()));

const plan = () => arbre.root.findByType(FloorplanEditor).props;
const catalogue = () => arbre.root.findByType(FurnitureSheet).props;
const toucher = (dit: (p: Record<string, unknown>) => boolean) =>
  act(() => arbre.root.findAll((x) => x.type === (Rect as unknown) && typeof x.props.onPress === 'function' && dit(x.props))[0].props.onPress());
const toucherLeLit = () => toucher((p) => /^Meuble Lit/.test(String(p.accessibilityLabel)));
const fermer = () => toucher((p) => p.x === 0 && p.y === 0 && p.fill === 'transparent' && p.width === 390);
/** Le bouton, sans doigt sur la rangée : comme VoiceOver l'active. */
const meubler = () => act(() => arbre.root.findByType(Toolbar2D).props.onFurniture());

it('un meuble ajouté depuis un meuble touché : sa fiche fermée, la séance continue', () => {
  toucherLeLit();
  meubler();
  act(() => catalogue().onPick(catalogItem('lavabo')!));
  fermer();
  expect(plan().editable).toBe(true);
  meubler();
  // Le catalogue rouvre où l'on en était.
  expect(catalogue().familleConseillee).toBe('Salle d’eau');
});

it('le catalogue refermé sans rien poser : on relit, comme avant', () => {
  toucherLeLit();
  meubler();
  act(() => catalogue().onClose());
  fermer();
  expect(plan().editable).toBe(false);
});
