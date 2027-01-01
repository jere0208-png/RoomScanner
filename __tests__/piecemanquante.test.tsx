/**
 * IL MANQUE QUELQUE CHOSE APRÈS UN APPEL — vote des quatre contrôleurs : le
 * titre ne dit que ce qu'on sait, le bouton bleu scanne ce qui manque, et la
 * pièce qui ne se réunit toujours pas se voit, et se glisse à sa place.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Platform, Text, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import Svg from 'react-native-svg';
import { RoomScan, scanEvents, type SurfaceData } from 'react-native-room-scan';
import { AstuceHote } from '../src/components/AstuceHote';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { useRoomScan } from '../src/native/useRoomScan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useAccountStore } from '../src/store/accountStore';
import { useFinDuScan } from '../src/store/finDuScan';
import { WALL_T } from '../src/geometry/floorplan';
import { buildScanPdf } from '../src/export/pdf';
import { SCHEMA_PLAN, useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';
import { useUsage } from '../src/store/usage';

const st = () => useScanStore.getState();
const fin = () => useFinDuScan.getState().fin;
type Trait = [number, number, number, number];
const mur = ([ax, az, bx, bz]: Trait, i: number, serie: number): SurfaceData => {
  const l = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / l, (bz - az) / l];
  return { id: `00000000-0000-4000-8000-${String(serie * 100 + i).padStart(12, '0')}`, type: 'wall', length: l, height: 2.5, confidence: 'high',
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, 1.25, (az + bz) / 2, 1] } as SurfaceData;
};
const boite = (x: number, l: number, p: number): Trait[] => [[x, 0, x + l, 0], [x + l, 0, x + l, p], [x + l, p, x, p], [x, p, x, 0]];
const rendra = (traits: Trait[], serie: number, extra = {}) =>
  (RoomScan.stop as jest.Mock).mockResolvedValueOnce({ surfaces: traits.map((t, i) => mur(t, i, serie)), objects: [], modelPath: '', passages: 1, ...extra });

let cmd: ReturnType<typeof useRoomScan>;
const Porteur = () => ((cmd = useRoomScan()), null);
let arbre: TestRenderer.ReactTestRenderer;
const ecoutes = new Map<string, ((e: unknown) => void)[]>();
const App = () => {
  const ecran = useScanStore((s) => s.screen);
  return (<><Porteur />{ecran === 'result' ? <ResultScreen /> : null}<AstuceHote /></>);
};
const mesurer = () => act(() => {
  for (const n of arbre.root.findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 520 } } });
});
const mots = () => arbre.root.findAllByType(Text).map((n) => [n.props.children].flat(9).filter((x) => typeof x === 'string').join('')).join(' | ').replace(/\u00a0/g, ' ');
const boutons = () => ['Scanner ce qui manque', 'Refaire le scan', 'Refaire cette pièce', 'Continuer avec ce plan', 'Garder le plan d’avant']
  .map((nom) => ({ nom, n: arbre.root.findAll((x) => x.props.accessibilityLabel === nom && typeof x.props.onPress === 'function', { deep: false })[0] }))
  .filter((b) => b.n);
/** Dans l'ordre de l'écran : le premier est le bleu. */
const ordre = () => arbre.root.findAll((x) => typeof x.props.onPress === 'function' && boutons().some((b) => b.n === x)).map((x) => x.props.accessibilityLabel);
const appuyer = async (nom: string) => {
  const b = boutons().find((x) => x.nom === nom);
  expect([nom, !!b]).toEqual([nom, true]);
  await act(async () => { await b!.n!.props.onPress(); });
  act(() => { jest.advanceTimersByTime(600); });
};
const plan = () => arbre.root.findByType(FloorplanEditor).props as React.ComponentProps<typeof FloorplanEditor>;
type Vue = Record<string, ((e: unknown) => unknown) | undefined>;
let heure = 1000;
/** Un doigt, comme `PanResponder` le lit. */
const doigt = (x0: number, x: number, y: number, xAvant = x0) => {
  heure += 16;
  return {
    nativeEvent: { touches: [{ identifier: 0, pageX: x, pageY: y, locationX: x, locationY: y }], pageX: x, pageY: y, locationX: x, locationY: y },
    touchHistory: {
      touchBank: [{ touchActive: true, startPageX: x0, startPageY: y, startTimeStamp: heure, previousPageX: xAvant, previousPageY: y, previousTimeStamp: heure - 16, currentPageX: x, currentPageY: y, currentTimeStamp: heure }],
      numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: heure,
    },
  };
};
const reclame = (v: Vue, x: number, y: number) => {
  v.onStartShouldSetResponderCapture?.(doigt(x, x, y));
  const e = doigt(x, x - 20, y);
  return v.onMoveShouldSetResponderCapture?.(e) === true || v.onMoveShouldSetResponder?.(e) === true;
};
/** Le doigt posé sur la pièce choisie, là où le plan la lui laisse, et glissé de `dx` points. */
function glisser(dx: number) {
  const vues = arbre.root.findByType(FloorplanEditor)
    .findAll((n) => typeof n.type === 'string' && typeof n.props.onMoveShouldSetResponder === 'function')
    .filter((n) => n.findAllByType(Svg).length > 0)
    .map((n) => n.props as Vue);
  let prise: { v: Vue; x: number; y: number } | undefined;
  for (let y = 20; y < 520 && !prise; y += 20) {
    for (let x = 380; x > 20 && !prise; x -= 20) {
      const oui = vues.map((v) => reclame(v, x, y));
      const refus = oui.indexOf(false);
      const j = refus < 0 ? -1 : oui.indexOf(true, refus + 1);
      if (j > 0) prise = { v: vues[j], x, y };
    }
  }
  expect(prise).toBeDefined();
  const { v, x, y } = prise!;
  reclame(v, x, y);
  act(() => {
    v.onResponderGrant?.(doigt(x, x, y));
    v.onResponderMove?.(doigt(x, x + dx / 2, y));
    v.onResponderMove?.(doigt(x, x + dx, y, x + dx / 2));
    v.onResponderRelease?.(doigt(x, x + dx, y, x + dx));
  });
}
const version = (v: string) => Object.defineProperty(Platform, 'Version', { configurable: true, get: () => v });

