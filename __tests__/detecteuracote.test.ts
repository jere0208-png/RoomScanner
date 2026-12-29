/**
 * LE DÉTECTEUR DE FUMÉE NE TOMBE PLUS SUR LE LUMINAIRE — testeur « électricien »
 * du tour 1. « Corriger » le posait exactement au centre de la pièce, là où le
 * point lumineux est déjà : deux symboles l'un sur l'autre, illisibles, et
 * l'appui n'en prenait qu'un.
 */
import type { CeilingFixture } from '../src/geometry/ceiling';
import { corrigerConstat, type ContexteCorrection } from '../src/geometry/auto';
import type { Pt } from '../src/geometry/floorplan';

const dcl = (id: string, at: Pt): CeilingFixture => ({ id, kind: 'dcl', roomId: 'c', at });
function poser(largeur: number, profondeur: number, ceiling: CeilingFixture[]): Pt {
  const centre = { x: largeur / 2, z: profondeur / 2 };
  const ctx: ContexteCorrection = {
    rooms: [
      {
        id: 'c',
        name: 'Dégagement',
        area: largeur * profondeur,
        wallIds: [],
        outline: [
          { x: 0, z: 0 },
          { x: largeur, z: 0 },
          { x: largeur, z: profondeur },
          { x: 0, z: profondeur },
        ],
        interieur: centre,
      },
    ],
    walls: [],
    openings: [],
    objects: [],
    fixtures: [],
    ceiling,
    id: (p) => p,
  };
  return corrigerConstat({ type: 'plafond', kind: 'daaf', label: 'Poser le détecteur' }, undefined, ctx)!.ceiling[0].at;
}
const ecart = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);

it('le centre est pris : il se pose à un demi-mètre, dans la pièce', () => {
  const p = poser(4, 3, [dcl('l', { x: 2, z: 1.5 })]);
  expect(ecart(p, { x: 2, z: 1.5 })).toBeCloseTo(0.5, 5);
});

it('dans un couloir de 90 cm, il reste dans le couloir', () => {
  // Les deux sens : le premier essai tombe une fois dans le mur.
  for (const [l, h] of [[0.9, 5], [5, 0.9]]) {
    const p = poser(l, h, [dcl('l', { x: l / 2, z: h / 2 })]);
    expect(ecart(p, { x: l / 2, z: h / 2 })).toBeCloseTo(0.5, 5);
    expect(p.x > 0 && p.x < l && p.z > 0 && p.z < h).toBe(true);
  }
});

it('le centre est libre : il y reste', () => {
  expect(poser(4, 3, [])).toEqual({ x: 2, z: 1.5 });
  expect(poser(4, 3, [dcl('l', { x: 0.8, z: 0.8 })])).toEqual({ x: 2, z: 1.5 });
});
