/**
 * COMPRENDRE LA PIÈCE — premier temps de l'éclairagiste (voir `propositionsLumiere`).
 *
 * Il ne pose rien : il tire de la pièce des FAITS. Ce qu'on y fait et où (manger,
 * cuisiner, lire, se regarder, s'habiller…), les axes que l'œil suit (la pièce,
 * le lit, la table), où l'on a les yeux couchés ou assis, ce qui est interdit,
 * jusqu'où l'on peut descendre. Une pièce sans meuble ou sans nom a quand même
 * ses axes, ses parties et sa taille : ils suffisent à raisonner.
 *
 * Tout est dans le repère de la PIÈCE : x suit son grand mur.
 */
import { pointInPolygon } from './appearance';
import { roomZones, type CeilingKind, type SpotAxis, type Zone } from './ceiling';
import type { Pt } from './floorplan';
import type { Luminaire, ModeleDeLuminaire, StyleDeLuminaire } from './luminaires';
import type { RoomUse } from './nfc15100';
import { HAUT_DU_PASSAGE, passagesEntre, surUnPassage } from './passages';
import type { RoleDeLuminaire } from './choixDuLuminaire';
import * as R from './reperesLumiere';
import { volumeAt, type WetZone } from './volumes';

/** Un meuble de la pièce : son emprise, et sa hauteur comptée du sol. */
export interface MeubleDePiece {
  id?: string;
  category: string;
  modele?: string;
  cx: number;
  cz: number;
  width: number;
  depth: number;
  yaw: number;
  bas: number;
  haut: number;
}

export interface PieceAEclairer {
  /** Le contour au nu, dans le repère du plan. */
  contour: Pt[];
  /** L'angle du logement (rad) : la pièce le suit, sauf si elle est de travers. */
  trame: number;
  hauteur: number;
  usage: RoomUse;
  nom?: string;
  /** Un séjour ouvert sur sa cuisine. */
  cuisineOuverte?: boolean;
  ouvertures: { a: Pt; b: Pt; type: 'door' | 'window' | 'opening' | 'wall' }[];
  /** Le débattement des portes. */
  battants?: { pivot: Pt; ferme: Pt; ouvert: Pt; r: number }[];
  meubles?: MeubleDePiece[];
  /** Ce qui reste au plafond : VMC, détecteurs, ventilateur. */
  plafond?: { kind: CeilingKind; at: Pt }[];
  /** Ce qui est déjà au mur. */
  auMur?: { at: Pt; hauteur: number }[];
  zonesHumides?: WetZone[];
  /** Garde-corps, murets, jambettes : rien ne s'y accroche à hauteur d'œil. */
  mursBas?: { a: Pt; b: Pt }[];
  /** Sous une pente : la hauteur en un point. */
  plafondEn?: (p: Pt) => number;
  /** Les lampes déjà posées, plafond et murs : on peut les compléter au lieu de les remplacer. */
  deja?: (PointPropose & { id: string })[];
  /** Le style des luminaires déjà choisis dans le logement. */
  styleDuLogement?: StyleDeLuminaire;
}

/** Ce qui s'allume ensemble. */
export type Couche = 'general' | 'tache' | 'ambiance';

export interface PointPropose {
  /** `mural` : une applique ; sinon un point du plafond. */
  kind: 'dcl' | 'spot' | 'led' | 'mural';
  at: Pt;
  luminaire: Luminaire;
  couche: Couche;
  /** Les points d'un même rang forment UNE ligne : elle se déplace d'un bloc. */
  rang?: number;
  axe?: SpotAxis;
  trace?: Pt[];
  ferme?: boolean;
  retrait?: number;
  /** Au mur : la hauteur de l'axe, et le sens de la pièce. */
  mur?: { hauteur: number; nx: number; nz: number };
}
// ------------------------------------------------------------ petits outils

export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
export const borne = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
export const larg = (z: Zone) => z.x1 - z.x0;
export const prof = (z: Zone) => z.z1 - z.z0;
export const aireDe = (z: Zone) => larg(z) * prof(z);
export const milieu = (z: Zone): Pt => ({ x: (z.x0 + z.x1) / 2, z: (z.z0 + z.z1) / 2 });
/** Dans un pavé, à une marge près. */
export const pointInZone = (p: Pt, z: Zone, marge = 0): boolean => p.x > z.x0 + marge && p.x < z.x1 - marge && p.z > z.z0 + marge && p.z < z.z1 - marge;
/** Demi-intervalle aux bouts : l'écart au mur est la moitié de l'écart entre points. */
export const repartis = (a: number, b: number, n: number): number[] =>
  Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 0.5)) / n);
const MOTS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze'];
export const enMots = (n: number) => MOTS[n] ?? String(n);
export const Maj = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Une cote au plan : « 1,30 m », « 65 cm ». */
export const cote = (m: number) => (m < 1 ? `${Math.round(m * 100)} cm` : `${m.toFixed(2).replace('.', ',')} m`);

/** Distance d'un point au bord d'un contour. */
export function auBord(p: Pt, contour: Pt[]): number {
  let d = Infinity;
  for (let i = 0; i < contour.length; i++) {
    const a = contour[i];
    const b = contour[(i + 1) % contour.length];
    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const l2 = ex * ex + ez * ez || 1e-9;
    const t = borne(((p.x - a.x) * ex + (p.z - a.z) * ez) / l2, 0, 1);
    d = Math.min(d, Math.hypot(p.x - a.x - ex * t, p.z - a.z - ez * t));
  }
  return d;
}

/**
 * L'AXE DE LA PIÈCE. Celui du logement quand la moitié de ses murs le suit ;
 * sinon celui de son plus long mur : c'est lui qu'on regarde en levant la tête.
 */
