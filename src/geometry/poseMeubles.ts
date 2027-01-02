/**
 * OÙ SE POSE UN MEUBLE — le premier étage des « Idées de meubles ».
 *
 * Essai au banc d'un T2 créé de zéro : sur quatorze meubles choisis d'un appui,
 * sept étaient à replacer. La table arrivait sur le canapé, le meuble TV au
 * milieu du séjour, le chevet derrière la porte, loin du lit.
 *
 * Ici, rien ne dessine et rien n'écrit : une pièce, un meuble, des places.
 *
 *   1. CANDIDATS — le long de chaque mur, et là où un AUTRE meuble l'appelle :
 *      le chevet au flanc du lit, la table basse devant le canapé, la télé en
 *      face, la chaise à table.
 *   2. JUGER — un défaut GRAVE suffit à écarter une place : dans un mur, sur un
 *      autre meuble, dans la course d'une porte, en travers du passage. Les
 *      autres coûtent : devant une fenêtre, sans recul pour s'en servir.
 *   3. NOTER — à défauts égaux, le goût : le lit au milieu de son mur, l'armoire
 *      dans un angle, la table près de la cuisine.
 *
 * `placer` ne rend que ce que `juger` accepte : une seule règle, jamais deux.
 * Sans hasard : la même pièce rend les mêmes places.
 *
 * REPÈRE — l'avant d'un meuble est son côté −z local, comme partout ; `yaw` est
 * celui de sa matrice, `atan2(t[2], t[0])`.
 * AJOUTER UN MEUBLE : ses reculs dans `RECULS`, son voisin dans `parRelation`.
 */
import { pointInPolygon } from './appearance';
import type { Pt } from './floorplan';

/** Un meuble posé. `bas` et `haut` se comptent du sol. */
export interface MeublePose {
  id?: string;
  /** La clé du catalogue ; absente pour un meuble relevé. */
  cle?: string;
  category?: string;
  cx: number;
  cz: number;
  width: number;
  depth: number;
  yaw: number;
  bas: number;
  haut: number;
}

export interface PieceAMeubler {
  /** Le contour au nu des murs (`surface.nu`, à défaut `surface.pts`). */
  contour: Pt[];
  /** Tout ce par quoi l'on passe : portes, baies sans porte. */
  portes: { a: Pt; b: Pt }[];
  /** Ce qu'elles demandent de libre, en polygones convexes (`zonesDesBattants`, `seuilDeLaBaie`). */
  zones: Pt[][];
  /** `bas` : l'allège, comptée du sol. */
  fenetres: { a: Pt; b: Pt; bas: number }[];
  /** Ce qui est déjà là et ne bouge pas. */
  meubles: MeublePose[];
}

/** Un meuble à poser. Un `CatalogItem` donne tout cela. */
export interface Article {
  cle: string;
  category?: string;
  width: number;
  depth: number;
  height: number;
  /** Le dessous, compté du sol. */
  base?: number;
}

export type SorteDeDefaut = 'mur' | 'chevauche' | 'porte' | 'passage' | 'fenetre' | 'recul';
export interface Defaut {
  sorte: SorteDeDefaut;
  /** Un seul suffit à refuser la place. */
  grave: boolean;
  /** Le meuble en cause, s'il y en a un. */
  avec?: string;
  /** La fenêtre descend au sol : on ne sort plus. */
  onEnSort?: boolean;
  /** Ce qu'il en couvre (m), quand on en sort. */
  couvre?: number;
}

export interface Place {
  x: number;
  z: number;
  yaw: number;
  /** Le côté du contour auquel il tourne le dos. */
  mur?: number;
  /** Un autre meuble l'appelait là. */
  relation?: boolean;
  /** Plus c'est bas, mieux c'est. */
  note: number;
  defauts: Defaut[];
}

// ------------------------------------------------------------ petits outils

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
const borne = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Le cap d'un meuble dont le DOS regarde vers `v`. */
const dosVers = (v: Pt) => Math.atan2(-v.x, v.z);
const axes = (yaw: number) => {
  const ex = { x: Math.cos(yaw), z: Math.sin(yaw) };
  return { ex, ez: { x: -ex.z, z: ex.x } };
};
/** Un point du repère d'un meuble, rendu au plan. */
const versLePlan = (m: { cx: number; cz: number; yaw: number }, x: number, z: number): Pt => {
  const { ex, ez } = axes(m.yaw);
  return { x: m.cx + ex.x * x + ez.x * z, z: m.cz + ex.z * x + ez.z * z };
};
/** Ses axes se calculent une fois pour les quatre coins : on en dessine des dizaines de milliers par idée. */
const rect = (m: { cx: number; cz: number; yaw: number }, x0: number, z0: number, x1: number, z1: number): Pt[] => {
  const c = Math.cos(m.yaw);
  const s = Math.sin(m.yaw);
  const p = (x: number, z: number): Pt => ({ x: m.cx + c * x - s * z, z: m.cz + s * x + c * z });
  return [p(x0, z0), p(x1, z0), p(x1, z1), p(x0, z1)];
};
/** Deux meubles qui se touchent ne se chevauchent pas. */
const JEU = 0.02;
const emprise = (m: MeublePose, jeu = JEU): Pt[] => {
  const w = Math.max(0.01, m.width / 2 - jeu);
  const d = Math.max(0.01, m.depth / 2 - jeu);
  return rect(m, -w, -d, w, d);
};

/** Une droite portée par un côté de `p` les sépare-t-elle ? Sans rien allouer : on la cherche des milliers de fois. */
function separes(p: Pt[], q: Pt[]): boolean {
  for (let i = 0; i < p.length; i++) {
    const a = p[i];
    const b = p[(i + 1) % p.length];
    const x = a.z - b.z;
    const z = b.x - a.x;
    if (x * x + z * z < 1e-18) continue;
    let p0 = Infinity;
    let p1 = -Infinity;
    let q0 = Infinity;
    let q1 = -Infinity;
    for (let j = 0; j < p.length; j++) { const k = p[j].x * x + p[j].z * z; if (k < p0) p0 = k; if (k > p1) p1 = k; }
    for (let j = 0; j < q.length; j++) { const k = q[j].x * x + q[j].z * z; if (k < q0) q0 = k; if (k > q1) q1 = k; }
    if (p1 <= q0 + 1e-9 || q1 <= p0 + 1e-9) return true;
  }
  return false;
}
interface Cadre { x0: number; x1: number; z0: number; z1: number }
const cadreDe = (p: Pt[]): Cadre => {
  const c = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  for (let i = 0; i < p.length; i++) {
    const v = p[i];
    if (v.x < c.x0) c.x0 = v.x;
    if (v.x > c.x1) c.x1 = v.x;
    if (v.z < c.z0) c.z0 = v.z;
    if (v.z > c.z1) c.z1 = v.z;
  }
  return c;
};
const aPart = (a: Cadre, b: Cadre): boolean => a.x1 <= b.x0 || b.x1 <= a.x0 || a.z1 <= b.z0 || b.z1 <= a.z0;
/** Le cadre de ce qui ne bouge pas, portes et fenêtres : une fois pour toutes les places essayées. */
const cadres = new WeakMap<Pt[], Cadre>();
const cadreGarde = (z: Pt[]): Cadre => {
  let c = cadres.get(z);
  if (!c) cadres.set(z, (c = cadreDe(z)));
  return c;
};
/** Deux polygones convexes se chevauchent-ils ? (axes séparateurs) Leurs cadres d'abord : presque toujours, ils suffisent. */
const seCroisent = (p: Pt[], q: Pt[]): boolean => !aPart(cadreDe(p), cadreDe(q)) && !separes(p, q) && !separes(q, p);
/** Le même, quand `q` ne bouge pas et que le cadre de `p` est connu. */
const croise = (p: Pt[], c: Cadre, q: Pt[]): boolean => !aPart(c, cadreGarde(q)) && !separes(p, q) && !separes(q, p);
/** L'une de ces zones est-elle prise ? */
const prendUneZone = (p: Pt[], zones: Pt[][]): boolean => {
  const c = cadreDe(p);
  return zones.some((z) => !aPart(c, cadreGarde(z)) && !separes(p, z) && !separes(z, p));
};
/** Trop loin l'un de l'autre pour se gêner, même avec `jeu` entre eux : cela se sait sans dessiner leurs contours. */
const auLoin = (a: MeublePose, b: MeublePose, jeu: number): boolean => {
  const r = (a.width + a.depth + b.width + b.depth) / 2 + jeu;
  return Math.abs(a.cx - b.cx) > r || Math.abs(a.cz - b.cz) > r;
};
/** Le plus grand recul d'un meuble (m), et sa marge : au-delà, personne ne prend celui de personne. */
const RECUL_MAXI = 1;

