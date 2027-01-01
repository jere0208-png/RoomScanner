/**
 * GLISSER OU TOURNER UNE TABLE EMMÈNE SES CHAISES — au doigt, aux flèches, et
 * d'un quart de tour ; un seul « Annuler ». La règle de « autour » est dans
 * `tablee.test.ts` ; ici, les vrais gestes, sur le vrai magasin.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import type { ObjectData } from 'react-native-room-scan';
import { ObjectDragHandle, RotateHandle, SuitLeDoigt } from '../src/components/FloorplanEditor';
import { catalogItem } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import * as tablee from '../src/geometry/tablee';
import { finirLeGeste, mettreEnVol, useEnVol } from '../src/store/geste';
import { useScanStore } from '../src/store/scanStore';

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1', deuxFaces: true,
});
/** Un séjour de 6 × 6 : le nu intérieur est à 0,07 des axes. */
const MURS = [mur('n', 0, 0, 6, 0), mur('e', 6, 0, 6, 6), mur('s', 6, 6, 0, 6), mur('w', 0, 6, 0, 0)];

function meuble(id: string, modele: string, x: number, z: number, cap = 0, plus: object = {}): ObjectData {
  const m = catalogItem(modele)!;
  const [c, s] = [Math.cos((cap * Math.PI) / 180), Math.sin((cap * Math.PI) / 180)];
  return {
    id, category: m.category, modele, roomId: 'r1', width: m.w, depth: m.d, height: m.h, baseWidth: m.w, baseDepth: m.d,
    transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, m.h / 2, z, 1], ...plus,
  } as ObjectData;
}
const REPAS = () => [
  meuble('t', 'tableRepas', 3, 3),
  meuble('a', 'chaise', 2.6, 2.25, 180),
  meuble('b', 'chaise', 3.4, 2.25, 180),
  meuble('c', 'chaise', 2.6, 3.75, 0),
  meuble('d', 'chaise', 3.4, 3.75, 0),
];

const st = () => useScanStore.getState();
const ou = (id: string) => {
  const t = st().objects.find((o) => o.id === id)!.transform;
  return { x: Math.round(t[12] * 1000) / 1000, z: Math.round(t[14] * 1000) / 1000, cap: Math.round((Math.atan2(t[2], t[0]) * 180) / Math.PI) };
};
const tous = () => Object.fromEntries(st().objects.map((o) => [o.id, ou(o.id)]));
/** Ce que voit la table de sa chaise : la même chose avant et après. */
const ecart = (id: string) => ({ x: Math.round((ou(id).x - ou('t').x) * 100) / 100, z: Math.round((ou(id).z - ou('t').z) * 100) / 100 });

const poser = (objects: ObjectData[]) => {
  st().reset();
  useScanStore.setState({ walls: MURS, openings: [], objects, rooms: [{ id: 'r1', name: 'Séjour', floor: null }] as never });
};
beforeEach(() => poser(REPAS()));

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  mettreEnVol(null);
  finirLeGeste();
});

/** Cent points d'écran font un mètre. */
const CENT = { toPx: (p: { x: number; z: number }) => ({ x: p.x * 100, y: p.z * 100 }), toMeters: (p: { x: number; y: number }) => ({ x: p.x / 100, z: p.y / 100 }), deltaToMeters: (dx: number, dy: number) => ({ x: dx / 100, z: dy / 100 }), scale: 100, off: { x: 0, y: 0 } } as never;

type Trace = Record<string, number | boolean>;
/** Un doigt sur la poignée : `aller` en points d'écran depuis l'appui. */
function doigt(poignee: React.ReactElement) {
  act(() => {
    arbre = TestRenderer.create(poignee);
  });
  const h = arbre!.root.findAllByType(View).find((v) => v.props.onResponderMove)!.props;
  let horloge = 1000;
  let t: Trace = {};
  const ev = () => ({
    nativeEvent: { touches: [], locationX: 0, locationY: 0, pageX: 0, pageY: 0 },
    touchHistory: { touchBank: [t], numberActiveTouches: t.touchActive ? 1 : 0, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: horloge },
  });
  const X = 500;
  t = { touchActive: true, startPageX: X, startPageY: X, startTimeStamp: 1000, currentPageX: X, currentPageY: X, currentTimeStamp: 1000, previousPageX: X, previousPageY: X, previousTimeStamp: 1000 };
  act(() => {
    h.onStartShouldSetResponder(ev());
    h.onResponderGrant(ev());
  });
  return {
    aller(dx: number, dy: number) {
      horloge += 16;
      t = { ...t, previousPageX: t.currentPageX, previousPageY: t.currentPageY, previousTimeStamp: t.currentTimeStamp, currentPageX: X + dx, currentPageY: X + dy, currentTimeStamp: horloge };
      act(() => h.onResponderMove(ev()));
    },
    lever() {
      horloge += 16;
      t = { ...t, touchActive: false };
      act(() => h.onResponderRelease(ev()));
    },
  };
}
const prendre = (id: string) => {
  const o = st().objects.find((x) => x.id === id)!;
  return doigt(<ObjectDragHandle objectId={id} center={{ x: 0, y: 0 }} half={{ x: 40, y: 40 }} mapping={CENT} raw={o} />);
};
const enVol = (id: string) => useEnVol.getState().suite?.get(id)?.transform;

