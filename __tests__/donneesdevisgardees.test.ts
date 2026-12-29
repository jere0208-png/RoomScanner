/**
 * LE CHIFFRAGE DÉJÀ FAIT NE S'AFFICHE PLUS, MAIS IL NE SE PERD PAS.
 *
 * Demande du patron : « Supprime le devis à la reprise […]. On essaye
 * d'alléger l'application pour la rendre aussi plus ludique. » L'écran est
 * parti ; les plans déjà enregistrés, eux, portent un chiffrage — la gamme,
 * les articles écartés, les quantités et les prix corrigés, le numéro du
 * devis envoyé, les lignes libres. C'est du travail, et un devis parti chez
 * un client : il traverse l'app intact, sans qu'elle le lise.
 *
 * CE BANC NE REGARDE QUE LE DISQUE, le compte en ligne et les entrées de la
 * bibliothèque : jamais les champs de l'état, qui pouvaient changer. Il
 * passait AVANT la suppression, il doit passer APRÈS.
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
  multiGet: jest.fn(async (ks: string[]) => ks.map((k) => [k, mockDisque.get(k) ?? null])),
  multiRemove: jest.fn(async (ks: string[]) => ks.forEach((k) => mockDisque.delete(k))),
}));
jest.mock('../src/net/coffrePlans', () => ({
  deposerPlan: jest.fn(async () => true),
  catalogueDesPlans: jest.fn(async () => []),
  reprendrePlan: jest.fn(async () => null),
}));

import { useAccountStore } from '../src/store/accountStore';
import { useScanStore, type SavedScan } from '../src/store/scanStore';
import { useEntreprise } from '../src/store/entreprise';
import { catalogueDesPlans, deposerPlan, reprendrePlan } from '../src/net/coffrePlans';
import { correspondAuPlan } from '../src/ui/recherchePlans';
import type { WallSeg } from '../src/geometry/floorplan';

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id,
  type: 'wall',
  a: { x: ax, z: az },
  b: { x: bx, z: bz },
  height: 2.5,
  yCenter: 1.25,
  roomId: 'r1',
});

/** Tout ce qu'un devis pouvait retenir, chaque champ rempli. */
const DEVIS = {
  gamme: 'odace',
  ecartes: ['icta-20', 'peigne'],
  quantites: { 'fil-2.5-phase': 3 },
  ajouts: [{ code: 'vis-placo', quantite: 2 }],
  prix: { 'meca-prise': 7.4 },
  numero: 'D-2026-0042',
  libres: [{ id: 'l1', designation: 'Dépose du tableau', quantite: 1, unite: 'u', puHt: 180, type: 'forfait' }],
  heures: { tableau: 6.5 },
  tva: 0.1,
};
/** Une copie est une variante : elle ne reprend pas le numéro du devis envoyé. */
const DEVIS_SANS_NUMERO: Partial<typeof DEVIS> = { ...DEVIS };
delete DEVIS_SANS_NUMERO.numero;

const PLAN = {
  id: 'plan-1',
  name: 'Rue Pasteur',
  createdAt: 1700,
  updatedAt: 1700,
  modelPath: null,
  rooms: [{ id: 'r1', name: 'Séjour', floor: null }],
  walls: [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('o', 0, 4, 0, 0)],
  openings: [],
  objects: [],
  fixtures: [],
  photos: [],
  ceiling: [],
  notes: [],
  client: 'Mme Martin',
  devis: DEVIS,
};

