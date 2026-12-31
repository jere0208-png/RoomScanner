/**
 * CE QU'ON LIT SOUS LES DOIGTS EST CE QU'ON LIT UNE FOIS LÂCHÉ — à tout zoom.
 *
 * Vidéo du patron (30/12/2026) : « le zoom au relâché, les traits changent de
 * clarté ». Les bancs s'arrêtaient à ×2,2 : au-delà, « Entrée » passait de 24 à
 * 21 points au lâcher, de 37 à 21 à ×5, et trois cotes de 28 points cédaient
 * d'un coup la place à douze cotes de 12. Et « tout semble disproportionné, le
 * texte » : à ×2, une cote faisait 20,7 points sous un titre de page de 17.
 *
 * On lit donc la taille et la place de chaque mot, sa transparence, et
 * l'épaisseur de chaque trait, de la dernière image du geste à la première
 * d'après, puis une demi-seconde plus tard.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { useScanStore } from '../src/store/scanStore';
import { aLEcran, encreDe } from '../tools/epreuves/feuille';

/** La doublure d'`Animated` finit tout à l'instant : ici, l'horloge est à nous. */
const courses = new Set<{ v: Animated.Value; vers: number; duree: number; t: number }>();
beforeAll(() => {
  jest.useFakeTimers();
  jest.spyOn(Animated, 'timing').mockImplementation(((v: Animated.Value, c: { toValue: number; duration: number }) => {
    const course = { v, vers: c.toValue, duree: c.duration, t: 0 };
    return { start: () => void courses.add(course), stop: () => void courses.delete(course), reset: () => {} };
  }) as never);
});
/** Le temps passe, et les fondus avec lui (partis de 0, comme tous ceux du plan). */
const passer = (ms: number) =>
  act(() => {
    for (const c of courses) {
      c.t = Math.min(c.duree, c.t + ms);
      c.v.setValue((c.vers * c.t) / c.duree);
      if (c.t === c.duree) courses.delete(c);
    }
    jest.advanceTimersByTime(ms);
  });
let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  courses.clear();
});
afterAll(() => jest.useRealTimers());

/** Le titre de la page (`Appartement exemple`), en points. */
const TITRE = 17;
const [L, H] = [402, 700];
const C = { x: L / 2, y: H / 2 };

function monter(editable = false, l = L, h = H) {
  let t: TestRenderer.ReactTestRenderer;
  act(() => useScanStore.getState().ouvrirExemple());
  act(() => {
    t = TestRenderer.create(<FloorplanEditor showMeasures showFixtures={false} editable={editable} selectedWallId={null} onSelectWall={() => {}} />);
  });
  arbre = t!;
  const hote = () => t!.root.findAllByType(View).find((n) => typeof n.props.onLayout === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')!.props;
  act(() => hote().onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: l, height: h } } }));
  return { t: t!, hote };
}

/** Deux doigts écartés de `d` autour du centre, tournés de `a`. */
const doigts = (d: number, a: number) => [1, -1].map((s) => ({ x: C.x + (s * d * Math.cos(a)) / 2, y: C.y + (s * d * Math.sin(a)) / 2 }));
let heure = 1000;
function evenement(avant: { x: number; y: number }[], ici: { x: number; y: number }[], leves = false) {
  heure += 16;
  const touches = ici.map((p, identifier) => ({ identifier, pageX: p.x, pageY: p.y, locationX: p.x, locationY: p.y }));
  return {
    nativeEvent: { touches: leves ? [] : touches, ...touches[0] },
    touchHistory: {
      touchBank: ici.map((p, i) => ({
        touchActive: !leves,
        startPageX: avant[i].x, startPageY: avant[i].y, startTimeStamp: heure - 16,
        previousPageX: avant[i].x, previousPageY: avant[i].y, previousTimeStamp: heure - 16,
        currentPageX: p.x, currentPageY: p.y, currentTimeStamp: heure,
      })),
      numberActiveTouches: leves ? 0 : 2, indexOfSingleActiveTouch: -1, mostRecentTimeStamp: heure,
    },
  };
}
/** Pince de `k` et tourne de `rot`, sans lâcher ; rend de quoi lâcher. */
function pincer(hote: () => Record<string, (e: unknown) => unknown>, k: number, rot = 0) {
  const de = k > 1 ? 60 : 300;
  let p = doigts(de, 0.5);
  act(() => {
    hote().onTouchStart?.(evenement(p, p));
    hote().onMoveShouldSetResponder(evenement(p, p));
    hote().onResponderGrant(evenement(p, p));
  });
  for (let i = 1; i <= 8; i++) {
    const q = doigts(de * (1 + ((k - 1) * i) / 8), 0.5 + (rot * i) / 8);
    const e = evenement(p, q);
    act(() => void hote().onResponderMove(e));
    p = q;
  }
  return () => act(() => void hote().onResponderRelease(evenement(p, p, true)));
}

