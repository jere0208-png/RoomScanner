/**
 * LES PANNES PARTENT TOUTES SEULES — demande du patron : « ajoute une fonction
 * automatique de lecture de bugs, sans que j'aie à te les envoyer ».
 *
 * Ce qu'on tient : la panne part sans un geste, même page d'erreur affichée ;
 * une boucle d'erreurs ne fait pas une boucle d'envois ; sans réseau elle
 * attend ; personne d'autre que l'administrateur n'envoie quoi que ce soit ;
 * et rien de personnel ne voyage.
 */
const mockDisque = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => void mockDisque.set(k, v)),
  removeItem: jest.fn(async (k: string) => void mockDisque.delete(k)),
}));
jest.mock('../src/config/serveur', () => ({ SERVEUR: { url: 'https://serveur.test' } }));

import { AppState } from 'react-native';
import { ECART_ENVOIS_MS, oublierLaVeille, sansPersonnel, veillerAuxPannes } from '../src/diagnostic/pannesAuto';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';
import { enregistrerPanne, usePannes } from '../src/ui/journalPannes';

/** Le plan ouvert est celui de ce scan : sans lui, le scan ne part pas. */
const cestSonPlan = () => {
  useScanStore.setState({ currentSaveId: 'ce-plan' });
  usePannes.getState().lierLeScan(usePannes.getState().dernierScan!.quand, 'ce-plan');
};

const VIVANTE = 'roomscanner.vivante.v1';
type Corps = { _parts?: [string, unknown][] };
const envois: Record<string, string>[] = [];
let reseau = true;
let etats: ((e: string) => void)[] = [];
let couper: () => void;

const laisser = async (ms: number) => {
  for (let i = 0; i < 6; i++) await Promise.resolve();
  jest.advanceTimersByTime(ms);
  for (let i = 0; i < 40; i++) await Promise.resolve();
};
const compte = (admin: boolean) =>
  useAccountStore.setState({ admin, jeton: 'jeton-secret', compte: { id: 'email:quelquun@exemple.fr' } } as never);

