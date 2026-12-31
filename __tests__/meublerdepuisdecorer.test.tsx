/**
 * « DÉCORER », UNE PIÈCE SANS MEUBLE — « Fermez, puis touchez « Meubler » »
 * expliquait un chemin au lieu d'y mener, et de l'accueil le bouton n'était pas
 * sous les yeux. La phrase porte le bouton ; il ouvre le catalogue sur CETTE
 * pièce, et le meuble s'y pose.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { DecorSheet } from '../src/components/DecorSheet';
import { ActionSheet } from '../src/components/Sheet';
import { appartementExemple } from '../src/data/exemple';
import { catalogItem } from '../src/geometry/catalogue';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let t: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => t.unmount()));

const st = () => useScanStore.getState();
const decor = () => t.root.findByType(DecorSheet);
const catalogue = () => t.root.findByType(FurnitureSheet).props;
/** Avec un étage, une pièce se dit « Bureau · 1er étage ». */
const dansDecorer = (nom: string) =>
  act(() => decor().findAll((n) => String(n.props.accessibilityLabel ?? n.props.label).split(' · ')[0] === nom && typeof n.props.onPress === 'function')[0].props.onPress());

/** « Décorer » de l'accueil, puis l'onglet Meubles du Bureau, vidé de ses meubles. */
const surLeBureau = (plus: (ex: ReturnType<typeof appartementExemple>) => object = () => ({})) => {
  const ex = appartementExemple();
  const bureau = ex.rooms.find((r) => r.name === 'Bureau')!.id;
  act(() => {
    useUsage.setState({ modeElec: false });
    st().reset();
    useScanStore.setState({
      screen: 'result', scanName: 'T2', ...ex, objects: ex.objects.filter((o) => o.roomId !== bureau), photos: [],
      gesteDOuverture: 'decorer', ...plus(ex),
    } as never);
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => jest.advanceTimersByTime(1000));
  expect(decor().props.visible).toBe(true);
  dansDecorer('Bureau');
  dansDecorer('Meubles');
  return bureau;
};

it('la phrase ne dit plus de fermer : elle porte « Meubler »', () => {
  surLeBureau();
  const mots = decor().findAllByType(Text).map((n) => String(n.props.children));
  expect(mots).toContain('Aucun meuble dans cette pièce.');
  expect(mots.join(' ')).not.toMatch(/Fermez/);
});

it('« Meubler » ouvre le catalogue sur cette pièce, et le meuble s’y pose sans question', () => {
  const bureau = surLeBureau();
  const avant = st().objects.length;
  dansDecorer('Meubler');
  // iOS ne présente pas une fenêtre pendant qu'une autre se retire.
  expect(decor().props.visible).toBe(false);
  expect(catalogue().visible).toBe(false);
  act(() => jest.advanceTimersByTime(1000));
  expect(catalogue().visible).toBe(true);
  expect(catalogue().familleConseillee).toBe('Bureau');
  // Même un meuble d'une autre famille : la pièce a été dite.
  act(() => catalogue().onPick(catalogItem('commode')!));
  expect(st().objects).toHaveLength(avant + 1);
  expect(st().objects.at(-1)!.roomId).toBe(bureau);
  expect(t.root.findAllByType(ActionSheet).every((n) => !n.props.data)).toBe(true);
});

it('le catalogue refermé oublie la pièce : le meuble suivant suit la règle commune', () => {
  surLeBureau();
  dansDecorer('Meubler');
  act(() => jest.advanceTimersByTime(1000));
  act(() => catalogue().onClose());
  act(() => catalogue().onPick(catalogItem('lavabo')!));
  const chez = st().rooms.find((r) => r.id === st().objects.at(-1)!.roomId)!;
  expect(chez.name).toBe('Salle d’eau');
});

it('une pièce de l’étage : le plan y va, le catalogue pose au niveau affiché', () => {
  const ex = appartementExemple();
  const haut = <T extends { id: string }>(o: T) => ({ ...o, id: `h-${o.id}`, niveau: 1 });
  const bureau = surLeBureau(() => ({
    walls: [...ex.walls, ...ex.walls.map(haut)],
    rooms: [
      ...ex.rooms.filter((r) => r.name !== 'Bureau'),
      ...ex.rooms.filter((r) => r.name === 'Bureau').map((r) => ({ ...haut(r), wallIds: (r as { wallIds?: string[] }).wallIds?.map((w) => `h-${w}`) })),
    ],
  }));
  dansDecorer('Meubler');
  act(() => jest.advanceTimersByTime(1000));
  expect(st().niveauCourant).toBe(1);
  act(() => catalogue().onPick(catalogItem('commode')!));
  expect(st().objects.at(-1)!.roomId).toBe(`h-${bureau}`);
});
