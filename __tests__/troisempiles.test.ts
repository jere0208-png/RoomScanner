/**
 * TROIS MEUBLES EMPILÉS — meuble bas, four posé dessus, meuble haut, entre un
 * lave-linge et un frigo. Ni une mesure tapée ni un bord tiré n'en fait
 * traverser un autre, et chacun a son nom.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import type { ObjectData } from 'react-native-room-scan';
import { basDuMeuble, commeCeluiDuDessous, faceDeLaPile, nomDansLaPile, nomsDeLaPile } from '../src/geometry/empiles';
import { solDesMurs, type WallSeg } from '../src/geometry/floorplan';
import { seGenent } from '../src/geometry/niche';
import { meubleEtire, useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const SOL = -1.2;
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: SOL + 1.25, deuxFaces: true,
});
const MURS = [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('w', 0, 4, 0, 0)];
const LIEU = { walls: MURS, openings: [], rooms: [] };
const CUISINE = [{ id: 'r', name: 'Cuisine', kind: 'kitchen' as const }];
const meuble = (id: string, category: string, x: number, width: number, depth: number, height: number, base = 0): ObjectData =>
  ({ id, category, width, depth, height, roomId: 'r', transform: [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, x, SOL + base + height / 2, 0.07 + depth / 2, 1] }) as ObjectData;
const BAS = meuble('bas', 'storage', 2, 1.2, 0.6, 0.9);
const FOUR = meuble('four', 'oven', 2, 0.5, 0.4, 0.3, 0.9);
const HAUT = meuble('haut', 'storage', 2, 1, 0.36, 0.72, 1.45);
const LINGE = meuble('linge', 'washerDryer', 1.05, 0.6, 0.6, 0.85);
const FRIGO = meuble('frigo', 'refrigerator', 2.95, 0.6, 0.6, 1.9);
const TOUS = [BAS, FOUR, HAUT, LINGE, FRIGO];

const st = () => useScanStore.getState();
const poser = (objects = TOUS) =>
  useScanStore.setState({
    walls: MURS, openings: [], fixtures: [], objects, niveauCourant: 0,
    rooms: [{ id: 'r', name: 'Cuisine', kind: 'kitchen', center: { x: 2.5, z: 2 } }] as never,
  });
const le = (id: string) => st().objects.find((o) => o.id === id)!;
/** Le geste fait, aucun des autres n'a bougé, et rien ne se traverse de plus qu'avant. */
const sansTraverser = (id: string, geste: () => void): ObjectData => {
  const avant = st().objects;
  geste();
  for (const x of avant) {
    if (x.id === id) continue;
    expect(le(x.id)).toEqual(x);
    if (!seGenent(avant.find((o) => o.id === id)!, x)) expect([id, x.id, seGenent(le(id), x)]).toEqual([id, x.id, false]);
  }
  return le(id);
};
const bord = (o: ObjectData, cote: -1 | 1) => o.transform[12] + (cote * o.width) / 2;
const pose = (o: ObjectData) => basDuMeuble(o, SOL);

beforeEach(() => poser());

it('au départ, rien ne se traverse', () => {
  expect(solDesMurs(MURS)).toBeCloseTo(SOL, 6);
  for (const a of TOUS) for (const b of TOUS) if (a !== b) expect(seGenent(a, b)).toBe(false);
});

describe('Sa hauteur', () => {
  const hauteur = (id: string, h?: number, base?: number) => sansTraverser(id, () => st().setObjectHeight(id, h, base));
  it('le meuble bas s’arrête sous le four', () => expect(hauteur('bas', 1.3).height).toBeCloseTo(0.9, 2));
  it('le four s’arrête sous le meuble haut, et reste posé', () => {
    const m = hauteur('four', 0.9);
    expect(m.height).toBeCloseTo(0.55, 2);
    expect(pose(m)).toBeCloseTo(0.9, 2);
  });
  it('le four descendu se pose sur le meuble bas ; monté, il s’arrête sous le haut, sans rapetisser', () => {
    expect(pose(hauteur('four', undefined, 0.2))).toBeCloseTo(0.9, 2);
    const m = hauteur('four', undefined, 1.4);
    expect([pose(m), m.height].map((n) => +n.toFixed(2))).toEqual([1.15, 0.3]);
  });
  it('le meuble haut descendu se pose sur le four, pas dedans', () => expect(pose(hauteur('haut', undefined, 0.5))).toBeCloseTo(1.2, 2));
  it('avec de la place, c’est la mesure tapée', () => {
    expect(hauteur('four', 0.45).height).toBeCloseTo(0.45, 6);
    expect(pose(hauteur('haut', undefined, 1.6))).toBeCloseTo(1.6, 6);
  });
  it('celui d’un autre étage n’arrête rien', () => {
    poser([BAS, { ...FOUR, roomId: 'etage' }]);
    useScanStore.setState({ rooms: [...st().rooms, { id: 'etage', name: 'Chambre', kind: 'bedroom', center: { x: 2, z: 2 }, niveau: 1 }] as never });
    st().setObjectHeight('bas', 1.3);
    expect(le('bas').height).toBeCloseTo(1.3, 6);
  });
});

