/**
 * DES PIÈCES DONT LES MEUBLES CACHENT LES MURS, et ce que RoomPlan en rend.
 *
 * Une armoire devant un angle : le mur s'arrête où l'on cesse de le voir, le
 * petit retour derrière elle n'existe pas, son flanc devient parfois un mur, et
 * sa boîte déborde de quelques centimètres. Toutes les géométries sont tirées au
 * hasard ; aucune ne vient d'un vrai scan.
 *
 * Le juge compare le plan fini à la vérité : pièce fermée, aucun faux mur,
 * aucun vrai mur perdu, aucune cote vue changée, tout meuble dedans.
 */
import type { HautDeMur, ObjectData, ScanResult, SurfaceData } from 'react-native-room-scan';
import type { hasard } from './scenesDuScan';

export type Hasard = ReturnType<typeof hasard>;
export type Coin = [x: number, z: number];
export interface P { x: number; z: number }

const H_MUR = 2.5;
const SOL = -1.25;
/** Un meuble de cette hauteur cache le mur derrière lui (m). */
const CACHE = 1.5;

export interface Meuble {
  quoi: string;
  category: string;
  x: number;
  z: number;
  /** Sa largeur suit (cos, sin) ; son dos est du côté opposé à (−sin, cos). */
  cap: number;
  width: number;
  depth: number;
  height: number;
  base: number;
}
export interface Vraie {
  famille: string;
  /** Le contour vrai de chaque pièce, aux faces ; le dedans est à gauche du tour. */
  pieces: Coin[][];
  /** Les refends : de leur pied, contre un mur, à leur bout. `e` : leur épaisseur, du côté gauche de a vers b. */
  refends: { a: Coin; b: Coin; e: number }[];
  meubles: Meuble[];
  baies: { type: 'door' | 'window'; a: Coin; b: Coin }[];
}

/** Ce que RoomPlan rate, et combien de fois. */
export const BRUIT = {
  /** Écart des bouts (m), du mur entier, et son angle (degrés). */
  bout: 0.006, travers: 0.008, angle: 0.25,
  /** Un mur sur tant est franchement décalé, de tant au plus. */
  decales: 0.12, decalage: 0.025,
  /** Un bout caché s'arrête trop tôt : combien de fois, et de combien. */
  coupes: 0.7, coupe: [0.1, 0.8] as [number, number],
  /** Un retour caché, plus court que ça, n'existe pas. */
  retourCache: 0.45,
  /** Un flanc d'armoire rendu comme un mur ; le même, façade comprise. */
  flanc: 0.3, bloc: 0.08,
  /** La boîte d'un meuble : sa place, ses cotes, son cap ; une sur tant déborde de plus. */
  place: 0.018, cote: 0.022, cap: 0.8, deborde: 0.15, debord: [0.04, 0.1] as [number, number],
  /** Le haut du mur que l'iPhone n'a pas regardé. */
  hautPasVu: 0.1,
};

// ------------------------------------------------------------- la construction

const sens = (p: Coin, q: Coin) => {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
  return { L, u: [(q[0] - p[0]) / L, (q[1] - p[1]) / L] as Coin };
};
const MODELES: Record<string, [category: string, d: [number, number], h: [number, number]]> = {
  armoire: ['storage', [0.55, 0.65], [1.85, 2.15]],
  placard: ['storage', [0.55, 0.65], [1.95, 2.2]],
  bibliotheque: ['storage', [0.28, 0.4], [1.7, 2.1]],
  colonne: ['storage', [0.56, 0.62], [1.95, 2.15]],
  frigo: ['refrigerator', [0.6, 0.7], [1.7, 2]],
  commode: ['storage', [0.4, 0.5], [0.75, 0.95]],
  bureau: ['table', [0.6, 0.75], [0.72, 0.76]],
  lit: ['bed', [1.9, 2.02], [0.45, 0.95]],
  canape: ['sofa', [0.85, 0.98], [0.75, 0.9]],
};

class Chantier {
  v: Vraie;
  constructor(readonly h: Hasard, famille: string, contour: Coin[]) {
    this.v = { famille, pieces: [contour], refends: [], meubles: [], baies: [] };
  }
  /** Un meuble contre le côté `i`, de `de` à `a` le long de lui ; `jeu` : ce qu'il laisse derrière lui. */
  contre(i: number, de: number, a: number, quoi: string, jeu = 0, piece = 0): Meuble {
    const c = this.v.pieces[piece];
    const { u } = sens(c[i], c[(i + 1) % c.length]);
    const [category, d, he] = MODELES[quoi];
    const [depth, height] = [this.h.entre(...d), this.h.entre(...he)];
    const [m, k] = [(de + a) / 2, jeu + depth / 2];
    const o = { quoi, category, cap: Math.atan2(u[1], u[0]), width: a - de, depth, height, base: 0, x: c[i][0] + u[0] * m - u[1] * k, z: c[i][1] + u[1] * m + u[0] * k };
    this.v.meubles.push(o);
    return o;
  }
  long(i: number, piece = 0) {
    const c = this.v.pieces[piece];
    return sens(c[i], c[(i + 1) % c.length]).L;
  }
  baie(i: number, type: 'door' | 'window', de: number, large: number, piece = 0) {
    const c = this.v.pieces[piece];
    const { u } = sens(c[i], c[(i + 1) % c.length]);
    const en = (t: number): Coin => [c[i][0] + u[0] * t, c[i][1] + u[1] * t];
    this.v.baies.push({ type, a: en(de), b: en(de + large) });
  }
  /** Ce qui remplit une place libre le long du côté `i`, sans gêner ce qui est là. */
  remplir(i: number, noms: string[], piece = 0) {
    for (const quoi of noms) {
      for (let k = 0; k < 12; k++) {
        const L = this.long(i, piece);
        const w = quoi === 'lit' ? this.h.entre(0.9, 1.6) : this.h.entre(0.8, 1.5);
        if (w > L - 0.1) break;
        const de = this.h.entre(0.03, L - w - 0.03);
        const o = this.contre(i, de, de + w, quoi, 0.005, piece);
        const libre = coins(o).every((p) => dedans(p, this.v.pieces[piece], 0.003))
          && this.v.meubles.every((x) => x === o || penetre(x, o) < -0.04)
          && this.v.refends.every((r) => !coupe(coins(o, 0.04), r.a, r.b))
          && this.v.baies.every((b) => !coupe(coins(o, 0.3), b.a, b.b));
        if (libre) break;
        this.v.meubles.pop();
      }
    }
  }
}

