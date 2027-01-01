/**
 * LE RENOMMAGE DU PLAN — EN FEUILLE DU BAS, pas en boîte centrée.
 *
 * Une boîte au milieu de l'écran avec un champ de saisie finit toujours par
 * se faire manger la moitié : le clavier iOS occupe le bas de l'écran, et
 * recouvrait ici le champ lui-même, « Renommer » et la copie.
 * La feuille, elle, monte avec lui.
 */
import React from 'react';
import { TextInput, View } from 'react-native';
import { Text } from '../../components/Texte';
import { useTheme } from '../../theme';
import { SheetShell } from '../../components/Sheet';
import { EnTeteFenetre } from '../../components/EnTeteFenetre';
import { getStyles } from './styles';
import { NOM_PLAN_MAX } from '../../store/scanStore';
import { Presse } from '../../components/Presse';

const EN_TETE = { marginBottom: 12 };

export function RenameSheet({
  visible,
  valeur,
  onChange,
  onClose,
  onRename,
  onCopy,
}: {
  visible: boolean;
  valeur: string;
  onChange: (v: string) => void;
  onClose: () => void;
  onRename: () => void;
  /** Garder l'ancien dossier et en ouvrir un neuf sous ce nom-là. */
  onCopy: () => void;
}) {
  const styles = getStyles(useTheme());
  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      entete={<EnTeteFenetre titre="Nom du plan" sousTitre="On le lit dans vos plans et sur le dossier." style={EN_TETE} />}>
      <View>
        <TextInput
          accessibilityLabel="Nom du plan"
          style={styles.modalInput}
          value={valeur}
          onChangeText={onChange}
          autoFocus
          selectTextOnFocus
          clearButtonMode="while-editing"
          maxLength={NOM_PLAN_MAX}
          returnKeyType="done"
          onSubmitEditing={onRename}
        />
        {/* La limite se voit avant d'être atteinte (revue « Hugo »). */}
        {valeur.length >= NOM_PLAN_MAX - 10 && (
          <Text style={styles.modalSubtitle}>{`${valeur.length}/${NOM_PLAN_MAX} caractères`}</Text>
        )}
        <View style={styles.modalActions}>
          <Presse style={styles.modalPrimary} onPress={onRename}>
            <Text style={styles.modalPrimaryText}>Renommer</Text>
          </Presse>
        </View>
        <Presse style={styles.modalCopy} onPress={onCopy}>
          <Text style={styles.modalCopyText}>
            Enregistrer comme nouvelle copie
          </Text>
        </Presse>
      </View>
    </SheetShell>
  );
}
