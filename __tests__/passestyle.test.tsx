/**
 * LA PASSE DE STYLE — le plan et la bibliothèque.
 *
 * Relevé du patron : « Continue avec le plan, le devis et la bibliothèque »
 * — la même exigence que l'accueil : « un style plus "Apple like", pur (...)
 * rien ne doit faire vieillot ». Trois règles, posées à la source et tenues
 * ici, parce qu'une règle de style qui n'a pas de banc revient à la
 * première retouche :
 *
 *   1. PLUS DE HALO COLORÉ. Chaque bouton bleu portait une ombre bleue
 *      (`glow`) : l'effet qui date le plus une interface. L'ombre d'action
 *      est neutre, courte, posée (`ombreAction`).
 *   2. DU BLANC NET SUR LES PAGES CLAIRES. Boutons ronds des barres,
 *      pastilles du plan (outils, vues, contrôle) : un temps passés
 *      en verre, ils revenaient GRIS et cernés d'un filet crénelé — relevé
 *      du patron : « je t'ai demandé une modernisation pas un déclin ». Le
 *      verre n'a rien à flouter sur une page unie. Ils sont blancs pleins,
 *      avec une ombre neutre à peine posée (`ombreBouton`). Le verre est
 *      revenu sur LA SEULE PAGE DU PLAN, par choix du patron sur maquette
 *      (« j'aime bien ceux de l'app Claude ») : là, il y a un dessin à
 *      laisser deviner dessous. Partout ailleurs, blanc plein.
 *   3. DES GRAISSES D'APPLE. 800 et 900 partout, c'était crier : 700 pour
 *      les grands titres, 600 pour le reste.
 *
 * Et un motif d'Android en moins : le bouton flottant de la bibliothèque.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as theme from '../src/theme';
import { Verre } from '../src/components/Verre';
import { ControlePastille } from '../src/components/ControlePastille';
import { LibraryScreen } from '../src/screens/LibraryScreen';
import { useScanStore } from '../src/store/scanStore';
import { Presse } from '../src/components/Presse';

/** Un bouton de l'app : `TouchableOpacity`, ou `Presse` (pastilles, ronds d'en-tête). */
const estUneTouche = (n: { type: unknown }) => n.type === TouchableOpacity || n.type === Presse;

const racine = join(__dirname, '..');
const lire = (p: string) => readFileSync(join(racine, p), 'utf8');
const sources = (dossier: string): string[] =>
  readdirSync(join(racine, dossier)).flatMap((n) => {
    const p = `${dossier}/${n}`;
    return statSync(join(racine, p)).isDirectory() ? sources(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});
const monter = (el: React.ReactElement) => {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(el);
  });
  arbre = t;
  return t;
};

