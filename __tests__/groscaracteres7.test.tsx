/**
 * TEXTE PLUS GRAND, À 375 DE LARGE — tour 8 : ce qui débordait encore.
 *
 * Relevé au banc, à 200 % : la carte d'un meuble cachait le bas du plan,
 * « Meu… » à l'accueil, « Reprendre » hors de l'écran, « Depuis le mur »
 * écrasé. Et en taille normale, « Du sol » seul sur sa ligne.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

let mockGrossissement = 1;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 375, height: 667, scale: 2, fontScale: mockGrossissement }),
}));

import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { motsDeLaFin } from '../src/components/FinDuScan';
import { CoupeSheet, MurNeufSheet } from '../src/components/MurNeufSheet';
import { ObjectBar } from '../src/components/ObjectBar';
import { posesDeMur, roomParts, type WallSeg } from '../src/geometry/floorplan';
import { HomeScreen } from '../src/screens/HomeScreen';
import { getStyles } from '../src/screens/result/styles';
import { useAccountStore } from '../src/store/accountStore';
import { useNotifications } from '../src/store/notifications';
import { useScanStore } from '../src/store/scanStore';
import { PLAFOND_BARRE, light } from '../src/theme';

type Noeud = TestRenderer.ReactTestInstance;
const rien = () => {};
let arbre: TestRenderer.ReactTestRenderer | null = null;
const monter = (e: React.ReactElement, gros = 1) => {
  mockGrossissement = gros;
  act(() => arbre?.unmount());
  act(() => {
    arbre = TestRenderer.create(e);
  });
  return arbre!.root;
};
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  mockGrossissement = 1;
  jest.useRealTimers();
});
const plat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;
const mots = (n: Noeud) => [n.props.children].flat(9).join('');
const texte = (r: Noeud, mot: string) => r.findAllByType(Text).find((x) => mots(x) === mot)!;
const boutons = (r: Noeud, nom: RegExp) =>
  r.findAll((n) => nom.test(String(n.props?.accessibilityLabel)) && typeof n.props?.onPress === 'function', { deep: false });

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1',
});
const CHAMBRE = [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0)];

describe('la carte d’un meuble', () => {
  const styles = getStyles(light) as unknown as Record<string, object>;
  const LIT = { id: 'l', category: 'bed', width: 1.6, depth: 2, height: 0.5, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0.25, 0, 1] };
  const carte = (plus: object = {}) => (
    <ObjectBar object={{ ...LIT, ...plus } as never} styles={styles} palette={light} onPrompt={rien} onResize={rien} onHeight={rien} onNudge={rien} />
  );

  it('ne grandit presque pas avec le texte : elle est posée sur le plan', () => {
    const r = monter(carte(), 2);
    expect(texte(r, 'Du sol').props.maxFontSizeMultiplier).toBeLessThanOrEqual(PLAFOND_BARRE);
    expect(texte(r, '1 cm · maintenir').props.maxFontSizeMultiplier).toBe(1);
    expect(texte(monter(carte({ verrou: true }), 2), 'Verrouillé : il ne bouge plus.').props.maxFontSizeMultiplier).toBe(PLAFOND_BARRE);
  });

  it('garde ses quatre cotes sur une rangée à 375 de large, « Du sol » compris', () => {
    const r = monter(carte());
    const cotes = ['Largeur', 'Profondeur', 'Hauteur du meuble', 'Hauteur de pose'].map(
      (nom) => r.findAll((n) => n.props?.accessibilityLabel === nom && typeof n.props?.onPress === 'function')[0],
    );
    expect(cotes.map(Boolean)).toEqual([true, true, true, true]);
    /* 0,62 : la largeur d'un signe, comptée large. La carte perd 12 points de
       marge, 92 de bouton « + » à sa droite et 24 de bord. */
    const large = (n: Noeud) => {
      const st = plat(n.props.style);
      const signes = n.findAllByType(Text);
      const interieur = signes.reduce((x, t) => x + mots(t).length * (plat(t.props.style).fontSize as number) * 0.62, 0);
      return interieur + 2 * (st.paddingHorizontal as number) + (signes.length - 1) * (st.gap as number);
    };
    expect(cotes.reduce((x, n) => x + large(n), 0) + 3 * 4).toBeLessThanOrEqual(375 - 12 - 92 - 24);
  });
});

describe('l’accueil', () => {
  beforeEach(() => {
    useAccountStore.setState({ compte: null, pro: false });
    useNotifications.setState({ charge: true, recus: [], lus: [], supprimes: [] });
    useScanStore.setState({
      screen: 'home', supported: true, error: null, saves: [],
      brouillon: { at: Date.now(), name: 'Salon', walls: CHAMBRE, openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], photos: [], modelPath: null } as never,
    });
  });

  it('« Meubler » ne se coupe plus', () => {
    expect(texte(monter(<HomeScreen />, 2), 'Meubler').props.maxFontSizeMultiplier).toBe(1.3);
  });

  it('« Reprendre » reste en bas de l’écran quand la page défile', () => {
    const dansLeDefilement = (r: Noeud) => boutons(r.findAllByType(ScrollView)[0], /^Reprendre/).length;
    const normal = monter(<HomeScreen />);
    expect([boutons(normal, /^Reprendre/).length, dansLeDefilement(normal)]).toEqual([1, 1]);
    const gros = monter(<HomeScreen />, 2);
    expect([boutons(gros, /^Reprendre/).length, dansLeDefilement(gros)]).toEqual([1, 0]);
  });
});

describe('la cote et son bouton', () => {
  const autour = (r: Noeud, id: string) => {
    const saisie = r.findAll((n) => n.props?.testID === id && typeof n.type === 'string')[0];
    const hotes: Noeud[] = [];
    for (let p = saisie.parent; p && hotes.length < 2; p = p.parent) if (typeof p.type === 'string') hotes.push(p);
    return { champ: plat(hotes[0].props.style), ligne: plat(hotes[1].props.style) };
  };
  const murs = [mur('long', 0, 0, 5, 0)];
  const feuilles: [string, React.ReactElement][] = [
    ['champ-coupe', <CoupeSheet part={roomParts(CHAMBRE, [{ id: 'r1', wallIds: CHAMBRE.map((w) => w.id) }] as never)[0]} walls={CHAMBRE} onClose={rien} onCouper={rien} />],
    ['champ-depuis', <MurNeufSheet pose={{ ...posesDeMur(murs)[0], genre: 't' } as never} walls={murs} onClose={rien} onPoser={rien} />],
  ];
  it.each(feuilles)('« %s » garde sa largeur : le bouton passe dessous en gros texte', (id, feuille) => {
    const normal = autour(monter(feuille), id);
    expect([normal.ligne.flexWrap, normal.champ.minWidth]).toEqual([undefined, undefined]);
    const gros = autour(monter(feuille, 2), id);
    expect([gros.ligne.flexWrap, gros.champ.minWidth]).toEqual(['wrap', 140]);
  });
});

it('la page de fin ne laisse pas de point seul au bout d’une ligne', () => {
  const fin = { genre: 'neuf', niveau: 0, incomplet: false, plan: null, nom: 'x' } as never;
  const { phrase } = motsDeLaFin(fin, { pieces: 2, surface: '48', plafond: 'plafond à 2,50 m', traits: 0 });
  // Le seul endroit où la ligne se coupe est AVANT le point.
  expect(phrase.split(' ')).toEqual(['2\u00a0pièces', '·\u00a048\u00a0m²', '·\u00a0plafond\u00a0à\u00a02,50\u00a0m']);
});
