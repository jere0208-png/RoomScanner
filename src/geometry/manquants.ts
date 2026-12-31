/**
 * LES CÔTÉS QU'ON N'A PAS VUS — ce que la page de fin de scan trace en tirets.
 *
 * Maquette acceptée par le patron (30/12/2026) : « Il manque des murs. Les
 * traits orange n'ont pas été vus. » Un plan incomplet se lisait comme un
 * plan bizarre ; montrer OÙ il s'arrête dit en une image ce qu'il faut
 * refaire.
 *
 * CE SONT DES REPÈRES, PAS DES MURS. Rien n'entre dans le plan : ni surface,
 * ni cote, ni export. Le tracé est le plus simple qui referme : tout droit
 * quand les deux bouts se font face, un angle droit sinon.
 */
import { facesFermees, planFrameAngle, pointOnSeg, segLength, type Pt, type WallSeg } from './floorplan';

export interface Cote {
  a: Pt;
  b: Pt;
}

/** Un bout de mur plus près que ça d'un autre mur le touche. */
const CONTACT = 0.15;
/** Plus court, le trait ne se verrait pas. */
const TROP_COURT = 0.3;
/** Deux bouts à moins d'un quart de mètre d'une même ligne se font face. */
const DROIT = 0.25;
/** Plus loin, deux murs n'appartiennent plus à la même pièce. */
const PORTEE = 8;
/** Plus bas, un muret ou un garde-corps : il ne ferme pas de pièce. */
const HAUTEUR_DE_MUR = 1.5;

const dist = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z);
const tourner = (p: Pt, a: number): Pt => ({
  x: p.x * Math.cos(a) - p.z * Math.sin(a),
  z: p.x * Math.sin(a) + p.z * Math.cos(a),
});

interface Bout {
  p: Pt;
  /** Le groupe de murs qui se touchent, dont il est l'une des fins. */
  groupe: number;
  /** Le sens du mur, vers l'extérieur. */
  u: Pt;
}

/** Deux traits se coupent-ils ailleurs qu'à leurs bouts ? */
function seCroisent(c: Cote, w: Cote): boolean {
  const d = (p: Pt, q: Pt, r: Pt) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  const e = 1e-3;
  const s1 = d(c.a, c.b, w.a), s2 = d(c.a, c.b, w.b), s3 = d(w.a, w.b, c.a), s4 = d(w.a, w.b, c.b);
  return ((s1 > e && s2 < -e) || (s1 < -e && s2 > e)) && ((s3 > e && s4 < -e) || (s3 < -e && s4 > e));
}

/**
 * De quel côté du mur isolé la pièce se trouve : celui des meubles, s'il y en
 * a. Sans aucun meuble, rien ne le dit, et l'on ne trace rien.
 */
function coteDesMeubles(a: Pt, u: Pt, meubles: readonly Pt[]): number {
  const n = { x: -u.z, z: u.x };
  return Math.sign(meubles.reduce((s, m) => s + ((m.x - a.x) * n.x + (m.z - a.z) * n.z), 0));
}

/**
 * Les côtés à tracer. Liste vide quand tout est fermé, ou quand rien ne dit
 * où le mur passerait : la page n'en parle alors pas (voir `finDuScan`).
 */
