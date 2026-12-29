/**
 * LA VUE DE LA PAGE DE GARDE SE VOIT EN ENTIER.
 *
 * Elle s'agrandissait d'un facteur fixe (1,6) et la case rognait le reste : un
 * studio, presque aussi haut que large, y perdait le faîte de ses murs du fond
 * et l'angle du devant. C'est la première page du dossier.
 */
import { buildScanPdf } from '../src/export/pdf';
import { detectRooms, type WallSeg } from '../src/geometry/floorplan';

const latin1 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
};
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id,
  type: 'wall',
  a: { x: ax, z: az },
  b: { x: bx, z: bz },
  height: 2.5,
  yCenter: 1.25,
});

/** La case de la vue, et la boîte de tout ce qui s'y dessine. */
const vue = (l: number, h: number) => {
  const m = l * 0.45;
  const walls = [
    mur('n1', 0, 0, m, 0), mur('n2', m, 0, l, 0), mur('e', l, 0, l, h),
    mur('s2', l, h, m, h), mur('s1', m, h, 0, h), mur('o', 0, h, 0, 0), mur('r', m, 0, m, h),
  ];
  const rooms = detectRooms(walls).map((r, i) => ({ id: `r${i + 1}`, wallIds: r.wallIds }));
  const page = latin1(
    buildScanPdf({ name: 'Essai', walls, openings: [], objects: [], rooms, roomNames: { r1: 'Séjour', r2: 'Entrée' } } as never, false, {
      garde: true,
    } as never),
  ).split('stream\n')[1];
  const c = /([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) re W n/.exec(page)!;
  const [x, y, w, haut] = c.slice(1).map(Number);
  // Du rognage à la fin de la vue : les faces de la maquette.
  const dedans = page.slice(c.index + c[0].length);
  const faces = dedans.slice(0, dedans.indexOf('\nQ'));
  const pts = [...faces.matchAll(/([-\d.]+) ([-\d.]+) [ml]\b/g)].map((q) => ({ x: +q[1], y: +q[2] }));
  const xs = pts.map((q) => q.x);
  const ys = pts.map((q) => q.y);
  return {
    case: { x0: x, x1: x + w, y0: y, y1: y + haut },
    dessin: { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) },
    n: pts.length,
  };
};

it.each([
  ['un studio', 4.1, 5.2],
  ['un studio carré', 4, 4],
  ['un T2', 6, 8],
  ['un couloir', 2, 10],
  ['une longère', 16, 5],
])('%s tient dans sa case, avec de l’air', (_, l, h) => {
  const v = vue(l, h);
  expect(v.n).toBeGreaterThan(40);
  expect(v.dessin.x0).toBeGreaterThan(v.case.x0 + 2);
  expect(v.dessin.x1).toBeLessThan(v.case.x1 - 2);
  expect(v.dessin.y0).toBeGreaterThan(v.case.y0 + 2);
  expect(v.dessin.y1).toBeLessThan(v.case.y1 - 2);
});

it('et la remplit : le plus grand possible, pas une vignette', () => {
  const v = vue(4.1, 5.2);
  const part = Math.max(
    (v.dessin.x1 - v.dessin.x0) / (v.case.x1 - v.case.x0),
    (v.dessin.y1 - v.dessin.y0) / (v.case.y1 - v.case.y0),
  );
  expect(part).toBeGreaterThan(0.8);
});
