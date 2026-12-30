/**
 * « PEINDRE » ET « DÉCORER » DISENT LA MÊME CHOSE D'UN MUR NU.
 *
 * Relevé du juge de la cohérence : sur une pièce jamais peinte, « Peindre »
 * cochait « Blanc cassé » ; et le toucher EFFAÇAIT la peinture. « Décorer »,
 * lui, distingue « D'origine » (rien de posé) de « Blanc cassé » (une vraie
 * couleur). Le même mot faisait donc deux choses selon la porte prise.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Path } from 'react-native-svg';
import { PeintureSheet } from '../src/screens/result/PeintureSheet';
import { PEINTURES } from '../src/ui/peintures';

let t: TestRenderer.ReactTestRenderer;
const ouvrir = (choisie: string | null, plus: object = {}) => {
  const choisir = jest.fn();
  act(() => {
    t = TestRenderer.create(
      <PeintureSheet visible nomPiece="la chambre" choisie={choisie} onChoisir={choisir} onClose={jest.fn()} {...plus} />,
    );
  });
  return choisir;
};
const cases = () =>
  t.root.findAll(
    (n) => typeof n.props.onPress === 'function' && n.props.accessibilityState?.selected !== undefined,
    { deep: false },
  );
const prises = () => cases().filter((n) => n.props.accessibilityState.selected).map((n) => n.props.accessibilityLabel);
const toucher = (nom: string) => act(() => cases().find((n) => n.props.accessibilityLabel === nom)!.props.onPress());

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => t.unmount());
  jest.useRealTimers();
});

it('rien de peint : « D’origine », en tête, porte la coche', () => {
  ouvrir(null);
  expect(cases()[0].props.accessibilityLabel).toBe('D’origine');
  expect(prises()).toEqual(['D’origine']);
});

it('« Blanc cassé » est une couleur, et se pose', () => {
  const choisir = ouvrir('sauge');
  toucher('Blanc cassé');
  expect(choisir).toHaveBeenCalledWith('blanc');
  // La page referme la feuille : pendant la descente, la coche est sur ce qu'on a touché.
  act(() => t.update(<PeintureSheet visible={false} nomPiece="la chambre" choisie="blanc" onChoisir={jest.fn()} onClose={jest.fn()} />));
  expect(prises()).toEqual(['Blanc cassé']);
});

it('« D’origine » retire la peinture', () => {
  const choisir = ouvrir('blanc');
  expect(prises()).toEqual(['Blanc cassé']);
  toucher('D’origine');
  expect(choisir).toHaveBeenCalledWith(null);
});

it('« Peindre ce mur » garde « Comme la pièce », sans « D’origine » en double', () => {
  ouvrir(null, { nuancier: [{ cle: 'piece', nom: 'Comme la pièce', hex: '#FFFFFF' }, ...PEINTURES], defaut: 'piece' });
  expect(prises()).toEqual(['Comme la pièce']);
  expect(cases().map((n) => n.props.accessibilityLabel)).not.toContain('D’origine');
});

it('en sombre, la coche reste sombre sur une teinte claire', () => {
  // Elle prenait l'encre du thème : claire sur clair, on ne la voyait plus.
  const RN = jest.requireActual('react-native');
  const theme = jest.spyOn(RN, 'useColorScheme').mockReturnValue('dark');
  ouvrir(null);
  const encre = parseInt(cases()[0].findByType(Path).props.stroke.slice(1), 16);
  // Rouge, vert et bleu dans leur moitié basse.
  expect(encre & 0x808080).toBe(0);
  theme.mockRestore();
});
