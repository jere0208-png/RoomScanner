/**
 * LA TOUCHE EN GELÉE — demande du patron du 30/12/2026 : s'enfoncer sous le doigt,
 * puis rebondir. Elle ne rebondit que si l'appui compte, et jamais quand le
 * téléphone demande de réduire les animations.
 */
import React from 'react';
import { Animated, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import * as Mouvement from '../src/ui/useReduceMotion';
import { echelleEnfoncee, Presse } from '../src/components/Presse';

type Appel = { vers: number; amorti: number };
let ressorts: Appel[] = [];
let ombre: jest.SpyInstance;
beforeEach(() => {
  ressorts = [];
  ombre = jest.spyOn(Animated, 'spring').mockImplementation(((_v: unknown, c: { toValue: number; damping: number; useNativeDriver: boolean }) => {
    // Le fil natif, toujours : c'est ce qui la garde fluide pendant un calcul.
    expect(c.useNativeDriver).toBe(true);
    ressorts.push({ vers: c.toValue, amorti: c.damping });
    return { start: () => {}, stop: () => {}, reset: () => {} };
  }) as never);
});
afterEach(() => {
  ombre.mockRestore();
  jest.restoreAllMocks();
});

const doigt = (cote: number) => ({ currentTarget: { getBoundingClientRect: () => ({ width: cote, height: 44 }) } });
const monter = (props: object = {}) => {
  const onPress = jest.fn();
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(
      <Presse onPress={onPress} {...props}>
        <Text>Ajouter</Text>
      </Presse>,
    );
  });
  const p = t.root.findByType(Presse).children[0] as TestRenderer.ReactTestInstance;
  return { t, onPress, p: p.props as Record<'onPressIn' | 'onPressOut' | 'onPress', (e?: unknown) => void> };
};
/** Un ressort peu amorti dépasse son but : c'est lui qui fait trembler. */
const rebondit = () => ressorts.some((r) => r.vers === 1 && r.amorti < 20);

it('s’enfonce de quelques points, petite ou grande', () => {
  expect(44 * (1 - echelleEnfoncee(44))).toBeGreaterThan(4);
  expect(44 * (1 - echelleEnfoncee(44))).toBeLessThan(7);
  expect(340 * (1 - echelleEnfoncee(340))).toBeLessThan(13);
  const { p } = monter();
  p.onPressIn(doigt(44));
  expect(ressorts.map((r) => r.vers)).toEqual([echelleEnfoncee(44), echelleEnfoncee(44)]);
});

it.each(['valider avant de relever', 'relever avant de valider'])('rebondit quand l’appui compte : %s', (ordre) => {
  const { p, onPress } = monter();
  p.onPressIn(doigt(44));
  if (ordre.startsWith('valider')) {
    p.onPress();
    p.onPressOut();
  } else {
    p.onPressOut();
    p.onPress();
  }
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(rebondit()).toBe(true);
});

it('revient sans rebondir quand le doigt défile ou ressort', () => {
  const { p } = monter();
  p.onPressIn(doigt(340));
  p.onPressOut();
  expect(rebondit()).toBe(false);
  expect(ressorts.at(-1)!.vers).toBe(1);
});

it('« Réduire les animations » : elle pâlit, rien ne bouge', () => {
  jest.spyOn(Mouvement, 'reduireLesAnimations').mockReturnValue(true);
  const { p } = monter();
  p.onPressIn(doigt(44));
  p.onPress();
  p.onPressOut();
  expect(ressorts.every((r) => r.vers === 1 && r.amorti >= 20)).toBe(true);
});

it('ne refait pas son style à chaque rendu, et garde son voile propre', () => {
  const { t } = monter({ style: { opacity: 0.6 } });
  const lire = () => (t.root.findByType(Presse).children[0] as TestRenderer.ReactTestInstance).props.style[1];
  const avant = lire();
  act(() => t.update(<Presse style={{ opacity: 0.6 }}><Text>Autre</Text></Presse>));
  expect(lire()).toBe(avant);
  expect(avant.opacity.__getValue()).toBeCloseTo(0.6, 5);
});
