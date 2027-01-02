/**
 * TOUR 5, ÉLECTRICITÉ — ce que « Normes auto », la fiche de la pièce et le
 * contrôle se disaient de contradictoire, relevé sur de vrais petits plans
 * (studio, cuisine ouverte, maison à étage) montés comme à l'écran.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { completerAuxNormes, corrigerConstat, poserAuxNormes } from '../src/geometry/auto';
import { catalogItem } from '../src/geometry/catalogue';
import { buyingList, pullSchedule } from '../src/geometry/conduits';
import { rjOf, socketsOf } from '../src/geometry/electrical';
import { appartementExemple } from '../src/data/exemple';
import { chargeEnPosant, diagnosticExistant, type DepartExistant } from '../src/geometry/existant';
import { circuitsDesAppareils } from '../src/geometry/fichePiece';
import { filtrerAuNiveau, roomParts } from '../src/geometry/floorplan';
import { constatsDuLogement, listeDuLogement, placerAuxNiveaux } from '../src/geometry/listedulogement';
import {
  checkElectrical,
  exigencesDeLaPiece,
  fixturePlacement,
  logementEntier,
  planCircuits,
  plansDeTravailParMur,
  roomInputsOf,
  wallToRooms,
} from '../src/geometry/nfc15100';
import { multiWire, schemaRows } from '../src/geometry/schema';
import { ancrerElec } from '../src/geometry/viseur';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
/** Un plan vierge, comme après « Dessiner ». */
const neuf = () => {
  st().reset();
  st().commencerAuClavier();
};
const piece = (nom: string, x0: number, z0: number, x1: number, z1: number) =>
  st().addRoomRect({ x: x0, z: z0 }, { x: x1, z: z1 }, nom)!;
const meuble = (cle: string, x: number, z: number) => st().addObject(catalogItem(cle)!, x, z);
/** Le mur d'une pièce du côté demandé. */
const mur = (roomId: string, cote: 'n' | 's' | 'o' | 'e') => {
  const p = roomParts(st().walls, st().rooms).find((q) => q.roomId === roomId)!;
  const vers = { n: [0, -1], s: [0, 1], o: [-1, 0], e: [1, 0] }[cote];
  const rang = (w: { a: { x: number; z: number }; b: { x: number; z: number } }) =>
    (w.a.x + w.b.x) * vers[0] + (w.a.z + w.b.z) * vers[1];
  return [...p.walls].sort((a, b) => rang(b) - rang(a))[0];
};
const circuits = () => {
  const s = st();
  return listeDuLogement(s.walls, s.rooms, s.fixtures, s.ceiling, s.openings, s.objects).liste.circuits;
};
const porte = (roomId: string, cote: 'n' | 's' | 'o' | 'e') => st().addOpening(mur(roomId, cote).id, 'door');

