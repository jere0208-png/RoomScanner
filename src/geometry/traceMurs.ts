/**
 * TRACER DES MURS, COIN APRÈS COIN — relevé du patron : « le plus difficile
 * dans l'app est d'ajouter un mur exactement là où on le souhaite ; il est
 * difficile de structurer une pièce à partir de rien, en ajoutant des murs ».
 *
 * Le geste : on pose des coins l'un après l'autre, chaque mur part du dernier
 * coin, et l'on referme la pièce en retouchant le premier. Ce module est le
 * cerveau du doigt, sans écran : il dit où tombe le coin visé (`viser`), à
 * quoi il s'accroche, quelle longueur et quel angle il donne au mur, et où
 * tombe un mur dont on a TAPÉ la longueur (`pointALaLongueur`).
 *
 * L'AIMANT, PAR ORDRE DE PRIORITÉ :
 *   1. le PREMIER coin du tracé, pour refermer la pièce ;
 *   2. un COIN existant du plan (bout de mur) : le mur neuf s'y soude ;
 *   3. un MUR existant : le coin tombe sur son axe (jonction en T) ;
 *   4. l'ANGLE : droit ou à 45°, par rapport au mur précédent et aux axes du
 *      logement, à 7° près ;
 *   5. l'ALIGNEMENT : sur ce rayon, le point qui tombe d'aplomb d'un coin du
 *      tracé (le premier, surtout : la pièce se referme d'équerre) ou d'un
 *      coin du plan ;
 * et la longueur tombe rond (`auPas`). Sans aimant, seul le centimètre
 * reste : le doigt pose où il pose.
 *
 * LE GESTE SE LIT ICI AUSSI (`lireLeGeste`) : un appui pose un coin, un
 * glissé tire un mur. Le dessin et la pose lisent la MÊME réponse — ce que
 * le trait montre au moment de lâcher est ce qui se pose.
 */
import { pointOnSeg, type Pt, type WallSeg } from './floorplan';

export type Accroche = 'premier' | 'coin' | 'mur' | 'aligne' | 'equerre' | 'biais' | null;

export interface Visee {
  /** Le coin visé, dans le repère du plan (m). */
  p: Pt;
  /** Ce à quoi il s'accroche : voir l'en-tête. */
  accroche: Accroche;
  /** Le mur qu'il donnerait depuis le dernier coin (m), s'il y a un dernier coin. */
  longueur: number | null;
  /** L'angle entre ce mur et le précédent (degrés, 90 = à l'équerre). */
  angle: number | null;
  /** Le mur existant touché (accroche « mur » ou « coin »). */
  murId?: string;
}

/** La portée de l'aimant, à l'écran (points) : un pouce, pas un pixel. */
export const PORTEE_AIMANT_PX = 22;
/** Un doigt posé à moins de ceci d'un bout du tracé tient ce bout (points). */
export const PRISE_DU_BOUT_PX = 44;
/**
 * Parti d'ailleurs, il faut glisser d'autant pour tirer un mur (points). En
 * deçà, c'est un appui dont le doigt a dérapé : il pose un coin.
 */
export const MUR_TIRE_MIN_PX = 32;
/**
 * Un mur qui s'arrête à moins de ceci d'un autre va jusqu'à lui (points, et
 * mètres : au-delà, c'est un passage qu'on laisse).
 */
const JONCTION_PX = 34;
const JONCTION_M = 0.6;
/** Plus près que cela du coin dont on part, il n'y a pas de mur (points). */
const MEME_COIN_PX = 14;
/** Le plus petit pas de longueur qu'un doigt sache tenir (points). */
const PAS_DU_DOIGT_PX = 2;
/** L'angle se colle à l'équerre ou à 45° à moins de ce nombre de degrés. */
const TOLERANCE_ANGLE = 7;

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
const auCentimetre = (v: number) => Math.round(v * 100) / 100;
/**
 * LE PAS DES LONGUEURS SUIT LE ZOOM. Au centimètre partout, un plan vu en
 * entier (55 points par mètre) sautait de 3,19 à 3,21 : aucun doigt n'y pose
 * 3,20. On prend le plus petit pas rond qui vaille deux points d'écran — cinq
 * centimètres au large, un de près. Une cote quelconque se tape.
 */
