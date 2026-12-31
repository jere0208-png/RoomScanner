/**
 * UN PLAN AVANCÉ SUR L'AUTRE TÉLÉPHONE SE MET À JOUR ICI, si personne n'y a
 * touché. Sans cela, deux téléphones qui travaillent à tour de rôle faisaient
 * une copie « Retouches de … » à chaque passage. Jamais un plan ouvert, ni
 * retouché, ni une version écrite par une app plus récente.
 */
const mockDisque = new Map<string, string>();
let mockPlein = false;
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    if (mockPlein && k.startsWith('roomscanner.scan.')) throw new Error('disque plein');
    mockDisque.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockDisque.delete(k);
  }),
}));

/** Le compte, en doublure, avec la règle du serveur : plus vieux, il dit « ok » et n'écrit rien. */
const mockEnLigne = new Map<string, { nom: string; contenu: string; maj: number }>();
let mockPendant: (() => void) | null = null;
let mockCoupe = false;
jest.mock('../src/net/coffrePlans', () => ({
  deposerPlan: jest.fn(async (_qui: unknown, p: { scan: string; nom: string; maj: number; contenu: string }) => {
    if (p.maj >= (mockEnLigne.get(p.scan)?.maj ?? 0)) mockEnLigne.set(p.scan, { nom: p.nom, contenu: p.contenu, maj: p.maj });
    return true;
  }),
  retirerPlan: jest.fn(async () => true),
  catalogueDesPlans: jest.fn(async () => [...mockEnLigne].map(([scan, x]) => ({ scan, nom: x.nom, maj: x.maj, taille: 1 }))),
  reprendrePlan: jest.fn(async (_qui: unknown, scan: string) => {
    mockPendant?.();
    if (mockCoupe) throw new Error('réseau');
    return mockEnLigne.get(scan) ?? null;
  }),
}));

import { SCHEMA_PLAN, resetPersistCache, useScanStore, type SavedScan } from '../src/store/scanStore';
import { useAccountStore } from '../src/store/accountStore';
import { reprendrePlan } from '../src/net/coffrePlans';

const QUI = { identifiant: 'c1', jeton: 'j' };
const st = () => useScanStore.getState();
const plan = (updatedAt: number, client: string, plus: Partial<SavedScan> = {}): SavedScan => ({
  id: 'p', name: 'Maison Leroy', createdAt: 1, updatedAt, modelPath: null, client,
  rooms: [], walls: [], openings: [], objects: [], ...plus,
});
/** Les minuteurs d'écriture et de dépôt passent, puis tout ce qu'ils lancent. */
const laisser = () => jest.advanceTimersByTimeAsync(5000);
const balayer = async () => {
  const tour = st().mettreEnLigneCeQuiManque();
  await laisser();
  await tour;
};
const ailleurs = (maj: number, client: string, plus: Partial<SavedScan> = {}) =>
  mockEnLigne.set('p', { nom: 'Maison Leroy', maj, contenu: JSON.stringify(plan(maj, client, plus)) });
const retoucher = (updatedAt: number, client: string) =>
  useScanStore.setState({ saves: st().saves.map((x) => (x.id === 'p' ? { ...x, updatedAt, client } : x)) });
const ici = () => st().saves.find((x) => x.id === 'p')?.client;
const enLigne = () => JSON.parse(mockEnLigne.get('p')!.contenu).client;

beforeEach(async () => {
  jest.useFakeTimers();
  mockDisque.clear();
  mockEnLigne.clear();
  mockPlein = false;
  mockPendant = null;
  mockCoupe = false;
  resetPersistCache();
  (reprendrePlan as jest.Mock).mockClear();
  useAccountStore.setState({ charge: true, compte: { id: 'c1', methode: 'email' } as never, jeton: 'j', pro: true });
  useScanStore.setState({
    saves: [plan(1000, 'départ')], savesCharges: true, currentSaveId: null, screen: 'home', dirty: false,
    brouillon: null, choixGarde: null, envoiEnLigne: { enAttente: [], dernierEnvoi: null },
  });
  await balayer();
  ailleurs(5000, 'l’autre');
});
afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});

it('le plan suit le compte, et la retouche d’après monte sans copie', async () => {
  await balayer();
  expect(ici()).toBe('l’autre');
  expect(JSON.parse(mockDisque.get('roomscanner.scan.v2.p')!).client).toBe('l’autre');
  retoucher(9000, 'ici');
  await balayer();
  expect(enLigne()).toBe('ici');
  expect(st().saves).toHaveLength(1);
});

