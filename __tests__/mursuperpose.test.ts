/**
 * TRACER SUR UN MUR N'EN POSE JAMAIS UN SECOND PAR-DESSUS.
 *
 * Trouvé au tirage au sort (`hasarddesactions`, graine 918273) : un tour tracé
 * qui repassait par son propre coin posait deux murs au même endroit. En
 * cherchant ses frères, le cas courant : un trait parti du milieu d'un mur et
 * poussé au-delà de son bout posait un mur entier, à moitié sur l'ancien.
 *
 * Ce qui est neuf prolonge le mur ; ce qu'il porte (portes, fenêtres, prises)
 * et son épaisseur ne bougent pas ; un « Annuler » défait le geste. Un vrai mur
 * parallèle (placard, doublage, couloir) reste un mur.
 */
const mockDisque = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => void mockDisque.set(k, v)),
  removeItem: jest.fn(async (k: string) => void mockDisque.delete(k)),
}));
import { epaisseurDe, niveauDe, pointOnSeg, roomParts, segLength, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { appartementExemple } from '../src/data/exemple';
import { remettreLesMurs } from '../src/geometry/planRepare';
import { lireLeGeste } from '../src/geometry/traceMurs';
import { cloreLeGesteDansLHistorique, useScanStore } from '../src/store/scanStore';
import { superposes } from '../tools/epreuves/superposes';

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number, plus: Partial<WallSeg> = {}): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...plus,
});

const ANGLES = { droit: 0, biais: 23 };
let angle = 0;
/** Du repère droit au plan, tourné ou non. */
const t = (p: Pt): Pt => {
  const a = (angle * Math.PI) / 180;
  return { x: p.x * Math.cos(a) - p.z * Math.sin(a), z: p.x * Math.sin(a) + p.z * Math.cos(a) };
};
const P = (x: number, z: number) => t({ x, z });
const tourne = <T extends { a: Pt; b: Pt }>(w: T): T => ({ ...w, a: t(w.a), b: t(w.b) });

/**
 * Salon et chambre (8 × 4,2), une porte au refend, une fenêtre et une prise en
 * façade ; et dehors, à l'écart, un mur seul, bouts libres, avec sa baie.
 */
function maison(epaisseur?: number, corps: Partial<WallSeg> = { auNu: true }) {
  st().reset();
  const plus = { ...corps, ...(epaisseur ? { epaisseur } : {}) };
  const m = (...x: Parameters<typeof mur>) => tourne({ ...mur(...x), ...plus });
  useScanStore.setState({
    screen: 'result', dirty: true,
    walls: [
      m('no', 0, 0, 5, 0), m('ne', 5, 0, 8, 0), m('e', 8, 0, 8, 4.2), m('se', 8, 4.2, 5, 4.2),
      m('so', 5, 4.2, 0, 4.2), m('o', 0, 4.2, 0, 0), m('refend', 5, 0, 5, 4.2), m('seul', 1, 8, 4, 8),
    ],
    openings: [
      tourne({ ...mur('porte', 5, 1, 5, 1.83, { height: 2.04, yCenter: 1.02 }), type: 'door' as const }),
      tourne({ ...mur('fenetre', 1.5, 0, 2.9, 0, { height: 1.2, yCenter: 1.55 }), type: 'window' as const }),
      tourne({ ...mur('baie', 1.6, 8, 2.4, 8, { height: 2.04, yCenter: 1.02 }), type: 'door' as const }),
    ],
    rooms: [
      { id: 'room-1', name: 'Salon', wallIds: ['no', 'refend', 'so', 'o'], floor: null },
      { id: 'room-2', name: 'Chambre', wallIds: ['ne', 'e', 'se', 'refend'], floor: null },
    ] as never,
    fixtures: [
      { id: 'p1', kind: 'prise', wallId: 'no', along: 3.6, height: 0.3, side: 1 },
      { id: 'p2', kind: 'prise', wallId: 'seul', along: 2.5, height: 0.3, side: -1 },
    ] as never,
  });
}

const ou = (wallId: string, along: number): Pt => {
  const w = st().walls.find((x) => x.id === wallId)!;
  const L = segLength(w);
  return { x: w.a.x + ((w.b.x - w.a.x) * along) / L, z: w.a.z + ((w.b.z - w.a.z) * along) / L };
};
/** Ce que le plan porte, à sa place dans le logement. */
const porte = () => ({
  baies: st().openings.map((o) => [o.id, ...[o.a.x, o.a.z, o.b.x, o.b.z].map((v) => Math.round(v * 1000) / 1000)].join(' ')),
  prises: st().fixtures.map((f) => {
    const p = ou(f.wallId, f.along);
    return [f.id, Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100].join(' ');
  }),
});
const contenu = () =>
  JSON.stringify([st().walls, st().openings, st().rooms, st().fixtures], (_, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v));
