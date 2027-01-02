/**
 * LA MAIN AU MUR (planche 47) — un appel, une fermeture, un second doigt : la dernière
 * place VUE est gardée, en un seul « Annuler ». La vue native est doublée : on
 * lit ce qu'elle reçoit.
 */
const mockRecu: [string, string, number[]?][] = [];
jest.mock('react-native-room-scan', () => ({
  scanEvents: { addListener: () => ({ remove() {} }) }, RoomScan: {}, RoomScanVisite: null, saitTenir: () => true,
  tenirUnObjet: (_c: string, id: string, _f: number[], p: number[]) => { mockRecu.push(['tenir', id, p]); },
  bougerUnObjet: (_c: string, id: string, p: number[]) => { mockRecu.push(['bouger', id, p]); },
  lacherUnObjet: (_c: string, id: string) => { mockRecu.push(['lacher', id]); },
  estomperDesObjets: (_c: string, ids: string[], o: number) => { mockRecu.push([`estomper ${o}`, ids.join()]); },
}));
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}), removeItem: jest.fn(async () => {}) }));
import React from 'react';
import { AppState } from 'react-native';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { PoserAuMur, type AppuiSurLeMur } from '../src/components/mur/PoserAuMur';
import { objetNeuf } from '../src/components/mur/articles';
import { catalogItem } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { cameraOrbite, projeterParLaCamera } from '../src/geometry/maquette3d';
import { faceDePose, pointDuMur, poseSurLeMur, type Pose } from '../src/geometry/poserAuMur';
import { vueDuMur } from '../src/geometry/vueDuMur';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
const PIECE = [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 4), mur('s', 4, 4, 0, 4), mur('o', 0, 4, 0, 0)];
const DEDANS = { x: 2, z: 2 };
const layout = { w: 402, h: 874 };
const FACE = faceDePose(PIECE, 'n', DEDANS)!;
const V = vueDuMur(FACE, layout, { haut: 127, bas: 290 });
const orbite = cameraOrbite(V.vue, V.cadre.centre, V.cadre.rayon, layout, 2.5);
const POSE: Pose = { x: 2, y: 1.4, w: 1, h: 0.25, d: 0.22 };
const ecran = (x: number, y: number) => projeterParLaCamera(orbite, pointDuMur(FACE, x, y), layout);
const decaler = jest.fn();
const rendre = jest.fn();
const onFinir = jest.fn();
const onHors = jest.fn();
const onCadrer = jest.fn();
let etat: ((e: string) => void)[] = [];
let r: ReactTestRenderer;
let objet: string;

const arbre = (plus = {}, meubles: object[] = []) => (
  <PoserAuMur
    vue={{ cle: 'c', orbite, layout, scene: { meubles, appareils: [], rooms: [] } as never, posee: true, decaler, rendre }}
    ouvert={{ mur: 'n', vers: DEDANS, piece: 'r', cadre: V.cadre, entier: true, pied: V.pied, pres: false, enFace: [], objet, ...plus }}
    relais={{ current: null } as React.MutableRefObject<AppuiSurLeMur | null>}
    onHors={onHors}
    onFinir={onFinir}
    onCadrer={onCadrer}
  />
);
beforeEach(() => {
  jest.useFakeTimers();
  etat = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, f) => { etat.push(f as never); return { remove: () => { etat = etat.filter((x) => x !== (f as never)); } } as never; });
  mockRecu.length = 0;
  [decaler, rendre, onFinir, onHors, onCadrer].forEach((f) => f.mockClear());
  st().reset();
  useScanStore.setState({ screen: 'result', walls: PIECE, openings: [], objects: [], rooms: [{ id: 'r', name: 'Salon', wallIds: ['n', 'e', 's', 'o'], floor: null }] as never });
  const o = objetNeuf(catalogItem('etagereFlottante')!, 'r', FACE, POSE, 0);
  objet = o.id;
  useScanStore.setState({ objects: [o] });
  act(() => { r = renderer.create(arbre()); });
});
afterEach(() => { act(() => r.unmount()); jest.useRealTimers(); jest.restoreAllMocks(); });

