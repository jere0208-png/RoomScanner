/**
 * UN TROU DANS LES POINTS DU SOL — vu au banc le 1/01/2027. Les points
 * s'écartent sous le nom d'une pièce ; quand on règle un meuble, le nom se
 * cache, et l'écart restait : un rectangle vide au milieu du sol.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import React from 'react';
import { View } from 'react-native';
import { Rect } from 'react-native-svg';
import type { ObjectData } from 'react-native-room-scan';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import type { WallSeg } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, roomId: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId, deuxFaces: true,
});
const piece = (r: string, x: number) => [mur(`${r}n`, r, x, 0, x + 4, 0), mur(`${r}e`, r, x + 4, 0, x + 4, 4), mur(`${r}s`, r, x + 4, 4, x, 4), mur(`${r}w`, r, x, 4, x, 0)];
const MURS = [...piece('a', 0), ...piece('b', 5)];
const LIT = { id: 'lit', category: 'bed', width: 0.9, depth: 1.9, height: 0.5, roomId: 'a', transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0.6, 0.25, 1.1, 1] } as ObjectData;

it('le nom se cache : les points reviennent sous lui, et la pièce d’à côté garde les siens', () => {
  act(() => {
    useScanStore.getState().ouvrirExemple();
    useScanStore.setState({
      walls: MURS, openings: [], fixtures: [], ceiling: [], photos: [], objects: [LIT], niveauCourant: 0,
      rooms: ['a', 'b'].map((id) => ({ id, name: id === 'a' ? 'Chambre' : 'Salon', wallIds: MURS.filter((w) => w.roomId === id).map((w) => w.id) })) as never,
    });
  });
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 800 } } });
  });
  const trous = () => t.root.findAll((n) => n.type === Rect && n.props.testID === 'fond-du-nom').length;
  const noms = () => ['a', 'b'].filter((id) => t.root.findAll((n) => n.props.testID === `doigt-nom-${id}`).length > 0);
  const choisir = (id: string | null) => act(() => t.root.findByType(FloorplanEditor).props.onSelectObject(id));
  // Les points ne sont là qu'en Édition.
  act(() => t.root.find((n) => n.props.label === 'Édition' && typeof n.props.onPress === 'function').props.onPress());
  expect([noms(), trous()]).toEqual([['a', 'b'], 2]);
  choisir('lit');
  act(() => t.root.findAll((n) => n.props.accessibilityLabel === 'Mesures du meuble' && typeof n.props.onPress === 'function')[0].props.onPress());
  expect([noms(), trous()]).toEqual([['b'], 1]);
  choisir(null);
  expect([noms(), trous()]).toEqual([['a', 'b'], 2]);
  act(() => t.unmount());
});