const auPas = (v: number, rayon: number) => {
  const parMetre = PORTEE_AIMANT_PX / rayon;
  const pas = [0.01, 0.05, 0.1].find((x) => x * parMetre >= PAS_DU_DOIGT_PX) ?? 0.1;
  return auCentimetre(Math.round(v / pas) * pas);
};

/** L'angle entre le mur précédent (prev → a) et le neuf (a → b), en degrés (0–180). */
export function angleEntre(prev: Pt | null, a: Pt, b: Pt): number | null {
  if (!prev) return null;
  const u = { x: a.x - prev.x, z: a.z - prev.z };
  const v = { x: b.x - a.x, z: b.z - a.z };
  const lu = Math.hypot(u.x, u.z);
  const lv = Math.hypot(v.x, v.z);
  if (lu < 1e-6 || lv < 1e-6) return null;
  // L'angle intérieur du coin : 90 pour un coin d'équerre, 180 dans l'alignement.
  const c = -(u.x * v.x + u.z * v.z) / (lu * lv);
  return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
}

/**
 * OÙ TOMBE LE COIN VISÉ.
 *
 * `brut` : le point sous le réticule ; `coins` : le tracé en cours ;
 * `walls` : les murs du niveau ; `rayon` : la portée de l'aimant en mètres
 * (`PORTEE_AIMANT_PX` / échelle) ; `cadre` : l'orientation du logement
 * (`planFrameAngle`), pour que « droit » veuille dire droit par rapport à
 * lui et pas à l'écran.
 */
