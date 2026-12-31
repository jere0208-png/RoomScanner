/**
 * TROIS FILETS SE CROISENT — l'étage ou la pièce coupés par une panne retrouvent
 * leur plan (`ajout`), le plan en cours se range sans question
 * (`rangerLeBrouillon`), et la copie de secours ne s'efface qu'une fois écrite.
 * Chacun passe par `reprendreBrouillon` : aucun ne doit perdre ce que l'autre tient.
 */
const mockDisque = new Map<string, string>();
let mockRefus: (cle: string) => boolean = () => false;
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    if (mockRefus(k)) throw new Error('disque plein');
    mockDisque.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockDisque.delete(k);
  }),
}));

// La règle du natif : rendue deux fois au plus, sauf « garder ».
let mockCopie: string | null = null;
let mockDejaLue: string | null = null;
jest.mock('react-native-room-scan', () => ({
  RoomScan: {
    prendreLeSecours: async () => {
      const rendue = mockCopie ?? mockDejaLue;
      mockDejaLue = mockCopie;
      mockCopie = null;
      return rendue;
    },
    effacerLeSecours: () => {
      mockCopie = null;
      mockDejaLue = null;
    },
    garderLeSecours: () => {
      mockCopie = mockCopie ?? mockDejaLue;
      mockDejaLue = null;
    },
  },
  scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })) },
}));

import { useAccountStore } from '../src/store/accountStore';
import { resetPersistCache, useScanStore, type BrouillonScan, type SavedScan } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { rangerLePlanEnCours } from '../src/ui/miseDeCote';

const FILET = 'roomscanner.brouillon.v1';
const AT = Date.now() - 60_000;
const st = () => useScanStore.getState();
const finalizeEtage = st().finalizeEtage;
const copieLa = () => (mockCopie ?? mockDejaLue) !== null;
const surLeDisque = () => JSON.parse(mockDisque.get(FILET) ?? 'null') as BrouillonScan | null;
const planEcrit = (id: string) => JSON.parse(mockDisque.get(`roomscanner.scan.v2.${id}`) ?? 'null') as SavedScan | null;
const niveaux = (p: { walls: { niveau?: number }[] } | null | undefined) =>
  [...new Set((p?.walls ?? []).map((w) => w.niveau ?? 0))].sort();

const mur = (id: string, cx: number, cz: number, length: number, alongZ = false) => ({
  id, type: 'wall', length, height: 2.5, confidence: 'medium',
  transform: alongZ
    ? [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, cx, 1.25, cz, 1]
    : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, cx, 1.25, cz, 1],
});
const chambre = (p: string) => ({
  objects: [], sections: [], sols: [],
  surfaces: [mur(`${p}n`, 2, 0, 4), mur(`${p}s`, 2, 3, 4), mur(`${p}o`, 0, 1.5, 3, true), mur(`${p}e`, 4, 1.5, 3, true)],
});

/** L'app se ferme et se rouvre : il ne reste que le disque et la copie. */
const relancer = async () => {
  const disque = [...mockDisque];
  resetPersistCache();
  st().reset();
  await jest.advanceTimersByTimeAsync(2000);
  mockDisque.clear();
  disque.forEach(([k, v]) => mockDisque.set(k, v));
  useScanStore.setState({ saves: [], brouillon: null, choixGarde: null, scanning: false, currentSaveId: null, screen: 'home', panne: null });
  await st().loadSaves();
  await jest.advanceTimersByTimeAsync(2000);
};