const segmentsSeCoupent = (a: Pt, b: Pt, c: Pt, d: Pt): boolean => {
  const o = (p: Pt, q: Pt, r: Pt) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  return o(a, b, c) * o(a, b, d) < -1e-9 && o(c, d, a) * o(c, d, b) < -1e-9;
};

/** Un polygone tient-il dans la pièce, recoins compris ? */
function dansLaPiece(pts: Pt[], contour: Pt[]): boolean {
  if (!pts.every((p) => pointInPolygon(p, contour))) return false;
  for (let i = 0; i < pts.length; i++) {
    for (let j = 0; j < contour.length; j++) {
      if (segmentsSeCoupent(pts[i], pts[(i + 1) % pts.length], contour[j], contour[(j + 1) % contour.length])) return false;
    }
  }
  return true;
}

function auSegment(p: Pt, a: Pt, b: Pt): number {
  const ex = b.x - a.x;
  const ez = b.z - a.z;
  const t = borne(((p.x - a.x) * ex + (p.z - a.z) * ez) / (ex * ex + ez * ez || 1e-9), 0, 1);
  return Math.hypot(p.x - a.x - ex * t, p.z - a.z - ez * t);
}

// ------------------------------------------------------------ ce qu'est un meuble

const est = (m: { cle?: string; category?: string }, cles: RegExp, categorie?: RegExp) =>
  m.cle ? cles.test(m.cle) : !!categorie && categorie.test(m.category ?? '');

const LIT = /^(lit|canapeLit)/;
const CANAPE = /^(canape(?!Jardin)|convertible|meridienne)/;
const BASSE = /^(tableBasse|tablesGigognes|pouf|boutCanape)/;
const TABLE = /^(table(Repas|Pliante|Ronde|Ovale|Extensible|Haute|Jardin|Treteaux|Croisee|Metal|Cannelee|Marbre)|ilotRepas)/;
const BUREAU = /^bureau/;
const SIEGE = /^(chaise(?!Haute)|tabouret|fauteuilBureau)/;
const TAPIS = /^tapis/;
const BAIN = /^(douche|baignoire)/;
const estBain = (m: { cle?: string; category?: string }) => est(m, BAIN, /^(bathtub|shower)$/i);
/** Au mur, devant la vitre, ils la couperaient en deux : tout autre mur vaut mieux. */
const CACHERAIT = /^(porteServiettes|portePapier|credence|teteLit)$/;
/** Ce qui coupe une pièce en deux. */
const SEPARE = /^(claustra|paravent)/;
const CUISINE = /^(meubleBas|meubleAngle|colonneCuisine|ilot$|evier|plaque|four|colonneFour|frigo|congelateur|caveVin|lv)/;

const estTapis = (m: { cle?: string; category?: string; haut?: number }) => est(m, TAPIS, /tapis/) || (m.haut ?? 1) < 0.05;
const estLit = (m: { cle?: string; category?: string }) => est(m, LIT, /^bed/);
const estCanape = (m: { cle?: string; category?: string }) => est(m, CANAPE, /sofa|couch/i);
const estTable = (m: { cle?: string; category?: string }) => est(m, TABLE, /^table$/);
const estDeCuisine = (m: { cle?: string; category?: string }) => est(m, CUISINE, /stove|oven|refrigerator|dishwasher/i);

/**
 * LE RECUL POUR S'EN SERVIR, devant (m) ; `cotes` : de part et d'autre.
 * Ouvrir une porte d'armoire, s'asseoir, tirer une chaise, faire son lit.
 */
const RECULS: [RegExp, { devant?: number; cotes?: number; autour?: number }][] = [
  [LIT, { cotes: 0.5 }],
  [CANAPE, { devant: 0.35 }],
  [TABLE, { autour: 0.55 }],
  [/^(armoire|dressing|commode|vestiaire|buffet|vitrine|biblio|casiers|coiffeuse|portant|colonneLinge|coffre)/, { devant: 0.6 }],
  [CUISINE, { devant: 0.8 }],
  [/^(baignoire|douche|lavabo|laveMains|meubleVasque|doubleVasque|wc|colonneSdb)/, { devant: 0.5 }],
  [/^(ll|sl)$/, { devant: 0.5 }],
  [BUREAU, { devant: 0.7 }],
  [/^fauteuil(?!Bureau)/, { devant: 0.3 }],
  [/^(cheminee|poele)/, { devant: 0.8 }],
];
const reculDe = (m: MeublePose) => (m.cle ? RECULS.find(([r]) => r.test(m.cle!))?.[1] : undefined);

/** Les bandes qu'il lui faut libres ; un lit se contente d'un côté s'il est étroit. */
function bandes(m: MeublePose): { pts: Pt[]; auChoix?: boolean }[] {
  const r = reculDe(m);
  if (!r) return [];
  const [w, d] = [m.width / 2, m.depth / 2];
  const out: { pts: Pt[]; auChoix?: boolean }[] = [];
  const devant = r.devant ?? r.autour;
  if (devant) out.push({ pts: rect(m, -w + JEU, -d - devant, w - JEU, -d) });
  if (r.autour) out.push({ pts: rect(m, -w + JEU, d, w - JEU, d + r.autour) });
  if (r.cotes) {
    const auChoix = m.width < 1.35;
    // À hauteur de buste : au pied, l'armoire en face a déjà sa bande ; à la tête, les chevets.
    out.push({ pts: rect(m, -w - r.cotes, -d * 0.6, -w, d * 0.2), auChoix });
    out.push({ pts: rect(m, w, -d * 0.6, w + r.cotes, d * 0.2), auChoix });
  }
  return out;
}

/** Ces deux-là vont ensemble : l'un dans le recul de l'autre n'est pas un défaut. */
function ensemble(a: MeublePose, b: MeublePose): boolean {
  const duo = (x: MeublePose, y: MeublePose) =>
    estTapis(x) ||
    (est(x, SIEGE, /chair/) && (estTable(y) || est(y, BUREAU) || est(y, /^ilot/))) ||
    (estCanape(y) && est(x, BASSE)) ||
    (estLit(y) && est(x, /^(chevet|lampeChevet|bancLit)/)) ||
    (est(y, BAIN) && est(x, /^(rideauDouche|paroiDouche|porteServiettes)/)) ||
    (est(y, /^wc/, /^toilet/i) && est(x, /^portePapier/)) ||
    (estDeCuisine(y) && est(x, /^credence/)) ||
    (estLit(y) && est(x, /^teteLit/)) ||
    (est(y, BUREAU) && est(x, /^(caisson|ecran|lampeBureau)/)) ||
    (est(y, /^fauteuil/, /chair/) && est(x, BASSE));
  return duo(a, b) || duo(b, a);
}

/** Une chaise se glisse sous la table. */
const sousLaTable = (a: MeublePose, b: MeublePose) => {
  const sous = (s: MeublePose, t: MeublePose) =>
    est(s, SIEGE, /chair/) &&
    (estTable(t) || est(t, BUREAU) || est(t, /^ilot/)) &&
    // Ses pieds dessous, pas la chaise.
    !seCroisent(emprise(s, 0.2), emprise(t, 0));
  return sous(a, b) || sous(b, a);
};

// ------------------------------------------------------------ juger

/** La largeur d'un passage (m). */
export const PASSAGE = 0.6;
const PAS = 0.1;
/** Un siège se pousse, un tapis se foule, ce qui pend laisse passer. */
const arrete = (m: MeublePose) => !estTapis(m) && !est(m, SIEGE, /chair/) && m.bas < 1.9;

