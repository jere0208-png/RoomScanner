/**
 * LE TABLEAU PARLE COMME LE RESTE DE L'APP.
 *
 * Relevé du juge de la cohérence : le tableau existant était la dernière
 * fenêtre à part (pas de poignée, coins et fond à elle), son rendu fini avait
 * un en-tête à lui dont la flèche de retour se nommait « Fermer », et l'on
 * lisait « 1 organe(s) · 2 module(s) ».
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Modal, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { EnTetePage } from '../src/components/EnTetePage';
import { SheetShell } from '../src/components/Sheet';
import { TableauFiniSheet } from '../src/components/TableauFiniSheet';
import { ExistantSheet } from '../src/screens/result/ExistantSheet';
import type { TableauExistant } from '../src/store/scanStore';

const avec = (n: number): TableauExistant => ({
  rangees: 2,
  parRangee: 13,
  departs: Array.from({ length: n }, (_, i) => ({ id: `d${i}`, organe: 'disjoncteur' as const, calibre: 16, rangee: 0 })),
});

let t: TestRenderer.ReactTestRenderer;
const feuille = (plus: object = {}) => (
  <ExistantSheet
    visible
    existant={avec(1)}
    onClose={() => {}}
    onAjouter={() => 'x'}
    onModifier={() => {}}
    onRetirer={() => {}}
    onDecrire={() => {}}
    {...plus}
  />
);
const monter = (n: React.ReactElement) => act(() => {
  t = TestRenderer.create(n);
});
const texte = () => t.root.findAllByType(Text).map((n) => [n.props.children].flat().join('')).join(' | ');
const bouton = (nom: string) =>
  t.root.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function')[0];

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => t.unmount());
  jest.useRealTimers();
});

describe('le tableau existant', () => {
  it('est une feuille comme les autres, sans fenêtre à lui', () => {
    monter(feuille());
    expect(t.root.findAllByType(SheetShell).filter((f) => f.props.visible)).toHaveLength(1);
    // La sienne, et celle de la coquille pour une alerte, fermée.
    expect(t.root.findAllByType(Modal).filter((m) => m.props.visible)).toHaveLength(1);
  });

  it('compte sans parenthèses', () => {
    monter(feuille());
    expect(texte()).toContain('1 organe · 1 module sur 26');
    act(() => t.update(feuille({ existant: avec(3) })));
    expect(texte()).toContain('3 organes · 3 modules sur 26');
  });

  it('« Vider » se confirme sans parenthèses non plus', () => {
    monter(feuille({ onVider: () => {} }));
    act(() => bouton('Vider le tableau').props.onPress());
    expect(texte()).toContain('Retirer l’organe ?');
    act(() => t.update(feuille({ onVider: () => {}, existant: avec(2) })));
    expect(texte()).toContain('Retirer les 2 organes ?');
  });

  it.each([
    ['Voir le tableau fini', 'onVoirFini'],
    ['Le poser sur le plan', 'onPlacer'],
  ])('« %s » attend que la feuille soit partie : jamais deux fenêtres', (nom, prop) => {
    const suite = jest.fn(() => {
      // iOS refuse une fenêtre pendant qu'une autre se retire.
      expect(t.root.findAllByType(Modal)[0].props.visible).toBe(false);
    });
    function Page() {
      const [v, setV] = React.useState(true);
      return feuille({ visible: v, onClose: () => setV(false), surLePlan: null, [prop]: suite });
    }
    monter(<Page />);
    const b =
      bouton(nom) ??
      t.root.findAll((n) => typeof n.props.onPress === 'function' && n.findAll((x) => x.props.children === nom).length > 0).pop()!;
    act(() => b.props.onPress());
    expect(suite).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(1000));
    expect(suite).toHaveBeenCalledTimes(1);
  });
});

it('le tableau fini a l’en-tête des pages, et « Retour » en est le mot', () => {
  const fermer = jest.fn();
  monter(<TableauFiniSheet visible tableau={avec(1)} projete={false} onClose={fermer} />);
  expect(t.root.findByType(EnTetePage).props.titre).toBe('Le tableau');
  expect(bouton('Fermer')).toBeUndefined();
  act(() => bouton('Retour').props.onPress());
  expect(fermer).toHaveBeenCalled();
});
