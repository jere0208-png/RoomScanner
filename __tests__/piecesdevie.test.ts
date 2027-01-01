/**
 * LA CHAMBRE ET LE SÉJOUR D'UN VRAI SCAN — des boîtes RoomPlan, brunes de nuit :
 * l'armoire lue en deux, la commode aux cotes d'un meuble de cuisine, la télé
 * qui s'enfonce dans son meuble, le bureau qui n'est qu'une « table ».
 */
import type { ObjectData } from 'react-native-room-scan';
import { teinteDAppareil, versLab, rgbDe } from '../src/geometry/appearance';
import { eclairerLeReleve } from '../src/geometry/couleursMurs';
import type { WallSeg } from '../src/geometry/floorplan';
import { fabriquer, matiereDeFacade, modeleDe, PAR_SOMMET, type Commande, type ModeleLocal, type PoseDeMeuble } from '../src/geometry/modeles3d';
import { deciderLesMeubles, deviner, reunirLesRangements } from '../src/geometry/piecesDeVie';
import { rangerLeReleve } from '../src/geometry/salleDeBainsRelevee';
import { buildScene, type ScenePalette } from '../src/geometry/scene3d';

const LU = '#7f7c79';
const mur = (id: string, ax: number, az: number, bx: number, bz: number, color?: string): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, color });
const MURS = [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 4.2), mur('s', 4, 4.2, 0, 4.2), mur('o', 0, 4.2, 0, 0)];
/** `tour` en quarts : 0, l'avant vers −z. */
const boite = (id: string, category: string, x: number, z: number, [w, d, h]: number[], bas = 0, tour = 0, plus: Record<string, unknown> = {}): ObjectData => {
  const [c, s] = [Math.cos((tour * Math.PI) / 2), Math.sin((tour * Math.PI) / 2)];
  return { id, category, width: w, depth: d, height: h, color: LU, transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, bas + h / 2, z, 1], ...plus } as ObjectData;
};
const LIT = boite('lit', 'bed', 1, 2.1, [1.62, 2.05, 0.56], 0, 3);
const GAUCHE = (plus = {}) => boite('g', 'storage', 2.42, 0.32, [0.96, 0.6, 2.14], 0, 2, plus);
const DROITE = (plus = {}) => boite('d', 'storage', 3.35, 0.29, [0.88, 0.53, 1.93], -0.03, 2, plus);
const COMMODE = boite('c', 'storage', 1.35, 3.92, [0.82, 0.5, 0.84]);

const PAL = Object.fromEntries(
  ['floor', 'floorStroke', 'wall', 'wallStroke', 'wallTop', 'wallTopStroke', 'opening', 'door', 'window', 'passage', 'object', 'objectTop', 'objectStroke'].map((k) => [k, '#DDDDDD']),
) as unknown as ScenePalette;
const poses = (objets: ObjectData[], murs = MURS): PoseDeMeuble[] => buildScene(murs, [], deciderLesMeubles(objets, murs, [{ id: 'p' }]), { palette: PAL, showTextures: true }).meubles!;
const pose = (id: string, objets: ObjectData[], murs = MURS) => poses(objets, murs).find((p) => p.id === id)!;
const mats = (m: ModeleLocal) => new Set(m.groupes.map((g) => g.mat));
const lesZ = (m: ModeleLocal) => m.groupes.flatMap((g) => Array.from({ length: g.v.length / PAR_SOMMET }, (_, k) => g.v[k * PAR_SOMMET + 2]));

