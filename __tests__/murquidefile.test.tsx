/**
 * LE MUR PLUS LONG QUE L'ÉCRAN ne défile que sous le doigt qui va vers le bord. Une étagère
 * de 1,20 m, bougée de trente points puis tenue une seconde, partait à un mètre de là : c'était
 * SON bord qui faisait filer le mur. Et elle se pose encore jusqu'aux deux bouts.
 */
const mockRien = () => {};
jest.mock('react-native-room-scan', () => ({
  scanEvents: { addListener: () => ({ remove() {} }) }, RoomScan: {}, RoomScanVisite: null, saitTenir: () => true,
  tenirUnObjet: () => mockRien(), bougerUnObjet: () => mockRien(), lacherUnObjet: () => mockRien(), estomperDesObjets: () => mockRien(),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}), removeItem: jest.fn(async () => {}) }));
import React, { useState } from 'react';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { PoserAuMur, type AppuiSurLeMur } from '../src/components/mur/PoserAuMur';
import { objetNeuf } from '../src/components/mur/articles';
import { catalogItem } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { cameraOrbite, projeterParLaCamera } from '../src/geometry/maquette3d';
import { faceDePose, pointDuMur, poseSurLeMur } from '../src/geometry/poserAuMur';
import { vueDePres, vueDuMur } from '../src/geometry/vueDuMur';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
const L = 6;
const PIECE = [mur('n', 0, 0, L, 0), mur('e', L, 0, L, 4), mur('s', L, 4, 0, 4), mur('o', 0, 4, 0, 0)];
const layout = { w: 393, h: 852 };
const FACE = faceDePose(PIECE, 'n', { x: L / 2, z: 2 })!;
const onCadrer = jest.fn();
let r: ReactTestRenderer;
let objet: string;
let ecran: (x: number, y: number) => { sx: number; sy: number };
let decale = 0;

function Banc({ depart, w }: { depart: number; w: number }) {
  const [ox, setOx] = useState(0);
  decale = ox;
  const o = { haut: 127, bas: 300 };
  const v = vueDePres(FACE, layout, { ...o, entier: vueDuMur(FACE, layout, o).echelle }, { x: depart, w })!;
  const orbite = cameraOrbite({ ...v.vue, ox: v.vue.ox + ox }, v.cadre.centre, v.cadre.rayon, layout, 2.5);
  ecran = (x, y) => projeterParLaCamera(orbite, pointDuMur(FACE, x, y), layout);
  return (
    <PoserAuMur
      vue={{ cle: 'c', orbite, layout, scene: { meubles: [], appareils: [], rooms: [] } as never, posee: true, decaler: (dx) => setOx((n) => n + dx), rendre: () => {} }}
      ouvert={{ mur: 'n', vers: { x: L / 2, z: 2 }, piece: 'r', cadre: v.cadre, entier: false, pied: v.pied, pres: true, enFace: [], objet }}
      relais={{ current: null } as React.MutableRefObject<AppuiSurLeMur | null>}
      onHors={() => {}}
      onFinir={() => {}}
      onCadrer={onCadrer}
    />
  );
}
const monter = (w: number, x = L / 2) => {
  const o = objetNeuf(catalogItem('etagereFlottante')!, 'r', FACE, { x, y: 1.4, w, h: 0.25, d: 0.22 }, 0);
  objet = o.id;
  useScanStore.setState({ screen: 'result', walls: PIECE, openings: [], objects: [o], rooms: [{ id: 'r', name: 'Salon', wallIds: ['n', 'e', 's', 'o'], floor: null }] as never });
  act(() => { r = renderer.create(<Banc depart={x} w={w} />); });
};
beforeEach(() => { jest.useFakeTimers(); st().reset(); onCadrer.mockClear(); });
afterEach(() => { act(() => r.unmount()); jest.useRealTimers(); });

