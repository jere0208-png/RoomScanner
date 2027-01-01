/**
 * LA CUISINE D'UN SEUL TENANT — des boîtes RoomPlan telles qu'il les rend : le
 * lave-vaisselle plus bas que ses voisins, l'évier deux centimètres devant,
 * le four dans sa colonne, la cuisinière dans le meuble bas.
 */
import { deciderLesMeubles } from '../src/geometry/piecesDeVie';
import type { ObjectData } from 'react-native-room-scan';
import { COIN, dessinerLaCuisine } from '../src/geometry/cuisineDessinee';
import { rangerLaCuisine } from '../src/geometry/cuisineRelevee';
import type { WallSeg } from '../src/geometry/floorplan';
import { modeleDe, type PoseDeMeuble } from '../src/geometry/modeles3d';
import { buildScene, type ScenePalette } from '../src/geometry/scene3d';

const LU = '#7f7c79';
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 });
const MURS = [mur('n', 0, 0, 4.8, 0), mur('e', 4.8, 0, 4.8, 4.2), mur('s', 4.8, 4.2, 0, 4.2), mur('o', 0, 4.2, 0, 0)];
/** `tour` en quarts ; 2 : contre le mur du nord, l'avant vers la pièce. */
const boite = (id: string, category: string, x: number, z: number, [w, d, h]: number[], bas = 0, tour = 2, plus: Record<string, unknown> = {}): ObjectData => {
  const [c, s] = [Math.round(Math.cos((tour * Math.PI) / 2)), Math.round(Math.sin((tour * Math.PI) / 2))];
  return { id, category, width: w, depth: d, height: h, color: LU, transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, bas + h / 2, z, 1], ...plus } as ObjectData;
};
const PAL = Object.fromEntries(
  ['floor', 'floorStroke', 'wall', 'wallStroke', 'wallTop', 'wallTopStroke', 'opening', 'door', 'window', 'passage', 'object', 'objectTop', 'objectStroke'].map((k) => [k, '#DDDDDD']),
) as unknown as ScenePalette;
const poses = (objets: ObjectData[], murs = MURS): PoseDeMeuble[] => buildScene(murs, [], objets, { palette: PAL, showTextures: true }).meubles!;
const pose = (id: string, objets: ObjectData[], murs = MURS) => poses(objets, murs).find((p) => p.id === id)!;
const dessus = (p: PoseDeMeuble) => p.yb + p.height;

const GAUCHE = boite('g', 'storage', 1.68, 0.31, [0.83, 0.61, 0.9]);
const LV = boite('lv', 'dishwasher', 2.4, 0.32, [0.6, 0.58, 0.84]);
const LONG = boite('l', 'storage', 3.74, 0.3, [2.06, 0.6, 0.92]);
// À droite, contre le mur de l'est : l'avant vers −x.
const RETOUR = boite('r', 'storage', 4.48, 1.62, [2.02, 0.62, 0.89], 0, 3);
const PLAQUE = { ...boite('p', 'stove', 1, 3, [0.6, 0.6, 0.9]), modele: 'plaque' } as ObjectData;

describe('Un seul plan de travail', () => {
  it('le lave-vaisselle et ses voisins : même dessus, même nu, bord à bord, même teinte', () => {
    const ps = ['g', 'lv', 'l'].map((id) => pose(id, [GAUCHE, LV, LONG]));
    for (const p of ps) {
      expect(dessus(p)).toBeCloseTo(0.92, 3);
      expect(p.cz + p.depth / 2).toBeCloseTo(ps[0].cz + ps[0].depth / 2, 2);
      expect(p.color).toBe(ps[0].color);
    }
    for (const [a, b] of [[ps[0], ps[1]], [ps[1], ps[2]]]) expect(b.cx - b.width / 2).toBeCloseTo(a.cx + a.width / 2, 3);
  });

  it('les cotes relevées, elles, ne bougent pas', () => {
    const objets = [GAUCHE, LV, LONG];
    const avant = JSON.stringify(objets);
    dessinerLaCuisine(objets, MURS, 0);
    expect(JSON.stringify(objets)).toBe(avant);
  });

  it('une marche de vingt centimètres, un meuble repeint, une autre couleur franche restent ce qu’ils sont', () => {
    expect(dessus(pose('b', [LV, boite('b', 'storage', 1.68, 0.31, [0.83, 0.61, 0.79]), { ...LONG, height: 1.04, transform: LONG.transform.map((v, k) => (k === 13 ? 0.52 : v)) }]))).toBeCloseTo(0.79, 3);
    expect(pose('g', [{ ...GAUCHE, teinte: '#5E7F6B' } as ObjectData, LV, LONG]).color).toBe('#5E7F6B');
    expect(pose('g', [{ ...GAUCHE, color: '#2F4B7C' }, LV, LONG]).color).not.toBe(pose('l', [GAUCHE, LV, LONG]).color);
  });

  it('dans une salle d’eau, au salon, rien ne change', () => {
    expect(dessinerLaCuisine([GAUCHE, LV, boite('wc', 'toilet', 1, 3, [0.4, 0.6, 0.8])], MURS, 0).size).toBe(0);
    expect(dessinerLaCuisine([GAUCHE, LONG], MURS, 0).size).toBe(0);
    const salon = boite('s', 'storage', 1, 3.9, [1.6, 0.45, 0.85], 0, 0);
    expect(dessinerLaCuisine([salon, PLAQUE], MURS, 0).has(salon)).toBe(false);
  });
});

