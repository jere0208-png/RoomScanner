/**
 * UN MUR DROIT RESTE DROIT — vu sur une planche (02/01/2027) : une pièce fermée
 * sous la moitié du mur de la chambre en amincissait un bout, et l'autre se
 * dessinait de biais jusqu'à lui. Deux épaisseurs se raccordent par un ressaut
 * net : aucune face à plus de 0,1° de son mur, au plan, en 3D et au dossier.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import { combienDeMurs } from '../src/geometry/murEntier';
import { jonctionsDeMurs, niveauDe, roomParts, segLength, wallQuads, type Pt, type WallQuad, type WallSeg } from '../src/geometry/floorplan';
import { facadesEpaisses, partsDedans, pocheDesMurs } from '../src/geometry/poche';
import { useScanStore } from '../src/store/scanStore';
import { PRETS, RELEVES, hasard } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const duNiveau = () => st().walls.filter((w) => w.type === 'wall' && niveauDe(w) === st().niveauCourant);

/** L'angle d'une face avec son mur, en degrés. */
const biais = (w: WallSeg, a: Pt, b: Pt) => {
  const L = Math.hypot(b.x - a.x, b.z - a.z);
  if (L < 0.15) return 0;
  return (Math.asin(Math.min(1, Math.abs((b.x - a.x) * (w.b.z - w.a.z) - (b.z - a.z) * (w.b.x - w.a.x)) / L / segLength(w))) * 180) / Math.PI;
};
const penchees = (walls: WallSeg[], quads: Map<string, WallQuad>, ou: string) =>
  walls.flatMap((w) => {
    const q = quads.get(w.id)!;
    const d = Math.max(biais(w, q.a1, q.b1), biais(w, q.a2, q.b2));
    return d > 0.1 ? [`${ou} ${w.id} : ${d.toFixed(2)}°`] : [];
  });
const defauts = () => {
  const walls = duNiveau();
  const quads = wallQuads(walls);
  const sols = partsDedans(walls, st().rooms, roomParts(walls, st().rooms)).map((p) => p.surface?.pts ?? []);
  return [...penchees(walls, quads, 'plan'), ...penchees(walls, facadesEpaisses(walls, quads, sols), '3D')];
};

const mur = (id: string, ax: number, az: number, bx: number, bz: number, plus: Partial<WallSeg> = {}): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...plus,
});

it('une moitié plus mince que l’autre : un ressaut net sur la même ligne, et rien à boucher', () => {
  const droit = [mur('g', 0, 0, 2, 0, { epaisseur: 0.07, deuxFaces: true }), mur('d', 2, 0, 5, 0, { epaisseur: 0.2, deuxFaces: true })];
  const q = wallQuads(droit);
  expect(penchees(droit, q, 'plan')).toEqual([]);
  expect(Math.abs(q.get('g')!.b1.z - q.get('d')!.a1.z)).toBeCloseTo(0.065, 6);
  expect(q.get('g')!.b1.x).toBeCloseTo(q.get('d')!.a1.x, 6);
  expect(jonctionsDeMurs(droit)).toHaveLength(0);
  // Presque alignés : droites aussi, et le coin qui s'ouvre au nœud se remplit.
  const plie = [droit[0], mur('d', 2, 0, 5, 0.15, { epaisseur: 0.2, deuxFaces: true })];
  expect(penchees(plie, wallQuads(plie), 'plan')).toEqual([]);
  expect(jonctionsDeMurs(plie)).toHaveLength(1);
});

it.each([...Object.keys(PRETS), ...Object.keys(RELEVES)])('%s : des pièces accolées au hasard, aucune face ne penche', (nom) => {
  for (const graine of [1, 2, 3]) {
    const h = hasard(graine * 977 + nom.length);
    if (PRETS[nom as keyof typeof PRETS]) PRETS[nom as keyof typeof PRETS]();
    else RELEVES[nom as keyof typeof RELEVES](graine, 7);
    for (let i = 0; i < 4; i++) {
      const murs = duNiveau();
      const id = st().poserUnePiece(1 + h() * 2, 1 + h() * 1.5, 'WC', { mur: murs[Math.floor(h() * murs.length)].id });
      if (id) st().arreterPiece(id);
      // Une partie réglée à la main : mince ou épaisse, elle ne penche pas non plus.
      const un = duNiveau()[Math.floor(h() * duNiveau().length)];
      st().setEpaisseurMur(un.id, h() < 0.5 ? 0.07 : 0.3);
      expect([graine, i, ...defauts()]).toEqual([graine, i]);
    }
    expect(pocheDesMurs(duNiveau(), st().openings, st().rooms).contours.length).toBeGreaterThan(0);
  }
}, 60000);

it('des murs relevés d’un côté, une pièce sous la moitié de la chambre : droit, et toujours un seul mur', () => {
  const walls = [
    mur('n', 0, 0, 4, 0), mur('c', 4, 0, 4, 3.4), mur('s', 4, 3.4, 0, 3.4), mur('o', 0, 3.4, 0, 0),
    mur('n2', 4, 0, 7.2, 0), mur('e', 7.2, 0, 7.2, 3.4), mur('s2', 7.2, 3.4, 4, 3.4),
  ];
  for (const x of [2.2, 4.4, 5.6, 6.4]) {
    st().reset();
    useScanStore.setState({ walls, openings: [], objects: [], fixtures: [], ceiling: [], niveauCourant: 0, rooms: [{ id: 'p', name: 'Séjour', wallIds: ['n', 'c', 's', 'o'] }, { id: 'ch', name: 'Chambre', wallIds: ['n2', 'e', 's2', 'c'] }] } as never);
    const id = st().poserUnePiece(1.5, 1.6, 'WC', { doigt: { x, z: 4.4 } })!;
    st().arreterPiece(id);
    expect([x, ...defauts()]).toEqual([x]);
    const ps = roomParts(st().walls, st().rooms);
    for (const p of ps) expect([x, p.roomId, combienDeMurs(st().walls, ps, p)]).toEqual([x, p.roomId, 4]);
  }
});
