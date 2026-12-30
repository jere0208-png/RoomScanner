/**
 * L'ABONNEMENT N'A QU'UN TITRE.
 *
 * Relevé du juge de la cohérence : trois titres s'empilaient, « Abonnement »
 * dans l'en-tête, « Passer en », puis « EchoPlan Pro » ; et VoiceOver
 * annonçait le premier, pas celui qu'on lit en grand.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { EnTetePage } from '../src/components/EnTetePage';
import { PaywallScreen } from '../src/screens/PaywallScreen';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';

let t: TestRenderer.ReactTestRenderer;
const monter = (n: React.ReactElement) => act(() => {
  t = TestRenderer.create(n);
});
beforeEach(() => {
  jest.useFakeTimers();
  useAccountStore.setState({ charge: true, compte: null, invite: true, pro: false, paywallVisible: true } as never);
  useScanStore.setState({ themePref: 'light', saves: [] } as never);
});
afterEach(() => {
  act(() => t.unmount());
  jest.useRealTimers();
});

it('« Abonnement » n’a qu’un titre, et VoiceOver le lit en entier', () => {
  monter(<PaywallScreen />);
  expect(t.root.findByType(EnTetePage).props.titre).toBeUndefined();
  const titres = t.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'header');
  expect(titres.map((n) => n.props.accessibilityLabel)).toEqual(['Passer en EchoPlan Pro']);
});
