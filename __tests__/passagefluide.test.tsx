/**
 * LE PASSAGE NE SE VOIT PAS FINIR — relevé du patron (31/12/2026) : « à la fin
 * d'une transition 2D vers 3D, on voit une coupure rapide (disparition puis
 * réapparition du plan) […] l'utilisateur doit voir tout de manière fluide ».
 *
 * On rejoue l'ordre des rendus, avec une carte graphique simulée dont l'épreuve
 * décide la fin. Au dernier pas : rien ne se monte, ne se démonte ni ne change de
 * conteneur, rien ne se repose ailleurs que là où c'est déjà, et aucune horloge
 * ne dit la fin à la place du natif.
 */
type Appel = { quoi: string; args: unknown[] };
const mockJournal: Appel[] = [];
const mockFins: ((arrivee: boolean) => void)[] = [];
jest.mock('react-native-room-scan', () => {
  const noter = (quoi: string) => (...args: unknown[]) => { mockJournal.push({ quoi, args }); return true; };
  return {
    laCarteSeDit: () => true,
    RoomScan: { isSupported: jest.fn(async () => true), viewModel: jest.fn(async () => false) },
    scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
    laserEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
    RoomScanView: 'RoomScanView',
    RoomScanCanvas: 'RoomScanCanvas',
    RoomScanVisite: 'RoomScanVisite',
    poserCameraDeVisite: noter('camera'),
    poserOrbiteDeMaquette: noter('orbite'),
    poserLeveeDeMaquette: noter('levee'),
    construireLaMaquette: noter('construire'),
    passerLaMaquette: (...args: unknown[]) => {
      mockJournal.push({ quoi: 'passer', args });
      mockFins.push(args[6] as never);
      return true;
    },
  };
});
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { Iso3DView } from '../src/components/Iso3DView';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { DELAI_AVANT_DE_LE_DIRE, SECOURS_PREMIERE_IMAGE, TENUE_MINIMALE } from '../src/ui/premiereImage';
import { LA_3D_TARDE, PREPARATION_DE_LA_3D, TEINTE_DE_L_ATTENTE } from '../src/components/AttenteDeLa3D';
import { dark, light } from '../src/theme';
import type { WallSeg } from '../src/geometry/floorplan';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
const MURS = [mur('n', 0, 0, 6, 0), mur('e', 6, 0, 6, 4), mur('s', 6, 4, 0, 4), mur('o', 0, 4, 0, 0)];

type T = TestRenderer.ReactTestRenderer;
const passer = (ms: number) => { for (let i = 0; i < ms; i += 20) act(() => { jest.advanceTimersByTime(20); }); };
const mettreEnPage = (t: T) => act(() => {
  for (const n of t.root.findAll((x) => typeof x.type === 'string' && typeof x.props.onLayout === 'function'))
    n.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 600 } } });
});
const natif = (t: T) => t.root.findAll((n) => (n.type as unknown) === 'RoomScanVisite')[0];
const maquette = (t: T) => t.root.findAllByType(Iso3DView as never)[0];
const plans = (t: T) => t.root.findAllByType(FloorplanEditor as never);
const touche = (t: T, quoi: '2D' | '3D') =>
  act(() => t.root.findAll((n) => n.props.accessibilityLabel === quoi && !!n.props.onPress)[0].props.onPress());
const appels = (quoi: string) => mockJournal.filter((a) => a.quoi === quoi);

/** Le plan ouvert, la maquette prête dessous, sa première image annoncée. */
const ouvrir = () => {
  mockJournal.length = 0;
  mockFins.length = 0;
  let t!: T;
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T2', walls: MURS, openings: [], objects: [], rooms: [] });
  });
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  mettreEnPage(t);
  passer(1500);
  mettreEnPage(t);
  passer(100);
  act(() => natif(t).props.onPremiereImage());
  passer(100);
  mockJournal.length = 0;
  return t;
};
/** Ce qui entoure une vue, de proche en proche : un conteneur qui change la sort de l'écran. */
const alentours = (n: ReactTestInstance) => {
  const out: string[] = [];
  for (let p = n.parent; p; p = p.parent) {
    if (typeof p.type !== 'string') continue;
    const style = { ...((StyleSheet.flatten(p.props.style) ?? {}) as Record<string, unknown>) };
    delete style.opacity;
    out.push(`${p.type} ${JSON.stringify(style)}`);
  }
  return out;
};
const finir = () => act(() => { mockFins[mockFins.length - 1]?.(true); });

