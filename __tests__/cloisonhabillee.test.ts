/**
 * (Tout est filmé en simulation.)
 *
 * UNE CLOISON VOULUE BASSE RESTE BASSE, MÊME HABILLÉE ; UN VRAI MUR, LUI, MONTE TOUJOURS.
 *
 * Contre-expertise du 01/01/2027 : une armoire adossée, des plantes posées dessus, le
 * mur d'en face d'un passage étroit, et la cloison montait au plafond, 10 fois sur 12.
 * La première règle essayée la tenait basse, mais rendait le vide du patron au-dessus
 * des vrais murs. Les deux sens se jugent donc ensemble.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));

import type { HautDeMur, ScanResult, SurfaceData } from 'react-native-room-scan';
import { avecLesHautsDesMurs, deplierLeHaut, lireLeDessus } from '../src/geometry/hautDesMurs';
import { useScanStore } from '../src/store/scanStore';
import { CONDITIONS_MUR } from '../tools/epreuves/scenesDesMurs';
import { filmerHaut, tirerHaut, type SceneDeHaut } from '../tools/epreuves/scenesDesRetombees';
import { hasard } from '../tools/epreuves/scenesDuScan';

type Coin = [number, number];
const surface = (id: string, type: 'wall' | 'window' | 'door', a: Coin, b: Coin, bas: number, haut: number): SurfaceData => {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const L = Math.hypot(dx, dz);
  return { id, type, length: L, height: haut - bas, transform: [dx / L, 0, dz / L, 0, 0, 1, 0, 0, -dz / L, 0, dx / L, 0, (a[0] + b[0]) / 2, (haut + bas) / 2, (a[1] + b[1]) / 2, 1] };
};
/** Une pièce de `L` sur 4,80 m. `cloison` : au milieu, d'un angle à l'autre ou en épi. Sinon le mur lu est celui du nord. */
function piece(L: number, H: number, arret: number, cloison?: 'entiere' | 'epi', plus: SurfaceData[] = []): SurfaceData[] {
  return [
    surface('nord', 'wall', [0, 0], [L, 0], 0, cloison ? H : arret), surface('est', 'wall', [L, 0], [L, 4.8], 0, H),
    surface('sud', 'wall', [L, 4.8], [0, 4.8], 0, H), surface('ouest', 'wall', [0, 4.8], [0, 0], 0, H),
    ...(cloison ? [surface('cloison', 'wall', [0, 2.2], [cloison === 'entiere' ? L : L - 0.9, 2.2], 0, arret)] : []), ...plus,
  ];
}
const sommet = (r: ScanResult, id: string) => {
  useScanStore.getState().finalize(r);
  const w = useScanStore.getState().walls.find((x) => x.id === id)!;
  return w.yCenter + w.height / 2;
};
const filme = (famille: SceneDeHaut['famille'], graine: number, reglages = {}) => {
  const h = hasard(graine);
  const s = tirerHaut(famille, h);
  s.mur.cadre = { dw: 0, angle: 0, d0: 0, d1: 0 };
  const recul: [number, number] = famille === 'cloisonPassage' ? [0.45, 0.7] : [1.4, 2.4];
  return { s, d: filmerHaut(s, h, { ...CONDITIONS_MUR['vrai relevé'], images: 32, recul, ...reglages }) };
};

describe('la cloison basse reste basse', () => {
  it.each(['cloisonBasse', 'cloisonArmoire', 'cloisonPlantes', 'cloisonPassage'] as const)('%s, d’un angle à l’autre ou en épi', (famille) => {
    for (const graine of famille === 'cloisonArmoire' ? [11, 12] : [11]) {
      const { s, d } = filme(famille, graine);
      for (const forme of ['entiere', 'epi'] as const) {
      const [L, H] = [s.mur.L + (forme === 'epi' ? 0.9 : 0), s.mur.H];
      const r = avecLesHautsDesMurs({ modelPath: '', surfaces: piece(L, H, s.arret, forme), objects: [], dessusDesMurs: [{ ...d, id: 'cloison', place: [s.mur.L / 2, 2.2, 1, 0] }] } as unknown as ScanResult);
      expect([graine, forme, Math.abs(sommet(r, 'cloison') - s.arret) < 0.03]).toEqual([graine, forme, true]);
      }
    }
  });
});

it('dans un passage étroit, on n’a vu ni plafond ni rien au-dessus de la cloison : elle le dit', () => {
  const { d } = filme('cloisonPassage', 12);
  expect(lireLeDessus(deplierLeHaut(d.points), d.longueur, d.bave)).toMatchObject({ etat: 'pasVu', doute: true });
});

