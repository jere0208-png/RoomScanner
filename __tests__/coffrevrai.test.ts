/**
 * LE COFFRE DE LA CHAMBRE — relevé du patron, le 02/01/2027, pour la troisième fois :
 * « le coffre de volet roulant n'a pas été détecté encore une fois, et les murs sont mal
 * construits ». Le premier relevé où les points de son iPhone sont au diagnostic.
 *
 * Trois choses à la fois, qu'aucune scène n'avait : RoomPlan mène le mur de la fenêtre
 * AU-DESSUS du plafond, il nomme « porte » la baie, et des rideaux pendent du plafond
 * DEVANT le coffre. Les cotes d'ici sont inventées ; le bruit est celui de son iPhone.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import type { DessusDeMur, ScanResult, SurfaceData } from 'react-native-room-scan';
import { buildScanPdf } from '../src/export/pdf';
import { empriseDuCaisson, estUnCaisson, NOM_COFFRE } from '../src/geometry/caisson';
import { lireLaBoite } from '../src/geometry/coffreDuMur';
import { COFFRES_LUS } from '../src/geometry/coffreLidar';
import { nomDuMeuble } from '../src/geometry/furniture';
import { autourDuMur, avecLesHautsDesMurs, deplierLeHaut, lireLeDessus } from '../src/geometry/hautDesMurs';
import { SuiviDesCoffres } from '../src/geometry/hautEnDirect';
import { buildScene } from '../src/geometry/scene3d';
import { useScanStore } from '../src/store/scanStore';
import { MAQUETTE } from '../src/ui/maquette';
import { filmerCoffre, tirerCoffre, VRAI_BRUIT, type Arret, type Cas } from '../tools/epreuves/scenesDesCoffres';
import { hasard } from '../tools/epreuves/scenesDuScan';

const st = () => useScanStore.getState();
const sommet = (w: { yCenter: number; height: number }) => w.yCenter + w.height / 2;
const mur = (id: string, a: [number, number], b: [number, number], haut: number): SurfaceData => {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const L = Math.hypot(dx, dz);
  return { id, type: 'wall', length: L, height: haut, transform: [dx / L, 0, dz / L, 0, 0, 1, 0, 0, -dz / L, 0, dx / L, 0, (a[0] + b[0]) / 2, haut / 2, (a[1] + b[1]) / 2, 1] };
};
const baie = (type: 'door' | 'window', [g, d]: [number, number], bas: number, haut: number): SurfaceData =>
  ({ id: 'baie', type, length: d - g, height: haut - bas, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, (g + d) / 2, (haut + bas) / 2, 0, 1] });

/** Une pièce dont le mur nord s'arrête à `arret`, les autres au plafond `H`. */
const piece = (L: number, H: number, arret: number, dessus: DessusDeMur[], ouvertures: SurfaceData[]) =>
  ({ modelPath: '', objects: [], passages: 1, dessusDesMurs: dessus, surfaces: [mur('nord', [0, 0], [L, 0], arret), mur('est', [L, 0], [L, 3.3], H), mur('sud', [L, 3.3], [0, 3.3], H), mur('ouest', [0, 3.3], [0, 0], H), ...ouvertures] }) as unknown as ScanResult;

/** Sa chambre, aux cotes d'ici. `H` : le plafond ; le mur de la fenêtre monte à `arret`. */
const COTES = { L: 3, H: 2.52, arret: 2.7, de: 0.68, a: 2.25, avance: 0.2, bas: 2.2, baie: [0.9, 1.95] as [number, number] };
const chambre = (() => {
  let fait: ScanResult | undefined;
  return (): ScanResult => {
    if (fait) return fait;
    const h = hasard(3);
    const s = tirerCoffre('rideaux devant, du plafond', h, 'trop haut');
    Object.assign(s.mur, {
      L: COTES.L, H: COTES.H, vitre: COTES.baie, vitreEntre: [0, COTES.bas], creux: undefined, cadre: { dw: 0.005, angle: 0.002, d0: 0, d1: 0 },
      boites: [{ u: [COTES.de, COTES.a], v: [COTES.bas, 3], w: [-0.3, COTES.avance] }],
      tissus: [[0.75, 1.15, 0.33], [1.8, 2.05, 0.38]].map(([g, d, w]) => ({ u: [g, d], v: [0.03, COTES.H - 0.02], w, pli: 0.035, onde: 50 })),
    });
    Object.assign(s, { arret: COTES.arret, plafond: COTES.H });
    const d = { ...filmerCoffre(s, h, VRAI_BRUIT).d, id: 'nord', place: [COTES.L / 2, 0, 1, 0] };
    return (fait = piece(COTES.L, COTES.H, COTES.arret, [d], [baie('door', COTES.baie, 0, COTES.bas + 0.02)]));
  };
})();
const finir = (r: ScanResult) => { st().finalize(avecLesHautsDesMurs(r)); return st(); };
const coffres = () => st().objects.filter(estUnCaisson);

