/**
 * TOUR 8 — LE MODE ÉLECTRICITÉ FACE À LA NORME (NF C 15-100, série du 23 août
 * 2024). Un constat par sujet, toujours dans les deux sens : la faute se dit,
 * et le cas juste se tait. La sécurité d'abord : l'eau, puis le chauffage.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import type { CeilingFixture, CeilingKind } from '../src/geometry/ceiling';
import { rjOf, type Fixture, type FixtureKind } from '../src/geometry/electrical';
import { roomParts, type WallSeg } from '../src/geometry/floorplan';
import { constatsDuLogement, listeDuLogement } from '../src/geometry/listedulogement';
import { boardRows } from '../src/export/pdf';
import { corrigerConstat, poserAuxNormes } from '../src/geometry/auto';
import { organesDuTableau } from '../src/geometry/coffret';
import { planRoutes } from '../src/geometry/elecplan';
import { pointMarks } from '../src/geometry/schema';
import { alertesDe } from '../src/screens/LibraryScreen';
import { implanter } from '../src/geometry/existant';
import { circuitsDuLogement, tableauDepuisLePlan } from '../src/geometry/tableauFini';
import { coffretDuPlan, fixturePlacement, planCircuits, planDifferentials, regleDuTableau, rj45DuLogement, roomInputsOf, volumesDesAppareils } from '../src/geometry/nfc15100';
import { contourDuVolume, volumeAt, volumeVerdict, wetZones } from '../src/geometry/volumes';

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: '',
});
/** Les mêmes murs sous un autre plafond. */
const aHauteur = (h: number) => MURS.map((w) => ({ ...w, height: h, yCenter: h / 2 }));
/** Deux pièces de 4 × 3 m côte à côte ; « m » est leur cloison. */
const MURS = [
  mur('n1', 0, 0, 4, 0), mur('m', 4, 0, 4, 3), mur('s1', 4, 3, 0, 3), mur('o', 0, 3, 0, 0),
  mur('n2', 4, 0, 8, 0), mur('e', 8, 0, 8, 3), mur('s2', 8, 3, 4, 3),
];
const deuxPieces = (a: string, b: string) => [
  { id: 'r1', name: a, kind: null, wallIds: ['n1', 'm', 's1', 'o'] },
  { id: 'r2', name: b, kind: null, wallIds: ['n2', 'e', 's2', 'm'] },
];
let n = 0;
const app = (kind: FixtureKind, wallId: string, along: number, height: number, plus: Partial<Fixture> = {}): Fixture => ({
  id: `f${++n}`, kind, wallId, along, height, side: 1, ...plus,
});
const haut = (kind: CeilingKind, roomId: string, x: number, z: number, plus: Partial<CeilingFixture> = {}): CeilingFixture => ({
  id: `h${++n}`, kind, roomId, at: { x, z }, ...plus,
}) as CeilingFixture;
const meuble = (category: string, modele: string | undefined, x: number, z: number, w: number, d: number, h: number) => ({
  id: `o${++n}`, category, modele, width: w, depth: d, height: h,
  transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, h / 2, z, 1],
});
type Plan = { rooms: ReturnType<typeof deuxPieces>; fixtures?: Fixture[]; ceiling?: CeilingFixture[]; objects?: ReturnType<typeof meuble>[] };
const constats = (p: Plan, hauteur = 2.5) =>
  constatsDuLogement({
    walls: aHauteur(hauteur), openings: [], rooms: p.rooms as never, fixtures: p.fixtures ?? [], ceiling: p.ceiling ?? [], objects: (p.objects ?? []) as never,
  });
/** Les pièces telles que « Normes auto » les reçoit. */
const pieces = (rooms: Plan['rooms']) => {
  const parts = roomParts(MURS, rooms as never);
  return roomInputsOf(rooms, parts).map((r) => ({
    ...r, interieur: parts.find((p) => p.roomId === r.id)!.labelAt!,
  }));
};
const id = (p: string) => `${p}-${++n}`;