const store = () => useScanStore.getState();
const laisser = async (ms = 5000) => {
  for (let i = 0; i < 6; i++) {
    jest.advanceTimersByTime(ms / 6);
    for (let j = 0; j < 12; j++) await Promise.resolve();
  }
};
/** Tout ce que le disque tient de ce plan, quel que soit son rangement. */
const surLeDisque = (id: string): SavedScan | undefined => {
  for (const [k, v] of mockDisque) {
    if (!k.includes(id)) continue;
    const lu = JSON.parse(v);
    if (lu?.id === id) return lu;
  }
  return undefined;
};
const BROUILLON = 'roomscanner.brouillon.v1';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
beforeEach(async () => {
  mockDisque.clear();
  (deposerPlan as jest.Mock).mockClear();
  useAccountStore.setState({
    charge: true, pro: true, plansUtilises: 0, bonusEssais: 0,
    compte: { id: 'compte-1', methode: 'email' }, jeton: 'jeton-1',
  } as never);
  store().reset();
  useScanStore.setState({ saves: [], savesCharges: false, currentSaveId: null, brouillon: null } as never);
  // Le plan tel qu'une version d'hier l'a écrit : lu du disque, pas posé à la main.
  mockDisque.set('roomscanner.saves.v1', JSON.stringify([PLAN]));
  await store().loadSaves();
  await laisser();
  expect(store().saves.map((s) => s.id)).toEqual(['plan-1']);
});

/** Un geste ordinaire sur le plan, qui le rend « à enregistrer ». */
const modifier = () => {
  store().addNote('à revoir', { x: 1, z: 1 });
  expect(store().dirty).toBe(true);
};