let rang = 0;
const id = (prefixe: string) => `${prefixe}-auto-${++rang}`;
/** L'appui sur « Normes auto » au niveau affiché, tel que l'écran le fait (`poserNormes`). */
const normesAuto = (niveau = 0) => {
  const s = st();
  const x = filtrerAuNiveau(
    { walls: s.walls, openings: s.openings, rooms: s.rooms, fixtures: s.fixtures, photos: [], objects: s.objects, ceiling: s.ceiling },
    niveau,
  );
  const parts = roomParts(x.walls, x.rooms);
  const entrees = roomInputsOf(x.rooms.map((r) => ({ ...r, name: r.name ?? '' })), parts);
  const rooms = entrees.map((r) => ({ ...r, interieur: parts.find((p) => p.roomId === r.id)!.labelAt }));
  const plan = { rooms, walls: x.walls, openings: x.openings, objects: x.objects, id };
  const pose = poserAuxNormes({
    ...plan,
    fixtures: x.fixtures,
    ceiling: x.ceiling,
    placement: fixturePlacement(x.fixtures, x.walls, entrees),
  });
  const plansDeTravail = plansDeTravailParMur(x.walls, x.rooms, x.objects);
  const suite = completerAuxNormes(
    { ...plan, fixtures: [...x.fixtures, ...pose.fixtures], ceiling: [...x.ceiling, ...pose.ceiling] },
    (fx, cl) =>
      checkElectrical(
        entrees,
        fx,
        wallToRooms(entrees),
        fixturePlacement(fx, x.walls, entrees),
        undefined,
        plansDeTravail,
        cl,
        { walls: x.walls, openings: x.openings },
        logementEntier(
          s.rooms,
          [...s.fixtures.filter((f) => !fx.some((y) => y.id === f.id)), ...fx],
          [...s.ceiling.filter((c) => !cl.some((y) => y.id === c.id)), ...cl],
        ),
      ),
  );
  st().poserDAuto(
    [...pose.fixtures, ...suite.fixtures],
    [...pose.ceiling, ...suite.ceiling],
    [...pose.liens, ...suite.liens],
  );
  return pose.fixtures.length + suite.fixtures.length + pose.ceiling.length + suite.ceiling.length;
};
const constats = () => constatsDuLogement(st());
const alertes = () => constats().filter((i) => i.severity === 'alerte').map((i) => i.message);
/** Ce que porte chaque pièce : son nom, puis combien de chaque appareil. */
const enPlace = () => {
  const s = st();
  const { placement } = placerAuxNiveaux(s.walls, s.rooms, s.fixtures, s.objects);
  return s.fixtures.map((f) => ({ ...f, piece: s.rooms.find((r) => r.id === placement.get(f.id))?.name }));
};

describe('La fiche de la pièce pose le bon circuit', () => {
  const cuisine = () => {
    neuf();
    const r = piece('Cuisine', 0, 0, 4, 3);
    meuble('plaque', 1, 0.35);
    meuble('fourBas', 1.7, 0.35);
    meuble('lv', 2.4, 0.35);
    return r;
  };
  const conseils = () => {
    const s = st();
    return circuitsDesAppareils(s.objects, s.walls, s.fixtures, s.walls);
  };
  /** Le geste « Poser » de la fiche : voir `poserLesCircuits`. */
  const poser = (quels: ReturnType<typeof conseils>) => {
    const s = st();
    const { fixtures } = ancrerElec(
      quels.map((k) => ({ kind: k.kind, usage: k.usage, wallId: k.pose!.wallId, along: k.pose!.along, height: k.pose!.height, x: 0, y: 0, z: 0 })),
      s.walls,
      roomParts(s.walls, s.rooms).map((p) => ({ id: p.roomId, outline: p.surface?.pts })),
    );
    s.poserDAuto(fixtures, []);
  };

  it('la plaque part en 6 mm² sous 32 A, les machines portent leur nom', () => {
    cuisine();
    poser(conseils());
    const c = circuits();
    expect(c.find((x) => x.nature === 'cuisson')).toMatchObject({ section: 6, breaker: 32 });
    expect(c.some((x) => /Sorties de câble/.test(x.label))).toBe(false);
    expect(c.filter((x) => x.nature === 'specialise').map((x) => x.label.split(' — ')[0]).sort()).toEqual(['Four', 'Lave-vaisselle']);
    expect(conseils().every((k) => k.deja)).toBe(true);
  });

  it('la prise du lave-vaisselle ne sert pas le four ; un socle 32 A sert la plaque', () => {
    const r = cuisine();
    poser(conseils().filter((k) => k.appareil === 'Lave-vaisselle'));
    expect(conseils().filter((k) => k.deja).map((k) => k.appareil)).toEqual(['Lave-vaisselle']);
    st().addFixture('prise32', mur(r, 'n').id, 1);
    expect(conseils().find((k) => k.appareil === 'Plaque de cuisson')!.deja).toBe(true);
  });

  it('un ancien plan sans sigle reste servi', () => {
    cuisine();
    poser(conseils().filter((k) => k.usage === 'FO').map(({ usage: _, ...k }) => k));
    expect(conseils().find((k) => k.usage === 'FO')!.deja).toBe(true);
  });
});

