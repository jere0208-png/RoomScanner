/**
 * LES DÉFAUTS RARES DU BANC DU HASARD, refaits un par un (graines 417, 31337, 7777,
 * 161803 et 4242) :
 *   1. ni une longueur tapée ni un côté tiré ne laisse un mur de cinq millimètres, ni une fenêtre dans le vide ;
 *   2. la cloison libre accrochée à un mur se compte pareil, quel que soit son sens ;
 *   3. deux millimètres ne sont pas un retour à retirer ;
 *   4. l'appareil posé au bout de la face dehors ne reste pas en l'air, le mur d'angle parti ;
 *   5. une pièce neuve ne se pose pas dans une pièce qui a perdu un mur.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import { coinsDesEcrases } from '../src/geometry/apresLeGeste';
import { faceX, wallFace } from '../src/geometry/electrical';
import { roomParts, segLength, wallQuads, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { estLibre } from '../src/geometry/placeDePiece';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';
import { baiesEnFaute } from '../tools/epreuves/baiesEnFaute';

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number, plus: Partial<WallSeg> = {}): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...plus,
});
const aire = (nom: string) => roomParts(st().walls, st().rooms).find((p) => p.roomId === st().rooms.find((r) => r.name === nom)!.id)!.surface!;
const geometrie = () => JSON.stringify([st().walls, st().openings, st().objects, st().rooms, st().fixtures]);

describe('une longueur tapée', () => {
  it('mène le coin cinq millimètres après celui du refend : pas de mur de cinq millimètres, et la cote est tenue', () => {
    st().ouvrirExemple();
    st().addWallBetween({ x: 7.990367267979309, z: 2.3975356160663073 }, { x: -2.8186825290322304, z: 13.513696018606424 }, { epaisseur: 0.05 });
    const avant = geometrie();
    st().setWallLength('sud#1#1', 2.3, { auNu: false });
    expect(st().walls.filter((w) => segLength(w) < 0.01).map((w) => w.id)).toEqual([]);
    const sud = st().walls.find((w) => w.id === 'sud#1#1')!;
    expect(Math.max(sud.a.x, sud.b.x)).toBeCloseTo(5.005, 3);
    // Les coins restent fermés : la salle d'eau et l'entrée ne passent plus à « ≈ ».
    expect(roomParts(st().walls, st().rooms).filter((p) => !p.surface?.exact).map((p) => p.roomId)).toEqual([]);
    st().undo();
    expect(geometrie()).toBe(avant);
  });

  it('écrase la façade d’à côté : sa fenêtre ne flotte pas dans le vide, ni réduite à un trait ; rien ne bouge, et l’app le dit', () => {
    st().reset();
    useScanStore.setState({
      screen: 'result', dirty: true,
      walls: [
        mur('pan', -0.352, 0.828, 0.198, 0.693), mur('facade', 0.198, 0.693, 4.32, 2.501),
        mur('refend', 4.32, 2.501, 2.961, 5.82), mur('so', 2.961, 5.82, -1.641, 3.866), mur('o', -1.641, 3.866, -0.352, 0.828),
      ],
      rooms: [{ id: 'room-1', name: 'Salon', wallIds: ['pan', 'facade', 'refend', 'so', 'o'], floor: null }] as never,
      openings: [{ ...mur('fenetre', 1.162, 1.102, 2.451, 1.649, { height: 1.2, yCenter: 1.55 }), type: 'window' }],
    });
    const avant = geometrie();
    // 6,47 : il reste 27 cm de façade ; 6,10 : trois. Une fenêtre d'1,40 m n'y tient plus.
    for (const L of [6.47, 6.1]) {
      useAstuce.setState({ courante: null, file: [] });
      st().setWallLength('pan', L, {});
      expect(geometrie()).toBe(avant);
      expect(useAstuce.getState().courante?.texte).toMatch(/trop court pour les portes et fenêtres/);
    }
    // 2 m : la façade garde la place, la fenêtre aussi.
    st().setWallLength('pan', 2, {});
    expect(segLength(st().walls.find((w) => w.id === 'pan')!)).toBeCloseTo(2, 2);
    expect(baiesEnFaute(st().walls, st().openings)).toEqual([]);
    st().undo();
    expect(geometrie()).toBe(avant);
  });
});

it('un côté de pièce tiré de cinq millimètres ne laisse pas un décroché de cinq millimètres ; de dix centimètres, il bouge', () => {
  st().ouvrirExemple();
  const [base, avant] = [st(), geometrie()];
  const piece = st().rooms.find((r) => r.name === 'Bureau')!.id;
  for (const cote of ['largeur+', 'largeur-', 'profondeur+', 'profondeur-'] as const) {
    for (const d of [0.005, -0.005]) {
      useScanStore.setState(base);
      st().resizeRoomSide(piece, cote, d);
      expect([cote, d, geometrie() === avant]).toEqual([cote, d, true]);
    }
  }
  st().resizeRoomSide(piece, 'profondeur+', -0.1);
  expect(geometrie()).not.toBe(avant);
});

it('le mur poussé qui s’écrase contre la façade s’en va, et la façade ne penche pas', () => {
  const facade = mur('facade', 0, 4, 5.63, 4);
  const avant = [mur('facade', 0, 4, 5, 4), mur('court', 5, 3.83, 5, 4), mur('biais', 1.8, 2.97, 5, 3.83)];
  const apres = coinsDesEcrases(avant, [facade, mur('court', 5.63, 4.006, 5.63, 4), mur('biais', 1.8, 2.97, 5.63, 4.006)], new Set(['court']));
  expect(segLength(apres[1])).toBe(0);
  expect(apres[0]).toEqual(facade);
  expect(apres[2].b).toEqual({ x: 5.63, z: 4 });
});

it('un décroché d’un centimètre est voulu : l’arrondi d’un geste ne l’écrase pas', () => {
  const avant = [mur('cran', 2, 0, 2, 0.010000000000000675), mur('sud', 0, 0, 2, 0)];
  const apres = [mur('cran', 2, 0, 2, 0.009999999999999787), avant[1]];
  expect(coinsDesEcrases(avant, apres, new Set())).toBe(apres);
});

/** Un relevé de 8 × 4, tourné, et une cloison que la pièce ne compte pas parmi ses murs. */
function avecCloison(deg: number, a: Pt, b: Pt) {
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  const t = (p: Pt) => ({ x: p.x * c - p.z * s, z: p.x * s + p.z * c });
  const murs = [mur('n', 0, 0, 8, 0), mur('e', 8, 0, 8, 4), mur('s', 8, 4, 0, 4), mur('o', 0, 4, 0, 0), mur('libre', a.x, a.z, b.x, b.z, { nonSeparateur: true })];
  st().reset();
  useScanStore.setState({
    screen: 'result', dirty: true, openings: [],
    walls: murs.map((w) => ({ ...w, a: t(w.a), b: t(w.b) })),
    rooms: [{ id: 'room-1', name: 'Salon', wallIds: ['n', 'e', 's', 'o'], floor: null }] as never,
  });
}

