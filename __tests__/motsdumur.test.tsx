/**
 * LA FICHE DU MUR SE LIT SANS CONNAÎTRE LE MÉTIER — trois lecteurs neufs devant
 * l'image (31/12) : « Nature » et « Décaler » ne disaient rien à aucun des
 * trois. L'un a donné le bon mot de lui-même : « type de mur ? ». L'autre
 * hésitait : « je ne sais pas si ça déplace le mur ou la pièce ».
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { ActionSheet } from '../src/components/Sheet';
import { StripBar, type StripAction } from '../src/components/StripBar';
import type { WallSeg } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { libelleDuGeste } from '../src/store/libelleDuGeste';
import { ICONE_EPAISSEUR } from '../src/ui/iconesOuvertures';
import { FONDU, pagesDeGestes } from '../src/ui/pagesDeGestes';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let t: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => t.unmount()));

const mur = (id: string, ax: number, az: number, bx: number, bz: number, plus: Partial<WallSeg> = {}): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...plus,
});
const choisirUnMur = (plus: Partial<WallSeg> = {}, modeElec = false): StripAction[] => {
  act(() => {
    useUsage.setState({ modeElec });
    useScanStore.getState().reset();
    useScanStore.setState({
      screen: 'result', scanName: 'Studio', openings: [], objects: [],
      walls: [mur('n', 0, 0, 4, 0, plus), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0)],
      rooms: [{ id: 'p', name: 'Salon', floor: null, wallIds: ['n', 'e', 's', 'o'] }],
    } as never);
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => jest.advanceTimersByTime(300));
  act(() => t.root.findAll((n) => n.props.accessibilityLabel === 'Édition' && typeof n.props.onPress === 'function').pop()!.props.onPress());
  act(() => t.root.findByType(FloorplanEditor).props.onSelectWall('n'));
  return t.root.findAllByType(StripBar).pop()!.props.actions;
};
const ecrits = (actions: StripAction[]) => actions.map((a) => a.mot ?? a.label);
const menu = () => t.root.findAllByType(ActionSheet).map((n) => n.props.data).find((d) => !!d);

it.each([
  ['un mur', {}, false],
  ['un garde-corps', { nature: 'gardecorps' }, false],
  ['un mur, mode Électricité', {}, true],
] as [string, Partial<WallSeg>, boolean][])('%s : « Type » et « Bouger », plus « Nature » ni « Décaler »', (_nom, plus, elec) => {
  const mots = ecrits(choisirUnMur(plus, elec));
  expect(mots).toEqual(expect.arrayContaining(['Type', 'Bouger']));
  expect(mots).not.toContain('Nature');
  expect(mots).not.toContain('Décaler');
});

it('ce que VoiceOver dit commence par ce qui est écrit : « Toucher Type » marche à la voix', () => {
  for (const a of choisirUnMur()) expect(a.label.startsWith((a.mot ?? a.label).replace('\n', ' '))).toBe(true);
});

it('les cinq gestes les plus demandés tiennent sur la première page (iPhone de 393 points)', () => {
  // Mots en gras, corps 10, mesurés ; un rond fait 34 au moins. « Déplacer » (43) cachait le cinquième.
  const larges: Record<string, number> = { Mesures: 42, 'Porte,\nfenêtre': 37, Épaisseur: 48, Type: 34, Bouger: 35, Déplacer: 43.4 };
  const mots = ecrits(choisirUnMur());
  expect(mots.slice(0, 5)).toEqual(['Mesures', 'Porte,\nfenêtre', 'Épaisseur', 'Type', 'Bouger']);
  const page = pagesDeGestes(mots.map((m) => larges[m] ?? 45), 265);
  // Tout ce qui se lit avant que la deuxième page ne commence.
  const debutDeLaDeuxieme = page.arrets[1] + FONDU;
  expect(page.gauches.filter((g) => g < debutDeLaDeuxieme - 0.5)).toHaveLength(5);
});

it('la fenêtre qui s’ouvre reprend le mot touché', () => {
  const actions = choisirUnMur();
  act(() => actions.find((a) => a.mot === 'Type')!.onPress());
  expect(menu().title).toBe('Type de mur');
  act(() => actions.find((a) => a.label === 'Bouger')!.onPress());
  expect(menu().title).toBe('Bouger le mur');
});

it('« Annuler » nomme le geste du même mot', () => {
  expect(libelleDuGeste('natureMur:n')).toBe('type de mur');
});

it('« Épaisseur » montre un mur entre deux flèches : l’ancien dessin ne disait rien à personne', () => {
  const actions = choisirUnMur();
  expect(actions.find((a) => a.label === 'Épaisseur')!.icone).toBe(ICONE_EPAISSEUR);
  // Le même dessin ailleurs voudrait dire autre chose.
  expect(actions.filter((a) => a.icone === ICONE_EPAISSEUR)).toHaveLength(1);
});
