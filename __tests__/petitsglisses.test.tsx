/**
 * UN PETIT GLISSÉ D'UNE CHOSE DÉJÀ EN MAIN LA DÉPLACE — défaut 7 du débutant
 * (01/01/2027) : il approche une table du mur, huit points, et rien ne bouge ;
 * sa fiche se ferme. Sous dix points, tout passait pour un appui.
 *
 * Ce qu'on a déjà choisi se tient : un petit glissé sans hâte le déplace, et ne
 * le relâche jamais. Le doigt qui vise et tremble, lui, ne déplace rien.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { CeilingDragHandle, FloorplanEditor, GroupeDragHandle, ObjectDragHandle } from '../src/components/FloorplanEditor';
import { PoigneeDApplique } from '../src/components/LampesLayer';
import { PoigneeDOuverture } from '../src/components/PoigneeDOuverture';
import { appartementExemple } from '../src/data/exemple';
import { useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
let arbre: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => arbre.unmount()));
const st = () => useScanStore.getState();

interface Doigt {
  touchActive: boolean;
  startPageX: number;
  startPageY: number;
  startTimeStamp: number;
  currentPageX: number;
  currentPageY: number;
  currentTimeStamp: number;
  previousPageX: number;
  previousPageY: number;
  previousTimeStamp: number;
}

/** La main d'essai : elle tient l'archive des doigts, comme le système. */
function main() {
  let horloge = 1000;
  const bank: (Doigt | null)[] = [];

  const evenement = () => {
    const vivants = bank.filter((t): t is Doigt => !!t?.touchActive);
    return {
      nativeEvent: {
        touches: vivants.map((t, i) => ({
          identifier: i,
          pageX: t.currentPageX,
          pageY: t.currentPageY,
          locationX: t.currentPageX,
          locationY: t.currentPageY,
        })),
        locationX: vivants[0]?.currentPageX ?? 0,
        locationY: vivants[0]?.currentPageY ?? 0,
        pageX: vivants[0]?.currentPageX ?? 0,
        pageY: vivants[0]?.currentPageY ?? 0,
      },
      touchHistory: {
        touchBank: bank,
        numberActiveTouches: vivants.length,
        indexOfSingleActiveTouch: bank.findIndex((t) => t?.touchActive),
        mostRecentTimeStamp: horloge,
      },
    };
  };

  return {
    poser(x: number, y: number, id = 0) {
      horloge += 16;
      bank[id] = {
        touchActive: true,
        startPageX: x,
        startPageY: y,
        startTimeStamp: horloge,
        currentPageX: x,
        currentPageY: y,
        currentTimeStamp: horloge,
        previousPageX: x,
        previousPageY: y,
        previousTimeStamp: horloge,
      };
      return evenement();
    },
    bouger(x: number, y: number, id = 0) {
      horloge += 16;
      const t = bank[id];
      if (!t) throw new Error('ce doigt n’est pas posé');
      bank[id] = {
        ...t,
        previousPageX: t.currentPageX,
        previousPageY: t.currentPageY,
        previousTimeStamp: t.currentTimeStamp,
        currentPageX: x,
        currentPageY: y,
        currentTimeStamp: horloge,
      };
      return evenement();
    },
    lever(id = 0) {
      horloge += 16;
      const t = bank[id];
      if (t) bank[id] = { ...t, touchActive: false, currentTimeStamp: horloge };
      return evenement();
    },
  };
}


type Poignee = Record<string, ((e: unknown) => unknown) | undefined>;
/** La poignée dessinée par ce composant. */
const prise = (type: React.ElementType): Poignee => arbre.root.findAllByType(type)[0].findAllByType(View).map((n) => n.props as Poignee).find((p) => typeof p.onResponderGrant === 'function')!;

/** Le doigt va de (dx, dy), en `ms`, huit images. */
function glisser(type: React.ElementType, dx: number, dy: number, ms: number) {
  const m = main();
  act(() => { prise(type).onResponderGrant!(m.poser(200, 200)); });
  for (let i = 1; i <= 8; i++) {
    act(() => { jest.advanceTimersByTime(ms / 8); });
    act(() => { prise(type).onResponderMove!(m.bouger(200 + (dx * i) / 8, 200 + (dy * i) / 8)); });
  }
  act(() => { prise(type).onResponderRelease!(m.lever()); });
}

const choisis = { meuble: [] as unknown[], baie: [] as unknown[], lampe: [] as unknown[] };
function monter(o: Partial<React.ComponentProps<typeof FloorplanEditor>>) {
  for (const l of Object.values(choisis)) l.length = 0;
  act(() => {
    arbre = TestRenderer.create(
      <FloorplanEditor editable showMeasures selectedWallId={null} onSelectWall={() => {}} onSelectObject={(x: unknown) => void choisis.meuble.push(x)} onSelectOpening={(x: unknown) => void choisis.baie.push(x)}
        onSelectCeiling={(x: unknown) => void choisis.lampe.push(x)} ceiling={st().ceiling} {...o} />,
    );
  });
  const hote = arbre.root.findAllByType(View).find((n) => typeof n.props.onLayout === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')!;
  act(() => hote.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 700 } } }));
}
beforeEach(() => act(() => { st().reset(); useScanStore.setState(appartementExemple() as never); }));

const table = () => st().objects.find((o) => /^table(Repas|Ronde|Extensible)/.test(o.modele ?? ''))!;
const ou = (o: { transform: number[] }) => [o.transform[12], o.transform[14]];

