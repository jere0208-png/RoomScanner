/**
 * LA FENÊTRE DES MEUBLES TIENT DANS L'ÉCRAN, « SUR MESURE » OUVERT.
 *
 * Tour 5, finitions : sur un iPhone SE, ouvrir « Meuble sur mesure » poussait la
 * fenêtre hors de l'écran par les deux bouts. Le titre et la croix partaient en
 * haut : plus de sortie visible. Elle n'était bornée que clavier ouvert.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Dimensions, ScrollView, StyleSheet } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';

type Plat = { maxHeight?: number; flexShrink?: number };
const plat = (s: unknown): Plat => (StyleSheet.flatten(s as never) as Plat | undefined) ?? {};

it('la fenêtre est bornée à l’écran, clavier fermé, et la liste cède la place', () => {
  // L'écran d'un iPhone SE : le seul où la fenêtre débordait.
  jest.useFakeTimers();
  const vraie = Dimensions.get;
  jest.spyOn(Dimensions, 'get').mockImplementation((quoi) => ({ ...vraie.call(Dimensions, quoi), width: 375, height: 667 }));
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<FurnitureSheet visible quete="" onQuete={() => {}} onClose={() => {}} onPick={() => {}} />);
  });
  act(() => t.root.findAll((n) => n.props.accessibilityLabel === 'Meuble sur mesure' && !!n.props.onPress)[0].props.onPress());
  const liste = t.root.findAllByType(ScrollView).find((s) => !s.props.horizontal)!;
  expect(plat(liste.props.style).flexShrink).toBe(1);
  // La rangée des familles, elle, garde sa hauteur : elle s'écrasait avant la liste.
  const familles = t.root.findAllByType(ScrollView).find((s) => s.props.horizontal)!;
  expect(plat(familles.props.style).flexShrink).toBe(0);
  // La carte : le plus proche parent qui porte une hauteur maximale.
  let n = liste.parent;
  while (n && plat(n.props?.style).maxHeight === undefined) n = n.parent;
  const max = plat(n?.props?.style).maxHeight;
  expect(max).toBeGreaterThan(400);
  expect(max).toBeLessThan(667);
  act(() => t.unmount());
  jest.restoreAllMocks();
  jest.useRealTimers();
});
