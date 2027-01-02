/**
 * LE TAPIS DE BAIN QU'ON DEMANDE DE GLISSER SE VOIT, ET SE PREND — superviseur
 * compréhension (02/01/2027) : la douche passée à 1,20 × 1,30 m, « Plus la place
 * pour le tapis de bain. Glissez-le ailleurs. », et il était caché dessous.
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
import type { WallSeg } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { finirLeGeste, mettreEnVol } from '../src/store/geste';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, deuxFaces: true });
const meuble = (id: string, modele: string, category: string, x: number, z: number, width: number, depth: number, height: number): ObjectData =>
  ({ id, modele, category, width, depth, height, roomId: 'r', transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, height / 2, z, 1] }) as ObjectData;
/** Une salle d'eau de 1,30 m de large : la douche au fond, le tapis devant, un meuble de l'autre côté. */
const DOUCHE = meuble('douche', 'doucheItalienne', 'bathtub', 0.65, 2.3, 1.16, 0.9, 2);
const TAPIS = meuble('tapis', 'tapisBain', 'tapis', 0.65, 1.55, 0.8, 0.5, 0.02);
const VASQUE = meuble('vasque', 'doubleVasque', 'sink', 0.65, 0.33, 1.16, 0.5, 0.85);

const st = () => useScanStore.getState();
let t: TestRenderer.ReactTestRenderer;
const plan = () => t.root.findByType(FloorplanEditor);
const ouvrir = (objects: ObjectData[], choisi: string | null) => {
  act(() => {
    st().ouvrirExemple();
    useScanStore.setState({
      walls: [mur('n', 0, 0, 1.3, 0), mur('e', 1.3, 0, 1.3, 2.83), mur('s', 1.3, 2.83, 0, 2.83), mur('w', 0, 2.83, 0, 0)],
      openings: [], fixtures: [], ceiling: [], objects, niveauCourant: 0,
      rooms: [{ id: 'r', name: 'Salle de bains', kind: 'bathroom', center: { x: 0.65, z: 1.5 } }] as never,
    });
  });
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  act(() => { for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 800 } } }); });
  if (choisi) act(() => plan().props.onSelectObject(choisi));
};
afterEach(() => { act(() => t.unmount()); mettreEnVol(null); finirLeGeste(); });
const dessines = () => [...new Set(plan().findAll((n) => /^meuble-/.test(n.props.testID ?? '')).map((n) => n.props.testID.slice(7)))];
const cernes = () => [...new Set(plan().findAll((n) => /^cerne-/.test(n.props.testID ?? '')).map((n) => n.props.testID.slice(6)))];
const poignees = () => plan().findAllByType(ObjectDragHandle).map((n) => n.props.objectId);
const agrandir = async () => { await act(async () => { st().resizeObject('douche', 1.16, 1.9); await Promise.resolve(); }); };

it('à sa place, rien ne change : dessiné sous les meubles, sans cerne', () => {
  ouvrir([DOUCHE, TAPIS, VASQUE], 'douche');
  expect(dessines()[0]).toBe('tapis');
  expect(cernes()).toEqual([]);
  expect(poignees()).toEqual(['douche']);
});

it('la douche agrandie le couvre : il passe devant elle, cerné, et se glisse pendant qu’elle est choisie', async () => {
  ouvrir([DOUCHE, TAPIS, VASQUE], 'douche');
  await agrandir();
  expect(useAstuce.getState().courante?.texte).toBe('Plus la place pour le tapis de bain. Glissez-le ailleurs.');
  expect(dessines().at(-1)).toBe('tapis');
  expect(cernes()).toEqual(['tapis']);
  expect(poignees()).toEqual(['douche', 'tapis']);
  // La douche reprend sa taille : il se rassoit devant, et redevient un tapis.
  await act(async () => { st().resizeObject('douche', 1.16, 0.9); await Promise.resolve(); });
  expect(dessines()[0]).toBe('tapis');
  expect(cernes()).toEqual([]);
});

it('la fiche fermée, il se voit encore, sans rouge en lecture', async () => {
  ouvrir([DOUCHE, TAPIS, VASQUE], 'douche');
  await agrandir();
  act(() => plan().props.onSelectObject(null));
  expect(plan().props.editable).toBe(false);
  expect(cernes()).toEqual([]);
  expect(dessines().at(-1)).toBe('tapis');
});

it('un tapis de salon sous un grand lit y reste : c’est sa place', () => {
  ouvrir([meuble('lit', 'lit160', 'bed', 0.65, 1.5, 1.2, 2, 0.5), meuble('grand', 'tapis', 'tapis', 0.65, 1.5, 1.1, 1.5, 0.02)], 'lit');
  expect(dessines()[0]).toBe('grand');
  expect(cernes()).toEqual([]);
});
