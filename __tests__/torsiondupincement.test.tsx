/**
 * PINCER POUR ZOOMER NE FAIT PLUS TOURNER LE PLAN — accepté par le patron.
 *
 * Une main qui écarte deux doigts les vrille toujours un peu, et le plan
 * sortait de travers de chaque zoom. La rotation attend un angle franc, puis
 * part de zéro. Que le point pris entre les doigts y reste, `pincerrelacher`,
 * `ecranfidele` et `plantourne` le vérifient avec le même seuil.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Animated, View } from 'react-native';
import { Line } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor, type VuePlan } from '../src/components/FloorplanEditor';
import type { WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { ECART_DE_TORSION, torsionDuPincement, TORSION_MIN } from '../src/ui/geste';

const DEG = Math.PI / 180;
const SEUIL = TORSION_MIN / DEG;

describe('le seuil', () => {
  /** Une suite d'angles des doigts, en degrés : ce que le plan tourne à chaque image. */
  const suivre = (angles: number[], a0 = 0) => {
    const t = { a0: a0 * DEG, libre: false, tourne: 0 };
    return angles.map((a) => torsionDuPincement(t, a * DEG, 200) / DEG);
  };
  const proche = (vus: number[], attendus: number[]) => vus.forEach((v, i) => expect(v).toBeCloseTo(attendus[i], 9));

  it('est entre dix et quinze degrés', () => {
    expect(SEUIL).toBeGreaterThanOrEqual(10);
    expect(SEUIL).toBeLessThanOrEqual(15);
  });

  it('en deçà, rien du tout — pas même un centième de degré', () => {
    expect(suivre([3, -7, SEUIL - 0.01, 0.01 - SEUIL])).toEqual([0, 0, 0, 0]);
  });

  it.each([1, -1])('franchi (sens %i), la rotation part de zéro et suit le doigt', (s) => {
    proche(suivre([s * (SEUIL - 1), s * (SEUIL + 1), s * (SEUIL + 2), s * (SEUIL + 30)]), [0, s, 2 * s, 30 * s]);
  });

  it('l’angle rendu ne dépend pas de la cadence des images', () => {
    const lent = suivre([5, 10, 15, 20, 25, 30]);
    expect(suivre([30])[0]).toBeCloseTo(lent[lent.length - 1], 9);
  });

  it('libre, elle le reste : revenir en arrière repasse par zéro sans s’y arrêter', () => {
    proche(suivre([SEUIL + 5, SEUIL, SEUIL - 5, 0]), [5, 0, -5, -SEUIL]);
  });

  it('à cheval sur le demi-tour, l’angle ne saute pas', () => {
    proche(suivre([-175, -160], 175), [0, 25 - SEUIL]);
  });

  it('doigts à moins d’un centimètre : le plan garde son angle, et le compte repart quand ils s’écartent', () => {
    const t = { a0: 0, libre: false, tourne: 0 };
    const pas: [number, number, number][] = [
      // angle des doigts, écart, ce que le plan a tourné
      [40, ECART_DE_TORSION - 1, 0],
      [40 + SEUIL - 1, 100, 0],
      [40 + SEUIL + 5, 100, 5],
      [-90, ECART_DE_TORSION - 1, 5],
      [-90, 100, 5],
      [-87, 100, 8],
    ];
    for (const [a, ecart, attendu] of pas) expect(torsionDuPincement(t, a * DEG, ecart) / DEG).toBeCloseTo(attendu, 9);
  });
});

/* ------------------------------------------------------------------ */
/*  SUR LE PLAN                                                        */
/* ------------------------------------------------------------------ */

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

type Px = { x: number; y: number };
const C: Px = { x: 195, y: 310 };
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1',
});
const MURS = [mur('n', 0, 0, 6, 0), mur('e', 6, 0, 6, 5), mur('s', 6, 5, 0, 5), mur('o', 0, 5, 0, 0)];

