/**
 * « DÉCORER » APRÈS UN DÉTOUR AU MUR : une étagère posée depuis « Meubles », et l'on
 * revenait sur « Murs » (superviseur modernité, 02/01/2027).
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { DecorSheet } from '../src/components/DecorSheet';
import { catalogItem } from '../src/geometry/catalogue';
import { useScanStore } from '../src/store/scanStore';

let arbre!: TestRenderer.ReactTestRenderer;
const st = () => useScanStore.getState();
beforeEach(() => act(() => {
  st().reset();
  st().commencerAuClavier();
  st().addRoomRect({ x: 0, z: 0 }, { x: 4, z: 4 }, 'Séjour');
  st().addObject(catalogItem('canape3')!, 2, 2);
}));
afterEach(() => act(() => arbre?.unmount()));

const boutons = () => arbre.root.findAll((n) => typeof n.props.onPress === 'function' && typeof n.props.accessibilityLabel === 'string', { deep: false });
const appuyer = (nom: RegExp) => act(() => boutons().find((b) => nom.test(b.props.accessibilityLabel))!.props.onPress());
const choisi = (nom: RegExp) => boutons().find((b) => nom.test(b.props.accessibilityLabel))?.props.accessibilityState?.selected;
const feuille = (plus: Partial<React.ComponentProps<typeof DecorSheet>>) => <DecorSheet visible onClose={jest.fn()} pieceInitiale={st().rooms[0].id} {...plus} />;
const ouvrir = (plus = {}) => act(() => { arbre = TestRenderer.create(feuille(plus)); });
const detour = (plus = {}) => { act(() => arbre.update(feuille({ visible: false }))); act(() => arbre.update(feuille({ reprise: true, ...plus }))); };

it('parti de « Meubles », on y revient, sur l’objet qu’on vient de poser', () => {
  ouvrir();
  appuyer(/^Meubles/);
  act(() => arbre.update(feuille({ visible: false })));
  act(() => { st().addObject(catalogItem('etagereFlottante')!, 2, 0.2); });
  const posee = st().objects[st().objects.length - 1].id;
  act(() => arbre.update(feuille({ reprise: true, posee })));
  expect(choisi(/^Étagère flottante$/)).toBe(true);
  expect(choisi(/^Canapé 3 places$/)).toBe(false);
});

it('parti du sol ou des murs, on y revient ; une ouverture neuve repart des murs', () => {
  ouvrir();
  appuyer(/^Sol/);
  detour({ posee: st().objects[0].id });
  expect(boutons().some((b) => /^Sol : /.test(b.props.accessibilityLabel))).toBe(true);
  act(() => arbre.update(feuille({ visible: false })));
  act(() => arbre.update(feuille({})));
  expect(boutons().some((b) => /^Murs : /.test(b.props.accessibilityLabel))).toBe(true);
});
