/**
 * LA PORTE À DEUX VANTAUX EN A DEUX EN 3D — tour 3, testeur 3D.
 *
 * Le scan pose `vantaux: 2` sur toute porte de 1,20 m et plus. Le plan, le
 * PDF et le DXF dessinaient deux battants ; la maquette, un seul vantail de
 * 1,40 m, qui butait dans un canapé que le plan disait hors de portée.
 */
import type { ObjectData } from 'react-native-room-scan';
import { buildScene, type ScenePalette } from '../src/geometry/scene3d';
import { modeleDe, type PoseDeMeuble } from '../src/geometry/modeles3d';
import { obstaclesDeLaVisite } from '../src/geometry/exploration';
import type { WallSeg } from '../src/geometry/floorplan';

const PAL = new Proxy({}, { get: () => '#CCCCCC' }) as ScenePalette;
const mur = (id: string, ax: number, az: number, bx: number, bz: number, roomId: string): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId,
});
/** Deux pièces côte à côte, la cloison en x = 4. */
const MURS = [
  mur('n', 0, 0, 4, 0, 'r1'), mur('e', 4, 0, 4, 3, 'r1'), mur('s', 4, 3, 0, 3, 'r1'), mur('o', 0, 3, 0, 0, 'r1'),
  mur('n2', 4, 0, 7, 0, 'r2'), mur('e2', 7, 0, 7, 3, 'r2'), mur('s2', 7, 3, 4, 3, 'r2'), mur('o2', 4, 3, 4, 0, 'r2'),
];
const ROOMS = [{ id: 'r1' }, { id: 'r2' }];
const double: WallSeg = {
  id: 'p', type: 'door', a: { x: 4, z: 0.8 }, b: { x: 4, z: 2.2 }, height: 2.05, yCenter: 1.025, roomId: 'r1', vantaux: 2,
};
const boite = (id: string, cx: number, cz: number, w: number, d: number): ObjectData => ({
  id, category: 'sofa', width: w, depth: d, height: 0.8,
  transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, cx, 0.4, cz, 1],
});
const pose = (objects: ObjectData[] = []): PoseDeMeuble =>
  (buildScene(MURS, [double], objects, { palette: PAL, showSurfaces: true, rooms: ROOMS }).meubles ?? []).find(
    (m) => m.category === 'porte3d',
  )!;
const attr = (m: PoseDeMeuble, k: string) => (m.attributes ?? []).find((a) => a.startsWith(`${k}:`))?.split(':')[1];

describe('la porte à deux vantaux', () => {
  it('ouvre ses deux vantaux, chacun de son tableau', () => {
    const p = pose();
    expect(attr(p, 'PorteVantaux')).toBe('2');
    expect(attr(p, 'PorteAngle')).toBe('85');
    expect(attr(p, 'PorteAngle2')).toBe('85');
  });

  it('ouverte, elle ne s’avance que d’un demi-passage', () => {
    let loin = 0;
    for (const g of modeleDe(pose()).groupes) for (let k = 2; k < g.v.length; k += 8) loin = Math.max(loin, Math.abs(g.v[k]));
    expect(loin).toBeGreaterThan(0.5);
    expect(loin).toBeLessThan(0.85);
  });

  it('un canapé à 85 cm du seuil ne la gêne plus, comme sur le plan', () => {
    const p = pose([boite('c1', 2.65, 1.5, 0.9, 2), boite('c2', 5.4, 1.5, 0.9, 2)]);
    expect(attr(p, 'PorteAngle')).toBe('85');
    expect(attr(p, 'PorteAngle2')).toBe('85');
  });

  it('un meuble devant un seul vantail ne retient que celui-là', () => {
    const p = pose([boite('m1', 3.6, 0.8, 0.5, 0.5), boite('m2', 4.5, 0.8, 0.5, 0.5)]);
    const angles = [attr(p, 'PorteAngle'), attr(p, 'PorteAngle2')].map(Number).sort((a, b) => a - b);
    expect(angles[0]).toBeLessThan(85);
    expect(angles[1]).toBe(85);
  });

  it('dans la visite, deux demi-vantaux arrêtent la marche, pas un vantail de 1,40 m', () => {
    const p = pose();
    const obs = obstaclesDeLaVisite(MURS, [double], [], ROOMS as never, [p] as never);
    const vantaux = obs.filter((o) => o.kind === 'meuble') as { coins: { x: number; z: number }[] }[];
    expect(vantaux).toHaveLength(2);
    for (const v of vantaux) {
      const l = Math.hypot(v.coins[1].x - v.coins[0].x, v.coins[1].z - v.coins[0].z);
      expect(l).toBeCloseTo(0.7, 1);
    }
  });
});
