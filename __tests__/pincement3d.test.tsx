/**
 * EN 3D, LE POINT PINCÉ RESTE ENTRE LES DOIGTS.
 *
 * Trouvé au banc navigateur (tour 1) : sur le plan, on écarte deux doigts sur
 * une pièce et elle grossit sous eux ; en 3D, la maquette grossissait autour
 * du centre de l'écran, et la pièce visée fuyait — 85 points pour un
 * agrandissement de 1,87.
 *
 * On lit OÙ EST LE DESSIN : la boîte de tous les tracés rendus, avant et
 * après. Un zoom pur l'envoie de B en M' + k·(B − M) ; si le point pris en M
 * n'arrive pas en M', il a fui.
 *
 * LA MAQUETTE EST POSÉE SOUS UN BANDEAU de cent points, et le second doigt
 * peut tomber sur un bouton posé par-dessus : son `locationX` se lit alors
 * par rapport à CE bouton. Un banc où page et vue se confondent ne verrait
 * aucune des deux fautes.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import { Path } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { Iso3DView, type View3DParams } from '../src/components/Iso3DView';
import { useScanStore } from '../src/store/scanStore';

type Pt = { x: number; y: number };
/** Où commence la maquette dans la page. */
const ORIGINE: Pt = { x: 12, y: 100 };
/** Deux points de l'écran : ce que l'œil suit sous ses doigts. */
const TOL = 2;

const mur = (id: string, ax: number, az: number, bx: number, bz: number) => ({
  id, type: 'wall' as const, a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1',
});

let arbre: TestRenderer.ReactTestRenderer;
let vue: View3DParams;

function Ecran({ depart }: { depart: View3DParams }) {
  const [v, setV] = React.useState(depart);
  vue = v;
  return <Iso3DView value={v} onChange={setV} showMeasures={false} showNorth={false} gpu={false} />;
}

const DESSUS: View3DParams = { theta: 0, tilt: 0, zoom: 1, ox: 0, oy: 0 };
const PENCHEE: View3DParams = { theta: -32, tilt: 58, zoom: 1, ox: 0, oy: 0 };

const monter = (depart: View3DParams) => {
  act(() => {
    useScanStore.setState({
      walls: [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('o', 0, 4, 0, 0)],
      openings: [], objects: [], fixtures: [], ceiling: [],
      rooms: [{ id: 'r1', name: 'Séjour', floor: null }] as never,
    });
    arbre = TestRenderer.create(<Ecran depart={depart} />);
  });
  act(() => {
    cadre().onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 366, height: 620 } } });
  });
};
const cadre = () =>
  arbre.root.findAllByType(View).find(
    (n) => typeof n.props.onLayout === 'function' && typeof n.props.onResponderMove === 'function',
  )!.props;

/** La boîte du dessin, dans le repère de la maquette. */
const boite = () => {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const p of arbre.root.findAllByType(Path)) {
    const n = (String(p.props.d).match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    for (let i = 0; i + 1 < n.length; i += 2) {
      xs.push(n[i]);
      ys.push(n[i + 1]);
    }
  }
  expect(xs.length).toBeGreaterThan(8);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};

/** L'évènement du système. `ailleurs` : ce doigt est posé sur un bouton placé là. */
const evenement = (depart: Pt[], ici: Pt[], temps: number, ailleurs?: { doigt: number; bouton: Pt }) => {
  const touches = ici.map((p, identifier) => {
    const vueTouchee = ailleurs?.doigt === identifier ? ailleurs.bouton : { x: 0, y: 0 };
    return {
      identifier,
      pageX: p.x + ORIGINE.x, pageY: p.y + ORIGINE.y,
      locationX: p.x - vueTouchee.x, locationY: p.y - vueTouchee.y,
      timestamp: temps,
    };
  });
  return {
    nativeEvent: { ...touches[0], touches, changedTouches: touches },
    touchHistory: {
      touchBank: ici.map((p, i) => ({
        touchActive: true,
        startPageX: depart[i].x + ORIGINE.x, startPageY: depart[i].y + ORIGINE.y, startTimeStamp: 1000,
        previousPageX: depart[i].x + ORIGINE.x, previousPageY: depart[i].y + ORIGINE.y, previousTimeStamp: 1000,
        currentPageX: p.x + ORIGINE.x, currentPageY: p.y + ORIGINE.y, currentTimeStamp: temps,
      })),
      numberActiveTouches: ici.length,
      indexOfSingleActiveTouch: ici.length === 1 ? 0 : -1,
      mostRecentTimeStamp: temps,
    },
  };
};

