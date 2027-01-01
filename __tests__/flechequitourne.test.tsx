/**
 * TOURNER NE RESSEMBLE PLUS À ANNULER — deux lecteurs neufs devant le meuble
 * choisi (31/12) : la flèche ronde partait vers la gauche, comme celle
 * d'« Annuler ». L'un l'a lue « revenir en arrière », les deux hésitaient. Et
 * celle du mur tournait dans l'autre sens. Un seul dessin pour tourner un objet
 * du plan : l'objet, et la flèche qui le tourne.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import { Path } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { RecalageBar } from '../src/components/RecalageBar';
import { useScanStore } from '../src/store/scanStore';
import { ICONE_TOURNER } from '../src/ui/iconesOuvertures';

let t: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => t.unmount()));

const plan = (props: Record<string, unknown>) => {
  act(() => {
    t = TestRenderer.create(<FloorplanEditor showMeasures showFixtures={false} editable selectedWallId={null} onSelectWall={() => {}} onSelectObject={() => {}} {...props} />);
  });
  const hote = t.root.findAllByType(View).find((n) => typeof n.props.onLayout === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')!;
  act(() => hote.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 700 } } }));
};
/** Les tracés du bouton qui porte ce nom. */
const dessin = (nom: string) =>
  t.root.findAll((n) => n.props.accessibilityLabel === nom)[0].findAllByType(Path).map((p) => p.props.d);

it('le meuble : l’objet et sa flèche, plus la flèche ronde d’« Annuler »', () => {
  act(() => useScanStore.getState().ouvrirExemple());
  // Sous « Mesures » : le quart de tour, lui, est dans la fiche, avec le même dessin (`fichedumeuble`).
  plan({ selectedObjectId: useScanStore.getState().objects[0].id, showObjectDims: true });
  expect(dessin('Pivoter le meuble')).toEqual([ICONE_TOURNER]);
});

it('le mur : le même dessin que le meuble', () => {
  act(() => useScanStore.getState().ouvrirExemple());
  plan({ selectedWallId: useScanStore.getState().walls[0].id });
  expect(dessin('Tourner le mur')).toEqual([ICONE_TOURNER]);
});

it('l’étage qu’on recale : le même encore, en miroir pour la gauche', () => {
  act(() => {
    t = TestRenderer.create(<RecalageBar haut={0} texte="Étage" onPas={() => {}} onTourner={() => {}} onTerminer={() => {}} />);
  });
  expect([dessin('Tourner l’étage à gauche'), dessin('Tourner l’étage à droite')]).toEqual([[ICONE_TOURNER], [ICONE_TOURNER]]);
});
