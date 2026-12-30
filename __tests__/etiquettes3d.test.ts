/** Les étiquettes de surface de la maquette : dans leur pièce, jamais l'une sur l'autre. */
import { rangerLesEtiquettes, type Etiquette3D } from '../src/ui/etiquettes3d';

const piece = (x0: number, y0: number, x1: number, y1: number, w: number, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2): Etiquette3D => ({
  x: cx,
  y: cy,
  w,
  h: 38,
  contour: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }],
});
const seTouchent = (a: Etiquette3D, b: Etiquette3D, p: { x: number; y: number }, q: { x: number; y: number }) =>
  Math.abs(p.x - q.x) < (a.w + b.w) / 2 && Math.abs(p.y - q.y) < (a.h + b.h) / 2;

describe('les étiquettes de la maquette', () => {
  it('au centre quand rien ne gêne', () => {
    expect(rangerLesEtiquettes([piece(0, 0, 200, 100, 80)])).toEqual([{ x: 100, y: 50, court: false }]);
  });
  it('collée à un mur, elle revient dans sa pièce', () => {
    const [p] = rangerLesEtiquettes([piece(100, 0, 220, 90, 80, 120, 45)]);
    expect(p!.x - 40).toBeGreaterThanOrEqual(100);
  });
  it('deux pièces voisines : jamais l’une sur l’autre', () => {
    const e = [piece(0, 0, 90, 90, 50, 75, 45), piece(92, 0, 200, 90, 80, 110, 45)];
    const [p, q] = rangerLesEtiquettes(e);
    expect(seTouchent(e[0], e[1], p!, q!)).toBe(false);
  });
  it('trop grande pour sa pièce, elle reste près de son centre', () => {
    const [p] = rangerLesEtiquettes([piece(0, 0, 40, 30, 80)]);
    expect(Math.hypot(p!.x - 20, p!.y - 15)).toBeLessThan(10);
  });
});
