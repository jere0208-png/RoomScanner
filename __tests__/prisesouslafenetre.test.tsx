/**
 * UNE PRISE SOUS UNE FENÊTRE, DANS L'ALLÈGE — choix voté (02/01/2027) : elle s'y
 * glisse, s'y répète, s'y copie, et « Normes auto » comme le contrôle l'y posent,
 * quand la plaque entière y tient. Jamais sous une porte ni une porte-fenêtre.
 * Sur l'exemple, le studio, le T2, le T3 et des relevés au hasard, graine écrite.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));
import { completerAuxNormes, corrigerConstat, poserAuxNormes } from '../src/geometry/auto';
import { FIXTURES, faceX, fromFaceX, pieceDuCote, socketsOf, type Fixture } from '../src/geometry/electrical';
import { niveauDe, roomParts, segLength, solDesMurs, type WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { auSol, faceDe, malPoses, percee } from '../tools/epreuves/plaquesAuMur';
import { hasard, PRETS, RELEVES } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
let heure = 1e12;
beforeEach(() => void jest.spyOn(Date, 'now').mockImplementation(() => (heure += 5)));
afterEach(() => jest.restoreAllMocks());
const patienter = () => void (heure += 5000);
const lui = (id: string) => st().fixtures.find((f) => f.id === id)!;
const X = (f: Fixture) => faceX(faceDe(st().walls, f), f.along);

const PLANS: [string, () => void][] = [
  ...Object.entries(PRETS),
  ...Object.entries(RELEVES).flatMap(([n, f]) => [1, 2].map((g): [string, () => void] => [`${n}, graine ${g}`, () => f(g, g * 13)])),
];

/** Chaque fenêtre à allège, et la face de son mur qui donne dans une pièce. */
const fenetres = () =>
  st().openings.flatMap((o) => {
    const murs = st().walls.filter((w) => niveauDe(w) === niveauDe(o));
    const sol = solDesMurs(murs);
    const wall = murs.find((w) => percee(o, w));
    if (!wall || auSol(o, sol)) return [];
    const side = ([1, -1] as const).find((s) => pieceDuCote(wall, s, st().walls, st().rooms));
    if (!side) return [];
    const face = faceDe(st().walls, { wallId: wall.id, side });
    const t = (p: { x: number; z: number }) => (p.x - face.A.x) * face.ux + (p.z - face.A.z) * face.uz;
    const [x0, x1] = [t(o.a), t(o.b)].sort((a, b) => a - b);
    return [{ o, wall, side, face, x0, x1, x: (x0 + x1) / 2, bas: o.yCenter - o.height / 2 - sol }];
  });

it.each(PLANS)('%s : elle se pose, se glisse et se répète sous chaque fenêtre ; « Annuler » rend tout', (_nom, ouvrir) => {
  ouvrir();
  useScanStore.setState({ fixtures: [] });
  const la = fenetres();
  for (const { wall, side, face, x, x0, x1, bas } of la) {
    useScanStore.setState({ fixtures: [] });
    // Posée au doigt, à sa hauteur d'office.
    const pose = st().addFixture('prise', wall.id, x, side)!;
    if (lui(pose).height + FIXTURES.prise.h / 2 < bas) expect([X(lui(pose)), malPoses(st(), st().fixtures)]).toEqual([expect.closeTo(x, 2), []]);
    st().removeFixture(pose);
    // Glissée depuis le bord du mur.
    const f = st().addFixture('prise', wall.id, 0.05, side, 0.25)!;
    const avant = st().fixtures;
    patienter();
    st().moveFixture(f, fromFaceX(face, x), 0.25);
    st().rangerLAppareil(f, { depuis: { x: X(avant[0]), y: avant[0].height } });
    expect([X(lui(f)), lui(f).height]).toEqual([expect.closeTo(x, 3), expect.closeTo(0.25, 6)]);
    st().undo();
    expect(st().fixtures).toEqual(avant);
    st().redo();
    // Répétée jusqu'au bout du mur : rien dans le vide, et la série reste sous la fenêtre quand elle est large.
    for (let k = 0; k < 12; k++) {
      patienter();
      const n = st().fixtures.length;
      const neuf = st().repeterFixture(st().fixtures[n - 1].id);
      if (!neuf) break;
      expect(malPoses(st(), st().fixtures)).toEqual([]);
    }
    if (x1 - x0 > 1.5) expect(st().fixtures.filter((q) => X(q) > x0 && X(q) < x1).length).toBeGreaterThan(1);
    // À hauteur de main, la vitre : l'interrupteur va à côté.
    patienter();
    st().addFixture('inter', wall.id, x, side);
    expect(malPoses(st(), st().fixtures)).toEqual([]);
  }
  if (/exemple|Studio|T2|T3|scanné/.test(_nom)) expect(la.length).toBeGreaterThan(0);
});

