/**
 * EN SOMBRE, LES QUATRE TEINTES SE LISENT — pas seulement le bleu.
 *
 * Constat de la revue : thème sombre + Graphite (ou Indigo, ou Prune), et
 * l'accueil devenait illisible — du texte presque blanc sur les tuiles
 * pastel du thème CLAIR, 1,10 de contraste pour 4,5 demandés.
 *
 * La cause tient en un signe : seize endroits demandaient « est-ce sombre ? »
 * en comparant la palette reçue à l'OBJET `dark`. Tant qu'il n'y avait que
 * deux palettes, c'était juste. Depuis la teinte d'accent, `paletteTeintee`
 * rend une COPIE dès qu'on choisit autre chose que le bleu : l'objet n'est
 * plus le même, la réponse devient « non », et l'écran mélange l'encre d'un
 * thème avec les fonds de l'autre. `estSombre` lit la couleur du fond : elle
 * ne se trompe pas de palette.
 *
 * CE QUE CE BANC TIENT : le contraste, mesuré sur l'accueil monté pour de
 * bon, dans chaque teinte et chaque thème ; les autres endroits qui posaient
 * la même question ; et la règle elle-même — plus une comparaison d'objet
 * palette dans `src`, pour que la dix-septième ne s'écrive pas.
 */
