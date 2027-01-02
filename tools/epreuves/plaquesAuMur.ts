/**
 * OÙ UNE PLAQUE N'A PAS LE DROIT D'ÊTRE — relu ici sans passer par la règle de
 * l'app (`geometry/murPlein`) : le vide d'une ouverture, et le côté où une porte à
 * galandage se range, du sol au linteau.
 */
import { FIXTURES, faceX, wallFace, type Fixture } from '../../src/geometry/electrical';
import { niveauDe, segLength, solDesMurs, wallQuadsOf, type WallSeg } from '../../src/geometry/floorplan';
import { aDeuxVantaux } from '../../src/geometry/modelesOuvertures';

interface Plan {
  walls: WallSeg[];
  openings: WallSeg[];
}

export const faceDe = (walls: WallSeg[], f: Pick<Fixture, 'wallId' | 'side'>) => wallFace(walls.find((w) => w.id === f.wallId)!, wallQuadsOf(walls).get(f.wallId), f.side);

/** Cette ouverture est percée dans ce mur, et pas dans celui d'à côté. */
export const percee = (o: WallSeg, w: WallSeg): boolean => {
  const L = segLength(w);
  const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
  const hors = (p: { x: number; z: number }) => Math.abs((p.x - w.a.x) * u.z - (p.z - w.a.z) * u.x);
  const t = (((o.a.x + o.b.x) / 2 - w.a.x) * u.x + ((o.a.z + o.b.z) / 2 - w.a.z) * u.z);
  return niveauDe(o) === niveauDe(w) && hors(o.a) < 0.2 && hors(o.b) < 0.2 && t > 0 && t < L;
};

/** Une porte, un passage, une porte-fenêtre : on y marche, il n'y a pas d'allège. */
export const auSol = (o: WallSeg, sol: number): boolean => o.type !== 'window' || o.yCenter - o.height / 2 - sol < 0.15 || /^(portefenetre|baie)/.test(o.modele ?? '');

/** Les appareils mal posés : dans le vide, sous une porte, dans un caisson, ou hors du mur. */
export function malPoses({ walls, openings }: Plan, fixtures: readonly Fixture[]): string[] {
  const sols = new Map<number, number>();
  return fixtures.flatMap((f) => {
    const w = walls.find((x) => x.id === f.wallId)!;
    const n = niveauDe(w);
    if (!sols.has(n)) sols.set(n, solDesMurs(walls.filter((x) => niveauDe(x) === n)));
    const sol = sols.get(n)!;
    const face = faceDe(walls, f);
    const x = faceX(face, f.along);
    const { w: l, h } = FIXTURES[f.kind];
    const t = (p: { x: number; z: number }) => (p.x - face.A.x) * face.ux + (p.z - face.A.z) * face.uz;
    const croise = (x0: number, x1: number, y0: number, y1: number) => x + l / 2 > Math.min(x0, x1) + 1e-3 && x - l / 2 < Math.max(x0, x1) - 1e-3 && f.height + h / 2 > y0 + 1e-3 && f.height - h / 2 < y1 - 1e-3;
    const out: string[] = [];
    if (x - l / 2 < -0.01 || x + l / 2 > face.len + 0.01) out.push(`${f.kind} hors du mur`);
    for (const o of openings.filter((q) => percee(q, w) || (q.modele === 'galandage' && niveauDe(q) === n))) {
      const haut = o.yCenter + o.height / 2 - sol;
      if (percee(o, w) && croise(t(o.a), t(o.b), auSol(o, sol) ? 0 : o.yCenter - o.height / 2 - sol, haut)) out.push(`${f.kind} dans ${o.modele ?? o.type}`);
      // Le caisson : toute la largeur du vantail, du sol au linteau, dans le prolongement de la porte.
      if (o.modele !== 'galandage' || Math.abs((o.a.x - face.A.x) * face.nx + (o.a.z - face.A.z) * face.nz) > 0.3 || Math.abs((o.b.x - face.A.x) * face.nx + (o.b.z - face.A.z) * face.nz) > 0.3) continue;
      const v = { x: o.b.x - o.a.x, z: o.b.z - o.a.z };
      const k = aDeuxVantaux(o) ? 0.5 : 1;
      const aCote = (p: { x: number; z: number }, s: number) => t({ x: p.x + v.x * k * s, z: p.z + v.z * k * s });
      const cotes = [...(k < 1 || o.pivot !== 'b' ? [[t(o.a), aCote(o.a, -1)]] : []), ...(k < 1 || o.pivot === 'b' ? [[t(o.b), aCote(o.b, 1)]] : [])];
      if (cotes.some(([x0, x1]) => croise(x0, x1, 0, haut))) out.push(`${f.kind} dans le caisson`);
    }
    return out;
  });
}