export function axeDeLaPiece(contour: Pt[], trame: number): number {
  let total = 0;
  let suit = 0;
  let long = 0;
  let angle = trame;
  contour.forEach((a, i) => {
    const b = contour[(i + 1) % contour.length];
    const l = dist(a, b);
    if (l < 0.05) return;
    const t = Math.atan2(b.z - a.z, b.x - a.x);
    const q = Math.PI / 2;
    const ecart = ((((t - trame) % q) + q * 1.5) % q) - q / 2;
    total += l;
    if (Math.abs(ecart) < (3 * Math.PI) / 180) suit += l;
    if (l > long) {
      long = l;
      angle = trame + ecart;
    }
  });
  return suit >= total / 2 ? trame : angle;
}

/** Les rectangles d'un contour d'équerre, le plus grand d'abord. */
function rectangles(contour: Pt[], murs: { u: Pt; L: number }[]): Zone[] {
  if (murs.some((m) => m.L > 0.3 && Math.min(Math.abs(m.u.x), Math.abs(m.u.z)) > 0.12)) return [];
  const reperes = (cle: 'x' | 'z') =>
    contour.map((p) => p[cle]).sort((a, b) => a - b).filter((v, i, t) => i === 0 || v - t[i - 1] > 0.08);
  const xs = reperes('x');
  const zs = reperes('z');
  const pris = new Set<string>();
  const out: Zone[] = [];
  for (let k = 0; k < 4; k++) {
    let mieux: { z: Zone; cases: string[] } | null = null;
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
      for (let I = i + 1; I < xs.length; I++) for (let J = j + 1; J < zs.length; J++) {
        const z = { x0: xs[i], x1: xs[I], z0: zs[j], z1: zs[J] };
        if (mieux && aireDe(z) <= aireDe(mieux.z)) continue;
        const cases: string[] = [];
        let plein = true;
        for (let a = i; a < I && plein; a++) for (let b = j; b < J && plein; b++) {
          plein = !pris.has(`${a},${b}`) && pointInPolygon({ x: (xs[a] + xs[a + 1]) / 2, z: (zs[b] + zs[b + 1]) / 2 }, contour);
          cases.push(`${a},${b}`);
        }
        if (plein) mieux = { z, cases };
      }
    }
    if (!mieux || aireDe(mieux.z) < 0.5) break;
    mieux.cases.forEach((c) => pris.add(c));
    out.push(mieux.z);
  }
  return out;
}

// ---------------------------------------------------------- la pièce, lue

export interface MeubleLu extends MeubleDePiece {
  coins: Pt[];
  boite: Zone;
  /** Le mur auquel il est adossé. */
  dos: MurLu | null;
}

export interface MurLu {
  a: Pt;
  b: Pt;
  L: number;
  u: Pt;
  /** Vers la pièce. */
  n: Pt;
  /** Trop bas pour une applique. */
  bas?: boolean;
}

/** Un point en cours de pose, dans le repère de la pièce. */
export interface P extends Omit<PointPropose, 'luminaire'> {
  luminaire: Luminaire;
  modele: ModeleDeLuminaire;
  /** Comment il a été choisi : on peut en prendre un autre pour le même travail. */
  role: RoleDeLuminaire;
  voulu: Voulu;
}
export interface Voulu {
  taille?: number;
  descente?: number;
  angle?: number;
}

export type Genre = 'spot' | 'plafonnier' | 'suspension';

export interface Lecture {
  piece: PieceAEclairer;
  contour: Pt[];
  H: number;
  aire: number;
  lux: number;
  zones: Zone[];
  Z: Zone;
  murs: MurLu[];
  meubles: MeubleLu[];
  hauts: MeubleLu[];
  obstacles: { at: Pt; kind: keyof typeof R.LIBRE }[];
  battants: { pivot: Pt; ferme: Pt; ouvert: Pt; r: number }[];
  /** D'une porte à l'autre, tout droit. */
  passages: [Pt, Pt][];
  humides: WetZone[];
  enPente: boolean;
  biais: boolean;
  hauteurEn: (p: Pt) => number;
  style: StyleDeLuminaire | undefined;
  /** Du repère du plan à celui de la pièce, et retour. */
  loc: (p: Pt) => Pt;
  monde: (p: Pt) => Pt;
  angle: number;
  enfant: boolean;
  besoins: Besoin[];
  axes: Axe[];
  /** Plus une place libre aux distances habituelles : on prend les distances du strict nécessaire. */
  serre?: boolean;
}

/** Ce qu'on fait dans une pièce. */
export type Activite = 'manger' | 'ilot' | 'cuisiner' | 'salon' | 'lire' | 'dormir' | 'travailler' | 'miroir' | 'douche' | 'habiller' | 'livres' | 'linge' | 'bricoler' | 'marches';

/** Une activité, à sa place, avec la lumière qu'elle demande. */
export interface Besoin {
  quoi: Activite;
  c: Pt;
  /** Les endroits où il faut y voir. */
  cibles: Pt[];
  lux: number;
  /** Son importance dans cette pièce. */
  poids: number;
  plateau?: Plateau;
  rangee?: Rangee;
  meuble?: MeubleLu;
}

/** Une ligne que l'œil suit : le milieu de la pièce, du lit, de la table. `v` : sa place sur `cle`. */
export interface Axe {
  cle: 'x' | 'z';
  v: number;
  force: number;
  /** Où elle se voit, sur l'autre axe. */
  de: number;
  a: number;
  quoi: 'piece' | 'lit' | 'table' | 'salon' | 'feu';
}

export interface Plateau {
  m: MeubleLu;
  c: Pt;
  /** Le long du plateau. */
  u: Pt;
  L: number;
  W: number;
  rond: boolean;
}

/** Des meubles alignés contre un mur. */
export interface Rangee {
  mur: MurLu;
  de: number;
  a: number;
  /** Du mur à leur face. */
  face: number;
}

const DECOR = /^(cadre|miroir|rideau|horloge|plante|lampe|tapis|vase|television|radiateur|bathtub|shower|caisson|parasol|portemanteau|portant)$/;

