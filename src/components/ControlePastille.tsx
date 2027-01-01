/**
 * LA PASTILLE DE CONTRÔLE — le verdict des normes, lisible sans l'ouvrir.
 *
 * Relevé du patron : « mets le bouton contrôle en plus petit à côté du
 * switch 2D/3D, avec une légère onde rouge qui bump du bouton si
 * l'appartement n'est pas aux normes ; si rien n'est à redire, le contour
 * devient vert fixe. »
 *
 * Le contrôle vivait dans la colonne du bas, en pastille pleine largeur qui
 * apparaissait et disparaissait avec les constats : un verdict qui bouge de
 * place ne se consulte pas, il se cherche. Il tient maintenant dans un rond
 * posé contre le sélecteur de vue — toujours là, toujours au même endroit —
 * et c'est sa COULEUR qui parle : rouge qui pulse tant qu'une erreur reste,
 * gris s'il reste seulement à poser, vert plein quand le logement est bon.
 *
 * L'onde est une seule bague qui s'élargit en s'effaçant, quatre secondes
 * de période : assez lente pour dire « viens voir » sans crier — le mot du
 * patron est « légère ».
 */
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Text } from './Texte';
import Svg, { Path } from 'react-native-svg';
import { SOLAIRES } from '../ui/solaires';
import { ombreBouton, PLAFOND_BARRE, themedStyles, useTheme, type Palette } from '../theme';
import { useReduceMotion } from '../ui/useReduceMotion';
import { Presse } from './Presse';

/**
 * Diamètre du bouton : celui des autres ronds de l'en-tête, où il vit
 * désormais. Le dessin, lui, ne change pas — le patron, sur la maquette qui
 * le remplaçait par une coche : « notre icône était bien comme elle était ».
 */
const D = 44;

export function ControlePastille({
  alertes,
  manques = 0,
  commence = true,
  releve = false,
  aPrevoir = false,
  onPress,
}: {
  /** Ce qui est FAUX. Lui seul se compte, et lui seul est rouge. */
  alertes: number;
  /** Ce qui reste à poser : le bouclier devient gris, sans compte (voir `estUnManque`). */
  manques?: number;
  /** Une alimentation n'est pas comptée : « conforme » tout court le tairait. */
  aPrevoir?: boolean;
  /**
   * LE PARTICULIER NE PASSE PAS UN CONTRÔLE DE NORMES — relevé du patron,
   * point 1 de la réflexion « grand public ». Pour lui, la pastille ne dit
   * que les défauts du RELEVÉ : un contour ouvert, des murs en double.
   */
  releve?: boolean;
  /*
    L'INSTALLATION A-T-ELLE COMMENCÉ ?

    Trouvé en parcourant l'application comme un utilisateur qui la
    découvre : on pose un séjour — le premier geste de l'app — et la
    pastille passe aussitôt au rouge, onde qui bat, « 3 points à
    corriger ». Les constats sont justes (cinq socles exigés, aucun posé)
    mais ils reprochent à quelqu'un de n'avoir pas encore fait ce qu'il
    vient d'ouvrir l'application pour faire.

    Une pièce sans le moindre appareil n'est pas une installation NON
    CONFORME : c'est une installation qui n'existe pas encore. Le verdict
    attend donc le premier appareil posé.
  */
  commence?: boolean;
  onPress: () => void;
}) {
  const c = useTheme();
  const styles = getStyles(c);
  const onde = useRef(new Animated.Value(0)).current;
  const enAlerte = alertes > 0 && commence;
  const reduit = useReduceMotion();

  useEffect(() => {
    /* « Réduire les animations » : la boucle ne tourne pas, la valeur de
       repos est posée — l'état se lit par sa couleur et son libellé. */
    if (!enAlerte || reduit) {
      onde.stopAnimation();
      onde.setValue(0);
      return;
    }
    const boucle = Animated.loop(
      Animated.sequence([
        Animated.timing(onde, {
          toValue: 1,
          duration: 1600,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        // La bague repart de zéro après un temps mort : une onde qui
        // enchaîne sans respirer devient un gyrophare.
        Animated.timing(onde, {
          toValue: 0,
          duration: 1,
          delay: 2400,
          useNativeDriver: true,
        }),
      ]),
    );
    boucle.start();
    return () => boucle.stop();
  }, [enAlerte, onde, reduit]);

  const teinte = enAlerte ? c.danger : !commence || manques > 0 ? c.inkFaint : c.green;
  return (
    <Animated.View style={styles.cadre}>
      {enAlerte && commence && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.onde,
            {
              borderColor: c.danger,
              opacity: onde.interpolate({
                inputRange: [0, 0.15, 1],
                outputRange: [0, 0.55, 0],
              }),
              transform: [
                {
                  // 1,45 et pas plus — relevé du patron : « fais moins
                  // propager l'onde ». À 1,9 elle léchait le sélecteur de
                  // vue ; elle doit dire « viens voir », pas envahir.
                  scale: onde.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.45],
                  }),
                },
              ],
            },
          ]}
        />
      )}
      <Presse
        accessibilityLabel={
          releve
            ? `Défauts du relevé — ${alertes} à corriger`
            : !commence
            ? // Rien n'est encore posé : la pastille INVITE, elle ne juge
              // pas. Elle ouvre le même écran, qui dira quoi poser.
              'Contrôle des normes'
            : enAlerte
              ? `Contrôle — ${alertes} point${alertes > 1 ? 's' : ''} à corriger`
              : manques > 0
                ? `Contrôle — ${manques} point${manques > 1 ? 's' : ''} à compléter`
              : aPrevoir
                ? 'Contrôle — rien à corriger, une alimentation à prévoir'
                : 'Contrôle — conforme'
        }
        hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
        style={[styles.bouton, { borderColor: teinte }]}
        onPress={onPress}>
        <Svg width={23} height={23} viewBox="0 0 24 24">
          <Path d={SOLAIRES.bouclier} fill={teinte} fillRule="evenodd" />
        </Svg>
      </Presse>
      {/*
        LE COMPTE, SUR LE BOUTON — relevé du patron : « peaufine la partie
        élec ». Le rouge disait « pas aux normes », pas COMBIEN. Une
        pastille de compte, celle des notifications d'iOS : on sait d'un coup
        d'œil s'il reste un point ou douze, sans ouvrir la feuille. Elle ne
        prend pas le doigt — c'est le bouton qui ouvre.
      */}
      {enAlerte && (
        <View style={styles.compte} pointerEvents="none" testID="compte-alertes">
          <Text style={styles.compteTexte} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE}>
            {alertes > 99 ? '99+' : String(alertes)}
          </Text>
        </View>
      )}
    </Animated.View>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    /* Le cadre fait la taille du bouton : l'onde déborde SANS pousser la
       rangée — elle est absolue, et ne prend aucun toucher. */
    compte: {
      position: 'absolute',
      top: -3,
      right: 0,
      minWidth: 18,
      height: 18,
      paddingHorizontal: 4,
      borderRadius: 9,
      backgroundColor: c.danger,
      borderWidth: 1.5,
      borderColor: c.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    compteTexte: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
    cadre: {
      width: D,
      height: D,
      alignItems: 'center',
      justifyContent: 'center',
    },
    onde: {
      position: 'absolute',
      width: D,
      height: D,
      borderRadius: D / 2,
      borderWidth: 2,
    },
    bouton: {
      width: D,
      height: D,
      borderRadius: D / 2,
      borderWidth: 2.5,
      backgroundColor: c.surface,
      alignItems: 'center',
      justifyContent: 'center',
      ...ombreBouton,
    },
  }),
);