it('dix passages d’un téléphone à l’autre, à des heures décalées : toujours un seul plan', async () => {
  for (let k = 1; k <= 10; k++) {
    // L'autre est en avance d'une journée ; le nôtre est à l'heure.
    ailleurs(mockEnLigne.get('p')!.maj + 1, `autre ${k}`);
    await balayer();
    expect(ici()).toBe(`autre ${k}`);
    retoucher(1000 + k, `ici ${k}`);
    await balayer();
    expect(enLigne()).toBe(`ici ${k}`);
  }
  expect(st().saves).toHaveLength(1);
});

it('rien n’a changé en ligne : rien ne redescend', async () => {
  await balayer();
  (reprendrePlan as jest.Mock).mockClear();
  await balayer();
  await balayer();
  expect(reprendrePlan).not.toHaveBeenCalled();
});

it('à l’accueil, le dernier plan ouvert suit aussi ; rouvert, c’est le nouveau', async () => {
  useScanStore.setState({ currentSaveId: 'p', client: 'départ', screen: 'home' });
  await balayer();
  st().openSave('p');
  expect(st().client).toBe('l’autre');
});

describe('il ne bouge pas', () => {
  it.each<[string, () => void]>([
    ['ouvert', () => useScanStore.setState({ currentSaveId: 'p', screen: 'result' })],
    ['ouvert, à l’export', () => useScanStore.setState({ currentSaveId: 'p', screen: 'export' })],
    ['un relevé de ce plan attend à l’accueil', () => useScanStore.setState({ brouillon: { saveId: 'p' } as never })],
    [
      'des modifications attendent d’être enregistrées',
      () => useScanStore.setState({ saves: [{ ...st().saves[0], retouche: { at: 1, jusqua: 2, plan: plan(1, 'x') } as never }] }),
    ],
    ['à la corbeille', () => useScanStore.setState({ saves: [{ ...st().saves[0], corbeille: Date.now() }] })],
    ['la version en ligne vient d’une app plus récente', () => ailleurs(5000, 'l’autre', { schema: SCHEMA_PLAN + 1 })],
    ['la version en ligne est abîmée', () => mockEnLigne.set('p', { nom: 'x', maj: 5000, contenu: '{"id":"p","wa' })],
    ['le réseau coupe', () => (mockCoupe = true)],
    ['on l’ouvre pendant le téléchargement', () => (mockPendant = () => useScanStore.setState({ currentSaveId: 'p', screen: 'result' }))],
  ])('%s', async (_cas, poser) => {
    poser();
    await balayer();
    expect(ici()).toBe('départ');
    expect(st().saves).toHaveLength(1);
    expect(mockEnLigne.get('p')!.maj).toBe(5000);
  });

  it('retouché pendant le téléchargement : la retouche reste', async () => {
    mockPendant = () => {
      mockPendant = null;
      retoucher(9000, 'ici');
    };
    await balayer();
    expect(ici()).toBe('ici');
    expect(enLigne()).toBe('l’autre');
  });

  it('en retard avant même qu’on tienne la liste : on ne sait pas s’il a été retouché', async () => {
    mockDisque.clear();
    resetPersistCache();
    await balayer();
    expect(ici()).toBe('départ');
    expect(reprendrePlan).not.toHaveBeenCalled();
  });
});

it('le dossier et les fichiers des photos restent ceux de ce téléphone', async () => {
  const photo = (path: string) => ({ id: 'ph', wallId: 'm', along: 1, at: 1, path }) as never;
  useScanStore.setState({ saves: [{ ...st().saves[0], folderId: 'd', photos: [photo('/ici.jpg')] }] });
  ailleurs(5000, 'l’autre', { photos: [photo('/ailleurs.jpg')] });
  await balayer();
  expect(ici()).toBe('l’autre');
  expect(st().saves[0].folderId).toBe('d');
  expect(st().saves[0].photos!.map((p) => p.path)).toEqual(['/ici.jpg']);
});

/* DISQUE PLEIN : la note d'un dépôt ne va pas plus vite que le plan. */
it('monté mais pas écrit ici : au lancement suivant, l’ancien ne remonte pas par-dessus', async () => {
  await balayer();
  await laisser();
  mockPlein = true;
  retoucher(9000, 'pas écrit');
  st().moveToFolder('p', null);
  await laisser();
  expect(enLigne()).toBe('pas écrit');

  mockPlein = false;
  resetPersistCache();
  useScanStore.setState({ saves: [], savesCharges: false });
  const lu = st().loadSaves();
  await laisser();
  await lu;
  expect(ici()).toBe('l’autre');
  await balayer();
  expect(enLigne()).toBe('pas écrit');
  expect(ici()).toBe('pas écrit');
  expect(st().saves).toHaveLength(1);
});

it('la reprise du compte continue de ne prendre que ce qui manque', async () => {
  expect(await st().reprendreDuCompte(QUI)).toBe(0);
  expect(ici()).toBe('départ');
});
