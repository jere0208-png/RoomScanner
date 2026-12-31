/**
 * COULISSANT, VOILAGE, OU MUR ? Relevé du patron : « j'ai un grand dressing avec
 * une double porte glissante ». Des panneaux sur deux rails ne sont pas une
 * gaine, un voilage n'est pas un doublage ; le doute ne dessine rien.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import type { RetourDuMur, SurfaceData } from 'react-native-room-scan';
import { bilanDesRetours, phrasesDesMesures } from '../src/geometry/reliefs';
import { lireLeMur } from '../src/geometry/retours';
import { marquerLesCoulissants, RETOURS_LUS } from '../src/geometry/retoursPoses';
import type { WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { filmerLeMur, tirerMur, type Piege, type Retour } from '../tools/epreuves/scenesDesMurs';
import { hasard } from '../tools/epreuves/scenesDuScan';

const lire = (quoi: Piege | Retour, graine: number, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const h = hasard(graine + i);
    const s = tirerMur(quoi, h);
    return { s, lu: lireLeMur(filmerLeMur(s, h), s.L + s.cadre.d1 - s.cadre.d0, s.H) };
  });

describe('dans la profondeur', () => {
  it('une façade coulissante se reconnaît, et n’est jamais un relief', () => {
    const murs = lire('facade', 7100, 4);
    expect(murs.flatMap((m) => m.lu.retours)).toEqual([]);
    const lues = murs.filter((m) => m.lu.facades.length === 1);
    expect(lues.length).toBeGreaterThanOrEqual(2);
    for (const { s, lu } of lues) {
      const [f] = lu.facades;
      const panneaux = s.boites.filter((b) => b.u[1] - b.u[0] < 1.4 && b.v[1] > 1.5);
      expect(f.panneaux).toBeLessThanOrEqual(Math.max(2, panneaux.length));
      expect(f.decalage).toBeGreaterThan(0.024);
      expect(f.decalage).toBeLessThan(0.068);
    }
  });

  it('un panneau seul, un voilage tendu : rien ; un doublage reste un doublage', () => {
    expect(lire('coulissant', 7200, 2).flatMap((m) => m.lu.retours)).toEqual([]);
    expect(lire('voilage', 7300, 2).flatMap((m) => m.lu.retours)).toEqual([]);
    const doublages = lire('doublage', 7400, 2);
    expect(doublages.filter((m) => m.lu.retours.length === 1).length).toBe(2);
    expect(doublages.flatMap((m) => m.lu.facades)).toEqual([]);
  });
});

describe('au plan, l’interrupteur allumé', () => {
  const surf = (id: string, type: string, [ax, az, bx, bz]: number[], h: number): SurfaceData => {
    const L = Math.hypot(bx - ax, bz - az);
    const [ux, uz] = [(bx - ax) / L, (bz - az) / L];
    return {
      id, type, length: L, height: h, confidence: 'high', category: type === 'door' ? 'door(isOpen: false)' : type,
      transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, h / 2 - 1.3, (az + bz) / 2, 1],
    } as unknown as SurfaceData;
  };
  /** Le mur du nord (z = 4), lu de droite à gauche ; la façade lue au milieu, sur `large`. */
  const nord = (large: number, panneaux = 2): RetourDuMur => ({
    mur: 'n', etat: 'rien', vu: 1, longueur: 5, cote: 1, place: [2.5, 4, -1, 0], retours: [], doutes: [],
    facades: [{ de: 2.5 - large / 2, a: 2.5 + large / 2, avance: 0.06, decalage: 0.04, panneaux }],
  });
  /** Une chambre de 5 × 4, une porte de `l` au nord ; derrière, rien ou un dressing. */
  const porte = (l: number, dressing: boolean, retours: RetourDuMur[]) => {
    useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
    useScanStore.getState().finalize({
      modelPath: '', objects: [], trajet: [], retours,
      surfaces: [
        surf('s', 'wall', [0, 0, 5, 0], 2.7), surf('e', 'wall', [5, 0, 5, 4], 2.7), surf('n', 'wall', [5, 4, 0, 4], 2.7), surf('o', 'wall', [0, 4, 0, 0], 2.7),
        surf('f', 'window', [1.5, 0, 2.8, 0], 1.35), surf('p', 'door', [2.5 + l / 2, 4, 2.5 - l / 2, 4], 2.04),
        ...(dressing ? [surf('e2', 'wall', [5, 4, 5, 5.8], 2.7), surf('n2', 'wall', [5, 5.8, 0, 5.8], 2.7), surf('o2', 'wall', [0, 5.8, 0, 4], 2.7)] : []),
      ],
    } as never);
    const { openings, walls } = useScanStore.getState();
    return { o: openings.find((x) => x.id === 'p')!, murs: walls.length };
  };
  afterEach(() => { RETOURS_LUS.coulissants = false; });

  it('la porte que le LiDAR a vue coulisser devient un placard, à ses panneaux', () => {
    RETOURS_LUS.coulissants = true;
    const { o, murs } = porte(1.7, false, [nord(1.7)]);
    expect(o).toMatchObject({ placard: true, panneaux: 2 });
    expect(o.vantaux).toBeUndefined();
    expect(murs).toBe(4);
    expect(porte(2.6, false, [nord(2.6, 3)]).o).toMatchObject({ placard: true, panneaux: 3 });
  });

  it('devant une pièce relevée, une double porte coulissante : on y passe', () => {
    RETOURS_LUS.coulissants = true;
    const { o } = porte(1.7, true, [nord(1.7)]);
    expect(o).toMatchObject({ modele: 'coulissante', vantaux: 2 });
    expect(o.placard).toBeFalsy();
  });

  it('éteint, ou lue ailleurs que sur la porte : rien ne change', () => {
    const sans = porte(1.7, false, []).o;
    const eteint = porte(1.7, false, [nord(1.7)]).o;
    expect(eteint.glisse).toBeUndefined();
    expect(RETOURS_LUS).toEqual({ tracer: false, coulissants: false, dressing: false });
    // Sans lui, rien derrière et 1,70 m de large : le plan en fait une baie vitrée.
    expect([sans.type, eteint.type, eteint.placard]).toEqual(['window', 'window', undefined]);
    const d = { id: 'p', type: 'door', a: { x: 3, z: 4 }, b: { x: 2, z: 4 }, height: 2, yCenter: 1 } as WallSeg;
    // Plus large que la porte de RoomPlan, ou sur un autre mur : le doute ne dessine rien.
    expect(marquerLesCoulissants([d], [nord(2)])[0]).toBe(d);
    expect(marquerLesCoulissants([d], [{ ...nord(1), place: [2.5, 0, 1, 0] }])[0]).toBe(d);
    expect(marquerLesCoulissants([d], [nord(1)])[0].glisse).toBe(2);
    for (const garde of [{ choisie: true }, { garage: true }] as const) expect(marquerLesCoulissants([{ ...d, ...garde }], [nord(1)])[0].glisse).toBeUndefined();
  });

  it('elle se compte au diagnostic, sans place', () => {
    const b = bilanDesRetours([nord(1.8)]);
    expect(b.facades).toEqual([{ largeur: 1800, panneaux: 2, decalage: 40 }]);
    expect(phrasesDesMesures(undefined, { baies: 0, coffres: 0, ecartes: {}, retours: b }, undefined).join(' ')).toContain('1 placard à portes coulissantes');
  });
});