const zone = (testID: string) => r.root.findAll((n) => n.props.testID === testID && typeof n.props.onResponderGrant === 'function')[0];
const evt = (x: number, y: number, n = 1) => ({
  nativeEvent: { pageX: x, pageY: y, locationX: 10, locationY: 10, timestamp: Date.now(), touches: Array.from({ length: n }, () => ({ pageX: x, pageY: y })), changedTouches: [] },
  touchHistory: { touchBank: [{ touchActive: true, startPageX: 0, startPageY: 0, startTimeStamp: 1, currentPageX: x, currentPageY: y, currentTimeStamp: Date.now() + Math.random() * 50, previousPageX: 0, previousPageY: 0, previousTimeStamp: 0 }], indexOfSingleActiveTouch: 0, mostRecentTimeStamp: Date.now() + Math.random() * 50, numberActiveTouches: 1 },
  persist() {},
});
/** Le doigt tient `testID` et va de tant de mètres, en plusieurs pas. */
function tirer(testID: string, de: { sx: number; sy: number }, dx: number, dy = 0, pas = 6) {
  const s = (de.sx - ecran(0, 1).sx) * 0 + Math.abs(ecran(1, 1).sx - ecran(0, 1).sx);
  const z = zone(testID).parent!;
  const org = zone(testID).props.style.flat ? Object.assign({}, ...zone(testID).props.style.flat(9).filter(Boolean)) : zone(testID).props.style;
  const e = (x: number, y: number, n = 1) => { const q = evt(x, y, n); q.nativeEvent.locationX = de.sx - org.left; q.nativeEvent.locationY = de.sy - org.top; return q; };
  act(() => zone(testID).props.onResponderGrant(e(de.sx, de.sy)));
  for (let i = 1; i <= pas; i++) act(() => { zone(testID).props.onResponderMove(e(de.sx + (dx * s * i) / pas, de.sy - (dy * s * i) / pas)); jest.advanceTimersByTime(20); });
  return { s, z, e };
}
const ici = () => poseSurLeMur(FACE, st().objects.find((o) => o.id === objet)!, 0);
const NOM = () => `objet-au-mur-${objet}`;

it('l’objet suit le doigt sans toucher au plan ; lâché, il y est, en un seul « Annuler »', () => {
  const { e } = tirer(NOM(), ecran(2, 1.5), 0.63, 0.17);
  expect(ici().x).toBeCloseTo(2, 6);
  const bouges = mockRecu.filter((x) => x[0] === 'bouger');
  expect(bouges.length).toBeGreaterThanOrEqual(4);
  act(() => zone(NOM()).props.onResponderRelease(e(0, 0)));
  expect(ici().x).toBeCloseTo(2.63, 1);
  expect(ici().y).toBeCloseTo(1.57, 1);
  // Ce que le plan garde est ce que la carte graphique montrait.
  const o = st().objects[0];
  const dernier = mockRecu.filter((x) => x[0] === 'bouger').at(-1)![2]!;
  expect(dernier[0]).toBeCloseTo(o.transform[12], 3);
  expect(dernier[2]).toBeCloseTo(o.transform[14], 3);
  act(() => st().undo());
  expect(ici().x).toBeCloseTo(2, 6);
});

it('un appel en plein geste : la dernière place vue est gardée, et le lâcher n’y change rien', () => {
  const { e } = tirer(NOM(), ecran(2, 1.5), 0.5);
  act(() => etat.forEach((f) => f('inactive')));
  const garde = ici().x;
  expect(garde).toBeGreaterThan(2.3);
  act(() => zone(NOM()).props.onResponderTerminate(e(0, 0)));
  expect(ici().x).toBeCloseTo(garde, 6);
  act(() => st().undo());
  expect(ici().x).toBeCloseTo(2, 6);
});

it('l’écran fermé en plein geste : gardée aussi', () => {
  tirer(NOM(), ecran(2, 1.5), -0.5);
  act(() => r.unmount());
  expect(ici().x).toBeLessThan(1.7);
  act(() => { r = renderer.create(arbre()); });
});

