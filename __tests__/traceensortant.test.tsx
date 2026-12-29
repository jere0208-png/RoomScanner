/**
 * QUITTER LE PLAN PENDANT UN TRACÉ — relevé du testeur « robustesse ».
 *
 * Six coins posés au doigt, la flèche Retour… et le plan n'était nulle part :
 * la sortie rangeait le travail D'ABORD, et les murs ne se posaient qu'au
 * démontage de l'écran, après. L'appui suivant à l'accueil les effaçait.
 *
 * Ce qui est tracé se pose donc avant tout rangement — une seule fois, et
 * comme « Terminer » l'aurait fait.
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
import { useScanStore } from '../src/store/scanStore';
import { useAccountStore } from '../src/store/accountStore';
import { useUsage } from '../src/store/usage';
import type { Pt } from '../src/geometry/floorplan';
import type { Visee } from '../src/geometry/traceMurs';
import { ResultScreen } from '../src/screens/ResultScreen';
import { RetourGlisse } from '../src/components/RetourGlisse';
import { ActionSheet } from '../src/components/Sheet';
import { useAlerte } from '../src/ui/alerte';
import { rangerLeTravail } from '../src/ui/miseDeCote';

const st = () => useScanStore.getState();
type Arbre = TestRenderer.ReactTestRenderer;
let arbre: Arbre | null = null;

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});
beforeEach(() => {
  mockDisque.clear();
  useAccountStore.setState({ plansUtilises: 0, pro: true, bonusEssais: 0 });
  useUsage.setState({ modeElec: false });
  st().reset();
  useScanStore.setState({ saves: [], currentSaveId: null });
});

const dimensionner = (t: Arbre) =>
  act(() => {
    for (const n of t.root.findAllByType(View)) {
      if (typeof n.props.onLayout === 'function') {
        n.props.onLayout({ nativeEvent: { layout: { width: 390, height: 560 } } });
      }
    }
  });
const ecran = () => {
  act(() => {
    arbre = TestRenderer.create(<ResultScreen />);
  });
  dimensionner(arbre!);
  return arbre!;
};
const bouton = (t: Arbre, label: string) =>
  t.root.findAll((n) => n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
const calque = (t: Arbre) =>
  t.root.find((n) => typeof n.props?.onCoin === 'function' && Array.isArray(n.props?.coins) && n.type !== Rect);
const poser = (t: Arbre, p: Pt, accroche: Visee['accroche'] = null) =>
  act(() => calque(t).props.onCoin({ p, accroche, longueur: null, angle: null }));
const options = (t: Arbre) => {
  act(() => t.root.findAll((n) => n.props?.accessibilityLabel === 'Options du plan' && typeof n.props.onPress === 'function')[0].props.onPress());
  return t.root.findAllByType(ActionSheet).map((n) => n.props.data).find((d) => !!d)!;
};
const choisir = (t: Arbre, label: string) => {
  const action = options(t).actions.find((x: { label?: string }) => x.label === label);
  expect(action).toBeTruthy();
  act(() => action.onPress());
  for (const n of t.root.findAllByType(ActionSheet)) if (n.props.data) act(() => n.props.onClose?.());
};
/** L'écran suit le magasin, comme dans `App` : on part, il se démonte. */
const partir = (geste: () => void) =>
  act(() => {
    geste();
    if (st().screen !== 'result') {
      arbre!.unmount();
      arbre = null;
    }
  });

const L: Pt[] = [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 3 }];
const tracerSurPlanVierge = (coins = L) => {
  st().commencerAuClavier();
  const t = ecran();
  act(() => bouton(t, 'Tracer les murs au doigt').props.onPress());
  dimensionner(t);
  coins.forEach((p) => poser(t, p));
  return t;
};

describe('quitter le plan pendant un tracé', () => {
  it.each([false, true])('la flèche Retour range les murs dans Mes plans, une seule fois (électricité : %s)', (modeElec) => {
    useUsage.setState({ modeElec });
    const t = tracerSurPlanVierge();
    partir(() => bouton(t, 'Retour').props.onPress());
    expect(st().saves).toHaveLength(1);
    expect(st().saves[0].walls).toHaveLength(2);
    // Le démontage ne les a pas posés en double.
    expect(st().walls).toHaveLength(2);
    // L'appui suivant n'efface plus rien.
    act(() => st().ouvrirExemple());
    expect(st().saves[0].walls).toHaveLength(2);
  });

  it('le glissé de retour aussi', () => {
    const t = tracerSurPlanVierge();
    partir(() => t.root.findAllByType(RetourGlisse)[0].props.onRetour());
    expect(st().saves).toHaveLength(1);
    expect(st().walls).toHaveLength(2);
  });

  it('« Nouveau scan » range le tracé avant de repartir de zéro', () => {
    const t = tracerSurPlanVierge();
    choisir(t, 'Nouveau scan');
    const scanner = useAlerte.getState().courante!.actions!.find((a) => a.label === 'Scanner')!;
    partir(() => scanner.onPress!());
    expect(st().saves).toHaveLength(1);
    expect(st().saves[0].walls).toHaveLength(2);
  });

  it('un seul coin ne crée rien', () => {
    const t = tracerSurPlanVierge(L.slice(0, 1));
    partir(() => bouton(t, 'Retour').props.onPress());
    expect(st().saves).toHaveLength(0);
    expect(st().walls).toHaveLength(0);
  });

  it('un autre plan ouvert par-dessus (Spotlight) : le tracé reste dans le sien', () => {
    st().commencerAuClavier();
    st().addRoomBox(5, 4, 'Séjour');
    st().commitCurrent();
    const autre = st().currentSaveId!;
    const t = tracerSurPlanVierge();
    act(() => {
      rangerLeTravail();
      st().openSave(autre);
    });
    expect(st().walls).toHaveLength(4);
    expect(st().saves.find((x) => x.id !== autre)!.walls).toHaveLength(2);
    act(() => t.unmount());
    arbre = null;
    expect(st().walls).toHaveLength(4);
  });

  it('la même chose qu’en touchant « Terminer », accroché au plan existant', () => {
    const jouer = (fin: (t: Arbre) => void) => {
      st().commencerAuClavier();
      st().poserLeTrace([{ x: 0, z: 0 }, { x: 6, z: 0 }, { x: 6, z: 4 }, { x: 0, z: 4 }], { ferme: true });
      const coin = st().walls[1].b;
      const t = ecran();
      choisir(t, 'Tracer des murs');
      dimensionner(t);
      poser(t, coin, 'coin');
      poser(t, { x: coin.x + 2, z: coin.z });
      poser(t, { x: coin.x + 2, z: coin.z - 2 });
      fin(t);
      const murs = st().walls.map((w) => [w.a, w.b, w.epaisseur]);
      const pieces = st().rooms.length;
      act(() => arbre?.unmount());
      arbre = null;
      return { murs, pieces };
    };
    const termine = jouer((t) => act(() => bouton(t, 'Terminer le tracé').props.onPress()));
    const sorti = jouer((t) => partir(() => bouton(t, 'Retour').props.onPress()));
    expect(termine.murs.length).toBeGreaterThan(4);
    expect(sorti).toEqual(termine);
  });
});
