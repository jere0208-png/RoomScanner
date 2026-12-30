/**
 * « MES PLANS », UNE FOIS TOUT SUPPRIMÉ.
 *
 * Relevé du juge de la cohérence : le lien « Corbeille » vivait au pied de la
 * liste. Le dernier plan supprimé, la liste laissait place à l'état vide, et
 * la corbeille n'avait plus de porte : trente jours pour restaurer, et aucun
 * moyen de le faire.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { ActionSheet } from '../src/components/Sheet';
import { LibraryScreen, vueRetenue } from '../src/screens/LibraryScreen';
import { useScanStore, type SavedScan } from '../src/store/scanStore';
import { SNAPSHOT_WALLS } from '../src/export/snapshotFixture';

const plan = (id: string, name: string, plus: Partial<SavedScan> = {}): SavedScan => ({
  id,
  name,
  createdAt: 1000,
  updatedAt: 1000,
  modelPath: '',
  rooms: [{ id: 'r1', name: 'Salon', floor: null }],
  walls: SNAPSHOT_WALLS,
  openings: [],
  objects: [],
  fixtures: [],
  photos: [],
  ceiling: [],
  ...plus,
});

let arbre: TestRenderer.ReactTestRenderer | null = null;
const monter = (saves: SavedScan[]) => {
  useScanStore.setState({ saves, folders: [], screen: 'library' });
  act(() => {
    arbre = TestRenderer.create(<LibraryScreen />);
  });
  return arbre!;
};
const lien = (t: TestRenderer.ReactTestRenderer) =>
  t.root.findAll((n) => n.props.accessibilityLabel === 'Corbeille' && typeof n.props.onPress === 'function');
const menu = (t: TestRenderer.ReactTestRenderer) => t.root.findByType(ActionSheet).props.data;

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  Object.assign(vueRetenue, { quete: '', tri: 'date', inside: null });
  jest.useRealTimers();
});

describe('tous les plans supprimés', () => {
  it('la corbeille reste à portée, et rend le plan', () => {
    const t = monter([plan('a', 'Maison Leroy', { corbeille: Date.now() })]);
    expect(lien(t).length).toBeGreaterThan(0);
    act(() => lien(t)[0].props.onPress());
    const restaurer = menu(t).actions.find((x: { label: string }) => x.label === 'Maison Leroy');
    act(() => restaurer.onPress());
    expect(useScanStore.getState().saves[0].corbeille).toBeFalsy();
  });

  it('rien à la corbeille : pas de lien', () => {
    expect(lien(monter([]))).toHaveLength(0);
  });

  it('avec des plans, un seul lien, au pied de la liste', () => {
    const t = monter([plan('b', 'Studio'), plan('a', 'Maison Leroy', { corbeille: Date.now() })]);
    const distincts = new Set(lien(t).map((n) => n.props.onPress));
    expect(distincts.size).toBe(1);
  });
});
