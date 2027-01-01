/**
 * « DIS SIRI, NOUVEAU RELEVÉ » PENDANT UN TRACÉ — même défaut que la flèche
 * Retour (voir `traceensortant`) : des coins posés ne sont pas encore des
 * murs, le plan se disait donc intact, et le raccourci partait scanner
 * par-dessus. Le mur se pose et se range, puis le scan part.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
jest.mock('../src/screens/HomeScreen', () => ({ HomeScreen: () => null }));
jest.mock('../src/screens/ResultScreen', () => ({ ResultScreen: () => null }));
jest.mock('../src/screens/SignInScreen', () => ({ SignInScreen: () => null }));
jest.mock('../src/screens/PaywallScreen', () => ({ PaywallScreen: () => null }));
jest.mock('../src/components/SurprisePro', () => ({ SurprisePro: () => null }));

import React from 'react';
import { NativeModules } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import App from '../App';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();

it.each([
  [2, 1],
  // Un seul coin n'est pas un mur : rien à garder.
  [1, 0],
])('%i coin(s) posé(s) : l’accueil, et %i plan rangé', async (n, ranges) => {
  NativeModules.RoomScanRaccourci = { prendre: jest.fn(async () => 'nouveau-releve') };
  useScanStore.setState({ saves: [] });
  st().commencerAuClavier();
  useScanStore.setState({
    traceEnCours: {
      coins: [{ x: 0, z: 0 }, { x: 4, z: 0 }].slice(0, n),
      accroches: [],
      aimant: true,
      epaisseur: 0.1,
    },
  });
  let t!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    t = TestRenderer.create(<App />);
  });
  await act(async () => {});
  expect(st().screen).toBe('home');
  expect(st().saves).toHaveLength(ranges);
  await act(async () => t.unmount());
});