export function lire(piece: PieceAEclairer, style?: StyleDeLuminaire): Lecture | null {
  if (piece.contour.length < 3 || !(piece.hauteur > 1.9)) return null;
  const angle = axeDeLaPiece(piece.contour, piece.trame);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const loc = (p: Pt): Pt => ({ x: p.x * cos + p.z * sin, z: -p.x * sin + p.z * cos });
  const monde = (p: Pt): Pt => ({ x: p.x * cos - p.z * sin, z: p.x * sin + p.z * cos });
  let contour = piece.contour.map(loc);
  const signee = contour.reduce((s, p, i) => {
    const q = contour[(i + 1) % contour.length];
    return s + p.x * q.z - q.x * p.z;
  }, 0) / 2;
  // Toujours dans le même sens : la normale (−uz, ux) regarde alors la pièce.
  if (signee < 0) contour = [...contour].reverse();
  const aire = Math.abs(signee);
  if (aire < 0.6) return null;
  const murs: MurLu[] = contour.flatMap((a, i) => {
    const b = contour[(i + 1) % contour.length];
    const L = dist(a, b);
    if (L < 0.05) return [];
    const u = { x: (b.x - a.x) / L, z: (b.z - a.z) / L };
    const mi = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    const bas = piece.mursBas?.some((w) => {
      const [p, q] = [loc(w.a), loc(w.b)];
      return auBord(mi, [p, q]) < 0.35 && Math.abs((q.x - p.x) * u.z - (q.z - p.z) * u.x) < 0.1 * dist(p, q);
    });
    return [{ a, b, L, u, n: { x: -u.z, z: u.x }, ...(bas ? { bas } : {}) }];
  });
  // Un triangle, un éventail : ses murs ne font pas équerre, les alignements n'y disent rien.
  const perimetre = murs.reduce((t, m) => t + m.L, 0);
  const biais = murs.filter((m) => Math.min(Math.abs(m.u.x), Math.abs(m.u.z)) > 0.17).reduce((t, m) => t + m.L, 0) > perimetre * 0.22;
  const H = piece.hauteur;
  const hauteurEn = piece.plafondEn ? (p: Pt) => piece.plafondEn!(monde(p)) : () => H;
  const meubles: MeubleLu[] = (piece.meubles ?? []).map((m) => {
    const c = loc({ x: m.cx, z: m.cz });
    const yaw = m.yaw - angle;
    const w = { x: Math.cos(yaw), z: Math.sin(yaw) };
    const d = { x: -w.z, z: w.x };
    const coins = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => ({
      x: c.x + (w.x * s * m.width + d.x * t * m.depth) / 2,
      z: c.z + (w.z * s * m.width + d.z * t * m.depth) / 2,
    }));
    const boite = {
      x0: Math.min(...coins.map((p) => p.x)),
      x1: Math.max(...coins.map((p) => p.x)),
      z0: Math.min(...coins.map((p) => p.z)),
      z1: Math.max(...coins.map((p) => p.z)),
    };
    let dos: MurLu | null = null;
    let pres = 0.2;
    for (const mur of murs) {
      const loin = coins.map((p) => (p.x - mur.a.x) * mur.n.x + (p.z - mur.a.z) * mur.n.z);
      const t = (c.x - mur.a.x) * mur.u.x + (c.z - mur.a.z) * mur.u.z;
      const e = Math.min(...loin);
      // Le mur derrière son dos, pas celui de son flanc : à distance égale, le plus long côté.
      if (t < 0 || t > mur.L || e < -0.25) continue;
      const large = Math.abs(w.x * mur.u.x + w.z * mur.u.z) * m.width + Math.abs(d.x * mur.u.x + d.z * mur.u.z) * m.depth;
      // À égalité encore, celui que son dos regarde.
      const cout = Math.max(0, e) - (large >= Math.max(m.width, m.depth) - 0.02 ? 0.05 : 0) - (d.x * mur.n.x + d.z * mur.n.z > 0.9 ? 0.1 : 0);
      if (cout < pres) {
        pres = cout;
        dos = mur;
      }
    }
    return { ...m, cx: c.x, cz: c.z, yaw, coins, boite, dos };
  });
  /*
    CE QUI MONTE PLUS HAUT QU'UN HOMME cache le plafond : un spot au-dessus
    d'une armoire n'éclaire que la poussière. Le caisson aussi se contourne.
  */
  const hauts = meubles.filter((m) => m.category === 'caisson' || (m.haut >= 1.55 && !DECOR.test(m.category) && !/^douche/.test(m.modele ?? '')));

  const versMonde = piece.plafondEn;
  const plat = (p: Pt) => hauteurEn(p) >= H - 0.08;
  let zones = roomZones(contour, 0, 3, versMonde ? plat : undefined);
  /*
    AU CENTIMÈTRE : la grille des pavés tombe à quelques centimètres des murs.
    On les ramène sur eux, sinon « même écart des deux côtés » serait faux.
  */
  const droits = { x: [] as number[], z: [] as number[] };
  for (const m of murs) {
    if (Math.abs(m.u.x) < 0.03) droits.x.push((m.a.x + m.b.x) / 2);
    if (Math.abs(m.u.z) < 0.03) droits.z.push((m.a.z + m.b.z) / 2);
  }
  const cale = (v: number, rep: number[]) => rep.reduce((b, r) => (Math.abs(r - v) < Math.min(0.2, Math.abs(b - v)) || (b === v && Math.abs(r - v) < 0.2) ? r : b), v);
  zones = zones.map((z) => ({ x0: cale(z.x0, droits.x), x1: cale(z.x1, droits.x), z0: cale(z.z0, droits.z), z1: cale(z.z1, droits.z) }));
  // Ce que l'érosion a vidé (un WC de 80 cm, un couloir en L) : ses rectangles, au mur près.
  if (zones.length === 0 && !versMonde) zones = rectangles(contour, murs);
  /*
    LE PLACARD QUI MONTE AU PLAFOND EST UN MUR : la symétrie se juge sur le
    plafond qu'on VOIT. S'il tient plus de la moitié du côté, le pavé s'arrête
    à sa façade.
  */
  const grands = hauts.filter((m) => m.haut >= H - 0.35 || m.category === 'caisson');
  zones = zones.map((z) => {
    const r = { ...z };
    const cotes: ['x0' | 'x1' | 'z0' | 'z1', (m: MeubleLu) => boolean, (m: MeubleLu) => number, (m: MeubleLu) => [number, number], [number, number]][] = [
      ['x0', (m) => m.boite.x0 < z.x0 + 0.2, (m) => m.boite.x1, (m) => [m.boite.z0, m.boite.z1], [z.z0, z.z1]],
      ['x1', (m) => m.boite.x1 > z.x1 - 0.2, (m) => m.boite.x0, (m) => [m.boite.z0, m.boite.z1], [z.z0, z.z1]],
      ['z0', (m) => m.boite.z0 < z.z0 + 0.2, (m) => m.boite.z1, (m) => [m.boite.x0, m.boite.x1], [z.x0, z.x1]],
      ['z1', (m) => m.boite.z1 > z.z1 - 0.2, (m) => m.boite.z0, (m) => [m.boite.x0, m.boite.x1], [z.x0, z.x1]],
    ];
    for (const [cle, touche, face, etendue, cotePiece] of cotes) {
      const la = grands.filter((m) => touche(m) && Math.min(m.boite.x1 - m.boite.x0, m.boite.z1 - m.boite.z0) < 1);
      const tenu = la.reduce((s, m) => {
        const [a, b] = etendue(m);
        return s + Math.max(0, Math.min(b, cotePiece[1]) - Math.max(a, cotePiece[0]));
      }, 0);
      if (la.length === 0 || tenu < (cotePiece[1] - cotePiece[0]) * 0.55) continue;
      const v = la.map(face).reduce((a, b) => (cle.endsWith('0') ? Math.max(a, b) : Math.min(a, b)));
      if (cle.endsWith('0') ? v > r[cle] : v < r[cle]) r[cle] = v;
    }
    return r;
  }).filter((z) => Math.min(larg(z), prof(z)) >= (versMonde ? 0.3 : 0.6));
  /*
    LE FAÎTAGE : sous deux pentes, il ne reste qu'une bande plate, trop étroite
    pour la grille des pavés. Elle porte au moins un point, en son milieu.
  */
  if (zones.length === 0 && versMonde) {
    const plats: Pt[] = [];
    const xs = contour.map((p) => p.x);
    const zs = contour.map((p) => p.z);
    for (let x = Math.min(...xs) + 0.05; x < Math.max(...xs); x += 0.1) {
      for (let z = Math.min(...zs) + 0.05; z < Math.max(...zs); z += 0.1) {
        if (pointInPolygon({ x, z }, contour) && plat({ x, z })) plats.push({ x, z });
      }
    }
    const b = { x0: Math.min(...plats.map((p) => p.x)) - 0.05, x1: Math.max(...plats.map((p) => p.x)) + 0.05, z0: Math.min(...plats.map((p) => p.z)) - 0.05, z1: Math.max(...plats.map((p) => p.z)) + 0.05 };
    if (plats.length > 20 && plats.length * 0.01 > aireDe(b) * 0.85) zones = [b];
  }
  // Une pente partout : on lit la pièce autour de son point le plus haut, et l'on se tournera vers les murs.
  if (zones.length === 0 && versMonde) {
    const [xs, zs] = [contour.map((p) => p.x), contour.map((p) => p.z)];
    let haut = { x: contour[0].x, z: contour[0].z };
    let h0 = 0;
    for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) {
      const p = { x: Math.min(...xs) + ((Math.max(...xs) - Math.min(...xs)) * i) / 12, z: Math.min(...zs) + ((Math.max(...zs) - Math.min(...zs)) * j) / 12 };
      if (pointInPolygon(p, contour) && hauteurEn(p) > h0) [haut, h0] = [p, hauteurEn(p)];
    }
    zones = [{ x0: haut.x - 0.3, x1: haut.x + 0.3, z0: haut.z - 0.3, z1: haut.z + 0.3 }];
  }
  zones.sort((a, b) => aireDe(b) - aireDe(a));
  /*
    UN MUR UN PEU DE TRAVERS ne fait pas deux pièces : l'œil lit un rectangle,
    dont ce côté passe au milieu du mur penché.
  */
  const penches = murs.filter((m) => m.L > 0.8 && Math.min(Math.abs(m.u.x), Math.abs(m.u.z)) > 0.03);
  if (!biais && !versMonde && zones.length && penches.length) {
    const [xs, zs] = [contour.map((p) => p.x), contour.map((p) => p.z)];
    const b: Zone = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
    if (aire > aireDe(b) * 0.85) {
      const plein = { ...zones[0] };
      for (const m of penches) {
        const c = { x: (m.a.x + m.b.x) / 2, z: (m.a.z + m.b.z) / 2 };
        if (Math.abs(m.u.x) > 0.9) { if (m.n.z > 0) plein.z0 = Math.min(plein.z0, c.z); else plein.z1 = Math.max(plein.z1, c.z); }
        else if (Math.abs(m.u.z) > 0.9) { if (m.n.x > 0) plein.x0 = Math.min(plein.x0, c.x); else plein.x1 = Math.max(plein.x1, c.x); }
      }
      if (aireDe(plein) > aire * 0.8) zones = [plein];
    }
  }
  // Une pièce qu'on ne sait pas découper a au moins un milieu : le point le plus loin de ses murs.
  if (zones.length === 0 && !versMonde) {
    const c = poleDe({ contour, depart: contour.reduce((q, r) => ({ x: q.x + r.x / contour.length, z: q.z + r.z / contour.length }), { x: 0, z: 0 }) });
    const r = Math.max(0.2, auBord(c, contour));
    zones = [{ x0: c.x - r, x1: c.x + r, z0: c.z - r, z1: c.z + r }];
  }
  const enfant = /enfant|bebe|bébé|ados?\b/i.test(piece.nom ?? '');
  const dressing = /dressing|placard|penderie/i.test(piece.nom ?? '');
  const l: Lecture = {
    piece,
    contour,
    H,
    aire,
    lux: enfant ? R.LUX_ENFANT : dressing ? R.LUX_DRESSING : R.LUX[piece.usage],
    zones,
    Z: zones[0],
    murs,
    meubles,
    hauts,
    obstacles: (piece.plafond ?? []).flatMap((o) => (o.kind in R.LIBRE ? [{ at: loc(o.at), kind: o.kind as keyof typeof R.LIBRE }] : [])),
    battants: (piece.battants ?? []).map((b) => ({ pivot: loc(b.pivot), ferme: loc(b.ferme), ouvert: loc(b.ouvert), r: b.r })),
    passages: passagesEntre(piece.ouvertures).map(([a, b]): [Pt, Pt] => [loc(a), loc(b)]),
    humides: (piece.zonesHumides ?? []).map((z) => ({ ...z, pts: z.pts.map(loc) })),
    enPente: !!versMonde,
    biais,
    hauteurEn,
    style,
    loc,
    monde,
    angle,
    enfant,
    besoins: [],
    axes: [],
  };
  l.besoins = lesBesoins(l, dressing);
  l.axes = lesAxes(l);
  return l;
}

