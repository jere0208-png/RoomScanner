/**
 * LES RETOURS LUS, POSÉS EN VRAIS MURS, avant tout le reste. Aujourd'hui à blanc
 * (voir `RETOURS_LUS`).
 *
 * Le mur s'interrompt, la saillie prend sa place avec ses joues, le mur d'angle
 * raccourcit : la surface, les pièces et les meubles suivent d'eux-mêmes.
 *
 * UN RETOUR NE CASSE JAMAIS UNE PIÈCE. Chacun s'essaie seul : si une pièce ne
 * se referme plus, s'il en naît une, ou si la surface ne bouge pas d'exactement
 * ce qu'il prend, il n'est pas posé. C'est compté, rien n'est demandé.
 */
import type { RetourDuMur } from 'react-native-room-scan';
import { pointOnSeg, type WallSeg } from './floorplan';
import { dunTrait, type ParEtapes } from './parEtapes';

/**
 * L'INTERRUPTEUR, LE SEUL. Éteint : le plan garde les retours que RoomPlan a
 * rendus ; ceux que nous lisons dans la profondeur se comptent, après
 * l'affichage, et ne se tracent pas. Contre-essai du 31/12/2026 : 14 à 37 faux
 * sur 336 pièges, dans six familles absentes du banc. On l'allumera sur un
 * relevé réel. Allumé, les murs se lisent AVANT le plan, qui les attend.
 *
 * `coulissants`, à part : la porte vue sur deux rails devient un placard (voir
 * `marquerLesCoulissants`). Aucun mur ne bouge, et seuls les murs qui portent une
 * grande baie se lisent avant le plan. Éteint aussi, jusqu'à l'accord du contre-expert.
 *
 * `dressing` : la grande porte fermée où le laser s'arrête devient un placard
 * (voir `facadePleine`). Éteint pour la même raison : si le laser de l'iPhone rend
 * un vitrage comme un panneau, une vraie baie deviendrait un placard. Elle se lit
 * quand même, et le diagnostic dit ce qu'il a vu : un relevé tranchera.
 */
export const RETOURS_LUS = { tracer: false, coulissants: false, dressing: false };

type Pt = { x: number; z: number };
const long = (w: { a: Pt; b: Pt }) => Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);

/** Pourquoi un retour lu n'est pas au plan. */
export type Ecarte =
  /** On ne sait pas où est ce mur, ou il n'y est plus. */
  | 'place'
  /** RoomPlan l'avait déjà rendu, ou le mur d'à côté vient de le poser. */
  | 'dejaLa'
  /** L'angle est ouvert : rien à raccourcir. */
  | 'angle'
  /** La pièce ne tenait plus. */
  | 'contour';

export interface RetoursPoses {
  murs: WallSeg[];
  poses: number;
  ecartes: Partial<Record<Ecarte, number>>;
}

/**
 * Un seul retour, posé ; ou pourquoi il ne peut pas l'être. `prise` : la surface qu'il retire (m²).
 *
 * `garder` : le mur derrière lui reste, et le mur d'angle aussi. Une cloison rendue
 * d'un seul trait borde aussi la pièce d'à côté : l'interrompre ouvrirait la voisine.
 */