describe('sa chambre', () => {
  it('le mur trop haut redescend au plafond, et tous les murs finissent ensemble', () => {
    for (const w of finir(chambre()).walls) expect(Math.abs(sommet(w) - COTES.H)).toBeLessThan(0.025);
  });

  it('le coffre est posé, à ses cotes, sous le plafond, et la baie s’arrête dessous', () => {
    finir(chambre());
    expect(coffres()).toHaveLength(1);
    const [c] = coffres();
    expect(Math.abs(c.depth - COTES.avance)).toBeLessThan(0.03);
    expect(Math.abs(c.transform[13] - c.height / 2 - COTES.bas)).toBeLessThan(0.03);
    const xs = empriseDuCaisson(c).map((p) => p.x);
    expect(Math.abs(Math.min(...xs) - COTES.de)).toBeLessThan(0.06);
    expect(Math.abs(Math.max(...xs) - COTES.a)).toBeLessThan(0.06);
    expect(Math.abs(c.transform[13] + c.height / 2 - COTES.H)).toBeLessThan(0.025);
    expect(nomDuMeuble(c)).toBe(NOM_COFFRE);
    expect(c.roomId).toBe(st().rooms[0].id);
    const [o] = st().openings;
    expect(o).toMatchObject({ hautVu: 'coffre' });
    expect(sommet(o)).toBeLessThan(c.transform[13] - c.height / 2 + 0.01);
    expect(o.coffreSaillie).toBeUndefined();
  });

  it('il se voit en 3D et part au dossier', () => {
    const { walls, openings, objects, rooms } = finir(chambre());
    const sans = objects.filter((o) => !estUnCaisson(o));
    const faces = (o: typeof objects) => buildScene(walls, openings, o, { palette: MAQUETTE, showSurfaces: true, rooms }).faces.length;
    expect(faces(objects) - faces(sans)).toBeGreaterThan(3);
    const pdf = (o: typeof objects) => Buffer.from(buildScanPdf({ name: 'Essai', walls, openings, objects: o, rooms }, false, { metre: false })).toString('latin1');
    const tirets = (x: string) => (x.match(/\[3 2\] 0 d/g) ?? []).length;
    expect(tirets(pdf(objects))).toBeGreaterThan(tirets(pdf(sans)));
  });

  it('retiré d’un geste, il ne revient ni au passage de plus, ni au suivant ; laissé, il ne se double pas', () => {
    const r = chambre();
    finir(r);
    const suite = (passages: number) => st().finalizeMerge({ ...avecLesHautsDesMurs(r), passages } as ScanResult);
    suite(2);
    expect(coffres()).toHaveLength(1);
    st().removeObject(coffres()[0].id);
    suite(3);
    expect(coffres()).toEqual([]);
    suite(4);
    expect(coffres()).toEqual([]);
    st().undo();
  });

  it('réglé à la main, il garde son réglage au passage de plus', () => {
    const r = chambre();
    finir(r);
    const [c] = coffres();
    useScanStore.setState({ objects: st().objects.map((o) => (o.id === c.id ? { ...o, depth: 0.31 } : o)) });
    st().finalizeMerge({ ...avecLesHautsDesMurs(r), passages: 2 } as ScanResult);
    expect(coffres().map((o) => o.depth)).toEqual([0.31]);
  });

  it('il s’annonce pendant le scan, à la deuxième lecture', () => {
    const r = chambre();
    const d = { ...r.dessusDesMurs![0], sommet: COTES.arret, regards: [9, 9, 9, 9, 9] } as DessusDeMur;
    const suivi = new SuiviDesCoffres();
    expect(suivi.suivre([d], r)[0].etat).toBe('rien');
    const [l] = suivi.suivre([d], r);
    expect(l.etat).toBe('sur');
    expect(l.volume!.centre[1] + l.volume!.hauteur / 2).toBeCloseTo(COTES.H, 1);
  });

  it('avec un point sur trois, ou un centimètre de tremblement en plus, il est encore là', () => {
    const d = chambre().dessusDesMurs![0];
    const autour = autourDuMur(d, COTES.arret, chambre());
    const points = deplierLeHaut(d.points);
    const h = hasard(5);
    for (const [part, bruit] of [[0.35, 0], [1, 0.01], [0.6, 0.007]]) {
      const moins = points.filter(() => h.nu() < part).map((p) => ({ ...p, v: p.v + h.bruit(bruit), w: p.w + h.bruit(bruit) }));
      const l = lireLeDessus(moins, d.longueur, undefined, autour.ouvertures);
      expect(l.etat).toBe('coffre');
      expect(Math.abs(l.coffre!.avance - COTES.avance)).toBeLessThan(0.035);
    }
  });
});

