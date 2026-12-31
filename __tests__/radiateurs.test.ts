/**
 * LES RADIATEURS LUS DANS LA PROFONDEUR (`src/geometry/radiateurs`), jusqu'au plan
 * fini. Banc : `tools/epreuves/radiateurs`. Le tableau se demande, une part par machine :
 * `RADIATEURS=/chemin/tableau.txt N=10 GRAINE=100 PART=0/48 npx jest --runTestsByPath __tests__/radiateurs.test.ts`.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
}));
import { appendFileSync } from 'fs';
import type { ScanResult } from 'react-native-room-scan';
import { roomParts, segLength, toFootprint } from '../src/geometry/floorplan';
import { avecLesHautsLus } from '../src/geometry/hautDeBaie';
import { avecLesRadiateursLus } from '../src/geometry/radiateurs';
import { buildScene } from '../src/geometry/scene3d';
import { useScanStore } from '../src/store/scanStore';
import { MAQUETTE } from '../src/ui/maquette';
import { planRendu, relever } from '../tools/epreuves/inventaire';
import { BRUITS, PIEGES, VRAIS, comparer, sceneDeRadiateur } from '../tools/epreuves/radiateurs';
import { hasard } from '../tools/epreuves/scenesDuScan';

const st = () => useScanStore.getState();
const vider = () => {
  st().reset();
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
};
const lire = (brut: ScanResult) => avecLesRadiateursLus(avecLesHautsLus(brut));
const radiateurs = () => st().objects.filter((o) => o.category === 'radiateur');
const scene3d = () => buildScene(st().walls, st().openings, st().objects, { palette: MAQUETTE, showSurfaces: true, rooms: st().rooms });

function juger(nom: string, bruit: string, graine: number, i: number) {
  const h = hasard(graine + 101 * i);
  const s = sceneDeRadiateur(nom, h, i);
  const r = relever(s, h, bruit);
  vider();
  const lu = lire(r.brut);
  st().finalize(lu);
  const plan = planRendu(st() as never, roomParts(st().walls, st().rooms as never) as never, scene3d(), r.cap);
  return { ...comparer(plan, s.lui), raisons: (lu.radiateurs ?? []).map((x) => x.raison ?? 'posé') };
}

if (process.env.RADIATEURS) {
  it('tableau', () => {
    const [part, parts] = (process.env.PART ?? '0/1').split('/').map(Number);
    const n = Number(process.env.N ?? 10);
    [...Object.keys(VRAIS), ...Object.keys(PIEGES)].flatMap((nom) => BRUITS.map((b) => [nom, b])).forEach(([nom, b], k) => {
      if (k % parts !== part) return;
      const t = { vrais: 0, faux: 0, raisons: {} as Record<string, number>, ecarts: [] as number[][] };
      for (let i = 0; i < n; i++) {
        const j = juger(nom, b, Number(process.env.GRAINE ?? 100), i);
        t.vrais += j.vrais;
        t.faux += j.faux;
        for (const x of j.raisons) t.raisons[x] = (t.raisons[x] ?? 0) + 1;
        if (j.ecarts) t.ecarts.push(j.ecarts.map((x) => Math.round(x * 1000) / 10));
      }
      appendFileSync(process.env.RADIATEURS!, `${JSON.stringify({ nom, b, n, vrai: nom in VRAIS, ...t })}\n`);
    });
  }, 3_600_000);
}

describe('le lecteur', () => {
  it.each(['panneau sous la fenêtre', 'panneau ailleurs', 'convecteur électrique'])('%s : posé, à sa place, à sa taille', (nom) => {
    expect(juger(nom, BRUITS[0], 100, 1)).toMatchObject({ vrais: 1, faux: 0 });
  }, 60_000);
  /* Ce qui s'en rapproche le plus ; les autres pièges et les autres bruits passent au tableau. */
  it.each([
    ['tissu sous la fenêtre', 2], // il a été posé, avant qu'on regarde s'il ondule
    ['sous un bureau', 8], // à moitié caché, il a été posé 22 cm trop court
    ['allège épaisse', 1], ['meuble à chaussures sur pieds', 1], ['casier à chaussures accroché', 1],
    ['coffrage bas', 1], ['porte-serviettes', 1], ['écran ou miroir bas', 1],
  ] as const)('%s : aucun faux', (nom, i) => {
    expect(juger(nom, BRUITS[0], 100, i).faux).toBe(0);
  }, 60_000);
});

describe('au plan', () => {
  const h = hasard(100);
  const s = sceneDeRadiateur('panneau sous la fenêtre', h, 0);
  const { brut } = relever(s, h, BRUITS[0]);
  const lu = lire(brut);
  beforeEach(() => {
    vider();
    st().finalize(lu);
  });
  /** Son dos contre un mur, à cinq centimètres près. */
  const auMur = () => radiateurs().every((o) => {
    const p = toFootprint(o);
    return st().walls.some((w) => {
      const L = segLength(w);
      const [ux, uz] = [(w.b.x - w.a.x) / L, (w.b.z - w.a.z) / L];
      return Math.abs(Math.abs((p.cz - w.a.z) * ux - (p.cx - w.a.x) * uz) - p.depth / 2) < 0.08;
    });
  });

  it('un meuble du relevé, dans sa pièce, dos au mur', () => {
    expect(radiateurs()).toHaveLength(1);
    expect(radiateurs()[0]).toMatchObject({ modele: 'radiateur', roomId: st().rooms[0].id });
    expect(auMur()).toBe(true);
  });
  it('en 3D, le vrai modèle, accroché', () => {
    const pose = scene3d().meubles!.find((m) => m.modele === 'radiateur')!;
    expect(pose.yb).toBeGreaterThan(0.05);
    expect(pose.height).toBeCloseTo(s.lui!.y[1] - s.lui!.y[0], 1);
  });
  it('retiré, il ne revient pas au passage suivant', () => {
    st().removeObject(radiateurs()[0].id);
    st().finalizeMerge({ ...lu, passages: 2 });
    expect(radiateurs()).toHaveLength(0);
  });
  it('gardé, il n’est pas doublé au passage suivant', () => {
    st().finalizeMerge({ ...lu, passages: 2 });
    expect(radiateurs()).toHaveLength(1);
    expect(auMur()).toBe(true);
  });
  it('à l’étage aussi', () => {
    st().finalizeEtage(lu, 1);
    expect(radiateurs()).toHaveLength(2);
    expect(auMur()).toBe(true);
    expect(st().rooms.filter((r) => r.niveau === 1)).toHaveLength(1);
  });
  it('sans profondeur, rien', () => {
    expect(avecLesRadiateursLus({ ...brut, devants: undefined }).objects).toEqual(brut.objects);
  });
});
