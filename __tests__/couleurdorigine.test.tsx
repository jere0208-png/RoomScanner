/**
 * « D'ORIGINE » MONTRE LA COULEUR DU MEUBLE : un canapé bleu, et la pastille était grise
 * (superviseur modernité, 02/01/2027).
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { DecorSheet } from '../src/components/DecorSheet';
import { CATALOG_ITEMS, catalogItem } from '../src/geometry/catalogue';
import { couleurDOrigine, laTeinteSeVoit, modeleDe } from '../src/geometry/modeles3d';
import { TEINTES } from '../src/geometry/teintes';
import { useScanStore } from '../src/store/scanStore';
import { teintesDuMeuble } from '../src/ui/couleurDuMeuble';

let arbre!: TestRenderer.ReactTestRenderer;
const st = () => useScanStore.getState();
beforeEach(() => act(() => {
  st().reset();
  st().commencerAuClavier();
  st().addRoomRect({ x: 0, z: 0 }, { x: 4, z: 4 }, 'Séjour');
  st().addObject(catalogItem('canape3')!, 2, 2);
}));
afterEach(() => act(() => arbre?.unmount()));

const boutons = () => arbre.root.findAll((n) => typeof n.props.onPress === 'function' && typeof n.props.accessibilityLabel === 'string', { deep: false });
const appuyer = (nom: RegExp) => act(() => boutons().find((b) => nom.test(b.props.accessibilityLabel))!.props.onPress());
const feuille = (plus: Partial<React.ComponentProps<typeof DecorSheet>>) => <DecorSheet visible onClose={jest.fn()} pieceInitiale={st().rooms[0].id} {...plus} />;
const ouvrir = (plus = {}) => act(() => { arbre = TestRenderer.create(feuille(plus)); });

it('« D’origine » montre le bleu du canapé, pastille et carte', () => {
  ouvrir();
  appuyer(/^Meubles/);
  const rond = boutons().find((b) => /D’origine$/.test(b.props.accessibilityLabel))!;
  expect(StyleSheet.flatten(rond.props.style).backgroundColor).toBe(TEINTES.ardoiseBleue);
});

it('tout meuble qui se peint a sa couleur à lui, et c’est une de celles qu’il porte', () => {
  const faux: string[] = [];
  const vues = new Set<string>();
  for (const i of CATALOG_ITEMS) {
    const o = { id: i.key, category: i.category, modele: i.key, width: i.w, depth: i.d, height: i.h };
    const hex = couleurDOrigine(o);
    if (!!hex !== laTeinteSeVoit(o)) faux.push(`${i.key} : ${hex}`);
    if (!hex) continue;
    vues.add(hex);
    const sombre = (h: string) => parseInt(h.slice(3, 5), 16);
    // La teinte même, ou son ton à l'ombre : jamais plus claire que ce que le modèle porte.
    if (!modeleDe({ ...o, cx: 0, cz: 0, yaw: 0, yb: 0 }).groupes.some((g) => g.couleur.toLowerCase() === hex.toLowerCase() || sombre(g.couleur) > sombre(hex))) faux.push(`${i.key} : ${hex} n’est pas à lui`);
  }
  expect(faux).toEqual([]);
  expect(vues.size).toBeGreaterThan(15);
});

it('les couleurs lues au scan, montrées : la sienne est celle-là', () => {
  const o = { ...st().objects[0], color: '#7A3B2E' };
  expect(teintesDuMeuble(o, true)[0].hex).toBe('#7A3B2E');
  expect(teintesDuMeuble(o)[0].hex).toBe(TEINTES.ardoiseBleue);
});

it('la façade d’abord : inox clair, portes blanches, plutôt que le corps qu’on ne voit pas', () => {
  const de = (cle: string) => { const i = catalogItem(cle as never)!; return couleurDOrigine({ id: i.key, category: i.category, modele: i.key, width: i.w, depth: i.d, height: i.h }); };
  for (const cle of ['frigo', 'frigoBas', 'frigoUs']) expect({ cle, hex: de(cle) }).toEqual({ cle, hex: '#B9BDBF' });
  for (const cle of ['armoire', 'armoire2p', 'commode', 'buffet', 'dressing']) expect({ cle, hex: de(cle) }).toEqual({ cle, hex: '#F1F0EC' });
});
