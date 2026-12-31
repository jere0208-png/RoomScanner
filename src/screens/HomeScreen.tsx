/**
 * L'ACCUEIL — d'après le modèle choisi par le patron le 29/12/2026 : un grand
 * titre, quatre tuiles égales (une icône ronde, un nom, centrés), une barre de
 * recherche, une barre noire. Tout tient sur un écran, sans défiler.
 *
 *   — EN HAUT : le logo en gris à gauche, la cloche et le compte à droite ;
 *   — LE TITRE : le salut, au prénom, et la question du moment ;
 *   — QUATRE TUILES : scanner, dessiner, retrouver ses plans, décorer ;
 *   — LA RECHERCHE : un plan, une pièce ou une fonction, avec ses mots ;
 *   — LA BARRE NOIRE : LA SUITE LA PLUS PROBABLE, d'un appui. Un plan en cours
 *     se reprend ; sinon le dernier plan se rouvre ; sans plan, l'exemple. Son
 *     bouton rond agit sur la même chose : jeter, envoyer, ou poser une question.
 *
 * Relevés du patron, toujours en vigueur : pas de liste de plans, pas de date
 * en haut, pas de tracé au doigt, pas de lecture de plan papier.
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
import { LogoMark } from '../components/LogoMark';
import { IconeAccueil, type CleIcone } from '../components/IconeAccueil';
import { RechercheAccueil, type Fonction } from '../components/RechercheAccueil';
import { SupportSheet } from '../components/SupportSheet';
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
import { ouvrirLExemple, ouvrirLePlanEnCours, ouvrirUnPlan, surLePlanCourant, type GesteDOuverture } from '../ui/ouvrirUnPlan';
import { dernierPlan, exempleGarde, toucheLe } from '../ui/recherche';
import { sansPerdreLeReleve } from '../ui/releveInterrompu';
import { useMaintenant } from '../ui/miseDeCote';
import { GESTES } from '../ui/mots';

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
  // Pas de « Bon après-midi » : au grand corps du titre, il prenait deux lignes.
  return heure >= 5 && heure < 18 ? 'Bonjour' : 'Bonsoir';
}

/**
 * LA QUESTION QUI SUIT LE SALUT — elle dit où l'on en est : un plan en cours
 * passe avant tout (c'est du travail en danger), puis celui qui n'a encore
 * rien fait, puis l'habitué. Elle continue la phrase, d'où la minuscule ; le
 * point d'interrogation, insécable, ne passe jamais seul à la ligne.
 */
export function questionDuJour(x: { brouillon: boolean; plans: number }): string {
  if (x.brouillon) return 'on termine votre plan\u00a0?';
  if (x.plans === 0) return 'on fait votre premier\u00a0plan\u00a0?';
  return 'que mesure\u2011t\u2011on aujourd’hui\u00a0?';
}

/** Les teintes du modèle ; en sombre, les mêmes, profondes. « Dessiner » est neutre, cernée. */
export const TEINTES_TUILES = {
  clair: { scan: '#DEF3FA', dessin: '#F9F9F9', plans: '#E1F7DD', decor: '#FFF5C0' },
  sombre: { scan: '#14363F', dessin: '#151A21', plans: '#1C3826', decor: '#3B3518' },
} as const;

/**
 * LES MESURES DE LA PAGE, à la hauteur de l'écran — les proportions du modèle,
 * un cran plus petites (le patron, sur son iPhone : « trop zoomés, grossis »),
 * et bornées : un petit iPhone garde tout sans défiler, un grand
 * ne gonfle pas ses tuiles.
 */
export function mesuresDeLAccueil(ecran: number): { titre: number; tuile: number; champ: number; acces: number; barre: number } {
  const borne = (bas: number, v: number, haut: number) => Math.round(Math.max(bas, Math.min(haut, v)));
  return {
    titre: borne(29, ecran * 0.0435, 41),
    tuile: borne(88, ecran * 0.135, 128),
    champ: borne(46, ecran * 0.059, 54),
    acces: borne(48, ecran * 0.062, 58),
    barre: borne(58, ecran * 0.08, 74),
  };
}
/** Le bloc du logo, à la taille des ronds d'en face. */
const LOGO = 40;
/** Un chiffre blanc de 10,5 points s'y lit (4,9:1) ; le rouge de l'app n'en donnait que 3,9. */
const ROUGE_PASTILLE = '#D13438';
const ECART = 8;