export function viser(
  brut: Pt,
  coins: Pt[],
  walls: WallSeg[],
  rayon: number,
  aimant = true,
  cadre = 0,
): Visee {
  const dernier = coins.length > 0 ? coins[coins.length - 1] : null;
  const avant = coins.length > 1 ? coins[coins.length - 2] : null;
  const mesure = (p: Pt, accroche: Accroche, murId?: string): Visee => ({
    p,
    accroche,
    longueur: dernier ? auCentimetre(dist(dernier, p)) : null,
    angle: dernier ? angleEntre(avant, dernier, p) : null,
    ...(murId ? { murId } : {}),
  });
  const murs = walls.filter((w) => w.type === 'wall');

  // 1. Refermer la pièce — aimant coupé aussi : la consigne dit d'y toucher.
  if (coins.length >= 3 && dist(brut, coins[0]) < rayon) return mesure(coins[0], 'premier');

  /*
    DROIT PAR RAPPORT À QUOI ? Au mur précédent d'abord — c'est lui que
    l'œil compare —, puis aux axes du logement. Le plus proche des deux
    l'emporte, à 7° près.
  */
  const redresser = (vers: Pt): { a: number; droit: boolean } | null => {
    if (!dernier) return null;
    const angle = Math.atan2(vers.z - dernier.z, vers.x - dernier.x);
    const pas = Math.PI / 4;
    const bases = [cadre];
    if (avant) bases.unshift(Math.atan2(dernier.z - avant.z, dernier.x - avant.x));
    let mieux: { a: number; ecart: number; droit: boolean } | null = null;
    for (const base of bases) {
      const k = Math.round((angle - base) / pas);
      const a = base + k * pas;
      const ecart = Math.abs(Math.atan2(Math.sin(angle - a), Math.cos(angle - a)));
      if (!mieux || ecart < mieux.ecart - 1e-9) mieux = { a, ecart, droit: k % 2 === 0 };
    }
    return mieux && (mieux.ecart * 180) / Math.PI < TOLERANCE_ANGLE ? mieux : null;
  };

  if (aimant) {
    // 2. Un coin existant.
    let coin: { p: Pt; d: number; id: string } | null = null;
    for (const w of murs) {
      for (const q of [w.a, w.b]) {
        const d = dist(brut, q);
        if (d < rayon && (!coin || d < coin.d)) coin = { p: { x: q.x, z: q.z }, d, id: w.id };
      }
    }
    if (coin) return mesure(coin.p, 'coin', coin.id);
    // 3. Un mur existant : le coin tombe sur son axe.
    let mur: { p: Pt; d: number; id: string } | null = null;
    for (const w of murs) {
      const { dist: d, t } = pointOnSeg(brut, w.a, w.b);
      if (t <= 0 || t >= 1 || d >= rayon * 0.8) continue;
      if (!mur || d < mur.d) {
        mur = { p: { x: w.a.x + (w.b.x - w.a.x) * t, z: w.a.z + (w.b.z - w.a.z) * t }, d, id: w.id };
      }
    }
    if (mur) {
      /*
        D'APLOMB SUR LE MUR D'EN FACE. Le point le plus proche du doigt
        faisait une cloison penchée de quelques centimètres sur quatre
        mètres ; à portée de l'aimant, on préfère celui où elle arrive droite.
      */
      const droit = redresser(brut);
      const w = murs.find((x) => x.id === mur!.id)!;
      if (dernier && droit) {
        const ux = Math.cos(droit.a);
        const uz = Math.sin(droit.a);
        const wx = w.b.x - w.a.x;
        const wz = w.b.z - w.a.z;
        const den = ux * wz - uz * wx;
        if (Math.abs(den) > 0.2 * Math.hypot(wx, wz)) {
          const t = ((w.a.x - dernier.x) * wz - (w.a.z - dernier.z) * wx) / den;
          const k = ((w.a.x - dernier.x) * uz - (w.a.z - dernier.z) * ux) / den;
          const q = { x: dernier.x + ux * t, z: dernier.z + uz * t };
          if (t > 0 && k > 0 && k < 1 && dist(q, brut) < rayon) return mesure(q, 'mur', w.id);
        }
      }
      return mesure(mur.p, 'mur', mur.id);
    }
  }

  if (!dernier) return mesure({ x: auCentimetre(brut.x), z: auCentimetre(brut.z) }, null);

  const vx = brut.x - dernier.x;
  const vz = brut.z - dernier.z;
  const brute = Math.hypot(vx, vz);
  if (brute < 1e-6) return mesure(dernier, null);
  const longueur = aimant ? auPas(brute, rayon) : auCentimetre(brute);
  const droit = aimant ? redresser(brut) : null;
  const angle = droit ? droit.a : Math.atan2(vz, vx);
  let accroche: Accroche = droit ? (droit.droit ? 'equerre' : 'biais') : null;
  let p = { x: dernier.x + Math.cos(angle) * longueur, z: dernier.z + Math.sin(angle) * longueur };
  if (aimant && accroche) {
    /*
      D'APLOMB D'UN COIN — essai au doigt : le dernier coin d'un rectangle
      tombait à neuf centimètres de l'aplomb du premier, et le mur qui
      referme penchait. Sur le rayon déjà calé, on cherche le point qui
      tombe dans l'axe (du logement) d'un coin du tracé ou du plan, à portée
      de l'aimant : le premier coin d'abord.
    */
    const ux = Math.cos(angle);
    const uz = Math.sin(angle);
    const ax = { x: Math.cos(cadre), z: Math.sin(cadre) };
    const az = { x: -Math.sin(cadre), z: Math.cos(cadre) };
    const reperes = [...coins.slice(0, -1), ...murs.flatMap((w) => [w.a, w.b])];
    let mieux: { q: Pt; d: number } | null = null;
    for (const r of reperes) {
      for (const n of [ax, az]) {
        // Le point du rayon dont la coordonnée sur `n` est celle du repère.
        const den = ux * n.x + uz * n.z;
        if (Math.abs(den) < 0.2) continue;
        const t = ((r.x - dernier.x) * n.x + (r.z - dernier.z) * n.z) / den;
        if (t <= 0.05) continue;
        const q = { x: dernier.x + ux * t, z: dernier.z + uz * t };
        const d = dist(q, p);
        if (d < rayon && (!mieux || d < mieux.d)) mieux = { q, d };
      }
    }
    if (mieux) {
      p = mieux.q;
      accroche = 'aligne';
    }
  }
  const devant = aimant ? jonctionDevant(dernier, p, murs, rayon) : null;
  return devant ? mesure(devant.p, 'mur', devant.id) : mesure(p, accroche);
}

/**
 * LE MUR VA JUSQU'AU MUR — essai d'un T2 à main levée : une cloison partie
 * trente centimètres trop loin du mur laissait un jour, et la chambre
 * n'existait pas. Dans le prolongement du trait, au-delà de `p`, le premier
 * mur à portée ; `null` : rien, ou un passage voulu.
 */
