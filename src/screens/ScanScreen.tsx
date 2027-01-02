import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { Text } from '../components/Texte';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RoomScan, RoomScanView, scanEvents } from 'react-native-room-scan';
import { themedStyles, useTheme, type Palette } from '../theme';
import { PLAFOND_TITRE } from '../components/EnTetePage';
import { consigneDuMur } from '../geometry/murDouteux';
import { useScanStore } from '../store/scanStore';
import { onRefait, useRoomScan } from '../native/useRoomScan';
import { ceQuOnRefait } from '../ui/refaire';
import { BoutonRond } from '../components/BoutonRond';
import { CroixFermer } from '../components/CroixFermer';
import { haptic } from '../ui/haptic';
import { ICONE_TORCHE } from '../ui/iconesOuvertures';
import { annoncer } from '../ui/annoncer';
import { CompteurVivant } from '../components/CompteurVivant';
import { ASSEMBLAGE_RATE, panne as expliquer } from '../ui/panne';
import { alerte } from '../ui/alerte';
import { alerteEnergie, type EtatEnergie } from '../ui/energie';
import { phraseInterruption } from '../ui/interruption';
import { nomDuNiveau } from '../geometry/floorplan';
import { Presse } from '../components/Presse';

/**
 * L'ASSEMBLAGE QUI NE FINIT PAS — au-delà, l'écran d'attente offre une
 * sortie. RoomPlan assemble en quelques secondes, StructureBuilder en
 * quelques dizaines pour un grand logement : une minute et demie sans
 * résultat, c'est une session qui ne rendra plus rien, et il fallait tuer
 * l'application pour en sortir.
 */
export const ASSEMBLAGE_TROP_LONG = 90000;
/**
 * MURS, PORTES, FENÊTRES ET MEUBLES, OU LES TROIS PREMIERS — la pastille tient
 * entre la croix et l'éclair, 136 points de moins que l'écran. À quatre nombres de
 * deux chiffres, elle passait SOUS les deux ronds jusqu'à 393 de large et les
 * touchait à 402. Les meubles
 * cèdent leur place, selon l'écran et non selon les nombres : un compteur qui
 * disparaîtrait en plein relevé ferait croire à une perte. Le plan les montre.
 */
export const quatreCompteurs = (largeur: number) => largeur >= 420;

/** Vote 72 : tant que l'iPhone cherche la pièce d'avant. */
export const VISEZ_LA_PORTE = 'Visez la porte de la pièce d’avant';

/** Le rappel de ce qu'on scanne s'efface seul : il se lit en entrant. */
export const DUREE_CONTEXTE = 4000;

/**
 * CE QU'ON SCANNE, DIT EN ENTRANT — l'écran est le même pour un logement
 * neuf, un étage et une pièce ajoutée. Pour la pièce, deux issues très
 * différentes : raccordée toute seule si l'iPhone se reconnaît dans la pièce
 * d'avant — il ne le sait pas encore, on ne le promet donc pas —, ou posée à
 * côté, à recaler à la main, quand il n'a plus les passages du plan (voir
 * `passagesDuPlanOuvert`). On le dit avant, pour qu'il n'y ait pas de surprise.
 * Rien pour un relevé neuf : il n'y a rien à rappeler. Quand on refait un
 * scan, ce qui compte est de savoir que l'ancien n'est pas perdu.
 */
export function contexteDuScan(st: {
  etageEnCours: number | null;
  complementEnCours: boolean;
  scanName?: string;
  passagesDuPlanOuvert: () => boolean;
}, enRefait = false): string | null {
  if (enRefait) {
    const genre = st.etageEnCours !== null ? 'etage' : st.complementEnCours ? 'complement' : 'neuf';
    return ceQuOnRefait({ genre, niveau: st.etageEnCours ?? 0 }).pastille;
  }
  if (st.etageEnCours !== null) {
    const nom = st.scanName?.trim();
    return nom ? `${nomDuNiveau(st.etageEnCours)} · ${nom}` : nomDuNiveau(st.etageEnCours);
  }
  if (st.complementEnCours) {
    return st.passagesDuPlanOuvert()
      ? 'Scannez la pièce à ajouter'
      : 'Pièce ajoutée · à placer ensuite sur le plan';
  }
  return null;
}

/**
 * Écran de scan. RoomPlan dessine lui-même ses guides ET la miniature 3D
 * temps réel en bas au centre — le HUD laisse cette zone libre : stats en
 * haut, commandes dans les coins inférieurs.
 */
