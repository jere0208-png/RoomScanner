/**
 * LA DEUXIÈME PIÈCE EST REFUSÉE, ET L'IPHONE REBAPTISE LES MEUBLES en réunissant
 * la troisième. Le lit de la pièce refusée revenait au plan, hors de toute
 * pièce. Aucun meuble en double, aucun perdu, quels que soient les noms changés.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import type { ObjectData, ScanResult, SurfaceData } from 'react-native-room-scan';
import { meublesRefuses, meublesVus } from '../src/geometry/meublesDesScans';
import { useScanStore } from '../src/store/scanStore';
import { hasard } from '../tools/epreuves/scenesDuScan';

const st = () => useScanStore.getState();
type Coin = [number, number];
const rect = (x0: number, z0: number, x1: number, z1: number): Coin[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const surface = (id: string, type: string, x: number, z: number, [ux, uz]: Coin, length: number, height: number) =>
  ({ id, type, category: type, confidence: 'high', length, height, transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, x, height / 2, z, 1] }) as unknown as SurfaceData;
/** Une pièce et ses portes `[x, z, en x]`. `sans` : le rang d'un mur que le scan n'a pas vu. */
const scanDe = (k: number, c: Coin[], portes: [number, number, boolean][], dx = 0, sans = -1) => {
  const id = (n: number) => `0000000${k}-0000-4000-8000-${String(n).padStart(12, '0')}`;
  return [
    ...c.flatMap(([x, z], i) => {
      const [p, q] = c[(i + 1) % c.length];
      const l = Math.hypot(p - x, q - z);
      return i === sans ? [] : [surface(id(i), 'wall', (x + p) / 2 + dx, (z + q) / 2, [(p - x) / l, (q - z) / l], l, 2.5)];
    }),
    ...portes.map(([x, z, enX], i) => surface(id(20 + i), 'door', x + dx, z, enX ? [1, 0] : [0, 1], 0.83, 2.04)),
  ];
};
const meuble = (k: number, n: number, category: string, x: number, z: number, [width, depth, height]: [number, number, number]) =>
  ({ id: `0000000${k}-0000-4000-8000-${String(50 + n).padStart(12, '0')}`, category, confidence: 'high', width, depth, height, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, height / 2, z, 1] }) as unknown as ObjectData;
const LIT: [number, number, number] = [1.4, 2, 0.5];

const CANAPE = meuble(0, 0, 'sofa', 2.2, 0.6, [2, 0.9, 0.8]);
const TABLE = meuble(0, 1, 'table', 3.5, 2, [1.2, 0.8, 0.75]);
// Le séjour ; la chambre du bas, décalée de quinze centimètres, donc refusée ; la chambre de droite.
const MURS = (sans = -1) => [scanDe(0, rect(0, 0, 5, 4), [[1, 4, true], [5, 2, false]]), scanDe(1, rect(0, 4.1, 3, 7), [[1, 4.1, true]], 0.15, sans), scanDe(2, rect(5.1, 0, 9.5, 4), [[5.1, 2, false]])];
const MEUBLES = [
  [CANAPE, TABLE],
  [meuble(1, 0, 'bed', 1.2, 5.9, LIT), meuble(1, 1, 'storage', 2.6, 5, [0.5, 0.4, 0.6])],
  [meuble(2, 0, 'bed', 8.4, 1.1, LIT), meuble(2, 1, 'storage', 6, 0.3, [0.5, 0.4, 0.6])],
];

let neufs = 0;
/** Ce que l'iPhone livre au scan `n` ; `change` : quels meubles ont perdu leur nom. */
const livrer = (murs: SurfaceData[][], meubles: ObjectData[][], n: number, change: (o: ObjectData) => boolean, retouche = (o: ObjectData[]) => o) => ({
  modelPath: '', passages: n, surfaces: murs.slice(0, n).flat(), lots: murs.slice(0, n).map((l, i) => [...l, ...meubles[i]].map((x) => x.id)),
  objects: retouche(meubles.slice(0, n).flat()).map((o) => (n > 1 && change(o) ? { ...o, id: `0000000f-0000-4000-8000-${String(++neufs).padStart(12, '0')}` } : o)),
}) as unknown as ScanResult;
/** Les `combien` scans, l'un après l'autre : les meubles du plan, et ceux de la pièce posée à côté. */
const suivre = (livraison: (n: number) => ScanResult, combien: number) => {
  st().reset();
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  st().finalize(livraison(1));
  for (let n = 2; n <= combien; n++) st().finalizeMerge(livraison(n));
  const siens = (aCote: boolean) => st().objects.filter((o) => !!st().rooms.find((r) => r.id === o.roomId)?.aPlacer === aCote).map((o) => o.category).sort().join(' ');
  return { plan: siens(false), aCote: siens(true) };
};
const scanner = (change: (o: ObjectData) => boolean, { murs = MURS(), meubles = MEUBLES, retouche = (o: ObjectData[]) => o } = {}) =>
  suivre((n) => livrer(murs, meubles, n, change, retouche), murs.length);
