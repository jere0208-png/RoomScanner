/**
 * DEUX DOIGTS QUI S'ÉCARTENT AUTANT L'UN QUE L'AUTRE.
 *
 * Trouvé par le banc d'essai au navigateur (`tools/essai-web`), le jour de sa
 * mise en route : un pincement parfaitement symétrique ne zoomait pas le plan,
 * et le lâcher passait pour un appui — la fiche du séjour s'ouvrait.
 *
 * Le plan ne prenait la main que si le geste GLISSAIT, et le glissement se
 * mesure au MILIEU des doigts : quand ils s'écartent d'autant, ce milieu ne
 * bouge pas. Pouce posé et index qui bouge, tout allait bien — c'est ce qui
 * cachait le défaut.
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
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number) => ({
  id, type: 'wall' as const, a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1',
});

/** L'évènement du système : `depart` puis `ici`, par doigt. */
function evenement(depart: number[][], ici: number[][], temps: number) {
  const banque = ici.map(([x, y], i) => ({
    touchActive: true,
    startPageX: depart[i][0], startPageY: depart[i][1], startTimeStamp: 1000,
    previousPageX: depart[i][0], previousPageY: depart[i][1], previousTimeStamp: 1000,
    currentPageX: x, currentPageY: y, currentTimeStamp: temps,
  }));
  return {
    nativeEvent: {
      touches: ici.map(([x, y], identifier) => ({ identifier, pageX: x, pageY: y, locationX: x, locationY: y })),
      pageX: ici[0][0], pageY: ici[0][1], locationX: ici[0][0], locationY: ici[0][1],
    },
    touchHistory: {
      touchBank: banque,
      numberActiveTouches: ici.length,
      indexOfSingleActiveTouch: ici.length === 1 ? 0 : -1,
      mostRecentTimeStamp: temps,
    },
  };
}

function leCadre() {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    useScanStore.setState({
      walls: [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('o', 0, 4, 0, 0)],
      openings: [], objects: [], fixtures: [], ceiling: [], photos: [], notes: [], niveauCourant: 0,
      rooms: [{ id: 'r1', name: 'Séjour', floor: null }] as never,
    });
    t = TestRenderer.create(
      <FloorplanEditor showMeasures editable={false} selectedWallId={null} onSelectWall={() => {}} />,
    );
  });
  const cadre = t.root.findAllByType(View).find(
    (n) => typeof n.props.onLayout === 'function' && typeof n.props.onMoveShouldSetResponder === 'function',
  )!;
  act(() => cadre.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 620 } } }));
  return { p: cadre.props, fin: () => act(() => t.unmount()) };
}

const prend = (depart: number[][], ici: number[][]) => {
  const { p, fin } = leCadre();
  // La pose, puis le mouvement : `PanResponder` compte la course depuis la pose.
  p.onStartShouldSetResponderCapture(evenement(depart, depart, 1000));
  p.onMoveShouldSetResponderCapture(evenement(depart, ici, 1016));
  const oui = p.onMoveShouldSetResponder(evenement(depart, ici, 1016));
  fin();
  return oui;
};

it('un écartement symétrique revient au plan', () => {
  expect(prend([[155, 300], [235, 300]], [[125, 300], [265, 300]])).toBe(true);
});

it('un resserrement symétrique aussi', () => {
  expect(prend([[95, 300], [295, 300]], [[135, 300], [255, 300]])).toBe(true);
});

it('un seul doigt qui tremble reste un appui', () => {
  expect(prend([[195, 300]], [[199, 303]])).toBe(false);
});

it('un seul doigt qui glisse promène toujours le plan', () => {
  expect(prend([[195, 300]], [[225, 300]])).toBe(true);
});
