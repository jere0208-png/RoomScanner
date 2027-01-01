/**
 * LE REGARD D'ARRIVÉE — la première image d'une pièce.
 *
 * On entrait dans la chambre devant le battant de sa porte, dans la salle d'eau
 * dos à la douche : le regard suivait la plus longue marche, pas la plus belle
 * vue (voir `src/geometry/arrivee.ts`).
 */
jest.mock('react-native-room-scan', () => ({
  RoomScan: { isSupported: jest.fn(async () => true), viewModel: jest.fn(async () => false) },
  scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  laserEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  RoomScanView: 'RoomScanView',
  RoomScanCanvas: 'RoomScanCanvas',
  RoomScanVisite: 'RoomScanVisite',
  poserCameraDeVisite: jest.fn(() => true),
  poserOrbiteDeMaquette: jest.fn(() => true),
  poserLeveeDeMaquette: jest.fn(() => true),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Exploration } from '../src/components/Exploration';
import { appartementExemple } from '../src/data/exemple';
import { regardDArrivee, TANGAGE_D_ARRIVEE, TROP_PRES } from '../src/geometry/arrivee';
import { obstaclesDeLaVisite, pointDeDepart } from '../src/geometry/exploration';
import { detectRooms, type Pt, type RoomShape, type WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25,
});
const boite = (l: number, p: number) => {
  const walls = [mur('n', 0, 0, l, 0), mur('e', l, 0, l, p), mur('s', l, p, 0, p), mur('o', 0, p, 0, 0)];
  const rooms = detectRooms(walls).map((r, i) => ({ ...r, id: `p${i}`, name: 'Pièce' })) as RoomShape[];
  return { walls, rooms, openings: [] as WallSeg[], objects: [], obstacles: obstaclesDeLaVisite(walls, [], [], rooms), roomId: rooms[0].id };
};
const vers = (yaw: number, t: number) => Math.abs(Math.atan2(Math.sin(yaw - t), Math.cos(yaw - t)));
/** Ce qu'on a devant soi dans une boîte vide. */
const devant = (at: Pt, yaw: number, l: number, p: number) => {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  return Math.min(c > 1e-9 ? (l - at.x) / c : c < -1e-9 ? -at.x / c : Infinity, s > 1e-9 ? (p - at.z) / s : s < -1e-9 ? -at.z / s : Infinity);
};

describe('le regard d’arrivée', () => {
  it('va dans la longueur d’un couloir, presque à l’horizontale', () => {
    const v = boite(6, 1.2);
    const a = regardDArrivee(pointDeDepart(v.walls, v.rooms, v.obstacles), v)!;
    expect(Math.min(vers(a.yaw, 0), vers(a.yaw, Math.PI))).toBeLessThan(0.1);
    expect(a.tangage).toBe(TANGAGE_D_ARRIVEE);
    expect(Math.abs(a.tangage)).toBeLessThan(0.09);
  });

  it.each([[6, 4], [3, 3], [2.4, 1.8], [2, 5], [9, 3]])('jamais le nez au mur dans une pièce de %s × %s m', (l, p) => {
    const v = boite(l, p);
    for (const at of [{ x: 0.5, z: 0.5 }, { x: l - 0.4, z: p / 2 }, { x: l / 2, z: p - 0.4 }]) {
      const a = regardDArrivee({ at, yaw: 0 }, v)!;
      expect(devant(a.at, a.yaw, l, p)).toBeGreaterThanOrEqual(TROP_PRES - 1e-6);
    }
  });

  it('garde la place quand elle est bonne', () => {
    const v = boite(6, 4);
    expect(regardDArrivee({ at: { x: 1.5, z: 2 }, yaw: 1 }, v)!.at).toEqual({ x: 1.5, z: 2 });
  });

  it('quitte l’embrasure d’une porte', () => {
    const v = boite(4, 3);
    const a = regardDArrivee({ at: { x: 0.02, z: 1.5 }, yaw: 0 }, v)!;
    expect(a.at.x).toBeGreaterThanOrEqual(0.35);
  });

  it('prend le luminaire dans le cadre, entre deux vues égales', () => {
    const v = boite(6, 6);
    const at = { x: 3, z: 3 };
    for (const l of [{ x: 4.8, z: 3 }, { x: 1.2, z: 3 }, { x: 3, z: 4.8 }]) {
      const a = regardDArrivee({ at, yaw: 0.3 }, { ...v, lampes: [{ ...l, y: 2.1 }] })!;
      expect(vers(a.yaw, Math.atan2(l.z - a.at.z, l.x - a.at.x))).toBeLessThan(0.3);
    }
  });

  it('ne lève pas la tête vers un luminaire au-dessus de soi', () => {
    const v = boite(6, 4);
    const [sans, avec] = [[], [{ x: 1.7, z: 2.2, y: 2.4 }]].map((lampes) => regardDArrivee({ at: { x: 1.5, z: 2 }, yaw: 0 }, { ...v, lampes })!);
    expect(avec).toEqual(sans);
  });
});

describe('dans la visite de l’exemple', () => {
  beforeAll(() => jest.useFakeTimers());
  afterAll(() => jest.useRealTimers());
  /** L'arrivée dans une pièce : la distance d'un meuble, et s'il est devant soi (1 : en plein milieu). */
  const entrer = (nom: string, category: string) => {
    const ex = appartementExemple();
    act(() => useScanStore.setState({ ...ex, niveauCourant: 0 } as never));
    let t!: TestRenderer.ReactTestRenderer;
    act(() => { t = TestRenderer.create(<Exploration visible onClose={() => {}} />); });
    act(() => { jest.advanceTimersByTime(50); });
    // Les commandes arrivent avec l'image.
    act(() => t.root.findAll((n) => n.type === ('RoomScanVisite' as never))[0].props.onPremiereImage());
    const aller = t.root.findAll((n) => n.props?.accessibilityLabel === `Aller dans : ${nom}` && typeof n.props?.onPress === 'function')[0];
    act(() => aller.props.onPress());
    act(() => { jest.advanceTimersByTime(1000); });
    // La caméra : l'œil, puis le lacet (0 = vers les z croissants) et le tangage.
    const c = t.root.findAll((n) => n.type === ('RoomScanVisite' as never))[0].props.camera as number[];
    const o = ex.objects.find((x) => x.category === category)!;
    const [dx, dz] = [o.transform[12] - c[0], o.transform[14] - c[2]];
    act(() => t.unmount());
    return { loin: Math.hypot(dx, dz), devant: (Math.sin(c[3]) * dx + Math.cos(c[3]) * dz) / Math.hypot(dx, dz) };
  };
  it('la chambre s’ouvre sur le lit, pas sur le battant de sa porte', () => {
    expect(entrer('Chambre', 'bed').devant).toBeGreaterThan(0.85);
  });
  it('le séjour montre le canapé et sa profondeur, pas la table basse sous le nez', () => {
    const canape = entrer('Séjour-cuisine', 'sofa');
    expect(canape.devant).toBeGreaterThan(0.85);
    expect(canape.loin).toBeGreaterThan(3.5);
  });
});
