/**
 * LES PLANS DONT LES MURS SONT TOMBÉS À ZÉRO — une version d'avant reposait les
 * murs à zéro quand on réglait une hauteur, loin du sol du relevé, et laissait
 * portes, fenêtres et meubles plus bas (voir `geometry/solRepare`). Ils se
 * réparent une fois, à l'ouverture. Au moindre doute, rien ne bouge.
 */
const mockDisque = new Map<string, string>();
let mockPlein = false;
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    if (mockPlein) throw new Error('disque plein');
    mockDisque.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockDisque.delete(k);
  }),
  getAllKeys: jest.fn(async () => [...mockDisque.keys()]),
}));
jest.mock('react-native-room-scan', () => ({
  RoomScan: { isSupported: jest.fn(async () => false) },
  scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  laserEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
}));

import type { ObjectData } from 'react-native-room-scan';
import { appartementExemple } from '../src/data/exemple';
import { CATEGORIE_CAISSON } from '../src/geometry/caisson';
import { niveauDe, type WallSeg } from '../src/geometry/floorplan';
import { solRepare } from '../src/geometry/solRepare';
import { SCHEMA_PLAN, duReleve, resetPersistCache, useScanStore, type SavedScan } from '../src/store/scanStore';
import { planDeReference } from '../tools/epreuves/plansDeReference';

const S = -1.4037219;
const cle = (id: string) => `roomscanner.scan.v2.${id}`;
const copie = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const uuid = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
const pied = (w: WallSeg) => w.yCenter - w.height / 2;
const monteMeuble = (o: ObjectData, d: number): ObjectData => ({ ...o, transform: o.transform.map((v, i) => (i === 13 ? v + d : v)) });
const monteMur = <W extends WallSeg>(w: W, d: number): W => ({ ...w, yCenter: w.yCenter + d });

type Plan = Pick<SavedScan, 'walls' | 'openings' | 'objects' | 'rooms'> & Partial<SavedScan>;

/** Le logement d'exemple comme sorti d'un scan : ses identifiants, son sol. */
function releve(sol = S): Plan {
  const e = appartementExemple();
  let texte = JSON.stringify(e);
  [...e.walls, ...e.openings, ...e.objects].forEach((x, i) => (texte = texte.split(`"${x.id}"`).join(`"${uuid(i + 1)}"`)));
  const p = JSON.parse(texte) as Plan;
  return { ...p, walls: p.walls.map((w) => monteMur(w, sol)), openings: p.openings.map((o) => monteMur(o, sol)), objects: p.objects.map((o) => monteMeuble(o, sol)) };
}
/** Ce que l'ancien code faisait des murs qu'il touchait. */
const tomber = (p: Plan, h: number, lesquels: (w: WallSeg, i: number) => boolean = () => true): Plan => ({
  ...p,
  walls: p.walls.map((w, i) => (lesquels(w, i) ? { ...w, height: h, yCenter: h / 2 } : w)),
});
/** Au micron : l'arrondi machine d'une addition ne compte pas. */
const auMicron = <T>(x: T): T => JSON.parse(JSON.stringify(x, (_, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 + 0 : v)));
const repare = (p: Plan) => solRepare(p, duReleve);
/** Le plan voulu : les mêmes murs, à la même hauteur, au sol du relevé. */
const attendu = (p: Plan, sol = S): Plan => ({ ...p, walls: p.walls.map((w) => (pied(w) === 0 ? monteMur(w, sol) : w)) });

