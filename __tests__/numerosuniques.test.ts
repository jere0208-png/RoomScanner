/**
 * UN NUMÉRO NE SERT QU'UNE FOIS DANS UN PLAN — deux disjoncteurs clipsés dans
 * la même milliseconde tiraient parfois les mêmes lettres. Murs, portes,
 * meubles, appareils, notes, photos, plans : tous se numérotaient ainsi. Ici
 * l'heure et le hasard sont arrêtés : le pire cas, à chaque fois.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import fs from 'node:fs';
import path from 'node:path';
import { CATALOG_ITEMS } from '../src/geometry/catalogue';
import { roomParts } from '../src/geometry/floorplan';
import { ancrerElec } from '../src/geometry/viseur';
import { lirePieceAEclairer, poseDeLaProposition } from '../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../src/geometry/propositionsLumiere';
import { useScanStore } from '../src/store/scanStore';
import { scanner } from '../tools/essai-web/doublures/scan-simule';

const st = () => useScanStore.getState();
const LISTES = ['walls', 'openings', 'rooms', 'objects', 'fixtures', 'ceiling', 'notes', 'mesures', 'photos', 'saves', 'folders'] as const;
const seuls = (quoi = '') => {
  for (const l of LISTES) {
    const ids = (st()[l] as { id: string }[]).map((x) => x.id);
    expect([quoi, l, ids.filter((id, i) => ids.indexOf(id) !== i)]).toEqual([quoi, l, []]);
  }
  const departs = (st().existant?.departs ?? []).map((d) => d.id);
  expect(new Set(departs).size).toBe(departs.length);
};
const scan = async (cas: string) => {
  Object.assign(globalThis, { window: { essai: {}, performance } });
  return (await scanner({ dire() {} }, new URLSearchParams({ scan: cas })).stopRoomScan()) as never;
};

beforeEach(() => {
  st().reset();
  useScanStore.setState({ saves: [], folders: [] });
  jest.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
  jest.spyOn(Math, 'random').mockReturnValue(0.123456789);
});
afterEach(() => jest.restoreAllMocks());

it('tout ce qu’on pose à la main deux fois dans le même instant porte deux numéros', () => {
  const a = st().addRoomBox(4, 3, 'Séjour')!;
  const b = st().addRoomBox(3, 3, 'Chambre')!;
  expect(a).not.toBe(b);
  seuls('pièces');
  st().addRoomPolygone([{ x: 20, z: 0 }, { x: 24, z: 0 }, { x: 24, z: 3 }, { x: 20, z: 3 }]);
  st().addRoomRect({ x: 30, z: 0 }, { x: 34, z: 3 }, 'Bureau');
  seuls('pièces tracées');
  const murs = st().rooms.find((r) => r.id === a)!.wallIds!;
  for (let i = 0; i < 2; i++) {
    st().addOpening(murs[i], 'door');
    st().addFixture('prise', murs[i], 0.5 + i);
    st().addFixture('inter', murs[i], 2 + i / 2);
    st().addCeiling('dcl', a, { x: 1 + i, z: 1 });
    st().addPhoto(murs[i], 1, `/photos/${i}.jpg`);
    st().addNote(`note ${i}`, { x: i, z: 1 });
    st().addMesure({ x: 0, z: i }, { x: 2, z: i });
    st().addObject(CATALOG_ITEMS[i], 1 + i, 1.5);
    seuls(`pose ${i}`);
  }
  for (const o of [...st().objects]) st().dupliquerMeuble(o.id);
  for (const o of [...st().openings]) st().dupliquerOuverture(o.id);
  for (const f of [...st().fixtures]) st().repeterFixture(f.id);
  seuls('copies');
  st().duplicateRoom(a);
  st().duplicateRoom(a);
  seuls('pièces copiées');
  for (const id of murs) st().couperMur(id, 1);
  seuls('murs coupés');
  expect(st().walls.length).toBeGreaterThan(20);
});

it('plans, copies et dossiers', () => {
  st().addRoomBox(4, 3, 'Séjour');
  st().saveAsCopy('Un');
  const id = st().saves[0].id;
  st().duplicateSave(id);
  st().duplicateSave(id);
  st().addFolder('Chantiers');
  st().addFolder('Devis');
  expect(st().saves.length).toBeGreaterThan(2);
  seuls();
});

it('deux relevés dans le même plan, et les mêmes murs rendus deux fois', async () => {
  const [t2, bains] = [await scan('t2'), await scan('bains')];
  st().finalize(t2);
  seuls('premier');
  st().finalizeMerge(bains);
  seuls('deuxième');
  st().finalizeMerge(bains);
  seuls('troisième');
  expect(st().rooms.length).toBeGreaterThan(8);
});

it('les lampes posées d’un coup, pièce après pièce, et les appareils visés', async () => {
  st().finalize(await scan('t2'));
  for (const { id: r } of st().rooms.slice(0, 3)) {
    const s = { ...st(), trame: 0.6, parts: roomParts(st().walls, st().rooms) };
    const piece = lirePieceAEclairer(s as never, r);
    const p = piece && proposerEclairage(piece, { max: 1 })[0];
    if (!p) continue;
    st().poserEclairage(poseDeLaProposition(s as never, r, p));
  }
  expect(st().ceiling.length).toBeGreaterThan(1);
  const w = st().walls[0];
  const vise = { kind: 'prise', x: (w.a.x + w.b.x) / 2, y: 0.3, z: (w.a.z + w.b.z) / 2, wallId: w.id, along: 1, height: 0.3 };
  for (let i = 0; i < 2; i++) st().poserDAuto(ancrerElec([vise as never], st().walls, []).fixtures, []);
  expect(st().fixtures.filter((f) => f.kind === 'prise').length).toBeGreaterThan(1);
  seuls();
});

it('personne ne refait un numéro de plan dans son coin', () => {
  // Ceux-là nomment un téléphone ou une vue à l'écran, pas un morceau de plan.
  const AILLEURS = ['geometry/numeroNeuf.ts', 'store/accountStore.ts', 'components/Exploration.tsx', 'components/Iso3DView.tsx'];
  const src = path.join(__dirname, '../src');
  const fautifs = (fs.readdirSync(src, { recursive: true }) as string[])
    .filter((f) => /\.tsx?$/.test(f) && !AILLEURS.includes(f))
    .flatMap((f) =>
      fs.readFileSync(path.join(src, f), 'utf8').split('\n')
        .filter((l) => /`[^`]*\$\{(now|now\.getTime\(\)|Date\.now\(\))\}|(Date\.now|Math\.random)\(\)\.toString/.test(l) && !/fetch\(/.test(l))
        .map((l) => `${f} : ${l.trim()}`),
    );
  expect(fautifs).toEqual([]);
});
