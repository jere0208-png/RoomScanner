/**
 * La pastille d'attente : « on attend que vous désigniez où ça va ».
 *
 * Elle vivait au milieu de `ResultScreen`, entre deux mille autres lignes,
 * avec ses styles éparpillés dans une feuille commune. Elle n'a pourtant
 * besoin de rien de cet écran : un appareil à montrer, une cible à nommer,
 * un moyen d'abandonner.
 */
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from './Texte';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import { radius, shadowCard, themedStyles, useTheme, type Palette } from '../theme';
import { useReduceMotion } from '../ui/useReduceMotion';
import {
  FIXTURES,
  assemblySymbol,
  motDansLeRond,
  type FixtureKind,
} from '../geometry/electrical';
import { CEILINGS, CEILING_SYMBOL, type CeilingKind } from '../geometry/ceiling';
import { SOLAIRES } from '../ui/solaires';
import { CroixFermer } from './CroixFermer';
import { useLuDansLeBandeau } from './StripBar';

/**
 * « On attend que vous désigniez un mur. »
 *
 * C'était un bandeau pleine largeur, avec la phrase entière et un bouton
 * « Annuler » — qui passait sous les pastilles d'outils, illisible. Or ce
 * moment ne dure que le temps d'un geste : il n'a pas besoin d'une phrase,
 * il a besoin de MONTRER ce qu'on tient et de dire qu'on attend.
 *
 * Une pastille en bas à gauche, donc : le symbole de l'appareil pris, son
 * nom, une croix pour reposer. Elle respire lentement — c'est l'attente
 * elle-même qui se voit, sans un mot de plus.
 */
/** Ce que la consigne prend sous l'en-tête : sa hauteur et l'air dessous (pt). */
export const H_CONSIGNE = 56;

