/**
 * LA PLAQUE DE 60 ET LES DOUCHES S'ADOSSENT COMME LES AUTRES — testeur 3D du
 * tour 5 : la plaque de 80, l'évier, la baignoire venaient dos au mur, pas
 * celle de 60 ni les deux douches ; la plaque dépassait de 3 cm du plan de
 * travail. Et posée sur un îlot, elle ne part pas se coller au mur.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { catalogItem } from '../src/geometry/catalogue';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const NU = 0.07;
const W = 4.4;
const D = 3.8;
beforeEach(() => {
  st().reset();
  st().commencerAuClavier();
  st().addRoomRect({ x: 0, z: 0 }, { x: W, z: D }, 'Pièce');
});
const pose = (key: string, x: number, z: number) => {
  const id = st().addObject(catalogItem(key)!, x, z);
  const o = st().objects.find((q) => q.id === id)!;
  return { x: o.transform[12], z: o.transform[14], dos: { x: o.transform[8], z: o.transform[10] } };
};

it.each(['plaque', 'plaque80', 'douche', 'doucheItalienne'])('%s, lâchée près d’un mur : dos au nu, l’avant vers la pièce', (key) => {
  const it = catalogItem(key)!;
  const nord = pose(key, 2.2, 0.55);
  expect(nord.z).toBeCloseTo(NU + it.d / 2, 2);
  expect(nord.dos.z).toBeCloseTo(-1, 3);
  st().reset();
  st().commencerAuClavier();
  st().addRoomRect({ x: 0, z: 0 }, { x: W, z: D }, 'Pièce');
  const ouest = pose(key, 0.6, 1.9);
  expect(ouest.x).toBeCloseTo(NU + it.d / 2, 2);
  expect(ouest.dos.x).toBeCloseTo(-1, 3);
});

it('la plaque s’aligne sur le meuble bas d’à côté', () => {
  const bas = pose('meubleBas', 1, 0.45);
  const plaque = pose('plaque', 1.6, 0.45);
  expect(plaque.z).toBeCloseTo(bas.z, 3);
});

it.each(['plaque', 'plaque80', 'doucheItalienne'])('%s au milieu de la pièce y reste', (key) => {
  expect(pose(key, 2.2, 1.9)).toMatchObject({ x: 2.2, z: 1.9 });
});

it.each([
  ['au milieu', 2.6, 2.2],
  // L'îlot en presqu'île, un bout au mur : c'est là que le mur est à portée.
  ['contre un mur', 0.67, 1.9],
])('sur un îlot %s, la plaque garde le sens de l’îlot, à son bord', (_, x, z) => {
  const ilot = pose('ilot', x, z);
  const plaque = pose('plaque', x, z);
  expect(plaque.dos.z).toBeCloseTo(ilot.dos.z, 3);
  expect(plaque.x).toBeCloseTo(ilot.x, 2);
  expect(Math.abs(plaque.z - ilot.z)).toBeCloseTo(0.9 / 2 + 0.6 / 2, 2);
});
