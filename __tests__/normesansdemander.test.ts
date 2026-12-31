/**
 * LA NORME TRANCHE — consigne du patron (29/12/2026) : « fie-toi au mieux à la
 * norme NF C 15-100, sans me demander ». Les règles restées en attente, une par
 * une : ces nombres ne bougent que si la norme bouge.
 */
import { buyingList } from '../src/geometry/conduits';
import type { CeilingFixture, CeilingKind } from '../src/geometry/ceiling';
import { socketsOf, type Fixture, type FixtureKind } from '../src/geometry/electrical';
import { alimentationsAPrevoir, planCircuits, requirementFor } from '../src/geometry/nfc15100';
import { volumeVerdict } from '../src/geometry/volumes';

let n = 0;
const mural = (kind: FixtureKind, piece = 'r1', plus: Partial<Fixture> = {}): Fixture & { piece: string } => ({
  id: `m${++n}`, kind, wallId: 'w', along: 1, height: 1.1, side: 1, piece, ...plus,
});
const haut = (kind: CeilingKind, roomId = 'r1', commands: string[] = []): CeilingFixture => ({
  id: `h${++n}`, kind, roomId, at: { x: 0, z: 0 }, commands,
});
const circuits = (murs: Fixture[], plafond: CeilingFixture[], principales?: number, surface?: number) => {
  const p = (f: Fixture) => (f as { piece?: string }).piece ?? 'r1';
  return planCircuits(murs, p, () => false, p, plafond, (id) => id, principales, surface);
};
const lumieres = (c: ReturnType<typeof circuits>) => c.filter((x) => x.nature === 'eclairage');

it('un séjour de plus de 28 m² demande sept socles, pas un de plus tous les 4 m²', () => {
  expect([16, 20, 24, 28, 29, 40, 60].map((a) => requirementFor('sejour', a).socles)).toEqual([5, 5, 6, 7, 7, 7, 7]);
});

it('une prise double fait deux socles, une triple trois', () => {
  expect((['prise', 'prise2', 'prise3', 'rjPrise', 'rj45'] as const).map(socketsOf)).toEqual([1, 2, 3, 1, 0]);
  // Sept doubles : quatorze socles, donc deux circuits de douze au plus.
  const c = circuits(Array.from({ length: 7 }, () => mural('prise2')), []);
  expect(c.map((x) => x.points)).toEqual([12, 2]);
});

it('en volume 2, aucun appareillage 230 V, commande comprise', () => {
  for (const k of ['inter', 'va', 'variateur', 'volet', 'thermostat', 'prise', 'rj45', 'tv', 'tableau']) {
    expect([k, volumeVerdict(k, 1).allowed, volumeVerdict(k, 2).allowed]).toEqual([k, false, false]);
  }
  expect(volumeVerdict('applique', 2).allowed).toBe(true);
  expect(volumeVerdict('sortieCable', 2).allowed).toBe(true);
});

it('dès deux pièces principales, deux circuits d’éclairage, chaque lampe avec son interrupteur', () => {
  const pieces = ['a', 'b', 'c', 'd'];
  const inters = pieces.map((p) => mural('inter', p));
  const lampes = pieces.map((p, i) => haut('dcl', p, [inters[i].id]));
  expect(lumieres(circuits(inters, lampes, 1)).map((c) => c.points)).toEqual([4]);
  const deux = lumieres(circuits(inters, lampes, 2));
  expect(deux.map((c) => c.points)).toEqual([2, 2]);
  inters.forEach((f, i) => {
    const c = deux.find((x) => x.fixtureIds.includes(f.id))!;
    expect(c.ceilingIds).toContain(lampes[i].id);
  });
  // Au-delà de 35 m², deux aussi, même sans pièce nommée : un plan enregistré les avait.
  expect(lumieres(circuits(inters, lampes, 0, 36)).map((c) => c.points)).toEqual([2, 2]);
  // Une seule lampe : rien à partager.
  expect(lumieres(circuits([inters[0]], [lampes[0]], 4))).toHaveLength(1);
});

it('les spots se comptent par tranche de 300 VA et par pièce', () => {
  // Douze spots de 8 W au séjour, deux dans l'entrée : deux points, un circuit.
  const spots = [...Array.from({ length: 12 }, () => haut('spot', 'sejour')), haut('spot', 'entree'), haut('spot', 'entree')];
  expect(lumieres(circuits([], spots)).map((c) => c.points)).toEqual([2]);
  // Neuf points de centre restent neuf points : deux circuits.
  const dcl = Array.from({ length: 9 }, () => haut('dcl', 'sejour'));
  expect(lumieres(circuits([], dcl)).map((c) => c.points)).toEqual([8, 1]);
});

it('les volets ont leur circuit en 1,5 mm² sous 16 A', () => {
  const v = [mural('volet'), mural('volet', 'r2')];
  const c = circuits(v, []);
  expect(c.map((x) => [x.label, x.section, x.breaker, x.fixtureIds.length])).toEqual([['Volets roulants 1', 1.5, 16, 2]]);
  expect(alimentationsAPrevoir(v)).toEqual([]);
});

it('une applique finit en DCL, au mur comme au plafond', () => {
  const liste = buyingList([], [mural('applique')], [haut('applique')]);
  expect(liste.find((l) => l.code === 'boite-dcl-murale')?.quantity).toBe(2);
  expect(liste.some((l) => l.code === 'boite-derivation')).toBe(false);
});
