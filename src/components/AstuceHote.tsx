/**
 * L'ASTUCE QUI PASSE — montée une fois pour toute l'application.
 *
 * Une pastille sous l'en-tête, qui descend, se lit, et s'en va. Elle ne
 * demande rien : ni appui, ni décision. C'est la troisième façon de parler que
 * l'application n'avait pas — l'alerte arrête tout, la feuille demande un
 * choix, celle-ci se contente de dire.
 *
 * ELLE NE PREND JAMAIS LE DOIGT. Une pastille qui avale un appui pendant les
 * quatre secondes où elle passe, c'est un bouton manqué et un utilisateur qui
 * ne comprend pas pourquoi. Elle est traversante d'un bout à l'autre — sauf
 * sa croix et le geste qu'elle propose, les seuls endroits où l'on peut
 * vouloir la toucher.
 *
 * ELLE VIT EN BAS DE `App`, comme l'alerte et pour la même raison : elle naît
 * là où le geste se produit, et l'écran qui l'a levée peut très bien
 * disparaître entre-temps — c'est même le cas de la plus importante d'entre
 * elles, celle du plan qu'on vient d'enregistrer avant de sortir.
 */
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { Text } from './Texte';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import {
  radius,
  shadowCard,
  themedStyles,
  useTheme,
  type Palette,
} from '../theme';
import { SOLAIRES } from '../ui/solaires';
import { annoncer, lecteurDEcranActif, useLecteurDEcran } from '../ui/annoncer';
import { useAstuce } from '../ui/astuce';
import { useReduceMotion } from '../ui/useReduceMotion';
import { useFinDuScan } from '../store/finDuScan';
import { useScanStore } from '../store/scanStore';
import { sansMotSeul } from '../ui/mots';
import { CroixFermer } from './CroixFermer';
import { Presse } from './Presse';

/**
 * COMBIEN DE TEMPS ELLE RESTE.
 *
 * Trois secondes : le temps de lire une phrase courte et de revenir à ce
 * qu'on faisait. Elle en restait quatre — relevé du patron : « elles
 * s'affichent légèrement trop longtemps et gâchent la vue des boutons ».
 */
export const DUREE_ASTUCE = 3000;
/**
 * Celle qui porte un geste reste plus longtemps : on lit, PUIS on décide
 * d'appuyer — deux temps, pas un.
 */
export const DUREE_ASTUCE_ACTION = 5000;
/** Avec VoiceOver, la phrase s'écoute, puis le bouton se cherche au balayage : le même délai que « Annuler ». */
export const DUREE_ASTUCE_LECTEUR = 12000;
/** L'en-tête d'une page (12 + 40 points, voir `EnTetePage`) et un peu d'air. */
export const SOUS_L_EN_TETE = 60;
/** L'air entre la pastille et les bords de l'écran. */
const MARGE = 14;
/** L'entrée et la sortie : assez pour qu'on la voie venir, pas plus. */
export const GLISSE_ASTUCE = 220;
/**
 * L'ÉCHO DE L'ENTRÉE — relevé du patron : « une animation rapide “écho” pour
 * l'apparition du message ». Deux ondes partent du contour de la pastille et
 * s'effacent en s'élargissant, comme le signal du scan : la marque de la
 * maison, en un demi-temps.
 */
export const ECHO_ASTUCE = 560;

/**
 * LE TEXTE PLUS GRAND EST SUIVI JUSQU'À 1,3 — au-delà, la pastille couvrirait
 * la moitié du plan et ses mots se coupaient au milieu.
 */
const PLAFOND_ASTUCE = 1.3;

/**
 * LE BOUTON PASSE DESSOUS QUAND LE TEXTE N'A PLUS SA PLACE. À côté d'un long
 * bouton, « Recoin fermé sans porte : compté comme une gaine » n'avait plus que
 * 90 points et se coupait. Deux lignes au plus à côté du bouton ; au-delà, le
 * texte prend toute la largeur. Largeurs moyennes d'un caractère : 7 et 7,6.
 */