interface Grille { x0: number; z0: number; nx: number; nz: number; libre: Uint8Array }
/** Où l'on passe dans la pièce VIDE : elle ne bouge pas, on ne la quadrille qu'une fois. */
const grilles = new WeakMap<Pt[], Grille | null>();
const LARGE = PASSAGE / 2 - 0.02;
function grilleDe(contour: Pt[]): Grille | null {
  const deja = grilles.get(contour);
  if (deja !== undefined) return deja;
  const xs = contour.map((p) => p.x);
  const zs = contour.map((p) => p.z);
  const [x0, z0] = [Math.min(...xs), Math.min(...zs)];
  const nx = Math.ceil((Math.max(...xs) - x0) / PAS);
  const nz = Math.ceil((Math.max(...zs) - z0) / PAS);
  let g: Grille | null = null;
  // Une maison entière en une pièce : on ne quadrille pas un hangar.
  if (nx * nz <= 40000) {
    g = { x0, z0, nx, nz, libre: new Uint8Array(nx * nz) };
    for (let j = 0; j < nz; j++) {
      for (let k = 0; k < nx; k++) {
        const p = { x: x0 + (k + 0.5) * PAS, z: z0 + (j + 0.5) * PAS };
        if (pointInPolygon(p, contour) && contour.every((a, e) => auSegment(p, a, contour[(e + 1) % contour.length]) >= LARGE)) g.libre[j * nx + k] = 1;
      }
    }
  }
  grilles.set(contour, g);
  return g;
}

