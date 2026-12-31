/**
 * UN PLAN ENREGISTRÉ FINIT EN LIGNE, MÊME SI LE JOUR MÊME IL N'A PAS PU.
 *
 * Lecture « robustesse » : la montée ne tenait qu'à un minuteur de deux
 * secondes et à une file en mémoire. Enregistré sans réseau puis l'app
 * fermée, ou fait avant de prendre le Pro, le plan ne partait jamais.
 */
const mockDisque = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    mockDisque.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockDisque.delete(k);
  }),
}));

/** Le compte, en doublure : ce qu'il garde, et ce qu'on lui a envoyé. */
const mockEnLigne = new Map<string, number>();
const mockEnvois: string[] = [];
let mockReseau = true;
let mockPendantLEnvoi: (() => void) | null = null;
jest.mock('../src/net/coffrePlans', () => ({
  deposerPlan: jest.fn(async (_qui: unknown, p: { scan: string; maj: number }) => {
    mockEnvois.push(p.scan);
    mockPendantLEnvoi?.();
    if (!mockReseau) return false;
    mockEnLigne.set(p.scan, Math.max(p.maj, mockEnLigne.get(p.scan) ?? 0));
    return true;
  }),
  retirerPlan: jest.fn(async (_qui: unknown, scan: string) => {
    if (mockReseau) mockEnLigne.delete(scan);
    return mockReseau;
  }),
  catalogueDesPlans: jest.fn(async () =>
    mockReseau ? [...mockEnLigne].map(([scan, maj]) => ({ scan, nom: scan, maj, taille: 1 })) : null,
  ),
  reprendrePlan: jest.fn(async () => null),
}));

jest.mock('../src/screens/HomeScreen', () => ({ HomeScreen: () => null }));
jest.mock('../src/screens/ScanScreen', () => ({ ScanScreen: () => null }));
jest.mock('../src/screens/ResultScreen', () => ({ ResultScreen: () => null }));
jest.mock('../src/screens/LibraryScreen', () => ({ LibraryScreen: () => null }));
jest.mock('../src/screens/ExportScreen', () => ({ ExportScreen: () => null }));
jest.mock('../src/screens/CameraScreen', () => ({ CameraScreen: () => null }));
jest.mock('../src/screens/SignInScreen', () => ({ SignInScreen: () => null }));
jest.mock('../src/screens/PaywallScreen', () => ({ PaywallScreen: () => null }));
jest.mock('../src/components/SurprisePro', () => ({ SurprisePro: () => null }));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import App from '../App';
import { resetPersistCache, useScanStore, type SavedScan } from '../src/store/scanStore';
import { useAccountStore } from '../src/store/accountStore';

const st = () => useScanStore.getState();
const plan = (id: string, updatedAt = 1000, plus: Partial<SavedScan> = {}): SavedScan => ({
  id, name: id, createdAt: 1, updatedAt, modelPath: null,
  rooms: [], walls: [], openings: [], objects: [], ...plus,
});
const monter = () => st().mettreEnLigneCeQuiManque();

beforeEach(() => {
  mockDisque.clear();
  mockEnLigne.clear();
  mockEnvois.length = 0;
  mockReseau = true;
  mockPendantLEnvoi = null;
  resetPersistCache();
  useAccountStore.setState({ charge: true, compte: { id: 'c1', methode: 'email' } as never, jeton: 'j', pro: true });
  useScanStore.setState({ saves: [], savesCharges: true, envoiEnLigne: { enAttente: [], dernierEnvoi: null } });
});

it('ce qui manque en ligne et ce qui y est plus vieux montent ; le reste, non', async () => {
  mockEnLigne.set('vieux', 500).set('pareil', 1000).set('recent', 9000);
  useScanStore.setState({ saves: ['neuf', 'vieux', 'pareil', 'recent'].map((id) => plan(id)) });
  expect(await monter()).toBe(2);
  expect(mockEnvois).toEqual(['neuf', 'vieux']);
  // La version plus récente d'un autre téléphone est restée.
  expect(mockEnLigne.get('recent')).toBe(9000);
  // Rien de neuf : rien ne repart.
  expect(await monter()).toBe(0);
  expect(mockEnvois).toHaveLength(2);
});

it('ni la corbeille, ni un plan gardé douze heures ne montent', async () => {
  useScanStore.setState({ saves: [plan('jete', 1000, { corbeille: 1 }), plan('essai', 1000, { supprimeLe: 1 })] });
  await monter();
  expect(mockEnvois).toEqual([]);
});

it('jeté depuis un autre téléphone, un plan déjà monté ne revient pas — sauf retouché depuis', async () => {
  useScanStore.setState({ saves: [plan('p')] });
  await monter();
  mockEnLigne.delete('p');
  await monter();
  expect(mockEnvois).toEqual(['p']);
  useScanStore.setState({ saves: [plan('p', 2000)] });
  await monter();
  expect(mockEnvois).toEqual(['p', 'p']);
});

it('un autre compte n’hérite pas de cette liste', async () => {
  useScanStore.setState({ saves: [plan('p')] });
  await monter();
  mockEnLigne.clear();
  useAccountStore.setState({ compte: { id: 'c2', methode: 'email' } as never });
  await monter();
  expect(mockEnvois).toEqual(['p', 'p']);
});

it('jeté pendant qu’il montait, il ne reste pas en ligne', async () => {
  useScanStore.setState({ saves: [plan('p')] });
  mockPendantLEnvoi = () => useScanStore.setState({ saves: [] });
  await monter();
  await new Promise((r) => setTimeout(r, 20));
  expect(mockEnLigne.has('p')).toBe(false);
  expect(st().envoiEnLigne.enAttente).toEqual([]);
});

it('sans réseau, rien ne part ; sans le Pro non plus', async () => {
  useScanStore.setState({ saves: [plan('p')] });
  mockReseau = false;
  expect(await monter()).toBe(0);
  mockReseau = true;
  useAccountStore.setState({ pro: false });
  expect(await monter()).toBe(0);
  expect(mockEnvois).toEqual([]);
});

it('prendre le Pro fait monter les plans d’avant, sans rien toucher', async () => {
  // L'app montée garde des minuteurs : vrais, ils sonneraient une fois l'épreuve finie.
  jest.useFakeTimers();
  mockDisque.set(
    'roomscanner.compte.v1',
    JSON.stringify({ compte: { id: 'c1', methode: 'email' }, jeton: 'j', pro: false }),
  );
  mockDisque.set('roomscanner.index.v2', JSON.stringify(['ancien']));
  mockDisque.set('roomscanner.scan.v2.ancien', JSON.stringify(plan('ancien')));
  useAccountStore.setState({ pro: false });
  useScanStore.setState({ savesCharges: false });
  let app!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    app = TestRenderer.create(<App />);
    await jest.advanceTimersByTimeAsync(50);
  });
  expect(mockEnvois).toEqual([]);
  await act(async () => {
    useAccountStore.setState({ pro: true });
    await jest.advanceTimersByTimeAsync(50);
  });
  expect(mockEnvois).toEqual(['ancien']);
  await act(async () => app.unmount());
  jest.clearAllTimers();
  jest.useRealTimers();
});
