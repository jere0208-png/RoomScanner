/**
 * LA PASTILLE D'OUTIL — une case de la barre du plan, une tuile d'« Afficher »,
 * et le grand bouton bleu qui change de mode.
 *
 * Elles vivaient dans l'écran des résultats — trois mille sept cents
 * lignes, l'écran le plus modifié de l'app. Quatre cents de plus pour un
 * bouton rond et son jeu d'icônes : chaque correction s'y faisait à
 * l'aveugle, et chaque ajout augmentait le risque de déplacer autre chose.
 *
 * Ici, elles ne dépendent de rien : un nom d'icône, un mot, un état, un
 * geste. La hauteur de la barre est exportée : les étages de l'écran se
 * posent dessus.
 */
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Text } from './Texte';
import Svg, { Path, Rect } from 'react-native-svg';
import { SOLAIRES } from '../ui/solaires';
import { estSombre, PLAFOND_BARRE, themedStyles, useTheme, type Palette } from '../theme';
import { Presse } from './Presse';
import { useGeste } from '../store/geste';
import { usePlanEnVol } from '../store/planEnVol';
import { haptic } from '../ui/haptic';
import { useBulle } from '../ui/bulle';
import { useReduceMotion } from '../ui/useReduceMotion';

export type ToolIcon =
  /* La nuit de la maquette : on éteint pour voir les lumières s'allumer. */
  | 'lune'
  /* L'exploration : on entre dans la pièce et l'on s'y promène. */
  | 'marcher'
  | 'plafond'
  | 'note'
  | 'save'
  | 'edit'
  /* « Mesurer » : la règle libre, entre deux points du plan. */
  | 'ruler'
  | 'surface'
  | 'elec'
  | 'furniture'
  /* « Meubler » : un autre meuble que le fauteuil du calque — on en pose un. */
  | 'meubler'
  | 'colors'
  | 'room'
  | 'image'
  | 'model'
  | 'rooms'
  | 'undo'
  /* « Refaire » : la même flèche que l'annulation, retournée. */
  | 'redo'
  | 'square'
  | 'check'
  | 'gaines'
  | 'murs'
  | 'appareil'
  | 'reperes'
  | 'plus'
  | 'points'
  /* « Décorer » : le rouleau du peintre — murs, sol, meubles. */
  | 'rouleau'
  | 'etiquette';

/*
  LES TRACES VIENNENT DU JEU « SOLAR BOLD » — refonte du patron.

  Le jeu maison au trait (2,4 d'épaisseur) a été remplacé par les
  silhouettes Solar Bold (collection SVGRepo, © Solar Icons, CC BY 4.0),
  vendues en dur par tools/gen-solaires.mjs dans src/ui/solaires.ts :
  une seule main pour tous les menus, et une silhouette porte plus loin
  qu'un contour — c'était déjà la règle du jeu précédent, le nouveau
  l'applique jusqu'au bout.
*/

/** Hauteur de la barre du bas, et du bouton bleu à côté d'elle. */
export const H_DOCK = 64;
/** Largeur du bouton bleu (Édition, Terminer, Visiter). */
export const L_BOUTON_MODE = 72;
/** L'écart entre deux blocs de l'habillage : barre, bouton, étages. */
export const ECART_DOCK = 8;

/**
 * RIEN À MONTRER : la phrase qui le dit. Relevé du patron : « empêche
 * l'activation des boutons Appareils, Meubles, etc. si aucun élément à
 * afficher ; au clic, le bouton ne devient pas actif et affiche un petit
 * message au-dessus ». Le bouton reste éteint et grisé ; un appui le fait
 * buter et montre la bulle (voir `ui/bulle`), au lieu d'allumer un calque
 * vide qu'on croirait cassé.
 */