describe('1 — plus de halo coloré', () => {
  it('l’ombre d’action est neutre, et `glow` n’existe plus', () => {
    expect((theme as Record<string, unknown>).glow).toBeUndefined();
    expect(theme.ombreAction.shadowColor).toBe('#0B0D12');
    expect(theme.ombreAction.shadowOpacity).toBeLessThanOrEqual(0.15);
  });

  it('et plus aucune source ne l’appelle', () => {
    for (const p of [...sources('src'), 'App.tsx']) {
      expect([p, /\bglow\(/.test(lire(p))]).toEqual([p, false]);
    }
  });
});

describe('2 — du blanc net sur les pages claires', () => {
  const plein = (style: unknown) => {
    const st = StyleSheet.flatten(style as never) as {
      backgroundColor?: string;
      shadowColor?: string;
      shadowOpacity?: number;
    };
    return { fond: st.backgroundColor, ombre: st.shadowColor, force: st.shadowOpacity };
  };

  it('le verre du plan : un voile presque plein sous les mots, ombre neutre', () => {
    const t = monter(<Verre><Text>Cotes</Text></Verre>);
    const styles = t.root.findAll((n) => typeof n.type === 'string' && !!n.props.style).map((n) => plein(n.props.style));
    const voile = styles.map((s) => /^rgba\(255,255,255,([\d.]+)\)$/.exec(s.fond ?? '')).find(Boolean);
    // Un mot sombre se lit même sur un mur noir qui passe dessous.
    expect(Number(voile![1])).toBeGreaterThanOrEqual(0.8);
    const ombre = styles.find((s) => s.ombre)!;
    expect(ombre.ombre).toBe('#0B0D12');
    expect(ombre.force).toBeLessThanOrEqual(0.15);
  });

  it('la pastille de contrôle aussi, son contour de sens gardé', () => {
    const ctrl = monter(<ControlePastille alertes={0} commence onPress={() => {}} />);
    const b = ctrl.root.findAll(estUneTouche)[0];
    const st = StyleSheet.flatten(b.props.style) as { borderColor?: string; backgroundColor?: string };
    expect(st.borderColor).toBe(theme.light.green);
    expect(st.backgroundColor).toBe(theme.light.surface);
  });

  it('les boutons ronds des barres : blancs pleins, plus un seul fond de verre dans l’app', () => {
    for (const p of [...sources('src'), 'App.tsx']) {
      expect([p, /FondVerre/.test(lire(p))]).toEqual([p, false]);
    }
    const styles = lire('src/screens/result/styles.ts');
    for (const nom of ['headerIcon', 'backButton']) {
      const a = styles.indexOf(`  ${nom}: {`);
      const corps = styles.slice(a, styles.indexOf('\n  },', a));
      expect([nom, corps.includes('backgroundColor: c.surface'), corps.includes('...ombreBouton')]).toEqual([nom, true, true]);
    }
    // L'ombre d'un bouton est neutre et légère : pas de halo, pas de flou gris.
    expect(theme.ombreBouton.shadowColor).toBe('#0B0D12');
    expect(theme.ombreBouton.shadowOpacity).toBeLessThanOrEqual(0.1);
  });

  it('le verre reste à la page du plan : ailleurs, chaque élément garde son dessin', () => {
    /*
      Relevé du patron, en son temps : « annule l'effet liquid glass partout
      et remets comme c'était ». Il l'a depuis choisi, sur maquette, pour les
      boutons posés sur le plan — et pour eux seuls : l'accueil, les cartes,
      le devant du scan gardent leurs aplats.
    */
    const DU_PLAN = ['src/components/Verre.tsx', 'src/components/BarreDuPlan.tsx', 'src/screens/ResultScreen.tsx'];
    const avec = [...sources('src'), 'App.tsx'].filter((p) => /FondDeVerre|SUR_VERRE|RoomScanVerre|\/Verre'/.test(lire(p)));
    expect(avec.sort()).toEqual(DU_PLAN.sort());
    // La tuile porte sa couleur elle-même.
    expect(lire('src/screens/HomeScreen.tsx')).toContain(
      // Hauteur minimale désormais : le texte peut la faire grandir.
      '{ backgroundColor: fond, minHeight: hauteur, transform: [{ scale: appui }] },',
    );
  });

  it('les quatre tuiles de l’accueil parlent la même langue', () => {
    /*
      Relevé du patron : « les icônes des quatre cadres ne sont pas très
      cohérentes ; un cadre de scan pour le scan, un “?” pour le tutoriel
      vidéo, une maison pour l'exemple ; le crayon reste bon ». Quatre pleins
      du même jeu (Solar Bold), chacun creusé de son geste.
    */
    const accueil = lire('src/screens/HomeScreen.tsx');
    const icones = [...accueil.matchAll(/icone=\{SOLAIRES\.(\w+)\}/g)].map((m) => m[1]);
    // La bulle « ? » a cédé sa tuile à la lecture d'un plan papier : une feuille.
    expect(new Set(icones)).toEqual(new Set(['scanner', 'maison', 'crayon', 'planPapier']));
    const jeu = lire('src/ui/solaires.ts');
    for (const [cle, nom] of [
      ['scanner', 'scanner-bold'],
      ['planPapier', 'document-text-bold'],
      ['maison', 'home-2-bold'],
    ]) {
      expect(jeu).toContain(`/** solar:${nom} */\n  ${cle}:`);
    }
    // Et le générateur les connaît : la prochaine génération ne les perdra pas.
    expect(lire('tools/gen-solaires.mjs')).toContain("scanner: ['scanner-bold'],");
  });

  it('« Terminer » porte lui-même sa pilule : ce qu’on voit est ce qu’on touche', () => {
    const visite = lire('src/components/Exploration.tsx');
    const a = visite.indexOf('    terminer: {');
    const corps = visite.slice(a, visite.indexOf('\n    },', a));
    expect(corps).toContain('backgroundColor: c.surface');
    expect(corps).toMatch(/height: 4\d/);
    expect(corps).toContain('paddingHorizontal');
    expect(visite).toMatch(
      /style=\{\(\{ pressed \}\) => \[styles\.terminer, pressed && styles\.enfonce\]\}/,
    );
  });
});

describe('3 — des graisses d’Apple', () => {
  it('ni 800 ni 900 sur le plan, la bibliothèque et leurs feuilles', () => {
    for (const p of [
      'src/screens/result/styles.ts',
      'src/screens/LibraryScreen.tsx',
      'src/screens/ProfilScreen.tsx',
      'src/components/Sheet.tsx',
      'src/components/PendingPill.tsx',
    ]) {
      expect([p, /fontWeight: '(800|900)'/.test(lire(p))]).toEqual([p, false]);
    }
  });

  it('les grands titres gardent le gras : 700 au-delà de 20 points', () => {
    const styles = lire('src/screens/result/styles.ts');
    const a = styles.indexOf('  title: {');
    expect(styles.slice(a, styles.indexOf('\n  },', a))).toContain("fontWeight: '700'");
  });
});

describe('la bibliothèque n’a plus de bouton flottant', () => {
  beforeEach(() => {
    act(() =>
      useScanStore.setState({ screen: 'library', saves: [], folders: [], currentSaveId: null }),
    );
  });

  it('« Nouveau dossier » est dans la barre, à droite, pas posé sur la liste', () => {
    const t = monter(<LibraryScreen />);
    const nouveau = t.root.findAll(
      (n) => n.props?.accessibilityLabel === 'Nouveau dossier' && typeof n.props?.onPress === 'function',
    )[0];
    expect(nouveau).toBeDefined();
    const st = StyleSheet.flatten(nouveau.props.style) as { position?: string; marginLeft?: string };
    expect(st.position).toBeUndefined();
    expect(st.marginLeft).toBe('auto');
    // Il partage sa rangée avec le retour.
    const rangee = nouveau.parent!;
    expect(rangee.findAll((n) => n.props?.accessibilityLabel === 'Retour').length).toBeGreaterThan(0);
    // Blanc plein, comme le retour : un bouton, pas un trou gris dans la barre.
    expect(StyleSheet.flatten(nouveau.props.style).backgroundColor).toBe(theme.light.surface);
    expect(lire('src/screens/LibraryScreen.tsx')).not.toMatch(/\bfab\b/);
  });
});
