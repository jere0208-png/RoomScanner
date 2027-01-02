/**
 * CE QUE LE PLAN DIT ET CE QUE LA FEUILLE DIT SONT LA MÊME CHOSE — second
 * contrôle « compréhension » (31/12/2026).
 *
 * « Placer le meuble » écrivait « 3 cm (chaise) » du côté où le plan montrait
 * 1,65 m ; toucher une porte rouge n'expliquait rien ; un balcon relevé gardait
 * ses murs sans dire comment les changer. Joué par l'écran du plan, sur
 * l'appartement d'exemple.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { G, Text as SvgText } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { AstuceHote } from '../src/components/AstuceHote';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { RoomNameSheet } from '../src/screens/result/RoomNameSheet';
import { ActionSheet } from '../src/components/Sheet';
import { ecartsDuMeuble, facesDesMurs, type WallSeg } from '../src/geometry/floorplan';
import { battantsDesPortes, direDeTravers } from '../src/geometry/passage';
import { ResultScreen } from '../src/screens/ResultScreen';
import { usePremieresFois } from '../src/store/premieresFois';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';
import { tenirLesSignes } from '../src/ui/insecable';

const st = () => useScanStore.getState();
let t: TestRenderer.ReactTestRenderer;
beforeAll(() => jest.useFakeTimers());
beforeEach(() => {
  useAstuce.setState({ courante: null, file: [] });
  usePremieresFois.setState({ charge: true, vues: ['incliner', 'planGarde', 'allumer', 'accueil'] });
  act(() => {
    st().reset();
    st().ouvrirExemple();
  });
});
afterEach(() => act(() => t.unmount()));

const texte = (x: unknown): string => (Array.isArray(x) ? x.map(texte).join('') : typeof x === 'string' || typeof x === 'number' ? String(x) : '');
const mots = () => t.root.findAllByType(Text).map((n) => texte(n.props.children)).filter(Boolean);
const plan = () => t.root.findByType(FloorplanEditor).props;
const appuyer = (nom: string) => {
  const b = t.root.findAll((n) => (n.props?.accessibilityLabel === nom || n.props?.label === nom) && typeof n.props?.onPress === 'function');
  if (!b.length) throw new Error(`pas de « ${nom} »`);
  act(() => b[b.length - 1].props.onPress());
};
const ouvrir = () => {
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  const hote = t.root.findByType(FloorplanEditor).findAll((n) => typeof n.props.onLayout === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')[0];
  act(() => hote.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 640 } } }));
  act(() => jest.advanceTimersByTime(400));
  appuyer('Édition');
};
const feuille = () => t.root.findAllByType(ActionSheet).map((n) => n.props.data).find((d) => !!d);

it('« Placer le meuble » et le plan disent la même distance, pour chaque meuble', () => {
  ouvrir();
  let lues = 0;
  for (const o of st().objects.filter((x) => !x.nom)) {
    act(() => plan().onSelectObject(o.id));
    if (!plan().showObjectDims) appuyer('Mesures du meuble');
    act(() => jest.advanceTimersByTime(400));
    const auPlan = t.root.findAll((n) => n.type === G && n.props.testID === 'degagement').map((n) => texte(n.findByType(SvgText).props.children));
    if (!auPlan.length || !t.root.findAll((n) => n.props?.accessibilityLabel === 'Placer au centimètre').length) continue;
    appuyer('Placer au centimètre');
    const liste = feuille().actions.map((a: { label: string }) => a.label.split(' · ')[1]);
    for (const d of auPlan) expect([o.id, d, liste.some((l: string) => l.startsWith(`${d} `))]).toEqual([o.id, d, true]);
    lues += auPlan.length;
    act(() => t.root.findAllByType(ActionSheet).find((n) => !!n.props.data)!.props.onClose());
  }
  expect(lues).toBeGreaterThan(8);
});

/* « 60 » pour un canapé qui n'a que 21 cm : il entrait dans le mur, sans un mot ; « 900 » sortait le lit (refus « fonction », 31/12/2026). */
it('« Placer le meuble » : le canapé et le lit s’arrêtent à ce qu’ils touchent, et l’app le dit', () => {
  ouvrir();
  const place = (id: string) => {
    const { transform } = st().objects.find((o) => o.id === id)!;
    return { x: transform[12], z: transform[14] };
  };
  let dits = 0;
  for (const o of st().objects.filter((x) => /^(sofa|bed)$/.test(x.category)).slice(0, 2)) {
    act(() => plan().onSelectObject(o.id));
    if (!plan().showObjectDims) appuyer('Mesures du meuble');
    act(() => jest.advanceTimersByTime(400));
    appuyer('Placer au centimètre');
    const cotes = feuille().actions.length;
    act(() => t.root.findAllByType(ActionSheet).find((n) => !!n.props.data)!.props.onClose());
    for (let i = 0; i < cotes; i++) {
      for (const tape of ['60', '900']) {
        const depart = place(o.id);
        useAstuce.setState({ courante: null, file: [] });
        appuyer('Placer au centimètre');
        act(() => feuille().actions[i].onPress());
        act(() => t.root.findAll((n) => typeof n.props?.data?.onSubmit === 'function')[0].props.data.onSubmit(tape));
        const ici = `${o.id} côté ${i} à ${tape}`;
        if (useAstuce.getState().courante) {
          expect(texte(useAstuce.getState().courante!.texte)).toMatch(/^Pas la place\u00a0: (\d+ cm|\d,\d\d m) au (plus|moins)\.$/);
          dits += 1;
        } else if (tape === '900') throw new Error(`${ici} : rien n’est dit`);
        if (place(o.id).x !== depart.x || place(o.id).z !== depart.z) act(() => st().undo());
        expect(place(o.id)).toEqual(depart);
      }
    }
  }
  expect(dits).toBeGreaterThan(7);
});

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25,
});
const meuble = (id: string, category: string, x: number, z: number, w: number, d: number, h: number, bas = 0) =>
  ({ id, category, width: w, depth: d, height: h, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, bas + h / 2, z, 1] }) as never;

