/**
 * LA SALLE DE BAINS D'UN VRAI SCAN — des boîtes RoomPlan, brunes de nuit, dos à
 * la pièce, la cuve perchée sur son meuble, la baignoire relevée en long.
 */
import type { ObjectData } from 'react-native-room-scan';
import { teinteDAppareil } from '../src/geometry/appearance';
import type { WallSeg } from '../src/geometry/floorplan';
import { fabriquer, PAR_SOMMET, TEINTES, type ModeleLocal, type PoseDeMeuble } from '../src/geometry/modeles3d';
import { rangerLeReleve } from '../src/geometry/salleDeBainsRelevee';
import { buildScene, type ScenePalette } from '../src/geometry/scene3d';

const BRUN = '#6f6963';
const BOIS = '#61564d';
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 });
const MURS = [mur('n', 0, 0, 2.8, 0), mur('e', 2.8, 0, 2.8, 2.4), mur('s', 2.8, 2.4, 0, 2.4), mur('o', 0, 2.4, 0, 0)];
/** `tour` en quarts : 0, l'avant vers −z. */
const boite = (id: string, category: string, x: number, z: number, [w, d, h]: number[], bas = 0, tour = 0, plus: Partial<ObjectData> = {}): ObjectData => {
  const [c, s] = [Math.cos((tour * Math.PI) / 2), Math.sin((tour * Math.PI) / 2)];
  return { id, category, width: w, depth: d, height: h, color: BRUN, transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, bas + h / 2, z, 1], ...plus };
};
const MEUBLE = (plus: Partial<ObjectData> = {}) => boite('meuble', 'storage', 0.62, 2.15, [0.79, 0.47, 0.84], 0, 0, { color: BOIS, ...plus });
const CUVE = (bas = 0.7) => boite('cuve', 'sink', 0.64, 2.14, [0.5, 0.4, 0.19], bas);
const WC = (h = 0.42) => boite('wc', 'toilet', 2.5, 1.5, [0.37, 0.55, h], 0, 3);
const BAIN = () => boite('bain', 'bathtub', 1.93, 0.37, [1.68, 0.72, 0.56], 0, 2);

const PAL: ScenePalette = {
  floor: '#EEEEEE',
  floorStroke: '#CCCCCC',
  wall: '#FFFFFF',
  wallStroke: '#888888',
  wallTop: '#F4F4F4',
  wallTopStroke: '#949494',
  opening: '#B9C2CE',
  door: '#E8A13B',
  window: '#3EB8E5',
  passage: '#2F6BFF',
  object: '#D8E1F2',
  objectTop: '#E9EEF9',
  objectStroke: '#9FACBF',
};
const poses = (objets: ObjectData[]): PoseDeMeuble[] => buildScene(MURS, [], objets, { palette: PAL, showTextures: true }).meubles!;

const faire = (category: string, [W, D, H]: number[], o: Record<string, unknown> = {}): ModeleLocal =>
  fabriquer(category, { W, D, H }, { modele: '', attributs: [], hasard: () => 0.5, ...o } as never);
const sommets = (m: ModeleLocal, garde: (g: { mat: string; couleur: string }) => boolean = () => true) =>
  m.groupes.filter(garde).flatMap((g) => Array.from({ length: g.v.length / PAR_SOMMET }, (_, k) => {
    const [x, y, z, , ny] = g.v.slice(k * PAR_SOMMET, (k + 1) * PAR_SOMMET);
    return { x, y, z, ny };
  }));
const de = (mat: string) => (g: { mat: string }) => g.mat === mat;
const bornes = (l: number[]) => [Math.min(...l), Math.max(...l)];

