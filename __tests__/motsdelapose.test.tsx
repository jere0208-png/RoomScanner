/**
 * « NORMES AUTO » SE LIT SUR LE PLAN — cap du patron : « il faut simplifier au
 * maximum visuellement pour guider l'utilisateur naturellement ». Une fenêtre
 * s'ouvrait par-dessus le plan avec « Contrôle : Poser une 20 A × 3 » : elle
 * cachait ce qu'elle racontait. Chaque plaque neuve porte maintenant son mot
 * (« Lit », « Plan de travail »), et un seul « Annuler » retire tout.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan, type SurfaceData } from 'react-native-room-scan';
import { FixtureLayer } from '../src/components/FixtureLayer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { ActionSheet } from '../src/components/Sheet';
import { wallQuads, type WallSeg } from '../src/geometry/floorplan';
import { useRoomScan } from '../src/native/useRoomScan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { useAlerte } from '../src/ui/alerte';
import { light } from '../src/theme';
import { useAstuce } from '../src/ui/astuce';
import Svg, { Text as SvgText } from 'react-native-svg';
import type { Fixture } from '../src/geometry/electrical';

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
const poses = () => st().fixtures.length + st().ceiling.length;
const messages = () => {
  const { courante, file } = useAstuce.getState();
  return [courante, ...file].filter((x) => !!x).filter((x) => /appareil/.test(x!.texte));
};
/** Scanne, termine : la page de fin de scan est à l'écran. */
const finDeScan = async () => {
  await monter(<Porteur />);
  await act(async () => { await cmd.start(); });
  (RoomScan.stop as jest.Mock).mockResolvedValueOnce({ surfaces: PIECE(), objects: [LIT], modelPath: '', passages: 1 });
  await act(async () => { await cmd.stop(); });
  return monter(<ResultScreen />);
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

const normesAuto = async (t: TestRenderer.ReactTestRenderer) => {
  await act(async () => { bouton(t, 'Options du plan').props.onPress(); });
  const menu = t.root.findAllByType(ActionSheet).map((x) => x.props.data).find((d) => !!d);
  await act(async () => { menu.actions.find((a: { label: string }) => a.label === 'Normes auto').onPress(); });
};
const motsDuPlan = (t: TestRenderer.ReactTestRenderer): string[] => [...((t.root.findByType(FloorplanEditor).props.pourquoi as Map<string, string>) ?? new Map()).values()];
/** Le plan rouvert après « Continuer » puis « Annuler » : plus rien n'est posé. */
const planNu = async () => {
  const t = await finDeScan();
  await continuer(t);
  await act(async () => { messages()[0]!.action!.faire(); });
  expect(poses()).toBe(0);
  return t;
};

it('après « Normes auto », ni fenêtre ni page : le plan dit à quoi sert chaque plaque', async () => {
  const t = await planNu();
  await normesAuto(t);
  expect(useAlerte.getState().courante).toBeNull();
  expect(messages()[0]!.texte).toBe(`${poses()} appareils posés. Tout se déplace.`);
  expect(motsDuPlan(t)).toContain('Lit');
});

it('« Annuler » retire la pose et ses mots en une fois', async () => {
  const t = await planNu();
  await normesAuto(t);
  await act(async () => { messages()[0]!.action!.faire(); });
  expect(poses()).toBe(0);
  expect(motsDuPlan(t)).toEqual([]);
});

it('dès qu’on prend un appareil, les mots s’effacent : on travaille', async () => {
  const t = await planNu();
  await normesAuto(t);
  const f = st().fixtures[0];
  await act(async () => { t.root.findByType(FloorplanEditor).props.onSelectFixture(f.id, f.wallId); });
  expect(motsDuPlan(t)).toEqual([]);
});

it('deux mots ne se couvrent jamais, et un groupe n’en porte qu’un', () => {
  const m = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1' });
  const murs = [m('n', 0, 0, 5, 0), m('e', 5, 0, 5, 4), m('s', 5, 4, 0, 4), m('o', 0, 4, 0, 0)];
  const f = (id: string, along: number, plus: Partial<Fixture> = {}): Fixture => ({ id, kind: 'prise', wallId: 'n', along, height: 1.1, side: 1, ...plus });
  const fixtures = [f('a', 1, { group: 'g' }), f('b', 1.07, { group: 'g' }), f('c', 1.35), f('d', 1.6), f('e', 4)];
  const pourquoi = new Map(fixtures.map((x) => [x.id, 'Plan de travail']));
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(
      <Svg width={400} height={400}>
        <FixtureLayer walls={murs} fixtures={fixtures} quads={wallQuads(murs)} viewRot={0} elecLod={1} pourquoi={pourquoi} c={light}
          mapping={{ scale: 60, toPx: (p: { x: number; z: number }) => ({ x: 20 + p.x * 60, y: 20 + p.z * 60 }) } as never} />
      </Svg>,
    );
  });
  arbres.push(t);
  const mots = t.root.findAllByType(SvgText).filter((x) => x.props.children === 'Plan de travail').map((x) => ({ x: x.props.x as number, y: x.props.y as number }));
  expect(mots.length).toBeGreaterThanOrEqual(2);
  expect(mots.length).toBeLessThanOrEqual(4);
  for (const a of mots) for (const b of mots) if (a !== b) expect(Math.abs(a.x - b.x) > 70 || Math.abs(a.y - b.y) >= 15).toBe(true);
});
