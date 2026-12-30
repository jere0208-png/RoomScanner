/**
 * LA VISITE PART DE LA PIÈCE QU'ON A ISOLÉE.
 *
 * On réduit la maquette au bureau (« Pièce isolée »), on touche « Visiter » :
 * la visite s'ouvrait au séjour, la plus grande pièce. « Décorer », lui,
 * s'ouvre déjà sur la pièce isolée. Et une pièce où l'on ne tient pas debout
 * (un placard plein) rend l'entrée habituelle, jamais un écran vide.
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
import { Exploration } from '../src/components/Exploration';
import { Toolbar3D } from '../src/screens/result/ResultToolbar';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { detectRooms, type WallSeg } from '../src/geometry/floorplan';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id,
  type: 'wall',
  a: { x: ax, z: az },
  b: { x: bx, z: bz },
  height: 2.5,
  yCenter: 1.25,
});
// Un séjour de 6 × 4, un bureau de 3 × 4 à côté.
const MURS = [
  mur('n1', 0, 0, 6, 0),
  mur('n2', 6, 0, 9, 0),
  mur('e', 9, 0, 9, 4),
  mur('s2', 9, 4, 6, 4),
  mur('s1', 6, 4, 0, 4),
  mur('o', 0, 4, 0, 0),
  mur('c', 6, 0, 6, 4),
];
const ROOMS = detectRooms(MURS).map((r, i) => ({
  id: `p${i}`,
  name: Math.min(...r.outline.map((p) => p.x)) < 1 ? 'Séjour' : 'Bureau',
  wallIds: r.wallIds,
  floor: null,
}));
const bureau = ROOMS.find((r) => r.name === 'Bureau')!.id;

/** Un meuble plein, posé là : `l` × `p` mètres, centré. */
const plein = (x: number, z: number, l: number, p: number) => ({
  id: 'plein',
  category: 'storage',
  width: l,
  depth: p,
  height: 2,
  confidence: 'high',
  transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 1, z, 1],
});
const poser = (objects: unknown[] = []) =>
  act(() => {
    useUsage.setState({ modeElec: false });
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T2', walls: MURS, openings: [], objects: objects as never, rooms: ROOMS as never });
  });
const cameraX = (t: TestRenderer.ReactTestRenderer) =>
  (t.root.findAll((n) => n.type === ('RoomScanVisite' as never))[0].props.camera as number[])[0];
const entrer = (piece?: string | null) => {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<Exploration visible pieceInitiale={piece} onClose={() => {}} />);
  });
  act(() => {
    jest.advanceTimersByTime(50);
  });
  const x = cameraX(t);
  act(() => t.unmount());
  return x;
};

it('on entre dans la pièce demandée ; sans elle, dans la plus grande', () => {
  poser();
  expect(entrer(bureau)).toBeGreaterThan(6);
  expect(entrer(null)).toBeLessThan(6);
});

it('pas la place d’y tenir : l’entrée habituelle', () => {
  poser([plein(7.5, 2, 3, 4)]);
  expect(entrer(bureau)).toBeLessThan(6);
});

it('l’écran du plan donne à la visite la pièce isolée', () => {
  poser();
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  const visite = () => t.root.findByType(Exploration).props.pieceInitiale ?? null;
  expect(visite()).toBeNull();
  const vers3D = t.root.findAll((n) => n.props.accessibilityLabel === '3D' && typeof n.props.onPress === 'function')[0];
  act(() => vers3D.props.onPress());
  for (let k = 0; k < 10; k++) act(() => jest.advanceTimersByTime(200));
  act(() => t.root.findByType(Toolbar3D).props.setPieceIsolee(bureau));
  expect(visite()).toBe(bureau);
  act(() => t.unmount());
});

it('de retour sur le plan, tout le logement revient : la 3D ne rouvre pas sur la seule pièce', () => {
  poser();
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  const aller = (vue: '2D' | '3D') => {
    act(() => t.root.findAll((n) => n.props.accessibilityLabel === vue && typeof n.props.onPress === 'function')[0].props.onPress());
    for (let k = 0; k < 12; k++) act(() => jest.advanceTimersByTime(200));
  };
  aller('3D');
  act(() => t.root.findByType(Toolbar3D).props.setPieceIsolee(bureau));
  aller('2D');
  aller('3D');
  expect(t.root.findByType(Toolbar3D).props.pieceIsolee).toBeNull();
  act(() => t.unmount());
});