export function ScanScreen() {
  const wallCount = useScanStore((s) => s.wallCount);
  const objectCount = useScanStore((s) => s.objectCount);
  const doorCount = useScanStore((s) => s.doorCount);
  const windowCount = useScanStore((s) => s.windowCount);
  const paused = useScanStore((s) => s.paused);
  /* Le scan s'est arrêté tout seul : la carte de pause dit pourquoi. */
  const interruption = useScanStore((s) => s.interruption);
  /* Ce que RoomPlan voit mal, tant qu'on peut encore y retourner. */
  const mursDouteux = useScanStore((s) => s.mursDouteux);
  const murDouteux = useScanStore((s) => s.murDouteux);
  const consigne = consigneDuMur(mursDouteux, murDouteux);
  /*
    LE MUR DOUTEUX SE DIT, UNE FOIS — VoiceOver n'entendait pas le bandeau
    (`accessibilityLiveRegion` est muet sur iOS). Le compte arrive deux fois
    par seconde : on n'annonce que le PASSAGE de « tout est franc » à « un
    mur à repasser », pas chaque mise à jour.
  */
  const consigneRef = useRef(consigne.texte);
  consigneRef.current = consigne.texte;
  const douteuxAvant = useRef(mursDouteux);
  useEffect(() => {
    const avant = douteuxAvant.current;
    douteuxAvant.current = mursDouteux;
    if (avant === 0 && mursDouteux > 0) annoncer(consigneRef.current);
  }, [mursDouteux]);
  /*
    LE MUR REPASSÉ SE FÊTE — on désignait un mur, il vient d'être bien vu :
    une vibration et « Mur validé » une seconde et demie. Repasser un mur
    doit se sentir, sinon on ne sait pas quand s'arrêter.
  */
  const murValideA = useScanStore((s) => s.murValideA);
  const [murValideVu, setMurValideVu] = useState(false);
  // Celui d'un scan précédent ne se refête pas à l'ouverture de l'écran.
  const murValideAvant = useRef(murValideA);
  useEffect(() => {
    if (!murValideA || murValideA === murValideAvant.current) return;
    haptic('succes');
    annoncer('Mur validé');
    setMurValideVu(true);
    const t = setTimeout(() => setMurValideVu(false), 1500);
    return () => clearTimeout(t);
  }, [murValideA]);
  /* Le mur qui manque : on le dit en terminant, pas pendant qu'on balaie. */
  const trouContour = useScanStore((s) => s.trouContour);
  const processing = useScanStore((s) => s.processing);
  /* Ce que le post-traitement a refusé de faire : il faut bien le dire. */
  const error = useScanStore((s) => s.error);
  /*
    LE SCAN EN PANNE NE LAISSE QUE SON PANNEAU. La session RoomPlan est tombée
    (le panneau « Le relevé n'a pas abouti » le dit) : « Terminer » sur une
    session close lançait un assemblage qui ne venait jamais, et la croix
    disparaissait avec lui — il fallait tuer l'application. Tant que le
    panneau est là, on quitte, ou l'on recommence si des murs ont été vus.
  */
  const enPanne = !!error && !processing;
  const { pause, resume, stop, cancel, recommencer } = useRoomScan();
  /*
    LES MARGES DE L'IPHONE, ET NON 58 POINTS ÉCRITS EN DUR. Sur les iPhone
    Pro récents (62 points de marge haute), la croix et la torche mordaient
    sur l'heure et la batterie ; sur un iPhone SE, elles flottaient trop bas.
    Les deux repères suivent le système, comme le reste de l'application ;
    avec les marges d'un iPhone à encoche ordinaire, tout reste en place.
  */
  const marges = useSafeAreaInsets();
  const largeur = useWindowDimensions().width;
  /*
    LA PLACE DE LA PHRASE D'APPLE — relevé du patron (30/12/2026) : « des textes
    touchent la barre du haut du compteur ». RoomPlan écrit ses consignes
    (« Éloignez-vous ») lui-même, de 40 à 88 points sous la marge haute, et rien
    ne permet de les déplacer. Nos boutons et le compteur tiennent au-dessus, nos
    messages commencent dessous.
  */
  const haut = Math.max(8, marges.top - 4);
  const sousLaConsigneApple = marges.top + 86;
  const bas = marges.bottom + 12;
  /*
    L'ASSEMBLAGE QUI S'ÉTERNISE OFFRE UNE SORTIE — voir `ASSEMBLAGE_TROP_LONG`.
    On n'arrête rien : s'il finit malgré tout, le plan s'ouvre ; si l'on
    quitte avant, son résultat tardif est ignoré (`stop` lit `scanning`).
  */
  const [assemblageLong, setAssemblageLong] = useState(false);
  useEffect(() => {
    if (!processing) {
      setAssemblageLong(false);
      return;
    }
    const t = setTimeout(() => setAssemblageLong(true), ASSEMBLAGE_TROP_LONG);
    return () => clearTimeout(t);
  }, [processing]);
  /*
    CE QUI REMPLACE LES BOUTONS SE DIT. L'attente, la pause et l'échec
    arrivent à la place de ce que VoiceOver était en train de lire, sans un
    mot : on restait devant une caméra muette. (La pause imposée par un appel
    s'annonce déjà, avec sa raison, dans `useRoomScan`.)
  */
  const annonceDeLEtat = processing
    ? assemblageLong
      ? 'C’est plus long que prévu. Vous pouvez attendre, ou quitter le scan.'
      : 'Votre plan arrive.'
    : enPanne
      ? `${expliquer('releve').titre}. ${wallCount > 0 ? ASSEMBLAGE_RATE : expliquer('releve', error).message}`
      : paused && !interruption
        ? 'Scan en pause. Revenez au même endroit et visez un mur déjà\u00A0scanné.'
        : null;
  useEffect(() => {
    annoncer(annonceDeLEtat);
  }, [annonceDeLEtat]);
  /*
    CE QU'ON SCANNE, RAPPELÉ EN ENTRANT — voir `contexteDuScan`. Lu une fois,
    à l'ouverture : l'étage et la pièce ajoutée sont décidés avant l'écran.
    La pastille tient quatre secondes : elle partait au premier mur trouvé,
    six dixièmes de seconde après l'entrée, et personne ne la lisait. Ce que
    l'iPhone demande s'écrit au-dessus d'elle, nos conseils dessous.
  */
  const [contexte] = useState(() => contexteDuScan(useScanStore.getState(), onRefait()));
  const [contexteVisible, setContexteVisible] = useState(true);
  /*
    L'IPHONE CHERCHE D'ABORD LA PIÈCE D'AVANT, neuf secondes au plus : ce qu'on
    balaie ne compte pas encore, et la personne est souvent déjà dans l'autre
    pièce. On dit quoi viser ; trouvée ou non, les compteurs s'allument et la
    phrase devient celle du scan (vote 72).
  */
  const cherche = useScanStore((s) => s.chercheLaPieceDAvant);
  useEffect(() => {
    if (!cherche) return;
    annoncer(VISEZ_LA_PORTE);
    // Si le téléphone ne disait plus rien, la phrase ne resterait pas.
    const t = setTimeout(() => useScanStore.setState({ chercheLaPieceDAvant: false }), 12000);
    return () => clearTimeout(t);
  }, [cherche]);
  useEffect(() => {
    if (!contexte || cherche) return;
    annoncer(contexte);
    const t = setTimeout(() => setContexteVisible(false), DUREE_CONTEXTE);
    return () => clearTimeout(t);
  }, [contexte, cherche]);
  /*
    UN APPEL EN PLEIN SCAN — revue « Agathe ». Rien ne réagissait au passage
    en arrière-plan : au retour, la session était tombée, et le relevé avec.
    Le scan se met en pause dès que l'app quitte le premier plan ; au retour,
    l'écran de pause propose de reprendre ou de terminer, et les passages
    sont gardés.

    SEULEMENT AU VRAI DÉPART EN ARRIÈRE-PLAN. iOS passe aussi par « inactive »
    pour le Centre de contrôle (la lampe !), les notifications, Face ID ou le
    début du geste vers le sélecteur d'apps — sans interrompre ARKit. Chaque
    fois, la session s'arrêtait, assemblait un passage et repartait sur un
    passage neuf, à recoller ensuite. On ne s'arrête plus qu'en quittant.
  */
  const pauseRef = useRef(pause);
  pauseRef.current = pause;
  useEffect(() => {
    const abonne = AppState.addEventListener('change', (etat) => {
      if (etat !== 'background') return;
      const s = useScanStore.getState();
      if (s.scanning && !s.paused && !s.processing) pauseRef.current();
    });
    return () => abonne.remove();
  }, []);
  const c = useTheme();
  const styles = getStyles(c);

  // Torche : éteinte en quittant l'écran.
  const [torch, setTorch] = useState(false);
  useEffect(() => {
    return () => {
      RoomScan.setTorch(false).catch(() => {});
    };
  }, []);
  /*
    LA TORCHE SUIT LA PAUSE — défaut signalé par l'agent testeur SCAN : en
    pause, la session s'arrête (iOS coupe alors la lampe, ou la laisse brûler
    pour rien sous iOS 17, qui garde ARKit chaud), et le bouton restait
    « allumé » ; à la reprise, il mentait. On l'éteint en pause, pour de bon
    et à l'écran, et on la rallume à la reprise si elle l'était avant.
  */
  const torcheAvantPause = useRef(false);
  const torcheRef = useRef(torch);
  torcheRef.current = torch;
  useEffect(() => {
    if (paused) {
      if (!torcheRef.current) return;
      torcheAvantPause.current = true;
      setTorch(false);
      RoomScan.setTorch(false).catch(() => {});
      return;
    }
    if (!torcheAvantPause.current) return;
    torcheAvantPause.current = false;
    setTorch(true);
    RoomScan.setTorch(true).catch(() => {});
  }, [paused]);
  /*
    LA TORCHE QUI S'ALLUME TOUTE SEULE, QUAND IL FAIT SOMBRE — le natif la
    décide (RoomPlan réclame de la lumière, ou l'image reste trop sombre) ;
    l'écran le montre : le bouton passe allumé, un mot le dit trois
    secondes. L'éteindre à la main, c'est l'éteindre pour de bon.
  */
  const [torcheAuto, setTorcheAuto] = useState(false);
  useEffect(() => {
    let minuteur: ReturnType<typeof setTimeout> | null = null;
    const abo = scanEvents.addListener('onTorche', (e: { on?: boolean; auto?: boolean }) => {
      setTorch(!!e.on);
      if (e.on && e.auto) {
        haptic('leger');
        annoncer('Peu de lumière, torche allumée');
        setTorcheAuto(true);
        if (minuteur) clearTimeout(minuteur);
        minuteur = setTimeout(() => setTorcheAuto(false), 3000);
      }
    });
    return () => {
      abo.remove();
      if (minuteur) clearTimeout(minuteur);
    };
  }, []);
  /*
    LA CHALEUR ET LA BATTERIE, DITES PENDANT LE SCAN — voir `alerteEnergie`.
    Le natif ne parle que quand l'état change (au plus toutes les dix
    secondes) ; la phrase reste tant que l'état dure, et VoiceOver l'entend
    une fois.
  */
  /*
    LA PIÈCE S'ALLUME, ET C'EST ELLE QUI VIBRE — sur iPhone, ce qui est reconnu
    brille à sa place, avec une touche légère. Le compteur vibrait déjà à chaque
    trouvaille : les deux ensemble bourdonneraient. Il reprend la main si
    l'habillage se retire (cadence trop basse), et ne l'a jamais perdue ailleurs.
  */
  const [pieceSAllume, setPieceSAllume] = useState(Platform.OS === 'ios');
  useEffect(() => {
    const abo = scanEvents.addListener('onHabillage', (e: { actif?: boolean }) => setPieceSAllume(!!e.actif));
    return () => abo.remove();
  }, []);
  const [energie, setEnergie] = useState<EtatEnergie | null>(null);
  const phraseEnergie = alerteEnergie(energie);
  useEffect(() => {
    const abo = scanEvents.addListener('onEnergie', (e: EtatEnergie) => {
      const phrase = alerteEnergie(e);
      setEnergie(phrase ? e : null);
      if (phrase) {
        haptic('alerte');
        annoncer(phrase);
      }
    });
    return () => abo.remove();
  }, []);
  /**
   * LA CROIX DEMANDE, quand il y a quelque chose à perdre.
   *
   * Elle est en haut à gauche, là où se pose l'index de la main qui tient
   * le téléphone : c'est le bouton qu'on frôle, pas celui qu'on cherche. Et
   * ce qu'il jette ne se rattrape pas — un relevé n'a pas d'annulation.
   *
   * Mais tant que rien n'est relevé, il ne demande rien : une confirmation
   * inutile est une confirmation qu'on apprend à balayer sans lire.
   */
  const abandonner = () => {
    if (wallCount === 0) {
      cancel();
      return;
    }
    alerte(
      'Abandonner ce relevé ?',
      onRefait()
        ? 'Vous retrouverez le plan d’avant, tel quel.'
        : `${wallCount} mur${wallCount > 1 ? 's' : ''} déjà relevé${
            wallCount > 1 ? 's' : ''
          } — rien ne sera enregistré.`,
      [
        { label: 'Continuer le scan' },
        { label: 'Abandonner', danger: true, onPress: cancel },
      ],
    );
  };
  /*
    TERMINER, SAUF SI UN MUR MANQUE — et on le dit à ce moment-là, pas
    pendant qu'on balaie : un voyant qui s'allume au milieu d'un relevé en
    cours se lit comme une faute, alors que les murs arrivent un par un.

    Une pièce dont un pan n'a pas été vu ressort OUVERTE : le plan la
    referme ensuite en ligne droite, à la main, et l'on ne sait plus ce
    qu'il y avait là. Le natif repère deux bouts de mur libres qui se font
    face (`trouDuContour`) ; dix secondes devant ce pan valent mieux qu'une
    retouche au bureau.
  */
  const terminer = () => {
    // Déjà en train d'assembler : un second appui ne relance rien (revue I5).
    if (useScanStore.getState().processing) return;
    if (wallCount < 3 || !(trouContour >= 0.3)) {
      stop();
      return;
    }
    const m =
      trouContour < 1
        ? `${Math.round(trouContour * 100)} cm`
        : `${trouContour.toFixed(1).replace('.', ',')} m`;
    alerte(
      'Il manque un mur',
      `Le contour n’est pas fermé : un pan d’environ ${m} n’a pas été vu. ` +
        'Balayez-le avant de terminer — sinon il faudra le refermer à la main sur le plan.',
      [
        { label: 'Continuer le scan' },
        { label: 'Terminer quand même', onPress: stop },
      ],
    );
  };
  /*
    LA SESSION QUI REPART ÉTEINT LA LAMPE : le bouton ne doit pas rester
    « allumé », ni la reprise d'une pause d'avant la rallumer.
  */
  const relancer = async () => {
    torcheAvantPause.current = false;
    if (torch) {
      setTorch(false);
      RoomScan.setTorch(false).catch(() => {});
    }
    await recommencer();
  };
  const toggleTorch = () => {
    const next = !torch;
    setTorch(next);
    RoomScan.setTorch(next).catch(() => {});
  };

  // Le dernier booléen : une ouverture, dont la trouvaille vibre plus franc.
  // « Meubles », comme sur le plan : un même mot d'un écran à l'autre.
  const stats: [string, number, boolean][] = [
    ['Murs', wallCount, false],
    ['Portes', doorCount, true],
    ['Fenêtres', windowCount, true],
    ...(quatreCompteurs(largeur) ? ([['Meubles', objectCount, false]] as [string, number, boolean][]) : []),
  ];
  /** Ce qu'on vient de relever, pour l'attente : « 6 murs, 2 portes, 1 fenêtre ». */
  const vus = ([[wallCount, 'mur'], [doorCount, 'porte'], [windowCount, 'fenêtre']] as [number, string][])
    .filter(([n]) => n > 0)
    .map(([n, mot]) => `${n} ${mot}${n > 1 ? 's' : ''}`)
    .join(', ');

  return (
    <View style={styles.container}>
      {/* La vue AR native se rend elle-même à 60 FPS ; l'UI RN flotte au-dessus. */}
      <RoomScanView style={StyleSheet.absoluteFill} />

      {/*
        LA CROIX ET LA TORCHE S'EFFACENT PENDANT L'ASSEMBLAGE.

        Elles portent un `zIndex` et flottaient donc AU-DESSUS du voile
        d'assemblage, qui n'en a pas : on pouvait abandonner un relevé
        pendant que RoomPlan le calculait. Le résultat arrivait quand même
        quelques secondes plus tard, et ouvrait le plan qu'on venait de
        jeter. Il n'y a rien à faire pendant ces secondes-là : on retire ce
        qui peut être frôlé.
      */}
      {!processing && (
        <CroixFermer
          lieu="image"
          nom="Arrêter le scan"
          style={[styles.cancelButton, { top: haut }]}
          onFermer={abandonner}
        />
      )}

      {/* Torche : le même rond que la croix, avec un éclair. */}
      <BoutonRond
        lieu="image"
        allume={torch}
        style={[styles.torchButton, { top: haut }, processing && styles.cacheEnAssemblage]}
        accessibilityLabel={torch ? 'Éteindre la torche' : 'Allumer la torche'}
        onPress={toggleTorch}>
        <Svg width={24} height={24} viewBox="0 0 24 24">
          {/* Le rond jaune dit déjà qu'elle brûle. */}
          <Path d={ICONE_TORCHE} fill={torch ? '#0B0D12' : '#F4F6FA'} fillRule="evenodd" />
        </Svg>
      </BoutonRond>

      {/* RoomPlan affiche déjà ses propres instructions : pas de doublon. */}
      <View style={[styles.topHud, { top: haut }]} pointerEvents="none">
        {/* Pâles tant que le scan n'a pas commencé : rien ne se compte encore. */}
        <View style={[styles.statsPill, cherche && styles.pasEncore]}>
          {/* Chaque trouvaille saute et vibre : voir `CompteurVivant`. */}
          {stats.map(([label, n, ouverture], i) => (
            <CompteurVivant
              key={i}
              valeur={n}
              // « 1 porte », « 0 porte » : le pluriel commence à deux.
              libelle={(n < 2 ? label.slice(0, -1) : label).toLowerCase()}
              ouverture={ouverture}
              actif={!paused && !processing}
              vibre={!pieceSAllume}
              style={[styles.stat, i > 0 && styles.statBorder]}
              styleValeur={styles.statValue}
              styleLibelle={styles.statLabel}
            />
          ))}
        </View>
      </View>
      {/*
        LES BANDEAUX, SOUS LES COMPTEURS, ET SUR TOUTE LA LARGEUR — la pose
        d'appareils a quitté le scan (demande du patron : « on essaye
        d'alléger l'application ») : plus de colonne à contourner, le
        conseil se lit d'un coup, centré sous ce qu'il commente.
      */}
      <View testID="bandeaux" style={[styles.bandeaux, { top: sousLaConsigneApple }]} pointerEvents="none">
        {/* La pause a sa carte, au centre : voir plus bas. */}
        {cherche && !paused && !processing && !enPanne && (
          <View testID="visez-la-porte" style={[styles.instructionPill, styles.viserPill]} accessibilityLiveRegion="polite">
            <Text style={[styles.instructionText, styles.viserText]} maxFontSizeMultiplier={PLAFOND_TITRE}>
              {VISEZ_LA_PORTE}
            </Text>
          </View>
        )}
        {!cherche && !paused && !enPanne && !!contexte && contexteVisible && (
          <View style={[styles.instructionPill, styles.contextePill]} accessibilityLiveRegion="polite">
            {/* Texte grossi : deux lignes, jamais au-delà des bords. */}
            <Text style={[styles.instructionText, styles.contexteText]} numberOfLines={2} maxFontSizeMultiplier={PLAFOND_TITRE}>
              {contexte}
            </Text>
          </View>
        )}
        {!paused && torcheAuto && (
          <View style={[styles.instructionPill, styles.torchePill]} accessibilityLiveRegion="polite">
            <Text style={styles.instructionText}>Peu de lumière — torche allumée</Text>
          </View>
        )}
        {/* La chaleur et la batterie, pendant qu'il est temps de terminer : voir `alerteEnergie`. */}
        {!!phraseEnergie && (
          <View testID="alerte-energie" style={[styles.instructionPill, styles.energiePill]} accessibilityLiveRegion="polite">
            <Text style={styles.instructionText} numberOfLines={2}>
              {phraseEnergie}
            </Text>
          </View>
        )}
        {/*
          CE QUE LE RELEVÉ VOIT MAL, PENDANT QU'ON PEUT ENCORE Y RETOURNER.

          RoomPlan accorde une confiance à chaque surface et nous la donne
          deux fois par seconde ; l'app n'en gardait que le nombre de murs.
          C'est pourtant là que tout se joue : un mur douteux se repasse en
          dix secondes tant qu'on est dans la pièce, et coûte une demi-heure
          de retouches une fois rentré — trous à combler, linteaux à
          remonter, pièces qui ne se referment pas.

          Un compte, pas une liste : on ne lit pas un inventaire en
          balayant une pièce. Et rien du tout quand tout est franc — un
          voyant qui s'allume toujours n'avertit plus de rien.
        */}
        {!paused && murValideVu && (
          <View style={[styles.instructionPill, styles.validePill]} accessibilityLiveRegion="polite">
            <Text style={styles.instructionText}>Mur validé ✓</Text>
          </View>
        )}
        {!paused && !murValideVu && mursDouteux > 0 && (
          <View style={[styles.instructionPill, styles.douteuxPill]} accessibilityLiveRegion="polite">
            {/* LEQUEL, ET OÙ SE TOURNER — la flèche suit le mur désigné. */}
            {consigne.fleche !== null ? (
              <View style={[styles.fleche, { transform: [{ rotate: `${Math.round(consigne.fleche)}deg` }] }]}>
                <Svg width={16} height={16} viewBox="0 0 24 24">
                  <Path d="M12 3 L19 12 h-4.5 v9 h-5 v-9 H5 Z" fill={c.scanInk} />
                </Svg>
              </View>
            ) : (
              <View style={styles.instructionDot} />
            )}
            <Text style={styles.instructionText} numberOfLines={2}>
              {consigne.texte}
            </Text>
            {consigne.reste > 0 && <Text style={styles.resteBadge}>{`+${consigne.reste}`}</Text>}
          </View>
        )}
      </View>

      {/* Coins inférieurs uniquement : le centre-bas appartient à la
          miniature 3D live de RoomPlan. En panne, rien : voir `enPanne`. En
          pause non plus : la carte porte « Reprendre » et « Terminer », les
          redire en bas faisait deux fois chaque bouton. */}
      {!enPanne && !paused && (
        <View style={[styles.bottomHud, { bottom: bas }]} pointerEvents="box-none">
          <Presse
            style={styles.pauseButton}
            accessibilityRole="button"
            accessibilityLabel="Mettre en pause"
            onPress={pause}>
            {/* Icône dessinée : même hauteur (18) que l'éclair et la croix. */}
            <Svg width={18} height={18} viewBox="0 0 24 24">
              <Path d="M8.5 5 v14" stroke="#F4F6FA" strokeWidth={4} strokeLinecap="round" />
              <Path d="M15.5 5 v14" stroke="#F4F6FA" strokeWidth={4} strokeLinecap="round" />
            </Svg>
          </Presse>
          {/* Pendant l'assemblage, « Terminer » s'efface et ne répond plus. */}
          <Presse
            style={[styles.stopButton, processing && styles.cacheEnAssemblage]}
            accessibilityRole="button"
            accessibilityLabel="Terminer"
            accessibilityState={{ disabled: processing }}
            disabled={processing}
            onPress={terminer}>
            <Svg width={24} height={24} viewBox="0 0 24 24">
              <Path d="M5 12.5 L10 17.5 L19 7" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
            {/* Comme le compteur : agrandi, il rejoindrait la maquette d'Apple. */}
            <Text style={styles.stopText} maxFontSizeMultiplier={1}>Terminer</Text>
          </Presse>
        </View>
      )}

      {/*
        LA PAUSE EXPLIQUE COMMENT REPRENDRE. Une pastille ambre « Scan en
        pause » ne disait pas l'essentiel : au retour d'un appel, il faut
        revenir où l'on était et viser un mur déjà relevé, pour que l'iPhone
        s'y recale — c'est ce qui décide si le passage suivant se raccorde.
        Elle porte seule « Reprendre » et « Terminer ».
      */}
      {paused && !processing && !enPanne && (
        <View style={styles.pausePanneau}>
          <Text style={styles.panneTitre}>{interruption ? 'Scan interrompu' : 'Scan en pause'}</Text>
          <Text style={styles.panneTexte}>
            {interruption
              ? phraseInterruption(interruption)
              : 'Revenez au même endroit et visez un mur déjà\u00A0scanné.'}
          </Text>
          <Presse
            style={styles.repriseBouton}
            accessibilityRole="button"
            accessibilityLabel="Reprendre"
            onPress={resume}>
            <Text style={styles.repriseTexte}>Reprendre</Text>
          </Presse>
          <Presse
            accessibilityRole="button"
            accessibilityLabel="Terminer le scan"
            hitSlop={10}
            onPress={terminer}>
            <Text style={styles.pauseLien}>Terminer</Text>
          </Presse>
        </View>
      )}

      {/*
        UNE FIN DE SCAN QUI ÉCHOUE SE DIT ICI.

        Le post-traitement de RoomPlan échoue parfois — c'est le cas connu,
        « aucun mur détecté ». Le magasin retenait bien le message, mais
        SEUL l'écran d'accueil l'affiche : on restait donc devant une caméra
        morte, sans un mot, à réappuyer sur « Terminer » sur une session
        déjà close. L'application paraissait plantée alors qu'elle avait
        parfaitement compris.

        Le message se dit là où l'on est, et la sortie est à côté.
      */}
      {enPanne && (
        <View style={styles.pannePanneau}>
          {/*
            LE MÊME TEXTE QUE PARTOUT AILLEURS. Ce panneau disait déjà la
            bonne chose — c'est ici que le ton juste avait été trouvé — et il
            l'écrivait en dur, pour lui seul. Il le prend maintenant à la
            source commune : une consigne qui ne vit qu'à un endroit ne peut
            pas se contredire ailleurs.
          */}
          <Text style={styles.panneTitre} maxFontSizeMultiplier={PLAFOND_TITRE}>{expliquer('releve').titre}</Text>
          <Text style={styles.panneTexte}>
            {wallCount > 0 ? ASSEMBLAGE_RATE : expliquer('releve', error).message}
          </Text>
          {/* Des murs ont été vus : le geste de scanner est bon, on propose de le refaire. */}
          {wallCount > 0 ? (
            <View style={styles.panneBoutons}>
              <Presse
                style={[styles.panneBouton, styles.panneBoutonDiscret]}
                accessibilityRole="button"
                accessibilityLabel="Quitter le scan"
                onPress={cancel}>
                <Text style={[styles.panneBoutonTexte, styles.panneBoutonTexteDiscret]}>Quitter</Text>
              </Presse>
              <Presse
                style={styles.panneBouton}
                accessibilityRole="button"
                accessibilityLabel="Recommencer"
                onPress={relancer}>
                <Text style={styles.panneBoutonTexte}>Recommencer</Text>
              </Presse>
            </View>
          ) : (
            <Presse
              style={styles.panneBouton}
              accessibilityRole="button"
              accessibilityLabel="Quitter le scan"
              onPress={cancel}>
              <Text style={styles.panneBoutonTexte}>Quitter le scan</Text>
            </Presse>
          )}
        </View>
      )}

      {processing && (
        <View style={styles.processing}>
          <ActivityIndicator size="large" color="#FFFFFF" />
          <Text style={styles.processingTitle}>Votre plan arrive…</Text>
          {!!vus && <Text style={styles.processingText}>{vus}</Text>}
          {assemblageLong && (
            <>
              <Text style={styles.processingText}>
                C’est plus long que prévu. Vous pouvez encore attendre, ou
                quitter le scan.
              </Text>
              <Presse
                style={styles.panneBouton}
                accessibilityRole="button"
                accessibilityLabel="Quitter le scan"
                onPress={cancel}>
                <Text style={styles.panneBoutonTexte}>Quitter le scan</Text>
              </Presse>
            </>
          )}
        </View>
      )}
    </View>
  );
}

