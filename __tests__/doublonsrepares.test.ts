/**
 * UN PLAN D'HIER PEUT PORTER DEUX FOIS LE MÊME NUMÉRO — on prend un vrai plan,
 * on lui donne des doublons comme l'app en faisait, on l'écrit sur le disque,
 * avec la version d'aujourd'hui, on relance. Rien ne manque, rien n'a bougé, et chaque lien retombe sur ce
 * qu'il désignait avant l'abîme.
 */
const mockDisque = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => void mockDisque.set(k, v)),
  removeItem: jest.fn(async (k: string) => void mockDisque.delete(k)),
  multiGet: jest.fn(async (ks: string[]) => ks.map((k) => [k, mockDisque.get(k) ?? null])),
  getAllKeys: jest.fn(async () => [...mockDisque.keys()]),
}));

import { roomParts } from '../src/geometry/floorplan';
import { sansDoublon } from '../src/geometry/doublons';
import { circuitsDuLogement, reperesDuPlan } from '../src/geometry/tableauFini';
import { SCHEMA_PLAN, useScanStore, type SavedScan } from '../src/store/scanStore';
import { scanner } from '../tools/essai-web/doublures/scan-simule';
import { installer } from '../tools/placement-elec/installer';

jest.setTimeout(60000);
const st = () => useScanStore.getState();
const copie = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const LISTES = ['walls', 'openings', 'rooms', 'objects', 'fixtures', 'ceiling', 'photos', 'notes', 'mesures'] as const;

/** Le T2 relevé et équipé, enregistré par la vraie voie. */
async function bon(): Promise<SavedScan> {
  mockDisque.clear();
  st().reset();
  useScanStore.setState({ saves: [] });
  Object.assign(globalThis, { window: { essai: {}, performance } });
  st().finalize((await scanner({ dire() {} }, new URLSearchParams({ scan: 't2' })).stopRoomScan()) as never);
  const pose = installer({ ...st(), fixtures: [] } as never);
  st().poserDAuto(pose.fixtures, pose.ceiling);
  st().addNote('ici', { x: 1, z: 1 });
  st().addNote('là', { x: 2, z: 1 });
  st().addPhoto(st().walls[0].id, 1, '/photos/a.jpg');
  st().addPhoto(st().walls[1].id, 1, '/photos/b.jpg');
  st().decrireTableau({ rangees: 2, parRangee: 13 });
  for (const rangee of [0, 1]) {
    const d = st().ajouterDepart({ organe: 'differentiel', calibre: 40, sensibilite: 30, typeDiff: rangee ? 'AC' : 'A', rangee });
    st().ajouterDepart({ organe: 'disjoncteur', calibre: 16, usage: `Prises ${rangee}`, sousDifferentiel: d, rangee });
  }
  st().saveAsCopy('Le T2');
  const plan = copie(st().saves[0]);
  return { ...plan, reperes: reperesDuPlan(plan as never, null, true)! };
}

/** Le second prend le numéro du premier, et tout ce qui le désignait aussi. */
function abimer(plan: SavedScan, ids: [string, string][]): SavedScan {
  let json = JSON.stringify(plan);
  for (const [a, b] of ids) json = json.split(`"${b}"`).join(`"${a}"`);
  return JSON.parse(json);
}
async function rouvrir(plan: SavedScan) {
  mockDisque.clear();
  mockDisque.set('roomscanner.index.v2', JSON.stringify([plan.id]));
  mockDisque.set(`roomscanner.scan.v2.${plan.id}`, JSON.stringify({ ...plan, schema: SCHEMA_PLAN }));
  useScanStore.setState({ saves: [] });
  await st().loadSaves();
  st().openSave(plan.id);
  return st();
}
/** Les morceaux du plan, les numéros d'aujourd'hui remplacés par ceux d'origine (même rang dans la liste). */
function commeAvant(avant: SavedScan, apres: Record<string, unknown>) {
  const noms = new Map<string, string>();
  const noter = (x: { id: string }[] = [], y: { id: string }[] = []) => {
    expect(y.length).toBe(x.length);
    y.forEach((m, i) => noms.set(m.id, x[i].id));
    expect(new Set(y.map((m) => m.id)).size).toBe(y.length);
  };
  for (const l of LISTES) noter(avant[l] as never, apres[l] as never);
  noter(avant.existant?.departs, (apres.existant as SavedScan['existant'])?.departs);
  const rendre = (x: unknown): unknown => {
    if (typeof x === 'string') return noms.get(x) ?? x;
    if (Array.isArray(x)) return x.map(rendre);
    if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [noms.get(k) ?? k, rendre(v)]));
    return x;
  };
  return Object.fromEntries([...LISTES, 'existant' as const].map((l) => [l, rendre(copie(apres[l]))]));
}
const garder = (p: object) => Object.fromEntries([...LISTES, 'existant'].map((l) => [l, copie((p as Record<string, unknown>)[l])]));
const paire = (l: { id: string }[], i: number, j: number): [string, string] => [l[i].id, l[j].id];