describe('ce qui se ressemble', () => {
  const lire = (cas: Cas, graine: number, arret: Arret) => {
    const h = hasard(graine);
    const s = tirerCoffre(cas, h, arret);
    const { d, autour } = filmerCoffre(s, h, VRAI_BRUIT);
    return { s, l: lireLeDessus(deplierLeHaut(d.points), d.longueur, d.bave, autour.ouvertures) };
  };
  it.each(['climatiseur à côté', 'placard sur un passage large', 'placard sur une porte', 'rideaux seuls', 'cantonnière de tissu'] as const)('%s : rien ne se pose, et le plafond est le bon', (cas) => {
    const { s, l } = lire(cas, 4021, 'trop haut');
    expect(l.coffre).toBeUndefined();
    expect(Math.abs(l.plafond! + s.arret - s.mur.H)).toBeLessThan(0.04);
  });
  it.each(['court', 'baie pas vue', 'contre un angle'] as const)('un coffre, %s : posé', (cas) => {
    const { s, l } = lire(cas, 4023, 'juste');
    expect(Math.abs(l.coffre!.avance - s.vrai!.avance)).toBeLessThan(0.04);
    expect(Math.abs(l.coffre!.bas + s.arret - s.vrai!.bas)).toBeLessThan(0.04);
  });
});

describe('un mur trop haut, sans coffre', () => {
  const lu = (o: object) => ({ mur: 'nord', longueur: 3, cote: 1, place: [1.5, 0, 1, 0], ...o });
  const fin = (hautsDesMurs: unknown[], arret = 2.7) => {
    st().finalize({ ...piece(3, 2.5, arret, [], []), dessusDesMurs: undefined, hautsDesMurs } as unknown as ScanResult);
    return st().walls.map((w) => Math.round(sommet(w) * 100) / 100).sort();
  };
  const voisin = (id: string) => ({ mur: id, longueur: 3.3, cote: 1, etat: 'plafond', plafond: 0.01, monte: 0.01 });
  it('pas lu lui-même : un voisin a vu le plafond, plat jusque dans leur coin, et tous s’y arrêtent', () => {
    expect(fin([voisin('est')])).toEqual([2.5, 2.5, 2.5, 2.5]);
    expect(fin([voisin('est'), voisin('ouest')])).toEqual([2.5, 2.5, 2.5, 2.5]);
  });
  it('sans preuve, il reste ; et le pignon d’un comble aussi', () => {
    expect(fin([])).toEqual([2.5, 2.5, 2.5, 2.7]);
    expect(fin([voisin('est'), { ...voisin('ouest'), etat: 'pente' }])).toContain(2.7);
    expect(fin([{ ...voisin('est'), etat: 'pente' }, { ...voisin('ouest'), etat: 'pente' }])).toEqual([2.5, 2.5, 2.5, 2.7]);
    expect(fin([lu({ etat: 'plafond', plafond: 0.01, monte: 0.01 }), voisin('est'), voisin('ouest')])).toEqual([2.5, 2.5, 2.5, 2.7]);
  });
});

it('une seule lecture pose : ni celle de la baie, ni la carte du plafond ; et l’interrupteur éteint tout', () => {
  expect(COFFRES_LUS).toEqual({ poser: true, parLaBaie: false, parLaCarte: false });
  COFFRES_LUS.poser = false;
  try {
    for (const w of finir(chambre()).walls) expect(Math.abs(sommet(w) - COTES.H)).toBeLessThan(0.025);
    expect(coffres()).toEqual([]);
  } finally { COFFRES_LUS.poser = true; }
});

it('sans baie, d’un angle à l’autre : une retombée mince se pose, un placard non', () => {
  const boite = (avance: number, haut: number) => {
    const h = hasard(9);
    const pts = [];
    for (let k = 0; k < 2600; k++) {
      const u = h.entre(0, 3);
      pts.push({ u, v: h.bruit(0.004), w: h.entre(avance, 1.15), quoi: 3, moyen: false });
      if (k % 3 === 0) pts.push({ u, v: h.entre(-haut, 0), w: avance + h.bruit(0.004), quoi: 0, moyen: false }, { u, v: -haut + h.bruit(0.004), w: h.entre(0.02, avance), quoi: 3, moyen: false });
    }
    return lireLaBoite(pts, 3, 0, [])?.refus;
  };
  expect(boite(0.45, 0.18)).toBeNull();
  expect(boite(0.45, 0.4)).toBe('meuble');
});
