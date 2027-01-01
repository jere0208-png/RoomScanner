/**
 * LES MURS POSÉS L'UN SUR L'AUTRE, vus sans rien demander au code qu'on essaie :
 * même étage, même direction, et sur toute leur part commune les deux axes à
 * moins de huit centimètres. Un doublage de cinq collé à une face est à 9,5.
 */
import { niveauDe, segLength, type Pt, type WallSeg } from '../../src/geometry/floorplan';

export function superposes(walls: readonly WallSeg[], loin = 0.08, commun = 0.05, sinus = 0.2): string[] {
  const murs = walls.filter((w) => w.type === 'wall');
  const out: string[] = [];
  for (let i = 0; i < murs.length; i++) {
    for (let k = 0; k < murs.length; k++) {
      const [e, n] = [murs[i], murs[k]];
      // Une seule fois par paire : le plus long sert de règle.
      if (i === k || niveauDe(e) !== niveauDe(n) || segLength(e) < segLength(n) || (segLength(e) === segLength(n) && i > k)) continue;
      const L = segLength(e);
      if (L < 1e-6) continue;
      const u = { x: (e.b.x - e.a.x) / L, z: (e.b.z - e.a.z) / L };
      const s = (p: Pt) => (p.x - e.a.x) * u.x + (p.z - e.a.z) * u.z;
      const d = (p: Pt) => (p.z - e.a.z) * u.x - (p.x - e.a.x) * u.z;
      const [s0, s1] = [s(n.a), s(n.b)];
      const long = Math.abs(s1 - s0);
      if (long < 1e-6 || Math.abs(d(n.b) - d(n.a)) > sinus * segLength(n)) continue;
      const [lo, hi] = [Math.max(0, Math.min(s0, s1)), Math.min(L, Math.max(s0, s1))];
      if (hi - lo < commun) continue;
      const en = (x: number) => Math.abs(d(n.a) + ((d(n.b) - d(n.a)) * (x - s0)) / (s1 - s0));
      if (Math.max(en(lo), en(hi)) < loin) out.push(`${e.id} et ${n.id} sur ${(hi - lo).toFixed(2)} m`);
    }
  }
  return out;
}
