/** Ce que les deux dessins du banc partagent. */
import type { FixtureKind } from '../../src/geometry/electrical';
import type { WallSeg } from '../../src/geometry/floorplan';
import type { PlanDuBanc } from './logements';

export const f = (n: number) => n.toFixed(1);
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
export const COULEUR: Partial<Record<FixtureKind, string>> = { prise: '#D9480F', prise20: '#C2255C', prise32: '#7A0E3E', rj45: '#1C7ED6', tv: '#5F3DC4', inter: '#2F9E44', va: '#2F9E44', volet: '#0B7285', tableau: '#212529', sortieCable: '#C2255C' };

interface Repere { u: { x: number; z: number }; n: { x: number; z: number }; L: number }
export function repere(w: WallSeg, side: 1 | -1): Repere {
  const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) || 1;
  const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
  return { u, n: { x: -u.z * side, z: u.x * side }, L };
}

export function coins(o: PlanDuBanc['objects'][number]) {
  const yaw = Math.atan2(o.transform[2], o.transform[0]);
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: o.transform[12] + (c * a * o.width - s * b * o.depth) / 2, z: o.transform[14] + (s * a * o.width + c * b * o.depth) / 2 }));
}

/** Un intervalle qui recouvre vraiment [0, L]. */
export const estOuvert = (t: number[], L: number): boolean => Math.min(...t) < L - 0.02 && Math.max(...t) > 0.02;