const getStyles = themedStyles((c: Palette) => StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  /* Le panneau d'échec : au milieu, lisible sur la caméra, avec sa sortie. */
  pannePanneau: {
    position: 'absolute',
    left: 24,
    right: 24,
    top: '38%',
    zIndex: 5,
    backgroundColor: 'rgba(11,13,18,0.92)',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  panneTitre: { color: '#F4F6FA', fontSize: 17, fontWeight: '700', textAlign: 'center' },
  panneTexte: {
    color: '#C6CDD8',
    fontSize: 14,
    lineHeight: 19,
    textAlign: 'center',
  },
  panneBouton: {
    marginTop: 8,
    paddingVertical: 12.5,
    minHeight: 44,
    paddingHorizontal: 22,
    borderRadius: 12,
    backgroundColor: '#F4F6FA',
  },
  // En très grands caractères, ils passent l'un sous l'autre au lieu de déborder :
  // à l'envers, « Recommencer » reste au-dessus de « Quitter ».
  panneBoutons: { flexDirection: 'row', flexWrap: 'wrap-reverse', justifyContent: 'center', gap: 10 },
  panneBoutonDiscret: { backgroundColor: 'rgba(244,246,250,0.14)' },
  panneBoutonTexteDiscret: { color: '#F4F6FA' },
  panneBoutonTexte: { color: '#0B0D12', fontSize: 15, fontWeight: '700' },
  /* La carte de pause : même allure que le panneau d'échec, au même endroit. */
  pausePanneau: {
    position: 'absolute',
    left: 24,
    right: 24,
    top: '34%',
    zIndex: 4,
    backgroundColor: 'rgba(11,13,18,0.9)',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  repriseBouton: {
    marginTop: 8,
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingVertical: 15,
    borderRadius: 14,
    backgroundColor: c.blue,
  },
  repriseTexte: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  pauseLien: {
    color: '#C6CDD8',
    fontSize: 15,
    fontWeight: '600',
    textDecorationLine: 'underline',
    paddingVertical: 6,
  },
  cancelButton: {
    position: 'absolute',
    top: 58,
    left: 16,
    zIndex: 2,
  },
  torchButton: {
    position: 'absolute',
    top: 58,
    right: 16,
    zIndex: 2,
  },
  /* Sous le voile d'assemblage : plus rien à toucher. */
  cacheEnAssemblage: { opacity: 0, zIndex: 0 },
  topHud: {
    position: 'absolute',
    top: 58,
    left: 64,
    right: 64,
    // La hauteur des deux ronds : le compteur se centre entre eux.
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsPill: {
    flexDirection: 'row',
    backgroundColor: c.scanPill,
    borderRadius: 14,
    paddingVertical: 5,
    paddingHorizontal: 4,
  },
  // Une seule ligne, « 6 murs » : sur deux, il descendait sur la consigne d'Apple.
  stat: { flexDirection: 'row', alignItems: 'baseline', gap: 2, paddingHorizontal: 5 },
  statBorder: { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.14)' },
  statValue: { color: c.scanInk, fontSize: 15, lineHeight: 18, fontWeight: '700' },
  /* Revue « Paul » : 9 pt à 62 % sur la caméra, illisible pour un presbyte. */
  statLabel: {
    color: 'rgba(244,246,250,0.85)',
    fontSize: 11,
    lineHeight: 18,
    fontWeight: '600',
  },
  instructionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: c.scanPillSoft,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginTop: 10,
  },
  /* Le rappel de ce qu'on scanne : discret, ce n'est ni une alerte ni une fête. */
  contextePill: { backgroundColor: c.scanPill, maxWidth: '92%' },
  contexteText: { flexShrink: 1, textAlign: 'center' },
  /* Ce qu'il faut faire, tout de suite : plus grand que les rappels. */
  viserPill: { backgroundColor: c.scanPill, maxWidth: '96%', borderRadius: 22, paddingHorizontal: 18, paddingVertical: 12 },
  viserText: { fontSize: 17, lineHeight: 22, textAlign: 'center' },
  pasEncore: { opacity: 0.35 },
  /* Ambre comme la pause : c'est un avertissement, pas une faute. */
  douteuxPill: { backgroundColor: 'rgba(232,161,59,0.9)' },
  torchePill: { backgroundColor: 'rgba(31,91,255,0.9)' },
  // Orange : ce n'est pas une faute du relevé, c'est le téléphone qui prévient.
  energiePill: { backgroundColor: 'rgba(230,120,20,0.94)' },
  instructionDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: c.blue,
    marginRight: 8,
  },
  instructionText: { color: c.scanInk, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  /* Sous la phrase d'Apple : le `top` suit les marges, voir l'écran. */
  bandeaux: { position: 'absolute', top: 112, left: 16, right: 16, alignItems: 'center' },
  validePill: { backgroundColor: 'rgba(29,185,84,0.92)' },
  fleche: { marginRight: 8 },
  resteBadge: {
    marginLeft: 8,
    color: c.scanInk,
    fontSize: 12,
    fontWeight: '800',
    backgroundColor: 'rgba(0,0,0,0.18)',
    borderRadius: 9,
    paddingHorizontal: 6,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  bottomHud: {
    position: 'absolute',
    bottom: 46,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  pauseButton: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: c.scanPill,
    // Le bord clair de la croix et de la torche (voir `BoutonRond`).
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pauseIcon: { color: c.scanInk, fontSize: 16, fontWeight: '700' },
  stopButton: {
    backgroundColor: c.blue,
    borderRadius: 20,
    /*
      ÉTROIT, LE MOT SOUS LA COCHE — la maquette qu'Apple dessine en bas touchait
      encore ce bouton (relevé du patron, 31/12/2026). Mesurée sur son écran de
      393 points, elle va de 137 à 285 et tourne avec le téléphone : jusqu'à 294.
      Rien ne permet de la déplacer ; ce bouton commence à 305.
    */
    width: 72,
    height: 62,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    shadowColor: c.blue,
    shadowOpacity: 0.5,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  stopText: { color: '#FFFFFF', fontSize: 14, lineHeight: 17, fontWeight: '700' },
  processing: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(8,10,14,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  processingTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 18,
  },
  processingText: {
    color: 'rgba(244,246,250,0.65)',
    fontSize: 14,
    marginTop: 6,
    textAlign: 'center',
  },
}));
