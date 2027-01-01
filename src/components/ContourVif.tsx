/**
 * LE CONTOUR VIF — la peau du badge Pro, prêtée à d'autres blocs.
 *
 * Le badge a établi la recette : une bande de bleus monotones qui glisse, et
 * un couvercle posé dessus, en retrait du bord — ce qui dépasse est le
 * contour, et il respire. La carte du comparatif Pro et le bouton
 * d'abonnement portent LE MÊME contour : trois dégradés réglés à la main
 * finiraient par diverger à la première retouche, alors la famille d'ors,
 * l'épaisseur du trait et le rythme vivent ici, et le badge les emprunte.
 *
 * C'EST LA VUE QUI GLISSE — la leçon du ruban, toujours : la bande est
 * dessinée UNE FOIS sur deux périodes, et une transformation native la
 * translate d'une période avant de reboucler. Rien sur le fil JS.
 *
 * La bande ne se dessine qu'une fois la taille du bloc connue (`onLayout`) :
 * contrairement au badge, une carte a la hauteur de son contenu.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Text } from './Texte';
import { useReduceMotion } from '../ui/useReduceMotion';
import Svg, {
  Defs,
  LinearGradient,
  Mask,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

/**
 * LA FAMILLE DE BLEUS, EN BOUCLE.
 *
 * Le Pro s'est longtemps signé à l'OR : un doré, un clair, un bronze. Sur
 * une application dont toute la signature tient en UN bleu saturé, cet or
 * était le seul endroit à parler une autre langue — relevé du patron :
 * « change le doré en bleu vivant ».
 *
 * Les trois teintes sont PROCHES, et c'est le cahier des charges : « on ne
 * doit pas voir clairement l'animation, mais on doit voir que ça vit ». Un
 * écart franc donnerait un arc-en-ciel qui défile ; ici la bande est
 * presque unie à tout instant, et seule la lente respiration se remarque.
 *
 * Le premier et le dernier arrêt sont LE MÊME, sans quoi la couture se
 * verrait à chaque tour.
 */
export const BLEUS = ['#2A62FF', '#6D9BFF', '#123FD1', '#2A62FF'] as const;

/** L'épaisseur du contour : celle du badge. */
export const TRAIT = 1.5;

/**
 * UNE VAGUE TOUTES LES QUATORZE SECONDES.
 *
 * Huit secondes, c'était encore une animation qu'on REGARDE. Ce qu'on veut
 * est plus discret : que le bloc ait l'air vivant quand l'œil s'y pose,
 * sans jamais attirer le regard pendant qu'on lit le prix à côté.
 */
export const DUREE_VAGUE = 14000;

export function ContourVif({
  rayon,
  fond,
  style,
  children,
}: {
  /** Le rayon du bloc : le couvercle prend le sien, moins le trait. */
  rayon: number;
  /** La peau du couvercle — le fond du bloc qu'on cerne. */
  fond: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const glisse = useRef(new Animated.Value(0)).current;
  /* « Réduire les animations » : la bande d'ors reste posée, immobile. */
  const reduit = useReduceMotion();
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    if (reduit) {
      glisse.setValue(0);
      return;
    }
    const boucle = Animated.loop(
      Animated.timing(glisse, {
        toValue: 1,
        duration: DUREE_VAGUE,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    boucle.start();
    return () => boucle.stop();
  }, [glisse, reduit]);

  // Le dégradé est LONG — plusieurs blocs de large — donc presque uni à
  // tout instant : on sent le mouvement, on ne compte pas les couleurs.
  const periode = dims ? Math.max(dims.w, dims.h) * 4 : 0;

  return (
    <View
      style={[style, { borderRadius: rayon }, styles.cadre]}
      onLayout={(e) =>
        setDims({
          w: e.nativeEvent.layout.width,
          h: e.nativeEvent.layout.height,
        })
      }>
      {dims && (
        <Animated.View
          style={[
            styles.bande,
            {
              width: periode * 2,
              height: dims.h,
              transform: [
                {
                  translateX: glisse.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -periode],
                  }),
                },
              ],
            },
          ]}>
          <Svg width={periode * 2} height={dims.h}>
            <Defs>
              <LinearGradient id="contour-vif" x1="0" y1="0" x2="1" y2="0">
                {BLEUS.map((teinte, i) => (
                  <Stop
                    key={i}
                    offset={`${Math.round((i / (BLEUS.length - 1)) * 100)}%`}
                    stopColor={teinte}
                  />
                ))}
              </LinearGradient>
            </Defs>
            {/* Deux rectangles, même dégradé : la copie entre par la droite
                pendant que l'originale sort par la gauche. */}
            <Rect x={0} width={periode} height={dims.h} fill="url(#contour-vif)" />
            <Rect
              x={periode}
              width={periode}
              height={dims.h}
              fill="url(#contour-vif)"
            />
          </Svg>
        </Animated.View>
      )}
      {/* Le couvercle : en retrait du trait, il laisse le contour — et
          porte le contenu, pour que rien ne se dessine sur la bande. */}
      <View
        style={[
          styles.couvercle,
          { borderRadius: Math.max(0, rayon - TRAIT), backgroundColor: fond },
        ]}>
        {children}
      </View>
    </View>
  );
}

