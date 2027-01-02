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
import { GLISSEMENT_MIN } from '../ui/geste';
import { demiFacesDe, faceDuCote, pointOnSeg, retraitDuBout, WALL_T, type Pt, type WallSeg } from './floorplan';

export type Accroche = 'premier' | 'coin' | 'mur' | 'aligne' | 'equerre' | 'biais' | null;

export interface Visee {
  /** Le coin visé, dans le repère du plan (m). */
  p: Pt;
  /** Ce à quoi il s'accroche : voir l'en-tête. */
  accroche: Accroche;
  /** Le mur qu'il donnerait depuis le dernier coin (m), de nu à nu : ce que le plan affichera (`epaisseurAuBout`). */
  longueur: number | null;
  /** L'angle entre ce mur et le précédent (degrés, 90 = à l'équerre). */
  angle: number | null;
  /** Le mur existant touché (accroche « mur » ou « coin »). */
  murId?: string;
  /** Ce qui reste entre ce bout et le mur d'en face, au nu (m) : voir `PASSAGE_M`. */
  passage?: number;
  /** Un départ pris sur un mur : sa place, depuis l'angle le plus proche. */
  repere?: Repere;
}

/** « À 1,20 m de l'angle » : la cote qu'on prendrait au mètre, et qu'on relit ensuite dans « Mesures ». */
export interface Repere {
  /** Du nu de l'angle au nu du mur à venir (m). */
  distance: number;
  /** L'angle compté, sur l'axe du mur de départ. */
  coin: Pt;
  /** Le mur de départ finit là, sans angle : c'est un bout. */
  libre: boolean;
}

/** La portée de l'aimant, à l'écran (points) : un pouce, pas un pixel. */
export const PORTEE_AIMANT_PX = 22;
/** Un doigt posé à moins de ceci d'un bout du tracé tient ce bout (points). */
export const PRISE_DU_BOUT_PX = 54;
/**
 * Parti d'ailleurs, un glissé d'autant tire un mur (points), si vite qu'il
 * aille : un appui dont le doigt dérape pose un coin.
 */
export const MUR_TIRE_MIN_PX = 32;
/**
 * LE PLUS PETIT MUR QU'ON TIRE (m) — un décroché, un retour de cloison. Le plan
 * vu en entier, trente-deux points font un mètre : soixante centimètres tirés
 * posaient un point, et le mur n'existait pas. Un peu sous les trente promis,
 * un doigt s'arrête court.
 */
const MUR_COURT_M = 0.27;
/**
 * … mais plus court que `MUR_TIRE_MIN_PX`, c'est le TEMPS qui le sépare d'un
 * appui : un doigt qui dérape est déjà levé (ms).
 */
export const MUR_COURT_MS = 180;
/** La course d'un mur tiré sans hâte, à cette échelle : jamais moins qu'un glissé d'iOS. */
export const courseDUnMur = (parMetre: number) => Math.max(GLISSEMENT_MIN, Math.min(MUR_TIRE_MIN_PX, MUR_COURT_M * parMetre));
/**
 * Un mur qui s'arrête à moins de ceci d'un autre va jusqu'à lui (points, et
 * mètres : au-delà, c'est un passage qu'on laisse). À 60 cm, un passage de 55
 * voulu se refermait.
 */
const JONCTION_PX = 34;
const JONCTION_M = 0.45;
export const JONCTION_DEPART_M = 0.6;
/**
 * Un bout qui DÉPASSE un mur de moins que cela s'arrête sur lui. Partie juste
 * dehors, une cloison traversait la façade et ne coupait pas la pièce. Un mur
 * qui traverse pour de bon part de plus loin, ou se tire de plus près (le
 * mètre borne le plan vu de haut).
 */
const DEPASSE_PX = 34;
const DEPASSE_M = 1;
/**
 * Le premier coin attire de plus loin que tout le reste : le doigt qui y
 * revient veut refermer. À 22 points, quatre lâchers voisins donnaient trois
 * pièces différentes, et une fois rien.
 */
