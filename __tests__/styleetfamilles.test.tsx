/**
 * DÉCORER ET MEUBLER SANS HÉSITER — planche acceptée par le patron, 31/12/2026.
 * « Ambiance », à côté de « Lampes », se lisait comme un éclairage ; le mot
 * « Cette pièce » ne disait pas qu'on pouvait choisir ; on cherchait un canapé
 * et l'on tombait sur des lits.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { DecorSheet } from '../src/components/DecorSheet';
import { Text } from '../src/components/Texte';
import { CATALOGUE } from '../src/geometry/catalogue';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';
import { useScanStore } from '../src/store/scanStore';

let t: TestRenderer.ReactTestRenderer;
const monter = (el: React.ReactElement) => act(() => { t = TestRenderer.create(el); });
const lus = () => t.root.findAllByType(Text).map((n) => [n.props.children].flat(9).join(''));
const bouton = (mot: string) => t.root.findAll((n) => n.props.accessibilityLabel === mot && typeof n.props.onPress === 'function')[0];
beforeEach(() => {
  jest.useFakeTimers();
  useScanStore.getState().reset();
  useScanStore.setState({ screen: 'result', rooms: [{ id: 'r1', name: 'Séjour', floor: null }, { id: 'r2', name: 'Chambre', floor: null }] as never });
});
afterEach(() => {
  act(() => t.unmount());
  jest.useRealTimers();
});

it('« Style », plus d’« Ambiance » à l’écran, dans aucun onglet', () => {
  monter(<DecorSheet visible onClose={() => {}} pieceInitiale="r1" />);
  for (const onglet of ['Style', 'Murs', 'Sol', 'Meubles']) {
    act(() => bouton(onglet).props.onPress());
    expect(lus().filter((x) => /ambiance/i.test(x))).toEqual([]);
  }
});

it.each(['Style', 'Murs', 'Sol'])('%s : « Cette pièce » et « Toutes » se voient ensemble, et chacun se prend', (onglet) => {
  monter(<DecorSheet visible onClose={() => {}} pieceInitiale="r1" />);
  act(() => bouton(onglet).props.onPress());
  expect(lus()).toEqual(expect.arrayContaining(['Cette pièce', 'Toutes']));
  const pris = () => ['Cette pièce', 'Toutes les pièces'].map((m) => bouton(m).props.accessibilityState.selected);
  expect(pris()).toEqual([true, false]);
  act(() => bouton('Toutes les pièces').props.onPress());
  expect(pris()).toEqual([false, true]);
  // Le même appui deux fois ne revient pas en arrière.
  act(() => bouton('Toutes les pièces').props.onPress());
  expect(pris()).toEqual([false, true]);
  act(() => bouton('Cette pièce').props.onPress());
  expect(pris()).toEqual([true, false]);
});

it('les meubles commencent par le séjour, et le séjour par un canapé', () => {
  expect(CATALOGUE.slice(0, 4).map((f) => f.name)).toEqual(['Séjour', 'Cuisine', 'Chambre', 'Salle d’eau']);
  expect(CATALOGUE[0].items[0].label).toMatch(/^Canapé/);
  expect(CATALOGUE).toHaveLength(13);
  monter(<FurnitureSheet {...({ visible: true, quete: '', onQuete: () => {}, onClose: () => {}, onPlace: () => {}, onPick: () => {} } as never as React.ComponentProps<typeof FurnitureSheet>)} />);
  const mots = lus();
  expect(mots.indexOf('Séjour')).toBeLessThan(mots.indexOf('Chambre'));
});
