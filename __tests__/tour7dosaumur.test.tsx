/**
 * DOS AU MUR, DÈS LA POSE ET SOUS LE DOIGT — tour 7, essai au doigt.
 *
 * Un meuble bas choisi au catalogue arrivait au milieu du séjour, contre la
 * table ; glissé contre un mur, il lui présentait son flanc ou sa façade. Ce
 * qui s'adosse dans la vraie vie se pose dos au mur, à une place LIBRE ; dans
 * une cuisine, au flanc du dernier élément. Glissé, il se tourne une fois, au
 * contact — jamais s'il a été tourné à la main.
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
import { ObjectDragHandle } from '../src/components/FloorplanEditor';
import { pointInPolygon } from '../src/geometry/appearance';
import { catalogItem, CATALOG_ITEMS } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { sAdosse, seGenent } from '../src/geometry/niche';
import { battantsDesPortes, meublesQuiBloquent } from '../src/geometry/passage';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useEnVol } from '../src/store/geste';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
type Seg = [number, number, number, number];
const mur = (id: string, [ax, az, bx, bz]: Seg): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25,
});
const baie = (id: string, type: 'door' | 'window' | 'opening', [ax, az, bx, bz]: Seg, bas = 0, h = 2.05): WallSeg => ({
  id, type, a: { x: ax, z: az }, b: { x: bx, z: bz }, height: h, yCenter: bas + h / 2,
});
/** Une pièce de L × P, ses murs n (z = 0), e, s, o. */
function piece(L: number, P: number, baies: WallSeg[] = [], nom = 'Séjour') {
  const walls = [mur('n', [0, 0, L, 0]), mur('e', [L, 0, L, P]), mur('s', [L, P, 0, P]), mur('o', [0, P, 0, 0])];
  st().reset();
  useScanStore.setState({
    screen: 'result', scanName: 'Essai', walls, openings: baies,
    rooms: [{ id: 'r1', name: nom, wallIds: ['n', 'e', 's', 'o'], floor: null }] as never,
    objects: [], fixtures: [], ceiling: [], niveauCourant: 0,
  } as never);
}
const objet = (id: string) => st().objects.find((o) => o.id === id)!;
/** Choisi d'un appui : l'écran vise le milieu de la pièce. */
const appui = (cle: string, L = 5, P = 4) => objet(st().addObject(catalogItem(cle)!, L / 2, P / 2, true));
/** Le mur que touche son dos, dans une pièce L × P ; null s'il est au large. */
function adosseA(o: ObjectData, L: number, P: number): string | null {
  const [dx, dz] = [o.transform[8], o.transform[10]];
  const dos = { x: o.transform[12] + (dx * o.depth) / 2, z: o.transform[14] + (dz * o.depth) / 2 };
  const pres = (d: number) => Math.abs(d) < 0.12;
  if (dz < -0.99 && pres(dos.z)) return 'n';
  if (dz > 0.99 && pres(P - dos.z)) return 's';
  if (dx < -0.99 && pres(dos.x)) return 'o';
  if (dx > 0.99 && pres(L - dos.x)) return 'e';
  return null;
}
const bloquees = () => meublesQuiBloquent(battantsDesPortes(st().openings, st().walls, st().rooms), st().objects).size;

