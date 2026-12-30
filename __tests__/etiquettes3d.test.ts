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
    expect(Math.hypot(p!.x - 20, p!.y - 15)).toBeLessThan(15);
  });
  it('son centre ne quitte jamais sa pièce, même quand une cote la chasse', () => {
    // Une pièce aplatie par l'inclinaison, une cote en travers : dehors, il y aurait toute la place.
    const e = piece(100, 100, 170, 118, 80);
    const cotes = Array.from({ length: 12 }, (_, i) => ({ x: 95 + i * 8, y: 112, w: 12, h: 12 }));
    const [p] = rangerLesEtiquettes([e], cotes, 22);
    if (p) {
      expect(p.x).toBeGreaterThan(100);
      expect(p.x).toBeLessThan(170);
      expect(p.y).toBeGreaterThan(100);
      expect(p.y).toBeLessThan(118);
    } else expect(p).toBeNull();
  });
  it('plutôt tous les noms sans surface qu’une pièce sans nom', () => {
    // Deux pièces basses l'une sous l'autre : deux étiquettes entières ne tiennent pas.
    const l = [piece(0, 0, 120, 30, 70), piece(0, 30, 120, 58, 70)];
    const p = rangerLesEtiquettes(l, [], 22);
    expect(p.every((x) => x !== null)).toBe(true);
    expect(p.some((x) => x!.court)).toBe(true);
  });
});
