/** Contrôle design du 30/12 : ce qui avait été refusé, et ne doit pas revenir. */
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { getStyles } from '../src/screens/result/styles';
import { light } from '../src/theme';
import { RangeeDActions } from '../src/components/StripBar';
import { pagesDeGestes } from '../src/ui/pagesDeGestes';
import { sansLaPiece } from '../src/components/DiagnosticSheet';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

describe('la rangée des gestes', () => {
  const GESTES = [
    [56, 40, 58, 44, 46, 52, 50, 48],
    [62, 38, 40, 48, 44],
    [70, 70, 70, 70, 70, 70],
  ];
  it.each([210, 230, 245, 260, 271, 290, 320])('à %i points, à chaque page, aucun geste coupé par une flèche', (large) => {
    for (const largeurs of GESTES) {
      const { gauches, arrets, large: fin } = pagesDeGestes(largeurs, large);
      arrets.forEach((x, p) => {
        const gaucheLibre = p === 0 ? x : x + 40;
        const droiteLibre = p === arrets.length - 1 ? x + large : x + large - 38;
        largeurs.forEach((l, k) => {
          const entier = gauches[k] >= gaucheLibre - 0.01 && gauches[k] + l <= droiteLibre + 0.01;
          const cache = gauches[k] >= droiteLibre - 0.01 || gauches[k] + l <= gaucheLibre + 0.01;
          expect(entier || cache).toBe(true);
        });
      });
      // Tous les gestes se voient, à une page ou une autre, et la dernière s'atteint.
      expect(fin - large).toBeGreaterThanOrEqual(arrets[arrets.length - 1] - 0.01);
      expect(gauches).toHaveLength(largeurs.length);
    }
  });

  it('la flèche mène à la page suivante, puis revient', () => {
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(
        <RangeeDActions styles={getStyles(light) as never}>
          {GESTES[0].map((_, k) => (
            <Text key={k}>{`g${k}`}</Text>
          ))}
        </RangeeDActions>,
      );
    });
    const liste = () => t.root.findByType(ScrollView);
    const nomme = (l: string) => t.root.findAll((n) => n.props.accessibilityLabel === l && typeof n.props.onPress === 'function');
    act(() => liste().props.onLayout({ nativeEvent: { layout: { width: 245, height: 60 } } }));
    const cases = liste().findAllByType(View).filter((n) => typeof n.props.onLayout === 'function');
    act(() => GESTES[0].forEach((l, k) => cases[k].props.onLayout({ nativeEvent: { layout: { width: l, x: 0 } } })));
    expect(nomme('Voir les autres gestes').length).toBeGreaterThan(0);
    expect(nomme('Revenir aux premiers gestes')).toHaveLength(0);
    const { arrets } = pagesDeGestes(GESTES[0], 245);
    expect(liste().props.snapToOffsets).toEqual(arrets);
    act(() => liste().props.onScroll({ nativeEvent: { contentOffset: { x: arrets[arrets.length - 1] } } }));
    expect(nomme('Voir les autres gestes')).toHaveLength(0);
    expect(nomme('Revenir aux premiers gestes').length).toBeGreaterThan(0);
    act(() => t.unmount());
  });
});

describe('le contrôle ne répète pas la pièce sous son nom', () => {
  it('retire le nom en tête, et rien d’autre', () => {
    expect(sansLaPiece('Séjour : 14 socles, soit 2 circuits', 'Séjour')).toBe('14 socles, soit 2 circuits');
    expect(sansLaPiece('Séjour : prise manquante', 'Séjour')).toBe('Prise manquante');
    expect(sansLaPiece('Le plan est ouvert', 'Séjour')).toBe('Le plan est ouvert');
  });
});
