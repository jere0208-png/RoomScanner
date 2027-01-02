/**
 * LA 3D S'OUVRE UN PEU INCLINÉE, TOUT LE LOGEMENT DANS L'ÉCRAN (vote 96) : sous les boutons du
 * haut, au-dessus de ceux du bas, quels que soient le logement, le téléphone et le sens du plan ;
 * et le passage reste d'un seul mouvement, sans saut au départ ni à l'arrivée.
 */
import { buildScene, sceneFraming, type ScenePalette } from '../src/geometry/scene3d';
import { cameraOrbite, projeterParLaCamera } from '../src/geometry/maquette3d';
import type { WallSeg } from '../src/geometry/floorplan';
import { avanceDeLOeil, departDesNoms, dureeDuRetour, PASSAGE, posesDuPassage, TAILLE_DE_POSE, vueEnRoute } from '../src/ui/passageMaquette';
import { enInclinant, enTournant, memeCadrage, recadree, tourDuLogement, vueDOuverture, vueRecentree, vueSurLePlan, type CadreDeLaMaquette } from '../src/ui/vueMaquette';

const mur = (id: string, ax: number, az: number, bx: number, bz: number, sol = 0): WallSeg =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: sol + 1.25 }) as WallSeg;
const boite = (w: number, d: number, sol = 0) => [mur(`n${sol}`, 0, 0, w, 0, sol), mur(`e${sol}`, w, 0, w, d, sol), mur(`s${sol}`, w, d, 0, d, sol), mur(`o${sol}`, 0, d, 0, 0, sol)];
const PAL: ScenePalette = {
  floor: '#EEEEEE', floorStroke: '#CCCCCC', wall: '#FFFFFF', wallStroke: '#888888', wallTop: '#F4F4F4',
  wallTopStroke: '#949494', opening: '#B9C2CE', door: '#E8A13B', window: '#3EB8E5', passage: '#2F6BFF',
  object: '#D8E1F2', objectTop: '#E9EEF9', objectStroke: '#9FACBF', arase: '#1B1F27',
};
const LOGEMENTS: Record<string, WallSeg[]> = {
  studio: boite(5, 4.2), carre: boite(9, 9), large: boite(16, 6), long: boite(5, 17), couloir: boite(1.6, 9), cabine: boite(1.4, 1.2),
  'en L': [mur('1', 0, 0, 9, 0), mur('2', 9, 0, 9, 4), mur('3', 9, 4, 4, 4), mur('4', 4, 4, 4, 11), mur('5', 4, 11, 0, 11), mur('6', 0, 11, 0, 0)],
  'deux niveaux': [...boite(8, 7), ...boite(8, 7, 2.75)],
};
/** Écran, et bande laissée par les boutons : iPhone SE, 16, 16 Pro Max, avec les niveaux, fin de scan. */
const ECRANS = [
  { w: 375, h: 667, haut: 78, bas: 150 }, { w: 393, h: 852, haut: 117, bas: 190 }, { w: 440, h: 956, haut: 120, bas: 245 }, { w: 361, h: 420, haut: 14, bas: 66 },
];
const cadreDe = (murs: WallSeg[], layout: { w: number; h: number }) => {
  const { faces } = buildScene(murs, [], [], { palette: PAL });
  const { center, radius3d } = sceneFraming(faces);
  const haut = Math.max(...murs.map((m) => m.height));
  return { faces, haut, cadre: { centre: center, rayon: radius3d, layout, coins: tourDuLogement(faces), haut } as CadreDeLaMaquette };
};
const auxBords = (faces: { pts: { x: number; y: number; z: number }[] }[], cadre: CadreDeLaMaquette, haut: number, vue: Parameters<typeof cameraOrbite>[0]) => {
  const cam = cameraOrbite(vue, cadre.centre, cadre.rayon, cadre.layout, haut);
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const f of faces) for (const p of f.pts) {
    const q = projeterParLaCamera(cam, p, cadre.layout);
    [x0, x1, y0, y1] = [Math.min(x0, q.sx), Math.max(x1, q.sx), Math.min(y0, q.sy), Math.max(y1, q.sy)];
  }
  return { x0, x1, y0, y1 };
};

