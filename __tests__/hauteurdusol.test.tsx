/**
 * LE SOL N'EST PAS À ZÉRO — RoomPlan compte ses hauteurs depuis l'iPhone : sur
 * un vrai relevé, le sol tombe vers −1,40 m.
 *
 * Le même logement, relevé à trois hauteurs, doit donner la même maquette, la
 * même visite, les mêmes ombres et le même dossier. On ne compare pas une
 * hauteur choisie : on compare TOUT, au dixième de millimètre. Une hauteur
 * comptée depuis l'iPhone au lieu du sol se voit donc où qu'elle se cache.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
const mockLevees: number[][] = [];
jest.mock('react-native-room-scan', () => ({
  RoomScan: { isSupported: jest.fn(async () => false) },
  scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  laserEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  RoomScanVisite: 'RoomScanVisite',
  poserCameraDeVisite: () => true,
  poserLeveeDeMaquette: (_cle: string, k: number, solY: number) => {
    mockLevees.push([k, solY]);
    return true;
  },
}));

import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import type { ObjectData } from 'react-native-room-scan';
import { DEFAULT_VIEW3D, Iso3DView } from '../src/components/Iso3DView';
import { Exploration } from '../src/components/Exploration';
import { appartementExemple } from '../src/data/exemple';
import { buildObj } from '../src/export/model3d';
import { buildScanPdf } from '../src/export/pdf';
import { obstaclesDeLaVisite } from '../src/geometry/exploration';
import { baiesDuJour } from '../src/geometry/jourvisite';
import { foyersDeLaScene } from '../src/geometry/lumieres';
import type { TraceGaine } from '../src/geometry/routing';
import { buildScene } from '../src/geometry/scene3d';
import { CEILING_KINDS, type CeilingFixture } from '../src/geometry/ceiling';
import type { WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { MAQUETTE } from '../src/ui/maquette';

/** −1,40 m : un iPhone tenu à la main. +0,80 m : un scan commencé plus bas que la pièce. */
const SOLS = [-1.4, 0.8];

const plan = (sol: number) => {
  const e = appartementExemple();
  const monte = (w: WallSeg): WallSeg => ({ ...w, yCenter: w.yCenter + sol });
  const fenetres = e.openings.filter((o) => o.type === 'window');
  const chambre = e.rooms[0];
  const lampes: CeilingFixture[] = CEILING_KINDS.map((kind, i) => ({
    id: `l-${kind}`,
    kind,
    roomId: chambre.id,
    at: { x: 1 + (i % 4) * 0.6, z: 1 + Math.floor(i / 4) * 0.5 },
  }));
  return {
    ...e,
    walls: e.walls.map(monte),
    openings: [
      ...e.openings.map((o) => monte(o === fenetres[0] ? { ...o, volet: 'battant', coffre: 0.2 } as WallSeg : o)),
      // Une ouverture dont le mur a été supprimé : elle se pose sur sa propre emprise.
      monte({ id: 'orpheline', type: 'window', a: { x: 20, z: 20 }, b: { x: 21, z: 20 }, height: 1.1, yCenter: 1.5 }),
    ],
    objects: e.objects.map((o): ObjectData => {
      const transform = [...o.transform];
      transform[13] += sol;
      return { ...o, transform };
    }),
    ceiling: [...e.ceiling, ...lampes],
  };
};

const ROUTES: TraceGaine[] = [
  { id: 'sol', path: [{ x: 0.5, z: 0.5 }, { x: 3, z: 0.5 }] },
  { id: 'plafond', path: [{ x: 0.5, z: 1 }, { x: 3, z: 1 }], pose: { kind: 'plafond', niveau: 2.5, depuis: 1.2, jusqua: 0.25 } },
  { id: 'mur', path: [{ x: 0.5, z: 2 }, { x: 3, z: 2 }], pose: { kind: 'mur', niveau: 0.25 } },
];
const HAUTEURS = { sol: 1.1 };

