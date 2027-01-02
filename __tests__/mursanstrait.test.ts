/**
 * UN MUR SE LIT D'UN SEUL TENANT, EN VISITE AUSSI — 02/01/2027 : au pied de
 * chaque cloison, et là où les murs d'une pièce ajoutée rejoignent une façade,
 * un bout caché dans la maçonnerie affleurait au nu du mur : un trait
 * pointillé de haut en bas. Aucune face ne doit toucher un nu entre deux
 * morceaux du même plan.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import { useScanStore } from '../src/store/scanStore';
import type { WallSeg } from '../src/geometry/floorplan';
import { buildScene, type Face3D } from '../src/geometry/scene3d';
import { MAQUETTE } from '../src/ui/maquette';

const st = () => useScanStore.getState();
const MI_HAUTEUR = 2.3;

/** Les pans verticaux à hauteur de linteau, vus de dessus : un segment chacun. */
const pans = () => {
  const { faces } = buildScene(st().walls, st().openings, [], { palette: MAQUETTE, showSurfaces: true, plafonds: true, rooms: st().rooms });
  return faces.flatMap((f: Face3D) => {
    if (f.pts.length !== 4 || f.plinthe || !f.fill) return [];
    const ys = f.pts.map((p) => p.y);
    if (Math.min(...ys) > MI_HAUTEUR || Math.max(...ys) < MI_HAUTEUR) return [];
    const [a, b] = f.pts;
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    return l < 0.02 || !f.normal ? [] : [{ a, b, l, n: f.normal, u: { x: (b.x - a.x) / l, z: (b.z - a.z) / l } }];
  });
};

const traits = (): string[] => {
  const l = pans();
  const vus: string[] = [];
  for (const g of l)
    for (const [p, loin] of [[g.a, g.b], [g.b, g.a]]) {
      const enTravers = l.filter((f) => Math.abs(f.u.x * g.u.z - f.u.z * g.u.x) > 0.1);
      /** De quel côté du nu part ce pan : derrière (−1), devant (1). */
      const cote = (f: (typeof l)[number], q = loin) => Math.sign((q.x - p.x) * f.n.x + (q.z - p.z) * f.n.z);
      const nu = (s: number) =>
        enTravers.find((f) => {
          const t = (p.x - f.a.x) * f.u.x + (p.z - f.a.z) * f.u.z + s;
          return Math.abs((p.x - f.a.x) * f.u.z - (p.z - f.a.z) * f.u.x) < 1e-3 && t > 0 && t < f.l && cote(f) < 0;
        });
      const f = nu(0.01);
      if (!f || !nu(-0.01)) continue;
      // Un pan qui part devant, du même point : c'est un angle, et un angle se voit.
      const angle = l.some((h) => [[h.a, h.b], [h.b, h.a]].some(([q, r]) => Math.hypot(q.x - p.x, q.z - p.z) < 1e-3 && (r.x - p.x) * f.n.x + (r.z - p.z) * f.n.z > 1e-3));
      if (!angle) vus.push(`${p.x.toFixed(2)} / ${p.z.toFixed(2)}`);
    }
  // Un bout caché à moins de trois centimètres derrière un nu : vu par la tranche, il perce.
  for (const g of l)
    for (const p of [g.a, g.b])
      for (const f of l) {
        const t = (p.x - f.a.x) * f.u.x + (p.z - f.a.z) * f.u.z;
        const fond = (f.a.x - p.x) * f.n.x + (f.a.z - p.z) * f.n.z;
        if (fond > 2e-3 && fond < 0.025 && t > 0.02 && t < f.l - 0.02 && Math.abs(f.u.x * g.u.z - f.u.z * g.u.x) > 0.1) vus.push(`perce à ${(fond * 100).toFixed(1)} cm en ${p.x.toFixed(2)} / ${p.z.toFixed(2)}`);
      }
  // Une fente : deux pans du même nu, tournés du même côté, à moins de trois centimètres l'un de l'autre.
  for (const f of l)
    for (const g of l) {
      if (f === g || f.n.x * g.n.x + f.n.z * g.n.z < 0.999 || Math.abs((g.a.x - f.a.x) * f.u.z - (g.a.z - f.a.z) * f.u.x) > 1e-3) continue;
      const t = (p: { x: number; z: number }) => (p.x - f.a.x) * f.u.x + (p.z - f.a.z) * f.u.z;
      const debut = Math.min(t(g.a), t(g.b));
      // Deux pans du même nu l'un sur l'autre : leurs lumières ne se raccordent pas.
      const sur = Math.min(f.l, Math.max(t(g.a), t(g.b))) - Math.max(0, debut);
      if (sur > 2e-3) vus.push(`recouvrement de ${sur.toFixed(2)} en ${(f.a.x + f.u.x * Math.max(0, debut)).toFixed(2)} / ${(f.a.z + f.u.z * Math.max(0, debut)).toFixed(2)}`);
      if (debut > f.l + 2e-3 && debut < f.l + 0.03 && !l.some((h) => h.n.x * f.n.x + h.n.z * f.n.z > 0.999 && Math.abs((h.a.x - f.a.x) * f.u.z - (h.a.z - f.a.z) * f.u.x) < 1e-3 && Math.min(t(h.a), t(h.b)) < f.l + 1e-3 && Math.max(t(h.a), t(h.b)) > debut - 1e-3))
        vus.push(`fente ${(f.a.x + f.u.x * f.l).toFixed(2)} / ${(f.a.z + f.u.z * f.l).toFixed(2)}`);
    }
  return [...new Set(vus)];
};

