/**
 * LE DRESSING FERMÉ DU PATRON : une grande double porte coulissante, jamais
 * ouverte, rien de relevé derrière. Le plan en faisait une baie vitrée. Le laser
 * dit si elle est pleine ; la pièce dit si elle est sur une cloison ; un doute
 * ne change rien.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import type { ScanResult, SurfaceData } from 'react-native-room-scan';
import { bilanDesReliefs, phrasesDesMesures } from '../src/geometry/reliefs';
import type { WallSeg } from '../src/geometry/floorplan';
import { coulissantesDoubles } from '../src/geometry/grandesPortes';
import { avecLesGrandesBaies } from '../src/geometry/retours';
import { RETOURS_LUS } from '../src/geometry/retoursPoses';
import { useScanStore } from '../src/store/scanStore';
import { filmerLaBaie, PLEINES, tirerLaBaie, VITREES, type BaieFermee, type SceneDeBaie } from '../tools/epreuves/baiesFermees';
import { plier } from '../tools/epreuves/scenesDesMurs';
import { hasard } from '../tools/epreuves/scenesDuScan';

const surf = (id: string, type: string, [ax, az, bx, bz]: number[], h: number): SurfaceData => {
  const L = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / L, (bz - az) / L];
  return {
    id, type, length: L, height: h, confidence: 'high', category: type === 'door' ? 'door(isOpen: false)' : type,
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, h / 2 - 1.3, (az + bz) / 2, 1],
  } as unknown as SurfaceData;
};
/** Le mur du nord d'une chambre, filmé : la porte y est là où la scène l'a mise. */
const scene = (quoi: BaieFermee, graine: number): SceneDeBaie => tirerLaBaie(quoi, hasard(graine));
/** `extra` : ce qu'il y a d'autre autour. La chambre fait la longueur du mur filmé sur `l`. */
const chambre = (s: SceneDeBaie, graine: number, extra: (L: number) => SurfaceData[], l = 4): ScanResult => {
  const { L, H, porte, cadre } = s;
  const cases = plier(filmerLaBaie(s, hasard(graine + 1)));
  return {
    modelPath: '', objects: [], trajet: [],
    surfaces: [
      surf('s', 'wall', [0, 0, L, 0], H), surf('e', 'wall', [L, 0, L, l], H), surf('n', 'wall', [L, l, 0, l], H), surf('o', 'wall', [0, l, 0, 0], H),
      surf('p', 'door', [L - porte.de, l, L - porte.a, l], porte.haut), ...extra(L),
    ],
    devants: [{ id: 'n', longueur: L + cadre.d1 - cadre.d0, hauteur: H, cote: 1, cases, baies: [[porte.de * 1000, porte.a * 1000]], meubles: [], place: [L / 2, l, -1, 0] }],
  } as unknown as ScanResult;
};
const fenetre = (L: number) => [surf('f', 'window', [L / 2 - 0.6, 0, L / 2 + 0.6, 0], 1.35)];
const porteAuPlan = (r: ScanResult) => {
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  useScanStore.getState().finalize({ ...r, devants: undefined } as never);
  return useScanStore.getState().openings.find((x) => x.id === 'p')!;
};

// Éteint dans l'app, jusqu'au relevé réel d'une baie : ici, on juge la règle allumée.
beforeAll(() => { RETOURS_LUS.dressing = true; });
afterAll(() => { RETOURS_LUS.dressing = false; });

it('éteint, le plan ne change pas, et le diagnostic dit quand même ce que le laser a vu', () => {
  const r = avecLesGrandesBaies(chambre(scene(PLEINES[0], 1), 1, fenetre));
  expect(r.grandes?.p.pleine).toBe(true);
  RETOURS_LUS.dressing = false;
  const sans = porteAuPlan(r);
  RETOURS_LUS.dressing = true;
  expect(sans.placard).toBeFalsy();
  expect(porteAuPlan(r).placard).toBe(true);
});

describe('une grande porte jamais ouverte', () => {
  it.each(PLEINES.slice(0, 2))('pleine, au nu du mur (%s) : un placard, plus une baie vitrée', (quoi) => {
    const r = chambre(scene(quoi, 40), 40, fenetre);
    // Sans la profondeur, rien ne tranche : la baie vitrée d'avant.
    expect(porteAuPlan(r)).toMatchObject({ type: 'window' });
    const lu = avecLesGrandesBaies(r);
    expect(lu.grandes?.p.part).toBeGreaterThan(0.9);
    const o = porteAuPlan(lu);
    expect(o).toMatchObject({ type: 'door', placard: true });
    expect(o.vantaux).toBeUndefined();
    expect(o.open).toBeFalsy();
  });

  it.each(VITREES)('%s : le doute garde la baie', (quoi) => {
    const r = avecLesGrandesBaies(chambre(scene(quoi, 60), 60, fenetre));
    expect(r.grandes?.p.pleine).toBe(false);
    expect(porteAuPlan(r).type).toBe('window');
  });
});