async function interrompu(manque?: string, extra = {}) {
  rendra(boite(0, 5, 4), 1, { passagesPerdus: 1, ...(manque ? { manque } : {}), ...extra });
  await act(async () => { await cmd.begin(); await cmd.stop(); });
  mesurer();
}
/** Le second scan, que l'iPhone ne réunit pas plus que le premier. */
async function encoreRate() {
  await appuyer('Scanner ce qui manque');
  expect(st().screen).toBe('scan');
  rendra(boite(0, 3, 4), 2);
  await act(async () => { await cmd.stop(); });
  mesurer();
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  version('17.4');
  ecoutes.clear();
  jest.spyOn(scanEvents, 'addListener').mockImplementation(((nom: string, f: (e: unknown) => void) => {
    ecoutes.set(nom, [...(ecoutes.get(nom) ?? []), f]);
    return { remove: () => undefined };
  }) as never);
  useAccountStore.setState({ plansUtilises: 0, pro: true });
  useUsage.setState({ modeElec: false, charge: true, choisi: true });
  act(() => st().reset());
  useScanStore.setState({ saves: [], supported: true });
  act(() => useFinDuScan.getState().fermer());
  useAstuce.setState({ courante: null, file: [] });
  act(() => { arbre = TestRenderer.create(<App />); });
});
afterEach(() => {
  act(() => arbre.unmount());
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('la page ne dit que ce qu’on sait', () => {
  it.each([
    ['piece', 'Il manque une pièce', 'Le scan a été interrompu. Scannez la pièce qui n’est pas sur ce plan.', 'Scanner ce qui manque'],
    ['partie', 'Il manque une partie du scan', 'Le scan a été interrompu. Scannez la partie qui n’est pas sur ce plan.', 'Scanner ce qui manque'],
    [undefined, 'Il manque une partie du scan', 'Le scan a été interrompu. Scannez la partie qui n’est pas sur ce plan.', 'Scanner ce qui manque'],
    ['peutEtre', 'Il manque peut-être une pièce', 'Le scan a été interrompu. Comparez le plan à votre logement.', 'Continuer avec ce plan'],
  ])('%s', async (manque, titre, phrase, bleu) => {
    await interrompu(manque);
    expect(mots()).toContain(titre);
    expect(mots()).toContain(phrase);
    expect(ordre()).toEqual([bleu, bleu === 'Scanner ce qui manque' ? 'Continuer avec ce plan' : 'Scanner ce qui manque']);
  });

  it('avant iOS 17, rien ne se réunit : « Refaire le scan » reste', async () => {
    version('16.7');
    await interrompu('piece');
    expect(mots()).toContain('refaites-le d’une traite');
    expect(ordre()).toEqual(['Refaire le scan', 'Continuer avec ce plan']);
  });

  it('un ancien plan attend encore : on refait, ou on le garde ; jamais trois choix', async () => {
    rendra(boite(0, 5, 4), 1);
    await act(async () => { await cmd.begin(); await cmd.stop(); });
    await appuyer('Refaire le scan');
    rendra(boite(0, 5, 4), 3, { passagesPerdus: 1, manque: 'piece' });
    await act(async () => { await cmd.stop(); });
    expect(ordre()).toEqual(['Refaire le scan', 'Garder le plan d’avant']);
    expect(mots()).toContain('refaites-le d’une traite');
  });
});

describe('le second scan ne peut rien abîmer', () => {
  const copie = () => JSON.stringify([st().walls, st().rooms, st().openings]);

  it('quitté : la même page, le même plan', async () => {
    await interrompu('piece');
    const [avant, page] = [copie(), fin()];
    await appuyer('Scanner ce qui manque');
    act(() => cmd.cancel());
    expect(st().screen).toBe('result');
    expect(fin()).toEqual(page);
    expect(copie()).toBe(avant);
    expect(mots()).toContain('Il manque une pièce');
  });

  it('un second appel, puis on quitte : la même page, le même plan', async () => {
    await interrompu('piece');
    const [avant, page] = [copie(), fin()];
    await appuyer('Scanner ce qui manque');
    act(() => (ecoutes.get('onScanInterrompu') ?? []).forEach((f) => f({ raison: 'autre' })));
    expect(st().paused).toBe(true);
    act(() => cmd.cancel());
    expect(st().screen).toBe('result');
    expect(fin()).toEqual(page);
    expect(copie()).toBe(avant);
  });

  it('un second appel, puis « Terminer » sans un mur de plus : le plan reste, la page aussi', async () => {
    await interrompu('piece');
    const [avant, page] = [copie(), fin()];
    await appuyer('Scanner ce qui manque');
    rendra([], 4);
    await act(async () => { await cmd.stop(); });
    expect(st().screen).toBe('result');
    expect(fin()).toEqual(page);
    expect(copie()).toBe(avant);
  });
});

describe('la réunion échoue encore : la pièce se pose à côté', () => {
  const DIT = 'Pièce posée à côté du plan : faites-la glisser à sa place.';
  const bord = (id: string, quel: 'min' | 'max') => {
    const ids = st().rooms.find((r) => r.id === id)!.wallIds!;
    return Math[quel](...st().walls.filter((w) => ids.includes(w.id)).flatMap((w) => [w.a.x, w.b.x]));
  };

  it('du bout à l’autre : second échec, Continuer, glisser, accrochée, « Annuler »', async () => {
    await interrompu('piece');
    await encoreRate();
    expect(st().rooms).toHaveLength(2);
    const [salon, neuve] = st().rooms.map((r) => r.id);
    expect(mots()).toContain('Une pièce à placer');
    expect(mots()).not.toContain('Votre plan est prêt');
    // Détachée à l'œil, et la page le dit.
    const ecart = bord(neuve, 'min') - bord(salon, 'max');
    expect(ecart).toBeGreaterThanOrEqual(1.5 + 0.2);
    expect(mots()).toContain(DIT);

    await appuyer('Continuer avec ce plan');
    mesurer();
    expect(plan()).toMatchObject({ editable: true, selectedRoomId: neuve });
    // Elle ne part pas toute seule.
    act(() => { jest.advanceTimersByTime(60_000); });
    expect(mots()).toContain(DIT);
    // Un autre message passe, et elle revient.
    act(() => useAstuce.getState().poser({ texte: 'Plan enregistré' }));
    act(() => { jest.advanceTimersByTime(20_000); });
    expect(mots()).toContain(DIT);

    // Un premier glissement du doigt donne l'échelle ; le second l'amène contre le plan.
    glisser(-30);
    const parPoint = (ecart - (bord(neuve, 'min') - bord(salon, 'max'))) / 30;
    expect(parPoint).toBeGreaterThan(0);
    // Pas encore accrochée : le mot reste, c'est sa croix qui dit « c'est sa place ».
    expect(mots()).toContain(DIT);
    glisser(-(ecart - 0.12) / parPoint + 30);
    expect(bord(neuve, 'min')).toBeCloseTo(bord(salon, 'max'), 3);
    expect(mots()).not.toContain(DIT);

    act(() => st().undo());
    act(() => st().undo());
    expect(bord(neuve, 'min') - bord(salon, 'max')).toBeCloseTo(ecart, 3);
    act(() => st().undo());
    expect(st().rooms.map((r) => r.id)).toEqual([salon]);
  });

  /** Le second passage a vu plusieurs pièces d'un coup : des murs en façade, un refend entre chacune. */
  const enfilade = (n: number): Trait[] => [
    [0, 0, 3 * n, 0], [3 * n, 0, 3 * n, 4], [3 * n, 4, 0, 4], [0, 4, 0, 0],
    ...Array.from({ length: n - 1 }, (_, i): Trait => [3 * (i + 1), 0, 3 * (i + 1), 4]),
  ];
  it.each([2, 3])('%i pièces posées ensemble glissent ensemble, puis chacune redevient libre', async (n) => {
    await interrompu('piece');
    await appuyer('Scanner ce qui manque');
    rendra(enfilade(n), 2);
    await act(async () => { await cmd.stop(); });
    mesurer();
    expect(st().rooms).toHaveLength(n + 1);
    expect(mots()).toContain('Pièces posées à côté du plan : faites-les glisser à leur place.');
    expect(mots()).toContain('Des pièces à placer');
    const [salon, ...neuves] = st().rooms.map((r) => r.id);
    const gauche = [...neuves].sort((a, b) => bord(a, 'min') - bord(b, 'min'));
    await appuyer('Continuer avec ce plan');
    mesurer();
    const avant = gauche.map((id) => bord(id, 'min'));
    const loin = gauche.map((id) => bord(id, 'max'));
    const ecart = avant[0] - bord(salon, 'max');

    // Un premier geste, loin du plan : elles suivent toutes, et du même pas.
    glisser(-20);
    const pas = avant[0] - bord(gauche[0], 'min');
    expect(pas).toBeGreaterThan(0);
    gauche.forEach((id, i) => expect(avant[i] - bord(id, 'min')).toBeCloseTo(pas, 3));
    expect(mots()).toContain('posées à côté');
    // Le second les accroche au plan, toujours du même pas, à une cloison de lui.
    glisser(-((ecart - 0.12) / pas) * 20 + 20);
    // (Au bord opposé : le mur de la première se prolonge, lui, jusqu'au mur commun.)
    gauche.forEach((id, i) => expect(loin[i] - bord(id, 'max')).toBeCloseTo(ecart - WALL_T, 3));
    expect(st().walls.filter((w) => st().rooms.filter((r) => r.wallIds?.includes(w.id)).length === 2)).toHaveLength(n);

    expect(mots()).not.toContain('posées à côté');

    // Accrochées, la dernière se déplace seule.
    const ids = gauche.map((id) => bord(id, 'min'));
    act(() => st().moveRoom(gauche[n - 1], 1, 0, true));
    expect(bord(gauche[n - 1], 'min')).toBeCloseTo(ids[n - 1] + 1, 3);
    expect(bord(gauche[0], 'min')).toBeCloseTo(ids[0], 3);

    for (let i = 0; i < 3; i++) act(() => st().undo());
    gauche.forEach((id, i) => expect(bord(id, 'min')).toBeCloseTo(avant[i], 3));
  });

  /** Les deux flèches du logement entier, dehors, au-delà des façades. */
  const totales = () => {
    act(() => { jest.advanceTimersByTime(600); });
    return arbre.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'cotes-totales').flatMap((n) => n.children).length;
  };
  const lecture = () => { act(() => { arbre.root.findAll((x) => x.props.accessibilityLabel === 'Terminer' && typeof x.props.onPress === 'function')[0]?.props.onPress(); }); mesurer(); };
  const croix = () => act(() => { arbre.root.findAll((x) => x.props.accessibilityLabel === 'Laisser la pièce où elle est' && typeof x.props.onPress === 'function')[0].props.onPress(); });
  const feuille = () => Buffer.from(
    buildScanPdf({ name: 'Essai', walls: st().walls, openings: st().openings, objects: [], rooms: st().rooms, particulier: true } as never, false, { metre: false }),
  ).toString('latin1');
  /** En gras, 9 points : sur la feuille, les seules cotes à l'être sont les totales. */
  const totalesImprimees = () => feuille().match(/BT \/F2 9 Tf .*\(\d+,\d\d m\) Tj/g) ?? [];

  it('pas de cote totale tant qu’elle attend : ni sur la page, ni en Lecture ; accrochée, elles reviennent', async () => {
    await interrompu('piece');
    await encoreRate();
    expect(totales()).toBe(0);
    await appuyer('Continuer avec ce plan');
    lecture();
    expect(plan().editable).toBe(false);
    expect(totales()).toBe(0);
    const neuve = st().rooms[1].id;
    act(() => st().moveRoom(neuve, -1.75, 0));
    expect(totales()).toBeGreaterThan(0);
    act(() => st().undo());
    expect(totales()).toBe(0);
  });

  it('un garage laissé à part : la croix dit « c’est sa place », cela se garde, et « Annuler » le défait', async () => {
    await interrompu('piece');
    await encoreRate();
    await appuyer('Continuer avec ce plan');
    lecture();
    const murs = st().walls;
    croix();
    expect(mots()).not.toContain(DIT);
    expect(st().walls).toBe(murs);
    expect(totales()).toBeGreaterThan(0);
    expect(feuille()).not.toContain('provisoire');

    act(() => st().undo());
    expect(mots()).toContain(DIT);
    expect(totales()).toBe(0);

    // Enregistré, puis rouvert : on n'en reparle plus ; et sans la croix, on en reparle.
    for (const ferme of [true, false]) {
      if (ferme) croix();
      const copie = JSON.parse(JSON.stringify({ id: `p${ferme}`, name: 'Plan', createdAt: 1, updatedAt: 1, schema: SCHEMA_PLAN, modelPath: null,
        walls: st().walls, openings: st().openings, objects: st().objects, rooms: st().rooms }));
      if (ferme) act(() => st().undo());
      act(() => { useAstuce.getState().quitterLePlan(); useScanStore.setState({ screen: 'home', saves: [copie] }); });
      const ici = { walls: st().walls, openings: st().openings, objects: st().objects, rooms: st().rooms };
      act(() => st().openSave(copie.id));
      mesurer();
      expect(mots().includes(DIT)).toBe(!ferme);
      act(() => useScanStore.setState({ ...ici, screen: 'result' }));
      mesurer();
    }
  });

  it('la feuille exportée dit que le plan est provisoire, sans cote totale', async () => {
    await interrompu('piece');
    await encoreRate();
    expect(feuille()).toMatch(/\(Plan provisoire : une pi.*reste .* placer\.\) Tj/);
    expect(totalesImprimees()).toEqual([]);
    act(() => st().moveRoom(st().rooms[1].id, -1.75, 0));
    expect(feuille()).not.toContain('provisoire');
    expect(totalesImprimees()).toHaveLength(2);
  });

  it('la pièce retirée : le message s’en va', async () => {
    await interrompu('piece');
    await encoreRate();
    await appuyer('Continuer avec ce plan');
    act(() => st().removeRoom(st().rooms[1].id));
    expect(mots()).not.toContain(DIT);
  });

  it('réunie pour de bon : rien de tout cela', async () => {
    await interrompu('piece');
    await appuyer('Scanner ce qui manque');
    (RoomScan.stop as jest.Mock).mockResolvedValueOnce({
      surfaces: [...boite(0, 5, 4).map((t, i) => mur(t, i, 1)), ...boite(5, 3, 4).slice(0, 3).map((t, i) => mur(t, i, 2))], objects: [], modelPath: '', passages: 2 });
    await act(async () => { await cmd.stop(); });
    mesurer();
    expect(mots()).toContain('Votre plan est prêt');
    expect(mots()).not.toContain(DIT);
    await appuyer('Continuer avec ce plan');
    mesurer();
    expect(plan().editable).toBe(false);
  });
});
