/** UNE PIÈCE AJOUTÉE S'ACCOLE — avant le 01/01/2027, elle flottait à côté du plan, ou tombait dessus. */
import type { Pt, RoomShape, WallSeg } from '../src/geometry/floorplan';
import { aCote, estLibre, placeALaCloison } from '../src/geometry/placeDePiece';

type Coin = [number, number];
const plan = (pieces: Record<string, Coin[]>, openings: WallSeg[] = []) => {
  const walls: WallSeg[] = [];
  const rooms: RoomShape[] = [];
  const contours = new Map<string, Pt[]>();
  for (const [id, coins] of Object.entries(pieces)) {
    const pts = coins.map(([x, z]) => ({ x, z }));
    const wallIds = pts.map((a, i) => {
      const b = pts[(i + 1) % pts.length];
      const deja = walls.find((w) => Math.hypot(w.a.x - b.x, w.a.z - b.z) < 0.01 && Math.hypot(w.b.x - a.x, w.b.z - a.z) < 0.01);
      if (deja) return deja.id;
      walls.push({ id: `${id}${i}`, type: 'wall', a, b, height: 2.5, yCenter: 1.25, roomId: id, auNu: true });
      return `${id}${i}`;
    });
    rooms.push({ id, name: id, wallIds, floor: null } as RoomShape);
    contours.set(id, pts);
  }
  return { walls, rooms, openings, contours };
};
const rect = (x0: number, z0: number, x1: number, z1: number): Coin[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const baie = (id: string, type: 'door' | 'window', [ax, az, bx, bz]: number[], modele?: string): WallSeg => ({
  id, type, a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2, yCenter: 1, ...(modele ? { modele: modele as never } : {}),
});
const vers = { x: 2.5, z: 2 };
const SEJOUR = rect(0, 0, 5, 4);

describe('à une cloison', () => {
  it('elle touche le séjour sur toute sa largeur, et n’est pas dessus', () => {
    const p = plan({ s: SEJOUR });
    const b = placeALaCloison(p, 3.4, 3, vers)!;
    expect(b.partage).toBeGreaterThan(2.9);
    expect(estLibre(b, p.walls, [...p.contours.values()])).toBe(true);
    expect([b.x1 - b.x0, b.z1 - b.z0].map((v) => +v.toFixed(2))).toEqual([3.4, 3]);
  });

  it('jamais derrière une fenêtre ni la porte d’entrée : trois murs pris, elle va au quatrième', () => {
    const p = plan({ s: SEJOUR }, [
      baie('n', 'window', [1, 0, 4, 0]),
      baie('e', 'window', [5, 1, 5, 3]),
      baie('s', 'door', [2, 4, 3, 4], 'entree'),
    ]);
    expect(placeALaCloison(p, 3.4, 3, vers)!.mur).toBe('s3');
  });

  it('une porte attend derrière un mur : la pièce y va, et la garde', () => {
    const p = plan({ s: SEJOUR }, [baie('p', 'door', [0, 2.8, 0, 3.6])]);
    const b = placeALaCloison(p, 2.4, 2, vers)!;
    expect(b).toMatchObject({ mur: 's3', porte: 'p' });
    expect(b.z0).toBeLessThan(2.8);
    expect(b.z1).toBeGreaterThan(3.6);
  });

  it('un mur à fenêtre se partage encore à côté d’elle', () => {
    const f = [baie('n', 'window', [0.2, 0, 1.2, 0]), baie('e', 'window', [5, 0.2, 5, 3.8]), baie('s', 'window', [0.2, 4, 4.8, 4]), baie('o', 'window', [0, 0.2, 0, 3.8])];
    const b = placeALaCloison(plan({ s: SEJOUR }, f), 3, 2, vers)!;
    expect(b.mur).toBe('s0');
    expect(b.x0).toBeGreaterThan(1.2);
  });

  it('que des fenêtres : rien à partager', () => {
    const f = [baie('n', 'window', [0.2, 0, 4.8, 0]), baie('e', 'window', [5, 0.2, 5, 3.8]), baie('s', 'window', [0.2, 4, 4.8, 4]), baie('o', 'window', [0, 0.2, 0, 3.8])];
    const p = plan({ s: SEJOUR }, f);
    expect(placeALaCloison(p, 3, 2, vers)).toBeNull();
    const b = aCote(p, 3, 2, vers);
    expect(estLibre(b, p.walls, [...p.contours.values()])).toBe(true);
  });

  it('dans le creux d’un L si elle y tient, sinon ailleurs', () => {
    const L: Coin[] = [[0, 0], [6, 0], [6, 3], [3, 3], [3, 6], [0, 6]];
    expect(placeALaCloison(plan({ l: L }), 3, 3, { x: 3, z: 3 })).toMatchObject({ x0: 3, z0: 3, x1: 6, z1: 6 });
    const p = plan({ l: L });
    const b = placeALaCloison(p, 4, 3.5, { x: 3, z: 3 })!;
    expect(estLibre(b, p.walls, [...p.contours.values()])).toBe(true);
  });

  it('un mur de biais n’est pas une cloison', () => {
    const p = plan({ b: [[0, 0], [5, 1.5], [5, 4], [0, 4]] });
    expect(placeALaCloison(p, 2, 2, vers)!.mur).not.toBe('b0');
    const losange = plan({ l: [[3, 0], [6, 3], [3, 6], [0, 3]] });
    expect(placeALaCloison(losange, 2, 2, vers)).toBeNull();
  });

  it('un mur seul, sans pièce, barre le passage', () => {
    const p = plan({ s: SEJOUR });
    for (const [i, c] of [[-1, -1, 6, -1], [6, -1, 6, 5], [6, 5, -1, 5], [-1, 5, -1, -1]].entries())
      p.walls.push({ id: `x${i}`, type: 'wall', a: { x: c[0], z: c[1] }, b: { x: c[2], z: c[3] }, height: 2.5, yCenter: 1.25 });
    expect(placeALaCloison(p, 3, 2, vers)).toBeNull();
    expect(estLibre(aCote(p, 3, 2, vers), p.walls, [...p.contours.values()])).toBe(true);
  });

  it('un niveau vide : rien à quoi s’accoler', () => {
    expect(placeALaCloison(plan({}), 3, 2, vers)).toBeNull();
  });

  it('dix pièces à la suite : toutes se touchent, aucune ne se chevauche', () => {
    const pieces: Record<string, Coin[]> = { s: SEJOUR };
    for (const [i, [l, q]] of ([[3.4, 3], [3.2, 2.6], [2.4, 2], [1.4, 1], [3, 1.2], [3, 2.6], [2.2, 1.8], [3.4, 3], [1.4, 1]] as Coin[]).entries()) {
      const p = plan(pieces);
      const b = placeALaCloison(p, l, q, vers)!;
      expect([i, b === null]).toEqual([i, false]);
      expect(estLibre(b, p.walls, [...p.contours.values()])).toBe(true);
      expect(b.partage).toBeGreaterThanOrEqual(0.99);
      pieces[`p${i}`] = rect(b.x0, b.z0, b.x1, b.z1);
    }
    // Ramassé : pas un train de dix wagons.
    const xs = Object.values(pieces).flat();
    const etendue = (k: 0 | 1) => Math.max(...xs.map((c) => c[k])) - Math.min(...xs.map((c) => c[k]));
    expect(Math.max(etendue(0), etendue(1))).toBeLessThan(13);
  });
});