it('un second doigt arrête l’objet à la place vue, jusqu’au lâcher', () => {
  const { e } = tirer(NOM(), ecran(2, 1.5), 0.5);
  act(() => zone(NOM()).props.onResponderMove(e(300, 300, 2)));
  const n = mockRecu.length;
  act(() => { zone(NOM()).props.onResponderMove(e(60, 300)); jest.advanceTimersByTime(40); });
  expect(mockRecu.length).toBe(n);
  act(() => zone(NOM()).props.onResponderRelease(e(60, 300)));
  expect(ici().x).toBeGreaterThan(2.3);
});

it('tirer le bout gauche : l’autre ne bouge pas, et ce qu’on a posé dessus reste en place', () => {
  const { e } = tirer('poignee-gauche', { sx: ecran(1.5, 1.5).sx, sy: ecran(1.5, 1.5).sy }, -0.42, 0, 12);
  act(() => zone('poignee-gauche').props.onResponderRelease(e(ecran(1.08, 1.5).sx, 0)));
  const p = ici();
  expect(p.x + p.w / 2).toBeCloseTo(2.5, 3);
  expect(p.w).toBeGreaterThan(1.3);
  const decor = (st().objects[0].attributes ?? []).find((a) => a.startsWith('Decor:'));
  expect(Number(decor?.split(':')[1])).toBeCloseTo((p.w - 1) * 1000, -1);
});

it('l’arrivée tient les objets et garde la pièce sans eux ; finir rend ce qui s’était effacé', () => {
  expect(onHors).toHaveBeenCalledWith(['mur', objet]);
  const fini = r.root.findAll((n) => n.props.testID === 'finir-le-mur' && typeof n.props.onPress === 'function')[0];
  act(() => fini.props.onPress());
  expect(onFinir).toHaveBeenCalledTimes(1);
});

it('un cadre de vingt centimètres se glisse par son milieu : les poignées ne le couvrent pas', () => {
  act(() => useScanStore.setState({ objects: [{ ...st().objects[0], width: 0.2, height: 0.2 }] }));
  const style = (id: string) => Object.assign({}, ...[zone(id).props.style].flat(9).filter(Boolean)) as { left: number; width: number };
  const milieu = ecran(2, 1.5).sx;
  expect(style('poignee-gauche').left + style('poignee-gauche').width).toBeLessThan(milieu);
  expect(style('poignee-droite').left).toBeGreaterThan(milieu);
  expect(style('poignee-droite').width).toBeGreaterThanOrEqual(44);
  expect(style(NOM()).width).toBeGreaterThanOrEqual(44);
});

it('un mur vu de loin : l’étagère qu’on tire suit le doigt, aucun repère ne la retient longtemps ; lâchée, la barre revient', () => {
  const loin = { w: 180, h: 874 };
  const v = vueDuMur(FACE, loin, { haut: 127, bas: 290 });
  const o2 = cameraOrbite(v.vue, v.cadre.centre, v.cadre.rayon, loin, 2.5);
  const canape = objetNeuf(catalogItem('canape') ?? catalogItem('canape3')!, 'r', FACE, { x: 2.1, y: 0, w: 1.8, h: 0.85, d: 0.9 }, 0);
  act(() => {
    useScanStore.setState({ objects: [...st().objects, { ...canape, id: 'canape' }] });
    r.update(arbre({ cadre: v.cadre }));
    r.update(React.cloneElement(arbre({ cadre: v.cadre }), { vue: { cle: 'c', orbite: o2, layout: loin, scene: { meubles: [], appareils: [], rooms: [] } as never, posee: true, decaler, rendre } }));
  });
  const p = (x: number) => projeterParLaCamera(o2, pointDuMur(FACE, x, 1.5), loin);
  const e = (x: number) => { const q = evt(x, p(2).sy); q.nativeEvent.locationX = 22; q.nativeEvent.locationY = 22; return q; };
  const x0 = p(2.5).sx;
  act(() => zone('poignee-droite').props.onResponderGrant(e(x0)));
  let [fige, pire] = [0, 0];
  for (let i = 5; i <= 50; i++) {
    const n = mockRecu.length;
    act(() => { zone('poignee-droite').props.onResponderMove(e(x0 + i)); jest.advanceTimersByTime(20); });
    fige = mockRecu.length > n ? 0 : fige + 1;
    pire = Math.max(pire, fige);
  }
  const mots = () => JSON.stringify(r.toJSON());
  expect(mots()).not.toMatch(/Remplacer/);
  act(() => zone('poignee-droite').props.onResponderRelease(e(x0 + 50)));
  expect(mots()).toMatch(/Remplacer/);
  expect(pire).toBeLessThanOrEqual(16);
});

