/**
 * DEUX MURS QUI SE TOUCHENT SE RETROUVENT, où que tombe leur coin.
 *
 * Un débutant a tracé une salle d'eau et un placard dans son studio, puis
 * ajouté un balcon : le studio passait de 25,20 à 26,95 m², « contour pas
 * fermé ». Un coin valait -9e-32, écrit « -0.000 » ; son voisin, « 0.000 ».
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import { cleDuCoin, closedLoop, jonctionsDetaillees, roomParts, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { pourquoiOuverte } from '../src/geometry/diagnosticPlan';
import { useScanStore } from '../src/store/scanStore';
import { planDeReference } from '../tools/epreuves/plansDeReference';
import { PRETS } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();

/** Ce que le calcul laisse au bout d'un nombre juste : rien, un cheveu, ou un cheveu sous zéro. */
const CHEVEUX = [0, 1e-10, -9e-32, -1e-10, 4e-16, -4e-12];
const ebouriffer = (walls: WallSeg[], d: Pt): WallSeg[] => {
  let i = 0;
  const p = (q: Pt): Pt => ({ x: q.x + d.x + CHEVEUX[i++ % 6], z: q.z + d.z + CHEVEUX[(i * 5 + 1) % 6] });
  return walls.map((w) => ({ ...w, a: p(w.a), b: p(w.b) }));
};
const aires = (walls: WallSeg[], rooms: { id: string; wallIds?: string[] }[]) =>
  roomParts(walls, rooms as never).map((p) => `${p.roomId} ${p.surface ? `${p.surface.area.toFixed(4)} ${p.surface.exact}` : 'rien'}`);

/** Chaque plan, un de ses coins posé tour à tour au zéro et au demi-millimètre, là où l'arrondi bascule. */
const PLANS: [string, () => { walls: WallSeg[]; rooms: { id: string; wallIds?: string[] }[] }][] = [
  ...Object.entries(PRETS).map(([nom, poser]): [string, () => never] => [nom, () => (poser(), { walls: st().walls, rooms: st().rooms }) as never]),
  ...(['studio', 't3', 'maison', 'trente'] as const).map((nom): [string, () => never] => [`référence ${nom}`, () => planDeReference(nom) as never]),
];

describe('un cheveu de calcul ne sépare pas deux murs', () => {
  it.each(PLANS)('%s : mêmes surfaces', (_nom, plan) => {
    const { walls, rooms } = plan();
    const murs = walls.filter((w) => w.type === 'wall');
    const coins = murs.map((w) => w.a).filter((p, i, l) => l.findIndex((q) => cleDuCoin(p) === cleDuCoin(q)) === i).slice(0, 12);
    const fautes: string[] = [];
    for (const c of coins)
      for (const bord of [0, 0.0005]) {
        const d = { x: bord - c.x, z: bord - c.z };
        const juste = aires(walls.map((w) => ({ ...w, a: { x: w.a.x + d.x + 0.0002, z: w.a.z + d.z + 0.0002 }, b: { x: w.b.x + d.x + 0.0002, z: w.b.z + d.z + 0.0002 } })), rooms);
        const lu = aires(ebouriffer(walls, d), rooms);
        for (const [i, a] of lu.entries()) if (a !== juste[i]) fautes.push(`${juste[i]} → ${a}`);
      }
    expect(fautes).toEqual([]);
  });

  it('le coin à -9e-32 du débutant : la boucle se ferme, le coin a ses deux murs, rien n’est « ouvert »', () => {
    const mur = (id: string, ax: number, az: number, bx: number, bz: number) => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r' }) as WallSeg;
    const murs = [mur('a', 0, 0, 4, 0), mur('b', 4, 0, 4, 3), mur('c', 4, 3, -9e-32, 3), mur('d', 0, 3, 0, -9e-32)];
    expect(closedLoop(murs)).toHaveLength(4);
    const loin = murs.map((w) => ({ ...w, a: { x: w.a.x + 1, z: w.a.z + 1 }, b: { x: w.b.x + 1, z: w.b.z + 1 } }));
    const pourquoi = (m: WallSeg[]) => pourquoiOuverte(m, m.map((w) => w.id), new Set(m.map((w) => w.id)));
    expect(pourquoi(murs)).toEqual(pourquoi(loin));
    expect(jonctionsDetaillees(murs).length).toBe(jonctionsDetaillees(loin).length);
  });

  it('une clé : ni zéro négatif, ni bascule au demi-millimètre, et le vrai millimètre compte', () => {
    expect(cleDuCoin({ x: -9e-32, z: -0.0002 })).toBe(cleDuCoin({ x: 0, z: 0 }));
    for (const v of [0.0005, 1.0005, -2.0345, 0.0035, 12.3455]) expect(cleDuCoin({ x: v - 1e-10, z: v })).toBe(cleDuCoin({ x: v, z: v + 1e-10 }));
    expect(cleDuCoin({ x: 1, z: 0 })).not.toBe(cleDuCoin({ x: 1.001, z: 0 }));
  });

  it('personne ne refait la clé dans son coin', () => {
    const fichiers = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? fichiers(join(d, f)) : /\.tsx?$/.test(f) ? [join(d, f)] : []));
    const refaites = fichiers(join(__dirname, '../src'))
      .flatMap((f) => readFileSync(f, 'utf8').split('\n').map((l) => [f, l]))
      .filter(([, l]) => /\.x\.toFixed\(3\)\}[:|]|round\([a-z]+\.x \* (1000|1e[34])\)\}[:| ]/.test(l));
    expect(refaites).toEqual([]);
  });
});

