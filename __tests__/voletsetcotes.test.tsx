/**
 * UNE COTE NE TOUCHE PAS LES VOLETS — planche relue le 30/12/2026 : « 4,93 m »
 * au-dessus du séjour frôlait les battants repliés de ses deux fenêtres (1,1 à
 * 1,4 point). Elle compte maintenant depuis le volet, pas depuis la façade.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { Path, Text as SvgText } from 'react-native-svg';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { appartementExemple } from '../src/data/exemple';
import { useScanStore } from '../src/store/scanStore';

type Boite = [number, number, number, number];
let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

function plan(w: number, h: number, edition: boolean) {
  const e = appartementExemple();
  act(() => {
    useScanStore.setState({
      ...e,
      openings: e.openings.map((o) => (o.type === 'window' ? { ...o, volet: 'battant' as const } : o)),
      showFurniture: true, showSurfaces: true,
    } as never);
    arbre = TestRenderer.create(<FloorplanEditor showMeasures editable={edition} showFixtures={false} showCeiling={false} selectedWallId={null} onSelectWall={() => {}} />);
  });
  act(() => arbre!.root.findAllByType(View)[0].props.onLayout?.({ nativeEvent: { layout: { width: w, height: h } } }));
  return arbre!.root;
}

const autour = (pts: [number, number][]): Boite => {
  const [x, y] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
};
const ecart = (a: Boite, b: Boite) => {
  const dx = Math.max(a[0] - b[2], b[0] - a[2]);
  const dy = Math.max(a[1] - b[3], b[1] - a[3]);
  return dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy);
};
/** L'encre des chiffres, virgule comprise, à son inclinaison. */
const cotes = (r: TestRenderer.ReactTestInstance) =>
  r.findAllByType(SvgText).flatMap((n) => {
    const t = [n.props.children].flat().join('');
    if (!/^\d+,\d\d m$/.test(t)) return [];
    const [f, x, y] = [Number(n.props.fontSize), Number(n.props.x), Number(n.props.y)];
    const [a, cx, cy] = (/rotate\(([^)]*)\)/.exec(String(n.props.transform)) ?? ['', '0,0,0'])[1].split(/[\s,]+/).map(Number);
    const l = (t.length * f * 0.55) / 2;
    const [co, si] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
    const pts = ([[x - l, y - 0.73 * f], [x + l, y - 0.73 * f], [x + l, y + 0.14 * f], [x - l, y + 0.14 * f]] as [number, number][])
      .map(([u, v]): [number, number] => [cx + (u - cx) * co - (v - cy) * si, cy + (u - cx) * si + (v - cy) * co]);
    return [{ t, b: autour(pts) }];
  });
const trace = (p: TestRenderer.ReactTestInstance): Boite => {
  const n = (String(p.props.d).match(/-?[\d.]+(e-?\d+)?/g) ?? []).map(Number);
  const [x0, y0, x1, y1] = autour(Array.from({ length: n.length / 2 }, (_, i) => [n[2 * i], n[2 * i + 1]]));
  return [x0 - 0.5, y0 - 0.5, x1 + 0.5, y1 + 0.5];
};
/** Les volets, avec la moitié de leur trait. */
const volets = (r: TestRenderer.ReactTestInstance) => r.findAllByType(Path).filter((p) => String(p.props.testID).startsWith('volet-')).map(trace);

describe.each([[375, 667], [390, 844], [402, 874]])('à %i de large', (w, h) => {
  it.each([['en lecture', false], ['en édition', true]] as const)('trois points au moins entre une cote et un volet, %s', (_, edition) => {
    const r = plan(w, h, edition);
    const [c, v] = [cotes(r), volets(r)];
    expect(v).toHaveLength(9);
    expect(c.length).toBeGreaterThan(6);
    expect(c.filter(({ b }) => v.some((x) => ecart(b, x) < 3)).map(({ t }) => t)).toEqual([]);
    // Ni l'une sur l'autre, ni sur la ligne des cotes hors tout.
    c.forEach((a, i) => c.slice(i + 1).forEach((b) => expect(ecart(a.b, b.b)).toBeGreaterThan(3)));
    const totales = r.findAll((n) => n.props.testID === 'cotes-totales')[0]?.findAllByType(Path).map(trace) ?? [];
    expect(totales).toHaveLength(edition ? 0 : 2);
    for (const { t, b } of c) if (!['8,48 m', '6,48 m'].includes(t)) expect([t, totales.every((l) => ecart(b, l) >= 3)]).toEqual([t, true]);
  });
});
