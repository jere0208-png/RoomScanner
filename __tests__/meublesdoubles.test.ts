/**
 * UN MEUBLE, UNE FOIS ; DEUX MEUBLES L'UN SUR L'AUTRE, DEUX FOIS.
 *
 * Le tri des doublons ne regardait que le sol : lits superposés, sèche-linge
 * sur le lave-linge, vitrine sur son buffet, un des deux disparaissait du plan.
 * Et le bout de meuble revu restait, chassé à travers le mur.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import type { ObjectData } from 'react-native-room-scan';
import { solDesMurs } from '../src/geometry/floorplan';
import { sansMeublesEnDouble } from '../src/geometry/logique';
import { useScanStore } from '../src/store/scanStore';
import { EMPILES, jugerLesMeubles, pieceMeublee, type Defaut } from '../tools/epreuves/meublesDuScan';
import { hasard } from '../tools/epreuves/scenesDuScan';

const TIRAGES = 40;
type Juge = ReturnType<typeof jugerLesMeubles>;
const juger = (graine: number, pile: Parameters<typeof pieceMeublee>[1], defaut: Defaut): Juge[] =>
  Array.from({ length: TIRAGES }, (_, k) => {
    const piece = pieceMeublee(hasard(graine + k), pile, defaut);
    const plan = useScanStore.getState().planDuReleve(piece.releve);
    return jugerLesMeubles(piece, plan.objetsDuPlan, solDesMurs(plan.walls));
  });
const combien = (juges: Juge[], quoi: keyof Juge) => juges.filter((j) => j[quoi].length > 0).length;

/** Une boîte : sa place au sol, ses cotes, son dessous, son cap en degrés. */
const meuble = (id: string, category: string, [x, z]: [number, number], [width, depth, height]: [number, number, number], base = 0, cap = 0): ObjectData => {
  const [c, s] = [Math.cos((cap * Math.PI) / 180), Math.sin((cap * Math.PI) / 180)];
  return { id, category, confidence: 'high', width, depth, height, transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, base + height / 2, z, 1] } as unknown as ObjectData;
};
const restent = (...o: ObjectData[]) => sansMeublesEnDouble(o).map((x) => x.id).sort().join(' ');

describe('dans des pièces meublées au hasard', () => {
  it.each(Object.entries(EMPILES))('%s : les deux restent', (nom, pile) => {
    const juges = juger(8_200_000 + 1000 * Object.keys(EMPILES).indexOf(nom), pile, 'rien');
    // Un buffet de la même taille, tiré tout contre, peut encore être pris pour l'autre : un sur cent.
    expect(combien(juges, 'perdus')).toBeLessThanOrEqual(1);
    expect(combien(juges, 'emmeles')).toBe(0);
  });
  it('un bout de meuble revu ne fait plus un meuble de plus', () => {
    const juges = juger(8_300_000, null, 'un bout revu');
    expect(combien(juges, 'perdus')).toBe(0);
    expect(combien(juges, 'enTrop')).toBeLessThanOrEqual(0.3 * TIRAGES);
  });
  it('rien de changé sans défaut, ni pour le meuble vu deux fois', () => {
    expect(juger(8_400_000, null, 'rien').flatMap((j) => [...j.perdus, ...j.enTrop, ...j.emmeles])).toEqual([]);
    const deux = juger(8_500_000, null, 'vu deux fois');
    expect(combien(deux, 'perdus') + combien(deux, 'enTrop')).toBeLessThanOrEqual(2);
  });
});

describe('les voisins du cas', () => {
  const armoire = meuble('grand', 'storage', [0, 0], [2, 0.6, 2.2]);
  it('le bout revu s’efface, dans les deux ordres, et de travers', () => {
    const bout = meuble('bout', 'storage', [0.55, 0], [0.8, 0.5, 2]);
    expect(restent(armoire, bout)).toBe('grand');
    expect(restent(bout, armoire)).toBe('grand');
    // D'équerre : RoomPlan a pris sa profondeur pour sa largeur.
    expect(restent(armoire, meuble('bout', 'storage', [0.55, 0], [0.5, 0.8, 2], 0, 90))).toBe('grand');
  });
  it('ce qui dépasse, ce qui est ailleurs ou d’une autre nature reste', () => {
    expect(restent(armoire, meuble('m', 'storage', [1.3, 0], [0.8, 0.5, 2]))).toBe('grand m');
    expect(restent(armoire, meuble('m', 'storage', [0.5, 0.56], [0.8, 0.5, 0.5]))).toBe('grand m');
    expect(restent(armoire, meuble('m', 'refrigerator', [0.5, 0], [0.6, 0.5, 1.8]))).toBe('grand m');
  });
  it('la colonne dans la file de meubles bas reste : elle les dépasse', () => {
    const file = meuble('file', 'storage', [0, 0], [3, 0.6, 0.9]);
    expect(restent(file, meuble('colonne', 'storage', [1, 0], [0.6, 0.6, 2.1]))).toBe('colonne file');
  });
  it('les tables gigognes restent deux ; la même table revue, une', () => {
    const table = meuble('table', 'table', [0, 0], [1.1, 0.6, 0.45]);
    expect(restent(table, meuble('petite', 'table', [0.2, 0], [0.5, 0.4, 0.37]))).toBe('petite table');
    expect(restent(table, meuble('petite', 'table', [0.2, 0], [0.5, 0.4, 0.44]))).toBe('table');
  });
  it('une étagère juste au-dessus d’une autre, même à touche-touche', () => {
    const bas = meuble('bas', 'storage', [0, 0], [1, 0.3, 0.35], 1);
    expect(restent(bas, meuble('haut', 'storage', [0, 0], [1, 0.3, 0.35], 1.35))).toBe('bas haut');
    expect(restent(bas, meuble('haut', 'storage', [0, 0], [1, 0.3, 0.35], 1.25))).toBe('bas haut');
  });
});
