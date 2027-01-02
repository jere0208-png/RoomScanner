/**
 * RÉUNIR CINQ PIÈCES compare chaque contour à tous les autres, et la plupart sont à
 * l'autre bout du logement. On sondait pourtant tout le rectangle qui les contient
 * tous les deux, un point tous les dix centimètres, pour trouver zéro.
 */
jest.mock('../src/geometry/appearance', () => {
  const vrai = jest.requireActual('../src/geometry/appearance');
  return { ...vrai, pointInPolygon: jest.fn(vrai.pointInPolygon) };
});

import { pointInPolygon } from '../src/geometry/appearance';
import type { Pt } from '../src/geometry/floorplan';
import { partage } from '../src/geometry/reunionSure';

const sondes = pointInPolygon as jest.Mock;

describe('deux pièces loin l’une de l’autre ne partagent rien', () => {
  const carre = (x: number, z: number, c = 3): Pt[] => [{ x, z }, { x: x + c, z }, { x: x + c, z: z + c }, { x, z: z + c }];
  test('zéro, sans sonder un point', () => {
    for (const b of [carre(3.2, 0), carre(-4, 0), carre(0, 9), carre(0, -3.1)]) {
      sondes.mockClear();
      expect(partage(carre(0, 0), b)).toEqual({ a: 0, b: 0, union: 0 });
      expect(sondes).not.toHaveBeenCalled();
    }
  });
  test('celles qui se touchent ou se recouvrent se comptent comme avant', () => {
    expect(partage(carre(0, 0), carre(3, 0)).union).toBe(0);
    expect(partage(carre(0, 0), carre(1.5, 0)).a).toBeCloseTo(0.5, 2);
    expect(partage(carre(0, 0), carre(1, 1, 1))).toMatchObject({ b: 1 });
    expect(partage(carre(0, 0), carre(1, 1, 1)).a).toBeCloseTo(1 / 9, 2);
  });
});
