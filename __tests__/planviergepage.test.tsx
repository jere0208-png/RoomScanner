/**
 * LE PLAN VIERGE EN PAGE ENTIÈRE — relevé du patron : « un petit pop-up alors
 * que la page entière est dispo ; une belle page moderne avec les choix, sans
 * avoir besoin de scroller ; la maison de verre en icône ».
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import React from 'react';
import { Dimensions, Image, ScrollView } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { PlanViergePage } from '../src/screens/result/PlanViergePage';
import { RoomChoice } from '../src/components/RoomChoice';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';

describe('la page du plan vierge', () => {
  it('montre le titre et tous les gabarits, sans illustration ni défilement', () => {
    const choisi = jest.fn();
    const surMesure = jest.fn();
    const logement = jest.fn();
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(<PlanViergePage onLogement={logement} onChoose={choisi} onSurMesure={surMesure} />);
    });
    // L'illustration dépassait sous la barre d'état : retirée (relevé du patron).
    // Les seules images sont les maquettes des logements, l'exemple compris.
    expect(t.root.findAllByType(Image)).toHaveLength(4);
    // Trois gabarits par rangée : tout tient sur un écran.
    expect(t.root.findByType(RoomChoice).props.compact).toBe(true);
    // Elle ne défile que si les caractères agrandis la débordent.
    expect(t.root.findByType(ScrollView).props.alwaysBounceVertical).toBe(false);
    for (const m of MODELES_DE_PIECE) {
      expect(t.root.findAll((n) => n.props.accessibilityLabel === m.nom && typeof n.props.onPress === 'function').length).toBeGreaterThan(0);
    }
    const chambre = t.root.findAll((n) => n.props.accessibilityLabel === 'Chambre' && typeof n.props.onPress === 'function')[0];
    act(() => chambre.props.onPress());
    expect(choisi).toHaveBeenCalledWith(expect.objectContaining({ nom: 'Chambre', largeur: 3.4 }));
    const libre = t.root.findAll((n) => n.props.accessibilityLabel === 'Sur mesure' && typeof n.props.onPress === 'function')[0];
    act(() => libre.props.onPress());
    expect(surMesure).toHaveBeenCalledTimes(1);
    const textes = t.root.findAll((n) => typeof n.type === 'string' && typeof n.children[0] === 'string').map((n) => n.children.join(''));
    // Sous le nom, deux lignes, lues ici comme une.
    expect(textes.slice(0, 9).map((x) => x.replace('\n', ' · '))).toEqual(['Un logement meublé', 'Studio', '30 m²', 'T2', '1 chambre · 46 m²', 'T3', '2 chambres · 64 m²', 'Exemple', 'T2 · 46 m²']);
    expect(textes.join(' ')).toContain('Une pièce');
    const t2 = t.root.findAll((n) => n.props.accessibilityLabel === 'T2, 1 chambre · 46 m²' && typeof n.props.onPress === 'function')[0];
    act(() => t2.props.onPress());
    expect(logement).toHaveBeenCalledWith('t2');
    const exemple = t.root.findAll((n) => n.props.accessibilityLabel === 'Appartement exemple, T2 · 46 m²' && typeof n.props.onPress === 'function')[0];
    act(() => exemple.props.onPress());
    expect(logement).toHaveBeenLastCalledWith('exemple');
    act(() => t.unmount());
  });

  // Le point restait pendu en bout de ligne : « 1 chambre · / 46 m² ».
  it.each([
    [1, '1 chambre\n46 m²'],
    [1.3, '1 chambre\n46 m²'],
  ])('sous T2, caractères × %s : deux lignes, sans point pendu', (fontScale, attendu) => {
    const avant = Dimensions.get('window');
    act(() => Dimensions.set({ window: { ...avant, fontScale } }));
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(<PlanViergePage onLogement={jest.fn()} onChoose={jest.fn()} onSurMesure={jest.fn()} />);
    });
    const textes = t.root.findAll((n) => typeof n.type === 'string' && typeof n.children[0] === 'string').map((n) => n.children.join(''));
    expect(textes[4]).toBe(attendu);
    act(() => t.unmount());
    act(() => Dimensions.set({ window: avant }));
  });
});