/**
 * L'AIR DE LA PAGE, PARTAGÉ — le patron : « le bonjour semble trop bas par
 * rapport au header ». Tout le vide allait au-dessus du titre. Il se répartit
 * maintenant entre les blocs : un minimum, puis chacun sa part de ce qui reste.
 * Un grand écran, ou une page sans « Visiter », respire partout au lieu de se
 * creuser en haut ; un petit s'en tient aux minimums et ne défile pas.
 */
export const AIR = {
  titre: { minHeight: 14, flexGrow: 5 },
  tuiles: { minHeight: 28, flexGrow: 1.8 },
  champ: { minHeight: 16, flexGrow: 1 },
  acces: { minHeight: 8, flexGrow: 0.5 },
  barre: { minHeight: 24, flexGrow: 1.5 },
} as const;
/**
 * LE TITRE TIENT SUR TROIS LIGNES — un prénom long le rapetisse plutôt que de
 * passer à la ligne. 0,48 : la largeur moyenne d'une lettre de ce titre serré.
 * Il ne suit pas la taille du texte d'iOS : il est déjà au double de tout le
 * reste, et grossi il poussait la barre noire hors de l'écran.
 */
export const corpsDuTitre = (corps: number, largeur: number, lettres: number): number =>
  Math.max(26, Math.min(corps, Math.floor((largeur - 40) / (0.48 * Math.max(15, lettres)))));
/** Les tuiles vont plus près du bord que le texte, comme au modèle. */
const BORD = 12;
/**
 * Au-delà de ce grossissement du texte (réglage « Taille du texte » d'iOS),
 * deux tuiles côte à côte ne laissent plus la place d'un nom : elles se
 * déplient en une colonne, et la page défile.
 */
export const GRAND_TEXTE = 1.35;

/**
 * LE SCAN DEMANDE LE CAPTEUR — dit avec les mots de l'Apple Store, pas
 * « iPhone Pro » : l'iPad Pro en a un aussi, et l'iPhone 15 n'en a pas.
 */
export const PHRASE_LIDAR = 'iPhone ou iPad avec capteur LiDAR';

type CleTuile = 'scan' | 'dessin' | 'plans' | 'decor';

/**
 * L'ORDRE DES QUATRE PLACES : haut gauche, haut droite, bas gauche, bas droite.
 * Sans capteur, la tuile éteinte du scan ne garde pas la meilleure place, celle
 * qu'on lit d'abord : elle passe en dernier, le dessin prend la sienne.
 */
export function ordreDesTuiles<T>(scanIndisponible: boolean, t: Record<CleTuile, T>): [T, T, T, T] {
  return scanIndisponible ? [t.dessin, t.plans, t.decor, t.scan] : [t.scan, t.dessin, t.plans, t.decor];
}