function monter(rot = 0) {
  const vues: VuePlan[] = [];
  let recadrer: (() => void) | null = null;
  act(() => {
    useScanStore.setState({
      walls: MURS, openings: [], objects: [], fixtures: [], ceiling: [], photos: [], notes: [], niveauCourant: 0,
      rooms: [{ id: 'r1', name: 'Séjour', floor: null }] as never,
    });
    arbre = TestRenderer.create(
      <FloorplanEditor
        showMeasures
        editable={false}
        selectedWallId={null}
        onSelectWall={() => {}}
        vueInitiale={{ zoom: 1, ox: 0, oy: 0, rot }}
        onView={(v) => vues.push({ ...v })}
        onRecadreur={(f) => {
          recadrer = f;
        }}
      />,
    );
  });
  const racine = arbre!.root;
  const hote = () =>
    racine.findAllByType(View).find((n) => typeof n.props.onLayout === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')!.props as Record<
      string,
      (e: unknown) => unknown
    >;
  act(() => void hote().onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 620 } } }));

  /* L'archive des doigts, comme le système la tient. */
  let h = 1000;
  const banque: Record<string, number | boolean>[] = [];
  const evt = () => {
    const vifs = banque.map((b, identifier) => ({ b, identifier })).filter(({ b }) => b.touchActive);
    return {
      nativeEvent: {
        touches: vifs.map(({ b, identifier }) => ({ identifier, pageX: b.currentPageX, pageY: b.currentPageY })),
        pageX: vifs[0]?.b.currentPageX, pageY: vifs[0]?.b.currentPageY, locationX: 0, locationY: 0,
      },
      touchHistory: {
        touchBank: banque, numberActiveTouches: vifs.length,
        indexOfSingleActiveTouch: vifs.length === 1 ? vifs[0].identifier : -1, mostRecentTimeStamp: h,
      },
    };
  };
  const poser = (id: number, p: Px) => {
    h += 16;
    banque[id] = {
      touchActive: true, startPageX: p.x, startPageY: p.y, startTimeStamp: h, previousPageX: p.x, previousPageY: p.y, previousTimeStamp: h,
      currentPageX: p.x, currentPageY: p.y, currentTimeStamp: h,
    };
    const e = evt();
    act(() => void hote().onTouchStart(e));
    return e;
  };
  const deplacer = (ps: Px[]) => {
    h += 16;
    ps.forEach((p, id) => {
      const b = banque[id];
      banque[id] = {
        ...b, previousPageX: b.currentPageX, previousPageY: b.currentPageY, previousTimeStamp: b.currentTimeStamp,
        currentPageX: p.x, currentPageY: p.y, currentTimeStamp: h,
      };
    });
    return evt();
  };
  const lever = (id: number) => {
    h += 16;
    banque[id] = { ...banque[id], touchActive: false, currentTimeStamp: h };
    return evt();
  };
  /** Deux doigts à `ecart` l'un de l'autre, leur ligne à `angle` degrés. */
  const paire = (angle: number, ecart: number): Px[] =>
    [-1, 1].map((s) => ({ x: C.x + (s * ecart * Math.cos(angle * DEG)) / 2, y: C.y + (s * ecart * Math.sin(angle * DEG)) / 2 }));

  return {
    vues,
    /** Les traits du plan : les mêmes objets tant que React ne redessine rien (sous Jest, la couche animée, elle, se rend). */
    traits: () => racine.findAllByType(Line).map((n) => n.props),
    recadrer: () => act(() => recadrer?.()),
    /** De combien la couche du geste tourne le dessin en ce moment (degrés). */
    couche: () => {
      const n = racine.findAll((x) => {
        if (x.type !== (Animated.View as unknown)) return false;
        const st = [x.props.style].flat(9) as Record<string, unknown>[];
        return st.some((s) => Array.isArray(s?.transform)) && x.findAllByType(Line).length > 0;
      })[0];
      const tr = ([n.props.style].flat(9) as Record<string, unknown>[]).find((s) => Array.isArray(s?.transform))!.transform as Record<string, { __getValue: () => unknown }>[];
      return parseFloat(String(tr.find((x) => 'rotate' in x)!.rotate.__getValue()));
    },
    /** Pose deux doigts à `angle` et fait prendre le plan. */
    pincer(angle: number, ecart: number) {
      const ps = paire(angle, ecart);
      const e = poser(0, ps[0]);
      act(() => {
        hote().onStartShouldSetResponderCapture(e);
        hote().onStartShouldSetResponder(e);
      });
      poser(1, ps[1]);
      const m = deplacer(paire(angle, ecart + 2));
      let pris = false;
      act(() => {
        pris = hote().onMoveShouldSetResponderCapture(m) === true || hote().onMoveShouldSetResponder(m) === true;
        if (pris) hote().onResponderGrant(m);
      });
      expect(pris).toBe(true);
    },
    bouger: (angle: number, ecart: number) => {
      const e = deplacer(paire(angle, ecart));
      act(() => void hote().onResponderMove(e));
    },
    poserUnAutre(id: number, p: Px) {
      const e = poser(id, p);
      act(() => void hote().onResponderStart(e));
    },
    leverUn(id: number) {
      const e = lever(id);
      act(() => void hote().onResponderEnd(e));
    },
    lacher() {
      for (const id of banque.map((b, i) => (b.touchActive ? i : -1)).filter((i) => i >= 0)) {
        const e = lever(id);
        act(() => {
          hote().onResponderEnd(e);
          if (e.nativeEvent.touches.length === 0) hote().onResponderRelease(e);
        });
      }
      return vues[vues.length - 1];
    },
  };
}

