/**
 * UN MUR COURT SE TRACE, UN DOIGT QUI TREMBLE N'EN TRACE PAS — défaut 7 du
 * débutant (01/01/2027). Il tire un décroché de soixante centimètres : sous
 * trente-deux points, le geste comptait pour un appui, et ne posait qu'un coin.
 *
 * Trente centimètres se tracent, à toute échelle où un doigt les voit. Ce qui
 * sépare le mur court de l'appui qui dérape : la course, et le TEMPS qu'on y met.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import { Rect } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import type { Pt, WallSeg } from '../src/geometry/floorplan';
import { courseDUnMur, lireLeGeste } from '../src/geometry/traceMurs';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const st = () => useScanStore.getState();
type Px = [number, number];
let arbre: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => arbre.unmount()));

const mettreEnPage = () =>
  act(() => {
    for (const n of arbre.root.findAllByType(View))
      if (typeof n.props.onLayout === 'function')
        n.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: n.props.testID === 'carte-du-trace' ? 200 : 844 } } });
  });
/** L'écran du plan, l'outil en main ; `piece` : sur un séjour de 5 × 4 déjà là. */
const ouvrir = (piece = false) => {
  act(() => {
    useAccountStore.setState({ plansUtilises: 0, pro: true, bonusEssais: 0 });
    st().reset();
    st().commencerAuClavier();
    if (piece) st().poserLeTrace([{ x: 0, z: 0 }, { x: 5, z: 0 }, { x: 5, z: 4 }, { x: 0, z: 4 }], { ferme: true });
    useScanStore.setState({ traceEnCours: { coins: [], accroches: [], aimant: true, epaisseur: 0.14 } });
    arbre = TestRenderer.create(<ResultScreen />);
  });
  mettreEnPage();
};
const zone = () => arbre.root.findAllByType(Rect).find((n) => n.props.accessibilityLabel === 'Tracer un mur')!;
const cadre = () =>
  arbre.root.findAllByType(View).find((n) => typeof n.props.onTouchStart === 'function' && typeof n.props.onLayout === 'function')!;
const calque = () => arbre.root.find((n) => typeof n.props?.versCadre === 'function' && !!n.props?.mapping);
const px = (p: Pt): Px => {
  const q = calque().props.mapping.toPx(p);
  return [q.x, q.y];
};
const evt = ([x, y]: Px, doigts = 1) => ({
  nativeEvent: { pageX: x, pageY: y, locationX: x, locationY: y, touches: Array.from({ length: doigts }, (_, i) => ({ identifier: i, pageX: x, pageY: y })) },
});
const poserLeDoigt = (p: Px) => {
  act(() => zone().props.onPressIn(evt(p)));
  act(() => cadre().props.onTouchStart(evt(p)));
};
/** Comme sur l'iPhone : l'évènement d'un glissé est VIDÉ sitôt traité (voir `placeDuDoigt`). */
const glisserVers = (p: Px, doigts = 1) =>
  act(() => {
    const e: { nativeEvent: ReturnType<typeof evt>['nativeEvent'] | null } = evt(p, doigts);
    zone().props.onResponderMove(e);
    e.nativeEvent = null;
  });
/** Le doigt suit `chemin` en `ms`, puis se lève. */
const doigt = (ms: number, ...chemin: Px[]) => {
  poserLeDoigt(chemin[0]);
  for (let i = 1; i < chemin.length; i++)
    for (let k = 1; k <= 5; k++) {
      act(() => { jest.advanceTimersByTime(ms / (5 * (chemin.length - 1))); });
      glisserVers([chemin[i - 1][0] + ((chemin[i][0] - chemin[i - 1][0]) * k) / 5, chemin[i - 1][1] + ((chemin[i][1] - chemin[i - 1][1]) * k) / 5]);
    }
  act(() => zone().props.onPressOut(evt(chemin[chemin.length - 1])));
};
const coins = () => st().traceEnCours?.coins ?? [];
/** Les coins posés, à l'écran, à un point près. */
const attendre = (...ou: Px[]) => {
  expect(coins()).toHaveLength(ou.length);
  coins().forEach((c, i) => {
    const q = px(c);
    expect(Math.hypot(q[0] - ou[i][0], q[1] - ou[i][1])).toBeLessThan(1.5);
  });
};


const long = () => { const [a, b] = coins(); return Math.hypot(b.x - a.x, b.z - a.z); };

