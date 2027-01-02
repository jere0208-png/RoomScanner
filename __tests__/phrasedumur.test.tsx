/**
 * « TOUCHEZ UN MUR… » NE TOUCHE PAS LA MAQUETTE — superviseur design,
 * 02/01/2027, à 375 : le coin du toit passait dans la phrase. La maquette, en
 * tournant, monte à douze points du haut de sa vue : la phrase finit avant.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
let mockEcran = { width: 393, height: 852, fontScale: 1, scale: 3 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: () => mockEcran }));

import React from 'react';
import { StyleSheet, type ViewStyle } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { DecorSheet, MUR_A_PEINDRE, PieceTournante, TOUCHEZ_UN_MUR } from '../src/components/DecorSheet';
import { Text } from '../src/components/Texte';
import { appartementExemple } from '../src/data/exemple';
import { useScanStore } from '../src/store/scanStore';
import { largeurDuMot } from '../src/ui/feuilleDuPlan';
import type { ReactTestInstance } from 'react-test-renderer';

const plat = (n: ReactTestInstance) => (StyleSheet.flatten(n.props.style as never) ?? {}) as ViewStyle & { fontSize?: number };
/** L'air que la maquette laisse au-dessus d'elle dans sa vue, au pire de son tour. */
const AIR = 12;
beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

it.each([[375, 1], [393, 1], [430, 1], [375, 1.3], [393, 2], [430, 3]])('à %i points, caractères × %f', (width, fontScale) => {
  mockEcran = { width, height: 852, fontScale, scale: 3 };
  act(() => useScanStore.getState().reset());
  const ex = appartementExemple();
  act(() => useScanStore.setState({ screen: 'result', ...ex } as never));
  let t!: renderer.ReactTestRenderer;
  act(() => { t = renderer.create(<DecorSheet visible chercherMur={() => null} onMur={() => {}} onClose={() => {}} pieceInitiale={ex.rooms[0].id} />); });
  const mots = t.root.findAllByType(Text).find((n) => [TOUCHEZ_UN_MUR, MUR_A_PEINDRE].includes(n.props.children as string))!;
  let pose: ReactTestInstance = mots.parent!;
  while (plat(pose).position !== 'absolute') pose = pose.parent!;
  const corps = plat(mots).fontSize! * Math.min(fontScale, mots.props.maxFontSizeMultiplier as number);
  const large = width - 2 * 18 - Number(plat(pose).left) - Number(plat(pose).right);
  const n = Math.ceil((largeurDuMot(mots.props.children as string) * corps) / large);
  const bas = Number(plat(pose).top) + n * corps * 1.2;
  // Le haut de la vue de la maquette, dans le même cadre que la phrase.
  const vue = t.root.findByType(PieceTournante).parent!;
  let haut = 0;
  for (let v: ReactTestInstance | null = vue; v && v.props.testID !== 'cadre-photo-decor'; v = v.parent) if (typeof v.type === 'string') haut += Number(plat(v).top ?? 0);
  expect(bas).toBeLessThanOrEqual(haut + AIR);
  act(() => t.unmount());
});
