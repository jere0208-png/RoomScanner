/**
 * LE PLAFOND EST DÉJÀ PRIS AU-DESSUS DE LA TABLE — ventilateur, bouche d'air, détecteur. Aucune suspension n'y tient, et la
 * table restait dans l'ombre : la première cause des tables oubliées dans de vraies pièces. Elle reçoit des spots.
 */
import { lirePieceAEclairer } from '../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../src/geometry/propositionsLumiere';
import { pieceAuHasard } from '../tools/eclairage/hasard';
import { planDuBanc } from '../tools/eclairage/logements';
import { estServi, fautesDe, fautesDuChoix, lesPlateaux } from '../tools/eclairage/regles';

const lire = (graine: number) => {
  const { l, p } = pieceAuHasard(graine);
  const piece = lirePieceAEclairer(planDuBanc(l, p), 'piece')!;
  return { piece, idees: proposerEclairage(piece) };
};
const loin = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

it.each([78, 1194, 2140, 2339, 2474, 2574, 3036, 3281, 3621, 3770, 3895])('ventilateur, pièce %i : la table a sa lumière, hors des pales', (graine) => {
  const { piece, idees } = lire(graine);
  const pales = piece.plafond!.filter((o) => o.kind === 'ventilateur');
  expect(pales.length).toBeGreaterThan(0);
  for (const { m } of lesPlateaux(piece)) expect(idees.some((q) => estServi(piece, m, q.points))).toBe(true);
  // Et la première idée, celle qu'on voit, n'en oublie aucune.
  for (const { m } of lesPlateaux(piece)) expect(estServi(piece, m, idees[0].points)).toBe(true);
  for (const q of idees) {
    for (const x of q.points) if (!x.mur && !x.trace) for (const o of pales) expect(loin(o.at, x.at)).toBeGreaterThan(0.99);
    expect(fautesDe(piece, q)).toEqual([]);
  }
  expect(fautesDuChoix(piece, idees)).toEqual([]);
});

it.each([1395, 1723, 1785, 2213, 1019, 1209])('bouche d’air ou détecteur, pièce %i : deux spots, un de chaque côté', (graine) => {
  const { piece, idees } = lire(graine);
  const [idee] = idees;
  expect(idee.raison).toMatch(/[Dd]eux spots au-dessus de (la|l’autre) table/);
  for (const { m } of lesPlateaux(piece)) expect(estServi(piece, m, idee.points)).toBe(true);
});

it('là où une suspension tient, elle reste : jamais de spots de table à sa place', () => {
  let vues = 0;
  for (let g = 1; g <= 300; g++) {
    const { l, p } = pieceAuHasard(g);
    const piece = lirePieceAEclairer(planDuBanc(l, p), 'piece');
    if (!piece || piece.plafond?.length || !lesPlateaux(piece).length) continue;
    vues += 1;
    for (const q of proposerEclairage(piece)) expect(q.raison).not.toMatch(/spots? au-dessus de (la|l’autre) table|spots? au-dessus de l’îlot/);
  }
  expect(vues).toBeGreaterThan(5);
});

it('dans un angle aigu, la suspension de chevet ne touche pas l’autre mur', () => {
  const { piece, idees } = lire(37387);
  expect(idees.length).toBeGreaterThan(5);
  expect(idees.flatMap((q) => fautesDe(piece, q))).toEqual([]);
});