describe('1. la douche fait le volume, pas le nom de la pièce', () => {
  // Une douche avec receveur contre le mur nord de la première pièce, à l'est.
  const douche = meuble('shower', undefined, 3.5, 0.5, 0.9, 0.9, 2);

  it.each(['Chambre', 'WC', 'Salle d’eau'])('une prise à côté d’elle est interdite dans « %s »', (nom) => {
    const c = constats({ rooms: deuxPieces(nom, 'Bureau'), fixtures: [app('prise', 'n1', 2.8, 0.25)], objects: [douche] });
    expect(c.filter((i) => i.code === 'volumes' && i.severity === 'alerte').map((i) => i.message)).toEqual([
      'Prise 16 A en volume 2 : interdit',
    ]);
    // Et la liaison équipotentielle se rappelle là où est l'eau, là seulement.
    expect(c.filter((i) => /liaison équipotentielle/.test(i.message)).map((i) => i.roomId)).toEqual(['r1']);
  });

  it('à plus de 60 cm, ou de l’autre côté de la cloison : rien', () => {
    const c = constats({
      rooms: deuxPieces('Chambre', 'Salle de bains'),
      fixtures: [app('prise', 'n1', 1, 0.25), app('prise', 'n2', 0.3, 0.25)],
      objects: [douche],
    });
    expect(c.filter((i) => i.code === 'volumes' && i.severity === 'alerte')).toEqual([]);
  });

  it('« Normes auto » ne pose rien dans la douche de la chambre, et juge libre le mur d’à côté', () => {
    const rooms = pieces(deuxPieces('Chambre', 'Bureau'));
    const pose = poserAuxNormes({
      rooms, walls: MURS, openings: [], objects: [douche], fixtures: [], ceiling: [], placement: new Map(), id,
    });
    const place = fixturePlacement(pose.fixtures, MURS, rooms);
    expect(pose.fixtures.length).toBeGreaterThan(0);
    const v = volumesDesAppareils(MURS, deuxPieces('Chambre', 'Bureau'), pose.fixtures, place, [douche]);
    expect([...v.values()].filter((x) => !x.allowed)).toEqual([]);
  });
});

describe('2. sans receveur, le volume se compte depuis la pomme', () => {
  // La colonne est au fond (+z local) : sans rotation, à z = 1,41 pour une douche centrée en z = 1.
  const italienne = meuble('bathtub', 'doucheItalienne', 2, 1, 1.2, 0.9, 2);
  const zone = wetZones([italienne]);
  const vol = (x: number, z: number, h = 1.1) => volumeAt({ x, z }, h, zone);

  it('1,20 m autour d’elle en volume 1, puis 60 cm en volume 2', () => {
    // La pomme et la colonne tiennent entre x = 1,75 et 2,25, z = 1,09 et 1,41.
    expect(vol(2, 1.41 + 1.15)).toBe(1);
    expect(vol(2, 1.41 + 1.25)).toBe(2);
    expect(vol(2, 1.41 + 1.75)).toBe(2);
    expect(vol(2, 1.41 + 1.85)).toBeNull();
    // Le modèle se retourne selon le mur : les deux côtés sont couverts pareil.
    expect(vol(0.6, 1.3)).toBe(1);
    expect(vol(3.4, 1.3)).toBe(1);
  });

  it('dix centimètres de volume 0, et rien au-dessus de 2,25 m', () => {
    expect(vol(2, 1.2, 0.05)).toBe(0);
    expect(vol(2, 1.2, 0.25)).toBe(1);
    expect(vol(2, 1.2, 2.4)).toBeNull();
  });

  it('avec receveur, le volume 1 s’arrête à son bord', () => {
    const z = wetZones([meuble('bathtub', 'douche', 2, 1, 0.9, 0.9, 2)]);
    expect(volumeAt({ x: 2, z: 1.6 }, 1.1, z)).toBe(2);
    expect(volumeAt({ x: 2, z: 2.1 }, 1.1, z)).toBeNull();
    // Le receveur fait dix centimètres, pas les deux mètres de sa vitre.
    expect(volumeAt({ x: 2, z: 1 }, 1.1, z)).toBe(1);
  });

  it('le bord d’une baignoire-douche est celui de la baignoire, pas du pare-douche', () => {
    const z = wetZones([meuble('bathtub', 'baignoireDouche', 2, 1, 1.7, 0.75, 2)]);
    expect([0.4, 1.1].map((h) => volumeAt({ x: 2, z: 1 }, h, z))).toEqual([0, 1]);
  });

  it('le contrôle le dit, et dit d’où il mesure', () => {
    // À 1,50 m de la pomme : hors volume avec un receveur, interdit sans.
    const prise = app('prise', 's1', 2, 0.25);
    const dit = (o: ReturnType<typeof meuble>) =>
      constats({ rooms: deuxPieces('Salle d’eau', 'Bureau'), fixtures: [prise], objects: [o] }).filter((i) => i.fixtureId === prise.id && i.code === 'volumes');
    expect(dit(italienne)).toMatchObject([{ severity: 'alerte', message: 'Prise 16 A en volume 2 : interdit' }]);
    expect(dit(italienne)[0].regle).toMatch(/pomme dessinée/);
    expect(dit(meuble('bathtub', 'douche', 2, 1, 0.9, 0.9, 2))).toEqual([]);
  });

  it('dessiné, le volume s’arrête à la cloison', () => {
    const piece = [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 3 }, { x: 0, z: 3 }];
    const bord = contourDuVolume(wetZones([meuble('bathtub', 'doucheItalienne', 3.3, 1, 1.2, 0.9, 2)])[0], 2, piece);
    expect(Math.max(...bord.map((p) => p.x))).toBeCloseTo(4, 6);
    expect(Math.min(...bord.map((p) => p.z))).toBeCloseTo(0, 6);
    expect(Math.min(...bord.map((p) => p.x))).toBeCloseTo(3.3 - 0.25 - 1.8, 1);
  });
});

