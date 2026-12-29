/**
 * LE VERRE — le fond des boutons posés sur le plan.
 *
 * Demande du patron, capture de l'app Claude à l'appui : « le design des
 * boutons manque de modernité, j'aime bien ceux de l'app Claude ». Des ronds
 * et des capsules translucides, un liseré fin, une ombre douce : on devine le
 * plan qui passe dessous.
 *
 * Sur l'iPhone, la matière est celle du système (`RoomScanVerre`) ; ailleurs,
 * un fond translucide de la même teinte. Le voile posé par-dessus la matière
 * garantit la lecture : un mot sombre sur un mur noir ne se lirait pas.
 */
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { RoomScanVerre } from 'react-native-room-scan';
import { estSombre, themedStyles, useTheme, type Palette } from '../theme';

/** Côté d'un rond, hauteur d'une capsule : la cible d'un doigt. */
export const H_VERRE = 44;

export function Verre({
  style,
  rayon = H_VERRE / 2,
  children,
  ...reste
}: Omit<ViewProps, 'style'> & { style?: StyleProp<ViewStyle>; rayon?: number }) {
  const c = useTheme();
  const s = getStyles(c);
  const forme = { borderRadius: rayon };
  return (
    <View {...reste} style={[s.ombre, forme, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.fond, forme]}>
        {RoomScanVerre ? (
          <RoomScanVerre style={StyleSheet.absoluteFill} sombre={estSombre(c)} rayon={rayon} />
        ) : null}
        <View style={[StyleSheet.absoluteFill, s.voile, forme]} />
      </View>
      {children}
    </View>
  );
}

const getStyles = themedStyles((c: Palette) => {
  const sombre = estSombre(c);
  const teinte = sombre ? '58,66,78' : '255,255,255';
  const voile = RoomScanVerre ? 0.45 : sombre ? 0.9 : 0.86;
  return StyleSheet.create({
    ombre: {
      shadowColor: '#0B0D12',
      shadowOpacity: sombre ? 0.45 : 0.14,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 5 },
    },
    fond: { overflow: 'hidden' },
    voile: {
      backgroundColor: `rgba(${teinte},${voile})`,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: sombre ? 'rgba(255,255,255,0.2)' : 'rgba(11,13,18,0.12)',
    },
  });
});