describe('la signature nette', () => {
  it.each([S, 0.8123457])('tout le logement remis à une hauteur, sol relevé à %s m', (sol) => {
    const abime = tomber(releve(sol), 2.6);
    const gele = copie(abime);
    const apres = repare(abime);
    expect(auMicron(apres)).toEqual(auMicron(attendu(abime, sol)));
    for (const w of apres.walls) expect(pied(w)).toBeCloseTo(sol, 9);
    // Rien d'autre que `yCenter` : hauteurs choisies, longueurs, épaisseurs, appareils.
    const sansY = (ws: WallSeg[]) => ws.map((w) => ({ ...w, yCenter: 0 }));
    expect(sansY(apres.walls)).toEqual(sansY(gele.walls));
    expect({ ...apres, walls: 0 }).toEqual({ ...gele, walls: 0 });
    expect(abime).toEqual(gele);
    // Une seconde fois : plus rien à faire.
    expect(repare(apres)).toBe(apres);
  });

  it('comme un relevé d’aujourd’hui : murs et baies au centimètre, meubles au millimètre', () => {
    const p = releve(-1.04);
    const vrai = { ...p, objects: p.objects.map((o) => monteMeuble(o, 0.0026364)) };
    const haute = vrai.openings.findIndex((o) => o.type === 'window');
    // Une fenêtre haute, à 1,40 m du sol : 36 cm tout ronds dans le repère du relevé.
    const openings = vrai.openings.map((o, i) => (i === haute ? { ...o, height: 0.6, yCenter: 0.36 + 0.3 } : o));
    const cas: Plan[] = [
      { ...vrai, openings },
      { ...vrai, openings: openings.filter((o) => o.type === 'window') },
      { ...vrai, openings: [] },
    ];
    for (const c of cas) {
      const abime = tomber(c, 2.6);
      expect(auMicron(repare(abime))).toEqual(auMicron(attendu(abime, -1.04)));
    }
    // La même, retapée à 90 cm depuis un mur tombé : elle sortirait par le plafond.
    const retapee = tomber({ ...vrai, openings: openings.map((o, i) => (i === haute ? { ...o, height: 1.2, yCenter: 1.5 } : o)) }, 2.6);
    expect(repare(retapee)).toBe(retapee);
  });

  it('sans porte, une porte-fenêtre dit le sol des murs, au millimètre', () => {
    const p = tomber(releve(), 2.6);
    const baies = p.openings.filter((o) => o.type === 'window');
    const c = { ...p, openings: baies.map((o, i) => (i ? o : { ...o, height: 2.1, yCenter: S + 1.05 })) };
    expect(auMicron(repare(c))).toEqual(auMicron(attendu(c)));
  });

  it('une seule pièce réglée : ses murs rejoignent ceux qui n’ont pas bougé', () => {
    const p = releve();
    const siens = new Set(p.rooms[0].wallIds);
    const abime = tomber(p, 2.3, (w) => siens.has(w.id));
    const apres = repare(abime);
    expect(apres).toEqual(attendu(abime));
    apres.walls.forEach((w, i) => !siens.has(w.id) && expect(w).toBe(abime.walls[i]));
  });

  it('une cloison tirée à zéro dans un relevé rejoint le sol', () => {
    const p = releve();
    const neuve = { id: 'mur-1', type: 'wall', auNu: true, a: { x: 20, z: 0 }, b: { x: 23, z: 0 }, height: 2.5, yCenter: 1.25 } as WallSeg;
    expect(pied(repare({ ...p, walls: [...p.walls, neuve] }).walls.at(-1)!)).toBeCloseTo(S, 9);
  });

  it('le caisson recollé au plafond tombé suit ; celui resté à sa place ne bouge pas', () => {
    const p = tomber(releve(), 2.6);
    const room = p.rooms[0];
    const caisson = (id: string, dessus: number): ObjectData =>
      monteMeuble({ id, category: CATEGORIE_CAISSON, width: 2, depth: 0.4, height: 0.3, roomId: room.id, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 1, 1] }, dessus - 0.15);
    const apres = repare({ ...p, objects: [...p.objects, caisson('caisson-a', 2.6), caisson('caisson-b', S + 2.5)] });
    const dessus = apres.objects.slice(-2).map((o) => o.transform[13] + o.height / 2);
    expect(dessus[0]).toBeCloseTo(S + 2.6, 9);
    expect(dessus[1]).toBe(S + 2.5 - 0.15 + 0.15);
    // Un caisson que rien n'explique : on ne touche à rien.
    const doute = { ...p, objects: [...p.objects, caisson('caisson-c', 2.2)] };
    expect(repare(doute)).toBe(doute);
  });
});

