/**
 * UNE RECHERCHE SANS RÉPONSE LE DIT — relecture des finitions du 29/12 : « zzz »
 * répondait « Tous vos plans sont rangés dans des dossiers », même sans aucun
 * dossier. On croyait ses plans déplacés, et c'est la seule recherche de l'app.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import React from 'react';
import { Text, TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { LibraryScreen, vueRetenue } from '../src/screens/LibraryScreen';
import { useScanStore } from '../src/store/scanStore';

const plan = (id: string, name: string) => ({
  id, name, createdAt: 1, updatedAt: 1, modelPath: null, walls: [], openings: [], objects: [], rooms: [], fixtures: [],
});

let t: TestRenderer.ReactTestRenderer;
const mots = () => t.root.findAllByType(Text).map((n) => [n.props.children].flat().join('')).join(' | ');
const chercher = (quoi: string) => act(() => t.root.findByType(TextInput).props.onChangeText(quoi));

beforeEach(() => {
  vueRetenue.quete = '';
  useScanStore.setState({
    screen: 'library',
    saves: [1, 2, 3, 4, 5, 6].map((i) => plan(`p${i}`, `Maison ${i}`)) as never,
    folders: [{ id: 'd', name: 'Chantier Lilas', createdAt: 1 }] as never,
    currentSaveId: null,
  });
  act(() => {
    t = TestRenderer.create(<LibraryScreen />);
  });
});
afterEach(() => act(() => t.unmount()));

it('dit qu’aucun plan ne correspond, sans parler de dossiers', () => {
  chercher('zzz');
  expect(mots()).toContain('Aucun plan ne correspond.');
  expect(mots()).not.toMatch(/rangés dans des dossiers|Chantier Lilas/);
});

it('garde le dossier qui porte ce nom', () => {
  chercher('lilas');
  expect(mots()).toContain('Chantier Lilas');
});

it('et tous les dossiers dès qu’un plan répond', () => {
  chercher('maison 2');
  expect(mots()).toContain('Maison 2');
  expect(mots()).toContain('Chantier Lilas');
});
