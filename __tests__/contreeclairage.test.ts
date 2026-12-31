/**
 * LE CONTRE-EXPERT DE L'ÉCLAIRAGE — ce que le juge de l'auteur ne regardait pas.
 * Chaque épreuve a échoué sur tour8/ensemble cb67b6b. Géométrie inventée, en mètres.
 * Son interrupteur derrière le lit est l'affaire de `auto.ts`.
 */
import { lirePieceAEclairer } from '../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../src/geometry/propositionsLumiere';
import { fautesDe, fautesDuChoix, lesPlateaux, pendAuDessus } from '../tools/eclairage/regles';
import { CUISINES as TOUTES_LES_CUISINES } from '../tools/eclairage/contre';
import { pieceAuHasard } from '../tools/eclairage/hasard';
import { planDuBanc, type PieceDuBanc } from '../tools/eclairage/logements';

const plan = (p: PieceDuBanc) => planDuBanc({ nom: 'contre', pieces: [p] }, p);
const idees = (p: PieceDuBanc) => proposerEclairage(lirePieceAEclairer(plan(p), 'piece')!);

const cuisine = (X: number, Z: number): PieceDuBanc => ({
  nom: 'Séjour-cuisine', forme: [X, Z], passages: [[0, 1, 0, 2.2]], fenetres: [[X - 3.6, Z, X - 0.6, Z]],
  meubles: [['frigo', 0.9, 0.33], ['meubleBas', 1.55, 0.3], ['evier', 2.25, 0.3], ['meubleBas', 2.95, 0.3], ['plaque', 3.55, 0.3], ['ilotRepas', 2.6, 1.95], ['tableRepas', X - 1.4, 1.6, 90], ['canape2', X - 1.8, Z - 0.5, 180]],
});
const CUISINES = [[5.6, 4.6], [6.4, 4.6], [7.4, 4.6], [8.4, 4.6]].map(([x, z]) => cuisine(x, z));

it('un îlot ET une table : la conseillée n’oublie pas la table', () => {
  expect(CUISINES.filter((p) => !idees(p)[0].familles.includes('table')).map((p) => p.forme)).toEqual([]);
});

it('« table » dans le nom : la table a sa lampe', () => {
  expect(CUISINES.flatMap((p) => idees(p).filter((q) => /\btable\b/i.test(q.nom) && !q.familles.includes('table')).map((q) => `${p.forme} ${q.nom} : ${q.raison}`))).toEqual([]);
});

it('« l’autre table » : la première est dite avant', () => {
  const p: PieceDuBanc = { nom: 'Salle à manger', forme: [6, 4], portes: [[0, 0.3, 0, 1.13]], fenetres: [[1.5, 0, 4.5, 0]], meubles: [['tableRepas', 1.7, 2.1], ['tableRonde', 4.5, 2.1]] };
  expect(idees(p).filter((q) => /l’autre table/.test(q.raison) && !/la table/.test(q.raison)).map((q) => q.raison)).toEqual([]);
});

it('sous quatre mètres de plafond, la table garde sa lampe', () => {
  const p: PieceDuBanc = { nom: 'Séjour', forme: [5.5, 4.5], h: 4, portes: [[0, 3.4, 0, 4.23]], meubles: [['tableRepas', 3.2, 2]] };
  expect(idees(p).some((q) => q.familles.includes('table'))).toBe(true);
});

it('deux lits : chacun sa lampe', () => {
  const p: PieceDuBanc = { nom: 'Chambre', forme: [3.8, 3.4], portes: [[0.2, 3.4, 0.93, 3.4]], fenetres: [[3.8, 1, 3.8, 2.2]], meubles: [['lit90', 1, 1.02], ['chevet', 1.9, 0.2], ['lit90', 2.8, 1.02]] };
  const servis = idees(p).some((q) => [1, 2.8].every((x) => q.points.some((k) => k.couche === 'tache' && Math.abs(k.at.x - x) < 0.95)));
  expect(servis).toBe(true);
});