describe.each(Object.keys(LOGEMENTS))('%s', (nom) => {
  it.each(ECRANS)('tient entre les boutons, sans rester minuscule (%o)', (e) => {
    const { faces, haut, cadre } = cadreDe(LOGEMENTS[nom], { w: e.w, h: e.h });
    const utile = e.h - e.haut - e.bas;
    for (const theta of [0, 90, 180, 270, -23, 41]) {
      const v = vueDOuverture(theta, cadre, { haut: e.haut, utile });
      expect([v.theta, v.tilt > 15 && v.tilt < 45]).toEqual([theta, true]);
      const b = auxBords(faces, cadre, haut, v);
      expect(b.x0).toBeGreaterThanOrEqual(10);
      expect(b.x1).toBeLessThanOrEqual(e.w - 10);
      expect(b.y0).toBeGreaterThanOrEqual(e.haut + 8);
      expect(b.y1).toBeLessThanOrEqual(e.haut + utile - 8);
      // Un des deux sens est rempli, et la maison est au milieu de la bande.
      expect(Math.max((b.x1 - b.x0) / e.w, (b.y1 - b.y0) / utile)).toBeGreaterThan(0.84);
      expect(Math.abs((b.x0 + b.x1) / 2 - e.w / 2)).toBeLessThan(4);
      expect(Math.abs((b.y0 + b.y1) / 2 - e.haut - utile / 2)).toBeLessThan(4);
    }
  });
});

const PLAN = (rot: number, echelle = 50, x = 90, y = 260) => ({ echelle, rot, toPx: (p: { x: number; z: number }) => ({ x: x + (p.x * Math.cos(rot) - p.z * Math.sin(rot)) * echelle, y: y + (p.x * Math.sin(rot) + p.z * Math.cos(rot)) * echelle }) });
const aller = (rot = 0, echelle = 50) => {
  const c = cadreDe(LOGEMENTS.studio, { w: 393, h: 852 });
  const de = vueSurLePlan(PLAN(rot, echelle), c.cadre);
  const vers = vueDOuverture(de.theta, c.cadre, { haut: 117, utile: 545 });
  return { ...c, de, vers, chemin: { sens: 'monte' as const, de, vers, duree: PASSAGE.monte } };
};

describe('le passage reste d’un seul mouvement', () => {
  it.each([[0, 50], [0.4, 50], [-1.2, 70], [0, 180]])('il part au pixel du plan, arrive où l’écran se posera, et rien ne saute entre (rotation %p, échelle %p)', (rot, echelle) => {
    const { chemin, cadre, haut, de, vers, faces } = aller(rot, echelle);
    const poses = posesDuPassage(chemin, cadre, haut);
    const rangs = poses.length / TAILLE_DE_POSE;
    const pose = (i: number) => poses.slice(i * TAILLE_DE_POSE + 1, (i + 1) * TAILLE_DE_POSE);
    expect(pose(0)).toEqual(cameraOrbite(de, cadre.centre, cadre.rayon, cadre.layout, haut));
    expect(pose(rangs - 1)).toEqual(cameraOrbite(vers, cadre.centre, cadre.rayon, cadre.layout, haut));
    const coins = faces.flatMap((f) => f.pts).filter((_, i) => i % 7 === 0);
    const ou = (i: number) => coins.map((p) => projeterParLaCamera(pose(i), p, cadre.layout));
    const pas: number[] = [];
    for (let i = 1; i < rangs; i++) {
      const [a, b] = [ou(i - 1), ou(i)];
      pas.push(Math.max(...a.map((p, k) => Math.hypot(p.sx - b[k].sx, p.sy - b[k].sy))));
    }
    // Ni départ ni arrivée brusque : les premières et la dernière images ne bougent presque pas, aucune ne fait plus d'un huitième du chemin.
    const total = Math.max(...ou(0).map((p, k) => Math.hypot(p.sx - ou(rangs - 1)[k].sx, p.sy - ou(rangs - 1)[k].sy)));
    expect(pas[0]).toBeLessThan(total * 0.02);
    expect(pas[pas.length - 1]).toBeLessThan(total * 0.02);
    expect(Math.max(...pas)).toBeLessThan(total / 8);
  });

  it('pas une milliseconde de plus, à l’aller comme au retour', () => {
    const { de, vers } = aller();
    expect(PASSAGE.monte).toBeLessThanOrEqual(340);
    expect(dureeDuRetour(vers, de)).toBeLessThanOrEqual(280);
    for (const tilt of [0, 20, 50, 80]) expect(dureeDuRetour({ ...vers, tilt }, de)).toBeLessThanOrEqual(Math.min(440, 280 + tilt * 2));
  });

  it('tant que le plan se voit, la maison n’a presque pas bougé ; quand les noms paraissent, elle est presque arrivée', () => {
    expect(avanceDeLOeil(PASSAGE.fonduDuPlan / 2 / PASSAGE.monte, 'monte')).toBeLessThan(0.15);
    const noms = departDesNoms(PASSAGE.monte);
    expect(avanceDeLOeil((noms + PASSAGE.noms / 2) / PASSAGE.monte, 'monte')).toBeGreaterThan(0.9);
    expect(noms + PASSAGE.noms).toBeLessThanOrEqual(PASSAGE.monte);
    const { chemin } = aller();
    expect(vueEnRoute(chemin, 0)).toEqual(chemin.de);
    expect(vueEnRoute(chemin, 340)).toEqual(chemin.vers);
  });
});

