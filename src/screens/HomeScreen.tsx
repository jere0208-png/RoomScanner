/**
 * L'ACCUEIL — quatre gestes, et rien d'autre.
 *
 * Il a d'abord montré le travail lui-même : les trois derniers plans, une
 * recherche, « Tout voir », un titre de section et une promesse en pied de
 * page. Relevé du patron : « supprime l'option lire un plan, mets à la place
 * "Mes plans" proprement, enlève le listing des plans en dessous, épure tout
 * ça ». La page tient désormais sur un écran, sans défiler :
 *
 *   — EN HAUT À DROITE : la cloche des notifications et le rond du compte ;
 *     puis un mot d'accueil à l'heure qu'il est, au prénom — deux tons, la
 *     question en retrait ;
 *   — LE PLAN EN COURS, s'il y en a un : du travail qu'on peut encore perdre
 *     ne se range pas derrière une porte ;
 *   — QUATRE TUILES en moulinet autour de la marque, chacune sa couleur et
 *     son geste : scanner, dessiner, voir un exemple, retrouver ses plans.
 *     Elles prennent la hauteur que l'écran leur laisse.
 *
 * Relevé du patron, sur la première version : « ne mets pas la date et le
 * logo en haut, le logo est déjà au centre, évitons la répétition abusive » ;
 * et « ne fais plus l'option de tracer avec le doigt ».
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RoomScan } from 'react-native-room-scan';
import { estSombre, ombreBouton as ombreBoutonDouce, radius, themedStyles, useTheme, type Palette } from '../theme';
import { Avatar } from '../components/Avatar';
import { DessinTuile, type CleDessin } from '../components/DessinTuile';
import { LogoEcho } from '../components/LogoMark';
import { horsCorbeille, useScanStore, type SavedScan } from '../store/scanStore';
import { useAccountStore } from '../store/accountStore';
import { nombreDeLaPastille, useNotifications } from '../store/notifications';
import { CLOCHE } from './NotificationsScreen';
import { useRoomScan } from '../native/useRoomScan';
import { haptic } from '../ui/haptic';
import { useReduceMotion } from '../ui/useReduceMotion';
import { alerte } from '../ui/alerte';
import { astuce } from '../ui/astuce';
import { panne as expliquer } from '../ui/panne';
import { sansPerdreLeReleve } from '../ui/releveInterrompu';
import { useMaintenant } from '../ui/miseDeCote';

/**
 * « il y a un quart d'heure » plutôt qu'une date.
 *
 * Ce qu'on veut savoir d'un relevé interrompu, ce n'est pas le jour : c'est
 * s'il s'agit de celui qu'on vient de perdre, ou d'un vieux fond de tiroir.
 */
export function quand(at: number, maintenant = Date.now()): string {
  const min = Math.max(0, Math.round((maintenant - at) / 60000));
  if (min < 1) return 'à l’instant';
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const j = Math.round(h / 24);
  if (j === 1) return 'hier';
  return `il y a ${j} jours`;
}



/**
 * CE QUE PORTE LE PLAN EN COURS — en mots qui valent pour un scan comme pour
 * un dessin : « 12 murs · Salon · il y a 5 min ». « murs relevés » mentait
 * pour un plan tracé au clavier.
 */
export function metaDuBrouillon(
  b: { walls: { type?: string }[]; name?: string; at: number; trace?: { coins: unknown[] } },
  maintenant = Date.now(),
): string {
  // Les murs qu'on traçait encore comptent : « Pas encore de mur » ferait
  // jeter la carte.
  const n =
    b.walls.filter((w) => (w.type ?? 'wall') === 'wall').length + Math.max(0, (b.trace?.coins?.length ?? 0) - 1);
  const murs = n === 0 ? 'Pas encore de mur' : `${n} mur${n > 1 ? 's' : ''}`;
  return `${murs}${b.name ? ` · ${b.name}` : ''} · ${quand(b.at, maintenant)}`;
}

/** Le mot d'accueil qui va avec l'heure. */
export function salutation(heure = new Date().getHours()): string {
  if (heure >= 5 && heure < 12) return 'Bonjour';
  if (heure >= 12 && heure < 18) return 'Bon après-midi';
  return 'Bonsoir';
}

