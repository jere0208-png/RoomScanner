/**
 * LE MEUBLE SOUS VOICEOVER — la phrase qui prend la place des flèches les
 * ôtait aussi à qui ne peut pas glisser ; et « Étirer le côté largeur- »
 * lisait le mot du magasin.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import React from 'react';
import { AccessibilityInfo, Text, View } from 'react-native';
import type { ObjectData } from 'react-native-room-scan';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor, SideHandle } from '../src/components/FloorplanEditor';
import { ObjectBar } from '../src/components/ObjectBar';
import { StripBar } from '../src/components/StripBar';
import type { WallSeg } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { finirLeGeste, mettreEnVol } from '../src/store/geste';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const SOL = -1.2;
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: SOL + 1.25, deuxFaces: true,
});
const meuble = (id: string, category: string, x: number, width: number, depth: number, height: number, base = 0, plus = {}): ObjectData =>
  ({ id, category, width, depth, height, roomId: 'r', transform: [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, x, SOL + base + height / 2, 0.07 + depth / 2, 1], ...plus }) as ObjectData;
const LIT = meuble('lit', 'bed', 1.25, 1.4, 2, 0.5);
const A = meuble('a', 'storage', 0.32, 0.45, 0.4, 0.55, 0, { modele: 'chevet' });
const B = meuble('b', 'storage', 2.18, 0.45, 0.4, 0.55, 0, { modele: 'chevet' });

const st = () => useScanStore.getState();
const le = (id: string) => st().objects.find((o) => o.id === id)!;
let t: TestRenderer.ReactTestRenderer;
const ouvrir = (objects: ObjectData[], choisi: string, l = 2.5, p = 5) => {
  act(() => {
    st().ouvrirExemple();
    useScanStore.setState({
      walls: [mur('n', 0, 0, l, 0), mur('e', l, 0, l, p), mur('s', l, p, 0, p), mur('w', 0, p, 0, 0)],
      openings: [], fixtures: [], ceiling: [], objects, niveauCourant: 0,
      rooms: [{ id: 'r', name: 'Chambre', kind: 'bedroom', center: { x: l / 2, z: p / 2 } }] as never,
    });
  });
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 800 } } });
  });
  act(() => plan().props.onSelectObject(choisi));
  act(() => t.root.findAllByType(StripBar)[0].props.actions.find((a: { mot: string }) => a.mot === 'Mesures').onPress());
};
afterEach(() => {
  act(() => t.unmount());
  mettreEnVol(null);
  finirLeGeste();
});
const plan = () => t.root.findByType(FloorplanEditor);
const barre = () => t.root.findAllByType(ObjectBar)[0]?.props as React.ComponentProps<typeof ObjectBar> | undefined;
const fleches = () => t.root.findAllByType(ObjectBar)[0].findAll((n) => typeof n.type === 'string' && /^Déplacer vers/.test(n.props.accessibilityLabel ?? '')).length;
const mot = () => t.root.findAllByType(ObjectBar)[0].findAllByType(Text).find((n) => / au plus : /.test([n.props.children].flat().join('')));
const retenir = () => act(() => barre()!.onResize!(1.66, 2));

const A11y = AccessibilityInfo as unknown as { isScreenReaderEnabled: jest.Mock; announceForAccessibility: jest.Mock; announceForAccessibilityWithOptions: jest.Mock };
const avecLecteur = (oui: boolean) => A11y.isScreenReaderEnabled.mockImplementation(() => Promise.resolve(oui));
const laisserLire = async () => {
  await act(async () => {
    await Promise.resolve();
  });
};
beforeEach(() => jest.clearAllMocks());
afterAll(() => avecLecteur(false));

describe('La phrase de la mesure retenue', () => {
  it('VoiceOver allumé : elle se dit sans « glisser », et les flèches restent', async () => {
    avecLecteur(true);
    ouvrir([LIT, A, B], 'lit');
    await laisserLire();
    retenir();
    expect(mot()!.props.accessibilityLabel).toMatch(/^1,4\d m au plus : déplacez une table de chevet\.$/);
    expect(fleches()).toBeGreaterThanOrEqual(4);
    const dites = [...A11y.announceForAccessibility.mock.calls, ...A11y.announceForAccessibilityWithOptions.mock.calls].map((x) => x[0]);
    expect(dites).toContainEqual(expect.stringMatching(/déplacez une table de chevet/));
  });

  it('éteint : elle prend leur place, comme voté', async () => {
    avecLecteur(false);
    ouvrir([LIT, A, B], 'lit');
    await laisserLire();
    retenir();
    expect(mot()).toBeDefined();
    expect(fleches()).toBe(0);
  });
});

describe('Les poignées de côté', () => {
  const poignees = () => t.root.findAllByType(SideHandle).map((h) => h.findAllByType(View)[0].props);
  const nom = (n: string) => poignees().find((p) => p.accessibilityLabel === `Étirer le côté ${n}`)!;

  it('disent le côté qu’on voit, chacune le sien', () => {
    ouvrir([LIT], 'lit');
    expect(poignees().map((p) => p.accessibilityLabel).sort()).toEqual(['bas', 'droit', 'gauche', 'haut'].map((x) => `Étirer le côté ${x}`));
    const ou = (n: string) => Object.assign({}, ...[nom(n).style].flat(3)) as { left: number; top: number };
    expect(ou('gauche').left).toBeLessThan(ou('droit').left);
    expect(ou('haut').top).toBeLessThan(ou('bas').top);
  });

  it('en biais aussi, elles ont quatre noms', () => {
    const [c, s] = [Math.SQRT1_2, Math.SQRT1_2];
    ouvrir([{ ...LIT, transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 2.5, SOL + 0.25, 2.5, 1] } as ObjectData], 'lit', 5);
    expect(new Set(poignees().map((p) => p.accessibilityLabel)).size).toBe(4);
  });

  it('se règlent d’un balayage : dix centimètres, l’autre bord reste, un seul « Annuler »', () => {
    ouvrir([{ ...LIT, transform: LIT.transform.map((v, i) => (i === 12 ? 2.5 : i === 14 ? 2.5 : v)) } as ObjectData], 'lit', 5);
    const bord = () => le('lit').transform[12] - le('lit').width / 2;
    const avant = bord();
    expect(nom('droit')).toMatchObject({ accessible: true, accessibilityRole: 'adjustable' });
    act(() => nom('droit').onAccessibilityAction({ nativeEvent: { actionName: 'increment' } }));
    expect(le('lit').width).toBeCloseTo(1.5, 3);
    expect(bord()).toBeCloseTo(avant, 3);
    act(() => st().undo());
    act(() => nom('bas').onAccessibilityAction({ nativeEvent: { actionName: 'decrement' } }));
    expect([le('lit').width, le('lit').depth].map((v) => Math.round(v * 100))).toEqual([140, 190]);
    act(() => st().undo());
    expect(le('lit').depth).toBe(2);
  });
});
