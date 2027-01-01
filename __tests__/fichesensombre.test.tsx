/**
 * LES FICHES EN SOMBRE — deux écarts vus sur la planche du 01/01/2027.
 *
 * Les cases L, P, H avaient la couleur exacte de leur fiche : on ne voyait
 * plus qu'elles se touchent. Et les silhouettes prenaient le bleu des
 * boutons pleins (3,2:1 sur leur rond) dans « Mesures », le bleu des mots
 * (6,9:1) dans la fiche principale : deux bleus pour la même famille.
 */
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Path } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { ObjectBar } from '../src/components/ObjectBar';
import { Presse } from '../src/components/Presse';
import { RoomBar } from '../src/components/RoomBar';
import { SelectionMeublesBar } from '../src/components/SelectionMeublesBar';
import { ActionSheet } from '../src/components/Sheet';
import { StripBar } from '../src/components/StripBar';
import { TraceMursBar } from '../src/components/TraceMursBar';
import { getStyles } from '../src/screens/result/styles';
import { useScanStore } from '../src/store/scanStore';
import { dark, light, type Palette } from '../src/theme';
import { ACCENTS, paletteTeintee } from '../src/ui/accents';
import { SOLAIRES } from '../src/ui/solaires';

let t: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => t.unmount()));

const lum = (hex: string) => {
  const v = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] + 0.05;
};
const ratio = (a: string, b: string) => Math.max(lum(a), lum(b)) / Math.min(lum(a), lum(b));
const fond = (n: TestRenderer.ReactTestInstance) =>
  (StyleSheet.flatten(n.props.style) as { backgroundColor?: string } | undefined)?.backgroundColor;

const rien = () => {};
const meuble = {
  id: 'o', category: 'storage', width: 1, depth: 0.6, height: 2,
  transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1],
};
const tout = { onPrompt: rien, onResize: rien, onHeight: rien, onNudge: rien, onPlacer: rien, onRemplacer: rien, onRecoller: rien, onVerrou: rien, onTeinte: rien };
const FICHES: [string, (styles: Record<string, object>, palette: Palette) => React.ReactElement][] = [
  ['les mesures d’un meuble', (styles, palette) => <ObjectBar {...({ object: meuble, styles, palette, ...tout } as never as React.ComponentProps<typeof ObjectBar>)} />],
  ['plusieurs meubles', (styles, palette) => (
    <SelectionMeublesBar {...({ ids: ['a', 'b', 'c'], styles, palette, onNudge: rien, onAligner: rien, onRepartir: rien, onMenu: rien, onRetirer: rien, onTerminer: rien } as never as React.ComponentProps<typeof SelectionMeublesBar>)} />
  )],
  ['un tracé de murs', (styles, palette) => (
    <TraceMursBar {...({ coins: 4, styles, palette, onCote: rien, onFermer: rien, onAimant: rien, onEpaisseur: rien, epaisseur: 0.1, aimant: true } as never as React.ComponentProps<typeof TraceMursBar>)} />
  )],
  ['un mur', (styles) => (
    <StripBar styles={styles} strong="4,00 m" note="mur" actions={[
      { label: 'Type', icone: SOLAIRES.murs, sansMot: true, onPress: rien },
      { label: 'Retirer', icone: SOLAIRES.supprimer, sansMot: true, danger: true, onPress: rien },
    ]} />
  )],
  ['une pièce', (styles) => (
    <RoomBar {...({ room: { id: 'p', name: 'Salon' }, surface: null, extent: { width: 4, depth: 3 }, hauteur: 2.5, styles, onName: rien, onHeight: rien, onCotes: rien, onRetirer: rien } as never as React.ComponentProps<typeof RoomBar>)} />
  )],
];

const monter = (faire: (styles: Record<string, object>, palette: Palette) => React.ReactElement, cle: string, sombre = true) => {
  const c = paletteTeintee(sombre ? dark : light, cle, sombre ? 'sombre' : 'clair');
  act(() => {
    useScanStore.setState({ themePref: sombre ? 'dark' : 'light', accentPref: cle } as never);
    t = TestRenderer.create(faire(getStyles(c) as unknown as Record<string, object>, c));
  });
  return c;
};

describe.each(ACCENTS.map((a) => a.cle))('à la teinte %s', (cle) => {
  it.each(FICHES)('%s : chaque silhouette tient 3:1 sur son rond, et n’a qu’un bleu', (_nom, faire) => {
    const c = monter(faire, cle);
    const ronds = t.root.findAllByType(Presse).filter((n) => fond(n) === c.blueSoft && n.findAllByType(Path).length > 0);
    expect(ronds.length).toBeGreaterThan(1);
    for (const r of ronds) {
      for (const p of r.findAllByType(Path)) {
        const encre = String(p.props.fill);
        expect([r.props.accessibilityLabel, encre !== c.blue && encre !== c.danger]).toEqual([r.props.accessibilityLabel, true]);
        expect(ratio(encre, c.blueSoft)).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

it('le menu : ses silhouettes ont le même bleu et le même rouge que les fiches', () => {
  const c = monter(() => (
    <ActionSheet data={{ title: 'Options', actions: [{ label: 'Scanner', icon: 'scanner', onPress: rien }, { label: 'Retirer', icon: 'supprimer', danger: true, onPress: rien }] }} onClose={rien} />
  ), 'bleu');
  const encre = (d: string) => t.root.findAllByType(Path).find((p) => p.props.d === d)!.props.fill;
  expect(encre(SOLAIRES.scanner)).toBe(c.bleuTexte);
  expect(encre(SOLAIRES.supprimer)).toBe(c.dangerTexte);
});

it.each([['en clair', false], ['en sombre', true]] as [string, boolean][])('les cases L, P, H et « Du sol » se détachent de la fiche, %s', (_nom, sombre) => {
  const c = monter(FICHES[0][1], 'bleu', sombre);
  const fiche = (getStyles(c) as unknown as { bandeau: { backgroundColor: string } }).bandeau.backgroundColor;
  const cases = t.root.findAllByType(Presse).filter((n) => /^(Largeur|Profondeur|Hauteur)/.test(String(n.props.accessibilityLabel)));
  expect(cases).toHaveLength(4);
  for (const n of cases) {
    expect(ratio(String(fond(n)), fiche)).toBeGreaterThan(1.12);
    // Et ce qui s'y lit reste lisible.
    expect(ratio(c.inkFaint, String(fond(n)))).toBeGreaterThanOrEqual(4.5);
  }
});

it('le chevron « › » d’une fiche a le bleu de ses voisins', () => {
  const c = monter((styles) => (
    <StripBar styles={styles} strong="porte" note="" actions={['Sens', 'Largeur', 'Hauteur', 'Modèle', 'Couleur', 'Volet'].map((label) => ({ label, icone: SOLAIRES.murs, sansMot: true, onPress: rien }))} />
  ), 'bleu');
  const defile = t.root.findByType(ScrollView);
  act(() => {
    defile.props.onLayout({ nativeEvent: { layout: { width: 200, height: 60 } } });
    defile.findAllByType(View).filter((n) => typeof n.props.onLayout === 'function')
      .forEach((n) => n.props.onLayout({ nativeEvent: { layout: { x: 0, width: 52 } } }));
  });
  const fleche = t.root.findAllByType(Presse).find((n) => n.props.accessibilityLabel === 'Voir les autres gestes')!;
  expect(fleche.findByType(Path).props.stroke).toBe(c.bleuTexte);
});
