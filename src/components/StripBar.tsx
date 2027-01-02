/**
 * LE BANDEAU DU BAS — ce qu'on a touché, et ce qu'on peut en faire.
 *
 * Un mur, une menuiserie, une note, une ligne de spots : tous se règlent
 * pareil, et ils partagent donc cette coquille. Elle vit au pied du plan —
 * en haut, elle mangeait le dessin qu'on est justement en train de regarder.
 *
 * DEUX PARTIES, JAMAIS UNE LIGNE. Relevé du patron, capture à l'appui :
 * « 3 spots · Pièce 1 · … » et quatre pastilles rognées par le bord.
 * « Toujours les boutons sont coupés et le texte aussi. Fais en 2 parties,
 * avec le texte au-dessus et les boutons en dessous. »
 *
 * Le défaut venait de la forme même. Une seule ligne devait porter la cote,
 * la précision et jusqu'à quatre boutons, sur trois cent trente points
 * d'écran utile : tout y était en `flexShrink`, chacun cédait un peu, donc
 * tout était coupé un peu — et le premier sacrifié était le chiffre qu'on
 * venait lire.
 *
 * En haut ce qu'on lit, en bas ce qu'on touche. Le texte ne cède plus, les
 * boutons ont la taille d'un doigt, et la rangée passe à la ligne plutôt que
 * de serrer.
 */
import { ICONE_PINCEAU } from '../ui/iconesOuvertures';
import { usePlanEnVol, type PlanEnVol } from '../store/planEnVol';
import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { Text } from './Texte';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { CroixFermer } from './CroixFermer';
import { PLAFOND_BARRE, useTheme, estSombre, SURFACE_BOUTON_SOMBRE } from '../theme';
import { ECART, FONDU, RESERVE, pagesDeGestes } from '../ui/pagesDeGestes';
import { DEBORD_DOIGT } from '../ui/bandeau';
import { haptic } from '../ui/haptic';
import { reduireLesAnimations } from '../ui/useReduceMotion';
import { DELAI_EN_LISTE, Presse } from './Presse';

export interface StripAction {
  label: string;
  onPress: () => void;
  /** Rond pâle (`true`) ou plein (`false`) : plein veut dire « en marche ». */
  ghost?: boolean;
  /**
   * Une silhouette Solar à la place (ou à côté) du mot. Avec `sansMot`,
   * l'icône parle seule et le mot vit dans l'étiquette d'accessibilité.
   */
  icone?: string;
  sansMot?: boolean;
  /**
   * LE MOT SOUS LA PASTILLE, quand l'étiquette est une phrase.
   *
   * La cellule qui porte une pastille n'a pas de largeur : elle prend celle
   * de son contenu le plus large. « Position sur le mur » écrit sous un
   * disque de trente-quatre points, et c'est la CELLULE qui fait cent dix —
   * la rangée déborde, et l'on retrouve le défaut que le patron avait
   * signalé sur le bandeau du mur : « un bouton sort du bloc ».
   *
   * Ce qui s'écrit sous une pastille est donc UN mot. L'étiquette parlée,
   * elle, garde sa phrase entière : c'est elle que lit la synthèse vocale,
   * et elle a tout le temps de la dire. Quand un mot ne suffit pas, un retour
   * à la ligne le met sur deux : « Choisir / plusieurs ».
   */
  mot?: string;
  /**
   * LE GESTE QUI ENLÈVE, en rouge.
   *
   * « Retirer » se dessinait en gris d'encre sous une ligne de spots, en
   * rouge sous un spot et sous un meuble. Une même conséquence doit avoir
   * une même couleur : c'est la seule chose qui distingue, d'un coup d'œil,
   * le bouton qu'on ne touche pas par erreur.
   */
  danger?: boolean;
}

/**
 * LA SILHOUETTE DE CE QU'ON A TOUCHÉ, devant la cote du bandeau.
 *
 * Relevé du patron : le bandeau est « trop simple » — « fais le filet et
 * icône ». Le titre est une cote, et rien ne disait à quoi elle appartient
 * sinon le mot en gris dessous, qu'il faut lire.
 *
 * Partagée par les quatre coquilles du bas — mur et menuiserie (`StripBar`),
 * pièce (`RoomBar`), meuble (`ObjectBar`), appareil de plafond
 * (`CeilingBar`) : une seule d'entre elles restée sans silhouette se serait
 * lue comme un bandeau d'un autre écran.
 *
 * Elle prend l'encre douce du sous-titre : elle accompagne la cote, elle ne
 * lui dispute pas le regard. Et rien ne se dessine sans tracé donné — une
 * silhouette par défaut mentirait sur ce qui est sélectionné.
 */
