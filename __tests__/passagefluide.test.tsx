/**
 * LE PASSAGE NE SE VOIT PAS FINIR — relevé du patron (31/12/2026) : « à la fin
 * d'une transition 2D vers 3D, on voit une coupure rapide (disparition puis
 * réapparition du plan) […] l'utilisateur doit voir tout de manière fluide ».
 *
 * On rejoue l'ordre des rendus, avec une carte graphique simulée dont l'épreuve
 * décide la fin. Au dernier pas : rien ne se monte, ne se démonte ni ne change de
 * conteneur, rien ne se repose ailleurs que là où c'est déjà, et aucune horloge
 * ne dit la fin à la place du natif.
 */
type Appel = { quoi: string; args: unknown[] };
const mockJournal: Appel[] = [];
const mockFins: ((arrivee: boolean) => void)[] = [];
jest.mock('react-native-room-scan', () => {
  const noter = (quoi: string) => (...args: unknown[]) => { mockJournal.push({ quoi, args }); return true; };
  return {
    RoomScan: { isSupported: jest.fn(async () => true), viewModel: jest.fn(async () => false) },
    scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
    laserEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
    RoomScanView: 'RoomScanView',
    RoomScanCanvas: 'RoomScanCanvas',
    RoomScanVisite: 'RoomScanVisite',
    poserCameraDeVisite: noter('camera'),
    poserOrbiteDeMaquette: noter('orbite'),
    poserLeveeDeMaquette: noter('levee'),
    construireLaMaquette: noter('construire'),
    passerLaMaquette: (...args: unknown[]) => {
      mockJournal.push({ quoi: 'passer', args });
      mockFins.push(args[6] as (a: boolean) => void);
      return true;
    },
  };
});
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet } from 'react-native';
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { Iso3DView } from '../src/components/Iso3DView';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import type { WallSeg } from '../src/geometry/floorplan';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
const MURS = [mur('n', 0, 0, 6, 0), mur('e', 6, 0, 6, 4), mur('s', 6, 4, 0, 4), mur('o', 0, 4, 0, 0)];

type T = TestRenderer.ReactTestRenderer;
const passer = (ms: number) => { for (let i = 0; i < ms; i += 20) act(() => { jest.advanceTimersByTime(20); }); };
const mettreEnPage = (t: T) => act(() => {
  for (const n of t.root.findAll((x) => typeof x.type === 'string' && typeof x.props.onLayout === 'function'))
    n.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 600 } } });
});
const natif = (t: T) => t.root.findAll((n) => (n.type as unknown) === 'RoomScanVisite')[0];
const maquette = (t: T) => t.root.findAllByType(Iso3DView as never)[0];
const plans = (t: T) => t.root.findAllByType(FloorplanEditor as never);
const touche = (t: T, quoi: '2D' | '3D') =>
  act(() => t.root.findAll((n) => n.props.accessibilityLabel === quoi && !!n.props.onPress)[0].props.onPress());
const appels = (quoi: string) => mockJournal.filter((a) => a.quoi === quoi);

/** Le plan ouvert, la maquette prête dessous, sa première image annoncée. */
const ouvrir = () => {
  mockJournal.length = 0;
  mockFins.length = 0;
  let t!: T;
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T2', walls: MURS, openings: [], objects: [], rooms: [] });
  });
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  mettreEnPage(t);
  passer(1500);
  mettreEnPage(t);
  passer(100);
  act(() => natif(t).props.onPremiereImage());
  passer(100);
  mockJournal.length = 0;
  return t;
};
/** Ce qui entoure une vue, de proche en proche : un conteneur qui change la sort de l'écran. */
const alentours = (n: ReactTestInstance) => {
  const out: string[] = [];
  for (let p = n.parent; p; p = p.parent) {
    if (typeof p.type !== 'string') continue;
    const { opacity: _, ...style } = (StyleSheet.flatten(p.props.style) ?? {}) as Record<string, unknown>;
    out.push(`${p.type} ${JSON.stringify(style)}`);
  }
  return out;
};
const finir = () => act(() => { mockFins[mockFins.length - 1]?.(true); });

it('la maquette part à l’appui, sans attendre un rendu ni une horloge', () => {
  const t = ouvrir();
  touche(t, '3D');
  expect(appels('passer')).toHaveLength(1);
  act(() => t.unmount());
});