it('un même couloir, des plafonniers de même taille', () => {
  const P = (...v: [number, number][]) => v.map(([x, z]) => ({ x, z }));
  const p: PieceDuBanc = { nom: 'Couloir', forme: P([0, 0], [4.6, 0], [4.6, 3.4], [3.5, 3.4], [3.5, 1.1], [0, 1.1]), portes: [[0, 0.2, 0, 0.93], [3.7, 3.4, 4.43, 3.4]] };
  const mal = idees(p).map((q) => q.points.filter((k) => k.kind === 'dcl').map((k) => k.luminaire.taille ?? 0)).filter((t) => t.length > 1 && Math.max(...t) > Math.min(...t) * 1.15);
  expect(mal).toEqual([]);
});

it('toutes les cuisines ouvertes : la conseillée sert chaque plateau, et reste sobre', () => {
  for (const p of TOUTES_LES_CUISINES) {
    const piece = lirePieceAEclairer(plan(p), 'piece')!;
    const ps = proposerEclairage(piece);
    expect([p.nom, fautesDuChoix(piece, ps)]).toEqual([p.nom, []]);
    // « Conseillé » n'est pas « le plus chargé » : une lampe pour deux mètres carrés, trois sortes au plus.
    const [X, Z] = p.forme as [number, number];
    expect([p.nom, ps[0].points.length <= Math.max(8, (X * Z) / 2), new Set(ps[0].familles).size <= 4]).toEqual([p.nom, true, true]);
  }
});

it('trouvées par le tirage : la table et l’îlot passent avant la bande LED et le plan de travail', () => {
  for (const g of [6709, 7591]) {
    const { l, p } = pieceAuHasard(g);
    const piece = lirePieceAEclairer(planDuBanc(l, p), 'piece')!;
    expect([g, fautesDuChoix(piece, proposerEclairage(piece))]).toEqual([g, []]);
  }
});

it.each([
  ['une table haute contre le mur', 21], ['une table ronde dans six mètres carrés', 442],
  ['un îlot sous un plafond de deux mètres', 173], ['une grande pièce biaise', 1318],
])('la place existe : au moins une idée éclaire le plateau, %s', (_, g) => {
  const { l, p } = pieceAuHasard(g);
  const piece = lirePieceAEclairer(planDuBanc(l, p), 'piece')!;
  const ps = proposerEclairage(piece);
  const sans = lesPlateaux(piece).filter((x) => !ps.some((q) => pendAuDessus(x.m, q.points, piece.hauteur)));
  expect(sans.map((x) => x.quoi)).toEqual([]);
  expect(ps.flatMap((q) => fautesDe(piece, q))).toEqual([]);
});

it('deux lits côte à côte : deux lampes si la place y est, une seule entre eux sinon', () => {
  const chambre = (a: number, b: number): PieceDuBanc => ({ nom: 'Chambre', forme: [4, 3.4], portes: [[0.2, 3.4, 0.93, 3.4]], meubles: [['lit90', a, 1.02], ['lit90', b, 1.02]] });
  const murales = (p: PieceDuBanc) => { const q = idees(p).find((x) => x.familles.includes('chevets'))!; return [q.points.filter((k) => k.mur && k.mur.hauteur < 1.6).length, /entre les deux lits|près de chaque lit/.exec(q.raison)?.[0]]; };
  expect(murales(chambre(1, 3))).toEqual([2, 'près de chaque lit']);
  expect(murales(chambre(1.3, 2.75))).toEqual([1, 'entre les deux lits']);
});

it('un spot ôté du rang : la phrase ne dit plus un écart faux', () => {
  const P = (...v: [number, number][]) => v.map(([x, z]) => ({ x, z }));
  const p: PieceDuBanc = { nom: 'Couloir', forme: P([0, 0], [4.6, 0], [4.6, 3.4], [3.5, 3.4], [3.5, 1.1], [0, 1.1]), portes: [[0, 0.2, 0, 0.93], [3.7, 3.4, 4.43, 3.4]] };
  expect(fautesDuChoix(lirePieceAEclairer(plan(p), 'piece')!, idees(p))).toEqual([]);
});
