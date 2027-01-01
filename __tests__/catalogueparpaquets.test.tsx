/**
 * LE CATALOGUE NE SE MONTE JAMAIS D'UN BLOC — banc du 01/01/2027 : effacer une recherche
 * remontait deux cent soixante-dix tuiles dans la même image, 80 ms sous le doigt.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const feuille = (quete: string, famille: string | null = null) => <FurnitureSheet visible quete={quete} onQuete={() => {}} onClose={() => {}} onPick={() => {}} familleConseillee={famille} />;
const tuiles = (t: TestRenderer.ReactTestRenderer) => t.root.findAll((n) => typeof n.type === 'string' && / sur .* mètres$/.test(n.props.accessibilityLabel ?? '')).map((n) => n.props.accessibilityLabel as string);
const passer = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
/** Combien de tuiles neuves en un rendu, au plus, jusqu'à la liste entière. */
function suivre(t: TestRenderer.ReactTestRenderer, faire: () => void) {
  let avant = new Set(tuiles(t));
  let pire = 0;
  const voir = () => {
    const ici = tuiles(t);
    pire = Math.max(pire, ici.filter((n) => !avant.has(n)).length);
    avant = new Set(ici);
  };
  act(faire);
  voir();
  for (let i = 0; i < 40; i++) { passer(100); voir(); }
  return pire;
}
const finir = () => { for (let i = 0; i < 40; i++) passer(100); };

let t!: TestRenderer.ReactTestRenderer;
beforeEach(() => act(() => { t = TestRenderer.create(feuille('')); }));
afterEach(() => act(() => t.unmount()));

it('ouvert, cherché, effacé, une autre famille : jamais plus d’un paquet à la fois, et tout y est', () => {
  finir();
  const tout = tuiles(t);
  expect(tout.length).toBeGreaterThan(200);
  for (const q of ['c', 'ca', 'canap']) suivre(t, () => t.update(feuille(q)));
  const trouves = tuiles(t);
  expect(trouves.length).toBeGreaterThan(5);
  expect(suivre(t, () => t.update(feuille('')))).toBeLessThanOrEqual(24);
  expect(tuiles(t)).toEqual(tout);
  const famille = (nom: string) => t.root.findAll((n) => n.props.accessibilityLabel === `Famille ${nom}` && !!n.props.onPress)[0].props.onPress();
  for (const nom of ['Séjour', 'Cuisine', 'Tout']) expect(suivre(t, () => famille(nom))).toBeLessThanOrEqual(24);
  expect(tuiles(t)).toEqual(tout);
});

it('une recherche qu’on précise garde ses tuiles : rien ne disparaît pour revenir', () => {
  finir();
  act(() => t.update(feuille('ta')));
  const large = tuiles(t);
  expect(large.length).toBeGreaterThan(24);
  act(() => t.update(feuille('tab')));
  expect(tuiles(t).length).toBeGreaterThan(24);
  expect(tuiles(t).every((n) => large.includes(n))).toBe(true);
});