function poser(murs: readonly WallSeg[], m: RetourDuMur, r: RetourDuMur['retours'][number], id: string, garder: boolean): { murs: WallSeg[]; prise: number } | Ecarte {
  if (!m.place) return 'place';
  const [cx, cz, ux, uz] = m.place;
  const au = (u: number): Pt => ({ x: cx + ux * (u - m.longueur / 2), z: cz + uz * (u - m.longueur / 2) });
  const milieu = au((r.de + r.a) / 2);
  // Le mur du relevé qui est là, dans le même sens.
  let hote: { w: WallSeg; t0: number; t1: number } | null = null;
  let loin = 0.1;
  for (const w of murs) {
    const L = long(w);
    if (w.type !== 'wall' || L < 0.3) continue;
    const [ex, ez] = [(w.b.x - w.a.x) / L, (w.b.z - w.a.z) / L];
    if (Math.abs(ex * ux + ez * uz) < 0.995) continue;
    const t = (p: Pt) => (p.x - w.a.x) * ex + (p.z - w.a.z) * ez;
    const d = Math.abs((milieu.z - w.a.z) * ex - (milieu.x - w.a.x) * ez);
    const [p, q] = [t(au(r.de)), t(au(r.a))].sort((x, y) => x - y);
    if (d > loin || p < -0.15 || q > L + 0.15) continue;
    loin = d;
    hote = { w, t0: p, t1: q };
  }
  if (!hote) {
    // Son mur a raccourci : la gaine d'angle, lue une seconde fois, a déjà sa face là.
    const f = { x: milieu.x - uz * m.cote * r.avance, z: milieu.z + ux * m.cote * r.avance };
    return murs.some((w) => w.type === 'wall' && pointOnSeg(f, w.a, w.b).dist < 0.08) ? 'dejaLa' : 'place';
  }
  const { w } = hote;
  const L = long(w);
  const e = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
  // Vers la pièce, d'équerre avec CE mur.
  const s = Math.sign((-uz * -e.z + ux * e.x) * m.cote) * Math.sign(r.avance);
  const n = { x: -e.z * s, z: e.x * s };
  const av = Math.abs(r.avance);
  // Contre l'angle, il va jusqu'à l'angle.
  let [t0, t1] = [hote.t0 < 0.1 ? 0 : hote.t0, hote.t1 > L - 0.1 ? L : hote.t1];
  if (t1 - t0 > L - 0.1) return 'place';
  const P = (t: number, d: number): Pt => ({ x: w.a.x + e.x * t + n.x * d, z: w.a.z + e.z * t + n.z * d });
  /**
   * Le mur d'angle : il part de là vers la pièce, ou il passe (`bout` nul). Dans
   * un logement, l'autre face de la cloison part du même coin, à 8 cm : le plus
   * proche est le sien.
   */
  const coin = (t: number, tol: number) => {
    const c = P(t, 0);
    let mieux: { x: WallSeg; bout: 'a' | 'b' | null; d: number } | null = null;
    for (const x of murs) {
      const lx = long(x);
      if (x === w || x.type !== 'wall' || lx < av + 0.15) continue;
      if (Math.abs(((x.b.x - x.a.x) * e.x + (x.b.z - x.a.z) * e.z) / lx) > 0.1) continue;
      const [da, db] = [x.a, x.b].map((p) => ((p.x - w.a.x) * n.x + (p.z - w.a.z) * n.z) * Math.sign(r.avance));
      if (Math.max(da, db) < (r.avance > 0 ? av : 0) + 0.1) continue;
      const bout = da < db ? 'a' : 'b';
      const auBout = Math.hypot(x[bout].x - c.x, x[bout].z - c.z);
      const d = Math.min(auBout, pointOnSeg(c, x.a, x.b).dist);
      if (d < tol && (!mieux || d < mieux.d)) mieux = { x, bout: auBout < 0.2 ? bout : null, d };
    }
    return mieux;
  };
  const angles = [t0 === 0 ? coin(0, 0.2) : coin(t0, 0.1), t1 === L ? coin(L, 0.2) : coin(t1, 0.1)];
  if ((t0 === 0 && !angles[0]) || (t1 === L && !angles[1])) return 'angle';
  // Un refend vient buter là, sur un mur d'un seul trait : la gaine s'y colle.
  const place = (x: WallSeg) => ((x.a.x + x.b.x) / 2 - w.a.x) * e.x + ((x.a.z + x.b.z) / 2 - w.a.z) * e.z;
  if (t0 > 0 && angles[0]) t0 = place(angles[0].x);
  if (t1 < L && angles[1]) t1 = place(angles[1].x);
  // Une niche contre l'angle allonge le mur d'à côté : même geste, dans l'autre sens. S'il passe, elle le percerait.
  if (r.avance < 0 && (garder || angles.some((a) => a && !a.bout))) return 'angle';
  for (const x of murs) {
    if (x === w || x.type !== 'wall') continue;
    for (let k = 0; k <= 10; k++) {
      const p = { x: x.a.x + ((x.b.x - x.a.x) * k) / 10 - w.a.x, z: x.a.z + ((x.b.z - x.a.z) * k) / 10 - w.a.z };
      const [t, d] = [p.x * e.x + p.z * e.z, p.x * n.x + p.z * n.z];
      // Contre l'angle, le mur d'angle est chez lui.
      if (t > t0 + (angles[0] ? 0.06 : -0.06) && t < t1 - (angles[1] ? 0.06 : -0.06) && d > 0.04 && d < av + 0.08) return 'dejaLa';
    }
  }

  // Les deux joues d'un bout de cloison, elles, sont bien ses deux faces.
  const adosse = garder && r.type !== 'refend' ? { adosse: true } : {};
  const mur = (a: Pt, b: Pt, k: string): WallSeg => ({ ...w, id: `${id}${k}`, a, b, texture: undefined, parentId: undefined, ...adosse });
  const morceaux: WallSeg[] = garder ? [w] : [];
  if (!garder && t0 > 0.02) morceaux.push({ ...w, b: P(t0, 0) });
  if (!garder && t1 < L - 0.02) morceaux.push({ ...w, a: P(t1, 0) });
  // Le plus long garde son nom : ses baies et ses photos le suivent.
  morceaux.sort((p, q) => long(q) - long(p)).forEach((x, i) => { if (i > 0) x.id = `${id}s`; });
  const autour = murs.filter((x) => x !== w).map((x) => {
    const a = garder ? -1 : angles.findIndex((c) => c?.x === x);
    const bout = angles[a]?.bout;
    return bout ? { ...x, [bout]: P(a === 0 ? t0 : t1, av) } : x;
  });
  return {
    murs: [
      ...autour, ...morceaux, mur(P(t0, av), P(t1, av), 'f'),
      ...(angles[0] ? [] : [mur(P(t0, 0), P(t0, av), 'g')]),
      ...(angles[1] ? [] : [mur(P(t1, av), P(t1, 0), 'd')]),
    ],
    prise: (t1 - t0) * r.avance,
  };
}