describe('3. en volume 1, la très basse tension seule éclaire', () => {
  const douche = meuble('shower', undefined, 2, 1.5, 0.9, 0.9, 2);
  const rooms = deuxPieces('Salle d’eau', 'Bureau');
  const eau = (p: Omit<Plan, 'rooms'>, h?: number) =>
    constats({ rooms, objects: [douche], ...p }, h)
      .filter((i) => i.code === 'volumes' && / en volume /.test(i.message))
      .map((i) => [i.severity, i.message]);

  it('la classe II ne suffit plus en volume 1, elle reste admise en volume 2', () => {
    expect(volumeVerdict('applique', 1)).toMatchObject({ allowed: true, materiel: 'TBTS 12 V seulement' });
    expect(volumeVerdict('applique', 1).regle).not.toMatch(/ou IPX4/);
    expect(volumeVerdict('applique', 2).regle).toMatch(/classe II/);
  });

  it('un spot et un DCL sous un plafond à 2,20 m se contrôlent', () => {
    expect(eau({ ceiling: [haut('spot', 'r1', 2, 1.5), haut('spot', 'r1', 2.1, 1.5)] }, 2.2)).toEqual([
      ['info', 'Spot encastré en volume 1 : TBTS 12 V seulement'],
    ]);
    expect(eau({ ceiling: [haut('dcl', 'r1', 2, 1.5)] }, 2.2)).toEqual([['alerte', 'Point lumineux DCL en volume 1 : interdit']]);
    expect(eau({ ceiling: [haut('dcl', 'r1', 2.9, 1.5)] }, 2.2)).toEqual([['info', 'Point lumineux DCL en volume 2 : matériel imposé']]);
  });

  it('au-dessus de 2,25 m, loin de la douche ou à côté : rien — ni pour une bouche de VMC', () => {
    expect(eau({ ceiling: [haut('spot', 'r1', 2, 1.5), haut('dcl', 'r1', 2, 1.6)] }, 2.5)).toEqual([]);
    expect(eau({ ceiling: [haut('dcl', 'r1', 0.5, 0.5), haut('dcl', 'r2', 6, 1.5), haut('vmc', 'r1', 2, 1.5)] }, 2.2)).toEqual([]);
  });

  it('« Normes auto » décale le DCL de la douche placée au centre', () => {
    const walls = aHauteur(2.2);
    const pose = poserAuxNormes({
      rooms: pieces(rooms), walls, openings: [], objects: [douche], fixtures: [], ceiling: [], placement: new Map(), id,
    });
    const ici = pose.ceiling.filter((c) => c.roomId === 'r1');
    expect(ici).toHaveLength(1);
    expect(eau({ ceiling: ici }, 2.2).filter(([s]) => s === 'alerte')).toEqual([]);
  });
});

/** Les circuits d'une liste d'appareils, tous dans un séjour. */
const circuits = (fixtures: Fixture[], ceiling: CeilingFixture[] = [], principales?: number, surface?: number) =>
  planCircuits(fixtures, () => 'Séjour', () => false, () => 'r1', ceiling, () => 'Séjour', principales, surface);

describe('4. le chauffage se partage à 4 500 W', () => {
  const sorties = (k: number, usage?: string) => Array.from({ length: k }, (_, i) => app('sortieCable', 'n1', 0.3 + i * 0.4, 0.3, usage ? { usage } : {}));

  it('sept radiateurs font trois circuits de 20 A, pas un seul', () => {
    const c = circuits(sorties(7, 'CH'));
    expect(c.map((x) => [x.label, x.points, x.breaker, x.section])).toEqual([
      ['Chauffage 1', 3, 20, 2.5],
      ['Chauffage 2', 3, 20, 2.5],
      ['Chauffage 3', 1, 20, 2.5],
    ]);
    // La puissance comptée n'est pas relevée : la note le dit.
    expect(c[0].note).toMatch(/1 500 W comptés par radiateur/);
  });

  it('trois radiateurs, ou deux et un sèche-serviettes : un seul suffit', () => {
    expect(circuits(sorties(3, 'CH'))).toHaveLength(1);
    expect(circuits([...sorties(2, 'CH'), ...sorties(1, 'SS')])).toHaveLength(1);
  });

  it('une sortie sans nom reste une information', () => {
    const dit = (f: Fixture[]) => constats({ rooms: deuxPieces('Séjour', 'Chambre'), fixtures: f }).filter((i) => /sans nom/.test(i.message));
    expect(dit(sorties(4))).toMatchObject([{ severity: 'info', message: '4 sorties de câble sans nom : puissance à vérifier' }]);
    expect(dit(sorties(4, 'CH'))).toEqual([]);
    expect(circuits(sorties(4)).map((x) => x.label)).toEqual(['Sorties de câble 1']);
  });
});

