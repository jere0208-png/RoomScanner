/**
 * « MES PLANS » GARDE SES DÉTAILS — pièces, murs, surface, objets : la carte
 * courte de l'accueil, qui les résumait, a disparu avec la liste.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { appartementExemple } from '../src/data/exemple';
import { LibraryScreen } from '../src/screens/LibraryScreen';
import { useScanStore, type SavedScan } from '../src/store/scanStore';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

const JOUR = 86400000;
const plan = (id: string, jours: number, extra: Partial<SavedScan> = {}) => {
  const ex = appartementExemple();
  const quand = Date.now() - jours * JOUR;
  return {
    id, name: `Plan ${id}`, createdAt: quand, updatedAt: quand,
    walls: ex.walls, openings: ex.openings, objects: ex.objects, rooms: ex.rooms, fixtures: [], ceiling: [],
    ...extra,
  } as unknown as SavedScan;
};
const monter = (Ecran: React.ComponentType, saves: SavedScan[]) => {
  act(() => {
    useScanStore.setState({ screen: 'home', supported: true, saves, brouillon: null, error: null });
    arbre = TestRenderer.create(<Ecran />);
  });
  return arbre!.root
    .findAllByType(Text)
    .map((n) => ({
      mot: ([] as unknown[]).concat(n.props.children).filter((x) => typeof x === 'string' || typeof x === 'number').join(''),
    }));
};
it('« Mes plans » garde ses détails', () => {
  const vus = monter(LibraryScreen, [plan('a', 3)]).map((t) => t.mot).join(' | ');
  expect(vus).toMatch(/5 pièces · \d+ murs · [\d,]+ m² · \d+ objets/);
});
