/**
 * LA POSE D'UN APPUI — tour 3, électricien (E2, E3, E5, E6).
 *
 * La 20 A du lave-vaisselle se posait à 1,10 m, sur les prises de la crédence
 * ou dans la fenêtre ; un micro-ondes prenait le circuit du four ; « Poser
 * PC 110 » renvoyait « Aucune place libre » à cause des prises de plinthe ;
 * la RJ45 du logement partait dans l'entrée.
 */
import { corrigerConstat } from '../src/geometry/auto';
import { circuitsDesAppareils } from '../src/geometry/fichePiece';
import type { WallSeg } from '../src/geometry/floorplan';
import type { Fixture } from '../src/geometry/electrical';
import { constatsDePose } from '../src/geometry/nfc15100';

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25,
});
const MURS = [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0)];
const meuble = (category: string, x: number, z: number, h = 0.85, base = 0, w = 0.6) => ({
  id: `${category}${x}`, category, width: w, depth: 0.6, height: h, roomId: 'r1',
  transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, base + h / 2, z, 1],
});
const baie = (de: number, a: number, h: number, yCenter: number): WallSeg => ({
  id: 'baie', type: 'window', a: { x: de, z: 0 }, b: { x: a, z: 0 }, height: h, yCenter,
});
const CUISINE = {
  id: 'r1', name: 'Cuisine', kind: 'kitchen' as const, area: 12,
  wallIds: ['n', 'e', 's', 'o'], interieur: { x: 2, z: 1.5 },
};
let k = 0;
const id = (p: string) => `${p}-${++k}`;
const prise = (along: number, height: number, plus: Partial<Fixture> = {}): Fixture => ({
  id: id('p'), kind: 'prise', wallId: 'n', along, height, side: 1, ...plus,
});
type Ctx = Parameters<typeof corrigerConstat>[2];
const poser20 = (plus: Partial<Ctx>) =>
  corrigerConstat({ type: 'poser', kind: 'prise20', label: '' }, 'r1', {
    rooms: [CUISINE], walls: MURS, openings: [], objects: [], fixtures: [], id, ...plus,
  })!.fixtures[0];

describe('la 20 A se pose là où l’appareil se branche (E2)', () => {
  it('lave-vaisselle et four sous plan : en plinthe, à la hauteur des autres prises', () => {
    expect(poser20({ objects: [meuble('dishwasher', 1, 0.3)] })).toMatchObject({ usage: 'LV', wallId: 'n', height: 0.25 });
    expect(poser20({ objects: [meuble('oven', 1, 0.3, 0.9)] })).toMatchObject({ usage: 'FO', height: 0.25 });
  });

  // Le four en colonne : jamais dans son dos, où la prise le pousserait (règle du patron, 31/12/2026).
  it('lave-linge et sèche-linge au-dessus, à 1,10 m ; four en colonne en bas, sous le four', () => {
    expect(poser20({ objects: [meuble('washer', 1, 0.3)] })).toMatchObject({ usage: 'LL', height: 1.1 });
    expect(poser20({ objects: [meuble('dryer', 1, 0.3)] })).toMatchObject({ usage: 'SL', height: 1.1 });
    expect(poser20({ objects: [meuble('oven', 1, 0.3, 2.1)] })).toMatchObject({ usage: 'FO', height: 0.25 });
  });

  it('jamais dans une baie : sous la fenêtre, oui ; dans son vide, non', () => {
    const fenetre = baie(0.95, 1.6, 1.2, 1.5);
    expect(poser20({ objects: [meuble('dishwasher', 1, 0.3)], openings: [fenetre] }).along).toBeCloseTo(1, 6);
    const ll = poser20({ objects: [meuble('washer', 1, 0.3)], openings: [fenetre] });
    expect(ll.usage).toBe('LL');
    expect(constatsDePose(MURS, [fenetre], [], [ll])).toEqual([]);
  });

  it('jamais sur une prise déjà là : elle se décale derrière l’appareil', () => {
    const ici = prise(1, 0.25);
    const f = poser20({ objects: [meuble('dishwasher', 1, 0.3)], fixtures: [ici] });
    expect(f).toMatchObject({ usage: 'LV', wallId: 'n' });
    expect(Math.abs(f.along - 1)).toBeGreaterThanOrEqual(0.15);
    expect(Math.abs(f.along - 1)).toBeLessThanOrEqual(0.3);
    // Une prise de la crédence, ou celle de l'autre face, ne gêne pas.
    const libres = [prise(1, 1.1), prise(1, 0.25, { side: -1 })];
    expect(poser20({ objects: [meuble('dishwasher', 1, 0.3)], fixtures: libres }).along).toBeCloseTo(1, 6);
  });

  it('la fiche de la pièce les pose aux mêmes hauteurs que « Poser »', () => {
    for (const o of [meuble('dishwasher', 1, 0.3), meuble('oven', 1, 0.3, 0.9), meuble('washer', 1, 0.3), meuble('dryer', 1, 0.3), meuble('oven', 1, 0.3, 2.1)]) {
      expect(circuitsDesAppareils([o] as never, MURS, [], MURS)[0].pose!.height).toBe(poser20({ objects: [o] }).height);
    }
  });

  it('aucune place derrière lui : l’appareil suivant a la sienne', () => {
    // Une porte-fenêtre prend tout l'arrière du premier.
    const f = poser20({
      objects: [meuble('dishwasher', 1, 0.3), meuble('washer', 3, 0.3)],
      openings: [baie(0.4, 1.6, 2.2, 1.1)],
    });
    expect(f.usage).toBe('LL');
  });

  it('deux machines côte à côte : la 20 A décalée de l’une ne passe pas pour celle de l’autre', () => {
    const objects = [meuble('dishwasher', 1, 0.3), meuble('washer', 1.6, 0.3)];
    const lv = poser20({ objects, fixtures: [prise(1, 0.25)] });
    expect(lv.usage).toBe('LV');
    expect(poser20({ objects, fixtures: [prise(1, 0.25), lv] }).usage).toBe('LL');
  });
});