describe('5. le calibre du différentiel suit ce qu’il porte', () => {
  const prises = (k: number) => Array.from({ length: k }, () => app('prise', 'n1', 1, 0.25));
  const calibres = (f: Fixture[], surface: number) => planDifferentials(circuits(f), surface).map((d) => `${d.type}${d.rating}`);

  it('une plaque et trois machines derrière un type A : 63 A', () => {
    // 32/2 + 3 × 20/2 = 46 A.
    const machines = ['LL', 'LV', 'FO'].map((usage) => app('prise20', 'n1', 1, 0.25, { usage }));
    expect(calibres([app('prise32', 'n1', 1, 0.25), ...machines], 60)).toEqual(['A63']);
    // Une plaque et une seule machine : 26 A, le 40 suffit.
    expect(calibres([app('prise32', 'n1', 1, 0.25), machines[0]], 60)).toEqual(['A40']);
  });

  it('le chauffage compte en entier, les prises pour moitié', () => {
    const chauffage = Array.from({ length: 9 }, () => app('sortieCable', 'n1', 1, 0.3, { usage: 'CH' }));
    expect(calibres(chauffage, 30)).toEqual(['A40', 'AC63']);
    expect(calibres(prises(36), 30)).toEqual(['A40', 'AC40']);
    // Un petit studio garde son 25 A.
    expect(calibres(prises(5), 30)).toEqual(['A40', 'AC25']);
  });

  it('le nombre de différentiels, lui, ne bouge pas', () => {
    expect([30, 80, 132].map((s) => calibres(prises(60), s).length)).toEqual([2, 3, 4]);
  });
});

describe('6. les RJ45 : deux au séjour, et un minimum par taille de logement', () => {
  const rj = (fixtures: Fixture[], nom = 'Séjour') =>
    constats({ rooms: deuxPieces(nom, 'Chambre'), fixtures }).filter((i) => i.code === 'rj45').map((i) => [i.severity, i.message]);

  it('T1 : 2, T2 : 3, à partir du T3 : 4', () => {
    expect([1, 2, 3, 5].map(rj45DuLogement)).toEqual([2, 3, 4, 4]);
  });

  it('une seule au séjour ne suffit plus ; deux ensemble, si', () => {
    const chambre = app('rj45', 'n2', 1, 0.25);
    expect(rj([app('rj45', 'n1', 1, 0.25), chambre])).toEqual([
      ['alerte', 'Séjour : 1 prise RJ45 sur 2'],
      ['alerte', 'Logement : 2 prises RJ45 sur 3'],
    ]);
    expect(rj([app('rj2', 'n1', 1, 0.25), chambre])).toEqual([]);
  });

  it('deux séparées : une information, pas une faute', () => {
    const chambre = app('rj45', 'n2', 1, 0.25);
    expect(rj([app('rj45', 'n1', 1, 0.25), app('rj45', 'n1', 3, 0.25), chambre])).toEqual([
      ['info', 'Séjour : les deux RJ45 ne sont pas côte à côte'],
    ]);
  });

  it('« Normes auto » pose les deux ensemble, ou la seconde contre la première', () => {
    const rooms = deuxPieces('Séjour', 'Chambre');
    const auto = (fixtures: Fixture[]) => {
      const pose = poserAuxNormes({
        rooms: pieces(rooms), walls: MURS, openings: [], objects: [], fixtures, ceiling: [],
        placement: fixturePlacement(fixtures, MURS, pieces(rooms)), id,
      });
      return [...fixtures, ...pose.fixtures];
    };
    for (const depart of [[], [app('rj45', 'n1', 1, 0.25)]]) {
      const tout = auto(depart);
      expect(rj(tout)).toEqual([]);
      expect(tout.reduce((k, f) => k + rjOf(f.kind), 0)).toBe(3);
    }
  });
});

