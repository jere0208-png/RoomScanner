/**
 * « RECADRER » RAMÈNE LE PLAN ENTIER, PAS SEULEMENT SES NOMS.
 *
 * Le patron, sur son iPhone (01/01/2027) : « le nom de la pièce se recentre, et
 * le plan ne bouge pas, c'est si on fait un mouvement qu'il se replace au
 * centre ». Revenue à sa place, la feuille de l'encre n'écrivait plus de
 * `transform` ; or `react-native-svg` ne remet pas un groupe à zéro quand il
 * disparaît (`RNSVGFabricConversions.h` : `if (nodeProps.matrix.size() == 6)`),
 * il garde le dernier. Le navigateur et nos bancs, eux, le remettent à zéro.
 *
 * Ce banc tient donc, comme l'iPhone, la dernière matrice de chaque groupe.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
let mockCalme = false;
jest.mock('../src/ui/useReduceMotion', () => ({
  ...jest.requireActual('../src/ui/useReduceMotion'),
  reduireLesAnimations: () => mockCalme,
}));

import fs from 'fs';
import path from 'path';
import { Animated, StyleSheet, View } from 'react-native';
import { G, Line } from 'react-native-svg';
import { act, type ReactTestInstance } from 'react-test-renderer';
import { EtiquetteDuPlan } from '../src/components/EtiquetteDuPlan';
import { useScanStore } from '../src/store/scanStore';
import { poserLaFeuille } from '../src/ui/feuilleDuPlan';
import { monterLePlan } from '../tools/epreuves/motsDuPlan';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
let demonter: (() => void) | null = null;
afterEach(() => {
  demonter?.();
  demonter = null;
  mockCalme = false;
});

type P = { x: number; y: number };
const ecart = (a: P[], b: P[]) => {
  expect(a.length).toBeGreaterThan(3);
  expect(a).toHaveLength(b.length);
  return Math.max(...a.map((p, i) => Math.hypot(p.x - b[i].x, p.y - b[i].y)));
};
/** Les mêmes noms, aux mêmes places. */
const memesNoms = (a: Record<string, P>, b: Record<string, P>) => {
  expect(Object.keys(a).sort()).toEqual(Object.keys(b).sort());
  expect(Object.keys(a).filter((n) => Math.hypot(a[n].x - b[n].x, a[n].y - b[n].y) > 0.5).map((n) => [n, a[n], b[n]])).toEqual([]);
};
const TAILLE = { w: 390, h: 700 };

/** Le plan, et ce que l'iPhone en montre. */
function plan(props: Partial<Parameters<typeof monterLePlan>[0]> = {}, magasin?: Parameters<typeof monterLePlan>[3]) {
  let recadrer: (() => void) | null = null;
  let offert: (() => void) | null = null;
  const murs = () => useScanStore.getState().walls;
  act(() => useScanStore.getState().ouvrirExemple());
  const m = monterLePlan(
    {
      editable: false,
      filigrane: murs(),
      onRecadreur: (f: (() => void) | null) => {
        offert = f;
        recadrer = f ?? recadrer;
      },
      ...props,
    },
    TAILLE.w,
    TAILLE.h,
    magasin,
  );
  demonter = m.demonter;
  /** La dernière matrice écrite sur chaque groupe : celle que l'iPhone garde. */
  const gardees = new Map<unknown, number[]>();
  const relever = () => {
    for (const g of m.r.findAllByType(G)) {
      const t = /^matrix\(([^)]+)\)$/.exec(String(g.props.transform ?? ''));
      if (t) gardees.set(g.instance, t[1].split(' ').map(Number));
    }
  };
  /** La couche que poussent les doigts et le retour. */
  const couche = () => {
    const n = m.r.findAll((x) => x.type === (Animated.View as unknown) && !!StyleSheet.flatten(x.props.style)?.transform && x.findAllByType(Line).length > 0)[0];
    const v = Object.assign({}, ...(StyleSheet.flatten(n.props.style).transform as unknown as { [k: string]: { __getValue?: () => unknown } }[]).slice(0, 4)) as Record<string, { __getValue: () => unknown }>;
    const a = (parseFloat(String(v.rotate.__getValue())) * Math.PI) / 180;
    const [x, y, k] = [v.translateX, v.translateY, v.scale].map((w) => Number(w.__getValue()));
    const c = { x: TAILLE.w / 2, y: TAILLE.h / 2 };
    return (p: P): P => ({
      x: c.x + k * ((p.x - c.x) * Math.cos(a) - (p.y - c.y) * Math.sin(a)) + x,
      y: c.y + k * ((p.x - c.x) * Math.sin(a) + (p.y - c.y) * Math.cos(a)) + y,
    });
  };
  const traits = () => m.r.findAllByType(Line).filter((n) => n.props.strokeOpacity === 0.16);
  relever();
  return {
    ...m,
    relever,
    traits,
    // Chaque lâcher écrit ses matrices : l'iPhone les a vues, le banc aussi.
    doigts: {
      glisser: (dx: number, dy: number) => {
        m.doigts.glisser(dx, dy);
        relever();
      },
      pincer: (k: number, rot = 0) => {
        m.doigts.pincer(k, rot)();
        relever();
      },
    },
    offert: () => offert,
    recadrer: (ms = 1000) => {
      act(() => recadrer!());
      relever();
      act(() => jest.advanceTimersByTime(ms));
      relever();
    },
    /** Les murs, tels que l'iPhone les montre. */
    encre: (): P[] => {
      const porte = couche();
      return traits().map((n) => {
        let p = { x: Number(n.props.x1), y: Number(n.props.y1) };
        for (let a: ReactTestInstance | null = n.parent; a; a = a.parent) {
          const k = a.type === G ? gardees.get(a.instance) : undefined;
          if (k) p = { x: k[0] * p.x + k[2] * p.y + k[4], y: k[1] * p.x + k[3] * p.y + k[5] };
        }
        return porte(p);
      });
    },
    /** Le point où chaque nom est accroché : la vue du dehors l'a en son milieu. (Il s'y redresse par le pilote, que Jest n'a pas.) */
    noms: (): Record<string, P> => {
      const porte = couche();
      return Object.fromEntries(
        m.r
          .findAll((n) => n.type === (EtiquetteDuPlan as unknown) && /m²/.test(n.props.mots))
          .map((n) => {
            const place = (v: ReactTestInstance) => {
              const s = StyleSheet.flatten(v.props.style);
              const [x, y] = s.transform as unknown as [{ translateX: number }, { translateY: number }];
              return { x: x.translateX + Number(s.width ?? 0) / 2, y: y.translateY + Number(s.height ?? 0) / 2 };
            };
            const [nom, tous] = [place(n.findAllByType(View)[0]), place(m.r.findAll((v) => v.type === View && v.props.testID === 'mots-du-plan')[0])];
            return [n.props.mots, porte({ x: nom.x + tous.x, y: nom.y + tous.y })];
          }),
      );
    },
  };
}

