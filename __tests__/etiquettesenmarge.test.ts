/**
 * LES NOMS DES PIÈCES SORTENT DU DESSIN.
 *
 * Relevé du patron, sur la vue d'ensemble de la page de garde : « les notes
 * avec les noms des pièces font cheap ; les sortir du plan pour ne pas gêner
 * la vue, et faire un trait vers la pièce concernée pour chaque nom ».
 *
 * Les étiquettes — un cartouche blanc « Séjour · 21,0 m² » posé sur le
 * modèle — cachaient les murs et les meubles qu'on voulait justement
 * montrer. Elles se rangent désormais en marge, à gauche les pièces de
 * gauche, à droite celles de droite, dans l'ordre de leur hauteur à l'écran
 * (les traits ne se croisent pas), et un trait fin mène chacune à sa pièce.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import { buildScanPdf, rangerEnColonne } from '../src/export/pdf';
import { detectRooms, roomParts, solDesMurs, type WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';

const latin1 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
};

describe('ranger une colonne d’étiquettes', () => {
  it('garde chaque étiquette à la hauteur de sa pièce quand la place le permet', () => {
    expect(rangerEnColonne([500, 400, 300], 100, 700, 24)).toEqual([500, 400, 300]);
  });

  it('écarte celles qui se chevaucheraient, sans changer leur ordre', () => {
    const ys = rangerEnColonne([500, 495, 490, 200], 100, 700, 24);
    for (let i = 1; i < ys.length; i++) expect(ys[i - 1] - ys[i]).toBeGreaterThanOrEqual(24 - 1e-9);
    // L'ordre des pièces à l'écran est celui des étiquettes : pas de traits croisés.
    expect([...ys].sort((a, b) => b - a)).toEqual(ys);
  });

  it('remonte la colonne plutôt que de sortir du cadre par le bas', () => {
    const ys = rangerEnColonne([130, 125, 120, 115], 100, 700, 24);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(100);
    expect(Math.max(...ys)).toBeLessThanOrEqual(700);
  });

  it('accepte des pièces données dans n’importe quel ordre', () => {
    const ys = rangerEnColonne([200, 500, 495], 100, 700, 24);
    // Chacune garde sa place dans l'ordre d'entrée.
    expect(ys[1]).toBeGreaterThan(ys[2]);
    expect(ys[2]).toBeGreaterThan(ys[0]);
  });
});

describe('dans la perspective du dossier', () => {
  let n = 0;
  const mur = (ax: number, az: number, bx: number, bz: number): WallSeg => ({
    id: `m${n++}`,
    type: 'wall',
    a: { x: ax, z: az },
    b: { x: bx, z: bz },
    height: 2.5,
    yCenter: 1.25,
  });
  const walls = [mur(0, 0, 4, 0), mur(4, 0, 8, 0), mur(8, 0, 8, 3), mur(8, 3, 4, 3), mur(4, 3, 0, 3), mur(0, 3, 0, 0), mur(4, 0, 4, 3)];
  const rooms = detectRooms(walls).map((r, i) => ({ id: `r${i}`, wallIds: r.wallIds }));
  const roomNames = Object.fromEntries(rooms.map((r, i) => [r.id, i === 0 ? 'Chambre' : 'Séjour']));

  it('le nom et la surface s’écrivent à part, et chaque pièce a son trait', () => {
    const src = latin1(buildScanPdf({ name: 'Plan', walls, openings: [], objects: [], rooms, roomNames }, true, { metre: false }));
    const perspective = src.split('endstream').find((s) => s.includes('(Perspective) Tj'))!;
    expect(perspective).toContain('(Chambre) Tj');
    expect(perspective).toContain('(Séjour) Tj');
    expect(perspective).toContain('(12,00 m²) Tj');
    // Plus de cartouche « Nom · surface » posé sur le dessin.
    expect(perspective).not.toMatch(/\((Chambre|Séjour) . 12,00? m²\) Tj/);
  });

  /*
    UN TRAIT FINIT DANS SA PIÈCE — superviseur design, 02/01/2027 : « Chambre »
    visait le sol, caché par une cloison, et son point se posait sur ce mur-là.
    Une pièce au sol caché se vise par son haut, ouvert ; les autres, au sol.
  */
  it.each([
    ['exemple', ['Chambre']],
    ['studio', ['Séjour-cuisine']],
    ['t3', ['Chambre']],
  ])('une pièce au sol caché est visée par son haut : %s', (cle, cachees) => {
    const st = useScanStore.getState();
    st.reset();
    if (cle === 'exemple') st.ouvrirExemple();
    else st.ouvrirLogement(cle as 't3');
    const { walls: w, openings, objects, rooms: r } = useScanStore.getState();
    const src = latin1(buildScanPdf({ name: 'Plan', walls: w, openings, objects, rooms: r, roomNames: Object.fromEntries(r.map((x) => [x.id, x.name])) }, true, { metre: false }));
    const vue = src.split('endstream').find((x) => x.includes('(Perspective) Tj'))!;
    const formes = [...vue.matchAll(/(?:-?[\d.]+ -?[\d.]+ [ml]\s+){3,}/g)].map((m) => [...m[0].matchAll(/(-?[\d.]+) (-?[\d.]+) [ml]/g)].map((q) => ({ x: Number(q[1]), y: Number(q[2]) })));
    const points = formes.filter((f) => f.length === 20 && f[0].x - f[10].x < 3.5).map((f) => ({ x: (f[0].x + f[10].x) / 2, y: (f[5].y + f[15].y) / 2 })).sort((a, b) => a.x - b.x);
    expect(points).toHaveLength(r.length);
    // La vue du dossier, refaite ici : 32° de côté, 58° d'inclinaison. L'échelle se lit sur les deux pièces extrêmes.
    const [a, t] = [(-32 * Math.PI) / 180, (58 * Math.PI) / 180];
    const [bas, haut] = [solDesMurs(w), Math.max(...w.map((x) => x.yCenter + x.height / 2))];
    const pieces = roomParts(w, r)
      .map(({ roomId, labelAt: l }) => ({ nom: r.find((x) => x.id === roomId)!.name, x: l.x * Math.cos(a) - l.z * Math.sin(a), sol: -(l.x * Math.sin(a) + l.z * Math.cos(a)) * Math.cos(t) + bas * Math.sin(t) }))
      .sort((p, q) => p.x - q.x);
    const k = (points[points.length - 1].x - points[0].x) / (pieces[pieces.length - 1].x - pieces[0].x);
    const ecarts = pieces.map((p, i) => points[i].y / k - p.sol);
    const plancher = Math.min(...ecarts);
    const montee = (haut - bas) * Math.sin(t);
    expect(pieces.filter((_, i) => Math.abs(ecarts[i] - plancher - montee) < 0.05).map((p) => p.nom)).toEqual(cachees);
    expect(pieces.filter((_, i) => Math.abs(ecarts[i] - plancher) < 0.05)).toHaveLength(r.length - cachees.length);
  });
});
