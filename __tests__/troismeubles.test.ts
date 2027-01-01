/**
 * CUISINE, TABLE, CHAISE — les trois meubles posés partout qui sonnaient le
 * plus faux : du bois veiné en travers, une joue blanche jusqu'au sol, une
 * caisse en guise de chaise, un plaid qui perçait la couette.
 */
import { fabriquer, PAR_SOMMET, TEINTES, type ModeleLocal } from '../src/geometry/modeles3d';

type Sommet = { x: number; y: number; z: number; nx: number; ny: number; nz: number; fil: number };
const faire = (categorie: string, modele: string, W: number, D: number, H: number): ModeleLocal =>
  fabriquer(categorie, { W, D, H }, { modele, attributs: [], hasard: () => 0.5 } as never);
const sommets = (m: ModeleLocal, garde: (g: ModeleLocal['groupes'][number]) => boolean): Sommet[] =>
  m.groupes.filter(garde).flatMap((g) => Array.from({ length: g.v.length / PAR_SOMMET }, (_, k) => {
    const [x, y, z, nx, ny, nz, , fil] = g.v.slice(k * PAR_SOMMET, (k + 1) * PAR_SOMMET);
    return { x, y, z, nx, ny, nz, fil };
  }));
const bois = (g: ModeleLocal['groupes'][number]) => g.mat === 'bois';

describe('Une cuisine se débite dans un seul sens', () => {
  it.each([
    ['storage', 'meubleBas', 0.6, 0.6, 0.9],
    ['storage', 'meubleBas120', 1.2, 0.6, 0.9],
    ['storage', 'ilot', 1.2, 0.9, 0.9],
    ['stove', 'plaque', 0.6, 0.6, 0.9],
    ['dishwasher', 'lv', 0.6, 0.6, 0.9],
    ['sink', 'evier', 0.8, 0.6, 0.9],
    ['oven', 'colonneFour', 0.6, 0.6, 2.1],
  ])('%s %s : toutes les façades et les joues sont veinées debout', (cat, cle, W, D, H) => {
    const faces = sommets(faire(cat, cle, W, D, H), bois).filter((s) => Math.abs(s.nz) > 0.95 || Math.abs(s.nx) > 0.95);
    expect(faces.length).toBeGreaterThan(8);
    expect(faces.filter((s) => s.fil !== 1)).toEqual([]);
  });

  it('la colonne four repose sur une plinthe en retrait : aucune joue claire ne touche le sol', () => {
    const m = faire('oven', 'colonneFour', 0.6, 0.6, 2.1);
    expect(sommets(m, (g) => g.couleur !== TEINTES.anthracite).every((s) => s.y > 0.09)).toBe(true);
    const plinthe = sommets(m, (g) => g.couleur === TEINTES.anthracite);
    expect(Math.min(...plinthe.map((s) => s.y))).toBe(0);
    // Au même aplomb que celle du meuble bas voisin.
    const voisine = sommets(faire('storage', 'meubleBas', 0.6, 0.6, 0.9), (g) => g.couleur === TEINTES.anthracite);
    expect(Math.min(...plinthe.map((s) => s.z))).toBeCloseTo(Math.min(...voisine.map((s) => s.z)), 6);
  });

  it('la cuve de l’évier est sous le plan : on en voit le chant', () => {
    const cuve = sommets(faire('sink', 'evier', 0.8, 0.6, 0.9), (g) => g.mat === 'inox' && g.couleur === TEINTES.inox).filter((s) => s.y > 0.6 && Math.abs(s.x) < 0.33 && s.z > -0.23 && s.z < 0.17);
    expect(cuve.length).toBeGreaterThan(20);
    expect(Math.max(...cuve.map((s) => s.y))).toBeLessThan(0.9 - 0.03);
  });
});

describe('Une table et sa chaise', () => {
  it('les pieds de la table sont veinés dans leur longueur, plus fins au sol qu’en haut', () => {
    const pieds = sommets(faire('table', 'tableRepas', 1.6, 0.9, 0.75), bois).filter((s) => s.y === 0 || (s.y > 0.72 && s.y < 0.73 && s.fil === 1));
    expect(pieds.every((s) => s.fil === 1)).toBe(true);
    const large = (l: Sommet[]) => Math.max(...l.map((s) => s.x)) - Math.min(...l.map((s) => s.x));
    const coin = pieds.filter((s) => s.x > 0 && s.z > 0);
    const [bas, haut] = [coin.filter((s) => s.y === 0), coin.filter((s) => s.y > 0)];
    expect(bas.length).toBe(8);
    expect(large(bas)).toBeLessThan(large(haut) * 0.7);
  });

  it('la table ronde : le veinage du socle et du plateau court dans un seul sens, sans disque au milieu', () => {
    const m = sommets(faire('table', 'tableRonde', 1.1, 1.1, 0.75), bois);
    const dessus = m.filter((s) => s.ny > 0.8);
    expect(dessus.length).toBeGreaterThan(60);
    expect(new Set(dessus.map((s) => s.fil))).toEqual(new Set([0]));
    const socle = m.filter((s) => s.y > 0.001 && s.y < 0.041 && Math.hypot(s.x, s.z) > 0.06);
    expect(socle.filter((s) => s.fil === 1)).toEqual([]);
    // Le pied, lui, reste veiné debout.
    expect(m.filter((s) => s.y > 0.7 && Math.hypot(s.x, s.z) < 0.06 && Math.abs(s.ny) < 0.3).every((s) => s.fil === 1)).toBe(true);
  });

  it.each([[0.45, 0.5, 0.85], [0.42, 0.45, 0.95], [0.5, 0.55, 0.8]])('une chaise de %s × %s × %s tient dans son emprise, son dossier penche', (W, D, H) => {
    const s = sommets(faire('chair', 'chaise', W, D, H), () => true);
    expect(Math.max(...s.map((p) => Math.abs(p.x)))).toBeLessThanOrEqual(W / 2 + 1e-9);
    expect(Math.max(...s.map((p) => Math.abs(p.z)))).toBeLessThanOrEqual(D / 2 + 1e-9);
    expect(Math.max(...s.map((p) => p.y))).toBeCloseTo(H, 6);
    // Au niveau de l'assise, les montants sont en avant de leur pied et de leur sommet.
    const fond = (y0: number, y1: number) => Math.max(...s.filter((p) => p.y >= y0 && p.y <= y1).map((p) => p.z));
    const assise = Math.min(0.46, H * 0.52);
    expect(fond(assise - 0.03, assise + 0.015)).toBeLessThan(fond(0, 0.01) - 0.03);
    expect(fond(assise - 0.03, assise + 0.015)).toBeLessThan(fond(H - 0.01, H) - 0.03);
  });
});

it('sur les flancs du lit, le plaid passe par-dessus la couette et non au travers', () => {
  const m = faire('bed', 'lit160', 1.6, 2, 1.1);
  const flanc = (couleur: string) => sommets(m, (g) => g.couleur === couleur).filter((s) => s.x > 0.7 && s.y > 0.25 && s.y < 0.45 && s.z < -0.1);
  const [plaid, couette] = [flanc(TEINTES.terreCuite), flanc(TEINTES.ecru)];
  expect(Math.max(...plaid.map((s) => s.x))).toBeGreaterThan(Math.max(...couette.map((s) => s.x)) + 0.004);
  expect(Math.max(...plaid.map((s) => s.x))).toBeLessThanOrEqual(0.8);
});
