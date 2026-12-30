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

import { completerAuxNormes, poserAuxNormes } from '../src/geometry/auto';
import { catalogItem } from '../src/geometry/catalogue';
import { circuitsDesAppareils } from '../src/geometry/fichePiece';
import { filtrerAuNiveau, roomParts } from '../src/geometry/floorplan';
import { constatsDuLogement, listeDuLogement, placerAuxNiveaux } from '../src/geometry/listedulogement';
import {
  checkElectrical,
  fixturePlacement,
  logementEntier,
  plansDeTravailParMur,
  roomInputsOf,
  wallToRooms,
} from '../src/geometry/nfc15100';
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
const fenetre = (roomId: string, cote: 'n' | 's' | 'o' | 'e') => st().addOpening(mur(roomId, cote).id, 'window');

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
