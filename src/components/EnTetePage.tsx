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
import { StyleSheet, View } from 'react-native';
import { Text } from './Texte';
import { themedStyles, useTheme, type Palette } from '../theme';
import { BackChevron } from './BackChevron';
import { BoutonRond } from './BoutonRond';

/** Sous la zone sûre, à la hauteur de l'accueil et de « Mes plans ». */
export const HAUT_EN_TETE = 12;
/** Un titre entre deux ronds grossit un peu, sans se couper ni les toucher. */
export const PLAFOND_TITRE = 1.3;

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
        <Text style={s.titre} numberOfLines={1} accessibilityRole="header" maxFontSizeMultiplier={PLAFOND_TITRE}>
          {titre}
        </Text>
      ) : null}
      <View style={[s.cote, s.droite]}>{children}</View>
    </View>
  );
}

/** Un bouton rond de l'en-tête, le retour compris : le rond commun, taille page. */
export function RondBarre(p: {
  /** Une icône seule se nomme toujours : la garde `voixhaute` y veille. */
  accessibilityLabel: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return <BoutonRond lieu="page" {...p} />;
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
  }),
);
