// ESSAI SEULEMENT, jamais fusionné. Tourne sur l'ANCIEN code (761a154) : monte cinq logements, écrit leurs repères d'alors.
import { writeFileSync } from 'fs';
import { pointMarks, circuitMarks } from '../src/geometry/schema';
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

const lire = () => {
  const s = st();
  const plan = { walls: s.walls, openings: s.openings, rooms: s.rooms, objects: s.objects, fixtures: s.fixtures, ceiling: s.ceiling };
  const { liste } = listeDuLogement(plan.walls, plan.rooms, plan.fixtures, plan.ceiling, plan.openings, plan.objects);
  const m = circuitMarks(liste.circuits);
  const sous = new Map(schemaRows(liste.circuits, liste.differentials, plan.fixtures, plan.ceiling).map((r) => [r.mark, r.under]));
  return {
    plan,
    circuits: liste.circuits.map((c) => ({ marque: m.get(c.id), nom: c.label, nature: c.nature, points: [...c.fixtureIds, ...(c.ceilingIds ?? [])], sous: sous.get(m.get(c.id)!) })),
    differentiels: liste.differentials.map((d, i) => `ID${i + 1} ${d.type} ${d.rating} A`),
    appareils: [...pointMarks(liste.circuits)],
  };
};
const etage = (niveau: number, f: () => void) => { useScanStore.setState({ niveauCourant: niveau }); f(); normesAuto(niveau); };
const chauffer = (nom: string, usage: string) => {
  const s = st(); const p = roomParts(s.walls, s.rooms).find((q) => s.rooms.find((r) => r.id === q.roomId)?.name === nom)!; const w = p.walls[0];
  st().poserDAuto([{ id: id('ch'), kind: 'sortieCable', wallId: w.id, along: 0.4, height: 0.2, side: 1, usage } as never], []);
};
it('monte les cinq logements', () => {
  const out: Record<string, unknown> = {};
  st().ouvrirExemple(); out['Appartement d’exemple'] = lire(); void appartementExemple;
  neuf(); piece('Studio', 0, 0, 6, 4); piece('Salle de bain', 6, 0, 8, 4); meuble('plaque', 1, 0.35); normesAuto(); chauffer('Studio', 'CH'); chauffer('Salle de bain', 'SS'); out['Studio 32 m²'] = lire();
  neuf(); piece('Séjour', 0, 0, 5, 4); piece('Cuisine', 5, 0, 8, 4); piece('Chambre', 0, 4, 4, 7); piece('Salle de bain', 4, 4, 6, 7); piece('WC', 6, 4, 8, 7); meuble('plaque', 6, 0.35); meuble('lv', 7, 0.35); normesAuto();
  for (const [p, u] of [['Séjour', 'CH'], ['Chambre', 'CH'], ['Salle de bain', 'SS']]) chauffer(p, u); out['T2 56 m²'] = lire();
  neuf(); piece('Séjour', 0, 0, 6, 5); piece('Cuisine', 6, 0, 10, 5); piece('Chambre 1', 0, 5, 4, 9); piece('Chambre 2', 4, 5, 8, 9); piece('Chambre 3', 8, 5, 12, 9); piece('Salle de bain', 10, 0, 12, 3); piece('WC', 10, 3, 12, 5); piece('Couloir', 0, 9, 12, 10);
  meuble('plaque', 7, 0.35); meuble('fourBas', 8, 0.35); meuble('lv', 9, 0.35); normesAuto();
  for (const [p, u] of [['Séjour', 'CH'], ['Séjour', 'CL'], ['Chambre 1', 'CH'], ['Chambre 2', 'CH'], ['Chambre 3', 'CH'], ['Salle de bain', 'SS'], ['Couloir', 'CU']]) chauffer(p, u); out['T4 108 m²'] = lire();
  neuf(); piece('Séjour', 0, 0, 6, 5); piece('Cuisine', 6, 0, 10, 5); piece('WC', 6, 5, 8, 8); piece('Entrée', 0, 5, 6, 8); piece('Garage', 10, 0, 14, 8); meuble('plaque', 7, 0.35); normesAuto();
  etage(1, () => { piece('Chambre 1', 0, 0, 5, 4); piece('Chambre 2', 5, 0, 10, 4); piece('Salle de bain', 0, 4, 4, 8); piece('Palier', 4, 4, 10, 8); });
  for (const [p, u] of [['Séjour', 'CH'], ['Garage', 'VE'], ['Chambre 1', 'CH'], ['Salle de bain', 'SS']]) chauffer(p, u); out['Maison à étage'] = lire();
  writeFileSync(process.env.PLANS!, JSON.stringify(out));
  for (const [n, l] of Object.entries(out)) console.log(n, (l as { circuits: unknown[] }).circuits.length, 'circuits');
});