const PORTEE_FERMER_PX = 40;
/** Un passage se dit quand un mur est en face à moins de ceci (m). */
const PASSAGE_M = 1.5;
/** Plus près que cela du coin dont on part, il n'y a pas de mur (points ; et mètres pour un mur tiré, qui peut être court). */
const MEME_COIN_PX = 14;
const MEME_COIN_M = 0.2;
/** Le plus petit pas de longueur qu'un doigt sache tenir (points). */
const PAS_DU_DOIGT_PX = 2;
/**
 * LE DROIT ATTIRE DE PLUS LOIN QUE LE BIAIS (degrés). À 7° pour tout le monde,
 * un premier mur tiré à main levée restait penché de 7,6° et tout le logement
 * avec lui. Un vrai pan de biais, à quinze degrés et plus, reste libre.
 */
const TOLERANCE_DROIT = 12;
const TOLERANCE_ANGLE = 7;
/**
 * SUR UN MUR COURT, dix degrés ne font que quelques points : un décroché de
 * soixante centimètres sortait à 77°. Il est droit tant que le doigt n'est pas
 * à plus de tant de points de côté — sans manger les 45°.
 */
const ECART_DE_COTE_PX = 26;
const TOLERANCE_COURT = 27;
/** De combien le départ d'une cloison glisse sur son mur pour qu'elle arrive droite à un angle (points, et degrés au plus). */
const GLISSE_DU_DEPART_PX = 36;
const GLISSE_MAX = 15;

/** Les murs du tracé en cours, pas encore posés, portent ce préfixe. */
const DU_TRACE = 'trace-';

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

/** Où le trait parti de `o` dans la direction `a` coupe ce mur ; `null` : il le longe, ou passe à côté. */
function croise(o: Pt, a: number, w: WallSeg): Pt | null {
  const ux = Math.cos(a);
  const uz = Math.sin(a);
  const wx = w.b.x - w.a.x;
  const wz = w.b.z - w.a.z;
  const den = ux * wz - uz * wx;
  // Presque dans le même sens : le mur longe, il ne barre pas.
  if (Math.abs(den) < 0.5 * Math.hypot(wx, wz)) return null;
  const t = ((w.a.x - o.x) * wz - (w.a.z - o.z) * wx) / den;
  const k = ((w.a.x - o.x) * uz - (w.a.z - o.z) * ux) / den;
  return t > 0 && k > -1e-6 && k < 1 + 1e-6 ? { x: o.x + ux * t, z: o.z + uz * t } : null;
}

/**
 * LE DÉPART SUR UN MUR SE COMPTE DE L'ANGLE — relevé du patron : « le plus
 * difficile est d'ajouter un mur exactement là où on le souhaite ». Le départ
 * tombait au pixel, sans rien dire de sa place : on posait la cloison, puis on
 * la corrigeait. Il tombe rond (`auPas`) depuis l'angle le plus proche, compté
 * comme au mètre, de nu à nu.
 */
