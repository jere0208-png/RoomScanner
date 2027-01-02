/**
 * UN LOGEMENT SANS CUISINE EN TROUVE UNE — hésitation du débutant (01/01/2027) :
 * « Studio » proposait une cuisine complète, « Pièce principale » non, alors que
 * l'app range ce nom parmi les siens pour dire la même chose. Et un « Séjour »
 * seul n'en parlait jamais.
 *
 * Le studio la met dans chaque idée. Le séjour, lui, garde ses idées, et en
 * propose AUSSI avec une cuisine : la cuisine fermée n'est peut-être pas encore
 * dessinée.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
import type { ObjectData } from 'react-native-room-scan';
import { roomParts } from '../src/geometry/floorplan';
import { proposerMeubles, type IdeeDeMeubles } from '../src/geometry/ideesDeMeubles';
import { lirePieceAVivre, type PlanAMeubler } from '../src/geometry/pieceAVivre';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
/** Le deux-pièces tout prêt, vidé ; sa grande pièce porte ce nom. */
const idees = (cle: 'studio' | 't2' | 't3', nom: string, plus: Partial<PlanAMeubler> & { chambre?: string } = {}) => {
  st().reset();
  st().ouvrirLogement(cle);
  const s = st();
  const id = s.rooms.find((r) => /cuisine/i.test(r.name))!.id;
  const rooms = s.rooms.map((r) => (r.id === id ? { ...r, name: nom, kind: null } : plus.chambre && r.name === 'Chambre' ? { ...r, name: plus.chambre, kind: null } : r));
  const plan: PlanAMeubler = { walls: s.walls, openings: s.openings, rooms, parts: roomParts(s.walls, rooms), objects: [], ...plus };
  return proposerMeubles(lirePieceAVivre(plan, id)!.piece);
};
const complete = (i: IdeeDeMeubles) => [/^frigo/, /^evier/, /^plaque/].every((k) => i.poses.some((m) => k.test(m.cle)));

it.each(['Pièce principale', 'pièce principale', 'Piece principale', 'Studio', 'Pièce de vie', 'Loft'])('« %s » : chaque idée a sa cuisine complète', (nom) => {
  const les = idees('studio', nom);
  expect(les.length).toBeGreaterThan(2);
  expect(les.filter((i) => !complete(i)).map((i) => i.nom)).toEqual([]);
});

describe.each(['studio', 't2', 't3'] as const)('%s sans cuisine', (cle) => {
  it.each(['Séjour', 'Salon', 'Salle à manger'])('« %s » : ses idées, et aussi avec une cuisine, qui le dit', (nom) => {
    const les = idees(cle, nom);
    const avec = les.filter(complete);
    expect(avec.length).toBeGreaterThan(0);
    expect(avec.length).toBeLessThan(les.length);
    // La première reste celle d'un séjour : on n'impose rien.
    expect(complete(les[0])).toBe(false);
    for (const i of les) expect([i.nom, /cuisine/i.test(i.nom)]).toEqual([i.nom, complete(i)]);
    expect(new Set(les.map((i) => i.id)).size).toBe(les.length);
  });
});

it('une cuisine ailleurs, même à un autre étage, ou déjà une plaque dans une autre pièce : pas de seconde cuisine', () => {
  const sans = (les: IdeeDeMeubles[]) => expect(les.filter((i) => i.poses.some((m) => /^(evier|plaque|frigo)/.test(m.cle)))).toEqual([]);
  sans(idees('t2', 'Séjour', { chambre: 'Cuisine' }));
  sans(idees('t2', 'Pièce principale', { chambre: 'Cuisine' }));
  sans(idees('t2', 'Séjour', { cuisineAuxAutresEtages: true }));
  sans(idees('t2', 'Pièce principale', { cuisineAuxAutresEtages: true }));
  st().reset(); st().ouvrirLogement('t2');
  const ch = roomParts(st().walls, st().rooms).find((p) => p.roomId === st().rooms.find((r) => r.name === 'Chambre')!.id)!.surface!.pts;
  const c = { x: ch.reduce((a, p) => a + p.x, 0) / ch.length, z: ch.reduce((a, p) => a + p.z, 0) / ch.length };
  sans(idees('t2', 'Séjour', { objects: [{ id: 'p', category: 'stove', width: 0.6, depth: 0.6, height: 0.9, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, c.x, 0.45, c.z, 1] } as ObjectData] }));
});

it('une chambre, un bureau, une entrée n’en reçoivent pas', () => {
  for (const nom of ['Chambre 2', 'Bureau', 'Entrée']) expect(idees('t2', nom).filter(complete)).toEqual([]);
});