it('la maquette part à l’appui, sans attendre un rendu ni une horloge', () => {
  const t = ouvrir();
  touche(t, '3D');
  expect(appels('passer')).toHaveLength(1);
  act(() => t.unmount());
});

describe('la 3D s’ouvre un peu inclinée (vote 96), et la carte graphique y mène seule', () => {
  const vue = (t: T) => maquette(t).props.value as { tilt: number; theta: number; zoom: number; ox: number; oy: number };
  const doigt = (x: number, y: number, suite = 0) => ({
    nativeEvent: { pageX: x, pageY: y, locationX: x, locationY: y, timestamp: 1000 + suite, touches: [{ pageX: x, pageY: y }], changedTouches: [] },
    touchHistory: { touchBank: [{ touchActive: true, startPageX: 200, startPageY: 300, startTimeStamp: 1, currentPageX: x, currentPageY: y, currentTimeStamp: 1000 + suite, previousPageX: 200, previousPageY: 300, previousTimeStamp: 1 }], indexOfSingleActiveTouch: 0, mostRecentTimeStamp: 1000 + suite, numberActiveTouches: 1 },
    persist() {},
  });
  const prise = (t: T) => maquette(t).findAll((n) => typeof n.type === 'string' && typeof n.props.onResponderGrant === 'function')[0];

  it('elle part à plomb du plan, arrive penchée, et rien n’est posé entre : l’œil ne saute pas', () => {
    const t = ouvrir();
    touche(t, '3D');
    const poses = appels('passer')[0].args[1] as number[];
    const [de, vers] = [poses.slice(1, 12), poses.slice(-11)];
    // « vers l'œil », en hauteur : 1 à plomb.
    expect(de[4]).toBeCloseTo(1, 6);
    expect(vers[4]).toBeGreaterThan(Math.cos((45 * Math.PI) / 180));
    expect(vers[4]).toBeLessThan(Math.cos((15 * Math.PI) / 180));
    // Sous le plan qui s'efface, elle est déjà à sa place : la course peut tarder d'une image.
    const avant = appels('orbite').length;
    passer(400);
    expect(avant).toBe(1);
    (appels('orbite')[0].args[1] as number[]).forEach((x, i) => expect(x).toBeCloseTo(de[i], 6));
    expect(appels('orbite')).toHaveLength(avant);
    finir();
    passer(600);
    // Ce qu'on repose à l'arrivée est exactement où l'on est arrivé.
    for (const o of appels('orbite').slice(avant)) (o.args[1] as number[]).forEach((x, i) => expect(x).toBeCloseTo(vers[i], 6));
    expect(vue(t).tilt).toBeGreaterThan(15);
    expect(t.root.findAll((n) => n.props.testID === 'pastille-vue-maquette')).toHaveLength(0);
    act(() => t.unmount());
  });

  it('un doigt pendant la levée part de ce qui est à l’écran, et l’arrivée ne le reprend pas', () => {
    const t = ouvrir();
    touche(t, '3D');
    passer(100);
    act(() => prise(t).props.onResponderGrant(doigt(200, 300)));
    for (let i = 1; i <= 5; i++) { act(() => prise(t).props.onResponderMove(doigt(200 + i * 4, 300, i * 16))); passer(20); }
    const posees = appels('orbite').slice(1);
    expect(posees.length).toBeGreaterThan(0);
    // À cent millisecondes, elle n'a presque pas penché : le doigt ne la trouve pas déjà arrivée.
    expect((posees[0].args[1] as number[])[4]).toBeGreaterThan(Math.cos((15 * Math.PI) / 180));
    act(() => prise(t).props.onResponderRelease(doigt(220, 300, 100)));
    const laissee = vue(t);
    finir();
    passer(600);
    expect(vue(t)).toEqual(laissee);
    act(() => t.unmount());
  });

  it('un simple appui pendant la levée ne change rien à l’arrivée', () => {
    const t = ouvrir();
    touche(t, '3D');
    const arrivee = vue(t);
    passer(100);
    act(() => prise(t).props.onResponderGrant(doigt(200, 300)));
    act(() => prise(t).props.onResponderRelease(doigt(200, 300, 40)));
    finir();
    passer(600);
    expect(vue(t)).toEqual(arrivee);
    act(() => t.unmount());
  });

  it('course interrompue : l’œil est mené jusqu’à l’arrivée, pas laissé en chemin', () => {
    const t = ouvrir();
    touche(t, '3D');
    const vers = (appels('passer')[0].args[1] as number[]).slice(-11);
    passer(120);
    act(() => { mockFins[mockFins.length - 1](false); });
    passer(600);
    const o = appels('orbite').at(-1)!.args[1] as number[];
    o.forEach((x, i) => expect(x).toBeCloseTo(vers[i], 6));
    act(() => t.unmount());
  });

  it('au retour, elle finit à plomb, au pixel d’où elle était partie', () => {
    const t = ouvrir();
    touche(t, '3D');
    const de = (appels('passer')[0].args[1] as number[]).slice(1, 12);
    passer(400);
    finir();
    passer(600);
    touche(t, '2D');
    (appels('passer')[1].args[1] as number[]).slice(-11).forEach((x, i) => expect(x).toBeCloseTo(de[i], 6));
    expect(appels('passer')[1].args[4]).toBeLessThanOrEqual(280);
    act(() => t.unmount());
  });
});

