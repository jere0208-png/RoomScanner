/**
 * « ACCROCHÉ AU MUR » OU « POSÉ AU SOL » — tranché par les superviseurs
 * (1/01/2027). La carte « Quel meuble ? » disait « 1,10 × 0,36 m » : une
 * lectrice sur deux ne savait pas lequel était au mur. La mesure ne reste que
 * là où ces mots ne départagent pas, ou ne seraient pas vrais.
 */
import type { ObjectData } from 'react-native-room-scan';
import { posesDeLaPile } from '../src/geometry/empiles';
import type { WallSeg } from '../src/geometry/floorplan';

const SOL = -1.2;
const murs: WallSeg[] = [{ id: 'n', type: 'wall', a: { x: 0, z: 0 }, b: { x: 5, z: 0 }, height: 2.5, yCenter: SOL + 1.25 }];
const meuble = (id: string, category: string, w: number, d: number, h: number, base = 0, z = 0.07 + d / 2, plus = {}): ObjectData =>
  ({ id, category, width: w, depth: d, height: h, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2, SOL + base + h / 2, z, 1], ...plus }) as ObjectData;
const poses = (pile: ObjectData[], autres: ObjectData[] = []) => pile.map((o) => posesDeLaPile(pile, [...pile, ...autres], murs, []).get(o.id) ?? null);

const BAS = meuble('bas', 'storage', 1.2, 0.6, 0.9);
const HAUT = meuble('haut', 'storage', 1.1, 0.36, 0.72, 1.45);

it('le meuble haut et le meuble bas', () => {
  expect(poses([HAUT, BAS])).toEqual(['Accroché au mur', 'Posé au sol']);
});
it('s’accorde : une télévision accrochée, une table posée', () => {
  expect(poses([meuble('tv', 'television', 1.2, 0.08, 0.7, 1.1), meuble('t', 'table', 1.2, 0.7, 0.75)])).toEqual(['Accrochée au mur', 'Posée au sol']);
});
it('deux lignes qui se liraient pareil gardent leur mesure, et elles seules', () => {
  const chaise = meuble('c', 'chair', 0.45, 0.45, 0.9);
  expect(poses([HAUT, meuble('t', 'table', 1.2, 0.7, 0.75), chaise])).toEqual(['Accroché au mur', null, null]);
  // « Posé » et « Posée » ne départagent pas mieux.
  expect(poses([BAS, chaise])).toEqual([null, null]);
});
it('posé sur un autre, il n’est ni au sol ni au mur : sa mesure', () => {
  expect(poses([HAUT, meuble('four', 'oven', 0.5, 0.4, 0.3, 0.9), BAS])).toEqual(['Accroché au mur', null, 'Posé au sol']);
});
it('en l’air loin des murs (suspension, caisson de plafond) : sa mesure', () => {
  expect(poses([meuble('k', 'storage', 1, 0.4, 0.3, 2.2, 2)])).toEqual([null]);
});