describe.each([['en lecture', false], ['en Édition', true]] as const)('%s', (_, editable) => {
  it('glisser, pincer, tourner, recadrer, trois fois : l’encre et les noms reviennent ensemble', () => {
    const p = plan({ editable });
    const [encre, noms] = [p.encre(), p.noms()];
    const gestes = [
      () => p.doigts.glisser(20, 190),
      () => p.doigts.pincer(1.8),
      () => {
        p.doigts.pincer(0.7, 0.9);
        p.doigts.glisser(-60, 30);
      },
    ];
    for (const geste of gestes) {
      geste();
      p.relever();
      act(() => jest.advanceTimersByTime(1000));
      p.relever();
      expect(ecart(p.encre(), encre)).toBeGreaterThan(20);
      expect(p.offert()).not.toBeNull();
      // Une fois, puis encore sans avoir bougé.
      for (let n = 0; n < 2; n++) {
        p.recadrer();
        expect(ecart(p.encre(), encre)).toBeLessThan(0.5);
        memesNoms(p.noms(), noms);
      }
      expect(p.offert()).toBeNull();
    }
  });
});

it('le retour glisse, sans saut, sans redessiner le plan, et finit vite', () => {
  const p = plan();
  const encre = p.encre();
  p.doigts.pincer(1.6, 0.7);
  p.doigts.glisser(40, 120);
  act(() => jest.advanceTimersByTime(1000));
  p.relever();
  const avant = p.encre();
  const loin = ecart(avant, encre);
  p.recadrer(0);
  // À l'appui, rien ne saute : le dessin neuf part d'où l'on était.
  expect(ecart(p.encre(), avant)).toBeLessThan(0.5);
  const dessines = p.traits().map((n) => n.props);
  let ici = p.encre();
  let reste = loin;
  for (let ms = 0; ms < 400; ms += 16) {
    act(() => jest.advanceTimersByTime(16));
    const la = p.encre();
    expect(ecart(la, ici)).toBeLessThan(loin * 0.25);
    expect(ecart(la, encre)).toBeLessThanOrEqual(reste + 0.01);
    [ici, reste] = [la, ecart(la, encre)];
    if (ms === 80) expect(reste).toBeGreaterThan(5);
  }
  expect(reste).toBeLessThan(0.01);
  expect(p.traits().every((n, i) => n.props === dessines[i])).toBe(true);
});

