/**
 * « COUPER », PARTOUT LE MÊME GESTE — testeur « simplicité » du tour 1. Le
 * bandeau de la pièce disait « Couper » et demandait le sens et la cote ; le
 * menu du nom disait « Scinder » et coupait aussitôt au milieu. Deux mots et
 * deux effets pour un même geste : le menu ouvre maintenant la même feuille,
 * et la coupe au milieu ne reste que pour une pièce sans contour fermé.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { ActionSheet, type ActionData } from '../src/components/Sheet';
import { CoupeSheet } from '../src/components/MurNeufSheet';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { appartementExemple } from '../src/data/exemple';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let t: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => t.unmount()));

const ex = appartementExemple();
const bureau = ex.rooms.find((r) => r.name === 'Bureau')!;

/** L'écran, hors édition, le menu du nom de cette pièce ouvert. */
function menuDuNom(plan: Partial<typeof ex> = {}) {
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T2', ...ex, photos: [], north: 0, ...plan } as never);
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => jest.advanceTimersByTime(300));
  act(() => t.root.findByType(FloorplanEditor).props.onEditRoomName(bureau.id));
  return (t.root.findByType(ActionSheet).props.data as ActionData).actions;
}

it('le menu du nom dit « Couper la pièce » et ouvre la feuille du bandeau, sans rien couper', () => {
  const actions = menuDuNom();
  expect(actions.map((a) => a.label)).not.toContain('Scinder la pièce');
  act(() => actions.find((a) => a.label === 'Couper la pièce')!.onPress!());
  expect(useScanStore.getState().rooms).toHaveLength(ex.rooms.length);
  expect(t.root.findByType(CoupeSheet).props.part?.roomId).toBe(bureau.id);
});

it('la coupe faite hors édition se dit, et se reprend d’un appui', () => {
  const actions = menuDuNom();
  act(() => actions.find((a) => a.label === 'Couper la pièce')!.onPress!());
  act(() =>
    t.root.findByType(CoupeSheet).props.onCouper({ sens: 'largeur', depuis: 1.2, epaisseur: 0.07, depuisAutre: false }),
  );
  expect(useScanStore.getState().rooms).toHaveLength(ex.rooms.length + 1);
  const mot = useAstuce.getState().courante!;
  expect(mot.texte).toBe('Pièce coupée.');
  act(() => mot.action!.faire());
  expect(useScanStore.getState().rooms).toHaveLength(ex.rooms.length);
});

it('une pièce réduite à une cloison n’a rien à coter : la feuille reste fermée', () => {
  const [garde] = bureau.wallIds!;
  const actions = menuDuNom({ walls: ex.walls.filter((w) => w.id === garde || !bureau.wallIds!.includes(w.id)) });
  act(() => actions.find((a) => a.label === 'Couper la pièce')!.onPress!());
  expect(t.root.findByType(CoupeSheet).props.part).toBeNull();
});
