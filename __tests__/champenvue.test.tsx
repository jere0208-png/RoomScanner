/**
 * LE CHAMP QU'ON REMPLIT RESTE EN VUE.
 *
 * Relevé du juge de la cohérence, sur un iPhone de 375 × 667 : dans « Pièce
 * sur mesure », toucher « Nom de la pièce » levait le clavier, la feuille se
 * raccourcissait, et le champ restait dessous. On tapait sans voir.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Keyboard, ScrollView, TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { SheetShell, versLeChamp } from '../src/components/Sheet';

describe('de combien défiler', () => {
  const vue = { haut: 100, bas: 300 };
  it('rien du tout quand le champ est déjà visible, même au ras', () => {
    expect(versLeChamp({ haut: 150, bas: 194 }, vue)).toBe(0);
    expect(versLeChamp({ haut: 256, bas: 300 }, vue)).toBe(0);
  });
  it('juste ce qu’il faut quand il est dessous, avec un peu d’air', () => {
    expect(versLeChamp({ haut: 330, bas: 374 }, vue)).toBeGreaterThan(74);
    expect(versLeChamp({ haut: 330, bas: 374 }, vue)).toBeLessThan(100);
  });
  it('on remonte quand il est dessus', () => {
    expect(versLeChamp({ haut: 60, bas: 104 }, vue)).toBeLessThan(-40);
  });
  it('un champ plus haut que la place montre son début', () => {
    const d = versLeChamp({ haut: 320, bas: 720 }, vue);
    expect(320 - d).toBeGreaterThanOrEqual(vue.haut);
    expect(320 - d).toBeLessThan(vue.bas);
  });
});

describe('dans la feuille', () => {
  let t: TestRenderer.ReactTestRenderer;
  const mesure = (y: number, h: number) => ({
    measureInWindow: (f: (x: number, y: number, l: number, h: number) => void) => f(0, y, 300, h),
  });
  const rejouer = ({ clavier, champ }: { clavier: boolean; champ: number | null }) => {
    jest
      .spyOn(Keyboard, 'metrics')
      .mockReturnValue(clavier ? { screenX: 0, screenY: 700, width: 375, height: 300 } : undefined);
    jest
      .spyOn(TextInput.State, 'currentlyFocusedInput')
      .mockReturnValue(champ === null ? (null as never) : (mesure(champ, 44) as never));
    act(() => {
      t = TestRenderer.create(
        <SheetShell visible onClose={() => {}}>
          <TextInput />
        </SheetShell>,
      );
    });
    const liste = t.root.findAllByType(ScrollView)[0];
    const defiler = jest.fn();
    Object.assign(liste.instance, mesure(100, 200), { scrollTo: defiler });
    act(() => liste.props.onScroll({ nativeEvent: { contentOffset: { x: 0, y: 40 } } }));
    act(() => liste.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 200 } } }));
    return defiler;
  };
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    act(() => t.unmount());
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('le champ caché revient en vue, à partir de là où l’on en était', () => {
    const defiler = rejouer({ clavier: true, champ: 330 });
    expect(defiler).toHaveBeenCalledTimes(1);
    expect(defiler.mock.calls[0][0].y).toBe(40 + versLeChamp({ haut: 330, bas: 374 }, { haut: 100, bas: 300 }));
  });
  it('déjà visible : la feuille ne bouge pas', () => {
    expect(rejouer({ clavier: true, champ: 150 })).not.toHaveBeenCalled();
  });
  it('sans clavier, ou sans champ actif : elle ne bouge pas non plus', () => {
    expect(rejouer({ clavier: false, champ: 330 })).not.toHaveBeenCalled();
    act(() => t.unmount());
    expect(rejouer({ clavier: true, champ: null })).not.toHaveBeenCalled();
  });
});