describe('choisi d’un appui, ce qui s’adosse va dos au mur', () => {
  it.each([
    'meubleBas', 'evier', 'plaque', 'fourBas', 'll', 'wc', 'meubleVasque', 'armoire', 'commode', 'biblio', 'meubleTv',
    'lit140', 'canape3', 'canapeAngle', 'meubleAngle',
  ])('%s', (cle) => {
    piece(5, 4);
    expect(adosseA(appui(cle), 5, 4)).not.toBeNull();
  });

  it.each(['tableRepas', 'tapis', 'tableBasse', 'chaise', 'ilot'])('%s reste au milieu', (cle) => {
    piece(5, 4);
    const o = appui(cle);
    expect([o.transform[12], o.transform[14]]).toEqual([2.5, 2]);
    expect(o.capAuto).toBeUndefined();
  });

  it('ni devant une porte ni dans son battant, ni haut devant une fenêtre', () => {
    // Le mur le plus proche du milieu (n) : une porte et une fenêtre s'y partagent la place.
    const baies = [baie('porte', 'door', [0.6, 0, 1.5, 0]), baie('fen', 'window', [1.9, 0, 4.7, 0], 0.95, 1.2)];
    for (const cle of ['meubleBas', 'armoire', 'lit140', 'll', 'canape2']) {
      piece(5, 4, baies);
      const o = appui(cle);
      expect([cle, adosseA(o, 5, 4)]).not.toEqual([cle, null]);
      expect([cle, bloquees()]).toEqual([cle, 0]);
      if (cle === 'armoire' || cle === 'lit140') expect(adosseA(o, 5, 4)).not.toBe('n');
    }
    // Un meuble bas, lui, va très bien sous la fenêtre.
    piece(5, 4, baies);
    expect(adosseA(appui('meubleBas'), 5, 4)).toBe('n');
  });

  it('devant un passage sans porte non plus', () => {
    piece(2, 2, [baie('p', 'opening', [0.4, 0, 1.6, 0]), baie('q', 'opening', [0.4, 2, 1.6, 2])]);
    const o = appui('commode', 2, 2);
    expect(['e', 'o']).toContain(adosseA(o, 2, 2));
    expect(Math.abs(o.transform[14] - 1)).toBeLessThan(0.01);
  });

  it('jamais sur un autre meuble, et un seul « Annuler » le retire', () => {
    piece(5, 4);
    for (const cle of ['canape3', 'commode', 'biblio', 'armoire', 'meubleTv', 'lit140']) {
      const avant = st().objects;
      const o = appui(cle);
      expect([cle, avant.filter((v) => seGenent(o, v)).length]).toEqual([cle, 0]);
      expect(adosseA(o, 5, 4)).not.toBeNull();
    }
    st().undo();
    expect(st().objects).toHaveLength(5);
  });

  it('pas un mur libre : au milieu, comme avant', () => {
    piece(1.9, 1.9);
    const o = appui('armoire', 1.9, 1.9);
    const plein = [baie('a', 'opening', [0, 0, 1.9, 0]), baie('b', 'opening', [1.9, 0, 1.9, 1.9]), baie('c', 'opening', [1.9, 1.9, 0, 1.9]), baie('d', 'opening', [0, 1.9, 0, 0])];
    expect(adosseA(o, 1.9, 1.9)).not.toBeNull();
    piece(1.9, 1.9, plein);
    const m = appui('chevet', 1.9, 1.9);
    expect(Math.hypot(m.transform[12] - 0.95, m.transform[14] - 0.95)).toBeLessThan(0.3);
  });

  it('lâché au doigt au milieu, il y reste', () => {
    piece(5, 4);
    const o = objet(st().addObject(catalogItem('meubleBas')!, 2.5, 2));
    expect([o.transform[12], o.transform[14]]).toEqual([2.5, 2]);
  });
});

describe('dans une cuisine, un élément bas s’aligne sur les autres', () => {
  it('six éléments : une ligne sur le même mur, flanc contre flanc', () => {
    piece(5, 4, [], 'Cuisine');
    const ligne = ['meubleBas', 'evier', 'plaque', 'lv', 'meubleBas40', 'meubleBas80'].map((c) => appui(c));
    const murs = new Set(ligne.map((o) => adosseA(o, 5, 4)));
    expect(murs.size).toBe(1);
    // Mis bout à bout, ils occupent exactement la somme de leurs largeurs.
    const xs = ligne.flatMap((o) => [-1, 1].map((k) => o.transform[12] * Math.abs(o.transform[0]) + o.transform[14] * Math.abs(o.transform[2]) + (k * o.width) / 2));
    const somme = ligne.reduce((t, o) => t + o.width, 0);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(somme, 1);
  });

  it('à la suite du réfrigérateur relevé au scan, même si un autre mur est plus proche', () => {
    piece(5, 4, [], 'Cuisine');
    // Adossé au mur e, à un mètre du coin.
    const releve = { id: 'obj-1', category: 'refrigerator', width: 0.6, depth: 0.65, height: 1.8, roomId: 'r1',
      transform: [0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 5 - 0.65 / 2 - 0.05, 0.9, 1, 1] } as ObjectData;
    useScanStore.setState({ objects: [releve] });
    const o = appui('meubleBas');
    expect(adosseA(o, 5, 4)).toBe('e');
    expect(Math.abs(o.transform[14] - 1)).toBeCloseTo(0.6, 1);
  });

  it('la ligne pleine tourne ou change de mur, sans rien chevaucher', () => {
    piece(2.6, 2.6, [baie('porte', 'door', [0.2, 2.6, 1.1, 2.6])], 'Cuisine');
    for (let i = 0; i < 8; i++) {
      const avant = st().objects;
      const o = appui('meubleBas', 2.6, 2.6);
      if (adosseA(o, 2.6, 2.6) === null) break;
      expect(avant.filter((v) => seGenent(o, v))).toEqual([]);
      expect(bloquees()).toBe(0);
    }
    expect(st().objects.length).toBeGreaterThan(6);
  });
});

