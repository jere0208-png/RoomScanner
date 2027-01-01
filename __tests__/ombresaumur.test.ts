/** L'OMBRE DES MEUBLES SUR LEUR MUR : voir `ombresAuMur`. */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { detectRooms, splitAtJunctions, weldCorners, type WallSeg } from '../src/geometry/floorplan';
import { maillageDesMeubles, type GroupeLocal } from '../src/geometry/modeles3d';
import { buildScene } from '../src/geometry/scene3d';
import { MAQUETTE, plinthesDesPieces } from '../src/ui/maquette';

const mur = (id: string, ax: number, az: number, bx: number, bz: number) =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
const CARRE = [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0)];
/** Un meuble dos au mur du nord (`x`), ou en `z` ; `bas` : la hauteur de son dessous. */
const meuble = (category: string, x: number, bas: number, w: number, d: number, h: number, z = d / 2 + 0.01, plus: object = {}) => ({
  id: `${category}-${x}-${bas}`, category, width: w, depth: d, height: h,
  transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, bas + h / 2, z, 1], ...plus,
});

function monter(objets: unknown[], baies: WallSeg[] = [], murs: WallSeg[] = CARRE) {
  const walls = splitAtJunctions(weldCorners(murs));
  const rooms = detectRooms(walls).map((r, i) => ({ id: `p${i}`, name: 'Séjour', wallIds: r.wallIds }));
  const scene = buildScene(walls, baies, objets as never, {
    palette: MAQUETTE, showSurfaces: true, showSol: true, rooms: rooms as never, plinthes: plinthesDesPieces(rooms),
  });
  return { scene, ombres: (scene.ouvrages ?? []).filter((g) => g.mat === 'ombre') };
}
interface Point { x: number; y: number; z: number; f: number }
const cases = (g?: GroupeLocal): Point[][] => {
  const out: Point[][] = [];
  const v = g?.v ?? [];
  for (let k = 0; k < v.length; k += 32) out.push([0, 1, 2, 3].map((j) => ({ x: v[k + j * 8], y: v[k + j * 8 + 1], z: v[k + j * 8 + 2], f: (1 - v[k + j * 8 + 6]) * 8 })));
  return out;
};
const etendue = (c: Point[], a: 'x' | 'y') => [Math.min(...c.map((p) => p[a])), Math.max(...c.map((p) => p[a]))];
/** Les cases du mur du nord qui contiennent ce point. */
const en = (g: GroupeLocal | undefined, x: number, y: number) =>
  cases(g).filter((c) => c.every((p) => p.z < 0.2) && etendue(c, 'x')[0] < x && etendue(c, 'x')[1] > x && etendue(c, 'y')[0] < y && etendue(c, 'y')[1] > y);

const HAUT = meuble('storage', 2, 1.4, 1, 0.35, 0.7);

describe("L'ombre des meubles sur leur mur", () => {
  it('un meuble haut : sombre juste dessous, éteinte plus bas, et pas de trou clair derrière lui', () => {
    const { ombres } = monter([HAUT]);
    expect(ombres).toHaveLength(1);
    const dessous = en(ombres[0], 2, 1.35);
    expect(dessous).toHaveLength(1);
    const [bas, , , haut] = dessous[0];
    expect(haut.f).toBeGreaterThan(0.6);
    expect(bas.f).toBeLessThan(0.01);
    expect(haut.y).toBeCloseTo(1.4, 3);
    expect(en(ombres[0], 2, 1.75)).toHaveLength(1);
    expect(en(ombres[0], 2, 0.8)).toHaveLength(0);
  });

  it('devant le mur, côté pièce, à quelques millimètres', () => {
    for (const c of cases(monter([HAUT]).ombres[0])) for (const p of c) {
      expect(p.z).toBeGreaterThan(0);
      expect(p.z).toBeLessThan(0.12);
    }
  });

  it('une table, une chaise, un meuble loin du mur ou de biais ne lui font pas d’ombre', () => {
    expect(monter([meuble('table', 2, 0, 1.2, 0.8, 0.75)]).ombres).toHaveLength(0);
    expect(monter([meuble('chair', 2, 0, 0.5, 0.5, 0.9)]).ombres).toHaveLength(0);
    expect(monter([meuble('storage', 2, 0, 1, 0.4, 0.9, 1.5)]).ombres).toHaveLength(0);
    const [c, s] = [Math.cos(0.4), Math.sin(0.4)];
    expect(monter([meuble('storage', 2, 0, 1, 0.4, 0.9, 0.45, { transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 2, 0.45, 0.45, 1] })]).ombres).toHaveLength(0);
  });

  it('un lit : son dos monte sur le mur, son côté ne dépasse pas le matelas ; une douche vitrée, rien', () => {
    const lit = (yaw: number) => {
      const [c, s] = [Math.round(Math.cos(yaw)), Math.round(Math.sin(yaw))];
      const z = (c ? 1 : 0.7) + 0.01;
      return meuble('bed', 2, 0, 1.4, 2, 1.1, z, { transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 2, 0.55, z, 1] });
    };
    const plusHaut = (o: unknown) => Math.max(0, ...cases(monter([o]).ombres[0]).filter((c) => c.every((p) => p.z < 0.2)).flat().map((p) => p.y));
    expect(plusHaut(lit(Math.PI))).toBeGreaterThan(1);
    expect(plusHaut(lit(Math.PI / 2))).toBeLessThan(0.7);
    expect(plusHaut(meuble('bathtub', 2, 0, 0.9, 0.9, 2, 0.46, { modele: 'douche' }))).toBe(0);
  });

  it('au raccord de deux murs alignés, l’ombre de côté continue sur le second', () => {
    const coupe = [mur('n1', 0, 0, 2.5, 0), mur('n2', 2.5, 0, 4, 0), ...CARRE.slice(1)];
    expect(en(monter([HAUT], [], coupe).ombres[0], 2.55, 1.75)).toHaveLength(1);
  });

  it('jamais sur une fenêtre', () => {
    const fenetre = { id: 'f', type: 'window', a: { x: 2.55, z: 0 }, b: { x: 3.4, z: 0 }, height: 1.2, yCenter: 1.6 } as WallSeg;
    const { ombres } = monter([HAUT], [fenetre]);
    expect(en(ombres[0], 2.6, 1.8)).toHaveLength(0);
    expect(en(monter([HAUT]).ombres[0], 2.6, 1.8)).toHaveLength(1);
  });

  it('deux meubles voisins : une seule ombre, sans raie claire ni double voile', () => {
    const { ombres } = monter([meuble('storage', 1.5, 1.4, 0.8, 0.35, 0.7), meuble('storage', 2.45, 1.4, 0.8, 0.35, 0.7)]);
    for (let x = 1.15; x < 2.8; x += 0.05) {
      const c = en(ombres[0], x + 0.003, 1.39);
      expect(c).toHaveLength(1);
      expect(Math.min(c[0][2].f, c[0][3].f)).toBeGreaterThan(0.6);
    }
  });

  it('le même appel de dessin que les ombres du sol, et peu de triangles', () => {
    const { scene, ombres } = monter([HAUT, meuble('storage', 1, 0, 0.8, 0.45, 0.9)]);
    const m = maillageDesMeubles(scene.meubles!, scene.ouvrages, true);
    let n = 0;
    for (let k = 0; k < m.length; k += 8 + m[k + 6] * 8 + m[k + 7]) if (m[k] === 9) n++;
    expect(n).toBe(1);
    expect(ombres[0].i.length / 3).toBeLessThan(60);
  });
});
