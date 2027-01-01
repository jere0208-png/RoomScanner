/**
 * LA 3D EST PRÊTE AVANT QU'ON LA DEMANDE — relevé du patron (30/12/2026) :
 * « améliorer la rapidité du passage du 2D en 3D. On voit le temps de chargement ».
 */
jest.mock('react-native-room-scan', () => ({
  RoomScan: { isSupported: jest.fn(async () => true), viewModel: jest.fn(async () => false) },
  scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  laserEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  RoomScanView: 'RoomScanView',
  RoomScanCanvas: 'RoomScanCanvas',
  RoomScanVisite: 'RoomScanVisite',
  poserCameraDeVisite: jest.fn(() => true),
  poserOrbiteDeMaquette: jest.fn(() => true),
  poserLeveeDeMaquette: jest.fn(() => true),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Animated } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { Iso3DView } from '../src/components/Iso3DView';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import type { WallSeg } from '../src/geometry/floorplan';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
const MURS = [mur('n', 0, 0, 6, 0), mur('e', 6, 0, 6, 4), mur('s', 6, 4, 0, 4), mur('o', 0, 4, 0, 0)];

const passer = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
const maquettes = (t: TestRenderer.ReactTestRenderer) => t.root.findAllByType(Iso3DView as never);
const ouvrir = () => {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T2', walls: MURS, openings: [], objects: [], rooms: [] });
  });
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  return t;
};

it('le plan au repos, la maquette se monte dessous : à plat, ni touchée ni lue', () => {
  const t = ouvrir();
  expect(maquettes(t)).toHaveLength(0);
  passer(1500);
  const [m] = maquettes(t);
  expect(m.props.passage).toBe('attente');
  let hote = m.parent!;
  while (hote.props.pointerEvents === undefined) hote = hote.parent!;
  expect(hote.props.pointerEvents).toBe('none');
  expect(hote.props.accessibilityElementsHidden).toBe(true);
  act(() => t.unmount());
});

it('une retouche du plan la retire, le repos suivant la refait', () => {
  const t = ouvrir();
  passer(1500);
  act(() => useScanStore.setState({ walls: [...MURS, mur('c', 3, 0, 3, 4)] }));
  expect(maquettes(t)).toHaveLength(0);
  passer(1500);
  expect(maquettes(t)).toHaveLength(1);
  act(() => t.unmount());
});

it('un doigt posé sur le plan : elle attend qu’il se lève', () => {
  const t = ouvrir();
  const [plan] = t.root.findAll((n) => typeof n.type === 'string' && !!n.props.onTouchCancel && n.props.pointerEvents === 'auto');
  act(() => plan.props.onTouchStart());
  passer(4000);
  expect(maquettes(t)).toHaveLength(0);
  act(() => plan.props.onTouchEnd());
  passer(1500);
  expect(maquettes(t)).toHaveLength(1);
  act(() => t.unmount());
});

it('retoucher l’écran ne redessine pas la maquette endormie', () => {
  const t = ouvrir();
  passer(1500);
  const avant = maquettes(t)[0].props;
  act(() => useScanStore.setState({ scanName: 'Autre nom' }));
  expect(maquettes(t)[0].props).toBe(avant);
  act(() => t.unmount());
});

/*
 * ELLE SE BÂTIT MORCEAU PAR MORCEAU (01/01/2027) : d'un trait, un T3 gelait le plan
 * 157 ms juste après son ouverture, et trente pièces 451.
 */
