/**
 * SOUS « DÉCORER », LE PLAN ATTEND LA FERMETURE.
 *
 * Depuis que la feuille garde le plan 2D dessous (choix n° 8), chaque teinte
 * essayée le redessinait, caché. Au banc, trente pièces : 387 ms de calcul par
 * appui, contre 286 quand la maquette, en pause, était dessous. Figé : 268. Il
 * se fige donc à l'ouverture, et se
 * redessine UNE fois à la fermeture, avant que la feuille descende.
 *
 * On compte des rendus, pas des millisecondes : le même chiffre partout.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

// Qui se rend, et combien de fois : comme `maj-plan2d`, à la lecture de la palette.
jest.mock('../src/theme', () => {
  const vrai = jest.requireActual('../src/theme');
  return {
    ...vrai,
    useTheme: () => {
      const g = globalThis as unknown as { __rendusDuPlan?: number };
      const ligne = (new Error().stack ?? '').split('\n')[2] ?? '';
      if (/at FloorplanEditor\b/.test(ligne)) g.__rendusDuPlan = (g.__rendusDuPlan ?? 0) + 1;
      return vrai.useTheme();
    },
  };
});

import React from 'react';
import { View } from 'react-native';
import { Polygon } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { DecorSheet } from '../src/components/DecorSheet';
import { EclairageSheet } from '../src/components/EclairageSheet';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { hexDePeinture } from '../src/ui/peintures';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const g = globalThis as unknown as { __rendusDuPlan?: number };
const st = () => useScanStore.getState();
const passer = (ms: number) => act(() => jest.advanceTimersByTime(ms));
let t: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => t.unmount()));

const appuyer = (nom: string, ou: TestRenderer.ReactTestInstance = t.root) => {
  const b = ou.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function')[0];
  expect([nom, !!b]).toEqual([nom, true]);
  act(() => b.props.onPress());
};
const feuille = () => t.root.findByType(DecorSheet);
/** Ce que fait le geste, en rendus du plan. */
const rendus = (geste: () => void) => {
  g.__rendusDuPlan = 0;
  geste();
  passer(1500);
  return g.__rendusDuPlan;
};
const surLePlan = (teinte: string) =>
  t.root.findByType(FloorplanEditor).findAllByType(Polygon).some((p) => p.props.stroke === hexDePeinture(teinte));
const fermer = () => act(() => feuille().props.onClose());

beforeEach(() => {
  act(() => {
    useUsage.setState({ modeElec: false });
    st().reset();
    st().ouvrirExemple();
  });
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 640 } } });
  });
  passer(1500);
  appuyer('Décorer');
  passer(1500);
  expect(feuille().props.visible).toBe(true);
});

it('trois teintes essayées : aucun rendu du plan ; fermée, un seul, avec la dernière', () => {
  const essais = ['Terracotta', 'Anthracite', 'Vert sauge'].map((nom) => rendus(() => appuyer(`Murs : ${nom}`, feuille())));
  expect(essais).toEqual([0, 0, 0]);
  expect(surLePlan('sauge')).toBe(false);
  // Dès l'image où la feuille commence à descendre : pas après.
  g.__rendusDuPlan = 0;
  fermer();
  expect([g.__rendusDuPlan, surLePlan('sauge')]).toEqual([1, true]);
  passer(1500);
  expect(g.__rendusDuPlan).toBe(1);
});

it('ouverte et refermée sans rien changer : le plan ne se redessine pas', () => {
  expect(rendus(fermer)).toBe(0);
});

it('« Annuler » dans la feuille : rien de la teinte retirée ne reste au plan', () => {
  appuyer('Murs : Terracotta', feuille());
  expect(rendus(() => act(() => st().undo()))).toBe(0);
  fermer();
  expect(surLePlan('terracotta')).toBe(false);
});

it('« Lampes » : le plan se met à jour en quittant « Décorer », et se fige au retour', () => {
  appuyer('Murs : Terracotta', feuille());
  const chambre = st().rooms.find((r) => r.name === 'Chambre')!.id;
  act(() => feuille().props.onEclairer(chambre));
  expect(surLePlan('terracotta')).toBe(true);
  passer(600);
  act(() => t.root.findByType(EclairageSheet).props.onClose());
  passer(600);
  expect(feuille().props.visible).toBe(true);
  expect(rendus(() => appuyer('Murs : Anthracite', feuille()))).toBe(0);
});

it('fermée, le plan suit de nouveau chaque changement', () => {
  appuyer('Murs : Terracotta', feuille());
  fermer();
  passer(1500);
  expect(rendus(() => act(() => st().setPeintureDesPieces([st().rooms[0].id], 'anthracite')))).toBeGreaterThan(0);
  expect(surLePlan('anthracite')).toBe(true);
});
