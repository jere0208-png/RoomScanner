/**
 * AU TRACÉ, CHAQUE MUR POSÉ GARDE SA LONGUEUR — choix n° 22, tranché.
 *
 * La longueur ne se lisait qu'au-dessus de la loupe, le temps du geste : le mur
 * suivant commencé, on ne savait plus ce que faisait le précédent. Chaque mur
 * posé la porte maintenant, en petit, comme une cote du plan : sans plaque, du
 * côté dehors, de nu à nu. Elle se tait quand le mur est trop court pour elle,
 * ou sous le doigt et sa loupe — et le doigt la traverse : tout l'écran pose
 * des coins.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import { Circle, Rect, Text as SvgText } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import type { Pt } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';
import { CORPS_DES_COTES } from '../src/ui/feuilleDuPlan';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const st = () => useScanStore.getState();
type Px = [number, number];
let arbre: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => arbre.unmount()));

const boutons = (nom: string) =>
  arbre.root.findAll((n) => n.props?.accessibilityLabel === nom && typeof n.props.onPress === 'function');
const presser = (nom: string) => act(() => boutons(nom)[0].props.onPress());
const mettreEnPage = () =>
  act(() => {
    for (const n of arbre.root.findAllByType(View))
      if (typeof n.props.onLayout === 'function')
        n.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: n.props.testID === 'carte-du-trace' ? 200 : 844 } } });
  });
/** L'écran du plan, l'outil en main ; `piece` : sur un séjour de 5 × 4 déjà là. */
const ouvrir = (piece = false) => {
  act(() => {
    useAccountStore.setState({ plansUtilises: 0, pro: true, bonusEssais: 0 });
    st().reset();
    st().commencerAuClavier();
    if (piece) st().poserLeTrace([{ x: 0, z: 0 }, { x: 5, z: 0 }, { x: 5, z: 4 }, { x: 0, z: 4 }], { ferme: true });
    useScanStore.setState({ traceEnCours: { coins: [], accroches: [], aimant: true, epaisseur: 0.14 } });
    arbre = TestRenderer.create(<ResultScreen />);
  });
  mettreEnPage();
};
const zone = () => arbre.root.findAllByType(Rect).find((n) => n.props.accessibilityLabel === 'Tracer un mur')!;
const cadre = () =>
  arbre.root.findAllByType(View).find((n) => typeof n.props.onTouchStart === 'function' && typeof n.props.onLayout === 'function')!;
const calque = () => arbre.root.find((n) => typeof n.props?.versCadre === 'function' && !!n.props?.mapping);
const px = (p: Pt): Px => {
  const q = calque().props.mapping.toPx(p);
  return [q.x, q.y];
};
const evt = ([x, y]: Px, doigts = 1) => ({
  nativeEvent: { pageX: x, pageY: y, locationX: x, locationY: y, touches: Array.from({ length: doigts }, (_, i) => ({ identifier: i, pageX: x, pageY: y })) },
});
const poserLeDoigt = (p: Px) => {
  act(() => zone().props.onPressIn(evt(p)));
  act(() => cadre().props.onTouchStart(evt(p)));
};
/** Comme sur l'iPhone : l'évènement d'un glissé est VIDÉ sitôt traité (voir `placeDuDoigt`). */
const glisserVers = (p: Px, doigts = 1) =>
  act(() => {
    const e: { nativeEvent: ReturnType<typeof evt>['nativeEvent'] | null } = evt(p, doigts);
    zone().props.onResponderMove(e);
    e.nativeEvent = null;
  });
/** Le doigt suit `chemin`, puis se lève. */
const doigt = (...chemin: Px[]) => {
  poserLeDoigt(chemin[0]);
  for (let i = 1; i < chemin.length; i++)
    for (let k = 1; k <= 5; k++)
      glisserVers([chemin[i - 1][0] + ((chemin[i][0] - chemin[i - 1][0]) * k) / 5, chemin[i - 1][1] + ((chemin[i][1] - chemin[i - 1][1]) * k) / 5]);
  act(() => zone().props.onPressOut(evt(chemin[chemin.length - 1])));
};
const coins = () => st().traceEnCours?.coins ?? [];
/** Les longueurs écrites le long des murs posés. */
const cotes = () => arbre.root.findAllByType(SvgText).filter((n) => n.props.testID === 'cote-du-trace');
const lues = () => cotes().map((n) => [n.props.children].flat().join(''));
const place = (n: TestRenderer.ReactTestInstance): Px => [n.props.x, n.props.y - n.props.fontSize * 0.36];
const enMetres = (v: number) => `${v.toFixed(2).replace('.', ',')} m`;
const cote = (i: number) => enMetres(Math.hypot(coins()[i + 1].x - coins()[i].x, coins()[i + 1].z - coins()[i].z));
/** Trois murs d'une pièce, posés à l'appui : haut, droite, bas. */
const troisMurs = () => {
  doigt([100, 300]);
  doigt([280, 300]);
  doigt([280, 480]);
  doigt([100, 480]);
  expect(coins()).toHaveLength(4);
};