/** Le point est-il balayé par une porte ? (le quart de disque, plus 5 cm) */
export function dansUnBattant(l: Lecture, p: Pt, marge: number): boolean {
  return l.battants.some((b) => {
    const v = { x: p.x - b.pivot.x, z: p.z - b.pivot.z };
    if (Math.hypot(v.x, v.z) > b.r + marge) return false;
    const e = { x: (b.ferme.x - b.pivot.x) / b.r, z: (b.ferme.z - b.pivot.z) / b.r };
    const o = { x: (b.ouvert.x - b.pivot.x) / b.r, z: (b.ouvert.z - b.pivot.z) / b.r };
    return v.x * e.x + v.z * e.z > -marge && v.x * o.x + v.z * o.z > -marge;
  });
}

/**
 * Un point du plafond peut-il tenir là ? Murs, appareils, meubles hauts,
 * portes, volumes de la douche ; et pour une suspension, les meubles dessous.
 */
export function tient(l: Lecture, p: Pt, genre: Genre, diametre = 0.1, surMeuble = false): boolean {
  if (!pointInPolygon(p, l.contour)) return false;
  if (l.enPente && l.hauteurEn(p) < l.H - 0.08) return false;
  const rayon = genre === 'spot' ? 0 : diametre / 2;
  // Dans un local étroit, le milieu suffit ; ailleurs, le mur se garde libre.
  const serre = Math.min(larg(l.Z), prof(l.Z)) / 2 - 0.03;
  if (auBord(p, l.contour) < Math.max(genre === 'spot' ? 0.2 : rayon + 0.04, l.serre ? 0 : Math.min(serre, genre === 'spot' ? 0.4 : rayon + 0.25))) return false;
  for (const o of l.obstacles) {
    const libre = R.LIBRE[o.kind] * (l.serre && o.kind !== 'ventilateur' ? 0.8 : 1) + (l.serre && o.kind !== 'ventilateur' && R.LIBRE[o.kind] < 0.35 ? 0.06 : 0) + (genre === 'suspension' && o.kind === 'ventilateur' ? 0.5 : 0);
    if (dist(o.at, p) < libre + rayon) return false;
  }
  for (const m of l.hauts) {
    if (pointInPolygon(p, m.coins) || auBord(p, m.coins) < rayon + (genre === 'spot' ? 0.12 : 0.05)) return false;
  }
  if (genre === 'suspension') {
    if (dansUnBattant(l, p, rayon + 0.05)) return false;
    if (!surMeuble && !dUnMeuble(l, p, rayon)) return false;
    // D'une porte à l'autre, on marche. Au-dessus d'un meuble, ou dans une pièce haute, personne ne passe si près.
    if (l.H < HAUT_DU_PASSAGE + 0.75 && surUnPassage(l.passages, p, rayon) && !l.meubles.some((m) => m.haut > 0.3 && m.bas < 1.2 && pointInPolygon(p, m.coins))) return false;
  }
  // Volumes 0 et 1 : jamais. Le 2 se pose avec un luminaire fait pour (`humide`).
  const v = l.humides.length ? volumeAt(p, l.H, l.humides) : null;
  return v === null || v === 2;
}

