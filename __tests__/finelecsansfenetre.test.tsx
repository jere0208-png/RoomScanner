/**
 * UN SCAN REND UN PLAN, PAS UNE INSTALLATION — demande du patron, 31/12/2026 :
 * « la norme NF C 15-100 s'impose après un scan directement, alors que
 * l'utilisateur […] n'a pas forcément envie de mettre ses points élec ».
 * Même en mode Électricité : rien ne se pose, rien ne se compte, rien ne se
 * demande. « Normes auto » attend dans le menu du plan.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan, type SurfaceData } from 'react-native-room-scan';
import { ControlePastille } from '../src/components/ControlePastille';
import { DiagnosticSheet } from '../src/components/DiagnosticSheet';
import { ActionSheet } from '../src/components/Sheet';
import { useRoomScan } from '../src/native/useRoomScan';
import { ResultScreen } from '../src/screens/ResultScreen';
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

it.each([true, false])('« Continuer » (mode Électricité : %s) : ni prise, ni message, ni fenêtre, ni compte', async (modeElec) => {
  act(() => useUsage.setState({ modeElec }));
  const t = await finDeScan();
  await continuer(t);
  await act(async () => { await jest.advanceTimersByTimeAsync(1000); });
  expect(poses()).toBe(0);
  expect(messages()).toEqual([]);
  expect(useAlerte.getState().courante).toBeNull();
  expect(t.root.findAll((x) => x.props.accessibilityRole === 'checkbox')).toHaveLength(0);
  expect(t.root.findAllByProps({ testID: 'compte-alertes' })).toHaveLength(0);
  // Les meubles détectés restent.
  expect(st().objects).toHaveLength(1);
  expect(st().arrivage).toBeNull();
});

it('un défaut du relevé se compte seul : aucune prise « manquante » avec lui', async () => {
  const t = await finDeScan();
  await continuer(t);
  // Une ouverture dans le mur : la pièce n'est plus close.
  await act(async () => { useScanStore.setState({ walls: st().walls.map((w, i) => (i === 0 ? { ...w, b: { x: w.b.x - 1.2, z: w.b.z } } : w)) }); });
  await act(async () => { await jest.advanceTimersByTimeAsync(1000); });
  const pastille = t.root.findByType(ControlePastille).props;
  expect(pastille.releve).toBe(true);
  const feuille = t.root.findByType(DiagnosticSheet).props.issues;
  expect(feuille.length).toBeGreaterThan(0);
  expect(feuille.filter((i: { key: string }) => i.key.startsWith('e'))).toEqual([]);
  expect(pastille.alertes).toBe(feuille.filter((i: { severity: string }) => i.severity === 'alerte').length);
});

it('« Normes auto », dans le menu du plan, pose quand on le demande ; la norme compte alors', async () => {
  const t = await finDeScan();
  await continuer(t);
  await act(async () => { bouton(t, 'Options du plan').props.onPress(); });
  const menu = t.root.findAllByType(ActionSheet).map((x) => x.props.data).find((d) => !!d);
  await act(async () => { menu.actions.find((a: { label: string }) => a.label === 'Tout poser automatiquement').onPress(); });
  expect(poses()).toBeGreaterThan(0);
  expect(t.root.findByType(ControlePastille).props).toMatchObject({ commence: true, releve: false });
});

it('une lampe des idées d’éclairage, et son interrupteur, ne réveillent pas la norme', async () => {
  const t = await finDeScan();
  await continuer(t);
  await act(async () => {
    useScanStore.setState({
      ceiling: [{ id: 'ecl-pt-1-0', kind: 'dcl', x: 2.5, z: 2, switchIds: ['ecl-int-1-1'] }],
      fixtures: [{ id: 'ecl-int-1-1', wallId: st().walls[0].id, kind: 'inter', offset: 0.6, height: 1.1 }],
    } as never);
  });
  await act(async () => { await jest.advanceTimersByTimeAsync(1000); });
  const pastille = t.root.findByType(ControlePastille).props;
  expect(pastille.alertes).toBe(0);
  expect(pastille.commence).toBe(false);
});
