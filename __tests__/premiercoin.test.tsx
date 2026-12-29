/**
 * LE PREMIER COIN TOMBE SOUS LE DOIGT — constat du banc navigateur : « Tracer
 * les murs au doigt », premier appui, et le coin se posait 126 points plus
 * bas. Le suivant tombait juste.
 *
 * L'ORDRE DES ÉVÈNEMENTS FAIT TOUT : `onPressIn` (le répondeur) part AVANT
 * `onTouchStart`, qui mesurait la place du cadre dans la fenêtre. La première
 * visée lisait donc une place vieille d'un geste — zéro au premier appui,
 * celle d'avant quand le cadre venait de bouger (« Fermer la pièce ») —, et
 * le lâcher reprenait cette visée-là. Les bancs d'avant posaient le cadre en
 * (0, 0) : la faute y valait zéro.
 *
 * Ici le cadre est SOUS UN BANDEAU, et le doigt joue les évènements dans leur
 * ordre : appui, puis pose, puis mouvement, puis lâcher.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import { Rect } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { useScanStore } from '../src/store/scanStore';
import type { Pt } from '../src/geometry/floorplan';
import type { DepartDuMur, Visee } from '../src/geometry/traceMurs';

type Px = { x: number; y: number };
const BANDEAU: Px = { x: 12, y: 162 };

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

/** Le plan monté dans la page ; `placer` déplace le cadre, avec ou sans `onLayout`. */
function monter(props: Partial<React.ComponentProps<typeof FloorplanEditor>>) {
  let origine = BANDEAU;
  act(() => {
    useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], photos: [] });
    arbre = TestRenderer.create(
      <FloorplanEditor showMeasures editable selectedWallId={null} onSelectWall={() => {}} {...props} />,
    );
  });
  const t = arbre!;
  const cadre = () =>
    t.root
      .findAllByType(View)
      .find((n) => typeof n.props.onLayout === 'function' && typeof n.props.onTouchStart === 'function')!;
  (cadre().instance as { measureInWindow: unknown }).measureInWindow = (cb: (x: number, y: number) => void) =>
    cb(origine.x, origine.y);
  const mettreEnPage = () =>
    act(() => cadre().props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 366, height: 480 } } }));
  mettreEnPage();
  const calque = (label: string) => t.root.findAllByType(Rect).find((n) => n.props.accessibilityLabel === label)!;
  const evt = (p: Px) => ({ nativeEvent: { pageX: p.x, pageY: p.y, locationX: 0, locationY: 0 } });
  return {
    t,
    calque,
    deplacer: (o: Px) => {
      origine = o;
    },
    mettreEnPage,
    /** Un vrai doigt : l'appui AVANT la pose, comme sur le téléphone. */
    doigt(label: string, ...chemin: Px[]) {
      act(() => calque(label).props.onPressIn(evt(chemin[0])));
      act(() => cadre().props.onTouchStart(evt(chemin[0])));
      for (const p of chemin.slice(1)) act(() => calque(label).props.onResponderMove(evt(p)));
      act(() => calque(label).props.onPressOut(evt(chemin[chemin.length - 1])));
    },
  };
}

/** Le point du plan sous un point de la PAGE, le cadre étant posé en `o`. */
const sousLeDoigt = (t: TestRenderer.ReactTestRenderer, p: Px, o: Px): Pt =>
  t.root
    .find((n) => typeof n.props?.versCadre === 'function' && !!n.props?.mapping)
    .props.mapping.toMeters({ x: p.x - o.x, y: p.y - o.y });
const memePoint = (a: Pt, b: Pt) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.011);