export function boutonDessous(
  texte: string,
  bouton: string,
  largeur: number,
  echelle: number,
): boolean {
  const e = Math.min(PLAFOND_ASTUCE, Math.max(1, echelle));
  // Marges, icône, croix et les trois écarts ; puis le bouton et ses bords.
  const reste = largeur - 21 - 17 - 34 - 30 - (bouton.length * 7.6 * e + 26);
  const mot = Math.max(...texte.split(/\s+/).map(m => m.length)) * 7 * e;
  return reste < mot || (texte.length * 7 * e) / reste > 2;
}

export function AstuceHote() {
  const courante = useAstuce(s => s.courante);
  const fermer = useAstuce(s => s.fermer);
  const c = useTheme();
  const styles = getStyles(c);
  const marges = useSafeAreaInsets();
  const ancreHaute = useAstuce(s => s.ancreHaute);
  const immobile = useReduceMotion();
  // Tient `lecteurDEcranActif` à jour : cet hôte vit aussi longtemps que l'app.
  useLecteurDEcran();
  const { width: largeurEcran, fontScale } = useWindowDimensions();
  const largeurMax = Math.min(460, largeurEcran - 2 * MARGE);
  /*
    LA FILE ATTEND LA FIN DE LA PAGE DE FIN DE SCAN : elle ne montre que le
    plan et deux boutons. L'astuce courante garde sa place et ne commence son
    temps qu'après « Continuer ». La page ne vit que sur l'écran du plan :
    ailleurs, elle ne retient rien.
  */
  const finDuScan = useFinDuScan(s => s.fin !== null);
  const surLePlan = useScanStore(s => s.screen === 'result');
  /*
    RIEN SUR L'ÉCRAN DU SCAN, D'OÙ QUE ÇA VIENNE : « Glissez vers le haut pour
    l'incliner » y cachait « Éloignez-vous », la consigne de l'iPhone. Ce qui
    naît pendant un scan se dit après.
  */
  const auScan = useScanStore(s => s.screen === 'scan');
  // Même attente sous un doigt qui trace : la pastille se posait sur sa loupe.
  const retenue = useAstuce(e => e.retenue);
  const enAttente = (finDuScan && surLePlan) || auScan || retenue;
  const vie = useRef(new Animated.Value(0)).current;
  const echo = useRef(new Animated.Value(1)).current;

  /*
    ELLE SE DIT AUSSI — « Plan enregistré », « Recoin fermé »… passaient en
    silence : VoiceOver ne voit pas naître une pastille que personne n'a
    touchée. À l'instant où elle paraît, et pas quand on la met en file.
  */
  const { texte: phrase, action } = courante ?? {};
  useEffect(() => {
    if (!phrase || enAttente) return;
    // Le point : la même phrase, au signe près, que l'écran du plan — dite une seule fois.
    annoncer(action ? `${/[.!?]$/.test(phrase) ? phrase : `${phrase}.`} ${action.label} disponible.` : phrase);
  }, [phrase, action, enAttente]);

  useEffect(() => {
    if (!courante || enAttente) return;
    let vivant = true;
    vie.setValue(0);
    echo.setValue(immobile ? 1 : 0);
    const onde = Animated.timing(echo, {
      toValue: 1,
      duration: ECHO_ASTUCE,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    if (!immobile) onde.start();
    const entrer = Animated.timing(vie, {
      toValue: 1,
      duration: immobile ? 0 : GLISSE_ASTUCE,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    const sortir = Animated.timing(vie, {
      toValue: 0,
      duration: immobile ? 0 : GLISSE_ASTUCE,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    });
    /*
      L'ATTENTE EST UNE ANIMATION, PAS UN MINUTEUR.

      `Animated.delay` vit dans la même séquence que l'entrée et la sortie :
      si le composant se démonte au milieu, tout s'arrête ensemble. Un
      `setTimeout` à côté survivrait à l'arrêt de la séquence et fermerait une
      astuce déjà remplacée.
    */
    const suite = Animated.sequence([
      entrer,
      // Celle qui reste ne compte pas son temps : on la ferme, ou elle n'est plus vraie.
      Animated.delay(
        !courante.action
          ? DUREE_ASTUCE
          : lecteurDEcranActif()
            ? DUREE_ASTUCE_LECTEUR
            : DUREE_ASTUCE_ACTION,
      ),
      sortir,
    ]);
    if (courante.reste) entrer.start();
    else
      suite.start(({ finished }) => {
        if (finished && vivant) fermer();
      });
    return () => {
      vivant = false;
      (courante.reste ? entrer : suite).stop();
      onde.stop();
    };
  }, [courante, vie, echo, fermer, immobile, enAttente]);

  if (!courante || enAttente) return null;
  const fete = !!courante.fete;
  const dessous =
    !!courante.action &&
    boutonDessous(courante.texte, courante.action.label, largeurMax, fontScale);
  const dessin = courante.icone ?? (fete ? 'etoile' : 'baguette');
  /*
    EN HAUT, PARTOUT. Le patron l'avait demandé pour le plan, où elle couvrait
    la barre d'outils ; en bas de l'accueil, elle couvrait de même la barre
    noire et « Visiter ». Un message n'a qu'une place : sous l'en-tête. Il y
    passe devant ce que la page y met (la recherche de « Mes plans ») : on n'y
    dit donc que ce que l'écran ne montre pas déjà. Ce qui s'ANNULE est en
    bas, sous le pouce (`BandeauAnnuler`), et ne croise pas un message d'en
    haut. Le plan déclare le bas de sa rangée « Visiter ·
    2D » (voir `ancrer`) ; ailleurs, c'est le bas de l'en-tête commun.
  */
  const haut =
    ancreHaute !== null ? ancreHaute + 8 : marges.top + SOUS_L_EN_TETE;
  const bouton = courante.action ? (
    <Presse
      accessibilityRole="button"
      accessibilityLabel={courante.action.label}
      hitSlop={10}
      style={[styles.action, fete && styles.actionFete]}
      onPress={() => {
        courante.action?.faire();
        // Ce qu'il fait peut avoir sa réponse à dire : la fermer avec l'ancienne la taisait (« WC : une porte y reste »).
        if (useAstuce.getState().courante === courante) fermer();
      }}
    >
      <Text
        maxFontSizeMultiplier={PLAFOND_ASTUCE}
        style={[styles.actionTexte, fete && styles.actionTexteFete]}
      >
        {courante.action.label}
      </Text>
    </Presse>
  ) : null;
  /** Une onde : elle part du contour, s'élargit et s'éteint. */
  const onde = (debut: number, ampleur: number, opacite: number) => ({
    opacity: echo.interpolate({
      inputRange: [debut, debut + 0.05, 1],
      outputRange: [0, opacite, 0],
      extrapolate: 'clamp',
    }),
    transform: [
      {
        scaleX: echo.interpolate({
          inputRange: [debut, 1],
          outputRange: [1, 1 + ampleur * 0.45],
          extrapolate: 'clamp',
        }),
      },
      {
        scaleY: echo.interpolate({
          inputRange: [debut, 1],
          outputRange: [1, 1 + ampleur],
          extrapolate: 'clamp',
        }),
      },
    ],
  });
  return (
    <Animated.View
      // Traversante : voir l'en-tête. La croix, elle, prend son appui.
      pointerEvents="box-none"
      style={[
        styles.zone,
        { top: haut },
        {
          opacity: vie,
          transform: [
            {
              translateY: vie.interpolate({
                inputRange: [0, 1],
                outputRange: [-14, 0],
              }),
            },
            // Le petit rebond de l'entrée, qui accompagne l'écho.
            {
              scale: echo.interpolate({
                inputRange: [0, 0.35, 1],
                outputRange: [0.9, 1.03, 1],
              }),
            },
          ],
        },
      ]}
    >
      <View pointerEvents="box-none">
        {!immobile && (
          <>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.onde,
                dessous && styles.piluleHaute,
                onde(0, 0.9, 0.55),
              ]}
            />
            <Animated.View
              pointerEvents="none"
              style={[
                styles.onde,
                dessous && styles.piluleHaute,
                onde(0.22, 0.65, 0.4),
              ]}
            />
          </>
        )}
        {/*
        LA PASTILLE AUSSI EST TRAVERSANTE. Seule la bande invisible autour
        l'était : posée sur « Terminer », la pastille gardait l'appui trois
        secondes. `box-none` lui retire le sien, et l'icône et le mot sont
        réunis sous un `none` — sans lui, c'est le texte qui le prendrait.
      */}
        <View
          pointerEvents="box-none"
          style={[
            styles.pilule,
            dessous && styles.piluleHaute,
            { maxWidth: largeurMax },
            fete && styles.pilulefete,
          ]}
        >
          <View pointerEvents="box-none" style={styles.rangee}>
            <View pointerEvents="none" style={styles.message}>
              <Svg width={17} height={17} viewBox="0 0 24 24">
                <Path
                  d={SOLAIRES[dessin] ?? SOLAIRES.etoile}
                  fill={fete ? '#FFFFFF' : c.blue}
                  fillRule="evenodd"
                />
              </Svg>
              <Text
                style={[styles.texte, fete && styles.texteFete]}
                maxFontSizeMultiplier={PLAFOND_ASTUCE}
                numberOfLines={4}
              >
                {sansMotSeul(courante.texte)}
              </Text>
            </View>
            {dessous ? null : bouton}
            {/* La croix prend le doigt : pour qui a déjà lu. */}
            <CroixFermer
              nom={courante.croix?.nom ?? 'Fermer l’astuce'}
              onFermer={() => {
                fermer();
                courante.croix?.faire();
              }}
            />
          </View>
          {dessous ? (
            <View pointerEvents="box-none" style={styles.dessous}>
              {bouton}
            </View>
          ) : null}
        </View>
      </View>
    </Animated.View>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    zone: {
      position: 'absolute',
      left: MARGE,
      right: MARGE,
      alignItems: 'center',
    },
    // L'onde de l'écho : le contour de la pastille, qui s'élargit et s'efface.
    onde: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      borderRadius: radius.pill,
      borderWidth: 2,
      borderColor: c.blue,
    },
    pilule: {
      paddingVertical: 6,
      paddingLeft: 15,
      paddingRight: 6,
      borderRadius: radius.pill,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.line,
      ...shadowCard,
    },
    // Le bouton dessous : sous le texte, aligné sur lui, l'arrondi d'une carte.
    piluleHaute: { borderRadius: radius.lg, paddingVertical: 10 },
    dessous: { flexDirection: 'row', paddingLeft: 27, paddingTop: 8 },
    rangee: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    /* La fête prend la couleur de la maison : on ne félicite pas en gris. */
    pilulefete: { backgroundColor: c.blue, borderColor: c.blue },
    /*
      ELLES CÈDENT DE LA PLACE, ELLES N'EN DEMANDENT PAS. La pastille épouse son
      contenu ; un `flex: 1` y pèse zéro sur l'iPhone, et le texte disparaissait
      (relevé du patron, 30/12/2026 : « message de sauvegarde mal fait »).
    */
    message: {
      flexShrink: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    texte: { flexShrink: 1, color: c.ink, fontSize: 13.5, lineHeight: 18 },
    texteFete: { color: '#FFFFFF' },
    action: {
      paddingVertical: 8,
      paddingHorizontal: 13,
      borderRadius: radius.pill,
      backgroundColor: c.blue,
    },
    actionFete: { backgroundColor: '#FFFFFF' },
    actionTexte: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
    // Sur du blanc, en clair comme en sombre : `bleuTexte`, éclairci pour le sombre, s'y perdrait.
    actionTexteFete: { color: c.blue },
  }),
);