describe('au moindre doute, rien', () => {
  const abime = () => tomber(releve(), 2.6);
  const lit = (p: Plan) => p.objects.findIndex((o) => o.category === 'bed');
  const changer = <K extends 'openings' | 'objects' | 'walls'>(p: Plan, k: K, i: number, f: (x: Plan[K][number]) => unknown): Plan => ({ ...p, [k]: p[k].map((x, j) => (j === i ? f(x as never) : x)) });
  const aLaMain = (bas: number): ObjectData => ({ id: 'mb-1', category: 'table', width: 1, depth: 1, height: 0.7, roomId: undefined, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2, bas + 0.35, 2, 1] });
  const porte = (p: Plan) => p.openings.findIndex((o) => o.type === 'door');
  const fenetre = (p: Plan) => p.openings.findIndex((o) => o.type === 'window');

  it.each<[string, () => Plan]>([
    ['un meuble posé depuis sur les murs tombés', () => ({ ...abime(), objects: [...abime().objects, aLaMain(0)] })],
    ['une porte posée depuis sur un mur tombé', () => changer(abime(), 'openings', porte(abime()), (o) => ({ ...o, id: 'op-1', yCenter: o.height / 2 }))],
    ['une fenêtre dont l’allège a été retapée depuis', () => changer(abime(), 'openings', fenetre(abime()), (o) => ({ ...o, yCenter: 0.9 + o.height / 2 }))],
    ['une marche : une porte quinze centimètres plus haut', () => changer(abime(), 'openings', porte(abime()), (o) => monteMur(o as WallSeg, 0.15))],
    ['une marche : un mur resté plus haut que les autres', () => changer(abime(), 'walls', 0, (w) => ({ ...w, yCenter: S + 0.17 + 1.3 }))],
    ['une marche : des meubles au sol sur deux niveaux', () => changer(abime(), 'objects', lit(abime()), (o) => monteMeuble(o as ObjectData, 0.17))],
    ['une mezzanine : le lit deux mètres plus haut', () => changer(abime(), 'objects', lit(abime()), (o) => monteMeuble(o as ObjectData, 2.1))],
    ['un meuble sous le sol des autres', () => changer(abime(), 'objects', 0, (o) => monteMeuble(o as ObjectData, -0.2))],
    ['une estrade : le lit soixante centimètres plus haut', () => changer(abime(), 'objects', lit(abime()), (o) => monteMeuble(o as ObjectData, 0.6))],
    ['une fenêtre sous le sol des autres', () => changer(abime(), 'openings', fenetre(abime()), (o) => ({ ...o, yCenter: S - 0.2 + o.height / 2 }))],
    ['une cloison dessinée sur un autre sol', () => ({ ...abime(), walls: [...abime().walls, { ...abime().walls[0], id: 'mur-9', yCenter: S + 1 + 1.3 }] })],
    ...[-0.3037219, -0.3].map((sol): [string, () => Plan] => [`un écart de ${sol} m, et une allège retapée à 90 cm : rien ne dépasse, mais elle se compte peut-être depuis zéro`, () => changer(tomber(releve(sol), 2.9), 'openings', fenetre(abime()), (o) => ({ ...o, yCenter: 0.9 + o.height / 2 }))]),
    ['une fenêtre basse retapée à 50 cm, dans un relevé jamais rangé au centimètre', () => changer(tomber(releve(-0.3037219), 2.9), 'openings', fenetre(abime()), (o) => ({ ...o, height: 0.8, yCenter: 0.9 }))],
    ['un meuble haut reposé à 1,40 m des murs tombés', () => changer(tomber(releve(-0.3), 2.9), 'objects', abime().objects.findIndex((o) => o.category === 'storage'), (o) => ({ ...(o as ObjectData), height: 0.7, transform: (o as ObjectData).transform.map((v, i) => (i === 13 ? 1.75 : v)) }))],
    ['une porte posée à la main en haut d’une marche', () => changer(abime(), 'openings', porte(abime()), (o) => ({ ...o, id: 'op-1', yCenter: S + 0.2 + o.height / 2 }))],
    ['une mezzanine : un rangement relevé deux mètres plus haut', () => changer(abime(), 'objects', abime().objects.findIndex((o) => o.category === 'storage'), (o) => monteMeuble(o as ObjectData, 2.1))],
    ['rien qui témoigne', () => ({ ...abime(), openings: [], objects: [] })],
    ['un témoin seul', () => ({ ...abime(), openings: [abime().openings[porte(abime())]], objects: [] })],
    ['un sol à trois centimètres', () => tomber(releve(-0.03), 2.6)],
    ['des hauteurs illisibles', () => changer(abime(), 'openings', porte(abime()), (o) => ({ ...o, yCenter: null }))],
  ])('%s', (_, faire) => {
    const p = faire();
    expect(repare(p)).toBe(p);
  });

  it('une marche sous un meuble de cuisine', () => {
    const p = abime();
    const i = p.objects.findIndex((o) => o.category === 'storage' && Math.abs(o.transform[13] - o.height / 2 - S) < 1e-6);
    const q = changer(p, 'objects', i, (o) => monteMeuble(o as ObjectData, 0.17));
    expect(repare(q)).toBe(q);
  });

  it('une fenêtre qui sortirait par le plafond', () => {
    const p = abime();
    const q = changer(p, 'openings', fenetre(p), (o) => ({ ...o, yCenter: 0.9123457 + o.height / 2 }));
    expect(repare(q)).toBe(q);
  });

  it('un meuble posé avant, au vrai sol, ne gêne pas', () => {
    const p = { ...abime(), objects: [...abime().objects, aLaMain(S)] };
    expect(repare(p)).toEqual(attendu(p));
  });
});