describe('Sa largeur', () => {
  const large = (id: string, w: number) => sansTraverser(id, () => st().resizeObject(id, w, le(id).depth));
  it('pris entre le lave-linge et le frigo, le meuble bas prend toute la place, pas plus', () => {
    const m = large('bas', 2);
    expect(m.width).toBeGreaterThan(1.28);
    expect(m.width).toBeLessThan(1.33);
  });
  it('un seul voisin : la mesure tapée, et il grandit de l’autre côté', () => {
    poser([BAS, FOUR, HAUT, LINGE]);
    const m = large('bas', 1.6);
    expect(m.width).toBeCloseTo(1.6, 6);
    expect(bord(m, -1)).toBeGreaterThanOrEqual(bord(LINGE, 1) - 0.011);
  });
  it('le meuble haut passe au-dessus du lave-linge : seul le frigo l’arrête', () => {
    const m = large('haut', 1.6);
    expect(m.width).toBeCloseTo(1.6, 6);
    expect(bord(m, 1)).toBeLessThanOrEqual(bord(FRIGO, -1) + 0.011);
  });
  it('rétréci, il garde son milieu', () => expect(large('bas', 0.8).transform[12]).toBeCloseTo(2, 6));
  it('ce que le scan a déjà mis l’un dans l’autre se règle quand même', () => {
    const mord = meuble('mord', 'washerDryer', 1.5, 0.6, 0.6, 0.85);
    poser([BAS, mord]);
    expect(seGenent(BAS, mord)).toBe(true);
    st().resizeObject('bas', 1.3, 0.6);
    expect(le('bas').width).toBeCloseTo(1.3, 6);
  });
  it('les chaises n’arrêtent pas leur table', () => {
    const table = meuble('table', 'table', 2.5, 1.2, 0.8, 0.75);
    const chaise = { ...meuble('chaise', 'chair', 3.35, 0.45, 0.45, 0.9) };
    chaise.transform = [...chaise.transform];
    table.transform = [...table.transform];
    table.transform[14] = chaise.transform[14] = 2;
    poser([table, chaise]);
    st().resizeObject('table', 1.6, 0.8);
    expect(le('table').width).toBeCloseTo(1.6, 6);
  });
});

describe('Un bord tiré au doigt', () => {
  const tirer = (id: string, cote: 'largeur+' | 'largeur-' | 'profondeur+' | 'profondeur-', d: number) => {
    const o = le(id);
    return sansTraverser(id, () => st().resizeObjectSide(id, cote, d, { width: o.width, depth: o.depth, cx: o.transform[12], cz: o.transform[14] }));
  };
  // Son dos est au mur : sa largeur+ va vers les x qui baissent, côté lave-linge.
  it('s’arrête contre le voisin, l’autre bord ne bouge pas', () => {
    const m = tirer('bas', 'largeur+', 0.5);
    expect(bord(m, -1)).toBeCloseTo(bord(LINGE, 1), 1);
    expect(bord(m, 1)).toBeCloseTo(bord(BAS, 1), 6);
    expect(m.width).toBeGreaterThan(1.24);
  });
  it('le meuble haut passe au-dessus du lave-linge', () => expect(tirer('haut', 'largeur+', 0.5).width).toBeCloseTo(1.5, 2));
  it('le doigt voit la même chose que le lâcher, et sent le contact', () => {
    const r = meubleEtire(st(), BAS, 'largeur+', 0.5, { width: 1.2, depth: 0.6, cx: 2, cz: BAS.transform[14] });
    expect(r.objet.width).toBeCloseTo(tirer('bas', 'largeur+', 0.5).width, 6);
    expect(r.accroche).toBe(true);
  });
  it('rétréci, rien ne l’arrête', () => expect(tirer('bas', 'largeur+', -0.3).width).toBeCloseTo(0.9, 2));
});