function depuisLAngle(p: Pt, hote: WallSeg, murs: WallSeg[], rayon: number, epaisseur: number): { p: Pt; repere: Repere } | null {
  const L = dist(hote.a, hote.b);
  if (L < 1e-6) return null;
  const u = { x: (hote.b.x - hote.a.x) / L, z: (hote.b.z - hote.a.z) / L };
  const le = (q: Pt) => (q.x - hote.a.x) * u.x + (q.z - hote.a.z) * u.z;
  const ici = le(p);
  let pres: { s: number; retrait: number; libre: boolean } | null = null;
  const proposer = (s: number, retrait: number, libre: boolean) => {
    const loin = Math.abs(s - ici);
    if (loin <= retrait + epaisseur / 2) return;
    // Le mur le plus épais fait l'angle ; un vrai angle passe avant un bout.
    if (!pres || loin < Math.abs(pres.s - ici) - 0.02 || (loin < Math.abs(pres.s - ici) + 0.02 && retrait > pres.retrait)) pres = { s, retrait, libre };
  };
  for (const o of murs) {
    const lo = dist(o.a, o.b);
    if (o === hote || o.type !== 'wall' || lo < 1e-6) continue;
    const v = { x: (o.b.x - o.a.x) / lo, z: (o.b.z - o.a.z) / lo };
    // Un mur dans son prolongement ne fait pas d'angle.
    if (Math.abs(u.x * v.z - u.z * v.x) < 0.5) continue;
    const touche = [
      ...[o.a, o.b].filter((q) => pointOnSeg(q, hote.a, hote.b).dist < 0.05),
      ...[hote.a, hote.b].filter((q) => pointOnSeg(q, o.a, o.b).dist < 0.05),
    ];
    for (const q of touche) {
      const sens = Math.sign(ici - le(q)) || 1;
      proposer(le(q), faceDuCote(demiFacesDe(murs, o), sens * (u.x * -v.z + u.z * v.x)), false);
    }
  }
  if (!pres) for (const s of [0, L]) proposer(s, 0, true);
  if (!pres) return null;
  const { s, retrait, libre } = pres as { s: number; retrait: number; libre: boolean };
  const nu = retrait + epaisseur / 2;
  const distance = auPas(Math.abs(s - ici) - nu, rayon);
  const t = s + Math.sign(ici - s) * (distance + nu);
  if (distance <= 0 || t < 0 || t > L) return null;
  const a = (x: number): Pt => ({ x: hote.a.x + u.x * x, z: hote.a.z + u.z * x });
  return { p: a(t), repere: { distance, coin: a(s), libre } };
}

/**
 * LE DÉPART GLISSE LE LONG DU MUR tant que le doigt n'en est pas parti : on
 * règle « à 1,20 m de l'angle » avant de tirer, sans relever la main.
 */
export function suitLeMur(pose: Pt, doigt: Pt, mur: WallSeg, parMetre: number): boolean {
  const L = dist(mur.a, mur.b);
  if (L < 1e-6 || pointOnSeg(doigt, mur.a, mur.b).dist > PORTEE_AIMANT_PX / parMetre) return false;
  const u = { x: (mur.b.x - mur.a.x) / L, z: (mur.b.z - mur.a.z) / L };
  const d = { x: doigt.x - pose.x, z: doigt.z - pose.z };
  return Math.abs(d.x * u.x + d.z * u.z) > Math.abs(d.x * u.z - d.z * u.x);
}

/**
 * OÙ TOMBE LE COIN VISÉ.
 *
 * `brut` : le point sous le réticule ; `coins` : le tracé en cours ;
 * `walls` : les murs du niveau ; `rayon` : la portée de l'aimant en mètres
 * (`PORTEE_AIMANT_PX` / échelle) ; `cadre` : l'orientation du logement
 * (`cadreDuTrace`), pour que « droit » veuille dire droit par rapport à
 * lui et pas à l'écran ; `elan` : la course du doigt, quand il tire un mur ;
 * `epaisseur` : celle du mur à venir, pour compter de nu à nu.
 */
