/**
 * UN MUR TOUCHÉ DANS « DÉCORER » EST DE FACE, d'où qu'on vienne — superviseur fluidité,
 * 01/01/2027 : depuis le plan 2D, la maquette se relevait par-dessus la vue du mur, et
 * on l'avait de biais.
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
  saitTenir: jest.fn(() => true),
  tenirUnObjet: jest.fn(() => true),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { DecorSheet } from '../src/components/DecorSheet';
import { DEFAULT_VIEW3D, Iso3DView } from '../src/components/Iso3DView';
import { facesDeLaPiece } from '../src/components/mur/useMurEn3D';
import type { WallSeg } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
const MURS = [mur('n', 0, 0, 6, 0), mur('e', 6, 0, 6, 4), mur('s', 6, 4, 0, 4), mur('o', 0, 4, 0, 0)];

type T = TestRenderer.ReactTestRenderer;
const passer = (ms: number) => { for (let i = 0; i < ms; i += 50) act(() => { jest.advanceTimersByTime(50); }); };
const maquette = (t: T) => t.root.findAllByType(Iso3DView as never).find((m) => m.props.onPrete)!.props as React.ComponentProps<typeof Iso3DView>;
const touche = (id: string) => ({ piece: 'r', ...facesDeLaPiece('r').find((f) => f.face.murs.includes(id))!, ici: { x: 2, y: 1.2 } });

const ouvrir = () => {
  let t!: T;
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T2', walls: MURS, openings: [], objects: [], rooms: [{ id: 'r', name: 'Salon', wallIds: MURS.map((w) => w.id), floor: null }] as never });
  });
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  return t;
};
const toucherLeMur = (t: T, id: string) => act(() => t.root.findByType(DecorSheet).props.onMur(touche(id)));
/** La vue, une fois tout arrivé ; `attente` : on touche avant que la maquette soit prête. */
const mene = (depuis: '2D prête' | '2D tout de suite' | '3D' | '3D en mouvement', id: string) => {
  const t = ouvrir();
  if (depuis !== '2D tout de suite') passer(1500);
  if (depuis === '2D prête') act(() => maquette(t).onPrete!());
  if (depuis.startsWith('3D')) {
    act(() => t.root.findAll((n) => n.props.accessibilityLabel === '3D' && !!n.props.onPress)[0].props.onPress());
    act(() => maquette(t).onPrete!());
    passer(depuis === '3D' ? 3000 : 100);
  }
  toucherLeMur(t, id);
  passer(100);
  if (depuis === '2D tout de suite') act(() => maquette(t).onPrete!());
  passer(3000);
  const vue = maquette(t).value;
  const ouvert = !!maquette(t).surCouche;
  return { t, vue, ouvert };
};

it.each(['n', 'e', 's', 'o'])('mur %s : la même vue de face depuis le plan et depuis la 3D', (id) => {
  const ref = mene('3D', id);
  expect(ref.ouvert).toBe(true);
  for (const depuis of ['2D prête', '2D tout de suite', '3D en mouvement'] as const) {
    const ici = mene(depuis, id);
    expect({ depuis, ouvert: ici.ouvert, vue: ici.vue }).toEqual({ depuis, ouvert: true, vue: ref.vue });
    act(() => ici.t.unmount());
  }
  act(() => ref.t.unmount());
});

it('en sortant, le logement entier de trois quarts, jamais couché à plat', () => {
  const { t } = mene('2D prête', 'n');
  act(() => (maquette(t).surCouche!({} as never) as React.ReactElement<{ onFinir: () => void }>).props.onFinir());
  passer(200);
  expect(maquette(t).value).toMatchObject({ tilt: DEFAULT_VIEW3D.tilt, zoom: DEFAULT_VIEW3D.zoom });
  act(() => t.unmount());
});
