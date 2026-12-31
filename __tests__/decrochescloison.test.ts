/**
 * UNE GAINE, UN POTEAU, UN DOUBLAGE DANS UN LOGEMENT ENTIER — tels que RoomPlan
 * les rend. Leur face passait pour l'autre face de la cloison d'à côté : le
 * décroché disparaissait, et une gaine de façade emportait toute la pièce.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
}));
import { useScanStore } from '../src/store/scanStore';
import { fusionnerMursDoubles, joindreLesCoins, massifsTechniques, roomParts, type WallSeg } from '../src/geometry/floorplan';
import { DECROCHES, logement, type Decroche, type Logement, type PLAGES } from '../tools/epreuves/logements';
import { aire, contourTenu } from '../tools/epreuves/retoursDeRoomPlan';
import { hasard } from '../tools/epreuves/scenesDuScan';

const st = () => useScanStore.getState();
type P = { x: number; z: number };
/** Sans les points posés le long d'un mur : le pied d'une cloison n'est pas un angle. */
const angles = (o: P[]) => o.filter((q, i) => {
  const [a, b] = [o[(i + o.length - 1) % o.length], o[(i + 1) % o.length]];
  const L = Math.hypot(b.x - a.x, b.z - a.z);
  return L < 0.05 || Math.abs((q.x - a.x) * (b.z - q.z) - (q.z - a.z) * (b.x - q.x)) / L > 0.03;
});
const finir = (l: Logement) => {
  st().reset();
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  st().finalize({ modelPath: '', passages: 1, objects: [], surfaces: l.surfaces } as never);
  const sols = roomParts(st().walls, st().rooms as never).map((p) => p.surface).filter((s) => s?.exact);
  const vrai = l.pieces[0];
  const juste = aire(vrai.map(([x, z]) => ({ x, z })));
  return {
    pieces: sols.length,
    // Le plan passe par l'axe des cloisons : une demi-épaisseur de chaque côté.
    sejour: sols.some((s) => Math.abs(s!.area - juste) < 0.15 && contourTenu(vrai, angles(s!.pts), 0.1)),
    baies: l.baies.filter(([x, z]) => st().openings.some((o) => Math.hypot((o.a.x + o.b.x) / 2 - x, (o.a.z + o.b.z) / 2 - z) < 0.12)).length,
  };
};
const tableau = (quoi: Decroche, plages: Partial<typeof PLAGES>, n = 12) => {
  const r = Array.from({ length: n }, (_, i) => finir(logement(hasard(905 + i), quoi, plages)));
  return { cinqPieces: r.filter((x) => x.pieces === 5).length, sejour: r.filter((x) => x.sejour).length, baies: r.filter((x) => x.baies === 7).length };
};

const TOUS = { cinqPieces: 12, sejour: 12, baies: 12 };
describe.each(Object.keys(DECROCHES) as Decroche[])('%s', (quoi) => {
  it('cinq pièces, le séjour à son contour, aucune baie déplacée ; que RoomPlan rende les joues ou les saute', () => {
    expect(tableau(quoi, {})).toEqual(TOUS);
    expect(tableau(quoi, { sansJoues: 0.305 })).toEqual(TOUS);
  });
});
it('étroite, ou peu avancée : pareil', () => {
  expect(tableau('gaineFacade', { large: [0.15, 0.3] })).toEqual(TOUS);
  expect(tableau('gaineFacade', { avance: [0.08, 0.13] })).toEqual(TOUS);
  expect(tableau('gaineCloisons', { large: [0.15, 0.3] })).toEqual(TOUS);
});
it('RoomPlan a sauté le poteau tout entier : la pièce garde son sol', () => {
  for (const quoi of ['gaineFacade', 'saillieFacade'] as const) {
    expect(tableau(quoi, { large: [0.2, 0.34], avance: [0.15, 0.3], sansJoues: 0.35 }).cinqPieces).toBe(12);
  }
});
it('le vide derrière un poteau adossé à une cloison se dessine plein, et les pièces restent claires', () => {
  finir(logement(hasard(905), 'saillieCloison'));
  const pleins = massifsTechniques(st().walls, st().openings, st().rooms as never);
  expect(pleins).toHaveLength(1);
  finir(logement(hasard(905), 'rien'));
  expect(massifsTechniques(st().walls, st().openings, st().rooms as never)).toEqual([]);
});

const trait = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 } as WallSeg);
it('un vrai mur garde ses deux faces : l’épaisseur, et un seul trait', () => {
  // Un porteur de 30 cm qui finit dans la pièce, son bout relevé.
  const bout = fusionnerMursDoubles([trait('a', 0, 0, 3, 0), trait('b', 3, 0, 3, 0.3), trait('c', 3, 0.3, 0, 0.3)]);
  expect(bout.filter((w) => w.deuxFaces).map((w) => w.epaisseur)).toEqual([expect.closeTo(0.3, 3)]);
  // Deux pièces de part et d'autre d'un mur de 20 cm.
  const deux = fusionnerMursDoubles([trait('a', 0, 0, 4, 0), trait('b', 4, 0.2, 0, 0.2), trait('c', 4, 0, 4, -3), trait('d', 4, 0.2, 4, 3)]);
  expect(deux.filter((w) => w.deuxFaces)).toHaveLength(1);
});
it('une croix se rogne toujours ; un mur qui va jusqu’au suivant, non', () => {
  const croix = joindreLesCoins([trait('a', 0, 0, 4.2, 0), trait('b', 4, -0.2, 4, 3)]);
  expect(croix[0].b).toEqual({ x: 4, z: 0 });
  const passe = joindreLesCoins([trait('a', 4, 0, 4, 3), trait('b', 3.4, 2.76, 4, 2.76), trait('c', 0, 3, 8, 3)]);
  expect(passe[0].b).toEqual({ x: 4, z: 3 });
});