function jonctionDevant(origine: Pt, p: Pt, murs: WallSeg[], rayon: number): { p: Pt; id: string } | null {
  const L = dist(origine, p);
  const portee = Math.min((rayon * JONCTION_PX) / PORTEE_AIMANT_PX, JONCTION_M, L / 2);
  if (L < 1e-6) return null;
  const ux = (p.x - origine.x) / L;
  const uz = (p.z - origine.z) / L;
  let pres: { p: Pt; id: string; t: number } | null = null;
  for (const w of murs) {
    if (w.type !== 'wall') continue;
    const wx = w.b.x - w.a.x;
    const wz = w.b.z - w.a.z;
    const den = ux * wz - uz * wx;
    // Presque dans le même sens : le mur longe, il ne barre pas.
    if (Math.abs(den) < 0.5 * Math.hypot(wx, wz)) continue;
    const t = ((w.a.x - p.x) * wz - (w.a.z - p.z) * wx) / den;
    const k = ((w.a.x - p.x) * uz - (w.a.z - p.z) * ux) / den;
    if (t < -1e-6 || t > portee || k < 0 || k > 1 || (pres && t >= pres.t)) continue;
    pres = { p: { x: p.x + ux * t, z: p.z + uz * t }, id: w.id, t };
  }
  return pres;
}

/**
 * D'OÙ PART LE MUR : du dernier coin (le cas courant), du premier — on
 * prolonge le tracé par son autre bout —, ou d'un point neuf : c'est un autre
 * mur, le tracé en cours se pose d'abord.
 */
export type DepartDuMur =
  | { de: 'dernier' }
  | { de: 'premier' }
  | { de: 'neuf'; p: Pt; accroche: Accroche };

/** Le bout du tracé que tient un doigt posé là, s'il en tient un. */
export function boutTenu(pose: Pt, coins: Pt[], parMetre: number): 'dernier' | 'premier' | null {
  if (coins.length === 0) return null;
  const prise = PRISE_DU_BOUT_PX / parMetre;
  const auDernier = dist(pose, coins[coins.length - 1]);
  const auPremier = coins.length > 1 ? dist(pose, coins[0]) : Infinity;
  if (Math.min(auDernier, auPremier) > prise) return null;
  return auDernier <= auPremier ? 'dernier' : 'premier';
}

export interface LectureDuGeste {
  depart: DepartDuMur;
  /** Le point dont part le mur dessiné ; `null` : un premier coin, seul. */
  origine: Pt | null;
  visee: Visee;
  /** Lâché maintenant, le geste ne pose rien (revenu sur ses pas, mur déjà là). */
  rien: boolean;
}

/**
 * CE QUE FAIT LE DOIGT, À CET INSTANT.
 *
 * `pose` : où il s'est posé ; `doigt` : où il est ; `tire` : il a assez
 * glissé pour tirer un mur (`MUR_TIRE_MIN_PX`, ou tout glissement s'il tient
 * un bout). Un ancien tracé levait le point visé 64 points au-dessus du
 * doigt : un trait horizontal montait de travers, et le premier glissé ne
 * posait qu'un point. Le mur va maintenant de sous le doigt à sous le doigt ;
 * la loupe du calque montre ce que le pouce cache.
 */
