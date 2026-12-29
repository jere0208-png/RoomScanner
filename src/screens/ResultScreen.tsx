import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { constatsDeChute } from '../geometry/chute';
import { BackChevron } from '../components/BackChevron';
import { RetourGlisse } from '../components/RetourGlisse';
import { planJamaisEnregistre, rangerLeTravail } from '../ui/miseDeCote';
import { ChoixOuverture } from '../components/ChoixOuverture';
import {
  ALLEGES_COURANTES,
  HAUTEURS_SOUS_PLAFOND,
  hauteursCourantes,
  largeursCourantes,
  pastilles,
} from '../ui/cotesCourantes';
import {
  ActivityIndicator,
  Animated,
  Image,
  Easing,
  Platform,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { RoomScan, type ObjectData } from 'react-native-room-scan';
import { PLAFOND_BARRE, useTheme } from '../theme';
import { getStyles } from './result/styles';
import { fr } from './result/format';
import { arrondiM2, frM2, pluriel } from '../ui/mots';
import { AddRoomSheet } from './result/AddRoomSheet';
import { PlanViergePage } from './result/PlanViergePage';
import { ElecSheet } from './result/ElecSheet';
import { ExistantSheet } from './result/ExistantSheet';
import { FichePieceSheet } from './result/FichePieceSheet';
import { ficheDeLaPiece, type CircuitConseille } from '../geometry/fichePiece';
import { ancrerElec } from '../geometry/viseur';
import { TravauxSheet } from '../components/TravauxSheet';
import { achats as achatsDe, coutDesAchats, longueurDeCredence, piecesRetenues, travauxDesPieces } from '../geometry/travaux';
import { surfacesHabitables } from '../geometry/habitable';
import { accrocher, texteDeMesure } from '../geometry/regle';
import { PEINTURES, hexDePeinture } from '../ui/peintures';
import { TEINTES_MEUBLES, TEINTE_ORIGINE, cleDeTeinte, hexDeTeinte } from '../ui/habillage';
import { DecorSheet, nomDuMeuble } from '../components/DecorSheet';
import { useReglagesTravaux } from '../store/reglagesTravaux';
import { LaserSheet } from './result/LaserSheet';
import { ExportSheet } from './result/ExportSheet';
import { FurnitureSheet } from './result/FurnitureSheet';
import { PhotoSheet } from './result/PhotoSheet';
import { PeintureSheet } from './result/PeintureSheet';
import { Exploration } from '../components/Exploration';
import { BilanDuReleveCarte } from '../components/BilanDuReleve';
import { useBilanStore } from '../store/bilanStore';
import { voirEnRealiteAugmentee } from '../ui/realiteAugmentee';
import { RenameSheet } from './result/RenameSheet';
import { RoomNameSheet } from './result/RoomNameSheet';
import { Toolbar2D, Toolbar3D } from './result/ResultToolbar';
import {
  FloorplanEditor,
  SuitLeDoigt,
  vueDroiteDuPlan,
  type VuePlan,
  type ViseurPlan,
} from '../components/FloorplanEditor';
import {
  lacherUnMeuble,
  type CadreEcran,
  type SalleCible,
} from '../geometry/lacher';
import type { Pt } from '../geometry/floorplan';
import { SidePill } from '../components/SidePill';
import { Presse } from '../components/Presse';
import { CeilingBar } from '../components/CeilingBar';
import { ObjectBar } from '../components/ObjectBar';
import { SelectionMeublesBar } from '../components/SelectionMeublesBar';
import { TraceMursBar, motDEpaisseur } from '../components/TraceMursBar';
import { pointALaLongueur, type Accroche, type Visee } from '../geometry/traceMurs';
import { estVerrouille } from '../geometry/alignement';
import { estUnCaisson } from '../geometry/caisson';
import { calerDansLaNiche } from '../geometry/niche';
import { completerAuxNormes, corrigerConstat, poserAuxNormes } from '../geometry/auto';
import { ControlePastille } from '../components/ControlePastille';
import { DevisPastille, prixCourt } from '../components/DevisPastille';
import { prixDAchat, prixDuDevis } from '../geometry/mainDOeuvre';
import { cleDuTarif } from '../geometry/prix';
import { entrepriseAImprimer, useEntreprise } from '../store/entreprise';
import { usePrixPro } from '../store/prixPro';
import { useReglagesPose } from '../store/reglagesPose';
import { ChoixScan } from '../components/ChoixScan';
import { RoomBar } from '../components/RoomBar';
import { AnimationDeMesure } from '../components/AnimationDeMesure';
import { StripBar } from '../components/StripBar';
import {
  PILL_CELL_H,
  PILL_GAP,
  ToolPill,
} from '../components/ToolPill';
// Une icône, un module : l'import groupé de Lucide faisait entrer ses
// quelque 1 770 icônes dans l'application, évaluées à l'ouverture du plan.
import ChevronsUpDown from 'lucide-react-native/icons/chevrons-up-down';
import Svg, { Path as Trace } from 'react-native-svg';
import { SOLAIRES } from '../ui/solaires';
import { NATURES_MUR, estDevinee, libelleNature, natureDe } from '../geometry/natureMurs';
import { PastilleNature } from '../components/PastilleNature';
import {
  DEFAULT_VIEW3D,
  Iso3DView,
  type View3DParams,
} from '../components/Iso3DView';
import { gesteDeVue, libelleDuGeste, vueApres, vueEntre } from '../ui/vueMaquette';
import { reduireLesAnimations } from '../ui/useReduceMotion';
import {
  fitsInRoom,
  meubleDansLaPiece,
  posesDeMur,
  posesEnT,
  normaleSortante,
  murNeufCote,
  coupeDePiece,
  ecartsAuxMurs,
  centrePourEcart,
  type SaisieCoupe,
  ouvertureCotee,
  type SaisieOuverture,
  EPAISSEURS,
  epaisseurDe,
  type PoseDeMur,
  type SaisieMurNeuf,
  planFrameAngle,
  WALL_T,
  filtrerAuNiveau,
  altitudesDesNiveaux,
  nomDuNiveau,
  abregerNiveau,
  niveauDe,
  niveauxPresents,
  murPorteurDe,
  wallQuadsOf,
  roomExtent,
  hauteurDeLaPiece,
  roomParts,
  segLength,
  totalArea,
  toFootprint,
  meublesQuiSeChevauchent,
  type RoomPart,
  solDesMurs,
  niveauDeReference,
  etendueDeLaPiece,
  estDessine,
  longueurCotee,
} from '../geometry/floorplan';
import { hasCapturedColors, pointInPolygon } from '../geometry/appearance';
import { planRoutes } from '../geometry/elecplan';
import { chiffrerLePlan, constatsDuLogement, listeDuLogement } from '../geometry/devisplan';
import { fixtureMarks } from '../geometry/schema';
import {
  wetZones,
} from '../geometry/volumes';
import { buyingList, pullSchedule } from '../geometry/conduits';
import { frCategory, meridienneDe } from '../geometry/furniture';
import { pieceDuMeubleDansLePlan } from '../geometry/exploration';
import {
  battantsDesPortes,
  meublesQuiBloquent,
  nomDeLaPorte,
  passageDuMeuble,
} from '../geometry/passage';
import { familleDeLaPiece, type CatalogItem } from '../geometry/catalogue';
import { buildObj, buildObjMaison, objFilename } from '../export/model3d';
import { checkPlan } from '../geometry/diagnostics';
import {
  checkElectrical,
  planCircuits,
  priseDeCuisine,
  plansDeTravailParMur,
  logementEntier,
  constatsDePose,
  fixturePlacement,
  alimentationsAPrevoir,
  avecEauRelevee,
  materialList,
  volumesDesAppareils,
  roomInputsOf,
  wallToRooms,
} from '../geometry/nfc15100';
import { TableauFiniSheet } from '../components/TableauFiniSheet';
import { useTableauDeReference } from '../store/tableauDeReference';
import { circuitsDuLogement } from '../geometry/tableauFini';
import { buildMaterialPdf, materialFilename, toBase64 } from '../export/pdf';
import { buildMetreCsv, metreFilename, type RoomMetre } from '../export/csv';
import { buildDxf, dxfFilename } from '../export/dxf';
import {
  FIXTURES,
  COMMANDES_MURALES,
  interiorSide,
  wallFace,
  faceXofT,
  type Fixture,
  type FixtureKind,
  pieceDuCote,
} from '../geometry/electrical';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NOM_PIECE_MAX, cleDuDernierRetour, duReleve, niveauDeDepart, nomDePieceLibre, nomDeVersion, useScanStore, type TraceEnCours } from '../store/scanStore';
import { useAccountStore, useImageSansLogo } from '../store/accountStore';
import { demarrerComplement, demarrerEtage, lancerUnScan } from '../native/useRoomScan';
import { DiagnosticSheet, type Constat } from '../components/DiagnosticSheet';
import { EnAttente } from '../components/PendingPill';
import {
  CEILINGS,
  spreadPoints,
  type CeilingKind,
  type SpotAxis,
} from '../geometry/ceiling';
import { haptic } from '../ui/haptic';
import { annoncerAccesPhotos } from '../ui/photos';
import { CeilingIcon } from '../components/CeilingIcon';
import { rubanLeLongDuMur, rubanPeripherique, rubanSousLesMeubles } from '../geometry/ruban';
import {
  BORNES_ALLEGE,
  BORNES_HAUTEUR,
  BORNES_MENUISERIE,
  BORNES_MUR,
  BORNES_PIECE,
  lireCentimetres,
  lireMetres,
  verifierCentimetres,
  verifierMetres,
} from '../ui/saisieCote';
import { PAS_ROTATION, RecalageBar } from '../components/RecalageBar';
import {
  CoupeSheet,
  MurNeufSheet,
  OuvertureSheet,
  lireCote,
} from '../components/MurNeufSheet';
import {
  ActionSheet,
  PromptSheet,
  type ActionData,
  type PromptData,
} from '../components/Sheet';
import { alerte } from '../ui/alerte';
import { signaler } from '../ui/panne';
import { ficheElec } from './result/ficheElec';
import { astuce, useAstuce } from '../ui/astuce';
import { teinteDePorteSuivante } from '../ui/teintesPortes';
import { celebrerSiAuxNormes, resetCelebration } from '../ui/auxNormes';
import { useModeElec, useUsage } from '../store/usage';
import { usePremieresFois } from '../store/premieresFois';
import { useFigePendantLeGeste } from '../store/geste';
import { direLeRetour } from '../store/libelleDuGeste';
import { poserLeRecadreur, useRecadrage } from '../store/recadrage';

type Tab = '2d' | '3d';


/**
 * Ce qui peut COMMANDER vit désormais dans `electrical.ts`
 * (`COMMANDES_MURALES`) : le magasin garde le même savoir pour refuser un
 * lien impossible, et deux listes finiraient par diverger.
 */

/** Le saut de ligne des rapports, ecrit une fois. */
const SAUT = String.fromCharCode(10);

/** Des listes vides STABLES : un `[]` écrit dans le rendu redessinerait le plan à chaque fois. */
const SANS_PHOTOS: never[] = [];
const SANS_NOTES: never[] = [];
/**
 * Le temps de calme après la dernière retouche avant d'enregistrer : assez
 * pour qu'un glissé de mur ne s'écrive pas à chaque image, assez court pour
 * qu'on ne perde rien en quittant l'app sur-le-champ.
 */
const ENREGISTREMENT_AUTO_MS = 1500;

/** Les pastilles du plan font 34 pt : leur zone de toucher va jusqu'à 44
 *  (revue « Bernard »). */
const HIT_PASTILLE = { top: 5, bottom: 5, left: 4, right: 4 };

/**
 * Le nom d'un niveau sur son onglet : « RDC », « 1er étage », « Sous-sol ».
 * Le rez-de-chaussée s'abrège (le mot entier ne tient pas à côté de deux
 * autres) ; les étages se disent en clair — « R+1 » ne se lit que quand on
 * sait déjà.
 */
export function nomCourtDuNiveau(n: number): string {
  return n === 0 ? 'RDC' : nomDuNiveau(n);
}

/** Les pastilles du haut et la rangée d’outils du bas, posées sur le plan (pt). */
const MARGES_DU_PLAN = { haut: 48, bas: 170 };

/** Les pièces que la légende de l'image partagée nomme, au plus. */
const PIECES_DE_LA_LEGENDE = 14;

/**
 * LA LÉGENDE DE L'IMAGE DIT CE QU'ELLE TAIT — revue « immobilier » : au-delà
 * de quatorze pièces, les suivantes disparaissaient sans un mot, et le total
 * ne se refaisait plus avec la liste. Les premières, et « + 3 autres pièces ».
 */
export function lignesDeLaLegende<T>(lignes: T[], max = PIECES_DE_LA_LEGENDE): { lignes: T[]; autres: string | null } {
  const reste = lignes.length - max;
  return {
    lignes: reste > 0 ? lignes.slice(0, max) : lignes,
    autres: reste > 0 ? `+ ${reste} autre${reste > 1 ? 's' : ''} pièce${reste > 1 ? 's' : ''}` : null,
  };
}

/**
 * LA PASTILLE « RECADRER » se rend SEULE quand le plan devient recadrable
 * (voir `store/recadrage`) : l'écran entier ne se rend pas au lâcher d'un
 * geste pour elle. La rangée qui la porte se mesure (`onLayout`) : si elle
 * déborde, elle se resserre d'un cran comme pour toute autre pastille.
 */
function PastilleRecadrer({
  style,
  teinte,
}: {
  style: React.ComponentProps<typeof TouchableOpacity>['style'];
  teinte: string;
}) {
  const recadrer = useRecadrage((s) => s.recadrer);
  if (!recadrer) return null;
  return (
    <TouchableOpacity
      style={style}
      hitSlop={HIT_PASTILLE}
      accessibilityLabel="Recadrer"
      accessibilityHint="Remettre le plan droit et entier à l’écran"
      onPress={() => {
        haptic('leger');
        recadrer();
      }}>
      <Svg width={18} height={18} viewBox="0 0 24 24">
        <Trace d={SOLAIRES.centrer} fill={teinte} fillRule="evenodd" />
      </Svg>
    </TouchableOpacity>
  );
}

/**
 * UNE MESURE DU BANDEAU, À VOIX HAUTE — « 45,8 mètres carrés habitables ».
 *
 * Les abréviations du bandeau sont faites pour l'œil, pas pour l'oreille :
 * « ≈ », « m² », « hab. », « élec. » se disent en toutes lettres.
 */
export function libelleDeMesure(valeur: string, libelle: string): string {
  const v = valeur.replace(/^≈\s*/, 'environ ');
  const l = libelle
    .replace(/m²/g, 'mètres carrés')
    .replace(/\bhab\./g, 'habitables')
    .replace(/élec\./g, 'points électriques');
  return `${v} ${l}`;
}

export function ResultScreen() {
  /**
   * CE QUE LE SYSTÈME OCCUPE EN BAS, et qu'on lui laisse.
   *
   * La barre d'outils touchait le bord : sur un iPhone récent, l'indicateur
   * d'accueil traversait les mots « Meubles » et « Surfaces ». Toutes les
   * applications réservent cette bande ; on fait pareil, en la demandant au
   * système plutôt qu'en la codant en dur.
   */
  const marges = useSafeAreaInsets();
  const basSysteme = Math.max(marges.bottom, 10);
  /*
    UNE SAUVEGARDE PERDUE SE DIT TOUT DE SUITE.

    Le stockage d'un téléphone se remplit, et un relevé chargé en photos peut
    ne pas s'écrire. L'échec était avalé en silence : on repartait du chantier
    en croyant son dossier enregistré. C'est le seul défaut de cette
    application qui pouvait coûter une visite entière.
  */
  const panne = useScanStore((st) => st.panne);
  useEffect(() => {
    if (!panne) return;
    /*
      LA PANNE DIT QUOI FAIRE. Le message brut du système — « NSFileWriteOut
      OfSpaceError » et ses cousins — n'apprenait rien à personne. Il est
      toujours là, derrière la consigne, entre parenthèses.
    */
    const dit = signaler('enregistrement', panne.message, 'result');
    alerte(dit.titre, dit.message, [
      {
        label: 'Compris',
        onPress: () => useScanStore.getState().oublierPanne(),
      },
    ]);
  }, [panne]);
  const { width: winLargeur } = useWindowDimensions();
  /*
    COMBIEN DE CALQUES TIENNENT SUR LA LIGNE DU BAS ?

    La carte du plan occupe la largeur de l'écran moins les douze points de
    marge de la page, de chaque côté. On la calcule plutôt que de la mesurer :
    un `onLayout` posé sur cette carte-là — qui est une vue animée, pilotée
    par le fil natif — déclenche un rendu en plein milieu de la bascule
    2D/3D, et l'animation se retrouve à écrire dans un nœud déjà démonté.
    La hauteur de la pile d'actions, elle, se mesure sans risque : c'est une
    vue ordinaire.
  */
  const carteW = Math.max(0, winLargeur - 24);
  const [hActions, setHActions] = useState(0);
  /** Ce que la colonne d'actions occupe VRAIMENT en largeur. */
  const [wActions, setWActions] = useState(0);
  /** Le cran de resserrement mesuré de la rangée du haut — voir `cranRangee`. */
  const [mesureRangee, setMesureRangee] = useState({ cle: '', cran: 0 });
  /**
   * TROIS ÉTAGES AU BAS DE LA CARTE, ET RIEN QUI DÉBORDE.
   *
   * Le blanc du plan descend maintenant jusqu'au bord de la carte — c'est
   * lui le fond des commandes. On remonte donc chaque étage à la main :
   * la marge système d'abord (la barre d'accueil de l'iPhone), puis la
   * rangée des calques, puis le bandeau contextuel au-dessus d'elle.
   * Auparavant la carte portait cette marge en PADDING : le blanc s'arrêtait
   * plus haut, et les pastilles tombaient sur le gris de la page.
   */
  const ligneOutils = basSysteme + 8;
  /*
    LE BANDEAU SE POSE AU-DESSUS DE LA RANGÉE, une cellule et un écart plus
    haut. Il comptait aussi le peigne « Afficher » (relevé du patron : « le
    bloc en bas cache le "Afficher" ») ; le peigne est parti (revue des
    « découvreurs » : des traits qui ne faisaient que décorer), sa place
    avec lui.
  */
  const ligneBandeau = ligneOutils + PILL_CELL_H + PILL_GAP;
  const tousLesMurs = useScanStore((s) => s.walls);
  const tousLesMeubles = useScanStore((s) => s.objects);
  const scanName = useScanStore((s) => s.scanName);
  /** L'appareil sait-il scanner ? `null` tant que l'accueil n'a pas vérifié. */
  const scanSupporte = useScanStore((s) => s.supported);
  /*
    LE NOMBRE DE PLANS ET L'ÉTAT DU PLAN OUVERT, PAS TOUTE LA BIBLIOTHÈQUE —
    relevé de l'expert performance : l'écran lisait `saves` entier, et toute
    écriture de la bibliothèque le redessinait en entier (reprise du compte
    au lancement, plans migrés, copie, corbeille, purge, synchronisation),
    même quand le plan ouvert n'avait pas bougé. Il n'en lit que trois
    valeurs simples : le compte (la fête du premier plan), la date et la
    corbeille du plan ouvert (« Dernière MAJ »). `null` : pas de plan ouvert
    enregistré. Les noms, eux, se lisent au moment voulu (`getState`).
  */
  const nombreDePlans = useScanStore((s) => s.saves.length);
  const majDuPlanOuvert = useScanStore(
    (s) => s.saves.find((x) => x.id === s.currentSaveId)?.updatedAt ?? null,
  );
  const planOuvertALaCorbeille = useScanStore((s) => {
    const x = s.saves.find((y) => y.id === s.currentSaveId);
    return x ? !!x.supprimeLe : null;
  });
  const toutesLesPhotos = useScanStore((s) => s.photos);
  const removePhoto = useScanStore((s) => s.removePhoto);
  const currentSaveId = useScanStore((s) => s.currentSaveId);
  const setWallLength = useScanStore((s) => s.setWallLength);
  const renameCurrent = useScanStore((s) => s.renameCurrent);
  const saveAsCopy = useScanStore((s) => s.saveAsCopy);
  const dirty = useScanStore((s) => s.dirty);
  const commitCurrent = useScanStore((s) => s.commitCurrent);
  const showFurniture = useScanStore((s) => s.showFurniture);
  const setShowFurniture = useScanStore((s) => s.setShowFurniture);
  const toutesLesPieces = useScanStore((s) => s.rooms);
  const removeRoom = useScanStore((s) => s.removeRoom);
  const duplicateRoom = useScanStore((s) => s.duplicateRoom);
  const resizeRoom = useScanStore((s) => s.resizeRoom);
  const addOpening = useScanStore((s) => s.addOpening);
  const resultOrigin = useScanStore((s) => s.resultOrigin);
  const removeObject = useScanStore((s) => s.removeObject);
  const resizeObject = useScanStore((s) => s.resizeObject);
  const setRoomName = useScanStore((s) => s.setRoomName);
  const setRoomHeight = useScanStore((s) => s.setRoomHeight);
  const setWallHeight = useScanStore((s) => s.setWallHeight);
  const setObjectHeight = useScanStore((s) => s.setObjectHeight);
  const mergeRooms = useScanStore((s) => s.mergeRooms);
  const splitRoom = useScanStore((s) => s.splitRoom);
  const removeWall = useScanStore((s) => s.removeWall);
  const undo = useScanStore((s) => s.undo);
  const canUndo = useScanStore((s) => s.canUndo);
  const canRedo = useScanStore((s) => s.canRedo);
  const redo = useScanStore((s) => s.redo);
  const toutesLesOuvertures = useScanStore((s) => s.openings);
  const toutLAppareillage = useScanStore((s) => s.fixtures);
  const addFixture = useScanStore((s) => s.addFixture);
  const toutLePlafond = useScanStore((s) => s.ceiling);
  // Ce qui vaut pour le LOGEMENT se cherche à tous les niveaux (revue « Mehdi »).
  /*
    CE QUI SE COMPTE SUR TOUT LE LOGEMENT — tableau, DAAF, RJ45, circuits
    spécialisés, cuisson —, tous niveaux confondus (revues « Mehdi » et
    « Nadia ») : voir `logementEntier`.
  */
  const tousLesAppareils = toutLAppareillage;
  const toutesLesPiecesDuLogement = useScanStore((s) => s.rooms);
  const logement = useMemo(
    () => logementEntier(toutesLesPiecesDuLogement, tousLesAppareils, toutLePlafond),
    [toutesLesPiecesDuLogement, tousLesAppareils, toutLePlafond],
  );
  /*
    L'ÉCRAN NE MONTRE QU'UN ÉTAGE.

    Superposés, deux niveaux donnent un plan illisible : les murs du haut
    traversent les pièces du bas, le métré compte double, et le contrôle des
    normes cherche l'interrupteur d'entrée d'une chambre parmi les murs du
    rez-de-chaussée. Tout ce que l'écran manipule est donc filtré ICI, à la
    source — une seule fois, plutôt qu'à chacun des cinquante endroits qui
    lisent ces listes, où l'oubli serait certain.

    La sauvegarde et l'export, eux, gardent le bâtiment entier : ils partent
    du magasin, pas de cet écran.
  */
  const niveauCourant = useScanStore((s) => s.niveauCourant);
  const { walls, openings, rooms, fixtures, photos, objects, ceiling } =
    useMemo(
      () =>
        filtrerAuNiveau(
          {
            walls: tousLesMurs,
            openings: toutesLesOuvertures,
            rooms: toutesLesPieces,
            fixtures: toutLAppareillage,
            photos: toutesLesPhotos,
            objects: tousLesMeubles,
            ceiling: toutLePlafond,
          },
          niveauCourant,
        ),
      [
        tousLesMurs,
        toutesLesOuvertures,
        toutesLesPieces,
        toutLAppareillage,
        toutesLesPhotos,
        tousLesMeubles,
        toutLePlafond,
        niveauCourant,
      ],
    );
  /** Les étages du dossier, du haut vers le bas — le sélecteur les montre. */
  const niveaux = useMemo(() => {
    const ns = niveauxPresents(tousLesMurs, toutesLesPieces);
    // Le niveau qu'on dessine existe avant sa première pièce : la pastille le montre.
    return ns.includes(niveauCourant) ? ns : [...ns, niveauCourant].sort((a, b) => b - a);
  }, [tousLesMurs, toutesLesPieces, niveauCourant]);
  /*
    LE FILIGRANE DU NIVEAU DU DESSOUS.

    On ne recale pas un étage sur du vide : sans le plan du dessous en
    transparence, rien ne dit où tombe la cage d'escalier. C'est le seul
    repère commun entre deux relevés qu'ARKit a démarrés à deux endroits
    différents.
  */
  // Le dessous, ou à défaut le dessus : la cave se cale sur le rez-de-chaussée.
  const niveauRef = niveauDeReference(niveaux, niveauCourant);
  const filigrane = useMemo(
    () => (niveauRef === null ? [] : tousLesMurs.filter((w) => niveauDe(w) === niveauRef)),
    [tousLesMurs, niveauRef],
  );
  const addCeiling = useScanStore((s) => s.addCeiling);
  const notes = useScanStore((s) => s.notes);
  const addNote = useScanStore((s) => s.addNote);
  const moveNote = useScanStore((s) => s.moveNote);
  const editNote = useScanStore((s) => s.editNote);
  const removeNote = useScanStore((s) => s.removeNote);
  const addRoomBox = useScanStore((s) => s.addRoomBox);
  const addRoomLibre = useScanStore((s) => s.addRoomLibre);
  const arreterPiece = useScanStore((s) => s.arreterPiece);
  const moveRoom = useScanStore((s) => s.moveRoom);
  const removeCeiling = useScanStore((s) => s.removeCeiling);
  const moveCeiling = useScanStore((s) => s.moveCeiling);
  const setCeilingRow = useScanStore((s) => s.setCeilingRow);
  const removeCeilingRow = useScanStore((s) => s.removeCeilingRow);
  const toggleCeilingCommand = useScanStore((s) => s.toggleCeilingCommand);
  // L'arrivage du scan : lu ICI, avec les autres liaisons — un hook après
  // un retour anticipé casse l'ordre des hooks.
  const arrivage = useScanStore((s) => s.arrivage);
  const moveFixture = useScanStore((s) => s.moveFixture);
  const resizeOpening = useScanStore((s) => s.resizeOpening);
  const removeOpening = useScanStore((s) => s.removeOpening);
  const setAllege = useScanStore((s) => s.setAllege);
  const setOpeningType = useScanStore((s) => s.setOpeningType);
  const addObject = useScanStore((s) => s.addObject);
  const rotateObject = useScanStore((s) => s.rotateObject);

  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const selectedObject = objects.find((o) => o.id === selectedObjectId) ?? null;
  /*
    PLUSIEURS MEUBLES CHOISIS — manque proposé par l'agent testeur MEUBLES :
    « aligner ou répartir plusieurs meubles d'un coup ». `null` : on choisit
    un meuble à la fois, comme avant. Les meubles qui disparaissent (annuler,
    retirer) sortent de la sélection d'eux-mêmes.
  */
  const [meublesChoisisBruts, setMeublesChoisis] = useState<string[] | null>(null);
  const meublesChoisis = useMemo(
    () => (meublesChoisisBruts ? meublesChoisisBruts.filter((id) => objects.some((o) => o.id === id)) : null),
    [meublesChoisisBruts, objects],
  );
  /**
   * Renonce au meuble qu'on vient de poser.
   *
   * C'est un geste EXPLICITE — la croix de la fiche —, jamais un effet de
   * bord d'un appui sur le plan : supprimer ce qu'on tient parce que le
   * doigt a manqué la poignée de six pixels serait insupportable.
   */
  const cancelObject = () => {
    if (draftObject) removeObject(draftObject);
    setDraftObject(null);
    setSelectedObjectId(null);
  };

  /**
   * RETIRER UN MEUBLE VERROUILLÉ SE CONFIRME — le verrou dit « je tiens à
   * celui-là » ; il n'empêche pas de le retirer, il le fait demander.
   */
  const retirerLeMeuble = (id: string, retirer: () => void) => {
    const o = objects.find((x) => x.id === id);
    if (!estVerrouille(o)) {
      retirer();
      return;
    }
    alerte('Retirer ce meuble verrouillé ?', 'Il était verrouillé pour ne pas bouger par accident.', [
      { label: 'Garder' },
      { label: 'Retirer', danger: true, onPress: retirer },
    ]);
  };

  /**
   * Valider, c'est ADOPTER le meuble : il cesse d'être provisoire.
   *
   * Les cotes, elles, sont déjà posées — chacune part vers le magasin
   * quand on la valide dans sa feuille. Il n'y a donc plus rien à lire ici
   * au moment de fermer, et plus de clavier à congédier.
   */
  const setScreen = useScanStore((s) => s.setScreen);
  const lierPlafond = useScanStore((s) => s.lierPlafond);
  const delierPlafond = useScanStore((s) => s.delierPlafond);
  const gammeDevis = useScanStore((s) => s.gammeDevis);
  const devisEcartes = useScanStore((s) => s.devisEcartes);
  const devisQuantites = useScanStore((s) => s.devisQuantites);
  const devisAjouts = useScanStore((s) => s.devisAjouts);
  const devisPrix = useScanStore((s) => s.devisPrix);
  const devisLignesLibres = useScanStore((s) => s.devisLignesLibres);
  const devisHeures = useScanStore((s) => s.devisHeures);
  const devisTva = useScanStore((s) => s.devisTva);
  const coefficientVente = useEntreprise((e) => e.coefficient);
  const tarifPro = usePrixPro((p) => p.tarif);
  const reset = useScanStore((s) => s.reset);
  const teinte = useTheme();
  const styles = getStyles(teinte);
  /*
    LA ZONE RÉSERVÉE DE LA COLONNE D'ACTIONS.

    Relevé du patron, trait rouge tracé sur la capture : le bandeau du mur
    passait SOUS « Enregistrer / Annuler / Édition », et son dernier bouton
    se lisait tranché par une pastille bleue. La réserve valait
    soixante-deux points écrits en dur — un pari sur la largeur d'une
    colonne qui grandit avec ses mots : « Enregistrer » est plus long
    qu'« Édition ».

    On MESURE donc ce qu'elle occupe (le même `onLayout` qui donne déjà sa
    hauteur), et tout ce qui vit à sa gauche s'arrête là, plus un vrai
    blanc : deux blocs qui se frôlent se lisent comme un seul.
  */
  const garde = Math.max(62, wActions + 10);
  // Les bandeaux contextuels se posent au-dessus de la rangée de calques.
  const stylesBarres = useMemo(
    () => ({
      ...styles,
      wallStrip: [styles.wallStrip, { bottom: ligneBandeau, marginRight: garde }],
      /*
        LA CARTE REÇOIT SES MESURES ICI — c'est le seul endroit qui les
        connaisse : le pied réel de l'écran (au-dessus de la rangée
        d'outils) et la largeur VRAIE de la colonne d'actions.

        `maxWidth` remplace le `right` : la carte épouse son contenu (relevé
        du patron, « trop de marge blanche sur son bloc ») mais ne peut pas
        déborder sous la colonne.
      */
      /*
        SUR LA LIGNE DES OUTILS, DE BORD À BORD JUSQU'À LA COLONNE — voir
        `carteOuverte` : la carte remplace la rangée, elle ne s'y empile plus.
      */
      bandeau: [
        styles.bandeau,
        {
          bottom: ligneOutils,
          right: garde,
          maxWidth: Math.max(200, winLargeur - 12 - garde),
        },
      ],
      editBar: [
        styles.editBar,
        { bottom: ligneOutils, maxWidth: Math.max(200, winLargeur - 12 - garde) },
      ],
    }),
    [styles, ligneBandeau, ligneOutils, garde, winLargeur],
  );


  const [tab, setTab] = useState<Tab>('2d');
  /** Calque des cheminements de gaines (métré à l'appui). */
  const [showRoutes, setShowRoutes] = useState(false);
  /*
    L'APPAREILLAGE SE COUPE, mais il revient allumé.

    C'est le sujet de l'application : on ouvre un relevé pour voir ses
    prises. Le calque est donc local à l'écran et repart allumé à chaque
    ouverture — l'éteindre est un geste ponctuel, « pour voir dessous », pas
    un réglage qu'on garde et qu'on oublie.
  */
  const [showFixtures, setShowFixtures] = useState(true);
  /** Photo de repérage ouverte en grand. */
  const [photoVue, setPhotoVue] = useState<string | null>(null);
  /**
   * Le passage du plan à la 3D : un basculement, pas une coupure.
   *
   * Sec, on perd le repère de ce qu'on regardait — le dessin change de
   * nature en une image. La vue sortante s'enfonce et s'efface, la nouvelle
   * revient de l'avant : 260 ms en tout, assez pour lier les deux, trop peu
   * pour attendre.
   */
  const bascule = useRef(new Animated.Value(1)).current;
  const [vue, setVue] = useState<Tab>('2d');
  useEffect(() => {
    if (vue === tab) return;
    let vivant = true;
    Animated.timing(bascule, {
      toValue: 0,
      duration: 110,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      if (!vivant) return;
      setVue(tab);
      Animated.timing(bascule, {
        toValue: 1,
        duration: 170,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    });
  
  return () => {
      vivant = false;
    };
  }, [tab, vue, bascule]);
  // Pièce visée par l'outil « nom de pièce » et par la suppression.
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  /*
    LE DÉPLACEMENT DE LA PIÈCE CHOISIE, STABLE — il était écrit en ligne,
    neuf à chaque rendu. Le plan relaie de toute façon le rappel À JOUR
    (voir l'enveloppe de `FloorplanEditor`) ; celui-ci est le plus sollicité,
    et il ne change qu'avec la pièce choisie.
  */
  const deplacerLaPiece = useCallback(
    (dx: number, dz: number, aimant?: boolean) => {
      if (selectedRoomId) moveRoom(selectedRoomId, dx, dz, aimant);
    },
    [selectedRoomId, moveRoom],
  );
  const [naming, setNaming] = useState(false);
  // Diagnostic du plan : ce dont il faut se méfier après un scan.
  /*
    LA CIBLE DU TÉLÉMÈTRE : ce qu'on cote, sa valeur relevée, et ce qu'on
    en fait. Le tout dans un seul état — la feuille ne connaît ni les murs
    ni le magasin, elle rend un nombre à qui l'a ouverte.
  */
  const [laser, setLaser] = useState<{
    nom: string;
    actuelle: number | null;
    appliquer: (metres: number) => void;
  } | null>(null);
  /*
    LE RECALAGE D UN ETAGE.

    Le filigrane du niveau du dessous ne servait a rien : il s affichait,
    et aucun geste ne permettait de bouger le plan du dessus. Dans ce mode,
    le glissement deplace L ETAGE au lieu de la vue — le geste qu on ferait
    spontanement pour poser un calque sur un autre.
  */
  const planVierge = useScanStore((s) => s.planVierge);
  const [recalage, setRecalage] = useState(false);
  /** La feuille du tableau existant — rénovation. */
  const [existantOuvert, setExistantOuvert] = useState(false);
  /** Le rendu réaliste du tableau fini (voir `TableauFiniSheet`). */
  const [tableauFini, setTableauFini] = useState(false);
  /*
    UN SEUL TABLEAU, PARTOUT — relevé du patron : la 3D montrait un tableau
    bien établi, et « Constituer le tableau » ouvrait une feuille vide. La
    3D, le rendu réaliste et la feuille lisent la même référence ; ouvrir la
    feuille sur un tableau jamais constitué la remplit de celui qu'on voyait.
    Lu par un `ref` : certaines actions sont figées dans des `useMemo`.
  */
  const reference = useTableauDeReference();
  const referenceRef = useRef(reference);
  referenceRef.current = reference;
  /*
    UN RELEVÉ PART D'UN COFFRET VIDE — revue « Marc », décision du patron.
    « Relever le tableau existant » s'ouvrait rempli du tableau que l'app
    projetait, souvent au vert « conforme » : on pouvait remettre au client
    un tableau fictif. Seul le tableau DESSINÉ sur le plan (et « Modifier »
    de son rendu) se pré-remplit, et la feuille le dit.
  */
  const ouvrirLeTableau = useCallback((depuisLeProjet = false) => {
    const r = referenceRef.current;
    if (depuisLeProjet && r.projete && r.tableau) useScanStore.getState().constituerLeTableau(r.tableau);
    setExistantOuvert(true);
  }, []);
  /** La feuille « Ce qu'il faut acheter » (voir `geometry/travaux`). */
  const [travauxOuvert, setTravauxOuvert] = useState(false);
  const existant = useScanStore((s) => s.existant);
  const [checking, setChecking] = useState(false);
  // Choix du format d'export : plan PDF, modèle 3D, ou image de la vue.
  const [exporting, setExporting] = useState(false);
  /** La feuille « Ajouter une pièce » : nom, largeur, profondeur. */
  const [ajoutPiece, setAjoutPiece] = useState(false);
  // La page du plan vierge ouvre directement « Sur mesure » (voir `PlanViergePage`).
  const [surMesureDabord, setSurMesureDabord] = useState(false);
  /*
    LE RECTANGLE QU'ON TIRAIT DANS LE VIDE — geste retire de l'ecran.

    Premier releve du patron : « a la selection d'une piece a ajouter, elle
    se place automatiquement et impossible de creer des murs pour faire la
    piece facilement ». On avait repondu par un geste : poser un doigt,
    glisser, lacher.

    Deuxieme releve, apres essai : « le "ajouter une piece" ne montre pas
    qu'il faut creer la piece, et de plus au glissement, ca s'annule tout
    seul avec le deplacement du plan ». Tirer un rectangle dans le vide ne
    montre RIEN — on touche, le plan bouge, et l'on conclut que le bouton ne
    marche pas. La piece se POSE donc, et se regle sur elle-meme.

    `addRoomRect` reste au magasin, avec son banc : c'est la meme geometrie
    qui sert a la piece posee, et le jour ou un geste de trace revient, il
    n'y aura pas a la reecrire.
  */
  // Vue 3D : bascule « vue de dessus », comme un plan.
  const [view3d, setView3d] = useState<View3DParams>(DEFAULT_VIEW3D);
  /*
    LE PLAN SE RELÈVE EN VOLUME, ET SE RABAT EN PLAN.

    Relevé du chantier : « au passage du 2D au 3D et inversement, le plan
    doit se placer exactement comme l'autre ; ajoute une rapide animation,
    comme si le 2D se construisait en 3D ».

    Les deux vues partagent la même projection : la 3D vue à PLAT — aucune
    inclinaison — EST le plan, au repaire près. La bascule n'a donc rien à
    inventer : on entre en 3D à plat, dans l'orientation exacte du plan, et
    l'on relève l'inclinaison en quatre cent cinquante millisecondes. Les
    murs semblent sortir du papier. Au retour, on rabat d'abord, on change
    de vue ensuite : le dessin ne saute jamais.
  */
  /*
    LA VUE DU PLAN VIT DANS UNE RÉFÉRENCE, pas dans l'état : elle n'est lue
    que par des gestes (les flèches, la bascule 2D/3D) et à la naissance du
    plan. En état, chaque fin de déplacement ou de zoom redessinait l'écran
    entier une seconde fois, pour rien.
  */
  /*
    LE PLAN S'OUVRE D'ÉQUERRE — revue « Camille » : ARKit oriente son repère
    selon l'endroit où l'on a commencé le relevé, et le plan s'ouvrait tourné
    de 23° ou de 52°, l'image exportée avec. La vue part tournée de l'angle
    de la trame (au plus un huitième de tour, dans un sens ou dans l'autre) :
    les murs sont droits à l'écran, sans qu'on touche à leur géométrie.
  */
  const [vueDeDepart] = useState((): VuePlan => {
    const st = useScanStore.getState();
    // La même règle que « Recadrer » : voir `vueDroiteDuPlan`.
    return vueDroiteDuPlan(st.walls.filter((w) => niveauDe(w) === st.niveauCourant));
  });
  const vuePlanRef = useRef<VuePlan>(vueDeDepart);
  const memoriserVuePlan = useCallback((v: VuePlan) => {
    vuePlanRef.current = v;
  }, []);
  const view3dRef = useRef(view3d);
  view3dRef.current = view3d;
  const releve = useRef<ReturnType<typeof setInterval> | null>(null);
  /** Un relèvement est demandé, dès que la vue 3D paraîtra. */
  const attendReleve = useRef(false);
  useEffect(() => () => {
    if (releve.current) clearInterval(releve.current);
  }, []);
  /** À plat : la 3D est alors exactement le plan. */
  const TILT_PLAN = 1;
  /** Et l'inclinaison où le volume se lit le mieux. */
  const TILT_VOLUME = DEFAULT_VIEW3D.tilt;
  /** Relève (ou rabat) l'inclinaison, puis passe la main. */
  const incliner = (de: number, vers: number, fini?: () => void) => {
    if (releve.current) clearInterval(releve.current);
    const t0 = Date.now();
    const duree = 450;
    releve.current = setInterval(() => {
      const t = Math.min(1, (Date.now() - t0) / duree);
      // Départ franc, arrivée douce : le geste d'un plan qu'on relève.
      const e = 1 - Math.pow(1 - t, 3);
      setView3d((v) => ({ ...v, tilt: de + (vers - de) * e }));
      if (t >= 1) {
        if (releve.current) clearInterval(releve.current);
        releve.current = null;
        fini?.();
      }
    }, 16);
  };
  useEffect(() => {
    if (vue !== '3d' || !attendReleve.current) return;
    attendReleve.current = false;
    incliner(TILT_PLAN, TILT_VOLUME);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vue]);
  /*
    LE MENU DES ÉTAGES.

    Il liste les niveaux du haut vers le bas — comme un ascenseur — et
    propose, sous eux, d'en scanner un de plus. Le nom complet s'écrit ici
    (« 1er étage ») alors que la pastille abrège (« R+1 ») : dans une liste
    on a la place, et « R+1 » ne se lit bien que quand on sait déjà.
  */
  const menuDesEtages = (): ActionData => ({
    title: 'Étage',
    subtitle:
      'Le plan, le métré et le contrôle ne montrent que le niveau choisi.',
    actions: [
      ...niveaux.map((n) => ({
        label: nomDuNiveau(n),
        hint:
          n === niveauCourant
            ? 'Niveau affiché'
            : `${
                toutesLesPieces.filter((r) => niveauDe(r) === n).length
              } pièce(s)`,
        icon: 'piece' as const,
        onPress: () => {
          useScanStore.getState().allerAuNiveau(n);
          haptic('leger');
        },
      })),
      ...(niveauDeReference(niveaux, niveauCourant) !== null
        ? [
            {
              /*
                RECALER — sur le niveau du dessous, ou à défaut sur celui
                du dessus : la cave, le plus bas, se cale sur le
                rez-de-chaussée (revue « Inès »). Un seul niveau : rien à
                caler.
              */
              label: 'Recaler cet étage',
              hint:
                (niveauDeReference(niveaux, niveauCourant) ?? 0) < niveauCourant
                  ? 'Glissez le plan sur le filigrane du niveau du dessous.'
                  : 'Glissez le plan sur le filigrane du niveau du dessus.',
              icon: 'regle' as const,
              onPress: () => {
                setRecalage(true);
                haptic('leger');
              },
            },
          ]
        : []),
      /*
        RETIRER L'ÉTAGE AFFICHÉ — relevé du patron : « rien ne peut se
        séparer ».

        Le menu savait en ajouter et les recaler, jamais en retirer. Or
        c'est le relevé qu'on rate le plus souvent : on monte un escalier,
        on scanne trois murs de travers, et le dossier entier était bon à
        refaire. Il ne paraît que s'il reste un autre niveau derrière — un
        dossier sans un seul mur n'est pas un dossier.
      */
      ...(niveaux.length > 1
        ? [
            {
              label: `Retirer ${nomDuNiveau(niveauCourant).toLowerCase()}`,
              hint: 'Ses murs, ses pièces, ses meubles et son appareillage.',
              icon: 'supprimer' as const,
              danger: true,
              onPress: () => {
                const pieces = toutesLesPieces.filter(
                  (r) => niveauDe(r) === niveauCourant,
                ).length;
                setMenu({
                  title: `Retirer ${nomDuNiveau(niveauCourant).toLowerCase()} ?`,
                  subtitle:
                    `${pieces} pièce${pieces > 1 ? 's' : ''} et tout ce qui ` +
                    'y est posé quittent le dossier. Le reste ne bouge pas, ' +
                    'et « Annuler » sait revenir en arrière.',
                  actions: [
                    {
                      label: 'Retirer cet étage',
                      icon: 'supprimer' as const,
                      danger: true,
                      onPress: () => {
                        useScanStore.getState().retirerNiveau(niveauCourant);
                        haptic('succes');
                      },
                    },
                  ],
                });
              },
            },
          ]
        : []),
      {
        label: 'Scanner un étage de plus',
        hint: 'Montez, relevez : il s’ajoute à ce dossier, au-dessus.',
        icon: 'regle' as const,
        onPress: () => {
          // Au-dessus du plus haut : on monte, on ne creuse pas. Le
          // sous-sol se demande depuis le menu du plan, où l'on a la place
          // de le dire en toutes lettres.
          demarrerEtage(Math.max(...niveaux) + 1).catch(refusDuScan);
        },
      },
    ],
  });

  /**
   * LA MAQUETTE CHEZ SOI, EN RÉALITÉ AUGMENTÉE. Depuis le plan, on bascule
   * d'abord en 3D : c'est la maquette à l'écran qui part dans AR Quick Look,
   * et elle doit être montée pour ça.
   */
  const voirChezSoi = async () => {
    haptic('leger');
    const depuisLePlan = tab !== '3d';
    if (depuisLePlan) basculerVue();
    const issue = await voirEnRealiteAugmentee({
      secours: useScanStore.getState().modelPath,
      attente: depuisLePlan ? 2500 : 0,
    });
    if (!issue.ok) astuce(issue.message, { icone: 'model' });
  };

  const basculerVue = () => {
    if (releve.current) return;
    if (vue === '2d') {
      // On entre à PLAT, dans l'orientation, le zoom et le cadrage du plan.
      setView3d({
        theta: (vuePlanRef.current.rot * 180) / Math.PI,
        tilt: TILT_PLAN,
        zoom: vuePlanRef.current.zoom,
        ox: vuePlanRef.current.ox,
        oy: vuePlanRef.current.oy,
      });
      setTab('3d');
      // Le relèvement attend que la vue 3D soit à l'écran : la bascule
      // commence par un fondu de cent dix millisecondes, et un quart du
      // mouvement s'y perdrait — on verrait le volume déjà levé.
      attendReleve.current = true;
    } else {
      // On rabat d'abord ; le plan reprendra ce cadrage-là.
      incliner(view3dRef.current.tilt, TILT_PLAN, () => {
        const v = view3dRef.current;
        vuePlanRef.current = {
          zoom: v.zoom,
          ox: v.ox,
          oy: v.oy,
          rot: (v.theta * Math.PI) / 180,
        };
        setTab('2d');
        setView3d((x) => ({ ...x, tilt: TILT_VOLUME }));
      });
    }
  };
  /*
    RECENTRER · VUE DE DESSUS · PERSPECTIVE — manque proposé par l'agent
    testeur PLAN 3D : une maquette zoomée, poussée, tournée ne revenait plus
    entière qu'en repassant par le plan. Un appui fait le geste que dit la
    pastille (voir `ui/vueMaquette`), en trois cent cinquante millisecondes —
    sur-le-champ avec « Réduire les animations ».
  */
  const changerVueMaquette = () => {
    if (releve.current) clearInterval(releve.current);
    releve.current = null;
    const de = view3dRef.current;
    const vers = vueApres(de);
    haptic('leger');
    if (reduireLesAnimations()) {
      setView3d(vers);
      return;
    }
    const t0 = Date.now();
    const duree = 350;
    releve.current = setInterval(() => {
      const t = Math.min(1, (Date.now() - t0) / duree);
      setView3d(t >= 1 ? vers : vueEntre(de, vers, 1 - Math.pow(1 - t, 3)));
      if (t >= 1) {
        if (releve.current) clearInterval(releve.current);
        releve.current = null;
      }
    }, 16);
  };
  // Coupe : index de la pièce isolée en 3D (-1 = tout le logement).
  const [focusIdx, setFocusIdx] = useState(-1);
  /*
    Cotes du plan 2D masquées par défaut pour l'électricien : la pastille
    « Cotes » les active. Revue « Bernard » : le particulier, lui, cherchait
    les longueurs des murs, ne les voyait pas, et concluait que l'application
    ne les mesurait pas — elles s'allument d'office pour lui.
  */
  const [showMeasures, setShowMeasures] = useState(() => !useUsage.getState().modeElec);
  // Éteintes d'office, comme les autres calques du modèle : voir
  // `showSurfaces` dans le magasin — on ouvre sur le bâti et ses meubles.
  const [show3DMeasures, setShow3DMeasures] = useState(false);
  /**
   * Le retour de mur choisi sur le plan.
   *
   * Un mur percé d'une porte est fait de retours — les bouts de maçonnerie
   * entre l'angle et l'huisserie — et c'est SUR EUX qu'on pose
   * l'interrupteur d'entrée. En choisir un puis demander un appareil doit
   * le mettre là, pas au milieu du mur.
   */
  const [pier, setPier] = useState<{
    wallId: string;
    t0: number;
    t1: number;
  } | null>(null);
  /**
   * Le calque PLAFOND : points lumineux, détecteurs, caméras, VMC.
   *
   * Affiché par-dessus le sol et son mobilier, il devient vite illisible —
   * on ne regarde pas les deux en même temps. Il s'éteint donc, comme les
   * autres calques, et c'est le premier réflexe quand on veut revoir le
   * plan de sol.
   */
  /*
    LE PLAFOND RESTE ALLUMÉ, lui, et c'est délibéré.

    Les autres calques s'éteignent d'office (voir `showSurfaces`) : ils
    montrent ce que le scan a relevé. Le plafond, non — il montre ce que
    L'ON A POSÉ. Un point lumineux qu'on vient de placer et qui disparaît
    parce qu'un calque est éteint, c'est un geste qu'on croit raté.

    Et il ne coûte rien à l'ouverture d'un scan : sans appareil de plafond,
    son bouton ne paraît même pas.
  */
  const [showCeiling, setShowCeiling] = useState(true);
  /*
    LE GABARIT DES VOLUMES DE SALLE D'EAU — éteint d'office.

    La géométrie servait déjà au contrôle écrit ; elle se voit maintenant sur
    la maquette, là où l'on pose. Éteint par défaut : un gabarit permanent
    masquerait ce qu'il sert à vérifier.
  */
  const [showVolumes, setShowVolumes] = useState(false);
  /* La tombée du jour sur la maquette : un état de VISITE, jamais du plan. */
  const [nuit, setNuit] = useState(false);
  /*
    LA LEVÉE EST DUE UNE SEULE FOIS, sur le plan qui sort d'un scan.

    Un `ref` et non un état : le lire ne doit pas re-rendre l'écran, et sa
    valeur est consommée par la vue au moment où elle se monte. Le drapeau
    tombe dès qu'elle a servi.
  */
  const leveeDue = useRef(false);
  useEffect(() => {
    leveeDue.current = resultOrigin === 'scan' && !currentSaveId;
  }, [resultOrigin, currentSaveId]);
  /** Appareil de plafond en attente de pose : on touche la pièce qui le reçoit. */
  const [pendingCeiling, setPendingCeiling] = useState<CeilingKind | null>(null);
  /** On attend le point où poser un mot sur le plan. */
  const [pendingNote, setPendingNote] = useState(false);
  /**
   * La note qu'on REPOSE : on attend son nouveau point.
   *
   * Écrire au bon endroit du premier coup demanderait de viser avant de
   * savoir ce qu'on va dire. On pose, on lit, et on rectifie — c'est déjà
   * ce que font le meuble et l'appareil de plafond.
   */
  const [noteADeplacer, setNoteADeplacer] = useState<string | null>(null);
  /**
   * LES POSES OFFERTES À UN MUR NEUF — relevé du patron : « "Ajouter un mur"
   * doit afficher les multiples possibilités d'attachement à un autre mur
   * dans des angles de 90° et 180° pour droit, à chaque fin de mur ».
   *
   * Le mur naissait tout seul au dernier bout libre, droit devant :
   * l'application choisissait à la place de l'électricien. Elle montre, et
   * il choisit.
   */
  const [posesMur, setPosesMur] = useState<PoseDeMur[] | null>(null);
  /*
    LE TRACÉ DES MURS EN COURS — relevé du patron : « ajouter un mur
    exactement là où on le souhaite ». Les coins posés attendent ici (le plan
    ne change pas tant que le mur n'est pas fini) ; voir `poserLeTrace`. Ils
    vivent au magasin, pour que ce qui range le travail les voie
    (`traceEnCours`).
  */
  const trace = useScanStore((s) => s.traceEnCours);
  const setTrace = useCallback(
    (suite: TraceEnCours | null | ((t: TraceEnCours | null) => TraceEnCours | null)) =>
      useScanStore.setState((s) => ({
        traceEnCours: typeof suite === 'function' ? suite(s.traceEnCours) : suite,
      })),
    [],
  );
  const traceRef = useRef(trace);
  traceRef.current = trace;
  /*
    LA POSE TOUCHÉE, en attente de ses cotes — voir `MurNeufSheet`. Et le
    mur que donneraient les cotes tapées, dessiné derrière la feuille.
  */
  const [murNeuf, setMurNeuf] = useState<PoseDeMur | null>(null);
  const [apercuMur, setApercuMur] = useState<PoseDeMur | null>(null);
  /*
    LES FANTÔMES DONNÉS AU PLAN, STABLES — relevé des testeurs (fluidité du
    plan 2D) : le plan se redessinait à chaque rendu de l'écran. La liste
    `[apercuMur]` était neuve à chaque fois : le plan, mémoïsé, la voyait
    changer pendant toute la saisie des cotes d'un mur neuf.
  */
  const posesDuPlan = useMemo(
    () => posesMur ?? (apercuMur ? [apercuMur] : undefined),
    [posesMur, apercuMur],
  );
  /* La pièce qu'on coupe, en attente de ses cotes — voir `CoupeSheet`. */
  const [coupePiece, setCoupePiece] = useState<RoomPart | null>(null);
  /* L'ouverture dont on donne les cotes — voir `OuvertureSheet`. */
  const [coteOuverture, setCoteOuverture] = useState<string | null>(null);
  /** La note tenue en main : son bandeau propose de la reprendre. */
  const [selNote, setSelNote] = useState<string | null>(null);
  /**
   * LA LIGNE de spots tenue en main, s'il y en a une.
   *
   * On touche un spot d'une ligne : c'est LA LIGNE qu'on attrape — c'est
   * elle qu'on veut retourner ou retirer neuf fois sur dix. Un second
   * appui sur le même spot le détache de sa ligne et le rend seul, pour
   * le réglage au centimètre. Deux niveaux, un seul geste à apprendre.
   */
  const [selRow, setSelRow] = useState<string | null>(null);
  /** Nombre de spots à répartir dans la prochaine pièce touchée. */
  const [pendingSpots, setPendingSpots] = useState<number | null>(null);
  /**
   * Point de plafond en attente de COMMANDE : on touche l'interrupteur.
   *
   * C'est le geste qui manquait pour faire un plan d'électricien. Le trait
   * pointillé entre un interrupteur et le point qu'il allume ne se devine
   * pas — aucune règle ne dit que la commande la plus proche est la bonne,
   * et c'est justement la question qu'on se pose sur le chantier. Il faut
   * donc que quelqu'un le désigne, une fois.
   */
  /** La liaison en cours : les points de plafond qui attendent leur
   *  commande — un seul, ou toute une ligne de spots. */
  const [pendingLink, setPendingLink] = useState<string[] | null>(null);
  /**
   * L'appareil MURAL dont on noue le lien — prise commandée, applique.
   * On le tient depuis l'établi (« Lier »), puis on touche l'interrupteur
   * sur le plan : le même geste que pour une ligne de spots.
   */
  const [pendingLienMur, setPendingLienMur] = useState<string | null>(null);
  const lierElements = useScanStore((st) => st.lierElements);
  /*
   * ─────────────────────────────────────────────────────────────────────
   * LES DEUX CHOSES QU'ON NE DIT QU'UNE FOIS.
   *
   * Relevé du patron : « on doit rendre la chose ludique. »
   */
  const premiereFois = usePremieresFois();

  /**
   * LE GESTE CACHÉ, DIT AU MOMENT OÙ IL DEVIENT VRAI.
   *
   * On touche un interrupteur sur la maquette 3D et la lumière s'allume.
   * C'est le seul geste de l'application qui fasse sourire, et RIEN ne disait
   * qu'il existait : celui qui ne l'avait pas trouvé par hasard ne le
   * trouvait jamais.
   *
   * ON LE DIT QUAND ON VIENT DE NOUER UN LIEN, et pas à l'ouverture de
   * l'écran : avant qu'un lien existe, la phrase ne veut rien dire — on
   * toucherait un interrupteur qui ne commande rien, et il ne se passerait
   * rien. Une astuce qui ment une fois n'est plus lue.
   */
  const apresUnLien = useCallback(() => {
    if (!premiereFois.estNeuve('allumer')) return;
    premiereFois.marquer('allumer');
    astuce(
      'Sur la vue 3D, touchez cet interrupteur : ce qu’il commande s’allume.',
      { icone: 'appareil' },
    );
  }, [premiereFois]);

  /**
   * LE PREMIER PLAN ENREGISTRÉ — le seul moment où l'application se réjouit.
   *
   * ON LE MESURE SUR UNE AUGMENTATION, jamais sur un total. Se contenter de
   * « il y a au moins un plan » ferait féliciter, à la première ouverture
   * après une mise à jour, quelqu'un qui en a déjà dix — et une félicitation
   * qui tombe à côté est pire que pas de félicitation du tout.
   */
  const combienDePlans = useRef<number | null>(null);
  useEffect(() => {
    const avant = combienDePlans.current;
    combienDePlans.current = nombreDePlans;
    if (avant === null || nombreDePlans <= avant) return;
    if (!premiereFois.estNeuve('planGarde')) return;
    premiereFois.marquer('planGarde');
    astuce('Votre premier logement est dans la poche.', { fete: true });
  }, [nombreDePlans, premiereFois]);

  /**
   * LA FICHE D'UN APPAREIL, HORS ÉDITION.
   *
   * Relevé du patron : « un clic sur un interrupteur ou lumière ou autre
   * élément élec sans être dans le mode Édition doit juste afficher les liens
   * circuits en lien, et la possibilité de link à un inter. »
   *
   * ÇA OUVRAIT L'ÉTABLI — la fiche d'élévation complète, ses flèches au
   * centimètre, ses champs de cote et son bouton « Retirer ». Un atelier, pour
   * quelqu'un qui regardait. Hors édition, on ne vient pas déplacer une prise :
   * on vient répondre à deux questions, « elle est sur quoi ? » et « elle est
   * reliée à quoi ? », et éventuellement nouer un lien.
   *
   * L'établi reste à UN appui — « Voir le mur » —, parce qu'on change parfois
   * d'avis en regardant.
   */
  const nomLisible = (id: string): string | null => {
    const f = fixtures.find((x) => x.id === id);
    if (f) return FIXTURES[f.kind].label.toLowerCase();
    const cl = ceiling.find((x) => x.id === id);
    return cl ? CEILINGS[cl.kind].label.toLowerCase() : null;
  };
  const ouvrirLaFiche = (f: Fixture) => {
    const allumePar = (f.commands ?? [])
      .map(nomLisible)
      .filter((x): x is string => !!x);
    const allume = [
      ...fixtures
        .filter((x) => (x.commands ?? []).includes(f.id))
        .map((x) => FIXTURES[x.kind].label.toLowerCase()),
      ...ceiling
        .filter((cl) => (cl.commands ?? []).includes(f.id))
        .map((cl) => CEILINGS[cl.kind].label.toLowerCase()),
    ];
    /*
      PAS DE CIRCUIT SANS TABLEAU — revue « Paul » : « circuit C2 » était
      un départ PROPOSÉ par l'app, lu comme le disjoncteur à couper.
    */
    const aTableau = fixtures.some((x) => x.kind === 'tableau');
    const { titre, sousTitre } = ficheElec({
      appareil: f,
      piece: rooms.find((r) => r.id === placement.get(f.id))?.name,
      circuit: (aTableau ? marks.get(f.id) : undefined) || undefined,
      allumePar,
      allume,
    });
    /*
      HORS ÉDITION, LA FICHE SE LIT — revue « Karim » : elle permettait de
      nouer et défaire des liens, et « Voir le mur » ouvrait l'établi
      complet, où l'on posait et retirait des prises sans être passé en
      édition. Elle dit ce qu'est l'appareil ; pour changer quoi que ce soit,
      « Modifier » passe en édition, à l'endroit même.
    */
    setMenu({
      title: titre,
      subtitle: sousTitre,
      actions: [
        ...(f.kind === 'tableau' && modeElec
          ? [
              {
                label: 'Voir le tableau fini',
                hint: 'Son rendu réaliste, une étiquette sous chaque disjoncteur.',
                icon: 'tableau' as const,
                onPress: () => setTableauFini(true),
              },
            ]
          : []),
        {
          label: 'Modifier',
          hint: 'Passe en édition et ouvre son mur : liens, cotes, hauteur.',
          icon: 'regle' as const,
          onPress: () => {
            setEditMode(true);
            setElecWallId(f.wallId);
            setElecSel(f.id);
            setElecView('mur');
            setElecOpen(true);
          },
        },
      ],
    });
  };

  /**
   * CE QU'ON DIT QUAND LA PAIRE N'A PAS DE SENS.
   *
   * Le message dépend de ce qu'on TIENT, pas de ce qu'on vient de toucher :
   * celui qui tient un interrupteur cherche ce qu'il allume, celui qui tient
   * une prise cherche ce qui l'allume. Deux phrases, jamais la même erreur.
   */
  const refusDeLien = (abandonner: () => void) => {
    const tenu = fixtures.find((x) => x.id === pendingLienMur);
    const commande = !!tenu && COMMANDES_MURALES.includes(tenu.kind);
    return {
      title: commande ? 'Ça ne s’allume pas' : 'Ce n’est pas une commande',
      subtitle: commande
        ? 'Un interrupteur allume une prise commandée, une applique ou un ' +
          'point lumineux — pas une prise de communication. Touchez l’un ' +
          'de ceux-là.'
        : 'Une prise commandée ou une applique s’allume par un ' +
          'interrupteur, un va-et-vient, un poussoir ou un variateur. ' +
          'Touchez l’un de ceux-là.',
      actions: [
        { label: 'Continuer', onPress: () => {} },
        {
          label: 'Abandonner la liaison',
          danger: true,
          onPress: abandonner,
        },
      ],
    };
  };
  /*
    LE MUR QU'ON S'APPRÊTE À PERCER.

    La feuille de choix se referme AVANT de poser la menuiserie (iOS ne
    présente qu'une fenêtre modale à la fois, voir `SheetShell`) : l'état
    qui la rend visible est déjà retombé à `null` quand le choix arrive. Le
    mur voyage donc dans une référence, qui, elle, ne se vide pas en route.
  */
  const murAPercer = useRef<string | null>(null);
  const [choixOuverture, setChoixOuverture] = useState(false);
  /*
    LA MENUISERIE DONT ON CHANGE LA NATURE.

    Même feuille imagée qu'à la pose, même raison de passer par une
    référence : elle se referme AVANT de rendre son choix, et l'état qui la
    montre est déjà retombé quand le choix arrive.
  */
  const natureAChanger = useRef<string | null>(null);
  const [choixNature, setChoixNature] = useState(false);
  /**
   * L'origine des cotes d'une pièce, DANS LA TRAME DU LOGEMENT.
   *
   * Un point lumineux ne se cote pas « en x = 3,42 » : ça ne veut rien dire
   * sur un chantier. Il se cote depuis deux murs — et depuis des murs
   * PERPENDICULAIRES, pas depuis les axes du scan.
   *
   * ARKit oriente son repère selon l'endroit où le relevé a commencé : un
   * logement scanné de biais donnait des cotes en écharpe, qui ne
   * correspondaient à aucun mur. On travaille donc dans la trame, la même
   * qui redresse le plan et qui oriente les traits de dégagement.
   */
  const trame = useMemo(() => planFrameAngle(walls), [walls]);
  /** Appareil de plafond en cours de réglage : le plan se dégage pour lui. */
  const [selCeiling, setSelCeiling] = useState<string | null>(null);

  /**
   * UN SEUL GESTE EN ATTENTE À LA FOIS.
   *
   * Chaque mode d'attente — poser un appareil mural, poser au plafond,
   * relier une commande, régler un point — vivait dans son coin. On
   * choisissait un spot, puis on demandait un meuble : le spot restait en
   * attente, invisible, et c'est LUI qui recevait l'appui suivant. Le
   * meuble n'apparaissait jamais, sans qu'on comprenne pourquoi.
   *
   * Commencer un geste annule donc les autres. C'est la règle que l'on
   * attend d'un outil : ce qu'on vient de demander l'emporte sur ce qu'on
   * avait demandé avant et laissé en plan.
   */
  const seulGeste = useCallback(
    (garde?: 'mur' | 'plafond' | 'lien' | 'reglage' | 'note' | 'pose') => {
      if (garde !== 'mur') setPendingKind(null);
      // Un seul geste en attente à la fois : deux pastilles allumées, et
      // le prochain appui sur le plan est une loterie.
      if (garde !== 'note') {
        setPendingNote(false);
        setNoteADeplacer(null);
      }
      if (garde !== 'plafond') {
        setPendingCeiling(null);
        setPendingSpots(null);
      }
      if (garde !== 'lien') {
        setPendingLink(null);
        setPendingLienMur(null);
      }
      if (garde !== 'reglage') setSelCeiling(null);
      /* Les fantômes d'un mur neuf s'en vont avec le reste : deux gestes
         armés à la fois, et le prochain appui sur le plan est une loterie. */
      if (garde !== 'pose') setPosesMur(null);
    },
    [],
  );
  /** Repères électriques en 3D : un calque comme les autres. */
  // Les repères d'appareil : indispensables pour poser, encombrants pour
  // regarder. Une pièce équipée en porte une dizaine.
  const [showElecTags, setShowElecTags] = useState(false);
  /** Hauteur de la pile des calques en trop, mesurée par la rangée. */
  const [hSuite, setHSuite] = useState(0);
  /*
    CE QUI SE TIENT ENTRE LA LIGNE ET LA PILE DE CALQUES.

    En plan, la colonne des commandes — Édition, et l'annulation quand il y
    a de quoi : le trop-plein de calques se pose au-dessus d'elle, et
    « Enregistrer » au-dessus de tout. En 3D, RIEN : on ne modifie pas une
    maquette, la colonne n'est pas rendue.

    Relevé du patron, capture à l'appui : « le bouton Enregistrer se place
    haut sans raison, il y a de la place plus bas ». Il réservait la hauteur
    de cette colonne même en 3D — et pas n'importe laquelle : celle qu'on
    avait MESURÉE au dernier passage en plan, trois pastilles quand on
    venait d'annuler. Le bouton flottait à mi-modèle. Les deux piles
    comptent désormais le même étage : ce qui n'est pas rendu ne réserve
    rien.
  */
  /*
    L'ORDRE DE LA COLONNE, DU PIED VERS LE HAUT.

    Relevé du patron : « descends le "Note" d'un bouton, et remonte celui du
    retour en arrière ou refaire. Le Note doit être au-dessus de l'édition. »

    Le trop-plein de la rangée se posait au-dessus de TOUTE la colonne des
    commandes. En édition, ce trop-plein n'est pas un calque de plus : c'est
    un OUTIL DE POSE — « Note » sur la capture — et sa place est contre le
    bouton qui l'a fait paraître. Le retour en arrière, lui, monte : on le
    cherche moins souvent qu'on ne pose.

    Quatre étages, chacun posé sur la hauteur MESURÉE du précédent :
    « Édition » au pied, ce qui déborde de la rangée, les commandes, puis
    l'enregistrement. Ce qui n'est pas rendu ne réserve rien — la 3D n'a ni
    édition ni commandes, et tout redescend d'autant.
  */
  const dessusOutils = vue === '2d' ? PILL_CELL_H + PILL_GAP : 0;
  /** L'étage des commandes : au-dessus du trop-plein de la rangée. */
  const etageCommandes =
    ligneOutils + dessusOutils + hSuite + (hSuite > 0 ? PILL_GAP : 0);
  /** Et l'enregistrement au-dessus de tout, commandes comprises. */
  const hCommandes = vue === '2d' ? hActions : 0;
  const etageSauvegarde =
    etageCommandes + (hCommandes > 0 ? hCommandes + PILL_GAP : 0);
  const showPhotos = useScanStore((s) => s.showPhotos);
  const showNotes = useScanStore((s) => s.showNotes);
  // Un tracé repris d'un brouillon se continue : hors édition, il se poserait
  // aussitôt.
  const [editMode, setEditMode] = useState(() => !!useScanStore.getState().traceEnCours);
  // Hors édition, ou en quittant le plan 2D, la sélection multiple se referme.
  useEffect(() => {
    if (!editMode || vue !== '2d') setMeublesChoisis(null);
  }, [editMode, vue]);
  // En sortant de l'édition, le plafond choisi se lâche, et un lien en cours
  // s'abandonne : hors édition, rien ne se modifie (voir `onSelectCeiling`).
  useEffect(() => {
    if (editMode) return;
    setSelCeiling(null);
    setSelRow(null);
    setPendingLink(null);
    setPendingLienMur(null);
  }, [editMode]);
  /**
   * Jeu de pastilles affiché. Il RETARDE sur `editMode` : les anciennes
   * pastilles rentrent d'abord dans le bouton d'édition, les nouvelles en
   * ressortent ensuite. Passer par un état séparé plutôt que par `editMode`
   * lui-même permet au plan de basculer tout de suite — c'est la barre, et
   * elle seule, qui prend le temps de l'animation.
   */
  const [barMode, setBarMode] = useState(false);
  const swap = useRef(new Animated.Value(1)).current;
  const [selectedWallId, setSelectedWallId] = useState<string | null>(null);
  const [selectedOpeningId, setSelectedOpeningId] = useState<string | null>(null);
  /**
   * UN SEUL OBJET SÉLECTIONNÉ À LA FOIS.
   *
   * Chaque appui posait sa propre sélection et oubliait d'éteindre les
   * autres : on touchait un mur en gardant un meuble pris, et deux
   * bandeaux se disputaient le bas de l'écran — celui du meuble et celui
   * du mur. Le pire cas était silencieux : un appareil de plafond restait
   * en réglage sous un mur sélectionné, et les flèches déplaçaient le
   * point lumineux qu'on ne regardait plus.
   *
   * La règle est celle d'un plan papier : ce qu'on désigne remplace ce
   * qu'on désignait. `seuleSelection('mur')` éteint tout sauf le mur ;
   * sans argument, elle éteint tout — c'est l'appui dans le vide.
   */
  /**
   * PAS DE BOUTON « VALIDER » — la pièce qu'on lâche se ferme.
   *
   * C'est déjà la règle des meubles, et le relevé du patron la reprend pour
   * la pièce qu'on vient de poser : on la pousse, on l'étire, et dès qu'on
   * touche autre chose son trait pointillé se referme. Un bouton de plus
   * serait un geste de plus pour ne rien dire de neuf.
   */
  const fermerPiecesNeuves = useCallback((sauf?: string | null) => {
    for (const r of useScanStore.getState().rooms) {
      if (r.neuve && r.id !== sauf) arreterPiece(r.id);
    }
  }, [arreterPiece]);
  /*
    UNE SEULE SÉLECTION, NOTE ET RETOUR COMPRIS — sans quoi deux menus fixes
    se disputeraient la même place en bas de l'écran : une note restait
    tenue pendant qu'on choisissait un mur, un retour pendant qu'on touchait
    une pièce. Le retour vit dans le plan : on l'efface par un jeton.
  */
  const [retourEfface, setRetourEfface] = useState(0);
  /*
    LE RETOUR S'EFFACE QUAND UNE AUTRE CHOSE EST PRISE — pas quand le plan
    désélectionne : prendre un retour commence justement par lâcher le mur,
    et l'effacer là le perdait dans le même geste.
  */
  const effacerRetour = useCallback(() => setRetourEfface((n) => n + 1), []);
  const seuleSelection = useCallback(
    (garde?: 'mur' | 'meuble' | 'piece' | 'ouverture' | 'plafond' | 'note' | 'retour') => {
      if (garde !== 'note') setSelNote(null);
      if (garde !== 'mur') setSelectedWallId(null);
      if (garde !== 'meuble') {
        setSelectedObjectId(null);
        // Choisir autre chose qu'un meuble referme la sélection multiple.
        setMeublesChoisis(null);
      }
      if (garde !== 'piece') {
        setSelectedRoomId(null);
        fermerPiecesNeuves();
      }
      if (garde !== 'ouverture') setSelectedOpeningId(null);
      if (garde !== 'plafond') {
        setSelCeiling(null);
        setSelRow(null);
      }
    },
    [fermerPiecesNeuves],
  );
  /*
    CE QU'ON FAIT D'UN MUR — les gestes de l'ancienne barre flottante, que le
    menu fixe porte désormais : percer, l'appareillage, retirer.
  */
  const percerLeMur = (wallId: string) => {
    // On demande CE QU'ON PERCE avant de percer : voir `ChoixOuverture`.
    murAPercer.current = wallId;
    setChoixOuverture(true);
  };
  const [renaming, setRenaming] = useState(false);
  const [nameInput, setNameInput] = useState('');
  // Electricite : un seul panneau, qui montre soit le catalogue d'appareils,
  // soit le mur vu de face. Deux fenetres empilees se marchent dessus sur
  // iOS — celle-ci change de contenu plutot que d'en ouvrir une seconde.
  const [elecOpen, setElecOpen] = useState(false);
  const [elecView, setElecView] = useState<'catalogue' | 'mur'>('catalogue');
  const [elecWallId, setElecWallId] = useState<string | null>(null);
  const [elecSel, setElecSel] = useState<string | null>(null);
  // Appareil choisi alors qu'aucun mur n'etait designe : on attend l'appui.
  const [pendingKind, setPendingKind] = useState<FixtureKind | null>(null);
  // Nos fenêtres : une pour les choix, une pour les valeurs à saisir.
  const [menu, setMenu] = useState<ActionData | null>(null);
  const [prompt, setPrompt] = useState<PromptData | null>(null);

  /** Pose ce qui est tracé : une pièce (`ferme`), ou les murs tels quels. */
  const poserLeTraceCourant = useCallback((ferme: boolean): boolean => {
    const t = traceRef.current;
    if (!t || t.coins.length < 2) return false;
    const r = useScanStore.getState().poserLeTrace(t.coins, {
      ferme,
      epaisseur: t.epaisseur,
      // Un coin posé sur le plan existant : on travaille à l'axe, et l'on partage ses murs.
      accroche: t.accroches.some((a) => a === 'coin' || a === 'mur'),
    });
    if (!r) {
      if (ferme) {
        alerte('La pièce ne se ferme pas', 'Ses murs se croisent, ou elle est trop petite. Annulez un coin et reprenez.');
      }
      return false;
    }
    haptic('succes');
    return true;
  }, []);
  const commencerLeTrace = useCallback(() => {
    setEditMode(true);
    setSelectedWallId(null);
    setSelectedObjectId(null);
    setSelectedRoomId(null);
    setPosesMur(null);
    setTrace({ coins: [], accroches: [], aimant: true, epaisseur: WALL_T });
    haptic('leger');
  }, [setTrace]);
  /** Sortir du mode : rien n'est perdu, ce qui est tracé se pose. */
  const terminerLeTrace = useCallback(() => {
    poserLeTraceCourant(false);
    setTrace(null);
  }, [poserLeTraceCourant, setTrace]);
  /*
    RIEN N'EST PERDU EN SORTANT — on quitte l'édition, on change de vue, on
    quitte l'écran : ce qui est tracé se pose tel quel (un mur par pan).
  */
  useEffect(() => {
    if (!editMode && traceRef.current) terminerLeTrace();
  }, [editMode, terminerLeTrace]);
  // Déjà posé par le rangement, il n'y a plus rien ici : le magasin le sait,
  // `traceRef` non — l'écran se démonte sans s'être redessiné.
  useEffect(() => () => useScanStore.getState().poserLeTraceEnCours(), []);
  const ajouterUnCoin = useCallback(
    (p: Pt, accroche: Accroche) => {
      const t = traceRef.current;
      if (!t) return;
      if (accroche === 'premier') {
        if (poserLeTraceCourant(true)) setTrace({ ...t, coins: [], accroches: [] });
        return;
      }
      const dernier = t.coins[t.coins.length - 1];
      if (dernier && Math.hypot(p.x - dernier.x, p.z - dernier.z) < 0.03) return;
      const suite = { ...t, coins: [...t.coins, p], accroches: [...t.accroches, accroche] };
      /*
        UN MUR QUI ARRIVE SUR LE PLAN EST FINI — une cloison de mur à mur, un
        retour de mur, une pièce accolée qu'on referme sur un coin existant :
        le tracé se pose dès qu'il touche le plan, et l'on peut en tracer un
        autre aussitôt.
      */
      if (t.coins.length >= 1 && (accroche === 'coin' || accroche === 'mur')) {
        traceRef.current = suite;
        poserLeTraceCourant(false);
        setTrace({ ...t, coins: [], accroches: [] });
        return;
      }
      setTrace(suite);
      haptic('leger');
    },
    [poserLeTraceCourant, setTrace],
  );
  const taperUneCote = useCallback(() => {
    const t = traceRef.current;
    if (!t || t.coins.length === 0) return;
    const cadre = planFrameAngle(useScanStore.getState().walls);
    const bout = t.coins[t.coins.length - 1];
    const avant = t.coins[t.coins.length - 2] ?? bout;
    const demander = (corriger: boolean) =>
      setPrompt({
        title: corriger ? 'Longueur du dernier mur' : 'Longueur du mur suivant',
        subtitle: corriger
          ? 'Le dernier coin glisse dans l’axe du mur.'
          : t.coins.length === 1
            ? 'Il part vers la droite du plan ; tournez-le ensuite au doigt si besoin.'
            : 'À l’équerre du précédent, dans le sens du tour.',
        // Corriger part de ce qui est tracé : la longueur du mur, qu'il
        // fallait sinon se rappeler. Le mur suivant, lui, n'en a pas encore.
        value: corriger ? fr(Math.hypot(bout.x - avant.x, bout.z - avant.z), 2) : '',
        unit: 'm',
        numeric: true,
        verifier: verifierMetres('Longueur', BORNES_MUR),
        onSubmit: (v) => {
          const L = lireMetres(v);
          const cour = traceRef.current;
          if (!cour || L === null || !(L > 0)) return;
          if (corriger && cour.coins.length >= 2) {
            const a = cour.coins[cour.coins.length - 2];
            const b = cour.coins[cour.coins.length - 1];
            const p = pointALaLongueur([a], L, b, cadre);
            if (p) setTrace({ ...cour, coins: [...cour.coins.slice(0, -1), p] });
            return;
          }
          const p = pointALaLongueur(cour.coins, L, null, cadre);
          if (p) ajouterUnCoin(p, null);
        },
      });
    if (t.coins.length === 1) {
      demander(false);
      return;
    }
    setMenu({
      title: 'Taper une cote',
      actions: [
        { label: 'Mur suivant à la cote…', onPress: () => demander(false) },
        { label: 'Corriger le dernier mur…', onPress: () => demander(true) },
      ],
    });
  }, [ajouterUnCoin, setTrace]);
  // Catalogue de mobilier : ouvert par le « + » posé à côté du calque meubles.
  const [catalogue, setCatalogue] = useState(false);
  /*
    LE MEUBLE QU'ON REMPLACE — agent testeur MEUBLES : le catalogue s'ouvre
    sur « Remplacer … par », et le meuble choisi prend sa place (voir
    `remplacerMeuble`). Null : le catalogue ajoute, comme avant.
  */
  const [remplacant, setRemplacant] = useState<string | null>(null);
  // Cotes du meuble : à la demande. Le bandeau couvrait le plan en
  // permanence pour un réglage qu'on ne fait qu'une fois.
  const [objDims, setObjDims] = useState(false);
  const [quete, setQuete] = useState('');
  /**
   * Meuble tout juste posé, pas encore validé. Quitter sa fiche sans la
   * valider le retire : un meuble qu'on a posé pour voir ne doit pas rester
   * planté au milieu de la pièce.
   */
  const [draftObject, setDraftObject] = useState<string | null>(null);

  // Le diagnostic et la pose d'un appareil passent aussi en édition sans
  // toucher au bouton : l'animation est déclenchée par l'écart entre les
  // deux états, jamais par le geste, sinon la moitié des cas l'oublierait.
  useEffect(() => {
    if (editMode === barMode) return;
    Animated.timing(swap, {
      toValue: 0,
      duration: 130,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;
      setBarMode(editMode);
      Animated.timing(swap, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.back(1.6)),
        useNativeDriver: true,
      }).start();
    });
  }, [editMode, barMode, swap]);

  /*
    LE MODE ÉLECTRICITÉ — voir `store/usage`. Les vues (plan, volume) le lisent
    elles-mêmes ; l'écran, lui, en a besoin pour ce qui n'appartient qu'à lui :
    les deux pastilles du plan, son menu, son export, la fête des normes.
  */
  const modeElec = useModeElec();
  const estPro = useImageSansLogo();
  /*
    UNE FIN DE SCAN SANS RIEN À COCHER NE S'OUVRE PAS.

    Au grand public, la feuille ne propose que les meubles détectés. S'il
    n'y en a aucun, elle s'ouvrirait vide — « cochez ce que le plan
    intègre », et rien dessous. La question est donc consommée d'office :
    elle ne reviendra pas plus tard.
  */
  /*
    HORS MODE ÉLECTRICITÉ, PAS DE SECONDE FENÊTRE — revues « Inès » et
    « Léa » : une seule case, déjà cochée (« garder les meubles »), à valider
    après la carte bilan. Les meubles sont déjà sur le plan ; on les cache
    d'un appui (« Meubles ») ou on en retire un au doigt.
  */
  const rienACocher = !!arrivage && !modeElec;
  useEffect(() => {
    if (rienACocher) useScanStore.getState().oublierArrivage();
  }, [rienACocher]);
  /*
    LE PLAN S'ENREGISTRE TOUT SEUL — relevé du patron, point 4 de la
    réflexion « grand public ». Un plan neuf, jamais enregistré, s'effaçait
    douze heures après qu'on l'avait quitté : le particulier, qui n'a jamais
    vu un « Enregistrer » ailleurs que dans un traitement de texte, perdait
    son relevé. Chaque retouche s'écrit maintenant dans la bibliothèque,
    après un temps de calme. L'électricien garde sa mise de côté : il
    retouche le dossier d'un client, et décide lui-même du plan remis.
  */
  useEffect(() => {
    let minuterie: ReturnType<typeof setTimeout> | null = null;
    /*
      LE CALME, C'EST LE PLAN QUI NE CHANGE PAS — revue « Hugo » : le minuteur
      repartait à chaque changement du magasin, même une simple sélection ;
      qui touchait l'écran chaque seconde ne voyait jamais son étage
      enregistré. Il ne repart que si le PLAN change, et jamais au-delà de
      dix secondes d'attente.
    */
    let empreinte: unknown[] = [];
    let premiereAttente = 0;
    const desabonner = useScanStore.subscribe((st) => {
      if (!st.dirty) return;
      // En mode Électricité, seul le plan NEUF s'enregistre seul : la
      // retouche d'un plan client attend la décision de l'électricien.
      if (modeElec && !planJamaisEnregistre()) return;
      const nouvelle = [st.walls, st.rooms, st.openings, st.objects, st.fixtures, st.ceiling, st.notes, st.mesures, st.photos, st.scanName];
      const change = nouvelle.some((x, i) => x !== empreinte[i]);
      empreinte = nouvelle;
      if (!change && minuterie) return;
      const maintenant = Date.now();
      if (!minuterie) premiereAttente = maintenant;
      if (minuterie) clearTimeout(minuterie);
      const reste = Math.min(ENREGISTREMENT_AUTO_MS, Math.max(0, premiereAttente + 10_000 - maintenant));
      minuterie = setTimeout(() => {
        minuterie = null;
        useScanStore.getState().enregistrerAuto();
      }, reste);
    });
    return () => {
      desabonner();
      if (minuterie) clearTimeout(minuterie);
    };
  }, [modeElec]);
  /** L'exploration à la première personne est ouverte. */
  const [explorant, setExplorant] = useState(false);
  /*
    LA RÈGLE LIBRE — relevé du patron, point 7 de la réflexion « grand
    public ». Sortie, chaque appui pose un bout ; le troisième recommence.
    Ce qu'on garde devient une cote du plan (`addMesure`).
  */
  const [mesurant, setMesurant] = useState(false);
  const [regle, setRegle] = useState<{ a: Pt | null; b: Pt | null }>({ a: null, b: null });
  const [selMesure, setSelMesure] = useState<string | null>(null);
  /*
    L'HABILLAGE — relevé du patron, point 9 de la réflexion « grand public ».
    Le mur dont on choisit la teinte (et le côté, la pièce qu'il regarde),
    le meuble dont on choisit la couleur.
  */
  const [murAPeindre, setMurAPeindre] = useState<{ roomId: string; wallId: string } | null>(null);
  const [meubleATeinter, setMeubleATeinter] = useState<string | null>(null);
  /** La feuille « Décorer » : murs, sol et meubles d'une pièce, en 3D. */
  const [decorant, setDecorant] = useState(false);
  const toutesLesMesures = useScanStore((st) => st.mesures);
  /* Le bilan du relevé qui vient d'aboutir : voir `BilanDuReleve`. */
  const bilan = useBilanStore((st) => st.bilan);
  const fermerLeBilan = useBilanStore((st) => st.fermer);
  const canvasRef = useRef<View>(null);
  const partageEnAttente = useRef<null | (() => void)>(null);

  /*
    LE GLISSER-POSER DU CATALOGUE — cinquième des dix améliorations.

    Le plan remonte de quoi VISER (`ViseurPlan`) ; le catalogue, posé
    par-dessus, remonte le point du doigt. L'écran est le seul à voir les
    deux, c'est donc lui qui fait atterrir.

    LE CADRE SE MESURE AU LEVER DE LA TUILE, pas au lâcher :
    `measureInWindow` rend sa réponse plus tard, et un meuble posé une image
    après le doigt se pose à côté. Quand la tuile se lève, on a une seconde
    de geste devant soi — largement de quoi.
  */
  const viseurPlan = useRef<ViseurPlan | null>(null);
  const cadrePlan = useRef<CadreEcran | null>(null);
  const recevoirViseur = useCallback((v: ViseurPlan | null) => {
    viseurPlan.current = v;
  }, []);
  /** Le lâcher tomberait-il dans une pièce ? Le fantôme du doigt le dit. */
  const [poseValide, setPoseValide] = useState(true);
  /** Le nuancier de la pièce choisie est ouvert. */
  const [peignant, setPeignant] = useState(false);

  // Départ vers l'export : ondes qui traversent toute la page puis fondu.
  const { width: winW, height: winH } = useWindowDimensions();
  const ringScale = (Math.max(winW, winH) * 2.4) / 120;
  const [transiting, setTransiting] = useState(false);
  const waveAnim = useRef(new Animated.Value(0)).current;
  const goExport = () => {
    if (transiting) return;
    setTransiting(true);
    waveAnim.setValue(0);
    Animated.timing(waveAnim, {
      toValue: 1,
      duration: 580,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setScreen('export');
      setTransiting(false);
    });
  };

  /**
   * Lance un partage APRÈS la fermeture de la fenêtre.
   *
   * iOS ne présente pas deux écrans à la fois : demander la feuille de
   * partage pendant que la fenêtre modale se referme, et elle ne s'ouvre
   * jamais — sans la moindre erreur. Rien ne se passait au clic sur
   * « Image » ou « Liste du matériel », alors que le PDF, lui, marchait :
   * il passe par un changement d'écran, qui laisse le temps.
   */
  const apresFermeture = (action: () => void) => {
    partageEnAttente.current = action;
    // Android n'a pas `onDismiss` : on retombe sur un délai.
    if (Platform.OS !== 'ios') setTimeout(() => lancerPartage(), 350);
  };

  /** Exécute le partage mis de côté, une fois la fenêtre vraiment fermée. */
  const lancerPartage = () => {
    const action = partageEnAttente.current;
    partageEnAttente.current = null;
    action?.();
  };

  /** Capture la vue affichée (2D ou 3D) en PNG — avec watermark EchoPlan —
   *  et ouvre le partage. Le watermark n'apparaît que sur l'image. */
  const [capturing, setCapturing] = useState(false);
  const exportOuvert = useAccountStore((st) => st.exportOuvert);

  /*
    UNE IMAGE À LA FOIS, PRISE QUAND ELLE EST PRÊTE — revue I5.

    Trois défauts dans la même fonction : aucun verrou (deux appuis, deux
    captures, deux feuilles de partage) ; l'interface se vidait sans un mot
    le temps de la capture ; et la capture partait après un délai FIXE de 60
    ou 160 ms, qu'un téléphone occupé dépasse — l'image sortait alors sans
    ses cotes, ou sans le filigrane. On attend désormais le rendu RÉEL :
    l'effet qui suit la mise à l'écran de l'état de capture, puis deux
    images (la première pose, la seconde est affichée). Un garde-fou d'une
    seconde évite qu'une capture reste suspendue si l'effet ne venait pas.
  */
  const captureEnCours = useRef(false);
  const captureRendue = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!capturing || !captureRendue.current) return;
    const pret = captureRendue.current;
    captureRendue.current = null;
    requestAnimationFrame(() => requestAnimationFrame(() => pret()));
  }, [capturing, showMeasures]);

  const shareImage = async () => {
    if (captureEnCours.current) return;
    captureEnCours.current = true;
    haptic('leger');
    /*
      LES COTES PARTENT AVEC L'IMAGE — revue « Marie » : le plan rouvert
      avait ses cotes éteintes, et l'image partait sans une seule mesure.
      Le temps de la capture, elles s'allument ; elles reprennent ensuite
      l'état où on les avait laissées.
    */
    const cotesAvant = showMeasures;
    let garde: ReturnType<typeof setTimeout> | null = null;
    try {
      const rendue = new Promise<void>((r) => {
        captureRendue.current = r;
        garde = setTimeout(r, 1000);
      });
      if (vue === '2d' && !cotesAvant) setShowMeasures(true);
      setCapturing(true);
      await rendue;
      const uri = await captureRef(canvasRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
      });
      setCapturing(false);
      if (!cotesAvant) setShowMeasures(false);
      await RoomScan.shareFile(uri);
    } catch (e: any) {
      setCapturing(false);
      if (!cotesAvant) setShowMeasures(false);
      const p = signaler('capture', e, 'result');
      alerte(p.titre, p.message);
    } finally {
      if (garde) clearTimeout(garde);
      captureRendue.current = null;
      captureEnCours.current = false;
    }
  };

  /**
   * Partage le modèle 3D construit à partir de NOTRE plan — murs déplacés,
   * pièces fusionnées, cloisons ajoutées comprises. Le `.usdz` de RoomPlan,
   * lui, ignore toutes les retouches ; il reste accessible par « Modèle AR ».
   */
  const shareObj = async () => {
    /* L'invité regarde, le compte exporte : la barrière est ici — voir
       `exportOuvert`. */
    if (!exportOuvert('la 3D')) return;
    try {
      /*
        PLUSIEURS NIVEAUX : LA MAISON ENTIÈRE, EMPILÉE (revue « Léa »), un
        groupe par niveau. Un seul niveau : le fichier d'avant.
      */
      if (niveaux.length > 1) {
        const st = useScanStore.getState();
        const altitudes = altitudesDesNiveaux(st.walls);
        const parNiveau = [...niveaux]
          .sort((a, b) => a - b)
          .map((n) => {
            const j = filtrerAuNiveau(
              {
                walls: st.walls,
                openings: st.openings,
                rooms: st.rooms,
                fixtures: st.fixtures,
                photos: [],
                objects: st.objects,
                ceiling: st.ceiling,
              },
              n,
            );
            return {
              niveau: n,
              model: { walls: j.walls, openings: j.openings, objects: j.objects, rooms: j.rooms, fixtures: j.fixtures, ceiling: j.ceiling },
            };
          });
        await RoomScan.shareText(buildObjMaison(parNiveau, altitudes, scanName), objFilename(scanName));
        return;
      }
      const obj = buildObj(
        { walls, openings, objects, rooms, fixtures, ceiling },
        scanName,
      );
      await RoomScan.shareText(obj, objFilename(scanName));
    } catch (e: any) {
      const p = signaler('export', e, 'result');
      alerte(p.titre, p.message);
    }
  };

  /**
   * UNE MAISON N'A QU'UN TABLEAU : sa liste compte tous les niveaux, par la
   * même fonction que le devis. Faite pour le seul niveau affiché, celle de
   * l'étage commandait un second coffret et ses différentiels.
   */
  const listeDeLaMaison = () => {
    const t = useScanStore.getState();
    const { liste, pull, chutes } = listeDuLogement(t.walls, t.rooms, t.fixtures, t.ceiling, t.openings);
    const niveauDeLaPiece = new Map(t.rooms.map((r) => [r.id, niveauDe(r)]));
    const rang = (id?: string) => niveauDeLaPiece.get(id ?? '') ?? 0;
    return {
      liste: {
        ...liste,
        // De bas en haut, et chaque pièce dit son étage : deux « Chambre » ne se confondent pas.
        rooms: [...liste.rooms]
          .sort((a, b) => rang(a.id) - rang(b.id))
          .map((r) => ({ ...r, niveau: nomDuNiveau(rang(r.id)) })),
        issues: constatsDuLogement(t),
      },
      pull,
      buy: buyingList(pull, t.fixtures, t.ceiling, t.openings),
      chutes: chutes ?? [],
    };
  };

  /** La même liste pour un logement d'un seul niveau, tirée de ce que l'écran a déjà calculé. */
  const listeDuNiveau = () => {
    const liste = materialList(
      avecEauRelevee(roomInputs, objects),
      fixtures,
      wallRooms,
      placement,
      cheminements?.parCircuit,
      ceiling,
      { worktops: wallWorktops, logement },
    );
    // Les constats de pose rejoignent la conformité du document.
    liste.issues.push(...constatsDePose(walls, openings, roomInputs, fixtures));
    /*
      ET LES VOLUMES DE LA SALLE D'EAU — revue « Nadia » : l'écran signalait
      « Prise 16 A en volume 2 : interdit », la liste du matériel imprimait
      « Aucun écart relevé ». Ce que le contrôle a vu part avec elle.
    */
    liste.issues.push(...elecIssues.filter((x) => x.code === 'volumes' && x.fixtureId && x.severity === 'alerte'));
    // Le tirage et la commande : ce qu'un patron lit avant le reste.
    const pull = pullSchedule(
      liste.circuits,
      cheminements?.metre,
      cheminements?.approx,
      // L'appareillage donne le NOMBRE DE CONDUCTEURS, et c'est lui qui
      // decide du diametre — releve du patron : « les diametres
      // recommandes pour chaque tirage selon nombre de fils aux normes ».
      fixtures,
    );
    return { liste, pull, buy: buyingList(pull, fixtures, ceiling, openings), chutes: cheminements?.chutes ?? [] };
  };

  /**
   * La liste du matériel : ce qu'on envoie à un client ou à un fournisseur.
   * Elle sort du même relevé que le plan — pièces, appareils, circuits — et
   * n'a donc rien à ressaisir.
   */
  const shareMaterial = async () => {
    /* L'invité regarde, le compte exporte : la barrière est ici — voir
       `exportOuvert`. */
    if (!exportOuvert('la liste du matériel')) return;
    try {
      const { liste: list, pull, buy, chutes } = niveaux.length > 1 ? listeDeLaMaison() : listeDuNiveau();
      // Et la chute de tension de chaque circuit trop long.
      list.issues.push(...constatsDeChute(chutes));
      const tirage = { pull, buy };
      // L'entreprise et le client au cartouche, comme le dossier et le devis.
      const ent = entrepriseAImprimer(useEntreprise.getState());
      const { client: pour, address: chez } = useScanStore.getState();
      const bytes = buildMaterialPdf(scanName, list, tirage, {
        entreprise: ent,
        client: pour,
        address: chez,
        particulier: !modeElec && !ent,
      });
      await RoomScan.sharePDF(toBase64(bytes), materialFilename(scanName));
    } catch (e: any) {
      const p = signaler('export', e, 'result');
      alerte(p.titre, p.message);
    }
  };

  /**
   * LE MÉTRÉ EN TABLEUR — les mêmes chiffres, dans des colonnes.
   *
   * Le PDF se remet ; le tableur se chiffre. On y ajoute ce que le PDF ne
   * porte pas, faute de place : le périmètre de chaque pièce et sa surface
   * murale, qui commandent les saignées, les plinthes et les gaines.
   */
  const shareCsv = async () => {
    /* L'invité regarde, le compte exporte : la barrière est ici — voir
       `exportOuvert`. */
    if (!exportOuvert('le tableur')) return;
    try {
      // Le CSV chiffre AUSSI les constats : mêmes yeux que le PDF.
      const { liste: list, buy, chutes } = listeDuNiveau();
      /*
        CIRCUITS, TABLEAU ET BORDEREAU SONT CEUX DE LA MAISON : un seul coffret
        pour tous les niveaux. Le métré et l'appareillage, eux, restent ceux du
        niveau affiché, qui donne son nom au fichier.
      */
      const maison = modeElec && niveaux.length > 1 ? listeDeLaMaison() : null;
      if (maison) {
        list.circuits = maison.liste.circuits;
        list.differentials = maison.liste.differentials;
        list.board = maison.liste.board;
      }
      // Les chutes nomment des circuits : ceux qu'on vient de lister.
      list.issues.push(...constatsDeChute(maison ? maison.chutes : chutes));
      const metre: RoomMetre[] = parts.map((p) => {
        const nom = rooms.find((r) => r.id === p.roomId)?.name;
        // Le périmètre se prend sur le CONTOUR, pas sur la somme des murs :
        // un refend borde deux pièces, il ne compte qu'une fois de chaque
        // côté, et un mur qui dépasse ne rallonge pas la pièce.
        // Au nu des murs quand la pièce l'a (revues « Fatou » et « Claire »).
        const pts = p.surface?.nu ?? p.surface?.pts ?? [];
        let tour = 0;
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i];
          const b = pts[(i + 1) % pts.length];
          tour += Math.hypot(b.x - a.x, b.z - a.z);
        }
        const travaux = piecesTravaux.find((x) => x.roomId === p.roomId);
        return {
          name: nom || `Pièce ${parts.indexOf(p) + 1}`,
          area: p.surface?.area ?? null,
          habitable: habitable.pieces.find((x) => x.roomId === p.roomId)?.habitable ?? null,
          perimeter: pts.length > 0 ? tour : null,
          height: hauteurDeLaPiece(p),
          walls: p.walls.length,
          // La surface murale de « Travaux » : la même qu'au PDF et à l'écran.
          mursNets: travaux?.murs ?? null,
        };
      });
      // Ce qu'il faut acheter suit le métré, aux réglages de « Travaux » —
      // et sur les seules pièces qu'on y a laissées cochées.
      const reglages = useReglagesTravaux.getState();
      const retenues = piecesRetenues(
        piecesTravaux,
        reglages.horsTravaux,
        useScanStore.getState().currentSaveId,
        reglages.faienceMurale,
      );
      const a = achatsDe(retenues, reglages.hypotheses);
      await RoomScan.shareText(
        // Sans le mode Électricité, le fichier s'arrête au métré des pièces.
        buildMetreCsv(
          scanName,
          metre,
          modeElec ? list : null,
          retenues.length > 0
            ? { achats: a, cout: reglages.avecPrix ? coutDesAchats(a, reglages.prix) : null }
            : null,
          // Le bordereau, ruban LED compris (revue « Fatou »).
          modeElec ? (maison ? maison.buy : buy) : null,
          !!maison,
        ),
        // Un niveau parmi plusieurs se dit dans le nom (revue « Sébastien » :
        // les deux niveaux sortaient sous le même nom de fichier) — écrit
        // comme au PDF et au DXF (voir `nomDeFichier`).
        metreFilename(scanName, niveaux.length > 1 ? nomDuNiveau(niveauCourant) : undefined),
      );
    } catch (e: any) {
      const p = signaler('export', e, 'result');
      alerte(p.titre, p.message);
    }
  };

  /*
    LE PLAN EN DXF — le dessin qu'on reprend.

    Le PDF se remet à un client ; le DXF s'ouvre chez un architecte, un
    économiste, un cuisiniste — qui le posent sous LEUR projet et
    l'annotent. Il part par le même chemin que le métré : un fichier texte,
    et la feuille de partage du système.

    Il porte le NIVEAU AFFICHÉ, comme le PDF : un fichier qui empilerait
    deux étages donnerait un dessin où les murs du haut traversent les
    pièces du bas, et personne ne saurait les démêler.
  */
  const shareDxf = async () => {
    /* L'invité regarde, le compte exporte : la barrière est ici — voir
       `exportOuvert`. */
    if (!exportOuvert('le DXF')) return;
    try {
      await RoomScan.shareText(
        // Le plafond (rubans LED compris) en mode Électricité, là où il existe.
        buildDxf({ walls, openings, rooms, fixtures, objects, ceiling: modeElec ? ceiling : [] }),
        // Le niveau s'écrit comme au PDF et au tableur (voir `nomDeFichier`).
        dxfFilename(scanName, niveaux.length > 1 ? nomDuNiveau(niveauCourant) : undefined),
      );
    } catch (e: any) {
      const p = signaler('export', e, 'result');
      alerte(p.titre, p.message);
    }
  };

  /**
   * Pose un meuble à un point du plan, puis le sélectionne : un meuble
   * qu'on vient de poser, on va le déplacer.
   *
   * Un seul chemin de pose pour les deux gestes — l'appui bref qui vise le
   * centre d'une pièce, et le glisser-poser qui vise le doigt. Deux chemins
   * pour un même acte finissent toujours par diverger : l'un sélectionne le
   * meuble, l'autre non, et on ne sait plus lequel des deux on regarde.
   */
  const poserAu = (item: CatalogItem, at: Pt) => {
    const id = addObject(item, at.x, at.z);
    setDraftObject(id);
    setQuete('');
    setCatalogue(false);
    setShowFurniture(true);
    setSelectedWallId(null);
    setSelectedOpeningId(null);
    setSelectedObjectId(id);
    // Les cotes restent CACHÉES : on vient de poser un meuble, on veut le
    // placer, pas le redimensionner. La pastille de mesure les appellera.
    setObjDims(false);
    return id;
  };

  /** Pose un meuble au centre de la pièce demandée. */
  const poserDans = (item: CatalogItem, cible: RoomPart | null) => {
    poserAu(item, cible?.labelAt ?? { x: 0, z: 0 });
  };

  /** Les pièces du niveau, telles que l'atterrissage les demande. */
  const sallesDuLacher = (): SalleCible[] =>
    parts
      .filter((p) => p.surface)
      .map((p) => ({
        roomId: p.roomId,
        pts: p.surface!.pts,
        centre: p.labelAt,
      }));

  /** Le point du doigt, en mètres sur le plan. `null` s'il est hors cadre. */
  const viserLePlan = (page: { x: number; y: number }): Pt | null => {
    const v = viseurPlan.current;
    const cadre = cadrePlan.current;
    if (!v || !cadre) return null;
    return v.viser(page, cadre);
  };

  /**
   * LE MEUBLE EST EN MAIN, au-dessus de ce point.
   *
   * On mesure le cadre du plan à la première image du geste, puis on dit au
   * catalogue si le lâcher tomberait quelque part : le fantôme sous le
   * doigt change d'air, et l'on sait AVANT de lever le doigt si le meuble
   * va se poser. Un refus qui n'arrive qu'après coup se vit comme une
   * panne.
   */
  const suivreLeMeuble = (item: CatalogItem, page: { x: number; y: number }) => {
    const juger = () => {
      const monde = viserLePlan(page);
      const ok =
        monde !== null &&
        lacherUnMeuble({ width: item.w, depth: item.d }, monde, sallesDuLacher())
          .pose;
      setPoseValide(ok);
    };
    /*
      Le cadre n'arrive qu'à l'image suivante : juger sans lui affichait
      « Pas ici » dès la tuile levée, et jusqu'au premier mouvement du doigt.
    */
    if (!cadrePlan.current) {
      viseurPlan.current?.mesurer((c) => {
        cadrePlan.current = c;
        juger();
      });
      return;
    }
    juger();
  };

  /**
   * LE DOIGT SE LÈVE : le meuble atterrit, ou l'on dit pourquoi non.
   *
   * Trois refus, et chacun a ses mots. Hors du plan : rien ne se passe, le
   * catalogue revient — c'est le geste qu'on fait pour renoncer, il ne doit
   * pas produire de message. Hors de toute pièce : on le dit, parce que le
   * doigt était SUR le dessin et que le silence passerait pour un bogue.
   * Trop grand : on nomme la pièce visée et la place qu'il faudrait.
   */
  const lacherLeMeuble = (
    item: CatalogItem,
    page: { x: number; y: number } | null,
  ) => {
    setPoseValide(true);
    /*
      ON VISE, PUIS ON OUBLIE LE CADRE — dans l'autre ordre, viser n'avait
      plus de cadre et rendait toujours « hors du plan » : aucun meuble
      glissé ne se posait, sans un mot. Le cadre s'oublie quand même à chaque
      lâcher : le geste suivant remesure un plan qui a pu bouger.
    */
    const monde = page ? viserLePlan(page) : null;
    cadrePlan.current = null;
    if (!monde) return;
    const salles = sallesDuLacher();
    const verdict = lacherUnMeuble(
      { width: item.w, depth: item.d },
      monde,
      salles,
    );
    if (!verdict.pose) {
      haptic('butee');
      /*
        LE CATALOGUE S'EFFACE DEVANT LE REFUS — le message vit sur le plan ;
        la fenêtre revenue par-dessus le cachait en entier sur un petit
        téléphone, et le geste semblait n'avoir rien fait. « Meubler » la
        rouvre, la recherche encore tapée.
      */
      setCatalogue(false);
      if (verdict.raison === 'trop-grand') {
        const salle = salles.find((x) => x.roomId === verdict.roomId);
        // La place entre les murs, celle que `fitsInRoom` compare : d'axe en
        // axe, on refusait un canapé de 2,60 m à une pièce « de 2,60 m ».
        const e = salle ? roomExtent(salle.pts) : null;
        // `||` : une pièce tapée « Sur mesure » a un nom vide.
        const nom = rooms.find((r) => r.id === verdict.roomId)?.name || 'la pièce';
        astuce(
          e
            ? `${item.label} ne rentre pas : ${nom} n'offre que ${fr(
                Math.min(e.width, e.depth) - WALL_T,
                2,
              )} × ${fr(Math.max(e.width, e.depth) - WALL_T, 2)} m.`
            : `${item.label} ne rentre pas dans ${nom}.`,
          { icone: 'meubles' },
        );
      } else {
        astuce('Lâchez le meuble à l’intérieur d’une pièce.', {
          icone: 'meubles',
        });
      }
      return;
    }
    poserAu(item, verdict.at);
    haptic('succes');
  };

  /**
   * Choisit la pièce avant de poser.
   *
   * Deux garde-fous, parce qu'un meuble posé au petit bonheur est un meuble
   * qu'il faut ensuite rattraper au doigt : on refuse ce qui ne RENTRE pas
   * (un lit de 2 m dans un dégagement de 1,20 ne se place pas, il se
   * coince), et quand le scan compte plusieurs pièces on demande laquelle
   * plutôt que de parier sur la plus grande.
   */
  const placeObject = (item: CatalogItem) => {
    const salles = parts.filter((p) => p.surface);
    const boite = { width: item.w, depth: item.d };
    const possibles = salles.filter((p) => fitsInRoom(boite, p.surface!.pts));

    if (salles.length > 0 && possibles.length === 0) {
      const plus = salles
        .map((p) => roomExtent(p.surface!.pts))
        .sort((a, b) => b.width * b.depth - a.width * a.depth)[0];
      setCatalogue(false);
      setMenu({
        title: `${item.label} : trop grand`,
        subtitle: `Il lui faut ${fr(Math.min(item.w, item.d), 2)} × ${fr(
          Math.max(item.w, item.d),
          2,
        )} m de libre. La plus grande pièce du scan n'offre que ${fr(
          // Entre les murs, comme au lâcher.
          Math.min(plus.width, plus.depth) - WALL_T,
          2,
        )} × ${fr(Math.max(plus.width, plus.depth) - WALL_T, 2)} m.`,
        actions: [
          {
            label: 'Revenir au catalogue',
            hint: 'Choisir un meuble à la bonne taille',
            icon: 'sortir',
            onPress: () => setCatalogue(true),
          },
        ],
      });
      return;
    }

    if (possibles.length > 1) {
      setCatalogue(false);
      /*
        Une pièce tapée « Sur mesure » n'a pas encore de nom : jamais un
        bouton vide (revue « Théo »). Son rang se compte parmi TOUTES les
        pièces, comme dans « Décorer » : compté parmi les possibles, la
        troisième du plan devenait « Pièce 2 » ici seulement.
      */
      const nomDe = (p: RoomPart) => {
        const i = rooms.findIndex((r) => r.id === p.roomId);
        return rooms[i]?.name || `Pièce ${(i < 0 ? parts.indexOf(p) : i) + 1}`;
      };
      /*
        LES ABSENTES SE NOMMENT — la liste taisait les pièces trop petites :
        on y cherchait le WC, et l'on croyait le relevé incomplet. Trois
        noms, puis un compte : c'est un sous-titre, pas une seconde liste.
      */
      const exclues = salles.filter((p) => !possibles.includes(p)).map(nomDe);
      const enPlus = exclues.length - 3;
      const tropPetit =
        exclues.length > 0
          ? ` Trop petit\u00A0: ${exclues.slice(0, 3).join(', ')}${enPlus > 0 ? ` et ${pluriel(enPlus, 'autre')}` : ''}.`
          : '';
      setMenu({
        title: `Où poser ${item.label.toLowerCase()} ?`,
        subtitle: `Le meuble se pose au centre de la pièce choisie.${tropPetit}`,
        actions: possibles.map((p) => ({
          label: nomDe(p),
          hint: `${frM2(p.surface?.area ?? 0)} m² au sol`,
          icon: 'piece' as const,
          onPress: () => poserDans(item, p),
        })),
      });
      return;
    }

    poserDans(item, possibles[0] ?? salles[0] ?? null);
  };

  /**
   * « Dernière MAJ » : la date d'enregistrement du scan ouvert.
   *
   * Tant qu'il reste des modifications en attente, on le dit plutôt que
   * d'afficher une date périmée — c'est l'information utile à ce
   * moment-là. Aujourd'hui et hier se nomment, au-delà on date.
   */
  const majTexte = (() => {
    // Un plan qui n'a jamais été enregistré n'a pas de « modifications » :
    // c'est lui tout entier qui attend.
    if (dirty) {
      // Revue « Paul » : « non enregistrées » alors que le plan s'enregistre
      // tout seul — il croyait devoir faire quelque chose. Quand
      // l'enregistrement automatique s'en charge, on le dit.
      if (!modeElec || planJamaisEnregistre()) return 'Enregistrement automatique…';
      return planOuvertALaCorbeille !== false
        ? 'Plan non enregistré'
        : 'Modifications non enregistrées';
    }
    if (majDuPlanOuvert === null) return null;
    const d = new Date(majDuPlanOuvert);
    const heure = `${String(d.getHours()).padStart(2, '0')}h${String(
      d.getMinutes(),
    ).padStart(2, '0')}`;
    const jour = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const now = new Date();
    const aujourdhui = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    ).getTime();
    const ecart = Math.round((aujourdhui - jour) / 86400000);
    const quand =
      ecart <= 0
        ? `aujourd'hui à ${heure}`
        : ecart === 1
        ? `hier à ${heure}`
        : `le ${String(d.getDate()).padStart(2, '0')}/${String(
            d.getMonth() + 1,
          ).padStart(2, '0')} à ${heure}`;
    return `Dernière MAJ : ${quand}`;
  })();

  const selectedOpening =
    openings.find((o) => o.id === selectedOpeningId) ?? null;

  /** Retaille une menuiserie : sa largeur autour de son axe, sa hauteur
   *  depuis son allège. */
  const promptOpening = (id: string, quoi: 'largeur' | 'hauteur') => {
    const o = openings.find((x) => x.id === id);
    if (!o) return;
    const actuel = quoi === 'largeur' ? segLength(o) : o.height;
    setPrompt({
      title: quoi === 'largeur' ? 'Largeur de la menuiserie' : 'Hauteur de la menuiserie',
      subtitle:
        quoi === 'largeur'
          ? 'Elle se retaille autour de son axe.'
          : 'Le bas de la fenêtre ne bouge pas : c’est le haut qui suit.',
      value: actuel.toFixed(2).replace('.', ','),
      unit: 'm',
      numeric: true,
      /* Les cotes du commerce, à toucher plutôt qu'à taper — et celles de
         SA nature : on ne propose pas 63 pour une baie libre. */
      choix: pastilles(
        quoi === 'largeur'
          ? largeursCourantes(o.type as 'door' | 'window' | 'opening')
          : hauteursCourantes(o.type as 'door' | 'window' | 'opening'),
        'cm',
      ),
      verifier: verifierMetres(quoi === 'largeur' ? 'Largeur' : 'Hauteur', BORNES_MENUISERIE),
      onSubmit: (t) => {
        const v = lireMetres(t);
        if (v === null || !(v > 0)) return;
        if (quoi === 'largeur') resizeOpening(id, v, undefined);
        else resizeOpening(id, undefined, v);
      },
    });
  };

  /**
   * L'ALLÈGE : du sol au repos de la baie.
   *
   * C'est la cote qui décide d'une prise sous fenêtre ou d'un convecteur,
   * et elle se lit déjà partout — élévation, dossier imprimé. Elle se règle
   * ici. La menuiserie MONTE, elle ne se rogne pas : une fenêtre remontée
   * de dix centimètres reste une fenêtre de la même taille.
   */
  const promptAllege = (id: string) => {
    const o = openings.find((x) => x.id === id);
    if (!o) return;
    setPrompt({
      /*
        LE MOT SIMPLE MÈNE, LE MOT DU MÉTIER SUIT — sortie tout public :
        « allège » est le mot juste, et un mot que personne d'autre
        n'emploie. Écrit ainsi, le pro s'y retrouve et le particulier
        comprend ce qu'il règle. Le dossier PDF, document d'étude remis à
        des artisans, garde sa voix de pro.
      */
      title: 'Bas de fenêtre (allège)',
      subtitle: 'Du sol au bas de la fenêtre — la cote d’une prise dessous.',
      /* Depuis le SOL DU MUR, pas depuis le zéro du repère : ARKit place
         son origine à hauteur de main, et la cote lue au bandeau ne
         correspondait alors à rien de ce qu'on mesure sur place. */
      value: Math.max(0, o.yCenter - o.height / 2 - murPorteurDe(o, walls).sol)
        .toFixed(2)
        .replace('.', ','),
      unit: 'm',
      numeric: true,
      /* Zéro pour une porte-fenêtre, 110 au-dessus d'un plan de travail :
         quatre appuis qui couvrent presque tout un logement. */
      choix: pastilles(ALLEGES_COURANTES, 'cm'),
      verifier: verifierMetres('Bas de fenêtre', BORNES_ALLEGE),
      onSubmit: (t) => {
        const v = lireMetres(t, { zero: true });
        if (v !== null) setAllege(id, v);
      },
    });
  };

  const selectedWall = walls.find((w) => w.id === selectedWallId) ?? null;
  /*
    LE DÉCOUPAGE EN PIÈCES SE MÉMOÏSE — et pas seulement pour lui-même.

    Il était appelé nu, à chaque rendu de l'écran. C'est déjà du travail
    inutile ; le vrai coût était ailleurs : son résultat sert de DÉPENDANCE
    au cheminement des gaines et aux constats de conformité. Une référence
    neuve à chaque image, ce sont des `useMemo` qui ne mémoïsent plus rien —
    on recalculait tous les cheminements de câble du logement pendant qu'un
    doigt déplaçait un meuble.
  */
  const parts = useMemo(() => roomParts(walls, rooms), [walls, rooms]);
  /*
    LES TRAVAUX, PIÈCE PAR PIÈCE — peinture, sol, plinthes. Calculés sur le
    niveau affiché, comme tout l'écran : on refait un étage à la fois.
  */
  const piecesTravaux = useMemo(
    () =>
      travauxDesPieces(
        parts,
        openings,
        (id, rang) => rooms.find((r) => r.id === id)?.name || `Pièce ${rang + 1}`,
        // Le décor de « Décorer » : la peinture se compte par teinte.
        (id) => rooms.find((r) => r.id === id),
        // La crédence : les plans de travail relevés (revue « Paul »).
        ((plans) => (part: RoomPart) => longueurDeCredence(part, plans))(plansDeTravailParMur(walls, rooms, objects)),
      ),
    [parts, openings, rooms, walls, objects],
  );
  const surface = totalArea(parts);
  /*
    LA SURFACE HABITABLE DU LOGEMENT — relevé du patron, point 2 de la
    réflexion « grand public » : le chiffre qu'on écrit dans une annonce.
  */
  const habitable = useMemo(() => surfacesHabitables(rooms, parts, objects), [rooms, parts, objects]);
  /** La liste des surfaces que l'image partagée emporte (voir plus bas, `legendeImage`). */
  const legendeSurfaces = useMemo(() => {
    const virgule = frM2;
    const { lignes, autres } = lignesDeLaLegende(
      parts
        .filter((p) => (p.surface?.area ?? 0) > 0)
        .map((p, i) => ({
          id: p.roomId,
          nom: rooms.find((r) => r.id === p.roomId)?.name || `Pièce ${i + 1}`,
          aire: `${p.surface!.exact ? '' : '≈ '}${virgule(p.surface!.area)}`,
        })),
    );
    /*
      LE TOTAL EST LA SOMME DE CE QUI EST ÉCRIT — enquête des chiffres, comme
      au PDF (`sommeEcrite`, revue « Nadia ») : trois pièces à « 10,00 » et
      un total à « 30,01 » ; chaque surface s'arrondit avant de s'ajouter.
    */
    const auCentieme = arrondiM2;
    const total = auCentieme(parts.reduce((t, p) => t + auCentieme(p.surface?.area ?? 0), 0));
    /*
      L'HABITABLE PART AUSSI — revue « Bérénice » : l'image disait le sol
      (garage et véranda compris), pas le chiffre d'une annonce.
    */
    const hab =
      habitable.pieces.length > 0 && Math.abs(habitable.total - total) >= 0.05
        ? `${habitable.aVerifier > 0 ? '≈ ' : ''}${virgule(habitable.total)}`
        : null;
    return { lignes, autres, total: virgule(total), hab };
  }, [parts, rooms, habitable]);
  /*
    LE TOTAL DE LA MAISON — revue « Léa » : l'en-tête ne disait que le niveau
    affiché, et les 122 m² de la maison ne paraissaient qu'en page de garde
    du PDF. Avec deux niveaux ou plus, il s'ajoute aux chiffres du niveau.
  */
  const surfaceMaison = useMemo(() => {
    if (niveaux.length < 2) return null;
    let area = 0;
    let exact = true;
    /*
      ET L'HABITABLE DE LA MAISON — revue « Nadia » : l'en-tête donnait le
      sol des deux niveaux (99,5 m², trémie, escalier et cellier compris),
      jamais l'habitable de la maison (92,3), qui ne paraissait qu'au PDF.
    */
    let hab = 0;
    let aVerifier = 0;
    for (const n of niveaux) {
      const piecesN = toutesLesPieces.filter((r) => niveauDe(r) === n);
      const partsN = roomParts(
        tousLesMurs.filter((w) => niveauDe(w) === n),
        piecesN,
      );
      const t = totalArea(partsN);
      if (!t) continue;
      area += t.area;
      exact = exact && t.exact;
      const ids = new Set(piecesN.map((r) => r.id));
      const h = surfacesHabitables(piecesN, partsN, tousLesMeubles.filter((o) => !!o.roomId && ids.has(o.roomId)));
      hab += h.total;
      aVerifier += h.aVerifier;
    }
    return area > 0 ? { area, exact, habitable: hab, aVerifier } : null;
  }, [niveaux, tousLesMurs, toutesLesPieces, tousLesMeubles]);
  const mesuresDuNiveau = useMemo(
    () => toutesLesMesures.filter((m) => (m.niveau ?? 0) === niveauCourant),
    [toutesLesMesures, niveauCourant],
  );
  /** Un bout de règle s'accroche aux coins, au nu des murs, aux meubles. */
  const accrocherLaRegle = (p: Pt, tolerance: number) =>
    accrocher(p, walls, showFurniture ? objects : [], tolerance).pt;
  const viserRegle = (p: Pt, tolerance: number) => {
    const q = accrocherLaRegle(p, tolerance);
    haptic('leger');
    setRegle((r) => (!r.a || r.b ? { a: q, b: null } : { a: r.a, b: q }));
  };
  const sortirLaRegle = (oui: boolean) => {
    seuleSelection();
    setSelMesure(null);
    setRegle({ a: null, b: null });
    setMesurant(oui);
  };
  /*
    « ÇA PASSE ? » — relevé du patron, point 6 de la réflexion « grand
    public ». Les portes qu'un meuble empêche de s'ouvrir se rougissent sur
    le plan ; le meuble choisi dit s'il passe les portes jusqu'à sa pièce.
  */
  const battants = useMemo(() => battantsDesPortes(openings, walls, rooms), [openings, walls, rooms]);
  const bloquages = useMemo(() => meublesQuiBloquent(battants, objects, solDesMurs(walls)), [battants, objects, walls]);
  const portesBloquees = useMemo(() => new Set(bloquages.keys()), [bloquages]);
  // Le meuble choisi est-il logé entre des murs, un peu plus petit que sa place ?
  const calage = useMemo(() => (selectedObject ? calerDansLaNiche(selectedObject, walls) : null), [selectedObject, walls]);
  /** Le meuble choisi rentre-t-il dans sa pièce ? Voir `meubleDansLaPiece`. */
  const dansLaPiece = useMemo(
    () =>
      selectedObject
        ? meubleDansLaPiece(selectedObject, parts.map((p) => p.surface?.nu ?? p.surface?.pts ?? []))
        : null,
    [selectedObject, parts],
  );
  const calerMeuble = useScanStore((st) => st.calerMeuble);
  // Le verdict suit le meuble et ses cotes, pas chaque image d'un glissé.
  const verdictDePassage = useMemo(
    () => (selectedObject ? passageDuMeuble(selectedObject, { walls, openings, rooms }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedObject?.id, selectedObject?.width, selectedObject?.depth, selectedObject?.height, selectedObject?.roomId, walls, openings, rooms],
  );
  /*
    LES VERDICTS DU MEUBLE TENU, IMAGE PAR IMAGE — sans rendre l'écran.

    Pendant un glisser, le meuble vit « en vol » et le magasin ne l'apprend
    qu'au lâcher (voir `useEnVol`) : cet écran ne se rend plus à chaque
    image, et c'est tout le gain. Mais ce qui SUIT le meuble sous le doigt
    doit continuer de le suivre — « Rentre ✓ · 23 cm du mur », « Caler dans
    sa niche », les cotes de sa barre pendant qu'on l'étire, la porte qu'il
    vient bloquer. Ces vues-là s'abonnent seules au meuble en vol
    (`SuitLeDoigt`) et lisent ici les mêmes calculs qu'avant, refaits pour
    lui — une fois par image, partagés entre elles.
  */
  const verdictsEnVol = useRef<{
    o: ObjectData;
    v: {
      calage: typeof calage;
      dansLaPiece: typeof dansLaPiece;
      passage: typeof verdictDePassage;
      bloquages: typeof bloquages;
      portes: Set<string>;
    };
  } | null>(null);
  const verdictsDe = (o: ObjectData) => {
    if (o === selectedObject) {
      return { calage, dansLaPiece, passage: verdictDePassage, bloquages, portes: portesBloquees };
    }
    if (verdictsEnVol.current?.o === o) return verdictsEnVol.current.v;
    const memesCotes =
      !!selectedObject &&
      selectedObject.id === o.id &&
      selectedObject.width === o.width &&
      selectedObject.depth === o.depth &&
      selectedObject.height === o.height &&
      selectedObject.roomId === o.roomId;
    const b = meublesQuiBloquent(
      battants,
      objects.map((x) => (x.id === o.id ? o : x)),
      solDesMurs(walls),
    );
    const v = {
      calage: calerDansLaNiche(o, walls),
      dansLaPiece: meubleDansLaPiece(o, parts.map((p) => p.surface?.nu ?? p.surface?.pts ?? [])),
      passage: memesCotes ? verdictDePassage : passageDuMeuble(o, { walls, openings, rooms }),
      bloquages: b,
      portes: new Set(b.keys()),
    };
    verdictsEnVol.current = { o, v };
    return v;
  };
  // Une seule pièce : l'outil de nommage n'a pas besoin de sélection.
  const targetRoomId =
    selectedRoomId ?? (rooms.length === 1 ? rooms[0].id : null);
  const targetRoom = rooms.find((r) => r.id === targetRoomId) ?? null;
  /*
    LA FICHE DE LA PIÈCE CHOISIE — ce que le scan en a appris (voir
    `fichePiece`). Calculée seulement quand on l'ouvre.
  */
  const [ficheOuverte, setFicheOuverte] = useState(false);
  /* Le nord relevé au scan : il nomme l'exposition des fenêtres. */
  const nordReleve = useScanStore((st) => st.north);
  const ficheDeLaCible = useMemo(() => {
    if (!ficheOuverte || !targetRoom) return null;
    const part = parts.find((p) => p.roomId === targetRoom.id);
    if (!part) return null;
    // La surface habitable de CETTE pièce, comme l'en-tête et le dossier la
    // comptent : elle ne paraissait que sous un rampant.
    const lue = habitable.pieces.find((x) => x.roomId === targetRoom.id);
    const habitableDeLaCible = lue ? lue.habitable : null;
    return {
      ...ficheDeLaPiece({
      // Au nu, comme le plan, le PDF, le tableur et les travaux.
      contour: part.surface?.nu ?? part.surface?.pts ?? [],
      surface: part.surface?.area ?? 0,
      surfaceExacte: !!part.surface?.exact,
      centre: part.labelAt,
      murs: part.walls,
      tousLesMurs: walls,
      ouvertures: openings,
      objets: objects.filter((o) => o.roomId === targetRoom.id),
      fixtures,
      north: nordReleve,
      releve: targetRoom.releve,
      hauteurPiece: hauteurDeLaPiece(part),
      }),
      surfaceHabitable: habitableDeLaCible,
      raisonHabitable: lue?.raison ?? null,
    };
  }, [ficheOuverte, targetRoom, parts, walls, openings, objects, fixtures, nordReleve, habitable]);
  const targetPart = parts.find((p) => p.roomId === targetRoomId) ?? null;
  // Au nu pour une pièce dessinée : ce que donne le mètre (voir `contourAuNu`).
  const targetExtent = targetPart?.surface
    ? etendueDeLaPiece(targetPart.surface)
    : { width: 0, depth: 0, angle: 0 };
  // Deux familles de constats, une seule liste : celui qui regarde son plan
  // se moque de savoir si le défaut est géométrique ou électrique.
  /*
    TROIS CALCULS EN CHAÎNE — et c'est la chaîne qui coûtait.

    Chacun sert de dépendance au suivant, et le dernier sert au cheminement
    des gaines. Non mémoïsés, ils rendaient une référence neuve à chaque
    image : les `useMemo` qui en dépendent ne mémoïsaient donc plus rien, et
    l'on recalculait tous les cheminements de câble du logement pendant
    qu'un doigt déplaçait un meuble.

    `fixturePlacement` est le plus lourd des trois : il passe par
    `interiorSide`, qui redécoupe le logement pour CHAQUE appareil.
  */
  const roomInputs = useMemo(() => roomInputsOf(rooms, parts), [rooms, parts]);
  const wallRooms = useMemo(() => wallToRooms(roomInputs), [roomInputs]);
  const placement = useMemo(
    () => fixturePlacement(fixtures, walls, roomInputs),
    [fixtures, walls, roomInputs],
  );
  /**
   * Plans de travail par mur : la règle des 1,30 m dit « hors plan de
   * travail », encore faut-il savoir où il y en a un.
   */
  const wallWorktops = useMemo(() => plansDeTravailParMur(walls, rooms, objects), [walls, rooms, objects]);

  /**
   * Cheminement des gaines et métré : même source que l'export, pour que le
   * document et l'écran ne racontent jamais deux choses.
   */
  /*
    LES ANALYSES ATTENDENT QUE LE DOIGT SE LÈVE — voir `store/geste`.

    Glisser un mur, un meuble, un spot écrit le magasin à chaque image, et
    relançait ici, à chaque image, les cheminements, le devis, les circuits,
    les volumes et les diagnostics — que personne ne lit pendant le geste.
    Ils lisent maintenant le plan FIGÉ au début du geste, et se refont une
    fois au lâcher. Le dessin, lui, suit le doigt.
  */
  const fige = useFigePendantLeGeste({
    walls,
    rooms,
    parts,
    fixtures,
    placement,
    ceiling,
    openings,
    roomInputs,
    wallRooms,
    wallWorktops,
    objects,
  });

  const cheminements = useMemo(
    () => planRoutes(fige.walls, fige.rooms, fige.parts, fige.fixtures, fige.placement, fige.ceiling, fige.openings),
    [fige.walls, fige.rooms, fige.parts, fige.fixtures, fige.placement, fige.ceiling, fige.openings],
  );

  /**
   * LE TOTAL DU DEVIS, POSÉ SUR LE PLAN.
   *
   * Relevé du patron : « un bouton discret où on affiche le € total mis à
   * jour à chaque modification ». Il se recalcule donc avec le plan — poser
   * une prise le fait monter — et il passe par `chiffrerLePlan`, le même
   * chemin que la page du devis : le bouton et la page ne peuvent pas
   * annoncer deux prix.
   *
   * Un logement sans le moindre appareil n'a pas de prix, il a un plan : le
   * bouton reste alors muet, comme celui des normes devant une installation
   * qui n'a pas commencé.
   */
  /* Le taux de l'artisan et la nature du chantier : la pose entre au total. */
  const tauxPose = useReglagesPose((r) => r.taux);
  const chantierPose = useReglagesPose((r) => r.chantier);
  useEffect(() => {
    useReglagesPose.getState().charger().catch(() => {});
  }, []);
  const totalDevis = useMemo(() => {
    /*
      LA MAISON ENTIÈRE, COMME LA PAGE DU DEVIS — revue « Mehdi » : sur un
      R+1, la pastille ne chiffrait que le niveau affiché (2 050,47 € au
      rez-de-chaussée, 1 156,57 € à l'étage) quand la page annonçait la
      maison. Le calcul suit toujours le plan figé pendant un geste : on
      relit le magasin quand le niveau affiché a fini de bouger.
    */
    const tout = useScanStore.getState();
    if (tout.fixtures.length === 0 && tout.ceiling.length === 0) return null;
    const devis = chiffrerLePlan(
      tout.walls,
      tout.rooms,
      tout.fixtures,
      tout.ceiling,
      gammeDevis,
      new Set(devisEcartes),
      tout.openings,
      // Les mêmes corrections que la page du devis : quantités, caddie, prix.
      { quantites: devisQuantites, ajouts: devisAjouts, prix: devisPrix },
    );
    /*
      POSE COMPRISE, TTC — revue « Gérard » : la pastille disait le matériel
      seul (« Devis 1,5 k€ ») quand le PDF ajoutait la pose. `prixDuDevis`,
      comme la page et le PDF : un seul prix.
    */
    // Et LE PRIX DE L'ARTISAN, comme la page : coefficient, lignes libres,
    // heures corrigées, TVA choisie. Sans eux, la pastille et la page se
    // contredisaient dès qu'un réglage du devis était touché.
    return prixDuDevis(
      devis,
      tout.fixtures,
      tout.ceiling,
      { taux: tauxPose, chantier: chantierPose },
      {
        prixAchat: prixDAchat(devis.lignes, (code) => cleDuTarif(code, devis.gamme), tarifPro),
        coefficient: coefficientVente,
        lignesLibres: tout.devisLignesLibres,
        heures: tout.devisHeures,
        tva: tout.devisTva,
      },
    ).totaux.ttc;
    // Le plan figé du niveau sert de signal : le calcul lit la maison entière.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    fige.walls,
    fige.rooms,
    fige.fixtures,
    fige.ceiling,
    gammeDevis,
    devisEcartes,
    fige.openings,
    devisQuantites,
    devisAjouts,
    devisPrix,
    tauxPose,
    chantierPose,
    tarifPro,
    coefficientVente,
    devisLignesLibres,
    devisHeures,
    devisTva,
  ]);

  /**
   * À QUELLE HAUTEUR ARRIVE CHAQUE GAINE.
   *
   * Le tracé s'arrête à l'aplomb de l'appareil ; c'est cette table qui dit
   * de combien le tube remonte ensuite — vingt-cinq centimètres pour une
   * prise, un mètre dix pour un interrupteur, la hauteur sous plafond pour
   * un point lumineux. Sans elle, le modèle montrait des gaines qui
   * s'arrêtent au sol, sous des appareils alimentés par magie.
   *
   * Les tracés passés au plafond portent maintenant leurs hauteurs dans
   * leur pose (montée, plafond, retombée — voir `TraceGaine`) : la table ne
   * sert plus qu'à un tracé qui n'en aurait pas.
   */
  const hauteursDesservies = useMemo(() => {
    const t: Record<string, number> = {};
    for (const f of fixtures) t[f.id] = f.height;
    for (const cl of ceiling) {
      const piece = parts.find((p) => p.roomId === cl.roomId);
      const h = (piece?.walls ?? walls).reduce((m, w) => Math.max(m, w.height), 0);
      t[cl.id] = h || 2.5;
    }
    return t;
  }, [fixtures, ceiling, parts, walls]);

  /**
   * Repère de circuit par appareil (C1, C2…).
   *
   * C'est ce qu'on lit sur le chantier : le plan dit quoi tirer où, et le
   * schéma unifilaire porte les mêmes repères. Ils se calculent sans
   * tableau posé — un circuit existe dès qu'il y a des appareils.
   */
  /*
    LES DÉPARTS D'ABORD, LES REPÈRES ENSUITE.

    Ils sortaient d'un `planCircuits` anonyme, consommé sur place par
    `fixtureMarks` : le plan 2D recevait les repères, et personne d'autre ne
    pouvait rien en faire. La maquette 3D en a besoin ENTIERS — pour montrer
    le départ d'une prise, il faut ses sœurs, ses points de plafond, son
    calibre et sa section, pas seulement l'étiquette « C2 ».

    Un seul calcul, donc, et deux lectures : c'est la règle de la maison sur
    les circuits comme sur les prix. Deux appels donneraient deux découpages
    le jour où l'un des deux jeux d'entrées glisserait — et un plan qui dit
    « C3 » devant un modèle qui dit « C2 » est pire que pas de repère.
  */
  const circuitsDuPlan = useMemo(() => {
    /*
      SUR UNE MAISON À ÉTAGES, LES REPÈRES DE LA MAISON — revue « Mehdi » :
      à l'étage, « C1 » désignait les prises sur le plan et la plaque au
      tableau. Le tableau numérote les départs de toute la maison
      (`circuitsDuLogement`) ; le plan lit les mêmes.
    */
    if (niveaux.length > 1) {
      const tout = useScanStore.getState();
      return circuitsDuLogement(tout.walls, tout.rooms, tout.fixtures, tout.ceiling);
    }
    const pieceDe = (f: Fixture) =>
      fige.rooms.find((r) => r.id === fige.placement.get(f.id));
    return planCircuits(
      fige.fixtures,
      (f) => pieceDe(f)?.name ?? '',
      (f) => priseDeCuisine(f, pieceDe(f)),
      (f) => pieceDe(f)?.id,
      fige.ceiling,
    );
    // Le niveau figé sert de signal ; une maison à étages relit tout le magasin.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fige.fixtures, fige.rooms, fige.placement, fige.ceiling, niveaux.length]);
  const marks = useMemo(() => fixtureMarks(circuitsDuPlan), [circuitsDuPlan]);
  /*
    D'UNE FENÊTRE À L'AUTRE — iOS refuse d'en présenter une pendant qu'une
    autre se retire : on laisse la première partir.
  */
  /*
    ET LE DÉLAI NE SURVIT PAS À L'ÉCRAN — revue I5 : quitter le plan pendant
    ces quatre cents millisecondes laissait la minuterie ouvrir une feuille
    sur un écran démonté. Les suites en attente sont rangées, et levées au
    démontage.

    Le délai reste un délai : la bonne attente serait la fermeture EFFECTIVE
    (`onClosed` de la coquille, comme le font les menus), mais les feuilles
    d'où partent ces suites — le tableau existant, le tableau fini,
    « Décorer » — ne l'exposent pas encore.
  */
  const suitesEnAttente = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const suites = suitesEnAttente.current;
    return () => {
      suites.forEach((h) => clearTimeout(h));
      suites.clear();
    };
  }, []);
  const ouvrirApres = (ouvrir: () => void, delai = 450) => {
    const h = setTimeout(() => {
      suitesEnAttente.current.delete(h);
      ouvrir();
    }, delai);
    suitesEnAttente.current.add(h);
  };

  /**
   * Volumes de salle d'eau : le seul contrôle où une erreur est dangereuse.
   * Il ne s'active que si une baignoire ou une douche est posée — sans
   * mobilier, l'app ne peut rien affirmer, et le dire vaut mieux que
   * rassurer.
   */
  /** Combien de zones humides le relevé porte : le calque en dépend. */
  const zonesHumides = useMemo(() => wetZones(objects, solDesMurs(walls)).length, [objects, walls]);

  const volumes = useMemo(
    () => volumesDesAppareils(fige.walls, fige.rooms, fige.fixtures, fige.placement, fige.objects),
    [fige.objects, fige.walls, fige.fixtures, fige.rooms, fige.placement],
  );

  /**
   * Les constats, calculés UNE fois par changement de plan.
   *
   * Ils étaient recalculés à chaque rendu — donc à chaque image d'un geste
   * sur la vue 3D, alors que ni les murs ni l'appareillage ne bougent
   * pendant qu'on tourne autour. `checkElectrical` parcourt tous les
   * appareils croisés à toutes les pièces, `checkPlan` tous les murs : c'est
   * exactement le genre de travail qu'un doigt posé sur l'écran ne doit pas
   * déclencher soixante fois par seconde.
   */
  /*
    ET SEULEMENT EN MODE ÉLECTRICITÉ : c'est le calcul le plus lourd de
    l'écran, et le grand public n'en voit jamais le résultat — ni pastille,
    ni constat. On ne le paie pas pour rien.
  */
  const elecIssues = useMemo(
    () =>
      !modeElec
        ? []
        : checkElectrical(
            avecEauRelevee(fige.roomInputs, fige.objects),
            fige.fixtures,
            fige.wallRooms,
            fige.placement,
            volumes,
            fige.wallWorktops,
            fige.ceiling,
            // La géométrie ouvre les constats de pose : face extérieure d'un
            // mur, appareil dans le vide d'une baie.
            { walls: fige.walls, openings: fige.openings },
            // Le tableau, le détecteur de fumée : ceux du logement entier.
            logement,
          ),
    [
      modeElec,
      fige.roomInputs,
      fige.fixtures,
      fige.wallRooms,
      fige.placement,
      volumes,
      fige.wallWorktops,
      fige.ceiling,
      fige.walls,
      fige.openings,
      fige.objects,
      logement,
    ],
  );
  /*
    LES MEUBLES QUI SE CHEVAUCHENT, l'un au moins posé à la main — revue
    « Théo ». Le contrôle le dit, et le plan garde leur trait rouge.
  */
  const chevauchements = useMemo(
    () =>
      meublesQuiSeChevauchent(
        fige.objects.map((o) => {
          const f = toFootprint(o);
          return {
            id: o.id,
            cx: f.cx,
            cz: f.cz,
            width: f.width,
            depth: f.depth,
            yaw: f.yaw,
            y0: f.yCenter - f.height / 2,
            y1: f.yCenter + f.height / 2,
            category: o.category,
          };
        }),
      ).filter(([a, b]) => !duReleve(a) || !duReleve(b)),
    [fige.objects],
  );
  const meublesEnConflit = useMemo(() => new Set(chevauchements.flat()), [chevauchements]);
  const issues: Constat[] = useMemo(
    () => [
      ...checkPlan(fige.walls, fige.rooms, fige.openings).map((i, n) => ({
        key: `p${n}`,
        message: i.message,
        hint: i.hint,
        severity: i.severity as string,
        wallId: i.wallId,
        roomId: i.roomId,
        code: i.kind,
        // Le linteau raboté sait se corriger : un appui le remonte au
        // niveau des autres baies.
        fix:
          i.kind === 'linteau' && i.openingId && i.linteau
            ? ({
                type: 'linteau',
                openingId: i.openingId,
                haut: i.linteau,
                label: 'Remonter au niveau des autres',
              } as const)
            : undefined,
      })),
      ...elecIssues.map((i, n) => ({
        key: `e${n}`,
        message: i.message,
        hint: i.regle,
        severity: i.severity as string,
        roomId: i.roomId,
        fixtureId: i.fixtureId,
        // Le sujet et le geste voyagent avec le constat : l'icône de la
        // ligne et son bouton « corriger » en vivent.
        code: i.code,
        fix: i.fix,
      })),
      /*
        LA CHUTE DE TENSION — le circuit trop long pour sa section, dit au
        contrôle (voir `chute.ts`). Une information, pas une alerte : le
        cheminement est tracé, pas mesuré.
      */
      ...(modeElec ? constatsDeChute(cheminements?.chutes ?? []) : []).map((i, n) => ({
        key: `c${n}`,
        message: i.message,
        hint: i.regle,
        severity: i.severity as string,
        code: i.code,
      })),
      /*
        DEUX MEUBLES QUI SE CHEVAUCHENT — revue « Théo ». Seulement quand
        l'un des deux a été posé à la main : deux boîtes du scan qui se
        frôlent sont l'imprécision ordinaire du relevé.
      */
      ...chevauchements.map(([a, b], n) => {
        const ma = fige.objects.find((o) => o.id === a);
        const mb = fige.objects.find((o) => o.id === b);
        const na = ma ? nomDuMeuble(ma) : 'Un meuble';
        const nb = mb ? nomDuMeuble(mb).toLowerCase() : 'un autre';
        return {
          key: `m${n}`,
          message: `${na} et ${nb} se chevauchent`,
          hint: 'Glissez l’un des deux, ou « Placer au centimètre » à 0 cm de l’autre.',
          severity: 'alerte',
          code: 'meuble',
          roomId: ma?.roomId,
          objectId: duReleve(a) ? b : a,
        };
      }),
      /*
        UNE PORTE QU'UN MEUBLE GÊNE — relevé du patron, point 6 de la
        réflexion « grand public ». Une information : un meuble relevé au
        scan peut être à dix centimètres de sa place réelle.
      */
      ...[...meublesQuiBloquent(battantsDesPortes(fige.openings, fige.walls, fige.rooms), fige.objects, solDesMurs(fige.walls))].map(
        ([porteId, ids], n) => {
          const porte = fige.openings.find((o) => o.id === porteId)!;
          const nom = nomDeLaPorte(porte, fige.rooms, fige.parts);
          const meuble = fige.objects.find((o) => o.id === ids[0]);
          /*
            POSÉ À LA MAIN, C'EST UNE ALERTE — revue « Théo » : le canapé
            d'angle dans le débattement de la porte d'entrée ne comptait pas
            dans la pastille. Un meuble relevé au scan peut être à dix
            centimètres de sa place : une information. Un meuble qu'on a
            posé soi-même est où on l'a mis : la porte ne s'ouvrira pas.
          */
          const aLaMain = ids.some((id) => !duReleve(id));
          return {
            key: `b${n}`,
            // Son nom, comme au chevauchement plus haut : « Mon canapé » posé
            // sur mesure s'y lisait « rangement », sa catégorie.
            message: `${nom.charAt(0).toUpperCase()}${nom.slice(1)} : ${
              ids.length > 1 ? 'des meubles gênent' : `${meuble ? nomDuMeuble(meuble).toLowerCase() : 'un meuble'} gêne`
            } son ouverture`,
            hint:
              'Le vantail heurte le meuble avant d’être grand ouvert. Décalez le meuble, ' +
              'ou faites ouvrir la porte de l’autre côté depuis son menu.',
            severity: aLaMain ? 'alerte' : 'info',
            code: 'porte',
            /*
              LA PIÈCE DU MEUBLE, PAS CELLE DE LA PORTE : c'est lui qu'on
              décale. Une porte relevée n'a pas de pièce à elle, et le repli
              de `roomOf` rend la première du plan : la carte se rangeait au
              salon, et l'appui l'y emmenait. Pour un meuble sans pièce non
              plus, même repli : on l'écarte (''), et c'est sa place qui dit
              la pièce. Hors de toutes, le constat va à « Plan ».
            */
            roomId: (meuble && pieceDuMeubleDansLePlan({ ...meuble, roomId: meuble.roomId ?? '' }, fige.parts)) || undefined,
          };
        },
      ),
    ],
    [fige.walls, fige.rooms, fige.openings, fige.objects, fige.parts, elecIssues, modeElec, cheminements, chevauchements],
  );
  const alertes = useMemo(
    () => issues.filter((i) => i.severity === 'alerte').length,
    [issues],
  );
  const aPrevoir = alimentationsAPrevoir(fixtures).length > 0;
  /*
    LE PLAN PASSE AUX NORMES — et l'application le dit, une fois.

    Ce moment n'existait nulle part : on comptait les réserves, on les
    listait, et passer de « 1 » à « 0 » ne produisait rien — le compteur
    disparaissait. Or c'est LE moment du travail d'électricien, celui où le
    plan devient montrable au client. Les gardes vivent dans `auxNormes` :
    il faut avoir eu des réserves, avoir posé, et ça ne se dit qu'une fois
    par plan.
  */
  useEffect(() => {
    if (!modeElec) return;
    celebrerSiAuxNormes({ reserves: alertes, appareils: fixtures.length + ceiling.length, aPrevoir });
  }, [modeElec, alertes, fixtures.length, ceiling.length, aPrevoir]);
  /* Un autre dossier s'ouvre : la récompense appartient au plan suivant. */
  useEffect(() => {
    resetCelebration();
  }, [currentSaveId]);
  /*
    LES CONSTATS QUI NE DÉPENDENT PAS DE LA POSE.

    Relevé du patron, capture à l'appui : la pastille restait GRISE alors
    que le panneau annonçait « 9 points à corriger » — dont sept sur le
    plan, des baies cadrées sous leur tablier de volet, avec le geste tout
    prêt : « Remonter le linteau ».

    Le verdict attendait le premier appareil, et c'est une bonne règle pour
    ce qui SE COMPTE en appareils : on ne reproche pas cinq socles
    manquants à quelqu'un qui vient d'ouvrir l'application. Mais un défaut
    de relevé n'est pas un reproche prématuré — il est vrai avant la pose,
    et il se corrige d'un appui.

    Les constats du plan portent une clé « p… », ceux de l'électricité une
    clé « e… » : c'est le seul endroit où les deux familles se distinguent,
    et ce n'est pas un hasard — le reste de l'écran les traite ensemble,
    « celui qui regarde son plan se moque de savoir si le défaut est
    géométrique ou électrique ».
  */
  const alertesDePlan = useMemo(
    () =>
      issues.filter(
        (i) => i.severity === 'alerte' && !i.key.startsWith('e'),
      ).length,
    [issues],
  );

  /*
    ON QUITTE UN PLAN SANS QU'IL NOUS RETIENNE — et sans rien perdre.

    Il y a eu une fenêtre « Modifications non enregistrées » à chaque sortie,
    avec ses trois issues. Relevé du patron : « on ne doit plus voir le
    message pop-up qui embête ». Le travail se RANGE à la place : un plan
    neuf entre dans la liste pour douze heures, les modifications d'un plan
    enregistré attendent à côté de lui — voir `ui/miseDeCote`.
  */
  /*
    LES ASTUCES SE POSENT SOUS LA RANGÉE DU HAUT — relevé du patron : en bas,
    « le plan était déjà d'équerre » et les autres couvraient la barre
    d'outils. Le plan déclare où finit sa rangée « Explorer · 2D » (et ses
    onglets de niveaux, s'il y en a) ; l'hôte des astuces s'y accroche. En
    quittant le plan, ou pendant un relevé qui masque la rangée, elles
    retournent en bas.
  */
  const rangeeDuHaut = useRef<View>(null);
  const ongletsDuHaut = useRef<View>(null);
  const ancrerLesAstuces = useCallback(() => {
    let bas = 0;
    let restants = 0;
    const lire = (v: View | null) => {
      if (!v) return;
      restants += 1;
      v.measureInWindow((_x, y, _l, h) => {
        if (h > 0) bas = Math.max(bas, y + h);
        restants -= 1;
        if (restants === 0 && bas > 0) useAstuce.getState().ancrer(bas);
      });
    };
    lire(rangeeDuHaut.current);
    lire(ongletsDuHaut.current);
  }, []);
  useEffect(() => {
    if (capturing) useAstuce.getState().ancrer(null);
    else ancrerLesAstuces();
  }, [capturing, ancrerLesAstuces]);
  useEffect(() => () => useAstuce.getState().ancrer(null), []);

  const sortirDuPlan = () => {
    rangerLeTravail();
    // Hors du plan, un « Annuler » ne vaut plus (revue « Paul »).
    useAstuce.getState().oublierLesAnnulations();
    setScreen(resultOrigin === 'library' ? 'library' : 'home');
  };

  /*
    REPARTIR DE ZÉRO range aussi ce qu'on quitte : « Nouveau scan » efface
    le brouillon des trente secondes, et sans ce rangement le travail ne se
    retrouverait nulle part.
  */
  const repartirDeZero = () => {
    rangerLeTravail();
    reset();
  };
  /** Un scan qui ne démarre pas le DIT — il échouait sans un mot. */
  const refusDuScan = (e: any) => {
    const p = signaler('releve', e?.message != null ? e : 'Le scan n’a pas pu démarrer.', 'result');
    alerte(p.titre, p.message);
  };
  /*
    « NOUVEAU SCAN » SCANNE — correctif de l'audit : il ramenait à l'accueil.
    Il demande d'abord : le plan ouvert est rangé, pas perdu, mais on quitte.
  */
  const nouveauScan = () =>
    alerte('Commencer un nouveau scan ?', 'Ce plan est rangé dans Mes plans : vous le retrouverez tel quel.', [
      { label: 'Annuler' },
      {
        label: 'Scanner',
        onPress: () => {
          repartirDeZero();
          lancerUnScan().catch(refusDuScan);
        },
      },
    ]);

  /** Amène sous les yeux l'élément visé par un constat. */
  const goToIssue = (issue: Constat) => {
    setChecking(false);
    setTab('2d');
    setEditMode(true);
    setSelectedObjectId(null);
    // Revue « Nadia » : « Prise 16 A en volume 2 » menait à la pièce. Le
    // constat d'un appareil ouvre sa fiche, sur son mur.
    const appareil = issue.fixtureId ? fixtures.find((f) => f.id === issue.fixtureId) : undefined;
    if (appareil) {
      setSelectedRoomId(null);
      setSelectedWallId(null);
      ouvrirLaFiche(appareil);
      return;
    }
    if (issue.objectId) {
      // Le meuble posé à la main : c'est lui qu'on déplace.
      setSelectedWallId(null);
      setSelectedRoomId(null);
      setSelectedObjectId(issue.objectId);
    } else if (issue.wallId) {
      setSelectedRoomId(null);
      setSelectedWallId(issue.wallId);
    } else if (issue.roomId) {
      setSelectedWallId(null);
      setSelectedRoomId(issue.roomId);
    }
  };

  // Le bouton « Couleurs » n'a de sens que si le scan en a relevé.
  const colorsAvailable = hasCapturedColors(
    walls,
    rooms.map((r) => r.floor),
  );

  /** Ouvre le choix du nom pour une pièce (appui sur son cartouche). */
  /**
   * TOUCHER LE NOM D'UNE PIÈCE OUVRE SES OPTIONS, pas le renommage.
   *
   * Le cartouche ouvrait directement la liste des noms. C'est le geste le
   * plus fréquent, mais pas le seul : on touche aussi une pièce pour
   * corriger sa hauteur, la fusionner avec la voisine que le scan a
   * séparée, ou la retirer. Un appui qui n'ouvre QU'UNE des cinq portes en
   * ferme quatre — et l'utilisateur ne sait pas qu'elles existent.
   */
  /** La pièce porte-t-elle de l'appareillage (au mur, côté pièce, ou au plafond) ? */
  const aDeLAppareillage = (roomId: string) =>
    ceiling.some((c) => c.roomId === roomId) || fixtures.some((f) => placement.get(f.id) === roomId);
  const promptRoomFor = (roomId: string) => {
    setSelectedRoomId(roomId);
    const piece = rooms.find((r) => r.id === roomId);
    const autres = rooms.filter((r) => r.id !== roomId).length;
    setMenu({
      title: piece?.name || 'Pièce sans nom',
      subtitle: 'Ce qu’on peut faire de cette pièce.',
      actions: [
        /*
          LA FICHE, SANS PASSER PAR L'ÉDITION — correctif de l'audit : elle
          ne s'ouvrait que depuis la barre de la pièce, en mode édition.
        */
        {
          label: 'Fiche de la pièce',
          hint: 'Surfaces, hauteur, volume, ouvertures.',
          icon: 'piece' as const,
          onPress: () => setFicheOuverte(true),
        },
        {
          label: 'Renommer',
          icon: 'renommer' as const,
          onPress: () => setNaming(true),
        },
        {
          label: 'Hauteur sous plafond',
          icon: 'hauteur' as const,
          onPress: promptRoomHeight,
        },
        /*
          LA HAUTEUR AU LASER — l'autre cote qu'on prend vraiment.

          Debout au milieu de la pièce, le télémètre posé au sol et visant
          le plafond : c'est le geste le plus simple du métier, et celui
          dont dépendent les élévations, le volume et le métré mural.
          RoomPlan la déduit du nuage de points, et se trompe d'autant plus
          que le plafond est encombré.
        */
        {
          label: 'Hauteur au laser',
          icon: 'regle' as const,
          onPress: () => {
            const p = roomParts(walls, rooms).find((x) => x.roomId === roomId);
            if (!p) return;
            setLaser({
              nom: 'la hauteur sous plafond',
              actuelle: hauteurDeLaPiece(p),
              appliquer: (m: number) => setRoomHeight(roomId, m),
            });
          },
        },
        // Offerte seulement s'il y a une VOISINE : ailleurs, le geste
        // n'aboutit pas, et un choix qui ne fait rien use la confiance.
        ...(voisinesDe(roomId).length > 0
          ? [
              {
                label: 'Fusionner avec une pièce voisine',
                icon: 'fusionner' as const,
                onPress: promptMerge,
              },
            ]
          : []),
        /*
          L'APPAREILLAGE DE LA PIÈCE, D'UN GESTE — agent testeur ÉLECTRICITÉ :
          en rénovation, on repart de zéro pièce par pièce. Seulement en mode
          électricité, et seulement s'il y a quelque chose à retirer.
        */
        /*
          L'ÉQUIPEMENT COPIÉ DANS UNE AUTRE PIÈCE — manque proposé par l'agent
          testeur ÉLECTRICITÉ : trois chambres équipées pareil se posent une
          fois. Seulement s'il y a quelque chose à copier, et une autre pièce
          au même niveau.
        */
        ...(modeElec && aDeLAppareillage(roomId) && rooms.some((r) => r.id !== roomId && (r.niveau ?? 0) === (rooms.find((x) => x.id === roomId)?.niveau ?? 0))
          ? [
              {
                label: 'Copier l’équipement vers…',
                hint: 'Les mêmes appareils, sur les murs qui regardent dans le même sens.',
                icon: 'dupliquer' as const,
                onPress: () => {
                  const niveau = rooms.find((x) => x.id === roomId)?.niveau ?? 0;
                  setMenu({
                    title: 'Copier l’équipement vers…',
                    subtitle: 'Appareils muraux et plafond. Ce que la pièce a déjà reste en place.',
                    actions: rooms
                      .filter((r) => r.id !== roomId && (r.niveau ?? 0) === niveau)
                      .map((r) => ({
                        label: r.name || 'Pièce sans nom',
                        icon: 'dupliquer' as const,
                        onPress: () => {
                          const { copies, sansPlace } = useScanStore.getState().copierEquipement(roomId, r.id);
                          if (copies === 0) {
                            alerte(
                              'Rien n’a été copié',
                              sansPlace > 0
                                ? `Aucun mur de « ${r.name || 'la pièce'} » ne peut recevoir ces appareils.`
                                : 'La pièce n’a pas d’appareillage à copier.',
                            );
                            return;
                          }
                          setSelectedRoomId(r.id);
                          astuce(
                            `${copies} élément${copies > 1 ? 's' : ''} copié${copies > 1 ? 's' : ''}` +
                              (sansPlace > 0 ? ` · ${sansPlace} sans place` : '') +
                              '.',
                            {
                              icone: 'undo',
                              action: { label: 'Annuler', faire: () => useScanStore.getState().undo() },
                            },
                          );
                        },
                      })),
                  });
                },
              },
            ]
          : []),
        ...(modeElec && aDeLAppareillage(roomId)
          ? [
              {
                label: 'Retirer l’appareillage de la pièce',
                hint: 'Appareils muraux et plafond. Les murs et les meubles restent.',
                icon: 'supprimer' as const,
                danger: true,
                onPress: () => {
                  const n = useScanStore.getState().viderAppareillage(roomId);
                  if (n > 0) {
                    astuce(`${n} élément${n > 1 ? 's' : ''} retiré${n > 1 ? 's' : ''}.`, {
                      icone: 'undo',
                      action: { label: 'Annuler', faire: () => useScanStore.getState().undo() },
                    });
                  }
                },
              },
            ]
          : []),
        {
          // Le mot et la feuille du bandeau : « Scinder » coupait ici au milieu, sans rien demander.
          label: 'Couper la pièce',
          icon: 'scinder' as const,
          onPress: () => {
            const part = parts.find((p) => p.roomId === roomId);
            if (part?.surface) {
              setCoupePiece(part);
              return;
            }
            // Sans contour fermé, rien à coter : la coupe au milieu reste.
            splitRoom(roomId);
            setSelectedRoomId(null);
            astuce('Pièce coupée.', {
              icone: 'undo',
              action: { label: 'Annuler', faire: () => useScanStore.getState().undo() },
            });
          },
        },
        ...(autres > 0
          ? [
              {
                label: 'Retirer la pièce',
                icon: 'supprimer' as const,
                danger: true,
                /*
                  UNE PIÈCE NE SE RETIRE PAS D'UN APPUI — revues « Nadia »,
                  « Marie », « Paul » : on touchait le nom pour le renommer,
                  et « Retirer » agissait aussitôt, hors édition, là où
                  « Annuler » n'est pas. On le demande, et l'on propose
                  d'annuler ensuite.
                */
                onPress: () =>
                  setMenu({
                    title: `Retirer « ${piece?.name || 'cette pièce'} » ?`,
                    subtitle: 'Ses murs et ce qui y est posé quittent le plan.',
                    actions: [
                      {
                        label: 'Retirer la pièce',
                        icon: 'supprimer' as const,
                        danger: true,
                        onPress: () => {
                          removeRoom(roomId);
                          setSelectedRoomId(null);
                          astuce('Pièce retirée.', {
                            icone: 'undo',
                            action: { label: 'Annuler', faire: () => useScanStore.getState().undo() },
                          });
                        },
                      },
                      { label: 'Garder la pièce', onPress: () => {} },
                    ],
                  }),
              },
            ]
          : []),
      ],
    });
  };

  /** Applique un nom choisi dans la liste, en numérotant les homonymes. */
  const applyRoomName = (name: string) => {
    if (!targetRoom) return;
    const clean = name.trim();
    if (clean) {
      // Le premier rang libre, à tous les niveaux (revue « Hugo »).
      const autres = useScanStore
        .getState()
        .rooms.filter((r) => r.id !== targetRoom.id)
        .map((r) => r.name);
      setRoomName(targetRoom.id, nomDePieceLibre(clean, autres));
    } else {
      setRoomName(targetRoom.id, '');
    }
    setNaming(false);
  };

  const promptRoomHeight = () => {
    if (!targetRoom || !targetPart) return;
    setPrompt({
      title: 'Hauteur sous plafond',
      subtitle: 'Elle sert au volume, aux vues 3D et au métré.',
      value: hauteurDeLaPiece(targetPart).toFixed(2).replace('.', ','),
      unit: 'm',
      numeric: true,
      choix: pastilles(HAUTEURS_SOUS_PLAFOND, 'm'),
      verifier: verifierMetres('Hauteur', BORNES_HAUTEUR),
      onSubmit: (t) => {
        const v = lireMetres(t);
        if (v === null || !(v > 0)) return;
        setRoomHeight(targetRoom.id, v);
        /*
          ET LE RESTE DU LOGEMENT ?

          Un plancher est coulé d'un seul tenant : la hauteur est la même
          partout, sauf accident — et l'accident (retombée, sous-pente,
          muret) a son réglage à lui, mur par mur. La régler pièce par
          pièce, c'est huit fois le même geste sur un T4.

          La question ne se pose QUE s'il reste des murs à une autre cote :
          poser une question dont on connaît déjà la réponse, c'est un
          geste de plus pour rien.
        */
        // Le niveau qu'on regarde : chaque niveau a son plancher (revue « Léa »).
        const reste = useScanStore
          .getState()
          .walls.filter((w) => niveauDe(w) === niveauCourant && Math.abs(w.height - v) > 0.01);
        if (reste.length === 0) return;
        const cote = v.toFixed(2).replace('.', ',');
        const plusieurs = niveaux.length > 1;
        setMenu({
          title: plusieurs ? 'Et le reste du niveau ?' : 'Et le reste du logement ?',
          subtitle:
            'Une retombée de poutre ou une sous-pente se règle ensuite, ' +
            'mur par mur.',
          actions: [
            {
              label: plusieurs
                ? `Tout le ${nomDuNiveau(niveauCourant).toLowerCase()} à ${cote} m`
                : `Tout le logement à ${cote} m`,
              icon: 'hauteur' as const,
              onPress: () => {
                useScanStore.getState().setAllRoomHeights(v);
                haptic('succes');
              },
            },
            {
              label: 'Cette pièce seulement',
              onPress: () => {},
            },
          ],
        });
      },
    });
  };

  /**
   * LA PIÈCE EST-ELLE UN RECTANGLE D'APLOMB ?
   *
   * C'est la seule forme dont « largeur × profondeur » décrit entièrement le
   * contour. Sur un L, les deux mêmes nombres admettent une infinité de
   * dessins : on n'en choisit pas un à la place de l'électricien, et le
   * geste ne s'offre simplement pas.
   */
  const estRectangle = (
    murs: { a: { x: number; z: number }; b: { x: number; z: number } }[],
  ) =>
    murs.length === 4 &&
    murs.every(
      (w) => Math.abs(w.a.x - w.b.x) < 1e-3 || Math.abs(w.a.z - w.b.z) < 1e-3,
    );

  /**
   * REPOSER LA PIÈCE À SES COTES, en deux saisies.
   *
   * On pose un « Séjour 5,00 × 4,00 » depuis le catalogue, le mètre donne
   * 5,18 × 4,05, et il fallait jusqu'ici déplacer QUATRE murs à la main pour
   * dix-huit centimètres. Deux nombres suffisent.
   *
   * DEUX FEUILLES PLUTÔT QU'UNE À DEUX CHAMPS : la carrosserie de saisie de
   * l'app tient un champ, et un champ qu'on remplit au clavier d'une main,
   * sur un chantier, se valide au retour-chariot. Le plan ne bouge qu'à la
   * fin, d'un seul geste — donc « Annuler » le rend d'un seul appui.
   */
  const promptRoomCotes = () => {
    if (!targetRoom || !targetExtent) return;
    const roomId = targetRoom.id;
    // Une pièce dessinée se cote à l'intérieur, de mur à mur — et toute
    // pièce dont le plan connaît le nu : c'est lui que la feuille propose.
    const auNu = !!targetPart && (estDessine(targetPart.walls) || !!targetPart.surface?.nu);
    /*
      LA COTE SE LIT ET SE VÉRIFIE — revues « Inès » et « Hugo » : « 410 »
      tapé ici faisait un mur de 410 m (une pièce de 311 m²), « 320 × 310 »
      une chambre de 3 583 m². La feuille garde la cote et propose 4,10 m.
    */
    const nb = (t: string) => lireMetres(t) ?? NaN;
    /*
      GAUCHE-DROITE, PUIS HAUT-BAS — revue « Sophie » : la largeur proposée
      était le plus GRAND côté, appliquée à l'horizontale ; valider sans rien
      toucher faisait pivoter la pièce. On propose ce que le geste applique.
    */
    const contour = targetPart?.surface ? targetPart.surface.nu ?? targetPart.surface.pts : [];
    const etendue = (k: 'x' | 'z') =>
      contour.length > 0 ? Math.max(...contour.map((q) => q[k])) - Math.min(...contour.map((q) => q[k])) : 0;
    const enX = etendue('x') || targetExtent.width;
    const enZ = etendue('z') || targetExtent.depth;
    setPrompt({
      title: auNu ? 'Largeur intérieure (gauche-droite)' : 'Largeur de la pièce (gauche-droite)',
      subtitle: auNu
        ? 'De mur à mur, au mètre. Le coin haut-gauche ne bouge pas : la pièce s’étend vers la droite et vers le bas.'
        : 'Le coin haut-gauche ne bouge pas : la pièce s’étend vers la droite et vers le bas.',
      value: enX.toFixed(2).replace('.', ','),
      unit: 'm',
      numeric: true,
      okLabel: 'Suivant',
      verifier: verifierMetres('Largeur', BORNES_PIECE),
      onSubmit: (t) => {
        const L = nb(t);
        if (!(L > 0)) return;
        setPrompt({
          title: auNu ? 'Profondeur intérieure (haut-bas)' : 'Profondeur de la pièce (haut-bas)',
          subtitle: `Largeur retenue : ${L.toFixed(2).replace('.', ',')} m.`,
          value: enZ.toFixed(2).replace('.', ','),
          unit: 'm',
          numeric: true,
          verifier: verifierMetres('Profondeur', BORNES_PIECE),
          onSubmit: (t2) => {
            const P = nb(t2);
            if (P > 0) resizeRoom(roomId, L, P, { auNu });
          },
        });
      },
    });
  };

  /**
   * LES VOISINES DE LA PIÈCE CHOISIE — celles qui partagent une cloison.
   *
   * La fusion réunit deux listes de murs en retirant ceux qu'elles ont en
   * commun. Entre deux pièces qui n'en partagent AUCUN, elle produit une
   * pièce faite de deux contours disjoints : plus de surface, plus de métré,
   * et à l'écran rien qu'un nom qui disparaît. Les proposer était donc
   * offrir un geste qui ne pouvait pas aboutir.
   */
  const voisinesDe = (id: string) => {
    const cible = rooms.find((r) => r.id === id);
    if (!cible) return [];
    const siens = new Set(cible.wallIds ?? []);
    return rooms.filter(
      (r) => r.id !== id && (r.wallIds ?? []).some((w) => siens.has(w)),
    );
  };

  /** Réunit la pièce sélectionnée avec une voisine, au choix. */
  const promptMerge = () => {
    if (!targetRoom) return;
    setMenu({
      title: 'Fusionner avec…',
      subtitle:
        'Les deux pièces n’en feront plus qu’une ; la cloison reste dessinée.',
      actions: voisinesDe(targetRoom.id)
        .slice(0, 6)
        .map((r) => ({
          label: r.name || r.id,
          icon: 'fusionner' as const,
          onPress: () => {
            mergeRooms(targetRoom.id, r.id);
            setSelectedRoomId(targetRoom.id);
          },
        })),
    });
  };

  /** Pose l'appareil sur ce mur et ouvre aussitot le mur vu de face. */
  const placeFixture = (
    kind: FixtureKind,
    wallId: string,
    height?: number,
    /** Touché sur le plan : le trumeau visé, et le point quand il est hors du mur. */
    vise?: { retour: { t0: number; t1: number } | null; at: Pt | null },
  ) => {
    // Du côté de la pièce touchée ou choisie, s'il y en a une (revue « Nicolas »).
    const mur = walls.find((w) => w.id === wallId);
    const at = vise?.at;
    const piece =
      (at && parts.find((p) => p.surface && pointInPolygon(at, p.surface.pts))?.roomId) || selectedRoomId;
    const cote: 1 | -1 | undefined =
      mur && piece
        ? pieceDuCote(mur, 1, walls, rooms) === piece
          ? 1
          : pieceDuCote(mur, -1, walls, rooms) === piece
            ? -1
            : undefined
        : undefined;
    const retour = vise?.retour ? { wallId, ...vise.retour } : pier;
    const id = addFixture(kind, wallId, cibleDuRetour(wallId, retour, cote), cote);
    setPendingKind(null);
    if (!id) return;
    // Rangé à côté d'un autre, sous une plaque commune : la main le sent,
    // et l'œil ira lire le bandeau qui propose de changer de côté.
    if (useScanStore.getState().pendingJoin) haptic('accroche');
    // Une prise de plan de travail arrive directement à sa hauteur : la
    // corriger juste après, à la main, serait un geste de trop.
    if (height !== undefined) {
      const pose = useScanStore.getState().fixtures.find((f) => f.id === id);
      if (pose) moveFixture(id, pose.along, height);
    }
    setElecWallId(wallId);
    setElecSel(id);
    setElecView('mur');
    setElecOpen(true);
  };

  /**
   * Le « + » : le catalogue, puis un mur.
   *
   * Le mur visé est celui qu'on a sélectionné SUR LE PLAN 2D, et rien
   * d'autre : en 3D aucune sélection n'est visible, et un mur retenu d'une
   * visite précédente ferait atterrir la prise dans une autre pièce sans
   * qu'on comprenne pourquoi.
   */
  /**
   * L'abscisse visée sur la face, quand un retour est choisi.
   *
   * Les tronçons se comptent en fractions de l'AXE du mur ; la face, elle,
   * est raccourcie de l'épaisseur du mur à chaque about. Appliquer les
   * fractions de l'axe à la longueur de la face décalerait le retour de
   * quelques centimètres — presque une largeur de plaque.
   */
  const cibleDuRetour = (wallId: string, retour = pier, cote?: 1 | -1): number | undefined => {
    if (!retour || retour.wallId !== wallId) return undefined;
    const w = walls.find((x) => x.id === wallId);
    if (!w) return undefined;
    // Vue de l'autre face, la gauche et la droite s'échangent : sans la face
    // qu'on équipe, l'appareil partait sur le trumeau d'en face.
    const face = wallFace(w, wallQuadsOf(walls).get(w.id), cote ?? interiorSide(w, walls, rooms));
    return Math.min(Math.max(faceXofT(face, (retour.t0 + retour.t1) / 2), 0), face.len);
  };

  const startFixture = () => {
    seulGeste('mur');
    const mur = tab === '2d' ? selectedWallId ?? pier?.wallId ?? null : null;
    setElecWallId(mur);
    setElecSel(null);
    // Un mur désigné : sa page s'ouvre, et ses appareils sont dans son
    // dock. Sans mur, le catalogue d'abord, puis l'appui sur le plan.
    setElecView(mur ? 'mur' : 'catalogue');
    setElecOpen(true);
  };

  /** Un appareil choisi dans le catalogue. */
  const chooseKind = (kind: FixtureKind) => {
    if (elecWallId) {
      placeFixture(kind, elecWallId);
      return;
    }
    // Aucun mur designe : on ferme et on attend un appui sur le plan.
    setElecOpen(false);
    setPendingKind(kind);
    setTab('2d');
    setEditMode(true);
    // Rien ne reste choisi, porte comprise : ses poignées passent devant le
    // plan et prendraient l'appui destiné au mur.
    seuleSelection();
  };

  /**
   * PHOTOGRAPHIE UN MUR, SANS PASSER PAR L'ÉTABLI — relevé du patron, point
   * 1 de la réflexion « grand public » : la photo d'un mur ne s'atteignait
   * que par « Élec », que le particulier n'a pas. Elle se pose au milieu du
   * mur, comme depuis l'établi.
   */
  const photographierLeMur = async (wallId: string) => {
    const w = walls.find((x) => x.id === wallId);
    if (!w) return;
    const prise = await RoomScan.takePhoto();
    if (!prise) return;
    useScanStore.getState().addPhoto(wallId, segLength(w) / 2, prise.path, prise.asset);
    haptic('succes');
    // Refus ou accès limité aux Photos : on le dit (une fois), au lieu de
    // laisser croire que la photo est dans l'album « EchoPlan ».
    annoncerAccesPhotos(prise);
  };

  /**
   * Ouvre un mur vu de face, sans rien y poser.
   *
   * POUR TOUT LE MONDE — revue des « découvreurs » : le bricoleur veut sa
   * faïence, le plombier ses arrivées d'eau, et la vue de face n'ouvrait
   * qu'à l'électricien. Hors mode électricité, elle montre le mur coté, ses
   * ouvertures et ses meubles, sans les outils d'appareillage (voir
   * `WallElevation`) — et rien n'y est tenu d'avance.
   */
  const openWallElevation = (wallId: string) => {
    setElecWallId(wallId);
    setElecSel(modeElec ? fixtures.find((f) => f.wallId === wallId)?.id ?? null : null);
    setElecView('mur');
    setElecOpen(true);
  };

  /**
   * Demande la longueur du mur.
   *
   * Un champ posé à demeure sur le plan coûtait une barre entière —
   * étiquette, saisie, unité, bouton — pour un geste qu'on fait rarement.
   * La question se pose maintenant à l'écran, le temps de répondre, et le
   * plan reste dégagé. Au passage, plus de clavier qui remonte par-dessus
   * la barre : c'était le défaut qui l'avait déjà fait déménager une fois.
   */
  const promptLength = (wallId: string) => {
    const w = walls.find((x) => x.id === wallId);
    if (!w) return;
    // Un mur dessiné se cote de nu à nu, comme au mètre.
    const auNu = !!w.auNu;
    /*
      LE CHAMP DIT SUR QUOI IL SE LIT — revue « Nadia » : la valeur
      proposée est la cote du plan, intérieure ou à l'axe selon le mur, et
      ce qu'on tape se lit sur la même (`setWallLength`). Intérieure sur un
      mur dessiné, sur un mur dont une pièce se compte au nu (la cote est
      le côté de ce contour), et sur un trait relevé d'un seul côté (le
      trait est la face) ; à l'axe sinon.
    */
    const cote = longueurCotee(walls, w, parts);
    const traitSurLaFace = w.type === 'wall' && !w.auNu && !w.deuxFaces;
    const auNuDUnePiece = parts.some((p) => !!p.surface?.nu && p.walls.some((x) => x.id === w.id));
    const interieure = auNu || traitSurLaFace || auNuDUnePiece;
    setPrompt({
      title: 'Longueur du mur',
      subtitle: interieure
        ? 'Cote intérieure, de nu à nu. Le bout de gauche (ou du haut) reste ; le mur d’en bout se décale, d’équerre.'
        : 'Cote à l’axe du mur. Le bout de gauche (ou du haut) reste ; le mur d’en bout se décale, d’équerre.',
      value: cote.toFixed(2).replace('.', ','),
      unit: 'm',
      numeric: true,
      verifier: verifierMetres('Longueur', BORNES_MUR),
      onSubmit: (t) => {
        const v = lireMetres(t);
        if (v !== null && v > 0) setWallLength(wallId, v, { auNu });
      },
    });
  };

  /**
   * LA HAUTEUR D'UN MUR — celle-ci, et pas celle de la pièce.
   *
   * Le réglage par pièce existe déjà, dans la barre du sol : il descend
   * tous les murs d'un coup, ce qui est juste quand on corrige un plafond
   * mal vu par RoomPlan. Ici c'est l'inverse — une retombée de poutre, une
   * sous-pente, un muret de cuisine : UN mur qui n'a pas la hauteur des
   * autres. La fenêtre le dit, sinon on croit régler la pièce.
   */
  /**
   * RETIRER UN MUR — de la barre du mur, ou de la croix posée à côté de lui
   * sur le plan (relevé du patron : « une croix de suppression à côté du
   * bouton de rotation, pour gagner du temps »).
   */
  const retirerLeMur = (wallId: string) => {
    const retirer = () => {
      removeWall(wallId);
      setSelectedWallId(null);
      // Revue « Paul » : retiré d'un appui, dans la rangée où
      // l'on cherche autre chose. On propose de revenir.
      astuce('Mur retiré.', {
        icone: 'undo',
        action: { label: 'Annuler', faire: () => useScanStore.getState().undo() },
      });
    };
    // Le particulier confirme : un mur entier part d'un appui
    // sur une poubelle de 34 points (revue « Paul »).
    if (modeElec) {
      retirer();
      return;
    }
    alerte('Retirer ce mur ?', 'Ses portes et fenêtres partent avec lui. « Annuler » le fera revenir.', [
      { label: 'Garder' },
      { label: 'Retirer', onPress: retirer },
    ]);
  };

  const promptWallHeight = (wallId: string) => {
    const w = walls.find((x) => x.id === wallId);
    if (!w) return;
    setPrompt({
      title: 'Hauteur du mur',
      subtitle:
        'Ce mur seul — retombée, sous-pente, muret. Le sol ne bouge pas, ce qui est accroché dessus redescend avec lui.',
      value: w.height.toFixed(2).replace('.', ','),
      unit: 'm',
      numeric: true,
      choix: pastilles(HAUTEURS_SOUS_PLAFOND, 'm'),
      verifier: verifierMetres('Hauteur', BORNES_HAUTEUR),
      onSubmit: (t) => {
        const v = lireMetres(t);
        if (v !== null && v > 0) setWallHeight(wallId, v);
      },
    });
  };

  const toggleEdit = () => {
    // Sortir d'un mode, c'est abandonner ce qu'on y avait commencé.
    seulGeste();
    setEditMode((e) => {
      if (e) {
        setSelectedWallId(null);
        // Un meuble ne se tient qu'en édition : on le lâche en sortant.
        setSelectedObjectId(null);
        setObjDims(false);
      }
      return !e;
    });
  };

  /*
    LE MENU FIXE — relevé du patron, captures à l'appui : « fais un menu fixe
    qui ne gênera pas la visibilité du plan ». La carte de ce qu'on a
    sélectionné se posait AU-DESSUS de la rangée d'outils — deux étages en
    travers du bas du plan —, et le mur avait en plus sa barre flottante, à
    côté de lui, sur le dessin. Elle se pose désormais À LA PLACE de la
    rangée d'outils, sur sa ligne, le temps de la sélection : le plan ne
    perd que la place que les outils prenaient déjà. La croix de la carte,
    ou un appui dans le vide, rend les outils.
  */
  const carteOuverte =
    vue === '2d' &&
    !capturing &&
    // La règle aussi pose son bandeau sur cette ligne : un bout de
    // « Dimensions » dépassait dessous.
    (mesurant ||
      (!!selectedObject && showFurniture && objDims) ||
      !!selCeiling ||
      !!selNote ||
      !!selRow ||
      (editMode && !selectedObject && !selectedWall && !!selectedRoomId && !!targetRoom) ||
      (editMode && !!selectedOpening) ||
      (editMode && !selectedObject && !selectedOpening && !!selectedWall) ||
      (editMode && !selectedObject && !selectedOpening && !selectedWall && !!pier));
  /** La croix d'une carte : plus rien de sélectionné, les outils reviennent. */
  const fermerLaCarte = () => {
    seuleSelection();
    effacerRetour();
    setObjDims(false);
  };

  /*
    ---------- PLAN VIDE : DEUX SITUATIONS, DEUX RÉPONSES ----------

    L'écran ne disait qu'une chose — « Aucun mur détecté, balayez plus
    lentement » — et n'offrait qu'une sortie : réessayer. C'était le
    message d'un scan raté, servi aussi à qui venait de choisir « Dessiner
    un plan » et n'avait alors AUCUN moyen d'ajouter quoi que ce soit.

    Dans les deux cas, la même issue manque : POSER UNE PIÈCE. Elle vaut
    même après un scan raté — le relevé d'une cuisine se trace en dix
    secondes quand la caméra s'obstine — et c'est le geste attendu quand on
    a choisi le clavier. Le conseil de balayage, lui, ne s'affiche que s'il
    y a eu un balayage.
  */
  const niveauVideAilleurs = walls.length === 0 && tousLesMurs.some((w) => w.type === 'wall');
  if (walls.length === 0 && !trace) {
    return (
      <View style={styles.container}>
        {/* Une bande de bord suffit ici : cet écran n'a rien à toucher, et
            elle court sur toute la hauteur puisque son parent est l'écran. */}
        <RetourGlisse onRetour={sortirDuPlan} />
        {/*
          UN ÉCRAN SANS RETOUR EST UN PIÈGE.

          Cet état n'avait ni barre ni flèche : on y entrait par « Dessiner
          un plan » et l'on n'en sortait plus qu'en tuant l'application. La
          barre du haut est celle de l'écran ordinaire, au mot près — on ne
          change pas de repères parce que le plan est vide.
        */}
        <View style={styles.headerRow}>
          <TouchableOpacity
            style={styles.backButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="Retour"
            onPress={sortirDuPlan}>
            <BackChevron color={teinte.ink} />
          </TouchableOpacity>
        </View>
        <View style={planVierge && !niveauVideAilleurs ? styles.pleinePage : styles.emptyContainer}>
        {/*
          UN NIVEAU VIDE N'EST PAS UN PLAN VIDE — revue « Hugo » : après
          « Dessiner un étage » puis Annuler, le niveau neuf s'affichait
          « Aucun mur détecté », sans sélecteur d'étage, avec pour seule
          issue « Refaire un scan », qui remettait tout à zéro. Le reste du
          logement est là : on y revient d'un appui.
        */}
        {niveauVideAilleurs ? (
          <>
            <Text style={styles.emptyTitle}>Ce niveau est vide</Text>
            <Text style={styles.emptyText}>
              Le reste du logement est intact. Posez une pièce à ce niveau, ou revenez au plan.
            </Text>
            <TouchableOpacity
              style={styles.emptyPrimary}
              accessibilityLabel="Revenir au plan"
              onPress={() => useScanStore.getState().allerAuNiveau(niveauDeDepart(tousLesMurs))}>
              <Text style={styles.primaryText}>Revenir au plan</Text>
            </TouchableOpacity>
          </>
        ) : null}
        {/*
          LE PLAN VIERGE EST UNE PAGE, PAS UNE FENÊTRE — relevé du patron :
          « un petit pop-up alors que la page entière est dispo ». Les
          gabarits y sont d'emblée, sous la maison de verre (`PlanViergePage`).
        */}
        {planVierge && !niveauVideAilleurs ? (
          <PlanViergePage
            onTracer={commencerLeTrace}
            onChoose={(m) => {
              setSelectedRoomId(addRoomLibre(m.largeur, m.profondeur, m.nom, { auNu: true }));
              setEditMode(true);
              haptic('succes');
            }}
            onSurMesure={() => {
              setSurMesureDabord(true);
              setAjoutPiece(true);
            }}
          />
        ) : (
          <>
        {!niveauVideAilleurs && (
        <Text style={styles.emptyTitle}>
          {planVierge ? 'Plan vierge' : 'Aucun mur détecté'}
        </Text>
        )}
        {!niveauVideAilleurs && (
        <Text style={styles.emptyText}>
          {planVierge
            ? 'Posez une première pièce à ses cotes : les murs, les ' +
              'surfaces et le métré en découlent, exactement comme après un ' +
              'scan.'
            : 'Balayez plus lentement, du sol au plafond, avec davantage de ' +
              'lumière. Les grandes surfaces vitrées et les miroirs peuvent ' +
              'gêner la détection — ou tracez la pièce à ses cotes.'}
        </Text>
        )}
        {/*
          LE BOUTON A SA TAILLE, PAS CELLE DE LA PAGE.

          Il portait `primaryButton`, qui vit normalement dans une RANGÉE
          horizontale : son `flex: 1` y prend la largeur restante. Dans une
          colonne, le même style prend toute la HAUTEUR — le bouton a
          rempli l'écran et poussé le texte contre le bord haut, où il s'est
          fait couper. Un style de rangée ne se réutilise pas dans une pile.
        */}
        <TouchableOpacity
          style={niveauVideAilleurs ? styles.emptyGhost : styles.emptyPrimary}
          accessibilityLabel="Ajouter une pièce"
          onPress={() => setAjoutPiece(true)}>
          <Text style={niveauVideAilleurs ? styles.emptyGhostText : styles.primaryText}>Ajouter une pièce</Text>
        </TouchableOpacity>
          </>
        )}
        {!planVierge && !niveauVideAilleurs && (
          <TouchableOpacity
            style={styles.emptyGhost}
            accessibilityLabel="Refaire un scan"
            onPress={() => {
              // Il RELANCE un scan : il ramenait à l'accueil. Et il range ce
              // qui existe, après avoir demandé (revue « Hugo » : il
              // remettait le plan à zéro sans un mot).
              if (tousLesMurs.length > 0) {
                nouveauScan();
                return;
              }
              reset();
              lancerUnScan().catch(refusDuScan);
            }}>
            <Text style={styles.emptyGhostText}>Refaire un scan</Text>
          </TouchableOpacity>
        )}
        {/* La feuille d'ajout vit aussi ici : sans elle, le bouton
            n'ouvrirait rien tant qu'il n'y a pas un seul mur. */}
        <AddRoomSheet
          visible={ajoutPiece}
          accolee={false}
          planVide
          surMesureDabord={surMesureDabord}
          onClose={() => {
            setAjoutPiece(false);
            setSurMesureDabord(false);
          }}
          onChoose={(largeur, profondeur, nom) => {
            // Rien au plan : elle se pose à l'origine, et elle est CHOISIE
            // — sans quoi ni ses poignées ni son glissement n'existeraient.
            // Des cotes intérieures : voir `AddRoomSheet`.
            setSelectedRoomId(addRoomLibre(largeur, profondeur, nom, { auNu: true }));
            setAjoutPiece(false);
            setSurMesureDabord(false);
            setEditMode(true);
            haptic('succes');
          }}
        />
        <PromptSheet data={prompt} onClose={() => setPrompt(null)} />
        </View>
      </View>
    );
  }

  /*
    LA RANGÉE DU HAUT TIENT DANS L'ÉCRAN — relevé du patron, capture à
    l'appui : « le prix du devis sort de l'écran ». Collée au bord droit,
    elle s'allonge vers la gauche à chaque pastille, et sur un téléphone le
    prix du devis passait sous le bord. On estime sa largeur ; si elle
    déborde, « Explorer » et « Travaux » gardent leur icône et perdent leur
    mot — ils se reconnaissent, le prix, lui, doit se lire.
  */
  const estimeSerree = (() => {
    const largeurs = [
      modeElec && totalDevis !== null && totalDevis > 0 ? 96 : 0,
      modeElec ? 34 : 0,
      !modeElec && alertesDePlan > 0 ? 34 : 0,
      walls.length > 0 && tab === '2d' ? 34 : 0,
      walls.length > 0 ? 118 : 0,
      // « Sur la table » : l'icône, le mot et les marges (« RA » tenait en 66).
      walls.length > 0 && tab === '3d' ? 130 : 0,
      // « Vue de dessus » : oubliée ici, la rangée arrivait en 3D trop longue
      // et se resserrait sous les yeux, un cran par mesure.
      walls.length > 0 && tab === '3d' ? 146 : 0,
      70,
    ].filter((l) => l > 0);
    const total = largeurs.reduce((t, l) => t + l, 0) + 8 * (largeurs.length - 1);
    // Le cadre du plan prend ses marges, la rangée ses dix points de bord.
    return total > winLargeur - 2 * 16 - 20;
  })();
  /*
    « EXPLORER » GARDE SON MOT — revue « Chloé » : c'est la fonction qu'on
    cherche le plus, et serrée, la rangée n'en laissait qu'un bonhomme blanc
    sur fond bleu. « Travaux » perd le sien d'abord ; s'il manque encore de
    la place, « Explorer » se dit « Visite », plus court.
  */
  const estimeCourt =
    estimeSerree &&
    (() => {
      const largeurs = [
        modeElec && totalDevis !== null && totalDevis > 0 ? 96 : 0,
        modeElec ? 34 : 0,
        !modeElec && alertesDePlan > 0 ? 34 : 0,
        walls.length > 0 && tab === '2d' ? 34 : 0,
        walls.length > 0 ? 118 : 0,
        walls.length > 0 && tab === '3d' ? 130 : 0,
        walls.length > 0 && tab === '3d' ? 146 : 0,
        70,
      ].filter((l) => l > 0);
      const total = largeurs.reduce((t, l) => t + l, 0) + 8 * (largeurs.length - 1);
      return total > winLargeur - 2 * 16 - 20;
    })();
  /*
    ET ON MESURE, CAR L'ESTIMATION NE SUFFIT PAS — relevé du patron, capture
    à l'appui : « le prix du devis sort encore de son bloc ». Les largeurs
    écrites plus haut sont des paris (une police, un prix plus long, un
    téléphone plus étroit) ; sur sa capture, la rangée déjà serrée débordait
    encore de onze points. La rangée se mesure (une vue ordinaire : rien
    d'animé ne se mesure ici), et tant qu'elle dépasse la carte elle se
    resserre d'un cran : 1, « Travaux » en icône ; 2, « Explorer » se dit
    « Visite » ; 3, « Sur la table » en icône et la bascule 2D/3D sans chevrons ;
    4, « Visite » en icône. Le prix, lui, se lit toujours en entier.
  */
  const cleRangee = [
    modeElec,
    totalDevis !== null && totalDevis > 0 ? prixCourt(totalDevis) : '',
    alertesDePlan > 0,
    walls.length > 0,
    tab,
    winLargeur,
  ].join('|');
  const cranRangee = Math.max(
    estimeCourt ? 2 : estimeSerree ? 1 : 0,
    mesureRangee.cle === cleRangee ? mesureRangee.cran : 0,
  );
  // Cran 1 : la liste d'achats perdait son mot ; elle le garde désormais
  // (revue de lisibilité), les crans suivants serrent le reste.
  const explorerCourt = cranRangee >= 2;
  const rangeeEnIcones = cranRangee >= 3;
  const explorerIcone = cranRangee >= 4;

  /*
    LE BANDEAU NE GARDE QUE L'UTILE — revue des « découvreurs » (six sur
    huit) : « 5 pièces · 16 murs · 45,8 m² habitables · 58,1 m tour des
    pièces · 26 meubles », cinq chiffres en corps 9 dont trois ne servaient
    à personne au premier regard. Il reste les pièces et les m² habitables —
    le chiffre d'une annonce, le même mot dans les deux modes (l'électricien
    lisait « m² sol », le particulier « m² habitables ») — et, pour
    l'électricien, le nombre d'appareils posés.

    RIEN N'EST PERDU : les murs et le tour des pièces (le métré des
    plinthes) sont sur la fiche de chaque pièce et dans la liste d'achats,
    les meubles dans la liste d'achats et sur le plan.
  */
  const metrics = [
    ...(rooms.length > 0
      ? [{ value: `${rooms.length}`, label: rooms.length > 1 ? 'pièces' : 'pièce' }]
      : []),
    ...(habitable.pieces.length > 0
      ? [
          {
            // « À vérifier » sur la fiche et au PDF : l'en-tête, que l'on lit
            // d'abord, le dit aussi (revue « Léon »).
            value: `${(surface && !surface.exact) || habitable.aVerifier > 0 ? '≈ ' : ''}${frM2(habitable.total)}`,
            label: 'm² habitables',
          },
        ]
      : surface
        ? [
            /* Pas de pièce refermée : pas d'habitable à compter. Le sol
               relevé dit au moins la taille du logement. */
            {
              value: `${surface.exact ? '' : '≈ '}${frM2(surface.area)}`,
              label: 'm² au sol',
            },
          ]
        : []),
    /*
      LE TOTAL DE LA MAISON — revue « Léa » : l'en-tête ne disait que le
      niveau affiché. Avec deux niveaux ou plus, l'habitable de toute la
      maison s'ajoute.
    */
    ...(surfaceMaison
      ? [
          {
            value: `${!surfaceMaison.exact || surfaceMaison.aVerifier > 0 ? '≈ ' : ''}${frM2(surfaceMaison.habitable)}`,
            label: 'm² hab. maison',
          },
        ]
      : []),
    // L'appareillage ne se compte que pour l'électricien : le particulier
    // ouvrant l'exemple lisait « 23 élec. » sans savoir de quoi.
    // LE PLAFOND COMPTE AUSSI — relevé « electricien » : « 27 élec. » sur un
    // plan qui portait huit points au plafond. Un DCL, un spot, un DAAF se
    // posent et se chiffrent comme une prise : ils entrent dans le compte.
    ...(modeElec && fixtures.length + ceiling.length > 0
      ? [{ value: `${fixtures.length + ceiling.length}`, label: 'élec.' }]
      : []),
  ];

  /**
   * LE MENU DU PLAN — ouvert par son NOM autant que par les trois points.
   *
   * Le titre ouvrait directement la saisie du nom, et un crayon le
   * répétait à côté. Deux défauts : le renommage se propose déjà dans le
   * menu « … », et surtout un appui sur un nom doit montrer CE QU'ON PEUT
   * FAIRE, pas décider à la place de l'électricien — c'est la règle qu'on
   * a déjà appliquée aux noms de pièces.
   */
  /**
   * POSER CE QUI MANQUE, ET LE DIRE.
   *
   * Le calcul est ailleurs (`poserAuxNormes`) : ici on lui donne le plan tel
   * qu'il est à l'écran — pièces détectées, meubles, appareils déjà posés —
   * et l'on rend compte. Un outil qui modifie un dossier sans dire quoi ne
   * s'utilise pas deux fois.
   */
  /**
   * LE CHOIX DE FIN DE SCAN — « on coche nos choix et on valide ».
   *
   * Les meubles sont déjà dans le plan (RoomPlan les a DÉTECTÉS) : les
   * décocher les retire. L'électricité, elle, est PROPOSÉE : cocher pose
   * l'implantation NF C 15-100, avec le rapport qui dit ce qui vient
   * d'arriver — le même que « Normes auto ».
   */
  const validerArrivage = (choix: { meubles: boolean; elec: boolean }) => {
    useScanStore.getState().oublierArrivage();
    if (!choix.meubles) useScanStore.getState().retirerMeubles();
    if (choix.elec) poserNormes();
  };

  const poserNormes = () => {
    /*
      LE MAGASIN, PAS LA FERMETURE. Appelé juste après « retirer les
      meubles » (popup de fin de scan), ce geste lisait les listes du
      RENDU : il posait les socles en évitant des meubles qui venaient
      d'être supprimés.
    */
    const frais = useScanStore.getState();
    const pose = poserAuxNormes({
      rooms: roomInputs.map((r) => {
        const part = parts.find((p) => p.roomId === r.id);
        return { ...r, interieur: part?.labelAt ?? { x: 0, z: 0 } };
      }),
      walls,
      openings,
      objects: frais.objects,
      fixtures: frais.fixtures,
      ceiling: frais.ceiling,
      placement,
      id: (prefixe) =>
        `${prefixe}-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
    });
    // Puis ce que le contrôle sait corriger d'un appui : voir `completerAuxNormes`.
    const suite = completerAuxNormes(
      {
        rooms: roomInputs.map((r) => {
          const part = parts.find((p) => p.roomId === r.id);
          return { ...r, interieur: part?.labelAt ?? { x: 0, z: 0 } };
        }),
        walls,
        openings,
        objects: frais.objects,
        fixtures: [...frais.fixtures, ...pose.fixtures],
        ceiling: [...frais.ceiling, ...pose.ceiling],
        id: (prefixe) =>
          `${prefixe}-${Date.now().toString(36)}-${Math.random()
            .toString(36)
            .slice(2, 6)}`,
      },
      (fx, cl) =>
        checkElectrical(
          roomInputs,
          fx,
          wallRooms,
          fixturePlacement(fx, walls, roomInputs),
          undefined,
          wallWorktops,
          cl,
          { walls, openings },
          // Le logement, avec ce qu'on vient de poser à ce niveau.
          logementEntier(
            toutesLesPiecesDuLogement,
            [...tousLesAppareils.filter((f) => !fx.some((x) => x.id === f.id)), ...fx],
            [...toutLePlafond.filter((c) => !cl.some((x) => x.id === c.id)), ...cl],
          ),
        ),
    );
    if (pose.conforme && suite.poses.length === 0) {
      alerte(
        'Tout est aux normes',
        [
          'Chaque pièce a son compte de socles, ses prises RJ45, sa commande ' +
            'd’éclairage et son point lumineux.' + (aPrevoir ? '' : ' Rien à ajouter.'),
          ...alimentationsAPrevoir(fixtures).map((l) => `${l}.`),
        ].join(SAUT),
      );
      return;
    }
    const lesFixtures = [...pose.fixtures, ...suite.fixtures];
    const leCeiling = [...pose.ceiling, ...suite.ceiling];
    useScanStore.getState().poserDAuto(lesFixtures, leCeiling, [...pose.liens, ...suite.liens]);
    const total = lesFixtures.length + leCeiling.length;
    if (total === 0) {
      // Rien de posé, des points reliés à leur interrupteur : on le dit tel quel.
      alerte('Points lumineux reliés', pose.rapport.join(SAUT) || 'Chaque point lumineux a maintenant sa commande.');
      return;
    }
    // « Poser PC 110 » × 4 se dit une fois, avec son compte.
    const comptes = new Map<string, number>();
    for (const l of suite.poses) comptes.set(l, (comptes.get(l) ?? 0) + 1);
    const controle = [...comptes].map(([l, n]) => (n > 1 ? `${l} × ${n}` : l));
    alerte(
      `${total} pose${total > 1 ? 's' : ''} ajoutée${total > 1 ? 's' : ''}`,
      [...pose.rapport, ...(controle.length > 0 ? [`Contrôle : ${controle.join(', ')}`] : [])].join(SAUT) +
        SAUT +
        SAUT +
        'Tout est placé hors meubles et hors menuiseries. À vous de ' +
        'déplacer ce qui ne vous convient pas.',
    );
  };

  /**
   * CORRIGER UN CONSTAT — celui que le doigt vient de désigner.
   *
   * « Normes auto » refait le logement d'un trait ; ici on guide : la
   * fenêtre de contrôle liste ce qui manque, et chaque ligne porte son
   * bouton. La remise à hauteur bouge l'appareil fautif ; la pose trouve
   * une place libre — hors meubles, hors menuiseries — dans la pièce du
   * constat. La ligne s'efface alors d'elle-même : les constats se
   * recalculent à chaque pose, et le décompte dit le travail accompli.
   */
  const corriger = (issue: Constat) => {
    const fix = issue.fix;
    if (!fix) return;
    if (fix.type === 'hauteur') {
      const f = fixtures.find((x) => x.id === fix.fixtureId);
      if (f) moveFixture(f.id, f.along, fix.height);
      return;
    }
    if (fix.type === 'linteau') {
      /*
        L'ALLÈGE NE BOUGE PAS, c'est le linteau qui remonte : une baie
        rabotée par un volet a gardé son appui, seul son haut est faux.
        `resizeOpening` applique exactement cette règle.
      */
      const o = openings.find((x) => x.id === fix.openingId);
      if (o) {
        const allege = o.yCenter - o.height / 2;
        resizeOpening(o.id, undefined, Math.max(0.2, fix.haut - allege));
      }
      return;
    }
    const res = corrigerConstat(fix, issue.roomId, {
      rooms: roomInputs.map((r) => {
        const part = parts.find((p) => p.roomId === r.id);
        return { ...r, interieur: part?.labelAt ?? { x: 0, z: 0 } };
      }),
      walls,
      openings,
      objects,
      fixtures,
      ceiling,
      id: (prefixe) =>
        `${prefixe}-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
    });
    if (!res) {
      alerte(
        'Aucune place libre',
        'Tous les murs de la pièce sont pris — meubles, menuiseries ou ' +
          'appareils déjà posés. Déplacez un meuble, ou posez l’appareil ' +
          'à la main où vous avez la place.',
      );
      return;
    }
    useScanStore.getState().poserDAuto(res.fixtures, res.ceiling, res.liens);
  };

  /*
    LE TABLEAU RELEVÉ, POSÉ SUR LE PLAN — d'un appui, à une place libre
    (en dégagement de préférence, à 1,35 m), puis montré au mur : on le voit
    arriver tel qu'on vient de le reconstruire. On le déplace ensuite au
    doigt, comme tout appareil.
  */
  const tableauDuPlan = fixtures.find((f) => f.kind === 'tableau') ?? null;
  const voirAuMur = (f: Fixture) => {
    setElecWallId(f.wallId);
    setElecSel(f.id);
    setElecView('mur');
    setElecOpen(true);
  };
  const poserLeTableau = () => {
    corriger({
      key: 'poser-tableau',
      message: 'Poser le tableau',
      hint: '',
      severity: 'alerte',
      code: 'tableau',
      fix: { type: 'poser', kind: 'tableau', label: 'Poser tableau' },
    });
    const pose = useScanStore.getState().fixtures.find((f) => f.kind === 'tableau');
    if (pose) {
      haptic('succes');
      voirAuMur(pose);
    }
  };

  /*
    LES CIRCUITS DES APPAREILS, POSÉS D'UN APPUI — derrière chaque appareil,
    sur son mur, à sa hauteur : `ancrerElec` les rattache comme une pose au
    viseur, et ils entrent au plan comme ceux de « Normes auto ».
  */
  const poserLesCircuits = (cs: CircuitConseille[]) => {
    const ancres = cs
      .filter((k) => k.pose && !k.deja)
      .map((k) => {
        const w = walls.find((x) => x.id === k.pose!.wallId)!;
        const l = segLength(w) || 1;
        return {
          kind: k.kind,
          wallId: k.pose!.wallId,
          along: k.pose!.along,
          height: k.pose!.height,
          x: w.a.x + ((w.b.x - w.a.x) * k.pose!.along) / l,
          y: 0,
          z: w.a.z + ((w.b.z - w.a.z) * k.pose!.along) / l,
        };
      });
    if (ancres.length === 0) return;
    const res = ancrerElec(
      ancres,
      walls,
      rooms.map((r) => ({ id: r.id, outline: parts.find((p) => p.roomId === r.id)?.surface?.pts })),
      (prefixe, n) => `${prefixe}-app-${Date.now().toString(36)}-${n}`,
    );
    useScanStore.getState().poserDAuto(res.fixtures, []);
  };

  /*
    « MEUBLER », DANS LES DEUX VUES — revue des « découvreurs » : la barre
    garde ses pastilles aux mêmes places en 2D et en 3D. Le meuble se pose
    sur le plan : depuis la maquette, on y revient d'abord, en édition, et le
    catalogue s'ouvre une fois le plan à l'écran.
  */
  const ajouterUnMeuble = () => {
    const ouvrir = () => {
      setEditMode(true);
      seulGeste();
      setShowFurniture(true);
      setCatalogue(true);
    };
    if (vue === '3d') {
      basculerVue();
      ouvrirApres(ouvrir);
      return;
    }
    ouvrir();
  };

  /*
    LE SCAN N'EST PROPOSÉ QU'À UN APPAREIL QUI SAIT SCANNER — revue des
    « découvreurs » : sans LiDAR, le menu offrait trois « Scanner… » qui ne
    menaient qu'à un refus. Même détection que l'accueil (`supported`, que
    l'accueil remplit au lancement) ; tant qu'on ne sait pas, on propose.
  */
  const scanPossible = scanSupporte !== false;
  const scannerUnePiece = () => {
    demarrerComplement().catch((e: any) => {
      const p = signaler(
        'releve',
        e?.message != null ? e : 'La réunion de plusieurs relevés demande iOS 17.',
        'result',
      );
      alerte(p.titre, p.message);
    });
  };
  /**
   * DESSINER UNE PIÈCE, sans tout recommencer — elle se POSE aux cotes qu'on
   * donne, en pointillés (relevé du patron : tirer un rectangle dans le vide
   * s'annulait avec le déplacement du plan).
   */
  const dessinerUnePiece = () => {
    seulGeste();
    setAjoutPiece(true);
  };
  const dessinerUnNiveau = (n: number) => {
    useScanStore.getState().allerAuNiveau(n);
    haptic('leger');
    ouvrirApres(() => setAjoutPiece(true));
  };

  const menuDuScan = () =>
    setMenu({
                title: scanName,
                // Chaque aide tient SA ligne : quarante-cinq signes au plus,
                // à 375 de large. Au-delà, c'est la fin qui se coupe, et la
                // consigne était à la fin (« … puis « Cl… »).
                subtitle: majTexte ?? undefined,
                actions: [
                  /*
                    L'ORDRE DU MENU — relevé du patron : « fais un tour de toutes
                    les options ». Elles étaient rangées dans l'ordre où elles
                    avaient été écrites : « Scanner un étage » entre deux
                    gestes de dessin, le sous-sol après le mode Électricité,
                    « Renommer » au milieu des relevés, et « Normes auto »
                    offerte au particulier qui n'a jamais vu la norme. On lit
                    maintenant de haut en bas : acheter, RELEVER, DESSINER,
                    corriger, le métier, puis le dossier lui-même.

                    ET EN SECTIONS TITRÉES — revue de lisibilité : douze
                    entrées à plat, et deux paires qui portaient la même
                    icône (le rouleau pour les achats et Décorer, la même
                    flèche pour scanner et dessiner un étage). Une icône
                    par entrée.
                  */
                  /*
                    LE MENU REGROUPÉ — revue des « découvreurs » (six sur
                    huit) : dix-sept entrées, dont sept « Ajouter » qui se
                    répétaient à un mot près (scanner ou dessiner, une
                    pièce, un étage, un sous-sol). Il dit d'abord QUOI —
                    une pièce, un niveau, un mur —, et la façon (scan ou
                    dessin) se choisit ensuite, dans une seconde feuille.
                    Sans LiDAR, il n'y a pas de choix à faire : on dessine
                    (même détection que l'accueil, `supported` du magasin).

                    En mode électricité, le métier passe EN PREMIER ; pour
                    les autres, l'électricité ne s'invite plus ici — elle
                    s'active au profil, rubrique « Mon usage ».

                    « Décorer » a quitté le menu : il est dans la barre du
                    bas, à un geste. La liste d'achats y reste (elle a quitté
                    la rangée du haut) : une fois chacun.
                  */
                  /*
                    EXPORTER OU IMPRIMER, EN TÊTE — relevé du testeur
                    « senior » : il cherchait l'export dans ce menu, le seul
                    du plan qui parle avec des mots ; l'icône de partage, en
                    haut à droite, ne lui disait rien. C'est le même geste
                    que l'icône, nommé — et seulement là où l'icône existe.
                  */
                  ...(Platform.OS === 'ios'
                    ? [
                        {
                          section: 'Le dossier',
                          label: 'Exporter ou imprimer',
                          icon: 'partage' as const,
                          hint: 'Le plan en PDF, à envoyer ou à imprimer.',
                          onPress: () => setExporting(true),
                        },
                      ]
                    : []),
                  ...(modeElec
                    ? [
                      {
                        /*
                          LE TABLEAU QU'ON TROUVE EN ARRIVANT.

                          La moitié des chantiers est de la rénovation, et elle
                          commence toujours pareil : on ouvre le tableau, on note
                          ce qu'il y a, on dit au client ce qu'il faut reprendre.
                          Les applications de plan dessinent du neuf ; celle-ci
                          sait aussi lire ce qui est déjà là.
                        */
                        section: 'Électricité',
                        label: 'Relever le tableau existant',
                        icon: 'tableau' as const,
                        hint: existant?.departs.length
                          ? `${pluriel(existant.departs.length, 'organe relevé', 'organes relevés')}. Le même qu’au mur.`
                          : 'Un coffret vide, à remplir organe par organe.',
                        onPress: () => ouvrirLeTableau(),
                      },
                      {
                        /*
                          NORMES AUTO — l'installation qui se pose toute seule.

                          Elle COMPLÈTE ce qui existe : on ne touche à rien de ce
                          que l'électricien a placé. Et si tout est déjà conforme,
                          elle le DIT — un outil qui ne répond rien laisse croire
                          qu'il n'a pas compris la demande.
                        */
                        section: 'Électricité',
                        label: 'Normes auto',
                        // Le bouclier de la pastille de contrôle — relevé du
                        // patron : c'est le même sujet, c'est le même dessin.
                        node: (
                          <Svg width={20} height={20} viewBox="0 0 24 24">
                            <Trace
                              d={SOLAIRES.bouclier}
                              fill={teinte.ink}
                              fillRule="evenodd"
                            />
                          </Svg>
                        ),
                        // Une ligne : le détail de ce qui se pose est le sujet
                        // de l'écran de contrôle, pas du menu qui y mène.
                        hint: 'Pose ce qui manque pour la NF C 15-100.',
                        onPress: poserNormes,
                      },
                      ]
                    : []),
                  {
                    /*
                      LA LISTE D'ACHATS — pour tout le monde. C'est la
                      question qu'un particulier se pose devant le plan de son
                      salon. Un seul nom partout : « Liste d'achats ».
                    */
                    section: 'Votre projet',
                    label: 'Liste d’achats',
                    icon: 'panier' as const,
                    hint: 'Peinture, sol, plinthes, pièce par pièce.',
                    onPress: () => setTravauxOuvert(true),
                  },
                  {
                    /*
                      AJOUTER UNE PIÈCE — la relever (iOS 17 l'aligne sur ce
                      qui existe, l'appareillage posé survit) ou la dessiner
                      aux cotes qu'on donne. Sans LiDAR, on dessine tout de
                      suite : une feuille à un seul choix est un détour.
                    */
                    section: 'Ajouter',
                    label: 'Ajouter une pièce',
                    icon: 'piece' as const,
                    hint: scanPossible
                      ? 'La scanner ou la dessiner, sur ce plan.'
                      : 'Devant vous : poussez, étirez les côtés.',
                    onPress: () => {
                      if (!scanPossible) {
                        dessinerUnePiece();
                        return;
                      }
                      setMenu({
                        title: 'Ajouter une pièce',
                        subtitle: 'Elle rejoint ce plan, à côté des autres.',
                        actions: [
                          {
                            // Revue « Léa » : « Scanner une pièce » à côté de
                            // « Ajouter une pièce », deux gestes, un même mot.
                            label: 'Scanner une autre pièce',
                            icon: 'scanner' as const,
                            hint: 'Chambre, salle de bains… réunie à ce plan.',
                            onPress: scannerUnePiece,
                          },
                          {
                            label: 'Dessiner une pièce à la main',
                            icon: 'crayon' as const,
                            hint: 'Devant vous : poussez, étirez les côtés.',
                            onPress: dessinerUnePiece,
                          },
                        ],
                      });
                    },
                  },
                  {
                    /*
                      AJOUTER UN NIVEAU — un étage au-dessus, un sous-sol en
                      dessous ; relevé au scan, ou dessiné (revue « Léa » :
                      sans LiDAR, aucun chemin ne menait à un étage). Le
                      niveau dessiné s'ouvre vide, la feuille « Ajouter une
                      pièce » avec lui.
                    */
                    section: 'Ajouter',
                    label: 'Ajouter un niveau',
                    // Les deux flèches : on monte ou on descend. La flèche
                    // simple reste au scan d'un étage, dans la feuille suivante.
                    icon: 'hauteur' as const,
                    hint:
                      niveaux.length > 1
                        ? `Un étage ou un sous-sol. Déjà ${niveaux.length} niveaux.`
                        : 'Un étage ou un sous-sol, même dossier.',
                    onPress: () =>
                      setMenu({
                        title: 'Ajouter un niveau',
                        subtitle: 'Un seul dossier : un plan, un métré, un devis. Les onglets passent de l’un à l’autre.',
                        actions: [
                          ...(scanPossible
                            ? [
                                {
                                  section: 'Au-dessus',
                                  label: 'Scanner un étage',
                                  icon: 'etage' as const,
                                  hint: 'Calé sur le plan du dessous, en filigrane.',
                                  onPress: () => {
                                    demarrerEtage(Math.max(...niveaux) + 1).catch(refusDuScan);
                                  },
                                },
                              ]
                            : []),
                          {
                            section: 'Au-dessus',
                            label: 'Dessiner un étage',
                            // Le crayon : on DESSINE, la flèche double reste au scan.
                            icon: 'crayon' as const,
                            hint: 'Un niveau vide, à dessiner aux cotes.',
                            onPress: () => dessinerUnNiveau(Math.max(...niveaux) + 1),
                          },
                          ...(scanPossible
                            ? [
                                {
                                  section: 'En dessous',
                                  label: 'Scanner un sous-sol',
                                  icon: 'soussol' as const,
                                  hint: 'Cave, garage : il se range sous le plan.',
                                  onPress: () => {
                                    demarrerEtage(Math.min(...niveaux) - 1).catch(refusDuScan);
                                  },
                                },
                              ]
                            : []),
                          {
                            section: 'En dessous',
                            label: 'Dessiner un sous-sol',
                            icon: 'crayonCadre' as const,
                            hint: 'Un niveau vide, dessiné de la même façon.',
                            onPress: () => dessinerUnNiveau(Math.min(...niveaux) - 1),
                          },
                        ],
                      }),
                  },
                  {
                    /*
                      TRACER DES MURS — relevé du patron : « ajouter un mur
                      exactement là où on le souhaite ». Coin après coin,
                      avec l'équerre et la longueur en direct ; une cloison
                      de mur à mur se pose en deux appuis.
                    */
                    section: 'Ajouter',
                    label: 'Tracer des murs',
                    icon: 'murer' as const,
                    hint: 'Coin après coin, ou d’un mur à l’autre.',
                    onPress: commencerLeTrace,
                  },
                  {
                    section: 'Ajouter',
                    label: 'Ajouter un mur',
                    icon: 'regle' as const,
                    hint: 'Aux cotes. En T : un mur, puis « Cloison ».',
                    onPress: () => {
                      /*
                        IL NAÎT ACCROCHÉ, PAS AU MILIEU DU SÉJOUR.

                        Relevé du chantier : « une facilité pour le joindre à
                        une extrémité de mur ». Posé au centre du plan, le mur
                        neuf flottait loin de tout et il fallait recoller ses
                        DEUX coins au doigt. Il part maintenant du dernier
                        bout libre du tracé, droit dans sa continuité : un
                        coin est déjà soudé, il ne reste qu'à tirer l'autre —
                        et le suivant repartira du bout de celui-ci, jusqu'à
                        refermer la pièce.

                        Le centre reste le recours quand il n'y a aucun bout
                        libre : plan vide, ou contour déjà fermé.
                      */
                      /*
                        ON MONTRE LES POSES, ON N'EN CHOISIT PLUS UNE.

                        Relevé du patron : « doit afficher les multiples
                        possibilités d'attachement… dans des angles de 90° et
                        180° pour droit, à chaque fin de mur ». Trois
                        fantômes bleus par bout libre ; le doigt tranche.

                        Sans aucun bout libre — plan vide, ou contour déjà
                        fermé — il n'y a rien à proposer : le mur se pose au
                        centre, comme avant, et il n'y a qu'à le tirer.
                      */
                      // Un mur déjà choisi offre aussi ses deux poses en T.
                      const choix = [
                        ...posesDeMur(walls, 1),
                        ...(selectedWall ? posesEnT(selectedWall) : []),
                      ];
                      setEditMode(true);
                      if (choix.length > 0) {
                        seulGeste('pose');
                        setPosesMur(choix);
                        haptic('leger');
                        return;
                      }
                      const xs = walls.flatMap((w) => [w.a.x, w.b.x]);
                      const zs = walls.flatMap((w) => [w.a.z, w.b.z]);
                      const cx = xs.length
                        ? (Math.min(...xs) + Math.max(...xs)) / 2
                        : 0;
                      const cz = zs.length
                        ? (Math.min(...zs) + Math.max(...zs)) / 2
                        : 0;
                      useScanStore
                        .getState()
                        .addWallBetween(
                          { x: cx - 0.5, z: cz },
                          { x: cx + 0.5, z: cz },
                        );
                      haptic('succes');
                    },
                  },
                  {
                    /**
                     * RECALCULER LES PIÈCES — sur un plan déjà relevé.
                     *
                     * Sans ce geste, un correctif de détection ne profite
                     * qu'aux scans À VENIR : les dossiers déjà faits gardent
                     * leurs pièces manquantes pour toujours. Il s'appelait
                     * « Redétecter » : un mot d'informaticien (revue des
                     * « découvreurs »). Il RECALCULE les pièces à partir des
                     * murs, et le dit.
                     */
                    section: 'Modifier',
                    label: 'Recalculer les pièces',
                    icon: 'redetecter' as const,
                    // Une ligne, pas un mode d'emploi : ce que la fonction
                    // garde (les noms donnés à la main) se voit en la
                    // lançant, et le README le raconte en entier.
                    hint: 'Retrouve et nomme les espaces clos.',
                    onPress: () => {
                      useScanStore.getState().redetectRooms();
                      haptic('succes');
                    },
                  },
                  {
                    /*
                      UNE AUTRE VERSION, SANS PERDRE CELLE-CI — revue
                      « Chloé » : rien dans le plan ne permettait de garder
                      la version A avant d'essayer la B, et quitter le plan
                      l'enregistrait par-dessus. On range la version
                      actuelle telle qu'elle est, puis on ouvre sa copie.
                    */
                    section: 'Version',
                    label: 'Dupliquer pour essayer une autre version',
                    icon: 'dupliquer' as const,
                    hint: 'Le plan actuel reste intact.',
                    /*
                      INTACT, VRAIMENT — revue « Fatou » : les modifications
                      en cours s'enregistraient dans la version A avant la
                      copie. Elles partent dans la nouvelle version ; A garde
                      sa dernière version enregistrée.
                    */
                    onPress: () =>
                      ouvrirApres(() => {
                        const enCours = useScanStore.getState().dirty && !!useScanStore.getState().currentSaveId;
                        setPrompt({
                          title: 'Nom de la nouvelle version',
                          subtitle: enCours
                            ? `« ${scanName} » garde sa dernière version enregistrée ; vos modifications en cours partent dans la nouvelle.`
                            : `« ${scanName} » reste tel quel.`,
                          value: nomDeVersion(
                            scanName,
                            useScanStore.getState().saves.map((x) => x.name),
                          ),
                          onSubmit: (t) => saveAsCopy(t),
                        });
                      }),
                  },
                  {
                    section: 'Version',
                    // « le plan », comme « Mes plans » ; l'étiquette : on
                    // change le nom écrit dessus.
                    label: 'Renommer le plan',
                    icon: 'etiquette' as const,
                    onPress: () => {
                      setNameInput(scanName);
                      setRenaming(true);
                    },
                  },
                  /*
                    JETER LES MODIFICATIONS — l'issue qui manquait.

                    L'écran annonce « Modifications non enregistrées » et
                    offre de les ENREGISTRER. L'autre moitié du choix
                    n'existait nulle part : le magasin savait revenir à la
                    version rangée dans la bibliothèque, un banc le
                    vérifiait, et aucun bouton n'y menait. Une demi-heure de
                    retouches malheureuses ne se rattrapait qu'en annulant
                    quarante fois.

                    Offerte SEULEMENT s'il y a quelque chose à jeter et une
                    version où revenir : sur un scan jamais enregistré, ce
                    serait tout perdre.
                  */
                  ...(dirty && currentSaveId
                    ? [
                        {
                          section: 'Version',
                          label: 'Revenir à la version enregistrée',
                          icon: 'revenir' as const,
                          hint: 'Jette tout depuis le dernier enregistrement.',
                          onPress: () => {
                            alerte(
                              'Jeter les modifications ?',
                              'Le plan revient à son dernier enregistrement. ' +
                                'Ce qui a été fait depuis sera perdu.',
                              [
                                { label: 'Annuler' },
                                {
                                  label: 'Jeter',
                                  danger: true,
                                  onPress: () => {
                                    useScanStore.getState().revertCurrent();
                                    haptic('succes');
                                  },
                                },
                              ],
                            );
                          },
                        },
                      ]
                    : []),
                  {
                    section: 'Version',
                    label: 'Nouveau scan',
                    // Le scanner est déjà à « Scanner une autre pièce ».
                    icon: 'nouveau' as const,
                    onPress: nouveauScan,
                  },
                ],
              });

  return (
    /*
      LE RETOUR AU GLISSEMENT ENVELOPPE L'ÉCRAN, il ne se pose plus dans la
      barre du titre.

      Une bande `top: 0, bottom: 0` se mesure dans son PARENT : posée dans le
      bandeau du haut, elle ne faisait cinquante points de haut sur un écran
      qui en fait sept cents, et le geste ne répondait donc que là-haut. En
      enveloppe, il répond sur toute la hauteur — et sans manger un seul
      point du plan, puisqu'il ne prend le geste qu'en cours de route.
    */
    <RetourGlisse onRetour={sortirDuPlan} style={styles.container}>
      <View style={styles.headerRow}>
        {/* Les ronds d'en-tête s'enfoncent sous le doigt, comme les
            pastilles du plan : voir `Presse`. */}
        <Presse
          style={styles.backButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Retour"
          onPress={sortirDuPlan}>
          <BackChevron color={teinte.ink} />
        </Presse>
        {/*
          LE TITRE SE LIT POUR CE QU'IL EST — revue d'accessibilité. Libellé
          « Options du plan », il remplaçait le nom du relevé et sa date :
          VoiceOver ne disait jamais sur quel plan on se trouvait. Le nom et
          « enregistré il y a… » se lisent ; ce que fait l'appui passe en indice.
        */}
        <TouchableOpacity
          style={styles.titleWrap}
          accessibilityRole="button"
          accessibilityLabel={`${scanName}${majTexte ? `, ${majTexte}` : ''}`}
          accessibilityHint="Options du plan"
          onPress={menuDuScan}>
          <View style={styles.titleCol}>
            <Text style={styles.title} numberOfLines={1}>
              {scanName}
            </Text>
            {/* Quand ce plan a-t-il été enregistré pour la dernière fois ?
                La question se pose à chaque ouverture d'un scan repris, et
                la réponse tenait jusqu'ici dans la seule liste des scans. */}
            {majTexte && (
              <Text style={styles.titleSub} numberOfLines={1}>
                {majTexte}
              </Text>
            )}
          </View>
        </TouchableOpacity>
        {/*
          L'EXPORT EST UNE ICÔNE, pas un bandeau.

          Un bouton bleu pleine largeur au bas de l'écran, c'est
          soixante-dix points de hauteur pris au plan — pour un geste qu'on
          fait une fois par visite, à la fin. Les applications de plan le
          posent en haut à droite, en pictogramme de partage : on le trouve
          là sans y penser, et le dessin reprend la place.
        */}
        {Platform.OS === 'ios' && (
          <Presse
            style={styles.headerIcon}
            accessibilityRole="button"
            // Un pictogramme muet se nomme en entier pour VoiceOver — même
            // relevé « senior » que l'entrée du menu.
            accessibilityLabel="Exporter ou imprimer le plan"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={() => setExporting(true)}>
            {/* La silhouette Solar : centrée par construction — le dessin
                lucide flottait au-dessus du centre de sa pastille. */}
            <Svg width={20} height={20} viewBox="0 0 24 24">
              <Trace d={SOLAIRES.partage} fill={teinte.blue} fillRule="evenodd" />
            </Svg>
          </Presse>
        )}
        {/* « Plus » ne disait pas ce que le « … » ouvre : il se nomme
            désormais comme son menu. */}
        <Presse
          style={styles.headerIcon}
          accessibilityRole="button"
          accessibilityLabel="Options du plan"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          onPress={menuDuScan}>
          <Svg width={20} height={20} viewBox="0 0 24 24">
            <Trace d={SOLAIRES.points} fill={teinte.ink} fillRule="evenodd" />
          </Svg>
        </Presse>
      </View>

      {/* Le bandeau tient TOUJOURS dans l'écran.
          Les cellules étaient dimensionnées par leur contenu, le cadre
          calé à gauche : à six mesures — pièces, murs, surface, périmètre,
          meubles, appareillage — il sortait par la droite du téléphone, et
          les derniers chiffres n'existaient plus pour personne. Elles se
          partagent désormais la largeur à parts égales, et le chiffre se
          réduit plutôt que de déborder. */}
      {/*
        LES MESURES SONT LÀ, TOUJOURS.

        Elles se sont repliées le temps d'une version, pour rendre au plan la
        hauteur qu'elles prenaient. C'était une mauvaise économie : on ouvre
        un scan pour voir un plan ET ses chiffres — la surface, le
        périmètre, le nombre d'appareils — et un chiffre qu'il faut déplier
        est un chiffre qu'on ne lit plus. Le cartouche est simplement plus
        serré qu'avant.
      */}
      {/*
        CHAQUE MESURE SE LIT D'UN SEUL TENANT — revue d'accessibilité :
        VoiceOver lisait « 5 », « pièces », « 45,8 », « m² habitables » en
        quatre arrêts. La cellule est un seul élément, « 45,8 mètres carrés
        habitables ». Et ses mots suivent les gros caractères dans la limite
        de PLAFOND_BARRE : le bandeau a une hauteur fixe.
      */}
      <View style={styles.metricsRow}>
        {metrics.map((m, i) => (
          <View
            key={m.label}
            style={[styles.metric, i > 0 && styles.metricBorder]}
            accessible
            accessibilityLabel={libelleDeMesure(m.value, m.label)}>
            <Text
              style={styles.metricValue}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.65}
              maxFontSizeMultiplier={PLAFOND_BARRE}>
              {m.value}
            </Text>
            {/* Revue « Yasmine » : « M² … » — le libellé du chiffre qui
                compte était coupé ; il cède un peu de taille plutôt. */}
            <Text
              style={styles.metricLabel}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.92}
              maxFontSizeMultiplier={PLAFOND_BARRE}>
              {m.label}
            </Text>
          </View>
        ))}
      </View>

      <Animated.View
        style={[
          styles.canvas,
          {
            opacity: bascule,
            transform: [
              {
                scale: bascule.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.965, 1],
                }),
              },
            ],
          },
        ]}
        ref={canvasRef}
        collapsable={false}>
        {/* Tout ce qui est ancré au bas du plan — barre d'outils, bandeaux —
            se pose au-dessus de cette réserve : c'est le padding du cadre qui
            les remonte, en une fois, sans les toucher un par un. */}
        {vue === '2d' ? (
          <FloorplanEditor
            vueInitiale={vuePlanRef.current}
            marges={capturing ? undefined : MARGES_DU_PLAN}
            onView={memoriserVuePlan}
            onRecadreur={poserLeRecadreur}
            /* De quoi lâcher un meuble du catalogue à l'endroit du doigt. */
            onViseur={recevoirViseur}
            cableRoutes={showRoutes ? cheminements?.traces : undefined}
            showFixtures={showFixtures}
            circuitMarks={showRoutes ? marks : undefined}
            filigrane={filigrane}
            pleinCadre={capturing}
            /* Les fantômes bleus d'un mur neuf, et le doigt qui tranche. */
            poses={posesDuPlan}
            traceMurs={trace && vue === '2d' && !capturing ? { coins: trace.coins, aimant: trace.aimant } : null}
            onTraceCoin={(v: Visee) => ajouterUnCoin(v.p, v.accroche)}
            onPose={(id) => {
              const pose = posesMur?.find((x) => x.id === id);
              if (!pose) return;
              /*
                LA POSE CHOISIE NE POSE PLUS UN MÈTRE AU HASARD : elle
                demande les cotes. Relevé du patron : « on doit le placer au
                millimètre près nous-même ». Voir `MurNeufSheet`.
              */
              setPosesMur(null);
              setMurNeuf(pose);
              haptic('leger');
            }}
            recalage={
              recalage
                ? (dx, dz) =>
                    useScanStore.getState().recalerNiveau(niveauCourant, dx, dz)
                : undefined
            }
            /* Les photos et les notes se cachent comme un calque — hors
               édition seulement : on ne pose pas une note qu'on ne voit pas. */
            photos={editMode || showPhotos ? photos : SANS_PHOTOS}
            onSelectPhoto={setPhotoVue}
            showMeasures={showMeasures}
            editable={editMode}
            selectedObjectId={selectedObjectId}
            meublesChoisis={meublesChoisis ?? undefined}
            onSelectionMultiple={(id) => {
              setMeublesChoisis([id]);
              setSelectedObjectId(null);
              setDraftObject(null);
              haptic('leger');
            }}
            onVerrouObject={(id, v) => {
              useScanStore.getState().verrouillerMeuble(id, v);
              setDraftObject(null);
              haptic(v ? 'succes' : 'leger');
            }}
            onDeleteObject={(id) =>
              retirerLeMeuble(id, () => {
                removeObject(id);
                setDraftObject(null);
                setSelectedObjectId(null);
              })
            }
            onSelectObject={(id) => {
              if (meublesChoisis) {
                // À plusieurs : toucher un meuble l'ajoute ou le retire.
                if (!id) return;
                const suite = meublesChoisis.includes(id)
                  ? meublesChoisis.filter((x) => x !== id)
                  : [...meublesChoisis, id];
                setMeublesChoisis(suite.length > 0 ? suite : null);
                haptic('leger');
                return;
              }
              seuleSelection('meuble');
              if (id) effacerRetour();
              setSelectedObjectId(id);
            }}
            /*
              LE TROU DU RELEVÉ SE COMBLE D'UN APPUI — relevé du chantier :
              « le scan n'a pas su capter une porte, je me suis retrouvé
              avec deux murs séparés, et impossible de les joindre ».
            */
            onComblerTrou={(trou) => {
              useScanStore.getState().comblerTrou(trou);
              haptic('succes');
            }}
            meublesEnConflit={meublesEnConflit}
            /*
              LE RECOIN EN NOIR SE DÉCLARE — revue « Karim » : un placard
              fermé sans porte comptait comme une gaine, hors des surfaces.
            */
            onRecoin={(at) =>
              alerte(
                'Recoin fermé sans porte',
                'Il compte comme une gaine technique : en noir, hors des surfaces. Si c’est un placard, il entre dans le métré.',
                [
                  { label: 'Laisser en gaine' },
                  {
                    label: 'C’est un placard',
                    onPress: () => useScanStore.getState().declarerRecoin(at),
                  },
                ],
              )
            }
            showObjectDims={objDims}
            onToggleObjectDims={() => setObjDims((v) => !v)}
            selectedWallId={selectedWallId}
            onDeleteWall={retirerLeMur}
            onSelectWall={(id) => {
              seuleSelection('mur');
              if (id) effacerRetour();
              setSelectedWallId(id);
              /**
               * TOUCHER UN MUR NE FAIT QUE LE CHOISIR.
               *
               * Un mur d'une pièce en défaut ouvrait directement l'établi
               * électrique — l'idée était d'épargner un détour à qui vient
               * corriger un constat. À l'usage, c'est l'inverse : on touche
               * un mur pour le coter, pour y percer, pour le supprimer, et
               * on se retrouve dans une fenêtre plein écran qu'on n'a pas
               * demandée. Le menu de choix s'affiche à côté du mur, et
               * l'établi s'ouvre par son bouton — comme les trois autres.
               */
            }}
            selectedOpeningId={selectedOpeningId}
            onSelectOpening={(id) => {
              if (id) {
                seuleSelection('ouverture');
                effacerRetour();
              }
              setSelectedOpeningId(id);
            }}
            retourEfface={retourEfface}
            // Pas d'alerte rouge sur l'image qu'on partage (revue « Yasmine ») :
            // un meuble scanné peut être décalé de 10 cm.
            portesBloquees={showFurniture && !capturing ? portesBloquees : undefined}
            bloqueesEnVol={showFurniture && !capturing ? (o) => verdictsDe(o).portes : undefined}
            regle={mesurant ? regle : null}
            onRegleTap={viserRegle}
            onRegleBout={(bout, p, tol) => {
              const q = accrocherLaRegle(p, tol);
              setRegle((r) => ({ ...r, [bout]: q }));
            }}
            mesures={mesuresDuNiveau}
            selectedMesureId={selMesure}
            onSelectMesure={(id) => {
              seuleSelection();
              setSelMesure(id);
            }}
            selectedRoomId={selectedRoomId}
            /* Glisser dans la pièce choisie la déplace, avec ses meubles et
               son appareillage — et elle s'aimante aux murs voisins. Le
               plan la montre en vol pendant le geste et n'appelle qu'au
               lâcher, avec la course entière (voir `store/planEnVol`). */
            onMoveRoom={deplacerLaPiece}
            ceiling={ceiling}
            showCeiling={showCeiling}
            /* Sans nord, l'édition propose d'orienter le plan (le badge de
               la boussole) : la pastille « Nord » y renvoie. */
            /* Plus d'option « Nord » : le nord relevé au scan ne sert plus
               qu'au dossier PDF (relevé du patron). */
            showNorth={false}
            selectedCeilingId={selCeiling}
            selectedCeilingRow={selRow}
            notes={editMode || showNotes ? notes : SANS_NOTES}
            selectedNoteId={selNote}
            onSelectNote={(id) => {
              if (id) {
                seuleSelection('note');
                effacerRetour();
              }
              setSelNote(id);
            }}
            onPoseAuMur={
              pendingKind
                ? (id, retour, at) => {
                    // Un appareil attendait son mur : le voici, choisi comme par un appui sur lui.
                    seuleSelection('mur');
                    effacerRetour();
                    setSelectedWallId(id);
                    placeFixture(pendingKind, id, undefined, { retour, at });
                  }
                : undefined
            }
            placing={
              !!pendingCeiling || !!pendingSpots || pendingNote || !!noteADeplacer
            }
            onPlaceAt={(at) => {
              /*
                LE MOT SE POSE PARTOUT, LUI.

                Un appareil de plafond hors de tout contour n'aurait ni
                circuit ni métré, et le geste se refuse. Une note, au
                contraire, désigne souvent ce qui n'a pas encore de pièce :
                une arrivée dans un couloir, un percement dans une cloison
                qu'on n'a pas fini de tracer. Elle ne demande donc aucun
                contour, et c'est précisément sa raison d'être.
              */
              if (noteADeplacer) {
                moveNote(noteADeplacer, at);
                setNoteADeplacer(null);
                haptic('succes');
                return;
              }
              if (pendingNote) {
                setPendingNote(false);
                setPrompt({
                  title: 'Note sur le plan',
                  subtitle:
                    'Ce qu’on écrivait au crayon dans la marge : « colonne ' +
                    'montante », « attente TV à confirmer ».',
                  value: '',
                  okLabel: 'Écrire',
                  onSubmit: (t) => {
                    addNote(t, at);
                    haptic('succes');
                  },
                });
                return;
              }
              if (!pendingCeiling && !pendingSpots) return;
              // Dans quelle pièce le doigt s'est-il posé ? Hors de tout
              // contour, on ne pose rien : un appareil de plafond sans
              // pièce n'aurait ni circuit ni métré.
              const part = parts.find(
                (p2) =>
                  (p2.surface?.pts.length ?? 0) >= 3 &&
                  pointInPolygon(at, p2.surface!.pts),
              );
              if (!part) {
                haptic('alerte');
                return;
              }
              if (pendingSpots) {
                const pts = spreadPoints(
                  part.surface?.pts ?? [],
                  pendingSpots,
                  trame,
                  'longueur',
                );
                // Les spots posés ensemble forment une LIGNE, et la ligne
                // est aussitôt tenue en main : son bandeau propose de la
                // retourner sur la largeur, ce qui est justement la
                // question qu'on se pose en la voyant apparaître.
                const row = `ln-${Date.now().toString(36)}`;
                for (const p2 of pts) {
                  addCeiling('spot', part.roomId, p2, { row, axe: 'longueur' });
                }
                haptic('succes');
                setPendingSpots(null);
                seuleSelection('plafond');
                setSelCeiling(null);
                setSelRow(row);
                return;
              }
              /*
                LE RUBAN LED SE POSE EN TRACÉ — relevé du patron, plan
                d'architecte à l'appui : « rajoute la possibilité de placer
                de la LED comme sur ces plans ». On a touché la pièce ; reste
                à dire où court le ruban : en corniche le long des murs, au
                bord d'un caisson, ou le long du mur touché (sous les meubles
                hauts, dans une boîte à rideaux).
              */
              if (pendingCeiling === 'led') {
                setPendingCeiling(null);
                const surface = part.surface!;
                const contour = surface.nu ?? surface.pts;
                // Le contour est déjà au nu : celui d'une pièce dessinée, ou
                // les faces relevées d'une pièce scannée (voir `facesDesMurs`).
                const poserRuban = (trace: Pt[] | null, ferme: boolean, retrait?: number) => {
                  if (!trace) {
                    alerte('Pas la place', 'La pièce est trop petite pour ce retrait : essayez plus près des murs.');
                    return;
                  }
                  const id = useScanStore.getState().addRuban(part.roomId, trace, ferme, retrait);
                  if (!id) return;
                  haptic('succes');
                  seuleSelection('plafond');
                  setSelCeiling(id);
                };
                const enRetrait = (titre: string, defaut: number) =>
                  setPrompt({
                    title: titre,
                    subtitle: 'La distance entre le ruban et la face des murs, en centimètres.',
                    value: String(defaut),
                    unit: 'cm',
                    numeric: true,
                    okLabel: 'Poser',
                    /*
                      « 2,5 » ICI, CE SONT DES CENTIMÈTRES — revue « Bernard » :
                      lu 2,50 m, il posait un ruban fermé de 7,60 m au milieu
                      de la cuisine. Un retrait de ruban se compte en
                      centimètres ; une virgule ne le fait passer en mètres
                      que sous 1.
                    */
                    verifier: verifierCentimetres('Retrait', 0, 3, { zero: true, seuilMetres: 1 }),
                    onSubmit: (t) => {
                      const v = lireCentimetres(t, { zero: true, seuilMetres: 1 });
                      if (v === null) return;
                      poserRuban(rubanPeripherique(contour, v), true, v);
                    },
                  });
                const icone = <CeilingIcon kind="led" size={22} />;
                /*
                  LES MEUBLES HAUTS DE LA PIÈCE — revues « Bernard » et
                  « Mehdi » : le ruban « sous les meubles hauts » prenait le
                  mur le plus proche du doigt, et tout ce mur. Un meuble haut :
                  un modèle du catalogue, ou un rangement relevé dont le bas
                  est à plus de 1,20 m du sol.
                */
                const sol = solDesMurs(part.walls);
                const sousMeubles = rubanSousLesMeubles(
                  contour,
                  objects
                    .map((o) => toFootprint(o))
                    .filter(
                      (f) =>
                        (/^meubleHaut/.test(f.modele ?? '') ||
                          (f.category === 'storage' && f.yCenter - f.height / 2 - sol > 1.2)) &&
                        pointInPolygon({ x: f.cx, z: f.cz }, contour),
                    ),
                  at,
                );
                setMenu({
                  title: 'Ruban LED',
                  subtitle: 'Où court-il ?',
                  actions: [
                    {
                      label: 'Tour de la pièce, en corniche',
                      hint: 'Le long des murs, à 10 cm',
                      node: icone,
                      onPress: () => enRetrait('Corniche lumineuse', 10),
                    },
                    {
                      label: 'Bord d’un caisson de faux plafond',
                      hint: 'À 60 cm des murs, ou à la cote tapée',
                      node: icone,
                      onPress: () => enRetrait('Caisson de faux plafond', 60),
                    },
                    ...(sousMeubles
                      ? [
                          {
                            label: 'Sous les meubles hauts',
                            hint: 'De leur premier bord au dernier',
                            node: icone,
                            onPress: () => poserRuban(sousMeubles, false),
                          },
                        ]
                      : []),
                    {
                      label: 'Le long du mur le plus proche',
                      hint: 'Du point touché : boîte à rideaux, tête de lit',
                      node: icone,
                      onPress: () => poserRuban(rubanLeLongDuMur(contour, at, 0.05), false),
                    },
                  ],
                });
                return;
              }
              const pose = addCeiling(pendingCeiling!, part.roomId, at);
              haptic('succes');
              /*
                LE LIEN QUI SE DEVINE SE NOUE TOUT SEUL — revue « Karim » :
                un point lumineux posé dans une pièce qui n'a qu'un
                interrupteur libre se reliait à la main, trois appuis par
                lien. On le noue, on le dit, et « Délier » le défait.
              */
              if (pose && ['dcl', 'spot', 'spotSol', 'applique', 'ventilateur'].includes(pendingCeiling!)) {
                const etat = useScanStore.getState();
                const pris = new Set([
                  ...etat.ceiling.flatMap((cl) => cl.commands ?? []),
                  ...etat.fixtures.flatMap((fx) => fx.commands ?? []),
                ]);
                const libres = etat.fixtures.filter(
                  (fx) =>
                    ['inter', 'inter2', 'inter3', 'va', 'poussoir', 'variateur'].includes(fx.kind) &&
                    placement.get(fx.id) === part.roomId &&
                    !pris.has(fx.id),
                );
                if (libres.length === 1) {
                  toggleCeilingCommand(pose, libres[0].id);
                  astuce('Relié au seul interrupteur libre de la pièce.', {
                    icone: 'elec',
                    action: { label: 'Délier', faire: () => useScanStore.getState().toggleCeilingCommand(pose, libres[0].id) },
                  });
                }
              }
              /*
                L'OUTIL RESTE EN MAIN — revue « Karim » : il se désarmait
                après chaque pose, et quatre DCL coûtaient douze appuis. On
                pose de point en point ; le bandeau d'attente le quitte.
              */
            }}
            /*
              HORS ÉDITION, LE PLAFOND NE SE PREND PAS — relevé du patron : « on
              ne doit pas pouvoir éditer sans être en édition ». Il ne répond
              qu'à un lien en cours, parti de la fiche d'un interrupteur : c'est
              le seul geste qui le vise sans le modifier.
            */
            onSelectCeiling={editMode || pendingLienMur || pendingLink ? (id) => {
              if (id !== null) {
                effacerRetour();
                setSelNote(null);
              }
              // Appui dans le vide : on lâche, comme pour un meuble.
              if (id === null) {
                setSelCeiling(null);
                setSelRow(null);
                setPendingLink(null);
                return;
              }
              /*
                UN LIEN EN COURS SE FERME AUSSI SUR UN POINT DU PLAFOND.

                C'est le cas qui manquait quand on part de l'interrupteur :
                neuf fois sur dix, ce qu'il allume est au plafond. Sans ça,
                le geste s'armait depuis l'établi et ne pouvait se poser que
                sur un mur — la moitié du chemin.
              */
              if (pendingLienMur) {
                if (lierElements(pendingLienMur, id)) {
                  haptic('succes');
                  setPendingLienMur(null);
                  apresUnLien();
                } else {
                  haptic('alerte');
                  setMenu(refusDeLien(() => setPendingLienMur(null)));
                }
                return;
              }
              // Un appui sur un appareil de plafond propose de le retirer :
              // il n'a ni cote ni hauteur à régler, seulement une place.
              const cl = ceiling.find((x) => x.id === id);
              if (!cl) return;
              // D'abord le réglage : c'est ce qu'on vient faire neuf fois
              // sur dix. Le menu s'ouvre par un appui long.
              // LA LIGNE D'ABORD, LE SPOT ENSUITE.
              //
              // Un spot posé en série appartient à une ligne : le premier
              // appui la prend tout entière. On la retourne, on la retire,
              // on la voit surlignée d'un bout à l'autre. Un second appui
              // sur le même spot l'en sort et le donne seul.
              if (cl.row && selRow !== cl.row && selCeiling !== id) {
                seulGeste('reglage');
                seuleSelection('plafond');
                setSelCeiling(null);
                setSelRow(cl.row);
                return;
              }
              if (cl.row && selRow === cl.row) {
                setSelRow(null);
                setSelCeiling(id);
                return;
              }
              if (selCeiling !== id) {
                seulGeste('reglage');
                seuleSelection('plafond');
                setSelRow(null);
                setSelCeiling(id);
                return;
              }
              const spec = CEILINGS[cl.kind];
              const liees = (cl.commands ?? [])
                .map((fid) => fixtures.find((f) => f.id === fid))
                .filter((f): f is Fixture => !!f);
              setMenu({
                title: spec.label,
                subtitle: spec.note,
                actions: [
                  // Ce qui n'éclaire pas ne se commande pas : un détecteur
                  // de fumée n'a pas d'interrupteur, et proposer d'en
                  // relier un serait une invitation à se tromper.
                  ...(spec.commandable
                    ? [
                        {
                          label:
                            liees.length > 0
                              ? 'Ajouter une commande'
                              : 'Relier à une commande',
                          hint:
                            'Touchez ensuite l’interrupteur qui l’allume. ' +
                            'Deux commandes pour un point, c’est un ' +
                            'va-et-vient.',
                          icon: 'fusionner' as const,
                          onPress: () => {
                            seulGeste('lien');
                            setPendingLink([id]);
                          },
                        },
                      ]
                    : []),
                  ...liees.map((f) => ({
                    label: `Détacher ${FIXTURES[f.kind].label}`,
                    icon: 'scinder' as const,
                    onPress: () => toggleCeilingCommand(id, f.id),
                  })),
                  {
                    label: 'Retirer',
                    icon: 'supprimer' as const,
                    danger: true,
                    onPress: () => removeCeiling(id),
                  },
                ],
              });
            } : undefined}
            onSelectRoom={(id) => {
              seuleSelection('piece');
              if (id) effacerRetour();
              fermerPiecesNeuves(id);
              setSelectedRoomId(id);
            }}
            onEditRoomName={promptRoomFor}
            onPierChange={(p) => {
              // Un retour pris efface tout le reste — sauf lui-même.
              if (p) seuleSelection('retour');
              setPier(p);
            }}
            onSelectFixture={(id, wallId) => {
              /*
                UN LIEN EST EN COURS : C'EST LA PAIRE QUI TRANCHE.

                L'écran décidait du sens — « celui qu'on tient reçoit, celui
                qu'on touche commande » —, ce qui interdisait de partir de
                l'interrupteur. Il ne décide plus : il donne les deux
                identifiants au magasin, qui sait lequel allume et lequel
                s'allume (`lierElements`). Un seul chemin pour les deux sens,
                donc aucun risque qu'ils se comportent différemment.
              */
              if (pendingLienMur) {
                if (lierElements(pendingLienMur, id)) {
                  haptic('succes');
                  setPendingLienMur(null);
                  apresUnLien();
                } else {
                  haptic('alerte');
                  setMenu(refusDeLien(() => setPendingLienMur(null)));
                }
                return;
              }
              // Une liaison est en cours : cet appareil devient la commande.
              if (pendingLink) {
                const f = fixtures.find((x) => x.id === id);
                if (f && COMMANDES_MURALES.includes(f.kind)) {
                  // Toute la ligne d'un coup, ou le point seul : même geste.
                  for (const pid of pendingLink) {
                    toggleCeilingCommand(pid, id);
                  }
                  haptic('succes');
                  setPendingLink(null);
                  apresUnLien();
                } else {
                  // Une prise n'allume rien : on le dit, plutôt que de
                  // tracer un lien qui n'existe pas dans la réalité.
                  haptic('alerte');
                  setMenu({
                    title: 'Ce n’est pas une commande',
                    subtitle:
                      'Un point lumineux s’allume par un interrupteur, un ' +
                      'va-et-vient, un poussoir ou un variateur — pas par ' +
                      'une prise. Touchez l’un de ceux-là.',
                    actions: [
                      {
                        label: 'Continuer',
                        onPress: () => {},
                      },
                      {
                        label: 'Abandonner la liaison',
                        danger: true,
                        onPress: () => setPendingLink(null),
                      },
                    ],
                  });
                }
                return;
              }
              /*
                HORS ÉDITION, ON REGARDE — ON NE RÈGLE PAS. Voir
                `ouvrirLaFiche` : deux questions, un bouton de lien, et
                l'établi à un appui pour qui change d'avis.
              */
              if (!editMode) {
                const f = fixtures.find((x) => x.id === id);
                if (f) {
                  ouvrirLaFiche(f);
                  return;
                }
              }
              setElecWallId(wallId);
              setElecSel(id);
              setElecView('mur');
              setElecOpen(true);
            }}
          />
        ) : (
          <Iso3DView
            showMeasures={show3DMeasures}
            showElecTags={showElecTags}
            // Toucher le tableau sur la maquette ouvre son rendu réaliste.
            onTapTableau={modeElec ? () => setTableauFini(true) : undefined}
            /* Le même calque que sur le plan, mais en volume : le tube
               monte du tableau, court sous le plafond et retombe le long
               du mur (relevé du patron, voir `routing.ts`). C'est ce
               dessin-là qu'on emporte sur le chantier. */
            cableRoutes={showRoutes ? cheminements?.traces : undefined}
            routeHeights={showRoutes ? hauteursDesservies : undefined}
            showNorth={false}
            showCeiling={showCeiling}
            showVolumes={showVolumes}
            nuit={nuit}
            /*
              LE LOGEMENT SE LÈVE, UNE FOIS, AU RETOUR D'UN SCAN.

              C'est le moment fort du produit : on vient de balayer un
              logement, la maquette se construit sous les yeux. Elle ne
              rejoue pas — ni au retour du plan vers le volume, ni sur un
              dossier rouvert depuis la bibliothèque : une animation qu'on
              revoit dix fois devient une attente.
            */
            leveeAuMontage={leveeDue.current}
            /* On touche une prise, ses sœurs du même départ s'entourent — et
               le tableau avec elles. Les circuits sont ceux du dossier, pas
               un découpage refait dans la vue : voir `circuitsDuPlan`.

               ILS NE DÉPENDENT D'AUCUN CALQUE, à la différence des repères
               qui accompagnent les gaines : essayer une installation n'a rien
               à voir avec ce qu'on a choisi d'afficher. */
            circuits={circuitsDuPlan}
            // L'image partagée sort du rendu que la capture sait lire.
            gpu={!capturing}
            /* « Décorer » ouvert par-dessus : la maquette du plan, cachée
               derrière, ne rebâtit pas son logement à chaque teinte. */
            enPause={decorant}
            value={view3d}
            onChange={setView3d}
            focusRoomId={rooms[focusIdx]?.id ?? null}
          />
        )}

        {/*
          UN TRACÉ PROPOSÉ N'EST PAS UN CÂBLE — revue « Paul » : il cherchait
          où percer, et lisait dans les gaines le passage réel de ses câbles.
          Ce sont des chemins CALCULÉS — passage en plafond, retombées le
          long des murs. Tant que le calque est allumé, le plan le dit —
          l'image partagée aussi.
        */}
        {showRoutes && !!cheminements?.traces?.length && (
          <View pointerEvents="none" style={styles.avisGaines}>
            <Text style={styles.avisGainesTexte}>
              Tracé proposé, passage en plafond et retombées le long des murs : ce ne
              sont pas vos câbles, ne vous y fiez pas pour percer.
            </Text>
          </View>
        )}

        {/* Toute la quincaillerie s'efface pendant une capture : une image
            qu'on envoie ne doit montrer QUE le plan et le logo. */}
        {/*
          « ENREGISTRER » EN TÊTE DE COLONNE — relevé du patron : « le bouton
          Enregistrer doit être au-dessus du bouton Nord et de tout autre
          bouton de la colonne, lorsqu'il est affiché ».

          Il vivait AVEC les commandes, en bas : le trop-plein de calques
          s'empilait au-dessus de lui, et le geste le plus important de
          l'écran se retrouvait le plus bas. Il a maintenant son propre
          ancrage, posé au-dessus des deux piles — celle des commandes et
          celle des calques —, dont on mesure les hauteurs.
        */}
        {!capturing && dirty && (
          <View
            style={[
              styles.editAnchor,
              { bottom: etageSauvegarde },
            ]}
            pointerEvents="box-none">
            <SidePill visible index={0}>
              <ToolPill
                icon="save"
                label="Enregistrer"
                active
                onPress={commitCurrent}
              />
            </SidePill>
          </View>
        )}

        {capturing ? null : vue === '2d' ? (
          /*
            CACHÉE, PAS DÉMONTÉE : la rangée garde ses animations en cours
            (l'échange vue / édition) ; elle s'efface et ne prend plus le
            doigt le temps que le menu fixe occupe sa place.
          */
          <View
            style={[styles.rangeeEnRetrait, carteOuverte && styles.rangeeCachee]}
            pointerEvents={carteOuverte ? 'none' : 'box-none'}>
          <Toolbar2D
            onSuite={setHSuite}
            anim={swap}
            largeur={carteW}
            bas={ligneOutils}
            dessus={dessusOutils}
            edition={barMode}
            pendingKind={pendingKind}
            pendingCeiling={pendingCeiling}
            pendingNote={pendingNote}
            onNote={() => {
              seulGeste('note');
              setNoteADeplacer(null);
              setPendingNote((v) => !v);
            }}
            showMeasures={showMeasures}
            setShowMeasures={setShowMeasures}
            showRoutes={showRoutes}
            showFixtures={showFixtures}
            setShowFixtures={setShowFixtures}
            setShowRoutes={setShowRoutes}
            hasRoutes={!!cheminements}
            showCeiling={showCeiling}
            setShowCeiling={setShowCeiling}
            onFixture={startFixture}
            onFurniture={() => {
              seulGeste();
              setShowFurniture(true);
              setCatalogue(true);
            }}
            onFurnitureOff={() => {
              setSelectedObjectId(null);
              setObjDims(false);
            }}
            seulGeste={seulGeste}
            setMenu={setMenu}
            setPendingCeiling={setPendingCeiling}
            setPendingSpots={setPendingSpots}
            onDecorer={() => {
              basculerVue();
              setDecorant(true);
            }}
            onAjouterMeuble={ajouterUnMeuble}
          />
          </View>
        ) : (
          <Toolbar3D
            onSuite={setHSuite}
            anim={swap}
            largeur={carteW}
            bas={ligneOutils}
            showMeasures={show3DMeasures}
            setShowMeasures={setShow3DMeasures}
            showCeiling={showCeiling}
            setShowCeiling={setShowCeiling}
            showVolumes={showVolumes}
            setShowVolumes={setShowVolumes}
            nuit={nuit}
            setNuit={setNuit}
            zonesHumides={zonesHumides}
            showElecTags={showElecTags}
            setShowElecTags={setShowElecTags}
            colorsAvailable={colorsAvailable}
            focusIdx={focusIdx}
            setFocusIdx={setFocusIdx}
            onDecorer={() => setDecorant(true)}
            onAjouterMeuble={ajouterUnMeuble}
          />
        )}

        {/*
          2D / 3D : UNE PASTILLE, POSÉE SUR LE PLAN.

          C'était un bandeau pleine largeur au-dessus du dessin : cinquante
          points de hauteur pour deux mots, dont un seul sert à la fois. Les
          applications de plan mettent ce réglage dans un petit bouton flottant,
          en haut du dessin, avec les deux chevrons qui disent qu'il en existe
          un autre. On fait pareil : on gagne la bande, et le geste reste à
          portée de pouce.
        */}
        {!capturing && (
          <View
            ref={rangeeDuHaut}
            style={styles.vueRangee}
            onLayout={(e) => {
              ancrerLesAstuces();
              // Elle dépasse la carte (dix points de bord de chaque côté) : un cran de plus.
              if (e.nativeEvent.layout.width > carteW - 20 + 0.5 && cranRangee < 4) {
                setMesureRangee({ cle: cleRangee, cran: cranRangee + 1 });
              }
            }}>
            {/*
              LE CONTRÔLE VIT ICI, contre le sélecteur de vue — relevé du
              patron. C'est un verdict, pas un outil : il se consulte d'un
              coup d'œil, rouge qui pulse ou vert plein, en 2D comme en 3D,
              et toujours au même endroit.
            */}
            {/*
              LE DEVIS, À GAUCHE DU CONTRÔLE — relevé du patron. Les deux
              pastilles répondent à deux questions qu'on se pose l'une après
              l'autre : est-ce aux normes, et combien ça coûte. Elles vont
              donc ensemble, et le prix vient en premier parce que c'est la
              question qu'on se pose en entrant.
            */}
            {/*
              LE DEVIS ET LE CONTRÔLE NE PARLENT QU'À L'ÉLECTRICIEN.

              Un total « 1,3 k€ » et un verdict NF C 15-100 étaient les deux
              premières choses qu'un particulier voyait sur son plan — et les
              deux lui parlaient une langue qu'il ne parle pas. Sans le mode,
              la rangée garde l'étage et la bascule 2D/3D, rien d'autre.
            */}
            {/*
              LES TRAVAUX, À LA PLACE DU PRIX ET DU CONTRÔLE — pour qui n'a
              pas le mode Électricité. La place est libre, et c'est la
              question que se pose un particulier : combien de peinture,
              de sol, de plinthes.
            */}
            {/*
              PLUS DE « LISTE D'ACHATS » ICI — revue des « découvreurs » : la
              rangée du haut alignait quatre pastilles, dont deux appels
              (la liste, la visite) qui se disputaient le regard. La liste
              reste à portée : dans le menu du plan et dans « Décorer ».
            */}
            {modeElec && (
              <>
              {/*
                LE PRIX N'APPARAÎT QU'AVEC CE QUI COÛTE — relevé du patron :
                « n'affiche le bouton du devis qu'à partir d'un élément coûtant
                placé, à côté du bouton des normes ». Un bouton « — » devant un
                plan vide invitait à ouvrir une page qui n'avait rien à dire ;
                il paraît maintenant avec le premier appareil chiffré, contre
                le contrôle, et c'est son arrivée qui dit « ça a un prix ».
              */}
              {totalDevis !== null && totalDevis > 0 && (
              <DevisPastille
                total={totalDevis}
                /* On a TOUCHÉ le prix : le devis ira voir si les tarifs ont
                   bougé, sans attendre sa règle d'un jour — voir `forcerTarifs`
                   dans le magasin. */
                onPress={() => {
                  // Le total se voit gratuitement ; le devis détaillé, aux
                  // prix du magasin, est Pro — l'offre s'ouvre à sa place.
                  if (!useAccountStore.getState().pro) {
                    useAccountStore.getState().ouvrirSurprise();
                    return;
                  }
                  useScanStore.getState().demanderLesTarifs();
                  setScreen('devis');
                }}
              />
              )}
              <ControlePastille
                alertes={alertes}
                aPrevoir={aPrevoir}
                /* Un plan sans le moindre appareil n'est pas une installation
                   non conforme : c'est une installation qui n'a pas commencé,
                   et le verdict attend le premier socle.

                   MAIS un défaut de RELEVÉ, lui, est vrai avant la pose —
                   relevé du patron : la pastille restait grise devant sept
                   baies cadrées sous leur tablier. Il allume la pastille tout
                   seul. */
                commence={
                  fixtures.length > 0 || ceiling.length > 0 || alertesDePlan > 0
                }
                onPress={() => setChecking(true)}
              />
              </>
            )}
            {/*
              LE CONTRÔLE DU PLAN, AUSSI POUR LE PARTICULIER — relevé du
              patron, point 1 de la réflexion « grand public » : un contour
              ouvert, des murs en double, une hauteur aberrante ne se
              disaient que par la pastille du contrôle électrique. Elle
              paraît ici dès qu'un défaut de RELEVÉ est à corriger, et se tait
              sinon : un plan juste n'a pas à porter un bouclier.
            */}
            {!modeElec && alertesDePlan > 0 && (
              <ControlePastille releve alertes={alertesDePlan} onPress={() => setChecking(true)} />
            )}
            {/*
              EXPLORER — ENTRER DANS LA PIÈCE.

              Relevé du patron : « un vrai mode où l'on rentre dans la pièce
              créée ». Il vit dans cette rangée, à côté de la bascule 2D/3D,
              parce qu'il est un troisième regard sur le même relevé — et
              qu'ici, il se voit dans les deux vues dès qu'un plan s'ouvre.
              Pas de murs, rien où marcher : la pastille se tait.
            */}
            {/*
              MESURER — la règle libre, sur le plan seulement : c'est là
              qu'on vise un point au centimètre.
            */}
            {walls.length > 0 && tab === '2d' && (
              <TouchableOpacity
                style={[styles.vuePastille, styles.pastilleIcone, mesurant && { backgroundColor: teinte.blue }]}
                hitSlop={HIT_PASTILLE}
                accessibilityLabel="Mesurer"
                accessibilityHint="Mesurer entre deux points du plan"
                accessibilityState={{ selected: mesurant }}
                onPress={() => {
                  haptic('leger');
                  sortirLaRegle(!mesurant);
                }}>
                {/*
                  SON ICÔNE À ELLE — revue experte « Édition 2D » : elle
                  portait la règle de « Dimensions » (le calque des cotes, en
                  bas), et l'on voyait deux règles bleues à l'écran pour deux
                  fonctions. L'outil prend la règle au crayon du jeu commun.
                  Toujours sans mot : la rangée tient dans un téléphone
                  (`pointsacorriger.test.tsx`).
                */}
                <Svg width={18} height={18} viewBox="0 0 24 24">
                  <Trace d={SOLAIRES.cotes3d} fill={mesurant ? '#FFFFFF' : teinte.blue} fillRule="evenodd" />
                </Svg>
              </TouchableOpacity>
            )}
            {/*
              « VISITE » N'EST PLUS EN BLEU PLEIN — revue des « découvreurs » :
              c'est un regard de plus sur le plan, pas l'action de l'écran.
              Elle prend le style de ses voisines : une pastille blanche,
              l'icône en bleu.
            */}
            {walls.length > 0 && (
              <TouchableOpacity
                style={[styles.vuePastille, explorerIcone && styles.pastilleIcone]}
                hitSlop={HIT_PASTILLE}
                accessibilityLabel="Explorer"
                accessibilityHint="Entrer dans la pièce et s’y promener"
                accessibilityShowsLargeContentViewer
                accessibilityLargeContentTitle="Explorer"
                onPress={() => {
                  haptic('leger');
                  setExplorant(true);
                }}>
                <Svg width={16} height={16} viewBox="0 0 24 24">
                  <Trace d={SOLAIRES.marcher} fill={teinte.blue} fillRule="evenodd" />
                </Svg>
                {!explorerIcone && (
                  <Text style={styles.vuePastilleTexte} maxFontSizeMultiplier={PLAFOND_BARRE}>
                    {explorerCourt ? 'Visite' : 'Explorer'}
                  </Text>
                )}
              </TouchableOpacity>
            )}
            {/*
              CHEZ SOI, EN RÉALITÉ AUGMENTÉE — la maquette telle qu'elle est à
              l'écran, posée sur la table du client (voir
              `ui/realiteAugmentee`). En 3D seulement : c'est elle qu'on emporte.

              « SUR LA TABLE », PLUS « RA » — relevé « rénovation » : le sigle ne
              disait rien à personne. Le mot dit le geste : la maquette posée
              sur la table, à travers la caméra.
            */}
            {walls.length > 0 && tab === '3d' && (
              <TouchableOpacity
                style={[styles.vuePastille, rangeeEnIcones && styles.pastilleIcone]}
                hitSlop={HIT_PASTILLE}
                accessibilityLabel="Réalité augmentée"
                accessibilityHint="Poser la maquette chez soi, à travers la caméra"
                accessibilityShowsLargeContentViewer
                accessibilityLargeContentTitle="Sur la table"
                onPress={() => voirChezSoi()}>
                <Svg width={16} height={16} viewBox="0 0 24 24">
                  <Trace d={SOLAIRES.model} fill={teinte.blue} fillRule="evenodd" />
                </Svg>
                {!rangeeEnIcones && (
                  <Text style={styles.vuePastilleTexte} maxFontSizeMultiplier={PLAFOND_BARRE}>
                    Sur la table
                  </Text>
                )}
              </TouchableOpacity>
            )}
            {/*
              RECADRER — le plan droit et entier, d'un appui. Elle ne paraît
              que quand le plan a été déplacé, zoomé ou tourné (voir
              `onRecadreur`) : un plan déjà cadré n'a rien à recadrer.
            */}
            {walls.length > 0 && tab === '2d' && (
              <PastilleRecadrer style={[styles.vuePastille, styles.pastilleIcone]} teinte={teinte.blue} />
            )}
            {/*
              LA MÊME, POUR LA MAQUETTE — elle reste là : recentrer, puis
              basculer entre vue de dessus et perspective (voir
              `changerVueMaquette`). Son mot dit le geste qu'elle va faire.
            */}
            {walls.length > 0 && tab === '3d' && !capturing && (() => {
              const geste = gesteDeVue(view3d);
              const mot = libelleDuGeste(geste);
              return (
                <TouchableOpacity
                  testID="pastille-vue-maquette"
                  style={[styles.vuePastille, rangeeEnIcones && styles.pastilleIcone]}
                  hitSlop={HIT_PASTILLE}
                  accessibilityRole="button"
                  accessibilityLabel={mot.court}
                  accessibilityHint={mot.aide}
                  accessibilityShowsLargeContentViewer
                  accessibilityLargeContentTitle={mot.court}
                  onPress={changerVueMaquette}>
                  <Svg width={16} height={16} viewBox="0 0 24 24">
                    <Trace
                      d={geste === 'recentrer' ? SOLAIRES.centrer : geste === 'dessus' ? SOLAIRES.square : SOLAIRES.model}
                      fill={teinte.blue}
                      fillRule="evenodd"
                    />
                  </Svg>
                  {!rangeeEnIcones && (
                    <Text style={styles.vuePastilleTexte} maxFontSizeMultiplier={PLAFOND_BARRE}>
                      {mot.court}
                    </Text>
                  )}
                </TouchableOpacity>
              );
            })()}
            {/*
              LE MOT AFFICHÉ EST DANS LE LIBELLÉ — revue d'accessibilité :
              la pastille montre « 2D » et s'appelait « Passer en 3D » ;
              avec la Commande vocale, « Toucher 2D » ne la trouvait pas.
            */}
            <TouchableOpacity
              style={styles.vuePastille}
              hitSlop={HIT_PASTILLE}
              accessibilityRole="button"
              accessibilityLabel={vue === '2d' ? '2D, passer en 3D' : '3D, passer en 2D'}
              accessibilityShowsLargeContentViewer
              accessibilityLargeContentTitle={vue === '2d' ? '2D' : '3D'}
              onPress={basculerVue}>
              <Text style={styles.vuePastilleTexte} maxFontSizeMultiplier={PLAFOND_BARRE}>
                {vue === '2d' ? '2D' : '3D'}
              </Text>
              {!rangeeEnIcones && <ChevronsUpDown size={15} color={teinte.inkFaint} strokeWidth={2.4} />}
            </TouchableOpacity>
          </View>
        )}

        {/*
          LES NIVEAUX EN ONGLETS — revue des « découvreurs » : l'étage se
          choisissait par une pastille « R+1 ⌃⌄ » perdue au bout de la rangée
          du haut ; personne ne voyait qu'il y avait un autre niveau, ni
          comment y aller. Dès deux niveaux, des onglets nommés en clair
          (« RDC | 1er étage ») se posent sous la rangée, du plus bas au plus
          haut, comme on monte l'escalier. Un appui change de niveau ; un
          appui sur l'onglet affiché ouvre ses réglages (recaler, retirer,
          scanner un étage de plus).

          Un appartement de plain-pied n'a pas d'onglets : un sélecteur qui
          n'aurait jamais qu'un choix. Le geste d'AJOUT vit dans le menu du
          plan — on ne part pas scanner un étage par mégarde.
        */}
        {!capturing && niveaux.length > 1 && (
          <View ref={ongletsDuHaut} onLayout={ancrerLesAstuces} style={styles.ongletsNiveaux} accessibilityRole="tablist">
            {[...niveaux].sort((x, y) => x - y).map((n) => {
              const actif = n === niveauCourant;
              return (
                <TouchableOpacity
                  key={n}
                  style={[styles.ongletNiveau, actif && styles.ongletNiveauActif]}
                  hitSlop={{ top: 5, bottom: 5 }}
                  accessibilityRole="tab"
                  accessibilityLabel={nomDuNiveau(n)}
                  accessibilityState={{ selected: actif }}
                  accessibilityHint={actif ? 'Réglages de ce niveau' : undefined}
                  onPress={() => {
                    haptic('leger');
                    if (actif) {
                      setMenu(menuDesEtages());
                      return;
                    }
                    useScanStore.getState().allerAuNiveau(n);
                  }}>
                  <Text
                    style={[styles.ongletNiveauTexte, actif && styles.ongletNiveauTexteActif]}
                    numberOfLines={1}>
                    {nomCourtDuNiveau(n)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Les ACTIONS tiennent leur propre colonne, contre le bord droit :
            elles ne défilent pas avec les calques et ne se confondent pas
            avec eux. « Édition » occupe le bas de la pile — c'est le bouton
            qu'on cherche le plus souvent, et c'est lui qui commande le
            contenu de la rangée. */}
        {vue === '2d' && !capturing && (
          <View
            /*
              LA PILE RESTE EN BAS, CONTRE « ÉDITION ».

              Elle a été ancrée en haut le temps d'une version, pour que
              « Enregistrer » ne descende plus quand le trop-plein de calques
              s'empile au-dessus. C'était la mauvaise réponse à la bonne
              question : la colonne de droite appartient au pouce, et la
              déraciner du bas éloignait tout le reste avec elle.

              Ce qui compte, c'est l'ORDRE : « Enregistrer » en tête, le
              retour en arrière juste dessous.
            */
            accessibilityLabel="Actions du plan"
            onLayout={(e) => {
              setHActions(e.nativeEvent.layout.height);
              setWActions(e.nativeEvent.layout.width);
            }}
            /* Elles ne touchent plus le pied : le trop-plein de la rangée
               s'intercale entre elles et « Édition ». */
            style={[styles.editAnchor, { bottom: etageCommandes }]}>
            {/* Revenir en arrière ne défile pas avec les calques : c'est le
                geste qu'on cherche dans l'urgence, et il se tient dans la
                colonne, juste au-dessus de l'édition. */}
            {/* Modifications non enregistrées : la sauvegarde se tient AVEC
                les autres commandes, à gauche de l'édition. Elle flottait
                seule en bas à droite du plan, loin du seul endroit qu'on
                regarde quand on modifie — et elle forçait la barre de cotes
                à se raccourcir pour lui laisser la place. */}
            {/* Le contrôle de conformité a quitté cette colonne pour la
                rangée du sélecteur de vue : un verdict se consulte d'un
                coup d'œil, il ne fait pas la queue avec les outils. */}
            <SidePill visible={editMode && canUndo} index={0}>
              {/* « Annuler » dit ce qu'il vient de défaire : voir `direLeRetour`. */}
              <ToolPill icon="undo" label="Annuler" active={false} onPress={() => {
                  undo();
                  direLeRetour('annule', cleDuDernierRetour());
                }} />
            </SidePill>
            {/*
              « REFAIRE » NE PARAÎT QU'APRÈS UNE ANNULATION.

              L'application savait revenir en arrière, jamais repartir en
              avant : on annulait d'un geste de trop et le travail était
              perdu pour de bon. Le bouton dont le rôle est de rattraper les
              erreurs en créait une qu'il ne savait pas rattraper.

              Il reste caché tant qu'il n'y a rien à refaire — une colonne
              de trois boutons dont un ne sert jamais, c'est un bouton qu'on
              apprend à ignorer, et les deux autres avec lui.
            */}
            <SidePill visible={editMode && canRedo} index={2}>
              <ToolPill
                icon="redo"
                label="Refaire"
                active={false}
                onPress={() => {
                  redo();
                  direLeRetour('retabli', cleDuDernierRetour());
                }}
              />
            </SidePill>
          </View>
        )}

        {/* « Édition » commande le contenu de la rangée : il ferme la pile,
            là où le pouce tombe, et ne bouge jamais. Il a QUITTÉ la colonne
            des commandes pour son propre ancrage : celles-ci montent
            au-dessus du trop-plein de la rangée, lui reste au pied. */}
        {vue === '2d' && !capturing && (
          <View style={[styles.editAnchor, { bottom: ligneOutils }]}>
            <ToolPill
              icon="edit"
              label="Édition"
              active={editMode}
              halo
              onPress={toggleEdit}
            />
          </View>
        )}

        {/* Côtes du meuble sélectionné, en surimpression */}
        {/*
          LE BANDEAU DU MEUBLE vit dans son propre fichier, lui aussi — et
          il a perdu ses champs de saisie au passage.

          Largeur et profondeur se tapaient dans deux champs posés au bas
          de l'écran, c'est-à-dire là où le clavier vient se mettre : on
          tapait à l'aveugle, sans voir ni le champ ni le meuble. Ce sont
          maintenant deux pastilles qu'on touche, comme au plafond, et la
          feuille de saisie monte AVEC le clavier.
        */}
        {/*
          CE QUI COMPTE SE DIT DÈS QUE LE MEUBLE EST CHOISI — correctif de
          l'audit : « ne passe pas » et « caler » n'apparaissaient qu'après
          « Cotes du meuble ». La barre entière reste à la demande (elle
          couvrait le plan) ; ces deux mots-là, non.
        */}
        {vue === '2d' && selectedObject && showFurniture && !capturing && !objDims && (
          /* Les puces suivent le meuble tenu, image par image : voir `verdictsDe`. */
          <SuitLeDoigt
            objet={selectedObject}
            render={(enMain) => {
              const v = verdictsDe(enMain);
              const verdict = v.passage;
              // « Rentre ✓ » ne se dit plus — demande du patron : « enlève le
              // “rentre” lors de la sélection d'un meuble ». Seul le dépassement
              // s'affiche, comme le « ne passe pas ».
              const depasse = v.dansLaPiece && !v.dansLaPiece.dedans ? v.dansLaPiece : null;
              if (!((verdict && !verdict.ok && !objDims) || v.calage || depasse)) return null;
              return (
                <View style={[styles.pucesDuMeuble, { bottom: etageCommandes }]} pointerEvents="box-none">
                  {/* Il dépasse de la pièce : la première alerte. */}
                  {depasse ? (
                    <View
                      accessibilityRole="text"
                      accessibilityLabel={`Dépasse de ${Math.round(depasse.depasse * 100)} cm`}
                      style={[styles.puceDuMeuble, { borderColor: teinte.danger }]}>
                      <Text style={styles.puceDuMeubleTexte} numberOfLines={1}>
                        {`Dépasse de ${Math.round(depasse.depasse * 100)} cm`}
                      </Text>
                    </View>
                  ) : null}
                  {verdict && !verdict.ok ? (
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={verdict.court}
                      style={[styles.puceDuMeuble, { borderColor: teinte.amber }]}
                      onPress={() => alerte('Il ne passe pas', verdict.detail)}>
                      <Text style={styles.puceDuMeubleTexte} numberOfLines={1}>
                        {verdict.court}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  {v.calage ? (
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="Caler le meuble dans sa niche"
                      style={[styles.puceDuMeuble, { borderColor: teinte.blue }]}
                      onPress={() => calerMeuble(selectedObject.id)}>
                      <Text style={styles.puceDuMeubleTexte} numberOfLines={1}>
                        Caler dans sa niche
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              );
            }}
          />
        )}
        {vue === '2d' && selectedObject && showFurniture && objDims && !capturing && (
          /* La barre suit le meuble tenu — ses cotes pendant qu'on l'étire :
             voir `verdictsDe`. */
          <SuitLeDoigt
            key={selectedObject.id}
            objet={selectedObject}
            render={(enMain) => {
              const enVol = verdictsDe(enMain);
              const verdict = enVol.passage;
              return (
                <ObjectBar
                  object={enMain}
                  sol={solDesMurs(walls)}
                  onCaler={enVol.calage ? () => calerMeuble(selectedObject.id) : undefined}
                  styles={stylesBarres}
                  palette={teinte}
                  onPrompt={setPrompt}
                  onResize={(w, d) => {
                    resizeObject(selectedObject.id, w, d);
                    setDraftObject(null);
                  }}
                  onHeight={(h, base) => {
                    setObjectHeight(selectedObject.id, h, base);
                    setDraftObject(null);
                  }}
                  onRotate={() => rotateObject(selectedObject.id)}
                  onMeridienne={(() => {
                    const cote = meridienneDe(selectedObject);
                    if (!cote) return undefined;
                    return {
                      cote,
                      basculer: () => {
                        useScanStore.getState().setMeridienne(selectedObject.id, cote === 'droite' ? 'gauche' : 'droite');
                        haptic('succes');
                      },
                    };
                  })()}
                  onCancel={() => retirerLeMeuble(selectedObject.id, cancelObject)}
                  onVerrou={(v) => {
                    useScanStore.getState().verrouillerMeuble(selectedObject.id, v);
                    setDraftObject(null);
                    haptic(v ? 'succes' : 'leger');
                  }}
                  onRecoller={
                    estUnCaisson(selectedObject)
                      ? () => {
                          // Les murs de SA pièce, nommés par où ils regardent à l'écran.
                          const part = parts.find((p2) => p2.roomId === selectedObject.roomId);
                          const murs = (part?.walls ?? []).filter((w) => w.type === 'wall' && segLength(w) >= 0.3);
                          if (!part || murs.length === 0) {
                            alerte('Aucun autre mur', 'Ce caisson n’a pas de pièce fermée autour de lui.');
                            return;
                          }
                          const cs = Math.cos(vuePlanRef.current.rot);
                          const sn = Math.sin(vuePlanRef.current.rot);
                          const ou = (w: (typeof murs)[number]) => {
                            const dx = (w.a.x + w.b.x) / 2 - part.labelAt.x;
                            const dz = (w.a.z + w.b.z) / 2 - part.labelAt.z;
                            const sx = dx * cs - dz * sn;
                            const sy = dx * sn + dz * cs;
                            return Math.abs(sx) >= Math.abs(sy) ? (sx > 0 ? 'à droite' : 'à gauche') : sy > 0 ? 'en bas' : 'en haut';
                          };
                          setMenu({
                            title: 'Contre quel mur ?',
                            subtitle: 'Le caisson s’y recolle de nu à nu, avec sa profondeur et sa retombée.',
                            actions: murs.map((w) => ({
                              label: `Mur ${ou(w)} · ${segLength(w).toFixed(2).replace('.', ',')} m`,
                              onPress: () => {
                                if (useScanStore.getState().recollerCaisson(selectedObject.id, w.id)) haptic('succes');
                                else alerte('Pas contre ce mur', 'Il ne borde pas la pièce du caisson.');
                              },
                            })),
                          });
                        }
                      : undefined
                  }
                  onSelectionMultiple={() => {
                    setMeublesChoisis([selectedObject.id]);
                    setSelectedObjectId(null);
                    setDraftObject(null);
                    haptic('leger');
                  }}
                  passage={verdict}
                  teinte={selectedObject.teinte ?? null}
                  onTeinte={() => setMeubleATeinter(selectedObject.id)}
                  bloque={(() => {
                    const porte = [...bloquages].find(([, ids]) => ids.includes(selectedObject.id))?.[0];
                    const o = porte ? openings.find((x) => x.id === porte) : undefined;
                    return o ? `Gêne ${nomDeLaPorte(o, rooms, parts)}` : null;
                  })()}
                  onPassage={() =>
                    verdict &&
                    alerte(verdict.ok ? 'Il passe' : 'Il ne passe pas', verdict.detail)
                  }
                  onRemplacer={() => {
                    setRemplacant(selectedObject.id);
                    setQuete('');
                    setCatalogue(true);
                  }}
                  onDupliquer={() => {
                    const copie = useScanStore.getState().dupliquerMeuble(selectedObject.id);
                    if (!copie) return;
                    setSelectedObjectId(copie);
                    haptic('succes');
                  }}
                  onPlacer={() => {
                    /*
                      PLACER AU CENTIMÈTRE — « le lit à quarante centimètres du
                      mur ». Les quatre bords du meuble, chacun avec son écart au
                      nu du mur d'en face, nommés par où ils regardent À L'ÉCRAN :
                      le plan peut être tourné, et « à gauche » doit vouloir dire
                      la gauche qu'on voit.
                    */
                    const obj = selectedObject;
                    const t0 = obj.transform;
                    const centre = { x: t0[12], z: t0[14] };
                    const box = {
                      width: obj.baseWidth ?? obj.width,
                      depth: obj.baseDepth ?? obj.depth,
                      yaw: Math.atan2(t0[2], t0[0]),
                    };
                    const murs = parts.find((p2) => p2.roomId === obj.roomId)?.walls ?? walls;
                    const cs = Math.cos(vuePlanRef.current.rot);
                    const sn = Math.sin(vuePlanRef.current.rot);
                    const cote = (d: { x: number; z: number }) => {
                      const sx = d.x * cs - d.z * sn;
                      const sy = d.x * sn + d.z * cs;
                      return Math.abs(sx) >= Math.abs(sy)
                        ? sx > 0 ? 'À droite' : 'À gauche'
                        : sy > 0 ? 'En bas' : 'En haut';
                    };
                    // Les autres meubles du niveau : on cote jusqu'à eux, pas à travers (revue « Théo »).
                    const voisins = objects
                      .filter((o) => o.id !== obj.id)
                      .map((o) => ({
                        centre: { x: o.transform[12], z: o.transform[14] },
                        width: o.baseWidth ?? o.width,
                        depth: o.baseDepth ?? o.depth,
                        yaw: Math.atan2(o.transform[2], o.transform[0]),
                        nom: nomDuMeuble(o).toLowerCase(),
                      }));
                    const ecarts = ecartsAuxMurs(centre, box, murs, voisins).filter((e) => e.ecart !== null);
                    if (ecarts.length === 0) {
                      alerte('Aucun mur en face', 'Ce meuble ne regarde aucun mur : il se place au doigt ou aux flèches.');
                      return;
                    }
                    // Un meuble qui mord déjà dans son voisin s'affiche à 0, pas à −28 cm.
                    const cm = (e: { ecart: number | null }) => Math.max(0, Math.round((e.ecart ?? 0) * 100));
                    setMenu({
                      title: 'Placer le meuble',
                      subtitle: 'Choisissez un côté, puis tapez sa distance au mur ou au meuble d’en face.',
                      actions: ecarts.map((e) => ({
                        label: `${cote(e.dir)} · ${cm(e)} cm ${e.vers ? `(${e.vers})` : 'du mur'}`,
                        icon: 'regle' as const,
                        onPress: () =>
                          setPrompt({
                            title: `${cote(e.dir)} : distance ${e.vers ? `au meuble (${e.vers})` : 'au mur'}`,
                            subtitle: e.vers
                              ? 'Du bord du meuble au meuble d’en face. Zéro : contre lui.'
                              : 'Du bord du meuble au nu du mur. Zéro : contre le mur.',
                            value: String(cm(e)),
                            unit: 'cm',
                            numeric: true,
                            okLabel: 'Placer',
                            onSubmit: (t) => {
                              const v = lireCote(t);
                              if (v === null) return;
                              const p2 = centrePourEcart(centre, e, v);
                              if (!p2) return;
                              useScanStore.getState().setObjectCenter(obj.id, p2.x, p2.z, true);
                              setDraftObject(null);
                              haptic('succes');
                            },
                          }),
                      })),
                    });
                  }}
                  onNudge={(dx, dy) => {
                    /*
                      UN CENTIMÈTRE DANS L'AXE DE L'ÉCRAN.

                      Le plan peut avoir été tourné : « vers le haut » ne veut rien
                      dire dans le repère du scan. On ramène donc la flèche de
                      l'écran vers le monde en défaisant la rotation du plan — sans
                      quoi le meuble part de travers, et l'on ne comprend pas
                      pourquoi.
                    */
                    const c = Math.cos(-vuePlanRef.current.rot);
                    const s = Math.sin(-vuePlanRef.current.rot);
                    const PAS = 0.01;
                    const mx = (dx * c - dy * s) * PAS;
                    const mz = (dx * s + dy * c) * PAS;
                    const t0 = selectedObject.transform;
                    /*
                      LA FLÈCHE RANGE, COMME LE DOIGT — relevé du patron : « oui
                      comme le doigt pour les flèches ».

                      Elle a d'abord eu un aimant, qu'on lui a retiré parce qu'il
                      reprenait chaque pas à peine posé : contre un mur, la flèche
                      paraissait morte. Puis elle a gardé, seule, le rabotage et
                      le quart de tour automatiques — une commode de 1,40 m
                      poussée dans une alcôve de 1,20 en ressortait à 1,04, cotes
                      changées sans qu'on demande rien. Ils partent à leur tour :
                      le mur arrête, il ne retaille pas.
                    */
                    useScanStore
                      .getState()
                      .setObjectCenter(
                        selectedObject.id,
                        t0[12] + mx,
                        t0[14] + mz,
                      );
                  }}
                />
              );
            }}
          />
        )}

        {vue === '2d' && trace && !capturing && (
          <TraceMursBar
            coins={trace.coins.length}
            aimant={trace.aimant}
            epaisseur={trace.epaisseur}
            styles={stylesBarres}
            palette={teinte}
            onCote={taperUneCote}
            onAnnulerCoin={() =>
              setTrace((t) => (t ? { ...t, coins: t.coins.slice(0, -1), accroches: t.accroches.slice(0, -1) } : t))
            }
            onFermer={() => {
              if (poserLeTraceCourant(true)) setTrace((t) => (t ? { ...t, coins: [], accroches: [] } : t));
            }}
            onTerminer={terminerLeTrace}
            onAimant={() => setTrace((t) => (t ? { ...t, aimant: !t.aimant } : t))}
            onEpaisseur={() =>
              setMenu({
                title: 'Épaisseur des murs à venir',
                subtitle: 'Les coins posés sont les coins intérieurs de la pièce : les murs s’épaississent vers l’extérieur.',
                actions: EPAISSEURS.map((e) => ({
                  label: motDEpaisseur(e.m),
                  onPress: () => setTrace((t) => (t ? { ...t, epaisseur: e.m } : t)),
                })),
              })
            }
          />
        )}

        {vue === '2d' && editMode && meublesChoisis && meublesChoisis.length > 0 && !capturing && (
          <SelectionMeublesBar
            ids={meublesChoisis}
            styles={stylesBarres}
            palette={teinte}
            verrouilles={objects.filter((o) => meublesChoisis.includes(o.id) && estVerrouille(o)).length}
            onMenu={setMenu}
            onAligner={(mode) => {
              useScanStore.getState().alignerMeubles(meublesChoisis, mode, vuePlanRef.current.rot);
              haptic('succes');
            }}
            onRepartir={(axe) => {
              useScanStore.getState().repartirMeubles(meublesChoisis, axe, vuePlanRef.current.rot);
              haptic('succes');
            }}
            onNudge={(dx, dy) => {
              // Un centimètre dans l'axe de l'écran, comme les flèches d'un meuble seul.
              const c = Math.cos(-vuePlanRef.current.rot);
              const s = Math.sin(-vuePlanRef.current.rot);
              const PAS = 0.01;
              useScanStore
                .getState()
                .deplacerMeubles(meublesChoisis, (dx * c - dy * s) * PAS, (dx * s + dy * c) * PAS, { ranger: true });
            }}
            onRetirer={() =>
              alerte(
                `Retirer ${pluriel(meublesChoisis.length, 'meuble')} ?`,
                'Un seul « Annuler » les rendra tous.',
                [
                  { label: 'Garder' },
                  {
                    label: 'Retirer',
                    danger: true,
                    onPress: () => {
                      useScanStore.getState().retirerLesMeubles(meublesChoisis);
                      setMeublesChoisis(null);
                      haptic('succes');
                    },
                  },
                ],
              )
            }
            onTerminer={() => setMeublesChoisis(null)}
          />
        )}

        {/*
          LE BANDEAU DU PLAFOND vit dans son propre fichier.

          Cent quarante lignes de réglage — deux distances aux murs, une
          feuille de saisie, quatre boutons — dans un écran qui en comptait
          déjà trois mille quatre cents. Il ne dépend que de ce qu'on lui
          passe, et le banc d'essai des bandeaux le surveille.
        */}
        {vue === '2d' && selCeiling && !capturing && (() => {
          const cl = ceiling.find((x) => x.id === selCeiling);
          if (!cl) return null;
          const part = parts.find((p2) => p2.roomId === cl.roomId);
          return (
            <CeilingBar
              key={cl.id}
              fixture={cl}
              walls={part?.walls ?? walls}
              trame={trame}
              /* Le point où le plan écrit le nom de la pièce : le pôle
                 intérieur de son contour. Le bouton « Centrer » y pose
                 l'appareil — même milieu pour le mot et pour la lampe. */
              /* Un ruban court le long des murs : « Centrer » l'envoyait
                 hors de la pièce (revue « Bernard »). */
              centre={cl.trace ? null : part?.labelAt ?? null}
              styles={stylesBarres}
              palette={teinte}
              onMove={(at) => moveCeiling(cl.id, at)}
              onPrompt={setPrompt}
              onLink={
                CEILINGS[cl.kind].commandable
                  ? () => {
                      seulGeste('lien');
                      setPendingLink([cl.id]);
                    }
                  : undefined
              }
              /*
                LIER CE SPOT, OU L'EN SORTIR.

                Relevé du patron : « on doit pouvoir lier des spots entre eux
                pour la logique de pontage, et délier un spot sur une ligne ».
                Le bouton n'apparaît que s'il y a de quoi lier — un autre
                point lumineux de la MÊME PIÈCE : ailleurs, il n'y a rien à
                ponter, et une gaine ne traverse pas une cloison pour
                rejoindre un spot d'à côté.

                Lier rattache ce spot au voisin le plus proche : c'est celui
                qu'on voulait, et c'est aussi celui vers lequel la gaine
                partira.
              */
              onRetrait={
                cl.trace && cl.ferme && cl.retrait !== undefined && part?.surface
                  ? {
                      actuel: cl.retrait,
                      changer: (m) => {
                        const surface = part.surface!;
                        const contour = surface.nu ?? surface.pts;
                        const trace = rubanPeripherique(contour, m);
                        if (!trace) {
                          alerte('Pas la place', 'La pièce est trop petite pour ce retrait : essayez plus près des murs.');
                          return;
                        }
                        useScanStore.getState().retracerRuban(cl.id, trace, m);
                        haptic('succes');
                      },
                    }
                  : undefined
              }
              onPonter={(() => {
                if (!CEILINGS[cl.kind].commandable || cl.trace) return undefined;
                const voisins = ceiling.filter(
                  (x) =>
                    x.id !== cl.id &&
                    x.roomId === cl.roomId &&
                    CEILINGS[x.kind].commandable,
                );
                if (voisins.length === 0) return undefined;
                if (cl.row) {
                  return { lie: true, faire: () => delierPlafond(cl.id) };
                }
                const proche = voisins.reduce((a, b) =>
                  Math.hypot(a.at.x - cl.at.x, a.at.z - cl.at.z) <=
                  Math.hypot(b.at.x - cl.at.x, b.at.z - cl.at.z)
                    ? a
                    : b,
                );
                return {
                  lie: false,
                  faire: () => lierPlafond(cl.id, proche.id),
                };
              })()}
              onRemove={() => {
                removeCeiling(cl.id);
                setSelCeiling(null);
              }}
              onDone={() => setSelCeiling(null)}
            />
          );
        })()}

        {/*
          LE BANDEAU DE LA NOTE TENUE EN MAIN.

          La pastille du plan n'en montre que le début — une phrase entière
          étalée sur le dessin masque la maçonnerie qu'on est venu voir. Le
          bandeau, lui, a la place : il DIT LA NOTE EN ENTIER, et c'est là
          qu'on la corrige ou qu'on la retire. Sans lui, une faute de frappe
          serait définitive.
        */}
        {vue === '2d' && selNote && !capturing && (() => {
          const note = notes.find((n) => n.id === selNote);
          if (!note) return null;
          return (
            <StripBar
              key={note.id}
              styles={stylesBarres}
            onFermer={fermerLaCarte}
              icone={SOLAIRES.note}
              strong="Note"
              /*
                LA LIGNE DU HAUT PORTE L'INSTRUCTION.

                Le mot sous une pastille ne peut pas dire une phrase : à
                quarante-quatre points, « Touchez le plan » se coupe. C'est
                donc ici que le bandeau dit ce qu'il attend — là où il y a
                la place, et là où l'œil va déjà lire la note.
              */
              note={
                noteADeplacer === note.id
                  ? 'Touchez le plan pour la reposer.'
                  : note.text
              }
              /*
                TROIS GESTES, TROIS PASTILLES RONDES — relevé du patron :
                « le bloc qui s'affiche pour le clic sur une note est trop
                imposant et mal fait (bouton supprimer surélevé) ».

                Deux boutons-phrases et une icône nue : deux hauteurs dans
                la même rangée, et un bandeau large de deux phrases qui
                passait sous la colonne de droite. Les trois prennent la
                forme de ceux du plafond — une pastille, le mot dessous.
              */
              actions={[
                {
                  label: 'Corriger',
                  icone: SOLAIRES.crayon,
                  sansMot: true,
                  onPress: () =>
                    setPrompt({
                      title: 'Note sur le plan',
                      value: note.text,
                      okLabel: 'Écrire',
                      // Vider le champ retire la note : c'est la règle du
                      // magasin, et elle évite un second bouton qui dirait
                      // la même chose.
                      onSubmit: (t) => {
                        editNote(note.id, t);
                        if (!t.trim()) setSelNote(null);
                      },
                    }),
                },
                {
                  // « Déplacer » et non un glisser : la pastille est
                  // petite, et un doigt posé dessus sur un plan chargé
                  // attrape aussi bien le mur qui passe dessous. On
                  // redésigne le point, comme à la pose.
                  label: 'Déplacer',
                  icone: SOLAIRES.points,
                  sansMot: true,
                  ghost: noteADeplacer === note.id,
                  onPress: () => {
                    seulGeste('note');
                    // Les deux gestes de note s'excluent : écrire un mot
                    // neuf et reposer celui qu'on tient visent le même
                    // appui sur le plan.
                    setPendingNote(false);
                    setNoteADeplacer((v) => (v === note.id ? null : note.id));
                  },
                },
                {
                  label: 'Retirer',
                  /* LA POUBELLE, comme sous un spot et sous un meuble —
                     relevé du patron : « la poubelle partout où il y a la
                     poubelle ». Une croix dans un cercle servait ici, au
                     même geste, dans la même rangée. Et en ROUGE, comme
                     partout ailleurs : une même conséquence, une même
                     couleur. */
                  icone: SOLAIRES.supprimer,
                  danger: true,
                  sansMot: true,
                  onPress: () => {
                    removeNote(note.id);
                    setSelNote(null);
                  },
                },
              ]}
            />
          );
        })()}

        {/*
          LE BANDEAU DE LA LIGNE DE SPOTS.

          Une ligne se règle par ce qu'elle EST — un nombre de spots et un
          sens — pas par la position de chacun. Le sens se choisit ici,
          après la pose, en voyant le résultat : « sur la longueur » pour un
          séjour, « sur la largeur » pour une cuisine éclairée en travers.
          Poser d'abord, régler ensuite — personne ne sait répondre à la
          question avant d'avoir vu la ligne sur le plan.
        */}
        {vue === '2d' && selRow && !capturing && (() => {
          const ligne = ceiling.filter((x) => x.row === selRow);
          if (ligne.length === 0) return null;
          const part = parts.find((p2) => p2.roomId === ligne[0].roomId);
          const axe = ligne[0].axe ?? 'longueur';
          /** Retend la ligne sur l'autre axe, sans changer son nombre. */
          const tendre = (vers: SpotAxis) => {
            const pts = spreadPoints(
              part?.surface?.pts ?? [],
              ligne.length,
              trame,
              vers,
            );
            if (pts.length === 0) return;
            setCeilingRow(selRow, pts, vers);
            haptic('succes');
          };
          return (
            <StripBar
              key={selRow}
              styles={stylesBarres}
            onFermer={fermerLaCarte}
              icone={SOLAIRES.plafond}
              strong={`${ligne.length} spots`}
              note={
                `${rooms.find((r) => r.id === ligne[0].roomId)?.name ?? 'Pièce'} · ` +
                (axe === 'longueur' ? 'sur la longueur' : 'sur la largeur')
              }
              actions={[
                /*
                  DES ICÔNES, PAS DES MOTS — relevé du patron : trois mots
                  pleins débordaient sous la colonne d'ancrage. Les flèches
                  Solar disent l'axe, le maillon relie, la croix retire.
                */
                {
                  label: 'Longueur',
                  icone: SOLAIRES.longueur,
                  sansMot: true,
                  ghost: axe !== 'longueur',
                  onPress: () => tendre('longueur'),
                },
                {
                  label: 'Largeur',
                  icone: SOLAIRES.largeur,
                  sansMot: true,
                  ghost: axe !== 'largeur',
                  onPress: () => tendre('largeur'),
                },
                /*
                  LA LIGNE SE RELIE D'UN GESTE — relevé du patron : « comme
                  un autre point d'éclairage ». Un point seul avait sa
                  liaison ; la ligne obligeait à relier spot par spot.
                */
                {
                  label: 'Relier',
                  /* Le maillon CARRÉ, celui du bandeau d'un spot — relevé
                     du patron à l'époque : `link-square`. Deux maillons
                     pour un geste, à un écran d'écart. */
                  icone: SOLAIRES.lienCarre,
                  sansMot: true,
                  ghost: true,
                  onPress: () => {
                    seulGeste('lien');
                    setPendingLink(ligne.map((s) => s.id));
                  },
                },
                {
                  label: 'Retirer',
                  /* LA POUBELLE, comme sous un spot et sous un meuble —
                     relevé du patron : « la poubelle partout où il y a la
                     poubelle ». Une croix dans un cercle servait ici, au
                     même geste, dans la même rangée. Et en ROUGE, comme
                     partout ailleurs : une même conséquence, une même
                     couleur. */
                  icone: SOLAIRES.supprimer,
                  danger: true,
                  sansMot: true,
                  ghost: true,
                  onPress: () => {
                    removeCeilingRow(selRow);
                    setSelRow(null);
                    haptic('succes');
                  },
                },
              ]}
            />
          );
        })()}

        {/*
          LE BANDEAU DE LA PIÈCE vit dans son propre fichier.

          Nommer, régler la hauteur sous plafond, fusionner deux pièces que
          le scan a séparées, en scinder une qu'il a réunies, la retirer :
          cinq gestes qui ne regardent que la pièce, et rien du reste de
          l'écran.
        */}
        {vue === '2d' && editMode && !capturing && !selectedObject && !selectedWall &&
          selectedRoomId && targetRoom && (
            <RoomBar
              key={targetRoom.id}
              room={targetRoom}
              surface={targetPart?.surface ?? null}
              extent={targetExtent}
              hauteur={targetPart ? hauteurDeLaPiece(targetPart) : 0}
              styles={stylesBarres}
            onFermer={fermerLaCarte}
              onName={() => setNaming(true)}
              onHeight={promptRoomHeight}
              /* Peindre ses murs : le nuancier de douze teintes. */
              onPeindre={() => setPeignant(true)}
              onFiche={() => setFicheOuverte(true)}
              onCotes={
                estRectangle(targetPart?.walls ?? []) ? promptRoomCotes : undefined
              }
              /*
                LES GESTES QUI CHANGENT LE PLAN, chacun sa pastille.

                Ils vivaient derrière un « … », avec une phrase pour les
                présenter : « ce qui change la structure du plan — la copier
                telle quelle, réunir deux pièces que le scan a séparées, en
                couper une qu'il a réunie, ou la retirer ». Quatre lignes de
                menu pour quatre gestes, et un symbole muet pour y arriver.

                Relevé du patron sur le jumeau de ce menu, celui d'une
                menuiserie : « mal placé, peu compréhensible sans lire le
                texte — peut-être proposer directement les choix sous forme
                de boutons ». La même réponse vaut ici.
              */
              onDupliquer={() => {
                /*
                  TROIS CHAMBRES QUI SE RESSEMBLENT.

                  On les équipait une par une, aux mêmes cotes : cinq
                  socles, un interrupteur, un point lumineux. La copie
                  emporte tout — c'est l'appareillage qui prend le temps,
                  pas les quatre murs.
                */
                const neuf = duplicateRoom(selectedRoomId);
                if (neuf) setSelectedRoomId(neuf);
              }}
              /* Une pièce sans voisine ne se fusionne avec rien, et la
                 dernière pièce d'un plan ne se retire pas : le bandeau ne
                 montre pas un geste qui ne peut pas aboutir. */
              onFusionner={
                // Seulement s'il y a une VOISINE : le menu s'ouvrait vide (revues « Sophie » et « Camille »).
                selectedRoomId && voisinesDe(selectedRoomId).length > 0
                  ? promptMerge
                  : undefined
              }
              onScinder={() => {
                /*
                  COUPER À LA COTE — relevé du patron : « fais pareil pour la
                  sélection d'une pièce ». La coupe au milieu, sans rien
                  demander, ne reste que pour une pièce sans contour fermé.
                */
                if (targetPart?.surface) {
                  setCoupePiece(targetPart);
                  return;
                }
                splitRoom(selectedRoomId);
                setSelectedRoomId(null);
              }}
              onRetirer={
                rooms.filter((r) => r.id !== selectedRoomId).length > 0
                  ? () => {
                      removeRoom(selectedRoomId);
                      setSelectedRoomId(null);
                    }
                  : undefined
              }
            />
          )}

        {vue === '2d' &&
          (pendingKind ||
            pendingCeiling ||
            pendingSpots ||
            pendingLink ||
            pendingLienMur ||
            /* Un mur qu'on va poser s'arme comme le reste, et le dit comme
               le reste — c'est aussi par là qu'on se décommande. */
            !!posesMur ||
            // La note s'arme comme le reste : elle doit le dire comme le
            // reste. Voir `EnAttente`.
            pendingNote ||
            !!noteADeplacer) &&
          !capturing && (
            <EnAttente
              kind={
                pendingKind ??
                (pendingLienMur
                  ? fixtures.find((x) => x.id === pendingLienMur)?.kind ?? null
                  : null)
              }
              note={pendingNote || !!noteADeplacer}
              mur={!!posesMur}
              plafond={
                (pendingSpots ? 'spot' : null) ??
                pendingCeiling ??
                (pendingLink
                  ? ceiling.find((x) => x.id === pendingLink[0])?.kind ?? null
                  : null)
              }
              cible={
                posesMur
                  ? 'le départ du nouveau mur'
                  : noteADeplacer
                  ? 'le nouveau point de la note'
                  : pendingSpots
                  ? `une pièce — ${pendingSpots} spots`
                  : pendingLink
                  ? 'l’interrupteur qui l’allume'
                  : pendingLienMur
                  ? COMMANDES_MURALES.includes(
                      fixtures.find((x) => x.id === pendingLienMur)?.kind ??
                        'prise',
                    )
                    ? 'ce qu’il allume'
                    : 'l’interrupteur qui le commande'
                  : pendingCeiling
                  ? 'une pièce'
                  : pier
                  ? 'ce retour'
                  : null
              }
              onCancel={() => {
                setPendingKind(null);
                setPendingCeiling(null);
                setPendingSpots(null);
                setPendingLink(null);
                setPendingLienMur(null);
                setPendingNote(false);
                setNoteADeplacer(null);
                setPosesMur(null);
              }}
            />
          )}

        {/* La menuiserie sélectionnée : largeur, hauteur, et de quoi les
            changer. Même bandeau que pour un mur — un seul endroit où
            regarder quand on a touché quelque chose. */}
        {vue === '2d' && editMode && selectedOpening && !capturing && (
          <StripBar
            key={selectedOpening.id}
            styles={stylesBarres}
            onFermer={fermerLaCarte}
            icone={SOLAIRES.ouvertures}
            strong={`${fr(segLength(selectedOpening), 2)} × ${fr(
              selectedOpening.height,
              2,
            )} m`}
            note={
              selectedOpening.type === 'window'
                ? 'fenêtre'
                : selectedOpening.type === 'door'
                ? 'porte'
                : 'baie'
            }
            actions={[
              /*
                TOUS LES GESTES D'UNE MENUISERIE, EN PASTILLES NOMMÉES.

                Relevé du patron : « au clic sur une porte, le "…" de la
                menuiserie est mal placé, peu compréhensible sans lire le
                texte — peut-être proposer directement les choix sous forme
                de boutons ».

                Le bandeau montrait trois cotes puis une pastille de trois
                points, et derrière elle SIX gestes : la nature, la position
                sur le mur, le bord de pivot, le sens d'ouverture, le coffre
                de volet, la suppression. Dont deux qu'on fait à chaque
                porte. Une pastille muette au bout d'une rangée de mots se
                lit comme un bouton de trop, pas comme une porte vers autre
                chose.

                Chaque geste a donc sa silhouette et son MOT dessous — la
                forme du bandeau d'une ligne de spots, celle que la
                continuité des icônes vient d'étendre partout. La rangée
                passe à la ligne plutôt que de serrer : c'est déjà ce
                qu'elle fait.

                ET CHAQUE MENUISERIE N'A QUE LES SIENS. Une porte part du
                sol : pas d'allège. Une fenêtre ne dessine pas de vantail :
                ni charnière, ni sens d'ouverture. Un bouton qui ne peut
                rien faire se lit comme un geste raté.
              */
              {
                label: 'Largeur',
                icone: SOLAIRES.longueur,
                sansMot: true,
                ghost: true,
                onPress: () => promptOpening(selectedOpening.id, 'largeur'),
              },
              {
                label: 'Hauteur',
                icone: SOLAIRES.elevations,
                sansMot: true,
                ghost: true,
                onPress: () => promptOpening(selectedOpening.id, 'hauteur'),
              },
              ...(selectedOpening.type !== 'door'
                ? [
                    {
                      // Une porte a le sol pour allège, par définition : un
                      // réglage qui ne peut valoir que zéro se lit comme un
                      // geste raté.
                      // Icône seule à l'écran : ce mot-ci est celui
                      // que VoiceOver prononce.
                      label: 'Bas de fenêtre (allège)',
                      icone: SOLAIRES.allege,
                      sansMot: true,
                      ghost: true,
                      onPress: () => promptAllege(selectedOpening.id),
                    },
                  ]
                : []),
              {
                /*
                  « LA PORTE À QUATRE-VINGT-DIX DU MUR » : la cote qu'un
                  poseur mesure sur place. Elle vivait au fond du menu ;
                  c'est pourtant l'un des deux gestes qu'on fait à chaque
                  menuiserie.
                */
                label: 'Position sur le mur',
                mot: 'Position',
                icone: SOLAIRES.ruler,
                sansMot: true,
                ghost: true,
                // La feuille des cotes : la position s'y compte au NU du
                // coin qu'on choisit, avec la largeur et la hauteur.
                onPress: () => setCoteOuverture(selectedOpening.id),
              },
              {
                /*
                  CE QU'ELLE EST — avec les MÊMES vignettes qu'à la pose.

                  La nature se déclarait par trois lignes de texte au fond
                  d'un menu (« C'est une porte », « C'est une fenêtre »…).
                  La feuille imagée existe depuis qu'on pose les ouvertures ;
                  elle sert aussi bien à corriger qu'à créer, et l'on ne
                  décrit plus en mots ce qu'un dessin montre.
                */
                label: 'Nature',
                icone: SOLAIRES.ouvertures,
                sansMot: true,
                ghost: true,
                onPress: () => {
                  natureAChanger.current = selectedOpening.id;
                  setChoixNature(true);
                },
              },
              /*
                LE SENS D'OUVERTURE — deux gestes, deux questions.

                Le plan devine le battant et se trompe une fois sur deux.
                Pour qui pose l'appareillage ce n'est pas un détail de
                trait : l'interrupteur va du côté de la POIGNÉE, jamais du
                côté des paumelles, et une porte dessinée à l'envers envoie
                percer derrière le battant.
              */
              ...(selectedOpening.type === 'door'
                ? [
                    {
                      label: 'Charnière',
                      icone: SOLAIRES.charniere,
                      sansMot: true,
                      ghost: true,
                      onPress: () => {
                        useScanStore
                          .getState()
                          .flipBattant(selectedOpening.id, 'pivot');
                        haptic('succes');
                      },
                    },
                    {
                      label: 'Sens d’ouverture',
                      mot: 'Sens',
                      icone: SOLAIRES.sens,
                      sansMot: true,
                      ghost: true,
                      onPress: () => {
                        useScanStore
                          .getState()
                          .flipBattant(selectedOpening.id, 'sens');
                        haptic('succes');
                      },
                    },
                    {
                      /*
                        LA TEINTE DE LA PORTE — relevé du patron : « les
                        portes doivent pouvoir avoir une couleur
                        modifiable ». Chaque appui passe à la teinte
                        suivante (blanc, chêne clair, noyer, gris clair,
                        anthracite, noir) ; la maquette et la visite la
                        prennent aussitôt.
                      */
                      label: 'Couleur de la porte',
                      mot: 'Couleur',
                      icone: SOLAIRES.rouleau,
                      sansMot: true,
                      ghost: true,
                      onPress: () => {
                        const t = teinteDePorteSuivante(selectedOpening.teintePorte);
                        useScanStore
                          .getState()
                          .setTeintePorte(selectedOpening.id, t.cle === 'blanc' ? null : t.hex);
                        haptic('leger');
                        astuce(`Porte : ${t.nom}`, { icone: 'colors' });
                      },
                    },
                  ]
                : []),
              ...(selectedOpening.type !== 'door'
                ? [
                    {
                      /*
                        LE COFFRE DE VOLET, DÉCLARÉ EN UN GESTE.

                        Relevé du chantier : « le scan ne détecte pas les
                        rebords de coffrage de volet ». Il ne le fera
                        jamais — ce n'est ni un mur, ni une menuiserie, ni
                        un meuble. Or pour qui perce, c'est une contrainte
                        de premier ordre : coulisse, tablier enroulé, tube,
                        et le moteur à alimenter.
                      */
                      label: selectedOpening.coffre
                        ? 'Retirer le coffre'
                        : 'Coffre de volet',
                      mot: 'Coffre',
                      icone: SOLAIRES.coffre,
                      sansMot: true,
                      ghost: true,
                      onPress: () => {
                        useScanStore
                          .getState()
                          .toggleCoffre(selectedOpening.id);
                        haptic('succes');
                      },
                    },
                  ]
                : []),
              /*
                LE DÉTECTEUR D'OUVERTURE — le contact d'alarme que le plan
                d'architecte écrit dans la baie. Pour l'électricien, sur une
                porte ou une fenêtre (une baie libre n'a rien à surveiller).
              */
              ...(modeElec && selectedOpening.type !== 'opening'
                ? [
                    {
                      label: selectedOpening.detecteur
                        ? 'Retirer le détecteur d’ouverture'
                        : 'Détecteur d’ouverture',
                      mot: 'Alarme',
                      icone: SOLAIRES.sirene,
                      sansMot: true,
                      ghost: !selectedOpening.detecteur,
                      onPress: () => {
                        useScanStore.getState().toggleDetecteurOuverture(selectedOpening.id);
                        haptic('succes');
                      },
                    },
                  ]
                : []),
              {
                /*
                  DUPLIQUER — agent testeur PLAN 2D, un manque : la façade
                  à trois fenêtres identiques. La copie se pose à côté, sur
                  le même mur, et reste choisie pour qu'on la cote.
                */
                label: 'Dupliquer',
                icone: SOLAIRES.dupliquer,
                sansMot: true,
                onPress: () => {
                  const id = useScanStore.getState().dupliquerOuverture(selectedOpening.id);
                  if (id) {
                    setSelectedOpeningId(id);
                    haptic('succes');
                  } else {
                    astuce('Plus de place sur ce mur pour une seconde menuiserie.', { icone: 'ouvertures' });
                  }
                },
              },
              {
                /*
                  FERMER : le trou disparaît, le mur redevient continu.

                  Relevé du patron : « fermer une ouverture et la remettre
                  en mur, en continuité de ses murs adjacents ». Les
                  ouvertures sont des trous découpés dans des murs pleins
                  (`assignOpenings`) : il n'y a aucune maçonnerie à
                  inventer, retirer le trou suffit — et l'annulation existe
                  si la porte devait rouvrir.
                */
                label: 'Retirer',
                icone: SOLAIRES.supprimer,
                sansMot: true,
                ghost: true,
                danger: true,
                onPress: () => {
                  removeOpening(selectedOpening.id);
                  setSelectedOpeningId(null);
                  haptic('succes');
                },
              },
            ]}
          />
        )}

        {/* Le mur sélectionné, en une ligne au pied du plan : sa longueur,
            sa hauteur sous plafond, et de quoi les changer. En haut, le
            bandeau mangeait le dessin qu'on est en train de regarder. */}
        {/* Pas pendant la pose au plafond : deux bandeaux pour un geste (revue « Nadia »). */}
        {vue === '2d' && !selectedObject && !selectedOpening && !selCeiling && editMode && selectedWall && !capturing && (
          <StripBar
            key={selectedWall.id}
            styles={stylesBarres}
            icone={SOLAIRES.murs}
            /*
              LES DEUX COTES DU MUR DANS LA LIGNE FORTE.

              Releve du patron, capture a l'appui : « la barre en bas mal
              faite pour selection de mur » — « 3,98 m . 2,49 m s... » et un
              bouton « Me. ». Le bandeau porte maintenant ce qu'il affiche,
              comme celui d'une menuiserie : longueur x hauteur ensemble, et
              la note dit ce que c'est. La hauteur, qui se faisait couper, se
              lit en entier.
            */
            /* La cote du plan : au nu pour un mur dessiné (revues « Sophie » et « Karim »). */
            strong={`${fr(longueurCotee(walls, selectedWall, parts), 2)} × ${fr(
              selectedWall.height,
              2,
            )} m`}
            note={`${(() => {
              const n = natureDe(selectedWall);
              return n ? `${libelleNature(n).toLowerCase()}${estDevinee(selectedWall) ? ' (devinée)' : ''}` : 'mur';
            })()} · ${Math.round(epaisseurDe(selectedWall) * 100)} cm d’épaisseur`}
            onFermer={fermerLaCarte}
            actions={[
              /*
                UN SEUL GESTE : « MESURES », AVEC SON CRAYON.

                « Coter » était du jargon de dessinateur — relevé du patron :
                « tout le monde ne comprend pas facilement » — et « Hauteur »
                un second bouton pour une retouche rare. La hauteur d'un mur
                reste réglable par la pièce (barre du sol) et par le retour
                d'un mur percé.
              */
              /*
                LES MOTS DES ACTIONS SECONDAIRES CÈDENT LEUR PLACE.

                Relevé du patron, capture à l'appui : « les noms des boutons
                sont coupés, rien de lisible ». Sur un iPhone, la cote, la
                hauteur sous plafond et trois mots pleins ne tiennent pas
                dans la rangée une fois la colonne d'ancrage déduite : les
                libellés se tronquaient à UNE LETTRE — « M », « D. ».

                Un mot réduit à sa première lettre ne dit rien ; une icône,
                si. C'est exactement le remède déjà retenu pour le bandeau
                des spots — relevé du patron, déjà : « des icônes, pas des
                mots ». Le geste PRINCIPAL garde le sien, parce qu'un crayon
                seul ne dit pas ce qu'il édite ; les deux autres passent en
                silhouettes, leur mot vivant dans l'étiquette
                d'accessibilité.
              */
              {
                /*
                  LE CRAYON SEUL — le mot ne tenait pas, et un mot tronque
                  ne dit rien. « Me. » ne se lit pas ; un crayon, si. Le mot
                  vit dans l'etiquette d'accessibilite, ou il sert vraiment.
                */
                label: 'Mesures',
                crayon: true,
                sansMot: true,
                onPress: () => promptLength(selectedWall.id),
              },
              /*
                LE LASER, À CÔTÉ DU CLAVIER.

                RoomPlan se trompe de deux à trois centimètres : sans
                conséquence pour un plan d'ambiance, trop pour percer. Le
                télémètre donne le millimètre — et il le donne DEVANT LE
                CLIENT, ce qui compte autant. On vise, on appuie sur le
                bouton de l'outil, la cote entre : rien à retenir, rien à
                retaper.
              */
              {
                label: 'Laser',
                icone: SOLAIRES.metre,
                sansMot: true,
                onPress: () =>
                  setLaser({
                    nom: 'ce mur',
                    actuelle: longueurCotee(walls, selectedWall, parts),
                    appliquer: (m: number) =>
                      setWallLength(selectedWall.id, m, { auNu: !!selectedWall.auNu }),
                  }),
              },
              /*
                DÉTACHER — pour allonger un retour sans emmener son voisin.

                Relevé du chantier : « un retour de mur perpendiculaire à un
                long mur, si j'essaye de prolonger ce retour, c'est le long
                mur qui est impacté ». Les deux comportements sont justes,
                mais pas au même moment : le coin d'une pièce DOIT entraîner
                ses murs — sinon le contour s'ouvre et la surface disparaît —
                tandis qu'un retour qu'on allonge ne doit toucher que lui.

                On ne devine pas l'intention : on la dit. Et l'aimant
                raccroche dès qu'on ramène le bout près d'un autre.
              */
              /*
                L'ÉPAISSEUR — relevé du patron : « les épaisseurs des murs
                comptent ». RoomPlan ne la mesure pas ; elle se dit ici,
                d'un choix, et le plan, la 3D et le PDF la suivent.
              */
              {
                label: 'Épaisseur',
                icone: SOLAIRES.largeur,
                sansMot: true,
                onPress: () => {
                  const id = selectedWall.id;
                  const actuelle = epaisseurDe(selectedWall);
                  setMenu({
                    title: 'Épaisseur du mur',
                    subtitle: 'Le mur garde son axe : il s’épaissit des deux côtés.',
                    actions: EPAISSEURS.map((ep) => ({
                      label: `${ep.mot} · ${Math.round(ep.m * 100)} cm`,
                      hint: Math.abs(ep.m - actuelle) < 1e-6 ? 'Épaisseur actuelle' : undefined,
                      onPress: () => {
                        useScanStore.getState().setEpaisseurMur(id, ep.m);
                        haptic('succes');
                      },
                    })),
                  });
                },
              },
              /*
                LA NATURE DU MUR — relevé du patron, plan d'architecte à
                l'appui : « marquer la nature des murs, comme les murs
                intérieurs en placo ; ces murs changeront de visuel sur le
                plan ». Chaque choix montre le rendu qu'il prendra.
              */
              {
                label: 'Nature',
                icone: SOLAIRES.murs,
                sansMot: true,
                onPress: () => {
                  const id = selectedWall.id;
                  const actuelle = natureDe(selectedWall);
                  const devinee = estDevinee(selectedWall);
                  setMenu({
                    title: 'Nature du mur',
                    subtitle: devinee
                      ? 'Devinée d’après son épaisseur ou sa place en façade : touchez la bonne pour la confirmer.'
                      : 'Le plan et le PDF le dessinent comme un plan d’architecte, avec sa légende.',
                    actions: [
                      ...NATURES_MUR.map((n) => ({
                        label: n.libelle,
                        hint: n.cle === actuelle ? (devinee ? 'Devinée — touchez pour confirmer' : 'Nature actuelle') : n.aide,
                        node: <PastilleNature nature={n.cle} />,
                        onPress: () => {
                          useScanStore.getState().setNatureMur(id, n.cle);
                          haptic('succes');
                        },
                      })),
                      ...(actuelle
                        ? [{
                            label: 'Non précisée',
                            hint: 'Le mur redevient comme relevé, en noir, sans légende.',
                            onPress: () => {
                              useScanStore.getState().setNatureMur(id, null);
                              haptic('leger');
                            },
                          }]
                        : []),
                      /*
                        DEVINER POUR TOUT LE PLAN — relevé du patron : la
                        nature se devine depuis l'épaisseur (et la façade),
                        puis se corrige à la main. Utile sur un plan
                        enregistré avant ; les natures choisies ne bougent
                        pas.
                      */
                      {
                        label: 'Deviner pour tout le plan',
                        hint: 'D’après l’épaisseur de chaque mur et les façades. Vos choix sont gardés.',
                        onPress: () => {
                          const n = useScanStore.getState().devinerLesNaturesDuPlan();
                          haptic(n > 0 ? 'succes' : 'leger');
                          astuce(
                            n > 0
                              ? `${n} mur${n > 1 ? 's' : ''} ${n > 1 ? 'ont' : 'a'} reçu une nature devinée — touchez-en un pour corriger.`
                              : 'Rien à deviner : épaisseurs inconnues, ou natures déjà choisies.',
                            n > 0 ? { action: { label: 'Annuler', faire: () => useScanStore.getState().undo() } } : undefined,
                          );
                        },
                      },
                    ],
                  });
                },
              },
              /*
                DÉCALER — le mur se pousse au chiffre, plus au doigt.

                Relevé du patron : « le mur se déforme parfois sans faire
                exprès en essayant de cliquer sur un élément proche du mur ;
                enlève le glissement de mur au doigt ». Le geste de métier
                reste — pousser une cloison parallèlement à elle-même, ses
                voisins s'étirent — mais il se DIT : un sens, des
                centimètres, et le mur arrive exactement là, sans aimant pour
                le rattraper.
              */
              {
                label: 'Décaler',
                icone: SOLAIRES.flecheDroite,
                sansMot: true,
                onPress: () => {
                  const id = selectedWall.id;
                  const sens = normaleSortante(selectedWall, walls);
                  const demander = (signe: 1 | -1, titre: string) =>
                    setPrompt({
                      title: titre,
                      subtitle: 'En centimètres. Le mur reste parallèle, ses voisins s’étirent.',
                      value: '',
                      unit: 'cm',
                      numeric: true,
                      verifier: verifierCentimetres('Décalage', 0.001, 20),
                      onSubmit: (t) => {
                        const v = lireCentimetres(t);
                        if (v === null || !(v > 0)) return;
                        const d = signe * v;
                        useScanStore.getState().moveWall(id, sens.x * d, sens.z * d, false);
                        haptic('succes');
                      },
                    });
                  setMenu({
                    title: 'Décaler le mur',
                    subtitle: 'Il garde sa longueur et son angle ; les murs qui le tiennent suivent.',
                    actions: [
                      {
                        label: 'Vers l’extérieur de la pièce',
                        onPress: () => demander(1, 'Décaler vers l’extérieur'),
                      },
                      {
                        label: 'Vers l’intérieur de la pièce',
                        onPress: () => demander(-1, 'Décaler vers l’intérieur'),
                      },
                    ],
                  });
                },
              },
              /*
                LA CLOISON EN T — un placard, une salle d'eau prise sur une
                chambre partent du flanc d'un mur, pas de son bout. Deux
                fantômes au milieu de CE mur, un de chaque côté ; la
                position exacte se tape ensuite au centimètre.
              */
              {
                label: 'Cloison en T',
                mot: 'Cloison',
                icone: SOLAIRES.plus,
                sansMot: true,
                onPress: () => {
                  const poses = posesEnT(selectedWall);
                  if (poses.length === 0) return;
                  seulGeste('pose');
                  setPosesMur(poses);
                  haptic('leger');
                },
              },
              /*
                LES GESTES DE L'ANCIENNE BARRE FLOTTANTE — percer, poser
                l'appareillage, retirer —, à leur place dans le menu fixe.
              */
              {
                label: 'Ouvrir le mur',
                mot: 'Ouvrir',
                icone: SOLAIRES.ouvertures,
                sansMot: true,
                onPress: () => percerLeMur(selectedWall.id),
              },
              /*
                UN MUR D'ACCENT — relevé du patron, point 9 de la réflexion
                « grand public ». Un refend regarde deux pièces : on dit
                laquelle, car seule cette face-là se peint.
              */
              {
                label: 'Peindre',
                icone: SOLAIRES.rouleau,
                sansMot: true,
                onPress: () => {
                  const wallId = selectedWall.id;
                  const cotes = parts.filter((p2) => p2.walls.some((w2) => w2.id === wallId));
                  const nomDe = (id: string) => rooms.find((r) => r.id === id)?.name || 'la pièce';
                  if (cotes.length === 0) {
                    alerte('Aucune pièce', 'Ce mur ne borde aucune pièce fermée : il n’a pas de face à peindre.');
                  } else if (cotes.length === 1) {
                    setMurAPeindre({ roomId: cotes[0].roomId, wallId });
                  } else {
                    setMenu({
                      title: 'Peindre quel côté ?',
                      subtitle: 'Seule la face qui regarde cette pièce prend la teinte.',
                      actions: cotes.map((p2) => ({
                        label: `Côté ${nomDe(p2.roomId)}`,
                        icon: 'rouleau' as const,
                        onPress: () => setMurAPeindre({ roomId: p2.roomId, wallId }),
                      })),
                    });
                  }
                },
              },
              /*
                LE CAISSON SOUS PLAFOND — diagnostic du patron : « le coffre
                en haut du mur ne se détecte pas au scan ». Le scan le
                cherche désormais ; ce qu'il n'a pas vu se pose ici, contre
                le mur, de nu à nu, collé au plafond. On le retaille ensuite
                dans sa barre : longueur, profondeur, retombée (« H »).
              */
              {
                label: 'Caisson',
                icone: SOLAIRES.coffre,
                sansMot: true,
                onPress: () => {
                  const wallId = selectedWall.id;
                  const cotes = parts.filter((p2) => p2.walls.some((w2) => w2.id === wallId));
                  const nomDe = (id: string) => rooms.find((r) => r.id === id)?.name || 'la pièce';
                  const poser = (roomId: string) => {
                    const id = useScanStore.getState().ajouterCaisson(wallId, roomId);
                    if (!id) return;
                    haptic('succes');
                    seuleSelection('meuble');
                    setSelectedObjectId(id);
                    astuce('Caisson posé : 40 cm de profondeur, 30 cm de retombée. Ses cotes se règlent dans sa barre.', {
                      icone: 'undo',
                      action: { label: 'Annuler', faire: () => useScanStore.getState().undo() },
                    });
                  };
                  if (cotes.length === 0) {
                    alerte('Aucune pièce', 'Ce mur ne borde aucune pièce fermée : le caisson n’a pas de plafond où s’accrocher.');
                  } else if (cotes.length === 1) {
                    poser(cotes[0].roomId);
                  } else {
                    setMenu({
                      title: 'Caisson de quel côté ?',
                      subtitle: 'Il se pose contre ce mur, sous le plafond de la pièce choisie.',
                      actions: cotes.map((p2) => ({
                        label: `Côté ${nomDe(p2.roomId)}`,
                        icon: 'coffre' as const,
                        onPress: () => poser(p2.roomId),
                      })),
                    });
                  }
                },
              },
              ...(modeElec
                ? [
                    {
                      label: 'Élec',
                      icone: SOLAIRES.elec,
                      sansMot: true,
                      onPress: () => openWallElevation(selectedWall.id),
                    },
                  ]
                : [
                    {
                      label: 'De face',
                      icone: SOLAIRES.elevations,
                      sansMot: true,
                      onPress: () => openWallElevation(selectedWall.id),
                    },
                    {
                      label: 'Photo',
                      icone: SOLAIRES.image,
                      sansMot: true,
                      onPress: () => photographierLeMur(selectedWall.id),
                    },
                  ]),
              /*
                COUPER LE MUR — agent testeur PLAN 2D, un manque : un mur
                scanné d'un seul trait qui, sur place, fait un décroché. On
                le coupe à la cote voulue, puis on plie ou on déplace l'un
                des deux pans.
              */
              {
                label: 'Couper',
                icone: SOLAIRES.scinder,
                sansMot: true,
                onPress: () => {
                  const id = selectedWall.id;
                  const L = segLength(selectedWall);
                  setPrompt({
                    title: 'Couper le mur',
                    subtitle: `Il fait ${fr(L, 2)} m. Longueur du premier pan, depuis son début : la moitié coupe au milieu.`,
                    value: fr(L / 2, 2),
                    unit: 'm',
                    numeric: true,
                    verifier: verifierMetres('Premier pan', { ...BORNES_MUR, min: 0.1, max: Math.max(0.1, L - 0.1) }),
                    onSubmit: (t) => {
                      const d = lireMetres(t);
                      if (d === null) return;
                      if (useScanStore.getState().couperMur(id, d)) haptic('succes');
                      else alerte('Le mur n’a pas été coupé', 'On ne coupe ni au milieu d’une ouverture, ni à moins de 10 cm d’un bout du mur.');
                    },
                  });
                },
              },
              ...(selectedWall.libre
                ? []
                : [
                    {
                      label: 'Détacher',
                      icone: SOLAIRES.longueur,
                      sansMot: true,
                      onPress: () => {
                        useScanStore.getState().detacherMur(selectedWall.id);
                        haptic('succes');
                      },
                    },
                  ]),
              {
                label: 'Retirer',
                icone: SOLAIRES.supprimer,
                sansMot: true,
                danger: true,
                onPress: () => retirerLeMur(selectedWall.id),
              },
            ]}
          />
        )}

        {/*
          UN RETOUR CHOISI MONTRE LE MÊME BANDEAU.

          Le retour se cotait sur le plan et s'ouvrait à l'appareillage, mais
          il n'avait pas de bandeau : sa longueur s'affichait au milieu du
          dessin, et la hauteur du pan de mur qui le porte n'était écrite
          nulle part. Or c'est justement sur ces trente centimètres qu'on
          pose l'interrupteur d'entrée, et la place qu'on y a dépend de cette
          hauteur-là. Le bandeau dit donc les deux — la longueur DU RETOUR,
          la hauteur DE SON MUR — et n'offre que ce qui a un sens ici : la
          hauteur. Coter un retour reviendrait à coter le mur entier, ce que
          la commande « Cotes » du menu fait déjà, sans mentir sur sa cible.
        */}
        {vue === '2d' &&
          !selectedObject &&
          !selectedOpening &&
          !selectedWall &&
          editMode &&
          pier &&
          !capturing &&
          (() => {
            const mur = walls.find((w) => w.id === pier.wallId);
            if (!mur) return null;
            const L = segLength(mur);
            return (
              <StripBar
                key={`trumeau-${pier.wallId}`}
                styles={stylesBarres}
                icone={SOLAIRES.murs}
                strong={`${fr((pier.t1 - pier.t0) * L, 2)} m`}
                /*
                  LA CONSIGNE DU RETOUR VIT ICI — elle avait son bandeau en
                  haut du plan, sous les pastilles, qui la recouvraient à
                  moitié (capture du patron). Elle tient dans la note.
                */
                note={`retour · ${fr(mur.height, 2)} m sous plafond · appui long : tout le mur`}
                onFermer={fermerLaCarte}
                actions={[
                  {
                    label: 'Hauteur',
                    icone: SOLAIRES.flecheHaut,
                    sansMot: true,
                    onPress: () => promptWallHeight(mur.id),
                  },
                  {
                    label: 'Tout le mur',
                    mot: 'Mur entier',
                    icone: SOLAIRES.murs,
                    sansMot: true,
                    onPress: () => {
                      seuleSelection('mur');
                      setSelectedWallId(mur.id);
                    },
                  },
                  {
                    label: 'Ouvrir le mur',
                    mot: 'Ouvrir',
                    icone: SOLAIRES.ouvertures,
                    sansMot: true,
                    onPress: () => percerLeMur(mur.id),
                  },
                  {
                    label: modeElec ? 'Élec' : 'De face',
                    icone: modeElec ? SOLAIRES.elec : SOLAIRES.elevations,
                    sansMot: true,
                    onPress: () => openWallElevation(mur.id),
                  },
                  /*
                    LE RETOUR SE RETIRE — diagnostic du patron : « impossible
                    de supprimer un retour de mur ». Seul « Mur entier » puis
                    « Retirer » existait, et il emportait le mur, sa porte et
                    ses prises. Ici, seul ce pan s'en va.
                  */
                  {
                    label: 'Retirer',
                    icone: SOLAIRES.supprimer,
                    sansMot: true,
                    danger: true,
                    onPress: () => {
                      useScanStore.getState().retirerUnRetour(mur.id, pier.t0, pier.t1);
                      setPier(null);
                      haptic('succes');
                      astuce('Retour retiré.', {
                        icone: 'undo',
                        action: { label: 'Annuler', faire: () => useScanStore.getState().undo() },
                      });
                    },
                  },
                ]}
              />
            );
          })()}

        {vue === '2d' && mesurant && !capturing && (
          <StripBar
            key="regle"
            styles={stylesBarres}
            icone={SOLAIRES.ruler}
            strong={
              regle.a && regle.b
                ? texteDeMesure({ a: regle.a, b: regle.b })
                : regle.a
                  ? 'Touchez le second point'
                  : 'Touchez un premier point'
            }
            note="Les bouts s’accrochent aux coins, aux murs et aux meubles"
            // Avant le premier point, le geste se montre (diagnostic du patron).
            illustration={!regle.a ? <AnimationDeMesure /> : undefined}
            onFermer={() => sortirLaRegle(false)}
            actions={[
              ...(regle.a && regle.b
                ? [
                    {
                      label: 'Garder',
                      icone: SOLAIRES.check,
                      onPress: () => {
                        if (!regle.a || !regle.b) return;
                        useScanStore.getState().addMesure(regle.a, regle.b);
                        setRegle({ a: null, b: null });
                        haptic('succes');
                      },
                    },
                  ]
                : []),
              ...(regle.a
                ? [
                    {
                      label: 'Recommencer',
                      // La cellule est bornée à 62 points : on lisait « Recomme… ».
                      mot: 'Effacer',
                      icone: SOLAIRES.undo,
                      sansMot: true,
                      onPress: () => setRegle({ a: null, b: null }),
                    },
                  ]
                : []),
            ]}
          />
        )}
        {vue === '2d' && !mesurant && selMesure && !selectedObject && !selectedWall && !selectedOpening && !capturing &&
          (() => {
            const m = mesuresDuNiveau.find((x) => x.id === selMesure);
            if (!m) return null;
            return (
              <StripBar
                key={`mesure-${m.id}`}
                styles={stylesBarres}
                icone={SOLAIRES.ruler}
                strong={texteDeMesure(m)}
                note="cote posée à la règle"
                onFermer={() => setSelMesure(null)}
                actions={[
                  {
                    label: 'Retirer',
                    icone: SOLAIRES.supprimer,
                    danger: true,
                    onPress: () => {
                      useScanStore.getState().removeMesure(m.id);
                      setSelMesure(null);
                    },
                  },
                ]}
              />
            );
          })()}

        {/*
          LES SURFACES PARTENT AVEC L'IMAGE — revue « Hugo » : sur un iPhone
          SE, l'image n'emportait qu'une surface sur neuf (les cartouches
          serrés la taisent), et le groupe de la colocation ne pouvait pas
          vérifier le prorata. Le temps de la capture, la carte porte la
          liste : chaque pièce, sa surface, et le total.
        */}
        {capturing && vue === '2d' && (legendeSurfaces.lignes.length > 1 || niveaux.length > 1) && (
          <View style={styles.legendeImage} pointerEvents="none">
            {/* De quel étage il s'agit — revue « Nadia ». */}
            {niveaux.length > 1 && (
              <Text style={[styles.legendeImageLigne, styles.legendeImageTitre]} numberOfLines={1}>
                {nomDuNiveau(niveauCourant)}
              </Text>
            )}
            {legendeSurfaces.lignes.map((l) => (
              <Text key={l.id} style={styles.legendeImageLigne} numberOfLines={1}>
                {`${l.nom} · ${l.aire} m²`}
              </Text>
            ))}
            {legendeSurfaces.autres && (
              <Text style={styles.legendeImageLigne} numberOfLines={1}>
                {legendeSurfaces.autres}
              </Text>
            )}
            <Text style={[styles.legendeImageLigne, styles.legendeImageTotal]} numberOfLines={1}>
              {`Total au sol · ${legendeSurfaces.total} m²`}
            </Text>
            {legendeSurfaces.hab && (
              <Text style={[styles.legendeImageLigne, styles.legendeImageTotal]} numberOfLines={1}>
                {`Habitable · ${legendeSurfaces.hab} m²`}
              </Text>
            )}
          </View>
        )}

        {/* Watermark EchoPlan, visible uniquement sur les images générées */}
        {/* Revue « Inès » : l'abonnée remettait au client une image à la
            marque EchoPlan. Le logo signe l'image gratuite, pas celle du Pro. */}
        {capturing && !estPro && (
          <View style={styles.watermark} pointerEvents="none">
            <Image
              source={require('../assets/echoplan.png')}
              style={styles.watermarkLogo}
              resizeMode="contain"
            />
          </View>
        )}

      </Animated.View>
      {/*
        L'ÉCRAN DIT CE QU'IL FAIT PENDANT LA CAPTURE — revue I5 : les
        boutons disparaissaient d'un coup, sans un mot. Hors du cadre capturé
        (frère, pas enfant) : la pastille se voit, l'image ne la porte pas.
      */}
      {capturing && (
        <View
          testID="capture-en-cours"
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          style={{
            position: 'absolute',
            top: 12,
            alignSelf: 'center',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingHorizontal: 14,
            paddingVertical: 8,
            borderRadius: 16,
            backgroundColor: teinte.surface,
          }}>
          <ActivityIndicator size="small" color={teinte.inkSoft} />
          <Text style={{ color: teinte.inkSoft, fontSize: 13, fontWeight: '600' }}>
            Préparation de l’image…
          </Text>
        </View>
      )}


      {/*
        PLUS DE LISTE DE MEUBLES EN PIED D'ÉCRAN.

        Une rangée de cartes « Rangement 1,27 × 0,64 × 0,94 m » défilait sous
        la carte du plan. Relevé du chantier : « je ne trouve pas qu'elle
        soit utile, et en plus mal placée ». Elle l'était deux fois : hors du
        cadre blanc, et redondante — on sélectionne un meuble en le touchant
        SUR le plan, là où on le voit, et son bandeau donne alors les mêmes
        cotes en plus gros.
      */}

      {/*
        PLUS DE PIED DE PAGE.

        « Exporter » et « Nouveau scan » y prenaient cent trente points de
        hauteur — un cinquième de l'écran d'un téléphone — pour deux gestes
        qu'on fait une fois par visite. L'export est passé en icône dans
        l'en-tête, le nouveau scan dans le menu « … », et le plan a récupéré
        tout l'espace.
      */}

      {/* Transition vers l'export : ondes EchoPlan sur toute la page */}
      {transiting && (
        <View style={styles.transition} pointerEvents="auto">
          {[0, 0.12, 0.24].map((delay, i) => (
            <Animated.View
              key={i}
              style={[
                styles.transitionRing,
                {
                  opacity: waveAnim.interpolate({
                    inputRange: [delay, Math.min(delay + 0.3, 1), 1],
                    outputRange: [0.55, 0.3, 0],
                    extrapolate: 'clamp',
                  }),
                  transform: [
                    {
                      scale: waveAnim.interpolate({
                        inputRange: [delay, 1],
                        outputRange: [0.3, ringScale],
                        extrapolate: 'clamp',
                      }),
                    },
                  ],
                },
              ]}
            />
          ))}
          <Animated.View
            style={[
              styles.transitionFill,
              {
                opacity: waveAnim.interpolate({
                  inputRange: [0.55, 1],
                  outputRange: [0, 1],
                  extrapolate: 'clamp',
                }),
              },
            ]}
          />
        </View>
      )}

      {/* ---------- Choix du format d'export ---------- */}
      <ExportSheet
        visible={exporting}
        modeElec={modeElec}
        murs={walls}
        onClose={() => setExporting(false)}
        onDismiss={lancerPartage}
        onPdf={() => {
          setExporting(false);
          goExport();
        }}
        onObj={() => {
          setExporting(false);
          apresFermeture(shareObj);
        }}
        onMaterial={() => {
          setExporting(false);
          apresFermeture(shareMaterial);
        }}
        onCsv={() => {
          setExporting(false);
          apresFermeture(shareCsv);
        }}
        onDxf={() => {
          setExporting(false);
          apresFermeture(shareDxf);
        }}
        onImage={() => {
          setExporting(false);
          apresFermeture(shareImage);
        }}
      />

      {/* ---------- Ajouter une pièce ---------- */}
      <AddRoomSheet
        visible={ajoutPiece}
        accolee={!!selectedWallId}
        onClose={() => setAjoutPiece(false)}
        onChoose={(largeur, profondeur, nom) => {
          // Accolée au mur choisi, s'il y en a un : c'est ainsi qu'on bâtit
          // un appartement de proche en proche.
          // Des cotes intérieures : voir `AddRoomSheet`.
          const id = selectedWallId
            ? addRoomBox(largeur, profondeur, nom, selectedWallId, { auNu: true })
            : addRoomLibre(largeur, profondeur, nom, { auNu: true });
          setAjoutPiece(false);
          seuleSelection('piece');
          // Une SEULE pièce en pointillés à la fois : celle qu'on vient de
          // poser. Sans ça, deux « Ajouter une pièce » de suite laissaient
          // la première ouverte, dessinée en pointillés pour toujours.
          fermerPiecesNeuves(id);
          setSelectedRoomId(id);
          setEditMode(true);
          haptic('succes');
        }}
      />

      {/* ---------- Le choix de fin de scan ---------- */}
      <ChoixScan
        // Une fenêtre à la fois : le choix attend que le bilan soit refermé.
        visible={!!arrivage && !capturing && !rienACocher && !bilan}
        meubles={arrivage?.meubles ?? 0}
        posesViseur={arrivage?.posesViseur ?? 0}
        elec={modeElec}
        onValider={validerArrivage}
        // Fermer sans valider : les meubles restent (ils sont déjà là),
        // rien ne se pose — et la question ne reviendra pas.
        onClose={() => useScanStore.getState().oublierArrivage()}
      />

      {/*
        LE BANDEAU DU RECALAGE.

        Un mode qui change ce que fait le doigt doit se DIRE, et offrir sa
        sortie au même endroit : sans lui, on glisserait le plan en croyant
        déplacer la vue, et l'étage partirait sans qu'on comprenne pourquoi.
      */}
      {recalage && (
        <RecalageBar
          texte={`Glissez ${abregerNiveau(
            niveauCourant,
          )} sur le filigrane, puis finissez aux flèches`}
          onPas={(dx, dy) => {
            // Un centimètre dans l'axe de l'ÉCRAN : on défait la rotation
            // du plan, comme les flèches du meuble.
            const cs = Math.cos(-vuePlanRef.current.rot);
            const sn = Math.sin(-vuePlanRef.current.rot);
            useScanStore
              .getState()
              .recalerNiveau(niveauCourant, (dx * cs - dy * sn) * 0.01, (dx * sn + dy * cs) * 0.01);
          }}
          onTourner={(sens) =>
            useScanStore.getState().tournerNiveau(niveauCourant, sens * PAS_ROTATION)
          }
          onTerminer={() => {
            setRecalage(false);
            haptic('succes');
          }}
        />
      )}

      {/* ---------- Le télémètre laser ---------- */}
      <LaserSheet
        visible={!!laser}
        cible={laser}
        onClose={() => setLaser(null)}
        onAppliquer={(m) => laser?.appliquer(m)}
      />

      {/* ---------- Le tableau trouvé sur place (rénovation) ---------- */}
      <TravauxSheet
        visible={travauxOuvert}
        onClose={() => setTravauxOuvert(false)}
        pieces={piecesTravaux}
        niveau={niveaux.length > 1 ? nomDuNiveau(niveauCourant) : undefined}
      />
      <FichePieceSheet
        visible={ficheOuverte && !!targetRoom}
        nom={targetRoom?.name ?? ''}
        fiche={ficheDeLaCible}
        onClose={() => setFicheOuverte(false)}
        onPoser={poserLesCircuits}
      />

      <ExistantSheet
        visible={existantOuvert}
        existant={existant}
        onClose={() => setExistantOuvert(false)}
        onAjouter={(d) => useScanStore.getState().ajouterDepart(d)}
        onModifier={(id, champs) =>
          useScanStore.getState().modifierDepart(id, champs)
        }
        onRetirer={(id) => useScanStore.getState().retirerDepart(id)}
        onDecrire={(t) => useScanStore.getState().decrireTableau(t)}
        onVider={() => useScanStore.getState().viderLeTableau()}
        onConfirmerReleve={() => useScanStore.getState().confirmerLeReleve()}
        onRetirerRangee={(k) => useScanStore.getState().retirerLaRangee(k)}
        onDeplacer={(id, vers) => useScanStore.getState().deplacerDepart(id, vers)}
        surLePlan={
          tableauDuPlan
            ? { piece: rooms.find((r) => r.id === placement.get(tableauDuPlan.id))?.name }
            : null
        }
        onPlacer={poserLeTableau}
        onVoir={tableauDuPlan ? () => voirAuMur(tableauDuPlan) : undefined}
        pieces={rooms.map((r, i) => r.name || `Pièce ${i + 1}`)}
        onVoirFini={() => {
          setExistantOuvert(false);
          ouvrirApres(() => setTableauFini(true));
        }}
      />

      {/* ---------- Le tableau fini, en vrai ---------- */}
      <TableauFiniSheet
        visible={tableauFini}
        tableau={reference.tableau}
        projete={reference.projete}
        onClose={() => setTableauFini(false)}
        onModifier={() => {
          setTableauFini(false);
          ouvrirApres(() => ouvrirLeTableau(true));
        }}
      />

      {/* ---------- Diagnostic du plan ---------- */}
      <DiagnosticSheet
        visible={checking}
        onClose={() => setChecking(false)}
        issues={issues}
        rooms={rooms}
        // Le contrôle porte sur le niveau AFFICHÉ : il le dit, sans quoi
        // un « rien de bloquant » au rez-de-chaussée ferait livrer un
        // dossier dont l'étage compte cinq manques.
        niveau={niveauCourant}
        plusieursNiveaux={niveaux.length > 1}
        onGoToIssue={goToIssue}
        onFix={corriger}
      />

      {/* ---------- Nom de la pièce : liste plutôt que clavier ---------- */}
      <RoomNameSheet
        visible={naming}
        nomActuel={targetRoom?.name ?? null}
        onClose={() => setNaming(false)}
        onChoose={applyRoomName}
        onOther={() => {
          setNaming(false);
          setPrompt({
            title: 'Autre nom',
            subtitle: 'Laissez vide pour retirer le nom.',
            value: targetRoom?.name ?? '',
            maxLength: NOM_PIECE_MAX,
            onSubmit: (t) => applyRoomName(t),
          });
        }}
      />

      {/*
        LA MÊME FEUILLE POUR CORRIGER QUE POUR POSER.

        La nature se déclarait par trois lignes de texte au fond d'un menu —
        « C'est une porte », « C'est une fenêtre ». Les vignettes existent
        depuis qu'on pose les ouvertures : on ne décrit plus en mots ce
        qu'un dessin montre, et le geste est le même des deux côtés.
      */}
      <ChoixOuverture
        visible={choixNature}
        onClose={() => setChoixNature(false)}
        onChoisir={(nature) => {
          const id = natureAChanger.current;
          natureAChanger.current = null;
          if (!id) return;
          setOpeningType(id, nature);
          haptic('succes');
        }}
      />
      <ChoixOuverture
        visible={choixOuverture}
        onClose={() => setChoixOuverture(false)}
        onChoisir={(nature) => {
          const mur = murAPercer.current;
          murAPercer.current = null;
          if (!mur) return;
          const id = addOpening(mur, nature);
          haptic('succes');
          /*
            LA MENUISERIE NEUVE DEMANDE SES COTES — relevé du patron :
            « fais pareil pour les ouvertures ». Posée au milieu du mur aux
            cotes du catalogue, elle était presque toujours à reprendre ;
            on donne maintenant d'un coup ce qu'on a mesuré.
          */
          if (id) {
            setSelectedOpeningId(id);
            setCoteOuverture(id);
          } else {
            // Plus une place libre entre ses menuiseries : on le dit plutôt
            // que d'empiler une ouverture sur une autre (agent testeur PLAN 2D).
            astuce('Plus de place sur ce mur : déplacez ou réduisez une ouverture.', { icone: 'ouvertures' });
          }
        }}
      />
      <ActionSheet data={menu} onClose={() => setMenu(null)} />
      <OuvertureSheet
        ouverture={openings.find((x) => x.id === coteOuverture) ?? null}
        walls={walls}
        sol={(() => {
          const o = openings.find((x) => x.id === coteOuverture);
          return o ? murPorteurDe(o, walls).sol : 0;
        })()}
        onClose={() => {
          setCoteOuverture(null);
          setApercuMur(null);
        }}
        onApercu={(saisie: SaisieOuverture | null) => {
          const o = openings.find((x) => x.id === coteOuverture);
          const cote = o && saisie ? ouvertureCotee(o, walls, saisie) : null;
          setApercuMur(
            cote
              ? { id: 'apercu-ouverture', wallId: '', bout: 'a', angle: 0, a: cote.a, b: cote.b }
              : null,
          );
        }}
        onAppliquer={(saisie: SaisieOuverture) => {
          const id = coteOuverture;
          setApercuMur(null);
          if (!id) return;
          useScanStore.getState().coterOuverture(id, saisie);
          haptic('succes');
        }}
      />
      <CoupeSheet
        part={coupePiece}
        walls={walls}
        onClose={() => {
          setCoupePiece(null);
          setApercuMur(null);
        }}
        onApercu={(saisie: SaisieCoupe | null) => {
          const seg = coupePiece && saisie ? coupeDePiece(coupePiece, saisie, walls) : null;
          setApercuMur(
            seg
              ? { id: 'apercu-coupe', wallId: '', bout: 'a', angle: 0, a: seg.a, b: seg.b }
              : null,
          );
        }}
        onCouper={(saisie: SaisieCoupe) => {
          const part = coupePiece;
          setApercuMur(null);
          if (!part) return;
          if (useScanStore.getState().couperPiece(part.roomId, saisie)) {
            setSelectedRoomId(null);
            haptic('succes');
            // Hors édition, « Annuler » n'est pas à l'écran : on le propose ici.
            if (!editMode) {
              astuce('Pièce coupée.', {
                icone: 'undo',
                action: { label: 'Annuler', faire: () => useScanStore.getState().undo() },
              });
            }
          }
        }}
      />
      <MurNeufSheet
        pose={murNeuf}
        walls={walls}
        onClose={() => {
          setMurNeuf(null);
          setApercuMur(null);
        }}
        onApercu={(saisie: SaisieMurNeuf | null) => {
          const seg = murNeuf && saisie ? murNeufCote(walls, murNeuf, saisie) : null;
          setApercuMur(
            seg && murNeuf ? { ...murNeuf, id: 'apercu-mur', a: seg.a, b: seg.b } : null,
          );
        }}
        onPoser={(saisie: SaisieMurNeuf) => {
          const pose = murNeuf;
          if (!pose) return;
          const seg = murNeufCote(walls, pose, saisie);
          setApercuMur(null);
          if (!seg) return;
          const id = useScanStore.getState().addWallBetween(seg.a, seg.b, {
            epaisseur: saisie.epaisseur,
            depuis: pose.wallId,
          });
          if (!id) return;
          // Le mur posé reste choisi : sa cote et son épaisseur se lisent
          // dans le bandeau, et se reprennent d'un geste.
          setEditMode(true);
          seuleSelection('mur');
          setSelectedWallId(id);
          haptic('succes');
        }}
      />
      <PromptSheet data={prompt} onClose={() => setPrompt(null)} />

      {/* ---------- Photo de repérage, en grand ---------- */}
      <PhotoSheet
        photoId={photoVue}
        photos={photos}
        walls={walls}
        onClose={() => setPhotoVue(null)}
        onDelete={(id) => {
          removePhoto(id);
          setPhotoVue(null);
        }}
      />

      {/* ---------- Catalogue de mobilier ---------- */}
      {/* ---------- Entrer dans la pièce ---------- */}
      {/* Comme « Décorer » : la pièce isolée en 3D, sinon l'entrée habituelle. */}
      <Exploration
        visible={explorant}
        pieceInitiale={focusIdx >= 0 ? rooms[focusIdx]?.id : null}
        onClose={() => setExplorant(false)}
      />
      <BilanDuReleveCarte
        bilan={bilan}
        onFermer={fermerLeBilan}
        onVoir3D={() => {
          fermerLeBilan();
          if (tab !== '3d') basculerVue();
        }}
        onRealiteAugmentee={() => {
          fermerLeBilan();
          voirChezSoi();
        }}
      />

      {/* ---------- Peindre les murs d'une pièce ---------- */}
      <PeintureSheet
        visible={peignant && !!targetRoom}
        nomPiece={
          targetRoom?.name ? targetRoom.name.toLowerCase() : 'la pièce'
        }
        choisie={targetRoom?.peinture ?? null}
        onChoisir={(cle) => {
          if (targetRoom) {
            useScanStore.getState().setRoomPeinture(targetRoom.id, cle);
            haptic('leger');
          }
          setPeignant(false);
        }}
        onClose={() => setPeignant(false)}
        sol={{
          choisi: targetRoom?.sol ?? null,
          onChoisir: (cle) => {
            if (targetRoom) {
              useScanStore.getState().setRoomSol(targetRoom.id, cle);
              haptic('leger');
            }
            setPeignant(false);
          },
        }}
      />

      {/* ---------- Décorer : murs, sol, meubles d'une pièce ---------- */}
      <DecorSheet
        visible={decorant}
        onClose={() => setDecorant(false)}
        pieceInitiale={(focusIdx >= 0 ? rooms[focusIdx]?.id : null) ?? selectedRoomId}
        onAchats={() => {
          setDecorant(false);
          // Une feuille à la fois : iOS refuse d'en présenter une pendant
          // que l'autre se retire.
          ouvrirApres(() => setTravauxOuvert(true), 400);
        }}
      />

      {/* ---------- Un mur d'accent, côté pièce ---------- */}
      {(() => {
        const piece = murAPeindre ? rooms.find((r) => r.id === murAPeindre.roomId) : null;
        const nom = piece?.name ? piece.name.toLowerCase() : 'la pièce';
        return (
          <PeintureSheet
            visible={!!murAPeindre && !!piece}
            nomPiece={nom}
            titre="Peindre ce mur"
            aide={`Côté ${nom} seulement : l’autre face garde sa teinte. En 3D, rien ne change au relevé.`}
            nuancier={[
              { cle: 'piece', nom: 'Comme la pièce', hex: hexDePeinture(piece?.peinture) ?? '#FFFCF6' },
              ...PEINTURES,
            ]}
            defaut="piece"
            choisie={murAPeindre ? piece?.accents?.[murAPeindre.wallId] ?? null : null}
            onChoisir={(cle) => {
              if (murAPeindre) {
                useScanStore.getState().setMurAccent(murAPeindre.roomId, murAPeindre.wallId, cle);
                haptic('leger');
              }
              setMurAPeindre(null);
            }}
            onClose={() => setMurAPeindre(null)}
          />
        );
      })()}

      {/* ---------- La couleur d'un meuble ---------- */}
      {(() => {
        const meuble = meubleATeinter ? objects.find((o) => o.id === meubleATeinter) : null;
        const nom = meuble ? frCategory(meuble.category ?? '').toLowerCase() : 'le meuble';
        return (
          <PeintureSheet
            visible={!!meuble}
            nomPiece={nom}
            titre={`Couleur : ${nom}`}
            aide="La teinte habille le meuble en 3D. Elle ne change rien au relevé."
            nuancier={TEINTES_MEUBLES}
            defaut={TEINTE_ORIGINE}
            choisie={meuble?.teinte ? cleDeTeinte(meuble.teinte) : null}
            onChoisir={(cle) => {
              if (meuble) {
                useScanStore.getState().setObjectTeinte(meuble.id, hexDeTeinte(cle));
                haptic('leger');
              }
              setMeubleATeinter(null);
            }}
            onClose={() => setMeubleATeinter(null)}
          />
        );
      })()}

      <FurnitureSheet
        visible={catalogue}
        quete={quete}
        onQuete={setQuete}
        titre={(() => {
          const o = remplacant ? objects.find((x) => x.id === remplacant) : undefined;
          return o ? `Remplacer « ${nomDuMeuble(o)} » par` : undefined;
        })()}
        familleConseillee={remplacant ? null : familleDeLaPiece(targetRoom?.name)}
        onClose={() => {
          setCatalogue(false);
          setRemplacant(null);
        }}
        onPick={(item) => {
          if (remplacant && objects.some((x) => x.id === remplacant)) {
            useScanStore.getState().remplacerMeuble(remplacant, item);
            setSelectedObjectId(remplacant);
            setRemplacant(null);
            setCatalogue(false);
            setQuete('');
            haptic('succes');
            return;
          }
          setRemplacant(null);
          placeObject(item);
        }}
        /* Maintenue, la tuile se tire jusque sur le plan : le catalogue
           s'efface, le meuble suit le doigt, et il atterrit où on le lâche. */
        // On remplace : la tuile se touche, elle ne se tire pas sur le plan.
        onGlisser={remplacant ? undefined : suivreLeMeuble}
        onLacher={remplacant ? undefined : lacherLeMeuble}
        poseValide={poseValide}
      />

      {/* ---------- Électricité : catalogue, puis le mur vu de face ---------- */}
      <ElecSheet
        visible={elecOpen}
        vue={elecView}
        wallId={elecWallId}
        focusX={elecWallId ? cibleDuRetour(elecWallId) : undefined}
        selectedId={elecSel}
        onSelect={setElecSel}
        // « Lier » depuis l'établi : on ferme, et le plan attend
        // l'interrupteur — le geste des lignes de spots.
        onLinkRequest={(id) => {
          setElecOpen(false);
          seulGeste('lien');
          setPendingLink(null);
          setPendingLienMur(id);
        }}
        onChoose={chooseKind}
        onClose={() => setElecOpen(false)}
        // L'appareil a changé de mur : l'établi suit sur le nouveau mur.
        onChangerDeMur={(id) => setElecWallId(id)}
      />

      {/* ---------- Renommage ---------- */}
      <RenameSheet
        visible={renaming}
        valeur={nameInput}
        onChange={setNameInput}
        onClose={() => setRenaming(false)}
        onRename={() => {
          renameCurrent(nameInput);
          setRenaming(false);
        }}
        onCopy={() => {
          saveAsCopy(nameInput);
          setRenaming(false);
        }}
      />
    </RetourGlisse>
  );
}


/**
 * La vignette d'un meuble du catalogue : son symbole de plan, vu de dessus,
 * à l'échelle de sa propre emprise.
 *
 * C'est le même tracé que sur le plan — on choisit donc en reconnaissant la
 * forme qu'on retrouvera, et non en lisant une liste de mots. Le nom passe
 * dessous, les cotes en plus petit encore.
 */
