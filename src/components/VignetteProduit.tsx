/**
 * LA VIGNETTE D'UN APPAREIL — sa photo, ou son nom.
 *
 * Relevé du patron : « donne des images à chaque élément […], et si pas dispo
 * marque sur l'image ». Sans repli, une ligne sans photo montrerait un trou —
 * et un trou, dans une liste, se lit comme une panne.
 *
 * On ne renvoie pas une photo voisine quand elle contredirait la ligne : ce
 * qu'on ne peut pas montrer honnêtement, on l'écrit. Et l'on ne rogne pas le
 * nom à la main : le rendu RÉDUIT le corps jusqu'à ce que le nom entier
 * tienne (`adjustsFontSizeToFit`), avec un plancher sous lequel on ne lit
 * plus. Le nom complet est de toute façon écrit en grand juste à côté.
 */
import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Text } from './Texte';
import { photoDe } from '../ui/produits';
import { themedStyles, useTheme, type Palette } from '../theme';

export function VignetteProduit({
  code,
  libelle,
  taille = 44,
}: {
  code: string;
  libelle: string;
  /** Côté de la vignette, en points. */
  taille?: number;
}) {
  const c = useTheme();
  const styles = getStyles(c);
  const cadre = { width: taille, height: taille };
  const photo = photoDe(code);
  if (photo) {
    return (
      <View testID={`vignette-${code}`} style={cadre}>
        <Image source={photo} style={cadre} resizeMode="contain" />
      </View>
    );
  }
  return (
    <View testID={`vignette-${code}`} style={[styles.pastille, cadre]}>
      <Text
        style={styles.nom}
        numberOfLines={3}
        // Il remplace une image, dans un carré fixe : il ne grossit pas.
        maxFontSizeMultiplier={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
        ellipsizeMode="tail"
        /* Le nom est déjà lu à côté, en grand : la vignette n'a pas à le
           répéter à la synthèse vocale. */
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        {libelle}
      </Text>
    </View>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    pastille: {
      borderRadius: 8,
      backgroundColor: c.surfaceSunken,
      borderWidth: 1,
      borderColor: c.line,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 3,
    },
    nom: {
      color: c.inkSoft,
      fontSize: 9,
      lineHeight: 11,
      fontWeight: '600',
      textAlign: 'center',
    },
  }),
);