it('la mesure s’arrête au premier obstacle : ni la chaise de la table, ni le tapis, ni le meuble haut', () => {
  act(() => { t = TestRenderer.create(<Text>rien</Text>); });
  const murs = [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('o', 0, 4, 0, 0)];
  const table = meuble('table', 'table', 2.5, 2, 1.6, 0.9, 0.75);
  const aDroite = (autres: never[]) => {
    const e = ecartsDuMeuble(table, [table, ...autres], undefined, murs, facesDesMurs(murs), (o) => o.id).find((x) => x.dir.x > 0.5)!;
    return [Math.round(e.ecart! * 100), e.vers];
  };
  const mur170 = aDroite([]);
  expect(mur170).toEqual([170, undefined]);
  expect(aDroite([meuble('chaise', 'chair', 3.5, 2, 0.45, 0.45, 0.9)])).toEqual(mur170);
  expect(aDroite([meuble('tapis', 'storage', 4, 2, 1, 1, 0.02)])).toEqual(mur170);
  expect(aDroite([meuble('haut', 'storage', 4.7, 2, 0.4, 0.8, 0.7, 1.5)])).toEqual(mur170);
  // Un vrai obstacle, lui, compte : on ne cote pas à travers un canapé.
  expect(aDroite([meuble('canape', 'sofa', 4.2, 2, 0.9, 2, 0.8)])).toEqual([45, 'canape']);
});

it('« Cotes du meuble » : la hauteur se dit « Du sol »', () => {
  ouvrir();
  act(() => plan().onSelectObject(st().objects.find((o) => o.category === 'table')!.id));
  appuyer('Mesures du meuble');
  expect(mots()).toContain('Du sol');
  expect(mots()).not.toContain('Pose');
  expect(mots().filter((m) => /maintenir/.test(m))).toHaveLength(1);
});

it('un message ne commence jamais une ligne par « : » ou « ? »', () => {
  act(() => { t = TestRenderer.create(<AstuceHote />); });
  act(() => useAstuce.getState().poser({ texte: 'Pièce posée à côté du plan. En Édition : touchez, puis glissez.' }));
  // C'est tout le texte de l'app qui suit la règle, plus ce seul message (voir `components/Texte`, neutralisé au banc).
  expect(tenirLesSignes(mots()[0])).toBe('Pièce posée à côté du plan. En Édition\u00a0: touchez, puis\u00a0glissez.');
});

