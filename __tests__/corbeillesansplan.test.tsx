/**
 * « MES PLANS », UNE FOIS TOUT SUPPRIMÉ — et ce qu'on y dit d'une copie.
 *
 * Relevé du juge de la cohérence : le lien « Corbeille » vivait au pied de la
 * liste. Le dernier plan supprimé, la liste laissait place à l'état vide, et
 * la corbeille n'avait plus de porte : trente jours pour restaurer, et aucun
 * moyen de le faire.
 *
 * Et deux messages se croisaient : « Copie créée » en haut, sur la recherche,
 * pendant que « À la corbeille … Annuler » tenait le bas.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Presse } from '../src/components/Presse';
import { ActionSheet } from '../src/components/Sheet';
import { LibraryScreen, vueRetenue } from '../src/screens/LibraryScreen';
import { useScanStore, type SavedScan } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';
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
  t.root.findAll((n) => /^Corbeille, 1 plan,/.test(n.props.accessibilityLabel ?? '') && typeof n.props.onPress === 'function');
const menu = (t: TestRenderer.ReactTestRenderer) => t.root.findByType(ActionSheet).props.data;
const toucher = (t: TestRenderer.ReactTestRenderer, nom: string) => {
  const cible = t.root.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function')[0];
  act(() => cible.props.onPress());
};

beforeEach(() => {
  jest.useFakeTimers();
  useAstuce.setState({ courante: null });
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
    const distincts = lien(t).filter((n) => n.type === Presse);
    expect(distincts).toHaveLength(1);
  });
});

describe('dupliquer depuis « Mes plans »', () => {
  const dupliquer = (t: TestRenderer.ReactTestRenderer) => {
    toucher(t, 'Options de Studio');
    act(() => menu(t).actions.find((x: { label: string }) => x.label === 'Dupliquer').onPress());
  };

  it('la copie paraît dans la liste, sans message sur la recherche', () => {
    const t = monter([plan('b', 'Studio')]);
    dupliquer(t);
    expect(useScanStore.getState().saves).toHaveLength(2);
    expect(useAstuce.getState().courante).toBeNull();
  });

  it('une copie refusée, elle, se dit : rien d’autre ne le montre', () => {
    const vraie = useScanStore.getState().duplicateSave;
    useScanStore.setState({ duplicateSave: () => null });
    const t = monter([plan('b', 'Studio')]);
    dupliquer(t);
    expect(useAstuce.getState().courante?.texte).toMatch(/^Pas de copie/);
    useScanStore.setState({ duplicateSave: vraie });
  });
});
