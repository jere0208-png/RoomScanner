/**
 * L'ENCART DES GAMMES SE LIT, DANS TOUTES LES TEINTES.
 *
 * Constat de la revue : la phrase bleue qui ouvre la page des gammes passait
 * sous les 4,5:1 du texte courant en sombre (3,74 en bleu), et sa seconde
 * ligne, fanée à 85 %, y passait aussi en clair (3,67). Le bleu du clair est
 * un choix du patron : il reste, sans le voile. En sombre, l'encart garde son
 * fond et prend l'encre.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer';
import { GammeScreen } from '../src/screens/GammeScreen';
import { useScanStore } from '../src/store/scanStore';
import { ACCENTS } from '../src/ui/accents';

const rvb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const clarte = (c: number[]) => {
  const [r, v, b] = c.map((x) => x / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
};
/** Le contraste VU : une encre fanée se mélange à son fond avant de se lire. */
const contraste = (encre: string, fond: string, opacite = 1) => {
  const [e, f] = [rvb(encre), rvb(fond)];
  const [x, y] = [clarte(e.map((v, i) => v * opacite + f[i] * (1 - opacite))), clarte(f)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
type Style = { color?: string; backgroundColor?: string; opacity?: number };
const styleDe = (n: ReactTestInstance) => (StyleSheet.flatten(n.props.style) ?? {}) as Style;

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  act(() => useScanStore.setState({ themePref: 'system', accentPref: 'bleu' }));
});

it('l’instrument sait voir la faute : le bleu fané du clair passait dessous', () => {
  expect(contraste('#1F5BFF', '#EBF0FF')).toBeGreaterThan(4.5);
  expect(contraste('#1F5BFF', '#EBF0FF', 0.85)).toBeLessThan(4);
});

describe.each(['light', 'dark'] as const)('l’encart, thème %s', (theme) => {
  it.each(ACCENTS.map((a) => a.cle))('ses deux phrases tiennent 4,5:1 (%s)', (cle) => {
    act(() => useScanStore.setState({ themePref: theme, accentPref: cle }));
    act(() => {
      arbre = TestRenderer.create(<GammeScreen />);
    });
    for (const debut of [/^(Votre relevé compte|Aucun appareil)/, /^Le reste — gaines/]) {
      const mot = arbre!.root.findAllByType(Text).find((n) => debut.test(String(n.props.children)))!;
      let boite: ReactTestInstance | null = mot.parent;
      while (boite && !styleDe(boite).backgroundColor) boite = boite.parent;
      const { color, opacity } = styleDe(mot);
      const jeu = ACCENTS.find((a) => a.cle === cle)![theme === 'dark' ? 'sombre' : 'clair'];
      expect(styleDe(boite!).backgroundColor).toBe(jeu.blueSoft);
      expect(contraste(color!, jeu.blueSoft, opacity)).toBeGreaterThanOrEqual(4.5);
      // Le bleu de l'information reste la couleur du clair : choix du patron.
      if (theme === 'light') expect(color).toBe(jeu.blue);
    }
  });
});
