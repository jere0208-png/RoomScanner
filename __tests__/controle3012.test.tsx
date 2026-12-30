/** Contrôle design du 30/12 : ce qui avait été refusé, et ne doit pas revenir. */
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { getStyles } from '../src/screens/result/styles';
import { light } from '../src/theme';
import { RangeeDActions } from '../src/components/StripBar';
import { sansLaPiece } from '../src/components/DiagnosticSheet';
import { cotesExterieures } from '../src/geometry/cotes3d';
import type { WallSeg } from '../src/geometry/floorplan';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

describe('la rangée des gestes', () => {
  /** L'écart posé entre des gestes de ces largeurs, dans un bandeau de `large` points. */
  const ecartPour = (largeurs: number[], large: number) => {
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(
        <RangeeDActions styles={getStyles(light) as never}>
          {largeurs.map((_, k) => (
            <Text key={k}>{`g${k}`}</Text>
          ))}
        </RangeeDActions>,
      );
    });
    const liste = t.root.findByType(ScrollView);
    act(() => liste.props.onLayout({ nativeEvent: { layout: { width: large, height: 60 } } }));
    const cases = liste.findAllByType(View).filter((n) => typeof n.props.onLayout === 'function');
    act(() => largeurs.forEach((l, k) => cases[k].props.onLayout({ nativeEvent: { layout: { width: l, x: 0 } } })));
    const st = [t.root.findByType(ScrollView).props.contentContainerStyle].flat(9).filter(Boolean);
    const g = Object.assign({}, ...st).gap as number;
    act(() => t.unmount());
    return g;
  };

  it.each([230, 245, 260, 271, 290])('à %i points, aucun geste coupé par la flèche', (large) => {
    const largeurs = [56, 40, 58, 44, 46, 52, 50];
    const g = ecartPour(largeurs, large);
    let gauche = 0;
    for (const l of largeurs) {
      // Tout entier avant la flèche, ou caché sous elle (à une lettre près : rien ne se lit).
      expect(gauche + l <= large - 38 || gauche >= large - 38 - 0.01).toBe(true);
      gauche += l + g;
    }
  });

  it('quand tout tient, l’écart reste celui de toujours', () => {
    expect(ecartPour([50, 50, 50], 300)).toBe(7);
  });
});

describe('le contrôle ne répète pas la pièce sous son nom', () => {
  it('retire le nom en tête, et rien d’autre', () => {
    expect(sansLaPiece('Séjour : 14 socles, soit 2 circuits', 'Séjour')).toBe('14 socles, soit 2 circuits');
    expect(sansLaPiece('Séjour : prise manquante', 'Séjour')).toBe('Prise manquante');
    expect(sansLaPiece('Le plan est ouvert', 'Séjour')).toBe('Le plan est ouvert');
  });
});

describe('les cotes de la maquette vue du dessus', () => {
  const mur = (id: string, ax: number, az: number, bx: number, bz: number) =>
    ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as unknown as WallSeg;
  const murs = [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0)];
  const pieces = [{ surface: { pts: murs.map((m) => m.a) } }] as never;
  const hauteurs = (dessus: boolean) =>
    cotesExterieures(murs, pieces, { x: 0, z: 1 }, undefined, 'gauche', dessus)
      .filter((k) => k.genre === 'longueur')
      .map((k) => k.a.y);
  it('toutes au faîte : aucune ne glisse sous le noir des murs', () => {
    expect(new Set(hauteurs(true))).toEqual(new Set([2.5]));
    expect(hauteurs(false)).toContain(0);
  });
});
