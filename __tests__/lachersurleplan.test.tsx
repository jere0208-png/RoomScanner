/**
 * LÂCHÉ SUR LE PLAN, LE MEUBLE S'Y POSE — de la tuile au magasin.
 *
 * Le banc `glisserposer` éprouve la tuile d'un côté, l'atterrissage de
 * l'autre, et lit les sources pour le branchement entre les deux. C'est là
 * que ça cassait : au lâcher, l'écran effaçait le cadre du plan AVANT de
 * viser avec lui, et le meuble ne se posait nulle part, sans un mot. Ici le
 * doigt fait tout le chemin : catalogue ouvert, tuile maintenue, tirée,
 * lâchée ; et l'on compte les meubles du plan.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';
import { ResultScreen } from '../src/screens/ResultScreen';
import { catalogItem } from '../src/geometry/catalogue';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';
import { useUsage } from '../src/store/usage';
import type { Pt, WallSeg } from '../src/geometry/floorplan';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id,
  type: 'wall',
  a: { x: ax, z: az },
  b: { x: bx, z: bz },
  height: 2.5,
  yCenter: 1.25,
  roomId: 'r1',
});

/** Un doigt crédible : `PanResponder` recalcule tout depuis `touchHistory`. */
const ev = (p: { x: number; y: number }, t: number, actif = true) => ({
  nativeEvent: {
    touches: actif ? [{ identifier: 0, pageX: p.x, pageY: p.y }] : [],
    changedTouches: [{ identifier: 0, pageX: p.x, pageY: p.y }],
    identifier: 0, pageX: p.x, pageY: p.y, locationX: p.x, locationY: p.y, timestamp: t,
  },
  touchHistory: {
    touchBank: [{
      touchActive: actif, startPageX: p.x, startPageY: p.y, startTimeStamp: t,
      currentPageX: p.x, currentPageY: p.y, currentTimeStamp: t, previousPageX: p.x, previousPageY: p.y, previousTimeStamp: t,
    }],
    numberActiveTouches: actif ? 1 : 0, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: t,
  },
});

/** Le plan dans la fenêtre : il ne commence pas en haut de l'écran. */
const CADRE = { x: 12, y: 160, w: 366, h: 560 };
let t: TestRenderer.ReactTestRenderer;
const meubles = () => useScanStore.getState().objects;

beforeEach(() => {
  act(() => {
    useUsage.setState({ modeElec: false });
    useAstuce.setState({ courante: null, file: [] });
    useScanStore.getState().reset();
    useScanStore.setState({
      screen: 'result',
      scanName: 'Séjour',
      walls: [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('o', 0, 4, 0, 0)],
      openings: [],
      objects: [],
      rooms: [{ id: 'r1', name: 'Séjour', floor: null }] as never,
    });
    t = TestRenderer.create(<ResultScreen />);
  });
  const plan = t.root.findAllByType(FloorplanEditor)[0];
  act(() => {
    for (const n of plan.findAllByType(View))
      if (typeof n.props.onLayout === 'function') n.props.onLayout({ nativeEvent: { layout: { width: CADRE.w, height: CADRE.h } } });
  });
  const hote = plan.findAll((n) => n.instance && typeof n.instance.measureInWindow === 'function')[0];
  hote.instance.measureInWindow = (rendre: (x: number, y: number, w: number, h: number) => void) => {
    // Comme sur l'iPhone : la réponse arrive une image après la demande.
    setTimeout(() => rendre(CADRE.x, CADRE.y, CADRE.w, CADRE.h), 16);
  };
});
afterEach(() => act(() => t.unmount()));

/** Le mot du plan quand il refuse un meuble. */
const refus = () => useAstuce.getState().courante?.texte ?? null;