it('deux interrupteurs de deux pièces : chacun rallume sa lampe, chaque circuit garde son numéro', async () => {
  const plan = await bon();
  const inters = plan.fixtures!.filter((f) => f.kind === 'inter');
  const prises = plan.fixtures!.filter((f) => f.kind === 'prise' || f.kind === 'prise2');
  const lampes = plan.ceiling!.filter((c) => c.kind === 'dcl');
  const s = await rouvrir(abimer(plan, [paire(inters, 0, 1), paire(prises, 0, 3), paire(lampes, 0, 2)]));
  expect(commeAvant(plan, s as never)).toEqual(garder(plan));
  const etiquettes = (p: { [K in 'walls' | 'rooms' | 'objects']: SavedScan[K] } & Pick<SavedScan, 'fixtures' | 'ceiling' | 'reperes'>) =>
    circuitsDuLogement(p.walls, p.rooms, p.fixtures!, p.ceiling!, p.objects, p.reperes).map((c) => `C${c.numero} ${c.label} ${c.fixtureIds.length} ${c.ceilingIds?.length ?? 0}`);
  expect(etiquettes({ ...s, reperes: s.reperes! })).toEqual(etiquettes(plan));
});

it('deux disjoncteurs, deux différentiels : chacun reste dans sa rangée, sous le sien', async () => {
  const plan = await bon();
  const d = plan.existant!.departs;
  const s = await rouvrir(abimer(plan, [paire(d, 0, 2), paire(d, 1, 3)]));
  expect(commeAvant(plan, s as never)).toEqual(garder(plan));
  st().deplacerDepart(s.existant!.departs[1].id, { rangee: 1 });
  expect(st().existant!.departs.filter((x) => x.rangee === 1)).toHaveLength(3);
});

it('meubles, portes, notes et photos : rien ne part, rien ne bouge', async () => {
  const plan = await bon();
  const s = await rouvrir(abimer(plan, [paire(plan.objects, 0, 2), paire(plan.openings, 0, 1), paire(plan.notes!, 0, 1), paire(plan.photos!, 0, 1)]));
  expect(commeAvant(plan, s as never)).toEqual(garder(plan));
});

it('deux murs : les pièces gardent leur surface, et l’appareil trop loin pour l’un va sur l’autre', async () => {
  const plan = await bon();
  const long = (w: { a: { x: number; z: number }; b: { x: number; z: number } }) => Math.hypot(w.a.x - w.b.x, w.a.z - w.b.z);
  const parLongueur = [...plan.walls].sort((a, b) => long(a) - long(b));
  const court = parLongueur[0];
  const grand = plan.walls.find((w) => long(w) > long(court) + 1 && plan.walls.indexOf(w) > plan.walls.indexOf(court))!;
  const abime = abimer(plan, [[court.id, grand.id]]);
  const s = await rouvrir(abime);
  expect(s.walls.map(({ id: _, ...w }) => w)).toEqual(plan.walls.map(({ id: _, ...w }) => w));
  const surfaces = (p: unknown) => roomParts((p as SavedScan).walls, (p as SavedScan).rooms).map((x) => `${x.roomId} ${x.surface?.area.toFixed(2)}`);
  expect(surfaces(s)).toEqual(surfaces(plan));
  const noms = s.walls.map((w) => w.id);
  expect(new Set(noms).size).toBe(noms.length);
  for (const [i, r] of s.rooms.entries()) expect(r.wallIds).toEqual(expect.arrayContaining(plan.rooms[i].wallIds!.filter((x) => x !== grand.id)));
  for (const [i, f] of s.fixtures.entries()) {
    if (plan.fixtures![i].wallId === grand.id && f.along > long(court) + 0.05) expect(f.wallId).toBe(noms[plan.walls.indexOf(grand)]);
  }
});

it('les modifications en attente se réparent aussi, et le résultat ne change pas d’une ouverture à l’autre', async () => {
  const plan = await bon();
  const abime = abimer(plan, [paire(plan.fixtures!, 0, 1)]);
  const attend = { ...plan, retouche: { at: 1, jusqua: Date.now() + 1e7, plan: abime } } as SavedScan;
  const un = copie((await rouvrir(attend)).fixtures);
  expect(new Set(un.map((f) => f.id)).size).toBe(un.length);
  expect(copie((await rouvrir(attend)).fixtures)).toEqual(un);
  // Le relevé interrompu passe par le même tamis.
  mockDisque.set('roomscanner.brouillon.v1', JSON.stringify({ ...abime, at: 5 }));
  await st().loadSaves();
  expect(copie(st().brouillon!.fixtures)).toEqual(un);
  // Réparé deux fois, il ne bouge plus.
  expect(sansDoublon(sansDoublon(abime))).toEqual(sansDoublon(abime));
});

it('un plan sain ne change pas d’un signe, même abîmé d’ailleurs', async () => {
  const plan = await bon();
  expect(sansDoublon(plan)).toBe(plan);
  const bancal = { walls: null, fixtures: [null, { id: 3 }, {}], notes: 'x', existant: {} };
  expect(sansDoublon(bancal)).toBe(bancal);
});