/**
 * LA TYPO VIVE — un mot qui respire comme les lettres du badge.
 *
 * Même recette exactement : la bande de bleus glisse au fond, et un couvercle
 * de la couleur du bloc se pose dessus, TROUÉ au masque en forme du mot.
 * La seule différence avec le badge, c'est que le mot n'a pas de cotes
 * fixes : un vrai `Text` (invisible, mais lu par les lecteurs d'écran)
 * réserve la place et donne la mesure, puis le sandwich se dessine dessus.
 */
export function TexteVif({
  texte,
  taille,
  graisse = '800',
  /** La couleur du couvercle : le fond du bloc qui porte le mot. */
  fond,
  style,
}: {
  texte: string;
  taille: number;
  graisse?: TextStyle['fontWeight'];
  fond: string;
  style?: StyleProp<ViewStyle>;
}) {
  const glisse = useRef(new Animated.Value(0)).current;
  /* « Réduire les animations » : la bande d'ors reste posée, immobile. */
  const reduit = useReduceMotion();
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    if (reduit) {
      glisse.setValue(0);
      return;
    }
    const boucle = Animated.loop(
      Animated.timing(glisse, {
        toValue: 1,
        duration: DUREE_VAGUE,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    boucle.start();
    return () => boucle.stop();
  }, [glisse, reduit]);

  const periode = dims ? Math.max(60, dims.w) * 4 : 0;

  return (
    <View style={style}>
      {/* Le mot réserve sa place et reste lisible aux lecteurs d'écran ;
          c'est le dessin, par-dessus, qui le montre. */}
      <Text
        style={[styles.fantome, { fontSize: taille, fontWeight: graisse }]}
        numberOfLines={1}
        onLayout={(e) =>
          setDims({
            w: Math.ceil(e.nativeEvent.layout.width),
            h: Math.ceil(e.nativeEvent.layout.height),
          })
        }>
        {texte}
      </Text>
      {dims && (
        <View
          style={[StyleSheet.absoluteFill, styles.cadre]}
          pointerEvents="none">
          <Animated.View
            style={{
              width: periode * 2,
              height: dims.h,
              transform: [
                {
                  translateX: glisse.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -periode],
                  }),
                },
              ],
            }}>
            <Svg width={periode * 2} height={dims.h}>
              <Defs>
                <LinearGradient id="typo-vif" x1="0" y1="0" x2="1" y2="0">
                  {BLEUS.map((teinte, i) => (
                    <Stop
                      key={i}
                      offset={`${Math.round((i / (BLEUS.length - 1)) * 100)}%`}
                      stopColor={teinte}
                    />
                  ))}
                </LinearGradient>
              </Defs>
              <Rect x={0} width={periode} height={dims.h} fill="url(#typo-vif)" />
              <Rect
                x={periode}
                width={periode}
                height={dims.h}
                fill="url(#typo-vif)"
              />
            </Svg>
          </Animated.View>
          <Svg
            width={dims.w}
            height={dims.h}
            style={StyleSheet.absoluteFill}>
            <Defs>
              <Mask id="typo-troue">
                <Rect width={dims.w} height={dims.h} fill="#FFFFFF" />
                <SvgText
                  x={dims.w / 2}
                  // La ligne de base : au tiers bas du cadratin, comme le
                  // badge (H/2 + 0,36 × corps).
                  y={dims.h / 2 + taille * 0.36}
                  textAnchor="middle"
                  fontSize={taille}
                  fontWeight={String(graisse)}
                  fill="#000000">
                  {texte}
                </SvgText>
              </Mask>
            </Defs>
            <Rect
              width={dims.w}
              height={dims.h}
              fill={fond}
              mask="url(#typo-troue)"
            />
          </Svg>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Le rognage fait la forme : la bande dépasse largement, le bloc la
  // coupe — le bord compris, c'est lui le contour.
  cadre: { overflow: 'hidden' },
  bande: { position: 'absolute', top: 0, left: 0 },
  // `flexGrow` et non `flex: 1` : dans un bloc à hauteur AUTO (le popup
  // de la surprise), une base de zéro écraserait le couvercle ; ici il
  // prend la taille de son contenu, et grandit quand le bloc est fixé.
  couvercle: { flexGrow: 1, margin: TRAIT, overflow: 'hidden' },
  // Le mot fantôme : il réserve la place et parle aux lecteurs d'écran,
  // le dessin le montre.
  fantome: { opacity: 0 },
});