/**
 * SUR UN MEUBLE, OU FRANCHEMENT À CÔTÉ — une suspension à moitié au-dessus
 * d'une table se voit toute la vie. Sur la table où l'on mange : à son milieu.
 * Sur un lit, un canapé, une table basse : sur l'un de ses axes. Sinon : dégagée.
 */
export function dUnMeuble(l: Lecture, p: Pt, rayon: number): boolean {
  return l.meubles.every((m) => {
    if (m.haut < 0.3 || m.bas > 1.3 || !/^(table|bed|sofa|storage|sink|stove|piano|jeu)$/.test(m.category)) return true;
    if (m.category !== 'table' && m.category !== 'bed' && m.category !== 'sofa' && m.dos) return true;
    const [c, s] = [Math.cos(m.yaw), Math.sin(m.yaw)];
    const v = { x: p.x - m.cx, z: p.z - m.cz };
    const [a, b] = [Math.abs(v.x * c + v.z * s), Math.abs(-v.x * s + v.z * c)];
    const repas = m.category === 'table' ? m.haut >= 0.6 && m.haut <= 1.15 : m.category === 'storage' || m.category === 'jeu';
    const libre = repas ? 0.35 : 0.2;
    if (a > m.width / 2 + rayon + libre || b > m.depth / 2 + rayon + libre) return true;
    return repas ? a < 0.05 && b < 0.05 : a < 0.05 || b < 0.05;
  });
}

