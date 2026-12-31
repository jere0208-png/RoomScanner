/**
 * APRÈS « CONTINUER », L'ÉCRAN NE SE DESSINE PAS POUR RIEN — au banc, il se
 * dessinait en entier sans l'installation, puis une seconde fois avec, avant la
 * première image : le bouton restait enfoncé. La pose part dans le même geste.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React, { Profiler } from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan, type SurfaceData } from 'react-native-room-scan';
import { continuerAvecCePlan, useRoomScan } from '../src/native/useRoomScan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useFinDuScan } from '../src/store/finDuScan';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { useAlerte } from '../src/ui/alerte';
import { useAstuce } from '../src/ui/astuce';

const st = () => useScanStore.getState();
let n = 0;
const mur = (ax: number, az: number, bx: number, bz: number): SurfaceData => {
  const l = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / l, (bz - az) / l];
  return {
    id: `${String(++n).padStart(8, '0')}-0000-4000-8000-000000000000`,
    type: 'wall', category: 'wall', length: l, height: 2.5, confidence: 'high',
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, 0, (az + bz) / 2, 1],
  } as SurfaceData;
};
const PIECE = () => [mur(0, 0, 5, 0), mur(5, 0, 5, 4), mur(5, 4, 0, 4), mur(0, 4, 0, 0)];
const LIT = {
  id: '99999999-0000-4000-8000-000000000000', category: 'bed', width: 1.6, height: 0.6, depth: 2,
  transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2.5, -0.95, 1.1, 1],
};

/** À chaque dessin de l'écran : la page de fin est partie, l'installation est là. */
let vus: [boolean, boolean][] = [];

let cmd: ReturnType<typeof useRoomScan>;
const Porteur = () => {
  cmd = useRoomScan();
  return null;
};
let arbres: TestRenderer.ReactTestRenderer[] = [];
const monter = async (el: React.ReactElement) => {
  let t!: TestRenderer.ReactTestRenderer;
  await act(async () => { t = TestRenderer.create(el); });
  arbres.push(t);
  return t;
};
const bouton = (t: TestRenderer.ReactTestRenderer, mot: string) =>
  t.root.findAll((x) => x.props.accessibilityLabel === mot && typeof x.props.onPress === 'function')[0];
/** Scanne, termine : la page de fin de scan est à l'écran. */
const finDeScan = async () => {
  await monter(<Porteur />);
  await act(async () => { await cmd.start(); });
  (RoomScan.stop as jest.Mock).mockResolvedValueOnce({ surfaces: PIECE(), objects: [LIT], modelPath: '', passages: 1 });
  await act(async () => { await cmd.stop(); });
  return monter(
    <Profiler id="plan" onRender={() => vus.push([useFinDuScan.getState().fin === null, st().fixtures.length > 0])}>
      <ResultScreen />
    </Profiler>,
  );
};
const continuer = (t: TestRenderer.ReactTestRenderer) =>
  act(async () => { bouton(t, 'Continuer avec ce plan').props.onPress(); });

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  (RoomScan.isSupported as jest.Mock).mockResolvedValue(true);
  useAlerte.setState({ courante: null, file: [] });
  useAstuce.setState({ courante: null, file: [] });
  act(() => {
    useUsage.setState({ modeElec: true });
    st().reset();
    useScanStore.setState({ saves: [], supported: true } as never);
  });
});
afterEach(() => {
  act(() => arbres.forEach((a) => a.unmount()));
  arbres = [];
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('le plan ne se dessine jamais sans l’installation', async () => {
  const t = await finDeScan();
  vus = [];
  await continuer(t);
  expect(vus.length).toBeGreaterThan(0);
  expect(vus.filter(([partie, posee]) => partie && !posee)).toEqual([]);
  expect(st().arrivage).toBeNull();
});

it('hors mode Électricité, rien ne se pose', async () => {
  act(() => useUsage.setState({ modeElec: false }));
  const t = await finDeScan();
  await continuer(t);
  expect([st().fixtures.length, st().ceiling.length, st().arrivage]).toEqual([0, 0, null]);
});

it('la page fermée sans son bouton : l’installation se pose quand même, une fois', async () => {
  await finDeScan();
  await act(async () => { continuerAvecCePlan(); });
  const pose = st().fixtures.length;
  expect(pose).toBeGreaterThan(0);
  await act(async () => { await jest.advanceTimersByTimeAsync(1000); });
  expect(st().fixtures).toHaveLength(pose);
});
