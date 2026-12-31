/**
 * UN VIEUX PLAN NE REMPLACE PAS CELUI, PLUS RÉCENT, DU COMPTE.
 *
 * Un iPhone restauré d'une sauvegarde iCloud retrouve ses plans d'il y a une
 * semaine. Retouché, le vieux plan se datait d'aujourd'hui et écrasait en ligne
 * la version faite entre-temps. On garde les deux, sans rien demander — et
 * jamais une copie de trop quand personne d'autre n'a écrit.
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

/** Le compte, en doublure, avec la vraie règle du serveur : plus vieux, il dit « ok » et n'écrit rien. */
const mockEnLigne = new Map<string, { nom: string; contenu: string; maj: number }>();
let mockReseau = true;
let mockReponsePerdue = false;
let mockReprise = true;
jest.mock('../src/net/coffrePlans', () => ({
  deposerPlan: jest.fn(async (_qui: unknown, p: { scan: string; nom: string; maj: number; contenu: string }) => {
    if (!mockReseau) return false;
    if (p.maj >= (mockEnLigne.get(p.scan)?.maj ?? 0)) {
      mockEnLigne.set(p.scan, { nom: p.nom, contenu: p.contenu, maj: p.maj });
    }
    return !mockReponsePerdue;
  }),
  retirerPlan: jest.fn(async () => true),
  catalogueDesPlans: jest.fn(async () =>
    mockReseau ? [...mockEnLigne].map(([scan, x]) => ({ scan, nom: x.nom, maj: x.maj, taille: 1 })) : null,
  ),
  reprendrePlan: jest.fn(async (_qui: unknown, scan: string) => {
    if (!mockReprise) throw new Error('réseau');
    return mockEnLigne.get(scan) ?? null;
  }),
}));

import { resetPersistCache, useScanStore, type SavedScan } from '../src/store/scanStore';
import { useAccountStore } from '../src/store/accountStore';

const QUI = { identifiant: 'c1', jeton: 'j' };
const st = () => useScanStore.getState();
const plan = (updatedAt: number, notes: string, name = 'Maison Leroy'): SavedScan =>
  ({
    id: 'p', name, createdAt: 1, updatedAt, modelPath: null, client: notes,
    rooms: [], walls: [], openings: [], objects: [],
  }) as SavedScan;
const deposer = (id = 'p') => st().deposerAuCompte(id, QUI);
const retoucher = (updatedAt: number, client: string, id = 'p') =>
  useScanStore.setState({ saves: st().saves.map((x) => (x.id === id ? { ...x, updatedAt, client } : x)) });
/** Ce qu'un autre téléphone du même compte vient d'y mettre. */
const ailleurs = (maj: number, client: string) =>
  mockEnLigne.set('p', { nom: 'Maison Leroy', maj, contenu: JSON.stringify(plan(maj, client)) });
const clientEnLigne = () => JSON.parse(mockEnLigne.get('p')!.contenu).client;
const noms = () => st().saves.map((x) => x.name);

beforeEach(() => {
  mockDisque.clear();
  mockEnLigne.clear();
  mockReseau = true;
  mockReponsePerdue = false;
  mockReprise = true;
  resetPersistCache();
  useAccountStore.setState({ charge: true, compte: { id: 'c1', methode: 'email' } as never, jeton: 'j', pro: true });
  useScanStore.setState({
    saves: [plan(1000, 'départ')],
    savesCharges: true,
    currentSaveId: null,
    screen: 'home',
    brouillon: null,
    choixGarde: null,
    envoiEnLigne: { enAttente: [], dernierEnvoi: null },
  });
});