/** Un point du plan, en mètres, là où il est dans la fenêtre. */
const page = (p: Pt) => {
  const m = t.root.findAllByType(FloorplanEditor)[0].findAll((n) => typeof n.props.mapping?.toPx === 'function')[0].props.mapping;
  const px = m.toPx(p);
  return { x: px.x + CADRE.x, y: px.y + CADRE.y };
};
/** Une tuile du catalogue, la chaise d'office, maintenue jusqu'à se lever. */
const lever = (de: { x: number; y: number }, cherche = '') => {
  // Le bouton s'appelle « Meuble » une fois l'édition ouverte par la première pose.
  act(() => t.root.findAll((n) => /^Meubler?$/.test(n.props.accessibilityLabel ?? '') && typeof n.props.onPress === 'function')[0].props.onPress());
  // La liste arrive par paquets : la chaise est dans le deuxième.
  act(() => jest.advanceTimersByTime(200));
  if (cherche) act(() => t.root.findByType(FurnitureSheet).findAll((n) => typeof n.props.onChangeText === 'function')[0].props.onChangeText(cherche));
  act(() => jest.advanceTimersByTime(400));
  const tuile = t.root
    .findByType(FurnitureSheet)
    .findAll((n) => n.type === View && (cherche ? /^Tête de lit,/ : /^Chaise,/).test(n.props.accessibilityLabel ?? '') && typeof n.props.onResponderGrant === 'function')[0];
  act(() => {
    tuile.props.onStartShouldSetResponder(ev(de, 0));
    tuile.props.onResponderGrant(ev(de, 0));
  });
  act(() => jest.advanceTimersByTime(600));
  return tuile;
};
/** Le geste entier, de la tuile au lâcher. */
const tirer = (vers: { x: number; y: number }, cherche?: string) => {
  const de = { x: 60, y: 600 };
  const tuile = lever(de, cherche);
  act(() => tuile.props.onResponderMove(ev({ x: (de.x + vers.x) / 2, y: (de.y + vers.y) / 2 }, 700)));
  act(() => tuile.props.onResponderMove(ev(vers, 800)));
  act(() => tuile.props.onResponderRelease(ev(vers, 900, false)));
  act(() => jest.advanceTimersByTime(600));
};

it('un meuble de plus, sous le doigt ; un second glisser le suit ; « Annuler » en retire un à la fois', () => {
  tirer(page({ x: 3.2, z: 1.8 }));
  expect(meubles()).toHaveLength(1);
  expect(meubles()[0].transform[12]).toBeCloseTo(3.2, 1);
  expect(meubles()[0].transform[14]).toBeCloseTo(1.8, 1);
  tirer(page({ x: 1.5, z: 2.4 }));
  expect(meubles()).toHaveLength(2);
  expect(meubles()[1].transform[12]).toBeCloseTo(1.5, 1);
  act(() => useScanStore.getState().undo());
  expect(meubles()).toHaveLength(1);
  act(() => useScanStore.getState().undo());
  expect(meubles()).toHaveLength(0);
});

it('levé au-dessus d’une pièce, il ne dit pas « Pas ici » en attendant que le doigt bouge', () => {
  const p = page({ x: 2.5, z: 2 });
  const tuile = lever(p);
  expect(t.root.findByType(FurnitureSheet).props.poseValide).toBe(true);
  act(() => tuile.props.onResponderRelease(ev(p, 900, false)));
  expect(meubles()).toHaveLength(1);
});

it('lâché hors du plan : rien, pas même un message, et le catalogue reste', () => {
  tirer({ x: 200, y: 40 });
  expect(meubles()).toHaveLength(0);
  expect(refus()).toBeNull();
  expect(t.root.findByType(FurnitureSheet).props.visible).toBe(true);
});

it('trop grand : rien ne se pose, le message n’est pas caché sous le catalogue, et dit la place entre les murs', () => {
  act(() => useScanStore.setState((s) => ({ walls: s.walls.map((w) => ({ ...w, a: { x: w.a.x / 10, z: w.a.z }, b: { x: w.b.x / 10, z: w.b.z } })) })));
  tirer(page({ x: 0.25, z: 2 }));
  expect(meubles()).toHaveLength(0);
  expect(refus()).toBe('Chaise ne rentre pas : Séjour n\'offre que 0,36 × 3,86 m.');
  expect(t.root.findByType(FurnitureSheet).props.visible).toBe(false);
});

// Elle devient celle du lit, sans rien de neuf sur le plan : le glissé se taisait, et une deuxième s'annonçait « posée ».
it('une tête de lit lâchée sur le lit se dit comme à l’appui ; la deuxième dit qu’il en a déjà une', () => {
  act(() => void useScanStore.getState().addObject(catalogItem('lit140')!, 2.5, 2));
  act(() => useAstuce.setState({ courante: null, file: [] }));
  const lit = meubles()[0];
  const la = page({ x: lit.transform[12], z: lit.transform[14] });
  tirer(la, 'tête de lit');
  expect(meubles()).toHaveLength(1);
  expect(refus()).toMatch(/^Tête de lit posée/);
  const avant = meubles();
  tirer(la, 'tête de lit');
  expect(meubles()).toBe(avant);
  expect(refus()).toBe('Ce lit a déjà une tête de lit.');
});