jest.mock('react-native-room-scan', () => ({
  RoomScan: {
    isSupported: jest.fn(async () => true),
    cameraStatus: jest.fn(async () => 'granted'),
    viewModel: jest.fn(async () => false),
  },
  scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  laserEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  RoomScanView: 'RoomScanView',
  RoomScanCanvas: undefined,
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

import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer';
import { Path } from 'react-native-svg';
import { BandeauAnnuler } from '../src/components/BandeauAnnuler';
import { HomeScreen, TEINTES_TUILES } from '../src/screens/HomeScreen';
import { SignInScreen } from '../src/screens/SignInScreen';
import { apparenceDuGenre } from '../src/screens/NotificationsScreen';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';
import { dark, light } from '../src/theme';
import { ACCENTS, paletteTeintee } from '../src/ui/accents';

type Rvb = [number, number, number];
/** « #RRVVBB » ou « rgba(…) », posé sur ce qu'il y a dessous. */
const lire = (couleur: string, dessous: Rvb = [255, 255, 255]): Rvb => {
  const h = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(couleur);
  if (h) return [h[1], h[2], h[3]].map((x) => parseInt(x, 16)) as Rvb;
  const m = /^rgba?\(([^)]+)\)$/.exec(couleur);
  if (!m) throw new Error(`couleur illisible : ${couleur}`);
  const [r, v, b, a = 1] = m[1].split(',').map(Number);
  return [r, v, b].map((x, i) => x * a + dessous[i] * (1 - a)) as Rvb;
};
const clarte = (c: Rvb) => {
  const [r, v, b] = c.map((x) => x / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
};
const contraste = (a: Rvb, b: Rvb) => {
  const [x, y] = [clarte(a), clarte(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

let arbre: TestRenderer.ReactTestRenderer | null = null;
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  act(() => useScanStore.setState({ themePref: 'system', accentPref: 'bleu' }));
  jest.useRealTimers();
});
const monter = (quoi: React.ReactElement) => {
  act(() => {
    arbre = TestRenderer.create(quoi);
  });
  return arbre!.root;
};

const PASTELS: string[] = Object.values(TEINTES_TUILES.clair);
const PROFONDS: string[] = Object.values(TEINTES_TUILES.sombre);
const fondDe = (n: ReactTestInstance): string | undefined =>
  typeof n.props?.style === 'function'
    ? undefined
    : ((StyleSheet.flatten(n.props?.style) ?? {}) as { backgroundColor?: string }).backgroundColor;
/** Les tuiles de l'accueil : ce qui porte une teinte du moulinet. */
const tuiles = (racine: ReactTestInstance) =>
  racine.findAll(
    (n) => typeof n.type === 'string' && [...PASTELS, ...PROFONDS].includes(fondDe(n) ?? ''),
  );

const THEMES = ['light', 'dark'] as const;
const COUPLES = THEMES.flatMap((theme) => ACCENTS.map((a) => [theme, a.cle] as const));

describe('l’instrument', () => {
  it('sait voir la faute qu’il cherche', () => {
    expect(contraste([255, 255, 255], [0, 0, 0])).toBeCloseTo(21, 1);
    // L'encre du sombre sur la tuile « scanner » du clair : le défaut relevé.
    expect(contraste(lire(dark.ink), lire(TEINTES_TUILES.clair.scan))).toBeLessThan(1.2);
  });
});

describe.each(COUPLES)('l’accueil, thème %s, teinte %s', (theme, accent) => {
  it('chaque mot et chaque icône des quatre tuiles tient 4,5:1 sur son fond', () => {
    useScanStore.setState({
      screen: 'home', supported: true, saves: [], brouillon: null, error: null, themePref: theme, accentPref: accent,
    });
    const vues = tuiles(monter(<HomeScreen />));
    expect(vues).toHaveLength(4);
    const fautes: string[] = [];
    let mesures = 0;
    for (const tuile of vues) {
      const fond = lire(fondDe(tuile)!);
      for (const mot of tuile.findAllByType(Text)) {
        const encre = (StyleSheet.flatten(mot.props.style) as { color: string }).color;
        const k = contraste(lire(encre), fond);
        mesures += 1;
        if (k < 4.5) fautes.push(`« ${mot.props.children} » : ${k.toFixed(2)}`);
      }
      for (const trait of tuile.findAllByType(Path)) {
        // L'icône vit dans son rond, translucide en sombre : on le compose.
        let rond: ReactTestInstance | null = trait;
        while (rond && !(typeof rond.type === 'string' && /^#|^rgba/.test(fondDe(rond) ?? ''))) rond = rond.parent;
        const k = contraste(lire(trait.props.fill), lire(fondDe(rond!)!, fond));
        mesures += 1;
        if (k < 4.5) fautes.push(`icône : ${k.toFixed(2)}`);
      }
    }
    expect(mesures).toBeGreaterThanOrEqual(12);
    expect(fautes).toEqual([]);
  });
});

describe('les autres endroits qui posaient la même question', () => {
  it.each(ACCENTS.map((a) => a.cle))('les puces des messages suivent le thème, pas la teinte (%s)', (cle) => {
    for (const genre of ['astuce', 'offre'] as const) {
      expect(apparenceDuGenre(genre, paletteTeintee(dark, cle, 'sombre'))).toEqual(apparenceDuGenre(genre, dark));
      expect(apparenceDuGenre(genre, paletteTeintee(light, cle, 'clair'))).toEqual(apparenceDuGenre(genre, light));
    }
  });

  it.each(ACCENTS.map((a) => a.cle))('le bouton Apple reste blanc sur fond sombre (%s)', (cle) => {
    useScanStore.setState({ themePref: 'dark', accentPref: cle });
    useAccountStore.setState({ compte: null });
    const mot = monter(<SignInScreen />)
      .findAllByType(Text)
      .find((n) => /Apple/.test(String(n.props.children)))!;
    let bouton: ReactTestInstance | null = mot;
    while (bouton && !fondDe(bouton)) bouton = bouton.parent;
    expect(contraste(lire(fondDe(bouton!)!), lire(dark.bg))).toBeGreaterThan(4.5);
  });

  it.each(ACCENTS.map((a) => a.cle))('le bandeau « Annuler » se détache de la page sombre (%s)', (cle) => {
    const fondDuBandeau = (accent: string) => {
      act(() => arbre?.unmount());
      act(() => useScanStore.setState({ themePref: 'dark', accentPref: accent }));
      const r = monter(<BandeauAnnuler texte="Plan supprimé" bas={20} onAnnuler={() => {}} />);
      return r.findAll((n) => typeof n.type === 'string' && !!fondDe(n)).map(fondDe);
    };
    const attendu = fondDuBandeau('bleu');
    expect(attendu.length).toBeGreaterThan(0);
    expect(fondDuBandeau(cle)).toEqual(attendu);
  });
});

describe('la règle', () => {
  /*
    On cherche la comparaison par IDENTITÉ avec une palette importée du thème,
    sous le nom qu'elle porte dans le fichier (un `light as clair` compris).
    `=== 'dark'` — un réglage, une chaîne — n'est pas concerné.
  */
  const comparaisons = (source: string): string[] => {
    const code = source.replace(/\/\*[\s\S]*?\*\//g, (x) => x.replace(/[^\n]/g, ' ')).replace(/(^|\s)\/\/.*$/gm, '$1');
    const noms = new Set(['dark', 'light']);
    for (const m of code.matchAll(/\b(?:dark|light)\s+as\s+(\w+)/g)) noms.add(m[1]);
    const n = [...noms].join('|');
    const re = new RegExp(`[!=]==?\\s*(?:${n})\\b(?!\\s*[.(])|(?<![.\\w'"])(?:${n})\\s*[!=]==?`);
    return code.split('\n').filter((l) => re.test(l)).map((l) => l.trim());
  };

  it('l’épreuve sait la voir, et ne crie pas pour rien', () => {
    expect(comparaisons('const s = c === dark ? 1 : 2;')).toHaveLength(1);
    expect(comparaisons('if (light !== c) x();')).toHaveLength(1);
    expect(comparaisons("import { light as clair } from '../theme';\nconst s = c === clair;")).toHaveLength(1);
    expect(comparaisons("const s = pref === 'dark' || systeme === 'light';")).toEqual([]);
    expect(comparaisons('/* jamais c === dark */ // ni c === light')).toEqual([]);
  });

  it('plus aucune comparaison d’objet palette dans `src`', () => {
    const racine = join(__dirname, '..');
    const fichiers = (readdirSync(join(racine, 'src'), { recursive: true }) as string[])
      .filter((f) => /\.tsx?$/.test(f))
      .map((f) => join(racine, 'src', f));
    expect(fichiers.length).toBeGreaterThan(100);
    const fautes = [...fichiers, join(racine, 'App.tsx')].flatMap((f) =>
      comparaisons(readFileSync(f, 'utf8')).map((l) => `${relative(racine, f)} : ${l}`),
    );
    expect(fautes).toEqual([]);
  });
});
