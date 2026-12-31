/**
 * UN PLAN TOURNÉ RESTE AU MILIEU DE SA PLACE — constats du banc navigateur.
 *
 *   — un relevé dont les murs sont de biais (23°, 40°, −30°) s'ouvrait, et se
 *     recadrait, 24 à 33 points à côté du centre ;
 *   — quatre-vingts points de rotation en 3D, retour en 2D : le bord gauche
 *     du plan sortait de l'écran (x = −32).
 *
 * La cause : l'écran du plan garde des marges inégales (48 en haut, 170 en
 * bas), le plan se centre donc 61 points au-dessus du milieu du cadre — mais
 * il tournait et zoomait autour du milieu du cadre. Il tourne maintenant
 * autour de son propre centre.
 *
 * Le cadrage, le pincement et la couche native se partagent ce pivot : un
 * seul qui l'oublie, et le plan fuit sous les doigts ou saute au lâcher. Le
 * banc `pincerrelacher` éprouve le geste SANS marges, où le pivot vaut zéro ;
 * celui-ci le rejoue avec celles de l'écran, sur un plan tourné.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Animated, View } from 'react-native';
import { Line, Rect } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor, vueDroiteDuPlan, type ViseurPlan, type VuePlan } from '../src/components/FloorplanEditor';
import type { Pt, WallSeg } from '../src/geometry/floorplan';
import type { Visee } from '../src/geometry/traceMurs';
import { useScanStore } from '../src/store/scanStore';
import { aLEcran } from '../tools/epreuves/feuille';
import { compterLaTorsion } from '../tools/epreuves/torsion';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

type Px = { x: number; y: number };
const ORIGINE: Px = { x: 12, y: 162 };
const CADRE = { w: 366, h: 682 };
const MARGES = { haut: 48, bas: 170 };
const ANGLES = [23, 40, -30];

const RECTANGLE: [number, number][] = [[0, 0], [8.4, 0], [8.4, 6.1], [0, 6.1]];
const tourner = ([x, z]: [number, number], deg: number): Pt => {
  const a = (deg * Math.PI) / 180;
  return { x: x * Math.cos(a) - z * Math.sin(a), z: x * Math.sin(a) + z * Math.cos(a) };
};
const mursTournes = (deg: number): WallSeg[] =>
  RECTANGLE.map((p, i) => ({
    id: `m${i}`,
    type: 'wall' as const,
    a: tourner(p, deg),
    b: tourner(RECTANGLE[(i + 1) % 4], deg),
    height: 2.5,
    yCenter: 1.25,
    roomId: 'r1',
  }));

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

const styleDe = (n: TestRenderer.ReactTestInstance) =>
  ([] as unknown[]).concat(n.props.style).flat(Infinity).filter(Boolean) as Record<string, unknown>[];

function monter(
  deg: number,
  props: Partial<React.ComponentProps<typeof FloorplanEditor>> = {},
  cadre = CADRE,
) {
  const murs = mursTournes(deg);
  act(() => {
    useScanStore.setState({
      walls: murs, openings: [], objects: [], fixtures: [], ceiling: [], photos: [], notes: [], niveauCourant: 0,
      rooms: [{ id: 'r1', name: 'Séjour', floor: null }] as never,
    });
    arbre = TestRenderer.create(
      <FloorplanEditor
        showMeasures
        editable
        selectedWallId={null}
        onSelectWall={() => {}}
        filigrane={murs}
        marges={MARGES}
        vueInitiale={vueDroiteDuPlan(murs)}
        {...props}
      />,
    );
  });
  const t = arbre!;
  const hote = () =>
    t.root
      .findAllByType(View)
      .find((n) => typeof n.props.onLayout === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')!;
  (hote().instance as { measureInWindow: unknown }).measureInWindow = (
    cb: (x: number, y: number, w: number, h: number) => void,
  ) => cb(ORIGINE.x, ORIGINE.y, cadre.w, cadre.h);
  act(() => hote().props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: cadre.w, height: cadre.h } } }));
  /** Où l'œil voit les coins : le dessin, puis la couche native par-dessus. */
  const coins = (): Px[] => {
    const couche = t.root
      .findAll((n) => n.type === Animated.View)
      .flatMap(styleDe)
      .find((s) => Array.isArray(s.transform))!.transform as Record<string, { __getValue: () => unknown }>[];
    const val = (k: string) => couche.find((x) => k in x)![k].__getValue();
    const rot = (parseFloat(String(val('rotate'))) * Math.PI) / 180;
    const [tx, ty, ech] = [val('translateX'), val('translateY'), val('scale')].map(Number);
    const c = { x: cadre.w / 2, y: cadre.h / 2 };
    return t.root
      .findAllByType(Line)
      .filter((n) => n.props.strokeOpacity === 0.16)
      .map((n) => {
        const p = aLEcran(n, { x: Number(n.props.x1), y: Number(n.props.y1) });
        const dx = (p.x - c.x) * ech;
        const dy = (p.y - c.y) * ech;
        return {
          x: c.x + dx * Math.cos(rot) - dy * Math.sin(rot) + tx,
          y: c.y + dx * Math.sin(rot) + dy * Math.cos(rot) + ty,
        };
      });
  };
  return { t, murs, hote, coins };
}