it('l’appartement d’exemple, puis un WC ajouté contre chacun de ses murs', () => {
  st().ouvrirExemple();
  expect(traits()).toEqual([]);
  const mal: string[] = [];
  const depart = useScanStore.getState();
  for (const mur of [undefined, ...st().walls.map((w) => w.id)]) {
    useScanStore.setState(depart);
    if (!st().poserUnePiece(1.4, 1, 'WC', mur ? { mur } : undefined)) continue;
    mal.push(...traits().map((t) => `${mur} : ${t}`));
  }
  expect(mal).toEqual([]);
});

it('deux pièces ajoutées, contre tous les murs deux à deux', () => {
  st().ouvrirExemple();
  const mal: string[] = [];
  const depart = useScanStore.getState();
  for (const un of depart.walls.map((w) => w.id)) {
    useScanStore.setState(depart);
    if (!st().poserUnePiece(2, 2.4, 'Salle de bains', { mur: un })) continue;
    const suite = useScanStore.getState();
    for (const deux of suite.walls.filter((w) => w.type === 'wall').map((w) => w.id)) {
      useScanStore.setState(suite);
      if (!st().poserUnePiece(3, 3.5, 'Chambre', { mur: deux })) continue;
      mal.push(...traits().map((t) => `${un} puis ${deux} : ${t}`));
    }
  }
  expect([mal.length, mal.slice(0, 12)]).toEqual([0, []]);
});

/** Une chambre de 2,6 × 3,5 m ; les murs du nord, de l'est, du sud, de l'ouest, à ces hauteurs. */
const chambre = (hauteurs: number[], couleur?: string) => {
  const c = [{ x: 0, z: 0 }, { x: 2.6, z: 0 }, { x: 2.6, z: 3.5 }, { x: 0, z: 3.5 }];
  const walls = c.map((a, i): WallSeg => ({ id: `m${i}`, type: 'wall', a, b: c[(i + 1) % 4], height: hauteurs[i], yCenter: hauteurs[i] / 2, ...(couleur ? { color: couleur } : {}) }) as WallSeg);
  const rooms = [{ id: 'r', name: 'Chambre', wallIds: walls.map((w) => w.id) }];
  return buildScene(walls, [], [], { palette: MAQUETTE, showSurfaces: true, showTextures: true, rooms } as unknown as Parameters<typeof buildScene>[3]).faces;
};

it('deux murs de hauteurs différentes : le bout du plus haut se ferme au-dessus du plus bas', () => {
  const bouts = (hauteurs: number[]) =>
    chambre(hauteurs).flatMap((f) => {
      const [xs, zs, ys] = (['x', 'z', 'y'] as const).map((k) => f.pts.map((p) => p[k]));
      const large = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
      return f.pts.length === 4 && large < 0.5 && Math.max(...ys) > Math.min(...ys) + 1e-3 ? [`${Math.min(...ys).toFixed(2)} → ${Math.max(...ys).toFixed(2)}`] : [];
    });
  expect(bouts([2.47, 2.47, 2.47, 2.47])).toEqual([]);
  expect(bouts([2.64, 2.47, 2.47, 2.47])).toEqual(['2.47 → 2.64', '2.47 → 2.64']);
  expect(bouts([2.64, 2.47, 2.64, 2.64])).toEqual(['2.47 → 2.64', '2.47 → 2.64']);
});

it('la couleur relevée dans la pièce ne se voit pas sur la façade', () => {
  const faces = chambre([2.5, 2.5, 2.5, 2.5], '#F1C185').filter((f) => f.pts.length === 4 && Math.max(...f.pts.map((p) => p.y)) - Math.min(...f.pts.map((p) => p.y)) > 1);
  const dehors = (f: Face3D) => f.pts.every((p) => p.x < 0.01 || p.x > 2.59 || p.z < 0.01 || p.z > 3.49) && f.pts.some((p) => p.x < -0.01 || p.x > 2.61 || p.z < -0.01 || p.z > 3.51);
  const teintes = (l: Face3D[]) => [...new Set(l.map((f) => f.fill))];
  expect(teintes(faces.filter(dehors))).toEqual([MAQUETTE.wall]);
  expect(teintes(faces.filter((f) => !dehors(f)))).not.toContain(MAQUETTE.wall);
});
