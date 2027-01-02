/**
 * ON ENTRE DANS LA DOUCHE, ET SA VITRE EST DU CÔTÉ OUVERT — testeur 3D du
 * tour 5 : à l'italienne, la vitre ne laissait que 25 cm pour passer ; la
 * douche d'angle avait toujours sa paroi à gauche, collée au mur dans un
 * angle sur deux, et rien du côté de la pièce.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { catalogItem } from '../src/geometry/catalogue';
import { buildScene } from '../src/geometry/scene3d';
import { modeleDe, type PoseDeMeuble } from '../src/geometry/modeles3d';
import { useScanStore } from '../src/store/scanStore';
import { MAQUETTE } from '../src/ui/maquette';

const st = () => useScanStore.getState();
type Boite = { x0: number; x1: number; z0: number; z1: number };
/** Les vitres du modèle, une boîte par paroi, dans son repère ou dans celui du plan. */
const vitres = (m: PoseDeMeuble, monde = false): Boite[] => {
  const g = modeleDe(m).groupes.filter((q) => q.mat === 'verre');
  const out: Boite[] = [];
  const [c, s] = monde ? [Math.cos(m.yaw), Math.sin(m.yaw)] : [1, 0];
  for (const q of g) {
    // Une paroi : ses deux grandes faces, huit sommets en pleine clarté. Ses chants, plus sombres, n'en sont pas une de plus.
    const faces = Array.from({ length: q.v.length / 8 }, (_, k) => q.v.slice(k * 8, k * 8 + 8)).filter((p) => p[6] === 1);
    expect(faces.length).toBeGreaterThan(0);
    expect(faces.length % 8).toBe(0);
    for (let k = 0; k < faces.length; k += 8) {
      const b = { x0: 9, x1: -9, z0: 9, z1: -9 };
      for (const sommet of faces.slice(k, k + 8)) {
        const [x, z] = [sommet[0], sommet[2]];
        const p = monde ? [m.cx + x * c - z * s, m.cz + x * s + z * c] : [x, z];
        b.x0 = Math.min(b.x0, p[0]);
        b.x1 = Math.max(b.x1, p[0]);
        b.z0 = Math.min(b.z0, p[1]);
        b.z1 = Math.max(b.z1, p[1]);
      }
      out.push(b);
    }
  }
  return out;
};
const nue = (key: string, largeur?: number): PoseDeMeuble => {
  const it = catalogItem(key)!;
  return { id: key, category: it.category, modele: key, width: largeur ?? it.w, depth: it.d, height: it.h, cx: 0, cz: 0, yaw: 0, yb: 0 };
};
const W = 3;
const D = 2.4;
const NU = 0.07;
const dansLaScene = (key: string, x: number, z: number, largeurPiece = W) => {
  st().reset();
  st().commencerAuClavier();
  st().addRoomRect({ x: 0, z: 0 }, { x: largeurPiece, z: D }, 'Salle d’eau');
  const id = st().addObject(catalogItem(key)!, x, z);
  const s = st();
  return buildScene(s.walls, s.openings, s.objects, { palette: MAQUETTE, colorOpenings: false, showSurfaces: true, rooms: s.rooms }).meubles!.find((m) => m.id === id)!;
};

it('à l’italienne : une cinquantaine de centimètres pour entrer, l’eau derrière la vitre', () => {
  const v = vitres(nue('doucheItalienne'));
  expect(v).toHaveLength(1);
  const entree = 1.2 - (v[0].x1 - v[0].x0);
  expect(entree).toBeGreaterThan(0.45);
  expect(entree).toBeLessThan(0.6);
  // Le mitigeur et la pomme : dans la largeur de la vitre, pas dans l'entrée.
  const chrome = modeleDe(nue('doucheItalienne')).groupes.filter((g) => g.mat === 'chrome');
  const pomme: number[] = [];
  for (const g of chrome) for (let k = 0; k < g.v.length; k += 8) if (g.v[k + 2] > 0 && g.v[k + 1] > 0.9) pomme.push(g.v[k]);
  expect(pomme.length).toBeGreaterThan(0);
  expect(Math.min(...pomme)).toBeGreaterThan(v[0].x0);
  expect(Math.max(...pomme)).toBeLessThan(v[0].x1);
});

it('une petite douche relevée garde une vitre et une entrée', () => {
  const v = vitres(nue('doucheItalienne', 0.8));
  expect(v[0].x1 - v[0].x0).toBeGreaterThan(0.4);
  expect(0.8 - (v[0].x1 - v[0].x0)).toBeGreaterThan(0.3);
});

/** Une paroi de verre le long d'un mur, à moins de cinq centimètres de lui. */
const doubleLeMur = (v: Boite, largeur: number) => {
  const enTravers = v.x1 - v.x0 < 0.05;
  return enTravers ? v.x0 < NU + 0.05 || v.x1 > largeur - NU - 0.05 : v.z0 < NU + 0.05 || v.z1 > D - NU - 0.05;
};
const COINS: [string, number, number][] = [
  ['nord-ouest', 0.52, 0.5],
  ['nord-est', W - 0.52, 0.5],
  ['sud-ouest', 0.52, D - 0.5],
  ['sud-est', W - 0.52, D - 0.5],
  ['nord-ouest, dos à l’ouest', 0.45, 0.52],
  ['nord-est, dos à l’est', W - 0.45, 0.52],
  ['sud-est, dos à l’est', W - 0.45, D - 0.52],
];

it.each(COINS)('la douche d’angle, au %s : ses deux vitres donnent sur la pièce', (_, x, z) => {
  const m = dansLaScene('douche', x, z);
  const v = vitres(m, true);
  expect(v).toHaveLength(2);
  expect(v.filter((b) => doubleLeMur(b, W))).toEqual([]);
});

it.each([
  ['nord-ouest', 0.67, 0.5],
  ['nord-est', W - 0.67, 0.5],
])('à l’italienne au %s : la vitre part du mur, on entre du côté libre', (_, x, z) => {
  const v = vitres(dansLaScene('doucheItalienne', x, z), true)[0];
  expect(Math.min(v.x0 - NU, W - NU - v.x1)).toBeLessThan(0.03);
});

it('entre deux murs, la douche n’a que sa façade de verre', () => {
  const m = dansLaScene('douche', 0.52, 0.5, 0.9 + 2 * NU);
  const v = vitres(m, true);
  expect(v).toHaveLength(1);
  expect(v[0].x1 - v[0].x0).toBeGreaterThan(0.4);
});

it('au milieu de la pièce, et au catalogue, rien ne change de côté ; aucun triangle de plus', () => {
  const m = dansLaScene('douche', 1.5, 1.2);
  expect(m.attributes ?? []).toEqual([]);
  const tri = (key: string, attributes?: string[]) => modeleDe({ ...nue(key), attributes }).groupes.reduce((s, g) => s + g.i.length / 3, 0);
  expect(tri('douche')).toBeLessThanOrEqual(568);
  expect(tri('douche', ['DoucheMur:gauche'])).toBe(tri('douche'));
  expect(tri('doucheItalienne')).toBeLessThanOrEqual(524);
});
