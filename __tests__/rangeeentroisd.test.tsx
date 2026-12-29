/**
 * EN 3D, LA RANGÉE DU HAUT S'ESTIME AVEC TOUTES SES PASTILLES.
 *
 * « Vue de dessus » (retirée depuis) s'était ajoutée à la rangée sans entrer dans l'estimation
 * de sa largeur : en passant en 3D sur un téléphone de 375 ou 390 points, la
 * rangée se dessinait d'abord trop longue — « Visite » sous le bord gauche —,
 * puis se resserrait sous les yeux à la première mesure. L'estimation doit la
 * serrer AVANT toute mesure.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Dimensions, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

/** Le mot d'« Explorer » en 3D, avant qu'aucune vue ne se soit mesurée. */
function motSansMesure(width: number) {
  const ecran = { width, height: 844, scale: 3, fontScale: 1 };
  act(() => {
    Dimensions.set({ window: ecran, screen: ecran });
    useUsage.setState({ modeElec: false });
    useScanStore.getState().ouvrirExemple();
  });
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  const bouton = (nom: string) => t.root.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function')[0];
  const mot = () => bouton('Explorer').findAllByType(Text).map((x) => [].concat(x.props.children).join('')).join('');
  const en2D = mot();
  act(() => bouton('2D, passer en 3D').props.onPress());
  for (let k = 0; k < 10; k++) act(() => jest.advanceTimersByTime(200));
  const en3D = mot();
  act(() => t.unmount());
  return { en2D, en3D };
}

it('elle est serrée dès l’arrivée en 3D, et garde ses mots en 2D', () => {
  for (const l of [375, 390, 402]) expect([l, motSansMesure(l)]).toEqual([l, { en2D: 'Explorer', en3D: 'Visite' }]);
});
