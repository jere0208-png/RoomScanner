/**
 * « ANNULER », PUIS LE MÊME GESTE AUSSITÔT — relevé du testeur
 * « robustesse » : une note posée, un meuble levé, « Annuler », le même meuble
 * levé encore, le tout en une demi-seconde. Le second geste se fondait dans
 * celui qu'on venait d'annuler : « Annuler » défaisait alors la note avec, et
 * « Rétablir » restait allumé sur un avenir qui n'existait plus.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const hauteur = () => st().objects[0].height;

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  st().reset();
  st().ouvrirExemple();
});

const monter = (h: number) => st().setObjectHeight(st().objects[0].id, h);

it('après « Annuler », le même geste est un geste de plus', () => {
  const depart = hauteur();
  const notes = st().notes.length;
  st().addNote('gaine', { x: 1, z: 1 });
  monter(1.1);
  st().undo();
  expect(hauteur()).toBe(depart);
  monter(1.2);
  // Un geste neuf ferme l'avenir.
  expect(st().canRedo).toBe(false);
  st().undo();
  expect(hauteur()).toBe(depart);
  expect(st().notes).toHaveLength(notes + 1);
});

it('après « Rétablir » aussi', () => {
  monter(1.1);
  st().undo();
  st().redo();
  monter(1.2);
  st().undo();
  expect(hauteur()).toBe(1.1);
});

it('mais un geste continu ne fait toujours qu’un « Annuler »', () => {
  const depart = hauteur();
  for (let i = 1; i <= 5; i++) monter(1 + i / 10);
  st().undo();
  expect(hauteur()).toBe(depart);
});