/** Couché, assis dessous : l'endroit où l'on a un spot dans les yeux. Le lit : côté tête. Le canapé : tout entier. */
export function dansLesYeux(l: Lecture, p: Pt): 'lit' | 'canape' | null {
  for (const m of l.meubles) {
    if (m.category !== 'bed' && m.category !== 'sofa') continue;
    let coins = m.coins;
    if (m.category === 'bed' && m.dos) {
      // Le long du LIT, pas du mur : dans une pièce en biais, il n'est pas d'équerre avec lui.
      const t = m.yaw + (m.depth >= m.width ? Math.PI / 2 : 0);
      const long = { x: Math.cos(t), z: Math.sin(t) };
      const s = long.x * m.dos.n.x + long.z * m.dos.n.z;
      const v = Math.abs(s) < 0.4 ? m.dos.n : { x: long.x * Math.sign(s), z: long.z * Math.sign(s) };
      const c = { x: m.cx, z: m.cz };
      const f = m.coins.filter((q) => (q.x - c.x) * v.x + (q.z - c.z) * v.z < 0);
      if (f.length === 2) coins = [f[0], f[1], ...[f[1], f[0]].map((q) => ({ x: q.x + v.x * 1.1, z: q.z + v.z * 1.1 }))];
    }
    if (pointInPolygon(p, coins) || (m.category === 'bed' && auBord(p, coins) < 0.12)) return m.category === 'bed' ? 'lit' : 'canape';
  }
  return null;
}

/** Le point le plus loin des murs : le « milieu » d'une pièce sans équerre. */
export function poleDe({ contour, depart }: { contour: Pt[]; depart: Pt }): Pt {
  let mieux = depart;
  let loin = pointInPolygon(depart, contour) ? auBord(depart, contour) : 0;
  if (loin === 0) {
    // Le milieu tombe dehors (un U, un croissant) : on part du meilleur point d'une grille.
    const xs = contour.map((p) => p.x);
    const zs = contour.map((p) => p.z);
    for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) {
      const p = { x: Math.min(...xs) + ((Math.max(...xs) - Math.min(...xs)) * i) / 12, z: Math.min(...zs) + ((Math.max(...zs) - Math.min(...zs)) * j) / 12 };
      const d = pointInPolygon(p, contour) ? auBord(p, contour) : 0;
      if (d > loin) [mieux, loin] = [p, d];
    }
  }
  for (let pas = 0.4; pas > 0.03; pas /= 2) {
    for (let encore = true; encore; ) {
      encore = false;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const p = { x: mieux.x + dx * pas, z: mieux.z + dz * pas };
        const d = pointInPolygon(p, contour) ? auBord(p, contour) : 0;
        if (d > loin + 0.001) {
          [mieux, loin] = [p, d];
          encore = true;
        }
      }
    }
  }
  return mieux;
}

// --------------------------------------------------- ce qu'on fait, et où

export function plateau(m: MeubleLu): Plateau {
  const w = { x: Math.cos(m.yaw), z: Math.sin(m.yaw) };
  const u = m.width >= m.depth ? w : { x: -w.z, z: w.x };
  return { m, c: { x: m.cx, z: m.cz }, u, L: Math.max(m.width, m.depth), W: Math.min(m.width, m.depth), rond: /rond/i.test(m.modele ?? '') || Math.abs(m.width - m.depth) < 0.12 };
}

export const surLeMur = (r: { mur: MurLu }, t: number, d: number): Pt => ({
  x: r.mur.a.x + r.mur.u.x * t + r.mur.n.x * d,
  z: r.mur.a.z + r.mur.u.z * t + r.mur.n.z * d,
});
/** Le long du mur, et vers la pièce. */
export const contreLeMur = (mur: MurLu, p: Pt): { t: number; d: number } => ({
  t: (p.x - mur.a.x) * mur.u.x + (p.z - mur.a.z) * mur.u.z,
  d: (p.x - mur.a.x) * mur.n.x + (p.z - mur.a.z) * mur.n.z,
});

export function rangees(meubles: MeubleLu[], jeu: number): Rangee[] {
  const out: Rangee[] = [];
  const parMur = new Map<MurLu, Rangee[]>();
  for (const m of meubles) {
    if (!m.dos) continue;
    const q = m.coins.map((p) => contreLeMur(m.dos!, p));
    const r = { mur: m.dos, de: Math.max(0, Math.min(...q.map((x) => x.t))), a: Math.min(m.dos.L, Math.max(...q.map((x) => x.t))), face: Math.max(...q.map((x) => x.d)) };
    parMur.set(m.dos, [...(parMur.get(m.dos) ?? []), r]);
  }
  for (const rs of parMur.values()) {
    rs.sort((x, y) => x.de - y.de);
    let cour: Rangee | null = null;
    for (const r of rs) {
      if (cour && r.de <= cour.a + jeu) {
        cour.a = Math.max(cour.a, r.a);
        cour.face = Math.max(cour.face, r.face);
      } else {
        cour = { ...r };
        out.push(cour);
      }
    }
  }
  return out;
}

/** Le lit où l'on dort à deux côtés ou à un : sa tête est contre un mur. */
export const lesLits = (l: Lecture): MeubleLu[] => l.meubles.filter((m) => m.category === 'bed' && !!m.dos).sort((a, b) => b.width * b.depth - a.width * a.depth);

