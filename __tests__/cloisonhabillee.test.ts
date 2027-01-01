/**
 * (Tout est filmé en simulation.)
 *
 * UNE CLOISON VOULUE BASSE RESTE BASSE, MÊME HABILLÉE ; UN VRAI MUR, LUI, MONTE TOUJOURS.
 *
 * Contre-expertise du 01/01/2027 : une armoire adossée, des plantes posées dessus, le
 * mur d'en face d'un passage étroit, et la cloison montait au plafond, 10 fois sur 12.
 * La première règle essayée la tenait basse, mais rendait le vide du patron au-dessus
 * des vrais murs. Les deux sens se jugent donc ensemble.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));

import type { HautDeMur, ScanResult, SurfaceData } from 'react-native-room-scan';
import { avecLesHautsDesMurs, deplierLeHaut, lireLeDessus, monteeDuMur, type PointDuHaut } from '../src/geometry/hautDesMurs';
import { useScanStore } from '../src/store/scanStore';
import { CONDITIONS_MUR } from '../tools/epreuves/scenesDesMurs';
import { filmerHaut, tirerHaut, type SceneDeHaut } from '../tools/epreuves/scenesDesRetombees';
import { hasard } from '../tools/epreuves/scenesDuScan';

type Coin = [number, number];
const surface = (id: string, type: 'wall' | 'window' | 'door', a: Coin, b: Coin, bas: number, haut: number): SurfaceData => {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const L = Math.hypot(dx, dz);
  return { id, type, length: L, height: haut - bas, transform: [dx / L, 0, dz / L, 0, 0, 1, 0, 0, -dz / L, 0, dx / L, 0, (a[0] + b[0]) / 2, (haut + bas) / 2, (a[1] + b[1]) / 2, 1] };
};
/** Une pièce de `L` sur 4,80 m. `cloison` : au milieu, d'un angle à l'autre ou en épi. Sinon le mur lu est celui du nord. */
function piece(L: number, H: number, arret: number, cloison?: 'entiere' | 'epi', plus: SurfaceData[] = []): SurfaceData[] {
  return [
    surface('nord', 'wall', [0, 0], [L, 0], 0, cloison ? H : arret), surface('est', 'wall', [L, 0], [L, 4.8], 0, H),
    surface('sud', 'wall', [L, 4.8], [0, 4.8], 0, H), surface('ouest', 'wall', [0, 4.8], [0, 0], 0, H),
    ...(cloison ? [surface('cloison', 'wall', [0, 2.2], [cloison === 'entiere' ? L : L - 0.9, 2.2], 0, arret)] : []), ...plus,
  ];
}
const sommet = (r: ScanResult, id: string) => {
  useScanStore.getState().finalize(r);
  const w = useScanStore.getState().walls.find((x) => x.id === id)!;
  return w.yCenter + w.height / 2;
};
const filme = (famille: SceneDeHaut['famille'], graine: number, reglages = {}) => {
  const h = hasard(graine);
  const s = tirerHaut(famille, h);
  s.mur.cadre = { dw: 0, angle: 0, d0: 0, d1: 0 };
  const recul: [number, number] = famille === 'cloisonPassage' ? [0.45, 0.7] : [1.4, 2.4];
  return { s, d: filmerHaut(s, h, { ...CONDITIONS_MUR['vrai relevé'], images: 32, recul, ...reglages }) };
};

describe('la cloison basse reste basse', () => {
  it.each(['cloisonBasse', 'cloisonArmoire', 'cloisonPlantes', 'cloisonPassage'] as const)('%s, d’un angle à l’autre ou en épi', (famille) => {
    for (const graine of famille === 'cloisonArmoire' ? [11, 12] : [11]) {
      const { s, d } = filme(famille, graine);
      for (const forme of ['entiere', 'epi'] as const) {
      const [L, H] = [s.mur.L + (forme === 'epi' ? 0.9 : 0), s.mur.H];
      const r = avecLesHautsDesMurs({ modelPath: '', surfaces: piece(L, H, s.arret, forme), objects: [], dessusDesMurs: [{ ...d, id: 'cloison', place: [s.mur.L / 2, 2.2, 1, 0] }] } as unknown as ScanResult);
      expect([graine, forme, Math.abs(sommet(r, 'cloison') - s.arret) < 0.03]).toEqual([graine, forme, true]);
      }
    }
  });
});

