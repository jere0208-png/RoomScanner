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
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { ActionSheet, type ActionData } from '../src/components/Sheet';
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
  expect(message()!.texte).toBe('Recoin compté comme un placard.');
  annuler();
  expect(recoins()).toHaveLength(1);
  expect(st().rooms.map((r) => r.name)).toEqual(['Chambre']);
});

const normesAuto = () => {
  act(() => t!.root.findAll((n) => n.props.accessibilityLabel === 'Options du plan' && n.props.onPress)[0].props.onPress());
  const menu = t!.root.findByType(ActionSheet).props.data as ActionData;
  act(() => menu.actions.find((a) => a.label === 'Normes auto')!.onPress!());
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
  expect(message()!.texte).toBe(`${poses} appareils posés. Tout se déplace.`);
  annuler();
  expect([st().fixtures.length, st().ceiling.length]).toEqual([0, 0]);
});

it('des lampes seulement reliées : leur compte, et « Annuler » les délie', () => {
  exemple();
  monter();
  // Une première passe : plus rien à poser ensuite.
  normesAuto();
  act(() => {
    useAlerte.setState({ courante: null });
    useAstuce.setState({ courante: null, file: [] });
    useScanStore.setState({ ceiling: st().ceiling.map((c) => ({ ...c, commands: [] })) });
  });
  const avant = st().fixtures.length + st().ceiling.length;
  normesAuto();
  expect(st().fixtures.length + st().ceiling.length).toBe(avant);
  const reliees = st().ceiling.filter((c) => (c.commands ?? []).length > 0).length;
  expect(reliees).toBeGreaterThan(1);
  expect(useAlerte.getState().courante).toBeNull();
  expect(message()!.texte).toBe(`${reliees} points lumineux reliés à une commande.`);
  annuler();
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
