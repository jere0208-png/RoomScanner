/**
 * UN PLAN QUE CETTE VERSION NE COMPREND PAS EN ENTIER — relevé du testeur
 * « robustesse » : un plan sans sa liste de murs, de baies ou de meubles
 * faisait tomber jusqu'à l'accueil ; un plan portant un appareil d'une
 * version plus récente faisait tomber l'app à son ouverture.
 *
 * Une liste qui manque ne perd rien : elle s'ouvre vide. Un appareil inconnu,
 * lui, EST du travail : le plan reste sur le disque au caractère près, la
 * bibliothèque le signale, et la version qui le connaît le rend.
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
  getAllKeys: jest.fn(async () => [...mockDisque.keys()]),
}));
const mockCompte = new Map<string, string>();
jest.mock('../src/net/coffrePlans', () => ({
  ...jest.requireActual('../src/net/coffrePlans'),
  catalogueDesPlans: jest.fn(async () => [...mockCompte.keys()].map((scan) => ({ scan, nom: scan, quand: 1, octets: 1 }))),
  reprendrePlan: jest.fn(async (_q: unknown, scan: string) => ({ contenu: mockCompte.get(scan), nom: scan })),
}));
const mockBalayage = jest.fn(async (_gardes: string[]) => 0);
const mockPhotos = jest.fn();
jest.mock('../src/ui/photos', () => ({
  ...jest.requireActual('../src/ui/photos'),
  cleanModelFiles: (g: string[]) => mockBalayage(g),
  deletePhotoFiles: (p: string[]) => mockPhotos(p),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { FIXTURES } from '../src/geometry/electrical';
import { resetPersistCache, useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const INDEX = 'roomscanner.index.v2';
const BROUILLON = 'roomscanner.brouillon.v1';
const cle = (id: string) => `roomscanner.scan.v2.${id}`;
const mur = (id: string, ax: number, az: number, bx: number, bz: number) => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, thickness: 0.1, height: 2.5,
});
const plan = (id: string, plus: object = {}): Record<string, unknown> => ({
  id,
  name: `Plan ${id}`,
  createdAt: 1,
  updatedAt: 1,
  // Estampillé : les migrations, qui bouchaient parfois le trou, sont sautées.
  schema: 1,
  modelPath: null,
  walls: [mur('m1', 0, 0, 4, 0), mur('m2', 4, 0, 4, 3), mur('m3', 4, 3, 0, 3), mur('m4', 0, 3, 0, 0)],
  openings: [],
  objects: [],
  rooms: [{ id: 'room-1', name: 'Salon', floor: null }],
  ...plus,
});
const prise = { id: 'p', kind: 'prise', wallId: 'm1', along: 1, height: 0.3 };
const inconnu = { id: 'x', kind: 'borneDeDemain', wallId: 'm1', along: 2, height: 0.3 };

const ranger = (...plans: Record<string, unknown>[]) => {
  for (const p of plans) mockDisque.set(cle(p.id as string), JSON.stringify(p));
  mockDisque.set(INDEX, JSON.stringify(plans.map((p) => p.id)));
};
const ecrit = () => new Promise((r) => setTimeout(r, 900));

beforeEach(() => {
  mockDisque.clear();
  mockCompte.clear();
  mockBalayage.mockClear();
  mockPhotos.mockClear();
  resetPersistCache();
  st().reset();
  useScanStore.setState({ saves: [], folders: [], brouillon: null, plansIllisibles: [], savesCharges: false });
});
afterEach(() => {
  delete (FIXTURES as Record<string, unknown>).borneDeDemain;
});

it.each(['walls', 'openings', 'objects', 'rooms', 'fixtures', 'ceiling', 'photos', 'notes', 'mesures'])(
  'sans sa liste « %s », le plan s’ouvre avec tout le reste',
  async (champ) => {
    const p = plan('a', { fixtures: [prise] });
    delete p[champ];
    ranger(p);
    await st().loadSaves();
    expect(st().saves).toHaveLength(1);
    // L'accueil et la bibliothèque lisent ces listes sans se demander si elles sont là.
    for (const c of ['walls', 'openings', 'objects', 'rooms'] as const) expect(Array.isArray(st().saves[0][c])).toBe(true);
    st().openSave('a');
    expect(st().walls).toHaveLength(champ === 'walls' ? 0 : 4);
    expect(st().fixtures).toHaveLength(champ === 'fixtures' ? 0 : 1);
  },
);

it('une entrée vide dans une liste ne coûte pas le plan', async () => {
  ranger(plan('a', { fixtures: [null, prise], ceiling: [null], notes: [null] }));
  await st().loadSaves();
  st().openSave('a');
  expect(st().fixtures.map((f) => f.id)).toEqual(['p']);
  expect(st().ceiling).toEqual([]);
  expect(st().notes).toEqual([]);
});

describe.each<[string, object]>([
  ['un appareil inconnu', { fixtures: [prise, inconnu] }],
  ['un point de plafond inconnu', { ceiling: [{ id: 'c', kind: 'lustreDeDemain', roomId: 'room-1', at: { x: 1, z: 1 } }] }],
  ['une note sans place', { notes: [{ id: 'n', text: 'Gaine derrière la cloison' }] }],
  ['un appareil inconnu dans des modifications en attente', { retouche: { at: 1, jusqua: 9e15, plan: { ...plan('a'), fixtures: [inconnu] } } }],
])('%s', (_nom, plus) => {
  it('le plan est signalé, et rien n’est réécrit', async () => {
    ranger(plan('a', plus), plan('b'));
    const brut = mockDisque.get(cle('a'));
    await st().loadSaves();
    expect(st().saves.map((s) => s.id)).toEqual(['b']);
    expect(st().plansIllisibles).toEqual(['a']);
    // Un enregistrement passe : le plan gardé n'en sait rien.
    st().renameSave('b', 'Autre nom');
    await ecrit();
    expect(mockDisque.get(cle('a'))).toBe(brut);
    expect(JSON.parse(mockDisque.get(INDEX)!)).toEqual(['b', 'a']);
  });
});

it('la version qui connaît l’appareil rend le plan, appareil compris', async () => {
  ranger(plan('a', { fixtures: [prise, inconnu] }));
  await st().loadSaves();
  expect(st().saves).toHaveLength(0);
  (FIXTURES as Record<string, unknown>).borneDeDemain = FIXTURES.prise;
  await st().loadSaves();
  expect(st().plansIllisibles).toEqual([]);
  expect(st().saves[0].fixtures).toHaveLength(2);
});

it('repris du compte, il est gardé tel quel et signalé', async () => {
  const brut = JSON.stringify(plan('a', { fixtures: [inconnu] }));
  mockCompte.set('a', brut);
  mockCompte.set('b', JSON.stringify(plan('b')));
  expect(await st().reprendreDuCompte({ apple: 'essai' } as never)).toBe(1);
  expect(st().saves.map((s) => s.id)).toEqual(['b']);
  expect(st().plansIllisibles).toEqual(['a']);
  await ecrit();
  expect(mockDisque.get(cle('a'))).toBe(brut);
  expect(JSON.parse(mockDisque.get(INDEX)!)).toEqual(['b', 'a']);
});

it('un relevé interrompu qui en porte un est mis à l’abri, pas proposé', async () => {
  const { walls, rooms } = plan('a');
  mockDisque.set(BROUILLON, JSON.stringify({ at: 5, name: 'En cours', walls, rooms, fixtures: [inconnu], modelPath: null }));
  await st().loadSaves();
  expect(st().brouillon).toBeNull();
  expect(st().plansIllisibles).toHaveLength(1);
  await ecrit();
  const [garde] = st().plansIllisibles;
  expect(JSON.parse(mockDisque.get(cle(garde))!)).toMatchObject({ name: 'En cours', fixtures: [inconnu] });
  expect(mockDisque.has(BROUILLON)).toBe(false);
  // Et la version qui le connaît en fait un plan comme un autre.
  (FIXTURES as Record<string, unknown>).borneDeDemain = FIXTURES.prise;
  await st().loadSaves();
  st().openSave(garde);
  expect(st().walls).toHaveLength(4);
  expect(st().fixtures).toHaveLength(1);
});

/*
  LE MÉNAGE NE SAIT PAS CE QU'UN PLAN GARDÉ RÉCLAME. Il effaçait au démarrage
  tout modèle 3D qu'aucun plan OUVERT ne citait : celui du plan gardé aussi.
*/
it('le ménage n’efface ni le modèle 3D ni les photos d’un plan gardé', async () => {
  const photo = { id: 'f', path: '/photo-f.jpg' };
  ranger(
    plan('a', { fixtures: [inconnu], modelPath: '/scan-a.usdz', photos: [photo] }),
    plan('copie', { modelPath: '/scan-c.usdz', photos: [photo] }),
  );
  await st().loadSaves();
  st().deleteSave('copie');
  expect(mockBalayage).not.toHaveBeenCalled();
  expect(mockPhotos.mock.calls.flat(2)).toEqual([]);
});

it('et sans plan gardé, il se fait comme avant', async () => {
  ranger(plan('b', { modelPath: '/scan-b.usdz' }));
  await st().loadSaves();
  expect(mockBalayage).toHaveBeenCalledWith(['/scan-b.usdz']);
});

it('disque plein : le relevé interrompu qu’on n’a pas pu mettre à l’abri reste où il est', async () => {
  const { walls, rooms } = plan('a');
  const brut = JSON.stringify({ at: 5, name: 'En cours', walls, rooms, fixtures: [inconnu], modelPath: null });
  mockDisque.set(BROUILLON, brut);
  (AsyncStorage.setItem as jest.Mock).mockImplementationOnce(async () => {
    throw new Error('disque plein');
  });
  await st().loadSaves();
  expect(mockDisque.get(BROUILLON)).toBe(brut);
});
