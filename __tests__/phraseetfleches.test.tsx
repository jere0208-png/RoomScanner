/**
 * LA PHRASE PREND LA PLACE DES FLÈCHES — choix 32, tranché par les superviseurs
 * (1/01/2027). « 1,43 m au plus : faites glisser une table de chevet », et deux
 * lecteurs sur deux poussaient les flèches juste dessous : elles déplacent le
 * LIT. Elles s'effacent tant que la phrase est là, et reviennent au premier geste.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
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
const LIT = meuble('lit', 'bed', 1.25, 1.4, 2, 0.5);
const A = meuble('a', 'storage', 0.32, 0.45, 0.4, 0.55, 0, { modele: 'chevet' });
const B = meuble('b', 'storage', 2.18, 0.45, 0.4, 0.55, 0, { modele: 'chevet' });

const st = () => useScanStore.getState();
const le = (id: string) => st().objects.find((o) => o.id === id)!;
let t: TestRenderer.ReactTestRenderer;
const ouvrir = (objects: ObjectData[], choisi: string, l = 2.5, p = 5) => {
  act(() => {
    st().ouvrirExemple();
    useScanStore.setState({
      walls: [mur('n', 0, 0, l, 0), mur('e', l, 0, l, p), mur('s', l, p, 0, p), mur('w', 0, p, 0, 0)],
      openings: [], fixtures: [], ceiling: [], objects, niveauCourant: 0,
      rooms: [{ id: 'r', name: 'Chambre', kind: 'bedroom', center: { x: l / 2, z: p / 2 } }] as never,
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
const fleches = () => t.root.findAllByType(ObjectBar)[0].findAll((n) => typeof n.type === 'string' && /^Déplacer vers/.test(n.props.accessibilityLabel ?? '')).length;
const phrase = () =>
  t.root.findAllByType(ObjectBar)[0].findAllByType(Text).map((n) => [n.props.children].flat().join('')).find((x) => / au plus : /.test(x)) ?? null;
const retenir = () => act(() => barre()!.onResize!(1.66, 2));
const mesures = () => act(() => t.root.findAllByType(StripBar)[0].props.actions.find((a: { mot: string }) => a.mot === 'Mesures').onPress());
/** Les flèches sont là, sans phrase ni rouge, et le lit est toujours en main. */
const revenues = () => {
  expect([phrase(), cernes(), plan().props.selectedObjectId]).toEqual([null, [], 'lit']);
  expect(fleches()).toBeGreaterThanOrEqual(4);
};

