/**
 * DEUX ORGANES NE PORTENT JAMAIS LE MÊME NUMÉRO — `tableauvivant` rendait 14
 * au lieu de 13, une fois sur quelques milliers : quatorze disjoncteurs clipsés
 * dans la même milliseconde, et deux tiraient les mêmes trois lettres. Ici
 * l'heure et le hasard sont arrêtés : le pire cas, à chaque fois.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import fs from 'node:fs';
import path from 'node:path';
import { numeroNeuf } from '../src/geometry/numeroNeuf';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
beforeEach(() => {
  st().reset();
  jest.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
  jest.spyOn(Math, 'random').mockReturnValue(0.123456789);
});
afterEach(() => jest.restoreAllMocks());

it('quatorze disjoncteurs dans la même milliseconde restent quatorze, chacun à sa rangée', () => {
  st().decrireTableau({ rangees: 2, parRangee: 13 });
  const id = st().ajouterDepart({ organe: 'disjoncteur', calibre: 16, rangee: 0 });
  st().deplacerDepart(id, { rangee: 1 });
  for (let i = 0; i < 13; i++) st().ajouterDepart({ organe: 'disjoncteur', calibre: 16, rangee: 0 });
  const departs = st().existant!.departs;
  expect(new Set(departs.map((d) => d.id)).size).toBe(14);
  expect([0, 1].map((r) => departs.filter((d) => d.rangee === r).length)).toEqual([13, 1]);
});

it('une série posée d’un coup n’a pas deux fois le même numéro', () => {
  expect(new Set(Array.from({ length: 60 }, () => numeroNeuf('prise'))).size).toBe(60);
  expect(numeroNeuf('prise')).toMatch(/^prise-/);
});

it('« Normes auto » et ses corrections numérotent toutes ainsi', () => {
  const src = fs.readFileSync(path.join(__dirname, '../src/screens/ResultScreen.tsx'), 'utf8');
  expect(src).not.toMatch(/id: \(prefixe\) =>/);
  expect(src.match(/id: numeroNeuf,/g)).toHaveLength(3);
});
