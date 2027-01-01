/**
 * LA MESURE TAPÉE PASSE, LES VOISINS S'ÉCARTENT — tranché par les
 * superviseurs (1/01/2027). Un lit de 1,40 m entre ses deux chevets, à qui on
 * tape 1,66 m, les pousse juste ce qu'il faut. Ce qui ne se pousse pas : un
 * meuble verrouillé, un appareil fixe, et personne devant une porte, une
 * fenêtre, ni dans un troisième. Alors rien ne bouge, et l'écran dit quoi faire.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import type { ObjectData } from 'react-native-room-scan';
import { phraseDuRetenu } from '../src/geometry/cederLaPlace';
import { commeCeluiDuDessous } from '../src/geometry/empiles';
import type { WallSeg } from '../src/geometry/floorplan';
import { seGenent } from '../src/geometry/niche';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const SOL = -1.2;
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: SOL + 1.25, deuxFaces: true,
});
const MURS = [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('w', 0, 4, 0, 0)];
const meuble = (id: string, category: string, x: number, width: number, depth: number, height: number, plus: Record<string, unknown> = {}, base = 0): ObjectData =>
  ({ id, category, width, depth, height, roomId: 'r', transform: [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, x, SOL + base + height / 2, 0.07 + depth / 2, 1], ...plus }) as ObjectData;
const LIT = meuble('lit', 'bed', 2.5, 1.4, 2, 0.5);
const chevet = (id: string, x: number, plus: Record<string, unknown> = {}) => meuble(id, 'storage', x, 0.45, 0.4, 0.55, { modele: 'chevet', ...plus });
const A = chevet('a', 1.575);
const B = chevet('b', 3.425);

const CUISINE = [{ id: 'r', name: 'Cuisine', kind: 'kitchen' as const }];

const st = () => useScanStore.getState();
const poser = (objects: ObjectData[], openings: unknown[] = [], fixtures: unknown[] = []) =>
  useScanStore.setState({
    walls: MURS, openings, fixtures, objects, niveauCourant: 0, past: [], future: [],
    rooms: [{ id: 'r', name: 'Chambre', kind: 'bedroom', center: { x: 2.5, z: 2 }, wallIds: ['n', 'e', 's', 'w'] }],
  } as never);
const le = (id: string) => st().objects.find((o) => o.id === id)!;
const bord = (o: ObjectData, cote: -1 | 1) => o.transform[12] + (cote * o.width) / 2;
const x = (id: string) => le(id).transform[12];
const elargir = (w: number) => st().resizeObject('lit', w, 2);
const phrase = (w: number) => {
  const avant = st().objects;
  elargir(w);
  return phraseDuRetenu(avant[0], le('lit'), { width: w, depth: 2 }, avant, SOL, [])?.par ?? null;
};
/** Rien n'a été poussé, et le lit a pris la place qu'il y avait. */
const rienPousse = (autres: ObjectData[], w = 1.66) => {
  elargir(w);
  for (const o of autres) expect(le(o.id)).toEqual(o);
  for (const o of autres) expect([o.id, seGenent(le('lit'), o)]).toEqual([o.id, false]);
  expect(le('lit').width).toBeGreaterThanOrEqual(1.4);
  expect(le('lit').width).toBeLessThan(w - 0.1);
};
const baie = (type: string, a: number, b: number) => ({ id: 'baie', type, a: { x: a, z: 0 }, b: { x: b, z: 0 }, height: type === 'window' ? 1.1 : 2.04, yCenter: SOL + (type === 'window' ? 1.5 : 1.02), roomId: 'r' });