describe('« Normes auto » ne pose rien que son propre contrôle interdit', () => {
  it.each([
    ['Salle d’eau', 2.2],
    ['WC', 1.5],
  ])('le tableau évite la pièce %s, même créée la première', (nom, l) => {
    neuf();
    const eau = piece(nom, 0, 0, l, 1.9);
    const sejour = piece('Séjour', l, 0, 7, 4);
    porte(eau, 'e');
    porte(sejour, 'e');
    normesAuto();
    expect(enPlace().filter((f) => f.kind === 'tableau').map((f) => f.piece)).toEqual(['Séjour']);
    expect(alertes()).toEqual([]);
  });

  it('une salle d’eau seule ne reçoit pas de tableau, et le contrôle le réclame toujours', () => {
    neuf();
    porte(piece('Salle d’eau', 0, 0, 2.2, 1.9), 's');
    normesAuto();
    expect(st().fixtures.some((f) => f.kind === 'tableau')).toBe(false);
    expect(alertes().join()).toMatch(/Aucun tableau/);
  });
});

describe('Le lave-linge à côté de la douche', () => {
  /** Une douche dans l'angle, un lave-linge contre elle, une cuisine à côté. */
  const logement = (x: number, z: number, l = 2.4, prof = 2.2) => {
    neuf();
    const eau = piece('Salle d’eau', 0, 0, l, prof);
    const cuisine = piece('Cuisine', l, 0, 7, 4);
    porte(eau, 'e');
    porte(cuisine, 'e');
    meuble('douche', 0.5, 0.5);
    meuble('ll', x, z);
  };
  const siennes = () => enPlace().filter((f) => f.kind === 'prise20' && f.usage === 'LL');

  it.each([
    [1.35, 0.35],
    [1.5, 0.35],
    [0.35, 1.35],
  ])('sa 20 A se décale hors des volumes (%s ; %s)', (x, z) => {
    logement(x, z);
    normesAuto();
    expect(siennes()).toHaveLength(1);
    expect(alertes().filter((m) => /interdit/.test(m))).toEqual([]);
    expect(normesAuto()).toBe(0);
  });

  it('sans place au sec, elle n’est pas posée et le contrôle la réclame', () => {
    logement(0.5, 1.28, 1.45, 1.66);
    normesAuto();
    expect(siennes()).toEqual([]);
    expect(alertes()).toEqual(expect.arrayContaining([expect.stringMatching(/2 circuits spécialisés sur 3/)]));
    expect(alertes().filter((m) => /interdit/.test(m))).toEqual([]);
    expect(normesAuto()).toBe(0);
  });

  it('la fiche de la pièce suit la même règle', () => {
    logement(1.35, 0.35);
    const conseil = () => {
      const s = st();
      return circuitsDesAppareils(s.objects, s.walls, s.fixtures, s.walls).find((k) => k.usage === 'LL')!;
    };
    expect(conseil().pose!.along).toBeGreaterThan(1.55);
    logement(0.5, 1.28, 1.45, 1.66);
    expect(conseil()).toMatchObject({ pose: null, tropPresDeLEau: true });
  });

  it('« Poser l’interrupteur » ne le met pas à une main de la douche', () => {
    neuf();
    const eau = piece('Salle d’eau', 0, 0, 3.8, 2.5);
    porte(eau, 'n');
    // Côté poignée, passé la porte : la place où l'interrupteur va d'habitude.
    meuble('douche', 3.3, 0.5);
    const s = st();
    const parts = roomParts(s.walls, s.rooms);
    const res = corrigerConstat({ type: 'poser', kind: 'inter', label: '' }, eau, {
      rooms: roomInputsOf(s.rooms, parts).map((r) => ({ ...r, interieur: parts[0].labelAt })),
      walls: s.walls,
      openings: s.openings,
      objects: s.objects,
      fixtures: [],
      id,
    })!;
    s.poserDAuto(res.fixtures, []);
    expect(alertes().filter((m) => /interdit/.test(m))).toEqual([]);
  });
});

