/**
 * ON LE FAIT, ON LE DIT, ÇA S'ANNULE — le patron trouvait ces fenêtres
 * « intempestives » : un recoin noir touché, « Normes auto », « Refaire un
 * scan ». Aucune n'arrête plus rien, et rien ne se perd.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { ControlePastille } from '../src/components/ControlePastille';
import { DiagnosticSheet } from '../src/components/DiagnosticSheet';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { ActionSheet, type ActionData } from '../src/components/Sheet';
import { COMMANDES_MURALES } from '../src/geometry/electrical';
import { massifsTechniques, murNeufCote, posesDeMur, posesEnT } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { useAlerte } from '../src/ui/alerte';
import { useAstuce } from '../src/ui/astuce';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const st = () => useScanStore.getState();
let t: TestRenderer.ReactTestRenderer | null = null;
const monter = () => {
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => jest.advanceTimersByTime(500));
  act(() => {
    useAlerte.setState({ courante: null });
    useAstuce.setState({ courante: null, file: [] });
  });
};
afterEach(() => {
  act(() => t?.unmount());
  t = null;
  act(() => {
    useAlerte.setState({ courante: null });
    useAstuce.setState({ courante: null, file: [] });
    useUsage.setState({ modeElec: false });
    st().reset();
  });
});
const message = () => useAstuce.getState().courante;
const annuler = () => {
  expect(message()!.action!.label).toBe('Annuler');
  act(() => message()!.action!.faire());
};

it('un recoin noir touché devient un placard, et « Annuler » le rend', () => {
  const poserMur = (pose: Parameters<typeof murNeufCote>[1], saisie: Parameters<typeof murNeufCote>[2]) => {
    const seg = murNeufCote(st().walls, pose, saisie)!;
    return st().addWallBetween(seg.a, seg.b, { epaisseur: saisie.epaisseur, depuis: pose.wallId })!;
  };
  act(() => {
    st().commencerAuClavier();
    st().arreterPiece(st().addRoomLibre(3.4, 3.0, 'Chambre', { auNu: true })!);
    // 0,60 × 1,20 dans l'angle, fermé sans porte (voir « le placard de Karim »).
    const gauche = st().walls.find((w) => w.a.x === 0 && w.b.x === 0)!;
    const pose = posesEnT(gauche).find((p) => p.b.x > p.a.x)!;
    const t1 = poserMur(pose, { longueur: 1.2, epaisseur: 0.07, depuis: 0.6, depuisB: gauche.b.z < gauche.a.z });
    const T = st().walls.find((w) => w.id === t1)!;
    const versHaut = posesDeMur(st().walls, 1)
      .filter((p) => Math.hypot(p.a.x - T.b.x, p.a.z - T.b.z) < 1e-6)
      .find((p) => p.b.z < p.a.z - 0.5)!;
    poserMur(versHaut, { longueur: 0.6, epaisseur: 0.07 });
    useScanStore.setState({ screen: 'result' });
  });
  const recoins = () => massifsTechniques(st().walls, st().openings, st().rooms);
  const [recoin] = recoins();
  const at = { x: recoin.reduce((s, p) => s + p.x, 0) / recoin.length, z: recoin.reduce((s, p) => s + p.z, 0) / recoin.length };
  monter();
  act(() => t!.root.findByType(FloorplanEditor).props.onRecoin(at));
  expect(useAlerte.getState().courante).toBeNull();
  expect(recoins()).toHaveLength(0);
  expect(message()!.texte).toBe('Placard ajouté.');
  annuler();
  expect(recoins()).toHaveLength(1);
  expect(st().rooms.map((r) => r.name)).toEqual(['Chambre']);
});

const normesAuto = () => {
  act(() => t!.root.findAll((n) => n.props.accessibilityLabel === 'Options du plan' && n.props.onPress)[0].props.onPress());
  const menu = t!.root.findByType(ActionSheet).props.data as ActionData;
  act(() => menu.actions.find((a) => a.label === 'Tout poser automatiquement')!.onPress!());
};
const exemple = () =>
  act(() => {
    useUsage.setState({ modeElec: true });
    st().ouvrirExemple();
    useScanStore.setState({ screen: 'result' });
  });

it('« Normes auto » pose, le dit en une ligne, et tout s’annule d’un coup', () => {
  exemple();
  act(() => useScanStore.setState({ fixtures: [], ceiling: [] }));
  monter();
  normesAuto();
  const poses = st().fixtures.length + st().ceiling.length;
  expect(poses).toBeGreaterThan(10);
  expect(useAlerte.getState().courante).toBeNull();
  expect(message()!.texte).toBe(`${poses} appareils posés. Déplacez-les si besoin.`);
  annuler();
  expect([st().fixtures.length, st().ceiling.length]).toEqual([0, 0]);
});

/*
  VOTE 60 — huit réglages un par un, et le geste qui fait tout dans « … ». Il
  est en tête de la feuille du bouclier, tant qu'il reste quelque chose à poser.
*/
describe('« Tout poser automatiquement », en tête du bouclier', () => {
  const feuille = () => t!.root.findByType(DiagnosticSheet);
  const bouton = () => feuille().findAll((n) => n.props?.accessibilityLabel === 'Tout poser automatiquement' && typeof n.props.onPress === 'function' && n.props.accessibilityRole === 'button')[0];
  const ouvrirLeBouclier = () => act(() => t!.root.findByType(ControlePastille).props.onPress());

  it('garde l’existant, ferme la feuille, le dit, et un seul « Annuler » reprend tout', () => {
    exemple();
    act(() => useScanStore.setState({ fixtures: st().fixtures.slice(0, 4), ceiling: [] }));
    const avant = st().fixtures.map((f) => f.id);
    monter();
    ouvrirLeBouclier();
    act(() => bouton().props.onPress());
    act(() => jest.advanceTimersByTime(600));
    expect(feuille().props.visible).toBe(false);
    expect(st().fixtures.length).toBeGreaterThan(avant.length + 5);
    expect(st().fixtures.map((f) => f.id)).toEqual(expect.arrayContaining(avant));
    expect(message()!.texte).toMatch(/^\d+ appareils posés\. /);
    // Tout est posé : plus de bouton, et rien qui promette ce qu'il ne fera pas.
    ouvrirLeBouclier();
    expect(bouton()).toBeUndefined();
    annuler();
    expect(st().fixtures.map((f) => f.id)).toEqual(avant);
  });

  it('rien ne manque, ou hors du mode Électricité : pas de bouton', () => {
    exemple();
    monter();
    normesAuto();
    if (t!.root.findAllByType(ControlePastille).length) ouvrirLeBouclier();
    expect(bouton()).toBeUndefined();
    act(() => useUsage.setState({ modeElec: false }));
    act(() => useScanStore.setState({ fixtures: [] }));
    expect(bouton()).toBeUndefined();
  });
});

