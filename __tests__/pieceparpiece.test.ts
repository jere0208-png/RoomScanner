/**
 * DEUX PIÈCES VOISINES, UN SEUL MUR, UNE SEULE PORTE — le logement scanné pièce
 * par pièce, avec la dérive d'ARKit d'un passage à l'autre.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
}));
import type { SurfaceData } from 'react-native-room-scan';
import { epaisseurDe, pointOnSeg, roomParts, segLength, type WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { passagesRecales } from '../src/geometry/passagesRecales';
import { reunionSure } from '../src/geometry/reunionSure';
import { LOGEMENTS, pieceParPiece, type Derive, type PieceParPiece } from '../tools/epreuves/pieceParPiece';
import { aire, type Coin } from '../tools/epreuves/retoursDeRoomPlan';
import { autreEtage, defaut, vuDe } from '../tools/epreuves/relecture';
import { hasard } from '../tools/epreuves/scenesDuScan';

const st = () => useScanStore.getState();
const mil = (w: WallSeg) => ({ x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 });

const lotsDe = (l: PieceParPiece, n: number) => l.passages.slice(0, n).map((p) => p.map((s) => s.id));
/**
 * Passage après passage, comme l'iPhone les relivre : tous, à chaque fois. Il
 * les relit d'abord (`Reperes`) ; refusée par lui, la pièce se pose à côté, et
 * les suivantes repartent à neuf. Refusée par le plan, elles continuent sans
 * elle. Rend pourquoi la première l'a été.
 */