describe('L’angle', () => {
  const objets = [GAUCHE, LV, LONG, RETOUR];
  it('les deux plans se touchent sans se recouvrir, et les façades s’arrêtent avant', () => {
    const [l, r] = [pose('l', objets), pose('r', objets)];
    expect(dessus(l)).toBeCloseTo(dessus(r), 3);
    // Le retour commence au nu de la ligne.
    expect(r.cz - r.width / 2).toBeCloseTo(l.cz + l.depth / 2, 2);
    const coin = (p: PoseDeMeuble) => (p.attributes ?? []).find((a) => a.startsWith(COIN))!.slice(5).split(',').map(Number);
    expect(Math.max(...coin(l))).toBeGreaterThan(0.55);
    expect(Math.min(...coin(l))).toBe(0);
    expect(Math.max(...coin(r))).toBeCloseTo(0.045, 3);
  });

  it('vaut dans tous les sens : la même cuisine tournée d’un quart donne la même chose', () => {
    const q = (o: ObjectData): ObjectData => {
      const t = o.transform;
      return { ...o, transform: [-t[2], 0, t[0], 0, 0, 1, 0, 0, -t[10], 0, t[8], 0, -t[14], t[13], t[12], 1] };
    };
    const murs = MURS.map((w) => ({ ...w, a: { x: -w.a.z, z: w.a.x }, b: { x: -w.b.z, z: w.b.x } }));
    for (const id of ['g', 'lv', 'l', 'r']) {
      const [a, b] = [pose(id, objets), pose(id, objets.map(q), murs)];
      expect([b.width, b.depth, b.height].map((v) => v.toFixed(3))).toEqual([a.width, a.depth, a.height].map((v) => v.toFixed(3)));
      expect(b.attributes).toEqual(a.attributes);
      expect(modeleDe(b).triangles).toBe(modeleDe(a).triangles);
    }
  });
});

