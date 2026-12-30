/**
 * LE PROFIL PARLE COMME L'ACCUEIL — mêmes gestes, mêmes dessins.
 *
 * Relevé du juge de la cohérence : « Poser une question » était une bulle
 * pleine sur le profil et un point d'interrogation à l'accueil ; « Mes
 * plans », quatre carrés ici et un dossier là-bas.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { IconeAccueil } from '../src/components/IconeAccueil';
import { ProfilScreen } from '../src/screens/ProfilScreen';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';
import { GESTES } from '../src/ui/mots';

let t: TestRenderer.ReactTestRenderer;
const monter = (n: React.ReactElement) => act(() => {
  t = TestRenderer.create(n);
});
beforeEach(() => {
  jest.useFakeTimers();
  useAccountStore.setState({ charge: true, compte: null, invite: true, pro: false } as never);
  useScanStore.setState({ screen: 'profil', themePref: 'light', saves: [] } as never);
});
afterEach(() => {
  act(() => t.unmount());
  jest.useRealTimers();
});

it.each([
  [GESTES.aide, 'aide'],
  ['Mes plans', 'plans'],
])('« %s » porte sur le profil l’icône de l’accueil', (nom, quoi) => {
  monter(<ProfilScreen />);
  const bouton = t.root.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function')[0];
  expect(bouton.findByType(IconeAccueil).props.quoi).toBe(quoi);
});
