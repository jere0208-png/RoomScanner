/**
 * LA CROIX QUI FERME — un bouton, le même partout.
 *
 * Chaque fenêtre avait la sienne : un tracé dans les feuilles, un « ✕ » du
 * clavier dans la fiche d'une pièce ou le tableau existant, rien du tout dans
 * le catalogue de meubles. On cherchait la sortie à chaque écran. Elle est
 * toujours en haut à droite, de la même taille, dans son rond (voir
 * `BoutonRond`), et se nomme « Fermer ».
 */
import React from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../theme';
import { BoutonRond, type LieuDuRond } from './BoutonRond';
import { CloseCross } from './CloseCross';

export function CroixFermer({
  onFermer,
  coin = false,
  lieu = 'feuille',
  nom = 'Fermer',
  style,
}: {
  onFermer: () => void;
  /** Posée dans le coin de sa carte, sans pousser le contenu. */
  coin?: boolean;
  /** Ce qu'il y a derrière : une fenêtre, une page, ou une image. */
  lieu?: LieuDuRond;
  /** Ce que lit VoiceOver, quand « Fermer » n'en dit pas assez. */
  nom?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  return (
    <BoutonRond accessibilityLabel={nom} lieu={lieu} style={[coin && s.coin, style]} onPress={onFermer}>
      <CloseCross
        size={lieu === 'feuille' ? 24 : 28}
        color={lieu === 'image' ? c.scanInk : c.ink}
        weight={2.4}
        reach={11}
      />
    </BoutonRond>
  );
}

const s = StyleSheet.create({
  // À la hauteur du titre, et au bord droit du contenu (18 points de marge).
  coin: { position: 'absolute', top: 16, right: 18, zIndex: 5 },
});
