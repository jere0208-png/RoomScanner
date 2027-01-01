/**
 * « T3 DU 31 DÉC. » ET « DONNER UN NOM » — planche acceptée par le patron,
 * 31/12/2026. La date s'écrit en lettres ; un plan que personne n'a nommé
 * propose de l'être sur sa ligne même, sans fenêtre ; le bouton s'en va
 * ensuite.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { Text } from '../src/components/Texte';
import { appartementExemple } from '../src/data/exemple';
import { LibraryScreen } from '../src/screens/LibraryScreen';
import { defaultName, nomDuChantier, useScanStore } from '../src/store/scanStore';
import { nomDonneParLApp, nomEnClair } from '../src/ui/nomDuPlan';

describe('les noms de l’app', () => {
  const le = (j: number, m: number) => new Date(2026, m - 1, j, 23, 45);
  const T2 = [{ name: 'Séjour' }, { name: 'Chambre' }, { name: 'WC' }];
  it('un plan neuf porte sa date en lettres', () => {
    expect(defaultName(le(31, 12), T2)).toBe('T2 du 31 déc.');
    expect(defaultName(le(1, 1), [{ name: 'Chambre' }])).toBe('Chambre du 1er janv.');
    expect(defaultName(le(25, 8))).toBe('Scan du 25 août');
  });
  it('un plan d’avant se lit pareil, sans être renommé ; un nom choisi ne bouge pas', () => {
    expect(nomEnClair('T3 · 31/12')).toBe('T3 du 31 déc.');
    expect(nomEnClair('Scan 14/10 · 21h31')).toBe('Scan du 14 oct.');
    expect(nomEnClair('Plan 2 du 31/12/2026')).toBe('Plan 2 du 31 déc.');
    for (const nom of ['Maison de vacances', 'T3 · 45/13', 'Dupont · T3', 'Appartement de Léa', '']) expect(nomEnClair(nom)).toBe(nom);
  });
  it('tous sont reconnus, sous l’une et l’autre forme', () => {
    for (let m = 1; m <= 12; m++) expect(nomDonneParLApp(defaultName(le(3, m), T2))?.quoi).toBe('T2');
    for (const nom of ['T3 · 31/12', 'Scan 14/10 · 21h31', 'Plan du 31/12/2026', 'Plan 2 du 31 déc.']) expect(nomDonneParLApp(nom)).not.toBeNull();
    for (const nom of ['Maison', 'Retour du 3 mai 2026', 'Dupont · T3']) expect(nomDonneParLApp(nom)).toBeNull();
  });
  it('le client remplace toujours la date', () => {
    expect(nomDuChantier('T3 du 19 oct.', 'Dupont', '')).toBe('Dupont · T3');
    expect(nomDuChantier('Scan du 19 oct.', 'Dupont', '')).toBe('Dupont · 19 oct.');
  });
});

describe('« Mes plans »', () => {
  const st = () => useScanStore.getState();
  let t: TestRenderer.ReactTestRenderer;
  const lus = () => t.root.findAllByType(Text).map((n) => [n.props.children].flat(9).join(''));
  const bouton = (mot: string) => t.root.findAll((n) => n.props.accessibilityLabel === mot && typeof n.props.onPress === 'function')[0];
  const plan = (id: string, name: string) => ({ ...appartementExemple(), id, name, createdAt: 1, updatedAt: 1, modelPath: null });
  beforeEach(() => {
    jest.useFakeTimers();
    act(() => useScanStore.setState({ saves: [plan('a', 'T3 · 31/12'), plan('b', 'Appartement de Léa')] as never, folders: [] }));
    act(() => { t = TestRenderer.create(<LibraryScreen />); });
  });
  afterEach(() => {
    act(() => t.unmount());
    jest.useRealTimers();
  });

  it('un seul « Donner un nom » : sur le plan que personne n’a nommé', () => {
    expect(lus()).toContain('T3 du 31 déc.');
    expect(lus().filter((x) => x === 'Donner un nom')).toHaveLength(1);
    expect(st().saves[0].name).toBe('T3 · 31/12');
  });
  it('en grand texte, le jour passe à la ligne au lieu de se couper (« T3 du 1e… »)', () => {
    const nom = (mot: string) => t.root.findAllByType(Text).find((n) => [n.props.children].flat(9).join('') === mot)!;
    expect([nom('T3 du 31 déc.').props.numberOfLines, nom('Appartement de Léa').props.numberOfLines]).toEqual([2, 1]);
  });
  it('on écrit sur la ligne, le nom est pris, le bouton s’en va', () => {
    act(() => bouton('Donner un nom').props.onPress());
    const champ = () => t.root.findAllByType(TextInput).find((n) => n.props.accessibilityLabel === 'Nom du plan');
    expect(champ()!.props.autoFocus).toBe(true);
    act(() => champ()!.props.onChangeText('Maman'));
    act(() => bouton('OK').props.onPress());
    expect(st().saves.find((x) => x.id === 'a')!.name).toBe('Maman');
    expect(champ()).toBeUndefined();
    expect(lus()).not.toContain('Donner un nom');
  });
  it('rien d’écrit : rien ne change, et l’on peut recommencer', () => {
    act(() => bouton('Donner un nom').props.onPress());
    act(() => bouton('OK').props.onPress());
    expect(st().saves.find((x) => x.id === 'a')!.name).toBe('T3 · 31/12');
    expect(lus()).toContain('Donner un nom');
  });
  it('VoiceOver l’atteint depuis la ligne, qui cache ce qu’elle contient', () => {
    const lignes = t.root.findAll((n) => Array.isArray(n.props.accessibilityActions) && typeof n.props.onAccessibilityAction === 'function');
    const avec = lignes.filter((n) => n.props.accessibilityActions.some((a: { name: string }) => a.name === 'nommer'));
    expect(avec.length).toBeGreaterThan(0);
    act(() => avec[0].props.onAccessibilityAction({ nativeEvent: { actionName: 'nommer' } }));
    expect(t.root.findAllByType(TextInput).some((n) => n.props.accessibilityLabel === 'Nom du plan')).toBe(true);
  });
});
