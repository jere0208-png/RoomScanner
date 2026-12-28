/**
 * LA BULLE DU BILAN DÉSIGNE CE DONT ELLE PARLE.
 *
 * Tournée des testeurs : « Levez le téléphone vers le plafond… », et la
 * flèche pointait « Couleur des murs ». Le conseil suit les POINTS perdus
 * (le plafond en vaut six), la flèche suivait la PROPORTION (zéro sur deux
 * pour la couleur des murs, à égalité avec zéro sur six, et rangée avant).
 * Deux calculs pour une seule question ; le bilan rend maintenant la clé du
 * critère qu'il conseille, et la carte la lit.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { bilanDuReleve, type BilanDuReleve } from '../src/geometry/bilan';
import { BilanDuReleveCarte } from '../src/components/BilanDuReleve';
import type { WallSeg } from '../src/geometry/floorplan';

const mur = (id: string, ax: number, az: number, bx: number, bz: number, extra: Partial<WallSeg>): WallSeg => ({
  id,
  type: 'wall',
  a: { x: ax, z: az },
  b: { x: bx, z: bz },
  height: 2.5,
  yCenter: 1.25,
  roomId: 'r1',
  ...extra,
});
const piece = (extra: Partial<WallSeg>) => [
  mur('n', 0, 0, 4, 0, extra),
  mur('e', 4, 0, 4, 3, extra),
  mur('s', 4, 3, 0, 3, extra),
  mur('o', 0, 3, 0, 0, extra),
];
const releve = (walls: WallSeg[], plafond = false) =>
  bilanDuReleve({
    rooms: [{ id: 'r1', releve: plafond ? { plafond: { hauteur: 2.5 } } : null }],
    walls,
    openings: [],
    objects: [],
  })!;

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

/** Le nom de la jauge sous laquelle tombe la flèche ; `null` sans flèche. */
function designe(bilan: BilanDuReleve): string | null {
  let t!: renderer.ReactTestRenderer;
  act(() => {
    t = renderer.create(
      <BilanDuReleveCarte bilan={bilan} onFermer={() => {}} onVoir3D={() => {}} onRealiteAugmentee={() => {}} />,
    );
  });
  // La flèche est le seul carré posé en pourcentage et tourné d'un huitième de tour.
  const fleches = t.root.findAllByType('View' as never).filter((n) => {
    const s = (StyleSheet.flatten(n.props.style) ?? {}) as { left?: unknown; transform?: { rotate?: string }[] };
    return typeof s.left === 'string' && Array.isArray(s.transform) && s.transform.some((x) => x.rotate === '45deg');
  });
  const left = fleches.length
    ? parseFloat((StyleSheet.flatten(fleches[0].props.style) as { left: string }).left)
    : null;
  act(() => t.unmount());
  if (left === null) return null;
  return bilan.criteres[Math.floor((left / 100) * bilan.criteres.length)].libelle;
}

describe('la flèche suit le conseil', () => {
  it('plafond et couleurs manquants : on parle du plafond, on montre le plafond', () => {
    const b = releve(piece({ confidence: 'high' }));
    expect(b.conseil).toMatch(/plafond/);
    expect(b.cleDuConseil).toBe('plafond');
    expect(designe(b)).toBe('Plafond mesuré');
  });

  it('murs mal vus, sans couleur : on montre « Murs bien vus », pas leur couleur', () => {
    const b = releve(piece({ confidence: 'medium' }));
    expect(b.conseil).toMatch(/passage lent/);
    expect(b.cleDuConseil).toBe('precision');
    expect(designe(b)).toBe('Murs bien vus');
  });
});

describe('ce qui ne change pas', () => {
  it('les couleurs seules ne valent pas un conseil : ni bulle, ni clé, ni flèche', () => {
    const b = releve(piece({ confidence: 'high' }), true);
    expect(b.conseil).toBeNull();
    expect(b.cleDuConseil).toBeNull();
    expect(designe(b)).toBeNull();
  });

  it('un bilan sans clé (écrit à la main) garde la flèche sur la plus petite proportion', () => {
    const ancien = releve(piece({ confidence: 'high' }));
    delete ancien.cleDuConseil;
    expect(ancien.conseil).toMatch(/plafond/);
    expect(designe(ancien)).toBe('Couleur des murs');
  });
});
