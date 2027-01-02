/**
 * UNE COTE N'ÉCRIT SUR AUCUN MUR, NI SUR LE CADRE D'UN NOM — superviseur design,
 * 02/01/2027 : « une cote perce le mur ». La chambre ajoutée à l'exemple laissait
 * un pan de 1,06 m, plus court que son chiffre : la plaque blanche débordait sur
 * le mur d'à côté et y ouvrait un faux trou.
 *
 * On lit le dessin lui-même : chaque chiffre, tourné comme il est écrit, contre
 * le poché tel que le plan le noircit. Quatre logements, chaque pièce toute prête
 * ajoutée, deux modes, trois largeurs d'iPhone.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import { Path, Rect, Text as SvgText } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { plaqueSurLeMur } from '../src/geometry/cotes';
import { useScanStore } from '../src/store/scanStore';
import { aLEcran } from '../tools/epreuves/feuille';

type Px = { x: number; y: number };
let t: TestRenderer.ReactTestRenderer;
beforeAll(() => jest.useFakeTimers());
afterEach(() => act(() => t.unmount()));
afterAll(() => jest.useRealTimers());
const st = () => useScanStore.getState();

const PLANS: Record<string, () => void> = {
  exemple: () => st().ouvrirExemple(),
  studio: () => st().ouvrirLogement('studio'),
  t2: () => st().ouvrirLogement('t2'),
  t3: () => st().ouvrirLogement('t3'),
};
const PIECES: [string, number, number][] = [['Chambre', 3.4, 3], ['Séjour', 5, 4], ['Salle de bains', 2.4, 2], ['WC', 1.4, 0.9]];

const plan = (largeur: number, editable: boolean, choisie?: string, haut = largeur * 1.5) => {
  act(() => {
    t = TestRenderer.create(
      <FloorplanEditor showMeasures editable={editable} selectedWallId={null} onSelectWall={() => {}} selectedRoomId={choisie ?? null} showCeiling={false} />,
    );
  });
  act(() => t.root.findAllByType(View)[0].props.onLayout?.({ nativeEvent: { layout: { width: largeur, height: haut } } }));
  act(() => { jest.advanceTimersByTime(1000); });
};
/** Les contours du poché, à l'écran. */
const poche = (): Px[][] =>
  t.root
    .findAllByType(Path)
    .filter((n) => n.props.testID === 'poche-des-murs')
    .flatMap((n) => String(n.props.d).split('M').filter(Boolean).map((m) => m.replace(/Z/g, '').trim().split(/[L\s,]+/).filter(Boolean).map(Number)).map((v) => Array.from({ length: v.length / 2 }, (_, i) => aLEcran(n, { x: v[2 * i], y: v[2 * i + 1] }))));
const surUnMur = (p: Px, murs: Px[][]) => {
  let d = false;
  for (const m of murs) for (let i = 0, j = m.length - 1; i < m.length; j = i++) if (m[i].y > p.y !== m[j].y > p.y && p.x < ((m[j].x - m[i].x) * (p.y - m[i].y)) / (m[j].y - m[i].y) + m[i].x) d = !d;
  return d;
};
/** Les cotes des murs : leur chiffre, et une grille de points sur leur plaque. */
const cotes = () =>
  t.root
    .findAllByType(SvgText)
    .map((n) => ({ n, mot: [n.props.children].flat().join('') }))
    .filter(({ mot }) => /^\d+,\d\d m$/.test(mot))
    .map(({ n, mot }) => {
      const f = Number(n.props.fontSize);
      // Le chiffre tourne autour du milieu de sa plaque ; droit, ce milieu est au-dessus de sa ligne d'écriture.
      const [deg, x, y] = /rotate\(([^)]+)\)/.exec(String(n.props.transform ?? ''))?.[1].split(',').map(Number) ?? [0, Number(n.props.x), Number(n.props.y) - f * 0.35];
      const r = (deg * Math.PI) / 180;
      const l = (mot.length * f * 0.55) / 2 + 1;
      const grille = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].flatMap((u) => [-0.35, 0, 0.35].map((v) => {
        const [a, b] = [u * l, v * f];
        return aLEcran(n, { x: x + a * Math.cos(r) - b * Math.sin(r), y: y + a * Math.sin(r) + b * Math.cos(r) });
      }));
      return { mot, grille };
    });
const fautes = () => {
  const murs = poche();
  expect(murs.length).toBeGreaterThan(0);
  const c = cotes();
  return { nombre: c.length, dessus: c.filter(({ grille }) => grille.some((p) => surUnMur(p, murs))).map(({ mot }) => mot) };
};

describe.each(Object.keys(PLANS))('%s, et chaque pièce qu’on lui ajoute', (nom) => {
  it.each([['tel quel', 0, 0] as [string, number, number], ...PIECES])('%s', (piece, l, p) => {
    act(() => {
      st().reset();
      PLANS[nom]();
      if (l) expect(st().poserUnePiece(l, p, piece)).toBeTruthy();
    });
    for (const largeur of [375, 393, 430]) {
      for (const editable of [false, true]) {
        plan(largeur, editable);
        const f = fautes();
        expect(f.nombre).toBeGreaterThan(3);
        expect([largeur, editable, f.dessus]).toEqual([largeur, editable, []]);
        act(() => t.unmount());
      }
    }
    plan(393, false);
  });
});

it('le cadre bleu de la pièce choisie ne mord aucune cote', () => {
  act(() => { st().reset(); st().ouvrirExemple(); st().poserUnePiece(3.4, 3, 'Chambre'); });
  const mordus: string[] = [];
  for (const r of st().rooms) for (const [largeur, haut] of [[375, 520], [393, 600], [393, 700], [430, 780]]) {
    plan(largeur, true, r.id, haut);
    const cadres = t.root.findAllByType(Rect).filter((n) => Number(n.props.rx) === 5 && n.props.fillOpacity === 0 && n.props.stroke !== 'none');
    expect([r.name, cadres.length]).toEqual([r.name, 1]);
    const [c] = cadres;
    const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) => Number(c.props[k]));
    const [a, b] = [aLEcran(c, { x, y }), aLEcran(c, { x: x + w, y: y + h })];
    for (const { mot, grille } of cotes()) if (grille.some((p) => p.x > a.x && p.x < b.x && p.y > a.y && p.y < b.y)) mordus.push(`${largeur} × ${haut}, ${r.name} : ${mot}`);
    act(() => t.unmount());
  }
  expect(mordus).toEqual([]);
  plan(393, false);
});

it('un chiffre tourné se juge tourné', () => {
  const mur = [{ x: 0, y: 20 }, { x: 100, y: 20 }, { x: 100, y: 30 }, { x: 0, y: 30 }];
  act(() => { st().ouvrirExemple(); });
  plan(393, false);
  expect(plaqueSurLeMur({ x: 50, y: 10 }, 40, 10, 0, mur)).toBe(false);
  expect(plaqueSurLeMur({ x: 50, y: 10 }, 40, 10, 90, mur)).toBe(true);
  expect(plaqueSurLeMur({ x: 50, y: 10 }, 40, 10, 45, mur)).toBe(true);
});
