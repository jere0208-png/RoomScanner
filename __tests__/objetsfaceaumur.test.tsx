/**
 * LES PETITS OBJETS, FACE AU MUR — superviseur, 01/01/2027. La lampe du chevet
 * dupliquée pendait à 55 cm du sol ; une étagère s'alignait sur la lampe qu'elle
 * porte, et la laissait par terre quand on la remplaçait ou qu'on l'étirait.
 *
 * LA RÈGLE, pour chaque objet qui se pose, dans l'appartement d'exemple et dans un
 * scan bruité : après n'importe quel geste, il touche un meuble ou le sol, et le
 * doigt peut le reprendre. Par les vrais boutons.
 */
const mockRecu: [string, string, number[]?][] = [];
jest.mock('react-native-room-scan', () => ({
  scanEvents: { addListener: () => ({ remove() {} }) }, RoomScan: {}, RoomScanVisite: null, saitTenir: () => true,
  tenirUnObjet: (_c: string, id: string, _f: number[], p: number[]) => { mockRecu.push(['tenir', id, p]); },
  bougerUnObjet: (_c: string, id: string, p: number[]) => { mockRecu.push(['bouger', id, p]); },
  lacherUnObjet: (_c: string, id: string) => { mockRecu.push(['lacher', id]); },
  estomperDesObjets: () => {},
}));
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}), removeItem: jest.fn(async () => {}) }));
const mockDits: string[] = [];
jest.mock('../src/ui/astuce', () => ({ ...jest.requireActual('../src/ui/astuce'), astuce: (t: string) => { mockDits.push(t); } }));
import React from 'react';
import type { ObjectData } from 'react-native-room-scan';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { objetNeuf } from '../src/components/mur/articles';
import { PoserAuMur, type AppuiSurLeMur } from '../src/components/mur/PoserAuMur';
import { appartementExemple } from '../src/data/exemple';
import { CATALOG_ITEMS, catalogItem } from '../src/geometry/catalogue';
import { solDesMurs, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { cameraOrbite, projeterParLaCamera } from '../src/geometry/maquette3d';
import { seGenent } from '../src/geometry/niche';
import { faceDePose, objetSurLaFace, obstaclesPour, placeLaPlusProche, pointDuMur, poseSurLeMur, reperesDuMur, type FaceDePose } from '../src/geometry/poserAuMur';
import { placeSur, porteurDe, sePose } from '../src/geometry/posesSurMeubles';
import { appliquerLeReglage } from '../src/geometry/reglagesDuMeuble';
import { vueDuMur } from '../src/geometry/vueDuMur';
import { useScanStore } from '../src/store/scanStore';

interface Scene { walls: WallSeg[]; openings: WallSeg[]; rooms: object[]; objects: ObjectData[]; piece: string; mur: string; vers: Pt; chez: string }
const st = () => useScanStore.getState();
const POSABLES = CATALOG_ITEMS.filter((i) => sePose(i.key)).map((i) => i.key);

/** La chambre de l'exemple, face à la tête du lit : deux chevets. */
function exemple(): Scene {
  const ex = appartementExemple();
  const chambre = ex.rooms.find((r) => r.name === 'Chambre')!;
  const chevet = ex.objects.filter((o) => o.modele === 'chevet' && o.roomId === chambre.id)[0];
  const mur = ex.walls.find((w) => chambre.wallIds!.includes(w.id) && Math.abs(w.a.x - w.b.x) < 0.01 && Math.abs(w.a.x - chevet.transform[12]) < 0.5)!;
  return { ...ex, rooms: ex.rooms, piece: chambre.id, mur: mur.id, vers: { x: 6.5, z: 1.8 }, chez: chevet.id } as never;
}
/** Le séjour de l'exemple, face à la cuisine : plan de travail, plaque, frigo. */
function sejour(): Scene {
  const ex = appartementExemple();
  const tv = ex.objects.find((o) => o.modele === 'meubleBas120')!;
  const piece = ex.rooms.find((x) => x.id === tv.roomId)!;
  const c = { x: tv.transform[12], z: tv.transform[14] };
  const loin = (w: WallSeg) => {
    const [dx, dz] = [w.b.x - w.a.x, w.b.z - w.a.z];
    const k = Math.max(0, Math.min(1, ((c.x - w.a.x) * dx + (c.z - w.a.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(c.x - w.a.x - dx * k, c.z - w.a.z - dz * k);
  };
  const mur = ex.walls.filter((w) => piece.wallIds!.includes(w.id)).sort((a, b) => loin(a) - loin(b))[0];
  return { ...ex, piece: piece.id, mur: mur.id, vers: { x: 2.5, z: 1.5 }, chez: tv.id } as never;
}
/** Un relevé : de travers, le sol trop bas, des meubles sans modèle, ni d'aplomb ni contre le mur. */
function scan(): Scene {
  const a = 0.12;
  const t = (x: number, z: number): Pt => ({ x: 1.3 + x * Math.cos(a) - z * Math.sin(a), z: -0.7 + x * Math.sin(a) + z * Math.cos(a) });
  const mur = (id: string, p: Pt, q: Pt): WallSeg => ({ id, type: 'wall', a: p, b: q, height: 2.47, yCenter: -0.42 + 1.235 }) as WallSeg;
  const [A, B, C, D] = [t(0, 0), t(4.83, 0.02), t(4.8, 3.41), t(-0.02, 3.44)];
  const boite = (id: string, category: string, x: number, jour: number, [width, depth, height]: number[], tourne = 0): ObjectData => {
    const c = t(x, jour + depth / 2);
    // Le dos contre le mur du haut : tourné d'un demi-tour.
    const cap = a + Math.PI + tourne;
    return { id, category, roomId: 'r', width, depth, height, transform: [Math.cos(cap), 0, Math.sin(cap), 0, 0, 1, 0, 0, -Math.sin(cap), 0, Math.cos(cap), 0, c.x, -0.42 + height / 2, c.z, 1] } as ObjectData;
  };
  const walls = [mur('n', A, B), mur('e', B, C), mur('s', C, D), mur('o', D, A)];
  return {
    walls, openings: [], piece: 'r', mur: 'n', vers: t(2.4, 1.7), chez: 'commode',
    rooms: [{ id: 'r', name: 'Séjour', floor: null, wallIds: ['n', 'e', 's', 'o'] }],
    objects: [boite('commode', 'storage', 0.9, 0.021, [1.21, 0.57, 0.83], 0.02), boite('canape', 'sofa', 2.35, 0.03, [1.1, 0.8, 0.8], -0.015), boite('table', 'table', 3.9, 0.012, [1.3, 0.74, 0.743], 0.01)],
  };
}
// La chambre n'a pas soixante centimètres de mur libre : les trois plus larges s'essaient au séjour et dans le scan.
const SCENES: [string, () => Scene, string[]][] = [['chambre', exemple, POSABLES.filter((k) => !/^(tvPied|barreDeSon|ecran)$/.test(k))], ['séjour', sejour, POSABLES], ['scan bruité', scan, POSABLES]];

const layout = { w: 402, h: 874 };
let face: FaceDePose;
let sol: number;
let orbite: number[];
let r: ReactTestRenderer;
const ecran = (x: number, y: number) => projeterParLaCamera(orbite, pointDuMur(face, x, y), layout);
const la = (id: string) => st().objects.find((o) => o.id === id)!;
const dessous = (o: ObjectData) => o.transform[13] - o.height / 2 - sol;
const ici = (id: string) => poseSurLeMur(face, la(id), sol);

function monter(s: Scene, choisi?: string) {
  const part = s.walls.filter((w) => (s.rooms as { id: string; wallIds: string[] }[]).find((x) => x.id === s.piece)!.wallIds.includes(w.id));
  face = faceDePose(part, s.mur, s.vers)!;
  sol = solDesMurs(s.walls);
  const v = vueDuMur(face, layout, { haut: 127, bas: 290 });
  orbite = cameraOrbite(v.vue, v.cadre.centre, v.cadre.rayon, layout, 2.5);
  act(() => {
    r = renderer.create(
      <PoserAuMur
        vue={{ cle: 'c', orbite, layout, scene: { meubles: [], appareils: [], rooms: [] } as never, posee: true, decaler: () => {}, rendre: () => {} }}
        ouvert={{ mur: s.mur, vers: s.vers, piece: s.piece, cadre: v.cadre, entier: true, pied: v.pied, pres: false, enFace: [], objet: choisi }}
        relais={{ current: null } as React.MutableRefObject<AppuiSurLeMur | null>}
        onHors={() => {}}
        onFinir={() => {}}
        onCadrer={() => {}}
      />,
    );
  });
}
const installer = (s: Scene) => {
  st().reset();
  useScanStore.setState({ screen: 'result', walls: s.walls, openings: s.openings, objects: s.objects, rooms: s.rooms } as never);
};
beforeEach(() => { jest.useFakeTimers(); mockRecu.length = 0; mockDits.length = 0; });
afterEach(() => { act(() => r?.unmount()); r = undefined as never; jest.useRealTimers(); });

const zones = (testID: string) => r.root.findAll((n) => n.props.testID === testID && typeof n.props.onResponderGrant === 'function');
const bouton = (nom: RegExp) => r.root.findAll((n) => nom.test(n.props.accessibilityLabel ?? '') && typeof n.props.onPress === 'function')[0];
const appuyer = (nom: RegExp) => { expect([String(nom), !!bouton(nom)]).toEqual([String(nom), true]); act(() => { bouton(nom).props.onPress(); }); };
const evt = (x: number, y: number, n = 1) => ({
  nativeEvent: { pageX: x, pageY: y, locationX: 10, locationY: 10, timestamp: Date.now(), touches: Array.from({ length: n }, () => ({ pageX: x, pageY: y })), changedTouches: [] },
  touchHistory: { touchBank: [{ touchActive: true, startPageX: 0, startPageY: 0, startTimeStamp: 1, currentPageX: x, currentPageY: y, currentTimeStamp: Date.now() + Math.random() * 50, previousPageX: 0, previousPageY: 0, previousTimeStamp: 0 }], indexOfSingleActiveTouch: 0, mostRecentTimeStamp: Date.now() + Math.random() * 50, numberActiveTouches: 1 },
  persist() {},
});
/** Le doigt prend `testID` au point `de` du mur et va de (dx, dy) mètres ; puis il lâche. */
function glisser(testID: string, de: { x: number; y: number }, dx: number, dy: number, lacher = true) {
  const s0 = Object.assign({}, ...[zones(testID)[0].props.style].flat(9).filter(Boolean));
  const [a, b] = [ecran(de.x, de.y), ecran(de.x + dx, de.y + dy)];
  const e = (k: number, n = 1) => { const q = evt(a.sx + (b.sx - a.sx) * k, a.sy + (b.sy - a.sy) * k, n); q.nativeEvent.locationX = a.sx - s0.left; q.nativeEvent.locationY = a.sy - s0.top; return q; };
  act(() => zones(testID)[0].props.onResponderGrant(e(0)));
  for (let i = 1; i <= 8; i++) act(() => { zones(testID)[0].props.onResponderMove(e(i / 8)); jest.advanceTimersByTime(20); });
  if (lacher) act(() => zones(testID)[0].props.onResponderRelease(e(1)));
}
const glisserObjet = (id: string, dx: number, dy: number) => { const p = ici(id); glisser(`objet-au-mur-${id}`, { x: p.x, y: p.y + p.h / 2 }, dx, dy); };
const mots = () => JSON.stringify(r.toJSON());
/** Ce qui pend : ni au sol, ni sur un meuble. */
const enLAir = () => st().objects.filter((o) => sePose(o.modele) && Math.abs(dessous(o)) > 1e-3 && !porteurDe(o, st().objects, sol, 0.01)).map((o) => `${o.modele} à ${dessous(o).toFixed(2)}`);
const melees = () => st().objects.flatMap((a, i) => st().objects.slice(i + 1).filter((b) => (sePose(a.modele) || sePose(b.modele)) && seGenent(a, b)).map((b) => `${a.modele ?? a.id} dans ${b.modele ?? b.id}`));
const photo = () => JSON.stringify(st().objects.map((o) => [o.id, o.modele, o.width, ...o.transform.map((v) => Math.round(v * 1e5))]));
/** Un seul « Annuler » rend l'état d'avant, « Refaire » le rend. */
const annulerPuisRefaire = (avant: string) => {
  const apres = photo();
  act(() => st().undo());
  expect(photo()).toBe(avant);
  act(() => st().redo());
  expect(photo()).toBe(apres);
};
/** L'objet, posé sur son meuble par le catalogue du plan ; trop grand pour un chevet, par terre au pied du mur. */
function poserLe(s: Scene, cle: string): string {
  installer(s);
  const chez = la(s.chez);
  let id = '';
  act(() => { id = st().addObject(catalogItem(cle)!, chez.transform[12], chez.transform[14]); });
  if (porteurDe(la(id), st().objects, solDesMurs(s.walls))?.id === s.chez) return id;
  const part = s.walls.filter((w) => (s.rooms as { id: string; wallIds: string[] }[]).find((x) => x.id === s.piece)!.wallIds.includes(w.id));
  const f = faceDePose(part, s.mur, s.vers)!;
  const bas = solDesMurs(s.walls);
  const reperes = reperesDuMur(f, part, [], s.objects, (x) => x.id, bas);
  const o = la(id);
  const c = { w: o.width, h: o.height, d: o.depth };
  const p = placeLaPlusProche({ ...f, plafond: f.plafond.map((x) => ({ ...x, h: c.h })) }, c, { x: 1, y: 0 }, obstaclesPour(reperes, c.d))!;
  useScanStore.setState({ objects: st().objects.map((x) => (x.id === id ? objetSurLaFace(o, f, { ...c, ...p }, bas) : x)) });
  return id;
}

describe.each(SCENES)('%s', (_nom, scene, cles) => {
  it.each(cles)('%s : glissé partout, il touche toujours un meuble ou le sol', (cle) => {
    const id = poserLe(scene(), cle);
    monter(scene(), id);
    const depart = photo();
    for (const [dx, dy] of [[0.05, 0.5], [0.6, 0.3], [1.2, 0], [2.2, 0.1], [3.2, 0.9], [-0.6, -0.5], [-3, 0.2], [0.3, -0.6]]) {
      expect([cle, dx, dy, zones(`objet-au-mur-${id}`).length > 0]).toEqual([cle, dx, dy, true]);
      const avant = photo();
      mockRecu.length = 0;
      glisserObjet(id, dx, dy);
      expect([dx, dy, enLAir(), melees()]).toEqual([dx, dy, [], []]);
      if (photo() === avant) continue;
      // Lâché là où la vue le montrait.
      const vu = mockRecu.filter((x) => x[1] === id && x[2]).map((x) => x[2]!).at(-1)!;
      expect(vu[0]).toBeCloseTo(la(id).transform[12], 2);
      expect(vu[2]).toBeCloseTo(la(id).transform[14], 2);
      annulerPuisRefaire(avant);
    }
    expect(depart).not.toBe('');
  });

  it.each(cles)('%s : dupliqué, étiré, remplacé, retiré', (cle) => {
    const id = poserLe(scene(), cle);
    monter(scene(), id);
    for (let n = 0; n < 4; n++) {
      const avant = photo();
      appuyer(/^Dupliquer$/);
      expect([n, enLAir(), melees()]).toEqual([n, [], []]);
      if (photo() === avant) { expect(mots()).toMatch(/Plus de place/); break; }
      annulerPuisRefaire(avant);
      const copie = st().objects.at(-1)!.id;
      expect([n, zones(`objet-au-mur-${copie}`).length > 0]).toEqual([n, true]);
    }
    const dernier = st().objects.at(-1)!.id;
    const avantDEtirer = photo();
    if (zones('poignee-droite').length > 0) {
      const p = ici(dernier);
      for (const dx of [0.25, -0.12]) glisser('poignee-droite', { x: p.x + p.w / 2, y: p.y + p.h / 2 }, dx, 0);
      expect([enLAir(), melees()]).toEqual([[], []]);
      if (photo() !== avantDEtirer) act(() => st().undo());
    }
    // Face au mur, on le change contre un article du mur : lui seul change, le reste tient.
    const avantDeRemplacer = photo();
    appuyer(/^Remplacer$/);
    appuyer(/^Étagère flottante, /);
    expect([la(dernier).modele, enLAir(), melees()]).toEqual(['etagereFlottante', [], []]);
    annulerPuisRefaire(avantDeRemplacer);
    act(() => st().undo());
    const avant = photo();
    appuyer(/^Retirer$/);
    expect(st().objects.some((o) => o.id === dernier)).toBe(false);
    annulerPuisRefaire(avant);
    act(() => st().undo());
  });
});

describe.each(SCENES)('sur le plan, %s', (_nom, scene, cles) => {
  it.each(cles)('%s : glissé, dupliqué, étiré, remplacé, tourné, retiré', (cle) => {
    const id = poserLe(scene(), cle);
    sol = solDesMurs(st().walls);
    const gestes: [string, () => void][] = [
      ...[[0.1, 0.05], [0.5, 0.3], [1.1, 0.9], [-0.9, 0.4]].map(([dx, dz], k): [string, () => void] => [`glissé ${k}`, () => st().setObjectCenter(id, la(id).transform[12] + dx, la(id).transform[14] + dz, true)]),
      ...st().objects.filter((o) => o.id !== id).slice(0, 4).map((m): [string, () => void] => [`glissé sur ${m.modele ?? m.id}`, () => st().setObjectCenter(id, m.transform[12], m.transform[14], true)]),
      ['dupliqué', () => st().dupliquerMeuble(id)],
      ['dupliqué encore', () => st().dupliquerMeuble(id)],
      ['étiré', () => st().resizeObject(id, la(id).width + 0.1, la(id).depth + 0.05)],
      ['tourné', () => st().rotateObject(id)],
      ['remplacé', () => st().remplacerMeuble(id, catalogItem(cle === 'vaseFleurs' ? 'petitePlante' : 'vaseFleurs')!)],
      ['retiré', () => st().removeObject(id)],
    ];
    let utiles = 0;
    for (const [nom, geste] of gestes) {
      const avant = photo();
      geste();
      expect([nom, enLAir()]).toEqual([nom, []]);
      if (photo() === avant) continue;
      utiles++;
      annulerPuisRefaire(avant);
    }
    expect(utiles).toBeGreaterThan(8);
  });
});

it('sur le plan, ce qui tombe d’un meuble remplacé se dit, une fois ; ce que le doigt descend, non', () => {
  const dits = () => mockDits.splice(0);
  const s = exemple();
  const id = poserLe(s, 'lampeChevet');
  sol = solDesMurs(s.walls);
  dits();
  const de = la(id).transform;
  st().setObjectCenter(id, 6.2, 3, true);
  expect([dessous(la(id)) < 0.01, dits()]).toEqual([true, []]);
  st().setObjectCenter(id, de[12], de[14], true);
  st().remplacerMeuble(s.chez, catalogItem('chaise')!);
  expect(dits()).toEqual(['Lampe de chevet posée au sol, faute de place.']);
  act(() => st().undo());
  expect(dits().filter((t) => /faute/.test(t))).toEqual([]);
});

it('deux chevets : la copie de la lampe va sur l’autre, puis à côté ou au sol', () => {
  const s = exemple();
  const id = poserLe(s, 'lampeChevet');
  monter(s, id);
  const chez = () => st().objects.filter((o) => o.modele === 'lampeChevet').map((o) => porteurDe(o, st().objects, sol)?.id ?? 'sol');
  appuyer(/^Dupliquer$/);
  const [un, deux] = chez();
  expect([la(un).modele, la(deux).modele, un === deux]).toEqual(['chevet', 'chevet', false]);
  appuyer(/^Dupliquer$/);
  expect(chez()[2]).toBe('sol');
});

it('une lampe ne demande pas sa hauteur : c’est celle de son meuble ; une distance écrite la garde posée', () => {
  const s = exemple();
  const id = poserLe(s, 'lampeChevet');
  monter(s, id);
  expect(bouton(/^Hauteur depuis le sol/)).toBeUndefined();
  appuyer(/^Distance à (gauche|droite)/);
  for (const t of ['0', 'Virgule', '1']) act(() => { bouton(new RegExp(`^${t}$`))?.props.onPress(); });
  appuyer(/^OK$/);
  expect(enLAir()).toEqual([]);
});

// ------------------------------------------------------------ l'étagère qui porte

/** Une étagère vide à `y`, qui porte une lampe un peu à gauche de son milieu. */
function etagere(y: number, cle = 'etagereFlottante', porte = 'lampeChevet') {
  const s = { ...scan(), objects: [] as ObjectData[] };
  installer(s);
  face = faceDePose(s.walls, 'n', s.vers)!;
  sol = solDesMurs(s.walls);
  const i = catalogItem(cle)!;
  const nue = objetNeuf(i, 'r', face, { x: 2.2, y, w: i.w, h: i.h, d: i.d }, sol);
  const reglee = appliquerLeReglage({ ...nue, attributes: [] }, 'Garniture', 'vide');
  const e = { ...nue, id: 'etagere', attributes: reglee.attributes, height: reglee.height, depth: reglee.depth, transform: nue.transform.map((v, k) => (k === 13 ? sol + y + reglee.height / 2 : v)) };
  const p = catalogItem(porte)!;
  const lampe = { id: 'lampe', category: p.category, modele: porte, roomId: 'r', width: p.w, depth: p.d, height: p.h, transform: [...e.transform] } as ObjectData;
  const la0 = pointDuMur(face, 2.1, 0, e.depth / 2);
  const posee = placeSur(e, lampe, { x: la0.x, z: la0.z }, Math.atan2(e.transform[2], e.transform[0]), [e], sol, 9)!;
  useScanStore.setState({ objects: [e, posee] });
  monter(s, 'etagere');
  return { e, posee };
}
const portee = () => porteurDe(la('lampe'), st().objects, sol)?.id;

describe('une étagère et la lampe qu’elle porte', () => {
  // Avant : l'étagère se copiait nue ; au mur plein, sa copie n'avait pas compté la place de la lampe.
  it.each(['etagereFlottante', 'etagereEquerres'])('dupliquée : la copie de %s porte la sienne, autant de fois qu’il y a la place', (cle) => {
    etagere(1.2, cle);
    let copies = 0;
    for (; copies < 40; copies++) {
      const avant = photo();
      const n = st().objects.length;
      appuyer(/^Dupliquer$/);
      if (photo() === avant) break;
      const [e, l] = st().objects.slice(n);
      expect([e.modele, l?.modele, porteurDe(l, st().objects, sol)?.id === e.id]).toEqual([cle, 'lampeChevet', true]);
      expect([enLAir(), melees()]).toEqual([[], []]);
      annulerPuisRefaire(avant);
    }
    expect(copies).toBeGreaterThan(1);
    expect(mots()).toMatch(/Plus de place/);
  });
  it('ne s’aligne jamais sur sa lampe, et n’est pas arrêtée par elle', () => {
    etagere(1.2);
    for (const [dx, dy] of [[-0.1, 0], [-0.1, 0.01], [0.13, -0.3], [0, 0.35]]) {
      const p = ici('etagere');
      const vus: string[] = [];
      const s0 = Object.assign({}, ...[zones('objet-au-mur-etagere')[0].props.style].flat(9).filter(Boolean));
      const [a, b] = [ecran(p.x, p.y + p.h / 2), ecran(p.x + dx, p.y + p.h / 2 + dy)];
      const e = (k: number) => { const q = evt(a.sx + (b.sx - a.sx) * k, a.sy + (b.sy - a.sy) * k); q.nativeEvent.locationX = a.sx - s0.left; q.nativeEvent.locationY = a.sy - s0.top; return q; };
      act(() => zones('objet-au-mur-etagere')[0].props.onResponderGrant(e(0)));
      for (let i = 1; i <= 10; i++) { act(() => { zones('objet-au-mur-etagere')[0].props.onResponderMove(e(i / 10)); jest.advanceTimersByTime(20); }); vus.push(mots()); }
      act(() => zones('objet-au-mur-etagere')[0].props.onResponderRelease(e(1)));
      expect(vus.filter((m) => /lampe de chevet"/i.test(m) && /(Centre|Bord (gauche|droit)|Même (hauteur|haut)[^"]*) (de|que) la lampe/i.test(m))).toEqual([]);
      const q = ici('etagere');
      expect([dx, dy, Math.abs(q.x - p.x - dx) < 0.12, Math.abs(q.y - p.y - dy) < 0.12]).toEqual([dx, dy, true, true]);
      expect(portee()).toBe('etagere');
    }
  });
  it('montée sous le plafond, sa lampe ne le traverse pas', () => {
    etagere(1.2);
    glisserObjet('etagere', 0, 1.2);
    expect(dessous(la('lampe')) + la('lampe').height).toBeLessThanOrEqual(2.47 + 0.003);
    expect(portee()).toBe('etagere');
  });
  it.each(['etagereFlottante', 'etagereEquerres', 'etagereTablettes', 'etagereCuisine'])('remplacée par %s : à la même place, la lampe dessus', (cle) => {
    etagere(1.2, cle === 'etagereFlottante' ? 'etagereEquerres' : 'etagereFlottante');
    const [avant, x] = [photo(), ici('etagere').x];
    appuyer(/^Remplacer$/);
    appuyer(new RegExp(`^${catalogItem(cle)!.label}, `));
    expect(la('etagere').modele).toBe(cle);
    expect(ici('etagere').x).toBeCloseTo(x, 2);
    if (portee() !== 'etagere') expect([cle, mots()]).toEqual(['etagereCuisine', expect.stringMatching(/Lampe de chevet posée au sol, faute de place/)]);
    expect(dessous(la('lampe')) + la('lampe').height).toBeLessThanOrEqual(2.47 + 0.003);
    expect(enLAir()).toEqual([]);
    annulerPuisRefaire(avant);
  });
  it('remplacée par un cadre, qui ne porte rien : la lampe est au sol, et on le dit', () => {
    etagere(1.2);
    appuyer(/^Remplacer$/);
    appuyer(/^Mur de cadres|^Tableau/);
    expect(dessous(la('lampe'))).toBeCloseTo(0, 3);
    expect(mots()).toMatch(/Lampe de chevet posée au sol, faute de place/);
    expect(mockDits).toEqual([]);
  });
  it.each([0.9, 1.45, 1.78, 1.9])('étirée à %f m de haut, des deux bouts : la lampe reste dessus', (y) => {
    etagere(y);
    for (const [bout, dx] of [['droite', 0.5], ['gauche', -0.3], ['droite', -0.9]] as const) {
      const p = ici('etagere');
      const avant = photo();
      glisser(`poignee-${bout}`, { x: p.x + (bout === 'droite' ? 1 : -1) * (p.w / 2), y: p.y + p.h / 2 }, dx, 0);
      expect([y, bout, dx, portee()]).toEqual([y, bout, dx, 'etagere']);
      expect(photo()).not.toBe(avant);
      annulerPuisRefaire(avant);
    }
  });
  it('retirée, sa lampe part avec elle ; on le dit, et « Annuler » rend les deux', () => {
    etagere(1.2);
    const avant = photo();
    appuyer(/^Retirer$/);
    expect(st().objects).toHaveLength(0);
    expect(mots()).toMatch(/avec la lampe de chevet/);
    annulerPuisRefaire(avant);
  });
  it('dupliquée : la copie n’entre pas dans la lampe', () => {
    etagere(1.2);
    appuyer(/^Dupliquer$/);
    expect(st().objects.length).toBeGreaterThan(2);
    expect([melees(), enLAir()]).toEqual([[], []]);
  });
});
