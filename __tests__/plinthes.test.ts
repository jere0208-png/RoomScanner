/**
 * LES PLINTHES — relevé du patron (30/12/2026) : « Tu n'as pas pensé à tout :
 * les plinthes, pourtant toujours présentes dans un logement. »
 *
 * Elles viennent seules au pied des murs, côté pièce, dans la 3D et la visite.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { CATALOGUE, catalogTransform } from '../src/geometry/catalogue';
import { detectRooms, roomParts, splitAtJunctions, weldCorners, type WallSeg } from '../src/geometry/floorplan';
import { pointInPolygon } from '../src/geometry/appearance';
import { CHAMBRANLE } from '../src/geometry/plinthes';
import { maillageDeLaMaquette } from '../src/geometry/maquette3d';
import { maillageDeLaVisite } from '../src/geometry/visite3d';
import { buildScene, type Face3D, type SceneOptions } from '../src/geometry/scene3d';
import { MAQUETTE, matieresDesSols, plinthesDesPieces } from '../src/ui/maquette';

const mur = (id: string, ax: number, az: number, bx: number, bz: number, plus: object = {}) =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...plus }) as WallSeg;
const baie = (type: string, ax: number, az: number, bx: number, bz: number, h: number, bas = 0, plus: object = {}) =>
  ({ id: `${type}-${ax}-${az}`, type, a: { x: ax, z: az }, b: { x: bx, z: bz }, height: h, yCenter: bas + h / 2, ...plus }) as WallSeg;
const meuble = (key: string, x: number, z: number) => {
  const item = CATALOGUE.flatMap((f) => f.items).find((i) => i.key === key)!;
  return { id: key, category: item.category, width: item.w, depth: item.d, height: item.h, transform: catalogTransform(item, x, z, 0), modele: key };
};
const CARRE = [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0)];

function monter(bruts: WallSeg[], baies: WallSeg[] = [], objets: unknown[] = [], noms: string[] = [], plus: Partial<SceneOptions> = {}) {
  const walls = splitAtJunctions(weldCorners(bruts));
  const det = detectRooms(walls);
  const rooms = det.map((r, i) => ({ id: `p${i}`, name: noms[i] ?? 'Séjour', wallIds: r.wallIds }));
  const contours = roomParts(walls, rooms).map((p) => p.surface?.pts ?? []);
  const faire = (avec: boolean) =>
    buildScene(walls, baies, objets as never, {
      palette: MAQUETTE,
      showSurfaces: true,
      showSol: true,
      rooms: rooms as never,
      matieres: matieresDesSols(rooms),
      ...(avec ? { plinthes: plinthesDesPieces(rooms) } : {}),
      ...plus,
    });
  const scene = faire(true);
  // La faïence porte la même marque (aucune arête) : une plinthe tient sous dix centimètres.
  const faces = scene.faces.filter((f) => f.plinthe && f.pts.every((p) => p.y < 0.1));
  /** Les devants : verticaux, partant du sol, sur la longueur du mur. */
  const devants = faces.filter((f) => Math.abs(f.normal!.y) < 1e-9 && f.normal!.x === f.roomSide!.x && f.normal!.z === f.roomSide!.z);
  return { scene, sansElles: faire(false), faces, devants, contours, rooms };
}
const longueur = (f: Face3D) => Math.hypot(f.pts[1].x - f.pts[0].x, f.pts[1].z - f.pts[0].z);
const total = (fs: Face3D[]) => fs.reduce((s, f) => s + longueur(f), 0);
const duMur = (fs: Face3D[], id: string) => fs.filter((f) => f.wallId?.startsWith(id));
const xs = (f: Face3D) => [Math.min(...f.pts.map((p) => p.x)), Math.max(...f.pts.map((p) => p.x))];
/** Les bouts du devant qui n'en touchent aucun autre : là où un trou se verrait. */
const boutsLibres = (fs: Face3D[]) => {
  const p = fs.flatMap((f) => [f.pts[0], f.pts[1]]);
  return p.filter((a, i) => !p.some((b, j) => j !== i && Math.hypot(a.x - b.x, a.z - b.z) < 1e-4)).length;
};

it('fait le tour de la pièce, au pied des murs, d’onglet en onglet', () => {
  const { devants, faces, contours } = monter(CARRE);
  expect(devants).toHaveLength(4);
  expect(boutsLibres(devants)).toBe(0);
  for (const f of faces) {
    expect(Math.min(...f.pts.map((p) => p.y))).toBeGreaterThanOrEqual(0);
    expect(Math.max(...f.pts.map((p) => p.y))).toBeLessThanOrEqual(0.1);
    // Côté pièce, et jamais dehors.
    const m = { x: (f.pts[0].x + f.pts[1].x) / 2 + f.roomSide!.x * 0.03, z: (f.pts[0].z + f.pts[1].z) / 2 + f.roomSide!.z * 0.03 };
    expect(pointInPolygon(m, contours[0])).toBe(true);
  }
});

