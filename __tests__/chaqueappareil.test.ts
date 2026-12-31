/**
 * CHAQUE APPAREIL SE BRANCHE LÀ OÙ ON LE BRANCHE VRAIMENT — règle du patron,
 * électricien : « la prise du frigo doit être derrière celui-ci, c'est logique.
 * Personne ne branche sa prise de frigo en crédence ».
 *
 * Une épreuve par appareil, contre « Normes auto » en entier (pose puis contrôle).
 * La règle retenue : dans l'emprise de l'appareil ; pour l'encastré sous le plan
 * et le four, dans le meuble d'à côté, en bas, dont on ouvre la porte.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import type { WallSeg } from '../src/geometry/floorplan';
import type { Fixture } from '../src/geometry/electrical';
import { useScanStore } from '../src/store/scanStore';
import { installer } from '../tools/placement-elec/installer';
import type { PlanDuBanc } from '../tools/placement-elec/logements';

const COINS = [[0, 0], [5, 0], [5, 4], [0, 4]];
const MURS: WallSeg[] = COINS.map(([x, z], i) => {
  const [bx, bz] = COINS[(i + 1) % 4];
  return { id: `p-m${i}`, type: 'wall', a: { x, z }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'p' } as WallSeg;
});
// La porte est au sud : les murs où l'on pose les meubles restent pleins.
const PORTE = { id: 'porte', type: 'door', a: { x: 1.4, z: 4 }, b: { x: 0.6, z: 4 }, height: 2.04, yCenter: 1.02 } as WallSeg;

interface M { id: string; category: string; modele?: string; width: number; depth: number; height: number; roomId: string; transform: number[] }
/** Un meuble dos au mur nord, son milieu à `x`. */
const auNord = (category: string, x: number, height: number, plus: { w?: number; d?: number; base?: number; modele?: string } = {}): M => {
  const { w = 0.6, d = 0.6, base = 0, modele } = plus;
  return { id: `${modele ?? category}-${x}`, category, ...(modele ? { modele } : {}), width: w, depth: d, height, roomId: 'p', transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, base + height / 2, d / 2 + 0.02, 1] };
};
const piece = (name: string, kind: string, objects: M[]) =>
  ({
    walls: MURS,
    openings: [PORTE],
    rooms: [{ id: 'p', name, kind, area: 20, wallIds: MURS.map((m) => m.id), outline: COINS.map(([x, z]) => ({ x, z })) }],
    objects,
    fixtures: [],
  }) as unknown as PlanDuBanc;
const poser = (name: string, kind: string, objects: M[]) => installer(piece(name, kind, objects)).fixtures;
const siennes = (l: Fixture[], usage: string) => l.filter((f) => f.usage === usage);
const uneSeule = (l: Fixture[], usage: string) => {
  const t = siennes(l, usage);
  expect(t).toHaveLength(1);
  return t[0];
};
/** Dans la largeur de l'appareil, sur le mur de son dos. */
const derriere = (f: Fixture, o: M) => {
  expect(f.wallId).toBe('p-m0');
  expect(Math.abs(f.along - o.transform[12])).toBeLessThan(o.width / 2);
};

const EVIER = auNord('sink', 2, 0.9, { w: 0.8 });
const CAISSON = auNord('storage', 3.2, 0.9, { w: 0.6 });

