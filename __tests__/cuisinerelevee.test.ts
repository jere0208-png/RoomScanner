/**
 * LA CUISINE D'UN VRAI SCAN — le patron : « la plaque électrique sur un plan de
 * travail n'a pas été considérée, et l'évier semble être mal fait ».
 *
 * Géométrie synthétique, tournée d'un angle quelconque, qui reprend les
 * situations du relevé : un lave-linge sous le même plan que l'évier, tourné
 * vers le mur, sa boîte à moitié dans celle du meuble bas ; un meuble haut qui
 * descend jusqu'au plan de travail ; aucune plaque annoncée par RoomPlan.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import type { ObjectData, PlateauLu, ScanResult } from 'react-native-room-scan';
import { meublesQuiSeChevauchent, type WallSeg } from '../src/geometry/floorplan';
import { rangerLaCuisine } from '../src/geometry/cuisineRelevee';
import { fabriquer, graineDe } from '../src/geometry/modeles3d';
import { useScanStore } from '../src/store/scanStore';

const ANGLE = 0.47;
const [C, S] = [Math.cos(ANGLE), Math.sin(ANGLE)];
const SOL = -1.1;
const monde = (x: number, z: number) => ({ x: 1.3 + x * C - z * S, z: 0.4 + x * S + z * C });
const local = (o: ObjectData) => {
  const [dx, dz] = [o.transform[12] - 1.3, o.transform[14] - 0.4];
  return { x: dx * C + dz * S, z: -dx * S + dz * C };
};
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
/** Le centre, le long du mur du fond (x) et en profondeur (z, le mur à z = 0) ; `tour` : tourné vers le mur. */
const meuble = (n: number, category: string, x: number, z: number, w: number, d: number, bas: number, h: number, plus: Partial<ObjectData> = {}, tour = false): ObjectData => {
  const k = tour ? -1 : 1;
  const c = monde(x, z);
  return { id: uuid(n), category, width: w, depth: d, height: h, transform: [k * C, 0, k * S, 0, 0, 1, 0, 0, -k * S, 0, k * C, 0, c.x, SOL + bas + h / 2, c.z, 1], ...plus };
};
const surface = (n: number, ax: number, az: number, bx: number, bz: number) => {
  const [a, b] = [monde(ax, az), monde(bx, bz)];
  const l = Math.hypot(b.x - a.x, b.z - a.z);
  const u = { x: (b.x - a.x) / l, z: (b.z - a.z) / l };
  return { id: uuid(900 + n), type: 'wall' as const, length: l, height: 2.5, transform: [u.x, 0, u.z, 0, 0, 1, 0, 0, -u.z, 0, u.x, 0, (a.x + b.x) / 2, SOL + 1.25, (a.z + b.z) / 2, 1] };
};
// Une pièce de 3,6 × 3, le mur du fond à z = 0 ; une alcôve de 1,2 m à gauche, refermée par un retour.
const SURFACES = [surface(1, 0, -3, 0, 0), surface(2, 0, 0, 1.2, 0), surface(3, 1.2, 0, 1.2, -0.62), surface(4, 1.2, -0.62, 3.6, -0.62), surface(5, 3.6, -0.62, 3.6, -3), surface(6, 3.6, -3, 0, -3)];
const MURS: WallSeg[] = SURFACES.map((s) => {
  const t = s.transform;
  return { id: s.id, type: 'wall', a: { x: t[12] - (t[0] * s.length) / 2, z: t[14] - (t[2] * s.length) / 2 }, b: { x: t[12] + (t[0] * s.length) / 2, z: t[14] + (t[2] * s.length) / 2 }, height: 2.5, yCenter: SOL + 1.25 };
});
const plan = (objects: ObjectData[]) => useScanStore.getState().planDuReleve({ surfaces: SURFACES, objects } as unknown as ScanResult).objects;

const EVIER = () => meuble(1, 'sink', 0.98, -0.22, 0.44, 0.43, 0.72, 0.25);
const BAS = (plus: Partial<ObjectData> = {}) => meuble(2, 'storage', 0.6, -0.31, 1.19, 0.62, 0, 0.97, plus);
const LINGE = () => meuble(3, 'washerDryer', 0.24, -0.33, 0.6, 0.62, 0, 0.98, {}, true);
const FRIGO = () => meuble(4, 'refrigerator', 3.25, -2, 0.65, 0.65, 0, 2);

