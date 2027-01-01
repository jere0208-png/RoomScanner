/**
 * DEUX PIÈCES VOISINES, UN SEUL MUR, UNE SEULE PORTE — le logement scanné pièce
 * par pièce, avec la dérive d'ARKit d'un passage à l'autre.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
}));
import { epaisseurDe, roomParts, segLength, type WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { passagesRecales } from '../src/geometry/passagesRecales';
import { LOGEMENTS, pieceParPiece, type Derive, type PieceParPiece } from '../tools/epreuves/pieceParPiece';
import { aire } from '../tools/epreuves/retoursDeRoomPlan';
import { hasard } from '../tools/epreuves/scenesDuScan';

const st = () => useScanStore.getState();
const mil = (w: WallSeg) => ({ x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 });

const lotsDe = (l: PieceParPiece, n: number) => l.passages.slice(0, n).map((p) => p.map((s) => s.id));
/** Passage après passage, comme l'iPhone les relivre : tous, à chaque fois. */
function scanner(l: PieceParPiece, lots = true, memeOrigine = true) {
  st().reset();
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  l.passages.forEach((_, i) => {
    // Sans origine commune, Apple ne réunit rien : la pièce arrive seule, et se pose à côté.
    const r = { modelPath: '', passages: memeOrigine ? i + 1 : 1, objects: [], surfaces: memeOrigine ? l.passages.slice(0, i + 1).flat() : l.passages[i],
      ...(lots && memeOrigine ? { lots: lotsDe(l, i + 1) } : {}) } as never;
    if (i === 0) st().finalize(r); else st().finalizeMerge(r);
  });
}

function juger(l: PieceParPiece, lots = true, memeOrigine = true) {
  scanner(l, lots, memeOrigine);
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

/** `lots` éteint : ce que le plan en faisait avant, avec la même origine. */
function tableau(quoi: string, derive: Derive, { graine = 1000, n = 12, lots = true, revient = true } = {}) {
  const r = Array.from({ length: n }, (_, i) => juger(pieceParPiece(hasard(graine + i), quoi, derive, { revient }), lots));
  const e = r.flatMap((x) => x.ecarts).sort((a, b) => a - b);
  return { justes: r.filter((x) => x.pieces && x.aires && x.seules && x.portes).length, p90: e[Math.floor(e.length * 0.9)] ?? 0, ecarts: e };
}

/*
  LE GRAND TABLEAU, à la demande : PIECES=60 GRAINE=7000 (REVIENT=0, LOTS=0 pour
  les autres colonnes de `scan.md`).
*/
const N = Number(process.env.PIECES ?? 0);
(N ? it : it.skip)('le grand tableau', () => {
  const o = { n: N, graine: Number(process.env.GRAINE ?? 1000), lots: process.env.LOTS !== '0', revient: process.env.REVIENT !== '0' };
  for (const d of ['aucune', 'legere', 'moyenne', 'forte', 'extreme'] as Derive[]) {
    const t = Object.keys(LOGEMENTS).map((q) => tableau(q, d, o));
    const e = t.flatMap((x) => x.ecarts).sort((a, b) => a - b);
    const mm = (k: number) => Math.round(e[Math.floor(e.length * k)] * 1000);
    process.stdout.write(`${d} : ${t.map((x) => x.justes).join(' ')} = ${t.reduce((s, x) => s + x.justes, 0)} sur ${N * t.length} ; épaisseur à ${mm(0.5)} mm, neuf sur dix à ${mm(0.9)} mm\n`);
  }
}, 600000);

describe.each(Object.keys(LOGEMENTS))('%s, une pièce après l’autre', (quoi) => {
  it('chaque pièce à sa surface, une seule cloison, la porte une fois, l’épaisseur à 3 cm près', () => {
    for (const derive of ['aucune', 'moyenne'] as Derive[]) {
      const { justes, p90 } = tableau(quoi, derive);
      expect({ derive, justes }).toEqual({ derive, justes: 12 });
      expect(p90).toBeLessThan(0.03);
    }
  });
});

it('l’iPhone ne s’est pas reconnu : la pièce se pose à côté, comme avant, entière', () => {
  for (let i = 0; i < 12; i++) {
    const l = pieceParPiece(hasard(1000 + i), 'cote', 'legere', { revient: false });
    expect(juger(l, true, false).pieces).toBe(true);
    expect(st().rooms.filter((r) => r.aPlacer)).toHaveLength(1);
    const murs = st().walls.length;
    // Avec la même origine, elle est à sa place, et la cloison n'a plus qu'un mur.
    expect(juger(l)).toMatchObject({ pieces: true, portes: true });
    expect(st().rooms.filter((r) => r.aPlacer)).toHaveLength(0);
    expect(st().walls.length).toBeLessThan(murs);
  }
});

it('ARKit a beaucoup dérivé : les pièces tiennent, là où elles se perdaient', () => {
  const avec = tableau('carre', 'forte', { graine: 1010 });
  const sans = tableau('carre', 'forte', { graine: 1010, lots: false });
  expect(avec.justes).toBeGreaterThanOrEqual(11);
  expect(avec.p90).toBeLessThan(0.05);
  expect(sans.justes).toBeLessThan(avec.justes);
  expect(sans.p90).toBeGreaterThan(0.06);
});

describe('le passage remis à sa place', () => {
  const l = pieceParPiece(hasard(1003), 'cote', 'forte', { revient: true });
  const releve = { modelPath: '', passages: 2, objects: [], surfaces: l.passages.flat(), lots: lotsDe(l, 2) } as never as Parameters<typeof passagesRecales>[0];

  it('bouge d’un bloc : aucune cote ne change, le premier scan ne bouge pas', () => {
    const r = passagesRecales(releve);
    expect(r).not.toBe(releve);
    const n = l.passages[0].length;
    expect(r.surfaces!.slice(0, n)).toEqual(releve.surfaces!.slice(0, n));
    const place = (s: { transform?: number[] }) => [s.transform![12], s.transform![14]];
    const entre = (x: typeof releve) => Math.hypot(...place(x.surfaces![n]).map((v, i) => v - place(x.surfaces![n + 2])[i]));
    expect(entre(r)).toBeCloseTo(entre(releve), 6);
    expect(r.surfaces!.map((s) => s.length)).toEqual(releve.surfaces!.map((s) => s.length));
  });

  it('une deuxième fois, il y est déjà', () => {
    const r = passagesRecales(releve);
    const encore = passagesRecales(r);
    encore.surfaces!.forEach((s, i) => expect(Math.hypot(s.transform![12] - r.surfaces![i].transform![12], s.transform![14] - r.surfaces![i].transform![14])).toBeLessThan(0.02));
  });

  it('un seul scan, des murs rebaptisés par l’iPhone, ou des passages qui ne se touchent pas : rien ne bouge', () => {
    expect(passagesRecales({ ...releve, lots: undefined })).toEqual({ ...releve, lots: undefined });
    const neufs = { ...releve, surfaces: releve.surfaces!.map((s, i) => (i % 2 ? { ...s, id: `neuf-${i}` } : s)) };
    expect(passagesRecales(neufs)).toBe(neufs);
    const loin = { ...releve, surfaces: releve.surfaces!.map((s) => (l.passages[1].includes(s) ? { ...s, transform: s.transform!.map((v, k) => (k === 12 ? v + 5 : v)) } : s)) };
    expect(passagesRecales(loin)).toBe(loin);
  });
});
