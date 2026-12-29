/**
 * L'EN-TÊTE D'UNE PAGE — le même sur toutes : retour à gauche, titre au centre.
 *
 * Six pages avaient chacune le leur. Le bouton de retour changeait de taille
 * (38 ou 40 points), de marge (18, 20 ou 22) et de hauteur ; sur l'une d'elles
 * il descendait de 58 points fixes, quel que soit l'iPhone. D'une page à
 * l'autre, le pouce cherchait. Le titre se centre seul, entre deux côtés de
 * même largeur : plus de rond vide à droite pour l'équilibrer.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ombreBouton, themedStyles, useTheme, type Palette } from '../theme';
import { BackChevron } from './BackChevron';

/** Sous la zone sûre, à la hauteur de l'accueil et de « Mes plans ». */
export const HAUT_EN_TETE = 12;

export function EnTetePage({
  titre,
  onRetour,
  labelRetour = 'Retour',
  children,
}: {
  titre?: string;
  onRetour: () => void;
  labelRetour?: string;
  /** Les gestes de la page, à droite. */
  children?: React.ReactNode;
}) {
  const c = useTheme();
  const s = getStyles(c);
  return (
    <View style={s.barre}>
      <View style={s.cote}>
        <RondBarre accessibilityLabel={labelRetour} onPress={onRetour}>
          <BackChevron color={c.ink} />
        </RondBarre>
      </View>
      {titre ? (
        <Text style={s.titre} numberOfLines={1} accessibilityRole="header" maxFontSizeMultiplier={1.6}>
          {titre}
        </Text>
      ) : null}
      <View style={[s.cote, s.droite]}>{children}</View>
    </View>
  );
}

/** Un bouton rond de l'en-tête : jumeau du retour. */
export function RondBarre({
  accessibilityLabel,
  onPress,
  children,
}: {
  /** Une icône seule se nomme toujours : la garde `voixhaute` y veille. */
  accessibilityLabel: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const s = getStyles(useTheme());
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [s.rond, pressed && s.presse]}
      hitSlop={10}
      onPress={onPress}>
      {children}
    </Pressable>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    barre: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 20,
      marginTop: HAUT_EN_TETE,
      marginBottom: 12,
    },
    cote: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
    droite: { justifyContent: 'flex-end' },
    titre: { color: c.ink, fontSize: 17, fontWeight: '700' },
    rond: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: c.surface,
      alignItems: 'center',
      justifyContent: 'center',
      ...ombreBouton,
    },
    presse: { opacity: 0.6 },
  }),
);
