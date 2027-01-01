/**
 * TOUR 8 — « NORMES AUTO » COMPREND LE LOGEMENT. Chaque épreuve rejoue le geste
 * de l'écran (`commeLEcran`) sur un logement inventé, et regarde ce qu'un
 * électricien regarderait : le compte de la pièce, la télévision, la poignée.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { rjOf, socketsOf, type Fixture } from '../src/geometry/electrical';
import { corrigerConstat } from '../src/geometry/auto';
import { buyingList, pullSchedule } from '../src/geometry/conduits';
import { roomParts } from '../src/geometry/floorplan';
import { meublesDeLaPiece } from '../src/geometry/volumes';
import { checkElectrical, fixturePlacement, planCircuits, roomInputsOf, wallToRooms, equipeeEnCuisine } from '../src/geometry/nfc15100';
import { multiWire } from '../src/geometry/schema';
import { commeLEcran } from '../tools/placement-elec/comme-lecran';
import { ESSAIS, vraisemblable } from '../tools/placement-elec/essais';
import { planDuBanc, type LogementDuBanc, type Meuble } from '../tools/placement-elec/logements';
import { pieceAuHasard } from '../tools/placement-elec/tirage';

jest.setTimeout(60000);
const poser = (l: LogementDuBanc) => {
  const nu = planDuBanc(l);
  const r = commeLEcran({ ...nu, fixtures: [], ceiling: [] } as never);
  const lieu = fixturePlacement(r.plan.fixtures, r.plan.walls, roomInputsOf(r.plan.rooms as never, roomParts(r.plan.walls, r.plan.rooms as never), r.plan.objects as never));
  const au = (f: Fixture) => {
    const w = r.plan.walls.find((x) => x.id === f.wallId)!;
    const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
    return { x: w.a.x + ((w.b.x - w.a.x) * f.along) / L, z: w.a.z + ((w.b.z - w.a.z) * f.along) / L };
  };
  return { ...r, au, dans: (id: string) => r.plan.fixtures.filter((f) => lieu.get(f.id) === id) };
};
const essai = (debut: string) => ESSAIS.find((e) => e.nom.startsWith(debut))!;
const socles = (l: Fixture[]) => l.reduce((n, f) => n + socketsOf(f.kind), 0);
const rj = (l: Fixture[]) => l.reduce((n, f) => n + rjOf(f.kind), 0);
/** Une pièce seule de 4 × 4 m, sa porte en bas à gauche : poignée à gauche ou à droite. */
const seule = (nom: string, meubles: Meuble[], plus: Partial<LogementDuBanc> = {}): LogementDuBanc => ({
  nom,
  pieces: [{ id: 'p', nom, au: [0, 0], forme: [4, 4], meubles }],
  baies: [{ type: 'door', seg: [0.4, 4, 1.23, 4] }],
  ...plus,
});

/** Une pièce du tirage, telle qu'on pourrait la relever ; les fautes que le juge y trouve. */
const auHasard = (g: number) => commeLEcran({ ...vraisemblable(planDuBanc(pieceAuHasard(g))), fixtures: [], ceiling: [] } as never).fautes;

describe('l’usage se lit dans ce que la pièce contient', () => {
  it.each(['Chambre', 'Cuisine', 'Pièce 1', '', 'Studio', 'Bureau', 'Séjour'])('un studio nommé « %s » est équipé en studio', (nom) => {
    const r = poser(essai(`Studio nommé « ${nom} »`));
    const ici = r.dans('viv');
    // 25 m² : cinq socles de séjour (la cuisine ouverte en prend huit mètres carrés), six de cuisine.
    expect({ socles: socles(ici) >= 11, rj: rj(ici), tableau: r.plan.fixtures.filter((f) => f.kind === 'tableau').length, feux: ici.filter((f) => f.kind === 'prise32').length })
      .toEqual({ socles: true, rj: 2, tableau: 1, feux: 1 });
    expect(r.plan.fixtures.filter((f) => f.kind === 'prise20').length).toBeGreaterThanOrEqual(2);
  });

  it('T4 dont tout s’appelle « Pièce » : le séjour, la cuisine et les chambres sont reconnus', () => {
    const r = poser(essai('T4'));
    expect([socles(r.dans('a')) >= 5, rj(r.dans('a')), socles(r.dans('b')) >= 6]).toEqual([true, 2, true]);
    for (const c of ['c', 'd', 'e']) expect([c, socles(r.dans(c)) >= 3, rj(r.dans(c))]).toEqual([c, true, 1]);
  });

  it('une chambre reste une chambre : lavabo, petit réfrigérateur ou micro-ondes n’en font pas une cuisine', () => {
    for (const m of ['lavabo', 'frigoBas', 'microOndes'] as const) {
      const r = poser(seule('Chambre', [['lit140', 2, 1.05], [m, 3.7, 2.8, 90]]));
      expect([m, rj(r.dans('p')), r.plan.fixtures.filter((f) => f.kind === 'prise32').length]).toEqual([m, 1, 0]);
    }
  });

  it('un micro-ondes posé au séjour ne réclame pas six prises de cuisine', () => {
    const p = planDuBanc(seule('Séjour', [['canape2', 2, 0.5], ['microOndes', 3.7, 2.8, 90]]));
    const contour = [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 4 }, { x: 0, z: 4 }];
    expect(equipeeEnCuisine(contour, p.objects)).toBe(false);
  });
});

