/**
 * LA TOUCHE EN GELÉE — le même retour au doigt pour tous les boutons de l'app.
 *
 * Demande du patron (30/12/2026) : « l'animation rapide au clic sur des boutons,
 * comme s'ils étaient appuyés, puis relâchés comme de la gelée […] sa fluidité a une
 * importance ». La touche s'écrase sous le doigt, puis revient en tremblant un peu :
 * la largeur et la hauteur ont chacune leur ressort, et c'est leur décalage qui fait
 * la matière molle.
 *
 * CE QUI LA REND GRATUITE POUR LE RESTE DE L'APP :
 *  - tout tourne sur le fil natif : un plan qui se recalcule ne la saccade pas ;
 *  - rien ne tourne au repos, et une touche ne se redessine jamais pour s'animer ;
 *  - elle coûte au rendu ce que coûte un `TouchableOpacity` (une quarantaine de
 *    microsecondes, mesuré le 30/12), qui porte aussi sa vue animée.
 *
 * DANS CE QUI DÉFILE, `unstable_pressDelay={DELAI_EN_LISTE}` : le doigt qui part faire
 * défiler ne creuse pas la ligne au passage ; un appui bref la creuse quand même.
 *
 * L'ÉCRASEMENT SE COMPTE EN POINTS, PAS EN POURCENTAGE : cinq points de moins sur un
 * rond de 44 se voient ; en proportion, une ligne pleine largeur aurait perdu quarante
 * points et la liste entière aurait semblé respirer.
 *
 * ELLE NE REBONDIT QUE SI L'APPUI COMPTE. Un doigt qui fait défiler une liste, ou qui
 * ressort de la touche, la laisse revenir sans bruit : rebondir dirait « c'est fait ».
 */
