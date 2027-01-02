/**
 * PLUS RIEN NE RESTE EN L'AIR — demande du patron : le micro-ondes, la télé sur pied et
 * la barre de son descendent quand leur meuble s'en va ou qu'on les glisse à côté ; ce qui
 * est vraiment accroché au mur y reste. La télé qu'a vue le scan restait suspendue.
 *
 * LA RÈGLE, lue sans `posesSurMeubles` : ce qui n'est pas au mur touche le sol, ou le
 * dessus d'un autre. Et un seul « Annuler » rend tout.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));
import type { ObjectData } from 'react-native-room-scan';
import { catalogItem } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { finirLeGeste } from '../src/store/geste';
import { DECROCHE, posableAuDoigt, useScanStore } from '../src/store/scanStore';

const SOL = -0.4;
const C = 12;
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: SOL + 1.25, roomId: 'r1', deuxFaces: true });
const MURS = [mur('n', 0, 0, C, 0), mur('e', C, 0, C, C), mur('s', C, C, 0, C), mur('w', 0, C, 0, 0)];
/** `bas` : à cette hauteur du sol ; sinon celle du catalogue. Le dos est en +z. */
function meuble(id: string, modele: string, x: number, z: number, bas?: number, plus: object = {}): ObjectData {
  const m = catalogItem(modele)!;
  return {
    id, category: m.category, modele, roomId: 'r1', width: m.w, depth: m.d, height: m.h, baseWidth: m.w, baseDepth: m.d,
    transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, SOL + (bas ?? m.base ?? 0) + m.h / 2, z, 1], ...plus,
  } as ObjectData;
}
const st = () => useScanStore.getState();
const la = (id: string) => st().objects.find((o) => o.id === id);
const dessous = (o: ObjectData) => o.transform[13] - o.height / 2 - SOL;
const tient = (o: ObjectData | undefined) =>
  !o || dessous(o) < 0.03 || st().objects.some((p) => p.id !== o.id && Math.abs(dessous(p) + p.height - dessous(o)) < 0.03 &&
    Math.hypot(p.transform[12] - o.transform[12], p.transform[14] - o.transform[14]) < Math.hypot(p.width, p.depth) / 2);
const installer = (objects: ObjectData[]) => {
  st().reset();
  useScanStore.setState({ walls: MURS, openings: [], objects, rooms: [{ id: 'r1', name: 'Séjour', floor: null, wallIds: ['n', 'e', 's', 'w'] }] as never });
};
let heure = 1e12;
beforeEach(() => { jest.spyOn(Date, 'now').mockImplementation(() => heure); heure += 5000; });
const glisser = (id: string, x: number, z: number) => {
  st().setObjectCenter(id, x, z, true);
  st().rangerMeuble(id, x, z);
  finirLeGeste();
};
const change = (cle: string) => () => st().remplacerMeuble('p', catalogItem(cle)!);

const GESTES: Record<string, () => void> = {
  'meuble retiré': () => st().removeObject('p'),
  'meubles retirés ensemble': () => st().retirerLesMeubles(['p']),
  'remplacé par une chaise': change('chaise'), 'par un lit': change('lit140'), 'par une armoire': change('armoire'), 'par un chevet': change('chevet'),
  'meuble rétréci': () => st().resizeObject('p', 0.3, 0.2),
  'meuble baissé': () => st().setObjectHeight('p', 0.3),
  'meuble rehaussé': () => st().setObjectHeight('p', 1.3),
  'une idée de meubles l’ôte': () => st().poserMeubles({ retirer: ['p'], ajouter: [] } as never),
  'glissé à côté': () => glisser('o', 9, 9),
  'poussé aux flèches': () => st().setObjectCenter('o', 5, 9),
  'glissé par « Choisir plusieurs »': () => { st().deplacerMeubles(['o'], 4, 4, { ranger: true }); },
  'copié': () => { st().dupliquerMeuble('o'); },
};
const TELE_DU_SCAN = { modele: undefined };
const OBJETS: [string, string, object][] = [
  ['micro-ondes', 'microOndes', {}], ['télé sur pied', 'tvPied', {}], ['barre de son', 'barreDeSon', {}], ['vase', 'vaseFleurs', {}],
  ['télé du scan', 'tvPied', TELE_DU_SCAN], ['micro-ondes du scan', 'microOndes', { modele: undefined, category: 'oven', height: 0.3 }],
];