describe('Il y a la place', () => {
  it('le lit prend sa mesure, chaque chevet s’écarte juste de ce qu’il faut, le long du mur', () => {
    poser([LIT, A, B]);
    elargir(1.66);
    expect(le('lit').width).toBe(1.66);
    expect(x('lit')).toBeCloseTo(2.5, 6);
    expect(bord(le('a'), 1)).toBeCloseTo(bord(le('lit'), -1), 6);
    expect(bord(le('b'), -1)).toBeCloseTo(bord(le('lit'), 1), 6);
    for (const [id, o] of [['a', A], ['b', B]] as const) {
      expect({ ...le(id), transform: null }).toEqual({ ...o, transform: null });
      expect(le(id).transform[14]).toBeCloseTo(o.transform[14], 9);
    }
  });
  it('une seule « Annuler » remet tout', () => {
    poser([LIT, A, B]);
    elargir(1.66);
    st().undo();
    expect(st().objects).toEqual([LIT, A, B]);
  });
  it('un côté libre : il grandit là, le chevet ne bouge pas', () => {
    poser([LIT, A]);
    elargir(1.66);
    expect(le('lit').width).toBe(1.66);
    expect(le('a')).toEqual(A);
  });
  it('un des deux ne peut pas reculer : l’autre fait toute la place', () => {
    const verrou = { ...A, verrou: true } as ObjectData;
    poser([LIT, verrou, B]);
    elargir(1.66);
    expect(le('lit').width).toBe(1.66);
    expect(le('a')).toEqual(verrou);
    expect(bord(le('b'), -1)).toBeCloseTo(bord(le('lit'), 1), 6);
    expect(x('b') - B.transform[12]).toBeCloseTo(0.26, 1);
  });
  it('la lampe posée sur le chevet part avec lui', () => {
    const lampe = meuble('lampe', 'lampe', 3.425, 0.25, 0.25, 0.4, { modele: 'lampeChevet' }, 0.55);
    poser([LIT, A, B, lampe]);
    elargir(1.66);
    expect(x('lampe') - 3.425).toBeCloseTo(x('b') - 3.425, 9);
    expect(x('b')).toBeGreaterThan(3.5);
  });
  it('la prise du chevet reste à sa place sur son mur', () => {
    const prise = { id: 'prise-1', kind: 'prise', wallId: 'n', along: 3.425, height: 0.3, side: 1 };
    poser([LIT, A, B], [], [prise]);
    elargir(1.66);
    expect(x('b')).toBeGreaterThan(3.5);
    expect(st().fixtures).toEqual([prise]);
  });
  it('il ne dit rien : on les voit bouger', () => {
    poser([LIT, A, B]);
    expect(phrase(1.66)).toBeNull();
  });
  it('« Même largeur que le meuble bas » écarte le voisin aussi', () => {
    const bas = meuble('bas', 'storage', 2.2, 1.5, 0.6, 0.9);
    const haut = meuble('haut', 'storage', 2, 1, 0.36, 0.72, {}, 1.45);
    const voisin = meuble('voisin', 'storage', 2.8, 0.55, 0.36, 0.72, {}, 1.45);
    poser([haut, bas, voisin]);
    st().memeLargeur('haut');
    expect([bord(le('haut'), -1), bord(le('haut'), 1)].map((n) => +n.toFixed(3))).toEqual([1.45, 2.95]);
    expect(bord(le('voisin'), -1)).toBeCloseTo(2.95, 6);
    st().undo();
    expect(st().objects).toEqual([haut, bas, voisin]);
    // Sans la place pour lui, le bouton promettrait ce qu'il ne fait pas.
    expect(commeCeluiDuDessous(haut, [haut, bas, { ...voisin, verrou: true } as ObjectData], { walls: MURS, openings: [], rooms: [] })).toBeNull();
  });
});

