/**
 * FACE AU MUR ET DANS « QUEL MEUBLE ? » — demandé par le design (1/01/2027) : le
 * pointillé de la chaise barrait « Bureau 75 », et le meuble TV avait deux portes
 * là où « Décorer » lui montre une niche.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Path, Rect } from 'react-native-svg';
import { PileDeFace } from '../src/components/PileDeFace';
import { placerLesNoms, type Silhouette } from '../src/geometry/nomsDeFace';

const s = (x0: number, x1: number, y0: number, y1: number): Silhouette => ({ x0, x1, y0, y1 });
const BUREAU = s(200, 274, 150, 200);
/** La place prise par « Bureau 75 » : dix signes de 4,9 points. */
const boite = ({ x, y }: { x: number; y: number }, n = 10) => s(x - n * 2.45, x + n * 2.45, y - 7, y + 2);
const barre = (q: Silhouette, b: Silhouette) =>
  q.x0 < b.x1 && q.x1 > b.x0 && q.y0 < b.y1 && q.y1 > b.y0 && !(q.x0 <= b.x0 && q.x1 >= b.x1 && q.y0 <= b.y0 && q.y1 >= b.y1);

describe('Le nom face au mur', () => {
  it('ne bouge pas quand rien ne le barre', () => {
    expect(placerLesNoms([BUREAU], [['Bureau 75']])).toEqual([{ x: 237, y: 162 }]);
  });
  it('glisse de côté quand la chaise laisse la place', () => {
    const [b, chaise] = [s(200, 300, 150, 200), s(206, 236, 140, 200)];
    const [p] = placerLesNoms([b, chaise], [['Bureau 75'], null]);
    expect(barre(chaise, boite(p!))).toBe(false);
    expect(boite(p!).x1).toBeLessThan(b.x1);
    expect(p!.y).toBe(162);
  });
  it('descend quand la chaise est plus basse que lui', () => {
    const chaise = s(222, 252, 140, 158);
    const [p] = placerLesNoms([BUREAU, chaise], [['Bureau 75'], null]);
    expect(barre(chaise, boite(p!))).toBe(false);
    expect(p!.y).toBeGreaterThan(162);
    expect(p!.y).toBeLessThan(200);
  });
  it('monte au-dessus des deux quand la chaise le coupe de haut en bas', () => {
    const chaise = s(222, 252, 140, 200);
    const [p] = placerLesNoms([BUREAU, chaise], [['Bureau 75'], null]);
    expect(p!.x).toBe(237);
    expect(p!.y).toBeLessThan(140);
    expect(barre(chaise, boite(p!))).toBe(false);
  });
  it('deux noms ne s’écrivent pas l’un sur l’autre', () => {
    const [a, b] = placerLesNoms([BUREAU, s(190, 290, 148, 200)], [['Bureau 75'], ['Buffet 76']]);
    const [x, y] = [boite(a!), boite(b!)];
    expect(x.x0 < y.x1 && x.x1 > y.x0 && x.y0 < y.y1 && x.y1 > y.y0).toBe(false);
  });
});

it('« Quel meuble ? » : le meuble TV a une niche au milieu, le rangement ses deux portes', () => {
  const dessin = (modele?: string) => {
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(
        <PileDeFace
          face={[{ id: 't', u0: 0.2, u1: 1.4, y0: 0.5, y1: 1.2, category: 'television' }, { id: 'm', u0: 0, u1: 1.6, y0: 0, y1: 0.5, category: 'storage', modele }]}
          lignes={['t', 'm']} hauteur={132} montre={null} onMontrer={() => {}} onChoisir={() => {}} />,
      );
    });
    return { rects: t.root.findAllByType(Rect).length, traits: t.root.findAllByType(Path).map((p) => p.props.d).join(' ') };
  };
  const [tv, rangement] = [dessin('meubleTv'), dessin()];
  expect(tv.rects).toBe(rangement.rects + 1);
  expect(tv.traits).not.toBe(rangement.traits);
});