describe('La cuisine ouverte garde ses six socles, en plus de ceux du séjour', () => {
  it('le séjour se compte sans les 8 m² de cuisine, les RJ45 ne changent pas', () => {
    const socles = (m2: number) => exigencesDeLaPiece('sejour', m2, true).socles - 6;
    expect([12, 20, 28, 32, 36, 60].map(socles)).toEqual([5, 5, 5, 6, 7, 7]);
    expect(exigencesDeLaPiece('sejour', 30, true)).toMatchObject({ rj45: 2, surPlan: 4 });
    // La règle dit les nombres de cette pièce, en deux lignes.
    expect(exigencesDeLaPiece('sejour', 31, true).regle).toBe('Séjour : 6 socles, 2 RJ45. Cuisine ouverte : 6, dont 4 au plan de travail.');
    // Un séjour sans cuisine, ou une cuisine fermée, gardent leur compte.
    expect(exigencesDeLaPiece('sejour', 30, false).socles).toBe(7);
    expect(exigencesDeLaPiece('cuisine', 12, false).socles).toBe(6);
  });

  it('l’exemple reste conforme', () => {
    neuf();
    useScanStore.setState(appartementExemple() as never);
    expect(alertes()).toEqual([]);
  });

  /** Un studio meublé : évier, plaque, meuble bas, réfrigérateur et lit. */
  it.each([
    [3.5, 3.5],
    [4.5, 5],
    [6, 5.4],
  ])('« Normes auto » va jusqu’au compte sans entasser (%s × %s)', (l, p) => {
    neuf();
    const sejour = piece('Séjour-cuisine', 0, 0, l, p);
    const eau = piece('Salle d’eau', l, 0, l + 1.5, 1.8);
    st().addOpening(mur(sejour, 'n').id, 'window');
    porte(sejour, 's');
    porte(eau, 'o');
    meuble('evier', 0.5, 0.35);
    meuble('plaque', 0.5, 1.2);
    meuble('meubleBas120', 0.4, 2.2);
    meuble('frigo', 0.4, 3.1);
    meuble('lit140', l - 1, p - 1);
    normesAuto();
    expect(alertes()).toEqual([]);
    const socles = enPlace().filter((f) => f.piece === 'Séjour-cuisine' && !f.usage && socketsOf(f.kind) > 0);
    const aire = roomParts(st().walls, st().rooms).find((x) => x.roomId === sejour)!.surface!.area;
    // Des socles, pas des plaques : une double en compte deux. Un studio meublé peut en demander un de plus.
    const compte = socles.reduce((n, f) => n + socketsOf(f.kind), 0);
    const du = exigencesDeLaPiece('sejour', aire, true).socles;
    expect(compte).toBeGreaterThanOrEqual(du);
    expect(compte).toBeLessThanOrEqual(du + 2);
    // Jamais deux socles du séjour à moins de 30 cm l'un de l'autre.
    const bas = socles.filter((f) => f.height < 0.9);
    for (const a of bas)
      for (const b of bas)
        if (a !== b && a.wallId === b.wallId) expect(Math.abs(a.along - b.along)).toBeGreaterThan(0.29);
    expect(normesAuto()).toBe(0);
  });
});