/** Au dixième de millimètre ; les fonctions, la clé tirée au sort de chaque vue, l'heure et le rang d'un numéro neuf s'écartent. */
const net = (v: unknown): unknown => {
  if (typeof v === 'string') return v.replace(/-[0-9a-z]{8}-[0-9a-z]+(?=-[0-9a-z]{4}\b)/g, '');
  if (typeof v === 'number') return Math.round(v * 1e4) / 1e4 + 0;
  if (v instanceof Map) return [...v].map(net);
  if (ArrayBuffer.isView(v)) return Array.from(v as unknown as ArrayLike<number>, net);
  if (Array.isArray(v)) return v.map(net);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([k, x]) => typeof x !== 'function' && k !== 'cle').map(([k, x]) => [k, net(x)]));
  return v;
};
/** Où deux résultats divergent, les premiers chemins : un écart de mille faces ne se lit pas. */
function ecarts(a: unknown, b: unknown, ou = '', out: string[] = []): string[] {
  if (out.length >= 12 || Object.is(a, b)) return out;
  if (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= 2.1e-4) return out;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) ecarts((a as never)[k], (b as never)[k], `${ou}.${k}`, out);
    return out;
  }
  out.push(`${ou} : ${String(a).slice(0, 60)} → ${String(b).slice(0, 60)}`);
  return out;
}

const scene = (sol: number) => {
  const p = plan(sol);
  return buildScene(p.walls, p.openings, p.objects, {
    palette: MAQUETTE,
    showSurfaces: true,
    plafonds: true,
    rooms: p.rooms,
    fixtures: p.fixtures,
    ceiling: p.ceiling,
    routes: ROUTES,
    routeHeights: HAUTEURS,
  });
};

const rendre = (element: React.ReactElement) => {
  mockLevees.length = 0;
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(element);
  });
  act(() => {
    for (const n of t.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { width: 390, height: 520 } } });
  });
  act(() => jest.advanceTimersByTime(3000));
  // L'image venue : les commandes de la visite en font partie.
  act(() => t.root.findAll((n) => (n.type as unknown) === 'RoomScanVisite')[0]?.props.onPremiereImage?.());
  act(() => jest.advanceTimersByTime(1000));
  const natif = t.root.findAll((n) => (n.type as unknown) === 'RoomScanVisite')[0]?.props;
  const out = net({ arbre: t.toJSON(), natif, levees: [...mockLevees] });
  act(() => t.unmount());
  return out;
};

/** Les vues lisent le magasin : on y pose le logement, en mode Électricité, toutes les couches allumées. */
const poser = (sol: number) => {
  const p = plan(sol);
  useScanStore.getState().reset();
  useScanStore.setState({ ...p, rooms: p.rooms.map((r) => ({ floor: null, ...r })), photos: [], screen: 'result', showFixtures: true, show3DSurfaces: true, showFurniture: true } as never);
  return p;
};
const vue = (sol: number, plus: Partial<React.ComponentProps<typeof Iso3DView>>) => {
  poser(sol);
  return rendre(<Iso3DView showMeasures showCeiling showVolumes cableRoutes={ROUTES} routeHeights={HAUTEURS} {...plus} />);
};

/** Ce qu'on fait d'un plan, et qui pose ou déplace une hauteur. */
type Magasin = ReturnType<typeof useScanStore.getState>;
const GESTES: Record<string, (s: Magasin, mur: string, piece: string) => unknown> = {
  'la hauteur d’une pièce': (s, _, piece) => s.setRoomHeight(piece, 2.7),
  'la hauteur de tout le logement': (s) => s.setAllRoomHeights(2.4),
  'la hauteur d’un mur': (s, mur) => s.setWallHeight(mur, 2.1),
  'une pièce coupée': (s, _, piece) => s.couperPiece(piece, { sens: 'longueur', depuis: 1.5, epaisseur: 0.07 }),
  'une pièce scindée': (s, _, piece) => s.splitRoom(piece),
  'une cloison tirée': (s) => s.addWallBetween({ x: 20, z: 0 }, { x: 23, z: 0 }),
  'un mur retracé plus haut': (s, mur) => {
    s.setWallHeight(mur, 1.1);
    const w = useScanStore.getState().walls.find((x) => x.id === mur)!;
    s.addWallBetween(w.a, w.b);
    s.addWallBetween({ x: 20, z: 0 }, { x: 23, z: 0 });
  },
  'un trou comblé': (s, mur) => s.comblerTrou({ a: { x: 20, z: 0 }, b: { x: 21, z: 0 }, wallA: mur, wallB: mur } as never),
  'une pièce tracée au doigt': (s) => s.addRoomRect({ x: 20, z: 0 }, { x: 24, z: 3 }),
  'une pièce au contour libre': (s) => s.addRoomPolygone([{ x: 20, z: 0 }, { x: 24, z: 0 }, { x: 24, z: 3 }, { x: 20, z: 3 }]),
  'une pièce tapée': (s) => s.addRoomBox(3, 3, 'Atelier', null, { auNu: true }),
  'une pièce accolée': (s, mur) => s.addRoomBox(2, 2, 'Atelier', mur, { auNu: true }),
  'une pièce à l’étage': (s) => {
    useScanStore.setState({ niveauCourant: 1 });
    s.addRoomBox(3, 3, 'Atelier', null, { auNu: true });
  },
};

