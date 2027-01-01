/**
 * LES CHIFFRES DE LA 3D SUR UN VRAI IPHONE : trois par ouverture, dans le diagnostic
 * que la personne envoie elle-même, jamais dans la panne qui part seule.
 */
const mockVeille = { suivis: [] as number[], gel: 0 as number | null, presente: true };
jest.mock('react-native-room-scan', () => ({
  commencerLaVeille: (id: number) => {
    if (mockVeille.presente) mockVeille.suivis.push(id);
    return mockVeille.presente;
  },
  finirLaVeille: (id: number, rendre: (ms: number | null) => void) => {
    mockVeille.suivis = mockVeille.suivis.filter((x) => x !== id);
    rendre(mockVeille.gel);
  },
  RoomScan: { isSupported: jest.fn(async () => true) },
  scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  laserEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
jest.mock('../src/native/account', () => ({
  connexionApple: jest.fn(async () => null),
  lireMarqueur: jest.fn(async () => null),
  ecrireMarqueur: jest.fn(async () => {}),
  produitsPro: jest.fn(async () => []),
}));

import { instantané } from '../src/diagnostic/envoi';
import {
  OUVERTURES_GARDEES,
  oublierLesOuvertures,
  ouvertures3d,
  ouverturesAEnvoyer,
  phrasesDesOuvertures,
  suivreOuverture,
} from '../src/ui/ouvertures3d';

beforeEach(() => {
  jest.useFakeTimers();
  oublierLesOuvertures();
  Object.assign(mockVeille, { suivis: [], gel: 300, presente: true });
});
afterEach(() => jest.useRealTimers());

it('l’image lève le voile : son délai et le plus long gel', () => {
  const o = suivreOuverture('visite', Date.now() - 400);
  jest.advanceTimersByTime(7000);
  o.image();
  o.secours();
  o.quitter();
  expect(ouvertures3d()).toEqual([{ quoi: 'visite', gel: 300, image: 7400, leve: 'image' }]);
  expect(mockVeille.suivis).toEqual([]);
  expect(phrasesDesOuvertures()).toEqual(['Visite : image en 7,4 s · plus long gel 0,3 s']);
});

it('le secours la découvre : on le sait, et l’on attend encore la vraie image', () => {
  const o = suivreOuverture('maquette');
  jest.advanceTimersByTime(8000);
  o.secours();
  expect(mockVeille.suivis).toHaveLength(1);
  jest.advanceTimersByTime(3000);
  o.image();
  expect(ouvertures3d()).toEqual([{ quoi: 'maquette', gel: 300, image: 11000, leve: 'secours' }]);
  expect(phrasesDesOuvertures()[0]).toContain('délai de secours');
});

it('partie avant l’image, ou l’app au fond : pas de faux délai', () => {
  suivreOuverture('visite').quitter();
  expect(ouvertures3d()).toEqual([{ quoi: 'visite', gel: 300, image: null, leve: 'quittee' }]);
  mockVeille.gel = null;
  suivreOuverture('visite').image();
  mockVeille.presente = false;
  suivreOuverture('visite').image();
  expect(ouvertures3d()).toHaveLength(1);
});

it('dans le diagnostic qu’on envoie soi-même ; jamais dans la panne qui part seule', async () => {
  for (let i = 0; i < OUVERTURES_GARDEES + 3; i++) suivreOuverture('3d').image();
  expect(ouvertures3d()).toHaveLength(OUVERTURES_GARDEES);
  expect((await instantané()).ouvertures3d).toHaveLength(OUVERTURES_GARDEES);
  expect(JSON.stringify(await instantané(true))).not.toMatch(/ouvertures3d|"leve"|"gel"/);
  expect(ouverturesAEnvoyer(true)).toEqual({});
});