it('un appui pendant le retour ne l’arrête pas : le second d’un double appui tombe sur le plan', () => {
  const p = plan();
  const encre = p.encre();
  p.doigts.glisser(20, 190);
  p.recadrer(60);
  const hote = p.r.findAll((n) => typeof n.props.onLayout === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')[0];
  const touches = [{ identifier: 0, pageX: 258, pageY: 690, locationX: 258, locationY: 690 }];
  act(() => void hote.props.onTouchStart({ nativeEvent: { touches, ...touches[0] } }));
  act(() => jest.advanceTimersByTime(1000));
  p.relever();
  expect(ecart(p.encre(), encre)).toBeLessThan(0.5);
  expect(p.offert()).toBeNull();
});

it('un doigt qui glisse pendant le retour reprend le plan là où il le voit', () => {
  const p = plan();
  const encre = p.encre();
  p.doigts.glisser(20, 190);
  p.recadrer(90);
  const ici = p.encre();
  expect(ecart(ici, encre)).toBeGreaterThan(5);
  p.doigts.glisser(30, 0);
  p.relever();
  const pousse = ici.map((q) => ({ x: q.x + 30, y: q.y }));
  expect(ecart(p.encre(), pousse)).toBeLessThan(0.5);
  act(() => jest.advanceTimersByTime(1000));
  p.relever();
  expect(ecart(p.encre(), pousse)).toBeLessThan(0.5);
  p.recadrer();
  expect(ecart(p.encre(), encre)).toBeLessThan(0.5);
});

it('« Réduire les animations » : il y est tout de suite', () => {
  const p = plan();
  const encre = p.encre();
  p.doigts.glisser(20, 190);
  mockCalme = true;
  p.recadrer(0);
  expect(ecart(p.encre(), encre)).toBeLessThan(0.5);
});

describe('la vue change aussi sans geste : l’encre et les noms restent ensemble', () => {
  /** Ce qu'en montre un plan ouvert à l'instant, avec le même réglage. */
  const neuf = (props: Parameters<typeof plan>[0], layout?: { width: number; height: number }) => {
    demonter?.();
    const p = plan(props);
    if (layout) poserLeCadre(p, layout);
    return [p.encre(), p.noms()] as const;
  };
  const poserLeCadre = (p: ReturnType<typeof plan>, cadre: { width: number; height: number }) => {
    const hote = p.r.findAll((n) => typeof n.props.onLayout === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')[0];
    act(() => hote.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, ...cadre } } }));
    act(() => jest.advanceTimersByTime(1000));
    p.relever();
  };
  const MARGES = { haut: 48, bas: 170 };
  it.each([
    ['la consigne qui pousse le plan', { marges: MARGES }, { marges: MARGES, consigne: 120 }],
    ['les marges de l’écran', {}, { marges: MARGES }],
  ] as const)('%s', (_, de, vers) => {
    const p = plan(de);
    p.doigts.glisser(20, 190);
    p.recadrer();
    p.changer(vers);
    act(() => jest.advanceTimersByTime(1000));
    p.relever();
    const [encre, noms] = [p.encre(), p.noms()];
    const [e, n] = neuf(vers);
    expect(ecart(encre, e)).toBeLessThan(0.5);
    memesNoms(noms, n);
  });

  it('l’iPhone tourné', () => {
    const cadre = { width: 700, height: 390 };
    const p = plan();
    p.doigts.glisser(20, 190);
    p.recadrer();
    poserLeCadre(p, cadre);
    const [encre, noms] = [p.encre(), p.noms()];
    const [e, n] = neuf({}, cadre);
    expect(ecart(encre, e)).toBeLessThan(0.5);
    memesNoms(noms, n);
  });

  it('la fin d’un tracé qui a agrandi le plan', () => {
    const { walls, rooms } = (act(() => useScanStore.getState().ouvrirExemple()), useScanStore.getState());
    const x = Math.max(...walls.flatMap((w) => [w.a.x, w.b.x])) + 2;
    const coins = [[x, 0], [x + 4, 0], [x + 4, 3], [x, 3]].map(([a, b]) => ({ x: a, z: b }));
    const agrandi = {
      walls: [...walls, ...coins.map((a, i) => ({ ...walls[0], id: `neuf-${i}`, roomId: 'neuve', a, b: coins[(i + 1) % 4] }))],
      rooms: [...rooms, { ...rooms[0], id: 'neuve', name: 'Neuve' }],
    };
    const p = plan();
    p.changer({ traceMurs: { coins: [], aimant: false } });
    p.doigts.pincer(1.6);
    act(() => useScanStore.setState(agrandi));
    p.relever();
    p.changer({ traceMurs: null });
    act(() => jest.advanceTimersByTime(1000));
    p.relever();
    const encre = p.encre();
    demonter?.();
    expect(ecart(encre, plan({}, agrandi).encre())).toBeLessThan(0.5);
  });

  it('le retour de la 3D, le plan gardé ou remonté là où il était', () => {
    const p = plan({ vueInitiale: { zoom: 1.4, ox: 10, oy: 150, rot: 0.5 } });
    p.relever();
    p.recadrer();
    const encre = p.encre();
    expect(ecart(encre, neuf({})[0])).toBeLessThan(0.5);
  });
});

it('la règle : une feuille écrit toujours où elle est, et la vue n’a qu’une porte', () => {
  expect(poserLaFeuille(1, { ox: 0, oy: 0 }, { x: 195, y: 350 }).transform).toBe('matrix(1 0 0 1 0 0)');
  const editeur = fs.readFileSync(path.join(__dirname, '../src/components/FloorplanEditor.tsx'), 'utf8');
  expect(editeur.match(/\bsetView\(/g)).toHaveLength(1);
});
