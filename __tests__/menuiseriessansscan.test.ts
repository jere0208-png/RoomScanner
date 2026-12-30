/**
 * UN PLAN DESSINÉ N'A PAS ÉTÉ SCANNÉ — tour 5, relecture des documents : ses
 * menuiseries se disaient « relevées au scan ». Ce qui compte vaut pour tous :
 * elles se confirment sur place avant de commander.
 */
import { buildScanPdf } from '../src/export/pdf';
import { detectRooms, type WallSeg } from '../src/geometry/floorplan';

const latin1 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
};
const pagesDe = (b: Uint8Array) => latin1(b).split('stream\n').slice(1).filter((p) => p.includes(' Tj'));
const mots = (page: string) =>
  [...page.matchAll(/BT \/(F\d) ([\d.]+) Tf .*?\(((?:\\.|[^\\)])*)\) Tj/g)].map((m) => ({
    gras: m[1] === 'F2',
    corps: +m[2],
    // Les traits longs et les apostrophes, rendus à leur signe.
    mot: m[3].replace(/\x97/g, '—').replace(/\x92/g, '’').replace(/\\([()])/g, '$1'),
  }));
const mur = (id: string, ax: number, az: number, bx: number, bz: number, plus: Partial<WallSeg> = {}): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...plus,
});

describe('le carnet des menuiseries', () => {
  it('demande de confirmer les cotes sur place, sans prétendre à un scan', () => {
    const walls = [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('o', 0, 4, 0, 0)].map((w) => ({ ...w, auNu: true }));
    const rooms = detectRooms(walls).map((r, i) => ({ id: `r${i}`, wallIds: r.wallIds }));
    const openings = [{ id: 'p', type: 'door', a: { x: 1, z: 0 }, b: { x: 1.8, z: 0 }, height: 2.04, yCenter: 1.02 }];
    const tout = pagesDe(buildScanPdf({ name: 'Dessin', walls, openings, objects: [], rooms, roomNames: {} } as never, false, { metre: true } as never))
      .flatMap(mots).map((m) => m.mot).join('\n');
    expect(tout).toContain('Cotes de tableau à confirmer sur place avant commande.');
    expect(tout).not.toMatch(/relevées au scan/);
  });
});
