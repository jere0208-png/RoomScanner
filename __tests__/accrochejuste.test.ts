/**
 * LA PIÈCE QU'ON ACCROCHE GARDE SES COTES.
 *
 * Trouvé en glissant une pièce dans la vraie app : une chambre relevée à
 * 5,20 m tombait à 5,06 en s'accrochant au salon. L'aimant posait sa face
 * relevée SUR celle du salon, et la cloison prenait ses 14 cm chez elle.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { WALL_T, etendueDeLaPiece, facesDesMurs, roomParts, segLength, type WallSeg } from '../src/geometry/floorplan';

type Seg = [number, number, number, number];
const st = () => useScanStore.getState();

/** Une pièce rectangulaire, telle que l'iPhone la rend : ses murs sont les faces vues du dedans. */
const murs = (id: string, x: number, z: number, L: number, P: number, plus: Partial<WallSeg> = {}): WallSeg[] =>
  (
    [
      [x, z, x + L, z],
      [x + L, z, x + L, z + P],
      [x + L, z + P, x, z + P],
      [x, z + P, x, z],
    ] as Seg[]
  ).map((s, i) => ({
    id: `${id}${i + 1}`,
    type: 'wall',
    a: { x: s[0], z: s[1] },
    b: { x: s[2], z: s[3] },
    height: 2.5,
    yCenter: 1.25,
    roomId: id,
    ...plus,
  }));
const baie = (id: string, s: Seg, type: 'door' | 'window' = 'door'): WallSeg => ({
  id,
  type,
  a: { x: s[0], z: s[1] },
  b: { x: s[2], z: s[3] },
  height: 2.04,
  yCenter: 1.02,
});
const poser = (pieces: WallSeg[][], plus: object = {}) =>
  useScanStore.setState({
    walls: pieces.flat(),
    rooms: pieces.map((ws) => ({ id: ws[0].roomId!, name: ws[0].roomId!, floor: null, wallIds: ws.map((w) => w.id) })),
    openings: [],
    objects: [],
    fixtures: [],
    ceiling: [],
    photos: [],
    notes: [],
    mesures: [],
    ...plus,
  } as never);

const piece = (id: string) => roomParts(st().walls, st().rooms).find((p) => p.roomId === id)!;
/** Ce que le plan écrit : « 5,20 × 4,10 · 21,32 · fermée ». */
const cotes = (id: string) => {
  const s = piece(id).surface!;
  const e = etendueDeLaPiece(s);
  return `${e.width.toFixed(2)} × ${e.depth.toFixed(2)} · ${s.area.toFixed(2)}${s.exact ? '' : ' ouverte'}`;
};
/** Le sol entre les deux pièces : l'épaisseur de la cloison, au nu de chacune. */
const nuX = (id: string, axe: 'x' | 'z' = 'x') => {
  const s = piece(id).surface!;
  const xs = (s.nu ?? s.pts).map((p) => p[axe]);
  return { min: Math.min(...xs), max: Math.max(...xs) };
};
const communs = (a: string, b: string) => {
  const de = (id: string) => st().rooms.find((r) => r.id === id)!.wallIds!;
  return de(a).filter((w) => de(b).includes(w));
};
/** Deux murs l'un sur l'autre : ce que la soudure doit toujours éviter. */
const doublons = () => {
  const ws = st().walls.filter((w) => w.type === 'wall');
  const out: string[] = [];
  ws.forEach((v, i) =>
    ws.slice(i + 1).forEach((w) => {
      const L = segLength(v);
      const u = { x: (v.b.x - v.a.x) / L, z: (v.b.z - v.a.z) / L };
      const d = (p: { x: number; z: number }) => Math.abs((p.x - v.a.x) * u.z - (p.z - v.a.z) * u.x);
      const t = (p: { x: number; z: number }) => (p.x - v.a.x) * u.x + (p.z - v.a.z) * u.z;
      const commun = Math.min(L, Math.max(t(w.a), t(w.b))) - Math.max(0, Math.min(t(w.a), t(w.b)));
      if (d(w.a) < 0.03 && d(w.b) < 0.03 && commun > 0.05) out.push(`${v.id}/${w.id}`);
    }),
  );
  return out;
};

beforeEach(() => st().reset());