it.each(['3D', '2D'] as const)('vers %s, de l’appui à l’arrivée, rien ne se monte, ne se démonte ni ne change de conteneur', (sens) => {
  const t = ouvrir();
  if (sens === '2D') {
    touche(t, '3D');
    passer(1500);
    finir();
    passer(1500);
  }
  touche(t, sens);
  // Une photo de l'écran toutes les 20 ms ; le natif finit à 400 ms.
  const photo = () => {
    const props = { ...natif(t).props };
    delete props.onPremiereImage;
    return { plans: plans(t).map(alentours), maquette: alentours(natif(t)), props };
  };
  const depart = photo();
  expect(depart.plans).toHaveLength(1);
  mockJournal.length = 0;
  for (let ms = 0; ms < 2000; ms += 20) {
    if (ms === 400) finir();
    passer(20);
    expect({ ms, ...photo() }).toEqual({ ms, ...depart });
  }
  // Et si la hauteur se repose à la fin, c'est là où l'on est arrivé.
  for (const l of appels('levee')) expect(l.args[1]).toBe(sens === '3D' ? 1 : 0);
  act(() => t.unmount());
});

it.each(['3D', '2D'] as const)('vers %s, c’est la carte graphique qui dit la fin', (sens) => {
  const t = ouvrir();
  if (sens === '2D') {
    touche(t, '3D');
    passer(1500);
    finir();
    passer(500);
  }
  touche(t, sens);
  // Un téléphone lent : la dernière image n'est toujours pas dessinée.
  passer(1500);
  expect((maquette(t).props as { passage: unknown }).passage).toBe(sens === '3D' ? 'monte' : 'descend');
  finir();
  passer(100);
  expect((maquette(t).props as { passage: unknown }).passage).toBe(sens === '3D' ? null : 'attente');
  act(() => t.unmount());
});

