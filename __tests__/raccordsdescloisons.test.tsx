/**
 * PAS DE TRIANGLE À LA JONCTION. Le cœur d'un T de cloisons se peint entre
 * leurs trois corps : bord à bord, l'écran laissait voir le noir du dessous.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import React from 'react';
import { View } from 'react-native';
import { Polygon } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { buildScanPdf } from '../src/export/pdf';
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

beforeEach(() => {
  useUsage.setState({ modeElec: false, charge: true, choisi: true });
  act(() => st().ouvrirExemple());
});
afterEach(() => act(() => arbre.unmount()));

it('sous les cloisons, un liseré de leur gris, à l’écran comme au PDF', () => {
  const t = plan(402);
  const polys = t.root.findAllByType(Polygon);
  const dessous = polys.filter((n) => n.props.testID === 'dessous-nature');
  const dessus = polys.filter((n) => n.props.testID === 'nature-cloison');
  // Le T de l'exemple a son cœur, en plus des corps.
  expect(dessous.length).toBeGreaterThan(dessus.length);
  for (const n of dessous) expect([n.props.stroke, n.props.strokeWidth]).toEqual([n.props.fill, 1]);
  // Dessous : les filets noirs se tracent après.
  expect(polys.indexOf(dessous[dessous.length - 1])).toBeLessThan(polys.indexOf(dessus[0]));

  const { walls, openings, rooms } = st();
  const octets = buildScanPdf({ name: 'Exemple', walls, openings, objects: [], rooms, roomNames: {}, fixtures: [] } as never, false, { metre: false, surfaces: true } as never);
  const pdf = Array.from(octets, (b) => String.fromCharCode(b)).join('');
  // Fond et trait de la même couleur, au demi-point.
  expect(pdf).toMatch(/ d ([\d.]+ [\d.]+ [\d.]+) rg \1 RG 0\.50? w/);
});