describe('préparée par petits morceaux', () => {
  const natives = (t: TestRenderer.ReactTestRenderer) => t.root.findAll((n) => n.props.testID === 'maquette-native' && typeof n.type === 'string');
  const plan = (t: TestRenderer.ReactTestRenderer) => t.root.findAll((n) => typeof n.type === 'string' && !!n.props.onTouchCancel && n.props.pointerEvents === 'auto')[0];
  const miseEnPage = (t: TestRenderer.ReactTestRenderer) =>
    act(() => maquettes(t)[0].findAll((n) => typeof n.type === 'string' && !!n.props.onLayout).forEach((n) => n.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 600 } } })));
  /** Jusqu'au tour où elle se monte, sans un de plus. */
  const jusquAuMontage = (t: TestRenderer.ReactTestRenderer) => {
    for (let i = 0; i < 400 && !maquettes(t).length; i++) passer(10);
    expect(maquettes(t)).toHaveLength(1);
    miseEnPage(t);
  };

  it('montée vide, un doigt posé la suspend, levé elle se finit', () => {
    const t = ouvrir();
    jusquAuMontage(t);
    act(() => plan(t).props.onTouchStart());
    passer(8000);
    expect(natives(t)).toHaveLength(0);
    act(() => plan(t).props.onTouchEnd());
    passer(400);
    expect(natives(t)).toHaveLength(0);
    passer(3000);
    expect(natives(t)).toHaveLength(1);
    act(() => t.unmount());
  });

  it('demandée avant d’être finie, elle se presse et se montre', () => {
    const t = ouvrir();
    jusquAuMontage(t);
    act(() => plan(t).props.onTouchStart());
    act(() => t.root.findAll((n) => n.props.accessibilityLabel === '3D' && !!n.props.onPress)[0].props.onPress());
    passer(1500);
    expect(natives(t)).toHaveLength(1);
    act(() => t.unmount());
  });

  it('une retouche l’abandonne, la quitter aussi : plus rien ne travaille', () => {
    const t = ouvrir();
    jusquAuMontage(t);
    act(() => useScanStore.setState({ walls: [...MURS, mur('c', 3, 0, 3, 4)] }));
    expect(maquettes(t)).toHaveLength(0);
    jusquAuMontage(t);
    act(() => t.unmount());
    const avant = jest.getTimerCount();
    jest.advanceTimersByTime(5000);
    expect(jest.getTimerCount()).toBeLessThanOrEqual(avant);
  });

  it('le même dessin que d’un trait', () => {
    const t = ouvrir();
    jusquAuMontage(t);
    passer(4000);
    const props = maquettes(t)[0].props as React.ComponentProps<typeof Iso3DView>;
    const morceaux = natives(t)[0].props;
    let d!: TestRenderer.ReactTestRenderer;
    act(() => { d = TestRenderer.create(<Iso3DView {...props} parEtapes={undefined} commandes={undefined} />); });
    miseEnPage(d);
    const trait = natives(d)[0].props;
    for (const k of ['maillage', 'orientes', 'ecorche', 'legers', 'aretes', 'meubles'] as const) expect([k, morceaux[k]]).toEqual([k, trait[k]]);
    act(() => { d.unmount(); t.unmount(); });
  });
});

/*
 * ENDORMIE SOUS LE PLAN, ELLE NE BAT PAS (01/01/2027) : le souffle des lampes et l'onde des
 * prises tournaient sans fin là où personne ne les voit, 44 à 61 ms de calcul par seconde.
 */
it('des lampes allumées : rien ne bouge sous le plan 2D, tout reprend en 3D, tout s’arrête au retour', () => {
  let t!: TestRenderer.ReactTestRenderer;
  // Hors du mode Électricité, les lampes sont allumées d'office.
  act(() => { useUsage.setState({ charge: true, modeElec: false, choisi: true }); useScanStore.getState().reset(); useScanStore.getState().ouvrirExemple(); });
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  passer(4000);
  const props = maquettes(t)[0].props as React.ComponentProps<typeof Iso3DView>;
  act(() => t.unmount());

  const enCours = new Set<object>();
  const vraie = Animated.loop;
  const espion = jest.spyOn(Animated, 'loop').mockImplementation((...a) => {
    const b = vraie(...a);
    return { ...b, start: (f) => { enCours.add(b); b.start(f); }, stop: () => { enCours.delete(b); b.stop(); } };
  });
  const voir = (passage: typeof props.passage) => <Iso3DView {...props} passage={passage} commandes={undefined} />;
  act(() => { t = TestRenderer.create(voir('attente')); });
  passer(3000);
  const suite = [enCours.size];
  for (const p of ['monte', null, 'descend', 'attente', null, 'attente'] as const) {
    act(() => t.update(voir(p)));
    passer(2000);
    suite.push(enCours.size);
  }
  act(() => t.unmount());
  espion.mockRestore();
  expect(suite).toEqual([0, 2, 2, 2, 0, 2, 0]);
  expect(enCours.size).toBe(0);
});
