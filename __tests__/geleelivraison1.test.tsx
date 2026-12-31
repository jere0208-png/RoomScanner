/**
 * LA GELÉE SUR LES BOUTONS DE LA LIVRAISON 1 — la page de fin de scan, la fiche
 * d'un meuble et ses flèches, les pastilles d'une menuiserie et d'un mur (volets,
 * miroir, garde-corps). Une seule touche pour toute l'app : `Presse`.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import fs from 'fs';
import path from 'path';
import React from 'react';
import { Animated } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import type { ObjectData } from 'react-native-room-scan';
import { FinBoutons } from '../src/components/FinDuScan';
import { ObjectBar } from '../src/components/ObjectBar';
import { DELAI_EN_LISTE, Presse } from '../src/components/Presse';
import { StripBar } from '../src/components/StripBar';
import { getStyles } from '../src/screens/result/styles';
import type { FinDuScan } from '../src/store/finDuScan';
import { light } from '../src/theme';

const styles = getStyles(light) as unknown as Record<string, object>;
let ressorts: { vers: number; amorti: number; natif: boolean }[] = [];
let arbre: TestRenderer.ReactTestRenderer | null = null;
beforeEach(() => {
  jest.useFakeTimers();
  ressorts = [];
  jest.spyOn(Animated, 'spring').mockImplementation(((_v: unknown, c: { toValue: number; damping: number; useNativeDriver: boolean }) => {
    ressorts.push({ vers: c.toValue, amorti: c.damping, natif: c.useNativeDriver });
    return { start: () => {}, stop: () => {}, reset: () => {} };
  }) as never);
});
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  jest.restoreAllMocks();
  jest.useRealTimers();
});

type Doigt = Record<'onPressIn' | 'onPressOut' | 'onPress', ((e?: unknown) => void) | undefined> & { unstable_pressDelay?: number };
const monter = (e: React.ReactElement) => {
  act(() => {
    arbre = TestRenderer.create(e);
  });
  // L'entrée de la carte a son propre ressort : on ne compte que ceux du doigt.
  ressorts = [];
};
/** Ce que le doigt touche vraiment : la surface que `Presse` habille. */
const doigt = (nom: string): Doigt => {
  const [p] = arbre!.root.findAllByType(Presse).filter((n) => n.props.accessibilityLabel === nom);
  expect([nom, !!p]).toEqual([nom, true]);
  return (p.children[0] as TestRenderer.ReactTestInstance).props as Doigt;
};
const appuyer = (nom: string) =>
  act(() => {
    const d = doigt(nom);
    d.onPressIn?.();
    d.onPressOut?.();
    d.onPress?.();
  });
/** Le doigt part en glissant : la surface se relève, et l'appui n'est jamais dit. */
const glisser = (nom: string) =>
  act(() => {
    const d = doigt(nom);
    d.onPressIn?.();
    d.onPressOut?.();
  });
const rebondit = () => ressorts.some((r) => r.vers === 1 && r.amorti < 20);

const MEUBLE: ObjectData = {
  id: 'o1', category: 'storage', width: 1, depth: 0.6, height: 1,
  transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2, 0.5, 2, 1],
};
const fin = { genre: 'neuf', niveau: 0, incomplet: false, avant: null } as unknown as FinDuScan;
const ficheDuMeuble = (pas = jest.fn()) => (
  <ObjectBar object={MEUBLE} styles={styles} palette={light} onPrompt={() => {}} onResize={() => {}} onNudge={pas} onPlacer={() => {}} />
);
const bandeau = (
  <StripBar
    styles={styles}
    strong="1,20 × 1,15 m"
    note="fenêtre"
    actions={[
      { label: 'Volets de la fenêtre', mot: 'Volet', icone: 'M0 0', sansMot: true, onPress: () => {} },
      { label: 'Nature du mur', mot: 'Nature', icone: 'M0 0', sansMot: true, onPress: () => {} },
    ]}
  />
);

it.each([
  ['la page de fin de scan', <FinBoutons fin={fin} onRefaire={() => {}} onContinuer={() => {}} />, 'Continuer avec ce plan'],
  ['« Placer », sur la fiche d’un meuble', ficheDuMeuble(), 'Placer au centimètre'],
  ['une flèche de la fiche', ficheDuMeuble(), 'Déplacer vers le haut'],
  ['les volets', bandeau, 'Volets de la fenêtre'],
])('%s : la touche rebondit à l’appui, jamais quand le doigt glisse', (_ou, ecran, nom) => {
  monter(ecran);
  glisser(nom);
  expect(rebondit()).toBe(false);
  appuyer(nom);
  expect(rebondit()).toBe(true);
  // Le fil natif, toujours : un plan qui se recalcule ne la saccade pas.
  expect(ressorts.every((r) => r.natif)).toBe(true);
});

it('la flèche ne fait qu’un pas : son rebond n’en ajoute pas', () => {
  const pas = jest.fn();
  monter(ficheDuMeuble(pas));
  appuyer('Déplacer vers le haut');
  expect(pas).toHaveBeenCalledTimes(1);
});

it('la rangée de gestes se fait glisser sans creuser ses pastilles', () => {
  monter(bandeau);
  expect(doigt('Volets de la fenêtre').unstable_pressDelay).toBe(DELAI_EN_LISTE);
});

/*
  CE QUI RESTE HORS DE LA GELÉE, compté : les voiles qui ferment une fenêtre, les
  surfaces entières (dossier, film, carte du catalogue), les organes du tableau, les
  corbeilles qui suivent le doigt, et l'écran de secours, qui ne dépend de rien.
*/
const A_PART: Record<string, number> = {
  'ApercuDuDossier.tsx': 1,
  'BarreDuPlan.tsx': 1,
  'ElecSheet.tsx': 1,
  'FilmTutoriel.tsx': 1,
  'FloorplanEditor.tsx': 1,
  'FurnitureSheet.tsx': 2,
  'GardeFou.tsx': 1,
  'GlisserPourSupprimer.tsx': 1,
  'MenuCompte.tsx': 1,
  'NotificationsScreen.tsx': 2,
  'PhotoSheet.tsx': 1,
  'Sheet.tsx': 1,
  'SurprisePro.tsx': 1,
  'TableauVivant.tsx': 2,
};
it('aucun autre bouton de l’app n’a son propre retour au doigt', () => {
  const trouves: Record<string, number> = {};
  const lire = (d: string) => {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, f.name);
      if (f.isDirectory()) lire(p);
      else if (f.name.endsWith('.tsx')) {
        const n = (fs.readFileSync(p, 'utf8').match(/<(?:Pressable|Touchable\w+)\b/g) ?? []).length;
        if (n) trouves[f.name] = n;
      }
    }
  };
  lire(path.join(__dirname, '../src'));
  expect(trouves).toEqual(A_PART);
});
