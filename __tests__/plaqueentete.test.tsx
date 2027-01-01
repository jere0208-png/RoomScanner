/**
 * LA CUISINE SANS PLAQUE — tranché par les superviseurs (1/01/2027). Le scan ne
 * voit pas toujours la plaque. Rien ne se pose tout seul et rien ne se dit :
 * « Plaque de cuisson » passe en tête de la liste des meubles de cette cuisine.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Text } from 'react-native';
import type { ObjectData } from 'react-native-room-scan';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import type { WallSeg } from '../src/geometry/floorplan';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
let t: TestRenderer.ReactTestRenderer;
const objet = (id: string, category: string, piece: number, plus = {}): ObjectData =>
  ({ id, category, width: 0.6, depth: 0.6, height: 0.9, roomId: `r${piece}`, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, piece * 6 + 1, 0.45, 1, 1], ...plus }) as ObjectData;
const ouvrir = (noms: string[], objects: ObjectData[], choisie: string | null) => {
  const walls: WallSeg[] = [];
  const rooms = noms.map((name, i) => {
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
    useScanStore.setState({ screen: 'result', scanName: 'T2', walls, openings: [], objects, rooms: rooms as never });
  });
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => jest.advanceTimersByTime(300));
  act(() => t.root.findAll((n) => n.props?.label === 'Édition' && typeof n.props.onPress === 'function')[0].props.onPress());
  if (choisie) act(() => t.root.findByType(FloorplanEditor).props.onSelectRoom(choisie));
};
afterEach(() => act(() => t.unmount()));

/** Les tuiles, dans l'ordre, telles que la feuille les montre à l'ouverture ; `puce` : une famille touchée ensuite. */
const tuiles = (puce?: string, quete = '') => {
  const { familleConseillee, plaqueEnTete } = t.root.findByType(FurnitureSheet).props;
  let f!: TestRenderer.ReactTestRenderer;
  act(() => {
    f = TestRenderer.create(
      <FurnitureSheet visible quete={quete} onQuete={() => {}} onClose={() => {}} onPick={() => {}} familleConseillee={familleConseillee} plaqueEnTete={plaqueEnTete} />,
    );
  });
  if (puce) act(() => f.root.findAll((n) => typeof n.props.onPress === 'function' && n.findAllByType(Text).map((x) => x.props.children).join('') === puce).at(-1)!.props.onPress());
  const noms = f.root.findAll((n) => typeof n.props.onAccessibilityTap === 'function' && typeof n.type !== 'string').map((n) => String(n.props.accessibilityLabel).split(',')[0]);
  act(() => f.unmount());
  return noms.filter((n, i) => noms.indexOf(n) === i);
};

it('une cuisine sans plaque : elle est la première, et rien n’est posé', () => {
  ouvrir(['Cuisine', 'Chambre'], [objet('evier', 'sink', 0)], 'r0');
  expect(tuiles().slice(0, 2)).toEqual(['Plaque de cuisson', 'Meuble bas 40']);
  expect(useScanStore.getState().objects).toHaveLength(1);
});
it('une plaque ou une cuisinière y est déjà : l’ordre d’avant', () => {
  for (const plus of [{}, { modele: 'plaque80' }, { modele: 'fourEtPlaque' }]) {
    ouvrir(['Cuisine', 'Chambre'], [objet('feu', 'stove', 0, plus)], 'r0');
    expect(tuiles()[0]).toBe('Meuble bas 40');
  }
});
it('la plaque d’une autre pièce ne compte pas', () => {
  ouvrir(['Cuisine', 'Studio'], [objet('feu', 'stove', 1)], 'r0');
  expect(tuiles()[0]).toBe('Plaque de cuisson');
});
it('une chambre, un salon : rien ne change, même sous la puce « Cuisine »', () => {
  ouvrir(['Cuisine', 'Chambre', 'Salon'], [], 'r1');
  expect(tuiles()[0]).toBe('Lit simple 90');
  expect(tuiles('Cuisine')[0]).toBe('Meuble bas 40');
  act(() => t.root.findByType(FloorplanEditor).props.onSelectRoom('r2'));
  expect(tuiles()[0]).toBe('Canapé 2 places');
});
it('une cuisine ouverte sur le séjour : en tête de sa liste aussi', () => {
  ouvrir(['Séjour-cuisine', 'Chambre'], [], 'r0');
  expect(tuiles().slice(0, 2)).toEqual(['Plaque de cuisson', 'Canapé 2 places']);
});
it('aucune pièce choisie : en tête de la famille « Cuisine » seulement', () => {
  ouvrir(['Cuisine', 'Chambre'], [], null);
  expect(tuiles()[0]).not.toBe('Plaque de cuisson');
  expect(tuiles('Cuisine')[0]).toBe('Plaque de cuisson');
});
it('un meuble de la cuisine est choisi : c’est elle qu’on meuble', () => {
  ouvrir(['Cuisine', 'Chambre'], [objet('frigo', 'refrigerator', 0)], null);
  act(() => t.root.findByType(FloorplanEditor).props.onSelectObject('frigo'));
  expect(tuiles()[0]).toBe('Plaque de cuisson');
});
it('une recherche garde son ordre', () => {
  // « cui » trouve la plaque et la cuisinière : le même ordre, qu'il en manque une ou non.
  ouvrir(['Cuisine', 'Chambre'], [objet('feu', 'stove', 0)], 'r0');
  const avant = tuiles(undefined, 'cui');
  expect(avant.indexOf('Plaque de cuisson')).toBeGreaterThan(0);
  act(() => t.unmount());
  ouvrir(['Cuisine', 'Chambre'], [], 'r0');
  expect(tuiles(undefined, 'cui')).toEqual(avant);
});