/**
 * `pieces` : la surface de chaque pièce que ces murs referment, par le même
 * chemin que le plan. Sans pièce fermée, on n'a pas de quoi vérifier : rien.
 */
type Pieces = (murs: WallSeg[]) => number[];
export const poserLesRetours = (segments: readonly WallSeg[], lus: readonly RetourDuMur[] | undefined, pieces: Pieces): RetoursPoses =>
  dunTrait(poserParEtapes(segments, lus, pieces));

/** Ce que le plan en trace : rien, tant que l'interrupteur est éteint. */
export const tracerLesRetours = (segments: WallSeg[], lus: readonly RetourDuMur[] | undefined, pieces: Pieces): WallSeg[] =>
{
  const vus = RETOURS_LUS.coulissants ? marquerLesCoulissants(segments, lus) : segments;
  return RETOURS_LUS.tracer ? poserLesRetours(vus, lus, pieces).murs : vus;
};

/**
 * LA PORTE QU'ON A VUE COULISSER : RoomPlan dit « porte » et une largeur, le
 * LiDAR a vu ses panneaux sur deux rails. Elle garde sa place ; ce qu'elle
 * devient se décide une fois les pièces connues (`coulissantesDoubles`). Une
 * façade où RoomPlan n'a pas vu de porte, ou un bout seulement, se compte et ne
 * se dessine pas : le mur serait à percer sans lui.
 */
export function marquerLesCoulissants(segments: WallSeg[], lus: readonly RetourDuMur[] | undefined): WallSeg[] {
  const facades = (lus ?? []).flatMap((m) => (m.place ? (m.facades ?? []).map((f) => ({ f, m, place: m.place! })) : []));
  if (facades.length === 0) return segments;
  return segments.map((o) => {
    if (o.type !== 'door' || o.choisie || o.garage || o.modele) return o;
    const sienne = facades.find(({ f, m, place: [cx, cz, ux, uz] }) => {
      const t = (p: Pt) => (p.x - cx) * ux + (p.z - cz) * uz + m.longueur / 2;
      const loin = (p: Pt) => Math.abs((p.z - cz) * ux - (p.x - cx) * uz);
      const [p, q] = [t(o.a), t(o.b)].sort((x, y) => x - y);
      return Math.max(loin(o.a), loin(o.b)) < 0.2 && Math.abs(p - f.de) < 0.2 && Math.abs(q - f.a) < 0.2;
    });
    return sienne ? { ...o, glisse: sienne.f.panneaux } : o;
  });
}

/**
 * La surface a-t-elle bougé de ce qu'il prend ? Un peu plus, dans l'axe d'une
 * cloison épaisse ; jamais moins de la moitié : c'est la voisine qui l'aurait pris.
 * Un bout de cloison, lui, devient UN trait et son épaisseur : il ne prend rien.
 */
const bouge = (ecart: number, prise: number, refend: boolean) => {
  const [p, de] = [Math.abs(prise), ecart * Math.sign(prise)];
  return de < 0.06 + 0.25 * p && de > -(refend ? p + 0.06 : Math.min(0.06 + 0.25 * p, 0.5 * p));
};

export function* poserParEtapes(segments: readonly WallSeg[], lus: readonly RetourDuMur[] | undefined, pieces: Pieces): ParEtapes<RetoursPoses> {
  let murs = segments.filter((s) => s.type === 'wall');
  const out: RetoursPoses = { murs: [...segments], poses: 0, ecartes: {} };
  const tous = (lus ?? []).flatMap((m) => m.retours.map((r, i) => ({ m, r, id: `${m.mur}-r${i}` })));
  if (tous.length === 0) return out;
  const somme = (xs: number[]) => xs.reduce((t, x) => t + x, 0);
  let avant = pieces(murs);
  yield;
  // Le plus avancé d'abord : la gaine d'angle, lue sur ses deux murs, se pose une fois.
  for (const { m, r, id } of tous.sort((p, q) => Math.abs(q.r.avance) - Math.abs(p.r.avance))) {
    let raison: Ecarte | null = null;
    for (const garder of [false, true]) {
      const essai = poser(murs, m, r, id, garder);
      if (typeof essai === 'string') {
        raison ??= essai;
        break;
      }
      const apres = pieces(essai.murs);
      const ecart = somme(avant) - somme(apres) - essai.prise;
      if (avant.length > 0 && apres.length === avant.length && bouge(ecart, essai.prise, r.type === 'refend')) {
        murs = essai.murs;
        avant = apres;
        out.poses++;
        raison = null;
        break;
      }
      raison = 'contour';
      yield;
    }
    if (raison) out.ecartes[raison] = (out.ecartes[raison] ?? 0) + 1;
    yield;
  }
  if (out.poses > 0) out.murs = [...murs, ...segments.filter((s) => s.type !== 'wall')];
  return out;
}
