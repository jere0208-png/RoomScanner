/**
 * « QUEL ÉLÉMENT ? » sans jumeaux, et un vase qu'on voit sous la lampe. La liste
 * donnait deux fois « Prise 16 A, Au mur » ; et la lampe du dessus, pastille
 * pleine, cachait le vase qu'on venait de poser sur la table.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));
import React from 'react';
import { Text, View } from 'react-native';
import { Circle } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import type { Fixture } from '../src/geometry/electrical';
import { lampesSurUnObjet } from '../src/geometry/lampes';
import { direLesJumeaux } from '../src/geometry/jumeaux';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
const st = () => useScanStore.getState();
let t: TestRenderer.ReactTestRenderer | null = null;
const monter = () => {
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  act(() => {
    for (const n of t!.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 393, height: 700 } } });
  });
  act(() => jest.advanceTimersByTime(600));
};
afterEach(() => {
  act(() => t?.unmount());
  t = null;
  useUsage.setState({ modeElec: false });
});
const textes = (n: TestRenderer.ReactTestInstance) => n.findAllByType(Text).map((x) => [x.props.children].flat().join(''));

const prise = (id: string, wallId: string, along: number, side: 1 | -1, height = 0.3): Fixture => ({ id, wallId, along, side, height, kind: 'prise' }) as never;

/** Pose le doigt entre les deux prises ; rend les lignes de la carte : [nom, où]. */
function toucherLesPrises(): string[][] {
  const plan = t!.root.findByType(FloorplanEditor);
  const hote = plan.findAllByType(View).find((n) => typeof n.props.onTouchStart === 'function')!;
  const prises = plan.findAll((n) => typeof n.type !== 'string' && n.props?.accessibilityLabel === 'Prise 16 A' && typeof n.props.onPress === 'function');
  const ronds = prises.map((n) => n.findAll((x) => typeof x.props?.corps === 'number')[0].props);
  const [x, y] = [(ronds[0].cx + ronds[ronds.length - 1].cx) / 2, (ronds[0].cy + ronds[ronds.length - 1].cy) / 2];
  act(() => hote.props.onTouchStart({ nativeEvent: { locationX: x, locationY: y, pageX: x, pageY: y, touches: [{}] } }));
  act(() => prises[0].props.onPress());
  const carte = plan.findAll((n) => n.props?.accessibilityRole === 'menuitem' && typeof n.props.onPress === 'function');
  return [...new Map(carte.map((n) => [n.props.accessibilityLabel + n.props.accessibilityValue.text, textes(n)])).values()];
}

it('dos à dos dans une cloison : chaque prise dit sa pièce', () => {
  act(() => {
    useUsage.setState({ modeElec: true });
    st().ouvrirExemple();
    useScanStore.setState({ screen: 'result', objects: [], ceiling: [], fixtures: [prise('p1', 'chambre-sud', 1.5, 1), prise('p2', 'chambre-sud', 1.5, -1)] });
  });
  monter();
  const lignes = toucherLesPrises();
  expect(lignes.map((l) => l.join(' | ')).sort()).toEqual(['Prise 16 A | Chambre, au mur', 'Prise 16 A | Salle d’eau, au mur']);
});

describe('les jumeaux d’une même pièce', () => {
  const l = (x: Partial<{ haut: number; x: number }> = {}) => ({ libelle: 'Prise 16 A', genre: 'Chambre, au mur', ...x });
  const dits = (...c: ReturnType<typeof l>[]) => direLesJumeaux(c).map((x) => `${x.libelle} | ${x.genre}`);
  it('se disent par leur hauteur, sinon par leur côté, sinon par leur rang', () => {
    expect(dits(l({ haut: 0.3, x: 10 }), l({ haut: 1.1, x: 10 }))).toEqual(['Prise 16 A | Chambre, à 30 cm du sol', 'Prise 16 A | Chambre, à 110 cm du sol']);
    expect(dits(l({ haut: 0.3, x: 20 }), l({ haut: 0.3, x: 10 }))).toEqual(['Prise 16 A à droite | Chambre, au mur', 'Prise 16 A à gauche | Chambre, au mur']);
    expect(dits(l({ haut: 0.3, x: 9 }), l({ haut: 0.3, x: 10 }))).toEqual(['Prise 16 A 1 | Chambre, au mur', 'Prise 16 A 2 | Chambre, au mur']);
    expect(dits(l(), l(), l()).length).toBe(new Set(dits(l(), l(), l())).size);
  });
  it('deux différents ne changent pas', () => {
    const c = [l(), { libelle: 'Interrupteur', genre: 'Chambre, au mur' }];
    expect(direLesJumeaux(c)).toEqual(c);
  });
});

it('un vase sous la lampe : la lampe devient un anneau, et le vase se voit', () => {
  act(() => {
    st().ouvrirExemple();
    useScanStore.setState({ screen: 'result' });
  });
  const table = st().objects.find((o) => o.modele === 'tableRepas')!;
  monter();
  const ampoule = (id: string) => t!.root.findAll((n) => n.props?.testID === `lampe-${id}` && typeof n.type !== 'string')[0].findAllByType(Circle).find((n) => n.props.stroke === '#F5A300')!;
  expect(ampoule('exemple-dcl-repas').props.fill).not.toBe('none');
  act(() => {
    useScanStore.setState({
      objects: [...st().objects, { ...table, id: 'vase', category: 'plante', modele: 'vaseFleurs', width: 0.26, depth: 0.26, height: 0.4, transform: table.transform.map((v: number, i: number) => (i === 13 ? 0.96 : v)) } as never],
    });
  });
  expect(ampoule('exemple-dcl-repas').props.fill).toBe('none');
  // La table seule, le lit : la lampe reste pleine.
  expect(ampoule('exemple-dcl-salon').props.fill).not.toBe('none');
  expect(ampoule('exemple-dcl-chambre').props.fill).not.toBe('none');
});

it('toutes les places du vase autour de la lampe, ronde ou en barre', () => {
  const rond = { id: 'r', forme: 'rond' as const, at: { x: 0, z: 0 }, r: 0.2 };
  const barre = { id: 'b', forme: 'barre' as const, at: { x: 0, z: 0 }, long: 1.2, large: 0.1, angle: Math.PI / 2 };
  const a = (cx: number, cz: number, width = 0.26) => ({ cx, cz, width, depth: width });
  expect([...lampesSurUnObjet([rond, barre], [a(0, 0)])]).toEqual(['r', 'b']);
  expect([...lampesSurUnObjet([rond, barre], [a(0, 0.5)])]).toEqual(['b']);
  expect([...lampesSurUnObjet([rond, barre], [a(0.5, 0)])]).toEqual([]);
  // Un meuble n'est pas caché par une pastille : elle reste pleine.
  expect([...lampesSurUnObjet([rond, barre], [a(0, 0, 1.4)])]).toEqual([]);
});