describe('un plan qui porte un chiffrage', () => {
  it('se lit, s’ouvre, se modifie, s’enregistre : le disque le garde intact', async () => {
    expect(store().saves[0].devis).toEqual(DEVIS);
    store().openSave('plan-1');
    expect(store().dirty).toBe(false);
    modifier();
    store().commitCurrent();
    await laisser();
    expect(surLeDisque('plan-1')?.devis).toEqual(DEVIS);
    expect(store().saves[0].devis).toEqual(DEVIS);
    // Et relu par une app relancée.
    useScanStore.setState({ saves: [], savesCharges: false } as never);
    await store().loadSaves();
    await laisser();
    expect(store().saves[0].devis).toEqual(DEVIS);
  });

  it('laissé en retouche, rouvert, enregistré ou abandonné : intact', async () => {
    store().openSave('plan-1');
    modifier();
    expect(store().mettreDeCote()).toBe('retouche');
    await laisser();
    expect(surLeDisque('plan-1')?.retouche?.plan.devis).toEqual(DEVIS);
    expect(surLeDisque('plan-1')?.devis).toEqual(DEVIS);
    store().enregistrerRetouche('plan-1');
    await laisser();
    expect(surLeDisque('plan-1')?.devis).toEqual(DEVIS);

    store().openSave('plan-1');
    modifier();
    store().revertCurrent();
    modifier();
    store().commitCurrent();
    expect(store().saves[0].devis).toEqual(DEVIS);
  });

  it('dans le brouillon, et dans ce qu’on en reprend', async () => {
    store().openSave('plan-1');
    modifier();
    store().ecrireBrouillon();
    const ecrit = JSON.parse(mockDisque.get(BROUILLON)!);
    expect(ecrit.devis).toEqual(DEVIS);
    store().repartirANeuf();
    useScanStore.setState({ brouillon: ecrit });
    store().reprendreBrouillon();
    expect(store().screen).toBe('result');
    store().commitCurrent();
    await laisser();
    expect(surLeDisque('plan-1')?.devis).toEqual(DEVIS);
  });

  it('dans ses copies, sans le numéro du devis déjà envoyé', () => {
    const id = store().duplicateSave('plan-1')!;
    expect(store().saves.find((s) => s.id === id)!.devis).toEqual(DEVIS_SANS_NUMERO);
    store().openSave('plan-1');
    store().saveAsCopy('Variante');
    const copie = store().currentSaveId!;
    expect(copie).not.toBe('plan-1');
    expect(store().saves.find((s) => s.id === copie)!.devis).toEqual(DEVIS_SANS_NUMERO);
    // Continuer dans la copie ne lui rend pas le numéro de l'original.
    modifier();
    store().commitCurrent();
    expect(store().saves.find((s) => s.id === copie)!.devis).toEqual(DEVIS_SANS_NUMERO);
    expect(store().saves.find((s) => s.id === 'plan-1')!.devis).toEqual(DEVIS);
  });

  it('au compte en ligne : il monte, et il en redescend', async () => {
    store().openSave('plan-1');
    modifier();
    store().commitCurrent();
    await laisser(8000);
    const monte = (deposerPlan as jest.Mock).mock.calls.map((x) => x[1]).find((x) => x.scan === 'plan-1');
    expect(JSON.parse(monte.contenu).devis).toEqual(DEVIS);

    // Le téléphone neuf : la bibliothèque est vide, le compte rend le plan.
    store().reset();
    useScanStore.setState({ saves: [] });
    (catalogueDesPlans as jest.Mock).mockResolvedValueOnce([{ scan: 'plan-1', nom: 'Rue Pasteur', maj: 1, taille: 1 }]);
    (reprendrePlan as jest.Mock).mockResolvedValueOnce({ contenu: monte.contenu });
    const reprise = store().reprendreDuCompte({ identifiant: 'compte-1', jeton: 'jeton-1' });
    await laisser();
    expect(await reprise).toBe(1);
    expect(store().saves[0].devis).toEqual(DEVIS);
  });

  it('à la corbeille, et restauré', async () => {
    store().mettreALaCorbeille('plan-1');
    await laisser();
    expect(surLeDisque('plan-1')?.devis).toEqual(DEVIS);
    store().restaurerDeLaCorbeille('plan-1');
    await laisser();
    expect(surLeDisque('plan-1')?.corbeille).toBeUndefined();
    expect(surLeDisque('plan-1')?.devis).toEqual(DEVIS);
  });

  it('ne passe pas au plan qu’on ouvre ensuite', () => {
    const sans: Partial<typeof PLAN> = { ...PLAN };
    delete sans.devis;
    useScanStore.setState({ saves: [...store().saves, { ...sans, id: 'plan-2', name: 'Voisin' } as never] });
    store().openSave('plan-1');
    store().openSave('plan-2');
    modifier();
    store().commitCurrent();
    const voisin = store().saves.find((s) => s.id === 'plan-2')!;
    expect(voisin.devis?.numero).toBeUndefined();
    expect(voisin.devis?.ajouts ?? []).toEqual([]);
    expect(voisin.devis?.libres).toBeUndefined();
    // Ni à un relevé neuf.
    store().openSave('plan-1');
    store().repartirANeuf();
    useScanStore.setState({ walls: PLAN.walls, rooms: PLAN.rooms as never });
    store().saveAsCopy('Neuf');
    expect(store().saves.find((s) => s.name === 'Neuf')!.devis?.ajouts ?? []).toEqual([]);
  });

  it('se retrouve encore par le numéro du devis envoyé', () => {
    expect(correspondAuPlan(store().saves[0], 'D-2026-0042')).toBe(true);
  });
});

describe('ce que l’artisan avait réglé', () => {
  it('changer son nom ne lui efface rien de ce qu’il avait rempli pour ses devis', async () => {
    const REGLE = {
      nom: 'Électricité Dupont', adresse: '12 rue des Lilas', telephone: '06 12 34 56 78', email: '', siret: '123',
      decennale: 'MAAF n° 123456', formeJuridique: 'SARL', immatriculation: 'RCS Lyon', tvaIntra: 'FR 12', mediateur: 'CM2C',
      coefficient: 1.35, acompte: 40, validite: 60, paiement: 'À réception', dernierDevis: { annee: 2026, rang: 42 },
    };
    mockDisque.set('echoplan.entreprise.v1', JSON.stringify(REGLE));
    await useEntreprise.getState().charger();
    useEntreprise.getState().regler({ nom: 'Dupont & Fils' });
    await laisser();
    expect(JSON.parse(mockDisque.get('echoplan.entreprise.v1')!)).toEqual({ ...REGLE, nom: 'Dupont & Fils' });
  });
});