describe('le vrai mur monte', () => {
  it.each(['nu', 'murAMurRideaux', 'rideauAuPlafond', 'poutre', 'meubleHaut'] as const)('%s, même le haut à peine visé', (famille) => {
    for (const reglages of [{}, { viseHaut: 1.5 }]) {
      const { s, d } = filme(famille, 21, reglages);
      const r = avecLesHautsDesMurs({ modelPath: '', surfaces: piece(s.mur.L, s.mur.H, s.arret), objects: [], dessusDesMurs: [{ ...d, id: 'nord', place: [s.mur.L / 2, 0, 1, 0] }] } as unknown as ScanResult);
      // Le vide serait de 20 cm ou plus ; la cote, lue de loin, se discute à sept centimètres.
      expect(Math.abs(sommet(r, 'nord') - s.mur.H)).toBeLessThan(0.07);
    }
  });
});

describe('un vrai mur entre deux pièces', () => {
  it('suivi lui-même de la coupe au plafond, il monte, même au milieu', () => {
    const { s, d } = filme('nu', 21);
    const r = avecLesHautsDesMurs({ modelPath: '', surfaces: piece(s.mur.L, s.mur.H, s.arret, 'entiere'), objects: [], dessusDesMurs: [{ ...d, id: 'cloison', place: [s.mur.L / 2, 2.2, 1, 0] }] } as unknown as ScanResult);
    expect(Math.abs(sommet(r, 'cloison') - s.mur.H)).toBeLessThan(0.05);
  });
});

describe('la place du mur dans la pièce tranche', () => {
  const lu = (mur: string, z: number, plus: Partial<HautDeMur>): HautDeMur => ({ mur, longueur: 4, cote: 1, place: [2, z, 1, 0], etat: 'plafond', plafond: 0.4, ...plus });
  const avec = (surfaces: SurfaceData[], h: HautDeMur) => sommet({ modelPath: '', surfaces, objects: [], hautsDesMurs: [h] } as unknown as ScanResult, h.mur);
  const doute = { monte: 0.4, doute: true as const };

  it('ce qui le dépasse ne touche pas le plafond : au pourtour c’est un mur et son armoire, au milieu une cloison', () => {
    expect(avec(piece(4, 2.5, 2.1), lu('nord', 0, doute))).toBeCloseTo(2.5, 2);
    for (const forme of ['entiere', 'epi'] as const) expect(avec(piece(4, 2.5, 2.1, forme), lu('cloison', 2.2, doute))).toBeCloseTo(2.1, 2);
  });
  it('à peine regardé : les voisins montent le mur, pas la cloison dont on a vu le bord', () => {
    const peu = { etat: 'pasVu' as const, plafond: undefined };
    expect(avec(piece(4, 2.5, 2.1), lu('nord', 0, { ...peu, doute: true }))).toBeCloseTo(2.5, 2);
    expect(avec(piece(4, 2.5, 2.1, 'entiere'), lu('cloison', 2.2, { ...peu, doute: true }))).toBeCloseTo(2.1, 2);
    // Une hauteur lue sur trop peu ne passe pas devant les voisins.
    expect(avec(piece(4, 2.5, 2.1), lu('nord', 0, { ...peu, monte: 0.15 }))).toBeCloseTo(2.5, 2);
  });
  it('une vitre ne rend rien : sous une baie presque au plafond, l’ouvert ne se croit pas ; la nuit, elle se lit « porte »', () => {
    const ouvert = { monte: 0 };
    expect(avec(piece(4, 2.5, 2.1), lu('nord', 0, ouvert))).toBeCloseTo(2.1, 2);
    for (const type of ['window', 'door'] as const) expect(avec(piece(4, 2.5, 2.1, undefined, [surface('baie', type, [0.8, 0], [3, 0], 0.02, 2.08)]), lu('nord', 0, ouvert))).toBeCloseTo(2.5, 2);
  });
  it('un plafond lu plus bas que le mur est le dessous d’un coffre : les voisins répondent', () => {
    expect(avec(piece(4, 2.5, 2.25), lu('nord', 0, { monte: 0, plafond: -0.09 }))).toBeCloseTo(2.5, 2);
    expect(avec(piece(4, 2.5, 2.25), lu('nord', 0, { monte: 0, plafond: -0.01 }))).toBeCloseTo(2.25, 2);
  });
});
