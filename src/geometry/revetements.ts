/**
 * LA CRÉDENCE ET LA FAÏENCE — ce qui protège un mur de l'eau, et que presque
 * tout le monde a : au-dessus du plan de travail, autour de la douche et de la
 * baignoire. Personne ne les pose : elles suivent le meuble. Le déplacer les
 * déplace, l'enlever les enlève.
 *
 * Unies, sans joints : leur format n'est pas connu, on n'en invente pas.
 * Pour la carte graphique seulement, comme les plinthes (voir `plinthes`).
 */
import type { Pt } from './floorplan';
import { avance, dedans, entre, largeurDeLaBaie, lecteurDesNus, type Batis, type Intervalle, type Nu } from './plinthes';
import type { Face3D, P3 } from './scene3d';

/** Huit millimètres : un carreau et sa colle, ou un panneau. */
export const REVETEMENT_EP = 0.008;
const EP = REVETEMENT_EP;
/** Du plan de travail aux meubles hauts. */
const CREDENCE_H = 0.55;
/** Deux mètres du sol : la hauteur courante autour d'une douche ou d'une baignoire. */
const FAIENCE_H = 2;
/** Au-delà, le meuble n'est pas contre ce mur. */
const CONTRE = 0.1;

export interface MeubleRevetu {
  emprise: Pt[];
  /** `eau` : douche ou baignoire. `plan` : élément de cuisine. `cuisson` : évier ou plaque, sans quoi pas de crédence. */
  genre: 'eau' | 'plan' | 'cuisson';
  /** Le dessus du plan de travail. */
  haut: number;
}

export function facesDesRevetements(o: Batis & { meubles: MeubleRevetu[]; teinte: string }): Face3D[] {
  if (!o.meubles.some((m) => m.genre !== 'plan')) return [];
  const lire = lecteurDesNus(o);
  const faces: Face3D[] = [];
  /** Un panneau sur une face de mur, percé de ses baies. */
  const panneau = (nu: Nu, [t0, t1]: Intervalle, y0: number, y1: number, baies: { t: Intervalle; y0: number; y1: number }[]) => {
    const u = { x: (nu.q.x - nu.p.x) / nu.L, z: (nu.q.z - nu.p.z) / nu.L };
    // `plinthe` : sans arêtes à elle. Sinon, déplacer une douche referait celles de tout le bâti.
    const poser = (pts: P3[], normal: P3) =>
      faces.push({ pts, fill: o.teinte, stroke: null, shade: true, normal, plinthe: true, wallId: nu.wallId, roomSide: { x: nu.n.x, y: 0, z: nu.n.z } });
    const en = (t: number, y: number, d: number): P3 => ({ ...avance(entre(nu.p, nu.q, t), nu.n, d), y });
    const bords = [t0, t1, ...baies.flatMap((b) => b.t)].filter((t) => t >= t0 && t <= t1).sort((a, b) => a - b);
    for (let i = 1; i < bords.length; i++) {
      const [a, b] = [bords[i - 1], bords[i]];
      if ((b - a) * nu.L < 0.005) continue;
      const tm = (a + b) / 2;
      let hauteurs: Intervalle[] = [[y0, y1]];
      for (const h of baies) {
        if (tm > h.t[0] && tm < h.t[1]) hauteurs = hauteurs.flatMap(([x, y]): Intervalle[] => [[x, Math.min(y, h.y0)], [Math.max(x, h.y1), y]]);
      }
      for (const [x, y] of hauteurs) {
        if (y - x < 0.03) continue;
        poser([en(a, x, EP), en(b, x, EP), en(b, y, EP), en(a, y, EP)], { x: nu.n.x, y: 0, z: nu.n.z });
        poser([en(a, y, EP), en(b, y, EP), en(b, y, 0), en(a, y, 0)], { x: 0, y: 1, z: 0 });
      }
    }
    for (const [t, s] of [[t0, -1], [t1, 1]] as const) {
      if (baies.some((h) => t > h.t[0] - 1e-6 && t < h.t[1] + 1e-6 && h.y0 < y1 && h.y1 > y0)) continue;
      poser([en(t, y0, 0), en(t, y0, EP), en(t, y1, EP), en(t, y1, 0)], { x: u.x * s, y: 0, z: u.z * s });
    }
  };
  for (const w of o.walls) {
    const q = o.quads.get(w.id);
    if (w.type !== 'wall' || !q) continue;
    for (const [A, B] of [[q.a1, q.b1], [q.b2, q.a2]] as const) {
      const nu = lire(w.id, A, B);
      if (!nu || nu.libre.length === 0) continue;
      const [p, r] = [avance(A, nu.n, CONTRE), avance(B, nu.n, CONTRE)];
      /** Ce que ces meubles couvrent du mur, les voisins réunis. */
      const couvert = (ms: MeubleRevetu[]) => {
        const parts = ms.flatMap((m) => dedans(p, r, m.emprise).map((t) => ({ t: [...t] as Intervalle, ms: [m] })));
        parts.sort((a, b) => a.t[0] - b.t[0]);
        const out: typeof parts = [];
        for (const c of parts) {
          const avant = out[out.length - 1];
          if (avant && (c.t[0] - avant.t[1]) * nu.L < 0.05) {
            avant.t[1] = Math.max(avant.t[1], c.t[1]);
            avant.ms.push(...c.ms);
          } else out.push(c);
        }
        return out;
      };
      const baies = (o.holes.get(w.id) ?? []).map((h) => ({ t: largeurDeLaBaie(o, w, A, B, h, 0), y0: h.y0, y1: h.y1 }));
      const poser = (t: Intervalle, y0: number, y1: number) => {
        for (const [a, b] of nu.libre) {
          const c: Intervalle = [Math.max(a, t[0]), Math.min(b, t[1])];
          if ((c[1] - c[0]) * nu.L > 0.2) panneau(nu, c, y0, Math.min(y1, w.height - 0.002), baies);
        }
      };
      for (const c of couvert(o.meubles.filter((m) => m.genre === 'eau'))) poser(c.t, 0, FAIENCE_H);
      for (const c of couvert(o.meubles.filter((m) => m.genre !== 'eau'))) {
        if (!c.ms.some((m) => m.genre === 'cuisson')) continue;
        const haut = Math.min(...c.ms.map((m) => m.haut));
        poser(c.t, haut, haut + CREDENCE_H);
      }
    }
  }
  return faces;
}

/**
 * UNE PRISE SE POSE SUR LA CRÉDENCE, PAS DESSOUS : le fond de son puits est à
 * un millimètre et demi du mur, le carreau l'aurait bouchée. Rend la pose
 * avancée de l'épaisseur du panneau quand il y en a un derrière elle.
 */
export function surLeRevetement<T extends { x: number; y: number; z: number; wallId?: string; nx?: number; nz?: number }>(pose: T, panneaux: Face3D[]): T {
  const { nx = 0, nz = 0 } = pose;
  const dessous = panneaux.some((f) => {
    const [a, b, c] = f.pts;
    if (f.wallId !== pose.wallId || !f.normal || f.normal.x * nx + f.normal.z * nz < 0.99) return false;
    const l2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2;
    const t = ((pose.x - a.x) * (b.x - a.x) + (pose.z - a.z) * (b.z - a.z)) / l2;
    return t >= 0 && t <= 1 && pose.y >= a.y && pose.y <= c.y;
  });
  return dessous ? { ...pose, x: pose.x + nx * REVETEMENT_EP, z: pose.z + nz * REVETEMENT_EP } : pose;
}
