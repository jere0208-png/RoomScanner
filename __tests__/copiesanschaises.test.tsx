/**
 * LA TABLE COPIÉE SANS SES CHAISES LE DIT — relevé du 1/01/2027. Faute de place
 * pour la tablée, « Dupliquer » pose la table seule : on cherchait les chaises.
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
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { catalogItem } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1', deuxFaces: true,
});
function meuble(id: string, modele: string, x: number, z: number, cap = 0, plus: object = {}): ObjectData {
  const m = catalogItem(modele)!;
  const c = Math.cos((cap * Math.PI) / 180);
  return {
    id, category: m.category, modele, roomId: 'r1', width: m.w, depth: m.d, height: m.h,
    transform: [c, 0, 0, 0, 0, 1, 0, 0, 0, 0, c, 0, x, m.h / 2, z, 1], ...plus,
  } as ObjectData;
}
const TABLE = meuble('t', 'tableRepas', 4, 4);
const CHAISES = [[3.6, 3.25, 180], [4.4, 3.25, 180], [3.6, 4.75, 0], [4.4, 4.75, 0]].map(([x, z, cap], i) => meuble(`c${i}`, 'chaise', x, z, cap));
/** De quoi ne plus loger quatre chaises, mais encore une table. */
const PLEIN = [...[1.2, 6.8].flatMap((x) => [1, 3, 5, 7].map((z) => meuble(`m${x}${z}`, 'lit160', x, z))), meuble('m9', 'lit160', 4, 1.2), meuble('m8', 'lit160', 4, 6.9)];

const dupliquer = (objects: ObjectData[], choisi: string, deux = false) => {
  act(() => {
    useAstuce.setState({ courante: null, file: [] } as never);
    useScanStore.getState().ouvrirExemple();
    useScanStore.setState({
      walls: [mur('n', 0, 0, 8, 0), mur('e', 8, 0, 8, 8), mur('s', 8, 8, 0, 8), mur('w', 0, 8, 0, 0)],
      openings: [], fixtures: [], ceiling: [], photos: [], objects, niveauCourant: 0,
      rooms: [{ id: 'r1', name: 'Séjour', floor: null, wallIds: ['n', 'e', 's', 'w'] }, ...(deux ? [{ id: 'r2', name: 'Chambre', floor: null, wallIds: [] }] : [])],
    } as never);
  });
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 800 } } });
  });
  act(() => t.root.findByType(FloorplanEditor).props.onSelectObject(choisi));
  act(() => t.root.findAll((n) => n.props.accessibilityLabel === 'Dupliquer le meuble' && typeof n.props.onPress === 'function')[0].props.onPress());
  const copies = useScanStore.getState().objects.slice(objects.length).map((o) => o.category);
  act(() => t.unmount());
  const { courante } = useAstuce.getState() as { courante: { texte: string } | null };
  return [copies, courante?.texte ?? null];
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});

it.each([
  ['faute de place, elle le dit', [TABLE, ...CHAISES, ...PLEIN], 't', ['table'], 'Pas la place pour les chaises : copie faite sans elles.'],
  ['avec toutes ses chaises : rien à dire', [TABLE, ...CHAISES], 't', ['table', 'chair', 'chair', 'chair', 'chair'], null],
  ['une table sans chaise : rien non plus', [TABLE, ...PLEIN], 't', ['table'], null],
  // Il se posait par-dessus un autre lit, sans un mot.
  ['un lit de la pièce pleine : pas de copie, et elle le dit', [TABLE, ...CHAISES, ...PLEIN], 'm9', [], 'Pas la place ici : retirez un meuble.'],
  ['une chaise seule : rien', [TABLE, ...CHAISES], 'c0', ['chair'], null],
] as [string, ObjectData[], string, string[], string | null][])('%s', (_nom, objets, choisi, copies, phrase) => {
  expect(dupliquer(objets, choisi)).toEqual([copies, phrase]);
});

it('deux pièces au plan : on l’envoie dans l’autre', () => {
  expect(dupliquer([TABLE, ...CHAISES, ...PLEIN], 'm9', true)).toEqual([[], 'Pas la place ici : essayez une autre pièce.']);
});