/** Ce point est-il dans un mur ? */
const couvert = (p: Pt) => st().walls.some((w) => pointOnSeg(p, w.a, w.b).dist < 0.02);
const auMur = (p: Pt) => st().walls.find((w) => pointOnSeg(p, w.a, w.b).dist < 0.02);
const parts = () => roomParts(st().walls, st().rooms);
const aires = () => roomParts(st().walls, st().rooms).filter((p) => p.surface?.exact).map((p) => p.surface!.area.toFixed(2)).sort();
/** Les traits posés par un tracé ouvert : chacun son « Annuler ». */
const defaire = (fois = 1) => { for (let i = 0; i < fois; i++) st().undo(); };

/** Un trait, en deçà, dessus, au-delà d'un mur ; `neuf` : les points que seul le prolongement couvre. */
const TRAITS: Record<string, { de: [number, number]; a: [number, number]; neuf: [number, number][]; epais: string }> = {
  'façade, d’un bout à l’autre': { de: [0, 0], a: [5, 0], neuf: [], epais: 'no' },
  'façade, un bout de trait sur la fenêtre': { de: [1.2, 0], a: [3.1, 0], neuf: [], epais: 'no' },
  'façade entière, sur ses deux murs': { de: [0, 0], a: [8, 0], neuf: [], epais: 'no' },
  'façade, poussée au-delà de l’angle': { de: [2, 0], a: [9.5, 0], neuf: [[8.8, 0]], epais: 'ne' },
  'façade, prise d’avant l’angle': { de: [-1.2, 0], a: [3, 0], neuf: [[-0.7, 0]], epais: 'no' },
  'façade, débordée des deux côtés': { de: [-1, 0], a: [9, 0], neuf: [[-0.6, 0], [8.6, 0]], epais: 'no' },
  'refend, sur la porte': { de: [5, 0.5], a: [5, 2.5], neuf: [], epais: 'refend' },
  'refend, poussé dehors': { de: [5, 2], a: [5, 5.5], neuf: [[5, 5]], epais: 'refend' },
  'mur seul, entier': { de: [1, 8], a: [4, 8], neuf: [], epais: 'seul' },
  'mur seul, prolongé par son bout': { de: [3, 8], a: [6, 8], neuf: [[5, 8]], epais: 'seul' },
  'mur seul, prolongé par son début': { de: [-1, 8], a: [2, 8], neuf: [[0, 8]], epais: 'seul' },
  'mur seul, débordé des deux côtés': { de: [0, 8], a: [5, 8], neuf: [[0.5, 8], [4.5, 8]], epais: 'seul' },
  'du mur seul, jusqu’à un autre plan d’aplomb': { de: [3.8, 8], a: [4.6, 8], neuf: [[4.3, 8]], epais: 'seul' },
};

