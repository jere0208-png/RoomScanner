/**
 * LA BARRE DU TRACÉ DES MURS — relevé du patron : « ajouter un mur
 * exactement là où on le souhaite ; structurer une pièce à partir de rien ».
 *
 * Elle dit, à chaque instant, le PROCHAIN geste (poser le premier coin, le
 * suivant, refermer), et offre ce qu'il faut sous le pouce :
 *   — « Longueur » : taper la longueur du mur suivant, ou corriger celle du
 *     dernier — souvent le plus simple, puisqu'on a le mètre à la main ;
 *   — « Fermer la pièce », dès trois coins ;
 * chacun ne paraît que lorsqu'il sert : éteints, ils posaient une question
 * dès l'ouverture, sans y répondre ;
 * et, en dessous, l'aimant (à couper pour un mur de biais quelconque) et
 * l'épaisseur des murs à venir. Même famille de bandeau que les autres
 * barres du plan (`SelectionMeublesBar`).
 *
 * NI « ANNULER » NI « TERMINER » ICI : la flèche et la coche bleue sont déjà
 * à droite, à un pouce de là. En double, elles faisaient deux choses — la
 * flèche restait éteinte quand « Annuler » marchait, et l'inverse.
 */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './Texte';
import Svg, { Path } from 'react-native-svg';
import { SOLAIRES } from '../ui/solaires';
import { CarteDuMenu } from './StripBar';
import { PLAFOND_BARRE, type Palette } from '../theme';
import { EPAISSEURS } from '../geometry/floorplan';
import { Presse } from './Presse';

/** Ce que la barre dit du prochain geste, selon le tracé. */
export function consigneDuTrace(coins: number): string {
  if (coins === 0) return 'Tirez un mur du doigt, ou touchez ses deux bouts.';
  if (coins === 1) return 'Tirez le mur depuis ce coin, ou touchez son autre bout.';
  if (coins === 2) return 'Tirez le mur suivant depuis ce coin. Fini\u00A0? Touchez la coche bleue.';
  return 'Fermez sur le premier coin.';
}

/** « Cloison · 7 cm » : le mot du commerce et sa cote. */
export function motDEpaisseur(m: number): string {
  const e = EPAISSEURS.find((x) => Math.abs(x.m - m) < 1e-6);
  const cm = Math.round(m * 100);
  return e ? `${e.mot} · ${cm} cm` : `${cm} cm`;
}

export function TraceMursBar({
  coins,
  aimant,
  epaisseur,
  styles,
  palette,
  onCote,
  onFermer,
  onAimant,
  onEpaisseur,
  onHauteur,
}: {
  coins: number;
  aimant: boolean;
  epaisseur: number;
  styles: Record<string, object>;
  palette: Palette;
  onCote: () => void;
  onFermer: () => void;
  onAimant: () => void;
  onEpaisseur: () => void;
  /** Sa hauteur, une fois en page : le trait s'arrête au-dessus d'elle. */
  onHauteur?: (h: number) => void;
}) {
  /*
    PAS DE PLACE GARDÉE POUR UN GESTE QUI NE SERT PAS ENCORE : invisibles, ils
    laissaient un vide sous le titre et le coupaient en deux à 375 de large.
    « Longueur » reste au bout : « Fermer » arrive à sa gauche, sans la pousser.
  */
  const geste = (label: string, mot: string, d: string, teinte: string, onPress: () => void) => (
    <View style={styles.bandeauCellule}>
      <Presse
        style={styles.iconBtn}
        hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}>
        <Svg width={17} height={17} viewBox="0 0 24 24">
          <Path d={d} fill={teinte} fillRule="evenodd" />
        </Svg>
      </Presse>
      <Text accessible={false} style={[styles.bandeauMot, local.mot]} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE}>
        {mot}
      </Text>
    </View>
  );
  const pastille = (label: string, texte: string, onPress: () => void, allumee: boolean) => (
    <Presse
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      style={[local.pastille, { borderColor: allumee ? palette.blue : palette.line, backgroundColor: allumee ? palette.blueSoft : 'transparent' }]}
      onPress={onPress}>
      <Text style={[local.pastilleTexte, { color: palette.ink }]}>{texte}</Text>
    </Presse>
  );
  return (
    <CarteDuMenu style={styles.bandeau}>
      <View
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
        testID="carte-du-trace"
        onLayout={(e) => onHauteur?.(Math.round(e.nativeEvent.layout.height))}
      />
      {/*
        LE TITRE ET LA CONSIGNE SE LISENT — entre la silhouette et les quatre
        gestes, il restait 44 points à 375 de large : « Tra… », « Touche z
        le … ». La consigne est le mode d'emploi du tracé : elle prend sa
        ligne, pleine largeur, sous l'en-tête. Et la silhouette cède la
        sienne au titre, qui dit déjà ce qu'elle dessinait : il tient en deux
        lignes, à hauteur des gestes (trois si le téléphone grossit le texte).
      */}
      <View style={styles.bandeauEntete}>
        <View style={styles.bandeauTexte}>
          <Text style={[styles.bandeauTitre, local.titre]} numberOfLines={2} maxFontSizeMultiplier={PLAFOND_BARRE}>
            Tracer des murs
          </Text>
        </View>
        <View style={styles.bandeauGestes}>
          {coins >= 3 && geste('Fermer la pièce', 'Fermer la pièce', SOLAIRES.rooms, palette.bleuTexte, onFermer)}
          {coins >= 1 && geste('Taper une longueur', 'Longueur', SOLAIRES.longueur, palette.bleuTexte, onCote)}
        </View>
      </View>
      <Text style={[local.aide, { color: palette.ink }]} accessibilityLiveRegion="polite">
        {consigneDuTrace(coins)}
      </Text>
      <View style={[local.reglages, styles.bandeauFilet]}>
        {pastille(aimant ? 'Aimant activé, toucher pour le couper' : 'Aimant coupé, toucher pour l’activer', aimant ? 'Aimant : oui' : 'Aimant : non', onAimant, aimant)}
        {pastille('Épaisseur des murs', motDEpaisseur(epaisseur), onEpaisseur, false)}
      </View>
    </CarteDuMenu>
  );
}

const local = StyleSheet.create({
  // Deux lignes réservées, même pour une : sinon la carte grandit d'un coin à
  // l'autre, et « Annuler » glisse sous le doigt qui le retape.
  aide: { fontSize: 14, lineHeight: 18, minHeight: 36 },
  // Sur une seule ligne à 375, à côté de deux gestes.
  titre: { letterSpacing: -0.4 },
  // Sur une seule ligne : « Fermer la » au-dessus de « pièce » se lisait mal.
  mot: { maxWidth: 96 },
  reglages: { flexDirection: 'row', gap: 8, paddingVertical: 8, flexWrap: 'wrap' },
  pastille: { minHeight: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, justifyContent: 'center' },
  pastilleTexte: { fontSize: 13, fontWeight: '600' },
});
