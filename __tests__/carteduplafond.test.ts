/**
 * LA CARTE DU PLAFOND, TIRÉE DE LA PROFONDEUR — sans le maillage d'ARKit,
 * qu'aucun relevé reçu ne portait. Pièces entières, filmées (`inventaire.ts`),
 * puis le vrai chemin de l'app. Le Swift a ses essais dans `tools/essais-swift`.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
}));
import type { ScanResult } from 'react-native-room-scan';
import { avecLesHautsLus } from '../src/geometry/hautDeBaie';
import { avecLesHautsDesMurs } from '../src/geometry/hautDesMurs';
import { useScanStore } from '../src/store/scanStore';
import { carteDuPlafondVu, type EmpriseAuSol } from '../tools/epreuves/carteDuPlafond';
import type { V3 } from '../tools/epreuves/camera';
import { SCENES_DU_LOGEMENT, relever, type Piece } from '../tools/epreuves/inventaire';
import { hasard } from '../tools/epreuves/scenesDuScan';

const st = () => useScanStore.getState();
function finir(brut: ScanResult) {
  st().reset();
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  st().finalize(avecLesHautsDesMurs(avecLesHautsLus(brut)));
  return { coffres: st().objects.filter((o) => o.category === 'caisson'), plafond: st().rooms[0]?.releve?.plafond };
}

/** Un plafond, et ce qu'on veut dessous : un point tous les deux centimètres, `y` au-dessus du sol. */
function semer(L: number, P: number, haut: (x: number, z: number) => number | null, plus: V3[] = []) {
  const vus = plus.map((p) => ({ p, n: [0, -1, 0] as V3 }));
  for (let x = 0.01; x < L; x += 0.02) for (let z = 0.01; z < P; z += 0.02) {
    const y = haut(x, z);
    if (y !== null) vus.push({ p: [x, y, z], n: [0, -1, 0] });
  }
  return vus;
}
const mur = (c: [number, number], u: [number, number], large: number): EmpriseAuSol => ({ c, u, large, profond: 0, bas: 0, haut: 2.5 });
const quatre = [mur([2, 0], [1, 0], 4), mur([4, 1.5], [0, 1], 3), mur([2, 3], [1, 0], 4), mur([0, 1.5], [0, 1], 3)];
const lire = (v: ReturnType<typeof carteDuPlafondVu>, x: number, z: number) => v!.plafond[Math.floor((z - v!.minZ) / v!.pas) * v!.cols + Math.floor((x - v!.minX) / v!.pas)];

describe('un carreau dit la hauteur du plafond, pas celle de ce qui pend dessous', () => {
  it('le dessous d’une table ne cache pas le plafond au-dessus d’elle', () => {
    const table: V3[] = [];
    for (let x = 1; x < 2; x += 0.02) for (let z = 1; z < 2; z += 0.02) table.push([x, 0.75, z]);
    expect(lire(carteDuPlafondVu(semer(4, 3, () => 2.5, table), quatre, []), 1.6, 1.6)).toBe(250);
  });

  it('un meuble haut non déclaré : rien dessous, et son bord ne fait pas une fausse hauteur', () => {
    const v = carteDuPlafondVu(semer(4, 3, (_, z) => (z < 0.35 ? 1.6 : 2.5)), quatre, []);
    expect(lire(v, 2.1, 0.1)).toBe(0);
    expect([0, 250]).toContain(lire(v, 2.1, 0.3));
    expect(lire(v, 2.1, 1.1)).toBe(250);
  });

  it('un rampant se descend de proche en proche, jusqu’à sa jambette', () => {
    const v = carteDuPlafondVu(semer(4, 3, (_, z) => Math.min(2.5, 1 + z)), quatre, []);
    expect(lire(v, 2.1, 0.1)).toBeGreaterThan(105);
    expect(lire(v, 2.1, 0.1)).toBeLessThan(120);
  });

  it('un dessous de coffre reste, sauf si un meuble y est déclaré', () => {
    const vus = semer(4, 3, (_, z) => (z < 0.5 ? 2.2 : 2.5));
    expect(lire(carteDuPlafondVu(vus, quatre, []), 2.1, 0.1)).toBe(220);
    expect(lire(carteDuPlafondVu(vus, quatre, [{ c: [2, 0.25], u: [1, 0], large: 4, profond: 0.5, bas: 0, haut: 2.3 }]), 2.1, 0.1)).toBe(0);
  });

  it('sans mur, ou sans rien de vu : aucune carte', () => {
    expect(carteDuPlafondVu(semer(4, 3, () => 2.5), [], [])).toBeUndefined();
    expect(carteDuPlafondVu([], quatre, [])).toBeUndefined();
  });
});

describe('ce que le plan en fait, sans maillage', () => {
  it('un rampant donne sa hauteur la plus basse et la surface où l’on tient', () => {
    const h = hasard(5000);
    const s = SCENES_DU_LOGEMENT.rampant(h, 0);
    const r = relever(s, h, 'survol');
    const { plafond, coffres } = finir(r.brut);
    expect(coffres).toEqual([]);
    expect(plafond?.rampant).toBe(true);
    expect(Math.abs(plafond!.hMin - s.piece.rampant!.y0)).toBeLessThan(0.1);
    expect(finir({ ...r.brut, volume: undefined }).plafond).toBeFalsy();
  });

  it('un plafond à deux hauteurs n’est pas un rampant', () => {
    const h = hasard(5004);
    const s = SCENES_DU_LOGEMENT.fauxPlafond(h, 0);
    const b = s.piece.pleins[0];
    b.y[0] = s.piece.H - 0.35;
    const { plafond } = finir(relever(s, h, 'survol').brut);
    expect(plafond?.rampant).toBe(false);
    expect(Math.abs(plafond!.hMin - b.y[0])).toBeLessThan(0.05);
    expect(Math.abs(plafond!.hMax - s.piece.H)).toBeLessThan(0.05);
  });

  const pieges: Record<string, (p: Piece) => void> = {
    'une cantonnière rigide': (p) => { const [a, b] = p.creux[0].u; p.pleins.push({ x: [a - 0.25, b + 0.25], y: [p.H - 0.24, p.H - 0.02], z: [0.13, 0.15] }); },
    'des meubles hauts de cuisine jusqu’au plafond': (p) => { p.pleins.push({ x: [0, p.L], y: [1.6, p.H - 0.02], z: [p.P - 0.35, p.P] }, { x: [0, p.L], y: [0, 0.9], z: [p.P - 0.6, p.P] }); },
    'une suspension': (p) => { p.pleins.push({ x: [p.L / 2 - 0.3, p.L / 2 + 0.3], y: [p.H - 0.7, p.H - 0.45], z: [p.P / 2 - 0.3, p.P / 2 + 0.3] }); },
  };
  for (const [nom, poser] of Object.entries(pieges)) it(`${nom} : pas de coffre, et le plafond reste plat`, () => {
    const h = hasard(8000);
    const s = SCENES_DU_LOGEMENT.radiateur(h, 0);
    s.piece.pleins = [];
    poser(s.piece);
    const { coffres, plafond } = finir(relever(s, h, 'survol').brut);
    expect(coffres).toEqual([]);
    expect(plafond?.rampant).toBeFalsy();
    expect(Math.abs(plafond!.hMin - s.piece.H)).toBeLessThan(0.08);
  });
});
