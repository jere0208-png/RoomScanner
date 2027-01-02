/**
 * AJOUTER UNE PIÈCE, sans tout recommencer.
 *
 * Un logement ne se relève pas toujours d'un trait : on scanne le séjour,
 * on est appelé ailleurs, on revient pour la chambre. La seule porte de
 * sortie était « Nouveau scan » — qui efface tout. On pose donc une pièce
 * aux cotes qu'on donne, accolée au plan, et on l'ajuste au doigt comme
 * n'importe quel mur.
 *
 * « SUR MESURE » SE TAPE ICI MÊME — revue « Hugo » (iPhone 13, sans
 * LiDAR). Le bouton fermait cette feuille pour en ouvrir une autre ; iOS ne
 * présente pas deux fenêtres à la fois, et la seconde ne s'ouvrait pas, ou
 * surgissait plus tard, au hasard. Quand elle s'ouvrait : un seul champ à
 * lettres pour « 3,60 x 2,80 », et une faute de frappe la refermait sur une
 * simple vibration. Deux champs numériques, en mètres, et l'erreur se dit
 * sous le champ — la feuille reste ouverte.
 */
import React, { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { Text } from '../../components/Texte';
import { useTheme } from '../../theme';
import { RoomChoice } from '../../components/RoomChoice';
import { getStyles } from './styles';
import { BORNES_PIECE, fauteDeMetres, lireMetres, type FauteDeCote } from '../../ui/saisieCote';
import { annoncer } from '../../ui/annoncer';
import { EnTeteFenetre } from '../../components/EnTeteFenetre';
import { SheetShell } from '../../components/Sheet';
import { Presse } from '../../components/Presse';

/**
 * LA LISTE DES PIÈCES, UNE SEULE : « Dessiner », le tiroir de l'Édition et cette
 * feuille montrent les mêmes noms, aux mêmes mesures, dans le même ordre.
 */
export const MODELES_DE_PIECE = [
  { nom: 'Chambre', largeur: 3.4, profondeur: 3 },
  { nom: 'Séjour', largeur: 5, profondeur: 4 },
  { nom: 'Cuisine', largeur: 3.2, profondeur: 2.6 },
  { nom: 'Salle de bains', largeur: 2.4, profondeur: 2 },
  { nom: 'WC', largeur: 1.4, profondeur: 1 },
  { nom: 'Entrée', largeur: 2, profondeur: 1.5 },
  { nom: 'Couloir', largeur: 3, profondeur: 1.2 },
  { nom: 'Bureau', largeur: 3, profondeur: 2.6 },
  { nom: 'Dressing', largeur: 2, profondeur: 1.6 },
  { nom: 'Placard', largeur: 1.5, profondeur: 0.65 },
  { nom: 'Buanderie', largeur: 2.2, profondeur: 1.8 },
  { nom: 'Garage', largeur: 5.5, profondeur: 3 },
  { nom: 'Balcon', largeur: 3, profondeur: 1.4 },
];

/**
 * Ce qui ne va pas dans une cote de pièce tapée, dit en clair — ou rien.
 * Voir `fauteDeMetres` : « 600 » se lit 6,00 m, « 19 » (une virgule
 * oubliée) se fait confirmer, « 3m40 » se lit 3,40 m, « 12abc » se refuse.
 */
export function fauteDeCote(texte: string, quoi: string): string | null {
  return fauteDeMetres(texte, quoi, BORNES_PIECE)?.message ?? null;
}

export function AddRoomSheet({
  visible,
  accolee,
  planVide = false,
  surMesureDabord = false,
  onClose,
  onChoose,
}: {
  visible: boolean;
  /** Un mur est désigné : la pièce viendra s'y accoler. */
  accolee: boolean;
  /** Rien n'est encore dessiné : la feuille ne parle pas d'un plan absent. */
  planVide?: boolean;
  /** S'ouvre directement sur la saisie « Sur mesure » (page du plan vierge). */
  surMesureDabord?: boolean;
  onClose: () => void;
  onChoose: (largeur: number, profondeur: number, nom: string) => void;
}) {
  const c = useTheme();
  const styles = getStyles(c);
  const [surMesure, setSurMesure] = useState(false);
  const [largeur, setLargeur] = useState('');
  const [profondeur, setProfondeur] = useState('');
  /*
    LE NOM SE TAPE AVEC LES COTES — revue « Sophie » : huit pièces « Sur
    mesure » sortaient « Pièce sans nom », à renommer une à une. Facultatif :
    sans lui, la pièce reste sans nom, comme avant.
  */
  const [nom, setNom] = useState('');
  const [faute, setFaute] = useState<(FauteDeCote & { champ: 'l' | 'p' }) | null>(null);
  // Le refus se DIT : `accessibilityLiveRegion` est muet sur iOS.
  useEffect(() => {
    annoncer(faute?.message);
  }, [faute]);
  // Ce qu'on a déjà signalé comme hors du commun : le revalider le garde.
  const [douteDit, setDouteDit] = useState<string | null>(null);
  /*
    CHAQUE OUVERTURE REPART À VIDE — revue « Inès » : seul le nom se
    vidait ; en ne tapant que la largeur de la pièce suivante, elle gardait
    la profondeur de la précédente (2 × 5,20 au lieu de 2 × 1,90).
  */
  // À l'ouverture, pas à la fermeture : la feuille descend avec ses champs,
  // sans repasser aux gabarits sous les yeux.
  useEffect(() => {
    if (!visible) return;
    setSurMesure(surMesureDabord);
    setFaute(null);
    setDouteDit(null);
    setNom('');
    setLargeur('');
    setProfondeur('');
  }, [visible, surMesureDabord]);

  const ajouter = (l: string = largeur, pr: string = profondeur) => {
    const fl = fauteDeMetres(l, 'Largeur', BORNES_PIECE);
    const fp = fauteDeMetres(pr, 'Profondeur', BORNES_PIECE);
    const f = fl ? { ...fl, champ: 'l' as const } : fp ? { ...fp, champ: 'p' as const } : null;
    const cle = `${l}×${pr}`;
    if (f && !(f.douteuse && douteDit === cle)) {
      setFaute(f);
      setDouteDit(f.douteuse ? cle : null);
      return;
    }
    setFaute(null);
    onChoose(lireMetres(l, BORNES_PIECE)!, lireMetres(pr, BORNES_PIECE)!, nom.trim());
  };

  // Une phrase, une ligne : les champs disent déjà d'où part chaque cote.
  const sousTitre = surMesure
    ? accolee
      ? 'Contre le mur choisi. Mesures intérieures.'
      : 'Mesures intérieures, de mur à mur.'
    : accolee
      ? 'Contre le mur choisi, à vos dimensions.'
      : planVide
        ? 'Ses mesures se règlent ensuite.'
        : 'Pour l’accoler, touchez un mur extérieur.';

  const champ = (
    label: string,
    valeur: string,
    changer: (t: string) => void,
    suivant?: () => void,
  ) => (
    <View style={{ marginTop: 10 }}>
      {/* Le champ dit déjà son nom et son unité. */}
      <Text accessible={false} style={styles.modalSubtitle}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <TextInput
          style={[styles.modalInput, { flex: 1 }]}
          accessibilityLabel={`${label}, en mètres`}
          value={valeur}
          onChangeText={(t) => {
            changer(t);
            setFaute(null);
          }}
          keyboardType="decimal-pad"
          placeholder="3,60"
          placeholderTextColor={c.inkFaint}
          returnKeyType={suivant ? 'next' : 'done'}
          onSubmitEditing={suivant}
        />
        <Text accessible={false} style={[styles.modalSubtitle, styles.uniteDeChamp]}>m</Text>
      </View>
    </View>
  );

  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      entete={
        <EnTeteFenetre
          titre={surMesure ? 'Pièce sur mesure' : 'Ajouter une pièce'}
          sousTitre={sousTitre}
          style={styles.enTeteAjout}
        />
      }>
      {surMesure ? (
        <View>
          {/* Les mêmes mots que « Cotes » (revue « Inès ») : gauche-droite,
              haut-bas — et, accolée, le long du mur choisi. */}
          {champ(accolee ? 'Largeur, le long du mur' : 'Largeur, gauche-droite', largeur, setLargeur)}
          {champ(
            accolee ? 'Profondeur, depuis le mur' : 'Profondeur, haut-bas',
            profondeur,
            setProfondeur,
            () => ajouter(),
          )}
          <View style={{ marginTop: 10 }}>
            <Text style={styles.modalSubtitle}>Nom (facultatif)</Text>
            <TextInput
              style={styles.modalInput}
              accessibilityLabel="Nom de la pièce"
              value={nom}
              onChangeText={setNom}
              placeholder="Chambre, cuisine…"
              placeholderTextColor={c.inkFaint}
              autoCapitalize="sentences"
              returnKeyType="done"
              onSubmitEditing={() => ajouter()}
            />
          </View>
          {faute && (
            <Text style={{ color: c.dangerTexte, fontSize: 13, marginTop: 10 }} accessibilityLiveRegion="polite">
              {faute.message}
            </Text>
          )}
          {faute?.proposition ? (
            <Presse
              style={[styles.modalGhost, { flex: 0, marginTop: 8, paddingHorizontal: 14, alignSelf: 'flex-start' }]}
              accessibilityRole="button"
              accessibilityLabel={`Utiliser ${faute.proposition} m`}
              onPress={() => {
                const v = faute.proposition!;
                if (faute.champ === 'l') setLargeur(v);
                else setProfondeur(v);
                ajouter(faute.champ === 'l' ? v : largeur, faute.champ === 'p' ? v : profondeur);
              }}>
              <Text style={styles.modalGhostText}>{`Utiliser ${faute.proposition} m`}</Text>
            </Presse>
          ) : null}
          <View style={styles.modalActions}>
            <Presse
              style={styles.modalGhost}
              accessibilityRole="button"
              accessibilityLabel="Retour aux gabarits"
              onPress={() => {
                // Ouverte depuis la page du plan vierge : les gabarits sont
                // sur la page, dessous — on y revient en refermant.
                if (surMesureDabord) {
                  onClose();
                  return;
                }
                setSurMesure(false);
                setFaute(null);
              }}>
              <Text style={styles.modalGhostText}>Gabarits</Text>
            </Presse>
            <Presse
              style={styles.modalPrimary}
              accessibilityRole="button"
              accessibilityLabel="Ajouter la pièce"
              onPress={() => ajouter()}>
              <Text style={styles.modalPrimaryText}>Ajouter</Text>
            </Presse>
          </View>
        </View>
      ) : (
        <RoomChoice
          modeles={MODELES_DE_PIECE}
          onChoose={(m) => onChoose(m.largeur, Math.min(m.largeur, m.profondeur), m.nom)}
          onCustom={() => setSurMesure(true)}
        />
      )}
    </SheetShell>
  );
}
