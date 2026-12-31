/** LA GAINE D'ANGLE DANS UN LOGEMENT DE PLUSIEURS PIÈCES — voir `tools/epreuves/gainesDAngle`. */
import { detectRooms, souderLesMurs, type WallSeg } from '../src/geometry/floorplan';
import { releveSoude } from '../src/geometry/logique';
import { poserLesRetours, RETOURS_LUS } from '../src/geometry/retoursPoses';
import { gaineDAngle } from '../tools/epreuves/gainesDAngle';
import type { PLAGES } from '../tools/epreuves/logements';
import { hasard } from '../tools/epreuves/scenesDuScan';

const surfaces = (murs: WallSeg[]) => detectRooms(souderLesMurs(murs)).map((p) => p.area);
const bilan = (plages: Partial<typeof PLAGES>, deux: boolean, n = 10) => {
  const r = { gaines: 0, posees: 0, deuxFois: 0, piecePerdue: 0, voisinePrise: 0 };
  for (let g = 0; g < n; g++) for (let k = 0; k < 5; k++) {
    const x = gaineDAngle(hasard(900 + g * 5 + k), k, plages);
    if (!x) continue;
    r.gaines++;
    const p = poserLesRetours(x.segments, deux ? x.lus : x.lus.slice(0, 1), surfaces);
    if (p.poses > 0) r.posees++;
    if (p.poses > 1) r.deuxFois++;
    const plan = (s: WallSeg[]) => {
      const fini = releveSoude(s.filter((w) => w.type === 'wall'), s.filter((w) => w.type !== 'wall'));
      return detectRooms(fini.walls, undefined, fini.openings).map((q) => q.area);
    };
    const [avant, apres] = [plan(x.segments), plan(p.murs)];
    if (apres.length < 5) r.piecePerdue++;
    if (p.poses > 0 && avant.reduce((t, q) => t + q, 0) - apres.reduce((t, q) => t + q, 0) < 0.3 * x.prise) r.voisinePrise++;
  }
  return r;
};
it.each([
  ['cloison à deux faces, 7 à 10 cm', { cloison: [0.07, 0.1] }],
  ['15 à 20 cm', { cloison: [0.15, 0.2] }],
  ['cloison d’un seul trait', { unTrait: true }],
  ['dérive de 2 cm entre les pièces', { derive: 0.02 }],
] as [string, Partial<typeof PLAGES>][])('%s : la gaine se pose, une fois, sans rien prendre ni ouvrir chez la voisine', (_nom, plages) => {
  for (const deux of [false, true]) {
    const r = bilan(plages, deux);
    expect(r.gaines).toBeGreaterThan(35);
    expect(r).toEqual({ gaines: r.gaines, posees: r.gaines, deuxFois: 0, piecePerdue: 0, voisinePrise: 0 });
  }
});
it('rien de tout cela ne se trace : on compte seulement', () => {
  expect(RETOURS_LUS.tracer).toBe(false);
});