export function lireLeGeste(g: {
  pose: Pt;
  doigt: Pt;
  tire: boolean;
  coins: Pt[];
  walls: WallSeg[];
  /** L'échelle du plan (points par mètre). */
  parMetre: number;
  aimant: boolean;
  cadre: number;
}): LectureDuGeste {
  const rayon = PORTEE_AIMANT_PX / g.parMetre;
  const bout = g.tire ? boutTenu(g.pose, g.coins, g.parMetre) : 'dernier';
  /*
    LES MURS DU TRACÉ ACCROCHENT COMME CEUX DU PLAN : une cloison part du
    milieu de celui qu'on vient de tirer, une pièce se referme sur lui.
    Jamais le mur dont on tient le bout — ce serait revenir sur ses pas.
  */
  const enMurs = (pts: Pt[]): WallSeg[] =>
    pts.slice(1).map((b, i) => ({ id: `trace-${i}`, type: 'wall', a: pts[i], b, height: 1, yCenter: 0 }));

  let depart: DepartDuMur;
  let chaine: Pt[];
  let appuis: WallSeg[];
  if (bout) {
    depart = { de: bout };
    chaine = bout === 'premier' ? [...g.coins].reverse() : g.coins;
    appuis = enMurs(chaine.slice(0, -1));
  } else {
    appuis = enMurs(g.coins);
    const v = viser(g.pose, [], [...g.walls, ...appuis], rayon, g.aimant, g.cadre);
    depart = { de: 'neuf', p: v.p, accroche: v.accroche };
    chaine = [v.p];
  }
  const murs = [...g.walls, ...appuis];
  let visee = viser(g.doigt, chaine, murs, rayon, g.aimant, g.cadre);
  let origine = chaine.length > 0 ? chaine[chaine.length - 1] : null;
  // L'autre bout aussi : parti un peu loin du mur, le trait repart de lui.
  if (g.aimant && origine && depart.de === 'neuf' && depart.accroche === null) {
    const derriere = jonctionDevant(visee.p, origine, murs, rayon);
    if (derriere) {
      origine = derriere.p;
      depart = { de: 'neuf', p: origine, accroche: 'mur' };
      visee = { ...visee, longueur: dist(origine, visee.p) };
    }
  }
  if (!origine) return { depart, origine, visee, rien: false };

  const memeCoin = dist(origine, visee.p) < MEME_COIN_PX / g.parMetre;
  // Un angle nul : le trait repasse sur le mur qui l'amène.
  const surSesPas = visee.accroche !== 'premier' && visee.angle !== null && visee.angle < 3;
  // D'un point à l'autre du même mur : il est déjà là.
  const dejaLa =
    visee.accroche !== 'premier' &&
    murs.some((w) => w.type === 'wall' && [origine, visee.p].every((q) => pointOnSeg(q, w.a, w.b).dist < 0.02));
  return { depart, origine, visee, rien: memeCoin || surSesPas || dejaLa };
}

/**
 * LE COIN D'UN MUR DONT ON A TAPÉ LA LONGUEUR — « 3,20 » : le mur fait
 * 3,20 m depuis le dernier coin, dans la direction visée (`vers`). Sans
 * direction visée : à l'équerre du mur précédent (en tournant du même côté
 * que lui, pour suivre le tour de la pièce), ou vers la droite du logement
 * au premier mur.
 */
export function pointALaLongueur(
  coins: Pt[],
  longueur: number,
  vers: Pt | null,
  cadre = 0,
): Pt | null {
  const dernier = coins[coins.length - 1];
  if (!dernier || !(longueur > 0)) return null;
  let ux: number;
  let uz: number;
  if (vers && dist(vers, dernier) > 0.01) {
    const d = dist(vers, dernier);
    ux = (vers.x - dernier.x) / d;
    uz = (vers.z - dernier.z) / d;
  } else if (coins.length >= 2) {
    const avant = coins[coins.length - 2];
    const d = dist(dernier, avant) || 1;
    const px = (dernier.x - avant.x) / d;
    const pz = (dernier.z - avant.z) / d;
    // Le même sens de rotation que le coin d'avant ; à défaut, le sens des
    // aiguilles d'une montre à l'écran (z vers le bas).
    let tour = 1;
    if (coins.length >= 3) {
      const a0 = coins[coins.length - 3];
      const vec = (avant.x - a0.x) * pz - (avant.z - a0.z) * px;
      tour = vec >= 0 ? 1 : -1;
    }
    ux = -pz * tour;
    uz = px * tour;
  } else {
    ux = Math.cos(cadre);
    uz = Math.sin(cadre);
  }
  const L = auCentimetre(longueur);
  return { x: dernier.x + ux * L, z: dernier.z + uz * L };
}

/** L'aire d'un contour (m²), signe compris : positive dans le sens direct. */
export function aireSignee(pts: Pt[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    s += p.x * q.z - q.x * p.z;
  }
  return s / 2;
}

/** Deux côtés non voisins du contour se croisent-ils ? */
export function contourCroise(pts: Pt[]): boolean {
  const n = pts.length;
  const coupe = (a: Pt, b: Pt, c: Pt, d: Pt) => {
    const o = (p: Pt, q: Pt, r: Pt) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
    return o(a, b, c) * o(a, b, d) < -1e-12 && o(c, d, a) * o(c, d, b) < -1e-12;
  };
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (coupe(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n])) return true;
    }
  }
  return false;
}
