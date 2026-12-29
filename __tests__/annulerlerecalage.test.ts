/**
 * ANNULER LE RECALAGE D'UN ÉTAGE, PUIS LE COMPLÉTER — relevé du testeur
 * « robustesse » : décaler l'étage déplace aussi le repère de ses passages
 * (`passagesNatifs`). « Annuler » rendait les murs, pas le repère : la pièce
 * de plus arrivait décalée, et l'étage se dédoublait, 32 murs pour 16.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { niveauDe } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';

type S = [number, number, number, number];
const st = () => useScanStore.getState();
const releve = (murs: S[], plus: object = {}) =>
  ({
    surfaces: murs.map(([ax, az, bx, bz], i) => {
      const L = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / L;
      const uz = (bz - az) / L;
      return {
        id: `mur-${i}`,
        type: 'wall',
        length: L,
        height: 2.5,
        confidence: 'high',
        transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, 1.25, (az + bz) / 2, 1],
      };
    }),
    objects: [],
    ...plus,
  }) as never;

const RDC: S[] = [[0, 0, 8, 0], [8, 0, 8, 5], [8, 5, 0, 5], [0, 5, 0, 0]];
/** L'étage tel que sa session le voit : ailleurs, et plus étroit d'un côté. */
const ETAGE: S[] = [[10, 3, 17, 3], [17, 3, 17, 8], [17, 8, 10, 8], [10, 8, 10, 3]];
const ETAGE_COMPLET: S[] = [...ETAGE, [17, 3, 20, 3], [20, 3, 20, 8], [20, 8, 17, 8]];

const haut = () => st().walls.filter((w) => niveauDe(w) === 1);
const piecesDuHaut = () => st().rooms.filter((r) => niveauDe(r) === 1).length;
const etageScanne = () => {
  st().reset();
  st().finalize(releve(RDC));
  st().finalizeEtage(releve(ETAGE), 1);
};
const completer = () => st().finalizeMerge(releve(ETAGE_COMPLET, { passages: 2 }));

const temoin = () => {
  etageScanne();
  completer();
  return { murs: haut().map((w) => [w.a, w.b]), pieces: piecesDuHaut() };
};

it.each<[string, () => void]>([
  ['décalé de 1,5 m', () => st().recalerNiveau(1, 1.5, 0)],
  ['décalé de 50 cm en biais', () => st().recalerNiveau(1, 0.5, 0.3)],
  ['tourné d’un quart de tour', () => st().tournerNiveau(1, Math.PI / 2)],
])('%s, annulé, complété : le même étage que sans y avoir touché', (_nom, geste) => {
  const attendu = temoin();
  etageScanne();
  geste();
  st().undo();
  completer();
  expect(piecesDuHaut()).toBe(attendu.pieces);
  expect(haut().map((w) => [w.a, w.b])).toEqual(attendu.murs);
});

it('annulé puis rétabli, le repère suit encore l’étage', () => {
  etageScanne();
  st().recalerNiveau(1, 1.5, 0);
  const apres = st().passagesNatifs;
  st().undo();
  expect(st().passagesNatifs).not.toEqual(apres);
  st().redo();
  expect(st().passagesNatifs).toEqual(apres);
  completer();
  expect(piecesDuHaut()).toBe(2);
});

/*
  L'IPHONE N'A QU'UNE SESSION EN MÉMOIRE. « Annuler » l'étage ne lui rend pas
  les passages du rez-de-chaussée : le faire croire réunirait la pièce
  suivante aux murs de l'étage, à la place du rez-de-chaussée.
*/
it('annuler l’étage ne fait pas croire que l’iPhone a encore les passages du bas', () => {
  etageScanne();
  st().undo();
  expect(st().niveauCourant).toBe(0);
  expect(st().passagesDuPlanOuvert()).toBe(false);
  st().redo();
  st().allerAuNiveau(1);
  expect(st().passagesDuPlanOuvert()).toBe(true);
});

it('ni un recalage d’avant l’étage, annulé après lui', () => {
  st().reset();
  st().finalize(releve(RDC));
  st().recalerNiveau(0, 1, 0);
  st().finalizeEtage(releve(ETAGE), 1);
  st().undo();
  st().undo();
  expect(st().passagesDuPlanOuvert()).toBe(false);
});

it('ni après une pièce posée à côté, annulée', () => {
  st().reset();
  st().finalize(releve(RDC));
  st().finalizeMerge(releve([[20, 0, 23, 0], [23, 0, 23, 3], [23, 3, 20, 3], [20, 3, 20, 0]], { passages: 1 }));
  expect(st().passagesDuPlanOuvert()).toBe(false);
  st().undo();
  expect(st().passagesDuPlanOuvert()).toBe(false);
});
