/**
 * L'ÉLECTRICITÉ : le catalogue, puis le mur vu de face.
 *
 * Une seule fenêtre, qui CHANGE DE CONTENU. Deux fenêtres empilées se
 * marchent dessus sur iOS — la seconde ne se présente pas tant que la
 * première n'est pas retirée, et l'établi ne s'ouvrait jamais.
 */
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { reduireLesAnimations } from '../../ui/useReduceMotion';
import { Text } from '../../components/Texte';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../../theme';
import { WallElevation } from '../../components/WallElevation';
import { ActionSheet, type ActionData } from '../../components/Sheet';
import {
  FIXTURES,
  FIXTURE_FAMILIES,
  FIXTURE_SYMBOL,
  motDansLeRond,
  type FixtureKind,
} from '../../geometry/electrical';
import { getStyles } from './styles';
import { VignetteAppareil } from '../../components/VignetteAppareil';
import { AlerteHote } from '../../components/AlerteHote';
import { CroixFermer } from '../../components/CroixFermer';
import { Presse } from '../../components/Presse';
import { PLAFOND_TITRE } from '../../components/EnTetePage';

export function ElecSheet({
  visible,
  vue,
  wallId,
  vuDe,
  partie,
  focusX,
  selectedId,
  onSelect,
  onLinkRequest,
  onChoose,
  onClose,
  onDemander,
  onChangerDeMur,
}: {
  visible: boolean;
  /** Le catalogue, ou le mur vu de face : jamais les deux. */
  vue: 'catalogue' | 'mur';
  wallId: string | null;
  /** L'abscisse visée sur la face, quand un retour est choisi. */
  /** La pièce d'où l'on regarde le mur ; `partie` : rien que ce trait-là. */
  vuDe?: string | null;
  partie?: boolean;
  focusX: number | undefined;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** « Lier » depuis l'établi : l'appareil tenu attend sa commande. */
  onLinkRequest?: (fixtureId: string) => void;
  onChoose: (kind: FixtureKind) => void;
  onClose: () => void;
  /** La façon d'ouvrir NOS questions : l'établi n'a pas de feuille à lui. */
  onDemander?: (data: ActionData) => void;
  /** L'appareil tenu est parti sur un autre mur : l'établi le suit. */
  onChangerDeMur?: (wallId: string) => void;
}) {
  const styles = getStyles(useTheme());
  const plein = vue === 'mur';
  const { height: hauteurEcran, fontScale } = useWindowDimensions();
  // Agrandis, « Thermostat » et « Interrupteur » débordaient de leur tuile sur la voisine :
  // deux tuiles larges par rangée. À taille normale, rien ne change.
  const agrandi = fontScale > 1.1;
  /*
    LES QUESTIONS DU MUR S'OUVRENT DANS CETTE FENÊTRE — revue « Paul » :
    après un déplacement, la croix demandait « Abandonner les modifications
    ? » par l'alerte de l'app, ouverte depuis la racine. iOS ne présente pas
    une fenêtre par-dessus celle-ci : rien ne s'affichait, et la seule
    sortie était « Enregistrer ». La feuille vit ici, dans notre fenêtre.
  */
  const [demande, setDemande] = useState<ActionData | null>(null);
  return (
    <Modal
      visible={visible}
      transparent
      // La page du mur monte du bas, comme toute page entière d'iOS ; le
      // catalogue, simple fenêtre, apparaît en fondu.
      animationType={plein && !reduireLesAnimations() ? 'slide' : 'fade'}
      onRequestClose={onClose}>
      <View
        style={[
          styles.modalBackdrop,
          // L'établi électrique EST une page : bord à bord, sans voile ni
          // marge — il tient lui-même compte de l'encoche et de la barre
          // d'accueil. Le catalogue, lui, reste une fenêtre : on y choisit,
          // on n'y travaille pas.
          plein && styles.modalBackdropPlein,
        ]}>
        {/*
          LE VOILE EST UN FRÈRE, PAS UN PARENT — relevé du patron : « ça ne
          scrolle pas, il faut scroller sur un nom ». La carte vivait DANS
          un Pressable : sur les zones blanches, c'est lui qui prenait le
          geste, et le déroulé ne partait que depuis un libellé. Le voile
          est posé DERRIÈRE la carte : il ne reçoit que ce qui la manque.
        */}
        {!plein && <Pressable accessibilityRole="button" accessibilityLabel="Fermer" style={StyleSheet.absoluteFill} onPress={onClose} />}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.elecWrap, plein && styles.elecWrapPlein]}
          pointerEvents="box-none">
          {plein && wallId ? (
            <View style={styles.elecPlein}>
              <WallElevation
                wallId={wallId}
                vuDe={vuDe}
                partie={partie}
                focusX={focusX}
                selectedId={selectedId}
                onSelect={onSelect}
                onLinkRequest={onLinkRequest}
                onClose={onClose}
                onDemander={onDemander ?? setDemande}
                onChangerDeMur={onChangerDeMur}
              />
            </View>
          ) : (
            // Bornée à l'écran, comme le choix des meubles : agrandie, la croix passait sous l'heure.
            <View style={[styles.modalCard, { maxHeight: hauteurEcran - 2 * 28 }]}>
              {/*
                EN GRANDES TUILES — relevé du patron : « ça paraît petit,
                inadapté, pas ergonomique ». Les pilules serrées deviennent
                des cartes de la taille d'un pouce : le symbole normalisé
                en grand, le nom dessous. On choisit ce qu'on va lire sur
                le plan, et on le choisit sans viser.
              */}
              <CroixFermer coin style={styles.croixDeCarte} onFermer={onClose} />
              <Text accessibilityRole="header" style={[styles.modalTitle, styles.titreSousCroix]} maxFontSizeMultiplier={PLAFOND_TITRE}>Ajouter un appareil</Text>
              <Text style={[styles.modalSubtitle, styles.titreSousCroix]}>Puis touchez le mur qui le reçoit.</Text>
              <ScrollView style={styles.elecScroll}>
                {FIXTURE_FAMILIES.map((family) => (
                  <View key={family.name}>
                    <Text style={styles.elecFamily}>{family.name}</Text>
                    <View style={styles.elecGrid}>
                      {family.kinds.map((kind) => {
                        const spec = FIXTURES[kind];
                        return (
                          <Presse
                            key={kind}
                            style={[styles.elecChip, agrandi && { width: '48%' }]}
                            // Le symbole ne dit rien à un lecteur d'écran :
                            // la puce porte son nom en clair.
                            accessibilityLabel={spec.label}
                            onPress={() => onChoose(kind)}>
                            {/*
                              LA PHOTO DU DEVIS, PAS UN PICTOGRAMME —
                              relevé du patron : « refais les choix en
                              images réalistes, pas icônes. Comme le
                              devis. » La tuile montre le produit qu'on
                              achète ; le symbole normalisé — celui que le
                              plan dessinera — reste en insigne au coin :
                              on choisit ce qu'on pose ET l'on apprend ce
                              qu'on lira.
                            */}
                            <View style={styles.elecTuile}>
                              <VignetteAppareil kind={kind} taille={52} />
                              <View style={styles.elecInsigne}>
                                <Svg width={16} height={16} viewBox="-13 -13 26 26">
                                  {FIXTURE_SYMBOL[kind].map((s, i) => (
                                    <Path
                                      key={i}
                                      d={s.d}
                                      stroke={spec.color}
                                      strokeWidth={2.6}
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      fill={s.fill ? spec.color : 'none'}
                                    />
                                  ))}
                                  {(() => {
                                    // Un rond seul se confond : il porte son mot.
                                    const mot = motDansLeRond(kind);
                                    return mot ? (
                                      <SvgText
                                        x={mot.x}
                                        y={mot.y + mot.taille * 0.36}
                                        fontSize={mot.taille}
                                        fontWeight="800"
                                        fill={spec.color}
                                        textAnchor="middle">
                                        {mot.texte}
                                      </SvgText>
                                    ) : null;
                                  })()}
                                </Svg>
                              </View>
                            </View>
                            <Text style={styles.elecChipText} maxFontSizeMultiplier={1.6}>
                              {spec.label}
                            </Text>
                          </Presse>
                        );
                      })}
                    </View>
                  </View>
                ))}
              </ScrollView>
            </View>
          )}
        </KeyboardAvoidingView>
        <ActionSheet data={demande} onClose={() => setDemande(null)} />
      </View>
      {/* Les alertes du mur (WallElevation) s'affichent dans cette
          fenêtre : voir la pile d'hôtes de `src/ui/alerte.ts`. */}
      <AlerteHote imbrique actif={visible} />
    </Modal>
  );
}
