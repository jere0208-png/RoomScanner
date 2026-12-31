/**
 * LES PLANS ENTRENT DANS LA SAUVEGARDE ICLOUD DE L'IPHONE — demande du
 * 31/12/2026 : sans abonnement, un téléphone perdu les emportait tous.
 *
 * Tout le stockage de l'app y entre d'un bloc. Le jeton de session n'a rien à
 * y faire : il va au trousseau. Et un iPhone neuf restauré ne se croit pas
 * connecté quand il ne l'est plus.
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

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { NativeModules } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useAccountStore } from '../src/store/accountStore';
import { resetPersistCache, useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

const lire = (...p: string[]) => readFileSync(join(__dirname, '..', ...p), 'utf8');
const COMPTE = 'roomscanner.compte.v1';
const REPRISE = 'roomscanner.reprise.v1';
const compte = { id: 'email:a@b.fr', methode: 'email' };
const st = () => useScanStore.getState();
const cpt = () => useAccountStore.getState();
const souffler = () => new Promise((r) => setTimeout(r, 10));

/** Le trousseau de l'iPhone, en doublure. */
let trousseau: string | null;
let refuse: boolean;
const surLeDisque = () => mockDisque.get(COMPTE) ?? '';

beforeEach(() => {
  mockDisque.clear();
  trousseau = JSON.stringify({ compte: compte.id, plans: 1, appareil: 'ios-1' });
  refuse = false;
  NativeModules.RoomScanAccount = {
    accountMarker: async () => trousseau,
    setAccountMarker: async (j: string) => {
      if (!refuse) trousseau = j;
      return !refuse;
    },
  };
  useAccountStore.setState({ compte: null, jeton: null, pro: false, invite: false });
});
afterAll(() => {
  delete NativeModules.RoomScanAccount;
});

it('l’iPhone sauvegarde le stockage de l’app', () => {
  expect(lire('ios', 'RoomScanner', 'Info.plist')).toMatch(/<key>RCTAsyncStorageExcludeFromBackup<\/key>\s*<false\/>/);
});

it('le jeton d’une version d’avant quitte le stockage pour le trousseau, et l’on reste connecté', async () => {
  mockDisque.set(COMPTE, JSON.stringify({ compte, jeton: 'jeton-secret', pro: true }));
  await cpt().charger();
  await souffler();
  expect(surLeDisque()).not.toContain('jeton-secret');
  expect(JSON.parse(trousseau!)).toMatchObject({ compte: compte.id, plans: 1, appareil: 'ios-1', jeton: 'jeton-secret' });
  // Au lancement suivant, il revient du trousseau.
  useAccountStore.setState({ compte: null, jeton: null, pro: false });
  await cpt().charger();
  expect(cpt()).toMatchObject({ compte, jeton: 'jeton-secret', pro: true });
});

it('le trousseau refuse : il reste où il était, personne n’est déconnecté', async () => {
  refuse = true;
  mockDisque.set(COMPTE, JSON.stringify({ compte, jeton: 'jeton-secret' }));
  await cpt().charger();
  await souffler();
  expect(surLeDisque()).toContain('jeton-secret');
});

it('se déconnecter le retire aussi du trousseau', async () => {
  mockDisque.set(COMPTE, JSON.stringify({ compte, jeton: 'jeton-secret' }));
  await cpt().charger();
  cpt().deconnecter();
  await souffler();
  expect(trousseau).not.toContain('jeton-secret');
});

it('un iPhone neuf restauré redemande la connexion, et les plans du compte redescendront', async () => {
  mockDisque.set(COMPTE, JSON.stringify({ compte, jeton: 'jeton-secret', pro: true }));
  mockDisque.set(REPRISE, '1');
  await cpt().charger();
  await souffler();
  // La sauvegarde rend le stockage, pas le trousseau.
  trousseau = null;
  await cpt().charger();
  expect(cpt()).toMatchObject({ compte: null, jeton: null, pro: false });
  expect(mockDisque.has(REPRISE)).toBe(false);
  // Rien d'effacé : si le trousseau n'était que verrouillé, il se relit.
  expect(surLeDisque()).toContain(compte.id);
});

it('un plan restauré sans sa photo ni sa maquette s’ouvre', async () => {
  const mur = { id: 'm', type: 'wall', a: { x: 0, z: 0 }, b: { x: 4, z: 0 }, height: 2.5, yCenter: 1.25, roomId: 'r1' };
  mockDisque.set('roomscanner.index.v2', JSON.stringify(['p']));
  mockDisque.set(
    'roomscanner.scan.v2.p',
    JSON.stringify({
      id: 'p', name: 'Séjour', createdAt: 1, updatedAt: 1, rooms: [], walls: [mur], openings: [], objects: [],
      modelPath: '/ancien/Documents/scan-1.usdz',
      photos: [{ id: 'f', wallId: 'm', along: 2, path: '/ancien/Documents/photos/p-1.jpg', at: 1 }],
    }),
  );
  resetPersistCache();
  useUsage.setState({ modeElec: false });
  await st().loadSaves();
  act(() => st().openSave('p'));
  let t!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    t = TestRenderer.create(<ResultScreen />);
  });
  expect(st().screen).toBe('result');
  expect(st().photos).toHaveLength(1);
  act(() => t.unmount());
});
