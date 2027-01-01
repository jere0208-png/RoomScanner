/**
 * PLUSIEURS MEUBLES CHOISIS BOUGENT D'UN BLOC — leurs écarts restent, et c'est
 * le bloc que le mur arrête. Chacun se rangeait pour soi : poussées contre un
 * mur, une table et ses chaises se dispersaient jusqu'à soixante centimètres.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import type { ObjectData } from 'react-native-room-scan';
import { catalogItem } from '../src/geometry/catalogue';
import { facesDesMurs, type WallSeg } from '../src/geometry/floorplan';
import { seGenent } from '../src/geometry/niche';
import { poserLibre } from '../src/geometry/poser';
import { useScanStore } from '../src/store/scanStore';

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, deuxFaces: true,
});
/** Deux pièces de 6 × 6, une cloison entre elles à x = 6. */
const MURS = [
  mur('n', 0, 0, 6, 0), mur('c', 6, 0, 6, 6), mur('s', 6, 6, 0, 6), mur('w', 0, 6, 0, 0),
  mur('n2', 6, 0, 12, 0), mur('e2', 12, 0, 12, 6), mur('s2', 12, 6, 6, 6),
];
const PIECES = [
  { id: 'r1', name: 'Séjour', floor: null, wallIds: ['n', 'c', 's', 'w'] },
  { id: 'r2', name: 'Salon', floor: null, wallIds: ['c', 'n2', 'e2', 's2'] },
];
function meuble(id: string, modele: string, x: number, z: number, cap = 0, plus: object = {}): ObjectData {
  const m = catalogItem(modele)!;
  const [c, s] = [Math.cos((cap * Math.PI) / 180), Math.sin((cap * Math.PI) / 180)];
  return {
    id, category: m.category, modele, roomId: 'r1', width: m.w, depth: m.d, height: m.h, baseWidth: m.w, baseDepth: m.d,
    transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, m.h / 2, z, 1], ...plus,
  } as ObjectData;
}
const REPAS = () => [
  meuble('t', 'tableRepas', 3, 3),
  meuble('a', 'chaise', 2.6, 2.25, 180),
  meuble('b', 'chaise', 3.4, 2.25, 180),
  meuble('c', 'chaise', 2.6, 3.75),
  meuble('d', 'chaise', 3.4, 3.75),
];
const TOUS = ['t', 'a', 'b', 'c', 'd'];

const st = () => useScanStore.getState();
const objet = (id: string) => st().objects.find((o) => o.id === id)!;
const ou = (id: string) => ({ x: objet(id).transform[12], z: objet(id).transform[14] });
let depart: Record<string, { x: number; z: number }>;
const poser = (objects: ObjectData[], murs = MURS) => {
  st().reset();
  useScanStore.setState({ walls: murs, openings: [], objects, rooms: PIECES as never });
  depart = Object.fromEntries(st().objects.map((o) => [o.id, ou(o.id)]));
};
/** Un glissé de l'ensemble : quelques images, puis le lâcher. */
const glisser = (ids: string[], dx: number, dz: number) => {
  for (const k of [0.3, 0.7, 1]) st().deplacerMeubles(ids, dx * k, dz * k, { depuis: depart });
  st().deplacerMeubles(ids, dx, dz, { depuis: depart, ranger: true });
};
/** De combien le bloc a bougé — le même déplacement pour tous, au dixième de millimètre. */
const parti = (ids: string[]) => {
  const d = ids.map((id) => ({ x: ou(id).x - depart[id].x, z: ou(id).z - depart[id].z }));
  for (const e of d) {
    expect(e.x).toBeCloseTo(d[0].x, 4);
    expect(e.z).toBeCloseTo(d[0].z, 4);
  }
  return d[0];
};
const horsDesMurs = (ids: string[]) =>
  ids.forEach((id) => {
    const o = objet(id);
    const yaw = Math.atan2(o.transform[2], o.transform[0]);
    expect([id, poserLibre(ou(id), { width: o.width, depth: o.depth, yaw }, st().walls, facesDesMurs(st().walls)).valide]).toEqual([id, true]);
  });
/** Du bord du bloc au nu de la pièce, de ce côté. */
const vide = (ids: string[], cote: 'w' | 'n' | 's') =>
  Math.min(
    ...ids.map((id) => {
      const o = objet(id);
      const c = Math.abs(o.transform[0]);
      const s = Math.abs(o.transform[2]);
      const [hx, hz] = [(o.width * c + o.depth * s) / 2, (o.width * s + o.depth * c) / 2];
      return cote === 'w' ? ou(id).x - hx - 0.07 : cote === 'n' ? ou(id).z - hz - 0.07 : 5.93 - ou(id).z - hz;
    }),
  );

beforeEach(() => poser(REPAS()));

