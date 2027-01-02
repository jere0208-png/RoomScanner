/**
 * LA CRÉDENCE ET LA TÊTE DE LIT ONT LEUR FICHE — constat du 02/01/2027 : on
 * choisissait une crédence, le bandeau disait « Crédence posée », la fiche
 * ouverte était celle de l'évier, et son « Retirer » enlevait l'évier.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ReglagesMeuble } from '../src/components/ReglagesMeuble';
import { StripBar } from '../src/components/StripBar';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { CATALOG_ITEMS } from '../src/geometry/catalogue';
import { precision } from '../src/geometry/precisions';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useAstuce } from '../src/ui/astuce';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
const st = () => useScanStore.getState();
let t: TestRenderer.ReactTestRenderer;
beforeEach(() => {
  act(() => st().ouvrirExemple());
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  act(() => {
    for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 800 } } });
  });
});
afterEach(() => act(() => t.unmount()));

const choisir = (cle: string) => act(() => t.root.findByType(FurnitureSheet).props.onPick(CATALOG_ITEMS.find((i) => i.key === cle)!));
const fiche = () => t.root.findAllByType(StripBar)[0]?.props as React.ComponentProps<typeof StripBar>;
const retirer = () => act(() => fiche().actions.find((a) => a.mot === 'Retirer')!.onPress());
const choix = () => t.root.findByType(ReglagesMeuble).props;

describe.each([
  ['credence', 'Credence', 'Crédence', 'sans', 'Sans crédence'],
  ['teteLit', 'Tete', 'Tête de lit', undefined, 'D’origine'],
] as const)('%s', (modele, cle, titre, ote, mot) => {
  const portee = () => st().objects.map((o) => precision(o.attributes, cle)).filter((v, i, a) => v && a.indexOf(v) === i);

  it('sa fiche porte son nom et ses choix à elle, de quoi l’ôter compris', () => {
    const avant = st().objects.length;
    choisir(modele);
    expect(st().objects).toHaveLength(avant);
    expect(fiche().strong).toBe(titre);
    expect(choix().reglages[0].cle).toBe(cle);
    expect(choix().reglages[0].choix.map((c: { nom: string }) => c.nom)).toContain(mot);
    expect(choix().reglages.every((r: { nom: string }) => /tête|crédence/i.test(r.nom))).toBe(true);
  });

  it('« Retirer » l’enlève seule, et un « Annuler » la rend', () => {
    choisir(modele);
    const pose = portee();
    const meubles = st().objects.map((o) => o.id);
    retirer();
    expect(st().objects.map((o) => o.id)).toEqual(meubles);
    expect(portee()).toEqual(ote ? [ote] : []);
    expect(useAstuce.getState().courante?.texte).toBe(`${titre} retirée.`);
    act(() => st().undo());
    expect(portee()).toEqual(pose);
  });

  it('le meuble touché ensuite retrouve sa fiche à lui', () => {
    choisir(modele);
    const porteur = t.root.findByType(FloorplanEditor).props.selectedObjectId;
    act(() => fiche().onFermer!());
    act(() => t.root.findByType(FloorplanEditor).props.onSelectObject(porteur));
    expect(fiche().strong).not.toBe(titre);
  });
});
