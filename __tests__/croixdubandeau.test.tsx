/**
 * LA CROIX DU BANDEAU EST CELLE DE TOUTES LES FENÊTRES.
 *
 * Refus du superviseur design : 26 points de large, à 9 du texte, dessinée à
 * part. Elle garde son geste (lâcher la sélection) et son nom lu. Et un
 * bandeau sans geste — « Mesurer », avant le premier point — montrait un filet
 * sans rien dessous.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { CroixFermer } from '../src/components/CroixFermer';
import { RangeeDActions, StripBar } from '../src/components/StripBar';
import { RoomBar } from '../src/components/RoomBar';
import { getStyles } from '../src/screens/result/styles';
import { light } from '../src/theme';

const styles = getStyles(light) as unknown as Record<string, object>;
const rien = () => {};
const poser = (n: React.ReactElement) => {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(n);
  });
  return t;
};
const mur = (fermer: () => void, actions = [{ label: 'Mesures', onPress: rien }]) => (
  <StripBar styles={styles} strong="3,98 × 2,50 m" note="mur · 14 cm" actions={actions} onFermer={fermer} />
);
const piece = (fermer: () => void) => (
  <RoomBar
    room={{ id: 'p', name: 'Salon' }}
    surface={{ area: 20, exact: true }}
    extent={{ width: 5, depth: 4 }}
    hauteur={2.5}
    styles={styles}
    {...({ onName: rien, onHeight: rien, onDupliquer: rien, onScinder: rien, onPeindre: rien } as const)}
    onFermer={fermer}
  />
);

it.each([['un mur', mur], ['une pièce', piece]] as const)('%s : la croix commune, qui lâche la sélection', (_nom, bandeau) => {
  const fermer = jest.fn();
  const t = poser(bandeau(fermer));
  const croix = t.root.findAllByType(CroixFermer);
  expect(croix).toHaveLength(1);
  expect(croix[0].props.nom).toBe('Fermer la sélection');
  act(() => croix[0].props.onFermer());
  expect(fermer).toHaveBeenCalledTimes(1);
  // Douze points d'air au moins entre ce qu'on lit et la croix.
  expect(Number(StyleSheet.flatten(styles.bandeauEntete as never as object as any).gap)).toBeGreaterThanOrEqual(12);
  act(() => t.unmount());
});

it('sans geste, ni rangée ni filet', () => {
  const t = poser(mur(rien, []));
  expect(t.root.findAllByType(RangeeDActions)).toHaveLength(0);
  act(() => t.unmount());
});
