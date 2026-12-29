/**
 * UN APPEL PENDANT UN TRACÉ — relevé du testeur « robustesse ».
 *
 * Six coins posés au doigt, le téléphone sonne, iOS ferme l'app : accueil
 * vierge, rien sur le disque. Le brouillon ne connaissait que des murs, et
 * des coins n'en sont pas encore.
 *
 * Le brouillon retient donc les coins, TELS QUELS : les poser en murs au
 * passage en arrière-plan aurait volé son tracé à celui qui revient d'un
 * simple appel, et qui n'a plus qu'à continuer.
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

import React from 'react';
import { View } from 'react-native';
import { Rect } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { brouillonAuDepart, resetPersistCache, useScanStore } from '../src/store/scanStore';
import { useAccountStore } from '../src/store/accountStore';
import { useUsage } from '../src/store/usage';
import type { Pt } from '../src/geometry/floorplan';
import { metaDuBrouillon } from '../src/screens/HomeScreen';
import { ResultScreen } from '../src/screens/ResultScreen';
import { rangerLeTravail } from '../src/ui/miseDeCote';

const BROUILLON = 'roomscanner.brouillon.v1';
const st = () => useScanStore.getState();
type Arbre = TestRenderer.ReactTestRenderer;
let arbre: Arbre | null = null;

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
const demonter = () => {
  act(() => arbre?.unmount());
  arbre = null;
};
afterEach(demonter);
beforeEach(() => {
  mockDisque.clear();
  resetPersistCache();
  useAccountStore.setState({ plansUtilises: 0, pro: true, bonusEssais: 0 });
  useUsage.setState({ modeElec: true });
  st().reset();
  useScanStore.setState({ saves: [], currentSaveId: null });
});

const ecran = () => {
  act(() => {
    arbre = TestRenderer.create(<ResultScreen />);
  });
  dimensionner(arbre!);
  return arbre!;
};
const dimensionner = (t: Arbre) =>
  act(() => {
    for (const n of t.root.findAllByType(View)) {
      if (typeof n.props.onLayout === 'function') {
        n.props.onLayout({ nativeEvent: { layout: { width: 390, height: 560 } } });
      }
    }
  });
const bouton = (t: Arbre, label: string) =>
  t.root.findAll((n) => n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
const calque = (t: Arbre) =>
  t.root.find((n) => typeof n.props?.onCoin === 'function' && Array.isArray(n.props?.coins) && n.type !== Rect);
const poser = (t: Arbre, p: Pt) =>
  act(() => calque(t).props.onCoin({ p, accroche: null, longueur: null, angle: null }));

const L: Pt[] = [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 3 }];
const tracer = (coins = L) => {
  st().commencerAuClavier();
  const t = ecran();
  act(() => bouton(t, 'Tracer les murs au doigt').props.onPress());
  dimensionner(t);
  coins.forEach((p) => poser(t, p));
  return t;
};

/** iOS ferme l'app sans prévenir : seul reste ce que le disque avait. */
const tuerEtRelancer = async () => {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(1000);
  });
  const disque = new Map(mockDisque);
  demonter();
  st().reset();
  useScanStore.setState({ saves: [], currentSaveId: null, brouillon: null });
  resetPersistCache();
  await act(async () => {
    await jest.advanceTimersByTimeAsync(1000);
  });
  mockDisque.clear();
  disque.forEach((v, k) => mockDisque.set(k, v));
  await act(async () => {
    await st().loadSaves();
  });
};

describe('celui qui revient d’un appel', () => {
  it('retrouve son tracé intact : il continue, il annule un coin, il termine', () => {
    const t = tracer();
    act(() => brouillonAuDepart());
    expect(st().walls).toHaveLength(0);
    expect(calque(t).props.coins).toEqual(L);
    poser(t, { x: 0, z: 3 });
    act(() => bouton(t, 'Annuler le dernier coin').props.onPress());
    expect(calque(t).props.coins).toEqual(L);
    act(() => bouton(t, 'Terminer le tracé').props.onPress());
    expect(st().walls).toHaveLength(2);
  });
});

