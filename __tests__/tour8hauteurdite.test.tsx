/**
 * TOUR 8 — LA HAUTEUR DITE EST CELLE DE LA RÈGLE. La fiche annonçait « la règle
 * dit 135 cm » pour un tableau trop haut : c'est la hauteur courante, pas la
 * limite, qui dépend de ses rangées.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
jest.mock('react-native-room-scan', () => ({
  RoomScan: {
    isSupported: jest.fn(async () => true),
    viewModel: jest.fn(async () => false),
    takePhoto: jest.fn(async () => null),
  },
  scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  laserEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  RoomScanView: 'RoomScanView',
}));

import React from 'react';
import { Text, View } from 'react-native';
import { Text as SvgText } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { WallElevation } from '../src/components/WallElevation';
import type { Fixture } from '../src/geometry/electrical';
import type { WallSeg } from '../src/geometry/floorplan';
import { regleDuTableau } from '../src/geometry/nfc15100';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1',
});
const dire = (f: Partial<Fixture>, quoi: React.ElementType = Text, openings: WallSeg[] = []): string => {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({
      walls: [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0)],
      openings, objects: [], ceiling: [], photos: [],
      rooms: [{ id: 'r1', name: 'Entrée', floor: null }] as never,
      fixtures: [{ id: 'a', wallId: 'n', along: 2, side: 1, ...f } as Fixture],
    });
    t = TestRenderer.create(<WallElevation wallId="n" selectedId="a" onSelect={() => {}} onLinkRequest={() => {}} onClose={() => {}} />);
  });
  act(() => {
    t.root.findAllByType(View).find((n) => typeof n.props.onLayout === 'function')!.props.onLayout({ nativeEvent: { layout: { width: 390, height: 420 } } });
  });
  const mots = t.root.findAllByType(quoi as never).map((n) => [n.props.children].flat().filter((x) => typeof x === 'string').join('')).join(' | ');
  act(() => t.unmount());
  return mots;
};

it('un tableau trop haut dit sa limite, manettes comprises', () => {
  const mots = dire({ kind: 'tableau', height: 1.95 });
  const cm = /Trop haut · au plus (\d+) cm/.exec(mots);
  expect(cm).not.toBeNull();
  // Avec ses rangées : moins que les 180 cm d'une manette seule.
  expect(Number(cm![1])).toBeLessThan(180);
  expect(Number(cm![1])).toBeGreaterThanOrEqual(Math.round(regleDuTableau(99).max * 100));
  expect(mots).not.toContain('la règle dit');
});

it('un interrupteur trop bas aussi', () => {
  expect(dire({ kind: 'inter', height: 0.5 })).toContain('Trop bas · au moins 90 cm');
});

it('l’alerte ne s’écrit pas sur les cotes des murs pleins, qui reviennent à la bonne hauteur', () => {
  // De part et d'autre d'une porte : deux morceaux de mur, deux cotes sous le plafond.
  const porte = { ...mur('p', 1.5, 0, 2.3, 0), type: 'door', height: 2.04, yCenter: 1.02 } as WallSeg;
  const cotes = (height: number) =>
    dire({ kind: 'tableau', along: 3, height }, SvgText, [porte]).split(' | ').filter((x) => /^\d+$/.test(x) && x !== String(Math.round(height * 100)));
  const [bonne, haute] = [cotes(1.35), cotes(1.85)];
  expect(bonne.filter((x) => !haute.includes(x))).toHaveLength(2);
});