it('un appui pendant le passage repart dans l’autre sens, de là où l’on est', () => {
  const t = ouvrir();
  touche(t, '3D');
  passer(120);
  touche(t, '2D');
  touche(t, '3D');
  passer(60);
  touche(t, '2D');
  const courses = appels('passer');
  expect(courses.map((c) => c.args[2])).toEqual([1, 0, 1, 0]);
  // La première se met en place sous le plan ; les suivantes partent de l'écran.
  expect(courses.map((c) => c.args[5])).toEqual([false, true, true, true]);
  // La fin d'un passage repris ne compte pas.
  act(() => mockFins[0](false));
  act(() => mockFins[1](true));
  passer(1000);
  expect((maquette(t).props as { passage: unknown }).passage).toBe('descend');
  finir();
  passer(100);
  expect((maquette(t).props as { passage: unknown }).passage).toBe('attente');
  act(() => t.unmount());
});

it('pas encore prête : le plan reste entier jusqu’au départ', () => {
  mockJournal.length = 0;
  let t!: T;
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T2', walls: MURS, openings: [], objects: [], rooms: [] });
  });
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  mettreEnPage(t);
  touche(t, '3D');
  mettreEnPage(t);
  passer(1500);
  expect(appels('passer')).toHaveLength(0);
  expect(plans(t)).toHaveLength(1);
  const voile = (n: ReactTestInstance) => {
    let o = 1;
    for (let p = n.parent; p; p = p.parent) {
      const v = (StyleSheet.flatten(p.props.style) as { opacity?: { __getValue?: () => number } } | undefined)?.opacity;
      if (typeof p.type !== 'string' && v?.__getValue) o *= v.__getValue();
    }
    return o;
  };
  expect(voile(plans(t)[0])).toBe(1);
  act(() => natif(t).props.onPremiereImage());
  expect(appels('passer')).toHaveLength(1);
  act(() => t.unmount());
});

it('aucune vue au-dessus du plan ne l’agrandit en profondeur : ses mots resteraient flous', () => {
  const t = ouvrir();
  touche(t, '3D');
  const autour = alentours(plans(t)[0]).join('\n');
  expect(autour).toContain('"scaleX"');
  expect(autour).not.toContain('"scale"');
  act(() => t.unmount());
});

it.each(['avant', 'après'] as const)('la carte graphique n’a rien dessiné, appui %s le secours : le plan ne s’efface pas sur du vide', (quand) => {
  mockJournal.length = 0;
  let t!: T;
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T2', walls: MURS, openings: [], objects: [], rooms: [] });
  });
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  mettreEnPage(t);
  passer(1500);
  mettreEnPage(t);
  if (quand === 'après') passer(9000);
  touche(t, '3D');
  if (quand === 'avant') passer(9000);
  passer(500);
  expect(appels('passer')).toHaveLength(0);
  expect(plans(t)).toHaveLength(1);
  act(() => natif(t).props.onPremiereImage());
  expect(appels('passer')).toHaveLength(1);
  act(() => t.unmount());
});

it('la hauteur et son pivot se posent ensemble : le logement ne retombe pas à plat entre les deux', () => {
  const { readFileSync } = require('fs');
  const { join } = require('path');
  const swift: string = readFileSync(join(__dirname, '../modules/react-native-room-scan/ios/RoomScanVisite.swift'), 'utf8');
  const debut = swift.indexOf('func poserLevee(_ k: NSNumber, solY y: NSNumber) {');
  const corps = swift.slice(debut, swift.indexOf('\n  }\n', debut));
  expect(corps).toContain('noterLaLevee(k, y)');
  expect(corps).not.toMatch(/^\s*(solY|levee) = /m);
});

it('« prête » attend deux images commencées après l’accrochage, jamais celle qui était en route', () => {
  const { readFileSync } = require('fs');
  const { join } = require('path');
  const swift: string = readFileSync(join(__dirname, '../modules/react-native-room-scan/ios/RoomScanVisite.swift'), 'utf8');
  const corps = (nom: string) => {
    const a = swift.indexOf(nom);
    expect(a).toBeGreaterThan(0);
    return swift.slice(a, swift.indexOf('\n  }\n', a));
  };
  expect(corps('private func accrocherIci(')).toMatch(/imagesAGuetter = 2[\s\S]*imageCommencee = false/);
  expect(corps('updateAtTime time')).toContain('imageCommencee = true');
  expect(corps('didRenderScene scene')).toMatch(/imageCommencee && imagesAGuetter > 0[\s\S]*guard reste == 0/);
});

