/**
 * LE DRESSING MOINS PROFOND QUE SA VOISINE — un doublage de 12 cm sur la façade,
 * dans le dressing seulement. Le séjour tourne autour, la chambre va plus loin :
 * au fond, personne en vis-à-vis, et la règle de la façade décalée ne disait
 * rien (contre-expert du scan : aucun plan changé sur 4 000).
 */
import { detectRooms, piecesSansNom, type WallSeg } from '../src/geometry/floorplan';
import { releveSoude } from '../src/geometry/logique';

type P = [number, number];
const boite = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const aire = (c: P[]) => Math.abs(c.reduce((t, p, i) => { const q = c[(i + 1) % c.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

const E = 0.08;
/** Séjour en L autour du dressing, chambre à droite. `s` : la façade du dressing ; `glisse` : la pièce entière. */
function logement(fond: number, s: number, glisse = 0): { pieces: P[][]; relevees: P[][] } {
  const [x0, x1, c] = [4, 5.6, 3.6];
  const z = fond;
  const sejour: P[] = [[0, 0], [x0 - E, 0], [x0 - E, z + E], [x1, z + E], [x1, c], [0, c]];
  const pieces = [sejour, boite(x0, s, x1, z), boite(x1 + E, 0, x1 + E + 3, c)];
  return { pieces, relevees: pieces.map((p, i) => (i === 1 ? p.map(([x, y]): P => [x, y + glisse]) : p)) };
}
function lire(relevees: P[][], fond: number) {
  let n = 0;
  const ecart = () => (((++n * 7) % 13) / 6 - 1) * 0.006;
  const murs = relevees.flatMap((c, k) =>
    c.map((p, i): WallSeg => {
      const q = c[(i + 1) % c.length];
      return { id: `w${k}-${i}`, type: 'wall', a: { x: p[0] + ecart(), z: p[1] + ecart() }, b: { x: q[0] + ecart(), z: q[1] + ecart() }, height: 2.5, yCenter: 0 };
    }),
  );
  const porte: WallSeg = { id: 'porte', type: 'door', a: { x: 4.2, z: fond + E / 2 }, b: { x: 5, z: fond + E / 2 }, height: 2.04, yCenter: -0.23 };
  const { walls, openings } = releveSoude(murs, [porte]);
  const pieces = piecesSansNom(walls, detectRooms(walls, undefined, openings).map((p, i) => ({ id: `${i}`, name: '', wallIds: p.wallIds })));
  return {
    surfaces: pieces.map((p) => (p.surface?.exact ? p.surface.area : 0)).sort((a, b) => a - b),
    joues: walls.filter((w) => Math.hypot(w.a.x - w.b.x, w.a.z - w.b.z) < 0.3).length,
  };
}

describe('le dressing ou le placard moins profond que la pièce d’à côté', () => {
  it.each([[1.7, 0.12], [1.7, -0.12], [1.7, 0.15], [0.6, 0.12], [0.6, -0.12]])('profond de %s m, façade décalée de %s m : chaque pièce à son contour', (fond, s) => {
    const { pieces, relevees } = logement(fond, s);
    const lu = lire(relevees, fond);
    const vraies = pieces.map(aire).sort((a, b) => a - b);
    expect(lu.surfaces).toHaveLength(3);
    lu.surfaces.forEach((x, i) => expect(Math.abs(x - vraies[i])).toBeLessThan(0.1));
    expect(lu.joues).toBe(2);
  });
  it('sans décalage, ou de 5 cm : aucun décroché', () => {
    for (const fond of [0.6, 1.7]) for (const s of [0, 0.05, -0.05]) expect(lire(logement(fond, s).relevees, fond).joues).toBe(0);
  });
  it('le dressing a glissé d’un bloc : la cloison du fond le dit, aucun décroché', () => {
    for (const g of [0.06, -0.06, 0.12]) {
      const lu = lire(logement(1.7, 0, g).relevees, 1.7);
      expect(lu.joues).toBe(0);
      expect(lu.surfaces).toHaveLength(3);
    }
  });
});
