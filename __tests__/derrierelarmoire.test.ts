/**
 * UN TABLEAU POSÉ DERRIÈRE L'ARMOIRE ne se voit pas (essai au banc, 02/01/2027).
 */
import { cacheSonMur, premierePlace, type FaceDePose, type Repere } from '../src/geometry/poserAuMur';

it('un tableau ne se propose pas derrière l’armoire qui laisse un vide au mur', () => {
  const face: FaceDePose = { mur: 'm', murs: ['m'], A: { x: 0, z: 0 }, ux: 1, uz: 0, nx: 0, nz: 1, len: 3, plafond: [{ x: 0, h: 2.5 }, { x: 3, h: 2.5 }] };
  const armoire: Repere = { id: 'a', nom: 'armoire', genre: 'meuble', x0: 0, x1: 0.6, y0: 0, y1: 2, z0: 0.24, z1: 1.24 };
  const tableau = { w: 0.8, h: 0.6, d: 0.03 };
  const voulu = { x: 0.5, y: 1.25 };
  // L'ancien code : il y entrait, caché.
  expect(premierePlace(face, tableau, voulu, [armoire]).pose!.x).toBeLessThan(0.6);
  expect(premierePlace(face, tableau, voulu, cacheSonMur([armoire])).pose!.x).toBeGreaterThanOrEqual(1);
  // Un canapé bas ne cache rien : le tableau va au-dessus.
  const canape = { ...armoire, y1: 0.85, x1: 2 };
  expect(cacheSonMur([canape])).toEqual([canape]);
});
