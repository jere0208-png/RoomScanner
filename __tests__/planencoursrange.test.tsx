/**
 * « UN PLAN EN COURS VOUS ATTEND » NE SE DEMANDE PLUS — accord du patron :
 * « les questions restent des éléments intempestifs et néfastes pour
 * l'expérience utilisateur ». Scanner, Dessiner, l'exemple ou Siri rangent le
 * plan en cours dans « Mes plans », le disent en passant, et partent.
 *
 * Et RIEN NE SE PERD : le plan est écrit avant qu'on parte ; pas écrit, on ne
 * part pas. Chaque exception a son épreuve.
 */
const mockDisque = new Map<string, string>();
let mockRefus: ((k: string) => boolean) | null = null;
/** Une écriture qui attend qu'on la laisse finir. */
let mockAttente: Promise<void> | null = null;
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    if (mockAttente) await mockAttente;
    if (mockRefus?.(k)) throw new Error('disque plein');
    mockDisque.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockDisque.delete(k);
  }),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan } from 'react-native-room-scan';
import { appartementExemple, NOM_EXEMPLE } from '../src/data/exemple';
import { HomeScreen } from '../src/screens/HomeScreen';
import { useAccountStore } from '../src/store/accountStore';
import { resetPersistCache, useScanStore, type BrouillonScan, type SavedScan } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { useAlerte } from '../src/ui/alerte';
import { useAstuce } from '../src/ui/astuce';
import { etatDAttente } from '../src/ui/miseDeCote';
import { ouvrirLExemple, ouvrirUnPlan } from '../src/ui/ouvrirUnPlan';
import { sansPerdreLeReleve } from '../src/ui/releveInterrompu';

const FILET = 'roomscanner.brouillon.v1';
const cle = (id: string) => `roomscanner.scan.v2.${id}`;
const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number) => ({
  id, type: 'wall' as const, a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25,
});
const VIDE = { openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], photos: [], modelPath: null };
const MURS = [mur('m1', 0, 0, 4, 0), mur('m2', 4, 0, 4, 3)];
const enCours = (plus: Partial<BrouillonScan> = {}): BrouillonScan => ({ at: 5_000, name: 'Visite', walls: MURS, ...VIDE, ...plus });
const plan = (id: string, plus: Partial<SavedScan> = {}): SavedScan => ({
  id, name: `Plan ${id}`, createdAt: 1_000, updatedAt: 1_000, walls: [mur('a1', 0, 0, 9, 0)], ...VIDE, ...plus,
});
const mots = () => {
  const { courante, file } = useAstuce.getState();
  return [courante, ...file].map((x) => x?.texte).filter((x) => !!x);
};
const souffler = async () => {
  for (let i = 0; i < 12; i++) await act(async () => { await Promise.resolve(); });
};

let t: TestRenderer.ReactTestRenderer | null = null;
/** L'accueil, un plan en cours retrouvé sur le disque. */
const accueil = (brouillon: BrouillonScan, saves: SavedScan[] = []) => {
  mockDisque.set(FILET, JSON.stringify(brouillon));
  act(() => {
    useScanStore.setState({ screen: 'home', supported: true, brouillon, saves });
    t = TestRenderer.create(<HomeScreen />);
  });
};
const toucher = async (debut: string) => {
  const b = t!.root.findAll(
    (n) => typeof n.props?.onPress === 'function' && String(n.props?.accessibilityLabel ?? '').startsWith(debut),
  )[0];
  expect([debut, !!b]).toEqual([debut, true]);
  await act(async () => { b.props.onPress(); });
  await souffler();
};

beforeEach(() => {
  jest.useFakeTimers();
  mockDisque.clear();
  mockRefus = null;
  mockAttente = null;
  resetPersistCache();
  (RoomScan.isSupported as jest.Mock).mockResolvedValue(true);
  act(() => {
    useUsage.setState({ charge: true, modeElec: false, choisi: true });
    useAccountStore.setState({ plansUtilises: 0, pro: true, bonusEssais: 0 });
    st().reset();
    useScanStore.setState({ saves: [], currentSaveId: null, panne: null, lectureEnCours: false });
  });
  mockDisque.clear();
  useAlerte.setState({ courante: null, file: [] });
  useAstuce.setState({ courante: null, file: [] });
});
afterEach(() => {
  act(() => t?.unmount());
  t = null;
  jest.useRealTimers();
});

