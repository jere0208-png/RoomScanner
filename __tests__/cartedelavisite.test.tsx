/**
 * DANS LA VISITE : LA COLONNE DES PIÈCES ET LA PETITE CARTE.
 *
 * La dernière pastille était coupée net, comme une erreur ; elle s'efface au
 * bord, et l'on comprend que la liste défile. Et la carte dessinait un
 * garde-corps comme un mur plein.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet } from 'react-native';
import { Line } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { Exploration, PIECE_ECART, PIECE_H, fonduDePiece, traitsDeLaCarte } from '../src/components/Exploration';
import { detectRooms, type WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number, nature?: WallSeg['nature']): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...(nature ? { nature } : {}),
});
// Six pièces en enfilade, la dernière ouverte sur un garde-corps.
const MURS = [
  ...[0, 1, 2, 3, 4, 5].flatMap((i) => [mur(`n${i}`, i * 3, 0, i * 3 + 3, 0), mur(`s${i}`, i * 3 + 3, 4, i * 3, 4), mur(`c${i}`, i * 3, 4, i * 3, 0)]),
  mur('garde', 18, 0, 18, 4, 'gardecorps'),
];
const ROOMS = detectRooms(MURS).map((r, i) => ({ id: `p${i}`, name: `Pièce ${i + 1}`, wallIds: r.wallIds, floor: null }));

const visiter = () => {
  act(() => {
    useScanStore.setState({ walls: MURS, openings: [], objects: [], rooms: ROOMS, fixtures: [], ceiling: [], niveauCourant: 0 } as never);
  });
  let t!: TestRenderer.ReactTestRenderer;
  act(() => { t = TestRenderer.create(<Exploration visible onClose={() => {}} />); });
  act(() => jest.advanceTimersByTime(50));
  return t;
};

it('une pastille s’efface de ce qu’elle dépasse, en haut comme en bas', () => {
  const H = 4 * (PIECE_H + PIECE_ECART) + PIECE_H / 2;
  const a = (i: number, y: number) => {
    const { inputRange: x, outputRange: o } = fonduDePiece(i, H);
    expect([...x].sort((p, q) => p - q)).toEqual(x);
    const k = x.findIndex((v) => v >= y);
    if (k === 0) return o[0];
    if (k < 0) return o[3];
    return o[k - 1] + ((o[k] - o[k - 1]) * (y - x[k - 1])) / (x[k] - x[k - 1]);
  };
  // Au repos : quatre entières, la cinquième à demi, la sixième pas encore là.
  expect([0, 1, 2, 3].map((i) => a(i, 0))).toEqual([1, 1, 1, 1]);
  expect(a(4, 0)).toBeGreaterThan(0.2);
  expect(a(4, 0)).toBeLessThan(0.6);
  expect(a(5, 0)).toBe(0);
  // Une rangée plus bas, la cinquième est entière et la première est partie.
  expect([a(4, PIECE_H + PIECE_ECART), a(0, PIECE_H + PIECE_ECART)]).toEqual([1, 0]);
});

it('la colonne de la visite s’en sert, et chaque pièce se touche encore', () => {
  const t = visiter();
  const colonne = t.root.findAll((n) => n.props?.testID === 'pieces-de-la-visite')[0];
  const opacites = colonne
    .findAll((n) => typeof n.type === 'string' && typeof n.props.onLayout === 'function' && plat(n).opacity !== undefined)
    .map((n) => plat(n).opacity as number);
  expect(opacites).toHaveLength(6);
  expect(opacites[0]).toBe(1);
  expect(opacites[4]).toBeLessThan(1);
  expect(colonne.findAll((n) => /^Aller dans/.test(String(n.props?.accessibilityLabel)) && typeof n.props?.onPress === 'function', { deep: false })).toHaveLength(6);
  act(() => t.unmount());
});

it('la petite carte dessine le garde-corps plus fin que les murs', () => {
  expect(traitsDeLaCarte(MURS, []).filter((m) => m.fin)).toEqual([{ a: { x: 18, z: 0 }, b: { x: 18, z: 4 }, fin: true }]);
  // Un portillon l'interrompt toujours.
  const portillon = { ...mur('p', 18, 1.5, 18, 2.4), type: 'door' as const };
  expect(traitsDeLaCarte(MURS, [portillon]).filter((m) => m.fin)).toHaveLength(2);
  const t = visiter();
  const traits = t.root.findAllByType(Line).map((n) => n.props.strokeWidth as number);
  expect(traits.filter((e) => e < 1)).toHaveLength(1);
  expect(traits.filter((e) => e === 2)).toHaveLength(MURS.length - 1);
  act(() => t.unmount());
});

const plat = (n: TestRenderer.ReactTestInstance) => (StyleSheet.flatten(n.props.style) ?? {}) as { opacity?: unknown };