describe('Ce qui ne se pousse pas : rien ne bouge', () => {
  it('deux chevets verrouillés', () => {
    const v = [A, B].map((o) => ({ ...o, verrou: true }) as ObjectData);
    poser([LIT, ...v]);
    rienPousse(v);
    poser([LIT, ...v]);
    expect(phrase(1.66)).toMatch(/^1,4[0-2] m au plus : libérez une table de chevet\.$/);
  });
  it('un appareil fixe', () => {
    for (const [category, modele] of [['refrigerator', undefined], ['washerDryer', undefined], ['sink', 'lavabo'], ['radiateur', 'radiateur'], ['bathtub', 'baignoire']]) {
      const f = [1.5, 3.5].map((c, i) => meuble(`f${i}`, category!, c, 0.6, 0.6, 0.9, modele ? { modele } : {}));
      poser([LIT, ...f]);
      rienPousse(f);
    }
  });
  it('jamais en chaîne, ni dans un troisième meuble', () => {
    const tiers = [meuble('t0', 'storage', 1.05, 0.58, 0.5, 1.9), meuble('t1', 'storage', 3.95, 0.58, 0.5, 1.9)];
    poser([LIT, A, B, ...tiers]);
    rienPousse([A, B, ...tiers]);
    poser([LIT, A, B, ...tiers]);
    expect(phrase(1.66)).toMatch(/^1,4\d m au plus : faites glisser une table de chevet\.$/);
  });
  it('ni dans le mur', () => {
    const [lit, a, b] = [LIT, A, B].map((o) => ({ ...o, transform: [...o.transform] }));
    a.width = 1.05;
    a.transform[12] = 1.275;
    b.width = 1.05;
    b.transform[12] = 3.725;
    poser([lit, a, b] as ObjectData[]);
    elargir(3.2);
    expect([le('a'), le('b')]).toEqual([a, b]);
  });
  it.each(['window', 'door', 'opening'])('ni devant une baie (%s)', (type) => {
    poser([LIT, A, B], [baie(type, 3.68, 4.5), { ...baie('window', 0.3, 1.32), id: 'baie2' }]);
    rienPousse([A, B]);
  });
  it('d’un seul côté une fenêtre : tout part de l’autre', () => {
    poser([LIT, A, B], [baie('window', 3.68, 4.5)]);
    elargir(1.66);
    expect(le('lit').width).toBe(1.66);
    expect(le('b').transform[12]).toBeLessThan(B.transform[12] + 0.031);
    expect(x('a')).toBeLessThan(A.transform[12] - 0.2);
  });
  it('ce qui est devant lui, et pas le long du même mur : la table basse reste', () => {
    const basse = { ...meuble('basse', 'table', 2.5, 1, 0.6, 0.4), transform: [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 2.5, SOL + 0.2, 2.5, 1] } as ObjectData;
    const fond = { ...meuble('fond', 'storage', 2.5, 1, 1, 0.5), transform: [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 2.5, SOL + 0.25, 3.35, 1] } as ObjectData;
    poser([LIT, basse, fond]);
    st().resizeObject('lit', 1.4, 2.8);
    expect([le('basse'), le('fond')]).toEqual([basse, fond]);
    expect(le('lit').depth).toBeLessThan(2.3);
  });
  it('au doigt, le bord s’arrête contre le voisin, qui ne bouge pas', () => {
    poser([LIT, A, B]);
    st().resizeObjectSide('lit', 'largeur+', 0.3);
    expect(le('b')).toEqual(B);
    expect(le('lit').width).toBeLessThan(1.42);
  });
});