function scanner(l: PieceParPiece, lots = true, memeOrigine = true): string | null {
  let refus: string | null = memeOrigine ? null : 'origines';
  st().reset();
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  l.passages.forEach((_, i) => {
    if (i && (!refus || refus === 'plan')) {
      const vus = l.passages.slice(0, i + 1).map((p, k) => vuDe(p, l.pieces[k].length));
      refus = (autreEtage(vus[i], vus.slice(0, i)) ? 'etage' : defaut(vus, true)) ?? refus;
    }
    const seul = !!refus && refus !== 'plan';
    const r = { modelPath: '', passages: seul ? 1 : i + 1, objects: [], surfaces: seul ? l.passages[i] : l.passages.slice(0, i + 1).flat(),
      ...(lots && !seul ? { lots: lotsDe(l, i + 1) } : {}) } as never;
    if (i === 0) st().finalize(r); else st().finalizeMerge(r);
    // Le plan l'a mise à côté de lui-même.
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

  it('corrigé à la main entre deux scans : rien ne revient, rien ne se perd, aucune cote ne bouge', () => {
    const [sejour, chambre] = [rect(0, 0, 5, 4), rect(5.1, 0, 8.5, 4)];
    const muret = { ...scanDe(0, [[2, 0], [2, 1.2]])[0], id: '00000009-0000-4000-8000-000000000009' };
    const l = logement([[...scanDe(0, sejour, { baies: [[5, 2, false]] }), muret], scanDe(1, chambre, { baies: [[5.1, 2, false]] })], [sejour, chambre]);
    const sansMuret = logement([l.passages[0].filter((s) => s.id !== muret.id), l.passages[1]], l.pieces);
    const deux = (geste: () => void, l = sansMuret) => {
      scanner(logement(l.passages.slice(0, 1), l.pieces));
      geste();
      const avant = { surfaces: surfaces(), murs: st().walls.map((w) => w.id), traits: st().walls.map((w) => ({ ...w })) };
      st().finalizeMerge({ modelPath: '', passages: 2, objects: [], surfaces: l.passages.flat(), lots: lotsDe(l, 2) } as never);
      return { avant, aCote: st().rooms.filter((r) => r.aPlacer).length };
    };
    // Rien de touché, ou une hauteur réglée : réunie.
    expect(deux(() => undefined, l).aCote).toBe(0);
    expect(deux(() => st().setWallHeight(st().walls[0].id, 2.7)).aCote).toBe(0);
    for (const [geste, ecart] of ([
      [() => st().moveWall(st().walls.find((w) => Math.abs(mil(w).z - 4) < 0.1)!.id, 0, 0.2), 0],
      // Une cote reprise au mètre, même d'un centimètre (juge du scan, 02/01/2027 : effacée sans un mot jusqu'à 3 cm).
      ...[0.01, 0.02, 0.025, 0.03, 0.04].flatMap((d) => [
        [() => st().setWallLength(st().walls.find((w) => Math.abs(mil(w).z) < 0.1)!.id, 5 + d), 0],
        // À quatre centimètres, les deux façades ne sont plus la même, et l'éclat de cloison entre elles ne se dessine pas : à côté.
        [() => st().setWallLength(st().walls.find((w) => Math.abs(mil(w).x) < 0.1)!.id, 4 - d), d < 0.035 ? 0 : 1],
        [() => st().moveWall(st().walls.find((w) => Math.abs(mil(w).z - 4) < 0.1)!.id, 0, d), d < 0.035 ? 0 : 1],
      ] as [() => void, number][]),
    ] as [() => void, number][])) {
      // Le mètre a parlé : le plan ne bouge pas, et la pièce suivante s'y accroche quand même, sur une seule cloison, avec une seule porte.
      const { avant, aCote } = deux(geste);
      expect(aCote).toBe(ecart);
      if (!ecart) {
        expect(st().openings).toHaveLength(1);
        expect(st().walls.filter((w) => Math.abs(w.a.x - w.b.x) < 0.1 && mil(w).x > 4.5 && mil(w).x < 5.5 && segLength(w) > 1)).toHaveLength(1);
      }
      for (const w of avant.traits) {
        const v = st().walls.find((x) => x.id === w.id)!;
        for (const p of [v.a, v.b]) expect(pointOnSeg(p, w.a, w.b).dist).toBeLessThan(0.001);
      }
      for (const a of avant.surfaces) expect(surfaces().some((b) => Math.abs(a - b) < 0.002)).toBe(true);
      expect(surfaces()).toHaveLength(avant.surfaces.length + 1);
    }
    // Un muret retiré, ou une pièce dessinée là où l'on va scanner : à côté.
    for (const geste of [() => st().removeWall(muret.id), () => st().addRoomBox(3, 3, 'Cave')]) {
      const { avant, aCote } = deux(geste, l);
      expect(aCote).toBe(1);
      expect(st().walls.map((w) => w.id)).toEqual(expect.arrayContaining(avant.murs));
      for (const a of avant.surfaces) expect(surfaces().some((b) => Math.abs(a - b) < 0.01)).toBe(true);
      expect(surfaces()).toHaveLength(avant.surfaces.length + 1);
    }
  });

  it('la cote corrigée tient encore au troisième scan, et la troisième pièce trouve sa place', () => {
    const pieces = [rect(0, 0, 5, 4), rect(5.1, 0, 8.5, 4), rect(8.6, 0, 11.5, 4)];
    const scans = [scanDe(0, pieces[0], { baies: [[5, 2, false]] }), scanDe(1, pieces[1], { baies: [[5.1, 2, false], [8.5, 2, false]] }), scanDe(2, pieces[2], { baies: [[8.6, 2, false]] })];
    const l = logement(scans, pieces);
    scanner(logement(scans.slice(0, 1), l.pieces));
    st().setWallLength(st().walls.find((w) => Math.abs(mil(w).z) < 0.1)!.id, 5.03);
    for (const n of [2, 3]) st().finalizeMerge({ modelPath: '', passages: n, objects: [], surfaces: scans.slice(0, n).flat(), lots: lotsDe(l, n) } as never);
    expect(st().rooms.filter((r) => r.aPlacer)).toHaveLength(0);
    expect(surfaces()).toHaveLength(3);
    expect(segLength(st().walls.find((w) => w.id === scans[0][0].id)!)).toBeCloseTo(5.03, 4);
    expect(st().openings).toHaveLength(2);
    // « Annuler » les retire une à une, la correction reste.
    st().undo();
    expect(surfaces()).toHaveLength(2);
    st().undo();
    expect(surfaces()).toHaveLength(1);
    expect(segLength(st().walls.find((w) => w.id === scans[0][0].id)!)).toBeCloseTo(5.03, 4);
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

  it('l’iPhone rebaptise aussi ses baies : relief, encadrement et hauts de murs retrouvent les leurs', () => {
    const [a, b] = [rect(0, 0, 5, 4), rect(5.18, 0, 8.5, 4)];
    const scans = [scanDe(0, a, { baies: [[5, 2, false]] }), scanDe(1, b, { dz: 0.04, baies: [[5.18, 2, false]] })];
    const porte = scans[1].find((s) => s.type === 'door')!;
    // La seconde porte rendue seule, sous un nom neuf, et dans l'autre sens.
    const neuf = 'aaaaaaaa-0000-4000-8000-000000000001';
    const envers = { ...porte, id: neuf, transform: porte.transform!.map((v, i) => ([0, 2, 8, 10].includes(i) ? -v : v)) };
    const fondu = [...scans[0].filter((s) => s.type === 'wall'), ...scans[1].filter((s) => s.type === 'wall' && s.id !== scans[1][3].id)].map((s, i) => ({ ...s, id: `bbbbbbbb-0000-4000-8000-${String(i).padStart(12, '0')}` }));
    const livre = { modelPath: '', passages: 2, objects: [], surfaces: [...fondu, envers], lots: scans.map((l) => l.map((s) => s.id)), scans,
      dessus: { [neuf]: [1, 2, 3] }, tableaux: { [neuf]: { gauche: 0.1, droite: 0.3 } }, portesVersNonReleve: [neuf],
      hautsDesMurs: [{ mur: scans[1][1].id, longueur: 4, cote: 1, etat: 'plafond', place: [8.5, 2.04, 0, 1] }] } as never as Parameters<typeof reunionSure>[0];
    const { r, aCote } = reunionSure(livre);
    expect(aCote).toBe(false);
    expect(r.surfaces!.map((s) => s.id).sort()).toEqual(scans.flat().map((s) => s.id).sort());
    expect(Object.keys(r.dessus!)).toEqual([porte.id]);
    expect(r.tableaux![porte.id]).toMatchObject({ gauche: 0.3, droite: 0.1 });
    expect(r.portesVersNonReleve).toEqual([porte.id]);
    // Le haut du mur suit son scan quand il se remet en place.
    const mur = r.surfaces!.find((s) => s.id === scans[1][1].id)!;
    expect(mur.transform![14]).not.toBeCloseTo(2.04, 3);
    expect(r.hautsDesMurs![0].place![1]).toBeCloseTo(mur.transform![14], 3);
    // Une baie qu'aucun scan n'a vue : on garde ce que l'iPhone a rendu.
    const perdue = { ...envers, id: 'cccccccc-0000-4000-8000-000000000001', transform: porte.transform!.map((v, i) => (i === 12 ? 30 : v)) };
    const garde = reunionSure({ ...livre, surfaces: [...livre.surfaces!, perdue], dessus: { ...livre.dessus, [perdue.id]: [4] } } as never).r;
    expect(Object.keys(garde.dessus!)).toContain(perdue.id);
  });

  it('l’origine a peut-être glissé : deux preuves qui se croisent, ou à côté', () => {
    const [a, b] = [rect(0, 0, 5, 4), rect(5.1, 0, 8.5, 4)];
    const deux = (dx: number, porteCommune: boolean, murRevu: boolean) => {
      const scans = [scanDe(0, a, { baies: [[5, 2, false]] }), scanDe(1, b, { dx, baies: porteCommune ? [[5.1, 2, false]] : [] })];
      // Le coin du séjour, revu par la porte pendant le second scan.
      if (murRevu) scans[1].push(...scanDe(3, a, { dx }).slice(0, 2));
      scanner(logement(scans.slice(0, 1), [a, b]));
      st().finalizeMerge({ modelPath: '', passages: 2, objects: [], surfaces: scans.flat(), lots: scans.map((l) => l.map((s) => s.id)),
        mesures: { reprises: { raccord: { origine: { saut: 18, tour: 1, trou: 0.4, duree: 40, doute: true } } } } } as never);
      return st().rooms.some((r) => r.aPlacer);
    };
    expect(deux(0.18, false, false)).toBe(true);
    expect(deux(0.18, true, false)).toBe(true);
    expect(deux(0.18, true, true)).toBe(false);
    const cloison = st().walls.find((w) => Math.abs(w.a.x - w.b.x) < 0.1 && mil(w).x > 4.5 && mil(w).x < 5.6)!;
    expect(epaisseurDe(cloison)).toBeCloseTo(0.1, 1);
  });

  describe('une cote corrigée, et un autre geste avec (juge du scan, 02/01/2027)', () => {
    const [sejour, chambre] = [rect(0, 0, 5, 4), rect(5.1, 0, 8.5, 4)];
    const mur = (x: number, z: number) => [...st().walls].filter((w) => segLength(w) > 0.5).sort((p, q) => Math.hypot(mil(p).x - x, mil(p).z - z) - Math.hypot(mil(q).x - x, mil(q).z - z))[0];
    const cote = () => st().setWallLength(mur(2.5, 0).id, 5.03);
    const canape = (k: number, x: number, z: number) => ({ id: `0000000${k}-0000-4000-8000-000000000050`, category: 'sofa', confidence: 'high', width: 2, depth: 0.9, height: 0.8, dimensions: [2, 0.8, 0.9], transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0.4, z, 1] });
    /** Les passages un par un, le dernier après `geste`. */
    const apres = (geste: () => void, scans = [scanDe(0, sejour, { baies: [[5, 2, false]] }), scanDe(1, chambre, { baies: [[5.1, 2, false]] })], objets: ReturnType<typeof canape>[][] = []) => {
      st().reset();
      useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
      const tous = (n: number) => ({ modelPath: '', passages: n, objects: objets.slice(0, n).flat(), surfaces: scans.slice(0, n).flat(), lots: scans.slice(0, n).map((l, i) => [...l, ...(objets[i] ?? [])].map((x) => x.id)) }) as never;
      st().finalize(tous(1));
      for (let n = 2; n <= scans.length; n++) {
        if (n === scans.length) geste();
        st().finalizeMerge(tous(n));
      }
      return st().rooms.some((r) => r.aPlacer);
    };
    const glisser = (d: number) => {
      const [o, w] = [st().openings[0], mur(5, 2)];
      st().moveOpening(o.id, Math.min(Math.hypot(o.a.x - w.a.x, o.a.z - w.a.z), Math.hypot(o.b.x - w.a.x, o.b.z - w.a.z)) + d);
    };

    it('la porte glissée au doigt n’emmène pas la pièce neuve', () => {
      for (const d of [0.3, 0.8, -0.3]) {
        expect(apres(() => { cote(); glisser(d); })).toBe(false);
        expect(mil(mur(8.5, 2)).z).toBeCloseTo(2, 1);
        expect(surfaces()).toHaveLength(2);
      }
    });

    it('la porte changée, retirée ou refaite ailleurs : ni doublée, ni revenue', () => {
      const o = () => st().openings[0].id;
      const gestes: [() => void, string[]][] = [
        [() => st().setOpeningType(o(), 'opening'), ['opening']],
        [() => st().setOpeningType(o(), 'window'), ['window']],
        [() => st().resizeOpening(o(), 1.4), ['door']],
        [() => st().removeOpening(o()), []],
        [() => { st().removeOpening(o()); st().addOpening(mur(5, 2).id, 'door', [0.6, 0.9]); }, ['door']],
      ];
      for (const [geste, voulu] of gestes) {
        expect(apres(() => { cote(); geste(); })).toBe(false);
        expect([`${geste}`, ...st().openings.map((x) => x.type)]).toEqual([`${geste}`, ...voulu]);
      }
    });

    it('un grand placard sans porte près de celle de la chambre : elle reste', () => {
      const large = (l: SurfaceData[], m: number, type: string) => l.map((x) => (x.type === 'door' ? { ...x, type, category: type, length: m } : x)) as SurfaceData[];
      const scans = (k: number) => [large(scanDe(0, sejour, { baies: [[5, 2, false]] }), 1.3, 'opening'), [...scanDe(1, chambre, { baies: [[5.1, 2 + k, false]] }), ...scanDe(3, sejour).slice(0, 2)]];
      for (const k of [0.28, -0.28]) {
        expect(apres(cote, scans(k))).toBe(false);
        expect({ k, baies: st().openings.map((x) => Math.round(segLength(x) * 100)).sort((p, q) => p - q) }).toEqual({ k, baies: [83, 130] });
      }
      // La porte que la personne a élargie à 1,30 m reste une seule porte.
      expect(apres(() => { cote(); st().resizeOpening(st().openings[0].id, 1.3); }, [scanDe(0, sejour, { baies: [[5, 2, false]] }), [...scanDe(1, chambre, { baies: [[5.1, 2.03, false]] }), ...scanDe(3, sejour).slice(0, 2)]])).toBe(false);
      expect(st().openings).toHaveLength(1);
    });

    it('le canapé du séjour, revu par la porte, n’y est pas deux fois ; le lit de la chambre vient', () => {
      const scans = [scanDe(0, sejour, { baies: [[5, 2, false]] }), scanDe(1, chambre, { baies: [[5.1, 2, false]] })];
      expect(apres(cote, scans, [[canape(0, 1.2, 3.2)], [canape(1, 1.25, 3.15), { ...canape(2, 7, 1.2), category: 'bed' }]])).toBe(false);
      expect(st().objects.map((x) => x.category).sort()).toEqual(['bed', 'sofa']);
    });

    it('le lit de la pièce neuve vient, même là où une pièce refusée attendait', () => {
      const scans = [scanDe(0, sejour, { baies: [[1, 4, true], [5, 2, false]] }), scanDe(1, rect(0, 4.1, 3, 7), { dx: 0.15, baies: [[1, 4.1, true]] }), scanDe(2, rect(5.1, 0, 9.5, 4), { baies: [[5.1, 2, false]] })];
      expect(apres(cote, scans, [[], [], [{ ...canape(2, 7.5, 2), category: 'bed' }]])).toBe(true);
      expect(surfaces()).toHaveLength(3);
      expect(st().objects.map((x) => x.category)).toEqual(['bed']);
      // Un seul « Annuler », et la pièce refusée attend là où elle était.
      st().undo();
      expect(st().rooms.map((r) => !!r.aPlacer)).toEqual([false, true]);
    });

    it('jamais deux murs l’un sur l’autre, ni côte à côte : à côté', () => {
      const doubles = () => st().walls.flatMap((v, i) => st().walls.slice(i + 1).filter((w) => {
        const [l, m] = [segLength(w), mil(v)];
        const u = { x: (w.b.x - w.a.x) / l, z: (w.b.z - w.a.z) / l };
        const t = [v.a, v.b].map((p) => (p.x - w.a.x) * u.x + (p.z - w.a.z) * u.z);
        return Math.abs(t[1] - t[0]) > 0.95 * segLength(v) && Math.abs((m.x - w.a.x) * u.z - (m.z - w.a.z) * u.x) < 0.2 && Math.min(l, Math.max(...t)) - Math.max(0, Math.min(...t)) > 0.25;
      }));
      // Deux chambres sur un couloir, la seconde en retrait de deux centimètres, et une cote reprise avant elle.
      const [couloir, une, deux] = [rect(0, 0, 6.45, 1), rect(0, 1.05, 3.2, 4.5), rect(3.25, 1.07, 6.45, 4.5)];
      const scans = [scanDe(0, couloir, { baies: [[1.6, 1, true], [4.9, 1, true]] }), scanDe(1, une, { baies: [[1.6, 1.05, true]] }), scanDe(2, deux, { baies: [[4.9, 1.07, true]] })];
      for (const d of [-0.05, 0.01]) {
        for (const [x, z] of [[0, 2.8], [6.45, 0.5], [3.2, 0]]) {
          apres(() => { const w = mur(x, z); const enX = Math.abs(w.a.z - w.b.z) < 0.1; st().moveWall(w.id, enX ? 0 : d, enX ? d : 0); }, scans);
          expect({ d, x, z, doubles: doubles().length }).toEqual({ d, x, z, doubles: 0 });
          expect(surfaces()).toHaveLength(3);
        }
      }
      // La cloison coupée, un seul morceau poussé.
      for (const d of [0.1, 0.2]) {
        expect(apres(() => { st().couperMur(mur(5, 2).id, 1); st().moveWall(mur(5, 2.5).id, d, 0); })).toBe(true);
      }
    });

    it('la prise de la cloison ne se pousse pas là où le mur neuf arrive', () => {
      const scans = [scanDe(0, sejour, { baies: [[5, 2, false]] }), scanDe(1, rect(5.1, 0.6, 8.5, 5), { baies: [[5.1, 2, false]] })];
      const place = () => {
        const f = st().fixtures[0];
        const w = st().walls.find((x) => x.id === f.wallId)!;
        return w.a.z + ((w.b.z - w.a.z) * f.along) / segLength(w);
      };
      let avant = 0;
      for (const z of [0.57, 0.6, 0.62]) {
        expect(apres(() => { cote(); const w = mur(5, 2); st().addFixture('prise', w.id, w.a.z < w.b.z ? z : 4 - z, 1); avant = place(); }, scans)).toBe(false);
        expect(place()).toBeCloseTo(avant, 3);
      }
    });
  });

  /** Ce que le guet d'ARKit a dit du dernier scan ; rien : tout était calme. */
  const guet = (plus: object = {}) => ({ mesures: { secondes: 40, suiviLimite: 1, reprises: { raccord: { issue: 'retrouve', origine: { saut: 4, tour: 1, trou: 0, duree: 40, ...plus } } } } });
  const livraison = (scans: SurfaceData[][], plus: object = {}) => ({ modelPath: '', passages: scans.length, objects: [], surfaces: scans.flat(), lots: scans.map((l) => l.map((s) => s.id)), ...plus }) as never;
  const [sejour5, chambre5] = [rect(0, 0, 5, 4), rect(5.1, 0, 8.5, 4)];
  /** Dans la même cloison, la porte vue du séjour et celle vue de la chambre, à `k` l'une de l'autre. */
  const placard = (k: number, deg = 0) => [scanDe(0, sejour5, { baies: [[5, 2, false]] }), scanDe(1, chambre5, { deg, baies: [[5.1, 2 + k, false]] })];
  const DOUTE = guet({ saut: 18, trou: 0.4, doute: true });

  it('deux portes se ressemblent : la preuve doit être sans rivale, ou à côté', () => {
    const livrer = (scans: SurfaceData[][], doute: boolean) => reunionSure(livraison(scans, doute ? DOUTE : {})).aCote;
    // Dans la même cloison, le placard du séjour à vingt centimètres de la porte de la chambre : même sans doute.
    for (const k of [0.15, 0.2, 0.28, -0.2]) expect(livrer(placard(k), false)).toBe(true);
    for (const k of [0, 0.05, -0.05]) expect(livrer(placard(k), false)).toBe(false);
    // Le coin du séjour revu : on sait où l'on est, et la pièce se réunit.
    expect(livrer(placard(0.2).map((s, i) => (i ? [...s, ...scanDe(3, sejour5).slice(0, 2)] : s)), false)).toBe(false);
    // Le WC, posé une porte trop loin, et la cloison du couloir revue.
    const [couloir, wc] = [rect(-1, 0, 4.1, 1), rect(0, 1.08, 1, 3)];
    const deuxPortes = scanDe(0, couloir, { baies: [[0.57, 1, true], [1.5, 1, true]] });
    for (const dx of [0, 0.93]) {
      // Le coin du couloir, revu, dit que la bonne place est une porte plus loin.
      const coin = scanDe(3, couloir, { dx });
      expect(livrer([deuxPortes, [...scanDe(1, wc, { dx, baies: [[0.57, 1.08, true]] }), coin[0], coin[3]]], true)).toBe(dx > 0);
    }
  });

  it('ce que ses scans refusent, la réunion de l’iPhone ne le sauve pas : rebaptisée, ou cloison fondue', () => {
    const neuf = (l: SurfaceData[], lequel: (s: SurfaceData) => boolean) => l.map((s, i) => (lequel(s) ? { ...s, id: `F0000000-0000-4000-8000-${String(i).padStart(12, '0')}` } : s));
    for (const k of [0, 0.2, -0.28]) {
      const scans = placard(k);
      // La cloison vue de la chambre, son mur à x = 5,10 m.
      const fondue = scans.flat().filter((s) => !(s.type === 'wall' && Math.abs(s.transform![12] - 5.1) < 0.01));
      expect(fondue).toHaveLength(scans.flat().length - 1);
      for (const surfaces of [scans.flat(), neuf(scans.flat(), (s) => s.type === 'wall'), neuf(scans.flat(), () => true), fondue, neuf(fondue, () => true)]) {
        const { aCote, dit } = reunionSure(livraison(scans, { surfaces, scans }));
        expect({ k, aCote, refus: dit!.refus.includes('porteSeule') }).toEqual({ k, aCote: k !== 0, refus: k !== 0 });
      }
    }
  });

  it('un saut que le guet n’a pas vu : la cloison croisée, les façades ou un mur revu la remettent', () => {
    const ou = (chambre: SurfaceData[]) => {
      const { aCote, r } = reunionSure(livraison([placard(0)[0], chambre]));
      if (aCote) return null;
      // Le mur du fond de la chambre, à x = 8,50 m et z = 2 m.
      const fond = r.surfaces!.filter((s) => s.type === 'wall').sort((p, q) => q.transform![12] - p.transform![12])[0].transform!;
      return [fond[12] - 8.5, fond[14] - 2];
    };
    const chambre = (dx: number, dz: number) => scanDe(1, chambre5, { dx, dz, baies: [[5.1, 2, false]] });
    const juste = (p: number[] | null) => !!p && Math.hypot(...p) < 0.08;
    // En travers, l'une dans l'autre : une cloison courante les sépare.
    for (const dx of [-0.12, -0.2, -0.3]) expect([dx, juste(ou(chambre(dx, 0)))]).toEqual([dx, true]);
    // Le long : la porte et les deux façades disent la même chose.
    for (const dz of [0.15, -0.25]) expect([dz, juste(ou(chambre(0, dz)))]).toEqual([dz, true]);
    // Le long et en travers, sans qu'on sache de combien : à côté, comme avant.
    expect(ou(chambre(0.2, 0.15))).toBeNull();
    // Le mur du séjour revu en entier : ses deux bouts disent aussi le travers.
    for (const [dx, dz] of [[0.15, 0], [0.2, 0.15], [-0.2, 0.1]]) expect([dx, dz, juste(ou([...chambre(dx, dz), scanDe(3, sejour5, { dx, dz })[0]]))]).toEqual([dx, dz, true]);
    // Rien n'a bougé : rien ne bouge.
    expect(Math.hypot(...ou(chambre(0, 0))!)).toBeLessThan(0.001);
  });

  /** De combien le dernier scan, tel que livré, a été déplacé ; `null` : à côté. */
  const bouge = (scans: SurfaceData[][]) => {
    const { aCote, r } = reunionSure(livraison(scans));
    const [v, w] = [scans[scans.length - 1][0], r.surfaces!.find((x) => x.id === scans[scans.length - 1][0].id)!];
    return aCote ? null : Math.round(Math.hypot(w.transform![12] - v.transform![12], w.transform![14] - v.transform![14]) * 100);
  };

  it('un long couloir, une chambre plus courte que sa moitié, la porte lue une fois par scan : rien ne dit qu’elle a bougé, elle ne bouge pas', () => {
    let pire = 0;
    for (const bruit of [0.001, 0.003, 0.007, 0.01]) {
      for (let i = 0; i < 40; i++) {
        const { passages } = pieceParPiece(hasard(4200 + i), 'couloirLong', 'aucune', { bruit });
        // Et sans la face de la chambre, que l'iPhone n'a pas lue : le mur du couloir ferme alors la pièce à sa place.
        for (const scans of [passages, [passages[0], passages[1].filter((_, k) => k !== 0)]]) {
          const pas = bouge(scans);
          expect([bruit, i, scans[1].length, pas !== null && pas <= 4]).toEqual([bruit, i, scans[1].length, true]);
          pire = Math.max(pire, pas!);
        }
      }
    }
    expect(pire).toBeLessThanOrEqual(4);
  });

  it('un mur revu aussi long que la chambre, dont la face n’a pas été lue : il ne la pousse pas', () => {
    for (const dz of [-0.02, -0.01, 0, 0.01, 0.02]) {
      // Le mur du couloir, lu deux fois, à deux centimètres près.
      const [couloir, chambre] = [scanDe(0, rect(0, 0, 3.4, 1), { baies: [[1.5, 1, true]] }), scanDe(1, rect(0, 1.07, 3.4, 4), { baies: [[1.5, 1.07, true]] })];
      const pas = bouge([couloir, [...chambre.slice(1), scanDe(2, rect(0, 0, 3.4, 1), { dz })[2]]]);
      expect([dz, pas !== null && pas <= 2]).toEqual([dz, true]);
    }
  });

  it('un bout de mur lu de travers, loin du milieu de l’autre : ses centimètres restent ce qu’ils sont', () => {
    // Tout le scan a glissé de cinq centimètres vers le couloir. Son bout, 80 cm lus deux degrés de travers, à quatre mètres du milieu de son mur, disait huit, et dans l'autre sens.
    const [couloir, chambre] = [scanDe(0, rect(0, 0, 8.46, 0.95), { baies: [[7.97, 0.95, true]] }), scanDe(1, rect(5.38, 1.02, 8.46, 4.88), { dz: -0.05, baies: [[7.97, 1.02, true]] })];
    const bouts = [scanDe(2, [[8.46, -0.064], [7.68, -0.036]])[0], scanDe(3, [[8.46, 0.9], [8.46, -0.05]])[0]];
    const { aCote, r } = reunionSure(livraison([couloir, [...chambre, ...bouts]]));
    const z = r.surfaces!.find((x) => x.id === chambre[0].id)!.transform![14];
    expect(aCote).toBe(false);
    expect(Math.abs(z - 1.02)).toBeLessThan(0.03);
  });

  it('deux morceaux de la même longueur, coupés chacun par un bout : ce n’est pas le mur revu en entier', () => {
    const portes = (x: number): [number, number, boolean][] => [[x, 0.5, false]];
    const couloir = scanDe(0, rect(0, 0, 4.4, 1), { baies: [...portes(0), ...portes(4.4)] });
    // De la chambre de droite, tout le couloir, mais un mur sans son bout de gauche ; de celle de gauche, moins son bout de droite.
    const droite = [...scanDe(1, rect(4.5, -0.5, 7.6, 2), { baies: portes(4.5) }), scanDe(2, [[4.4, 0], [0.17, 0]])[0], ...scanDe(3, rect(0, 0, 4.4, 1)).slice(1)];
    const gauche = [...scanDe(4, rect(-3.6, -0.5, -0.1, 2), { baies: portes(-0.1) }), scanDe(5, [[4.23, 0], [0, 0]])[0]];
    expect(bouge([couloir, droite, gauche])).toBe(0);
  });

  it('le coin saillant d’un séjour en L, revu : ses murs ne passent pas pour ceux de la pièce dans le creux', () => {
    const sejour: Coin[] = [[0, 0], [4.18, 0], [4.18, 2.86], [7.26, 2.86], [7.26, 5.9], [0, 5.9]];
    const un = scanDe(0, sejour, { baies: [[4.18, 0.6, false], [7.26, 3.8, false]] });
    // Du creux, tout le séjour revu : on sait de quel côté est chaque face.
    const creux = [...scanDe(1, rect(4.34, 0, 7.26, 2.79), { baies: [[4.34, 0.6, false]] }), ...scanDe(2, sejour)];
    // De la chambre, les deux murs du coin : leur pièce est autour, pas dedans.
    const [, flanc, palier] = scanDe(4, sejour);
    const chambre = [...scanDe(3, rect(7.42, 2.86, 10.59, 5.9), { baies: [[7.42, 3.8, false]] }), flanc, palier];
    expect(bouge([un, creux, chambre])).toBe(0);
  });

  it('un mur de la pièce neuve, entrevu par la porte au scan d’avant : il ne la pousse pas', () => {
    // Deux WC vus du séjour ; entre eux, le mur du second fermait une fausse pièce.
    const [sejour, wc] = [scanDe(0, rect(0, 0, 5.8, 3.5), { baies: [[1.3, 0, true], [2.6, 0, true]] }), scanDe(1, rect(2.08, -1.81, 3.17, -0.12))];
    const entrevus = [[[0.79, -1.63], [0.79, -0.12]], [[2.08, -0.26], [2.08, -1.81]], [[3.17, -1.81], [2.08, -1.81]], [[3.17, -1.65], [3.17, -0.39]], [[1.14, -1.82], [1.88, -1.82]]] as Coin[][];
    const avant = [...sejour, ...entrevus.map((c, i) => ({ ...scanDe(4, c)[0], id: `0000000${4 + i}-0000-4000-8000-000000000000` }) as SurfaceData)];
    for (const dx of [0, -0.005, 0.005]) expect([dx, bouge([avant, wc.map((s) => ({ ...s, transform: s.transform!.map((t, k) => (k === 12 ? t + dx : t)) }))])]).toEqual([dx, 0]);
  });

  it('chambres jumelles : du couloir, l’autre face de leur cloison n’est pas le mur de la première', () => {
    for (const e of [0.05, 0.1, 0.15, 0.2]) {
      for (const bout of [0, 0.03, 0.045, 0.3]) {
        for (const portes of [1, 2]) {
          const chambre = scanDe(0, rect(0, 0, 3.2, 3.5), { baies: [[1, 0, true]] });
          const vu = (dx: number, dz: number) => [
            ...scanDe(1, rect(0, -1.2, 6.4 + e, -0.1), { dx, dz, baies: ([[1, -0.1, true], [4.2 + e, -0.1, true]] as [number, number, boolean][]).slice(0, portes) }),
            // Par la porte ouverte de la seconde.
            scanDe(2, [[3.2 + e, bout], [3.2 + e, 3.5]], { dx, dz })[0],
          ];
          // Deux centimètres au plus : le bout qu'on ne voyait pas.
          const pas = bouge([chambre, vu(0, 0)]);
          expect([e, bout, portes, pas, pas !== null && pas <= (bout ? 2 : 0)]).toEqual([e, bout, portes, pas, true]);
        }
      }
    }
  });

  it('une grande pièce scannée en deux moitiés qui se recouvrent : la seconde ne recule pas', () => {
    for (const recouvre of [0.05, 0.1, 0.2, 0.3, 0.4]) {
      for (const dz of [0, 0.02, -0.03]) {
        expect([recouvre, dz, bouge([scanDe(0, rect(0, 0, 4, 4)), scanDe(1, rect(4 - recouvre, 0, 8, 4), { dz })])]).toEqual([recouvre, dz, 0]);
      }
    }
    // Une porte vue des deux côtés : ce sont deux pièces, et la cloison les sépare.
    expect(bouge([placard(0)[0], scanDe(1, chambre5, { dx: -0.2, baies: [[5.1, 2, false]] })])).toBeGreaterThan(10);
  });

  it('des preuves trop loin ou qui se contredisent : à côté, jamais réunie où elle est', () => {
    const chambre = (dx: number, dz: number) => scanDe(1, chambre5, { dx, dz, baies: [[5.1, 2, false]] });
    const revu = (dx: number, dz: number) => scanDe(3, sejour5, { dx, dz })[0];
    // Trop loin : vingt-cinq centimètres dans chaque sens, tout le dit.
    expect(bouge([placard(0)[0], [...chambre(0.25, 0.25), revu(0.25, 0.25)]])).toBeNull();
    // La porte dit d'un côté, le mur revu de l'autre.
    expect(bouge([placard(0)[0], [...chambre(0, -0.25), revu(0, 0.15)]])).toBeNull();
    const { dit } = reunionSure(livraison([placard(0)[0], [...chambre(0, -0.25), revu(0, 0.15)]]));
    expect(dit!.refus).toEqual(['contredit']);
    // Des murs de biais, qu'aucun autre ne regarde en face : le calcul finit toujours.
    const six: Coin[] = [0, 1, 2, 3, 4, 5].map((k) => [3 * Math.cos((k * Math.PI) / 3), 3 * Math.sin((k * Math.PI) / 3)]);
    const biais = (l: [number, number][]) => l.map(([k, ecart], i) => {
      const a = (k * Math.PI) / 3 + Math.PI / 6;
      return { ...scanDe(4, six, { dx: -ecart * Math.cos(a), dz: -ecart * Math.sin(a) })[k], id: `0000000${5 + i}-0000-4000-8000-000000000000` } as SurfaceData;
    });
    for (const l of [[[0, 0], [2, 0.14], [3, 0.03], [4, 0.27], [5, 0.15]], [[0, 0.21], [2, 0.23], [3, -0.2], [4, -0.14], [5, -0.28]]] as [number, number][][]) {
      expect(reunionSure(livraison([scanDe(0, six), [...scanDe(1, rect(-1, 2.7, 1, 5)), ...biais(l)]])).dit).toBeDefined();
    }
  });

  it('une autre porte, ou un saut que le guet n’a pas vu : rien ne les distingue, à côté même si tout était calme', () => {
    for (const k of [0.24, 0.28, -0.28]) {
      st().reset();
      useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
      st().finalize({ modelPath: '', passages: 1, objects: [], surfaces: placard(k)[0], mesures: { secondes: 40, suiviLimite: 1 } } as never);
      st().finalizeMerge(livraison(placard(k), guet()));
      expect({ k, aCote: st().rooms.filter((r) => r.aPlacer).length }).toEqual({ k, aCote: 1 });
    }
  });

  it('on a traversé la porte en scannant : la pièce va quand même à côté, et le diagnostic dit ce que cela aurait changé', () => {
    const marche = (k: number, de: number, a: number) => Array.from({ length: Math.round((a - de) / 0.15) + 1 }, (_, i) => [de + i * 0.15, 2 + k]).flat();
    const avant = [1, 1, 2, 2];
    const essai = (k: number, chemin: number[], plus: object = {}, trajet = 4) => {
      const { aCote, dit } = reunionSure(livraison(placard(k), { trajet: [...avant, ...chemin], ...plus }), { trajet });
      expect({ k, aCote, refus: dit!.refus }).toEqual({ k, aCote: true, refus: ['porteSeule'] });
      return dit!;
    };
    for (const k of [0.15, -0.18, 0.24]) {
      const dit = essai(k, marche(k, 4, 7));
      expect(dit).toMatchObject({ scan: 2, attendent: 0, franchie: 'reunie', vu: { tour: 0, portes: 1, revus: 0, porteSeule: { porte: 1, cloison: 10, passee: true } } });
      expect(Math.abs(dit.vu!.porteSeule!.glisse - Math.abs(k) * 100)).toBeLessThanOrEqual(2);
      expect(Math.abs(dit.vu!.decalage - Math.abs(k) * 100)).toBeLessThanOrEqual(4);
      // Là où l'iPhone l'a mise : la cloison, et la porte d'à côté.
      expect(dit.ecarts).toMatchObject({ murs: [[10, 0, 4]], revus: [], portes: [dit.vu!.porteSeule!.glisse] });
    }
    // Resté dans la chambre, arrêté dans la porte, passé ailleurs, ou le chemin coupé : rien n'est dit.
    for (const c of [marche(0.15, 5.4, 7), marche(0.15, 5, 7), marche(1.5, 4, 7), [4, 2.15, 4.3, 2.15, 6, 2.15, 7, 2.15]]) {
      expect(essai(0.15, c)).toMatchObject({ vu: { porteSeule: { passee: false } } });
      expect(essai(0.15, c).franchie).toBeUndefined();
    }
    // Le chemin du séjour n'est pas celui de ce scan.
    expect(essai(0.15, marche(0.15, 4, 7), {}, 42).franchie).toBeUndefined();
    // Et le doute sur l'origine passait avant.
    expect(essai(0.15, marche(0.15, 4, 7), DOUTE)).toMatchObject({ franchie: 'aCote', doute: 'ici' });
  });

  describe('une pièce refusée n’arrête pas le logement', () => {
    // Un couloir, trois pièces derrière ; la première, une dérive de quinze centimètres l'a mise à côté.
    const pieces = [rect(0, 0, 9.3, 1.2), rect(0, 1.3, 3, 4.5), rect(3.1, 1.3, 6.2, 4.5), rect(6.3, 1.3, 9.3, 4.5)];
    const scans = [
      scanDe(0, pieces[0], { baies: [[1.5, 1.2, true], [4.6, 1.2, true], [7.8, 1.2, true]] }),
      scanDe(1, pieces[1], { dx: 0.15, baies: [[1.5, 1.3, true]] }),
      scanDe(2, pieces[2], { baies: [[4.6, 1.3, true]] }), scanDe(3, pieces[3], { baies: [[7.8, 1.3, true]] }),
    ];
    const jusqua = (n: number, entre: (i: number) => void = () => undefined, l = scans, dit: object[] = []) => {
      st().reset();
      useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
      st().finalize({ modelPath: '', passages: 1, objects: [], surfaces: l[0] } as never);
      for (let i = 1; i < n; i++) {
        entre(i);
        const suit = st().passagesDuPlanOuvert();
        st().finalizeMerge(suit ? livraison(l.slice(0, i + 1), dit[i]) : ({ modelPath: '', passages: 1, objects: [], surfaces: l[i] } as never));
      }
    };
    const attente = () => st().rooms.filter((r) => r.aPlacer);
    const tour = (id: string) => roomParts(st().walls, st().rooms as never).find((p) => p.roomId === id)!.surface!.pts;
    const auPlan = () => roomParts(st().walls, st().rooms as never).filter((p) => !attente().some((r) => r.id === p.roomId));

    it('les suivantes se réunissent ; elle attend, entière, et le plan ne lui marche pas dessus', () => {
      jusqua(4);
      expect(attente()).toHaveLength(1);
      expect(auPlan().map((p) => Math.round(Math.abs(p.surface!.area) * 10) / 10).sort((a, b) => a - b)).toEqual([9.6, 9.9, 11.2]);
      expect(st().openings.filter((o) => mil(o).x < 9.5)).toHaveLength(3);
      const siens = tour(attente()[0].id);
      expect(Math.abs(aire(siens))).toBeCloseTo(9.6, 1);
      expect(Math.min(...siens.map((p) => p.x))).toBeGreaterThan(9.5);
      expect(new Set(st().rooms.map((r) => r.name).filter(Boolean)).size).toBe(st().rooms.filter((r) => r.name).length);
      // Un seul « Annuler » par scan, et la pièce qui attendait y est toujours.
      st().undo();
      expect(st().rooms).toHaveLength(3);
      expect(attente()).toHaveLength(1);
    });

    it('le plan s’agrandit jusque sur elle : elle se range plus loin, avec tout ce qu’elle porte', () => {
      // Le couloir seul d'abord, court : la pièce refusée se pose juste à sa droite, là où viendra la dernière.
      const court = [scanDe(0, rect(0, 0, 5, 4), { baies: [[1, 4, true], [5, 2, false]] }), scanDe(1, rect(0, 4.1, 3, 7), { dx: 0.15, baies: [[1, 4.1, true]] }), scanDe(2, rect(5.1, 0, 9.5, 4), { baies: [[5.1, 2, false]] })];
      let avant = { x: 0, wall: '', note: 0 };
      jusqua(3, (i) => {
        if (i !== 2) return;
        const w = st().walls.find((x) => attente()[0].wallIds!.includes(x.id))!;
        st().addFixture('prise', w.id, 0.5, 1);
        avant = { x: Math.min(...tour(attente()[0].id).map((p) => p.x)), wall: w.id, note: st().fixtures[0].along };
      }, court);
      expect(attente()).toHaveLength(1);
      expect(avant.x).toBeLessThan(9.5);
      expect(Math.min(...tour(attente()[0].id).map((p) => p.x))).toBeGreaterThan(9.5);
      expect(Math.abs(aire(tour(attente()[0].id)))).toBeCloseTo(8.7, 1);
      expect(st().fixtures).toMatchObject([{ wallId: avant.wall, along: avant.note }]);
      expect(auPlan()).toHaveLength(2);
    });

    it('refusée après un saut que le guet a vu : les suivantes, décalées comme elle, ne se croient pas sur une seule porte', () => {
      // L'origine a sauté de neuf centimètres avant le deuxième scan : une cloison de dix en paraît dix-neuf.
      const saute = (k: number, x: number, coin: SurfaceData[] = []) => [...scanDe(k, pieces[k], { dz: 0.09, baies: [[x, 1.3, true]] }), ...coin];
      const centres = () => auPlan().map((p) => p.surface!.pts).map((c) => (Math.min(...c.map((p) => p.z)) + Math.max(...c.map((p) => p.z))) / 2).sort((a, b) => a - b);
      jusqua(4, undefined, [scans[0], saute(1, 1.5), saute(2, 4.6), saute(3, 7.8)], [{}, DOUTE]);
      expect([attente().length, centres().length]).toEqual([3, 1]);
      // Un coin du couloir revu avec la dernière : sa place est prouvée, elle y va.
      const revu = scanDe(4, pieces[0], { dz: 0.09 });
      jusqua(4, undefined, [scans[0], saute(1, 1.5), saute(2, 4.6), saute(3, 7.8, [revu[0], revu[1]])], [{}, DOUTE]);
      expect(attente()).toHaveLength(2);
      expect(centres()[1]).toBeCloseTo(2.9, 1);
    });

    it('deux refusées que le plan rejoint : elles se rangent l’une après l’autre, jamais l’une sur l’autre', () => {
      jusqua(4, undefined, [
        scanDe(0, rect(0, 0, 5, 4), { baies: [[1.2, 4, true], [3.7, 4, true], [5, 2, false]] }),
        scanDe(1, rect(0, 4.1, 2.4, 7), { dx: 0.15, baies: [[1.2, 4.1, true]] }), scanDe(2, rect(2.5, 4.1, 5, 7), { dx: 0.15, baies: [[3.7, 4.1, true]] }),
        scanDe(3, rect(5.1, 0, 14, 4), { baies: [[5.1, 2, false]] }),
      ]);
      const [a, b] = attente().map((r) => tour(r.id).map((p) => p.x)).sort((p, q) => p[0] - q[0]);
      expect(auPlan()).toHaveLength(2);
      expect(Math.min(...a)).toBeGreaterThan(14);
      expect(Math.min(...b)).toBeGreaterThan(Math.max(...a));
    });

    it('approchée à la main, dans le creux d’un plan en L : elle y reste', () => {
      const sejour: Coin[] = [[0, 0], [8, 0], [8, 3], [4, 3], [4, 7], [0, 7]];
      let avant: ReturnType<typeof tour> = [];
      jusqua(3, (i) => {
        if (i !== 2) return;
        const [r, t] = [attente()[0], tour(attente()[0].id)];
        st().moveRoom(r.id, 4.5 - Math.min(...t.map((p) => p.x)), 3.5 - Math.min(...t.map((p) => p.z)), false);
        avant = tour(r.id);
      }, [
        scanDe(0, sejour, { baies: [[2, 0, true], [0, 5, false]] }), scanDe(1, rect(0.5, -2.6, 3.5, -0.1), { dx: 0.15, baies: [[2, -0.1, true]] }),
        scanDe(2, rect(-3.1, 3, -0.1, 7), { baies: [[-0.1, 5, false]] }),
      ]);
      expect([attente().length, auPlan().length]).toEqual([1, 2]);
      expect(tour(attente()[0].id)).toEqual(avant);
    });

    it('mise à sa place à la main, plus rien ne la bouge, et la suivante vient quand même', () => {
      let avant: ReturnType<typeof st>['walls'] = [];
      jusqua(4, (i) => {
        if (i !== 3) return;
        const [r, t] = [attente()[0], tour(attente()[0].id)];
        const [x, z] = [Math.min(...t.map((p) => p.x)), Math.min(...t.map((p) => p.z))];
        st().moveRoom(r.id, 0.02 - x, 1.3 - z);
        expect(attente()).toHaveLength(0);
        avant = st().walls;
      });
      for (const w of avant) {
        const v = st().walls.find((x) => x.id === w.id)!;
        expect(Math.max(pointOnSeg(v.a, w.a, w.b).dist, pointOnSeg(v.b, w.a, w.b).dist)).toBeLessThan(5e-4);
      }
      expect(st().rooms).toHaveLength(4);
      expect(surfaces()).toHaveLength(4);
    });

    it('retirée du plan, elle ne revient pas ; une cote corrigée ne bouge pas', () => {
      let long = 0;
      jusqua(4, (i) => {
        if (i !== 3) return;
        st().removeRoom(attente()[0].id);
        const w = st().walls.find((x) => Math.abs(mil(x).x - 4.6) < 0.3 && mil(x).z > 4)!;
        st().setWallLength(w.id, segLength(w) + 0.03);
        long = segLength(st().walls.find((x) => x.id === w.id)!);
      });
      expect(auPlan().length).toBe(attente().length ? 2 : 3);
      expect(st().walls.some((w) => Math.abs(segLength(w) - long) < 1e-3)).toBe(true);
      expect(surfaces()).toHaveLength(3);
    });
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