function useAppui(vide: string | null | undefined, calque: boolean | undefined, onPress: () => void) {
  const cellule = useRef<View>(null);
  const montrerBulle = useBulle((s) => s.montrer);
  const toucher = () => {
    if (!vide) {
      /* UN CALQUE QUI BASCULE SE SENT — revue UX iOS : téléphone en main, on
         sait sans regarder que « Meubles » a basculé. */
      if (calque) haptic('leger');
      onPress();
      return;
    }
    haptic('butee');
    const v = cellule.current as unknown as {
      measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void;
    } | null;
    if (v?.measureInWindow) v.measureInWindow((x, y, w) => montrerBulle(vide, x + w / 2, y));
    else montrerBulle(vide, 0, 0);
  };
  return { cellule, toucher };
}

/**
 * UNE CASE DE LA BARRE DU BAS : l'icône, son mot dessous.
 *
 * Une rangée de pictogrammes se devine, elle ne se lit pas : le mot enlève
 * toute hésitation. Le fond est celui de la barre (`Verre`) ; la case ne
 * s'en détache que lorsqu'elle est en cours (panneau ouvert, pose attendue).
 */
export function ToolPill({
  icon,
  label,
  active,
  onPress,
  vide,
  ajout,
  compte,
  auMot,
}: {
  icon: ToolIcon;
  label: string;
  active: boolean;
  onPress: () => void;
  /**
   * CINQ CASES : CHACUNE PREND LA LARGEUR DE SON MOT. À parts égales, « Murs
   * droits » finissait en « Murs dro… » quand « Note » gardait du vide.
   */
  auMot?: boolean;
  /** Rien à faire ici : la phrase qui le dit (voir `useAppui`). */
  vide?: string | null;
  /**
   * UN BOUTON QUI AJOUTE porte son petit « + » — relevé du patron : « en mode
   * édition, avant les icônes d'ajout, rajoute un petit “+” pour comprendre
   * qu'on ajoute ».
   */
  ajout?: boolean;
  /** Combien de calques sont allumés derrière ce bouton : dit à VoiceOver
   * seul. À l'écran, un chiffre permanent se lisait comme une notification. */
  compte?: number;
}) {
  const c = useTheme();
  const styles = getStyles(c);
  const eteint = !!vide;
  const { cellule, toucher } = useAppui(vide, false, onPress);
  const teinte = eteint ? c.inkFaint : active ? c.bleuTexte : c.ink;
  return (
    <View style={auMot ? styles.caseAuMot : styles.case} ref={cellule}>
      <Presse
        style={[styles.appui, active && !eteint && styles.appuiActif, eteint && styles.eteint]}
        accessibilityLabel={label}
        accessibilityValue={compte ? { text: `${compte} allumé${compte > 1 ? 's' : ''}` } : undefined}
        /* Gros caractères : le mot est plafonné (voir PLAFOND_BARRE) ; un appui
           long le montre en grand dans la loupe d'iOS. */
        accessibilityShowsLargeContentViewer
        accessibilityLargeContentTitle={label}
        accessibilityHint={vide ?? undefined}
        accessibilityRole="button"
        accessibilityState={eteint ? { selected: false, disabled: true } : { selected: active }}
        hitSlop={{ top: 6, bottom: 6 }}
        onPress={toucher}>
        <View>
          <Svg width={22} height={22} viewBox="0 0 24 24">
            <Path d={SOLAIRES[icon]} fill={teinte} fillRule="evenodd" />
          </Svg>
          {ajout ? (
            <View pointerEvents="none" style={styles.ajout}>
              <Svg width={8} height={8} viewBox="0 0 10 10">
                <Path d="M5 1.5v7M1.5 5h7" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" />
              </Svg>
            </View>
          ) : null}
        </View>
        <Text
          style={[styles.mot, { color: teinte }]}
          numberOfLines={1}
          maxFontSizeMultiplier={PLAFOND_BARRE}
          // Le mot tient dans sa case, quitte à céder un point.
          adjustsFontSizeToFit
          minimumFontScale={0.8}>
          {label}
        </Text>
      </Presse>
    </View>
  );
}

/**
 * UNE TUILE D'« AFFICHER » : bleue quand le calque est montré, grise sinon.
 * L'effet est immédiat, le plan reste visible derrière le panneau.
 */