it('au hasard : rien ne se traverse de plus, et seuls les voisins touchés ont bougé', () => {
  let graine = 7;
  const de = (a: number, b: number) => {
    graine = (graine * 16807) % 2147483647;
    return a + ((b - a) * graine) / 2147483647;
  };
  const genres: [string, string | undefined][] = [['storage', 'chevet'], ['storage', undefined], ['chair', undefined], ['table', undefined], ['plante', 'plante'], ['refrigerator', undefined]];
  let pousses = 0;
  for (let i = 0; i < 300; i++) {
    const autres = Array.from({ length: 6 }, (_, k) => {
      const [category, modele] = genres[Math.floor(de(0, genres.length))];
      return meuble(`o${k}`, category, de(0.4, 4.6), de(0.3, 0.8), de(0.3, 0.6), de(0.4, 1.9), { ...(modele ? { modele } : {}), ...(de(0, 1) < 0.1 ? { verrou: true } : {}) });
    });
    const avant = [LIT, ...autres];
    poser(avant, [baie('window', 3.9, 4.7)]);
    elargir(de(1.45, 2.2));
    const apres = st().objects;
    const pris = (os: ObjectData[], a: number, b: number) => seGenent(os[a], os[b]);
    for (let a = 0; a < avant.length; a++) {
      for (let b = a + 1; b < avant.length; b++) {
        const range = [avant[a], avant[b]].some((o) => o.category === 'chair') && [avant[a], avant[b]].some((o) => o.category === 'table');
        if (!range && !pris(avant, a, b)) expect([i, a, b, pris(apres, a, b)]).toEqual([i, a, b, false]);
      }
      if (a === 0 || apres[a] === avant[a]) continue;
      pousses++;
      expect(avant[a]).not.toMatchObject({ verrou: true });
      expect(avant[a].category).not.toBe('refrigerator');
      expect(apres[a].transform[14]).toBeCloseTo(avant[a].transform[14], 9);
      // Poussé, il finit contre le lit : juste ce qu'il fallait.
      const jour = Math.abs(apres[a].transform[12] - apres[0].transform[12]) - (apres[a].width + apres[0].width) / 2;
      expect(Math.abs(jour)).toBeLessThan(1e-6);
    }
  }
  expect(pousses).toBeGreaterThan(40);
});

describe('La phrase dit la mesure et quoi faire', () => {
  const dit = (o: ObjectData, voisin: ObjectData, voulu: object, obtenu: object) =>
    phraseDuRetenu(o, { ...o, ...obtenu } as ObjectData, voulu, [o, voisin], SOL, CUISINE)?.par;
  const voisin = (category: string, plus: Record<string, unknown> = {}) => meuble('v', category, 3.5, 0.6, 0.6, 1.9, plus);
  it.each([
    ['storage', { modele: 'armoire' }, 'faites glisser l’armoire 2 portes.'],
    ['chair', { modele: 'fauteuil' }, 'faites glisser le fauteuil.'],
    ['storage', { nom: 'Buffet de mamie' }, 'faites glisser « Buffet de mamie ».'],
    ['storage', { modele: 'armoire', verrou: true }, 'libérez l’armoire 2 portes.'],
    ['bathtub', {}, 'la baignoire est juste à côté.'],
    ['toilet', {}, 'le WC est juste à côté.'],
  ] as [string, Record<string, unknown>, string][])('%s %j', (category, plus, fin) => {
    const label = plus.modele === 'armoire' ? { ...plus, modele: 'armoire2p' } : plus;
    expect(dit(LIT, voisin(category, label), { width: 1.9, depth: 2 }, { width: 1.5 })).toBe(`1,50 m au plus : ${fin}`);
  });
  it('en hauteur : on remonte celui du dessus, on est posé sur celui du dessous', () => {
    const bas = meuble('bas', 'storage', 2, 1.2, 0.6, 0.9);
    const haut = meuble('haut', 'storage', 2, 1, 0.36, 0.72, {}, 1.45);
    poser([bas, haut]);
    st().setObjectHeight('bas', 1.6);
    expect(phraseDuRetenu(bas, le('bas'), { height: 1.6 }, [bas, haut], SOL, CUISINE)?.par).toBe('1,45 m au plus : remontez le meuble haut.');
    poser([bas, haut]);
    st().setObjectHeight('haut', undefined, 0.5);
    expect(phraseDuRetenu(haut, le('haut'), { base: 0.5 }, [bas, haut], SOL, CUISINE)?.par).toBe('0,90 m au moins : le meuble bas est juste dessous.');
    const four = meuble('four', 'oven', 2, 0.5, 0.4, 0.3, {}, 0.9);
    poser([bas, four, haut]);
    st().setObjectHeight('four', undefined, 1.4);
    expect(phraseDuRetenu(four, le('four'), { base: 1.4 }, [bas, four, haut], SOL, CUISINE)?.par).toBe('1,15 m au plus : remontez le meuble haut.');
  });
});
