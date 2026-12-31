/**
 * UN MESSAGE DU PLAN NE SUIT PAS JUSQU'À L'ACCUEIL.
 *
 * « Annulé : étage refait » restait affiché sur l'accueil, où il ne parle de
 * rien. L'enregistrement et l'envoi au développeur, eux, valent partout.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { astuce, useAstuce } from '../src/ui/astuce';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
beforeEach(() => useAstuce.setState({ courante: null, file: [] }));
const dits = () => {
  const a = useAstuce.getState();
  return [a.courante, ...a.file].filter(Boolean).map((x) => x!.texte);
};

it('quitter le plan ne garde que ce qui vaut partout, dans l’ordre', () => {
  astuce('Annulé : étage refait');
  astuce('Rapport en route', { partout: true });
  astuce('Le plan était déjà d’équerre');
  astuce('Plan enregistré', { partout: true });
  useAstuce.getState().quitterLePlan();
  expect(dits()).toEqual(['Rapport en route', 'Plan enregistré']);
});

it('la flèche de retour du plan fait taire « Annulé : … »', () => {
  act(() => {
    useScanStore.getState().reset();
    useScanStore.getState().ouvrirExemple();
  });
  let t!: TestRenderer.ReactTestRenderer;
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  act(() => astuce('Annulé : étage refait'));
  expect(dits()).toContain('Annulé : étage refait');
  const retour = t.root.findAll((n) => n.props?.accessibilityLabel === 'Retour' && typeof n.props?.onPress === 'function')[0];
  act(() => retour.props.onPress());
  expect(useScanStore.getState().screen).not.toBe('result');
  expect(dits()).not.toContain('Annulé : étage refait');
  act(() => t.unmount());
});
