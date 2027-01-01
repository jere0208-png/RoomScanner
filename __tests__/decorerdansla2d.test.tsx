/**
 * « DÉCORER », OUVERT DEPUIS LE PLAN, REND LE PLAN — choix n° 8, tranché.
 *
 * Le bouton faisait basculer l'écran en 3D sous la feuille : on venait du plan,
 * on la fermait, et l'on se retrouvait devant la maquette. Le plan reste
 * maintenant dessous — il est là avant que la feuille descende. Depuis la 3D
 * ou l'accueil, on reste en 3D comme avant.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { DecorSheet } from '../src/components/DecorSheet';
import { EclairageSheet } from '../src/components/EclairageSheet';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { catalogItem } from '../src/geometry/catalogue';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';
import { Toolbar3D } from '../src/screens/result/ResultToolbar';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let t: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => t.unmount()));

const st = () => useScanStore.getState();
const passer = (ms: number) => act(() => jest.advanceTimersByTime(ms));
const monter = (plus: object = {}) => {
  act(() => {
    useUsage.setState({ modeElec: false });
    st().reset();
    st().ouvrirExemple();
    useScanStore.setState(plus as never);
  });
  act(() => {
    t = TestRenderer.create(<ResultScreen />);
  });
  passer(50);
};
const appuyer = (nom: string, ou: TestRenderer.ReactTestInstance = t.root) => {
  const b = ou.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function')[0];
  expect([nom, !!b]).toEqual([nom, true]);
  act(() => b.props.onPress());
};
const feuille = () => t.root.findByType(DecorSheet);
/** Ce qu'on a sous les yeux : `true` pour le plan, seul ; la barre de la 3D dit le contraire. */
const surLePlan = () => t.root.findAllByType(FloorplanEditor).length === 1 && t.root.findAllByType(Toolbar3D).length === 0;
const piece = (nom: string) => st().rooms.find((r) => r.name === nom)!;

const ouvrirDuPlan = () => {
  monter();
  expect(surLePlan()).toBe(true);
  appuyer('Décorer');
  passer(1500);
  expect(feuille().props.visible).toBe(true);
};

it('le plan est sous la feuille avant qu’elle descende, et encore là après', () => {
  ouvrirDuPlan();
  expect(surLePlan()).toBe(true);
  act(() => feuille().props.onClose());
  passer(1500);
  expect([feuille().props.visible, surLePlan()]).toEqual([false, true]);
});

it('peindre, puis « Annuler » dans la feuille : le plan ne bouge pas', () => {
  ouvrirDuPlan();
  const avant = JSON.stringify(st().rooms);
  act(() => st().setPeintureDesPieces([piece('Chambre').id], 'sauge'));
  expect(JSON.stringify(st().rooms)).not.toBe(avant);
  act(() => st().undo());
  expect(JSON.stringify(st().rooms)).toBe(avant);
  act(() => feuille().props.onClose());
  passer(1500);
  expect(surLePlan()).toBe(true);
});

it('« Lampes » : l’éclairage, le retour à « Décorer », la fermeture, toujours sur le plan', () => {
  ouvrirDuPlan();
  act(() => feuille().props.onEclairer(piece('Chambre').id));
  passer(600);
  const eclairage = () => t.root.findByType(EclairageSheet);
  expect([feuille().props.visible, eclairage().props.roomId]).toEqual([false, piece('Chambre').id]);
  act(() => eclairage().props.onClose());
  passer(600);
  expect([feuille().props.visible, surLePlan()]).toEqual([true, true]);
  act(() => feuille().props.onClose());
  passer(1500);
  expect(surLePlan()).toBe(true);
});

it('« Meubler » : le catalogue s’ouvre, le meuble se pose dans la pièce, sur le plan', () => {
  ouvrirDuPlan();
  act(() => feuille().props.onMeubler(piece('Bureau').id));
  passer(600);
  const catalogue = () => t.root.findByType(FurnitureSheet).props;
  expect([catalogue().visible, surLePlan()]).toEqual([true, true]);
  act(() => catalogue().onPick(catalogItem('commode')!));
  expect(st().objects.at(-1)!.roomId).toBe(piece('Bureau').id);
  expect(surLePlan()).toBe(true);
});

it('depuis la 3D, on reste en 3D', () => {
  monter();
  appuyer('3D');
  passer(3000);
  expect(t.root.findAllByType(Toolbar3D)).toHaveLength(1);
  act(() => t.root.findByType(Toolbar3D).props.onDecorer());
  passer(600);
  act(() => feuille().props.onClose());
  passer(1500);
  expect(t.root.findAllByType(Toolbar3D)).toHaveLength(1);
});

it('depuis l’accueil, la 3D est dessous comme avant', () => {
  monter({ gesteDOuverture: 'decorer' });
  passer(1500);
  expect([feuille().props.visible, t.root.findAllByType(Toolbar3D).length]).toEqual([true, 1]);
  act(() => feuille().props.onClose());
  passer(1500);
  expect(t.root.findAllByType(Toolbar3D)).toHaveLength(1);
});