beforeAll(() => {
  jest.useFakeTimers({ now: new Date('2027-01-01T12:00:00Z') });
  useUsage.setState({ modeElec: true });
});
afterAll(() => jest.useRealTimers());

describe.each(SOLS)('un sol relevé à %s m', (sol) => {
  it('la scène entière est la même', () => {
    expect(ecarts(net(scene(0)), net(scene(sol)))).toEqual([]);
  });

  it('le jour, les lampes et les obstacles de la visite aussi', () => {
    const tout = (s: number) => {
      const p = plan(s);
      return net([baiesDuJour(p.walls, p.openings, p.rooms), foyersDeLaScene(scene(s).appareils ?? []), obstaclesDeLaVisite(p.walls, p.openings, p.objects)]);
    };
    expect(ecarts(tout(0), tout(sol))).toEqual([]);
  });

  const mur = appartementExemple().walls[0].id;
  const piece = appartementExemple().rooms[0].id;
  it.each<[string, Partial<React.ComponentProps<typeof Iso3DView>>]>([
    ['dessinée en JavaScript', { gpu: false }],
    ['sur la carte graphique', {}],
    ['vue de dessus', { value: { ...DEFAULT_VIEW3D, tilt: 0 } }],
    ['qui se lève au retour du scan', { leveeAuMontage: true }],
    ['à plat, avant le passage du plan à la maquette', { passage: 'attente' }],
    ['à plat, en JavaScript', { passage: 'attente', gpu: false }],
    ['une pièce seule', { focusRoomId: piece }],
    ['un mur de face', { focusWallId: mur }],
    ['à hauteur d’œil', { pov: { at: { x: 2, y: 1.6, z: 2 }, yaw: 0.4, pitch: 0, fov: 1.1 } }],
    ['la nuit', { nuit: true, gpu: false }],
  ])('la vue 3D %s', (_, plus) => {
    expect(ecarts(vue(0, plus), vue(sol, plus))).toEqual([]);
  });

  it('la visite : maillage, caméra, lampes', () => {
    const visite = (s: number) => {
      poser(s);
      return rendre(<Exploration visible onClose={() => undefined} />);
    };
    expect(ecarts(visite(0), visite(sol))).toEqual([]);
  });

  /* Le plan qu'on retouche : ses murs, ses baies et ses meubles restent au même sol, et le mur neuf prend sa porte au pied. */
  it.each(Object.keys(GESTES))('%s', (nom) => {
    const jouer = (s: number) => {
      const hasard = jest.spyOn(Math, 'random');
      let n = 0;
      hasard.mockImplementation(() => (n = (n * 69069 + 1) % 4294967296) / 4294967296);
      const avant = poser(s);
      GESTES[nom](useScanStore.getState(), avant.walls[0].id, avant.rooms[0].id);
      const siens = new Set(avant.walls.map((w) => w.id));
      for (const w of useScanStore.getState().walls.filter((x) => !siens.has(x.id))) useScanStore.getState().addOpening(w.id, 'door');
      hasard.mockRestore();
      const { walls, openings, objects, rooms, fixtures, ceiling } = useScanStore.getState();
      const aZero = (w: WallSeg) => ({ ...w, yCenter: w.yCenter - s });
      return net({ walls: walls.map(aZero), openings: openings.map(aZero), objects: objects.map((o) => ({ ...o, transform: o.transform.map((x, i) => (i === 13 ? x - s : x)) })), rooms, fixtures, ceiling });
    };
    const temoin = jouer(0) as { walls: { yCenter: number; height: number }[] };
    expect(ecarts(temoin, jouer(sol))).toEqual([]);
    // Et le geste a bien eu lieu.
    expect(ecarts(temoin.walls, net(plan(0).walls))).not.toEqual([]);
  });

  it('le fichier 3D et le dossier', () => {
    const p = [0, sol].map(plan);
    const [o0, o1] = p.map((x) => buildObj(x as never, 'x').split('\n'));
    expect(ecarts(net(o0), net(o1))).toEqual([]);
    const [d0, d1] = p.map((x) => Buffer.from(buildScanPdf({ ...x, name: 'x', roomNames: Object.fromEntries(x.rooms.map((r) => [r.id, r.name])), routes: ROUTES }, true)).toString('latin1').split('\n'));
    expect(ecarts(d0, d1)).toEqual([]);
  });
});
