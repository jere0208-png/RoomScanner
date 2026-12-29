/**
 * DÉCORER SE LIT — le bouton Annuler n'était qu'une flèche, à 35 % d'opacité
 * quand rien n'était à défaire ; la tuile « Ambiance » coupait son mot. Et
 * plus aucun pot ni liste d'achats : on y choisit des couleurs, c'est tout.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { StyleSheet, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { DecorSheet } from '../src/components/DecorSheet';
import { useScanStore } from '../src/store/scanStore';
import { roomParts } from '../src/geometry/floorplan';

const textes = (t: TestRenderer.ReactTestRenderer) =>
  t.root.findAllByType(Text).map((n) => [].concat(n.props.children ?? []).join(''));
const appuyer = (t: TestRenderer.ReactTestRenderer, label: string) => {
  const b = t.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function', { deep: false })[0];
  expect([label, !!b]).toEqual([label, true]);
  act(() => b.props.onPress());
};

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

beforeEach(() => {
  act(() => {
    useScanStore.getState().reset();
    useScanStore.getState().ouvrirExemple();
  });
});

/** La pièce de l'exemple qui a un contour : la première venue. */
function pieceAvecContour() {
  const st = useScanStore.getState();
  const part = roomParts(st.walls, st.rooms).find((p) => (p.surface?.area ?? 0) > 0)!;
  return st.rooms.find((r) => r.id === part.roomId)!;
}

describe('« Annuler » se lit', () => {
  it('le mot accompagne la flèche, et l’état éteint ne passe plus par l’opacité', () => {
    const piece = pieceAvecContour();
    act(() => {
      arbre = TestRenderer.create(<DecorSheet visible onClose={jest.fn()} pieceInitiale={piece.id} />);
    });
    const bouton = () =>
      arbre!.root.findAll((n) => n.props.accessibilityLabel === 'Annuler le dernier changement' && typeof n.props.onPress === 'function', { deep: false })[0];
    expect(bouton().findAllByType(Text).map((n) => n.props.children)).toContain('Annuler');
    // Éteint (rien à défaire) : aucune opacité sous 1 sur le bouton.
    expect(bouton().props.disabled).toBe(true);
    const style = StyleSheet.flatten(
      typeof bouton().props.style === 'function' ? bouton().props.style({ pressed: false }) : bouton().props.style,
    ) as { opacity?: number };
    expect(style.opacity ?? 1).toBe(1);
  });
});

it('la tuile Ambiance ne coupe plus son mot sur deux lignes (« Personnalisé / e »)', () => {
  const src = readFileSync(join(__dirname, '..', 'src/components/DecorSheet.tsx'), 'utf8');
  const m = src.match(/tuile\('ambiances', 'Ambiance', ambianceActuelle\?\.nom \?\? '([^']+)'/);
  // Un mot court, d'un seul tenant : il tient sur la ligne de la tuile.
  expect(m?.[1]).toMatch(/^\S{1,8}$/);
});

it('peindre les murs garde leur nom en titre, sans pot ni liste', () => {
  const piece = pieceAvecContour();
  act(() => {
    arbre = TestRenderer.create(<DecorSheet visible onClose={jest.fn()} pieceInitiale={piece.id} />);
  });
  appuyer(arbre!, 'Murs');
  appuyer(arbre!, 'Murs : Vert sauge');
  const vus = textes(arbre!).join(' | ');
  expect(vus).toMatch(/Les murs/);
  expect(vus).not.toMatch(/\bpots?\b|liste d’achats/i);
});
