/**
 * « DÉPLACER » NOMME LES PIÈCES — entre deux pièces, « vers l'extérieur » et
 * « vers l'intérieur » ne voulaient rien dire : l'extérieur de laquelle ? Le
 * menu dit « Vers Chambre », et le mur va bien de ce côté-là. En façade,
 * « l'extérieur » reste, et c'est le dehors.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { ActionSheet, PromptSheet } from '../src/components/Sheet';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import type { WallSeg } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let t: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => t.unmount()));

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25,
});
const bouton = (nom: string) =>
  t.root.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function').pop()!;
const menu = () => t.root.findAllByType(ActionSheet).map((n) => n.props.data).find((d) => !!d);

/** Deux pièces de part et d'autre du refend x = 4 ; `sens` : le bout par lequel il a été tracé. */
const deuxPieces = (gauche: string, droite: string, sens: 1 | -1 = 1) => ({
  walls: [
    mur('n1', 0, 0, 4, 0), mur('n2', 4, 0, 8, 0), mur('e', 8, 0, 8, 3), mur('s2', 8, 3, 4, 3), mur('s1', 4, 3, 0, 3), mur('o', 0, 3, 0, 0),
    sens === 1 ? mur('refend', 4, 0, 4, 3) : mur('refend', 4, 3, 4, 0),
  ],
  rooms: [
    { id: 'g', name: gauche, floor: null, wallIds: ['n1', 'refend', 's1', 'o'] },
    { id: 'd', name: droite, floor: null, wallIds: ['n2', 'e', 's2', 'refend'] },
  ],
});
const choisir = (plan: { walls: WallSeg[]; rooms: object[] }, id: string) => {
  act(() => {
    useUsage.setState({ modeElec: false });
    st().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T2', openings: [], objects: [], ...plan } as never);
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => jest.advanceTimersByTime(300));
  act(() => bouton('Édition').props.onPress());
  act(() => t.root.findByType(FloorplanEditor).props.onSelectWall(id));
  act(() => bouton('Déplacer').props.onPress());
  return menu().actions.map((a: { label: string }) => a.label) as string[];
};
/** Dix centimètres vers ce côté ; rend le titre de la saisie. */
const pousser = (label: string) => {
  act(() => menu().actions.find((a: { label: string }) => a.label === label).onPress());
  const saisie = t.root.findAllByType(PromptSheet).map((n) => n.props.data).find((d) => !!d);
  act(() => saisie.onSubmit('10'));
  return saisie.title as string;
};
const leMur = (id: string) => st().walls.find((w) => w.id === id)!;

for (const sens of [1, -1] as const) {
  it(`entre deux pièces, leurs noms, et le mur part du bon côté (tracé ${sens === 1 ? 'à l’endroit' : 'à l’envers'})`, () => {
    const vers = choisir(deuxPieces('Salon', 'Cuisine', sens), 'refend');
    expect([...vers].sort()).toEqual(['Vers Cuisine', 'Vers Salon']);
    expect(pousser('Vers Cuisine')).toBe('Déplacer vers Cuisine');
    expect(leMur('refend').a.x).toBeCloseTo(4.1, 6);
    act(() => bouton('Déplacer').props.onPress());
    expect(pousser('Vers Salon')).toBe('Déplacer vers Salon');
    expect(leMur('refend').a.x).toBeCloseTo(4, 6);
  });
}

it('en façade, « l’extérieur » reste, et c’est dehors', () => {
  expect(choisir(deuxPieces('Salon', 'Cuisine'), 'n1')).toEqual(['Vers l’extérieur de la pièce', 'Vers l’intérieur de la pièce']);
  pousser('Vers l’extérieur de la pièce');
  expect(leMur('n1').a.z).toBeCloseTo(-0.1, 6);
});

it('dans une pièce en L, « l’extérieur » du mur rentrant est dehors, pas dans la pièce', () => {
  const L = {
    walls: [
      mur('n', 0, 0, 6, 0), mur('e', 6, 0, 6, 1), mur('rentrant', 6, 1, 1, 1), mur('e2', 1, 1, 1, 6), mur('s', 1, 6, 0, 6), mur('o', 0, 6, 0, 0),
    ],
    rooms: [{ id: 'l', name: 'Salon', floor: null, wallIds: ['n', 'e', 'rentrant', 'e2', 's', 'o'] }],
  };
  choisir(L, 'rentrant');
  pousser('Vers l’extérieur de la pièce');
  expect(leMur('rentrant').a.z).toBeCloseTo(1.1, 6);
});

it('deux pièces du même nom : le côté les départage', () => {
  const vers = choisir(deuxPieces('Chambre', 'Chambre'), 'refend');
  expect([...vers].sort()).toEqual(['Vers Chambre, pièce de droite', 'Vers Chambre, pièce de gauche']);
  pousser('Vers Chambre, pièce de droite');
  expect(leMur('refend').a.x).toBeCloseTo(4.1, 6);
});

it('une pièce sans nom se dit par son côté, l’autre par son nom', () => {
  const vers = choisir(deuxPieces('', 'Cuisine'), 'refend');
  expect([...vers].sort()).toEqual(['Vers Cuisine', 'Vers la pièce de gauche']);
  pousser('Vers la pièce de gauche');
  expect(leMur('refend').a.x).toBeCloseTo(3.9, 6);
});
