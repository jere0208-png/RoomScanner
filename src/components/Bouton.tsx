/**
 * LE BOUTON — plein, teinté ou discret, et qui se presse sous le doigt.
 *
 * Relevé du patron : « un style plus "Apple like", pur, avec des mouvements
 * fluides (...) rien ne doit faire vieillot ». Le bouton d'accueil émettait
 * des ondes et portait un halo : c'est ce qui vieillit le plus vite dans
 * une interface. Les grandes applications n'animent pas leurs boutons au
 * repos ; elles les font RÉPONDRE au doigt (voir `Presse`), et c'est tout.
 *
 * Trois variantes, pas davantage, et toujours la même pilule de 56 points :
 *
 *   primaire   : plein, bleu de la maison, texte blanc — le geste attendu ;
 *   secondaire : teinté (bleu pâle, texte bleu) — l'autre chemin ;
 *   discret    : surface et liseré — ce qu'on ouvre sans y penser.
 */
import React from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from './Texte';
import { radius, themedStyles, useTheme, type Palette } from '../theme';
import { Presse } from './Presse';

export type VarianteDeBouton = 'primaire' | 'secondaire' | 'discret';

export function Bouton({
  label,
  onPress,
  variante = 'primaire',
  disabled = false,
  droite,
  accessibilityLabel,
  style,
}: {
  label: string;
  onPress: () => void;
  variante?: VarianteDeBouton;
  disabled?: boolean;
  /** Ce qui se pose à droite du mot : un compte, un chevron. */
  droite?: React.ReactNode;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  const s = getStyles(c);
  // Agrandi, le mot passe à la ligne au lieu de se couper (« Visiter l'appartement e… »).
  const agrandi = useWindowDimensions().fontScale > 1;
  return (
    <Presse
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        s.corps,
        variante === 'primaire' && s.primaire,
        variante === 'secondaire' && s.secondaire,
        variante === 'discret' && s.discret,
        disabled && s.eteint,
        style,
      ]}>
      <Text
        style={[
          s.mot,
          variante === 'primaire' && s.motPrimaire,
          variante === 'secondaire' && s.motSecondaire,
          variante === 'discret' && s.motDiscret,
          disabled && s.motEteint,
        ]}
        numberOfLines={agrandi ? undefined : 1}>
        {label}
      </Text>
      {droite ? <View style={s.droite}>{droite}</View> : null}
    </Presse>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    corps: {
      minHeight: 56,
      borderRadius: radius.pill,
      paddingHorizontal: 22,
      paddingVertical: 8,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaire: { backgroundColor: c.blue },
    secondaire: { backgroundColor: c.blueSoft },
    discret: {
      backgroundColor: c.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.line,
    },
    eteint: { backgroundColor: c.surfaceSunken, borderWidth: 0 },
    mot: { fontSize: 17, fontWeight: '600', letterSpacing: -0.2, textAlign: 'center' },
    motPrimaire: { color: '#FFFFFF' },
    motSecondaire: { color: c.bleuTexte },
    motDiscret: { color: c.ink },
    motEteint: { color: c.inkFaint },
    droite: { marginLeft: 10 },
  }),
);
