/**
 * UN GESTE, UN DESSIN, SUR TOUTES LES FICHES — vote du 01/01/2027.
 *
 * « Mesurer » portait un crayon-règle, « Mesures » un crayon sur le mur et une
 * règle sur le meuble, « Bouger » un chevron, « Placer » une feuille de métré,
 * et la couleur d'un meuble des rayures qui se lisaient « interdit ».
 */
import React from 'react';
import { StyleSheet } from 'react-native';
import { Path } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { ObjectBar } from '../src/components/ObjectBar';
import { RoomBar } from '../src/components/RoomBar';
import { ActionSheet } from '../src/components/Sheet';
import { StripBar, type StripAction } from '../src/components/StripBar';
import type { WallSeg } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { getStyles } from '../src/screens/result/styles';
import { catalogItem } from '../src/geometry/catalogue';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { dark, light, type Palette } from '../src/theme';
import { ICONE_BOUGER, ICONE_MESURES, ICONE_PINCEAU, ICONE_PLACER } from '../src/ui/iconesOuvertures';
import { SOLAIRES } from '../src/ui/solaires';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let t: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => t.unmount()));

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25,
});
const porte = { ...mur('d', 1, 0, 1.83, 0), type: 'door', wallId: 'n', height: 2.04, yCenter: 1.02 };
const bouton = (nom: string) =>
  t.root.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function', { deep: false }).pop()!;
const dessin = (nom: string) => bouton(nom).findAllByType(Path).map((p) => p.props.d);

function ouvrir(edition = true) {
  useUsage.setState({ modeElec: false });
  act(() => {
    useScanStore.setState({
      screen: 'result', scanName: 'Studio', openings: [porte], objects: [],
      notes: [{ id: 'm', at: { x: 2, z: 1.5 }, text: 'À revoir' }],
      walls: [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0)],
      rooms: [{ id: 'p', name: 'Salon', floor: null, wallIds: ['n', 'e', 's', 'o'] }],
    } as never);
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => jest.advanceTimersByTime(300));
  if (edition) act(() => bouton('Édition').props.onPress());
}
const plan = () => t.root.findByType(FloorplanEditor).props;
const geste = (mot: string): StripAction =>
  t.root.findAllByType(StripBar).pop()!.props.actions.find((a: StripAction) => (a.mot ?? a.label) === mot)!;

it('« Mesurer » entre deux points : la règle, au bord du plan', () => {
  ouvrir();
  expect(dessin('Mesurer')).toEqual([SOLAIRES.ruler]);
});

it('« Mesurer », avec son mot, dans la barre du bas : la même règle', () => {
  ouvrir(false);
  expect(dessin('Mesurer')).toContain(SOLAIRES.ruler);
});

it('le mur : la cote fléchée pour « Mesures », la croix pour « Bouger »', () => {
  ouvrir();
  act(() => plan().onSelectWall('n'));
  expect(geste('Mesures').icone).toBe(ICONE_MESURES);
  expect(geste('Bouger').icone).toBe(ICONE_BOUGER);
});

it('« Bouger » : la croix a quatre flèches, le panneau ne montre que les deux sens du mur', () => {
  ouvrir();
  act(() => plan().onSelectWall('n'));
  act(() => geste('Bouger').onPress());
  const menu = t.root.findAllByType(ActionSheet).map((n) => n.props.data).find((d) => !!d);
  expect(menu.actions.map((a: { label: string }) => a.label)).toEqual([
    'Vers l’extérieur de la pièce',
    'Vers l’intérieur de la pièce',
  ]);
});

it('une porte se place comme un meuble : la même épingle', () => {
  ouvrir();
  act(() => plan().onSelectOpening('d'));
  expect(geste('Position').icone).toBe(ICONE_PLACER);
});

it('une note se déplace comme un mur : la même croix', () => {
  ouvrir();
  act(() => plan().onSelectNote('m'));
  expect(geste('Déplacer').icone).toBe(ICONE_BOUGER);
});

it('la pièce : la cote fléchée pour « Mesures »', () => {
  act(() => {
    t = TestRenderer.create(
      <RoomBar
        {...({
          room: { id: 'p', name: 'Salon' }, surface: null, hauteur: 2.5, extent: { width: 4, depth: 3 },
          styles: getStyles(light), onName: () => {}, onHeight: () => {}, onCotes: () => {}, onRetirer: () => {},
        } as never as React.ComponentProps<typeof RoomBar>)}
      />,
    );
  });
  expect(dessin('Mesures de la pièce')).toEqual([ICONE_MESURES]);
});

describe('la fiche du meuble', () => {
  const monter = (teinte: string | null, palette: Palette = light) =>
    act(() => {
      const c = catalogItem('canape2')!;
      t = TestRenderer.create(
        <ObjectBar
          object={{ id: 'k', category: c.category, model: 'canape2', width: 1.6, depth: 0.9, height: 0.8, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0.4, 0, 1] } as never}
          styles={getStyles(palette) as unknown as Record<string, object>}
          palette={palette}
          onPrompt={() => {}}
          onResize={() => {}}
          onPlacer={() => {}}
          teinte={teinte ?? undefined}
          onTeinte={() => {}}
        />,
      );
    });
  const pastille = () => StyleSheet.flatten(bouton('Couleur du meuble').props.style);

  it('« Placer » : l’épingle', () => {
    monter(null);
    expect(dessin('Placer au centimètre')).toEqual([ICONE_PLACER]);
  });

  it.each([['en clair', light], ['en sombre', dark]] as [string, Palette][])(
    'sans couleur choisie, %s : le pinceau sur le rond bleu pâle des voisins, sans contour', (_nom, palette) => {
      monter(null, palette);
      expect(dessin('Couleur du meuble')).toEqual([ICONE_PINCEAU]);
      expect(pastille().backgroundColor).toBe(palette.blueSoft);
      expect(pastille().borderWidth ?? 0).toBe(0);
    });

  it.each([
    ['un bleu, en clair', '#2E3A55', light, false],
    ['un blanc, en clair', '#F7F6F2', light, true],
    ['un noir, en clair', '#16181C', light, false],
    ['un bleu, en sombre', '#2E6AD1', dark, false],
    ['un noir, en sombre', '#16181C', dark, true],
    ['un blanc, en sombre', '#F7F6F2', dark, false],
  ] as [string, string, Palette, boolean][])('couleur choisie, %s', (_nom, teinte, palette, filet) => {
    monter(teinte, palette);
    expect(dessin('Couleur du meuble')).toEqual([]);
    expect(pastille().backgroundColor).toBe(teinte);
    expect((pastille().borderWidth ?? 0) > 0).toBe(filet);
  });
});