describe('puis on tourne', () => {
  it('les coins restent à l’écran, quel que soit l’angle, et l’angle d’ouverture rend le cadrage d’ouverture', () => {
    for (const nom of Object.keys(LOGEMENTS)) {
      const { faces, haut, cadre } = cadreDe(LOGEMENTS[nom], { w: 393, h: 852 });
      const o = vueDOuverture(0, cadre, { haut: 117, utile: 545 });
      for (let d = 0; d <= 360; d += 15) for (const tilt of [0, 15, 30, 60, 80]) {
        const b = auxBords(faces, cadre, haut, enTournant(o, tilt, d));
        expect([nom, d, tilt, b.x0 >= 0, b.x1 <= 393, b.y0 >= 60, b.y1 <= 852 - 60]).toEqual([nom, d, tilt, true, true, true, true]);
      }
      expect(memeCadrage(enTournant(o, o.tilt, 360), o)).toBe(true);
    }
  });
  it('un autre étage ou une pièce seule se recadre comme à l’ouverture, sauf si l’on a choisi son cadrage', () => {
    const bande = { haut: 117, utile: 545 };
    const tout = cadreDe(LOGEMENTS.long, { w: 393, h: 852 }).cadre;
    const piece = cadreDe(LOGEMENTS.studio, { w: 393, h: 852 }).cadre;
    const [a, b] = [vueDOuverture(0, tout, bande), vueDOuverture(0, piece, bande)];
    expect(recadree(a, a, b)).toEqual(b);
    const tournee = enTournant(a, 40, 12);
    expect(recadree(tournee, a, b)).toEqual(enTournant(b, 40, 12));
    expect(recadree({ ...a, zoom: a.zoom * 2 }, a, b)).toBeNull();
    expect(recadree(a, null, b)).toBeNull();
  });
  it('les cotes allumées, elles tiennent aussi à l’écran', () => {
    const { faces, haut, cadre } = cadreDe(LOGEMENTS.large, { w: 393, h: 852 });
    const avec = { ...cadre, rayon: cadre.rayon + 0.9, coins: tourDuLogement(faces, 0.9) };
    const v = vueDOuverture(0, avec, { haut: 117, utile: 545 });
    const cam = cameraOrbite(v, avec.centre, avec.rayon, avec.layout, haut);
    for (const p of [{ x: -0.9, y: 0, z: 3 }, { x: 16.9, y: 0, z: 3 }, { x: 8, y: 0, z: 6.9 }]) {
      const q = projeterParLaCamera(cam, p, avec.layout);
      expect([q.sx > 8, q.sx < 385, q.sy < 662]).toEqual([true, true, true]);
    }
  });
  it('un geste en deux fois fait comme un seul ; un zoom voulu se garde', () => {
    const { vers } = aller();
    const un = enInclinant(vers, 40, vers.theta + 10, vers);
    const deux = enInclinant(un, 55, vers.theta + 40, vers);
    expect(deux).toEqual(enInclinant(vers, 55, vers.theta + 40, vers));
    const zoomee = { ...vers, zoom: vers.zoom * 1.8 };
    expect(enInclinant(zoomee, 50, 70, vers)).toEqual({ ...zoomee, tilt: 50, theta: 70 });
    // « Recentrer » la rend telle que la 3D s'ouvre, pas plus petite ni plus bas.
    expect(vueRecentree(zoomee, vers)).toEqual(vers);
    expect(vueRecentree({ ...zoomee, tilt: 50, theta: 70 }, vers)).toEqual(enInclinant(vers, 50, 70, vers));
  });
});
