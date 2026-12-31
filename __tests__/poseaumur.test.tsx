/**
 * « TOUCHEZ UN MUR » : C'EST UN MUR QUI RÉPOND — testeur « électricien » du
 * tour 1. Une prise à poser, et l'on touche le mur de la cuisine : « 5 éléments
 * ici : Prise 20 A, Sortie de câble, Prise 20 A, Rangement, Fenêtre ». Le mur
 * n'était pas dans la liste, et la pose restait armée. Sur un mur percé,
 * l'appui choisissait un retour ou la porte, et rien ne se posait non plus.
 *
 * Pendant la pose, un calque passe devant tout le dessin et rend le mur le
 * plus proche du doigt. Les autres gestes en attente ne changent pas.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { appartementExemple } from '../src/data/exemple';
import { pieceDuCote } from '../src/geometry/electrical';
import { pointOnSeg, segLength, wallRuns, type Pt } from '../src/geometry/floorplan';
import { Toolbar2D } from '../src/screens/result/ResultToolbar';
import { ElecSheet } from '../src/screens/result/ElecSheet';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import * as main from '../src/ui/haptic';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const ex = appartementExemple();
let t: TestRenderer.ReactTestRenderer;
beforeEach(() => {
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ ...ex, dirty: false });
  });
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => jest.advanceTimersByTime(300));
  act(() => {
    const cadre = editeur()
      .findAllByType(View)
      .find((n) => typeof n.props.onLayout === 'function')!;
    cadre.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 640 } } });
  });
  act(() => jest.advanceTimersByTime(300));
});
afterEach(() => {
  act(() => t.unmount());
  jest.restoreAllMocks();
});

const editeur = () => t.root.findByType(FloorplanEditor);
const calque = () =>
  t.root.findAll((n) => n.props.testID === 'calque-pose-murale' && typeof n.props.onPress === 'function')[0];
/** « Élec », puis une prise : sans mur choisi, la pose attend le sien. */
function choisirAuCatalogue() {
  act(() => t.root.findByType(ElecSheet).props.onClose());
  act(() => editeur().props.onSelectWall(null));
  act(() => t.root.findByType(Toolbar2D).props.onFixture());
  act(() => t.root.findByType(ElecSheet).props.onChoose('prise'));
}
const versEcran = (p: Pt): { x: number; y: number } =>
  editeur().findAll((n) => typeof n.props.mapping?.toPx === 'function')[0].props.mapping.toPx(p);

/** Un appui au point du plan (m) : le calque passe devant, c'est lui qui le reçoit. */
function toucher(m: Pt) {
  const p = versEcran(m);
  expect(calque()).toBeTruthy();
  act(() => calque().props.onPress({ nativeEvent: { pageX: p.x, pageY: p.y } }));
}
const posee = () => useScanStore.getState().fixtures.find((f) => !ex.fixtures.some((e) => e.id === f.id));
const mur = (id: string) => ex.walls.find((w) => w.id === id)!;
/** Un point du plan : à la fraction `f` du mur, à `out` mètres de son axe. */
const pres = (id: string, f: number, out: number): Pt => {
  const w = mur(id);
  const L = segLength(w);
  return {
    x: w.a.x + (w.b.x - w.a.x) * f - ((w.b.z - w.a.z) / L) * out,
    z: w.a.z + (w.b.z - w.a.z) * f + ((w.b.x - w.a.x) / L) * out,
  };
};

it('toucher un appareil déjà posé équipe son mur, cuisine comprise', () => {
  // Un appareil par mur équipé : chacun couvre le mur sous le doigt.
  const parMur = new Map(ex.fixtures.map((f) => [f.wallId, f]));
  for (const f of parMur.values()) {
    act(() => useScanStore.setState({ fixtures: ex.fixtures }));
    choisirAuCatalogue();
    toucher(pres(f.wallId, f.along / segLength(mur(f.wallId)), 0));
    expect([f.id, posee()?.wallId]).toEqual([f.id, f.wallId]);
  }
});

it('toucher une porte ou une fenêtre équipe le mur percé', () => {
  for (const o of ex.openings.slice(0, 5)) {
    act(() => useScanStore.setState({ fixtures: ex.fixtures }));
    choisirAuCatalogue();
    const milieu = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
    toucher(milieu);
    const w = posee();
    expect(w).toBeTruthy();
    expect(pointOnSeg(milieu, mur(w!.wallId).a, mur(w!.wallId).b).dist).toBeLessThan(0.1);
  }
});