describe('Une caméra n’éclaire pas, un détecteur de présence commande', () => {
  const chambre = () => {
    neuf();
    const r = piece('Chambre', 0, 0, 4, 3);
    porte(r, 's');
    return r;
  };
  const eclairage = () => circuits().filter((c) => c.nature === 'eclairage');

  it.each(['camera', 'detecteur', 'vmc', 'daaf'] as const)('%s : la chambre reste sans point lumineux', (kind) => {
    const r = chambre();
    st().addCeiling(kind, r, { x: 2, z: 1.5 });
    expect(alertes()).toContain('Chambre : aucun point lumineux');
    normesAuto();
    expect(alertes()).not.toContain('Chambre : aucun point lumineux');
    // Et pas l'un sur l'autre au centre de la pièce.
    const lampe = st().ceiling.find((c) => c.kind === 'dcl')!;
    const autre = st().ceiling.find((c) => c.kind === kind)!;
    expect(Math.hypot(lampe.at.x - autre.at.x, lampe.at.z - autre.at.z)).toBeGreaterThan(0.4);
    expect(normesAuto()).toBe(0);
  });

  it('la caméra n’est pas sur le circuit 230 V de l’éclairage, et le contrôle la rappelle', () => {
    const r = chambre();
    st().addCeiling('dcl', r, { x: 2, z: 1.5 });
    const cam = st().addCeiling('camera', r, { x: 1, z: 1 });
    expect(circuits().flatMap((c) => c.ceilingIds ?? [])).not.toContain(cam);
    expect(eclairage().map((c) => c.points)).toEqual([1]);
    expect(constats().map((i) => i.message)).toContain('Caméra : alimentation non comptée, à prévoir');
  });

  it('le détecteur vaut interrupteur : câblé avec sa lampe, sans compter dans les huit points', () => {
    const r = chambre();
    const lampe = st().addCeiling('dcl', r, { x: 2, z: 1.5 });
    const det = st().addCeiling('detecteur', r, { x: 1, z: 1 });
    expect(constats().map((i) => i.message)).not.toContain('Chambre : point lumineux sans commande');
    expect(eclairage()).toHaveLength(1);
    expect(eclairage()[0].points).toBe(1);
    expect([...eclairage()[0].ceilingIds!].sort()).toEqual([lampe, det].sort());
    normesAuto();
    expect(st().fixtures.some((f) => f.kind === 'inter')).toBe(false);
  });
});

describe('Les prises RJ45 : deux au séjour, une par autre pièce, et pas une de plus', () => {
  const rj = (nom: string) => enPlace().filter((f) => f.piece === nom).reduce((n, f) => n + rjOf(f.kind), 0);
  /** Un séjour en bas, deux chambres au-dessus, au même endroit. */
  const maison = () => {
    neuf();
    porte(piece('Séjour', 0, 0, 7, 4), 's');
    st().allerAuNiveau(1);
    porte(piece('Chambre 1', 0, 0, 3.5, 4), 's');
    porte(piece('Chambre 2', 3.5, 0, 7, 4), 's');
  };

  it.each([[[0, 1]], [[1, 0]]])('maison à étage, « Normes auto » dans l’ordre %s', (ordre) => {
    maison();
    for (const n of ordre) normesAuto(n);
    expect([rj('Séjour'), rj('Chambre 1'), rj('Chambre 2')]).toEqual([2, 1, 1]);
    expect(alertes()).toEqual([]);
    expect(normesAuto(0) + normesAuto(1)).toBe(0);
  });

  it('un studio garde ses deux prises, et le bouton pour les poser', () => {
    neuf();
    porte(piece('Séjour', 0, 0, 5, 4), 's');
    normesAuto();
    expect(rj('Séjour')).toBe(2);
  });

  it('l’exemple a les siennes sous des plaques combinées : aucune à ajouter', () => {
    neuf();
    useScanStore.setState(appartementExemple() as never);
    const total = () => st().fixtures.reduce((n, f) => n + rjOf(f.kind), 0);
    const avant = total();
    normesAuto();
    expect(total()).toBe(avant);
  });
});

