/**
 * À L'ACCUEIL, LA DATE D'UN PLAN SE LIT.
 *
 * Elle fermait une ligne de cinq informations — « 5 pièces · 16 murs · 48,00 m²
 * · 4 objets · il y a 3 jours » — qui demandait trois cents points pour deux
 * cents : coupée à la fin, donc jamais lue, sur aucun iPhone. Mise en tête de
 * ligne, c'est la surface qui cédait sur un petit écran. Elle a maintenant sa
 * ligne à elle, dans la hauteur de la vignette : la carte ne grandit pas.
 * « Mes plans » garde tous les détails.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { appartementExemple } from '../src/data/exemple';
import { largeurDuTexte } from '../src/export/pdf';
import { HomeScreen } from '../src/screens/HomeScreen';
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
      style: StyleSheet.flatten(n.props.style) ?? {},
    }));
};
/** Sur un iPhone de 375 points : l'écran, moins ses marges, la vignette, les écarts et le chevron. */
const PLACE = 375 - 2 * 20 - 10 - 14 - 78 - 14 - 2 * 12;

it.each([
  [3, 'il y a 3 jours'],
  [40, 'il y a 40 jours'],
  [1, 'hier'],
])('un plan d’il y a %i jours : sa date a sa ligne, et rien ne la coupe', (jours, attendu) => {
  const vus = monter(HomeScreen, [plan('a', jours)]);
  const date = vus.find((t) => t.mot === attendu);
  expect(date).toBeDefined();
  expect(largeurDuTexte(date!.mot, date!.style.fontSize as number)).toBeLessThan(PLACE * 0.95);
});

it('à côté, les pièces et la surface tiennent aussi sur le plus petit écran', () => {
  const vus = monter(HomeScreen, [plan('a', 40)]);
  const resume = vus.find((t) => /^5 pièces · [\d,]+ m²$/.test(t.mot));
  expect(resume).toBeDefined();
  // Même pour une très grande maison relevée à moitié.
  const taille = resume!.style.fontSize as number;
  expect(largeurDuTexte('24 pièces · ≈ 1 234,56 m²', taille)).toBeLessThan(PLACE * 0.95);
});

it('les trois lignes tiennent dans la vignette : la carte ne grandit pas', () => {
  const vus = monter(HomeScreen, [plan('a', 40)]);
  const nom = vus.find((t) => t.mot === 'Plan a')!.style;
  const lignes = vus.filter((t) => /^5 pièces|^il y a 40 jours$/.test(t.mot)).map((t) => t.style);
  expect(lignes).toHaveLength(2);
  const haut = (nom.fontSize as number) * 1.2 + lignes.reduce((h, s) => h + (s.lineHeight as number) + ((s.marginTop as number) ?? 0), 0);
  expect(haut).toBeLessThanOrEqual(62);
});

it('un tracé sans pièce fermée dit au moins ses murs', () => {
  const ex = appartementExemple();
  const vus = monter(HomeScreen, [plan('a', 3, { walls: ex.walls.slice(0, 1), rooms: [], openings: [], objects: [] })]);
  expect(vus.some((t) => t.mot === '1 mur')).toBe(true);
  expect(vus.some((t) => t.mot === 'il y a 3 jours')).toBe(true);
});

it('« Mes plans » garde ses détails', () => {
  const vus = monter(LibraryScreen, [plan('a', 3)]).map((t) => t.mot).join(' | ');
  expect(vus).toMatch(/5 pièces · \d+ murs · [\d,]+ m² · \d+ objets/);
});
