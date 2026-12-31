/**
 * LE COMPTEUR DU SCAN BAT SANS DÉBORDER.
 *
 * Le « +1 » bleu mordait le bord de la pastille, et le chiffre grossi touchait
 * son mot. Il bat toujours, dans sa place.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { CompteurVivant } from '../src/components/CompteurVivant';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const CHIFFRE = 15;
const ECART = 2;
const compteur = (n: number) => <CompteurVivant valeur={n} libelle="murs" actif styleValeur={{ fontSize: CHIFFRE }} />;

it('un mur de plus : le chiffre grossit sans rien ajouter, ni toucher son mot', () => {
  const vers = jest.spyOn(Animated, 'timing');
  let t!: TestRenderer.ReactTestRenderer;
  act(() => { t = TestRenderer.create(compteur(11)); });
  act(() => t.update(compteur(12)));
  const textes = t.root.findAllByType(Text);
  expect(textes.map((n) => String(n.props.children))).toEqual(['12', 'murs']);
  expect(textes.map((n) => StyleSheet.flatten(n.props.style as never) as { position?: string } | undefined).filter((s) => s?.position === 'absolute')).toEqual([]);
  // La pulsation reste : une seule montée, d'au moins un dixième.
  expect(vers).toHaveBeenCalledTimes(1);
  const taille = vers.mock.calls[0][1].toValue as number;
  expect(taille).toBeGreaterThan(1.1);
  // Deux chiffres de 0,6 fois leur corps, grossis par le milieu : la moitié du surplus va vers le mot.
  expect(((taille - 1) * 2 * 0.6 * CHIFFRE) / 2).toBeLessThan(ECART);
  vers.mockRestore();
  act(() => t.unmount());
});