/** Les quatre coins d'une boîte au sol, grossie de `m`. */
export function coins(o: Pick<Meuble, 'x' | 'z' | 'cap' | 'width' | 'depth'>, m = 0): Coin[] {
  const [c, s] = [Math.cos(o.cap), Math.sin(o.cap)];
  const [w, d] = [o.width / 2 + m, o.depth / 2 + m];
  return ([[-w, -d], [w, -d], [w, d], [-w, d]] as Coin[]).map(([a, b]) => [o.x + c * a - s * b, o.z + s * a + c * b]);
}
const boiteDe = (o: ObjectData) => ({ x: o.transform[12], z: o.transform[14], cap: Math.atan2(o.transform[2], o.transform[0]), width: o.width, depth: o.depth, height: o.height, base: o.transform[13] - o.height / 2 - SOL });
/** De combien deux boîtes se pénètrent (négatif : ce qui les sépare). */
export function penetre(a: Omit<Meuble, 'quoi' | 'category'>, b: Omit<Meuble, 'quoi' | 'category'>): number {
  let mini = Math.min(a.base + a.height, b.base + b.height) - Math.max(a.base, b.base);
  for (const t of [a.cap, a.cap + Math.PI / 2, b.cap, b.cap + Math.PI / 2]) {
    const [x, z] = [Math.cos(t), Math.sin(t)];
    const [p, q] = [coins(a), coins(b)].map((l) => l.map((k) => k[0] * x + k[1] * z));
    mini = Math.min(mini, Math.min(Math.max(...p), Math.max(...q)) - Math.max(Math.min(...p), Math.min(...q)));
  }
  return mini;
}
function dedans([x, z]: Coin, c: readonly Coin[], marge = 0): boolean {
  let oui = false;
  let pres = Infinity;
  for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
    if (c[i][1] > z !== c[j][1] > z && x < ((c[j][0] - c[i][0]) * (z - c[i][1])) / (c[j][1] - c[i][1]) + c[i][0]) oui = !oui;
    pres = Math.min(pres, auSegment([x, z], c[i], c[j]));
  }
  return oui || pres <= marge;
}
export function auSegment(p: Coin, a: Coin, b: Coin): number {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
}
/** Le segment entre-t-il dans ce polygone convexe ? */
function coupe(poly: Coin[], a: Coin, b: Coin): boolean {
  for (let k = 0; k <= 40; k++) if (dedans([a[0] + ((b[0] - a[0]) * k) / 40, a[1] + ((b[1] - a[1]) * k) / 40], poly)) return true;
  return false;
}

// --------------------------------------------------------------- les familles

const rect = (L: number, l: number): Coin[] => [[0, 0], [L, 0], [L, l], [0, l]];
const taille = (h: Hasard): Coin => [h.entre(2.6, 4.8), h.entre(3, 4.6)];
/** Une porte et une fenêtre, sur deux côtés libres, là où rien ne gêne. */
function ouvrir(c: Chantier, porte: number, fenetre: number) {
  const pose = (i: number, type: 'door' | 'window', w: number) => {
    for (let k = 0; k < 20; k++) {
      const L = c.long(i);
      if (L < w + 0.2) return;
      const de = c.h.entre(0.08, L - w - 0.08);
      c.baie(i, type, de, w);
      const b = c.v.baies[c.v.baies.length - 1];
      if (c.v.meubles.every((m) => !coupe(coins(m, 0.1), b.a, b.b)) && c.v.refends.every((r) => auSegment(r.a, b.a, b.b) > 0.08)) return;
      c.v.baies.pop();
    }
  };
  pose(porte, 'door', 0.8);
  if (fenetre >= 0) pose(fenetre, 'window', c.h.entre(0.9, 1.3));
}
/**
 * La niche au bout d'un mur : le mur de la porte, un retour caché de `d`, le mur
 * du fond. Côtés : 0 la porte, 1 le retour, 2 le fond, 3 à droite, 4 en face, 5 à gauche.
 */
const niche = (h: Hasard, large: number, d: number): Coin[] => {
  const [g, l] = [h.entre(0.95, 2), h.entre(3, 4.4)];
  return [[0, 0], [g, 0], [g, -d], [g + large, -d], [g + large, l], [0, l]];
};
const meubler = (c: Chantier, cotes: number[], noms = ['lit', 'commode', 'bureau']) => noms.forEach((n, k) => c.remplir(cotes[k % cotes.length], [n]));

