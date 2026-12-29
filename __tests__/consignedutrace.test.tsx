/**
 * LA BARRE DU TRACÉ SE LIT, ET SA CORRECTION PART DE CE QUI EST TRACÉ.
 *
 * Entre la silhouette et ses quatre gestes, le texte n'avait que 44 points à
 * 375 de large : « Tra… », « Touche z le … ». La consigne EST le mode
 * d'emploi du tracé : elle prend sa ligne, pleine largeur, sous l'en-tête.
 * Et « Corriger le dernier mur » s'ouvrait vide : il fallait se souvenir de la
 * longueur qu'on venait corriger.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ActionSheet, PromptSheet } from '../src/components/Sheet';
import { consigneDuTrace, TraceMursBar } from '../src/components/TraceMursBar';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';
import { light } from '../src/theme';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const rien = () => {};

it('la consigne a sa ligne : aucun geste ne partage la sienne', () => {
  let t!: TestRenderer.ReactTestRenderer;
  const styles = { bandeauEntete: { flexDirection: 'row' }, bandeauTexte: {}, bandeauTitre: {}, bandeauGestes: { flexDirection: 'row' } };
  act(() => {
    t = TestRenderer.create(
      <TraceMursBar
        coins={0} aimant epaisseur={0.14} styles={styles} palette={light}
        onCote={rien} onAnnulerCoin={rien} onFermer={rien} onTerminer={rien} onAimant={rien} onEpaisseur={rien}
      />,
    );
  });
  const consigne = t.root.findAllByType(Text).find((n) => n.props.children === consigneDuTrace(0))!;
  let enRangee = false;
  for (let p = consigne.parent; p; p = p.parent) {
    if (p.type === View && StyleSheet.flatten(p.props.style)?.flexDirection === 'row') enRangee = true;
  }
  expect(enRangee).toBe(false);
  // Le changement de consigne se dit encore à la voix.
  expect(consigne.props.accessibilityLiveRegion).toBe('polite');
  act(() => t.unmount());
});

it('« Corriger le dernier mur » s’ouvre sur sa longueur ; le mur suivant, lui, reste à taper', () => {
  act(() => {
    useAccountStore.setState({ plansUtilises: 0, pro: true, bonusEssais: 0 });
    useScanStore.getState().reset();
    useScanStore.getState().commencerAuClavier();
  });
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  const bouton = (nom: string) => t.root.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function')[0];
  act(() => bouton('Tracer les murs au doigt').props.onPress());
  act(() => {
    for (const n of t.root.findAllByType(View))
      if (typeof n.props.onLayout === 'function') n.props.onLayout({ nativeEvent: { layout: { width: 390, height: 560 } } });
  });
  const coin = (x: number, z: number) =>
    act(() =>
      t.root
        .findAll((n) => typeof n.props?.onCoin === 'function' && Array.isArray(n.props?.coins))[0]
        .props.onCoin({ p: { x, z }, accroche: null, longueur: null, angle: null }),
    );
  coin(0, 0);
  coin(3.87, 0);
  coin(3.87, 2.5);
  const champ = (rang: number) => {
    act(() => bouton('Taper une cote').props.onPress());
    act(() => t.root.findAllByType(ActionSheet).map((n) => n.props.data).find((d) => !!d).actions[rang].onPress());
    return t.root.findByType(PromptSheet).props.data.value;
  };
  expect(champ(1)).toBe('2,50');
  expect(champ(0)).toBe('');
  act(() => t.unmount());
});
