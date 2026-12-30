/**
 * DES PAGES QUI SE LISENT D'UN COUP D'ŒIL — refus du superviseur du design.
 *
 * Des phrases coupées, des mots seuls à la ligne, et en gros caractères des
 * boutons qui débordaient de leur cadre. Ce qui se corrige une fois pour
 * toutes se garde ici ; les cotes, elles, se mesurent avec
 * `tools/essai-web/controle-design.js`.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import fs from 'fs';
import path from 'path';
import { MESSAGES_EMBARQUES } from '../src/data/nouveautes';
import { consigneDuTrace } from '../src/components/TraceMursBar';

const lire = (f: string) => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8');

it.each(MESSAGES_EMBARQUES.map((m) => [m.titre, m] as const))('« %s » : la liste montre une phrase entière', (_, m) => {
  expect(m.resume).toMatch(/\.$/);
  // Deux lignes à 375 points de large, sans points de suspension.
  expect(m.resume!.length).toBeLessThanOrEqual(60);
});

it('les guillemets de la page Confidentialité ne passent jamais seuls à la ligne', () => {
  const textes = lire('screens/ConfidentialiteScreen.tsx').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  expect(textes).not.toMatch(/« | »/);
});

it('le pas suivant du tracé tient sur deux lignes', () => {
  for (const n of [0, 1, 2, 3, 8]) expect(consigneDuTrace(n).length).toBeLessThanOrEqual(72);
});

it('connexion : la page défile, et les mots des boutons restent dans leur cadre', () => {
  const code = lire('screens/SignInScreen.tsx');
  expect(code).toMatch(/<ScrollView[\s\S]*keyboardShouldPersistTaps="handled"/);
  const mots = code.match(/<Text style=\{s\.btn\w+Texte\}[^>]*>/g)!;
  expect(mots.length).toBeGreaterThanOrEqual(4);
  for (const m of mots) expect(m).toContain('maxFontSizeMultiplier');
});
