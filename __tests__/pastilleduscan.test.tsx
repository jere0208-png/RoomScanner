/** RELEVÉS DU SUPERVISEUR DESIGN, 30/12/2026 — à taille de texte NORMALE. */
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { quatreCompteurs } from '../src/screens/ScanScreen';
import { CompteurVivant } from '../src/components/CompteurVivant';

jest.mock('@react-native-async-storage/async-storage', () => ({ __esModule: true, default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} } }));

it('le compteur du scan rend la place des meubles là où il passait sous la croix', () => {
  expect([375, 390, 393, 402, 430].map(quatreCompteurs)).toEqual([false, false, false, false, true]);
});

it('le « +1 » ne monte pas jusque sous l’heure', () => {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => { t = TestRenderer.create(<CompteurVivant valeur={6} libelle="Murs" actif teinte="#000" />); });
  const bulle = t.root.findAllByType(Text).map((x) => StyleSheet.flatten(x.props.style) ?? {}).find((s) => s.position === 'absolute');
  expect(Number(bulle?.top)).toBeGreaterThanOrEqual(-10);
  act(() => t.unmount());
});
