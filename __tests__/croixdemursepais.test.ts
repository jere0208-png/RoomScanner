/**
 * DES MURS PORTEURS DE 25 CM ET PLUS — le contre-expert du scan : quatre pièces
 * autour d'une croix de murs épais, et deux pièces en diagonale n'en faisaient
 * plus qu'une (99 logements sur 100). Chaque pièce rend ses propres murs, à une
 * épaisseur de ceux de sa voisine, à quelques millimètres près.
 */
import { detectRooms, type WallSeg } from '../src/geometry/floorplan';
import { releveSoude } from '../src/geometry/logique';

type P = [number, number];
const boite = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** Les murs que RoomPlan rend, pièce par pièce : les droites justes à `mm` près. */
function murs(pieces: P[][], mm = 6, tour = 0): WallSeg[] {
  let n = 0;
  // Un écart fixe, différent à chaque bout : l'épreuve rend toujours le même plan.
  const ecart = () => (((++n * 7) % 13) / 6 - 1) * (mm / 1000);
  const pose = ([x, z]: P) => ({
    x: x * Math.cos(tour) - z * Math.sin(tour) + ecart(),
    z: x * Math.sin(tour) + z * Math.cos(tour) + ecart(),
  });
  return pieces.flatMap((c, k) =>
    c.map((p, i) => ({ id: `w${k}-${i}`, type: 'wall' as const, a: pose(p), b: pose(c[(i + 1) % c.length]), height: 2.5, yCenter: 0 })),
  );
}
const surfaces = (w: WallSeg[]) =>
  detectRooms(releveSoude(w, []).walls, undefined, []).map((r) => r.area).sort((a, b) => a - b);

const croix = (e: number, f = e) => [boite(0, 0, 4, 3.2), boite(4 + e, 0, 7 + e, 3.2), boite(0, 3.2 + f, 4, 6 + f), boite(4 + e, 3.2 + f, 7 + e, 6 + f)];

