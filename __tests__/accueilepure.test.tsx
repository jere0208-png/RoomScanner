/**
 * L'ACCUEIL ÉPURÉ — revue des huit testeurs « découvreurs » (clair-01, 04, 05).
 *
 *   — LE LIDAR DIT UNE FOIS : plus de mention au pied de la connexion ; une
 *     ligne sur la question d'usage ; la tuile éteinte sur l'accueil (voir
 *     aussi `lidartot.test.tsx` : plus de paragraphe ni de lien en double,
 *     la tuile éteinte en dernière place) ;
 *   — LA QUESTION D'USAGE ne cite plus « NF C 15-100 » au particulier ;
 *   — L'EN-TÊTE : une ligne de salut, une ligne de question, plus petite ;
 *   — « MES PLANS » VIDE montre l'exemple en vignette, et l'ouvre ;
 *   — « LIRE UN PLAN PAPIER » dit la règle : une lecture offerte hors Pro ;
 *   — LE PLAN EN COURS : « Plan en cours » pour un scan comme pour un
 *     dessin, « Reprendre » mis en avant, « Jeter » éloigné et confirmé ;
 *   — LA BIBLIOTHÈQUE compte des « plans », jamais des « scans ».
 */
jest.mock('react-native-room-scan', () => ({
  RoomScan: {
    isSupported: jest.fn(async () => true),
    cameraStatus: jest.fn(async () => 'granted'),
    start: jest.fn(async () => true),
    stop: jest.fn(async () => null),
    pause: jest.fn(),
    resume: jest.fn(),
    startHeading: jest.fn(async () => true),
    stopHeading: jest.fn(async () => true),
  },
  scanEvents: {
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    removeAllListeners: jest.fn(),
  },
}));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { HomeScreen, aEnregistrer, metaDuBrouillon, ordreDesTuiles } from '../src/screens/HomeScreen';
import { SignInScreen } from '../src/screens/SignInScreen';
import { PremierLancement } from '../src/components/PremierLancement';
import { useScanStore } from '../src/store/scanStore';
import { useAccountStore } from '../src/store/accountStore';
import { useNotifications } from '../src/store/notifications';
import { useUsage } from '../src/store/usage';
import { useAlerte } from '../src/ui/alerte';
import { MESSAGES_EMBARQUES } from '../src/data/nouveautes';

const lire = (rel: string) => readFileSync(join(__dirname, '..', ...rel.split('/')), 'utf8');

let arbre: TestRenderer.ReactTestRenderer | null = null;
beforeEach(() => {
  jest.useFakeTimers();
  useScanStore.setState({ screen: 'home', supported: true, saves: [], brouillon: null, error: null });
  useAccountStore.setState({ compte: null, pro: false, invite: false });
  useNotifications.setState({ charge: true, recus: [], lus: MESSAGES_EMBARQUES.map((m) => m.id), supprimes: [] });
});
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  act(() => useAlerte.setState({ courante: null, file: [] } as never));
  jest.useRealTimers();
  useUsage.setState({ charge: true, modeElec: true, choisi: true });
});

const monter = (ecran: React.ReactElement = <HomeScreen />) => {
  act(() => {
    arbre = TestRenderer.create(ecran);
  });
  return arbre!;
};
const mots = (t: TestRenderer.ReactTestRenderer) =>
  t.root
    .findAllByType(Text)
    .map((n) => [].concat(n.props.children ?? []).filter((x: unknown) => typeof x === 'string').join(''))
    .join(' | ');
const bouton = (t: TestRenderer.ReactTestRenderer, label: string) =>
  t.root.findAll((n) => typeof n.props?.onPress === 'function' && n.props?.accessibilityLabel === label)[0];

const BROUILLON = {
  at: Date.now() - 5 * 60000,
  name: 'Salon',
  walls: [
    { id: 'n', type: 'wall', a: { x: 0, z: 0 }, b: { x: 4, z: 0 }, height: 2.5, yCenter: 1.25 },
    { id: 'e', type: 'wall', a: { x: 4, z: 0 }, b: { x: 4, z: 3 }, height: 2.5, yCenter: 1.25 },
    { id: 'p', type: 'door', a: { x: 1, z: 0 }, b: { x: 2, z: 0 }, height: 2, yCenter: 1 },
  ],
  openings: [],
  objects: [],
  rooms: [],
  fixtures: [],
  ceiling: [],
  photos: [],
  modelPath: null,
};

describe('le LiDAR dit une fois', () => {
  it('le pied de la connexion n’en parle plus', () => {
    const t = monter(<SignInScreen />);
    const vu = mots(t);
    expect(vu).not.toContain('LiDAR');
    expect(vu).not.toContain('capteur');
    // La règle du jeu reste dite.
    expect(vu).toContain('gratuit et sans limite');
  });

  it('l’ordre des tuiles : le scan en dernier quand il est indisponible', () => {
    const t = { scan: 'S', dessin: 'D', plans: 'P', decor: 'E' };
    expect(ordreDesTuiles(false, t)).toEqual(['S', 'D', 'P', 'E']);
    expect(ordreDesTuiles(true, t)).toEqual(['D', 'P', 'E', 'S']);
  });
});

