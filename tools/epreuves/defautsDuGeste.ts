/**
 * CE QU'UN GESTE A DÉFAIT, vu sans rien demander au code qu'on essaie : les portes se sondent des deux côtés, les
 * vides se cherchent en balayant le plan. Sert à la longueur d'un mur et aux « Cotes » d'une pièce.
 */
import { insidePoly, pointOnSeg, roomParts, segLength, type Pt, type RoomShape, type WallSeg } from '../../src/geometry/floorplan';
import { checkPlan } from '../../src/geometry/diagnostics';
import { superposes } from './superposes';

type Plan = { walls: WallSeg[]; rooms: (RoomShape & { name: string })[]; openings: WallSeg[] };

/** Ce qu'on voit du plan : où donne chaque porte, qui touche qui, les vides, les alertes. */
export const voirLePlan = ({ walls, rooms, openings }: Plan) => {
  const parts = roomParts(walls, rooms);
  const sols = parts.map((p) => ({ nom: rooms.find((r) => r.id === p.roomId)?.name ?? p.roomId, id: p.roomId, pts: p.surface?.pts ?? [], aire: p.surface?.area ?? 0 }));
  const ou = (p: Pt) => sols.find((s) => s.pts.length > 2 && insidePoly(p, s.pts))?.nom ?? 'dehors';
  const portes = new Map(
    openings.filter((o) => o.type !== 'window').map((o) => {
      const l = segLength(o) || 1;
      const n = { x: -(o.b.z - o.a.z) / l, z: (o.b.x - o.a.x) / l };
      const sonde = (t: number, k: number) => ou({ x: o.a.x + (o.b.x - o.a.x) * t + n.x * k, z: o.a.z + (o.b.z - o.a.z) * t + n.z * k });
      return [o.id, [0.1, 0.5, 0.9].map((t) => [sonde(t, 0.2), sonde(t, -0.2)].sort().join(' / ')).filter((x, i, l2) => l2.indexOf(x) === i).join(' puis ')] as const;
    }),
  );
  const longs = new Set(walls.filter((w) => segLength(w) > 0.02).map((w) => w.id));
  const touchent = new Set(
    rooms.flatMap((r, i) => rooms.slice(i + 1).filter((q) => r.wallIds?.some((w) => q.wallIds?.includes(w) && longs.has(w))).map((q) => [r.name, q.name].sort().join(' et '))),
  );
  /** Ce qui sépare deux pièces, en balayant tous les dix centimètres dans les deux sens : le plus large, pour chaque paire. */
  const vides = new Map<string, number>();
  for (const [k, o] of [['x', 'z'], ['z', 'x']] as const) {
    const tous = sols.flatMap((s) => s.pts.map((p) => p[o]));
    for (let v = Math.min(...tous) + 0.0513; v < Math.max(...tous); v += 0.1) {
      const bouts = sols.flatMap((s) => {
        const c = s.pts.flatMap((p, i) => {
          const q = s.pts[(i + 1) % s.pts.length];
          return p[o] < v !== q[o] < v ? [p[k] + ((q[k] - p[k]) * (v - p[o])) / (q[o] - p[o])] : [];
        }).sort((a, b) => a - b);
        return c.flatMap((x, i) => (i % 2 === 0 ? [{ nom: s.nom, de: x, a: c[i + 1] }] : []));
      }).sort((a, b) => a.de - b.de);
      let la = bouts[0];
      for (const x of bouts.slice(1)) {
        const cle = [la.nom, x.nom].sort().join(' et ');
        vides.set(cle, Math.max(vides.get(cle) ?? 0, x.de - la.a));
        if (x.a > la.a) la = x;
      }
    }
  }
  const alertes = checkPlan(walls, rooms, openings).filter((i) => i.severity === 'alerte' || i.remettre).map((i) => i.message);
  const perdues = openings.filter((o) => [o.a, o.b].some((p) => Math.min(...walls.map((w) => pointOnSeg(p, w.a, w.b).dist)) > 0.02)).map((o) => o.id);
  return { portes, touchent, vides, alertes: [...alertes, ...superposes(walls)], perdues, aires: new Map(sols.map((s) => [s.nom, s.aire])), ou: new Map(sols.map((s) => [s.nom, Math.min(...s.pts.map((p) => p.x + p.z))])) };
};

/** Ce que ce geste a défait. */
export const defauts = (avant: ReturnType<typeof voirLePlan>, apres: ReturnType<typeof voirLePlan>): string[] => {
  const mal: string[] = [];
  for (const [o, l] of avant.portes) if (apres.portes.get(o) !== l) mal.push(`porte ${l} → ${apres.portes.get(o)}`);
  // Une cour ou un décroché de façade (plus de 35 cm déjà là) peut s'élargir ; une fente ne naît pas.
  for (const [p, v] of apres.vides) if (v > (avant.vides.get(p) ?? 0) + 0.02 && (avant.vides.get(p) ?? 0) < 0.35 && (v < 1.2 || avant.touchent.has(p))) mal.push(`un vide de ${(v * 100).toFixed(0)} cm entre ${p}`);
  for (const a of apres.alertes) if (!avant.alertes.includes(a)) mal.push(a);
  for (const o of apres.perdues) if (!avant.perdues.includes(o)) mal.push(`${o} hors des murs`);
  return mal;
};
