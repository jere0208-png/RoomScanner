/**
 * LES MOTS QUE DES YEUX NEUFS N'ONT PAS COMPRIS (31/12), acceptés sur planche
 * par le patron : la porte sans compte est un vrai bouton, et aucun des anciens
 * mots ne revient par un autre écran.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import fs from 'fs';
import path from 'path';
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { SignInScreen } from '../src/screens/SignInScreen';
import { useAccountStore } from '../src/store/accountStore';

let t: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => t?.unmount());
  t = null;
});

it('la première page : un vrai bouton pour essayer, et des mots simples', () => {
  act(() => useAccountStore.setState({ compte: null, invite: false } as never));
  act(() => {
    t = TestRenderer.create(<SignInScreen />);
  });
  const bouton = (nom: string) => t!.root.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function')[0];
  const style = (nom: string) => StyleSheet.flatten(bouton(nom).props.style);
  // La taille des trois autres : il se touche comme eux.
  expect(style('Essayer sans compte').height).toBe(style('Continuer avec un e-mail').height);
  expect(style('Essayer sans compte').backgroundColor).toBeTruthy();
  const lu = t!.root.findAllByType(Text).map((n) => [n.props.children].flat().join('')).join(' ').replace(/\s+/g, ' ');
  expect(lu).toContain('le plan, ses mesures et la 3D');
  expect(lu).toContain('L’abonnement Pro envoie vos plans et les garde en ligne.');
});

it('aucun écran ne garde un ancien mot', () => {
  const SRC = path.join(__dirname, '../src');
  const fichiers = (d: string): string[] =>
    fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? fichiers(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : []));
  // Les commentaires racontent l'ancien mot, et ils en ont le droit.
  const code = fichiers(SRC).map((f) => [path.relative(SRC, f), fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')]);
  const ou = (mot: RegExp) => code.filter(([, s]) => mot.test(s)).map(([f]) => f);
  expect(ou(/Essayer sans compte/)).toEqual(['screens/SignInScreen.tsx']);
  expect(ou(/Découvrir sans compte|Passer la question|Mesurer et aménager|le plan coté|Terminer la visite/)).toEqual([]);
  // « Aligner » reste le mot des meubles qu'on aligne entre eux.
  expect(ou(/label="Aligner"|Murs alignés/)).toEqual([]);
});

it('les parcours du simulateur touchent des boutons qui existent encore', () => {
  const dossier = path.join(__dirname, '../.maestro');
  const lus = fs.readdirSync(dossier, { recursive: true }).map(String).filter((f) => f.endsWith('.yaml'));
  expect(lus.length).toBeGreaterThan(5);
  const anciens = lus.filter((f) => /Découvrir sans compte|Passer la question|Mesurer et aménager|Terminer la visite/.test(fs.readFileSync(path.join(dossier, f), 'utf8')));
  expect(anciens).toEqual([]);
});