describe('le meuble choisi', () => {
  it.each([[8, 0], [-8, 0], [0, 8], [0, -9], [7, 0], [5, 6]])('glissé de (%s, %s) points, il bouge d’autant et sa fiche reste', (dx, dy) => {
    const t = table();
    // Seule dans la pièce : rien ne l'arrête.
    act(() => useScanStore.setState({ objects: [t] }));
    monter({ selectedObjectId: t.id });
    const parMetre = (arbre.root.findAllByType(ObjectDragHandle)[0].props.mapping as { scale: number }).scale;
    const avant = ou(t);
    glisser(ObjectDragHandle, dx, dy, 300);
    const apres = ou(table());
    expect(Math.hypot(apres[0] - avant[0], apres[1] - avant[1]) * parMetre).toBeCloseTo(Math.hypot(dx, dy), 0);
    expect(choisis.meuble).toEqual([]);
  });

  it('tous les meubles de l’exemple, un petit glissé : aucune fiche ne se ferme, un « Annuler » rend tout', () => {
    for (const o of st().objects) {
      const avant = st().objects;
      monter({ selectedObjectId: o.id });
      if (!arbre.root.findAllByType(ObjectDragHandle).length) { act(() => arbre.unmount()); continue; }
      glisser(ObjectDragHandle, 8, 0, 260);
      expect([o.modele, choisis.meuble]).toEqual([o.modele, []]);
      if (st().objects !== avant) act(() => st().undo());
      expect(st().objects.map(ou)).toEqual(avant.map(ou));
      act(() => { arbre.unmount(); jest.advanceTimersByTime(1000); });
    }
    monter({});
  });

  it('un appui qui tremble ne le déplace pas ; franc, il le relâche', () => {
    const t = table();
    monter({ selectedObjectId: t.id });
    for (const [dx, dy, ms] of [[3, 2, 90], [6, 5, 110], [4, 4, 900]]) {
      glisser(ObjectDragHandle, dx, dy, ms);
      expect(ou(table())).toEqual(ou(t));
    }
    choisis.meuble.length = 0;
    glisser(ObjectDragHandle, 1, 1, 90);
    expect(choisis.meuble).toEqual([null]);
  });
});

it('glissé d’un trait, tenu, puis levé : la table est partie aussi', () => {
  const t = table();
  act(() => useScanStore.setState({ objects: [t] }));
  monter({ selectedObjectId: t.id });
  const m = main();
  act(() => { prise(ObjectDragHandle).onResponderGrant!(m.poser(200, 200)); });
  act(() => { prise(ObjectDragHandle).onResponderMove!(m.bouger(209, 200)); });
  expect(ou(table())).toEqual(ou(t));
  act(() => { jest.advanceTimersByTime(400); });
  act(() => { prise(ObjectDragHandle).onResponderRelease!(m.lever()); });
  expect(ou(table())).not.toEqual(ou(t));
  expect(choisis.meuble).toEqual([]);
});

describe('et tout ce qui se tient', () => {
  it('plusieurs meubles choisis : ils bougent, aucun n’est retiré du choix', () => {
    const ids = st().objects.slice(0, 2).map((o) => o.id);
    const onTap = jest.fn();
    act(() => { arbre = TestRenderer.create(<GroupeDragHandle ids={ids} box={{ x: 0, y: 0, w: 50, h: 50 }} mapping={{ deltaToMeters: (x: number, y: number) => ({ x: x / 100, z: y / 100 }) } as never} onTap={onTap} />); });
    const avant = st().objects.slice(0, 2).map(ou);
    const spy = jest.spyOn(st(), 'deplacerMeubles');
    glisser(GroupeDragHandle, 8, 0, 300);
    expect(spy).toHaveBeenCalled();
    expect(st().objects.slice(0, 2).map(ou)).not.toEqual(avant);
    expect(onTap).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('la porte choisie glisse de huit points, et reste choisie', () => {
    const o = st().openings.find((x) => x.type === 'window') ?? st().openings[0];
    monter({ selectedOpeningId: o.id });
    const horizontale = Math.abs(o.b.x - o.a.x) > Math.abs(o.b.z - o.a.z);
    glisser(PoigneeDOuverture, horizontale ? 8 : 0, horizontale ? 0 : 8, 300);
    const apres = st().openings.find((x) => x.id === o.id)!;
    expect(Math.hypot(apres.a.x - o.a.x, apres.a.z - o.a.z)).toBeGreaterThan(0.05);
    expect(choisis.baie).toEqual([]);
  });

  it('la lampe du plafond, et l’applique le long de son mur', () => {
    const cl = st().ceiling.find((x) => !x.trace)!;
    const onTap = jest.fn();
    const mapping = { deltaToMeters: (x: number, y: number) => ({ x: x / 100, z: y / 100 }) } as never;
    act(() => { arbre = TestRenderer.create(<CeilingDragHandle id={cl.id} center={{ x: 0, y: 0 }} rayon={10} mapping={mapping} at={cl.at} onTap={onTap} />); });
    glisser(CeilingDragHandle, 8, 0, 300);
    expect(st().ceiling.find((x) => x.id === cl.id)!.at.x).toBeCloseTo(cl.at.x + 0.08, 2);
    expect(onTap).not.toHaveBeenCalled();
    act(() => arbre.unmount());
    const w = st().walls.find((x) => Math.abs(x.b.x - x.a.x) > 2)!;
    const f = { id: 'app', kind: 'applique', wallId: w.id, along: 1, height: 1.8, side: 1 } as never;
    act(() => useScanStore.setState({ fixtures: [f] }));
    act(() => { arbre = TestRenderer.create(<PoigneeDApplique f={f} wall={w} center={{ x: 0, y: 0 }} rayon={10} mapping={mapping} />); });
    glisser(PoigneeDApplique, 8, 0, 300);
    expect(Math.abs(st().fixtures[0].along - 1)).toBeGreaterThan(0.03);
  });
});
