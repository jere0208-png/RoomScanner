/**
 * LE JOUR DE LA VISITE — relevé du patron (30/12/2026) : « la visite n'est pas aussi réaliste que sur le modèle 3D ».
 * Le calcul est celui de l'iPhone, compilé ici : ce qu'on vérifie est ce qu'il range dans l'image des murs et des sols.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { baiesDuJour, NOMBRES_PAR_BAIE } from '../src/geometry/jourvisite';
import type { RoomShape, WallSeg } from '../src/geometry/floorplan';

const { cuire, programme } = require('../tools/essai-web/jour');
const lire = (f: string) => readFileSync(join(__dirname, '..', f), 'utf8');

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25,
});
const trou = (id: string, type: WallSeg['type'], ax: number, az: number, bx: number, bz: number, plus: Partial<WallSeg> = {}): WallSeg => ({
  ...mur(id, ax, az, bx, bz), type, height: 1.2, yCenter: 1.5, ...plus,
});
// Deux pièces de 4 m, une cloison en x = 4.
const murs = [mur('n', 0, 0, 8, 0), mur('e', 8, 0, 8, 4), mur('s', 8, 4, 0, 4), mur('o', 0, 4, 0, 0), mur('c', 4, 0, 4, 4)];
const pieces: RoomShape[] = [
  { id: 'a', name: 'Séjour', wallIds: ['n', 'c', 's', 'o'], polygon: [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 4 }, { x: 0, z: 4 }] },
  { id: 'b', name: 'Chambre', wallIds: ['n', 'e', 's', 'c'], polygon: [{ x: 4, z: 0 }, { x: 8, z: 0 }, { x: 8, z: 4 }, { x: 4, z: 4 }] },
] as never;

describe('par où le jour entre', () => {
  it('une fenêtre de façade compte, sa normale regarde la pièce', () => {
    const b = baiesDuJour(murs, [trou('f', 'window', 1, 0, 3, 0)], pieces);
    expect(b[0]).toBe(1);
    expect(b).toHaveLength(1 + NOMBRES_PAR_BAIE);
    expect(b[1]).toBeCloseTo(2);
    expect(b[3]).toBeGreaterThan(0);
    expect(b.slice(7)).toEqual([expect.closeTo(0), expect.closeTo(1)]);
  });

  it('une porte fermée, une ouverture entre deux pièces : rien', () => {
    expect(baiesDuJour(murs, [trou('p', 'door', 1, 0, 2, 0)], pieces)).toEqual([0]);
    expect(baiesDuJour(murs, [trou('i', 'opening', 4, 1, 4, 2)], pieces)).toEqual([0]);
    expect(baiesDuJour(murs, [trou('q', 'door', 1, 0, 2, 0, { open: true })], pieces)[0]).toBe(1);
  });
});

/** Une pièce de 4 × 4 m, fermée ; `trouee` : une baie d'un mètre vingt dans le mur du fond (z = 0). */
function piece(meuble = false) {
  const maillage: number[] = [];
  const quad = (p: number[][]) => {
    for (const t of [[0, 1, 2], [0, 2, 3]]) maillage.push(...t.flatMap((k) => p[k]), 0.95, 0.95, 0.95);
  };
  const enZ0 = (x0: number, x1: number, y0: number, y1: number) => quad([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]]);
  enZ0(0, 1.4, 0, 2.5); enZ0(2.6, 4, 0, 2.5); enZ0(1.4, 2.6, 0, 0.9); enZ0(1.4, 2.6, 2.1, 2.5);
  quad([[4, 0, 4], [0, 0, 4], [0, 2.5, 4], [4, 2.5, 4]]);
  quad([[0, 0, 4], [0, 0, 0], [0, 2.5, 0], [0, 2.5, 4]]);
  quad([[4, 0, 0], [4, 0, 4], [4, 2.5, 4], [4, 2.5, 0]]);
  quad([[0, 2.5, 0], [4, 2.5, 0], [4, 2.5, 4], [0, 2.5, 4]]);
  // Le sol, en carreaux d'un demi-mètre : chaque sommet est un point de lecture.
  const sols: number[] = [];
  for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) {
    const [a, b, c, d] = [x / 2, x / 2 + 0.5, z / 2, z / 2 + 0.5];
    sols.push(a, 0, c, a, 0, d, b, 0, d, a, 0, c, b, 0, d, b, 0, c);
  }
  const meubles: number[] = [];
  if (meuble) {
    // Un caisson plein, posé à vingt centimètres du sol : (0,5…1,5) × (2…3).
    const f = [[0, 1, 0, 0.6], [0, -1, 0, 0.2]] as const;
    const v: number[] = [], i: number[] = [];
    for (const [nx, ny, nz, y] of f) { const r = v.length / 8; for (const [x, z] of [[0.5, 2], [1.5, 2], [1.5, 3], [0.5, 3]]) v.push(x, y, z, nx, ny, nz, 1, 0); i.push(r, r + 1, r + 2, r, r + 2, r + 3); }
    meubles.push(0, 0.5, 0.4, 0.3, 0.8, 0, v.length / 8, i.length, ...v, ...i);
  }
  return { maillage, sols: [1, 0, 0.7, 0.6, 0.5, sols.length / 9, ...sols], meubles, baies: [2, 1.5, 0.05, 0.6, 0, 0.6, 0, 1], points: sols };
}
type Cuit = { largeur: number; hauteur: number; pixels: Uint8Array; uvMaillage: Float32Array; uvSols: Float32Array; meubles: Float32Array };
const lireA = (c: Cuit, u: number, v: number) => c.pixels[(Math.min(c.hauteur - 1, Math.floor(v * c.hauteur)) * c.largeur + Math.min(c.largeur - 1, Math.floor(u * c.largeur))) * 4 + 1];
/** La clarté du sol en (x, z). */
const auSol = (c: Cuit, points: number[], x: number, z: number) => {
  for (let k = 0; k < points.length / 3; k++) if (Math.abs(points[k * 3] - x) < 0.01 && Math.abs(points[k * 3 + 2] - z) < 0.01) return lireA(c, c.uvSols[k * 2], c.uvSols[k * 2 + 1]);
  throw new Error('point absent');
};

