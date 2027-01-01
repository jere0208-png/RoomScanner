/**
 * POSER AU MUR, ET LE PLAN (planche 47) : un geste, un « Annuler » ; l'objet suit son
 * mur ; une porte ajoutée dessus se signale ; le double s'aligne ; un mur se touche
 * aussi de dessus.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}), removeItem: jest.fn(async () => {}) }));
import type { ObjectData } from 'react-native-room-scan';
import { objetNeuf, objetPose } from '../src/components/mur/articles';
import { catalogItem } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { cameraOrbite, projeterParLaCamera } from '../src/geometry/maquette3d';
import { accrochesSurUneBaie, faceDePose, murDeLObjet, murSousLeDoigt, murVuDeDessus, placeDuDouble, pointDuMur, poseSurLeMur, rayonDuDoigt, reperesDuMur, type Pose } from '../src/geometry/poserAuMur';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number, type: WallSeg['type'] = 'wall', plus: Partial<WallSeg> = {}): WallSeg =>
  ({ id, type, a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...plus }) as WallSeg;
const PIECE = [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('o', 0, 4, 0, 0)];
const DEDANS = { x: 2.5, z: 2 };
const face = () => faceDePose(st().walls, 'n', DEDANS)!;
const POSE: Pose = { x: 2, y: 1.4, w: 1, h: 0.25, d: 0.22 };

beforeEach(() => {
  st().reset();
  useScanStore.setState({ screen: 'result', walls: PIECE, openings: [], objects: [], rooms: [{ id: 'r', name: 'Salon', wallIds: ['n', 'e', 's', 'o'], floor: null }] as never });
});
const poser = (p: Pose = POSE): ObjectData => {
  const o = objetNeuf(catalogItem('etagereFlottante')!, 'r', face(), p, 0);
  st().mettreAuMur(o);
  return o;
};
const ici = (id: string) => poseSurLeMur(face(), st().objects.find((o) => o.id === id)!, 0);

it('ce qui est posé est relu à la même place, au millimètre : rien ne saute en sortant', () => {
  const p = ici(poser().id);
  for (const k of ['x', 'y', 'w', 'h', 'd'] as const) expect(p[k]).toBeCloseTo(POSE[k], 6);
});

it('un geste, un « Annuler » : la pose, puis chaque déplacement', () => {
  const o = poser();
  st().mettreAuMur(objetPose(o, face(), { ...POSE, x: 3 }, 0));
  st().mettreAuMur(objetPose(o, face(), { ...POSE, x: 3.5, w: 1.4 }, 0));
  st().undo();
  expect(ici(o.id).x).toBeCloseTo(3, 6);
  st().undo();
  expect(ici(o.id).x).toBeCloseTo(2, 6);
  st().undo();
  expect(st().objects).toHaveLength(0);
});

it('un objet verrouillé ne bouge pas', () => {
  const o = poser();
  st().verrouillerMeuble(o.id, true);
  st().mettreAuMur(objetPose(o, face(), { ...POSE, x: 3 }, 0));
  expect(ici(o.id).x).toBeCloseTo(2, 6);
});

it('le mur déplacé, l’objet suit : toujours contre lui, à la même hauteur', () => {
  const o = poser();
  st().moveWall('n', 0, -0.6, false);
  const apres = st().objects.find((x) => x.id === o.id)!;
  expect(murDeLObjet(st().walls, apres)?.mur).toBe('n');
  const p = ici(o.id);
  expect(p.x).toBeCloseTo(2, 2);
  expect(p.y).toBeCloseTo(1.4, 6);
});

it('une porte ajoutée dessus : signalée, l’objet reste', () => {
  const o = poser();
  const porte = mur('p', 1.6, 0, 2.4, 0, 'door', { height: 2.04, yCenter: 1.02 });
  useScanStore.setState({ openings: [porte] });
  expect(st().objects).toHaveLength(1);
  const vus = accrochesSurUneBaie(st().walls, [porte], st().objects, 0);
  expect(vus.map((v) => [v.objet.id, v.baie.genre])).toEqual([[o.id, 'porte']]);
  // À côté, ou au-dessus, rien à dire.
  expect(accrochesSurUneBaie(st().walls, [mur('p', 3, 0, 3.8, 0, 'door', { height: 2.04, yCenter: 1.02 })], st().objects, 0)).toEqual([]);
  st().mettreAuMur(objetPose(o, face(), { ...POSE, y: 2.1 }, 0));
  expect(accrochesSurUneBaie(st().walls, [porte], st().objects, 0)).toEqual([]);
});

describe('le double', () => {
  const reperes = () => reperesDuMur(face(), st().walls, [], st().objects, (o) => o.id, 0);
  it('une étagère se double à l’aplomb ; la troisième garde l’écart des deux premières', () => {
    const a = poser();
    const b = placeDuDouble(face(), POSE, reperes(), a.id)!;
    expect(b.x).toBeCloseTo(2, 6);
    expect(b.y).toBeCloseTo(1.4 + 0.25 + 0.3, 6);
    const serree = poser({ ...POSE, y: 1.4 + 0.25 + 0.2 });
    const c = placeDuDouble(face(), POSE, reperes(), a.id)!;
    expect(c.x).toBeCloseTo(2, 6);
    expect(c.y).toBeCloseTo(1.4 - 0.25 - 0.2, 6);
    expect(serree.id).not.toBe(a.id);
  });
  it('un cadre se double à côté, à la même hauteur', () => {
    const cadre: Pose = { x: 2, y: 1.4, w: 0.4, h: 0.5, d: 0.03 };
    const b = placeDuDouble(face(), cadre, [], 'x')!;
    expect(b.y).toBeCloseTo(1.4, 6);
    expect(b.x).toBeCloseTo(2.5, 6);
  });
  it('un mur plein n’en reçoit pas', () => {
    const plein: Pose = { x: 2.5, y: 0.3, w: 4.9, h: 2, d: 0.3 };
    expect(placeDuDouble(face(), plein, [], 'x')).toBeNull();
  });
});

describe('le mur vu de dessus', () => {
  const layout = { w: 402, h: 874 };
  const cam = cameraOrbite({ theta: 0, tilt: 0, zoom: 1, ox: 0, oy: 0 } as never, { x: 2.5, y: 1.25, z: 2 }, 3.4, layout, 2.5);
  const vers = (p: { x: number; y: number; z: number }) => projeterParLaCamera(cam, p, layout);
  const faces = PIECE.map((w) => faceDePose(PIECE, w.id, DEDANS)!);
  it('la tranche touchée donne son mur ; le milieu du sol, aucun', () => {
    for (const f of faces) {
      const s = vers(pointDuMur(f, f.len / 2, 2.5));
      const r = rayonDuDoigt(cam, s, layout);
      expect((murSousLeDoigt(r, faces) ?? murVuDeDessus(r, faces, s, vers))?.face.mur).toBe(f.mur);
    }
    const s = vers({ x: 2.5, y: 0, z: 2 });
    const r = rayonDuDoigt(cam, s, layout);
    expect(murSousLeDoigt(r, faces) ?? murVuDeDessus(r, faces, s, vers)).toBeNull();
  });
});
