/**
 * LES AIDES DU MENU « … » SE LISENT EN ENTIER.
 *
 * Une aide tient UNE ligne (voir `ActionSheet`) ; à 375 points de large, elle
 * a 262 points. Une douzaine la dépassaient — « Aux cotes du mètre. En T : touchez
 * un mur, puis « Cl… » — et perdaient justement leur consigne. Mesuré au
 * banc : quarante-cinq signes passent toujours, quarante-six pas toujours.
 */
jest.mock('react-native-room-scan', () => ({
  RoomScan: { isSupported: jest.fn(async () => true), viewModel: jest.fn(async () => false) },
  scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  laserEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  RoomScanView: 'RoomScanView',
  RoomScanCanvas: 'RoomScanCanvas',
  RoomScanVisite: 'RoomScanVisite',
  poserCameraDeVisite: jest.fn(() => true),
  poserOrbiteDeMaquette: jest.fn(() => true),
  poserLeveeDeMaquette: jest.fn(() => true),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { ActionSheet } from '../src/components/Sheet';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const UNE_LIGNE = 45;
type Action = { label: string; hint?: string; onPress: () => void };

const montrer = async (etat: object, modeElec: boolean) => {
  act(() => {
    useUsage.setState({ modeElec });
    useScanStore.getState().ouvrirExemple();
    useScanStore.setState(etat);
  });
  let t!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    t = TestRenderer.create(<ResultScreen />);
  });
  const feuille = () => t.root.findAllByType(ActionSheet).map((n) => n.props.data).find((d) => !!d) as { actions: Action[] };
  const ouvrir = () =>
    act(() => t.root.findAll((n) => n.props.accessibilityLabel === 'Options du plan' && typeof n.props.onPress === 'function')[0].props.onPress());
  ouvrir();
  const vues = [...feuille().actions];
  for (const nom of ['Ajouter une pièce', 'Ajouter un niveau']) {
    ouvrir();
    act(() => feuille().actions.find((a) => a.label === nom)!.onPress());
    vues.push(...(feuille()?.actions ?? []));
  }
  act(() => t.unmount());
  return vues;
};
const tropLongues = (vues: Action[]) => vues.filter((a) => (a.hint ?? '').length > UNE_LIGNE).map((a) => a.hint);

it('au plan d’un particulier, et dans les deux sous-menus', async () => {
  const vues = await montrer({}, false);
  // Les sous-menus sont bien là, avec le scan : sans quoi rien n'est prouvé.
  expect(vues.map((a) => a.label)).toEqual(expect.arrayContaining(['Scanner une autre pièce', 'Scanner un étage', 'Dessiner un sous-sol']));
  expect(tropLongues(vues)).toEqual([]);
});

it('en mode électricité, tableau vide ou relevé', async () => {
  expect(tropLongues(await montrer({ existant: null }, true))).toEqual([]);
  const departs = Array.from({ length: 12 }, (_, i) => ({ id: `d${i}`, organe: 'disjoncteur', calibre: 16, rangee: 0 }));
  const vues = await montrer({ existant: { rangees: 1, parRangee: 13, departs } }, true);
  expect(vues.find((a) => a.label === 'Relever le tableau existant')!.hint).toMatch(/^12 /);
  expect(tropLongues(vues)).toEqual([]);
});