describe('des murs porteurs épais gardent leurs pièces', () => {
  it.each([0.1, 0.18, 0.22, 0.25, 0.3, 0.36, 0.42])('quatre pièces autour d’une croix de %s m', (e) => {
    for (const tour of [0, 0.4]) expect(surfaces(murs(croix(e), 6, tour))).toHaveLength(4);
  });

  it('la croix de deux épaisseurs, 22 et 32 cm', () => {
    expect(surfaces(murs(croix(0.22, 0.32)))).toHaveLength(4);
  });

  it('un salon ouvert sur la cuisine : le refend s’arrête au ras du passage, les deux chambres restent deux', () => {
    for (const e of [0.24, 0.3, 0.42]) {
      const jour: P[] = [
        [0, 0], [4, 0], [4, 0.8], [4 + e, 0.8], [4 + e, 0], [7 + e, 0],
        [7 + e, 3.2], [4 + e, 3.2], [4 + e, 2.4], [4, 2.4], [4, 3.2], [0, 3.2],
      ];
      const s = surfaces(murs([jour, boite(0, 3.2 + e, 4, 6 + e), boite(4 + e, 3.2 + e, 7 + e, 6 + e)]));
      expect(s).toHaveLength(3);
      // Et le séjour reste ouvert sur la cuisine : une seule pièce, la plus grande.
      expect(s[2]).toBeGreaterThan(20);
    }
  });

  it('un vrai passage de 80 cm au bout d’une cloison reste un passage', () => {
    // Le mur d'en travers s'arrête de part et d'autre d'un passage : ce n'est pas une épaisseur.
    const L = (id: string, a: P, b: P): WallSeg => ({ id, type: 'wall', a: { x: a[0], z: a[1] }, b: { x: b[0], z: b[1] }, height: 2.5, yCenter: 0 });
    const w = [
      L('n', [0, 0], [7, 0]), L('e', [7, 0], [7, 6]), L('s', [7, 6], [0, 6]), L('o', [0, 6], [0, 0]),
      L('g', [0, 3], [3.1, 3]), L('d', [7, 3], [3.9, 3]),
    ];
    expect(surfaces(w)).toHaveLength(1);
  });

  it('un T, un L et un couloir étroit entre deux murs épais ne perdent ni ne gagnent de pièce', () => {
    for (const e of [0.12, 0.25, 0.35]) {
      expect(surfaces(murs([boite(0, 0, 4, 3), boite(4 + e, 0, 7 + e, 3), boite(0, 3 + e, 7 + e, 6 + e)]))).toHaveLength(3);
      const enL: P[] = [[0, 0], [7 + e, 0], [7 + e, 3], [4, 3], [4, 6 + e], [0, 6 + e]];
      expect(surfaces(murs([enL, boite(4 + e, 3 + e, 7 + e, 6 + e)]))).toHaveLength(2);
      const h = 3 + e + 0.9 + e;
      expect(
        surfaces(murs([boite(0, 0, 4, 3), boite(4 + e, 0, 7 + e, 3), boite(0, 3 + e, 7 + e, 3.9 + e), boite(0, h, 4, h + 3), boite(4 + e, h, 7 + e, h + 3)])),
      ).toHaveLength(5);
    }
  });

  it('une baïonnette de 12 à 20 cm dans un refend de 38 : quatre pièces, et le refend ne penche pas', () => {
    const e = 0.38;
    for (const s of [0.12, 0.16, 0.2]) {
      const w = murs([boite(0, 0, 4, 3.2), boite(4 + e, 0, 7.5 + e, 3.2), boite(0, 3.2 + e, 4 + s, 6 + e), boite(4 + s + e, 3.2 + e, 7.5 + e, 6 + e)]);
      expect(surfaces(w)).toHaveLength(4);
      const haut = releveSoude(w, []).walls.filter((x) => x.epaisseur && Math.max(x.a.z, x.b.z) < 3.6 && Math.abs(x.a.z - x.b.z) > 2);
      expect(haut).toHaveLength(1);
      expect(Math.abs(haut[0].a.x - haut[0].b.x)).toBeLessThan(0.05);
    }
  });

  /*
    LE REFEND DÉPASSÉ PAR UNE PIÈCE — le contre-expert du scan : une pièce au-dessus
    d'un refend épais, deux au-dessous, et la seconde va plus loin que son bout. Sa
    façade restait à part, la cloison avec elle, et la première n'avait plus de coin.
  */
  const depasse = (e: number, derive: number, b0: number, L = 4): P[][] => [
    boite(0, 0, 2.86, 4),
    boite(0, 4 + e, b0, 7 + e),
    boite(b0 + 0.06, 4 + e + derive, L, 7 + e + derive),
  ];
  it.each([0.18, 0.25, 0.3, 0.36, 0.42, 0.44])('derrière un refend de %s m, aucune pièce ne se perd', (e) => {
    // Juste avant le bout, au milieu, et la voisine décalée d'un sens ou de l'autre par la dérive.
    for (const b0 of [2, 2.4, 2.65]) for (const derive of [-0.02, 0, 0.02]) for (const tour of [0, 0.4]) {
      const s = surfaces(murs(depasse(e, derive, b0), 6, tour));
      expect({ b0, derive, tour, n: s.length }).toEqual({ b0, derive, tour, n: 3 });
    }
  });

  it('le cas du contre-expert : la pièce de 6 m² est là, à sa taille, et rien ne penche', () => {
    const w = murs(depasse(0.44, 0.02, 2));
    const r = releveSoude(w, []).walls;
    expect(surfaces(w)[0]).toBeGreaterThan(5.8);
    expect(surfaces(w)[0]).toBeLessThan(6.8);
    for (const x of r) expect(Math.min(Math.abs(x.a.x - x.b.x), Math.abs(x.a.z - x.b.z))).toBeLessThan(0.04);
  });

  it('le placard dont la porte manque n’est pas un refend : la façade n’y gagne pas de décroché', () => {
    // Son devant est à 25 cm de la façade : deux faces, comme un mur. La cloison, elle, part du fond.
    const w = [...murs([boite(0, 0, 4.6, 3.4), boite(4.68, 0, 7.68, 3.4)]), ...murs([boite(4, 0, 4.6, 0.25)]).slice(2).map((x) => ({ ...x, id: `p${x.id}` }))];
    const petits = releveSoude(w, []).walls.filter((x) => Math.hypot(x.a.x - x.b.x, x.a.z - x.b.z) < 0.15);
    expect(petits).toEqual([]);
    expect(surfaces(w)).toHaveLength(2);
  });

  it('un placard vu dedans, à 40 cm de la façade, garde sa forme : aucun trait ne le relie à la façade', () => {
    const w = murs([
      [[0, 0], [3.86, 0], [3.86, 0.4], [3.2, 0.4], [3.2, 2.46], [3.86, 2.46], [3.86, 3.35], [0, 3.35]],
      boite(3.26, 0.45, 3.86, 2.4),
      boite(3.96, 0, 7.9, 3.35),
    ]);
    // Entre le placard et la façade, au large du mur mitoyen : rien.
    const traits = releveSoude(w, []).walls.filter((x) => {
      const m = { x: (x.a.x + x.b.x) / 2, z: (x.a.z + x.b.z) / 2 };
      return m.x < 3.6 && m.x > 3 && m.z > 0.08 && m.z < 0.38;
    });
    expect(traits.map((x) => [x.a, x.b])).toEqual([]);
  });
});
