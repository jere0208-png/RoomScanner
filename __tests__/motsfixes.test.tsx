/**
 * UN NOM SE RANGE UNE FOIS, ET NE BOUGE PLUS.
 *
 * Le patron, sur son iPhone (30/12/2026) : « le problème de latence vient des
 * noms des pièces qui ne font que s'adapter au zoom et à la position ». À chaque
 * lâcher, la recherche de place repartait, les cotes se rangeaient autour, et
 * tout glissait un peu. De ×1 à ×5, au retour, puis plan tourné : chaque nom
 * garde son point du plan et ses mots, chaque cote son point du mur, et la
 * recherche n'a tourné qu'à l'ouverture.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import { Rect } from 'react-native-svg';
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer';
import { CadreDesMotsContext, CoteEcrite, EtiquetteDuPlan } from '../src/components/EtiquetteDuPlan';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import * as abreviations from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { doigtsSurLePlan } from '../tools/epreuves/doigts';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  jest.restoreAllMocks();
});

const H = 700;
function monter(props: { editable: boolean }, L = 390) {
  act(() => useScanStore.getState().ouvrirExemple());
  act(() => {
    arbre = TestRenderer.create(<FloorplanEditor showMeasures showFixtures={false} selectedWallId={null} onSelectWall={() => {}} {...props} />);
  });
  const r = arbre!.root;
  const hote = () => r.findAllByType(View).find((n) => typeof n.props.onLayout === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')!.props;
  act(() => hote().onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: L, height: H } } }));
  return { r, doigts: doigtsSurLePlan(hote, { x: L / 2, y: H / 2 }) };
}
interface Fibre {
  type: unknown;
  return: Fibre | null;
  memoizedProps: { value: { toMeters: (p: { x: number; y: number }) => { x: number; z: number } } };
}
/** La feuille d'un mot : son contexte, que l'arbre d'épreuve ne montre pas. */
const cadre = (n: ReactTestInstance) => {
  let f: Fibre | null = (n as unknown as { _fiber: Fibre })._fiber;
  while (f && f.type !== CadreDesMotsContext && f.type !== CadreDesMotsContext.Provider) f = f.return;
  if (!f) throw new Error('un mot hors de sa couche');
  return f.memoizedProps.value;
};
const enMetres = (n: ReactTestInstance, p: { x: number; y: number }) => {
  const q = cadre(n).toMeters(p);
  return `${q.x.toFixed(3)} ; ${q.z.toFixed(3)}`;
};
/** Chaque nom : ses mots, et le point du plan où il est accroché. */
const noms = (r: ReactTestInstance) =>
  r.findAll((n) => n.type === (EtiquetteDuPlan as unknown) && /m²|Nommer/.test(n.props.mots)).map((n) => `${n.props.mots.replace(/\n/g, ' / ')} @ ${enMetres(n, n.props.ancre)}`);
/** Chaque cote : son chiffre, et le point du mur où elle est accrochée. */
const cotes = (r: ReactTestInstance) =>
  r.findAll((n) => n.type === (CoteEcrite as unknown as { type: unknown }).type).map((n) => `${n.props.texte} @ ${enMetres(n, n.props.place.attache ?? n.props.place.pied ?? n.props.place)}`);