describe('L’armoire lue en deux boîtes', () => {
  it('n’en fait qu’une, à la plus haute et à la plus profonde, sans changer de place', () => {
    const out = reunirLesRangements([LIT, GAUCHE(), DROITE()]);
    expect(out.map((o) => o.id)).toEqual(['lit', 'g']);
    const a = out[1];
    expect(a.width).toBeCloseTo(1.85, 2);
    expect(a.depth).toBeCloseTo(0.6, 2);
    expect(a.transform[12] - a.width / 2).toBeCloseTo(2.42 - 0.48, 2);
    expect(a.transform[12] + a.width / 2).toBeCloseTo(3.35 + 0.44, 2);
    expect(a.transform[13] + a.height / 2).toBeCloseTo(2.14, 2);
    expect(reunirLesRangements(out)).toBe(out);
    expect(rangerLeReleve([LIT, GAUCHE(), DROITE()], MURS)).toHaveLength(2);
  });

  it('deux meubles restent deux : écartés, d’une autre teinte, d’une autre hauteur, ouverts et fermés, choisis au catalogue, en cuisine', () => {
    const decale = { ...DROITE(), transform: DROITE().transform.map((v, k) => (k === 12 ? v + 0.15 : v)) };
    for (const l of [
      [GAUCHE(), decale],
      [GAUCHE(), DROITE({ color: '#3E3230' })],
      [GAUCHE(), DROITE({ height: 1.6 })],
      [GAUCHE({ attributes: ['StorageType:cabinet'] }), DROITE({ attributes: ['StorageType:shelf'] })],
      [GAUCHE({ modele: 'armoire' }), DROITE()],
      [GAUCHE(), DROITE(), boite('f', 'refrigerator', 1, 1, [0.6, 0.6, 1.8])],
      [COMMODE, boite('c2', 'storage', 2.17, 3.92, [0.82, 0.5, 0.95])],
      [GAUCHE({ width: 2 }), boite('d', 'storage', 4.4, 0.32, [1.96, 0.6, 2.14], 0, 2)],
    ]) expect(reunirLesRangements(l)).toBe(l);
  });
});

/** Une pièce dont on ne sait rien : ses meubles seuls parlent. */
const dessin = (o: ObjectData, voisins: ObjectData[]) => deviner(o, voisins, 0, { usage: 'autre', cuisine: false });

describe('Ce qui l’entoure dit à quoi sert un meuble', () => {
  it('une commode de chambre n’a ni plan de travail ni plinthe de cuisine', () => {
    const p = pose('c', [LIT, COMMODE]);
    expect(p.modele).toBe('commode');
    expect(mats(modeleDe(p)).has('pierre')).toBe(false);
    // Deux colonnes de tiroirs quand elle est large ; un buffet au séjour ; en cuisine, rien ne change.
    expect(dessin({ ...COMMODE, width: 1.6 }, [LIT])).toBe('commodeLarge');
    expect(dessin({ ...COMMODE, width: 1.6 }, [boite('s', 'sofa', 2, 1, [2, 0.9, 0.8])])).toBe('buffet');
    expect(dessin(COMMODE, [boite('e', 'sink', 1, 1, [0.5, 0.5, 0.2])])).toBe('');
  });

  it('ce qui est nommé, suspendu, ouvert ou trop haut garde son dessin', () => {
    const [choisi] = deciderLesMeubles([{ ...COMMODE, modele: 'biblio' } as ObjectData], MURS, []);
    expect(choisi.devine).toBeUndefined();
    expect(dessin(boite('c', 'storage', 1.35, 3.92, [0.82, 0.5, 0.84], 1.2), [LIT])).toBe('');
    expect(dessin({ ...COMMODE, attributes: ['StorageType:shelf'] } as ObjectData, [LIT])).toBe('');
    expect(dessin(GAUCHE(), [LIT])).toBe('armoire');
  });

  it('sous une télé, un meuble TV ; la télé se pose dessus, ni dedans ni au-dessus', () => {
    const meuble = boite('m', 'storage', 2, 0.25, [1.62, 0.42, 0.47], 0, 2);
    for (const bas of [0.43, 0.55]) {
      const tele = boite('t', 'television', 2, 0.24, [1.24, 0.22, 0.75], bas, 2);
      expect(pose('m', [meuble, tele]).modele).toBe('meubleTv');
      expect(pose('t', [meuble, tele]).yb).toBeCloseTo(0.47, 3);
    }
  });

  it('une télé que rien ne porte tient au mur : sans pied, à quatre centimètres', () => {
    const tele = boite('t', 'television', 2, 0.14, [1.24, 0.22, 0.75], 0.62, 2);
    const p = pose('t', [tele]);
    expect(p.attributes).toContain('AuMur:oui');
    expect(p.yb).toBeCloseTo(0.62, 2);
    expect(Math.min(...lesZ(modeleDe(p)))).toBeGreaterThan(0.11 - 0.1);
  });

  it('une table devient un bureau avec son fauteuil à roulettes, ou dans une chambre ; sinon elle reste une table', () => {
    const table = boite('b', 'table', 3.68, 1.6, [1.16, 0.58, 0.73], 0, 1);
    const roulant = boite('r', 'chair', 3.16, 1.6, [0.56, 0.58, 0.92], 0, 1, { attributes: ['ChairType:swivel'] });
    const chaise = (id: string, z: number) => boite(id, 'chair', 3.1, z, [0.45, 0.5, 0.9], 0, 1);
    expect(dessin(table, [roulant])).toBe('bureau');
    expect(dessin(table, [LIT])).toBe('bureau');
    expect(dessin(table, [])).toBe('');
    expect(dessin(table, [LIT, chaise('1', 1.3), chaise('2', 1.9)])).toBe('');
    expect(dessin(table, [LIT, boite('s', 'sofa', 2, 1, [2, 0.9, 0.8])])).toBe('');
  });

  it('un siège large est un fauteuil, pas une chaise élargie', () => {
    expect(dessin(boite('f', 'chair', 2, 2, [0.78, 0.8, 0.83]), [])).toBe('fauteuil');
    expect(dessin(boite('f', 'chair', 2, 2, [0.5, 0.55, 0.9]), [])).toBe('');
    expect(dessin(boite('f', 'chair', 2, 2, [0.7, 0.7, 1.1], 0, 0, { attributes: ['ChairType:swivel'] }), [])).toBe('');
  });
});

