/**
 * LE SOL SOUS LES PORTES, ET CELUI DES ANNEXES — inventaire du logement
 * (30/12/2026). Chaque porte intérieure posait une dalle beige de deux
 * centimètres entre deux parquets ; un garage et un balcon avaient du parquet.
 */
import { buildScene } from '../src/geometry/scene3d';
import type { WallSeg } from '../src/geometry/floorplan';
import { pasDePorte, type SolDePiece } from '../src/geometry/seuils';
import { MAQUETTE, matieresDesSols, plinthesDesPieces } from '../src/ui/maquette';

const mur = (id: string, ax: number, az: number, bx: number, bz: number) =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, deuxFaces: true }) as WallSeg;
const porte = (ax: number, az: number, bx: number, bz: number) =>
  ({ id: `p${ax}-${az}`, type: 'door', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.04, yCenter: 1.02 }) as WallSeg;
// Deux pièces, l'une à gauche, l'autre à droite, plus longues en z qu'en x.
const MURS = [
  mur('n1', 0, 0, 3, 0), mur('n2', 3, 0, 6, 0), mur('e', 6, 0, 6, 4), mur('s2', 6, 4, 3, 4), mur('s1', 3, 4, 0, 4), mur('o', 0, 4, 0, 0),
  mur('r', 3, 0, 3, 4),
];
const pieces = (a: string, b: string) => [
  { id: 'a', name: a, wallIds: ['n1', 'r', 's1', 'o'] },
  { id: 'b', name: b, wallIds: ['n2', 'e', 's2', 'r'] },
];
const scene = (a: string, b: string, baies: WallSeg[], avec = true) => {
  const rooms = pieces(a, b);
  return buildScene(MURS, baies, [], {
    palette: MAQUETTE, showSurfaces: true, showSol: true, rooms: rooms as never, matieres: matieresDesSols(rooms),
    ...(avec ? { plinthes: plinthesDesPieces(rooms) } : {}),
  });
};
const INTERIEURE = porte(3, 1, 3, 1.83);
/** Ce qui est posé dans l'épaisseur de la cloison, au droit de la porte, entre le sol et trois centimètres. */
const dansLaPorte = (s: ReturnType<typeof scene>) =>
  s.faces.filter((f) => f.fill && f.pts.length >= 3 && f.pts.every((p) => p.y < 0.03 && Math.abs(p.x - 3) < 0.2 && p.z > 0.9 && p.z < 1.95));

it('laisse le parquet filer d’une pièce à l’autre : ni dalle, ni barre, ni sol posé en double', () => {
  // Le sol de chaque pièce va jusqu'à l'axe de la cloison ; le reposer coûtait un lot de dessin par porte.
  expect(dansLaPorte(scene('Séjour', 'Chambre', [INTERIEURE]))).toHaveLength(0);
  const s = scene('Séjour', 'Chambre', [INTERIEURE]);
  const couvert = s.faces.filter((f) => f.fill && f.isFloor && f.pts.some((p) => Math.abs(p.x - 3) < 1e-6));
  expect(couvert).toHaveLength(2);
});

it('comble la porte entre deux pièces relevées à distance l’une de l’autre', () => {
  const carre = (roomId: string, x0: number, x1: number): SolDePiece => ({
    roomId, teinte: '#C89A66', matiere: 'parquet', sens: 'x',
    contour: [{ x: x0, z: 0 }, { x: x1, z: 0 }, { x: x1, z: 4 }, { x: x0, z: 4 }],
  });
  const baie = { a1: { x: 2.93, z: 1 }, b1: { x: 2.93, z: 1.8 }, b2: { x: 3.07, z: 1.8 }, a2: { x: 3.07, z: 1 } };
  const f = pasDePorte(baie, [carre('a', 0, 2.93), carre('b', 3.07, 6)], '#888888')!;
  expect(f.map((x) => x.roomId)).toEqual(['a', 'b']);
  const xs = f.flatMap((x) => x.pts.map((p) => p.x));
  expect([Math.min(...xs), Math.max(...xs)]).toEqual([2.93, 3.07]);
  // Une seule des deux va jusqu'à l'axe : seule l'autre reçoit sa moitié.
  expect(pasDePorte(baie, [carre('a', 0, 3), carre('b', 3.07, 6)], '#888888')!.map((x) => x.roomId)).toEqual(['b']);
});

it('garde le même sol sous la porte quand « Décorer » ne montre qu’une pièce', () => {
  const seule = (voisine: string) => {
    const toutes = pieces('Séjour', voisine);
    const rooms = [toutes[0]];
    return dansLaPorte(buildScene(MURS.filter((w) => rooms[0].wallIds.includes(w.id)), [INTERIEURE], [], {
      palette: MAQUETTE, showSurfaces: true, showSol: true, rooms: rooms as never, matieres: matieresDesSols(toutes),
      plinthes: plinthesDesPieces(rooms), autour: { walls: MURS, rooms: toutes as never },
    }));
  };
  // Ni dalle ni seuil : le sol de la voisine, au ras du nôtre, et la barre si les deux diffèrent.
  const chambre = seule('Chambre');
  expect(chambre.length).toBeGreaterThan(0);
  expect(chambre.every((f) => f.isFloor && f.matiere === 'parquet')).toBe(true);
  const cuisine = seule('Cuisine');
  expect(cuisine.filter((f) => f.isFloor).map((f) => f.matiere)).toContain('carrelage');
  expect(cuisine.filter((f) => !f.isFloor)).toHaveLength(2);
  expect(Math.max(...cuisine.flatMap((f) => f.pts.map((p) => p.y)))).toBeLessThan(0.01);
});

it('pose une barre de seuil là où parquet et carrelage se rencontrent', () => {
  const f = dansLaPorte(scene('Séjour', 'Cuisine', [INTERIEURE]));
  const barre = f.filter((x) => !x.isFloor);
  expect(barre).toHaveLength(2);
  expect(Math.max(...barre.flatMap((x) => x.pts.map((p) => p.y)))).toBeLessThan(0.01);
});

it('garde le seuil de la porte d’entrée, et celui du canevas', () => {
  const dehors = [porte(0, 1, 0, 1.83)];
  const bloc = (s: ReturnType<typeof scene>, x: number) =>
    s.faces.filter((f) => f.fill && f.pts.length >= 3 && Math.max(...f.pts.map((p) => p.y)) > 0.019 && f.pts.every((p) => p.y < 0.021 && Math.abs(p.x - x) < 0.2));
  expect(bloc(scene('Séjour', 'Chambre', dehors), 0).length).toBeGreaterThan(0);
  expect(bloc(scene('Séjour', 'Chambre', [INTERIEURE], false), 3).length).toBeGreaterThan(0);
  expect(bloc(scene('Séjour', 'Chambre', [INTERIEURE]), 3)).toHaveLength(0);
});

it('ne met de parquet ni au garage, ni dehors, ni à la buanderie', () => {
  const sol = (name: string) => matieresDesSols([{ id: 'x', name }]).x;
  expect(['Garage', 'Cave', 'Atelier'].map(sol)).toEqual([undefined, undefined, undefined]);
  expect(['Balcon', 'Terrasse', 'Buanderie', 'Cellier'].map(sol)).toEqual(Array(4).fill('carrelage'));
  expect(['Séjour', 'Chambre', 'Bureau (ancien garage)', 'Chambre côté jardin', 'Entrée', 'Pièce 3'].map(sol)).toEqual(Array(6).fill('parquet'));
});