describe.each([['en lecture', false], ['en Édition', true]] as const)('%s', (_, editable) => {
  it('de ×1 à ×5 et retour, puis tourné : les noms ne bougent pas, et ne se cherchent plus', () => {
    const recherche = jest.spyOn(abreviations, 'nomAbrege');
    const { r, doigts } = monter({ editable });
    const depart = noms(r);
    expect(depart).toHaveLength(5);
    const aLOuverture = recherche.mock.calls.length;
    expect(aLOuverture).toBeGreaterThan(0);
    for (const k of [1.3, 1.3, 1.5, 1.4, 1.41, 0.7, 0.6, 0.5, 0.9, 0.8]) {
      doigts.pincer(k)();
      expect(noms(r)).toEqual(depart);
    }
    for (const a of [0.12, 0.4, 0.9]) {
      doigts.pincer(1.05, a)();
      expect(noms(r)).toEqual(depart);
    }
    doigts.glisser(80, -120);
    expect(noms(r)).toEqual(depart);
    expect(recherche.mock.calls.length).toBe(aLOuverture);
  });

  it('agrandir ajoute des cotes, n’en déplace aucune ; au retour, le même plan', () => {
    const { r, doigts } = monter({ editable });
    const depart = cotes(r);
    expect(depart.length).toBeGreaterThan(4);
    for (const k of [1.25, 1.3]) {
      doigts.pincer(k)();
      const la = cotes(r);
      // Une cote dont le mur sort de l'écran se recale au milieu de ce qu'on en voit : ici, aucun n'en sort de moitié.
      expect(depart.filter((c) => !la.includes(c))).toEqual([]);
    }
    doigts.pincer(1 / (1.25 * 1.3))();
    // Celles qui partent s'effacent.
    act(() => jest.advanceTimersByTime(300));
    expect(cotes(r)).toEqual(depart);
  });
});

it('un nom abrégé a ses deux écritures dès l’ouverture, au même point : le zoom choisit', () => {
  const { r, doigts } = monter({ editable: false }, 320);
  const lus = [noms(r)];
  expect(lus[0].join()).toMatch(/Séj\.-cuis\./);
  for (const k of [1.3, 1.3, 1.5, 1.4, 0.7, 0.6, 0.6]) {
    doigts.pincer(k)();
    lus.push(noms(r));
  }
  const ecritures = [...new Set(lus.flat().filter((n) => /Séj/.test(n)))];
  expect(ecritures).toHaveLength(2);
  expect(ecritures[1]).toMatch(/Séjour-cuisine/);
  expect(new Set(ecritures.map((n) => n.split(' @ ')[1])).size).toBe(1);
  // Au retour, le plan de l'ouverture.
  expect(lus[lus.length - 1]).toEqual(lus[0]);
});

it('le fond d’un nom ne teinte pas la pièce d’à côté', () => {
  const { r } = monter({ editable: true }, 375);
  const fonds = r.findAll((n) => n.type === Rect && n.props.testID === 'fond-du-nom').map((n) => n.props);
  expect(fonds.length).toBeGreaterThan(4);
  // Aucun ne dépasse ses lettres de plus d'un liseré.
  const textes = r.findAll((n) => n.props.testID === 'halo-nom' && typeof n.props.fontSize === 'number' && typeof n.props.t === 'string').map((n) => n.props);
  for (const f of fonds) {
    const siens = textes.filter((t) => Math.abs(t.x - (f.x + f.width / 2)) < 1 && t.y > f.y && t.y < f.y + f.height + 2);
    expect(siens.length).toBeGreaterThan(0);
    expect(f.width).toBeLessThanOrEqual(Math.max(...siens.map((t) => t.t.length * t.fontSize * (t.t.length < 10 ? 0.6 : 0.52))) + 6.1);
  }
});

it('de près, la longueur entière d’une façade reste, au-delà du détail', () => {
  const { r, doigts } = monter({ editable: false });
  expect(cotes(r).some((x) => x.startsWith('4,93 m'))).toBe(true);
  doigts.pincer(1.7)();
  doigts.pincer(1.7)();
  act(() => jest.advanceTimersByTime(300));
  const vues = cotes(r);
  expect(vues.some((x) => x.startsWith('4,93 m'))).toBe(true);
  // Le détail de la même façade est là aussi : « 0,90 », « 1,40 ».
  expect(vues.some((x) => x.startsWith('0,90 @'))).toBe(true);
  expect(vues.filter((x) => x.startsWith('1,40 @')).length).toBeGreaterThan(1);
});
