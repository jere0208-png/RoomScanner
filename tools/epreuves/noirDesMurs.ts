/**
 * LE NOIR DES MURS, CONTRÔLÉ SANS LE MOTEUR QUI LE DESSINE.
 *
 * Il ne sait rien de `region()` ni de ses contours : il pose des points dans
 * l'épaisseur de chaque mur et demande à la seule règle du remplissage (le
 * pair-impair, celle de l'écran et du PDF) s'ils sont noirs ; puis l'inverse,
 * une grille sur tout le plan : rien de noir loin d'un mur, ni dans une pièce.
 */
import { epaisseurDe, estGardeCorps, jonctionsDeMurs, pointOnSeg, roomParts, wallQuadsOf, type Pt, type RoomShape, type WallSeg } from '../../src/geometry/floorplan';

export interface PlanNoirci {
  walls: WallSeg[];
  openings: WallSeg[];
  rooms?: RoomShape[];
}

/** Le remplissage, tel que le fait l'écran : combien de bords à droite du point, pair ou impair. */
export function estNoir(p: Pt, contours: readonly (readonly Pt[])[]): boolean {
  let n = 0;
  for (const c of contours)
    for (let i = 0; i < c.length; i++) {
      const [a, b] = [c[i], c[(i + 1) % c.length]];
      if (a.z > p.z !== b.z > p.z && p.x < a.x + ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z)) n++;
    }
  return n % 2 === 1;
}

const FACADE = 0.1;
const entre = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
const dans = (p: Pt, c: readonly Pt[]) => c.length > 2 && estNoir(p, [c]);

/** Les mètres de mur absents, et les points noirs qui n'ont rien à faire là. `seuls` : une partie du plan, dans le plan entier. */
export function controlerLeNoir({ walls, openings, rooms }: PlanNoirci, contours: readonly (readonly Pt[])[], pas = 0.07, seuls?: ReadonlySet<string>) {
  const murs = walls.filter((w) => (!seuls || seuls.has(w.id)) && !estGardeCorps(w) && Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) > 0.02);
  const quads = wallQuadsOf(walls);
  const large = Math.max(0.14, ...murs.map(epaisseurDe));
  const dansUneBaie = (p: Pt) =>
    openings.some((o) => {
      const l = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z) || 1;
      const u = { x: (o.b.x - o.a.x) / l, z: (o.b.z - o.a.z) / l };
      const t = (p.x - o.a.x) * u.x + (p.z - o.a.z) * u.z;
      return t > -0.01 && t < l + 0.01 && Math.abs((p.x - o.a.x) * u.z - (p.z - o.a.z) * u.x) < large + FACADE + 0.05;
    });
  /*
    Au pied d'un garde-corps, le mur s'arrête net : la pointe d'onglet, au-delà
    de son bout (une demi-épaisseur), appartiendrait au mur d'en face, et il n'y
    en a pas. Regardé en plan et en 3D le 02/01/2027 : le garde-corps part de ce bout.
  */
  const gardes = walls.filter(estGardeCorps);
  const auPiedDUneGarde = (w: WallSeg, p: Pt) =>
    [[w.a, w.b], [w.b, w.a]].some(([bout, autre]) => {
      const l = Math.hypot(autre.x - bout.x, autre.z - bout.z);
      const auDela = ((p.x - bout.x) * (bout.x - autre.x) + (p.z - bout.z) * (bout.z - autre.z)) / l;
      return auDela > 0 && auDela < epaisseurDe(w) / 2 + 1e-6 && gardes.some((g) => pointOnSeg(bout, g.a, g.b).dist < 0.01);
    });
  const absents = new Map<string, number>();
  for (const w of murs) {
    const q = quads.get(w.id);
    if (!q) continue;
    const l = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
    const n = Math.max(2, Math.ceil(l / pas));
    for (let i = 0; i < n; i++)
      for (const v of [0.08, 0.5, 0.92]) {
        const t = (i + 0.5) / n;
        const p = entre(entre(q.a1, q.b1, t), entre(q.a2, q.b2, t), v);
        if (!dansUneBaie(p) && !estNoir(p, contours) && !auPiedDUneGarde(w, p)) absents.set(w.id, (absents.get(w.id) ?? 0) + l / n / 3);
      }
  }
  // Une pièce dont les murs ne se touchent plus n'a pas de bord sûr : sans pièce, un mur a deux dehors.
  const pieces = roomParts(walls, rooms as never).flatMap((r) => (r.surface?.exact ? [r.surface.pts as Pt[]] : []));
  const corps = [...[...quads.values()].map((q) => [q.a1, q.b1, q.b2, q.a2]), ...jonctionsDeMurs(walls, undefined, quads)];
  const tout = contours.flat();
  const enTrop: Pt[] = [];
  const [x0, x1, z0, z1] = [Math.min(...tout.map((p) => p.x)), Math.max(...tout.map((p) => p.x)), Math.min(...tout.map((p) => p.z)), Math.max(...tout.map((p) => p.z))];
  for (let x = x0 + 0.0131; x < x1; x += pas)
    for (let z = z0 + 0.0117; z < z1; z += pas) {
      const p = { x, z };
      if (!estNoir(p, contours)) continue;
      const loin = Math.min(...murs.map((w) => pointOnSeg(p, w.a, w.b).dist));
      // Au droit d'un coin, la façade va jusqu'à la pointe de l'onglet : deux fois l'épaisseur à soixante degrés.
      if (loin > (large + FACADE) * 2) enTrop.push(p);
      else if (loin > large / 2 + 0.02 && pieces.some((c) => dans(p, c) && !c.some((a, i) => pointOnSeg(p, a, c[(i + 1) % c.length]).dist < 0.02)) && !corps.some((c) => dans(p, c))) enTrop.push(p);
    }
  return { absents, metres: [...absents.values()].reduce((s, m) => s + m, 0), enTrop };
}
