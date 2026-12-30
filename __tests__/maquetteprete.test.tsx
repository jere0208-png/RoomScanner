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
import TestRenderer, { act } from 'react-test-renderer';
import { Iso3DView } from '../src/components/Iso3DView';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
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