describe('au doigt, sur l’écran entier', () => {
  it.each([0.3, 0.4, 0.6, 0.9])('un mur de %s m se trace, en l’air, dans les quatre sens', (m) => {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      ouvrir(true);
      const k = calque().props.mapping.scale as number;
      const d: Px = px({ x: 2.5, z: 2 });
      doigt(300, d, [d[0] + dx * m * k, d[1] + dy * m * k]);
      expect(coins()).toHaveLength(2);
      expect(Math.abs(long() - m)).toBeLessThan(0.06);
      act(() => arbre.unmount());
    }
    ouvrir();
  });

  it('un retour de 40 cm, tiré du mur : il se pose contre lui', () => {
    ouvrir(true);
    const k = calque().props.mapping.scale as number;
    const d: Px = px({ x: 2.5, z: 0.07 });
    const avant = st().walls.length;
    doigt(350, d, [d[0], d[1] + 0.45 * k]);
    act(() => st().poserLeTraceEnCours());
    expect(st().walls.length).toBeGreaterThan(avant);
  });

  it('un appui qui dérape ou qui tremble reste un appui', () => {
    for (const [ms, ...c] of [
      // Il dérape vite, en se levant.
      [60, [150, 300], [170, 300]], [120, [150, 300], [162, 306]], [150, [150, 300], [150, 325]],
      // Il tremble longtemps sur place.
      [900, [150, 300], [157, 303], [145, 298], [156, 305], [152, 301]], [1500, [150, 300], [159, 300], [151, 307], [154, 303]],
    ] as [number, ...Px[]][]) {
      ouvrir();
      doigt(ms, ...c);
      expect([ms, coins().length]).toEqual([ms, 1]);
      act(() => arbre.unmount());
    }
    ouvrir();
  });
});

describe('à toutes les échelles, et d’où qu’on parte', () => {
  const mur = (id: string, a: Pt, b: Pt): WallSeg => ({ id, type: 'wall', a, b, height: 2.5, yCenter: 1.25 } as WallSeg);
  const PIECE = [mur('h', { x: 0, z: 0 }, { x: 6, z: 0 }), mur('d', { x: 6, z: 0 }, { x: 6, z: 5 }), mur('b', { x: 6, z: 5 }, { x: 0, z: 5 }), mur('g', { x: 0, z: 5 }, { x: 0, z: 0 })];
  /** Un mur qui s'arrête au milieu de la pièce : on prolonge son bout. */
  const REFEND = [...PIECE, mur('r', { x: 3, z: 0 }, { x: 3, z: 2 })];

  it('trente centimètres valent un mur dès qu’un doigt peut les tirer', () => {
    for (const k of [35, 45, 55, 80, 120, 250]) expect([k, courseDUnMur(k) <= 0.3 * k]).toEqual([k, true]);
    // Jamais moins qu'un glissé d'iOS, jamais plus qu'avant.
    for (let k = 5; k < 500; k += 5) expect(courseDUnMur(k)).toBeGreaterThanOrEqual(10);
    for (let k = 5; k < 500; k += 5) expect(courseDUnMur(k)).toBeLessThanOrEqual(32);
  });

  const CAS = [35, 45, 55, 80, 120, 250].flatMap((k) => [0.3, 0.4, 0.5, 0.7].flatMap((l) => ([
    ['en l’air', { x: 1.5, z: 3.6 }, { x: 1, z: 0 }], ['en l’air', { x: 1.5, z: 3.6 }, { x: 0, z: -1 }],
    ['du mur', { x: 1.5, z: 0 }, { x: 0, z: 1 }], ['du bout d’un mur', { x: 3, z: 2 }, { x: 1, z: 0 }], ['dans l’axe de son bout', { x: 3, z: 2 }, { x: 0, z: 1 }],
  ] as [string, Pt, Pt][]).map(([d, p, u]) => [k, l, d, p, u] as const)));
  it.each(CAS)('%s points par mètre, %s m, %s', (parMetre, l, _d, p, u) => {
    for (const coins0 of [[], [p]] as Pt[][]) {
      const lu = lireLeGeste({ pose: p, doigt: { x: p.x + u.x * l, z: p.z + u.z * l }, tire: true, coins: coins0, walls: REFEND, parMetre, aimant: true, cadre: 0 });
      expect(lu.rien).toBe(false);
      const fait = Math.hypot(lu.visee.p.x - lu.origine!.x, lu.visee.p.z - lu.origine!.z);
      expect(Math.abs(fait - l)).toBeLessThan(0.1);
    }
  });
});