describe.each(Object.entries(ANGLES))('plan %s', (_, degres) => {
  beforeAll(() => { angle = degres; });

  describe.each([[undefined, undefined], [0.07, undefined], [0.2, 0.07], [undefined, 0.2]] as const)('mur de %s, trait de %s', (eMur, eTrait) => {
    it.each(Object.entries(TRAITS))('%s', (nom, { de, a, neuf, epais }) => {
      const lignes: string[] = [];
      for (const ecart of [0, 0.03, 0.05, -0.05]) {
        for (const penche of [0, 1]) for (const sens of [1, -1]) for (const voie of ['mur', 'trace'] as const) {
          maison(eMur);
          const avant = porte();
          const plan = contenu();
          const sol = aires();
          // À côté du trait, et un peu penché : un doigt, aimant coupé.
          const vertical = de[0] === a[0];
          const pose = ([x, z]: [number, number], k: number) => (vertical ? P(x + ecart * k, z) : P(x, z + ecart * k));
          const [p, q] = [pose(de, 1), pose(a, penche ? -0.5 : 1)];
          const [x, y] = sens === 1 ? [p, q] : [q, p];
          if (voie === 'mur') st().addWallBetween(x, y, { epaisseur: eTrait });
          else st().poserLeTrace([x, y], { ferme: false, epaisseur: eTrait, accroche: true });
          const cas = `${voie} ${ecart}${penche ? ' penché' : ''} ${sens}`;
          const mal = superposes(st().walls);
          if (mal.length) lignes.push(`${cas} : ${mal.join(', ')}`);
          for (const [nx, nz] of neuf) if (!couvert(P(nx, nz))) lignes.push(`${cas} : rien en ${nx},${nz}`);
          for (const [nx, nz] of neuf) {
            const w = auMur(P(nx, nz));
            if (w && Math.abs(epaisseurDe(w) - (eMur ?? 0.14)) > 1e-6) lignes.push(`${cas} : prolongé en ${epaisseurDe(w)}`);
          }
          if (Math.abs(epaisseurDe(st().walls.find((w) => w.id === epais)!) - (eMur ?? 0.14)) > 1e-6) lignes.push(`${cas} : épaisseur changée`);
          if (JSON.stringify(porte()) !== JSON.stringify(avant)) lignes.push(`${cas} : ${JSON.stringify(porte())}`);
          if (JSON.stringify(aires()) !== JSON.stringify(sol)) lignes.push(`${cas} : surfaces ${sol} → ${aires()}`);
          if (neuf.length === 0 && contenu() !== plan) lignes.push(`${cas} : le plan a changé`);
          if (contenu() !== plan) {
            defaire();
            if (contenu() !== plan) lignes.push(`${cas} : un « Annuler » ne défait pas tout`);
          }
        }
      }
      expect({ nom, lignes }).toEqual({ nom, lignes: [] });
    });
  });

  it('prolongé par un bout libre, le mur reste UN mur', () => {
    maison();
    st().addWallBetween(P(3, 8), P(6, 8));
    expect(st().walls).toHaveLength(8);
    expect(segLength(st().walls.find((w) => w.id === 'seul')!)).toBeCloseTo(5, 6);
  });

  it('le trait qui relie deux murs d’aplomb ne pose que ce qui manque entre eux', () => {
    maison();
    useScanStore.setState({ walls: [...st().walls, tourne(mur('loin', 5.5, 8, 7, 8, { auNu: true }))] });
    st().addWallBetween(P(2, 8), P(6.5, 8));
    expect(superposes(st().walls)).toEqual([]);
    expect(couvert(P(4.7, 8))).toBe(true);
    expect(st().walls.reduce((s, w) => s + (pointOnSeg({ x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 }, P(0, 8), P(8, 8)).dist < 0.02 ? segLength(w) : 0), 0)).toBeCloseTo(6, 3);
  });

  it('un mur relevé, compté depuis sa face, garde sa face et son épaisseur', () => {
    for (const ecart of [0, 0.04, -0.04, 0.1]) for (const sens of [1, -1]) {
      maison(undefined, {});
      const avant = porte();
      const [p, q] = [P(2, -ecart), P(9.5, -ecart)];
      st().addWallBetween(...((sens === 1 ? [p, q] : [q, p]) as [Pt, Pt]), {});
      expect({ ecart, sens, s: superposes(st().walls) }).toEqual({ ecart, sens, s: [] });
      expect(couvert(P(9, 0))).toBe(true);
      expect(porte()).toEqual(avant);
    }
  });

  it('une cloison qui s’éloigne du mur pour de bon reste où on l’a tracée', () => {
    maison();
    st().addWallBetween(P(3, 8), P(6, 9.5));
    expect(st().walls).toHaveLength(9);
    expect(couvert(P(6, 9.5))).toBe(true);
  });

  it.each([
    ['un placard de 60', 0.6, 0.07],
    ['une gaine de 30', 0.3, 0.07],
    ['un décroché de 15', 0.15, undefined],
    ['un doublage collé à la face', 0.07 + 0.025, 0.05],
    ['un contre-mur de 14 collé à la face', 0.14, undefined],
  ])('%s : le mur parallèle se pose, où on l’a voulu', (_nom, d, epaisseur) => {
    for (const voie of ['mur', 'trace'] as const) for (const sens of [1, -1]) {
      maison();
      const [p, q] = sens === 1 ? [P(1, d), P(4.8, d)] : [P(4.8, d), P(1, d)];
      if (voie === 'mur') st().addWallBetween(p, q, { epaisseur });
      else st().poserLeTrace([p, q], { ferme: false, epaisseur, accroche: false });
      expect({ voie, sens, pose: couvert(P(3, d)) }).toEqual({ voie, sens, pose: true });
      expect(couvert(P(3, 0))).toBe(true);
    }
  });

  it('un placard tracé contre la façade a ses trois côtés, et la façade sert de fond', () => {
    maison();
    st().poserLeTrace([P(1, 0), P(1, 0.6), P(2.5, 0.6), P(2.5, 0)], { ferme: false, epaisseur: 0.07, accroche: true });
    expect(superposes(st().walls)).toEqual([]);
    expect(couvert(P(2, 0.6)) && couvert(P(1, 0.3)) && couvert(P(2.5, 0.3))).toBe(true);
  });

  it('un tracé à plusieurs pans qui longe un mur, aimant coupé, garde ses coins joints', () => {
    for (const d of [0.02, 0.05, 0.08]) {
      maison();
      // Le long de la façade sud, un peu dehors, au-delà de l'angle, puis un retour.
      st().poserLeTrace([P(6, 4.2 + d), P(9.5, 4.2 + d), P(9.5, 2), P(8, 2)], { ferme: false, accroche: false });
      expect(superposes(st().walls)).toEqual([]);
      const noeuds = st().walls.flatMap((w) => [w.a, w.b]).filter((p) => Math.hypot(p.x - P(9.5, 4.2).x, p.z - P(9.5, 4.2).z) < 0.2);
      expect(noeuds.length).toBeGreaterThanOrEqual(2);
      for (const p of noeuds) expect(Math.hypot(p.x - noeuds[0].x, p.z - noeuds[0].z)).toBeLessThan(1e-3);
      expect(st().rooms).toHaveLength(3);
    }
  });

  describe('une pièce fermée au doigt', () => {
    const tours: Record<string, [number, number][]> = {
      'qui repasse par son propre coin (graine 918273)': [[10, 3], [10, 0], [12, 1.5], [14, 1], [10, 0]],
      'avec une antenne en travers d’un côté': [[10, 0], [14, 0], [14, 3], [12, 0]],
      'dont le dernier côté revient sur le premier': [[10, 0], [13, 0], [13, 3], [11, 3], [11, 0.03]],
      'accolée à la façade, à quelques centimètres': [[8.05, 0.5], [11, 0.5], [11, 3], [8.05, 3]],
      'accolée, plus longue que le mur': [[8.04, -1], [11, -1], [11, 5], [8.04, 5]],
      'posée sur une pièce qui existe': [[0.03, 0.02], [5.04, 0.03], [5.02, 4.25], [-0.02, 4.18]],
    };
    it.each(Object.entries(tours))('%s', (_nom, tour) => {
      for (const sens of [1, -1]) for (const accroche of [true, false]) for (let depart = 0; depart < tour.length; depart++) {
        maison();
        const avant = porte();
        const plan = contenu();
        const pts = [...tour.slice(depart), ...tour.slice(0, depart)].map(([x, z]) => P(x, z));
        const r = st().poserLeTrace(sens === 1 ? pts : pts.reverse(), { ferme: true, accroche });
        const cas = { sens, accroche, depart };
        expect({ ...cas, s: superposes(st().walls) }).toEqual({ ...cas, s: [] });
        expect({ ...cas, ...porte() }).toEqual({ ...cas, ...avant });
        if (!r) continue;
        for (const x of st().rooms) expect(new Set(x.wallIds).size).toBe(x.wallIds!.length);
        defaire();
        expect(contenu()).toBe(plan);
      }
    });

    it('le tour qui repasse par son coin : la pièce est la boucle, l’antenne reste un mur', () => {
      maison();
      const r = st().poserLeTrace([P(10, 3), P(10, 0), P(12, 1.5), P(14, 1), P(10, 0)], { ferme: true, accroche: true })!;
      const part = roomParts(st().walls, st().rooms).find((p) => p.roomId === r.roomId)!;
      expect(part.surface?.exact).toBe(true);
      expect(part.surface!.pts).toHaveLength(3);
      expect(couvert(P(10, 2))).toBe(true);
      expect(niveauDe(auMur(P(10, 2)))).toBe(0);
    });
  });
});