describe('la télévision est face à ceux qui la regardent', () => {
  const tele = (r: ReturnType<typeof poser>, id: string) => r.dans(id).filter((f) => rjOf(f.kind) > 0)[0];
  const angle = (de: { x: number; z: number }, vers: { x: number; z: number }, p: { x: number; z: number }) =>
    (Math.acos(((p.x - de.x) * vers.x + (p.z - de.z) * vers.z) / Math.hypot(p.x - de.x, p.z - de.z)) * 180) / Math.PI;

  it('une table occupe le mur d’en face : la télévision se met à côté, pas derrière', () => {
    const r = poser(essai('Séjour, table contre'));
    const p = r.au(tele(r, 'sej'));
    expect(p.x < 1.4 || p.x > 3.4).toBe(true);
    expect(angle({ x: 2.4, z: 3.75 }, { x: 0, z: -1 }, p)).toBeLessThan(46);
  });

  it.each([3, 3.6, 4.4])('la table est entre le canapé et le mur d’en face, pièce de %s m : la télévision se décale', (large) => {
    const r = poser({
      nom: 'x',
      pieces: [{ id: 'p', nom: 'Séjour', au: [0, 0], forme: [large, 5], meubles: [['canape2', large / 2, 4.5, 180], ['tableRepas', large / 2, 1.1]] }],
      baies: [{ type: 'door', seg: [0, 3.2, 0, 4.03] }],
    });
    const p = r.au(tele(r, 'p'));
    // La table fait 1,60 m : derrière elle, c'est au mur du fond et dans sa largeur.
    expect(p.z < 0.1 && Math.abs(p.x - large / 2) < 0.8).toBe(false);
    expect(angle({ x: large / 2, z: 5 }, { x: 0, z: -1 }, p)).toBeLessThan(46);
  });

  it('un canapé au milieu, le dos à la table : elle est devant lui', () => {
    const r = poser(essai('Séjour, canapé au milieu'));
    expect(angle({ x: 3.4, z: 2.2 }, { x: -1, z: 0 }, r.au(tele(r, 'sej')))).toBeLessThan(46);
  });

  it.each([2, 149, 209])('pièce tirée au hasard nº %i : face au canapé, pas de côté', (g) => {
    expect(auHasard(g).filter((f) => f.code === 'tele')).toEqual([]);
  });

  it('un studio sans canapé : elle est face au lit, qui a ses deux prises', () => {
    const r = poser({ ...essai('Studio « Chambre », évier'), pieces: essai('Studio « Chambre », évier').pieces.map((p) => (p.id === 'viv' ? { ...p, nom: 'Séjour' } : p)) });
    const p = r.au(tele(r, 'viv'));
    expect(angle({ x: 0.75, z: 4.1 }, { x: 0, z: -1 }, p)).toBeLessThan(46);
    expect(socles(r.dans('viv').filter((f) => Math.hypot(r.au(f).x - 0.75, r.au(f).z - 4.1) < 1.3))).toBeGreaterThanOrEqual(2);
  });
});

