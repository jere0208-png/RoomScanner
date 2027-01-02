/**
 * PAS DE LAMPE DEVANT LES YEUX EN ENTRANT.
 *
 * La visite d'un deux-pièces s'ouvrait à 80 cm d'un abat-jour : il prenait la
 * moitié de l'image (voir `src/geometry/arrivee.ts`). Et cet abat-jour n'avait
 * rien à faire là : il pendait à deux mètres du sol, à côté de la table.
 */
jest.mock('react-native-room-scan', () => ({
  RoomScan: { isSupported: jest.fn(async () => true), viewModel: jest.fn(async () => false) },
  scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  laserEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  RoomScanView: 'RoomScanView', RoomScanCanvas: 'RoomScanCanvas', RoomScanVisite: 'RoomScanVisite',
  poserCameraDeVisite: jest.fn(() => true), poserOrbiteDeMaquette: jest.fn(() => true), poserLeveeDeMaquette: jest.fn(() => true),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Exploration } from '../src/components/Exploration';
import { useScanStore } from '../src/store/scanStore';
import { scanner } from '../tools/essai-web/doublures/scan-simule';
import { HAUTEUR_OEIL, obstaclesDeLaVisite, pointDeDepart } from '../src/geometry/exploration';
import { regardDArrivee, TANGAGE_D_ARRIVEE } from '../src/geometry/arrivee';
import { detectRooms, type Pt, type RoomShape, type WallSeg } from '../src/geometry/floorplan';
import { proposerEclairage } from '../src/geometry/propositionsLumiere';
import { empriseDe, LUMINAIRES, luminaireDe, luminaireParDefaut } from '../src/geometry/luminaires';

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25,
});
type M = [string, number, number, number, number, number, number];
const meuble = ([category, x, z, width, height, depth, a]: M, i: number) => ({
  id: `m${i}`, category, width, height, depth, confidence: 'high',
  transform: [Math.cos(a), 0, Math.sin(a), 0, 0, 1, 0, 0, -Math.sin(a), 0, Math.cos(a), 0, x, height / 2, z, 1],
});
const piece = (l: number, p: number, meubles: M[] = []) => {
  const walls = [mur('n', 0, 0, l, 0), mur('e', l, 0, l, p), mur('s', l, p, 0, p), mur('o', 0, p, 0, 0)];
  const rooms = detectRooms(walls).map((r, i) => ({ ...r, id: `p${i}`, name: 'Salon' })) as RoomShape[];
  const objects = meubles.map(meuble) as never[];
  return { walls, rooms, openings: [] as WallSeg[], objects, obstacles: obstaclesDeLaVisite(walls, [], objects, rooms), roomId: rooms[0].id };
};
/** La part de la largeur de l'image que prend la lampe, et l'infini si l'on est dessous. */
const partDeLImage = (at: Pt, yaw: number, l: { x: number; y: number; z: number; rayon: number }) => {
  const d = Math.hypot(l.x - at.x, l.z - at.z);
  if (d < l.rayon + 0.2) return Infinity;
  const e = Math.abs(Math.atan2(Math.sin(Math.atan2(l.z - at.z, l.x - at.x) - yaw), Math.cos(Math.atan2(l.z - at.z, l.x - at.x) - yaw)));
  const leve = Math.atan2(l.y - HAUTEUR_OEIL, d) - TANGAGE_D_ARRIVEE;
  if (e > (34 * Math.PI) / 180 || leve > (55 * Math.PI) / 180) return 0;
  return l.rayon / (d * Math.tan((34 * Math.PI) / 180));
};

