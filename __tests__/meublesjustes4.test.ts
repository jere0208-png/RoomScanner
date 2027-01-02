/**
 * LES ÉPAISSEURS ET LES PLACES DU VRAI — quatrième lot du 3D (02/01/2027) : un verre de table avait l'épaisseur
 * d'un plateau de bois, une cheminée peu profonde sortait de sa cote, une étagère d'angle restait au milieu d'un mur.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined), multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));
import { CATALOG_ITEMS, catalogItem } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { modeleDe, PAR_SOMMET } from '../src/geometry/modeles3d';
import { appliquerLeReglage, reglagesDuMeuble } from '../src/geometry/reglagesDuMeuble';
import { useScanStore } from '../src/store/scanStore';

const dessin = (cle: string, attributes: string[] = [], cotes: Partial<{ width: number; depth: number; height: number }> = {}) => {
  const i = catalogItem(cle)!;
  return modeleDe({ id: cle, category: i.category, modele: cle, width: i.w, depth: i.d, height: i.h, cx: 0, cz: 0, yaw: 0, yb: 0, attributes, ...cotes } as never);
};
/** Les hauteurs des sommets d'une matière (mm), sans doublon. */
const hauteurs = (m: ReturnType<typeof modeleDe>, mat: string) =>
  [...new Set(m.groupes.filter((g) => g.mat === mat).flatMap((g) => g.v.filter((_, k) => k % PAR_SOMMET === 1).map((y) => Math.round(y * 1000))))].sort((a, b) => a - b);

describe('un plateau de verre a dix millimètres, et son piètement monte jusqu’à lui', () => {
  // Toutes celles dont la fiche propose le verre.
  const tables = CATALOG_ITEMS.filter((i) => reglagesDuMeuble({ category: i.category, modele: i.key, width: i.w, depth: i.d, height: i.h } as never).some((r) => r.cle === 'Plateau' && (r as { choix: { valeur: string }[] }).choix.some((c) => c.valeur === 'verre'))).map((i) => i.key);
  it('il y en a', () => expect(tables.length).toBeGreaterThan(8));
  it.each(tables)('%s', (cle) => {
    const m = dessin(cle, ['Plateau:verre']);
    const y = hauteurs(m, 'verre');
    expect(y.length).toBeGreaterThan(1);
    const haut = y[y.length - 1];
    const sien = y.filter((v) => v > haut - 60);
    expect(haut - sien[0]).toBeLessThanOrEqual(11);
    expect(haut - sien[0]).toBeGreaterThanOrEqual(8);
    // Rien entre le piètement et le verre : il ne flotte pas.
    const autres = m.groupes.filter((g) => g.mat !== 'verre' && g.mat !== 'ombre').flatMap((g) => g.v.filter((_, k) => k % PAR_SOMMET === 1));
    expect(sien[0] - Math.max(...autres) * 1000).toBeLessThan(3);
  });
  it('un plateau de bois garde la sienne', () => {
    const y = hauteurs(dessin('tableTreteaux'), 'bois');
    expect(y.some((v) => v >= 719 && v <= 721)).toBe(true);
  });
});

describe('une tablette de verre se règle en millimètres de verre', () => {
  const i = catalogItem('etagereMurale') ?? catalogItem('etagereEquerres')!;
  const o = { id: 'e', category: i.category, modele: i.key, width: i.w, depth: i.d, height: i.h, attributes: [] as string[] };
  const epaisseur = (x: typeof o) => reglagesDuMeuble(x as never).find((r) => r.cle === 'Epaisseur') as { valeur: number; min: number; max: number };
  it('huit en verre, la sienne au retour du bois, et le curseur le dit', () => {
    const bois = { ...o, ...appliquerLeReglage(o as never, 'Epaisseur', 4 as never) } as typeof o;
    const verre = { ...bois, ...appliquerLeReglage(bois as never, 'Matiere', 'verre' as never) } as typeof o;
    expect(epaisseur(bois).valeur).toBe(4);
    expect(epaisseur(verre)).toMatchObject({ valeur: 0.8, min: 0.6, max: 1.2 });
    const dix = { ...verre, ...appliquerLeReglage(verre as never, 'Epaisseur', 1 as never) } as typeof o;
    expect(epaisseur(dix).valeur).toBe(1);
    const chene = { ...verre, ...appliquerLeReglage(verre as never, 'Matiere', 'chene' as never) } as typeof o;
    expect(epaisseur(chene).valeur).toBe(4);
    expect(epaisseur({ ...dix, ...appliquerLeReglage(dix as never, 'Matiere', 'chene' as never) } as typeof o).valeur).toBe(2.5);
  });
});

it.each([0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.55, 0.8])('une cheminée de %s m de profondeur tient dans sa cote, feu et bûches devant le fond', (depth) => {
  for (const width of [0.8, 1.3, 2]) {
    const m = dessin('cheminee', [], { depth, width });
    const z = m.groupes.filter((g) => g.mat !== 'ombre').flatMap((g) => g.v.filter((_, k) => k % PAR_SOMMET === 2));
    expect(Math.min(...z)).toBeGreaterThanOrEqual(-depth / 2 - 0.0005);
    expect(Math.max(...z)).toBeLessThanOrEqual(depth / 2 + 0.0005);
  }
});

