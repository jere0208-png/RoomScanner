/**
 * TOUR 8 — CE QUI RESTAIT « À VOIR ». On n'interdit que ce que deux sources
 * indépendantes disent : aucune n'interdit le tableau dans les WC, et la prise
 * commandée vaut un point d'éclairage au séjour et en chambre.
 */
import type { CeilingFixture } from '../src/geometry/ceiling';
import type { Fixture, FixtureKind } from '../src/geometry/electrical';
import type { WallSeg } from '../src/geometry/floorplan';
import { constatsDuLogement } from '../src/geometry/listedulogement';

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: '',
});
const MURS = [
  mur('n1', 0, 0, 4, 0), mur('m', 4, 0, 4, 3), mur('s1', 4, 3, 0, 3), mur('o', 0, 3, 0, 0),
  mur('n2', 4, 0, 8, 0), mur('e', 8, 0, 8, 3), mur('s2', 8, 3, 4, 3),
];
const app = (id: string, kind: FixtureKind, along: number, height: number, plus: Partial<Fixture> = {}): Fixture => ({
  id, kind, wallId: 'n1', along, height, side: 1, ...plus,
});
const constats = (nom: string, fixtures: Fixture[]) =>
  constatsDuLogement({
    walls: MURS, openings: [], objects: [], fixtures,
    rooms: [
      { id: 'r1', name: nom, kind: null, wallIds: ['n1', 'm', 's1', 'o'] },
      { id: 'r2', name: 'Entrée', kind: null, wallIds: ['n2', 'e', 's2', 'm'] },
    ] as never,
    ceiling: [{ id: 'dcl', kind: 'dcl', roomId: 'r2', at: { x: 6, z: 1.5 } } as CeilingFixture],
  });

describe('le tableau', () => {
  const duTableau = (nom: string) =>
    constats(nom, [app('t', 'tableau', 2, 1.35)]).filter((i) => i.fixtureId === 't' && !i.message.startsWith('Parafoudre')).map((i) => [i.severity, i.message]);

  it('dans une salle d’eau : interdit', () => {
    expect(duTableau('Salle de bain')).toEqual([['alerte', 'Tableau en salle d’eau : interdit']]);
  });
  it('dans les WC : à éviter, sans l’interdire', () => {
    expect(duTableau('WC')).toEqual([['info', 'Tableau dans les WC : à éviter']]);
  });
});

describe('la prise commandée', () => {
  const sansLumiere = (nom: string, plus: Partial<Fixture>) =>
    constats(nom, [app('i', 'inter', 0.5, 1.1), app('p', 'prise', 2, 0.25, plus)]).filter((i) => /aucun point lumineux/.test(i.message)).length;

  it.each(['Séjour', 'Chambre'])('éclaire : %s', (nom) => {
    expect(sansLumiere(nom, { commands: ['i'] })).toBe(0);
    // Une prise ordinaire n'éclaire rien.
    expect(sansLumiere(nom, {})).toBe(1);
  });
  it.each(['Salle de bain', 'WC'])('ne suffit pas : %s', (nom) => {
    expect(sansLumiere(nom, { commands: ['i'] })).toBe(1);
  });
});