it('au retour, une maquette déjà à plomb se replie sans attendre ; penchée, elle se redresse d’abord', () => {
  const { avanceDesMurs } = require('../src/ui/passageMaquette');
  expect(avanceDesMurs(0.1, 'descend', 0)).toBeGreaterThan(0.02);
  expect(avanceDesMurs(0.15, 'descend', 60)).toBe(0);
  for (const penche of [0, 10, 60]) {
    let k = 0;
    for (let t = 0; t <= 1.001; t += 0.05) {
      expect(avanceDesMurs(t, 'descend', penche)).toBeGreaterThanOrEqual(k);
      k = avanceDesMurs(t, 'descend', penche);
    }
    expect(k).toBe(1);
  }
});

describe('on touche « 3D », et la maquette n’est pas prête', () => {
  const dit: string[] = [];
  beforeEach(() => {
    dit.length = 0;
    jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation((m) => { dit.push(m); });
  });
  afterEach(() => jest.restoreAllMocks());

  const parId = (t: T, id: string) => t.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id)[0];
  const bouton = (t: T, mot: string) => t.root.findAll((n) => n.props.accessibilityLabel === mot && !!n.props.onPress)[0];
  const mots = (t: T) => JSON.stringify(parId(t, 'attente-de-la-3d')?.findAll((n) => typeof n.props.children === 'string').map((n) => n.props.children) ?? []);
  const sortie = (t: T) => t.root.findAll((n) => n.props.accessibilityHint === 'Quitte la visite' && !!n.props.onPress)[0];
  const passage = (t: T) => (maquette(t)?.props as { passage?: unknown } | undefined)?.passage;
  const choisi = (t: T, mot: '2D' | '3D') => !!bouton(t, mot).props.accessibilityState?.selected;
  /** L'image de la maquette : la première vue native, celle qui se préparait sous le plan. */
  const imageVenue = (t: T) => act(() => natif(t).props.onPremiereImage());
  const tropTot = () => {
    mockJournal.length = 0;
    mockFins.length = 0;
    let t!: T;
    act(() => {
      useScanStore.getState().reset();
      useScanStore.setState({
        screen: 'result', scanName: 'T2', walls: MURS, openings: [], objects: [],
        rooms: [{ id: 'sejour', name: 'Séjour', wallIds: MURS.map((m) => m.id) }] as never,
      });
    });
    act(() => { t = TestRenderer.create(<ResultScreen />); });
    mettreEnPage(t);
    passer(1500);
    mettreEnPage(t);
    passer(100);
    touche(t, '3D');
    expect(passage(t)).toBe('attente');
    return t;
  };

  it('brève, elle ne se dit pas ; au-delà, teinte et mot paraissent ensemble et restent', () => {
    const t = tropTot();
    passer(DELAI_AVANT_DE_LE_DIRE - 60);
    expect([parId(t, 'pieces-qui-respirent'), parId(t, 'attente-de-la-3d')]).toEqual([undefined, undefined]);
    passer(100);
    expect(parId(t, 'pieces-qui-respirent')).toBeTruthy();
    expect(mots(t)).toContain(PREPARATION_DE_LA_3D);
    act(() => { jest.advanceTimersByTime(SECOURS_PREMIERE_IMAGE); });
    expect(mots(t)).toContain(LA_3D_TARDE);
    // Cinq secondes de plus : le mot d'avant s'en allait, et le plan ne disait plus rien.
    passer(8000);
    expect(mots(t)).toContain(LA_3D_TARDE);
    expect(plans(t)).toHaveLength(1);
    act(() => t.unmount());
  });

  it('venue juste après s’être dite, elle ne clignote pas', () => {
    const t = tropTot();
    passer(DELAI_AVANT_DE_LE_DIRE + 20);
    imageVenue(t);
    passer(TENUE_MINIMALE - 120);
    expect(mots(t)).toContain(PREPARATION_DE_LA_3D);
    passer(200);
    expect(parId(t, 'attente-de-la-3d')).toBeUndefined();
    finir();
    passer(1500);
    expect(parId(t, 'pieces-qui-respirent')).toBeUndefined();
    act(() => t.unmount());
  });

  it.each(['Rester en 2D', '2D'])('« %s » renonce pour de bon : la 3D qui vient ensuite n’emporte personne', (mot) => {
    const t = tropTot();
    act(() => { jest.advanceTimersByTime(SECOURS_PREMIERE_IMAGE + 100); });
    act(() => bouton(t, mot).props.onPress());
    expect([parId(t, 'pieces-qui-respirent'), parId(t, 'attente-de-la-3d')]).toEqual([undefined, undefined]);
    passer(300);
    imageVenue(t);
    passer(3000);
    expect(appels('passer')).toHaveLength(0);
    expect(choisi(t, '2D')).toBe(true);
    expect(plans(t)).toHaveLength(1);
    act(() => t.unmount());
  });

  it('VoiceOver dit la préparation une fois, puis l’arrivée', () => {
    const t = tropTot();
    passer(6000);
    imageVenue(t);
    passer(100);
    finir();
    passer(1500);
    expect(dit.filter((m) => /3D/.test(m))).toEqual([PREPARATION_DE_LA_3D, 'La 3D est là.']);
    act(() => t.unmount());
  });

  it('au plus fort de la teinte, les noms, les gris et le rouge se lisent encore', () => {
    const rvb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const lum = (c: number[]) => {
      const [r, v, b] = c.map((x) => x / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * v + 0.0722 * b;
    };
    for (const [c, t] of [[light, TEINTE_DE_L_ATTENTE.clair], [dark, TEINTE_DE_L_ATTENTE.sombre]] as const) {
      const sous = (h: string) => lum(rvb(h).map((x, i) => x * (1 - t.voile) + rvb(t.couleur)[i] * t.voile));
      const ecart = (a: string, b: string) => {
        const [x, y] = [sous(a), sous(b)].sort((p, q) => q - p);
        return (x + 0.05) / (y + 0.05);
      };
      expect(ecart(c.ink, c.surface)).toBeGreaterThan(7);
      expect(ecart(c.inkSoft, c.surface)).toBeGreaterThan(4);
      expect(ecart(c.danger, c.surface)).toBeGreaterThan(2.5);
    }
  });

  describe('et l’on touche « Visiter » sans l’attendre', () => {
    const visiter = (t: T) => { act(() => bouton(t, 'Visiter').props.onPress()); passer(200); };

    it('elle ne vient pas : la sortie dit « Retour au plan », et y ramène', () => {
      const t = tropTot();
      passer(1000);
      visiter(t);
      passer(1000);
      expect(sortie(t).props.accessibilityLabel).toBe('Retour au plan');
      act(() => sortie(t).props.onPress());
      passer(1000);
      expect(choisi(t, '2D')).toBe(true);
      expect(plans(t)).toHaveLength(1);
      expect(appels('passer')).toHaveLength(0);
      act(() => t.unmount());
    });

    it('elle vient pendant la visite : la sortie dit « Retour », et rend la 3D', () => {
      const t = tropTot();
      passer(1000);
      visiter(t);
      imageVenue(t);
      passer(100);
      finir();
      passer(1500);
      expect(passage(t)).toBe(null);
      expect(sortie(t).props.accessibilityLabel).toBe('Retour');
      act(() => sortie(t).props.onPress());
      passer(1000);
      expect(choisi(t, '3D')).toBe(true);
      // La visite, par-dessus, parle pour elle-même.
      expect(dit).not.toContain('La 3D est là.');
      act(() => t.unmount());
    });
  });
});
