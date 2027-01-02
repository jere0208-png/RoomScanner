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
import { reunirLesCanapesDAngle } from '../src/geometry/canapeAngle';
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
const meuble = (id: string, category: string, [x, z]: [number, number], [width, depth, height]: [number, number, number], base = 0, cap = 0, forme?: string): ObjectData => {
  const [c, s] = [Math.cos((cap * Math.PI) / 180), Math.sin((cap * Math.PI) / 180)];
  return { id, category, confidence: 'high', width, depth, height, ...(forme ? { attributes: [forme] } : {}), transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, base + height / 2, z, 1] } as unknown as ObjectData;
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
  it('dans le creux d’un meuble en L, c’est un autre meuble ; son grand bras revu, le même', () => {
    for (const [cat, grand, petit, forme] of [
      ['sofa', [2.7, 1.95, 0.85], [0.8, 0.8, 0.8], 'SofaType:lShaped'], ['sofa', [2.7, 1.95, 0.85], [0.5, 0.5, 0.42], 'SofaType:uShaped'],
      ['table', [1.9, 1.5, 0.74], [0.6, 0.6, 0.74], 'TableShapeType:lShaped'], ['storage', [2.1, 1.9, 2.2], [0.9, 0.9, 0.9], undefined],
    ] as [string, [number, number, number], [number, number, number], string | undefined][]) {
      for (const cap of [0, 90, 180]) {
        const le = meuble('le', cat, [0, 0], grand, 0, 0, forme);
        // Les quatre coins : on ne sait pas de quel côté est le creux.
        for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          const creux = [sx * (grand[0] - petit[0]) * 0.4, sz * (grand[1] - petit[1]) * 0.4] as [number, number];
          expect([cat, cap, restent(le, meuble('petit', cat, creux, petit, 0, cap))]).toEqual([cat, cap, 'le petit']);
        }
      }
      expect(restent(meuble('le', cat, [0, 0], grand, 0, 0, forme), meuble('encore', cat, [0.2, 0.1], [grand[0] * 0.85, grand[1] * 0.9, grand[2]], 0, 0, forme))).toBe('le');
    }
    // Le grand bras revu, trop long pour le creux : un bout du L, comme avant.
    for (const cap of [0, 180]) expect(restent(meuble('le', 'sofa', [0, 0], [2.7, 1.95, 0.85], 0, cap, 'SofaType:lShaped'), meuble('bras', 'sofa', [0.1, 0.5], [2.3, 0.9, 0.8]))).toBe('le');
    // Sans forme, ni la profondeur d'un dressing : un meuble droit n'a pas de creux.
    expect(restent(meuble('le', 'sofa', [0, 0], [2.7, 1.95, 0.85]), meuble('petit', 'sofa', [0.8, 0.5], [0.8, 0.8, 0.8]))).toBe('le');
  });
  it('le bout du bras adossé au mur, revu, s’efface ; le meuble du creux reste, même entre deux murs', () => {
    const [L, P] = [5, 4.2];
    const mur = (id: string, [ax, az]: [number, number], [bx, bz]: [number, number]) => {
      const l = Math.hypot(bx - ax, bz - az);
      const [x, z] = [(bx - ax) / l, (bz - az) / l];
      return { id, type: 'wall', category: 'wall', confidence: 'high', length: l, height: 2.5, transform: [x, 0, z, 0, 0, 1, 0, 0, -z, 0, x, 0, (ax + bx) / 2, 1.25, (az + bz) / 2, 1] };
    };
    const murs = [mur('a', [0, 0], [L, 0]), mur('b', [L, 0], [L, P]), mur('c', [L, P], [0, P]), mur('d', [0, P], [0, 0])];
    const auPlan = (...objects: ObjectData[]) => useScanStore.getState().planDuReleve({ modelPath: '', passages: 1, surfaces: murs, objects } as never).objetsDuPlan;
    for (const [cat, [w, d, h], bras, forme] of [
      ['sofa', [2.7, 1.95, 0.85], 0.92, 'SofaType:lShaped'], ['table', [1.9, 1.5, 0.74], 0.66, 'TableShapeType:lShaped'], ['storage', [2.1, 1.9, 2.2], 0.6, undefined],
    ] as [string, [number, number, number], number, string | undefined][]) {
      const le = meuble('le', cat, [0.05 + w / 2, 0.05 + d / 2], [w, d, h], 0, 0, forme);
      for (const l of [0.6, 0.8, 1, 1.3]) {
        const bout = meuble('bout', cat, [0.05 + w - l / 2, 0.05 + bras / 2], [l, bras, h - 0.03]);
        expect([cat, l, auPlan(le, bout).map((o) => o.id)]).toEqual([cat, l, ['le']]);
        expect(auPlan(bout, le).map((o) => o.id)).toEqual(['le']);
        // Au bout de l'autre bras, d'équerre.
        expect(auPlan(le, meuble('bout', cat, [0.05 + bras / 2, 0.05 + d - l / 2], [l, bras, h - 0.03], 0, 90)).map((o) => o.id)).toEqual(['le']);
      }
      const petit = meuble('petit', cat, [0.05 + w - 0.35, 0.05 + d - 0.35], [0.6, 0.6, h - 0.03]);
      expect([cat, auPlan(le, petit)]).toEqual([cat, expect.objectContaining({ length: 2 })]);
    }
    // D'un mur à l'autre : le meuble du creux touche le mur du bout, pas celui du dos.
    const large = meuble('le', 'sofa', [L / 2, 0.05 + 0.975], [L - 0.1, 1.95, 0.85], 0, 0, 'SofaType:lShaped');
    expect(auPlan(large, meuble('petit', 'sofa', [L - 0.5, 1.5], [0.8, 0.8, 0.8]))).toHaveLength(2);
  });
  it('le fauteuil du creux ne fait pas non plus un second L', () => {
    const le = meuble('le', 'sofa', [0, 0], [2.7, 1.95, 0.85], 0, 0, 'SofaType:lShaped');
    const fauteuil = meuble('petit', 'sofa', [0.95, -0.95], [0.8, 0.8, 0.8], 0, 0, 'SofaType:singleSeat');
    expect(reunirLesCanapesDAngle([le, fauteuil])).toHaveLength(2);
    // La rallonge que RoomPlan nomme, et le canapé droit avec sa méridienne, oui.
    expect(reunirLesCanapesDAngle([le, { ...fauteuil, attributes: ['SofaType:lShapedExtension'] } as ObjectData])).toHaveLength(1);
    expect(reunirLesCanapesDAngle([meuble('droit', 'sofa', [0, 0], [2.4, 0.9, 0.85], 0, 0, 'SofaType:rectangular'), meuble('petit', 'sofa', [0.8, -0.85], [0.8, 0.9, 0.8])])).toHaveLength(1);
  });
  it('le même meuble, revu plus haut : une fois', () => {
    for (const [cat, cotes, hauts] of [
      ['storage', [1, 0.3, 0.35], [0.1, 0.2]], ['bed', [1.4, 2, 0.5], [0.1, 0.2, 0.3, 0.4]], ['bed', [0.9, 1.9, 0.45], [0.3, 0.4]], ['table', [1.5, 0.8, 0.75], [0.2, 0.4]],
    ] as [string, [number, number, number], number[]][]) {
      for (const h of hauts) expect([cat, h, restent(meuble('bas', cat, [0, 0], cotes, 1), meuble('haut', cat, [0.05, 0], cotes, 1 + h))]).toEqual([cat, h, 'bas']);
    }
    // Deux lits superposés, même bas : un demi-mètre entre les deux, au moins.
    expect(restent(meuble('bas', 'bed', [0, 0], [0.9, 1.9, 0.3]), meuble('haut', 'bed', [0, 0], [0.9, 1.9, 0.3], 0.8))).toBe('bas haut');
    // Le lit surélevé au-dessus de son tiroir, ou dont la boîte descend jusqu'au matelas d'en bas : deux lits.
    for (const [bas, haut, sous] of [[0.3, 0.35, 0.42], [0.5, 1.2, 0.43]]) {
      expect(restent(meuble('bas', 'bed', [0, 0], [2, 0.95, bas]), meuble('haut', 'bed', [0, 0], [2, 0.95, haut], sous))).toBe('bas haut');
    }
  });
  it('une étagère juste au-dessus d’une autre, même à touche-touche', () => {
    const bas = meuble('bas', 'storage', [0, 0], [1, 0.3, 0.35], 1);
    expect(restent(bas, meuble('haut', 'storage', [0, 0], [1, 0.3, 0.35], 1.35))).toBe('bas haut');
    expect(restent(bas, meuble('haut', 'storage', [0, 0], [1, 0.3, 0.35], 1.25))).toBe('bas haut');
  });
});
