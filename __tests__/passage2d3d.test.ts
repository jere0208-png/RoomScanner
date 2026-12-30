/**
 * « POUR QUE LE NOIR DU 2D SUIVE LE NOIR DU 3D » (patron, 30/12/2026) : vue du
 * dessus, la maquette pose le haut de ses murs au pixel des murs du plan.
 */
import { buildScene, sceneFraming, type ScenePalette } from '../src/geometry/scene3d';
import { avanceDeLaCible, cameraOrbite, projeterParLaCamera, reculDeLOeil } from '../src/geometry/maquette3d';
import { pocheDesMurs, facadesEpaisses } from '../src/geometry/poche';
import { roomParts, wallQuadsOf, type WallSeg } from '../src/geometry/floorplan';
import { enInclinant, vueSurLePlan } from '../src/ui/vueMaquette';

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
const MURS = [mur('n', 0, 0, 6, 0), mur('e', 6, 0, 6, 4), mur('s', 6, 4, 0, 4), mur('o', 0, 4, 0, 0)];
const PAL: ScenePalette = {
  floor: '#EEEEEE', floorStroke: '#CCCCCC', wall: '#FFFFFF', wallStroke: '#888888', wallTop: '#F4F4F4',
  wallTopStroke: '#949494', opening: '#B9C2CE', door: '#E8A13B', window: '#3EB8E5', passage: '#2F6BFF',
  object: '#D8E1F2', objectTop: '#E9EEF9', objectStroke: '#9FACBF', arase: '#1B1F27',
};

test.each([0, 0.4, -1.2, Math.PI / 2])('le haut des murs tombe au pixel du plan (rotation %p)', (rot) => {
  const layout = { w: 390, h: 520 };
  const { faces } = buildScene(MURS, [], [], { palette: PAL });
  const { center, radius3d } = sceneFraming(faces);
  const echelle = 42;
  const [c, s] = [Math.cos(rot), Math.sin(rot)];
  const toPx = (p: { x: number; z: number }) => ({
    x: 210 + (p.x * c - p.z * s) * echelle,
    y: 180 + (p.x * s + p.z * c) * echelle,
  });
  const vue = vueSurLePlan({ echelle, rot, toPx }, { centre: center, rayon: radius3d, layout });
  const o = cameraOrbite(vue, center, radius3d, layout, 2.5);
  for (const p of [{ x: 0, z: 0 }, { x: 6, z: 0 }, { x: 6, z: 4 }, { x: 1.7, z: 3.1 }]) {
    const vu = projeterParLaCamera(o, { ...p, y: 2.5 }, layout);
    expect(vu.sx).toBeCloseTo(toPx(p).x, 1);
    expect(vu.sy).toBeCloseTo(toPx(p).y, 1);
  }
});

test('les façades de la maquette ont l’épaisseur de celles du plan', () => {
  const pieces = roomParts(MURS).map((p) => p.surface?.pts ?? []);
  const q = facadesEpaisses(MURS, wallQuadsOf(MURS), pieces);
  const xs = [...q.values()].flatMap((m) => [m.a1, m.b1, m.a2, m.b2]).map((p) => p.x);
  const plan = pocheDesMurs(MURS).contours.flat().map((p) => p.x);
  expect(Math.min(...xs)).toBeCloseTo(Math.min(...plan), 4);
  expect(Math.max(...xs)).toBeCloseTo(Math.max(...plan), 4);
});

test('en inclinant, la cible redescend au milieu du logement sans à-coup', () => {
  expect(avanceDeLaCible(0, 2.5, 1.2)).toBeCloseTo(1.3);
  expect(avanceDeLaCible(25, 2.5, 1.2)).toBeCloseTo(0);
  let avant = reculDeLOeil(0, 5);
  for (let t = 1; t <= 80; t++) {
    const r = reculDeLOeil(t, 5);
    expect(Math.abs(r - avant)).toBeLessThan(0.3);
    avant = r;
  }
});

test('en inclinant, la maison revient entière à l’écran ; un zoom voulu se garde', () => {
  const duPlan = { theta: 0, tilt: 0, zoom: 1.2, ox: 4, oy: -12 };
  expect(enInclinant(duPlan, 0)).toEqual(duPlan);
  expect(enInclinant(duPlan, 40)).toMatchObject({ zoom: 1, ox: 0, oy: -0, tilt: 40 });
  // Tourner sans incliner la rend entière aussi : à 37°, ses angles touchaient les bords.
  expect(enInclinant(duPlan, 0, duPlan.theta + 30)).toMatchObject({ zoom: 1, ox: 0, theta: duPlan.theta + 30 });
  const zoomee = { theta: 0, tilt: 0, zoom: 2.4, ox: 4, oy: -12 };
  expect(enInclinant(zoomee, 40)).toEqual({ ...zoomee, tilt: 40 });
});
