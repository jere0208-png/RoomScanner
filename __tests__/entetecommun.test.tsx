/**
 * LE RETOUR EST TOUJOURS AU MÊME ENDROIT.
 *
 * Relevé au banc : six pages, trois tailles, trois marges, trois hauteurs, et
 * l'export qui descendait de 58 points fixes quel que soit l'iPhone. Les pages
 * qu'on pousse par-dessus l'accueil ou le plan partagent le même en-tête.
 * « Mes plans » garde son grand titre à gauche (choix du patron), le plan a sa
 * barre d'outils.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import fs from 'fs';
import path from 'path';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { BoutonRond, GRAND_ROND } from '../src/components/BoutonRond';
import { EnTetePage, RondBarre, HAUT_EN_TETE } from '../src/components/EnTetePage';

const lire = (f: string) => fs.readFileSync(path.join(__dirname, '../src/screens', f), 'utf8');

it.each([
  'NotificationsScreen.tsx',
  'ProfilScreen.tsx',
  'ConfidentialiteScreen.tsx',
  'PaywallScreen.tsx',
  'DiagnosticPlanScreen.tsx',
  'ExportScreen.tsx',
  'CameraScreen.tsx',
])('%s prend l’en-tête commun, et n’en dessine pas un autre', (f) => {
  const code = lire(f);
  expect(code).toMatch(/<EnTetePage/);
  expect(code).not.toMatch(/accessibilityLabel="Retour"|videBarre|paddingTop: 58/);
});

it('la page « Plan vierge » aussi, dans le plan', () => {
  expect(lire('ResultScreen.tsx')).toMatch(/<EnTetePage titre=\{pageVierge \? 'Plan vierge'/);
});

it('« Mes plans » tombe à la même hauteur', () => {
  expect(lire('LibraryScreen.tsx')).toContain(`paddingTop: marges.top + ${HAUT_EN_TETE}`);
});

it('le retour se touche sur 44 points, et le titre se centre entre deux côtés égaux', () => {
  const retour = jest.fn();
  let t!: ReactTestRenderer;
  act(() => {
    t = renderer.create(
      <EnTetePage titre="Profil" onRetour={retour}>
        <RondBarre accessibilityLabel="Poser une question" onPress={() => {}}>
          <Text>?</Text>
        </RondBarre>
      </EnTetePage>,
    );
  });
  // Le rond commun de l'app, à sa taille de page : retour et gestes de droite sont jumeaux.
  const [b, aide] = t.root.findAllByType(BoutonRond);
  for (const rond of [b, aide]) expect(rond.props.lieu).toBe('page');
  expect(GRAND_ROND).toBe(44);
  act(() => b.props.onPress());
  expect(retour).toHaveBeenCalled();
  const [gauche, , droite] = (t.toJSON() as any).children;
  expect(StyleSheet.flatten(gauche.props.style).flex).toBe(1);
  expect(StyleSheet.flatten(droite.props.style).flex).toBe(1);
  act(() => t.unmount());
});