describe('le froid se tire : la prise est derrière lui, en bas', () => {
  it.each([
    ['réfrigérateur', 'Cuisine', 'kitchen', auNord('refrigerator', 0.5, 1.8, { d: 0.65 }), 'FRI'],
    ['réfrigérateur américain', 'Cuisine', 'kitchen', auNord('refrigerator', 0.6, 1.8, { w: 0.92, d: 0.75 }), 'FRI'],
    ['réfrigérateur en colonne', 'Cuisine', 'kitchen', auNord('refrigerator', 0.4, 2.2, { d: 0.58 }), 'FRI'],
    ['congélateur au cellier', 'Cellier', 'storage', auNord('refrigerator', 2.5, 0.85, { modele: 'congelateur' }), 'CG'],
  ])('%s', (_nom, name, kind, o, usage) => {
    const l = poser(name, kind, name === 'Cuisine' ? [o, EVIER, CAISSON] : [o]);
    const f = uneSeule(l, usage);
    derriere(f, o);
    expect(f.height).toBeLessThan(0.4);
    // Jamais dans une plaque : elle est seule.
    expect(f.group).toBeUndefined();
  });
});

describe('l’encastré : dans le meuble d’à côté, en bas', () => {
  it('lave-vaisselle : sous l’évier', () => {
    const lv = auNord('dishwasher', 2.7, 0.85);
    const f = uneSeule(poser('Cuisine', 'kitchen', [EVIER, lv, CAISSON]), 'LV');
    expect(f.height).toBeLessThan(0.4);
    expect(f.along).toBeGreaterThan(1.6);
    expect(f.along).toBeLessThan(2.4);
  });

  it('lave-vaisselle sans meuble à côté : derrière lui, en bas', () => {
    const lv = auNord('dishwasher', 4, 0.85);
    const f = uneSeule(poser('Cuisine', 'kitchen', [EVIER, lv]), 'LV');
    derriere(f, lv);
    expect(f.height).toBeLessThan(0.4);
  });

  it('four en colonne : jamais dans son dos', () => {
    const four = auNord('oven', 3.8, 2.1);
    const f = uneSeule(poser('Cuisine', 'kitchen', [EVIER, CAISSON, four]), 'FO');
    expect(f.height).toBeLessThan(0.4);
    expect(f.along).toBeGreaterThan(2.9);
    expect(f.along).toBeLessThan(3.5);
  });

  it('lave-linge sous le plan de la cuisine : comme le lave-vaisselle', () => {
    const ll = auNord('washer', 2.7, 0.85);
    const f = uneSeule(poser('Cuisine', 'kitchen', [EVIER, ll, CAISSON]), 'LL');
    expect(f.height).toBeLessThan(0.4);
    expect(Math.abs(f.along - 2.7)).toBeGreaterThan(0.3);
  });
});

describe('les machines au sol : au-dessus d’elles, à portée de main', () => {
  it('lave-linge et sèche-linge côte à côte : chacun la sienne', () => {
    const [ll, sl] = [auNord('washer', 2, 0.85), auNord('dryer', 2.7, 0.85)];
    const l = poser('Buanderie', 'laundry', [ll, sl]);
    for (const [u, o] of [['LL', ll], ['SL', sl]] as const) {
      const f = uneSeule(l, u);
      derriere(f, o);
      expect(f.height).toBeGreaterThan(0.95);
    }
  });

  it('sèche-linge posé sur le lave-linge : à côté de la colonne, pas dans son dos', () => {
    const l = poser('Buanderie', 'laundry', [auNord('washer', 2, 0.85), auNord('dryer', 2, 0.85, { base: 0.86 })]);
    for (const u of ['LL', 'SL']) expect(Math.abs(uneSeule(l, u).along - 2)).toBeGreaterThan(0.3);
  });
});

