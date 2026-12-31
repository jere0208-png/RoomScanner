/**
 * L'HORLOGE CHANGÉE NE VIDE PAS LA CORBEILLE — lecture « robustesse ». Une
 * date avancée dans les Réglages, et les trente jours étaient passés : tout
 * partait à l'ouverture, pour de bon.
 */
const mockDisque = new Map<string, string>();
let mockPlein = false;
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    if (mockPlein) throw new Error('disque plein');
    mockDisque.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockDisque.delete(k);
  }),
}));

import { CORBEILLE_MS, resetPersistCache, useScanStore, type SavedScan } from '../src/store/scanStore';

const H = 3600 * 1000;
const J = 24 * H;
const DEPART = new Date('2026-03-02T09:00:00Z').getTime();
const st = () => useScanStore.getState();
const ids = () => st().saves.map((x) => x.id);
const plan = (id: string, plus: Partial<SavedScan>): SavedScan => ({
  id, name: id, createdAt: 1, updatedAt: 1, modelPath: null,
  rooms: [], walls: [], openings: [], objects: [], ...plus,
});
const a = (quand: number) => jest.setSystemTime(quand);
const ecrire = () => jest.advanceTimersByTimeAsync(2000);
/** L'app se ferme et se rouvre à cette heure-là, avec ce que porte le disque. */
const rouvrir = async (quand: number) => {
  a(quand);
  resetPersistCache();
  useScanStore.setState({ saves: [] });
  await st().loadSaves();
  await ecrire();
};

beforeEach(async () => {
  jest.useFakeTimers();
  a(DEPART);
  mockDisque.clear();
  mockPlein = false;
  mockDisque.set('roomscanner.index.v2', JSON.stringify(['garde', 'jete', 'essai']));
  mockDisque.set('roomscanner.scan.v2.garde', JSON.stringify(plan('garde', {})));
  mockDisque.set('roomscanner.scan.v2.jete', JSON.stringify(plan('jete', { corbeille: DEPART - J })));
  mockDisque.set('roomscanner.scan.v2.essai', JSON.stringify(plan('essai', { supprimeLe: DEPART + 5 * H })));
  await rouvrir(DEPART);
});
afterEach(() => jest.useRealTimers());

it('sans saut, rien ne change : douze heures et trente jours', async () => {
  await rouvrir(DEPART + 6 * H);
  expect(ids()).toEqual(['garde', 'jete']);
  for (let j = 1; j <= 28; j++) await rouvrir(DEPART + j * J);
  expect(ids()).toEqual(['garde', 'jete']);
  await rouvrir(DEPART + 30 * J);
  expect(ids()).toEqual(['garde']);
});

it('la date avancée d’un an, puis remise : personne ne part', async () => {
  await rouvrir(DEPART + 365 * J);
  st().purgerLesEchus();
  expect(ids()).toEqual(['garde', 'jete', 'essai']);
  await rouvrir(DEPART + H);
  st().purgerLesEchus();
  expect(ids()).toEqual(['garde', 'jete', 'essai']);
  // Remise à l'heure, une échéance n'est jamais plus loin que si l'on jetait maintenant.
  expect(st().saves[1].corbeille! + CORBEILLE_MS).toBeLessThanOrEqual(Date.now() + 30 * J);
  expect(st().saves[2].supprimeLe!).toBeLessThanOrEqual(Date.now() + 12 * H);
});

it('l’app en veille pendant le saut : pareil', async () => {
  a(DEPART + 365 * J);
  st().purgerLesEchus();
  st().purgerLesEchus();
  expect(ids()).toEqual(['garde', 'jete', 'essai']);
});

it('deux mois fermée : rien ne part à la réouverture, tout finit par partir', async () => {
  const retour = DEPART + 60 * J;
  await rouvrir(retour);
  expect(ids()).toEqual(['garde', 'jete', 'essai']);
  await rouvrir(retour + J);
  expect(ids()).toEqual(['garde', 'jete']);
  for (let j = 2; j <= 30; j++) await rouvrir(retour + j * J);
  expect(ids()).toEqual(['garde']);
});

it('même ouverte une fois par semaine, la corbeille finit par se vider', async () => {
  for (let s = 1; s <= 40; s++) await rouvrir(DEPART + s * 7 * J);
  expect(ids()).not.toContain('jete');
});

it('les échéances recalées pas écrites : l’heure non plus, on recommence', async () => {
  mockPlein = true;
  await rouvrir(DEPART + 365 * J);
  mockPlein = false;
  await rouvrir(DEPART + 365 * J + H);
  expect(ids()).toEqual(['garde', 'jete', 'essai']);
});
