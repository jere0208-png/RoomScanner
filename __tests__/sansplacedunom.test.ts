/**
 * CHERCHER OÙ ÉCRIRE LE NOM D'UNE PIÈCE coûte dix fois son contour. Un geste qui
 * essaie un plan ne l'écrit pas : au lâcher d'un coin et à chaque longueur tapée, on
 * le cherchait pourtant pour chaque pièce, plusieurs fois. Ici on compte ces
 * recherches, et l'on vérifie que la porte qui en a vraiment besoin l'obtient encore.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
jest.mock('../src/geometry/floorplan', () => {
  const vrai = jest.requireActual('../src/geometry/floorplan');
  return { ...vrai, roomParts: jest.fn(vrai.roomParts) };
});

import { logementPret } from '../src/data/logements';
import { checkPlan } from '../src/geometry/diagnostics';
import { normaleVersLaPiece, roomParts, segLength, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { seDefait } from '../src/geometry/longueurSure';
import { battantsDesPortes } from '../src/geometry/passage';
import { suivreLesMursBouges } from '../src/geometry/suivreLeMur';
import { useScanStore } from '../src/store/scanStore';

const noms = roomParts as jest.Mock;
const plan = () => JSON.parse(JSON.stringify(logementPret('t3'))) as any;
const tire = (p: any, de: Pt) => {
  const ici = (q: Pt) => Math.hypot(q.x - de.x, q.z - de.z) < 1e-6;
  const la = (q: Pt) => (ici(q) ? { x: q.x + 0.3, z: q.z + 0.2 } : q);
  return { ...p, walls: p.walls.map((w: WallSeg) => ({ ...w, a: la(w.a), b: la(w.b) })) };
};

describe('un geste ne cherche pas la place des noms', () => {
  test('ce qui tient au mur le suit, sans un nom', () => {
    const p = { ceiling: [], ...plan() };
    const apres = tire(p, p.walls[0].a);
    noms.mockClear();
    const suite = suivreLesMursBouges(p, apres);
    expect(suite.objects).not.toBe(apres.objects);
    expect(noms).not.toHaveBeenCalled();
  });

  test('« ce plan se défait-il ? » et le contrôle du plan, sans un nom', () => {
    const p = plan();
    noms.mockClear();
    seDefait(p, tire(p, p.walls[0].a), 0);
    checkPlan(p.walls, p.rooms, p.openings);
    expect(noms).not.toHaveBeenCalled();
  });

  test('une longueur tapée : aucun nom pour les plans essayés en route', () => {
    const st = () => useScanStore.getState();
    st().ouvrirLogement('t3');
    const mur = st().walls.find((w) => w.id === 'refend')!;
    const long = segLength(mur);
    noms.mockClear();
    const depart = st().walls;
    st().setWallLength('refend', +(long + 0.4).toFixed(2), { auNu: true });
    expect(segLength(st().walls.find((w) => w.id === 'refend')!)).toBeGreaterThan(long + 0.3);
    // Celui d'avant est gardé, celui d'après va se dessiner : ces noms-là servent.
    const servent = new Set([...depart, ...st().walls]);
    const enRoute = noms.mock.calls.filter(([murs]: [WallSeg[]]) => murs.some((w) => !servent.has(w)));
    expect(enRoute).toHaveLength(0);
  });

  test('la porte rattachée à une pièce qu’elle ne borde pas s’ouvre du même côté qu’au dessin', () => {
    const p = plan();
    const parts = roomParts(p.walls, p.rooms);
    let vues = 0;
    // Chaque porte, rattachée tour à tour à chaque pièce : là, seul le nom départage.
    for (const o of p.openings.filter((x: WallSeg) => x.type !== 'window')) {
      for (const r of p.rooms) {
        const porte = { ...o, roomId: r.id, versExterieur: undefined };
        noms.mockClear();
        const [b] = battantsDesPortes([porte], p.walls, p.rooms);
        if (!b) continue;
        vues += noms.mock.calls.length;
        const n = normaleVersLaPiece(porte, parts)!;
        expect((b.ouvert.x - b.pivot.x) * n.x + (b.ouvert.z - b.pivot.z) * n.z).toBeGreaterThan(0);
      }
    }
    expect(vues).toBeGreaterThan(0);
  });
});
