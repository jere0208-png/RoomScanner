/**
 * UN PLAN TOUCHÉ DANS LA RECHERCHE DE L'IPHONE, APP FERMÉE — lecture
 * « robustesse » : la demande arrivait avant que la bibliothèque soit lue, et
 * l'app répondait « Ce plan n'est plus sur ce téléphone ».
 */
const mockDisque = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  // Un vrai disque met un instant : c'est là que la demande passait devant.
  getItem: jest.fn(async (k: string) => {
    await new Promise((r) => setTimeout(r, 5));
    return mockDisque.get(k) ?? null;
  }),
  setItem: jest.fn(async (k: string, v: string) => {
    mockDisque.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockDisque.delete(k);
  }),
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
import { useAstuce } from '../src/ui/astuce';

const st = () => useScanStore.getState();
const mur = { id: 'm', type: 'wall', a: { x: 0, z: 0 }, b: { x: 4, z: 0 }, height: 2.5, yCenter: 1.25, roomId: 'r1' };
const plan = { id: 'p', name: 'Séjour', createdAt: 1, updatedAt: 1, modelPath: null, rooms: [], walls: [mur], openings: [], objects: [] };

// L'app montée garde des minuteurs : vrais, ils sonneraient une fois l'épreuve finie.
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});

it.each([
  ['p', 'result', undefined],
  ['parti', 'home', 'Ce plan n’est plus sur ce téléphone.'],
])('« %s » : on se retrouve sur « %s »', async (id, ecran, mot) => {
  mockDisque.clear();
  mockDisque.set('roomscanner.index.v2', JSON.stringify(['p']));
  mockDisque.set('roomscanner.scan.v2.p', JSON.stringify(plan));
  NativeModules.RoomScanRaccourci = { prendre: jest.fn(async () => `ouvrir-plan:${id}`) };
  st().reset();
  useScanStore.setState({ saves: [], savesCharges: false, brouillon: null });
  useAstuce.setState({ courante: null, file: [] });
  let t!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    t = TestRenderer.create(<App />);
  });
  // À part : l'app ne démarre (ses effets) qu'à la sortie du premier `act`.
  await act(async () => {
    await jest.advanceTimersByTimeAsync(400);
  });
  expect(st().screen).toBe(ecran);
  if (ecran === 'result') expect(st().currentSaveId).toBe('p');
  expect(useAstuce.getState().courante?.texte).toBe(mot);
  await act(async () => t.unmount());
});
