/**
 * EN PLEIN SOLEIL : 4,5:1 POUR TOUT MOT, SOLS DES PIÈCES COMPRIS.
 *
 * Mesuré dans l'image, au banc : en sombre la surface d'une pièce tenait
 * 4,4:1 sur son sol, ses dimensions 3,6:1, et le bleu d'un mot 3,7:1 dans sa
 * pastille ; en clair, le nom d'une pièce choisie 4,3:1.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import * as fs from 'fs';
import * as path from 'path';
import { SURFACE_BOUTON_SOMBRE, dark, light, type Palette } from '../src/theme';
import { ACCENTS, paletteTeintee } from '../src/ui/accents';
import { pastelDeLaPiece } from '../src/ui/teintesDesPieces';

const lum = (hex: string) => {
  const v = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
/** Les fonds où ce mot ne tient pas. */
const perdus = (mot: string, fonds: string[]) => fonds.map((f) => `${f} ${ratio(mot, f).toFixed(2)}`).filter((l) => Number(l.split(' ')[1]) < 4.5);

const USAGES = ['Séjour', 'Chambre', 'Cuisine', 'Bureau', 'Salle d’eau', 'WC', 'Entrée', 'Balcon', 'Pièce 4'];
const MODES: ['clair' | 'sombre', Palette, string | undefined, string[]][] = [
  ['clair', light, undefined, []],
  ['sombre', dark, dark.surface, [SURFACE_BOUTON_SOMBRE]],
];

describe.each(MODES)('en %s', (mode, palette, fondSombre, boutons) => {
  const sols = USAGES.map((n) => pastelDeLaPiece(n, null, fondSombre));

  it('le nom et la surface d’une pièce, sur chaque sol', () => {
    expect(perdus(palette.ink, sols)).toEqual([]);
    expect(perdus(palette.inkSoft, sols)).toEqual([]);
  });

  it.each(ACCENTS.map((a) => a.cle))('un mot à la teinte %s, partout où il se pose', (cle) => {
    const c = paletteTeintee(palette, cle, mode);
    expect(perdus(c.bleuTexte, [...sols, c.bg, c.surface, c.surfaceSunken, c.blueSoft, ...boutons])).toEqual([]);
  });
});

it('l’accent d’origine et le thème disent le même bleu de texte', () => {
  expect(ACCENTS[0].clair.bleuTexte).toBe(light.bleuTexte);
  expect(ACCENTS[0].sombre.bleuTexte).toBe(dark.bleuTexte);
});

/** Un style de mot neuf prend `bleuTexte`. Deux exceptions, posées sur du blanc même en sombre. */
it('aucun mot ne s’écrit avec le bleu des boutons', () => {
  const fichiers = (d: string): string[] =>
    fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
      const p = path.join(d, e.name);
      return e.isDirectory() ? fichiers(p) : /\.tsx?$/.test(e.name) ? [p] : [];
    });
  const fautifs = fichiers(path.join(__dirname, '..', 'src')).flatMap((f) =>
    fs.readFileSync(f, 'utf8').split('\n')
      .filter((l) => /\bcolor: (c|teinte|palette)\.blue\b/.test(l) && !/watermarkAccent|actionTexteFete/.test(l))
      .map((l) => `${path.basename(f)} ${l.trim()}`),
  );
  expect(fautifs).toEqual([]);
});