it('trente pièces, tout ce qui s’adosse : dedans, dos au mur, et jamais un battant', () => {
  const cles = CATALOG_ITEMS.filter((i) => sAdosse(i.key)).map((i) => i.key);
  let poses = 0;
  let adosses = 0;
  for (let k = 0; k < 30; k++) {
    const [L, P] = [2.2 + (k % 6) * 0.7, 2 + (k % 5) * 0.8];
    const baies = [
      baie('porte', 'door', k % 2 ? [0.3, 0, 1.13, 0] : [0, 0.4, 0, 1.23]),
      baie('fen', 'window', k % 3 ? [L, 0.4, L, P - 0.5] : [0.5, P, L - 0.5, P], k % 4 ? 0.95 : 0, k % 4 ? 1.2 : 2.15),
    ];
    // Un article sur trois par pièce, décalé : tous y passent, dans dix pièces chacun.
    for (const cle of cles.filter((_, i) => i % 3 === k % 3)) {
      const item = catalogItem(cle)!;
      if (Math.max(item.w, item.d) > Math.min(L, P) - 0.3) continue;
      piece(L, P, baies);
      const o = appui(cle, L, P);
      poses++;
      const contour = [{ x: 0, z: 0 }, { x: L, z: 0 }, { x: L, z: P }, { x: 0, z: P }];
      expect(pointInPolygon({ x: o.transform[12], z: o.transform[14] }, contour)).toBe(true);
      if (!adosseA(o, L, P)) continue;
      adosses++;
      expect([k, cle, bloquees()]).toEqual([k, cle, 0]);
    }
  }
  expect(poses).toBeGreaterThan(400);
  // Une pièce minuscule dont la porte et la fenêtre prennent tout peut refuser un grand meuble.
  expect(adosses / poses).toBeGreaterThan(0.9);
});

// ------------------------------------------------------------- sous le doigt

let arbre: TestRenderer.ReactTestRenderer | null = null;
beforeAll(() => jest.useFakeTimers());
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

/** Prend le meuble et le mène, point par point (mètres), sans le lâcher. */
function mener(id: string, points: [number, number][]) {
  act(() => {
    arbre = TestRenderer.create(<ResultScreen />);
  });
  const t = arbre!;
  act(() => {
    for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 620 } } });
  });
  act(() => t.root.findAll((n) => typeof n.props.onSelectObject === 'function')[0].props.onSelectObject(id));
  const poignee = t.root.findByType(ObjectDragHandle);
  const { center, mapping } = poignee.props;
  const h = poignee.findAllByType(View)[0].props;
  let horloge = 1000;
  let trace: Record<string, number | boolean> = {};
  const ev = (x: number, y: number, actif = true) => {
    horloge += 16;
    trace = {
      startPageX: center.x, startPageY: center.y, startTimeStamp: 1000,
      previousPageX: trace.currentPageX ?? x, previousPageY: trace.currentPageY ?? y, previousTimeStamp: horloge - 16,
      currentPageX: x, currentPageY: y, currentTimeStamp: horloge, touchActive: actif,
    };
    return {
      nativeEvent: { touches: actif ? [{ identifier: 0, pageX: x, pageY: y }] : [], locationX: x, locationY: y, pageX: x, pageY: y },
      touchHistory: { touchBank: [trace], numberActiveTouches: actif ? 1 : 0, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: horloge },
    };
  };
  const o0 = objet(id);
  const [x0, z0] = [o0.transform[12], o0.transform[14]];
  // L'inverse de `deltaToMeters`, lu sur deux déplacements unité.
  const [ux, uy] = [mapping.deltaToMeters(1, 0), mapping.deltaToMeters(0, 1)];
  const det = ux.x * uy.z - uy.x * ux.z;
  const versPx = (x: number, z: number) => {
    const [dx, dz] = [x - x0, z - z0];
    return [center.x + (dx * uy.z - dz * uy.x) / det, center.y + (dz * ux.x - dx * ux.z) / det] as const;
  };
  act(() => {
    h.onStartShouldSetResponder(ev(center.x, center.y));
    h.onResponderGrant(ev(center.x, center.y));
  });
  const caps: number[] = [];
  let ou = [x0, z0];
  for (const [x, z] of points) {
    for (let i = 1; i <= 25; i++) {
      const [px, py] = versPx(ou[0] + ((x - ou[0]) * i) / 25, ou[1] + ((z - ou[1]) * i) / 25);
      act(() => h.onResponderMove(ev(px, py)));
      const v = useEnVol.getState().objet;
      if (v) caps.push(Math.round((Math.atan2(v.transform[2], v.transform[0]) * 180) / Math.PI));
    }
    ou = [x, z];
  }
  return {
    vol: () => useEnVol.getState().objet!,
    /** Combien de fois le meuble a changé de cap sous le doigt. */
    tours: caps.filter((c, i) => i > 0 && c !== caps[i - 1]).length,
    lacher: () => {
      const [px, py] = versPx(ou[0], ou[1]);
      act(() => h.onResponderRelease(ev(px, py, false)));
      return objet(id);
    },
  };
}