describe('La vasque et son meuble ne font qu’un', () => {
  it('une cuve perchée sur un rangement de salle d’eau : un meuble vasque, à l’emprise du rangement, à sa couleur', () => {
    const out = rangerLeReleve([MEUBLE(), CUVE(), WC()], MURS);
    expect(out.map((o) => o.category)).toEqual(['sink', 'toilet']);
    const v = out[0];
    expect(v).toMatchObject({ id: 'cuve', modele: 'meubleVasque', width: 0.79, depth: 0.47, color: BOIS, attributes: ['Vasque:0.05'] });
    expect(v.height).toBeCloseTo(0.89, 5);
    expect(v.transform[13]).toBeCloseTo(0.445, 5);
    // Sa couleur reste celle du meuble ; un relevé déjà rangé ne change plus.
    expect(teinteDAppareil(v.category, v.color, v.modele)).toBe(BOIS);
    expect(rangerLeReleve(out, MURS)).toBe(out);
  });

  it('deux cuves : une double vasque', () => {
    const large = MEUBLE({ width: 1.3 });
    const out = rangerLeReleve([large, CUVE(), { ...CUVE(), id: 'cuve2', transform: CUVE().transform.map((v, k) => (k === 12 ? 1 : v)) }, WC()], MURS);
    expect(out).toHaveLength(2);
    expect(out[0].modele).toBe('doubleVasque');
  });

  it('sans cuve au-dessus, avec une cuisson dans la pièce, ou déjà choisi au catalogue : rien ne change', () => {
    for (const l of [
      [MEUBLE(), WC()],
      [MEUBLE(), { ...CUVE(), transform: CUVE().transform.map((v, k) => (k === 12 ? 2 : v)) }, WC()],
      [MEUBLE(), CUVE(), boite('four', 'oven', 2, 1, [0.6, 0.6, 0.6])],
      [MEUBLE({ modele: 'commode' }), CUVE(), WC()],
    ]) expect(rangerLeReleve(l, MURS)).toBe(l);
  });

  it('presque au ras du meuble, la cuve est moulée dans le plan ; dix centimètres plus haut, elle est posée dessus', () => {
    const vu = (v: string) => faire('sink', [0.79, 0.47, 0.89], { modele: 'meubleVasque', teinte: BOIS, attributs: [`Vasque:${v}`] });
    const fond = (m: ModeleLocal) => Math.min(...sommets(m, de('ceramique')).filter((s) => s.ny > 0.9).map((s) => s.y));
    expect(fond(vu('0.05'))).toBeCloseTo(0.89 - 0.105, 3);
    expect(fond(vu('0.14'))).toBeGreaterThan(0.74);
    // Le brun lu garde son fil ; le caisson, ouvert sous la cuve, ne la bouche pas.
    expect(vu('0.05').groupes.some((g) => g.mat === 'bois' && g.couleur === BOIS)).toBe(true);
    expect(sommets(vu('0.05'), de('bois')).filter((s) => s.ny > 0.9 && s.y > 0.8 && Math.abs(s.z) < 0.15)).toEqual([]);
    expect(vu('0.05').triangles).toBeLessThan(700);
  });
});

describe('Une cuve relevée seule', () => {
  it.each([[0.4, 0.24, 0.16], [0.5, 0.4, 0.2], [1, 0.45, 0.2]])('perchée, %s × %s × %s : un lavabo qui a un fond, le bec au-dessus', (W, D, H) => {
    const m = faire('sink', [W, D, H], { suspendu: true });
    const cer = sommets(m, de('ceramique'));
    expect(H - Math.min(...cer.filter((s) => s.ny > 0.99).map((s) => s.y))).toBeGreaterThan(0.07);
    const bonde = sommets(m, de('chrome')).filter((s) => Math.abs(s.y - (H - Math.min(0.14, Math.max(0.1, H)) + 0.024)) < 1e-6);
    const [z0, z1] = bornes(bonde.map((s) => s.z));
    expect(z0).toBeGreaterThan(-D / 2 + 0.03);
    expect(z1).toBeLessThan(D / 2 - 0.06);
  });

  it('relevée jusqu’au sol, il y a un meuble dessous ; étroite, c’est un lave-mains', () => {
    expect(faire('sink', [0.62, 0.46, 0.86]).groupes.some((g) => g.mat === 'bois')).toBe(true);
    expect(faire('sink', [0.4, 0.28, 0.86]).groupes.some((g) => g.mat === 'bois')).toBe(false);
  });
});