/**
 * LA QUESTION SOUS LE SALUT — elle dit où l'on en est.
 *
 * Un plan en cours passe avant tout : c'est du travail en danger. Puis
 * celui qui n'a encore rien fait, à qui l'on propose le premier plan ; puis
 * l'habitué, à qui l'on demande ce qu'on mesure aujourd'hui.
 *
 * Revue des découvreurs (clair-05) : en titre de 30 points, « Prêt pour
 * votre premier plan ? » tenait trois lignes avec le salut et poussait
 * « Mes plans » sous le pli. La question est devenue un sous-titre court,
 * d'une ligne, sous un salut d'une ligne.
 */
export function questionDuJour(x: { brouillon: boolean; plans: number }): string {
  if (x.brouillon) return 'Un plan en cours vous attend.';
  if (x.plans === 0) return 'Prêt pour un premier plan ?';
  return 'Que mesure-t-on aujourd’hui ?';
}

/**
 * LES QUATRE TEINTES DU MOULINET — des pastels en clair, des fonds profonds
 * en sombre. Ni le bleu de l'action ni le rouge de l'alerte : une tuile
 * d'accueil invite, elle ne presse pas.
 */
export const TEINTES_TUILES = {
  clair: { scan: '#CDF1F6', dessin: '#F6E6C6', exemple: '#E3E0FA', plans: '#DCE9E3' },
  sombre: { scan: '#123A40', dessin: '#3B311F', exemple: '#2B2847', plans: '#20342C' },
} as const;

/** Le trait des dessins : la teinte de la tuile, en plus soutenu. */
export const TRAITS_TUILES = {
  clair: { scan: '#6FBFCB', dessin: '#D0B074', exemple: '#A198E2', plans: '#92B5A4' },
  sombre: { scan: '#4296A3', dessin: '#9A8050', exemple: '#7C71C8', plans: '#64957F' },
} as const;

/* Hauteurs du moulinet : chaque colonne fait la même hauteur totale, mais
   pas au même endroit — c'est ce décalage qui fait tourner l'ensemble.
   Ce sont des hauteurs MINIMALES (revue de lisibilité : à hauteur fixe, les
   sous-titres se coupaient en « Avec vos mesures, san… ») : une tuile dont
   le texte grandit grandit avec lui, et le moyeu suit la coupe mesurée. */
export const HAUTE = 152;
export const BASSE = 126;
const ECART = 12;
/**
 * LES TUILES PRENNENT LA PLACE LIBÉRÉE — sans la liste des plans dessous, le
 * moulinet laissait un tiers d'écran vide. Il occupe la moitié de la hauteur,
 * entre celle d'avant et une borne : au-delà, une tuile n'est plus qu'un aplat.
 * Un plan en cours, au-dessus, lui en reprend un peu : la page ne défile pas.
 */
export function hauteursDesTuiles(ecran: number, brouillon = false): { haute: number; basse: number } {
  const colonne = Math.max(HAUTE + BASSE + ECART, Math.min(440, ecran * 0.48 - (brouillon ? 44 : 0)));
  const haute = Math.round((colonne - ECART + HAUTE - BASSE) / 2);
  return { haute, basse: haute - (HAUTE - BASSE) };
}
const MOYEU = 56;
/** Au-delà, le dessin touche les deux bords de la tuile. */
const HAUTEUR_DESSIN_MAX = 88;
/**
 * Au-delà de ce grossissement du texte (réglage « Taille du texte » d'iOS),
 * deux tuiles côte à côte ne laissent plus qu'un mot par ligne : le
 * moulinet se déplie en une colonne.
 */
export const GRAND_TEXTE = 1.35;

/**
 * LE SCAN DEMANDE LE CAPTEUR — dit avec les mots de l'Apple Store, pas
 * « iPhone Pro » : l'iPad Pro en a un aussi, et l'iPhone 15 n'en a pas.
 */
export const PHRASE_LIDAR = 'iPhone ou iPad avec capteur LiDAR';

type CleTuile = 'scan' | 'dessin' | 'exemple' | 'plans';

/**
 * L'ORDRE DES QUATRE PLACES : haut gauche, haut droite, bas gauche, bas
 * droite (en une colonne : haut gauche, bas gauche, haut droite, bas droite).
 *
 * Revue des découvreurs (clair-05) : sans capteur, la tuile éteinte du scan
 * occupait la meilleure place, en haut à gauche — la première qu'on lit,
 * pour une porte fermée. Elle passe en dernier, et le dessin, la porte qui
 * reste, prend sa place.
 */
export function ordreDesTuiles<T>(scanIndisponible: boolean, t: Record<CleTuile, T>): [T, T, T, T] {
  return scanIndisponible
    ? [t.dessin, t.plans, t.exemple, t.scan]
    : [t.scan, t.dessin, t.exemple, t.plans];
}

