/**
 * AU REPOS, RIEN NE TOURNE SANS QU'ON LE VOIE (01/01/2027). Une animation sans fin
 * occupe chaque image du téléphone, même cachée sous une feuille : les lampes de la
 * maquette endormie prenaient 44 à 61 ms par seconde sous le plan 2D. Écran par écran,
 * la liste de celles qui tournent ; une nouvelle venue doit s'y inscrire, et se voir.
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
import { Animated } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { Iso3DView } from '../src/components/Iso3DView';
import { DiagnosticSheet } from '../src/components/DiagnosticSheet';
import { HomeScreen } from '../src/screens/HomeScreen';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';
import { ResultScreen } from '../src/screens/ResultScreen';
import { atterrir, volerLAction } from '../src/store/planEnVol';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

const enCours = new Map<object, string>();
const vraie = Animated.loop;
beforeAll(() => {
  jest.useFakeTimers();
  // Une boucle se nomme par le fichier qui la lance.
  jest.spyOn(Animated, 'loop').mockImplementation((...a) => {
    const nom = /src\/(?:components|screens|ui)\/(?:\w+\/)*(\w+)\.tsx?/.exec((new Error().stack ?? '').replace(/rienNeTourne\S*/g, ''))?.[1] ?? '?';
    const b = vraie(...a);
    return { ...b, start: (f) => { enCours.set(b, nom); b.start(f); }, stop: () => { enCours.delete(b); b.stop(); } };
  });
});
afterAll(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  // L'écran parti, rien ne reste.
  const reste = tournent();
  enCours.clear();
  expect(reste).toEqual([]);
});
const passer = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
const tournent = () => [...enCours.values()].sort();
const presser = (t: TestRenderer.ReactTestRenderer, nom: string | RegExp) => {
  const [b] = t.root.findAll((n) => !!n.props.onPress && typeof n.props.accessibilityLabel === 'string' && (typeof nom === 'string' ? n.props.accessibilityLabel === nom : nom.test(n.props.accessibilityLabel)));
  if (!b) throw new Error(`introuvable : ${nom} dans ${[...new Set(t.root.findAll((n) => !!n.props.onPress && !!n.props.accessibilityLabel).map((n) => n.props.accessibilityLabel))].join(' | ')}`);
  act(() => { b.props.onPress(); });
  passer(6000);
};
const miseEnPage = (t: TestRenderer.ReactTestRenderer) =>
  act(() => t.root.findAll((n) => typeof n.type === 'string' && !!n.props.onLayout).forEach((n) => n.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 700 } } })));
/** La carte graphique dit sa première image. */
const dessiner = (t: TestRenderer.ReactTestRenderer) => {
  miseEnPage(t);
  passer(3000);
  act(() => t.root.findAll((n) => typeof n.type === 'string' && !!n.props.onPremiereImage).forEach((n) => n.props.onPremiereImage()));
  passer(6000);
};
const ouvrir = (elec: boolean) => {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => { useUsage.setState({ charge: true, modeElec: elec, choisi: true }); useScanStore.getState().reset(); useScanStore.getState().ouvrirExemple(); });
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  arbre = t;
  miseEnPage(t);
  passer(6000);
  return t;
};

it('l’accueil : rien', () => {
  act(() => { arbre = TestRenderer.create(<HomeScreen />); });
  passer(6000);
  expect(tournent()).toEqual([]);
});

describe.each([['sans l’électricité', false], ['mode Électricité', true]])('%s', (_, elec) => {
  /** Les lampes soufflent et les prises battent, dans la maquette qu'on regarde. Le mode Électricité les éteint. */
  const DANS_LA_3D = elec ? [] : ['Iso3DView', 'Iso3DView'];

  it('le plan 2D, la 3D prête dessous : rien', () => {
    const t = ouvrir(elec);
    dessiner(t);
    expect(t.root.findAllByType(Iso3DView as never)).toHaveLength(1);
    expect(tournent()).toEqual([]);
  });

  it('la 3D : les lampes et les prises, une fois ; le plan dessous se tait ; retour, tout s’arrête', () => {
    const t = ouvrir(elec);
    presser(t, '3D');
    dessiner(t);
    expect(tournent()).toEqual(DANS_LA_3D);
    presser(t, '2D');
    passer(3000);
    expect(tournent()).toEqual([]);
  });

  it('« Décorer » : sa maquette seule, pas celle qu’elle couvre', () => {
    const t = ouvrir(elec);
    presser(t, '3D');
    dessiner(t);
    presser(t, 'Décorer');
    dessiner(t);
    expect(t.root.findAllByType(Iso3DView as never)).toHaveLength(2);
    expect(tournent()).toEqual(['Iso3DView', 'Iso3DView']);
  });
});

it('le bilan : l’onde de la pastille en alerte, qu’il laisse voir au-dessus de lui ; un plan juste, rien', () => {
  const t = ouvrir(true);
  presser(t, 'Contrôle — conforme');
  expect(t.root.findByType(DiagnosticSheet as never).props.visible).toBe(true);
  expect(tournent()).toEqual([]);
  // Un mur de sept mètres de haut, des prises au plafond : elle alerte.
  act(() => useScanStore.setState((st) => ({ fixtures: st.fixtures.map((f) => ({ ...f, height: 3.9 })), walls: st.walls.map((w, i) => (i ? w : { ...w, height: 7 })) })));
  passer(6000);
  expect(tournent()).toEqual(['ControlePastille']);
});

it('l’édition : le pointillé de son bouton ; le catalogue ouvert par-dessus : rien ; refermé, il repart', () => {
  const t = ouvrir(false);
  presser(t, 'Édition');
  expect(tournent()).toEqual(['ToolPill']);
  act(() => arbre?.unmount());
  const u = ouvrir(false);
  presser(u, 'Meubler');
  const feuille = u.root.findByType(FurnitureSheet as never);
  expect(feuille.props.visible).toBe(true);
  expect(tournent()).toEqual([]);
  act(() => feuille.props.onClose());
  passer(1000);
  expect(tournent()).toEqual(['ToolPill']);
});

it('un mur tenu : le pointillé de l’édition se tait, et repart au lâcher', () => {
  const t = ouvrir(false);
  presser(t, 'Édition');
  const { walls } = useScanStore.getState();
  act(() => { volerLAction((st) => st.moveWallPoint(walls[0].id, 'a', { x: walls[0].a.x - 0.3, z: walls[0].a.z })); });
  expect(tournent()).toEqual([]);
  act(() => atterrir());
  expect(tournent()).toEqual(['ToolPill']);
});
