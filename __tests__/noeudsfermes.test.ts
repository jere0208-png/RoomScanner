/**
 * AU PIED D'UNE CLOISON, LE MUR EST PLEIN — 02/01/2027 : trois murs qui se
 * rejoignent laissent entre leurs onglets un coin de maçonnerie. Dès que leurs
 * hauteurs différaient, comme après un scan, on voyait le jour à travers. Des
 * regards plongent sur chaque nœud, de partout : le premier pan touché doit se
 * montrer de face. Un pan vu de dos, c'est l'intérieur d'un mur.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import { logementPret } from '../src/data/logements';
import { useScanStore } from '../src/store/scanStore';
import { jonctionsDeMurs } from '../src/geometry/floorplan';
import { pansPleins } from '../src/geometry/lumiereCachee';
import { buildScene, type Face3D, type P3 } from '../src/geometry/scene3d';
import { MAQUETTE } from '../src/ui/maquette';

const st = () => useScanStore.getState();

/** Où le regard touche ce triangle, ou l'infini. */
const touche = (o: P3, d: P3, a: P3, b: P3, c: P3): number => {
  const [e1, e2] = [b, c].map((p) => ({ x: p.x - a.x, y: p.y - a.y, z: p.z - a.z }));
  const h = { x: d.y * e2.z - d.z * e2.y, y: d.z * e2.x - d.x * e2.z, z: d.x * e2.y - d.y * e2.x };
  const det = e1.x * h.x + e1.y * h.y + e1.z * h.z;
  if (Math.abs(det) < 1e-9) return Infinity;
  const s = { x: o.x - a.x, y: o.y - a.y, z: o.z - a.z };
  const u = (s.x * h.x + s.y * h.y + s.z * h.z) / det;
  const q = { x: s.y * e1.z - s.z * e1.y, y: s.z * e1.x - s.x * e1.z, z: s.x * e1.y - s.y * e1.x };
  const v = (d.x * q.x + d.y * q.y + d.z * q.z) / det;
  const t = (e2.x * q.x + e2.y * q.y + e2.z * q.z) / det;
  return u < 0 || v < 0 || u + v > 1 || t < 1e-4 ? Infinity : t;
};

const trous = (): string[] => {
  const { walls, openings, rooms } = st();
  const { faces } = buildScene(walls, openings, [], { palette: MAQUETTE, showSurfaces: true, rooms });
  const murs = faces.filter((f: Face3D) => (f.wallId || f.coeur) && f.fill && f.normal && f.pts.length >= 3 && !f.plinthe && !f.ownerId);
  const vus: string[] = [];
  for (const j of jonctionsDeMurs(walls)) {
    const c = { x: j.reduce((s, p) => s + p.x, 0) / j.length, z: j.reduce((s, p) => s + p.z, 0) / j.length };
    const autour = murs.filter((f) => f.pts.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < 1) || f.pts.length > 3);
    const haut = Math.max(...walls.filter((w) => [w.a, w.b].some((p) => Math.hypot(p.x - c.x, p.z - c.z) < 0.3)).map((w) => w.height));
    for (let az = 0; az < 24; az++)
      for (const el of [0.5, 0.9, 1.3]) {
        const d = { x: Math.cos((az * Math.PI) / 12 + 0.03) * Math.cos(el), y: -Math.sin(el), z: Math.sin((az * Math.PI) / 12 + 0.03) * Math.cos(el) };
        for (const [dx, dz] of [[0, 0], [0.05, 0.02], [-0.04, 0.05], [0.03, -0.06], [-0.05, -0.03]]) {
          const o = { x: c.x + dx - d.x * 2, y: haut - 0.06 - d.y * 2, z: c.z + dz - d.z * 2 };
          let [pres, de]: [number, Face3D | null] = [Infinity, null];
          for (const f of autour)
            for (let k = 1; k + 1 < f.pts.length; k++) {
              const t = touche(o, d, f.pts[0], f.pts[k], f.pts[k + 1]);
              if (t < pres) [pres, de] = [t, f];
            }
          if (de && de.normal!.x * d.x + de.normal!.y * d.y + de.normal!.z * d.z > 1e-6) vus.push(`${c.x.toFixed(2)} / ${c.z.toFixed(2)}`);
        }
      }
  }
  return [...new Set(vus)];
};

/** Les hauteurs d'un vrai scan : chaque mur a la sienne, à quelques centimètres ou à vingt. */
const hauteurs = (l: number[], cle?: 'studio' | 't2' | 't3') => {
  st().ouvrirExemple();
  if (cle) {
    const { walls, openings, rooms } = logementPret(cle);
    useScanStore.setState({ walls, openings, rooms });
  }
  useScanStore.setState({ walls: st().walls.map((w, i) => ({ ...w, height: l[i % l.length], yCenter: l[i % l.length] / 2 })) });
};

it.each([[[2.5]], [[2.47, 2.64]], [[2.64, 2.5, 2.47]], [[2.3, 2.5, 2.7, 2.4, 2.55]], [[2.7, 2.5, 2.5, 2.5]]])('hauteurs %j : aucun nœud ouvert', (l) => {
  hauteurs(l);
  expect(jonctionsDeMurs(st().walls).length).toBeGreaterThan(4);
  expect(trous()).toEqual([]);
});

it.each(['studio', 't2', 't3'] as const)('%s, hauteurs mêlées : aucun nœud ouvert', (cle) => {
  hauteurs([2.64, 2.47, 2.5, 2.7, 2.4], cle);
  expect(trous()).toEqual([]);
});

it('le dessus du nœud arrête la lumière des lampes, comme le haut des murs', () => {
  hauteurs([2.5]);
  const { walls, openings, rooms } = st();
  const { faces } = buildScene(walls, openings, [], { palette: MAQUETTE, showSurfaces: true, rooms });
  const pans = pansPleins(faces);
  const manque: string[] = [];
  for (const j of jonctionsDeMurs(walls)) {
    const c = { x: j.reduce((s, p) => s + p.x, 0) / j.length, z: j.reduce((s, p) => s + p.z, 0) / j.length };
    const couvert = pans.some((p) => p.n.y > 0.9 && p.pts.every((q, k) => { const r = p.pts[(k + 1) % p.pts.length]; return (r.z - q.z) * (c.x - q.x) - (r.x - q.x) * (c.z - q.z) > -1e-6; }));
    if (!couvert) manque.push(`${c.x.toFixed(2)} / ${c.z.toFixed(2)}`);
  }
  expect(manque).toEqual([]);
});