describe('sur le plan', () => {
  it.each([0, 0.6])('zoomer en vrillant sous le seuil garde l’angle du plan (%d rad)', (rot) => {
    const b = monter(rot);
    b.pincer(20, 100);
    for (let i = 1; i <= 10; i++) {
      b.bouger(20 + (SEUIL - 1) * Math.sin(i), 100 + i * 8);
      expect(b.couche()).toBeCloseTo(0, 9);
    }
    const v = b.lacher();
    expect(v.zoom).toBeGreaterThan(1.5);
    expect(v.rot).toBe(rot);
  });

  it('au-delà, le plan tourne depuis zéro, sans saut, et rien ne se redessine pendant le geste', () => {
    const b = monter(0.6);
    b.pincer(0, 140);
    const avant = b.traits();
    expect(avant.length).toBeGreaterThan(0);
    let precedent = 0;
    for (let a = 1; a <= SEUIL + 20; a++) {
      b.bouger(a, 140);
      const ici = b.couche();
      expect(ici).toBeCloseTo(Math.max(0, a - SEUIL), 6);
      // Jamais plus que ce que les doigts viennent de tourner.
      expect(ici - precedent).toBeLessThan(1.001);
      precedent = ici;
    }
    const apres = b.traits();
    expect(apres).toHaveLength(avant.length);
    expect(apres.every((p, i) => p === avant[i])).toBe(true);
    expect(b.lacher().rot).toBeCloseTo(0.6 + (precedent * Math.PI) / 180, 9);
  });

  it('deux doigts serrés qui tremblent zooment sans tourner', () => {
    const b = monter(0.6);
    b.pincer(0, 50);
    for (let i = 1; i <= 6; i++) b.bouger(i % 2 ? 25 : -25, 50 - i * 2);
    expect(b.couche()).toBeCloseTo(0, 9);
    expect(b.lacher().rot).toBe(0.6);
  });

  it('un nouveau pincement repasse son seuil', () => {
    const b = monter();
    b.pincer(0, 140);
    b.bouger(SEUIL + 10, 140);
    const { rot } = b.lacher();
    expect(rot / DEG).toBeCloseTo(10, 6);
    b.pincer(40, 120);
    b.bouger(40 + SEUIL - 1, 180);
    expect(b.lacher().rot).toBe(rot);
  });

  it('un doigt levé puis reposé en plein geste : c’est un nouveau pincement', () => {
    const b = monter();
    b.pincer(0, 140);
    b.bouger(SEUIL + 10, 140);
    b.leverUn(1);
    b.poserUnAutre(1, { x: C.x + 90, y: C.y + 60 });
    const la = b.couche();
    // Depuis la ligne des doigts d'à présent, moins que le seuil : retenu.
    const a = SEUIL + 10;
    const p0 = { x: C.x - 70 * Math.cos(a * DEG), y: C.y - 70 * Math.sin(a * DEG) };
    const ligne = Math.atan2(C.y + 60 - p0.y, C.x + 90 - p0.x) / DEG;
    b.bouger(ligne + SEUIL - 1, 170);
    expect(b.couche()).toBeCloseTo(la, 9);
    b.lacher();
  });

  it('un troisième doigt ne retient pas un plan qui tourne déjà', () => {
    const b = monter();
    b.pincer(0, 140);
    b.bouger(SEUIL + 10, 140);
    b.poserUnAutre(2, { x: C.x, y: C.y + 150 });
    expect(b.couche()).toBeCloseTo(10, 6);
    b.bouger(SEUIL + 13, 140);
    expect(b.couche()).toBeCloseTo(13, 6);
    b.lacher();
  });

  it('« Recadrer » redresse toujours le plan', () => {
    const b = monter();
    b.pincer(0, 140);
    b.bouger(SEUIL + 25, 180);
    expect(b.lacher().rot).not.toBe(0);
    b.recadrer();
    act(() => jest.advanceTimersByTime(1000));
    expect(b.vues[b.vues.length - 1].rot).toBeCloseTo(0, 9);
  });
});
