/**
 * L'EN-TÊTE D'UNE FENÊTRE — le même partout.
 *
 * Refus du superviseur design : sept fenêtres écrivaient leur titre de sept
 * façons (17, 18, 20 ou 24 points, trois graisses), et leur phrase passait
 * sous la croix. Un titre, au plus une ligne d'explication, et les deux
 * s'arrêtent avant la croix du coin (voir `CroixFermer`).
 *
 * À donner à `SheetShell` par sa prop `entete` : il reste en haut quand la
 * liste défile, au lieu de glisser sous la croix.
 */
import React from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Text } from './Texte';
import { themedStyles, useTheme, type Palette } from '../theme';

/** Le rond de la croix (36 points), et douze d'air. */
export const MARGE_CROIX = 48;

export const titreDeFenetre = (c: Palette): TextStyle => ({
  color: c.ink,
  fontSize: 18,
  fontWeight: '600',
  letterSpacing: -0.3,
  paddingRight: MARGE_CROIX,
});

export const sousTitreDeFenetre = (c: Palette): TextStyle => ({
  color: c.inkSoft,
  fontSize: 13,
  lineHeight: 17,
  marginTop: 3,
  paddingRight: MARGE_CROIX,
});

export function EnTeteFenetre({
  titre,
  sousTitre,
  style,
}: {
  titre: string;
  sousTitre?: string | null;
  style?: StyleProp<ViewStyle>;
}) {
  const s = getStyles(useTheme());
  return (
    <View style={style}>
      <Text style={s.titre} accessibilityRole="header">{titre}</Text>
      {sousTitre ? <Text style={s.sousTitre}>{sousTitre}</Text> : null}
    </View>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({ titre: titreDeFenetre(c), sousTitre: sousTitreDeFenetre(c) }),
);