it.each([0, 10, 23, 90, 180, 217, 270])('plan tourné de %i° : une cloison accrochée ne change pas la surface ; seule au milieu, elle prend sa place', (deg) => {
  const bouts: [Pt, Pt][] = [
    [{ x: 5, z: 0 }, { x: 5, z: 4 }], [{ x: 5, z: 0 }, { x: 5, z: 2 }], [{ x: 5, z: 4 }, { x: 5, z: 2 }], [{ x: 0, z: 2 }, { x: 2, z: 2 }], [{ x: 8, z: 2 }, { x: 6, z: 2 }],
  ];
  const surfaces = bouts.flatMap(([a, b]) => [[a, b], [b, a]].map(([p, q]) => {
    avecCloison(deg, p, q);
    return Number(aire('Salon').area.toFixed(2));
  }));
  expect(surfaces).toEqual(surfaces.map(() => 32));
  avecCloison(deg, { x: 5, z: 1 }, { x: 5, z: 3 });
  expect(aire('Salon').area).toBeCloseTo(31.72, 2);
});

it.each([0, 23])('plan tourné de %i° : un poteau de 60 × 60 retire son tour, au milieu, contre chaque mur ou dans un coin', (deg) => {
  const aires = [[3, 1], [3, 0], [3, 3.4], [0, 2], [7.4, 2], [0, 0], [7.4, 3.4]].map(([x, z]) => {
    avecCloison(deg, { x, z }, { x: x + 0.6, z });
    const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
    const t = (p: Pt) => ({ x: p.x * c - p.z * s, z: p.x * s + p.z * c });
    const coins = [{ x, z }, { x: x + 0.6, z }, { x: x + 0.6, z: z + 0.6 }, { x, z: z + 0.6 }].map(t);
    const murs = coins.map((p, i) => mur(`p${i}`, p.x, p.z, coins[(i + 1) % 4].x, coins[(i + 1) % 4].z));
    useScanStore.setState({ walls: [...st().walls.filter((w) => w.id !== 'libre'), ...murs] });
    return Number(aire('Salon').area.toFixed(2));
  });
  expect(aires).toEqual(aires.map(() => 31.64));
});