export function TuileCalque({
  icon,
  label,
  active,
  onPress,
  vide,
  basse = false,
}: {
  icon: ToolIcon;
  label: string;
  active: boolean;
  onPress: () => void;
  vide?: string | null;
  /** Petit écran : une tuile moins haute, pour laisser voir le plan. */
  basse?: boolean;
}) {
  const c = useTheme();
  const styles = getStyles(c);
  const eteint = !!vide;
  const plein = active && !eteint;
  const { cellule, toucher } = useAppui(vide, true, onPress);
  const teinte = plein ? '#FFFFFF' : eteint ? c.inkFaint : c.ink;
  return (
    <View style={styles.tuile} ref={cellule}>
      <Presse
        style={[styles.tuileAppui, basse && styles.tuileBasse, plein && styles.tuilePleine, eteint && styles.eteint]}
        accessibilityLabel={label}
        accessibilityHint={vide ?? undefined}
        accessibilityRole="button"
        accessibilityState={eteint ? { selected: false, disabled: true } : { selected: active }}
        onPress={toucher}>
        <Svg width={24} height={24} viewBox="0 0 24 24">
          <Path d={SOLAIRES[icon]} fill={teinte} fillRule="evenodd" />
        </Svg>
        <Text
          style={[styles.tuileMot, { color: teinte }]}
          numberOfLines={1}
          maxFontSizeMultiplier={1.4}
          adjustsFontSizeToFit
          minimumFontScale={0.75}>
          {label}
        </Text>
      </Presse>
    </View>
  );
}

/*
  LE CONTOUR DE FOURMIS DU BOUTON D'ÉDITION.

  Relevé du patron : « autour du bouton éditer, fais un contour de pointillés
  bleus de notre app, et fais-les tourner en animation ». C'est la marque du
  logiciel de dessin depuis toujours : des tirets qui défilent disent « ceci
  est EN COURS de modification ». Le bouton est devenu bleu plein : les
  tirets courent sur son bord, en blanc.

  LE MOTIF RETOMBE JUSTE. Le cycle du pointillé est un diviseur EXACT du tour
  — deux côtés droits et un cercle —, sinon le dernier tiret est coupé au
  raccord et saute à chaque tour.
*/
const HALO_RETRAIT = 3.5;
const HALO_L = L_BOUTON_MODE - 2 * HALO_RETRAIT;
const HALO_H = H_DOCK - 2 * HALO_RETRAIT;
const HALO_TOUR = 2 * (HALO_L - HALO_H) + Math.PI * HALO_H;
const HALO_CYCLE = HALO_TOUR / 26;
const HALO_TIRET = HALO_CYCLE * 0.5;
/** Un tour de fourmis par cycle : lent, régulier, sans à-coup au raccord. */
const HALO_DUREE = 700;
const RectAnime = Animated.createAnimatedComponent(Rect);

/**
 * LE BOUTON BLEU, au bout de la barre : entrer en édition, en sortir, ou
 * entrer dans la maquette. Toujours à la même place, sous le pouce.
 */
