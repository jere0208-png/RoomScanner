/**
 * « NORMES AUTO » SUR DES PIÈCES RELEVÉES — les scans simulés du banc
 * (`?scan=cuisine`, `bains`, `t2`), passés par le vrai chemin d'un relevé. Une
 * pièce meublée au catalogue est trop propre : au scan, le lit flotte à
 * quarante centimètres de son mur, une boîte tourne le dos à la pièce, et le
 * lave-linge s'appelle « washerDryer ». Ce qu'un électricien déplacerait,
 * du plus au moins gênant.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { FIXTURES, socketsOf, type Fixture } from '../src/geometry/electrical';
import { roomParts, type WallSeg } from '../src/geometry/floorplan';
import { fixturePlacement, roomInputsOf } from '../src/geometry/nfc15100';
import { useScanStore } from '../src/store/scanStore';
import { scanner } from '../tools/essai-web/doublures/scan-simule';
import { installer } from '../tools/placement-elec/installer';

jest.setTimeout(60000);
const releve = async (cas: string) => {
  Object.assign(globalThis, { window: { essai: {}, performance } });
  const r = await scanner({ dire() {} }, new URLSearchParams({ scan: cas })).stopRoomScan();
  useScanStore.getState().reset();
  useScanStore.getState().finalize(r as never);
  const { walls, openings, rooms, objects } = useScanStore.getState();
  const plan = { walls, openings, rooms, objects, fixtures: [] };
  const pose = installer(plan as never);
  const mur = (f: Fixture) => walls.find((w) => w.id === f.wallId)!;
  const au = (f: Fixture) => {
    const w = mur(f);
    const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
    return { x: w.a.x + ((w.b.x - w.a.x) * f.along) / L, z: w.a.z + ((w.b.z - w.a.z) * f.along) / L };
  };
  const lieu = fixturePlacement(pose.fixtures, walls, roomInputsOf(rooms as never, roomParts(walls, rooms), objects));
  const pieces = (nom: RegExp) => rooms.filter((r) => nom.test(r.name)).map((r) => r.id);
  return { ...pose, plan, au, mur, dans: (nom: RegExp) => pose.fixtures.filter((f) => pieces(nom).includes(lieu.get(f.id) ?? '')) };
};
const aLaPorte = (o: WallSeg, p: { x: number; z: number }) => Math.min(...[o.a, o.b].map((j) => Math.hypot(j.x - p.x, j.z - p.z)));

it('salle de bains : l’interrupteur est entre la porte et la fenêtre, pas au fond derrière elle', async () => {
  const r = await releve('bains');
  const i = r.dans(/^Salle de bains$/).filter((f) => f.kind === 'inter');
  expect(i).toHaveLength(1);
  const portes = r.plan.openings.filter((o) => o.type === 'door');
  expect(Math.min(...portes.map((o) => aLaPorte(o, r.au(i[0]))))).toBeLessThan(0.2);
});

it('chambre : un lit relevé à quarante centimètres de son mur a ses prises et sa commande', async () => {
  const r = await releve('t2');
  const lit = r.plan.objects.find((o) => o.category === 'bed')!;
  const tete = { x: lit.transform[12], z: lit.transform[14] + lit.depth / 2 };
  const auLit = r.dans(/Chambre/).filter((f) => Math.hypot(r.au(f).x - tete.x, r.au(f).z - tete.z) < 1.3);
  expect(auLit.filter((f) => f.kind === 'prise2')).toHaveLength(2);
  expect(auLit.filter((f) => f.kind === 'va')).toHaveLength(1);
});

it('chambre : la télévision face au lit se met à côté de la fenêtre, pas devant', async () => {
  const r = await releve('t2');
  const tele = r.dans(/Chambre/).find((f) => f.kind === 'rjPrise2')!;
  const devant = r.plan.openings.filter((o) => o.type === 'window' && Math.abs(o.a.z - r.au(tele).z) < 0.2 && (o.a.x - r.au(tele).x) * (o.b.x - r.au(tele).x) < 0);
  expect(r.rapport.join()).toMatch(/RJ45 et double face au lit/);
  expect(devant).toEqual([]);
});

it('cuisine : une boîte relevée à l’envers se branche quand même au mur de son dos', async () => {
  const r = await releve('cuisine');
  for (const [usage, cat] of [['FRI', 'refrigerator'], ['PL', 'stove']]) {
    const o = r.plan.objects.find((x) => x.category === cat)!;
    const f = r.fixtures.find((x) => x.usage === usage)!;
    // Le mur du plan de travail, plein sud : celui que longent tous les meubles.
    expect([usage, Math.abs(r.mur(f).a.z - r.mur(f).b.z) < 0.1]).toEqual([usage, true]);
    expect(Math.abs(r.au(f).x - o.transform[12])).toBeLessThan(o.width / 2);
  }
});

it('cuisine : la machine est sous les feux, la prise du four attend donc ailleurs', async () => {
  const r = await releve('cuisine');
  const linge = r.plan.objects.find((x) => /washer/i.test(x.category))!;
  const four = r.fixtures.find((x) => x.usage === 'FO')!;
  const evier = r.plan.objects.find((x) => x.category === 'sink')!;
  for (const o of [linge, evier]) expect(Math.hypot(r.au(four).x - o.transform[12], r.au(four).z - o.transform[14])).toBeGreaterThan(0.5);
  expect(four.height).toBeLessThan(0.8);
});

it('« washerDryer », le mot de l’iPhone, c’est le lave-linge', async () => {
  for (const cas of ['cuisine', 'bains']) {
    const r = await releve(cas);
    expect(r.fixtures.filter((f) => f.usage === 'LL')).toHaveLength(1);
    expect(r.fixtures.filter((f) => f.usage === 'SL')).toEqual([]);
    expect(r.rapport.join()).toMatch(/lave-linge/);
  }
});

it('le tableau se dit dans la pièce où il est, pas de l’autre côté de la cloison', async () => {
  const r = await releve('t2');
  expect(r.dans(/Entrée/).some((f) => f.kind === 'tableau')).toBe(true);
  expect(r.rapport).toContain(`${FIXTURES.tableau.label} : Entrée`);
});

it('rien de tout cela ne retire une prise exigée', async () => {
  for (const cas of ['cuisine', 'bains', 't2']) {
    const r = await releve(cas);
    expect(r.constats.filter((c) => c.severity === 'alerte' && /socle|prise|commande|point lumineux/i.test(c.message))).toEqual([]);
    expect(r.fixtures.some((f) => socketsOf(f.kind) > 0)).toBe(true);
  }
});