describe('7. deux circuits d’éclairage dès deux pièces principales', () => {
  const plan = (a: string, b: string) => {
    const i1 = app('inter', 'n1', 1, 1.1);
    const i2 = app('inter', 'n2', 1, 1.1);
    const fixtures = [i1, i2, app('tableau', 's1', 1, 1.35)];
    const ceiling = [haut('dcl', 'r1', 2, 1.5, { commands: [i1.id] }), haut('dcl', 'r2', 6, 1.5, { commands: [i2.id] })];
    return { rooms: deuxPieces(a, b) as never, fixtures, ceiling };
  };
  const eclairage = (p: ReturnType<typeof plan>) =>
    listeDuLogement(MURS, p.rooms, p.fixtures, p.ceiling).liste.circuits.filter((c) => c.nature === 'eclairage').length;

  it('un T2 de 24 m² en a deux, un studio et sa salle d’eau un seul', () => {
    expect(eclairage(plan('Séjour', 'Chambre'))).toBe(2);
    expect(eclairage(plan('Séjour', 'Salle d’eau'))).toBe(1);
  });

  it('la liste, les gaines et le tableau dessiné numérotent pareil', () => {
    const p = plan('Séjour', 'Chambre');
    const reperes = (c: { id: string; fixtureIds: string[] }[]) => c.map((x) => [x.id, x.fixtureIds]);
    const { liste } = listeDuLogement(MURS, p.rooms, p.fixtures, p.ceiling);
    const parts = roomParts(MURS, p.rooms);
    const entrees = roomInputsOf(p.rooms, parts);
    const gaines = planRoutes(MURS, entrees, parts, p.fixtures, fixturePlacement(p.fixtures, MURS, entrees), p.ceiling)!;
    expect(reperes(circuitsDuLogement(MURS, p.rooms, p.fixtures, p.ceiling))).toEqual(reperes(liste.circuits));
    expect([...gaines.metre.keys()].sort()).toEqual(liste.circuits.map((c) => c.id).sort());
  });
});

describe('8. la VMC a son circuit, un seul pour le logement', () => {
  const vmc = (ceiling: CeilingFixture[]) => circuits([app('rj45', 'n1', 1, 0.25)], ceiling);

  it('deux bouches : un circuit dédié en 1,5 mm² sous 2 A, sans décaler les autres repères', () => {
    const c = vmc([haut('vmc', 'r1', 1, 1), haut('vmc', 'r2', 6, 1)]);
    expect(c.map((x) => [x.id, x.label, x.section, x.breaker])).toEqual([
      ['c1', 'Courants faibles', null, null],
      ['c2', 'VMC', 1.5, 2],
    ]);
    // Le tableau dessiné le porte sous son nom.
    expect(tableauDepuisLePlan(c, planDifferentials(c, 60)).departs.map((d) => d.usage)).toContain('VMC');
  });

  it('sans bouche, aucun circuit de plus', () => {
    expect(vmc([haut('dcl', 'r1', 1, 1)]).some((x) => x.label === 'VMC')).toBe(false);
  });
});

describe('9. la climatisation à part, la borne et son différentiel', () => {
  it('une climatisation et une sortie sans nom ne partagent pas leur circuit', () => {
    const clim = app('sortieCable', 'n1', 1, 2.2, { usage: 'CL' });
    const autre = app('sortieCable', 'n1', 2, 0.3);
    const c = circuits([clim, autre]);
    expect(c.map((x) => [x.label, x.fixtureIds])).toEqual([
      ['Sorties de câble 1', [autre.id]],
      ['Climatisation — Séjour', [clim.id]],
    ]);
    expect(c[1].note).toMatch(/notice/);
  });

  it('la note de la borne dit type B, ou la détection 6 mA ; les autres circuits n’en parlent pas', () => {
    const c = circuits([app('sortieCable', 'n1', 1, 1.2, { usage: 'VE' }), app('sortieCable', 'n1', 2, 0.3, { usage: 'CU' })]);
    expect(c.map((x) => /type B.*6 mA/.test(x.note ?? ''))).toEqual([true, false]);
  });
});

describe('10. un couloir se commande depuis ses deux bouts', () => {
  const inter = app('inter', 'n1', 0.4, 1.1);
  const point = haut('dcl', 'r1', 2, 1.5, { commands: [inter.id] });
  const porte = (idPorte: string, x: number, z0: number) =>
    ({ id: idPorte, type: 'door', a: { x, z: z0 }, b: { x, z: z0 + 0.8 }, height: 2.04, yCenter: 1.02 }) as WallSeg;
  /** Une porte à l'ouest, l'autre à l'est (4,2 m) ou dans l'angle voisin. */
  const loin = [porte('p1', 0, 0.2), porte('p2', 4, 1.5)];
  const pres = [porte('p1', 0, 0.2), porte('p2', 0, 1.5)];
  const dits = (openings: WallSeg[], fixtures: Fixture[], ceiling: CeilingFixture[], nom = 'Couloir') =>
    constatsDuLogement({ walls: MURS, openings, rooms: deuxPieces(nom, 'Bureau') as never, fixtures, ceiling, objects: [] })
      .filter((i) => /deux accès éloignés/.test(i.message));

  it('deux portes éloignées, un seul interrupteur : une information', () => {
    expect(dits(loin, [inter], [point])).toMatchObject([{ severity: 'info', roomId: 'r1' }]);
  });

  it('un va-et-vient, un détecteur, deux portes proches ou une chambre : rien', () => {
    expect(dits(loin, [inter, app('va', 'n1', 3.6, 1.1)], [point])).toEqual([]);
    expect(dits(loin, [inter], [point, haut('detecteur', 'r1', 1, 1.5)])).toEqual([]);
    expect(dits(pres, [inter], [point])).toEqual([]);
    expect(dits(loin, [inter], [point], 'Chambre')).toEqual([]);
  });
});

