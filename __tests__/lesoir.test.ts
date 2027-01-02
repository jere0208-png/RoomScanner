/**
 * LE SOIR SE LIT D'UN COUP D'ŒIL, LE MIROIR DIT VRAI, LE CARREAU LUIT — quatrième lot du 3D (02/01/2027).
 * Le soir cuit ressemblait au jour ; le miroir montrait une fenêtre qui n'existe pas ; la faïence était du papier.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
import { readFileSync } from 'fs';
import { join } from 'path';
import { logementPret } from '../src/data/logements';
import { foyersDeLaScene, foyersEnNombres } from '../src/geometry/lumieres';
import { baiesEteintes } from '../src/geometry/jourvisite';
import { NOMBRES_PAR_EMPRISE, emprisesDesReflets } from '../src/geometry/reflets';
import { maillageDeLaVisite } from '../src/geometry/visite3d';
import { CATALOG_ITEMS } from '../src/geometry/catalogue';
import { maillageDesMeubles } from '../src/geometry/modeles3d';

const lire = (f: string) => readFileSync(join(__dirname, '..', f), 'utf8');
const swift = lire('modules/react-native-room-scan/ios/RoomScanJourVisite.swift');
const web = lire('tools/essai-web/doublures/rendu-visite.js');
const nombres = (s: string) => (s.match(/(?<![\w.])\d+\.\d*/g) ?? []).map(Number);
/** Les nombres d'un nuanceur, une fois chacun : ses gardes-fous (un dix-millième, un flou nul) s'écrivent autrement d'une langue à l'autre. */
const valeurs = (s: string) => [...new Set(nombres(s))].filter((n) => n > 0.0005 && n !== 1).sort((a, b) => a - b);

