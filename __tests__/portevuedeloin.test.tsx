/**
 * UNE PETITE PORTE À CÔTÉ DE SON INTERRUPTEUR, PLAN VU DE LOIN. La cible d'un
 * appareil garde la taille d'un doigt quand le plan rapetisse, et il passe avant
 * la porte : dans un grand logement, elle la couvrait presque entière, et
 * toucher la porte ouvrait l'interrupteur. Le plus proche du doigt l'emporte ;
 * le symbole dessiné, touché, reste à lui.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import { Circle, G, Line } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { aLEcran } from '../tools/epreuves/feuille';

type Px = { x: number; y: number };
type Noeud = TestRenderer.ReactTestInstance;
beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let arbre: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => arbre.unmount()));

/** Le plan de l'écran, seul, avec ses propres réglages : ce que le doigt ouvre se note au lieu de s'ouvrir. */
let ouvert: string | null = null;
function monter(largeur: number) {
  act(() => {
    useUsage.setState({ modeElec: true });
    useScanStore.getState().reset();
    useScanStore.getState().ouvrirExemple();
    const { walls } = useScanStore.getState();
    // Un mur au loin : le même appartement, dans un relevé de cette largeur.
    if (largeur > 8) useScanStore.setState({ walls: [...walls, { ...walls[0], id: 'loin', a: { x: largeur, z: 0 }, b: { x: largeur, z: 6 } }] });
    arbre = TestRenderer.create(<ResultScreen />);
  });
  const props = arbre.root.findByType(FloorplanEditor).props as React.ComponentProps<typeof FloorplanEditor>;
  act(() => {
    arbre.unmount();
    arbre = TestRenderer.create(
      <FloorplanEditor {...props} onSelectOpening={(id) => (ouvert = id)} onSelectFixture={(id) => (ouvert = id)} onSelectObject={(id) => (ouvert = id)} />,
    );
  });
  act(() => {
    for (const n of arbre.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 640 } } });
  });
}
const rond = (n: Noeud) => {
  const c = aLEcran(n, { x: n.props.cx, y: n.props.cy });
  const bord = aLEcran(n, { x: n.props.cx + n.props.r, y: n.props.cy });
  return { ...c, r: Math.hypot(bord.x - c.x, bord.y - c.y) };
};
/** Les cibles des appareils, telles que dessinées : le rond transparent, et le geste qui le porte. */
const appareils = () =>
  arbre.root
    .findAll((n) => n.type === (Circle as unknown) && n.props.fill === 'transparent' && n.parent?.props.mini === 18)
    .map((n) => {
      let g = n.parent!;
      while (typeof g.props.onPress !== 'function') g = g.parent!;
      return { ...rond(n), appuyer: () => g.props.onPress({ nativeEvent: {} }) };
    });
const baie = (id: string) => {
  const g = arbre.root.findAll((n) => n.type === (G as unknown) && n.props.testID === `baie-${id}` && typeof n.props.onPress === 'function')[0];
  const l = g.findAllByType(Line).find((n) => n.props.stroke === 'transparent')!;
  return { a: aLEcran(l, { x: l.props.x1, y: l.props.y1 }), b: aLEcran(l, { x: l.props.x2, y: l.props.y2 }), appuyer: () => g.props.onPress() };
};
/** Un doigt posé là, puis levé : l'appareil est dessiné par-dessus la porte, il reçoit l'appui le premier. */
const toucher = (p: Px, porte: ReturnType<typeof baie>, ronds: ReturnType<typeof appareils>) => {
  const hote = arbre.root.findAllByType(View).find((n) => typeof n.props.onTouchStart === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')!;
  const nativeEvent = { touches: [{ identifier: 0, pageX: p.x, pageY: p.y, locationX: p.x, locationY: p.y }], pageX: p.x, pageY: p.y, locationX: p.x, locationY: p.y };
  ouvert = null;
  act(() => hote.props.onTouchStart({ nativeEvent, touchHistory: { touchBank: [], numberActiveTouches: 1, mostRecentTimeStamp: 1 } }));
  act(() => (ronds.filter((r) => Math.hypot(r.x - p.x, r.y - p.y) <= r.r).at(-1) ?? porte).appuyer());
  return ouvert;
};
/** La part des appuis autour de la porte, à ces écarts de son trait, qui l'ouvrent, et celle que couvrent les appareils. */
const mesurer = (id: string, ecarts: number[]) => {
  const porte = baie(id);
  const ronds = appareils();
  const long = Math.hypot(porte.b.x - porte.a.x, porte.b.y - porte.a.y);
  const u = { x: (porte.b.x - porte.a.x) / long, y: (porte.b.y - porte.a.y) / long };
  let [n, couverts, siens] = [0, 0, 0];
  for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    for (const d of ecarts) {
      const p = { x: porte.a.x + u.x * long * t - u.y * d, y: porte.a.y + u.y * long * t + u.x * d };
      n++;
      if (ronds.some((r) => Math.hypot(r.x - p.x, r.y - p.y) <= r.r)) couverts++;
      if (toucher(p, porte, ronds) === id) siens++;
    }
  }
  return { long, couverts: couverts / n, siens: siens / n };
};

const PORTES = ['porte-sde', 'porte-bureau', 'porte-chambre'];

it.each([
  [8, 'sa cible entière', [-11, -5, 0, 5, 11]],
  [18, 'sa cible entière', [-11, -5, 0, 5, 11]],
  // Trente mètres sur l'écran : la porte fait sept points, et ses voisines sont dans sa cible. Son dessin, lui, est à elle.
  [30, 'son dessin', [-2, 0, 2]],
])('relevé large de %i m : chaque petite porte garde plus de la moitié des appuis sur %s', (largeur, _, ecarts) => {
  monter(largeur);
  const vus = PORTES.map((id) => ({ id, ...mesurer(id, ecarts) }));
  // La mesure, lisible dans le journal des épreuves.
  process.stdout.write(vus.map((v) => `${largeur} m ${v.id} : ${v.long.toFixed(0)} pt, couverte ${Math.round(v.couverts * 100)} %, à elle ${Math.round(v.siens * 100)} %\n`).join(''));
  for (const v of vus) expect([v.id, v.siens > 0.5]).toEqual([v.id, true]);
});

it.each([8, 30])('relevé large de %i m : le symbole de l’interrupteur, touché, n’ouvre pas la porte', (largeur) => {
  monter(largeur);
  const ronds = appareils();
  const porte = baie('porte-sde');
  const loin = (r: Px) => Math.hypot(r.x - porte.b.x, r.y - porte.b.y);
  const inter = ronds.reduce((m, r) => (loin(r) < loin(m) ? r : m));
  expect(toucher(inter, porte, [inter])).not.toBe('porte-sde');
});