describe('Ce qui est encastré', () => {
  const COLONNE = boite('c', 'storage', 0.32, 0.31, [0.61, 0.6, 2.12]);
  const FOUR = boite('f', 'oven', 0.33, 0.33, [0.56, 0.56, 0.58], 0.82, 2, { color: '#2A2624' });
  const FROID = boite('fr', 'refrigerator', 0.94, 0.3, [0.62, 0.61, 2.08]);

  it('le four dans sa colonne : un seul meuble, le four à sa hauteur, sans micro-ondes inventé', () => {
    const o = rangerLaCuisine([COLONNE, FOUR, GAUCHE], MURS);
    expect(o.map((x) => x.id).sort()).toEqual(['f', 'g']);
    const f = o.find((x) => x.id === 'f')!;
    expect(f).toMatchObject({ category: 'oven', modele: 'colonneFour', attributes: ['Four:0.82'], width: 0.61, height: 2.12, color: LU });
    expect(rangerLaCuisine(o, MURS)).toBe(o);
  });

  it('une colonne double garde son autre moitié ; un four posé à côté ne change rien', () => {
    const o = rangerLaCuisine([{ ...COLONNE, width: 1.22 }, FOUR, GAUCHE], MURS);
    expect(o.filter((x) => x.height > 2).reduce((s, x) => s + x.width, 0)).toBeCloseTo(1.22, 3);
    const loin = [COLONNE, boite('f', 'oven', 3, 0.33, [0.56, 0.56, 0.58], 0.82)];
    expect(rangerLaCuisine(loin, MURS)).toBe(loin);
  });

  it('le réfrigérateur qui suit la colonne prend sa façade ; seul, il reste un appareil', () => {
    const o = rangerLaCuisine([COLONNE, FOUR, FROID, GAUCHE], MURS);
    const [f, c] = [pose('fr', o), pose('f', o)];
    expect(f.modele).toBe('frigoEncastre');
    expect(f.color).toBe(c.color);
    expect(dessus(f)).toBeCloseTo(dessus(c), 3);
    expect(pose('fr', [boite('fr', 'refrigerator', 0.94, 0.3, [0.6, 0.66, 1.78]), GAUCHE, LV]).modele).toBeUndefined();
  });

  it('un réfrigérateur posé reste un appareil qu’on voit, même grand, même contre une colonne', () => {
    const avec = (plus: object, [w, d, h] = [0.62, 0.61, 2.08], z = 0.3) => pose('fr', [COLONNE, { ...boite('fr', 'refrigerator', 0.94, z, [w, d, h]), ...plus }, GAUCHE]).modele;
    expect(avec({})).toBe('frigoEncastre');
    // D'une autre couleur, plus bas, en avant des façades, de couleur inconnue : on le voit.
    expect(avec({ color: '#c9ccce' })).toBeUndefined();
    expect(avec({}, [0.6, 0.61, 2.01])).toBeUndefined();
    expect(avec({}, [0.62, 0.66, 2.08], 0.37)).toBeUndefined();
    expect(avec({ color: undefined })).toBeUndefined();
    // Seul, sans colonne qui le touche.
    expect(pose('fr', [boite('fr', 'refrigerator', 0.94, 0.3, [0.62, 0.61, 2.08]), GAUCHE]).modele).toBeUndefined();
  });

  it('un lave-vaisselle dont la porte est d’une autre couleur ne se cache pas sous une façade', () => {
    const lv = (color: string) => pose('lv', [GAUCHE, { ...LV, color } as ObjectData, LONG]).color;
    expect(lv(LU)).toBe(pose('g', [GAUCHE, LV, LONG]).color);
    expect(lv('#f4f4f2')).toBe('#F1F0EC');
    expect(lv('#1c1c1e')).toBe('#3A3C40');
  });

  it('la cuisinière lue dans le meuble bas devient une plaque au nu du plan, à sa place', () => {
    const o = rangerLaCuisine([boite('b', 'storage', 1.55, 0.31, [2.16, 0.62, 0.91]), boite('s', 'stove', 1.3, 0.32, [0.6, 0.6, 0.9], 0, 2, { color: '#2E2A28' })], MURS);
    const s = o.find((x) => x.id === 's')!;
    expect(s).toMatchObject({ category: 'stove', modele: 'plaque', color: LU });
    expect(s.transform[12]).toBeCloseTo(1.3, 2);
    expect(o.reduce((l, x) => l + x.width, 0)).toBeCloseTo(2.16, 3);
  });

  it('la hotte vue se dessine au-dessus de la plaque ; cachée dans un meuble haut, non', () => {
    const b = { ...LONG, hotte: { u0: -0.3, u1: 0.3 } } as ObjectData;
    const ligne = [b, boite('fr', 'refrigerator', 0.94, 0.3, [0.6, 0.66, 1.78])];
    const h = rangerLaCuisine(ligne, MURS).find((x) => x.modele === 'hotte')!;
    expect(h.transform[12]).toBeCloseTo(3.74, 2);
    expect(h.transform[13] - h.height / 2).toBeCloseTo(0.92 + 0.65, 2);
    expect(h.transform[14] - h.depth / 2).toBeCloseTo(0, 2);
    expect(rangerLaCuisine([...ligne, boite('mh', 'storage', 3.74, 0.18, [1.6, 0.36, 0.7], 1.42)], MURS).some((x) => x.modele === 'hotte')).toBe(false);
  });
});

describe('Les cuisines difficiles', () => {
  const aire = (o: ObjectData) => o.width * o.depth;
  it('l’angle compté deux fois : aucun meuble n’est poussé dans la cloison, aucun ne traverse l’autre', () => {
    // Les deux lignes vont jusqu'au mur ; l'évier fait de la pièce une cuisine.
    const nord = boite('n', 'storage', 1.8, 0.3, [3.58, 0.6, 0.9]);
    const ouest = boite('o', 'storage', 0.31, 1.3, [2.55, 0.6, 0.91], 0, 1);
    const evier = boite('ev', 'sink', 1.8, 0.3, [0.55, 0.44, 0.2], 0.7);
    const o = rangerLaCuisine([nord, ouest, evier], MURS);
    expect(o.reduce((s, x) => s + aire(x), 0)).toBeCloseTo(aire(nord) + aire(ouest) - 0.6 * 0.575, 1);
    const coupe = o.find((x) => x.id === 'o')!;
    expect(coupe.transform[14] - coupe.width / 2).toBeCloseTo(0.6, 2);
    expect(rangerLaCuisine(o, MURS)).toBe(o);
    // Un lave-vaisselle au bout de la plus courte : c'est l'autre qui cède.
    const lv = boite('lv', 'dishwasher', 0.31, 0.36, [0.6, 0.6, 0.85], 0, 1);
    const p = rangerLaCuisine([nord, ouest, evier, lv], MURS);
    expect(p.filter((x) => Math.abs(x.transform[0]) > 0.5).reduce((s, x) => s + x.width, 0)).toBeLessThan(3.1);
    expect(p.find((x) => x.id === 'lv')!.transform[14]).toBeLessThan(0.45);
  });

  it('le four sous le plan, sa plaque au-dessus : un module, et la plaque au nu du plan', () => {
    const b = boite('b', 'storage', 2, 0.31, [2.1, 0.62, 0.88]);
    const four = boite('f', 'oven', 2, 0.31, [0.58, 0.58, 0.6], 0.24, 2, { color: '#1b1c20' });
    const plaque = boite('p', 'stove', 2, 0.31, [0.6, 0.5, 0.05], 0.87, 2, { color: '#1b1c20' });
    const o = rangerLaCuisine([b, four, plaque], MURS);
    const f = o.find((x) => x.id === 'f')!;
    expect(f.height).toBeCloseTo(0.88, 3);
    expect(f.attributes).toContain('SousPlan:oui');
    const [pf, pp] = [pose('f', o), pose('p', o)];
    expect(dessus(pp)).toBeCloseTo(dessus(pf) + 0.006, 3);
    expect(pf.color).toBe(pose('b', o).color);
  });

  it('une presqu’île se voit de dos : son plan y déborde', () => {
    const p = pose('q', [LONG, LV, GAUCHE, boite('q', 'storage', 2.4, 1.56, [1.9, 0.72, 0.9], 0, 1)]);
    expect(p.attributes).toContain('Dos:libre');
    expect(pose('l', [LONG, LV, GAUCHE]).attributes ?? []).not.toContain('Dos:libre');
  });
});