export function viser(
  brut: Pt,
  coins: Pt[],
  walls: WallSeg[],
  rayon: number,
  aimant = true,
  cadre = 0,
  elan: Pt | null = null,
  epaisseur = WALL_T,
): Visee {
  const dernier = coins.length > 0 ? coins[coins.length - 1] : null;
  const avant = coins.length > 1 ? coins[coins.length - 2] : null;
  /*
    LE MUR QUI REFERME SE LIT COMME LES AUTRES CÔTÉS DU TOUR : de coin à coin.
    Le premier mur du tracé, qu'il rejoint, n'est pas encore posé ; compté
    comme un mur du plan, il lui prenait 7 cm — 3,95 d'un côté du rectangle,
    3,88 de l'autre.
  */
  const duPlan = coins.length >= 2 ? walls.filter((w) => !w.id.startsWith(DU_TRACE)) : walls;
  const mesure = (p: Pt, accroche: Accroche, murId?: string): Visee => {
    // À trois centimètres du premier coin, c'est lui, quel que soit le chemin :
    // arrivé là par le mur ou par l'aplomb, le contour restait ouvert.
    if (accroche !== 'premier' && coins.length >= 3 && dist(p, coins[0]) < 0.03) return mesure(coins[0], 'premier');
    return {
      p,
      accroche,
      longueur: dernier
        ? auCentimetre(Math.max(0, dist(dernier, p) - epaisseurAuBout(dernier, p, duPlan) - epaisseurAuBout(p, dernier, accroche === 'premier' ? duPlan : walls)))
        : null,
      angle: dernier ? angleEntre(avant, dernier, p) : null,
      ...(murId ? { murId } : {}),
    };
  };
  const murs = walls.filter((w) => w.type === 'wall');

  /*
    DROIT PAR RAPPORT À QUOI ? Aux axes du logement, et au mur précédent —
    c'est lui que l'œil compare. Le plus proche des deux l'emporte, à la
    mesure de ce que chacun tolère.
  */
  const redresser = (): { a: number; droit: boolean } | null => {
    if (!dernier) return null;
    const court = Math.asin(Math.min(1, ECART_DE_COTE_PX / PORTEE_AIMANT_PX * rayon / Math.max(dist(dernier, brut), 1e-6)));
    const large = Math.max(TOLERANCE_DROIT, Math.min(TOLERANCE_COURT, (court * 180) / Math.PI));
    const axes = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ a: cadre + (k * Math.PI) / 4, droit: k % 2 === 0, tolere: k % 2 === 0 ? large : TOLERANCE_ANGLE }));
    if (avant) {
      const lui = Math.atan2(dernier.z - avant.z, dernier.x - avant.x);
      for (const k of [0, 1, 2, 3]) axes.push({ a: lui + (k * Math.PI) / 2, droit: true, tolere: TOLERANCE_ANGLE });
    }
    const ecart = (v: Pt, a: number) => {
      const d = Math.atan2(v.z, v.x) - a;
      return (Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * 180) / Math.PI;
    };
    const v = { x: brut.x - dernier.x, z: brut.z - dernier.z };
    let mieux: { a: number; droit: boolean; part: number } | null = null;
    for (const x of axes) {
      /*
        LA MAIN VA DROIT SANS PARTIR DU COIN : posé vingt points à côté, un
        glissé horizontal finit vingt points plus bas, et le mur penchait.
        C'est sa course qui dit ce qu'on trace, autant que son arrivée.
      */
      const arrivee = ecart(v, x.a);
      const course = elan ? ecart(elan, x.a) : arrivee;
      const part = (x.droit ? Math.min(arrivee, course) : (arrivee + course) / 2) / x.tolere;
      if (part < 1 && (!mieux || part < mieux.part - 1e-9)) mieux = { ...x, part };
    }
    return mieux;
  };
  const droit = aimant ? redresser() : null;
  /*
    UN AIMANT NE CHANGE PAS UN MUR COURT DE PLUS DE LA MOITIÉ. Un retour de
    trente centimètres finit à portée du mur dont il part : l'aimant le ramenait
    à son départ, et rien ne se posait.
  */
  const auPlus = elan && dernier ? dist(dernier, brut) / 2 : Infinity;
  /** À quelle distance du trait redressé tombe ce point (m) ; 0 : le trait est libre. */
  const aCote = (q: Pt) =>
    droit && dernier ? Math.abs((q.x - dernier.x) * Math.sin(droit.a) - (q.z - dernier.z) * Math.cos(droit.a)) : 0;

  /*
    1. Refermer la pièce — aimant coupé aussi : la consigne dit d'y toucher.
    De plus loin quand le premier coin est dans l'axe du trait ; à côté, c'est
    peut-être le troisième coin d'un petit réduit qu'on vise.
  */
  if (coins.length >= 3) {
    const d = dist(brut, coins[0]);
    if (d < rayon || (aimant && d < (rayon * PORTEE_FERMER_PX) / PORTEE_AIMANT_PX && aCote(coins[0]) < rayon)) {
      return mesure(coins[0], 'premier');
    }
  }

  if (aimant) {
    // 2. Un coin existant ; de moitié moins loin s'il fait pencher un mur droit.
    let coin: { p: Pt; d: number; id: string } | null = null;
    for (const w of murs) {
      for (const q of [w.a, w.b]) {
        const d = dist(brut, q);
        const portee = aCote(q) > 0.03 ? rayon / 2 : rayon;
        if (d < portee && d < auPlus && (!coin || d < coin.d)) coin = { p: { x: q.x, z: q.z }, d, id: w.id };
      }
    }
    if (coin) return mesure(coin.p, 'coin', coin.id);
    // 3. Un mur existant : le coin tombe sur son axe.
    let mur: { p: Pt; d: number; id: string } | null = null;
    for (const w of murs) {
      const { dist: d, t } = pointOnSeg(brut, w.a, w.b);
      if (t <= 0 || t >= 1 || d >= rayon * 0.8 || d >= auPlus) continue;
      if (!mur || d < mur.d) {
        mur = { p: { x: w.a.x + (w.b.x - w.a.x) * t, z: w.a.z + (w.b.z - w.a.z) * t }, d, id: w.id };
      }
    }
    if (mur) {
      /*
        D'APLOMB SUR LE MUR D'EN FACE. Le point le plus proche du doigt
        faisait une cloison penchée de quelques centimètres sur quatre
        mètres. L'aide ne dépend pas de la longueur : bornée à l'écart du
        doigt, elle lâchait les longues cloisons dès six degrés.
      */
      const w = murs.find((x) => x.id === mur!.id)!;
      const cale = dernier ? null : depuisLAngle(mur.p, w, walls, rayon, epaisseur);
      if (cale) return { ...mesure(cale.p, 'mur', w.id), repere: cale.repere };
      const q = dernier && droit ? croise(dernier, droit.a, w) : null;
      return mesure(q ?? mur.p, 'mur', w.id);
    }
  }

  if (!dernier) return mesure({ x: auCentimetre(brut.x), z: auCentimetre(brut.z) }, null);

  const vx = brut.x - dernier.x;
  const vz = brut.z - dernier.z;
  const brute = Math.hypot(vx, vz);
  if (brute < 1e-6) return mesure(dernier, null);
  // Le compte rond est celui qu'on lit : depuis la face du mur d'où l'on part.
  const nu = Math.min(brute, epaisseurAuBout(dernier, brut, walls));
  const longueur = nu + (aimant ? auPas(brute - nu, rayon) : auCentimetre(brute - nu));
  const angle = droit ? droit.a : Math.atan2(vz, vx);
  let accroche: Accroche = droit ? (droit.droit ? 'equerre' : 'biais') : null;
  let p = { x: dernier.x + Math.cos(angle) * longueur, z: dernier.z + Math.sin(angle) * longueur };
  if (aimant && accroche) {
    /*
      D'APLOMB D'UN COIN — essai au doigt : le dernier coin d'un rectangle
      tombait à neuf centimètres de l'aplomb du premier, et le mur qui
      referme penchait. Sur le rayon déjà calé, on cherche le point qui
      tombe dans l'axe (du logement) d'un coin du tracé ou du plan, à portée
      de l'aimant : le premier coin d'abord, et de plus loin — manqué, c'est
      le mur qui referme qui penche.
    */
    const ux = Math.cos(angle);
    const uz = Math.sin(angle);
    const ax = { x: Math.cos(cadre), z: Math.sin(cadre) };
    const az = { x: -Math.sin(cadre), z: Math.cos(cadre) };
    const reperes = [...coins.slice(0, -1), ...murs.flatMap((w) => [w.a, w.b])];
    let mieux: { q: Pt; d: number; premier: boolean } | null = null;
    for (const r of reperes) {
      const premier = r === coins[0];
      for (const n of [ax, az]) {
        // Le point du rayon dont la coordonnée sur `n` est celle du repère.
        const den = ux * n.x + uz * n.z;
        if (Math.abs(den) < 0.2) continue;
        const t = ((r.x - dernier.x) * n.x + (r.z - dernier.z) * n.z) / den;
        if (t <= 0.05) continue;
        const q = { x: dernier.x + ux * t, z: dernier.z + uz * t };
        const d = dist(q, p) * (premier ? PORTEE_AIMANT_PX / PORTEE_FERMER_PX : 1);
        if (d < rayon && (premier || d < auPlus) && (!mieux || (premier && !mieux.premier) || (premier === mieux.premier && d < mieux.d))) mieux = { q, d, premier };
      }
    }
    if (mieux) {
      p = mieux.q;
      accroche = 'aligne';
    }
  }
  if (!aimant) return mesure(p, accroche);
  const bout = murAuBout(dernier, p, murs, rayon);
  if (bout?.joint) return mesure(bout.p, 'mur', bout.w.id);
  if (!bout) return mesure(p, accroche);
  const v = mesure(p, accroche);
  const faces = demiFacesDe(walls, bout.w);
  const passage = auCentimetre(dist(p, bout.p) - (faces.plus + faces.moins) / 2);
  return passage > 0 ? { ...v, passage } : v;
}