describe('chaque porte range et part, sans question', () => {
  const range = () => {
    expect(useAlerte.getState().courante).toBeNull();
    expect(st().brouillon).toBeNull();
    expect(st().saves).toHaveLength(1);
    expect(st().saves[0]).toMatchObject({ name: 'Visite', walls: [{ id: 'm1' }, { id: 'm2' }] });
    // Un vrai plan, pas un plan de douze heures.
    expect(st().saves[0].supprimeLe).toBeUndefined();
    expect(JSON.parse(mockDisque.get(cle(st().saves[0].id))!).name).toBe('Visite');
    expect(mockDisque.has(FILET)).toBe(false);
    expect(mots()).toEqual(['Plan en cours rangé dans « Mes plans »']);
  };

  it('« Dessiner » : une page vierge', async () => {
    accueil(enCours());
    await toucher('Dessiner un plan');
    range();
    expect([st().screen, st().walls.length]).toEqual(['result', 0]);
  });

  it('« Scanner » : le scan démarre', async () => {
    accueil(enCours());
    await toucher('Commencer le scan');
    range();
    expect(st().screen).toBe('scan');
  });

  it('« Dis Siri, nouveau relevé » : pareil', async () => {
    (RoomScan.start as jest.Mock).mockClear();
    accueil(enCours());
    await act(async () => { st().setRaccourciEnAttente(true); });
    await souffler();
    range();
    expect(RoomScan.start).toHaveBeenCalledTimes(1);
    expect(st().screen).toBe('scan');
  });

  it('l’exemple s’ouvre, et le plan en cours n’est pas dedans', async () => {
    accueil(enCours());
    await act(async () => { ouvrirLExemple(); });
    await souffler();
    range();
    expect([st().screen, st().scanName, st().currentSaveId]).toEqual(['result', NOM_EXEMPLE, null]);
  });

  it('un autre plan de « Mes plans » s’ouvre, l’enregistré intact', async () => {
    accueil(enCours(), [plan('b')]);
    await act(async () => { ouvrirUnPlan('b'); });
    await souffler();
    expect(useAlerte.getState().courante).toBeNull();
    expect(st().currentSaveId).toBe('b');
    expect(st().walls.map((w) => w.id)).toEqual(['a1']);
    expect(st().saves.map((s) => s.name).sort()).toEqual(['Plan b', 'Visite']);
  });

  it('sans plan en cours, on part tout de suite', () => {
    const partir = jest.fn();
    sansPerdreLeReleve(partir);
    expect(partir).toHaveBeenCalledTimes(1);
    expect(mots()).toEqual([]);
  });
});