describe('la question d’usage parle au particulier', () => {
  it('la carte électricité ne cite plus « NF C 15-100 »', () => {
    useUsage.setState({ charge: true, choisi: false });
    const t = monter(<PremierLancement onFini={() => {}} />);
    const passer = t.root.findAll(
      (n) => typeof n.props?.onPress === 'function' && String(n.props?.accessibilityLabel ?? '').startsWith('Passer'),
    )[0];
    act(() => passer.props.onPress());
    const vu = mots(t);
    expect(vu).toContain('Prévoir l’électricité');
    expect(vu).not.toContain('NF C');
    expect(vu).not.toContain('15-100');
    expect(vu).toContain('prises et lumières');
  });
});

describe('l’en-tête tient en deux lignes', () => {
  /*
    MIS À JOUR — modèle choisi par le patron le 29/12 : un seul grand titre,
    d'une seule encre, le salut et la question à la suite.
  */
  it('un salut et une question, un seul grand titre', () => {
    const t = monter();
    const titres = t.root.findAll((n) => n.type === Text && n.props.accessibilityRole === 'header');
    expect(titres).toHaveLength(1);
    const st = StyleSheet.flatten(titres[0].props.style) as { fontSize: number; fontWeight: string };
    expect(st.fontSize).toBeGreaterThanOrEqual(28);
    expect(String(titres[0].props.children)).toMatch(/^\S.*,\n.*\u00a0\?$/);
  });
});

describe('« Mes plans » dit ce qui attend', () => {
  it('ce qui reste à enregistrer, et rien d’autre', () => {
    expect(aEnregistrer([])).toBe(0);
    expect(aEnregistrer([{}])).toBe(0);
    expect(aEnregistrer([{}, {}, { supprimeLe: 5 }])).toBe(1);
  });

  it('la lecture de plan papier a quitté l’accueil', () => {
    const t = monter();
    expect(mots(t)).not.toMatch(/papier/i);
    expect(bouton(t, 'Mes plans')).toBeDefined();
  });
});

describe('le plan en cours', () => {
  it('« Plan en cours », et des mots qui valent pour un dessin', () => {
    useScanStore.setState({ brouillon: BROUILLON as never });
    const t = monter();
    const vu = mots(t);
    // Son nom, pour le reconnaître ; ses murs, la synthèse vocale les dit.
    expect(vu).toContain('Salon');
    expect(vu).toContain('Reprendre · il y a 5 min');
    expect(vu).not.toContain('Relevé interrompu');
    expect(vu).not.toContain('relevés');
    // Deux murs : la porte ne compte pas pour un mur.
    expect(bouton(t, 'Reprendre le plan en cours').props.accessibilityHint).toBe('2 murs · Salon · il y a 5 min');
  });

  it('la ligne dit « Pas encore de mur » pour un plan vierge', () => {
    const t0 = Date.UTC(2026, 9, 9, 12);
    expect(metaDuBrouillon({ walls: [], name: '', at: t0 }, t0)).toBe('Pas encore de mur · à l’instant');
    expect(metaDuBrouillon({ walls: [{ type: 'wall' }], name: 'Cuisine', at: t0 - 3 * 60000 }, t0)).toBe('1 mur · Cuisine · il y a 3 min');
  });

  it('« Reprendre » est la barre, « Jeter » son bouton rond : deux boutons bien séparés', () => {
    useScanStore.setState({ brouillon: BROUILLON as never });
    const t = monter();
    const reprendre = bouton(t, 'Reprendre le plan en cours');
    const jeter = bouton(t, 'Jeter le plan en cours');
    expect(reprendre).toBeDefined();
    expect(jeter).toBeDefined();
    // Pas l'un dans l'autre : viser l'un ne touche pas l'autre.
    expect(reprendre.findAll((n) => n.props.accessibilityLabel === 'Jeter le plan en cours')).toHaveLength(0);
    act(() => reprendre.props.onPress());
    expect(useScanStore.getState().screen).toBe('result');
  });

  it('« Jeter » se confirme, et ne jette rien avant', () => {
    useScanStore.setState({ brouillon: BROUILLON as never });
    const t = monter();
    act(() => bouton(t, 'Jeter le plan en cours').props.onPress());
    const a = useAlerte.getState().courante;
    expect(a?.titre).toBe('Jeter le plan en cours ?');
    expect(useScanStore.getState().brouillon).not.toBeNull();
    act(() => a?.actions?.find((x) => x.danger)?.onPress?.());
    expect(useScanStore.getState().brouillon).toBeNull();
  });
});

describe('la bibliothèque compte des plans', () => {
  it('ni « Mes scans », ni « 3 scans rangés ici »', () => {
    const src = lire('src/screens/LibraryScreen.tsx');
    expect(src).not.toMatch(/['`>]Mes scans/);
    expect(src).not.toMatch(/\} scan\$\{/);
    expect(src).toContain("'Mes plans'");
  });
});

