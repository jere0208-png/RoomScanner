/**
 * CE QUI PASSE EN TROIS SECONDES SE DIT AUSSI.
 *
 * « Plan enregistré », « Recoin fermé sans porte… · C'est un placard » : ces
 * messages paraissent sans qu'on les demande et repartent seuls. VoiceOver
 * n'en disait pas un mot, et le bouton qu'ils portent disparaissait avant
 * qu'on ait pu le trouver au balayage.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { AccessibilityInfo } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { AstuceHote, DUREE_ASTUCE_ACTION, GLISSE_ASTUCE } from '../src/components/AstuceHote';
import { annoncer, oublierAnnonces } from '../src/ui/annoncer';
import { astuce, useAstuce } from '../src/ui/astuce';

const A11y = AccessibilityInfo as unknown as {
  isScreenReaderEnabled: jest.Mock;
  announceForAccessibilityWithOptions: jest.Mock;
};
const dites = () => A11y.announceForAccessibilityWithOptions.mock.calls.map((x) => x[0]);

let arbre: TestRenderer.ReactTestRenderer;
const monter = async (lecteur: boolean) => {
  A11y.isScreenReaderEnabled.mockImplementation(() => Promise.resolve(lecteur));
  await act(async () => {
    arbre = TestRenderer.create(<AstuceHote />);
  });
};

beforeEach(() => {
  jest.useFakeTimers();
  oublierAnnonces();
  A11y.announceForAccessibilityWithOptions.mockClear();
});
afterEach(() => {
  act(() => useAstuce.setState({ courante: null, file: [], retenue: false }));
  act(() => arbre.unmount());
  jest.useRealTimers();
});

it('un message se dit quand il paraît', async () => {
  await monter(true);
  act(() => astuce('Plan enregistré'));
  expect(dites()).toEqual(['Plan enregistré']);
});

it('avec le geste qu’il propose', async () => {
  await monter(true);
  act(() => astuce('Modifications non enregistrées', { action: { label: 'Enregistrer', faire: () => {} } }));
  expect(dites()).toEqual(['Modifications non enregistrées. Enregistrer disponible.']);
});

it('une seule fois, même quand l’écran du plan l’a déjà dit', async () => {
  await monter(true);
  act(() => {
    astuce('Mur retiré.', { action: { label: 'Annuler', faire: () => {} } });
    annoncer('Mur retiré. Annuler disponible.');
  });
  expect(dites()).toEqual(['Mur retiré. Annuler disponible.']);
});

it('celui qui attend son tour se tait jusque-là', async () => {
  await monter(true);
  act(() => useAstuce.getState().retenir(true));
  act(() => astuce('Plan enregistré'));
  expect(dites()).toEqual([]);
  act(() => useAstuce.getState().retenir(false));
  expect(dites()).toEqual(['Plan enregistré']);
});

it.each([
  [true, true],
  [false, false],
])('VoiceOver = %s : le bouton reste le temps de le trouver', async (lecteur, encoreLa) => {
  await monter(lecteur);
  act(() => astuce('Modifications non enregistrées', { action: { label: 'Enregistrer', faire: () => {} } }));
  act(() => {
    jest.advanceTimersByTime(DUREE_ASTUCE_ACTION + GLISSE_ASTUCE * 2 + 200);
  });
  expect(useAstuce.getState().courante !== null).toBe(encoreLa);
});