export const FAMILLES: Record<string, (h: Hasard) => Vraie> = {
  'armoire dans une niche, au bout du mur de la porte': (h) => {
    const w = h.entre(1, 1.9);
    const c = new Chantier(h, '', niche(h, w, h.entre(0.15, 0.45)));
    c.contre(2, 0.01, w - 0.01, 'armoire');
    ouvrir(c, 0, 4);
    meubler(c, [3, 4, 5]);
    return c.v;
  },
  'armoire derrière un vrai refend (la joue de la niche)': (h) => {
    const [w, d, e] = [h.entre(1.1, 1.9), h.entre(0.15, 0.45), h.entre(0.05, 0.1)];
    const c = new Chantier(h, '', niche(h, w, d));
    const o = c.contre(2, e + 0.005, w - 0.01, 'armoire');
    const g = c.v.pieces[0][1][0];
    c.v.refends.push({ a: [g, 0], b: [g, o.depth - d + h.entre(-0.03, 0.05)], e });
    ouvrir(c, 0, 4);
    meubler(c, [3, 4, 5]);
    return c.v;
  },
  'armoire en angle': (h) => {
    const c = new Chantier(h, '', rect(...taille(h)));
    const w = h.entre(1, 2);
    c.contre(0, 0.01, 0.01 + w, 'armoire', h.nu() * 0.02);
    ouvrir(c, 2, 1);
    meubler(c, [2, 1, 3]);
    return c.v;
  },
  'armoire en bout de mur, contre le coin du décroché': (h) => {
    // Le mur avance, l'armoire s'arrête au ras de l'angle sortant.
    const [L, l] = taille(h);
    const [w, d] = [h.entre(1, 1.6), h.entre(0.35, 1.2)];
    const c = new Chantier(h, '', [[0, 0], [L, 0], [L, l], [w + 0.02, l], [w + 0.02, l - d], [0, l - d]]);
    c.contre(4, 0.01, w, 'armoire');
    ouvrir(c, 0, 1);
    meubler(c, [1, 0, 2]);
    return c.v;
  },
  'armoire à cheval sur un décroché': (h) => {
    const [L, l] = [h.entre(3, 4.8), h.entre(3, 4.4)];
    const [x, d, w] = [h.entre(1, L - 1.2), h.entre(0.1, 0.3), h.entre(1, 1.8)];
    const c = new Chantier(h, '', [[0, 0], [x, 0], [x, -d], [L, -d], [L, l], [0, l]]);
    const de = Math.max(0.05, x - h.entre(0.25, 0.75) * w);
    c.contre(0, de, Math.min(L - 0.05, de + w), 'armoire');
    ouvrir(c, 4, 3);
    meubler(c, [3, 4, 5]);
    return c.v;
  },
  'deux armoires côte à côte': (h) => {
    const [L, l] = [h.entre(3.2, 4.8), h.entre(3, 4.4)];
    const c = new Chantier(h, '', rect(L, l));
    const [a, b] = [h.entre(0.8, 1.4), h.entre(0.8, 1.4)];
    const de = h.nu() < 0.5 ? 0.01 : h.entre(0.2, Math.max(0.21, L - a - b - 0.1));
    c.contre(0, de, de + a, 'armoire');
    c.contre(0, de + a + 0.01, Math.min(de + a + 0.01 + b, L - 0.01), h.nu() < 0.5 ? 'armoire' : 'bibliotheque');
    ouvrir(c, 2, 1);
    meubler(c, [2, 1, 3]);
    return c.v;
  },
  'dressing, trois murs de rangements': (h) => {
    const [L, l] = [h.entre(1.9, 2.6), h.entre(1.8, 2.8)];
    const c = new Chantier(h, '', rect(L, l));
    c.contre(0, 0.01, L - 0.01, 'placard');
    for (const i of [1, 3]) {
      const de = i === 1 ? 0.68 : 0.05;
      c.contre(i, de, de + Math.min(l - 0.75, h.entre(0.8, 1.6)), 'bibliotheque');
    }
    ouvrir(c, 2, -1);
    return c.v;
  },
  'bibliothèque qui sépare la pièce': (h) => {
    const [L, l] = [h.entre(4, 5.5), h.entre(3, 4.2)];
    const c = new Chantier(h, '', rect(L, l));
    // Un bout contre le mur, l'autre dans la pièce.
    const [x, w] = [h.entre(1.6, L - 1.6), h.entre(1.2, 1.9)];
    const o = c.contre(0, 0, w, 'bibliotheque');
    Object.assign(o, { cap: Math.PI / 2, x, z: 0.01 + w / 2 });
    ouvrir(c, 1, 2);
    meubler(c, [3, 2, 1], ['lit', 'commode', 'canape']);
    return c.v;
  },
  'colonne de cuisine et frigo': (h) => {
    const [L, l] = [h.entre(2.2, 3.6), h.entre(2.6, 4)];
    const c = new Chantier(h, '', rect(L, l));
    const [a, b] = [h.entre(0.58, 0.62), h.entre(0.58, 0.72)];
    c.contre(0, 0.01, 0.01 + a, 'colonne');
    c.contre(0, 0.02 + a, 0.02 + a + b, 'frigo', h.entre(0, 0.04));
    ouvrir(c, 2, 1);
    meubler(c, [1, 3], ['commode', 'bureau']);
    return c.v;
  },
  'frigo dans sa niche': (h) => {
    const c = new Chantier(h, '', niche(h, h.entre(0.64, 0.78), h.entre(0.3, 0.6)));
    c.contre(2, 0.03, c.long(2) - 0.03, 'frigo', h.entre(0.01, 0.05));
    ouvrir(c, 0, 4);
    meubler(c, [4, 5, 3], ['bureau', 'commode']);
    return c.v;
  },
  'lit en alcôve': (h) => {
    const [L, l, d, w] = [h.entre(3.4, 4.8), h.entre(3, 4), h.entre(0.5, 1.9), h.entre(1.45, 1.75)];
    const x = h.entre(0.6, L - w - 0.6);
    const c = new Chantier(h, '', [[0, 0], [x, 0], [x, -d], [x + w, -d], [x + w, 0], [L, 0], [L, l], [0, l]]);
    c.contre(2, 0.02, w - 0.02, 'lit');
    if (x > 0.9 && h.nu() < 0.6) c.contre(0, 0.01, x - 0.06, 'armoire');
    ouvrir(c, 6, 5);
    meubler(c, [6, 7, 5], ['commode', 'bureau']);
    return c.v;
  },
  'pièce en L': (h) => {
    const [L, l] = [h.entre(4, 6), h.entre(4, 5.5)];
    const [a, b] = [h.entre(1.8, L - 1.6), h.entre(1.8, l - 1.6)];
    const c = new Chantier(h, '', [[0, 0], [L, 0], [L, b], [a, b], [a, l], [0, l]]);
    c.contre(4, 0.01, h.entre(0.9, a - 0.2), 'armoire');
    if (h.nu() < 0.5) c.contre(1, 0.01, 0.01 + h.entre(0.8, b - 0.3), 'armoire');
    ouvrir(c, 5, 0);
    meubler(c, [0, 5, 3]);
    return c.v;
  },
  'pièce en U': (h) => {
    const [L, l, p] = [h.entre(5, 6.5), h.entre(4, 5), h.entre(1, 2)];
    const [a, b] = [h.entre(1.8, 2.2), L - h.entre(1.8, 2.2)];
    const c = new Chantier(h, '', [[0, 0], [L, 0], [L, l], [b, l], [b, l - p], [a, l - p], [a, l], [0, l]]);
    c.contre(6, 0.01, a - 0.02, 'armoire');
    if (h.nu() < 0.5) c.contre(1, l - h.entre(0.9, 1.3), l - 0.01, 'bibliotheque');
    ouvrir(c, 7, 0);
    meubler(c, [0, 1, 4]);
    return c.v;
  },
  'gaine technique, armoire contre elle': (h) => {
    const [L, l] = taille(h);
    const [w, d] = [h.entre(0.3, 0.7), h.entre(0.2, 0.5)];
    const c = new Chantier(h, '', [[0, 0], [L - w, 0], [L - w, d], [L, d], [L, l], [0, l]]);
    c.contre(0, Math.max(0.05, L - w - h.entre(0.9, 1.6)), L - w - 0.01, 'armoire');
    ouvrir(c, 4, 3);
    meubler(c, [4, 3, 5]);
    return c.v;
  },
  'vrais retours et refends, nus': (h) => {
    const [L, l] = [h.entre(3.6, 5.2), h.entre(3, 4.4)];
    const [x, d] = [h.entre(1, L - 1), h.entre(0.36, 0.9)];
    const c = new Chantier(h, '', h.nu() < 0.5 ? rect(L, l) : [[0, 0], [x, 0], [x, d], [L, d], [L, l], [0, l]]);
    const y = h.entre(0.9, l - 1.2);
    c.v.refends.push({ a: [0, y], b: [h.entre(0.3, 0.9), y], e: 0.07 });
    ouvrir(c, c.v.pieces[0].length - 2, 0);
    return c.v;
  },
  'vrai refend, meuble appuyé contre lui': (h) => {
    const [L, l] = [h.entre(3.6, 5.2), h.entre(3, 4.4)];
    const c = new Chantier(h, '', rect(L, l));
    const [x, w] = [h.entre(1.2, L - 2), h.entre(0.9, 1.7)];
    const quoi = h.nu() < 0.7 ? 'armoire' : 'commode';
    const o = c.contre(0, x + 0.075, Math.min(x + 0.075 + w, L - 0.01), quoi);
    c.v.refends.push({ a: [x, 0], b: [x, Math.max(0.3, o.depth + h.entre(-0.05, 0.3))], e: 0.07 });
    ouvrir(c, 2, 1);
    meubler(c, [2, 1, 3]);
    return c.v;
  },
  'porte près de l’angle, armoire à côté': (h) => {
    const [L, l] = taille(h);
    const c = new Chantier(h, '', rect(L, l));
    c.baie(0, 'door', h.entre(0.04, 0.15), 0.8);
    c.contre(0, h.entre(1.02, 1.2), L - 0.01, 'armoire');
    c.baie(2, 'window', h.entre(0.3, L - 1.5), 1.1);
    meubler(c, [1, 3, 2]);
    return c.v;
  },
  'plusieurs pièces, une armoire dans chaque angle': (h) => {
    const [a, b, l, e, k] = [h.entre(3, 4), h.entre(2.6, 3.6), h.entre(3, 4), h.entre(0.07, 0.12), h.entre(1, 1.3)];
    const X = a + e + b;
    const piece = (x0: number, z0: number, x1: number, z1: number): Coin[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    const c = new Chantier(h, '', piece(0, 0, a, l));
    c.v.pieces.push(piece(a + e, 0, X, l), piece(0, l + e, X, l + e + k));
    c.contre(0, a - h.entre(0.9, 1.6), a - 0.01, 'armoire');
    c.contre(h.nu() < 0.5 ? 0 : 1, 0.01, h.entre(0.9, 1.6), 'armoire', 0, 1);
    for (const [x, t] of [[1, 0], [a + e + 0.9, 1]] as Coin[]) c.v.baies.push({ type: 'door', a: [x, l + e / 2 + t * 0], b: [x + 0.8, l + e / 2] });
    c.remplir(3, ['lit']);
    c.remplir(3, ['commode'], 1);
    return c.v;
  },
};

// ------------------------------------------------------------ ce qu'il en rend

export interface Releve {
  vraie: Vraie;
  releve: ScanResult;
  /** Les traits de RoomPlan qui n'ont aucun mur derrière eux. */
  faux: string[];
  /** Un faux mur dont on n'a pas vu le haut : rien ne peut le dire. */
  sansPreuve: boolean;
}
type Trait = { id: string; a: Coin; b: Coin; haut: number; face?: number[]; piece: number };

const uuid = (k: number) => `00000000-0000-4000-8000-${String(k).padStart(12, '0')}`;

/** Ce que RoomPlan rend de cette pièce. `tour` : le repère de l'iPhone, tourné et parfois vu dans un miroir. */
export function relever(vraie: Vraie, h: Hasard, reglages: Partial<typeof BRUIT> = {}): Releve {
  const B = { ...BRUIT, ...reglages };
  const traits: Trait[] = [];
  const faux: string[] = [];
  let sansPreuve = false;
  let n = 0;
  /** Les tranches de dix centimètres sous le plafond où l'on voit la face ; au-dessus de `h0`, rien. */
  const face = (jusqua: number | null, pasVu = h.nu() < B.hautPasVu) =>
    pasVu ? undefined : Array.from({ length: 7 }, (_, k) => {
      const v = H_MUR - 0.1 * (k + 0.5);
      return jusqua !== null && v > jusqua ? (h.nu() < 0.15 ? 0.2 : 0) : h.entre(0.75, 1);
    });
  const poser = (a: Coin, b: Coin, haut: number, f: number[] | undefined, piece: number, tremble = 1) => {
    const { L, u } = sens(a, b);
    const g = h.nu() < B.decales ? h.entre(-B.decalage, B.decalage) : h.bruit(B.travers);
    const an = (h.bruit(B.angle) * Math.PI) / 180;
    const [p, q] = [-1, 1].map((s): Coin => {
      const t = (s * L) / 2 + h.bruit(B.bout);
      const d = (g + Math.sin(an) * t) * tremble;
      return [(a[0] + b[0]) / 2 + u[0] * t - u[1] * d, (a[1] + b[1]) / 2 + u[1] * t + u[0] * d];
    });
    const id = uuid(n++);
    traits.push({ id, a: p, b: q, haut, face: f, piece });
    return id;
  };
  const hauts = vraie.meubles.filter((m) => m.height >= CACHE);
  vraie.pieces.forEach((c, piece) => c.forEach((p, i) => {
    const q = c[(i + 1) % c.length];
    const { L, u } = sens(p, q);
    // Un meuble haut à moins de 40 cm devant ce point du mur le cache.
    const cache = (t: number) => hauts.some((m) => [0.03, 0.15, 0.3, 0.4].some((d) => dedans([p[0] + u[0] * t - u[1] * d, p[1] + u[1] * t + u[0] * d], coins(m, 0.02))));
    const depuis = (debut: boolean) => {
      let r = 0;
      while (r < L && cache(debut ? r + 0.01 : L - r - 0.01)) r += 0.02;
      return Math.min(r, L);
    };
    const [g, d] = [depuis(true), depuis(false)];
    if (g >= L - 0.03 && L < B.retourCache) return;
    if (L < 0.2 && h.nu() < 0.5) return;
    const rogne = (r: number) => (r > 0.1 && h.nu() < B.coupes ? Math.min(h.entre(...B.coupe), r) : 0);
    let [x, y] = [rogne(g), rogne(d)];
    if (L - x - y < 0.35) [x, y] = [0, Math.min(y, Math.max(0, L - 0.35))];
    const en = (t: number): Coin => [p[0] + u[0] * t, p[1] + u[1] * t];
    poser(en(x), en(L - y), H_MUR, face(null), piece);
  }));
  for (const r of vraie.refends) poser(r.a, r.b, H_MUR, face(null), 0);
  // Les flancs d'armoires pris pour des murs ; et l'armoire entière, prise pour un massif.
  for (const m of hauts) {
    const [a, b, c, d] = coins(m);
    const libre = (p: Coin, q: Coin) => {
      const k: Coin = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const o = 0.12 / Math.hypot(k[0] - m.x, k[1] - m.z);
      const dehors: Coin = [k[0] + (k[0] - m.x) * o, k[1] + (k[1] - m.z) * o];
      return vraie.pieces.some((x) => dedans(dehors, x)) && !vraie.meubles.some((x) => x !== m && dedans(dehors, coins(x)))
        && !vraie.refends.some((x) => coupe(coins(m, 0.15), x.a, x.b)) && !vraie.pieces.some((x) => x.some((s, i) => auSegment(k, s, x[(i + 1) % x.length]) < 0.12));
    };
    const massif = h.nu() < B.bloc;
    const flancs = ([[a, d], [b, c]] as [Coin, Coin][]).filter(([p, q]) => libre(p, q) && (massif || h.nu() < B.flanc));
    const cotes = massif && flancs.length > 0 ? [...flancs, [d, c] as [Coin, Coin]] : flancs;
    for (const [p, q] of cotes) {
      const bas = h.nu() < 0.2;
      const f = bas ? face(null) : face(m.height);
      const id = poser(p, q, bas ? m.height : H_MUR, f, 0);
      faux.push(id);
      if (!f && !bas) sansPreuve = true;
    }
  }
  const objects = vraie.meubles.map((m, k) => {
    const cap = m.cap + (h.bruit(B.cap) * Math.PI) / 180 + (h.nu() < 0.5 ? Math.PI : 0);
    const g = h.nu() < B.deborde ? h.entre(...B.debord) : 0;
    const cote = h.nu() < 0.5 ? -1 : 1;
    const [c, s] = [Math.cos(m.cap), Math.sin(m.cap)];
    const [C, S] = [Math.cos(cap), Math.sin(cap)];
    const height = m.height + h.bruit(B.cote);
    return {
      id: `1${uuid(k).slice(1)}`, category: m.category, confidence: 'medium', width: m.width + g + h.bruit(B.cote), depth: m.depth + h.bruit(B.cote), height,
      transform: [C, 0, S, 0, 0, 1, 0, 0, -S, 0, C, 0, m.x + (c * g * cote) / 2 + h.bruit(B.place), SOL + m.base + height / 2, m.z + (s * g * cote) / 2 + h.bruit(B.place), 1],
    } as unknown as ObjectData;
  });
  return { vraie, faux, sansPreuve, releve: { modelPath: '', passages: 1, ...enSurfaces(traits, vraie), objects } as unknown as ScanResult };
}

function surface(id: string, type: string, a: Coin, b: Coin, height: number, bas: number): SurfaceData {
  const { L, u } = sens(a, b);
  return {
    id, type, category: type === 'door' ? 'door(isOpen: false)' : type, confidence: 'high', length: L, height,
    transform: [u[0], 0, u[1], 0, 0, 1, 0, 0, -u[1], 0, u[0], 0, (a[0] + b[0]) / 2, SOL + bas + height / 2, (a[1] + b[1]) / 2, 1],
  } as unknown as SurfaceData;
}
function enSurfaces(traits: Trait[], vraie: Vraie): { surfaces: SurfaceData[]; hautsDesMurs: HautDeMur[] } {
  const surfaces = traits.map((t) => surface(t.id, 'wall', t.a, t.b, t.haut, 0));
  const hautsDesMurs = traits.map((t): HautDeMur => {
    const { L, u } = sens(t.a, t.b);
    return { mur: t.id, longueur: L, cote: 1, place: [(t.a[0] + t.b[0]) / 2, (t.a[1] + t.b[1]) / 2, u[0], u[1]], etat: 'pasVu', ...(t.face ? { tranches: t.face } : {}) } as HautDeMur;
  });
  vraie.baies.forEach((b, k) => surfaces.push(surface(`2${uuid(k).slice(1)}`, b.type, b.a, b.b, b.type === 'door' ? 2.04 : 1.2, b.type === 'door' ? 0 : 0.9)));
  return { surfaces, hautsDesMurs };
}

/** La même pièce dans le repère de l'iPhone : tournée, et une fois sur deux vue dans un miroir. */
export function tourner(r: Releve, angle: number, miroir: boolean): Releve {
  const m = miroir ? -1 : 1;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const p = ([x, z]: Coin): Coin => [c * x * m - s * z, s * x * m + c * z];
  const boite = <T extends { transform?: number[] }>(o: T): T => {
    const t = [...o.transform!];
    for (const k of [0, 8, 12]) [t[k], t[k + 2]] = p([t[k], t[k + 2]]);
    // Un miroir retourne la boîte : on en reprend l'autre sens, elle est symétrique.
    if (miroir) [t[8], t[10]] = [-t[8], -t[10]];
    return { ...o, transform: t };
  };
  const v = r.vraie;
  const tour = (l: Coin[]) => (miroir ? [...l].reverse() : l).map(p);
  const cap = (a: number) => angle + (miroir ? Math.PI - a : a);
  return {
    ...r,
    vraie: {
      ...v,
      pieces: v.pieces.map(tour),
      refends: v.refends.map((x) => ({ ...x, a: p(x.a), b: p(x.b) })),
      meubles: v.meubles.map((x) => { const [X, Z] = p([x.x, x.z]); return { ...x, x: X, z: Z, cap: cap(x.cap) }; }),
      baies: v.baies.map((x) => ({ ...x, a: p(x.a), b: p(x.b) })),
    },
    releve: {
      ...r.releve,
      surfaces: r.releve.surfaces!.map(boite),
      objects: r.releve.objects!.map(boite),
      hautsDesMurs: r.releve.hautsDesMurs!.map((x) => { const [X, Z] = p([x.place![0], x.place![1]]); const [U, W] = p([x.place![2], x.place![3]]); return { ...x, cote: x.cote * m, place: [X, Z, U, W] }; }),
    },
  };
}

/** Une pièce de cette famille, telle que l'iPhone la livre. */
export function tirer(famille: string, h: Hasard, reglages: Partial<typeof BRUIT> = {}): Releve {
  const vraie = { ...FAMILLES[famille](h), famille };
  return tourner(relever(vraie, h, reglages), h.nu() * 2 * Math.PI, h.nu() < 0.5);
}

// ------------------------------------------------------------------- le juge

export interface PlanFini {
  walls: { id: string; type: string; a: P; b: P }[];
  objects: ObjectData[];
  /** Le contour au nu de chaque pièce fermée. */
  pieces: P[][];
  /** Les deux faces de chaque mur, du trait, le long de sa normale. */
  faces: Map<string, { plus: number; moins: number }>;
  /** Là où le plan, puis la 3D, dessinent chaque meuble ; absent, on ne le juge pas. */
  dessin?: Map<string, { cx: number; cz: number }[]>;
}
export const FAUTES = ['ouverte', 'fauxMur', 'murPerdu', 'biais', 'cote', 'meubleDehors', 'meublesMeles', 'meublePerdu', 'decolle', 'dessin'] as const;
export type Faute = (typeof FAUTES)[number];

/** Un mur, d'une face à l'autre, comme une boîte ; `retrait` : ce qu'on ignore à ses deux bouts. */
function corpsDe(w: { a: Coin; b: Coin; plus: number; moins: number }, retrait: number) {
  const { L, u } = sens(w.a, w.b);
  const k = (w.plus - w.moins) / 2;
  return { x: (w.a[0] + w.b[0]) / 2 - u[1] * k, z: (w.a[1] + w.b[1]) / 2 + u[0] * k, cap: Math.atan2(u[1], u[0]), width: Math.max(0.01, L - 2 * retrait), depth: Math.max(0.001, w.plus + w.moins), height: 2.5, base: 0 };
}
const c2 = (p: P): Coin => [p.x, p.z];

export function jugerLaPiece({ vraie, releve }: Releve, plan: PlanFini): { fautes: Set<Faute>; dit: string[] } {
  const fautes = new Set<Faute>();
  const dit: string[] = [];
  const faute = (f: Faute, quoi: string) => { fautes.add(f); dit.push(`${f} : ${quoi}`); };
  const murs = plan.walls.filter((w) => w.type === 'wall');
  const aire = (c: Coin[]) => Math.abs(c.reduce((s, p, i) => s + p[0] * c[(i + 1) % c.length][1] - c[(i + 1) % c.length][0] * p[1], 0)) / 2;
  // 1. Chaque pièce fermée, et pas une de plus. Le contour d'un retour caché est libre : 8 % d'aire au plus.
  const contours = plan.pieces.map((p) => p.map(c2));
  for (const c of vraie.pieces) {
    const sienne = contours.find((x) => Math.abs(aire(x) - aire(c)) < 0.08 * aire(c) + 0.15 && c.filter((p) => dedans(p, x, 0.2)).length >= c.length - 1);
    if (!sienne) faute('ouverte', `${aire(c).toFixed(1)} m² attendus, ${contours.map((x) => aire(x).toFixed(1)).join(' ') || 'rien'}`);
  }
  if (contours.length > vraie.pieces.length) faute('ouverte', `${contours.length} pièces pour ${vraie.pieces.length}`);
  // 2. Aucun trait loin d'un vrai mur ; derrière un meuble, seul compte qu'il y soit vraiment.
  const vrais = [...vraie.pieces.flatMap((c) => c.map((p, i): [Coin, Coin] => [p, c[(i + 1) % c.length]])), ...vraie.refends.map((r): [Coin, Coin] => [r.a, r.b])];
  const caches = vraie.meubles.filter((m) => m.height >= CACHE);
  /** Derrière le meuble, là où personne n'a rien vu : son emprise, et trente-cinq centimètres dans son dos. */
  const ombres = caches.map((m) => {
    const dos = [1, -1].map((k): Coin => [-Math.sin(m.cap) * k, Math.cos(m.cap) * k])
      .sort((p, q) => { const [x, y] = [p, q].map((n) => Math.min(...vrais.map(([a, b]) => auSegment([m.x + (n[0] * m.depth) / 2, m.z + (n[1] * m.depth) / 2], a, b)))); return x - y; })[0];
    return coins({ ...m, x: m.x + dos[0] * 0.175, z: m.z + dos[1] * 0.175, depth: m.depth + 0.35 }, 0.08);
  });
  const derriere = (p: Coin) => ombres.some((o) => dedans(p, o)) && vrais.some(([a, b]) => auSegment(p, a, b) < 0.5);
  for (const w of murs) {
    const { L } = sens(c2(w.a), c2(w.b));
    // Un mur d'équerre dans la vraie pièce l'est au plan, à trois degrés près, ou à deux centimètres et demi d'un bout à l'autre.
    const { u: um } = sens(c2(w.a), c2(w.b));
    const travers = Math.min(...vrais.map(([a, b]) => { const { u } = sens(a, b); const x = Math.abs(u[0] * um[1] - u[1] * um[0]); return Math.min(x, Math.sqrt(Math.max(0, 1 - x * x))); }));
    if (travers > 0.053 && travers * L > 0.025) faute('biais', `${w.id.slice(-6)} de ${((Math.asin(travers) * 180) / Math.PI).toFixed(1)}°`);
    let loin = 0;
    for (let t = 0.02; t < L; t += 0.04) {
      const p: Coin = [w.a.x + ((w.b.x - w.a.x) * t) / L, w.a.z + ((w.b.z - w.a.z) * t) / L];
      if (Math.min(...vrais.map(([a, b]) => auSegment(p, a, b))) > 0.13 && !(dansUnCoinCache(p, vraie) && derriere(p))) loin += 0.04;
    }
    if (loin > 0.12) faute('fauxMur', `${w.id.slice(-6)} sur ${loin.toFixed(2)} m de ${L.toFixed(2)}`);
  }
  // 3. Aucun vrai mur perdu, à 13 cm près ; un retour caché peut être un peu plus loin.
  for (const [a, b] of vrais) {
    const { L } = sens(a, b);
    let perdu = 0;
    for (let t = 0.02; t < L; t += 0.04) {
      const p: Coin = [a[0] + ((b[0] - a[0]) * t) / L, a[1] + ((b[1] - a[1]) * t) / L];
      if (Math.min(...murs.map((w) => auSegment(p, c2(w.a), c2(w.b)))) > 0.13 && !derriere(p)) perdu += 0.04;
    }
    if (perdu > 0.12) faute('murPerdu', `${perdu.toFixed(2)} m de ${L.toFixed(2)}`);
  }
  // 4. La cote d'un mur vu entre deux murs vus : celle des traits de RoomPlan, à 2 cm.
  const lus = releve.surfaces!.filter((s) => s.type === 'wall').map((s) => {
    const t = s.transform!;
    const o: Coin = [t[12], t[14]];
    return { o, u: [t[0], t[2]] as Coin, a: [o[0] - (t[0] * s.length) / 2, o[1] - (t[2] * s.length) / 2] as Coin, b: [o[0] + (t[0] * s.length) / 2, o[1] + (t[2] * s.length) / 2] as Coin };
  });
  const surLui = (a: Coin, b: Coin) => lus.find((m) => Math.abs(m.u[0] * sens(a, b).u[1] - m.u[1] * sens(a, b).u[0]) < 0.06 && auSegment(m.o, a, b) < 0.07 && auSegment([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], m.a, m.b) < 0.3);
  const nette = (p: Coin, m: (typeof lus)[number]) => Math.min(Math.hypot(p[0] - m.a[0], p[1] - m.a[1]), Math.hypot(p[0] - m.b[0], p[1] - m.b[1])) < 0.06;
  for (const c of vraie.pieces.length === 1 ? vraie.pieces : []) {
    c.forEach((p, i) => {
      const [o, q, r] = [c[(i + c.length - 1) % c.length], c[(i + 1) % c.length], c[(i + 2) % c.length]];
      const [avant, lui, apres] = [surLui(o, p), surLui(p, q), surLui(q, r)];
      if (!avant || !lui || !apres || !nette(p, lui) || !nette(q, lui) || !nette(p, avant) || !nette(q, apres)) return;
      // Entre ses deux voisins, mesurés sur lui et à leur autre bout : l'iPhone les rend rarement parallèles.
      const entre = (o0: Coin) => {
        const ou = (m: typeof avant) => ((m.o[0] - o0[0]) * m.u[1] - (m.o[1] - o0[1]) * m.u[0]) / (lui.u[0] * m.u[1] - lui.u[1] * m.u[0]);
        return Math.abs(ou(avant) - ou(apres));
      };
      const fond = (m: typeof avant) => [m.a, m.b].sort((s, t) => auSegment(t, lui.a, lui.b) - auSegment(s, lui.a, lui.b))[0];
      const mesures = [lui.o, fond(avant), fond(apres)].map(entre);
      const scan = mesures[0];
      const noeuds = murs.flatMap((w) => [c2(w.a), c2(w.b)]);
      const pres = (k: Coin) => noeuds.reduce((m, x) => (Math.hypot(x[0] - k[0], x[1] - k[1]) < Math.hypot(m[0] - k[0], m[1] - k[1]) ? x : m), noeuds[0]);
      const [x, y] = [pres(p), pres(q)];
      const long = Math.abs((x[0] - y[0]) * lui.u[0] + (x[1] - y[1]) * lui.u[1]);
      if (long < Math.min(...mesures) - 0.02 || long > Math.max(...mesures) + 0.02) faute('cote', `${scan.toFixed(3)} lus, ${long.toFixed(3)} au plan`);
    });
  }
  // 5. Les meubles : dans la pièce, hors des refends, l'un à côté de l'autre, et contre leur mur.
  const pris = new Set<ObjectData>();
  for (const m of vraie.meubles) {
    const le = plan.objects.filter((o) => !pris.has(o)).map((o) => ({ o, d: Math.hypot(o.transform[12] - m.x, o.transform[14] - m.z) })).sort((a, b) => a.d - b.d)[0];
    // Deux rangements côte à côte n'en font plus qu'un au plan (`reunirLesRangements`) : il suffit que le sien soit dedans.
    if (!le || le.d > 0.3) {
      const reuni = plan.objects.some((o) => coins(m, -0.12).every((p) => dedans(p, coins(boiteDe(o)))) && Math.abs(o.height - m.height) < 0.35);
      if (!reuni) faute('meublePerdu', `${m.quoi} à ${le?.d.toFixed(2)}`);
      continue;
    }
    pris.add(le.o);
    const b = boiteDe(le.o);
    if (Math.abs(b.height - m.height) > 0.1 || Math.abs(b.base - m.base) > 0.06) faute('meublePerdu', `${m.quoi} haut de ${b.height.toFixed(2)} au lieu de ${m.height.toFixed(2)}`);
  }
  for (const o of plan.objects) {
    const b = boiteDe(o);
    const siens = coins(b, -0.02);
    if (contours.length && !contours.some((c) => siens.every((p) => dedans(p, c)))) faute('meubleDehors', `${o.category} ${o.id.slice(-3)} sort de ${Math.max(...coins(b).map((p) => Math.min(...contours.map((c) => (dedans(p, c) ? 0 : Math.min(...c.map((q, i) => auSegment(p, q, c[(i + 1) % c.length]))))))))  .toFixed(3)}`);
    for (const w of murs) {
      const d = penetre(corpsDe({ a: c2(w.a), b: c2(w.b), ...plan.faces.get(w.id)! }, 0.01), b);
      if (d > 0.02) faute('meubleDehors', `${o.category} ${o.id.slice(-3)} dans le mur ${w.id.slice(-6)} de ${d.toFixed(3)}`);
    }
  }
  // Ce qui touchait un mur le touche encore, à un centimètre près.
  for (const m of vraie.meubles) {
    const auMur = (b: Omit<Meuble, 'quoi' | 'category'>, l: readonly { a: Coin; b: Coin; plus: number; moins: number }[]) => Math.max(...l.map((w) => penetre(corpsDe(w, 0), b)));
    if (auMur(m, vrais.map(([p, q]) => ({ a: p, b: q, plus: 0, moins: 0 }))) < -0.006) continue;
    const le = plan.objects.map((o) => ({ o, d: Math.hypot(o.transform[12] - m.x, o.transform[14] - m.z) })).sort((a, b) => a.d - b.d)[0];
    const loin = le && le.d < 0.3 ? -auMur(boiteDe(le.o), murs.map((w) => ({ a: c2(w.a), b: c2(w.b), ...plan.faces.get(w.id)! }))) : 0;
    if (loin > 0.01) faute('decolle', `${m.quoi} à ${loin.toFixed(3)} de tout mur`);
  }
  // Dessiné où il est rangé : au plan comme en 3D, à un centimètre.
  for (const o of plan.objects) {
    const ecart = Math.max(0, ...(plan.dessin?.get(o.id) ?? []).map((d) => Math.hypot(d.cx - o.transform[12], d.cz - o.transform[14])));
    if (ecart > 0.01) faute('dessin', `${o.category} ${o.id.slice(-3)} dessiné à ${ecart.toFixed(3)} de sa place`);
  }
  plan.objects.forEach((a, i) => plan.objects.forEach((b, j) => {
    if (i < j && penetre(boiteDe(a), boiteDe(b)) > 0.02) faute('meublesMeles', `${a.category} et ${b.category} de ${penetre(boiteDe(a), boiteDe(b)).toFixed(3)}`);
  }));
  return { fautes, dit };
}

/** Un retour caché peut tomber n'importe où derrière le meuble : là, et là seulement, un trait est libre. */
function dansUnCoinCache(p: Coin, v: Vraie): boolean {
  return v.famille === 'armoire à cheval sur un décroché' && v.meubles.some((m) => m.height >= CACHE && dedans(p, coins(m, 0.35)));
}
