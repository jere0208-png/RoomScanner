/**
 * UNE LAMPE NOIRE SE VOIT SUR UNE CASE NOIRE — superviseur design, 02/01/2027 :
 * sur la carte des lampes, en thème sombre, la suspension noire n'avait plus que
 * son ampoule. Toutes les lampes, dans toutes leurs finitions, et tout le
 * catalogue des meubles, sur la case du thème sombre.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}), removeItem: jest.fn(async () => {}) }));
jest.mock('../src/ui/fileVignettes', () => ({ apresLaPremiereImage: (f: () => void) => { f(); return () => {}; } }));
let mockSombre = true;
jest.mock('../src/theme', () => {
  const t = jest.requireActual('../src/theme');
  return { ...t, useTheme: () => (mockSombre ? t.dark : t.light) };
});
const mockDemandes: boolean[] = [];
jest.mock('../src/geometry/vignetteLuminaire', () => {
  const v = jest.requireActual('../src/geometry/vignetteLuminaire');
  return { ...v, vignetteDuLuminaireEnCache: (_l: unknown, _w: number, _h: number, _f: boolean, sombre: boolean) => { mockDemandes.push(sombre); return 'x'; } };
});

import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { VignetteLuminaire } from '../src/components/VignetteLuminaire';
import { CATALOG_ITEMS } from '../src/geometry/catalogue';
import { LUMINAIRES, luminaireDe } from '../src/geometry/luminaires';
import { rendreLeMeuble, type ImageRGBA } from '../src/geometry/vignette3d';
import { rendreLeLuminaire } from '../src/geometry/vignetteLuminaire';
import { dark } from '../src/theme';

const canal = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const clarte = (r: number, g: number, b: number) => 0.2126 * canal(r / 255) + 0.7152 * canal(g / 255) + 0.0722 * canal(b / 255);
const CASE = clarte(...([1, 3, 5].map((k) => parseInt(dark.surfaceSunken.slice(k, k + 2), 16)) as [number, number, number]));
/** La part de son dessin qui se distingue de la case. */
const vu = ({ pixels }: ImageRGBA): number => {
  let [n, bon] = [0, 0];
  for (let k = 0; k < pixels.length; k += 4) {
    if (pixels[k + 3] < 230) continue;
    const c = clarte(pixels[k], pixels[k + 1], pixels[k + 2]);
    n++;
    if ((Math.max(c, CASE) + 0.05) / (Math.min(c, CASE) + 0.05) > 1.5) bon++;
  }
  return bon / n;
};

it('chaque lampe, dans chaque finition', () => {
  const perdues = LUMINAIRES.flatMap((m) =>
    m.finitions.flatMap((f) => {
      const l = luminaireDe({ modele: m.id, finition: f.id }, m.points[0], { hauteur: 2.5 });
      return vu(rendreLeLuminaire(l, 81, 81, false, true)) < 0.6 ? [`${m.nom}, ${f.nom}`] : [];
    }),
  );
  expect(perdues).toEqual([]);
});

it('chaque meuble du catalogue', () => {
  const perdus = CATALOG_ITEMS.filter((i) => vu(rendreLeMeuble({ key: i.key, category: i.category, w: i.w, d: i.d, h: i.h, sombre: true }, 74, 52)) < 0.55).map((i) => i.label);
  expect(perdus).toEqual([]);
});

it('la vignette le demande d’elle-même en thème sombre, sauf sur une case restée claire', () => {
  const l = luminaireDe({ modele: LUMINAIRES[0].id }, LUMINAIRES[0].points[0], { hauteur: 2.5 });
  const demande = (n: React.ReactElement) => {
    mockDemandes.length = 0;
    act(() => { renderer.create(n); });
    return [...new Set(mockDemandes)];
  };
  mockSombre = true;
  expect(demande(<VignetteLuminaire luminaire={l} largeur={54} hauteur={54} />)).toEqual([true]);
  expect(demande(<VignetteLuminaire luminaire={l} largeur={54} hauteur={54} caseClaire />)).toEqual([false]);
  mockSombre = false;
  expect(demande(<VignetteLuminaire luminaire={l} largeur={54} hauteur={54} />)).toEqual([false]);
});