/**
 * LE SOUS-TITRE DE « MES PLANS » — combien il y en a, ou ceux qui restent à
 * enregistrer, s'il y en a : l'un OU l'autre, pour tenir sur une ligne. La
 * corbeille ne compte pas, la bibliothèque la range à part.
 */
export function sousMesPlans(plans: Pick<SavedScan, 'supprimeLe' | 'retouche'>[]): string {
  const n = plans.length;
  if (n === 0) return 'Ils se rangent ici';
  const attente = plans.filter((p) => p.supprimeLe || p.retouche).length;
  if (attente) return `${attente} à enregistrer`;
  return `${n} plan${n > 1 ? 's' : ''}`;
}

/*
  L'ARRIVÉE NE SE JOUE QU'UNE FOIS PAR LANCEMENT — relevé des testeurs :
  l'accueil se démonte à chaque écran ouvert, et la cascade se rejouait à
  CHAQUE retour : une seconde de tuiles qui clignotent pour revenir où l'on
  était déjà. Elle tient au niveau du module, pas de l'écran.
*/
let dejaArrive = false;

export function HomeScreen() {
  const supported = useScanStore((s) => s.supported);
  const raccourciEnAttente = useScanStore((s) => s.raccourciEnAttente);
  const setRaccourciEnAttente = useScanStore((s) => s.setRaccourciEnAttente);
  const setSupported = useScanStore((s) => s.setSupported);
  const error = useScanStore((s) => s.error);
  /*
    L'ÉCHEC D'UN SCAN SE DIT COMME SUR L'ÉCRAN DU SCAN — la consigne d'abord,
    le détail du système derrière (`panne`), et non le texte brut, souvent
    anglais. Et il ne s'installe pas : quitter l'accueil l'efface, le
    prochain geste repart d'une ardoise propre.
  */
  const panneDuReleve = error ? expliquer('releve', error) : null;
  useEffect(
    () => () => {
      if (useScanStore.getState().error) useScanStore.getState().setError(null);
    },
    [],
  );
  const saves = useScanStore((s) => s.saves);
  const brouillon = useScanStore((s) => s.brouillon);
  const reprendreBrouillon = useScanStore((s) => s.reprendreBrouillon);
  const oublierBrouillon = useScanStore((s) => s.oublierBrouillon);
  const commencerAuClavier = useScanStore((s) => s.commencerAuClavier);
  const ouvrirExemple = useScanStore((s) => s.ouvrirExemple);
  const setScreen = useScanStore((s) => s.setScreen);
  const { start } = useRoomScan();
  const peutCreerPlan = useAccountStore((s) => s.peutCreerPlan);
  const ouvrirSurprise = useAccountStore((s) => s.ouvrirSurprise);
  const compte = useAccountStore((s) => s.compte);
  const c = useTheme();
  /*
    `estSombre(c)`, JAMAIS UNE COMPARAISON AVEC L'OBJET `dark` : dès qu'une
    teinte d'accent est choisie, `paletteTeintee` rend une copie de la palette
    sombre. L'égalité répondait alors « clair », et l'encre blanche du sombre
    se posait sur les tuiles pastel du clair : 1,10 de contraste.
  */
  const sombre = estSombre(c);
  const styles = getStyles(c);
  const insets = useSafeAreaInsets();
  const traits = sombre ? TRAITS_TUILES.sombre : TRAITS_TUILES.clair;
  const teintes = sombre ? TEINTES_TUILES.sombre : TEINTES_TUILES.clair;
  const { fontScale, height: ecran } = useWindowDimensions();
  const uneColonne = fontScale > GRAND_TEXTE;
  const { haute, basse } = uneColonne ? { haute: HAUTE, basse: BASSE } : hauteursDesTuiles(ecran, !!brouillon);
  /*
    LE MOYEU SE POSE SUR LA COUPE MESURÉE — les tuiles ont une hauteur
    minimale, plus une hauteur fixe : il suit donc la hauteur réelle des
    deux tuiles du haut, et non plus deux constantes.
  */
  const [hautGauche, setHautGauche] = useState(haute);
  const [hautDroite, setHautDroite] = useState(basse);

  useEffect(() => {
    RoomScan.isSupported().then(setSupported);
  }, [setSupported]);

  /*
    L'ARRIVÉE : une cascade, bloc après bloc, puis les tuiles qui se posent
    l'une après l'autre en grandissant d'un rien. Au pilote natif : rien ne
    passe par le fil JavaScript pendant qu'on regarde.
  */
  const reveal = useRef(new Animated.Value(dejaArrive ? 1 : 0)).current;
  /*
    « RÉDUIRE LES ANIMATIONS » : un seul fondu de 150 ms, sans glissement ni
    grossissement — revue UX iOS. Rien ne change pour les autres.
  */
  const reduit = useReduceMotion();
  useEffect(() => {
    if (dejaArrive) return;
    dejaArrive = true;
    Animated.timing(reveal, {
      toValue: 1,
      duration: reduit ? 150 : 900,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal]);
  const fadeIn = (i: number, grandit = false) => {
    if (reduit) return { opacity: reveal };
    const range = [i * 0.08, Math.min(i * 0.08 + 0.42, 1)];
    const v = (a: number, b: number) =>
      reveal.interpolate({ inputRange: range, outputRange: [a, b], extrapolate: 'clamp' });
    return {
      opacity: v(0, 1),
      transform: [{ translateY: v(12, 0) }, ...(grandit ? [{ scale: v(0.94, 1) }] : [])],
    };
  };



  /*
    LE RACCOURCI SE CONSOMME ICI — « Dis Siri, nouveau relevé ». Même chemin
    que la tuile, même garde ; et l'on attend que la compatibilité soit
    connue, sans quoi la demande se perdrait.
  */
  useEffect(() => {
    if (!raccourciEnAttente || supported === null) return;
    setRaccourciEnAttente(false);
    /*
      SANS LIDAR, SIRI REÇOIT UNE RÉPONSE — agent testeur SCAN : la demande
      se perdait sans un mot, l'app s'ouvrait sur l'accueil et l'on ne
      savait pas pourquoi rien ne scannait.
    */
    if (supported !== true) {
      astuce('Le scan demande un iPhone Pro (capteur LiDAR) : dessinez le plan avec vos mesures.', { icone: 'rooms' });
      return;
    }
    if (!peutCreerPlan()) {
      ouvrirSurprise();
      return;
    }
    // Siri passait outre la question : voir `sansPerdreLeReleve`.
    sansPerdreLeReleve(start, 'Un nouveau scan', 'Nouveau scan');
  }, [raccourciEnAttente, supported, setRaccourciEnAttente, peutCreerPlan, ouvrirSurprise, start]);

  const scanner = () => {
    if (!peutCreerPlan()) {
      ouvrirSurprise();
      return;
    }
    /*
      UN RELEVÉ INTERROMPU ATTEND — correctif de l'audit : un nouveau scan
      l'effaçait sans prévenir. On demande.
    */
    sansPerdreLeReleve(start, 'Un nouveau scan', 'Nouveau scan');
  };
  /** Jeter un plan en cours se confirme : il ne revient pas. */
  const jeterLeBrouillon = () =>
    alerte(
      'Jeter le plan en cours ?',
      'Ce qui a déjà été relevé ou dessiné sera perdu.',
      [
        { label: 'Garder' },
        { label: 'Jeter', danger: true, onPress: oublierBrouillon },
      ],
    );
  const dessiner = () => {
    if (!peutCreerPlan()) {
      ouvrirSurprise();
      return;
    }
    sansPerdreLeReleve(commencerAuClavier, 'Un plan vierge', 'Plan vierge');
  };
  const voirLExemple = () => sansPerdreLeReleve(ouvrirExemple, 'L’exemple', 'Voir l’exemple');

  // Les plans non enregistrés qui arrivent à échéance s'en vont ici aussi.
  useMaintenant();
  const mesPlans = horsCorbeille(saves);

  const prenom = compte?.prenom?.trim().split(/\s+/)[0];
  const question = questionDuJour({ brouillon: !!brouillon, plans: mesPlans.length });


  const scanIndisponible = supported === false;

  /*
    LES QUATRE TUILES, POSÉES DANS QUATRE PLACES — chacune se dessine à la
    hauteur de la place qu'elle prend (haute ou basse), et la tuile du haut
    de chaque colonne rend sa hauteur réelle au moyeu.
  */
  type FaireTuile = (hauteur: number, onLayout?: (h: number) => void) => React.ReactElement;
  const tuileScan: FaireTuile = (hauteur, onLayout) =>
    scanIndisponible ? (
      /*
        LA TUILE ÉTEINTE SE LIT — revue de lisibilité : grisée à 50 %, elle
        tombait à 2:1. Elle garde son opacité, prend un fond neutre et un
        cadenas qui dit « Indisponible » ; son appui propose le dessin, la
        porte qui reste. C'est désormais le SEUL endroit de l'accueil qui
        parle du capteur (revue des découvreurs : le LiDAR était dit trois
        ou quatre fois, de la connexion au paragraphe sous les tuiles).
      */
      <Tuile
        c={c}
        fond={c.surfaceSunken}
        hauteur={hauteur}
        basse={basse}
        dessin="scan"
        trait={c.lineStrong}
        titre="Scanner"
        sous={PHRASE_LIDAR}
        label="Scan indisponible sur cet appareil"
        eteinte
        onLayout={onLayout}
        onPress={() =>
          alerte(
            'Scan indisponible ici',
            `Le scan demande un ${PHRASE_LIDAR}. Tout le reste fonctionne : dessinez le plan avec vos mesures, ou ouvrez l’exemple.`,
            [{ label: 'Plus tard' }, { label: 'Dessiner le plan', onPress: dessiner }],
          )
        }
      />
    ) : (
      <Tuile
        c={c}
        fond={teintes.scan}
        hauteur={hauteur}
        basse={basse}
        dessin="scan"
        trait={traits.scan}
        titre="Scanner"
        /*
          LE BON GESTE DÈS LA TUILE. « Pièce après pièce » poussait le novice
          à terminer après chaque pièce, puis à refaire « Scanner une autre
          pièce ». Le meilleur plan sort d'un seul passage, de pièce en pièce :
          même session ARKit, alignement natif.
        */
        sous={supported === null ? 'Vérification…' : 'Tout le logement'}
        label="Commencer le scan"
        desactivee={supported !== true}
        onLayout={onLayout}
        onPress={scanner}
      />
    );
  const tuileDessin: FaireTuile = (hauteur, onLayout) => (
    <Tuile
      c={c}
      fond={teintes.dessin}
      hauteur={hauteur}
      basse={basse}
      dessin="dessin"
      trait={traits.dessin}
      titre="Dessiner"
      // Plus court : il se coupait en « Avec vos mesures, san… ».
      sous="Avec vos mesures"
      label="Dessiner un plan sans scanner"
      onLayout={onLayout}
      onPress={dessiner}
    />
  );
  const tuileExemple: FaireTuile = (hauteur, onLayout) => (
    <Tuile
      c={c}
      fond={teintes.exemple}
      hauteur={hauteur}
      basse={basse}
      dessin="exemple"
      trait={traits.exemple}
      titre="Exemple"
      // Une ligne, comme « Photo ou PDF » en face : sur deux lignes, la tuile
      // grandissait et les deux colonnes ne finissaient plus à la même hauteur
      // (relevé du patron, capture à l’appui).
      sous="Un T2 de 46 m²"
      label="Voir un exemple"
      onLayout={onLayout}
      onPress={voirLExemple}
    />
  );
  const tuilePlans: FaireTuile = (hauteur, onLayout) => (
    <Tuile
      c={c}
      fond={teintes.plans}
      hauteur={hauteur}
      basse={basse}
      dessin="plans"
      trait={traits.plans}
      titre="Mes plans"
      sous={sousMesPlans(mesPlans)}
      label="Mes plans"
      onLayout={onLayout}
      onPress={() => setScreen('library')}
    />
  );
  const tuiles = ordreDesTuiles(scanIndisponible, {
    scan: tuileScan,
    dessin: tuileDessin,
    exemple: tuileExemple,
    plans: tuilePlans,
  });
  /* Le nombre de la pastille : ce qu'on n'a pas encore lu, hors bienvenue. */
  const nonLus = useNotifications((n) => nombreDeLaPastille(n));

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.page, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 28 }]}
        keyboardShouldPersistTaps="handled">
        {/*
          EN HAUT À DROITE, DEUX RONDS JUMEAUX — la cloche et le compte. Rien
          à gauche : ni date, ni logo. La marque est au centre du moulinet,
          et une fois suffit.
        */}
        <Animated.View style={[styles.entete, fadeIn(0)]}>
          <View style={styles.flex} />
          {/*
            LA CLOCHE — la boîte des messages de l'éditeur. La pastille rouge
            dit combien on n'en a pas lu ; au-delà de neuf, « 9+ » : un
            nombre qui déborde du rond ne se lit plus.
          */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={nonLus > 0 ? `Notifications, ${nonLus} non lue${nonLus > 1 ? 's' : ''}` : 'Notifications'}
            style={styles.rondEntete}
            hitSlop={8}
            onPress={() => setScreen('notifications')}>
            <Svg width={20} height={20} viewBox="0 0 24 24">
              <Path d={CLOCHE} fill={c.ink} fillRule="evenodd" />
            </Svg>
            {nonLus > 0 && (
              <View style={styles.pastille} testID="pastille-notifications">
                <Text style={styles.pastilleMot}>{nonLus > 9 ? '9+' : String(nonLus)}</Text>
              </View>
            )}
          </Pressable>
          {/*
            LE COMPTE EST UN ROND, EN HAUT À DROITE — l'initiale ou la
            silhouette, jamais le nom en couleur. C'est la porte de la page
            du compte, et de là, de l'offre.
          */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mon compte"
            style={styles.profilBloc}
            hitSlop={12}
            onPress={() => setScreen('profil')}>
            <Avatar compte={compte} taille={40} />
          </Pressable>
        </Animated.View>

        {/*
          LE MOT D'ACCUEIL — un grand titre en deux tons : le salut à
          l'encre, la question en retrait, À LA MÊME TAILLE. La revue des
          découvreurs l'avait réduite en petit sous-titre ; le patron l'a
          remise en grand (« remets-le comme avant, plus grand, plus
          moderne »). Chacun sur sa ligne : les tuiles restent au-dessus du
          pli.
        */}
        <Animated.View style={fadeIn(1)}>
          <Text style={styles.salut} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit>
            {`${salutation()}${prenom ? `, ${prenom}` : ''}.`}
          </Text>
          <Text style={styles.question} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.85} testID="question-du-jour">
            {question}
          </Text>
        </Animated.View>

        {/*
          LE PLAN EN COURS — proposé, jamais imposé, sous la phrase qui
          l'annonce : c'est du travail qu'on peut encore perdre.

          Revue des découvreurs : « Relevé interrompu · 12 murs relevés »
          se lisait mal pour un plan DESSINÉ, qu'on n'a jamais « relevé » ;
          et « Jeter », collé sous « Reprendre », se touchait du même
          pouce. Le titre dit « Plan en cours » dans les deux cas ;
          « Reprendre » est le seul bouton plein, à droite ; « Jeter » est
          un mot discret, à gauche sous le texte, et se confirme.
        */}
        {brouillon && (
          <Animated.View style={[styles.carte, fadeIn(2)]}>
            <View style={styles.carteTextes}>
              <Text style={styles.carteNom} numberOfLines={1}>Plan en cours</Text>
              <Text style={styles.carteMeta} numberOfLines={2}>
                {metaDuBrouillon(brouillon)}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Jeter le plan en cours"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 16 }}
                style={styles.jeterBloc}
                onPress={jeterLeBrouillon}>
                <Text style={styles.jeter}>Jeter</Text>
              </Pressable>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Reprendre le plan en cours"
              style={({ pressed }) => [styles.reprendre, pressed && styles.cartePressee]}
              onPress={reprendreBrouillon}>
              <Text style={styles.reprendreTexte}>Reprendre</Text>
            </Pressable>
          </Animated.View>
        )}

        {/*
          LE MOULINET — quatre tuiles autour de la marque.

          Deux colonnes de même hauteur totale, coupées à deux hauteurs
          différentes : c'est ce décalage qui fait tourner l'ensemble, et
          qui distingue l'accueil d'une grille de réglages. Le moyeu est
          cerné du fond de la page — il « mord » dans les quatre coins
          intérieurs, comme un rivet.
        */}
        <View style={[styles.moulinet, uneColonne && styles.moulinetColonne]}>
          <View style={[styles.colonne, uneColonne && styles.colonneEntiere]}>
            <Animated.View style={fadeIn(3, true)}>{tuiles[0](haute, setHautGauche)}</Animated.View>
            <Animated.View style={fadeIn(5, true)}>{tuiles[2](basse)}</Animated.View>
          </View>
          <View style={[styles.colonne, uneColonne && styles.colonneEntiere]}>
            <Animated.View style={fadeIn(4, true)}>{tuiles[1](basse, setHautDroite)}</Animated.View>
            <Animated.View style={fadeIn(6, true)}>{tuiles[3](haute)}</Animated.View>
          </View>
          {/*
            LE MOYEU ÉCOUTE — le glyphe à l'encre, noir sur blanc : la
            sobriété d'un outil de pro. Ses deux ondes s'allument l'une
            après l'autre, comme un écho, et l'angle des murs s'éclaire
            quand l'onde l'atteint — un mur détecté. Voir `LogoEcho`.
          */}
          {/* En une colonne, il n'y a plus de croisement où le poser. */}
          {!uneColonne && (
            <View
              pointerEvents="none"
              style={[styles.moyeu, { top: (hautGauche + hautDroite + ECART) / 2 }]}>
              <LogoEcho size={34} teinte={c.ink} />
            </View>
          )}
        </View>

        {panneDuReleve && (
          <View style={styles.erreur}>
            <Text style={[styles.erreurTexte, styles.erreurTitre]}>{panneDuReleve.titre}</Text>
            <Text style={styles.erreurTexte}>{panneDuReleve.message}</Text>
          </View>
        )}

      </ScrollView>
    </View>
  );
}

