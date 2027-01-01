/**
 * LE CONTRÔLE, LA MÊME RÉPONSE PARTOUT — tour 3, électricien (E4, E6, E7).
 *
 * Dans une cuisine ouverte sur un « Salon », « Face au mur » disait « socle
 * 32 A hors cuisine » et comptait la prise du réfrigérateur parmi les socles,
 * quand le contrôle du plan disait l'inverse ; la vignette de « Mes plans »
 * teintait la pièce en défaut. La RJ45 manquante du logement n'avait pas de
 * bouton, et un va-et-vient relié à un interrupteur simple passait sans un mot.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { WallElevation } from '../src/components/WallElevation';
import { corrigerConstat } from '../src/geometry/auto';
import type { CeilingFixture } from '../src/geometry/ceiling';
import type { Fixture, FixtureKind } from '../src/geometry/electrical';
import { roomParts, type WallSeg } from '../src/geometry/floorplan';
import { constatsDuLogement } from '../src/geometry/listedulogement';
import { avancementDesPieces, checkElectrical, roomInputsOf, wallToRooms } from '../src/geometry/nfc15100';
import { alertesDe } from '../src/screens/LibraryScreen';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1',
});
const MURS = [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('o', 0, 4, 0, 0)];
const SALON = [{ id: 'r1', name: 'Salon', kind: 'living' as const, floor: null, wallIds: ['n', 'e', 's', 'o'] }];
const meuble = (category: string, x: number, w: number, h = 0.9) => ({
  id: category, category, width: w, depth: 0.6, height: h, roomId: 'r1',
  transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, h / 2, 0.35, 1],
});
/** Un plan de travail de 3 m, la plaque au bout : une cuisine ouverte. */
const CUISINE = [meuble('storage', 1.3, 2.2), meuble('stove', 2.8, 0.6)];
let k = 0;
const f = (kind: FixtureKind, wallId: string, along: number, height: number, plus: Partial<Fixture> = {}): Fixture => ({
  id: `f${++k}`, kind, wallId, along, height, side: 1, ...plus,
});
/**
 * Tout ce que la cuisine ouverte demande — et la prise du réfrigérateur, en
 * plus. Onze socles et non six : depuis le tour 5, les cinq du séjour
 * s'ajoutent à ceux de la cuisine au lieu de s'y confondre.
 */
const EQUIPE = [
  ...[0.5, 0.9, 1.3, 1.7].map((a) => f('prise', 'n', a, 1.1)),
  ...[0.6, 1.2, 1.8, 2.4, 3, 3.6, 4.2].map((a) => f('prise', 's', a, 0.25)),
  f('prise', 'n', 4, 1.1, { usage: 'FRI' }),
  f('prise32', 'n', 2.8, 0.25),
  ...['LV', 'LL', 'FO'].map((usage, i) => f('prise20', 'e', 1 + i, 1.1, { usage })),
  f('rj45', 'o', 1, 0.25), f('rj45', 'o', 2, 0.25),
  f('tableau', 'o', 3, 1.4),
];

describe('« Face au mur » dit ce que dit le contrôle (E4)', () => {
  let arbre: TestRenderer.ReactTestRenderer;
  afterEach(() => act(() => arbre.unmount()));
  const lu = (fixtures: Fixture[]) => {
    act(() => {
      useScanStore.setState({ walls: MURS, openings: [], objects: CUISINE as never, rooms: SALON as never, fixtures, ceiling: [], photos: [] });
      arbre = TestRenderer.create(
        <WallElevation wallId="n" selectedId={null} onSelect={() => {}} onLinkRequest={() => {}} onClose={() => {}} />,
      );
    });
    act(() =>
      arbre.root.find((n) => n.props.accessibilityLabel === 'Voir la règle' && typeof n.props.onPress === 'function').props.onPress(),
    );
    return arbre.root.findAllByType(Text).map((n) => [n.props.children].flat(9).filter((x) => typeof x === 'string').join('')).join(' | ');
  };

  it('cuisine ouverte équipée : 11 socles sur 11, et pas de « 32 A hors cuisine »', () => {
    const texte = lu(EQUIPE);
    expect(texte).toContain('Salon · 11/11 socles');
    expect(texte).not.toContain('hors cuisine');
    expect(texte).toContain('Cuisine ouverte');
  });

  it('et ce que le contrôle lui reproche s’y lit aussi', () => {
    // Les prises du plan retirées : le contrôle en réclame quatre au-dessus de lui.
    expect(lu(EQUIPE.slice(4))).toContain('0 socle au-dessus du plan de travail sur 4');
  });
});