/** Les besoins, du plus important au moins important. */
function lesBesoins(l: Lecture, dressing: boolean): Besoin[] {
  const u = l.piece.usage;
  const cuisine = u === 'cuisine' || !!l.piece.cuisineOuverte;
  const out: Besoin[] = [];
  const cm = (m: MeubleLu): Pt => ({ x: m.cx, z: m.cz });
  const long = (p: Plateau): Pt[] => (p.L < 1.3 ? [p.c] : [-0.3, 0, 0.3].map((k) => ({ x: p.c.x + p.u.x * p.L * k, z: p.c.z + p.u.z * p.L * k })));
  const deLa = (r: Rangee, d: number): Pt[] => repartis(r.de, r.a, Math.max(1, Math.round((r.a - r.de) / 0.8))).map((t) => surLeMur(r, t, d));
  const bandeau = (quoi: Activite, r: Rangee, lux: number, poids: number, d = Math.min(0.45, r.face * 0.7)) => {
    const cibles = deLa(r, d).filter((p) => pointInPolygon(p, l.contour));
    if (cibles.length) out.push({ quoi, c: surLeMur(r, (r.de + r.a) / 2, r.face), cibles, lux, poids, rangee: r });
  };

  const bureau = (m: MeubleLu) => m.category === 'table' && /bureau/i.test(m.modele ?? '');
  const repas = l.meubles.filter(
    (m) => m.category === 'table' && !/basse|bout|console|bureau|coiffeuse/i.test(m.modele ?? '') && m.haut >= 0.65 && m.haut <= 1.15 && Math.min(m.width, m.depth) >= 0.6 && Math.max(m.width, m.depth) >= 0.8,
  ).sort((a, b) => b.width * b.depth - a.width * a.depth).slice(0, 2);
  if (u !== 'chambre' && u !== 'sdb' && u !== 'wc' && u !== 'exterieur') for (const [i, m] of repas.entries()) {
    const p = plateau(m);
    out.push({ quoi: 'manger', c: p.c, cibles: long(p), lux: R.LUX_TABLE, poids: i ? 0.7 : 1, plateau: p, meuble: m });
  }
  const ilot = cuisine
    ? l.meubles.filter((m) => /^ilot/i.test(m.modele ?? '') || (m.category === 'storage' && !m.dos && m.bas < 0.2 && m.haut >= 0.8 && m.haut <= 1.05 && Math.min(m.width, m.depth) >= 0.55 && Math.max(m.width, m.depth) >= 1.1))
        .sort((a, b) => b.width * b.depth - a.width * a.depth)[0]
    : undefined;
  if (ilot) {
    const p = plateau(ilot);
    out.push({ quoi: 'ilot', c: p.c, cibles: long(p), lux: R.LUX_PLAN, poids: 1, plateau: p, meuble: ilot });
  }
  if (cuisine) {
    const bas = l.meubles.filter((m) => m !== ilot && !!m.dos && m.bas < 0.25 && m.haut >= 0.8 && m.haut <= 1.05 &&
      (/^(sink|stove|oven|dishwasher|cooktop|counter)$/.test(m.category) || (m.category === 'storage' && Math.min(m.width, m.depth) >= 0.45) || (m.category === 'washer' && u === 'cuisine')));
    rangees(bas, 0.7).filter((r) => r.a - r.de >= 1.1).sort((x, y) => y.a - y.de - (x.a - x.de)).forEach((r, i) => bandeau('cuisiner', r, R.LUX_PLAN, i ? 0.6 : 1, 0.35));
  }
  const canape = l.meubles.filter((m) => m.category === 'sofa').sort((a, b) => b.width * b.depth - a.width * a.depth)[0];
  if (canape) {
    const c = cm(canape);
    const basse = l.meubles.filter((m) => /basse/i.test(m.modele ?? '') || (m.category === 'table' && m.haut < 0.55)).sort((a, b) => dist(cm(a), c) - dist(cm(b), c))[0];
    const n = canape.dos?.n;
    const devant = basse && dist(cm(basse), c) < 2.5 ? cm(basse) : n ? { x: c.x + n.x * 1.2, z: c.z + n.z * 1.2 } : c;
    out.push({ quoi: 'salon', c: devant, cibles: [c], lux: 100, poids: 0.4, meuble: canape });
  }
  // Deux lits : chacun a sa lampe. Au-delà, c'est un dortoir.
  for (const lit of lesLits(l).filter((m, i) => (i === 0 || u === 'chambre') && !/superpose|mezzanine|gigogne|bebe/i.test(m.modele ?? '')).slice(0, 2)) {
    const q = lit.coins.map((p) => contreLeMur(lit.dos!, p));
    const [t0, t1] = [Math.min(...q.map((x) => x.t)), Math.max(...q.map((x) => x.t))];
    // Sa tête est bien contre CE mur.
    if (Math.max(...q.map((x) => x.d)) - Math.min(...q.map((x) => x.d)) >= 1.4 && Math.min(...q.map((x) => x.d)) < 0.35) {
      out.push({ quoi: 'dormir', c: cm(lit), cibles: [t0 + 0.4, t1 - 0.4].map((t) => surLeMur({ mur: lit.dos! }, t, 0.45)), lux: 100, poids: 0.8, meuble: lit });
    }
  }
  for (const m of l.meubles.filter(bureau).slice(0, 2)) {
    const p = plateau(m);
    out.push({ quoi: 'travailler', c: p.c, cibles: [p.c], lux: 300, poids: u === 'bureau' ? 1 : 0.5, plateau: p, meuble: m, ...(m.dos ? { rangee: rangees([m], 0)[0] } : {}) });
  }
  const pres = (m: MeubleLu) => l.meubles.some((t) => t.category === 'table' && !/basse|bout/i.test(t.modele ?? '') && dist(cm(t), cm(m)) < Math.max(t.width, t.depth) / 2 + 0.8);
  const fauteuil = l.meubles.find((m) => /^(fauteuil|fauteuilRelax|meridienne)$/.test(m.modele ?? '') && !pres(m));
  if (fauteuil) out.push({ quoi: 'lire', c: cm(fauteuil), cibles: [cm(fauteuil)], lux: 200, poids: 0.35, meuble: fauteuil });
  if (u === 'sdb') {
    const v = l.meubles.filter((m) => m.category === 'sink' && !!m.dos).sort((a, b) => b.width - a.width)[0];
    if (v) out.push({ quoi: 'miroir', c: cm(v), cibles: [surLeMur({ mur: v.dos! }, contreLeMur(v.dos!, cm(v)).t, 0.6)], lux: 300, poids: 1, meuble: v });
    const d = l.meubles.find((m) => /^douche/i.test(m.modele ?? '') || /shower/i.test(m.category) || (m.category === 'bathtub' && Math.max(m.width, m.depth) <= 1.3));
    if (d) out.push({ quoi: 'douche', c: cm(d), cibles: [cm(d)], lux: 100, poids: 0.3, meuble: d });
  }
  if (!['cuisine', 'sdb', 'wc', 'exterieur'].includes(u)) {
    const hauts = l.meubles.filter((m) => m.category === 'storage' && m.haut >= 1.7 && m.bas < 0.3 && !!m.dos && !/colonne|meubleWc|etagereSdb/i.test(m.modele ?? ''));
    const livre = (m: MeubleLu) => /biblio|vitrine|casiers/i.test(m.modele ?? '');
    for (const [quoi, ms] of [['habiller', hauts.filter((m) => !livre(m))], ['livres', hauts.filter(livre)]] as const) {
      rangees([...ms], 0.15).filter((r) => r.a - r.de >= 0.7).sort((x, y) => y.a - y.de - (x.a - x.de)).slice(0, dressing ? 3 : 1)
        .forEach((r) => bandeau(quoi, r, quoi === 'livres' ? 150 : 200, dressing || u === 'autre' ? 1 : quoi === 'livres' ? 0.3 : 0.4, r.face + 0.15));
    }
  }
  if (u !== 'cuisine') {
    const linge = l.meubles.filter((m) => !!m.dos && (/^(washer|dryer)$/.test(m.category) || m.modele === 'bacLaver'));
    if (u !== 'sdb') rangees(linge, 0.4).slice(0, 1).forEach((r) => bandeau('linge', r, 200, 0.6, r.face * 0.6));
    const etabli = l.meubles.filter((m) => m.category === 'etabli' && !!m.dos);
    rangees(etabli, 0.4).slice(0, 1).forEach((r) => bandeau('bricoler', r, R.LUX_PLAN, 1, r.face * 0.6));
  }
  const marches = l.meubles.find((m) => /stairs/i.test(m.category));
  if (marches) out.push({ quoi: 'marches', c: cm(marches), cibles: [cm(marches)], lux: 150, poids: 0.8, meuble: marches });
  return out.sort((a, b) => b.poids - a.poids);
}