describe.each(OBJETS)('%s', (_nom, quoi, plus) => {
  it.each(Object.keys(GESTES))('%s : rien en l’air, un seul « Annuler », « Rétablir » pareil', (nom) => {
    for (const chez of ['meubleTv', 'meubleBas80', 'buffet', 'commode', 'tableRepas']) {
      installer([meuble('p', chez, 4, 4), meuble('o', quoi, 4, 4, catalogItem(chez)!.h, plus)]);
      const avant = JSON.stringify(st().objects);
      GESTES[nom]();
      const enLAir = st().objects.filter((o) => !tient(o)).map((o) => [chez, o.id, dessous(o)]);
      expect(enLAir).toEqual([]);
      // Rouvert : ce qu'on a enregistré est bien ce qu'on voyait.
      const apres = JSON.stringify(st().objects);
      st().undo();
      expect(JSON.stringify(st().objects)).toBe(avant);
      st().redo();
      expect(JSON.stringify(st().objects)).toBe(apres);
    }
  });
});

it('la télé du scan ne s’efface pas avec son meuble : elle descend à côté ; celle du catalogue part avec, comme une lampe', () => {
  for (const [plus, reste] of [[TELE_DU_SCAN, true], [{}, false]] as const) {
    installer([meuble('p', 'meubleTv', 4, 4), meuble('o', 'tvPied', 4, 4, catalogItem('meubleTv')!.h, plus)]);
    st().removeObject('p');
    expect(!!la('o')).toBe(reste);
    if (reste) expect(dessous(la('o')!)).toBeCloseTo(0, 3);
  }
});

describe('ce qui est au mur y reste', () => {
  // Le mur a 14 cm d'épaisseur, son axe est en C.
  const contre = (cle: string, bas: number, plus: object = {}) => meuble('o', cle, 6, C - 0.07 - catalogItem(cle)!.d / 2, bas, plus);
  it.each([
    ['télé murale', 'tv', 1, {}], ['étagère', 'etagereFlottante', 1.3, {}], ['hotte', 'hotte', 1.6, {}],
    ['micro-ondes en hauteur', 'microOndes', 1.4, {}], ['barre de son', 'barreDeSon', 1, {}], ['télé du scan, dos au mur', 'tv', 1.05, TELE_DU_SCAN],
  ])('%s : le meuble d’en dessous parti ou changé, il ne bouge pas ; glissé le long, il garde sa hauteur', (_nom, cle, bas, plus) => {
    const o = contre(cle, bas, plus);
    const p = meuble('p', 'meubleTv', 6, C - 0.25);
    for (const geste of ['meuble retiré', 'par un chevet', 'meuble baissé']) {
      installer([p, o]);
      GESTES[geste]();
      expect(la('o')!.transform).toEqual(o.transform);
    }
    installer([p, o]);
    glisser('o', 3, o.transform[14]);
    expect(dessous(la('o')!)).toBeCloseTo(bas, 3);
    expect(Math.abs(la('o')!.transform[14] - o.transform[14])).toBeLessThan(0.02);
  });

  it.each([['microOndes', 1.4], ['barreDeSon', 1]])('%s décroché du mur : par terre, ou sur le meuble où on le glisse ; frôlé, il reste au mur', (cle, bas) => {
    installer([contre(cle, bas)]);
    const auDoigt = posableAuDoigt(st(), 'o', DECROCHE)!;
    const z = la('o')!.transform[14];
    // Le doigt s'écarte de huit centimètres en route : il ne le décroche pas, et le mur le garde.
    expect([auDoigt(3, z - 0.08)!.auMur, auDoigt(3, z - 0.08)!.objet.transform[14]]).toEqual([true, z]);
    expect(dessous(auDoigt(3, z - 0.3)!.objet)).toBeCloseTo(0, 3);
    installer([contre(cle, bas), meuble('p', 'buffet', 3, 3)]);
    glisser('o', 9, 6);
    expect(dessous(la('o')!)).toBeCloseTo(0, 3);
    installer([contre(cle, bas), meuble('p', 'buffet', 3, 3)]);
    glisser('o', 3, 3);
    expect(dessous(la('o')!)).toBeCloseTo(catalogItem('buffet')!.h, 2);
  });
});

it('un ancien plan où une télé flottait : rien ne bouge à l’ouverture, le premier glissé la descend', () => {
  const flotte = meuble('o', 'tvPied', 6, 6, 0.55);
  installer([flotte, meuble('p', 'buffet', 2, 2)]);
  glisser('p', 3, 3);
  expect(la('o')!.transform).toEqual(flotte.transform);
  glisser('o', 7, 7);
  expect(dessous(la('o')!)).toBeCloseTo(0, 3);
});

it('un vase sur le micro-ondes du meuble baissé : toute la pile descend', () => {
  const h = catalogItem('meubleBas80')!.h;
  const m = catalogItem('microOndes')!.h;
  installer([meuble('p', 'meubleBas80', 4, 4), meuble('o', 'microOndes', 4, 4, h, { modele: undefined, category: 'oven' }), meuble('v', 'petitePlante', 4, 4, h + m)]);
  st().setObjectHeight('p', 0.5);
  expect(st().objects.filter((o) => !tient(o)).map((o) => o.id)).toEqual([]);
});
