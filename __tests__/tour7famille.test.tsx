/**
 * LE CATALOGUE ROUVRE OÙ L'ON EN ÉTAIT — tour 7, essai au doigt : un meuble
 * bas de cuisine posé, encore choisi, « Meuble » rouvrait sur les lits. Dix
 * éléments de cuisine, dix fois la famille à retoucher.
 *
 * Le meuble choisi d'abord, la dernière famille ensuite — sauf si l'on a choisi
 * une autre pièce entre-temps —, la pièce enfin.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { ActionSheet } from '../src/components/Sheet';
import { catalogItem } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
let t: TestRenderer.ReactTestRenderer;
beforeEach(() => {
  const walls: WallSeg[] = [];
  const rooms = ['Séjour', 'Chambre', 'Bureau'].map((name, i) => {
    const x = i * 6;
    const m = (id: string, a: number, b: number, c: number, d: number) =>
      walls.push({ id: `${id}${i}`, type: 'wall', a: { x: a, z: b }, b: { x: c, z: d }, height: 2.5, yCenter: 1.25, roomId: `r${i}` });
    m('n', x, 0, x + 5, 0);
    m('e', x + 5, 0, x + 5, 4);
    m('s', x + 5, 4, x, 4);
    m('o', x, 4, x, 0);
    return { id: `r${i}`, name, wallIds: ['n', 'e', 's', 'o'].map((k) => `${k}${i}`), floor: null };
  });
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T3', walls, openings: [], objects: [], rooms: rooms as never });
  });
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => jest.advanceTimersByTime(300));
});
afterEach(() => act(() => t.unmount()));

const conseil = () => t.root.findByType(FurnitureSheet).props.familleConseillee;
const editeur = () => t.root.findByType(FloorplanEditor);
const choisirLaPiece = (id: string) => act(() => editeur().props.onSelectRoom(id));
const toutLacher = () => act(() => editeur().props.onSelectObject(null));
/** Le grand bouton du bas : « Édition », puis « Terminer ». */
const edition = () =>
  act(() => t.root.findAll((n) => ['Édition', 'Terminer'].includes(n.props?.label) && typeof n.props.onPress === 'function')[0].props.onPress());
/** Choisi au catalogue, puis « Où poser ? » → cette pièce. */
function poser(cle: string, piece: string) {
  act(() => t.root.findByType(FurnitureSheet).props.onPick(catalogItem(cle)!));
  const menu = t.root.findAllByType(ActionSheet).map((n) => n.props.data).find((d) => !!d);
  act(() => menu.actions.find((a: { label: string }) => a.label === piece).onPress());
}

it('le meuble encore choisi donne sa famille', () => {
  edition();
  poser('meubleBas', 'Séjour');
  expect(conseil()).toBe('Cuisine');
});

it('relâché, la dernière famille tient, même dans la pièce où on l’a posé', () => {
  edition();
  poser('meubleBas', 'Séjour');
  toutLacher();
  expect(conseil()).toBe('Cuisine');
  choisirLaPiece('r0');
  expect(conseil()).toBe('Cuisine');
});

it('une autre pièce choisie entre-temps l’emporte', () => {
  edition();
  poser('meubleBas', 'Séjour');
  toutLacher();
  choisirLaPiece('r1');
  expect(conseil()).toBe('Chambre');
});

it('l’édition terminée, la séance suivante repart de la pièce', () => {
  edition();
  poser('meubleBas', 'Séjour');
  edition();
  expect(conseil()).toBeNull();
  choisirLaPiece('r2');
  expect(conseil()).toBe('Bureau');
});

it('« Où poser » dit la vérité : contre un mur, ou au centre', () => {
  const phrase = (cle: string) => {
    act(() => t.root.findByType(FurnitureSheet).props.onPick(catalogItem(cle)!));
    return t.root.findAllByType(ActionSheet).map((n) => n.props.data).find((d) => !!d).subtitle as string;
  };
  expect(phrase('meubleBas')).toContain('contre un mur');
  expect(phrase('tv')).toContain('contre un mur');
  expect(phrase('tableRepas')).toContain('au centre de la pièce');
});