describe('un plan restauré, puis retouché', () => {
  it('ne remplace pas la version du compte : les deux restent', async () => {
    await deposer();
    ailleurs(5000, 'fait depuis');
    retoucher(9000, 'retouche ici');
    await deposer();

    expect(clientEnLigne()).toBe('fait depuis');
    expect(noms()).toEqual(['Retouches de Maison Leroy', 'Maison Leroy']);
    expect(st().saves.map((x) => x.client)).toEqual(['retouche ici', 'fait depuis']);

    // La copie monte à son tour, et rien ne se dédouble plus.
    const copie = st().saves[0].id;
    await deposer(copie);
    await st().mettreEnLigneCeQuiManque();
    await st().mettreEnLigneCeQuiManque();
    expect(mockEnLigne.get(copie)?.nom).toBe('Retouches de Maison Leroy');
    expect(st().saves).toHaveLength(2);

    // L'original, retouché encore, monte normalement.
    retoucher(9500, 'suite');
    await deposer();
    expect(clientEnLigne()).toBe('suite');
    expect(st().saves).toHaveLength(2);
  });

  it('pas retouché : rien ne monte, rien ne se copie', async () => {
    await deposer();
    ailleurs(5000, 'fait depuis');
    await deposer();
    await st().mettreEnLigneCeQuiManque();
    expect(clientEnLigne()).toBe('fait depuis');
    expect(noms()).toEqual(['Maison Leroy']);
    expect(st().envoiEnLigne.enAttente).toEqual([]);
  });

  it('même quand ce téléphone n’avait encore rien noté', async () => {
    ailleurs(5000, 'fait depuis');
    // Le premier passage de l'app note d'où l'on part, avant toute retouche.
    await st().mettreEnLigneCeQuiManque();
    retoucher(9000, 'retouche ici');
    await deposer();
    expect(clientEnLigne()).toBe('fait depuis');
    expect(st().saves).toHaveLength(2);
  });

  it('ouvert à l’écran, il ne change pas sous les doigts ; il se range ensuite', async () => {
    await deposer();
    ailleurs(5000, 'fait depuis');
    retoucher(9000, 'retouche ici');
    useScanStore.setState({ currentSaveId: 'p', screen: 'result' });
    await deposer();
    expect(clientEnLigne()).toBe('fait depuis');
    expect(noms()).toEqual(['Maison Leroy']);
    expect(st().envoiEnLigne.enAttente).toEqual(['p']);

    useScanStore.setState({ screen: 'home' });
    await st().mettreEnLigneCeQuiManque();
    expect(noms()).toEqual(['Retouches de Maison Leroy', 'Maison Leroy']);
    // L'éditeur a encore la retouche en main : il suit la copie.
    expect(st().currentSaveId).toBe(st().saves[0].id);
  });

  it('la version du compte ne redescend pas : rien ne bouge, et l’on réessaie', async () => {
    await deposer();
    ailleurs(5000, 'fait depuis');
    retoucher(9000, 'retouche ici');
    mockReprise = false;
    await deposer();
    expect(noms()).toEqual(['Maison Leroy']);
    expect(st().saves[0].client).toBe('retouche ici');
    expect(clientEnLigne()).toBe('fait depuis');
    mockReprise = true;
    await st().mettreEnLigneCeQuiManque();
    expect(st().saves).toHaveLength(2);
  });
});

describe('quand tout va bien, aucune copie', () => {
  it('dix retouches de suite', async () => {
    for (let k = 1; k <= 10; k++) {
      retoucher(1000 + k, `n${k}`);
      await deposer();
      await st().mettreEnLigneCeQuiManque();
    }
    expect(st().saves).toHaveLength(1);
    expect(clientEnLigne()).toBe('n10');
  });

  it('deux dépôts lancés ensemble', async () => {
    await deposer();
    retoucher(2000, 'deux');
    await Promise.all([deposer(), deposer()]);
    expect(st().saves).toHaveLength(1);
    expect(clientEnLigne()).toBe('deux');
  });

  it('un envoi arrivé dont la réponse s’est perdue', async () => {
    await deposer();
    retoucher(2000, 'deux');
    mockReponsePerdue = true;
    await deposer();
    expect(st().envoiEnLigne.enAttente).toEqual(['p']);
    mockReponsePerdue = false;
    retoucher(3000, 'trois');
    await deposer();
    expect(st().saves).toHaveLength(1);
    expect(clientEnLigne()).toBe('trois');
  });

  it('sans réseau, rien n’écrase et rien ne se copie : on réessaie', async () => {
    await deposer();
    retoucher(2000, 'deux');
    mockReseau = false;
    await deposer();
    expect(st().envoiEnLigne.enAttente).toEqual(['p']);
    mockReseau = true;
    await st().mettreEnLigneCeQuiManque();
    expect(clientEnLigne()).toBe('deux');
    expect(st().saves).toHaveLength(1);
  });
});

describe('deux téléphones qui n’ont pas la même heure', () => {
  it('repris d’un téléphone en avance, retouché sur un téléphone en retard : ça monte, sans copie', async () => {
    ailleurs(900_000, 'téléphone en avance');
    useScanStore.setState({ saves: [] });
    await st().reprendreDuCompte(QUI);
    retoucher(2000, 'téléphone en retard');
    await deposer();
    expect(clientEnLigne()).toBe('téléphone en retard');
    expect(st().saves).toHaveLength(1);
    retoucher(3000, 'encore');
    await deposer();
    expect(clientEnLigne()).toBe('encore');
    expect(st().saves).toHaveLength(1);
  });

  it('l’autre, en retard, a écrit depuis : sa version reste, même datée d’avant la nôtre', async () => {
    retoucher(900_000, 'ici, en avance');
    await deposer();
    ailleurs(900_001, 'l’autre');
    retoucher(950_000, 'retouche ici');
    await deposer();
    expect(clientEnLigne()).toBe('l’autre');
    expect(st().saves.map((x) => x.client).sort()).toEqual(['l’autre', 'retouche ici']);
  });
});
