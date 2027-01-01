/**
 * UN THERMOSTAT SE BRANCHE — testeur « électricien » du tour 1.
 * On le posait sans circuit, sans câble, et l'app disait « conforme » : la
 * première nouvelle de l'oubli venait du chantier. Rien n'est ajouté à la
 * liste (cela dépend de l'équipement), mais l'écran, la liste et le CSV le
 * disent — une ligne, sans jamais la compter « à corriger ».
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan } from 'react-native-room-scan';
import { ControlePastille } from '../src/components/ControlePastille';
import { DiagnosticSheet } from '../src/components/DiagnosticSheet';
import { ActionSheet, type ActionData } from '../src/components/Sheet';
import { appartementExemple } from '../src/data/exemple';
import * as pdf from '../src/export/pdf';
import { FIXTURES, type FixtureKind } from '../src/geometry/electrical';
import type { MaterialList } from '../src/geometry/nfc15100';
import { ResultScreen } from '../src/screens/ResultScreen';
import { ExportSheet } from '../src/screens/result/ExportSheet';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import * as boite from '../src/ui/alerte';
import { useAstuce } from '../src/ui/astuce';
import { celebrerSiAuxNormes, resetCelebration } from '../src/ui/auxNormes';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const ex = appartementExemple();
const THERMOSTAT = 'Thermostat : alimentation non comptée, à prévoir';

let t: TestRenderer.ReactTestRenderer;
afterEach(() => {
  act(() => t?.unmount());
  jest.restoreAllMocks();
});

/** L'appartement exemple, plus ces appareils au mur de la chambre. */
function ouvrir(kinds: FixtureKind[]) {
  // Un mur plein, côté chambre.
  const poses = kinds.map((kind, i) => ({
    id: `neuf-${i}`, kind, wallId: 'chambre-sud', side: -1 as const, height: FIXTURES[kind].std, along: 0.6 + 0.4 * i,
  }));
  act(() => {
    useUsage.setState({ modeElec: true });
    useAccountStore.setState({ exportOuvert: () => true });
    useScanStore.setState({
      screen: 'result', scanName: 'T2', ...ex, fixtures: [...ex.fixtures, ...poses], photos: [], north: 0, niveauCourant: 0,
    } as never);
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => jest.advanceTimersByTime(500));
}
const constats = () => t.root.findByType(DiagnosticSheet).props.issues as { message: string; severity: string }[];
const pastille = () =>
  t.root.findByType(ControlePastille).findAll((n) => typeof n.props.accessibilityLabel === 'string')[0].props
    .accessibilityLabel as string;

it('un thermostat : une ligne, à l’écran, dans la liste et au CSV', async () => {
  const materiel = jest.spyOn(pdf, 'buildMaterialPdf');
  const texte = jest.spyOn(RoomScan, 'shareText').mockResolvedValue(undefined as never);
  jest.spyOn(RoomScan, 'sharePDF').mockResolvedValue(undefined as never);
  ouvrir(['volet', 'volet', 'thermostat']);
  for (const document of ['onMaterial', 'onCsv']) {
    act(() => t.root.findByType(ExportSheet).props[document]());
    await act(async () => t.root.findByType(ExportSheet).props.onDismiss());
  }
  const liste = materiel.mock.calls[0][1] as MaterialList;
  const csv = String(texte.mock.calls[texte.mock.calls.length - 1][0]);
  for (const mot of [THERMOSTAT]) {
    expect(constats().filter((i) => i.message === mot).map((i) => i.severity)).toEqual(['info']);
    expect(liste.issues.filter((i) => i.message === mot)).toHaveLength(1);
    expect(csv.split(mot)).toHaveLength(2);
  }
  // Les volets, eux, ont leur circuit.
  expect(liste.circuits.find((c) => /Volets/.test(c.label))?.points).toBe(2);
});

it('la pastille ne dit pas « conforme » sans le dire', () => {
  ouvrir(['thermostat']);
  expect(constats().filter((i) => i.severity === 'alerte')).toEqual([]);
  expect(pastille()).toBe('Contrôle — rien à corriger, une alimentation à prévoir');
});

it('sans thermostat, rien ne change', () => {
  ouvrir([]);
  expect(constats().some((i) => /alimentation/.test(i.message))).toBe(false);
  expect(pastille()).toBe('Contrôle — conforme');
});

it('« Tout est aux normes » le dit aussi', () => {
  const dit = jest.spyOn(boite, 'alerte').mockImplementation(() => {});
  ouvrir(['thermostat']);
  const normesAuto = () => {
    act(() => t.root.findAll((n) => n.props.accessibilityLabel === 'Options du plan' && n.props.onPress)[0].props.onPress());
    const menu = t.root.findByType(ActionSheet).props.data as ActionData;
    act(() => menu.actions.find((a) => a.label === 'Tout poser automatiquement')!.onPress!());
  };
  // La première passe complète le plan, sans fenêtre ; la seconde n’a plus rien à poser.
  normesAuto();
  normesAuto();
  const [titre, texte] = dit.mock.calls[dit.mock.calls.length - 1];
  expect(titre).toBe('Tout est aux normes');
  expect(texte).toContain(THERMOSTAT);
  expect(texte).not.toContain('Rien à ajouter');
});

it('la fête du plan aux normes ne le tait pas', () => {
  resetCelebration();
  act(() => useAstuce.setState({ courante: null }));
  celebrerSiAuxNormes({ reserves: 2, appareils: 5, aPrevoir: true });
  celebrerSiAuxNormes({ reserves: 0, appareils: 5, aPrevoir: true });
  expect(useAstuce.getState().courante!.texte).toBe(
    'Plus rien à corriger. Une alimentation reste à prévoir : voir le contrôle.',
  );
  resetCelebration();
});
