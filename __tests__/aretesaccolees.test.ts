/**
 * UNE FAÇADE PLATE NE LAISSE PAS DE TRAIT — testeur 3D du tour 5 : deux
 * pièces accolées (« Ajouter une pièce »), et la façade, d'un seul plan,
 * portait deux traits verticaux à 7 cm l'un de l'autre au droit du refend.
 * Les murs des deux pièces s'y recouvrent d'une demi-épaisseur : le bout de
 * chacun tombe au milieu de la face de l'autre.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { SUREPAISSEUR_FACADE } from '../src/geometry/poche';
import { buildScene } from '../src/geometry/scene3d';
import { floorsOf, useScanStore } from '../src/store/scanStore';
import { maillageDeLaMaquette } from '../src/geometry/maquette3d';
import { aretesDuBati, maillageDeLaVisite } from '../src/geometry/visite3d';
import { MAQUETTE } from '../src/ui/maquette';

const st = () => useScanStore.getState();
type Seg = { a: number[]; b: number[] };
const segments = (a: number[]): Seg[] => Array.from({ length: a.length / 6 }, (_, k) => ({ a: a.slice(k * 6, k * 6 + 3), b: a.slice(k * 6 + 3, k * 6 + 6) }));
/** Les hauteurs couvertes par des traits verticaux en (x, z), à deux centimètres près. */
const montants = (s: Seg[], x: number, z: number) =>
  s
    .filter((q) => [q.a, q.b].every((p) => Math.abs(p[0] - x) < 0.02 && Math.abs(p[2] - z) < 0.02))
    .map((q) => [Math.min(q.a[1], q.b[1]), Math.max(q.a[1], q.b[1])].map((v) => Math.round(v * 100) / 100))
    .filter(([y0, y1]) => y1 - y0 > 0.1);
const scene = () => {
  const s = st();
  return buildScene(s.walls, s.openings, s.objects, {
    palette: MAQUETTE, colorOpenings: false, showSurfaces: true, showTextures: true, plafonds: true, floors: floorsOf(s.rooms), rooms: s.rooms,
  } as never).faces;
};
const vues = (): [string, Seg[]][] => {
  const f = scene();
  return [
    ['visite', segments(maillageDeLaVisite(f, { sansMeubles: true }).aretes)],
    ['maquette', segments(maillageDeLaMaquette(f, { sansMeubles: true }).aretes)],
  ];
};

/** Le nu extérieur : la façade de la maquette a l'épaisseur de celle du plan. */
const DEHORS = 0.07 + SUREPAISSEUR_FACADE;

describe('deux pièces accolées', () => {
  beforeEach(() => {
    st().reset();
    st().commencerAuClavier();
    st().addRoomBox(5, 4, 'Séjour');
    const nord = st().walls.find((w) => Math.abs(w.a.z - w.b.z) < 0.01 && w.a.z < 0.01)!;
    st().addRoomBox(5, 4, 'Chambre', nord.id);
  });

  it('la façade commune est lisse au droit du refend, des deux côtés', () => {
    // Le jeu d'essai est bien celui-là : deux façades alignées, un seul refend.
    expect(st().walls).toHaveLength(7);
    for (const [vue, s] of vues()) {
      for (const x of [-DEHORS, 5 + DEHORS]) for (const z of [-0.07, 0, 0.07]) expect([vue, x, z, montants(s, x, z)]).toEqual([vue, x, z, []]);
    }
  });

  it('les vrais angles gardent leur trait : coins de la maison, et refend contre les murs de chaque pièce', () => {
    for (const [vue, s] of vues()) {
      const hauts = (x: number, z: number) => montants(s, x, z).some(([y0, y1]) => y0 < 0.05 && y1 > 2.4);
      for (const x of [-DEHORS, 5 + DEHORS]) for (const z of [-4 - DEHORS, 4 + DEHORS]) expect([vue, x, z, hauts(x, z)]).toEqual([vue, x, z, true]);
      for (const x of [0.07, 4.93]) for (const z of [0.07, 3.93, -3.93]) expect([vue, 'dedans', x, z, hauts(x, z)]).toEqual([vue, 'dedans', x, z, true]);
    }
  });

  it('le trait du pied de façade court d’un angle à l’autre, sans trou au refend', () => {
    for (const [vue, s] of vues()) {
      const pied = s
        .filter((q) => [q.a, q.b].every((p) => Math.abs(p[0] - 5 - DEHORS) < 0.02 && Math.abs(p[1]) < 0.02))
        .map((q) => [q.a[2], q.b[2]].sort((x, y) => x - y))
        .sort((x, y) => x[0] - y[0]);
      let fin = pied[0][0];
      const trous: number[][] = [];
      for (const [z0, z1] of pied) {
        if (z0 > fin + 0.01) trous.push([fin, z0]);
        fin = Math.max(fin, z1);
      }
      expect([vue, trous]).toEqual([vue, []]);
      expect(fin).toBeGreaterThan(4);
    }
  });

  it('une porte à côté du refend garde son tour', () => {
    const est = st().walls.find((w) => Math.abs(w.a.x - w.b.x) < 0.01 && w.a.x > 4 && Math.max(w.a.z, w.b.z) > 1)!;
    const id = st().addOpening(est.id, 'opening');
    const o = st().openings.find((q) => q.id === id)!;
    for (const [vue, s] of vues()) {
      for (const p of [o.a, o.b]) for (const x of [4.93, 5 + DEHORS]) expect([vue, montants(s, x, p.z).some(([y0, y1]) => y1 - y0 > 1.5)]).toEqual([vue, true]);
    }
  });
});

describe('un mur plus haut que son voisin', () => {
  const P = (x: number, y: number, z: number) => ({ x, y, z });
  // La même façade (plan z = 0) : 2,50 m jusqu'à x = 2,07, puis 1,20 m dès x = 2.
  const haut = { pts: [P(0, 0, 0), P(2.07, 0, 0), P(2.07, 2.5, 0), P(0, 2.5, 0)], n: P(0, 0, 1) };
  const bas = { pts: [P(2, 0, 0), P(4, 0, 0), P(4, 1.2, 0), P(2, 1.2, 0)], n: P(0, 0, 1) };
  // Le bout de chacun, tourné vers l'épaisseur du mur (−z).
  const boutHaut = { pts: [P(2.07, 0, 0), P(2.07, 0, -0.14), P(2.07, 2.5, -0.14), P(2.07, 2.5, 0)], n: P(1, 0, 0) };
  const boutBas = { pts: [P(2, 0, 0), P(2, 0, -0.14), P(2, 1.2, -0.14), P(2, 1.2, 0)], n: P(-1, 0, 0) };

  it('le trait reste là où le mur dépasse, et seulement là', () => {
    const s = segments(aretesDuBati([haut, bas, boutHaut, boutBas]));
    const devant = s.filter((q) => q.a[2] > -0.01 && q.b[2] > -0.01);
    expect(montants(devant, 2.07, 0)).toEqual([[1.2, 2.5]]);
    expect(montants(devant, 2, 0)).toEqual([]);
  });

  it('un mur qui part de la façade, lui, y fait un angle : le trait reste', () => {
    const joue = { pts: [P(1, 0, 0), P(1, 0, 2), P(1, 2.5, 2), P(1, 2.5, 0)], n: P(-1, 0, 0) };
    const s = segments(aretesDuBati([haut, joue]));
    expect(montants(s, 1, 0)).toEqual([[0, 2.5]]);
  });
});
