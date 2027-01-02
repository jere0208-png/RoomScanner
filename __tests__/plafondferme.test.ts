/**
 * SOUS UN PLAFOND, AUCUNE BANDE DE CIEL — superviseur, 02/01/2027 : en visite,
 * un mur plus bas que les autres laissait voir le ciel au-dessus de lui.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import { logementPret } from '../src/data/logements';
import { useScanStore } from '../src/store/scanStore';
import { hauteurDeLaPiece, roomParts, type WallSeg } from '../src/geometry/floorplan';
import { buildScene } from '../src/geometry/scene3d';
import { MAQUETTE } from '../src/ui/maquette';

const st = () => useScanStore.getState();
const poser = (cle: string, h: (w: WallSeg, i: number) => number) => {
  st().ouvrirExemple();
  if (cle !== 'exemple') {
    const { walls, openings, rooms } = logementPret(cle as 'studio');
    useScanStore.setState({ walls, openings, rooms });
  }
  useScanStore.setState({ walls: st().walls.map((w, i) => ({ ...w, height: h(w, i), yCenter: h(w, i) / 2 })) });
};
const scene = (plafonds: boolean) => buildScene(st().walls, st().openings, [], { palette: MAQUETTE, showSurfaces: true, plafonds, rooms: st().rooms }).faces;

/** Le long de chaque pièce, à deux centimètres sous son plafond : un pan de mur ferme-t-il ? */
const ciel = (): string[] => {
  const pans = scene(true).filter((f) => f.wallId && f.fill && f.normal && Math.abs(f.normal.y) < 0.1 && f.pts.length === 4);
  const vus: string[] = [];
  for (const p of roomParts(st().walls, st().rooms)) {
    const c = p.surface!.pts;
    const y = (hauteurDeLaPiece(p) || 2.5) - 0.02;
    c.forEach((a, n) => {
      const b = c[(n + 1) % c.length];
      for (const t of [0.2, 0.5, 0.8]) {
        const q = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
        const ferme = pans.some((f) => {
          const [u, v] = f.pts;
          const l = Math.hypot(v.x - u.x, v.z - u.z);
          if (l < 1e-3 || Math.min(...f.pts.map((r) => r.y)) > y || Math.max(...f.pts.map((r) => r.y)) < y) return false;
          const s = ((q.x - u.x) * (v.x - u.x) + (q.z - u.z) * (v.z - u.z)) / l;
          return s > -0.01 && s < l + 0.01 && Math.abs((q.x - u.x) * (v.z - u.z) - (q.z - u.z) * (v.x - u.x)) / l < 0.3;
        });
        if (!ferme) vus.push(`${st().rooms.find((r) => r.id === p.roomId)?.name} ${q.x.toFixed(1)} / ${q.z.toFixed(1)}`);
      }
    });
  }
  return vus;
};

const MELEES = [2.64, 2.47, 2.5, 2.55, 2.4];
it.each(['exemple', 'studio', 't2', 't3'])('%s : murs de hauteurs mêlées, aucun ciel sous le plafond', (cle) => {
  poser(cle, (_, i) => MELEES[i % MELEES.length]);
  expect(ciel()).toEqual([]);
});

it('une façade abaissée à 2,30 se ferme en visite, et garde sa hauteur en maquette', () => {
  poser('exemple', (w) => (/^sud/.test(w.id) ? 2.3 : 2.5));
  expect(ciel()).toEqual([]);
  const sud = st().walls.find((w) => /^sud/.test(w.id))!;
  const haut = (plafonds: boolean) => Math.max(...scene(plafonds).filter((f) => f.wallId === sud.id && f.fill).flatMap((f) => f.pts.map((p) => p.y)));
  expect(haut(false)).toBeCloseTo(2.3, 2);
  expect(haut(true)).toBeCloseTo(2.5, 2);
});

it('un muret entre deux pièces et un garde-corps restent bas', () => {
  for (const h of [1.1, 2]) {
    poser('exemple', () => 2.5);
    const refend = st().walls.find((w) => !/^(nord|sud|est|ouest)/.test(w.id))!;
    useScanStore.setState({ walls: st().walls.map((w) => (w.id === refend.id ? { ...w, height: h, yCenter: h / 2 } : w)) });
    expect(Math.max(...scene(true).filter((f) => f.wallId === refend.id && f.fill).flatMap((f) => f.pts.map((p) => p.y)))).toBeCloseTo(h, 2);
  }
  poser('exemple', (w) => (/^sud/.test(w.id) ? 1.05 : 2.5));
  const sud = st().walls.find((w) => /^sud/.test(w.id))!;
  expect(Math.max(...scene(true).filter((f) => f.wallId === sud.id && f.fill).flatMap((f) => f.pts.map((p) => p.y)))).toBeCloseTo(1.05, 2);
});
