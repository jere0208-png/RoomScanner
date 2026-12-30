/**
 * QUITTER LA 3D PAR UN AUTRE CHEMIN QUE SA PASTILLE — superviseur fonctionnalité,
 * 30/12/2026 : « 3D », « Meubler », un meuble choisi, et la page était blanche.
 * La montée efface le plan ; seul le retour par « 2D » le rallumait.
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
import { StyleSheet } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { Iso3DView } from '../src/components/Iso3DView';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { ActionSheet } from '../src/components/Sheet';
import { ResultScreen } from '../src/screens/ResultScreen';
import { Toolbar2D, Toolbar3D } from '../src/screens/result/ResultToolbar';
import { useScanStore } from '../src/store/scanStore';
import type { WallSeg } from '../src/geometry/floorplan';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
const MURS = [mur('n', 0, 0, 6, 0), mur('e', 6, 0, 6, 4), mur('s', 6, 4, 0, 4), mur('o', 0, 4, 0, 0)];

type T = TestRenderer.ReactTestRenderer;
const passer = (t: T, ms: number) => {
  for (let i = 0; i < ms; i += 50) act(() => { jest.advanceTimersByTime(50); });
  return t;
};
const valeur = (v: unknown) => Number((v as { __getValue?: () => number })?.__getValue?.() ?? v ?? 1);
/** Ce qu'il reste du plan à l'écran : toutes les opacités au-dessus de lui. */
const opaciteDuPlan = (t: T) => {
  let o = 1;
  const [plan] = t.root.findAllByType(FloorplanEditor as never);
  for (let n = plan?.parent ?? null; n; n = n.parent) {
    const s = StyleSheet.flatten(n.props.style) as { opacity?: unknown } | undefined;
    if (typeof n.type !== 'string' && s?.opacity !== undefined) o *= valeur(s.opacity);
  }
  return plan ? o : 0;
};
const enTroisD = () => {
  let t!: T;
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T2', walls: MURS, openings: [], objects: [], rooms: [] });
  });
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  passer(t, 1500);
  const [pastille] = t.root.findAll((n) => n.props.accessibilityLabel === '3D' && !!n.props.onPress);
  act(() => pastille.props.onPress());
  const [m] = t.root.findAllByType(Iso3DView as never);
  act(() => (m.props as { onPrete: () => void }).onPrete());
  return t;
};

it.each([0, 100, 300, 2500])('« Meubler » %i ms après la 3D : le plan est là, et sa barre d’édition aussi', (ms) => {
  const t = enTroisD();
  passer(t, ms);
  const barre = t.root.findAllByType(Toolbar3D as never)[0] ?? t.root.findAllByType(Toolbar2D as never)[0];
  act(() => (barre.props as { onAjouterMeuble: () => void }).onAjouterMeuble());
  passer(t, 3000);
  expect(t.root.findAllByType(Toolbar3D as never)).toHaveLength(0);
  expect(opaciteDuPlan(t)).toBe(1);
  const [outils] = t.root.findAllByType(Toolbar2D as never);
  expect((outils.props as { edition: boolean }).edition).toBe(true);
  expect(valeur((outils.props as { anim: unknown }).anim)).toBeCloseTo(1);
  act(() => t.unmount());
});

it('« Ajouter un mur » dans un contour fermé : le mur neuf est choisi, prêt à placer', () => {
  const t = enTroisD();
  passer(t, 2500);
  const avant = new Set(useScanStore.getState().walls.map((w) => w.id));
  act(() => t.root.findAll((n) => n.props.accessibilityLabel === 'Options du plan' && !!n.props.onPress)[0].props.onPress());
  const feuille = t.root.findAllByType(ActionSheet).find((n) => n.props.data)!;
  act(() => feuille.props.data.actions.find((x: { label: string }) => x.label === 'Ajouter un mur').onPress());
  passer(t, 3000);
  const neufs = useScanStore.getState().walls.filter((w) => !avant.has(w.id));
  expect(neufs).toHaveLength(1);
  const [plan] = t.root.findAllByType(FloorplanEditor as never);
  expect((plan.props as { selectedWallId: string | null }).selectedWallId).toBe(neufs[0].id);
  expect(opaciteDuPlan(t)).toBe(1);
  act(() => t.unmount());
});
