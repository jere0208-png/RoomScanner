/**
 * « DÉCORER » : LE WC NE PORTE PLUS DE COULEUR QU'IL N'A PAS — designer, tour 5.
 *
 * Sa carte montrait une pastille de couleur, puis un titre qui répétait la
 * carte, puis la phrase qui dit qu'il n'en change pas.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { DecorSheet } from '../src/components/DecorSheet';
import { catalogItem } from '../src/geometry/catalogue';
import { useScanStore } from '../src/store/scanStore';

let arbre: TestRenderer.ReactTestRenderer | null = null;
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  jest.useRealTimers();
});
const mots = (n: TestRenderer.ReactTestInstance) => [n.props.children].flat(9).join('');

describe('« Décorer » : qui garde sa couleur n’en montre pas', () => {
  const carte = (nom: string) =>
    arbre!.root.find((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function' && typeof n.props.style === 'function');
  /** Le petit rond de couleur, posé dans le coin de la vignette. */
  const pastilles = (nom: string) =>
    carte(nom).findAll((n) => {
      const s = (StyleSheet.flatten(n.props.style) ?? {}) as { position?: string; borderRadius?: number; width?: number; backgroundColor?: string };
      return typeof n.type === 'string' && s.position === 'absolute' && !!s.backgroundColor && !!s.width && s.borderRadius === s.width / 2;
    }).length;

  it('le WC n’a ni pastille ni titre, la commode garde les siens', () => {
    const st = useScanStore.getState();
    act(() => {
      st.reset();
      st.commencerAuClavier();
      st.addRoomRect({ x: 0, z: 0 }, { x: 4, z: 4 }, 'Pièce');
      st.addObject(catalogItem('wc')!, 1, 1);
      st.addObject(catalogItem('commode')!, 3, 3);
    });
    act(() => {
      arbre = TestRenderer.create(<DecorSheet visible onClose={() => {}} />);
    });
    const onglet = arbre!.root.findAll((n) => n.props.accessibilityLabel === 'Meubles' && typeof n.props.onPress === 'function')[0];
    act(() => onglet.props.onPress());
    expect([pastilles('WC'), pastilles('Commode')]).toEqual([0, 1]);
    act(() => carte('WC').props.onPress());
    const textes = arbre!.root.findAllByType(Text).map(mots);
    expect(textes).toContain('Ce modèle garde sa couleur d’origine.');
    // Le nom, une fois : sur la carte.
    expect(textes.filter((x) => x === 'WC')).toHaveLength(1);
  });
});