describe('les autres comptes suivent le contrôle (E4)', () => {
  it('la prise du réfrigérateur n’avance pas la pièce', () => {
    expect(avancementDesPieces(SALON, MURS, EQUIPE).get('r1')!.poses).toBe(11);
  });

  // MIS À JOUR — 31/12/2026, planche acceptée : ce qui manque ne peint plus les murs (`bouclierdesfautes`).
  it('« Mes plans » ne teinte ni un salon-cuisine conforme, ni celui à qui il manque des prises', () => {
    const scan = (fixtures: Fixture[]) => ({ walls: MURS, openings: [], rooms: SALON, objects: CUISINE, fixtures }) as never;
    const parts = roomParts(MURS, SALON as never);
    expect([...alertesDe(scan(EQUIPE), parts)]).toEqual([]);
    expect([...alertesDe(scan(EQUIPE.slice(4)), parts)]).toEqual([]);
  });
});

describe('la RJ45 qui manque au logement se pose d’un appui (E6)', () => {
  const STUDIO = [{ ...SALON[0], name: 'Studio', kind: 'living' as const }];
  const tout = (fixtures: Fixture[]) => ({ walls: MURS, openings: [], rooms: STUDIO, objects: [], fixtures, ceiling: [] }) as never;
  const duLogement = (fixtures: Fixture[]) => constatsDuLogement(tout(fixtures)).find((i) => i.message.startsWith('Logement') && i.code === 'rj45');

  it('le bouton pose, et le constat s’efface', () => {
    const une = [f('rj45', 'o', 1, 0.25)];
    const constat = duLogement(une)!;
    expect(constat.message).toBe('Logement : 1 prise RJ45 sur 2');
    // Sans pièce : c'est ce qui le dit une seule fois dans une maison à étages.
    expect(constat.roomId).toBeUndefined();
    const entrees = roomInputsOf(STUDIO, roomParts(MURS, STUDIO as never));
    const pose = corrigerConstat(constat.fix!, constat.roomId, {
      rooms: entrees.map((r) => ({ ...r, interieur: { x: 2.5, z: 2 } })), walls: MURS, openings: [], objects: [], fixtures: une, id: (p) => `${p}-neuf`,
    })!;
    expect(duLogement([...une, ...pose.fixtures])).toBeUndefined();
  });
});

describe('un va-et-vient avec un interrupteur simple se vérifie (E7)', () => {
  const entrees = roomInputsOf(SALON, roomParts(MURS, SALON as never));
  const point = (id: string, commands: string[]): CeilingFixture => ({ id, kind: 'dcl', roomId: 'r1', at: { x: 2, z: 2 }, commands });
  const dit = (fixtures: Fixture[], ceiling: CeilingFixture[]) =>
    checkElectrical(entrees, fixtures, wallToRooms(entrees), undefined, undefined, undefined, ceiling).filter((i) => /interrupteur simple/.test(i.message));
  const cmd = (id: string, kind: FixtureKind) => f(kind, 'e', 1, 1.1, { id });

  it('deux commandes dont une simple : à vérifier, une fois par pièce', () => {
    const murs = [cmd('a', 'inter'), cmd('b', 'va')];
    const issues = dit(murs, [point('p1', ['a', 'b']), point('p2', ['a', 'b'])]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ severity: 'info', roomId: 'r1', fixtureId: 'a' });
    // L'applique se commande comme un plafonnier.
    expect(dit([...murs, f('applique', 'n', 2, 1.9, { commands: ['a', 'b'] })], [])).toHaveLength(1);
  });

  it('deux va-et-vient, ou un simple seul : rien à dire', () => {
    expect(dit([cmd('a', 'va'), cmd('b', 'va')], [point('p', ['a', 'b'])])).toEqual([]);
    expect(dit([cmd('a', 'inter')], [point('p', ['a'])])).toEqual([]);
    // L'interrupteur général coupe tout : ce n'est pas un second point de commande.
    expect(dit([cmd('a', 'inter'), cmd('g', 'interGeneral')], [point('p', ['a', 'g'])])).toEqual([]);
    // Une commande retirée du plan ne compte plus.
    expect(dit([cmd('a', 'inter')], [point('p', ['a', 'disparue'])])).toEqual([]);
  });
});
