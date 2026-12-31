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
 */
export const RETOURS_LUS = { tracer: false };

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

/** Un seul retour, posé ; ou pourquoi il ne peut pas l'être. `prise` : la surface qu'il retire (m²). */
function poser(murs: readonly WallSeg[], m: RetourDuMur, r: RetourDuMur['retours'][number], id: string): { murs: WallSeg[]; prise: number } | Ecarte {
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
  const [t0, t1] = [hote.t0 < 0.1 ? 0 : hote.t0, hote.t1 > L - 0.1 ? L : hote.t1];
  if (t1 - t0 > L - 0.1) return 'place';
  const P = (t: number, d: number): Pt => ({ x: w.a.x + e.x * t + n.x * d, z: w.a.z + e.z * t + n.z * d });
  const coin = (t: number) => {
    const c = P(t, 0);
    return murs.flatMap((x) => {
      if (x === w || x.type !== 'wall') return [];
      const lx = long(x);
      const bout = (['a', 'b'] as const).find((k) => Math.hypot(x[k].x - c.x, x[k].z - c.z) < 0.2);
      return bout && lx > av + 0.15 && Math.abs(((x.b.x - x.a.x) * e.x + (x.b.z - x.a.z) * e.z) / lx) < 0.1 ? [{ x, bout }] : [];
    });
  };
  const angles = [t0 === 0 ? coin(0) : null, t1 === L ? coin(L) : null];
  // Une niche contre l'angle allongerait le mur d'à côté : même geste, dans l'autre sens.
  if (angles.some((a) => a && a.length !== 1)) return 'angle';
  const touches = new Set(angles.flatMap((a) => (a ? [a[0].x] : [])));
  for (const x of murs) {
    if (x === w || x.type !== 'wall' || touches.has(x)) continue;
    for (let k = 0; k <= 10; k++) {
      const p = { x: x.a.x + ((x.b.x - x.a.x) * k) / 10 - w.a.x, z: x.a.z + ((x.b.z - x.a.z) * k) / 10 - w.a.z };
      const [t, d] = [p.x * e.x + p.z * e.z, p.x * n.x + p.z * n.z];
      if (t > t0 - 0.06 && t < t1 + 0.06 && d > 0.04 && d < av + 0.08) return 'dejaLa';
    }
  }

  const mur = (a: Pt, b: Pt, k: string): WallSeg => ({ ...w, id: `${id}${k}`, a, b, texture: undefined, parentId: undefined });
  const morceaux: WallSeg[] = [];
  if (t0 > 0.02) morceaux.push({ ...w, b: P(t0, 0) });
  if (t1 < L - 0.02) morceaux.push({ ...w, a: P(t1, 0) });
  // Le plus long garde son nom : ses baies et ses photos le suivent.
  morceaux.sort((p, q) => long(q) - long(p)).forEach((x, i) => { if (i > 0) x.id = `${id}s`; });
  const autour = murs.filter((x) => x !== w).map((x) => {
    const a = angles.findIndex((c) => c?.[0].x === x);
    return a < 0 ? x : { ...x, [angles[a]![0].bout]: P(a === 0 ? t0 : t1, av) };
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
  RETOURS_LUS.tracer ? poserLesRetours(segments, lus, pieces).murs : segments;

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
    const essai = poser(murs, m, r, id);
    let raison: Ecarte | null = null;
    if (typeof essai === 'string') raison = essai;
    else {
      const apres = pieces(essai.murs);
      const ecart = somme(avant) - somme(apres) - essai.prise;
      if (avant.length > 0 && apres.length === avant.length && Math.abs(ecart) < 0.06 + 0.25 * Math.abs(essai.prise)) {
        murs = essai.murs;
        avant = apres;
        out.poses++;
      } else raison = 'contour';
    }
    if (raison) out.ecartes[raison] = (out.ecartes[raison] ?? 0) + 1;
    yield;
  }
  if (out.poses > 0) out.murs = [...murs, ...segments.filter((s) => s.type !== 'wall')];
  return out;
}