describe('tracer des murs, cadre sous un bandeau', () => {
  const tracer = (recu: Visee[]) =>
    monter({ traceMurs: { coins: [], aimant: false }, onTraceCoin: (v) => recu.push(v) });

  it('le tout premier appui pose le coin sous le doigt', () => {
    const recu: Visee[] = [];
    const m = tracer(recu);
    m.doigt('Tracer un mur', { x: 90, y: 330 });
    expect(recu).toHaveLength(1);
    memePoint(recu[0].p, sousLeDoigt(m.t, { x: 90, y: 330 }, BANDEAU));
  });

  it('le réticule est au bon endroit dès l’appui, avant toute pose', () => {
    const m = tracer([]);
    act(() =>
      m.calque('Tracer un mur').props.onPressIn({ nativeEvent: { pageX: 90, pageY: 330 } }),
    );
    const croix = m.t.root.findAll((n) => n.props?.r === 15 && typeof n.props?.cy === 'number')[0];
    expect(croix.props.cy).toBeCloseTo(330 - BANDEAU.y, 0);
  });

  it('le cadre a bougé sans se remettre en page : le lâcher refait la visée', () => {
    const recu: Visee[] = [];
    const m = tracer(recu);
    const plusHaut = { x: 12, y: 40 };
    m.deplacer(plusHaut);
    m.doigt('Tracer un mur', { x: 200, y: 300 });
    memePoint(recu[0].p, sousLeDoigt(m.t, { x: 200, y: 300 }, plusHaut));
  });

  it('… et un doigt qui tremble de deux points pose un coin, pas un mur', () => {
    const recu: Visee[] = [];
    const m = tracer(recu);
    const plusHaut = { x: 12, y: 40 };
    m.deplacer(plusHaut);
    // La place du cadre change entre l'appui et le mouvement : ce n'est pas
    // le doigt qui a glissé de cent vingt points.
    m.doigt('Tracer un mur', { x: 200, y: 300 }, { x: 201, y: 301 });
    memePoint(recu[0].p, sousLeDoigt(m.t, { x: 201, y: 301 }, plusHaut));
  });

  it('un vrai glissé tire un mur, ses deux bouts sous le doigt', () => {
    const recu: { v: Visee; depart?: DepartDuMur }[] = [];
    const m = monter({ traceMurs: { coins: [], aimant: false }, onTraceCoin: (v, depart) => recu.push({ v, depart }) });
    const plusHaut = { x: 12, y: 40 };
    // Le cadre a bougé depuis sa mise en page : le départ se relit aussi.
    m.deplacer(plusHaut);
    m.doigt('Tracer un mur', { x: 150, y: 300 }, { x: 170, y: 310 }, { x: 200, y: 340 });
    expect(recu).toHaveLength(1);
    const depart = recu[0].depart!;
    expect(depart.de).toBe('neuf');
    if (depart.de === 'neuf') memePoint(depart.p, sousLeDoigt(m.t, { x: 150, y: 300 }, plusHaut));
    memePoint(recu[0].v.p, sousLeDoigt(m.t, { x: 200, y: 340 }, plusHaut));
  });
});

describe('tirer une pièce, cadre sous un bandeau', () => {
  const NOM = 'Tirer une pièce';
  const tirer = (recu: [Pt, Pt][]) =>
    monter({
      tracantPiece: true,
      onTracerPiece: (a, b) => recu.push([a, b]),
      // Le calque de tracé est là pour son seul `mapping` : le même que le plan.
      traceMurs: { coins: [], aimant: false },
    });

  it('son nom se dit avec l’accent : c’est VoiceOver qui le lit', () => {
    const m = tirer([]);
    expect(m.calque(NOM)).toBeDefined();
  });

  it('les deux coins tombent sous le doigt, même quand le cadre vient de bouger', () => {
    for (const o of [BANDEAU, { x: 12, y: 40 }]) {
      const recu: [Pt, Pt][] = [];
      const m = tirer(recu);
      m.deplacer(o);
      m.doigt(NOM, { x: 100, y: 250 }, { x: 180, y: 300 }, { x: 260, y: 400 });
      expect(recu).toHaveLength(1);
      memePoint(recu[0][0], sousLeDoigt(m.t, { x: 100, y: 250 }, o));
      memePoint(recu[0][1], sousLeDoigt(m.t, { x: 260, y: 400 }, o));
      act(() => m.t.unmount());
      arbre = null;
    }
  });
});
