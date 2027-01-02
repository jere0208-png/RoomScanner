/**
 * À 200 %, CE QUI RESTAIT COUPÉ — relevé au banc sur 375 points de large :
 * « Point lumineux … » dans le bandeau de pose, « Appartement exe… » dans
 * l'en-tête dès que le bouclier s'y ajoute.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import * as fs from 'fs';
import * as path from 'path';
import React from 'react';
import { Dimensions, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { EnAttente } from '../src/components/PendingPill';
import { PLAFOND_BARRE } from '../src/theme';

const ecran = Dimensions.get('window');
afterEach(() => act(() => Dimensions.set({ window: ecran, screen: ecran })));

const bandeau = (fontScale: number) => {
  act(() => Dimensions.set({ window: { ...ecran, width: 375, fontScale }, screen: ecran }));
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<EnAttente haut={120} kind={null} plafond="dcl" cible={null} onCancel={() => {}} />);
  });
  const nom = t.root.findAllByType(Text).find((n) => /Point lumineux/.test(String(n.props.children)))!.props;
  act(() => t.unmount());
  return nom;
};

it('le nom de ce qu’on pose passe à la ligne quand il a grossi', () => {
  expect(bandeau(2).numberOfLines).toBeUndefined();
  expect(bandeau(2).maxFontSizeMultiplier).toBeLessThanOrEqual(1.5);
  // Deux lignes depuis le 02/01/2027 : un nom long ne se coupe plus (voir `nomsdesfiches`).
  expect(bandeau(1).numberOfLines).toBe(2);
});

it('le nom du plan peut céder jusqu’à la même taille, grossi ou non', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src/screens/ResultScreen.tsx'), 'utf8');
  const m = src.match(/style=\{styles\.nomDuPlan\}[\s\S]*?minimumFontScale=\{(.*)\}\n/)!;
  // eslint-disable-next-line no-new-func
  const cede = (fontScale: number) => Function('fontScale', 'PLAFOND_BARRE', `return ${m[1]}`)(fontScale, PLAFOND_BARRE) as number;
  const taille = (g: number) => Math.min(Math.max(1, g), PLAFOND_BARRE) * cede(g);
  expect(taille(1)).toBeCloseTo(0.75);
  expect(taille(2)).toBeCloseTo(0.75);
  expect(taille(0.85)).toBeCloseTo(0.75);
});