const { cuire, programme } = require('../tools/essai-web/jour');
type Cuit = { largeur: number; hauteur: number; pixels: Uint8Array; uvMaillage: Float32Array; uvSols: Float32Array; salles: Float32Array };
(programme() ? describe : describe.skip)('le soir, cuit', () => {
  /** Deux pièces de 3 m ; une fenêtre au mur du nord de la première, une lampe en son milieu. La seconde n'en a pas. */
  const maillage: number[] = [];
  const quad = (p: number[][], c = [0.9, 0.9, 0.9]) => { for (const t of [[0, 1, 2], [0, 2, 3]]) maillage.push(...t.flatMap((k) => p[k]), ...c); };
  const plan = (x0: number, z0: number, x1: number, z1: number, y0 = 0, y1 = 2.5) => quad([[x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0]]);
  plan(0, 0, 1, 0); plan(2, 0, 6, 0); plan(1, 0, 2, 0, 0, 1); plan(1, 0, 2, 0, 2.1, 2.5);
  plan(6, 0, 6, 3); plan(6, 3, 0, 3); plan(0, 3, 0, 0); plan(2.95, 0, 2.95, 3); plan(3.05, 3, 3.05, 0);
  quad([[0, 2.5, 0], [6, 2.5, 0], [6, 2.5, 3], [0, 2.5, 3]]);
  const pieceAuSol = (x0: number, x1: number, c: number[]) => {
    const t: number[] = [];
    for (let x = x0; x < x1 - 0.01; x += 0.25) for (let z = 0; z < 3; z += 0.25) t.push(x, 0, z, x, 0, z + 0.25, x + 0.25, 0, z + 0.25, x, 0, z, x + 0.25, 0, z + 0.25, x + 0.25, 0, z);
    return [1, 0, ...c, t.length / 9, ...t];
  };
  const [solA, solB] = [pieceAuSol(0, 3, [0.7, 0.5, 0.3]), pieceAuSol(3, 6, [0.5, 0.5, 0.5])];
  const sols = [...solA, ...solB];
  const baies = [1.5, 1.55, 0, 0.5, 0, 0.55, 0, 1];
  const plafonnier = foyersEnNombres(foyersDeLaScene([{ id: 's', genre: 'plafond', plafond: 'dcl', x: 1.5, y: 2.5, z: 1.5, nx: 0, nz: 1, luminaire: { modele: 'plafonnier-dome', finition: 'blanc', taille: 0.35, angle: 0, blanc: 2700, intensite: 1 } as never }]));
  const faire = (o: object) => cuire({ maillage, sols, meubles: [], baies, foyers: plafonnier, ...o }) as Cuit;
  const tonDesSols = (c: Cuit, dans: (x: number, z: number) => boolean) => {
    const l: number[] = [];
    let u = 0;
    for (let i = 0; i < sols.length;) { const n = sols[i + 5]; i += 6; for (let k = 0; k < n * 3; k++, u++) if (dans(sols[i + k * 3], sols[i + k * 3 + 2])) l.push(c.pixels[(Math.floor(c.uvSols[u * 2 + 1] * c.hauteur) * c.largeur + Math.floor(c.uvSols[u * 2] * c.largeur)) * 4 + 1]); i += n * 9; }
    return l.reduce((a, b) => a + b, 0) / l.length;
  };
  const [jour, soir] = [faire({ soir: false }), faire({ soir: true })];
  const sous = (x: number, z: number) => Math.hypot(x - 1.5, z - 1.5) < 0.6;
  const coin = (x: number, z: number) => Math.hypot(x - 0.3, z - 2.7) < 0.35;
  const sansLampe = (x: number) => x > 3.4 && x < 5.6;

  it('la pièce sans lampe s’éteint sans disparaître ; la lampe éclaire sa zone, et elle seule', () => {
    expect(tonDesSols(soir, sansLampe)).toBeLessThan(tonDesSols(jour, sansLampe) * 0.72);
    expect(tonDesSols(soir, sansLampe)).toBeGreaterThan(35);
    expect(tonDesSols(soir, sous)).toBeGreaterThan(tonDesSols(soir, sansLampe) * 1.4);
    // Le jour, la même lampe ne fait presque pas de zone ; le soir, son bord se voit.
    const zone = (c: Cuit) => tonDesSols(c, sous) / tonDesSols(c, coin);
    expect(zone(soir)).toBeGreaterThan(1.08);
  });

  it('le miroir voit les meubles de sa pièce, chacun dans sa boîte ; ni ceux d’à côté, ni celui qui est sous la glace', () => {
    const face = (x: number, z: number, nz: number, l: number, h: number) => [[x - l, 1.4 - h, z], [x + l, 1.4 - h, z], [x + l, 1.4 + h, z], [x - l, 1.4 + h, z]].flatMap((p) => [...p, 0, 0, nz, 1, 0]);
    const tri = [0, 1, 2, 0, 2, 3];
    const glace = [0, 0.9, 0.9, 0.9, 0.03, 1, 4, 6, ...face(1.5, 0.03, 1, 0.3, 0.4), ...tri];
    const rouge = (x: number, z: number) => [0, 0.9, 0.1, 0.1, 0.6, 0, 4, 6, ...face(x, z, -1, 0.3, 0.3), ...tri];
    const boite = (x: number, z: number) => emprisesDesReflets([{ category: 'storage', width: 0.6, depth: 0.04, height: 0.6, cx: x, cz: z, yaw: 0, yb: 1.1 }]);
    const vus = (...ou: number[][]) => (faire({ meubles: [...glace, ...ou.flatMap(([x, z]) => rouge(x, z))], emprises: ou.flatMap(([x, z]) => boite(x, z)) }) as unknown as { reflets: { cadre: Float32Array; lieux: Float32Array; pixels: Uint8Array }[] }).reflets[0];
    const r = vus([1.5, 2.03]);
    expect([r.cadre[7], ...r.lieux.slice(0, 8)].map((n) => Math.round(n * 100) / 100)).toEqual([1, 1.5, 2.03, 1, 0, 0.3, 0.02, 1.1, 1.7]);
    // L'image : rien, ou du rouge ; entre les deux, un seul point de large, et la couleur porte déjà sa part.
    const [L, x0, y0, pas] = [r.cadre[18], r.lieux[8], r.lieux[9], r.cadre[3]];
    const point = (a: number, b: number) => { const k = (Math.floor(b / pas + y0) * L + Math.floor(a / pas + x0)) * 4; return [...r.pixels.slice(k, k + 4)]; };
    const milieu = point(0, 0);
    expect(milieu[3]).toBe(255);
    expect(milieu[0]).toBeGreaterThan(milieu[1] * 2);
    const ligne = Array.from({ length: 200 }, (_, k) => point(-0.135 + k * 0.00135, 0)[3]);
    expect(ligne.filter((a) => a > 0 && a < 255).length).toBeLessThan(5);
    expect(ligne.findIndex((a) => a > 0)).toBeGreaterThan(2);
    // À côté, derrière la cloison ; ou contre la glace : rien à montrer.
    expect(vus([4.5, 2.03]).cadre[19]).toBe(0);
    expect(vus([1.5, 0.25]).cadre[19]).toBe(0);
  });

  it('une fenêtre, une porte ouverte ne se donnent pas au miroir : il dessine déjà l’une, l’autre est sortie de sa boîte', () => {
    const pose = (category: string, ...attributes: string[]) => ({ category, attributes, width: 1, depth: 0.1, height: 2, cx: 0, cz: 0, yaw: 0, yb: 0 });
    expect(emprisesDesReflets([pose('fenetre3d'), pose('porte3d', 'PorteAngle:35'), pose('porte3d', 'PorteGlisse:80')])).toEqual([]);
    expect(emprisesDesReflets([pose('porte3d', 'PorteAngle:0'), pose('bed')])).toHaveLength(2 * NOMBRES_PAR_EMPRISE);
  });


  /** Le plus sombre d'une suite de triangles du bâti, au soir, lu en leur milieu. */
  const plusSombre = (c: Cuit, deb: number, fin: number) => {
    let bas = 255;
    for (let t = deb; t < fin; t++) { const u = [0, 1].map((a) => (c.uvMaillage[t * 6 + a] + c.uvMaillage[t * 6 + 2 + a] + c.uvMaillage[t * 6 + 4 + a]) / 3); bas = Math.min(bas, c.pixels[(Math.floor(u[1] * c.hauteur) * c.largeur + Math.floor(u[0] * c.largeur)) * 4 + 1]); }
    return bas;
  };

  it('le tableau d’une fenêtre, derrière son cadre, prend les lampes : pas de fil noir autour d’elle', () => {
    const avant = maillage.length / 12;
    const avec = [...maillage];
    const chant = (p: number[][]) => { for (const t of [[0, 1, 2], [0, 2, 3]]) avec.push(...t.flatMap((k) => p[k]), 0.95, 0.95, 0.92); };
    chant([[1, 1, 0], [1, 2.1, 0], [1, 2.1, -0.24], [1, 1, -0.24]]); chant([[2, 1, -0.24], [2, 2.1, -0.24], [2, 2.1, 0], [2, 1, 0]]); chant([[1, 2.1, 0], [2, 2.1, 0], [2, 2.1, -0.24], [1, 2.1, -0.24]]);
    const cadre = [[1, 1, 0.01], [2, 1, 0.01], [2, 2.1, 0.01], [1, 2.1, 0.01]].flatMap((p) => [...p, 0, 0, 1, 1, 0]);
    const c = faire({ maillage: avec, meubles: [0, 0.95, 0.95, 0.93, 0.6, 0, 4, 6, ...cadre, 0, 1, 2, 0, 2, 3], soir: true });
    expect(plusSombre(c, avant, avec.length / 12)).toBeGreaterThan(130);
  });

  it('en maquette, une baie éteinte ne change pas la lumière, et son tableau prend les lampes', () => {
    const avant = maillage.length / 12;
    const avec = [...maillage];
    for (const t of [[0, 1, 2], [0, 2, 3]]) avec.push(...t.flatMap((k) => [[1, 1, 0], [2, 1, 0], [2, 1, -0.24], [1, 1, -0.24]][k]), 0.95, 0.95, 0.92);
    const cadre = [[1, 1, 0.01], [2, 1, 0.01], [2, 2.1, 0.01], [1, 2.1, 0.01]].flatMap((p) => [...p, 0, 0, 1, 1, 0]);
    const o = { maillage: avec, meubles: [0, 0.95, 0.95, 0.93, 0.6, 0, 4, 6, ...cadre, 0, 1, 2, 0, 2, 3], soir: true };
    const eteintes = baiesEteintes([1, ...baies]).slice(1);
    const [sans, eteint] = [faire({ ...o, baies: [] }), faire({ ...o, baies: eteintes })];
    expect(eteintes[5]).toBe(-0.55);
    expect(plusSombre(sans, avant, avec.length / 12)).toBeLessThan(110);
    expect(plusSombre(eteint, avant, avec.length / 12)).toBeGreaterThan(130);
    expect(tonDesSols(eteint, () => true)).toBeCloseTo(tonDesSols(sans, () => true), 0);
  });

  it('un rail de métal ne fait pas de pâtés d’ombre au mur ; une planche, si', () => {
    const barre = (h: number, metal: number) => { const p = [[0.2, 2, 2.6], [2.7, 2, 2.6], [2.7, 2 + h, 2.6], [0.2, 2 + h, 2.6]].flatMap((v) => [...v, 0, 0, -1, 1, 0]); return [0, 0.6, 0.6, 0.6, 0.4, metal, 4, 6, ...p, 0, 1, 2, 0, 2, 3]; };
    const mur = (meubles: number[]) => { // le mur du sud, en bandes : l'ombre y tombe
      const avec = maillage.slice(0, 120).concat(maillage.slice(144)), deb = avec.length / 12;
      for (let y = 0.5; y < 2.2; y += 0.05) for (const t of [[0, 1, 2], [0, 2, 3]]) avec.push(...t.flatMap((k) => [[2, y, 2.98], [1, y, 2.98], [1, y + 0.05, 2.98], [2, y + 0.05, 2.98]][k]), 0.9, 0.9, 0.9);
      const c = faire({ maillage: avec, meubles, soir: true });
      return Array.from({ length: avec.length / 12 - deb }, (_, t) => plusSombre(c, deb + t, deb + t + 1));
    };
    const nu = mur([]);
    const perte = (meubles: number[]) => { const m = mur(meubles); return Math.max(...nu.map((v, t) => v - m[t])); };
    expect(Math.max(...nu)).toBeGreaterThan(130);
    expect(perte(barre(0.02, 0.45))).toBeLessThan(6);
    expect(perte(barre(0.3, 0))).toBeGreaterThan(20);
  });

  it('au pied d’un meuble, l’ombre s’assombrit sans virer à l’orange', () => {
    // Une table basse, loin de la lampe : son voile et le contact de ses pieds pèsent sur un sol peu éclairé.
    const boite = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
      const P = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
      const F: [number[], number[]][] = [[[4, 7, 6, 5], [0, 1, 0]], [[0, 1, 2, 3], [0, -1, 0]], [[0, 4, 5, 1], [0, 0, -1]], [[1, 5, 6, 2], [1, 0, 0]], [[2, 6, 7, 3], [0, 0, 1]], [[3, 7, 4, 0], [-1, 0, 0]]];
      return [0, 0.6, 0.5, 0.4, 0.6, 0, 24, 36, ...F.flatMap(([q, n]) => q.flatMap((k) => [...P[k], ...n, 1, 0])), ...F.flatMap((_, k) => [0, 1, 2, 0, 2, 3].map((v) => k * 4 + v))];
    };
    const c = faire({ meubles: [...boite(0.3, 0.3, 0.3, 1.1, 0.35, 1.3), ...boite(0.3, 0, 0.3, 0.36, 0.3, 0.36), ...boite(1.04, 0, 1.24, 1.1, 0.3, 1.3), ...boite(0.3, 0, 1.24, 0.36, 0.3, 1.3)], soir: true });
    const virage = (x: Cuit) => { let v = 0; for (let k = 0; k < x.pixels.length; k += 4) if (x.pixels[k] > 40 && x.pixels[k] < 250) v = Math.max(v, x.pixels[k] / Math.max(1, x.pixels[k + 2])); return v; };
    expect(virage(c)).toBeLessThan(1.4);
  });

  it('chaque pièce dit sa boîte et ses teintes sous sa lumière ; le miroir les prend', () => {
    expect(jour.salles).toHaveLength(30);
    const [a, b] = [Array.from(jour.salles.slice(0, 15)), Array.from(jour.salles.slice(15))];
    expect(a.slice(0, 6).map((v) => Math.round(v * 10) / 10)).toEqual([0, 0, 3, 3, 0, 2.5]);
    expect(b.slice(0, 4).map((v) => Math.round(v * 10) / 10)).toEqual([3, 0, 6, 3]);
    // Le sol chaud de l'une, gris de l'autre ; et, le soir, des murs plus sombres qu'en plein jour.
    expect(a[9] / a[11]).toBeGreaterThan(2);
    expect(b[9] / b[11]).toBeLessThan(1.3);
    expect(soir.salles[15 + 7]).toBeLessThan(jour.salles[15 + 7] * 0.7);
  });
});