describe('l’interrupteur est du côté de la poignée', () => {
  it('la porte contre l’angle : sur le mur d’équerre, à portée de main, pas derrière les gonds', () => {
    // La poignée est à droite (x = 1,23 ou 0,1 selon les gonds) : on juge sur le battant que l'app dessine.
    for (const [x0, x1] of [[0.1, 0.93], [3.07, 3.9]]) {
      const r = poser({ ...seule('Chambre', [['lit140', 2, 1.05]]), baies: [{ type: 'door', seg: [x0, 4, x1, 4] }] });
      expect([x0, r.fautes.filter((f) => f.code === 'poignee')]).toEqual([x0, []]);
    }
  });

  it('pièce tirée au hasard nº 418 : il n’est pas à 1,63 m quand le mur est libre à côté', () => {
    expect(auHasard(418).filter((f) => f.code === 'poignee')).toEqual([]);
  });

  it('une pièce sans porte : près d’un angle, jamais au milieu du mur', () => {
    const r = poser({ ...seule('Chambre', [['lit140', 2, 1.05]]), baies: [] });
    const i = r.dans('p').find((f) => f.kind === 'inter' || f.kind === 'va')!;
    const p = r.au(i);
    expect(Math.min(...[[0, 0], [4, 0], [4, 4], [0, 4]].map(([x, z]) => Math.hypot(p.x - x, p.z - z)))).toBeLessThan(0.6);
  });
});

describe('les appareils', () => {
  const cuisine = (allege: number): LogementDuBanc => ({
    nom: 'x',
    pieces: [{ id: 'p', nom: 'Cuisine', au: [0, 0], forme: [3.4, 3.4], meubles: [['ll', 1.6, 0.3], ['evier', 3.1, 1.2, 90], ['plaque', 3.1, 2.4, 90]] }],
    baies: [{ type: 'door', seg: [0.3, 3.4, 1.1, 3.4] }, { type: 'window', seg: [0.2, 0, 3.2, 0], allege }],
  });

  it('un lave-linge sous la fenêtre a sa prise derrière lui, à son nom', () => {
    const r = poser(cuisine(0.9));
    const f = r.plan.fixtures.find((x) => x.usage === 'LL')!;
    expect(f && { ...r.au(f), h: f.height }).toMatchObject({ h: 0.25 });
    expect(Math.abs(r.au(f).x - 1.6)).toBeLessThan(0.3);
    expect(r.plan.fixtures.filter((x) => x.kind === 'prise20' && !x.usage)).toEqual([]);
  });

  it('un lave-linge collé à la douche n’empêche pas de prévoir le four et le lave-vaisselle', () => {
    const r = poser({
      nom: 'T1',
      pieces: [
        { id: 'sej', nom: 'Séjour', au: [0, 0], forme: [4.6, 4], meubles: [['canape2', 2.2, 3.5, 180]] },
        { id: 'cui', nom: 'Cuisine', au: [4.7, 0], forme: [3, 4], meubles: [['evier', 0.5, 0.3], ['meubleBas80', 1.3, 0.3], ['plaque', 2.1, 0.3]] },
        { id: 'sdb', nom: 'Salle de bains', au: [7.8, 0], forme: [1.9, 2.1], meubles: [['doucheItalienne', 1.25, 1.6, 180], ['ll', 0.35, 1.3, 270]] },
      ],
      baies: [{ type: 'door', seg: [0, 2.6, 0, 3.43] }, { type: 'door', seg: [4.65, 2.8, 4.65, 3.63] }, { type: 'door', seg: [7.75, 0.2, 7.75, 0.93] }],
    });
    expect(r.rapport.join(' ')).toMatch(/Lave-linge : trop près de la douche/);
    expect(r.plan.fixtures.filter((x) => x.kind === 'prise20').map((x) => x.usage).sort()).toEqual(['FO', 'LV']);
  });

  // Sèche-linge, lave-linge, lave-vaisselle, four et plaque contre une porte-fenêtre.
  it.each([348, 936, 612, 846, 978])('pièce tirée au hasard nº %i : aucune prise ne mord sur la baie', (g) => {
    expect(auHasard(g).filter((f) => f.code === 'baie')).toEqual([]);
  });
});

