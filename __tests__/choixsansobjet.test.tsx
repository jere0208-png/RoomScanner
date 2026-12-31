/**
 * PAS DE CHOIX QUI N'A PAS D'OBJET.
 *
 * Un passage libre proposait un « Coffre » de volet ; un garde-corps, une
 * « Cloison » à y planter, une peinture et un caisson sous plafond. Rien de cela n'existe.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import type { WallSeg } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
let t: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => t.unmount()));

const mur = (id: string, ax: number, az: number, bx: number, bz: number, plus: Partial<WallSeg> = {}): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1', ...plus,
});
/** Les mots des boutons du bandeau, l'ouverture ou le mur « s » choisi en édition. */
const bandeau = (quoi: 'ouverture' | 'mur', plus: Partial<WallSeg>) => {
  act(() => {
    useScanStore.setState({
      walls: [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4, quoi === 'mur' ? plus : {}), mur('o', 0, 4, 0, 0)],
      openings: [mur('o1', 1.6, 0, 2.43, 0, { type: 'opening', height: 2.04, yCenter: 1.02, ...(quoi === 'ouverture' ? plus : {}) })],
      objects: [], fixtures: [], ceiling: [], photos: [],
      rooms: [{ id: 'r1', name: 'Séjour', floor: null }],
      screen: 'result',
    });
  });
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  const edition = t.root.findAll((n) => n.props?.accessibilityLabel === 'Édition' && typeof n.props?.onPress === 'function').pop()!;
  act(() => edition.props.onPress());
  const plan = t.root.findByType(FloorplanEditor).props;
  act(() => (quoi === 'mur' ? plan.onSelectWall('s') : plan.onSelectOpening('o1')));
  return t.root
    .findAll((n) => typeof n.props?.accessibilityLabel === 'string' && typeof n.props?.onPress === 'function')
    .map((n) => n.props.accessibilityLabel as string);
};

it.each([
  ['passage libre', { type: 'opening' }, false],
  ['porte', { type: 'door' }, false],
  ['fenêtre', { type: 'window', height: 1.15, yCenter: 1.525 }, true],
  // Une fenêtre devenue passage : son coffre doit pouvoir s'en aller.
  ['passage qui en a gardé un', { type: 'opening', coffre: 0.25 }, true],
] as [string, Partial<WallSeg>, boolean][])('coffre de volet, %s', (_nom, plus, attendu) => {
  expect(bandeau('ouverture', plus).some((b) => /coffre/i.test(b))).toBe(attendu);
});

it('un garde-corps ne se cloisonne, ne se peint ni ne porte de caisson ; un mur, si', () => {
  const gestes = (b: string[]) => ['Cloison en T', 'Peindre', 'Caisson', 'Type de mur'].filter((g) => b.includes(g));
  expect(gestes(bandeau('mur', {}))).toEqual(['Cloison en T', 'Peindre', 'Caisson', 'Type de mur']);
  act(() => t.unmount());
  expect(gestes(bandeau('mur', { nature: 'gardecorps' }))).toEqual(['Type de mur']);
});
