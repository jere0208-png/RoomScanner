/**
 * UNE IMAGE PAR APPAREIL — et son NOM quand la photo manque.
 *
 * Relevé du patron : « donne des images à chaque élément […], et si pas dispo
 * marque sur l'image (par exemple si le Alim LED 24V est pas dispo, on marque
 * son nom proprement) ».
 *
 * Une vignette qui contredit sa ligne est pire qu'une vignette absente : ce
 * qu'on ne peut pas montrer honnêtement, on l'écrit.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Image, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { VignetteProduit } from '../src/components/VignetteProduit';
import { FIXTURE_FAMILIES } from '../src/geometry/electrical';
import { photoDe } from '../src/ui/produits';

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

const monter = (code: string, libelle: string) => {
  act(() => {
    arbre = TestRenderer.create(<VignetteProduit code={code} libelle={libelle} />);
  });
  return arbre!;
};

it('un appareil qui a sa photo la porte, sans rien d’écrit dessus', () => {
  const avec = FIXTURE_FAMILIES.flatMap((f) => f.kinds).filter((k) => photoDe(`meca-${k}`));
  expect(avec.length).toBeGreaterThan(10);
  for (const k of avec) {
    const t = monter(`meca-${k}`, 'Son nom');
    expect([k, t.root.findAllByType(Image).length, t.root.findAllByType(Text).length]).toEqual([k, 1, 0]);
    act(() => t.unmount());
  }
  arbre = null;
});

it('sans photo, le nom ENTIER, dans un corps qui rétrécit pour tenir', () => {
  const nom = 'Alimentation LED 24 V';
  expect(photoDe('transfo-led')).toBeNull();
  const t = monter('transfo-led', nom);
  expect(t.root.findAllByType(Image)).toHaveLength(0);
  const { props } = t.root.findByType(Text);
  expect(props.children).toBe(nom);
  expect(props.adjustsFontSizeToFit).toBe(true);
  expect(props.numberOfLines).toBe(3);
  // Le plancher : en dessous on ne lit plus, la coupure à la fin reprend la main.
  expect(props.minimumFontScale).toBeGreaterThanOrEqual(0.5);
  expect(props.ellipsizeMode).toBe('tail');
});