describe('le vrai doigt', () => {
  beforeAll(() => { angle = 0; });
  /** Tirer un mur de `pose` à `doigt`, comme l'écran : lire le geste, puis poser ce qu'il montre. */
  const tirer = (pose: Pt, doigt: Pt, aimant: boolean, parMetre = 55) => {
    const l = lireLeGeste({ pose, doigt, tire: true, coins: [], walls: st().walls, parMetre, aimant, cadre: 0 });
    if (l.rien || !l.origine) return;
    st().poserLeTrace([l.origine, l.visee.p], { ferme: false, accroche: true });
  };
  it('parti du milieu d’un mur et poussé au-delà de son bout, il le prolonge', () => {
    for (const aimant of [true, false]) for (const dz of [0, 0.04, -0.06]) {
      maison();
      tirer(P(3, 8 + dz), P(6, 8 + dz), aimant);
      expect({ aimant, dz, s: superposes(st().walls) }).toEqual({ aimant, dz, s: [] });
      expect(couvert(P(5.5, 8))).toBe(true);
      expect(st().walls).toHaveLength(8);
    }
  });
});

describe.each(Object.entries(ANGLES))('les autres gestes, plan %s', (_, degres) => {
  beforeAll(() => { angle = degres; });
  const mal = () => ({ superposes: superposes(st().walls, 0.025, 0.07, 0.015), orphelins: st().rooms.flatMap((r) => (r.wallIds ?? []).filter((id) => !st().walls.some((w) => w.id === id))) });
  const rien = { superposes: [], orphelins: [] };
  const rendu = (plan: string) => {
    defaire();
    expect(contenu()).toBe(plan);
  };
  const GESTES: Record<string, () => void> = {
    'un mur allongé par-dessus sa suite': () => st().setWallLength('no', 5.85),
    'un mur allongé jusqu’au bout de sa suite': () => st().setWallLength('no', 8),
    'un coin rabattu sur le mur d’à côté': () => st().poserLeCoin('e', 'a', P(6, 4.2)),
    'un mur tourné sur son voisin': () => st().setWallAngle('e', degres),
    'un mur seul tiré sur un autre': () => { st().poserLeCoin('seul', 'a', P(8, 1)); cloreLeGesteDansLHistorique(); },
  };
  it.each(Object.entries(GESTES))('%s', (_nom, geste) => {
    maison();
    cloreLeGesteDansLHistorique();
    const plan = contenu();
    geste();
    expect(mal()).toEqual(rien);
    if (contenu() !== plan) rendu(plan);
  });

  it('un mur allongé par-dessus sa suite : sa cote tapée tient, le refend suit, la chambre garde sa taille et sa peinture', () => {
    maison();
    useScanStore.setState({ rooms: st().rooms.map((r) => (r.id === 'room-2' ? { ...r, accents: { ne: 'terracotta' } } : r)) as never });
    const chambreAvant = parts().find((p) => p.roomId === 'room-2')!.surface!.area;
    st().setWallLength('no', 5.85);
    expect(segLength(st().walls.find((w) => w.id === 'no')!)).toBeCloseTo(5.85, 3);
    expect(aires()).toHaveLength(2);
    // D'aplomb, elle se pousse ; de biais, comme avec « Cotes », elle cède.
    const pris = degres ? 0.85 : 0;
    const refend = st().walls.find((w) => w.id === 'refend')!;
    for (const [bout, z] of [[refend.a, 0], [refend.b, 4.2]] as const) expect(Math.hypot(bout.x - P(5.85, z).x, bout.z - P(5.85, z).z)).toBeLessThan(0.001);
    expect(Math.abs(parts().find((p) => p.roomId === 'room-2')!.surface!.area - chambreAvant + pris * 4.06)).toBeLessThan(0.01);
    const chambre = st().rooms.find((r) => r.id === 'room-2')!;
    const peints = Object.keys((chambre as { accents?: Record<string, string> }).accents ?? {});
    expect(peints.reduce((t2, id) => t2 + segLength(st().walls.find((w) => w.id === id)!), 0)).toBeCloseTo(3 - pris, 2);
  });

  it('une pièce ajoutée contre chaque mur, puis copiée, ne double aucun mur', () => {
    for (const id of ['no', 'ne', 'e', 'se', 'so', 'o', 'refend', 'seul']) for (const [l, p] of [[2, 2], [5, 3], [9, 2]]) {
      maison();
      const r = st().addRoomBox(l, p, 'Dressing', id, { auNu: true });
      expect({ id, l, ...mal() }).toEqual({ id, l, ...rien });
      st().duplicateRoom(r as string);
      st().duplicateRoom('room-1');
      expect({ id, l, ...mal() }).toEqual({ id, l, ...rien });
    }
  });
});

