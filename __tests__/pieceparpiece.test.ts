/**
 * DEUX PIÈCES VOISINES, UN SEUL MUR, UNE SEULE PORTE — le logement scanné pièce
 * par pièce, avec la dérive d'ARKit d'un passage à l'autre.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
}));
import type { SurfaceData } from 'react-native-room-scan';
import { epaisseurDe, roomParts, segLength, type WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { passagesRecales } from '../src/geometry/passagesRecales';
import { LOGEMENTS, pieceParPiece, type Derive, type PieceParPiece } from '../tools/epreuves/pieceParPiece';
import { aire, type Coin } from '../tools/epreuves/retoursDeRoomPlan';
import { autreEtage, defaut, vuDe } from '../tools/epreuves/relecture';
import { hasard } from '../tools/epreuves/scenesDuScan';

const st = () => useScanStore.getState();
const mil = (w: WallSeg) => ({ x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 });

const lotsDe = (l: PieceParPiece, n: number) => l.passages.slice(0, n).map((p) => p.map((s) => s.id));
/**
 * Passage après passage, comme l'iPhone les relivre : tous, à chaque fois. Il
 * les relit d'abord (`Reperes`) ; refusée, la pièce se pose à côté, et les
 * suivantes repartent à neuf. Rend pourquoi il l'a refusée.
 */
function scanner(l: PieceParPiece, lots = true, memeOrigine = true): string | null {
  let refus: string | null = memeOrigine ? null : 'origines';
  st().reset();
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  l.passages.forEach((_, i) => {
    if (i && !refus) {
      const vus = l.passages.slice(0, i + 1).map((p, k) => vuDe(p, l.pieces[k].length));
      refus = autreEtage(vus[i], vus.slice(0, i)) ? 'etage' : defaut(vus, true);
    }
    const r = { modelPath: '', passages: refus ? 1 : i + 1, objects: [], surfaces: refus ? l.passages[i] : l.passages.slice(0, i + 1).flat(),
      ...(lots && !refus ? { lots: lotsDe(l, i + 1) } : {}) } as never;
    if (i === 0) st().finalize(r); else st().finalizeMerge(r);
    // Le plan l'a mise à côté de lui-même : pareil, la suite repart à neuf.
    if (st().rooms.some((x) => x.aPlacer)) refus ??= 'plan';
  });
  return refus;
}

