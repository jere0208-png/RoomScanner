/**
 * OÙ VA LE PETIT OBJET TOUCHÉ AU CATALOGUE — superviseur, 01/01/2027. Dans une
 * cuisine scannée, le meuble bas plein, le vase se posait sur les plaques de
 * cuisson, et l'app disait « posé sur le lave-linge ». Et le séjour à demi hors de
 * l'écran, il partait sur une table qu'on ne voyait pas.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));
import type { ObjectData } from 'react-native-room-scan';
import { CATALOG_ITEMS, catalogItem } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { porteurDe, sePose } from '../src/geometry/posesSurMeubles';
import { phraseDeLaPose } from '../src/store/libelleDuGeste';
import { useScanStore } from '../src/store/scanStore';

const SOL = -0.35;
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: SOL + 1.25, roomId: 'c', deuxFaces: true });
const MURS = [mur('n', 0, 0, 3.6, 0), mur('e', 3.6, 0, 3.6, 3), mur('s', 3.6, 3, 0, 3), mur('o', 0, 3, 0, 0)];
const boite = (id: string, category: string, x: number, z: number, [width, depth, height]: number[], bas = 0, plus: object = {}): ObjectData =>
  ({ id, category, roomId: 'c', width, depth, height, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, SOL + bas + height / 2, z, 1], ...plus }) as ObjectData;
/** Le relevé du banc « cuisine », tel que l'app le range : un lave-linge sous les plaques, l'évier, le meuble bas, le frigo. */
const CUISINE = [
  boite('linge', 'washerDryer', 0.3, 2.69, [0.6, 0.62, 0.97]),
  boite('evier', 'sink', 0.902, 2.692, [0.603, 0.62, 0.97], 0, { modele: 'evier' }),
  boite('plaque', 'stove', 0.3, 2.685, [0.58, 0.51, 0.05], 0.926),
  boite('haut1', 'storage', 0.599, 2.812, [1.208, 0.38, 0.52], 1.7),
  boite('bas', 'storage', 1.95, 2.69, [1.4, 0.6, 0.97]),
  boite('haut2', 'storage', 1.95, 2.79, [1.4, 0.4, 0.78], 1.47),
  boite('frigo', 'refrigerator', 3.277, 2.66, [0.65, 0.65, 1.9]),
];
const st = () => useScanStore.getState();
const la = (id: string) => st().objects.find((o) => o.id === id)!;
const monter = (objects: ObjectData[], rooms: object[] = [{ id: 'c', name: 'Cuisine', kind: 'kitchen', floor: null, wallIds: MURS.map((m) => m.id) }], walls = MURS) => {
  st().reset();
  useScanStore.setState({ walls, openings: [], objects, rooms } as never);
};
const surLui = (o: ObjectData, x: ObjectData) =>
  Math.abs(o.transform[12] - x.transform[12]) < (o.width + x.width) / 2 - 0.03 && Math.abs(o.transform[14] - x.transform[14]) < (o.depth + x.depth) / 2 - 0.03;
const dessous = (o: ObjectData) => o.transform[13] - o.height / 2 - SOL;
const POSABLES = CATALOG_ITEMS.filter((i) => sePose(i.key));

describe('dans une cuisine relevée', () => {
  it.each(POSABLES.map((i) => i.key))('%s, huit fois de suite : jamais sur les plaques, ni dans l’évier', (cle) => {
    monter(CUISINE);
    for (let n = 0; n < 8; n++) {
      const o = la(st().addObject(catalogItem(cle)!, 1.8, 1.2, true));
      const sur = porteurDe(o, st().objects, SOL);
      expect([n, sur ? 'porté' : dessous(o)]).toEqual([n, sur ? 'porté' : expect.closeTo(0, 3)]);
      if (!sur) continue;
      expect([n, sur.id, surLui(o, CUISINE[2])]).toEqual([n, sur.id, false]);
      // Autour de la cuve, sur le plan : jamais au fond.
      if (sur.id === 'evier') expect(dessous(o)).toBeGreaterThan(0.93);
    }
  });
  it('glissé au doigt sur les plaques, il se range à côté ou descend, jamais dessus', () => {
    monter([...CUISINE, boite('v', 'vase', 1.8, 1, [0.26, 0.26, 0.42], 0, { modele: 'vaseFleurs' })]);
    st().setObjectCenter('v', 0.3, 2.69, true);
    expect(dessous(la('v')) > 0.5 && surLui(la('v'), CUISINE[2])).toBe(false);
  });
  it('sur un meuble de cuisine, on dit « le plan de travail » ; ailleurs, le meuble garde son nom', () => {
    const vase = catalogItem('vaseFleurs')!;
    const dit = (sur: ObjectData, tous: ObjectData[]) => phraseDeLaPose(vase, '', { sur, tous, sol: SOL });
    expect(dit(CUISINE[4], CUISINE)).toBe('Vase de fleurs posé sur le plan de travail');
    expect(dit(CUISINE[0], CUISINE)).toBe('Vase de fleurs posé sur le plan de travail');
    const seul = boite('ll', 'washerDryer', 1, 1, [0.6, 0.6, 0.85]);
    expect(dit(seul, [seul, boite('d', 'shower', 2, 2, [0.9, 0.9, 2])])).toMatch(/lave-linge/);
    const buffet = boite('b', 'storage', 1, 1, [1.4, 0.42, 0.85]);
    expect(dit(buffet, [buffet])).toMatch(/rangement/);
    const pose = boite('m', 'storage', 1, 1, [0.8, 0.6, 0.9], 0, { modele: 'meubleBas80' });
    expect(dit(pose, [pose])).toBe('Vase de fleurs posé sur le plan de travail');
  });
});

describe('un meuble qu’on ne voit pas ne se choisit qu’en dernier', () => {
  const sejour = [boite('table', 'table', 0.8, 0.8, [1.2, 0.8, 0.75], 0, { modele: 'tableRepas' }), boite('tv', 'storage', 2.8, 2.7, [1.4, 0.4, 0.4], 0, { modele: 'meubleTv' })];
  const poser = (vus: string[]) => {
    monter(sejour, [{ id: 'c', name: 'Séjour', floor: null, wallIds: MURS.map((m) => m.id) }]);
    const o = la(st().addObject(catalogItem('vaseFleurs')!, 1.8, 1.5, true, (m) => vus.includes(m.id)));
    return porteurDe(o, st().objects, SOL)?.id;
  };
  it('la table visible ; sinon le meuble visible ; sinon la table cachée', () => {
    expect(poser(['table', 'tv'])).toBe('table');
    expect(poser(['tv'])).toBe('tv');
    expect(poser([])).toBe('table');
  });
});
