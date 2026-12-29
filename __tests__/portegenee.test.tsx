/**
 * « LA PORTE EST GÊNÉE » : PAR QUOI, ET DANS QUELLE PIÈCE.
 *
 * Relevé simulé, « Mon canapé » posé à ses cotes dans la Pièce 4 : la feuille
 * des points à corriger l'appelait « rangement » (la catégorie d'un meuble
 * sur mesure) et rangeait la carte sous « Salon ». Une porte relevée ne sait
 * pas de quelle pièce elle est : le repli de `roomOf` rend la première. Et
 * toucher la carte sélectionnait le salon, à l'autre bout du plan.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { DiagnosticSheet, type Constat } from '../src/components/DiagnosticSheet';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { SUR_MESURE } from '../src/geometry/catalogue';
import { DEFAULT_ROOM_ID, detectRooms, type WallSeg } from '../src/geometry/floorplan';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id,
  type: 'wall',
  a: { x: ax, z: az },
  b: { x: bx, z: bz },
  height: 2.5,
  yCenter: 1.25,
});
// Le salon à gauche, la chambre à droite, une porte dans la cloison.
const MURS = [
  mur('n1', 0, 0, 5, 0),
  mur('n2', 5, 0, 8, 0),
  mur('e', 8, 0, 8, 4),
  mur('s2', 8, 4, 5, 4),
  mur('s1', 5, 4, 0, 4),
  mur('o', 0, 4, 0, 0),
  mur('c', 5, 0, 5, 4),
];
const PORTE: WallSeg = { id: 'porte', type: 'door', a: { x: 5, z: 1.5 }, b: { x: 5, z: 2.33 }, height: 2.04, yCenter: 1.02, versExterieur: true };
// La première pièce porte l'identifiant du repli : comme au vrai relevé.
const ROOMS = detectRooms(MURS)
  .map((r) => ({ wallIds: r.wallIds, gauche: Math.min(...r.outline.map((p) => p.x)) < 1 }))
  .sort((a, b) => Number(b.gauche) - Number(a.gauche))
  .map((r, i) => ({ id: i === 0 ? DEFAULT_ROOM_ID : 'chambre', name: i === 0 ? 'Salon' : 'Chambre', wallIds: r.wallIds, floor: null }));

it('le meuble dit son nom, la carte sa pièce, et un appui y mène', () => {
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T2', walls: MURS, openings: [PORTE], objects: [], rooms: ROOMS as never });
    // Au milieu de la chambre, dans le débattement de la porte.
    useScanStore.getState().addObject({ key: SUR_MESURE, label: 'Mon canapé', category: 'storage', w: 2.3, d: 0.95, h: 0.85 }, 6.6, 1.9);
    // Comme au relevé : le meuble ne sait pas non plus sa pièce, seule sa place la dit.
    useScanStore.setState((s) => ({ objects: s.objects.map((o) => ({ ...o, roomId: undefined })) }));
  });
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  const c = (t.root.findByType(DiagnosticSheet).props.issues as Constat[]).find((i) => /son ouverture$/.test(i.message))!;
  expect(c).toBeDefined();
  expect(c.message).toContain('mon canapé gêne son ouverture');
  expect(c.message).not.toContain('rangement');
  expect(c.roomId).toBe('chambre');
  act(() => t.root.findByType(DiagnosticSheet).props.onGoToIssue(c));
  // Le meuble à décaler, pas sa pièce : on la déplaçait en croyant le tirer.
  const plan = t.root.findAllByType(FloorplanEditor)[0].props;
  expect(plan.selectedRoomId).toBeNull();
  expect(plan.selectedObjectId).toBe(useScanStore.getState().objects[0].id);
  act(() => t.unmount());
});