describe('le lit retenu par ses chevets', () => {
  beforeEach(() => {
    ouvrir([LIT, A, B], 'lit');
    revenues();
    retenir();
    expect(phrase()).toMatch(/^1,4\d m au plus : faites glisser une table de chevet\.$/);
  });

  it('la phrase est là où étaient les flèches, sans changer la hauteur de la fiche', () => {
    expect(fleches()).toBe(0);
    const mot = t.root.findAllByType(ObjectBar)[0].findAllByType(Text).find((n) => / au plus : /.test([n.props.children].flat().join('')))!;
    let place = mot.parent!;
    while (place.type !== View) place = place.parent!;
    const { minHeight } = StyleSheet.flatten(place.props.style);
    act(() => barre()!.onResize!(1.4, 2));
    const fleche = t.root.findAllByType(ObjectBar)[0].findAll((n) => typeof n.type === 'string' && n.props.accessibilityLabel === 'Déplacer vers le haut')[0];
    expect(minHeight).toBe(StyleSheet.flatten(fleche.props.style).height);
  });

  it('le lit touché : elles reviennent, et il reste choisi ; le second appui le relâche', () => {
    const toucher = () => act(() => plan().findAllByType(ObjectDragHandle).find((n) => n.props.objectId === 'lit')!.props.onTap!());
    toucher();
    revenues();
    toucher();
    expect(plan().props.selectedObjectId).toBeNull();
  });

  it('le lit glissé : elles reviennent dès qu’il part, sans attendre le lâcher', () => {
    act(() => mettreEnVol({ ...le('lit'), transform: le('lit').transform.map((v, i) => (i === 14 ? v + 0.3 : v)) } as ObjectData));
    revenues();
    act(() => mettreEnVol(null));
    revenues();
  });

  it('une mesure retapée : elles reviennent si elle passe ; sinon la phrase redit la limite', () => {
    act(() => barre()!.onHeight!(0.6));
    revenues();
    retenir();
    act(() => barre()!.onResize!(1.8, 2));
    expect([fleches(), phrase()]).toEqual([0, expect.stringMatching(/au plus/)]);
  });

  it('une table déplacée : elles reviennent ; « Annuler » ne ramène pas la phrase', () => {
    act(() => st().setObjectCenter('a', 0.32, 2.6));
    revenues();
    act(() => t.root.findAll((n) => n.props.accessibilityLabel === 'Annuler' && !!n.props.onPress)[0].props.onPress());
    revenues();
  });

  it('« Annuler » touché : elles reviennent', () => {
    act(() => t.root.findAll((n) => n.props.accessibilityLabel === 'Annuler' && !!n.props.onPress)[0].props.onPress());
    revenues();
  });

  it('« Annuler » qui défait tout autre chose qu’un meuble : elles reviennent aussi', () => {
    act(() => useScanStore.setState({ canUndo: true, undo: () => {} }));
    act(() => t.root.findAll((n) => n.props.accessibilityLabel === 'Annuler' && !!n.props.onPress)[0].props.onPress());
    revenues();
    act(() => useScanStore.setState({ undo: useScanStore.getInitialState().undo }));
  });

  it('un autre meuble choisi puis le lit repris : la phrase n’est plus là', () => {
    act(() => plan().props.onSelectObject('a'));
    act(() => plan().props.onSelectObject('lit'));
    mesures();
    revenues();
  });

  it('le cerne rouge a l’épaisseur du trait bleu du meuble choisi, pas plus', () => {
    const rouge = plan().findAll((n) => n.props.testID === 'cerne-a')[0].props;
    const bleu = plan().findAll((n) => n.props.testID === 'meuble-lit')[0].findAll((n) => n.props.strokeWidth === 2.5 && n.props.width > 0);
    expect(bleu.length).toBeGreaterThan(0);
    expect(rouge.strokeWidth).toBe(2.5);
    expect(rouge.stroke).not.toBe(bleu[0].props.stroke);
  });
});

it('aucune distance ne s’écrit sur un cerne rouge', () => {
  // La chambre des images : une commode de chaque côté, « 1,02 m » cachait le coin d'un chevet.
  const commode = (id: string, x: number) => meuble(id, 'storage', x, 0.56, 0.5, 0.9);
  ouvrir([meuble('lit', 'bed', 1.73, 1.4, 2, 0.5), meuble('a', 'storage', 0.8, 0.44, 0.4, 0.55, 0, { modele: 'chevet' }), meuble('b', 'storage', 2.66, 0.44, 0.4, 0.55, 0, { modele: 'chevet' }), commode('c', 0.3), commode('d', 3.16)], 'lit', 3.6, 2.7);
  retenir();
  expect(cernes()).toEqual(['a', 'b']);
  const rouges = ['a', 'b'].map((id) => {
    const r = plan().findAll((n) => n.props.testID === `cerne-${id}`)[0].props;
    const [x, y] = r.transform.match(/-?[\d.]+/g).map(Number);
    return { x, y, w: r.width / 2 + r.strokeWidth / 2, h: r.height / 2 + r.strokeWidth / 2 };
  });
  const mots = plan().findAll((n) => n.props.testID === 'degagement' && typeof n.type !== 'string').map((g) => g.findAll((n) => n.props.rx === 5)[0].props);
  expect(mots.length).toBeGreaterThanOrEqual(3);
  for (const m of mots)
    for (const r of rouges) expect(Math.abs(m.x + m.width / 2 - r.x) >= m.width / 2 + r.w || Math.abs(m.y + m.height / 2 - r.y) >= m.height / 2 + r.h).toBe(true);
});

it('une porte gênée se dit au-dessus des flèches : ce sont elles qui la dégagent', () => {
  ouvrir([LIT, A, B], 'lit');
  act(() => {
    useScanStore.setState({ openings: [{ id: 'p', type: 'door', a: { x: 0.8, z: 0 }, b: { x: 1.63, z: 0 }, height: 2.04, yCenter: SOL + 1.02, parentId: 'n', wallId: 'n' }] as never });
  });
  act(() => jest.advanceTimersByTime(500));
  expect(barre()!.bloque).toMatch(/^Gêne /);
  expect(fleches()).toBeGreaterThanOrEqual(4);
});