describe('restes du carnet', () => {
  it('une RJ45 qui manque ne va jamais en salle de bains', () => {
    const p = planDuBanc(seule('Salle de bains', [['lavabo', 2, 0.25]]));
    const parts = roomParts(p.walls, p.rooms as never);
    const rooms = roomInputsOf(p.rooms as never, parts).map((r) => ({ ...r, interieur: { x: 2, z: 2 } }));
    const ctx = { rooms, walls: p.walls, openings: p.openings, objects: p.objects as never, fixtures: [], id: (k: string) => k };
    expect(corrigerConstat({ type: 'poser', kind: 'rj45', label: '' }, undefined, ctx)).toBeNull();
    // La même pièce, chambre : elle y va.
    expect(corrigerConstat({ type: 'poser', kind: 'rj45', label: '' }, undefined, { ...ctx, rooms: rooms.map((r) => ({ ...r, name: 'Chambre' })) })?.fixtures).toHaveLength(1);
  });

  it('le lavabo et la douche d’à côté ne font pas de volume à travers la cloison', () => {
    const p = planDuBanc({
      nom: 'x',
      pieces: [
        { id: 'sde', nom: 'Salle d’eau', au: [0, 0], forme: [2, 2], meubles: [['douche', 1.55, 0.5]] },
        { id: 'cha', nom: 'Chambre', au: [2.1, 0], forme: [3, 3] },
      ],
      baies: [],
    });
    const entrees = roomInputsOf(p.rooms as never, roomParts(p.walls, p.rooms as never), p.objects as never);
    // À vingt centimètres du bac, mais du côté de la chambre.
    const chambre = entrees.find((r) => r.id === 'cha')!;
    const w = p.walls.find((x) => chambre.wallIds.includes(x.id) && Math.abs(x.a.x - 2.05) < 0.1 && Math.abs(x.b.x - 2.05) < 0.1)!;
    const juge = (side: 1 | -1) => {
      const f = [{ id: 'f', kind: 'prise', wallId: w.id, along: Math.abs(w.a.z - 0.5), height: 0.25, side }] as Fixture[];
      const lieu = fixturePlacement(f, p.walls, entrees);
      return [lieu.get('f'), checkElectrical(entrees, f, wallToRooms(entrees), lieu, undefined, undefined, [], { walls: p.walls, openings: [] }).some((i) => /volume/i.test(i.message))];
    };
    expect([juge(1), juge(-1)]).toEqual(expect.arrayContaining([['cha', false], ['sde', true]]));
    expect(meublesDeLaPiece(p.objects as never, entrees.find((r) => r.id === 'cha')!, entrees)).toEqual([]);
  });

  /** Un salon à trois commandes sur une lampe, et un cellier à interrupteur simple sur le même circuit. */
  const fx = (id: string, kind: Fixture['kind'], along: number): Fixture => ({ id, kind, wallId: 'w', along, height: 1.1, side: 1 });
  const murales = [fx('v1', 'va', 0.5), fx('v2', 'va', 2), fx('v3', 'va', 3), fx('s1', 'inter', 4)];
  const plafond = [
    { id: 'l1', kind: 'dcl', roomId: 'a', at: { x: 1, z: 1 }, commands: ['v1', 'v2', 'v3'] },
    { id: 'l2', kind: 'dcl', roomId: 'a', at: { x: 2, z: 1 }, commands: ['s1'] },
  ] as never;
  const circuit = planCircuits(murales, () => 'Salon', () => false, () => 'a', plafond, () => 'Salon', 1, 30).find((c) => c.nature === 'eclairage')!;

  it('trois commandes pour une lampe : celle du milieu est un permutateur, quatre fils', () => {
    expect(circuit.rangsVaEtVient).toEqual({ v1: 0, v2: 1, v3: 2 });
    const parle = multiWire(circuit, murales, 'C1').runs.find((r) => /permutateur/.test(r.titre));
    expect(parle?.wires.map((w) => w.role)).toEqual(['navette', 'navette', 'navette', 'navette']);
    // Dix mètres par départ : deux navettes aux bouts, quatre au milieu, soit quatre-vingts mètres.
    const troncons = ['v1', 'v2', 'v3', 's1'].map((id) => ({ id, role: 'commande' as const, conduit: 10, cable: 10 })).concat(['l1', 'l2'].map((id) => ({ id, role: 'lumiere' as never, conduit: 10, cable: 10 })));
    const metre = new Map([[circuit.id, { conduit: 60, cable: 60, runs: 6, troncons }]]);
    const lignes = pullSchedule([circuit], metre, undefined, murales);
    const navettes = JSON.stringify(buyingList(lignes, murales, plafond)).match(/Navette[^}]*/g)?.join(' ') ?? '';
    expect(navettes).toMatch(/80 m/);
  });

  it('un circuit qui mêle simples et va-et-vient montre aussi le fil du simple', () => {
    const blocs = multiWire(circuit, murales, 'C1').runs;
    expect(blocs.find((r) => /simple/.test(r.titre))?.wires.map((w) => w.role)).toEqual(['phase', 'retour']);
  });
});