describe('une pièce relevée', () => {
  it.each([
    ['la même profondeur', 4.2],
    ['moins profonde', 3.1],
    ['plus profonde, elle dépasse', 5.6],
  ])('s’accroche sans perdre un centimètre : %s', (_, P) => {
    poser([murs('A', 0, 0, 5, 4.2), murs('B', 6.8, 0, 5.2, P)]);
    const [a, b] = [cotes('A'), cotes('B')];
    st().moveRoom('B', -1.75, 0.02);
    expect(cotes('B')).toBe(b);
    expect(cotes('A')).toBe(a);
    // C'est elle qui se place : à une épaisseur de cloison du salon.
    expect(nuX('A').max).toBeCloseTo(5, 6);
    expect(nuX('B').min).toBeCloseTo(5 + WALL_T, 6);
    // Et les deux murs n'en font qu'un, partagé.
    expect(communs('A', 'B')).toHaveLength(1);
    expect(doublons()).toEqual([]);
  });

  it.each([
    ['à gauche', -5.4, 0.3, 'x'],
    ['au-dessus', 0.3, -4.3, 'z'],
    ['au-dessous', 0.3, 4.4, 'z'],
  ] as const)('de tous les côtés : %s', (_, x, z, axe) => {
    poser([murs('A', 0, 0, 5, 4.2), murs('B', x, z, 5.2, 4.1)]);
    const [a, b] = [cotes('A'), cotes('B')];
    st().moveRoom('B', 0, 0);
    expect(communs('A', 'B')).toHaveLength(1);
    expect([cotes('A'), cotes('B')]).toEqual([a, b]);
    // Leurs deux sols ne se touchent pas : il y a la cloison entre eux.
    const [A, B] = [nuX('A', axe), nuX('B', axe)];
    expect(Math.max(A.min, B.min) - Math.min(A.max, B.max)).toBeCloseTo(WALL_T, 6);
    expect(doublons()).toEqual([]);
  });

  it('décalée, elle s’accroche sur une partie du mur : le bout qui dépasse ne fait pas de marche', () => {
    poser([murs('A', 0, 0, 5, 4.2), murs('B', 5.2, 2, 5.2, 4.1)]);
    st().moveRoom('B', 0, 0);
    expect(communs('A', 'B')).toHaveLength(1);
    const s = piece('B').surface!;
    const xs = s.nu!.filter((p) => p.x < 7).map((p) => p.x);
    for (const x of xs) expect(x).toBeCloseTo(5 + WALL_T, 6);
    // Et la cloison se dessine d'un seul corps, des deux côtés du coin du salon.
    const faces = facesDesMurs(st().walls);
    for (const w of st().walls.filter((v) => Math.abs(v.a.x - 5) < 1e-6 && Math.abs(v.b.x - 5) < 1e-6)) {
      const versB = w.b.z > w.a.z ? faces.get(w.id)!.moins : faces.get(w.id)!.plus;
      expect(versB).toBeCloseTo(WALL_T, 6);
    }
  });

  it('décrochée puis raccrochée, dix fois, elle ne perd toujours rien', () => {
    poser([murs('A', 0, 0, 5, 4.2), murs('B', 5.2, 0, 5.2, 4.1)]);
    const [a, b] = [cotes('A'), cotes('B')];
    for (let k = 0; k < 10; k++) {
      st().moveRoom('B', 1, 0);
      expect(communs('A', 'B')).toEqual([]);
      expect([cotes('A'), cotes('B')]).toEqual([a, b]);
      st().moveRoom('B', -0.9, 0);
      expect(communs('A', 'B')).not.toEqual([]);
      expect([cotes('A'), cotes('B')]).toEqual([a, b]);
    }
    expect(nuX('B').min).toBeCloseTo(5 + WALL_T, 6);
  });

  it('l’épaisseur donnée au mur gardé est celle de la cloison', () => {
    poser([murs('A', 0, 0, 5, 4.2, { epaisseur: 0.2 }), murs('B', 5.2, 0, 5.2, 4.1)]);
    const b = cotes('B');
    st().moveRoom('B', 0, 0);
    expect(cotes('B')).toBe(b);
    expect(nuX('B').min).toBeCloseTo(5.2, 6);
  });
});

describe('une pièce dessinée', () => {
  const dessinee = { auNu: true as const };
  it('contre une pièce relevée', () => {
    poser([murs('A', 0, 0, 5, 4.2), murs('B', 5.2, 0, 3, 3, dessinee)]);
    const [a, b] = [cotes('A'), cotes('B')];
    st().moveRoom('B', 0, 0);
    expect(communs('A', 'B')).toHaveLength(1);
    expect([cotes('A'), cotes('B')]).toEqual([a, b]);
    expect(nuX('B').min).toBeCloseTo(5 + WALL_T, 6);
  });
  it('une pièce relevée contre elle', () => {
    poser([murs('A', 0, 0, 5, 4.2, dessinee), murs('B', 5.2, 0, 3, 5)]);
    const [a, b] = [cotes('A'), cotes('B')];
    st().moveRoom('B', 0, 0);
    expect(communs('A', 'B')).toHaveLength(1);
    expect([cotes('A'), cotes('B')]).toEqual([a, b]);
    expect(nuX('B').min).toBeCloseTo(5 + WALL_T / 2, 6);
  });
  it('contre une autre dessinée, d’une autre épaisseur', () => {
    poser([murs('A', 0, 0, 5, 4.2, { ...dessinee, epaisseur: 0.2 }), murs('B', 5.2, 0, 3, 3, { ...dessinee, epaisseur: 0.07 })]);
    const [a, b] = [cotes('A'), cotes('B')];
    st().moveRoom('B', 0, 0);
    expect(communs('A', 'B')).toHaveLength(1);
    expect([cotes('A'), cotes('B')]).toEqual([a, b]);
  });
});