it('les lampes qui attendaient se relient à l’interrupteur posé, et « Annuler » défait les deux', () => {
  exemple();
  act(() => useScanStore.setState({
    fixtures: st().fixtures.filter((f) => !COMMANDES_MURALES.includes(f.kind)),
    ceiling: st().ceiling.map((c) => ({ ...c, commands: [] })),
  }));
  const avant = st().fixtures.map((f) => f.id);
  expect(st().ceiling.length).toBeGreaterThan(1);
  monter();
  normesAuto();
  expect(st().ceiling.some((c) => (c.commands ?? []).length > 0)).toBe(true);
  expect(useAlerte.getState().courante).toBeNull();
  expect(message()!.texte).toMatch(/^\d+ appareils? posés?\. Déplacez-les? si besoin\.$/);
  annuler();
  expect(st().fixtures.map((f) => f.id)).toEqual(avant);
  expect(st().ceiling.every((c) => (c.commands ?? []).length === 0)).toBe(true);
});

it('« Refaire un scan » ne demande rien : le plan enregistré reste entier dans « Mes plans »', async () => {
  act(() => {
    st().commencerAuClavier();
    st().arreterPiece(st().addRoomLibre(3.4, 3.0, 'Chambre', { auNu: true })!);
    st().commitCurrent();
  });
  const id = st().currentSaveId!;
  const murs = st().saves.find((x) => x.id === id)!.walls!.length;
  expect(murs).toBeGreaterThan(3);
  // Tout retiré : c'est la seule page qui porte ce bouton.
  act(() => useScanStore.setState({ screen: 'result', supported: true, planVierge: false, walls: [], rooms: [], dirty: true }));
  monter();
  await act(async () => {
    t!.root.findAll((n) => n.props.accessibilityLabel === 'Refaire un scan' && typeof n.props.onPress === 'function')[0].props.onPress();
  });
  expect(useAlerte.getState().courante).toBeNull();
  expect(['scan', 'camera']).toContain(st().screen);
  expect(st().saves.find((x) => x.id === id)!.walls).toHaveLength(murs);
});
