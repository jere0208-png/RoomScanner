/**
 * « TV » CHERCHE UNE TÉLÉVISION (choix 79). Le seul article écrit « TV » est son
 * meuble : il passait devant les quatre télévisions.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
import { CATALOGUE, CATALOG_ITEMS, famillesDuMeuble } from '../src/geometry/catalogue';
import { matchItem, rangerLaRecherche } from '../src/screens/result/FurnitureSheet';

const trouve = (q: string) =>
  rangerLaRecherche(CATALOGUE.map((famille) => ({ famille, trouves: famille.items.filter((i) => matchItem(i, q, famillesDuMeuble(i.key).join(' '))) })).filter((r) => r.trouves.length), q).flatMap((r) => r.trouves);
const teles = CATALOG_ITEMS.filter((i) => /^Télévision/.test(i.label)).map((i) => i.key);

it.each(['tv', 'TV', 'télé', 'tele', 'Télés', 'tvs', 'télévision', 'television', 'téléviseur', 'télév'])('« %s » : les télévisions d’abord, puis leurs meubles', (q) => {
  const cles = trouve(q).map((i) => i.key);
  expect(cles.slice(0, teles.length).sort()).toEqual([...teles].sort());
  expect(cles.slice(teles.length, teles.length + 2).sort()).toEqual(['meubleTv', 'meubleTvSuspendu']);
});

it.each(['tv murale', 'télé sur pied', 'télévision cadre'])('« %s » : une télévision d’abord', (q) => {
  expect(trouve(q)[0].category).toBe('television');
});

it.each(['meuble tv', 'meuble télé', 'meuble de télévision', 'meuble pour la télé', 'meuble tv suspendu'])('« %s » : le meuble, pas la télévision', (q) => {
  const la = trouve(q);
  expect(la[0].key).toMatch(/^meubleTv/);
  expect(la.some((i) => i.category === 'television')).toBe(false);
});
