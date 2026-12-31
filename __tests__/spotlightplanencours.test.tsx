/**
 * UN PLAN TOUCHÉ DANS LA RECHERCHE DE L'IPHONE, APP FERMÉE, ET UN RELEVÉ
 * INTERROMPU QUI ATTEND — deux règles se suivent : on lit d'abord le disque,
 * puis on range le plan en cours avant d'ouvrir l'autre. Rien ne se perd, rien
 * ne se demande.
 */
const mockDisque = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  // Un vrai disque met un instant : la demande arrive avant lui.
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
import { useUsage } from '../src/store/usage';
import { useAlerte } from '../src/ui/alerte';
import { useAstuce } from '../src/ui/astuce';

const st = () => useScanStore.getState();
const mur = (id: string, l: number) => ({ id, type: 'wall', a: { x: 0, z: 0 }, b: { x: l, z: 0 }, height: 2.5, yCenter: 1.25 });
const VIDE = { modelPath: null, rooms: [], openings: [], objects: [], fixtures: [], ceiling: [], photos: [] };
const plan = { id: 'p', name: 'Séjour', createdAt: 1, updatedAt: 1, walls: [mur('m', 4)], ...VIDE };

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});

const ouvrirDepuisSpotlight = async (brouillon: object) => {
  mockDisque.clear();
  mockDisque.set('roomscanner.index.v2', JSON.stringify(['p']));
  mockDisque.set('roomscanner.scan.v2.p', JSON.stringify(plan));
  mockDisque.set('echoplan.usage.v1', JSON.stringify({ modeElec: false }));
  NativeModules.RoomScanRaccourci = { prendre: jest.fn().mockResolvedValueOnce('ouvrir-plan:p').mockResolvedValue(null) };
  st().reset();
  useScanStore.setState({ saves: [], savesCharges: false, brouillon: null });
  useUsage.setState({ charge: false, modeElec: false, choisi: false });
  useAstuce.setState({ courante: null, file: [] });
  useAlerte.setState({ courante: null, file: [] });
  // Après `reset`, qui l'aurait effacé.
  await act(async () => { await Promise.resolve(); });
  mockDisque.set('roomscanner.brouillon.v1', JSON.stringify(brouillon));
  let t!: TestRenderer.ReactTestRenderer;
  await act(async () => { t = TestRenderer.create(<App />); });
  await act(async () => { await jest.advanceTimersByTimeAsync(3000); });
  return t;
};

it('le relevé interrompu se range dans « Mes plans », et le plan touché s’ouvre', async () => {
  const t = await ouvrirDepuisSpotlight({ at: 5_000, name: 'Visite', walls: [mur('v', 7)], ...VIDE });
  expect(useAlerte.getState().courante).toBeNull();
  expect([st().screen, st().currentSaveId, st().walls.map((w) => w.id)]).toEqual(['result', 'p', ['m']]);
  expect(st().brouillon).toBeNull();
  expect(st().saves.map((s) => [s.name, s.walls.map((w) => w.id)]).sort()).toEqual([['Séjour', ['m']], ['Visite', ['v']]]);
  await act(async () => t.unmount());
});

it('le relevé interrompu EST ce plan : il se reprend, avec ses retouches', async () => {
  const t = await ouvrirDepuisSpotlight({ at: 5_000, name: 'Séjour', saveId: 'p', walls: [mur('m', 4), mur('neuf', 2)], ...VIDE });
  expect(useAlerte.getState().courante).toBeNull();
  expect([st().screen, st().currentSaveId, st().walls.map((w) => w.id)]).toEqual(['result', 'p', ['m', 'neuf']]);
  expect(st().saves).toHaveLength(1);
  await act(async () => t.unmount());
});
