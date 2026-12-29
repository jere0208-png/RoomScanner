/**
 * DANS LE DXF, LA SURFACE SE LIT SOUS LE NOM DE LA PIÈCE, SCAN TOURNÉ OU NON.
 *
 * Un scan part de l'orientation du téléphone, et l'export remet le plan
 * d'aplomb. L'écart de trente centimètres entre les deux textes se comptait
 * avant ce redressement : il tournait avec, et la surface venait s'écrire à
 * côté du nom, ou en plein dessus.
 */
import { buildDxf } from '../src/export/dxf';
import type { WallSeg } from '../src/geometry/floorplan';

/** Le texte et sa place, sur le calque des pièces. */
const textes = (dxf: string) => {
  const l = dxf.split(/\r?\n/);
  const out: Record<string, string>[] = [];
  for (let i = 0; i + 1 < l.length; i += 2) {
    const code = l[i].trim();
    if (code === '0') out.push({ type: l[i + 1] });
    else if (out.length > 0) out[out.length - 1][code] ??= l[i + 1];
  }
  return out
    .filter((e) => e.type === 'TEXT' && /PIECES/.test(e['8']))
    .map((e) => ({ mot: e['1'], x: +(e['11'] ?? e['10']), y: +(e['21'] ?? e['20']) }));
};

const plan = (degres: number) => {
  const a = (degres * Math.PI) / 180;
  const q = (x: number, z: number) => ({ x: x * Math.cos(a) - z * Math.sin(a), z: x * Math.sin(a) + z * Math.cos(a) });
  const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
    id, type: 'wall', a: q(ax, az), b: q(bx, bz), height: 2.5, yCenter: 1.25,
  });
  const walls = [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 3), mur('s', 5, 3, 0, 3), mur('o', 0, 3, 0, 0)];
  return { walls, openings: [], rooms: [{ id: 'r1', name: 'Chambre', wallIds: walls.map((w) => w.id) }], fixtures: [], objects: [] };
};

it.each([0, 12, 30, 44, 60, 90, 135, 180, 217, 270, -20])('scan tourné de %i°', (degres) => {
  const [nom, surface] = textes(buildDxf(plan(degres)));
  expect(nom.mot).toBe('Chambre');
  expect(surface.mot).toMatch(/ m2$/);
  // Même axe, trente centimètres plus bas sur la feuille (y monte en DXF).
  expect(surface.x - nom.x).toBeCloseTo(0, 0);
  expect(nom.y - surface.y).toBeCloseTo(300, 0);
});