describe('Le WC', () => {
  it('une boîte de 42 cm est une cuvette suspendue, à sa hauteur, sans réservoir', () => {
    const cer = sommets(faire('toilet', [0.37, 0.55, 0.42]), de('ceramique'));
    const [bas, haut] = bornes(cer.map((s) => s.y));
    expect(bas).toBeCloseTo(0.1, 3);
    expect(haut).toBeCloseTo(0.39, 3);
  });

  it('sa plaque est au mur, et seulement s’il y en a un', () => {
    const contre = poses([WC()])[0];
    // La boîte s'arrête à 2,5 cm du mur : la cuvette et la plaque, elles, le touchent.
    expect(contre.attributes).toEqual(['MurDerriere:0.025']);
    expect(Math.max(...sommets(faire('toilet', [0.37, 0.55, 0.42], { attributs: contre.attributes })).map((s) => s.z))).toBeCloseTo(0.275 + 0.025, 3);
    const loin = poses([{ ...WC(), transform: WC().transform.map((v, k) => (k === 12 ? 1.5 : v)) }])[0];
    expect(loin.attributes ?? []).toEqual([]);
    const haut = (attributs: string[]) => Math.max(...sommets(faire('toilet', [0.37, 0.55, 0.42], { attributs })).map((s) => s.y));
    expect(haut(['MurDerriere:0.01'])).toBeCloseTo(1.08, 2);
    expect(haut([])).toBeCloseTo(0.42, 2);
  });

  it.each([['', 0.67, 0.78], ['wc', 0.7, 0.8], ['wcSuspendu', 0.7, 1.1], ['', 0.55, 0.42]])('%s : dans son emprise, moins lourd qu’avant', (modele, D, H) => {
    const m = faire('toilet', [0.4, D, H], { modele });
    for (const s of sommets(m)) {
      expect(Math.abs(s.x)).toBeLessThanOrEqual(0.2 + 1e-6);
      expect(Math.abs(s.z)).toBeLessThanOrEqual(D / 2 + 1e-6);
    }
    expect(m.triangles).toBeLessThan(700);
  });
});

describe('La baignoire', () => {
  const bec = (m: ModeleLocal) => sommets(m, de('chrome')).filter((s) => s.y > 0.57);
  it('relevée en long, elle est la même, tournée d’un quart', () => {
    const [droite, long] = [faire('bathtub', [1.69, 0.72, 0.57]), faire('bathtub', [0.72, 1.69, 0.57])];
    expect(long.triangles).toBe(droite.triangles);
    const [x0, x1] = bornes(sommets(long).map((s) => s.x));
    const [z0, z1] = bornes(sommets(long).map((s) => s.z));
    expect(x1 - x0).toBeCloseTo(0.72, 2);
    expect(z1 - z0).toBeCloseTo(1.69, 2);
  });

  it('le bec coule dans la cuve, au bout qui touche un mur', () => {
    const libre = bec(faire('bathtub', [1.7, 0.75, 0.57]));
    // Le bord fait sept centimètres : le bec va au-delà, au milieu de la largeur.
    expect(Math.min(...libre.map((s) => s.x))).toBeLessThan(0.85 - 0.07 - 0.1);
    expect(Math.abs(libre.reduce((t, s) => t + s.z, 0) / libre.length)).toBeLessThan(0.02);
    const p = poses([BAIN()])[0];
    // Son bout de droite, dans la pièce, touche le mur est : gauche ou droite selon le sens où elle est posée.
    const ou = p.attributes!.find((a) => a.startsWith('BaignoireMur:'))!.split(':')[1];
    const m = bec(faire('bathtub', [p.width, p.depth, p.height], { attributs: p.attributes }));
    const monde = m.map((s) => p.cx + s.x * Math.cos(p.yaw) - s.z * Math.sin(p.yaw));
    expect(['gauche', 'droite']).toContain(ou);
    expect(Math.min(...monde)).toBeGreaterThan(2.3);
  });

  it('en long contre un mur, le bec est à ce bout-là', () => {
    const p = poses([boite('bain', 'bathtub', 0.38, 1.53, [0.72, 1.69, 0.57])])[0];
    const m = bec(faire('bathtub', [p.width, p.depth, p.height], { attributs: p.attributes }));
    const monde = m.map((s) => p.cz + s.x * Math.sin(p.yaw) + s.z * Math.cos(p.yaw));
    expect(Math.min(...monde)).toBeGreaterThan(1.9);
  });
});

describe('La céramique lue brune', () => {
  it('reste blanche', () => {
    for (const c of ['toilet', 'bathtub', 'sink']) expect(teinteDAppareil(c, BRUN)).toBeUndefined();
    for (const p of poses([WC(), BAIN()])) expect(p.color).toBeUndefined();
    expect(faire('toilet', [0.37, 0.67, 0.78]).groupes.map((g) => g.couleur)).toContain(TEINTES.ceramique);
  });
});
