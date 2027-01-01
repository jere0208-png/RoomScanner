/**
 * UN APPAREIL SE POSE LÀ OÙ LE DOIGT A TOUCHÉ LE MUR — choix n° 15, tranché.
 *
 * Il arrivait à vingt centimètres du coin, ou au milieu du trumeau : le plan
 * connaissait le point touché et ne le disait pas. Hors d'une baie, d'un coin
 * ou d'un autre appareil, la place libre la plus proche. Sans point touché,
 * rien ne change.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
jest.mock('react-native-room-scan', () => ({
  RoomScan: { takePhoto: jest.fn(async () => null) },
  scanEvents: { addListener: jest.fn(), removeAllListeners: jest.fn() },
}));

import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { WallElevation } from '../src/components/WallElevation';
import { ENTRAXE, FIXTURES, faceX, facePoint, fromFaceX, overlaps, pieceDuCote, wallFace, type Fixture, type FixtureKind } from '../src/geometry/electrical';
import { wallQuads, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { ElecSheet } from '../src/screens/result/ElecSheet';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25,
});
const baie = (id: string, x0: number, x1: number): WallSeg => ({ ...mur(id, x0, 0, x1, 0), type: 'door', height: 2.04, yCenter: 1.02 });
/** Séjour (0..6) et chambre (6..10), refend en x = 6 ; deux portes sur le mur du haut. */
const MURS = [
  mur('haut', 0, 0, 6, 0), mur('refend', 6, 0, 6, 4), mur('bas', 6, 4, 0, 4), mur('gauche', 0, 4, 0, 0),
  mur('haut2', 6, 0, 10, 0), mur('droite', 10, 0, 10, 4), mur('bas2', 10, 4, 6, 4),
];
const BAIES = [baie('p1', 1, 1.9), baie('p2', 3, 3.9)];
const PIECES = [
  { id: 'sejour', name: 'Séjour', wallIds: ['haut', 'refend', 'bas', 'gauche'] },
  { id: 'chambre', name: 'Chambre', wallIds: ['haut2', 'droite', 'bas2', 'refend'] },
];
const S = () => useScanStore.getState();
const murDe = (id: string) => MURS.find((w) => w.id === id)!;
const coteVers = (id: string, piece: string): 1 | -1 => (pieceDuCote(murDe(id), 1, MURS, PIECES as never) === piece ? 1 : -1);
const faceDe = (id: string, cote: 1 | -1) => wallFace(murDe(id), wallQuads(MURS).get(id), cote);
/** Où l'appareil est dans la pièce : le point du sol à son aplomb. */
const aplomb = (f: Fixture): Pt => {
  const face = faceDe(f.wallId, f.side);
  return facePoint(face, faceX(face, f.along));
};
const X = (f: Fixture) => faceX(faceDe(f.wallId, f.side), f.along);
const dernier = () => S().fixtures[S().fixtures.length - 1];
const deja = (id: string, kind: FixtureKind, wallId: string, x: number, piece = 'sejour'): Fixture => {
  const side = coteVers(wallId, piece);
  return { id, kind, wallId, side, along: fromFaceX(faceDe(wallId, side), x), height: FIXTURES[kind].std };
};

let arbre: TestRenderer.ReactTestRenderer | null = null;
beforeEach(() => {
  jest.advanceTimersByTime(3000);
  act(() => {
    useUsage.setState({ modeElec: true });
    S().reset();
    useScanStore.setState({ screen: 'result', scanName: 'T2', walls: MURS, openings: BAIES, objects: [], rooms: PIECES as never, fixtures: [], dirty: false });
  });
});
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});
const t = () => arbre!.root;
const mesurer = () =>
  act(() => {
    for (const n of t().findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 600 } } });
  });

