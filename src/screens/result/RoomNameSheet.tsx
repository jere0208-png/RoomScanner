/**
 * LE NOM DE LA PIÈCE — une liste plutôt qu'un clavier.
 *
 * Sur un chantier, neuf noms sur dix sont dans la liste : les taper au
 * clavier, une main sur l'échelle, est un geste qu'on n'a aucune raison de
 * demander. « Autre… » reste là pour le dixième.
 */
import React, { useRef } from 'react';
import { View } from 'react-native';
import { Text } from '../../components/Texte';
import { SheetShell } from '../../components/Sheet';
import { useTheme } from '../../theme';
import { ROOM_NAME_CHOICES } from '../../geometry/furniture';
import { getStyles } from './styles';
import { Presse } from '../../components/Presse';

export function RoomNameSheet({
  visible,
  nomActuel,
  onClose,
  onChoose,
  onOther,
}: {
  visible: boolean;
  /** Le nom porté par la pièce visée, pour cocher sa pastille. */
  nomActuel: string | null;
  onClose: () => void;
  onChoose: (nom: string) => void;
  onOther: () => void;
}) {
  const styles = getStyles(useTheme());
  // « Autre… » ouvre un champ, donc une seconde fenêtre : elle attend que
  // celle-ci soit vraiment partie (iOS n'en présente qu'une à la fois).
  const autre = useRef(false);
  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      onClosed={() => {
        const suite = autre.current;
        autre.current = false;
        if (suite) onOther();
      }}
      entete={<Text accessibilityRole="header" style={[styles.modalTitle, styles.titreSousCroix, { marginBottom: 12 }]}>Nom de la pièce</Text>}>
      <View style={styles.nameGrid}>
        {ROOM_NAME_CHOICES.map((choice) => {
          // Les homonymes sont numérotés (« Chambre 2 ») : la pastille
          // d'origine doit rester cochée pour eux aussi.
          const on =
            nomActuel === choice ||
            (nomActuel ?? '').startsWith(`${choice} `);
          return (
            <Presse
              key={choice}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={[styles.nameChip, on && styles.nameChipOn]}
              onPress={() => onChoose(choice)}>
              <Text
                style={[styles.nameChipText, on && styles.nameChipTextOn]}>
                {choice}
              </Text>
            </Presse>
          );
        })}
        {/* La dixième pastille, avec les autres : la croix annule déjà. */}
        <Presse
          accessibilityRole="button"
          accessibilityLabel="Autre nom"
          style={styles.nameChip}
          onPress={() => {
            autre.current = true;
            onClose();
          }}>
          <Text style={[styles.nameChipText, styles.nameChipTextOn]}>Autre…</Text>
        </Presse>
      </View>
    </SheetShell>
  );
}