describe('en entrant, aucune lampe devant les yeux', () => {
  /** Le deux-pièces du banc, tel qu'il sort d'un scan, une lampe par pièce : où l'on arrive, et cette lampe. */
  const entrer = async (luminaire?: { modele: string }) => {
    const fenetre = ((globalThis as { window?: unknown }).window ??= {}) as Record<string, unknown>;
    Object.assign(fenetre, { essai: {}, performance: { now: () => 0 } });
    const r = await scanner({ dire() {} }, new Map([['scan', 't2']]) as never).stopRoomScan();
    useScanStore.getState().finalize(r as never);
    const { rooms, walls } = useScanStore.getState();
    const salon = rooms.find((x) => x.name === 'Séjour')!;
    const murs = walls.filter((w) => salon.wallIds!.includes(w.id));
    const moyenne = (k: 'x' | 'z') => murs.reduce((t, w) => t + w.a[k] + w.b[k], 0) / murs.length / 2;
    const at = { x: moyenne('x'), z: moyenne('z') };
    useScanStore.setState({ ceiling: [{ id: 'lampe', kind: 'dcl', roomId: salon.id, at, luminaire }] } as never);
    jest.useFakeTimers();
    let t!: TestRenderer.ReactTestRenderer;
    act(() => { t = TestRenderer.create(<Exploration visible onClose={() => {}} />); });
    act(() => { jest.advanceTimersByTime(1000); });
    // La caméra compte son lacet depuis les z croissants.
    const c = t.root.findAll((n) => n.type === ('RoomScanVisite' as never))[0].props.camera as number[];
    act(() => t.unmount());
    jest.useRealTimers();
    return { at: { x: c[0], z: c[2] }, yaw: Math.PI / 2 - c[3], lampe: { ...at, y: 2.1, rayon: 0.225 } };
  };

  it('le deux-pièces ne s’ouvre plus le nez dans un abat-jour', async () => {
    const { at, yaw, lampe } = await entrer({ modele: 'abat-jour' });
    expect(partDeLImage(at, yaw, lampe)).toBeLessThan(0.25);
  });

  it.each([[5, 4.2], [4, 4], [6, 3.5], [3.6, 3.2], [8, 6]])('dans une pièce de %s × %s m, où que pende la lampe', (l, p) => {
    const v = piece(l, p);
    const depart = pointDeDepart(v.walls, v.rooms, v.obstacles);
    for (const u of [0.25, 0.4, 0.5, 0.6, 0.75]) for (const w of [0.3, 0.5, 0.7]) for (const y of [1.9, 2.1]) {
      const lampe = { x: l * u, z: p * w, y, rayon: 0.25 };
      const a = regardDArrivee(depart, { ...v, lampes: [lampe] })!;
      expect({ u, w, y, part: partDeLImage(a.at, a.yaw, lampe) < 0.3 }).toEqual({ u, w, y, part: true });
    }
  });
});

describe('une suspension ne se met pas d’office où l’on marche', () => {
  const pend = (l: { descente?: number }) => l.descente !== undefined;

  it('sous un plafond ordinaire, hors d’une table, la lampe est collée au plafond', () => {
    for (const usage of ['sejour', 'chambre', 'bureau', 'cuisine', 'circulation', undefined] as const)
      for (const hauteur of [2.2, 2.4, 2.5, 2.6, undefined])
        expect({ usage, hauteur, pend: pend(luminaireParDefaut('dcl', { usage, hauteur })) }).toEqual({ usage, hauteur, pend: false });
  });

  it('au-dessus de la table, elle descend', () => {
    expect(pend(luminaireParDefaut('dcl', { usage: 'sejour', hauteur: 2.5, surMeuble: true }))).toBe(true);
  });

  it('choisie ailleurs, elle laisse 2,10 m sous elle dès que le plafond le permet', () => {
    for (const m of LUMINAIRES.filter((x) => x.descente)) for (const hauteur of [2.6, 2.7, 3, 4]) {
      const l = luminaireDe({ modele: m.id }, 'dcl', { usage: 'sejour', hauteur });
      expect({ m: m.id, hauteur, bas: hauteur - l.descente! >= 2.09 }).toEqual({ m: m.id, hauteur, bas: true });
      expect(empriseDe(l).large).toBeGreaterThan(0);
    }
  });
});

describe('les idées de lumière ne pendent rien sur le chemin', () => {
  const contour = [{ x: 0, z: 0 }, { x: 4.5, z: 0 }, { x: 4.5, z: 4 }, { x: 0, z: 4 }];
  const porte = (x: number, z: number) => ({ a: { x: x - 0.4, z }, b: { x: x + 0.4, z }, type: 'door' as const });
  const auCentre = (ouvertures: ReturnType<typeof porte>[]) =>
    proposerEclairage({ contour, trame: 0, hauteur: 2.5, usage: 'sejour', ouvertures, meubles: [] })
      .flatMap((q) => q.points).filter((p) => p.luminaire.descente && Math.hypot(p.at.x - 2.25, p.at.z - 2) < 0.6);

  it('une suspension au centre d’un salon à une porte, aucune entre deux portes face à face', () => {
    expect(auCentre([porte(2.25, 0)]).length).toBeGreaterThan(0);
    expect(auCentre([porte(2.25, 0), porte(2.25, 4)])).toHaveLength(0);
  });
});
