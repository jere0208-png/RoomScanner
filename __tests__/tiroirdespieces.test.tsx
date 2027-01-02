/**
 * LE TIROIR DES PIÈCES (choix 50) : deux appuis, la pièce est posée avec sa
 * porte et sa fenêtre ; glissée, elle se pose là où on la voyait.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Dimensions, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ChoixOuverture } from '../src/components/ChoixOuverture';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { ResultScreen } from '../src/screens/ResultScreen';
import { TiroirDesPieces, prendLaPiece } from '../src/screens/result/TiroirDesPieces';
import { usePieceAPoser } from '../src/store/planEnVol';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { useAstuce } from '../src/ui/astuce';
import { segLength, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { modeleDe } from '../src/geometry/modelesOuvertures';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1',
});
const ev = (p: { x: number; y: number }, t: number, actif = true, de = p) => ({
  nativeEvent: {
    touches: actif ? [{ identifier: 0, pageX: p.x, pageY: p.y }] : [],
    changedTouches: [{ identifier: 0, pageX: p.x, pageY: p.y }],
    identifier: 0, pageX: p.x, pageY: p.y, locationX: p.x, locationY: p.y, timestamp: t,
  },
  touchHistory: {
    touchBank: [{
      touchActive: actif, startPageX: de.x, startPageY: de.y, startTimeStamp: 0,
      currentPageX: p.x, currentPageY: p.y, currentTimeStamp: t, previousPageX: de.x, previousPageY: de.y, previousTimeStamp: 0,
    }],
    numberActiveTouches: actif ? 1 : 0, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: t,
  },
});

const CADRE = { x: 0, y: 0, w: 750, h: 1334 };
const H_TIROIR = 200;
let t: TestRenderer.ReactTestRenderer;
const trouver = (nom: RegExp) => t.root.findAll((n) => nom.test(n.props.accessibilityLabel ?? '') && typeof n.props.onPress === 'function')[0];
let appuis = 0;
const toucher = (nom: RegExp) => {
  appuis++;
  act(() => trouver(nom).props.onPress());
  act(() => jest.advanceTimersByTime(300));
};
const page = (p: Pt) => t.root.findAllByType(FloorplanEditor)[0].findAll((n) => typeof n.props.mapping?.toPx === 'function')[0].props.mapping.toPx(p);
const mesurer = () =>
  act(() => {
    const plan = t.root.findAllByType(FloorplanEditor)[0];
    for (const n of plan.findAllByType(View))
      if (typeof n.props.onLayout === 'function') n.props.onLayout({ nativeEvent: { layout: { width: CADRE.w, height: CADRE.h } } });
    for (const n of t.root.findAll((x) => x.type === View && x.props.testID === 'tiroir-des-pieces'))
      n.props.onLayout({ nativeEvent: { layout: { width: CADRE.w, height: H_TIROIR } } });
  });

beforeEach(() => {
  appuis = 0;
  act(() => {
    Dimensions.set({ window: { width: 750, height: 1334, scale: 2, fontScale: 1 }, screen: { width: 750, height: 1334, scale: 2, fontScale: 1 } });
    useUsage.setState({ modeElec: false });
    useAstuce.setState({ courante: null, file: [] });
    st().reset();
    useScanStore.setState({
      screen: 'result',
      scanName: 'Séjour',
      walls: [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('o', 0, 4, 0, 0)],
      rooms: [{ id: 'r1', name: 'Séjour', floor: null, wallIds: ['n', 'e', 's', 'o'] }] as never,
    });
    t = TestRenderer.create(<ResultScreen />);
  });
  mesurer();
  const plan = t.root.findAllByType(FloorplanEditor)[0];
  plan.findAll((n) => n.instance && typeof n.instance.measureInWindow === 'function')[0].instance.measureInWindow = (
    rendre: (x: number, y: number, w: number, h: number) => void,
  ) => setTimeout(() => rendre(CADRE.x, CADRE.y, CADRE.w, CADRE.h), 16);
  toucher(/^Édition$/);
});
afterEach(() => act(() => t.unmount()));

const DE = { x: 60, y: 1250 };
/** La tuile prise vers le haut, le doigt arrêté en `vers`. */
const prendre = (nom: RegExp, vers: { x: number; y: number }) => {
  const tuile = t.root
    .findByType(TiroirDesPieces)
    .findAll((n) => n.type === View && typeof n.props.onMoveShouldSetResponderCapture === 'function' && n.findAll((x) => nom.test(x.props.accessibilityLabel ?? '')).length > 0)[0];
  const un = { x: DE.x, y: DE.y - 20 };
  act(() => {
    tuile.props.onStartShouldSetResponderCapture?.(ev(DE, 1));
    expect(tuile.props.onMoveShouldSetResponderCapture(ev(un, 2, true, DE))).toBe(true);
    tuile.props.onResponderGrant(ev(un, 3, true, DE));
  });
  act(() => jest.advanceTimersByTime(60));
  act(() => tuile.props.onResponderMove(ev(vers, 4, true, DE)));
  return tuile;
};

