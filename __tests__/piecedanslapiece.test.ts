/**
 * UNE PIÈCE DANS UNE AUTRE — l'escalier fermé au milieu du séjour, qui en fait
 * le tour. Le sol du séjour ne compte pas l'escalier, et la porte de
 * l'escalier s'ouvre aussi dans le séjour (contre-expertise du 31/12/2026).
 */
import { detectRooms, piecesSansNom, roomParts, type WallSeg } from '../src/geometry/floorplan';
import { releveSoude } from '../src/geometry/logique';
import { baiesDeLaPiece, mursNetsDeLaPiece, perimetreDeLaPiece } from '../src/geometry/mursnets';
import { nomDeLaPorte } from '../src/geometry/passage';

type P = [number, number];
const boite = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const tour = (c: P[], nom: string): WallSeg[] =>
  c.map((p, i) => {
    const q = c[(i + 1) % c.length];
    return { id: `${nom}${i}`, type: 'wall', a: { x: p[0], z: p[1] }, b: { x: q[0], z: q[1] }, height: 2.5, yCenter: 0 } as WallSeg;
  });
const porte = (id: string, p: P, q: P) => ({ id, type: 'door', a: { x: p[0], z: p[1] }, b: { x: q[0], z: q[1] }, height: 2, yCenter: -0.25 }) as WallSeg;
const lire = (murs: WallSeg[], baies: WallSeg[]) => {
  const r = releveSoude(murs, baies);
  const rooms = detectRooms(r.walls, undefined, r.openings).map((x, i) => ({ id: `${i}`, name: x.area > 20 ? 'Séjour' : `Cage ${i}`, wallIds: x.wallIds }));
  const parts = roomParts(r.walls, rooms);
  return { ...r, rooms, parts, sejour: parts[rooms.findIndex((x) => x.name === 'Séjour')] };
};

describe('un escalier fermé au milieu du séjour', () => {
  // Séjour 7 × 5 ; escalier 2,40 × 1,10, relevé de l'extérieur, porte sur son petit côté.
  const plan = () => lire([...tour(boite(0, 0, 7, 5), 's'), ...tour(boite(2, 2, 4.4, 3.1), 'e')], [porte('p', [2, 2.1], [2, 2.9])]);

  it('le séjour ne compte pas l’escalier', () => {
    const { sejour, parts, rooms, walls } = plan();
    expect(parts).toHaveLength(2);
    expect(sejour.surface!.exact).toBe(true);
    expect(sejour.surface!.area).toBeCloseTo(35 - 2.64, 1);
    // Sans la place des noms, la même surface.
    expect(piecesSansNom(walls, rooms).map((p) => p.surface!.area)).toEqual(parts.map((p) => p.surface!.area));
  });
  it('son nom ne se pose pas dans l’escalier', () => {
    const { x, z } = plan().sejour.labelAt;
    expect(x > 2 && x < 4.4 && z > 2 && z < 3.1).toBe(false);
  });
  it('la porte est aux deux pièces, et se nomme par les deux', () => {
    const { parts, rooms, openings } = plan();
    for (const p of parts) expect(baiesDeLaPiece(p, openings)).toHaveLength(1);
    expect(nomDeLaPorte(openings[0], rooms, parts)).toBe('la porte entre la cage 0 et le séjour');
  });
  it('ses murs, vus du séjour, se peignent et portent plinthe', () => {
    const { sejour, openings } = plan();
    expect(perimetreDeLaPiece(sejour)).toBeCloseTo(24 + 7, 1);
    expect(mursNetsDeLaPiece(sejour, openings)).toBeCloseTo((24 + 7) * 2.5 - 1.6, 0);
  });
});

it('deux locaux accolés au milieu : chacun se retire, et leur mur commun n’est pas au séjour', () => {
  const { sejour, parts, openings } = lire(
    [...tour(boite(0, 0, 8, 6), 's'), ...tour(boite(2, 2, 4, 4), 'e'), ...tour(boite(4.08, 2, 6, 4), 'f')],
    [porte('p', [2.5, 2], [3.3, 2]), porte('q', [4.04, 2.6], [4.04, 3.4])],
  );
  expect(parts).toHaveLength(3);
  expect(Math.abs(sejour.surface!.area - 40)).toBeLessThan(0.3);
  expect(baiesDeLaPiece(sejour, openings).map((o) => o.id)).toEqual(['p']);
});

it('une pièce dans une pièce dans une pièce : chacune ne retire que sa voisine', () => {
  const { parts } = lire([...tour(boite(0, 0, 10, 10), 's'), ...tour(boite(2, 2, 8, 8), 'e'), ...tour(boite(4, 4, 6, 6), 'f')], []);
  expect(parts.map((p) => Math.round(p.surface!.area)).sort((a, b) => a - b)).toEqual([4, 32, 64]);
});

it('collée au mur du fond, rien ne change : le contour en fait déjà le tour', () => {
  const { sejour } = lire([...tour(boite(0, 0, 7, 5), 's'), ...tour(boite(2, 0, 4.4, 1.1), 'e')], [porte('p', [2, 0.1], [2, 0.9])]);
  expect(sejour.ilots).toBeUndefined();
  expect(sejour.surface!.area).toBeCloseTo(35 - 2.64, 1);
});
