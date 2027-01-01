/**
 * EN SOMBRE, LE BLANC SE LIT SUR LES BOUTONS — choix du patron, 31/12/2026.
 * « Commencer le scan » faisait 3,98 pour 4,5 visés, et 3,00 en Graphite : les
 * quatre teintes de boutons du thème sombre descendent d'un cran. Le clair ne
 * bouge pas.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { dark, light, SURFACE_BOUTON_SOMBRE } from '../src/theme';
import { ACCENTS, paletteTeintee } from '../src/ui/accents';

const clarte = (hex: string) => {
  const [r, v, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
};
const contraste = (a: string, b: string) => {
  const [x, y] = [clarte(a), clarte(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const SOMBRES = ACCENTS.map((a) => [a.nom, paletteTeintee(dark, a.cle, 'sombre')] as const);

it.each(SOMBRES)('%s : blanc sur le bouton, et le bouton sur du blanc, à 4,5', (_nom, p) => {
  expect(contraste('#FFFFFF', p.blue)).toBeGreaterThanOrEqual(4.5);
  expect(contraste('#FFFFFF', p.blueDark)).toBeGreaterThanOrEqual(4.5);
});
it.each(SOMBRES)('%s : le cran foncé reste nettement plus foncé que le bouton', (_nom, p) => {
  expect(contraste(p.blue, p.blueDark)).toBeGreaterThan(1.15);
});
it.each(SOMBRES)('%s : ses icônes et ses traits se voient encore sur les fonds sombres (3 au moins)', (_nom, p) => {
  for (const fond of [p.bg, p.surface, p.surfaceSunken, p.blueSoft]) expect([fond, contraste(p.blue, fond) >= 3]).toEqual([fond, true]);
});
/** Le mot du bandeau de fête (`AstuceHote`) est posé sur du BLANC, en sombre aussi : `bleuTexte`, clair, y tomberait à 2,2. */
it.each(ACCENTS.flatMap((a) => [[a.nom, 'clair', paletteTeintee(light, a.cle, 'clair')], [a.nom, 'sombre', paletteTeintee(dark, a.cle, 'sombre')]] as const))(
  '%s, %s : le mot de la fête tient 4,5 sur son bouton blanc', (_nom, _mode, p) => {
    expect(contraste(p.blue, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  },
);
it('le clair n’a pas bougé', () => {
  expect(ACCENTS.map((a) => a.clair.blue)).toEqual(['#1F5BFF', '#5A4CF0', '#9A3FA8', '#39424F']);
  expect(light.blue).toBe('#1F5BFF');
  expect(SURFACE_BOUTON_SOMBRE).toBe('#232B37');
});