/** Les plans qui attendent d'être enregistrés : la pastille de « Mes plans ». */
export const aEnregistrer = (plans: Pick<Partial<SavedScan>, 'name' | 'supprimeLe' | 'retouche'>[]): number =>
  plans.filter((p) => (p.supprimeLe || p.retouche) && !exempleGarde(p)).length;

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
  /** Un étage ou une pièce refait, pas encore choisi : la page de fin l'attend. */
  const choix = useScanStore((s) => s.choixGarde);
  const commencerAuClavier = useScanStore((s) => s.commencerAuClavier);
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
  const teintes = sombre ? TEINTES_TUILES.sombre : TEINTES_TUILES.clair;
  const { fontScale, height: ecran, width: largeur } = useWindowDimensions();
  const uneColonne = fontScale > GRAND_TEXTE;
  const m = mesuresDeLAccueil(ecran);
  const [cherche, setCherche] = useState(false);
  const [question, setQuestion] = useState(false);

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
      // Le plan enregistré n'y perd rien : le taire faisait croire que tout partait.
      !brouillon && choix
        ? 'Le nouveau scan sera perdu. Votre plan enregistré, lui, reste.'
        : saves.some((x) => x.id === brouillon?.saveId && !x.corbeille)
          ? 'Les dernières modifications seront perdues. Votre plan enregistré, lui, reste.'
          : 'Ce qui a déjà été relevé ou dessiné sera perdu.',
      [
        { label: 'Garder' },
        { label: 'Jeter', danger: true, onPress: brouillon ? oublierBrouillon : () => useScanStore.getState().oublierLeChoix() },
      ],
    );
  const dessiner = () => {
    if (!peutCreerPlan()) {
      ouvrirSurprise();
      return;
    }
    sansPerdreLeReleve(commencerAuClavier, 'Un plan vierge', 'Plan vierge');
  };


  // Les plans non enregistrés qui arrivent à échéance s'en vont ici aussi.
  useMaintenant();
  const mesPlans = horsCorbeille(saves);

  const prenom = compte?.prenom?.trim().split(/\s+/)[0];
  const salut = `${salutation()}${prenom ? ` ${prenom}` : ''},`;
  const corps = corpsDuTitre(m.titre, largeur, salut.length);
  const dernier = dernierPlan(mesPlans);
  /** Ce qui reste à finir, et comment on y retourne. */
  const enAttente = brouillon ?? choix;
  const reprendre = brouillon ? reprendreBrouillon : () => useScanStore.getState().reprendreLeChoix();
  const phrase = questionDuJour({ brouillon: !!enAttente, plans: dernier ? 1 : 0 });
  const attente = aEnregistrer(mesPlans);
  /** LE PLAN DONT ON PARLE : celui qui attend d'être fini, sinon le dernier. */
  const courant: { nom: string; ouvrir: (geste: GesteDOuverture) => void } | null = brouillon
    ? { nom: brouillon.name || 'Plan en cours', ouvrir: ouvrirLePlanEnCours }
    : dernier
      ? { nom: dernier.name, ouvrir: (geste) => ouvrirUnPlan(dernier.id, geste) }
      : null;
  /*
    QUELQUE CHOSE À VISITER, À MEUBLER : un plan, avec des murs, et pas un
    tracé qu'on n'a pas fini — sinon ces gestes ramènent à la page de dessin.
  */
  const habitable = brouillon ? brouillon.walls.length > 0 && !brouillon.trace : (dernier?.walls.length ?? 0) > 0;

  const scanIndisponible = supported === false;

  const tuiles = ordreDesTuiles(scanIndisponible, {
    scan: scanIndisponible ? (
      /* LA TUILE ÉTEINTE SE LIT : pleine opacité, fond neutre, un cadenas, et
         ce qui manque. Son appui propose le dessin, la porte qui reste. */
      <Tuile
        c={c}
        fond={c.surfaceSunken}
        hauteur={m.tuile}
        icone="cadenas"
        titre="Scanner"
        sous="Capteur LiDAR requis"
        label="Scan indisponible sur cet appareil"
        eteinte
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
        hauteur={m.tuile}
        icone="scanner"
        titre="Scanner"
        label="Commencer le scan"
        aide="Tout le logement, d’une traite"
        desactivee={supported !== true}
        onPress={scanner}
      />
    ),
    dessin: (
      <Tuile
        c={c}
        fond={teintes.dessin}
        hauteur={m.tuile}
        icone="dessiner"
        titre="Dessiner"
        label="Dessiner un plan sans scanner"
        aide="Avec vos mesures"
        neutre
        onPress={dessiner}
      />
    ),
    plans: (
      <Tuile
        c={c}
        fond={teintes.plans}
        hauteur={m.tuile}
        icone="plans"
        titre="Mes plans"
        label={attente ? `Mes plans, ${attente} à enregistrer` : 'Mes plans'}
        pastille={attente}
        onPress={() => setScreen('library')}
      />
    ),
    decor: (
      <Tuile
        c={c}
        fond={teintes.decor}
        hauteur={m.tuile}
        icone="decorer"
        titre="Décorer"
        label="Décorer"
        aide={courant ? `Murs, sol et meubles de ${courant.nom}` : 'Murs, sol et meubles du logement d’exemple'}
        onPress={() => surLePlanCourant('decorer')}
      />
    ),
  });

  /*
    CE QUE LA RECHERCHE SAIT OUVRIR — seulement des portes qui mènent droit au
    but. Celles qui agissent sur un plan prennent celui dont on parle, et disent lequel.
  */
  const fonctions: Fonction[] = [
    ...(enAttente
      ? [{ cle: 'reprendre', titre: 'Reprendre le plan en cours', mots: `brouillon continuer ${enAttente.name}`, icone: 'dessiner' as const, detail: enAttente.name || undefined, faire: reprendre }]
      : []),
    ...(courant
      ? [
          { cle: 'envoyer', titre: `${GESTES.exporter} le plan`, mots: 'envoyer export pdf partager client artisan dossier image photo jpg dxf csv imprimer imprimante mail whatsapp', icone: 'envoyer' as const, detail: courant.nom, faire: () => courant.ouvrir('envoyer') },
          { cle: '3d', titre: 'Voir en 3D', mots: 'maquette volume', icone: 'cube' as const, detail: courant.nom, faire: () => courant.ouvrir('3d') },
        ]
      : []),
    ...(courant && habitable
      ? [
          { cle: 'visiter', titre: GESTES.visiter, mots: 'visite explorer promener marcher interieur dedans', icone: 'visiter' as const, detail: courant.nom, faire: () => surLePlanCourant('visiter') },
          { cle: 'ra', titre: 'Voir en réalité augmentée', mots: 'realite augmentee ra ar camera maquette table chez soi', icone: 'cube' as const, detail: courant.nom, faire: () => courant.ouvrir('ra') },
          { cle: 'meubler', titre: 'Placer un meuble', mots: 'meubler canape lit armoire table cuisine passe largeur catalogue', icone: 'meubler' as const, detail: courant.nom, faire: () => surLePlanCourant('meubler') },
        ]
      : []),
    { cle: 'decorer', titre: 'Décorer', mots: 'peinture peindre couleur mur blanc vert bleu gris beige sol parquet carrelage meuble canape decoration ambiance', icone: 'decorer', detail: courant?.nom ?? 'Sur un exemple', faire: () => surLePlanCourant('decorer') },
    { cle: 'plans', titre: 'Mes plans', mots: 'supprimer effacer corbeille renommer dupliquer dossier liste', icone: 'plans', faire: () => setScreen('library') },
    { cle: 'exemple', titre: 'Voir un exemple', mots: 'demo essai modele appartement', icone: 'exemple', detail: 'Un T2 de 46 m²', faire: () => ouvrirLExemple() },
    { cle: 'dessiner', titre: 'Dessiner un plan', mots: `tracer nouveau vierge creer mesures${supported === true ? '' : ' scanner mesurer'}`, icone: 'dessiner', faire: dessiner },
    ...(supported === true
      ? [{ cle: 'scanner', titre: 'Scanner un logement', mots: 'releve nouveau creer mesurer lidar', icone: 'scanner' as const, faire: scanner }]
      : []),
    { cle: 'elec', titre: 'Mode Électricité', mots: 'electrique electricien normes nfc nf c 15 100 prises circuits tableau interrupteur', icone: 'eclair', detail: 'Dans votre profil', faire: () => setScreen('profil') },
    { cle: 'reglages', titre: 'Réglages', mots: 'theme sombre clair couleur compte connexion connecter mot passe abonnement prix tarif pro profil', icone: 'reglages', faire: () => setScreen('profil') },
    { cle: 'aide', titre: GESTES.aide, mots: 'aide support contact probleme bug service client', icone: 'aide', faire: () => setQuestion(true) },
  ];

  /* LA SUITE LA PLUS PROBABLE — voir l'en-tête du fichier. */
  const suite: { icone: CleIcone; titre: string; sous: string; label: string; aide?: string; faire: () => void; rond: CleIcone; rondLabel: string; rondFaire: () => void } =
    enAttente
      ? {
          icone: 'dessiner', titre: enAttente.name || 'Plan en cours', sous: brouillon ? `Reprendre · ${quand(enAttente.at)}` : 'Scan à valider',
          label: 'Reprendre le plan en cours', aide: metaDuBrouillon(enAttente), faire: reprendre,
          rond: 'jeter', rondLabel: 'Jeter le plan en cours', rondFaire: jeterLeBrouillon,
        }
      : dernier
        ? {
            icone: 'plan', titre: dernier.name, sous: `Reprendre · ${quand(toucheLe(dernier))}`,
            label: `Reprendre ${dernier.name}`, aide: `Modifié ${quand(toucheLe(dernier))}`, faire: () => ouvrirUnPlan(dernier.id),
            rond: 'envoyer', rondLabel: `${GESTES.exporter} ${dernier.name}`, rondFaire: () => ouvrirUnPlan(dernier.id, 'envoyer'),
          }
        : {
            icone: 'exemple', titre: 'Voir un exemple', sous: 'Un T2 de 46 m²',
            label: 'Voir un exemple', faire: () => ouvrirLExemple(),
            rond: 'aide', rondLabel: GESTES.aide, rondFaire: () => setQuestion(true),
          };
  /* Le nombre de la pastille : ce qu'on n'a pas encore lu, hors bienvenue. */
  const nonLus = useNotifications((n) => nombreDeLaPastille(n));

  /*
    EN GROS TEXTE, LA BARRE NOIRE RESTE EN BAS DE L'ÉCRAN : les tuiles passent
    sur une colonne, la page défile, et « Reprendre » — la suite la plus
    probable — finissait hors de vue.
  */
  const barre = (
    <Animated.View style={[styles.barre, fadeIn(8)]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={suite.label}
        accessibilityHint={suite.aide}
        style={({ pressed }) => [styles.pilule, { minHeight: m.barre, borderRadius: m.barre / 2 }, pressed && styles.presse]}
        onPress={() => {
          haptic('leger');
          suite.faire();
        }}>
        <View style={[styles.piluleRond, { width: m.barre - 20, height: m.barre - 20, borderRadius: m.barre / 2 - 10 }]}>
          <IconeAccueil quoi={suite.icone} couleur="#0B0D10" taille={Math.round((m.barre - 20) * 0.63)} />
        </View>
        <View style={styles.piluleTextes}>
          <Text style={styles.piluleNom} numberOfLines={1} maxFontSizeMultiplier={1.3}>{suite.titre}</Text>
          <Text style={styles.piluleSous} numberOfLines={1} maxFontSizeMultiplier={1.3}>{suite.sous}</Text>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={suite.rondLabel}
        style={({ pressed }) => [styles.rondNoir, { width: m.barre, height: m.barre, borderRadius: m.barre / 2 }, pressed && styles.presse]}
        onPress={() => {
          haptic('leger');
          suite.rondFaire();
        }}>
        <IconeAccueil quoi={suite.rond} couleur="#FFFFFF" taille={Math.round((m.barre - 20) * 0.63)} />
      </Pressable>
    </Animated.View>
  );

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.page, { paddingTop: insets.top + 10, paddingBottom: Math.max(16, insets.bottom - 14) }]}
        keyboardShouldPersistTaps="handled">
        {/*
          LE LOGO EN GRIS À GAUCHE (demande du patron), DEUX RONDS JUMEAUX À
          DROITE — la cloche et le compte. Il signe la page sans l'appeler :
          gris, muet pour VoiceOver, et rien ne s'y touche.
        */}
        <Animated.View style={[styles.entete, fadeIn(0)]}>
          <View
            style={styles.logo}
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants">
            <LogoMark size={LOGO} teinte={estSombre(c) ? '#7C8694' : '#9AA2AD'} />
          </View>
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

        {panneDuReleve && (
          <View style={styles.erreur}>
            <Text style={[styles.erreurTexte, styles.erreurTitre]}>{panneDuReleve.titre}</Text>
            <Text style={styles.erreurTexte}>{panneDuReleve.message}</Text>
          </View>
        )}

        <View style={AIR.titre} />

        <Animated.View style={fadeIn(1)}>
          <Text
            style={[styles.phrase, { fontSize: corps, lineHeight: Math.round(corps * 1.06), letterSpacing: -corps * 0.045 }]}
            accessibilityRole="header"
            maxFontSizeMultiplier={1}
            testID="question-du-jour">
            {`${salut}\n${phrase}`}
          </Text>
        </Animated.View>

        <View style={AIR.tuiles} />
        <View style={[styles.grille, uneColonne && styles.grilleColonne]}>
          {tuiles.map((t, i) => (
            <Animated.View key={t.key ?? i} style={[uneColonne ? styles.caseEntiere : styles.case, fadeIn(2 + i, true)]}>
              {t}
            </Animated.View>
          ))}
        </View>

        <View style={AIR.champ} />
        <Animated.View style={fadeIn(6)}>
          <Pressable
            accessibilityRole="search"
            accessibilityLabel="Rechercher un plan, une pièce ou une fonction"
            style={({ pressed }) => [styles.champ, { minHeight: m.champ }, pressed && styles.presse]}
            onPress={() => setCherche(true)}>
            <IconeAccueil quoi="chercher" couleur={c.ink} taille={24} />
            <Text style={styles.champMot} numberOfLines={uneColonne ? 2 : 1}>Plan, pièce ou fonction</Text>
          </Pressable>
        </Animated.View>

        {/*
          DEUX ACCÈS DIRECTS : se promener dans le plan, y essayer un meuble.
          Sur le plan de la barre noire, juste dessous. Sans plan, rien à
          visiter ni à meubler : on ne les montre pas à qui arrive (demande du
          patron), et le titre redescend d'autant.
        */}
        {courant && habitable && <View style={AIR.acces} />}
        {courant && habitable && (
          <Animated.View style={[styles.acces, fadeIn(7)]}>
            {(
              [
                ['visiter', GESTES.visiter, 'Se promener dans'],
                ['meubler', 'Meubler', 'Placer un meuble dans'],
              ] as const
            ).map(([geste, mot, aide]) => (
              <Pressable
                key={geste}
                accessibilityRole="button"
                accessibilityLabel={mot}
                accessibilityHint={`${aide} ${courant.nom}`}
                style={({ pressed }) => [styles.accesBouton, { minHeight: m.acces, borderRadius: m.acces / 2 }, pressed && styles.presse]}
                onPress={() => {
                  haptic('leger');
                  surLePlanCourant(geste);
                }}>
                {/* Le marcheur, étroit dans sa case, paraissait loin de son mot. */}
                <View style={geste === 'visiter' && styles.accesEtroit}>
                  <IconeAccueil quoi={geste} couleur={c.ink} taille={22} />
                </View>
                <Text style={styles.accesMot} numberOfLines={1} maxFontSizeMultiplier={1.3}>{mot}</Text>
              </Pressable>
            ))}
          </Animated.View>
        )}

        <View style={AIR.barre} />
        {!uneColonne && barre}
      </ScrollView>
      {uneColonne && <View style={[styles.barreFixe, { paddingBottom: Math.max(16, insets.bottom - 14) }]}>{barre}</View>}

      {cherche && (
        <RechercheAccueil
          plans={mesPlans}
          fonctions={fonctions}
          onPlan={(id, niveau) => ouvrirUnPlan(id, 'plan', niveau)}
          onClose={() => setCherche(false)}
        />
      )}
      <SupportSheet visible={question} fermer={() => setQuestion(false)} />
    </View>
  );
}

