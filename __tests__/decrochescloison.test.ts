/**
 * UNE GAINE, UN POTEAU, UN DOUBLAGE DANS UN LOGEMENT ENTIER — tels que RoomPlan
 * les rend. Leur face passait pour l'autre face de la cloison d'à côté : le
 * décroché disparaissait, et une gaine de façade emportait toute la pièce.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
}));
import { useScanStore } from '../src/store/scanStore';
import { detectRooms, fusionnerMursDoubles, joindreLesCoins, massifsTechniques, prolongerLesBouts, roomParts, souderLesMurs, toSegment, type WallSeg } from '../src/geometry/floorplan';
import { releveSoude } from '../src/geometry/logique';
import { DECROCHES, baionnette, logement, type Decroche, type Logement, type PLAGES } from '../tools/epreuves/logements';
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
describe('la plaque sur rail, la petite gaine : 3 à 13 cm, sur des cloisons de 5 à 20 cm', () => {
  const EPAISSEURS: [number, number][] = [[0.05, 0.07], [0.07, 0.1], [0.1, 0.13], [0.13, 0.2]];
  const cinq = (quoi: Decroche, plages: Partial<typeof PLAGES>, n = 12) =>
    EPAISSEURS.map((cloison) => tableau(quoi, { ...plages, cloison }, n)).map((r) => [r.cinqPieces, r.baies]);
  const TOUTES = EPAISSEURS.map(() => [12, 12]);
  it('un doublage de 7 à 13 cm : aucune pièce perdue, et il se dessine', () => {
    for (const sansJoues of [0, 0.305]) expect(cinq('doublageCloison', { avance: [0.07, 0.13], sansJoues })).toEqual(TOUTES);
    // En dessous de 10 cm, un sur trois se fond encore dans la cloison.
    expect(EPAISSEURS.map((cloison) => tableau('doublageCloison', { avance: [0.1, 0.13], cloison }).sejour)).toEqual([12, 12, 12, 12]);
  });
  it('une gaine entre deux cloisons, de 5 à 13 cm', () => {
    expect(cinq('gaineCloisons', { avance: [0.05, 0.13] })).toEqual(TOUTES);
  });
  it('une gaine de façade de 3 à 7 cm : le séjour garde son sol', () => {
    expect(cinq('gaineFacade', { avance: [0.03, 0.07] })).toEqual(TOUTES);
  });
  it('à 15 mm de bruit : ni pièce perdue, ni pièce inventée', () => {
    for (const quoi of ['doublageCloison', 'gaineCloisons', 'saillieCloison'] as const) {
      expect(cinq(quoi, { avance: [0.05, 0.13], bruit: 0.015 }).map(([p]) => p)).toEqual([12, 12, 12, 12]);
    }
  });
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
it('une cloison en baïonnette garde ses deux faces : deux pièces', () => {
  const contour = (id: string, p: [number, number][]) => p.map(([x, z], i) => trait(`${id}${i}`, x, z, ...p[(i + 1) % p.length]));
  const murs = [
    ...contour('a', [[0, 0], [3.71, 0], [3.71, 1.25], [3.85, 1.25], [3.85, 3.73], [0, 3.73]]),
    ...contour('b', [[3.84, 0], [7.57, 0], [7.57, 3.73], [3.98, 3.73], [3.98, 1.12], [3.84, 1.12]]),
  ];
  expect(fusionnerMursDoubles(murs).filter((w) => w.deuxFaces)).toHaveLength(2);
  expect(detectRooms(releveSoude(murs, []).walls)).toHaveLength(2);
});
it('un trou de 35 cm se ferme, un trou de 42 cm reste ; une cloison arrêtée à 35 cm du mur d’en face aussi', () => {
  const trou = (l: number) => prolongerLesBouts([trait('a', 0, 0, 2, 0), trait('b', 2 + l, 0, 5, 0)]);
  expect(trou(0.35)[0].b.x).toBeCloseTo(2.175, 6);
  expect(trou(0.42)[0].b.x).toBe(2);
  const epi = prolongerLesBouts([trait('a', 0, 3, 6, 3), trait('b', 3, 0, 3, 2.65)]);
  expect(epi[1].b.z).toBe(2.65);
});
it('redresser les murs ne recroise pas une baïonnette : le filet juge le plan fini', () => {
  for (const [g, bruit] of [[2789, 0.007], [4428, 0.007], [1257, 0.015], [1676, 0.015], [2816, 0.015], [2314, 0.02]]) {
    expect([g, finir(baionnette(hasard(g), { bruit })).pieces]).toEqual([g, 2]);
  }
  for (let i = 0; i < 20; i++) expect(finir(baionnette(hasard(905 + i))).pieces).toBe(2);
});
it('le filet : si les décrochés coûtent une pièce, les murs se soudent sans eux', () => {
  for (const [quoi, plages] of [['gaineFacade', { avance: [0.03, 0.07] }], ['doublageCloison', { avance: [0.05, 0.13], bruit: 0.02 }]] as [Decroche, Partial<typeof PLAGES>][]) {
    for (let i = 0; i < 40; i++) {
      const l = logement(hasard(905 + i), quoi, plages);
      const segs = l.surfaces.map((x) => toSegment(x));
      const [murs, baies] = [segs.filter((x) => x.type === 'wall'), segs.filter((x) => x.type !== 'wall')];
      const n = (w: WallSeg[]) => detectRooms(w, undefined, baies).length;
      expect(n(releveSoude(murs, baies).walls)).toBeGreaterThanOrEqual(n(souderLesMurs(murs, false)));
    }
  }
});
it('un placard dont le scan a raté la porte reste clair ; un poteau se remplit', () => {
  const vide = (large: number, fond: number) => {
    const murs = [
      trait('n', 0, 0, 5, 0), trait('e', 5, 0, 5, 4), trait('s', 5, 4, 0, 4), trait('o', 0, 4, 0, 0),
      trait('j', 5, 1, 5 - fond, 1), trait('f', 5 - fond, 1, 5 - fond, 1 + large), trait('k', 5 - fond, 1 + large, 5, 1 + large),
    ];
    return massifsTechniques(murs, [], [{ id: 'r', name: 'Séjour', wallIds: murs.map((w) => w.id) }] as never).length;
  };
  expect(vide(1, 0.6)).toBe(0);
  expect(vide(0.9, 0.35)).toBe(0);
  expect(vide(0.6, 0.3)).toBe(1);
  expect(vide(0.4, 0.4)).toBe(1);
  expect(vide(2.4, 0.13)).toBe(1);
});