describe('Un va-et-vient ne met pas tout son circuit en navettes', () => {
  const mural = (i: string, kind: string) => ({ id: i, kind, wallId: 'w', along: 1, height: 1.1, side: 1 }) as never;
  const dcl = (i: string, commands: string[]) => ({ id: i, kind: 'dcl', roomId: 'p', at: { x: 0, z: 0 }, commands }) as never;
  /** Mètres de fil par rôle, chaque départ mesurant 10 m. */
  const fil = (fixtures: never[], plafond: never[]) => {
    const liste = planCircuits(fixtures, () => 'p', () => false, () => 'Pièce', plafond);
    const metre = new Map(
      liste.map((c) => {
        const troncons = [
          ...c.fixtureIds.map((i) => ({ id: i, conduit: 10, cable: 10, role: 'commande' as const })),
          ...(c.ceilingIds ?? []).map((i) => ({ id: i, conduit: 10, cable: 10, role: 'lumiere' as const })),
        ];
        return [c.id, { conduit: 10 * troncons.length, cable: 10 * troncons.length, runs: troncons.length, troncons }];
      }),
    );
    const achats = buyingList(pullSchedule(liste, metre, undefined, fixtures), fixtures, plafond);
    const m = (role: string) => Number(/^(\d+) m/.exec(achats.find((l) => l.code === `fil-1.5-${role}`)?.note ?? '0 m')?.[1]);
    return { phase: m('phase'), navette: m('navette'), retour: m('retour') };
  };

  it('quatre interrupteurs simples et un va-et-vient : navettes aux deux seules commandes du va-et-vient', () => {
    const inters = ['i1', 'i2', 'i3', 'i4'];
    const f = [...inters.map((i) => mural(i, 'inter')), mural('v1', 'va'), mural('v2', 'va')];
    const c = [...inters.map((i) => dcl(`d-${i}`, [i])), dcl('d-va', ['v1', 'v2'])];
    // Phase : quatre simples + la première du va-et-vient. Retour : quatre
    // simples + la seconde, et les cinq lampes.
    expect(fil(f, c)).toEqual({ phase: 50, navette: 40, retour: 100 });
  });

  it('deux va-et-vient : la phase monte à la première commande de CHACUN', () => {
    const f = ['a1', 'a2', 'b1', 'b2'].map((i) => mural(i, 'va'));
    expect(fil(f, [dcl('da', ['a1', 'a2']), dcl('db', ['b1', 'b2'])])).toEqual({ phase: 20, navette: 80, retour: 40 });
  });

  it('deux interrupteurs reliés au même point font un va-et-vient, sans toucher au voisin', () => {
    const f = ['x', 'y', 'z'].map((i) => mural(i, 'inter'));
    expect(fil(f, [dcl('d1', ['x', 'y']), dcl('d2', ['z'])])).toEqual({ phase: 20, navette: 40, retour: 40 });
  });
});

describe('La prise commandée est un point lumineux', () => {
  /** Un salon : une prise simple, une prise commandée par `it`, un plafonnier et son interrupteur. */
  const salon = () => {
    neuf();
    const r = piece('Séjour', 0, 0, 5, 4);
    porte(r, 's');
    const o = mur(r, 'o').id;
    st().addFixture('tableau', mur(r, 'e').id, 1);
    const libre = st().addFixture('prise', o, 0.6)!;
    const com = st().addFixture('prise', o, 1.4)!;
    const itPrise = st().addFixture('inter', o, 2.2)!;
    const itLampe = st().addFixture('inter', o, 3)!;
    const lampe = st().addCeiling('dcl', r, { x: 2, z: 1.5 })!;
    st().toggleCeilingCommand(lampe, itLampe);
    return { r, o, libre, com, itPrise };
  };
  const documents = () => {
    const s = st();
    const l = listeDuLogement(s.walls, s.rooms, s.fixtures, s.ceiling, s.openings, s.objects);
    return { ...l, unifilaire: schemaRows(l.liste.circuits, [], s.fixtures, s.ceiling) };
  };
  const de = (i: string) => circuits().filter((c) => c.fixtureIds.includes(i));

  it('reliée, elle passe au circuit de son interrupteur, comptée une fois ; déliée, elle revient', () => {
    const { libre, com, itPrise } = salon();
    const avant = circuits();
    expect(st().lierElements(com, itPrise)).toBe(true);
    expect(de(com)).toHaveLength(1);
    expect(de(com)[0]).toMatchObject({ nature: 'eclairage', breaker: 16, points: 2 });
    expect(de(com)[0].fixtureIds).toContain(itPrise);
    expect(de(libre)[0]).toMatchObject({ nature: 'prises', points: 1 });
    // L'interrupteur supprimé : plus rien ne la commande.
    st().removeFixture(itPrise);
    expect(de(com)[0].nature).toBe('prises');
    expect(avant.find((c) => c.fixtureIds.includes(com))!.nature).toBe('prises');
  });

  it('l’unifilaire, les fils et la gaine suivent', () => {
    const { com, itPrise } = salon();
    st().lierElements(com, itPrise);
    const { liste, pull, unifilaire } = documents();
    const c = liste.circuits.find((x) => x.fixtureIds.includes(com))!;
    expect(unifilaire.find((l) => l.circuitId === c.id)!.points).toContain('1 × prise 16 A commandée');
    // Neutre, terre et retour : la phase reste à l'interrupteur, et la gaine
    // vient du tableau, pas de la prise voisine.
    const t = pull.find((p) => p.circuitId === c.id)!.troncons.find((x) => x.id === com)!;
    expect(t.role).toBe('lumiere');
    const blocs = multiWire(c, st().fixtures, 'C1').runs;
    expect(blocs.map((b) => b.titre)).toEqual(['Vers la commande', 'Vers le point lumineux']);
  });

  it('deux prises voisines commandées par deux interrupteurs ne se pontent pas', () => {
    const { com, itPrise, o } = salon();
    const com2 = st().addFixture('prise', o, 1.7)!;
    const it2 = st().addFixture('inter', o, 2.5)!;
    st().lierElements(com, itPrise);
    st().lierElements(com2, it2);
    const t = documents().pull.flatMap((p) => p.troncons).filter((x) => [com, com2].includes(x.id));
    expect(t.every((x) => x.conduit > 2)).toBe(true);
  });

  it('l’interrupteur général ne fait pas d’une prise un point lumineux', () => {
    const { com, o } = salon();
    const ig = st().addFixture('interGeneral', o, 2.6)!;
    useScanStore.setState({ fixtures: st().fixtures.map((f) => (f.id === com ? { ...f, commands: [ig] } : f)) });
    expect(de(com)[0].nature).toBe('prises');
  });
});