export function IconeBandeau({
  icone,
  styles,
}: {
  icone?: string;
  styles: Record<string, object>;
}) {
  if (!icone) return null;
  const teinte =
    (StyleSheet.flatten(styles.bandeauSous as never) as { color?: string })
      ?.color ?? '#5A6472';
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path d={icone} fill={teinte} fillRule="evenodd" />
    </Svg>
  );
}

/** Jusqu'où l'écho s'éloigne du bord de la bulle, en points. */
export const ECHO_PX = 18;

/**
 * LA BULLE DU MENU — et l'écho d'une goutte d'eau.
 *
 * Relevé du patron : « à la sélection d'un élément du plan 2D, le menu doit
 * s'ouvrir telle une bulle Apple, en verre, proposant les choix ; on augmente
 * la modernité. Donne quand même une touche unique, comme une animation qui
 * fait un écho de goutte d'eau rapide autour du menu à l'ouverture. »
 *
 * — LE VERRE A ÉTÉ RETIRÉ, à la demande du patron : la bulle garde le fond
 *   plein de la carte qu'elle a toujours eu.
 * — LA BULLE : elle naît un rien plus petite et un rien plus bas, et se pose
 *   d'un ressort court — elle arrive, elle ne surgit pas.
 * — L'ÉCHO : deux anneaux partent de son bord et s'éloignent en s'effaçant,
 *   l'un après l'autre, comme les ronds d'une goutte qui touche l'eau. Une
 *   demi-seconde, et la bulle reste seule. Chaque élément choisi a SA bulle
 *   (une clé par sélection, dans `ResultScreen`) : l'écho part à chaque
 *   nouveau choix, pas seulement au premier.
 *
 * Mouvement réduit demandé : elle est là, sans ressort ni écho.
 */
export function CarteDuMenu({
  style,
  onHauteur,
  children,
}: {
  style: object;
  /** Sa hauteur, dès qu'elle est posée : le plan monte s'il le faut (voir `leveePourLaFiche`). */
  onHauteur?: (h: number) => void;
  children: React.ReactNode;
}) {
  const c = useTheme();
  const entree = useRef(new Animated.Value(0)).current;
  const echo = useRef(new Animated.Value(0)).current;
  const [taille, setTaille] = useState<{ w: number; h: number } | null>(null);
  const [anime, setAnime] = useState(true);
  useEffect(() => {
    let vivant = true;
    const jouer = (reduit: boolean) => {
      if (!vivant) return;
      if (reduit) {
        setAnime(false);
        entree.setValue(1);
        echo.setValue(1);
        return;
      }
      Animated.parallel([
        Animated.spring(entree, {
          toValue: 1,
          stiffness: 340,
          damping: 22,
          mass: 0.8,
          useNativeDriver: true,
        }),
        Animated.timing(echo, {
          toValue: 1,
          duration: 560,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        // L'écho fini, ses anneaux quittent l'arbre : rien ne reste à peindre.
        if (finished && vivant) setAnime(false);
      });
    };
    Promise.resolve(AccessibilityInfo.isReduceMotionEnabled?.())
      .then((r) => jouer(!!r))
      .catch(() => jouer(false));
    return () => {
      vivant = false;
    };
  }, [entree, echo]);
  const plat = (StyleSheet.flatten(style) ?? {}) as ViewStyle;
  const rayon = typeof plat.borderRadius === 'number' ? plat.borderRadius : 20;
  /** Un rond de l'écho : il part du bord, s'éloigne de `ECHO_PX`, et s'efface. */
  const anneau = (debut: number) => {
    if (!taille || !anime || taille.w < 1 || taille.h < 1) return null;
    const p = echo.interpolate({ inputRange: [debut, 1], outputRange: [0, 1], extrapolate: 'clamp' });
    return (
      <Animated.View
        testID="echo-de-la-bulle"
        pointerEvents="none"
        style={[
          bulle.echo,
          {
            borderRadius: rayon,
            borderColor: c.blue,
            opacity: p.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, 0.55, 0] }),
            transform: [
              { scaleX: p.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + (2 * ECHO_PX) / taille.w] }) },
              { scaleY: p.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + (2 * ECHO_PX) / taille.h] }) },
            ],
          },
        ]}
      />
    );
  };
  return (
    <Animated.View
      testID="bulle-du-menu"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        onHauteur?.(height);
        if (!taille || Math.abs(taille.w - width) > 1 || Math.abs(taille.h - height) > 1) {
          setTaille({ w: width, h: height });
        }
      }}
      style={[
        style,
        {
          opacity: entree.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
          transform: [
            { translateY: entree.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) },
            { scale: entree.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) },
          ],
        },
      ]}>
      {anneau(0)}
      {anneau(0.18)}
      {children}
    </Animated.View>
  );
}

