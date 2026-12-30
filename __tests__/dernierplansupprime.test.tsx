/**
 * LE DERNIER PLAN SUPPRIMÉ NE LAISSE PLUS UNE PAGE BLANCHE — tour 5, finitions.
 *
 * Tant que « Annuler » était proposé, le plan masqué comptait encore comme un
 * plan : ni liste, ni état vide, un « 0 » et rien dessous.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { DELAI_ANNULER } from '../src/components/BandeauAnnuler';
import { ActionSheet } from '../src/components/Sheet';
import { LibraryScreen } from '../src/screens/LibraryScreen';
import { useScanStore, type SavedScan } from '../src/store/scanStore';

const plan = (id: string, name: string, plus: Partial<SavedScan> = {}): SavedScan => ({
  id, name, createdAt: 1000, updatedAt: 1000, modelPath: '', rooms: [], walls: [], openings: [], objects: [], fixtures: [], photos: [], ceiling: [], ...plus,
});
let t: TestRenderer.ReactTestRenderer;
const monter = (saves: SavedScan[], folders: { id: string; name: string }[] = []) => {
  useScanStore.setState({ saves, folders: folders as never, screen: 'library' });
  act(() => {
    t = TestRenderer.create(<LibraryScreen />);
  });
};
const vu = () => t.root.findAllByType(Text).map((n) => [].concat(n.props.children ?? []).join('')).join(' | ');
const cible = (nom: string | RegExp) =>
  t.root.findAll(
    (n) => typeof n.props.onPress === 'function' && (typeof nom === 'string' ? n.props.accessibilityLabel === nom : nom.test(n.props.accessibilityLabel ?? '')),
  )[0];
const supprimer = (nom: string) => {
  act(() => cible(`Options de ${nom}`).props.onPress());
  act(() => t.root.findByType(ActionSheet).props.data.actions.find((a: { label: string }) => a.label === 'Supprimer').onPress());
};
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => t.unmount());
  jest.useRealTimers();
});

describe('le dernier plan part à la corbeille', () => {
  it('l’état vide paraît aussitôt, et « Annuler » ramène le plan', () => {
    monter([plan('a', 'Maison Leroy')]);
    supprimer('Maison Leroy');
    expect(vu()).toContain('Aucun plan enregistré');
    act(() => cible('Annuler la suppression').props.onPress());
    expect(vu()).not.toContain('Aucun plan enregistré');
    expect(cible('Options de Maison Leroy')).toBeDefined();
    act(() => jest.advanceTimersByTime(DELAI_ANNULER * 2));
    expect(useScanStore.getState().saves[0].corbeille).toBeFalsy();
  });
  it('sans « Annuler », il y part bien', () => {
    monter([plan('a', 'Maison Leroy')]);
    supprimer('Maison Leroy');
    act(() => jest.advanceTimersByTime(DELAI_ANNULER * 2));
    expect(useScanStore.getState().saves[0].corbeille).toBeTruthy();
    expect(vu()).toContain('Aucun plan enregistré');
  });
  it('seul dans son dossier, le dossier se dit vide aussitôt', () => {
    monter([plan('a', 'Maison Leroy', { folderId: 'd' } as never), plan('b', 'Studio')], [{ id: 'd', name: 'Chantiers' }]);
    act(() => cible(/Chantiers/).props.onPress());
    supprimer('Maison Leroy');
    expect(vu()).toContain('Ce dossier est vide.');
  });
  it('un autre plan reste : la liste, pas l’état vide', () => {
    monter([plan('a', 'Maison Leroy'), plan('b', 'Studio')]);
    supprimer('Maison Leroy');
    expect(vu()).not.toContain('Aucun plan enregistré');
    expect(cible('Options de Studio')).toBeDefined();
  });
});

describe('la ligne de la corbeille', () => {
  const jeter = (n: number) => monter(Array.from({ length: n }, (_, i) => plan(`${i}`, `Plan ${i}`, { corbeille: Date.now() })));
  it('s’accorde, à l’écran comme à voix haute', () => {
    jeter(1);
    expect(vu()).toContain('Corbeille · 1 plan, restaurable 30 jours');
    expect(cible(/^Corbeille/).props.accessibilityLabel).toBe('Corbeille, 1 plan, restaurable 30 jours');
    act(() => cible(/^Corbeille/).props.onPress());
    expect(vu()).toContain('Efface ce plan pour de bon');
  });
  it('au pluriel aussi', () => {
    jeter(3);
    expect(vu()).toContain('Corbeille · 3 plans, restaurables 30 jours');
    expect(cible(/^Corbeille/).props.accessibilityLabel).toBe('Corbeille, 3 plans, restaurables 30 jours');
  });
});
