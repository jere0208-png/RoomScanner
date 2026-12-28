/**
 * « DÉCORER » S'OUVRE SUR SA PIÈCE, ET ON LA VOIT DANS LA BANDE.
 *
 * Trouvé au banc navigateur (tour 1) : on isole le Bureau en 3D, on touche
 * « Décorer » — la feuille décore bien le Bureau, mais la bande des pièces
 * montre « Séjour-cuisine, Chambre, Salle d'eau » et aucune pastille prise.
 *
 * La bande se cale UNE fois, à l'ouverture. Après, elle est au doigt : une
 * pastille qui se remesure (nom changé, texte agrandi) ne la fait plus bouger.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { ScrollView } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { DecorSheet } from '../src/components/DecorSheet';
import { useScanStore } from '../src/store/scanStore';

const NOMS = ['Séjour', 'Chambre', 'Salle d’eau', 'Bureau', 'Entrée'];
/** Où commence chaque pastille : cent trente points l'une de l'autre. */
const place = (nom: string) => NOMS.indexOf(nom) * 130;

let t: TestRenderer.ReactTestRenderer;
let defile: jest.Mock;

const feuille = (visible: boolean, piece: string | null) => (
  <DecorSheet visible={visible} onClose={jest.fn()} pieceInitiale={piece} />
);
const pastille = (nom: string) =>
  t.root.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function', { deep: false })[0];
const bande = () =>
  t.root.findAllByType(ScrollView).find((n) => n.props.horizontal && n.findAll((m) => m.props.accessibilityLabel === 'Séjour').length > 0)!;
/** Le système annonce la place des pastilles, et l'on compte les défilements. */
const mesurer = (noms = NOMS) => {
  (bande().instance as { scrollTo: unknown }).scrollTo = defile;
  act(() => {
    for (const n of noms) {
      pastille(n).props.onLayout?.({ nativeEvent: { layout: { x: place(n), y: 4, width: 120, height: 40 } } });
    }
  });
};

beforeEach(() => {
  jest.useFakeTimers();
  defile = jest.fn();
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({
      screen: 'result',
      rooms: NOMS.map((name) => ({ id: name, name, floor: null })) as never,
    });
  });
});
afterEach(() => {
  act(() => t.unmount());
  jest.useRealTimers();
});

const ouvrir = (piece: string | null) => {
  act(() => {
    t = TestRenderer.create(feuille(false, piece));
  });
  act(() => t.update(feuille(true, piece)));
};

it('ouverte sur une pièce lointaine, la bande l’amène en vue, sans animation', () => {
  ouvrir('Bureau');
  mesurer();
  expect(defile).toHaveBeenCalledTimes(1);
  const { x, animated } = defile.mock.calls[0][0];
  expect(animated).toBe(false);
  // Toute la pastille est à l'écran, et un bout de la précédente la devance :
  // on voit qu'il y a des pièces des deux côtés.
  expect(x).toBeLessThan(place('Bureau'));
  expect(x).toBeGreaterThan(place('Salle d’eau'));
});

it('une seule fois : une pastille remesurée, ou touchée, ne fait plus rien bouger', () => {
  ouvrir('Bureau');
  mesurer();
  mesurer();
  act(() => pastille('Entrée').props.onPress());
  mesurer();
  expect(defile).toHaveBeenCalledTimes(1);
});

it('un doigt déjà posé sur la bande la garde', () => {
  ouvrir('Bureau');
  act(() => bande().props.onTouchStart({ nativeEvent: {} }));
  mesurer();
  expect(defile).not.toHaveBeenCalled();
});

it('rouverte sur une autre pièce, elle se cale de nouveau', () => {
  ouvrir('Bureau');
  mesurer();
  act(() => t.update(feuille(false, 'Bureau')));
  act(() => jest.advanceTimersByTime(1000));
  act(() => t.update(feuille(true, 'Entrée')));
  mesurer();
  expect(defile).toHaveBeenCalledTimes(2);
  expect(defile.mock.calls[1][0].x).toBeGreaterThan(place('Bureau'));
});

it('sans pièce demandée, la bande reste au début', () => {
  ouvrir(null);
  mesurer();
  expect(defile).not.toHaveBeenCalled();
});