export function EnAttente({
  kind,
  plafond,
  eclairage = false,
  note,
  mur,
  cible,
  onCancel,
  haut,
}: {
  /** Où finit l'en-tête : le plan passe dessous, la consigne se pose après lui. */
  haut: number;
  kind: FixtureKind | null;
  /** Appareil de plafond en attente : on touche la pièce, pas le mur. */
  plafond?: CeilingKind | null;
  /**
   * UNE NOTE EN ATTENTE — relevé du patron : « le bouton Note ne fait rien,
   * n'affiche rien ? »
   *
   * Il faisait pourtant quelque chose : il armait la pose, en deux temps
   * comme toutes les autres — on touche le bouton, puis le point du plan,
   * parce qu'une note tient à un POINT. Mais rien ne le disait : les prises,
   * les points lumineux et les liaisons montrent ce bandeau, la note armait
   * en silence. Un geste qu'on arme sans le dire est un geste qui ne marche
   * pas.
   */
  note?: boolean;
  /**
   * UN MUR NEUF EN ATTENTE DE SA POSE.
   *
   * Le plan montre alors les fantômes bleus des poses possibles à chaque
   * bout libre. Ce bandeau dit ce qu'on attend — et surtout, il porte le
   * « Annuler » : sans lui, on ne pourrait se décommander qu'en touchant le
   * vide, ce que personne ne devine.
   */
  mur?: boolean;
  /** Les idées d'éclairage attendent leur pièce. */
  eclairage?: boolean;
  /** Précision quand une cible est déjà désignée (un retour de mur). */
  cible: string | null;
  onCancel: () => void;
}) {
  const c = useTheme();
  const styles = getStyles(c);
  // Mur, plafond ou note : trois catalogues, un seul bandeau d'attente.
  const spec = mur
    ? { color: c.bleuTexte, label: 'Mur à poser' }
    : note
    ? { color: c.bleuTexte, label: 'Note sur le plan' }
    : eclairage
    ? { color: c.bleuTexte, label: 'Idées d’éclairage' }
    : plafond
      ? CEILINGS[plafond]
      : FIXTURES[kind!];
  const trace = mur
    ? // Un bout de maçonnerie : le trait épais du plan, en petit.
      [{ d: 'M-7 0 L7 0', fill: false }]
    : note
    ? // Le signe du bouton « Note », celui qu'on vient de toucher.
      []
    : eclairage
    ? CEILING_SYMBOL.spot
    : plafond
      ? CEILING_SYMBOL[plafond]
      : assemblySymbol(kind!);
  // Le nom de ce qu'on pose se coupait à 200 % (« Point lumineux … ») : même règle que les autres bandeaux.
  const lu = useLuDansLeBandeau();
  const souffle = useRef(new Animated.Value(0)).current;
  const reduit = useReduceMotion();
  useEffect(() => {
    /* « Réduire les animations » : la boucle ne tourne pas, la valeur de
       repos est posée — l'état se lit par sa couleur et son libellé. */
    if (reduit) {
      souffle.setValue(0);
      return;
    }
    const boucle = Animated.loop(
      Animated.sequence([
        Animated.timing(souffle, {
          toValue: 1,
          duration: 850,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(souffle, {
          toValue: 0,
          duration: 850,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    boucle.start();
    return () => boucle.stop();
  }, [souffle, reduit]);
  return (
    <View style={[styles.attente, { top: haut }]} pointerEvents="box-none">
      {/* L'auréole qui bat : elle dit « en attente » sans écrire le mot. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.attenteOnde,
          {
            backgroundColor: spec.color,
            opacity: souffle.interpolate({
              inputRange: [0, 1],
              outputRange: [0.28, 0],
            }),
            transform: [
              {
                scale: souffle.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.5],
                }),
              },
            ],
          },
        ]}
      />
      <View style={[styles.attenteIcone, { borderColor: spec.color }]}>
        <Svg width={20} height={20} viewBox="-12 -12 24 24">
          {note && !mur && <Path d={SOLAIRES.note} transform="translate(-10 -10) scale(0.833)" fill={spec.color} fillRule="evenodd" />}
          {trace.map((seg, i) => (
            <Path
              key={i}
              d={seg.d}
              stroke={spec.color}
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill={seg.fill ? spec.color : 'none'}
            />
          ))}
          {(() => {
            // Un rond seul se confond : il porte son mot (« VP », « 20A »).
            const mot = !mur && !note && !eclairage && !plafond && kind ? motDansLeRond(kind) : null;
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
      <View style={styles.attenteTextes}>
        <Text style={styles.attenteNom} {...lu(2)}>
          {spec.label}
        </Text>
        <Text style={styles.attenteHint} {...lu(2)}>
          {cible
            ? `Touchez ${cible}`
            : note
              ? 'Touchez le point à annoter'
              : 'Touchez un mur'}
        </Text>
      </View>
      <CroixFermer nom="Annuler la pose" onFermer={onCancel} />
    </View>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    /*
      EN HAUT, JAMAIS SUR LES OUTILS — relevé du chantier : « le bouton qui
      dit de toucher un interrupteur est peu visible et mal placé, sur des
      autres blocs, en bas ».

      Il a fait les deux coins : en haut à droite il passait derrière les
      pastilles de calques, en bas il recouvrait la rangée d'outils, qui
      occupe toute cette bande. Il se tient juste sous l'en-tête, sur toute
      la largeur : plus rien n'occupe les bords du plan.
    */
    attente: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 8,
    paddingRight: 6,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: c.surface,
    ...shadowCard,
    shadowOpacity: 0.16,
  },
    attenteOnde: {
    position: 'absolute',
    left: 8,
    width: 36,
    height: 36,
    borderRadius: 18,
  
    // Un anneau vide n'a rien a centrer, mais la regle du banc de
    // centrage vaut pour tous les ronds : uniforme, donc simple.
    alignItems: 'center',
    justifyContent: 'center',
  },
    attenteIcone: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1.5,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
    // La consigne dit QUOI toucher : bridée à 138 points elle sortait
    // tronquée (« Touchez l'interrupteur q… »), c'est-à-dire muette.
    attenteTextes: { flex: 1 },
    attenteNom: { color: c.ink, fontSize: 13.5, fontWeight: '600' },
    attenteHint: { color: c.inkFaint, fontSize: 11, marginTop: 1 },
  }),
);
