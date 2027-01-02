/**
 * LE SOIR SE LIT D'UN COUP D'ŒIL, LE MIROIR DIT VRAI, LE CARREAU LUIT — quatrième lot du 3D (02/01/2027).
 * Le soir cuit ressemblait au jour ; le miroir montrait une fenêtre qui n'existe pas ; la faïence était du papier.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
import { readFileSync } from 'fs';
import { join } from 'path';
import { logementPret } from '../src/data/logements';
import { foyersDeLaScene, foyersEnNombres } from '../src/geometry/lumieres';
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
