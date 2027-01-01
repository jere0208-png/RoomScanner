/**
 * DEUX PIÈCES VOISINES, UN SEUL MUR, UNE SEULE PORTE — le logement scanné pièce
 * par pièce, avec la dérive d'ARKit d'un passage à l'autre.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
}));
import { epaisseurDe, roomParts, segLength, type WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { DERIVES, LOGEMENTS, pieceParPiece, type Derive, type PieceParPiece } from '../tools/epreuves/pieceParPiece';
import { aire } from '../tools/epreuves/retoursDeRoomPlan';
import { hasard } from '../tools/epreuves/scenesDuScan';

const st = () => useScanStore.getState();
const mil = (w: WallSeg) => ({ x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 });

/** Passage après passage, comme l'iPhone les relivre : tous, à chaque fois. */
function scanner(l: PieceParPiece) {
  st().reset();
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  l.passages.forEach((_, i) => {
    const r = { modelPath: '', passages: i + 1, objects: [], surfaces: l.passages.slice(0, i + 1).flat(),
      ...(process.env.SANS ? {} : { lots: l.passages.slice(0, i + 1).map((p) => p.map((s) => s.id)) }) } as never;
    if (i === 0) st().finalize(r); else st().finalizeMerge(r);
  });
}

function juger(l: PieceParPiece) {
  scanner(l);
  const murs = st().walls.filter((w) => w.type === 'wall');
  const sols = roomParts(st().walls, st().rooms as never).map((p) => p.surface).filter((s) => s?.exact);
  const justes = l.pieces.map((c) => aire(c.map(([x, z]) => ({ x, z }))));
  const ecarts = justes.map((a) => Math.min(...sols.map((s) => Math.abs(s!.area - a) / a), 1));
  const cloisons = l.portes.map((p) => {
    const long = murs.filter((w) => {
      const L = segLength(w);
      const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
      if (Math.abs(p.enX ? u.x : u.z) < 0.95) return false;
      const t = (p.x - w.a.x) * u.x + (p.z - w.a.z) * u.z;
      return t > 0 && t < L && Math.abs((p.x - w.a.x) * u.z - (p.z - w.a.z) * u.x) < 0.45;
    });
    return { n: long.length, ecart: long.length === 1 ? epaisseurDe(long[0]) - p.epais : null };
  });
  const portes = l.portes.map((p) => st().openings.filter((o) => Math.hypot(mil(o).x - p.x, mil(o).z - p.z) < 0.6).length);
  return {
    pieces: sols.length === l.pieces.length,
    aires: ecarts.every((e) => e < 0.05),
    seules: cloisons.every((c) => c.n === 1),
    ecarts: cloisons.flatMap((c) => (c.ecart === null ? [] : [Math.abs(c.ecart)])),
    portes: portes.every((n) => n === 1) && st().openings.length === l.portes.length + l.dehors,
  };
}

export function tableau(quoi: string, derive: Derive, graine: number, n: number) {
  const r = Array.from({ length: n }, (_, i) => juger(pieceParPiece(hasard(graine + i), quoi, derive, { revient: !!process.env.REVIENT })));
  const e = r.flatMap((x) => x.ecarts).sort((a, b) => a - b);
  return {
    pieces: r.filter((x) => x.pieces).length, aires: r.filter((x) => x.aires).length, seules: r.filter((x) => x.seules).length,
    portes: r.filter((x) => x.portes).length, tout: r.filter((x) => x.pieces && x.aires && x.seules && x.portes).length,
    p50: Math.round((e[Math.floor(e.length / 2)] ?? 0) * 1000), p90: Math.round((e[Math.floor(e.length * 0.9)] ?? 0) * 1000),
  };
}
it('mesure', () => {
  const N = Number(process.env.N ?? 60), G = Number(process.env.G ?? 1000);
  for (const q of (process.env.Q?.split(',') ?? Object.keys(LOGEMENTS))) for (const d of Object.keys(DERIVES) as Derive[]) process.stdout.write(`${q} ${d} ${JSON.stringify(tableau(q, d, G, N))}\n`);
});
