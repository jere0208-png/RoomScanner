/**
 * LE CONTRE-EXPERT DE L'ÉCLAIRAGE — ce que `tools/eclairage/regles.ts` ne regarde pas.
 * Chaque épreuve a échoué sur tour8/ensemble cb67b6b. Géométrie inventée, en mètres.
 */
import { facePoint, faceX, wallFace } from '../src/geometry/electrical';
import { toFootprint } from '../src/geometry/floorplan';
import { lirePieceAEclairer, poseDeLaProposition } from '../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../src/geometry/propositionsLumiere';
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

it('« repas » dans le nom : la table a sa lampe', () => {
  expect(CUISINES.flatMap((p) => idees(p).filter((q) => /repas/i.test(q.nom) && !q.familles.includes('table')).map((q) => `${p.forme} ${q.nom} : ${q.raison}`))).toEqual([]);
});

it('« l’autre table » : la première est dite avant', () => {
  const p: PieceDuBanc = { nom: 'Salle à manger', forme: [6, 4], portes: [[0, 0.3, 0, 1.13]], fenetres: [[1.5, 0, 4.5, 0]], meubles: [['tableRepas', 1.7, 2.1], ['tableRonde', 4.5, 2.1]] };
  expect(idees(p).filter((q) => /l’autre table/.test(q.raison) && !/la table/.test(q.raison)).map((q) => q.raison)).toEqual([]);
});

it('l’interrupteur n’est ni derrière le lit ni derrière le canapé', () => {
  const PIECES: PieceDuBanc[] = [
    { nom: 'Chambre', forme: [4, 3.5], portes: [[4, 2.6, 4, 3.33]], fenetres: [[1.2, 0, 2.8, 0]], meubles: [['lit160', 1.06, 1.7, 270], ['armoire', 2.4, 3.18, 180]] },
    { nom: 'Séjour', forme: [5.8, 4.6], portes: [[0, 3.6, 0, 4.43]], fenetres: [[1.2, 0, 4.6, 0], [5.8, 1, 5.8, 3.6]], meubles: [['canape3', 2.6, 4.1, 180], ['tableBasse', 2.6, 2.9]] },
  ];
  const mal = PIECES.flatMap((p) => {
    const pl = plan(p);
    const i = poseDeLaProposition(pl, 'piece', idees(p)[0]).fixtures.find((f) => f.kind !== 'applique')!;
    const f = wallFace(pl.walls.find((w) => w.id === i.wallId)!, undefined, i.side);
    const devant = facePoint(f, faceX(f, i.along), 0.4);
    return pl.objects.map(toFootprint).filter((m) => {
      const [x, z] = [devant.x - m.cx, devant.z - m.cz];
      return Math.abs(x * Math.cos(m.yaw) + z * Math.sin(m.yaw)) < m.width / 2 && Math.abs(-x * Math.sin(m.yaw) + z * Math.cos(m.yaw)) < m.depth / 2;
    }).map((m) => `${p.nom} : derrière ${m.category}`);
  });
  expect(mal).toEqual([]);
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