const milieu = (ps: Px[]): Px => ({
  x: ps.reduce((s, p) => s + p.x, 0) / ps.length,
  y: ps.reduce((s, p) => s + p.y, 0) / ps.length,
});
const ecartMax = (a: Px[], b: Px[]) => Math.max(...a.map((p, i) => Math.hypot(p.x - b[i].x, p.y - b[i].y)));
/** Le milieu de la place laissée au plan, entre ses marges. */
const CENTRE: Px = { x: CADRE.w / 2, y: MARGES.haut + (CADRE.h - MARGES.haut - MARGES.bas) / 2 };

describe('le plan tourné est centré dans sa place', () => {
  it.each(ANGLES)('murs de biais de %i° : ouvert droit, au milieu, entier', (deg) => {
    const { coins } = monter(deg);
    const ps = coins();
    expect(ps).toHaveLength(4);
    expect(ecartMax([milieu(ps)], [CENTRE])).toBeLessThan(0.5);
    // Droit : un mur est horizontal ou vertical à l'écran.
    expect(Math.min(Math.abs(ps[0].x - ps[1].x), Math.abs(ps[0].y - ps[1].y))).toBeLessThan(0.5);
    for (const p of ps) {
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(CADRE.w);
      expect(p.y).toBeGreaterThan(MARGES.haut);
      expect(p.y).toBeLessThan(CADRE.h - MARGES.bas);
    }
  });

  it('le retour de la 3D, tournée et zoomée sans être poussée, le garde au milieu', () => {
    for (const vue of [
      { zoom: 1, ox: 0, oy: 0, rot: 0.7 },
      { zoom: 1.6, ox: 0, oy: 0, rot: -1.2 },
    ] satisfies VuePlan[]) {
      const { t, coins } = monter(0, { vueInitiale: vue });
      expect(ecartMax([milieu(coins())], [CENTRE])).toBeLessThan(0.5);
      act(() => t.unmount());
      arbre = null;
    }
  });

  it('un cadre trop bas pour ses marges se centre sans elles, tourné compris', () => {
    const petit = { w: 366, h: 300 };
    const { coins } = monter(23, {}, petit);
    expect(ecartMax([milieu(coins())], [{ x: petit.w / 2, y: petit.h / 2 }])).toBeLessThan(0.5);
  });
});

/* L'archive des doigts, comme le système la tient (voir `pincerrelacher`). */
function main() {
  let h = 1000;
  const bank: Record<string, unknown>[] = [];
  const evt = () => {
    const vifs = bank.map((b, id) => ({ b, id })).filter(({ b }) => b.touchActive);
    const un = vifs[0]?.b ?? {};
    return {
      nativeEvent: {
        touches: vifs.map(({ b, id }) => ({ identifier: id, pageX: b.currentPageX, pageY: b.currentPageY })),
        pageX: un.currentPageX, pageY: un.currentPageY, locationX: 0, locationY: 0,
      },
      touchHistory: {
        touchBank: bank,
        numberActiveTouches: vifs.length,
        indexOfSingleActiveTouch: vifs.length === 1 ? vifs[0].id : -1,
        mostRecentTimeStamp: h,
      },
    };
  };
  return {
    poser(id: number, p: Px) {
      h += 16;
      const [x, y] = [p.x + ORIGINE.x, p.y + ORIGINE.y];
      bank[id] = {
        touchActive: true, startPageX: x, startPageY: y, startTimeStamp: h,
        currentPageX: x, currentPageY: y, currentTimeStamp: h, previousPageX: x, previousPageY: y, previousTimeStamp: h,
      };
      return evt();
    },
    bouger(ps: Px[]) {
      h += 16;
      ps.forEach((p, id) => {
        const b = bank[id];
        bank[id] = {
          ...b, previousPageX: b.currentPageX, previousPageY: b.currentPageY, previousTimeStamp: b.currentTimeStamp,
          currentPageX: p.x + ORIGINE.x, currentPageY: p.y + ORIGINE.y, currentTimeStamp: h,
        };
      });
      return evt();
    },
    lever(id: number) {
      h += 16;
      bank[id] = { ...bank[id], touchActive: false, currentTimeStamp: h };
      return evt();
    },
  };
}

