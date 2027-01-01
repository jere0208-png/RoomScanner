/**
 * TRACER SUR UN MUR NE POSE PAS UN SECOND MUR PAR-DESSUS.
 *
 * Le magasin reconnaissait un mur déjà là quand le trait y tenait EN ENTIER.
 * Poussé au-delà de son bout, il en posait un neuf sur toute sa longueur :
 * compté deux fois au métré, la porte murée en 3D. Ici, un trait se lit contre
 * les murs qu'il longe : ce qu'ils couvrent déjà, et ce qui manque.
 */
import {
  demiFacesDe,
  ECLAT,
  epaisseurDe,
  faceDuCote,
  pointOnSeg,
  segLength,
  WALL_T,
  type Pt,
  type WallSeg,
} from './floorplan';

/** Au-delà de cet angle (sinus), le trait part du mur, il ne le longe pas. Un doigt posé sur un mur penche de quelques degrés. */
const LONGE = 0.17;
/** La maçonnerie que le bout d'un trait traverse pour rejoindre l'axe d'un mur (m) : voir `versLAxe`. */
const AU_RAS = 0.03;
/** Ce qui dépasse d'un mur de moins que cela (m), au bout libre d'un trait, est un doigt qui a débordé. */
const DEBORDE = 0.05;
/** Dans un tracé à plusieurs pans, ce bout-là mène au pan suivant : il compte dès qu'il existe. */
const DEBORDE_AU_COIN = 0.02;

const dist = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z);

interface Longe {
  hote: WallSeg;
  /** La part commune, sur l'axe du mur, dans le sens du trait. */
  de: Pt;
  a: Pt;
  /** Les bouts du trait, ramenés sur l'axe du mur quand ils en sont à portée. */
  bouts: [Pt, Pt];
  /** Il longe la face sans entrer dans le mur : un doublage, un contre-mur. */
  aCote: boolean;
}

/** Ce mur vu du trait : ce qu'ils ont en commun, ou `null` quand le trait ne le longe pas. */
function longe(murs: WallSeg[], hote: WallSeg, a: Pt, b: Pt, epaisseur: number): Longe | null {
  const L = segLength(hote);
  const l = dist(a, b);
  if (L < ECLAT || l < ECLAT) return null;
  const u = { x: (hote.b.x - hote.a.x) / L, z: (hote.b.z - hote.a.z) / L };
  const le = (p: Pt) => (p.x - hote.a.x) * u.x + (p.z - hote.a.z) * u.z;
  const hors = (p: Pt) => (p.z - hote.a.z) * u.x - (p.x - hote.a.x) * u.z;
  const [sa, sb, da, db] = [le(a), le(b), hors(a), hors(b)];
  if (Math.abs(db - da) > LONGE * l) return null;
  const borne = (s: number) => Math.min(L, Math.max(0, s));
  const [s0, s1] = [borne(sa), borne(sb)];
  if (Math.abs(s1 - s0) < 2 * ECLAT) return null;
  /*
    LE MÊME MUR, OU UN MUR À CÔTÉ ? Au ras de sa maçonnerie, c'est lui que le
    doigt suivait. Un doublage commence où les deux corps se touchent : plus
    mince que la tolérance du doigt, il garde sa place.
  */
  const faces = demiFacesDe(murs, hote);
  const corps = (d: number) => Math.max(faceDuCote(faces, d), epaisseurDe(hote) / 2);
  const ecart = (s: number) => da + ((db - da) * (s - sa)) / (sb - sa);
  const ecarts = [ecart(s0), ecart(s1)];
  const aCote = ecarts.every((d) => Math.abs(d) >= corps(d) + epaisseur / 2 - 0.01);
  const dessus = (d: number) => Math.abs(d) <= Math.min(corps(d) + AU_RAS, corps(d) + epaisseur / 2 - 0.01);
  if (!aCote && !ecarts.every(dessus)) return null;
  const at = (s: number): Pt => ({ x: hote.a.x + u.x * s, z: hote.a.z + u.z * s });
  /*
    AU-DELÀ DU MUR, LE TRAIT RESTE DROIT : son bout revient dans l'axe. Sauf
    s'il touche un autre mur que ce recul lui ferait quitter.
  */
  const ramener = (p: Pt, s: number, d: number): Pt => {
    const q = at(s);
    if (s >= 0 && s <= L) return q;
    const quitte = (w: WallSeg) =>
      w !== hote && w.type === 'wall' && pointOnSeg(p, w.a, w.b).dist < 0.02 && pointOnSeg(q, w.a, w.b).dist > 0.02;
    return dessus(d) && !murs.some(quitte) ? q : p;
  };
  return { hote, de: at(s0), a: at(s1), bouts: [ramener(a, sa, da), ramener(b, sb, db)], aCote };
}