it('au large, il va où le doigt l’amène', () => {
  glisser(TOUS, 0.4, -0.3);
  expect(parti(TOUS).x).toBeCloseTo(0.4, 4);
  expect(parti(TOUS).z).toBeCloseTo(-0.3, 4);
});

it.each([
  ['à gauche', -3.4, 0.2, 'w'],
  ['en haut', 0.3, -3, 'n'],
  ['en bas', -0.2, 3.1, 's'],
] as const)('contre le mur %s : tout le bloc s’arrête, à touche-touche, et glisse le long', (_nom, dx, dz, cote) => {
  glisser(TOUS, dx, dz);
  const d = parti(TOUS);
  horsDesMurs(TOUS);
  expect(vide(TOUS, cote)).toBeGreaterThan(-0.001);
  expect(vide(TOUS, cote)).toBeLessThan(0.01);
  // Le mur n'arrête que ce qu'il arrête : le long de lui, le doigt commande.
  if (cote === 'w') expect(d.z).toBeCloseTo(dz, 3);
  else expect(d.x).toBeCloseTo(dx, 3);
});

it('dans un angle, il touche les deux murs', () => {
  glisser(TOUS, -3.5, -3.2);
  parti(TOUS);
  horsDesMurs(TOUS);
  for (const cote of ['w', 'n'] as const) {
    expect(vide(TOUS, cote)).toBeGreaterThan(-0.001);
    expect(vide(TOUS, cote)).toBeLessThan(0.01);
  }
});

it('sous le doigt déjà, avant le lâcher : les écarts restent, et personne n’est dans le mur', () => {
  /*
    Vu au banc : le doigt dans le mur, chaque meuble se dessinait retenu pour
    soi. Les chaises se serraient, puis tout se rouvrait au lâcher.
  */
  poser(REPAS());
  for (let i = 1; i <= 13; i++) st().deplacerMeubles(TOUS, -0.2 * i, 0.05 * i, { depuis: depart });
  expect(vide(TOUS, 'w')).toBeLessThan(0.01);
  const d = { x: ou('t').x - depart.t.x, z: ou('t').z - depart.t.z };
  for (const id of TOUS) {
    expect(ou(id).x - depart[id].x).toBeCloseTo(d.x, 6);
    expect(poserLibre(ou(id), { width: objet(id).width, depth: objet(id).depth, yaw: 0 }, MURS, facesDesMurs(MURS)).valide).toBe(true);
  }
  // Et il a glissé le long du mur, avec le doigt.
  expect(d.z).toBeCloseTo(0.65, 2);
});

it('un meuble laissé là l’arrête aussi', () => {
  poser([...REPAS(), meuble('lit', 'lit140', 3, 5)]);
  glisser(TOUS, 0, 0.9);
  parti(TOUS);
  for (const id of TOUS) expect([id, seGenent(objet(id), objet('lit'))]).toEqual([id, false]);
});

it('il ne se pose jamais à cheval sur une cloison ; passé tout entier, il change de pièce', () => {
  glisser(TOUS, 3, 0);
  parti(TOUS);
  horsDesMurs(TOUS);
  expect(new Set(TOUS.map((id) => ou(id).x < 6)).size).toBe(1);
  poser(REPAS());
  glisser(TOUS, 6, 0);
  expect(parti(TOUS).x).toBeCloseTo(6, 3);
  expect(new Set(TOUS.map((id) => objet(id).roomId))).toEqual(new Set(['r2']));
});

it('un membre déjà mal posé ne cloue pas le bloc', () => {
  // Une chaise qui mordait le mur avant le geste.
  poser([meuble('t', 'tableRepas', 1.2, 3), meuble('a', 'chaise', 0.2, 3, 90)]);
  glisser(['t', 'a'], 1, 0);
  expect(parti(['t', 'a']).x).toBeCloseTo(1, 3);
});

it('le verrouillé reste, les autres gardent leurs écarts', () => {
  poser(REPAS().map((o) => (o.id === 'd' ? ({ ...o, verrou: true } as ObjectData) : o)));
  glisser(TOUS, -3.4, 0);
  parti(['t', 'a', 'b', 'c']);
  expect(ou('d')).toEqual(depart.d);
});

it('un seul « Annuler », flèches comprises', () => {
  glisser(TOUS, -3.4, 0.2);
  st().undo();
  for (const id of TOUS) expect(ou(id)).toEqual(depart[id]);
  st().deplacerMeubles(TOUS, 0.01, 0, { ranger: true });
  expect(parti(TOUS).x).toBeCloseTo(0.01, 4);
});

it('au lâcher, le calcul tient dans une image', () => {
  poser(REPAS());
  const t0 = Date.now();
  glisser(TOUS, -3.5, -3.2);
  expect(Date.now() - t0).toBeLessThan(400);
});
