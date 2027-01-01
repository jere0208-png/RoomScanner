/**
 * « 3D » TOUCHÉ PENDANT QUE LE PLAN REVIENT — « Recadrer » glisse 350 ms, et
 * rien n'empêche d'appuyer sur « 3D » entre-temps. La maquette doit se poser là
 * où le plan ARRIVE, le plan finir son chemin dessous, et la 2D reparaître
 * recadrée.
 */
type Appel = { quoi: string; args: unknown[] };
const mockJournal: Appel[] = [];
const mockFins: ((arrivee: boolean) => void)[] = [];
jest.mock('react-native-room-scan', () => {
  const noter = (quoi: string) => (...args: unknown[]) => { mockJournal.push({ quoi, args }); return true; };
  return {
    RoomScan: { isSupported: jest.fn(async () => true), viewModel: jest.fn(async () => false) },
    scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
    laserEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
    RoomScanView: 'RoomScanView',
    RoomScanCanvas: 'RoomScanCanvas',
    RoomScanVisite: 'RoomScanVisite',
    poserCameraDeVisite: noter('camera'),
    poserOrbiteDeMaquette: noter('orbite'),
    poserLeveeDeMaquette: noter('levee'),
    construireLaMaquette: noter('construire'),
    passerLaMaquette: (...args: unknown[]) => {
      mockJournal.push({ quoi: 'passer', args });
      mockFins.push(args[6] as never);
      return true;
    },
  };
});
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Line } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import type { WallSeg } from '../src/geometry/floorplan';
import { doigtsSurLePlan } from '../tools/epreuves/doigts';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
const MURS = [mur('n', 0, 0, 6, 0), mur('e', 6, 0, 6, 4), mur('s', 6, 4, 0, 4), mur('o', 0, 4, 0, 0)];

type T = TestRenderer.ReactTestRenderer;
const finir = () => act(() => { mockFins[mockFins.length - 1]?.(true); });
const passer = (ms: number) => { for (let i = 0; i < ms; i += 20) act(() => { jest.advanceTimersByTime(20); }); };
const mettreEnPage = (t: T) => act(() => {
  for (const n of t.root.findAll((x) => typeof x.type === 'string' && typeof x.props.onLayout === 'function'))
    n.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 600 } } });
});
const natif = (t: T) => t.root.findAll((n) => (n.type as unknown) === 'RoomScanVisite')[0];
const plans = (t: T) => t.root.findAllByType(FloorplanEditor as never);
const touche = (t: T, quoi: '2D' | '3D') =>
  act(() => t.root.findAll((n) => n.props.accessibilityLabel === quoi && !!n.props.onPress)[0].props.onPress());
const appels = (quoi: string) => mockJournal.filter((a) => a.quoi === quoi);

/** Le plan ouvert, la maquette prête dessous, sa première image annoncée. */
const ouvrir = () => {
  mockJournal.length = 0;
  mockFins.length = 0;
  let t!: T;
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T2', walls: MURS, openings: [], objects: [], rooms: [] });
  });
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  mettreEnPage(t);
  passer(1500);
  mettreEnPage(t);
  passer(100);
  act(() => natif(t).props.onPremiereImage());
  passer(100);
  mockJournal.length = 0;
  return t;
};

const plan = (t: T) => plans(t)[0];
const hote = (t: T) => plan(t).findAllByType(View).find((n) => typeof n.props.onLayout === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')!.props;
/** De combien la couche du plan est encore poussée. */
const pousse = (t: T) => {
  const n = plan(t).findAll((x) => x.type === (Animated.View as unknown) && Array.isArray(StyleSheet.flatten(x.props.style)?.transform) && x.findAllByType(Line).length > 0
    && (StyleSheet.flatten(x.props.style).transform as object[]).some((o) => 'rotate' in o))[0];
  // Les quatre premières seules : le repère des chiffres, ensuite, a les siennes.
  const v = Object.assign({}, ...(StyleSheet.flatten(n.props.style).transform as unknown as object[]).slice(0, 4)) as Record<string, { __getValue: () => unknown }>;
  return Math.hypot(Number(v.translateX.__getValue()), Number(v.translateY.__getValue()));
};
const recadrer = (t: T) => t.root.findAll((n) => n.props.accessibilityLabel === 'Recadrer' && !!n.props.onPress)[0];
const glisser = (t: T) => doigtsSurLePlan(() => hote(t), { x: 195, y: 300 }).glisser(20, 150);

/** Les poses de la maquette, le sens et la hauteur du seul départ demandé. */
const course = () => appels('passer')[0].args.slice(1, 4);
/** La place que la maquette prend, le plan déjà recadré et immobile. */
const attendue = () => {
  const t = ouvrir();
  touche(t, '3D');
  const vers = course();
  act(() => t.unmount());
  return vers;
};

it.each([20, 120, 300])('appuyé %i ms après « Recadrer », rien ne reste en chemin', (ms) => {
  const vers = attendue();
  const t = ouvrir();
  glisser(t);
  passer(600);
  act(() => recadrer(t).props.onPress());
  passer(ms);
  expect(pousse(t)).toBeGreaterThan(0);
  touche(t, '3D');
  // La maquette part une fois, posée là où le plan arrive.
  expect(appels('passer')).toHaveLength(1);
  expect(course()).toEqual(vers);
  passer(400);
  expect(pousse(t)).toBeCloseTo(0, 5);
  finir();
  passer(1500);
  // De retour, le plan est à sa place, et il n'y a plus rien à recadrer.
  touche(t, '2D');
  passer(600);
  finir();
  passer(1500);
  expect(pousse(t)).toBeCloseTo(0, 5);
  expect(recadrer(t)).toBeUndefined();
  act(() => t.unmount());
});