it('une vitre, la nuit, ne se voile pas de clair : l’iPhone change les deux teintes de son verre', () => {
  const s = lire('modules/react-native-room-scan/ios/RoomScanVisite.swift');
  expect(s).toContain('Self.leSoir(Self.nuanceurVerre, soir)');
  for (const t of ['float3 verre = float3(0.80, 0.88, 0.87);', 'float3 reflet = float3(0.95, 0.96, 0.97);']) expect(s.split(t)).toHaveLength(3); // le nuanceur, et son remplacement
});

describe('le miroir et le carreau', () => {
  const miroirs = (attributs: number) => {
    const i = CATALOG_ITEMS.find((c) => c.key === 'miroir')!;
    const poses = Array.from({ length: attributs }, (_, k) => ({ id: `m${k}`, category: i.category, modele: 'miroir', width: i.w, depth: i.d, height: i.h, cx: k * 2, cz: 0, yaw: 0, yb: 1 }));
    const groupes = (visite: boolean) => { const v = maillageDesMeubles(poses as never, [], visite); let n = 0; for (let k = 0; k < v.length; k += 8 + v[k + 6] * 8 + v[k + 7]) if (v[k] % 100 === 0 && v[k + 5] >= 0.99) n++; return n; };
    return [groupes(true), groupes(false)];
  };
  it('chaque miroir de la visite est à part, et sait sa pièce ; la maquette les réunit', () => expect(miroirs(2)).toEqual([2, 1]));

  it('l’iPhone et le banc calculent le même reflet, sans fenêtre peinte d’avance', () => {
    const deSwift = (nom: string) => { const a = swift.indexOf(`private static let ${nom} = """`); return swift.slice(a, swift.indexOf('\n    """\n', a)); };
    const duBanc = (nom: string) => { const a = web.indexOf(`const ${nom} = \``); return web.slice(a, web.indexOf('`;', a)); };
    expect(valeurs(deSwift('laVraiePiece')).length).toBeGreaterThan(25);
    expect(valeurs(deSwift('laVraiePiece'))).toEqual(valeurs(duBanc('VRAIE_PIECE')));
    expect(valeurs(deSwift('nuanceurEmail'))).toEqual(valeurs(duBanc('EMAIL')));
    const meubles = swift.slice(swift.indexOf('private static let argumentsDuReflet'), swift.indexOf('private static let nuanceurMiroirMeuble'));
    expect(valeurs(meubles).length).toBeGreaterThan(8);
    expect(valeurs(meubles)).toEqual(valeurs(duBanc('MEUBLES_VUS')));
    const neutre = duBanc('MIROIR');
    expect(neutre).toContain('float eclat = 0.;');
  });

  it('dans une vraie salle de bains, les carreaux partent marqués, leurs joints non', () => {
    const p = logementPret('t3');
    const { buildScene } = require('../src/geometry/scene3d');
    const { MAQUETTE, matieresDesSols, plinthesDesPieces } = require('../src/ui/maquette');
    const f = buildScene(p.walls, p.openings, p.objects, { palette: MAQUETTE, showSurfaces: true, showSol: true, rooms: p.rooms, matieres: matieresDesSols(p.rooms), plinthes: plinthesDesPieces(p.rooms), plafonds: true }).faces;
    const m = maillageDeLaVisite(f).maillage;
    let marques = 0, simples = 0;
    for (let k = 9; k < m.length; k += 12) if (m[k] >= 2) marques++; else simples++;
    expect(marques).toBeGreaterThan(40);
    expect(simples).toBeGreaterThan(marques);
  });
});