/**
 * UNE TUILE — une icône au trait dans son rond blanc, un nom dessous, centrés.
 * Elle s'enfonce d'un rien sous le doigt, au ressort. Pas de flèche « ↗ » :
 * quatre testeurs ont cru ouvrir un site.
 */
function Tuile({
  c,
  fond,
  hauteur,
  icone,
  titre,
  sous,
  label,
  aide,
  onPress,
  desactivee,
  neutre,
  eteinte,
  pastille = 0,
}: {
  c: Palette;
  fond: string;
  /** La hauteur MINIMALE : le texte peut la faire grandir. */
  hauteur: number;
  icone: CleIcone;
  titre: string;
  sous?: string;
  label: string;
  /** Ce que la synthèse vocale ajoute au nom. */
  aide?: string;
  onPress: () => void;
  desactivee?: boolean;
  /** Fond neutre, cernée, sans rond : la deuxième tuile du modèle. */
  neutre?: boolean;
  /** Indisponible sur cet appareil : neutre, lisible, un cadenas. */
  eteinte?: boolean;
  pastille?: number;
}) {
  const styles = getStyles(c);
  const appui = useRef(new Animated.Value(1)).current;
  const vers = (v: number) =>
    Animated.spring(appui, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  const rond = Math.round(hauteur * 0.4);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={sous ?? aide}
      accessibilityState={{ disabled: !!desactivee }}
      disabled={desactivee}
      style={styles.remplit}
      onPressIn={() => vers(0.96)}
      onPressOut={() => vers(1)}
      onPress={() => {
        haptic('leger');
        onPress();
      }}>
      <Animated.View
        style={[
          styles.tuile,
          { backgroundColor: fond, minHeight: hauteur, transform: [{ scale: appui }] },
          (neutre || eteinte) && styles.tuileCernee,
        ]}>
        <View
          testID={eteinte ? 'cadenas-scan' : undefined}
          style={[styles.tuileRond, { width: rond, height: rond, borderRadius: rond / 2 }, neutre && styles.tuileRondNu]}>
          <IconeAccueil quoi={icone} couleur={eteinte ? c.inkSoft : c.ink} taille={Math.round(rond * 0.63)} />
          {pastille > 0 && (
            <View style={styles.tuilePastille} testID="pastille-plans">
              <Text style={styles.pastilleMot}>{pastille > 9 ? '9+' : pastille}</Text>
            </View>
          )}
        </View>
        <Text style={[styles.tuileTitre, eteinte && styles.tuileTitreEteint]} numberOfLines={1} adjustsFontSizeToFit>
          {titre}
        </Text>
        {!!sous && <Text style={styles.tuileSous} numberOfLines={2}>{sous}</Text>}
      </Animated.View>
    </Pressable>
  );
}

