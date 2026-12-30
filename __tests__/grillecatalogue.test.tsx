/**
 * LA GRILLE DU CATALOGUE — trois colonnes sur tous les iPhone, et des noms
 * qui se lisent en entier.
 *
 * Tournée des testeurs : la vignette avait une largeur fixe. Sur un écran de
 * 375, trois ne tenaient pas à deux points près : deux colonnes, et un vide
 * à droite aussi large qu'un meuble. Et le nom tenait sur une ligne :
 * « Armoire 2 por… » et « Armoire 3 por… » ne se distinguaient plus.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';
import { getStyles, largeurDeVignette } from '../src/screens/result/styles';
import { light } from '../src/theme';

type Boite = { width?: number | string; minWidth?: number; padding?: number; gap?: number };
const s = getStyles(light);
const plat = (x: unknown) => (StyleSheet.flatten(x as never) ?? {}) as Boite;

/** Ce que la rangée reçoit, et ce que la mise en page en fait. */
function rangee(ecran: number) {
  const place = ecran - 2 * plat(s.modalBackdrop).padding! - 2 * plat(s.modalCard).padding!;
  const c = plat(s.catCard);
  const tuile = Math.max(c.minWidth ?? 0, largeurDeVignette(ecran));
  const ecart = plat(s.catGrid).gap!;
  const colonnes = Math.floor((place + ecart) / (tuile + ecart));
  return { place, tuile, colonnes, vide: place - colonnes * tuile - (colonnes - 1) * ecart };
}

describe('la grille des meubles', () => {
  it.each([375, 390, 393, 402, 430, 440])('sur un écran de %i : trois colonnes, sans vide à droite', (ecran) => {
    const r = rangee(ecran);
    expect(r.colonnes).toBe(3);
    // Le bord droit de la grille est celui du champ et de la croix.
    expect(r.vide).toBeGreaterThanOrEqual(0);
    expect(r.vide).toBeLessThan(3);
  });

  it.each([320, 375])('sur un écran de %i, le dessin du meuble tient dans sa vignette', (ecran) => {
    // Le dessin fait 74 de large (voir `FurnitureThumb`).
    const c = StyleSheet.flatten(s.catCard as never) as { paddingHorizontal: number };
    expect(rangee(ecran).tuile - 2 * c.paddingHorizontal).toBeGreaterThanOrEqual(74);
  });

  it('un nom long passe à la ligne, à sa taille', () => {
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(<FurnitureSheet visible quete="armoire" onQuete={() => {}} onClose={() => {}} onPick={() => {}} />);
    });
    const nom = t.root.findAllByType(Text).find((n) => n.props.children === 'Armoire 2 portes')!;
    expect(nom.props.numberOfLines).toBe(2);
    expect(nom.props.adjustsFontSizeToFit).toBeFalsy();
    act(() => t.unmount());
  });
});