const autour = (m: Pt, ecart: number, angle = 0): Pt[] => {
  const dx = (Math.cos(angle) * ecart) / 2;
  const dy = (Math.sin(angle) * ecart) / 2;
  return [{ x: m.x - dx, y: m.y - dy }, { x: m.x + dx, y: m.y + dy }];
};

/** Un pincement entier. `unParUn` : le second doigt se pose après le premier. */
const pincer = (
  de: Pt[],
  a: Pt[],
  { unParUn = false, ailleurs }: { unParUn?: boolean; ailleurs?: { doigt: number; bouton: Pt } } = {},
) => {
  const pose = unParUn ? [de[0]] : de;
  act(() => {
    cadre().onStartShouldSetResponder(evenement(pose, pose, 1000));
    cadre().onResponderGrant(evenement(pose, pose, 1000));
  });
  if (unParUn) act(() => cadre().onResponderMove(evenement(de, de, 1016, ailleurs)));
  act(() => cadre().onResponderMove(evenement(de, a, 1032, ailleurs)));
  act(() => cadre().onResponderRelease({ ...evenement(de, a, 1048), nativeEvent: { ...evenement(de, a, 1048).nativeEvent, touches: [] } }));
};

/** De combien le point pris en `m` s'est écarté de `m2`, et l'agrandissement vu. */
const fuite = (m: Pt, m2: Pt, geste: () => void) => {
  const A = boite();
  geste();
  const B = boite();
  const k = (B.x1 - B.x0) / (A.x1 - A.x0);
  return {
    k,
    ecart: Math.hypot(B.x0 + (m.x - A.x0) * k - m2.x, B.y0 + (m.y - A.y0) * k - m2.y),
  };
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => arbre.unmount());
  jest.useRealTimers();
});

const M = { x: 90, y: 200 };

it.each([['de dessus', DESSUS], ['penchée', PENCHEE]])('vue %s : on écarte, le point reste sous les doigts', (_nom, v) => {
  monter(v);
  const f = fuite(M, M, () => pincer(autour(M, 60), autour(M, 120)));
  expect(f.k).toBeCloseTo(2, 1);
  expect(f.ecart).toBeLessThan(TOL);
});

it('déjà zoomée et décalée, puis en resserrant', () => {
  monter({ ...PENCHEE, zoom: 2, ox: 45, oy: -70 });
  const f = fuite(M, M, () => pincer(autour(M, 160), autour(M, 80)));
  expect(f.k).toBeCloseTo(0.5, 1);
  expect(f.ecart).toBeLessThan(TOL);
});

it('les doigts qui se déplacent en s’écartant emmènent le point avec eux', () => {
  monter(PENCHEE);
  const M2 = { x: 150, y: 260 };
  expect(fuite(M, M2, () => pincer(autour(M, 60), autour(M2, 100))).ecart).toBeLessThan(TOL);
});

it('le second doigt posé après le premier, et même sur un bouton par-dessus la maquette', () => {
  monter(DESSUS);
  const f = fuite(M, M, () =>
    pincer(autour(M, 60), autour(M, 120), { unParUn: true, ailleurs: { doigt: 1, bouton: { x: 100, y: 180 } } }),
  );
  expect(f.ecart).toBeLessThan(TOL);
});

/*
  LA BUTÉE : le zoom s'arrête à 4, l'écart des doigts continue. Le décalage se
  règle sur le zoom OBTENU ; réglé sur l'écart, le plan partirait de côté.
*/
it('en butée de zoom, le point tient encore', () => {
  monter(DESSUS);
  const f = fuite(M, M, () => pincer(autour(M, 40), autour(M, 400)));
  expect(vue.zoom).toBe(4);
  expect(f.ecart).toBeLessThan(TOL);
});

/*
  LA TORSION, ELLE, NE CHANGE PAS : elle tourne la maquette autour de son
  propre centre. Tourner autour des doigts dans le plan de l'écran serait faux
  dès que la maquette est penchée.
*/
it('tordre sans écarter ne décale pas la maquette', () => {
  monter(PENCHEE);
  pincer(autour(M, 100), autour(M, 100, 0.5));
  expect(vue.theta).toBeCloseTo(PENCHEE.theta + (0.5 * 180) / Math.PI, 3);
  expect(vue.zoom).toBeCloseTo(1, 6);
  expect(vue.ox).toBeCloseTo(0, 6);
  expect(vue.oy).toBeCloseTo(0, 6);
});
