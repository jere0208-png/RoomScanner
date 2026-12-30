/**
 * « MEUBLER » DEPUIS L'ACCUEIL FAIT CE QUE FAIT « MEUBLER » DU PLAN — agent
 * « simplicité » : on arrivait en lecture, sans les flèches Annuler / Rétablir,
 * alors que le meuble se posait quand même. Et « Visiter » entre dans le plan.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { appartementExemple } from '../src/data/exemple';
import { ResultScreen } from '../src/screens/ResultScreen';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let t: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => t.unmount()));

const ouvrir = (geste: 'meubler' | 'visiter') => {
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T2', ...appartementExemple(), photos: [], gesteDOuverture: geste } as never);
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => jest.advanceTimersByTime(300));
};
const boutons = (nom: string) =>
  t.root.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function');

it('« Meubler » ouvre le catalogue en édition, « Annuler » dès le premier meuble', () => {
  ouvrir('meubler');
  expect(t.root.findByType(FurnitureSheet).props.visible).toBe(true);
  expect(boutons('Annuler')).toHaveLength(0);
  act(() => useScanStore.setState({ canUndo: true }));
  expect(boutons('Annuler').length).toBeGreaterThan(0);
  act(() => useScanStore.setState({ canUndo: false }));
  expect(boutons('Édition')).toHaveLength(0);
  expect(useScanStore.getState().gesteDOuverture).toBeNull();
});

it('« Visiter » n’ouvre ni catalogue ni édition', () => {
  ouvrir('visiter');
  expect(t.root.findByType(FurnitureSheet).props.visible).toBe(false);
  expect(boutons('Édition').length).toBeGreaterThan(0);
  expect(useScanStore.getState().gesteDOuverture).toBeNull();
});