describe('un micro-ondes n’est pas un four (E3)', () => {
  const MICRO = meuble('oven', 1, 0.3, 0.3, 1, 0.5);

  it('il ne prend pas la 20 A : elle va au lave-linge', () => {
    expect(poser20({ objects: [MICRO, meuble('washer', 3, 0.3)] })).toMatchObject({ usage: 'LL' });
    // Seul, il n'en appelle aucune : la 20 A se pose ailleurs, sans son sigle.
    expect(poser20({ objects: [MICRO] }).usage).toBeUndefined();
  });

  it('la fiche de la pièce ne lui propose pas de circuit, elle en propose un au four', () => {
    expect(circuitsDesAppareils([MICRO] as never, MURS, [], MURS)).toEqual([]);
    expect(circuitsDesAppareils([meuble('oven', 1, 0.3, 0.6, 0.2)] as never, MURS, [], MURS)).toHaveLength(1);
  });
});

describe('« Poser PC 110 » trouve la place au-dessus du plan (E5)', () => {
  const PLAN = meuble('storage', 0.7, 0.3, 0.9, 0, 1.2);
  const pc110 = (fixtures: Fixture[]) =>
    corrigerConstat({ type: 'poser', kind: 'prise', height: 1.1, label: 'Poser PC 110' }, 'r1', {
      rooms: [{ ...CUISINE, wallIds: ['n'] }], walls: MURS, openings: [], objects: [PLAN], fixtures, id,
    });

  it('les prises de plinthe et celles de l’autre face ne la prennent pas', () => {
    const basses = [0.3, 0.6, 0.9, 1.15].map((a) => prise(a, 0.25));
    const dos = [0.3, 0.6, 0.9, 1.15].map((a) => prise(a, 1.1, { side: -1 }));
    expect(pc110(basses)?.fixtures[0]).toMatchObject({ wallId: 'n', height: 1.1, side: 1 });
    expect(pc110(dos)?.fixtures[0]).toMatchObject({ wallId: 'n', height: 1.1, side: 1 });
  });

  it('celles de la crédence, si', () => {
    expect(pc110([0.3, 0.6, 0.9, 1.15].map((a) => prise(a, 1.1)))).toBeNull();
  });

  it('ailleurs qu’au plan de travail, on ne perce toujours pas dos à dos', () => {
    const tout = [0.4, 0.9, 1.4, 1.9, 2.4, 2.9, 3.4, 3.7].map((a) => prise(a, 0.25, { side: -1 }));
    const r = corrigerConstat({ type: 'poser', kind: 'prise', label: '' }, 'r1', {
      rooms: [{ ...CUISINE, wallIds: ['n'] }], walls: MURS, openings: [], objects: [], fixtures: tout, id,
    });
    expect(r).toBeNull();
  });
});

describe('la RJ45 du logement va où l’on s’en sert (E6)', () => {
  const pieces = (noms: string[]) => noms.map((name, i) => ({
    id: name, name, kind: null, area: 12, wallIds: [MURS[i].id], interieur: { x: 2, z: 1.5 },
  }));
  const ou = (noms: string[], kind: 'rj45' | 'tableau') => {
    const rooms = pieces(noms);
    const f = corrigerConstat({ type: 'poser', kind, label: '' }, undefined, {
      rooms, walls: MURS, openings: [], objects: [], fixtures: [], id,
    })!.fixtures[0];
    return rooms.find((r) => r.wallIds.includes(f.wallId))!.name;
  };

  it('au séjour, sinon en chambre ou au bureau, sinon ailleurs', () => {
    expect(ou(['Entrée', 'Cuisine', 'Chambre', 'Séjour'], 'rj45')).toBe('Séjour');
    expect(ou(['Entrée', 'Cuisine', 'Bureau'], 'rj45')).toBe('Bureau');
    expect(ou(['Entrée', 'Cuisine'], 'rj45')).toBe('Entrée');
  });

  it('le tableau, lui, reste en dégagement d’abord', () => {
    expect(ou(['Séjour', 'Entrée'], 'tableau')).toBe('Entrée');
  });
});
