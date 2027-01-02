import {
  NativeEventEmitter,
  NativeModules,
  Platform,
  requireNativeComponent,
  UIManager,
  type ViewProps,
} from 'react-native';

/**
 * Grille de couleurs relevée sur une surface pendant le scan.
 * `texels` est ordonné ligne par ligne : ligne 0 = HAUT du mur,
 * colonne 0 = extrémité A. Couleurs au format `#RRGGBB`.
 */
/** Le volume relevé au LiDAR : le sol, et la hauteur sous plafond par carreau. */
export interface VolumeReleve {
  sol: number;
  pas: number;
  minX: number;
  minZ: number;
  cols: number;
  rows: number;
  /** Centimètres au-dessus du sol ; 0 : pas vu. */
  plafond: number[];
}

export interface SurfaceTexture {
  cols: number;
  rows: number;
  texels: string[];
  /**
   * Ce que vaut chaque case d'un mur, dans l'ordre de `texels` : 0 jamais vue
   * (sa teinte est celle du mur entier), 1 le mur, 2 dans une baie, 3 devant le
   * mur (un rideau). Absent des relevés d'avant.
   */
  cases?: number[];
}

/**
 * Couleurs du sol : même grille, mais projetée sur l'emprise au sol
 * indiquée (repère monde, mètres). Ligne 0 = minZ, colonne 0 = minX.
 */