it('retirer la moitié de la cloison de deux pièces réunies, puis deux millimètres : la surface tient', () => {
  for (const deg of [0, 23]) for (const [t0, t1] of [[0, 0.44], [0.44, 1]]) {
    avecCloison(deg, { x: 5, z: 0 }, { x: 5, z: 4 });
    st().retirerUnRetour('libre', t0, t1);
    expect(aire('Salon').area).toBeCloseTo(32, 2);
  }
  avecCloison(0, { x: 5, z: 0 }, { x: 5, z: 4 });
  const avant = geometrie();
  st().retirerUnRetour('n', 0.9995, 1);
  expect(geometrie()).toBe(avant);
  expect(aire('Salon').exact).toBe(true);
});

it('le mur d’angle retiré, l’appareil posé au bout de la face dehors ne reste pas en l’air', () => {
  for (const side of [1, -1] as const) for (const along of [-0.09, 0.3, 4.09]) {
    avecCloison(0, { x: 5, z: 1 }, { x: 5, z: 3 });
    useScanStore.setState({ walls: st().walls.map((w) => ({ ...w, epaisseur: 0.2 })) });
    const horsDeLaFace = () => {
      const w = st().walls.find((x) => x.id === 'o')!;
      const face = wallFace(w, wallQuads(st().walls).get('o'), side);
      const x = faceX(face, st().fixtures[0].along);
      return Math.max(-x, x - face.len, 0);
    };
    st().addFixture('variateur', 'o', 0.5, side);
    useScanStore.setState({ fixtures: st().fixtures.map((f) => ({ ...f, along })) });
    if (horsDeLaFace() > 0) continue;
    for (const coin of ['n', 's']) st().removeWall(coin);
    expect([side, along, horsDeLaFace() < 1e-6]).toEqual([side, along, true]);
  }
});

it('une pièce neuve ne se pose pas à moitié dans une pièce qui a perdu un mur', () => {
  // Un couloir de 0,70 m sans son mur de gauche ; la pièce neuve arrivait par là, contre l'autre.
  const murs = [mur('n', 0, 0, 0.7, 0), mur('cl', 0.7, 0, 0.7, 4.2), mur('s', 0.7, 4.2, 0, 4.2)];
  const couloir = [{ x: 0, z: 0 }, { x: 0.7, z: 0 }, { x: 0.7, z: 4.2 }, { x: 0, z: 4.2 }];
  const dedans = { x0: -4.34, x1: 0.7, z0: 0.005, z1: 3.695 };
  expect(estLibre(dedans, murs, [couloir])).toBe(false);
  expect(estLibre({ ...dedans, x0: -5.04, x1: 0 }, murs, [couloir])).toBe(true);
});
