/**
 * LE MOT POUR QUITTER LA VISITE DIT OÙ L'ON ARRIVE — « Terminer » inquiétait
 * deux lecteurs neufs sur deux : « est-ce que ça ferme tout ? » (patron, 31/12).
 *
 * On entre par trois endroits et l'on ressort dans la vue d'où l'on vient :
 * « Retour au plan » serait faux depuis la 3D. « Maquette » n'est écrit nulle
 * part à l'écran : là, « Retour » suffit.
 */
jest.mock('react-native-room-scan', () => ({
  RoomScan: { isSupported: jest.fn(async () => true), viewModel: jest.fn(async () => false) },
  scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  laserEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  RoomScanView: 'RoomScanView',
  RoomScanCanvas: 'RoomScanCanvas',
  RoomScanVisite: 'RoomScanVisite',
  poserCameraDeVisite: jest.fn(() => true),
  poserOrbiteDeMaquette: jest.fn(() => true),
  poserLeveeDeMaquette: jest.fn(() => true),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { Exploration } from '../src/components/Exploration';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let t: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => t.unmount()));

const attendre = () => {
  for (let k = 0; k < 12; k++) act(() => jest.advanceTimersByTime(200));
};
const monter = (geste: 'visiter' | null) => {
  act(() => {
    useUsage.setState({ modeElec: false });
    useScanStore.getState().ouvrirExemple();
    useScanStore.setState({ screen: 'result', gesteDOuverture: geste });
    t = TestRenderer.create(<ResultScreen />);
  });
  attendre();
};
const boutons = (nom: string) => t.root.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function');
const toucher = (nom: string) => {
  act(() => boutons(nom)[0].props.onPress());
  attendre();
};
const vue = () => ['2D', '3D'].find((v) => boutons(v).some((b) => b.props.accessibilityState?.selected));
/** Le bouton qui quitte la visite, par son mot : le même pour l'œil, pour VoiceOver et pour la commande vocale. */
const quitter = (mot: string) => {
  const visite = t.root.findByType(Exploration);
  expect(visite.props.visible).toBe(true);
  const b = visite.findAll((n) => typeof n.props.onPress === 'function' && n.findAllByType(Text).some((x) => x.props.children === mot)).pop()!;
  expect(b.props.accessibilityLabel).toBe(mot);
  act(() => b.props.onPress());
  attendre();
  expect(t.root.findByType(Exploration).props.visible).toBe(false);
};

it('entré depuis le plan : « Retour au plan », et l’on y est', () => {
  monter(null);
  expect(vue()).toBe('2D');
  toucher('Visiter');
  quitter('Retour au plan');
  expect(vue()).toBe('2D');
});

it('entré depuis l’accueil : « Retour au plan », et c’est le plan qu’on trouve', () => {
  monter('visiter');
  quitter('Retour au plan');
  expect([useScanStore.getState().screen, vue()]).toEqual(['result', '2D']);
});

it('entré depuis la 3D : « Retour » seul, et l’on retrouve la 3D', () => {
  monter(null);
  toucher('3D');
  expect(vue()).toBe('3D');
  toucher('Visiter');
  quitter('Retour');
  expect(vue()).toBe('3D');
});
