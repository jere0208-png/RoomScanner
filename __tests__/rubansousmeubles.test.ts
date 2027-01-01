/**
 * LE RUBAN SOUS LES MEUBLES HAUTS — il se dessinait au plafond en 3D, un mètre
 * au-dessus des meubles sous lesquels on l'avait posé.
 */
import type { ObjectData } from 'react-native-room-scan';
import { buildScene } from '../src/geometry/scene3d';
import { foyersDeLaScene } from '../src/geometry/lumieres';
import { rubanPeripherique, rubanSousLesMeubles } from '../src/geometry/ruban';

const mur = (id: string, ax: number, az: number, bx: number, bz: number) => ({
  id, type: 'wall' as const, a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, parentId: null, roomId: 'r1',
});
const MURS = [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0)];
const CONTOUR = [{ x: 0.05, z: 0.05 }, { x: 3.95, z: 0.05 }, { x: 3.95, z: 2.95 }, { x: 0.05, z: 2.95 }];
const PAL = new Proxy({}, { get: () => '#CCCCCC' }) as never;

/** Un meuble haut de 70 cm de haut, adossé au mur nord, son dessous à `dessous` du sol. */
const meuble = (id: string, x: number, dessous: number, plus: object = {}): ObjectData => {
  const t = [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, x, dessous + 0.35, 0.05 + 0.18, 1];
  return { id, category: 'storage', modele: 'meubleHaut80', width: 0.8, depth: 0.35, height: 0.7, transform: t, roomId: 'r1', ...plus } as never;
};
const scene = (objets: ObjectData[], trace: { x: number; z: number }[], plus: object = {}) =>
  buildScene(MURS as never, [], objets, {
    palette: PAL,
    rooms: [{ id: 'r1', name: 'Cuisine', color: '#fff', level: 0, wallIds: MURS.map((m) => m.id) }] as never,
    ceiling: [{ id: 'led', kind: 'led', roomId: 'r1', at: trace[0], trace, ...plus }] as never,
  });
const poseDe = (s: ReturnType<typeof scene>) => s.appareils!.find((a) => a.id === 'cl-led')!;
const SOUS = rubanSousLesMeubles(CONTOUR, [{ cx: 1, cz: 0.23, width: 0.8, depth: 0.35, yaw: 0 }, { cx: 1.8, cz: 0.23, width: 0.8, depth: 0.35, yaw: 0 }], { x: 1, z: 1 })!;

describe('le ruban posé sous les meubles hauts', () => {
  it('se dessine contre leur dessous, et sa lumière en part', () => {
    const s = scene([meuble('a', 1, 1.45), meuble('b', 1.8, 1.45)], SOUS);
    expect(poseDe(s).y).toBeCloseTo(1.45, 2);
    const bandes = s.faces.filter((f) => f.ownerId === 'cl-led').flatMap((f) => f.pts.map((p) => p.y));
    expect(Math.max(...bandes)).toBeLessThanOrEqual(1.45);
    for (const f of foyersDeLaScene([poseDe(s)])) expect(f.y).toBeLessThan(1.45);
  });

  it('suit le meuble qu’on remonte', () => {
    expect(poseDe(scene([meuble('a', 1, 1.6), meuble('b', 1.8, 1.6)], SOUS)).y).toBeCloseTo(1.6, 2);
  });

  it('un rangement relevé compte aussi, et un petit meuble plus haut ne le fait pas monter', () => {
    const releve = meuble('a', 1, 1.5, { modele: undefined });
    expect(poseDe(scene([releve, meuble('b', 1.8, 1.5)], SOUS)).y).toBeCloseTo(1.5, 1);
    const long = [SOUS[0], { x: SOUS[0].x + (SOUS[1].x > SOUS[0].x ? 2 : -2), z: SOUS[0].z }];
    expect(poseDe(scene([meuble('a', 1, 1.45), meuble('b', 1.8, 1.45), meuble('c', 2.4, 1.9, { width: 0.4 })], long)).y).toBeCloseTo(1.45, 2);
  });

  it('une corniche, un ruban de rideaux ou un meuble retiré : au plafond', () => {
    const hauts = [meuble('a', 1, 1.45), meuble('b', 1.8, 1.45)];
    expect(poseDe(scene(hauts, rubanPeripherique(CONTOUR, 0.1)!, { ferme: true })).y).toBeCloseTo(2.5, 6);
    expect(poseDe(scene(hauts, [{ x: 0.1, z: 2.9 }, { x: 3.9, z: 2.9 }])).y).toBeCloseTo(2.5, 6);
    expect(poseDe(scene([], SOUS)).y).toBeCloseTo(2.5, 6);
  });
});