describe('au doigt, sur le plan', () => {
  /** Touche le calque de pose au point du plan `m`, en mètres : le cadrage se lit, et s'inverse. */
  const toucherLePlan = (enMetres: (p: { x: number; y: number }) => Pt, m: Pt) => {
    const o = enMetres({ x: 0, y: 0 });
    const i = enMetres({ x: 1, y: 0 });
    const j = enMetres({ x: 0, y: 1 });
    const [a, b, c, d] = [i.x - o.x, j.x - o.x, i.z - o.z, j.z - o.z];
    const det = a * d - b * c;
    const [u, v] = [m.x - o.x, m.z - o.z];
    const px = { x: (d * u - b * v) / det, y: (a * v - c * u) / det };
    const calque = t().findAll((n) => n.props.testID === 'calque-pose-murale' && typeof n.props.onPress === 'function')[0];
    act(() => calque.props.onPress({ nativeEvent: { pageX: px.x, pageY: px.y, locationX: px.x, locationY: px.y } }));
  };
  let vu: any = null;
  beforeEach(() => {
    vu = null;
  });

  it.each([0, 0.7, Math.PI / 2, 2.6])('le plan tourné de %s rad : le point touché, du bon côté', (rot) => {
    const pose = jest.fn();
    act(() => {
      arbre = TestRenderer.create(
        <FloorplanEditor {...({
          walls: MURS, openings: BAIES, objects: [], rooms: PIECES, fixtures: [], ceiling: [], notes: [], photos: [],
          editable: true, showFurniture: true, selectedWallId: null, onSelectWall: () => {}, vueInitiale: { zoom: 1, ox: 0, oy: 0, rot },
          onViseur: (v: unknown) => { vu = v ?? vu; }, onPoseAuMur: pose,
        } as unknown as React.ComponentProps<typeof FloorplanEditor>)} />,
      );
    });
    mesurer();
    toucherLePlan((p) => vu.viser(p, { x: 0, y: 0, w: 390, h: 600 }), { x: 2.4, z: 0.15 });
    expect(pose).toHaveBeenCalledTimes(1);
    const [id, part, at] = pose.mock.calls[0];
    expect(id).toBe('haut');
    expect(part).toBeCloseTo(0.4, 2);
    expect(at.z).toBeCloseTo(0.15, 2);
  });

  /** L'écran, un appareil choisi, puis le doigt sur SON plan : le même plan, remonté seul, dit où est chaque point. */
  const choisirPuisToucher = (m: Pt) => {
    let ecran!: TestRenderer.ReactTestRenderer;
    act(() => {
      ecran = TestRenderer.create(<ResultScreen />);
    });
    act(() => ecran.root.findByType(ElecSheet).props.onChoose('prise'));
    const props = ecran.root.findByType(FloorplanEditor).props as React.ComponentProps<typeof FloorplanEditor>;
    act(() => {
      arbre = TestRenderer.create(<FloorplanEditor {...props} onViseur={(v) => { vu = v ?? vu; }} />);
    });
    mesurer();
    toucherLePlan((p) => vu.viser(p, { x: 0, y: 0, w: 390, h: 600 }), m);
    act(() => ecran.unmount());
  };

  it('le refend, touché de la chambre puis du séjour : en face du doigt, sur la bonne face', () => {
    for (const [x, piece] of [[6.2, 'chambre'], [5.8, 'sejour']] as const) {
      choisirPuisToucher({ x, z: 3 });
      const f = dernier();
      expect([f.wallId, pieceDuCote(murDe('refend'), f.side, MURS, PIECES as never)]).toEqual(['refend', piece]);
      expect(aplomb(f).z).toBeCloseTo(3, 2);
      expect(f.height).toBeCloseTo(FIXTURES.prise.std, 9);
      act(() => arbre!.unmount());
    }
  });

  it('un trumeau entre deux portes : où l’on a touché, pas en son milieu', () => {
    choisirPuisToucher({ x: 2.7, z: 0.1 });
    expect(aplomb(dernier()).x).toBeCloseTo(2.7, 2);
  });

  it('un seul « Annuler »', () => {
    choisirPuisToucher({ x: 4.5, z: 3.8 });
    expect(aplomb(dernier()).x).toBeCloseTo(4.5, 2);
    act(() => S().undo());
    expect(S().fixtures).toEqual([]);
    expect(S().canUndo).toBe(false);
  });
});