describe('écrit avant de partir', () => {
  it('le geste attend le disque ; un second appui remplace le premier, il ne passe pas devant', async () => {
    let finir!: () => void;
    mockAttente = new Promise((r) => { finir = r; });
    accueil(enCours());
    const [premier, second] = [jest.fn(), jest.fn()];
    sansPerdreLeReleve(premier);
    await souffler();
    sansPerdreLeReleve(second);
    await souffler();
    expect(premier).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
    // L'accueil n'a pas bougé pendant ce temps.
    expect(st().screen).toBe('home');
    finir();
    await souffler();
    expect(premier).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(st().saves).toHaveLength(1);
  });

  for (const [ou, refuse] of [
    ['le plan', (k: string) => k.startsWith('roomscanner.scan.v2.')],
    ['la liste des plans', (k: string) => !k.startsWith('roomscanner.scan.v2.')],
  ] as const) {
    it(`stockage plein (${ou}) : on ne part pas, rien ne bouge, rien n’est compté, et on le dit`, async () => {
      mockRefus = refuse;
      const brouillon = enCours();
      accueil(brouillon, [plan('b')]);
      const partir = jest.fn();
      sansPerdreLeReleve(partir);
      await souffler();
      expect(partir).not.toHaveBeenCalled();
      expect(useAlerte.getState().courante?.titre).toBe('Le plan en cours n’a pas pu être rangé');
      expect(st().brouillon).toEqual(brouillon);
      expect(mockDisque.get(FILET)).toBe(JSON.stringify(brouillon));
      expect(st().saves.map((s) => s.id)).toEqual(['b']);
      expect([...mockDisque.keys()].filter((k) => k.startsWith('roomscanner.scan.v2.') && k !== cle('b'))).toEqual([]);
      expect([st().screen, st().walls.length, st().currentSaveId, st().dirty]).toEqual(['home', 0, null, false]);
      expect(useAccountStore.getState().plansUtilises).toBe(0);
      expect(st().panne).toBeNull();
      expect(mots()).toEqual([]);
      // De la place retrouvée : le même geste passe, et le plan ne se compte qu'une fois.
      mockRefus = null;
      sansPerdreLeReleve(partir);
      await souffler();
      expect(partir).toHaveBeenCalledTimes(1);
      expect(st().saves).toHaveLength(2);
      expect(useAccountStore.getState().plansUtilises).toBe(1);
    });
  }

  it('stockage plein, la retouche d’un plan enregistré : le plan reste tel quel', async () => {
    mockRefus = () => true;
    const original = plan('p');
    accueil(enCours({ saveId: 'p' }), [original]);
    const partir = jest.fn();
    sansPerdreLeReleve(partir);
    await souffler();
    expect(partir).not.toHaveBeenCalled();
    expect(st().saves).toEqual([original]);
    expect(st().brouillon?.saveId).toBe('p');
  });
});

describe('ce que le plan en cours devient', () => {
  const ranger = async (b: BrouillonScan, saves: SavedScan[] = []) => {
    accueil(b, saves);
    sansPerdreLeReleve(() => st().commencerAuClavier());
    await souffler();
  };
  const comptes = () => useAccountStore.getState().plansUtilises;

  it('un plan neuf compte pour un', async () => {
    await ranger(enCours());
    expect(comptes()).toBe(1);
  });

  it('la retouche d’un plan enregistré s’y écrit, sans en compter un second', async () => {
    await ranger(enCours({ saveId: 'p', name: 'Plan p' }), [plan('p')]);
    expect(st().saves).toHaveLength(1);
    expect(st().saves[0]).toMatchObject({ id: 'p', walls: [{ id: 'm1' }, { id: 'm2' }] });
    expect(st().saves[0].retouche).toBeUndefined();
    expect(comptes()).toBe(0);
    expect(mots()).toEqual(['Modifications enregistrées dans « Plan p »']);
  });

  it('en mode Électricité, elle attend à côté : le plan remis au client n’a pas bougé', async () => {
    act(() => useUsage.setState({ modeElec: true }));
    await ranger(enCours({ saveId: 'p', name: 'Plan p' }), [plan('p')]);
    const [p] = st().saves;
    expect(p.walls.map((w) => w.id)).toEqual(['a1']);
    expect(p.retouche!.plan.walls.map((w) => w.id)).toEqual(['m1', 'm2']);
    expect(etatDAttente(p)?.titre).toBe('À enregistrer');
    expect(JSON.parse(mockDisque.get(cle('p'))!).retouche.plan.walls).toHaveLength(2);
    expect(comptes()).toBe(0);
    expect(mots()).toEqual(['Modifications gardées à côté de « Plan p »']);
    // Rouvert, il reprend ses retouches.
    act(() => st().openSave('p'));
    expect(st().walls.map((w) => w.id)).toEqual(['m1', 'm2']);
    expect(st().dirty).toBe(true);
  });

  it('le mode pas encore lu : on l’attend, sinon la retouche s’écrivait dans le plan remis', async () => {
    mockDisque.set('echoplan.usage.v1', JSON.stringify({ modeElec: true }));
    act(() => useUsage.setState({ charge: false, modeElec: false, choisi: false }));
    await ranger(enCours({ saveId: 'p' }), [plan('p')]);
    expect(st().saves[0].walls.map((w) => w.id)).toEqual(['a1']);
    expect(st().saves[0].retouche).toBeTruthy();
  });

  it('en mode Électricité, un relevé neuf s’enregistre pour de bon', async () => {
    act(() => useUsage.setState({ modeElec: true }));
    await ranger(enCours());
    expect(st().saves[0].supprimeLe).toBeUndefined();
    expect(comptes()).toBe(1);
  });

  it('son dossier est à la corbeille : il devient un plan à lui seul', async () => {
    // Jeté tout à l'heure : au bout de trente jours, l'accueil l'aurait effacé.
    const jete = Date.now();
    await ranger(enCours({ saveId: 'p' }), [plan('p', { corbeille: jete })]);
    expect(st().saves).toHaveLength(2);
    expect(st().saves.find((s) => s.id === 'p')).toMatchObject({ corbeille: jete, walls: [{ id: 'a1' }] });
    expect(comptes()).toBe(1);
  });

  it('des coins pas encore posés deviennent des murs, comme en quittant le plan', async () => {
    const coins = [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 3 }];
    await ranger(enCours({ walls: [], trace: { coins, accroches: [], aimant: true, epaisseur: 0.1, niveau: 0 } }));
    expect(st().saves[0].walls).toHaveLength(2);
    // Et la page vierge ne les a pas reçus.
    expect([st().walls.length, st().traceEnCours]).toEqual([0, null]);
  });

  it('client, adresse, notes et tableau partent avec lui', async () => {
    const existant = { departs: [{ id: 'd1', libelle: 'Four', calibre: 20 }], rangees: 1 } as never;
    await ranger(enCours({ client: 'Client témoin', address: 'Adresse témoin', existant, notes: [{ id: 'n1', text: 'Fuite', at: { x: 1, z: 1 } }] }));
    expect(st().saves[0]).toMatchObject({ client: 'Client témoin', address: 'Adresse témoin', existant, notes: [{ id: 'n1' }] });
    // Rien ne passe au plan suivant.
    expect([st().client, st().notes.length, st().existant]).toEqual(['', 0, null]);
  });
});