describe('un groupe relevé d’un même morceau', () => {
  it.each([2, 3])('%i pièces s’accrochent d’un bloc, toutes à leurs cotes', (n) => {
    // Le nom que leur donne un même passage posé à côté : c'est lui qui les tient ensemble.
    const ids = [1, 2, 3].slice(0, n).map((k) => `room-0-pabc-${k}`);
    poser([murs('A', 0, 0, 5, 9), ...ids.map((id, i) => murs(id, 5.2, i * 3.14, 4 + i, 3))]);
    const avant = ['A', ...ids].map(cotes);
    // Qu'on la tienne par la première ou par la dernière.
    st().moveRoom(ids[n - 1], 0, 0);
    expect(['A', ...ids].map(cotes)).toEqual(avant);
    for (const id of ids) expect(nuX(id).min).toBeCloseTo(5 + WALL_T, 6);
    expect(doublons()).toEqual([]);
  });
});

describe('entre deux pièces', () => {
  const entre = (jeu: number) => {
    // B fait 3,00 ; il reste `jeu` de chaque côté, en tout deux fois.
    poser([murs('A', 0, 0, 5, 4), murs('C', 8 + 2 * jeu, 0, 4, 4), murs('B', 5 + jeu + 0.02, 0, 3, 4)]);
    const avant = ['A', 'B', 'C'].map(cotes);
    st().moveRoom('B', 0, 0);
    expect(['A', 'B', 'C'].map(cotes)).toEqual(avant);
  };
  it('la place est juste : deux cloisons', () => {
    entre(WALL_T);
    expect(communs('A', 'B')).toHaveLength(1);
    expect(communs('B', 'C')).toHaveLength(1);
  });
  it('il y a un peu plus, ou un peu moins : la seconde cloison prend l’écart', () => {
    for (const jeu of [0.11, 0.17]) {
      entre(jeu);
      expect(communs('A', 'B')).toHaveLength(1);
      expect(communs('B', 'C')).toHaveLength(1);
      const seconde = st().walls.find((w) => w.id === communs('B', 'C')[0])!;
      const premiere = st().walls.find((w) => w.id === communs('A', 'B')[0])!;
      expect((seconde.epaisseur ?? WALL_T) + (premiere.epaisseur ?? WALL_T)).toBeCloseTo(2 * jeu, 6);
      expect(doublons()).toEqual([]);
    }
  });
  it('les deux ne tiennent pas : elle garde ses cotes et ne s’accroche que d’un côté', () => {
    entre(0.08);
    expect(communs('A', 'B').length + communs('B', 'C').length).toBe(1);
  });
});

describe('ce qui tient au mur', () => {
  it('la porte relevée des deux côtés n’en fait plus qu’une, sur le mur commun', () => {
    poser([murs('A', 0, 0, 5, 4), murs('B', 5.2, 0, 3, 4)], {
      openings: [baie('salon', [5, 1.6, 5, 2.4]), baie('chambre', [5.2, 1.62, 5.2, 2.42])],
    });
    st().moveRoom('B', 0, 0);
    expect(st().openings.map((o) => o.id)).toEqual(['salon']);
  });

  it('la porte que seule la pièce glissée avait vue passe sur le mur commun', () => {
    poser([murs('A', 0, 0, 5, 4), murs('B', 5.2, 0, 3, 4)], { openings: [baie('chambre', [5.2, 1.6, 5.2, 2.4])] });
    st().moveRoom('B', 0, 0);
    const [o] = st().openings;
    expect([o.a.x, o.b.x]).toEqual([expect.closeTo(5, 6), expect.closeTo(5, 6)]);
    expect(segLength(o)).toBeCloseTo(0.8, 6);
    expect((o.a.z + o.b.z) / 2).toBeCloseTo(2, 6);
  });

  it('les prises ne glissent pas le long des murs qu’on prolonge', () => {
    poser([murs('A', 0, 0, 5, 4), murs('B', 5.2, 0, 3, 4)], {
      fixtures: [
        { id: 'haut', kind: 'prise', wallId: 'B1', along: 1, height: 0.25, side: 1 },
        { id: 'coin', kind: 'prise', wallId: 'B4', along: 0.1, height: 0.25, side: 1 },
      ],
    });
    st().moveRoom('B', 0, 0);
    const ou = (id: string) => {
      const f = st().fixtures.find((x) => x.id === id)!;
      const w = st().walls.find((x) => x.id === f.wallId)!;
      const L = segLength(w);
      return { mur: w.id, x: w.a.x + ((w.b.x - w.a.x) * f.along) / L, z: w.a.z + ((w.b.z - w.a.z) * f.along) / L };
    };
    expect(ou('haut').x).toBeCloseTo(5 + WALL_T + 1, 6);
    expect(ou('coin').mur).toBe(communs('A', 'B')[0]);
  });

  it('« Annuler » rend tout, d’un seul appui', () => {
    poser([murs('A', 0, 0, 5, 4), murs('B', 5.2, 0, 3, 5)], { openings: [baie('chambre', [5.2, 1.6, 5.2, 2.4])] });
    const { walls, rooms, openings } = st();
    st().moveRoom('B', 0, 0);
    expect(st().walls).not.toEqual(walls);
    st().undo();
    expect([st().walls, st().rooms, st().openings]).toEqual([walls, rooms, openings]);
  });
});