describe('11. un studio demande deux circuits spécialisés, pas trois', () => {
  const plaque = app('prise32', 'n1', 1, 0.25);
  const vingt = (k: number) => Array.from({ length: k }, (_, i) => app('prise20', 'n1', 1.5 + i * 0.5, 0.25));
  const dit = (rooms: Plan['rooms'], k: number) =>
    constats({ rooms, fixtures: [plaque, ...vingt(k)] }).filter((i) => i.code === 'specialises').map((i) => i.message);

  it('séjour-cuisine et salle d’eau : deux suffisent, une seule non', () => {
    const studio = deuxPieces('Séjour-cuisine', 'Salle d’eau');
    expect(dit(studio, 2)).toEqual([]);
    expect(dit(studio, 1)).toEqual(['Logement : 1 circuit spécialisé sur 2']);
  });

  it('avec une chambre, il en faut toujours trois', () => {
    const t2 = deuxPieces('Séjour-cuisine', 'Chambre');
    expect(dit(t2, 2)).toEqual(['Logement : 2 circuits spécialisés sur 3']);
    expect(dit(t2, 3)).toEqual([]);
  });

  it('le lave-linge collé à la douche d’un studio garde son constat', () => {
    // La seule machine sans prise est au bord de l'eau : une 20 A sans nom posée ailleurs le ferait taire.
    const fixtures = vingt(1);
    // Coincé entre la douche et la baignoire, contre le mur est : aucune place au sec derrière lui.
    const objets = [
      meuble('shower', undefined, 7.55, 0.45, 0.9, 0.9, 2),
      meuble('washer', 'll', 7.7, 1.2, 0.6, 0.6, 0.85),
      meuble('bathtub', undefined, 7.6, 2.25, 0.8, 1.5, 0.5),
    ].map((o) => ({ ...o, roomId: 'r2' }));
    const rooms = pieces(deuxPieces('Séjour-cuisine', 'Salle d’eau'));
    const pose = (exiges?: number) =>
      corrigerConstat({ type: 'poser', kind: 'prise20', label: '', exiges }, 'r1', { rooms, walls: MURS, openings: [], objects: objets, fixtures, id });
    const constat = constats({ rooms: deuxPieces('Séjour-cuisine', 'Salle d’eau'), fixtures: [plaque, ...fixtures] }).find((i) => i.code === 'specialises')!;
    expect(constat.fix).toMatchObject({ kind: 'prise20', exiges: 2 });
    expect(pose(2)).toBeNull();
    expect(pose(3)).not.toBeNull();
  });
});

describe('12. dehors, aucun point lumineux exigé ni posé', () => {
  // Le séjour a sa lampe : le plafond a commencé, le contrôle parle.
  const lampe = haut('dcl', 'r1', 2, 1.5);
  const sansLumiere = (nom: string) =>
    constats({ rooms: deuxPieces('Séjour', nom), fixtures: [], ceiling: [lampe] }).filter((i) => /aucun point lumineux/.test(i.message)).map((i) => i.message);
  const poses = (nom: string) => {
    const pose = poserAuxNormes({
      rooms: pieces(deuxPieces('Séjour', nom)), walls: MURS, openings: [], objects: [], fixtures: [], ceiling: [lampe], placement: new Map(), id,
    });
    const siens = ['n2', 'e', 's2'];
    return [...pose.ceiling.filter((c) => c.roomId === 'r2').map((c) => c.kind), ...pose.fixtures.filter((f) => siens.includes(f.wallId) && f.kind === 'inter').map((f) => f.kind)];
  };

  it('un balcon nu ne se dit pas fautif, et « Normes auto » n’y met ni DCL ni interrupteur', () => {
    expect(sansLumiere('Balcon')).toEqual([]);
    expect(poses('Balcon')).toEqual([]);
  });

  it('une chambre sans lumière, si ; et « Normes auto » l’éclaire', () => {
    expect(sansLumiere('Chambre')).toEqual(['Chambre : aucun point lumineux']);
    expect(poses('Chambre')).toContain('dcl');
  });
});

