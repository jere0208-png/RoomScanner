/**
 * CE QUI EST ROND LE RESTE — tiré par un bout, un miroir rond se dessinait à 54 cm
 * dans un cadre de sélection resté haut de 70 : on lui changeait la largeur seule.
 * Tout le catalogue du mur passe ici : ce qu'on voit remplit le cadre qu'on montre.
 */
jest.mock('react-native-room-scan', () => ({
  scanEvents: { addListener: () => ({ remove() {} }) }, RoomScan: {}, RoomScanVisite: null, saitTenir: () => true,
  tenirUnObjet: jest.fn(), bougerUnObjet: jest.fn(), lacherUnObjet: jest.fn(), estomperDesObjets: jest.fn(),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}), removeItem: jest.fn(async () => {}) }));
import React from 'react';
import { Rect } from 'react-native-svg';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { PoserAuMur, type AppuiSurLeMur } from '../src/components/mur/PoserAuMur';
import { objetNeuf, rayonsDuMur } from '../src/components/mur/articles';
import { catalogItem, type CatalogItem } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { cameraOrbite, projeterParLaCamera } from '../src/geometry/maquette3d';
import { modeleDe, type PoseDeMeuble } from '../src/geometry/modeles3d';
import { ecrireUneDistance, faceDePose, obstaclesPour, pointDuMur, poseSurLeMur, premierePlace, tientLa, tirerUnBout, type Pose, type Repere } from '../src/geometry/poserAuMur';
import { bornesDeLargeur } from '../src/geometry/reglagesDuMeuble';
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
const ecran = (x: number, y: number) => projeterParLaCamera(orbite, pointDuMur(FACE, x, y), layout);
const RONDS = ['miroirRond', 'miroirSoleil', 'horloge'];
const au = (p: Pose) => ({ w: p.w, h: p.h, milieu: p.y + p.h / 2 });

let r: ReactTestRenderer | null = null;
let id = '';
const poser = (cle: string, x = 2) => {
  const i = catalogItem(cle)!;
  st().reset();
  const o = objetNeuf(i, 'r', FACE, { x, y: 1.2, w: i.w, h: i.h, d: i.d }, 0);
  id = o.id;
  useScanStore.setState({ screen: 'result', walls: PIECE, openings: [], objects: [o], rooms: [{ id: 'r', name: 'Salon', wallIds: PIECE.map((w) => w.id), floor: null }] as never });
};
const ouvrir = () => act(() => {
  r = renderer.create(
    <PoserAuMur
      vue={{ cle: 'c', orbite, layout, scene: { meubles: [], appareils: [], rooms: [] } as never, posee: true, decaler: jest.fn(), rendre: jest.fn() }}
      ouvert={{ mur: 'n', vers: DEDANS, piece: 'r', cadre: V.cadre, entier: true, pied: V.pied, pres: false, enFace: [], objet: id }}
      relais={{ current: null } as React.MutableRefObject<AppuiSurLeMur | null>}
      onHors={jest.fn()}
      onFinir={jest.fn()}
      onCadrer={jest.fn()}
    />,
  );
});
beforeEach(() => jest.useFakeTimers());
afterEach(() => { act(() => r?.unmount()); r = null; jest.useRealTimers(); });

const ici = () => poseSurLeMur(FACE, st().objects.find((o) => o.id === id)!, 0);
const zone = (testID: string) => r!.root.findAll((n) => n.props.testID === testID && typeof n.props.onResponderGrant === 'function')[0];
const evt = (x: number, y: number) => ({
  nativeEvent: { pageX: x, pageY: y, locationX: 22, locationY: 22, timestamp: Date.now(), touches: [{ pageX: x, pageY: y }], changedTouches: [] },
  touchHistory: { touchBank: [{ touchActive: true, startPageX: 0, startPageY: 0, startTimeStamp: 1, currentPageX: x, currentPageY: y, currentTimeStamp: Date.now(), previousPageX: 0, previousPageY: 0, previousTimeStamp: 0 }], indexOfSingleActiveTouch: 0, mostRecentTimeStamp: Date.now(), numberActiveTouches: 1 },
  persist() {},
});
/** Le doigt prend un bout, le tire de tant de mètres ; `lacher` le rend. */
const tirer = (bout: 'gauche' | 'droite', dx: number) => {
  const nom = `poignee-${bout}`;
  const k = Object.assign({}, ...[zone(nom).props.style].flat(9).filter(Boolean));
  const s = ecran(1, 1).sx - ecran(0, 1).sx;
  const [x, y] = [k.left + 22, k.top + 22];
  act(() => zone(nom).props.onResponderGrant(evt(x, y)));
  for (let i = 1; i <= 6; i++) act(() => { zone(nom).props.onResponderMove(evt(x + (dx * s * i) / 6, y)); jest.advanceTimersByTime(20); });
  return () => act(() => zone(nom).props.onResponderRelease(evt(x + dx * s, y)));
};
/** Le cadre de sélection, à l'écran. */
const cadre = () => r!.root.findAllByType(Rect).map((n) => n.props).filter((p) => p.rx === 7)[0];

