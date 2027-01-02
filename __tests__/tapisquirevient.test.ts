/**
 * LE TAPIS DE BAIN ÉCARTÉ REVIENT DEVANT (vote 91) — faute de place, il passe sur le côté ;
 * la place revenue, il y retourne, même le plan fermé et rouvert entre-temps. Le souvenir
 * se lisait dans la mémoire de la séance : rouvert, le plan l'avait oublié.
 */
const mockDisque = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null), setItem: jest.fn(async (k: string, v: string) => void mockDisque.set(k, v)), removeItem: jest.fn(async (k: string) => void mockDisque.delete(k)),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, mockDisque.get(x) ?? null])), multiRemove: jest.fn(async () => undefined), getAllKeys: jest.fn(async () => [...mockDisque.keys()]),
}));
import type { ObjectData } from 'react-native-room-scan';
import { catalogItem } from '../src/geometry/catalogue';
import { saPlaceVoulue, sonBain } from '../src/geometry/compagnons';
import type { WallSeg } from '../src/geometry/floorplan';
import { finirLeGeste } from '../src/store/geste';
import { SCHEMA_PLAN, useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const la = (id: string) => st().objects.find((o) => o.id === id)!;
let heure = 1e12;
const geste = () => { finirLeGeste(); jest.spyOn(Date, 'now').mockReturnValue((heure += 5000)); };
const seg = (type: string, id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type, a: { x: ax, z: az }, b: { x: bx, z: bz }, height: type === 'wall' ? 2.5 : 2.04, yCenter: type === 'wall' ? 1.25 : 1.02 }) as unknown as WallSeg;
function meuble(id: string, modele: string, x: number, z: number, cap = 0): ObjectData {
  const m = catalogItem(modele)!;
  const [c, s] = [Math.cos((cap * Math.PI) / 180), Math.sin((cap * Math.PI) / 180)].map((v) => Math.round(v * 1e9) / 1e9);
  return { id, category: m.category, modele, roomId: 'r1', width: m.w, depth: m.d, height: m.h, transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, (m.base ?? 0) + m.h / 2, z, 1] } as ObjectData;
}
/** Une salle d'eau de 4 × 3, la douche dos au mur du haut, son tapis devant elle. */
const ouvrir = (plus: ObjectData[] = []) => {
  st().reset();
  useScanStore.setState({
    walls: [seg('wall', 'n', 0, 0, 4, 0), seg('wall', 'e', 4, 0, 4, 3), seg('wall', 's', 4, 3, 0, 3), seg('wall', 'w', 0, 3, 0, 0)], openings: [seg('door', 'p', 0.15, 3, 0.9, 3)],
    objects: [meuble('d', 'douche', 2, catalogItem('douche')!.d / 2, 180), ...plus], rooms: [{ id: 'r1', name: 'Salle d’eau', floor: null, wallIds: ['n', 'e', 's', 'w'] }], screen: 'result', dirty: true,
  } as never);
  geste();
  const tapis = st().addObject(catalogItem('tapisBain')!, 2, 1.5, true)!;
  expect(sonBain(la(tapis), st().objects)?.id).toBe('d');
  return tapis;
};
const pose = (o: ObjectData) => [...o.transform.slice(0, 15), o.width, o.depth, o.height].map((v) => Math.round(v * 1e3) / 1e3 + 0);
const devant = (id: string) => { const [o, d] = [la(id), la('d')]; return Math.abs((o.transform[12] - d.transform[12]) * d.transform[0] + (o.transform[14] - d.transform[14]) * d.transform[2]) < 0.1 && (o.transform[14] - d.transform[14]) * -d.transform[0] > 0.4; };
/** Enregistré, puis rouvert depuis ce qui est écrit : rien ne reste en mémoire. */
const fermerEtRouvrir = () => {
  geste();
  st().saveAsCopy('Essai');
  const save = st().saves[0];
  const ecrit = JSON.parse(JSON.stringify(save));
  st().reset();
  useScanStore.setState({ saves: [ecrit], savesCharges: true } as never);
  st().openSave(ecrit.id);
  geste();
  return ecrit;
};
/** Un meuble arrive devant la douche : elle se pousse contre lui, le tapis passe sur le côté. */
const ecarter = () => {
  const id = ouvrir([meuble('ll', 'll', 2, 2.69)]);
  const voulu = pose(la(id));
  geste();
  st().setObjectCenter('d', 2, 1.65);
  st().rangerMeuble('d', 2, 1.65);
  expect(devant(id)).toBe(false);
  return { id, voulu };
};
const gestes: [string, () => void][] = [
  ['le meuble qui gênait s’en va', () => st().removeObject('ll')],
  ['il est poussé ailleurs', () => { st().setObjectCenter('ll', 3.6, 2.6); st().rangerMeuble('ll', 3.6, 2.6); }],
  ['la douche retourne à sa place', () => { st().setObjectCenter('d', 2, 0.45); st().rangerMeuble('d', 2, 0.45); }],
];
describe.each([['dans la séance', false], ['le plan fermé et rouvert', true]])('%s', (_n, rouvrir) => {
  it.each(gestes)('%s : il revient devant, sous le même « Annuler »', (_nom, faire) => {
    const { id } = ecarter();
    if (rouvrir) fermerEtRouvrir();
    const avant = st().objects;
    geste();
    faire();
    expect(devant(id)).toBe(true);
    // Il n'attend plus rien.
    expect((la(id) as { voulu?: unknown }).voulu).toBeUndefined();
    geste();
    st().undo();
    expect(st().objects).toEqual(avant);
    expect(devant(id)).toBe(false);
  });
  it('mis ailleurs à la main, il y reste ; sa couleur changée, il revient encore', () => {
    for (const main of [true, false]) {
      const { id } = ecarter();
      if (rouvrir) fermerEtRouvrir();
      geste();
      if (main) st().setObjectCenter(id, 0.6, 1);
      else useScanStore.setState({ objects: st().objects.map((o) => (o.id === id ? { ...o, teinte: '#AA3322' } : o)) });
      const ici = pose(la(id));
      geste();
      st().removeObject('ll');
      expect([main, devant(id)]).toEqual([main, !main]);
      if (main) expect(pose(la(id))).toEqual(ici);
      else expect(la(id).teinte).toBe('#AA3322');
    }
  });
  it('tant que la place manque, rien ne bouge', () => {
    const { id } = ecarter();
    if (rouvrir) fermerEtRouvrir();
    const ici = pose(la(id));
    geste();
    st().addObject(catalogItem('lavabo')!, 0.5, 0.5, true);
    expect(pose(la(id))).toEqual(ici);
  });
});
it('la porte qui l’écartait retirée, il revient aussi', () => {
  const id = ouvrir();
  geste();
  useScanStore.setState({ openings: [seg('door', 'p', 1.6, 3, 2.4, 3)] });
  st().setObjectCenter('d', 2, 1.6);
  st().rangerMeuble('d', 2, 1.6);
  expect(devant(id)).toBe(false);
  fermerEtRouvrir();
  st().removeOpening('p');
  expect(devant(id)).toBe(true);
});
it('un ancien plan s’ouvre sans changement : rien ne s’ajoute, rien ne bouge, et le format reste le même', () => {
  const id = ouvrir([meuble('ll', 'll', 3.6, 2.6)]);
  const avant = JSON.parse(JSON.stringify(st().objects));
  const ecrit = fermerEtRouvrir();
  expect(SCHEMA_PLAN).toBe(4);
  expect(JSON.parse(JSON.stringify(st().objects))).toEqual(avant);
  expect(JSON.stringify(ecrit)).not.toContain('voulu');
  expect(pose(la(id))).toEqual(pose(avant.find((o: ObjectData) => o.id === id)));
});
it('un souvenir abîmé ne fait rien tomber : il est oublié', () => {
  const { id } = ecarter();
  const d = la('d');
  for (const voulu of [null, {}, { la: [1], bain: [1, 1, 1], ici: [] }, { la: 'x', bain: null }, { la: Array(8).fill(NaN), bain: [1, 1, 1], ici: Array(8).fill(0) }]) expect(saPlaceVoulue({ ...la(id), voulu } as never, d)).toBeNull();
});
