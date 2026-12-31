/**
 * « RESTAURER L'ACHAT » NE FAIT PAS PEUR — une lectrice de 68 ans : « est-ce
 * que ça va me faire payer ? ». Le mot est celui d'Apple, il reste ; une
 * phrase dessous, et la voix la dit aussi.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ProfilScreen } from '../src/screens/ProfilScreen';

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

const PHRASE = 'Déjà abonné : rien à repayer';

it('le profil dit, sous « Restaurer l’achat », que rien ne sera repayé', () => {
  act(() => {
    arbre = TestRenderer.create(<ProfilScreen />);
  });
  const rangee = arbre!.root.findAll(
    (n) => n.props?.accessibilityLabel === 'Restaurer l’achat' && typeof n.props?.onPress === 'function',
  )[0];
  const mots = rangee.findAllByType(Text).map((n) => n.props.children);
  expect(mots).toEqual(['Restaurer l’achat', PHRASE]);
  expect(rangee.props.accessibilityHint).toBe(PHRASE);
});
