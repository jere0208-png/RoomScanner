/**
 * LA FICHE PHOTO D'UN MUR, EN GROS TEXTE — tour 8.
 *
 * Trois textes sur une ligne : à 200 % sur un petit iPhone, « En prendre une
 * autre » et « Supprimer » ne laissaient que 24 points à « Mur de 3,20 m »,
 * qui ne se lisait plus. À taille normale, rien ne change.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

let mockGrossissement = 1;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 375, height: 667, scale: 2, fontScale: mockGrossissement }),
}));

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { PhotoSheet } from '../src/screens/result/PhotoSheet';
import { PLAFOND_BARRE } from '../src/theme';

const rien = () => {};
const MUR = { id: 'm', type: 'wall' as const, a: { x: 0, z: 0 }, b: { x: 3.2, z: 0 }, height: 2.5, yCenter: 1.25 };
const mesurer = (gros: number) => {
  mockGrossissement = gros;
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(
      <PhotoSheet photoId="p" photos={[{ id: 'p', wallId: 'm', path: '/x.jpg' }]} walls={[MUR]} onClose={rien} onAutre={rien} onDelete={rien} />,
    );
  });
  const texte = (m: RegExp) => t.root.findAllByType(Text).find((n) => m.test([n.props.children].flat(9).join('')))!.props;
  const legende = StyleSheet.flatten(texte(/^Mur de 3,20 m$/).style) as { width?: string; flex?: number };
  const plafonds = [texte(/^En prendre une autre$/), texte(/^Supprimer$/)].map((p) => p.maxFontSizeMultiplier);
  act(() => t.unmount());
  return { largeur: legende.width, flex: legende.flex, plafonds };
};

it('la longueur du mur prend sa ligne quand le texte est grossi', () => {
  expect(mesurer(1)).toEqual({ largeur: undefined, flex: 1, plafonds: [PLAFOND_BARRE, PLAFOND_BARRE] });
  expect(mesurer(2)).toEqual({ largeur: '100%', flex: 0, plafonds: [PLAFOND_BARRE, PLAFOND_BARRE] });
});
