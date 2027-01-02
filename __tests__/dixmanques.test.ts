/**
 * CE QUI MANQUAIT À UN DÉBUTANT POUR FINIR DEUX APPARTEMENTS — la tête de lit, la
 * paroi, le rideau, le tapis de bain, le porte-papier, la crédence qu'on choisit,
 * la claustra, les coussins, la table mise. Par les gestes du magasin, dans une
 * petite et une grande pièce.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));
import type { ObjectData } from 'react-native-room-scan';
import { CATALOG_ITEMS, catalogItem } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { symboleDuMeuble } from '../src/geometry/furniture';
import { modeleDe, PAR_SOMMET } from '../src/geometry/modeles3d';
import { appliquerLeReglage, reglagesDuMeuble } from '../src/geometry/reglagesDuMeuble';
import { buildScene } from '../src/geometry/scene3d';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';
import { matchItem } from '../src/screens/result/FurnitureSheet';
import { finirLeGeste } from '../src/store/geste';
import { tableeAuDoigt, useScanStore } from '../src/store/scanStore';
import { MAQUETTE } from '../src/ui/maquette';

const ARTICLES = ['teteLit', 'credence', 'paroiDouche', 'rideauDouche', 'tapisBain', 'porteServiettes', 'portePapier', 'claustra', 'paravent', 'tablePliante', 'etagereAngle', 'panierTresse', 'boiteRangement', 'coussins', 'plaid', 'vaisselle'];
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as unknown as WallSeg;
const salle = (L: number, P: number) => [mur('n', 0, 0, L, 0), mur('e', L, 0, L, P), mur('s', L, P, 0, P), mur('w', 0, P, 0, 0)];
const st = () => useScanStore.getState();
const la = (id: string) => st().objects.find((o) => o.id === id)!;
let heure = 1e12;
const apres = () => jest.spyOn(Date, 'now').mockReturnValue((heure += 2000));
const piece = (L: number, P: number, porte = true) => {
  st().reset();
  const walls = salle(L, P);
  // Une porte au mur du bas, près de l'angle.
  const openings: WallSeg[] = porte ? [{ id: 'p', type: 'door', a: { x: L - 0.15, z: P }, b: { x: L - 0.95, z: P }, height: 2.04, yCenter: 1.02 }] : [];
  useScanStore.setState({ walls, openings, objects: [], rooms: [{ id: 'r1', name: 'Pièce', floor: null }] as never });
  return { x: L / 2, z: P / 2 };
};
const poser = (cle: string, c: { x: number; z: number }) => {
  apres();
  return la(st().addObject(catalogItem(cle)!, c.x, c.z, true));
};
const bas = (o: ObjectData) => Math.round((o.transform[13] - o.height / 2) * 1000) / 1000;
const coins = (o: ObjectData) =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => {
    const [x, z] = [(i * o.width) / 2, (k * o.depth) / 2];
    return [o.transform[12] + x * o.transform[0] - z * o.transform[2], o.transform[14] + x * o.transform[2] + z * o.transform[0]];
  });
const vuDe = (o: ObjectData, p: ObjectData) => {
  const [dx, dz, c, s] = [o.transform[12] - p.transform[12], o.transform[14] - p.transform[14], p.transform[0], p.transform[2]];
  return [dx * c + dz * s, dz * c - dx * s, o.transform[13] - p.transform[13]].map((v) => Math.round(v * 1000) / 1000 + 0);
};
const dessin = (o: ObjectData) => modeleDe({ id: o.id, category: o.category, modele: o.modele, width: o.width, depth: o.depth, height: o.height, attributes: o.attributes, cx: 0, cz: 0, yaw: 0, yb: 0 });

describe('les modèles', () => {
  const variantes = (cle: string): ObjectData[] => {
    const i = catalogItem(cle)!;
    const o = { id: 'x', category: i.category, modele: cle, width: i.w, depth: i.d, height: i.h, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, i.h / 2, 0, 1] } as unknown as ObjectData;
    return [o, ...reglagesDuMeuble(o).flatMap((r) => ('choix' in r ? r.choix : []).map((c) => ({ ...o, ...appliquerLeReglage(o, r.cle, c.valeur) }) as ObjectData))];
  };
  it.each(ARTICLES)('%s, dans tous ses réglages : dans sa caisse, qu’il remplit, à bon compte', (cle) => {
    for (const o of variantes(cle)) {
      const m = dessin(o);
      const [lo, hi] = [[9, 9, 9], [-9, -9, -9]];
      for (const g of m.groupes) for (let k = 0; k < g.v.length; k += PAR_SOMMET) for (const a of [0, 1, 2]) {
        lo[a] = Math.min(lo[a], g.v[k + a]);
        hi[a] = Math.max(hi[a], g.v[k + a]);
      }
      const dit = `${cle} ${o.width}×${o.depth}×${o.height} ${o.attributes ?? ''}`;
      const caisse = [[-o.width / 2, o.width / 2], [0, o.height], [-o.depth / 2, o.depth / 2]];
      caisse.forEach(([a, b], k) => {
        expect([dit, k, lo[k] >= a - 0.0025, hi[k] <= b + 0.0025]).toEqual([dit, k, true, true]);
        expect([dit, k, hi[k] - lo[k] > (b - a) * 0.8]).toEqual([dit, k, true]);
      });
      expect([dit, m.groupes.reduce((n, g) => n + g.i.length / 3, 0) <= 1400]).toEqual([dit, true]);
      expect([dit, m.groupes.length <= 5]).toEqual([dit, true]);
    }
  });
  it('au catalogue, à moins de six cents triangles chacun', () => {
    const lourds = ARTICLES.filter((c) => dessin(variantes(c)[0]).groupes.reduce((n, g) => n + g.i.length / 3, 0) > 600);
    expect(lourds).toEqual([]);
  });
});

describe('on les trouve avec ses mots', () => {
  it.each([
    ['tête de lit', 'teteLit'], ['tete', 'teteLit'], ['crédence', 'credence'], ['faience', 'credence'], ['paroi', 'paroiDouche'], ['rideau de douche', 'rideauDouche'], ['tringle', 'rideauDouche'],
    ['tapis de bain', 'tapisBain'], ['porte serviette', 'porteServiettes'], ['porte-serviettes', 'porteServiettes'], ['papier toilette', 'portePapier'], ['dérouleur', 'portePapier'],
    ['claustra', 'claustra'], ['cloison', 'claustra'], ['séparateur', 'claustra'], ['paravent', 'paravent'], ['table pliante', 'tablePliante'], ['étagère d’angle', 'etagereAngle'], ['encoignure', 'etagereAngle'],
    ['panier', 'panierTresse'], ['boite', 'boiteRangement'], ['rangement', 'boiteRangement'], ['coussin', 'coussins'], ['oreiller', 'coussins'], ['plaid', 'plaid'], ['couverture', 'plaid'],
    ['vaisselle', 'vaisselle'], ['assiettes', 'vaisselle'], ['couverts', 'vaisselle'],
  ])('« %s »', (mot, cle) => {
    expect(CATALOG_ITEMS.filter((i) => matchItem(i, mot)).map((i) => i.key)).toContain(cle);
  });
  it('le balcon et le placard sont parmi les pièces, à leur taille', () => {
    const de = (nom: string) => MODELES_DE_PIECE.find((m) => m.nom === nom)!;
    expect(de('Balcon').profondeur).toBeLessThan(1.6);
    expect(de('Placard').profondeur).toBeLessThan(0.8);
  });
});

describe('la tête de lit habille le lit', () => {
  it.each(['lit90', 'lit140', 'lit160', 'lit180', 'litCoffre', 'litBois', 'litPlateforme', 'litCapitonne', 'litMetal', 'litBaldaquin'])('%s : à sa largeur, et « Annuler » la retire', (cle) => {
    const c = piece(4, 3.6);
    const lit = poser(cle, c);
    const avant = dessin(lit);
    const la1 = poser('teteLit', c);
    expect(la1.id).toBe(lit.id);
    expect(st().objects).toHaveLength(1);
    expect(la1.attributes).toContain('Tete:pleine');
    expect(la1.height).toBeGreaterThanOrEqual(1.15);
    expect(bas(la1)).toBe(0);
    const images = new Set([JSON.stringify(avant.groupes.map((g) => [g.mat, g.couleur, g.i.length]))]);
    for (const s of ['capitonnee', 'cannelee', 'lattes', 'cannage', 'pleine']) {
      st().reglerMeuble(lit.id, 'Tete', s);
      images.add(JSON.stringify(dessin(la(lit.id)).groupes.map((g) => [g.mat, g.couleur, g.i.length])));
    }
    expect(images.size).toBe(6);
    st().reglerMeuble(lit.id, 'Tete', 'origine');
    expect(la(lit.id).height).toBeCloseTo(lit.height, 3);
    expect(la(lit.id).attributes ?? []).toEqual(lit.attributes ?? []);
    while (la(lit.id)?.attributes?.length !== undefined && la(lit.id).attributes!.length > 0) st().undo();
    expect(la(lit.id).height).toBeCloseTo(lit.height, 3);
  });
  it('un lit relevé aussi ; deux lits, chacun la sienne ; sans lit, contre un mur', () => {
    const c = piece(5, 4);
    const releve = { ...poser('lit140', c), id: 'rel', modele: undefined, height: 0.55 } as ObjectData;
    useScanStore.setState({ objects: [{ ...releve, transform: releve.transform.map((v, i) => (i === 13 ? 0.275 : v)) }] });
    expect(poser('teteLit', c).id).toBe('rel');
    expect(la('rel').height).toBeCloseTo(1.15, 3);
    const deux = poser('lit90', c);
    expect(poser('teteLit', c).id).toBe(deux.id);
    piece(3, 3);
    const seule = poser('teteLit', { x: 1.5, z: 1.5 });
    expect(seule.modele).toBe('teteLit');
    expect(Math.min(seule.transform[12], 3 - seule.transform[12], seule.transform[14], 3 - seule.transform[14])).toBeLessThan(0.12);
  });
  it('la copie du lit l’a aussi', () => {
    const c = piece(5, 4);
    const lit = poser('lit90', c);
    poser('teteLit', c);
    apres();
    st().dupliquerMeuble(lit.id);
    expect(st().objects.map((o) => o.attributes?.includes('Tete:pleine'))).toEqual([true, true]);
  });
});

describe('la crédence de la cuisine', () => {
  const faces = () => buildScene(st().walls, st().openings, st().objects, { palette: MAQUETTE, rooms: st().rooms as never, showSurfaces: true, plinthes: { r1: true } } as never).faces;
  it('se choisit, pour toute la cuisine, et se retire', () => {
    const c = piece(4, 3);
    const evier = poser('evier', c);
    const plaque = poser('plaque80', c);
    const avant = faces().length;
    const ici = poser('credence', c);
    expect([evier.id, plaque.id]).toContain(ici.id);
    expect(st().objects.map((o) => o.attributes?.includes('Credence:carreaux'))).toEqual([true, true]);
    expect(faces().some((f) => f.fill === '#EAE6DD')).toBe(true);
    st().reglerMeuble(evier.id, 'Credence', 'noir');
    expect(faces().some((f) => f.fill?.toUpperCase() === '#3B3D40')).toBe(true);
    st().reglerMeuble(evier.id, 'Credence', 'sans');
    expect(faces().length).toBeLessThan(avant - 30);
    st().reglerMeuble(evier.id, 'Credence', 'office');
    expect(faces().length).toBe(avant);
  });
  it('sans cuisine, un panneau au mur', () => {
    const o = poser('credence', piece(3, 2.5));
    expect(o.modele).toBe('credence');
    expect(bas(o)).toBeCloseTo(0.9, 2);
  });
});

describe('la salle d’eau', () => {
  it.each([['petite', 2.1, 1.9], ['grande', 4, 3.4]])('%s : chacun près de ce qui l’appelle, rien devant la porte', (_n, L, P) => {
    const c = piece(L, P);
    const bain = poser('baignoire', c);
    const wc = poser('wc', c);
    const tapis = poser('tapisBain', c);
    const rideau = poser('rideauDouche', c);
    const papier = poser('portePapier', c);
    const serviettes = poser('porteServiettes', c);
    for (const o of [tapis, rideau, papier, serviettes]) {
      for (const [x, z] of coins(o)) expect([o.modele, x > -0.02 && x < L + 0.02 && z > -0.02 && z < P + 0.02]).toEqual([o.modele, true]);
    }
    expect(Math.hypot(...(vuDe(tapis, bain).slice(0, 2) as [number, number]))).toBeLessThan(1.2);
    expect(rideau.width).toBeCloseTo(bain.width, 3);
    expect(vuDe(rideau, bain)[1]).toBeCloseTo(-(bain.depth + rideau.depth) / 2 - 0.005, 2);
    expect(Math.hypot(papier.transform[12] - wc.transform[12], papier.transform[14] - wc.transform[14])).toBeLessThan(0.95);
    expect(bas(papier)).toBeCloseTo(0.6, 2);
    expect(bas(serviettes)).toBeCloseTo(0.65, 2);
  });
  it('le tapis, le rideau, la paroi suivent la baignoire, sous le même « Annuler »', () => {
    const c = piece(4, 3.4);
    const bain = poser('baignoire', c);
    const siens = [poser('rideauDouche', c), poser('paroiDouche', c), poser('tapisBain', c)];
    expect(bas(siens[1])).toBeCloseTo(0.6, 2);
    const avant = siens.map((o) => vuDe(o, la(bain.id)));
    const suite = tableeAuDoigt(st(), bain.id)!;
    expect(suite.suivre(la(bain.id))).toHaveLength(3);
    apres();
    const t0 = la(bain.id).transform[12];
    st().setObjectCenter(bain.id, t0 > 2 ? t0 - 0.4 : t0 + 0.4, la(bain.id).transform[14], true);
    finirLeGeste();
    expect(la(bain.id).transform[12]).not.toBeCloseTo(t0, 2);
    expect(siens.map((o) => vuDe(la(o.id), la(bain.id)))).toEqual(avant);
    st().undo();
    expect(siens.map((o) => vuDe(la(o.id), la(bain.id)))).toEqual(avant);
    expect(la(bain.id).transform[12]).toBeCloseTo(t0, 6);
  });
});

describe('le salon et la table', () => {
  it.each([['petite', 3.2, 2.8], ['grande', 7, 5]])('pièce %s : les coussins sur le canapé, le plaid, la table mise ; ils suivent', (_n, L, P) => {
    const c = piece(L, P);
    const canape = poser('canape2', c);
    const coussins = poser('coussins', c);
    expect(Math.abs(vuDe(coussins, la(canape.id))[0])).toBeLessThan(1);
    expect(bas(coussins)).toBeGreaterThan(0.3);
    expect(bas(coussins)).toBeLessThan(0.6);
    const avant = vuDe(coussins, la(canape.id));
    apres();
    st().setObjectYaw(canape.id, 0.4);
    expect(vuDe(la(coussins.id), la(canape.id))).toEqual(avant);
  });
  it.each([['tableRepas', 4], ['tableRonde', 2], ['tablePliante', 4]])('%s : %i couverts, autour du vase', (cle, n) => {
    const c = piece(5, 5);
    const table = poser(cle, c);
    const vase = poser('vaseFleurs', c);
    const mise = poser('vaisselle', c);
    expect(bas(mise)).toBeCloseTo(table.height, 1);
    expect(bas(vase)).toBeCloseTo(table.height, 1);
    expect(Math.round((mise.width + 0.14) / 0.6) * (mise.depth > 0.5 ? 2 : 1)).toBe(n);
  });
  it('un plaid au pied du lit, un panier sur la commode, une boîte sur la bibliothèque', () => {
    const c = piece(5, 4);
    const lit = poser('lit160', c);
    const plaid = poser('plaid', c);
    expect(plaid.width).toBeGreaterThan(0.5);
    expect(vuDe(plaid, la(lit.id))[1]).toBeLessThan(-0.3);
    const commode = poser('commode', c);
    expect(bas(poser('panierTresse', c))).toBeCloseTo(commode.height, 1);
    const biblio = poser('casiers2', c);
    expect(bas(poser('boiteRangement', c))).toBeCloseTo(biblio.height, 1);
  });
});

describe('séparer et ranger', () => {
  it.each(['claustra', 'paravent'])('%s coupe la pièce, un bout au mur, sans fermer le passage', (cle) => {
    const o = poser(cle, piece(6, 4));
    const au = coins(o).map(([x, z]) => Math.min(x, z, 6 - x, 4 - z));
    expect(Math.min(...au)).toBeLessThan(0.05);
    expect(Math.max(...au)).toBeGreaterThan(0.9);
  });
  it.each([['petite', 2.2, 2], ['grande', 6, 4.5]])('l’étagère d’angle va dans un angle, pièce %s', (_n, L, P) => {
    const o = poser('etagereAngle', piece(L, P));
    const x = Math.min(o.transform[12], L - o.transform[12]);
    const z = Math.min(o.transform[14], P - o.transform[14]);
    expect(Math.max(x, z)).toBeLessThan(0.3);
    // Son coin plein (+x, dos) est celui des deux murs.
    const [X, Z] = coins(o)[2];
    expect(Math.max(Math.min(X, L - X), Math.min(Z, P - Z))).toBeLessThan(0.12);
  });
});

it('le dessin du plan est le même en pixels et en mètres', () => {
  for (const cle of ARTICLES) {
    const i = catalogItem(cle)!;
    const [m, px] = [1, 42].map((k) => symboleDuMeuble(i.category, i.w * k, i.d * k, null, cle));
    expect([cle, px.traits.map((t) => t.length)]).toEqual([cle, m.traits.map((t) => t.length)]);
    for (const [k, t] of px.traits.entries()) t.forEach((q, n) => expect(Math.abs(q.x / 42 - m.traits[k][n].x) + Math.abs(q.y / 42 - m.traits[k][n].y)).toBeLessThan(0.001));
  }
});

it.each([[3.4, 3], [6, 5]])('le placard s’ouvre en façade sur une pièce de %s × %s, et la suivante ne s’y accroche pas', (L, P) => {
  piece(L, P);
  useScanStore.setState({ rooms: [{ id: 'r1', name: 'Chambre', floor: null, wallIds: ['n', 'e', 's', 'w'] }] as never });
  const placard = st().poserUnePiece(1.5, 0.65, 'Placard')!;
  const r = st().rooms.find((x) => x.id === placard)!;
  const portes = st().openings.filter((o) => o.placard);
  expect(portes).toHaveLength(1);
  const large = Math.hypot(portes[0].b.x - portes[0].a.x, portes[0].b.z - portes[0].a.z);
  expect(large).toBeGreaterThan(1.2);
  const suite = st().poserUnePiece(3, 1.4, 'Balcon')!;
  const communs = st().rooms.find((x) => x.id === suite)!.wallIds!.filter((w) => r.wallIds!.includes(w));
  expect(communs).toEqual([]);
});
