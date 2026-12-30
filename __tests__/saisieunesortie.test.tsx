/**
 * UNE FENÊTRE DE SAISIE A UNE SEULE SORTIE : SA CROIX.
 *
 * Décision du patron, 30 décembre : « Annuler » et la croix faisaient la même
 * chose, côte à côte. La croix reste, le bouton qui valide prend la largeur.
 * Les CONFIRMATIONS (« Supprimer ce plan ? ») gardent « Annuler », la réponse
 * sûre : elles ne passent pas par ces fichiers.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import fs from 'fs';
import path from 'path';
import { Text } from 'react-native';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PromptSheet } from '../src/components/Sheet';
import { CroixFermer } from '../src/components/CroixFermer';
import { RenameSheet } from '../src/screens/result/RenameSheet';

const SRC = path.join(__dirname, '../src');
const fichiers = (d: string): string[] =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const f = path.join(d, e.name);
    return e.isDirectory() ? fichiers(f) : /\.tsx$/.test(e.name) ? [f] : [];
  });

const marges = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const poser = (n: React.ReactElement) => {
  let t!: ReactTestRenderer;
  act(() => {
    t = renderer.create(<SafeAreaProvider initialMetrics={marges}>{n}</SafeAreaProvider>);
  });
  return t;
};
const mots = (t: ReactTestRenderer) => t.root.findAllByType(Text).map((n) => [].concat(n.props.children).join(''));

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => jest.runOnlyPendingTimers());
  jest.useRealTimers();
});

it('aucune feuille qui porte un champ n’écrit un bouton « Annuler »', () => {
  const fautives = fichiers(SRC).filter((f) => {
    const s = fs.readFileSync(f, 'utf8');
    return /<SheetShell/.test(s) && /<TextInput|<ChampCote|<Champ\b/.test(s) && /<Text[^>]*>\s*(\{[^}]*)?'?Annuler/.test(s);
  });
  expect(fautives.map((f) => path.basename(f))).toEqual([]);
});

it('la croix d’une saisie referme sans rien garder, comme « Annuler » le faisait', () => {
  const fermer = jest.fn();
  const garder = jest.fn();
  const t = poser(<PromptSheet data={{ title: 'Longueur du mur', value: '2,93', unit: 'm', onSubmit: garder }} onClose={fermer} />);
  expect(mots(t)).not.toContain('Annuler');
  expect(mots(t)).toContain('Valider');
  act(() => t.root.findByType(CroixFermer).props.onFermer());
  expect(fermer).toHaveBeenCalledTimes(1);
  act(() => jest.advanceTimersByTime(1000));
  expect(garder).not.toHaveBeenCalled();
  act(() => t.unmount());
});

it('« Nom du plan » aussi : la croix ne renomme pas', () => {
  const [fermer, renommer] = [jest.fn(), jest.fn()];
  const t = poser(
    <RenameSheet visible valeur="Chez moi" onChange={() => {}} onClose={fermer} onRename={renommer} onCopy={() => {}} />,
  );
  expect(mots(t)).not.toContain('Annuler');
  act(() => t.root.findByType(CroixFermer).props.onFermer());
  expect(fermer).toHaveBeenCalledTimes(1);
  expect(renommer).not.toHaveBeenCalled();
  act(() => t.unmount());
});
