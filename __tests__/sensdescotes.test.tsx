/**
 * TOUT CE QUI EST DEBOUT SE LIT DANS LE MÊME SENS — contrôle du 30/12, sur un
 * plan scanné : « 4,20 m » et « 1,80 m » se lisaient de haut en bas, contre un
 * « 6,48 m » de bas en haut. Le sens suivait celui dans lequel le scan avait
 * tracé le mur, et un scan ne rend jamais un mur tout à fait d'aplomb.
 *
 * Une seule règle, celle de la cote totale : de bas en haut. À l'écran comme
 * au PDF, quel que soit le sens du tracé.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import { Text as SvgText } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { buildScanPdf } from '../src/export/pdf';
import type { WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { angleDeLecture, lectureDuTrait } from '../src/ui/feuilleDuPlan';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

/**
 * Deux pièces l'une au-dessus de l'autre. `sens` retourne un mur sur deux ;
 * `faux` incline les murs debout de quelques millimètres, à gauche ou à droite.
 */
const murs = (sens: boolean, faux: number): WallSeg[] => {
  const e = faux;
  const l: [string, string, number, number, number, number][] = [
    ['h', 'r1', 0, 0, 4, 0],
    ['d1', 'r1', 4, 0, 4 + e, 4.2],
    ['m', 'r1', 4 + e, 4.2, e, 4.2],
    ['g1', 'r1', e, 4.2, 0, 0],
    ['m2', 'r2', e, 4.2, 4 + e, 4.2],
    ['d2', 'r2', 4 + e, 4.2, 4, 6.4],
    ['b', 'r2', 4, 6.4, 0, 6.4],
    ['g2', 'r2', 0, 6.4, e, 4.2],
  ];
  return l.map(([id, roomId, ax, az, bx, bz], i) => {
    const a = { x: ax, z: az };
    const b = { x: bx, z: bz };
    const tourne = sens && i % 2 === 1;
    return { id, roomId, type: 'wall' as const, a: tourne ? b : a, b: tourne ? a : b, height: 2.5, yCenter: 1.25 };
  });
};
const PIECES = [
  { id: 'r1', name: 'Séjour', floor: null },
  { id: 'r2', name: 'Chambre', floor: null },
];
const CAS: [string, boolean, number][] = [
  ['tracé en ronde', false, 0],
  ['un mur sur deux retourné', true, 0],
  ['penché à droite', false, 0.02],
  ['penché à gauche, retourné', true, -0.02],
];

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

function anglesALEcran(w: WallSeg[]): [string, number][] {
  act(() => {
    useScanStore.setState({
      walls: w, openings: [], objects: [], fixtures: [], ceiling: [], photos: [], notes: [], niveauCourant: 0,
      rooms: PIECES as never,
    });
    arbre = TestRenderer.create(<FloorplanEditor showMeasures editable={false} selectedWallId={null} onSelectWall={() => {}} />);
  });
  act(() => {
    arbre!.root.findAllByType(View).find((v) => v.props.onLayout)!.props.onLayout({ nativeEvent: { layout: { width: 390, height: 700 } } });
  });
  const out: [string, number][] = [];
  for (const t of arbre!.root.findAllByType(SvgText)) {
    const r = /^rotate\((-?[\d.e-]+)/.exec(String(t.props.transform ?? ''));
    if (r) out.push([[t.props.children].flat().join(''), Number(r[1])]);
  }
  return out;
}

describe('tout ce qui est debout se lit de bas en haut', () => {
  it.each(CAS)('à l’écran : %s', (_nom, sens, faux) => {
    const debout = anglesALEcran(murs(sens, faux)).filter(([, a]) => Math.abs(Math.sin((a * Math.PI) / 180)) > 0.9);
    // Les deux murs de gauche, ceux de droite, la profondeur totale (l'un peut manquer de place).
    expect(debout.length).toBeGreaterThanOrEqual(4);
    expect(debout.filter(([, a]) => a > 0)).toEqual([]);
  });

  it.each(CAS)('au PDF : %s', (_nom, sens, faux) => {
    const octets = buildScanPdf({
      name: 'Essai', walls: murs(sens, faux), openings: [], objects: [], rooms: PIECES as never, fixtures: [], date: new Date(2026, 0, 2),
    } as never, false);
    let src = '';
    for (const o of octets) src += String.fromCharCode(o);
    const debout: { t: string; sin: number }[] = [];
    for (const m of src.matchAll(/([\d.-]+) ([\d.-]+) [\d.-]+ [\d.-]+ [\d.-]+ [\d.-]+ Tm \(([\d,]+(?: m)?)\) Tj/g))
      if (Math.abs(Number(m[2])) > 0.9) debout.push({ t: m[3], sin: Number(m[2]) });
    expect(debout.length).toBeGreaterThanOrEqual(3);
    // Au PDF l'axe monte : de bas en haut, le sinus est positif.
    expect(debout.filter((d) => d.sin < 0)).toEqual([]);
  });

  it('le sens du tracé ne compte pas, et la cote reste du même côté', () => {
    for (let deg = -180; deg < 180; deg += 3) {
      const r = (deg * Math.PI) / 180;
      const a = { x: 0, y: 0 };
      const b = { x: 100 * Math.cos(r), y: 100 * Math.sin(r) };
      const aller = lectureDuTrait(a, b);
      const retour = lectureDuTrait(b, a);
      expect(retour.angle).toBeCloseTo(aller.angle, 6);
      expect(retour.n.x).toBeCloseTo(aller.n.x, 6);
      expect(retour.n.y).toBeCloseTo(aller.n.y, 6);
      expect(aller.angle).toBeGreaterThan(-100.001);
      expect(aller.angle).toBeLessThanOrEqual(80.001);
    }
    expect(angleDeLecture(90)).toBe(-90);
    expect(angleDeLecture(0)).toBe(0);
  });
});