export function BoutonMode({
  icon,
  label,
  indice,
  encours = false,
  couvert = false,
  sansMot = false,
  onPress,
}: {
  icon: ToolIcon;
  label: string;
  /** Ce que fait l'appui, pour VoiceOver. */
  indice?: string;
  /** On modifie : le pointillé court sur le bord du bouton. */
  encours?: boolean;
  /** Une feuille est ouverte par-dessus : le pointillé reste, immobile, sous son voile. */
  couvert?: boolean;
  /** Une coche seule, sans mot ; il reste pour VoiceOver et la loupe. */
  sansMot?: boolean;
  onPress: () => void;
}) {
  const c = useTheme();
  const styles = getStyles(c);
  const fourmis = useRef(new Animated.Value(0)).current;
  /*
    LES FOURMIS NE TOURNENT QUE PENDANT L'ÉDITION, et s'arrêtent le temps
    d'un glisser (un meuble, un mur, un coin, une pièce) et sous une feuille ouverte : leur pas se calcule sur le fil
    JavaScript, celui qui suit le doigt quand on tire un mur, celui qui range
    les vignettes du catalogue (57 ms par seconde, catalogue au repos). « Réduire les animations » les fige : le
    contour reste pointillé, immobile, et dit toujours « vous modifiez ».
  */
  const meubleTenu = useGeste((s) => s.enCours);
  const murTenu = usePlanEnVol((s) => s.plan !== null);
  const enGeste = meubleTenu || murTenu;
  const reduit = useReduceMotion();
  const tourne = encours && !couvert && !enGeste && !reduit;
  useEffect(() => {
    if (!tourne) return;
    fourmis.setValue(0);
    const boucle = Animated.loop(
      Animated.timing(fourmis, {
        toValue: 1,
        duration: HALO_DUREE,
        easing: Easing.linear,
        useNativeDriver: false,
      }),
    );
    boucle.start();
    return () => boucle.stop();
  }, [tourne, fourmis]);
  return (
    <Presse
      style={styles.mode}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={indice}
      accessibilityShowsLargeContentViewer
      accessibilityLargeContentTitle={label}
      onPress={onPress}>
      {encours && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width={L_BOUTON_MODE} height={H_DOCK} viewBox={`0 0 ${L_BOUTON_MODE} ${H_DOCK}`}>
            <RectAnime
              x={HALO_RETRAIT}
              y={HALO_RETRAIT}
              width={HALO_L}
              height={HALO_H}
              rx={HALO_H / 2}
              stroke="rgba(255,255,255,0.75)"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeDasharray={[HALO_TIRET, HALO_CYCLE - HALO_TIRET]}
              /* Le décalage court d'un cycle entier : au bout, le motif est
                 retombé sur lui-même, sans que l'œil voie le raccord. */
              strokeDashoffset={fourmis.interpolate({
                inputRange: [0, 1],
                outputRange: [0, -HALO_CYCLE],
              })}
              fill="none"
            />
          </Svg>
        </View>
      )}
      {sansMot ? (
        /* Seule, la coche porte tout : au trait, épaisse, plus forte que le
           pointillé qui l'entoure. */
        <Svg width={30} height={30} viewBox="0 0 24 24">
          {/* Son nom la sépare du crayon : au même rang, il hériterait de son trait épais sur l'iPhone. */}
          <Path key="coche" d={SOLAIRES.coche} fill="none" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      ) : (
        <Svg width={22} height={22} viewBox="0 0 24 24">
          <Path d={SOLAIRES[icon]} fill="#FFFFFF" fillRule="evenodd" />
        </Svg>
      )}
      {!sansMot && (
        <Text
          style={[styles.mot, styles.motMode]}
          numberOfLines={1}
          maxFontSizeMultiplier={PLAFOND_BARRE}
          adjustsFontSizeToFit
          minimumFontScale={0.8}>
          {label}
        </Text>
      )}
    </Presse>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    case: { flex: 1, minWidth: 0 },
    caseAuMot: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 0 },
    appui: {
      height: H_DOCK - 12,
      borderRadius: (H_DOCK - 12) / 2,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 2,
    },
    appuiActif: { backgroundColor: c.blueSoft },
    /* Rien à montrer : le bouton s'efface d'un ton, sans disparaître. */
    eteint: { opacity: 0.55 },
    mot: { fontSize: 11.5, fontWeight: '600', letterSpacing: -0.1, marginTop: 3, textAlign: 'center' },
    ajout: {
      position: 'absolute',
      top: -4,
      left: -8,
      width: 14,
      height: 14,
      borderRadius: 7,
      backgroundColor: c.blue,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tuile: { width: '33.333%', padding: 4 },
    tuileAppui: {
      height: 68,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
      gap: 5,
      backgroundColor: estSombre(c) ? 'rgba(255,255,255,0.09)' : 'rgba(11,13,18,0.055)',
    },
    tuileBasse: { height: 56, gap: 3 },
    tuilePleine: { backgroundColor: c.blue },
    tuileMot: { fontSize: 13, fontWeight: '600' },
    mode: {
      width: L_BOUTON_MODE,
      height: H_DOCK,
      borderRadius: H_DOCK / 2,
      backgroundColor: c.blue,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#0B0D12',
      shadowOpacity: 0.18,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 5 },
    },
    motMode: { color: '#FFFFFF', paddingHorizontal: 6 },
  }),
);
