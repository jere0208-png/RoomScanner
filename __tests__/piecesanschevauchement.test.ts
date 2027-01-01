/**
 * UNE PIÈCE ACCOLÉE À UN MUR TOUCHÉ NE RECOUVRE JAMAIS UNE VOISINE.
 *
 * `addRoomBox` ne regardait la place qu'en un point, à mi-profondeur : une
 * grande pièce passait sur ses voisines, environ un appartement sur dix.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { insidePoly, roomParts, type Pt } from '../src/geometry/floorplan';

const st = () => useScanStore.getState();
/** Deux sols l'un sur l'autre, de plus de trois centimètres en tous sens. */
const surface2 = (a: Pt[], b: Pt[]) => {
  const e = (k: 'x' | 'z'): [number, number] => [
    Math.max(Math.min(...a.map((p) => p[k])), Math.min(...b.map((p) => p[k]))) + 0.03,
    Math.min(Math.max(...a.map((p) => p[k])), Math.max(...b.map((p) => p[k]))) - 0.03,
  ];
  const [[x0, x1], [z0, z1]] = [e('x'), e('z')];
  if (x1 <= x0 || z1 <= z0) return false;
  for (let i = 0; i <= 20; i++)
    for (let j = 0; j <= 20; j++) {
      const p = { x: x0 + ((x1 - x0) * i) / 20, z: z0 + ((z1 - z0) * j) / 20 };
      if (insidePoly(p, a) && insidePoly(p, b)) return true;
    }
  return false;
};
const recouvertes = () => {
  const c = roomParts(st().walls, st().rooms).map((p) => ({ id: p.roomId, pts: p.surface?.pts ?? [] }));
  return c.flatMap((a, i) => c.slice(i + 1).filter((b) => surface2(a.pts, b.pts)).map((b) => `${a.id} ${b.id}`));
};
const relever = (pts: Pt[]) =>
  useScanStore.setState({
    walls: pts.map((a, i) => ({ id: `R${i}`, type: 'wall', a, b: pts[(i + 1) % pts.length], height: 2.5, yCenter: 1.25, roomId: 'R' })),
    rooms: [{ id: 'R', name: 'Salon', floor: null, wallIds: pts.map((_, i) => `R${i}`) }],
  } as never);
/** Un tirage qui se rejoue. */
const hasard = (graine: number) => () => {
  graine = (graine * 1103515245 + 12345) % 2147483648;
  return graine / 2147483648;
};

beforeEach(() => st().reset());

it('150 appartements tirés au hasard, chaque pièce accolée à un mur pris au hasard : aucune n’en recouvre une autre', () => {
  const ratees: string[] = [];
  let posees = 0;
  let accolees = 0;
  for (let g = 1; g <= 150; g++) {
    const r = hasard(g * 7919);
    const m = (a: number, b: number) => Math.round((a + r() * (b - a)) * 20) / 20;
    st().reset();
    // Dessiné, relevé d'équerre, ou relevé en L : les trois départs d'un vrai plan.
    if (g % 3 === 0) st().addRoomLibre(m(3, 6), m(3, 5), 'Salon', { auNu: true });
    else {
      const [L, P] = [m(3.5, 6), m(3, 5)];
      relever(
        g % 3 === 1
          ? [{ x: 0, z: 0 }, { x: L, z: 0 }, { x: L, z: P }, { x: 0, z: P }]
          : [{ x: 0, z: 0 }, { x: L, z: 0 }, { x: L, z: P / 2 }, { x: L / 2, z: P / 2 }, { x: L / 2, z: P }, { x: 0, z: P }],
      );
    }
    for (let k = 0; k < 6; k++) {
      const mur = st().walls[Math.floor(r() * st().walls.length)];
      const id = st().addRoomBox(m(1, 6), m(1, 5), '', mur.id, { auNu: r() < 0.8 });
      posees++;
      const siens = st().rooms.find((x) => x.id === id)!.wallIds!;
      if (st().rooms.some((x) => x.id !== id && x.wallIds!.some((w) => siens.includes(w)))) accolees++;
      const mal = recouvertes();
      if (mal.length > 0) {
        ratees.push(`${g}/${k} : ${mal.join(', ')}`);
        break;
      }
    }
  }
  expect(ratees).toEqual([]);
  // Et elle ne fuit pas au loin pour autant : elle touche ce qui existe.
  expect(accolees / posees).toBeGreaterThan(0.97);
});
