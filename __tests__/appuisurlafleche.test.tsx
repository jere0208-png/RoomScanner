/**
 * APPUYER SUR LA FLÈCHE DU MUR — elle ne répondait qu'au glisser : un simple
 * appui ne faisait rien, quand celle du meuble tourne d'un quart.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import type { WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number) =>
  ({ id, a: { x: ax, z: az }, b: { x: bx, z: bz }, type: 'wall', height: 2.5, yCenter: 1.25, roomId: 'r1' }) as unknown as WallSeg;
const PIECE = [mur('n', 0, 0, 6, 0), mur('e', 6, 0, 6, 6), mur('s', 6, 6, 0, 6), mur('o', 0, 6, 0, 0)];
let t: TestRenderer.ReactTestRenderer;
const poser = (walls: WallSeg[]) =>
  act(() => {
    useAstuce.setState({ courante: null, file: [] });
    useScanStore.setState({
      walls, objects: [], openings: [], fixtures: [], ceiling: [], photos: [],
      rooms: [{ id: 'r1', name: 'Séjour', floor: null, wallIds: walls.map((w) => w.id) }] as never,
    });
  });
const mesurer = () =>
  act(() => {
    for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 620 } } });
  });
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => t?.unmount());
  jest.clearAllTimers();
  jest.useRealTimers();
});

describe('un simple appui sur la flèche du mur', () => {
  const doigt = {
    nativeEvent: { touches: [{ pageX: 100, pageY: 100 }], locationX: 100, locationY: 100 },
    touchHistory: {
      numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: 100,
      touchBank: [{
        touchActive: true, startPageX: 100, startPageY: 100, startTimeStamp: 0,
        currentPageX: 100, currentPageY: 100, currentTimeStamp: 100, previousPageX: 100, previousPageY: 100, previousTimeStamp: 0,
      }],
    },
  };
  const fleche = () => t.root.findAllByType(View).find((n) => n.props.accessibilityLabel === 'Tourner le mur')!;
  const appuyer = (walls: WallSeg[], id: string) => {
    poser(walls);
    act(() => {
      t = TestRenderer.create(<FloorplanEditor showMeasures editable selectedWallId={id} onSelectWall={() => {}} />);
    });
    mesurer();
    act(() => {
      fleche().props.onResponderGrant(doigt);
      fleche().props.onResponderRelease(doigt);
    });
  };
  const arrondi = (w: WallSeg) => [w.a.x, w.a.z, w.b.x, w.b.z].map((v) => Math.round(v * 1000) / 1000 + 0);
  const le = (id: string) => arrondi(st().walls.find((w) => w.id === id)!);

  it('un mur qui ne tient à rien tourne d’un quart, et « Annuler » le rend', () => {
    appuyer([...PIECE, mur('seul', 2, 3, 4, 3)], 'seul');
    expect(le('seul')).toEqual([3, 2, 3, 4]);
    act(() => st().undo());
    expect(le('seul')).toEqual([2, 3, 4, 3]);
  });

  it.each([
    ['soudé aux coins', PIECE, 'n'],
    ['une cloison qui bute sur un mur', [...PIECE, mur('c', 3, 0.1, 3, 2)], 'c'],
    ['un mur sur lequel une cloison bute', [...PIECE, mur('m', 2, 3, 4, 3), mur('c', 3, 3, 3, 5)], 'm'],
  ])('%s : il ne bouge pas, et l’appui dit le geste', (_nom, walls, id) => {
    const avant = walls.map(arrondi);
    appuyer(walls, id);
    expect(st().walls.map(arrondi)).toEqual(avant);
    expect(useAstuce.getState().courante?.texte).toBe('Faites glisser la flèche pour tourner ce mur.');
  });

  it('un mur de l’étage du dessus ne le retient pas', () => {
    appuyer([...PIECE, mur('seul', 2, 3, 4, 3), { ...mur('haut', 3, 3, 3, 5), niveau: 1 } as WallSeg], 'seul');
    expect(le('seul')).toEqual([3, 2, 3, 4]);
  });

  it('VoiceOver l’atteint, comme un bouton', () => {
    poser(PIECE);
    act(() => {
      t = TestRenderer.create(<FloorplanEditor showMeasures editable selectedWallId="n" onSelectWall={() => {}} />);
    });
    mesurer();
    expect([fleche().props.accessible, fleche().props.accessibilityRole]).toEqual([true, 'button']);
  });
});
