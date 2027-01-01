/**
 * VOICEOVER, ÉCRAN PAR ÉCRAN.
 *
 * Relevé dans l'arbre d'accessibilité des quatre-vingts vues du banc : le
 * catalogue des meubles se lisait d'un seul bloc et rien ne s'y choisissait,
 * chaque pastille d'un bandeau se disait deux fois, le plan ne disait aucune
 * pièce, et le nom de l'entreprise se tapait dans un champ sans nom.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import * as fs from 'fs';
import * as path from 'path';
import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { Presse } from '../src/components/Presse';
import { RoomBar } from '../src/components/RoomBar';
import { ActionSheet, PromptSheet } from '../src/components/Sheet';
import { appartementExemple } from '../src/data/exemple';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';
import { getStyles } from '../src/screens/result/styles';
import { useScanStore } from '../src/store/scanStore';
import { light } from '../src/theme';

const rien = () => {};
let arbre: TestRenderer.ReactTestRenderer | null = null;
const monter = (e: React.ReactElement) => {
  act(() => {
    arbre = TestRenderer.create(e);
  });
  return arbre!.root;
};
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

it('un meuble du catalogue se trouve et se pose', () => {
  const poses: string[] = [];
  const t = monter(<FurnitureSheet visible quete="" onQuete={rien} onClose={rien} onPick={(i) => poses.push(i.key)} />);
  const vignette = t.findAll((n) => typeof n.props.onAccessibilityTap === 'function')[0];
  expect(vignette.props.accessible).toBe(true);
  // Rien d'accessible au-dessus : sur iOS, un parent accessible cache ses enfants.
  for (let p = vignette.parent; p; p = p.parent) {
    if (p.type === Pressable) expect(p.props.accessible).toBe(false);
  }
  act(() => vignette.props.onAccessibilityTap());
  expect(poses).toHaveLength(1);
});

it('une pastille de bandeau se dit une fois : par son bouton', () => {
  const t = monter(
    <RoomBar
      room={{ id: 'r', name: 'Chambre' }}
      surface={{ area: 10, exact: true }}
      extent={{ width: 4, depth: 2.5 }}
      hauteur={2.5}
      styles={getStyles(light)}
      onName={rien}
      onHeight={rien}
      onDupliquer={rien}
      onFusionner={rien}
      onScinder={rien}
      onRetirer={rien}
      onPeindre={rien}
    />,
  );
  const mot = t.findAllByType(Text).find((n) => n.props.children === 'Dupliquer')!;
  expect(mot.props.accessible).toBe(false);
  expect(t.findAllByType(Presse).some((n) => n.props.accessibilityLabel === 'Dupliquer la pièce')).toBe(true);
});

it('un bouton se dit bouton, sauf avis contraire', () => {
  const role = (e: React.ReactElement) => monter(e).findAll((n) => n.props.accessibilityLabel === 'Valider' && n.props.accessibilityRole)[0]?.props.accessibilityRole;
  expect(role(<Presse accessibilityLabel="Valider" />)).toBe('button');
  expect(role(<Presse accessibilityLabel="Valider" accessibilityRole="link" />)).toBe('link');
});

it('le plan dit ses pièces, en entier', () => {
  act(() => useScanStore.setState({ ...appartementExemple(), showFurniture: true, showSurfaces: true } as never));
  const t = monter(<FloorplanEditor showMeasures editable={false} showFixtures={false} showCeiling={false} selectedWallId={null} onSelectWall={rien} />);
  act(() => t.findAllByType(View)[0].props.onLayout?.({ nativeEvent: { layout: { width: 390, height: 844 } } }));
  const dites = new Set(t.findAll((n) => n.props.accessible === true && /mètres carrés$/.test(n.props.accessibilityLabel ?? '')).map((n) => n.props.accessibilityLabel));
  expect([...dites]).toEqual(expect.arrayContaining(['Séjour-cuisine, 20,36 mètres carrés', 'Salle d’eau, 6,83 mètres carrés']));
  expect(dites.size).toBe(5);
});

describe('une fenêtre', () => {
  it('annonce son titre comme un titre', () => {
    const t = monter(<ActionSheet data={{ title: 'Équiper le plafond', actions: [] }} onClose={rien} />);
    expect(t.findAllByType(Text).find((n) => n.props.children === 'Équiper le plafond')!.props.accessibilityRole).toBe('header');
  });

  it('nomme ce qu’on y tape, unité comprise', () => {
    const t = monter(<PromptSheet data={{ title: 'Hauteur sous plafond', value: '2,50', unit: 'm', onSubmit: rien }} onClose={rien} />);
    expect(t.findByType(TextInput).props.accessibilityLabel).toBe('Hauteur sous plafond, en mètres');
  });
});

/** Un champ vide se lit par son exemple ; rempli, il ne dit plus que sa valeur. */
it('tout champ de l’app a un nom', () => {
  const fichiers = (d: string): string[] =>
    fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
      const p = path.join(d, e.name);
      return e.isDirectory() ? fichiers(p) : p.endsWith('.tsx') ? [p] : [];
    });
  const muets = fichiers(path.join(__dirname, '..', 'src')).flatMap((f) =>
    fs.readFileSync(f, 'utf8').split('<TextInput').slice(1)
      .filter((suite) => !suite.split(/\n\s*\/>/)[0].includes('accessibilityLabel='))
      .map(() => path.basename(f)),
  );
  expect(muets).toEqual([]);
});
