/**
 * LE BILAN DU RELEVÉ TIENT EN GROS CARACTÈRES — designer, tour 5.
 *
 * La page a des hauteurs fixes et ne défile pas ; ses mots grossissaient sans
 * fin : le score sortait de son anneau, le conseil se coupait au milieu.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { BilanDuReleveCarte } from '../src/components/BilanDuReleve';
import type { BilanAffiche } from '../src/store/bilanStore';
import { PLAFOND_BARRE } from '../src/theme';

let arbre: TestRenderer.ReactTestRenderer | null = null;
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  jest.useRealTimers();
});
const mots = (n: TestRenderer.ReactTestInstance) => [n.props.children].flat(9).join('');

describe('le bilan du relevé, en gros caractères', () => {
  it('ce qui vit dans une hauteur fixe plafonne', () => {
    const bilan = {
      score: 63, etoiles: 1, mention: 'À compléter', titre: 'Pièce non ajoutée', conseil: 'Rescannez-la.', cleDuConseil: 'structure',
      pieces: 1, surface: 20, murs: 4, portes: 1, fenetres: 0, meubles: 0,
      criteres: [{ cle: 'structure', libelle: 'Pièces refermées', points: 20, sur: 55 }],
    } as unknown as BilanAffiche;
    act(() => {
      arbre = TestRenderer.create(<BilanDuReleveCarte bilan={bilan} onFermer={() => {}} onVoir3D={() => {}} onRealiteAugmentee={() => {}} />);
    });
    act(() => {
      jest.advanceTimersByTime(3000);
    });
    const plafond = (mot: string) => arbre!.root.findAllByType(Text).find((n) => mots(n) === mot)?.props.maxFontSizeMultiplier;
    for (const mot of ['63', '/ 100', 'À compléter', 'Pièce non ajoutée', 'Pièces', 'Continuer sur le plan'])
      expect([mot, plafond(mot)]).toEqual([mot, PLAFOND_BARRE]);
    // Le conseil se lit : il grossit davantage, sans se couper à trois lignes.
    expect(plafond('Rescannez-la.')).toBe(1.4);
  });
});