export interface FloorTexture extends SurfaceTexture {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

/** Surface détectée (mur, porte, fenêtre, ouverture). */
export interface SurfaceData {
  id: string;
  type: 'wall' | 'door' | 'window' | 'opening';
  /** Longueur en mètres. */
  length: number;
  /** Hauteur en mètres. */
  height: number;
  confidence?: string;
  /** iOS 17 : le mur qui porte cette porte ou cette fenêtre (son `id`). */
  parentId?: string;
  /** iOS 17 : les bords réellement vus (`top`, `bottom`, `left`, `right`). */
  completedEdges?: string[];
  /** iOS 17 : l'étage. */
  story?: number;
  /** Catégorie RoomPlan brute, ex. `door(isOpen: true)`. */
  category?: string;
  /** iOS uniquement : matrice 4x4 colonne-major (16 floats). */
  transform?: number[];
  /** Android uniquement : extrémités au sol, en mètres. */
  ax?: number;
  az?: number;
  bx?: number;
  bz?: number;
  /** Couleur moyenne relevée par la caméra (#RRGGBB), si captée. */
  color?: string;
  /** Détail des couleurs de la face intérieure, si captée. */
  texture?: SurfaceTexture;
}

/** Objet détecté (iOS/RoomPlan uniquement). */
export interface ObjectData {
  /**
   * LE DESSUS ET LES CÔTÉS, CHACUN SA COULEUR (#RRGGBB) — le plateau d'une
   * table n'a pas la couleur de son piètement. Relevés au scan.
   */
  couleurs?: { dessus?: string; cotes?: string };
  id: string;
  category: string;
  width: number;
  height: number;
  depth: number;
  confidence?: string;
  transform: number[];
  /** Couleur moyenne relevée par la caméra (#RRGGBB), si captée. */
  color?: string;
  /** Pièce d'appartenance, estampillée côté JS après le scan. */
  roomId?: string;
  /**
   * LA RÉFÉRENCE DU CATALOGUE, pour un meuble posé à la main : c'est elle
   * qui spécialise la silhouette 3D (un KALLAX est une grille de casiers,
   * pas une boîte). Absente des meubles relevés au scan.
   */
  modele?: string;
  /**
   * CE QUE L'APP A RECONNU dans un meuble relevé, d'après sa pièce et ses
   * voisins : une clé de `NOMS_DEVINES`, ou `''` quand elle doute. Décidé UNE
   * fois, à la fin du scan ou à la première ouverture (`deciderLesMeubles`) :
   * son nom et son dessin en viennent, et ne changent plus tout seuls.
   */
  devine?: string;
  /** La matière dominante (bois, tissu, blanc…) : elle habille la 3D. */
  matiere?: string;
  /** Le nom donné à un meuble sur mesure (aucune entrée du catalogue ne le porte). */
  nom?: string;
  /**
   * LA TEINTE CHOISIE pour ce meuble (#RRGGBB, voir `ui/habillage`) : elle
   * passe devant la matière et la couleur relevée. Absente : d'origine.
   */
  teinte?: string;
  /**
   * LA TEINTE QU'UNE AMBIANCE LUI DONNE, sous celle que la personne choisit
   * (voir `geometry/ambiances`). `null` : la personne lui a rendu sa couleur
   * d'origine, aucune ambiance n'y touche plus.
   */
  accord?: { teinte: string; accent?: string; second?: string; bois?: string } | null;
  /** L'empreinte d'un meuble posé par une idée : tant qu'il lui ressemble, une autre idée le remplace (voir `geometry/pieceAVivre`). */
  idee?: string;
  /**
   * TAILLE DE RÉFÉRENCE, quand le meuble s'est ajusté à un recoin.
   *
   * Un meuble posé dans une niche plus étroite que lui s'y adapte au lieu
   * d'être éjecté (voir `fitInNook`). Il faut donc se souvenir de ce qu'il
   * mesurait AVANT, sinon il resterait rabougri une fois ressorti. Ces deux
   * cotes sont la vérité du relevé ; `width` et `depth` sont ce qu'on
   * dessine ici et maintenant.
   */
  baseWidth?: number;
  baseDepth?: number;
  /**
   * L'APP A CHOISI SON CAP, et peut encore le tourner dos au mur qu'on lui
   * fait toucher. Posé avec un meuble du catalogue, retiré dès qu'on le tourne
   * à la main : absent (relevé au scan, vieux dossier), son cap ne se touche pas.
   */
  capAuto?: boolean;
  /**
   * CE QUE ROOMPLAN PRÉCISE DU MEUBLE (iOS 17) : « SofaType:lShaped »,
   * « ChairType:stool », « TableShapeType:circularElliptic »,
   * « StorageType:shelf »… Le modèle 3D s'en sert pour choisir sa forme.
   */
  attributes?: string[];
  /** LE DESSUS D'UN MEUBLE BAS, case par case. Lu à la fin du scan, jamais gardé au plan (voir `geometry/cuisineRelevee`). */
  plateau?: PlateauLu;
  /** Où finit vraiment la façade d'un meuble haut, en mètres sous son dessus. Lue devant le mur (`geometry/facades`), jamais gardée. */
  facade?: number;
  /** Une hotte vue au-dessus de ce meuble bas : de `u0` à `u1` sur sa largeur (x local, m). Même lecture. */
  hotte?: { u0: number; u1: number };
}

/**
 * LE DESSUS D'UN MEUBLE BAS, vu par l'iPhone (`RoomScanDessus.swift`). Ligne par
 * ligne, de la façade au mur ; de gauche à droite sur sa largeur (x local).
 */
export interface PlateauLu {
  cols: number;
  rows: number;
  /** La clarté de chaque case, 0 à 255 ; −1 : pas assez vue. */
  clarte: number[];
  /** Part des vues (%) où la surface est plus basse que le plan : la cuve d'un évier. */
  creux?: number[];
  /** Part des vues (%) où le LiDAR n'était sûr de rien. Pour le diagnostic : rien ne s'en décide encore. */
  muets?: number[];
}

/** Relevé colorimétrique du sol de la pièce. */
export interface FloorData {
  color: string;
  texture?: FloorTexture;
  /**
   * L'ORTHOPHOTO DU SOL — le sol vu d'en haut, en vraie image, et le
   * rectangle du monde qu'elle couvre (voir `RoomScanOrtho.swift`).
   */
  ortho?: { path: string; minX: number; minZ: number; maxX: number; maxZ: number; y?: number; couverture?: number };
}

/**
 * L'ACCÈS À LA PHOTOTHÈQUE, tel que le natif le rend.
 *
 * - `complet` : les photos de repérage vont dans l'album « EchoPlan » ;
 * - `limite` : elles vont dans la pellicule, et l'app ne relit que celles
 *   qu'elle a créées (pas d'album : iOS ne le permet pas dans ce mode) ;
 * - `refuse` : elles restent dans l'app, et partent avec elle ;
 * - `indetermine` : la question n'a pas encore été posée.
 *
 * Même liste que dans `src/ui/photos.ts`, qui ne peut pas importer ce module.
 */
export type AccesPhotos = 'complet' | 'limite' | 'refuse' | 'indetermine';

/** Ce que rend une photo de repérage (voir `RoomScan.takePhoto`). */
export interface PriseDePhoto {
  /** Le fichier de cache, dans les Documents de l'app. */
  path: string;
  /** L'identifiant durable dans la photothèque, quand elle l'a reçue. */
  asset?: string;
  /** L'état de l'accès aux Photos après la prise. */
  acces?: AccesPhotos;
}

export interface ScanUpdate {
  wallCount: number;
  objectCount: number;
  doorCount: number;
  windowCount: number;
  /** Les murs que RoomPlan voit mal (confiance basse ou moyenne), comptés en natif. */
  mursDouteux?: number;
  /**
   * LE PLUS PROCHE DES MURS MAL VUS, vu du téléphone : de quel côté, à
   * quelle distance (m), et sa longueur (m) — de quoi le retrouver.
   */
  murDouteux?: {
    cote: 'gauche' | 'droite' | 'devant' | 'derriere';
    distance: number;
    longueur: number;
    /** À plat, vu du téléphone : 0 devant, +90 à droite, ±180 derrière (degrés). */
    angle?: number;
  };
  /** Le mur qu'on désignait vient d'être bien vu. */
  murValide?: boolean;
  /**
   * Le plus grand trou du contour (m) : deux bouts de mur libres qui se font
   * face — presque toujours un mur qui n'a pas été balayé. Zéro : fermé.
   */
  trouContour?: number;
  /** Un natif ancien envoyait les surfaces entières : on sait encore les lire. */
  surfaces?: SurfaceData[];
}

/**
 * CE QUE LE SCAN A COÛTÉ. `batterie` en points de pour cent (absent quand iOS
 * ne donne pas le niveau — simulateur) ; `thermique` : frais, tiède, chaud,
 * brûlant.
 */
export interface EnergieDuScan {
  secondes: number;
  batterie?: number;
  thermique?: string;
}

/** Ce qu'une matière du LiDAR (maillage, profondeur) a vu des murs, en carreaux de 10 cm. */
export interface MatiereLue {
  points: number;
  /** Carreaux assez vus pour être lus. */
  vus: number;
  /** Carreaux de 6 à 20 cm devant leur mur, dont ceux juste au-dessus d'une baie. */
  relief: number;
  dessusDesBaies: number;
  /** Écart d'un mur plat à lui-même, et au mur de RoomPlan (mm). */
  bruit: number;
  decalage: number;
}

/** Une part d'un mur, de 0 à 1, depuis le coin HAUT GAUCHE de sa photo (y descend). */
export interface PartDuMur {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** De quoi savoir si une photo de mur est montrable. Un champ absent : non mesuré. */
export interface JugementDePhoto {
  /** Le plus grand rectangle du mur entièrement dans l'image ; hors de lui, un gris neutre peut-être. */
  vu?: PartDuMur;
  /** Clarté moyenne du mur, de 0 (noir) à 1. */
  lumiere?: number;
  /** Filé, en pixels de la photo (1280 de large). */
  file?: number;
}

/** Le relief, de son départ à « Terminer ». Tous les temps en dixièmes de seconde. */
export interface FilDuRelief {
  /** Le mot exact : `lu`, ou pourquoi il ne l'est pas. */
  raison: string;
  /** Combien de fois RoomPlan a dit « je pars ». */
  departs: number;
  /** Combien de fois il a remis sa configuration par-dessus la nôtre. */
  pertes: number;
  duree: number;
  /** Première fois : image, suivi, configuration, demande, prise, repris, ancre, plan, profondeurAvant, profondeurApres. */
  temps: Record<string, number>;
  /** Le temps laissé au maillage, demandé et suivi bon. */
  laisse?: number;
  ancresFin: number;
  imageFin: boolean;
  /** Le nom de la configuration de RoomPlan, et ce qu'elle demandait AVANT notre geste. */
  sorte?: string;
  avant?: { relief: number; profondeur: boolean; carte: boolean };
}

/**
 * CE QUE LE SCAN DIT DE LUI-MÊME — des nombres et des mots, jamais de
 * géométrie. Ils répondent, sur un vrai iPhone, à ce qu'on ne peut que
 * supposer ici : le relief est-il allumé, par qui, que coûte-t-il, et quelle
 * matière voit les coffres (voir `RoomScanRelief.swift`).
 */
/**
 * CE QU'ARKIT A FAIT APRÈS UN APPEL OU UNE PAUSE, et comment les passages se sont
 * réunis : ce qu'aucun essai ne dit sans iPhone (natif : `FilDuRetour`, `Reperes.accord`).
 */
export interface ReprisesDuScan {
  interrompu?: boolean;
  /** Ce qu'a rendu l'iPhone : gardé, refusé, ou écarté pour ce défaut. */
  reunion?: 'gardee' | 'refusee' | 'travers' | 'biais' | 'recouvre' | 'origines' | 'etage';
  /** Chaque passage face au précédent : mètres de mur commun, part en travers (%), ouvertures. */
  passages?: {
    coupe: boolean;
    commun: number;
    travers: number;
    memes: number;
    contraires: number;
    /** La porte vue des deux côtés (cm) : de combien elle a glissé le long du mur, et l'écart de ses deux faces. */
    porte?: [glisse: number, epaisseur: number];
  }[];
  /** Combien d'origines pour tous ces passages : une, et Apple peut réunir. */
  mondes?: number;
  /** Ce qu'Apple a répondu en refusant (`invalidRoomLocation`…). */
  erreur?: string;
  /** Apple n'en a pas voulu, mais ils ont la même origine : livrés ensemble quand même. */
  ensemble?: boolean;
  /** La part des murs livrés qui ont gardé le nom de leur passage (%). */
  reconnus?: number;
  /** ARKit s'est-il reconnu dans la pièce d'avant (voir `RoomScanRaccord.swift`) ? */
  raccord?: {
    issue?: 'retrouve' | 'delai' | 'coupe' | 'saut' | 'sansCarte';
    /** Secondes passées à se chercher. */
    attente?: number;
    /** Les repères de la carte laissée au scan suivant ; absent : ARKit n'en a pas donné. */
    points?: number;
    /** Son refus, en code d'erreur d'ARKit. */
    refus?: number;
    /**
     * L'origine a-t-elle bougé une fois RoomPlan parti (voir `SuiteDuMonde`) ?
     * Les plus grands écarts d'une image à l'autre (cm, degrés), le plus long
     * trou sans image et la durée du guet (s) ; `raison` : ce qui a fait poser
     * la pièce à côté ; `doute` : des images ont manqué pendant que la main
     * bougeait, la place doit se prouver (voir `placeProuvee`) ; `faits` : quand
     * (s), quoi, combien (cm, degrés, dixièmes de seconde), nos relances comprises ;
     * `cm` et `deg` : ce que la main n'explique pas dans cet écart-là, au pire.
     */
    origine?: {
      saut: number; tour: number; trou: number; duree: number; raison?: 'saut' | 'tour' | 'trou' | 'zero'; doute?: true;
      faits?: { a: number; quoi: 'relief' | 'profondeur' | 'retrait' | 'saut' | 'tour' | 'trou'; vaut: number; cm?: number; deg?: number }[];
    };
    /** Ce que le plan en a fait, écrit par l'app et non par le natif (voir `RaccordDuPlan`). */
    plan?: object;
  };
  retours?: {
    cause: 'fond' | 'pause';
    /** Secondes hors de l'app. */
    absence: number;
    /** Il s'est cherché, puis retrouvé sans repartir de zéro. */
    retrouve: boolean;
    /** Le plus grand pas de la caméra en un dixième de seconde (cm) : des mètres, et l'origine a bougé. */
    saut: number;
    suivi: { etat: 'absent' | 'demarre' | 'relocalise' | 'limite' | 'normal'; a: number }[];
  }[];
}

export interface MesuresDuScan {
  secondes: number;
  relief: {
    /** Qui a allumé le maillage. */
    par: 'roomplan' | 'echoplan' | 'personne';
    /**
     * Pourquoi il est éteint à la fin : ios, appareil, inconnue, chaleur,
     * suivi, images, memoire, raccord, ecrase, relances, panne, plantage. Absent s'il tourne.
     */
    eteint?: string;
    classe: boolean;
    /** `planeDetection` réellement en cours : 0 aucun plan, 1 horizontaux, 2 verticaux, 3 les deux. */
    plans?: number;
    relances: number;
    /** Secondes avant la première ancre ; absent si aucune n'est venue. */
    premiereAncre?: number;
    ancresMax: number;
    /** L'app s'était fermée en plein scan juste avant : tant de fois de suite. */
    plantages?: number;
    /** Part des images portant une carte de profondeur (%). */
    profondeur: number;
    profondeurDemandee: boolean;
    /** Ce qui s'est passé, dans l'ordre : même un scan de dix secondes répond (voir `ChronologieDuRelief`). */
    fil?: FilDuRelief;
  };
  images: {
    affichees: number;
    /** Images par seconde à l'écran, seconde médiane. */
    mediane: number;
    perdues: number;
    /** Arrêts de plus d'un dixième de seconde, et le pire (ms). */
    arrets: number;
    pireArret: number;
    /** Images par seconde de la caméra : médiane, pire mesure, promises par le format. */
    camera: number;
    cameraPire: number;
    cameraAttendue: number;
    /** La seconde qui suit chacune de nos relances, comptée à part. */
    relance?: { affichees: number; perdues: number; pireArret: number };
    /** Notre travail sur le fil principal : microsecondes par image, pire coup (ms). */
    nousParImage: number;
    nousPire: number;
  };
  /**
   * LA PIÈCE QUI S'ALLUME par-dessus le scan : ce qu'elle a coûté, et si elle
   * s'est retirée d'elle-même (« ecran » : trois secondes lentes ; « couche » : nettement
   * plus lentes avec elle que sans ; « camera » ; « chaleur » ; « panne » : le
   * relevé d'avant s'est arrêté net pendant qu'elle dessinait).
   * Les deux cadences se comparent : seconde médiane avec dessin, et sans.
   */
  habillage?: {
    allume: boolean;
    retire?: 'ecran' | 'couche' | 'camera' | 'chaleur' | 'panne';
    /** À la combientième seconde. */
    retireA?: number;
    secondesAvec: number;
    secondesSans: number;
    imagesAvec?: number;
    imagesSans?: number;
    elements: number;
    vagues: number;
    vibrations: number;
    etiquettes: number;
    /** Endroits entourés de quatre coins, et combien ont été lus. */
    endroits?: number;
    endroitsLus?: number;
    /** Les noms dits, dans l'ordre. */
    noms?: string[];
    /** Chaque endroit : à quelle seconde, combien de temps, sa part lue (%), et comment il a fini. */
    suites?: {
      quoi: 'dessus' | 'angle' | 'trou' | 'plafond';
      a: number;
      duree: number;
      lu: number;
      fin: 'lu' | 'bloque' | 'dehors' | 'long' | 'coupe';
    }[];
    /** Images dessinées, et ce que chacune prend au fil principal (ms) : moyenne, pire. */
    images: number;
    temps?: number;
    pireTemps?: number;
  };
  /** Secondes de suivi limité. */
  suiviLimite: number;
  /** 0 frais, 1 tiède, 2 chaud, 3 brûlant. */
  chaleurPire: number;
  secondesChaud: number;
  /** Mémoire encore disponible au plus bas (Mo). */
  memoireLibreMin?: number;
  /** L'écran était filmé (mode diagnostic) : les images comptées en pâtissent. */
  ecranFilme: boolean;
  economie: boolean;
  /** Pas de maillage : aucune session à lire, ou il est arrivé trop tard. */
  maillageAbsent?: 'session' | 'retard';
  /** En pause, où ARKit reste chaud : combien de temps, et la pire chaleur (0 à 3). */
  pause?: { secondes: number; chaleurPire: number };
  /** Photos de mur : combien, et au pire (ms) l'image d'ARKit retenue, puis le travail sur sa copie. */
  photos?: {
    prises: number;
    tenuePire: number;
    travailPire: number;
    /** Écartées avant tout travail : la main bougeait trop. */
    filees?: number;
    /** Vues au moment où la main s'arrêtait. */
    calmes?: number;
    /** Durée de pose médiane (ms) : longue, c'est la nuit qui file ; courte, c'est la main. */
    pose?: number;
    /** Ce que vaut chaque photo gardée, pour régler les seuils (quarante au plus). */
    vues?: JugementDePhoto[];
  };
  /** De « Terminer » au relevé rendu (ms). */
  attente?: number;
  /** Seulement au diagnostic que la personne envoie elle-même (voir `dernierScanAEnvoyer`). */
  reprises?: ReprisesDuScan;
  lecture?: {
    murs: number;
    mursNonOrientes: number;
    carreaux: number;
    /** Carreaux que les deux matières voient en relief. */
    accord: number;
    maillage: MatiereLue;
    profondeur: MatiereLue;
    /**
     * Au haut de chaque baie, tranche de 5 cm par tranche, de 30 cm sous son
     * haut à 60 au-dessus : l'avancée médiane (mm) devant le mur, `null` si
     * rien n'y a été vu. À comparer à la cote prise au mètre.
     */
    baies?: { maillage: (number | null)[]; profondeur: (number | null)[] }[];
    /** Passages réunis ; ceux que le maillage ne recouvre pas ; ceux qu'on ne sait pas placer. */
    passages?: number;
    decales?: number;
    sansPlace?: number;
    /** Part des murs où passe le maillage (%), au pire des passages. */
    recouvre?: number;
    /** Images dont la profondeur a été gardée. */
    prises: number;
    /** Plus grand côté des triangles du maillage (mm) : médiane, neuvième décile. */
    areteMediane?: number;
    areteGrande?: number;
    /** Durée de cette comparaison (ms). */
    calcul: number;
    /** Ce que la mémoire de profondeur a coûté et vu ; `confiance` : pixels sûrs, moyens, douteux (%) ; `bave` : ce que déborde une arête sûre (pixels, écart type), `baveMoyens` une moyenne ; `aretes` : combien de sûres, de moyennes, de douteuses ; `largeurs` : les sûres, par trois dixièmes de pixel ; `aretesVues` : les plus vues, une à une (debout ou non, place en cm, combien, largeur que dépassent 85, 50 et 15 % des mesures, en dixièmes de pixel). */
    memoire?: { cases: number; refus: number; prises: number; rapides?: number; octets: number; confiance: number[]; aretes?: number[]; bave?: number; baveMoyens?: number; largeurs?: number[]; aretesVues?: number[][] };
  };
}

/**
 * CE QU'ON A VU AU HAUT D'UNE BAIE (natif : `RoomScanAbords.swift`). Des points en
 * millimètres, à la suite : le long du mur depuis son axe, depuis son haut,
 * vers la pièce. Et ce qu'on a regardé, en images : son dessus dans le champ,
 * d'assez près, assez lentement ; puis les points gardés, sûrs et moyens. Lus à l'arrivée, puis jetés (`geometry/hautDeBaie`).
 */
export interface AbordsDeBaie {
  profondeur: number[];
  /** Là où l'iPhone n'était qu'à moitié sûr, et n'a rien eu de mieux. Absent d'un relevé d'avant. */
  moyens?: number[];
  /** Où regarde chaque point, un octet en base 64 : un tour en 250 pas depuis la pièce, 255 couché. Pour rejouer un relevé, rien d'autre. */
  sens?: string;
  sensMoyens?: string;
  maillage: number[];
  regard: { champ: number; pres: number; lent: number; lus: number; faibles: number };
}

/**
 * CE QUI SE TIENT DEVANT UN MUR, tel que le natif le rend (`RoomScanAbords.swift`,
 * `devant`) : lu à l'arrivée par `geometry/retours`, puis jeté.
 */
export interface DevantDeMur {
  id: string;
  longueur: number;
  hauteur: number;
  /** De quel côté de son axe est la pièce : `(−uz, ux)` si 1, l'opposé si −1. */
  cote: number;
  /** Des cases de quatre octets, en base 64 : place, orientation, nombre, valeur. */
  cases: string;
  /** Ce que RoomPlan met devant lui, le long du mur (mm). */
  baies: number[][];
  meubles: number[][];
  /** Son milieu et son axe au plan : `[x, z, ux, uz]` ; absent si l'on ne sait pas où il est. */
  place?: number[];
}

/**
 * CE QU'IL Y A AU-DESSUS D'UN MUR QUE ROOMPLAN ARRÊTE PLUS BAS QUE LES AUTRES,
 * tel que le natif le rend (`RoomScanAbords.swift`, `auDessus`) : lu à
 * l'arrivée par `geometry/hautDesMurs`, puis jeté.
 */
export interface DessusDeMur {
  id: string;
  longueur: number;
  hauteur: number;
  /** De quel côté de son axe est la pièce : `(−uz, ux)` si 1, l'opposé si −1. */
  cote: number;
  /** Six octets par point, en base 64 : le long, depuis le haut du mur, devant lui (mm), et où regarde la surface. */
  points: string;
  /** Son milieu et son axe au plan : `[x, z, ux, uz]`. */
  place?: number[];
  /** De combien de pixels l'iPhone bave au bord des choses, sur tout le scan (écart type). Absent : trop peu d'arêtes vues. */
  bave?: number;
  /** Pendant le scan : la hauteur de son haut dans la session (m), et combien de regards nets, de près, ont visé chacun de cinq points le long de lui. */
  sommet?: number;
  regards?: number[];
}

/** Le même, lu. Mètres ; `plafond`, `bas` : au-dessus du haut que RoomPlan donne au mur. */
export interface HautDeMur {
  mur: string;
  longueur: number;
  cote: number;
  place?: number[];
  /** `coffre` : un volume plein ; `plafond` : le mur y monte, seul ; `pente` : un rampant ; `pasVu` : rien d'assez sûr. */
  etat: 'coffre' | 'plafond' | 'pente' | 'pasVu';
  plafond?: number;
  /** De combien le mur monte, preuve vue ; `0` : c'est ouvert au-dessus de lui ; absent : pas assez vu. */
  monte?: number;
  /** De combien il dépasse son plafond, preuve vue : il redescend d'autant (`mursAuPlafond`). */
  descend?: number;
  /** Ce qui dépasse du mur ne touche pas le plafond : une armoire adossée, des plantes posées sur une cloison. Au pourtour de la pièce, le mur monte quand même ; au milieu, non (`mursAuPlafond`). */
  doute?: true;
  /** Pas vu jusqu'où il va, mais on le suit lui-même au-dessus de la coupe : ce n'est pas le bord d'une cloison. */
  suit?: true;
  coffre?: { de: number; a: number; avance: number; bas: number };
  /** Sa face, tranche par tranche de dix centimètres depuis le haut : la part de sa longueur où on l'a vue. Un flanc de meuble n'en a aucune au-dessus du meuble (`geometry/murEtMeuble`). */
  tranches?: number[];
  /** Ce coffre est au-dessus d'une baie : on sait ce que c'est. */
  surBaie?: true;
  /** La boîte la plus probable devant ce mur, sous son plafond, et pourquoi ce n'est pas un coffre (`geometry/coffreDuMur`) ; sans `refus`, c'en est un. */
  boite?: { refus?: string; surBaie?: true; de: number; a: number; avance: number; bas: number; plein: number; dessous: number; creux: number; suite: number; plis: number };
  /** Ce qui avançait et n'a pas été pris pour un volume. */
  raison?: 'plis' | 'sansDessous' | 'creux' | 'descend' | 'court' | 'mince' | 'decale' | 'meuble' | 'flou' | 'loin';
  /** Ce qui a emporté la décision : pente et étendue du dessous, ce qu'il rend de points auprès de la face, plis de la face. */
  preuves?: { etale: number; tremble: number; deTrop: number; niveau: number; plis: number; avance: number; hauteur: number; vus: number; dessous: number; face: number; plein: number; milieu: number; large: number };
}

/** Ce qu'on a lu devant un mur (`geometry/retours`) : les retours sûrs, et ceux qui ne se dessinent pas. */
export interface RetourDuMur {
  mur: string;
  etat: 'retour' | 'rien' | 'pasRegarde';
  /** La part de la longueur vraiment vue. */
  vu: number;
  longueur: number;
  cote: number;
  place?: number[];
  /** De `de` à `a` le long du mur, et ce qu'il avance (négatif : le mur recule), en mètres. */
  retours: { type: 'saillie' | 'refend'; de: number; a: number; avance: number }[];
  doutes: { raison: string; largeur: number; avance: number }[];
  /** Les façades coulissantes reconnues : leur largeur sur le mur, leur panneau de devant, l'écart des deux rails, en mètres. */
  facades?: { de: number; a: number; avance: number; decalage: number; panneaux: number }[];
  /** Le tremblement du mur nu (m) ; absent quand on n'en a pas vu assez. */
  tremble?: number;
}

/** Ce qu'on en a conclu. « Pas regardé » n'est pas « rien ». */
export interface HautDeBaie {
  etat: 'rien' | 'coffre' | 'pasRegarde' | 'doute';
  raison?:
    /** Autre chose qu'un coffre, reconnu : on ne pose rien, on ne doute pas. */
    | 'plis' | 'mince' | 'detache' | 'retombee' | 'profond' | 'etroit' | 'haut'
    /** Le plafond est au ras de la baie : pas la place d'un coffre. */
    | 'plafond'
    /** Une boîte sans dessous vu ; une boîte qui peut être un climatiseur ou un meuble ; vue par le maillage seul,
     * ou par des points dont l'iPhone n'était sûr qu'à moitié. */
    | 'sansDessous' | 'boite' | 'irregulier' | 'maillageSeul' | 'moyens'
    /** Elle déborde la baie de plus de vingt-cinq centimètres : une poutre, une retombée. */
    | 'deborde'
    /** Pas regardé : jamais dans le champ, trop loin, trop vite, sans un point sûr, côté de la pièce inconnu. */
    | 'horsChamp' | 'loin' | 'vite' | 'sansPoint' | 'cote';
  /** Dans le repère de la baie (m) : ce qu'il avance, son bas et son haut, ses bouts. */
  coffre?: { avance: number; bas: number; haut: number; gauche: number; droite: number };
  /** Ce qui a emporté la décision. */
  preuves?: {
    face: number; plis: number; dessous: number; pente: number; colle: number;
    /** Ce qu'elle avance, sa hauteur, ce qu'elle déborde de la baie, ce que tremble le mur (m). */
    avance: number; hauteur: number; deborde: number; tremble: number;
    /** La largeur sur laquelle la profondeur passe du mur à la face (m) : le vrai flou des arêtes. */
    marche?: number;
  };
  /** Part de la largeur de la baie vue au-dessus d'elle (0 à 1). */
  vu: number;
  /** Les deux matières s'accordent-elles ? Absent : une seule parlait. */
  accord?: boolean;
  /** Ce qu'on a regardé (voir `AbordsDeBaie`). */
  regard?: AbordsDeBaie['regard'];
}

/**
 * Résultat d'un scan : le logement d'un seul tenant.
 *
 * Le natif ne cherche PAS à découper en pièces — c'est le JS qui les déduit
 * du graphe des murs (`detectRooms`) puis les nomme d'après le mobilier.
 */
export interface ScanResult {
  /**
   * LE CHEMIN DE LA CAMÉRA au sol, tous les quinze centimètres :
   * `[x0, z0, x1, z1…]`, dans le repère des surfaces. Ce qu'aucun de ses
   * points ne voit sans traverser un mur — ce qu'on a vu par une porte —
   * n'est pas relevé (voir `geometry/traversee`).
   */
  trajet?: number[];
  /** Durée, batterie consommée, chaleur : voir `EnergieDuScan`. */
  energie?: EnergieDuScan;
  /** Relief, images, chaleur, lecture : voir `MesuresDuScan`. */
  mesures?: MesuresDuScan;
  /**
   * LE MAILLAGE LIDAR relevé à l'arrêt : combien d'ancres, de faces, s'il
   * est classé, et le fichier où il est écrit (voir `geometry/maillage`).
   */
  maillage?: {
    ancres: number;
    faces: number;
    sommets: number;
    classe: boolean;
    fichier?: string;
    octets?: number;
    /**
     * LE VOLUME LU DANS LE MAILLAGE : la hauteur du sol (repère de la
     * session) et, carreau par carreau (`pas` m), la hauteur sous plafond en
     * centimètres au-dessus de ce sol — 0 là où le plafond n'a pas été vu.
     * Cases rangées par lignes de `cols`, à partir de (`minX`, `minZ`).
     */
    volume?: VolumeReleve;
  };
  /**
   * CE QUE LE MAILLAGE MONTRE AU-DESSUS DE CHAQUE BAIE, par identifiant de
   * surface : l'écart au plan du mur, tranche par tranche — c'est là qu'on
   * lit le coffre de volet roulant que RoomPlan lisse (voir
   * `geometry/coffreLidar`).
   */
  dessus?: Record<
    string,
    {
      pas: number;
      depuis: number;
      ecarts: number[];
      nombres: number[];
      temoin?: number[];
      nombresTemoin?: number[];
      oriente?: boolean;
    }
  >;
  /** Le haut de chaque baie, brut ; ôté dès l'arrivée, remplacé par `hauts`. */
  abords?: Record<string, AbordsDeBaie>;
  /** Le devant de chaque mur, brut ; ôté dès l'arrivée. */
  devants?: DevantDeMur[];
  /** Au-dessus des murs arrêtés trop bas, brut ; ôté dès l'arrivée, remplacé par `hautsDesMurs`. */
  dessusDesMurs?: DessusDeMur[];
  hautsDesMurs?: HautDeMur[];
  /** Le même, lu ; absent d'un relevé d'avant. */
  retours?: RetourDuMur[];
  /** Le même, tranché ; absent d'un relevé d'avant. */
  hauts?: Record<string, HautDeBaie>;
  /**
   * L'ENCADREMENT RÉEL DE CHAQUE BAIE, par identifiant de surface : à
   * travers chaque tableau (gauche vers le bout A, droite vers le bout B) et
   * sous l'appui, l'écart du maillage au plan de la baie, tranche par
   * tranche — c'est là qu'on lit où le mur plein reprend (voir
   * `geometry/logique`).
   */
  tableaux?: Record<
    string,
    {
      pas: number;
      depuis: number;
      gauche: number[];
      nombresGauche: number[];
      droite: number[];
      nombresDroite: number[];
      dessous?: number[];
      nombresDessous?: number[];
      oriente?: boolean;
    }
  >;
  /**
   * LES SOLS QUE ROOMPLAN A MESURÉS (iOS 17) : le polygone exact de chacun,
   * à plat (`[x0, z0, x1, z1…]`), et sa hauteur.
   */
  sols?: { id: string; coins: number[]; y: number }[];
  /**
   * LES ORTHOPHOTOS DU RELEVÉ : chaque face de mur vue de face, et le sol vu
   * d'en haut, en vraies images (voir `RoomScanOrtho.swift`).
   */
  orthos?: {
    murs?: {
      wallId: string;
      cote: number;
      path: string;
      cx: number;
      cz: number;
      dx: number;
      dz: number;
      longueur: number;
      hauteur: number;
      yBas: number;
      couverture?: number;
    }[];
    sol?: { path: string; minX: number; minZ: number; maxX: number; maxZ: number; y?: number; couverture?: number };
  };
  /**
   * Nombre de passages réunis dans ce relevé. Deux ou plus : le logement a
   * été scanné pièce par pièce, et les passages ont été alignés.
   */
  passages?: number;
  /**
   * Passages que l'iPhone n'a pas su réunir à celui-ci (après une pause, un
   * appel) : ils manquent au plan, et l'app le dit.
   */
  passagesPerdus?: number;
  /**
   * CE QUE CHAQUE SCAN A VU, dans l'ordre : les identifiants de ses murs, de ses
   * baies et de ses meubles. De quoi les remettre l'un sur l'autre (voir
   * `geometry/passagesRecales`). Absent quand il n'y en a qu'un.
   */
  lots?: string[][];
  /**
   * Les murs et les baies de chaque scan (un par lot), tels qu'il les a vus.
   * Seulement quand l'iPhone les a réunis lui-même et n'a pas tout rendu : de
   * quoi vérifier qu'aucune pièce n'y a disparu (voir `geometry/reunionSure`).
   */
  scans?: SurfaceData[][];
  /** Ce qu'on peut dire de ces passages : une pièce, peut-être une pièce, ou une partie. */
  manque?: 'piece' | 'peutEtre' | 'partie';
  /**
   * LES PORTES QUI DONNENT SUR CE QUI N'A ÉTÉ VU QUE PAR ELLES — posé côté JS
   * (`geometry/traversee`) : la pièce derrière n'est pas relevée.
   */
  portesVersNonReleve?: string[];
  /** LES « PORTES » DONT LA PROFONDEUR EST CELLE D'UNE VITRE — posé côté JS (`geometry/baieOuPorte`). */
  vitres?: string[];
  /**
   * CE QUE ROOMPLAN DIT DE CHAQUE PIÈCE (iOS 17) : son type
   * (`kitchen`, `bathroom`, `bedroom`, `livingRoom`, `diningRoom`,
   * `unidentified`) et un point qui lui appartient.
   */
  sections?: { label: string; x: number; y: number; z: number }[];
  /**
   * CHAQUE MUR, PHOTOGRAPHIÉ DE FACE ET REDRESSÉ pendant le scan — une photo
   * par mur RoomPlan, au rapport exact du mur, et le côté d'où on la voyait
   * (+1 : celui de l'axe z de sa transformation).
   */
  photosMurs?: {
    wallId: string;
    path: string;
    cote: number;
    at: number;
    /** Le mur tel qu'il était à la prise : milieu, axe, longueur. */
    cx?: number;
    cz?: number;
    dx?: number;
    dz?: number;
    longueur?: number;
    vu?: PartDuMur;
    lumiere?: number;
    file?: number;
  }[];
  /** Chemin local du modèle 3D (.usdz sur iOS, .obj sur Android). */
  modelPath: string;
  surfaces?: SurfaceData[];
  objects?: ObjectData[];
  /** Couleurs du sol relevées pendant le scan (iOS avec LiDAR). */
  floor?: FloorData;
  /**
   * Cap de l'axe −Z du repère de scan, en degrés horaires depuis le nord
   * magnétique. Absent si le magnétomètre n'a rien donné de sûr.
   */
  north?: number;
  /** Compat : anciens résultats déjà découpés en pièces. */
  rooms?: {
    id: string;
    surfaces?: SurfaceData[];
    objects?: ObjectData[];
    floor?: FloorData;
  }[];
}

const RoomScanModule = NativeModules.RoomScanModule;

/** Vue caméra AR native (RoomCaptureView sur iOS, ARSceneView sur Android). */
export const RoomScanView = requireNativeComponent<ViewProps>('RoomScanView');

/**
 * LE CANEVAS DE LA VUE 3D — une seule vue pour tout le modèle.
 *
 * On y posait une vue par face : cinq cent cinquante pour un logement
 * meublé, réconciliées par React et repeintes à chaque image du geste. Le
 * calcul, lui, n'a jamais été en cause (trois dixièmes de milliseconde) :
 * c'est le NOMBRE DE VUES qui plafonnait, et c'est exactement ce qui sépare
 * notre 3D de celle des applications qui dessinent dans un canevas.
 *
 * `formes` porte tout le dessin à plat — `[rang du style, nombre de points,
 * x, y, …]` — et `styles` les peaux, chacune dite une seule fois. Un
 * tableau de nombres se convertit d'un bloc ; une chaîne se découpe
 * caractère par caractère.
 *
 * `undefined` quand le natif n'est pas là (Android, banc d'essai) : le
 * rendu SVG reste alors en place, et rien ne se voit.
 */
export const RoomScanCanvas = UIManager.getViewManagerConfig?.(
  'RoomScanCanvas',
)
  ? requireNativeComponent<
      ViewProps & { formes: number[]; styles: string[] }
    >('RoomScanCanvas')
  : undefined;

/**
 * LE VERRE D'IOS, en fond des boutons posés sur le plan (`components/Verre`).
 * `undefined` quand le natif n'est pas là : un fond translucide le remplace.
 */
export const RoomScanVerre = UIManager.getViewManagerConfig?.('RoomScanVerre')
  ? requireNativeComponent<ViewProps & { sombre: boolean; rayon: number }>('RoomScanVerre')
  : undefined;

/**
 * LA VISITE À LA PREMIÈRE PERSONNE — SceneKit, pas un canevas.
 *
 * Le canevas reçoit un dessin DÉJÀ PROJETÉ, trente fois par seconde : c'est
 * bien pour une maquette qu'on tourne du doigt, c'est trop pour une marche.
 * Ici la scène voyage UNE fois, en triangles (`maillage`, `sols`), et le
 * moteur 3D d'iOS la tient sur la carte graphique ; ensuite seule la
 * `camera` change — six nombres par image. Voir `geometry/visite3d`.
 *
 * `undefined` quand le natif n'est pas là (banc d'essai) : la vue en
 * JavaScript reste alors en place, et rien ne se voit.
 */
export const RoomScanVisite = UIManager.getViewManagerConfig?.(
  'RoomScanVisite',
)
  ? requireNativeComponent<
      ViewProps & {
        maillage: number[];
        /* Les arêtes du bâti : six nombres par segment (voir `aretesDuBati`). */
        aretes?: number[];
        sols: number[];
        camera?: number[];
        fond: string;
        /* LE MODE ORBITE — la maquette du plan (voir `geometry/maquette3d`). */
        orientes?: number[];
        ecorche?: number[];
        /** La bande d'un ruban LED : elle ne projette pas d'ombre. */
        legers?: number[];
        voile?: boolean;
        /** Murs de devant ouverts sous tout angle : une pièce seule. */
        facadesOuvertes?: boolean;
        orbite?: number[];
        levee?: number;
        solY?: number;
        /*
          LES VRAIS MEUBLES — des modèles à leurs cotes, en matériaux
          physiques, groupés par matière (voir `geometry/modeles3d`).
        */
        meubles?: number[];
        /** Ce que `meubles` ne contient pas, tenu à part (voir `tenirUnObjet`). Vide, le lot contient tout : plus rien n'est tenu. */
        hors?: string[];
        /*
          LE JOUR DE LA VISITE — combien de baies, puis huit nombres par baie
          (voir `geometry/jourvisite`). Présent : le natif cuit la lumière de la
          pièce une fois, à l'ouverture. Absent, ou binaire antérieur : la
          lumière égale d'avant.
        */
        baies?: number[];
        /** Les foyers des luminaires, douze nombres chacun (voir `geometry/lumieres`) : cuits avec le jour. */
        foyers?: number[];
        /** La boîte de chaque meuble, neuf nombres (voir `geometry/reflets`) : ce que les miroirs montrent. */
        emprises?: number[];
        /** Le plan a un garde-corps : dehors, une pelouse au lieu de la terrasse. */
        jardin?: boolean;
        /** Le soir : le jour tombe, les lampes de `foyers` éclairent, dehors il fait nuit. Dans la maquette aussi. */
        soir?: boolean;
        /*
          LES VRAIES IMAGES DU RELEVÉ — leurs chemins, et les faces qu'elles
          habillent : seize nombres par triangle (voir `geometry/habillage`).
        */
        textures?: string[];
        texturees?: number[];
        /* La clé par laquelle `poserCameraDeVisite` retrouve la vue. */
        cle?: string;
        /*
          LA PREMIÈRE IMAGE RENDUE avec le bâti posé : l'écran retire alors
          sa silhouette d'attente (voir `Iso3DView`). Un binaire antérieur ne
          l'émet pas ; l'appelant prévoit un délai de secours.
        */
        onPremiereImage?: () => void;
      }
    >('RoomScanVisite')
  : undefined;

/**
 * LA CAMÉRA DE LA VISITE, POSÉE DIRECTEMENT — six nombres, à chaque image.
 *
 * Passée en propriété, elle faisait reconvertir à la couche de compatibilité
 * TOUTES les propriétés de la vue (le maillage entier) soixante fois par
 * seconde : voir `RoomScanVisite.cle` côté natif. Rend `false` quand la régie
 * n'est pas là (ancien binaire, banc d'essai) : l'appelant repasse alors par
 * la propriété `camera`.
 */
export function poserCameraDeVisite(cle: string, camera: number[]): boolean {
  const regie = Platform.OS === 'ios' ? NativeModules.RoomScanVisiteRegie : undefined;
  if (!regie?.camera) return false;
  regie.camera(cle, camera);
  return true;
}

/**
 * LA CAMÉRA DE LA MAQUETTE EN ORBITE, POSÉE DIRECTEMENT — dix nombres, à
 * chaque image du doigt. Même raison que pour la visite : en propriété, elle
 * faisait reconvertir tout le maillage du logement par la couche de
 * compatibilité. `false` sans régie : l'appelant repasse par `orbite`.
 */
export function poserOrbiteDeMaquette(cle: string, orbite: number[]): boolean {
  const regie = Platform.OS === 'ios' ? NativeModules.RoomScanVisiteRegie : undefined;
  if (!regie?.orbite) return false;
  regie.orbite(cle, orbite);
  return true;
}

/**
 * LE PASSAGE DU PLAN À LA MAQUETTE, ou l'inverse : la carte graphique suit `poses`
 * (voir `ui/passageMaquette`) en `dureeMs`, le haut des murs (`pivotY`) restant en
 * place. `kVers` : 1 debout, 0 à plat. `repart` : depuis ce qui est à l'écran.
 * `fini(true)` une fois la dernière image dessinée ; `fini(false)`, course reprise
 * par une autre pose. Rend `false` sans régie : `fini` ne sera jamais appelé.
 */
export function passerLaMaquette(
  cle: string,
  poses: number[],
  kVers: number,
  pivotY: number,
  dureeMs: number,
  repart: boolean,
  fini: (arrivee: boolean) => void,
): boolean {
  const regie = Platform.OS === 'ios' ? NativeModules.RoomScanVisiteRegie : undefined;
  if (!regie?.passer) return false;
  regie.passer(cle, poses, kVers, pivotY, dureeMs, repart, fini);
  return true;
}

const regieDesTenus = () => (Platform.OS === 'ios' ? NativeModules.RoomScanVisiteRegie : undefined);

/** Ce binaire sait tenir un objet à part du lot des meubles : sans cela, on ne pose pas au mur en 3D. */
export const saitTenir = (): boolean => !!regieDesTenus()?.tenir;

/**
 * L'OBJET DANS LA MAIN (voir `RoomScanVisite.tenir`) : bâti seul, ou rebâti quand
 * on l'étire. `flux` a le format de `meubles`, posé à l'origine ; `place` l'y met,
 * en trois nombres. Le lot `meubles` se refait ensuite sans lui, et `hors` le dit.
 */
export const tenirUnObjet = (cle: string, objet: string, flux: number[], place: [number, number, number]): void =>
  regieDesTenus()?.tenir?.(cle, objet, flux, place);

/** Sa place, à chaque image du doigt : rien ne se rebâtit. */
export const bougerUnObjet = (cle: string, objet: string, place: [number, number, number]): void =>
  regieDesTenus()?.bouger?.(cle, objet, place);

/** Il disparaît tout de suite. Un objet qui reste posé n'en a pas besoin : le lot qui le contient le reprend. */
export const lacherUnObjet = (cle: string, objet: string): void => regieDesTenus()?.lacher?.(cle, objet);

/** Ce qui cache le mur s'efface (0) ou revient (1), en `dureeMs`. */
export const estomperDesObjets = (cle: string, objets: string[], opacite: 0 | 1, dureeMs: number): void => {
  if (objets.length > 0) regieDesTenus()?.estomper?.(cle, objets, opacite, dureeMs);
};

/**
 * QUAND PLUS AUCUNE VUE 3D NE SE PRÉPARE. SceneKit n'a qu'un verrou pour toutes ses
 * scènes : tant que la carte graphique prépare la maquette, créer la visite fige
 * l'écran (5 à 7 s mesurées sur l'iPhone simulé, 01/01/2027). Rend `false` sans
 * régie : `libre` ne sera jamais appelé.
 */
export function quandLaCarteEstLibre(libre: () => void): boolean {
  if (!laCarteSeDit()) return false;
  NativeModules.RoomScanVisiteRegie.carteLibre(libre);
  return true;
}

/** Ce binaire sait dire quand la carte graphique est libre (voir `quandLaCarteEstLibre`). */
export const laCarteSeDit = (): boolean =>
  Platform.OS === 'ios' && !!NativeModules.RoomScanVisiteRegie?.carteLibre;

/** La levée de la maquette au retour d'un scan, posée directement. */
export function poserLeveeDeMaquette(cle: string, levee: number, solY: number): boolean {
  const regie = Platform.OS === 'ios' ? NativeModules.RoomScanVisiteRegie : undefined;
  if (!regie?.levee) return false;
  regie.levee(cle, levee, solY);
  return true;
}

/** Guette le plus long gel de l'écran, jusqu'à `finirLaVeille`. `false` sans régie. */
export function commencerLaVeille(id: number): boolean {
  const regie = Platform.OS === 'ios' ? NativeModules.RoomScanVisiteRegie : undefined;
  if (!regie?.veiller) return false;
  regie.veiller(id);
  return true;
}

/** Rend le plus long gel (ms), ou `null` si l'app est passée au fond entre-temps. */
export const finirLaVeille = (id: number, gel: (ms: number | null) => void): void =>
  NativeModules.RoomScanVisiteRegie.finDeVeille(id, gel);

/**
 * Émetteur d'événements du scan : 'onScanUpdate', 'onInstruction',
 * 'onScanError', 'onScanInterrompu', 'onTorche', 'onEnergie', et 'onRaccord'
 * (`{ cherche }` : l'iPhone cherche la pièce d'avant, le scan n'a pas commencé).
 * iOS émet via le module RoomScanEvents, Android via le DeviceEventEmitter.
 */
export const scanEvents = new NativeEventEmitter(
  Platform.OS === 'ios' ? NativeModules.RoomScanEvents : undefined,
);

/**
 * LE TÉLÉMÈTRE LASER — ses trois événements.
 *
 * `onLaserAppareil` : un télémètre trouvé sur la radio ({ id, nom, force }).
 * `onLaserEtat`     : « pret », « eteint », « refuse », « indisponible »,
 *                     « connecte », « deconnecte », « echec ».
 * `onLaserMesure`   : une mesure, en mètres ({ metres }).
 *
 * L'émetteur est SÉPARÉ de celui du scan : un module d'événements ne peut
 * en émettre que pour lui-même, et mêler les deux ferait recevoir les
 * mesures à qui écoute les murs.
 */
export const laserEvents = new NativeEventEmitter(
  Platform.OS === 'ios' ? NativeModules.RoomScanLaser : undefined,
);

/**
 * UN GESTE RELEVÉ PAR LE MODE DIAGNOSTIC — un toucher, où et sur quoi.
 *
 * `cible` est l'`accessibilityLabel` (ou l'identifiant) de la vue touchée, en
 * remontant les superviews jusqu'à en trouver un : c'est ce qui dit « il a
 * appuyé sur Terminer », pas « il a appuyé à (184, 642) ».
 */
export interface GesteDiagnostic {
  /** `debut`, `fin` ou `annule` — la phase du toucher. */
  phase: 'debut' | 'fin' | 'annule';
  /** Position en points, dans la fenêtre. */
  x: number;
  y: number;
  /** Ce qui a été touché, si une vue portait un libellé d'accessibilité. */
  cible?: string;
  /** Millisecondes depuis 1970. */
  at: number;
}

/**
 * CE QUE L'ÉVÉNEMENT `envoyer` PORTE — la session close : le message tapé, les
 * tranches de vidéo (une par minute), tous les gestes, le début et la fin de
 * la session (ms depuis 1970). Tout voyage ensemble : pas de course entre le
 * second appui et un appel de plus.
 */
export interface EnvoiDiagnostic {
  message: string;
  /** Chemins des tranches mp4, de la première à la dernière (vide sans ReplayKit). */
  videos: string[];
  gestes: GesteDiagnostic[];
  debut?: number;
  fin?: number;
}

/**
 * LE MODE DIAGNOSTIC (iOS, administrateur) — `demarrer` arme le bouton,
 * `arreter` le retire (et jette une session en cours). Le reste se passe au
 * bouton : il émet `debut`, puis `envoyer` ou `jete` (voir
 * `RoomScanDiagnostic.swift` et `src/diagnostic/`).
 */
export const Diagnostic = {
  demarrer: (): Promise<boolean> =>
    Platform.OS === 'ios' && NativeModules.RoomScanDiagnostic?.demarrer
      ? NativeModules.RoomScanDiagnostic.demarrer()
      : Promise.resolve(false),

  arreter: (): Promise<boolean> =>
    Platform.OS === 'ios' && NativeModules.RoomScanDiagnostic?.arreter
      ? NativeModules.RoomScanDiagnostic.arreter()
      : Promise.resolve(false),

  /** Une session enregistre-t-elle ? */
  enCours: (): Promise<boolean> =>
    Platform.OS === 'ios' && NativeModules.RoomScanDiagnostic?.enCours
      ? NativeModules.RoomScanDiagnostic.enCours()
      : Promise.resolve(false),
};

/**
 * L'ÉMETTEUR DU MODE DIAGNOSTIC — `debut` (la session démarre), `envoyer`
 * (voir `EnvoiDiagnostic`) et `jete` (la session est abandonnée). Émetteur à part, comme le télémètre : un module
 * d'événements n'émet que pour lui-même.
 */
export const diagnosticEvents = new NativeEventEmitter(
  Platform.OS === 'ios' ? NativeModules.RoomScanDiagnostic : undefined,
);

/** Une réponse par mur lu en direct. Mètres, repère de la session ARKit (Y en haut). */
export interface LectureEnDirect {
  /** Stable d'une lecture à l'autre, même si RoomPlan renomme le mur. */
  cle: string;
  /** Un « retour » ne s'affiche pas : son lecteur est éteint tant que le contre-expert ne l'a pas admis. */
  quoi: 'coffre' | 'retour';
  etat: 'sur' | 'aVoir' | 'rien';
  /** Si « sur » : la boîte entière, son centre, l'axe de sa largeur à plat, ses trois mesures. */
  volume?: { centre: [number, number, number]; axe: [number, number]; largeur: number; hauteur: number; avance: number };
  /** Si « aVoir » : l'endroit qui manque, et ce qu'on y cherche. */
  manque?: { centre: [number, number, number]; axe: [number, number]; largeur: number; quoi: 'plafond' | 'dessous' };
}

export const RoomScan = {
  /** false = pas de LiDAR (iOS) ou pas d'ARCore (Android). */
  isSupported: (): Promise<boolean> =>
    RoomScanModule ? RoomScanModule.isSupported() : Promise.resolve(false),

  start: (): Promise<void> => RoomScanModule.startRoomScan(),

  /**
   * UN PASSAGE DE PLUS, réuni au relevé déjà fait.
   *
   * Le logement se scanne alors pièce par pièce : `StructureBuilder`
   * (iOS 17) aligne les passages en une structure unique, au lieu de
   * laisser recoller les murs à la main. Rejette sous iOS 16 — l'app
   * garde alors le geste manuel « Ajouter une pièce ».
   *
   * Rend vrai s'il cherche d'abord la pièce d'avant : voir 'onRaccord'.
   */
  startAdditional: (): Promise<boolean | void> =>
    RoomScanModule?.startAdditionalScan
      ? RoomScanModule.startAdditionalScan()
      : Promise.reject(new Error('Non disponible sur cet appareil')),

  /** Autorisation caméra : 'granted' | 'denied' | 'undetermined'. */
  cameraStatus: (): Promise<'granted' | 'denied' | 'undetermined'> =>
    RoomScanModule?.cameraStatus
      ? RoomScanModule.cameraStatus()
      : Promise.resolve('granted'),

  requestCamera: (): Promise<boolean> =>
    RoomScanModule?.requestCamera
      ? RoomScanModule.requestCamera()
      : Promise.resolve(true),

  /** Torche pendant le scan (false si l'appareil n'en a pas). */
  setTorch: (on: boolean): Promise<boolean> =>
    RoomScanModule?.setTorch ? RoomScanModule.setTorch(on) : Promise.resolve(false),

  /** Arrête, post-traite et exporte. Compte quelques secondes sur iOS. */
  stop: (): Promise<ScanResult> => RoomScanModule.stopRoomScan(),

  pause: (): void => RoomScanModule.pauseRoomScan(),
  /**
   * La croix « Abandonner » : la session s'éteint pour de bon, rien ne
   * s'assemble. Un binaire d'avant cette méthode retombe sur la pause.
   */
  abandon: (): void =>
    RoomScanModule?.abandonRoomScan ? RoomScanModule.abandonRoomScan() : RoomScanModule.pauseRoomScan(),
  resume: (): void => RoomScanModule.resumeRoomScan(),
  /**
   * CE QUE LE LECTEUR DE COFFRES A COMPRIS PENDANT LE SCAN : l'écran allume le
   * coffre et dit son nom, ou entoure ce qui manque. Seulement les murs
   * relus : un mur absent garde ce qu'on en montrait. Un binaire d'avant l'ignore.
   */
  montrerEnDirect: (lectures: LectureEnDirect[]): void => RoomScanModule?.montrerEnDirect?.(lectures),

  /**
   * LE RELEVÉ D'UN SCAN COUPÉ NET (l'app s'est fermée en plein balayage), tel
   * que le natif l'a recopié toutes les dix secondes : un `ScanResult` en
   * JSON, sans couleurs ni reliefs, et l'heure de la copie (`at`). Rendu deux
   * fois au plus, sauf `garderLeSecours`. `null` : rien à reprendre, un scan est en cours, ou un
   * binaire d'avant.
   */
  prendreLeSecours: (): Promise<string | null> =>
    RoomScanModule?.prendreLeSecours ? RoomScanModule.prendreLeSecours() : Promise.resolve(null),
  /** Le plan est sur le disque : la copie de secours s'efface. */
  effacerLeSecours: (): void => RoomScanModule?.effacerLeSecours?.(),
  /** Le disque n'a pas voulu du plan : la copie se relira au prochain lancement, comme neuve. */
  garderLeSecours: (): void => RoomScanModule?.garderLeSecours?.(),

  /**
   * ON REFAIT LE DERNIER SCAN — à appeler juste avant `start` ou
   * `startAdditional`. L'iPhone garde les passages du plan : sans ça, la pièce
   * refaite se réunissait à celle qu'on refait, ratée comprise. Ils attendent
   * sous ce numéro. `false` : un binaire d'avant, qui n'a rien gardé.
   */
  mettreDeCote: (jeton: number): boolean => {
    if (!RoomScanModule?.mettreDeCoteLeScan) return false;
    RoomScanModule.mettreDeCoteLeScan(jeton);
    return true;
  },
  /** Le plan reprend les passages gardés sous ce numéro, et la pièce suivante se raccordera encore. */
  reprendreDeCote: (jeton: number): void => RoomScanModule?.reprendreDeCote?.(jeton),
  /** Oublie tout ce qui attendait, sauf ces numéros. */
  garderDeCote: (jetons: number[]): void => RoomScanModule?.garderDeCote?.(jetons),

  /**
   * Photo de repérage : l'appareil photo du système, puis DEUX choses — le
   * chemin du fichier de cache écrit dans Documents, et l'identifiant
   * durable de l'image dans la photothèque de l'utilisateur.
   *
   * Le cache part avec l'application le jour où on la réinstalle ;
   * l'identifiant, lui, retrouve l'image dans les Photos du téléphone. Il
   * manque quand l'accès à la photothèque a été refusé : la photo vit alors
   * comme avant, le temps que dure l'installation.
   *
   * `null` si l'utilisateur annule ou si l'appareil n'a pas de caméra
   * (simulateur).
   *
   * Rejette `PHOTO_ECRITURE` quand le stockage est plein ; le message vaut
   * « dans-les-photos » si l'image a pu entrer dans la photothèque. Un écran
   * passe par `prendreUnePhoto` (`src/ui/photos.ts`), qui le dit.
   *
   * `acces` dit l'état de l'accès aux Photos après la prise — demandé, en
   * accès complet, à la toute première photo (voir `RoomScanPhoto.swift`) :
   * l'écran explique un refus ou un accès limité (`annoncerAccesPhotos`).
   */
  async takePhoto(): Promise<PriseDePhoto | null> {
    if (Platform.OS !== 'ios' || !NativeModules.RoomScanPhoto) return null;
    // La caméra a pu être refusée au scan : sans cette demande, le
    // sélecteur s'ouvrait sur un écran noir, sans un mot d'explication.
    const etat = await RoomScan.cameraStatus();
    if (etat === 'denied') return null;
    if (etat !== 'granted') {
      const ok = await RoomScan.requestCamera();
      if (!ok) return null;
    }
    return NativeModules.RoomScanPhoto.takePhoto();
  },

  /**
   * Relit une photo de repérage, réduite, en JPEG base64 — de quoi la
   * poser dans un PDF, qui ne sait rien faire d'un chemin de fichier.
   * `null` si le fichier a disparu ou hors iOS.
   */
  readPhoto(path: string, maxSide = 900): Promise<string | null> {
    if (Platform.OS === 'ios' && NativeModules.RoomScanPhoto?.readPhoto) {
      return NativeModules.RoomScanPhoto.readPhoto(path, maxSide);
    }
    return Promise.resolve(null);
  },

  /**
   * LA BOUSSOLE EN DIRECT, pour la couronne cardinale du plan.
   *
   * `startHeading` ouvre le magnétomètre, `heading` donne le cap courant
   * en degrés horaires depuis le nord (`null` si le relèvement n'est pas
   * sûr — téléphone à plat, capteur pas encore prêt), `stopHeading` le
   * referme. À l'appelant de fermer : un magnétomètre qui tourne pour un
   * écran qu'on a quitté ne coûte que de la batterie.
   */
  startHeading(): Promise<boolean> {
    if (Platform.OS === 'ios' && NativeModules.RoomScanHeading) {
      return NativeModules.RoomScanHeading.start();
    }
    return Promise.resolve(false);
  },

  stopHeading(): Promise<boolean> {
    if (Platform.OS === 'ios' && NativeModules.RoomScanHeading) {
      return NativeModules.RoomScanHeading.stop();
    }
    return Promise.resolve(false);
  },

  heading(): Promise<number | null> {
    if (Platform.OS === 'ios' && NativeModules.RoomScanHeading) {
      return NativeModules.RoomScanHeading.heading();
    }
    return Promise.resolve(null);
  },

  /** Efface des photos de repérage (chemins rendus par `takePhoto`). */
  deletePhotos(paths: string[]): Promise<number> {
    if (Platform.OS === 'ios' && NativeModules.RoomScanPhoto) {
      return NativeModules.RoomScanPhoto.deletePhotos(paths);
    }
    return Promise.resolve(0);
  },

  /*
    LE TÉLÉMÈTRE LASER.

    La radio ne s'ouvre QUE pendant que la feuille du télémètre est à
    l'écran : chercher en permanence viderait la batterie pour un outil
    qu'on sort trois fois par mois, et ferait apparaître la demande
    d'autorisation Bluetooth au premier lancement de l'application.

    Sans module natif (Android, simulateur), tout rend `false` sans lever :
    la feuille dira simplement qu'aucun télémètre n'est joignable.
  */
  /** Ouvre la radio et cherche les télémètres à portée. */
  laserChercher(): Promise<boolean> {
    if (Platform.OS === 'ios' && NativeModules.RoomScanLaser) {
      return NativeModules.RoomScanLaser.chercher();
    }
    return Promise.resolve(false);
  },

  /** Ferme la radio. À appeler dès que la feuille se referme. */
  laserArreter(): Promise<boolean> {
    if (Platform.OS === 'ios' && NativeModules.RoomScanLaser) {
      return NativeModules.RoomScanLaser.arreter();
    }
    return Promise.resolve(false);
  },

  /** Se connecte au télémètre choisi ; ses mesures arrivent ensuite seules. */
  laserConnecter(id: string): Promise<boolean> {
    if (Platform.OS === 'ios' && NativeModules.RoomScanLaser) {
      return NativeModules.RoomScanLaser.connecter(id);
    }
    return Promise.resolve(false);
  },

  laserDeconnecter(): Promise<boolean> {
    if (Platform.OS === 'ios' && NativeModules.RoomScanLaser) {
      return NativeModules.RoomScanLaser.deconnecter();
    }
    return Promise.resolve(false);
  },

  /**
   * Efface les modèles 3D (`scan-….usdz`) qu'aucun scan ne réclame plus, et
   * rend les octets libérés.
   *
   * On donne la liste des modèles À GARDER, jamais celle à effacer : les
   * versions précédentes de l'app n'effaçaient aucun modèle, et leurs
   * orphelins — un par relevé, plusieurs mégaoctets pièce — dorment encore
   * dans les Documents. Personne ne connaît leurs chemins ; les nommer un
   * par un serait donc impossible. Le natif, lui, sait ce qu'il trouve.
   */
  cleanModels(gardes: string[]): Promise<number> {
    if (Platform.OS === 'ios' && NativeModules.RoomScanPhoto?.cleanModels) {
      return NativeModules.RoomScanPhoto.cleanModels(gardes);
    }
    return Promise.resolve(0);
  },

  /** iOS : écrit le PDF (base64) en fichier temporaire et ouvre le partage. */
  sharePDF: (base64: string, filename: string): Promise<boolean> => {
    if (!NativeModules.RoomScanExport) {
      return Promise.reject(new Error('Export PDF disponible sur iOS uniquement'));
    }
    return NativeModules.RoomScanExport.sharePDF(base64, filename);
  },

  /**
   * iOS : chaque feuille du PDF en JPEG (base64), à la largeur demandée. Le
   * flou et le filigrane, quand ils sont demandés, sont gravés dans l'image
   * par le natif. `null` sans le natif : l'écran montre alors le sommaire.
   */
  apercuPdf: (
    base64: string,
    o: { largeur: number; flou: number; filigrane: string; maxPages: number },
  ): Promise<string[] | null> => {
    if (!NativeModules.RoomScanExport?.apercuPdf) return Promise.resolve(null);
    return NativeModules.RoomScanExport.apercuPdf(base64, o.largeur, o.flou, o.filigrane, o.maxPages);
  },

  /**
   * iOS : une part d'une feuille du DERNIER dossier aperçu net (fractions,
   * depuis le coin haut gauche), en JPEG (base64) de `largeur` pixels. `null`
   * sans le natif, ou si le dernier aperçu était flouté.
   */
  apercuPdfZone: (page: number, part: { x: number; y: number; w: number; h: number }, largeur: number): Promise<string | null> => {
    if (page < 0 || !NativeModules.RoomScanExport?.apercuPdfZone) return Promise.resolve(null);
    return NativeModules.RoomScanExport.apercuPdfZone(page, [part.x, part.y, part.w, part.h], largeur);
  },

  /** iOS : rend la mémoire du dossier gardé pour `apercuPdfZone`. */
  oublierApercu: (): void => {
    NativeModules.RoomScanExport?.oublierApercu?.();
  },

  /** iOS : écrit un texte dans un fichier temporaire et ouvre le partage. */
  shareText: (content: string, filename: string): Promise<boolean> => {
    if (!NativeModules.RoomScanExport) {
      return Promise.reject(new Error('Partage disponible sur iOS uniquement'));
    }
    return NativeModules.RoomScanExport.shareText(content, filename);
  },

  /** iOS : partage un fichier local (image, .usdz…) via la feuille de partage. */
  shareFile: (path: string): Promise<boolean> => {
    if (!NativeModules.RoomScanExport) {
      return Promise.reject(new Error('Partage disponible sur iOS uniquement'));
    }
    return NativeModules.RoomScanExport.shareFile(path);
  },
};
