/**
 * LA DEUXIÈME PIÈCE NE DÉFAIT PAS LA PREMIÈRE — tour 3, testeur scan.
 *
 * L'iPhone relivre tous ses passages. La chambre refaite était jetée, le salon
 * réglé revenait à l'état du relevé, la pièce d'un autre jour arrivait de
 * travers, et la pièce recollée se disait « non fermée ».
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import type { ObjectData, SurfaceData } from 'react-native-room-scan';
import { normaleVersLaPiece, roomParts, segLength, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const uuid = (k: number) => `00000000-0000-4000-8000-${String(k).padStart(12, '0')}`;
type Seg = [number, number, number, number];
const surface = (id: number, type: string, [ax, az, bx, bz]: Seg, h = 2.5, y = 1.25): SurfaceData => {
  const L = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / L;
  const uz = (bz - az) / L;
  return {
    id: uuid(id), type, length: L, height: h, confidence: 'high', category: type,
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, y, (az + bz) / 2, 1],
  } as unknown as SurfaceData;
};
const meuble = (id: number, category: string, x: number, z: number, w: number, d: number): ObjectData =>
  ({ id: uuid(id), category, width: w, depth: d, height: 0.8, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0.4, z, 1] }) as ObjectData;
const rect = (id: number, x0: number, z0: number, x1: number, z1: number) =>
  ([[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]] as Seg[]).map((s, i) => surface(id + i, 'wall', s));
/** Le salon 5 × 4, sa porte palière en bas, la porte de la chambre à droite, un canapé, une table. */
const salon = (k = 0) => ({
  surfaces: [
    ...rect(k + 1, 0, 0, 5, 0 + 4),
    surface(k + 10, 'door', [1, 4, 1.9, 4], 2.05, 1.025),
    surface(k + 11, 'door', [5, 1.6, 5, 2.43], 2.05, 1.025),
  ],
  objects: [meuble(k + 20, 'sofa', 1.5, 0.6, 2, 0.8), meuble(k + 21, 'table', 3.2, 2.6, 1.4, 0.8)],
});
const chambre = (k = 0, large = 3) => ({
  surfaces: [[5, 0, 5 + large, 0], [5 + large, 0, 5 + large, 4], [5 + large, 4, 5, 4]].map((s, i) => surface(k + 30 + i, 'wall', s as Seg)),
  objects: [meuble(k + 40, 'bed', 5 + large - 1, 2.8, 1.4, 1.9)],
});
const ensemble = (...p: { surfaces: SurfaceData[]; objects: ObjectData[] }[]) => ({
  modelPath: '', surfaces: p.flatMap((x) => x.surfaces), objects: p.flatMap((x) => x.objects),
});
/** Un chemin de `n` pas de 15 cm autour d'un point. */
const marche = (x: number, z: number, n = 20) => Array.from({ length: n }, (_, i) => [x + (i % 6) * 0.16, z + Math.floor(i / 6) * 0.16]).flat();
const pieceEn = (p: Pt) => {
  const part = roomParts(st().walls, st().rooms).find((q) => {
    const xs = (q.surface?.pts ?? []).map((v) => v.x);
    const zs = (q.surface?.pts ?? []).map((v) => v.z);
    return xs.length > 0 && p.x > Math.min(...xs) && p.x < Math.max(...xs) && p.z > Math.min(...zs) && p.z < Math.max(...zs);
  });
  return st().rooms.find((r) => r.id === part?.roomId);
};
const mil = (o: WallSeg) => ({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 });
const porteEn = (x: number, z: number) => st().openings.find((o) => Math.hypot(mil(o).x - x, mil(o).z - z) < 0.4);

beforeEach(() => {
  useScanStore.setState({
    walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0, piecesEcartees: [], passagesNatifs: null, cleDuReleve: null,
  } as never);
});