import React, { useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  type View,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { dureeDuMouvement, reduireLesAnimations } from '../ui/useReduceMotion';

/** Ce que la touche perd sous le doigt : cinq points, plus deux centièmes de sa cote. */
export const PRESSE_CREUX = 5;
/** L'échelle ne descend jamais plus bas, même sur la plus petite touche. */
export const PRESSE_ECHELLE_MIN = 0.88;
/** Opacité de la touche sous le doigt. */
export const PRESSE_OPACITE = 0.85;

/** Le temps de savoir si le doigt défile (voir plus haut), en millisecondes. */
export const DELAI_EN_LISTE = 60;

/** L'échelle d'une touche enfoncée, selon sa plus grande cote (en points). */
export function echelleEnfoncee(cote: number): number {
  return cote > 0 ? Math.max(PRESSE_ECHELLE_MIN, 0.98 - PRESSE_CREUX / cote) : 0.94;
}

type Hote = { getBoundingClientRect?: () => { width: number; height: number } };
const coteDe = (e?: GestureResponderEvent): number => {
  const r = (e?.currentTarget as unknown as Hote | undefined)?.getBoundingClientRect?.();
  return r ? Math.max(r.width, r.height) : 0;
};

/*
  LES DEUX RESSORTS. Au doigt, un aller sec, sans dépassement. Au lâcher, la largeur
  part plus vite que la hauteur : elles se croisent deux fois, et tout est posé en
  moins d'une demi-seconde.
*/
const ENFONCE = { stiffness: 900, damping: 45, mass: 1, useNativeDriver: true } as const;
const REBOND_LARGEUR = { stiffness: 520, damping: 13, mass: 1, useNativeDriver: true } as const;
const REBOND_HAUTEUR = { stiffness: 330, damping: 12, mass: 1, useNativeDriver: true } as const;
const REPOS = { stiffness: 500, damping: 40, mass: 1, useNativeDriver: true } as const;

/** Le mouvement d'une touche, gardé d'un rendu à l'autre (voir `useGelee`). */
function fabriquer() {
  const largeur = new Animated.Value(1);
  const hauteur = new Animated.Value(1);
  const appui = new Animated.Value(0);
  /** Validée avant que la touche ne se relève (un appui bref) : elle rebondira. */
  let valide = false;
  const voiler = (vers: number) =>
    Animated.timing(appui, { toValue: vers, duration: dureeDuMouvement(vers ? 60 : 180), useNativeDriver: true }).start();
  const rebondir = () => {
    voiler(0);
    if (reduireLesAnimations()) return;
    Animated.spring(largeur, { ...REBOND_LARGEUR, toValue: 1 }).start();
    Animated.spring(hauteur, { ...REBOND_HAUTEUR, toValue: 1 }).start();
  };
  let enfoncee = false;
  return {
    largeur,
    hauteur,
    appui,
    enfoncer: (cote: number, fixe: boolean) => {
      valide = false;
      enfoncee = true;
      voiler(1);
      if (fixe || reduireLesAnimations()) return;
      const e = echelleEnfoncee(cote);
      Animated.spring(largeur, { ...ENFONCE, toValue: e }).start();
      Animated.spring(hauteur, { ...ENFONCE, toValue: e }).start();
    },
    lacher: () => {
      enfoncee = false;
      if (valide) {
        valide = false;
        rebondir();
        return;
      }
      voiler(0);
      if (reduireLesAnimations()) return;
      Animated.spring(largeur, { ...REPOS, toValue: 1 }).start();
      Animated.spring(hauteur, { ...REPOS, toValue: 1 }).start();
    },
    /** L'appui compte. iOS le dit tantôt avant de relever la touche, tantôt juste après. */
    valider: () => {
      if (enfoncee) valide = true;
      else rebondir();
    },
  };
}

function useGelee(opaciteAuRepos: number, opaciteEnfoncee: number) {
  const ref = useRef<{ gelee: ReturnType<typeof fabriquer>; cle: number; style: object } | null>(null);
  const cle = opaciteAuRepos * 1000 + opaciteEnfoncee;
  // Le même style d'un rendu à l'autre : les valeurs animées ne se refabriquent pas.
  if (!ref.current || ref.current.cle !== cle) {
    const g = ref.current?.gelee ?? fabriquer();
    ref.current = {
      gelee: g,
      cle,
      style: {
        // Le voile S'AJOUTE à l'opacité propre : une touche grisée ne s'éclaircit pas sous le doigt.
        opacity: g.appui.interpolate({
          inputRange: [0, 1],
          outputRange: [opaciteAuRepos, opaciteAuRepos * opaciteEnfoncee],
        }),
        transform: [{ scaleX: g.largeur }, { scaleY: g.hauteur }],
      },
    };
  }
  return ref.current;
}

const PressableAnime = Animated.createAnimatedComponent(Pressable);

export type PresseProps = Omit<PressableProps, 'style'> & {
  ref?: React.Ref<View>;
  style?: StyleProp<ViewStyle>;
  /** `true` : elle pâlit sans bouger (une surface qui tient à ses voisines). */
  fixe?: boolean;
  /** Le voile sous le doigt. */
  opacite?: number;
};

export function Presse({ style, children, fixe = false, opacite = PRESSE_OPACITE, onPress, onPressIn, onPressOut, ...reste }: PresseProps) {
  const propre = (StyleSheet.flatten(style) as { opacity?: number } | undefined)?.opacity ?? 1;
  const { gelee, style: anime } = useGelee(propre, opacite);
  return (
    <PressableAnime
      // Quatre-vingts touches ne le disaient pas : VoiceOver lisait « Terminer » comme un simple mot.
      accessibilityRole="button"
      {...reste}
      onPressIn={(e: GestureResponderEvent) => {
        gelee.enfoncer(coteDe(e), fixe);
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        gelee.lacher();
        onPressOut?.(e);
      }}
      onPress={
        // Une flèche agit au contact (`onPressIn`) et n'a pas d'`onPress` : son appui compte aussi.
        onPress || onPressIn
          ? (e: GestureResponderEvent) => {
              gelee.valider();
              onPress?.(e);
            }
          : undefined
      }
      style={[style, anime]}>
      {children}
    </PressableAnime>
  );
}