it('sur une cloison, la prise va du côté touché, sur le trumeau touché', () => {
  let essais = 0;
  for (const w of ex.walls) {
    const [une, autre] = ([1, -1] as const).map((s) => pieceDuCote(w, s, ex.walls, ex.rooms));
    if (!une || !autre || une === autre) continue;
    // Les trumeaux d'un mur percé, assez longs pour que les murs d'à côté soient plus loin.
    const pans = wallRuns(w, ex.openings);
    if (!pans.some((r) => r.kind !== 'mur')) continue;
    for (const r of pans.filter((x) => x.kind === 'mur' && (x.t1 - x.t0) * segLength(w) > 0.55)) {
      for (const cote of [1, -1] as const) {
        act(() => useScanStore.setState({ fixtures: [] }));
        choisirAuCatalogue();
        toucher(pres(w.id, (r.t0 + r.t1) / 2, 0.25 * cote));
        const p = useScanStore.getState().fixtures[0];
        expect(p.wallId).toBe(w.id);
        expect(pieceDuCote(w, p.side, ex.walls, ex.rooms)).toBe(cote === 1 ? une : autre);
        const t0 = p.along / segLength(w);
        expect(t0).toBeGreaterThan(r.t0);
        expect(t0).toBeLessThan(r.t1);
        essais++;
      }
    }
  }
  expect(essais).toBeGreaterThan(3);
});

it('loin de tout mur, rien ne se pose et l’attente continue', () => {
  const alerte = jest.spyOn(main, 'haptic').mockReturnValue(true);
  choisirAuCatalogue();
  toucher({ x: 3.4, z: 2 });
  expect(posee()).toBeUndefined();
  expect(alerte).toHaveBeenCalledWith('alerte');
  expect(calque()).toBeTruthy();
});

it('une porte restée choisie ne garde pas ses poignées devant le mur', () => {
  act(() => editeur().props.onSelectOpening(ex.openings[0].id));
  expect(editeur().props.selectedOpeningId).toBe(ex.openings[0].id);
  act(() => t.root.findByType(Toolbar2D).props.onFixture());
  act(() => t.root.findByType(ElecSheet).props.onChoose('prise'));
  expect(editeur().props.selectedOpeningId).toBeNull();
});

it('hors de l’édition, une porte choisie n’est plus en bleu sur le plan', () => {
  const porte = ex.openings.find((o) => o.type === 'door')!;
  const traits = () => editeur().findAll((n) => typeof n.type === 'string' && typeof n.props.stroke !== 'undefined').map((n) => JSON.stringify(n.props.stroke));
  const editer = () =>
    act(() => t.root.findAll((n) => typeof n.props.onPress === 'function' && /^(Édition|Terminer|Modifier le plan)$/.test(String(n.props.label ?? n.props.mot ?? '')))[0].props.onPress());
  const bleus = (avant: string[], apres: string[]) => apres.filter((x, k) => x !== avant[k]).length + Math.abs(apres.length - avant.length);
  const repos = traits();
  // La toucher ouvre l'Édition ; « Terminer » la laisse choisie, en lecture.
  act(() => editeur().props.onSelectOpening(porte.id));
  expect(editeur().props.editable).toBe(true);
  act(() => jest.advanceTimersByTime(600));
  editer();
  act(() => jest.advanceTimersByTime(600));
  expect([editeur().props.editable, editeur().props.selectedOpeningId]).toEqual([false, porte.id]);
  expect(bleus(repos, traits())).toBe(0);
  editer();
  act(() => jest.advanceTimersByTime(600));
  expect(editeur().props.editable).toBe(true);
  const choisie = traits();
  act(() => editeur().props.onSelectOpening(null));
  expect(bleus(traits(), choisie)).toBeGreaterThan(0);
});

it('le calque ne vient que pour la pose murale', () => {
  expect(calque()).toBeUndefined();
  // Relier un interrupteur vise les appareils : ils restent touchables.
  act(() => t.root.findByType(ElecSheet).props.onLinkRequest(ex.fixtures[0].id));
  expect(calque()).toBeUndefined();
  choisirAuCatalogue();
  expect(calque()).toBeTruthy();
  toucher(pres(ex.fixtures[0].wallId, 0.5, 0));
  expect(calque()).toBeUndefined();
});
