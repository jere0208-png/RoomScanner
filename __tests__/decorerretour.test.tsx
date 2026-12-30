/**
 * DÉCORER, REMPLACER : L'APP SUIT CE QU'ON VIENT DE FAIRE — tour 3, testeur 3D.
 *
 * Rouvrir « Décorer » pour comparer une teinte ramenait à la première pièce :
 * on repeignait le salon. « Remplacer le canapé » s'ouvrait sur les lits, avec
 * une consigne de pose alors que le meuble garde sa place. Et l'image partagée
 * coupait les coins de la pièce.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { DecorSheet, VUE_PHOTO } from '../src/components/DecorSheet';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { familleDuMeuble } from '../src/geometry/catalogue';
import { detectRooms, type WallSeg } from '../src/geometry/floorplan';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25,
});
const MURS = [
  mur('n1', 0, 0, 5, 0), mur('n2', 5, 0, 8, 0), mur('e', 8, 0, 8, 4), mur('s2', 8, 4, 5, 4),
  mur('s1', 5, 4, 0, 4), mur('o', 0, 4, 0, 0), mur('c', 5, 0, 5, 4),
];
const ROOMS = detectRooms(MURS).map((r, i) => ({ id: `r${i}`, name: `Salle ${i}`, wallIds: r.wallIds, floor: null }));

let t: TestRenderer.ReactTestRenderer;
beforeEach(() => {
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T2', walls: MURS, openings: [], objects: [], rooms: ROOMS as never });
  });
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
});
afterEach(() => act(() => t.unmount()));

it('« Décorer » rouvre sur la pièce qu’on vient de décorer', () => {
  expect(t.root.findByType(DecorSheet).props.pieceInitiale ?? null).toBeNull();
  act(() => t.root.findByType(DecorSheet).props.onDecoree('r1'));
  expect(t.root.findByType(DecorSheet).props.pieceInitiale).toBe('r1');
});

it('le meuble remplacé donne sa famille au catalogue', () => {
  expect(familleDuMeuble({ category: 'sofa' })).toBe('Séjour');
  expect(familleDuMeuble({ category: 'bed', modele: 'lit140' })).toBe('Chambre');
  // Un rangement vit partout : la pièce décide.
  expect(familleDuMeuble({ category: 'storage' })).toBeNull();
});

it('la consigne du remplacement dit que la place reste', () => {
  const textes = (titre?: string) => {
    let f!: TestRenderer.ReactTestRenderer;
    act(() => {
      f = TestRenderer.create(<FurnitureSheet visible quete="" onQuete={() => {}} onClose={() => {}} onPick={() => {}} titre={titre} />);
    });
    const out = f.root.findAllByType(Text).map((n) => [n.props.children].flat().join('')).join('|');
    act(() => f.unmount());
    return out;
  };
  expect(textes('Remplacer « Canapé » par')).toContain('Le nouveau meuble prend la même place.');
  expect(textes('Remplacer « Canapé » par')).not.toContain('glissez-le sur le plan');
  expect(textes()).toContain('glissez-le sur le plan');
});

it('la photo garde la pièce entière : sa sphère tient dans le cadre', () => {
  // 0,44 du petit côté pour le rayon (`Iso3DView`), le cadre s'arrête à la moitié.
  expect(0.44 * VUE_PHOTO.zoom).toBeLessThanOrEqual(0.5);
  expect(0.44 * VUE_PHOTO.zoom).toBeGreaterThan(0.48);
});