describe('13. les prises doubles et triples se pontent, et la hauteur se compte', () => {
  const metre = (fixtures: Fixture[]) => {
    const rooms = deuxPieces('Séjour', 'Chambre');
    const parts = roomParts(MURS, rooms as never);
    const entrees = roomInputsOf(rooms, parts);
    const tous = [app('tableau', 'o', 1.5, 1.35), ...fixtures];
    const plan = planRoutes(MURS, entrees, parts, tous, fixturePlacement(tous, MURS, entrees))!;
    return fixtures.map((f) => ({ ...plan.traces.find((t) => t.id === f.id)!.pose!, conduit: [...plan.metre.values()].flatMap((m) => m.troncons).find((t) => t.id === f.id)!.conduit }));
  };

  it.each(['prise2', 'prise3'] as const)('une %s part de la prise d’à côté, pas du tableau', (kind) => {
    const [, seconde] = metre([app('prise', 'n1', 1, 0.25), app(kind, 'n1', 2.5, 0.25)]);
    expect(seconde.kind).toBe('mur');
    expect(seconde.conduit).toBeCloseTo(1.5, 6);
  });

  it('de la plinthe à 1,10 m : les 85 cm de montée sont dans la gaine', () => {
    const [, seconde] = metre([app('prise', 'n1', 1, 0.25), app('prise', 'n1', 2.5, 1.1)]);
    expect(seconde.conduit).toBeCloseTo(1.5 + 0.85, 6);
    expect(seconde).toMatchObject({ niveau: 1.1, depuis: 0.25, jusqua: 1.1 });
  });

  it('celle qui refuse, et la plaque RJ45 + prise, repartent du tableau', () => {
    expect(metre([app('prise', 'n1', 1, 0.25), app('prise2', 'n1', 2.5, 0.25, { sansPontage: true })])[1].kind).toBe('plafond');
    expect(metre([app('prise', 'n1', 1, 0.25), app('rjPrise', 'n1', 2.5, 0.25)])[1].kind).toBe('plafond');
  });
});

describe('15. la liste, le PDF et le tableau dessiné ont le même nombre de rangées', () => {
  /** Les rangées de la règle, du tableau dessiné et du PDF, puis ce qui déborde du dessin. */
  const rangees = (fixtures: Fixture[], surface: number) => {
    const c = circuits(fixtures);
    const d = planDifferentials(c, surface);
    const organes = organesDuTableau(fixtures);
    const t = tableauDepuisLePlan(c, d, organes);
    return [coffretDuPlan(c, d, organes).rangees, t.rangees, boardRows({ circuits: c, differentials: d } as never, organes).length, implanter(t).horsRail.length];
  };
  const spe = (k: number) => Array.from({ length: k }, () => app('prise20', 'n1', 1, 0.25));
  const prises = (k: number) => Array.from({ length: k }, () => app('prise', 'n1', 1, 0.25));

  it('au-delà de quatre rangées, la liste ne s’arrête plus à quatre', () => {
    // Deux différentiels type A (neuf spécialisés), trois AC au-delà de 100 m² : cinq rangées.
    expect(rangees([...spe(9), ...prises(36)], 132)).toEqual([5, 5, 5, 0]);
  });

  it('les contacteurs comptent au tableau dessiné aussi', () => {
    const f = [...spe(7), app('sortieCable', 'n1', 1, 0.3, { usage: 'CU' }), app('poussoir', 'n1', 1, 1.1), ...prises(12)];
    const c = circuits(f);
    const t = tableauDepuisLePlan(c, planDifferentials(c, 60), organesDuTableau(f));
    expect(t.departs.map((d) => d.organe)).toEqual(expect.arrayContaining(['contacteur', 'telerupteur']));
    const [liste, dessin, pdf, dehors] = rangees(f, 60);
    expect([dessin, pdf, dehors]).toEqual([liste, liste, 0]);
  });

  it('un petit logement garde ses deux rangées partout', () => {
    expect(rangees(prises(5), 30)).toEqual([2, 2, 2, 0]);
  });
});