describe('sur une feuille blanche', () => {
  beforeEach(() => ouvrir());

  it('chaque mur posé garde sa longueur, petite comme une cote du plan', () => {
    doigt([100, 300], [280, 300]);
    expect(lues()).toEqual([cote(0)]);
    doigt([280, 300], [280, 480]);
    expect(lues()).toEqual([cote(0), cote(1)]);
    for (const n of cotes()) expect(n.props.fontSize).toBe(CORPS_DES_COTES.mur);
  });

  it('dehors : au-dessus du mur du haut, à droite de celui de droite, sous celui du bas', () => {
    troisMurs();
    const [haut, droite, bas] = cotes().map(place);
    expect(haut[1]).toBeLessThan(298);
    expect(haut[0]).toBeCloseTo(190, -1);
    expect(droite[0]).toBeGreaterThan(284);
    expect(droite[1]).toBeCloseTo(390, -1);
    expect(bas[1]).toBeGreaterThan(484);
  });

  it('le même tour tracé dans l’autre sens : dehors encore', () => {
    doigt([100, 480]);
    doigt([280, 480]);
    doigt([280, 300]);
    doigt([100, 300]);
    const [bas, droite, haut] = cotes().map(place);
    expect([bas[1] > 484, droite[0] > 284, haut[1] < 298]).toEqual([true, true, true]);
  });

  it('jamais à l’envers : le mur tiré de droite à gauche se lit comme l’autre', () => {
    doigt([280, 300], [100, 300]);
    const r = /rotate\((-?[\d.]+)/.exec(String(cotes()[0].props.transform));
    expect(Math.abs(Number(r?.[1] ?? 0))).toBeLessThan(91);
  });

  it('muette quand le mur est trop court pour elle', () => {
    doigt([100, 300], [280, 300]);
    doigt([280, 300], [280, 322]);
    expect(coins()).toHaveLength(3);
    expect(lues()).toEqual([cote(0)]);
  });

  it('sans plaque : elle n’a que ses lettres', () => {
    troisMurs();
    expect(cotes()).toHaveLength(3);
    // La seule surface de la couche est celle qui prend le doigt, et elle est transparente.
    expect(cotes()[0].parent!.findAllByType(Rect).map((r) => r.props.fill)).toEqual(['transparent']);
  });

  it('« Annuler » l’emporte avec son mur', () => {
    troisMurs();
    presser('Annuler');
    expect(lues()).toEqual([cote(0), cote(1)]);
  });
});

describe('sous le doigt', () => {
  beforeEach(() => ouvrir());

  it('elle se tait sous le doigt, et revient quand il s’en va', () => {
    troisMurs();
    const avant = lues();
    const [x, y] = place(cotes()[0]);
    poserLeDoigt([x, y]);
    expect(lues()).toEqual(avant.slice(1));
    // Un second doigt : le geste est au plan, rien ne se pose, tout se relit.
    glisserVers([x + 2, y], 2);
    act(() => zone().props.onResponderTerminate());
    expect(lues()).toEqual(avant);
  });

  it('elle se tait sous la loupe', () => {
    troisMurs();
    // Le mur qu'on tire du dernier coin : la loupe couvre un bout du plan.
    poserLeDoigt([100, 480]);
    glisserVers([150, 400]);
    glisserVers([190, 390]);
    const ronds = arbre.root.findAllByType(Circle).filter((n) => n.props.r === 46);
    expect(ronds.length).toBeGreaterThan(0);
    const { cx, cy } = ronds[0].props;
    for (const n of cotes()) expect(Math.hypot(place(n)[0] - cx, place(n)[1] - cy)).toBeGreaterThan(46);
    act(() => zone().props.onResponderTerminate());
  });

  it('elle n’attrape jamais le doigt : un appui dessus va au tracé', () => {
    troisMurs();
    for (const n of cotes()) {
      for (let p: TestRenderer.ReactTestInstance | null = n; p && p !== calque(); p = p.parent)
        expect([p.props.onPress, p.props.onPressIn, p.props.onStartShouldSetResponder]).toEqual([undefined, undefined, undefined]);
    }
    // La zone qui pose les coins se peint après : elle passe devant.
    const rang = (n: TestRenderer.ReactTestInstance) => calque().findAll(() => true).indexOf(n);
    for (const n of cotes()) expect(rang(n)).toBeLessThan(rang(zone()));
    // À onze points de son mur, l'appui va jusqu'à lui : le tracé est fini, et se pose.
    doigt(place(cotes()[1]));
    expect(coins()).toHaveLength(0);
    expect(st().walls.length).toBeGreaterThanOrEqual(4);
  });
});

describe('sur un plan déjà là', () => {
  beforeEach(() => ouvrir(true));

  it('de nu à nu : partie d’un mur, la cloison se compte depuis sa face, comme à la loupe', () => {
    doigt(px({ x: 2, z: 0 }), px({ x: 2, z: 2 }));
    expect(coins()).toHaveLength(2);
    const axe = Math.hypot(coins()[1].x - coins()[0].x, coins()[1].z - coins()[0].z);
    expect(lues()).toHaveLength(1);
    const lue = Number(lues()[0].replace(',', '.').replace(' m', ''));
    // Les murs tracés se cotent au nu : la moitié de quatorze centimètres en moins.
    expect(lue).toBeCloseTo(axe - 0.07, 1);
    expect(lue).toBeLessThan(axe - 0.03);
  });
});
