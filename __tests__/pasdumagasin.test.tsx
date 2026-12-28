/**
 * LE « − » ET LE « + » DU MAGASIN SOUS LE DOIGT.
 *
 * Constat de la revue : les deux ronds font 34 points, et leur cible aussi —
 * pour 44 demandés par Apple. La règle de la maison (voir `DEBORD_DOIGT`) :
 * les 44 points valent pour la CIBLE, jamais pour le dessin. Et un débord qui
 * mordrait sur le voisin retirerait quand on veut ajouter.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet } from 'react-native';
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer';
import { MagasinScreen } from '../src/screens/MagasinScreen';
import { useScanStore } from '../src/store/scanStore';

type Debord = { top: number; bottom: number; left: number; right: number };
/** Ce qu'on mesure, en points : cette page n'écrit ces réglages qu'en nombres. */
type Cotes = Record<'width' | 'height' | 'gap' | 'minWidth' | 'marginTop' | 'padding', number> & { flexDirection?: string };
const plat = (n: ReactTestInstance) => StyleSheet.flatten(n.props.style) as Cotes;
const debord = (n: ReactTestInstance): Debord => n.props.hitSlop ?? { top: 0, bottom: 0, left: 0, right: 0 };

let arbre: TestRenderer.ReactTestRenderer;
beforeEach(() => {
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'magasin', devisAjouts: [] });
    arbre = TestRenderer.create(<MagasinScreen />);
  });
});
afterEach(() => act(() => arbre.unmount()));

/** Les vues natives des deux boutons du premier article, et leur rangée. */
const premiere = () => {
  const vues = (debut: string) =>
    arbre.root.findAll((n) => typeof n.type === 'string' && String(n.props.accessibilityLabel ?? '').startsWith(debut));
  const [moins, plus] = [vues('Retirer : ')[0], vues('Ajouter : ')[0]];
  let rangee = plus.parent!;
  while (!(typeof rangee.type === 'string' && plat(rangee)?.flexDirection === 'row')) rangee = rangee.parent!;
  return { moins, plus, rangee };
};

it('44 points au moins sous le doigt, 34 à l’œil', () => {
  const { moins, plus } = premiere();
  for (const b of [moins, plus]) {
    const [s, d] = [plat(b), debord(b)];
    expect([s.width, s.height]).toEqual([34, 34]);
    expect(s.width + d.left + d.right).toBeGreaterThanOrEqual(44);
    expect(s.height + d.top + d.bottom).toBeGreaterThanOrEqual(44);
  }
});

it('les deux cibles ne se touchent pas, et ne sortent pas de leur article', () => {
  const { moins, plus, rangee } = premiere();
  const nombre = rangee.findAll((n) => typeof n.type === 'string' && typeof plat(n)?.minWidth === 'number')[0];
  const ecart = plat(rangee).gap * 2 + plat(nombre).minWidth;
  expect(debord(moins).right + debord(plus).left).toBeLessThan(ecart);
  // Au-dessus : la marge de la rangée. En dessous et à gauche : celle de la carte.
  let carte = rangee.parent!;
  while (!(typeof carte.type === 'string' && plat(carte)?.padding)) carte = carte.parent!;
  expect(debord(moins).top).toBeLessThanOrEqual(plat(rangee).marginTop);
  expect(debord(moins).bottom).toBeLessThanOrEqual(plat(carte).padding);
  expect(debord(moins).left).toBeLessThanOrEqual(plat(carte).padding);
});
