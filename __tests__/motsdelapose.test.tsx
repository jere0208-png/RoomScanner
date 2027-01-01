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
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan, type SurfaceData } from 'react-native-room-scan';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { ActionSheet } from '../src/components/Sheet';
import { rangerLesMots } from '../src/geometry/motsDeLaPose';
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

const normesAuto = async (t: TestRenderer.ReactTestRenderer) => {
  await act(async () => { bouton(t, 'Options du plan').props.onPress(); });
  const menu = t.root.findAllByType(ActionSheet).map((x) => x.props.data).find((d) => !!d);
  await act(async () => { menu.actions.find((a: { label: string }) => a.label === 'Tout poser automatiquement').onPress(); });
};
const motsDuPlan = (t: TestRenderer.ReactTestRenderer): string[] => {
  const mots = t.root.findByType(FloorplanEditor).props.pourquoi as Map<string, string> | undefined;
  return st().fixtures.flatMap((f) => mots?.get(f.id) ?? []);
};
/** Le plan après « Continuer », à plat : rien n'est encore posé. */
const planNu = async () => {
  const t = await finDeScan();
  await continuer(t);
  // La fin d'un scan ne pose rien : la norme attend l'appui.
  expect(poses()).toBe(0);
  // Les mots s'écrivent sur le plan à plat.
  await act(async () => { bouton(t, '2D').props.onPress(); });
  for (let i = 0; i < 20; i++) await act(async () => { jest.advanceTimersByTime(200); });
  return t;
};

it('après « Normes auto », ni fenêtre ni page : le plan dit à quoi sert chaque plaque', async () => {
  const t = await planNu();
  await normesAuto(t);
  expect(useAlerte.getState().courante).toBeNull();
  expect(messages()[0]!.texte).toBe(`${poses()} appareils posés. Déplacez-les si besoin.`);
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

it('un mot ne couvre ni un nom, ni un autre mot, ni le mur ; il paraît quand on zoome', () => {
  const mots = [40, 50, 60, 300].map((x, i) => ({ id: `m${i}`, mot: 'Plan de travail', p: { x, y: 10 }, n: { x: 0, y: 1 } }));
  const nom = { x: 0, y: 24, w: 90, h: 14 };
  const ranger = (k: number) =>
    rangerLesMots(mots, { k, rayon: 5, obstacles: [nom], dedans: (coins) => coins.every((c) => c.x > 0 && c.x < 400 && c.y > 4 && c.y < 100) }).map((m) => ({
      x: m.p.x + (m.ecart.x - m.w / 2) * k, y: m.p.y + (m.ecart.y - m.h / 2) * k, w: m.w * k, h: m.h * k,
    }));
  for (const k of [1, 0.5, 0.2]) {
    const b = [nom, ...ranger(k)];
    for (const x of b) for (const y of b) if (x !== y) expect(x.x + x.w <= y.x || y.x + y.w <= x.x || x.y + x.h <= y.y || y.y + y.h <= x.y).toBe(true);
  }
  expect(ranger(1).length).toBeLessThan(4);
  expect(ranger(0.1)).toHaveLength(4);
});

it('un mot se dit une fois par endroit, reste sur son appareil, et cède sa place avant le ménage', () => {
  const m = (id: string, mot: string, x: number) => ({ id, mot, p: { x, y: 0 }, n: { x: 0, y: 1 } });
  const ranger = (mots: ReturnType<typeof m>[], fond = 100) =>
    rangerLesMots(mots, { k: 1, rayon: 5, obstacles: [], dedans: (coins) => coins.every((c) => c.x > 0 && c.x < 400 && c.y > 0 && c.y < fond) });
  // Deux plaques à la télévision, côte à côte ; deux au plan de travail, loin l'une de l'autre.
  expect(ranger([m('a', 'Télévision', 100), m('b', 'Télévision', 125)]).map((x) => x.id)).toEqual(['a']);
  expect(ranger([m('a', 'Canapé', 60), m('b', 'Canapé', 300)])).toHaveLength(2);
  // Dans l'angle, le mot glisse juste ce qu'il faut : plus loin, il nommait le meuble d'à côté.
  const [frigo] = ranger([m('f', 'Réfrigérateur', 26)]);
  expect(Math.abs(frigo.ecart.x)).toBeLessThan(frigo.w * 0.3);
  // Une seule place : le tableau passe avant la prise du ménage.
  expect(ranger([m('x', 'Ménage', 30), m('t', 'Tableau', 30)], 20).map((x) => x.mot)).toEqual(['Tableau']);
});

it('un mot ne couvre pas la lampe ni le détecteur : « Lave-linge » s’écrivait sur le point lumineux', async () => {
  const espion = jest.spyOn(jest.requireActual('../src/geometry/motsDeLaPose') as { rangerLesMots: typeof rangerLesMots }, 'rangerLesMots');
  const t = await planNu();
  await normesAuto(t);
  // Sans dimensions, le plan n'écrit aucun mot.
  await act(async () => { t.root.findByType(FloorplanEditor).findAllByType(View).forEach((n) => n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 520 } } })); });
  const obstacles = () => espion.mock.calls[espion.mock.calls.length - 1][1].obstacles.length;
  const avec = obstacles();
  const auPlafond = st().ceiling.length;
  expect(auPlafond).toBeGreaterThan(0);
  await act(async () => { useScanStore.setState({ ceiling: [] }); });
  expect(avec - obstacles()).toBe(auPlafond);
});

it('entre le mur et le nom de la pièce, le mot glisse juste ce qu’il faut plutôt que de se taire', () => {
  const place = (nom: { x: number; y: number; w: number; h: number }) =>
    rangerLesMots([{ id: 'f', mot: 'Réfrigérateur', p: { x: 170, y: 100 }, n: { x: 0, y: -1 } }], { k: 1, rayon: 5, obstacles: [nom], dedans: (coins) => coins.every((c) => c.x > 0 && c.x < 200 && c.y > 0 && c.y < 105) });
  expect(place({ x: 80, y: 60, w: 45, h: 32 })).toHaveLength(1);
});
