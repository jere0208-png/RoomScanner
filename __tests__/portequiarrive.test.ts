/**
 * LA PORTE QUI ARRIVE AVEC SON MUR devant un meuble que rien ne tenait : il se décale
 * d'un pas s'il en a la place ; sinon il reste, et la porte rougit sur le plan.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import { catalogItem } from '../src/geometry/catalogue';
import { roomParts } from '../src/geometry/floorplan';
import { meublePose, pieceAMeubler } from '../src/geometry/pieceAMeubler';
import { jugerSurPlace } from '../src/geometry/poseMeubles';
import { porteurDe } from '../src/geometry/posesSurMeubles';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const geometrie = () => JSON.stringify([st().walls, st().openings, st().objects, st().rooms, st().fixtures]);

describe('la porte qui arrive avec son mur', () => {
  /** Chambre de 4 × 3,2, sa porte au milieu du mur de gauche ; un meuble au large, devant elle. */
  const chambre = (cle: string, x: number, z: number, plus = {}) => {
    st().commencerAuClavier();
    st().addRoomBox(4, 3.2, 'Chambre');
    useScanStore.setState({ openings: [], objects: [] });
    const gauche = st().walls.find((w) => Math.abs(w.a.x - w.b.x) < 1e-6 && Math.min(...st().walls.map((v) => v.a.x)) === w.a.x)!;
    expect(st().addOpening(gauche.id, 'door', [0.35, 0.65])).toBeDefined();
    const o = st().addObject(catalogItem(cle)!, x, z);
    useScanStore.setState({ objects: st().objects.map((q) => ({ ...q, transform: q.transform.map((v, i) => (i === 12 ? x : i === 14 ? z : v)), ...plus })) });
    return { gauche: gauche.id, o };
  };
  const barree = (id: string) => {
    const p = roomParts(st().walls, st().rooms)[0];
    return jugerSurPlace(pieceAMeubler(st(), p, [], 0)!, meublePose(st().objects.find((x) => x.id === id)!, 0)).some((d) => d.sorte === 'porte');
  };
  const ou = (id: string) => [12, 14].map((i) => st().objects.find((x) => x.id === id)!.transform[i]);

  it.each(['tableBasse', 'commode', 'fauteuil'])('%s au large : il se décale d’un pas, et un seul « Annuler » rend tout', (cle) => {
    const { gauche, o } = chambre(cle, 1.75, 1.5);
    expect(barree(o)).toBe(false);
    const [avant, la] = [geometrie(), ou(o)];
    st().moveWall(gauche, 0.75, 0, false);
    expect([cle, barree(o)]).toEqual([cle, false]);
    const pas = Math.hypot(ou(o)[0] - la[0], ou(o)[1] - la[1]);
    expect([cle, pas > 0.01 && pas < 0.8]).toEqual([cle, true]);
    st().undo();
    expect(geometrie()).toBe(avant);
  });

  it('ce qu’il porte vient avec lui', () => {
    const { gauche, o } = chambre('commode', 1.75, 1.5);
    const lampe = st().addObject(catalogItem('livresPoses')!, 1.75, 1.5);
    const porte = () => porteurDe(st().objects.find((x) => x.id === lampe)!, st().objects, 0)?.id;
    expect(porte()).toBe(o);
    const la = ou(o);
    st().moveWall(gauche, 0.75, 0, false);
    expect(ou(o)).not.toEqual(la);
    expect(porte()).toBe(o);
  });

  it('verrouillé, ou sans place : il reste où il est, et la porte le dit', () => {
    const { gauche, o } = chambre('commode', 1.75, 1.5, { verrou: true });
    const la = ou(o);
    st().moveWall(gauche, 0.75, 0, false);
    expect([ou(o), barree(o)]).toEqual([la, true]);
  });

  it('une porte qui ne gêne personne ne déplace personne', () => {
    const { gauche, o } = chambre('commode', 3, 1.5);
    const la = ou(o);
    st().moveWall(gauche, 0.3, 0, false);
    expect(ou(o)).toEqual(la);
  });
});