describe.each(RONDS)('%s', (cle) => {
  it.each([['droite', -0.16], ['gauche', 0.16], ['droite', 0.2], ['gauche', -0.2]] as const)('tiré par la %s de %s m : il grandit ou rapetisse en rond, autour de son milieu', (bout, dx) => {
    poser(cle);
    ouvrir();
    const avant = ici();
    const lacher = tirer(bout, dx);
    // Sous le doigt déjà, le cadre est celui du rond (le mur se voit d'un peu haut : deux points d'écart).
    expect(Math.abs(cadre().width - cadre().height)).toBeLessThan(3);
    lacher();
    const p = ici();
    expect(Math.abs(p.w - avant.w)).toBeGreaterThan(0.1);
    expect(p.h).toBeCloseTo(p.w, 6);
    expect(au(p).milieu).toBeCloseTo(au(avant).milieu, 6);
    const s = bout === 'droite' ? -1 : 1;
    expect(p.x + (s * p.w) / 2).toBeCloseTo(avant.x + (s * avant.w) / 2, 6);
    act(() => st().undo());
    expect(ici()).toEqual(avant);
  });

  it('sous le plafond, au-dessus d’une console : il s’arrête avant de les toucher, encore rond', () => {
    const b = bornesDeLargeur(cle)!;
    const console_: Repere = { id: 'c', nom: 'Console', genre: 'meuble', x0: 1.4, x1: 3, y0: 0, y1: 0.95, z0: 0, z1: 0.35 };
    for (const [y, rep] of [[1.9, []], [1.1, [console_]], [0, []]] as [number, Repere[]][]) {
      const p0: Pose = { x: 2, y, w: 0.4, h: 0.4, d: 0.04 };
      for (const bout of ['gauche', 'droite'] as const) {
        const t = tirerUnBout(FACE, p0, bout, bout === 'droite' ? 3.6 : 0.4, rep, { seuil: 0.06, ...b });
        expect(t.pose.h).toBeCloseTo(t.pose.w, 6);
        expect(tientLa(FACE, t.pose, obstaclesPour(rep, 0.04))).toBe(true);
        expect(t.butee).toBe(true);
      }
      const e = ecrireUneDistance(FACE, p0, 'longueur', 1.15, rep, { ...b });
      expect('auPlus' in e).toBe(true);
      const bon = ecrireUneDistance(FACE, p0, 'longueur', 0.38, rep, { ...b });
      expect('pose' in bon && [bon.pose.w, bon.pose.h]).toEqual([0.38, 0.38]);
    }
  });

  it('posé dans un trou trop court pour lui : plus petit, et rond', () => {
    const i = catalogItem(cle)!;
    const b = bornesDeLargeur(cle)!;
    const murs: Repere[] = [[0, 1.8], [1.8 + i.w * 0.8, 4]].map(([x0, x1], k) => ({ id: `a${k}`, nom: 'Armoire', genre: 'meuble', x0, x1, y0: 0, y1: 2.5, z0: 0, z1: 0.6 }));
    const q = premierePlace(FACE, { w: i.w, h: i.h, d: i.d }, { x: 2, y: 1.2 }, murs, b);
    expect(q.pose && q.raccourcie).toBe(true);
    expect(q.pose!.h).toBeCloseTo(q.pose!.w, 6);
    expect(au(q.pose!).milieu).toBeCloseTo(1.2 + i.h / 2, 2);
  });

  it('sur le plan aussi : sa largeur écrite, sa poignée, sa hauteur écrite', () => {
    const o = () => st().objects[0];
    for (const faire of [() => st().resizeObject(id, 0.5, o().depth), () => { st().resizeObjectSide(id, 'largeur+', 0.1); }, () => st().setObjectHeight(id, 0.55), () => st().resizeObject(id, 9, o().depth)]) {
      poser(cle);
      const avant = ici();
      faire();
      const p = ici();
      expect(p.w).not.toBeCloseTo(avant.w, 3);
      expect(p.h).toBeCloseTo(p.w, 6);
      expect(p.y).toBeGreaterThanOrEqual(-1e-9);
      expect(p.y + p.h).toBeLessThanOrEqual(2.5 + 1e-9);
      st().undo();
      expect(ici()).toEqual(avant);
    }
  });
});

/*
  TOUT LE CATALOGUE DU MUR : tiré court, tiré long, un article remplit son cadre comme à
  sa taille d'origine. Un modèle rond de plus, oublié dans les bornes, se voit ici.
*/
it('aucun article ne laisse son cadre vide quand on le tire', () => {
  const remplit = (i: CatalogItem, p: Pose) => {
    const m = modeleDe({ id: 'x', category: i.category, modele: i.key, width: p.w, depth: p.d, height: p.h, x: 0, y: 0, z: 0, yaw: 0, attributes: ['Garniture:vide'] } as unknown as PoseDeMeuble);
    const [xs, ys] = [0, 1].map((k) => m.groupes.flatMap((g) => g.v.filter((_, j) => j % 8 === k)));
    const long = (l: number[]) => l.reduce((a, v) => Math.max(a, v), -9) - l.reduce((a, v) => Math.min(a, v), 9);
    return [long(xs) / p.w, long(ys) / p.h];
  };
  const vides: string[] = [];
  let vus = 0;
  for (const i of rayonsDuMur().flatMap((x) => x.articles)) {
    const b = bornesDeLargeur(i.key);
    if (!b) continue;
    const p0: Pose = { x: 2, y: 2.5 - i.h > 0.4 ? 0.4 : 0, w: i.w, h: i.h, d: i.d };
    const neuf = remplit(i, p0);
    for (const k of [0.6, 1.4]) {
      const t = tirerUnBout(FACE, p0, 'droite', p0.x - p0.w / 2 + p0.w * k, [], { seuil: 0, ...b });
      if (Math.abs(t.pose.w - p0.w) < 0.02) continue;
      vus++;
      const q = remplit(i, t.pose);
      if (q.some((v, n) => Math.abs(v - neuf[n]) > 0.05)) vides.push(`${i.key} ${t.pose.w.toFixed(2)} ${q.map((v) => v.toFixed(2))}`);
    }
  }
  if (process.env.TABLEAU) console.info('tirés', vus);
  expect(vus).toBeGreaterThan(50);
  expect(vides).toEqual([]);
});
