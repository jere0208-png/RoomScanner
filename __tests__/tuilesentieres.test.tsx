/**
 * LES TUILES DE L'ACCUEIL NE COUPENT PLUS LEURS MOTS.
 *
 * Revue de lisibilité : à hauteur fixe, l'accueil coupait ses sous-titres. Les
 * tuiles ont une hauteur MINIMALE, un nom seul (modèle du patron), et au-delà
 * d'un grossissement du texte de 1,35 elles se déplient en une colonne.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
let mockGrossissement = 1;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockGrossissement }),
}));

import React from 'react';
import { StyleSheet, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { GRAND_TEXTE, HomeScreen, corpsDuTitre, AIR, mesuresDeLAccueil } from '../src/screens/HomeScreen';
import { useScanStore } from '../src/store/scanStore';
import { useAccountStore } from '../src/store/accountStore';
import { useNotifications } from '../src/store/notifications';

beforeEach(() => {
  jest.useFakeTimers();
  mockGrossissement = 1;
  useScanStore.setState({ screen: 'home', supported: true, saves: [], brouillon: null, error: null });
  useAccountStore.setState({ compte: null, pro: false });
  useNotifications.setState({ charge: true, recus: [], lus: [], supprimes: [] });
});
let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  jest.useRealTimers();
});

const monter = () => {
  act(() => {
    arbre = TestRenderer.create(<HomeScreen />);
  });
  return arbre!;
};
const LIBELLES = ['Commencer le scan', 'Dessiner un plan sans scanner', 'Mes plans', 'Décorer'];
const tuile = (t: TestRenderer.ReactTestRenderer, l: string) =>
  t.root.findAll((n) => n.props.accessibilityLabel === l && typeof n.props.onPress === 'function')[0];
const tuileDans = (v: TestRenderer.ReactTestInstance, l: string) =>
  v.findAll((n) => n.props.accessibilityLabel === l && typeof n.props.onPress === 'function')[0];
/** Le cadre coloré de la tuile : la vue qui porte son rayon. */
const cadre = (t: TestRenderer.ReactTestRenderer, l: string) =>
  tuile(t, l)
    .findAllByType(View)
    .map((v) => StyleSheet.flatten(v.props.style) ?? {})
    .find((st) => (st as { borderRadius?: number }).borderRadius === 24) as Record<string, unknown>;

describe('les quatre tuiles', () => {
  it('ont une hauteur minimale, plus une hauteur fixe', () => {
    const t = monter();
    for (const l of LIBELLES) {
      const st = cadre(t, l);
      expect({ l, height: st.height }).toEqual({ l, height: undefined });
      expect(st.minHeight).toBe(mesuresDeLAccueil(844).tuile);
    }
  });

  it('grandissent avec l’écran, entre deux bornes', () => {
    const petit = mesuresDeLAccueil(667);
    const grand = mesuresDeLAccueil(956);
    for (const cle of ['titre', 'tuile', 'champ', 'acces', 'barre'] as const) {
      expect(grand[cle]).toBeGreaterThan(petit[cle]);
      expect(mesuresDeLAccueil(1366)[cle]).toBeLessThanOrEqual(grand[cle] * 1.1);
    }
    // Sur le plus petit iPhone, tout tient sans défiler : titre sur trois
    // lignes, deux rangées, recherche, accès, barre, et les marges.
    const total = 20 + 10 + 44 + 3 * Math.round(petit.titre * 1.06) + 2 * petit.tuile + 2 + 8 + petit.champ + petit.acces + petit.barre + 16
      + Object.values(AIR).reduce((n, a) => n + a.minHeight, 0);
    expect(total).toBeLessThanOrEqual(667);
  });

  it('le titre rapetisse pour un prénom long, sans passer sous 26', () => {
    expect(corpsDuTitre(37, 390, 'Bonjour Jérémy,'.length)).toBe(37);
    expect(corpsDuTitre(37, 390, 'Bonjour Marie-Antoinette,'.length)).toBeLessThan(31);
    expect(corpsDuTitre(37, 320, 60)).toBe(26);
  });

  it('se déplient en une colonne au-delà d’un grossissement de 1,35', () => {
    const sens = (t: TestRenderer.ReactTestRenderer) =>
      t.root
        .findAllByType(View)
        .filter((v) => !!tuileDans(v, 'Commencer le scan') && !!tuileDans(v, 'Mes plans'))
        .map((v) => (StyleSheet.flatten(v.props.style) as { flexDirection?: string } | undefined)?.flexDirection)
        .filter(Boolean);
    expect(sens(monter())).toContain('row');
    act(() => arbre!.unmount());
    arbre = null;
    mockGrossissement = GRAND_TEXTE + 0.2;
    const t2 = monter();
    expect(sens(t2)).toContain('column');
    expect(sens(t2)).not.toContain('row');
    for (const l of LIBELLES) expect(tuile(t2, l)).toBeDefined();
  });
});