/** Le mur que ce trait recouvre le plus, parmi ceux de son étage. */
function leMurDessous(murs: WallSeg[], a: Pt, b: Pt, epaisseur: number): Longe | null {
  let mieux: Longe | null = null;
  for (const w of murs) {
    if (w.type !== 'wall') continue;
    const l = longe(murs, w, a, b, epaisseur);
    if (l && !l.aCote && (!mieux || dist(l.de, l.a) > dist(mieux.de, mieux.a))) mieux = l;
  }
  return mieux;
}

/** Ce mur longe le trait sans se confondre avec lui : le trait n'a pas à venir sur son axe. */
export const estACote = (murs: WallSeg[], w: WallSeg, a: Pt, b: Pt, epaisseur = WALL_T): boolean =>
  !!longe(murs, w, a, b, epaisseur)?.aCote;

/** Une part neuve du trait. `suite` : le mur qu'elle prolonge, depuis son bout `a`. */
export interface Part {
  a: Pt;
  b: Pt;
  suite?: WallSeg;
}

/**
 * CE QUI MANQUE À CE TRAIT, une fois retirés les murs qu'il recouvre ; `null`
 * quand il n'en recouvre aucun. `murs` : ceux de son étage. `coins` : ses bouts
 * sont les coins d'un tracé, qui continue.
 */
export function ceQuiManque(
  murs: WallSeg[],
  a: Pt,
  b: Pt,
  epaisseur = WALL_T,
  coins = false,
): { couverts: { mur: WallSeg; de: Pt; a: Pt }[]; parts: Part[]; bouts: [Pt, Pt] } | null {
  const dessous = leMurDessous(murs, a, b, epaisseur);
  if (!dessous) return null;
  const couverts = [{ mur: dessous.hote, de: dessous.de, a: dessous.a }];
  const parts: Part[] = [];
  const debord = coins ? DEBORDE_AU_COIN : DEBORDE;
  for (const [fin, bout] of [[dessous.de, dessous.bouts[0]], [dessous.a, dessous.bouts[1]]]) {
    if (dist(fin, bout) < debord) continue;
    // Le reste peut longer un autre mur, plus loin dans l'alignement.
    const suite = ceQuiManque(murs, fin, bout, epaisseur, coins);
    if (suite) {
      couverts.push(...suite.couverts);
      parts.push(...suite.parts);
    } else parts.push({ a: fin, b: bout });
  }
  // Chaque part prolonge, tout droit, un mur que le trait couvre.
  const prolonge = (p: Part): Part => {
    for (const { mur } of couverts) {
      for (const [de, vers] of [[p.a, p.b], [p.b, p.a]]) {
        for (const [bout, autre] of [[mur.b, mur.a], [mur.a, mur.b]]) {
          if (dist(de, bout) < 1e-6 && pointOnSeg(bout, autre, vers).dist < 1e-3) return { a: de, b: vers, suite: mur };
        }
      }
    }
    return p;
  };
  return { couverts, parts: parts.map((p) => (p.suite ? p : prolonge(p))), bouts: dessous.bouts };
}

/**
 * LES COINS D'UN TRACÉ, RAMENÉS SUR LES MURS QU'IL LONGE — les siens compris :
 * un tour peut repasser sur un de ses côtés. Les deux pans d'un coin le
 * retrouvent au même point ; un pan qui quitte un mur en biais y gagne un coin.
 */
export function coinsSurLesMurs(murs: WallSeg[], coins: readonly Pt[], epaisseur: number, ferme: boolean): Pt[] {
  const pts = coins.map((p) => ({ ...p }));
  const n = pts.length;
  const coudes: Pt[][] = pts.map(() => []);
  const pans = ferme ? n : n - 1;
  for (let i = 0; i < pans; i++) {
    const siens: WallSeg[] = Array.from({ length: i }, (_, k) => ({
      id: `pan-${k}`, type: 'wall', a: pts[k], b: pts[(k + 1) % n], height: 1, yCenter: 0, auNu: true, epaisseur,
    }));
    const j = (i + 1) % n;
    const dessous = leMurDessous(siens.length ? [...murs, ...siens] : murs, pts[i], pts[j], epaisseur);
    if (!dessous) continue;
    const { de, a, bouts } = dessous;
    for (const p of [de, a]) {
      if (bouts.every((q) => dist(p, q) > DEBORDE_AU_COIN) && pointOnSeg(p, bouts[0], bouts[1]).dist > 1e-3) coudes[i].push(p);
    }
    // Les murs du plan, eux, ne bougent pas : seuls les coins du tracé.
    Object.assign(pts[i], bouts[0]);
    Object.assign(pts[j], bouts[1]);
  }
  return pts.flatMap((p, i) => [p, ...coudes[i]]);
}

/** Deux côtés de ce tour passent-ils l'un sur l'autre ? */
export function repasseSurLui(pts: readonly Pt[], epaisseur: number): boolean {
  const murs: WallSeg[] = pts.map((p, i) => ({
    id: `pan-${i}`, type: 'wall', a: p, b: pts[(i + 1) % pts.length], height: 1, yCenter: 0, auNu: true, epaisseur,
  }));
  return murs.some((w, i) => i > 0 && !!leMurDessous(murs.slice(0, i), w.a, w.b, epaisseur));
}
