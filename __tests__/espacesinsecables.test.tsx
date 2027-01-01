/**
 * RIEN NE COMMENCE UNE LIGNE PAR « : » — ni par « ? », « » » ou « m ».
 *
 * Vu à 200 % : « Retirer « / Chambre » ? », « Côté chambre seulement / :
 * l'autre face… ». La règle tient à un seul endroit, `Texte` ; cette épreuve
 * garde aussi la porte : un fichier neuf qui écrirait avec le texte de React
 * Native la contournerait sans que personne le voie.
 */
jest.unmock('../src/components/Texte');

import * as fs from 'fs';
import * as path from 'path';
import React from 'react';
import { Text as TexteNatif } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { Text } from '../src/components/Texte';
import { tenirLesSignes } from '../src/ui/insecable';

const N = '\u00a0';

function ecrit(e: React.ReactElement): string {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(e);
  });
  const lire = (n: TestRenderer.ReactTestRendererJSON | string): string =>
    typeof n === 'string' ? n : (n.children ?? []).map(lire).join('');
  const mot = lire(t.toJSON() as TestRenderer.ReactTestRendererJSON);
  act(() => t.unmount());
  return mot;
}

describe('la règle', () => {
  it.each([
    ['Retirer « Chambre » ?', `Retirer «${N}Chambre${N}»${N}?`],
    ['Côté chambre : l’autre face', `Côté chambre${N}: l’autre face`],
    ['Mur retiré ; annuler !', `Mur retiré${N}; annuler${N}!`],
    ['4 × 2,50 m sur 12 m², 45 °', `4 × 2,50${N}m sur 12${N}m², 45${N}°`],
    ['Bain : 60 cm, 230 V, 16 A.', `Bain${N}: 60${N}cm, 230${N}V, 16${N}A.`],
    ['7,99 € par mois, soit 20 %', `7,99${N}€ par mois, soit 20${N}%`],
  ])('« %s »', (texte, attendu) => {
    expect(tenirLesSignes(texte)).toBe(attendu);
    expect(tenirLesSignes(texte)).toHaveLength(texte.length);
  });

  it('laisse le reste passer à la ligne', () => {
    for (const t of ['2 murs', '3 spots', '6 places', 'Cuisine, 2 fenêtres', '10:30', 'Plan 2 mais pas 3']) {
      expect(tenirLesSignes(t)).toBe(t);
    }
  });
});

describe('le texte de l’app', () => {
  it('tient une phrase écrite d’un bloc', () => {
    expect(ecrit(<Text>Jeter le plan ?</Text>)).toBe(`Jeter le plan${N}?`);
  });

  it('et une phrase en morceaux, sans en changer un seul', () => {
    const n = 12;
    const nom = 'Chambre';
    expect(ecrit(<Text>{n} m, « {nom} » : fait</Text>)).toBe(`12${N}m, «${N}Chambre${N}»${N}: fait`);
    // Un mot en gras au milieu garde sa place, et le nombre reste un nombre.
    expect(ecrit(<Text>Pièce <Text>Salon</Text> : {n} m²</Text>)).toBe(`Pièce Salon${N}: 12${N}m²`);
  });

  it('passe tout le reste au texte de l’iPhone', () => {
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(<Text numberOfLines={1} maxFontSizeMultiplier={1.2} testID="x">Oui</Text>);
    });
    expect(t.root.findByType(TexteNatif).props).toMatchObject({ numberOfLines: 1, maxFontSizeMultiplier: 1.2, testID: 'x' });
    act(() => t.unmount());
  });
});

describe('les textes neufs', () => {
  const RACINE = path.join(__dirname, '..');
  const fichiers = (d: string): string[] =>
    fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
      const p = path.join(d, e.name);
      return e.isDirectory() ? fichiers(p) : /\.tsx?$/.test(e.name) ? [p] : [];
    });
  const nus = (src: string) => /import\s[^;]*\{[^}]*(?<![\w])Text(?![\w])[^}]*\}\s*from 'react-native';/.test(src);

  it('s’écrivent tous avec `components/Texte`', () => {
    const fautifs = [path.join(RACINE, 'App.tsx'), ...fichiers(path.join(RACINE, 'src'))]
      .filter((f) => path.basename(f) !== 'Texte.tsx' && nus(fs.readFileSync(f, 'utf8')))
      .map((f) => path.relative(RACINE, f));
    // Un nom ici ? Importez `Text` de `components/Texte`, pas de 'react-native'.
    expect(fautifs).toEqual([]);
  });

  it('et l’épreuve reconnaît encore un fautif', () => {
    expect(nus("import { StyleSheet, Text, View } from 'react-native';")).toBe(true);
    expect(nus("import {\n  Text,\n  View,\n} from 'react-native';")).toBe(true);
    expect(nus("import { TextInput, View } from 'react-native';")).toBe(false);
  });

  /**
   * `Animated.Text` échappe à `Texte` : il n'a droit qu'à un mot sans signe.
   * Une phrase qui passe à la ligne s'écrit dans un `Text`, sous une
   * `Animated.View` qui porte le mouvement.
   */
  it('un texte animé ne porte ni signe double ni guillemet', () => {
    const fautifs = fichiers(path.join(RACINE, 'src')).flatMap((f) =>
      [...fs.readFileSync(f, 'utf8').matchAll(/<Animated\.Text\b[\s\S]*?<\/Animated\.Text>/g)]
        .map((m) => m[0].slice(m[0].lastIndexOf('>', m[0].lastIndexOf('</')) + 1))
        .filter((mot) => tenirLesSignes(mot.replace(/\{[^}]*\}/g, '')) !== mot.replace(/\{[^}]*\}/g, ''))
        .map((mot) => `${path.basename(f)} : ${mot.trim()}`),
    );
    expect(fautifs).toEqual([]);
  });
});