/** Le rez-de-chaussée, enregistré ou non, et l'étage (ou la pièce) coupé par une panne. */
const panne = async (x: { range: boolean; genre?: 'etage' | 'complement' }) => {
  st().finalize({ modelPath: '', ...chambre('r'), trajet: [] } as never);
  const { walls, openings, objects, rooms } = st();
  const plan = {
    name: 'Maison', walls, openings, objects, rooms, fixtures: [], ceiling: [], photos: [], modelPath: null, client: 'C', cleDuReleve: 'cle-rdc',
  };
  st().reset();
  await jest.advanceTimersByTimeAsync(2000);
  mockDisque.clear();
  if (x.range) {
    mockDisque.set('roomscanner.scan.v2.p1', JSON.stringify({ ...plan, id: 'p1', createdAt: AT - 9000, updatedAt: AT - 9000 }));
    mockDisque.set('roomscanner.index.v2', JSON.stringify(['p1']));
  } else mockDisque.set(FILET, JSON.stringify({ ...plan, at: AT - 5000 }));
  mockDisque.set('roomscanner.ajout.v1', JSON.stringify({
    at: AT - 5000, genre: x.genre ?? 'etage', niveau: x.genre === 'complement' ? 0 : 1, cle: 'cle-rdc', ...(x.range ? { saveId: 'p1' } : {}),
  }));
  mockCopie = JSON.stringify({ at: AT, trajet: [1, 1, 2, 1.5, 3, 2], ...chambre('h') });
  mockDejaLue = null;
  // `finalize` a compté le rez-de-chaussée : on compte à partir d'ici.
  useAccountStore.setState({ plansUtilises: 0 });
  await relancer();
  expect(st().brouillon?.ajout?.genre).toBe(x.genre ?? 'etage');
};
const sansAjoutPossible = () =>
  useScanStore.setState({
    finalizeEtage: () => {
      throw new Error('relevé que cette version ne sait pas poser');
    },
  });

beforeEach(() => {
  jest.useFakeTimers();
  resetPersistCache();
  mockDisque.clear();
  mockRefus = () => false;
  useScanStore.setState({ finalizeEtage });
  useUsage.setState({ charge: true, modeElec: false, choisi: true });
  useAccountStore.setState({ plansUtilises: 0, pro: false, bonusEssais: 0 });
});
afterEach(() => jest.useRealTimers());

describe('ranger un plan dont l’étage a été coupé', () => {
  it('l’étage entre dans son plan enregistré, sans afficher le plan ni le compter deux fois', async () => {
    await panne({ range: true });
    expect(await rangerLePlanEnCours()).toBe('enregistre');
    expect(st().screen).toBe('home');
    expect(st().saves.map((x) => x.id)).toEqual(['p1']);
    expect(niveaux(planEcrit('p1'))).toEqual([0, 1]);
    expect(planEcrit('p1')?.walls).toHaveLength(8);
    expect(useAccountStore.getState().plansUtilises).toBe(0);
    await jest.advanceTimersByTimeAsync(2000);
    expect([st().brouillon, surLeDisque(), copieLa()]).toEqual([null, null, false]);
  });

  it('jamais enregistré : un seul plan, avec ses deux niveaux', async () => {
    await panne({ range: false });
    expect(await rangerLePlanEnCours()).toBe('neuf');
    expect(st().saves).toHaveLength(1);
    expect(niveaux(planEcrit(st().saves[0].id))).toEqual([0, 1]);
    expect(useAccountStore.getState().plansUtilises).toBe(1);
  });

  it('la pièce à côté aussi', async () => {
    await panne({ range: true, genre: 'complement' });
    expect(await rangerLePlanEnCours()).toBe('enregistre');
    expect(planEcrit('p1')?.walls).toHaveLength(8);
    expect(st().screen).toBe('home');
  });
});