it.each(PLANS)('%s : au hasard sur les murs, jamais dans le vide, ni sous une porte ou une porte-fenêtre', (_nom, ouvrir) => {
  ouvrir();
  const h = hasard(11);
  const murs = st().walls.filter((w) => w.type === 'wall' && segLength(w) > 0.9);
  // Une ouverture sur deux devient une porte-fenêtre.
  st().openings.forEach((o, i) => void (i % 2 && o.type === 'window' && st().setModeleOuverture(o.id, 'portefenetre')));
  useScanStore.setState({ fixtures: [] });
  const ids = (['prise', 'rj45', 'prise2', 'inter', 'applique'] as const).flatMap((k) => {
    const w = murs[Math.floor(h() * murs.length)];
    const id = st().addFixture(k, w.id, h() * segLength(w), h() < 0.5 ? 1 : -1);
    return id ? [id] : [];
  });
  for (let i = 0; i < 60; i++) {
    patienter();
    const id = ids[Math.floor(h() * ids.length)];
    const f = lui(id);
    const w = st().walls.find((q) => q.id === f.wallId)!;
    st().moveFixture(id, h() * segLength(w), h() * 2.4);
    const large = st().openings.filter((o) => percee(o, w)).reduce((t, o) => t + segLength(o), 0);
    if (segLength(w) - large > 1) expect([i, malPoses(st(), [lui(id)])]).toEqual([i, []]);
  }
});

it('copier l’équipement d’une chambre dans une autre : la prise sous la fenêtre reste sous la fenêtre', () => {
  st().reset();
  st().commencerAuClavier();
  const [a, b] = [st().addRoomBox(4, 3, 'Chambre 1'), st().addRoomBox(4, 3, 'Chambre 2')] as unknown as string[];
  const [r1, r2] = [st().rooms[0].id ?? a, st().rooms[1].id ?? b];
  // Le même mur de chacune, du côté du dehors : celui qu'elles ne partagent pas, au nord.
  const nord = (r: string) => {
    const siens = st().walls.filter((w) => st().rooms.find((q) => q.id === r)!.wallIds!.includes(w.id) && Math.abs(w.a.z - w.b.z) < 0.01);
    return siens.sort((p, q) => p.a.z - q.a.z)[0];
  };
  for (const r of [r1, r2]) st().addOpening(nord(r).id, 'deux', [0.3, 0.7]);
  const f = fenetres();
  expect(f).toHaveLength(2);
  const de = f.find((q) => q.wall.id === nord(r1).id)!;
  st().addFixture('prise', de.wall.id, de.x, de.side, 0.25);
  expect(st().copierEquipement(r1, r2).copies).toBe(1);
  const vers = f.find((q) => q.wall.id === nord(r2).id)!;
  const copie = st().fixtures[1];
  expect([copie.wallId, X(copie)]).toEqual([vers.wall.id, expect.closeTo(vers.x, 1)]);
});

// ------------------------------------------------- « Normes auto », le contrôle

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1' });
const baie = (id: string, type: 'door' | 'window', ax: number, bx: number, z: number, bas: number, haut: number): WallSeg => ({ id, type, a: { x: ax, z }, b: { x: bx, z }, height: haut - bas, yCenter: (bas + haut) / 2, roomId: 'r1' });
const meuble = (category: string, x: number, z: number, w: number, d: number, h: number) => ({ id: `${category}${x}`, category, roomId: 'r1', width: w, depth: d, height: h, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, h / 2, z, 1] });
const MURS = [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0)];
/** Trois murs d'armoires, d'un angle à l'autre ; il ne reste que le mur de la fenêtre. */
const ARMOIRES = [meuble('storage', 3.7, 1.5, 0.6, 3, 2.3), meuble('storage', 0.3, 1.5, 0.6, 3, 2.3), meuble('storage', 2, 2.75, 2.8, 0.5, 2.3)];
const PIECE = { id: 'r1', name: 'Chambre', kind: 'bedroom' as const, area: 12, wallIds: ['n', 'e', 's', 'o'], interieur: { x: 2, z: 1.5 }, outline: [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 3 }, { x: 0, z: 3 }] };
let rang = 0;
const id = (p: string) => `${p}-${(rang += 1)}`;
const plan = (openings: WallSeg[], objects: ReturnType<typeof meuble>[]) => ({ rooms: [PIECE], walls: MURS, openings, objects, fixtures: [] as Fixture[], ceiling: [], id });
const PRISE = { type: 'poser', kind: 'prise', label: 'Poser la prise' } as never;

