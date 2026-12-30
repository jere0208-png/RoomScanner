/**
 * L'EN-TÊTE D'UNE FENÊTRE NE PASSE JAMAIS SOUS SA CROIX.
 *
 * Refus du superviseur design : la croix est fixe, et le titre défilait avec
 * la liste — « … ou à imprimer » passait dessous. Une ligne d'explication sur
 * deux y arrivait même sans défiler. Et sept fenêtres écrivaient leur titre de
 * sept façons (17, 18, 20 ou 24 points ; gras 600, 700 ou 800).
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import fs from 'fs';
import path from 'path';
import { ScrollView, StyleSheet, Text } from 'react-native';
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer';
import { ActionSheet, PromptSheet } from '../src/components/Sheet';
import { ROND } from '../src/components/BoutonRond';
import { MARGE_CROIX, titreDeFenetre } from '../src/components/EnTeteFenetre';
import { CoupeSheet } from '../src/components/MurNeufSheet';
import { ChoixOuverture } from '../src/components/ChoixOuverture';
import { useScanStore } from '../src/store/scanStore';
import { roomParts } from '../src/geometry/floorplan';
import { dark as DARK, light as LIGHT } from '../src/theme';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const rien = () => {};
const poser = (n: React.ReactElement) => {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(n);
  });
  return t;
};
const texte = (t: TestRenderer.ReactTestRenderer, mot: string) =>
  t.root.findAllByType(Text).filter((n) => n.props.children === mot)[0];
/** Le nœud, et tout ce qui le contient. */
const lignee = (n: ReactTestInstance | null): ReactTestInstance[] => (n ? [n, ...lignee(n.parent)] : []);
const defile = (n: ReactTestInstance) => lignee(n).some((p) => p.type === ScrollView);
/** Ce que l'en-tête garde libre à droite, de lui-même ou par ce qui le porte. */
const aDroite = (n: ReactTestInstance) =>
  lignee(n).filter((p) => p === n || typeof p.type === 'string').reduce((s, p) => s + (Number(StyleSheet.flatten(p.props.style)?.paddingRight) || 0), 0);

const piece = () => {
  act(() => useScanStore.getState().ouvrirExemple());
  const { walls, rooms } = useScanStore.getState();
  return { walls, part: roomParts(walls, rooms).find((p) => p.surface)! };
};

describe('le titre reste en haut, à côté de la croix', () => {
  const LONG = 'Une phrase qui irait jusqu’au bout de la fenêtre, sous la croix, et qui en prendrait trois en gros caractères.';
  it.each([
    ['des choix', () => <ActionSheet data={{ title: 'Titre', subtitle: 'Une ligne.', actions: [] }} onClose={rien} />, ['Titre', 'Une ligne.']],
    ['une saisie', () => <PromptSheet data={{ title: 'Titre', subtitle: 'Une ligne.', value: '', onSubmit: rien }} onClose={rien} />, ['Titre', 'Une ligne.']],
    ['percer un mur', () => <ChoixOuverture visible onClose={rien} onChoisir={rien} />, ['Ajouter sur ce mur', 'Posé au milieu, puis réglé à vos mesures.']],
    ['couper une pièce', () => <CoupeSheet {...piece()} onClose={rien} onCouper={rien} />, ['Couper la pièce']],
  ])('%s', (_nom, fenetre, mots) => {
    const t = poser(fenetre());
    for (const mot of mots) {
      const n = texte(t, mot);
      expect([mot, defile(n)]).toEqual([mot, false]);
      // Le rond de la croix, et dix points d'air au moins.
      expect(aDroite(n)).toBeGreaterThanOrEqual(ROND + 10);
    }
    act(() => t.unmount());
  });

  it('un long message, lui, défile : il ne pousse jamais les boutons hors de la fenêtre', () => {
    const t = poser(<ActionSheet data={{ title: 'Titre', subtitle: LONG, actions: [] }} onClose={rien} />);
    expect(defile(texte(t, 'Titre'))).toBe(false);
    expect(defile(texte(t, LONG))).toBe(true);
    act(() => t.unmount());
  });
});

describe('un seul titre de fenêtre', () => {
  const SRC = path.join(__dirname, '../src');
  /** Les fenêtres dont le titre est celui de tous. */
  const FENETRES = [
    'components/Sheet.tsx',
    'components/CalquesSheet.tsx',
    'components/MurNeufSheet.tsx',
    'components/DiagnosticSheet.tsx',
    'components/DecorSheet.tsx',
    'components/ChoixOuverture.tsx',
    'screens/result/FichePieceSheet.tsx',
    'screens/result/ExistantSheet.tsx',
    'screens/result/styles.ts',
  ];
  it.each(FENETRES)('%s se sert du titre commun, sans le recopier', (f) => {
    const code = fs.readFileSync(path.join(SRC, f), 'utf8');
    expect(code).toMatch(/titreDeFenetre\(|<EnTeteFenetre/);
    // Un titre réécrit à la main. (`title`, dans `styles.ts`, est celui de la page.)
    const noms = f.endsWith('styles.ts') ? 'modalTitle' : 'titre|title';
    expect(code.match(new RegExp(`^\\s*(${noms}): \\{[^}]*fontSize[^}]*\\}`, 'gm')) ?? []).toEqual([]);
  });

  it('il s’arrête avant la croix, en clair comme en sombre', () => {
    for (const c of [LIGHT, DARK]) expect(titreDeFenetre(c)).toMatchObject({ color: c.ink, paddingRight: MARGE_CROIX });
  });
});