it('s’arrête contre le chambranle d’une porte, au bord d’une porte-fenêtre, et passe sous une fenêtre', () => {
  const { devants } = monter(CARRE, [
    baie('door', 1, 0, 1.83, 0, 2.04),
    baie('window', 1, 3, 2.4, 3, 2.15),
    baie('window', 4, 1, 4, 2, 1.2, 0.95),
  ]);
  const [g, d] = duMur(devants, 'n').sort((a, b) => xs(a)[0] - xs(b)[0]);
  expect(xs(g)[1]).toBeCloseTo(1 - CHAMBRANLE, 3);
  expect(xs(d)[0]).toBeCloseTo(1.83 + CHAMBRANLE, 3);
  const [g2, d2] = duMur(devants, 's').sort((a, b) => xs(a)[0] - xs(b)[0]);
  expect(xs(g2)[1]).toBeCloseTo(1, 3);
  expect(xs(d2)[0]).toBeCloseTo(2.4, 3);
  expect(duMur(devants, 'e')).toHaveLength(1);
});

it('tourne dans le tableau d’un passage sans porte, sans trou d’une pièce à l’autre', () => {
  const cloison = mur('r', 2, 0, 2, 3, { deuxFaces: true });
  const ouvert = monter([...CARRE, cloison], [baie('opening', 2, 1, 2, 2, 2.1, 0, { open: true })], [], ['Séjour', 'Entrée']);
  expect(boutsLibres(ouvert.devants)).toBe(0);
  expect(ouvert.devants.filter((f) => Math.abs(f.normal!.z) > 0.99 && xs(f)[0] > 1.8 && xs(f)[1] < 2.2).length).toBeGreaterThanOrEqual(2);
});

it('tient les angles sortants, les murs biais et le bout d’une cloison libre', () => {
  const { devants } = monter([
    mur('n1', 0, 0, 2, 0), mur('c1', 2, 0, 2, 0.5), mur('c2', 2, 0.5, 2.8, 0.5), mur('c3', 2.8, 0.5, 2.8, 0), mur('n2', 2.8, 0, 6, 0),
    mur('e', 6, 0, 6, 4), mur('s', 6, 4, 1.2, 4), mur('biais', 1.2, 4, 0, 2.8), mur('o', 0, 2.8, 0, 0),
    mur('libre', 6, 2, 4, 2, { deuxFaces: true }),
  ]);
  expect(boutsLibres(devants)).toBe(0);
  // Ses deux faces, et son bout.
  expect(duMur(devants, 'libre')).toHaveLength(3);
  expect(duMur(devants, 'biais')).toHaveLength(1);
});

it('n’en met ni au garage, ni au balcon, ni dehors', () => {
  expect(monter(CARRE, [], [], ['Garage']).faces).toHaveLength(0);
  expect(monter(CARRE, [], [], ['Balcon']).faces).toHaveLength(0);
  expect(monter(CARRE, [], [], ['Chambre sous combles']).devants).toHaveLength(4);
});

it('laisse sa place à la baignoire, et passe derrière un buffet', () => {
  const nu = total(duMur(monter(CARRE).devants, 'n'));
  const bain = monter(CARRE, [], [meuble('baignoire', 2, 0.376)], ['Salle de bain']);
  expect(total(duMur(bain.devants, 'n'))).toBeLessThan(nu - 1.5);
  expect(total(duMur(monter(CARRE, [], [meuble('buffet', 2, 0.24)]).devants, 'n'))).toBeCloseTo(nu, 3);
});

it('est de la laque des portes, ou du carrelage quand le sol en a', () => {
  const teintes = (m: ReturnType<typeof monter>) => [...new Set(m.faces.map((f) => f.fill))];
  expect(teintes(monter(CARRE))).toEqual([MAQUETTE.plinthe]);
  const eau = monter(CARRE, [], [], ['Salle de bain']);
  expect(teintes(eau)).toEqual([eau.scene.rooms[0].floorFill]);
  // « Décorer » : un carrelage choisi au salon emmène sa plinthe ; une peinture n'y touche pas.
  const choisi = monter(CARRE, [], [], [], { sols: { p0: { hex: '#8A9099', motif: 'carrelage' } } as never });
  expect(teintes(choisi)).toEqual([choisi.scene.rooms[0].floorFill]);
  expect(teintes(choisi)).not.toEqual([MAQUETTE.plinthe]);
  expect(teintes(monter(CARRE, [], [], [], { peintures: { p0: '#2F4A3A' } as never }))).toEqual([MAQUETTE.plinthe]);
});

it('n’ajoute aucun trait, ne se voit pas de dos, et ne change rien d’autre', () => {
  const { scene, sansElles, faces } = monter(CARRE, [baie('door', 1, 0, 1.83, 0, 2.04)]);
  expect(faces.length).toBeGreaterThan(0);
  expect(scene.faces.filter((f) => !f.plinthe)).toEqual(sansElles.faces);
  const [avec, sans] = [scene, sansElles].map((s) => maillageDeLaMaquette(s.faces));
  expect(avec.aretes).toEqual(sans.aretes);
  expect(avec.maillage).toEqual(sans.maillage);
  expect(avec.orientes.length).toBeGreaterThan(sans.orientes.length);
  expect(maillageDeLaVisite(scene.faces).aretes).toEqual(maillageDeLaVisite(sansElles.faces).aretes);
});

it('ne dessine rien deux fois quand deux pièces ont chacune leur mur confondu', () => {
  const { devants } = monter([...CARRE, mur('n’', 4, 0, 0, 0)]);
  const nord = devants.filter((f) => f.normal!.z > 0.99);
  expect(total(nord)).toBeLessThan(4.01);
});

