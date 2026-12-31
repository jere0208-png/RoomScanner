/**
 * LES MURS DE PIERRE — un refend de 40 à 65 cm est un seul mur, sur toute sa
 * ligne : la porte percée dedans donne sur ses deux pièces, et aucune pièce ne
 * se perd ni ne s'invente. Un placard de même profondeur reste un placard.
 * Les cas A, B et C sont ceux du contre-expert.
 */
import { detectRooms, piecesSansNom, type WallSeg } from '../src/geometry/floorplan';
import { releveSoude } from '../src/geometry/logique';

type P = [number, number];
const boite = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** Un tirage qui se répète, et une cloche faite de douze tirages. */
const tirage = (g: number) => {
  let s = g * 7919 + 1;
  const nu = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 5; i++) nu();
  return { nu, cloche: (e: number) => e * ([...Array(12)].reduce((t: number) => t + nu(), 0) - 6) };
};
interface Logis { pieces: P[][]; portes: [P, P][] }
const relever = ({ pieces, portes }: Logis, graine = 0, bruit = 0, derive = 0) => {
  const h = tirage(graine);
  let k = 0;
  const murs = pieces.flatMap((c) => {
    const [dx, dz] = [(2 * h.nu() - 1) * derive, (2 * h.nu() - 1) * derive];
    const pt = (p: P) => ({ x: p[0] + dx + h.cloche(bruit), z: p[1] + dz + h.cloche(bruit) });
    return c.map((p, i) => ({ id: `w${k++}`, type: 'wall', a: pt(p), b: pt(c[(i + 1) % c.length]), height: 2.5, yCenter: 0 }) as WallSeg);
  });
  const baies = portes.map(([p, q], i) => ({ id: `p${i}`, type: 'door', a: { x: p[0], z: p[1] }, b: { x: q[0], z: q[1] }, height: 2.04, yCenter: -0.23 }) as WallSeg);
  const r = releveSoude(murs, baies);
  const trouvees = detectRooms(r.walls, undefined, r.openings);
  const surfaces = piecesSansNom(r.walls, trouvees.map((x, i) => ({ id: `${i}`, name: '', wallIds: x.wallIds }))).map((x) => (x.surface?.exact ? x.surface.area : 0));
  return { ...r, surfaces: surfaces.sort((a, b) => b - a), epais: r.walls.filter((w) => (w.epaisseur ?? 0) > 0.4) };
};
const aire = (c: P[]) => (c[2][0] - c[0][0]) * (c[2][1] - c[0][1]);

const CAS: Record<string, Logis> = {
  'A, un couloir devant deux pièces, 44 et 46 cm': {
    pieces: [boite(0, 0, 9.6, 1), boite(0, 1.44, 4.7, 4.4), boite(4.76, 1.46, 9.6, 4.4)],
    portes: [[[2, 1.22], [2.8, 1.22]], [[7, 1.22], [7.8, 1.22]]],
  },
  'B, quatre pièces en croix, 42 et 45 cm': {
    pieces: [boite(0, 0, 3.6, 4), boite(3.67, 0, 7, 4), boite(0, 4.42, 3.63, 8), boite(3.7, 4.45, 7, 8)],
    portes: [[[1, 4.21], [1.8, 4.21]], [[5, 4.21], [5.8, 4.21]]],
  },
  'C, la pièce dépassée par sa voisine, 46 cm': {
    pieces: [boite(0, 0, 2.86, 4), boite(0, 4.46, 2, 7.46), boite(2.06, 4.46, 4, 7.46)],
    portes: [[[0.6, 4.23], [1.4, 4.23]]],
  },
  'C, à cheval sur le seuil, 44 et 46 cm': {
    pieces: [boite(0, 0, 2.86, 4), boite(0, 4.44, 2, 7.44), boite(2.06, 4.46, 4, 7.46)],
    portes: [[[0.6, 4.22], [1.4, 4.22]]],
  },
};