describe('étage par étage', () => {
  const maison = (): Plan => {
    const bas = releve();
    const haut = releve(-1.1183);
    const la = <T extends { id: string }>(x: T) => ({ ...x, id: `${x.id}-n1`, niveau: 1 });
    return {
      walls: [...bas.walls, ...haut.walls.map(la)],
      openings: [...bas.openings, ...haut.openings.map(la)],
      objects: [...bas.objects, ...haut.objects.map((o) => ({ ...o, id: `${o.id}-n1`, roomId: o.roomId && `${o.roomId}-n1` }))],
      rooms: [...bas.rooms, ...haut.rooms.map((r) => ({ ...la(r), wallIds: r.wallIds?.map((id) => `${id}-n1`) }))],
    };
  };
  it('chacun retrouve SON sol', () => {
    const apres = repare(tomber(maison(), 2.6));
    for (const w of apres.walls) expect(pied(w)).toBeCloseTo(niveauDe(w) ? -1.1183 : S, 9);
  });
  it('le doute d’un étage ne retient pas l’autre, et ne le touche pas', () => {
    const p = tomber(maison(), 2.6);
    const doute = { ...p, openings: p.openings.map((o) => (niveauDe(o) && o.type === 'door' ? monteMur(o, 0.2) : o)) };
    const apres = repare(doute);
    apres.walls.forEach((w, i) => (niveauDe(w) ? expect(w).toBe(doute.walls[i]) : expect(pied(w)).toBeCloseTo(S, 9)));
  });
  it('un étage dessiné à zéro au-dessus d’un relevé reste où il est', () => {
    const bas = releve();
    const murs = appartementExemple().walls.map((w) => ({ ...w, id: `${w.id}-h`, niveau: 1 }));
    const p = { ...bas, walls: [...bas.walls, ...murs] };
    expect(repare(p)).toBe(p);
  });
});

