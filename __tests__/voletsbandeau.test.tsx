/**
 * LE CHOIX DU VOLET TIENT SUR UNE LIGNE À 375 — planche relue le 30/12/2026 :
 * « Volets battants » passait sur deux lignes à côté de « Toutes les fenêtres ».
 * Et « Partout » veut dire partout : l'étage compris.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { ResultScreen } from '../src/screens/ResultScreen';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { largeurDuTexte } from '../src/export/pdf';
import type { WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

const etage = (niveau: number) => {
  const k = `n${niveau}-`;
  const m = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
    id: k + id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: `${k}r`, ...(niveau ? { niveau } : {}),
  });
  const f = (id: string, x: number): WallSeg => ({ ...m(id, x, 0, x + 1, 0), type: 'window', height: 1.2, yCenter: 1.5 });
  return {
    walls: [m('n', 0, 0, 5, 0), m('e', 5, 0, 5, 4), m('s', 5, 4, 0, 4), m('o', 0, 4, 0, 0)],
    openings: [f('f1', 0.8), f('f2', 3)],
    rooms: [{ id: `${k}r`, name: niveau ? 'Chambre' : 'Séjour', floor: null, wallIds: ['n', 'e', 's', 'o'].map((x) => k + x), ...(niveau ? { niveau } : {}) }],
  };
};
const toucher = (nom: string) => {
  const b = arbre!.root.findAll((n) => n.props?.accessibilityLabel === nom && typeof n.props?.onPress === 'function').pop();
  expect([nom, !!b]).toEqual([nom, true]);
  act(() => b!.props.onPress());
};
/** Ce qui reste au texte de la pastille : bords, icône, croix, écarts et bouton ôtés (voir `AstuceHote`). Lettres d'écran un peu plus larges. */
const tientA375 = (texte: string, bouton: string) =>
  largeurDuTexte(texte, 13.5) * 1.08 <= 375 - 28 - 21 - 17 - 34 - 30 - (largeurDuTexte(bouton, 13, true) * 1.08 + 26);

it('la phrase et son bouton tiennent sur une ligne, et « Partout » atteint l’étage', () => {
  const [bas, haut] = [etage(0), etage(1)];
  act(() => {
    useScanStore.setState({
      walls: [...bas.walls, ...haut.walls], openings: [...bas.openings, ...haut.openings], rooms: [...bas.rooms, ...haut.rooms],
      objects: [], fixtures: [], ceiling: [], photos: [], screen: 'result',
    } as never);
    arbre = TestRenderer.create(<ResultScreen />);
  });
  toucher('Édition');
  act(() => arbre!.root.findByType(FloorplanEditor).props.onSelectOpening?.('n0-f1'));
  act(() => useAstuce.setState({ courante: null, file: [] }));
  for (const texte of ['Volet roulant', 'Volets battants']) {
    toucher('Volets de la fenêtre');
    // La phrase du moment, sans attendre la fin de la précédente.
    const a = useAstuce.getState().courante!;
    expect([a.texte, tientA375(a.texte, a.action!.label)]).toEqual([texte, true]);
  }
  act(() => useAstuce.getState().courante!.action!.faire());
  expect(useScanStore.getState().openings.map((o) => o.volet)).toEqual(['battant', 'battant', 'battant', 'battant']);
  // Les messages du garde-corps, à la même mesure.
  expect(tientA375('Garde-corps posé.', 'Garder le mur') && tientA375('Garde-corps posé.', 'Tout le balcon')).toBe(true);
});