/**
 * UNE TUILE DU MOULINET — son dessin, puis son nom et une précision, calés à
 * gauche sur la même marge. Le nom tient en un mot ou deux, sur UNE ligne.
 * Elle s'enfonce d'un rien sous le doigt, au ressort, et revient quand on la
 * lâche.
 *
 * PLUS DE FLÈCHE « ↗ » — revue des découvreurs (clair-05) : en haut à
 * droite d'une tuile, c'est le signe d'un lien qui quitte l'application ;
 * quatre testeurs ont cru ouvrir un site. Une tuile se touche parce qu'elle
 * a l'air d'un bouton, pas parce qu'une flèche le promet.
 */
function Tuile({
  c,
  fond,
  hauteur,
  basse,
  dessin,
  trait,
  titre,
  sous,
  label,
  onPress,
  desactivee,
  eteinte,
  onLayout,
}: {
  c: Palette;
  fond: string;
  /** La hauteur MINIMALE : le texte peut la faire grandir. */
  hauteur: number;
  /** La hauteur d'une tuile basse : elle règle la taille des dessins. */
  basse: number;
  dessin: CleDessin;
  trait: string;
  titre: string;
  sous: string;
  label: string;
  onPress: () => void;
  desactivee?: boolean;
  /** Indisponible sur cet appareil : neutre, lisible, un cadenas. */
  eteinte?: boolean;
  /** La hauteur réelle, pour poser le moyeu sur la coupe. */
  onLayout?: (hauteur: number) => void;
}) {
  const styles = getStyles(c);
  const appui = useRef(new Animated.Value(1)).current;
  const vers = (v: number) =>
    Animated.spring(appui, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  // Les quatre dessins ont la même taille : celle que laisse une tuile basse, ses marges et son texte ôtés.
  const place = Math.max(30, Math.min(HAUTEUR_DESSIN_MAX, basse - 32 - 52));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={sous}
      accessibilityState={{ disabled: !!desactivee }}
      disabled={desactivee}
      onPressIn={() => vers(0.96)}
      onPressOut={() => vers(1)}
      onPress={() => {
        haptic('leger');
        onPress();
      }}>
      <Animated.View
        onLayout={onLayout ? (e) => onLayout(e.nativeEvent.layout.height) : undefined}
        style={[
          styles.tuile,
          { backgroundColor: fond, minHeight: hauteur, transform: [{ scale: appui }] },
          eteinte && styles.tuileEteinte,
        ]}>
        <View style={styles.tuileHaut}>
          <DessinTuile quoi={dessin} trait={trait} hauteur={place} />
          {eteinte && (
            <View style={styles.cadenas} testID="cadenas-scan">
              <Svg width={11} height={11} viewBox="0 0 24 24">
                <Path d={CADENAS} fill={c.inkSoft} fillRule="evenodd" />
              </Svg>
              <Text style={styles.cadenasMot}>Indisponible</Text>
            </View>
          )}
        </View>
        <View style={styles.tuileBas}>
          <Text style={[styles.tuileTitre, eteinte && styles.tuileTitreEteint]} numberOfLines={1} adjustsFontSizeToFit>
            {titre}
          </Text>
          {/* Deux lignes : un sous-titre coupé ne dit plus rien. */}
          <Text style={styles.tuileSous} numberOfLines={2}>{sous}</Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

/** Un petit cadenas plein : l'anse et le corps. */
const CADENAS =
  'M12 2.5a5 5 0 0 0-5 5V10H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7.5a5 5 0 0 0-5-5Zm3 7.5V7.5a3 3 0 1 0-6 0V10h6Z';

const getStyles = themedStyles((c: Palette) => {
  const ombre = estSombre(c)
    ? {}
    : {
        shadowColor: '#101828',
        shadowOpacity: 0.06,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 6 },
        elevation: 2,
      };
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    page: { paddingHorizontal: 20 },
    flex: { flex: 1 },
    entete: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
    /* Les deux ronds de l'en-tête sont jumeaux, comme ceux du profil. */
    rondEntete: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: c.surface,
      alignItems: 'center',
      justifyContent: 'center',
      ...ombreBoutonDouce,
    },
    /* Le rouge d'iOS, cerné du fond : la pastille se détache du rond. */
    pastille: {
      position: 'absolute',
      top: -3,
      right: -3,
      minWidth: 19,
      height: 19,
      borderRadius: 9.5,
      paddingHorizontal: 5,
      backgroundColor: c.danger,
      borderWidth: 2,
      borderColor: c.bg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pastilleMot: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '700' },
    profilBloc: { padding: 2 },
    salut: {
      color: c.ink,
      fontSize: 30,
      lineHeight: 36,
      fontWeight: '700',
      letterSpacing: -0.8,
      marginTop: 18,
    },
    // Le second ton du titre : même corps, même graisse, la couleur en retrait.
    question: {
      color: c.inkFaint,
      fontSize: 30,
      lineHeight: 36,
      fontWeight: '700',
      letterSpacing: -0.8,
    },
    moulinet: { flexDirection: 'row', gap: ECART, marginTop: 24 },
    moulinetColonne: { flexDirection: 'column' },
    colonne: { flex: 1, gap: ECART },
    colonneEntiere: { flex: 0 },
    tuile: {
      borderRadius: 26,
      padding: 16,
      justifyContent: 'space-between',
    },
    /* Pleine opacité : le fond neutre et le cadenas disent « éteinte ». */
    tuileEteinte: { borderWidth: StyleSheet.hairlineWidth, borderColor: c.lineStrong },
    tuileTitreEteint: { color: c.inkSoft },
    tuileBas: { marginTop: 10 },
    cadenas: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      height: 24,
      borderRadius: 12,
      backgroundColor: c.surface,
    },
    cadenasMot: { color: c.inkSoft, fontSize: 12, fontWeight: '600' },
    tuileHaut: { alignItems: 'flex-start', gap: 10 },
    tuileTitre: { color: c.ink, fontSize: 20, lineHeight: 24, fontWeight: '700', letterSpacing: -0.5 },
    tuileSous: { color: c.inkSoft, fontSize: 13, fontWeight: '500', marginTop: 2 },
    /* Le moyeu se pose au croisement des deux coupes — la moyenne des deux
       hauteurs où chaque colonne se coupe. */
    moyeu: {
      position: 'absolute',
      left: '50%',
      top: (HAUTE + BASSE + ECART) / 2,
      width: MOYEU,
      height: MOYEU,
      marginLeft: -MOYEU / 2,
      marginTop: -MOYEU / 2,
      borderRadius: MOYEU / 2,
      backgroundColor: c.surface,
      borderWidth: 6,
      borderColor: c.bg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    erreur: {
      backgroundColor: estSombre(c) ? '#3A1517' : '#FDECEC',
      borderRadius: radius.md,
      padding: 14,
      marginTop: 14,
    },
    erreurTexte: { color: estSombre(c) ? '#F3A6A8' : '#A33A3E', fontSize: 13, lineHeight: 18 },
    erreurTitre: { fontWeight: '700', marginBottom: 2 },
    carte: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: c.surface,
      borderRadius: 20,
      paddingVertical: 12,
      paddingLeft: 16,
      paddingRight: 12,
      marginTop: 20,
      ...ombre,
    },
    cartePressee: { opacity: 0.85 },
    carteTextes: { flex: 1, minWidth: 0 },
    carteNom: { color: c.ink, fontSize: 16, fontWeight: '600', letterSpacing: -0.2 },
    carteMeta: { color: c.inkSoft, fontSize: 12.5, marginTop: 3, lineHeight: 17 },
    reprendre: {
      backgroundColor: c.blue,
      borderRadius: radius.pill,
      paddingHorizontal: 18,
      minHeight: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },
    reprendreTexte: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
    jeterBloc: { alignSelf: 'flex-start', marginTop: 6 },
    jeter: { color: c.inkFaint, fontSize: 12.5, fontWeight: '600' },
  });
});