describe('un plan sain ne change pas d’un millimètre', () => {
  it.each<[string, () => unknown]>([
    ['l’exemple', () => appartementExemple()],
    ['un relevé à zéro', () => releve(0)],
    ['un relevé à −1,40 m', () => releve()],
    ['un relevé à +0,80 m', () => releve(0.8)],
    ['le studio', () => planDeReference('studio')],
    ['le T3', () => planDeReference('t3')],
    ['la maison à étage', () => planDeReference('maison')],
    ['les trente pièces', () => planDeReference('trente')],
  ])('%s', (_, faire) => {
    const p = faire() as Plan;
    expect(repare(p)).toBe(p);
  });
});

describe('à l’ouverture, une seule fois', () => {
  const st = () => useScanStore.getState();
  const AsyncStorage = jest.requireMock('@react-native-async-storage/async-storage');
  const save = (p: Plan, extra: Partial<SavedScan> = {}) => copie({ id: 'a', name: 'Maison A', createdAt: 1000, updatedAt: 1000, modelPath: null, schema: 3, ...p, ...extra }) as SavedScan;
  const ranger = (s: SavedScan) => {
    mockDisque.set(cle(s.id), JSON.stringify(s));
    mockDisque.set('roomscanner.index.v2', JSON.stringify([s.id]));
  };
  const attendre = async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
  };
  const ouvrir = async () => {
    resetPersistCache();
    useScanStore.setState({ saves: [], savesCharges: false, brouillon: null });
    await st().loadSaves();
  };
  const ecrire = async () => {
    jest.advanceTimersByTime(900);
    await attendre();
  };
  beforeEach(() => {
    jest.useFakeTimers();
    mockDisque.clear();
    mockPlein = false;
    st().reset();
  });
  afterEach(() => jest.useRealTimers());

  it('le plan se répare, se réécrit, et ne se reprend plus', async () => {
    const abime = save(tomber(releve(), 2.6));
    ranger(abime);
    await ouvrir();
    expect(st().saves[0]).toEqual({ ...abime, walls: attendu(abime).walls, schema: SCHEMA_PLAN });
    await ecrire();
    expect(JSON.parse(mockDisque.get(cle('a'))!)).toEqual(st().saves[0]);
    AsyncStorage.setItem.mockClear();
    await ouvrir();
    await ecrire();
    expect(AsyncStorage.setItem.mock.calls.filter(([k]: string[]) => k === cle('a'))).toEqual([]);
    // Déjà à cette version : même la signature nette ne se rejoue pas.
    ranger(save(tomber(releve(), 2.6), { schema: SCHEMA_PLAN }));
    await ouvrir();
    expect(st().saves[0].walls).toEqual(abime.walls);
  });

  it('ouvert au plan, il garde ses murs réparés et ses prises où elles sont', async () => {
    const abime = save(tomber(releve(), 2.6));
    ranger(abime);
    await ouvrir();
    st().openSave('a');
    for (const w of st().walls) expect(pied(w)).toBeCloseTo(S, 9);
    expect(st().fixtures.map((f) => f.height)).toEqual(abime.fixtures!.map((f) => f.height));
  });

  it('les retouches en attente se réparent aussi, chacune sur ses témoins', async () => {
    const sain = releve();
    const abime = tomber(releve(), 2.6);
    ranger(save(sain, { retouche: { at: 1, jusqua: Date.now() + 1e9, plan: { name: 'Maison A', modelPath: null, ...abime } as never } }));
    await ouvrir();
    expect(st().saves[0].walls).toEqual(sain.walls);
    expect(st().saves[0].retouche!.plan.walls).toEqual(attendu(abime).walls);
  });

  it('un relevé interrompu sous l’ancienne version aussi', async () => {
    const abime = tomber(releve(), 2.6);
    mockDisque.set('roomscanner.brouillon.v1', JSON.stringify({ at: 1, name: '', modelPath: null, photos: [], ...abime }));
    await ouvrir();
    expect(st().brouillon!.walls).toEqual(attendu(abime).walls);
  });

  /*
    CHAQUE RÉPARATION A SA BORNE — la même cuisine, la même salle d'eau, le même
    éclat de mur, partis de chaque version : seules les étapes qui manquent se
    jouent. Et le sol d'abord : rangés avant lui, les meubles ne se découperaient
    pas, leurs hauteurs se comptant depuis le pied des murs.
  */
  const logement = (murs: 'sains' | 'tombés'): Plan => {
    const d = -1.04;
    const mur = (k: number, ax: number, az: number, bx: number, bz: number) => ({ id: uuid(k), type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.6, yCenter: murs === 'sains' ? d + 1.3 : 1.3 }) as WallSeg;
    const boite = (k: number, roomId: string, category: string, x: number, width: number, bas: number, height: number, depth = 0.6) =>
      ({ id: uuid(k), roomId, category, width, height, depth, transform: [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, x, d + bas + height / 2, 0.3, 1] }) as ObjectData;
    return {
      // Le dernier, un « mur » de 0 cm : ôté à chaque ouverture (voir `planRepare`).
      walls: [mur(1, 0, 0, 10, 0), mur(2, 10, 0, 10, 3), mur(3, 10, 3, 0, 3), mur(4, 0, 3, 0, 0), mur(5, 10, 0, 10, 0)],
      openings: [{ id: uuid(6), type: 'door', a: { x: 4, z: 3 }, b: { x: 4.83, z: 3 }, height: 2.04, yCenter: d + 1.02 } as WallSeg],
      objects: [
        boite(11, 'cuisine', 'storage', 1, 2, 0, 0.9), boite(12, 'cuisine', 'sink', 1.5, 0.45, 0.68, 0.24, 0.42), boite(13, 'cuisine', 'refrigerator', 3, 0.6, 0, 1.9),
        boite(21, 'bains', 'storage', 6, 0.8, 0, 0.84, 0.47), boite(22, 'bains', 'sink', 6, 0.5, 0.7, 0.19, 0.4), boite(23, 'bains', 'toilet', 7.4, 0.37, 0, 0.78, 0.67),
      ],
      rooms: [{ id: 'cuisine', name: 'Cuisine', floor: null, wallIds: [] }, { id: 'bains', name: 'Salle de bains', floor: null, wallIds: [] }],
    };
  };
  it.each<[number | undefined, { eclat: boolean; cuisine: boolean; vasque: boolean; sol: boolean }]>([
    [undefined, { eclat: true, cuisine: true, vasque: true, sol: true }],
    [0, { eclat: true, cuisine: true, vasque: true, sol: true }],
    [1, { eclat: true, cuisine: true, vasque: true, sol: true }],
    [2, { eclat: true, cuisine: false, vasque: true, sol: true }],
    [3, { eclat: true, cuisine: false, vasque: false, sol: true }],
    [4, { eclat: true, cuisine: false, vasque: false, sol: false }],
  ])('parti de la version %s', async (schema, joue) => {
    const lu = async (murs: 'sains' | 'tombés') => {
      ranger(save(logement(murs), { schema }));
      await ouvrir();
      return st().saves[0];
    };
    const a = await lu('tombés');
    const modeles = a.objects.map((o) => o.modele);
    expect({
      eclat: a.walls.length === 4,
      cuisine: modeles.includes('evier'),
      vasque: modeles.includes('meubleVasque'),
      sol: a.walls.every((w) => Math.abs(pied(w) + 1.04) < 1e-6),
    }).toEqual(joue);
    expect(a.schema).toBe(4);
    // Les meubles se rangent comme dans le plan qui n'a jamais été abîmé.
    expect(auMicron(a.objects)).toEqual(auMicron((await lu('sains')).objects));
  });

  describe('la cuisine découpée par une version 2 ou 3', () => {
    const boite = (k: number, category: string, x: number, [width, depth, height]: number[], bas = 0) =>
      ({ id: uuid(k), roomId: 'cuisine', category, width, depth, height, transform: [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, x, bas + height / 2, 0.31, 1] }) as ObjectData;
    const cuisine = (): Plan => {
      const p = logement('sains');
      return {
        ...p,
        rooms: [{ id: 'cuisine', name: 'Cuisine', floor: null, wallIds: p.walls.slice(0, 4).map((w) => w.id) }],
        walls: p.walls.slice(0, 4).map((w) => ({ ...w, yCenter: 1.3 })),
        openings: [],
        // Ce que l'ancienne découpe laissait : le four dans la boîte de sa colonne, la cuisinière dans le meuble bas.
        objects: [boite(11, 'storage', 0.32, [0.61, 0.6, 2.12]), boite(12, 'oven', 0.33, [0.56, 0.56, 0.58], 0.82), boite(13, 'storage', 3.74, [2.06, 0.6, 0.92]), boite(14, 'stove', 3.5, [0.6, 0.6, 0.9])],
      };
    };
    const lu = async (extra: Partial<SavedScan>) => {
      ranger(save(cuisine(), extra));
      await ouvrir();
      return st().saves[0];
    };
    const modeles = (p: SavedScan) => p.objects.map((o) => o.modele).filter((m) => m === 'colonneFour' || m === 'plaque').sort();

    it.each([2, 3])('se reprend sur un relevé que personne n’a retouché (format %s), une seule fois', async (schema) => {
      const p = await lu({ schema, cleDuReleve: 'scan-1' });
      expect(modeles(p)).toEqual(['colonneFour', 'plaque']);
      // Rien ne part : chaque appareil garde son numéro, et le plan de travail sa longueur.
      for (const k of [12, 13, 14]) expect(p.objects.some((o) => o.id === uuid(k))).toBe(true);
      expect(p.objects.filter((o) => o.height < 1).reduce((t, o) => t + o.width, 0)).toBeCloseTo(2.06, 3);
      await ecrire();
      const ecrit = mockDisque.get(cle('a'));
      await ouvrir();
      await ecrire();
      expect(mockDisque.get(cle('a'))).toBe(ecrit);
    });

    it.each<[string, Partial<SavedScan>]>([
      ['modifié depuis', { cleDuReleve: 'scan-1', updatedAt: 2000 }],
      ['dessiné, ou copié', {}],
      ['avec des retouches en attente', { cleDuReleve: 'scan-1', retouche: { at: 1, jusqua: Date.now() + 1e9, plan: { name: 'A', modelPath: null, ...cuisine() } } as never }],
      ['déjà au format 4', { cleDuReleve: 'scan-1', schema: 4 }],
    ])('%s : ses meubles restent où ils sont', async (_, extra) => {
      const p = await lu(extra);
      expect(p.objects.map((o) => [o.id, o.width, ...o.transform])).toEqual(cuisine().objects.map((o) => [o.id, o.width, ...o.transform]));
    });
  });

  it('disque plein : le plan d’origine y reste au caractère près, et se répare au lancement suivant', async () => {
    const abime = save(tomber(releve(), 2.6));
    ranger(abime);
    const avant = mockDisque.get(cle('a'));
    mockPlein = true;
    await ouvrir();
    await ecrire();
    expect(mockDisque.get(cle('a'))).toBe(avant);
    expect(st().saves[0].walls).toEqual(attendu(abime).walls);
    mockPlein = false;
    await ouvrir();
    await ecrire();
    expect(JSON.parse(mockDisque.get(cle('a'))!).walls).toEqual(attendu(abime).walls);
  });
});