test('le comptoir d’en face, vu de dos, s’efface ; la table du milieu reste', () => {
  const m = (id: string, cz: number, height: number) => ({ id, category: 'table', modele: 'tableRepas', width: 2, depth: 0.6, height, cx: 2, cz, yaw: 0, yb: 0 });
  act(() => r.unmount());
  onHors.mockClear();
  act(() => { r = renderer.create(arbre({ enFace: [faceDePose(PIECE, 's', DEDANS)!] }, [m('comptoir', 3.65, 0.9), m('table', 2, 0.75)])); });
  expect(onHors).toHaveBeenLastCalledWith(['mur', objet, 'comptoir']);
});

/* Vote 51 : « le mur vient à vous ». */
describe('le mur s’approche et recule', () => {
  const fois = () => onCadrer.mock.calls.length;
  test('un appui choisit : un seul mouvement, vers l’objet ; jamais pendant qu’on le glisse', () => {
    act(() => r.unmount());
    act(() => { r = renderer.create(arbre({ objet: undefined })); });
    onCadrer.mockClear();
    const z = `objet-au-mur-${objet}`;
    const e = ecran(2, 1.5);
    act(() => { zone(z).props.onResponderGrant(evt(e.sx, e.sy)); });
    expect(fois()).toBe(0);
    act(() => { zone(z).props.onResponderRelease(evt(e.sx, e.sy, 0)); });
    expect(fois()).toBe(1);
    expect(onCadrer.mock.calls[0][0]).toEqual({ x: expect.closeTo(2, 6), w: 1 });
    onCadrer.mockClear();
    act(() => { zone(z).props.onResponderGrant(evt(e.sx, e.sy)); });
    for (let i = 1; i <= 6; i++) act(() => { zone(z).props.onResponderMove(evt(e.sx + i * 8, e.sy)); jest.advanceTimersByTime(32); });
    expect(fois()).toBe(0);
    act(() => { zone(z).props.onResponderRelease(evt(e.sx + 48, e.sy, 0)); });
    expect(fois()).toBe(1);
    expect(rendre).toHaveBeenCalled();
  });
  test('une distance écrite qui le sort de l’écran : la vue le suit pendant qu’on tape, pas au « OK »', () => {
    act(() => r.update(arbre({ pres: true, entier: false })));
    onCadrer.mockClear();
    const toucher = (q: (p: Record<string, unknown>) => boolean) => act(() => { r.root.findAll((n) => typeof n.props.onPress === 'function' && q(n.props))[0].props.onPress(); });
    toucher((p) => p.testID === 'distance-gauche');
    expect(fois()).toBe(0);
    toucher((p) => p.accessibilityLabel === '9');
    act(() => { jest.advanceTimersByTime(800); });
    expect(fois()).toBe(1);
    expect(onCadrer.mock.calls[0][0].x).toBeCloseTo(0.59, 2);
  });
  test('devant un mur proche, l’objet lâché reste où on le voyait ; retiré, le mur recule', () => {
    act(() => r.update(arbre({ pres: true, entier: false })));
    onCadrer.mockClear();
    const { e } = tirer(NOM(), ecran(2, 1.5), 0.4);
    act(() => zone(NOM()).props.onResponderRelease(e(0, 0)));
    expect(fois()).toBe(0);
    act(() => { r.root.findAll((n) => n.props.accessibilityLabel === 'Retirer' && typeof n.props.onPress === 'function')[0].props.onPress(); });
    expect(onCadrer).toHaveBeenLastCalledWith(null, expect.any(Function));
  });
});