describe('Au tableau existant, un contacteur ou un télérupteur n’est pas un circuit', () => {
  const tableau = (n: number): DepartExistant[] => [
    { id: 'ag', organe: 'agcp', calibre: 45 },
    { id: 'id', organe: 'differentiel', calibre: 40, sensibilite: 30, typeDiff: 'A' },
    ...Array.from({ length: n }, (_, k) => ({
      id: `d${k}`, organe: 'disjoncteur' as const, calibre: 16, usage: `Prises ${k}`, sousDifferentiel: 'id',
    })),
    { id: 'ct', organe: 'contacteur', calibre: 25, usage: 'Chauffe-eau', sousDifferentiel: 'id' },
    { id: 'tl', organe: 'telerupteur', calibre: 16, sousDifferentiel: 'id' },
  ];
  const charge = (n: number) => diagnosticExistant(tableau(n)).find((c) => c.id === 'charge-id')?.titre;

  it('huit disjoncteurs et leurs auxiliaires : rien à redire ; neuf : neuf circuits', () => {
    expect(charge(8)).toBeUndefined();
    expect(charge(9)).toBe('9 circuits sous un même différentiel (huit au plus)');
  });

  it('poser un télérupteur au bout de huit circuits ne dit pas « neuf circuits »', () => {
    const t = tableau(8).slice(0, -1);
    const place = { rangees: 1, parRangee: 18 };
    expect(chargeEnPosant(t, place, { organe: 'telerupteur', calibre: 16 })?.circuits).toBe(8);
    expect(chargeEnPosant(t, place, { organe: 'disjoncteur', calibre: 16 })?.circuits).toBe(9);
  });
});

describe('La boîte de la prise 32 A', () => {
  const f = (i: string, kind: string) => ({ id: i, kind, wallId: 'w', along: 1, height: 0.25, side: 1 }) as never;
  const boites = (l: never[]) =>
    buyingList([], l).filter((x) => x.code?.startsWith('boite-encastrement')).map((x) => [x.label, x.quantity]);

  it('elle a sa boîte Ø 85, les autres gardent leur Ø 67', () => {
    expect(boites([f('a', 'prise'), f('b', 'inter'), f('c', 'prise32')])).toEqual([
      ['Boîte d’encastrement Ø 67 mm', 2],
      ['Boîte d’encastrement Ø 85 mm', 1],
    ]);
    expect(boites([f('a', 'prise')])).toEqual([['Boîte d’encastrement Ø 67 mm', 1]]);
  });
});
