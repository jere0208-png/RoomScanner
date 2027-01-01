/**
 * CE QUI PART SE DIT PAR SON NOM — trois lecteurs neufs craignent la
 * corbeille : « peut-on revenir ? » Le meuble partait sans un mot ; il se dit
 * maintenant, avec « Annuler », comme le mur.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import type { ObjectData } from 'react-native-room-scan';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { catalogItem } from '../src/geometry/catalogue';
import { ResultScreen } from '../src/screens/ResultScreen';
import { phraseDuRetrait } from '../src/store/libelleDuGeste';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';

const st = () => useScanStore.getState();
function meuble(id: string, modele: string, x: number, z: number, cap = 0, plus: object = {}): ObjectData {
  const m = catalogItem(modele)!;
  const c = Math.cos((cap * Math.PI) / 180);
  return {
    id, category: m.category, modele, roomId: 'r1', width: m.w, depth: m.d, height: m.h,
    transform: [c, 0, 0, 0, 0, 1, 0, 0, 0, 0, c, 0, x, m.h / 2, z, 1], ...plus,
  } as ObjectData;
}
const table = meuble('t', 'tableRepas', 3, 3);

let t: TestRenderer.ReactTestRenderer;
const mesurer = () =>
  act(() => {
    for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 620 } } });
  });
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => t?.unmount());
  jest.clearAllTimers();
  jest.useRealTimers();
});

describe('ce qui part se dit par son nom', () => {
  const rooms = [{ id: 'r1', name: 'Séjour' }] as never;
  const dit = (partis: ObjectData[], tous = partis) => phraseDuRetrait(partis, { tous, sol: 0, rooms });
  const chaises = [meuble('c1', 'chaise', 2.6, 2.25, 180), meuble('c2', 'chaise', 3.4, 2.25, 180)];

  it.each([
    ['un meuble', () => dit([meuble('a', 'armoire', 1, 0.4)]), 'Armoire 3 portes retirée.'],
    ['le nom tapé', () => dit([meuble('a', 'armoire', 1, 0.4, 0, { nom: 'Buffet de mamie' })]), '« Buffet de mamie » retiré.'],
    ['verrouillé', () => dit([meuble('a', 'armoire', 1, 0.4, 0, { verrou: true })]), 'Armoire 3 portes verrouillée retirée.'],
    ['la table et ses chaises', () => dit([table, ...chaises]), 'Table à manger et ses 2 chaises retirées.'],
    ['la table et une seule chaise', () => dit([table, chaises[0]]), 'Table à manger et sa chaise retirées.'],
    ['la table seule : ses chaises restent', () => dit([table], [table, ...chaises]), 'Table à manger retirée.'],
    ['un mélange', () => dit([table, ...chaises, meuble('a', 'armoire', 1, 0.4)]), '4 meubles retirés.'],
    ['un mélange, un verrouillé', () => dit([table, meuble('a', 'armoire', 1, 0.4, 0, { verrou: true })]), '2 meubles retirés, dont 1 verrouillé.'],
  ])('%s', (_nom, phrase, voulu) => expect(phrase()).toBe(voulu));

  it('à l’écran, tout de suite, avec « Annuler » qui le rend', () => {
    act(() => st().ouvrirExemple());
    const o = st().objects[1];
    jest.advanceTimersByTime(2000);
    act(() => { t = TestRenderer.create(<ResultScreen />); });
    mesurer();
    act(() => t.root.find((n) => n.props.label === 'Édition' && typeof n.props.onPress === 'function').props.onPress());
    act(() => useAstuce.setState({ courante: null, file: [] }));
    act(() => t.root.findByType(FloorplanEditor).props.onSelectObject(o.id));
    act(() => t.root.findAll((n) => n.props.accessibilityLabel === 'Retirer le meuble' && typeof n.props.onPress === 'function')[0].props.onPress());
    expect(st().objects.some((x) => x.id === o.id)).toBe(false);
    const mot = useAstuce.getState().courante!;
    expect(mot.texte).toMatch(/ retirée?s?\.$/);
    expect(mot.texte).not.toMatch(/^Meuble retiré/);
    expect(mot.action?.label).toBe('Annuler');
    act(() => mot.action!.faire());
    expect(st().objects.some((x) => x.id === o.id)).toBe(true);
  });
});