export function cotesManquants(murs: readonly WallSeg[], meubles: readonly Pt[] = []): Cote[] {
  const pleins = murs.filter((w) => w.type === 'wall' && w.height >= HAUTEUR_DE_MUR && segLength(w) > TROP_COURT);
  if (pleins.length === 0) return [];
  const angle = planFrameAngle([...pleins]);
  const droits = pleins.map((w) => ({ id: w.id, a: tourner(w.a, -angle), b: tourner(w.b, -angle) }));
  const mobilier = meubles.map((m) => tourner(m, -angle));
  const auPlan = new Set(facesFermees([...pleins]).flatMap((f) => f.wallIds));
  const touche = (p: Pt, w: Cote) => pointOnSeg(p, w.a, w.b).dist < CONTACT;

  // Les murs qui ne bordent aucune pièce, réunis de proche en proche.
  const ouverts = droits.filter((w) => !auPlan.has(w.id));
  const groupe = ouverts.map((_, i) => i);
  ouverts.forEach((u, i) =>
    ouverts.forEach((v, j) => {
      if (j <= i || !(touche(u.a, v) || touche(u.b, v) || touche(v.a, u) || touche(v.b, u))) return;
      const [de, vers] = [groupe[j], groupe[i]];
      groupe.forEach((g, k) => { if (g === de) groupe[k] = vers; });
    }),
  );
  let bouts: Bout[] = ouverts.flatMap((w, i) => {
    const l = dist(w.a, w.b);
    const u = { x: (w.b.x - w.a.x) / l, z: (w.b.z - w.a.z) / l };
    return [
      { p: w.a, groupe: groupe[i], u: { x: -u.x, z: -u.z } },
      { p: w.b, groupe: groupe[i], u },
    ].filter((b) => !droits.some((v) => v.id !== w.id && touche(b.p, v)));
  });

  const out: Cote[] = [];
  const surUnMur = (p: Pt) => droits.some((w) => touche(p, w));
  const coupe = (c: Cote) => droits.some((w) => seCroisent(c, w));
  /** Le chemin d'un bout à l'autre : droit, ou en angle du côté encore vide. */
  const relier = (p: Pt, q: Pt) => {
    if (Math.abs(p.x - q.x) < DROIT || Math.abs(p.z - q.z) < DROIT) return out.push({ a: p, b: q });
    const angles = [{ x: p.x, z: q.z }, { x: q.x, z: p.z }].filter(
      (k) => !surUnMur(k) && !coupe({ a: p, b: k }) && !coupe({ a: k, b: q }),
    );
    if (angles.length === 0) return out.push({ a: p, b: q });
    // Les deux conviennent : le plus loin des murs déjà vus.
    const loin = (k: Pt) => Math.min(...droits.map((w) => pointOnSeg(k, w.a, w.b).dist));
    const k = angles.sort((m, n) => loin(n) - loin(m))[0];
    return out.push({ a: p, b: k }, { a: k, b: q });
  };

  while (bouts.length > 0) {
    // Deux groupes voisins d'abord : ce sont les côtés d'une même pièce.
    let choix: { i: number; j: number; d: number } | null = null;
    bouts.forEach((x, i) =>
      bouts.forEach((y, j) => {
        const d = dist(x.p, y.p);
        if (j > i && x.groupe !== y.groupe && d < PORTEE && (!choix || d < choix.d)) choix = { i, j, d };
      }),
    );
    if (choix) {
      const { i, j } = choix as { i: number; j: number };
      const [x, y] = [bouts[i], bouts[j]];
      relier(x.p, y.p);
      bouts = bouts.filter((_, k) => k !== i && k !== j).map((b) => (b.groupe === y.groupe ? { ...b, groupe: x.groupe } : b));
      continue;
    }
    const x = bouts[0];
    const memes = bouts.filter((b) => b.groupe === x.groupe);
    bouts = bouts.filter((b) => b.groupe !== x.groupe);
    if (memes.length >= 2) {
      const [p, q] = memes;
      const seul = pleins.length > 0 && Math.abs(p.u.x * q.u.x + p.u.z * q.u.z + 1) < 0.02 &&
        Math.abs((q.p.x - p.p.x) * p.u.z - (q.p.z - p.p.z) * p.u.x) < DROIT;
      if (!seul) { relier(p.p, q.p); continue; }
      // Un seul mur : ses trois voisins, du côté des meubles.
      const cote = coteDesMeubles(p.p, q.u, mobilier);
      if (cote === 0) continue;
      const fond = Math.min(4, Math.max(2, dist(p.p, q.p) * 0.75));
      const n = { x: -q.u.z * cote * fond, z: q.u.x * cote * fond };
      const [p2, q2] = [p.p, q.p].map((k) => ({ x: k.x + n.x, z: k.z + n.z }));
      out.push({ a: p.p, b: p2 }, { a: p2, b: q2 }, { a: q2, b: q.p });
      continue;
    }
    // Un bout qui pend au plan : d'équerre, jusqu'au premier mur rencontré.
    const n = { x: -x.u.z, z: x.u.x };
    const tirs = [1, -1].flatMap((s) => {
      const loin = { x: x.p.x + n.x * s * PORTEE, z: x.p.z + n.z * s * PORTEE };
      return droits.flatMap((w) => {
        const [vx, vz] = [w.b.x - w.a.x, w.b.z - w.a.z];
        const [rx, rz] = [loin.x - x.p.x, loin.z - x.p.z];
        const den = rx * vz - rz * vx;
        if (Math.abs(den) < 1e-6) return [];
        const t = ((w.a.x - x.p.x) * vz - (w.a.z - x.p.z) * vx) / den;
        const k = ((w.a.x - x.p.x) * rz - (w.a.z - x.p.z) * rx) / den;
        const marge = CONTACT / Math.hypot(vx, vz);
        return t * PORTEE > TROP_COURT && t <= 1 && k >= -marge && k <= 1 + marge
          ? [{ x: x.p.x + rx * t, z: x.p.z + rz * t }]
          : [];
      });
    });
    tirs.sort((k, l) => dist(k, x.p) - dist(l, x.p));
    if (tirs[0]) out.push({ a: x.p, b: tirs[0] });
  }
  return out
    .filter((c) => dist(c.a, c.b) >= TROP_COURT)
    .map((c) => ({ a: tourner(c.a, angle), b: tourner(c.b, angle) }));
}