/** Où l'on passe encore, autour des meubles de cette liste ; `chemin` : les cases d'un trajet connu, d'une porte à toutes les autres. */
const encombrees = new WeakMap<MeublePose[], { pour: Grille; n: number; libre: Uint8Array; chemin?: number[] }>();
/** Les portes que l'on ne peut plus rejoindre depuis la première. */
function portesCoupees(piece: PieceAMeubler, meubles: MeublePose[], deplus?: MeublePose): number {
  if (piece.portes.length < 2) return 0;
  const g = grilleDe(piece.contour);
  if (!g) return 0;
  const { x0, z0, nx, nz } = g;
  // Un seul meuble de plus que tout à l'heure : on part de ce qui restait libre.
  const deja = deplus && meubles === piece.meubles ? encombrees.get(meubles) : undefined;
  const connue = deja && deja.pour === g && deja.n === meubles.length ? deja : undefined;
  // Le meuble de plus laisse ce trajet entier : toutes les portes se rejoignent encore, sans rien chercher.
  if (connue?.chemin) {
    if (!arrete(deplus!)) return 0;
    const { ex, ez } = axes(deplus!.yaw);
    const w = (deplus!.width + 2 * LARGE) / 2;
    const d = (deplus!.depth + 2 * LARGE) / 2;
    const pris = (k: number) => {
      const dx = x0 + ((k % nx) + 0.5) * PAS - deplus!.cx;
      const dz = z0 + (Math.floor(k / nx) + 0.5) * PAS - deplus!.cz;
      return Math.abs(dx * ex.x + dz * ex.z) <= w && Math.abs(dx * ez.x + dz * ez.z) <= d;
    };
    if (!connue.chemin.some(pris)) return 0;
  }
  const libre = (connue ?? g).libre.slice();
  for (const m of connue ? [deplus!] : deplus ? [...meubles, deplus] : meubles) {
    if (!arrete(m)) continue;
    const { ex, ez } = axes(m.yaw);
    const [w, d] = [(m.width + 2 * LARGE) / 2, (m.depth + 2 * LARGE) / 2];
    // Les seules cases que ce meuble peut couvrir.
    const [rx, rz] = [Math.abs(ex.x) * w + Math.abs(ez.x) * d, Math.abs(ex.z) * w + Math.abs(ez.z) * d];
    const [i0, i1] = [Math.max(0, Math.floor((m.cx - rx - x0) / PAS) - 1), Math.min(nx - 1, Math.ceil((m.cx + rx - x0) / PAS) + 1)];
    const [j0, j1] = [Math.max(0, Math.floor((m.cz - rz - z0) / PAS) - 1), Math.min(nz - 1, Math.ceil((m.cz + rz - z0) / PAS) + 1)];
    for (let j = j0; j <= j1; j++) {
      const dz = z0 + (j + 0.5) * PAS - m.cz;
      for (let i = i0; i <= i1; i++) {
        const dx = x0 + (i + 0.5) * PAS - m.cx;
        if (Math.abs(dx * ex.x + dz * ex.z) <= w && Math.abs(dx * ez.x + dz * ez.z) <= d) libre[j * nx + i] = 0;
      }
    }
  }
  const garde: { pour: Grille; n: number; libre: Uint8Array; chemin?: number[] } | undefined = connue ?? (!deplus && meubles === piece.meubles ? { pour: g, n: meubles.length, libre } : undefined);
  if (garde && !connue) encombrees.set(meubles, garde);
  /** Les cases d'où l'on franchit cette porte. */
  const seuil = (o: { a: Pt; b: Pt }): number[] => {
    const out: number[] = [];
    const r = Math.ceil(0.55 / PAS);
    const ci = Math.floor(((o.a.x + o.b.x) / 2 - x0) / PAS);
    const cj = Math.floor(((o.a.z + o.b.z) / 2 - z0) / PAS);
    for (let j = Math.max(0, cj - r); j <= Math.min(nz - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(nx - 1, ci + r); i++) if (libre[j * nx + i]) out.push(j * nx + i);
    return out;
  };
  const marque = new Uint8Array(nx * nz);
  /** D'où l'on est venu : de quoi refaire le trajet. */
  const venue = new Int32Array(nx * nz).fill(-1);
  const arrivees: number[] = [];
  const pile = seuil(piece.portes[0]);
  // Toutes rejointes : on s'arrête là, sans visiter le reste de la pièce.
  const autres = piece.portes.slice(1);
  const qui: number[] = [];
  const rejointes = autres.map(() => false);
  let restent = autres.length;
  autres.forEach((o, i) => { for (const k of seuil(o)) qui.push(k, i); });
  /** Les cases d'une porte, à part : on ne cherche à qui est une case que si elle en est une. */
  const porte = new Uint8Array(nx * nz);
  for (let q = 0; q < qui.length; q += 2) porte[qui[q]] = 1;
  const marquer = (k: number) => {
    marque[k] = 1;
    if (!porte[k]) return;
    for (let q = 0; q < qui.length; q += 2)
      if (qui[q] === k && !rejointes[qui[q + 1]]) { rejointes[qui[q + 1]] = true; restent--; arrivees.push(k); }
  };
  for (const k of pile) marquer(k);
  const aller = (n: number, de: number) => {
    if (libre[n] && !marque[n]) {
      venue[n] = de;
      marquer(n);
      pile.push(n);
    }
  };
  // De proche en proche : le trajet gardé est court, peu de meubles le coupent.
  for (let t = 0; t < pile.length && restent > 0; t++) {
    const k = pile[t];
    const i = k % nx;
    if (i + 1 < nx) aller(k + 1, k);
    if (i > 0) aller(k - 1, k);
    if (k + nx < libre.length) aller(k + nx, k);
    if (k >= nx) aller(k - nx, k);
  }
  if (garde && restent === 0) {
    garde.chemin = [];
    for (let k of arrivees) for (; k >= 0; k = venue[k]) garde.chemin.push(k);
  }
  return restent;
}

/** Les trente centimètres devant une fenêtre, à cinq près de ses bords. `null` : trop étroite pour compter. */
function devantLaBaie(f: { a: Pt; b: Pt }): Pt[] | null {
  const L = dist(f.a, f.b);
  if (L < 0.1) return null;
  const u = { x: (f.b.x - f.a.x) / L, z: (f.b.z - f.a.z) / L };
  const n = { x: -u.z * 0.3, z: u.x * 0.3 };
  const k = Math.min(0.05, L / 4);
  const [a, b] = [{ x: f.a.x + u.x * k, z: f.a.z + u.z * k }, { x: f.b.x - u.x * k, z: f.b.z - u.z * k }];
  return [{ x: a.x + n.x, z: a.z + n.z }, { x: b.x + n.x, z: b.z + n.z }, { x: b.x - n.x, z: b.z - n.z }, { x: a.x - n.x, z: a.z - n.z }];
}

/** Ce que dessine un meuble DÉJÀ posé : il ne bouge pas pendant qu'on juge mille places pour le suivant. */
const dessins = new WeakMap<MeublePose, { sol: Pt[]; plein: Pt[]; reculs: Pt[][] }>();
const dessinDe = (o: MeublePose) => {
  let d = dessins.get(o);
  if (!d) dessins.set(o, (d = { sol: emprise(o), plein: emprise(o, JEU / 2), reculs: bandes(o).filter((b) => !b.auChoix).map((b) => b.pts) }));
  return d;
};
const devants = new WeakMap<object, { pts: Pt[] | null }>();
const devantGarde = (f: { a: Pt; b: Pt }): Pt[] | null => {
  let d = devants.get(f);
  if (!d) devants.set(f, (d = { pts: devantLaBaie(f) }));
  return d.pts;
};

/** La même liste d'une place à l'autre : les fenêtres d'une pièce ne bougent pas pendant qu'on la meuble. */
const baiesVues = new WeakMap<PieceAMeubler['fenetres'], Pt[][]>();
const lesBaies = (piece: PieceAMeubler): Pt[][] => {
  let b = baiesVues.get(piece.fenetres);
  if (!b) baiesVues.set(piece.fenetres, (b = piece.fenetres.map(devantLaBaie).filter((z): z is Pt[] => !!z)));
  return b;
};

/** Sans le passage, qui se compte à part : il coûte cent fois le reste. `vite` : le premier défaut grave suffit ; `graves` : tous ceux-là, sans le reste. */
export function jugerSurPlace(piece: PieceAMeubler, m: MeublePose, vite = false, graves = false): Defaut[] {
  const out: Defaut[] = [];
  const sol = emprise(m);
  if (!dansLaPiece(sol, piece.contour)) out.push({ sorte: 'mur', grave: true });
  if (vite && out.length > 0) return out;
  const tapis = estTapis(m);
  const autres = piece.meubles.filter((o) => o !== m && (!m.id || o.id !== m.id) && !auLoin(m, o, RECUL_MAXI));
  // Deux centimètres l'un dans l'autre, pas un de plus : au-delà, le plan les cerne de rouge (`meublesQuiSeChevauchent`).
  const plein = emprise(m, JEU / 2 - 0.001);
  const cadrePlein = cadreDe(plein);
  const cadreSol = cadreDe(sol);
  for (const o of autres) {
    if (tapis || estTapis(o)) continue;
    if (m.bas >= o.haut - 0.01 || o.bas >= m.haut - 0.01 || sousLaTable(m, o)) continue;
    if (croise(plein, cadrePlein, dessinDe(o).plein)) out.push({ sorte: 'chevauche', grave: true, avec: o.id });
  }
  if (!tapis && m.bas < 2.05 && prendUneZone(sol, piece.zones)) out.push({ sorte: 'porte', grave: true });
  if (graves || (vite && out.length > 0)) return out;
  if (!tapis) {
    for (const f of piece.fenetres) {
      if (m.haut <= f.bas + 0.05 || est(m, /^rideaux/)) continue;
      const devant = devantGarde(f);
      if (!devant || !croise(sol, cadreSol, devant)) continue;
      const L = dist(f.a, f.b);
      const u = { x: (f.b.x - f.a.x) / L, z: (f.b.z - f.a.z) / L };
      const le = sol.map((q) => (q.x - f.a.x) * u.x + (q.z - f.a.z) * u.z);
      out.push({ sorte: 'fenetre', grave: false, ...(f.bas < 0.1 ? { onEnSort: true, couvre: Math.min(L, Math.max(...le)) - Math.max(0, Math.min(...le)) } : {}) });
    }
  }
  if (!tapis && m.bas < 1.9) {
    // Mon recul : ni mur, ni meuble. Et je ne prends pas celui des autres.
    const gene = (pts: Pt[]) => {
      if (!dansLaPiece(pts, piece.contour)) return true;
      const c = cadreDe(pts);
      // Le dessin d'abord, qui ne coûte rien ; « vont-ils ensemble ? » se lit à leurs noms, et coûte.
      return autres.some((o) => o.bas < 1.9 && croise(pts, c, dessinDe(o).sol) && !ensemble(m, o));
    };
    const miennes = bandes(m).map((b) => ({ ...b, gene: gene(b.pts) }));
    const auChoix = miennes.filter((b) => b.auChoix);
    if (miennes.some((b) => !b.auChoix && b.gene) || (auChoix.length > 0 && auChoix.every((b) => b.gene))) out.push({ sorte: 'recul', grave: false });
    for (const o of autres) {
      if (dessinDe(o).reculs.some((b) => croise(sol, cadreSol, b)) && !ensemble(m, o)) out.push({ sorte: 'recul', grave: false, avec: o.id });
    }
  }
  return out;
}

/** `avant` : ce qui était coupé sans lui, quand on le sait déjà. */
const coupeLePassage = (piece: PieceAMeubler, m: MeublePose, avant?: number): boolean => {
  if (!arrete(m) || piece.portes.length < 2) return false;
  const autres = piece.meubles.filter((o) => o !== m && (!m.id || o.id !== m.id));
  // Ce qui était déjà coupé ne se reproche pas au dernier venu.
  // Personne n'est écarté : la même liste, et non sa copie, dit qu'on la connaît déjà.
  const la = autres.length === piece.meubles.length ? piece.meubles : autres;
  return portesCoupees(piece, la, m) > (avant ?? portesCoupees(piece, autres));
};

/** TOUT ce qui ne va pas à cette place, le plus grave d'abord. Vide : rien à redire. */
export function juger(piece: PieceAMeubler, m: MeublePose): Defaut[] {
  const d = jugerSurPlace(piece, m);
  if (!d.some((x) => x.grave) && coupeLePassage(piece, m)) d.push({ sorte: 'passage', grave: true });
  return d.sort((a, b) => Number(b.grave) - Number(a.grave));
}

/** La place est-elle tenable ? Ni dans un mur, ni sur un autre, ni devant une porte, ni en travers. */
export const tient = (defauts: Defaut[]): boolean => !defauts.some((d) => d.grave);

// ------------------------------------------------------------ candidats

interface Mur {
  i: number;
  a: Pt;
  L: number;
  /** Le long du mur, et vers la pièce. */
  u: Pt;
  n: Pt;
}

function mursDe(contour: Pt[]): Mur[] {
  let aire = 0;
  contour.forEach((p, i) => {
    const q = contour[(i + 1) % contour.length];
    aire += p.x * q.z - q.x * p.z;
  });
  const sens = aire > 0 ? 1 : -1;
  return contour
    .map((a, i) => {
      const b = contour[(i + 1) % contour.length];
      const L = dist(a, b);
      const u = { x: (b.x - a.x) / (L || 1), z: (b.z - a.z) / (L || 1) };
      return { i, a, L, u, n: { x: -u.z * sens, z: u.x * sens } };
    })
    .filter((m) => m.L > 0.3);
}

type Candidat = Omit<Place, 'defauts'>;
const COLLE = 0.005;
/** Combien il faut regretter un défaut qui n'interdit pas. */
const COUT: Record<SorteDeDefaut, number> = { mur: 99, chevauche: 99, porte: 99, passage: 99, fenetre: 1.2, recul: 1.5 };
/** Une porte-fenêtre ne se couvre que si aucun autre mur n'est libre, et du moins possible : plus que tous les regrets d'une place réunis. */
const ON_EN_SORT = 20;

/** L'article, à cette place. */
export const poseDe = (a: Article, c: { x: number; z: number; yaw: number }): MeublePose => ({
  cle: a.cle,
  category: a.category,
  cx: c.x,
  cz: c.z,
  width: a.width,
  depth: a.depth,
  yaw: c.yaw,
  bas: a.base ?? 0,
  haut: (a.base ?? 0) + a.height,
});

/** Où il y a de la vue devant soi : la distance jusqu'au mur d'en face (m). */
function devantSoi(p: Pt, n: Pt, contour: Pt[]): number {
  for (let d = 0.3; d < 8; d += 0.2) if (!pointInPolygon({ x: p.x + n.x * d, z: p.z + n.z * d }, contour)) return d;
  return 8;
}

const proche = (p: Pt, ms: MeublePose[]) => Math.min(...ms.map((m) => dist(p, { x: m.cx, z: m.cz })));
const deplacer = (p: Pt, v: Pt, k: number): Pt => ({ x: p.x + v.x * k, z: p.z + v.z * k });

/** Les angles plaisent à une armoire, le milieu du mur à un lit ou un canapé. */
const AU_MILIEU = /^(lit|teteLit|credence|canape|convertible|meridienne|cheminee|meubleTv|tv|buffet|radiateur|affiche|triptyque|grandeToile|tableauPortrait|cadresPhotos)/;
/** Évier, plaque, réfrigérateur et un plan de travail (m). */
const UNE_CUISINE = 2.6;
/** Un objet posé au sol : dans un angle libre, jamais en travers du chemin. */
const DANS_UN_COIN = /^(grandVase|bouquetSec|plante|monstera|palmier|olivier|ficusLyre|sansevieria|cactus|ventilateur|panierChien)/;
const LOIN_DE_LA_PORTE = /^(lit|canape|wc|bureau)/;

/** Le long des murs, tous les dix centimètres, et pile aux endroits qui comptent. */
function auxMurs(piece: PieceAMeubler, murs: Mur[], a: Article): Candidat[] {
  const out: Candidat[] = [];
  const cuisine = piece.meubles.filter(estDeCuisine);
  const canapes = piece.meubles.filter(estCanape);
  const entrees = piece.portes.map((o) => ({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }));
  /** Le mur libre d'un seul tenant autour de `s` (m). */
  const place = (m: Mur, s: number): number => {
    let [g, d] = [0, m.L];
    const prend = (s0: number, s1: number) => {
      if (s1 <= s) g = Math.max(g, s1);
      else if (s0 >= s) d = Math.min(d, s0);
    };
    for (const pts of [...piece.zones, ...piece.meubles.filter((v) => !estTapis(v)).map((v) => emprise(v))]) {
      const t = pts.map((p) => (p.x - m.a.x) * m.n.x + (p.z - m.a.z) * m.n.z);
      if (Math.min(...t) > a.depth) continue;
      const l = pts.map((p) => (p.x - m.a.x) * m.u.x + (p.z - m.a.z) * m.u.z);
      prend(Math.min(...l), Math.max(...l));
    }
    return d - g;
  };
  for (const m of murs) {
    if (m.L < a.width + 2 * COLLE) continue;
    const [s0, s1] = [a.width / 2 + COLLE, m.L - a.width / 2 - COLLE];
    const pas = new Set<number>([s0, s1, (s0 + s1) / 2]);
    for (let s = s0; s < s1; s += 0.1) pas.add(s);
    // Au flanc de ceux qui sont déjà contre ce mur, sans jour entre les deux.
    for (const v of piece.meubles) {
      const { ex } = axes(v.yaw);
      if (Math.abs(ex.x * m.u.x + ex.z * m.u.z) < 0.99) continue;
      const w = { x: v.cx - m.a.x, z: v.cz - m.a.z };
      if (Math.abs(w.x * m.n.x + w.z * m.n.z - v.depth / 2) > 0.15) continue;
      const s = w.x * m.u.x + w.z * m.u.z;
      for (const k of [-1, 1]) pas.add(s + (k * (v.width + a.width)) / 2 + k * 0.001);
    }
    // Au ras de ce qui dépasse devant ce mur : une desserte tient entre le canapé et la table.
    for (const v of piece.meubles) {
      if (estTapis(v)) continue;
      const pts = emprise(v, 0);
      if (Math.min(...pts.map((p) => (p.x - m.a.x) * m.n.x + (p.z - m.a.z) * m.n.z)) > a.depth) continue;
      const l = pts.map((p) => (p.x - m.a.x) * m.u.x + (p.z - m.a.z) * m.u.z);
      pas.add(Math.min(...l) - a.width / 2 - 0.001);
      pas.add(Math.max(...l) + a.width / 2 + 0.001);
    }
    // Au milieu d'une fenêtre : un évier, un bureau.
    for (const f of piece.fenetres) pas.add((((f.a.x + f.b.x) / 2 - m.a.x) * m.u.x) + (((f.a.z + f.b.z) / 2 - m.a.z) * m.u.z));
    for (const s of pas) {
      if (s < s0 - 1e-6 || s > s1 + 1e-6) continue;
      const nu = deplacer(m.a, m.u, s);
      const c = deplacer(nu, m.n, a.depth / 2 + COLLE);
      const coin = Math.min(s - s0, s1 - s);
      let note = 1;
      if (AU_MILIEU.test(a.cle)) note += Math.abs(s - m.L / 2) * 0.25;
      else if (DANS_UN_COIN.test(a.cle)) note += Math.min(coin, 1.5) * 0.8;
      else note += Math.min(coin, 1.5) * 0.35;
      if (LOIN_DE_LA_PORTE.test(a.cle) && entrees.length > 0) note -= Math.min(4, Math.min(...entrees.map((e) => dist(e, c)))) * 0.15;
      if (estCanape(a)) {
        const vue = devantSoi(c, m.n, piece.contour);
        note += vue < 2.4 ? (2.4 - vue) * 1.2 : 0;
        if (cuisine.length > 0) note -= Math.min(4, proche(c, cuisine)) * 0.35;
        // La télé ira en face : il lui faut un bout de mur, pas une porte, ni une fenêtre.
        const face = deplacer(c, m.n, vue - 0.1);
        const ecran = rect({ cx: face.x, cz: face.z, yaw: dosVers(m.n) }, -0.7, -0.25, 0.7, 0.25);
        if (prendUneZone(ecran, piece.zones) || prendUneZone(ecran, lesBaies(piece))) note += 0.5;
      } else if (estDeCuisine(a)) {
        if (cuisine.length > 0) note += proche(c, cuisine) * 0.6;
        else {
          // La première : là où les suivantes tiendront, l'une contre l'autre.
          note += Math.max(0, UNE_CUISINE - place(m, s)) * 0.8;
          if (canapes.length > 0) note -= Math.min(4, proche(c, canapes)) * 0.15;
        }
      } else if (BUREAU.test(a.cle)) {
        const jour = piece.fenetres.map((f) => dist(c, { x: (f.a.x + f.b.x) / 2, z: (f.a.z + f.b.z) / 2 }));
        if (jour.length > 0) note += Math.min(3, Math.min(...jour)) * 0.2;
      }
      out.push({ x: c.x, z: c.z, yaw: dosVers({ x: -m.n.x, z: -m.n.z }), mur: m.i, note });
    }
  }
  return out;
}

/** Au milieu de la pièce, sur une trame : une table, un tapis, un vélo. */
function auLarge(piece: PieceAMeubler, murs: Mur[], a: Article, pres?: Pt): Candidat[] {
  const out: Candidat[] = [];
  if (murs.length === 0) return out;
  const grand = murs.reduce((p, q) => (q.L > p.L ? q : p));
  const cuisine = piece.meubles.filter(estDeCuisine);
  const canapes = piece.meubles.filter(estCanape);
  const table = estTable(a);
  const ts = piece.contour.map((p) => ({ s: (p.x - grand.a.x) * grand.u.x + (p.z - grand.a.z) * grand.u.z, t: (p.x - grand.a.x) * grand.n.x + (p.z - grand.a.z) * grand.n.z }));
  const [s0, s1] = [Math.min(...ts.map((q) => q.s)), Math.max(...ts.map((q) => q.s))];
  const [t0, t1] = [Math.min(...ts.map((q) => q.t)), Math.max(...ts.map((q) => q.t))];
  const milieu = { s: (s0 + s1) / 2, t: (t0 + t1) / 2 };
  // Le point qu'on regarde d'abord : dans une pièce vide, une table reste pile au milieu.
  const points: { s: number; t: number; vise?: boolean }[] = pres
    ? [{ s: (pres.x - grand.a.x) * grand.u.x + (pres.z - grand.a.z) * grand.u.z, t: (pres.x - grand.a.x) * grand.n.x + (pres.z - grand.a.z) * grand.n.z, vise: true }]
    : [];
  for (let s = s0 + 0.3; s < s1; s += 0.2) for (let t = t0 + 0.3; t < t1; t += 0.2) points.push({ s, t });
  for (const { s, t, vise } of points) {
    const c = vise ? { x: pres!.x, z: pres!.z } : deplacer(deplacer(grand.a, grand.u, s), grand.n, t);
    for (const yaw of [dosVers(grand.n), dosVers(grand.u)]) {
      let note = 1 + Math.hypot(s - milieu.s, t - milieu.t) * (table ? 0.05 : 0.2);
      if (table && cuisine.length > 0) note += proche(c, cuisine) * 0.25;
      if (table && canapes.length > 0) note -= Math.min(3, proche(c, canapes)) * 0.3;
      if (table) {
        const jour = piece.fenetres.map((f) => dist(c, { x: (f.a.x + f.b.x) / 2, z: (f.a.z + f.b.z) / 2 }));
        if (jour.length > 0) note += Math.min(3, Math.min(...jour)) * 0.12;
        // On circule autour : à moins de 75 cm du mur, une chaise ne recule plus.
        const bords = Math.min(...murs.map((m) => Math.abs((c.x - m.a.x) * m.n.x + (c.z - m.a.z) * m.n.z)));
        note += Math.max(0, 0.45 + 0.75 - bords) * 0.8;
      }
      out.push({ x: c.x, z: c.z, yaw, note: vise ? note - 0.1 : note });
    }
  }
  return out;
}

/** Là où un autre meuble l'appelle. Rien ne l'appelle : une liste vide. */
function parRelation(piece: PieceAMeubler, murs: Mur[], a: Article): Candidat[] {
  const out: Candidat[] = [];
  const la = (m: MeublePose, x: number, z: number, yaw: number, note = 0) => {
    const p = versLePlan(m, x, z);
    out.push({ x: p.x, z: p.z, yaw, relation: true, note });
  };
  const prises = (m: MeublePose) => piece.meubles.filter((o) => est(o, SIEGE, /chair/) && dist({ x: o.cx, z: o.cz }, { x: m.cx, z: m.cz }) < m.width / 2 + 0.8);

  if (/^chevet|^lampeChevet/.test(a.cle)) {
    for (const l of piece.meubles.filter(estLit)) {
      const z = l.depth / 2 - a.depth / 2;
      for (const k of [-1, 1]) la(l, k * (l.width / 2 + a.width / 2 + 0.03), z, l.yaw);
    }
  } else if (/^bancLit/.test(a.cle)) {
    for (const l of piece.meubles.filter(estLit)) la(l, 0, -l.depth / 2 - a.depth / 2 - 0.05, l.yaw);
  } else if (/^tableBasse|^tablesGigognes|^pouf/.test(a.cle)) {
    for (const c of piece.meubles.filter(estCanape)) {
      la(c, 0, -c.depth / 2 - a.depth / 2 - 0.4, c.yaw);
      la(c, 0, -c.depth / 2 - a.depth / 2 - 0.3, c.yaw, 0.1);
      for (const k of [-1, 1]) la(c, k * (c.width / 2 + a.width / 2 + 0.15), -c.depth / 2 - a.depth / 2, c.yaw, 0.6);
    }
  } else if (/^boutCanape|^lampadaire/.test(a.cle)) {
    for (const c of piece.meubles.filter(estCanape))
      for (const k of [-1, 1]) la(c, k * (c.width / 2 + a.width / 2 + 0.05), c.depth / 2 - a.depth / 2 - 0.05, c.yaw);
  } else if (SEPARE.test(a.cle)) {
    // Un bout contre un mur, en travers : c'est là qu'on coupe un séjour.
    for (const m of murs) {
      for (let s = a.depth / 2 + 0.3; s <= m.L - a.depth / 2 - 0.3; s += 0.1) {
        const p = deplacer(deplacer(m.a, m.u, s), m.n, a.width / 2 + COLLE);
        const recul = devantSoi(deplacer(m.a, m.u, s), m.n, piece.contour);
        // Il reste de quoi passer au bout, et de quoi vivre de chaque côté.
        if (recul < a.width + 0.75) continue;
        out.push({ x: p.x, z: p.z, yaw: dosVers(m.u), relation: true, note: Math.abs(s / m.L - 0.5) * 2 + (m.L < 2.4 ? 1.5 : 0) + (recul > 3.6 ? 0.3 : 0) });
      }
    }
  } else if (a.cle === 'tapisBain') {
    for (const b of piece.meubles.filter(estBain)) {
      la(b, 0, -b.depth / 2 - a.depth / 2 - 0.03, b.yaw);
      for (const k of [-1, 1]) la(b, k * (b.width / 2 + a.depth / 2 + 0.03), 0, b.yaw + Math.PI / 2, 0.5);
    }
    for (const v of piece.meubles.filter((o) => est(o, /^(lavabo|laveMains|meubleVasque|doubleVasque)/, /^sink$/i))) la(v, 0, -v.depth / 2 - a.depth / 2 - 0.05, v.yaw, 0.8);
  } else if (/^(rideauDouche|paroiDouche)$/.test(a.cle)) {
    for (const b of piece.meubles.filter(estBain)) {
      const note = /^(douche|doucheAngle|doucheItalienne|baignoireDouche)$/.test(b.cle ?? '') ? 1 : 0;
      // Sur le bord de la baignoire, du côté du mur ; devant une douche, au ras du receveur.
      if ((a.base ?? 0) > 0.2) for (const k of [-1, 1]) la(b, (k * (b.width - a.width)) / 2, -b.depth / 2 + a.depth / 2 + 0.01, b.yaw + (k > 0 ? Math.PI : 0), note + (k > 0 ? 0.01 : 0));
      else la(b, a.cle === 'paroiDouche' ? (a.width - b.width) / 2 : 0, -b.depth / 2 - a.depth / 2 - 0.005, b.yaw, note);
    }
  } else if (a.cle === 'portePapier') {
    for (const w of piece.meubles.filter((o) => est(o, /^wc/, /^toilet$/i))) {
      for (const m of murs) {
        const ou = (q: Pt) => ({ s: (q.x - m.a.x) * m.u.x + (q.z - m.a.z) * m.u.z, loin: (q.x - m.a.x) * m.n.x + (q.z - m.a.z) * m.n.z });
        const { ez } = axes(w.yaw);
        const cote = Math.abs(ez.x * m.n.x + ez.z * m.n.z) < 0.3;
        // De côté, à portée de main, au bout de la cuvette ; sinon derrière, près du réservoir.
        for (const [x, z, note] of cote ? [[0, -w.depth / 2 + 0.1, 0], [0, -w.depth / 2 + 0.25, 0.1]] : [[w.width / 2 + 0.16, w.depth / 2, 0.9], [-w.width / 2 - 0.16, w.depth / 2, 0.9]]) {
          const { s, loin } = ou(versLePlan(w, x, z));
          if (loin < 0 || loin > (cote ? w.width / 2 + 0.55 : 0.2) || s < a.width / 2 || s > m.L - a.width / 2) continue;
          const p = deplacer(deplacer(m.a, m.u, s), m.n, a.depth / 2 + COLLE);
          out.push({ x: p.x, z: p.z, yaw: dosVers({ x: -m.n.x, z: -m.n.z }), mur: m.i, relation: true, note: note + loin });
        }
      }
    }
  } else if (a.cle === 'porteServiettes') {
    for (const b of piece.meubles.filter((o) => estBain(o) || est(o, /^(lavabo|meubleVasque|doubleVasque)/, /^sink$/i)))
      for (const k of [-1, 1]) for (const e of [0.06, 0.25]) la(b, k * (b.width / 2 + a.width / 2 + e), b.depth / 2 - a.depth / 2, b.yaw, (estBain(b) ? 0 : 0.2) + e);
  } else if (a.cle === 'credence') {
    for (const c of piece.meubles.filter(estDeCuisine)) la(c, 0, c.depth / 2 - a.depth / 2, c.yaw);
  } else if (a.cle === 'teteLit') {
    for (const l of piece.meubles.filter(estLit)) la(l, 0, l.depth / 2 + a.depth / 2, l.yaw);
  } else if (TAPIS.test(a.cle)) {
    for (const c of piece.meubles.filter(estCanape)) la(c, 0, -c.depth / 2 - a.depth / 2 + 0.15, c.yaw);
    for (const l of piece.meubles.filter(estLit)) la(l, 0, -l.depth / 2 - a.depth / 2 + 0.7, l.yaw, 0.2);
    for (const t of piece.meubles.filter(estTable)) la(t, 0, 0, t.yaw, 0.4);
  } else if (/^(meubleTv|tv$|meubleTvSuspendu)/.test(a.cle)) {
    // L'un au-dessus de l'autre, sur le même axe.
    for (const t of piece.meubles.filter((o) => est(o, a.cle === 'tv' ? /^meubleTv/ : /^tv$/, a.cle === 'tv' ? undefined : /television/)))
      la(t, 0, t.depth / 2 - a.depth / 2, t.yaw, -1);
    for (const c of piece.meubles.filter(estCanape)) {
      const { ez } = axes(c.yaw);
      for (const m of murs) {
        // Le mur que le canapé regarde.
        if (m.n.x * ez.x + m.n.z * ez.z < 0.9 || m.L < a.width) continue;
        const s = borne((c.cx - m.a.x) * m.u.x + (c.cz - m.a.z) * m.u.z, a.width / 2 + COLLE, m.L - a.width / 2 - COLLE);
        for (let e = -1.2; e <= 1.21; e += 0.1) {
          const k = borne(s + e, a.width / 2 + COLLE, m.L - a.width / 2 - COLLE);
          const p = deplacer(deplacer(m.a, m.u, k), m.n, a.depth / 2 + COLLE);
          const recul = (c.cx - p.x) * m.n.x + (c.cz - p.z) * m.n.z;
          if (recul < 1.2) continue;
          out.push({ x: p.x, z: p.z, yaw: dosVers({ x: -m.n.x, z: -m.n.z }), mur: m.i, relation: true, note: Math.abs(e) * 0.5 + (recul > 5 ? 0.5 : 0) });
        }
      }
    }
  } else if (/^fauteuil(Relax)?$/.test(a.cle)) {
    for (const c of piece.meubles.filter(estCanape)) {
      const face = -c.depth / 2 - 0.4 - 0.39;
      for (const k of [-1, 1]) {
        const { ex } = axes(c.yaw);
        // De côté, tourné vers la table basse ; sinon en face du canapé.
        la(c, k * (c.width / 2 + a.depth / 2 - 0.1), face, dosVers({ x: ex.x * k, z: ex.z * k }), 0.1);
        la(c, k * 0.5, face - 0.39 - a.depth / 2 - 0.35, c.yaw + Math.PI, 0.3);
      }
    }
  } else if (/^fauteuilBureau/.test(a.cle)) {
    for (const b of piece.meubles.filter((o) => est(o, BUREAU))) la(b, 0, -b.depth / 2 - a.depth / 2 + 0.15, b.yaw + Math.PI);
  } else if (/^(caisson$|ecran|lampeBureau)/.test(a.cle)) {
    for (const b of piece.meubles.filter((o) => est(o, BUREAU)))
      la(b, a.cle === 'ecran' ? 0 : b.width / 2 - a.width / 2 - 0.05, b.depth / 2 - a.depth / 2 - 0.05, b.yaw);
  } else if (SIEGE.test(a.cle)) {
    for (const t of piece.meubles.filter((o) => estTable(o) || (/^tabouret/.test(a.cle) && est(o, /^ilot/)))) {
      const deja = prises(t).length;
      const rang = Math.max(1, Math.floor(t.width / 0.62));
      const loin = t.depth / 2 + a.depth / 2 + 0.03;
      for (let i = 0; i < rang; i++) {
        const x = -t.width / 2 + (t.width / rang) * (i + 0.5);
        const { ez } = axes(t.yaw);
        la(t, x, -loin, dosVers({ x: -ez.x, z: -ez.z }), deja * 0.05 + i * 0.01);
        la(t, x, loin, dosVers(ez), deja * 0.05 + i * 0.01 + 0.005);
      }
      const { ex } = axes(t.yaw);
      for (const k of [-1, 1]) la(t, k * (t.width / 2 + a.depth / 2 + 0.03), 0, dosVers({ x: ex.x * k, z: ex.z * k }), 0.3);
    }
  } else if (/^sl$|^ll$/.test(a.cle)) {
    for (const o of piece.meubles.filter((m) => est(m, a.cle === 'sl' ? /^ll$/ : /^sl$/)))
      for (const k of [-1, 1]) la(o, k * (o.width / 2 + a.width / 2 + 0.01), o.depth / 2 - a.depth / 2, o.yaw);
  }
  return out;
}

/**
 * UN ÉCRAN DEVANT UNE FENÊTRE SE REGARDE À CONTRE-JOUR, même sur un meuble plus
 * bas que l'appui. Un autre bout de mur libre passe devant ; mais en face du
 * canapé il y reste, plutôt que de lui tourner le côté.
 */
const ECRAN = /^(meubleTv|tv$|tvPied|tvBras)/;
/** Le meuble de la télé va contre un mur, ou nulle part : au milieu de la pièce, il ne porte rien. */
export const auMurOuRien = (cle: string): boolean => /^meubleTv/.test(cle);
const CONTRE_JOUR = 2;
/** L'écran, ou son meuble, est-il devant une fenêtre, à quelque hauteur que soit l'appui ? */
export const aContreJour = (piece: PieceAMeubler, m: MeublePose): boolean => prendUneZone(emprise(m), lesBaies(piece));

/** Ce qui vit loin des murs. Le reste leur tourne le dos. */
const AU_LARGE = /^(table(Repas|Pliante|Ronde|Ovale|Extensible|Haute|Basse|Jardin|Treteaux|Croisee|Metal|Cannelee|Marbre)|tablesGigognes|ilot|tapis|pouf|billard|babyfoot|voiture|piscine|spa|baignoireIlot|parasol|transat|bainSoleil)/;

/**
 * DU MEILLEUR AU MOINS BON, SANS TOUT JUGER. Un défaut ne fait qu'alourdir une
 * note : une place jugée qui reste sous la note nue de la suivante est la
 * meilleure. On en jugeait mille pour en garder trois, sur le téléphone aussi.
 * À égalité, la première trouvée : la même pièce rend toujours les mêmes places.
 */
function* duMeilleurAuMoinsBon(tous: Candidat[], juge: (c: Candidat) => Place | null): Generator<Place, void, void> {
  const ordre = tous.map((c, i) => ({ c, i })).sort((p, q) => p.c.note - q.c.note || p.i - q.i);
  const jugees: { p: Place; i: number }[] = [];
  const avant = (a: { p: Place; i: number }, b: { p: Place; i: number }) => a.p.note - b.p.note || a.i - b.i;
  let k = 0;
  for (;;) {
    // Tant qu'une place non jugée pourrait encore passer devant, on la juge.
    while (k < ordre.length && (jugees.length === 0 || ordre[k].c.note <= jugees[0].p.note)) {
      const { c, i } = ordre[k++];
      const p = juge(c);
      if (!p) continue;
      const neuve = { p, i };
      let [g, d] = [0, jugees.length];
      while (g < d) { const m = (g + d) >> 1; if (avant(jugees[m], neuve) < 0) g = m + 1; else d = m; }
      jugees.splice(g, 0, neuve);
    }
    const mieux = jugees.shift();
    if (!mieux) return;
    yield mieux.p;
  }
}

/**
 * LES `n` MEILLEURES PLACES, vraiment différentes : un autre mur, un autre
 * sens, ou plus d'un mètre plus loin. Toutes tiennent (`juger`) ; la meilleure
 * d'abord. `pres` : ce qu'on a sous les yeux, pour départager à peine.
 */
export function places(piece: PieceAMeubler, a: Article, n = 3, o: { pres?: Pt } = {}): Place[] {
  const murs = mursDe(piece.contour);
  const appeles = parRelation(piece, murs, a);
  const seul = appeles.length === 0;
  const large = AU_LARGE.test(a.cle);
  const milieu = large || SIEGE.test(a.cle);
  /*
    UNE DEUXIÈME TABLE NE SE COLLE PAS À LA PREMIÈRE — superviseur design,
    02/01/2027 : la table pliante se posait contre la table à manger, dépliée au
    milieu du séjour. On tourne autour de chacune ; et une pliante qui vient en
    plus se range d'abord contre un mur libre.
  */
  const tables = estTable(a) ? piece.meubles.filter(estTable) : [];
  const enPlus = tables.length > 0 && /^tablePliante/.test(a.cle);
  const serrees = (c: Candidat): number => (tables.length === 0 ? 0 : [PASSAGE, PASSAGE / 2, 0.05].filter((air) => tables.some((t) => seCroisent(emprise(poseDe(a, c), 0), emprise(t, -air)))).length);
  const tous = [
    ...appeles,
    // Personne ne l'attend, ou sa place est prise : les murs, sinon le milieu.
    ...(milieu && !seul ? [] : auxMurs(piece, murs, a).map((c) => ({ ...c, note: c.note + (enPlus ? 0 : milieu ? 2.5 : seul ? 0 : 1) }))),
    ...(milieu ? auLarge(piece, murs, a, o.pres).map((c) => ({ ...c, note: c.note + (enPlus ? 2.5 : seul ? 0 : 1.5) })) : []),
  ];
  const baies = ECRAN.test(a.cle) ? lesBaies(piece) : [];
  const juge = (c: Candidat): Place | null => {
    const defauts = jugerSurPlace(piece, poseDe(a, c), true);
    if (!tient(defauts)) return null;
    const cout = defauts.reduce((s, d) => s + COUT[d.sorte] * (d.sorte === 'fenetre' && CACHERAIT.test(a.cle) ? 4 : 1) + (d.onEnSort ? ON_EN_SORT * (1 + d.couvre!) : 0), 0) + (o.pres ? dist(o.pres, c) * 0.03 : 0) + serrees(c) * COUT.recul;
    const contreJour = baies.length > 0 && prendUneZone(emprise(poseDe(a, c)), baies) ? CONTRE_JOUR * (c.relation ? 0.45 : 1) : 0;
    return { ...c, note: c.note + cout + contreJour, defauts };
  };
  const out: Place[] = [];
  let essais = 0;
  const avant = arrete(poseDe(a, { x: 0, z: 0, yaw: 0 })) ? portesCoupees(piece, piece.meubles) : 0;
  for (const p of duMeilleurAuMoinsBon(tous, juge)) {
    if (out.length >= n || essais > 60) break;
    const pareille = out.some((q) => Math.cos(p.yaw - q.yaw) > 0.9 && p.mur === q.mur && dist(p, q) < 1);
    if (pareille) continue;
    essais++;
    if (coupeLePassage(piece, poseDe(a, p), avant)) continue;
    out.push(p);
  }
  return out;
}

/**
 * SA PLACE DÉPEND D'UN AUTRE MEUBLE, ou elle est loin des murs : le chevet, la
 * table basse, la télé, la chaise, la table. Ceux-là se demandent ICI d'abord ;
 * ce qui ne fait que s'adosser a aussi `placeDosAuMur`.
 */
export const seCherche = (cle: string): boolean =>
  AU_LARGE.test(cle) || SIEGE.test(cle) || SEPARE.test(cle) || /^(rideauDouche|paroiDouche|portePapier|porteServiettes|teteLit|credence|chevet|bancLit|boutCanape|lampadaire|meubleTv|tv$|fauteuil|caisson$|ll$|sl$)/.test(cle);

/** La meilleure place, ou `null` : ça ne tient pas. */
export const placer = (piece: PieceAMeubler, a: Article, o: { pres?: Pt } = {}): Place | null => places(piece, a, 1, o)[0] ?? null;

/** Un rideau passe derrière ce qui est sous la fenêtre. */
const TOMBE_DERRIERE = /^(rideaux|voilage|store)/;
/** À travers un mur, ou sur un autre meuble : là, il ne tient pas. Une porte gênée, elle, se signale. */
export const neTientPas = (piece: PieceAMeubler, m: MeublePose): boolean =>
  jugerSurPlace(piece, m).some((d) => d.sorte === 'mur' || (d.sorte === 'chevauche' && !est(m, TOMBE_DERRIERE)));

type Ici = { x: number; z: number; yaw: number };
/**
 * LA PLACE QUI RESTE, quand celles qu'on aurait choisies sont prises : au plus
 * près, dos à un mur s'il en a un, sinon au large, hors des portes si l'on
 * peut. `null` : il ne tient VRAIMENT pas, et c'est à l'app de le dire. Un
 * canapé en U choisi dans un studio tombait dans la salle d'eau, à cheval sur
 * la façade.
 */
export function placeQuiReste(piece: PieceAMeubler, a: Article, pres: Pt, cap: number, { adosse = false, mural = false } = {}): { x: number; z: number; yaw: number } | null {
  const murs = mursDe(piece.contour);
  const contreLeMur = murs.flatMap((m) => {
    const out: Ici[] = [];
    const [s0, s1] = [a.width / 2 + COLLE, m.L - a.width / 2 - COLLE];
    const k = a.depth / 2 + COLLE;
    for (let s = s0; s <= s1 + 1e-9; s += Math.max(0.01, Math.min(0.05, s1 - s))) {
      out.push({ x: m.a.x + m.u.x * s + m.n.x * k, z: m.a.z + m.u.z * s + m.n.z * k, yaw: dosVers({ x: -m.n.x, z: -m.n.z }) });
      if (s >= s1 - 1e-9) break;
    }
    return out;
  });
  const auLarge = () => {
    const [xs, zs] = [piece.contour.map((p) => p.x), piece.contour.map((p) => p.z)];
    const out: Ici[] = [];
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.1)
      for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.1)
        for (const yaw of [cap, cap + Math.PI / 2]) out.push({ x, z, yaw });
    return out;
  };
  const aToucher = contreLeMur.map((c) => ({ c, d: dist(c, pres), grille: false }));
  const grille = () => auLarge().map((c) => ({ c, d: dist(c, pres), grille: true }));
  const listes = mural ? [() => aToucher] : adosse ? [() => aToucher, grille] : [() => [...grille(), ...aToucher]];
  /*
    LA PLUS PROCHE D'ABORD, ET L'ON S'ARRÊTE LÀ. Deux mille places se cherchaient dans la
    pièce, puis se triaient, pour n'en lire souvent que quelques-unes : au lâcher d'un coin,
    c'était la moitié du calcul. De rond en rond, on ne trie que celles qu'on va regarder ;
    l'ordre est le même.
  */
  const vues: Ici[] = [];
  function* deProcheEnProche(): Generator<Ici> {
    for (const liste of listes) {
      let reste = liste();
      for (let rayon = 0.4; reste.length > 0; rayon *= 2) {
        // Au-delà de cent mètres, tout ce qui reste d'un coup : une place sans distance ne tourne pas sans fin.
        const dedans = (p: { d: number }) => rayon > 100 || p.d <= rayon;
        const rond = reste.filter(dedans).sort((p, q) => p.d - q.d);
        reste = reste.filter((p) => !dedans(p));
        for (const p of rond) {
          if (p.grille && !pointInPolygon(p.c, piece.contour)) continue;
          vues.push(p.c);
          yield p.c;
        }
      }
    }
  }
  // Avec un cheveu d'air autour de lui ; sinon pile dans le trou qui lui va.
  let devantLaPorte: Ici | null = null;
  for (const air of [JEU, 0]) {
    const large = { ...a, width: a.width + air, depth: a.depth + air };
    for (const c of air ? deProcheEnProche() : vues) {
      const graves = jugerSurPlace(piece, poseDe(large, c), true).filter((d) => d.grave && !(d.sorte === 'chevauche' && TOMBE_DERRIERE.test(a.cle)));
      if (graves.length === 0) return c;
      if (!devantLaPorte && graves.every((d) => d.sorte === 'porte')) devantLaPorte = c;
    }
  }
  return devantLaPorte;
}