describe('glissé contre un mur, il lui tourne le dos', () => {
  it('une seule fois, au contact ; le lâcher garde ce qu’on voyait, sous un seul « Annuler »', () => {
    piece(5, 4);
    const o = objet(st().addObject(catalogItem('meubleBas')!, 2.5, 2));
    const g = mener(o.id, [[4.75, 2], [4.75, 2.6]]);
    expect(g.vol().transform[8]).toBeCloseTo(1, 6);
    expect(g.tours).toBe(1);
    const vu = [...g.vol().transform];
    const pose = g.lacher();
    expect(adosseA(pose, 5, 4)).toBe('e');
    expect(pose.transform.slice(0, 12)).toEqual(vu.slice(0, 12));
    act(() => st().undo());
    expect(objet(o.id).transform).toEqual(o.transform);
  });

  it('au large, son cap ne bouge pas ; près du mur sans le toucher non plus', () => {
    piece(5, 4);
    const o = objet(st().addObject(catalogItem('meubleBas')!, 2.5, 2));
    const g = mener(o.id, [[4.3, 2]]);
    expect(g.tours).toBe(0);
    expect(g.lacher().transform.slice(0, 11)).toEqual(o.transform.slice(0, 11));
  });

  it('adossé et glissé jusqu’à l’angle, il garde son mur ; d’un mur à l’autre, il en change', () => {
    piece(5, 4);
    const o = appui('meubleBas');
    const m0 = adosseA(o, 5, 4)!;
    expect(m0).toMatch(/^[ns]$/);
    const z = o.transform[14];
    let g = mener(o.id, [[4.68, z]]);
    expect(g.tours).toBe(0);
    expect(adosseA(g.lacher(), 5, 4)).toBe(m0);
    act(() => arbre!.unmount());
    g = mener(o.id, [[4.2, 2], [4.75, 2]]);
    expect(adosseA(g.lacher(), 5, 4)).toBe('e');
  });

  it('dépassé dehors, il revient DOS à la façade, pas face à elle', () => {
    piece(5, 4);
    const o = objet(st().addObject(catalogItem('armoire2p')!, 2.5, 2));
    expect(adosseA(mener(o.id, [[5.4, 2]]).lacher(), 5, 4)).toBe('e');
  });

  it('tourné à la main, plus aucun mur ne le retourne — même après l’enregistrement', () => {
    piece(5, 4);
    const a = objet(st().addObject(catalogItem('meubleBas')!, 2.5, 2));
    st().rotateObject(a.id, 1);
    st().setObjectYaw(a.id, 0.3);
    useScanStore.setState({ objects: JSON.parse(JSON.stringify(st().objects)) });
    const g = mener(a.id, [[4.75, 2]]);
    expect(g.tours).toBe(0);
    const pose = g.lacher();
    expect(Math.atan2(pose.transform[2], pose.transform[0])).toBeCloseTo(0.3, 6);
  });

  it('un meuble relevé, un vieux dossier, une table : leur cap ne se touche pas', () => {
    piece(5, 4);
    const lit = { id: 'obj-0', category: 'bed', width: 1.4, depth: 1.9, height: 0.5, roomId: 'r1', transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2.5, 0.25, 2, 1] } as ObjectData;
    const vieux = { ...lit, id: 'mb-1', category: 'storage', modele: 'meubleBas', width: 0.6, depth: 0.6 } as ObjectData;
    for (const o of [lit, vieux]) {
      useScanStore.setState({ objects: [o] });
      expect(mener(o.id, [[4.75, 2]]).tours).toBe(0);
      act(() => arbre!.unmount());
    }
  });
});
