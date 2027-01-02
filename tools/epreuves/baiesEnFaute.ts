/**
 * LES PORTES ET FENÊTRES DE TRAVERS D'UN PLAN : l'une sur l'autre, dans un mur
 * qui arrive de côté, ou hors de tout mur. Écrit sans les règles de l'app, pour
 * ne pas lui donner raison d'avance.
 */
import { pointInPolygon } from '../../src/geometry/appearance';
import { niveauDe, pointOnSeg, segLength, wallQuadsOf, type Pt, type WallSeg } from '../../src/geometry/floorplan';

export function baiesEnFaute(walls: readonly WallSeg[], openings: readonly WallSeg[]): string[] {
  const mal: string[] = [];
  const nom = (o: WallSeg) => o.id;
  const murs = walls.filter((w) => w.type === 'wall');
  const bandes = wallQuadsOf(murs);
  openings.forEach((o, i) => {
    const l = segLength(o);
    if (l < 0.3) mal.push(`${nom(o)} écrasée`);
    const u = { x: (o.b.x - o.a.x) / (l || 1), z: (o.b.z - o.a.z) / (l || 1) };
    const t = (p: Pt) => (p.x - o.a.x) * u.x + (p.z - o.a.z) * u.z;
    const hors = (p: Pt) => Math.abs((p.x - o.a.x) * u.z - (p.z - o.a.z) * u.x);
    const commun = (p: Pt, q: Pt) => Math.min(l, Math.max(t(p), t(q))) - Math.max(0, Math.min(t(p), t(q)));
    for (const v of openings.slice(i + 1))
      if (niveauDe(v) === niveauDe(o) && hors(v.a) < 0.15 && hors(v.b) < 0.15 && commun(v.a, v.b) > 0.005 && Math.min(o.yCenter + o.height / 2, v.yCenter + v.height / 2) > Math.max(o.yCenter - o.height / 2, v.yCenter - v.height / 2) + 0.01)
        mal.push(`${nom(o)} sur ${nom(v)}`);
    const ici = murs.filter((w) => niveauDe(w) === niveauDe(o));
    if (![0, 0.25, 0.5, 0.75, 1].every((k) => ici.some((w) => pointOnSeg({ x: o.a.x + (o.b.x - o.a.x) * k, z: o.a.z + (o.b.z - o.a.z) * k }, w.a, w.b).dist < 0.12))) mal.push(`${nom(o)} hors du mur`);
    // Un mur de travers, tel qu'il est dessiné : sa bande passe à l'endroit de la baie, de plus d'un centimètre.
    for (const w of ici) {
      const L = segLength(w);
      const q = bandes.get(w.id);
      if (!q || L < 0.05 || Math.abs((w.b.x - w.a.x) * u.x + (w.b.z - w.a.z) * u.z) > 0.6 * L) continue;
      const bord = [q.a1, q.b1, q.b2, q.a2];
      const pas = Math.max(0, l - 0.02) / 60;
      const dedans = Array.from({ length: 61 }, (_, k) => 0.01 + pas * k).some((k) => pointInPolygon({ x: o.a.x + u.x * k, z: o.a.z + u.z * k }, bord));
      if (dedans) mal.push(`${nom(o)} dans ${w.id}`);
    }
  });
  return [...new Set(mal)];
}
