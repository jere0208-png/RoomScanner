/**
 * CELUI QUI BLOQUE SE MONTRE, ET SE GLISSE DU PREMIER COUP — tranché par les
 * superviseurs (1/01/2027). « 1,43 m au plus : déplacez une table de chevet » se
 * comprenait, mais deux lecteurs sur deux ne savaient ni laquelle, ni comment :
 * le lit encore choisi, le doigt posé sur la table emmenait le plan.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import React from 'react';
import { View } from 'react-native';
import type { ObjectData } from 'react-native-room-scan';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor, ObjectDragHandle } from '../src/components/FloorplanEditor';
import { ObjectBar } from '../src/components/ObjectBar';
import { StripBar } from '../src/components/StripBar';
import type { WallSeg } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { finirLeGeste, mettreEnVol } from '../src/store/geste';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const SOL = -1.2;
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: SOL + 1.25, deuxFaces: true,
});
const meuble = (id: string, category: string, x: number, width: number, depth: number, height: number, base = 0, plus = {}): ObjectData =>
  ({ id, category, width, depth, height, roomId: 'r', transform: [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, x, SOL + base + height / 2, 0.07 + depth / 2, 1], ...plus }) as ObjectData;
// Une chambre juste assez large : les chevets touchent les murs, ils ne peuvent pas s'écarter.
const LIT = meuble('lit', 'bed', 1.25, 1.4, 2, 0.5);
const A = meuble('a', 'storage', 0.32, 0.45, 0.4, 0.55, 0, { modele: 'chevet' });
const B = meuble('b', 'storage', 2.18, 0.45, 0.4, 0.55, 0, { modele: 'chevet' });

const st = () => useScanStore.getState();
const le = (id: string) => st().objects.find((o) => o.id === id)!;
let t: TestRenderer.ReactTestRenderer;
const ouvrir = (objects: ObjectData[], choisi: string) => {
  act(() => {
    st().ouvrirExemple();
    useScanStore.setState({
      walls: [mur('n', 0, 0, 2.5, 0), mur('e', 2.5, 0, 2.5, 5), mur('s', 2.5, 5, 0, 5), mur('w', 0, 5, 0, 0)],
      openings: [], fixtures: [], ceiling: [], objects, niveauCourant: 0,
      rooms: [{ id: 'r', name: 'Chambre', kind: 'bedroom', center: { x: 1.25, z: 2.5 } }] as never,
    });
  });
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 800 } } });
  });
  act(() => plan().props.onSelectObject(choisi));
  act(() => t.root.findAllByType(StripBar)[0].props.actions.find((a: { mot: string }) => a.mot === 'Mesures').onPress());
};
afterEach(() => {
  act(() => t.unmount());
  mettreEnVol(null);
  finirLeGeste();
});
const plan = () => t.root.findByType(FloorplanEditor);
const barre = () => t.root.findAllByType(ObjectBar)[0]?.props as React.ComponentProps<typeof ObjectBar> | undefined;
const cernes = () => [...new Set(plan().findAll((n) => /^cerne-/.test(n.props.testID ?? '')).map((n) => n.props.testID.slice(6)))].sort();
const poignees = () => plan().findAllByType(ObjectDragHandle).map((n) => n.props.objectId);
const PHRASE = /^1,4\d m au plus : faites glisser une table de chevet\.$/;

describe('le lit retenu par ses chevets', () => {
  beforeEach(() => {
    ouvrir([LIT, A, B], 'lit');
    expect(cernes()).toEqual([]);
    expect(poignees()).toEqual(['lit']);
    act(() => barre()!.onResize!(1.66, 2));
  });

  it('les deux chevets sont cernés de rouge, d’un trait épais, tant que la phrase est là', () => {
    expect(barre()!.bloque).toMatch(PHRASE);
    expect(cernes()).toEqual(['a', 'b']);
    const trait = plan().findAll((n) => n.props.testID === 'cerne-a')[0].props;
    expect(trait.strokeWidth).toBeGreaterThanOrEqual(3);
    expect(trait.stroke).toBe(plan().findAll((n) => n.props.testID === 'cerne-b')[0].props.stroke);
    // Une mesure qui tient efface la phrase, et le rouge avec elle.
    act(() => barre()!.onResize!(1.4, 2));
    expect(barre()!.bloque).toBeNull();
    expect(cernes()).toEqual([]);
    expect(poignees()).toEqual(['lit']);
  });

  it('un autre meuble choisi, ou « Mesures » fermé : plus de phrase, plus de rouge', () => {
    act(() => plan().props.onSelectObject('a'));
    expect(barre()).toBeUndefined();
    expect(cernes()).toEqual([]);
  });

  it('le chevet se glisse du premier coup, le lit encore choisi ; ensuite la mesure passe', () => {
    const poignee = plan().findAllByType(ObjectDragHandle).find((n) => n.props.objectId === 'a')!;
    // Au-dessus de la poignée du lit, et de celles de ses bords.
    expect(poignees().slice(-2).sort()).toEqual(['a', 'b']);
    const { scale } = poignee.props.mapping;
    const h = poignee.findAllByType(View)[0].props;
    const ev = (y: number, n: number) => ({
      nativeEvent: { touches: [{}], locationX: 20, locationY: 20, pageX: 100, pageY: 100 + y },
      touchHistory: {
        numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: n,
        touchBank: [{ touchActive: true, startPageX: 100, startPageY: 100, startTimeStamp: 0, currentPageX: 100, currentPageY: 100 + y, currentTimeStamp: n, previousPageX: 100, previousPageY: n === 1 ? 100 : 100 + y / 2, previousTimeStamp: n - 1 }],
      },
    });
    const bas = 2.4 * scale;
    act(() => h.onResponderGrant(ev(0, 0)));
    act(() => h.onResponderMove(ev(bas / 2, 1)));
    act(() => h.onResponderMove(ev(bas, 2)));
    // Le cerne suit la table sous le doigt.
    expect(cernes()).toEqual(['a', 'b']);
    act(() => h.onResponderRelease(ev(bas, 3)));
    expect(le('a').transform[14]).toBeGreaterThan(A.transform[14] + 1.9);
    expect([le('lit').width, le('b')]).toEqual([expect.any(Number), B]);
    // La phrase a servi : elle part, le rouge aussi, et le lit reste choisi.
    expect(plan().props.selectedObjectId).toBe('lit');
    expect([barre()!.bloque, cernes(), poignees()]).toEqual([null, [], ['lit']]);
    act(() => barre()!.onResize!(1.66, 2));
    expect(le('lit').width).toBe(1.66);
    expect(barre()!.bloque).toBeNull();
  });

  it('un simple appui sur le chevet le choisit, comme d’habitude', () => {
    act(() => plan().findAllByType(ObjectDragHandle).find((n) => n.props.objectId === 'b')!.props.onTap!());
    expect(plan().props.selectedObjectId).toBe('b');
  });
});

it('verrouillé, il est cerné mais ne se glisse pas ; la phrase dit de le libérer', () => {
  ouvrir([LIT, { ...A, verrou: true } as ObjectData, { ...B, verrou: true } as ObjectData], 'lit');
  act(() => barre()!.onResize!(1.66, 2));
  expect(barre()!.bloque).toMatch(/libérez une table de chevet\.$/);
  expect(cernes()).toEqual(['a', 'b']);
  expect(poignees()).toEqual(['lit']);
});

it('celui du dessus, qu’il faut remonter : cerné, et le doigt tient toujours le meuble choisi', () => {
  const bas = meuble('bas', 'storage', 1.25, 1.2, 0.6, 0.9);
  ouvrir([bas, meuble('haut', 'storage', 1.25, 1, 0.36, 0.72, 1.45)], 'bas');
  act(() => barre()!.onHeight!(1.6));
  expect(barre()!.bloque).toMatch(/^1,45 m au plus : remontez /);
  expect(cernes()).toEqual(['haut']);
  expect(poignees()).toEqual(['bas']);
});
