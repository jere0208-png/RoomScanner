/**
 * LA COTE TOTALE PASSE AU LARGE DU BALCON — constat du 02/01/2027 : hors
 * Édition, celle de la hauteur traversait le balcon et rayait son nom.
 */
import { horsToutDuPlan, RECUL_TOTAL } from '../src/geometry/horsTout';
import type { Pt } from '../src/geometry/floorplan';

const LOGEMENT: Pt[] = [{ x: 0, z: 0 }, { x: 8, z: 0 }, { x: 8, z: 6 }, { x: 0, z: 6 }];
const boite = (x0: number, z0: number, x1: number, z1: number): Pt[] => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
const E = 30;
const tourne = (p: Pt, a: number): Pt => ({ x: p.x * Math.cos(a) - p.z * Math.sin(a), z: p.x * Math.sin(a) + p.z * Math.cos(a) });
const ecran = (p: Pt) => ({ x: p.x * E, y: p.z * E });

it.each([
  ['à gauche', boite(-3, 2, 0, 3.4), 'profondeur'],
  ['en bas', boite(2, 6, 5, 7.4), 'largeur'],
  ['en bas à gauche, débordant du coin', boite(-1.4, 4, 0, 7), 'profondeur'],
] as const)('balcon %s : la ligne passe au-delà, à sa distance habituelle', (_, balcon, cle) => {
  for (const a of [0, 0.3, -0.2]) {
    const t = (p: Pt) => tourne(p, a);
    const sans = horsToutDuPlan([LOGEMENT.map(t)], a, ecran);
    const avec = horsToutDuPlan([LOGEMENT.map(t)], a, ecran, balcon.map(t));
    // Les longueurs ne bougent pas : le balcon n'est pas le logement.
    avec.forEach((c, i) => expect(c.longueur).toBeCloseTo(sans[i].longueur, 6));
    const l = avec.find((c) => c.cle === cle)!;
    const n = { x: -(l.b.y - l.a.y), y: l.b.x - l.a.x };
    const k = Math.hypot(n.x, n.y);
    const loin = (p: { x: number; y: number }) => ((p.x - l.a.x) * n.x + (p.y - l.a.y) * n.y) / k;
    // Compté du côté du logement : un balcon que la ligne traverse a un bout derrière elle, en négatif.
    const cote = Math.sign(loin(ecran(t({ x: 4, z: 3 }))));
    const ecarts = balcon.map(t).map(ecran).map((p) => cote * loin(p));
    expect(Math.min(...ecarts)).toBeCloseTo(RECUL_TOTAL, 3);
    // Celle que le balcon ne gêne pas reste où elle était.
    const autre = avec.find((c) => c.cle !== cle)!;
    if (!/coin/.test(_)) expect(autre).toEqual(sans.find((c) => c.cle !== cle));
  }
});

it('un balcon de l’autre côté ne pousse rien', () => {
  expect(horsToutDuPlan([LOGEMENT], 0, ecran, boite(8, 1, 11, 2.4))).toEqual(horsToutDuPlan([LOGEMENT], 0, ecran));
});
