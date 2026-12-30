/**
 * LA RECHERCHE DE L'ACCUEIL trouve un plan, une pièce ou une fonction avec les
 * mots qu'on a, et un plan ouvert de là s'ouvre droit au bon endroit.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Text, TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { HomeScreen } from '../src/screens/HomeScreen';
import { RechercheAccueil } from '../src/components/RechercheAccueil';
import { useScanStore } from '../src/store/scanStore';
import { correspond, plansTrouves } from '../src/ui/recherche';

const PLANS = [
  { id: 'a', name: 'Studio Gare', updatedAt: 1, rooms: [{ name: 'Séjour' }], client: 'Mme Léger' },
  { id: 'b', name: 'Maison des Pins', updatedAt: 3, rooms: [{ name: 'Cuisine' }, { name: 'Chambre', niveau: 1 }], address: '4 rue du Bois' },
  { id: 'c', name: 'Garage', updatedAt: 2, rooms: [] },
];

describe('trouver un plan', () => {
  it('sans rien taper, les derniers d’abord', () => {
    expect(plansTrouves(PLANS, '', 2).map((p) => p.id)).toEqual(['b', 'c']);
  });
  it('par son nom, son client, son adresse ou une pièce, sans accents', () => {
    expect(plansTrouves(PLANS, 'leger', 9).map((p) => p.id)).toEqual(['a']);
    expect(plansTrouves(PLANS, 'bois', 9).map((p) => p.id)).toEqual(['b']);
    const [cuisine] = plansTrouves(PLANS, 'CUIS', 9);
    expect(cuisine).toMatchObject({ id: 'b', detail: 'Cuisine' });
    expect(plansTrouves(PLANS, 'chambres', 9)[0]).toMatchObject({ id: 'b', niveau: 1 });
    // Comme on parle, et par l'étage.
    expect(plansTrouves(PLANS, 'la chambre du haut', 9)[0]).toMatchObject({ id: 'b', detail: 'Chambre' });
    expect(plansTrouves(PLANS, 'cuisine du haut', 9)[0]?.detail).not.toBe('Cuisine');
    expect(plansTrouves(PLANS, 'zzz', 9)).toEqual([]);
  });
});

describe('trouver une fonction', () => {
  it('chaque mot tapé doit se retrouver', () => {
    const f = { titre: 'Envoyer le plan', mots: 'pdf partager' };
    expect(correspond(f, 'pdf')).toBe(true);
    expect(correspond(f, 'plan pdf')).toBe(true);
    expect(correspond(f, 'pdf peinture')).toBe(false);
  });
  it('au pluriel, et par le début des mots', () => {
    const f = { titre: 'Décorer', mots: 'meuble mur exporter' };
    expect(correspond(f, 'meubles')).toBe(true);
    expect(correspond(f, 'murs')).toBe(true);
    // « porte » est dans « exporter » : ce n'est pas ce qu'on cherche.
    expect(correspond(f, 'porte')).toBe(false);
  });
});

describe('sur l’accueil', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    useScanStore.setState({ screen: 'home', supported: true, brouillon: null, error: null, gesteDOuverture: null, saves: [
      { id: 'b', name: 'Maison des Pins', createdAt: 3, updatedAt: 3, walls: [], openings: [], objects: [], rooms: [] },
    ] as never });
  });
  afterEach(() => jest.useRealTimers());

  it('la barre ouvre la page, « maquette » y trouve la 3D, et le plan s’ouvre dessus', () => {
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(<HomeScreen />);
    });
    const touche = (l: string) =>
      t.root.findAll((n) => typeof n.props.onPress === 'function' && n.props.accessibilityLabel === l)[0];
    expect(t.root.findAllByType(RechercheAccueil)).toHaveLength(0);
    act(() => touche('Rechercher un plan, une pièce ou une fonction').props.onPress());
    act(() => t.root.findByType(TextInput).props.onChangeText('maquette'));
    act(() => touche('Voir en 3D, Maison des Pins').props.onPress());
    expect(useScanStore.getState()).toMatchObject({ screen: 'result', currentSaveId: 'b', gesteDOuverture: '3d' });
    act(() => t.unmount());
  });

  it('« caméra » ou « réalité » y trouvent la réalité augmentée', () => {
    useScanStore.setState({ saves: [
      { id: 'b', name: 'Maison des Pins', createdAt: 3, updatedAt: 3, walls: [{ id: 'm', type: 'wall', a: { x: 0, z: 0 }, b: { x: 3, z: 0 }, height: 2.5, yCenter: 1.25 }], openings: [], objects: [], rooms: [] },
    ] as never });
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(<HomeScreen />);
    });
    const touche = (l: string) =>
      t.root.findAll((n) => typeof n.props.onPress === 'function' && n.props.accessibilityLabel === l)[0];
    act(() => touche('Rechercher un plan, une pièce ou une fonction').props.onPress());
    for (const mot of ['réalité', 'caméra']) {
      act(() => t.root.findByType(TextInput).props.onChangeText(mot));
      expect(touche('Voir en réalité augmentée, Maison des Pins')).toBeTruthy();
    }
    act(() => touche('Voir en réalité augmentée, Maison des Pins').props.onPress());
    expect(useScanStore.getState().gesteDOuverture).toBe('ra');
    act(() => t.unmount());
  });

  it('dit quand rien ne correspond', () => {
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(<RechercheAccueil plans={[]} fonctions={[]} onPlan={() => {}} onClose={() => {}} />);
    });
    act(() => t.root.findByType(TextInput).props.onChangeText('piscine'));
    expect(t.root.findAllByType(Text).some((n) => String(n.props.children).includes('Rien ne correspond'))).toBe(true);
    act(() => t.unmount());
  });
});