describe('sans angle libre, l’étagère d’angle finit une rangée', () => {
  const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as unknown as WallSeg;
  const st = () => useScanStore.getState();
  const poser = (cle: string, x: number, z: number, auto: boolean) => { const id = st().addObject(catalogItem(cle)!, x, z, auto); return st().objects.find((o) => o.id === id)!; };
  const piece = (coins: [number, number][]) => {
    st().reset();
    useScanStore.setState({ walls: [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('w', 0, 4, 0, 0)], openings: [], objects: [], rooms: [{ id: 'r1', name: 'Chambre', floor: null }] as never });
    for (const [x, z] of coins) poser('armoire', x, z, false);
  };
  /** Ses deux côtés fermés, le dos et la droite : à combien du mur ou du meuble le plus proche (m) ? */
  const jours = (e: { transform: number[]; width: number; depth: number; id: string }) => {
    const [cx, cz, c, s] = [e.transform[12], e.transform[14], e.transform[0], e.transform[2]];
    return [[c, s, e.width / 2], [-s, c, e.depth / 2]].map(([dx, dz, demi]) => {
      for (let d = 0; d < 1; d += 0.01) {
        const [x, z] = [cx + dx * (demi + d), cz + dz * (demi + d)];
        if (x < 0.05 || z < 0.05 || x > 4.95 || z > 3.95) return d;
        if (st().objects.some((o) => o.id !== e.id && Math.abs((x - o.transform[12]) * o.transform[0] + (z - o.transform[14]) * o.transform[2]) < o.width / 2 && Math.abs((z - o.transform[14]) * o.transform[0] - (x - o.transform[12]) * o.transform[2]) < o.depth / 2)) return d;
      }
      return 1;
    });
  };
  it.each([['des angles libres', [] as [number, number][]], ['quatre armoires dans les angles', [[0.6, 0.35], [4.4, 0.35], [0.6, 3.65], [4.4, 3.65]] as [number, number][]]])('%s : son dos et sa droite touchent', (_n, coins) => {
    piece(coins);
    const e = poser('etagereAngle', 2.5, 2, true);
    for (const j of jours(e)) expect(j).toBeLessThan(0.06);
  });
});

describe('ce qui faisait le moins vrai dans un logement meublé', () => {
  const fenetre = (type: string, Vantaux: number, W: number, H: number, sens = 1) =>
    modeleDe({ id: 'f', category: 'fenetre3d', width: W, depth: 0.2, height: H, cx: 0, cz: 0, yaw: 0, yb: 0.9, attributes: [`FenetreType:${type}`, `Vantaux:${Vantaux}`, `FenetreSens:${sens}`, 'Vitrage:jour'] } as never);
  const jours = (m: ReturnType<typeof modeleDe>, mat: string) => m.groupes.filter((g) => g.mat === mat).flatMap((g) => g.v.filter((_, k) => k % PAR_SOMMET === 6));

  it.each([['fenetre', 1, 0.6, 0.6], ['fenetre', 2, 1.2, 1.35], ['portefenetre', 2, 1.4, 2.15], ['coulissant', 2, 2.2, 2.15], ['coulissant', 3, 3, 2.15]] as [string, number, number, number][])('%s à %d : ses joints se lisent, sa poignée est de métal, et elle ne coûte pas plus', (type, n, W, H) => {
    for (const sens of [1, -1]) {
      const m = fenetre(type, n, W, H, sens);
      const j = jours(m, 'laque');
      // Le joint gris autour du verre, l'ombre entre l'ouvrant et le dormant, le biais de la parclose.
      expect(j.some((v) => v < 0.35)).toBe(true);
      expect(j.some((v) => v > 0.45 && v < 0.55)).toBe(true);
      expect(j.some((v) => v > 0.75 && v < 0.98)).toBe(true);
      expect(m.groupes.some((g) => g.mat === 'inox')).toBe(true);
      // Ce qu'elles coûtaient quand elles n'étaient qu'un aplat : 48 pour le dormant, 60 par vantail, 100 de poignée.
      expect(m.triangles).toBeLessThanOrEqual(48 + 72 * n + 100);
    }
  });

  it('une feuille est effilée au bout, et deux voisines n’ont pas le même ton', () => {
    const g = dessin('plante').groupes.filter((q) => q.mat === 'feuillage');
    const tons = new Set(g.flatMap((q) => q.v.filter((_, k) => k % PAR_SOMMET === 6).map((v) => Math.round(v * 50))));
    expect(tons.size).toBeGreaterThan(12);
  });

  it('la frange d’un tapis est de la laine du tapis : des mèches fines, pas des languettes blanches', () => {
    const m = dessin('tapis');
    expect(m.groupes.filter((g) => g.mat === 'tissu').map((g) => g.couleur)).toHaveLength(2);
    expect(m.triangles).toBeLessThan(174 * 1.15);
  });
});
