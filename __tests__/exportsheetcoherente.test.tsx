/**
 * LA FEUILLE D'EXPORT, COHÉRENTE — revue des « découvreurs ».
 *
 *   — « clair-20 » : trois cartes du même niveau, trois traitements (fond
 *     violet, fond bleu, contour blanc). Un seul fond pour toutes, « Autres
 *     formats » compris ; c'est le dessin qui distingue une sortie.
 *   — « clair-20 » : « GRATUIT » en badge, puis « Gratuite, avec le logo »
 *     dans la même carte. Le badge le dit, le texte ne le répète pas.
 *   — « sombre-20 » : en sombre, la fenêtre se confondait avec le plan.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Presse } from '../src/components/Presse';
import TestRenderer, { act } from 'react-test-renderer';
import { ExportSheet } from '../src/screens/result/ExportSheet';
import { fondDeCarte, PetiteFeuille } from '../src/components/PetiteFeuille';
import { getStyles } from '../src/screens/result/styles';
import { dark, light } from '../src/theme';
import { useAccountStore } from '../src/store/accountStore';

const monter = (modeElec: boolean) => {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(
      <ExportSheet
        visible
        modeElec={modeElec}
        onClose={() => {}}
        onDismiss={() => {}}
        onPdf={() => {}}
        onObj={() => {}}
        onMaterial={() => {}}
        onCsv={() => {}}
        onDxf={() => {}}
        onImage={() => {}}
      />,
    );
  });
  return t;
};
const tuiles = (t: TestRenderer.ReactTestRenderer) =>
  t.root.findAllByType(Presse).filter((n) => typeof n.props.onPress === 'function');
const textes = (t: TestRenderer.ReactTestRenderer) =>
  t.root.findAllByType(Text).map((n) => String(n.props.children));

afterEach(() => act(() => useAccountStore.setState({ pro: false })));

describe('un seul traitement pour toutes les cartes', () => {
  it('« Autres formats » est une carte comme les autres : même fond, aucun contour', () => {
    const t = monter(false);
    const autres = tuiles(t).find((n) => n.props.accessibilityLabel === 'Autres formats')!;
    const carte = tuiles(t).find((n) => String(n.props.accessibilityLabel).startsWith('Plan PDF'))!;
    const sa = StyleSheet.flatten(autres.props.style) as { backgroundColor?: string; borderWidth?: number; borderRadius?: number };
    const sc = StyleSheet.flatten(carte.props.style) as { backgroundColor?: string; borderRadius?: number };
    expect(sa.backgroundColor).toBe(sc.backgroundColor);
    expect(sa.borderRadius).toBe(sc.borderRadius);
    expect(sa.borderWidth ?? 0).toBe(0);
    expect(sc.backgroundColor).toBe(fondDeCarte(light));
    // Elle montre ce qu'elle cache : ses feuilles, en éventail.
    expect(autres.findAllByType(PetiteFeuille).map((f) => f.props.kind).sort()).toEqual(['csv', 'dxf', 'obj']);
    act(() => t.unmount());
  });
});

describe('« gratuit », dit une fois', () => {
  it('le badge le dit, le texte ne le répète pas', () => {
    const t = monter(false);
    expect(t.root.findAll((n) => n.props.testID === 'badge-gratuit-image').length).toBeGreaterThan(0);
    const detail = textes(t).find((x) => x.includes('logo'))!;
    expect(detail).not.toMatch(/gratuit/i);
    // Ce qui distingue l'image gratuite reste dit : le logo.
    expect(detail).toMatch(/logo\sEchoPlan/);
    act(() => t.unmount());
  });
});

describe('la fenêtre d’export est celle de toute l’app', () => {
  // Contrôle du 30/12 : elle seule avait en sombre une autre teinte, un filet et un voile plus noir.
  it('aucune teinte ni filet à elle, en clair comme en sombre', () => {
    for (const p of [light, dark]) {
      expect(StyleSheet.flatten(getStyles(p).exportFeuille)).toEqual({ paddingBottom: 0 });
      expect(fondDeCarte(p)).not.toBe(p.surface);
    }
  });

  it('la feuille porte bien ces styles', () => {
    // La coquille commune (`SheetShell`) reçoit la teinte de l'export.
    const t = monter(true);
    const carte = t.root.findAll((n) => n.props.testID === 'carte-feuille' && typeof n.type === 'string')[0];
    expect(t.root.findAll((n) => n.props.testID === 'feuille-export').length).toBeGreaterThan(0);
    const st = (Array.isArray(carte.props.style) ? carte.props.style : [carte.props.style]).flat(3);
    expect(st).toContain(getStyles(light).exportFeuille);
    act(() => t.unmount());
  });
});