/**
 * CE QUE LE MUR TOUCHÉ MANGE À CE BOUT (m), du même calcul que la cote du plan
 * (`retraitDuBout`) et que la longueur tapée. Sous le doigt, une cloison de mur
 * à mur se lisait d'axe en axe (6,94) quand le plan, une fois posée, en
 * affichait 6,80.
 */
function epaisseurAuBout(p: Pt, vers: Pt, walls: WallSeg[]): number {
  if (dist(p, vers) < 1e-6 || !walls.some((w) => w.type === 'wall' && pointOnSeg(p, w.a, w.b).dist < 0.02)) return 0;
  const essai: WallSeg = { id: 'essai', type: 'wall', a: p, b: vers, height: 1, yCenter: 0, niveau: walls[0].niveau };
  return retraitDuBout(walls, essai, p);
}

/** La longueur d'un mur POSÉ du tracé, de nu à nu : celle que la loupe disait au lâcher. `walls` : les murs du plan. */
export const longueurAuNu = (a: Pt, b: Pt, walls: WallSeg[]): number =>
  auCentimetre(Math.max(0, dist(a, b) - epaisseurAuBout(a, b, walls) - epaisseurAuBout(b, a, walls)));

/**
 * LE MUR VA JUSQU'AU MUR, ET N'Y PASSE PAS PAR MÉGARDE — essai d'un T2 à main
 * levée : une cloison partie trente centimètres trop loin du mur laissait un
 * jour, et la chambre n'existait pas ; partie juste dehors, elle traversait la
 * façade, et ne la coupait pas davantage. Dans l'axe du trait, le mur le plus
 * proche du bout `p`, qu'il s'arrête avant (`JONCTION_PX`) ou qu'il le dépasse
 * (`DEPASSE_PX`) : `joint`. Plus loin devant, à portée de `PASSAGE_M`, c'est un
 * passage voulu.
 */
