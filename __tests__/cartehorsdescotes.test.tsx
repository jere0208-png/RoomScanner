/**
 * « QUEL MEUBLE ? » MORDAIT « 3,60 m » — vu au banc à 375 points (1/01/2027) :
 * il lui manquait quelques points sous le plan, elle se collait au bas de
 * l'écran et couvrait la cote du mur. Elle se serre d'abord ; ses lignes
 * gardent la taille d'un doigt.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { ObjectData } from 'react-native-room-scan';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor, ObjectDragHandle } from '../src/components/FloorplanEditor';
import type { WallSeg } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { finirLeGeste, mettreEnVol } from '../src/store/geste';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, deuxFaces: true,
});
/** Au mur du fond (z = 0), ou à celui de devant. */
const meuble = (id: string, width: number, depth: number, height: number, base: number, devant: boolean): ObjectData =>
  ({ id, category: 'storage', width, depth, height, roomId: 'r', transform: [devant ? 1 : -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, devant ? 1 : -1, 0, 1.8, base + height / 2, devant ? 2.63 - depth / 2 : 0.07 + depth / 2, 1] }) as ObjectData;

/** La carte et le plan, à l'écran, pour une toile de cette hauteur. */
const mesurer = (hauteur: number, devant: boolean) => {
  act(() => {
    useScanStore.getState().ouvrirExemple();
    useScanStore.setState({
      walls: [mur('n', 0, 0, 3.6, 0), mur('e', 3.6, 0, 3.6, 2.7), mur('s', 3.6, 2.7, 0, 2.7), mur('w', 0, 2.7, 0, 0)],
      openings: [], fixtures: [], ceiling: [], photos: [], niveauCourant: 0,
      objects: [meuble('bas', 1.5, 0.6, 0.9, 0, devant), meuble('haut', 1.1, 0.36, 0.72, 1.45, devant)],
      rooms: [{ id: 'r', name: 'Cuisine', kind: 'kitchen', center: { x: 1.8, z: 1.35 } }] as never,
    });
  });
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 375, height: hauteur } } });
  });
  const plan = () => t.root.findByType(FloorplanEditor);
  act(() => plan().props.onSelectObject('haut'));
  const { center, mapping } = plan().findByType(ObjectDragHandle).props;
  act(() => plan().props.onSelectObject(null));
  const hote = plan().findAllByType(View).find((n) => typeof n.props.onTouchStart === 'function')!;
  const p = { locationX: center.x, locationY: center.y, pageX: center.x, pageY: center.y };
  act(() => hote.props.onTouchStart({ nativeEvent: { ...p, touches: [{}] } }));
  act(() => plan().findAll((n) => n.props.accessibilityLabel === 'Meuble haut' && typeof n.props.onPress === 'function')[0].props.onPress());
  const carte = t.root.findAll((n) => n.props.testID === 'carte-du-choix')[0];
  const lignes = carte.findAll((n) => n.props.accessibilityRole === 'menuitem' && typeof n.props.onPressIn === 'function').map((n) => StyleSheet.flatten(n.props.style).height as number);
  const haut = StyleSheet.flatten(carte.props.style).top as number;
  const bas = haut + 40 + lignes[0] * 2;
  const [y0, y1] = [mapping.toPx({ x: 0, z: 0 }).y, mapping.toPx({ x: 0, z: 2.7 }).y];
  act(() => t.unmount());
  mettreEnVol(null);
  finirLeGeste();
  return { haut, bas, ligne: lignes[0], dessus: haut >= y1 + 24, dessous: bas <= y0 - 24, place: devant ? y0 : hauteur - y1 };
};

it.each([['au fond', false], ['devant', true]] as [string, boolean][])('meubles %s : la carte se serre avant de mordre une cote', (_nom, devant) => {
  let serrees = 0;
  let mordues = 0;
  for (let h = 620; h <= 900; h += 40) {
    const m = mesurer(h, devant);
    // Jamais moins qu'un doigt par ligne.
    expect(m.ligne).toBeGreaterThanOrEqual(44);
    const dehors = m.dessus || m.dessous;
    if (dehors && m.ligne < 65.9) serrees += 1;
    // Elle ne mord que si, même serrée, elle ne tenait pas hors du plan.
    if (!dehors) {
      mordues += 1;
      expect(m.ligne).toBeCloseTo(66);
    }
  }
  expect(serrees).toBeGreaterThan(0);
  expect(mordues).toBeLessThan(8);
});
