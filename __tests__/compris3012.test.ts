/**
 * CONTRÔLE DE COMPRÉHENSION DU 30/12 — ce qui faisait croire à un plan cassé :
 * une chambre accolée à la façade mettait son mur de biais ; une fenêtre
 * demandée sur un bout de mur se posait à l'autre bout.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { roomParts, segLength, wallQuads, type WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
const st = () => useScanStore.getState();
beforeEach(() => {
  jest.advanceTimersByTime(2000);
  st().ouvrirExemple();
});

/** Le mur du bas du bureau de l'exemple. */
const basDuBureau = () =>
  st()
    .walls.filter((w) => Math.abs(w.a.z - 6) < 1e-6 && Math.abs(w.b.z - 6) < 1e-6)
    .sort((p, q) => Math.min(p.a.x, p.b.x) - Math.min(q.a.x, q.b.x))[0];

describe('une pièce accolée à une façade relevée', () => {
  it.each([
    ['plus large que le mur', 3.4, 3],
    ['plus étroite', 1.4, 1],
  ])('%s : tous les murs de la ligne gardent leurs deux faces alignées', (_n, l, p) => {
    const id = st().addRoomBox(l, p, 'Neuve', basDuBureau().id, { auNu: true });
    const quads = wallQuads(st().walls);
    const ligne = st().walls.filter((w) => Math.abs(w.a.z - 6) < 1e-6 && Math.abs(w.b.z - 6) < 1e-6);
    expect(ligne.length).toBeGreaterThan(3);
    for (const w of ligne) {
      const zs = Object.values(quads.get(w.id)!)
        .filter((q): q is { x: number; z: number } => !!q && typeof q === 'object' && 'z' in q)
        .map((q) => q.z);
      expect(Math.min(...zs)).toBeCloseTo(6, 6);
      expect(Math.max(...zs)).toBeCloseTo(6.14, 6);
    }
    // Et la profondeur tapée est tenue, d'un nu à l'autre, partout.
    const nu = roomParts(st().walls, st().rooms).find((x) => x.roomId === id)!.surface!;
    expect(nu.area).toBeCloseTo(l * p, 2);
    const zs = nu.nu!.map((q) => q.z);
    expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(p, 6);
  });
});

describe('une ouverture sur le bout de mur touché', () => {
  /** Les pans pleins du mur, entre ses ouvertures, en mètres. */
  const pansPleins = (w: WallSeg, ouvertures: WallSeg[]): [number, number][] => {
    const L = segLength(w);
    const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
    const t = (q: { x: number; z: number }) => (q.x - w.a.x) * u.x + (q.z - w.a.z) * u.z;
    const baies = ouvertures
      .filter((o) => [o.a, o.b].every((q) => Math.abs((q.x - w.a.x) * u.z - (q.z - w.a.z) * u.x) < 0.1 && t(q) > -0.01 && t(q) < L + 0.01))
      .map((o) => [t(o.a), t(o.b)].sort((p, q) => p - q))
      .sort((p, q) => p[0] - q[0]);
    const bornes = [0, ...baies.flat(), L];
    return bornes.flatMap((x, i): [number, number][] => (i % 2 === 0 ? [[x, bornes[i + 1]]] : []));
  };
  const nord = () => {
    const w = st().walls.find((x) => Math.abs(x.a.z) < 1e-6 && Math.abs(x.b.z) < 1e-6 && Math.max(x.a.x, x.b.x) > 7.9)!;
    return { w, bouts: pansPleins(w, st().openings) };
  };
  it('se pose dedans, même quand l’autre bout est plus grand', () => {
    const { w, bouts } = nord();
    const L = segLength(w);
    for (const [t0, t1] of bouts) {
      st().ouvrirExemple();
      const id = st().addOpening(w.id, 'window', [t0 / L, t1 / L]);
      if (t1 - t0 < 0.72) {
        expect(id).toBeUndefined();
        continue;
      }
      const o = st().openings.find((x) => x.id === id)!;
      const pos = [o.a, o.b].map((q) => Math.hypot(q.x - w.a.x, q.z - w.a.z)).sort((p, q) => p - q);
      expect(pos[0]).toBeGreaterThanOrEqual(t0 - 1e-6);
      expect(pos[1]).toBeLessThanOrEqual(t1 + 1e-6);
    }
  });
  it('trop court : rien ne se pose, et rien à annuler', () => {
    const { w } = nord();
    const avant = st().openings.length;
    expect(st().addOpening(w.id, 'window', [0, 0.1])).toBeUndefined();
    expect(st().openings).toHaveLength(avant);
  });
});

describe('une pièce accolée puis retirée', () => {
  /** Les murs, sans leur ordre ni leur sens : où ils passent, et qui ils bordent. */
  const trace = () =>
    st()
      .walls.map((w) => {
        const bouts = [w.a, w.b].map((q) => `${q.x.toFixed(3)},${q.z.toFixed(3)}`).sort().join(' ');
        const pieces = st().rooms.filter((r) => r.wallIds?.includes(w.id)).map((r) => r.name).sort().join('+');
        return `${w.id} ${bouts} ${pieces}`;
      })
      .sort();
  const faces = () => {
    const quads = wallQuads(st().walls);
    return st().walls.map((w) => `${w.id} ${JSON.stringify(quads.get(w.id))}`).sort();
  };
  const aires = () => roomParts(st().walls, st().rooms).map((p) => `${p.roomId} ${p.surface?.area.toFixed(3)}`).sort();

  it.each([
    ['plus étroite', 1.0, 1.2],
    ['plus large', 3.4, 3],
    ['bien plus large que la façade', 5, 3],
  ])('%s : chaque mur redevient ce qu’il était, contre chacun des murs', (_n, l, p) => {
    const murs = st().walls.map((w) => w.id);
    let essais = 0;
    for (const mur of murs) {
      st().ouvrirExemple();
      const avant = { t: trace(), f: faces(), a: aires(), o: st().openings, x: st().fixtures };
      const n = st().rooms.length;
      const id = st().addRoomBox(l, p, 'Neuve', mur, { auNu: true });
      if (!id || st().rooms.length !== n + 1) continue;
      essais++;
      st().removeRoom(id);
      expect(aires()).toEqual(avant.a);
      expect(trace()).toEqual(avant.t);
      expect(faces()).toEqual(avant.f);
      expect(st().fixtures.map((f) => [f.id, f.wallId])).toEqual(avant.x.map((f) => [f.id, f.wallId]));
      expect(st().openings).toHaveLength(avant.o.length);
    }
    expect(essais).toBeGreaterThan(4);
  });
});