describe('le contrôle et « Normes auto » trouvent l’allège, puis une autre hauteur, puis un autre mur', () => {
  it('rien que le mur de la fenêtre : dans l’allège, à 25 cm', () => {
    const openings = [baie('f', 'window', 0.15, 3.85, 0, 0.95, 2.1)];
    const pose = corrigerConstat(PRISE, 'r1', plan(openings, ARMOIRES))?.fixtures;
    expect(pose?.map((f) => [f.wallId, f.height])).toEqual([['n', 0.25]]);
    expect(malPoses({ walls: MURS, openings }, pose!)).toEqual([]);
  });

  it('une allège de 25 cm : plus bas, la plaque entière dans le plein', () => {
    const openings = [baie('f', 'window', 0.15, 3.85, 0, 0.25, 2.1)];
    const pose = corrigerConstat(PRISE, 'r1', plan(openings, ARMOIRES))!.fixtures;
    expect(pose[0].wallId).toBe('n');
    expect(pose[0].height).toBeGreaterThanOrEqual(0.05);
    expect(malPoses({ walls: MURS, openings }, pose)).toEqual([]);
  });

  it('un meuble bas tout le long : au-dessus de lui', () => {
    const pose = corrigerConstat(PRISE, 'r1', plan([], [...ARMOIRES, meuble('storage', 2, 0.25, 4, 0.5, 0.6)]))!.fixtures;
    expect([pose[0].wallId, pose[0].height > 0.64, pose[0].height <= 1.3]).toEqual(['n', true, true]);
  });

  it('une porte-fenêtre à la place : aucune place sous elle', () => {
    expect(corrigerConstat(PRISE, 'r1', plan([baie('f', 'window', 0.15, 3.85, 0, 0, 2.1)], ARMOIRES))).toBeNull();
    expect(corrigerConstat(PRISE, 'r1', plan([baie('f', 'window', 0.15, 3.85, 0, 0.1, 2.1)], ARMOIRES))).toBeNull();
  });

  it('« Normes auto » : les socles exigés y sont, sans rien laisser « sans place libre »', () => {
    for (const bas of [0.95, 0.25]) {
      const openings = [baie('f', 'window', 0.15, 3.85, 0, bas, 2.1)];
      const p = plan(openings, ARMOIRES);
      const la = poserAuxNormes({ ...p, placement: new Map() });
      expect([bas, la.rapport.join(' ').includes('sans place libre')]).toEqual([bas, false]);
      expect([bas, la.fixtures.reduce((n, f) => n + socketsOf(f.kind), 0) >= 3]).toEqual([bas, true]);
      expect(malPoses({ walls: MURS, openings }, la.fixtures)).toEqual([]);
    }
  });

  it('pièces au hasard : une place existe, elle est trouvée ; rien dans le vide', () => {
    const h = hasard(23);
    let posees = 0;
    for (let k = 0; k < 120; k++) {
      const bas = [0, 0.2, 0.3, 0.6, 0.95][Math.floor(h() * 5)];
      const [x0, l] = [0.1 + h() * 1.5, 1 + h() * 2.2];
      const openings = [baie('f', 'window', x0, Math.min(3.9, x0 + l), 0, bas, 2.15)];
      const objects = ARMOIRES.filter(() => h() < 0.85);
      const pose = corrigerConstat(PRISE, 'r1', plan(openings, objects));
      // L'allège d'au moins vingt centimètres, ou un mur nu : il y a toujours une place.
      if (bas >= 0.2 || objects.length < 3) expect([k, bas, !!pose]).toEqual([k, bas, true]);
      if (pose) {
        posees++;
        expect([k, malPoses({ walls: MURS, openings }, pose.fixtures)]).toEqual([k, []]);
      }
    }
    expect(posees).toBeGreaterThan(60);
  });
});

it.each(PLANS)('%s : « Normes auto » d’un bout à l’autre, rien dans le vide ni sous une porte', (_nom, ouvrir) => {
  ouvrir();
  useScanStore.setState({ fixtures: [], ceiling: [] });
  const { walls, openings, objects, rooms } = st();
  const n = niveauDe(rooms[0]);
  const murs = walls.filter((w) => niveauDe(w) === n);
  const siennes = openings.filter((o) => niveauDe(o) === n);
  const entrees = roomParts(murs, rooms.filter((r) => niveauDe(r) === n)).map((p) => {
    const r = rooms.find((q) => q.id === p.roomId)!;
    return { id: r.id, name: r.name, kind: r.kind, area: p.surface?.area ?? 0, wallIds: r.wallIds ?? [], outline: p.surface?.pts, interieur: p.labelAt };
  });
  const ctx = { rooms: entrees as never, walls: murs, openings: siennes, objects: objects.filter((o) => entrees.some((r) => r.id === o.roomId)) as never, fixtures: [], ceiling: [], id };
  const un = poserAuxNormes({ ...ctx, placement: new Map() });
  const deux = completerAuxNormes({ ...ctx, fixtures: un.fixtures, ceiling: un.ceiling }, () => []);
  expect(un.fixtures.length + deux.fixtures.length).toBeGreaterThan(0);
  expect(malPoses({ walls: murs, openings: siennes }, [...un.fixtures, ...deux.fixtures])).toEqual([]);
});
