/**
 * LE SIGLE NE S'ÉCRIT PAS SUR LE MUR — vu de près, « INT » et « VV » tombaient
 * en rouge sur le noir de la cloison : on ne lisait plus ce que l'appareil est.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));

import React from 'react';
import Svg, { Text as SvgText } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FixtureLayer } from '../src/components/FixtureLayer';
import type { Fixture } from '../src/geometry/electrical';
import { pointInPolygon } from '../src/geometry/appearance';
import { wallQuads, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { light } from '../src/theme';

const mur = (id: string, a: Pt, b: Pt): WallSeg => ({ id, type: 'wall', a, b, height: 2.5, yCenter: 1.25, roomId: 'r1' });
const MURS = [mur('n', { x: 0, z: 0 }, { x: 5, z: 0 }), mur('e', { x: 5, z: 0 }, { x: 5, z: 4 }), mur('s', { x: 5, z: 4 }, { x: 0, z: 4 }), mur('o', { x: 0, z: 4 }, { x: 0, z: 0 })];

it.each([0, 0.6])('sur les quatre murs, au milieu et près de l’angle, le plan tourné de %s rad', (rot) => {
  const ech = 200;
  const [c, s] = [Math.cos(rot), Math.sin(rot)];
  const toPx = (p: Pt) => ({ x: (p.x * c - p.z * s) * ech, y: (p.x * s + p.z * c) * ech });
  const mapping = { scale: ech, toPx, toMeters: (q: { x: number; y: number }) => ({ x: (q.x * c + q.y * s) / ech, z: (-q.x * s + q.y * c) / ech }), deltaToMeters: (dx: number, dy: number) => ({ x: dx / ech, z: dy / ech }) };
  const quads = wallQuads(MURS);
  const appareils: Fixture[] = MURS.flatMap((w) => [0.25, 2].flatMap((along) => (['inter', 'va'] as const).map((kind, i): Fixture => ({ id: `${w.id}${along}${kind}`, kind, wallId: w.id, along: along + i * 0.5, height: 1.1, side: 1 }))));
  let arbre!: TestRenderer.ReactTestRenderer;
  act(() => { arbre = TestRenderer.create(<Svg width={400} height={400}><FixtureLayer walls={MURS} fixtures={appareils} quads={quads} mapping={mapping as never} viewRot={rot} elecLod={1} c={light} /></Svg>); });
  const mots = arbre.root.findAllByType(SvgText).map((t) => t.props).filter((p) => /^(INT|VV)$/.test(String(p.children)));
  // Chacun garde le sien : le taire n'aurait rien réglé.
  expect(mots).toHaveLength(appareils.length);
  const noirs = [...quads.values()].map((q) => [q.a1, q.b1, q.b2, q.a2].map(toPx).map((p) => ({ x: p.x, z: p.y })));
  const sur = mots.filter((p) => {
    const [l, h] = [String(p.children).length * p.fontSize * 0.58, p.fontSize * 0.75];
    return [0, 0.25, 0.5, 0.75, 1].some((i) => [0, 0.5, 1].some((j) => noirs.some((n) => pointInPolygon({ x: p.x + l * i, z: p.y - h * j }, n))));
  });
  expect(sur.map((p) => p.children)).toEqual([]);
  act(() => arbre.unmount());
});