const dans = (o: ObjectData) => ({ g: local(o).x - o.width / 2, d: local(o).x + o.width / 2, dessus: o.transform[13] + o.height / 2 - SOL });
const versLaPiece = (o: ObjectData) => o.transform[8] * -S + o.transform[10] * C > 0.99;
const croisements = (objets: ObjectData[]) =>
  meublesQuiSeChevauchent(objets.map((o) => ({ id: o.id, category: o.category, cx: o.transform[12], cz: o.transform[14], width: o.width, depth: o.depth, yaw: Math.atan2(o.transform[2], o.transform[0]), y0: o.transform[13] - o.height / 2, y1: o.transform[13] + o.height / 2 })));

/** Un dessus clair de cases de 5 cm ; `noir` : ce qu'on y pose, en mètres depuis le coin gauche de la façade. */
const plateau = (w: number, d: number, noirs: [number, number, number, number, number?][], clair = 170): PlateauLu => {
  const [cols, rows] = [Math.round(w / 0.05), Math.round(d / 0.05)];
  const clarte = Array.from({ length: cols * rows }, (_, k) => {
    const [x, z] = [((k % cols) + 0.5) * (w / cols), (Math.floor(k / cols) + 0.5) * (d / rows)];
    const n = noirs.find(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
    return (n ? n[4] ?? 32 : clair) + ((k * 7) % 11) - 5;
  });
  return { cols, rows, clarte };
};

describe('l’appareil sous le même plan de travail', () => {
  it('reste contre son meuble, dans la pièce, sa façade vers nous', () => {
    const o = plan([EVIER(), BAS(), LINGE(), FRIGO()]);
    const linge = o.find((x) => /washer/.test(x.category))!;
    expect(dans(linge).g).toBeGreaterThan(-0.02);
    expect(dans(linge).d).toBeCloseTo(0.6, 1);
    expect(linge.width).toBeCloseTo(0.6, 2);
    expect(versLaPiece(linge)).toBe(true);
    expect(croisements(o)).toEqual([]);
  });

  it('un seul plan de travail court au-dessus : même dessus, et la machine en dessous', () => {
    const o = plan([EVIER(), BAS(), LINGE(), FRIGO()]);
    const linge = o.find((x) => /washer/.test(x.category))!;
    const evier = o.find((x) => x.category === 'sink')!;
    expect(dans(linge).dessus).toBeCloseTo(dans(evier).dessus, 3);
    expect(dans(linge).d).toBeCloseTo(dans(evier).g, 2);
    const m = fabriquer(linge.category, { W: linge.width, D: linge.depth, H: linge.height }, { modele: '', attributs: linge.attributes ?? [], hasard: graineDe('x') });
    expect(m.groupes.some((g) => g.mat === 'pierre')).toBe(true);
  });

  it('un plan déjà fait, où elle avait été poussée dans le mur, la ramène sous son plan', () => {
    const o = rangerLaCuisine([EVIER(), BAS(), meuble(3, 'washerDryer', -0.15, -0.31, 0.6, 0.62, 0, 0.98, {}, true)], MURS);
    const linge = o.find((x) => /washer/.test(x.category))!;
    expect(dans(linge).g).toBeCloseTo(0, 1);
    expect(versLaPiece(linge)).toBe(true);
    // Et rangé, il ne se range pas deux fois.
    expect(rangerLaCuisine(o, MURS)).toBe(o);
  });

  it('une machine à côté, que la boîte du meuble mord à peine, garde sa place', () => {
    const o = rangerLaCuisine([meuble(2, 'storage', 1.0, -0.31, 1.0, 0.62, 0, 0.9), meuble(3, 'washerDryer', 0.3, -0.31, 0.6, 0.62, 0, 0.88)], MURS);
    expect(local(o[1]).x).toBeCloseTo(0.3, 6);
    expect(dans(o[0]).g).toBeCloseTo(0.6, 2);
    expect(dans(o[0]).d).toBeCloseTo(1.5, 2);
  });

  it('seule en buanderie, elle ne change pas', () => {
    const seul = [LINGE()];
    expect(rangerLaCuisine(seul, MURS)).toBe(seul);
  });

  it('le réfrigérateur et la colonne de four ne passent pas sous le plan', () => {
    const colonne = meuble(8, 'oven', 0.3, -0.31, 0.6, 0.6, 0, 2.1);
    const o = rangerLaCuisine([BAS(), colonne, FRIGO()], MURS);
    expect(o.find((x) => x.id === colonne.id)).toBe(colonne);
    expect(o).toHaveLength(3);
  });
});

describe('l’évier dans sa découpe', () => {
  it('devient le meuble d’évier de la rangée, à sa place et non posé dessus', () => {
    const o = plan([EVIER(), BAS(), FRIGO()]);
    const evier = o.find((x) => x.category === 'sink')!;
    expect(evier.modele).toBe('evier');
    expect([evier.height, evier.depth]).toEqual([0.97, 0.62]);
    // Le centre de la cuve vue est dans son module, et le reste est du rangement.
    expect(dans(evier).g).toBeLessThan(0.98);
    expect(dans(evier).d).toBeCloseTo(1.2, 1);
    expect(o.filter((x) => x.category === 'storage').map((x) => x.id)).toEqual([uuid(2)]);
    expect(croisements(o)).toEqual([]);
  });

  it('dans une salle d’eau, la vasque et son meuble ne changent pas', () => {
    const bain = [EVIER(), BAS(), meuble(5, 'toilet', 2, -1, 0.4, 0.6, 0, 0.4)];
    expect(rangerLaCuisine(bain, MURS)).toBe(bain);
  });
});

describe('la plaque lue sur le dessus', () => {
  const plaqueDe = (o: ObjectData[]) => o.find((x) => x.category === 'stove');
  const long = (p: PlateauLu) => rangerLaCuisine([meuble(6, 'storage', 2.4, -0.93, 1.8, 0.62, 0, 0.92, { plateau: p }), FRIGO()], MURS);

  it('un rectangle noir de 58 × 51 devient un module de plaque, à sa place', () => {
    const o = long(plateau(1.8, 0.62, [[0.9, 1.48, 0.05, 0.56]]));
    const p = plaqueDe(o)!;
    expect(p.modele).toBe('plaque');
    expect(Math.abs(local(p).x - (1.5 + 1.19))).toBeLessThan(0.05);
    expect(p.width).toBeCloseTo(0.6, 2);
    expect(o.filter((x) => x.category === 'storage')).toHaveLength(2);
    expect(new Set(o.map((x) => x.id)).size).toBe(o.length);
    expect(croisements(o)).toEqual([]);
  });

  it('de 78, un module de quatre-vingts', () => {
    expect(plaqueDe(long(plateau(1.8, 0.62, [[0.5, 1.28, 0.05, 0.56]])))!.modele).toBe('plaque80');
  });

  it('rien ne s’invente', () => {
    const cas: Record<string, PlateauLu> = {
      vide: plateau(1.8, 0.62, []),
      'ombre sous le meuble haut': plateau(1.8, 0.62, [[0, 1.8, 0.4, 0.62, 50]]),
      ordinateur: plateau(1.8, 0.62, [[0.9, 1.26, 0.15, 0.4]]),
      'plan noir': plateau(1.8, 0.62, [], 40),
      'plan noir, coin éclairé': plateau(1.8, 0.62, [[0, 1.5, 0, 0.62]]),
      'en L': plateau(1.8, 0.62, [[0.6, 1.3, 0.05, 0.2], [0.6, 0.85, 0.05, 0.56]]),
      gris: plateau(1.8, 0.62, [[0.9, 1.48, 0.05, 0.56, 120]]),
    };
    const evier = plateau(1.8, 0.62, [[0.9, 1.48, 0.05, 0.56]]);
    evier.creux = evier.clarte.map((c) => (c < 60 ? 100 : 0));
    cas['cuve noire'] = evier;
    const aveugle = plateau(1.8, 0.62, [[0.9, 1.48, 0.05, 0.56]]);
    aveugle.clarte = aveugle.clarte.map((c, k) => (k % 3 ? -1 : c));
    cas['mal vu'] = aveugle;
    for (const [nom, p] of Object.entries(cas)) expect([nom, plaqueDe(long(p))]).toEqual([nom, undefined]);
  });

  it('deux feux de trente : seulement sous un meuble haut', () => {
    const p = plateau(1.8, 0.62, [[0.9, 1.2, 0.05, 0.56]]);
    expect(plaqueDe(long(p))).toBeUndefined();
    const haut = meuble(7, 'storage', 2.4, -0.8, 1.8, 0.35, 1.45, 0.7);
    const o = rangerLaCuisine([meuble(6, 'storage', 2.4, -0.93, 1.8, 0.62, 0, 0.92, { plateau: p }), haut, FRIGO()], MURS);
    expect(plaqueDe(o)!.width).toBeCloseTo(0.3, 1);
  });

  it('sur un buffet de salon, jamais ; et la lecture ne reste pas au plan', () => {
    const b = meuble(6, 'storage', 2.4, -0.93, 1.8, 0.5, 0, 0.85, { plateau: plateau(1.8, 0.5, [[0.9, 1.48, 0.02, 0.48]]) });
    const o = rangerLaCuisine([b, meuble(9, 'sofa', 2, -2, 2, 0.9, 0, 0.8)], MURS);
    expect(plaqueDe(o)).toBeUndefined();
    expect(o[0]).not.toHaveProperty('plateau');
    expect(o[0].width).toBe(1.8);
  });

  it('au-dessus du lave-linge, elle s’encastre seule dans le plan', () => {
    const p = plateau(1.19, 0.62, [[0.02, 0.56, 0.05, 0.56]]);
    const o = plan([EVIER(), BAS({ plateau: p }), LINGE(), FRIGO()]);
    const q = plaqueDe(o)!;
    expect(q.height).toBeLessThan(0.1);
    expect(local(q).x).toBeCloseTo(0.29, 1);
    expect(o.some((x) => /washer/.test(x.category))).toBe(true);
  });

  it('RoomPlan l’a déjà vue : une seule', () => {
    const feux = meuble(10, 'stove', 2.7, -0.93, 0.58, 0.51, 0.87, 0.06);
    const o = rangerLaCuisine([meuble(6, 'storage', 2.4, -0.93, 1.8, 0.62, 0, 0.92, { plateau: plateau(1.8, 0.62, [[0.9, 1.48, 0.05, 0.56]]) }), feux, FRIGO()], MURS);
    expect(o.filter((x) => x.category === 'stove').map((x) => x.id)).toEqual([feux.id]);
  });
});

describe('le meuble haut posé sur le plan de travail', () => {
  const haut = (plus: Partial<ObjectData> = {}) => meuble(7, 'storage', 2.4, -0.82, 1.25, 0.41, 1.04, 1.21, plus);
  const bas = () => meuble(6, 'storage', 2.4, -0.93, 1.26, 0.6, 0, 0.97);
  const de = (o: ObjectData[]) => o.find((x) => x.id === uuid(7))!;

  it('sans lecture, il remonte à cinquante centimètres du plan, et son haut ne bouge pas', () => {
    const h = de(plan([bas(), haut(), FRIGO()]));
    expect(h.transform[13] - h.height / 2 - SOL).toBeCloseTo(1.47, 2);
    expect(dans(h).dessus).toBeCloseTo(2.25, 2);
  });

  it('sa façade lue dans la profondeur décide', () => {
    const h = de(rangerLaCuisine([bas(), haut({ facade: 0.86 }), FRIGO()], MURS));
    expect(h.transform[13] - h.height / 2 - SOL).toBeCloseTo(1.39, 2);
    expect(h).not.toHaveProperty('facade');
  });

  it('une façade qui descend vraiment jusqu’au plan reste entière', () => {
    const h = de(rangerLaCuisine([bas(), haut({ facade: 1.2 }), FRIGO()], MURS));
    expect(h.height).toBeCloseTo(1.21, 6);
  });

  it('au salon, un vaisselier en deux corps ne se coupe pas', () => {
    const o = [bas(), haut(), meuble(9, 'sofa', 2, -2, 2, 0.9, 0, 0.8)];
    expect(rangerLaCuisine(o, MURS)).toBe(o);
  });

  it('à sa bonne hauteur, il ne bouge pas', () => {
    const h = meuble(7, 'storage', 2.4, -0.8, 1.25, 0.36, 1.7, 0.53);
    expect(de(rangerLaCuisine([bas(), h, FRIGO()], MURS))).toBe(h);
  });
});
