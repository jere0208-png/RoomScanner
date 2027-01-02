/**
 * CE QUE L'APP POSE D'ELLE-MÊME PASSE PAR LA PORTE — défaut 10 du débutant
 * (01/01/2027) : les Idées posaient un fauteuil, et sa fiche disait aussitôt
 * « Ne passe pas par la porte du salon ».
 *
 * Le même juge que la fiche (`passageDuMeuble`), sur toutes les idées de toutes
 * les pièces vides, de la porte étroite à la porte large.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
import { CLES_DES_LOGEMENTS } from '../src/data/logements';
import { roomParts, type WallSeg } from '../src/geometry/floorplan';
import { proposerMeubles } from '../src/geometry/ideesDeMeubles';
import { passageDuMeuble } from '../src/geometry/passage';
import { lirePieceAVivre, poseDeLIdee, type PlanAMeubler } from '../src/geometry/pieceAVivre';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const LOGEMENTS = ['exemple', ...CLES_DES_LOGEMENTS] as const;
const ouvrir = (cle: (typeof LOGEMENTS)[number]) => { st().reset(); if (cle === 'exemple') st().ouvrirExemple(); else st().ouvrirLogement(cle); };
/** Toutes les portes et tous les passages à cette largeur, autour de leur milieu. */
const aLaLargeur = (openings: WallSeg[], l: number) => openings.map((o) => {
  if (o.type !== 'door' && o.type !== 'opening') return o;
  const [dx, dz] = [o.b.x - o.a.x, o.b.z - o.a.z];
  const k = l / Math.hypot(dx, dz) / 2;
  const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
  return { ...o, a: { x: m.x - dx * k, z: m.z - dz * k }, b: { x: m.x + dx * k, z: m.z + dz * k } };
});

const juger = (cle: (typeof LOGEMENTS)[number], l: number) => {
  ouvrir(cle);
  const s = st();
  const plan: PlanAMeubler = { walls: s.walls, openings: aLaLargeur(s.openings, l), rooms: s.rooms, parts: roomParts(s.walls, s.rooms), objects: [] };
  const refuses = new Set<string>();
  const combien: Record<string, number> = {};
  for (const r of s.rooms) {
    const lue = lirePieceAVivre(plan, r.id);
    const idees = lue ? proposerMeubles(lue.piece) : [];
    combien[r.name] = idees.length;
    for (const i of idees) for (const o of poseDeLIdee(plan, lue!, r.id, i).ajouter) if (passageDuMeuble(o, { ...plan, objects: [] })?.ok === false) refuses.add(`${r.name} : ${o.modele}`);
  }
  return { refuses: [...refuses], combien };
};

describe.each(LOGEMENTS)('logement %s', (cle) => {
  it.each([0.63, 0.73, 0.83, 0.93])('portes de %s m : rien que la fiche refuserait, et des idées quand même', (l) => {
    const { refuses, combien } = juger(cle, l);
    if (process.env.VOIR) console.log(cle, l, JSON.stringify(combien), refuses.join(' | '));
    expect(refuses).toEqual([]);
    if (l >= 0.73) expect(Object.entries(combien).filter(([, n]) => n === 0)).toEqual([]);
  });

  it('les meubles d’un logement tout prêt passent aussi', () => {
    ouvrir(cle);
    const s = st();
    expect(s.objects.filter((o) => passageDuMeuble(o, s)?.ok === false).map((o) => o.modele ?? o.category)).toEqual([]);
  });
});
