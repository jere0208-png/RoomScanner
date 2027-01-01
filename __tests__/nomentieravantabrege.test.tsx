/**
 * LE NOM ENTIER TANT QU'IL A UNE PLACE — « SdE » n'est pas compris d'un
 * peintre. Depuis que les lampes se voient sur le plan de tous, elles
 * prenaient la place de « Salle d'eau », écrite « SdE » alors qu'une bande
 * restait libre sous la lampe. Plus l'écran était grand, plus il abrégeait.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import React from 'react';
import { View } from 'react-native';
import { Text as SvgText } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

const st = () => useScanStore.getState();
let arbre: TestRenderer.ReactTestRenderer;
function plan(W: number) {
  act(() => {
    arbre = TestRenderer.create(
      <FloorplanEditor showMeasures editable selectedWallId={null} onSelectWall={() => {}} marges={{ haut: 110, bas: 140 }} ceiling={st().ceiling} showCeiling={false} />,
    );
  });
  act(() => {
    arbre.root.findAllByType(View)[0].props.onLayout?.({ nativeEvent: { layout: { width: W, height: Math.round(W * 2.17) } } });
  });
  return arbre;
}
const mots = (t: TestRenderer.ReactTestRenderer) =>
  t.root.findAllByType(SvgText).map((n) => ([] as unknown[]).concat(n.props.children ?? []).join(''));

beforeEach(() => {
  useUsage.setState({ modeElec: false, charge: true, choisi: true });
  act(() => st().ouvrirExemple());
});
afterEach(() => act(() => arbre.unmount()));

it.each([390, 393, 402, 414, 430, 440])('à %i de large, lampes comprises, « Salle d’eau » s’écrit en entier', (W) => {
  const tous = mots(plan(W));
  expect(tous.some((m) => /^Salle d.eau/.test(m))).toBe(true);
  expect(tous.filter((m) => /^SdE/.test(m))).toEqual([]);
});