describe('deux miroirs : la pièce se voit dedans', () => {
  const avec = (reflet: number[]) => {
    const r = chambre(scene('deuxMiroirs', 60), 60, fenetre);
    return porteAuPlan(avecLesGrandesBaies({ ...r, abords: { p: { profondeur: [], maillage: [], regard: { champ: 0, pres: 0, lent: 0, lus: 0, faibles: 0 }, reflet } } }));
  };
  it('le laser y retrouve la pièce : un placard ; un balcon, ou trop peu de points : la baie reste', () => {
    expect(avec([600, 560])).toMatchObject({ placard: true });
    expect(avec([600, 90]).type).toBe('window');
    expect(avec([80, 80]).type).toBe('window');
  });
});

describe('pleine, mais pas forcément sur une cloison', () => {
  const s = scene('auNu', 40);
  const lu = (extra: (L: number) => SurfaceData[], plus: Partial<ScanResult> = {}, l?: number) => porteAuPlan({ ...avecLesGrandesBaies(chambre(s, 40, extra, l)), ...plus });

  it('aucun jour ailleurs, ou une fenêtre sur la même ligne : la baie reste', () => {
    expect(lu(() => []).type).toBe('window');
    expect(lu((L) => [...fenetre(L), surf('g', 'window', [-2, 4, -1, 4], 1.2)]).type).toBe('window');
  });

  it('une entrée sans fenêtre, dans un logement qui en a : un placard ; trop grande pour une entrée, un doute', () => {
    const autour = (l: number) => (L: number) => [
      surf('d', 'door', [L, 0.6, L, 1.43], 2.04),
      surf('s2', 'wall', [L, 0, L + 3, 0], 2.5), surf('e2', 'wall', [L + 3, 0, L + 3, l], 2.5), surf('n2', 'wall', [L + 3, l, L, l], 2.5),
      surf('f2', 'window', [L + 3, 0.6, L + 3, 1.5], 1.3),
    ];
    expect(lu(autour(2.2), {}, 2.2)).toMatchObject({ placard: true });
    expect(lu(autour(4), {}, 4).type).toBe('window');
  });

  it('un logement vide, sans meuble ni jour : une pièce juste derrière le vide, c’est un placard ; à 4 m, ce peut être une cour', () => {
    const R = (x0: number, z0: number, x1: number, z1: number) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
    const chambreVide = R(0, 0, 4, 4);
    const facade = (derriere: { x: number; z: number }[], plus: Partial<WallSeg> = {}) =>
      coulissantesDoubles([{ id: 'p', type: 'door', a: { x: 0.8, z: 4 }, b: { x: 3.2, z: 4 }, height: 2.1, yCenter: -0.2, pleine: true, ...plus } as WallSeg], [], [], [chambreVide, derriere])[0];
    // Un couloir passe derrière le dressing, à 60 cm puis à 2 m.
    for (const vide of [0.6, 2]) expect(facade(R(-3, 4 + vide, 6, 5.2 + vide))).toMatchObject({ placard: true });
    expect(facade(R(-3, 8, 6, 9.2)).placard).toBeFalsy();
    // Derrière un bout seulement : le reste peut donner dehors.
    expect(facade(R(-3, 4.6, 1.5, 5.8)).placard).toBeFalsy();
    // Une vitre au même endroit, ou une porte qui s'ouvre sur autre chose : rien de neuf.
    expect(facade(R(-3, 4.6, 6, 5.8), { pleine: undefined }).placard).toBeFalsy();
    expect(facade(R(-3, 4.6, 6, 5.8), { versNonReleve: true }).placard).toBeFalsy();
  });

  it('ouverte sur une pièce entrevue : une double porte coulissante, comme avant', () => {
    expect(lu(fenetre, { portesVersNonReleve: ['p'] })).toMatchObject({ modele: 'coulissante' });
  });

  it('le diagnostic dit ce que le laser y a vu, sans dire où', () => {
    const b = bilanDesReliefs(avecLesGrandesBaies(chambre(s, 40, fenetre)));
    expect(b.grandes).toHaveLength(1);
    expect(phrasesDesMesures(undefined, b).join(' ')).toMatch(/Grandes baies : \d,\d\d m, pleine/);
  });
});
