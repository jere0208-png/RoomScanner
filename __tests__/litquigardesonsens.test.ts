/**
 * LE LIT GARDE SON SENS, ET SES CHEVETS.
 *
 * Constat (02/01/2027) : la cloison du séjour de l'exemple avancée de quarante
 * centimètres poussait l'armoire contre le pied du lit, qui partait d'un quart
 * de tour contre l'autre mur. Les chevets restaient, sans un mot.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const pose = (bout: string) => st().objects.filter((o) => o.id.startsWith(`exemple-${bout}`)).map((o) => o.transform);

it.each([0.1, 0.2, 0.3, 0.4, 0.5])('la cloison avance de %f m : même sens, et les chevets à la même place du lit', (d) => {
  st().ouvrirExemple();
  const [[lit], chevets] = [pose('lit140'), pose('chevet')];
  const avant = JSON.stringify(st().objects);
  st().moveWall('refend', d, 0);
  const [[lit1], chevets1] = [pose('lit140'), pose('chevet')];
  expect(chevets1).toHaveLength(2);
  expect([lit1[0], lit1[2]]).toEqual([lit[0], lit[2]]);
  chevets1.forEach((c, i) => {
    expect(c[12] - lit1[12]).toBeCloseTo(chevets[i][12] - lit[12], 3);
    expect(c[14] - lit1[14]).toBeCloseTo(chevets[i][14] - lit[14], 3);
  });
  st().undo();
  expect(JSON.stringify(st().objects)).toBe(avant);
});
