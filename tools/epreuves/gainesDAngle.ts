/**
 * LA GAINE D'ANGLE, LUE JUSTE, DANS UN LOGEMENT ENTIER : arrive-t-elle au plan ?
 *
 * Seule dans sa pièce, elle se posait 32 fois sur 32 ; à quatre pièces, 10 sur
 * 32 : l'autre face de la cloison part du même coin, et une cloison rendue d'un
 * seul trait borde aussi la voisine. Le lecteur est supposé juste ici.
 */
import type { RetourDuMur } from 'react-native-room-scan';
import { segLength, toSegment, type WallSeg } from '../../src/geometry/floorplan';
import { logement, type PLAGES } from './logements';
import type { hasard } from './scenesDuScan';

export interface GaineDAngle {
  segments: WallSeg[];
  /** Lue sur le mur qu'elle longe, puis sur le mur d'angle. */
  lus: RetourDuMur[];
  /** Ce qu'elle prend au sol (m²), et la surface des cinq pièces sans elle. */
  prise: number;
}

/** Une gaine de 30 à 60 cm sur 12 à 35, dans un angle tiré au sort de la pièce `k` ; null si une baie est dessus. */
export function gaineDAngle(h: ReturnType<typeof hasard>, k: number, plages: Partial<typeof PLAGES> = {}): GaineDAngle | null {
  const l = logement(h, 'rien', plages);
  const segments = l.surfaces.map((s) => toSegment(s));
  const c = l.pieces[k];
  const i = Math.floor(h.nu() * 4);
  const [A, B, Z] = [c[i], c[(i + 1) % 4], c[(i + 3) % 4]];
  const vers = (p: number[], q: number[]) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / d, (q[1] - p[1]) / d]; };
  const [u, v] = [vers(A, B), vers(A, Z)];
  const [large, avance] = [h.entre(0.3, 0.6), h.entre(0.12, 0.35)];
  const dedans = (p: { x: number; z: number }) => {
    const [x, y] = [p.x - A[0], p.z - A[1]];
    return [x * u[0] + y * u[1], x * v[0] + y * v[1]];
  };
  for (const o of segments) {
    if (o.type === 'wall') continue;
    const [p, q] = [dedans(o.a), dedans(o.b)];
    const pris = (s: 0 | 1, long: number) => Math.min(p[s], q[s]) < long + 0.1 && Math.max(p[s], q[s]) > -0.1;
    if (pris(0, large) && pris(1, avance)) return null;
  }
  /** Lue sur le mur qui part du coin `A` le long de `e`, vers la pièce `n`. */
  const lire = (e: number[], n: number[], long: number, de: number): RetourDuMur | null => {
    let mieux: { w: WallSeg; d: number } | null = null;
    for (const w of segments) {
      if (w.type !== 'wall') continue;
      const m = { x: A[0] + (e[0] * long) / 2 - w.a.x, z: A[1] + (e[1] * long) / 2 - w.a.z };
      const L = segLength(w);
      const f = [(w.b.x - w.a.x) / L, (w.b.z - w.a.z) / L];
      const [t, d] = [m.x * f[0] + m.z * f[1], Math.abs(m.x * f[1] - m.z * f[0])];
      if (Math.abs(f[0] * e[0] + f[1] * e[1]) < 0.95 || t < 0 || t > L || d > 0.12) continue;
      // La face de cette pièce-là, quand la cloison en a deux.
      const sienne = d + (plages.unTrait || w.id[7] === String(k) ? 0 : 1);
      if (!mieux || sienne < mieux.d) mieux = { w, d: sienne };
    }
    if (!mieux) return null;
    const { w } = mieux;
    const L = segLength(w);
    const f = [(w.b.x - w.a.x) / L, (w.b.z - w.a.z) / L];
    const t = (s: number) => (A[0] + e[0] * s - w.a.x) * f[0] + (A[1] + e[1] * s - w.a.z) * f[1];
    const [x, y] = [t(0), t(long)].sort((p, q) => p - q);
    return {
      mur: w.id, etat: 'retour', vu: 1, longueur: L, cote: Math.sign(n[1] * f[0] - n[0] * f[1]), place: [(w.a.x + w.b.x) / 2, (w.a.z + w.b.z) / 2, f[0], f[1]],
      retours: [{ type: 'saillie', de: Math.max(0, x), a: Math.min(L, y), avance: de }], doutes: [],
    };
  };
  const lus = [lire(u, v, large, avance), lire(v, u, avance, large)];
  return lus[0] && lus[1] ? { segments, lus: lus as RetourDuMur[], prise: large * avance } : null;
}
