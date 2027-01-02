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