it.each(['3D', '2D'] as const)('vers %s, le dernier pas ne monte, ne démonte et ne déplace rien', (sens) => {
  const t = ouvrir();
  if (sens === '2D') {
    touche(t, '3D');
    passer(1500);
    finir();
    passer(500);
  }
  touche(t, sens);
  passer(1500);
  const avant = { plans: plans(t).length, natif: natif(t), props: { ...natif(t).props }, autour: alentours(natif(t)), plan: alentours(plans(t)[0]) };
  mockJournal.length = 0;
  finir();
  passer(1500);
  expect(plans(t)).toHaveLength(avant.plans);
  expect(alentours(natif(t))).toEqual(avant.autour);
  expect(alentours(plans(t)[0])).toEqual(avant.plan);
  // Pas une propriété native ne change : ni géométrie renvoyée, ni levée, ni taille.
  for (const k of Object.keys(avant.props)) expect([k, natif(t).props[k]]).toEqual([k, avant.props[k]]);
  // La hauteur reposée est celle où l'on est arrivé.
  for (const l of appels('levee')) expect(l.args[1]).toBe(sens === '3D' ? 1 : 0);
  act(() => t.unmount());
});

it.each(['3D', '2D'] as const)('vers %s, c’est la carte graphique qui dit la fin', (sens) => {
  const t = ouvrir();
  if (sens === '2D') {
    touche(t, '3D');
    passer(1500);
    finir();
    passer(500);
  }
  touche(t, sens);
  // Un téléphone lent : la dernière image n'est toujours pas dessinée.
  passer(1500);
  expect((maquette(t).props as { passage: unknown }).passage).toBe(sens === '3D' ? 'monte' : 'descend');
  finir();
  passer(100);
  expect((maquette(t).props as { passage: unknown }).passage).toBe(sens === '3D' ? null : 'attente');
  act(() => t.unmount());
});

it('un appui pendant le passage repart dans l’autre sens, de là où l’on est', () => {
  const t = ouvrir();
  touche(t, '3D');
  passer(120);
  touche(t, '2D');
  touche(t, '3D');
  passer(60);
  touche(t, '2D');
  const courses = appels('passer');
  expect(courses.map((c) => c.args[2])).toEqual([1, 0, 1, 0]);
  // La première se met en place sous le plan ; les suivantes partent de l'écran.
  expect(courses.map((c) => c.args[5])).toEqual([false, true, true, true]);
  // La fin d'un passage repris ne compte pas.
  act(() => mockFins[0](false));
  act(() => mockFins[1](true));
  passer(1000);
  expect((maquette(t).props as { passage: unknown }).passage).toBe('descend');
  finir();
  passer(100);
  expect((maquette(t).props as { passage: unknown }).passage).toBe('attente');
  act(() => t.unmount());
});

it('pas encore prête : le plan reste entier jusqu’au départ', () => {
  mockJournal.length = 0;
  let t!: T;
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T2', walls: MURS, openings: [], objects: [], rooms: [] });
  });
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  mettreEnPage(t);
  touche(t, '3D');
  mettreEnPage(t);
  passer(1500);
  expect(appels('passer')).toHaveLength(0);
  expect(plans(t)).toHaveLength(1);
  const voile = (n: ReactTestInstance) => {
    let o = 1;
    for (let p = n.parent; p; p = p.parent) {
      const v = (StyleSheet.flatten(p.props.style) as { opacity?: { __getValue?: () => number } } | undefined)?.opacity;
      if (typeof p.type !== 'string' && v?.__getValue) o *= v.__getValue();
    }
    return o;
  };
  expect(voile(plans(t)[0])).toBe(1);
  act(() => natif(t).props.onPremiereImage());
  expect(appels('passer')).toHaveLength(1);
  act(() => t.unmount());
});

it('la hauteur et son pivot se posent ensemble : le logement ne retombe pas à plat entre les deux', () => {
  const { readFileSync } = require('fs');
  const { join } = require('path');
  const swift: string = readFileSync(join(__dirname, '../modules/react-native-room-scan/ios/RoomScanVisite.swift'), 'utf8');
  const debut = swift.indexOf('func poserLevee(_ k: NSNumber, solY y: NSNumber) {');
  const corps = swift.slice(debut, swift.indexOf('\n  }\n', debut));
  expect(corps).toContain('noterLaLevee(k, y)');
  expect(corps).not.toMatch(/^\s*(solY|levee) = /m);
});