describe('L’entrée et la buanderie', () => {
  it('sèche-linge sur lave-linge : deux machines, et non une seule étirée', () => {
    const tour = (h: number) => modeleDe({ ...pose('w', [boite('w', 'washerDryer', 1, 0.33, [0.6, 0.61, h])]) }).triangles;
    expect(tour(1.72)).toBe(2 * tour(0.86));
  });

  it('un meuble de vingt-deux centimètres de fond range des chaussures ; un ballon carré et suspendu chauffe l’eau', () => {
    // Reconnus une fois, à la fin du scan (voir `deciderLesMeubles`), puis dessinés.
    const vus = (o: ObjectData[]) => deciderLesMeubles(o, MURS, []);
    expect(pose('c', vus([boite('c', 'storage', 1, 0.12, [0.72, 0.22, 1.16])])).modele).toBe('meubleChaussures');
    const ballon = boite('e', 'storage', 1, 0.3, [0.55, 0.55, 1.5], 0.75);
    expect(pose('e', vus([ballon])).modele).toBe('cumulus');
    // Dans l'angle, un voisin à sa hauteur : c'est un meuble haut.
    expect(pose('e', vus([{ ...ballon, height: 0.7, transform: ballon.transform.map((v, k) => (k === 13 ? 1.75 : v)) }, boite('mh', 'storage', 1.7, 0.18, [0.8, 0.35, 0.7], 1.4)])).modele).toBeUndefined();
  });
});

describe('Les meubles hauts et l’îlot', () => {
  it('s’alignent à quelques centimètres près, et restent accrochés au mur', () => {
    const [a, b] = [boite('a', 'storage', 1.68, 0.18, [0.82, 0.35, 0.73], 1.42), boite('b', 'storage', 3.95, 0.19, [1.62, 0.37, 0.7], 1.39)];
    const o = [GAUCHE, LV, LONG, a, b];
    expect(pose('a', o).yb).toBeCloseTo(pose('b', o).yb, 3);
    expect(dessus(pose('a', o))).toBeCloseTo(dessus(pose('b', o)), 3);
    expect(pose('a', o).yb).toBeGreaterThan(1.3);
    // Un meuble au-dessus de la hotte, trente centimètres plus haut : il y reste.
    expect(pose('a', [GAUCHE, LV, LONG, boite('a', 'storage', 1.68, 0.18, [0.82, 0.35, 0.4], 1.75), b]).yb).toBeCloseTo(1.75, 2);
  });

  it('tourne ses portes vers la cuisine, son débord vers les tabourets', () => {
    const ilot = (tour: number) => boite('i', 'storage', 2.35, 2.35, [1.72, 0.88, 0.91], 0, tour);
    const tabouret = boite('t', 'chair', 2.2, 3, [0.42, 0.42, 0.98], 0, 0, { attributes: ['ChairType:stool'] });
    for (const tour of [0, 2]) {
      const p = pose('i', [GAUCHE, LV, LONG, ilot(tour), tabouret]);
      expect(p.modele).toBe('ilotRepas');
      // L'avant, en −z local, regarde le nord.
      expect(Math.cos(p.yaw)).toBeCloseTo(1, 3);
      const nu = pose('i', [GAUCHE, LV, LONG, ilot(tour)]);
      expect(nu.modele).toBe('ilot');
      expect(Math.cos(nu.yaw)).toBeCloseTo(1, 3);
    }
  });
});
