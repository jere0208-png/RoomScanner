/**
 * L'ÉTAGE SCANNÉ ARRIVE DROIT SUR LE NIVEAU DU DESSOUS.
 *
 * Le repère d'ARKit part de là où l'iPhone regardait au premier instant :
 * d'un relevé à l'autre il a tourné de n'importe quel angle. L'étage se posait
 * au bon endroit, mais de travers, et il fallait le tourner à la main sur le
 * filigrane. Les murs donnent la trame, au quart de tour près ; la boussole
 * des deux relevés dit lequel.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { niveauDe } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';

type S = [number, number, number, number];
const st = () => useScanStore.getState();
const releve = (murs: S[], plus: object = {}) =>
  ({
    surfaces: murs.map(([ax, az, bx, bz], i) => {
      const L = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / L;
      const uz = (bz - az) / L;
      return {
        id: `mur-${i}`,
        type: 'wall',
        length: L,
        height: 2.5,
        confidence: 'high',
        transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, 1.25, (az + bz) / 2, 1],
      };
    }),
    objects: [],
    ...plus,
  }) as never;

const RECTANGLE: S[] = [[0, 0, 8, 0], [8, 0, 8, 5], [8, 5, 0, 5], [0, 5, 0, 0]];
const EN_L: S[] = [[0, 0, 8, 0], [8, 0, 8, 4], [8, 4, 5, 4], [5, 4, 5, 7], [5, 7, 0, 7], [0, 7, 0, 0]];

/** Un point du logement, tel que la session de l'étage le voit : tourné de `deg`, et ailleurs. */
const vuDeLEtage = (x: number, z: number, deg: number): [number, number] => {
  const c = Math.cos((deg * Math.PI) / 180);
  const s = Math.sin((deg * Math.PI) / 180);
  return [x * c - z * s + 3, x * s + z * c - 9];
};
const tourner = (murs: S[], deg: number): S[] =>
  murs.map((m) => [...vuDeLEtage(m[0], m[1], deg), ...vuDeLEtage(m[2], m[3], deg)] as S);

/** Le plus grand écart entre un coin du logement et le mur de l'étage censé l'occuper (m). */
const ecart = (murs: S[]) => {
  const bouts = st().walls.filter((w) => niveauDe(w) === 1).flatMap((w) => [w.a, w.b]);
  return Math.max(...murs.map((m) => Math.min(...bouts.map((q) => Math.hypot(q.x - m[0], q.z - m[1])))));
};
/** L'angle le plus fort d'un mur de l'étage avec l'horizontale ou la verticale (degrés). */
const travers = () =>
  Math.max(
    ...st()
      .walls.filter((w) => niveauDe(w) === 1)
      .map((w) => {
        const a = Math.abs((Math.atan2(w.b.z - w.a.z, w.b.x - w.a.x) * 180) / Math.PI) % 90;
        return Math.min(a, 90 - a);
      }),
  );

/** Le nord du rez-de-chaussée (cap de l'axe −Z) ; celui de l'étage s'en déduit, la boussole à 12° près. */
const NORD = 20;
const nordEtage = (deg: number, erreur = 12) => (((NORD - deg + erreur) % 360) + 360) % 360;

beforeEach(() => st().reset());

describe.each([
  ['un rectangle', RECTANGLE],
  ['un étage en L', EN_L],
])('%s', (_, murs) => {
  it.each([34, 124, 214, -80])('tourné de %s°, avec la boussole : posé sur le niveau du dessous', (deg) => {
    st().finalize(releve(murs, { north: NORD }));
    st().finalizeEtage(releve(tourner(murs, deg), { north: nordEtage(deg) }), 1);
    expect(ecart(murs)).toBeLessThan(0.02);
    // La boussole ne sert qu'à choisir le quart de tour : ses 12° d'erreur ne passent pas dans le plan.
    expect(travers()).toBeLessThan(0.1);
  });

  it.each([34, 124])('tourné de %s°, sans boussole : d’équerre au moins', (deg) => {
    st().finalize(releve(murs));
    st().finalizeEtage(releve(tourner(murs, deg)), 1);
    expect(travers()).toBeLessThan(0.1);
  });
});

it('ses meubles tournent avec lui', () => {
  st().finalize(releve(RECTANGLE, { north: NORD }));
  const [x, z] = vuDeLEtage(4, 2.5, 34);
  const c = Math.cos((34 * Math.PI) / 180);
  const s = Math.sin((34 * Math.PI) / 180);
  const table = {
    id: 'table-1',
    category: 'table',
    dimensions: { x: 1.4, y: 0.75, z: 0.8 },
    transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, 0.375, z, 1],
  };
  st().finalizeEtage(releve(tourner(RECTANGLE, 34), { north: nordEtage(34), objects: [table] }), 1);
  const o = st().objects[0];
  expect(o.transform[12]).toBeCloseTo(4, 1);
  expect(o.transform[14]).toBeCloseTo(2.5, 1);
  expect(Math.abs(o.transform[0])).toBeCloseTo(1, 2);
});

it('un étage déjà droit ne bouge pas', () => {
  st().finalize(releve(EN_L, { north: NORD }));
  st().finalizeEtage(releve(EN_L, { north: NORD }), 1);
  expect(ecart(EN_L)).toBeLessThan(0.001);
});

describe('un seul « Annuler » retire l’étage', () => {
  it('juste après le scan', () => {
    st().finalize(releve(EN_L, { north: NORD }));
    st().finalizeEtage(releve(tourner(EN_L, 34), { north: nordEtage(34) }), 1);
    st().undo();
    expect(st().walls.some((w) => niveauDe(w) === 1)).toBe(false);
    expect(st().walls).toHaveLength(6);
  });

  it('même quand l’historique est plein', () => {
    // Plein, il jette son plus ancien point à chaque geste : sa longueur ne dit plus rien.
    st().finalize(releve(EN_L, { north: NORD }));
    for (let i = 0; i < 60; i++) st().setNorth(i % 2 ? NORD : NORD + 1);
    st().finalizeEtage(releve(tourner(EN_L, 34), { north: nordEtage(34) }), 1);
    st().undo();
    expect(st().walls.some((w) => niveauDe(w) === 1)).toBe(false);
  });
});

it('compléter l’étage retombe dessus, et le nord du plan reste celui du plan', () => {
  st().finalize(releve(EN_L, { north: NORD }));
  st().finalizeEtage(releve(tourner(EN_L, 34), { north: nordEtage(34, 0) }), 1);
  st().finalizeMerge(releve(tourner(EN_L, 34), { north: nordEtage(34, 0), passages: 2 }));
  expect(ecart(EN_L)).toBeLessThan(0.02);
  expect(st().north).toBe(NORD);
});