describe('recomposer les pièces ne rabat pas un mur sur un autre (graine 1234577)', () => {
  // Recoudre les coins ramène un bout de mur sur un nœud voisin, jusque sur la ligne d'un autre mur.
  const PX = (x: number, z: number) => ({ x, z });
  it('un tracé fermé très effilé, en travers de l’appartement', () => {
    st().reset();
    useScanStore.setState({ ...appartementExemple(), fixtures: [], photos: [] } as never);
    const x = [4.589209266006947, 5.0441802314575765, 5.014291857592761];
    const z = [9.774482082109898, 1.6847986305691298, -0.5715223546139896];
    st().poserLeTrace([PX(x[0], z[0]), PX(x[1], z[0]), PX(x[1], z[1]), PX(x[2], z[1]), PX(x[2], z[2])], { ferme: true, epaisseur: 0.07, accroche: false });
    expect(superposes(st().walls, 0.025, 0.07, 0.015)).toEqual([]);
  });
});

describe('un plan déjà abîmé se rouvre réparé', () => {
  beforeAll(() => { angle = 0; });
  /** Ce que l'ancienne app laissait : un second mur, du milieu du premier à 1,50 m au-delà. */
  const abimer = (plus: Partial<WallSeg> = {}) => {
    maison();
    useScanStore.setState({
      walls: [...st().walls, mur('double', 2.5, 8, 5.5, 8, { auNu: true, ...plus }), mur('double2', 2, 0, 9.5, 0, { auNu: true, ...plus })],
    });
    return { walls: st().walls, openings: st().openings, rooms: st().rooms, fixtures: st().fixtures };
  };
  const aire = (x: { walls: WallSeg[]; rooms: unknown[] }) => roomParts(x.walls, x.rooms as never).filter((p) => p.surface?.exact).map((p) => p.surface!.area.toFixed(2)).sort();

  it('les murs dessinés en partie l’un sur l’autre n’en font qu’un, et rien ne se perd', () => {
    const casse = abimer();
    const avant = porte();
    const sols = aire(casse);
    const sain = remettreLesMurs(casse);
    expect(superposes(sain.walls)).toEqual([]);
    expect(aire(sain)).toEqual(sols);
    useScanStore.setState(sain as never);
    expect(porte()).toEqual(avant);
    for (const p of [P(5.2, 8), P(9.2, 0)]) expect(couvert(p)).toBe(true);
    // Rouvert, il ne change plus.
    expect(remettreLesMurs(sain)).toBe(sain);
  });

  it('le tour qui repassait par son coin : son côté posé deux fois n’en fait plus qu’un, la pièce garde son sol', () => {
    const coins = [P(0, 0), P(4, 0), P(4, 3), P(1, 3)];
    const c = (i: number, j: number, id: string): WallSeg => ({ id, type: 'wall', a: coins[i], b: coins[j], height: 2.5, yCenter: 1.25, auNu: true });
    const casse = {
      walls: [c(0, 1, 'aller'), c(1, 2, 'p1'), c(2, 3, 'p2'), c(3, 1, 'p3'), c(1, 0, 'retour')],
      rooms: [{ id: 'room-1', name: 'Bureau', wallIds: ['aller', 'p1', 'p2', 'p3', 'retour'] }],
      fixtures: [{ id: 'pc', kind: 'prise', wallId: 'retour', along: 1, height: 0.25, side: 1 }],
    };
    const sain = remettreLesMurs(casse);
    expect(sain.walls).toHaveLength(4);
    expect(superposes(sain.walls)).toEqual([]);
    // La prise garde son numéro, et sa place : à 1 m de l'ancien départ.
    const pc = sain.fixtures[0];
    const w = sain.walls.find((x) => x.id === pc.wallId)!;
    const k = pc.along / segLength(w);
    const ou = { x: w.a.x + (w.b.x - w.a.x) * k, z: w.a.z + (w.b.z - w.a.z) * k };
    expect(Math.hypot(ou.x - P(3, 0).x, ou.z - P(3, 0).z)).toBeLessThan(0.01);
    const sol = roomParts(sain.walls, sain.rooms as never)[0].surface!;
    expect(sol.area).toBeGreaterThan(3.5);
    expect(sol.area).toBeLessThan(4.5);
  });

  it('deux murs qui ne disent pas la même chose restent comme on les a trouvés', () => {
    for (const plus of [{ epaisseur: 0.2 }, { height: 1.1, yCenter: 0.55 }, { auNu: undefined }]) {
      const casse = abimer(plus);
      expect(remettreLesMurs(casse)).toBe(casse);
    }
  });
});