const valeur = (v: unknown) => Number((v as { __getValue?: () => unknown })?.__getValue?.() ?? v);
/** La couche du geste : la vue animée qui porte les traits. */
function couche(t: TestRenderer.ReactTestRenderer) {
  const n = t.root.findAll((x) => x.type === Animated.View && x.findAllByType(Line).length > 3)[0];
  const tr = (StyleSheet.flatten(n.props.style) as { transform: Record<string, unknown>[] }).transform;
  const champ = (k: string) => tr.find((x) => k in x)![k];
  const r = (parseFloat(String((champ('rotate') as { __getValue: () => string }).__getValue())) * Math.PI) / 180;
  const [k, tx, ty] = [valeur(champ('scale')), valeur(champ('translateX')), valeur(champ('translateY'))];
  return {
    k,
    voir: (p: { x: number; y: number }) => {
      const [dx, dy] = [(p.x - C.x) * k, (p.y - C.y) * k];
      return { x: C.x + dx * Math.cos(r) - dy * Math.sin(r) + tx, y: C.y + dx * Math.sin(r) + dy * Math.cos(r) + ty };
    },
  };
}
const voile = (n: ReactTestInstance) => {
  let o = 1;
  for (let a: ReactTestInstance | null = n; a; a = a.parent) {
    if (a.type !== Animated.View) continue;
    const s = StyleSheet.flatten(a.props.style) as { opacity?: unknown } | undefined;
    if (s?.opacity !== undefined) o *= valeur(s.opacity);
  }
  return o;
};
interface Mot {
  t: string;
  x: number;
  y: number;
  corps: number;
}
function lire(t: TestRenderer.ReactTestRenderer) {
  const g = couche(t);
  const mots: Mot[] = t.root
    .findAllByType(SvgText)
    .filter((n) => n.props.testID !== 'halo-nom' && voile(n) > 0.02)
    .map((n) => ({
      t: [n.props.children].flat().join(''),
      ...g.voir(aLEcran(n, { x: Number(n.props.x), y: Number(n.props.y) })),
      corps: Number(n.props.fontSize) * encreDe(n) * g.k,
    }))
    .filter((m) => /[a-z\d]/i.test(m.t) && m.x > 0 && m.x < L && m.y > 0 && m.y < H);
  const traits = [Line, Path, Polygon]
    .flatMap((T) => t.root.findAllByType(T as typeof Line))
    .filter((n) => n.props.stroke && !['transparent', 'none'].includes(String(n.props.stroke)) && Number(n.props.strokeWidth) > 0)
    .map((n) => Number(n.props.strokeWidth) * encreDe(n) * g.k);
  return { mots, traits };
}
const pareil = (a: Mot, b: Mot) => a.t === b.t && Math.hypot(a.x - b.x, a.y - b.y) < 1 && Math.abs(a.corps / b.corps - 1) < 0.01;
const dire = (m: Mot) => `${m.t} ${m.corps.toFixed(1)} pt en ${m.x.toFixed(0)},${m.y.toFixed(0)}`;