it('« Pièce », puis « Chambre » : deux appuis, posée avec sa porte et sa fenêtre ; le tiroir attend la suivante', () => {
  appuis = 0;
  toucher(/^Pièce$/);
  toucher(/^Chambre, 3,40 × 3,00 m$/);
  expect(appuis).toBe(2);
  expect(st().rooms.map((r) => r.name)).toEqual(['Séjour', 'Chambre']);
  expect(st().openings.map((o) => o.type).sort()).toEqual(['door', 'window']);
  expect(useAstuce.getState().courante?.texte).toBe('Chambre posée');
  // La suivante : un seul.
  toucher(/^WC, /);
  expect(st().rooms).toHaveLength(3);
  // Un « Annuler » par pièce rend tout, et le bandeau se tait avec elle.
  act(() => st().undo());
  expect(useAstuce.getState().courante?.famille).not.toBe('piece');
  act(() => st().undo());
  expect(st().rooms).toHaveLength(1);
  expect(st().openings).toHaveLength(0);
  expect(st().walls).toHaveLength(4);
});

it('sa porte se change d’un appui, juste après : le catalogue des portes, et la largeur du modèle', () => {
  toucher(/^Pièce$/);
  toucher(/^WC, /);
  const a = useAstuce.getState().courante!;
  expect([a.texte, a.action!.label]).toEqual(['WC posés', 'Changer la porte']);
  // Rien ne s'est ouvert tout seul.
  const catalogue = () => t.root.findAllByType(ChoixOuverture).find((n) => n.props.visible);
  expect(catalogue()).toBeUndefined();
  act(() => a.action!.faire());
  expect(catalogue()!.findAll((n) => /battant|Baie|Garage/.test(n.props.accessibilityLabel ?? ''))).toEqual([]);
  toucher(/^Porte à galandage/);
  toucher(/^Changer pour : Porte à galandage$/);
  act(() => jest.advanceTimersByTime(1500));
  const porte = () => st().openings.find((o) => o.type === 'door')!;
  expect(modeleDe(porte(), 0)).toBe('galandage');
  expect(segLength(porte())).toBeCloseTo(0.83, 2);
  // Un « Annuler » rend la porte d'avant, un second la pièce.
  act(() => st().undo());
  expect(modeleDe(porte(), 0)).toBe('porte');
  act(() => st().undo());
  expect(st().rooms).toHaveLength(1);
});

it('« Pièce » est la première de la barre ; « Murs droits » n’y est que si un mur penche', () => {
  const rangee = () => t.root.findAll((n) => /^(Pièce|Murs droits|Meuble|Note)$/.test(n.props.accessibilityLabel ?? '') && typeof n.props.onPress === 'function' && n.props.accessibilityShowsLargeContentViewer, { deep: false }).map((n) => n.props.accessibilityLabel);
  expect(rangee()).toEqual(['Pièce', 'Meuble', 'Note']);
  act(() => useScanStore.setState({ walls: st().walls.map((w) => (w.id === 'n' ? { ...w, b: { x: 5, z: 0.12 } } : w.id === 'e' ? { ...w, a: { x: 5, z: 0.12 } } : w)) }));
  expect(rangee()).toEqual(['Pièce', 'Murs droits', 'Meuble', 'Note']);
  toucher(/^Murs droits$/);
  expect(rangee()).toEqual(['Pièce', 'Meuble', 'Note']);
});