const bulle = StyleSheet.create({
  echo: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 1.5,
  },
});

/**
 * LA RANGÉE DES GESTES, D'UNE SEULE LIGNE — elle défile au lieu de s'empiler.
 *
 * Relevé du patron : « fais un menu fixe qui ne gênera pas la visibilité du
 * plan ». Les gestes passaient à la ligne : un mur à huit gestes faisait
 * deux rangées, et la carte montait d'autant sur le dessin. Ils tiennent
 * maintenant UNE ligne, qui glisse sous le pouce — la dernière pastille
 * coupée au bord dit qu'il y en a d'autres, comme les outils de Photos.
 */
/*
  ET QUAND ELLE DÉBORDE, ELLE LE DIT — relevé du patron : « le menu de mur a
  des boutons qu'il faut faire glisser pour défiler, mais l'utilisateur ne
  comprend pas forcément qu'on peut voir le reste ». La pastille coupée au
  bord ne suffisait pas : on la prenait pour la dernière. Le bord s'estompe
  maintenant, et une flèche « › » s'y pose — un appui fait défiler d'un
  écran ; au bout, la flèche passe à gauche, « ‹ », pour revenir.
*/
export function RangeeDActions({
  styles,
  children,
}: {
  styles: Record<string, object>;
  children: React.ReactNode;
}) {
  const c = useTheme();
  // Le fond du bandeau (voir `bandeau`) : sur un autre, le fondu se voyait en sombre.
  const fond = estSombre(c) ? c.surfaceSunken : c.surface;
  const defile = useRef<ScrollView>(null);
  const [largeur, setLargeur] = useState(0);
  const [x, setX] = useState(0);
  const mesures = useRef<Record<number, number>>({});
  const [, relire] = useState(0);
  const enfants = React.Children.toArray(children);
  const noter = (k: number, l: number) => {
    if (mesures.current[k] === l) return;
    mesures.current[k] = l;
    if (enfants.every((_, i) => mesures.current[i] !== undefined)) relire((n) => n + 1);
  };
  // Des pages de gestes entiers, dès que tout est mesuré (voir `pagesDeGestes`).
  const largeurs = enfants.map((_, i) => mesures.current[i]);
  const connues = largeur > 0 && enfants.length > 0 && largeurs.every((l) => l !== undefined);
  const deborde = connues && largeurs.reduce((s, l) => s + l + ECART, -ECART) > largeur;
  const pages = deborde ? pagesDeGestes(largeurs, largeur) : null;
  const auDebut = x <= 4;
  const aLaFin = !pages || x >= pages.arrets[pages.arrets.length - 1] - 4;
  const aller = (vers: 1 | -1) => {
    if (!pages) return;
    haptic('leger');
    const cible =
      vers > 0
        ? pages.arrets.find((b) => b > x + 4) ?? pages.arrets[pages.arrets.length - 1]
        : [...pages.arrets].reverse().find((b) => b < x - 4) ?? 0;
    defile.current?.scrollTo({ x: cible, animated: !reduireLesAnimations() });
  };
  const fleche = (cote: 'gauche' | 'droite') => (
    <View pointerEvents="box-none" style={[rangee.bord, cote === 'droite' ? rangee.aDroite : rangee.aGauche]}>
      {/* Le fondu : les pastilles s'effacent sous la flèche, sans s'arrêter net ; le filet du dessus, lui, reste entier. */}
      <View pointerEvents="none" style={rangee.fondu}>
        <Svg width={FONDU} height="100%">
          <Defs>
            <LinearGradient id={`fondu-${cote}`} x1={cote === 'droite' ? '0' : '1'} y1="0" x2={cote === 'droite' ? '1' : '0'} y2="0">
              <Stop offset="0" stopColor={fond} stopOpacity={0} />
              <Stop offset={1 - RESERVE / FONDU} stopColor={fond} stopOpacity={1} />
              <Stop offset="1" stopColor={fond} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={FONDU} height="100%" fill={`url(#fondu-${cote})`} />
        </Svg>
      </View>
      <Presse
        accessibilityRole="button"
        accessibilityLabel={cote === 'droite' ? 'Voir les autres gestes' : 'Revenir aux premiers gestes'}
        hitSlop={DEBORD_DOIGT}
        style={[rangee.fleche, { backgroundColor: estSombre(c) ? SURFACE_BOUTON_SOMBRE : c.surface, borderColor: c.line }, cote === 'droite' ? rangee.flecheDroite : rangee.flecheGauche]}
        onPress={() => aller(cote === 'droite' ? 1 : -1)}>
        <Svg width={14} height={14} viewBox="0 0 24 24">
          <Path
            d={cote === 'droite' ? 'M9 5 l7 7 l-7 7' : 'M15 5 l-7 7 l7 7'}
            stroke={c.bleuTexte}
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      </Presse>
    </View>
  );
  return (
    <View>
      <ScrollView
        ref={defile}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={styles.bandeauRangee}
        contentContainerStyle={[styles.bandeauRangeeContenu, pages && { gap: 0, paddingRight: 0, width: pages.large }]}
        snapToOffsets={pages?.arrets}
        decelerationRate={pages ? 'fast' : undefined}
        onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}
        scrollEventThrottle={32}
        onScroll={(e) => setX(e.nativeEvent.contentOffset.x)}>
        {enfants.map((e, k) => (
          <View
            key={k}
            style={pages && k > 0 ? { marginLeft: pages.gauches[k] - pages.gauches[k - 1] - largeurs[k - 1] } : undefined}
            onLayout={(ev) => noter(k, ev.nativeEvent.layout.width)}>
            {e}
          </View>
        ))}
      </ScrollView>
      {deborde && !aLaFin && fleche('droite')}
      {deborde && !auDebut && fleche('gauche')}
    </View>
  );
}

