/**
 * UNE PRISE À CÔTÉ D'UN INTERRUPTEUR, FACE AU MUR — choix voté le 2/01/2027 :
 * chacun sa plaque. Posées l'une contre l'autre, elles ne pouvaient plus grandir
 * et se dessinaient à leur vraie taille, sept points : illisibles. Elles
 * grandissent ensemble, comme une plaque de deux.
 */
import { dessinDesAppareils, type AppareilVu } from '../src/geometry/tailleDesAppareils';

const ECHELLE = 86;
const plaque = (xEnMetres: number, y = 300, w = 8.2): AppareilVu => ({ x: xEnMetres * ECHELLE, y, w, h: 8.2, cote: 8.2 });
const bords = (v: AppareilVu, d: { x: number; k: number }) => [d.x - (v.w * d.k) / 200, d.x + (v.w * d.k) / 200];

it.each([2, 3])('%i plaques l’une contre l’autre se lisent, sans se recouvrir, dans leur ordre', (n) => {
  const vus = Array.from({ length: n }, (_, i) => plaque(1 + i * 0.085));
  const d = dessinDesAppareils(vus, ECHELLE, 32);
  vus.forEach((v, i) => {
    expect((v.h * d[i].k) / 100).toBeCloseTo(32);
    if (i > 0) expect(bords(v, d[i])[0]).toBeGreaterThan(bords(vus[i - 1], d[i - 1])[1]);
  });
  // Autour du milieu qu'elles ont au mur.
  expect((d[0].x + d[n - 1].x) / 2).toBeCloseTo((vus[0].x + vus[n - 1].x) / 2);
});

it('jamais sur une troisième, un peu plus loin', () => {
  const vus = [plaque(1), plaque(1.085), plaque(1.4)];
  const d = dessinDesAppareils(vus, ECHELLE, 32);
  expect(bords(vus[2], d[2])[0]).toBeGreaterThanOrEqual(bords(vus[1], d[1])[1]);
});

it('les autres ne bougent pas : écartées, l’une au-dessus de l’autre, ou plus larges qu’une plaque de quatre', () => {
  for (const vus of [[plaque(1), plaque(1.6)], [plaque(1, 300), plaque(1, 292)], [plaque(1, 300, 22.4), plaque(1.23, 300, 22.4)]])
    dessinDesAppareils(vus, ECHELLE, 32).forEach((d, i) => expect(d.x).toBe(vus[i].x));
});
