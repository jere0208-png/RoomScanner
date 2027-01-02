/**
 * COPIER, PAR LES VRAIS BOUTONS DE L'ÉCRAN — demandes du patron : « Choisir plusieurs »
 * copie aussi, avec ce que les meubles portent ; la copie reste choisie ; une pièce trop
 * pleine le dit au lieu de ne rien faire.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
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

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1', deuxFaces: true });
function meuble(id: string, modele: string, x: number, z: number, bas = 0): ObjectData {
  const m = catalogItem(modele)!;
  return { id, category: m.category, modele, roomId: 'r1', width: m.w, depth: m.d, height: m.h, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, bas + m.h / 2, z, 1] } as ObjectData;
}
const st = () => useScanStore.getState();
let t: TestRenderer.ReactTestRenderer;
const ouvrir = (objects: ObjectData[], L: number) => {
  act(() => {
    useAstuce.setState({ courante: null, file: [] } as never);
    st().ouvrirExemple();
    useScanStore.setState({
      walls: [mur('n', 0, 0, L, 0), mur('e', L, 0, L, L), mur('s', L, L, 0, L), mur('w', 0, L, 0, 0)],
      openings: [], fixtures: [], ceiling: [], photos: [], objects, niveauCourant: 0, rooms: [{ id: 'r1', name: 'Séjour', floor: null, wallIds: ['n', 'e', 's', 'w'] }],
    } as never);
  });
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  act(() => { for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 800 } } }); });
};
const plan = () => t.root.findByType(FloorplanEditor).props;
const appuyer = (nom: string) => act(() => t.root.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function')[0].props.onPress());
const choisir = (id: string) => act(() => plan().onSelectObject(id));
beforeEach(() => jest.useFakeTimers());
afterEach(() => { act(() => t.unmount()); jest.clearAllTimers(); jest.useRealTimers(); });

const h = catalogItem('chevet')!.h;
it('« Choisir plusieurs », « Dupliquer » : les copies, garnies, restent choisies ; un seul « Annuler »', () => {
  const avant = [meuble('a', 'chevet', 2, 2), meuble('la', 'lampeChevet', 2, 2, h), meuble('b', 'commode', 4, 2), meuble('v', 'vaseFleurs', 4, 2, catalogItem('commode')!.h)];
  ouvrir(avant, 9);
  choisir('a');
  appuyer('Choisir plusieurs meubles');
  choisir('b');
  appuyer('Dupliquer les meubles choisis');
  const neufs = st().objects.slice(avant.length);
  expect(neufs.map((o) => o.modele).sort()).toEqual(['chevet', 'commode', 'lampeChevet', 'vaseFleurs']);
  // Les copies des meubles choisis sont choisies à leur tour : copier encore copie les copies.
  appuyer('Dupliquer les meubles choisis');
  expect(st().objects).toHaveLength(12);
  act(() => { st().undo(); st().undo(); });
  expect(st().objects.map((o) => o.id)).toEqual(avant.map((o) => o.id));
});

it('un objet copié : la copie est choisie, et l’autre chevet l’a reçue', () => {
  ouvrir([meuble('a', 'chevet', 2, 2), meuble('b', 'chevet', 5, 2), meuble('la', 'lampeChevet', 2, 2, h)], 9);
  choisir('la');
  appuyer('Dupliquer le meuble');
  const copie = st().objects[3];
  expect([copie.transform[12], plan().selectedObjectId]).toEqual([5, copie.id]);
});

it('une étagère sans autre place au mur : elle le dit, et rien ne change', () => {
  const k = catalogItem('etagereFlottante')!;
  const e = meuble('e', 'etagereFlottante', 0.6, 1.2 - 0.07 - k.d / 2, 1.3);
  const pleins = [meuble('x', 'armoire', 0.6, 0.35)];
  ouvrir([{ ...e, width: 1.02 }, ...pleins], 1.2);
  const avant = JSON.stringify(st().objects);
  choisir('e');
  appuyer('Dupliquer le meuble');
  if (st().objects.length === 2) expect((useAstuce.getState() as unknown as { courante: { texte: string } | null }).courante?.texte).toMatch(/Pas la place/);
  expect(JSON.stringify(st().objects.slice(0, 2))).toBe(avant);
  expect(st().objects).toHaveLength(2);
});