it('dans un passage étroit, on n’a vu ni plafond ni rien au-dessus de la cloison : elle le dit', () => {
  const { d } = filme('cloisonPassage', 12);
  expect(lireLeDessus(deplierLeHaut(d.points), d.longueur, d.bave)).toMatchObject({ etat: 'pasVu', doute: true });
});

describe('le vrai mur monte', () => {
  it.each(['nu', 'murAMurRideaux', 'rideauAuPlafond', 'poutre', 'meubleHaut'] as const)('%s, même le haut à peine visé', (famille) => {
    for (const reglages of [{}, { viseHaut: 1.5 }]) {
      const { s, d } = filme(famille, 21, reglages);
      const r = avecLesHautsDesMurs({ modelPath: '', surfaces: piece(s.mur.L, s.mur.H, s.arret), objects: [], dessusDesMurs: [{ ...d, id: 'nord', place: [s.mur.L / 2, 0, 1, 0] }] } as unknown as ScanResult);
      // Le vide serait de 20 cm ou plus ; la cote, lue de loin, se discute à sept centimètres.
      expect(Math.abs(sommet(r, 'nord') - s.mur.H)).toBeLessThan(0.07);
    }
  });
});

describe('un vrai mur entre deux pièces', () => {
  it('suivi lui-même de la coupe au plafond, il monte, même au milieu', () => {
    const { s, d } = filme('nu', 21);
    const r = avecLesHautsDesMurs({ modelPath: '', surfaces: piece(s.mur.L, s.mur.H, s.arret, 'entiere'), objects: [], dessusDesMurs: [{ ...d, id: 'cloison', place: [s.mur.L / 2, 2.2, 1, 0] }] } as unknown as ScanResult);
    expect(Math.abs(sommet(r, 'cloison') - s.mur.H)).toBeLessThan(0.05);
  });
});

describe('la place du mur dans la pièce tranche', () => {
  const lu = (mur: string, z: number, plus: Partial<HautDeMur>): HautDeMur => ({ mur, longueur: 4, cote: 1, place: [2, z, 1, 0], etat: 'plafond', plafond: 0.4, ...plus });
  const avec = (surfaces: SurfaceData[], h: HautDeMur) => sommet({ modelPath: '', surfaces, objects: [], hautsDesMurs: [h] } as unknown as ScanResult, h.mur);
  const doute = { monte: 0.4, doute: true as const };

  it('ce qui le dépasse ne touche pas le plafond : au pourtour c’est un mur et son armoire, au milieu une cloison', () => {
    expect(avec(piece(4, 2.5, 2.1), lu('nord', 0, doute))).toBeCloseTo(2.5, 2);
    for (const forme of ['entiere', 'epi'] as const) expect(avec(piece(4, 2.5, 2.1, forme), lu('cloison', 2.2, doute))).toBeCloseTo(2.1, 2);
  });
  it('à peine regardé : les voisins montent le mur, pas la cloison dont on a vu le bord', () => {
    const peu = { etat: 'pasVu' as const, plafond: undefined };
    expect(avec(piece(4, 2.5, 2.1), lu('nord', 0, { ...peu, doute: true }))).toBeCloseTo(2.5, 2);
    expect(avec(piece(4, 2.5, 2.1, 'entiere'), lu('cloison', 2.2, { ...peu, doute: true }))).toBeCloseTo(2.1, 2);
    // Une hauteur lue sur trop peu ne passe pas devant les voisins.
    expect(avec(piece(4, 2.5, 2.1), lu('nord', 0, { ...peu, monte: 0.15 }))).toBeCloseTo(2.5, 2);
  });
  it('une vitre ne rend rien : sous une baie presque au plafond, l’ouvert ne se croit pas ; la nuit, elle se lit « porte »', () => {
    const ouvert = { monte: 0 };
    expect(avec(piece(4, 2.5, 2.1), lu('nord', 0, ouvert))).toBeCloseTo(2.1, 2);
    for (const type of ['window', 'door'] as const) expect(avec(piece(4, 2.5, 2.1, undefined, [surface('baie', type, [0.8, 0], [3, 0], 0.02, 2.08)]), lu('nord', 0, ouvert))).toBeCloseTo(2.5, 2);
  });
  it('un plafond lu plus bas que le mur est le dessous d’un coffre : les voisins répondent', () => {
    expect(avec(piece(4, 2.5, 2.25), lu('nord', 0, { monte: 0, plafond: -0.09 }))).toBeCloseTo(2.5, 2);
    expect(avec(piece(4, 2.5, 2.25), lu('nord', 0, { monte: 0, plafond: -0.01 }))).toBeCloseTo(2.25, 2);
  });
});

