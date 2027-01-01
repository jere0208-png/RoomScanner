/**
 * L'INVENTAIRE D'UN LOGEMENT, CONTRE LE PLAN — voir `tools/epreuves/inventaire`
 * et `docs/qualite/inventaire.md`.
 *
 * Dix choses que le plan ne porte pas aujourd'hui : chaque épreuve CONSTATE le
 * manque. Elle devient rouge le jour où un lecteur rend la chose ; on la
 * passe alors dans `ACQUIS`, et elle garde ce qui est gagné. Le juge s'éprouve à part,
 * sur un plan corrigé à la main. Le tableau par condition se demande :
 * `INVENTAIRE=/chemin/tableau.txt N=12 CHOSE=poutre npx jest --runTestsByPath __tests__/inventaire.test.ts`.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
}));
import { readFileSync, writeFileSync } from 'fs';
import type { ScanResult } from 'react-native-room-scan';
import { useScanStore } from '../src/store/scanStore';
import { roomParts } from '../src/geometry/floorplan';
import { avecLesHautsLus } from '../src/geometry/hautDeBaie';
import { avecLesHautsDesMurs } from '../src/geometry/hautDesMurs';
import { avecLesRetoursLus } from '../src/geometry/retours';
import { RETOURS_LUS } from '../src/geometry/retoursPoses';
import { buildScene } from '../src/geometry/scene3d';
import { MAQUETTE } from '../src/ui/maquette';
import { hasard } from '../tools/epreuves/scenesDuScan';
import { CONDITIONS_DU_LOGEMENT, FAMILLES, SCENES_DU_LOGEMENT, matiere, mursLeLong, planRendu, relever, type FamilleDuLogement } from '../tools/epreuves/inventaire';

const st = () => useScanStore.getState();

/** Le vrai chemin, de l'arrivée du relevé au plan fini. */
function planDe(brut: ScanResult, cap: number) {
  st().reset();
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  st().finalize(avecLesRetoursLus(avecLesHautsDesMurs(avecLesHautsLus(brut))));
  const { walls, openings, objects, rooms } = st();
  const scene = buildScene(walls, openings, objects, { palette: MAQUETTE, showSurfaces: true, rooms });
  return planRendu(st() as never, roomParts(walls, rooms as never) as never, scene, cap);
}

function mesurer(famille: FamilleDuLogement, condition: string, n: number, graine: number, maillage = false) {
  const t = { tenus: 0, natif: [] as number[], passe: [] as number[] };
  for (let i = 0; i < n; i++) {
    const h = hasard(graine + 101 * i);
    const s = SCENES_DU_LOGEMENT[famille](h, i);
    const r = relever(s, h, condition, maillage);
    const m = matiere(s, r);
    t.natif.push(m.natif);
    t.passe.push(m.passe);
    if (s.juge(planDe(r.brut, r.cap))) t.tenus++;
  }
  const milieu = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  return { tenus: t.tenus, natif: milieu(t.natif), passe: milieu(t.passe) };
}

if (process.env.INVENTAIRE) {
  it('tableau : dix choses, six conditions', () => {
    const n = Number(process.env.N ?? 12);
    const graine = Number(process.env.GRAINE ?? 7000);
    const lignes = [`chose | condition | au plan /${n} | points vus (natif) | dont passés au JavaScript`];
    const lisent = (f: FamilleDuLogement) => (f === 'marche' || f === 'arrondi' ? ['bon scan'] : Object.keys(CONDITIONS_DU_LOGEMENT));
    for (const f of FAMILLES.filter((x) => !process.env.CHOSE || x === process.env.CHOSE)) {
      for (const c of lisent(f)) {
        const t = mesurer(f, c, n, graine);
        lignes.push([f, c, t.tenus, t.natif, t.passe].join(' | '));
      }
      lignes.push([f, 'avec un maillage parfait', mesurer(f, 'bon scan', n, graine, true).tenus, '', ''].join(' | '));
      if (f !== 'gaine') continue;
      RETOURS_LUS.tracer = true;
      for (const c of lisent(f)) lignes.push([f, `${c}, interrupteur allumé`, mesurer(f, c, n, graine).tenus, '', ''].join(' | '));
      RETOURS_LUS.tracer = false;
    }
    writeFileSync(process.env.INVENTAIRE!, lignes.join('\n') + '\n');
  }, 3_600_000);
}

/** Ce qu'un lecteur rend désormais : la carte du plafond. La retombée attend un flou connu, et cette pièce-ci est vide, portes fermées (`coffredumur.test.ts` la lit). */
const ACQUIS: FamilleDuLogement[] = ['rampant'];
describe('ce qu’un logement contient, au plan', () => {
  for (const f of FAMILLES) it(`${f} : ${ACQUIS.includes(f) ? 'rendu' : 'manqué'}`, () => {
    expect(mesurer(f, 'survol', 1, 5000).tenus).toBe(ACQUIS.includes(f) ? 1 : 0);
  });
});

it('le juge sait dire oui : sur un plan corrigé à la main, chaque chose est rendue', () => {
  const oui = FAMILLES.filter((f) => [0, 1, 2].every((i) => {
    const h = hasard(5200 + i);
    const s = SCENES_DU_LOGEMENT[f](h, i);
    // Le vrai contour, à la place de celui que RoomPlan a lissé.
    if (s.contour) s.apple = [...mursLeLong(s.contour, s.piece.H), ...s.apple.filter((x) => x.type !== 'wall')];
    const r = relever({ ...s, famille: 'marche' }, h, 'survol', f === 'rampant');
    const p = planDe(r.brut, r.cap);
    for (const b of s.choses ?? []) p.objets.push({
      category: f, c: [(b.x[0] + b.x[1]) / 2, (b.y[0] + b.y[1]) / 2, (b.z[0] + b.z[1]) / 2],
      large: b.x[1] - b.x[0], haut: b.y[1] - b.y[0], profond: b.z[1] - b.z[0], cap: 0,
    });
    if (f === 'embrasure') for (const m of p.murs) m.epaisseur = s.piece.creux[0].fond + 0.05;
    if (f === 'marche') p.sol = (x) => (x > s.piece.L ? s.sols![1].y : 0);
    return s.juge(p);
  }));
  expect(oui).toEqual([...FAMILLES]);
});

it('la pièce sans rien de spécial est juste : ce n’est pas le banc qui casse', () => {
  const h = hasard(5100);
  const s = SCENES_DU_LOGEMENT.radiateur(h, 0);
  s.piece.pleins = [];
  const r = relever(s, h);
  const p = planDe(r.brut, r.cap);
  expect(p.pieces).toHaveLength(1);
  expect(Math.abs(p.pieces[0].aire - s.piece.L * s.piece.P)).toBeLessThan(0.15);
  expect(Math.abs(p.hauteur(s.piece.L / 2, s.piece.P / 2) - s.piece.H)).toBeLessThan(0.03);
  expect(p.baies.map((b) => b.type).sort()).toEqual(['door', 'window']);
});

it('le natif ne passe toujours ni le contour d’un mur ni sa courbe : `traduire` dit vrai', () => {
  const swift = readFileSync('modules/react-native-room-scan/ios/RoomScanManager.swift', 'utf8');
  const encode = swift.slice(swift.indexOf('static func surfacesJSON'), swift.indexOf('static func objectsJSON'));
  expect(encode.length).toBeGreaterThan(500);
  expect(encode).not.toMatch(/polygonCorners|\.curve/);
});
