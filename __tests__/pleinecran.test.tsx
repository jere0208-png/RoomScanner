/**
 * LE PLAN OCCUPE TOUT L'ÉCRAN, l'habillage est posé dessus : ce qui s'ouvre
 * sur le plan ne passe ni sous l'en-tête ni sous la barre, et ce qu'on doit
 * toucher n'est pas caché par la phrase qui le demande (tour 3, plan 2D).
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { cartoucheHeurte, margesSousLaConsigne } from '../src/components/FloorplanEditor';

describe('« Touchez un mur » ne cache pas le mur', () => {
  const M = { haut: 117, bas: 152 };
  const place = (w: number, d: number, h = 844) =>
    margesSousLaConsigne(M, 56, { w: 390, h }, { minX: 0, maxX: w, minZ: 0, maxZ: d } as never, 1000);
  it('un plan en hauteur descend sous la consigne', () => {
    expect(place(4, 9)).toEqual({ haut: 173, bas: 152 });
  });
  it('un plan en largeur, déjà dégagé, ne bouge pas', () => {
    expect(place(8, 6)).toBe(M);
  });
  it('un écran trop bas garde son cadrage', () => {
    expect(place(4, 9, 600)).toBe(M);
  });
});

describe('l’étiquette d’une pièce sur un plan tourné', () => {
  // Une étiquette de 2 m sur 0,6 ; un meuble de 40 cm à 80 cm au sud.
  const meuble = [{ x: 0, z: 0.8, rx: 0.2, rz: 0.2 }];
  it('plan droit : le meuble est dessous, elle ne le touche pas', () => {
    expect(cartoucheHeurte({ x: 0, z: 0 }, 1, 0.3, meuble)).toBe(false);
  });
  it('un quart de tour : la longueur de l’étiquette tombe dessus', () => {
    expect(cartoucheHeurte({ x: 0, z: 0 }, 1, 0.3, meuble, Math.PI / 2)).toBe(true);
    expect(cartoucheHeurte({ x: 0, z: 0 }, 1, 0.3, [{ x: 0.8, z: 0, rx: 0.2, rz: 0.2 }], Math.PI / 2)).toBe(false);
  });
  it('de biais : dans l’angle de l’étiquette, sans la toucher', () => {
    // Écran = plan tourné de 45° : ce meuble est à 1,2 m sous l'étiquette.
    const d = 1.2 / Math.SQRT2;
    expect(cartoucheHeurte({ x: 0, z: 0 }, 1, 0.3, [{ x: d, z: d, rx: 0.2, rz: 0.2 }], Math.PI / 4)).toBe(false);
    expect(cartoucheHeurte({ x: 0, z: 0 }, 1, 0.3, [{ x: d, z: -d, rx: 0.3, rz: 0.3 }], Math.PI / 4)).toBe(true);
  });
});
