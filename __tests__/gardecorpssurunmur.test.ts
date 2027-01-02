/**
 * COUPER OÙ L'ON VEUT, CHANGER UN MUR OCCUPÉ EN GARDE-CORPS — inventaire des
 * refus (02/01/2027). L'app répondait « Le mur n'a pas été coupé » et « Ce mur
 * est occupé ». Elle coupe juste à côté de la baie, retire ce qui ne tient plus,
 * le dit, et un seul « Annuler » rend tout.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
}));

import { ouCouper } from '../src/geometry/couperLeMur';
import { murEntier } from '../src/geometry/murEntier';
import { niveauDe, pointOnSeg, roomParts, segLength, type WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { hasard, PRETS, RELEVES } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const PLANS: Record<string, () => void> = { ...PRETS, ...Object.fromEntries(Object.entries(RELEVES).flatMap(([n, f]) => [2, 9].map((g) => [`${n}, graine ${g}`, () => f(g, g * 11)]))) };
const plan = () => {
  const { walls, openings, objects, rooms, fixtures, ceiling } = st();
  return JSON.stringify({ walls, openings, objects, rooms, fixtures, ceiling });
};
const murs = () => st().walls.filter((w) => w.type === 'wall' && niveauDe(w) === st().niveauCourant && segLength(w) > 0.35);
const entier = (w: WallSeg) => murEntier(st().walls, roomParts(st().walls, st().rooms), w.id)!;
const mil = (o: WallSeg) => ({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 });
/** Les baies qui passent d'un mur à l'autre : plus entières. */
const aCheval = () =>
  st().openings.filter((o) => {
    const sur = st().walls.filter((w) => w.type === 'wall' && niveauDe(w) === niveauDe(o) && pointOnSeg(mil(o), w.a, w.b).dist < 0.12);
    return sur.length > 0 && !sur.some((w) => pointOnSeg(o.a, w.a, w.b).dist < 0.13 && pointOnSeg(o.b, w.a, w.b).dist < 0.13);
  }).length;

describe.each(Object.keys(PLANS))('%s', (nom) => {
  beforeEach(() => PLANS[nom]());

  it('couper n’importe où : la baie reste entière, la coupe est au plus près, un « Annuler » la défait', () => {
    const h = hasard(nom.length + 1);
    let surUneBaie = 0;
    const avantTout = aCheval();
    for (const w of murs()) {
      const e = entier(w);
      const L = segLength(e.mur);
      for (const d of [L / 2, 0.1 + h() * (L - 0.2), 0.1 + h() * (L - 0.2), ...st().openings.filter((o) => pointOnSeg(mil(o), e.mur.a, e.mur.b).dist < 0.1).map((o) => Math.hypot(mil(o).x - e.mur.a.x, mil(o).z - e.mur.a.z))]) {
        const ou = ouCouper(e, st().openings, d);
        if (!ou) {
          // Seul cas admis : des baies d'un bout à l'autre.
          expect(st().openings.some((o) => segLength(o) > L - 0.5)).toBe(true);
          continue;
        }
        if (ou.deja) continue;
        if (!ou.baie) expect(Math.abs(ou.a - d)).toBeLessThan(0.1 + 1e-6);
        else {
          surUneBaie++;
          expect(Math.abs(ou.a - d)).toBeLessThan(segLength(ou.baie) + 1.2);
        }
        const tel = plan();
        const n = st().walls.length;
        expect(st().couperMur(ou.id, ou.along)).not.toBeNull();
        expect(st().walls).toHaveLength(n + 1);
        expect(aCheval()).toBe(avantTout);
        st().undo();
        expect(plan() === tel).toBe(true);
      }
    }
    expect(surUneBaie).toBeGreaterThan(nom === 'dessiné' ? -1 : 0);
  });

  it('chaque mur devient un garde-corps, ce qui n’y tient plus part, et un « Annuler » le rend', () => {
    for (const w of murs()) {
      const e = entier(w);
      const tel = plan();
      const avant = st();
      st().surChaqueMorceau(e.ids, 'nature:x', (s, id) => s.setNatureMur(id, 'gardecorps'));
      const siens = st().walls.filter((x) => e.ids.includes(x.id));
      expect(siens.every((x) => x.nature === 'gardecorps')).toBe(true);
      expect(st().fixtures.some((f) => e.ids.includes(f.wallId))).toBe(false);
      // Une baie ne part que si c'est lui qui la portait ; les autres restent.
      const parties = avant.openings.filter((o) => !st().openings.includes(o));
      expect(parties.every((o) => siens.some((x) => pointOnSeg(mil(o), x.a, x.b).dist < 0.3))).toBe(true);
      const restent = st().openings.filter((o) => niveauDe(o) === st().niveauCourant && siens.some((x) => pointOnSeg(mil(o), x.a, x.b).dist < 0.02));
      expect(restent).toHaveLength(0);
      // Aucune commande ne vise un interrupteur parti.
      const vivants = new Set(st().fixtures.map((f) => f.id));
      expect([...st().fixtures, ...st().ceiling].flatMap((x) => x.commands ?? []).every((c) => vivants.has(c))).toBe(true);
      // Ni meuble posé au sol, ni meuble d'un autre mur : ils restent.
      const meubles = avant.objects.filter((o) => !st().objects.includes(o));
      expect(meubles.every((o) => o.category === 'rideau' || o.transform[13] - o.height / 2 > 0.55)).toBe(true);
      st().undo();
      expect(plan() === tel).toBe(true);
    }
  });
});

it('la cote proposée d’abord marche, même sous une fenêtre au milieu du mur', () => {
  PRETS.dessiné();
  const w = murs()[0];
  const id = st().addOpening(w.id, 'window');
  const o = st().openings.find((x) => x.id === id) ?? st().openings[0];
  const L = segLength(w);
  const milieu = Math.hypot(mil(o).x - w.a.x, mil(o).z - w.a.z);
  const ou = ouCouper(entier(w), st().openings, milieu)!;
  expect(ou.baie?.id).toBe(o.id);
  // À cinq centimètres du bord de la fenêtre, pas au ras.
  expect(Math.abs(ou.a - milieu)).toBeCloseTo(segLength(o) / 2 + 0.05, 2);
  expect(ou.a).toBeGreaterThan(0.1);
  expect(ou.a).toBeLessThan(L - 0.1);
});

it('un cadre et un rideau partent avec leur mur ; la commode dessous reste', () => {
  PRETS.exemple();
  const w = st().walls.find((x) => x.id === 'nord') ?? murs()[0];
  const l = segLength(w);
  const u = { x: (w.b.x - w.a.x) / l, z: (w.b.z - w.a.z) / l };
  const poser = (id: string, category: string, bas: number, h: number, t: number) => ({
    id, category, devine: '', width: 0.6, height: h, depth: 0.05,
    transform: [u.x, 0, u.z, 0, 0, 1, 0, 0, -u.z, 0, u.x, 0, w.a.x + u.x * t - u.z * 0.1, w.yCenter - w.height / 2 + bas + h / 2, w.a.z + u.z * t + u.x * 0.1, 1],
  });
  useScanStore.setState({ objects: [poser('cadre', 'cadre', 1.3, 0.5, 1), poser('rideau', 'rideau', 0, 2.4, 2), poser('commode', 'storage', 0, 0.9, 1)] as never });
  st().setNatureMur(w.id, 'gardecorps');
  expect(st().objects.map((o) => o.id)).toEqual(['commode']);
  st().undo();
  expect(st().objects).toHaveLength(3);
});
