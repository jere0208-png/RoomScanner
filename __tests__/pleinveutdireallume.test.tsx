/**
 * UN ROND PLEIN DIT « C'EST ALLUMÉ », ET RIEN D'AUTRE — neuf lecteurs neufs
 * devant la fiche du mur (31/12) : cinq hésitent avec « Mesures », « déjà
 * allumé ». Le premier rond de chaque bandeau était plein pour se distinguer ;
 * plus loin, plein voulait dire « en marche » (miroir, coulisse, détecteur).
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { Presse } from '../src/components/Presse';
import { RoomBar } from '../src/components/RoomBar';
import { StripBar, type StripAction } from '../src/components/StripBar';
import type { WallSeg } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { getStyles } from '../src/screens/result/styles';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { light } from '../src/theme';
import { ICONE_MESURES } from '../src/ui/iconesOuvertures';
import { SOLAIRES } from '../src/ui/solaires';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let t: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => t.unmount()));

const styles = getStyles(light) as unknown as Record<string, object>;
const rien = () => {};
/** Les gestes dessinés en bleu plein, par leur nom. */
const pleins = (racine: TestRenderer.ReactTestInstance = t.root) =>
  racine
    .findAllByType(Presse)
    .filter((n) => (StyleSheet.flatten(n.props.style) as { backgroundColor?: string })?.backgroundColor === light.blue)
    .map((n) => n.props.accessibilityLabel as string);
const bandeau = (actions: StripAction[]) =>
  act(() => {
    t = TestRenderer.create(<StripBar styles={styles} strong="Titre" note="" actions={actions} />);
  });

it('le premier rond n’est pas plein : il n’est pas allumé, il se touche comme les autres', () => {
  bandeau([
    { label: 'Mesures', icone: ICONE_MESURES, sansMot: true, onPress: rien },
    { label: 'Porte', icone: SOLAIRES.ouvertures, sansMot: true, onPress: rien },
  ]);
  expect(pleins()).toEqual([]);
});

it('ce qui est en marche reste plein, à n’importe quelle place', () => {
  bandeau([
    { label: 'Miroir', icone: SOLAIRES.surface, sansMot: true, ghost: false, onPress: rien },
    { label: 'Porte', icone: SOLAIRES.ouvertures, sansMot: true, onPress: rien },
    { label: 'Volet', icone: SOLAIRES.volets, sansMot: true, ghost: false, onPress: rien },
  ]);
  expect(pleins()).toEqual(['Miroir', 'Volet']);
});

it('un bouton qui porte son mot dans l’aplat le garde : c’est la réponse attendue', () => {
  bandeau([{ label: 'Garder', onPress: rien }]);
  expect(pleins()).toEqual(['Garder']);
});

it('la pièce : « Renommer » non plus n’a pas l’air allumé', () => {
  act(() => {
    t = TestRenderer.create(
      <RoomBar
        room={{ id: 'r', name: 'Salon' }} surface={{ area: 12, exact: true }} extent={{ width: 4, depth: 3 }} hauteur={2.5}
        styles={styles} onName={rien} onCotes={rien} onHeight={rien} onDupliquer={rien} onFusionner={rien}
        onScinder={rien} onPeindre={rien} onRetirer={rien}
      />,
    );
  });
  expect(pleins()).toEqual([]);
});

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25,
});
const enEdition = () => {
  act(() => {
    useUsage.setState({ modeElec: false });
    useScanStore.getState().reset();
    useScanStore.setState({
      screen: 'result', scanName: 'Studio', openings: [], objects: [], notes: [{ id: 'mot', at: { x: 2, z: 1.5 }, text: 'Colonne' }],
      walls: [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0)],
      rooms: [{ id: 'p', name: 'Salon', floor: null, wallIds: ['n', 'e', 's', 'o'] }],
    } as never);
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => jest.advanceTimersByTime(300));
  act(() => t.root.findAll((n) => n.props.accessibilityLabel === 'Édition' && typeof n.props.onPress === 'function').pop()!.props.onPress());
};
const carte = () => t.root.findAllByType(StripBar).pop()!;

it('sur le vrai écran, le mur choisi n’allume rien', () => {
  enEdition();
  act(() => t.root.findByType(FloorplanEditor).props.onSelectWall('n'));
  expect(pleins(carte())).toEqual([]);
});

it('une note : « Déplacer » s’allume pendant qu’on la déplace, pas avant', () => {
  enEdition();
  act(() => t.root.findByType(FloorplanEditor).props.onSelectNote('mot'));
  expect(pleins(carte())).toEqual([]);
  act(() => carte().props.actions.find((a: StripAction) => a.label === 'Déplacer').onPress());
  expect(pleins(carte())).toEqual(['Déplacer']);
});