describe('l’appartement d’exemple', () => {
  const exemple = (plus: Partial<BrouillonScan> = {}): BrouillonScan => {
    const ex = appartementExemple();
    return {
      at: 5_000, name: NOM_EXEMPLE, walls: ex.walls, openings: ex.openings, objects: ex.objects, rooms: ex.rooms,
      fixtures: ex.fixtures, ceiling: ex.ceiling, photos: [], modelPath: null, notes: [], mesures: [], ...plus,
    };
  };

  it('tel quel, il ne se range pas, et l’on n’en dit rien', async () => {
    accueil(exemple());
    const partir = jest.fn();
    sansPerdreLeReleve(partir);
    await souffler();
    expect(partir).toHaveBeenCalledTimes(1);
    expect(st().saves).toEqual([]);
    expect(mots()).toEqual([]);
    expect(st().brouillon).toBeNull();
    expect(mockDisque.has(FILET)).toBe(false);
  });

  it('retouché, il se garde douze heures, comme en le quittant ; il ne compte pas', async () => {
    accueil(exemple({ objects: [] }));
    sansPerdreLeReleve(() => st().commencerAuClavier());
    await souffler();
    expect(st().saves).toHaveLength(1);
    expect(st().saves[0].supprimeLe).toBeGreaterThan(Date.now());
    expect(useAccountStore.getState().plansUtilises).toBe(0);
    expect(mots()).toEqual(['Plan en cours gardé 12 h dans « Mes plans »']);
  });
});

it('« Jeter le plan en cours ? » se demande toujours : lui ne revient pas', async () => {
  accueil(enCours());
  await toucher('Jeter le plan en cours');
  expect(useAlerte.getState().courante?.titre).toBe('Jeter le plan en cours ?');
  expect(st().brouillon).not.toBeNull();
  act(() => useAlerte.getState().courante!.actions!.find((a) => a.label === 'Jeter')!.onPress!());
  expect(st().brouillon).toBeNull();
  expect(st().saves).toEqual([]);
});
