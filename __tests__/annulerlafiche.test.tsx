/**
 * UNE FICHE OUVERTE AU TOUCHER, UNE RETOUCHE, LA FICHE SE FERME : on relit le
 * plan, et le bouton « Annuler » est parti avec l'Édition. Il fallait la rouvrir
 * pour se reprendre. Un message bref le porte, comme pour un mur retiré.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import { G, Rect } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { useAstuce } from '../src/ui/astuce';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let arbre: TestRenderer.ReactTestRenderer;
const monter = (modeElec: boolean) => {
  act(() => {
    useUsage.setState({ modeElec });
    st().reset();
    st().ouvrirExemple();
    useAstuce.setState({ courante: null, file: [] });
    arbre = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of arbre.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 520 } } });
  });
};
afterEach(() => act(() => arbre.unmount()));

const PORTE = 'porte-chambre';
const st = () => useScanStore.getState();
const teinte = () => st().openings.find((o) => o.id === PORTE)!.teintePorte ?? null;
const plan = () => arbre.root.findByType(FloorplanEditor).props;
/** Le mot des retours en arrière ; les autres conseils du plan ne regardent pas ce banc. */
const message = () => [useAstuce.getState().courante, ...useAstuce.getState().file].find((x) => x?.famille === 'historique') ?? null;
const toucher = (type: unknown, dit: (p: Record<string, unknown>) => boolean) => {
  const n = arbre.root.findAll((x) => x.type === type && typeof x.props.onPress === 'function' && dit(x.props))[0];
  expect(n).toBeDefined();
  act(() => n.props.onPress());
};
const toucherLaPorte = () => toucher(G, (p) => p.testID === `baie-${PORTE}`);
const toucherLeLit = () => toucher(Rect, (p) => /^Meuble Lit/.test(String(p.accessibilityLabel)));
const fermer = () => toucher(Rect, (p) => p.x === 0 && p.y === 0 && p.fill === 'transparent' && p.width === 390);
const sol = () => {
  const n = arbre.root.findAll((x) => typeof x.props.onPress === 'function').find((x) => x.findAll((y) => /^semis-/.test(String(y.props.testID ?? ''))).length > 0);
  act(() => n!.props.onPress());
};
const peindre = (t: string) => act(() => st().setTeintePorte(PORTE, t));

describe.each([
  ['au grand public', false],
  ['en mode Électricité', true],
])('après une retouche, « Annuler » est dans le message, %s', (_mode, modeElec) => {
  it.each([
    ['le vide', fermer],
    ['le sol', sol],
  ])('fermée par %s : on relit, et l’appui rend la porte d’avant', (_, partir) => {
    monter(modeElec);
    const avant = teinte();
    toucherLaPorte();
    peindre('#71503A');
    expect(message()).toBeNull();
    partir();
    expect(plan().editable).toBe(false);
    expect([message()?.texte, message()?.action?.label]).toEqual(['Plan modifié.', 'Annuler']);
    act(() => message()!.action!.faire());
    expect(teinte()).toBe(avant);
    expect([plan().editable, st().dirty]).toEqual([false, false]);
  });

  it('ouvrir et refermer ne dit rien, une couleur remise non plus', () => {
    monter(modeElec);
    const avant = teinte();
    toucherLaPorte();
    fermer();
    expect(message()).toBeNull();
    toucherLaPorte();
    peindre('#71503A');
    act(() => st().undo());
    expect(teinte()).toBe(avant);
    fermer();
    expect(message()).toBeNull();
  });

  it('plusieurs retouches se défont ensemble ; ce qui précédait l’appui reste', () => {
    monter(modeElec);
    act(() => st().setWallHeight(st().walls[0].id, 2.31));
    toucherLaPorte();
    peindre('#111111');
    peindre('#222222');
    toucherLeLit();
    act(() => st().rotateObject(plan().selectedObjectId!));
    const lit = plan().selectedObjectId!;
    const tourne = JSON.stringify(st().objects.find((o) => o.id === lit));
    fermer();
    act(() => message()!.action!.faire());
    expect(teinte()).not.toBe('#111111');
    expect(teinte()).not.toBe('#222222');
    expect(JSON.stringify(st().objects.find((o) => o.id === lit))).not.toBe(tourne);
    expect(st().walls[0].height).toBe(2.31);
    expect(st().canUndo).toBe(true);
  });
});

it('ouverte par le bouton « Édition », elle ne dit rien : « Annuler » est à l’écran', () => {
  monter(false);
  act(() => arbre.root.findAll((n) => n.props.accessibilityLabel === 'Édition' && typeof n.props.onPress === 'function')[0].props.onPress());
  act(() => jest.advanceTimersByTime(500));
  toucherLaPorte();
  peindre('#71503A');
  fermer();
  expect(plan().editable).toBe(true);
  expect(message()).toBeNull();
});
