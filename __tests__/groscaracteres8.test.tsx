/**
 * LA FICHE PHOTO D'UN MUR ET LES ÉPAISSEURS, EN GROS TEXTE — tour 8.
 *
 * Trois textes sur une ligne : à 200 % sur un petit iPhone, « En prendre une
 * autre » et « Supprimer » ne laissaient que 24 points à « Mur de 3,20 m »,
 * qui ne se lisait plus. Et « Doublage » débordait de sa case. À taille normale, rien ne change.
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
import { CoupeSheet } from '../src/components/MurNeufSheet';
import { EPAISSEURS, roomParts } from '../src/geometry/floorplan';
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
  const legende = StyleSheet.flatten(texte(/^Mur de 3,20 m$/).style) as { flexBasis?: string };
  const barre = t.root.findAll((n) => typeof n.type === 'string' && (StyleSheet.flatten(n.props.style) as { bottom?: number } | undefined)?.bottom === 40)[0];
  const rangs = (StyleSheet.flatten(barre.props.style) as { flexWrap?: string }).flexWrap;
  const plafonds = [texte(/^En prendre une autre$/), texte(/^Supprimer$/)].map((p) => p.maxFontSizeMultiplier);
  act(() => t.unmount());
  return { legende: legende.flexBasis, rangs, plafonds };
};

it('la longueur du mur prend sa ligne quand le texte est grossi', () => {
  expect(mesurer(1)).toEqual({ legende: undefined, rangs: undefined, plafonds: [PLAFOND_BARRE, PLAFOND_BARRE] });
  expect(mesurer(2)).toEqual({ legende: '100%', rangs: 'wrap', plafonds: [PLAFOND_BARRE, PLAFOND_BARRE] });
});

it('« Doublage » reste dans sa case : trois par rangée, le mot est plafonné', () => {
  mockGrossissement = 2;
  const mur = (id: string, ax: number, az: number, bx: number, bz: number) => ({ ...MUR, id, a: { x: ax, z: az }, b: { x: bx, z: bz } });
  const murs = [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0)];
  const piece = roomParts(murs, [{ id: 'r1', wallIds: murs.map((w) => w.id) }] as never)[0];
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<CoupeSheet part={piece} walls={murs} onClose={rien} onCouper={rien} />);
  });
  // La feuille prend 18 points de chaque côté, les cases huit entre elles ; une lettre grasse, 0,62 de son corps.
  const interieur = (375 - 36 - 2 * 8) / 3 - 2;
  for (const { mot } of EPAISSEURS) {
    const n = t.root.findAllByType(Text).find((x) => x.props.children === mot)!;
    const corps = (StyleSheet.flatten(n.props.style) as { fontSize: number }).fontSize * Math.min(2, n.props.maxFontSizeMultiplier ?? 2);
    const long = Math.max(...mot.split(' ').map((m) => m.length));
    expect([mot, long * corps * 0.62 < interieur]).toEqual([mot, true]);
  }
  act(() => t.unmount());
});
