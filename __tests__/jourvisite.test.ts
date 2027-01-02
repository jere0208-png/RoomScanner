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
function piece(meuble = false, gauche = 1.4) {
  const maillage: number[] = [];
  const quad = (p: number[][]) => {
    for (const t of [[0, 1, 2], [0, 2, 3]]) maillage.push(...t.flatMap((k) => p[k]), 0.95, 0.95, 0.95);
  };
  const enZ0 = (x0: number, x1: number, y0: number, y1: number) => quad([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]]);
  const droite = gauche + 1.2;
  enZ0(0, gauche, 0, 2.5); enZ0(droite, 4, 0, 2.5); enZ0(gauche, droite, 0, 0.9); enZ0(gauche, droite, 2.1, 2.5);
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
  return { maillage, sols: [1, 0, 0.7, 0.6, 0.5, sols.length / 9, ...sols], meubles, baies: [gauche + 0.6, 1.5, 0.05, 0.6, 0, 0.6, 0, 1], points: sols };
}
type Cuit = { largeur: number; hauteur: number; pixels: Uint8Array; uvMaillage: Float32Array; uvSols: Float32Array; meubles: Float32Array };
const lireA = (c: Cuit, u: number, v: number, canal = 1) => c.pixels[(Math.min(c.hauteur - 1, Math.floor(v * c.hauteur)) * c.largeur + Math.min(c.largeur - 1, Math.floor(u * c.largeur))) * 4 + canal];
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

  /** La clarté de la face `q` du bâti (un quad de `piece`), à la part `a` de sa largeur et `b` de sa hauteur. */
  const surFace = (c: Cuit, q: number, a: number, b: number) => {
    const p = (k: number) => [c.uvMaillage[(q * 6 + k) * 2], c.uvMaillage[(q * 6 + k) * 2 + 1]];
    const [o, x, , , , y] = [0, 1, 2, 3, 4, 5].map(p);
    return lireA(c, o[0] + (x[0] - o[0]) * a + (y[0] - o[0]) * b, o[1] + (x[1] - o[1]) * a + (y[1] - o[1]) * b);
  };
  /*
    Un blanc contre un blanc : le mur et le plafond ne faisaient qu'une nappe. Le creux se
    voit des deux côtés, s'éteint en deux mains, et ne descend pas le long des murs.
  */
  it('l’angle du mur et du plafond se lit, des deux côtés, et nulle part ailleurs', () => {
    const [fond, plafond, linteau, aGauche] = [4, 7, 3, 0];
    const auFond = (y: number, a = 0.5) => surFace(vide, fond, a, y / 2.5);
    expect(auFond(2.49)).toBeLessThan(auFond(2.25) * 0.92);
    expect(surFace(vide, plafond, 0.5, 0.995)).toBeLessThan(surFace(vide, plafond, 0.5, 0.9) * 0.92);
    // À mi-hauteur, rien : le coin de deux murs n'est pas un plafond.
    expect(Math.abs(auFond(1.25) - auFond(1.5))).toBeLessThan(6);
    // Au-dessus d'une baie, le panneau de mur et le linteau se suivent sans tache.
    expect(Math.abs(surFace(vide, linteau, 0.02, 0.97) - surFace(vide, aGauche, 0.98, 2.488 / 2.5))).toBeLessThan(8);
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

  // Vu sur l'iPhone simulé (31/12/2026) : une table et ses chaises flottaient, leur ombre était trop pâle sur un parquet clair.
  it('un pied de chaise a son ombre au sol, et un plateau la sienne, plus large', () => {
    const pave = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
      const v: number[] = [], i: number[] = [];
      const face = (n: number[], q: number[][]) => { const k = v.length / 8; for (const p of q) v.push(...p, ...n, 1, 0); i.push(k, k + 1, k + 2, k, k + 2, k + 3); };
      face([0, 1, 0], [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]);
      face([0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]);
      face([0, 0, -1], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]]);
      face([0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]);
      face([-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]);
      face([1, 0, 0], [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]]);
      return [0, 0.5, 0.4, 0.3, 0.8, 0, v.length / 8, i.length, ...v, ...i];
    };
    const perte = (meubles: number[], x: number, z: number) => auSol(vide, nue.points, x, z) - auSol(cuire({ ...nue, meubles }) as Cuit, nue.points, x, z);
    const pied = pave(1.05, 1.09, 0, 0.45, 3.0, 3.04);
    expect(perte(pied, 1, 3)).toBeGreaterThan(12);
    expect(Math.abs(perte(pied, 1.5, 3))).toBeLessThan(6);
    // Un plateau à hauteur de table : un voile dessous, rien à deux mètres.
    const plateau = pave(0.5, 1.5, 0.71, 0.75, 2.5, 3.5);
    expect(perte(plateau, 1, 3)).toBeGreaterThan(12);
    expect(Math.abs(perte(plateau, 3.5, 1))).toBeLessThan(6);
  });

  // Vu sur l'iPhone simulé : au pied des toilettes, l'ombre du sol et celle qui est peinte dessus faisaient une tache noire.
  it('là où une ombre est déjà peinte sous un meuble, le sol n’en ajoute pas une seconde', () => {
    const plein = piece(true).meubles;
    const peinte = [9, 0, 0, 0, 1, 0, 4, 6, ...[[0.4, 1.9, 0, 0], [1.6, 1.9, 1, 0], [1.6, 3.1, 1, 1], [0.4, 3.1, 0, 1]].flatMap(([x, z, u, w]) => [x, 0.003, z, 0, 1, 0, u, w]), 0, 2, 1, 0, 3, 2];
    const sol = (meubles: number[], x: number, z: number) => auSol(cuire({ ...nue, meubles }) as Cuit, nue.points, x, z);
    expect(sol([...peinte, ...plein], 1, 2.5)).toBeGreaterThan(sol(plein, 1, 2.5) + 15);
    // Ailleurs, elle ne change rien ; et sa force est celle que l'iPhone peint.
    expect(sol([...peinte, ...plein], 2, 2.5)).toBe(sol(plein, 2, 2.5));
    const force = (t: string, r: RegExp) => Number(r.exec(t)![1]);
    expect(force(lire('modules/react-native-room-scan/ios/RoomScanJour.m'), /#define OMBRE_PEINTE ([\d.]+)f/)).toBe(force(lire('modules/react-native-room-scan/ios/RoomScanVisite.swift'), /static let RENDU = Rendu\([^)]*ombre: ([\d.]+)\)/));
  });

  it('un blanc reste blanc : le mur le mieux éclairé garde presque toute sa teinte', () => {
    // Le mur face à la baie, à mi-hauteur : 0,8 (sa marge de 1,25) vaut la teinte entière, soit 231 à l'écran.
    const t = 8 * 6; // après les huit triangles du mur percé
    const u = (vide.uvMaillage[t] + vide.uvMaillage[t + 4]) / 2, v = (vide.uvMaillage[t + 1] + vide.uvMaillage[t + 5]) / 2;
    expect(lireA(vide, u, v)).toBeGreaterThan(205);
  });

  /** L'image d'un pan (quatre coins dessinés dans l'ordre), à `a` de son premier bord, `b` du second, de 0 à 1. */
  const surLePan = (c: Cuit, pan: number, a: number, b: number, canal = 1) => {
    const t = pan * 12, uv = (k: number) => [c.uvMaillage[t + k * 2], c.uvMaillage[t + k * 2 + 1]];
    const [o, i, j] = [uv(0), uv(1), uv(5)];
    return lireA(c, o[0] + a * (i[0] - o[0]) + b * (j[0] - o[0]), o[1] + a * (i[1] - o[1]) + b * (j[1] - o[1]), canal);
  };
  const [MUR_GAUCHE, MUR_DROIT, PLAFOND] = [5, 6, 7];

  // À vingt centimètres, il restait une tache grise (vue au-dessus de la cheminée, et au-dessus d'une porte vitrée).
  it.each([[2.4, 40], [2.3, 20]])('au-dessus d’une hotte haute de %s m, qui touche presque le plafond, pas de suie', (h, dessus) => {
    const m = piece();
    const v: number[] = [], i: number[] = [];
    const face = (n: number[], q: number[][]) => { const k = v.length / 8; for (const p of q) v.push(...p, ...n, 1, 0); i.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    const [a, b, c, d] = [1.4, 2.6, 3.5, 4];
    face([0, 1, 0], [[a, h, c], [b, h, c], [b, h, d], [a, h, d]]);
    face([0, 0, -1], [[a, 0, c], [b, 0, c], [b, h, c], [a, h, c]]);
    face([-1, 0, 0], [[a, 0, c], [a, 0, d], [a, h, d], [a, h, c]]);
    face([1, 0, 0], [[b, 0, c], [b, 0, d], [b, h, d], [b, h, c]]);
    const hotte = cuire({ ...m, meubles: [0, 0.9, 0.9, 0.9, 0.8, 0, v.length / 8, i.length, ...v, ...i] }) as Cuit;
    // Au ras de la hotte, devant et sur le côté ; puis au-dessus d'elle, là où naissait le noir.
    for (const [x, z, perte] of [[2, 3.45, 20], [1.35, 3.7, 20], [2, 3.75, dessus]]) {
      expect(surLePan(hotte, PLAFOND, x / 4, z / 4)).toBeGreaterThan(surLePan(vide, PLAFOND, x / 4, z / 4) - perte);
    }
  });

  it('le soleil d’une fenêtre a un bord net sur un mur ; une lucarne n’y fait pas de traînée', () => {
    const m = piece(false, 0.3);
    // La tache est à part, dans la quatrième valeur : l'iPhone l'ajoute par-dessus, et une lampe ne la noie plus.
    const ligne = (c: Cuit) => Array.from({ length: 200 }, (_, k) => surLePan(c, MUR_GAUCHE, 1 - (k + 0.5) / 200, 0.45, 3));
    const grande = cuire(m) as Cuit;
    const net = ligne(grande);
    expect(Math.max(...net)).toBeGreaterThan(240);
    expect(net[100]).toBeLessThan(10);
    // Le mur au soleil se peint au pas du sol (quatre centimètres) ; l'autre garde le sien.
    const pas = (pan: number) => 4 / (Math.abs(grande.uvMaillage[pan * 12 + 2] - grande.uvMaillage[pan * 12]) * grande.largeur);
    expect(pas(MUR_GAUCHE)).toBeLessThan(0.05);
    expect(pas(MUR_DROIT)).toBeGreaterThan(0.1);
    // La même, réduite à cinquante centimètres : son jour, sans tache.
    const [cx, cy, cz, , , , nx, nz] = m.baies;
    const petite = ligne(cuire({ ...m, baies: [cx, cy, cz, 0.25, 0, 0.25, nx, nz] }) as Cuit);
    expect(Math.max(...petite)).toBeLessThan(64);
  });

  /*
    01/01/2027, « un vrai rendu pour se projeter » : murs et plafonds étaient d'un seul blanc.
  */
  it('la pièce a de la profondeur : le mur de la fenêtre est à l’ombre, celui d’en face reste blanc', () => {
    const [deLaFenetre, enFace] = [surLePan(vide, 0, 0.5, 0.5), surLePan(vide, 4, 0.5, 0.5)];
    expect(enFace).toBeGreaterThan(205);
    expect(deLaFenetre).toBeLessThan(enFace - 12);
    expect(deLaFenetre).toBeGreaterThan(120);
  });

  it('des murs peints renvoient un peu de leur couleur au plafond ; des murs blancs, non', () => {
    // Les sept premiers pans sont les murs : deux triangles chacun, neuf coordonnées puis la couleur.
    const avec = (teinte: number[]) => cuire({ ...nue, maillage: nue.maillage.map((v, k) => (k < 7 * 24 && k % 12 > 8 ? teinte[(k % 12) - 9] : v)) }) as Cuit;
    // La moyenne du plafond : l'effet est doux, il ne doit pas le repeindre.
    const chaleur = (c: Cuit) => { let s = 0; for (let a = 1; a < 20; a++) for (let b = 1; b < 20; b++) s += surLePan(c, PLAFOND, a / 20, b / 20, 0) - surLePan(c, PLAFOND, a / 20, b / 20, 2); return s / 361; };
    const [orange, blanc, bleu] = [[0.85, 0.38, 0.17], [0.95, 0.95, 0.95], [0.2, 0.3, 0.9]].map((t) => chaleur(avec(t)));
    expect(orange).toBeGreaterThan(blanc + 0.5);
    expect(orange).toBeLessThan(blanc + 20);
    expect(bleu).toBeLessThan(blanc - 0.4);
  });

  it('une pièce sans fenêtre ni lampe reste claire', () => {
    expect(surLePan(cuire({ ...nue, baies: [] }) as Cuit, MUR_DROIT, 0.5, 0.5)).toBeGreaterThan(170);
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
    expect(swift).toContain('if !c.baies.isEmpty || c.soir, c.sale.contains(.bati) {');
    expect(swift).toContain('} else if let g = geometrie(c.maillage, deuxFaces: true) {');
  });

  it('murs, sols et meubles se refont ensemble : l’ombre d’un meuble déplacé le suit', () => {
    expect(swift).toContain('if !fBaies.isEmpty || soir, !sale.isDisjoint(with: cuites) { sale.formUnion(cuites) }');
  });

  it('chaque fonction appelée existe dans le fichier C, avec le même nombre d’arguments', () => {
    const appels = [...jour.matchAll(/@_silgen_name\("(\w+)"\)\s*private func \w+\(([^)]*)\)/g)];
    expect(appels).toHaveLength(11);
    for (const [, nom, args] of appels) {
      const def = c.match(new RegExp(`^(?:void|int32_t) \\*?${nom}\\(([^)]*)\\)`, 'm'));
      expect(def).not.toBeNull();
      expect(def![1].split(',')).toHaveLength(args.split(',').length);
    }
  });

  it('la marge de l’image est la même des deux côtés, et rien ne se calcule par lampe', () => {
    expect(c).toMatch(/#define MARGE 1\.25f/);
    expect(jour).toMatch(/_surface\.emission\.rgb \* 1\.25/);
    expect(jour).toContain('m.lightingModel = .constant');
    expect(jour).not.toMatch(/SCNLight|castsShadow = true|screenSpace/);
  });

  it('le soleil se lit à part, avec la même force sur le sol, le mur et le tapis ; le banc fait les mêmes sommes', () => {
    const banc = lire('tools/essai-web/doublures/rendu-visite.js');
    const force = Number(/FORCE_SOLEIL = '([\d.]+)'/.exec(banc)![1]);
    for (const f of [jour, swift]) expect(Number(/\(([\d.]+) \* smoothstep\(0?\.25/.exec(f)![1])).toBeCloseTo(force);
    // L'or des lampes : la même part sur les murs et sur les meubles.
    const or = (k: string) => Number(new RegExp(`#define OR_${k} ([\\d.]+)f`).exec(c)![1]);
    expect(swift).toMatch(new RegExp(`${or('VERT')} \\*`));
    expect(swift).toMatch(new RegExp(`${or('BLEU')} \\*`));
  });
});
