/**
 * L'INTERRUPTEUR DU COFFRE (`COFFRES_LUS`). Livré allumé depuis le 02/01/2027 pour la
 * lecture du mur, et pour elle seule : la fenêtre et la carte du plafond ne posent rien.
 * Éteint, aucun chemin ne pose de boîte ; le mur, lui, monte ; et ce que le lecteur aurait
 * posé part avec le diagnostic, de quoi le rejouer ici.
 */
jest.mock('@react-native-async-storage/async-storage', () => {
  const mem = new Map<string, string>();
  return {
    getItem: jest.fn(async (k: string) => mem.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => { mem.set(k, v); }),
    removeItem: jest.fn(async (k: string) => { mem.delete(k); }),
  };
});

import type { ScanResult, SurfaceData, VolumeReleve } from 'react-native-room-scan';
import { estUnCaisson } from '../src/geometry/caisson';
import { COFFRES_LUS } from '../src/geometry/coffreLidar';
import { diagnostiquerPlan, dossierDuDiagnostic } from '../src/geometry/diagnosticPlan';
import { avecLesHautsDesMurs, hautsARejouer } from '../src/geometry/hautDesMurs';
import { SuiviDesCoffres } from '../src/geometry/hautEnDirect';
import { useScanStore } from '../src/store/scanStore';
import { garderLesHauts, hautsDuPlan } from '../src/ui/relevesBruts';
import { relire } from '../tools/epreuves/relire';
import { hasard } from '../tools/epreuves/scenesDuScan';
import { filmerHaut, tirerHaut } from '../tools/epreuves/scenesDesRetombees';

const mur = (id: string, a: [number, number], b: [number, number], haut: number): SurfaceData => {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const L = Math.hypot(dx, dz);
  return { id, type: 'wall', length: L, height: haut, transform: [dx / L, 0, dz / L, 0, 0, 1, 0, 0, -dz / L, 0, dx / L, 0, (a[0] + b[0]) / 2, haut / 2, (a[1] + b[1]) / 2, 1] };
};

/** Une pièce dont le mur nord porte un coffre, mesuré sans doute possible. */
function piece() {
  const h = hasard(1);
  const s = tirerHaut('murAMur', h);
  s.mur.cadre = { dw: 0, angle: 0, d0: 0, d1: 0 };
  const [L, H] = [s.mur.L, s.mur.H];
  const dessus = { ...filmerHaut(s, h, { flou: 1 }), id: 'nord', place: [L / 2, 0, 1, 0] };
  const surfaces = [mur('nord', [0, 0], [L, 0], s.arret), mur('est', [L, 0], [L, 3], H), mur('sud', [L, 3], [0, 3], H), mur('ouest', [0, 3], [0, 0], H)];
  return { s, dessus, releve: { modelPath: '', surfaces, objects: [], dessusDesMurs: [dessus] } as unknown as ScanResult };
}
const poser = (r: ScanResult) => {
  useScanStore.getState().finalize(r);
  const { walls, objects } = useScanStore.getState();
  return { boites: objects.filter(estUnCaisson).length, hauts: walls.map((w) => w.yCenter + w.height / 2) };
};
const livre = { ...COFFRES_LUS };
beforeEach(() => { COFFRES_LUS.poser = false; });
afterEach(() => { Object.assign(COFFRES_LUS, livre); });

it('livré allumé pour le mur, éteint pour la fenêtre et pour la carte', () => expect(livre).toEqual({ poser: true, parLaBaie: false, parLaCarte: false }));

it('le mur de la fenêtre monte au plafond, sans boîte ; allumé, la même lecture la pose', () => {
  const { s, releve } = piece();
  const eteint = poser(avecLesHautsDesMurs(releve));
  expect(eteint.boites).toBe(0);
  for (const h of eteint.hauts) expect(Math.abs(h - s.mur.H)).toBeLessThan(0.03);
  COFFRES_LUS.poser = true;
  expect(poser(avecLesHautsDesMurs(releve)).boites).toBe(1);
});

it('le maillage ne pose rien non plus : ni la fenêtre, ni le caisson de la carte du plafond', () => {
  const plafond = Array.from({ length: 12 * 16 }, (_, i) => (i < 32 ? 240 : 280));
  const volume: VolumeReleve = { sol: 0, pas: 0.25, minX: 0, minZ: 0, cols: 16, rows: 12, plafond };
  const surfaces = [mur('n', [0, 0], [4, 0], 2.4), mur('e', [4, 0], [4, 3], 2.4), mur('s', [4, 3], [0, 3], 2.4), mur('o', [0, 3], [0, 0], 2.4)];
  const r = { modelPath: '', surfaces, objects: [], maillage: { ancres: 1, faces: 1, sommets: 3, classe: true, volume } } as ScanResult;
  expect(poser(r).boites).toBe(0);
  COFFRES_LUS.poser = true;
  expect(poser(r).boites).toBe(0);
  COFFRES_LUS.parLaCarte = true;
  expect(poser(r).boites).toBeGreaterThan(0);
});

it('pendant le scan, aucun coffre ne s’annonce et aucun dessous ne se réclame', () => {
  const { s, dessus } = piece();
  const suivi = new SuiviDesCoffres();
  for (let k = 0; k < 3; k++) {
    const [l] = suivi.suivre([{ ...dessus, sommet: s.arret, regards: [20, 20, 20, 20, 20] } as never]);
    expect(l.etat).toBe('rien');
    expect(l.volume).toBeUndefined();
  }
});

it('le diagnostic suffit à rejouer : flou, avancée, hauteur, chaque arête, et le même verdict', async () => {
  const { s, releve } = piece();
  const aretes = [[1, 120, 110, -35, 42, 8, 10, 14], [0, 60, 85, 120, 17, 19, 22, 30]];
  await garderLesHauts(hautsARejouer(releve), 1000, aretes);
  const plan = { walls: [], openings: [], objects: [], electrical: [], rooms: [] };
  const fichier = dossierDuDiagnostic({
    plan, diag: diagnostiquerPlan(plan as never), remarques: [], commentaire: '', contexte: { version: '1', appareil: 'x', systeme: 'y' },
    hautsDesMurs: await hautsDuPlan({ cle: 'p', createdAt: 2000, cleDuReleve: 'r' }),
  });
  const [l, a, b] = relire(fichier);
  const v = s.vrai!;
  const lire = (re: RegExp) => parseFloat(l.match(re)![1].replace(',', '.'));
  expect(l).toContain('comme sur l’iPhone');
  expect(l).toContain('· coffre ·');
  expect(Math.abs(lire(/avance ([\d,]+) cm/) - v.avance * 100)).toBeLessThan(3);
  expect(Math.abs(lire(/haut ([\d,]+) cm/) - (s.mur.H - v.bas) * 100)).toBeLessThan(3);
  expect(Math.abs(lire(/flou ([\d,]+) px/) - 1)).toBeLessThan(0.3);
  expect(a).toContain('arête debout en 1.20 ; 1.10 ; -0.35 · vue 42 fois · large de 0,8 / 1,0 / 1,4 px');
  expect(b).toContain('arête couchée');
  // Un autre verdict que celui de l'iPhone se voit.
  const change = JSON.parse(fichier);
  change.hautsDesMurs.hauts[0].lu.etat = 'plafond';
  expect(relire(JSON.stringify(change))[0]).toContain('l’iPhone avait dit');
  // Sur un relevé qui n'a pas mesuré son flou, comme celui du patron, le coffre se lit pareil.
  delete change.hautsDesMurs.hauts[0].bave;
  expect(relire(JSON.stringify(change))[0]).toContain('flou pas mesuré · coffre ·');
});