describe('l’étage ne peut pas s’ajouter', () => {
  it('« Reprendre » : le plan revient tel quel, et l’étage est à part pour douze heures', async () => {
    await panne({ range: true });
    sansAjoutPossible();
    st().reprendreBrouillon();
    await jest.advanceTimersByTimeAsync(2000);
    expect(niveaux(st())).toEqual([0]);
    expect(st().currentSaveId).toBe('p1');
    const aPart = planEcrit(`secours-${AT}`);
    expect(aPart?.walls).toHaveLength(4);
    expect(aPart?.supprimeLe).toBeGreaterThan(Date.now());
    // Écrit à part, le brouillon n'a plus à le porter.
    expect(surLeDisque()?.ajout).toBeUndefined();
  });

  it('disque plein : le brouillon garde l’étage jusqu’à ce qu’il soit écrit à part', async () => {
    await panne({ range: true });
    sansAjoutPossible();
    // Le brouillon passe encore ; un plan de plus, non.
    mockRefus = (k) => k.includes('secours-');
    st().reprendreBrouillon();
    await jest.advanceTimersByTimeAsync(70_000);
    expect(surLeDisque()?.ajout?.releve).toBeTruthy();
    mockRefus = () => false;
    await jest.advanceTimersByTimeAsync(70_000);
    expect(planEcrit(`secours-${AT}`)?.walls).toHaveLength(4);
    expect(surLeDisque()?.ajout).toBeUndefined();
    expect(st().saves).toHaveLength(2);
  });

  it('pendant le rangement : le plan d’un côté, l’étage de l’autre', async () => {
    await panne({ range: false });
    sansAjoutPossible();
    expect(await rangerLePlanEnCours()).toBe('neuf');
    await jest.advanceTimersByTimeAsync(2000);
    expect(st().saves).toHaveLength(2);
    expect(planEcrit(`secours-${AT}`)?.walls).toHaveLength(4);
    expect(niveaux(planEcrit(st().saves.find((x) => !x.supprimeLe)!.id))).toEqual([0]);
    expect(st().screen).toBe('home');
  });
});

describe('disque plein pendant le rangement', () => {
  it.each([
    ['particulier, plan enregistré', false, true],
    ['électricien, plan enregistré', true, true],
    ['particulier, plan neuf', false, false],
  ])('%s : rien n’est perdu, et la fois d’après aboutit', async (_, modeElec, range) => {
    await panne({ range });
    useUsage.setState({ modeElec });
    mockRefus = (k) => k.includes('.scan.v2.');
    expect(await rangerLePlanEnCours()).toBe('echec');
    await jest.advanceTimersByTimeAsync(2000);
    expect(st().brouillon?.ajout?.genre).toBe('etage');
    expect(st().screen).toBe('home');
    expect(st().saves.map((x) => x.walls.length)).toEqual(range ? [4] : []);

    // L'app se ferme là : le disque, à lui seul, tient les deux niveaux.
    mockRefus = () => false;
    await relancer();
    expect(st().brouillon).not.toBeNull();
    expect(await rangerLePlanEnCours()).toBe(modeElec ? 'retouche' : range ? 'enregistre' : 'neuf');
    expect(st().saves).toHaveLength(1);
    const ecrit = planEcrit(st().saves[0].id);
    expect(niveaux(modeElec ? (ecrit?.retouche?.plan as never) : ecrit)).toEqual([0, 1]);
  });
});

describe('la copie est lue, et le brouillon ne s’écrit pas', () => {
  it('l’étage se propose avec son plan, et revient à chaque lancement', async () => {
    mockRefus = (k) => k === FILET;
    await panne({ range: true });
    for (let i = 0; i < 3; i++) {
      expect(copieLa()).toBe(true);
      expect(surLeDisque()).toBeNull();
      await relancer();
      expect(st().brouillon?.ajout?.genre).toBe('etage');
    }
  });

  it('rangé, il est dans son plan : la copie s’en va, et rien ne revient', async () => {
    mockRefus = (k) => k === FILET;
    await panne({ range: true });
    expect(await rangerLePlanEnCours()).toBe('enregistre');
    await jest.advanceTimersByTimeAsync(2000);
    expect(copieLa()).toBe(false);
    await relancer();
    expect(st().brouillon).toBeNull();
    expect(niveaux(st().saves[0])).toEqual([0, 1]);
  });

  it('disque tout à fait plein, rangement compris : la copie reste', async () => {
    mockRefus = (k) => k === FILET;
    await panne({ range: true });
    mockRefus = () => true;
    expect(await rangerLePlanEnCours()).toBe('echec');
    await jest.advanceTimersByTimeAsync(2000);
    expect(copieLa()).toBe(true);
    mockRefus = () => false;
    await relancer();
    expect(st().brouillon?.ajout?.genre).toBe('etage');
  });
});