describe('Son nom', () => {
  it('chacun des trois a le sien', () => {
    const noms = nomsDeLaPile([BAS, FOUR, HAUT], TOUS, SOL, CUISINE);
    expect([noms.get('bas'), noms.get('haut')]).toEqual(['Meuble bas', 'Meuble haut']);
    expect(new Set(noms.values()).size).toBe(3);
  });
  it('seul sur son mur, le meuble haut garde son nom, comme un nom donné ou du catalogue', () => {
    expect(nomDansLaPile(HAUT, [HAUT, LINGE], SOL, CUISINE)).toBe('Meuble haut');
    expect(nomDansLaPile({ ...HAUT, nom: 'Vaisselier' } as ObjectData, TOUS, SOL, CUISINE)).toBe('Vaisselier');
    expect(nomDansLaPile({ ...BAS, modele: 'meubleTv' } as ObjectData, TOUS, SOL, CUISINE)).not.toBe('Meuble bas');
  });
  it('deux pareils l’un au-dessus de l’autre : « du dessus », « du dessous »', () => {
    const autre = { ...HAUT, id: 'plus-haut', transform: [...HAUT.transform] };
    autre.transform[13] += 0.72;
    const noms = nomsDeLaPile([HAUT, autre], [HAUT, autre], SOL, CUISINE);
    expect([noms.get('plus-haut'), noms.get('haut')]).toEqual(['Meuble haut du dessus', 'Meuble haut du dessous']);
  });
  it('deux pareils côte à côte : la gauche et la droite du PLAN, même tourné', () => {
    const [a, b] = [meuble('a', 'table', 1.8, 1, 0.6, 0.75), meuble('b', 'table', 2.3, 1, 0.6, 0.75)];
    const noms = (tour: number) => [...nomsDeLaPile([b, a], [a, b], SOL, CUISINE, tour)].sort().map(([, n]) => n.replace(/^\S+ /, ''));
    expect(noms(0)).toEqual(['à gauche', 'à droite']);
    expect(noms(Math.PI)).toEqual(['à droite', 'à gauche']);
    expect(faceDeLaPile([a, b], SOL).find((x) => x.id === 'a')!.u0).toBeLessThan(faceDeLaPile([a, b], SOL).find((x) => x.id === 'b')!.u0);
  });
  it('deux vraiment pareils, au même endroit : un numéro', () => {
    const noms = nomsDeLaPile([BAS, { ...BAS, id: 'copie' }], [BAS, { ...BAS, id: 'copie' }], SOL, CUISINE);
    expect([...noms.values()].sort()).toEqual(['Meuble bas 1', 'Meuble bas 2']);
  });
});

describe('« Même largeur que le meuble bas »', () => {
  const bas = meuble('bas', 'storage', 2.2, 1.5, 0.6, 0.9);
  it('ses deux bords sur ceux du bas, son dos où il est, et un seul « Annuler »', () => {
    const objets = [bas, HAUT];
    poser(objets);
    const r = commeCeluiDuDessous(HAUT, objets, LIEU)!;
    expect([r.autre.id, r.enBas]).toEqual(['bas', true]);
    st().memeLargeur('haut');
    const m = le('haut');
    expect([bord(m, -1), bord(m, 1)].map((n) => +n.toFixed(3))).toEqual([bord(bas, -1), bord(bas, 1)].map((n) => +n.toFixed(3)));
    expect(m.transform[14]).toBeCloseTo(HAUT.transform[14], 6);
    expect(m.depth).toBe(0.36);
    expect(commeCeluiDuDessous(m, [bas, m], LIEU)).toBeNull();
    st().undo();
    expect(le('haut').width).toBe(1);
    expect(le('haut').transform[12]).toBe(2);
  });
  it('pas pour un four, ni pour un meuble seul, ni quand un voisin ne peut pas céder', () => {
    expect(commeCeluiDuDessous(FOUR, TOUS, LIEU)).toBeNull();
    expect(commeCeluiDuDessous(HAUT, [HAUT, LINGE], LIEU)).toBeNull();
    const voisin = { ...meuble('voisin', 'storage', 2.8, 0.55, 0.36, 0.72, 1.45), verrou: true } as ObjectData;
    expect(commeCeluiDuDessous(HAUT, [bas, HAUT, voisin], LIEU)).toBeNull();
  });
  it('verrouillé, il ne bouge pas', () => {
    poser([bas, { ...HAUT, verrou: true } as ObjectData]);
    st().memeLargeur('haut');
    expect(le('haut').width).toBe(1);
  });
});
