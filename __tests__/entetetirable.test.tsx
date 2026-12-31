/**
 * UNE FEUILLE SE REFERME EN TIRANT SON EN-TÊTE, pas la seule barre grise.
 *
 * La barre fait quatre points de haut : on pose le doigt sur le titre, comme
 * dans les feuilles d'iOS, et rien ne venait. Le défilement et les boutons de
 * l'en-tête gardent leur doigt.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Pressable, ScrollView, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { CroixFermer } from '../src/components/CroixFermer';
import { SheetShell } from '../src/components/Sheet';
import { SupportSheet } from '../src/components/SupportSheet';
import { RoomNameSheet } from '../src/screens/result/RoomNameSheet';
import { PeintureSheet } from '../src/screens/result/PeintureSheet';
import { useAlerte } from '../src/ui/alerte';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
beforeEach(() => useAlerte.setState({ courante: null, file: [], hotes: [] }));
let t: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => t.unmount()));

/** L'historique de toucher que le répondeur de React Native tient. */
const ev = (x: number, y: number, yAvant: number, quand: number, avant: number) => ({
  // Un doigt posé : c'est ce qui remet le geste à zéro.
  nativeEvent: { touches: [{}], changedTouches: [], pageX: x, pageY: y, timestamp: quand },
  touchHistory: {
    numberActiveTouches: 1,
    indexOfSingleActiveTouch: 0,
    mostRecentTimeStamp: quand,
    touchBank: [{
      touchActive: true, startPageX: 100, startPageY: 0, startTimeStamp: 0,
      currentPageX: x, currentPageY: y, currentTimeStamp: quand,
      previousPageX: 100, previousPageY: yAvant, previousTimeStamp: avant,
    }],
  },
});
const monter = (e: React.ReactElement) => {
  act(() => { t = TestRenderer.create(e); });
  act(() => jest.advanceTimersByTime(300));
};
const hote = (id: string) => t.root.findAll((n) => n.props?.testID === id && typeof n.type === 'string');
const feuille = (fermer: () => void) => (
  <SheetShell visible onClose={fermer} entete={<Pressable accessibilityLabel="Partager"><Text>Titre</Text></Pressable>}>
    <Text>Contenu</Text>
  </SheetShell>
);

it('tirer le titre vers le bas referme la feuille', () => {
  const fermer = jest.fn();
  monter(feuille(fermer));
  act(() => hote('carte-feuille')[0].props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 400 } } }));
  const p = hote('entete-feuille')[0].props;
  act(() => p.onResponderGrant(ev(100, 0, 0, 1, 0)));
  act(() => p.onResponderMove(ev(100, 200, 0, 401, 1)));
  act(() => p.onResponderRelease(ev(100, 200, 200, 402, 401)));
  expect(fermer).toHaveBeenCalledTimes(1);
});

it('un bouton de l’en-tête garde son appui, même d’un doigt qui tremble', () => {
  monter(feuille(() => {}));
  /** Ce que l'en-tête demande quand le doigt posé sur le bouton bouge. */
  const prend = (x: number, y: number) => {
    const p = hote('entete-feuille')[0].props;
    p.onStartShouldSetResponderCapture(ev(100, 0, 0, 1, 0));
    // React Native mesure le chemin du doigt à la descente, et ne demande qu'à la remontée.
    const bouge = ev(x, y, 0, 50, 1);
    expect(p.onMoveShouldSetResponderCapture(bouge)).toBe(false);
    return p.onMoveShouldSetResponder(bouge);
  };
  expect(prend(100, 6)).toBe(false);
  // De côté, le doigt n'est pas pour elle.
  expect(prend(160, 30)).toBe(false);
  expect(prend(100, 40)).toBe(true);
  // La croix, elle, est posée hors de l'en-tête : aucun geste ne lui prend son doigt.
  expect(t.root.findAllByType(CroixFermer)).toHaveLength(1);
  expect(hote('entete-feuille')[0].findAllByType(CroixFermer)).toHaveLength(0);
});

it('l’en-tête n’est jamais dans ce qui défile', () => {
  for (const e of [
    feuille(() => {}),
    <SupportSheet visible fermer={() => {}} />,
    <RoomNameSheet visible nomActuel={null} onClose={() => {}} onChoose={() => {}} onOther={() => {}} />,
    <PeintureSheet visible nomPiece="la pièce" choisie={null} onChoisir={() => {}} onClose={() => {}} />,
  ]) {
    act(() => t?.unmount());
    monter(e);
    expect(hote('entete-feuille')).toHaveLength(1);
    for (const d of t.root.findAllByType(ScrollView)) {
      expect(d.findAll((n) => n.props?.testID === 'entete-feuille')).toHaveLength(0);
    }
  }
});
