/**
 * CE QUI MANQUE N'EST PAS FAUX — planche acceptée par le patron, 31/12/2026 :
 * le bouclier reste gris et sans compte tant que rien n'est faux ; ce qui
 * manque se lit en l'ouvrant, en bleu, « à compléter » ; le rouge ne compte
 * que les erreurs. « Mes plans » peint ses murs d'après la même règle.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ControlePastille } from '../src/components/ControlePastille';
import { DiagnosticSheet, type Constat } from '../src/components/DiagnosticSheet';
import { Presse } from '../src/components/Presse';
import { Text } from '../src/components/Texte';
import { appartementExemple } from '../src/data/exemple';
import { roomParts } from '../src/geometry/floorplan';
import { checkElectrical, estUnManque, fixturePlacement, roomInputsOf, wallToRooms } from '../src/geometry/nfc15100';
import type { Fixture } from '../src/geometry/electrical';
import { alertesDe } from '../src/screens/LibraryScreen';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { dark, light } from '../src/theme';

const st = () => useScanStore.getState();
const mots = (t: TestRenderer.ReactTestInstance) =>
  t.findAllByType(Text).map((n) => [n.props.children].flat(9).filter((x) => typeof x === 'string' || typeof x === 'number').join(''));
// Chaque écran monté se retire : l'onde rouge du bouclier tourne en boucle, et
// un écran laissé là empêche la suite de rendre la main.
const montes = new Set<TestRenderer.ReactTestRenderer>();
const monter = (el: React.ReactElement) => {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => { t = TestRenderer.create(el); });
  montes.add(t);
  return t;
};
afterEach(() => {
  for (const t of montes) act(() => t.unmount());
  montes.clear();
});
const contour = (t: TestRenderer.ReactTestRenderer) =>
  (StyleSheet.flatten(t.root.findByType(Presse).props.style) as { borderColor: string }).borderColor;

describe('le bouclier', () => {
  it('des manques seuls : gris, sans compte, et VoiceOver les dit', () => {
    const t = monter(<ControlePastille alertes={0} manques={12} onPress={() => {}} />);
    expect([light.inkFaint, dark.inkFaint]).toContain(contour(t));
    expect(t.root.findAllByProps({ testID: 'compte-alertes' })).toHaveLength(0);
    expect(t.root.findByType(Presse).props.accessibilityLabel).toBe('Contrôle — 12 points à compléter');
  });
  it('une erreur parmi douze manques : rouge, et le compte dit 1', () => {
    const t = monter(<ControlePastille alertes={1} manques={12} onPress={() => {}} />);
    expect([light.danger, dark.danger]).toContain(contour(t));
    expect(mots(t.root.findAllByProps({ testID: 'compte-alertes' })[0])).toEqual(['1']);
  });
  it('plus rien à dire : vert, comme avant', () => {
    const t = monter(<ControlePastille alertes={0} manques={0} onPress={() => {}} />);
    expect([light.green, dark.green]).toContain(contour(t));
  });
});

describe('la feuille du contrôle', () => {
  const c = (key: string, plus: Partial<Constat>): Constat => ({ key, message: key, hint: 'règle', severity: 'alerte', roomId: 'r1', ...plus });
  const manque = (k: string, roomId = 'r1') => c(k, { manque: true, roomId });
  const ouvrir = (issues: Constat[]) =>
    monter(
      <DiagnosticSheet visible issues={issues} rooms={[{ id: 'r1', name: 'Séjour' }, { id: 'r2', name: 'Chambre' }]} onClose={() => {}} onGoToIssue={() => {}} />,
    );
  const fonds = (t: TestRenderer.ReactTestRenderer) =>
    t.root.findAll(() => true).map((n) => (StyleSheet.flatten(n.props?.style) as { backgroundColor?: string })?.backgroundColor);

  it('des manques seuls : « 2 à compléter », et pas une trace de rouge', () => {
    const t = ouvrir([manque('a'), manque('b'), c('i', { severity: 'info' })]);
    expect(mots(t.root)).toEqual(expect.arrayContaining(['2 à compléter', 'À compléter']));
    expect(mots(t.root)).not.toContain('À corriger');
    for (const rouge of [light.danger, dark.danger]) expect(fonds(t)).not.toContain(rouge);
  });
  it('en sombre, le compte du filtre choisi se lit sur son blanc', () => {
    const avant = st().themePref;
    useScanStore.setState({ themePref: 'dark' });
    const t = ouvrir([c('a', {}), manque('b')]);
    const compte = t.root.findAllByType(Text).find((n) => [n.props.children].flat(9).join('') === '2' && (StyleSheet.flatten(n.props.style) as { color?: string }).color !== dark.inkSoft)!;
    // `bleuTexte`, clair, y tenait 2,2 pour 4,5.
    expect((StyleSheet.flatten(compte.props.style) as { color: string }).color).toBe(dark.blue);
    useScanStore.setState({ themePref: avant });
  });
  it('une erreur : elle seule est « à corriger », sa pièce passe devant', () => {
    const t = ouvrir([manque('a'), manque('b'), manque('m'), c('faux', { roomId: 'r2' })]);
    const lus = mots(t.root);
    expect(lus).toEqual(expect.arrayContaining(['1 à corriger', 'À corriger', 'À compléter']));
    expect(lus.indexOf('Chambre')).toBeLessThan(lus.indexOf('Séjour'));
  });
});

describe('sur un vrai plan', () => {
  const ex = appartementExemple();
  const prise = (height: number): Fixture => ({ ...(ex.fixtures.find((f) => f.kind === 'prise') as Fixture), height });
  const constats = (fx: Fixture[]) => {
    const inputs = roomInputsOf(ex.rooms, roomParts(ex.walls, ex.rooms));
    return checkElectrical(inputs, fx, wallToRooms(inputs), fixturePlacement(fx, ex.walls, inputs)).filter((i) => i.severity === 'alerte');
  };

  it('une prise bien posée : tout ce qui reste est un manque', () => {
    expect(constats([prise(0.3)]).length).toBeGreaterThan(5);
    expect(constats([prise(0.3)]).filter((i) => !estUnManque(i))).toEqual([]);
  });
  it('la même à 2 cm du sol : une erreur, une seule', () => {
    expect(constats([prise(0.02)]).filter((i) => !estUnManque(i)).map((i) => i.code)).toEqual(['hauteur']);
  });

  it('« Mes plans » : aucun mur rouge pour des prises à venir, le sien pour une prise trop basse ou dans la douche', () => {
    const parts = roomParts(ex.walls, ex.rooms);
    const scan = (fixtures: Fixture[]) => ({ ...ex, id: 'x', name: 'x', createdAt: 0, updatedAt: 0, modelPath: null, ceiling: [], fixtures }) as never;
    expect([...alertesDe(scan([prise(0.3)]), parts)]).toEqual([]);
    const piece = fixturePlacement([prise(0.02)], ex.walls, roomInputsOf(ex.rooms, parts)).get(prise(0.02).id);
    expect([...alertesDe(scan([prise(0.02)]), parts)]).toEqual([piece]);
  });

  let ecran: TestRenderer.ReactTestRenderer | null = null;
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => {
    act(() => ecran?.unmount());
    ecran = null;
    jest.useRealTimers();
  });
  it('à l’écran : gris, puis rouge « 1 »', () => {
    act(() => {
      useUsage.setState({ modeElec: true });
      st().reset();
      useScanStore.setState({ ...ex, saves: [], ceiling: [], fixtures: [prise(0.3)], scanName: 'Essai', screen: 'result', planVierge: false } as never);
    });
    const t = (ecran = monter(<ResultScreen />));
    act(() => { jest.advanceTimersByTime(1000); });
    const pastille = () => t.root.findByType(ControlePastille).props;
    expect(pastille()).toMatchObject({ alertes: 0, commence: true });
    expect(pastille().manques).toBeGreaterThan(5);
    act(() => { useScanStore.setState({ fixtures: [prise(0.02)] }); });
    act(() => { jest.advanceTimersByTime(1000); });
    expect(pastille().alertes).toBe(1);
  });
});