const evt = (x: number, y: number) => ({
  nativeEvent: { pageX: x, pageY: y, locationX: x, locationY: y, timestamp: Date.now(), touches: [{ pageX: x, pageY: y }], changedTouches: [] },
  touchHistory: { touchBank: [{ touchActive: true, startPageX: 0, startPageY: 0, startTimeStamp: 1, currentPageX: x, currentPageY: y, currentTimeStamp: Date.now() + Math.random() * 50, previousPageX: 0, previousPageY: 0, previousTimeStamp: 0 }], indexOfSingleActiveTouch: 0, mostRecentTimeStamp: Date.now() + Math.random() * 50, numberActiveTouches: 1 },
  persist() {},
});
const zone = (id: string) => r.root.findAll((n) => n.props.testID === id && typeof n.props.onResponderGrant === 'function')[0];
const attendre = (ms: number) => { for (let t = 0; t < ms; t += 16) act(() => { jest.advanceTimersByTime(16); }); };
/** Le doigt part de `x0`, va de `dx` points, tient `ms`, puis lâche (sauf `garde`). */
const glisser = (x0: number, dx: number, ms: number, id = `objet-au-mur-${objet}`, garde = false) => {
  const y = ecran(L / 2, 1.5).sy;
  const org = Object.assign({}, ...[zone(id).props.style].flat(9).filter(Boolean)) as { left: number; top: number };
  const e = (x: number) => { const q = evt(x, y); q.nativeEvent.locationX = x0 - org.left; q.nativeEvent.locationY = y - org.top; return q; };
  act(() => zone(id).props.onResponderGrant(e(x0)));
  for (let i = 1; i <= 10; i++) { act(() => zone(id).props.onResponderMove(e(x0 + (dx * i) / 10))); attendre(16); }
  attendre(ms);
  if (!garde) act(() => zone(id).props.onResponderRelease(e(x0 + dx)));
};
const ici = () => poseSurLeMur(FACE, st().objects.find((o) => o.id === objet)!, 0);
const pointsParMetre = () => ecran(1, 1.5).sx - ecran(0, 1.5).sx;

describe.each([0.6, 1.2, 1.8, 2.4])('une étagère de %s m', (w) => {
  it.each([-35, -25, 25, 35, 60])('le doigt va de %s points au milieu de l’écran et tient : elle va de ce qu’il a fait, le mur ne bouge pas', (dx) => {
    monter(w);
    const s = pointsParMetre();
    glisser(layout.w / 2, dx, 1000);
    expect(decale).toBe(0);
    expect(Math.abs(ici().x - L / 2 - dx / s)).toBeLessThan(0.1);
  });
  it.each([-1, 1])('le doigt au bord (%s) : le mur défile, et elle va jusqu’au bout', (sens) => {
    monter(w);
    const x0 = layout.w / 2;
    glisser(x0, sens * (layout.w / 2 - 12), 5000);
    expect(ici().x + (sens * w) / 2).toBeCloseTo(sens < 0 ? 0 : L, 2);
  });
  it.each([-1, 1])('prise par son bout opposé (%s), elle y va aussi', (sens) => {
    monter(w);
    const bout = Math.min(layout.w - 30, Math.max(30, ecran(L / 2 - sens * (w / 2 - 0.1), 1.5).sx));
    glisser(bout, (sens < 0 ? 12 : layout.w - 12) - bout, 5000);
    expect(ici().x + (sens * w) / 2).toBeCloseTo(sens < 0 ? 0 : L, 2);
  });
});

it('prise tout près du bord, elle n’emporte pas le mur si le doigt ne va pas vers ce bord', () => {
  monter(2.4);
  glisser(40, 20, 800, undefined, true);
  expect(decale).toBe(0);
});
it('prise tout près du bord, le doigt qui va vers lui fait défiler', () => {
  monter(2.4);
  glisser(40, -30, 800, undefined, true);
  expect(decale).toBeGreaterThan(50);
});
it('lâchée à moitié hors de l’écran, la vue vient à elle ; bien en vue, rien ne bouge', () => {
  monter(1.8);
  glisser(layout.w / 2, 120, 50);
  expect(decale).toBe(0);
  const p = ici();
  expect(ecran(p.x + p.w / 2, 1.5).sx).toBeGreaterThan(layout.w);
  expect(onCadrer).toHaveBeenCalledTimes(1);
  onCadrer.mockClear();
  act(() => r.unmount());
  monter(0.6);
  onCadrer.mockClear();
  glisser(layout.w / 2, 40, 50);
  expect(onCadrer).not.toHaveBeenCalled();
});