describe('un refend de pierre', () => {
  it.each(Object.keys(CAS))('%s : chaque pièce est là, à sa taille, et pas une de plus', (nom) => {
    const logis = CAS[nom];
    const vraies = logis.pieces.map(aire).sort((a, b) => b - a);
    for (const [bruit, derive] of [[0, 0], [0.007, 0], [0.012, 0.02]]) {
      for (let g = 0; g < 20; g++) {
        const { surfaces } = relever(logis, g, bruit, derive);
        expect({ bruit, g, n: surfaces.length }).toEqual({ bruit, g, n: vraies.length });
        surfaces.forEach((s, i) => expect(Math.abs(s - vraies[i])).toBeLessThan(0.35 + 0.03 * vraies[i]));
      }
    }
  });

  it('à 55 cm, une enfilade de trois pièces : deux murs épais, et la porte est dans chacun', () => {
    const r = relever({
      pieces: [boite(0, 0, 4, 4), boite(4.55, 0, 8, 4), boite(8.55, 0, 12, 4)],
      // Vue sur une face, puis sur l'autre.
      portes: [[[4, 1], [4, 1.8]], [[8.55, 2], [8.55, 2.8]]],
    }, 3, 0.007);
    expect(r.surfaces).toHaveLength(3);
    expect(r.epais).toHaveLength(2);
    expect(r.openings.map((o) => o.a.x.toFixed(1)).sort()).toEqual(['4.3', '8.3']);
  });
});

describe('un placard de la même profondeur n’est pas un mur', () => {
  // Deux chambres, un placard fermé de 55 cm entre elles, un couloir devant.
  const chambres = (portes: Logis['portes']): Logis => ({ pieces: [boite(0, 0, 3.4, 3.6), boite(3.95, 0, 7.4, 3.6), boite(0, 3.68, 7.4, 4.8)], portes });
  const duCouloir: Logis['portes'] = [[[0.4, 3.64], [1.2, 3.64]], [[6, 3.64], [6.8, 3.64]]];
  it('les deux chambres donnent sur le couloir : sa porte ne réunit rien', () => {
    const r = relever(chambres([...duCouloir, [[3.4, 1], [3.4, 1.8]]]), 1, 0.007);
    expect(r.epais).toEqual([]);
    expect(r.surfaces).toHaveLength(3);
  });
  it('une porte manque au relevé : une façade de 1,60 m ne prouve toujours pas un passage', () => {
    const r = relever(chambres([duCouloir[0], [[3.4, 1], [3.4, 2.6]]]), 1, 0.007);
    expect(r.epais).toEqual([]);
    expect(r.surfaces).toHaveLength(3);
  });
  it('relevé de l’intérieur, il reste une pièce', () => {
    const r = relever({ pieces: [...chambres([]).pieces, boite(3.46, 0, 3.89, 3.6)], portes: [...duCouloir, [[3.43, 1], [3.43, 1.8]]] }, 1, 0.007);
    expect(r.surfaces).toHaveLength(4);
    expect(r.epais).toEqual([]);
  });
  it('un doublage de 30 cm devant une cloison de 26, d’une face à l’autre 56 : le doublage reste au plan', () => {
    const chambre: P[] = [[0, 0], [3.5, 0], [3.5, 0.79], [3.2, 0.79], [3.2, 3.9], [0, 3.9]];
    const r = relever({ pieces: [chambre, boite(3.76, 0, 7.3, 3.9)], portes: [[[3.2, 2.1], [3.2, 2.9]]] }, 2, 0.007);
    expect(r.surfaces).toHaveLength(2);
    // Son retour, à 79 cm du mur.
    expect(r.walls.filter((w) => Math.abs(w.a.z - 0.79) < 0.05 && Math.abs(w.b.z - 0.79) < 0.05)).toHaveLength(1);
    expect(r.epais).toEqual([]);
  });
});
