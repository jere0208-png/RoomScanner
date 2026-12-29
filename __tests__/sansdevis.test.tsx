/**
 * L'APP N'A PLUS DE DEVIS, NI DE PRIX — demande du patron : « Supprime le devis à la
 * reprise […]. On essaye d'alléger l'application pour la rendre aussi plus
 * ludique. »
 *
 * Puis : « Enlève tout ce qui était lié au devis, estimations de prix etc. »
 * Le seul prix qui reste est celui de l'abonnement.
 *
 * Un écran retiré laisse volontiers une porte derrière lui : un bouton qui
 * ne mène nulle part, une promesse sur la page d'abonnement, une aide qui
 * parle encore de lui. Ce banc monte chaque écran où le devis se montrait, en
 * mode Électricité et sans abonnement, et lit TOUT ce qui se lit ou s'entend.
 *
 * Et en sens inverse : ce que l'électricien garde est toujours là. (Que les
 * chiffrages déjà faits restent intacts : voir `donneesdevisgardees`.)
 */
const mockDisque = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    mockDisque.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockDisque.delete(k);
  }),
}));

import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { appartementExemple } from '../src/data/exemple';
import { ExportScreen } from '../src/screens/ExportScreen';
import { PaywallScreen } from '../src/screens/PaywallScreen';
import { ProfilScreen } from '../src/screens/ProfilScreen';
import { ResultScreen } from '../src/screens/ResultScreen';
import { TravauxSheet } from '../src/components/TravauxSheet';
import { ExportSheet } from '../src/screens/result/ExportSheet';
import { useAccountStore } from '../src/store/accountStore';
import { CLE_ENTREPRISE, useEntreprise } from '../src/store/entreprise';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

/** Tout ce qui se lit ou s'entend : textes, étiquettes, indications. */
const ditPar = (t: TestRenderer.ReactTestRenderer) => {
  const mots = t.root.findAllByType(Text).map((n) =>
    [n.props.children]
      .flat(3)
      .filter((x) => typeof x === 'string' || typeof x === 'number')
      .join(''),
  );
  for (const n of t.root.findAll((x) => !!(x.props?.accessibilityLabel || x.props?.accessibilityHint))) {
    mots.push(String(n.props.accessibilityLabel ?? ''), String(n.props.accessibilityHint ?? ''));
  }
  return mots;
};
const INTERDITS = /devis|magasin|gamme|dooxie|amazon|tarif|chiffrage|estimatif/i;
/** Le prix, partout sauf sur la page d'abonnement. */
const PRIX = /prix|€|\bTTC\b|budget/i;

const ex = appartementExemple();
const monter = (ecran: React.ReactElement) => {
  act(() => {
    useUsage.setState({ charge: true, modeElec: true, choisi: true });
    useAccountStore.setState({ charge: true, pro: false, paywallVisible: true } as never);
    useScanStore.setState({ screen: 'result', scanName: 'Appartement', ...ex, photos: [], notes: [], north: 0 } as never);
    arbre = TestRenderer.create(ecran);
  });
  act(() => jest.advanceTimersByTime(500));
  return arbre!;
};

const rien = () => {};
const PIECE = { roomId: 'r1', nom: 'Séjour', sol: 20, plafond: 20, perimetre: 18, murs: 40, plinthes: 16, hauteur: 2.5, portes: 1, fenetres: 1 } as never;
const ECRANS: [string, React.ReactElement, RegExp][] = [
  ['le plan', <ResultScreen />, /contrôle|normes/i],
  [
    'la feuille d’export',
    <ExportSheet
      visible
      modeElec
      onClose={rien}
      onDismiss={rien}
      onPdf={rien}
      onObj={rien}
      onMaterial={rien}
      onCsv={rien}
      onDxf={rien}
      onImage={rien}
    />,
    /Liste du matériel/,
  ],
  ['l’écran d’export', <ExportScreen />, /Schéma|unifilaire/i],
  ['l’abonnement', <PaywallScreen />, /Liste du matériel/],
  ['le profil', <ProfilScreen />, /Mode Électricité/],
  ['la liste d’achats', <TravauxSheet visible onClose={rien} pieces={[PIECE]} />, /Peinture des murs/],
];

it.each(ECRANS)('%s ne parle plus de devis, ni de magasin, ni de gamme', (_nom, ecran, garde) => {
  const dit = ditPar(monter(ecran));
  expect(dit.filter((m) => INTERDITS.test(m))).toEqual([]);
  if (_nom !== 'l’abonnement') expect(dit.filter((m) => PRIX.test(m))).toEqual([]);
  expect(dit.some((m) => garde.test(m))).toBe(true);
});

it('corriger l’entreprise avant même de l’avoir lue n’efface pas ce que l’app ne demande plus', async () => {
  const avant = { nom: 'Dupont', telephone: '01', decennale: 'MAAF 123', acompte: 30, dernierDevis: '2026-014' };
  mockDisque.set(CLE_ENTREPRISE, JSON.stringify(avant));
  useEntreprise.getState().regler({ telephone: ' 06 12 ' });
  for (let i = 0; i < 10; i++) await Promise.resolve();
  expect(JSON.parse(mockDisque.get(CLE_ENTREPRISE)!)).toEqual({ ...avant, telephone: '06 12' });
});
