/**
 * LA PLACE QUI RESTE SE CHERCHE DE PROCHE EN PROCHE. Deux mille places se sondaient
 * puis se triaient pour n'en lire que quelques-unes : la moitié de ce que coûte un
 * meuble qui suit son mur. La réponse, elle, ne bouge pas : `ATTENDU` a été écrit par
 * l'ancienne règle, sur quarante pièces tirées au hasard.
 */
jest.mock('../src/geometry/appearance', () => {
  const vrai = jest.requireActual('../src/geometry/appearance');
  return { ...vrai, pointInPolygon: jest.fn(vrai.pointInPolygon) };
});

import { pointInPolygon } from '../src/geometry/appearance';
import { placeQuiReste, type PieceAMeubler } from '../src/geometry/poseMeubles';
import { hasard } from '../tools/epreuves/scenesDuScan';

const sondes = pointInPolygon as jest.Mock;

/** Une pièce en L, plus ou moins pleine, sa porte, et un meuble lâché n'importe où : dedans, dans le recoin ou dehors. */
function cas(graine: number) {
  const h = hasard(graine);
  const [L, P] = [h.entre(2, 6), h.entre(2, 5)];
  const [l, p] = [L * h.entre(0.4, 0.9), P * h.entre(0.4, 0.9)];
  const contour = [{ x: 0, z: 0 }, { x: L, z: 0 }, { x: L, z: p }, { x: l, z: p }, { x: l, z: P }, { x: 0, z: P }];
  const meubles = Array.from({ length: graine % 9 }, (_, i) => ({ id: `m${i}`, category: 'storage', cx: h.entre(0, L), cz: h.entre(0, P), width: h.entre(0.4, 1.6), depth: h.entre(0.4, 1), yaw: h.entre(0, 3), bas: 0, haut: 1 }));
  const d = h.entre(0.1, 0.9);
  const piece: PieceAMeubler = { contour, portes: [{ a: { x: d, z: 0 }, b: { x: d + 0.8, z: 0 } }], zones: [[{ x: d, z: 0 }, { x: d + 0.8, z: 0 }, { x: d + 0.8, z: 0.8 }, { x: d, z: 0.8 }]], fenetres: [], meubles };
  const article = { cle: graine % 4 ? 'commode' : 'lit140', category: 'storage', width: h.entre(0.4, 1.8), depth: h.entre(0.3, 1.2), height: 0.9 };
  return { piece, article, pres: { x: h.entre(-0.5, L + 0.5), z: h.entre(-0.5, P + 0.5) }, cap: h.entre(0, 6), options: { adosse: graine % 3 === 1, mural: graine % 3 === 2 } };
}
const place = (graine: number) => {
  const { piece, article, pres, cap, options } = cas(graine);
  const r = placeQuiReste(piece, article, pres, cap, options);
  return r ? `${r.x.toFixed(6)} ${r.z.toFixed(6)} ${r.yaw.toFixed(6)}` : 'rien';
};
const GRAINES = Array.from({ length: 40 }, (_, i) => i);

const ATTENDU = [
  '2.155065 0.514807 0.000000',
  '0.374955 0.734517 1.570796',
  '1.675351 2.517493 0.000000',
  '2.100000 1.200000 6.834923',
  '1.881546 0.392408 -3.141593',
  '3.225592 2.775146 0.000000',
  '1.186927 0.337222 -3.141593',
  '0.400000 1.700000 2.213816',
  '1.268164 3.386241 -1.570796',
  '2.521692 0.687203 -1.570796',
  '0.213197 1.751994 1.570796',
  '0.235332 1.322269 1.570796',
  '1.200000 1.200000 1.411852',
  '1.987404 0.195293 -3.141593',
  '2.318727 0.224471 -3.141593',
  '0.220487 2.901186 1.570796',
  'rien',
  '1.711223 2.007988 0.000000',
  '0.700000 1.300000 3.285401',
  '1.859860 1.834634 -1.570796',
  '0.591206 1.153222 1.570796',
  '2.000000 1.500000 2.157740',
  '2.038301 0.438196 -3.141593',
  'rien',
  '1.282526 4.706843 0.000000',
  '2.493145 4.077143 0.000000',
  '1.833760 3.747832 0.000000',
  '0.276725 0.955714 1.570796',
  '2.864523 0.532431 -3.141593',
  '1.114130 1.906294 -1.570796',
  '0.424453 4.038787 0.000000',
  '0.440654 1.494332 1.570796',
  '1.093786 4.171872 0.000000',
  '0.412070 1.630565 1.570796',
  '4.089624 0.932613 -1.570796',
  '0.590889 3.104566 0.000000',
  '5.023017 1.906345 0.000000',
  '0.512727 3.966507 1.570796',
  '3.453742 3.428530 0.000000',
  '0.700000 2.900000 4.687722',
];

test('la même place qu’avant, sur quarante pièces', () => {
  expect(GRAINES.map(place)).toEqual(ATTENDU);
});

test('sans sonder toute la pièce quand la place est à côté', () => {
  const contour = [{ x: 0, z: 0 }, { x: 6, z: 0 }, { x: 6, z: 5 }, { x: 0, z: 5 }];
  sondes.mockClear();
  const r = placeQuiReste({ contour, portes: [], zones: [], fenetres: [], meubles: [] }, { cle: 'commode', category: 'storage', width: 1, depth: 0.5, height: 0.9 }, { x: 3, z: 2.5 }, 0);
  expect(r).toMatchObject({ yaw: 0 });
  // Trois mille, avant.
  expect(sondes.mock.calls.length).toBeLessThan(20);
});