const JUSTE = { plan: 'bed sofa storage table', aCote: 'bed storage' };

it('noms gardés, tous changés, et toutes les façons d’en changer une partie', () => {
  const tous = MEUBLES.flat();
  for (let m = 0; m < 2 ** tous.length; m++) expect([m, scanner((o) => !!(m & (1 << tous.findIndex((x) => x.transform[12] === o.transform[12]))))]).toEqual([m, JUSTE]);
});

it('les noms ne changent qu’au troisième scan, ou les murs changent aussi', () => {
  const tard = (n: number) => livrer(MURS(), MEUBLES, n, () => n === 3);
  const murs = (n: number) => {
    const r = tard(n);
    return n < 3 ? r : { ...r, scans: MURS().slice(0, n), surfaces: r.surfaces!.map((s, i) => ({ ...s, id: `0000000e-0000-4000-8000-${String(i).padStart(12, '0')}` })) };
  };
  for (const livraison of [tard, murs]) expect(suivre(livraison, 3)).toEqual(JUSTE);
});

it('la réunion les bouge de cinq centimètres, et change un peu leur taille', () => {
  const h = hasard(77);
  const bouge = (l: ObjectData[]) => l.map((o) => ({ ...o, width: o.width + h.bruit(0.02), transform: o.transform.map((v, i) => (i === 12 || i === 14 ? v + h.bruit(0.03) : v)) })) as ObjectData[];
  for (let k = 0; k < 30; k++) expect([k, scanner(() => true, { retouche: bouge })]).toEqual([k, JUSTE]);
});

it('le jumeau juste derrière la cloison reste, et seul celui de la pièce refusée s’en va', () => {
  // Deux commodes pareilles, dos à dos, à cinquante centimètres l'une de l'autre.
  const meubles = [[...MEUBLES[0], meuble(0, 2, 'storage', 2.2, 3.8, [0.8, 0.4, 0.8])], [...MEUBLES[1], meuble(1, 2, 'storage', 2.25, 4.32, [0.8, 0.4, 0.8])], MEUBLES[2]];
  for (const change of [() => false, () => true]) expect(scanner(change, { meubles })).toEqual({ plan: 'bed sofa storage storage table', aCote: 'bed storage storage' });
});

it('la pièce refusée restée ouverte : ses meubles la suivent, sans revenir', () => {
  const murs = MURS(2);
  const noms = scanner(() => false, { murs });
  expect(noms.plan).toBe(JUSTE.plan);
  expect(st().objects).toHaveLength(6);
  expect(scanner(() => true, { murs })).toEqual(noms);
});

describe('le tri, seul', () => {
  const tours = [[[{ x: 0, z: 0 }, { x: 5, z: 0 }, { x: 5, z: 4 }, { x: 0, z: 4 }]], [[{ x: 0, z: 4.1 }, { x: 3, z: 4.1 }, { x: 3, z: 7 }, { x: 0, z: 7 }]]];
  const [lit] = MEUBLES[1];
  const r = (...objects: ObjectData[]) => ({ modelPath: '', lots: [[], [], []], objects }) as unknown as ScanResult;
  const partis = (objets: ObjectData[], su = {}, t = tours) => [...meublesRefuses(r(...objets), (i) => i === 1, t, su)].map((o) => o.id);

  it('sans mémoire, un plan d’avant : la place seule, et le doute garde', () => {
    expect(partis([lit, CANAPE])).toEqual([lit.id]);
    expect(partis([lit, CANAPE], {}, [[], [], []])).toEqual([]);
  });
  it('le canapé vu des deux pièces et fondu en un reste au plan', () => {
    const revu = { ...CANAPE, id: 'x', transform: CANAPE.transform.map((v, i) => (i === 12 ? v + 0.05 : v)) };
    const su = { refuses: meublesVus([lit, revu]), gardes: meublesVus([CANAPE]) };
    expect(partis([lit, revu], su)).toEqual([lit.id]);
    // Rendus tous les deux, chacun le sien.
    expect(partis([lit, revu, CANAPE], su).sort()).toEqual([lit.id, 'x'].sort());
  });
  it('la pièce refusée revue par le dernier scan : un lit attend déjà à côté, l’autre vient', () => {
    const t = [tours[0], tours[1], tours[1]];
    const su = { refuses: meublesVus([lit]), gardes: [] };
    expect(partis([lit], su, t)).toEqual([lit.id]);
    expect(partis([lit, { ...lit, id: 'neuf' }], su, t)).toHaveLength(1);
  });
});
