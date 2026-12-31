/**
 * APRÈS « CONTINUER », RIEN À COCHER — demande du patron : « les questions
 * restent des éléments intempestifs et néfastes pour l'expérience utilisateur ».
 * « Ce que le scan a trouvé » s'ouvrait en mode Électricité, tout coché
 * d'avance : l'app fait maintenant ce que faisait « C'est bon », le dit, et un
 * seul « Annuler » retire tout ce qu'elle a posé.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan, type SurfaceData } from 'react-native-room-scan';
import { ChoixScan } from '../src/components/ChoixScan';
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

it('« Continuer » pose l’installation et le dit : ni fenêtre, ni alerte', async () => {
  const t = await finDeScan();
  // Tant qu'on n'a pas continué, rien ne se pose : on peut encore refaire le scan.
  expect(poses()).toBe(0);
  await continuer(t);
  expect(t.root.findAllByType(ChoixScan)).toHaveLength(0);
  expect(useAlerte.getState().courante).toBeNull();
  expect(poses()).toBeGreaterThan(0);
  expect(messages().map((m) => m!.texte)).toEqual([`${poses()} appareils posés. Tout se déplace.`]);
  // Les meubles détectés étaient cochés, eux aussi : ils restent.
  expect(st().objects).toHaveLength(1);
  expect(st().arrivage).toBeNull();
});

it('un seul « Annuler » retire tout, et rien d’autre', async () => {
  const t = await finDeScan();
  const avant = JSON.stringify([st().walls, st().rooms, st().objects, st().openings]);
  await continuer(t);
  const annuler = messages()[0]!.action!;
  expect(annuler.label).toBe('Annuler');
  await act(async () => { annuler.faire(); });
  expect(poses()).toBe(0);
  expect(JSON.stringify([st().walls, st().rooms, st().objects, st().openings])).toBe(avant);
});

it('annulée, elle ne revient pas d’elle-même quand on rouvre l’écran', async () => {
  const t = await finDeScan();
  await continuer(t);
  await act(async () => { messages()[0]!.action!.faire(); });
  act(() => t.unmount());
  arbres = arbres.filter((a) => a !== t);
  await monter(<ResultScreen />);
  expect(poses()).toBe(0);
});

it('« Normes auto », dans le menu du plan, la repose', async () => {
  const t = await finDeScan();
  await continuer(t);
  await act(async () => { messages()[0]!.action!.faire(); });
  await act(async () => { bouton(t, 'Options du plan').props.onPress(); });
  const menu = t.root.findAllByType(ActionSheet).map((x) => x.props.data).find((d) => !!d);
  await act(async () => { menu.actions.find((a: { label: string }) => a.label === 'Normes auto').onPress(); });
  expect(poses()).toBeGreaterThan(0);
});

it('hors mode Électricité, rien ne se pose et rien ne se dit', async () => {
  act(() => useUsage.setState({ modeElec: false }));
  const t = await finDeScan();
  await continuer(t);
  expect(poses()).toBe(0);
  expect(messages()).toEqual([]);
  expect(st().arrivage).toBeNull();
});
