/**
 * LE « + » DE « MES PLANS » CRÉE UN DOSSIER, ET IL LE MONTRE — choix du patron,
 * 31/12/2026. Un « + » seul promettait un nouveau plan : on le touchait, et un
 * dossier vide apparaissait dans la liste.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Path } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { LibraryScreen } from '../src/screens/LibraryScreen';
import { useScanStore } from '../src/store/scanStore';

it('le bouton dessine un dossier et un petit « + », et crée un dossier', () => {
  jest.useFakeTimers();
  useScanStore.getState().reset();
  useScanStore.setState({
    screen: 'library',
    folders: [],
    saves: [{ id: 'a', name: 'Maison', createdAt: 1, updatedAt: 1, modelPath: '', rooms: [], walls: [], openings: [], objects: [], fixtures: [], photos: [], ceiling: [] }] as never,
  });
  let t!: TestRenderer.ReactTestRenderer;
  act(() => { t = TestRenderer.create(<LibraryScreen />); });
  const bouton = t.root.findAll((n) => n.props.accessibilityLabel === 'Nouveau dossier' && typeof n.props.onPress === 'function')[0];
  const traces = bouton.findAllByType(Path).map((n) => String(n.props.d));
  // Le dossier de l'accueil, son onglet compris, et la croix qui tient dedans.
  expect(traces).toHaveLength(1);
  expect(traces[0]).toMatch(/^M3 7a2\.5.*ZM12 10\.8v5\.4M9\.3 13\.5h5\.4$/);
  act(() => bouton.props.onPress());
  expect(useScanStore.getState().folders).toHaveLength(1);
  act(() => t.unmount());
  jest.useRealTimers();
});
