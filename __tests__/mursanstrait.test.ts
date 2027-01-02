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
