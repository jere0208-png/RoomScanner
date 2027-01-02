/**
 * « 900 » POUR UNE PIÈCE, C'EST 9,00 M — hésitation du débutant (01/01/2027) :
 * deux confirmations pour une cote que tout le monde comprend. Ce qui n'a qu'une
 * lecture possible se lit ; ce qui en a deux (« 41 », « 1200 ») se demande encore.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
import fs from 'fs';
import path from 'path';
import React from 'react';
import { TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { AddRoomSheet } from '../src/screens/result/AddRoomSheet';
import { BORNES_ALLEGE, BORNES_HAUTEUR, BORNES_MENUISERIE, BORNES_MUR, BORNES_PIECE, fauteDeMetres, lireMetres, type BornesDeCote } from '../src/ui/saisieCote';

const BORNES = { piece: BORNES_PIECE, mur: BORNES_MUR, hauteur: BORNES_HAUTEUR, menuiserie: BORNES_MENUISERIE, allege: BORNES_ALLEGE };

describe('une seule lecture possible : elle est prise', () => {
  it.each<[keyof typeof BORNES, string, number]>([
    ['piece', '900', 9], ['piece', '950', 9.5], ['piece', '410', 4.1], ['piece', '3600', 3.6], ['piece', '9,5', 9.5], ['piece', '9.5', 9.5], ['piece', '9', 9], ['piece', '950 cm', 9.5], ['piece', '950cm', 9.5],
    ['piece', '9m50', 9.5], ['piece', '9 m 50', 9.5], ['piece', '9m50cm', 9.5], ['piece', '9 m 50 cm', 9.5], ['piece', '9,50 m', 9.5], ['piece', ' 900 ', 9],
    ['mur', '900', 9], ['mur', '215', 2.15], ['hauteur', '250', 2.5], ['menuiserie', '83', 0.83], ['menuiserie', '215', 2.15], ['allege', '90', 0.9], ['allege', '0', 0],
  ])('%s « %s » → %s m, sans un mot', (champ, texte, m) => {
    expect(fauteDeMetres(texte, 'Largeur', BORNES[champ])).toBeNull();
    expect(lireMetres(texte, BORNES[champ])).toBeCloseTo(m, 9);
  });
});

describe('deux lectures, ou aucune : on demande', () => {
  it.each<[BornesDeCote, string, string | undefined]>([[BORNES_PIECE, '41', '4,10'], [BORNES_PIECE, '19', '1,90'], [BORNES_PIECE, '1200', '12,00'], [BORNES_PIECE, '110', '1,10'], [BORNES_MENUISERIE, '25', '0,25'], [BORNES_HAUTEUR, '999', undefined], [BORNES_PIECE, '99999', undefined]])('%p « %s »', (b, texte, proposition) => {
    const f = fauteDeMetres(texte, 'Largeur', b);
    expect(f).not.toBeNull();
    expect(f!.proposition).toBe(proposition);
  });
});

it('« Ajouter une pièce » : 900 par 9m50, un seul appui', () => {
  const choisi = jest.fn();
  let t!: TestRenderer.ReactTestRenderer;
  act(() => { t = TestRenderer.create(<AddRoomSheet visible accolee={false} planVide surMesureDabord onClose={() => {}} onChoose={choisi} />); });
  const champs = t.root.findAllByType(TextInput);
  act(() => champs[0].props.onChangeText('900'));
  act(() => champs[1].props.onChangeText('9m50'));
  act(() => t.root.findAll((n) => n.props.accessibilityLabel === 'Ajouter la pièce' && !!n.props.onPress)[0].props.onPress());
  expect(choisi).toHaveBeenCalledWith(9, 9.5, '');
  act(() => t.unmount());
});

it('chaque champ lit sa cote avec les bornes qui la vérifient : sans elles, « 900 » ferait un mur de 900 m', () => {
  const s = fs.readFileSync(path.join(__dirname, '../src/screens/ResultScreen.tsx'), 'utf8');
  const verifies = [...s.matchAll(/verifierMetres\('[^']+', ([^\n]*?)\),\n([\s\S]{0,260})/g)];
  expect(verifies.length).toBeGreaterThan(6);
  for (const [, bornes, suite] of verifies) expect(suite).toContain(`(${/onSubmit: \((\w+)\)/.exec(suite)![1]}, ${bornes})`);
});

it('chaque champ en centimètres se lit comme il se vérifie : même zéro, même seuil, et jamais en mètres', () => {
  const s = fs.readFileSync(path.join(__dirname, '../src/screens/ResultScreen.tsx'), 'utf8');
  const verifies = [...s.matchAll(/verifierCentimetres\(([^\n]*)\),\n([\s\S]{0,260})/g)];
  expect(verifies.length).toBeGreaterThan(3);
  for (const [, dit, suite] of verifies) {
    const reglages = /\{.*\}/.exec(dit)?.[0];
    expect(suite).toContain(`lireCentimetres(${/onSubmit: \((\w+)\)/.exec(suite)![1]}${reglages ? `, ${reglages}` : ''})`);
  }
});