/** LES AXES QUE L'ŒIL SUIT : le milieu de chaque partie de la pièce, le lit, la table, le canapé, la cheminée. */
function lesAxes(l: Lecture): Axe[] {
  const out: Axe[] = [];
  const xs = l.contour.map((p) => p.x);
  const zs = l.contour.map((p) => p.z);
  const tout = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  l.zones.forEach((z, i) => {
    if (i && aireDe(z) < 2) return;
    const m = milieu(z);
    out.push({ cle: 'x', v: m.x, force: i ? 0.5 : 0.8, de: z.z0, a: z.z1, quoi: 'piece' }, { cle: 'z', v: m.z, force: i ? 0.5 : 0.8, de: z.x0, a: z.x1, quoi: 'piece' });
  });
  const face = (m: MeubleLu, force: number, quoi: Axe['quoi']) => {
    const n = m.dos?.n;
    if (!n || Math.min(Math.abs(n.x), Math.abs(n.z)) > 0.05) return;
    out.push(Math.abs(n.z) > 0.9 ? { cle: 'x', v: m.cx, force, de: tout.z0, a: tout.z1, quoi } : { cle: 'z', v: m.cz, force, de: tout.x0, a: tout.x1, quoi });
  };
  // Il commande : on le regarde en entrant, et couché. Deux lits jumeaux se lisent ensemble, par leur milieu.
  const [lit, autre] = l.besoins.filter((b) => b.quoi === 'dormir').map((b) => b.meuble!);
  if (lit) face(autre && autre.dos === lit.dos ? { ...lit, cx: (lit.cx + autre.cx) / 2, cz: (lit.cz + autre.cz) / 2 } : lit, 1.7, 'lit');
  for (const b of l.besoins) {
    if (b.plateau && (b.quoi === 'manger' || b.quoi === 'ilot') && Math.min(Math.abs(b.plateau.u.x), Math.abs(b.plateau.u.z)) < 0.05) {
      out.push({ cle: 'x', v: b.c.x, force: 0.5, de: b.c.z - 2.2, a: b.c.z + 2.2, quoi: 'table' }, { cle: 'z', v: b.c.z, force: 0.5, de: b.c.x - 2.2, a: b.c.x + 2.2, quoi: 'table' });
    }
    if (b.quoi === 'salon' && b.meuble!.dos) {
      // Le salon se lit par sa table basse ; sans elle, par le milieu du canapé.
      const n = b.meuble!.dos.n;
      if (Math.min(Math.abs(n.x), Math.abs(n.z)) < 0.05) out.push(Math.abs(n.z) > 0.9 ? { cle: 'x', v: b.c.x, force: 0.4, de: tout.z0, a: tout.z1, quoi: 'salon' } : { cle: 'z', v: b.c.z, force: 0.4, de: tout.x0, a: tout.x1, quoi: 'salon' });
    }
  }
  const feu = l.meubles.find((m) => m.category === 'fireplace');
  if (feu) face(feu, 0.4, 'feu');
  return out;
}
