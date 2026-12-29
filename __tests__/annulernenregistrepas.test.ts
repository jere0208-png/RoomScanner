/**
 * « ANNULER » N'ENREGISTRE PAS — relevé du testeur « robustesse ».
 *
 * Six prises et une note ajoutées, l'app fermée par iOS, le relevé repris :
 * on tourne un lit, on touche « Annuler »… et l'en-tête disait « Dernière
 * MAJ ». Le bouton « Enregistrer » disparaissait, et la sortie, croyant le
 * plan à l'abri, effaçait le brouillon — les prises et la note avec.
 *
 * L'historique d'un plan qu'on ouvre part de zéro, et ce zéro se prenait
 * toujours pour l'état enregistré. Il ne l'est que si le plan qu'on ouvre
 * est vraiment celui de la bibliothèque.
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

import { useScanStore, type BrouillonScan } from '../src/store/scanStore';
import { useAccountStore } from '../src/store/accountStore';
import { useUsage } from '../src/store/usage';
import { rangerLeTravail } from '../src/ui/miseDeCote';

const st = () => useScanStore.getState();
const BROUILLON = 'roomscanner.brouillon.v1';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  mockDisque.clear();
  useAccountStore.setState({ plansUtilises: 0, pro: true, bonusEssais: 0 });
  useUsage.setState({ modeElec: true });
  st().reset();
  useScanStore.setState({ saves: [], currentSaveId: null });
});

/** Un plan en bibliothèque : une pièce, enregistrée. */
const planEnregistre = () => {
  st().commencerAuClavier();
  st().addRoomBox(5, 4, 'Séjour');
  st().commitCurrent();
  return st().currentSaveId!;
};

/** Le même, trois notes de plus, l'app tuée, le relevé repris. */
const releveRepris = () => {
  const id = planEnregistre();
  for (let i = 0; i < 3; i++) st().addNote(`note ${i}`, { x: 1 + i, z: 1 });
  st().ecrireBrouillon();
  const b = JSON.parse(mockDisque.get(BROUILLON)!) as BrouillonScan;
  st().reset();
  useScanStore.setState({ brouillon: b });
  st().reprendreBrouillon();
  return id;
};

const unGeste = () => st().addNote('un geste', { x: 2, z: 2 });

describe('un plan ouvert modifié le reste après « Annuler »', () => {
  it('le relevé repris d’un brouillon : ni « enregistré », ni perdu en sortant', () => {
    const id = releveRepris();
    unGeste();
    st().undo();
    expect(st().notes).toHaveLength(3);
    expect(st().dirty).toBe(true);
    rangerLeTravail();
    st().openSave(id);
    expect(st().notes).toHaveLength(3);
  });

  it('« Rétablir » non plus ne le dit pas enregistré', () => {
    releveRepris();
    unGeste();
    st().undo();
    st().redo();
    expect(st().dirty).toBe(true);
  });

  it('le plan rouvert avec des modifications gardées à côté garde son « Enregistrer »', () => {
    const id = planEnregistre();
    st().addNote('gardée à côté', { x: 1, z: 1 });
    st().mettreDeCote();
    st().openSave(id);
    expect(st().dirty).toBe(true);
    unGeste();
    st().undo();
    expect(st().dirty).toBe(true);
  });

  it('le plan papier lu, même quand deux plans lus le même jour portent le même nom', () => {
    const lu = () => {
      planEnregistre();
      const { walls, openings, rooms } = st();
      return { walls, openings, rooms, fixtures: [], ceiling: [] } as never;
    };
    const plan = lu();
    st().ouvrirPlanLu(plan, 'Plan lu le 29/12/2026');
    st().commitCurrent();
    const avant = st().saves.length;
    st().ouvrirPlanLu(plan, 'Plan lu le 29/12/2026');
    unGeste();
    st().undo();
    expect(st().dirty).toBe(true);
    rangerLeTravail();
    expect(st().saves).toHaveLength(avant + 1);
  });
});

describe('et l’enregistrement remet tout d’aplomb', () => {
  it('enregistré, il est propre ; annuler le salit, rétablir le rend propre', () => {
    releveRepris();
    unGeste();
    st().commitCurrent();
    expect(st().dirty).toBe(false);
    st().undo();
    expect(st().dirty).toBe(true);
    st().redo();
    expect(st().dirty).toBe(false);
    unGeste();
    st().undo();
    expect(st().dirty).toBe(false);
  });

  it('enregistré sans un geste depuis la reprise, un geste annulé le rend propre', () => {
    releveRepris();
    st().commitCurrent();
    unGeste();
    expect(st().dirty).toBe(true);
    st().undo();
    expect(st().dirty).toBe(false);
  });
});

describe('un plan propre reste propre, même après un plan modifié', () => {
  it('ouvert depuis la bibliothèque, sorti d’un relevé modifié', () => {
    const id = planEnregistre();
    st().reset();
    planEnregistre();
    unGeste();
    st().openSave(id);
    expect(st().dirty).toBe(false);
    unGeste();
    st().undo();
    expect(st().dirty).toBe(false);
  });

  it('l’exemple ouvert, et « revenir à la version enregistrée »', () => {
    planEnregistre();
    unGeste();
    st().ouvrirExemple();
    unGeste();
    st().undo();
    expect(st().dirty).toBe(false);

    planEnregistre();
    unGeste();
    st().revertCurrent();
    unGeste();
    st().undo();
    expect(st().dirty).toBe(false);
  });

  it('un nouveau relevé commencé après un plan modifié', () => {
    planEnregistre();
    unGeste();
    expect(st().dirty).toBe(true);
    st().reset();
    expect(st().dirty).toBe(false);
    st().commencerAuClavier();
    st().addRoomBox(3, 3, 'Chambre');
    st().commitCurrent();
    unGeste();
    st().undo();
    expect(st().dirty).toBe(false);
  });
});