const rangee = StyleSheet.create({
  bord: { position: 'absolute', top: 0, bottom: 0, width: FONDU, justifyContent: 'center' },
  // Sous le filet, et sans dépasser la carte.
  fondu: { position: 'absolute', top: 10, bottom: 0, left: 0, right: 0, overflow: 'hidden' },
  aDroite: { right: 0 },
  aGauche: { left: 0 },
  flecheDroite: { right: 2 },
  flecheGauche: { left: 2 },
  fleche: {
    position: 'absolute',
    // À la hauteur des ronds : le filet et ses marges au-dessus, puis leur milieu.
    top: 21,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
});

/**
 * LA CROIX DU MENU — on referme ce qu'on a sélectionné, d'un appui, à
 * l'endroit même où on le lit. Toucher le vide du plan le faisait aussi ;
 * il fallait le savoir.
 */
export function FermerBandeau({ onPress }: { onPress: () => void }) {
  return <CroixFermer nom="Fermer la sélection" onFermer={onPress} style={enBout.croix} />;
}

const enBout = StyleSheet.create({ croix: { marginLeft: 'auto' } });

/**
 * Ce qu'on lit dans le bandeau grossit de moitié au plus : il est posé SUR le
 * plan, et au double la consigne de « Mesurer » en cachait le tiers.
 */
const PLAFOND_CONSIGNE = 1.5;

/** La cote du bandeau, tenue à jour pendant qu'on tire le mur. */
function CoteEnVol({ cote, enDirect, ...texte }: { cote: string; enDirect?: (plan: PlanEnVol) => string } & React.ComponentProps<typeof Text>) {
  const lue = usePlanEnVol((st) => (st.plan && enDirect ? enDirect(st.plan) : cote));
  return <Text {...texte}>{lue}</Text>;
}

/**
 * LE MOT SOUS UNE PASTILLE TIENT SUR SA LIGNE — à 200 %, sa case de 62 points
 * cassait « Reno / mmer » et « Haute / ur » en deux. Il plafonne comme les mots
 * de `StripBar`, et se resserre d'un cheveu plutôt que de se couper.
 */
export const MOT_DE_PASTILLE = {
  numberOfLines: 1,
  maxFontSizeMultiplier: PLAFOND_BARRE,
  adjustsFontSizeToFit: true,
  minimumFontScale: 0.8,
} as const;

/**
 * CE QU'ON LIT DANS UN BANDEAU, le même partout. En caractères agrandis, il se
 * coupait (« Touchez un prem… », « Point lumine… ») : il prend alors les lignes
 * qu'il lui faut. À taille normale, rien ne change.
 */
export function useLuDansLeBandeau() {
  const agrandi = useWindowDimensions().fontScale > 1;
  return (lignes: number) => ({
    numberOfLines: agrandi ? undefined : lignes,
    maxFontSizeMultiplier: PLAFOND_CONSIGNE,
  });
}

/** Deux lignes de titre, une de précision : ce que la partie haute contient de plus. */
export const H_DEUX_LIGNES = 51;
/**
 * LA FICHE NE SAUTE PAS D'UN MEUBLE À L'AUTRE — superviseur design, 02/01/2027 :
 * « Boîte de rangem… ». Le nom prend deux lignes s'il le faut, et leur place est
 * là pour tous : « Chaise » et « Meuble bas de cuisine » ont la même fiche. Elle
 * se prend sur les blancs du dessus et du filet, la carte n'y gagne que trois points.
 */
export const reserveDuNom = (echelle: number) => ({
  minHeight: H_DEUX_LIGNES * Math.min(Math.max(1, echelle), PLAFOND_CONSIGNE),
  marginTop: -3,
  marginBottom: -9,
});

export function StripBar({
  strong,
  enDirect,
  note,
  gene,
  actions,
  icone,
  dessin,
  onDecorer,
  onFermer,
  onHauteur,
  styles,
  illustration,
}: {
  /**
   * UN DESSIN QUI MONTRE LE GESTE, entre l'en-tête et les boutons — la
   * règle s'y explique en s'animant (voir `AnimationDeMesure`).
   */
  illustration?: React.ReactNode;
  /** La cote, en gras : c'est elle qu'on vient lire. */
  strong: string;
  /** La même, lue sur le plan en vol : elle suit le doigt sans redessiner l'écran. */
  enDirect?: (plan: PlanEnVol) => string;
  /** Ce que c'est, en gris — « porte », « m sous plafond ». */
  note: string;
  /** Pourquoi le plan la montre en rouge : la porte qu'un meuble gêne. */
  gene?: string | null;
  actions: StripAction[];
  /**
   * LA SILHOUETTE DE CE QU'ON A TOUCHÉ, devant la cote.
   *
   * Relevé du patron : le bandeau est « trop simple » — « fais le filet et
   * icône ». Le titre est une cote, et rien ne disait à quoi elle
   * appartient sinon le mot en gris dessous, qu'il faut lire. Un tracé du
   * jeu commun (`solaires.ts`), comme dans la rangée d'outils.
   *
   * Facultative : un bandeau qui n'en donne pas n'en dessine pas. Une
   * silhouette par défaut mentirait sur ce qui est sélectionné.
   */
  icone?: string;
  /** À la place de `icone`, quand la silhouette se calcule (voir `IconeDuMeuble`). */
  dessin?: React.ReactNode;
  /** Le pinceau, à côté de la croix : là où « Mesures » l'a déjà. Dans la rangée, il poussait « Retirer » hors de l'écran. */
  onDecorer?: () => void;
  /** La croix : désélectionne. */
  onFermer?: () => void;
  onHauteur?: (h: number) => void;
  styles: Record<string, object>;
}) {
  const lu = useLuDansLeBandeau();
  const { fontScale } = useWindowDimensions();
  return (
    <CarteDuMenu style={styles.bandeau} onHauteur={onHauteur}>
      {/*
        PARTIE HAUTE : CE QU'ON A TOUCHÉ.

        Deux textes, deux lignes. Ils vivaient dans la MÊME ligne que les
        boutons, et c'est la ligne entière qui était rognée : « 1,38 × 2,04 m
        · porte » n'entrant pas, on lisait « 1,38 × 2,… ». Le seul chiffre
        qu'on venait chercher était le premier sacrifié.

        La valeur tient sa place, la précision la sienne — et chacune a
        droit à deux lignes, parce qu'« un retour · 2,49 m sous plafond » ne
        doit pas se couper au milieu d'un mot, et que « Boîte de rangement »
        est un nom, pas une cote (voir `reserveDuNom`).
      */}
      <View style={[styles.bandeauEntete, actions.length > 0 && !illustration && reserveDuNom(fontScale)]}>
        {dessin ?? <IconeBandeau icone={icone} styles={styles} />}
        <View style={styles.bandeauTexte}>
          <CoteEnVol
            cote={strong}
            enDirect={enDirect}
            style={styles.bandeauTitre}
            {...lu(2)}
          />
          {note ? (
            <Text style={styles.bandeauSous} {...lu(2)}>
              {note}
            </Text>
          ) : null}
          {gene ? (
            <Text style={[styles.bandeauSous, styles.bandeauGene]} {...lu(2)}>
              {gene}
            </Text>
          ) : null}
        </View>
        {onDecorer && (
          <Presse accessibilityRole="button" accessibilityLabel="Décorer le meuble" hitSlop={6} style={[styles.bandeauBtnGhost, styles.bandeauBtnIcone]} onPress={onDecorer}>
            <Svg width={18} height={18} viewBox="0 0 24 24">
              <Path d={ICONE_PINCEAU} fill={(StyleSheet.flatten(styles.bandeauIcone) as { color?: string })?.color ?? '#FFFFFF'} fillRule="evenodd" />
            </Svg>
          </Presse>
        )}
        {onFermer && <FermerBandeau onPress={onFermer} />}
      </View>
      {illustration}

      {/* PARTIE BASSE : CE QU'ON PEUT EN FAIRE — une ligne, qui défile. */}
      {actions.length > 0 && (
      <RangeeDActions styles={styles}>
        {actions.map((a) => {
          /*
            UN ROND PLEIN DIT « ALLUMÉ », ET RIEN D'AUTRE (`ghost: false`). Le
            premier l'était aussi, pour se distinguer : cinq lecteurs neufs sur
            neuf hésitaient avec « Mesures », « déjà allumé ». Un geste qui retire
            est toujours pâle : rouge sur bleu, on ne le voyait pas.
          */
          const pale = !!a.danger || (a.ghost ?? !!a.sansMot);
          const texte = pale
            ? styles.bandeauBtnGhostTexte
            : styles.bandeauBtnTexte;
          // Le crayon prend la couleur du mot qu'il précède : un seul style
          // à changer si le bouton change de peau.
          const teinte =
            (StyleSheet.flatten(texte) as { color?: string })?.color ??
            '#FFFFFF';
          /*
            LA SILHOUETTE NE SUIT PAS LE MOT — relevé du patron : « je veux
            les icônes de la sélection d'un spot ». Un spot les porte en
            BLEU sur fond enfoncé ; le gris d'encre du mot se lisait comme
            un libellé, pas comme un geste. Rouge quand le geste enlève,
            blanc quand la pastille est pleine (elle dit alors un état, pas
            une action de plus).
          */
          const teinteIcone =
            (StyleSheet.flatten(
              a.danger
                ? styles.bandeauIconeDanger
                : pale
                ? styles.bandeauIcone
                : styles.bandeauIconePleine,
            ) as { color?: string })?.color ?? teinte;
          const bouton = (
            <Presse
              key={a.label}
              // La rangée se fait glisser : le doigt qui part ne creuse pas la pastille au passage.
              unstable_pressDelay={DELAI_EN_LISTE}
              style={[
                pale ? styles.bandeauBtnGhost : styles.bandeauBtn,
                // Une icône seule tient dans un carré : le mot n'est pas là
                // pour lui donner sa largeur — il se lit dessous.
                a.sansMot && styles.bandeauBtnIcone,
              ]}
              accessibilityLabel={a.label}
              /* Gros caractères : le mot est plafonné (PLAFOND_BARRE), la
                 loupe d'iOS le montre en grand sur un appui long. */
              accessibilityShowsLargeContentViewer
              accessibilityLargeContentTitle={(a.mot ?? a.label).replace('\n', ' ')}
              /* Quarante points dessinés, quarante-huit sous le doigt. */
              hitSlop={DEBORD_DOIGT}
              onPress={a.onPress}>
              {a.icone && (
                <Svg width={17} height={17} viewBox="0 0 24 24">
                  <Path d={a.icone} fill={teinteIcone} fillRule="evenodd" />
                </Svg>
              )}
              {!a.sansMot && (
                <Text style={texte} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE}>
                  {a.label}
                </Text>
              )}
            </Presse>
          );
          /*
            LE MOT SOUS LA PASTILLE — relevé du patron : « on doit comprendre
            ce que chaque bouton fait ». Une icône seule ne se comprend qu'en
            l'essayant ; le mot se lit en retrait, comme le peigne
            « Afficher ».
          */
          if (!a.sansMot) return bouton;
          return (
            <View key={a.label} style={styles.bandeauCellule}>
              {bouton}
              <Text accessible={false} style={styles.bandeauMot} numberOfLines={a.mot?.includes('\n') ? 2 : 1} maxFontSizeMultiplier={PLAFOND_BARRE}>
                {a.mot ?? a.label}
              </Text>
            </View>
          );
        })}
      </RangeeDActions>
      )}
    </CarteDuMenu>
  );
}