describe('un balcon entouré de murs', () => {
  const phrase = 'Un garde-corps ? Touchez le mur, puis\u00a0Nature.';
  const nommer = (id: string, nom: string) => {
    act(() => plan().onEditRoomName(id));
    if (feuille()) appuyerDansLaFeuille('Renommer');
    act(() => t.root.findByType(RoomNameSheet).props.onChoose(nom));
  };
  const appuyerDansLaFeuille = (mot: string) => act(() => feuille().actions.find((a: { label: string }) => a.label === mot).onPress());
  it('le nom donné, on dit une seule fois où le changer', () => {
    ouvrir();
    const [a, b, c] = st().rooms.map((r) => r.id);
    // Relevés au scan : leurs murs ne changent pas tout seuls.
    act(() => useScanStore.setState((s) => ({ walls: s.walls.map((w, i) => ({ ...w, nature: 'porteur' as const, natureDevinee: undefined, i })) })));
    nommer(a, 'Buanderie');
    expect(useAstuce.getState().courante?.texte).not.toBe(phrase);
    nommer(b, 'Balcon');
    expect(useAstuce.getState().courante?.texte).toBe(phrase);
    act(() => useAstuce.setState({ courante: null, file: [] }));
    nommer(c, 'Terrasse');
    expect(useAstuce.getState().courante).toBeNull();
  });
});

it('toucher une porte rouge dit quel meuble la gêne ; une porte libre ne dit rien', () => {
  const o = st().openings.find((x) => x.type === 'door')!;
  const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
  act(() => {
    useScanStore.setState({ objects: [{ ...(meuble('gros', 'storage', m.x, m.z, 1.2, 1.2, 1) as object), nom: 'Mon coffre' }] as never });
  });
  ouvrir();
  act(() => plan().onSelectOpening(o.id));
  const ligne = t.root.findAllByType(Text).find((n) => /^Gênée/.test(texte(n.props.children)))!;
  expect(texte(ligne.props.children)).toBe('Gênée par un meuble\u00a0: mon coffre');
  expect(StyleSheet.flatten(ligne.props.style).color).toBeTruthy();
  act(() => useScanStore.setState({ objects: [] }));
  expect(mots().some((x) => /^Gênée/.test(x))).toBe(false);
});

/*
  VOTE 59 — la porte retournée restait rouge : le canapé dépassait derrière
  elle, là où elle ne bat plus. Chacun rougit pour lui.
*/
it('porte libre de battre, canapé devant : c’est lui qui rougit, et la phrase le nomme', () => {
  const o = st().openings.find((x) => x.type === 'door' && !x.placard)!;
  const [b] = battantsDesPortes([o], st().walls, st().rooms);
  const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
  const vers = { x: (b.ouvert.x - b.pivot.x) / b.r, z: (b.ouvert.z - b.pivot.z) / b.r };
  const poser = (cote: number) => act(() => useScanStore.setState({ objects: [meuble('gros', 'sofa', m.x + vers.x * 0.5 * cote, m.z + vers.z * 0.5 * cote, 0.6, 0.6, 0.8)] as never }));
  const rouge = () => plan().portesBloquees.has(o.id);
  const teinte = () => t.root.findAll((n) => n.props?.testID === 'travers-gros').length > 0;
  ouvrir();
  act(() => plan().onSelectOpening(o.id));
  poser(-1);
  expect([rouge(), teinte()]).toEqual([false, true]);
  expect(mots()).toContain('Le canapé 2 places dépasse devant la porte');
  act(() => plan().onSelectObject('gros'));
  expect(mots().some((x) => /^Dépasse devant la porte/.test(x))).toBe(true);
  act(() => plan().onSelectOpening(o.id));
  // Retournée vers lui, c'est le battant qui heurte : rien ne change.
  act(() => st().flipBattant(o.id, 'sens'));
  expect([rouge(), teinte()]).toEqual([true, false]);
  expect(mots()).toContain('Gênée par un meuble\u00a0: canapé 2\u00a0places');
});

it('la phrase accorde le meuble, un nom tapé à la main reste comme il est', () => {
  expect(['lit', 'armoire', 'rideaux', 'mon coffre', 'table basse'].map((n) => direDeTravers([n]))).toEqual([
    'Le lit dépasse devant la porte',
    'L’armoire dépasse devant la porte',
    'Les rideaux dépassent devant la porte',
    'Mon coffre dépasse devant la porte',
    'La table basse dépasse devant la porte',
  ]);
  expect(direDeTravers(['lit', 'chaise'])).toBe('2 meubles dépassent devant la porte');
});