describe('ce qui est accroché au mur', () => {
  it('hotte : dans sa cheminée, à 1,80 m au moins', () => {
    const plaque = auNord('stove', 3.2, 0.9);
    const hotte = auNord('storage', 3.2, 0.6, { d: 0.5, base: 1.6, modele: 'hotte' });
    const r = installer(piece('Cuisine', 'kitchen', [EVIER, plaque, hotte]));
    const f = uneSeule(r.fixtures, 'H');
    derriere(f, hotte);
    expect(f.height).toBeGreaterThanOrEqual(1.8);
    // Le contrôle ne se plaint pas de ce que « Normes auto » vient de poser.
    expect(r.constats.filter((c) => /au-dessus de la plaque/.test(c.message))).toEqual([]);
  });

  it('chauffe-eau mural : une sortie de câble juste dessous', () => {
    const cumulus = auNord('chauffeEau', 2.5, 1.2, { w: 0.55, d: 0.55, base: 1 });
    const f = uneSeule(poser('Buanderie', 'laundry', [cumulus]), 'CU');
    derriere(f, cumulus);
    expect(f.kind).toBe('sortieCable');
    expect(f.height).toBeLessThan(1);
  });

  it('sèche-serviettes : une sortie de câble en bas de lui', () => {
    const seche = auNord('storage', 4.2, 1.2, { w: 0.5, d: 0.1, base: 0.5, modele: 'secheServiettes' });
    const f = uneSeule(poser('Salle de bains', 'bathroom', [seche]), 'SS');
    derriere(f, seche);
    expect(f.kind).toBe('sortieCable');
  });
});

describe('l’appareil qu’on déplace emmène la prise posée par l’automatique', () => {
  const frigo = auNord('refrigerator', 0.5, 1.8, { d: 0.65 });
  const ouvrir = (fixtures: Fixture[]) =>
    useScanStore.setState({ ...piece('Cuisine', 'kitchen', [frigo]), fixtures, ceiling: [], history: [], future: [], dirty: false } as never);
  const sienne = () => siennes(useScanStore.getState().fixtures, 'FRI')[0];
  const auto = () => poser('Cuisine', 'kitchen', [frigo]).map((f) => ({ ...f }));

  it('au doigt, en traversant la pièce, jusqu’au mur d’en face ; un seul « Annuler »', () => {
    ouvrir(auto());
    const avant = { ...sienne() };
    const st = useScanStore.getState();
    for (const z of [0.6, 1.2, 2, 2.8, 3.4, 3.65]) st.setObjectCenter(frigo.id, 3, z, true);
    expect(sienne().wallId).toBe('p-m2');
    // Le mur sud part de x = 5.
    expect(Math.abs(5 - sienne().along - 3)).toBeLessThan(0.3);
    expect(sienne().id).toBe(avant.id);
    useScanStore.getState().undo();
    expect(sienne()).toEqual(avant);
    expect(useScanStore.getState().objects[0].transform[12]).toBeCloseTo(0.5, 6);
  });

  it('ce que l’électricien a posé ou déplacé reste chez lui', () => {
    const l = auto();
    const f = siennes(l, 'FRI')[0];
    const main = l.map((x) => (x === f ? { ...f, id: 'el-1' } : x));
    ouvrir(main);
    useScanStore.getState().setObjectCenter(frigo.id, 3, 0.345, true);
    expect(sienne().along).toBe(f.along);
    ouvrir(l.map((x) => (x === f ? { ...f, along: f.along + 0.35 } : x)));
    useScanStore.getState().setObjectCenter(frigo.id, 3, 0.345, true);
    expect(sienne().along).toBe(f.along + 0.35);
  });
});

describe('l’appareil qui n’est pas encore là : sa prise restera accessible', () => {
  const plaque = auNord('stove', 3.8, 0.9);
  const l = poser('Cuisine', 'kitchen', [auNord('storage', 1.3, 0.9), EVIER, CAISSON, plaque]);

  it('lave-vaisselle et lave-linge : sous l’évier, pas au dos du meuble qu’ils remplaceront', () => {
    for (const u of ['LV', 'LL']) {
      const f = uneSeule(l, u);
      expect(f.wallId).toBe('p-m0');
      expect(Math.abs(f.along - 2)).toBeLessThan(0.4);
    }
  });

  it('four sous les feux : dans le meuble d’à côté, pas derrière lui', () => {
    const f = uneSeule(l, 'FO');
    expect(f.along).toBeGreaterThan(2.9);
    expect(f.along).toBeLessThan(3.5);
  });
});
