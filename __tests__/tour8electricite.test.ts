/**
 * TOUR 8 — LE MODE ÉLECTRICITÉ FACE À LA NORME (NF C 15-100, série du 23 août
 * 2024). Un constat par sujet, toujours dans les deux sens : la faute se dit,
 * et le cas juste se tait. La sécurité d'abord : l'eau, puis le chauffage.
 */
import type { CeilingFixture, CeilingKind } from '../src/geometry/ceiling';
import type { Fixture, FixtureKind } from '../src/geometry/electrical';
import { roomParts, type WallSeg } from '../src/geometry/floorplan';
import { constatsDuLogement } from '../src/geometry/listedulogement';
import { corrigerConstat, poserAuxNormes } from '../src/geometry/auto';
import { fixturePlacement, roomInputsOf, volumesDesAppareils } from '../src/geometry/nfc15100';

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: '',
});
/** Deux pièces de 4 × 3 m côte à côte ; « m » est leur cloison. */
const MURS = [
  mur('n1', 0, 0, 4, 0), mur('m', 4, 0, 4, 3), mur('s1', 4, 3, 0, 3), mur('o', 0, 3, 0, 0),
  mur('n2', 4, 0, 8, 0), mur('e', 8, 0, 8, 3), mur('s2', 8, 3, 4, 3),
];
const deuxPieces = (a: string, b: string) => [
  { id: 'r1', name: a, kind: null, wallIds: ['n1', 'm', 's1', 'o'] },
  { id: 'r2', name: b, kind: null, wallIds: ['n2', 'e', 's2', 'm'] },
];
let n = 0;
const app = (kind: FixtureKind, wallId: string, along: number, height: number, plus: Partial<Fixture> = {}): Fixture => ({
  id: `f${++n}`, kind, wallId, along, height, side: 1, ...plus,
});
const haut = (kind: CeilingKind, roomId: string, x: number, z: number, plus: Partial<CeilingFixture> = {}): CeilingFixture => ({
  id: `h${++n}`, kind, roomId, at: { x, z }, ...plus,
}) as CeilingFixture;
const meuble = (category: string, modele: string | undefined, x: number, z: number, w: number, d: number, h: number) => ({
  id: `o${++n}`, category, modele, width: w, depth: d, height: h,
  transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, h / 2, z, 1],
});
type Plan = { rooms: ReturnType<typeof deuxPieces>; fixtures?: Fixture[]; ceiling?: CeilingFixture[]; objects?: ReturnType<typeof meuble>[] };
const constats = (p: Plan) =>
  constatsDuLogement({
    walls: MURS, openings: [], rooms: p.rooms as never, fixtures: p.fixtures ?? [], ceiling: p.ceiling ?? [], objects: (p.objects ?? []) as never,
  });
/** Les pièces telles que « Normes auto » les reçoit. */
const pieces = (rooms: Plan['rooms']) => {
  const parts = roomParts(MURS, rooms as never);
  return roomInputsOf(rooms, parts).map((r) => ({
    ...r, interieur: parts.find((p) => p.roomId === r.id)!.labelAt!,
  }));
};
const id = (p: string) => `${p}-${++n}`;

describe('1. la douche fait le volume, pas le nom de la pièce', () => {
  // Une douche avec receveur contre le mur nord de la première pièce, à l'est.
  const douche = meuble('shower', undefined, 3.5, 0.5, 0.9, 0.9, 2);

  it.each(['Chambre', 'WC', 'Salle d’eau'])('une prise à côté d’elle est interdite dans « %s »', (nom) => {
    const c = constats({ rooms: deuxPieces(nom, 'Bureau'), fixtures: [app('prise', 'n1', 2.8, 0.25)], objects: [douche] });
    expect(c.filter((i) => i.code === 'volumes' && i.severity === 'alerte').map((i) => i.message)).toEqual([
      'Prise 16 A en volume 2 : interdit',
    ]);
    // Et la liaison équipotentielle se rappelle là où est l'eau, là seulement.
    expect(c.filter((i) => /liaison équipotentielle/.test(i.message)).map((i) => i.roomId)).toEqual(['r1']);
  });

  it('à plus de 60 cm, ou de l’autre côté de la cloison : rien', () => {
    const c = constats({
      rooms: deuxPieces('Chambre', 'Salle de bains'),
      fixtures: [app('prise', 'n1', 1, 0.25), app('prise', 'n2', 0.3, 0.25)],
      objects: [douche],
    });
    expect(c.filter((i) => i.code === 'volumes' && i.severity === 'alerte')).toEqual([]);
  });

  it('« Normes auto » ne pose rien dans la douche de la chambre, et juge libre le mur d’à côté', () => {
    const rooms = pieces(deuxPieces('Chambre', 'Bureau'));
    const pose = poserAuxNormes({
      rooms, walls: MURS, openings: [], objects: [douche], fixtures: [], ceiling: [], placement: new Map(), id,
    });
    const place = fixturePlacement(pose.fixtures, MURS, rooms);
    expect(pose.fixtures.length).toBeGreaterThan(0);
    const v = volumesDesAppareils(MURS, deuxPieces('Chambre', 'Bureau'), pose.fixtures, place, [douche]);
    expect([...v.values()].filter((x) => !x.allowed)).toEqual([]);
  });
});