/**
 * LE DOUTE NE LAISSE PAS UN VRAI MUR BAS. Le juge du scan, 01/01/2027 : au moindre doute,
 * le mur du patron qui s'arrête au bord d'une alcôve restait à 2,17 m, parce que son
 * bout finit dans le vide ; et un refend percé d'une porte, filmé trop vite, faisait
 * taire la carte du plafond. Un tableau : chaque mur, dans chaque état de la lecture.
 */
describe('un doute, mur par mur', () => {
  const H = 2.5;
  type Cas = { mur: string; surfaces: SurfaceData[]; place: number[]; longueur: number; monte: boolean };
  const cote = (id: string, a: Coin, b: Coin, haut = H) => surface(id, 'wall', a, b, 0, haut);
  const porte = (a: Coin, b: Coin) => surface('porte', 'door', a, b, 0, 2.04);
  /** Une pièce dont RoomPlan a manqué un coin : le mur du nord finit dans le vide. */
  const ouverte = (arret: number, plus: SurfaceData[] = [], ouest = H) => [
    cote('lu', [0, 0], [2.8, 0], arret), cote('ouest', [0, 4], [0, 0], ouest), cote('sud', [4, 4], [0, 4]), cote('est', [4, 1], [4, 4]), ...plus,
  ];
  const nord = { place: [1.4, 0, 1, 0], longueur: 2.8 };
  const milieu = { place: [2, 2.2, 1, 0], longueur: 4 };
  const avecRefend = (arret: number, plus: SurfaceData[] = []) => piece(4, H, arret, 'entiere', plus).map((s) => (s.id === 'cloison' ? { ...s, id: 'lu' } : s));
  const enEpi = (arret: number, plus: SurfaceData[] = []) => piece(4, H, arret, 'epi', plus).map((s) => (s.id === 'cloison' ? { ...s, id: 'lu' } : s));
  const CAS: Cas[] = [
    { mur: 'bout dans le vide, rien derrière', surfaces: ouverte(2.1), ...nord, monte: true },
    { mur: 'le même, la cuisine relevée plus loin et en retrait', surfaces: ouverte(2.1, [cote('c1', [3.3, 0], [3.3, -2]), cote('c2', [3.3, -2], [6, -2]), cote('c3', [6, -2], [6, 1])]), ...nord, monte: true },
    { mur: 'refend percé d’une porte', surfaces: avecRefend(2.1, [porte([1, 2.2], [1.83, 2.2])]), ...milieu, monte: true },
    { mur: 'mur en épi percé d’une porte', surfaces: enEpi(2.1, [porte([1, 2.2], [1.83, 2.2])]), ...milieu, place: [1.55, 2.2, 1, 0], longueur: 3.1, monte: true },
    { mur: 'refend arrêté à 2,30 m', surfaces: avecRefend(2.3), ...milieu, monte: true },
    { mur: 'cloison d’un angle à l’autre', surfaces: avecRefend(2.1), ...milieu, monte: false },
    { mur: 'cloison en épi', surfaces: enEpi(2.1), ...milieu, place: [1.55, 2.2, 1, 0], longueur: 3.1, monte: false },
    { mur: 'cloison, et une porte dans le mur d’à côté', surfaces: avecRefend(2.1, [porte([0, 2.5], [0, 3.33])]), ...milieu, monte: false },
    { mur: 'cloison vitrée à 2,10 m', surfaces: avecRefend(2.1, [surface('vitre', 'window', [1, 2.2], [3, 2.2], 1, 2)]), ...milieu, monte: false },
    { mur: 'tête de lit, libre des deux bouts', surfaces: [...piece(4, H, H), cote('lu', [1, 2.2], [3, 2.2], 2)], place: [2, 2.2, 1, 0], longueur: 2, monte: false },
  ];
  const carte = (surfaces: SurfaceData[]) => {
    const [pas, cols, rows] = [0.25, 34, 34];
    const dedans = (x: number, z: number) => x > 0 && x < 4 && z > 0 && z < (surfaces.some((s) => s.id === 'nord') ? 4.8 : 4);
    return { ancres: 1, faces: 1, sommets: 1, classe: true, volume: { sol: 0, pas, minX: -1, minZ: -1, cols, rows, plafond: Array.from({ length: cols * rows }, (_, k) => (dedans(-1 + ((k % cols) + 0.5) * pas, -1 + (Math.floor(k / cols) + 0.5) * pas) ? H * 100 : 0)) } };
  };
  const retourne = (s: SurfaceData) => ({ ...s, transform: s.transform!.map((v, i) => (i < 3 || (i > 7 && i < 11) ? -v : v)) });

  it.each(CAS)('$mur : monte, $monte', ({ surfaces, place, longueur, monte }) => {
    const arret = surfaces.find((s) => s.id === 'lu')!.height;
    const vu: [string, Partial<HautDeMur>, boolean][] = [
      ['plafond vu, rien qui le touche', { etat: 'plafond', plafond: H - arret, monte: H - arret, doute: true }, false],
      ['le même, avec la carte', { etat: 'plafond', plafond: H - arret, monte: H - arret, doute: true }, true],
      ['plafond vu, rien de debout, avec la carte', { etat: 'plafond', plafond: H - arret, doute: true }, true],
      ['rien vu au-dessus, avec la carte', { etat: 'pasVu', doute: true }, true],
    ];
    for (const [quoi, h, aCarte] of vu) for (const envers of [false, true]) {
      const r = { modelPath: '', surfaces: envers ? [...surfaces].reverse().map(retourne) : surfaces, objects: [], hautsDesMurs: [{ mur: 'lu', longueur, cote: 1, place, ...h }], ...(aCarte ? { maillage: carte(surfaces) } : {}) } as unknown as ScanResult;
      expect([quoi, envers, sommet(r, 'lu').toFixed(2)]).toEqual([quoi, envers, (monte ? H : arret).toFixed(2)]);
    }
  });

  it('rien vu, un bout dans le vide : au-dessus de 2,30 m c’est un mur, il suit son voisin ; plus bas, une paroi ou un claustra', () => {
    for (const [arret, attendu] of [[2.35, H], [2.28, 2.28], [2.1, 2.1], [1.95, 1.95]]) for (const surfaces of [enEpi(arret), ouverte(arret)]) {
      for (const hautsDesMurs of [[], [{ mur: 'lu', longueur: 2.8, cote: 1, place: surfaces.length === 4 ? nord.place : [1.55, 2.2, 1, 0], etat: 'pasVu' }]]) {
        expect([arret, sommet({ modelPath: '', surfaces, objects: [], hautsDesMurs } as unknown as ScanResult, 'lu').toFixed(2)]).toEqual([arret, attendu.toFixed(2)]);
      }
    }
  });

  it('deux murs coupés d’un même trait : l’un vu monter, l’autre le suit, même pas vu et un bout dans le vide', () => {
    const jouer = (arret: number, ouest: number, h: Partial<HautDeMur>[], plus: SurfaceData[] = []) => sommet({ modelPath: '', surfaces: ouverte(arret, plus, ouest), objects: [], hautsDesMurs: [{ mur: 'ouest', longueur: 4, cote: 1, place: [0, 2, 0, -1], etat: 'plafond', plafond: H - ouest, monte: H - ouest }, ...h] } as unknown as ScanResult, 'lu');
    const lu = { mur: 'lu', longueur: 2.8, cote: 1 as const, place: nord.place };
    expect(jouer(2.1, 2.1, [])).toBeCloseTo(H, 2);
    expect(jouer(2.1, 2.1, [{ ...lu, etat: 'pasVu', doute: true }])).toBeCloseTo(H, 2);
    // Pas le même trait : rien ne dit que c'est le même plafond. Vu ouvert : il reste où il est.
    expect(jouer(2.0, 2.1, [])).toBeCloseTo(2.0, 2);
    expect(jouer(2.1, 2.1, [{ ...lu, etat: 'plafond', plafond: 0.4, monte: 0 }])).toBeCloseTo(2.1, 2);
    // La cuisine, derrière lui, relevée aussi : c'est le même mur. D'un autre trait, et en doute, c'est une cloison.
    const cuisine = [cote('fond', [0, -3], [4, -3]), cote('ouest2', [0, 0], [0, -3]), cote('est2', [4, -3], [4, 1])];
    for (const quoi of [{ etat: 'pasVu' }, { etat: 'plafond', plafond: 0.4 }, { etat: 'plafond', plafond: 0.4, monte: 0.4 }] as const) {
      expect(jouer(2.1, 2.1, [{ ...lu, ...quoi, doute: true }], cuisine)).toBeCloseTo(H, 2);
      expect(jouer(2.0, 2.1, [{ ...lu, ...quoi, doute: true }], cuisine)).toBeCloseTo(2.0, 2);
    }
  });

  /** Des points à la main : `plan` couché ou debout, sur toute la longueur `L`, de `de` à `a` en `v` ou en `w`. */
  const L = 2.8;
  const couche = (v: number, de: number, a: number, [u0, u1] = [0, L]) => Array.from({ length: 900 }, (_, k) => ({ u: u0 + ((k % 30) + 0.5) * (u1 - u0) / 30, v: v + ((k % 5) - 2) * 0.003, w: de + (Math.floor(k / 30) + 0.5) * (a - de) / 30, quoi: 3, moyen: false }));
  const debout = (w: number, de: number, a: number) => Array.from({ length: 1200 }, (_, k) => ({ u: ((k % 60) + 0.5) * L / 60, v: de + (Math.floor(k / 60) + 0.5) * (a - de) / 20, w: w + ((k % 5) - 2) * 0.003, quoi: 0, moyen: false }));
  const pose = (surfaces: SurfaceData[], lu: Partial<HautDeMur>, place = nord.place) => sommet({ modelPath: '', surfaces, objects: [], hautsDesMurs: [{ mur: 'lu', longueur: L, cote: 1, place, ...lu }] } as unknown as ScanResult, 'lu');
  const nordLu = (arret: number) => piece(4, H, arret).map((s) => (s.id === 'nord' ? { ...s, id: 'lu' } : s));

  it('un plafond lu au haut même du mur : faux plafond s’il va loin, sinon le dessous d’un coffre, et le mur monte', () => {
    const mur = debout(0.01, -0.7, -0.01);
    // Le coffre ; puis celui du mur d'à côté, qu'on voit au loin mais à un seul bout.
    for (const coffre of [couche(0, 0.02, 0.35), [...couche(0, 0.02, 0.35), ...couche(0, 0.05, 1.15, [0, 0.35])]]) {
      const lu = lireLeDessus([...mur, ...coffre], L);
      expect(lu.monte).toBeUndefined();
      expect(pose(nordLu(2.2), lu)).toBeCloseTo(H, 2);
    }
    const faux = lireLeDessus([...mur, ...couche(0, 0.02, 1.15)], L);
    expect(faux.monte).toBeLessThan(0.02);
    expect(pose(nordLu(2.2), faux)).toBeLessThan(2.22);
  });
  it('rien de couché, mais le mur lui-même se suit au-dessus de la coupe : un bout libre ne le retient pas', () => {
    const bas = debout(0.01, -0.7, -0.01);
    const suivi = lireLeDessus([...bas, ...debout(0.01, 0, 0.2)], L);
    expect(suivi).toMatchObject({ etat: 'pasVu', suit: true });
    for (const surfaces of [ouverte(2.1), enEpi(2.1)]) expect(pose(surfaces, suivi, surfaces.length === 4 ? nord.place : [1.55, 2.2, 1, 0])).toBeCloseTo(H, 2);
    // Le bord net d'une cloison ; une armoire devant ; un carton posé dessus, qui déborde.
    for (const dessus of [[], debout(0.5, -0.7, 0.2), debout(0.11, 0.02, 0.25)]) {
      const lu = lireLeDessus([...bas, ...dessus], L);
      expect(lu.suit).toBeUndefined();
      expect(pose(enEpi(2.1), lu, [1.55, 2.2, 1, 0])).toBeCloseTo(2.1, 2);
    }
  });
  it('un dressing d’angle, deux cloisons du même trait : ni l’une ni l’autre n’a été vue monter, elles restent', () => {
    const surfaces = [...piece(4, H, H), cote('lu', [0, 2], [2, 2], 2.05), cote('retour', [2, 2], [2, 0.8], 2.05)];
    const un = { longueur: 2, cote: 1 as const, etat: 'plafond' as const, plafond: 0.45, monte: 0.45, doute: true as const };
    const r = { modelPath: '', surfaces, objects: [], maillage: carte(surfaces), hautsDesMurs: [{ ...un, mur: 'lu', place: [1, 2, 1, 0] }, { ...un, mur: 'retour', longueur: 1.2, place: [2, 1.4, 0, -1] }] } as unknown as ScanResult;
    for (const mur of ['lu', 'retour']) expect([mur, sommet(r, mur).toFixed(2)]).toEqual([mur, '2.05']);
  });
});

/** Trouvé par le juge du scan, 01/01/2027 : le bas d'une pente et un petit mur sous faux plafond passaient pour le dessous d'un coffre. */
describe('un plafond posé au haut même du mur', () => {
  const nappe = (longueur: number, pente: number) => {
    const points: PointDuHaut[] = [];
    for (let u = 0.05; u < longueur; u += 0.05) for (let w = 0.05; w < 2; w += 0.05) points.push({ u, w, v: pente * w, quoi: 3, moyen: false });
    return points;
  };
  it.each([0.08, 0.12, 0.2])('pied d’une pente douce (%f) : le mur s’arrête là', (pente) => {
    expect(monteeDuMur(nappe(3, pente), 3, 0.3).monte).toBeCloseTo(0, 1);
  });
  it.each([0.7, 0.9, 1.2, 3])('faux plafond au ras d’un mur de %f m : il s’arrête là', (longueur) => {
    expect(monteeDuMur(nappe(longueur, 0), longueur, 0)).toEqual({ monte: 0 });
  });
  it('le dessous d’un coffre, lu sur 50 cm seulement, ne dit rien', () => {
    expect(monteeDuMur(nappe(3, 0).filter((p) => p.w < 0.5), 3, 0)).toEqual({});
  });
});
