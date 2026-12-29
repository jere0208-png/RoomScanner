/**
 * LA CROIX QUI FERME — un bouton, le même partout.
 *
 * Chaque fenêtre avait la sienne : un tracé dans les feuilles, un « ✕ » du
 * clavier dans la fiche d'une pièce ou le tableau existant, rien du tout dans
 * le catalogue de meubles. On cherchait la sortie à chaque écran. Elle est
 * toujours en haut à droite, de la même taille, et se nomme « Fermer ».
 */
import React from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../theme';
import { CloseCross } from './CloseCross';

export function CroixFermer({
  onFermer,
  coin = false,
  style,
}: {
  onFermer: () => void;
  /** Posée dans le coin de sa carte, sans pousser le contenu. */
  coin?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Fermer"
      style={({ pressed }) => [s.rond, coin && s.coin, pressed && s.presse, style]}
      hitSlop={10}
      onPress={onFermer}>
      <CloseCross size={20} color={c.inkSoft} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  rond: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  coin: { position: 'absolute', top: 10, right: 12, zIndex: 5 },
  presse: { opacity: 0.6 },
});