describe('La table glissée au doigt', () => {
  it('ses quatre chaises suivent, écarts gardés, en un seul « Annuler »', () => {
    const avant = tous();
    const ecarts = ['a', 'b', 'c', 'd'].map(ecart);
    const d = prendre('t');
    for (let i = 1; i <= 10; i++) d.aller(i * 10, i * 5);
    d.lever();
    expect(ou('t')).toMatchObject({ x: 4, z: 3.5 });
    expect(['a', 'b', 'c', 'd'].map(ecart)).toEqual(ecarts);
    act(() => st().undo());
    expect(tous()).toEqual(avant);
    expect(st().canUndo).toBe(false);
  });

  it('elles volent avec elle sous le doigt, sans écrire le magasin', () => {
    const objets = st().objects;
    const d = prendre('t');
    d.aller(50, 0);
    expect(enVol('a')![12]).toBeCloseTo(3.1, 6);
    expect(st().objects).toBe(objets);
    // Et ce sont ces chaises-là que le plan dessine.
    let vue: ObjectData | null = null;
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(<SuitLeDoigt objet={objets[1]} render={(o) => ((vue = o), null)} />);
    });
    expect(vue!.transform[12]).toBeCloseTo(3.1, 6);
    act(() => t.unmount());
    d.lever();
    expect(useEnVol.getState().suite).toBeNull();
  });

  it('la liste se lit au début du geste, pas à chaque image', () => {
    const lue = jest.spyOn(tablee, 'tableeDe');
    const d = prendre('t');
    const audebut = lue.mock.calls.length;
    for (let i = 1; i <= 30; i++) d.aller(i * 3, 0);
    expect(lue.mock.calls.length).toBe(audebut);
    d.lever();
    lue.mockRestore();
  });

  it('contre un mur : la table va jusqu’au bout, les chaises de ce côté rentrent dessous, rien ne traverse', () => {
    const d = prendre('t');
    for (let i = 1; i <= 14; i++) d.aller(0, i * 20);
    // Sous le doigt déjà, aucune chaise n'est derrière le mur.
    expect(enVol('c')![14]).toBeLessThan(6);
    d.lever();
    expect(ou('t').z).toBeCloseTo(6 - 0.07 - 0.45, 2);
    for (const id of ['c', 'd']) expect(ou(id).z + 0.225).toBeLessThanOrEqual(6 - 0.069);
    expect(ecart('a')).toEqual({ x: -0.4, z: -0.75 });
    expect(ecart('c').x).toBeCloseTo(-0.4, 1);
  });

  it('le doigt passé dans l’angle : sous le doigt aussi, toutes restent dans la pièce', () => {
    const d = prendre('t');
    for (let i = 1; i <= 10; i++) d.aller(-30.5 * i, 32 * i);
    // Le plan retient la table contre les murs : ses chaises sont autour de CETTE table-là.
    for (const id of ['a', 'b', 'c', 'd']) {
      const t = enVol(id)!;
      expect([id, t[12] > 0.07 && t[12] < 5.93 && t[14] > 0.07 && t[14] < 5.93]).toEqual([id, true]);
    }
    d.lever();
  });

  it('jusqu’au mur et retour, dans le même geste : les écarts reviennent', () => {
    const ecarts = ['a', 'b', 'c', 'd'].map(ecart);
    const d = prendre('t');
    d.aller(0, 240);
    d.aller(0, 60);
    d.lever();
    expect(['a', 'b', 'c', 'd'].map(ecart)).toEqual(ecarts);
  });

  it('un mur de l’étage du dessus n’arrête personne', () => {
    useScanStore.setState({
      walls: [...MURS, { ...mur('h', 0, 4.5, 6, 4.5), roomId: 'r2', niveau: 1 }],
      rooms: [{ id: 'r1', name: 'Séjour', floor: null }, { id: 'r2', name: 'Chambre', floor: null, niveau: 1 }] as never,
    });
    const d = prendre('t');
    d.aller(0, 80);
    expect(enVol('c')![14]).toBeCloseTo(4.55, 6);
    d.lever();
    expect(ecart('c')).toEqual({ x: -0.4, z: 0.75 });
  });

  it('l’îlot emmène ses tabourets, et ils ne le repoussent pas', () => {
    poser([meuble('t', 'ilot', 3, 3), meuble('a', 'tabouret', 2.7, 3.6), meuble('b', 'tabouret', 3.3, 3.6)]);
    const d = prendre('t');
    d.aller(0, -80);
    d.lever();
    expect(ou('t')).toMatchObject({ x: 3, z: 2.2 });
    expect(ecart('a')).toEqual({ x: -0.3, z: 0.6 });
  });

  it('un appui sans glisser ne bouge rien', () => {
    const avant = tous();
    prendre('t').lever();
    expect(tous()).toEqual(avant);
    expect(st().canUndo).toBe(false);
  });
});

