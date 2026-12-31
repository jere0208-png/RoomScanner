/**
 * LES PROPOSITIONS D'ÉCLAIRAGE — l'éclairagiste qui entre dans la pièce.
 *
 * Demande du patron (31/12/2026) : « ajoute une fonction intelligente de
 * propositions pour proposer des emplacements de lumières, spots etc. dans
 * différents styles et adaptés à chaque situation […] on peut choisir parmi
 * beaucoup de choix (2 spots espacés de 20 cm, un seul spot sur chaque angle,
 * un central, etc.) […] symétrie si c'est nécessaire ».
 *
 * COMMENT IL RÉFLÉCHIT, dans cet ordre :
 *   1. LIRE LA PIÈCE : ses pavés d'équerre avec SES murs (une pièce de travers
 *      garde des lignes parallèles au mur le plus long), ce qui occupe le
 *      plafond, les placards qui y montent, la table, le lit, la vasque.
 *   2. COMPOSER : des COUCHES (la générale, la tâche, l'ambiance), réunies
 *      selon l'usage de la pièce. Chaque couche connaît ses écarts de métier
 *      (`reperesLumiere`) et rend `null` quand elle n'est pas sûre d'elle.
 *   3. ÉCARTER : un point dans un meuble haut, trop près d'un détecteur, dans
 *      un volume de la douche ; puis calculer la lumière reçue au sol, et
 *      jeter ce qui laisse un trou. UN DOUTE : la proposition n'existe pas.
 *   4. CLASSER : la première est celle qu'on poserait chez soi.
 *
 * Fonction pure, sans hasard : la même pièce rend les mêmes propositions. Tout
 * se calcule dans le repère de la PIÈCE (x = son grand mur) ; les points
 * rendus sont dans celui du plan.
 */
import { pointInPolygon } from './appearance';
import { roomZones, type CeilingKind, type SpotAxis, type Zone } from './ceiling';
import type { Pt } from './floorplan';
import { bornes, empriseDe, fluxDe, type Luminaire, type ModeleDeLuminaire, type StyleDeLuminaire } from './luminaires';
import { modelesDuRole, type RoleDeLuminaire } from './choixDuLuminaire';
import type { RoomUse } from './nfc15100';
import * as R from './reperesLumiere';
import { rubanPeripherique } from './ruban';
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

export type FamilleDEclairage =
  | 'centre'
  | 'angles'
  | 'paires'
  | 'ligne'
  | 'lignes'
  | 'trame'
  | 'pourtour'
  | 'centreAngles'
  | 'table'
  | 'ilot'
  | 'plan'
  | 'lavage'
  | 'rangement'
  | 'chevets'
  | 'miroir'
  | 'couloir'
  | 'corniche'
  | 'rail'
  | 'appliques';

export interface PropositionDEclairage {
  id: string;
  famille: FamilleDEclairage;
  /** Trois à cinq mots. */
  nom: string;
  /** Une courte phrase : pourquoi ici. */
  raison: string;
  /** 0 à 100 ; la plus haute est la conseillée. */
  note: number;
  styles: StyleDeLuminaire[];
  points: PointPropose[];
  /** L'éclairement moyen au plan utile (lux), et la part de l'endroit le plus sombre. */
  lux: number;
  creux: number;
}

// ------------------------------------------------------------ petits outils

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
const borne = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const larg = (z: Zone) => z.x1 - z.x0;
const prof = (z: Zone) => z.z1 - z.z0;
const aireDe = (z: Zone) => larg(z) * prof(z);
const milieu = (z: Zone): Pt => ({ x: (z.x0 + z.x1) / 2, z: (z.z0 + z.z1) / 2 });
/** Demi-intervalle aux bouts : l'écart au mur est la moitié de l'écart entre points. */
const repartis = (a: number, b: number, n: number): number[] =>
  Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 0.5)) / n);
const MOTS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze'];
const enMots = (n: number) => MOTS[n] ?? String(n);
const Maj = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Une cote au plan : « 1,30 m », « 65 cm ». */
const cote = (m: number) => (m < 1 ? `${Math.round(m * 100)} cm` : `${m.toFixed(2).replace('.', ',')} m`);

