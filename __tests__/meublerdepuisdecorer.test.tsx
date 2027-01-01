/**
 * « DÉCORER », UNE PIÈCE SANS MEUBLE — elle mène aux idées, et de là au
 * catalogue (« Choisir un par un »). L'histoire d'avant : « Fermez, puis touchez « Meubler » »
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
import TestRenderer, { act } from 'react-test-renderer';
import { DecorSheet } from '../src/components/DecorSheet';
import { ActionSheet } from '../src/components/Sheet';
import { appartementExemple } from '../src/data/exemple';
import { catalogItem } from '../src/geometry/catalogue';
import { IdeesMeublesSheet } from '../src/components/IdeesMeublesSheet';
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

const idees = () => t.root.findByType(IdeesMeublesSheet);
/** La pièce est vide : la tuile mène aux idées, et le catalogue y est à un appui. */
const unParUn = () => {
  act(() => jest.advanceTimersByTime(1000));
  act(() => idees().findAll((n) => n.props.accessibilityLabel === 'Choisir un par un' && typeof n.props.onPress === 'function')[0].props.onPress());
};

it('une pièce vide : « Meubles » mène aux idées de cette pièce, et la croix ramène à « Décorer »', () => {
  const bureau = surLeBureau();
  expect(decor().props.visible).toBe(false);
  act(() => jest.advanceTimersByTime(1000));
  expect(idees().props.roomId).toBe(bureau);
  const avant = st().objects;
  act(() => idees().props.onClose());
  act(() => jest.advanceTimersByTime(1000));
  expect(decor().props.visible).toBe(true);
  expect(decor().props.pieceInitiale).toBe(bureau);
  expect(st().objects).toBe(avant);
});

it('une idée posée : on revient à « Décorer », et un seul « Annuler » la retire', () => {
  const bureau = surLeBureau();
  // La feuille s'ouvre, puis elle cherche.
  for (let i = 0; i < 6; i++) act(() => jest.advanceTimersByTime(500));
  const avant = st().objects;
  const carte = idees().findAll((n) => n.props.accessibilityState?.selected === false && typeof n.props.onPress === 'function' && /bureau/i.test(n.props.accessibilityLabel))[0];
  act(() => carte.props.onPress());
  act(() => idees().findAll((n) => (n.props.accessibilityLabel ?? n.props.label) === 'Mettre ces meubles' && typeof n.props.onPress === 'function')[0].props.onPress());
  act(() => jest.advanceTimersByTime(1000));
  expect(decor().props.visible).toBe(true);
  expect(st().objects.filter((o) => o.roomId === bureau).length).toBeGreaterThan(1);
  act(() => st().undo());
  expect(st().objects).toEqual(avant);
});

it('« Choisir un par un » ouvre le catalogue sur cette pièce, et le meuble s’y pose sans question', () => {
  const bureau = surLeBureau();
  const avant = st().objects.length;
  unParUn();
  // iOS ne présente pas une fenêtre pendant qu'une autre se retire.
  expect(idees().props.roomId).toBeNull();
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
  unParUn();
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
  unParUn();
  act(() => jest.advanceTimersByTime(1000));
  expect(st().niveauCourant).toBe(1);
  act(() => catalogue().onPick(catalogItem('commode')!));
  expect(st().objects.at(-1)!.roomId).toBe(`h-${bureau}`);
});