it('la rangée défile de côté ; c’est vers le haut qu’on prend', () => {
  expect(prendLaPiece(30, -10)).toBe(false);
  expect(prendLaPiece(3, 20)).toBe(false);
  expect(prendLaPiece(10, -24)).toBe(true);
});

/** Le premier point (en points de course) où un doigt parti à cet angle prend la pièce. */
const prisA = (angle: number) => {
  const a = (angle * Math.PI) / 180;
  for (let l = 0; l <= 120; l += 0.5) if (prendLaPiece(l * Math.cos(a), -l * Math.sin(a))) return l;
  return null;
};

it('en biais aussi, et avant dix points : après, l’iPhone fait défiler la rangée', () => {
  for (const angle of [145, 135, 120, 90, 60, 45, 40, 35]) {
    expect([angle, prisA(angle)]).toEqual([angle, expect.any(Number)]);
    expect(prisA(angle)!).toBeLessThan(10);
  }
  for (const angle of [180, 165, 155, 25, 15, 0, -10, -45, -90]) expect([angle, prisA(angle)]).toEqual([angle, null]);
});

it('un appui dont le doigt tremble de quelques points pose la pièce, une seule fois', () => {
  toucher(/^Pièce$/);
  mesurer();
  const tuile = t.root.findByType(TiroirDesPieces).findAll((n) => n.type === View && typeof n.props.onMoveShouldSetResponderCapture === 'function' && n.findAll((x) => /^Chambre,/.test(x.props.accessibilityLabel ?? '')).length > 0)[0];
  const un = { x: DE.x + 1, y: DE.y - 7 };
  act(() => {
    tuile.props.onStartShouldSetResponderCapture?.(ev(DE, 1));
    expect(tuile.props.onMoveShouldSetResponderCapture(ev(un, 2, true, DE))).toBe(true);
    tuile.props.onResponderGrant(ev(un, 3, true, DE));
    tuile.props.onResponderRelease(ev(un, 4, false, DE));
  });
  act(() => jest.advanceTimersByTime(300));
  expect(st().rooms.map((r) => r.name)).toEqual(['Séjour', 'Chambre']);
});

it('cas 8 : un appel pendant le geste garde la dernière place vue ; lâchée sur le tiroir, rien', () => {
  toucher(/^Pièce$/);
  mesurer();
  const avant = JSON.stringify(st().walls);
  const tuile = prendre(/^Chambre,/, page({ x: 6.9, z: 1.6 }));
  const vue = usePieceAPoser.getState().piece!;
  expect(vue.nom).toBe('Chambre');
  expect(vue.baies.map((b) => b.o.type).sort()).toEqual(['door', 'window']);
  // Tant qu'elle est en l'air, le plan n'en sait rien.
  expect(JSON.stringify(st().walls)).toBe(avant);
  act(() => tuile.props.onResponderTerminate(ev(DE, 5, false)));
  act(() => jest.advanceTimersByTime(300));
  expect(st().rooms).toHaveLength(2);
  expect(usePieceAPoser.getState().piece).toBeNull();
  const posee = new Set(st().walls.filter((w) => st().rooms[1].wallIds!.includes(w.id)).flatMap((w) => [w.a, w.b]).map((p) => `${p.x.toFixed(2)} ${p.z.toFixed(2)}`));
  for (const p of vue.contour) expect([...posee]).toContain(`${p.x.toFixed(2)} ${p.z.toFixed(2)}`);
  // Une autre, ramenée sur le tiroir : rien ne se pose.
  mesurer();
  const wc = prendre(/^WC,/, page({ x: 2, z: 6 }));
  act(() => wc.props.onResponderMove(ev(DE, 6, true, DE)));
  expect(usePieceAPoser.getState().piece).toBeNull();
  act(() => wc.props.onResponderRelease(ev(DE, 7, false)));
  expect(st().rooms).toHaveLength(2);
});
