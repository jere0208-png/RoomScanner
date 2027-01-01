/**
 * RETIRER UN MEUBLE VERROUILLÉ NE DEMANDE PLUS RIEN — une question s'ouvrait
 * alors que le geste s'annule. Le verrou se dit dans le message, qui porte
 * « Annuler » ; il garde toujours des déplacements par accident.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { SelectionMeublesBar } from '../src/components/SelectionMeublesBar';
import { estVerrouille } from '../src/geometry/alignement';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useAlerte } from '../src/ui/alerte';
import { useAstuce } from '../src/ui/astuce';

const st = () => useScanStore.getState();
const la = (id: string) => st().objects.find((o) => o.id === id);
let t!: TestRenderer.ReactTestRenderer;
let ids: string[] = [];

beforeEach(() => {
  jest.useFakeTimers();
  act(() => st().ouvrirExemple());
  ids = st().objects.slice(0, 3).map((o) => o.id);
  st().verrouillerMeuble(ids[0], true);
  jest.advanceTimersByTime(2000);
  useAstuce.setState({ courante: null, file: [] });
  useAlerte.setState({ courante: null, file: [] });
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  act(() => {
    for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 620 } } });
  });
  act(() => t.root.find((n) => n.props.label === 'Édition' && typeof n.props.onPress === 'function').props.onPress());
});
afterEach(() => {
  act(() => t.unmount());
  jest.clearAllTimers();
  jest.useRealTimers();
});
const editeur = () => t.root.findByType(FloorplanEditor);
/** Un bouton de la fiche du meuble choisi. */
const appuyer = (nom: string) => act(() => t.root.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function')[0].props.onPress());

it('un meuble verrouillé part d’un appui ; « Annuler » le rend, verrou compris', () => {
  act(() => editeur().props.onSelectObject(ids[0]));
  appuyer('Retirer le meuble');
  expect(useAlerte.getState().courante).toBeNull();
  expect(la(ids[0])).toBeUndefined();
  const dit = useAstuce.getState().courante!;
  expect([dit.texte, dit.action?.label]).toEqual([expect.stringMatching(/ verrouillée? retirée?\.$/), 'Annuler']);
  act(() => dit.action!.faire());
  expect(estVerrouille(la(ids[0]))).toBe(true);
});

it('un meuble libre part sans question, et se dit lui aussi', () => {
  act(() => editeur().props.onSelectObject(ids[1]));
  appuyer('Retirer le meuble');
  expect(la(ids[1])).toBeUndefined();
  expect([useAlerte.getState().courante, useAstuce.getState().courante?.action?.label]).toEqual([null, 'Annuler']);
  expect(useAstuce.getState().courante!.texte).not.toContain('verrouillé');
});

it('plusieurs d’un coup : le message compte ceux qui étaient verrouillés, et tout revient', () => {
  const combien = st().objects.length;
  act(() => editeur().props.onSelectObject(ids[0]));
  appuyer('Choisir plusieurs meubles');
  for (const id of ids.slice(1)) act(() => editeur().props.onSelectObject(id));
  act(() => t.root.findByType(SelectionMeublesBar).props.onRetirer());
  expect(useAlerte.getState().courante).toBeNull();
  expect(st().objects).toHaveLength(combien - 3);
  const dit = useAstuce.getState().courante!;
  expect(dit.texte).toBe('3 meubles retirés, dont 1 verrouillé.');
  act(() => dit.action!.faire());
  expect(st().objects).toHaveLength(combien);
  expect(estVerrouille(la(ids[0]))).toBe(true);
});
