/**
 * LES NOTIFICATIONS, TROIS RETOUCHES DE LA REVUE.
 *
 *   — LA DATE COURTE coupait le mois à quatre lettres et posait un point :
 *     « 10 octo. », « 3 mars. », « 5 mai. » — faux huit mois sur douze ;
 *   — LA CORBEILLE ROUGE dépassait en liseré aux coins des cartes, au repos :
 *     le même défaut avait été corrigé sur la liste des plans (voir
 *     `GlisserPourSupprimer`), pas ici ;
 *   — ET CE QU'ON CACHE À L'ŒIL, iOS LE CACHE À VOICEOVER. La corbeille
 *     éteinte n'est plus dans son parcours : la ligne porte donc l'action
 *     « Supprimer », comme celles de la bibliothèque.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Animated, StyleSheet } from 'react-native';
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer';
import { NotificationsScreen, heureCourte } from '../src/screens/NotificationsScreen';
import { useNotifications } from '../src/store/notifications';
import { dark, light } from '../src/theme';

describe('la date courte', () => {
  it.each([
    'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.',
  ].map((mot, mois) => [mot, mois] as const))('%s', (mot, mois) => {
    const date = new Date(2026, mois, 10, 12).getTime();
    expect(heureCourte(date, date + 40 * 86400000)).toBe(`10 ${mot}`);
  });
});

describe('la corbeille', () => {
  let arbre: TestRenderer.ReactTestRenderer;
  const avant = global.fetch;
  beforeEach(() => {
    jest.useFakeTimers();
    /*
      LE RESSORT ARRIVE TOUT DE SUITE : au pilote natif, la valeur vit côté
      iPhone, et le banc la verrait figée où le doigt l'a laissée.
    */
    jest.spyOn(Animated, 'spring').mockImplementation(((v: Animated.Value, o: { toValue: number }) => ({
      start: (fin?: () => void) => {
        v.setValue(o.toValue);
        fin?.();
      },
    })) as never);
    global.fetch = jest.fn(async () => ({ ok: false, json: async () => null })) as never;
    useNotifications.setState({ charge: true, recus: [], lus: [], supprimes: [], enCours: false });
    act(() => {
      arbre = TestRenderer.create(<NotificationsScreen />);
    });
  });
  afterEach(() => {
    act(() => arbre.unmount());
    global.fetch = avant;
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  const plat = (n: ReactTestInstance) =>
    (typeof n.props.style === 'function' ? {} : StyleSheet.flatten(n.props.style) ?? {}) as {
      backgroundColor?: string; opacity?: number;
    };
  const corbeille = () =>
    arbre.root.findAll((n) => n.props?.accessibilityLabel === 'Supprimer Bienvenue sur EchoPlan' && typeof n.props.onPress === 'function')[0];
  /** Ce qu'on voit du fond rouge, de 0 à 1 : lui et tout ce qui le porte. */
  const rouge = () => {
    let n: ReactTestInstance | null = corbeille();
    while (n && !(typeof n.type === 'string' && [light.danger, dark.danger].includes(plat(n).backgroundColor ?? ''))) n = n.parent;
    return plat(n!).opacity ?? 1;
  };
  const ligne = () =>
    arbre.root.findAll((n) => /^(Non lue, )?Bienvenue sur EchoPlan$/.test(n.props?.accessibilityLabel ?? '') && typeof n.props.onPress === 'function')[0];

  /*
    UN DOIGT CRÉDIBLE : `PanResponder` ignore l'état qu'on lui passe et le
    recalcule depuis l'archive des touchers (voir `doigt.test.tsx`).
  */
  let heure = 1000;
  const evenement = (x: number, depuis: number) => {
    heure += 100;
    const p = {
      touchActive: true,
      startPageX: 300, startPageY: 200, startTimeStamp: 1000,
      previousPageX: depuis, previousPageY: 200, previousTimeStamp: heure - 100,
      currentPageX: x, currentPageY: 200, currentTimeStamp: heure,
    };
    return {
      nativeEvent: { touches: [{}], changedTouches: [{}], pageX: x, pageY: 200 },
      touchHistory: { touchBank: [p], numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: heure },
    };
  };
  const glisser = (dx: number) => {
    let n: ReactTestInstance | null = ligne();
    while (n && typeof n.props.onResponderMove !== 'function') n = n.parent;
    const g = n!.props;
    act(() => {
      g.onStartShouldSetResponderCapture?.(evenement(300, 300));
      g.onResponderGrant(evenement(300, 300));
      g.onResponderMove(evenement(300 + dx, 300));
    });
    return () => act(() => {
      g.onResponderRelease(evenement(300 + dx, 300 + dx));
      jest.advanceTimersByTime(1500);
    });
  };

  it('au repos, rien de rouge', () => {
    expect(rouge()).toBe(0);
  });

  it('dès que la ligne glisse, elle est là — et elle le reste, ouverte', () => {
    const lacher = glisser(-80);
    expect(rouge()).toBe(1);
    lacher();
    expect(rouge()).toBe(1);
    expect(useNotifications.getState().supprimes).toEqual([]);
    act(() => corbeille().props.onPress());
    act(() => jest.advanceTimersByTime(600));
    expect(useNotifications.getState().supprimes).toContain('bienvenue');
  });

  it('un petit glissé se referme, et le rouge s’efface avec lui', () => {
    glisser(-20)();
    expect(rouge()).toBe(0);
  });

  it('VoiceOver supprime depuis la ligne, par une action', () => {
    const l = ligne();
    expect(l.props.accessibilityActions).toEqual([{ name: 'supprimer', label: 'Supprimer' }]);
    act(() => l.props.onAccessibilityAction({ nativeEvent: { actionName: 'autre' } }));
    act(() => jest.advanceTimersByTime(600));
    expect(useNotifications.getState().supprimes).toEqual([]);
    act(() => l.props.onAccessibilityAction({ nativeEvent: { actionName: 'supprimer' } }));
    act(() => jest.advanceTimersByTime(600));
    expect(useNotifications.getState().supprimes).toContain('bienvenue');
  });
});