function juger(l: PieceParPiece, lots = true, memeOrigine = true) {
  const refus = scanner(l, lots, memeOrigine);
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
    refus,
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
  return { justes: r.filter((x) => x.pieces && x.aires && x.seules && x.portes).length, aCote: r.filter((x) => x.refus).length,
    // Réunies, et une pièce manque : ce que « à côté » ne faisait jamais.
    perdues: r.filter((x) => !x.refus && !(x.pieces && x.aires)).length, p90: e[Math.floor(e.length * 0.9)] ?? 0, ecarts: e };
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
    process.stdout.write(`${d} : ${t.map((x) => x.justes).join(' ')} = ${t.reduce((s, x) => s + x.justes, 0)} sur ${N * t.length} ; à côté ${t.reduce((s, x) => s + x.aCote, 0)}, réunies et fausses ${t.reduce((s, x) => s + x.perdues, 0)} ; épaisseur à ${mm(0.5)} mm, neuf sur dix à ${mm(0.9)} mm\n`);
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
    // Avec la même origine, elle est à sa place, et la cloison n'a plus qu'un mur.
    expect(juger(l)).toMatchObject({ pieces: true, seules: true, portes: true });
    expect(st().rooms.filter((r) => r.aPlacer)).toHaveLength(0);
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

/** Un logement fait main : chaque scan, ses murs, sa dérive, sa hauteur. */
const scanDe = (k: number, c: Coin[], { deg = 0, dx = 0, dz = 0, y = 0, baies = [] as [number, number, boolean][] } = {}): SurfaceData[] => {
  const a = (deg * Math.PI) / 180;
  const poser = (x: number, z: number, ux: number, uz: number, haut: number) => {
    const [cs, sn] = [Math.cos(a), Math.sin(a)];
    const [p, q] = [x * cs - z * sn + dx, x * sn + z * cs + dz];
    const [u, v] = [ux * cs - uz * sn, ux * sn + uz * cs];
    return [u, 0, v, 0, 0, 1, 0, 0, -v, 0, u, 0, p, y + haut / 2, q, 1];
  };
  const id = (n: number) => `0000000${k}-0000-4000-8000-${String(n).padStart(12, '0')}`;
  return [
    ...c.map(([x, z], i) => {
      const [p, q] = c[(i + 1) % c.length];
      const long = Math.hypot(p - x, q - z);
      return { id: id(i), type: 'wall', category: 'wall', confidence: 'high', length: long, height: 2.5, transform: poser((x + p) / 2, (z + q) / 2, (p - x) / long, (q - z) / long, 2.5) };
    }),
    ...baies.map(([x, z, enX], i) => ({ id: id(20 + i), type: 'door', category: 'door', confidence: 'high', length: 0.83, height: 2.04, transform: poser(x, z, enX ? 1 : 0, enX ? 0 : 1, 2.04) })),
  ] as unknown as SurfaceData[];
};
const rect = (x0: number, z0: number, x1: number, z1: number): Coin[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const logement = (passages: SurfaceData[][], pieces: Coin[][]): PieceParPiece => ({ passages, pieces, portes: [], dehors: 0 });
const surfaces = () => roomParts(st().walls, st().rooms as never).map((p) => p.surface).filter((s) => s?.exact).map((s) => s!.area).sort((a, b) => a - b);

describe('jamais pire que posée à côté', () => {
  it('on monte l’escalier : la chambre ne s’écrase pas sur le séjour ; le demi-niveau et les marches restent réunis', () => {
    const [sejour, chambre, voisine] = [rect(0, 0, 5, 4), rect(0.1, 0.1, 4.8, 3.8), rect(5.1, 0, 8.5, 4)];
    expect(scanner(logement([scanDe(0, sejour), scanDe(1, chambre, { y: 2.8 })], [sejour, chambre]))).toBe('etage');
    expect(surfaces()).toHaveLength(2);
    for (const y of [0.18, 0.55, -0.5, 1.4, -1.4]) {
      expect(scanner(logement([scanDe(0, sejour, { baies: [[5, 2, false]] }), scanDe(1, voisine, { y, baies: [[5.1, 2, false]] })], [sejour, voisine]))).toBeNull();
      expect(surfaces()).toHaveLength(2);
      expect(st().rooms.filter((r) => r.aPlacer)).toHaveLength(0);
    }
  });

  it('un vieux mur porteur, ses faces pas parallèles : la chambre ne tourne pas pour lui', () => {
    for (const deg of [1, 2, 3, -1, -2, -3]) {
      const t = Math.tan((deg * Math.PI) / 180) * 4;
      const [x0, x1] = [5.22 + Math.max(0, -t), 5.22 + Math.max(0, t)];
      const [a, b] = [rect(0, 0, 5, 4), [[x0, 0], [9, 0], [9, 4], [x1, 4]] as Coin[]];
      const passages = [scanDe(0, a, { baies: [[5, 2, false]] }), scanDe(1, b, { baies: [[(x0 + x1) / 2, 2, false]] })];
      const r = passagesRecales({ modelPath: '', passages: 2, objects: [], surfaces: passages.flat(), lots: passages.map((p) => p.map((s) => s.id)) } as never);
      const ecarts = passages.flat().map((s, i) => Math.hypot(s.transform![12] - r.surfaces![i].transform![12], s.transform![14] - r.surfaces![i].transform![14]));
      expect(Math.max(...ecarts)).toBeLessThan(0.03);
    }
  });

  it('réunir en perdrait une : on referme le coin, ou elle se pose à côté, et toutes sont là', () => {
    // Un séjour en L autour de la cuisine, et une chambre derrière : là où trois pièces se touchent, le coin s'ouvrait.
    for (let i = 0; i < 40; i++) {
      const h = hasard(61000 + i * 7);
      const [L, l, c, d, e] = [h.entre(5, 7.5), h.entre(4.5, 6), h.entre(2, 2.8), h.entre(2, 2.8), h.entre(0.14, 0.22)];
      const pieces: Coin[][] = [[[0, 0], [L - c - e, 0], [L - c - e, d + e], [L, d + e], [L, l], [0, l]], rect(L - c, 0, L, d), rect(L + e, d + e, L + e + 3, l)];
      const derive = () => ({ deg: h.bruit(1.5), dx: h.bruit(0.06), dz: h.bruit(0.06) });
      const [p, q] = [d / 2, (d + e + l) / 2];
      const passages = [
        scanDe(0, pieces[0], { baies: [[L - c - e, p, false], [L, q, false]] }),
        scanDe(1, pieces[1], { ...derive(), baies: [[L - c, p, false]] }),
        scanDe(2, pieces[2], { ...derive(), baies: [[L + e, q, false]] }),
      ];
      scanner(logement(passages, pieces));
      const vraies = pieces.map((k) => aire(k.map(([x, z]) => ({ x, z })))).sort((a, b) => a - b);
      expect({ i, n: surfaces().length }).toEqual({ i, n: 3 });
      surfaces().forEach((s, k) => expect(Math.abs(s - vraies[k]) / vraies[k]).toBeLessThan(0.15));
    }
  });

  it('corrigé à la main entre deux scans : rien ne revient, rien ne se perd, la pièce se pose à côté', () => {
    const [sejour, chambre] = [rect(0, 0, 5, 4), rect(5.1, 0, 8.5, 4)];
    const muret = { ...scanDe(0, [[2, 0], [2, 1.2]])[0], id: '00000009-0000-4000-8000-000000000009' };
    const l = logement([[...scanDe(0, sejour, { baies: [[5, 2, false]] }), muret], scanDe(1, chambre, { baies: [[5.1, 2, false]] })], [sejour, chambre]);
    const deux = (geste: () => void) => {
      scanner(logement(l.passages.slice(0, 1), l.pieces));
      geste();
      const avant = { surfaces: surfaces(), murs: st().walls.map((w) => w.id) };
      st().finalizeMerge({ modelPath: '', passages: 2, objects: [], surfaces: l.passages.flat(), lots: lotsDe(l, 2) } as never);
      return { avant, aCote: st().rooms.filter((r) => r.aPlacer).length };
    };
    // Rien de touché, ou une hauteur réglée : réunie.
    expect(deux(() => undefined).aCote).toBe(0);
    expect(deux(() => st().setWallHeight(st().walls[0].id, 2.7)).aCote).toBe(0);
    for (const geste of [
      () => st().removeWall(muret.id),
      () => st().moveWall(st().walls.find((w) => Math.abs(mil(w).z - 4) < 0.1)!.id, 0, 0.2),
      // Une cote reprise au mètre, même d'un centimètre (juge du scan, 02/01/2027 : effacée sans un mot jusqu'à 3 cm).
      ...[0.01, 0.02, 0.025, 0.03, 0.04].flatMap((d) => [
        () => st().setWallLength(st().walls.find((w) => Math.abs(mil(w).z) < 0.1)!.id, 5 + d),
        () => st().setWallLength(st().walls.find((w) => Math.abs(mil(w).x) < 0.1)!.id, 4 - d),
        () => st().moveWall(st().walls.find((w) => Math.abs(mil(w).z - 4) < 0.1)!.id, 0, d),
      ]),
      // Dessinée là où l'on va scanner.
      () => st().addRoomBox(3, 3, 'Cave'),
    ]) {
      const { avant, aCote } = deux(geste);
      expect(aCote).toBe(1);
      expect(st().walls.map((w) => w.id)).toEqual(expect.arrayContaining(avant.murs));
      for (const a of avant.surfaces) expect(surfaces().some((b) => Math.abs(a - b) < 0.01)).toBe(true);
      expect(surfaces()).toHaveLength(avant.surfaces.length + 1);
    }
  });

  it('l’iPhone fond la cloison vue deux fois en une : ni la pièce ni l’épaisseur ne se perdent', () => {
    // La chambre dépasse du séjour : sans son mur à elle, elle reste ouverte.
    const [sejour, chambre] = [rect(0, 0, 5, 4), rect(5.18, 1, 8.5, 6)];
    const scans = [scanDe(0, sejour, { baies: [[5, 2, false]] }), scanDe(1, chambre, { baies: [[5.18, 2, false]] })];
    const l = logement(scans, [sejour, chambre]);
    const lit = { id: '00000008-0000-4000-8000-000000000008', category: 'bed', width: 1.4, depth: 2, height: 0.5, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 7, 0.25, 4, 1] };
    const livrer = (surfaces: SurfaceData[]) => {
      scanner(logement(scans.slice(0, 1), l.pieces));
      st().finalizeMerge({ modelPath: '', passages: 2, objects: [lit], surfaces, lots: lotsDe(l, 2), scans } as never);
      return surfaces;
    };
    const fondu = scans.flat().filter((s) => s.id !== scans[1][3].id);
    livrer(fondu);
    expect(surfaces().map((a) => a.toFixed(1))).toEqual(['16.6', '20.0']);
    const cloison = st().walls.find((w) => Math.abs(mil(w).x - 5.09) < 0.15 && Math.abs(w.b.x - w.a.x) < 0.1 && mil(w).z < 4)!;
    expect(epaisseurDe(cloison)).toBeCloseTo(0.18, 2);
    // Tous ses murs rebaptisés, et une pièce restée ouverte : on repart encore de ses scans.
    livrer(fondu.map((s, i) => ({ ...s, id: `0000000a-0000-4000-8000-${String(i).padStart(12, '0')}` })));
    expect(surfaces().map((a) => a.toFixed(1))).toEqual(['16.6', '20.0']);
    expect(st().objects).toHaveLength(1);
  });

  it('le plafond, le chemin et les noms d’Apple suivent leur pièce', () => {
    const [a, b] = [rect(0, 0, 5, 4), rect(5.1, 0, 8.5, 4)];
    const passages = [scanDe(0, a, { baies: [[5, 2, false]] }), scanDe(1, b, { dz: 0.25, baies: [[5.1, 2, false]] })];
    const [cols, rows, pas] = [60, 40, 0.15];
    // Plafond haut dans la seconde pièce, là où ce scan l'a vue.
    const plafond = Array.from({ length: cols * rows }, (_, k) => {
      const [x, z] = [((k % cols) + 0.5) * pas, (Math.floor(k / cols) + 0.5) * pas - 0.6];
      return x > 5.1 && x < 8.5 && z > 0.25 && z < 4.25 ? 3 : x > 0 && x < 5 && z > 0 && z < 4 ? 2.5 : 0;
    });
    const releve = { modelPath: '', passages: 2, objects: [], surfaces: passages.flat(), lots: passages.map((p) => p.map((s) => s.id)), trajet: [1, 1, 7, 2.25],
      sections: [{ label: 'bedroom', x: 7, y: 0, z: 2.25 }], maillage: { volume: { sol: 0, pas, minX: 0, minZ: -0.6, cols, rows, plafond } } } as never as Parameters<typeof passagesRecales>[0];
    const r = passagesRecales(releve);
    const glisse = r.surfaces![5].transform![14] - releve.surfaces![5].transform![14];
    expect(glisse).toBeLessThan(-0.2);
    expect(r.trajet!.slice(0, 2)).toEqual([1, 1]);
    expect(r.trajet![3]).toBeCloseTo(2.25 + glisse, 2);
    expect(r.sections![0].z).toBeCloseTo(2.25 + glisse, 2);
    const vus = (v: number[]) => v.flatMap((h, k) => (h === 3 ? [Math.floor(k / cols)] : []));
    const [avant, apres] = [vus(plafond), vus(r.maillage!.volume!.plafond)];
    expect(Math.min(...avant) - Math.min(...apres)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...avant) - Math.max(...apres)).toBeGreaterThanOrEqual(1);
    expect(r.maillage!.volume!.plafond.filter((h) => h === 2.5)).toHaveLength(plafond.filter((h) => h === 2.5).length);
  });
});
