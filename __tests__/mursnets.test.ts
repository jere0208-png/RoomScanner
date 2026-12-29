/**
 * LA SURFACE MURALE NETTE — le seul calcul derrière la fiche, le PDF et le
 * tableur (`geometry/mursnets`). Ces comptes à la main vérifiaient la liste
 * d'achats ; elle est partie, le calcul reste.
 */
import type { RoomPart, WallSeg } from '../src/geometry/floorplan';
import { baiesDeLaPiece, mursNetsDeLaPiece, perimetre } from '../src/geometry/mursnets';

let n = 0;
const mur = (ax: number, az: number, bx: number, bz: number, height = 2.5): WallSeg => ({
  id: `m${n++}`,
  type: 'wall',
  a: { x: ax, z: az },
  b: { x: bx, z: bz },
  height,
  yCenter: height / 2,
});
const baie = (type: 'door' | 'window' | 'opening', ax: number, az: number, bx: number, bz: number, height: number): WallSeg => ({
  id: `o${n++}`,
  type,
  a: { x: ax, z: az },
  b: { x: bx, z: bz },
  height,
  // Une fenêtre a son allège (90 cm) : partie du sol, ce serait une
  // porte-fenêtre, qui arrête la plinthe.
  yCenter: type === 'window' ? 0.9 + height / 2 : height / 2,
});
/** Une pièce rectangulaire, de (x0,z0) à (x1,z1). */
const piece = (id: string, x0: number, z0: number, x1: number, z1: number, height = 2.5): RoomPart => {
  const walls = [
    mur(x0, z0, x1, z0, height),
    mur(x1, z0, x1, z1, height),
    mur(x1, z1, x0, z1, height),
    mur(x0, z1, x0, z0, height),
  ];
  const pts = [
    { x: x0, z: z0 },
    { x: x1, z: z0 },
    { x: x1, z: z1 },
    { x: x0, z: z1 },
  ];
  return {
    roomId: id,
    walls,
    surface: { pts, area: (x1 - x0) * (z1 - z0), exact: true },
    centroid: { x: (x0 + x1) / 2, z: (z0 + z1) / 2 },
    labelAt: { x: (x0 + x1) / 2, z: (z0 + z1) / 2 },
  };
};

it('une chambre de 4 × 3, une porte et une fenêtre : le compte à la main', () => {
  const ch = piece('chambre', 0, 0, 4, 3);
  expect(perimetre(ch.surface!.pts)).toBeCloseTo(14, 6);
  // 14 × 2,5 = 35 m², moins 0,90 × 2,10 (porte) et 1,20 × 1,25 (fenêtre).
  expect(mursNetsDeLaPiece(ch, [baie('door', 1, 3, 1.9, 3, 2.1), baie('window', 1.4, 0, 2.6, 0, 1.25)])).toBe(31.61);
});

it('une porte entre deux pièces se déduit des deux côtés', () => {
  const porte = baie('door', 3, 1, 3, 1.8, 2);
  // 12 m de tour × 2,5, moins 0,80 × 2.
  expect(mursNetsDeLaPiece(piece('a', 0, 0, 3, 3), [porte])).toBe(28.4);
  expect(mursNetsDeLaPiece(piece('b', 3, 0, 6, 3), [porte])).toBe(28.4);
});

it('une baie loin des murs d’une pièce ne la concerne pas', () => {
  expect(baiesDeLaPiece(piece('a', 0, 0, 3, 3), [baie('door', 8, 8, 9, 8, 2)])).toHaveLength(0);
});

it('une baie ne se déduit jamais au-delà de la hauteur du mur', () => {
  // 8 × 2 = 16, moins 1 × 2 (et non 1 × 3).
  expect(mursNetsDeLaPiece(piece('basse', 0, 0, 2, 2, 2), [baie('opening', 0.5, 0, 1.5, 0, 3)])).toBe(14);
});

it('sans contour, rien', () => {
  expect(mursNetsDeLaPiece({ ...piece('o', 0, 0, 1, 1), surface: null }, [])).toBeNull();
});