describe('la place libre la plus proche', () => {
  const poser = (kind: FixtureKind, wallId: string, x: number, piece = 'sejour') => {
    expect(S().addFixture(kind, wallId, x, coteVers(wallId, piece))).not.toBeNull();
    return dernier();
  };

  it('dans une porte : au bord de l’huisserie le plus proche', () => {
    const face = faceDe('haut', coteVers('haut', 'sejour'));
    // La porte de 3,00 à 3,90, touchée près de son bord gauche, puis du droit.
    for (const [x, attendu] of [[3.1, 2.96], [3.8, 3.94]] as const) {
      const vise = faceX(face, x);
      expect(aplomb(poser('prise', 'haut', vise)).x).toBeCloseTo(attendu, 2);
    }
  });

  it('dans une porte dont le bord est pris : à côté, sur le même pan, jamais dans la baie', () => {
    const face = faceDe('haut', coteVers('haut', 'sejour'));
    // Le tableau de la porte : une commande de l'autre famille y est déjà.
    act(() => useScanStore.setState({ fixtures: [{ ...deja('i', 'inter', 'haut', faceX(face, 2.96)), height: FIXTURES.prise20.std }] }));
    const f = poser('prise20', 'haut', faceX(face, 3.1));
    const x = aplomb(f).x;
    expect(x).toBeLessThan(2.96);
    expect(x).toBeGreaterThan(2.7);
    expect(overlaps({ x: X(f), y: f.height, kind: f.kind }, { x: X(S().fixtures[0]), y: f.height, kind: 'inter' })).toBe(false);
  });

  it('dans une porte, un bord pris : l’autre bord, s’il est plus près du doigt', () => {
    const face = faceDe('haut', coteVers('haut', 'sejour'));
    act(() => useScanStore.setState({ fixtures: [{ ...deja('t', 'prise3', 'haut', faceX(face, 2.89)), height: FIXTURES.prise20.std }] }));
    expect(aplomb(poser('prise20', 'haut', faceX(face, 3.4))).x).toBeCloseTo(3.94, 1);
  });

  it('au ras d’un coin : entier sur la face', () => {
    const face = faceDe('bas', coteVers('bas', 'sejour'));
    expect(X(poser('prise', 'bas', 0))).toBeCloseTo(FIXTURES.prise.w / 2, 6);
    expect(X(poser('prise', 'bas', face.len))).toBeCloseTo(face.len - FIXTURES.prise.w / 2, 6);
  });

  it('près d’une prise : sous la même plaque, à l’entraxe exact, du côté du doigt', () => {
    for (const [doigt, sens] of [[2.03, 1], [1.97, -1]] as const) {
      act(() => useScanStore.setState({ fixtures: [deja('a', 'prise', 'bas', 2)], pendingJoin: null }));
      const f = poser('prise', 'bas', doigt);
      expect(X(f) - 2).toBeCloseTo(sens * ENTRAXE, 6);
      expect(f.group).toBeDefined();
      expect(S().fixtures[0].group).toBe(f.group);
    }
  });

  it('près d’une prise double : à côté, sans mordre dessus', () => {
    act(() => useScanStore.setState({ fixtures: [deja('a', 'prise2', 'bas', 2)] }));
    const f = poser('prise', 'bas', 2.05);
    expect(overlaps({ x: X(f), y: f.height, kind: f.kind }, { x: 2, y: f.height, kind: 'prise2' })).toBe(false);
    expect(Math.abs(X(f) - 2)).toBeLessThan(0.14);
  });

  it('place franche : exactement sous le doigt', () => {
    expect(X(poser('inter', 'bas', 3.337))).toBeCloseTo(3.337, 9);
  });

  it('à une hauteur dite : posée et montée en un seul « Annuler »', () => {
    act(() => void S().addFixture('prise', 'bas', 3, coteVers('bas', 'sejour'), 1.1));
    expect([X(dernier()), dernier().height]).toEqual([expect.closeTo(3, 6), expect.closeTo(1.1, 6)]);
    act(() => S().undo());
    expect(S().fixtures).toEqual([]);
  });

  it('sans point touché, rien ne change : vingt centimètres du coin, puis à côté', () => {
    act(() => void S().addFixture('prise', 'bas', undefined, coteVers('bas', 'sejour')));
    expect(X(dernier())).toBeCloseTo(0.2, 6);
    act(() => void S().addFixture('prise', 'bas', undefined, coteVers('bas', 'sejour')));
    expect(X(dernier())).toBeCloseTo(0.2 + ENTRAXE, 6);
  });
});

it('le mur de face : « Poser RJ45 » la met là où l’on regarde, en un « Annuler »', () => {
  // La règle ne parle que sur un plan déjà équipé.
  act(() => useScanStore.setState({ fixtures: [deja('a', 'prise', 'gauche', 2)] }));
  act(() => {
    arbre = TestRenderer.create(
      <WallElevation {...({ wallId: 'bas', visible: true, selectedId: null, onSelect: () => {}, onClose: () => {}, onAdd: () => {} } as unknown as React.ComponentProps<typeof WallElevation>)} />,
    );
  });
  mesurer();
  act(() => t().findAll((n) => n.props.accessibilityLabel === 'Voir la règle' && typeof n.props.onPress === 'function')[0].props.onPress());
  const b = t().findAll((n) => typeof n.props.onPress === 'function' && n.findAll((x) => x.props.children === 'Poser RJ45').length > 0);
  expect(b.length).toBeGreaterThan(0);
  act(() => b[b.length - 1].props.onPress());
  const face = faceDe('bas', dernier().side);
  expect(X(dernier())).toBeCloseTo(face.len / 2, 2);
  act(() => S().undo());
  expect(S().fixtures.map((f) => f.id)).toEqual(['a']);
});
