/**
 * LE MUR DU BUREAU, TOUCHÉ À L'ÉCRAN — demande du patron (02/01/2027) : des WC
 * accolés en faisaient « 1,06 m, mur porteur » ici et « 0,64 m, retour » à côté,
 * avec d'autres boutons. Où qu'on le touche, c'est le même mur, avec les mêmes
 * boutons ; n'en changer qu'une partie se demande.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import React from 'react';
import { Text, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { StripBar } from '../src/components/StripBar';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { geste } from '../tools/epreuves/doigtDansLaToile';
import { aLEcran } from '../tools/epreuves/feuille';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let t: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => t.unmount()));

const bande = () => {
  const b = t.root.findAllByType(StripBar).find((x) => /m$/.test(String(x.props.strong)));
  return b ? { dit: `${b.props.strong} ${b.props.note}`, boutons: (b.props.actions as { label: string; onPress: () => void }[]).filter((a) => a) } : null;
};
const agir = (label: string) => act(() => bande()!.boutons.find((a) => a.label === label)!.onPress());

it('mêmes mesures et mêmes boutons où qu’on touche ; « Une partie » se demande ; « Tout le mur » en revient', () => {
  act(() => {
    useScanStore.getState().ouvrirExemple();
    const sud = useScanStore.getState().walls.find((w) => w.id === 'sud#2')!;
    const id = useScanStore.getState().poserUnePiece(1.4, 1, 'WC', { mur: sud.id });
    useScanStore.getState().arreterPiece(id!);
    // Rien d'autre que le mur sous le doigt.
    useScanStore.setState({ fixtures: [], ceiling: [], objects: [] });
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 393, height: 600 } } });
  });
  const plan = () => t.root.findByType(FloorplanEditor);
  act(() => t.root.findAll((n) => n.props.accessibilityLabel === 'Édition' && typeof n.props.onPress === 'function')[0].props.onPress());
  const toucher = (x: number, z: number) => {
    const mur = plan().findAll((n) => n.props.wall?.type === 'wall' && typeof n.props.mapping?.toPx === 'function' && n.props.sansCorps)[0];
    const trace = mur.findAll((n) => n.props.points !== undefined || n.props.x1 !== undefined)[0];
    const p = aLEcran(trace, mur.props.mapping.toPx({ x, z }));
    const hote = plan().findAll((n) => typeof n.props.onTouchStart === 'function')[0];
    act(() => hote.props.onTouchStart({ nativeEvent: { pageX: p.x, pageY: p.y, locationX: p.x, locationY: p.y, touches: [1] } }));
    act(() => geste(plan(), p)?.());
  };
  const lus = [0.25, 0.5, 2.4].map((x) => {
    // Retoucher le mur tenu le lâche : chaque appui part de rien.
    act(() => plan().props.onSelectWall(null));
    toucher(x, 5.97);
    const b = bande()!;
    return `${b.dit} : ${b.boutons.map((a) => a.label).join(', ')}`;
  });
  expect(lus[0]).toMatch(/^2,53 × 2,50 m mur porteur/);
  expect(new Set(lus).size).toBe(1);
  expect(lus[0]).toContain('Une partie');
  expect(JSON.stringify(t.root.findAllByType(Text).map((n) => n.props.children))).not.toMatch(/retour/i);
  agir('Une partie du mur');
  expect(bande()!.dit).toMatch(/une partie/);
  agir('Tout le mur');
  expect(bande()!.dit).toMatch(/^2,53 × 2,50 m mur porteur/);
});