describe('l’app fermée par iOS', () => {
  it('le tracé revient, en édition, prêt à continuer', async () => {
    tracer();
    act(() => brouillonAuDepart());
    await tuerEtRelancer();
    expect(st().brouillon).toBeTruthy();
    // L'accueil ne dit pas « Pas encore de mur » : on jetterait la carte.
    expect(metaDuBrouillon(st().brouillon!)).toContain('2 murs');
    act(() => st().reprendreBrouillon());
    const t = ecran();
    expect(st().walls).toHaveLength(0);
    // Pas de mur, donc pas d'« Enregistrer » qui ne ferait rien.
    expect(st().dirty).toBe(false);
    expect(calque(t).props.coins).toEqual(L);
    poser(t, { x: 0, z: 3 });
    act(() => bouton(t, 'Fermer la pièce').props.onPress());
    expect(st().rooms).toHaveLength(1);
    expect(st().walls).toHaveLength(4);
  });

  it('repris puis quitté sans y toucher : les murs sont dans Mes plans', async () => {
    tracer();
    act(() => brouillonAuDepart());
    await tuerEtRelancer();
    act(() => st().reprendreBrouillon());
    ecran();
    act(() => rangerLeTravail());
    expect(st().saves).toHaveLength(1);
    expect(st().saves[0].walls).toHaveLength(2);
  });

  it('un seul coin ne vaut pas une reprise', async () => {
    tracer(L.slice(0, 1));
    act(() => brouillonAuDepart());
    await tuerEtRelancer();
    expect(st().brouillon).toBeNull();
  });

  it('un tracé à l’étage revient à l’étage, dans un plan qui reste enregistré', async () => {
    st().commencerAuClavier();
    st().addRoomBox(5, 4, 'Séjour');
    st().commitCurrent();
    const id = st().currentSaveId!;
    act(() =>
      useScanStore.setState({
        niveauCourant: 1,
        traceEnCours: { coins: L, accroches: [null, null, null], aimant: true, epaisseur: 0.07 },
      }),
    );
    act(() => brouillonAuDepart());
    await tuerEtRelancer();
    act(() => st().reprendreBrouillon());
    expect(st().currentSaveId).toBe(id);
    expect(st().niveauCourant).toBe(1);
    // Des coins posés ne changent pas le plan : il est toujours celui enregistré.
    expect(st().dirty).toBe(false);
    act(() => st().poserLeTraceEnCours());
    const neufs = st().walls.filter((w) => w.niveau === 1);
    expect(neufs).toHaveLength(2);
    expect(neufs[0].epaisseur).toBe(0.07);
    expect(st().dirty).toBe(true);
    st().undo();
    st().undo();
    expect(st().dirty).toBe(false);
  });
});

it('le tracé fini, ses coins quittent le brouillon', () => {
  const t = tracer();
  act(() => brouillonAuDepart());
  expect(JSON.parse(mockDisque.get(BROUILLON)!).trace.coins).toHaveLength(3);
  act(() => bouton(t, 'Terminer le tracé').props.onPress());
  act(() => brouillonAuDepart());
  const b = JSON.parse(mockDisque.get(BROUILLON)!);
  expect(b.trace).toBeUndefined();
  expect(b.walls).toHaveLength(2);
});

it('un tracé abîmé sur le disque n’empêche pas de reprendre les murs', async () => {
  st().commencerAuClavier();
  st().addRoomBox(5, 4, 'Séjour');
  st().ecrireBrouillon();
  const b = JSON.parse(mockDisque.get(BROUILLON)!);
  mockDisque.set(BROUILLON, JSON.stringify({ ...b, trace: { coins: [{ x: null, z: 0 }, { x: 1 }] } }));
  await act(async () => {
    await st().loadSaves();
  });
  act(() => st().reprendreBrouillon());
  expect(st().walls).toHaveLength(4);
  expect(st().traceEnCours).toBeNull();
});
