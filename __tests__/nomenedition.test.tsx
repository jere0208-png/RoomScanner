/**
 * EN ÉDITION, LE NOM D'UNE PIÈCE N'OUVRE QUE SON BANDEAU — choix n° 19, tranché.
 *
 * Le bandeau et le menu s'ouvraient ensemble, l'un sur l'autre, avec les mêmes
 * gestes. En lecture, le menu reste : lui seul y mène à « Hauteur au laser », à
 * « Copier l'équipement » et à « Retirer l'appareillage ».
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { LaserSheet } from '../src/screens/result/LaserSheet';
import { ActionSheet, type ActionData } from '../src/components/Sheet';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const st = () => useScanStore.getState();
let arbre: TestRenderer.ReactTestRenderer | null = null;
const t = () => arbre!.root;
const monter = (modeElec = false) => {
  act(() => {
    useUsage.setState({ modeElec });
    st().reset();
    st().ouvrirExemple();
  });
  act(() => {
    arbre = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of t().findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 520 } } });
  });
};
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

const plan = () => t().findByType(FloorplanEditor).props as React.ComponentProps<typeof FloorplanEditor>;
const bouton = (nom: string) =>
  t().findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function', { deep: false })[0];
const appuyer = (nom: string) => {
  expect([nom, !!bouton(nom)]).toEqual([nom, true]);
  act(() => bouton(nom).props.onPress());
  act(() => jest.advanceTimersByTime(500));
};
const idDe = (nom: string) => st().rooms.find((r) => r.name === nom)!.id;
const toucherLeNom = (nom: string) =>
  act(() => t().findAll((n) => n.props.testID === `doigt-nom-${idDe(nom)}` && typeof n.props.onPress === 'function')[0].props.onPress());
const menu = () => (t().findAllByType(ActionSheet).map((n) => n.props.data).find(Boolean) ?? null) as ActionData | null;
const choix = () => menu()?.actions.map((a) => a.label) ?? [];
const choisir = (mot: string) => {
  const a = menu()!.actions.find((x) => x.label === mot);
  expect([mot, !!a]).toEqual([mot, true]);
  act(() => a!.onPress!());
};

it.each([
  ['au grand public', false],
  ['en mode Électricité', true],
])('en Édition, %s : le bandeau, sans menu par-dessus', (_, elec) => {
  monter(elec);
  appuyer('Édition');
  toucherLeNom('Chambre');
  expect(plan().selectedRoomId).toBe(idDe('Chambre'));
  expect(bouton('Fermer la sélection')).toBeDefined();
  expect(menu()).toBeNull();
  // D'une pièce à l'autre aussi.
  toucherLeNom('Bureau');
  expect([plan().selectedRoomId, menu()]).toEqual([idDe('Bureau'), null]);
});

it('en lecture, le menu s’ouvre, et l’Édition reste fermée', () => {
  monter();
  toucherLeNom('Chambre');
  expect(plan().editable).toBe(false);
  expect(choix()).toEqual(expect.arrayContaining(['Fiche de la pièce', 'Renommer', 'Hauteur sous plafond', 'Couper la pièce', 'Retirer la pièce']));
});

it('une porte ouverte au toucher, puis un nom : on relit, et le menu s’ouvre', () => {
  monter();
  act(() => plan().onSelectOpening!('porte-chambre'));
  expect(plan().editable).toBe(true);
  toucherLeNom('Bureau');
  expect(plan().editable).toBe(false);
  expect(choix()).toContain('Renommer');
});

describe('les gestes de l’électricien, hors Édition', () => {
  it('« Hauteur au laser » ouvre le télémètre sur cette pièce', () => {
    monter(true);
    toucherLeNom('Chambre');
    choisir('Hauteur au laser');
    expect(plan().editable).toBe(false);
    const laser = t().findByType(LaserSheet).props;
    expect([laser.visible, laser.cible.nom]).toEqual([true, 'la hauteur sous plafond']);
  });

  it('« Copier l’équipement vers… » copie dans la pièce choisie', () => {
    monter(true);
    const avant = st().fixtures.length + st().ceiling.length;
    toucherLeNom('Chambre');
    choisir('Copier l’équipement vers…');
    choisir('Bureau');
    expect(st().fixtures.length + st().ceiling.length).toBeGreaterThan(avant);
    expect(plan().editable).toBe(false);
  });

  it('« Retirer l’appareillage de la pièce » la vide, et « Annuler » le rend', () => {
    monter(true);
    const avant = st().fixtures.length + st().ceiling.length;
    toucherLeNom('Chambre');
    choisir('Retirer l’appareillage de la pièce');
    expect(st().fixtures.length + st().ceiling.length).toBeLessThan(avant);
    act(() => st().undo());
    expect(st().fixtures.length + st().ceiling.length).toBe(avant);
  });
});
