/**
 * LE BOUTON ROND — une seule forme pour toute l'app.
 *
 * Relevé du patron : « les croix sont trop petites dans les ouvertures de
 * pop-up comme Décorer, la croix devrait avoir un encadrement circulaire pour
 * mieux la voir. Le bouton flash pendant le scan aussi. On doit avoir une
 * trame logique et continue d'un design commun. »
 *
 * Chaque écran dessinait le sien : 30, 32, 34 ou 40 points, avec ou sans
 * fond, avec ou sans bord. Il n'y en a plus qu'un. Ce qui change d'un lieu à
 * l'autre, c'est ce qu'il y a DERRIÈRE, jamais le bouton :
 *   — `feuille` : posé sur une fenêtre blanche ; fond creusé, bord fin ;
 *   — `page` : posé sur le fond gris d'une page ; surface et ombre légère ;
 *   — `image` : posé sur la caméra ou une photo ; verre sombre, bord clair.
 *
 * LE ROND SE VOIT À 36 POINTS OU 44, IL SE TOUCHE À 48 AU MOINS : le débord comble
 * la différence, sans que chaque appelant ait à y penser.
 */
import React from 'react';
import { StyleSheet, TouchableOpacity, type StyleProp, type ViewStyle } from 'react-native';
import { themedStyles, useTheme, type Palette } from '../theme';

export type LieuDuRond = 'feuille' | 'page' | 'image';

/** Dans une fenêtre ; et 44 en haut d'une page, comme « Retour », ou sur une image. */
export const ROND = 36;
export const GRAND_ROND = 44;
/** Ce que le doigt a, quoi que l'œil voie. */
const CIBLE = 48;

export function BoutonRond({
  accessibilityLabel,
  onPress,
  lieu = 'feuille',
  allume = false,
  style,
  children,
}: {
  accessibilityLabel: string;
  onPress: () => void;
  lieu?: LieuDuRond;
  /** Une bascule en marche (la torche) : le rond se remplit. */
  allume?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const s = getStyles(useTheme());
  const taille = lieu === 'feuille' ? ROND : GRAND_ROND;
  const debord = Math.max(6, (CIBLE - taille) / 2);
  return (
    <TouchableOpacity
      activeOpacity={0.6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={{ top: debord, bottom: debord, left: debord, right: debord }}
      style={[
        s.rond,
        { width: taille, height: taille, borderRadius: taille / 2 },
        s[lieu],
        allume && s.allume,
        style,
      ]}
      onPress={onPress}>
      {children}
    </TouchableOpacity>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    rond: { alignItems: 'center', justifyContent: 'center' },
    feuille: { backgroundColor: c.surfaceSunken, borderWidth: 1, borderColor: c.lineStrong },
    page: {
      backgroundColor: c.surface,
      shadowColor: '#0B0D12',
      shadowOpacity: 0.1,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
    },
    image: { backgroundColor: c.scanPill, borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' },
    /* L'ambre de la lampe d'iOS : on sait d'un coup d'œil qu'elle brûle. */
    allume: { backgroundColor: '#FFD60A', borderColor: '#FFD60A' },
  }),
);