describe('14. le tableau se juge à ses manettes, pas à son axe', () => {
  const hauteur = (h: number, rangees?: number) =>
    constatsDuLogement({
      walls: MURS, openings: [], rooms: deuxPieces('Entrée', 'Chambre') as never, fixtures: [app('tableau', 'n1', 1, h)], ceiling: [], objects: [],
      ...(rangees ? { existant: { departs: [], rangees, parRangee: 13 } } : {}),
    }).filter((i) => i.code === 'hauteur').map((i) => [i.severity, i.message]);

  it('quatre rangées à 1,70 m : la manette du haut est à 1,89 m', () => {
    expect(hauteur(1.7, 4)).toEqual([['alerte', 'Tableau électrique à 170 cm du sol : trop haut']]);
    expect(hauteur(1, 4)).toEqual([['alerte', 'Tableau électrique à 100 cm du sol : trop bas']]);
  });

  it('deux rangées à 1,70 m, ou quatre à la hauteur courante : rien', () => {
    expect(hauteur(1.7, 2)).toEqual([]);
    expect(hauteur(1.35, 4)).toEqual([]);
  });

  it('sans rangée connue, on compte le minimum de deux', () => {
    expect(regleDuTableau().min).toBeCloseTo(0.9625, 6);
    expect(regleDuTableau().max).toBeCloseTo(1.7375, 6);
    expect(hauteur(1.7)).toEqual([]);
  });
});

describe('un plan enregistré garde ses repères C1, C2…', () => {
  const i1 = app('inter', 'n1', 0.5, 1.1);
  const i2 = app('inter', 'n2', 0.5, 1.1);
  const l1 = haut('dcl', 'r1', 2, 1.5, { commands: [i1.id] });
  const l2 = haut('dcl', 'r2', 6, 1.5, { commands: [i2.id] });
  const plaque = app('prise32', 'n1', 1, 0.25);
  const prise = app('prise', 'n1', 2, 0.25);
  const serviettes = app('sortieCable', 'n1', 3, 0.3, { usage: 'SS' });
  const clim = app('sortieCable', 'n1', 3, 2.2, { usage: 'CL' });
  const autre = app('sortieCable', 'n2', 3, 0.3);
  const volet = app('volet', 'n2', 2, 1.1);
  const rj = app('rj45', 'n1', 2.5, 0.25);
  const plan = [i1, i2, plaque, prise, serviettes, clim, autre, volet, rj];
  const reperes = (principales: number, surface: number, fixtures = plan) => {
    const m = pointMarks(circuits(fixtures, [l1, l2, haut('vmc', 'r1', 1, 1)], principales, surface));
    return (...f: { id: string }[]) => f.map((x) => m.get(x.id)).join(' ');
  };

  it('petit T2 : les anciens circuits à leur place, les nouveaux à la suite', () => {
    const r = reperes(2, 24);
    // Avant : C1 plaque, C2 prises, C3 éclairage, C4 sorties de câble, C5 volets, C6 courants faibles.
    expect(r(plaque, prise, i1, l1, autre, volet, rj)).toBe('C1 C2 C3 C3 C4 C5 C6');
    // En plus : le second éclairage, le chauffage, la climatisation ; la VMC ferme la marche (C10).
    expect(r(i2, l2, serviettes, clim)).toBe('C7 C7 C8 C9');
    expect(circuits(plan, [l1, l2, haut('vmc', 'r1', 1, 1)], 2, 24).at(-1)).toMatchObject({ id: 'c10', label: 'VMC' });
  });

  it('au-delà de 35 m², le second éclairage existait déjà : il reste C4, même dans un grand studio', () => {
    for (const principales of [1, 3]) {
      expect(reperes(principales, 60)(i1, i2, autre, volet, rj)).toBe('C3 C4 C5 C6 C7');
    }
  });

  it('nommer une sortie de câble ne décale rien', () => {
    const sans = [plaque, prise, autre, volet, rj];
    const nomme = sans.map((f) => (f === autre ? { ...f, usage: 'CH' } : f));
    expect(reperes(1, 24, nomme)(...sans)).toBe(reperes(1, 24, sans)(...sans));
  });
});

describe('la vignette de la bibliothèque dit la même chose que le plan', () => {
  // L'entrée a ses socles : seul le tableau peut la mettre en défaut.
  const enAlerte = (h: number, rangees: number) => {
    const rooms = deuxPieces('Entrée', 'Bureau');
    const scan = {
      id: `s${h}-${rangees}`, name: '', createdAt: 0, updatedAt: 0, modelPath: null, walls: MURS, openings: [], objects: [], rooms,
      fixtures: [app('prise3', 'n1', 3, 0.25), app('tableau', 'n1', 1, h)], ceiling: [], existant: { departs: [], rangees, parRangee: 13 },
    } as never;
    const plan = constatsDuLogement(scan).some((i) => i.code === 'hauteur' && i.severity === 'alerte');
    return [plan, alertesDe(scan, roomParts(MURS, rooms as never)).has('r1')];
  };

  it('quatre rangées à 1,70 m : en défaut aux deux endroits ; deux rangées, à aucun', () => {
    expect(enAlerte(1.7, 4)).toEqual([true, true]);
    expect(enAlerte(1.7, 2)).toEqual([false, false]);
    expect(enAlerte(1.35, 4)).toEqual([false, false]);
  });
});