describe('le passage de plus respecte ce qu’on a réglé', () => {
  const regler = () => {
    st().finalize(ensemble(salon()) as never);
    const id = st().rooms[0].id;
    st().setPeintureDesPieces([id], 'lin');
    st().setSolDesPieces([id], 'chene');
    st().setMurAccent(id, st().walls.find((w) => Math.abs(mil(w).x) < 0.1)!.id, 'argile');
    st().setRoomHeight(id, 2.7);
    st().setTeintePorte(porteEn(1.45, 4)!.id, '#336699');
    st().flipBattant(porteEn(1.45, 4)!.id, 'pivot');
    st().flipBattant(porteEn(1.45, 4)!.id, 'sens');
    st().removeObject(st().objects.find((o) => o.category === 'table')!.id);
    const sofa = st().objects.find((o) => o.category === 'sofa')!.id;
    st().setObjectCenter(sofa, 1.5, 3);
    st().setObjectTeinte(sofa, '#aa3322');
  };
  const suivant = () => st().finalizeMerge({ ...ensemble(salon(100), chambre(100)), passages: 2 } as never);

  it('la décoration, la hauteur et le mur d’accent restent au salon', () => {
    regler();
    suivant();
    expect(st().rooms).toHaveLength(2);
    const r = pieceEn({ x: 2, z: 2 })!;
    expect(r).toMatchObject({ peinture: 'lin', sol: 'chene' });
    expect(Object.values(r.accents ?? {})).toEqual(['argile']);
    expect(st().walls.find((w) => Math.abs(mil(w).x) < 0.1)!.height).toBeCloseTo(2.7, 5);
    // La chambre, elle, garde ce qu'on y a mesuré.
    expect(st().walls.find((w) => Math.abs(mil(w).x - 8) < 0.1)!.height).toBeCloseTo(2.5, 5);
  });

  it('le mur commun garde son épaisseur, même si on l’avait reculé', () => {
    st().finalize(ensemble(salon()) as never);
    const commun = () => st().walls.find((w) => Math.abs(mil(w).x - 5) < 0.3 && Math.abs(w.b.x - w.a.x) < 0.1)!;
    st().setNatureMur(commun().id, 'cloison');
    st().setEpaisseurMur(commun().id, 0.07);
    st().setWallLength(st().walls.find((w) => Math.abs(mil(w).z) < 0.1)!.id, 5.2);
    expect(mil(commun()).x).toBeGreaterThan(5.1);
    suivant();
    expect(commun()).toMatchObject({ epaisseur: 0.07, nature: 'cloison' });
    expect(mil(commun()).x).toBeCloseTo(5, 1);
  });

  it('la porte garde sa teinte, et s’ouvre du même côté', () => {
    regler();
    const cote = () => {
      const o = porteEn(1.45, 4)!;
      const n = normaleVersLaPiece(o, roomParts(st().walls, st().rooms))!;
      return Math.sign(n.z) * (o.versExterieur ? -1 : 1);
    };
    const avant = cote();
    const gond = porteEn(1.45, 4)!.pivot;
    suivant();
    expect(porteEn(1.45, 4)!.teintePorte).toBe('#336699');
    expect(porteEn(1.45, 4)!.pivot).toBe(gond);
    expect(cote()).toBe(avant);
  });

  it('la table retirée ne revient pas, le canapé reste où on l’a mis, le lit arrive', () => {
    regler();
    suivant();
    expect(st().objects.map((o) => o.category).sort()).toEqual(['bed', 'sofa']);
    const sofa = st().objects.find((o) => o.category === 'sofa')!;
    expect(sofa.transform[14]).toBeCloseTo(3, 1);
    expect(sofa.teinte).toBe('#aa3322');
  });

  it('une porte posée à la main s’ouvre toujours chez elle quand les pièces se renumérotent', () => {
    // Deux pièces, une porte à la main dans leur cloison ; une grande pièce arrive à gauche.
    const deux = (k: number) => ({ surfaces: [...salon(k).surfaces.slice(0, 5), ...chambre(k).surfaces], objects: [] });
    const gauche = { surfaces: ([[0, 0, -7, 0], [-7, 0, -7, 4], [-7, 4, 0, 4]] as Seg[]).map((q, i) => surface(450 + i, 'wall', q)), objects: [] };
    st().finalize(ensemble(deux(0)) as never);
    for (const chez of [{ x: 2, z: 2 }, { x: 6.5, z: 2 }]) {
      const o: WallSeg = {
        id: 'porte-main', type: 'door', a: { x: 5, z: 1.6 }, b: { x: 5, z: 2.4 }, height: 2.04, yCenter: 1.02, roomId: pieceEn(chez)!.id,
      };
      useScanStore.setState({ openings: [o] });
      st().finalizeMerge({ ...ensemble(deux(100), gauche), passages: 2 } as never);
      expect(st().rooms).toHaveLength(3);
      const p = st().openings.find((x) => x.id === 'porte-main')!;
      const n = normaleVersLaPiece(p, roomParts(st().walls, st().rooms))!;
      expect(Math.sign(n.x) * (p.versExterieur ? -1 : 1)).toBe(chez.x < 5 ? -1 : 1);
      expect(p.roomId).toBe(pieceEn(chez)!.id);
      st().finalize(ensemble(deux(0)) as never);
    }
  });

  it('sans retouche, la version neuve remplace l’ancienne', () => {
    st().finalize(ensemble(salon()) as never);
    suivant();
    expect(st().objects.map((o) => o.id).sort()).toEqual([uuid(120), uuid(121), uuid(140)].sort());
  });
});

