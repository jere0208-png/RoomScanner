/**
 * EN GROS CARACTÈRES, RIEN NE SE CASSE NI NE SE COUPE — tour 5, finitions.
 *
 * « Décorer » s'écrivait « Décore / r » et ses onglets perdaient leur nom ; la
 * consigne de « Mesurer » se coupait dès 112 % (« Touchez un prem… ») ; l'aide
 * d'un menu aussi. Et ce qui passait à la ligne perdait son centrage.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

let mockGrossissement = 1;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 375, height: 667, scale: 2, fontScale: mockGrossissement }),
}));

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { DecorSheet } from '../src/components/DecorSheet';
import { ActionSheet } from '../src/components/Sheet';
import { StripBar } from '../src/components/StripBar';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';
import { LibraryScreen } from '../src/screens/LibraryScreen';
import { ProfilScreen } from '../src/screens/ProfilScreen';
import { PaywallScreen } from '../src/screens/PaywallScreen';
import { getStyles } from '../src/screens/result/styles';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';
import { PLAFOND_BARRE, light } from '../src/theme';

let arbre: TestRenderer.ReactTestRenderer | null = null;
const monter = (e: React.ReactElement) => {
  act(() => {
    arbre = TestRenderer.create(e);
  });
  return arbre!;
};
beforeEach(() => {
  jest.useFakeTimers();
  mockGrossissement = 1;
});
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  jest.useRealTimers();
});
const texte = (t: TestRenderer.ReactTestRenderer, mot: string | RegExp) => {
  const n = t.root
    .findAllByType(Text)
    .find((x) => {
      const m = [].concat(x.props.children ?? []).join('');
      return typeof mot === 'string' ? m === mot : mot.test(m);
    });
  expect([String(mot), !!n]).toEqual([String(mot), true]);
  return n!;
};
const plat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;

describe('« Décorer »', () => {
  it('le titre tient sur une ligne ; la barre et les onglets, à hauteur fixe, plafonnent leurs mots', () => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', rooms: [{ id: 'r1', name: 'Séjour', floor: null }] as never });
    const t = monter(<DecorSheet visible onClose={() => {}} pieceInitiale="r1" />);
    expect(texte(t, 'Décorer').props.numberOfLines).toBe(1);
    // « Annuler » est un rond depuis la retouche des croix : plus de mot à plafonner.
    for (const mot of ['Décorer', 'Ambiance', 'Murs', 'Sol', 'Meubles'])
      expect([mot, texte(t, mot).props.maxFontSizeMultiplier]).toEqual([mot, PLAFOND_BARRE]);
  });
});

describe('la consigne d’un bandeau', () => {
  const bandeau = () =>
    monter(
      <StripBar
        styles={getStyles(light) as never}
        strong="Touchez un premier point"
        note="Les bouts s’accrochent aux coins, aux murs et aux meubles"
        actions={[]}
      />,
    );
  it('à taille normale : une ligne, puis deux, comme avant', () => {
    const t = bandeau();
    expect(texte(t, /premier point/).props.numberOfLines).toBe(1);
    expect(texte(t, /Les bouts/).props.numberOfLines).toBe(2);
  });
  // « 2,93 × 2,50 m / cloison en plaque de plâtre · 14 cm … » : trois lignes ne suffisaient pas.
  it('agrandie : toutes les lignes qu’il lui faut', () => {
    mockGrossissement = 1.12;
    const t = bandeau();
    expect(texte(t, /premier point/).props.numberOfLines).toBeUndefined();
    expect(texte(t, /Les bouts/).props.numberOfLines).toBeUndefined();
  });
});

describe('l’aide d’un choix de menu', () => {
  const lignes = () =>
    texte(
      monter(<ActionSheet data={{ title: 'Plan', actions: [{ label: 'Dupliquer', hint: 'Une aide.', onPress: () => {} }] }} onClose={() => {}} />),
      'Une aide.',
    ).props.numberOfLines;
  it('une ligne à taille normale', () => expect(lignes()).toBe(1));
  it('deux quand les caractères sont agrandis', () => {
    mockGrossissement = 1.12;
    expect(lignes()).toBe(2);
  });
});

describe('ce qui passe à la ligne reste centré', () => {
  it('les cotes d’un meuble, sans « m » seul à la ligne', () => {
    const t = monter(<FurnitureSheet visible quete="Lit double" onQuete={() => {}} onClose={() => {}} onPick={() => {}} />);
    const cote = texte(t, /1,46 × 1,99/);
    expect(plat(cote.props.style).textAlign).toBe('center');
    expect(cote.props.children).toMatch(/\u00A0m$/);
  });
  it('« Mes plans » vide : le titre et le bouton', () => {
    useScanStore.setState({ saves: [], folders: [], screen: 'library' });
    const t = monter(<LibraryScreen />);
    expect(plat(texte(t, 'Aucun plan enregistré').props.style).textAlign).toBe('center');
    expect(plat(texte(t, 'Scanner ou dessiner').props.style).textAlign).toBe('center');
  });
  it('le profil : « Créer un compte ou se connecter »', () => {
    useAccountStore.setState({ compte: null, pro: false });
    const t = monter(<ProfilScreen />);
    expect(plat(texte(t, 'Créer un compte ou se connecter').props.style).textAlign).toBe('center');
  });
  it('l’abonnement : « Mensuel » au milieu de sa pastille, plus basse que son contenu à côté', () => {
    const t = (useAccountStore.setState({ paywallVisible: true }), monter(<PaywallScreen />));
    const onglet = t.root.findAll((n) => n.props.accessibilityLabel === 'Facturation mensuelle' && !!n.props.style)[0];
    expect(plat(onglet.props.style).justifyContent).toBe('center');
    expect(plat(onglet.props.style).alignItems).toBe('center');
  });
});