describe('Une chaise glissée seule', () => {
  it('bouge seule, et ne suit plus la table si elle s’est vraiment éloignée', () => {
    let d = prendre('d');
    d.aller(100, 100);
    d.lever();
    expect(ou('d')).toMatchObject({ x: 4.4, z: 4.75 });
    expect(ou('t')).toMatchObject({ x: 3, z: 3 });
    act(() => arbre!.unmount());
    d = prendre('t');
    d.aller(-50, 0);
    d.lever();
    expect(ou('d')).toMatchObject({ x: 4.4, z: 4.75 });
    expect(ou('c')).toMatchObject({ x: 2.1, z: 3.75 });
  });

  it('juste un peu tirée, elle suit encore, avec son nouvel écart', () => {
    let d = prendre('d');
    d.aller(0, 15);
    d.lever();
    act(() => arbre!.unmount());
    d = prendre('t');
    d.aller(-50, 0);
    d.lever();
    expect(ou('d')).toMatchObject({ x: 2.9, z: 3.9 });
  });
});

describe('Sans le doigt', () => {
  it('« Tourner » : les chaises font le tour avec elle ; quatre fois, tout le monde revient', () => {
    const avant = tous();
    st().rotateObject('t', 1);
    expect(ou('t').cap).toBe(90);
    expect(ecart('c')).toEqual({ x: -0.75, z: -0.4 });
    expect(ou('c').cap).toBe(90);
    act(() => st().undo());
    expect(tous()).toEqual(avant);
    // Près d'un mur, où le premier quart fait rentrer des chaises.
    poser(REPAS().map((o) => ({ ...o, transform: o.transform.map((v, i) => (i === 12 ? v - 2.05 : v)) })));
    const pres = tous();
    for (let i = 0; i < 4; i++) st().rotateObject('t', 1);
    expect(tous()).toEqual(pres);
  });

  it('la rotation libre au doigt aussi, en un « Annuler »', () => {
    const avant = tous();
    const o = st().objects[0];
    const d = doigt(<RotateHandle objectId="t" center={{ x: 300, y: 300 }} at={{ x: 300, y: 200 }} raw={o} viewRot={0} frame={0} />);
    d.aller(60, 40);
    d.aller(100, 100);
    expect(enVol('c')).toBeDefined();
    d.lever();
    expect(ou('t').cap).toBe(90);
    expect(ecart('c')).toEqual({ x: -0.75, z: -0.4 });
    act(() => st().undo());
    expect(tous()).toEqual(avant);
  });

  it('les flèches et « Placer » emmènent les chaises de la même façon', () => {
    const ecarts = ['a', 'b', 'c', 'd'].map(ecart);
    st().setObjectCenter('t', 3.01, 3);
    st().setObjectCenter('t', 3.5, 3.2, true);
    expect(ou('t')).toMatchObject({ x: 3.5, z: 3.2 });
    expect(['a', 'b', 'c', 'd'].map(ecart)).toEqual(ecarts);
  });

  it('dupliquer ou retirer la table ne touche pas aux chaises', () => {
    const chaises = () => ['a', 'b', 'c', 'd'].map(ou);
    const avant = chaises();
    st().dupliquerMeuble('t');
    expect(chaises()).toEqual(avant);
    expect(st().objects).toHaveLength(6);
    st().removeObject('t');
    expect(chaises()).toEqual(avant);
  });
});
