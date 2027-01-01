/**
 * SUR LES CAPSULES GRISES DU PLAN, EN SOMBRE, LES ICÔNES SE VOIENT.
 * Les boutons ont pris un bleu plus foncé pour que le blanc s'y lise
 * (`blancsurbleuensombre`) ; posé en trait sur le gris d'une capsule
 * (#363E49, mesuré au banc), ce même bleu ne tient que 2,3. L'icône de partage
 * et le marcheur de « Visiter » prennent donc `bleuTexte`, comme « 2D ».
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Path } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { appartementExemple } from '../src/data/exemple';
import { ResultScreen } from '../src/screens/ResultScreen';
import { LibraryScreen } from '../src/screens/LibraryScreen';
import { useScanStore } from '../src/store/scanStore';
import { dark } from '../src/theme';
import { ACCENTS, paletteTeintee } from '../src/ui/accents';
import { SOLAIRES } from '../src/ui/solaires';

const clarte = (hex: string) => {
  const [r, v, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
};
const contraste = (a: string, b: string) => {
  const [x, y] = [clarte(a), clarte(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const CAPSULE = '#363E49';

let t: TestRenderer.ReactTestRenderer;
beforeEach(() => {
  jest.useFakeTimers();
  useScanStore.getState().reset();
});
afterEach(() => {
  act(() => t.unmount());
  useScanStore.setState({ themePref: 'system', accentPref: 'bleu', saves: [] });
  jest.useRealTimers();
});

it.each(ACCENTS.map((a) => [a.nom, a.cle]))('%s : partager et visiter tiennent 3 sur leur capsule', (_nom, cle) => {
  useScanStore.setState({ ...appartementExemple(), screen: 'result', themePref: 'dark', accentPref: cle } as never);
  act(() => { t = TestRenderer.create(<ResultScreen />); });
  for (const d of [SOLAIRES.partage, SOLAIRES.marcher]) {
    const teintes = t.root.findAllByType(Path).filter((n) => n.props.d === d).map((n) => String(n.props.fill));
    expect(teintes.length).toBeGreaterThan(0);
    for (const x of teintes) expect([x, contraste(x, CAPSULE) >= 3]).toEqual([x, true]);
  }
});
it.each(ACCENTS.map((a) => [a.nom, a.cle]))('%s : le dossier de « Mes plans » aussi', (_nom, cle) => {
  useScanStore.setState({ screen: 'library', themePref: 'dark', accentPref: cle, folders: [] } as never);
  useScanStore.setState({ saves: [{ ...appartementExemple(), id: 'a', name: 'Maison', createdAt: 1, updatedAt: 1, modelPath: null }] as never });
  act(() => { t = TestRenderer.create(<LibraryScreen />); });
  const trait = t.root.findAllByType(Path).find((n) => String(n.props.d).endsWith('M9.3 13.5h5.4'))!.props.stroke;
  expect(trait).toBe(paletteTeintee(dark, cle, 'sombre').bleuTexte);
});