function murAuBout(origine: Pt, p: Pt, murs: WallSeg[], rayon: number, joint = JONCTION_M): { p: Pt; w: WallSeg; joint: boolean } | null {
  const L = dist(origine, p);
  if (L < 1e-6) return null;
  const parPoint = rayon / PORTEE_AIMANT_PX;
  const devant = Math.min(JONCTION_PX * parPoint, joint, L / 2);
  const depasse = Math.min(DEPASSE_PX * parPoint, DEPASSE_M, L / 2);
  const a = Math.atan2(p.z - origine.z, p.x - origine.x);
  let pres: { p: Pt; w: WallSeg; t: number } | null = null;
  for (const w of murs) {
    if (w.type !== 'wall') continue;
    const q = croise(origine, a, w);
    if (!q) continue;
    const t = dist(origine, q) - L;
    if (t < -depasse || t > PASSAGE_M || (pres && Math.abs(t) >= Math.abs(pres.t))) continue;
    pres = { p: q, w, t };
  }
  return pres && { p: pres.p, w: pres.w, joint: pres.t <= devant };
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
  /** Le départ d'un mur tiré d'un autre : voir `depuisLAngle`. */
  repere?: Repere;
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
  /** L'épaisseur du mur à venir (m). */
  epaisseur?: number;
}): LectureDuGeste {
  const rayon = PORTEE_AIMANT_PX / g.parMetre;
  const bout = g.tire ? boutTenu(g.pose, g.coins, g.parMetre) : 'dernier';
  /*
    LES MURS DU TRACÉ ACCROCHENT COMME CEUX DU PLAN : une cloison part du
    milieu de celui qu'on vient de tirer, une pièce se referme sur lui.
    Jamais le mur dont on tient le bout — ce serait revenir sur ses pas.
  */
  const enMurs = (pts: Pt[]): WallSeg[] =>
    pts.slice(1).map((b, i) => ({ id: `${DU_TRACE}${i}`, type: 'wall', a: pts[i], b, height: 1, yCenter: 0, auNu: true }));

  // Le même tableau tant qu'il se peut : les faces des murs se gardent par lui.
  const avec = (siens: WallSeg[]) => (siens.length ? [...g.walls, ...siens] : g.walls);

  let depart: DepartDuMur;
  let repere: Repere | undefined;
  let chaine: Pt[];
  let appuis: WallSeg[];
  if (bout) {
    depart = { de: bout };
    chaine = bout === 'premier' ? [...g.coins].reverse() : g.coins;
    appuis = enMurs(chaine.slice(0, -1));
  } else {
    appuis = enMurs(g.coins);
    const v = viser(g.pose, [], avec(appuis), rayon, g.aimant, g.cadre, null, g.epaisseur);
    depart = { de: 'neuf', p: v.p, accroche: v.accroche };
    repere = v.repere;
    chaine = [v.p];
  }
  const murs = avec(appuis);
  const elan = g.tire ? { x: g.doigt.x - g.pose.x, z: g.doigt.z - g.pose.z } : null;
  let visee = viser(g.doigt, chaine, murs, rayon, g.aimant, g.cadre, elan, g.epaisseur);
  let origine = chaine.length > 0 ? chaine[chaine.length - 1] : null;
  // L'autre bout aussi : parti un peu à côté du mur, dedans ou dehors, le trait repart de lui.
  if (g.aimant && origine && depart.de === 'neuf' && depart.accroche === null) {
    const contre = murAuBout(visee.p, origine, murs, rayon, JONCTION_DEPART_M);
    const o = origine;
    const devant = { x: visee.p.x - o.x, z: visee.p.z - o.z };
    // Dans l'axe, le trait rase parfois le bout du mur sans le couper, ou le
    // coupe à trois doigts de l'angle : il part alors de l'angle.
    const [angle] = murs
      .flatMap((w) => (w.type === 'wall' ? [w.a, w.b] : []))
      .map((q) => ({ q, d: dist(q, contre?.joint ? contre.p : o) }))
      .filter(({ q, d }) =>
        contre?.joint
          ? d < rayon / 2
          : d < Math.min(JONCTION_PX / g.parMetre, JONCTION_DEPART_M) && (q.x - o.x) * devant.x + (q.z - o.z) * devant.z < 0,
      )
      .sort((x, y) => x.d - y.d);
    if (angle) {
      origine = { x: angle.q.x, z: angle.q.z };
      depart = { de: 'neuf', p: origine, accroche: 'coin' };
    } else if (contre?.joint) {
      const cale = depuisLAngle(contre.p, contre.w, murs, rayon, g.epaisseur ?? WALL_T);
      origine = cale?.p ?? contre.p;
      repere = cale?.repere;
      depart = { de: 'neuf', p: origine, accroche: 'mur' };
    }
    if (depart.accroche) visee = viser(g.doigt, [origine], murs, rayon, g.aimant, g.cadre, elan, g.epaisseur);
  }
  /*
    VERS UN ANGLE, C'EST LE DÉPART QUI GLISSE. L'angle ne bouge pas ; parti
    vingt points trop bas sur le mur d'en face, la cloison se posait penchée
    de douze degrés, sans un mot. Le départ, libre sur son mur, vient d'aplomb.
  */
  if (g.aimant && origine && depart.de === 'neuf' && depart.accroche === 'mur' && visee.accroche !== 'premier') {
    const o = origine;
    const duQuart = (q: Pt) => {
      const vers = Math.atan2(o.z - q.z, o.x - q.x);
      const quart = g.cadre + Math.round((vers - g.cadre) / (Math.PI / 2)) * (Math.PI / 2);
      return { quart, ecart: Math.abs(vers - quart) };
    };
    // Arrivée d'aplomb sur un mur, elle est où on l'a voulue.
    const juste = visee.accroche === 'mur' && duQuart(visee.p).ecart * dist(o, visee.p) < 0.01;
    // Lâchée dans le vide juste à côté d'un angle, c'est à lui qu'elle allait.
    const angles =
      visee.accroche === 'coin'
        ? [visee.p]
        : juste
        ? []
        : murs.flatMap((w) => (w.type === 'wall' ? [w.a, w.b] : [])).filter((q) => dist(q, g.doigt) < JONCTION_PX / g.parMetre && dist(q, o) > 2 * dist(q, g.doigt));
    let mieux: { q: Pt; coin: Pt; d: number } | null = null;
    for (const coin of angles) {
      const { quart, ecart } = duQuart(coin);
      if (ecart > (GLISSE_MAX * Math.PI) / 180) continue;
      const hote = murs.find((w) => w.type === 'wall' && pointOnSeg(o, w.a, w.b).dist < 0.02 && croise(coin, quart, w));
      const q = hote && croise(coin, quart, hote);
      const d = dist(coin, g.doigt);
      if (q && dist(q, o) < GLISSE_DU_DEPART_PX / g.parMetre && (!mieux || d < mieux.d)) mieux = { q, coin, d };
    }
    if (mieux && (visee.accroche !== 'coin' || dist(mieux.q, o) > 1e-3)) {
      origine = mieux.q;
      repere = undefined;
      depart = { de: 'neuf', p: mieux.q, accroche: 'mur' };
      visee = viser(mieux.coin, [mieux.q], murs, rayon, g.aimant, g.cadre, null, g.epaisseur);
    }
  }
  if (!origine) return { depart, origine, visee, repere: visee.repere, rien: false };

  const memeCoin = dist(origine, visee.p) < (g.tire ? Math.min(MEME_COIN_PX / g.parMetre, MEME_COIN_M) : MEME_COIN_PX / g.parMetre);
  // Un angle nul : le trait repasse sur le mur qui l'amène.
  const surSesPas = visee.accroche !== 'premier' && visee.angle !== null && visee.angle < 3;
  // D'un point à l'autre du même mur : il est déjà là. Sauf la cloison de deux
  // pièces réunies, retracée d'un bout à l'autre : elle les sépare de nouveau.
  const dejaLa =
    visee.accroche !== 'premier' &&
    murs.some(
      (w) =>
        w.type === 'wall' &&
        [origine, visee.p].every((q) => pointOnSeg(q, w.a, w.b).dist < 0.02) &&
        !(w.nonSeparateur && [w.a, w.b].every((q) => pointOnSeg(q, origine, visee.p).dist < 0.05)),
    );
  return { depart, origine, visee, ...(repere ? { repere } : {}), rien: memeCoin || surSesPas || dejaLa };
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