/** Un article du catalogue, vu par le moteur. */
export const articleDe = (i: { key: string; category: string; w: number; d: number; h: number; base?: number }): Article => ({
  cle: i.key,
  category: i.category,
  width: i.w,
  depth: i.d,
  height: i.h,
  base: i.base,
});

export interface APoser extends Article {
  /** La personne, ou l'idée, a choisi : le reste se place autour. */
  impose?: { x: number; z: number; yaw: number };
}

/**
 * TOUTE UNE LISTE, DANS SON ORDRE : les grands d'abord, ce qui va avec eux
 * ensuite (le lit puis les chevets, la table puis les chaises). Une place
 * imposée est gardée si elle tient ; sinon elle est rendue avec ses défauts.
 */
export function placerTout(
  piece: PieceAMeubler,
  liste: APoser[],
): { poses: (MeublePose & { rang: number })[]; refuses: { rang: number; defauts: Defaut[] }[] } {
  const poses: (MeublePose & { rang: number })[] = [];
  const refuses: { rang: number; defauts: Defaut[] }[] = [];
  const avec = () => ({ ...piece, meubles: [...piece.meubles, ...poses] });
  // Les places imposées se prennent d'abord : rien ne s'y met à leur place.
  const ordre = liste.map((a, rang) => ({ a, rang })).sort((p, q) => Number(!!q.a.impose) - Number(!!p.a.impose));
  for (const { a, rang } of ordre) {
    if (a.impose) {
      const m = poseDe(a, a.impose);
      const defauts = juger(avec(), m);
      if (tient(defauts)) poses.push({ ...m, rang });
      else refuses.push({ rang, defauts });
      continue;
    }
    const p = placer(avec(), a);
    if (p) poses.push({ ...poseDe(a, p), rang });
    else refuses.push({ rang, defauts: [] });
  }
  return { poses: poses.sort((p, q) => p.rang - q.rang), refuses };
}
