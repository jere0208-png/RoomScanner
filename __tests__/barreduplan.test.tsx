/**
 * LA BARRE DU PLAN — maquette A, choisie par le patron.
 *
 * Demande : « la partie haute semble prendre trop de place alors que le plus
 * important reste le plan. Le design des boutons manque de modernité ». Et sa
 * correction, en choisissant : « dans la barre du haut le bouton de normes a
 * changé, notre icône était bien comme elle était ».
 *
 * Elle remplace la rangée de pastilles et sa pile de droite : une capsule qui
 * ne défile pas, un panneau pour ce que le plan montre.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Animated, ScrollView, StyleSheet, Text } from 'react-native';
import { Path } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { BarreDuPlan, PanneauAfficher } from '../src/components/BarreDuPlan';
import { ControlePastille } from '../src/components/ControlePastille';
import { Presse } from '../src/components/Presse';
import { ToolPill, TuileCalque } from '../src/components/ToolPill';
import { light } from '../src/theme';
import { SOLAIRES } from '../src/ui/solaires';

let arbre: TestRenderer.ReactTestRenderer | null = null;
const monter = (el: React.ReactElement) => {
  act(() => {
    arbre = TestRenderer.create(el);
  });
  return arbre!;
};
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});
const rien = () => {};

describe('la barre du bas', () => {
  it('montre toutes ses cases, à parts égales, sans défiler', () => {
    const mots = ['Murs droits', 'Meuble', 'Appareil', 'Plafond', 'Note'];
    const t = monter(
      <BarreDuPlan
        bas={28}
        reserve={92}
        anim={new Animated.Value(1)}
        elements={mots.map((m) => (
          <ToolPill key={m} icon="plus" label={m} active={false} onPress={rien} />
        ))}
      />,
    );
    expect(t.root.findAllByType(ScrollView)).toHaveLength(0);
    expect(t.root.findAllByType(Text).map((n) => n.props.children)).toEqual(mots);
    for (const p of t.root.findAllByType(ToolPill)) {
      const boite = p.findAll((n) => typeof n.type === 'string')[0];
      expect(StyleSheet.flatten(boite.props.style)).toMatchObject({ flex: 1, minWidth: 0 });
    }
  });

  it('à cinq, chaque case prend la largeur de son mot : « Murs droits » ne se coupe plus', () => {
    const t = monter(<ToolPill icon="square" label="Murs droits" active={false} auMot onPress={rien} />);
    const boite = t.root.findAll((n) => typeof n.type === 'string')[0];
    expect(StyleSheet.flatten(boite.props.style)).toMatchObject({ flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 0 });
  });

  it('le nombre de calques allumés se dit à VoiceOver, sans pastille à l’écran', () => {
    const t = monter(<ToolPill icon="points" label="Afficher" active={false} compte={3} onPress={rien} />);
    const b = t.root.findByType(Presse);
    // « Toucher Afficher » (Commande vocale) doit le trouver.
    expect(b.props.accessibilityLabel).toBe('Afficher');
    expect(b.props.accessibilityValue).toEqual({ text: '3 allumés' });
    // Permanente, elle se lisait comme une notification à côté du contrôle.
    expect(t.root.findAllByType(Text).map((n) => n.props.children)).toEqual(['Afficher']);
  });
});

describe('le panneau « Afficher »', () => {
  const panneau = (onClose = rien, onSuite = rien) =>
    monter(
      <PanneauAfficher
        bas={28}
        titre="Afficher sur le plan"
        tuiles={[<TuileCalque key="m" icon="furniture" label="Meubles" active onPress={rien} />]}
        suite="Grille, repères, notes, photos"
        onSuite={onSuite}
        onClose={onClose}
      />,
    );

  it('se ferme d’un appui à côté, et mène au reste par sa dernière ligne', () => {
    const onClose = jest.fn();
    const onSuite = jest.fn();
    const t = panneau(onClose, onSuite);
    const toucher = (l: string) =>
      act(() => t.root.findAll((n) => n.props.accessibilityLabel === l && typeof n.props.onPress === 'function')[0].props.onPress());
    toucher('Fermer « Afficher »');
    expect(onClose).toHaveBeenCalledTimes(1);
    toucher('Grille, repères, notes, photos');
    expect(onSuite).toHaveBeenCalledTimes(1);
  });

  it('la tuile d’un calque montré est bleue', () => {
    const t = panneau();
    const st = StyleSheet.flatten(t.root.findByType(TuileCalque).findByType(Presse).props.style) as { backgroundColor?: string };
    expect(st.backgroundColor).toBe(light.blue);
  });
});

describe('le contrôle des normes garde son dessin', () => {
  it('le bouclier dans son anneau — pas une coche', () => {
    const t = monter(<ControlePastille alertes={0} commence onPress={rien} />);
    const traces = t.root.findAllByType(Path).map((n) => String(n.props.d));
    expect(traces.some((d) => d === SOLAIRES.bouclier)).toBe(true);
    const st = StyleSheet.flatten(t.root.findAll((n) => String(n.props.accessibilityLabel ?? '').startsWith('Contrôle'))[0].props.style) as {
      borderWidth?: number;
      borderColor?: string;
      width?: number;
      borderRadius?: number;
    };
    expect(st.borderColor).toBe(light.green);
    expect(st.borderWidth).toBeGreaterThanOrEqual(2);
    expect(st.borderRadius).toBe(st.width! / 2);
  });
});