/** Chaque palier : le zoom visé, et la torsion que deux doigts mettent toujours un peu. */
const CHEMIN: [number, number][] = [[1.3, 0], [2, 0.03], [2.4, 0], [3, -0.05], [5, 0], [3, 0.02], [2, 0], [1.3, 0], [0.6, 0]];

it('au lâcher, aucun mot ne change de taille ni de place, aucun trait d’épaisseur, de ×1,3 à ×5 et retour', () => {
  const { t, hote } = monter();
  let zoom = 1;
  const fautes: string[] = [];
  for (const [vise, rot] of CHEMIN) {
    const lacher = pincer(hote, vise / zoom, rot);
    const avant = lire(t);
    lacher();
    const apres = lire(t);
    // La première image d'après montre exactement les mêmes mots.
    for (const m of avant.mots) if (!apres.mots.some((x) => pareil(m, x))) fautes.push(`×${zoom}→${vise} parti ou bougé : ${dire(m)}`);
    for (const m of apres.mots) if (!avant.mots.some((x) => pareil(m, x))) fautes.push(`×${zoom}→${vise} venu d’un coup : ${dire(m)}`);
    expect(avant.mots.length).toBeGreaterThan(3);
    if (vise <= 5) {
      const moyen = (l: number[]) => l.reduce((s, v) => s + v, 0) / l.length;
      if (Math.abs(moyen(apres.traits) / moyen(avant.traits) - 1) > 0.05) fautes.push(`×${vise} traits : ${moyen(avant.traits).toFixed(2)} puis ${moyen(apres.traits).toFixed(2)}`);
    }
    passer(600);
    zoom = vise;
  }
  expect(fautes).toEqual([]);
});

it('une cote reste sous le titre de la page à tout zoom, sous les doigts comme après', () => {
  const { t, hote } = monter();
  let zoom = 1;
  for (const [vise] of CHEMIN) {
    const lacher = pincer(hote, vise / zoom);
    for (const quand of ['sous les doigts', 'après']) {
      for (const m of lire(t).mots) {
        const max = /^\d+,\d\d( m)?$/.test(m.t) ? 13.5 : 15;
        if (m.corps > max) throw new Error(`×${vise} ${quand} : ${dire(m)}, titre à ${TITRE}`);
      }
      if (quand === 'sous les doigts') lacher();
      passer(600);
    }
    zoom = vise;
  }
});

it('le détail paraît en fondu : à mi-chemin, l’ancien et le neuf se croisent', () => {
  const { t, hote } = monter();
  pincer(hote, 3)();
  const cotes = () => t.root.findAllByType(SvgText).filter((n) => /^\d+,\d\d( m)?$/.test([n.props.children].flat().join(''))).map(voile);
  passer(60);
  expect(cotes().some((o) => o > 0.05 && o < 0.95)).toBe(true);
  passer(600);
  // Rien d'à demi effacé ne traîne.
  expect(cotes().every((o) => o > 0.98)).toBe(true);
});

it('en édition, la cote d’un refend garde sa face : son chiffre ne change pas au lâcher', () => {
  // Entre un mur et ses deux faces, la longueur au nu diffère : 3,53 m d'un côté, 3,60 m de l'autre.
  for (const [l, h] of [[390, 844], [402, 874]]) {
    for (const vise of [1.75, 2, 2.2]) {
      const { t, hote } = monter(true, l, h);
      const lacher = pincer(hote, vise);
      const cotes = () => lire(t).mots.filter((m) => /^\d+,\d\d m$/.test(m.t));
      const avant = cotes();
      lacher();
      passer(600);
      const perdues = avant.filter((m) => !cotes().some((x) => x.t === m.t) && cotes().some((x) => Math.hypot(x.x - m.x, x.y - m.y) < 90));
      expect({ l, vise, perdues: perdues.map(dire) }).toEqual({ l, vise, perdues: [] });
      act(() => t.unmount());
      arbre = null;
    }
  }
});