it('exemple, puis Chambre, Chambre, Séjour : « Chambre 3 » reste à 10,20 m² (elle passait à 11,34)', () => {
  // Les murs tels que l'app les avait posés, avec leurs zéros négatifs.
  const murs: number[][] = [[0, 0, 5, 0, 0, 0, 0, 0], [5, 0, 8, 0, 0, 0, 0, 0], [8, 0, 8, 3.599999999999999, 0, 0, 0, 0], [8, 3.599999999999999, 8, 6.000000000000001, 0, 0, 0, 0], [8, 6.000000000000001, 5, 6.000000000000001, 0, 0, 0, 0], [5, 6.000000000000001, 2.5999999999999996, 6.000000000000001, 0, 0, 0, 0], [2.5999999999999996, 6.000000000000001, 8.730165586115547e-32, 6.000000000000001, 0, 0, 0, 0], [8.730165586115547e-32, 6.000000000000001, 6.111115910280883e-32, 4.2, 0, 0, 0, 0], [5, 0, 5, 3.599999999999999, 0, 0, 1, 0], [5, 3.599999999999999, 5, 4.2, 0, 0, 1, 0], [5, 4.2, 5, 6.000000000000001, 0, 0, 1, 0], [6.111115910280883e-32, 4.2, 2.6, 4.2, 0, 0, 1, 0], [2.6, 4.2, 5, 4.2, 0, 0, 1, 0], [2.6, 4.2, 2.5999999999999996, 6.000000000000001, 0, 0, 1, 0], [5, 3.599999999999999, 8, 3.599999999999999, 0, 0, 1, 0], [6.111115910280883e-32, 4.2, -3.61, 4.2, 1, 1, 0, 0], [-3.61, 4.2, -3.61, 1.0599999999999998, 1, 1, 0, 0], [6.111115910280883e-32, 4.2, 1.5423292535470792e-32, 1.0599999999999996, 0, 0, 0, 0], [-3.61, 1.0599999999999998, -3.61, -2.0800000000000005, 2, 1, 0, 0], [1.5423292535470792e-32, 1.0599999999999996, 0, 0, 0, 0, 0, 0], [0, 0, -3.0264574031867234e-32, -2.0800000000000005, 2, 0, 0, 0], [-3.61, 1.0599999999999998, 0, 1.0599999999999996, 1, 1, 0, 0], [-3.61, -6.220000000000001, 1.5299999999999998, -6.220000000000001, 3, 1, 0, 0], [1.5299999999999998, -6.220000000000001, 1.5299999999999998, -2.0800000000000005, 3, 1, 0, 0], [-3.61, -2.0800000000000005, -3.61, -6.220000000000001, 3, 1, 0, 0], [-3.61, -2.0800000000000005, 0, -2.0800000000000005, 2, 1, 0, 0], [0, -2.0800000000000005, 1.5299999999999998, -2.0800000000000005, 3, 1, 0, 0]];
  const pieces: [string, number[]][] = [["Séjour-cuisine", [0, 8, 9, 12, 11, 17, 19]], ["Chambre", [1, 2, 14, 8]], ["Salle d’eau", [3, 4, 10, 9, 14]], ["Bureau", [6, 7, 11, 13]], ["Entrée", [5, 13, 12, 10]], ["Chambre 2", [21, 17, 15, 16]], ["Chambre 3", [25, 20, 19, 21, 18]], ["Séjour", [22, 23, 26, 25, 24]]];
  const walls = murs.map(([ax, az, bx, bz, groupe, auNu, deuxFaces, epaisseur], i) => ({
    id: `m${i}`, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25,
    ...(groupe ? { roomId: `g${groupe}` } : null), ...(auNu ? { auNu: true } : null), ...(deuxFaces ? { deuxFaces: true } : null), ...(epaisseur ? { epaisseur } : null),
  }));
  const rooms = pieces.map(([name, ids], i) => ({ id: `r${i}`, name, floor: null, wallIds: ids.map((k) => `m${k}`) }));
  const parts = roomParts(walls as never, rooms as never);
  expect(parts.every((p) => p.surface?.exact)).toBe(true);
  expect(parts.find((p) => p.roomId === `r${pieces.findIndex(([n]) => n === 'Chambre 3')}`)!.surface!.area).toBeCloseTo(10.2, 2);
});
