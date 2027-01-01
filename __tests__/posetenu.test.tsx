/**
 * CE QUI EST POSÉ, TENU FACE AU MUR — un objet posé sur un meuble perdait son ombre
 * de contact tant qu'on le tenait ; posé sur une étagère, il restait en l'air pendant
 * qu'on la déplaçait. La vue native est doublée : on lit ce qu'elle reçoit.
 */
const mockRecu: { quoi: string; id: string; flux?: number[]; p?: number[] }[] = [];
jest.mock('react-native-room-scan', () => ({
  scanEvents: { addListener: () => ({ remove() {} }) }, RoomScan: {}, RoomScanVisite: null, saitTenir: () => true,
  tenirUnObjet: (_c: string, id: string, flux: number[], p: number[]) => { mockRecu.push({ quoi: 'tenir', id, flux, p }); },
  bougerUnObjet: (_c: string, id: string, p: number[]) => { mockRecu.push({ quoi: 'bouger', id, p }); },
  lacherUnObjet: (_c: string, id: string) => { mockRecu.push({ quoi: 'lacher', id }); },
  estomperDesObjets: () => {},
}));
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}), removeItem: jest.fn(async () => {}) }));
import React from 'react';
import type { ObjectData } from 'react-native-room-scan';
import renderer, { act } from 'react-test-renderer';
import { objetNeuf } from '../src/components/mur/articles';
import { useObjetsTenus } from '../src/components/mur/useObjetsTenus';
import { catalogItem } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { CODE_OMBRE } from '../src/geometry/modeles3d';
import { faceDePose } from '../src/geometry/poserAuMur';
import { placeSur } from '../src/geometry/posesSurMeubles';
import { buildScene } from '../src/geometry/scene3d';
import { MAQUETTE } from '../src/ui/maquette';

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
const PIECE = [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 4), mur('s', 4, 4, 0, 4), mur('o', 0, 4, 0, 0)];
const FACE = faceDePose(PIECE, 'n', { x: 2, z: 2 })!;
const au = (id: string, cle: string, x: number, y: number, retrait = 0): ObjectData => {
  const i = catalogItem(cle)!;
  const o = { ...objetNeuf(i, 'r', FACE, { x, y, w: i.w, h: i.h, d: i.d }, 0), id };
  const t = [...o.transform];
  t[12] += FACE.nx * retrait;
  t[14] += FACE.nz * retrait;
  return { ...o, transform: t };
};
const bougeDe = (o: ObjectData, dx: number, dy = 0): ObjectData => {
  const t = [...o.transform];
  t[12] += FACE.ux * dx;
  t[13] += dy;
  t[14] += FACE.uz * dx;
  return { ...o, transform: t };
};
/** Les hauteurs de ses ombres, dans la pièce. */
const ombres = (id: string): number[] => {
  const vue = mockRecu.filter((r) => r.id === id);
  const bati = vue.filter((r) => r.quoi === 'tenir').at(-1)!;
  const k = vue.at(-1)!;
  const leve = k.quoi === 'bouger' ? k.p![1] : 0;
  const out: number[] = [];
  for (let i = 0, v = bati.flux!; i < v.length; i += 8 + v[i + 6] * 8 + v[i + 7]) {
    if (v[i] === CODE_OMBRE) for (let s = 0; s < v[i + 6]; s++) out.push(Math.round((v[i + 8 + s * 8 + 1] + leve) * 100) / 100);
  }
  return [...new Set(out)];
};
const ici = (id: string) => mockRecu.filter((r) => r.id === id).at(-1)!.p!;

let prise: ReturnType<typeof useObjetsTenus>;
const Essai = ({ tous, tenus, hors }: { tous: ObjectData[]; tenus: string[]; hors: (ids: string[]) => void }) => {
  const scene = buildScene(PIECE, [], tous, { palette: MAQUETTE, rooms: [{ id: 'r', name: 'Salon', wallIds: ['n', 'e', 's', 'o'] }] as never, showSurfaces: true });
  prise = useObjetsTenus({ cle: 'c', scene, orbite: [2, 1.5, 9, 2, 1.2, 0, 50], face: FACE, enFace: [], objets: tous.filter((o) => tenus.includes(o.id)), tous, solY: 0, posee: true, onHors: hors });
  return null;
};
const montrer = (tous: ObjectData[], tenus: string[]) => {
  mockRecu.length = 0;
  const hors = jest.fn();
  let r!: renderer.ReactTestRenderer;
  act(() => { r = renderer.create(<Essai tous={tous} tenus={tenus} hors={hors} />); });
  return { hors, ecrire: (t: ObjectData[]) => act(() => r.update(<Essai tous={t} tenus={tenus} hors={hors} />)) };
};

it.each([
  ['lampeChevet', 'commode', 1], ['tvPied', 'meubleTv', 0.4], ['microOndes', 'meubleBas80', 0.9], ['vaseFleurs', 'buffet', 0.85], ['barreDeSon', 'meubleTv', 0.4],
])('%s sur %s : son ombre reste au plateau pendant qu’on le tient', (objet, sur, h) => {
  const [p, o] = [au('p', sur, 2, 0), au('o', objet, 2, h, 0.02)];
  montrer([p, o], ['o']);
  expect(ombres('o')).toEqual([h]);
  act(() => prise.bouger(bougeDe(o, 0.05)));
  expect(ombres('o')).toEqual([h]);
  expect(ici('o')[0]).toBeCloseTo(o.transform[12] + FACE.ux * 0.05, 5);
  // Soulevé, il n'en a plus ; reposé, elle revient.
  act(() => prise.bouger(bougeDe(o, 0, 0.5)));
  expect(ombres('o')).toEqual([]);
  act(() => prise.bouger(o));
  expect(ombres('o')).toEqual([h]);
});

it('ce qu’on a posé sur une étagère la suit sous le doigt, et rien ne se refait', () => {
  const e = { ...au('e', 'etagereFlottante', 2, 1.3), attributes: ['Garniture:vide'] };
  const plante = placeSur(e, au('v', 'petitePlante', 2.1, 1.5), { x: e.transform[12], z: e.transform[14] }, 0, [e], 0)!;
  const { hors, ecrire } = montrer([e, plante], ['e']);
  // Tenue elle aussi : sans cela elle restait dans le lot, en l'air.
  expect(hors.mock.calls[0][0]).toEqual(expect.arrayContaining(['e', 'v']));
  const batis = () => mockRecu.filter((r) => r.quoi === 'tenir').length;
  const n = batis();
  const la = bougeDe(e, 0.4, 0.2);
  act(() => prise.bouger(la));
  expect(ici('v')[0]).toBeCloseTo(plante.transform[12] + FACE.ux * 0.4, 5);
  expect(ici('v')[1]).toBeCloseTo(0.2, 5);
  expect(ombres('v').length).toBe(1);
  expect(batis()).toBe(n);
  // Lâchée : le plan dit la même chose, rien ne saute.
  const avant = ici('v');
  ecrire([la, bougeDe(plante, 0.4, 0.2)]);
  expect(ici('v')).toEqual(avant);
  expect(batis()).toBe(n);
});