const siCompilateur = programme() ? describe : describe.skip;
siCompilateur('le jour cuit (le fichier de l’iPhone, compilé ici)', () => {
  const nue = piece();
  const vide = cuire(nue) as Cuit;

  it('chaque sommet lit dans l’image', () => {
    const n = (nue.points.length / 3) * 2;
    for (const u of [...vide.uvMaillage, ...vide.uvSols.slice(0, n)]) expect(u > 0 && u < 1).toBe(true);
  });

  it('un angle est plus sombre que le milieu ; près de la baie, plus clair qu’au fond', () => {
    expect(auSol(vide, nue.points, 0, 4)).toBeLessThan(auSol(vide, nue.points, 2, 3) - 8);
    expect(auSol(vide, nue.points, 2, 1)).toBeGreaterThan(auSol(vide, nue.points, 2, 3.5) + 5);
  });

  it('sous un meuble, le sol s’assombrit ; plus loin, il ne bouge pas', () => {
    const m = piece(true);
    const meuble = cuire(m) as Cuit;
    expect(auSol(meuble, m.points, 1, 2.5)).toBeLessThan(auSol(vide, nue.points, 1, 2.5) - 25);
    expect(Math.abs(auSol(meuble, m.points, 3.5, 1) - auSol(vide, nue.points, 3.5, 1))).toBeLessThan(10);
    // Le dessus du caisson reste au jour ; son dessous, non. Jamais plus clair que relevé, à 5 % près.
    const creux = (s: number) => meuble.meubles[8 + s * 8 + 6];
    expect(creux(0)).toBeGreaterThan(0.75);
    expect(creux(0)).toBeLessThanOrEqual(1.051);
    expect(creux(4)).toBeLessThan(creux(0) - 0.2);
  });

  it('un blanc reste blanc : le mur le mieux éclairé garde presque toute sa teinte', () => {
    // Le mur face à la baie, à mi-hauteur : 0,8 (sa marge de 1,25) vaut la teinte entière, soit 231 à l'écran.
    const t = 8 * 6; // après les huit triangles du mur percé
    const u = (vide.uvMaillage[t] + vide.uvMaillage[t + 4]) / 2, v = (vide.uvMaillage[t + 1] + vide.uvMaillage[t + 5]) / 2;
    expect(lireA(vide, u, v)).toBeGreaterThan(205);
  });

  it('une scène sans sol, ou un nombre sans valeur : pas de jour, pas de chute', () => {
    expect(cuire({ ...nue, sols: [] })).toBeNull();
    expect(cuire({ ...nue, maillage: [...nue.maillage.slice(0, -1), NaN] })).not.toBeUndefined();
    expect(cuire({ ...nue, maillage: [NaN, ...nue.maillage.slice(1)] })).toBeNull();
    expect(cuire({ ...nue, baies: [] })).not.toBeNull();
  });
});

describe('l’iPhone s’en sert, la maquette n’en sait rien', () => {
  const swift = lire('modules/react-native-room-scan/ios/RoomScanVisite.swift');
  const jour = lire('modules/react-native-room-scan/ios/RoomScanJourVisite.swift');
  const c = lire('modules/react-native-room-scan/ios/RoomScanJour.m');

  it('la visite envoie ses baies, et elle seule', () => {
    expect(lire('src/components/Exploration.tsx')).toContain('baies={maille.baies}');
    expect(lire('src/screens/ResultScreen.tsx')).not.toMatch(/baies=\{/);
    expect(lire('modules/react-native-room-scan/ios/RoomScan.m')).toContain('RCT_EXPORT_VIEW_PROPERTY(baies, NSArray)');
  });

  it('sans baies, ou si le calcul se refuse, la lumière d’avant', () => {
    expect(swift).toContain('if !c.baies.isEmpty, c.sale.contains(.bati) {');
    expect(swift).toContain('} else if let g = geometrie(c.maillage, deuxFaces: true) {');
  });

  it('murs, sols et meubles se refont ensemble : l’ombre d’un meuble déplacé le suit', () => {
    expect(swift).toContain('if !fBaies.isEmpty, !sale.isDisjoint(with: cuites) { sale.formUnion(cuites) }');
  });

  it('chaque fonction appelée existe dans le fichier C, avec le même nombre d’arguments', () => {
    const appels = [...jour.matchAll(/@_silgen_name\("(\w+)"\)\s*private func \w+\(([^)]*)\)/g)];
    expect(appels).toHaveLength(7);
    for (const [, nom, args] of appels) {
      const def = c.match(new RegExp(`^(?:void|int32_t) \\*?${nom}\\(([^)]*)\\)`, 'm'));
      expect(def).not.toBeNull();
      expect(def![1].split(',')).toHaveLength(args.split(',').length);
    }
  });

  it('la marge de l’image est la même des deux côtés, et rien ne se calcule par lampe', () => {
    expect(c).toMatch(/#define MARGE 1\.25f/);
    expect(jour).toContain('_surface.diffuse.rgb * _surface.emission.rgb * 1.25');
    expect(jour).toContain('m.lightingModel = .constant');
    expect(jour).not.toMatch(/SCNLight|castsShadow = true|screenSpace/);
  });
});