/** Distance d'un point au bord d'un contour. */
function auBord(p: Pt, contour: Pt[]): number {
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

interface MeubleLu extends MeubleDePiece {
  coins: Pt[];
  boite: Zone;
  /** Le mur auquel il est adossé. */
  dos: MurLu | null;
}

interface MurLu {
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
interface P extends Omit<PointPropose, 'luminaire'> {
  luminaire: Luminaire;
  modele: ModeleDeLuminaire;
}

type Genre = 'spot' | 'plafonnier' | 'suspension';

interface Lecture {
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
  humides: WetZone[];
  enPente: boolean;
  biais: boolean;
  hauteurEn: (p: Pt) => number;
  style: StyleDeLuminaire | undefined;
}

const DECOR = /^(cadre|miroir|rideau|horloge|plante|lampe|tapis|vase|television|radiateur|bathtub|shower|caisson)$/;

function lire(piece: PieceAEclairer, style?: StyleDeLuminaire): (Lecture & { monde: (p: Pt) => Pt; angle: number }) | null {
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
      const cout = Math.max(0, e) - (large >= Math.max(m.width, m.depth) - 0.02 ? 0.05 : 0);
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
  const hauts = meubles.filter((m) => m.category === 'caisson' || (m.haut >= 1.9 && !DECOR.test(m.category) && !/^douche/.test(m.modele ?? '')));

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
  zones.sort((a, b) => aireDe(b) - aireDe(a));
  /*
    UNE PIÈCE QU'ON NE SAIT PAS DÉCOUPER ne reçoit pas de grille : on préfère
    se taire que semer des points. (Le couvert se juge ensuite à la lumière.)
  */
  if (zones.length === 0 && !versMonde) return null;
  const enfant = /enfant|bebe|bébé|ados?\b/i.test(piece.nom ?? '');
  const dressing = /dressing|placard/i.test(piece.nom ?? '');
  return {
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
    humides: (piece.zonesHumides ?? []).map((z) => ({ ...z, pts: z.pts.map(loc) })),
    enPente: !!versMonde,
    biais,
    hauteurEn,
    style,
    monde,
    angle,
  };
}

/** Le point est-il balayé par une porte ? (le quart de disque, plus 5 cm) */
function dansUnBattant(l: Lecture, p: Pt, marge: number): boolean {
  return l.battants.some((b) => {
    const v = { x: p.x - b.pivot.x, z: p.z - b.pivot.z };
    if (Math.hypot(v.x, v.z) > b.r + marge) return false;
    const e = { x: (b.ferme.x - b.pivot.x) / b.r, z: (b.ferme.z - b.pivot.z) / b.r };
    const o = { x: (b.ouvert.x - b.pivot.x) / b.r, z: (b.ouvert.z - b.pivot.z) / b.r };
    return v.x * e.x + v.z * e.z > -marge && v.x * o.x + v.z * o.z > -marge;
  });
}

/** Un point du plafond peut-il tenir là ? */
function tient(l: Lecture, p: Pt, genre: Genre, diametre = 0.1): boolean {
  if (!pointInPolygon(p, l.contour)) return false;
  if (l.enPente && l.hauteurEn(p) < l.H - 0.08) return false;
  const rayon = genre === 'spot' ? 0 : diametre / 2;
  // Dans un local étroit, le milieu suffit ; ailleurs, le mur se garde libre.
  const serre = Math.min(larg(l.Z), prof(l.Z)) / 2 - 0.03;
  if (auBord(p, l.contour) < Math.min(serre, genre === 'spot' ? 0.4 : rayon + 0.25)) return false;
  for (const o of l.obstacles) {
    const libre = R.LIBRE[o.kind] + (genre === 'suspension' && o.kind === 'ventilateur' ? 0.5 : 0);
    if (dist(o.at, p) < libre + rayon) return false;
  }
  for (const m of l.hauts) {
    if (pointInPolygon(p, m.coins) || auBord(p, m.coins) < rayon + 0.05) return false;
  }
  if (genre !== 'spot' && dansUnBattant(l, p, rayon + 0.05) && genre === 'suspension') return false;
  // Volumes 0 et 1 : jamais. Le 2 se pose avec un luminaire fait pour (`humide`).
  const v = l.humides.length ? volumeAt(p, l.H, l.humides) : null;
  return v === null || v === 2;
}

/** Assis ou couché dessous, on a le spot dans les yeux. */
function genants(l: Lecture, pts: Pt[]): number {
  let n = 0;
  for (const m of l.meubles) {
    if (m.category !== 'bed' && m.category !== 'sofa') continue;
    // Le lit : sa moitié côté tête. Le canapé : tout entier.
    let coins = m.coins;
    if (m.category === 'bed' && m.dos) {
      const v = m.dos.n;
      const c = { x: m.cx, z: m.cz };
      const f = m.coins.filter((p) => (p.x - c.x) * v.x + (p.z - c.z) * v.z < 0);
      if (f.length === 2) {
        coins = [f[0], f[1], ...[f[1], f[0]].map((p) => ({ x: p.x + v.x * 1.1, z: p.z + v.z * 1 }))];
      }
    }
    n += pts.filter((p) => pointInPolygon(p, coins) || (m.category === 'bed' && auBord(p, coins) < 0.12)).length;
  }
  return n;
}

// ------------------------------------------------------------- les couches

/** Une couche posée, et le mot qui la raconte. */
interface Pose {
  points: P[];
  /** Pour la phrase : l'écart entre points, la hauteur… */
  cote?: string;
  nb: number;
}

const humide = (l: Lecture) => l.piece.usage === 'sdb' || l.piece.usage === 'exterieur' || l.humides.length > 0;

/**
 * LE LUMINAIRE D'UN RÔLE, à la taille et à la hauteur voulues. Un abat-jour trop
 * haut pour la place qu'on lui laisse rétrécit ; s'il n'y tient toujours pas, le
 * modèle suivant ; aucun : `null`.
 */
function luminaire(l: Lecture, role: RoleDeLuminaire, styles: StyleDeLuminaire[], voulu: { taille?: number; descente?: number; angle?: number } = {}): { lum: Luminaire; m: ModeleDeLuminaire; d: number } | null {
  const blanc = l.piece.usage === 'cuisine' || l.piece.usage === 'sdb' || l.piece.usage === 'autre' ? 3000 : 2700;
  for (const { modele: m, finition } of modelesDuRole(role, l.style ?? styles[0], humide(l))) {
    let taille = Math.round(borne(voulu.taille ?? m.taille.defaut, m.taille.min, m.taille.max) * 100) / 100;
    const lum: Luminaire = { modele: m.id, blanc, ...(finition ? { finition } : {}) };
    if (voulu.descente !== undefined) {
      if (m.descente) {
        // Le corps tient-il dans la descente voulue ? Sinon, plus petit.
        while (bornes(m, l.H, taille).descente!.min > voulu.descente + 0.005 && taille > m.taille.min + 0.001) taille = Math.max(m.taille.min, Math.round((taille - 0.05) * 100) / 100);
        const b = bornes(m, l.H, taille).descente!;
        if (voulu.descente < b.min - 0.005 || voulu.descente > b.max + 0.005) continue;
        lum.descente = Math.round(voulu.descente * 100) / 100;
      }
    }
    if (voulu.taille !== undefined) lum.taille = taille;
    if (voulu.angle !== undefined) lum.angle = voulu.angle;
    return { lum, m, d: empriseDe({ modele: m.id, taille }).long };
  }
  return null;
}

let rang = 0;

/** Des spots, par lignes : chaque ligne est un rang. */
function spots(l: Lecture, lignes: Pt[][], couche: Couche, styles: StyleDeLuminaire[], role: 'spot' | 'spotMur' = 'spot'): P[] | null {
  const c = luminaire(l, role, styles);
  if (!c) return null;
  return lignes.flatMap((ligne) => {
    rang += 1;
    const surX = ligne.length > 1 && Math.abs(ligne[ligne.length - 1].x - ligne[0].x) >= Math.abs(ligne[ligne.length - 1].z - ligne[0].z);
    const longX = larg(l.Z) >= prof(l.Z);
    return ligne.map((at): P => ({
      kind: 'spot',
      at,
      luminaire: { ...c.lum },
      modele: c.m,
      couche,
      ...(ligne.length > 1 ? { rang, axe: surX === longX ? 'longueur' : 'largeur' } : {}),
    }));
  });
}

/** Le grand axe d'un pavé d'abord : les lignes le suivent. */
const lignesDe = (z: Zone, xs: number[], zs: number[]): Pt[][] =>
  larg(z) >= prof(z) ? zs.map((zz) => xs.map((x) => ({ x, z: zz }))) : xs.map((x) => zs.map((zz) => ({ x, z: zz })));

/**
 * SERRER OU DESSERRER AUTOUR DU CENTRE jusqu'à ce que tout tienne : la
 * symétrie est gardée, un détecteur ou une armoire se contourne d'eux-mêmes.
 * Entre deux solutions, celle qui ne met pas un spot dans les yeux.
 */
function ajuster(l: Lecture, z: Zone, lignes: Pt[][], ecartMini: number): Pt[][] | null {
  const c = milieu(z);
  let meilleur: { pts: Pt[][]; cout: number } | null = null;
  for (const kx of [1, 0.93, 1.07, 0.86, 1.14, 0.79]) {
    for (const kz of [1, 0.93, 1.07, 0.86, 1.14, 0.79]) {
      const pts = lignes.map((li) => li.map((p) => ({ x: c.x + (p.x - c.x) * kx, z: c.z + (p.z - c.z) * kz })));
      const tous = pts.flat();
      const cout = Math.abs(kx - 1) + Math.abs(kz - 1) + genants(l, tous) * 0.6;
      if (meilleur && cout >= meilleur.cout) continue;
      if (!tous.every((p) => tient(l, p, 'spot'))) continue;
      if (kx < 1 || kz < 1) {
        const serre = tous.some((p, i) => tous.some((q, j) => j > i && dist(p, q) < ecartMini));
        if (serre) continue;
      }
      meilleur = { pts, cout };
    }
  }
  return meilleur ? meilleur.pts : null;
}

/** Combien de points sur une longueur : l'écart du métier, et son petit jeu. */
const combien = (L: number, max: number) => Math.max(1, Math.ceil(L / (max * R.JEU_ECART) - 0.01));

/** Les autres pavés d'une pièce en L : la même main, alignée sur la première quand c'est possible. */
function lesAutres(l: Lecture, z0: Zone, pts0: Pt[], faire: (z: Zone) => Pt[][] | null): Pt[][] | null {
  const out: Pt[][] = [];
  if (z0 !== l.Z) return out;
  for (const z of l.zones.slice(1)) {
    if (aireDe(z) < 1.5 || Math.min(larg(z), prof(z)) < 0.9) continue;
    const pts = faire(z);
    if (!pts) return null;
    // L'œil suit la ligne : à moins de 35 cm près, on se met en face.
    for (const cle of ['x', 'z'] as const) {
      const [a, b] = cle === 'x' ? [z.x0, z.x1] : [z.z0, z.z1];
      const valeurs = [...new Set(pts.flat().map((p) => Math.round(p[cle] * 1000) / 1000))];
      if (valeurs.length !== 1) continue;
      const v = valeurs[0];
      const cible = pts0.map((p) => p[cle]).sort((p, q) => Math.abs(p - v) - Math.abs(q - v))[0];
      if (Math.abs(cible - v) > 0.35 || cible - a < R.MUR_MIN || b - cible < R.MUR_MIN) continue;
      for (const p of pts.flat()) p[cle] = cible;
    }
    if (!pts.flat().every((p) => tient(l, p, 'spot'))) return null;
    if (pts.flat().some((p) => pts0.some((q) => dist(p, q) < 0.7))) return null;
    out.push(...pts);
  }
  return out;
}

const styleSpot: StyleDeLuminaire[] = ['epure'];

/**
 * COMBIEN DE LIGNES, COMBIEN PAR LIGNE. D'abord l'écart ; puis la lumière : tant
 * qu'il en manque, on ajoute un rang là où les spots sont le plus espacés.
 */
function grille(l: Lecture, z: Zone): { nx: number; nz: number } {
  // Où l'on se détend, des lampes finissent le travail ; où l'on fait, le plafond le fait seul.
  const assez = l.piece.usage === 'sejour' || l.piece.usage === 'chambre' ? 0.62 : 0.8;
  const max = R.ecartMax(l.H);
  let nx = combien(larg(z), max);
  let nz = combien(prof(z), max);
  const besoin = (l.lux * (l.zones.length > 1 ? aireDe(z) : l.aire) * assez) / FLUX_SPOT;
  while (nx * nz < besoin && nx * nz < 24) {
    const px = larg(z) / (nx + 1);
    const pz = prof(z) / (nz + 1);
    if (Math.max(px, pz) < R.ECART_MIN) break;
    if (px >= pz) nx += 1;
    else nz += 1;
  }
  return { nx, nz };
}
/** Le flux du spot courant (lm), celui du catalogue. */
const FLUX_SPOT = 450;

/** LA TRAME : autant de lignes et de spots par ligne que l'écart et la lumière en demandent. */
function trame(l: Lecture, z = l.Z, forme?: { nx?: number; nz?: number }, complet = true): (Pose & { nx: number; nz: number; pave: number }) | null {
  const faire = (q: Zone, nx: number, nz: number) =>
    ajuster(l, q, lignesDe(q, repartis(q.x0, q.x1, nx), repartis(q.z0, q.z1, nz)), R.ECART_MIN * 0.95);
  const permis = (q: Zone, nx: number, nz: number) =>
    nx * nz <= 24 && !(nx > 1 && larg(q) / nx < R.ECART_MIN) && !(nz > 1 && prof(q) / nz < R.ECART_MIN);
  // Un détecteur au beau milieu : un spot de plus, et la ligne l'enjambe.
  const essais = (q: Zone, nx: number, nz: number): { pts: Pt[][]; nx: number; nz: number } | null => {
    const suite = larg(q) >= prof(q) ? [[0, 0], [1, 0], [0, 1]] : [[0, 0], [0, 1], [1, 0]];
    for (const [dx, dz] of forme && q === z ? [[0, 0]] : suite) {
      if (!permis(q, nx + dx, nz + dz)) continue;
      const pts = faire(q, nx + dx, nz + dz);
      if (pts) return { pts, nx: nx + dx, nz: nz + dz };
    }
    return null;
  };
  const g = grille(l, z);
  const pose = essais(z, forme?.nx ?? g.nx, forme?.nz ?? g.nz);
  if (!pose) return null;
  const { pts, nx, nz } = pose;
  const reste = complet ? lesAutres(l, z, pts.flat(), (q) => { const k = grille(l, q); return essais(q, k.nx, k.nz)?.pts ?? null; }) : [];
  if (!reste) return null;
  const points = spots(l, [...pts, ...reste], 'general', styleSpot);
  if (!points) return null;
  const long = larg(z) >= prof(z);
  const li = pts[0];
  const pas = li.length > 1 ? dist(li[0], li[1]) : pts.length > 1 ? dist(pts[0][0], pts[1][0]) : 0;
  return { points, nb: points.length, nx: long ? nx : nz, nz: long ? nz : nx, pave: nx * nz, ...(pas ? { cote: cote(pas) } : {}) };
}

/**
 * LA TRAME, MOINS CE QUI A DÉJÀ SA LUMIÈRE. Au-dessus de la table, de l'îlot, du
 * plan de travail, ses spots laissent la place ; les autres ne bougent pas, et
 * les lignes de la pièce restent des lignes.
 */
function trameSauf(l: Lecture, pris: Pose[], boites: Zone[]): Pose | null {
  const t = trame(l);
  if (!t) return null;
  const points = t.points.filter(
    (p) =>
      !boites.some((b) => p.at.x > b.x0 - 0.2 && p.at.x < b.x1 + 0.2 && p.at.z > b.z0 - 0.2 && p.at.z < b.z1 + 0.2) &&
      !pris.some((q) => q.points.some((k) => tropPres(k, p) || (!k.mur && !k.trace && dist(k.at, p.at) < 0.75))),
  );
  // Un spot resté tout seul dans son coin a l'air oublié.
  return points.length >= (t.nb > 3 ? 2 : 1) ? { points, nb: points.length } : null;
}

/**
 * LE PLAFOND SANS LA TÊTE DU LIT : couché, on n'a pas de spot dans les yeux. La
 * trame se pose alors sur le reste de la chambre, et reste d'aplomb.
 */
function sansOreiller(l: Lecture): Zone | null {
  const lit = l.meubles.filter((m) => m.category === 'bed' && !!m.dos).sort((a, b) => b.width * b.depth - a.width * a.depth)[0];
  if (!lit?.dos) return null;
  const { a, n } = lit.dos;
  const z = { ...l.Z };
  const m = 1.05;
  if (n.x > 0.95) z.x0 = Math.max(z.x0, a.x + m);
  else if (n.x < -0.95) z.x1 = Math.min(z.x1, a.x - m);
  else if (n.z > 0.95) z.z0 = Math.max(z.z0, a.z + m);
  else if (n.z < -0.95) z.z1 = Math.min(z.z1, a.z - m);
  else return null;
  return larg(z) >= 1.5 && prof(z) >= 1.5 ? z : null;
}
/** Une couche de spots sur le pavé ; dans une chambre, sinon, au pied du lit. */
function horsDesYeux<T extends Pose>(l: Lecture, faire: (l: Lecture) => T | null): (T & { pied?: boolean }) | null {
  const p = faire(l);
  if (l.piece.usage !== 'chambre' || (p && genants(l, p.points.map((q) => q.at)) === 0)) return p;
  const z = sansOreiller(l);
  const q = z ? faire({ ...l, Z: z, zones: [z, ...l.zones.slice(1)] }) : null;
  return q && genants(l, q.points.map((k) => k.at)) === 0 ? { ...q, pied: true } : p;
}

/** UN SPOT PAR ANGLE, sur la diagonale : le même écart des deux murs. */
function angles(l: Lecture, z = l.Z): Pose | null {
  const petit = Math.min(larg(z), prof(z));
  if (petit < 2.2 || Math.max(larg(z), prof(z)) > 5.4) return null;
  // Toute la pièce, ou rien : quatre angles d'un pavé perdu dans un L ne se lisent pas.
  if (aireDe(z) < l.aire * 0.72) return null;
  for (const m of [borne(petit * 0.22, R.ANGLE.min, R.ANGLE.max), 0.8, 0.7, 0.9, 0.6, 1]) {
    const pts = lignesDe(z, [z.x0 + m, z.x1 - m], [z.z0 + m, z.z1 - m]);
    if (!pts.flat().every((p) => tient(l, p, 'spot')) || genants(l, pts.flat()) > 0) continue;
    const points = spots(l, pts, 'general', styleSpot);
    return points && { points, nb: 4, cote: cote(m) };
  }
  return null;
}

/** LES PAIRES SERRÉES : deux spots à 20 cm, en ligne, au lieu d'un. */
function paires(l: Lecture, z = l.Z): (Pose & { paires: number }) | null {
  const long = larg(z) >= prof(z);
  const L = long ? larg(z) : prof(z);
  const W = long ? prof(z) : larg(z);
  const n = combien(L, R.ecartMax(l.H) + 0.1);
  const rangees = W < 2.5 ? 1 : W <= 4.4 ? 2 : 0;
  if (!rangees || L / n < 1.1) return null;
  const travers = repartis(long ? z.z0 : z.x0, long ? z.z1 : z.x1, rangees);
  const lignes = travers.map((t) => repartis(long ? z.x0 : z.z0, long ? z.x1 : z.z1, n).map((v) => (long ? { x: v, z: t } : { x: t, z: v })));
  const cal = ajuster(l, z, lignes, 1);
  if (!cal) return null;
  const doubles = (ligne: Pt[], surX: boolean) =>
    ligne.flatMap((p) => [-1, 1].map((s) => (surX ? { x: p.x + (s * R.PAIRE) / 2, z: p.z } : { x: p.x, z: p.z + (s * R.PAIRE) / 2 })));
  const autres = lesAutres(l, z, cal.flat(), (q) => {
    const qx = larg(q) >= prof(q);
    const k = combien(qx ? larg(q) : prof(q), R.ecartMax(l.H) + 0.1);
    const m = milieu(q);
    return ajuster(l, q, [repartis(qx ? q.x0 : q.z0, qx ? q.x1 : q.z1, k).map((v) => (qx ? { x: v, z: m.z } : { x: m.x, z: v }))], 1);
  });
  if (!autres) return null;
  const toutes = [...cal.map((li) => doubles(li, long)), ...autres.map((li) => doubles(li, li.length > 1 ? Math.abs(li[0].x - li[1].x) > 0.1 : long))];
  if (!toutes.flat().every((p) => tient(l, p, 'spot'))) return null;
  const points = spots(l, toutes, 'general', styleSpot);
  return points && { points, nb: points.length, paires: points.length / 2, cote: '20 cm' };
}

/** LE POURTOUR : des spots tout autour, le centre laissé à autre chose. */
function pourtour(l: Lecture, z = l.Z): Pose | null {
  if (Math.min(larg(z), prof(z)) < 3.3 || aireDe(z) < l.aire * 0.72 || aireDe(z) > 45) return null;
  for (const m of [0.7, 0.8, 0.6]) {
    const cotes = (a: number, b: number) => {
      const n = combien(b - a, R.ecartMax(l.H));
      return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
    };
    const xs = cotes(z.x0 + m, z.x1 - m);
    const zs = cotes(z.z0 + m, z.z1 - m);
    if (xs.length < 3 && zs.length < 3) return null;
    const lignes = [
      xs.map((x) => ({ x, z: zs[0] })),
      xs.map((x) => ({ x, z: zs[zs.length - 1] })),
      ...(zs.length > 2 ? [xs[0], xs[xs.length - 1]].map((x) => zs.slice(1, -1).map((v) => ({ x, z: v }))) : []),
    ];
    if (!lignes.flat().every((p) => tient(l, p, 'spot')) || genants(l, lignes.flat()) > 2) continue;
    const points = spots(l, lignes, 'general', styleSpot);
    return points && { points, nb: points.length, cote: cote(m) };
  }
  return null;
}

/** De quoi pendre une suspension là où l'on passe ? */
const peutPendre = (l: Lecture) => l.H - R.PASSAGE >= 0.35;

/** UN POINT AU CENTRE du pavé : une suspension si le plafond le permet, un plafonnier sinon. */
function centre(l: Lecture, styles: StyleDeLuminaire[], z = l.Z, genre?: 'plafonnier', au?: Pt): (Pose & { pend: boolean }) | null {
  const couche: Couche = 'general';
  const c = au ?? (l.biais ? poleDe(l) : milieu(z));
  const pend = !genre && peutPendre(l) && !humide(l) && !['wc', 'circulation', 'autre', 'cuisine'].includes(l.piece.usage);
  const taille = (larg(z) + prof(z)) * R.DIAMETRE_CENTRE;
  /*
    À CHEVAL SUR LA TABLE : une suspension au milieu de la pièce, mais pas au
    milieu de la table qui est dessous, se voit toute la vie. On s'abstient.
  */
  for (const p of [laTable(l), lIlot(l)]) {
    const b = p?.m.boite;
    if (b && c.x > b.x0 - 0.25 && c.x < b.x1 + 0.25 && c.z > b.z0 - 0.25 && c.z < b.z1 + 0.25 && dist(c, p!.c) > 0.1) return null;
  }
  const haut = pend ? luminaire(l, 'centre', styles, { taille, descente: Math.min(0.75, l.H - R.PASSAGE) }) : null;
  const f = haut ?? luminaire(l, 'plafonnier', styles, { taille: taille * 0.85 });
  if (!f) return null;
  if (!tient(l, c, haut ? 'suspension' : 'plafonnier', f.d)) return null;
  return { points: [{ kind: 'dcl', at: c, luminaire: f.lum, modele: f.m, couche }], nb: 1, pend: !!haut };
}

/** Le point le plus loin des murs : le « milieu » d'une pièce sans équerre. */
function poleDe(l: Lecture): Pt {
  let mieux = milieu(l.Z);
  let loin = auBord(mieux, l.contour);
  for (let pas = 0.4; pas > 0.03; pas /= 2) {
    for (let encore = true; encore; ) {
      encore = false;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const p = { x: mieux.x + dx * pas, z: mieux.z + dz * pas };
        const d = pointInPolygon(p, l.contour) ? auBord(p, l.contour) : 0;
        if (d > loin + 0.001) {
          mieux = p;
          loin = d;
          encore = true;
        }
      }
    }
  }
  return mieux;
}

/** LE SALON : au-dessus de sa table basse, sinon devant le canapé. */
function leSalon(l: Lecture): Pt | null {
  const canape = l.meubles.filter((m) => m.category === 'sofa').sort((a, b) => b.width * b.depth - a.width * a.depth)[0];
  if (!canape) return null;
  const c = { x: canape.cx, z: canape.cz };
  const basse = l.meubles.filter((m) => /basse/i.test(m.modele ?? '') || (m.category === 'table' && m.haut < 0.55)).map((m) => ({ x: m.cx, z: m.cz })).sort((a, b) => dist(a, c) - dist(b, c))[0];
  if (basse && dist(basse, c) < 2.5) return basse;
  const n = canape.dos?.n;
  return n ? { x: c.x + n.x * 1.2, z: c.z + n.z * 1.2 } : null;
}

/** Un point central par pavé : le retour d'un L n'est pas laissé dans l'ombre. */
function centres(l: Lecture, styles: StyleDeLuminaire[]): (Pose & { pend: boolean }) | null {
  const p = centre(l, styles);
  if (!p) return null;
  const points = [...p.points];
  for (const z of l.biais ? [] : l.zones.slice(1)) {
    if (aireDe(z) < 2.5 || Math.min(larg(z), prof(z)) < 1) continue;
    const q = centre(l, styles, z, p.pend && aireDe(z) >= 6 ? undefined : 'plafonnier');
    if (!q) return null;
    points.push(...q.points);
  }
  return { points, nb: points.length, pend: p.pend };
}

/** LE RAIL, dans l'axe du pavé. */
function rail(l: Lecture, z = l.Z, couche: Couche = 'general'): (Pose & { long: number }) | null {
  const long = larg(z) >= prof(z);
  const L = long ? larg(z) : prof(z);
  if (L < 2.4 || Math.min(larg(z), prof(z)) > 4.2) return null;
  const f = luminaire(l, 'rail', ['industriel', 'epure'], { taille: Math.min(L * 0.6, 3), angle: long ? 0 : Math.PI / 2 });
  if (!f || f.m.taille.max < 0.9) return null;
  const c = milieu(z);
  const t = f.d;
  // Un rail en biais d'un îlot se voit : il suit son axe, ou n'est pas proposé.
  const i = lIlot(l);
  if (i && Math.abs(long ? i.c.z - c.z : i.c.x - c.x) > 0.1) return null;
  const bouts = [-1, 0, 1].map((s) => (long ? { x: c.x + (s * t) / 2, z: c.z } : { x: c.x, z: c.z + (s * t) / 2 }));
  if (!bouts.every((p) => tient(l, p, 'spot'))) return null;
  return { points: [{ kind: 'dcl', at: c, luminaire: f.lum, modele: f.m, couche }], nb: 1, long: t, cote: cote(t) };
}

/** LA CORNICHE EN RUBAN, tout autour. */
function corniche(l: Lecture): Pose | null {
  if (l.H < R.CORNICHE.plafondMin || l.enPente || l.aire < 8) return null;
  // Un placard qui monte au plafond la couperait : on ne la propose pas.
  if (l.hauts.some((m) => m.haut > l.H - 0.2)) return null;
  const f = luminaire(l, 'corniche', ['chic', 'chaleureux', 'epure']);
  if (!f) return null;
  const trace = rubanPeripherique(l.contour, R.CORNICHE.retrait);
  if (!trace || trace.length > 10) return null;
  return {
    points: [{ kind: 'led', at: trace[0], trace, ferme: true, retrait: R.CORNICHE.retrait, luminaire: f.lum, modele: f.m, couche: 'ambiance' }],
    nb: 1,
  };
}

// ------------------------------------------------------- ce qu'on éclaire

interface Plateau {
  m: MeubleLu;
  c: Pt;
  /** Le long du plateau. */
  u: Pt;
  L: number;
  W: number;
  rond: boolean;
}

function plateau(m: MeubleLu): Plateau {
  const w = { x: Math.cos(m.yaw), z: Math.sin(m.yaw) };
  const u = m.width >= m.depth ? w : { x: -w.z, z: w.x };
  return { m, c: { x: m.cx, z: m.cz }, u, L: Math.max(m.width, m.depth), W: Math.min(m.width, m.depth), rond: /rond/i.test(m.modele ?? '') || Math.abs(m.width - m.depth) < 0.12 };
}

/** La table où l'on mange : ni basse, ni bureau, ni console. */
function laTable(l: Lecture): Plateau | null {
  if (l.piece.usage !== 'sejour' && l.piece.usage !== 'cuisine' && l.piece.usage !== 'autre') return null;
  const t = l.meubles
    .filter((m) => m.category === 'table' && !/basse|bout|console|bureau|coiffeuse/i.test(m.modele ?? ''))
    .filter((m) => m.haut >= 0.65 && m.haut <= 1.15 && Math.min(m.width, m.depth) >= 0.6 && Math.max(m.width, m.depth) >= 0.8)
    .sort((a, b) => b.width * b.depth - a.width * a.depth)[0];
  return t ? plateau(t) : null;
}

/** L'îlot : à hauteur de plan de travail, et l'on tourne autour. */
function lIlot(l: Lecture): Plateau | null {
  const i = l.meubles
    .filter((m) => /^ilot/i.test(m.modele ?? '') || (m.category === 'storage' && !m.dos && m.bas < 0.2 && m.haut >= 0.8 && m.haut <= 1.05 && Math.min(m.width, m.depth) >= 0.55 && Math.max(m.width, m.depth) >= 1.1 && (l.piece.usage === 'cuisine' || !!l.piece.cuisineOuverte)))
    .sort((a, b) => b.width * b.depth - a.width * a.depth)[0];
  return i ? plateau(i) : null;
}

/** AU-DESSUS DU PLATEAU : une, deux, trois suspensions, ou une barre. */
function surLePlateau(l: Lecture, p: Plateau, quoi: 1 | 2 | 3 | 'barre', ilot: boolean, styles: StyleDeLuminaire[]): Pose | null {
  const dessus = ilot ? R.AU_DESSUS_ILOT : R.AU_DESSUS_TABLE;
  const descente = l.H - p.m.haut - dessus;
  if (descente < 0.35) return null;
  const angle = Math.atan2(p.u.z, p.u.x);
  if (quoi === 'barre') {
    if (p.rond || p.L < 1.3) return null;
    const f = luminaire(l, 'barre', styles, { taille: p.L * R.BARRE_TABLE, descente, angle });
    if (!f || f.d > p.L - 0.3) return null;
    if (!tient(l, p.c, 'suspension', 0.2)) return null;
    return { points: [{ kind: 'dcl', at: p.c, luminaire: f.lum, modele: f.m, couche: 'tache' }], nb: 1, cote: cote(dessus) };
  }
  // Une seule au milieu d'une table de 2,20 m laisse ses bouts dans l'ombre.
  if (quoi === 1 && !p.rond && p.L > 2) return null;
  if (quoi > 1 && (p.rond || p.L < (quoi === 2 ? 1.35 : 1.85))) return null;
  const f = luminaire(l, quoi === 1 ? 'table' : 'petite', styles, { taille: p.W * (quoi === 1 ? R.DIAMETRE_TABLE + 0.06 : quoi === 2 ? 0.36 : 0.26), descente });
  if (!f) return null;
  const d = f.d;
  if (d > p.W * 0.75) return null;
  const pas = quoi === 1 ? 0 : borne((p.L - 2 * R.BOUT_DE_TABLE - d * 0.5) / (quoi - 1), R.ENTRE_SUSPENSIONS.min, R.ENTRE_SUSPENSIONS.max);
  if (quoi > 1 && (pas < d + 0.12 || ((quoi - 1) * pas + d) / 2 > p.L / 2 - 0.08)) return null;
  rang += 1;
  const points = Array.from({ length: quoi }, (_, i): P => {
    const t = (i - (quoi - 1) / 2) * pas;
    return { kind: 'dcl', at: { x: p.c.x + p.u.x * t, z: p.c.z + p.u.z * t }, luminaire: { ...f.lum }, modele: f.m, couche: 'tache', ...(quoi > 1 ? { rang } : {}) };
  });
  // La table n'arrête pas une porte, mais le mur, l'armoire et le détecteur comptent.
  if (!points.every((q) => tient(l, q.at, 'plafonnier', d))) return null;
  return { points, nb: quoi, cote: cote(dessus) };
}

/** Ce qui reste du pavé une fois le repas éclairé : le plus grand morceau à côté. */
function aCote(z: Zone, b: Zone, jeu = 0.35): Zone | null {
  const morceaux = [
    { ...z, x1: b.x0 - jeu },
    { ...z, x0: b.x1 + jeu },
    { ...z, z1: b.z0 - jeu },
    { ...z, z0: b.z1 + jeu },
  ].filter((q) => larg(q) >= 1.7 && prof(q) >= 1.7);
  return morceaux.sort((p, q) => aireDe(q) - aireDe(p))[0] ?? null;
}

/** Des meubles alignés contre un mur, en rangées. */
interface Rangee {
  mur: MurLu;
  de: number;
  a: number;
  /** Du mur à leur face. */
  face: number;
}

function rangees(meubles: MeubleLu[], jeu: number): Rangee[] {
  const out: Rangee[] = [];
  const parMur = new Map<MurLu, Rangee[]>();
  for (const m of meubles) {
    if (!m.dos) continue;
    const { a, u, n, L } = m.dos;
    const le = m.coins.map((p) => (p.x - a.x) * u.x + (p.z - a.z) * u.z);
    const loin = m.coins.map((p) => (p.x - a.x) * n.x + (p.z - a.z) * n.z);
    const r = { mur: m.dos, de: Math.max(0, Math.min(...le)), a: Math.min(L, Math.max(...le)), face: Math.max(...loin) };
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

const surLeMur = (r: { mur: MurLu }, t: number, d: number): Pt => ({
  x: r.mur.a.x + r.mur.u.x * t + r.mur.n.x * d,
  z: r.mur.a.z + r.mur.u.z * t + r.mur.n.z * d,
});

/** Les plans de travail : ce qui s'aligne à 90 cm du sol contre un mur. */
function plansDeTravail(l: Lecture): Rangee[] {
  if (l.piece.usage !== 'cuisine' && !l.piece.cuisineOuverte) return [];
  const bas = l.meubles.filter(
    (m) =>
      !!m.dos && m.bas < 0.25 && m.haut >= 0.8 && m.haut <= 1.05 &&
      (/^(sink|stove|oven|dishwasher|cooktop|counter)$/.test(m.category) || (m.category === 'storage' && Math.min(m.width, m.depth) >= 0.45) || (m.category === 'washer' && l.piece.usage === 'cuisine')),
  );
  return rangees(bas, 0.7).filter((r) => r.a - r.de >= 1.1).sort((x, y) => y.a - y.de - (x.a - x.de));
}

/** LES SPOTS DU PLAN DE TRAVAIL : au-dessus du bord avant, on ne se fait pas d'ombre. */
function plan(l: Lecture, rs: Rangee[]): Pose | null {
  const lignes: Pt[][] = [];
  for (const r of rs) {
    let { de, a } = r;
    // Dans l'angle de deux plans, la seconde ligne part après la première.
    for (const autre of rs) {
      if (autre === r || rs.indexOf(autre) > rs.indexOf(r)) continue;
      for (const [bout, sens] of [[de, 1], [a, -1]] as const) {
        const p = surLeMur(r, bout + sens * 0.2, 0.3);
        const d = (p.x - autre.mur.a.x) * autre.mur.n.x + (p.z - autre.mur.a.z) * autre.mur.n.z;
        const t = (p.x - autre.mur.a.x) * autre.mur.u.x + (p.z - autre.mur.a.z) * autre.mur.u.z;
        if (d < 0.7 && t > autre.de - 0.2 && t < autre.a + 0.2) {
          if (sens > 0) de += 0.75;
          else a -= 0.75;
        }
      }
    }
    if (a - de < 0.7) continue;
    const n = Math.max(1, Math.round((a - de) / R.ECART_PLAN + 0.15));
    const recul = Math.max(R.RECUL_PLAN, Math.min(r.face, 0.7));
    const ligne = repartis(de, a, n).map((t) => surLeMur(r, t, recul));
    if (!ligne.every((p) => tient(l, p, 'spot'))) return null;
    lignes.push(ligne);
  }
  if (lignes.length === 0) return null;
  const points = spots(l, lignes, 'tache', styleSpot);
  return points && { points, nb: points.length, cote: cote(R.RECUL_PLAN) };
}

/** Le milieu de la cuisine, une fois retirées les bandes des plans de travail. */
function milieuDeCuisine(l: Lecture, rs: Rangee[]): Zone | null {
  const z = { ...l.Z };
  for (const r of rs) {
    const bande = R.RECUL_PLAN + 0.35;
    if (Math.abs(r.mur.n.x) > 0.9) {
      if (r.mur.n.x > 0) z.x0 = Math.max(z.x0, r.mur.a.x + bande);
      else z.x1 = Math.min(z.x1, r.mur.a.x - bande);
    } else if (Math.abs(r.mur.n.z) > 0.9) {
      if (r.mur.n.z > 0) z.z0 = Math.max(z.z0, r.mur.a.z + bande);
      else z.z1 = Math.min(z.z1, r.mur.a.z - bande);
    }
  }
  return larg(z) >= 1.2 && prof(z) >= 1.2 ? z : null;
}

/** DEVANT LES RANGEMENTS : un spot par paire de portes, à 50 cm de la façade. */
function devant(l: Lecture): (Pose & { livres: boolean }) | null {
  if (['cuisine', 'sdb', 'wc'].includes(l.piece.usage)) return null;
  const meubles = l.meubles.filter((m) => m.category === 'storage' && m.haut >= 1.7 && m.bas < 0.3 && !!m.dos && !/colonne|meubleWc|etagereSdb/i.test(m.modele ?? ''));
  const r = rangees(meubles, 0.15).filter((x) => x.a - x.de >= 0.95).sort((x, y) => y.a - y.de - (x.a - x.de))[0];
  if (!r) return null;
  // Dans l'angle de deux armoires, la seconde cache le bout de la première.
  const cache = (t: number) => l.hauts.some((m) => { const p = surLeMur(r, t, r.face + 0.2); return pointInPolygon(p, m.coins) || auBord(p, m.coins) < 0.1; });
  while (r.a > r.de && cache(r.de)) r.de += 0.05;
  while (r.a > r.de && cache(r.a)) r.a -= 0.05;
  if (r.a - r.de < 0.8) return null;
  const n = Math.max(2, Math.round((r.a - r.de) / 0.9));
  const ligne = repartis(r.de, r.a, n).map((t) => surLeMur(r, t, r.face + R.RECUL_FACE));
  if (!ligne.every((p) => tient(l, p, 'spot')) || genants(l, ligne) > 0) return null;
  const points = spots(l, [ligne], 'ambiance', styleSpot, 'spotMur');
  const livres = meubles.some((m) => /biblio|vitrine|casiers/i.test(m.modele ?? ''));
  return points && { points, nb: n, cote: cote(R.RECUL_FACE), livres };
}

/** UN MUR ÉCLAIRÉ de haut en bas : plein, sans fenêtre, ni télévision, ni armoire. */
function lavage(l: Lecture): (Pose & { quoi: string }) | null {
  const recul = R.reculDuMur(l.H);
  const candidats = l.murs
    .filter((m) => m.L >= 2.3 && m.L <= 6.5)
    .map((mur) => {
      const perce = l.piece.ouvertures.some((o) => {
        const mi = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
        const q = versPiece(l, mi);
        const d = Math.abs((q.x - mur.a.x) * mur.n.x + (q.z - mur.a.z) * mur.n.z);
        const t = (q.x - mur.a.x) * mur.u.x + (q.z - mur.a.z) * mur.u.z;
        return d < 0.3 && t > 0 && t < mur.L;
      });
      const contre = l.meubles.filter((m) => m.dos === mur);
      if (perce || contre.some((m) => m.haut > 1.3 && !/cadre|miroir|etagere/i.test(`${m.category} ${m.modele ?? ''}`)) || contre.some((m) => m.category === 'television' || /tv/i.test(m.modele ?? ''))) return null;
      const cadre = contre.some((m) => m.category === 'cadre');
      const canape = contre.some((m) => m.category === 'sofa');
      return { mur, score: mur.L + (cadre ? 6 : 0) + (canape ? 4 : 0), quoi: cadre ? 'des tableaux' : canape ? 'du canapé' : '' };
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
    .sort((a, b) => b.score - a.score);
  for (const { mur, quoi } of candidats) {
    const n = Math.max(2, Math.ceil(mur.L / (recul * R.ECART_LAVAGE) - 0.06));
    const ligne = repartis(0, mur.L, n).map((t) => surLeMur({ mur }, t, recul));
    if (!ligne.every((p) => tient(l, p, 'spot')) || genants(l, ligne) > 0) continue;
    const points = spots(l, [ligne], 'ambiance', styleSpot, 'spotMur');
    return points && { points, nb: n, cote: cote(recul), quoi };
  }
  return null;
}

/** Un point du plan ramené dans le repère de la pièce. */
let versPiece: (l: Lecture, p: Pt) => Pt = (_l, p) => p;

/** Une applique peut-elle tenir là, à cette hauteur ? */
function auMur(l: Lecture, mur: MurLu, t: number, hauteur: number, large: number): boolean {
  if (mur.bas || t < large / 2 + 0.05 || t > mur.L - large / 2 - 0.05) return false;
  const p = surLeMur({ mur }, t, 0.06);
  if (l.hauteurEn(p) < hauteur + 0.3) return false;
  for (const o of l.piece.ouvertures) {
    const [a, b] = [versPiece(l, o.a), versPiece(l, o.b)];
    const loin = (q: Pt) => Math.abs((q.x - mur.a.x) * mur.n.x + (q.z - mur.a.z) * mur.n.z);
    if (loin(a) > 0.3 || loin(b) > 0.3) continue;
    const [ta, tb] = [a, b].map((q) => (q.x - mur.a.x) * mur.u.x + (q.z - mur.a.z) * mur.u.z);
    if (t > Math.min(ta, tb) - large / 2 - 0.12 && t < Math.max(ta, tb) + large / 2 + 0.12) return false;
  }
  if (dansUnBattant(l, p, large / 2 + 0.03)) return false;
  for (const m of l.meubles) {
    if (m.haut < hauteur - 0.2 || m.bas > hauteur + 0.2 || /miroir|cadre/.test(m.category)) continue;
    if (pointInPolygon(p, m.coins) || auBord(p, m.coins) < large / 2 + 0.03) return false;
  }
  for (const f of l.piece.auMur ?? []) {
    const q = versPiece(l, f.at);
    if (dist(q, p) < 0.25 && Math.abs(f.hauteur - hauteur) < 0.3) return false;
  }
  // Volume 2 : une applique faite pour l'eau (`humide`, la seule qu'on choisisse ici).
  const v = l.humides.length ? volumeAt(p, hauteur, l.humides) : null;
  return v === null || v === 2;
}

function applique(l: Lecture, role: RoleDeLuminaire, mur: MurLu, t: number, hauteur: number, styles: StyleDeLuminaire[], couche: Couche, taille?: number): P | null {
  const f = luminaire(l, role, styles, taille ? { taille } : {});
  if (!f || !auMur(l, mur, t, hauteur, f.d)) return null;
  return { kind: 'mural', at: surLeMur({ mur }, t, 0), luminaire: f.lum, modele: f.m, couche, mur: { hauteur, nx: mur.n.x, nz: mur.n.z } };
}

/** LES CHEVETS : la même chose des deux côtés du lit, ou rien. */
function chevets(l: Lecture, quoi: 'applique' | 'suspension', styles: StyleDeLuminaire[]): Pose | null {
  const lit = l.meubles.filter((m) => m.category === 'bed' && !!m.dos && Math.min(m.width, m.depth) >= 1.2 && !/superpose|mezzanine|gigogne|bebe/i.test(m.modele ?? '')).sort((a, b) => b.width * b.depth - a.width * a.depth)[0];
  if (!lit?.dos) return null;
  const mur = lit.dos;
  const le = lit.coins.map((p) => (p.x - mur.a.x) * mur.u.x + (p.z - mur.a.z) * mur.u.z);
  const loin = lit.coins.map((p) => (p.x - mur.a.x) * mur.n.x + (p.z - mur.a.z) * mur.n.z);
  // Le lit est dans sa longueur : sa tête est bien contre CE mur.
  if (Math.max(...loin) - Math.min(...loin) < 1.7 || Math.min(...loin) > 0.35) return null;
  const [t0, t1] = [Math.min(...le) - R.CHEVET.ecart, Math.max(...le) + R.CHEVET.ecart];
  if (quoi === 'applique') {
    const a = applique(l, 'chevet', mur, t0, R.CHEVET.hauteur, styles, 'tache');
    const b = applique(l, 'chevet', mur, t1, R.CHEVET.hauteur, styles, 'tache');
    return a && b && { points: [a, b], nb: 2, cote: cote(R.CHEVET.hauteur) };
  }
  if (t0 < 0.15 || t1 > mur.L - 0.15 || l.enPente) return null;
  const f = luminaire(l, 'petite', styles, { taille: 0.18, descente: l.H - R.CHEVET.bas });
  if (!f || f.d > 0.3) return null;
  const points = [t0, t1].map((t): P => ({ kind: 'dcl', at: surLeMur({ mur }, t, 0.25), luminaire: { ...f.lum }, modele: f.m, couche: 'tache' }));
  // Au-dessus d'une table de nuit, pas dans une armoire ni sous une porte.
  const libre = points.every(
    (p) =>
      pointInPolygon(p.at, l.contour) && !dansUnBattant(l, p.at, 0.2) &&
      !l.meubles.some((m) => m !== lit && m.haut > R.CHEVET.bas - 0.1 && (pointInPolygon(p.at, m.coins) || auBord(p.at, m.coins) < 0.12)),
  );
  return libre ? { points, nb: 2, cote: cote(R.CHEVET.bas) } : null;
}

/** LE MIROIR : de chaque côté si la place y est, au-dessus sinon. */
function miroir(l: Lecture, quoi: 'cotes' | 'dessus' | 'spots', styles: StyleDeLuminaire[]): Pose | null {
  if (l.piece.usage !== 'sdb') return null;
  const v = l.meubles.filter((m) => m.category === 'sink' && !!m.dos).sort((a, b) => b.width - a.width)[0];
  if (!v?.dos) return null;
  const mur = v.dos;
  const t = (v.cx - mur.a.x) * mur.u.x + (v.cz - mur.a.z) * mur.u.z;
  const large = Math.max(...v.coins.map((p) => (p.x - mur.a.x) * mur.u.x + (p.z - mur.a.z) * mur.u.z)) - t;
  if (quoi === 'cotes') {
    const d = Math.max(R.MIROIR.ecart / 2, large + 0.05);
    const a = applique(l, 'miroir', mur, t - d, R.MIROIR.hauteur, styles, 'tache');
    const b = applique(l, 'miroir', mur, t + d, R.MIROIR.hauteur, styles, 'tache');
    return a && b && { points: [a, b], nb: 2, cote: cote(R.MIROIR.hauteur) };
  }
  if (quoi === 'dessus') {
    const a = applique(l, 'reglette', mur, t, R.MIROIR.dessus, styles, 'tache', large * 1.6);
    return a && { points: [a], nb: 1, cote: cote(R.MIROIR.dessus) };
  }
  const d = large > 0.5 ? 0.45 : 0.3;
  const ligne = [t - d, t + d].map((x) => surLeMur({ mur }, x, 0.5));
  if (!ligne.every((p) => tient(l, p, 'spot'))) return null;
  const points = spots(l, [ligne], 'tache', styleSpot);
  return points && { points, nb: 2, cote: cote(0.5) };
}

/** LE SPOT DE LA DOUCHE, au milieu du receveur, quand le plafond est hors des volumes. */
function douche(l: Lecture): Pose | null {
  const d = l.meubles.find((m) => /^douche/i.test(m.modele ?? '') || (/shower/i.test(m.category)) || (m.category === 'bathtub' && Math.max(m.width, m.depth) <= 1.3));
  if (!d) return null;
  const at = { x: d.cx, z: d.cz };
  if (!pointInPolygon(at, l.contour) || volumeAt(at, l.H, l.humides) !== null) return null;
  const points = spots(l, [[at]], 'tache', styleSpot);
  return points && { points, nb: 1 };
}

/** DES APPLIQUES EN RYTHME, sur le mur le plus libre. */
function appliques(l: Lecture, styles: StyleDeLuminaire[], couche: Couche = 'general'): Pose | null {
  /*
    DEHORS, sur le mur de la maison : celui de la porte-fenêtre. Dedans, le plus
    long mur libre.
  */
  const dehors = l.piece.usage === 'exterieur';
  const facade = (m: MurLu) => l.piece.ouvertures.some((o) => {
    const q = versPiece(l, { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 });
    return auBord(q, [m.a, m.b]) < 0.35;
  });
  const longs = l.murs.filter((m) => m.L >= 1.2 && !m.bas && (!dehors || facade(m))).sort((a, b) => b.L - a.L).slice(0, 5);
  const poses: Pose[] = [];
  for (const mur of longs) {
    // Sous une pente, le mur ne sert que là où il est assez haut.
    let [a, b] = [0, mur.L];
    const bas = (t: number) => l.hauteurEn(surLeMur({ mur }, t, 0.06)) < R.COULOIR.hauteur + 0.35;
    while (a < b && bas(a)) a += 0.1;
    while (b > a && bas(b)) b -= 0.1;
    if (b - a < 0.3) continue;
    const max = Math.max(1, Math.round((b - a) / R.COULOIR.ecart));
    for (let n = max, fait = false; n >= 1 && !fait; n--) {
      for (const decale of [0, 0.15, -0.15, 0.3, -0.3, 0.5, -0.5, ...(n === 1 ? [0.8, -0.8, 1.1, -1.1, 1.4, -1.4] : [])]) {
        const ps = repartis(a, b, n).map((t) => applique(l, 'applique', mur, t + decale, R.COULOIR.hauteur, styles, couche));
        if (ps.some((p) => !p)) continue;
        poses.push({ points: ps as P[], nb: n, cote: cote(R.COULOIR.hauteur) });
        fait = true;
        break;
      }
    }
  }
  poses.sort((x, y) => y.nb - x.nb);
  // Sous les combles, un seul mur ne porte pas la pièce : un second, aussi.
  if (l.enPente && poses.length > 1) {
    const deux = { ...poses[0], points: [...poses[0].points, ...poses[1].points] };
    return { ...deux, nb: deux.points.length };
  }
  return poses[0] ?? null;
}

// ---------------------------------------------------- la lumière reçue

/** L'éclairement au plan utile : direct, et ce que renvoient les murs clairs. */
function eclairement(l: Lecture, points: P[], fort: (p: P) => number): { lux: number; creux: number } {
  const xs = l.contour.map((p) => p.x);
  const zs = l.contour.map((p) => p.z);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const pas = Math.max(0.35, Math.sqrt(l.aire / 70));
  const E: number[] = [];
  type S = { at: Pt; h: number; flux: number; n: number };
  const sources: S[] = [];
  let renvoi = 0;
  for (const p of points) {
    const flux = fluxDuPoint(p) * fort(p);
    const h = (p.mur ? p.mur.hauteur : l.H - (p.luminaire.descente ?? 0)) - R.PLAN_UTILE;
    const f = p.modele.faisceau;
    renvoi += flux * (p.kind === 'led' ? 0.55 : f >= 180 ? 0.4 : 0.2);
    if (p.kind === 'led') continue;
    const n = f >= 180 ? 0 : Math.log(0.5) / Math.log(Math.cos((Math.min(f, 150) * Math.PI) / 360));
    const bouts = p.luminaire.angle !== undefined && (p.luminaire.taille ?? 0) >= 0.9
      ? [-0.35, 0, 0.35].map((k) => ({ x: p.at.x + Math.cos(p.luminaire.angle!) * (p.luminaire.taille ?? 1) * k, z: p.at.z + Math.sin(p.luminaire.angle!) * (p.luminaire.taille ?? 1) * k }))
      : [p.at];
    for (const at of bouts) sources.push({ at, h: Math.max(0.35, h), flux: flux / bouts.length, n });
  }
  for (let x = x0 + pas / 2; x < x1; x += pas) {
    for (let z = z0 + pas / 2; z < z1; z += pas) {
      const q = { x, z };
      if (!pointInPolygon(q, l.contour) || l.hauts.some((m) => pointInPolygon(q, m.coins))) continue;
      let e = 0;
      for (const s of sources) {
        const d2 = (s.at.x - x) ** 2 + (s.at.z - z) ** 2 + s.h * s.h;
        const c = s.h / Math.sqrt(d2);
        const I = s.n === 0 ? s.flux / (4 * Math.PI) : (s.flux * (s.n + 1) * Math.pow(c, s.n)) / (2 * Math.PI);
        e += (I * c) / d2;
      }
      E.push(e);
    }
  }
  if (E.length === 0) return { lux: 0, creux: 0 };
  const diffus = renvoi / (l.aire * 1.6);
  E.sort((a, b) => a - b);
  const lux = E.reduce((a, b) => a + b, 0) / E.length + diffus;
  return { lux, creux: lux > 0 ? (E[Math.floor(E.length * 0.1)] + diffus) / lux : 0 };
}

/** Les lumens d'un point : un ruban se compte sur tout son tracé. */
function fluxDuPoint(p: P): number {
  const t = p.trace ? (p.ferme ? [...p.trace, p.trace[0]] : p.trace) : [];
  return fluxDe(p.luminaire, t.slice(1).reduce((s, q, i) => s + dist(q, t[i]), 0) || 1);
}

// ------------------------------------------------------------ la composition

interface Brouillon {
  famille: FamilleDEclairage;
  nom: string;
  raison: string;
  base: number;
  styles: StyleDeLuminaire[];
  poses: (Pose | null)[];
}

/** Deux points se gênent-ils ? Un spot à 40 cm d'une suspension éclaire son abat-jour. */
function tropPres(a: P, b: P): boolean {
  if (a.trace || b.trace || a.mur || b.mur) return false;
  // Une barre, un rail : la distance se prend à toute sa longueur.
  const au = (long: P, p: Pt) => {
    const t = long.luminaire.angle ?? 0;
    const demi = long.modele.long ? empriseDe(long.luminaire).long / 2 : 0;
    const v = { x: p.x - long.at.x, z: p.z - long.at.z };
    const k = borne(v.x * Math.cos(t) + v.z * Math.sin(t), -demi, demi);
    return Math.hypot(v.x - k * Math.cos(t), v.z - k * Math.sin(t));
  };
  const rayon = (p: P) => (p.kind === 'spot' ? 0.3 : p.modele.long ? 0.45 : empriseDe(p.luminaire).long / 2 + 0.4);
  return Math.min(au(a, b.at), au(b, a.at)) < rayon(a) + rayon(b);
}

const seGenent = (poses: Pose[]): boolean =>
  poses.some((p, i) => poses.slice(i + 1).some((q) => p.points.some((a) => q.points.some((b) => tropPres(a, b)))));

function brouillons(l: Lecture, journal?: (mot: string) => void): Brouillon[] {
  const out: Brouillon[] = [];
  const u = l.piece.usage;
  const cuisine = u === 'cuisine' || !!l.piece.cuisineOuverte;
  const ajoute = (famille: FamilleDEclairage, base: number, styles: StyleDeLuminaire[], nom: string, raison: string, ...poses: (Pose | null)[]) => {
    if (poses.some((p) => !p)) return journal?.(`${nom} : une couche n’a pas trouvé sa place`);
    out.push({ famille, base, styles, nom, raison, poses });
  };
  const Z = l.Z;
  const TOUS: StyleDeLuminaire[] = ['epure', 'chaleureux', 'industriel', 'naturel', 'chic'];
  const DOUX: StyleDeLuminaire[] = ['chaleureux', 'naturel', 'chic', 'industriel', 'epure'];

  // ---- dehors : une applique, faite pour la pluie, et rien au plafond.
  if (u === 'exterieur') {
    const a = appliques(l, DOUX);
    if (a) ajoute('appliques', 70, TOUS, a.nb > 1 ? `${Maj(enMots(a.nb))} appliques dehors` : 'Une applique dehors', `Sur le mur de la maison, à ${a.cote} du sol.`, a);
    return out;
  }

  // ---- sous une pente sans plafond plat : la lumière vient des murs hauts.
  if (l.enPente) {
    const a = appliques(l, DOUX);
    if (a) ajoute('appliques', l.zones.length ? 70 : 80, TOUS, 'Appliques sous la pente', 'Sur les murs hauts, là où l’on tient debout.', a);
    if (l.zones.length === 0) return out;
    const plat = trame(l);
    if (a && plat) ajoute('ligne', 90, TOUS, 'Spots et appliques', 'Des spots au plafond plat, des appliques vers la pente.', plat, a);
  }

  const etroit = Math.min(larg(Z), prof(Z));
  const long = Math.max(larg(Z), prof(Z));
  const couloir = !l.enPente && etroit <= 1.7 && long / etroit >= 1.9 && u !== 'wc' && u !== 'sdb' && u !== 'cuisine';

  const c = centres(l, DOUX);
  const t = horsDesYeux(l, (q) => trame(q));
  const petite = l.aire < 3;

  if (couloir) {
    if (t && t.nz === 1) ajoute('couloir', 92, TOUS, t.nb === 1 ? 'Un spot au milieu' : `Ligne de ${enMots(t.nb)} spots`, t.nb === 1 ? 'Au milieu du passage.' : `Dans l’axe du passage, un tous les ${t.cote}.`, t);
    const p = paires(l);
    if (p) ajoute('paires', 74, ['epure', 'chic', 'industriel'], p.paires > 1 ? `${Maj(enMots(p.paires))} paires de spots` : 'Une paire de spots', 'Deux spots à 20 cm, dans l’axe du passage.', p);
    const a = l.enPente || etroit < 0.95 ? null : appliques(l, DOUX);
    if (a) ajoute('appliques', 76, DOUX, a.nb > 1 ? `${Maj(enMots(a.nb))} appliques en rythme` : 'Une applique au mur', `Sur le mur libre, à ${a.cote} du sol.`, a);
    const n = combien(long, 3);
    const f = luminaire(l, 'plafonnier', DOUX, { taille: Math.min(0.4, etroit * 0.3) });
    if (f) {
      const m = milieu(Z);
      const pts = repartis(larg(Z) >= prof(Z) ? Z.x0 : Z.z0, larg(Z) >= prof(Z) ? Z.x1 : Z.z1, n).map((v) => (larg(Z) >= prof(Z) ? { x: v, z: m.z } : { x: m.x, z: v }));
      const autres = l.zones.slice(1).filter((z) => aireDe(z) >= 1.5).map(milieu);
      const tous = [...pts, ...autres];
      if (tous.every((q) => tient(l, q, 'plafonnier', f.d))) {
        ajoute('centre', 70, DOUX, tous.length > 1 ? `${Maj(enMots(tous.length))} plafonniers alignés` : 'Un plafonnier central', 'Collés au plafond : rien où l’on passe la tête.', {
          points: tous.map((at): P => ({ kind: 'dcl', at, luminaire: { ...f.lum }, modele: f.m, couche: 'general' })),
          nb: tous.length,
        });
      }
    }
    const lav = lavage(l);
    if (lav && etroit >= 1.2) ajoute('lavage', 60, ['chic', 'epure'], 'Un mur éclairé', `Les spots à ${lav.cote} du mur : le passage paraît plus large.`, { ...lav, points: lav.points.map((q) => ({ ...q, couche: 'general' as const })) });
    return out;
  }

  // ---- la table et l'îlot : leur axe avant celui de la pièce.
  const table = laTable(l);
  const ilot = lIlot(l);
  const rs = plansDeTravail(l);
  for (const [p, estIlot] of [[ilot, true], [table, false]] as const) {
    if (!p) continue;
    const ou = estIlot ? 'l’îlot' : 'la table';
    const f: FamilleDEclairage = estIlot ? 'ilot' : 'table';
    const planLa = rs.length ? plan(l, rs) : null;
    const reste = aCote(Z, p.m.boite);
    /*
      LE RESTE DE LA PIÈCE a sa lumière : la trame, moins ce qui est au-dessus
      de la table, et les spots du plan de travail. La seconde table (le loft
      a les deux) reçoit le même geste.
    */
    const autre = estIlot ? table : null;
    const boites = [p.m.boite, ...(autre ? [autre.m.boite] : [])];
    const essais: [1 | 2 | 3 | 'barre', number, StyleDeLuminaire[], string][] = [
      [1, p.L < 1.7 || p.rond ? 96 : 84, DOUX, `Suspension sur ${ou}`],
      [2, p.L >= 1.5 && p.L < 2 ? 95 : 86, DOUX, `Deux suspensions sur ${ou}`],
      [3, p.L >= 2 ? 96 : 82, ['industriel', 'epure', 'chic', 'naturel', 'chaleureux'], `Trois suspensions sur ${ou}`],
      ['barre', 85, ['epure', 'industriel', 'chic'], `Barre lumineuse sur ${ou}`],
    ];
    for (const [quoi, base, styles, nom] of essais) {
      const s = surLePlateau(l, p, quoi, estIlot, styles);
      if (!s) continue;
      const second = autre ? surLePlateau(l, autre, autre.L < 1.7 || autre.rond ? 1 : 2, false, styles) : null;
      const pris = [s, ...(planLa ? [planLa] : []), ...(second ? [second] : [])];
      const spotsDuReste = trameSauf(l, pris, boites);
      const dit = [
        second ? 'la table a les siennes' : '',
        planLa ? 'le plan de travail a ses spots' : spotsDuReste ? `${enMots(spotsDuReste.nb)} spot${spotsDuReste.nb > 1 ? 's' : ''} pour le reste` : '',
      ].filter(Boolean).join(', ');
      const phrase = `À ${s.cote} au-dessus ${estIlot ? 'du plan' : 'de la table'}${dit ? ` ; ${dit}` : ''}.`;
      ajoute(f, base, styles, nom, phrase, ...pris, ...(spotsDuReste ? [spotsDuReste] : []));
    }
    // Le repas et le salon, chacun sa suspension.
    const la = leSalon(l);
    if (!estIlot && u !== 'cuisine' && (la || (reste && !l.meubles.some((m) => m.category === 'sofa') && Math.min(larg(reste), prof(reste)) >= 2.4))) {
      const s = surLePlateau(l, p, p.L < 2 || p.rond ? 1 : 2, false, DOUX);
      const salon = centre(l, DOUX, reste ?? Z, undefined, la ?? undefined);
      ajoute('table', 90, DOUX, 'Suspensions repas et salon', la ? 'Une sur la table, une au-dessus du salon.' : 'Une sur la table, une au milieu du reste.', s, salon);
    }
  }

  // ---- la cuisine.
  if (cuisine && rs.length) {
    const pl = plan(l, rs);
    const mil = milieuDeCuisine(l, rs);
    if (pl && u === 'cuisine') {
      const passe = !mil;
      const li = mil ? trameSauf(l, [pl], []) : null;
      if (li) ajoute('plan', ilot || table ? 82 : 95, TOUS, 'Plan de travail et milieu', `Spots à ${pl.cote} du mur pour cuisiner sans ombre, les autres au milieu.`, pl, li);
      const ce = mil ? centre(l, DOUX, mil, 'plafonnier') : null;
      if (ce) ajoute('plan', 84, DOUX, 'Plan de travail et plafonnier', `Spots à ${pl.cote} du mur, un plafonnier pour la pièce.`, pl, ce);
      const ra = mil ? rail(l, mil) : null;
      if (ra) ajoute('rail', 78, ['industriel', 'epure'], 'Rail et plan de travail', 'Un rail orientable au milieu, des spots sur le plan.', pl, ra);
      if (passe || rs.length > 1) ajoute('plan', passe ? 95 : 70, TOUS, 'Spots du plan de travail', `À ${pl.cote} du mur : la lumière tombe devant vos mains.`, { ...pl, points: pl.points.map((q) => ({ ...q, couche: 'general' as const })) });
    }
    if (pl && u === 'sejour' && !table && !ilot) {
      const reste = trameSauf(l, [pl], []);
      ajoute('plan', 80, TOUS, 'Plan de travail et séjour', `Spots à ${pl.cote} du mur, le reste réparti dans la pièce.`, pl, reste);
    }
  }

  // ---- la salle d'eau.
  if (u === 'sdb') {
    const d = douche(l);
    const cotes = miroir(l, 'cotes', DOUX);
    const dessus = miroir(l, 'dessus', ['epure', 'chic']);
    const sp = miroir(l, 'spots', styleSpot);
    const mi = centre(l, DOUX, Z, 'plafonnier');
    const avecDouche = (x: Pose | null): Pose[] => (d && x && !seGenent([d, x]) ? [d] : []);
    if (t && t.nb <= 6) {
      if (cotes) ajoute('miroir', 95, DOUX, 'Miroir encadré et spots', `Deux appliques à ${cotes.cote}, sans ombre sur le visage.`, t, cotes);
      if (dessus) ajoute('miroir', 92, ['epure', 'chic'], 'Miroir éclairé et spots', `Une réglette au-dessus du miroir, ${enMots(t.nb)} spot${t.nb > 1 ? 's' : ''} au plafond.`, t, dessus);
    }
    if (mi && cotes) ajoute('miroir', 86, DOUX, 'Miroir encadré et plafonnier', `Deux appliques à ${cotes.cote}, un plafonnier au centre.`, mi, cotes, ...avecDouche(mi));
    if (mi && dessus) ajoute('miroir', 80, DOUX, 'Miroir éclairé et plafonnier', 'Une réglette au-dessus du miroir, un plafonnier au centre.', mi, dessus, ...avecDouche(mi));
    if (sp && d) ajoute('miroir', 82, TOUS, 'Spots vasque et douche', 'Deux spots devant la vasque, un dans la douche.', { ...sp, points: sp.points.map((q) => ({ ...q, couche: 'general' as const })) }, d);
    if (sp && mi) ajoute('miroir', 76, TOUS, 'Vasque et plafonnier', 'Deux spots devant la vasque, un plafonnier au centre.', mi, sp, ...avecDouche(mi));
  }

  // ---- la chambre : le lit d'abord.
  const chA = u === 'chambre' ? chevets(l, 'applique', DOUX) : null;
  const chS = u === 'chambre' ? chevets(l, 'suspension', ['naturel', 'chaleureux', 'industriel', 'chic', 'epure']) : null;
  if (chA) {
    if (c) ajoute('chevets', 96, DOUX, 'Centre et deux chevets', `Un point au centre, deux appliques à ${chA.cote} pour lire.`, c, chA);
    const g = angles(l) ?? t;
    if (g) ajoute('chevets', 88, ['epure', 'chic', 'chaleureux'], g === t ? 'Spots et deux chevets' : 'Quatre angles et chevets', 'Aucun spot au-dessus des oreillers, deux appliques pour lire.', g, chA);
  }
  if (chS && c) ajoute('chevets', 86, ['naturel', 'chaleureux', 'industriel', 'chic'], 'Centre et chevets suspendus', `Deux petites suspensions, à ${chS.cote} du sol.`, c, chS);

  // ---- les rangements, la bibliothèque, un beau mur.
  const dv = devant(l);
  if (dv) {
    const quoi = dv.livres ? 'bibliothèque' : 'rangements';
    const phrase = `${Maj(enMots(dv.nb))} spots à ${dv.cote} des façades : on voit ce qu’on cherche.`;
    if (u === 'autre') ajoute('rangement', 95, TOUS, 'Devant les rangements', phrase, { ...dv, points: dv.points.map((q) => ({ ...q, couche: 'general' as const })) });
    if (c) ajoute('rangement', 82, DOUX, `Centre et ${quoi}`, phrase, c, dv);
    if (u !== 'autre' && t) ajoute('rangement', 74, TOUS, `Spots et ${quoi}`, phrase, t, dv);
  }
  const lv = ['sejour', 'chambre', 'bureau'].includes(u) ? lavage(l) : null;
  if (lv) {
    const nom = lv.quoi ? `mur ${lv.quoi}` : 'mur éclairé';
    if (c) ajoute('lavage', 78, ['chic', 'chaleureux', 'epure', 'naturel'], `Centre et ${nom}`, `Des spots à ${lv.cote} du mur l’éclairent de haut en bas.`, c, lv);
  }

  // ---- la générale seule.
  const base = petite ? 90 : u === 'chambre' ? 80 : u === 'sejour' ? 62 : u === 'cuisine' ? 66 : 84;
  if (c) {
    const nom = c.nb > 1 ? `${Maj(enMots(c.nb))} points centraux` : c.pend ? 'Une suspension au centre' : 'Un plafonnier au centre';
    ajoute('centre', base, DOUX, nom, c.nb > 1 ? 'Un par partie de la pièce.' : l.biais ? 'Au point le plus loin des murs.' : c.pend ? 'À égale distance des murs, on passe dessous.' : 'À égale distance des murs, collé au plafond.', c);
  }
  /*
    LA TRAME, EN DEUX DENSITÉS quand elles diffèrent : celle qui donne toute la
    lumière voulue, et la plus sobre que permet l'écart entre spots.
  */
  const g = { nx: combien(larg(Z), R.ecartMax(l.H)), nz: combien(prof(Z), R.ecartMax(l.H)) };
  const sobre: (Pose & { nx: number; nz: number; pave: number; pied?: boolean }) | null = t && !t.pied && g.nx * g.nz < t.pave && !petite ? trame(l, Z, g) : null;
  for (const [x, note] of [[t, petite ? 84 : 86], [sobre, 83]] as const) {
    if (!x) continue;
    const nb = x.nb;
    const nom = nb === 1 ? 'Un spot au centre'
      : l.zones.length > 1 && nb !== x.pave ? `${Maj(enMots(nb))} spots répartis`
      : x.nz === 1 || x.nx === 1 ? `Ligne de ${enMots(nb)} spots`
      : x.nz === 2 ? `Deux lignes de ${enMots(x.nx)} spots`
      : `${Maj(enMots(nb))} spots réguliers`;
    ajoute(nb === 1 || x.nz === 1 ? 'ligne' : x.nz === 2 ? 'lignes' : 'trame', note, TOUS, nom, nb === 1 ? 'Au milieu, à égale distance des murs.' : x.pied ? 'Rien au-dessus de l’oreiller, le reste bien réparti.' : l.biais ? 'Répartis au plus loin des murs.' : `Un spot tous les ${x.cote}, la moitié jusqu’au mur.`, x);
  }
  // Une seule ligne dans l'axe : elle suffit à une pièce étroite.
  if (t && !l.biais && t.nz === 2 && etroit <= 3) {
    const lx = larg(Z) >= prof(Z);
    const n = combien(long, R.ecartMax(l.H) * 0.85);
    const li = trame(l, Z, lx ? { nx: n, nz: 1 } : { nx: 1, nz: n });
    if (li) ajoute('ligne', 76, TOUS, `Ligne de ${enMots(n)} spots`, `Dans l’axe de la pièce, un tous les ${li.cote}.`, li);
  }
  if (!petite && !l.biais) {
    const a = angles(l);
    if (a) ajoute('angles', u === 'chambre' || u === 'bureau' ? 80 : 74, TOUS, 'Un spot par angle', `À ${a.cote} des deux murs, le centre reste libre.`, a);
    if (a && c && c.nb === 1) ajoute('centreAngles', u === 'sejour' ? 88 : 80, DOUX, 'Centre et quatre angles', `${c.pend ? 'Une suspension' : 'Un plafonnier'} au milieu, un spot dans chaque angle.`, c, a);
    const p = horsDesYeux(l, (q) => paires(q));
    if (p) ajoute('paires', 78, ['epure', 'chic', 'industriel'], p.paires > 1 ? `${Maj(enMots(p.paires))} paires de spots` : 'Une paire de spots', p.pied ? 'Deux spots à 20 cm, aucun au-dessus de l’oreiller.' : 'Deux spots à 20 cm l’un de l’autre, bien alignés.', p);
    const po = pourtour(l);
    if (po && c && c.nb === 1) ajoute('pourtour', 82, ['chic', 'epure', 'chaleureux'], 'Centre et pourtour', `Des spots à ${po.cote} des murs, un point au milieu.`, c, po);
    if (po && etroit <= 4.4) ajoute('pourtour', 70, ['epure', 'chic'], 'Spots en pourtour', `À ${po.cote} des murs : ils paraissent plus loin.`, po);
  }
  if (['sejour', 'chambre', 'bureau'].includes(u)) {
    const co = corniche(l);
    if (co && c) ajoute('corniche', u === 'chambre' ? 77 : 74, ['chic', 'chaleureux', 'epure'], 'Corniche et point central', 'Un ruban caché fait le tour ; le centre éclaire.', co, c);
    if (co && t) ajoute('corniche', 70, ['epure', 'chic'], 'Corniche et spots', 'Un ruban caché fait le tour ; les spots éclairent.', co, t);
  }
  if (!l.biais && (['sejour', 'bureau'].includes(u) || (cuisine && !rs.length))) {
    const ra = rail(l);
    if (ra) ajoute('rail', 76, ['industriel', 'epure'], 'Un rail au centre', `${ra.cote} de rail : chaque spot se tourne où vous voulez.`, ra);
  }
  return out;
}

/** Au plus deux propositions d'une même famille : des choix DIFFÉRENTS, pas trois variantes. */
const PAR_FAMILLE: Partial<Record<FamilleDEclairage, number>> = { table: 4, ilot: 4, miroir: 5, plan: 3, chevets: 3 };
const MAX_PROPOSITIONS = 14;

export function proposerEclairage(
  piece: PieceAEclairer,
  options: { style?: StyleDeLuminaire; /** Au banc : pourquoi une idée est écartée. */ journal?: (mot: string) => void } = {},
): PropositionDEclairage[] {
  const l = lire(piece, options.style);
  if (!l) return [];
  const cos = Math.cos(l.angle);
  const sin = Math.sin(l.angle);
  versPiece = (_l, p) => ({ x: p.x * cos + p.z * sin, z: -p.x * sin + p.z * cos });
  rang = 0;
  const notees: (PropositionDEclairage & { ici: P[] })[] = [];
  for (const b of brouillons(l, options.journal)) {
    if (options.style && !b.styles.includes(options.style)) continue;
    const poses = b.poses as Pose[];
    if (seGenent(poses)) {
      options.journal?.(`${b.nom} : deux couches se gênent`);
      continue;
    }
    const points = poses.flatMap((p) => p.points);
    // Couché, assis : aucun spot dans les yeux. Une suspension, elle, se voile.
    const yeux = genants(l, points.filter((p) => p.kind === 'spot').map((p) => p.at));
    if (u(piece) === 'chambre' && yeux > 0) {
      options.journal?.(`${b.nom} : un spot dans les yeux`);
      continue;
    }
    /*
      L'INTENSITÉ : ce qui dépasse le besoin se baisse, sans jamais descendre
      sous la moitié. On compte la générale et la tâche ; l'ambiance s'ajoute.
    */
    const plein = eclairement(l, points, () => 1);
    if (plein.lux <= 0) continue;
    const fort = plein.lux > l.lux * 1.6 ? borne(Math.round(((l.lux * 1.4) / plein.lux) * 10) / 10, 0.5, 1) : 1;
    const { lux, creux } = eclairement(l, points, () => fort);
    /*
      TROP SOMBRE, UN TROU NOIR, OU BIEN TROP DE SPOTS : on ne la montre pas. Le
      point central fait exception : c'est l'éclairage de la plupart des
      logements, on le propose toujours, en disant qu'une lampe le complète.
    */
    const seul = !points.some((p) => p.kind === 'spot' || p.kind === 'led') && u(piece) !== 'cuisine';
    const mini = seul ? 0.09 : b.famille === 'angles' ? 0.3 : 0.4;
    if (lux < l.lux * mini || creux < (seul ? 0.2 : 0.25) || lux > l.lux * 5) {
      options.journal?.(`${b.nom} : ${Math.round(lux)} lux pour ${l.lux}, creux ${creux.toFixed(2)}`);
      continue;
    }
    const douce = seul && lux < l.lux * 0.45;
    const manque = Math.max(0, 1 - lux / l.lux);
    const exces = Math.max(0, lux / l.lux - 2.6);
    const note = borne(Math.round(b.base - Math.min(0.6, manque) * 30 - exces * 6 - Math.max(0, 0.4 - creux) * 40 - yeux * 3), 1, 100);
    notees.push({
      id: '',
      famille: b.famille,
      nom: b.nom,
      raison: douce ? `${b.raison} Lumière douce.` : b.raison,
      note,
      styles: b.styles,
      lux: Math.round(lux),
      creux: Math.round(creux * 100) / 100,
      ici: points,
      points: points.map(({ modele: _m, ...p }) => ({
        ...p,
        at: l.monde(p.at),
        luminaire: {
          ...p.luminaire,
          ...(p.luminaire.angle !== undefined ? { angle: p.luminaire.angle + l.angle } : {}),
          ...(fort < 1 ? { intensite: fort } : {}),
        },
        ...(p.trace ? { trace: p.trace.map(l.monde) } : {}),
        ...(p.mur ? { mur: { hauteur: p.mur.hauteur, nx: p.mur.nx * cos - p.mur.nz * sin, nz: p.mur.nx * sin + p.mur.nz * cos } } : {}),
      })),
    });
  }
  notees.sort((a, b) => b.note - a.note);
  const vues: typeof notees = [];
  const compte = new Map<string, number>();
  for (const p of notees) {
    // La même chose à 25 cm près n'est pas un choix de plus.
    if (vues.some((v) => pareilles(v.ici, p.ici))) continue;
    const n = compte.get(p.famille) ?? 0;
    if (n >= (PAR_FAMILLE[p.famille] ?? 2) || vues.length >= MAX_PROPOSITIONS) continue;
    compte.set(p.famille, n + 1);
    vues.push(p);
  }
  return vues.map(({ ici: _ici, ...p }, i) => ({ ...p, id: `${p.famille}-${i}` }));
}

const u = (p: PieceAEclairer) => p.usage;

function pareilles(a: P[], b: P[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((p) => b.some((q) => q.kind === p.kind && q.modele.id === p.modele.id && dist(p.at, q.at) < 0.25));
}
