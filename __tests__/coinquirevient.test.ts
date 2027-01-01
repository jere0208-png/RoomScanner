/**
 * UN COIN TIRÉ QUI REVIENT À SA PLACE N'A PAS BOUGÉ — pas même de seize microns.
 *
 * Juge de la fonction : « déplacer un coin puis Annuler retire aussi le geste d'avant ».
 * Le doigt tirait le coin de quelques centimètres, l'équerre le ramenait à l'angle
 * droit EXACT, à quelques microns du relevé. À l'œil, rien n'a bougé, et « Annuler »
 * défait donc à raison le geste d'avant ; mais le plan, lui, avait bougé en silence.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}), removeItem: jest.fn(async () => {}) }));
import { appartementExemple } from '../src/data/exemple';
import type { WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
/** Un relevé : ses coins sont à quelques microns de l'équerre. */
const E = 0.000016;
const RELEVE = [mur('n', 0, 0, 5, E), mur('e', 5, E, 5 - E, 4), mur('s', 5 - E, 4, 0, 4 - E), mur('o', 0, 4 - E, 0, 0)];
const poser = (walls: WallSeg[]) => {
  st().reset();
  useScanStore.setState({ screen: 'result', walls, openings: [], objects: [], rooms: [{ id: 'r', name: 'Salon', wallIds: walls.map((w) => w.id), floor: null }] as never });
};
const photo = () => ({ walls: st().walls, openings: st().openings, objects: st().objects, fixtures: st().fixtures, rooms: st().rooms });
const ecart = (a: WallSeg[], b: WallSeg[]) => Math.max(...a.map((w, i) => Math.max(...(['a', 'b'] as const).map((k) => Math.hypot(w[k].x - (b[i]?.[k].x ?? 9), w[k].z - (b[i]?.[k].z ?? 9))))));

let maintenant = 1e12;
beforeEach(() => jest.spyOn(Date, 'now').mockImplementation(() => maintenant));
afterEach(() => jest.restoreAllMocks());

it('le coin ramené par l’équerre rend le plan tel quel, et « Annuler » défait le geste qu’on voit', () => {
  poser(RELEVE);
  st().setRoomName('r', 'Bureau');
  const avant = photo();
  // Le rythme d'un vrai doigt : une seconde et demie entre deux gestes.
  maintenant += 1500;
  st().poserLeCoin('e', 'a', { x: 5.04, z: 0.03 });
  expect(photo()).toEqual(avant);
  st().undo();
  expect(st().rooms[0].name).toBe('Salon');
  expect(st().walls).toEqual(RELEVE);
  st().redo();
  expect(photo()).toEqual(avant);
});

it('un coin qui bouge pour de bon garde son propre « Annuler »', () => {
  poser(RELEVE);
  st().setRoomName('r', 'Bureau');
  const avant = photo();
  maintenant += 1500;
  st().poserLeCoin('e', 'a', { x: 5.9, z: 0.7 });
  expect(ecart(st().walls, avant.walls)).toBeGreaterThan(0.3);
  st().undo();
  expect(photo()).toEqual(avant);
  st().undo();
  expect(st().rooms[0].name).toBe('Salon');
});

/*
  TOUS LES COINS DE L'EXEMPLE, tirés de tous les côtés, tourné de quatre façons : chaque
  geste bouge et s'annule seul, ou ne bouge rien du tout. Jamais entre les deux.
*/
it('aucun coin ne bouge en silence', () => {
  const ex = appartementExemple();
  const vus = { gestes: 0, rien: 0 };
  for (const t of [0, 0.0006, 0.31, 1.2]) {
    const tourne = (p: { x: number; z: number }) => ({ x: p.x * Math.cos(t) - p.z * Math.sin(t) + 0.000013 * Math.sin(p.x * 77), z: p.x * Math.sin(t) + p.z * Math.cos(t) + 0.000013 * Math.cos(p.z * 77) });
    const murs = ex.walls.map((w) => ({ ...w, a: tourne(w.a), b: tourne(w.b) }));
    const baies = ex.openings.map((w) => ({ ...w, a: tourne(w.a), b: tourne(w.b) }));
    for (const w of murs.slice(0, 8)) {
      for (const [dx, dz] of [[0.04, 0.02], [-0.06, 0.05], [0.02, -0.09], [0.5, 0.4]]) {
        st().reset();
        useScanStore.setState({ screen: 'result', walls: murs, openings: baies, objects: [], rooms: ex.rooms });
        const nom = st().rooms[0].name;
        st().setRoomName(st().rooms[0].id, 'Essai');
        const avant = photo();
        maintenant += 1500;
        st().poserLeCoin(w.id, 'a', { x: w.a.x + dx, z: w.a.z + dz });
        vus.gestes++;
        if (st().walls.length === avant.walls.length && ecart(st().walls, avant.walls) < 5e-5) {
          vus.rien++;
          expect(st().walls).toEqual(avant.walls);
        } else {
          st().undo();
          expect(st().walls).toEqual(avant.walls);
          expect(st().rooms[0].name).toBe('Essai');
        }
        st().undo();
        expect(st().rooms[0].name).toBe(nom);
      }
    }
  }
  if (process.env.TABLEAU) console.info(JSON.stringify(vus));
  expect(vus.rien).toBeGreaterThan(0);
}, 60000);
