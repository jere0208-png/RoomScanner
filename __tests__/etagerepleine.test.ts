/**
 * LÂCHÉ SUR UNE ÉTAGÈRE MURALE PLEINE : il passait au travers et finissait par terre,
 * juste dessous. Il s'y pose s'il y a un creux, sinon il reste où il était et l'app le dit.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import { catalogItem } from '../src/geometry/catalogue';
import { roomParts, type Pt } from '../src/geometry/floorplan';
import { porteurDe } from '../src/geometry/posesSurMeubles';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';

const st = () => useScanStore.getState();
const aire = (nom: string) => roomParts(st().walls, st().rooms).find((p) => p.roomId === st().rooms.find((r) => r.name === nom)!.id)!.surface!;

describe('lâché sur une étagère murale', () => {
  const MURALES = ['etagereFlottante', 'etagereEquerres', 'etagereTablettes', 'etagereCremaillere', 'etagereCuisine', 'meubleHaut', 'armoireToilette'];
  const OBJETS = ['livresPoses', 'bougies', 'petitePlante', 'vaseFleurs', 'cadrePose', 'lampeChevet', 'enceinte'];
  const salon = () => {
    st().commencerAuClavier();
    st().addRoomLibre(5, 4, 'Salon', { auNu: true });
    const s = aire('Salon').nu!;
    return { x: (Math.min(...s.map((p) => p.x)) + Math.max(...s.map((p) => p.x))) / 2, z: Math.min(...s.map((p) => p.z)) };
  };
  const centre = (id: string) => {
    const o = st().objects.find((x) => x.id === id)!;
    return { x: o.transform[12], z: o.transform[14] };
  };
  const glisser = (id: string, p: Pt) => {
    st().setObjectCenter(id, p.x, p.z, true);
    st().rangerMeuble(id, p.x, p.z);
  };

  it.each(MURALES)('%s garnie ou trop haute : il s’y pose s’il y trouve un creux, sinon il reste sur sa table et on lit pourquoi', (cle) => {
    for (const quoi of OBJETS) {
      const p = salon();
      const m = catalogItem(cle)!;
      const e = st().addObject(m, p.x, p.z + m.d / 2 + 0.005);
      const table = st().addObject(catalogItem('tableRepas')!, p.x, p.z + 2.5);
      const o = st().addObject(catalogItem(quoi)!, centre(table).x, centre(table).z);
      const chez = () => porteurDe(st().objects.find((x) => x.id === o)!, st().objects, 0)?.id;
      expect([quoi, chez()]).toEqual([quoi, table]);
      const avant = JSON.stringify(st().objects);
      useAstuce.setState({ courante: null, file: [] });
      glisser(o, centre(e));
      if (chez() === e) continue;
      expect([quoi, JSON.stringify(st().objects) === avant]).toEqual([quoi, true]);
      expect(JSON.stringify(useAstuce.getState())).toMatch(/: pas de place sur /);
    }
  });

  it('vide, elle le reçoit ; venu du sol, il passe dessous ; à côté, il descend toujours au sol', () => {
    const p = salon();
    const m = catalogItem('etagereFlottante')!;
    const e = st().addObject(m, p.x, p.z + m.d / 2 + 0.005);
    const table = st().addObject(catalogItem('tableRepas')!, p.x, p.z + 2.5);
    const o = st().addObject(catalogItem('livresPoses')!, centre(table).x, centre(table).z);
    const sur = () => porteurDe(st().objects.find((x) => x.id === o)!, st().objects, 0)?.id;
    glisser(o, { x: p.x + 1.9, z: p.z + 1.2 });
    expect(sur()).toBeUndefined();
    glisser(o, centre(e));
    expect([sur(), centre(o).z < p.z + 0.4]).toEqual([undefined, true]);
    glisser(o, centre(table));
    expect(sur()).toBe(table);
    useScanStore.setState({ objects: st().objects.map((x) => (x.id === e ? { ...x, attributes: ['Garniture:vide'] } : x)) });
    glisser(o, centre(e));
    expect(sur()).toBe(e);
  });
});