describe('la pièce retirée puis refaite', () => {
  const ratee = () => {
    st().finalize({ ...ensemble(salon()), trajet: marche(2, 2) } as never);
    st().finalizeMerge({ ...ensemble(salon(), chambre(0, 2.2)), passages: 2, trajet: [...marche(2, 2), ...marche(5.4, 1)] } as never);
    expect(st().rooms).toHaveLength(2);
    st().removeRoom(pieceEn({ x: 6, z: 2 })!.id);
    expect(st().rooms).toHaveLength(1);
  };

  it('revient, avec son lit, quand on y est retourné', () => {
    ratee();
    st().finalizeMerge({ ...ensemble(salon(), chambre(200)), passages: 3, trajet: [...marche(2, 2), ...marche(5.4, 1), ...marche(5.5, 2)] } as never);
    expect(st().rooms).toHaveLength(2);
    expect(st().objects.some((o) => o.category === 'bed')).toBe(true);
    expect(st().piecesEcartees).toHaveLength(0);
  });

  it('reste écartée quand on scanne ailleurs', () => {
    ratee();
    st().finalizeMerge({ ...ensemble(salon(), chambre(0, 2.2)), passages: 3, trajet: [...marche(2, 2), ...marche(5.4, 1), ...marche(2, 2)] } as never);
    expect(st().rooms).toHaveLength(1);
  });
});

describe('la pièce d’un autre jour', () => {
  it('se pose d’équerre avec le plan, meubles compris', () => {
    st().finalize(ensemble(salon()) as never);
    useScanStore.setState({ passagesNatifs: null } as never);
    const a = 0.4;
    const tourne = (t: number[]) => {
      const u = [...t];
      for (const k of [0, 4, 8, 12]) {
        u[k] = t[k] * Math.cos(a) - t[k + 2] * Math.sin(a);
        u[k + 2] = t[k] * Math.sin(a) + t[k + 2] * Math.cos(a);
      }
      return u;
    };
    const p = { surfaces: rect(300, 0, 0, 3, 4), objects: [meuble(340, 'bed', 1.5, 2.8, 1.4, 1.9)] };
    st().finalizeMerge({
      modelPath: '', passages: 1,
      surfaces: p.surfaces.map((x) => ({ ...x, transform: tourne(x.transform as number[]) })),
      objects: p.objects.map((x) => ({ ...x, transform: tourne(x.transform as number[]) })),
    } as never);
    expect(st().rooms).toHaveLength(2);
    for (const w of st().walls) {
      const l = segLength(w);
      expect(Math.min(Math.abs(w.b.x - w.a.x), Math.abs(w.b.z - w.a.z)) / l).toBeLessThan(0.01);
    }
    const lit = st().objects.find((o) => o.category === 'bed')!;
    expect(Math.min(Math.abs(lit.transform[0]), Math.abs(lit.transform[2]))).toBeLessThan(0.02);
    expect(pieceEn({ x: lit.transform[12], z: lit.transform[14] })?.id).toBe(lit.roomId);
  });
});

describe('glisser une pièce contre sa voisine', () => {
  const m = (id: string, s: Seg): WallSeg => ({ id, type: 'wall', a: { x: s[0], z: s[1] }, b: { x: s[2], z: s[3] }, height: 2.5, yCenter: 1.25 });
  const porte = (id: string, s: Seg): WallSeg => ({ ...m(id, s), type: 'door', height: 2.04, yCenter: 1.02 });
  const poser = (jeu: number, dz = 0) =>
    useScanStore.setState({
      walls: [
        m('a1', [0, 0, 5, 0]), m('a2', [5, 0, 5, 4]), m('a3', [5, 4, 0, 4]), m('a4', [0, 4, 0, 0]),
        m('b1', [5.3, dz + jeu, 8.3, dz + jeu]), m('b2', [8.3, dz + jeu, 8.3, dz + 4]), m('b3', [8.3, dz + 4, 5.3, dz + 4]), m('b4', [5.3, dz + 4, 5.3, dz + jeu]),
      ],
      openings: [porte('salon', [5, 1.6, 5, 2.4])],
      rooms: [
        { id: 'A', name: 'Salon', wallIds: ['a1', 'a2', 'a3', 'a4'], floor: null },
        { id: 'B', name: 'Chambre', wallIds: ['b1', 'b2', 'b3', 'b4'], floor: null },
      ],
    } as never);

  it('la porte du voisin reste chez lui', () => {
    poser(0);
    st().moveRoom('B', 0, -1.3, false);
    expect(mil(porteEn(5, 2)!)).toEqual({ x: 5, z: 2 });
  });

  it('à trois millimètres près, elle se referme sur le mur commun', () => {
    poser(0.003);
    st().moveRoom('B', -0.3, 0, true);
    for (const p of roomParts(st().walls, st().rooms)) expect(p.surface?.exact).toBe(true);
  });

  it('la porte vue des deux côtés n’en fait plus qu’une', () => {
    poser(0);
    useScanStore.setState({ openings: [porte('salon', [5, 1.6, 5, 2.4]), porte('chambre', [5.3, 1.62, 5.3, 2.42])] } as never);
    st().moveRoom('B', -0.3, 0, true);
    expect(st().openings.map((o) => o.id)).toEqual(['salon']);
  });
});
