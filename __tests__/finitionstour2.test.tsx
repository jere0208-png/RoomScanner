/**
 * TOUR 2, FINITIONS — ce qui ne se voit qu'en sombre, en gros caractères, ou
 * avec VoiceOver, et qu'un œil pressé laisserait revenir.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CompteurVivant } from '../src/components/CompteurVivant';
import { RoomNameSheet } from '../src/screens/result/RoomNameSheet';
import { PHRASE_GRATUIT } from '../src/screens/ProfilScreen';

const monter = (e: React.ReactElement) => {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(e);
  });
  return t;
};

it('les compteurs du scan ne grandissent pas par-dessus la croix et la torche', () => {
  const t = monter(<CompteurVivant valeur={6} libelle="Murs" actif teinte="#000" />);
  for (const mot of ['6', 'Murs']) {
    const n = t.root.findAll((x) => x.props.maxFontSizeMultiplier === 1 && String(x.props.children) === mot);
    expect({ mot, plafonne: n.length > 0 }).toEqual({ mot, plafonne: true });
  }
  act(() => t.unmount());
});

it('« Nom de la pièce » : des boutons de 44 points, et le nom actuel annoncé', () => {
  const t = monter(
    <RoomNameSheet visible nomActuel="Chambre 2" onClose={() => {}} onChoose={() => {}} onOther={() => {}} />,
  );
  const puce = (nom: string) =>
    t.root.findAll(
      (n) => typeof n.props.onPress === 'function' && n.props.accessibilityRole === 'button' && n.findAllByType(Text).some((x) => x.props.children === nom),
    )[0];
  expect(puce('Chambre').props.accessibilityState).toEqual({ selected: true });
  expect(puce('Cuisine').props.accessibilityState).toEqual({ selected: false });
  expect(Number((StyleSheet.flatten(puce('Cave').props.style) as { minHeight?: number }).minHeight)).toBeGreaterThanOrEqual(44);
  act(() => t.unmount());
});

it('à l’établi, le mot d’une pastille allumée suit le fond : blanc sur encre, noir sur blanc', () => {
  const src = readFileSync(join(__dirname, '..', 'src/components/WallElevation.tsx'), 'utf8');
  expect(src).toContain('puceMotOn: { color: c.bg }');
  expect(src).toContain('familleMotOn: { color: c.bg }');
});

it('le profil ne dit plus que tout export est payant : l’image du plan est gratuite', () => {
  expect(PHRASE_GRATUIT).toBe('Le Pro ajoute le PDF');
});
