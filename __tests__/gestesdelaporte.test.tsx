/**
 * LES GESTES D'UNE PORTE, DANS L'ORDRE OÙ L'ON S'EN SERT — choix du patron,
 * 31/12/2026. Le plan devine le battant une fois sur deux : le corriger est le
 * premier geste, et il se cachait derrière la flèche, après quatre autres.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { StripBar } from '../src/components/StripBar';
import type { WallSeg } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
let t: TestRenderer.ReactTestRenderer;
beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => {
  act(() => t.unmount());
  jest.useRealTimers();
});
const gestes = () => (t.root.findAllByType(StripBar).pop()!.props.actions as { label: string; mot?: string }[]);
const ecrits = () => gestes().map((a) => a.mot ?? a.label);
const ouvrir = (o: Partial<WallSeg>) => {
  useScanStore.getState().reset();
  useScanStore.setState({
    screen: 'result',
    scanName: 'Essai',
    walls: [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0)],
    openings: [{ id: 'o1', type: 'door', a: { x: 1, z: 0 }, b: { x: 1.83, z: 0 }, height: 2.04, yCenter: 1.02, ...o } as WallSeg],
    rooms: [{ id: 'r1', name: 'Chambre', wallIds: ['n', 'e', 's', 'o'], floor: null }] as never,
    objects: [], fixtures: [], ceiling: [], photos: [],
  });
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  act(() => t.root.findAll((n) => n.props.accessibilityLabel === 'Édition' && typeof n.props.onPress === 'function')[0].props.onPress());
};
const choisir = (o: Partial<WallSeg> = {}) => {
  ouvrir(o);
  act(() => t.root.findByType(FloorplanEditor).props.onSelectOpening?.('o1'));
};

it('une porte battante : Sens, Charnière, Largeur, Hauteur, puis le reste', () => {
  choisir();
  const mots = ecrits();
  expect(mots.slice(0, 7)).toEqual(['Sens', 'Charnière', 'Largeur', 'Hauteur', 'Position', 'Modèle', 'Couleur']);
  expect(mots[mots.length - 1]).toBe('Retirer');
  expect(new Set(mots).size).toBe(mots.length);
});
it('à deux vantaux : « Coulisse » reste en tête, puis le sens et les cotes', () => {
  choisir({ vantaux: 2, b: { x: 2.46, z: 0 } });
  expect(ecrits().slice(0, 4)).toEqual(['Coulisse', 'Sens', 'Largeur', 'Hauteur']);
});
it.each([
  ['une fenêtre', { type: 'window', height: 1.15, yCenter: 1.5 }, ['Largeur', 'Hauteur', 'Allège', 'Position', 'Modèle']],
  ['un passage', { type: 'opening' }, ['Largeur', 'Hauteur', 'Position', 'Modèle']],
  ['une porte qui glisse', { modele: 'coulissante' }, ['Largeur', 'Hauteur', 'Position', 'Modèle', 'Côté', 'Sens']],
] as [string, Partial<WallSeg>, string[]][])('%s ne change pas d’ordre', (_nom, o, ordre) => {
  choisir(o);
  expect(ecrits().slice(0, ordre.length)).toEqual(ordre);
});

/** « Porte » seul : on cherchait où ajouter une fenêtre. Deux lignes, dans les deux fiches. */
it('un mur, un retour de mur : « Porte, fenêtre », écrit et dit', () => {
  ouvrir({});
  act(() => t.root.findByType(FloorplanEditor).props.onSelectWall?.('e'));
  const duMur = gestes().find((a) => a.label === 'Porte, fenêtre');
  expect(duMur?.mot).toBe('Porte,\nfenêtre');
  const source = require('fs').readFileSync('src/screens/ResultScreen.tsx', 'utf8') as string;
  expect(source.match(/mot: 'Porte,\\nfenêtre'/g)).toHaveLength(2);
  expect(source).not.toMatch(/mot: 'Porte'/);
});