describe('le pincement, plan tourné et marges inégales', () => {
  it.each(ANGLES)('murs de biais de %i° : le point reste sous les doigts, rien ne saute au lâcher', (deg) => {
    const { hote, coins } = monter(deg);
    const p = () => hote().props as Record<string, ((e: unknown) => unknown) | undefined>;
    // Deux fois de suite : le second geste part d'un plan déjà poussé et vrillé.
    for (const sens of [1, -1]) {
      const m = main();
      const doigts = (k: number): Px[] => {
        const a = 0.3 + sens * k * 0.05;
        const r = 45 + sens * k * 3;
        const c = { x: 120 + k * 4, y: 210 + k * 3 };
        return [
          { x: c.x - r * Math.cos(a), y: c.y - r * Math.sin(a) },
          { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) },
        ];
      };
      const envoi = (nom: string, e: unknown) => act(() => void p()[nom]?.(e));
      let e = m.poser(0, doigts(0)[0]);
      envoi('onTouchStart', e);
      act(() => {
        p().onStartShouldSetResponderCapture?.(e);
        p().onStartShouldSetResponder?.(e);
      });
      e = m.poser(1, doigts(0)[1]);
      envoi('onTouchStart', e);
      e = m.bouger(doigts(1));
      let pris = false;
      act(() => {
        pris = p().onMoveShouldSetResponderCapture?.(e) === true || p().onMoveShouldSetResponder?.(e) === true;
        if (pris) p().onResponderGrant?.(e);
      });
      expect(pris).toBe(true);
      const c0 = coins();
      const d0 = doigts(1);
      const torsion = compterLaTorsion();
      torsion.prise(2);
      const angleDe = ([a, b]: Px[]) => Math.atan2(b.y - a.y, b.x - a.x);
      let r = 0;
      for (let k = 2; k <= 9; k++) {
        envoi('onResponderMove', m.bouger(doigts(k)));
        // Où les doigts, à eux deux, disent que sont les coins : leur milieu et
        // leur écart tout de suite, leur angle une fois le seuil franchi.
        const d = doigts(k);
        const [ux, uy, vx, vy] = [d0[1].x - d0[0].x, d0[1].y - d0[0].y, d[1].x - d[0].x, d[1].y - d[0].y];
        r += torsion.tourner(angleDe(doigts(k - 1)), angleDe(d), Math.hypot(vx, vy));
        const ech = Math.hypot(vx, vy) / Math.hypot(ux, uy);
        const [re, im] = [ech * Math.cos(r), ech * Math.sin(r)];
        const [m0, m1] = [milieu(d0), milieu(d)];
        const attendu = c0.map((q) => {
          const [x, y] = [q.x - m0.x, q.y - m0.y];
          return { x: m1.x + x * re - y * im, y: m1.y + x * im + y * re };
        });
        expect(ecartMax(coins(), attendu)).toBeLessThan(0.5);
      }
      const avant = coins();
      envoi('onResponderEnd', m.lever(1));
      const fin = m.lever(0);
      envoi('onResponderEnd', fin);
      envoi('onResponderRelease', fin);
      expect(ecartMax(coins(), avant)).toBeLessThan(0.5);
    }
  });
});

describe('le doigt vise juste sur un plan tourné', () => {
  const vues = (murs: WallSeg[]): VuePlan[] => [
    vueDroiteDuPlan(murs),
    { zoom: 1.7, ox: 35, oy: -20, rot: vueDroiteDuPlan(murs).rot + 0.4 },
  ];

  it.each(ANGLES)('murs de biais de %i° : le coin tracé et le meuble lâché tombent là où l’œil voit le coin', (deg) => {
    for (const vue of vues(mursTournes(deg))) {
      const recu: Visee[] = [];
      let justes = 0;
      let viseur: ViseurPlan | null = null;
      const { t, murs, hote, coins } = monter(deg, {
        vueInitiale: vue,
        traceMurs: { coins: [], aimant: false },
        onTraceCoin: (v) => recu.push(v),
        onViseur: (v) => {
          viseur = v ?? viseur;
        },
      });
      coins().forEach((q, i) => {
        const e = { nativeEvent: { pageX: q.x + ORIGINE.x, pageY: q.y + ORIGINE.y } };
        const calque = () => t.root.findAllByType(Rect).find((n) => n.props.accessibilityLabel === 'Tracer un mur')!;
        act(() => calque().props.onPressIn(e));
        act(() => hote().props.onTouchStart(e));
        act(() => calque().props.onPressOut(e));
        const { p } = recu[recu.length - 1];
        // Un coin sorti de la vue, ou sous l'en-tête, ne se touche pas : la
        // visée s'arrête au bord.
        if (q.x < 0 || q.x > CADRE.w || q.y < MARGES.haut || q.y > CADRE.h - MARGES.bas) return;
        justes++;
        expect(Math.hypot(p.x - murs[i].a.x, p.z - murs[i].a.z)).toBeLessThan(0.011);
        // Le meuble du catalogue, lâché par la même conversion. (Hors du cadre, il ne se pose pas.)
        const pose = viseur!.viser({ x: q.x + ORIGINE.x, y: q.y + ORIGINE.y }, { ...ORIGINE, ...CADRE });
        if (pose) expect(Math.hypot(pose.x - murs[i].a.x, pose.z - murs[i].a.z)).toBeLessThan(0.011);
      });
      expect(recu).toHaveLength(4);
      expect(justes).toBeGreaterThan(0);
      act(() => t.unmount());
      arbre = null;
    }
  });
});
