/**
 * UN MUR VIDE NE RÉCLAME RIEN, ET NE CACHE RIEN.
 *
 *   — la norme se tait tant qu'aucun appareil n'est posé : le logement n'a pas
 *     d'électricité à contrôler, et « Chambre · 0/3 socles » en rouge tombait
 *     sur quelqu'un qui regardait son mur. Même règle que « Mes plans » et
 *     que le plan (`estEquipe`) : au premier appareil, elle parle ;
 *   — « Touchez un appareil… » s'écrivait SUR la longueur du mur.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
jest.mock('react-native-room-scan', () => ({
  RoomScan: {
    isSupported: jest.fn(async () => true),
    viewModel: jest.fn(async () => false),
    takePhoto: jest.fn(async () => null),
  },
  scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  RoomScanView: 'RoomScanView',
}));

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Text as SvgText } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { WallElevation } from '../src/components/WallElevation';
import { PREFIXE } from '../src/geometry/origineDesLampes';
import { useScanStore } from '../src/store/scanStore';

import type { Fixture } from '../src/geometry/electrical';
import type { WallSeg } from '../src/geometry/floorplan';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id,
  type: 'wall',
  a: { x: ax, z: az },
  b: { x: bx, z: bz },
  height: 2.5,
  yCenter: 1.25,
  roomId: 'r1',
});
const W = [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('o', 0, 4, 0, 0)];
const appareil = (id: string, kind: string, height: number): Fixture =>
  ({ id, kind, wallId: 's', along: 2, height, side: 1 }) as unknown as Fixture;

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

/** Le mur nord, toujours vide : ce qui est posé l'est sur le mur d'en face. */
function montrer(plan: { nom?: string; fixtures?: Fixture[]; ceiling?: unknown[]; large?: number } = {}, zone = { width: 390, height: 380 }) {
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({
      walls: W.map((w) => ({ ...w, a: { ...w.a, x: Math.min(w.a.x, plan.large ?? 5) }, b: { ...w.b, x: Math.min(w.b.x, plan.large ?? 5) } })),
      openings: [],
      objects: [],
      rooms: [{ id: 'r1', name: plan.nom ?? 'Chambre', floor: null }] as never,
      fixtures: plan.fixtures ?? [],
      ceiling: (plan.ceiling ?? []) as never,
      photos: [],
    });
    arbre = TestRenderer.create(
      <WallElevation wallId="n" selectedId={null} onSelect={() => {}} onClose={() => {}} />,
    );
  });
  act(() => {
    arbre!.root
      .findAllByType(View)
      .find((n) => typeof n.props.onLayout === 'function')!
      .props.onLayout({ nativeEvent: { layout: zone } });
  });
  return arbre!;
}

const mots = (t: TestRenderer.ReactTestRenderer) =>
  t.root
    .findAllByType(Text)
    .map((n) => [n.props.children].flat(9).join(''))
    .join('|');

describe('la norme attend le premier appareil', () => {
  it('rien de posé : ni compte de socles, ni règle à ouvrir', () => {
    const t = montrer();
    expect(mots(t)).not.toMatch(/socle/);
    expect(t.root.findAllByProps({ accessibilityLabel: 'Voir la règle' })).toHaveLength(0);
  });

  it('ni « Pièce à nommer » pour une pièce sans nom', () => {
    expect(mots(montrer({ nom: 'Pièce 1' }))).not.toMatch(/Pièce à nommer/);
  });

  it('ni quand une idée d’éclairage a seulement mis de belles lampes', () => {
    const vu = mots(
      montrer({
        fixtures: [appareil(`${PREFIXE}i1`, 'interrupteur', 1.1)],
        ceiling: [{ id: `${PREFIXE}l1`, kind: 'dcl', x: 2, z: 2 }],
      }),
    );
    expect(vu).not.toMatch(/socle|à revoir/);
  });

  it('un seul appareil, même sur un autre mur : elle compte', () => {
    expect(mots(montrer({ fixtures: [appareil('f1', 'prise', 0.25)] }))).toMatch(/Chambre · 1\/3 socles/);
  });

  it('un point au plafond posé à la main compte aussi', () => {
    expect(mots(montrer({ ceiling: [{ id: 'c1', kind: 'dcl', x: 2, z: 2 }] }))).toMatch(/Chambre · 0\/3 socles/);
  });
});

describe('le mot du mur vide', () => {
  const lire = (t: TestRenderer.ReactTestRenderer) => {
    const dessin = (quoi: RegExp) =>
      t.root.findAllByType(SvgText).find((n) => quoi.test([n.props.children].flat(9).join('')))!.props.y as number;
    const mot = t.root.findAllByType(Text).find((n) => /Touchez un appareil/.test(String(n.props.children)));
    if (!mot) return { dessin, haut: null };
    let cadre = mot.parent!;
    while (StyleSheet.flatten(cadre.props.style)?.position !== 'absolute') cadre = cadre.parent!;
    return { dessin, haut: StyleSheet.flatten(cadre.props.style).top as number };
  };

  it.each([
    ['un iPhone', { width: 390, height: 380 }],
    ['un petit iPhone', { width: 350, height: 325 }],
    // L'iPhone SE : le mur n'a plus que 71 points par mètre.
    ['un iPhone SE', { width: 350, height: 254 }],
  ])('sur %s : sous la longueur du mur, sans toucher les hauteurs des deux côtés', (_, zone) => {
    // Un mur de 3 m : le mot en dépasse, à gauche comme à droite.
    const { dessin, haut } = lire(montrer({ large: 3 }, zone));
    // Les textes du dessin se posent sur leur ligne de base.
    expect(haut!).toBeGreaterThan(dessin(/^3,00 m$/) + 6);
    expect(haut!).toBeGreaterThan(dessin(/210$/) + 2);
    expect(haut! + 28).toBeLessThan(dessin(/135$/) - 8);
    // Écrit debout, « H 2,50 m » monte d'une vingtaine de points.
    expect(haut! + 28).toBeLessThan(dessin(/^H 2,50 m$/) - 22);
  });

  it('un dessin trop petit reste nu : le mot le cacherait en entier', () => {
    expect(lire(montrer({}, { width: 350, height: 128 })).haut).toBeNull();
  });
});
