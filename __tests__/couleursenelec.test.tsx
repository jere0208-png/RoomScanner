/**
 * LE PLAN DE L'ÉLECTRICIEN A SES COULEURS — demande du patron (02/01/2027) :
 * « pourquoi le plan d'exemple ne possède pas les couleurs en 2D pour
 * différencier les pièces ? ». En mode Électricité tous les sols étaient
 * blancs, à l'écran, dans « Mes plans » et au PDF ; en sombre, même hors
 * électricité, les neuf teintes n'étaient qu'un seul gris.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import { Polygon } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { appartementExemple } from '../src/data/exemple';
import { buildScanPdf } from '../src/export/pdf';
import { PlanThumb } from '../src/screens/LibraryScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { dark, light, type Palette } from '../src/theme';
import { encreElectrique } from '../src/ui/encreElec';
import { SOLS } from '../src/ui/habillage';
import { pastelDeLaPiece } from '../src/ui/teintesDesPieces';

const canaux = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const lineaire = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = (hex: string) => {
  const [r, g, b] = canaux(hex).map(lineaire);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
/** L'écart que l'œil voit entre deux teintes (CIE Lab) : 1 se devine à peine, 4 se voit sans chercher. */
const ecart = (a: string, b: string) => {
  const lab = (hex: string) => {
    const [r, g, b2] = canaux(hex).map(lineaire);
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const [x, y, z] = [(0.4124 * r + 0.3576 * g + 0.1805 * b2) / 0.95047, 0.2126 * r + 0.7152 * g + 0.0722 * b2, (0.0193 * r + 0.1192 * g + 0.9505 * b2) / 1.08883].map(f);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  const [p, q] = [lab(a), lab(b)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};

const ex = appartementExemple();
const NOMS = ex.rooms.map((r) => r.name!);
const THEMES: ['clair' | 'sombre', Palette][] = [['clair', light], ['sombre', dark]];
let arbre: TestRenderer.ReactTestRenderer | null = null;
beforeAll(() => useUsage.setState({ modeElec: true }));
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

/** Les sols du plan, pièce par pièce. */
function solsDuPlan(mode: 'clair' | 'sombre', calques: { showFixtures?: boolean; showCeiling?: boolean }, decor: Record<string, unknown> = {}) {
  act(() => {
    useScanStore.setState({
      ...ex, rooms: ex.rooms.map((r) => ({ ...r, ...decor })), photos: [], notes: [], mesures: [], niveauCourant: 0, showSurfaces: true,
      themePref: mode === 'clair' ? 'light' : 'dark',
    } as never);
    arbre = TestRenderer.create(
      <FloorplanEditor showMeasures={false} editable={false} selectedWallId={null} onSelectWall={() => {}} {...calques} />,
    );
  });
  act(() => arbre!.root.findAllByType(View)[0].props.onLayout?.({ nativeEvent: { layout: { width: 393, height: 600 } } }));
  return arbre!.root.findAllByType(Polygon).filter((p) => p.props.stroke === 'none').map((p) => String(p.props.fill));
}

describe.each(THEMES)('en %s', (mode, palette) => {
  const teinte = (nom: string) => pastelDeLaPiece(nom, null, mode === 'sombre' ? palette.surface : undefined);

  it.each([
    ['appareillage et plafond', { showFixtures: true, showCeiling: true }],
    ['appareillage seul', { showFixtures: true }],
    ['plafond seul', { showCeiling: true }],
  ])('%s : chaque pièce de l’exemple garde la teinte de son usage', (_, calques) => {
    const sols = solsDuPlan(mode, calques);
    for (const nom of NOMS) expect([nom, sols.includes(teinte(nom))]).toEqual([nom, true]);
  });

  it('deux pièces voisines se distinguent d’un coup d’œil, et du fond', () => {
    // Une pièce d'usages différents : l'exemple, et tout ce qu'un autre logement ajoute.
    const tous = [...NOMS, 'Cuisine', 'Balcon', 'Pièce 4'];
    for (const [i, a] of tous.entries()) {
      expect([a, ecart(teinte(a), palette.surface) >= 4]).toEqual([a, true]);
      for (const b of tous.slice(i + 1)) expect([a, b, ecart(teinte(a), teinte(b)) >= 4]).toEqual([a, b, true]);
    }
  });

  it('l’encre électrique s’y lit comme un texte, sols de « Décorer » compris', () => {
    const encre = encreElectrique(palette);
    for (const n of [...NOMS, 'WC', 'Balcon', 'Garage', 'Cuisine']) expect([n, contraste(encre, teinte(n)) >= 4.5]).toEqual([n, true]);
    for (const decor of [...SOLS.slice(1).map((s) => ({ sol: s.cle })), { solTeinte: '#101010' }, { solTeinte: '#FF0000' }, { solTeinte: '#FFFFFF' }]) {
      const [sol] = solsDuPlan(mode, { showFixtures: true }, decor);
      act(() => arbre?.unmount());
      expect([decor, contraste(encre, sol) >= 4.5]).toEqual([decor, true]);
    }
  });

  it('un sol choisi dans « Décorer » se voit aussi sur le plan électrique', () => {
    const sols = solsDuPlan(mode, { showFixtures: true }, { sol: 'chene' });
    for (const neutre of [palette.surface, teinte('Chambre')]) expect(sols).not.toContain(neutre);
  });

  it('la vignette de « Mes plans » a les mêmes', () => {
    const scan = { id: 'v', name: 'Appartement exemple', createdAt: 1, updatedAt: 1, modelPath: null, ...ex };
    act(() => {
      arbre = TestRenderer.create(<PlanThumb scan={scan as never} c={palette} />);
    });
    const sols = arbre!.root.findAllByType(Polygon).map((p) => String(p.props.fill));
    expect([...sols].sort()).toEqual(NOMS.map(teinte).sort());
  });
});

it('le PDF de l’électricien aussi', () => {
  const pdf = Buffer.from(buildScanPdf({ name: 'Essai', ...ex, modeElec: true } as never, false, { metre: false })).toString('latin1');
  for (const nom of NOMS) {
    const rgb = canaux(pastelDeLaPiece(nom, null)).map((v) => String(Number(v.toFixed(2)))).join(' ');
    expect([nom, pdf.includes(`${rgb} rg`)]).toEqual([nom, true]);
  }
});
