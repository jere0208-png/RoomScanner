/**
 * LES CHOIX D'UNE FICHE SE VOIENT — refusé par le superviseur design
 * (2/01/2027) : en sombre, les choix de la crédence et de la tête de lit avaient
 * la couleur exacte de leur fiche ; le choix pris pouvait rester hors de vue au
 * bout de sa rangée ; et « Tête de lit » s'écrivait deux fois l'un sous l'autre.
 */
import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { Presse } from '../src/components/Presse';
import { ReglagesMeuble } from '../src/components/ReglagesMeuble';
import { Text } from '../src/components/Texte';
import type { Reglage } from '../src/geometry/reglagesDuMeuble';
import { getStyles } from '../src/screens/result/styles';
import { useScanStore } from '../src/store/scanStore';
import { dark, light } from '../src/theme';

let t: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => t.unmount()));

const TETES: Reglage[] = [
  { sorte: 'choix', cle: 'Tete', nom: 'Tête de lit', valeur: 'laine', choix: ['origine', 'capitonnee', 'cannee', 'laine', 'lin'].map((v) => ({ valeur: v, nom: v })) },
  { sorte: 'nombre', cle: 'H', nom: 'Hauteur', valeur: 100, pas: 10, min: 60, max: 160, unite: 'cm' } as Reglage,
];
const monter = (reglages: Reglage[] = TETES, plus: object = {}) => {
  act(() => {
    t = TestRenderer.create(<ReglagesMeuble {...({ meuble: {}, quoi: 'Tête de lit', marge: 0, reglages, onRegler: () => {}, ...plus } as never as React.ComponentProps<typeof ReglagesMeuble>)} />);
  });
};
const lum = (hex: string) => {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] + 0.05;
};
const ratio = (a: string, b: string) => Math.max(lum(a), lum(b)) / Math.min(lum(a), lum(b));
const fond = (n: TestRenderer.ReactTestInstance) => (StyleSheet.flatten(n.props.style) as { backgroundColor: string }).backgroundColor;

it.each([['sombre', dark], ['clair', light]] as const)('en %s, chaque choix se détache de la fiche sur le plan et de la feuille « Décorer »', (_, c) => {
  act(() => useScanStore.setState({ themePref: c === dark ? 'dark' : 'light', accentPref: 'bleu' } as never));
  monter();
  const fiche = (getStyles(c) as unknown as { bandeau: { backgroundColor: string } }).bandeau.backgroundColor;
  const boutons = t.root.findAllByType(Presse);
  expect(boutons).toHaveLength(7);
  for (const b of boutons) for (const dessous of [fiche, c.surface]) expect(ratio(fond(b), dessous)).toBeGreaterThan(1.12);
});

describe('le choix pris vient en vue', () => {
  const rangee = () => t.root.findByType(ScrollView);
  /** La rangée fait 260 points ; chaque choix 100, tous les 107. */
  const mesurer = (jusqua = 5) => {
    const aller = jest.fn();
    (rangee().instance as { scrollTo: unknown }).scrollTo = aller;
    act(() => {
      rangee().props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 260, height: 38 } } });
      t.root.findAllByType(Presse).slice(0, jusqua).forEach((b, i) => b.props.onLayout?.({ nativeEvent: { layout: { x: i * 107, y: 0, width: 100, height: 38 } } }));
    });
    return aller;
  };
  it('au bout de la rangée, elle y va seule', () => {
    monter();
    const aller = mesurer();
    expect(aller).toHaveBeenCalledTimes(1);
    const { x } = aller.mock.calls[0][0];
    expect(3 * 107).toBeGreaterThanOrEqual(x);
    expect(3 * 107 + 100).toBeLessThanOrEqual(x + 260);
  });
  it('déjà en vue, rien ne bouge', () => {
    monter([{ ...TETES[0], valeur: 'capitonnee' } as Reglage]);
    expect(mesurer()).not.toHaveBeenCalled();
  });
});

it('le titre de la fiche ne se répète pas sous lui, et VoiceOver garde le nom entier', () => {
  monter(TETES, { dejaDit: 'Tete' });
  expect(t.root.findAllByType(Text).map((n) => n.props.children)).not.toContain('Tête de lit');
  expect(t.root.findAllByType(Presse)[1].props.accessibilityLabel).toBe('Tête de lit : Tête de lit, capitonnee');
});