const getStyles = themedStyles((c: Palette) => {
  // En sombre, la barre se détache du fond par une encre plus claire.
  const noir = estSombre(c) ? '#2A313C' : '#0B0D10';
  return StyleSheet.create({
    // Blanc, comme le modèle : les pastels y sont francs.
    container: { flex: 1, backgroundColor: estSombre(c) ? c.bg : '#FFFFFF' },
    page: { flexGrow: 1, paddingHorizontal: BORD },
    flex: { flex: 1 },
    entete: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 20 - BORD },
    // Le dessin n'occupe que les deux tiers de son bloc : son trait tombe à l'aplomb du titre.
    logo: { marginLeft: -Math.round(LOGO * 0.18) },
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
      backgroundColor: ROUGE_PASTILLE,
      borderWidth: 2,
      borderColor: c.bg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pastilleMot: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '700' },
    profilBloc: { padding: 2 },
    phrase: { color: c.ink, fontWeight: '600', paddingHorizontal: 20 - BORD },
    grille: { flexDirection: 'row', flexWrap: 'wrap', gap: ECART },
    grilleColonne: { flexDirection: 'column', flexWrap: 'nowrap' },
    // Deux par rangée : la base laisse passer l'écart, la croissance rend le reste.
    case: { flexBasis: '45%', flexGrow: 1 },
    caseEntiere: { alignSelf: 'stretch' },
    // Deux voisines gardent la même hauteur, même quand l'une a deux lignes.
    remplit: { flexGrow: 1 },
    tuile: { flexGrow: 1, borderRadius: 24, borderCurve: 'continuous', paddingVertical: 9, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
    tuileCernee: { borderWidth: 1, borderColor: c.lineStrong },
    tuileRond: { backgroundColor: estSombre(c) ? 'rgba(255,255,255,0.10)' : '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
    tuileRondNu: { backgroundColor: 'transparent' },
    tuilePastille: {
      position: 'absolute',
      top: -2,
      left: -8,
      minWidth: 21,
      height: 21,
      borderRadius: 10.5,
      paddingHorizontal: 5,
      backgroundColor: ROUGE_PASTILLE,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tuileTitre: { color: c.ink, fontSize: 19, lineHeight: 24, fontWeight: '600', letterSpacing: -0.4, marginTop: 9 },
    tuileTitreEteint: { color: c.inkSoft },
    tuileSous: { color: c.inkSoft, fontSize: 12.5, fontWeight: '500', textAlign: 'center' },
    champ: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 16,
      borderRadius: 30,
      borderWidth: 1,
      borderColor: c.lineStrong,
    },
    champMot: { flex: 1, color: c.inkSoft, fontSize: 16, letterSpacing: -0.2 },
    acces: { flexDirection: 'row', gap: ECART },
    accesBouton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 9,
      paddingHorizontal: 12,
      backgroundColor: estSombre(c) ? c.surfaceSunken : '#F3F4F6',
    },
    accesEtroit: { marginRight: -3 },
    accesMot: { color: c.ink, fontSize: 16, fontWeight: '600', letterSpacing: -0.3 },
    presse: { opacity: 0.8 },
    barreFixe: { paddingTop: 10, paddingHorizontal: BORD },
    barre: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20 - BORD },
    pilule: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, paddingRight: 22, backgroundColor: noir },
    piluleRond: { backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
    piluleTextes: { flex: 1, minWidth: 0 },
    piluleNom: { color: '#FFFFFF', fontSize: 16, fontWeight: '600', letterSpacing: -0.3 },
    piluleSous: { color: '#A9B0BA', fontSize: 13, marginTop: 1 },
    rondNoir: { backgroundColor: noir, alignItems: 'center', justifyContent: 'center' },
    erreur: {
      backgroundColor: estSombre(c) ? '#3A1517' : '#FDECEC',
      borderRadius: radius.md,
      padding: 14,
      marginTop: 14,
    },
    erreurTexte: { color: estSombre(c) ? '#F3A6A8' : '#A33A3E', fontSize: 13, lineHeight: 18 },
    erreurTitre: { fontWeight: '700', marginBottom: 2 },
  });
});