beforeEach(() => {
  jest.useFakeTimers();
  mockDisque.clear();
  envois.length = 0;
  etats = [];
  reseau = true;
  oublierLaVeille();
  usePannes.setState({ charge: true, incidents: [] });
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, f: (e: string) => void) => {
    etats.push(f);
    return { remove: () => (etats = etats.filter((g) => g !== f)) };
  }) as never);
  global.fetch = jest.fn(async (_url: string, o: { body: Corps }) => {
    if (!reseau) throw new Error('réseau');
    const lire = o.body as unknown as { entries?: () => Iterable<[string, unknown]> } & Corps;
    envois.push(Object.fromEntries(lire._parts ?? [...lire.entries!()]) as Record<string, string>);
    return { json: async () => ({ ok: true }) };
  }) as never;
  compte(true);
});
afterEach(() => {
  couper?.();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const journal = (i = 0) => JSON.parse(envois[i].journal);

it('une panne part sans un geste, avec sa pile, l’écran et les dernières étapes', async () => {
  couper = veillerAuxPannes();
  useScanStore.setState({ screen: 'result' });
  useScanStore.setState({ walls: [{}, {}] as never });
  enregistrerPanne(new TypeError('Cannot read property pageX of null'), { ecran: 'result', fatale: true });
  await laisser(4000);
  expect(envois).toHaveLength(1);
  expect(envois[0].message).toContain('Panne automatique : Cannot read property pageX of null (result)');
  expect(journal().pannes[0]).toMatchObject({ ecran: 'result', fatale: true, fois: 1 });
  expect(journal().evenements.map((e: { quoi: string }) => e.quoi)).toEqual(expect.arrayContaining(['écran result', 'walls : 2']));
  expect(usePannes.getState().incidents[0].envoyee).toBe(true);
});

it('la panne qui part seule n’emporte pas le suivi d’ARKit au retour d’un appel', async () => {
  usePannes.getState().noterScan({ secondes: 10 }, undefined, { secondes: 77, reprises: { retours: [] } } as never);
  cestSonPlan();
  couper = veillerAuxPannes();
  enregistrerPanne(new Error('boum'), { ecran: 'result' });
  await laisser(4000);
  expect(journal().instant.dernierScan.mesures).toEqual({ secondes: 77 });
  expect(usePannes.getState().dernierScan?.mesures).toHaveProperty('reprises');
});

it('la même panne en boucle ne part qu’une fois, avec son compte', async () => {
  couper = veillerAuxPannes();
  for (let i = 0; i < 5; i++) enregistrerPanne(new Error('boum'), { ecran: 'result' });
  await laisser(4000);
  for (let i = 0; i < 5; i++) enregistrerPanne(new Error('boum'), { ecran: 'result' });
  await laisser(ECART_ENVOIS_MS * 2);
  expect(envois).toHaveLength(1);
  expect(journal().pannes).toHaveLength(1);
  expect(journal().pannes[0].fois).toBe(5);
});

it('sans réseau elle attend, et part au retour dans l’app', async () => {
  couper = veillerAuxPannes();
  reseau = false;
  enregistrerPanne(new Error('boum'), { ecran: 'home' });
  await laisser(4000);
  expect(usePannes.getState().incidents[0].envoyee).toBeUndefined();
  reseau = true;
  await laisser(ECART_ENVOIS_MS);
  etats.forEach((f) => f('active'));
  await laisser(4000);
  expect(envois).toHaveLength(1);
});

it('un autre que l’administrateur n’envoie rien', async () => {
  compte(false);
  couper = veillerAuxPannes();
  enregistrerPanne(new Error('boum'), { ecran: 'home' });
  await laisser(ECART_ENVOIS_MS * 2);
  expect(global.fetch).not.toHaveBeenCalled();
  // Le serveur le reconnaît plus tard : ce qui attendait part.
  compte(true);
  await laisser(4000);
  expect(envois).toHaveLength(1);
});

it('l’app fermée d’un coup se sait au lancement suivant ; quittée normalement, non', async () => {
  mockDisque.set(VIVANTE, JSON.stringify({ quand: 1, ecran: 'scan' }));
  couper = veillerAuxPannes();
  await laisser(4000);
  expect(usePannes.getState().incidents[0]).toMatchObject({ ecran: 'scan', fatale: true });
  expect(envois).toHaveLength(1);
  // En marche, la marque est posée ; le sélecteur d'apps la retire.
  expect(mockDisque.has(VIVANTE)).toBe(true);
  etats.forEach((f) => f('inactive'));
  await laisser(0);
  expect(mockDisque.has(VIVANTE)).toBe(false);
});

it('ni adresse ni jeton dans le rapport, et la pile garde l’essentiel', async () => {
  expect(sansPersonnel('refusé pour quelquun@exemple.fr')).toBe('refusé pour [e-mail masqué]');
  couper = veillerAuxPannes();
  const e = new Error('refusé pour quelquun@exemple.fr');
  e.stack = Array.from({ length: 12 }, (_, i) => `at f${i} (address at /private/var/containers/Bundle/Application/0F1E2D3C-AAAA-BBBB-CCCC-0123456789AB/RoomScanner.app/main.jsbundle:1:${1000 + i})`).join('\n');
  enregistrerPanne(e, { ecran: 'home' });
  await laisser(4000);
  expect(envois[0].journal).not.toMatch(/quelquun|jeton-secret/);
  expect(journal().pannes[0].pile).toContain('at f11 (address at main.jsbundle:1:1011)');
});

it('une panne tombée pendant la lecture du disque n’est pas effacée par elle', async () => {
  mockDisque.set('roomscanner.pannes.v1', JSON.stringify([{ quand: 1, message: 'ancienne', pile: '', ecran: 'home', fatale: false }]));
  usePannes.setState({ charge: false, incidents: [] });
  const lecture = usePannes.getState().charger();
  enregistrerPanne(new Error('neuve'), { ecran: 'home' });
  await lecture;
  expect(usePannes.getState().incidents.map((p) => p.message)).toEqual(['neuve', 'ancienne']);
  await laisser(0);
  // Sur le disque aussi : les pannes d'hier ne sont pas écrasées.
  expect(JSON.parse(mockDisque.get('roomscanner.pannes.v1')!)).toHaveLength(2);
});
