/**
 * LA CRÉDENCE ET LA FAÏENCE — inventaire du logement (30/12/2026) : le mur
 * derrière la plaque et celui de la douche étaient peints comme un salon.
 */
import { mixHex } from '../src/geometry/appearance';
import { CATALOGUE, catalogTransform } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { buildScene, type Face3D } from '../src/geometry/scene3d';
import { maillageDeLaMaquette } from '../src/geometry/maquette3d';
import { maillageDeLaVisite, oublierLesAretesGardees } from '../src/geometry/visite3d';
import { MAQUETTE, matieresDesSols, plinthesDesPieces } from '../src/ui/maquette';

const mur = (id: string, ax: number, az: number, bx: number, bz: number) =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
const MURS = [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0)];
const FENETRE = { id: 'f', type: 'window', a: { x: 1, z: 0 }, b: { x: 1.6, z: 0 }, height: 1.1, yCenter: 1.65 } as WallSeg;
const meuble = (key: string, x: number, z: number) => {
  const item = CATALOGUE.flatMap((f) => f.items).find((i) => i.key === key)!;
  return { id: key, category: item.category, width: item.w, depth: item.d, height: item.h, transform: catalogTransform(item, x, z, 0), modele: key };
};
const rooms = [{ id: 'p', name: 'Cuisine', wallIds: ['n', 'e', 's', 'o'] }];
const faces = (objets: unknown[], baies: WallSeg[] = [], avec = true) =>
  buildScene(MURS, baies, objets as never, {
    palette: MAQUETTE, showSurfaces: true, showSol: true, rooms: rooms as never, matieres: matieresDesSols(rooms),
    ...(avec ? { plinthes: plinthesDesPieces(rooms) } : {}),
  }).faces;
const FAIENCE = mixHex(MAQUETTE.floor, '#E3E6E4', 0.8);
/** Les panneaux posés sur les murs : ni meuble, ni maçonnerie (elle a son numéro de pan), ni plinthe. */
const panneaux = (objets: unknown[], baies: WallSeg[] = []) =>
  faces(objets, baies).filter(
    (f) => !f.meuble && f.fill === FAIENCE && !f.isFloor && f.panId === undefined && f.wallId && f.fill && f.pts.length === 4 && Math.abs(f.normal?.y ?? 1) < 1e-6 && large(f) > 0.05 && f.cutaway === undefined && ys(f)[1] > 0.5,
  );
const large = (f: Face3D) => Math.hypot(f.pts[1].x - f.pts[0].x, f.pts[1].z - f.pts[0].z);
const ys = (f: Face3D) => [Math.min(...f.pts.map((p) => p.y)), Math.max(...f.pts.map((p) => p.y))];

it('pose une crédence d’un seul tenant derrière l’évier et ses voisins', () => {
  const p = panneaux([meuble('evier', 1.4, 0.302), meuble('meubleBas', 2.1, 0.302)]);
  expect(p).toHaveLength(1);
  expect(large(p[0])).toBeCloseTo(1.4, 2);
  expect(ys(p[0])[0]).toBeCloseTo(0.9, 3);
  expect(ys(p[0])[1]).toBeCloseTo(1.45, 3);
  // Devant le mur, de huit millimètres : ni dedans, ni confondue avec lui.
  expect(p[0].pts[0].z).toBeCloseTo(0.008, 3);
});

it('passe sous la fenêtre sans la couvrir', () => {
  const p = panneaux([meuble('evier', 1.3, 0.302)], [FENETRE]);
  const dessous = p.filter((f) => f.pts.every((q) => q.x > 0.99 && q.x < 1.61));
  expect(dessous).toHaveLength(1);
  expect(ys(dessous[0])[1]).toBeCloseTo(1.1, 3);
});

it('n’en pose ni derrière un meuble bas tout seul, ni derrière un îlot', () => {
  expect(panneaux([meuble('meubleBas', 2, 0.302)])).toHaveLength(0);
  expect(panneaux([meuble('evier', 2, 1.5)])).toHaveLength(0);
});

it('carrelle les murs de la douche sur deux mètres, et eux seuls', () => {
  const p = panneaux([meuble('douche', 0.452, 0.452)]);
  expect(p).toHaveLength(2);
  for (const f of p) expect(ys(f)).toEqual([0, 2]);
  expect(new Set(p.map((f) => f.wallId))).toEqual(new Set(['n', 'o']));
});

it('pose une prise du plan de travail sur la crédence, pas dessous', () => {
  const prise = { id: 'pr', kind: 'prise', wallId: 'n', along: 1.4, height: 1.1, side: 1 };
  const z = (objets: unknown[]) =>
    buildScene(MURS, [], objets as never, {
      palette: MAQUETTE, showSurfaces: true, showSol: true, rooms: rooms as never, plinthes: { p: true }, fixtures: [prise] as never,
    }).appareils!.map((a) => a.z);
  const [nu] = z([]);
  expect(Math.abs(nu)).toBeLessThan(0.001);
  // Le fond de la prise passe devant les huit millimètres du panneau.
  expect(z([meuble('evier', 1.4, 0.302)])[0]).toBeCloseTo(nu + 0.008, 5);
});

it('reste hors du canevas et des documents', () => {
  const n = (avec: boolean) => faces([meuble('evier', 1.4, 0.302)], [], avec).filter((f) => !f.meuble && f.pts.some((q) => Math.abs(q.y - 1.45) < 1e-3)).length;
  expect(n(true)).toBeGreaterThan(0);
  expect(n(false)).toBe(0);
});

it('déplacer une douche ne refait pas les arêtes du bâti', () => {
  // Relevé de fluidité, 30 pièces : 7 → 217 ms à chaque lâcher, quand la faïence entrait dans le calcul.
  for (const maille of [maillageDeLaMaquette, maillageDeLaVisite]) {
    oublierLesAretesGardees();
    const aretes = (x: number) => maille(faces([meuble('douche', x, 0.452)]), { sansMeubles: true }).aretes;
    expect(aretes(1.2)).toBe(aretes(1.3));
  }
});