describe('La nuit se compense sur les meubles comme sur les murs', () => {
  const nuit = MURS.map((m) => ({ ...m, color: '#8f8f8f' }));
  const clarte = (hex?: string) => versLab(...rgbDe(hex!))[0];
  it('une armoire de la clarté des murs redevient claire avec eux ; de jour, rien ne bouge', () => {
    expect(clarte(pose('g', [GAUCHE()], nuit).color)).toBeGreaterThan(75);
    expect(pose('g', [GAUCHE()], MURS.map((m) => ({ ...m, color: '#E8E4DC' }))).color).toBe(LU);
    const { jour } = eclairerLeReleve([{ id: 'a', piece: '', longueur: 3, hauteur: 2.5, color: '#E8E4DC', baies: [] }]);
    expect(jour('#504334')).toBe('#504334');
    // La couleur choisie ne passe jamais par là.
    expect(pose('g', [GAUCHE({ teinte: '#123456' })], nuit).color).toBe('#123456');
  });

  it('un bois sombre ne sort pas mauve ; un violet franc reste violet', () => {
    const [r, g, b] = rgbDe(teinteDAppareil('storage', '#443c41')!);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
    expect(teinteDAppareil('storage', '#7A3E8C')).toBe('#7A3E8C');
    expect(teinteDAppareil('storage', '#6B5744')).toBe('#6B5744');
  });

  it('une façade brune garde son fil, une façade grise ou blanche est une laque', () => {
    const mat = (teinte: string) => matiereDeFacade({ teinte } as Commande);
    expect([mat('#877060'), mat('#cdc4b9'), mat('#F4F2EE'), mat('#3E5C76')]).toEqual(['bois', 'laque', 'laque', 'laque']);
  });
});

it('un lavabo relevé jusqu’au sol, étroit — une colonne, un lave-mains : aucun meuble dessous', () => {
  for (const [W, D, H] of [[0.46, 0.4, 0.86], [0.49, 0.46, 0.84], [0.4, 0.28, 0.86]]) {
    const m = fabriquer('sink', { W, D, H }, { modele: '', attributs: [], hasard: () => 0.5 });
    expect([...mats(m)].sort()).toEqual(['ceramique', 'chrome']);
  }
});
