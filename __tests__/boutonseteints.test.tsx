/**
 * UN BOUTON ÉTEINT SE LIT ENCORE, ET UN REPÈRE SE VOIT SUR LA MAQUETTE.
 *
 * Tour 5, finitions. « Envoyer » était blanc sur gris clair (contraste 1,39) ;
 * « En attente d'une mesure » blanc sur blanc ; les boutons des fiches de cotes
 * s'effaçaient par l'opacité (1,8). En sombre, les repères « marcher » et
 * « tourner » de la visite, et les cotes du tableau fini, se perdaient aussi.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Text as SvgText } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { SupportSheet } from '../src/components/SupportSheet';
import { CoupeSheet, MurNeufSheet, OuvertureSheet } from '../src/components/MurNeufSheet';
import { TableauRealiste } from '../src/components/TableauRealiste';
import { LaserSheet } from '../src/screens/result/LaserSheet';
import { posesDeMur } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { dark, light } from '../src/theme';

type Rgb = [number, number, number];
const lire = (c: string): [...Rgb, number] => {
  if (c.startsWith('#')) return [...([1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as Rgb), c.length > 7 ? parseInt(c.slice(7, 9), 16) / 255 : 1];
  const m = c.match(/[\d.]+/g)!.map(Number);
  return [m[0], m[1], m[2], m[3] ?? 1];
};
const poser = (c: string, sur: Rgb, k = 1): Rgb => {
  const [r, g, b, a] = lire(c);
  return [r, g, b].map((v, i) => v * a * k + sur[i] * (1 - a * k)) as Rgb;
};
const lum = (c: Rgb) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: Rgb, b: Rgb) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

const plat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as { backgroundColor?: string; opacity?: number; color?: string };
let t: TestRenderer.ReactTestRenderer;
const monter = (e: React.ReactElement) =>
  act(() => {
    t = TestRenderer.create(e);
  });
afterEach(() => {
  act(() => t.unmount());
  act(() => useScanStore.setState({ themePref: 'system' }));
});
/** Le contraste du mot sur son bouton, opacité comprise, sur la feuille `fond`. */
const contraste = (nom: string, fond: string) => {
  const b = t.root.findAll((n) => n.props.accessibilityLabel === nom && !!n.props.style)[0];
  const st = plat(typeof b.props.style === 'function' ? b.props.style({ pressed: false }) : b.props.style);
  const feuille = poser(fond, [255, 255, 255]);
  const bouton = poser(st.backgroundColor!, feuille, st.opacity);
  return ratio(poser(plat(b.findAllByType(Text)[0].props.style).color!, bouton, st.opacity), bouton);
};
const mur = { id: 'm', type: 'wall', a: { x: 0, z: 0 }, b: { x: 4, z: 0 }, height: 2.5, yCenter: 1.25, thickness: 0.14 } as never;

describe.each([
  ['light', light],
  ['dark', dark],
] as const)('le bouton éteint, en %s', (pref, c) => {
  beforeEach(() => act(() => useScanStore.setState({ themePref: pref })));
  it('« Envoyer », message vide', () => {
    monter(<SupportSheet visible fermer={() => {}} />);
    expect(contraste('Envoyer le message', c.surface)).toBeGreaterThanOrEqual(4.5);
  });
  it('« En attente d’une mesure » du télémètre', () => {
    monter(<LaserSheet visible cible={{ nom: 'ce mur', actuelle: 3 }} onClose={() => {}} onAppliquer={() => {}} />);
    expect(contraste('Appliquer la mesure', c.bg)).toBeGreaterThanOrEqual(4.5);
  });
  it('« Poser le mur », longueur effacée', () => {
    monter(<MurNeufSheet pose={posesDeMur([mur])[0]} walls={[mur]} onClose={() => {}} onPoser={() => {}} />);
    const champ = t.root.findAll((n) => typeof n.props.onChangeText === 'function')[0];
    act(() => champ.props.onChangeText(''));
    expect(contraste('Poser le mur', c.surface)).toBeGreaterThanOrEqual(4.5);
  });
});

it('allumé, « Poser le mur » reste blanc sur bleu', () => {
  act(() => useScanStore.setState({ themePref: 'light' }));
  monter(<MurNeufSheet pose={posesDeMur([mur])[0]} walls={[mur]} onClose={() => {}} onPoser={() => {}} />);
  const b = t.root.findAll((n) => n.props.accessibilityLabel === 'Poser le mur' && !!n.props.style)[0];
  expect(plat(b.props.style).backgroundColor).toBe(light.blue);
  expect(plat(b.findAllByType(Text)[0].props.style).color).toBe('#FFFFFF');
});

it('les trois fiches de cotes partagent le même bouton éteint', () => {
  // `CoupeSheet` et `OuvertureSheet` vivent dans le même fichier : le défaut y était trois fois.
  expect([typeof CoupeSheet, typeof OuvertureSheet]).toEqual(['function', 'function']);
  const code = require('node:fs').readFileSync(require('node:path').join(__dirname, '../src/components/MurNeufSheet.tsx'), 'utf8') as string;
  const boutons = code.match(/!pret && s\.inactif\]/g) ?? [];
  const mots = code.match(/!pret && s\.inactifTexte\]/g) ?? [];
  expect([boutons.length, mots.length]).toEqual([3, 3]);
});

it('en sombre, les cotes du tableau fini se lisent sur le fond de la page', () => {
  act(() => useScanStore.setState({ themePref: 'dark' }));
  monter(<TableauRealiste tableau={{ rangees: 1, parRangee: 13, departs: [] } as never} />);
  const cotes = t.root.findAllByType(SvgText).filter((n) => /^[LH] : \d+ mm$/.test(String(n.props.children)));
  expect(cotes).toHaveLength(2);
  for (const n of cotes) expect(ratio(poser(n.props.fill, [0, 0, 0]), poser(dark.bg, [0, 0, 0]))).toBeGreaterThanOrEqual(4.5);
});
