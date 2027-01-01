/**
 * UN LOGEMENT TOUT PRÊT, OUVERT, TOUCHÉ, QUITTÉ — et l'exemple avec lui. Relevé
 * au banc (01/01/2027) : l'exemple décoré s'effaçait au bout de douze heures.
 * Regardé, il ne laisse rien ; touché, il est à quelqu'un et ne s'efface plus.
 */
jest.mock('@react-native-async-storage/async-storage', () => {
  const m = new Map<string, string>();
  return {
    getItem: jest.fn(async (k: string) => m.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => void m.set(k, v)),
    removeItem: jest.fn(async (k: string) => void m.delete(k)),
    multiRemove: jest.fn(async () => undefined),
    getAllKeys: jest.fn(async () => [...m.keys()]),
  };
});
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { logementPret } from '../src/data/logements';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { rangerLeTravail } from '../src/ui/miseDeCote';

const st = () => useScanStore.getState();
let arbre: TestRenderer.ReactTestRenderer | null = null;

beforeEach(() => {
  jest.useFakeTimers();
  st().reset();
  useScanStore.setState({ saves: [], storageLoaded: true } as never);
});
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  jest.useRealTimers();
});

describe.each([
  ['T2', () => st().ouvrirLogement('t2')],
  ['Appartement exemple', () => st().ouvrirExemple()],
])('%s', (nom, ouvrir) => {
  it('regardé puis quitté, il ne laisse rien', () => {
    ouvrir();
    expect(st()).toMatchObject({ screen: 'result', scanName: nom, dirty: false, currentSaveId: null, canUndo: false });
    rangerLeTravail();
    expect(st().saves).toEqual([]);
  });

  it.each<[string, () => void]>([
    ['un meuble retiré', () => st().retirerLesMeubles([st().objects[0].id])],
    ['un nouveau nom', () => st().renameCurrent('Chez nous')],
    ['un décor', () => st().setRoomSol(st().rooms[0].id, 'parquetChene' as never)],
  ])('%s : il est à elle, et ne s’efface jamais seul', (_, geste) => {
    ouvrir();
    geste();
    expect(st().dirty).toBe(true);
    rangerLeTravail();
    expect(st().saves).toHaveLength(1);
    expect(st().saves[0].supprimeLe).toBeUndefined();
    st().purgerLesEchus(Date.now() + 365 * 24 * 3600 * 1000);
    expect(st().saves).toHaveLength(1);
  });

  it('le rouvrir en crée un autre, sous un autre nom', () => {
    ouvrir();
    st().retirerLesMeubles([st().objects[0].id]);
    rangerLeTravail();
    ouvrir();
    expect(st()).toMatchObject({ scanName: `${nom} 2`, currentSaveId: null, dirty: false });
    st().retirerLesMeubles([st().objects[0].id]);
    rangerLeTravail();
    expect(st().saves.map((x) => x.name).sort()).toEqual([nom, `${nom} 2`]);
  });
});

it('« Retirer tous les meubles » se rend d’un seul « Annuler »', () => {
  st().ouvrirLogement('t3');
  const avant = st().objects;
  st().retirerLesMeubles(avant.map((o) => o.id));
  expect(st().objects).toEqual([]);
  expect(st().walls).toHaveLength(logementPret('t3').walls.length);
  st().undo();
  expect(st().objects).toEqual(avant);
  expect(st().canUndo).toBe(false);
});

const bouton = (nom: string) => arbre!.root.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function')[0];

it('de « Dessiner », un appui ouvre le T2 meublé, et la maquette se prépare derrière le plan', () => {
  st().commencerAuClavier();
  act(() => {
    arbre = TestRenderer.create(<ResultScreen />);
  });
  act(() => bouton('T2, 1 chambre · 46 m²').props.onPress());
  expect(st()).toMatchObject({ scanName: 'T2', planVierge: false });
  expect(st().objects.length).toBeGreaterThan(15);
  // Le geste est consommé : la bascule vers la 3D est partie.
  expect(st().gesteDOuverture).toBeNull();
  // Regardé seulement : rien ne s'enregistre.
  act(() => jest.advanceTimersByTime(12_000));
  expect(st().saves).toEqual([]);
});

it('envoyé, il se garde', () => {
  st().ouvrirLogement('studio');
  act(() => {
    arbre = TestRenderer.create(<ResultScreen />);
  });
  act(() => bouton('Exporter ou imprimer le plan').props.onPress());
  const feuille = arbre!.root.findAll((n) => typeof n.props.onPdf === 'function' && n.props.visible)[0];
  act(() => feuille.props.onImage());
  expect(st().saves.map((x) => [x.name, x.supprimeLe])).toEqual([['Studio', undefined]]);
});
