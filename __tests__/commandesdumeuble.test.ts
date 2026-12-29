/**
 * LES BOUTONS DU MEUBLE CHOISI RESTENT À L'ÉCRAN, ET DEVANT LUI.
 *
 * Vu au banc d'essai : un lit contre le mur de droite, sa croix rouge était
 * coupée par le bord de l'écran. Et le plan passant sous l'en-tête, un meuble
 * du haut y aurait caché toute sa rangée. Avant cela, la rangée bornée au
 * cadre restait plantée sur UN AUTRE meuble : elle ne se détache plus.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { placeDesCommandes } from '../src/components/FloorplanEditor';

const TOILE = { w: 390, h: 844 };
const MARGES = { haut: 117, bas: 152 };
const BOITE = { hw: 40, hh: 30 };
const L = 168;
const place = (x: number, y: number, boite = BOITE) => placeDesCommandes({ x, y }, boite, L, 26, TOILE, MARGES);

it('au milieu : au-dessus du meuble, centrée sur lui', () => {
  expect(place(195, 400)).toEqual({ bx: 195 - 84, by: 400 - 30 - 26 });
});

it('contre un bord : entière à l’écran', () => {
  const droite = place(330, 400);
  expect(droite.bx + L + 17).toBeLessThanOrEqual(TOILE.w);
  const gauche = place(40, 400);
  expect(gauche.bx - 17).toBeGreaterThanOrEqual(0);
});

it('meuble presque sorti : la rangée le suit au lieu de rester plantée à l’écran', () => {
  const { bx } = place(420, 400);
  expect(bx).toBeLessThanOrEqual(420);
  expect(bx + L).toBeGreaterThanOrEqual(420);
});

it('sous l’en-tête : la rangée passe sous le meuble', () => {
  expect(place(195, 150).by).toBe(150 + 30 + 26);
});

it('meuble agrandi qui remplit la vue : elle se pose sur lui, entre l’en-tête et la barre', () => {
  const { by } = place(195, 400, { hw: 180, hh: 400 });
  expect(by).toBeGreaterThanOrEqual(MARGES.haut);
  expect(by).toBeLessThanOrEqual(TOILE.h - MARGES.bas);
});
