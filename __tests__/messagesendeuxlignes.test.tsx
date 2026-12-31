/**
 * UN MESSAGE SE LIT EN UN COUP D'ŒIL — il passe trois secondes. Ceux-là
 * faisaient trois lignes sur un écran de 375 points ; la copie d'un plan au nom
 * long en faisait quatre. Deux au plus, et tout ce qu'ils disaient y est.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';

const st = () => useScanStore.getState();
const dit = () => useAstuce.getState().courante?.texte ?? '';
const RECT = [{ x: 0, z: 0 }, { x: 6, z: 0 }, { x: 6, z: 4 }, { x: 0, z: 4 }];
/** La pastille à 375 points, sans bouton : 375 − 28 de marges, moins l'icône, la croix et leurs écarts ; 7 points par lettre. */
const DEUX_LIGNES = Math.floor((2 * (375 - 28 - 21 - 17 - 34 - 20)) / 7);

beforeEach(() => {
  jest.useFakeTimers();
  useAccountStore.setState({ plansUtilises: 0, pro: true, bonusEssais: 0 });
  st().reset();
  useScanStore.setState({ saves: [] });
  st().commencerAuClavier();
  useAstuce.setState({ courante: null, file: [] });
});
afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});

it('une pièce tracée : sa surface, et comment la nommer', () => {
  st().addRoomPolygone(RECT);
  expect(dit()).toMatch(/^Pièce tracée : \d+,\d\d m². Pour la nommer : la coche, puis la pièce\.$/);
  expect(dit().length).toBeLessThanOrEqual(DEUX_LIGNES);
});

it('un plan dupliqué : on dit où l’on est, le nom de l’original n’est pas répété', () => {
  st().addRoomPolygone(RECT);
  st().renameCurrent('Maison des Tilleuls');
  st().commitCurrent();
  useAstuce.setState({ courante: null, file: [] });
  st().saveAsCopy('Maison des Tilleuls');
  expect(dit()).toBe(`Vous êtes dans « ${st().scanName} ». L’original n’a pas bougé.`);
});

it('les autres phrases tiennent aussi, au plus long de leurs comptes', () => {
  const src = (f: string) => readFileSync(join(__dirname, '../src', f), 'utf8');
  for (const [fichier, mots, dit_] of [
    ['screens/HomeScreen.tsx', 'Sans capteur LiDAR ici : dessinez votre plan.', 'Sans capteur LiDAR ici : dessinez votre plan.'],
    ['store/scanStore.ts', 'Pour les nommer : la coche, puis une pièce.', '12 pièces : 142,10 m². Pour les nommer : la coche, puis une pièce.'],
    ['screens/ResultScreen.tsx', '. Pour corriger : touchez-en un.', 'Nature devinée sur 24 murs. Pour corriger : touchez-en un.'],
  ]) {
    expect(src(fichier)).toContain(mots);
    expect(dit_.length).toBeLessThanOrEqual(DEUX_LIGNES);
  }
});
