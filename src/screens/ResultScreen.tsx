import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { constatsDeChute } from '../geometry/chute';
import { BackChevron } from '../components/BackChevron';
import { EnTetePage } from '../components/EnTetePage';
import { RetourGlisse } from '../components/RetourGlisse';
import { planJamaisEnregistre, rangerLeTravail } from '../ui/miseDeCote';
import { annoncer } from '../ui/annoncer';
import { ChoixOuverture } from '../components/ChoixOuverture';
import {
  ALLEGES_COURANTES,
  HAUTEURS_SOUS_PLAFOND,
  hauteursCourantes,
  largeursDuModele,
  pastilles,
  pastillesDeLargeur,
} from '../ui/cotesCourantes';
import {
  ActivityIndicator,
  Animated,
  Image,
  Easing,
  Platform,
  useWindowDimensions,
  View,
} from 'react-native';
import { Text } from '../components/Texte';
import { captureRef } from 'react-native-view-shot';
import { RoomScan, RoomScanVisite, type ObjectData } from 'react-native-room-scan';
import { PLAFOND_BARRE, useTheme } from '../theme';
import { getStyles } from './result/styles';
import { fr } from './result/format';
import { arrondiM2, frM2, GESTES, pluriel } from '../ui/mots';
import { AddRoomSheet } from './result/AddRoomSheet';
import { type RoomModel } from '../components/RoomChoice';
import { atterrir, volerLaPieceNeuve } from '../store/planEnVol';
import { TiroirDesPieces } from './result/TiroirDesPieces';
import { ceQuElleA, motDeLaPiece } from '../ui/motDeLaPiece';
import { PlanViergePage } from './result/PlanViergePage';
import { ElecSheet } from './result/ElecSheet';
import { ExistantSheet } from './result/ExistantSheet';
import { FichePieceSheet } from './result/FichePieceSheet';
import { ficheDeLaPiece, type CircuitConseille } from '../geometry/fichePiece';
import { ancrerElec } from '../geometry/viseur';
import { mursNetsDeLaPiece } from '../geometry/mursnets';
import { surfacesHabitables } from '../geometry/habitable';
import { accrocher, coinsDuMeuble, texteDeMesure } from '../geometry/regle';
import { MUR_RELEVE, PEINTURES, hexDePeinture } from '../ui/peintures';
import { teintesDuMeuble } from '../ui/couleurDuMeuble';
import { TEINTES_MEUBLES, TEINTE_ORIGINE, cleDeTeinte, hexDeTeinte } from '../ui/habillage';
import { DecorSheet, TOUCHEZ_UN_MUR } from '../components/DecorSheet';
import { vaDevantLaFenetre } from '../components/mur/articles';
import { accrochesSurUneBaie } from '../geometry/poserAuMur';
import { partageSaPlaque } from '../geometry/sansSuperposer';
import { PoserAuMur } from '../components/mur/PoserAuMur';
import { peutPoserAuMur, useMurEn3D, type MurTouche } from '../components/mur/useMurEn3D';
import { EclairageSheet } from '../components/EclairageSheet';
import { IdeesMeublesSheet } from '../components/IdeesMeublesSheet';
import { pieceDesIdees } from '../geometry/pieceAVivre';
import { LuminaireDuPlan } from '../components/LuminaireSheet';
import { ReglagesMeuble } from '../components/ReglagesMeuble';
import { HABILLAGES, reglagesDeLHabillage, type Habillage } from '../geometry/reglagesDuMeuble';
import { interrupteurAPoser, seRemplace } from '../geometry/pieceAEclairer';
import { poseDUneLampe } from '../geometry/uneLampe';
import { LaserSheet } from './result/LaserSheet';
import { ExportSheet } from './result/ExportSheet';
import { FurnitureSheet } from './result/FurnitureSheet';
import { PhotoSheet } from './result/PhotoSheet';
import { PeintureSheet } from './result/PeintureSheet';
import { Exploration } from '../components/Exploration';
import { FinBoutons, FinEnTete, FinSansMur, carteDeFin, dansLaCarteDeFin, direLePlafond, motsDeLaFin } from '../components/FinDuScan';
import { choixEnAttente, moinsBonQuAvant, useFinDuScan } from '../store/finDuScan';
import { cotesManquants } from '../geometry/manquants';
import { FERMETURE_DOFFICE, lotDe, quasiCertaine, type Fermeture } from '../geometry/fermetures';
import { cleDe, fermeturesDe, reparateur, type Reparation } from '../store/reparer';
import { voirEnRealiteAugmentee } from '../ui/realiteAugmentee';
import { RenameSheet } from './result/RenameSheet';
import { RoomNameSheet } from './result/RoomNameSheet';
import { redresserLePlan, Toolbar2D, Toolbar3D } from './result/ResultToolbar';
import { aRedresser } from '../geometry/mursDroits';
import {
  bandeDuPlan,
  FloorplanEditor,
  SuitLeDoigt,
  vueDroiteDuPlan,
  type VuePlan,
  type ViseurPlan,
} from '../components/FloorplanEditor';
import { tailleDeRepli, taillesPlusPetites } from '../geometry/taillesPlusPetites';
import {
  lacherUnMeuble,
  rentrerAuPlafond,
  type CadreEcran,
  type SalleCible,
} from '../geometry/lacher';
import { perceeDans } from '../geometry/apresLeGeste';
import { combienDeMurs, dUnSeulTenant, longueurDuMur, murEntier, pieceTouchee, unMorceau, type MurEntier } from '../geometry/murEntier';
import type { Pt } from '../geometry/floorplan';
import {
  copieDOuverture,
  hauteurMaxDe,
  largeurMaxDe,
  largeursPossibles,
  conseilDeLaPorte,
  largeursProposees,
  MOT_DEHORS,
  piecesOuvertes,
  motDeLaPlace,
  motDuDeplacement,
  motDuMaximum,
  ouvertureMesuree,
  placeDeLaPose,
} from '../geometry/placeDesOuvertures';
import { aDeuxVantaux, bat, estRond, ficheDe, glisse, modeleDe, panneauxDe, panneauxSuivants, type CleModele } from '../geometry/modelesOuvertures';
import { H_VERRE, Verre } from '../components/Verre';
import { BORD } from '../components/BarreDuPlan';
import { Presse } from '../components/Presse';
import { LampeBar } from '../components/LampeBar';
import { estUneLampe, lampesDeLaPiece, lesAppliques, lesLampes, nomDeLaLampe } from '../geometry/lampes';
import { CeilingBar } from '../components/CeilingBar';
import { enParole, ObjectBar } from '../components/ObjectBar';
import { SelectionMeublesBar } from '../components/SelectionMeublesBar';
import { TraceMursBar, motDEpaisseur } from '../components/TraceMursBar';
import { pointALaLongueur, type Accroche, type DepartDuMur, type Visee } from '../geometry/traceMurs';
import { creerFilDuTrace } from '../ui/filDuTrace';
import { estVerrouille } from '../geometry/alignement';
import { avecSesChaises, sansLesChaises } from '../geometry/tablee';
import { estUnCaisson } from '../geometry/caisson';
import { calerDansLaNiche } from '../geometry/niche';
import { pieceDuMeuble, piecesALEcran, seVoit, type PlanALEcran } from '../geometry/pieceDuMeuble';
import { completerAuxNormes, corrigerConstat, direLaSuite, motDeLUsage, poserAuxNormes } from '../geometry/auto';
import { ControlePastille } from '../components/ControlePastille';
import { entrepriseAImprimer, useEntreprise } from '../store/entreprise';
import { RoomBar } from '../components/RoomBar';
import { AnimationDeMesure } from '../components/AnimationDeMesure';
import { StripBar } from '../components/StripBar';
import { IconeDuMeuble } from '../components/IconeDuMeuble';
import {
  BoutonMode,
  ECART_DOCK,
  H_DOCK,
  L_BOUTON_MODE,
} from '../components/ToolPill';
// Une icône, un module : l'import groupé de Lucide faisait entrer ses
// quelque 1 770 icônes dans l'application, évaluées à l'ouverture du plan.
import Svg, { Path as Trace } from 'react-native-svg';
import { SOLAIRES } from '../ui/solaires';
import { deLaBaie, typeDeMenuiserie } from '../geometry/menuiseries';
import { ICONE_BOUGER, ICONE_COULISSE, ICONE_EPAISSEUR, ICONE_MESURES, ICONE_MIROIR, ICONE_PANNEAUX, ICONE_PINCEAU, ICONE_PLACER } from '../ui/iconesOuvertures';
import { NATURES_MUR, estDevinee, natureCourte, natureDe } from '../geometry/natureMurs';
import { fenetresAVolet, NOM_DU_VOLET, voletDe, voletsPossibles, voletSuivant } from '../geometry/volets';
import { bordsDuBalcon, estUnBalcon, hauteurVisible } from '../geometry/gardecorps';
import { ouCouper } from '../geometry/couperLeMur';
import { motDuPlafond, resteASaHauteur } from '../geometry/sousLePlafond';
import { PastilleNature } from '../components/PastilleNature';
import {
  DEFAULT_VIEW3D,
  Iso3DView,
  type CommandesDeLaMaquette,
  type PassageDeLaMaquette,
  type View3DParams,
} from '../components/Iso3DView';
import {
  estCadree,
  memeCadrage,
  recadree,
  vueDOuverture,
  vueEntre,
  vueRecentree,
  vueSurLePlan,
  type CadrageDuPlan,
  type CadreDeLaMaquette,
} from '../ui/vueMaquette';
import { departDesNoms, PASSAGE } from '../ui/passageMaquette';
import { suivreOuverture } from '../ui/ouvertures3d';
import { useAttenteDite, usePlusLongQuePrevu } from '../ui/premiereImage';
import { LA_3D_TARDE, MotDeLAttente, PREPARATION_DE_LA_3D, PiecesQuiRespirent } from '../components/AttenteDeLa3D';
import { dureeDuMouvement, reduireLesAnimations, useReduceMotion } from '../ui/useReduceMotion';
import {
  fitsInRoom,
  meubleDansLaPiece,
  posesDeMur,
  posesEnT,
  normaleSortante,
  murNeufCote,
  coupeDePiece,
  ecartsDuMeuble,
  ecartEnClair,
  facesDesMurs,
  roomOf,
  placerAuPlusPres,
  type SaisieCoupe,
  type SaisieOuverture,
  EPAISSEURS,
  epaisseurDe,
  estGardeCorps,
  type PoseDeMur,
  type SaisieMurNeuf,
  cadreDuTrace,
  planFrameAngle,
  WALL_T,
  filtrerAuNiveau,
  altitudesDesNiveaux,
  nomDuNiveau,
  abregerNiveau,
  niveauDe,
  pointOnSeg,
  niveauxPresents,
  murPorteurDe,
  type WallSeg,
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
  retraitDuBout,
} from '../geometry/floorplan';
import { hasCapturedColors, pointInPolygon } from '../geometry/appearance';
import { planRoutes } from '../geometry/elecplan';
import { implanter } from '../geometry/existant';
import { constatsDuLogement, listeDuLogement } from '../geometry/listedulogement';
import { pointMarks } from '../geometry/schema';
import {
  wetZones,
} from '../geometry/volumes';
import { buyingList, pullSchedule } from '../geometry/conduits';
import { meridienneDe, nomDuMeuble } from '../geometry/furniture';
import { phraseDuRetenu, type Retenu } from '../geometry/cederLaPlace';
import { avecSonNom, commeCeluiDuDessous, nomDansLaPile } from '../geometry/empiles';
import { pieceDuMeubleDansLePlan } from '../geometry/exploration';
import {
  battantsDesPortes,
  dansLeBattant,
  departagerLesGenes,
  direDeTravers,
  meublesQuiBloquent,
  nomDeLaPorte,
  passageDuMeuble,
} from '../geometry/passage';
import { portesAScanner } from '../geometry/diagnosticPlan';
import { attenduIci, porteurDe, porteurs, sePose } from '../geometry/posesSurMeubles';
import { familleDeLaPiece, familleDuMeuble, seFixeAuMur, type CatalogItem } from '../geometry/catalogue';
import { buildObj, buildObjMaison, objFilename } from '../export/model3d';
import { checkPlan } from '../geometry/diagnostics';
import {
  checkElectrical,
  estUnManque,
  planCircuits,
  marquerCuisines,
  priseDeCuisine,
  plansDeTravailParMur,
  logementEntier,
  constatsDePose,
  fixturePlacement,
  alimentationsAPrevoir,
  nombreDePrincipales,
  surfaceDesPieces,
  avecEauRelevee,
  materialList,
  volumesDesAppareils,
  roomInputsOf,
  wallToRooms,
  cuisineSansPlaque,
  estCuisine,
} from '../geometry/nfc15100';
import { TableauFiniSheet } from '../components/TableauFiniSheet';
import { useTableauDeReference } from '../store/tableauDeReference';
import { circuitsDuLogement, piecesComprises } from '../geometry/tableauFini';
import { buildMaterialPdf, materialFilename, toBase64 } from '../export/pdf';
import { baiesDuMetre, buildMetreCsv, metreFilename, meublesDuMetre, type RoomMetre } from '../export/csv';
import { piecesAPlacer } from '../geometry/accroche';
import { rectangleDe } from '../geometry/retailler';
import { mentionProvisoire } from '../ui/pieceACote';
import { buildDxf, dxfFilename } from '../export/dxf';
import {
  FIXTURES,
  COMMANDES_MURALES,
  interiorSide,
  wallFace,
  faceXofT,
  type Fixture,
  seCommande,
  type FixtureKind,
  pieceDuCote,
} from '../geometry/electrical';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NOM_PIECE_MAX, cleDuDernierRetour, duReleve, meublesDuDernierRetour, niveauDeDepart, nomDeCopie, nomDePieceLibre, useScanStore, type TraceEnCours } from '../store/scanStore';
import { useAccountStore, useImageSansLogo } from '../store/accountStore';
import { demarrerComplement, demarrerEtage, lancerUnScan, recalculerLesPieces, refaireLeReleve, continuerAvecCePlan, reprendreLePlanDAvant } from '../native/useRoomScan';
import { DiagnosticSheet, TOUT_POSER, type Constat } from '../components/DiagnosticSheet';
import { EnAttente, H_CONSIGNE } from '../components/PendingPill';
import {
  CEILINGS,
  spreadPoints,
  type CeilingKind,
  type SpotAxis,
} from '../geometry/ceiling';
import { haptic } from '../ui/haptic';
import { nomEnClair } from '../ui/nomDuPlan';
import { annoncerAccesPhotos, prendreUnePhoto } from '../ui/photos';
import { CeilingIcon } from '../components/CeilingIcon';
import { lesMeublesHauts, rubanLeLongDuMur, rubanQuiTient, rubanSousLesMeubles } from '../geometry/ruban';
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
import { estEquipe } from '../geometry/origineDesLampes';
import { numeroNeuf } from '../geometry/numeroNeuf';
import { useModeElec, useUsage } from '../store/usage';
import { usePremieresFois } from '../store/premieresFois';
import { useEnVol, useFigePendantLeGeste } from '../store/geste';
import { leveePourLaFiche } from '../ui/leveePourLaFiche';
import { ICONE_TOURNER } from '../ui/iconesOuvertures';
import { direLeRetour, phraseDejaLa, phraseDeLaPose, phraseDeLaTaille, phraseDuRetrait, tropGrandPourLaPiece } from '../store/libelleDuGeste';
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


/**
 * Le nom d'un niveau sur son onglet : « RDC », « 1er étage », « Sous-sol ».
 * Le rez-de-chaussée s'abrège (le mot entier ne tient pas à côté de deux
 * autres) ; les étages se disent en clair — « R+1 » ne se lit que quand on
 * sait déjà.
 */
export function nomCourtDuNiveau(n: number): string {
  return n === 0 ? 'RDC' : nomDuNiveau(n);
}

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
 * geste pour elle.
 */
function PastilleRecadrer() {
  const recadrer = useRecadrage((s) => s.recadrer);
  if (!recadrer) return null;
  return (
    <RondDeVerre
      icone={SOLAIRES.centrer}
      label="Recadrer"
      indice="Remettre le plan droit et entier à l’écran"
      onPress={() => {
        haptic('leger');
        recadrer();
      }}
    />
  );
}

/** Un rond de verre et son icône : la touche isolée de la ligne de vue. */
function RondDeVerre({
  icone,
  label,
  indice,
  actif = false,
  testID,
  onPress,
}: {
  icone: string;
  label: string;
  indice?: string;
  actif?: boolean;
  testID?: string;
  onPress: () => void;
}) {
  const c = useTheme();
  const styles = getStyles(c);
  return (
    <Verre>
      <Presse
        testID={testID}
        style={styles.rond}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={indice}
        accessibilityState={{ selected: actif }}
        accessibilityShowsLargeContentViewer
        accessibilityLargeContentTitle={label}
        onPress={onPress}>
        <Svg width={20} height={20} viewBox="0 0 24 24">
          <Trace d={icone} fill={actif ? c.blue : c.ink} fillRule="evenodd" />
        </Svg>
      </Presse>
    </Verre>
  );
}

/**
 * REVENIR, REFAIRE — chacun ne paraît que s'il a quelque chose à faire
 * (décision du patron, 30 décembre : deux flèches grises ne servaient à rien).
 * Leur PLACE, elle, est gardée : une flèche qui arrive ne pousse rien, et
 * « Refaire » ne vient jamais sous le doigt qui répète « Annuler ».
 */
function RetoursEnArriere({
  peutAnnuler,
  peutRefaire,
  onAnnuler,
  onRefaire,
  debout = false,
}: {
  peutAnnuler: boolean;
  peutRefaire: boolean;
  onAnnuler: () => void;
  onRefaire: () => void;
  debout?: boolean;
}) {
  const c = useTheme();
  const styles = getStyles(c);
  /* Une flèche au trait : la silhouette pleine du jeu d'icônes, un pavé percé,
     pesait plus lourd que tout le reste de la ligne. */
  const touche = (label: string, icone: string, onPress: () => void) => (
    <Presse key={label} style={styles.rond} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
      <Svg width={21} height={21} viewBox="0 0 24 24">
        <Trace d={icone} fill="none" stroke={c.ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Presse>
  );
  const utile = peutAnnuler || peutRefaire;
  const immobile = useReduceMotion();
  const vie = useRef(new Animated.Value(utile ? 1 : 0)).current;
  useEffect(() => {
    if (immobile || !utile) {
      vie.setValue(utile ? 1 : 0);
      return;
    }
    const anim = Animated.timing(vie, { toValue: 1, duration: 180, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [utile, immobile, vie]);
  // « Refaire » seul reste à SA place, la seconde.
  const seconde = !peutAnnuler && (debout ? styles.secondeDebout : styles.seconde);
  return (
    <View testID="retours" pointerEvents="box-none" style={debout ? styles.retoursDebout : styles.retours}>
      {utile && (
        <Animated.View style={[{ opacity: vie }, seconde]}>
          <Verre style={debout ? styles.capsuleDebout : styles.capsule}>
            {peutAnnuler && touche('Annuler', 'M9 5 4 10l5 5M4 10h10.5a5.5 5.5 0 0 1 0 11H11', onAnnuler)}
            {peutRefaire && touche('Rétablir', 'M15 5l5 5-5 5M20 10H9.5a5.5 5.5 0 0 0 0 11H13', onRefaire)}
          </Verre>
        </Animated.View>
      )}
    </View>
  );
}

/** Une capsule de verre qui porte une icône et son mot. */
function PiluleDeVerre({
  icone,
  mot,
  label = mot,
  indice,
  onPress,
}: {
  icone: string;
  mot: string;
  label?: string;
  indice?: string;
  onPress: () => void;
}) {
  const c = useTheme();
  const styles = getStyles(c);
  return (
    <Verre>
      <Presse
        style={styles.pilule}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={indice}
        accessibilityShowsLargeContentViewer
        accessibilityLargeContentTitle={mot}
        onPress={onPress}>
        <Svg width={18} height={18} viewBox="0 0 24 24">
          {/* `bleuTexte` : en sombre, le bleu des boutons pâlit sur le gris d'une capsule (2,3). */}
          <Trace d={icone} fill={c.bleuTexte} fillRule="evenodd" />
        </Svg>
        <Text style={styles.piluleTexte} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE}>
          {mot}
        </Text>
      </Presse>
    </Verre>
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

/** « 2 panneaux », « 4 portes » : le mot suit la façade. */
const motDesPanneaux = (o: WallSeg) => `${panneauxDe(o)} ${o.battant ? 'porte' : 'panneau'}${panneauxDe(o) > 1 ? (o.battant ? 's' : 'x') : ''}`;
const enMinuscule = (mot: string) => mot.charAt(0).toLowerCase() + mot.slice(1);
/** Dans la carte de fin de scan : l'air autour du plan, et la place de la bascule 2D/3D dessous. */
/** Ce qu'un bouton du contrôle vient de faire, à côté de son « Annuler ». */
const direLaReparation = (fix: Constat['fix']): string => {
  switch (fix?.type) {
    case 'reparer': return fix.dit;
    case 'hauteur': return 'Appareil remis à hauteur.';
    case 'linteau': return 'Baie remontée.';
    case 'remettre': return fix.wallIds.length > 1 ? 'Un seul mur à la place des deux.' : 'Mur retiré.';
    case 'poser': return `Posé : ${FIXTURES[fix.kind].label}.`;
    case 'plafond': return `Posé : ${CEILINGS[fix.kind].label}.`;
    default: return 'C’est corrigé.';
  }
};

const MARGES_DE_FIN = { haut: 14, bas: 66 };
const MARGES_SEUL = { haut: 14, bas: 14 };
/**
 * LE PLAN NE SE REDESSINE QU'UNE FOIS EN QUITTANT LA PAGE DE FIN DE SCAN. Il
 * change d'abord de réglages, puis de taille, une image plus tard : il se
 * dessinait deux fois, dont une pour rien (30 pièces, au banc). Tenu, il
 * garde son image jusqu'à ce que son nouveau cadre soit connu.
 */
const PlanTenu = React.memo(
  ({ children }: { tenu: boolean; children: React.ReactElement }) => children,
  (_, apres) => apres.tenu,
);
PlanTenu.displayName = 'PlanTenu';
/** Sur cette page le plan se regarde : on le déplace, on le zoome, rien ne s'ouvre. */
const REGARDER = {
  onSelectWall: () => {},
  onSelectOpening: undefined,
  onSelectRoom: undefined,
  onSelectObject: undefined,
  onEditRoomName: undefined,
  onSelectPhoto: undefined,
  onSelectFixture: undefined,
  onSelectCeiling: undefined,
  onSelectNote: undefined,
  onSelectMesure: undefined,
  toucherOuvre: false,
};

export function ResultScreen() {
  /**
   * CE QUE LE SYSTÈME OCCUPE EN HAUT ET EN BAS, et qu'on lui laisse.
   *
   * La barre d'outils touchait le bord : sur un iPhone récent, l'indicateur
   * d'accueil traversait les mots « Meubles » et « Surfaces ». Toutes les
   * applications réservent cette bande ; on fait pareil, en la demandant au
   * système plutôt qu'en la codant en dur.
   */
  const marges = useSafeAreaInsets();
  /** L'en-tête flotte sur le plan : où il commence, où il finit. */
  const hautTete = Math.max(marges.top, 20) + 4;
  const basTete = hautTete + H_VERRE;
  /*
    UNE SAUVEGARDE PERDUE SE DIT TOUT DE SUITE.

    Le stockage d'un téléphone se remplit, et un relevé chargé en photos peut
    ne pas s'écrire. L'échec était avalé en silence : on repartait du chantier
    en croyant son dossier enregistré. C'est le seul défaut de cette
    application qui pouvait coûter une visite entière.
  */
  const panne = useScanStore((st) => st.panne);
  /** Une écriture a raté : la consigne dit « touchez Enregistrer », il reste donc là. */
  const [ecritureRatee, setEcritureRatee] = useState(false);
  useEffect(() => {
    if (!panne) return;
    setEcritureRatee(true);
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
  const { width: winLargeur, height: winHauteur, fontScale } = useWindowDimensions();
  /*
    LES ÉTAGES DE L'HABILLAGE, DU PIED VERS LE HAUT — choix du patron sur
    maquette. La barre et son bouton bleu ; la ligne de vue (2D/3D, Visiter,
    ou les retours en arrière en édition) ; les niveaux et « Enregistrer »
    quand il y en a. Plus rien ne se tient contre le bord droit du plan.

    La barre descend plus bas que la marge du système : l'indicateur
    d'accueil n'occupe que les treize derniers points.
  */
  const ligneOutils = Math.max(marges.bottom - 6, 12);
  const ligneVue = ligneOutils + H_DOCK + ECART_DOCK;
  const ligneHaute = ligneVue + H_VERRE + ECART_DOCK;
  const tousLesMurs = useScanStore((s) => s.walls);
  const tousLesMeubles = useScanStore((s) => s.objects);
  const scanName = useScanStore((s) => nomEnClair(s.scanName));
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
  const setObjectHeight = useScanStore((s) => s.setObjectHeight);
  const mergeRooms = useScanStore((s) => s.mergeRooms);
  const splitRoom = useScanStore((s) => s.splitRoom);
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
  const reference = useTableauDeReference();
  // Ses rangées disent où sont ses manettes : c'est elles que le contrôle mesure.
  const rangeesDuTableau = reference.tableau ? implanter(reference.tableau).rangees : undefined;
  // À quoi sert chaque pièce se lit dans ses meubles ; le doigt qui en tient un n'y change rien.
  const aComprendre = useFigePendantLeGeste(useMemo(() => ({ murs: tousLesMurs, pieces: toutesLesPiecesDuLogement, meubles: tousLesMeubles }), [tousLesMurs, toutesLesPiecesDuLogement, tousLesMeubles]));
  const piecesDuLogement = useMemo(() => piecesComprises(aComprendre.murs, aComprendre.pieces, aComprendre.meubles), [aComprendre]);
  const logement = useMemo(
    () => ({ ...logementEntier(piecesDuLogement, tousLesAppareils, toutLePlafond), rangees: rangeesDuTableau }),
    [piecesDuLogement, tousLesAppareils, toutLePlafond, rangeesDuTableau],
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
  /**
   * L'air où le plan se cadre : entre l'en-tête et la ligne de vue — ou la
   * rangée des niveaux, posée au-dessus, qui cachait un coin de la maison.
   */
  const aPlusieursNiveaux = niveaux.length > 1;
  // La carte du tracé monte plus haut que la ligne de vue, et davantage en
  // gros texte : mesurée, pour qu'aucun coin ne se pose dessous.
  const [carteDuTrace, setCarteDuTrace] = useState(0);
  const basDuTrace = carteDuTrace > 0 ? ligneOutils + carteDuTrace + 8 : 0;
  /** Le tiroir des pièces (choix 50) : ouvert, et ce qu'il prend en bas de l'écran. */
  const [tiroir, setTiroir] = useState(false);
  const [hTiroir, setHTiroir] = useState(0);
  const margesDuPlan = useMemo(
    () => ({
      // Tiroir ouvert : le bandeau de la pièce posée en haut, « Annuler » en bas, et les poignées entre les deux.
      haut: basTete + (tiroir ? 58 : 10),
      tenues: tiroir,
      bas: tiroir && hTiroir > 0 ? hTiroir + H_VERRE + ECART_DOCK : ligneHaute + (aPlusieursNiveaux ? H_VERRE + ECART_DOCK : 0),
    }),
    [basTete, ligneHaute, aPlusieursNiveaux, tiroir, hTiroir],
  );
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
  const poserUnePiece = useScanStore((s) => s.poserUnePiece);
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
  const setModeleOuverture = useScanStore((s) => s.setModeleOuverture);
  const addObject = useScanStore((s) => s.addObject);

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
   * RETIRER UN MEUBLE SE DIT, SANS DEMANDER — verrouillé ou non : le message
   * le nomme et porte « Annuler », comme pour un mur (voir `phraseDuRetrait`).
   */
  const retirerDesMeubles = (ids: string[], retirer: () => void) => {
    const texte = phraseDuRetrait(objects.filter((o) => ids.includes(o.id)), { tous: objects, sol: solDesMurs(walls), rooms });
    retirer();
    direRetire(texte);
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
  const reset = useScanStore((s) => s.reset);
  const teinte = useTheme();
  const styles = getStyles(teinte);
  /** La place du bouton bleu, et un vrai blanc : tout s'arrête avant lui. */
  const garde = BORD + L_BOUTON_MODE + ECART_DOCK;
  const stylesBarres = useMemo(
    () => ({
      ...styles,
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
    [styles, ligneOutils, garde, winLargeur],
  );


  /** Le panneau « Afficher », posé sur la barre : voir `PanneauAfficher`. */
  const [afficher, setAfficher] = useState(false);
  /*
    LE PLAN SE POUSSE POUR LE PANNEAU — on y règle ce que le plan montre :
    encore faut-il le voir. Il monte de la moitié de ce que le panneau prend
    en plus de la ligne de vue, et redescend en le fermant. Une simple
    translation native : le cadrage qu'on avait choisi ne bouge pas.
  */
  const [hPanneau, setHPanneau] = useState(0);
  const pousse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(pousse, {
      // Au plus un dixième de l'écran : sur un petit iPhone, il passerait sous l'en-tête.
      toValue: afficher ? -Math.min(winHauteur * 0.1, Math.max(0, hPanneau - H_VERRE - ECART_DOCK) / 2) : 0,
      duration: dureeDuMouvement(240),
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [afficher, hPanneau, pousse, winHauteur]);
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
  /*
    CE QUI VIENT D'ÊTRE POSÉ, ET POURQUOI, SE LIT SUR LE PLAN : un mot à côté de
    chaque plaque, jusqu'à ce qu'on touche un appareil. « Annuler » retire les
    appareils : leurs mots, rangés par appareil, s'en vont avec eux.
  */
  const [venuesDePoser, setVenuesDePoser] = useState<{ mots: Map<string, string>; rapport: string[] } | null>(null);
  /** Le plan tel que la pose l'a laissé : tant que rien n'y bouge, la refaire ne poserait rien. */
  const poseAuBout = useRef<unknown[]>([]);
  const ceQuiDecideDeLaPose = () => {
    const s = useScanStore.getState();
    return [s.fixtures, s.ceiling, s.objects, s.walls, s.openings];
  };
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
  /** La porte que la pièce posée vient de recevoir, dans le catalogue. */
  const [porteAChanger, setPorteAChanger] = useState<{ id: string; modele: CleModele } | null>(null);
  const [choixPorte, setChoixPorte] = useState(false);
  /** La pièce annulée, la porte retirée : le bandeau qui en parlait s'en va, son bouton n'ouvrirait rien. */
  const dite = useRef<{ piece: string; entree: string | null } | null>(null);
  useEffect(() => {
    const d = dite.current;
    if (d && (!rooms.some((r) => r.id === d.piece) || (d.entree && !openings.some((o) => o.id === d.entree)))) {
      dite.current = null;
      useAstuce.getState().retirer('piece');
    }
  }, [rooms, openings]);
  /** CE QUI A VRAIMENT ÉTÉ POSÉ, et de quoi le reprendre. */
  const direLaPiecePosee = useCallback((id: string) => {
    const st = useScanStore.getState();
    const nom = st.rooms.find((r) => r.id === id)?.name ?? '';
    const seule = st.rooms.filter((r) => niveauDe(r) === st.niveauCourant).length === 1;
    const quoi = ceQuElleA(st, id);
    /*
      SA PORTE SE CHOISIT JUSTE APRÈS, D'UN APPUI, et rien ne le demande — retour
      du patron sur iPhone : « on ne m'a pas demandé quelle porte je voulais ».
      « Annuler » est déjà dans l'en-tête ; il ne revient ici que s'il n'y a pas de porte à changer.
    */
    const { entree } = quoi;
    const { adaptee } = st;
    if (adaptee) useScanStore.setState({ adaptee: null });
    astuce([motDeLaPiece(nom, quoi, { seule }), adaptee?.id === id && adaptee.mot].filter(Boolean).join('. '), {
      icone: 'room',
      famille: 'piece',
      action: entree
        ? {
            label: quoi.porte ? 'Changer la porte' : 'Mettre une porte',
            faire: () => {
              const { openings: la, walls: murs } = useScanStore.getState();
              const o = la.find((x) => x.id === entree);
              if (!o) return;
              setPorteAChanger({ id: o.id, modele: modeleDe(o, murPorteurDe(o, murs.filter((w) => niveauDe(w) === niveauDe(o))).sol) });
              setChoixPorte(true);
            },
          }
        : { label: 'Annuler', faire: () => useScanStore.getState().undo() },
    });
    dite.current = { piece: id, entree };
  }, []);
  /*
    LE DÉPLACEMENT DE LA PIÈCE CHOISIE, STABLE — il était écrit en ligne,
    neuf à chaque rendu. Le plan relaie de toute façon le rappel À JOUR
    (voir l'enveloppe de `FloorplanEditor`) ; celui-ci est le plus sollicité,
    et il ne change qu'avec la pièce choisie.
  */
  const deplacerLaPiece = useCallback(
    (dx: number, dz: number, aimant?: boolean) => {
      if (!selectedRoomId) return;
      const seule = aimant && !ceQuElleA(useScanStore.getState(), selectedRoomId).accolee;
      moveRoom(selectedRoomId, dx, dz, aimant);
      // Posée à côté, la voilà contre un mur : sa porte et sa fenêtre viennent d'arriver.
      const st = useScanStore.getState();
      const elle = st.rooms.find((r) => r.id === selectedRoomId);
      if (seule && elle?.baiesPosees && ceQuElleA(st, selectedRoomId).accolee) direLaPiecePosee(selectedRoomId);
    },
    [selectedRoomId, moveRoom, direLaPiecePosee],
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
  const existant = useScanStore((s) => s.existant);
  const reperes = useScanStore((s) => s.reperes);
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
  const [view3d, setView3d] = useState<View3DParams>(DEFAULT_VIEW3D);
  const view3dRef = useRef(view3d);
  view3dRef.current = view3d;
  /*
    LE PLAN DEVIENT MAQUETTE SANS BOUGER — demande du patron (30/12/2026) : « le
    plan 3D doit se construire sans changer l'inclinaison […] pour que le noir du
    2D suive le noir du 3D ». La maquette se prépare SOUS le plan, vue du dessus, à
    la même échelle et au même endroit ; prête, le plan s'efface et le logement se
    déplie sous le noir de ses murs, qui n'a pas bougé d'un pixel. Au retour, le
    chemin inverse : elle revient à plomb, se replie, et le plan reparaît.
  */
  const [passage, setPassage] = useState<PassageDeLaMaquette | 'retour' | null>(null);
  const passageRef = useRef(passage);
  passageRef.current = passage;
  /** Tenue ici aussi : deux appuis d'affilée n'attendent pas un rendu entre les deux. */
  const passerA = (p: typeof passage) => {
    passageRef.current = p;
    setPassage(p);
  };
  // Combien de temps « 3D » a fait attendre : rien, si la maquette était prête.
  const passageDavant = useRef(passage);
  useEffect(() => {
    const avant = passageDavant.current;
    passageDavant.current = passage;
    if (passage === 'monte' && avant === null) suivreOuverture('3d').image();
    if (passage !== 'attente') return;
    const ouverture = suivreOuverture('3d');
    return () => (passageRef.current === 'monte' ? ouverture.image() : ouverture.quitter());
  }, [passage]);
  // Le plan est encore là, mais « 3D » est allumé : on dit qu'elle se prépare (`AttenteDeLa3D`).
  const attenteDite = useAttenteDite(passage === 'attente', vue === '3d');
  const maquetteTarde = usePlusLongQuePrevu(passage === 'attente');
  // La teinte s'efface avec le plan, au lieu de sauter quand la 3D part.
  const teintee = useRef(false);
  teintee.current = attenteDite || (teintee.current && passage === 'monte');
  const voilePlan = useRef(new Animated.Value(1)).current;
  /** Les cotes et les noms posés sur la maquette. */
  const voileNoms = useRef(new Animated.Value(0)).current;
  const maitre = useRef<CommandesDeLaMaquette | null>(null);
  /** Le rang du passage en cours : la fin d'un passage repris ne compte plus. */
  const rangDuPassage = useRef(0);
  const cadragePlan = useRef<CadrageDuPlan | null>(null);
  const cadre3d = useRef<CadreDeLaMaquette | null>(null);
  /** Où la 3D s'est ouverte. Cadrée ainsi, tournée ou non, rien à recentrer. */
  const ouverte3d = useRef<View3DParams | null>(null);
  /*
    LA MAQUETTE SE PRÉPARE PENDANT QU'ON REGARDE LE PLAN — relevé du patron
    (30/12/2026) : « améliorer la fluidité, la rapidité du passage du 2D en 3D.
    On voit le temps de chargement ». Tout se bâtissait APRÈS l'appui. Le plan au
    repos, elle se monte dessous, à plat et invisible ; « 3D » n'a plus qu'à la
    déplier. Une retouche du plan la retire, le repos suivant la refait.
  */
  const plan3d = useMemo(
    () => ({}),
    // Un jeton neuf dès que ce qu'elle montre change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tousLesMurs, toutesLesOuvertures, tousLesMeubles, toutesLesPieces, toutLAppareillage, toutLePlafond, niveauCourant],
  );
  const plan3dRef = useRef(plan3d);
  plan3dRef.current = plan3d;
  const [preparee, setPreparee] = useState<object | null>(null);
  /** Sa première image est faite : le passage peut partir sans attendre. */
  const imagePrete = useRef(false);
  /** Le doigt sur le plan : on ne prépare rien sous un geste. */
  const doigtSurLePlan = useRef({ pose: false, vers: 0 });
  /** Le dernier dessin de la maquette endormie : rien ne la redessine sous le plan. */
  const endormie = useRef<React.ReactElement | null>(null);
  /**
   * LE PLAN RESTE MONTÉ SOUS LA 3D, invisible et immobile — demande du patron
   * (31/12/2026) : le défaire et le refaire à chaque passage prenait le temps du
   * mouvement. Le retour le trouve prêt, comme l'aller trouve la maquette.
   */
  const [planGarde, setPlanGarde] = useState(false);
  const minuteurs = useRef<ReturnType<typeof setTimeout>[]>([]);
  const plusTard = (f: () => void, ms: number) => {
    minuteurs.current.push(setTimeout(f, ms));
  };
  useEffect(() => () => minuteurs.current.forEach(clearTimeout), []);
  const recevoirCadre = useCallback((cadre: CadreDeLaMaquette) => {
    cadre3d.current = cadre;
    if (passageRef.current === 'attente' && cadragePlan.current) setView3d(vueSurLePlan(cadragePlan.current, cadre));
    // En 3D, un autre étage ou une pièce seule : cadrée comme à l'ouverture, la vue le reste.
    const avant = ouverte3d.current;
    if (!avant || passageRef.current !== null || !seuleEn3d.current) return;
    const neuve = vueDOuverture(avant.theta, cadre, bande3d.current(cadre.layout.h));
    const v = recadree(view3dRef.current, avant, neuve);
    if (!v) return;
    ouverte3d.current = neuve;
    if (!memeCadrage(v, view3dRef.current)) setView3d(v);
  }, []);
  /** La maquette à l'écran, sans rien devant : ni le plan, ni un mur qu'on garnit. */
  const seuleEn3d = useRef(false);
  /** Entre les boutons du haut et ceux du bas : là où le plan se cadre, la maquette aussi. */
  const bande3d = useRef((h: number) => ({ haut: 0, utile: h }));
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
  const commeOuverte = !!ouverte3d.current && memeCadrage(view3d, vueRecentree(view3d, ouverte3d.current));
  const memoriserVuePlan = useCallback((v: VuePlan) => {
    vuePlanRef.current = v;
  }, []);
  const releve = useRef<ReturnType<typeof setInterval> | null>(null);
  /** Où mène le mouvement en cours. */
  const vueVisee = useRef<View3DParams | null>(null);
  /** Un relèvement est demandé, dès que la vue 3D paraîtra. */
  const attendReleve = useRef(false);
  useEffect(() => () => {
    if (releve.current) clearInterval(releve.current);
  }, []);
  /** À plat : la 3D est alors exactement le plan. */
  const TILT_PLAN = 1;
  /**
   * D'UNE VUE À L'AUTRE, d'un seul mouvement : le plan se relève ET tourne de
   * trois quarts. Resté de face, le logement s'ouvrait sur une façade plate —
   * vu sur les captures de l'iPhone, l'image la moins flatteuse de toutes.
   */
  const allerVers = (vers: View3DParams, duree: number, fini?: () => void) => {
    if (releve.current) clearInterval(releve.current);
    releve.current = null;
    if (reduireLesAnimations()) {
      setView3d(vers);
      fini?.();
      return;
    }
    const de = view3dRef.current;
    const t0 = Date.now();
    vueVisee.current = vers;
    releve.current = setInterval(() => {
      const t = Math.min(1, (Date.now() - t0) / duree);
      // Départ franc, arrivée douce : le geste d'un plan qu'on relève.
      setView3d(t >= 1 ? vers : vueEntre(de, vers, 1 - Math.pow(1 - t, 3)));
      if (t >= 1) {
        if (releve.current) clearInterval(releve.current);
        releve.current = null;
        fini?.();
      }
    }, 16);
  };
  /** Le plan tel qu'on l'a laissé, vu par la caméra 3D : à plat, même cadrage. */
  const vueAPlat = (): View3DParams => ({
    theta: (vuePlanRef.current.rot * 180) / Math.PI,
    tilt: TILT_PLAN,
    zoom: vuePlanRef.current.zoom,
    ox: vuePlanRef.current.ox,
    oy: vuePlanRef.current.oy,
  });
  /**
   * ELLE S'INCLINE, ET RIEN NE LE DISAIT — contrôle « compréhension » : posée à
   * plat sur le plan, la maquette passait pour une photo. Un glissé vers le bas
   * ne faisait rien, de côté elle tournait à plat. Dit une seule fois.
   * Depuis qu'elle s'ouvre déjà inclinée (vote 96), ce qui reste à dire est
   * qu'on en fait le tour.
   */
  const direCommentIncliner = () => {
    // La page de fin de scan ne montre aucun message : « Continuer » le dira, si l'on reste en 3D.
    if (useFinDuScan.getState().fin) return;
    const vues = usePremieresFois.getState();
    if (!vues.estNeuve('incliner')) return;
    vues.marquer('incliner');
    astuce('Glissez pour tourner autour.', { icone: 'model', famille: 'incliner' });
  };
  /**
   * DE RETOUR SUR LE PLAN, TOUT LE LOGEMENT REVIENT — même contrôle : une pièce
   * isolée le restait en silence, et la 3D rouvrait sur elle seule, dans un
   * coin de l'écran, comme si le logement avait disparu.
   */
  const poserSurLePlan = () => {
    // Elle reste montée sous le plan : revenir en 3D est immédiat.
    if (RoomScanVisite) setPreparee(plan3dRef.current);
    // Le mot qui apprend à l'incliner ne vaut plus rien sur le plan.
    if (useAstuce.getState().courante?.famille === 'incliner') useAstuce.getState().fermer();
    setTab('2d');
    setIsolee(null);
  };
  /**
   * QUITTER LA 3D SANS SA PASTILLE — « Meubler », un constat, un appareil à poser,
   * un mur à tracer. Tout ce qui était en route s'arrête, et l'on est sur le plan.
   */
  const quitterLaMaquette = () => {
    if (releve.current) clearInterval(releve.current);
    releve.current = null;
    attendReleve.current = false;
    rangDuPassage.current++;
    passerA(null);
    poserSurLePlan();
  };
  /*
    SUR LE PLAN, LE PLAN SE VOIT — superviseur fonctionnalité, 30/12/2026 : la
    montée en 3D l'efface, et seul le retour par la pastille le rallumait. « 3D »,
    « Meubler », un meuble choisi : page blanche. Une règle, à un seul endroit ;
    et son pendant : en 3D, le plan gardé dessous ne se voit pas.
  */
  useLayoutEffect(() => {
    if (passage !== null) return;
    voilePlan.setValue(vue === '2d' ? 1 : 0);
    voileNoms.setValue(vue === '2d' ? 0 : 1);
  }, [vue, passage, voilePlan, voileNoms]);
  /*
    LE PASSAGE, DANS LES DEUX SENS — demande du patron (31/12/2026) : « à la fin
    d'une transition 2D vers 3D, on voit une coupure rapide […] l'utilisateur doit
    voir tout de manière fluide ».

    Tout part à l'appui, avant que l'écran ne se redessine : la maquette (la carte
    graphique la mène), le plan qui s'efface ou reparaît, les cotes et les noms.
    La fin vient quand les deux ont fini, dite par eux et non par une horloge.
    Alors seulement l'état change, et il ne change rien à l'image : ce qui s'en va
    est déjà invisible, ce qui reste est déjà en place.

    `repart` : on part de ce qui est à l'écran (la 3D, ou un passage en cours).
  */
  const lancerLePassage = (sens: 'monte' | 'descend', vers: View3DParams, repart: boolean, de?: View3DParams) => {
    const rang = ++rangDuPassage.current;
    const enCours = () => rangDuPassage.current === rang;
    const calme = reduireLesAnimations();
    passerA(sens);
    // Dès le départ à l'aller : un doigt peut la tourner en route, l'arrivée n'y revient pas.
    if (sens === 'monte') setView3d(vers);
    const arriver = () => {
      if (!enCours()) return;
      rangDuPassage.current++;
      passerA(null);
      if (sens === 'monte') {
        direCommentIncliner();
        return;
      }
      setView3d(vers);
      poserSurLePlan();
    };
    const fondre = (duree: number, attente: number, noms: number, fini: () => void, attenteDesNoms = sens === 'monte' ? attente + duree / 2 : 0) => {
      const doux = { easing: Easing.inOut(Easing.quad), useNativeDriver: true } as const;
      const versPlan = sens === 'descend' ? 1 : 0;
      Animated.parallel([
        Animated.timing(voilePlan, { ...doux, toValue: versPlan, duration: duree, delay: attente }),
        // Au retour les noms partent d'abord : la maquette va bouger dessous. À l'aller, ils attendent qu'elle soit presque arrivée.
        Animated.timing(voileNoms, { ...doux, toValue: 1 - versPlan, duration: noms, delay: attenteDesNoms }),
      ]).start(({ finished }) => { if (finished) fini(); });
    };
    const partir = (duree: number | undefined, fini: () => void) =>
      maitre.current!.partir({ sens, de, vers, repart, duree, fini: () => { if (enCours()) fini(); } });
    /*
      « RÉDUIRE LES ANIMATIONS » : rien ne se déplie ni ne tourne. La maquette se
      met en place SOUS le plan, et l'un remplace l'autre en fondu.
    */
    if (calme) {
      if (sens === 'monte') partir(0, () => fondre(PASSAGE.calme, 0, PASSAGE.calme, arriver));
      else fondre(PASSAGE.calme, 0, PASSAGE.calme, arriver);
      return;
    }
    let reste = 2;
    const unDeFini = () => { if (--reste === 0) arriver(); };
    const duree = partir(undefined, unDeFini);
    if (sens === 'monte') fondre(Math.min(duree, PASSAGE.fonduDuPlan), 0, PASSAGE.noms, unDeFini, departDesNoms(duree));
    else fondre(Math.min(duree, PASSAGE.retourDuPlan), Math.max(0, duree - PASSAGE.retourDuPlan), 90, unDeFini);
  };
  /**
   * ELLE PART DU PLAN ET S'OUVRE UN PEU INCLINÉE, tout le logement dans l'écran (vote 96),
   * dans la bande où le plan se cadre : sous les boutons du haut, au-dessus de ceux du bas.
   */
  const leverLePlan = (plan: CadrageDuPlan, cadre: CadreDeLaMaquette) => {
    const de = vueSurLePlan(plan, cadre);
    const vers = vueDOuverture(de.theta, cadre, bande3d.current(cadre.layout.h));
    ouverte3d.current = vers;
    lancerLePassage('monte', vers, false, de);
  };
  /** Entier, centré, de trois quarts par rapport au sens où l'on tenait le plan. */
  const deTroisQuarts = (): View3DParams => ({ ...DEFAULT_VIEW3D, theta: view3dRef.current.theta + DEFAULT_VIEW3D.theta });
  /** La maquette est à l'écran : relevée avant, on n'en voyait que la fin. */
  const releverLePlan = (dessinee = true) => {
    // Film du 31/12/2026 : le secours disait « prête », et le plan s'effaçait sur une page blanche. Il attend l'image.
    if (!dessinee && (passageRef.current === 'attente' || !attendReleve.current)) return;
    imagePrete.current = dessinee;
    if (passageRef.current === 'attente') {
      if (maitre.current && cadragePlan.current && cadre3d.current) {
        leverLePlan(cadragePlan.current, cadre3d.current);
      } else passerA(null);
      return;
    }
    if (!attendReleve.current) return;
    attendReleve.current = false;
    allerVers(deTroisQuarts(), 700);
  };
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
      'Plan, métré, contrôle : un niveau à la fois.',
    actions: [
      ...niveaux.map((n) => ({
        label: nomDuNiveau(n),
        hint:
          n === niveauCourant
            ? 'Niveau affiché'
            : pluriel(toutesLesPieces.filter((r) => niveauDe(r) === n).length, 'pièce'),
        icon: 'niveau' as const,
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
              label: 'Aligner cet étage',
              hint:
                (niveauDeReference(niveaux, niveauCourant) ?? 0) < niveauCourant
                  ? 'Glissez-le sur l’étage du dessous.'
                  : 'Glissez-le sur l’étage du dessus.',
              icon: 'aligner' as const,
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
              label: `Retirer « ${nomDuNiveau(niveauCourant)} »`,
              hint: 'Murs, pièces, meubles et appareillage.',
              icon: 'supprimer' as const,
              danger: true,
              onPress: () => {
                const pieces = toutesLesPieces.filter(
                  (r) => niveauDe(r) === niveauCourant,
                ).length;
                setMenu({
                  title: `Retirer « ${nomDuNiveau(niveauCourant)} » ?`,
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
        hint: 'Il s’ajoute à ce dossier, au-dessus.',
        icon: 'etage' as const,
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

  /** Du plan à la maquette, vu du dessus. Faux : il n'y a pas de quoi le faire. */
  const deplierLePlan = (): boolean => {
    const plan = viseurPlan.current?.cadrage() ?? null;
    if (!RoomScanVisite || !plan) return false;
    cadragePlan.current = plan;
    if (imagePrete.current && maitre.current && cadre3d.current) {
      leverLePlan(plan, cadre3d.current);
    } else {
      // Pas encore prête : le plan reste entier et net, elle partira d'elle-même (`onPrete`).
      setView3d({ ...vueAPlat(), tilt: 0 });
      passerA('attente');
    }
    setPlanGarde(true);
    // Les deux d'un coup : ni fondu ni recul, le plan reste à l'écran.
    setTab('3d');
    setVue('3d');
    return true;
  };
  /** Le retour : l'œil revient à plomb, la maquette se replie, et le plan reparaît. */
  const replierLePlan = (): boolean => {
    if (!RoomScanVisite || !cadre3d.current || !maitre.current) return false;
    const partir = (plan: CadrageDuPlan) => {
      cadragePlan.current = plan;
      lancerLePassage('descend', vueSurLePlan(plan, cadre3d.current!), true);
      // La barre et la pastille passent au plan tout de suite : l'appui se voit.
      setPreparee(plan3dRef.current);
      setTab('2d');
      setVue('2d');
    };
    const plan = viseurPlan.current?.cadrage() ?? null;
    if (plan) {
      partir(plan);
      return true;
    }
    // Arrivé droit en 3D : le plan se monte, invisible, et l'on part dès qu'il sait où il est.
    voilePlan.setValue(0);
    passerA('retour');
    const attendre = (essais: number) => {
      if (passageRef.current !== 'retour') return;
      const p = viseurPlan.current?.cadrage() ?? null;
      if (p && maitre.current && cadre3d.current) partir(p);
      else if (essais > 0) plusTard(() => attendre(essais - 1), 30);
      else {
        passerA(null);
        poserSurLePlan();
        setVue('2d');
      }
    };
    plusTard(() => attendre(20), 0);
    return true;
  };
  /** `releve` : la maquette arrive de trois quarts (« Décorer » de l'accueil, la réalité augmentée). */
  const basculerVue = (releveTroisQuarts = true) => {
    if (releve.current) return;
    if (passageRef.current) {
      // Changer d'avis pendant que la maquette se prépare : le plan est encore là.
      if (passageRef.current === 'attente') {
        passerA(null);
        setTab('2d');
        setVue('2d');
      } else if (passageRef.current === 'retour') passerA(null);
      // En plein mouvement : on repart dans l'autre sens, de là où l'on est.
      else if (passageRef.current === 'monte') replierLePlan();
      else if (maitre.current) {
        // Là d'où l'on revenait : l'écran l'a gardée jusqu'à l'arrivée.
        lancerLePassage('monte', view3dRef.current, true);
        setTab('3d');
        setVue('3d');
      }
      return;
    }
    if (!releveTroisQuarts && (vue === '2d' ? deplierLePlan() : replierLePlan())) return;
    if (vue === '2d') {
      // On entre à PLAT, dans l'orientation, le zoom et le cadrage du plan.
      setView3d(vueAPlat());
      setTab('3d');
      // Le relèvement attend la première image de la maquette (`onPrete`).
      attendReleve.current = true;
    } else {
      attendReleve.current = false;
      // On rabat d'abord : la maquette redevient le plan, tel qu'on l'avait laissé.
      allerVers(vueAPlat(), 450, poserSurLePlan);
    }
  };
  /*
    RECENTRER — manque proposé par l'agent testeur PLAN 3D : une maquette
    zoomée ou poussée ne revenait plus entière qu'en repassant par le plan.
    En trois cent cinquante millisecondes, sur-le-champ avec « Réduire les
    animations ».
  */
  const recentrerLaMaquette = () => {
    if (releve.current) clearInterval(releve.current);
    releve.current = null;
    const de = view3dRef.current;
    const vers = vueRecentree(de, ouverte3d.current);
    haptic('leger');
    if (reduireLesAnimations()) {
      setView3d(vers);
      return;
    }
    const t0 = Date.now();
    const duree = 350;
    vueVisee.current = vers;
    releve.current = setInterval(() => {
      const t = Math.min(1, (Date.now() - t0) / duree);
      setView3d(t >= 1 ? vers : vueEntre(de, vers, 1 - Math.pow(1 - t, 3)));
      if (t >= 1) {
        if (releve.current) clearInterval(releve.current);
        releve.current = null;
      }
    }, 16);
  };
  /*
    DÉJÀ PRÊTE, elle ne l'annoncera pas une seconde fois : la montée de trois
    quarts (« Décorer », la réalité augmentée) part d'elle-même, deux images
    plus tard. Du plan à la maquette, tout est parti à l'appui.
  */
  const releverRef = useRef(releverLePlan);
  releverRef.current = releverLePlan;
  useEffect(() => {
    if (vue !== '3d' || !imagePrete.current) return;
    if (!attendReleve.current) return;
    const h = setTimeout(() => {
      if (attendReleve.current) releverRef.current();
    }, 34);
    return () => clearTimeout(h);
  }, [vue]);
  /*
    LA PIÈCE ISOLÉE EN 3D, PAR SON IDENTIFIANT (null : tout le logement).
    Rangée par son RANG, elle devenait une autre pièce dès qu'on en retirait
    une, et à l'étage, où le menu comptait aussi les pièces d'en bas. Retirée,
    ou d'un autre niveau : tout le logement revient.
  */
  const [isolee, setIsolee] = useState<string | null>(null);
  const pieceIsolee = rooms.some((r) => r.id === isolee) ? isolee : null;
  /** La dernière pièce changée dans « Décorer » : la visite s'y ouvre, une fois. */
  const [decoree, setDecoree] = useState<string | null>(null);
  /** « Décorer » laissé au soir : la visite suivante s'y passe, puis le jour revient. Aucun bouton de lumière dans la visite (patron). */
  const [auSoir, setAuSoir] = useState(false);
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
    longueur: number;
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
  /** Les gestes du tracé, pour « Annuler » et « Refaire » : voir `filDuTrace`. */
  const filDuTrace = useRef(creerFilDuTrace()).current;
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
  /** Celle qu'on vient de poser : sa feuille la garde, elle ne l'annule pas. */
  const ouvertureNeuve = useRef<string | null>(null);
  /** Ce que sa pose a eu à dire : posée à côté, ou plus étroite que le catalogue. */
  const motDeLaNeuve = useRef<string | null>(null);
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
  /** Les idées d'éclairage attendent qu'on touche une pièce ; puis la pièce qu'on éclaire. */
  const [pendingEclairage, setPendingEclairage] = useState(false);
  const [eclairee, setEclairee] = useState<string | null>(null);
  /** On est parti de « Décorer » chercher des lampes : on y revient, sur cette pièce. */
  /** Les idées d'éclairage viennent de la recherche des meubles : les fermer y ramène. */
  const eclaireeDepuisLesMeubles = useRef(false);
  const [eclaireeDepuisDecorer, setEclaireeDepuisDecorer] = useState<string | null>(null);
  const [lampesPosees, setLampesPosees] = useState(0);
  /** Les idées de meubles : la pièce, et d'où l'on vient, pour y revenir. */
  const [ideesDe, setIdeesDe] = useState<{ piece: string; depuis: 'decorer' | 'meubler'; pieces?: { id: string; name: string }[] } | null>(null);
  /** Refermées sans rien poser, les idées rouvrent là où on les a laissées. */
  const ideesLaissees = useRef<string | null>(null);
  /** Une pièce éclairée sans place pour son interrupteur : à dire en quittant « Décorer ». */
  const interDehors = useRef<string | null>(null);
  /** Le luminaire dont on règle le modèle — seul, ou toute sa ligne. */
  const [aRegler, setARegler] = useState<{ id: string; ligne: boolean } | null>(null);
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
    astuce('Votre premier plan est prêt.', { fete: true, accueil: true });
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
                hint: 'Une étiquette sous chaque disjoncteur.',
                icon: 'tableau' as const,
                onPress: () => setTableauFini(true),
              },
            ]
          : []),
        {
          label: 'Modifier',
          hint: 'Ouvre son mur : liens, mesures, hauteur.',
          icon: 'crayon' as const,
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
  /** L'interrupteur le plus proche, dans la même pièce : touché une prise à côté, c'est lui qu'on cherchait. */
  const commandeACote = (f: Fixture | undefined): Fixture | null => {
    const piece = f && placement.get(f.id);
    if (!f || !piece) return null;
    const ou = (x: Fixture) => {
      const w = walls.find((m) => m.id === x.wallId);
      const k = w ? x.along / Math.max(1e-6, Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z)) : 0;
      return w ? { x: w.a.x + (w.b.x - w.a.x) * k, z: w.a.z + (w.b.z - w.a.z) * k } : { x: 1e9, z: 1e9 };
    };
    const loin = (x: Fixture) => Math.hypot(ou(x).x - ou(f).x, ou(x).z - ou(f).z);
    return fixtures.filter((x) => x.id !== f.id && COMMANDES_MURALES.includes(x.kind) && placement.get(x.id) === piece).sort((a, b) => loin(a) - loin(b))[0] ?? null;
  };
  const direLaCommandePrise = (x: Fixture) =>
    astuce(`Une prise n’allume rien. Relié à côté\u00a0: ${FIXTURES[x.kind].label}.`, { icone: 'elec', famille: 'historique', action: { label: 'Annuler', faire: () => useScanStore.getState().undo() } });
  /*
    LE MUR QU'ON S'APPRÊTE À PERCER.

    La feuille de choix se referme AVANT de poser la menuiserie (iOS ne
    présente qu'une fenêtre modale à la fois, voir `SheetShell`) : l'état
    qui la rend visible est déjà retombé à `null` quand le choix arrive. Le
    mur voyage donc dans une référence, qui, elle, ne se vide pas en route.
  */
  const derriereUnMeuble = useRef(false);
  const murAPercer = useRef<{ id: string; ici?: [number, number]; vuDe?: string | null } | null>(null);
  const [choixOuverture, setChoixOuverture] = useState(false);
  /*
    LA MENUISERIE DONT ON CHANGE LA NATURE.

    Même feuille imagée qu'à la pose, même raison de passer par une
    référence : elle se referme AVANT de rendre son choix, et l'état qui la
    montre est déjà retombé quand le choix arrive.
  */
  const natureAChanger = useRef<string | null>(null);
  const [choixNature, setChoixNature] = useState(false);
  /** Le modèle de l'ouverture qu'on change, lu à l'ouverture du catalogue. */
  const [modeleEnPlace, setModeleEnPlace] = useState<CleModele | null>(null);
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
        setPendingEclairage(false);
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
  const showPhotos = useScanStore((s) => s.showPhotos);
  const showNotes = useScanStore((s) => s.showNotes);
  // Un tracé repris d'un brouillon se continue : hors édition, il se poserait
  // aussitôt.
  const [editMode, poserEditMode] = useState(() => !!useScanStore.getState().traceEnCours);
  /*
    POSER AU MUR, EN 3D (planche 47) — jamais en simple lecture : toucher un mur ne
    fait rien tant qu'on n'est pas venu meubler, décorer ou modifier.
  */
  const auMur = useMurEn3D({
    vue: view3d,
    vueVisee: () => (attendReleve.current ? deTroisQuarts() : releve.current ? vueVisee.current : null),
    // LE MUR TOUCHÉ L'EMPORTE : touché dans « Décorer » depuis le plan, la maquette se relevait par-dessus, et le mur restait de biais.
    poserLaVue: (v) => {
      if (releve.current) clearInterval(releve.current);
      releve.current = null;
      attendReleve.current = false;
      setView3d(v);
    },
    peutEntrer: vue === '3d' && passage === null && editMode,
    taille: () => cadre3d.current?.layout,
  });
  const murOuvert = vue === '3d' ? auMur.ouvert : null;
  seuleEn3d.current = vue === '3d' && !murOuvert;
  /** Touché dans « Décorer » : on y entre une fois la 3D à l'écran. */
  const [murTouche, setMurTouche] = useState<MurTouche | null>(null);
  const duDecor = useRef(false);
  const entrerPour = auMur.entrerPour;
  useEffect(() => {
    if (!murTouche || vue !== '3d' || passage !== null) return;
    setMurTouche(null);
    entrerPour(murTouche);
  }, [murTouche, vue, passage, entrerPour]);
  /* Une porte ou une fenêtre ajoutée là où un objet est accroché : il reste, et on le dit. */
  const baiesVues = useRef(openings);
  useEffect(() => {
    const avant = new Set(baiesVues.current.map((o) => o.id));
    baiesVues.current = openings;
    const neuves = openings.filter((o) => !avant.has(o.id));
    if (neuves.length !== 1) return;
    const duNiveau = new Set(rooms.filter((r) => niveauDe(r) === niveauDe(neuves[0])).map((r) => r.id));
    const sous = accrochesSurUneBaie(walls.filter((w) => niveauDe(w) === niveauDe(neuves[0])), neuves, objects.filter((o) => duNiveau.has(o.roomId ?? '') && !vaDevantLaFenetre(o.modele)), solDesMurs(walls));
    if (sous.length === 0) return;
    const nom = nomDuMeuble(sous[0].objet);
    // Il glisse à côté, dans le geste de la porte : un seul « Annuler » rend les deux.
    if (useScanStore.getState().ecarterDesBaies(sous.map((s) => s.objet.id))) {
      const faire = () => useScanStore.getState().undo();
      astuce(`${nom} décalé${sous[0].baie.genre === 'fenetre' ? ' de la fenêtre' : ' de la porte'}.`, { icone: 'meubles', famille: 'devantUneBaie', action: { label: 'Annuler', faire } });
      return;
    }
    astuce(`${nom} : ${sous[0].baie.genre === 'fenetre' ? 'devant la fenêtre' : 'devant la porte'}. À déplacer.`, { icone: 'meubles', famille: 'devantUneBaie' });
  }, [openings, walls, objects, rooms]);
  /*
    EN 3D, CE QU'UN MUR SAIT FAIRE SE DIT — tant que c'est vrai : on est venu meubler
    ou modifier, et aucun mur n'est encore ouvert.
  */
  const unMurAttend = vue === '3d' && passage === null && editMode && !murOuvert && peutPoserAuMur();
  useEffect(() => {
    if (!unMurAttend) return;
    astuce(TOUCHEZ_UN_MUR, { icone: 'murs', famille: 'auMur', reste: true });
    return () => useAstuce.getState().retirer('auMur');
  }, [unMurAttend]);
  /*
    TOUCHER UNE PORTE, UNE FENÊTRE OU UN MEUBLE L'OUVRE — accepté par le patron.
    Le chiffre d'une cote aussi : il ouvre son mur (choix n° 20).
    L'appui entre en Édition avec l'élément choisi ; sa fiche fermée, on relit
    le plan comme avant. Cette référence dit que l'Édition ne tient qu'à lui, et
    par quel élément. Toute autre entrée en Édition (`setEditMode`) l'efface :
    celle-là reste jusqu'à « Terminer ».
  */
  const ouvertAuToucher = useRef<string | null>(null);
  /** Où en était l'historique à cet appui : ce qui vient après est ce qu'on a retouché dans la fiche. */
  const avantLeToucher = useRef<readonly object[]>([]);
  /** L'Édition, telle que le geste EN COURS la laisse : une fiche fermée par un nom rend la lecture avant que l'écran se redessine. */
  const editionEnCours = useRef(editMode);
  editionEnCours.current = editMode;
  const setEditMode = useCallback((v: React.SetStateAction<boolean>) => {
    ouvertAuToucher.current = null;
    poserEditMode(v);
  }, []);
  // Hors édition, ou en quittant le plan 2D, le tiroir et la sélection multiple se referment.
  useEffect(() => {
    if (!editMode || vue !== '2d') setTiroir(false);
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
  /*
    LE MUR CHOISI, ET LA PIÈCE D'OÙ ON L'A TOUCHÉ : il va d'un angle de cette
    pièce à l'autre (voir `murEntier`). `partieDe` : on a demandé « Une partie »
    de ce mur-là ; l'appui en choisit un bout, jusqu'à ce qu'on prenne autre chose.
  */
  const [murPris, setMurPris] = useState<{ id: string; vuDe: string | null } | null>(null);
  const [partieDe, setPartieDe] = useState<{ id: string; vuDe: string | null } | null>(null);
  const selectedWallId = murPris?.id ?? null;
  const setSelectedWallId = useCallback((id: string | null, vuDe: string | null = null) => {
    setMurPris(id ? { id, vuDe } : null);
    if (id) setPartieDe(null);
  }, []);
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
      // Le tiroir reste pour une pièce, et pour le mur où accoler la suivante.
      if (garde && garde !== 'piece' && garde !== 'mur' && garde !== 'retour') setTiroir(false);
      if (garde !== 'note') setSelNote(null);
      if (garde !== 'mur') setSelectedWallId(null);
      if (garde !== 'mur' && garde !== 'retour') setPartieDe(null);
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
    [fermerPiecesNeuves, setSelectedWallId],
  );
  /*
    CE QU'ON FAIT D'UN MUR — les gestes de l'ancienne barre flottante, que le
    menu fixe porte désormais : percer, l'appareillage, retirer.
  */
  /** Son bas, compté du sol de son mur. */
  const basDeLaBaie = (o: WallSeg): number => o.yCenter - o.height / 2 - murPorteurDe(o, walls).sol;
  /** Rien ne se pose sur un garde-corps : on le dit, au lieu de ne rien faire. */
  const refuseLeGardeCorps = (wallId: string): boolean => {
    if (!useScanStore.getState().walls.some((w) => w.id === wallId && estGardeCorps(w))) return false;
    alerte('C’est un garde-corps', 'Rien ne s’y pose. Changez son type pour retrouver un mur.');
    return true;
  };
  /** Le mur choisi devient un garde-corps ; le reste du balcon se propose, d'un appui. */
  const poserUnGardeCorps = (id: string, ids: readonly string[] = [id]) => {
    const plan = useScanStore.getState();
    const mur = plan.walls.find((w) => w.id === id);
    if (!mur) return;
    plan.surChaqueMorceau(ids, `nature:${id}`, (st, un) => st.setNatureMur(un, 'gardecorps'));
    haptic('succes');
    const apres = useScanStore.getState();
    // Ce qui n'y tient plus est parti avec le mur : on le dit, et un appui le rend.
    const compte = (n: number, un: string) => (n > 0 ? [`${n} ${un}${n > 1 ? 's' : ''}`] : []);
    const retires = [
      ...compte(plan.openings.length - apres.openings.length, 'ouverture'),
      ...compte(plan.fixtures.length - apres.fixtures.length, 'appareil'),
      ...compte(plan.objects.length - apres.objects.length, 'meuble'),
    ];
    if (retires.length > 0) {
      const un = retires.length === 1 && retires[0].startsWith('1 ');
      const accord = retires.every((x) => x.includes('ouverture')) ? 'retirée' : 'retiré';
      astuce(`${retires.join(', ').replace(/, ([^,]*)$/, ' et $1')} ${accord}${un ? '' : 's'}.`, {
        icone: 'murs',
        famille: 'historique',
        action: { label: 'Annuler', faire: () => useScanStore.getState().undo() },
      });
      return;
    }
    const autres = apres.rooms
      .filter((r) => r.wallIds?.includes(id))
      .flatMap((r) => bordsDuBalcon(apres, r.id))
      .filter((w) => !estGardeCorps(w));
    if (autres.length === 0) return;
    astuce('Garde-corps posé.', {
      action: { label: 'Tout le balcon', faire: () => apres.setBordsDuBalcon(autres.map((w) => w.id), true) },
    });
  };
  /**
   * CE QUE LE PLAFOND A FAIT CÉDER, d'un mot, et ce que « Tout le logement » a
   * laissé (règle du patron, 02/01/2027) : rien ne change en silence.
   */
  const direCeQuiACede = (avant: ReturnType<typeof useScanStore.getState>, gardees?: ReadonlyMap<string, number>, v?: number) => {
    const mot = motDuPlafond(avant, useScanStore.getState(), gardees);
    if (!mot) return;
    astuce(mot, {
      icone: 'hauteur',
      famille: 'historique',
      action:
        gardees?.size && v !== undefined
          ? { label: `Tout à ${v.toFixed(2).replace('.', ',')}`, faire: () => useScanStore.getState().setAllRoomHeights(v, true) }
          : { label: 'Annuler', faire: () => useScanStore.getState().undo() },
    });
  };
  const changerLePlafond = (roomId: string, v: number) => {
    const avant = useScanStore.getState();
    setRoomHeight(roomId, v);
    direCeQuiACede(avant);
  };
  /** Les fenêtres d'un étage qui peuvent avoir un volet : elles donnent dehors. */
  const fenetresQuiEnPrennent = (niveau: number) => {
    const st = useScanStore.getState();
    const ici = <T extends { niveau?: number }>(l: T[]) => l.filter((x) => niveauDe(x) === niveau);
    return fenetresAVolet(ici(st.walls), ici(st.openings), st.rooms);
  };
  /** Un appui : aucun, roulant, battants. L'astuce le dit, et l'étend à tout le logement. */
  const changerLeVolet = (o: WallSeg) => {
    const st = useScanStore.getState();
    const solDe = (x: WallSeg) => murPorteurDe(x, st.walls.filter((w) => niveauDe(w) === niveauDe(x))).sol;
    const genre = voletSuivant(o, solDe(o));
    st.setVolet([o.id], genre);
    haptic('leger');
    const etages = [...new Set(st.walls.map(niveauDe))];
    const autres = etages.flatMap(fenetresQuiEnPrennent).filter((x) => x.id !== o.id && voletDe(x, solDe(x)) !== genre && (!genre || voletsPossibles(x, solDe(x)).includes(genre)));
    const nom = genre ? NOM_DU_VOLET[genre] : 'sans volet';
    astuce(`${nom[0].toUpperCase()}${nom.slice(1)}`, {
      icone: 'volets',
      // Le choix suivant remplace la phrase, et son bouton avec elle.
      famille: 'volet',
      ...(autres.length > 0 ? { action: { label: 'Partout', faire: () => st.setVolet(autres.map((x) => x.id), genre) } } : {}),
    });
  };
  const percerLeMur = (wallId: string, ici?: [number, number], vuDe?: string | null) => {
    if (refuseLeGardeCorps(wallId)) return;
    // On demande CE QU'ON PERCE avant de percer : voir `ChoixOuverture`.
    murAPercer.current = { id: wallId, ici, vuDe };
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
  /** La pièce d'où l'on regarde ce mur de face, et si l'on n'en veut qu'une partie. */
  const [elecVuDe, setElecVuDe] = useState<string | null>(null);
  const [elecPartie, setElecPartie] = useState(false);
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
    filDuTrace.vider();
    setTrace({ coins: [], accroches: [], aimant: true, epaisseur: WALL_T });
    haptic('leger');
  }, [filDuTrace, setTrace, setEditMode, setSelectedWallId]);
  /** Sortir du mode : rien n'est perdu, ce qui est tracé se pose. */
  const terminerLeTrace = useCallback(() => {
    poserLeTraceCourant(false);
    filDuTrace.vider();
    setTrace(null);
  }, [filDuTrace, poserLeTraceCourant, setTrace]);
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
  /** Un coin de plus au bout du tracé ; il le ferme, ou le pose, s'il touche ce qu'il faut. */
  const ajouterUnCoin = useCallback(
    (p: Pt, accroche: Accroche) => {
      // Relu au magasin : un geste peut venir d'y ranger le départ du mur.
      const t = useScanStore.getState().traceEnCours;
      if (!t) return;
      traceRef.current = t;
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
        le tracé se pose dès qu'il touche le plan (ou l'un de ses propres
        murs), et l'on peut en tracer un autre aussitôt.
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
  /**
   * CE QUE LE DOIGT VIENT DE POSER : un coin, ou un mur tiré (`depart`). Un
   * mur tiré d'ailleurs que du tracé en est un autre : celui d'avant se pose.
   */
  const poserDuDoigt = useCallback(
    (v: Visee, depart?: DepartDuMur) =>
      filDuTrace.jouer(() => {
        const t = useScanStore.getState().traceEnCours;
        if (!t) return;
        if (depart?.de === 'premier') {
          setTrace({ ...t, coins: [...t.coins].reverse(), accroches: [...t.accroches].reverse() });
        } else if (depart?.de === 'neuf') {
          traceRef.current = t;
          poserLeTraceCourant(false);
          setTrace({ ...t, coins: [depart.p], accroches: [depart.accroche] });
        }
        ajouterUnCoin(v.p, v.accroche);
      }),
    [ajouterUnCoin, filDuTrace, poserLeTraceCourant, setTrace],
  );
  const taperUneCote = useCallback(() => {
    const t = traceRef.current;
    if (!t || t.coins.length === 0) return;
    const cadre = cadreDuTrace(useScanStore.getState().walls);
    const bout = t.coins[t.coins.length - 1];
    const avant = t.coins[t.coins.length - 2] ?? bout;
    // Parti d'un mur du plan : la cote tapée se lit depuis sa face.
    const nu = (a: { x: number; z: number }, b: { x: number; z: number }) => {
      const st = useScanStore.getState();
      const murs = st.walls.filter((w) => niveauDe(w) === st.niveauCourant);
      const essai = { id: 'essai', type: 'wall', a, b, height: 1, yCenter: 0, niveau: st.niveauCourant } as (typeof murs)[number];
      return retraitDuBout(murs, essai, a);
    };
    const demander = (corriger: boolean) =>
      setPrompt({
        title: corriger ? 'Longueur du dernier mur' : 'Longueur du mur suivant',
        subtitle: corriger
          ? 'Le dernier coin glisse dans l’axe du mur.'
          : t.coins.length === 1
            ? 'Il part vers la droite ; tournez-le au doigt.'
            : 'À l’équerre du précédent, il fait le tour.',
        // Corriger part de ce qui est tracé : la longueur du mur, qu'il
        // fallait sinon se rappeler. Le mur suivant, lui, n'en a pas encore.
        value: corriger ? fr(Math.hypot(bout.x - avant.x, bout.z - avant.z) - nu(avant, bout), 2) : '',
        unit: 'm',
        numeric: true,
        verifier: verifierMetres('Longueur', BORNES_MUR),
        onSubmit: (v) => {
          const L = lireMetres(v, BORNES_MUR);
          const cour = traceRef.current;
          if (!cour || L === null || !(L > 0)) return;
          if (corriger && cour.coins.length >= 2) {
            const a = cour.coins[cour.coins.length - 2];
            const b = cour.coins[cour.coins.length - 1];
            const p = pointALaLongueur([a], L + nu(a, b), b, cadre);
            if (p) filDuTrace.jouer(() => setTrace({ ...cour, coins: [...cour.coins.slice(0, -1), p] }));
            return;
          }
          const de = cour.coins[cour.coins.length - 1];
          const q = pointALaLongueur(cour.coins, L, null, cadre);
          const p = q && pointALaLongueur(cour.coins, L + nu(de, q), null, cadre);
          if (p) filDuTrace.jouer(() => ajouterUnCoin(p, null));
        },
      });
    if (t.coins.length === 1) {
      demander(false);
      return;
    }
    setMenu({
      title: 'Taper une longueur',
      actions: [
        { label: 'Longueur du mur suivant…', onPress: () => demander(false) },
        { label: 'Corriger le dernier mur…', onPress: () => demander(true) },
      ],
    });
  }, [ajouterUnCoin, filDuTrace, setTrace]);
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
  /*
    LA PIÈCE QU'ON MEUBLE, quand « Décorer » l'a déjà dite : le catalogue s'ouvre
    sur sa famille, et le meuble s'y pose sans redemander « Où poser ? ». Le
    temps d'un catalogue : refermé, on n'en sait plus rien.
  */
  const [pieceAMeubler, setPieceAMeubler] = useState<string | null>(null);
  useEffect(() => {
    if (!catalogue) setPieceAMeubler(null);
  }, [catalogue]);

  // Le diagnostic et la pose d'un appareil passent aussi en édition sans
  // toucher au bouton : l'animation est déclenchée par l'écart entre les
  // deux états, jamais par le geste, sinon la moitié des cas l'oublierait.
  /*
    LA BARRE REVIENT TOUJOURS — superviseur fonctionnalité, 30/12/2026 : « Terminer »
    puis « 3D » aussitôt laissait des boutons pâles, ou une barre vide. Changer de vue
    change de barre et coupe l'animation : elle n'allait au bout que si rien ne la
    coupait. Elle repart maintenant avec la vue, et finit toujours allumée.
  */
  useEffect(() => {
    if (editMode === barMode) {
      Animated.timing(swap, {
        toValue: 1,
        duration: dureeDuMouvement(260),
        easing: Easing.out(Easing.back(1.6)),
        useNativeDriver: true,
      }).start();
      return undefined;
    }
    let vivant = true;
    Animated.timing(swap, {
      toValue: 0,
      duration: dureeDuMouvement(130),
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      if (vivant) setBarMode(editMode);
    });
    return () => {
      vivant = false;
    };
  }, [editMode, barMode, vue, swap]);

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
    après la page de fin. Les meubles sont déjà sur le plan ; on les cache
    d'un appui (« Meubles ») ou on en retire un au doigt.
  */
  /*
    EN MODE ÉLECTRICITÉ NON PLUS, ET RIEN NE SE POSE — demande du patron,
    31/12/2026 : « la norme NF C 15-100 s'impose après un scan directement,
    alors que l'utilisateur […] n'a pas forcément envie de mettre ses points
    élec ». Un scan rend un plan. « Normes auto » attend dans son menu.
  */
  useEffect(() => {
    if (arrivage) useScanStore.getState().oublierArrivage();
  }, [arrivage]);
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
    const suivre = (st: ReturnType<typeof useScanStore.getState>) => {
      if (!st.dirty || choixEnAttente()) return;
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
        if (!choixEnAttente()) useScanStore.getState().enregistrerAuto();
      }, reste);
    };
    // Ouvert déjà modifié (relevé repris, retour de l'export, plan papier lu) :
    // l'attente part tout de suite, sans qu'il faille toucher le plan.
    suivre(useScanStore.getState());
    const desabonner = useScanStore.subscribe(suivre);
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
  const [murAPeindre, setMurAPeindre] = useState<{ roomId: string; wallId: string; ids: string[] } | null>(null);
  const [meubleATeinter, setMeubleATeinter] = useState<string | null>(null);
  /** On vient de choisir une crédence, une tête de lit : la fiche est la sienne, pas celle du meuble qui la porte. */
  const [habillage, setHabillage] = useState<{ id: string; quoi: Habillage } | null>(null);
  useEffect(() => {
    if (habillage && habillage.id !== selectedObjectId) setHabillage(null);
  }, [habillage, selectedObjectId]);
  /** La feuille « Décorer » : murs, sol et meubles d'une pièce, en 3D. */
  const [decorant, setDecorant] = useState(false);
  /** « Décorer » se rouvre après un détour : « Avant » y reste la pièce de la première ouverture. */
  const repriseDuDecor = useRef(false);
  const poseeAuMur = useRef<string | null>(null);
  const rouvrirLeDecor = () => {
    repriseDuDecor.current = true;
    setDecorant(true);
  };
  /** Le meuble d'où l'on a ouvert « Décorer » : la feuille s'ouvre sur lui. */
  const [meubleADecorer, setMeubleADecorer] = useState<string | null>(null);
  const decorerLeMeuble = (o: ObjectData) => {
    // Hors de toute pièce, « Décorer » ne le montrerait pas : sa couleur seule.
    if (!o.roomId || !useScanStore.getState().rooms.some((r) => r.id === o.roomId)) {
      setMeubleATeinter(o.id);
      return;
    }
    setMeubleADecorer(o.id);
    setDecorant(true);
    haptic('leger');
  };
  /*
    OUVERT DEPUIS L'ACCUEIL SUR UN GESTE — « Décorer », « Voir en 3D » : le
    plan s'ouvre droit au bon endroit, au lieu de laisser chercher le bouton.
  */
  useEffect(() => {
    const geste = useScanStore.getState().gesteDOuverture;
    if (!geste) return;
    useScanStore.setState({ gesteDOuverture: null });
    // Un plan vide n'a rien à montrer : la feuille surgirait à sa première pièce.
    if (!useScanStore.getState().walls.length) return;
    if (geste === 'envoyer') {
      setExporting(true);
      return;
    }
    if (geste === 'visiter') {
      setExplorant(true);
      return;
    }
    if (geste === 'meubler') {
      // En édition, comme le « Meubler » du plan : sans elle, pas d'« Annuler ».
      setEditMode(true);
      setShowFurniture(true);
      setCatalogue(true);
      return;
    }
    if (geste === 'ra') {
      voirChezSoi();
      return;
    }
    basculerVue();
    if (geste === 'decorer') setDecorant(true);
    // À l'arrivée, ou quand un logement tout prêt remplit la page « Dessiner ».
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walls.length === 0]);
  const toutesLesMesures = useScanStore((st) => st.mesures);
  /*
    LA PAGE DE FIN DE SCAN EST CET ÉCRAN, DÉPOUILLÉ (voir `FinDuScan`) : le plan
    dans une carte, un titre, deux boutons. Monter un second plan pour elle
    ferait payer deux fois le dessin et la maquette, et « Continuer » attendrait.
  */
  const fin = useFinDuScan((st) => st.fin);
  const enFin = fin !== null;
  bande3d.current = (h) => bandeDuPlan(h, enFin ? (fin?.incomplet ? MARGES_SEUL : MARGES_DE_FIN) : margesDuPlan);
  /** Les côtés pas vus, en tirets : seulement là, et seulement s'il en manque. */
  const manquants = useMemo(
    () =>
      fin?.incomplet
        ? cotesManquants(walls, objects.map((o) => ({ x: o.transform[12], z: o.transform[14] })))
        : undefined,
    [fin, walls, objects],
  );
  const [attendLeCadre, setAttendLeCadre] = useState(false);
  const continuer = () => {
    haptic('leger');
    // La carte devient l'écran : le plan change de cadre pendant qu'on ne le voit pas.
    if (!reduireLesAnimations()) {
      bascule.setValue(0);
      Animated.timing(bascule, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    }
    if (vue === '2d') {
      setAttendLeCadre(true);
      // Un cadre qui n'arriverait pas ne laisse pas le plan figé.
      plusTard(() => setAttendLeCadre(false), 200);
    }
    // Le nouveau scan est moins bon que l'ancien : ce bouton-là y ramène.
    if (fin && moinsBonQuAvant(fin)) reprendreLePlanDAvant();
    else {
      continuerAvecCePlan();
      // Éteint : aux votes (voir `FERMETURE_DOFFICE`).
      if (FERMETURE_DOFFICE && quasiCertaine(fermetures, walls)) fermerIci(fermetures[0]);
      // La pièce posée à côté : déjà choisie, il n'y a plus qu'à la glisser.
      if (fin?.aCote) {
        if (vue === '3d' || tab === '3d') quitterLaMaquette();
        seuleSelection('piece');
        setSelectedRoomId(fin.aCote[0]);
        setEditMode(true);
        return;
      }
    }
    if (vue === '3d') direCommentIncliner();
  };
  const refaitEnRoute = useRef(false);
  const refaire = () => {
    if (refaitEnRoute.current) return;
    refaitEnRoute.current = true;
    haptic('leger');
    refaireLeReleve()
      .catch(refusDuScan)
      .finally(() => (refaitEnRoute.current = false));
  };
  /** Scanner ce que l'iPhone n'a pas su réunir : ce plan reste, la pièce s'y ajoute. */
  const completer = () => {
    if (refaitEnRoute.current) return;
    refaitEnRoute.current = true;
    haptic('leger');
    demarrerComplement()
      .catch(refusDuScan)
      .finally(() => (refaitEnRoute.current = false));
  };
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
  /** Envoyé, l'exemple ou un logement tout prêt est à quelqu'un : il se garde. */
  const garderCeQuOnEnvoie = () => {
    if (!useScanStore.getState().currentSaveId) commitCurrent();
  };

  const goExport = () => {
    if (transiting) return;
    setTransiting(true);
    waveAnim.setValue(0);
    Animated.timing(waveAnim, {
      toValue: 1,
      duration: dureeDuMouvement(580),
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      useAstuce.getState().quitterLePlan();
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
  /** Ni outils ni panneaux : une image qu'on partage, ou la page de fin de scan. */
  const nu = capturing || enFin || !!murOuvert;
  /* ----- La maquette préparée d'avance (voir `preparee`) ----- */
  const attendue = useRef(false);
  attendue.current = vue === '3d';
  /** On regarde le plan, sans rien y faire : ni Édition, ni fenêtre, ni visite. */
  const planRegarde = !editMode && !explorant && !decorant && !exporting && !capturing;
  const regarde = useRef(planRegarde);
  regarde.current = planRegarde;
  /** Aucun doigt sur le plan, ni à l'instant : on peut travailler dessous. */
  const planTranquille = () => !doigtSurLePlan.current.pose && Date.now() - doigtSurLePlan.current.vers >= 500;
  const auRythmeDuPlan = useRef({ peut: () => regarde.current && planTranquille(), presse: () => attendue.current }).current;
  const maquetteMontee = vue === '3d' || passage !== null || (preparee === plan3d && !capturing);
  // La levée du scan appartient au montage : la changer en route la rejouerait.
  const leveeDuMontage = useRef(false);
  const etaitMontee = useRef(false);
  if (maquetteMontee !== etaitMontee.current) {
    etaitMontee.current = maquetteMontee;
    leveeDuMontage.current = maquetteMontee && vue === '3d' && leveeDue.current;
    if (!maquetteMontee) {
      endormie.current = null;
      imagePrete.current = false;
    }
  }
  const garderEndormie = (dessin: React.ReactElement) => {
    endormie.current = vue === '2d' && passage === null ? dessin : null;
    return dessin;
  };
  const aPreparer =
    !!RoomScanVisite && vue === '2d' && walls.length > 0 && planRegarde && preparee !== plan3d;
  useEffect(() => {
    if (!aPreparer) return;
    let h: ReturnType<typeof setTimeout>;
    const essayer = () => {
      // Le doigt sur le plan, ou à peine levé : plus tard.
      if (!planTranquille()) h = setTimeout(essayer, 250);
      else setPreparee(plan3d);
    };
    h = setTimeout(essayer, 700);
    return () => clearTimeout(h);
  }, [aPreparer, plan3d]);
  /*
    ET LE PLAN SOUS LA 3D, ouverte par un autre chemin (fin de scan, « Décorer ») :
    il se monte au repos, comme la maquette. Pendant « Décorer » ou la visite il
    n'y est pas : il se redessinerait, invisible, à chaque teinte essayée.
  */
  const planAuRepos = !!RoomScanVisite && vue === '3d' && passage === null;
  const planMonte = vue === '2d' || passage !== null || (planGarde && !decorant && !explorant);
  useEffect(() => {
    if (!planAuRepos) return;
    if (decorant || explorant) {
      setPlanGarde(false);
      return;
    }
    if (planGarde) return;
    let h: ReturnType<typeof setTimeout>;
    const essayer = () => {
      if (!planTranquille()) h = setTimeout(essayer, 250);
      else setPlanGarde(true);
    };
    h = setTimeout(essayer, 900);
    return () => clearTimeout(h);
  }, [planAuRepos, planGarde, decorant, explorant]);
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
                fixtures: modeElec ? st.fixtures : lesAppliques(st.fixtures),
                photos: [],
                objects: st.objects,
                ceiling: modeElec ? st.ceiling : lesLampes(st.ceiling),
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
        // Comme à l'écran : la maquette ne porte l'électricité que dans son mode ; ses lampes, toujours.
        { walls, openings, objects, rooms, fixtures: modeElec ? fixtures : lesAppliques(fixtures), ceiling: modeElec ? ceiling : lesLampes(ceiling) },
        scanName,
      );
      await RoomScan.shareText(obj, objFilename(scanName));
    } catch (e: any) {
      const p = signaler('export', e, 'result');
      alerte(p.titre, p.message);
    }
  };

  /**
   * UNE MAISON N'A QU'UN TABLEAU : sa liste compte tous les niveaux. Faite pour le seul niveau affiché, celle de
   * l'étage commandait un second coffret et ses différentiels.
   */
  const listeDeLaMaison = () => {
    const t = useScanStore.getState();
    const { liste, pull, chutes } = listeDuLogement(t.walls, t.rooms, t.fixtures, t.ceiling, t.openings, t.objects, t.reperes);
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
      marquerCuisines(avecEauRelevee(roomInputs, objects), parts, objects),
      fixtures,
      wallRooms,
      placement,
      cheminements?.parCircuit,
      ceiling,
      { worktops: wallWorktops, logement, reperes },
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
      // Ce qui part ne se renumérote plus (voir `reperes`).
      useScanStore.getState().ecrireLesReperes();
      const { liste: list, pull, buy, chutes } = niveaux.length > 1 ? listeDeLaMaison() : listeDuNiveau();
      // Et la chute de tension de chaque circuit trop long.
      list.issues.push(...constatsDeChute(chutes));
      const tirage = { pull, buy };
      // L'entreprise et le client au cartouche, comme le dossier.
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
      useScanStore.getState().ecrireLesReperes();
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
        return {
          name: nom || `Pièce ${parts.indexOf(p) + 1}`,
          area: p.surface?.area ?? null,
          habitable: habitable.pieces.find((x) => x.roomId === p.roomId)?.habitable ?? null,
          perimeter: pts.length > 0 ? tour : null,
          height: hauteurDeLaPiece(p),
          // Ceux qu'on voit : une pièce accolée derrière n'en fait pas deux.
          walls: combienDeMurs(walls, parts, p),
          // La même surface murale qu'au PDF et à l'écran.
          mursNets: mursNetsDeLaPiece(p, openings),
        };
      });
      await RoomScan.shareText(
        // Sans le mode Électricité, le fichier s'arrête au métré des pièces.
        // Le fichier ouvert dit son niveau : ses pièces et ses meubles ne sont que les siens.
        buildMetreCsv(
          niveaux.length > 1 ? `${scanName} — ${nomDuNiveau(niveauCourant)}` : scanName,
          metre,
          modeElec ? list : null,
          // Le bordereau, ruban LED compris (revue « Fatou »).
          modeElec ? (maison ? maison.buy : buy) : null,
          !!maison,
          meublesDuMetre(objects, walls, rooms, parts),
          baiesDuMetre(tousLesMurs, toutesLesOuvertures, toutesLesPieces, niveaux),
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
        // L'appareillage et le plafond (rubans LED compris) en mode Électricité,
        // là où ils existent : l'écran et le PDF les taisent ailleurs.
        buildDxf({ walls, openings, rooms, fixtures: modeElec ? fixtures : [], objects: avecSonNom(objects, solDesMurs(walls), rooms), ceiling: modeElec ? ceiling : [] }),
        // Le niveau s'écrit comme au PDF et au tableur (voir `nomDeFichier`).
        dxfFilename(scanName, niveaux.length > 1 ? nomDuNiveau(niveauCourant) : undefined),
      );
    } catch (e: any) {
      const p = signaler('export', e, 'result');
      alerte(p.titre, p.message);
    }
  };

  /*
    LE CATALOGUE ROUVRE OÙ L'ON EN ÉTAIT — tour 7 : un meuble bas posé,
    « Meuble » revenait aux lits ; dix éléments de cuisine, dix fois la famille
    à retoucher. Le temps d'une séance d'édition. `pieces` : celle du meuble, et
    celle qui était choisie alors — en choisir une AUTRE ensuite, c'est passer
    à autre chose, et la nouvelle décide.
  */
  const derniereFamille = useRef<{ nom: string; pieces: (string | null | undefined)[] } | null>(null);
  /**
   * LE DERNIER MEUBLE POSÉ, le temps de la même séance : on continue souvent de
   * meubler sa pièce. Le meuble et non la pièce : glissé ailleurs, il y emmène
   * la suite ; repris par « Annuler », il ne dit plus rien.
   */
  const dernierMeuble = useRef<string | null>(null);
  /*
    LE PLAN À L'ÉCRAN, mesuré quand le catalogue s'ouvre ou qu'un meuble est choisi : la réponse arrive une
    image plus tard, et un appui sur un meuble n'attend pas. Rien ne bouge
    dessous tant qu'il est ouvert.
  */
  const cadreVu = useRef<CadreEcran | null>(null);
  const aRegarder = catalogue || !!selectedObjectId || !!meublesChoisis;
  useEffect(() => {
    if (!aRegarder) return;
    viseurPlan.current?.mesurer((c) => {
      cadreVu.current = c;
    });
  }, [aRegarder]);
  /** Ce qu'on range en quittant l'édition. */
  const rangerLEdition = useCallback(() => {
    setSelectedWallId(null);
    // Un meuble ne se tient qu'en édition : on le lâche en sortant.
    setSelectedObjectId(null);
    setObjDims(false);
    // La séance de meublage finit ici : la suivante repart de la pièce.
    derniereFamille.current = null;
    dernierMeuble.current = null;
    // Le plan qu'on relit est fini : plus un mur en tirets.
    fermerPiecesNeuves();
  }, [fermerPiecesNeuves, setSelectedWallId]);

  /** Le plan tel qu'il est à l'écran, quand on le connaît. */
  const planVu = (): PlanALEcran | null => {
    const [plan, cadre] = [viseurPlan.current?.cadrage() ?? null, cadreVu.current];
    return plan && cadre ? { toPx: plan.toPx, w: cadre.w, h: cadre.h } : null;
  };
  /** Ce meuble se voit-il ? Le vase du séjour partait sur une table hors de l'écran. */
  const sousLesYeux = (m: ObjectData) => seVoit(coinsDuMeuble(m), planVu());

  /** La copie se voit : sans place sous les yeux, le plan se recadre, et l'on ne la cherche pas. */
  const montrerLaCopie = (ids: string[]) => {
    const copies = useScanStore.getState().objects.filter((o) => ids.includes(o.id));
    if (!copies.every(sousLesYeux)) useRecadrage.getState().recadrer?.();
    haptic('succes');
  };
  const sansPlacePourLaCopie = () => {
    haptic('alerte');
    // Quoi faire, sur une ligne. Seule au plan, la pièce n'a pas de voisine à essayer.
    astuce(rooms.length > 1 ? 'Pas la place ici : changez de pièce.' : 'Pas la place ici : retirez un meuble.', { icone: 'dupliquer' });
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
  const poserAu = (item: CatalogItem, at: Pt, degage = false) => {
    const id = addObject(item, at.x, at.z, degage, degage ? sousLesYeux : undefined);
    if (!id) {
      // Il n'y tient pas, et le magasin vient de le dire : le catalogue s'efface devant le mot.
      setCatalogue(false);
      haptic('alerte');
      return null;
    }
    // Meubler, c'est modifier le plan : l'Édition ne tient plus au meuble touché, et la
    // séance continue. La rangée d'outils le dit au doigt ; VoiceOver ne la touche pas.
    ouvertAuToucher.current = null;
    const famille = familleDuMeuble({ modele: item.key, category: item.category });
    dernierMeuble.current = id;
    if (famille) {
      const chezLui = useScanStore.getState().objects.find((o) => o.id === id)?.roomId;
      derniereFamille.current = { nom: famille, pieces: [chezLui, targetRoomId] };
    }
    setQuete('');
    setCatalogue(false);
    setShowFurniture(true);
    setSelectedWallId(null);
    setSelectedOpeningId(null);
    setSelectedObjectId(id);
    const quoi = (Object.keys(HABILLAGES) as Habillage[]).find((k) => HABILLAGES[k].article === item.key);
    const porteur = useScanStore.getState().objects.find((o) => o.id === id);
    setHabillage(quoi && porteur?.modele !== item.key ? { id, quoi } : null);
    // Les cotes restent CACHÉES : on vient de poser un meuble, on veut le
    // placer, pas le redimensionner. La pastille de mesure les appellera.
    setObjDims(false);
    return id;
  };

  /** Pose un meuble au centre de la pièce demandée. */
  const poserDans = (item: CatalogItem, cible: RoomPart | null) => {
    return poserAu(item, cible?.labelAt ?? { x: 0, z: 0 }, true);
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
  /*
    LE TIROIR DES PIÈCES (choix 50). Touchée, la pièce va contre le mur choisi,
    ou à la meilleure cloison ; glissée, elle se montre à blanc sous le doigt
    (`volerLaPieceNeuve`) et le lâcher écrit exactement ce qu'on voyait.
  */
  const placeVue = useRef<Pt | null>(null);
  const [pieceAuPlan, setPieceAuPlan] = useState(false);
  const pieceEcrite = (id: string | null) => {
    if (!id) return;
    // Modifier le plan : l'Édition ne tient plus à l'élément touché.
    setEditMode(true);
    seuleSelection('piece');
    // Le bout de mur s'efface : sa carte cachait celle de la pièce neuve,
    // et son « Retirer » enlevait la façade.
    effacerRetour();
    fermerPiecesNeuves(id);
    setSelectedRoomId(id);
    setTiroir(true);
    direLaPiecePosee(id);
    haptic('succes');
  };
  const poserLaPiece = (m: RoomModel, mur: string | null) => pieceEcrite(poserUnePiece(m.largeur, m.profondeur, m.nom, { mur }));
  const suivreLaPiece = (m: RoomModel, page: { x: number; y: number } | null) => {
    const montrer = () => {
      const monde = page && viserLePlan(page);
      placeVue.current = monde || null;
      setPieceAuPlan(volerLaPieceNeuve(monde ? (st) => void st.poserUnePiece(m.largeur, m.profondeur, m.nom, { doigt: monde }) : null));
    };
    if (cadrePlan.current) {
      montrer();
      return;
    }
    viseurPlan.current?.mesurer((c) => {
      cadrePlan.current = c;
      montrer();
    });
  };
  const lacherLaPiece = (m: RoomModel, page: { x: number; y: number } | 'nulle part' | null) => {
    // Le geste coupé (un appel) garde la dernière place vue.
    const ou = page === 'nulle part' ? null : ((page && viserLePlan(page)) ?? placeVue.current);
    placeVue.current = null;
    cadrePlan.current = null;
    setPieceAuPlan(false);
    let id: string | null = null;
    atterrir(ou ? (st) => (id = st.poserUnePiece(m.largeur, m.profondeur, m.nom, { doigt: ou })) : undefined);
    pieceEcrite(id);
  };

  /** L'appui est tombé hors des murs : la lampe est dans la pièce la plus proche, et on dit laquelle. */
  const direLaLampeRentree = (nom: string, roomId: string, reliee = false) => {
    const i = rooms.findIndex((r) => r.id === roomId);
    const texte = rooms.length > 1 ? `${nom}\u00a0: ${rooms[i]?.name || `Pièce ${i + 1}`}, la pièce la plus proche.` : `${nom}\u00a0: dans la pièce la plus proche.`;
    // Reliée d'office, elle compte deux gestes.
    const faire = () => {
      if (reliee) useScanStore.getState().undo();
      useScanStore.getState().undo();
    };
    astuce(texte, { icone: 'elec', famille: 'historique', action: { label: 'Annuler', faire } });
    annoncer(texte);
  };
  /** Le retrait tapé ne tenait pas : le plus grand qui tient. */
  const direLeRetrait = (voulu: number, pris: number) => {
    if (Math.abs(voulu - pris) < 0.005) return;
    astuce(`Ruban à ${Math.round(pris * 100)}\u00a0cm des murs, faute de place.`, { icone: 'elec', famille: 'historique' });
  };

  const suivreLeMeuble = (item: CatalogItem, page: { x: number; y: number }) => {
    const juger = () => {
      const monde = viserLePlan(page);
      const ok =
        monde !== null &&
        [item, ...taillesPlusPetites(item).map((t) => t.item)].some((i) => lacherUnMeuble({ width: i.w, depth: i.d }, monde, sallesDuLacher()).pose);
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
    const a = (i: CatalogItem) => lacherUnMeuble({ width: i.w, depth: i.d }, monde, salles);
    // Trop grand pour la pièce visée : sa plus grande taille qui y rentre.
    const petit = a(item).pose ? null : taillesPlusPetites(item).find((t) => a(t.item).pose);
    const pris = petit?.item ?? item;
    const verdict = a(pris);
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
    // Dehors, l'app lui trouve son mur ; dedans, il reste où on l'a mis.
    if (!poserAu(pris, verdict.at, verdict.dehors)) return;
    haptic('succes');
    const chez = rooms.findIndex((r) => r.id === verdict.roomId);
    const nomDeLaSalle = salles.length > 1 ? rooms[chez]?.name || `Pièce ${chez + 1}` : '';
    if (direLaTaillePosee(item, nomDeLaSalle)) return;
    if (verdict.dehors) {
      direPose(item, nomDeLaSalle);
      return;
    }
    // Devenue celle du lit ou de la cuisine, elle ne se voit pas sur le plan : même mot qu'à l'appui.
    if (habilleUnMeuble()) direPose(item, nomDeLaSalle);
  };

  /** Le meuble rendu par la pose était déjà là : une tête de lit, une crédence l'a habillé. */
  const habilleUnMeuble = () => objects.find((o) => o.id === dernierMeuble.current);
  /**
   * OÙ IL EST ALLÉ — la pièce se devine, elle se dit donc, avec de quoi
   * revenir. La pièce choisie où il ne tenait pas se nomme : sans elle, on
   * croirait que le choix n'a pas été entendu. Un petit objet dit sur quel
   * meuble il est allé ; au sol, qu'il se glisse sur un meuble.
   */
  const direPose = (item: CatalogItem, piece: string) => {
    const st = useScanStore.getState();
    const habille = habilleUnMeuble();
    if (habille && st.objects.includes(habille)) {
      astuce(phraseDejaLa(item.key), { icone: 'meubles', famille: 'historique' });
      annoncer(phraseDejaLa(item.key));
      return;
    }
    const pose = sePose(item.key) ? st.objects.find((o) => o.id === dernierMeuble.current) : undefined;
    const sur = pose && porteurDe(pose, st.objects, solDesMurs(walls));
    const texte = phraseDeLaPose(item, piece, pose && { sur: sur ?? null, tous: st.objects, sol: solDesMurs(walls) });
    astuce(texte, {
      icone: 'meubles',
      // Avec les retours en arrière : « Annulé : … » le remplace.
      famille: 'historique',
      action: { label: 'Annuler', faire: () => useScanStore.getState().undo() },
    });
    annoncer(`${texte.replace(/\.$/, '')}. Annuler disponible.`);
  };

  /** Plus petit que choisi, faute de place : on le dit, et un appui ouvre le catalogue pour un autre. */
  const direLaTaillePosee = (item: CatalogItem, piece: string): boolean => {
    const id = dernierMeuble.current;
    const o = useScanStore.getState().objects.find((x) => x.id === id);
    const dit = o && !habilleUnMeuble() ? tailleDeRepli(item, o) : null;
    if (!o || !dit) return false;
    const texte = phraseDeLaTaille(dit, piece);
    astuce(texte, {
      icone: 'meubles',
      famille: 'historique',
      action: {
        label: 'Changer',
        faire: () => {
          if (!useScanStore.getState().objects.some((x) => x.id === o.id)) return;
          setSelectedObjectId(o.id);
          setRemplacant(o.id);
          setQuete('');
          setCatalogue(true);
        },
      },
    });
    annoncer(`${texte.replace(/\.$/, '')}. Changer disponible.`);
    return true;
  };

  /**
   * Pose le meuble dans la pièce qui lui va (voir `pieceDuMeuble`), sans
   * demander laquelle. On refuse ce qui ne RENTRE nulle part : un lit de 2 m
   * dans un dégagement de 1,20 ne se place pas, il se coince.
   */
  const placeObject = (item: CatalogItem) => {
    const salles = parts.filter((p) => p.surface);
    const rentre = (i: CatalogItem) => (p: RoomPart) => fitsInRoom({ width: i.w, depth: i.d }, p.surface!.pts);
    const entiers = salles.filter(rentre(item));
    // Et celles où une taille plus petite du même meuble rentre (voir `taillesPlusPetites`).
    const possibles = [...new Set([item, ...taillesPlusPetites(item).map((t) => t.item)].flatMap((i) => salles.filter(rentre(i))))];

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
        )} m de libre. La plus grande pièce du plan n'offre que ${fr(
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

    /*
      Une pièce tapée « Sur mesure » n'a pas encore de nom (revue « Théo »).
      Son rang se compte parmi TOUTES les pièces, comme dans « Décorer ».
    */
    const nomDe = (p: RoomPart) => {
      const i = rooms.findIndex((r) => r.id === p.roomId);
      return rooms[i]?.name || `Pièce ${(i < 0 ? parts.indexOf(p) : i) + 1}`;
    };
    const choisie = pieceAMeubler ?? targetRoomId;
    // Il reste dans la pièce qu'on regarde : trop grand pour elle, il ne part pas dans une autre.
    const tropPetite = salles.find((p) => p.roomId === choisie && !possibles.includes(p));
    if (tropPetite) {
      setCatalogue(false);
      haptic('alerte');
      astuce(tropGrandPourLaPiece(salles.length > 1 ? nomDe(tropPetite) : ''), { icone: 'meubles', famille: 'historique' });
      return;
    }
    const vue = planVu();
    const laPiece = (parmi: RoomPart[]) =>
      pieceDuMeuble(
        parmi.map((part) => ({ roomId: part.roomId, nom: nomDe(part), pts: part.surface!.pts, part })),
        {
          famille: familleDuMeuble({ modele: item.key, category: item.category }),
          choisie,
          derniere: objects.find((o) => o.id === dernierMeuble.current)?.roomId ?? null,
          vue,
        },
      );
    let cible = laPiece(possibles);
    // À sa taille dans une pièce du même genre, plutôt qu'en plus petit ici ; la pièce choisie, elle, le reste.
    if (cible && cible.roomId !== choisie && !entiers.includes(cible.part)) {
      const mieux = laPiece(entiers);
      if (mieux && familleDeLaPiece(mieux.nom) === familleDeLaPiece(cible.nom)) cible = mieux;
    }
    /*
      Un petit objet va où un meuble l'attend : un vase, à la table, pas par terre
      dans la salle d'eau. Mais parmi les pièces qu'on REGARDE (vote 54) : sur un
      plan approché d'une chambre, il reste dans la chambre.
    */
    if (cible && cible.roomId !== choisie && sePose(item.key)) {
      const piecesVues = piecesALEcran(possibles.map((part) => ({ roomId: part.roomId, nom: '', pts: part.surface!.pts, part })), vue).map((p) => p.part);
      // Parmi les meubles qu'on voit ; s'il n'y en a aucun, parmi tous ceux de ces pièces.
      const parmi = (o: ObjectData[]) => (p: RoomPart) => attenduIci(item.key, o.filter((x) => x.roomId === p.roomId));
      const vus = parmi(objects.filter(sousLesYeux));
      const rang = piecesVues.some((p) => vus(p) < Infinity) ? vus : parmi(objects);
      const mieux = Math.min(...piecesVues.map(rang));
      const ailleurs = !piecesVues.includes(cible.part);
      if (ailleurs || (rang(cible.part) === Infinity && mieux < Infinity)) cible = laPiece(mieux < Infinity ? piecesVues.filter((p) => rang(p) === mieux) : piecesVues) ?? cible;
    }
    if (cible) {
      if (!poserDans(item, cible.part)) return;
      if (direLaTaillePosee(item, salles.length > 1 ? cible.nom : '')) return;
      // Une seule pièce : il ne pouvait aller nulle part ailleurs.
      if (salles.length > 1 || sePose(item.key) || habilleUnMeuble()) direPose(item, salles.length > 1 ? cible.nom : '');
      return;
    }

    poserDans(item, null);
  };

  /*
    CE PLAN S'ENREGISTRE-T-IL SEUL ? Alors pas de bouton : il clignotait une
    seconde et demie à chaque geste. Il reste là où lui seul enregistre : la
    retouche d'un plan client (mode Électricité), et après une écriture ratée. Mêmes règles que l'enregistrement automatique plus haut.
  */
  const sEnregistreSeul = !modeElec || planJamaisEnregistre();

  /**
   * « Modifié hier à 18h05 » : la date d'enregistrement du scan ouvert.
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
      if (sEnregistreSeul) return 'Enregistrement automatique…';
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
    return `Modifié ${quand}`;
  })();

  const selectedOpening =
    openings.find((o) => o.id === selectedOpeningId) ?? null;

  /** Retaille une menuiserie : sa largeur autour de son axe, sa hauteur
   *  depuis son allège. */
  const promptOpening = (id: string, quoi: 'largeur' | 'hauteur') => {
    const o = openings.find((x) => x.id === id);
    if (!o) return;
    const large = quoi === 'largeur';
    const actuel = large ? segLength(o) : o.height;
    // Ce que le mur permet ICI : on ne propose que cela, et on le dit.
    const max = large ? largeurMaxDe(o, walls, openings) : hauteurMaxDe(o, walls);
    const courantes = large
      ? largeursDuModele(modeleDe(o, murPorteurDe(o, walls).sol))
      : hauteursCourantes(o.type as 'door' | 'window' | 'opening');
    const choix = largeursPossibles(courantes, max);
    setPrompt({
      title: `${large ? 'Largeur' : 'Hauteur'} ${deLaBaie(o, murPorteurDe(o, walls).sol)}`,
      subtitle: large
        ? 'Elle se retaille autour de son axe.'
        : choix.length < courantes.length || choix.some((v, i) => v !== courantes[i])
          ? motDuMaximum(Infinity, max, quoi) ?? undefined
          : 'Le bas ne bouge pas : le haut suit.',
      value: String(Math.round(actuel * 100)),
      unit: 'cm',
      numeric: true,
      /* Les cotes du commerce, à toucher plutôt qu'à taper — et celles de
         SON modèle : une porte double ne fait pas 63. */
      choix: large ? pastillesDeLargeur(largeursProposees(o, walls, openings, courantes, rooms)) : pastilles(choix, 'cm'),
      verifier: verifierCentimetres(large ? 'Largeur' : 'Hauteur', BORNES_MENUISERIE.min, BORNES_MENUISERIE.max),
      onSubmit: (t) => {
        const v = lireCentimetres(t);
        if (v === null || !(v > 0)) return;
        if (large) resizeOpening(id, v, undefined);
        else resizeOpening(id, undefined, v);
        direLaPlace(id, motDuMaximum(v, max, quoi));
      },
    });
  };

  /**
   * CE QUE LE MUR N'A PAS PERMIS, ET CE QUE L'APP A ADAPTÉ, DITS EN CLAIR —
   * relevé du patron : il demandait plus large, rien ne bougeait, et l'app se
   * taisait. Une porte qui glisse se range d'elle-même ; quand le mur ne le
   * permet nulle part, on propose ce qui marche ici, d'un appui.
   */
  /** `neuve` : son modèle vient de changer, et l'on dit aussi ce que ce mur demande (porteur, façade) ; une fois, pas à chaque geste. */
  const direLaPlace = (id: string, mot: string | null, cible?: Pt, neuve = false) => {
    const st = useScanStore.getState();
    const o = st.openings.find((x) => x.id === id);
    const { adaptee } = st;
    if (adaptee) useScanStore.setState({ adaptee: null });
    // Ce qu'on disait du geste d'avant ne vaut plus ; « Annulé : … » remplace aussi ces mots-ci (« La mettre là » restait, la porte revenue).
    useAstuce.getState().retirer('historique');
    const dire = (quoi: string, action?: { label: string; faire: () => void }) => astuce(quoi, { icone: 'ouvertures', famille: 'historique', ...(action ? { action } : {}) });
    if (mot === MOT_DEHORS && cible)
      return dire(mot, {
        label: 'La mettre là',
        faire: () => {
          const suite = useScanStore.getState().deplacerOuverture(id, cible, true);
          direLaPlace(id, suite);
        },
      });
    if (adaptee?.id === id) return dire(adaptee.mot, adaptee.rienDeFait ? undefined : { label: 'Annuler', faire: () => useScanStore.getState().undo() });
    if (mot) return dire(mot);
    const conseil = o ? conseilDeLaPorte(o, st.walls, st.openings, st.rooms) : null;
    if (!o || !conseil || !(neuve || conseil.manque)) return;
    const { modele, epaissir } = conseil;
    dire(
      conseil.mot,
      epaissir
        ? { label: 'Épaissir le mur', faire: () => useScanStore.getState().epaissirPourLeCaisson(epaissir) }
        : modele
          ? {
              label: modele === 'coulissante' ? 'Coulissante' : 'Porte qui bat',
              faire: () => {
                useScanStore.getState().setModeleOuverture(id, modele);
                direLaPlace(id, null, undefined, true);
              },
            }
          : undefined,
    );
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
    const max = Math.max(0, murPorteurDe(o, walls).hauteur - o.height);
    setPrompt({
      /*
        LE MOT SIMPLE MÈNE, LE MOT DU MÉTIER SUIT — sortie tout public :
        « allège » est le mot juste, et un mot que personne d'autre
        n'emploie. Écrit ainsi, le pro s'y retrouve et le particulier
        comprend ce qu'il règle. Le dossier PDF, document d'étude remis à
        des artisans, garde sa voix de pro.
      */
      title: 'Bas de fenêtre (allège)',
      subtitle: 'Du sol au bas de la fenêtre.',
      /* Depuis le SOL DU MUR, pas depuis le zéro du repère : ARKit place
         son origine à hauteur de main, et la cote lue au bandeau ne
         correspondait alors à rien de ce qu'on mesure sur place. */
      value: String(Math.round(Math.max(0, o.yCenter - o.height / 2 - murPorteurDe(o, walls).sol) * 100)),
      unit: 'cm',
      numeric: true,
      /* Zéro pour une porte-fenêtre, 110 au-dessus d'un plan de travail :
         quatre appuis qui couvrent presque tout un logement. */
      choix: pastilles(ALLEGES_COURANTES.filter((v) => v <= max + 1e-6), 'cm'),
      verifier: verifierCentimetres('Bas de fenêtre', BORNES_ALLEGE.min, BORNES_ALLEGE.max, { zero: true }),
      onSubmit: (t) => {
        const v = lireCentimetres(t, { zero: true });
        if (v === null) return;
        setAllege(id, v);
        if (v > max + 0.005) direLaPlace(id, `${Math.floor(max * 100 + 0.05)} cm au plus : elle touche le plafond.`);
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
  /** Le mur dont on veut « Une partie ». */
  const partieDuMur = useMemo(
    () => (partieDe ? murEntier(walls, parts, partieDe.id, partieDe.vuDe) : null),
    [walls, parts, partieDe],
  );
  /** LE MUR CHOISI, D'UN ANGLE À L'AUTRE : tout ce que la carte dit et fait passe par lui. Ou le bout demandé exprès. */
  const murTenu = useMemo(() => {
    const e = murPris && murEntier(walls, parts, murPris.id, murPris.vuDe);
    const w = e && walls.find((x) => x.id === e.mur.id);
    return e && w && partieDuMur?.ids.includes(w.id) ? unMorceau(w, e.cote, e.piece) : e;
  }, [walls, parts, murPris, partieDuMur]);
  /*
    LE MUR CONTRE LEQUEL S'ACCOLE UNE PIÈCE — contrôle du 30/12 : sur un mur
    percé, l'appui prend un BOUT, et la pièce demandée « contre ce mur »
    partait à côté du plan. Un bout désigne son mur entier.
  */
  const murChoisi = useMemo(() => {
    const tenu = selectedWallId ?? walls.find((w) => w.id === pier?.wallId && niveauDe(w) === niveauCourant)?.id ?? null;
    if (!murTenu || murTenu.ids.length < 2) return tenu;
    // Une pièce tient déjà derrière une partie de ce mur : la suivante va contre le plus long bout libre.
    const libres = murTenu.morceaux.filter((m) => rooms.filter((r) => r.wallIds?.includes(m.id)).length < 2);
    return [...libres].sort((p, q) => q.a - q.de - (p.a - p.de))[0]?.id ?? tenu;
  }, [selectedWallId, walls, pier, niveauCourant, murTenu, rooms]);
  // Une cloison entre deux pièces n'a pas de côté libre : la feuille promettait
  // « contre le mur choisi » et la pièce partait à l'autre bout du logement.
  const cloisonChoisie = !!murChoisi && rooms.filter((r) => r.wallIds?.includes(murChoisi)).length > 1;
  const murDAppui = cloisonChoisie ? null : murChoisi;
  const solsDesPieces = useMemo(() => parts.map((p) => p.surface?.pts ?? []).filter((pts) => pts.length >= 3), [parts]);
  // Dit une fois qu'elle se prépare, une fois qu'elle est là ; la visite, par-dessus, parle pour elle-même.
  const annoncee = useRef(false);
  useEffect(() => {
    if (passage === 'attente') {
      if (!attenteDite || explorant) return;
      if (!annoncee.current) annoncer(PREPARATION_DE_LA_3D);
      annoncee.current = true;
      if (maquetteTarde) annoncer(LA_3D_TARDE);
      return;
    }
    if (annoncee.current && passage === 'monte' && !explorant) annoncer('La 3D est là.');
    annoncee.current = false;
  }, [passage, attenteDite, maquetteTarde, explorant]);
  /** Ce que les idées d'éclairage lisent : l'étage affiché. */
  const planAEclairer = useMemo(
    () => ({ walls, openings, rooms, parts, objects, fixtures, ceiling, trame, electricite: modeElec }),
    [walls, openings, rooms, parts, objects, fixtures, ceiling, trame, modeElec],
  );
  /** Les Idées lisent l'étage affiché ; la cuisine, elle, peut être à un autre. */
  const planAMeubler = useMemo(() => {
    const dehors = new Set(toutesLesPieces.filter((r) => !rooms.some((x) => x.id === r.id)).map((r) => r.id));
    const st = useScanStore.getState();
    const cuisineAuxAutresEtages = dehors.size > 0 &&
      (toutesLesPieces.some((r) => dehors.has(r.id) && estCuisine(r.name, r.kind)) || st.objects.some((o) => dehors.has(o.roomId ?? '') && /stove|cooktop|oven/.test(o.category)));
    return { ...planAEclairer, cuisineAuxAutresEtages };
  }, [planAEclairer, toutesLesPieces, rooms]);
  const surface = totalArea(parts);
  /*
    LA SURFACE HABITABLE DU LOGEMENT — relevé du patron, point 2 de la
    réflexion « grand public » : le chiffre qu'on écrit dans une annonce.
  */
  const habitable = useMemo(() => surfacesHabitables(rooms, parts, objects), [rooms, parts, objects]);
  /** Une pièce attend à côté du plan : qui reçoit l'image doit le savoir aussi. */
  const provisoire = mentionProvisoire(piecesAPlacer(rooms).length);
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
  const { heurtees: portesBloquees, deTravers } = useMemo(() => departagerLesGenes(battants, bloquages, objects), [battants, bloquages, objects]);
  /** Pourquoi cette porte est rouge, ou quel meuble dépasse devant elle. Rien, quand on passe. */
  const gene = (porteId: string): string | null => {
    const ids = showFurniture && !nu ? bloquages.get(porteId) ?? [] : [];
    const noms = objects.filter((o) => ids.includes(o.id)).map((o) => nomDansLaPile(o, objects, solDesMurs(walls), rooms).toLowerCase());
    if (noms.length > 0 && !portesBloquees.has(porteId)) return direDeTravers(noms);
    return noms.length > 0 ? `Gênée par un meuble\u00a0: ${noms.map((n) => n.replace(/(\d) /g, '$1\u00a0')).join(', ')}` : null;
  };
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
    () => (selectedObject ? passageDuMeuble(selectedObject, { walls, openings, rooms, objects }) : null),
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
      deTravers: Set<string>;
    };
  } | null>(null);
  const verdictsDe = (o: ObjectData) => {
    if (o === selectedObject) {
      return { calage, dansLaPiece, passage: verdictDePassage, bloquages, portes: portesBloquees, deTravers };
    }
    if (verdictsEnVol.current?.o === o) return verdictsEnVol.current.v;
    const memesCotes =
      !!selectedObject &&
      selectedObject.id === o.id &&
      selectedObject.width === o.width &&
      selectedObject.depth === o.depth &&
      selectedObject.height === o.height &&
      selectedObject.roomId === o.roomId;
    const places = objects.map((x) => (x.id === o.id ? o : x));
    const b = meublesQuiBloquent(battants, places, solDesMurs(walls));
    const gens = departagerLesGenes(battants, b, places);
    const v = {
      calage: calerDansLaNiche(o, walls),
      dansLaPiece: meubleDansLaPiece(o, parts.map((p) => p.surface?.nu ?? p.surface?.pts ?? [])),
      passage: memesCotes ? verdictDePassage : passageDuMeuble(o, { walls, openings, rooms, objects }),
      bloquages: b,
      portes: gens.heurtees,
      deTravers: gens.deTravers,
    };
    verdictsEnVol.current = { o, v };
    return v;
  };
  // Une référence : le dessin des meubles est gardé d'un rendu à l'autre.
  const verdictsDuMoment = useRef(verdictsDe);
  verdictsDuMoment.current = verdictsDe;
  const deTraversEnVol = useCallback((o: ObjectData) => verdictsDuMoment.current(o).deTravers.has(o.id), []);
  /**
   * La dernière fiche du meuble : neuve à chaque rendu de l'écran, gardée
   * pendant un glissé. La place d'une alerte vue en route y reste jusqu'au
   * lâcher : au ras d'une porte ou d'un mur, elle va et vient à chaque
   * centimètre, et la fiche sautait sous le doigt.
   */
  const ficheDite: { alarme: boolean; place: number; fiche: React.JSX.Element | null } = { alarme: false, place: 0, fiche: null };
  /** Son nom sur la fiche, le même que sur la carte qui l'a fait choisir : « Meuble haut ». */
  const nomEnPile = (o: ObjectData) => nomDansLaPile(o, objects, solDesMurs(walls), rooms);
  /** La dernière mesure tapée n'est pas passée : le chiffre change, on dit pourquoi et quoi faire. */
  const [retenu, setRetenu] = useState<(Retenu & { objets: readonly ObjectData[] }) | null>(null);
  const mesurer = (o: ObjectData, v: { width?: number; depth?: number; height?: number; base?: number }) => {
    if (v.width !== undefined && v.depth !== undefined) resizeObject(o.id, v.width, v.depth);
    else setObjectHeight(o.id, v.height, v.base);
    const objets = useScanStore.getState().objects;
    const objet = objets.find((x) => x.id === o.id);
    const r = objet ? phraseDuRetenu(o, objet, v, objects, solDesMurs(walls), rooms) : null;
    setRetenu(r ? { ...r, objets } : null);
    annoncer(r && enParole(r.par));
  };
  /** Le meuble haut au-dessus du bas, d'un appui : même largeur, mêmes bords. */
  const memeLargeur = (o: ObjectData) => {
    const r = estVerrouille(o) ? null : commeCeluiDuDessous(o, objects, { walls, openings, rooms });
    if (!r) return undefined;
    const nom = nomEnPile(r.autre);
    return {
      mot: /^Meuble (haut|bas)$/.test(nom) ? `Même largeur que le ${nom.toLowerCase()}` : `Même largeur que celui du ${r.enBas ? 'dessous' : 'dessus'}`,
      faire: () => {
        useScanStore.getState().memeLargeur(o.id);
        haptic('succes');
      },
    };
  };
  /** La porte que ce meuble empêche de s'ouvrir, en une phrase. */
  const porteGenee = (v: { bloquages: typeof bloquages; portes: Set<string> }, id: string) => {
    const porte = [...v.bloquages].find(([, ids]) => ids.includes(id))?.[0];
    const o = porte ? openings.find((x) => x.id === porte) : undefined;
    return o ? `${v.portes.has(o.id) ? 'Gêne' : 'Dépasse devant'} ${nomDeLaPorte(o, rooms, parts)}` : null;
  };
  /**
   * La phrase sous « Mesures » et le rouge sur le plan, d'un même pas : dès
   * qu'un meuble a bougé, ou qu'un autre est choisi, elle n'est plus vraie.
   */
  const retenuIci =
    retenu && selectedObject && objDims && retenu.objets === objects && !retenu.ids.includes(selectedObject.id) && !porteGenee({ bloquages, portes: portesBloquees }, selectedObject.id)
      ? retenu
      : null;
  // Et elle ne revient pas : « Annuler » ramenait les meubles où ils étaient, et la phrase avec eux.
  useEffect(() => {
    if (retenu && !retenuIci) setRetenu(null);
  }, [retenu, retenuIci]);
  // Le meuble part sous le doigt : ses flèches reviennent tout de suite, pas au lâcher.
  useEffect(
    () => (retenu ? useEnVol.subscribe((v) => v.objet?.id === selectedObjectId && setRetenu(null)) : undefined),
    [retenu, selectedObjectId],
  );
  /** Ce qui ne va pas à la place où on le tient, au centimètre : « Dépasse de 12 cm » se compte sous le doigt. */
  const pucesDuMeuble = (enMain: ObjectData) => {
    const { calage: niche, passage: verdict, dansLaPiece: place } = verdictsDe(enMain);
    // « Rentre ✓ » ne se dit plus — demande du patron : « enlève le
    // “rentre” lors de la sélection d'un meuble ». Seul le dépassement
    // s'affiche, comme le « ne passe pas ».
    const depasse = place && !place.dedans ? Math.round(place.depasse * 100) : null;
    const porte = porteGenee(verdictsDe(enMain), enMain.id);
    return (
      <View
        style={[styles.pucesDuMeuble, enMain !== selectedObject && { minHeight: ficheDite.place }]}
        onLayout={(e) => (ficheDite.place = Math.max(ficheDite.place, e.nativeEvent.layout.height))}>
        {porte ? <Text style={[stylesBarres.bandeauSous, stylesBarres.bandeauGene, styles.geneDuMeuble]}>{porte}</Text> : null}
        {/* Il dépasse de la pièce : la première alerte. */}
        {depasse !== null ? (
          <View accessibilityRole="text" accessibilityLabel={`Dépasse de ${depasse}\u00A0cm`} style={[styles.puceDuMeuble, { borderColor: teinte.danger }]}>
            <Text style={styles.puceDuMeubleTexte} numberOfLines={1}>
              {`Dépasse de ${depasse} cm`}
            </Text>
          </View>
        ) : null}
        {verdict && !verdict.ok ? (
          <Presse
            accessibilityRole="button"
            accessibilityLabel={verdict.court}
            style={[styles.puceDuMeuble, { borderColor: teinte.amber }]}
            onPress={() => alerte('Il ne passe pas', verdict.detail)}>
            <Text style={styles.puceDuMeubleTexte} numberOfLines={1}>
              {verdict.court}
            </Text>
          </Presse>
        ) : null}
        {niche ? (
          <Presse
            accessibilityRole="button"
            accessibilityLabel="Caler le meuble dans sa niche"
            style={[styles.puceDuMeuble, { borderColor: teinte.blue }]}
            onPress={() => calerMeuble(enMain.id)}>
            <Text style={styles.puceDuMeubleTexte} numberOfLines={1}>
              Caler dans sa niche
            </Text>
          </Presse>
        ) : null}
      </View>
    );
  };
  /*
    LE PLAN MONTE QUAND LA FICHE CACHERAIT SON MEUBLE, et redescend avec elle.

    En JS, pas sur le fil natif : le plan se touche pendant ce temps, et le
    doigt se lit dans le cadre MESURÉ. Une translation native ne se mesure pas
    toujours, et le pincement partait à côté des doigts.

    Jamais sous le doigt : le meuble en vol passe derrière la fiche, et le plan
    se range au lâcher, quand le magasin apprend sa place.
  */
  const monte = useRef(new Animated.Value(0)).current;
  const monteVers = useRef(0);
  const hFiche = useRef(0);
  const surUnMeuble = vue === '2d' && !capturing && showFurniture && !!selectedObject;
  const rangerLePlan = useRef(() => {});
  rangerLePlan.current = () => {
    if (useEnVol.getState().objet) return;
    const boite = surUnMeuble && hFiche.current > 0 ? viseurPlan.current?.tenu() : null;
    const vers = boite ? leveePourLaFiche(boite, boite.cadre - ligneOutils - hFiche.current, basTete) : 0;
    if (Math.abs(vers - monteVers.current) < 1) return;
    monteVers.current = vers;
    Animated.timing(monte, { toValue: vers, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  };
  const laFicheMesure = useCallback((h: number) => {
    hFiche.current = h;
    rangerLePlan.current();
  }, []);
  useEffect(() => rangerLePlan.current(), [surUnMeuble, selectedObject, ligneOutils, basTete]);
  // Une seule pièce : l'outil de nommage n'a pas besoin de sélection.
  const targetRoomId =
    selectedRoomId ?? (rooms.length === 1 ? rooms[0].id : null);
  const targetRoom = rooms.find((r) => r.id === targetRoomId) ?? null;
  /** La famille sur laquelle le catalogue s'ouvre. */
  const familleAuCatalogue = (() => {
    const o = remplacant ? objects.find((x) => x.id === remplacant) : selectedObject;
    const sienne = o && familleDuMeuble(o);
    if (sienne || o?.id === remplacant) return sienne ?? familleDeLaPiece(targetRoom?.name);
    const derniere = derniereFamille.current;
    const chez = rooms.find((r) => r.id === pieceAMeubler) ?? targetRoom;
    const ailleurs = !!chez && !derniere?.pieces.includes(chez.id);
    return (ailleurs ? familleDeLaPiece(chez.name) : null) ?? derniere?.nom ?? familleDeLaPiece(chez?.name);
  })();
  /*
    LA CUISINE QU'ON MEUBLE N'A PAS DE PLAQUE : « Plaque de cuisson » ouvre sa
    liste (voir `FurnitureSheet`). Sans pièce choisie, sous « Cuisine » seulement.
  */
  const plaqueEnTete = useMemo(() => {
    if (remplacant) return [];
    const chez = rooms.find((r) => r.id === (pieceAMeubler ?? selectedObject?.roomId ?? targetRoomId));
    if (chez) return cuisineSansPlaque(chez, objects) ? ['Cuisine', ...(familleAuCatalogue ? [familleAuCatalogue] : [])] : [];
    const cuisines = rooms.filter((r) => estCuisine(r.name, r.kind));
    return cuisines.length > 0 && cuisines.every((r) => cuisineSansPlaque(r, objects)) ? ['Cuisine'] : [];
  }, [remplacant, rooms, pieceAMeubler, selectedObject, targetRoomId, objects, familleAuCatalogue]);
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
      objets: avecSonNom(objects.filter((o) => o.roomId === targetRoom.id), solDesMurs(walls), [targetRoom]),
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
  const roomInputs = useMemo(() => {
    const comprises = new Map(piecesDuLogement.map((r) => [r.id, r]));
    return roomInputsOf(rooms.map((r) => ({ ...r, usage: comprises.get(r.id)?.usage })), parts);
  }, [rooms, parts, piecesDuLogement]);
  const wallRooms = useMemo(() => wallToRooms(roomInputs), [roomInputs]);
  const placement = useMemo(
    () => fixturePlacement(fixtures, walls, roomInputs),
    [fixtures, walls, roomInputs],
  );
  /**
   * Plans de travail par mur : la règle des 1,30 m dit « hors plan de
   * travail », encore faut-il savoir où il y en a un.
   */
  const wallWorktops = useMemo(() => plansDeTravailParMur(walls, roomInputs, objects), [walls, roomInputs, objects]);

  /**
   * Cheminement des gaines et métré : même source que l'export, pour que le
   * document et l'écran ne racontent jamais deux choses.
   */
  /*
    LES ANALYSES ATTENDENT QUE LE DOIGT SE LÈVE — voir `store/geste`.

    Glisser un mur, un meuble, un spot écrit le magasin à chaque image, et
    relançait ici, à chaque image, les cheminements, les circuits,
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

  // Pour les circuits seulement ; `roomInputs`, au contrôle, reste sans marque.
  const piecesDesCircuits = useMemo(
    () => marquerCuisines(fige.rooms, fige.parts, fige.objects, toutesLesPiecesDuLogement),
    [fige.rooms, fige.parts, fige.objects, toutesLesPiecesDuLogement],
  );
  const cheminements = useMemo(
    () => planRoutes(fige.walls, piecesDesCircuits, fige.parts, fige.fixtures, fige.placement, fige.ceiling, fige.openings, reperes),
    [fige.walls, piecesDesCircuits, fige.parts, fige.fixtures, fige.placement, fige.ceiling, fige.openings, reperes],
  );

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
    les circuits. Deux appels donneraient deux découpages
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
      return circuitsDuLogement(tout.walls, tout.rooms, tout.fixtures, tout.ceiling, tout.objects, reperes);
    }
    const pieceDe = (f: Fixture) =>
      piecesDesCircuits.find((r) => r.id === fige.placement.get(f.id));
    return planCircuits(
      fige.fixtures,
      (f) => pieceDe(f)?.name ?? '',
      (f) => priseDeCuisine(f, pieceDe(f)),
      (f) => pieceDe(f)?.id,
      fige.ceiling,
      (id) => piecesDesCircuits.find((r) => r.id === id)?.name,
      nombreDePrincipales(fige.roomInputs),
      surfaceDesPieces(fige.roomInputs),
      reperes,
    );
    // Le niveau figé sert de signal ; une maison à étages relit tout le magasin.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fige.fixtures, piecesDesCircuits, fige.placement, fige.ceiling, fige.roomInputs, niveaux.length, reperes]);
  const marks = useMemo(() => pointMarks(circuitsDuPlan), [circuitsDuPlan]);
  // Un numéro montré se garde : la prise ajoutée ensuite prend le suivant (voir `reperes`).
  useEffect(() => useScanStore.getState().retenirLesReperes(), [circuitsDuPlan]);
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
    (`onClosed` de la coquille, comme le font les menus et le tableau
    existant), mais les feuilles d'où partent ces suites — le tableau fini,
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
    () => volumesDesAppareils(fige.walls, fige.rooms, fige.fixtures, fige.placement, fige.objects, fige.ceiling),
    [fige.objects, fige.walls, fige.fixtures, fige.ceiling, fige.rooms, fige.placement],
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
  const chevauchements = useMemo(() => {
    // Posée à côté de la vasque, la bougie ne la chevauche pas (voir `posesSurMeubles`).
    const portesPar = porteurs(fige.objects, solDesMurs(fige.walls));
    return meublesQuiSeChevauchent(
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
    ).filter(([a, b]) => (!duReleve(a) || !duReleve(b)) && portesPar.get(a) !== b && portesPar.get(b) !== a);
  }, [fige.objects, fige.walls]);
  const meublesEnConflit = useMemo(() => new Set(chevauchements.flat()), [chevauchements]);
  /** Les endroits que le scan a laissés ouverts : en orange sur le plan, un appui les ferme. */
  const fermetures = useMemo(() => fermeturesDe({ walls: fige.walls, objects: fige.objects }), [fige.walls, fige.objects]);
  const issues: Constat[] = useMemo(
    () => [
      ...fermetures.map((f, n) => ({
        key: `po${n}`,
        message: f.trou ? 'Un mur s’interrompt' : 'Il manque un mur',
        hint: 'Le trait orange sur le plan montre où. Une fois fermée, la pièce aura sa surface.',
        severity: 'alerte',
        code: 'ouvert',
      })),
      ...checkPlan(fige.walls, fige.rooms, fige.openings)
        // Un trait orange montre déjà par où la pièce est ouverte : une seule carte.
        .filter((i) => i.kind !== 'contour' || fermetures.length === 0)
        .map((i, n) => ({
        key: `p${n}`,
        message: i.message,
        hint: i.hint,
        severity: i.severity as string,
        wallId: i.wallId,
        autreId: i.autreId,
        openingId: i.openingId,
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
            : i.remettre
              ? ({ type: 'remettre', ...i.remettre } as const)
              : undefined,
      })),
      ...elecIssues.map((i, n) => ({
        key: `e${n}`,
        message: i.message,
        hint: i.regle,
        severity: i.severity as string,
        roomId: i.roomId,
        fixtureId: i.fixtureId,
        ceilingId: i.ceilingId,
        // Le sujet et le geste voyagent avec le constat : l'icône de la
        // ligne et son bouton « corriger » en vivent.
        code: i.code,
        fix: i.fix,
        manque: estUnManque(i),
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
        const nomIci = (o: ObjectData) => nomDansLaPile(o, fige.objects, solDesMurs(fige.walls), fige.rooms);
        const na = ma ? nomIci(ma) : 'Un meuble';
        const nb = mb ? nomIci(mb).toLowerCase() : 'un autre';
        return {
          key: `m${n}`,
          message: `${na} et ${nb} se chevauchent`,
          hint: 'Glissez l’un des deux, ou « Placer au centimètre » à 0 cm de l’autre.',
          severity: 'alerte',
          code: 'meuble',
          roomId: ma?.roomId,
          objectId: duReleve(a) ? b : a,
          autreId: duReleve(a) ? a : b,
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
          const bat = ids.some((id) => {
            const m = fige.objects.find((o) => o.id === id);
            return !!m && dansLeBattant(battantsDesPortes(fige.openings, fige.walls, fige.rooms), porteId, m);
          });
          return {
            key: `b${n}`,
            openingId: porteId,
            // Son nom, comme au chevauchement plus haut : « Mon canapé » posé
            // sur mesure s'y lisait « rangement », sa catégorie.
            message: `${nom.charAt(0).toUpperCase()}${nom.slice(1)} : ${
              ids.length > 1 ? 'des meubles gênent' : `${meuble ? nomDansLaPile(meuble, fige.objects, solDesMurs(fige.walls), fige.rooms).toLowerCase() : 'un meuble'} gêne`
            } ${bat ? 'son ouverture' : 'le passage'}`,
            hint: bat
              ? 'Le vantail heurte le meuble avant d’être grand ouvert. Décalez le meuble, ' +
                'ou faites ouvrir la porte de l’autre côté depuis son menu.'
              : 'Le meuble est en travers de la porte. Décalez-le pour pouvoir entrer.',
            // « Décalez le meuble » : l'appui le choisit, LUI. Il menait à la
            // pièce, et tirer sur le canapé arrachait tout le salon.
            objectId: ids.find((id) => !duReleve(id)) ?? ids[0],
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
    [fige.walls, fige.rooms, fige.openings, fige.objects, fige.parts, elecIssues, modeElec, cheminements, chevauchements, fermetures],
  );
  /*
    LE CONTRÔLE ET SES BOUTONS — chaque réparation se joue d'abord à blanc
    (voir `store/reparer`) : toutes ensemble, elles figeraient la feuille au
    moment où elle s'ouvre. Elle s'ouvre donc tout de suite, et les boutons
    arrivent d'un coup, cherchés un constat à la fois entre deux images.
  */
  const [reparations, setReparations] = useState<ReadonlyMap<string, Reparation>>(new Map());
  useEffect(() => {
    if (!checking) return undefined;
    const pour = reparateur(useScanStore.getState(), modeElec);
    const trouvees = new Map<string, Reparation>();
    let k = 0;
    let suite: ReturnType<typeof setTimeout>;
    const chercher = () => {
      if (k >= issues.length) return setReparations(trouvees);
      const issue = issues[k++];
      const fix = pour(issue);
      if (fix) trouvees.set(cleDe(issue), fix);
      suite = setTimeout(chercher, 0);
      return undefined;
    };
    suite = setTimeout(chercher, 0);
    return () => clearTimeout(suite);
  }, [checking, issues, modeElec]);
  const constats = useMemo(
    () =>
      issues.map((i) => {
        const fix = i.fix ? undefined : reparations.get(cleDe(i));
        return fix ? { ...i, fix, hint: fix.hint ?? i.hint } : i;
      }),
    [issues, reparations],
  );
  const [repare, setRepare] = useState<string | null>(null);
  const alertes = useMemo(
    () => issues.filter((i) => i.severity === 'alerte').length,
    [issues],
  );
  /** Parmi elles, ce qui reste à poser : le bouclier ne le compte pas (voir `estUnManque`). */
  const manques = useMemo(() => issues.filter((i) => i.manque).length, [issues]);
  /*
    LA NORME ATTEND LE PREMIER APPAREIL. Sans lui, un seul défaut de relevé
    allumait la pastille ET y comptait toutes les prises « manquantes ».
    Une lampe choisie dans les idées d'éclairage n'en est pas un.
  */
  const elecCommencee = estEquipe({ fixtures, ceiling });
  const aPrevoir = alimentationsAPrevoir(fixtures, ceiling).length > 0;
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
        // Un mur qu'on est en train de tracer n'est pas un bout de mur isolé.
        (i) => i.severity === 'alerte' && !i.key.startsWith('e') && !(trace && (i.code === 'murCourt' || i.code === 'murIsole')),
      ).length,
    [issues, trace],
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
    d'outils. Le plan déclare où finit son en-tête ; l'hôte des astuces s'y
    accroche. En quittant le plan, elles retournent en bas.
  */
  const rangeeDuHaut = useRef<View>(null);
  /* Une chose attend qu'on touche le plan : la consigne est affichée. */
  const poseArmee =
    vue === '2d' &&
    !capturing &&
    !!(
      pendingKind ||
      pendingCeiling ||
      pendingEclairage ||
      pendingLink ||
      pendingLienMur ||
      // Un mur qu'on va poser s'arme comme le reste, et se décommande là.
      posesMur ||
      // La note aussi : voir `EnAttente`.
      pendingNote ||
      noteADeplacer
    );
  /** Un appui sur le plan ouvre ce qu'il touche — sauf quand le plan attend autre chose du doigt. */
  const toucherOuvre = !editMode && !capturing && !mesurant && !recalage && !poseArmee;
  /** Hors édition, l'appui sur `id` y entre. Dans le même rendu que le choix : la fiche paraît d'un coup. */
  const ouvrirAuToucher = (id: string) => {
    if (!toucherOuvre) return;
    // Une cote choisie avant garderait la place de la fiche une fois celle-ci fermée.
    setSelMesure(null);
    ouvertAuToucher.current = id;
    avantLeToucher.current = useScanStore.getState().pointsDeReprise();
    poserEditMode(true);
  };
  /** Hors du mode Électricité, toucher une lampe la prend : sa ligne d'abord, elle seule au second appui. */
  const choisirUneLampe = (id: string | null) => {
    if (id === null) {
      setSelCeiling(null);
      setSelRow(null);
      return;
    }
    const cl = ceiling.find((x) => x.id === id);
    ouvrirAuToucher(id);
    effacerRetour();
    seulGeste('reglage');
    seuleSelection('plafond');
    const parSaLigne = !!cl?.row && selRow !== cl.row && selCeiling !== id;
    setSelRow(parSaLigne ? cl!.row! : null);
    setSelCeiling(parSaLigne ? null : id);
  };
  /**
   * La fiche ouverte au toucher se ferme : on relit. Le bouton « Annuler » part
   * avec l'Édition ; après une retouche, le message le porte, sans quoi il
   * faudrait la rouvrir. Il rend le plan d'avant l'appui, d'un seul geste.
   */
  const rendreLaLecture = useCallback(() => {
    rangerLEdition();
    setEditMode(false);
    editionEnCours.current = false;
    const avant = avantLeToucher.current;
    if (useScanStore.getState().retouchesDepuis(avant) === 0) return;
    astuce('Plan modifié.', {
      icone: 'undo',
      // Avec les retours en arrière : le dernier remplace le précédent.
      famille: 'historique',
      action: {
        label: 'Annuler',
        faire: () => {
          while (useScanStore.getState().retouchesDepuis(avant) > 0) useScanStore.getState().undo();
        },
      },
    });
    annoncer('Plan modifié. Annuler disponible.');
  }, [rangerLEdition, setEditMode]);
  /*
    AUCUNE FICHE NE SURVIT À CE QU'ELLE DÉCRIT — décision du patron, 31/12.
    Chaque bouton « Retirer » lâchait ce qu'il retirait ; tous les autres
    chemins l'oubliaient (Annuler, Recalculer, la porte partie avec son mur) :
    l'identifiant restait, « Annuler » rouvrait la fiche, et sous une note ou un
    spot les outils restaient cachés sans rien à leur place. Avant l'image, pour
    que ce trou ne se voie jamais. Les fenêtres ouvertes sur l'objet partent
    avec lui ; celle qui s'ouvre dans le même geste parle d'autre chose, et reste.
  */
  const fenetresDAvant = useRef({ menu, prompt, laser });
  useLayoutEffect(() => {
    let parti = false;
    const suivre = (existe: boolean, lacher: () => void) => {
      if (existe) return;
      parti = true;
      lacher();
    };
    const la = (id: string | null | undefined, liste: readonly { id: string }[]) =>
      !id || liste.some((x) => x.id === id);
    // Un plan sans pièce déclarée en a une implicite, qui n'est que dans `parts`.
    const pieceLa = (id: string | null | undefined) => la(id, rooms) || parts.some((p) => p.roomId === id);
    suivre(la(selectedWallId, walls), () => setSelectedWallId(null));
    suivre(la(selectedOpeningId, openings), () => setSelectedOpeningId(null));
    suivre(la(coteOuverture, openings), () => {
      setCoteOuverture(null);
      setApercuMur(null);
    });
    suivre(la(selectedObjectId, objects), () => setSelectedObjectId(null));
    suivre(la(meubleATeinter, objects), () => setMeubleATeinter(null));
    suivre(la(remplacant, objects), () => {
      setRemplacant(null);
      setCatalogue(false);
    });
    suivre(pieceLa(selectedRoomId), () => {
      setSelectedRoomId(null);
      // Sans pièce choisie, elles parleraient de la dernière qui reste.
      setNaming(false);
      setFicheOuverte(false);
      setPeignant(false);
    });
    suivre(pieceLa(coupePiece?.roomId), () => {
      setCoupePiece(null);
      setApercuMur(null);
    });
    suivre(pieceLa(murAPeindre?.roomId) && la(murAPeindre?.wallId, walls), () => setMurAPeindre(null));
    // Hors du mode Électricité, une applique du mur se prend comme une lampe du plafond.
    suivre(la(selCeiling, ceiling) || (!modeElec && la(selCeiling, lesAppliques(fixtures))), () => setSelCeiling(null));
    suivre(!selRow || ceiling.some((x) => x.row === selRow), () => setSelRow(null));
    suivre((pendingLink ?? []).every((id) => la(id, ceiling)), () => setPendingLink(null));
    suivre(la(selNote, notes), () => setSelNote(null));
    suivre(la(noteADeplacer, notes), () => setNoteADeplacer(null));
    suivre(la(selMesure, mesuresDuNiveau), () => setSelMesure(null));
    suivre(la(photoVue, photos), () => setPhotoVue(null));
    // L'établi suit son mur à tous les étages : un constat l'ouvre d'ailleurs.
    suivre(la(elecSel, toutLAppareillage), () => setElecSel(null));
    suivre(la(pendingLienMur, toutLAppareillage), () => setPendingLienMur(null));
    suivre(!elecOpen || elecView !== 'mur' || la(elecWallId, tousLesMurs), () => setElecOpen(false));
    if (parti) {
      const avant = fenetresDAvant.current;
      setMenu((m) => (m === avant.menu ? null : m));
      setPrompt((p) => (p === avant.prompt ? null : p));
      setLaser((l) => (l === avant.laser ? null : l));
    }
    fenetresDAvant.current = { menu, prompt, laser };
  }, [
    setSelectedWallId,
    walls, openings, objects, rooms, parts, ceiling, fixtures, modeElec, notes, mesuresDuNiveau, photos, toutLAppareillage, tousLesMurs,
    selectedWallId, selectedOpeningId, coteOuverture, selectedObjectId, meubleATeinter, remplacant, selectedRoomId,
    coupePiece, murAPeindre, selCeiling, selRow, pendingLink, selNote, noteADeplacer, selMesure, photoVue, elecSel,
    pendingLienMur, elecOpen, elecView, elecWallId, menu, prompt, laser,
  ]);
  /*
    LA FICHE FERMÉE, ON RETROUVE LA VUE D'AVANT, quel que soit le chemin : la
    croix, un appui à côté, un second appui sur l'élément. Deux façons de rester
    en Édition : prendre autre chose qu'une menuiserie ou un meuble (un mur, un
    outil), c'est qu'on modifie le plan ; et ce qu'on vient de retirer doit
    garder « Annuler » sous la main. Avant l'image, pas après : les outils de
    l'Édition ne doivent pas passer un instant à l'écran.
  */
  useLayoutEffect(() => {
    if (!ouvertAuToucher.current || !editMode) return;
    // La lampe d'un particulier s'ouvre au toucher, comme un meuble ; le plafond d'un électricien, non.
    const lampe = modeElec ? null : selCeiling ?? ceiling.find((x) => selRow && x.row === selRow)?.id ?? null;
    // Un mur choisi modifie le plan — sauf celui qu'on a ouvert par son chiffre.
    const mur = tousLesMurs.some((w) => w.id === ouvertAuToucher.current) ? selectedWallId : null;
    if ((selectedWallId && !mur) || selectedRoomId || pier || ((selCeiling || selRow) && !lampe) || selNote || selMesure || poseArmee) {
      ouvertAuToucher.current = null;
      return;
    }
    const choisi = selectedOpening?.id ?? selectedObject?.id ?? mur ?? lampe;
    if (choisi) {
      ouvertAuToucher.current = choisi;
      return;
    }
    if (catalogue || meublesChoisis?.length) return;
    const st = useScanStore.getState();
    if (![...st.walls, ...st.openings, ...st.objects, ...(modeElec ? [] : [...st.ceiling, ...st.fixtures])].some((o) => o.id === ouvertAuToucher.current)) {
      ouvertAuToucher.current = null;
      return;
    }
    rendreLaLecture();
  }, [
    editMode, selectedOpening, selectedObject, meublesChoisis, selectedWallId, selectedRoomId, pier,
    selCeiling, selRow, selNote, selMesure, poseArmee, catalogue, rendreLaLecture, ceiling, modeElec, tousLesMurs,
  ]);
  // L'astuce se pose sous la consigne, pas dessus : elle cachait sa croix.
  const sousLaConsigne = poseArmee ? H_CONSIGNE : 0;
  const ancrerLesAstuces = useCallback(() => {
    rangeeDuHaut.current?.measureInWindow((_x, y, _l, h) => {
      if (h > 0) useAstuce.getState().ancrer(y + h + sousLaConsigne);
    });
  }, [sousLaConsigne]);
  useEffect(() => {
    if (capturing) useAstuce.getState().ancrer(null);
    else ancrerLesAstuces();
  }, [capturing, ancrerLesAstuces]);
  useEffect(() => () => useAstuce.getState().ancrer(null), []);

  const sortirDuPlan = () => {
    rangerLeTravail();
    // Hors du plan, ni « Annuler » (revue « Paul ») ni « Annulé : … » ne valent plus.
    useAstuce.getState().quitterLePlan();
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
    « NOUVEAU SCAN » SCANNE, SANS DEMANDER : le bouton ne paraît que sur un
    plan sans mur, et ce qu'on quitte se range comme avec la flèche de retour.
  */
  const nouveauScan = () => {
    repartirDeZero();
    lancerUnScan().catch(refusDuScan);
  };

  /** Amène sous les yeux l'élément visé par un constat. */
  const goToIssue = (issue: Constat) => {
    setChecking(false);
    if (vue === '3d' || tab === '3d') quitterLaMaquette();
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
    } else if (issue.ceilingId) {
      seuleSelection('plafond');
      setSelCeiling(issue.ceilingId);
    } else if (issue.openingId) {
      seuleSelection('ouverture');
      setSelectedOpeningId(issue.openingId);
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
    // En Édition, le bandeau de la pièce dit déjà tout : le menu s'ouvrait par-dessus.
    if (editionEnCours.current) return;
    const piece = rooms.find((r) => r.id === roomId);
    const autres = rooms.filter((r) => r.id !== roomId).length;
    setMenu({
      title: piece?.name || 'Pièce sans nom',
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
          icon: 'etiquette' as const,
          onPress: () => setNaming(true),
        },
        {
          label: 'Hauteur sous plafond',
          icon: 'hauteur' as const,
          onPress: () => promptRoomHeight(roomId),
        },
        /*
          LA HAUTEUR AU LASER — l'autre cote qu'on prend vraiment.

          Debout au milieu de la pièce, le télémètre posé au sol et visant
          le plafond : c'est le geste le plus simple du métier, et celui
          dont dépendent les élévations, le volume et le métré mural.
          RoomPlan la déduit du nuage de points, et se trompe d'autant plus
          que le plafond est encombré. En mode Électricité seulement (choix
          du patron) : un particulier n'a pas de télémètre relié.
        */
        ...(modeElec
          ? [
              {
                label: 'Hauteur au laser',
                icon: 'regle' as const,
                onPress: () => {
                  const p = roomParts(walls, rooms).find((x) => x.roomId === roomId);
                  if (!p) return;
                  setLaser({
                    nom: 'la hauteur sous plafond',
                    actuelle: hauteurDeLaPiece(p),
                    appliquer: (m: number) => changerLePlafond(roomId, m),
                  });
                },
              },
            ]
          : []),
        // Offerte seulement s'il y a une VOISINE : ailleurs, le geste
        // n'aboutit pas, et un choix qui ne fait rien use la confiance.
        ...(voisinesDe(roomId).length > 0
          ? [
              {
                label: 'Fusionner avec une pièce voisine',
                icon: 'fusionner' as const,
                onPress: () => promptMerge(roomId),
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
                hint: 'Mêmes appareils, mêmes orientations.',
                icon: 'dupliquer' as const,
                onPress: () => {
                  const niveau = rooms.find((x) => x.id === roomId)?.niveau ?? 0;
                  setMenu({
                    title: 'Copier l’équipement vers…',
                    subtitle: 'Ce que la pièce a déjà reste en place.',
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
                hint: 'Les murs et les meubles restent.',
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

  /**
   * UN BALCON RELEVÉ GARDE SES MURS — contrôle « compréhension » : seul un mur
   * tracé à la main devient garde-corps tout seul, et rien ne disait que
   * « Nature » le change. Dit une seule fois.
   */
  const direLeGardeCorps = (id: string) => {
    const { rooms: pieces, walls: murs } = useScanStore.getState();
    const piece = pieces.find((r) => r.id === id);
    if (!piece || !estUnBalcon(piece.name)) return;
    if (murs.some((w) => piece.wallIds?.includes(w.id) && estGardeCorps(w))) return;
    const vues = usePremieresFois.getState();
    if (!vues.estNeuve('gardeCorps')) return;
    vues.marquer('gardeCorps');
    astuce('Un garde-corps ? Touchez le mur, puis\u00a0Nature.', { icone: 'murs' });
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
      // Le balcon vient de recevoir ses garde-corps : on le dit, et l'on peut garder les murs.
      const plan = useScanStore.getState();
      const poses = bordsDuBalcon(plan, targetRoom.id).filter((w) => estGardeCorps(w) && w.natureDevinee);
      if (poses.length > 0) {
        astuce('Garde-corps posé.', {
          action: { label: 'Garder le mur', faire: () => plan.setBordsDuBalcon(poses.map((w) => w.id), false) },
        });
      } else direLeGardeCorps(targetRoom.id);
    } else {
      setRoomName(targetRoom.id, '');
    }
    setNaming(false);
  };

  /*
    LA PIÈCE EST DITE, JAMAIS RELUE — contrôle du 30/12 : depuis le menu d'une
    pièce, ces deux gestes lisaient la pièce choisie AVANT l'appui. Toucher le
    bureau et saisir 2,20 changeait la chambre.
  */
  const promptRoomHeight = (roomId: string | null = targetRoomId) => {
    const targetPart = parts.find((p) => p.roomId === roomId);
    if (!roomId || !targetPart) return;
    setPrompt({
      title: 'Hauteur sous plafond',
      subtitle: `${rooms.find((r) => r.id === roomId)?.name || 'Cette pièce'} · sert au volume et à la 3D.`,
      value: hauteurDeLaPiece(targetPart).toFixed(2).replace('.', ','),
      unit: 'm',
      numeric: true,
      choix: pastilles(HAUTEURS_SOUS_PLAFOND, 'm'),
      verifier: verifierMetres('Hauteur', BORNES_HAUTEUR),
      onSubmit: (t) => {
        const v = lireMetres(t, BORNES_HAUTEUR);
        if (v === null || !(v > 0)) return;
        changerLePlafond(roomId, v);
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
        // Un muret, un garde-corps, un mur réglé plus bas n'y montent pas : ils ne posent pas la question.
        const plan = useScanStore.getState();
        const reste = plan.walls.filter((w) => niveauDe(w) === niveauCourant && Math.abs(w.height - v) > 0.01 && !resteASaHauteur(w, plan.walls, plan.rooms));
        if (reste.length === 0) return;
        const cote = v.toFixed(2).replace('.', ',');
        const plusieurs = niveaux.length > 1;
        setMenu({
          title: plusieurs ? 'Et le reste du niveau ?' : 'Et le reste du logement ?',
          subtitle:
            'Murets et faux plafonds choisis restent.',
          actions: [
            {
              label: plusieurs
                ? `Tout le ${nomDuNiveau(niveauCourant).toLowerCase()} à ${cote} m`
                : `Tout le logement à ${cote} m`,
              icon: 'hauteur' as const,
              onPress: () => {
                const avant = useScanStore.getState();
                const gardees = avant.setAllRoomHeights(v);
                haptic('succes');
                direCeQuiACede(avant, gardees, v);
              },
            },
            {
              label: 'Cette pièce seulement',
              icon: 'piece' as const,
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
  const estRectangle = (murs: WallSeg[]) => rectangleDe(murs) !== null;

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
    const siens = new Set(targetRoom.wallIds ?? []);
    const accolee = rooms.some((r) => r.id !== roomId && r.wallIds?.some((id) => siens.has(id)));
    /*
      LA COTE SE LIT ET SE VÉRIFIE — revues « Inès » et « Hugo » : « 410 »
      tapé ici faisait un mur de 410 m (une pièce de 311 m²), « 320 × 310 »
      une chambre de 3 583 m². Lue avec ses bornes, c'est 4,10 m.
    */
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
      // Accolée, elle s'appuie sur ses voisines, pas toujours sur ce coin-là.
      subtitle: accolee
        ? `${auNu ? 'De mur à mur. ' : ''}Ses voisines se décalent.`
        : auNu
          ? 'De mur à mur. Le coin haut-gauche reste.'
          : 'Le coin haut-gauche ne bouge pas.',
      value: enX.toFixed(2).replace('.', ','),
      unit: 'm',
      numeric: true,
      okLabel: 'Suivant',
      verifier: verifierMetres('Largeur', BORNES_PIECE),
      onSubmit: (t) => {
        const L = lireMetres(t, BORNES_PIECE) ?? NaN;
        if (!(L > 0)) return;
        setPrompt({
          title: auNu ? 'Profondeur intérieure (haut-bas)' : 'Profondeur de la pièce (haut-bas)',
          subtitle: `Largeur retenue : ${L.toFixed(2).replace('.', ',')} m.`,
          value: enZ.toFixed(2).replace('.', ','),
          unit: 'm',
          numeric: true,
          verifier: verifierMetres('Profondeur', BORNES_PIECE),
          onSubmit: (t2) => {
            const P = lireMetres(t2, BORNES_PIECE) ?? NaN;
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
  const promptMerge = (roomId: string | null = targetRoomId) => {
    if (!roomId) return;
    setMenu({
      title: 'Fusionner avec…',
      subtitle:
        'La cloison reste dessinée.',
      actions: voisinesDe(roomId)
        .slice(0, 6)
        .map((r) => ({
          label: r.name || r.id,
          icon: 'fusionner' as const,
          onPress: () => {
            mergeRooms(roomId, r.id);
            setSelectedRoomId(roomId);
          },
        })),
    });
  };

  /** Pose l'appareil sur ce mur et ouvre aussitot le mur vu de face. */
  const placeFixture = (
    kind: FixtureKind,
    wallId: string,
    height?: number,
    /** Touché sur le plan : où sur le mur, et le point quand il est hors du mur. */
    vise?: { t: number; at: Pt | null },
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
    // L'appareil va sous le doigt : un point se vise comme un trumeau sans largeur.
    const retour = vise ? { wallId, t0: vise.t, t1: vise.t } : pier;
    if (refuseLeGardeCorps(wallId)) return;
    // Au milieu du mur entier, pas au milieu du bout qui touche la pièce d'à côté.
    const id = vise || pier
      ? addFixture(kind, wallId, cibleDuRetour(wallId, retour, cote), cote)
      : useScanStore.getState().surLeMur(wallId, cote && piece, (st) => st.addFixture(kind, wallId, undefined, cote));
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
      useScanStore.getState().surLeMur(wallId, cote && piece, (st) => st.rangerLAppareil(id));
    }
    setElecWallId(wallId);
    setElecVuDe(piece ?? null);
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
  const cibleDuRetour = (wallId: string, retour: { wallId: string; t0: number; t1: number } | null = pier, cote?: 1 | -1): number | undefined => {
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
    setElecVuDe(murTenu?.piece ?? partieDuMur?.piece ?? null);
    setElecPartie(!!partieDuMur);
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
    if (vue === '3d' || tab === '3d') quitterLaMaquette();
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
    /*
      LE MUR A DÉJÀ SA PHOTO : ON LA MONTRE. Le scan l'a prise et redressée,
      et le bouton rouvrait l'appareil sans rien en dire. La même que derrière
      « De face » : la dernière de cette face-là, sinon la dernière du mur.
    */
    const entier = murTenu?.mur.id === wallId ? murTenu : murEntier(walls, parts, wallId);
    const siennes = (entier ? dUnSeulTenant({ walls, photos }, entier).photos : photos).filter((p) => p.wallId === wallId);
    const cote = entier?.piece ? entier.cote : interiorSide(w, walls, rooms);
    const deFace = siennes.filter((p) => p.side === undefined || p.side === cote);
    const derniere = (deFace.length > 0 ? deFace : siennes).sort((p, q) => q.at - p.at)[0];
    if (derniere) setPhotoVue(derniere.id);
    else await ajouterUnePhoto(wallId);
  };

  /** Ouvre l'appareil photo pour ce mur ; rend la photo ajoutée, ou rien si l'on renonce. */
  const ajouterUnePhoto = async (wallId: string) => {
    const w = walls.find((x) => x.id === wallId);
    if (!w) return undefined;
    const prise = await prendreUnePhoto(() => RoomScan.takePhoto());
    if (!prise) return undefined;
    const entier = murTenu?.mur.id === wallId ? murTenu : null;
    const id = entier && entier.ids.length > 1
      ? useScanStore.getState().surLeMur(wallId, entier.piece, (st) => st.addPhoto(wallId, segLength(entier.mur) / 2, prise.path, prise.asset))
      : useScanStore.getState().addPhoto(wallId, segLength(w) / 2, prise.path, prise.asset);
    haptic('succes');
    // Refus ou accès limité aux Photos : on le dit (une fois), au lieu de
    // laisser croire que la photo est dans l'album « EchoPlan ».
    annoncerAccesPhotos(prise);
    return id;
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
  const openWallElevation = (wallId: string, e: MurEntier | null = null) => {
    const [vuDe, partie] = [e?.piece ?? partieDuMur?.piece ?? null, !!partieDuMur];
    const siens = e?.ids ?? [wallId];
    setElecWallId(wallId);
    setElecVuDe(vuDe);
    setElecPartie(partie);
    setElecSel(modeElec ? fixtures.find((f) => siens.includes(f.wallId))?.id ?? null : null);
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
  /** Où est ce bout du mur À L'ÉCRAN — le plan se tourne au doigt. */
  const coteDuBout = (w: { a: Pt; b: Pt }, bout: 'a' | 'b') => {
    const [p, q] = bout === 'a' ? [w.a, w.b] : [w.b, w.a];
    const cs = Math.cos(vuePlanRef.current.rot);
    const sn = Math.sin(vuePlanRef.current.rot);
    const x = (p.x - q.x) * cs - (p.z - q.z) * sn;
    const y = (p.x - q.x) * sn + (p.z - q.z) * cs;
    return Math.abs(x) >= Math.abs(y) ? (x < 0 ? 'de gauche' : 'de droite') : y < 0 ? 'du haut' : 'du bas';
  };
  /** Posé le long d'un refend, le mur ne fait plus qu'un avec lui : c'est le refend qu'on tient alors. */
  const coterLeMur = (wallId: string, v: number, auNu: boolean) => {
    const avant = walls.find((w) => w.id === wallId);
    setWallLength(wallId, v, { auNu });
    const la = useScanStore.getState().walls;
    if (!avant || la.some((w) => w.id === wallId)) return;
    const milieu = { x: (avant.a.x + avant.b.x) / 2, z: (avant.a.z + avant.b.z) / 2 };
    const loin = (w: WallSeg) => pointOnSeg(milieu, w.a, w.b).dist;
    const dessous = la.filter((w) => w.type === 'wall' && niveauDe(w) === niveauDe(avant)).sort((p, q) => loin(p) - loin(q))[0];
    setSelectedWallId(dessous?.id ?? null);
  };
  /** Celle qu'on lit dans la carte : d'un angle de la pièce à l'autre, ou ce bout-ci s'il a été demandé exprès. */
  const coterLEntier = (e: MurEntier, v: number) => {
    if (e.ids.length > 1) useScanStore.getState().coterLeMurEntier(e.mur.id, v, e.piece);
    else coterLeMur(e.mur.id, longueurCotee(walls, e.mur, parts) + v - longueurDuMur(walls, e, parts), !!e.mur.auNu);
  };
  const promptLength = (e: MurEntier) => {
    const w = e.mur;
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
    const cote = longueurDuMur(walls, e, parts);
    const traitSurLaFace = w.type === 'wall' && !w.auNu && !w.deuxFaces;
    const auNuDUnePiece = parts.some((p) => !!p.surface?.nu && p.walls.some((x) => e.ids.includes(x.id)));
    const interieure = auNu || traitSurLaFace || auNuDUnePiece;
    // Le bout que `setWallLength` laisse en place, nommé où on le voit.
    const couche = Math.abs(w.b.x - w.a.x) >= Math.abs(w.b.z - w.a.z);
    const reste = coteDuBout(w, (couche ? w.a.x > w.b.x : w.a.z > w.b.z) ? 'b' : 'a');
    setPrompt({
      title: 'Longueur du mur',
      subtitle: interieure
        ? `À l’intérieur. Le bout ${reste} ne bouge pas.`
        : `À l’axe du mur. Le bout ${reste} ne bouge pas.`,
      value: cote.toFixed(2).replace('.', ','),
      unit: 'm',
      numeric: true,
      verifier: verifierMetres('Longueur', BORNES_MUR),
      onSubmit: (t) => {
        const v = lireMetres(t, BORNES_MUR);
        if (v !== null && v > 0) coterLEntier(e, v);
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
  const retirerLeMur = (ids: readonly string[]) => {
    const avant = useScanStore.getState();
    avant.surChaqueMorceau(ids, `retirer:${ids[0]}`, (st, id) => st.removeWall(id));
    setSelectedWallId(null);
    // Pas de question (demande du patron : alléger) : le mur revient d'un
    // appui. Revue « Paul » : ce qui part avec lui se dit, tout de suite.
    const st = useScanStore.getState();
    const partis = [
      [avant.openings.length - st.openings.length, 'ouverture'] as const,
      // Hors électricité, les appareils ne se voient pas : on n'en parle pas.
      [modeElec ? avant.fixtures.length - st.fixtures.length : 0, 'appareil'] as const,
    ]
      .filter(([n]) => n > 0)
      .map(([n, mot]) => pluriel(n, mot));
    const quoi = partieDuMur && ids.length < partieDuMur.ids.length ? 'Partie de mur retirée' : 'Mur retiré';
    direRetire(partis.length > 0 ? `${quoi}, avec ${partis.join(' et ')}.` : `${quoi}.`);
  };

  /** « … retiré · Annuler » : à l'écran et à VoiceOver ; le dernier remplace le précédent. */
  const direRetire = (texte: string, icone: 'undo' | 'rooms' | 'elec' = 'undo') => {
    astuce(texte, {
      icone,
      // Avec les retours en arrière : « Annulé : … » le remplace.
      famille: 'historique',
      action: { label: 'Annuler', faire: () => useScanStore.getState().undo() },
    });
    annoncer(`${texte} Annuler disponible.`);
  };

  const promptWallHeight = (ids: readonly string[]) => {
    const w = walls.find((x) => x.id === ids[0]);
    if (!w) return;
    setPrompt({
      title: 'Hauteur du mur',
      subtitle:
        'Ce mur seul : ce qui y est posé suit.',
      value: w.height.toFixed(2).replace('.', ','),
      unit: 'm',
      numeric: true,
      choix: pastilles(HAUTEURS_SOUS_PLAFOND, 'm'),
      verifier: verifierMetres('Hauteur', BORNES_HAUTEUR),
      onSubmit: (t) => {
        const v = lireMetres(t, BORNES_HAUTEUR);
        if (v === null || !(v > 0)) return;
        const avant = useScanStore.getState();
        avant.surChaqueMorceau(ids, `hauteur:${ids[0]}`, (st, id) => st.setWallHeight(id, v));
        direCeQuiACede(avant);
      },
    });
  };

  const toggleEdit = () => {
    // L'outil se range d'abord, l'édition ensuite : deux « Terminer » côte à
    // côte — un dans la barre du tracé, un ici — faisaient deux choses.
    if (traceRef.current) return terminerLeTrace();
    // Sortir d'un mode, c'est abandonner ce qu'on y avait commencé.
    seulGeste();
    setEditMode((e) => {
      if (e) rangerLEdition();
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
    !tiroir &&
    // La règle aussi pose son bandeau sur cette ligne : un bout de
    // « Dimensions » dépassait dessous.
    (mesurant ||
      !!trace ||
      !!selMesure ||
      (editMode && !!meublesChoisis && meublesChoisis.length > 0) ||
      (!!selectedObject && showFurniture) ||
      !!selCeiling ||
      !!selNote ||
      !!selRow ||
      (editMode && !selectedObject && !selectedWall && !!selectedRoomId && !!targetRoom) ||
      (editMode && !!selectedOpening) ||
      (editMode && !selectedObject && !selectedOpening && !!selectedWall) ||
      (editMode && !selectedObject && !selectedOpening && !selectedWall && !!pier));
  /** Ce que la carte du mur lit : ses traits, s'il n'est qu'une partie, les pièces qu'il borde, et le même mur vu de l'une d'elles. */
  const sesTraits = murTenu ? murTenu.ids.flatMap((id) => walls.filter((w) => w.id === id)) : [];
  const enPartie = !!partieDuMur;
  const cotesDuTenu = murTenu ? parts.filter((p) => p.walls.some((w) => murTenu.ids.includes(w.id))) : [];
  const dAussiLong = (piece: { roomId: string; walls: WallSeg[] }) => {
    const la = piece.walls.find((w) => w.id === selectedWallId) ?? piece.walls.find((w) => murTenu?.ids.includes(w.id))!;
    const e = enPartie ? null : murEntier(walls, parts, la.id, piece.roomId);
    return { wallId: la.id, ids: e?.ids ?? [la.id] };
  };
  /** Le mur d'où part la cloison neuve se mesure d'un angle à l'autre. */
  const mursDeLaPose = useMemo(() => {
    const hote = murNeuf?.genre === 't' ? walls.find((w) => w.id === murNeuf.wallId) : undefined;
    const e = hote && murEntier(walls, parts, hote.id, pieceTouchee(hote, murNeuf!.b, parts));
    return e ? dUnSeulTenant({ walls }, e).walls : walls;
  }, [murNeuf, walls, parts]);
  /*
    LE SENS D'OUVERTURE — deux gestes, deux questions.

    Le plan devine le battant et se trompe une fois sur deux. Pour qui pose
    l'appareillage ce n'est pas un détail de trait : l'interrupteur va du côté
    de la POIGNÉE, jamais du côté des paumelles, et une porte dessinée à
    l'envers envoie percer derrière le battant.
  */
  const gestesDuVantail = (o: WallSeg) => {
    const retourner = (quoi: 'pivot' | 'sens') => () => {
      useScanStore.getState().flipBattant(o.id, quoi);
      haptic('succes');
      direLaPlace(o.id, null);
    };
    return [
      // À deux vantaux, chacun a son côté : rien à choisir.
      ...(aDeuxVantaux(o) ? [] : [{
        // Une porte qui coulisse n'a pas de charnière : elle a un côté où elle se range.
        label: glisse(o) ? 'Côté où elle se range' : 'Charnière',
        mot: glisse(o) ? 'Côté' : 'Charnière',
        icone: SOLAIRES.charniere,
        sansMot: true,
        ghost: true,
        onPress: retourner('pivot'),
      }]),
      // Dans le mur, elle n'est d'aucun côté : le sens ne veut rien dire.
      ...(o.modele === 'galandage' ? [] : [{
        label: glisse(o) ? 'Changer de côté du mur' : 'Sens d’ouverture',
        mot: 'Sens',
        icone: SOLAIRES.sens,
        sansMot: true,
        ghost: true,
        onPress: retourner('sens'),
      }]),
    ];
  };
  /** Le tiroir des pièces tient le bas de l'écran comme une carte. */
  const basPris = carteOuverte || tiroir;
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
  if (fin && walls.length === 0 && !trace) {
    return <FinSansMur fin={fin} onRefaire={refaire} onDessiner={() => useScanStore.getState().commencerAuClavier()} />;
  }
  const niveauVideAilleurs = walls.length === 0 && tousLesMurs.some((w) => w.type === 'wall');
  if (walls.length === 0 && !trace) {
    const pageVierge = planVierge && !niveauVideAilleurs;
    return (
      <View style={[styles.container, { paddingTop: marges.top, paddingHorizontal: 0 }]}>
        {/* Une bande de bord suffit ici : cet écran n'a rien à toucher, et
            elle court sur toute la hauteur puisque son parent est l'écran. */}
        <RetourGlisse onRetour={sortirDuPlan} />
        {/*
          UN ÉCRAN SANS RETOUR EST UN PIÈGE.

          Cet état n'avait ni barre ni flèche : on y entrait par « Dessiner
          un plan » et l'on n'en sortait plus qu'en tuant l'application. Le
          retour est celui de toutes les pages, au même endroit.
        */}
        <EnTetePage titre={pageVierge ? 'Dessiner' : undefined} onRetour={sortirDuPlan} />
        <View style={pageVierge ? styles.pleinePage : styles.emptyContainer}>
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
            <Presse
              style={styles.emptyPrimary}
              accessibilityLabel="Revenir au plan"
              onPress={() => useScanStore.getState().allerAuNiveau(niveauDeDepart(tousLesMurs))}>
              <Text style={styles.primaryText}>Revenir au plan</Text>
            </Presse>
          </>
        ) : null}
        {/*
          LE PLAN VIERGE EST UNE PAGE, PAS UNE FENÊTRE — relevé du patron :
          « un petit pop-up alors que la page entière est dispo ». Les
          gabarits y sont d'emblée, sous la maison de verre (`PlanViergePage`).
        */}
        {pageVierge ? (
          <PlanViergePage
            onLogement={(cle) => {
              haptic('succes');
              if (cle === 'exemple') useScanStore.getState().creerLExemple();
              else useScanStore.getState().ouvrirLogement(cle);
              // En maquette, le plan restant à l'écran tant qu'elle se prépare.
              useScanStore.setState({ gesteDOuverture: '3d' });
            }}
            onTracer={commencerLeTrace}
            onChoose={(m) => {
              poserLaPiece(m, null);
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
            ? 'Posez une première pièce à ses mesures : les murs, les ' +
              'surfaces et le métré en découlent, exactement comme après un ' +
              'scan.'
            : 'Balayez plus lentement, du sol au plafond, avec davantage de ' +
              'lumière. Les grandes surfaces vitrées et les miroirs peuvent ' +
              'gêner la détection — ou tracez la pièce à ses mesures.'}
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
        <Presse
          style={niveauVideAilleurs ? styles.emptyGhost : styles.emptyPrimary}
          accessibilityLabel="Ajouter une pièce"
          onPress={() => setAjoutPiece(true)}>
          <Text style={niveauVideAilleurs ? styles.emptyGhostText : styles.primaryText}>Ajouter une pièce</Text>
        </Presse>
          </>
        )}
        {!planVierge && !niveauVideAilleurs && (
          <Presse
            style={styles.emptyGhost}
            accessibilityLabel="Refaire un scan"
            // Il RELANCE un scan : il ramenait à l'accueil. Et il range ce qui existe.
            onPress={nouveauScan}>
            <Text style={styles.emptyGhostText}>Refaire un scan</Text>
          </Presse>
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
            setAjoutPiece(false);
            setSurMesureDabord(false);
            poserLaPiece({ nom, largeur, profondeur }, null);
          }}
        />
        <PromptSheet data={prompt} onClose={() => setPrompt(null)} />
        </View>
      </View>
    );
  }

  /*
    LE BANDEAU NE GARDE QUE L'UTILE — revue des « découvreurs » (six sur
    huit) : « 5 pièces · 16 murs · 45,8 m² habitables · 58,1 m tour des
    pièces · 26 meubles », cinq chiffres en corps 9 dont trois ne servaient
    à personne au premier regard. Il reste les pièces et les m² habitables —
    le chiffre d'une annonce, le même mot dans les deux modes (l'électricien
    lisait « m² sol », le particulier « m² habitables ») — et, pour
    l'électricien, le nombre d'appareils posés.

    LES MOTS ENTIERS SE LISENT DANS LE MENU DU PLAN, et VoiceOver les dit ;
    l'en-tête, d'une seule ligne, n'en garde que le chiffre et l'unité.

    RIEN N'EST PERDU : les murs et le tour des pièces (le métré des
    plinthes) sont sur la fiche de chaque pièce, les meubles sur le plan.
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

  // Le même chiffre que l'en-tête du plan, un appui plus loin.
  const motsDeFin = fin
    ? motsDeLaFin(fin, {
        pieces: rooms.length,
        surface: metrics.find((m) => /^m² (habitables|au sol)$/.test(m.label))?.value ?? null,
        plafond: direLePlafond(
          rooms.map((r) => ({ aire: parts.find((p) => p.roomId === r.id)?.surface?.area ?? 0, plafond: r.releve?.plafond })),
        ),
        traits: manquants?.length ?? 0,
      })
    : null;

  /** L'écran est-il aux outils de pose ? Sur la maquette, on ne modifie rien. */
  const enEdition = vue === '2d' && editMode;
  const explorer = () => {
    haptic('leger');
    setExplorant(true);
  };
  const retours = {
    peutAnnuler: canUndo || !!trace?.coins.length,
    peutRefaire: canRedo || (!!trace && filDuTrace.peutRefaire()),
    // « Annuler » dit ce qu'il vient de défaire : voir `direLeRetour`. Un
    // geste du tracé se voit sous le doigt : il ne se dit pas.
    onAnnuler: () => {
      if (trace && filDuTrace.annuler()) {
        // « Pièce tracée : 10,69 m² » ne vaut plus.
        if (useAstuce.getState().courante?.famille === 'trace') useAstuce.getState().fermer();
        return;
      }
      undo();
      setRetenu(null);
      // « Étage d'avant remplacé · Annuler » défaisait alors un relevé de plus.
      useAstuce.getState().oublierLesAnnulations();
      direLeRetour('annule', cleDuDernierRetour(), meublesDuDernierRetour());
    },
    onRefaire: () => {
      if (trace && filDuTrace.refaire()) return;
      redo();
      direLeRetour('retabli', cleDuDernierRetour(), meublesDuDernierRetour());
    },
  };
  /*
    LE MOT AFFICHÉ EST DANS LE LIBELLÉ — revue d'accessibilité : la pastille
    montrait « 2D » et s'appelait « Passer en 3D » ; avec la Commande vocale,
    « Toucher 2D » ne la trouvait pas.
  */
  const bascule2D3D = (
    <Verre style={styles.segments}>
      {(['2d', '3d'] as const).map((v) => (
        <Presse
          key={v}
          style={[styles.segment, vue === v && styles.segmentActif]}
          hitSlop={{ top: 5, bottom: 5 }}
          accessibilityRole="button"
          accessibilityLabel={v === '2d' ? '2D' : '3D'}
          accessibilityHint={v === '2d' ? 'Voir le plan' : 'Voir la maquette'}
          accessibilityState={{ selected: vue === v }}
          onPress={() => {
            if (vue !== v) basculerVue(false);
          }}>
          <Text style={[styles.segmentTexte, vue === v && styles.segmentTexteActif]} maxFontSizeMultiplier={PLAFOND_BARRE}>
            {v === '2d' ? '2D' : '3D'}
          </Text>
        </Presse>
      ))}
    </Verre>
  );

  /*
    SOUS LE NOM, L'ESSENTIEL — la maison à étages y dit son total plutôt que
    le compte des pièces du niveau : deux surfaces, c'est ce qui s'y compare.
  */
  // « 35 élec. » ne s'écrit plus : à côté des m², il coupait le nom du plan, et
  // l'abréviation restait seule dans le menu. VoiceOver, qui dit « 35 points
  // électriques », le garde.
  /*
    UNE PIÈCE ISOLÉE EN 3D SE NOMME EN HAUT — contrôle du 30/12 : l'en-tête
    disait toujours « 5 pièces », et rien ne rappelait qu'on n'en regardait
    qu'une.
  */
  const seule = vue === '3d' && pieceIsolee ? rooms.find((r) => r.id === pieceIsolee) : undefined;
  const surfaceSeule = seule ? parts.find((x) => x.roomId === seule.id)?.surface : undefined;
  const aireSeule = surfaceSeule ? `${surfaceSeule.exact ? '' : '≈ '}${surfaceSeule.area.toFixed(2).replace('.', ',')} m²` : '';
  const chiffres = seule ? [seule.name, aireSeule].filter(Boolean).join(' · ') : metrics
    .filter((m) => m.label !== 'élec.')
    // Un écran étroit (iPhone SE en affichage agrandi) ne garde que la surface.
    .filter((m) => (!surfaceMaison && winLargeur >= 360) || /m²/.test(m.label))
    .map((m) => {
      if (m.label === 'm² habitables') return `${m.value} m²`;
      if (m.label === 'm² hab. maison') return `maison ${m.value} m²`;
      return `${m.value} ${m.label}`;
    })
    .join(' · ');
  const detailDuPlan = [
    ...metrics.filter((m) => m.label !== 'élec.').map((m) => `${m.value} ${m.label}`),
    ...(majTexte ? [majTexte] : []),
  ].join(' · ');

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
      id: numeroNeuf,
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
        fixtures: [...frais.fixtures.map((f) => pose.changes.find((c) => c.id === f.id) ?? f), ...pose.fixtures],
        ceiling: [...frais.ceiling, ...pose.ceiling],
        id: numeroNeuf,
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
          {
            ...logementEntier(
              piecesDuLogement,
              [...tousLesAppareils.filter((f) => !fx.some((x) => x.id === f.id)), ...fx],
              [...toutLePlafond.filter((c) => !cl.some((x) => x.id === c.id)), ...cl],
            ),
            rangees: rangeesDuTableau,
          },
        ),
    );
    if (pose.conforme && suite.poses.length === 0) {
      poseAuBout.current = ceQuiDecideDeLaPose();
      // Ce qui reste n'a pas de place : « Tout est aux normes » démentait le bouclier, qui le compte encore.
      if (manques > 0) {
        alerte(
          'Aucune place libre',
          `Il reste ${pluriel(manques, 'point', 'points')} à compléter. Les murs sont pris, ou trop près de la douche. ` +
            'Déplacez un meuble, ou posez l’appareil à la main où vous avez la place.',
        );
        return;
      }
      alerte(
        'Tout est aux normes',
        [
          'Chaque pièce a son compte de socles, ses prises RJ45, sa commande ' +
            'd’éclairage et son point lumineux.' + (aPrevoir ? '' : ' Rien à ajouter.'),
          ...alimentationsAPrevoir(fixtures, ceiling).map((l) => `${l}.`),
          // Un second appui sur « Normes auto » : le détail de ce qu'il vient de poser.
          ...(venuesDePoser ? ['', ...venuesDePoser.rapport] : []),
        ].join(SAUT),
      );
      return;
    }
    const lesFixtures = [...pose.fixtures, ...suite.fixtures];
    const leCeiling = [...pose.ceiling, ...suite.ceiling];
    const poser = () => {
      useScanStore.getState().poserDAuto(lesFixtures, leCeiling, [...pose.liens, ...suite.liens], pose.changes);
      const mots = new Map(pose.pour);
      for (const f of lesFixtures) {
        const mot = motDeLUsage(f) ?? (f.kind === 'tableau' ? 'Tableau' : undefined);
        if (mot) mots.set(f.id, mot);
      }
      setVenuesDePoser({ mots, rapport: [...pose.rapport, ...direLaSuite(suite, rooms)] });
    };
    const total = lesFixtures.length + leCeiling.length;
    poser();
    poseAuBout.current = ceQuiDecideDeLaPose();
    /*
      ON LE FAIT, ON LE DIT, ÇA S'ANNULE : une fenêtre arrêtait tout pour montrer
      ce que le plan montre déjà. Ce qui reste à la main se compte dans la même
      ligne ; le détail, pièce par pièce, est au second appui sur « Normes auto ».
    */
    const restes =
      suite.manques.length +
      pose.rapport.flatMap((l) => l.split(', ')).filter((x) => /sans place|à placer sur place|à poser à l’extérieur/.test(x)).length;
    // Rien de posé, mais des lampes reliées ou une commande devenue va-et-vient.
    const fait = total === 0 ? 'Lampes reliées à leur interrupteur.' : `${pluriel(total, 'appareil posé', 'appareils posés')}.`;
    // « Tout se déplace » se lisait comme un mouvement en cours (vote 63).
    const consigne = restes > 0 ? ` ${restes} à poser à la main.` : total === 0 ? '' : total === 1 ? ' Déplacez-le si besoin.' : ' Déplacez-les si besoin.';
    direRetire(fait + consigne, 'elec');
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
    // Recherchée à l'appui : le plan a pu changer depuis que le bouton est là.
    if (fix.type === 'reparer') return reparateur(useScanStore.getState(), modeElec)({ ...issue, fix: undefined })?.faire(useScanStore.getState());
    if (fix.type === 'hauteur') {
      const f = fixtures.find((x) => x.id === fix.fixtureId);
      if (f) moveFixture(f.id, f.along, fix.height);
      if (f) useScanStore.getState().rangerLAppareil(f.id);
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
    if (fix.type === 'remettre') {
      if (useScanStore.getState().remettreDAplomb(fix.wallIds)) return;
      alerte('Pas de place à côté', 'Glissez l’une des deux pièces un peu plus loin : elle se colle toute seule à sa voisine.');
      return;
    }
    const plan: Parameters<typeof corrigerConstat>[2] = {
      rooms: roomInputs.map((r) => {
        const part = parts.find((p) => p.roomId === r.id);
        return { ...r, interieur: part?.labelAt ?? { x: 0, z: 0 } };
      }),
      walls,
      openings,
      objects,
      fixtures,
      ceiling,
      id: numeroNeuf,
    };
    let res = corrigerConstat(fix, issue.roomId, plan);
    // Les murs sont pris : derrière un canapé, un lit, une table, ce que fait un électricien.
    if (!res && fix.type === 'poser' && partageSaPlaque(fix.kind) && !COMMANDES_MURALES.includes(fix.kind)) {
      res = corrigerConstat(fix, issue.roomId, { ...plan, objects: objects.filter((o) => !/^(sofa|bed|table|chair)$/i.test(o.category)) });
      derriereUnMeuble.current = !!res;
    }
    if (!res) {
      alerte(
        'Aucune place libre',
        fix.type === 'poser' && fix.kind === 'tableau'
          ? 'L’app ne pose le tableau ni dans une salle d’eau ni dans les WC, et aucun ' +
              'autre mur n’est libre. Posez-le à la main dans une autre pièce.'
          : 'Les murs de la pièce sont pris — meubles, portes, fenêtres, appareils ' +
              'déjà posés — ou trop près de la douche. Déplacez un meuble, ou ' +
              'posez l’appareil à la main où vous avez la place.',
      );
      return;
    }
    useScanStore.getState().poserDAuto(res.fixtures, res.ceiling, res.liens);
  };

  const corrigerEtDire = (issue: Constat) => {
    const avant = useScanStore.getState().pointsDeReprise();
    derriereUnMeuble.current = false;
    corriger(issue);
    if (useScanStore.getState().retouchesDepuis(avant) === 0) return;
    setRepare(direLaReparation(issue.fix).replace(/\.$/, derriereUnMeuble.current ? ', derrière un meuble.' : '.'));
  };

  /** « Pièce fermée · Annuler » ; son mur neuf reste choisi, sa longueur à portée de doigt. */
  const fermerIci = (f: Fermeture) => {
    const id = useScanStore.getState().fermerLaPiece(lotDe(f, fermetures, walls));
    haptic('succes');
    const st = useScanStore.getState();
    const piece = st.rooms.find((r) => !rooms.some((x) => x.id === r.id) || (!!id && r.wallIds?.includes(id)));
    const aire = roomParts(st.walls, st.rooms).find((p) => p.roomId === piece?.id)?.surface?.area;
    if (id) {
      ouvrirAuToucher(id);
      seuleSelection('mur');
      effacerRetour();
      setSelectedWallId(id);
    }
    direRetire(aire ? `Pièce fermée : ${frM2(aire)} m².` : 'Pièce fermée.', 'rooms');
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
    sur son mur, à sa hauteur : `ancrerElec` les rattache, et ils entrent au
    plan comme ceux de « Normes auto ».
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
          usage: k.usage,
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
      (prefixe) => numeroNeuf(`${prefixe}-app`),
    );
    useScanStore.getState().poserDAuto(res.fixtures, []);
  };

  /** Ce qui se fait au doigt sur le plan : depuis la 3D, on y revient d'abord. */
  const surLePlan = (faire: () => void) => {
    if (vue !== '3d' && tab !== '3d') {
      faire();
      return;
    }
    basculerVue();
    ouvrirApres(() => {
      // Appuyé pendant que la maquette monte, `basculerVue` ne répond pas.
      quitterLaMaquette();
      faire();
    });
  };
  /*
    « MEUBLER », DANS LES DEUX VUES — revue des « découvreurs » : la barre
    garde ses pastilles aux mêmes places en 2D et en 3D. Le meuble se pose
    sur le plan : depuis la maquette, on y revient d'abord, en édition, et le
    catalogue s'ouvre une fois le plan à l'écran.
  */
  const surLaMaquette = vue === '3d' && peutPoserAuMur();
  /** Les pièces closes, la plus grande d'abord, et celle d'où l'on vient : les idées s'y ouvrent. */
  const piecesAIdees = () => {
    const closes = parts.filter((p) => p.surface).map((p) => rooms.find((r) => r.id === p.roomId)!).filter(Boolean);
    const aire = (id: string) => parts.find((p) => p.roomId === id)?.surface?.area ?? 0;
    return {
      elle: closes.find((r) => r.id === (pieceAMeubler ?? selectedObject?.roomId ?? targetRoomId)),
      grandes: [...closes].sort((a, b) => aire(b.id) - aire(a.id)),
    };
  };
  const ajouterUnMeuble = (piece: string | null = null) => {
    // En 3D, la maquette reste : ce qui tient au mur s'y pose, et un mur s'y touche.
    if (surLaMaquette && passage === null) {
      setEditMode(true);
      seulGeste();
      setPieceAMeubler(piece ?? pieceIsolee);
      setShowFurniture(true);
      setCatalogue(true);
      return;
    }
    const ouvrir = () => {
      setEditMode(true);
      seulGeste();
      setPieceAMeubler(piece);
      setShowFurniture(true);
      setCatalogue(true);
    };
    surLePlan(ouvrir);
  };

  /*
    LE SCAN N'EST PROPOSÉ QU'À UN APPAREIL QUI SAIT SCANNER — revue des
    « découvreurs » : sans LiDAR, le menu offrait trois « Scanner… » qui ne
    menaient qu'à un refus. Même détection que l'accueil (`supported`, que
    l'accueil remplit au lancement) ; tant qu'on ne sait pas, on propose.
  */
  const scanPossible = scanSupporte !== false;
  const derriere = scanPossible ? portesAScanner(openings, rooms, parts) : null;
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
  const dessinerUnNiveau = (n: number) => {
    useScanStore.getState().allerAuNiveau(n);
    haptic('leger');
    ouvrirApres(() => setAjoutPiece(true));
  };

  /*
    PRENDRE AUTRE CHOSE EN PLEIN TRACÉ — l'outil d'avant se range d'abord, et
    ce qui est tracé devient des murs. « Ajouter un mur » en posait un second
    au milieu du plan, le tracé toujours en main dessous ; et un export
    partait sans les murs qu'on avait sous les yeux.
  */
  const rangerLeTrait = () => {
    const t = traceRef.current;
    if (t && (t.coins.length > 1 || walls.length > 0)) terminerLeTrace();
  };
  const ouvrirLeMenu = (menu: ActionData) =>
    setMenu({
      ...menu,
      actions: menu.actions.map((a) => ({
        ...a,
        onPress: () => {
          rangerLeTrait();
          a.onPress();
        },
      })),
    });
  const menuDuScan = () =>
    ouvrirLeMenu({
                title: scanName,
                // Chaque aide tient SA ligne : quarante-cinq signes au plus,
                // à 375 de large. Au-delà, c'est la fin qui se coupe, et la
                // consigne était à la fin (« … puis « Cl… »).
                subtitle: detailDuPlan || undefined,
                actions: [
                  /*
                    L'ORDRE DU MENU — relevé du patron : « fais un tour de toutes
                    les options ». Elles étaient rangées dans l'ordre où elles
                    avaient été écrites : « Scanner un étage » entre deux
                    gestes de dessin, le sous-sol après le mode Électricité,
                    « Renommer » au milieu des relevés, et « Normes auto »
                    offerte au particulier qui n'a jamais vu la norme. On lit
                    maintenant de haut en bas : RELEVER, DESSINER,
                    corriger, le métier, puis le dossier lui-même.

                    ET EN SECTIONS TITRÉES — revue de lisibilité : douze
                    entrées à plat, et deux qui portaient la même icône (la même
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
                    bas, à un geste.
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
                          hint: 'En image ou en PDF, à envoyer ou à imprimer.',
                          onPress: () => setExporting(true),
                        },
                        /*
                          LA RÉALITÉ AUGMENTÉE EST DANS LE MENU — relevé du patron :
                          « "sur la table" n'est pas compréhensible, enlève ce
                          bouton très peu utilisé, place-le dans les "…" ». Son
                          vrai nom, une phrase qui dit ce qu'on verra, et la vue
                          3D garde sa place pour le plan.
                        */
                        ...(walls.length > 0
                          ? [
                              {
                                section: 'Le dossier',
                                label: 'Voir en réalité augmentée',
                                icon: 'model' as const,
                                hint: 'La maquette chez vous, par la caméra.',
                                onPress: () => {
                                  voirChezSoi();
                                },
                              },
                            ]
                          : []),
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
                        label: TOUT_POSER,
                        // Le bouclier de la pastille de contrôle — relevé du
                        // patron : c'est le même sujet, c'est le même dessin.
                        icon: 'normes' as const,
                        // Une ligne : le détail de ce qui se pose est le sujet
                        // de l'écran de contrôle, pas du menu qui y mène.
                        hint: 'Pose ce qui manque pour la NF C 15-100.',
                        onPress: () => poserNormes(),
                      },
                      ]
                    : []),
                  /*
                    UNE PIÈCE DE PLUS, PAR SCAN. iOS 17 l'aligne sur ce qui
                    existe, l'appareillage posé survit. La choisir toute faite
                    est dans la barre d'Édition (choix 50), et là seulement.
                  */
                  ...(scanPossible
                    ? [
                        {
                          section: 'Ajouter',
                          label: 'Scanner une autre pièce',
                          icon: 'scanner' as const,
                          // Une porte du plan mène à une pièce aperçue, jamais relevée :
                          // c'est elle qu'on vient ajouter, le plus souvent.
                          hint: derriere ? `Derrière ${derriere}, aperçu au scan.` : 'Réunie à ce plan, à côté des autres.',
                          onPress: scannerUnePiece,
                        },
                      ]
                    : []),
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
                        subtitle: 'Un seul dossier, un onglet par niveau.',
                        actions: [
                          ...(scanPossible
                            ? [
                                {
                                  section: 'Au-dessus',
                                  label: 'Scanner un étage',
                                  icon: 'etage' as const,
                                  hint: 'Il s’aligne sur l’étage du dessous.',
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
                            hint: 'Un niveau vide, à dessiner à vos mesures.',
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
                    icon: 'tracerMurs' as const,
                    hint: 'Au doigt, un mur après l’autre.',
                    onPress: () => surLePlan(commencerLeTrace),
                  },
                  {
                    section: 'Ajouter',
                    label: 'Ajouter un mur',
                    icon: 'murNeuf' as const,
                    hint: 'Un mur d’un mètre, à placer.',
                    onPress: () => surLePlan(() => {
                      // Relus au magasin : un tracé vient peut-être de s'y poser.
                      const murs = useScanStore.getState().walls.filter((w) => niveauDe(w) === niveauCourant);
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
                        ...posesDeMur(murs, 1),
                        ...(murTenu ? posesEnT(murTenu.mur) : []),
                      ];
                      setEditMode(true);
                      if (choix.length > 0) {
                        seulGeste('pose');
                        setPosesMur(choix);
                        haptic('leger');
                        return;
                      }
                      const xs = murs.flatMap((w) => [w.a.x, w.b.x]);
                      const zs = murs.flatMap((w) => [w.a.z, w.b.z]);
                      const cx = xs.length
                        ? (Math.min(...xs) + Math.max(...xs)) / 2
                        : 0;
                      const cz = zs.length
                        ? (Math.min(...zs) + Math.max(...zs)) / 2
                        : 0;
                      const neuf = useScanStore
                        .getState()
                        .addWallBetween(
                          { x: cx - 0.5, z: cz },
                          { x: cx + 0.5, z: cz },
                        );
                      // Il reste choisi, avec ses poignées : on voit ce qui vient d'arriver, et comment le placer.
                      seuleSelection('mur');
                      setSelectedWallId(neuf ?? null);
                      haptic('succes');
                    }),
                  },
                  // Un logement tout prêt qu'on veut meubler soi-même : un appui, un seul « Annuler ».
                  ...(useScanStore.getState().objects.length > 0
                    ? [
                        {
                          section: 'Modifier',
                          label: 'Retirer tous les meubles',
                          icon: 'supprimer' as const,
                          hint: 'Les murs, les portes et les prises restent.',
                          onPress: () => {
                            // Tous, étages compris : le magasin, pas le niveau à l'écran.
                            const s = useScanStore.getState();
                            s.retirerLesMeubles(s.objects.map((o) => o.id));
                            direRetire('Meubles retirés');
                            haptic('succes');
                          },
                        },
                      ]
                    : []),
                  // La barre d'Édition de l'électricien a déjà ses cinq cases.
                  ...(modeElec && aRedresser(walls)
                    ? [
                        {
                          section: 'Modifier',
                          label: 'Murs droits',
                          icon: 'square' as const,
                          hint: 'Remet le plan d’équerre.',
                          onPress: () => surLePlan(redresserLePlan),
                        },
                      ]
                    : []),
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
                      recalculerLesPieces();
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
                    label: 'Dupliquer le plan',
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
                          value: nomDeCopie(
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
    <RetourGlisse onRetour={sortirDuPlan} style={[styles.ecran, enFin && { backgroundColor: teinte.bg }]} actif={!trace && !enFin}>
      {/*
        UNE SEULE LIGNE, POSÉE SUR LE PLAN — demande du patron : « la partie
        haute semble prendre trop de place alors que le plus important reste
        le plan ». Le titre, le bandeau de chiffres et la rangée de pastilles
        faisaient trois étages ; il n'en reste qu'un, et les chiffres se
        lisent sous le nom.
      */}
      {murOuvert ? null : motsDeFin ? <FinEnTete {...motsDeFin} /> : (
      <View ref={rangeeDuHaut} onLayout={ancrerLesAstuces} style={[styles.tete, { top: hautTete }]} pointerEvents="box-none">
        {/* Au-dessus du fond du titre, qui coupait net son ombre. */}
        <Verre style={styles.retourDevant}>
          <Presse
            style={styles.rond}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel="Retour"
            onPress={sortirDuPlan}>
            <BackChevron color={teinte.ink} />
          </Presse>
        </Verre>
        {/*
          LE TITRE SE LIT POUR CE QU'IL EST — revue d'accessibilité. Libellé
          « Options du plan », il remplaçait le nom du relevé et sa date :
          VoiceOver ne disait jamais sur quel plan on se trouvait. Le nom, les
          chiffres en toutes lettres et « enregistré il y a… » se lisent ; ce
          que fait l'appui passe en indice.
        */}
        <Presse
          style={styles.titleCol}
          accessibilityRole="button"
          accessibilityLabel={[scanName, ...metrics.map((m) => libelleDeMesure(m.value, m.label)), ...(majTexte ? [majTexte] : [])].join(', ')}
          accessibilityHint="Options du plan"
          onPress={menuDuScan}>
          <View style={styles.voileDuTitre}>
          <Text
            style={styles.nomDuPlan}
            numberOfLines={1}
            adjustsFontSizeToFit
            /* Il cède jusqu'aux trois quarts de sa taille ORDINAIRE : compté sur
               le mot agrandi, « Appartement exemple » tenait à 100 % et se
               coupait à 200, à côté du bouclier. */
            minimumFontScale={0.75 / Math.min(Math.max(1, fontScale), PLAFOND_BARRE)}
            maxFontSizeMultiplier={PLAFOND_BARRE}>
            {scanName}
          </Text>
          {chiffres ? (
            <Text
              style={styles.chiffresDuPlan}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              maxFontSizeMultiplier={PLAFOND_BARRE}>
              {chiffres}
            </Text>
          ) : null}
          </View>
        </Presse>
        {/*
          LE CONTRÔLE NE PARLE QU'À L'ÉLECTRICIEN : un verdict NF C 15-100
          était l'une des premières choses qu'un particulier voyait sur
          son plan, dans une langue qui n'est pas la sienne. Sans le mode,
          il n'a pas cette pastille.
        */}
        {modeElec && (
          <ControlePastille
            alertes={elecCommencee ? alertes - manques : alertesDePlan}
            manques={elecCommencee ? manques : 0}
            releve={!elecCommencee && alertesDePlan > 0}
            aPrevoir={aPrevoir}
            /* Un plan sans le moindre appareil n'est pas une installation
               non conforme : c'est une installation qui n'a pas commencé,
               et le verdict attend le premier socle.

               MAIS un défaut de RELEVÉ, lui, est vrai avant la pose —
               relevé du patron : la pastille restait grise devant sept
               baies cadrées sous leur tablier. Il allume la pastille tout
               seul. */
            commence={elecCommencee || alertesDePlan > 0}
            onPress={() => setChecking(true)}
          />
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
        {/* Exporter et le menu : deux gestes d'en-tête, une capsule. */}
        <Verre style={styles.capsule}>
          {Platform.OS === 'ios' && (
            <Presse
              style={styles.demiCapsule}
              accessibilityRole="button"
              // Un pictogramme muet se nomme en entier pour VoiceOver — même
              // relevé « senior » que l'entrée du menu.
              accessibilityLabel="Exporter ou imprimer le plan"
              hitSlop={{ top: 8, bottom: 8 }}
              onPress={() => {
                rangerLeTrait();
                setExporting(true);
              }}>
              <Svg width={20} height={20} viewBox="0 0 24 24">
                <Trace d={SOLAIRES.partage} fill={teinte.bleuTexte} fillRule="evenodd" />
              </Svg>
            </Presse>
          )}
          {/* « Plus » ne disait pas ce que le « … » ouvre : il se nomme
              désormais comme son menu. */}
          <Presse
            style={styles.demiCapsule}
            accessibilityRole="button"
            accessibilityLabel="Options du plan"
            hitSlop={{ top: 8, bottom: 8, right: 8 }}
            onPress={menuDuScan}>
            <Svg width={20} height={20} viewBox="0 0 24 24">
              <Trace d={SOLAIRES.points} fill={teinte.ink} fillRule="evenodd" />
            </Svg>
          </Presse>
        </Verre>
      </View>
      )}

      <Animated.View
        style={[
          styles.canvas,
          enFin && carteDeFin(teinte),
          {
            opacity: bascule,
            // En largeur et en hauteur, jamais `scale` : deux `scale` au-dessus d'un mot le rendent flou (voir EtiquetteDuPlan).
            transform: [
              { scaleX: bascule.interpolate({ inputRange: [0, 1], outputRange: [0.965, 1] }) },
              { scaleY: bascule.interpolate({ inputRange: [0, 1], outputRange: [0.965, 1] }) },
            ],
          },
        ]}
        ref={canvasRef}
        collapsable={false}>
        {/* Tout ce qui est ancré au bas du plan — barre d'outils, bandeaux —
            se pose au-dessus de cette réserve : c'est le padding du cadre qui
            les remonte, en une fois, sans les toucher un par un. */}
        <Animated.View
          onLayout={() => setAttendLeCadre(false)}
          style={[styles.canvas, enFin && dansLaCarteDeFin(teinte), { transform: [{ translateY: pousse }] }]}>
        {/*
          LA MAQUETTE DESSOUS, LE PLAN DESSUS, ET CELA NE CHANGE JAMAIS — ni ordre,
          ni cadre, ni conteneur : seul leur voile varie. L'un des deux changeait
          de style à chaque passage, et iOS le sortait de l'écran pour l'y remettre.
        */}
        <Animated.View testID="plan-qui-monte" style={[styles.canvas, { transform: [{ translateY: monte }] }]} collapsable={false}>
        {planMonte && (
          <Animated.View
            key="plan"
            pointerEvents={vue === '2d' && passage === null ? 'auto' : 'none'}
            onTouchStart={() => (doigtSurLePlan.current = { pose: true, vers: Date.now() })}
            onTouchEnd={() => (doigtSurLePlan.current = { pose: false, vers: Date.now() })}
            onTouchCancel={() => (doigtSurLePlan.current = { pose: false, vers: Date.now() })}
            accessibilityElementsHidden={vue !== '2d'}
            importantForAccessibility={vue === '2d' ? 'auto' : 'no-hide-descendants'}
            style={[styles.planPose, { opacity: voilePlan }]}>
          <PlanTenu tenu={attendLeCadre || vue === '3d'}>
          <FloorplanEditor
            vueInitiale={vuePlanRef.current}
            marges={enFin ? (fin.incomplet ? MARGES_SEUL : MARGES_DE_FIN) : capturing ? undefined : margesDuPlan}
            manquants={manquants}
            fermetures={enFin || capturing ? undefined : fermetures}
            onFermer={trace || poseArmee || mesurant || recalage ? undefined : fermerIci}
            consigne={poseArmee ? H_CONSIGNE : 0}
            onView={memoriserVuePlan}
            onRecadreur={poserLeRecadreur}
            /* De quoi lâcher un meuble du catalogue à l'endroit du doigt. */
            onViseur={recevoirViseur}
            cableRoutes={showRoutes ? cheminements?.traces : undefined}
            showFixtures={showFixtures}
            circuitMarks={showRoutes ? marks : undefined}
            pourquoi={venuesDePoser?.mots}
            // L'image ne montre que son étage : l'autre, en gris, barrait les noms de pièces.
            filigrane={capturing ? undefined : filigrane}
            pleinCadre={capturing}
            // Sous « Décorer » : il se redessine une fois, quand la feuille se ferme.
            fige={decorant && vue === '2d'}
            /* Les fantômes bleus d'un mur neuf, et le doigt qui tranche. */
            poses={posesDuPlan}
            traceMurs={trace && vue === '2d' && !capturing ? { coins: trace.coins, aimant: trace.aimant, epaisseur: trace.epaisseur, bas: basDuTrace } : null}
            onTraceCoin={poserDuDoigt}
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
            toucherOuvre={toucherOuvre}
            selectedObjectId={selectedObjectId}
            meublesChoisis={meublesChoisis ?? undefined}
            onSelectObject={(id) => {
              if (meublesChoisis) {
                // À plusieurs : toucher un meuble l'ajoute ou le retire.
                if (!id) return;
                // Une table vient et s'en va avec ses chaises ; une chaise se retire à part.
                const avec = avecSesChaises(id, useScanStore.getState().objects);
                const autres = meublesChoisis.filter((x) => !avec.includes(x));
                const suite = meublesChoisis.includes(id) ? autres : [...autres, ...avec];
                setMeublesChoisis(suite.length > 0 ? suite : null);
                haptic('leger');
                return;
              }
              if (id && id === selectedObjectId && retenuIci) {
                // Le meuble retenu, touché : on rend ses flèches, il reste en main.
                setRetenu(null);
                return;
              }
              if (id) ouvrirAuToucher(id);
              seuleSelection('meuble');
              if (id) effacerRetour();
              // Un autre meuble : sa fiche d'abord, pas les mesures de celui d'avant.
              setObjDims(false);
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
            retenuPar={capturing ? null : retenuIci}
            /*
              LE RECOIN EN NOIR SE DÉCLARE — revue « Karim » : un placard
              fermé sans porte comptait comme une gaine, hors des surfaces.
            */
            onRecoin={(at) => {
              // On ne touche un recoin noir que pour ça : c'est fait, et ça s'annule (patron : questions « intempestives »).
              const avant = useScanStore.getState().rooms.length;
              useScanStore.getState().declarerRecoin(at);
              if (useScanStore.getState().rooms.length > avant) direRetire('Placard ajouté.', 'rooms');
            }}
            showObjectDims={objDims}
            selectedWallId={selectedWallId}
            murTenu={murTenu}
            partieDe={partieDuMur}
            onDeleteWall={(id) => retirerLeMur(murTenu?.ids ?? [id])}
            onSelectWall={(id, vuDe, partie) => {
              if (id) ouvrirAuToucher(id);
              seuleSelection('mur');
              if (partie) {
                if (id) effacerRetour();
                setMurPris(id ? { id, vuDe: vuDe ?? null } : null);
                return;
              }
              setPartieDe(null);
              if (id) effacerRetour();
              setSelectedWallId(id, vuDe);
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
                ouvrirAuToucher(id);
                seuleSelection('ouverture');
                effacerRetour();
              }
              setSelectedOpeningId(id);
            }}
            onOuvertureDeplacee={direLaPlace}
            retourEfface={retourEfface}
            // Pas d'alerte rouge sur l'image qu'on partage (revue « Yasmine ») :
            // un meuble scanné peut être décalé de 10 cm.
            portesBloquees={showFurniture && !nu ? portesBloquees : undefined}
            bloqueesEnVol={showFurniture && !nu ? (o) => verdictsDe(o).portes : undefined}
            meublesDeTravers={showFurniture && !nu ? deTravers : undefined}
            deTraversEnVol={deTraversEnVol}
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
                ? (id, auPoint, at) => {
                    // Un appareil attendait son mur : le voici, choisi comme par un appui sur lui.
                    // Il n'est pas « choisi » pour autant : sa barre cacherait « Appareil » et « Plafond ».
                    seuleSelection();
                    effacerRetour();
                    placeFixture(pendingKind, id, undefined, { t: auPoint, at });
                  }
                : undefined
            }
            repondAuLien={
              pendingLink || pendingLienMur
                ? (id) => {
                    const commande = (x: string) => COMMANDES_MURALES.includes(fixtures.find((f) => f.id === x)?.kind as FixtureKind);
                    if (!pendingLienMur || !commande(pendingLienMur)) return commande(id);
                    const point = ceiling.find((x) => x.id === id);
                    const f = fixtures.find((x) => x.id === id);
                    return point ? CEILINGS[point.kind].commandable : !!f && seCommande(f.kind);
                  }
                : undefined
            }
            placing={
              !!pendingCeiling || pendingEclairage || pendingNote || !!noteADeplacer
            }
            onPlaceAt={(touche) => {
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
                moveNote(noteADeplacer, touche);
                setNoteADeplacer(null);
                haptic('succes');
                return;
              }
              if (pendingNote) {
                setPendingNote(false);
                setPrompt({
                  title: 'Note sur le plan',
                  subtitle:
                    'Par exemple : « attente TV à confirmer ».',
                  value: '',
                  okLabel: 'Écrire',
                  onSubmit: (t) => {
                    addNote(t, touche);
                    haptic('succes');
                  },
                });
                return;
              }
              if (!pendingCeiling && !pendingEclairage) return;
              /*
                Dans quelle pièce le doigt s'est-il posé ? Un appareil de
                plafond sans pièce n'aurait ni circuit ni métré : hors de tout
                contour, c'est la plus proche, le point rentré dedans, et on la
                nomme (02/01/2027 : l'appui se perdait sans un mot).
              */
              const rentre = rentrerAuPlafond(touche, sallesDuLacher(), pendingEclairage ? null : pendingCeiling, ceiling);
              const part = rentre && parts.find((p2) => p2.roomId === rentre.salle.roomId);
              if (!rentre || !part) {
                haptic('alerte');
                astuce('Il faut d’abord une pièce fermée.', { icone: 'elec' });
                return;
              }
              const at = rentre.at;
              if (pendingEclairage) {
                setPendingEclairage(false);
                setEclairee(part.roomId);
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
                    alerte('Pas la place', 'La pièce est trop petite pour un ruban.');
                    return;
                  }
                  const id = useScanStore.getState().addRuban(part.roomId, trace, ferme, retrait);
                  if (!id) return;
                  haptic('succes');
                  if (rentre.dehors) direLaLampeRentree(CEILINGS.led.label, part.roomId);
                  seuleSelection('plafond');
                  setSelCeiling(id);
                };
                const enRetrait = (titre: string, defaut: number) =>
                  setPrompt({
                    title: titre,
                    subtitle: 'Du ruban à la face des murs.',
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
                      const tient = rubanQuiTient(contour, v);
                      poserRuban(tient?.trace ?? null, true, tient?.retrait);
                      if (tient) direLeRetrait(v, tient.retrait);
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
                  lesMeublesHauts(objects.map((o) => toFootprint(o)), sol).filter((f) => pointInPolygon({ x: f.cx, z: f.cz }, contour)),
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
                      hint: 'À 60 cm des murs, ou à la mesure tapée',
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
                      hint: 'Au point touché : rideaux, tête de lit',
                      node: icone,
                      onPress: () => poserRuban(rubanLeLongDuMur(contour, at, 0.05), false),
                    },
                  ],
                });
                return;
              }
              const pose = addCeiling(pendingCeiling!, part.roomId, at);
              haptic('succes');
              let reliee = false;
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
                  reliee = true;
                  astuce('Relié au seul interrupteur libre de la pièce.', {
                    icone: 'elec',
                    action: { label: 'Délier', faire: () => useScanStore.getState().toggleCeilingCommand(pose, libres[0].id) },
                  });
                }
              }
              if (rentre.dehors && pose) direLaLampeRentree(CEILINGS[pendingCeiling!].label, part.roomId, reliee);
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
            onSelectCeiling={!modeElec ? (editMode || toucherOuvre ? choisirUneLampe : undefined) : editMode || pendingLienMur || pendingLink ? (id) => {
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
                            liees.length > 0
                              ? 'Une seconde commande fait un va-et-vient.'
                              : 'Touchez ensuite l’interrupteur qui l’allume.',
                          icon: 'fusionner' as const,
                          onPress: () => {
                            seulGeste('lien');
                            setPendingLink([id]);
                          },
                        },
                      ]
                    : []),
                  ...liees.map((f) => ({
                    label: `Détacher « ${FIXTURES[f.kind].label} »`,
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
              // Une fiche ouverte au toucher se ferme en touchant le sol : hors
              // édition, la pièce n'y répond pas, et ce n'est pas elle qu'on visait.
              if (id && ouvertAuToucher.current) {
                fermerLaCarte();
                rendreLaLecture();
                return;
              }
              seuleSelection('piece');
              if (id) effacerRetour();
              fermerPiecesNeuves(id);
              setSelectedRoomId(id);
            }}
            onEditRoomName={promptRoomFor}
            onPierChange={(p) => {
              // Un retour pris efface tout le reste — sauf lui-même.
              // Déjà pris, il se redessine (une ouverture vient d'y être posée) : ce
              // n'est pas un choix, et la porte neuve reste choisie.
              if (p && p.wallId !== pier?.wallId) seuleSelection('retour');
              setPier(p);
            }}
            onSelectFixture={(id, wallId) => {
              setVenuesDePoser(null);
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
                // On tient une prise, on en touche une autre : l'interrupteur de la pièce.
                const tenu = fixtures.find((x) => x.id === pendingLienMur);
                const sienne = tenu && !COMMANDES_MURALES.includes(tenu.kind) ? commandeACote(fixtures.find((x) => x.id === id)) : null;
                const direct = lierElements(pendingLienMur, id);
                if (direct || (sienne && lierElements(pendingLienMur, sienne.id))) {
                  haptic('succes');
                  setPendingLienMur(null);
                  apresUnLien();
                  if (!direct && sienne) direLaCommandePrise(sienne);
                } else {
                  haptic('alerte');
                  setMenu(refusDeLien(() => setPendingLienMur(null)));
                }
                return;
              }
              // Une liaison est en cours : cet appareil devient la commande.
              if (pendingLink) {
                const f = fixtures.find((x) => x.id === id);
                const commande = f && COMMANDES_MURALES.includes(f.kind) ? f : commandeACote(f);
                if (commande) {
                  // Toute la ligne d'un coup, ou le point seul : même geste.
                  for (const pid of pendingLink) {
                    toggleCeilingCommand(pid, commande.id);
                  }
                  haptic('succes');
                  setPendingLink(null);
                  apresUnLien();
                  if (commande !== f) direLaCommandePrise(commande);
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
            {...(enFin ? REGARDER : null)}
          />
          </PlanTenu>
          {teintee.current && cadragePlan.current && (
            <PiecesQuiRespirent cadrage={cadragePlan.current} pieces={solsDesPieces} />
          )}
          </Animated.View>
        )}
        {maquetteMontee && (
          <View
            key="maquette"
            collapsable={false}
            onTouchStart={() => (doigtSurLePlan.current = { pose: true, vers: Date.now() })}
            onTouchEnd={() => (doigtSurLePlan.current = { pose: false, vers: Date.now() })}
            onTouchCancel={() => (doigtSurLePlan.current = { pose: false, vers: Date.now() })}
            pointerEvents={vue === '3d' ? 'auto' : 'none'}
            accessibilityElementsHidden={vue !== '3d'}
            importantForAccessibility={vue === '3d' ? 'auto' : 'no-hide-descendants'}
            style={styles.maquetteDessous}>
            {vue === '2d' && passage === null && endormie.current
              ? endormie.current
              : garderEndormie(
                  <Iso3DView
                    onPrete={releverLePlan}
                    onCadre={recevoirCadre}
                    passage={vue === '2d' && !passage ? 'attente' : passage === 'retour' ? null : passage}
                    // Sous le plan, par petits morceaux ; montrée tout de suite (« Décorer », la réalité augmentée), d'un trait.
                    parEtapes={vue === '2d' || passage === 'attente' ? auRythmeDuPlan : undefined}
                    commandes={maitre}
                    voileDesNoms={voileNoms}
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
                    leveeAuMontage={leveeDuMontage.current}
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
                    enPause={decorant || auMur.figee}
                    cachee={decorant || explorant}
                    value={view3d}
                    onChange={setView3d}
                    ouverture={ouverte3d}
                    focusRoomId={murOuvert?.piece ?? pieceIsolee}
                    cutaway={murOuvert ? true : undefined}
                    decor={!!murOuvert}
                    cadre={murOuvert?.cadre}
                    hors={auMur.hors}
                    onAppui={auMur.onAppui}
                    surCouche={
                      murOuvert
                        ? (v) => (
                            <PoserAuMur
                              key={murOuvert.mur + murOuvert.piece}
                              vue={v}
                              ouvert={murOuvert}
                              relais={auMur.relais}
                              onHors={auMur.mettreHors}
                              onCadrer={auMur.cadrer}
                              onFinir={(objet) => {
                                auMur.sortir();
                                poseeAuMur.current = objet ?? null;
                                // Venu de « Décorer », on y retourne.
                                if (!duDecor.current) return;
                                duDecor.current = false;
                                ouvrirApres(rouvrirLeDecor, 500);
                              }}
                            />
                          )
                        : undefined
                    }
                  />,
                )}
          </View>
        )}
        </Animated.View>
        </Animated.View>

        {attenteDite && cadragePlan.current && (
          <MotDeLAttente
            cadrage={cadragePlan.current}
            pieces={solsDesPieces}
            bas={margesDuPlan.bas}
            tarde={maquetteTarde}
            onRester={() => {
              if (passageRef.current === 'attente') basculerVue(false);
            }}
          />
        )}

        {/*
          UN TRACÉ PROPOSÉ N'EST PAS UN CÂBLE — revue « Paul » : il cherchait
          où percer, et lisait dans les gaines le passage réel de ses câbles.
          Ce sont des chemins CALCULÉS — passage en plafond, retombées le
          long des murs. Tant que le calque est allumé, le plan le dit —
          l'image partagée aussi.
        */}
        {showRoutes && !enFin && !!cheminements?.traces?.length && (
          <View pointerEvents="none" style={[styles.avisGaines, { top: basTete + ECART_DOCK }]}>
            <Text style={styles.avisGainesTexte}>
              Tracé proposé, passage en plafond et retombées le long des murs : ce ne
              sont pas vos câbles, ne vous y fiez pas pour percer.
            </Text>
          </View>
        )}

        {/* Toute la quincaillerie s'efface pendant une capture : une image
            qu'on envoie ne doit montrer QUE le plan et le logo. */}
        {/*
          « ENREGISTRER » AU-DESSUS DE TOUT — relevé du patron : « le bouton
          Enregistrer doit être au-dessus de tout autre bouton de la colonne,
          lorsqu'il est affiché ». L'icône seule, à sa demande : « les gens sont
          habitués à l'icône de sauvegarde », et le mot prenait trop de place.
          Une carte ouverte le range : il montait d'un cran et cachait un mur.
        */}
        {!nu && !afficher && !basPris && dirty && (!sEnregistreSeul || ecritureRatee) && (
          <View style={[styles.editAnchor, { bottom: ligneHaute }]} pointerEvents="box-none">
            <Presse
              style={styles.rondBleu}
              accessibilityRole="button"
              accessibilityLabel="Enregistrer"
              accessibilityShowsLargeContentViewer
              accessibilityLargeContentTitle="Enregistrer"
              onPress={commitCurrent}>
              <Svg width={26} height={26} viewBox="0 0 24 24">
                <Trace d={SOLAIRES.save} fill="#FFFFFF" fillRule="evenodd" />
              </Svg>
            </Presse>
          </View>
        )}

        {nu ? null : vue === '2d' ? (
          /*
            CACHÉE, PAS DÉMONTÉE : la rangée garde ses animations en cours
            (l'échange vue / édition) ; elle s'efface et ne prend plus le
            doigt le temps que le menu fixe occupe sa place.
          */
          <View
            style={[styles.rangeeEnRetrait, basPris && styles.rangeeCachee]}
            // Un outil pris en main : l'Édition ne tient plus au seul meuble touché (voir `ouvertAuToucher`).
            onTouchStart={() => (ouvertAuToucher.current = null)}
            pointerEvents={basPris ? 'none' : 'box-none'}>
          <Toolbar2D
            anim={swap}
            reserve={garde}
            bas={ligneOutils}
            afficher={afficher}
            setAfficher={setAfficher}
            onHauteurPanneau={setHPanneau}
            mesurant={mesurant}
            onMesurer={() => {
              haptic('leger');
              sortirLaRegle(!mesurant);
            }}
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
            onPiece={() => {
              seulGeste();
              haptic('leger');
              setTiroir(true);
            }}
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
            onEclairer={() => {
              setShowCeiling(true);
              // La pièce déjà choisie, ou la seule du plan : rien à toucher de plus.
              const fermees = parts.filter((p) => (p.surface?.pts.length ?? 0) >= 3);
              const elle = fermees.find((p) => p.roomId === selectedRoomId) ?? (fermees.length === 1 ? fermees[0] : null);
              if (elle) {
                setEclairee(elle.roomId);
                return;
              }
              seulGeste('plafond');
              setPendingCeiling(null);
              setPendingEclairage(true);
            }}
            // Sans passer en 3D : la feuille porte sa maquette, et le plan qu'on quitte doit être là quand elle descend.
            onDecorer={() => setDecorant(true)}
            onAjouterMeuble={() => ajouterUnMeuble()}
          />
          </View>
        ) : (
          <Toolbar3D
            anim={swap}
            reserve={garde}
            bas={ligneOutils}
            afficher={afficher}
            setAfficher={setAfficher}
            onHauteurPanneau={setHPanneau}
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
            pieces={rooms}
            pieceIsolee={pieceIsolee}
            setPieceIsolee={setIsolee}
            onDecorer={() => setDecorant(true)}
            onAjouterMeuble={() => ajouterUnMeuble()}
          />
        )}

        {/*
          LA LIGNE DE VUE, au-dessus de la barre — le regard qu'on porte sur
          le relevé à gauche (plan ou maquette), ce qu'on y fait à droite. Rien
          ne change de côté : 2D/3D reste à gauche dans tous les modes, « Mesurer »
          au bord droit en édition (la barre est aux outils de pose), et les
          retours en arrière juste avant : sans eux, la ligne n'a pas de trou.
        */}
        {!capturing && !basPris && !afficher && !murOuvert && (
          <View style={[styles.ligneDeVue, enFin ? styles.ligneDeFin : { bottom: ligneVue }]} pointerEvents="box-none">
            {fin?.incomplet ? null : bascule2D3D}
            <View style={styles.pousse} pointerEvents="none" />
            {/*
              RECADRER — le plan droit et entier, d'un appui. Il ne paraît
              que quand le plan a été déplacé, zoomé ou tourné (voir
              `onRecadreur`) : un plan déjà cadré n'a rien à recadrer. La
              maquette a le sien.
            */}
            {walls.length > 0 && vue === '2d' && <PastilleRecadrer />}
            {walls.length > 0 && vue === '3d' && !passage && !estCadree(view3d) && !commeOuverte && (
              <RondDeVerre
                testID="pastille-vue-maquette"
                icone={SOLAIRES.centrer}
                label="Recentrer"
                indice="Remettre tout le logement à l’écran"
                onPress={recentrerLaMaquette}
              />
            )}
            {enEdition ? (
              <>
                <RetoursEnArriere {...retours} />
                {walls.length > 0 && (
                  <RondDeVerre
                    icone={SOLAIRES.ruler}
                    label="Mesurer"
                    indice="Mesurer entre deux points du plan"
                    onPress={() => {
                      haptic('leger');
                      sortirLaRegle(true);
                    }}
                  />
                )}
              </>
            ) : vue === '2d' && !enFin ? (
              /*
                VISITER — relevé du patron : « un vrai mode où l'on rentre
                dans la pièce créée ». Pas de murs, rien où marcher : la
                capsule se tait. En 3D, c'est le bouton bleu.
              */
              walls.length > 0 && (
                <PiluleDeVerre
                  icone={SOLAIRES.marcher}
                  mot={GESTES.visiter}
                  indice="Entrer dans la pièce et s’y promener"
                  onPress={explorer}
                />
              )
            ) : null}
          </View>
        )}

        {/*
          LES NIVEAUX, juste au-dessus du choix de vue — revue des
          « découvreurs » : l'étage se choisissait par une pastille
          « R+1 ⌃⌄ » ; personne ne voyait qu'il y avait un autre niveau. Dès
          deux niveaux, ils se nomment en clair (« RDC | 1er étage »), du plus
          bas au plus haut, comme on monte l'escalier. Un appui change de
          niveau ; un appui sur l'actif ouvre ses réglages (recaler, retirer,
          scanner un étage de plus). Le geste d'AJOUT vit dans le menu du
          plan — on ne part pas scanner un étage par mégarde.
        */}
        {!nu && !basPris && !afficher && niveaux.length > 1 && (
          <View style={[styles.ligneDeVue, { bottom: ligneHaute }]} pointerEvents="box-none">
            <Verre style={styles.segments} accessibilityRole="tablist">
              {[...niveaux].sort((x, y) => x - y).map((n) => {
                const actif = n === niveauCourant;
                return (
                  <Presse
                    key={n}
                    style={[styles.segment, actif && styles.segmentActif]}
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
                      style={[styles.segmentTexte, actif && styles.segmentTexteActif]}
                      maxFontSizeMultiplier={PLAFOND_BARRE}
                      numberOfLines={1}>
                      {nomCourtDuNiveau(n)}
                    </Text>
                  </Presse>
                );
              })}
            </Verre>
          </View>
        )}

        {/* Une carte de réglage est ouverte : les retours en arrière restent
            sous la main, debout contre son bord. */}
        {!capturing && basPris && editMode && (
          <View style={[styles.editAnchor, { bottom: tiroir ? hTiroir + ECART_DOCK : ligneVue }]} pointerEvents="box-none">
            <RetoursEnArriere {...retours} debout />
          </View>
        )}

        {/*
          LE BOUTON BLEU : la seule action pleine de l'écran, toujours au même
          endroit. Il ouvre et ferme l'édition sur le plan ; sur la maquette,
          où l'on ne modifie rien, il fait entrer dedans.
        */}
        {!nu && !tiroir && (
          <View style={[styles.editAnchor, { bottom: ligneOutils }]}>
            {vue === '3d' ? (
              <BoutonMode
                icon="marcher"
                label={GESTES.visiter}
                indice="Entrer dans la pièce et s’y promener"
                onPress={explorer}
              />
            ) : editMode ? (
              <BoutonMode icon="check" label="Terminer" sansMot indice="Quitter le mode édition" encours couvert={catalogue || checking || decorant} onPress={toggleEdit} />
            ) : (
              <BoutonMode icon="edit" label="Édition" indice="Modifier le plan" onPress={toggleEdit} />
            )}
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
          LA FICHE DU MEUBLE, CELLE DE LA PORTE — accord du patron. Cinq ronds
          muets flottaient au-dessus de lui : aucun lecteur neuf ne trouvait
          « Mesures » ni « Plusieurs ». Ici, ils ont leur mot. Les réglages fins
          restent sous « Mesures ».

          CE QUI COMPTE S'Y DIT D'ABORD — correctif de l'audit : « ne passe
          pas » et « caler » n'apparaissaient qu'après « Mesures ».
        */}
        {vue === '2d' && selectedObject && habillage?.id === selectedObject.id && showFurniture && !capturing && (
          <StripBar
            styles={stylesBarres}
            strong={HABILLAGES[habillage.quoi].nom}
            note={HABILLAGES[habillage.quoi].note}
            onFermer={fermerLaCarte}
            onHauteur={laFicheMesure}
            illustration={
              <ReglagesMeuble
                meuble={selectedObject}
                quoi={HABILLAGES[habillage.quoi].nom}
                marge={0}
                reglages={reglagesDeLHabillage(selectedObject, habillage.quoi)}
                dejaDit={habillage.quoi}
                onRegler={(cle, valeur) => useScanStore.getState().reglerMeuble(selectedObject.id, cle, valeur)}
              />
            }
            actions={[
              {
                label: `Retirer : ${HABILLAGES[habillage.quoi].nom}`,
                mot: 'Retirer',
                icone: SOLAIRES.supprimer,
                sansMot: true,
                danger: true,
                onPress: () => {
                  const { nom, ote } = HABILLAGES[habillage.quoi];
                  useScanStore.getState().reglerMeuble(selectedObject.id, habillage.quoi, ote);
                  setSelectedObjectId(null);
                  direRetire(`${nom} retirée.`);
                },
              },
            ]}
          />
        )}
        {vue === '2d' && selectedObject && habillage?.id !== selectedObject.id && showFurniture && !capturing && !objDims && (
          /* Elle suit le meuble tenu, image par image : voir `verdictsDe`. */
          <SuitLeDoigt
            key={`fiche-${selectedObject.id}`}
            objet={selectedObject}
            render={(enMain) => {
              const v = verdictsDe(enMain);
              const depasse = !!v.dansLaPiece && !v.dansLaPiece.dedans;
              const gene = !!porteGenee(v, selectedObject.id);
              const alarme =
                gene || depasse || !!v.calage || (!!v.passage && !v.passage.ok) || (ficheDite.alarme && enMain !== selectedObject);
              if (ficheDite.fiche && ficheDite.alarme === alarme) return ficheDite.fiche;
              ficheDite.alarme = alarme;
              const fige = estVerrouille(selectedObject);
              const geste = (label: string, mot: string, icone: string, onPress: () => void) => ({ label, mot, icone, sansMot: true, onPress });
              ficheDite.fiche = (
                <StripBar
                  styles={stylesBarres}
                  strong={nomEnPile(selectedObject)}
                  note={`${fr(selectedObject.width, 2)} × ${fr(selectedObject.depth, 2)} m`}
                  dessin={<IconeDuMeuble meuble={selectedObject} teinte={teinte.inkSoft} />}
                  onDecorer={() => decorerLeMeuble(selectedObject)}
                  onFermer={fermerLaCarte}
                  onHauteur={laFicheMesure}
                  illustration={
                    alarme ? <SuitLeDoigt objet={selectedObject} render={pucesDuMeuble} /> : undefined
                  }
                  actions={[
                    fige
                      ? geste('Déverrouiller le meuble', 'Libérer', SOLAIRES.cadenas, () => {
                          useScanStore.getState().verrouillerMeuble(selectedObject.id, false);
                          haptic('leger');
                        })
                      : geste('Tourner le meuble', 'Tourner', ICONE_TOURNER, () => {
                          useScanStore.getState().rotateObject(selectedObject.id, 1);
                          haptic('accroche');
                        }),
                    geste('Dupliquer le meuble', 'Dupliquer', SOLAIRES.dupliquer, () => {
                      const copie = useScanStore.getState().dupliquerMeuble(selectedObject.id, sousLesYeux);
                      if (!copie) return sansPlacePourLaCopie();
                      setSelectedObjectId(copie);
                      montrerLaCopie([copie]);
                    }),
                    geste('Choisir plusieurs meubles', 'Choisir\nplusieurs', SOLAIRES.selection, () => {
                      setMeublesChoisis(avecSesChaises(selectedObject.id, useScanStore.getState().objects));
                      setSelectedObjectId(null);
                      haptic('leger');
                    }),
                    geste('Mesures du meuble', 'Mesures', ICONE_MESURES, () => setObjDims(true)),
                    {
                      ...geste('Retirer le meuble', 'Retirer', SOLAIRES.supprimer, () =>
                        retirerDesMeubles([selectedObject.id], () => {
                          removeObject(selectedObject.id);
                          setSelectedObjectId(null);
                        }),
                      ),
                      danger: true,
                    },
                  ]}
                />
              );
              return ficheDite.fiche;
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
                  nom={nomEnPile(selectedObject)}
                  onMemeLargeur={memeLargeur(selectedObject)}
                  onCaler={enVol.calage ? () => calerMeuble(selectedObject.id) : undefined}
                  styles={stylesBarres}
                  palette={teinte}
                  onPrompt={setPrompt}
                  onResize={(width, depth) => mesurer(selectedObject, { width, depth })}
                  onHeight={(height, base) => mesurer(selectedObject, { height, base })}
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
                  onVerrou={(v) => {
                    useScanStore.getState().verrouillerMeuble(selectedObject.id, v);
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
                            subtitle: 'Sa profondeur et sa retombée ne changent pas.',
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
                  passage={verdict}
                  teinte={selectedObject.teinte ?? null}
                  onTeinte={() => decorerLeMeuble(selectedObject)}
                  bloque={porteGenee({ bloquages, portes: portesBloquees }, selectedObject.id)}
                  retenu={retenuIci?.par}
                  onPassage={() =>
                    verdict &&
                    alerte(verdict.ok ? 'Il passe' : 'Il ne passe pas', verdict.detail)
                  }
                  onRemplacer={() => {
                    setRemplacant(selectedObject.id);
                    setQuete('');
                    setCatalogue(true);
                  }}
                  onFermer={() => setObjDims(false)}
                  onHauteur={laFicheMesure}
                  onPlacer={() => {
                    /*
                      PLACER AU CENTIMÈTRE — « le lit à quarante centimètres du
                      mur ». Les quatre bords du meuble, chacun avec son écart au
                      nu du mur d'en face, nommés par où ils regardent À L'ÉCRAN :
                      le plan peut être tourné, et « à gauche » doit vouloir dire
                      la gauche qu'on voit.
                    */
                    const obj = selectedObject;
                    const cs = Math.cos(vuePlanRef.current.rot);
                    const sn = Math.sin(vuePlanRef.current.rot);
                    const cote = (d: { x: number; z: number }) => {
                      const sx = d.x * cs - d.z * sn;
                      const sy = d.x * sn + d.z * cs;
                      return Math.abs(sx) >= Math.abs(sy)
                        ? sx > 0 ? 'À droite' : 'À gauche'
                        : sy > 0 ? 'En bas' : 'En haut';
                    };
                    // La mesure du plan, au même obstacle (voir `ecartsDuMeuble`).
                    const part = parts.find((p2) => p2.roomId === roomOf(obj));
                    const faces = facesDesMurs(walls);
                    const ecarts = ecartsDuMeuble(obj, objects, part, walls, faces, (o) => nomEnPile(o).toLowerCase())
                      .map((e, rang) => ({ ...e, rang }))
                      .filter((e) => e.ecart !== null);
                    if (ecarts.length === 0) {
                      alerte('Aucun mur en face', 'Ce meuble ne regarde aucun mur : il se place au doigt ou aux flèches.');
                      return;
                    }
                    // Un meuble qui mord déjà dans son voisin s'affiche à 0, pas à −28 cm.
                    const cm = (e: { ecart: number | null }) => Math.max(0, Math.round((e.ecart ?? 0) * 100));
                    setMenu({
                      title: 'Placer le meuble',
                      subtitle: 'Choisissez un côté, puis sa distance.',
                      actions: ecarts.map((e) => ({
                        label: `${cote(e.dir)} · ${ecartEnClair(cm(e) / 100)} ${e.vers ? `(${e.vers})` : 'du\u00a0mur'}`,
                        icon: 'regle' as const,
                        onPress: () =>
                          setPrompt({
                            title: `${cote(e.dir)} : distance ${e.vers ? `au meuble (${e.vers})` : 'au mur'}`,
                            subtitle: e.vers
                              ? 'Zéro : contre ce meuble.'
                              : 'Zéro : contre le mur.',
                            value: String(cm(e)),
                            unit: 'cm',
                            numeric: true,
                            okLabel: 'Placer',
                            onSubmit: (t) => {
                              const v = lireCote(t);
                              if (v === null) return;
                              const pose = placerAuPlusPres(obj, e.rang, v, objects, part, walls, faces);
                              if (!pose) return;
                              // Pas la place : il va au plus près, et on le dit.
                              const court = Math.abs(pose.ecart - v) > 0.012;
                              if (Math.abs(pose.ecart - (e.ecart ?? 0)) > 0.001)
                                useScanStore.getState().setObjectCenter(obj.id, pose.centre.x, pose.centre.z, true, Math.atan2(obj.transform[2], obj.transform[0]));
                              if (court)
                                astuce(`Pas la place\u00a0: ${ecartEnClair(Math.max(0, pose.lu))} au ${v > pose.ecart ? 'plus' : 'moins'}.`, { icone: 'longueur', famille: 'placer' });
                              else if (useAstuce.getState().courante?.famille === 'placer') useAstuce.getState().fermer();
                              haptic(court ? 'butee' : 'succes');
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
            onHauteur={setCarteDuTrace}
            styles={stylesBarres}
            palette={teinte}
            onCote={taperUneCote}
            onFermer={() =>
              filDuTrace.jouer(() => {
                if (poserLeTraceCourant(true)) setTrace((t) => (t ? { ...t, coins: [], accroches: [] } : t));
              })
            }
            onAimant={() => setTrace((t) => (t ? { ...t, aimant: !t.aimant } : t))}
            onEpaisseur={() =>
              setMenu({
                title: 'Épaisseur des murs à venir',
                subtitle: 'Les murs s’épaississent vers l’extérieur.',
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
            seuls={sansLesChaises(meublesChoisis, objects).length}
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
            onDupliquer={() => {
              const copies = useScanStore.getState().dupliquerMeubles(meublesChoisis, sousLesYeux);
              if (copies.length === 0) return sansPlacePourLaCopie();
              const tous = useScanStore.getState().objects;
              setMeublesChoisis([...new Set(copies.flatMap((id) => avecSesChaises(id, tous)))]);
              montrerLaCopie(copies);
            }}
            onRetirer={() => {
              retirerDesMeubles(meublesChoisis, () => useScanStore.getState().retirerLesMeubles(meublesChoisis));
              setMeublesChoisis(null);
              haptic('succes');
            }}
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
        {vue === '2d' && !modeElec && (selCeiling || selRow) && !capturing && (
          <LampeBar id={selCeiling} ligne={selRow} styles={stylesBarres} onModele={setARegler} onFermer={fermerLaCarte} />
        )}
        {vue === '2d' && modeElec && selCeiling && !capturing && (() => {
          const cl = ceiling.find((x) => x.id === selCeiling);
          if (!cl) return null;
          const part = parts.find((p2) => p2.roomId === cl.roomId);
          return (
            <CeilingBar
              key={cl.id}
              fixture={cl}
              nom={estUneLampe(cl.kind) ? nomDeLaLampe(cl, rooms, part?.walls, objects) : undefined}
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
              onModele={seRemplace(cl) ? () => setARegler({ id: cl.id, ligne: false }) : undefined}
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
                        const tient = rubanQuiTient(contour, m);
                        if (!tient) return;
                        useScanStore.getState().retracerRuban(cl.id, tient.trace, tient.retrait);
                        haptic('succes');
                        direLeRetrait(m, tient.retrait);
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
                  icone: ICONE_BOUGER,
                  sansMot: true,
                  ghost: noteADeplacer !== note.id,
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
        {vue === '2d' && modeElec && selRow && !capturing && (() => {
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
              // Trois suspensions en rang ne sont pas des spots.
              strong={ligne[0].kind === 'spot' ? `${ligne.length} spots` : `${ligne.length} × ${nomDeLaLampe(ligne[0], rooms, part?.walls, objects)}`}
              note={
                `${rooms.find((r) => r.id === ligne[0].roomId)?.name ?? 'Pièce'} · ` +
                (axe === 'longueur' ? 'sur la longueur' : 'sur la largeur')
              }
              actions={[
                {
                  label: 'Modèle',
                  icone: SOLAIRES.lumiere,
                  sansMot: true,
                  onPress: () => setARegler({ id: ligne[0].id, ligne: true }),
                },
                /*
                  DES ICÔNES, PAS DES MOTS — relevé du patron : trois mots
                  pleins débordaient sous la colonne d'ancrage. Les flèches
                  Solar disent l'axe, le maillon relie, la croix retire.
                  L'axe ne se retourne que pour une vraie ligne : il
                  écraserait quatre spots d'angle.
                */
                ...(!ligne[0].axe ? [] : [{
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
                }]),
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
        {vue === '2d' && editMode && !capturing && !tiroir && !selectedObject && !selectedWall &&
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
              onHeight={() => promptRoomHeight()}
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
                  ? () => promptMerge()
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

        {poseArmee && (
            <EnAttente
              haut={basTete + ECART_DOCK}
              kind={
                pendingKind ??
                (pendingLienMur
                  ? fixtures.find((x) => x.id === pendingLienMur)?.kind ?? null
                  : null)
              }
              note={pendingNote || !!noteADeplacer}
              mur={!!posesMur}
              eclairage={pendingEclairage}
              plafond={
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
                  : pendingEclairage
                  ? 'la pièce à éclairer'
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
                  ? 'cette partie du mur'
                  : null
              }
              onCancel={() => {
                setPendingKind(null);
                setPendingCeiling(null);
                setPendingEclairage(false);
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
            // Changée en placard, elle a d'autres gestes : la barre revient à ses premiers.
            key={`${selectedOpening.id}-${selectedOpening.type}-${!!selectedOpening.placard}`}
            styles={stylesBarres}
            onFermer={fermerLaCarte}
            icone={SOLAIRES.ouvertures}
            strong={`${fr(segLength(selectedOpening), 2)} × ${fr(
              selectedOpening.height,
              2,
            )} m`}
            note={
              // Le modèle en toutes lettres : « porte d'entrée » ne se voyait nulle part.
              `${enMinuscule(typeDeMenuiserie(selectedOpening, murPorteurDe(selectedOpening, walls).sol))}${
                selectedOpening.type === 'window' && selectedOpening.volet ? ` · ${NOM_DU_VOLET[selectedOpening.volet]}` : ''
              }`
            }
            gene={gene(selectedOpening.id)}
            actions={[
              /*
                LA FAÇADE DE PLACARD D'ABORD SES PANNEAUX — photo du patron :
                deux panneaux pleins, où l'app en montrait trois et un miroir.
                Un appui chacun, et le plan répond aussitôt.
              */
              ...(selectedOpening.placard
                ? [
                    {
                      label: `Changer le nombre de ${selectedOpening.battant ? 'portes' : 'panneaux'} : ${panneauxDe(selectedOpening)}`,
                      mot: motDesPanneaux(selectedOpening),
                      icone: ICONE_PANNEAUX,
                      sansMot: true,
                      ghost: true,
                      onPress: () => {
                        useScanStore.getState().setFacadeDePlacard(selectedOpening.id, { panneaux: panneauxSuivants(selectedOpening) });
                        haptic('leger');
                      },
                    },
                    {
                      label: selectedOpening.miroir ? 'Retirer le miroir' : 'Mettre un miroir',
                      mot: 'Miroir',
                      icone: ICONE_MIROIR,
                      sansMot: true,
                      ghost: !selectedOpening.miroir,
                      onPress: () => {
                        useScanStore.getState().setFacadeDePlacard(selectedOpening.id, { miroir: selectedOpening.miroir ? undefined : true });
                        haptic('leger');
                        astuce(selectedOpening.miroir ? 'Panneaux pleins' : 'Un panneau en miroir', { icone: 'ouvertures', famille: 'historique' });
                      },
                    },
                    {
                      // Le même mot, le même geste que pour une double porte.
                      label: selectedOpening.battant ? 'Des panneaux qui coulissent' : 'Des portes qui battent',
                      mot: 'Coulisse',
                      icone: ICONE_COULISSE,
                      sansMot: true,
                      ghost: !!selectedOpening.battant,
                      onPress: () => {
                        useScanStore.getState().setFacadeDePlacard(selectedOpening.id, { battant: selectedOpening.battant ? undefined : true, panneaux: undefined });
                        haptic('leger');
                      },
                    },
                  ]
                : []),
              /*
                À DEUX VANTAUX, LA QUESTION EST « GLISSENT-ILS, OU
                BATTENT-ILS ? » — RoomPlan ne le dit pas. Un appui, en tête,
                et la porte répond.
              */
              ...(aDeuxVantaux(selectedOpening)
                ? [
                    {
                      label: glisse(selectedOpening) ? 'Deux battants' : 'Deux panneaux qui coulissent',
                      mot: 'Coulisse',
                      icone: ICONE_COULISSE,
                      sansMot: true,
                      ghost: !glisse(selectedOpening),
                      onPress: () => {
                        setModeleOuverture(selectedOpening.id, glisse(selectedOpening) ? 'double' : 'coulissante');
                        haptic('leger');
                        direLaPlace(selectedOpening.id, null, undefined, true);
                      },
                    },
                  ]
                : []),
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
              // UNE PORTE QUI BAT : son sens, sa charnière, puis ses cotes — le
              // plan les devine une fois sur deux, et ils étaient derrière la flèche.
              ...(selectedOpening.type === 'door' && bat(selectedOpening) ? gestesDuVantail(selectedOpening).reverse() : []),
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
              // Un passage part du sol lui aussi ; un passe-plat, non.
              ...(selectedOpening.type === 'window' || (selectedOpening.type === 'opening' && basDeLaBaie(selectedOpening) > 0.15)
                ? [
                    {
                      // Une porte a le sol pour allège, par définition : un
                      // réglage qui ne peut valoir que zéro se lit comme un
                      // geste raté.
                      // Icône seule à l'écran : ce mot-ci est celui
                      // que VoiceOver prononce.
                      label: 'Bas de fenêtre (allège)',
                      mot: 'Allège',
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
                // « Placer » d'un meuble, sur un mur : la même épingle.
                icone: ICONE_PLACER,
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
                label: 'Modèle',
                icone: SOLAIRES.ouvertures,
                sansMot: true,
                ghost: true,
                onPress: () => {
                  natureAChanger.current = selectedOpening.id;
                  setModeleEnPlace(modeleDe(selectedOpening, murPorteurDe(selectedOpening, walls).sol));
                  setChoixNature(true);
                },
              },
              // Une porte qui glisse garde ses gestes ici ; celle qui bat les a en tête.
              ...(selectedOpening.type === 'door' && !bat(selectedOpening) && glisse(selectedOpening) ? gestesDuVantail(selectedOpening) : []),
              ...(selectedOpening.type === 'door'
                ? [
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
                      icone: ICONE_PINCEAU,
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
              ...(fenetresQuiEnPrennent(niveauDe(selectedOpening)).some((o) => o.id === selectedOpening.id)
                ? [
                    {
                      // Chaque appui passe au suivant : aucun, roulant, battants (voir `volets`).
                      label: 'Volets de la fenêtre',
                      mot: 'Volet',
                      icone: SOLAIRES.volets,
                      sansMot: true,
                      ghost: !selectedOpening.volet,
                      onPress: () => changerLeVolet(selectedOpening),
                    },
                  ]
                : []),
              // Un passage libre n'a pas de volet ; un coffre qu'on y trouverait se retire encore.
              ...(selectedOpening.type === 'window' || (selectedOpening.type === 'opening' && selectedOpening.coffre)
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
                  const st = useScanStore.getState();
                  const mot = motDuDeplacement(copieDOuverture(selectedOpening, st.walls, st.openings, st.rooms));
                  const id = st.dupliquerOuverture(selectedOpening.id);
                  if (id) {
                    setSelectedOpeningId(id);
                    haptic('succes');
                  }
                  direLaPlace(id ?? selectedOpening.id, mot);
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
                  const avant = piecesOuvertes(walls, openings, rooms);
                  removeOpening(selectedOpening.id);
                  setSelectedOpeningId(null);
                  haptic('succes');
                  // Une pièce où l'on n'entre plus : on la retire quand même, et on le dit.
                  const reste = piecesOuvertes(walls, useScanStore.getState().openings, rooms);
                  const perdue = rooms.find((p) => avant.has(p.id) && !reste.has(p.id));
                  if (perdue) astuce(`${perdue.name || 'La pièce'} : plus aucune porte.`, { icone: 'ouvertures', famille: 'historique', action: { label: 'La remettre', faire: () => useScanStore.getState().undo() } });
                },
              },
            ]}
          />
        )}

        {/* Le mur sélectionné, en une ligne au pied du plan : sa longueur,
            sa hauteur sous plafond, et de quoi les changer. En haut, le
            bandeau mangeait le dessin qu'on est en train de regarder. */}
        {/* Pas pendant la pose au plafond : deux bandeaux pour un geste (revue « Nadia »). */}
        {vue === '2d' && !tiroir && !selectedObject && !selectedOpening && !selCeiling && editMode && selectedWall && murTenu && !capturing && (
          <StripBar
            key={`${murTenu.ids.join(' ')} ${murTenu.piece}`}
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
            strong={`${fr(longueurDuMur(walls, murTenu, parts), 2)} × ${fr(
              Math.max(...sesTraits.map(hauteurVisible)),
              2,
            )} m`}
            enDirect={(plan) => {
              const la = enPartie ? null : murEntier(plan.tous, plan.parts, selectedWall.id, murTenu.piece);
              const w = plan.tous.find((x) => x.id === selectedWall.id) ?? selectedWall;
              const e = la ?? unMorceau(w, murTenu.cote, murTenu.piece);
              return `${fr(longueurDuMur(plan.tous, e, plan.parts), 2)} × ${fr(Math.max(...plan.tous.filter((x) => e.ids.includes(x.id)).map(hauteurVisible)), 2)} m`;
            }}
            note={`${enPartie ? 'une partie · ' : ''}${(() => {
              // Un même mur, de deux types ou de deux épaisseurs : on dit les deux.
              const types = new Set(sesTraits.map((w) => `${natureDe(w) ? natureCourte(natureDe(w)!) : 'mur'}${estDevinee(w) ? ' (devinée)' : ''}`));
              const cm = new Set(sesTraits.map((w) => Math.round(epaisseurDe(w) * 100)));
              return `${[...types].join(' et ')}${estGardeCorps(selectedWall) ? '' : ` · ${[...cm].join(' et ')} cm`}`;
            })()}`}
            onFermer={fermerLaCarte}
            actions={[
              /*
                UN SEUL GESTE : « MESURES ».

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
                mots ». Le mot, en petit, se lit dessous.
              */
              {
                label: 'Mesures',
                // La cote du meuble et de la pièce : un crayon se lisait « écrire ».
                icone: ICONE_MESURES,
                sansMot: true,
                onPress: () => promptLength(murTenu),
              },
              /*
                LE LASER, À CÔTÉ DU CLAVIER.

                RoomPlan se trompe de deux à trois centimètres : sans
                conséquence pour un plan d'ambiance, trop pour percer. Le
                télémètre donne le millimètre — et il le donne DEVANT LE
                CLIENT, ce qui compte autant. On vise, on appuie sur le
                bouton de l'outil, la cote entre : rien à retenir, rien à
                retaper. L'outil est du métier : mode Électricité seulement.
              */
              ...(modeElec
                ? [
                    {
                      label: 'Laser',
                      icone: SOLAIRES.metre,
                      sansMot: true,
                      onPress: () =>
                        setLaser({
                          nom: 'ce mur',
                          actuelle: longueurDuMur(walls, murTenu, parts),
                          appliquer: (m: number) => coterLEntier(murTenu, m),
                        }),
                    },
                  ]
                : []),
              // Le geste le plus courant sur un mur, et il vivait hors de l'écran.
              // Rien ne se pose sur un garde-corps, et il n'a pas d'épaisseur de mur.
              ...(estGardeCorps(selectedWall) ? [] : [{
                label: 'Porte, fenêtre',
                mot: 'Porte,\nfenêtre',
                icone: SOLAIRES.ouvertures,
                sansMot: true,
                onPress: () => percerLeMur(selectedWall.id, enPartie ? [0, 1] : undefined, murTenu.piece),
              }]),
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
              ...(estGardeCorps(selectedWall) ? [] : [{
                label: 'Épaisseur',
                icone: ICONE_EPAISSEUR,
                sansMot: true,
                onPress: () => {
                  const id = selectedWall.id;
                  const actuelle = epaisseurDe(selectedWall);
                  setMenu({
                    title: 'Épaisseur du mur',
                    subtitle: 'Le mur s’épaissit des deux côtés.',
                    actions: EPAISSEURS.map((ep) => ({
                      label: `${ep.mot} · ${Math.round(ep.m * 100)} cm`,
                      hint: Math.abs(ep.m - actuelle) < 1e-6 ? 'Épaisseur actuelle' : undefined,
                      onPress: () => {
                        if (enPartie) useScanStore.getState().setEpaisseurMur(id, ep.m);
                        else useScanStore.getState().setEpaisseurDuMur(id, ep.m, murTenu.piece);
                        haptic('succes');
                      },
                    })),
                  });
                },
              }]),
              /*
                LA NATURE DU MUR — relevé du patron, plan d'architecte à
                l'appui : « marquer la nature des murs, comme les murs
                intérieurs en placo ; ces murs changeront de visuel sur le
                plan ». Chaque choix montre le rendu qu'il prendra.
              */
              {
                // « Nature » ne disait rien à trois lecteurs neufs ; l'un d'eux a dit « type de mur ».
                label: 'Type de mur',
                mot: 'Type',
                icone: SOLAIRES.murs,
                sansMot: true,
                onPress: () => {
                  const id = selectedWall.id;
                  const actuelle = natureDe(selectedWall);
                  const devinee = estDevinee(selectedWall);
                  setMenu({
                    title: 'Type de mur',
                    subtitle: devinee
                      ? 'Deviné : touchez le bon pour confirmer.'
                      : 'Change le plan, la 3D et le PDF.',
                    actions: [
                      ...NATURES_MUR.map((n) => ({
                        label: n.libelle,
                        hint: n.cle === actuelle ? (devinee ? 'Deviné — touchez pour confirmer' : 'Type actuel') : n.aide,
                        node: <PastilleNature nature={n.cle} />,
                        onPress: () => {
                          if (n.cle === 'gardecorps') return poserUnGardeCorps(id, murTenu.ids);
                          useScanStore.getState().surChaqueMorceau(murTenu.ids, `nature:${id}`, (st, un) => st.setNatureMur(un, n.cle));
                          haptic('succes');
                        },
                      })),
                      ...(actuelle
                        ? [{
                            label: 'Non précisé',
                            icon: 'revenir' as const,
                            hint: 'Le mur redevient noir.',
                            onPress: () => {
                              useScanStore.getState().surChaqueMorceau(murTenu.ids, `nature:${id}`, (st, un) => st.setNatureMur(un, null));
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
                        icon: 'redetecter' as const,
                        hint: 'D’après l’épaisseur. Vos choix restent.',
                        onPress: () => {
                          const n = useScanStore.getState().devinerLesNaturesDuPlan();
                          haptic(n > 0 ? 'succes' : 'leger');
                          astuce(
                            n > 0
                              ? `Type deviné sur ${pluriel(n, 'mur', 'murs')}. Pour corriger : touchez-en un.`
                              : 'Rien à deviner : épaisseurs inconnues, ou types déjà choisis.',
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
                // « Décaler » : « je ne sais pas si ça déplace le mur ou la pièce » (lecteur neuf).
                // « Déplacer », plus large, passait derrière la flèche : on ne le voyait plus.
                label: 'Bouger',
                icone: ICONE_BOUGER,
                sansMot: true,
                onPress: () => {
                  const id = selectedWall.id;
                  /*
                    LE CÔTÉ PORTE LE NOM DE SA PIÈCE — entre deux pièces,
                    « l'extérieur » n'existe pas : on dit « Vers Cuisine »,
                    comme « Peindre » et « Caisson ». En façade, le dehors est
                    le côté SANS pièce : dans une pièce en L, la normale
                    sortante, comptée du centre des murs, peut regarder dedans.
                  */
                  const inverse = (d: Pt): Pt => ({ x: -d.x, z: -d.z });
                  // Derrière le mur entier : une pièce s'il n'y en a qu'une, sinon le dehors de celle-ci.
                  const derriere = new Set(
                    sesTraits.map((w, k) => pieceDuCote(w, (-murTenu.cote * murTenu.morceaux[k].sens) as 1 | -1, walls, rooms)),
                  );
                  const pieceVers = (d: Pt) => {
                    const cote = d.x * (selectedWall.a.z - selectedWall.b.z) + d.z * (selectedWall.b.x - selectedWall.a.x) >= 0 ? 1 : -1;
                    if (murTenu.ids.length < 2) return pieceDuCote(selectedWall, cote, walls, rooms);
                    return cote === murTenu.cote ? murTenu.piece : derriere.size === 1 ? [...derriere][0] : null;
                  };
                  const normale = normaleSortante(selectedWall, walls);
                  const sens = pieceVers(normale) && !pieceVers(inverse(normale)) ? inverse(normale) : normale;
                  const nomDe = (piece: string) => rooms.find((r) => r.id === piece)?.name?.trim() ?? '';
                  const vers = (signe: 1 | -1) => {
                    const d = signe === 1 ? sens : inverse(sens);
                    const piece = pieceVers(d);
                    const autre = pieceVers(inverse(d));
                    if (!piece || !autre) return signe === 1 ? 'l’extérieur de la pièce' : 'l’intérieur de la pièce';
                    // Le côté tel qu'on le voit, plan tourné compris : « de droite », « du haut ».
                    const cote = coteDuBout({ a: d, b: { x: 0, z: 0 } }, 'a');
                    // La même pièce des deux côtés (un retour, une cloison libre).
                    if (piece === autre) return cote.replace(/^de /, 'la ').replace(/^du /, 'le ');
                    const nom = nomDe(piece);
                    if (!nom) return `la pièce ${cote}`;
                    return nom === nomDe(autre) ? `${nom}, pièce ${cote}` : nom;
                  };
                  const demander = (signe: 1 | -1) =>
                    setPrompt({
                      title: `Bouger vers ${vers(signe)}`,
                      subtitle: 'Il reste parallèle, ses voisins s’étirent.',
                      value: '',
                      unit: 'cm',
                      numeric: true,
                      verifier: verifierCentimetres('Déplacement', 0.001, 20),
                      onSubmit: (t) => {
                        const v = lireCentimetres(t);
                        if (v === null || !(v > 0)) return;
                        const d = signe * v;
                        if (enPartie) useScanStore.getState().moveWall(id, sens.x * d, sens.z * d, false);
                        else useScanStore.getState().bougerLeMur(id, sens.x * d, sens.z * d, murTenu.piece);
                        haptic('succes');
                      },
                    });
                  setMenu({
                    title: 'Bouger le mur',
                    subtitle: derriere.size > 1 ? 'Ses murs et la pièce accolée suivent.' : 'Les murs qui le tiennent suivent.',
                    actions: ([1, -1] as const).map((signe) => ({
                      label: `Vers ${vers(signe)}`,
                      onPress: () => demander(signe),
                    })),
                  });
                },
              },
              /*
                LA CLOISON EN T — un placard, une salle d'eau prise sur une
                chambre partent du flanc d'un mur, pas de son bout. Deux
                fantômes au milieu de CE mur, un de chaque côté ; la
                position exacte se tape ensuite au centimètre.
                Ni cloison ni peinture sur un garde-corps : il est à jour.
              */
              ...(estGardeCorps(selectedWall) ? [] : [{
                label: 'Cloison en T',
                mot: 'Cloison',
                icone: SOLAIRES.plus,
                sansMot: true,
                onPress: () => {
                  const poses = posesEnT(murTenu.mur);
                  if (poses.length === 0) return;
                  seulGeste('pose');
                  setPosesMur(poses);
                  haptic('leger');
                },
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
                  const cotes = cotesDuTenu;
                  const nomDe = (id: string) => rooms.find((r) => r.id === id)?.name || 'la pièce';
                  if (cotes.length === 0) {
                    alerte('Aucune pièce', 'Ce mur ne borde aucune pièce fermée : il n’a pas de face à peindre.');
                  } else if (cotes.length === 1) {
                    setMurAPeindre({ roomId: cotes[0].roomId, ...dAussiLong(cotes[0]) });
                  } else {
                    setMenu({
                      title: 'Peindre quel côté ?',
                      subtitle: 'Seule la face côté pièce prend la teinte.',
                      actions: cotes.map((p2) => ({
                        label: `Côté ${nomDe(p2.roomId)}`,
                        icon: 'rouleau' as const,
                        onPress: () => setMurAPeindre({ roomId: p2.roomId, ...dAussiLong(p2) }),
                      })),
                    });
                  }
                },
              }]),
              /*
                LE CAISSON SOUS PLAFOND — diagnostic du patron : « le coffre
                en haut du mur ne se détecte pas au scan ». Le scan le
                cherche désormais ; ce qu'il n'a pas vu se pose ici, contre
                le mur, de nu à nu, collé au plafond. On le retaille ensuite
                dans sa barre : longueur, profondeur, retombée (« H »).
                Un garde-corps ne monte pas au plafond : rien à y accrocher.
              */
              ...(estGardeCorps(selectedWall) ? [] : [{
                label: 'Caisson',
                icone: SOLAIRES.coffre,
                sansMot: true,
                onPress: () => {
                  const cotes = cotesDuTenu;
                  const nomDe = (id: string) => rooms.find((r) => r.id === id)?.name || 'la pièce';
                  const poser = (roomId: string) => {
                    const { wallId } = dAussiLong(cotes.find((p2) => p2.roomId === roomId)!);
                    const st = useScanStore.getState();
                    const id = enPartie ? st.ajouterCaisson(wallId, roomId) : st.surLeMur(wallId, roomId, (la) => la.ajouterCaisson(wallId, roomId));
                    if (!id) return;
                    haptic('succes');
                    seuleSelection('meuble');
                    setSelectedObjectId(id);
                    astuce('Caisson posé.', {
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
                      subtitle: 'Contre ce mur, sous le plafond de la pièce.',
                      actions: cotes.map((p2) => ({
                        label: `Côté ${nomDe(p2.roomId)}`,
                        icon: 'coffre' as const,
                        onPress: () => poser(p2.roomId),
                      })),
                    });
                  }
                },
              }]),
              ...(modeElec
                ? [
                    {
                      label: 'Élec',
                      icone: SOLAIRES.elec,
                      sansMot: true,
                      onPress: () => openWallElevation(selectedWall.id, murTenu),
                    },
                  ]
                : [
                    {
                      label: 'De face',
                      icone: SOLAIRES.elevations,
                      sansMot: true,
                      onPress: () => openWallElevation(selectedWall.id, murTenu),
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
              ...(estGardeCorps(selectedWall) ? [] : [{
                label: 'Hauteur',
                icone: SOLAIRES.flecheHaut,
                sansMot: true,
                onPress: () => promptWallHeight(murTenu.ids),
              }]),
              /*
                UNE PARTIE SEULEMENT, C'EST UN CHOIX — demande du patron
                (02/01/2027) : toucher le mur à côté de la porte, ou là où le
                WC s'accroche, en donnait un bout sans qu'on l'ait demandé.
              */
              ...(enPartie
                ? [{
                    label: 'Tout le mur',
                    mot: 'Mur entier',
                    icone: SOLAIRES.murs,
                    sansMot: true,
                    onPress: () => setSelectedWallId(selectedWall.id, murTenu.piece),
                  }]
                : murTenu.ids.length > 1 || openings.some((o) => o.type !== 'wall' && sesTraits.some((w) => perceeDans(o, w, walls)))
                ? [{
                    label: 'Une partie du mur',
                    mot: 'Une partie',
                    icone: SOLAIRES.longueur,
                    sansMot: true,
                    onPress: () => {
                      setPartieDe({ id: selectedWall.id, vuDe: murTenu.piece });
                      haptic('leger');
                    },
                  }]
                : []),
              {
                label: 'Couper',
                icone: SOLAIRES.scinder,
                sansMot: true,
                onPress: () => {
                  const L = segLength(murTenu.mur);
                  setPrompt({
                    title: 'Couper le mur',
                    subtitle: `Depuis le bout ${coteDuBout(murTenu.mur, 'a')}, sur ${fr(L, 2)} m.`,
                    // Le milieu, ou juste à côté de la fenêtre qui s'y trouve : la cote proposée marche toujours.
                    value: fr(ouCouper(murTenu, openings, L / 2)?.a ?? L / 2, 2),
                    unit: 'm',
                    numeric: true,
                    verifier: verifierMetres('Premier pan', { ...BORNES_MUR, min: 0.1, max: Math.max(0.1, L - 0.1) }),
                    onSubmit: (t) => {
                      const d = lireMetres(t, { ...BORNES_MUR, min: 0.1, max: Math.max(0.1, L - 0.1) });
                      if (d === null) return;
                      // La baie reste entière : la coupe se place juste à côté, et on dit où.
                      const la = ouCouper(murTenu, useScanStore.getState().openings, d);
                      if (!la || (!la.deja && !useScanStore.getState().couperMur(la.id, la.along))) {
                        alerte('Pas la place de couper', 'Ses ouvertures prennent tout le mur.');
                        return;
                      }
                      haptic('succes');
                      // Coupé, c'est toujours un seul mur tant qu'il est droit : on tient le bout qu'on voulait bouger.
                      setPartieDe({ id: la.id, vuDe: murTenu.piece });
                      setMurPris({ id: la.id, vuDe: murTenu.piece });
                      if (la.deja) astuce(`Déjà coupé à ${fr(la.a, 2)}\u00a0m.`, { icone: 'murs', famille: 'historique' });
                      else if (la.baie) {
                        const sol = murTenu.mur.yCenter - murTenu.mur.height / 2;
                        astuce(`Mur coupé à ${fr(la.a, 2)}\u00a0m, à côté ${deLaBaie(la.baie, sol)}.`, {
                          icone: 'murs',
                          famille: 'historique',
                          action: { label: 'Annuler', faire: () => useScanStore.getState().undo() },
                        });
                      }
                    },
                  });
                },
              },
              ...(selectedWall.libre || murTenu.ids.length > 1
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
                onPress: () => retirerLeMur(murTenu.ids),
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
          !tiroir &&
          !capturing &&
          (() => {
            const mur = walls.find((w) => w.id === pier.wallId);
            if (!mur) return null;
            return (
              <StripBar
                key={`trumeau-${pier.wallId}`}
                styles={stylesBarres}
                icone={SOLAIRES.murs}
                strong={`${fr(pier.longueur, 2)} m`}
                /*
                  LA CONSIGNE DU RETOUR VIT ICI — elle avait son bandeau en
                  haut du plan, sous les pastilles, qui la recouvraient à
                  moitié (capture du patron). Elle tient dans la note.
                */
                note={`une partie · ${fr(mur.height, 2)} m de haut`}
                onFermer={fermerLaCarte}
                actions={[
                  {
                    label: 'Hauteur',
                    icone: SOLAIRES.flecheHaut,
                    sansMot: true,
                    onPress: () => promptWallHeight([mur.id]),
                  },
                  {
                    label: 'Tout le mur',
                    mot: 'Mur entier',
                    icone: SOLAIRES.murs,
                    sansMot: true,
                    onPress: () => {
                      const vuDe = partieDuMur?.piece ?? null;
                      seuleSelection('mur');
                      effacerRetour();
                      setSelectedWallId(mur.id, vuDe);
                    },
                  },
                  {
                    label: 'Porte, fenêtre',
                    mot: 'Porte,\nfenêtre',
                    icone: SOLAIRES.ouvertures,
                    sansMot: true,
                    onPress: () => percerLeMur(mur.id, [pier.t0, pier.t1]),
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
                      effacerRetour();
                      haptic('succes');
                      direRetire('Partie de mur retirée.');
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
                  : 'Touchez un point'
            }
            note={regle.b ? '' : 'Mur, coin ou meuble'}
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
                note="mesure posée à la règle"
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
        {/*
          EN 3D AUSSI : vue de dessus, l'image n'avait ni titre ni unité, et
          « 13,20 » sous un nom de pièce ne disait pas des mètres carrés.
        */}
        {capturing && (vue === '3d' || (legendeSurfaces.lignes.length > 1 || niveaux.length > 1)) && (
          <View style={styles.legendeImage} pointerEvents="none">
            {/* De quel étage il s'agit — revue « Nadia ». */}
            {niveaux.length > 1 && (
              <Text style={[styles.legendeImageLigne, styles.legendeImageTitre]} numberOfLines={1}>
                {nomDuNiveau(niveauCourant)}
              </Text>
            )}
            {vue === '3d' && niveaux.length <= 1 && (
              <Text style={[styles.legendeImageLigne, styles.legendeImageTitre]} numberOfLines={1}>
                {scanName}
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
            {provisoire && <Text style={[styles.legendeImageLigne, styles.legendeImageNote]}>{provisoire}</Text>}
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
      {fin && <FinBoutons fin={fin} onRefaire={refaire} onCompleter={completer} onContinuer={continuer} />}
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
            top: basTete + ECART_DOCK,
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
          garderCeQuOnEnvoie();
          goExport();
        }}
        onObj={() => {
          setExporting(false);
          garderCeQuOnEnvoie();
          apresFermeture(shareObj);
        }}
        onMaterial={() => {
          setExporting(false);
          garderCeQuOnEnvoie();
          apresFermeture(shareMaterial);
        }}
        onCsv={() => {
          setExporting(false);
          garderCeQuOnEnvoie();
          apresFermeture(shareCsv);
        }}
        onDxf={() => {
          setExporting(false);
          garderCeQuOnEnvoie();
          apresFermeture(shareDxf);
        }}
        onImage={() => {
          setExporting(false);
          garderCeQuOnEnvoie();
          apresFermeture(shareImage);
        }}
      />

      {/* ---------- Le tiroir des pièces ---------- */}
      {tiroir ? (
        <TiroirDesPieces
          bas={marges.bottom}
          contreUnMur={!!murDAppui}
          auPlan={pieceAuPlan}
          onPoser={(m) => poserLaPiece(m, murDAppui)}
          onSuivre={suivreLaPiece}
          onLacher={lacherLaPiece}
          onSurMesure={() => setAjoutPiece(true)}
          onFermer={() => {
            setTiroir(false);
            seuleSelection();
          }}
          onHauteur={setHTiroir}
        />
      ) : null}

      {/* ---------- Une pièce sur mesure ---------- */}
      <AddRoomSheet
        visible={ajoutPiece}
        accolee={!!murDAppui}
        surMesureDabord
        onClose={() => setAjoutPiece(false)}
        onChoose={(largeur, profondeur, nom) => {
          setAjoutPiece(false);
          poserLaPiece({ nom, largeur, profondeur }, murDAppui);
        }}
      />

      {/* ---------- Ce que le scan a trouvé : attend « Continuer avec ce plan » ---------- */}
      {/*
        LE BANDEAU DU RECALAGE.

        Un mode qui change ce que fait le doigt doit se DIRE, et offrir sa
        sortie au même endroit : sans lui, on glisserait le plan en croyant
        déplacer la vue, et l'étage partirait sans qu'on comprenne pourquoi.
      */}
      {recalage && (
        <RecalageBar
          haut={basTete + ECART_DOCK}
          texte={`Glissez ${abregerNiveau(
            niveauCourant,
          )} sur l’étage ${
            (niveauDeReference(niveaux, niveauCourant) ?? 0) < niveauCourant ? 'du dessous' : 'du dessus'
          }, puis finissez aux flèches`}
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
        onAjouter={(d, coffret) => useScanStore.getState().ajouterDepart(d, coffret)}
        onModifier={(id, champs) =>
          useScanStore.getState().modifierDepart(id, champs)
        }
        onRetirer={(id) => useScanStore.getState().retirerDepart(id)}
        onDecrire={(t) => useScanStore.getState().decrireTableau(t)}
        onVider={() => useScanStore.getState().viderLeTableau()}
        onConfirmerReleve={() => useScanStore.getState().confirmerLeReleve()}
        onRetirerRangee={(k) => useScanStore.getState().retirerLaRangee(k)}
        onDeplacer={(id, vers, coffret) => useScanStore.getState().deplacerDepart(id, vers, coffret)}
        onLargeur={(p) => useScanStore.getState().elargirLeTableau(p)}
        onAnnuler={() => useScanStore.getState().undo()}
        surLePlan={
          tableauDuPlan
            ? { piece: rooms.find((r) => r.id === placement.get(tableauDuPlan.id))?.name }
            : null
        }
        onPlacer={poserLeTableau}
        onVoir={tableauDuPlan ? () => voirAuMur(tableauDuPlan) : undefined}
        pieces={rooms.map((r, i) => r.name || `Pièce ${i + 1}`)}
        onVoirFini={() => setTableauFini(true)}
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
        onClose={() => {
          setChecking(false);
          setRepare(null);
        }}
        // La pastille compte les défauts du relevé : sa feuille ne montre qu'eux.
        issues={!elecCommencee && alertesDePlan > 0 ? constats.filter((i) => !i.key.startsWith('e')) : constats}
        rooms={rooms}
        // Le contrôle porte sur le niveau AFFICHÉ : il le dit, sans quoi
        // un « rien de bloquant » au rez-de-chaussée ferait livrer un
        // dossier dont l'étage compte cinq manques.
        niveau={niveauCourant}
        plusieursNiveaux={niveaux.length > 1}
        onGoToIssue={goToIssue}
        onFix={corrigerEtDire}
        fait={repare}
        onAnnuler={() => {
          useScanStore.getState().undo();
          setRepare(null);
        }}
        onToutPoser={
          modeElec && ceQuiDecideDeLaPose().some((x, k) => x !== poseAuBout.current[k])
            ? () => {
                setChecking(false);
                // La feuille s'en va d'abord : iOS n'ouvre ni alerte ni message par-dessus.
                ouvrirApres(poserNormes);
              }
            : undefined
        }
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
        actuel={modeleEnPlace}
        onClose={() => setChoixNature(false)}
        onChoisir={(modele) => {
          const id = natureAChanger.current;
          natureAChanger.current = null;
          if (!id) return;
          setModeleOuverture(id, modele);
          haptic('succes');
          direLaPlace(id, null, undefined, true);
        }}
      />
      <ChoixOuverture
        porteNeuve
        visible={choixPorte}
        actuel={porteAChanger?.modele ?? null}
        onClose={() => setChoixPorte(false)}
        onChoisir={(modele) => {
          if (!porteAChanger) return;
          const { id } = porteAChanger;
          const obtenue = useScanStore.getState().choisirLaPorte(id, modele);
          const f = ficheDe(modele);
          haptic('succes');
          // Ce qu'elle a dû changer se dit d'abord, avec ce qui marche ; un mur trop court, on ne rabote pas en silence.
          const st = useScanStore.getState();
          const elle = st.openings.find((x) => x.id === id);
          if (st.adaptee || (elle && conseilDeLaPorte(elle, st.walls, st.openings, st.rooms))) return direLaPlace(id, null, undefined, true);
          const courte = obtenue !== null && obtenue < f.largeur - 0.01;
          astuce(courte ? `${f.nomLong} en ${obtenue.toFixed(2).replace('.', ',')} m : pas plus de place sur ce mur.` : f.nomLong, {
            icone: 'ouvertures',
            famille: 'piece',
            action: {
              label: 'Changer',
              faire: () => {
                setPorteAChanger({ id, modele });
                setChoixPorte(true);
              },
            },
          });
        }}
      />
      <ChoixOuverture
        visible={choixOuverture}
        surUnBout={!!murAPercer.current?.ici}
        onClose={() => setChoixOuverture(false)}
        onChoisir={(modele) => {
          const mur = murAPercer.current;
          murAPercer.current = null;
          if (!mur) return;
          const st = useScanStore.getState();
          // D'un angle à l'autre, sauf dans un bout demandé exprès.
          const entier = mur.ici ? null : murEntier(walls, parts, mur.id, mur.vuDe);
          const plan = entier ? dUnSeulTenant({ walls: st.walls, rooms: st.rooms }, entier) : st;
          const cible = plan.walls.find((w) => w.id === mur.id);
          // La place qu'elle va prendre, et ce qu'on a à en dire : la même question que le magasin.
          const fiche: ReturnType<typeof ficheDe> | undefined = ficheDe(modele);
          const mot = cible && fiche ? motDeLaPlace(placeDeLaPose(cible, plan.walls, st.openings, fiche, { ici: mur.ici, aCote: true, rooms: plan.rooms }), fiche) : null;
          const id = mur.ici ? addOpening(mur.id, modele, mur.ici, true) : st.surLeMur(mur.id, mur.vuDe, (la) => la.addOpening(mur.id, modele, undefined, true));
          haptic(id ? 'succes' : 'leger');
          motDeLaNeuve.current = id ? mot : null;
          /*
            LA MENUISERIE NEUVE DEMANDE SES COTES — relevé du patron :
            « fais pareil pour les ouvertures ». Posée au milieu du mur aux
            cotes du catalogue, elle était presque toujours à reprendre ;
            on donne maintenant d'un coup ce qu'on a mesuré.
          */
          if (id) {
            /*
              ELLE EST CHOISIE, ET ELLE SEULE — le mur restait choisi sous elle :
              la carte montrait la fenêtre, la croix rouge emportait le mur
              entier (contrôle de compréhension du 30/12).
            */
            seuleSelection('ouverture');
            effacerRetour();
            setSelectedOpeningId(id);
            setCoteOuverture(id);
            ouvertureNeuve.current = id;
          } else {
            // Nulle part sur ce mur : on dit ce qu'il y a, et ce qu'il faut,
            // plutôt que d'empiler une ouverture sur une autre (agent testeur PLAN 2D).
            astuce(mot ?? 'Plus de place sur ce mur.', { icone: 'ouvertures' });
          }
        }}
      />
      <ActionSheet data={menu} onClose={() => setMenu(null)} />
      <OuvertureSheet
        neuve={ouvertureNeuve.current === coteOuverture}
        mot={ouvertureNeuve.current === coteOuverture ? motDeLaNeuve.current : null}
        openings={openings}
        ouverture={openings.find((x) => x.id === coteOuverture) ?? null}
        walls={walls}
        sol={(() => {
          const o = openings.find((x) => x.id === coteOuverture);
          return o ? murPorteurDe(o, walls).sol : 0;
        })()}
        onClose={() => {
          ouvertureNeuve.current = null;
          setCoteOuverture(null);
          setApercuMur(null);
        }}
        onGardee={(id) => direLaPlace(id, null, undefined, true)}
        onApercu={(saisie: SaisieOuverture | null) => {
          const o = openings.find((x) => x.id === coteOuverture);
          const cote = o && saisie ? ouvertureMesuree(o, walls, openings, saisie) : null;
          setApercuMur(
            cote
              ? { id: 'apercu-ouverture', wallId: '', bout: 'a', angle: 0, a: cote.a, b: cote.b }
              : null,
          );
        }}
        onAppliquer={(saisie: SaisieOuverture) => {
          const id = coteOuverture;
          setApercuMur(null);
          const o = openings.find((x) => x.id === id);
          if (!id || !o) return;
          const permis = ouvertureMesuree(o, walls, openings, saisie);
          useScanStore.getState().coterOuverture(id, saisie);
          haptic('succes');
          direLaPlace(
            id,
            permis &&
              (motDuMaximum(saisie.largeur, permis.largeurMax) ??
                (estRond(o) ? null : motDuMaximum(saisie.hauteur, permis.height, 'hauteur')) ??
                (permis.decalee ? 'Posée au plus près : le mur ou sa voisine l’arrête.' : null)),
          );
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
        walls={mursDeLaPose}
        onClose={() => {
          setMurNeuf(null);
          setApercuMur(null);
        }}
        onApercu={(saisie: SaisieMurNeuf | null) => {
          const seg = murNeuf && saisie ? murNeufCote(mursDeLaPose, murNeuf, saisie) : null;
          setApercuMur(
            seg && murNeuf ? { ...murNeuf, id: 'apercu-mur', a: seg.a, b: seg.b } : null,
          );
        }}
        onPoser={(saisie: SaisieMurNeuf) => {
          const pose = murNeuf;
          if (!pose) return;
          const seg = murNeufCote(mursDeLaPose, pose, saisie);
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
        // La photo reste ouverte dessous : iOS n'ouvre pas l'appareil photo
        // pendant qu'une fenêtre se referme. La nouvelle prend sa place.
        onAutre={async (wallId) => {
          const id = await ajouterUnePhoto(wallId);
          if (id) setPhotoVue(id);
        }}
        onDelete={(id) => {
          removePhoto(id);
          setPhotoVue(null);
        }}
      />

      {/* ---------- Catalogue de mobilier ---------- */}
      {/* ---------- Entrer dans la pièce ---------- */}
      {/* La pièce isolée en 3D, sinon celle qu'on vient de décorer, sinon l'entrée habituelle. */}
      <Exploration
        visible={explorant}
        pieceInitiale={pieceIsolee ?? decoree}
        versLaMaquette={vue === '3d' && passage !== 'attente'}
        soir={auSoir}
        onClose={() => {
          setExplorant(false);
          setAuSoir(false);
          setDecoree(null);
          // La 3D n'est pas encore là : on ressort sur le plan, pas dans son attente.
          if (passageRef.current === 'attente') basculerVue(false);
        }}
      />

      {/* ---------- Peindre les murs d'une pièce ---------- */}
      <PeintureSheet
        visible={peignant && !!targetRoom}
        titre={targetRoom?.name ? `Peindre : ${targetRoom.name}` : undefined}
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
        meubleInitial={meubleADecorer}
        onClose={() => {
          setDecorant(false);
          repriseDuDecor.current = false;
          setMeubleADecorer(null);
          setEclaireeDepuisDecorer(null);
          setLampesPosees(0);
          // Dit en sortant : la fenêtre l'aurait caché.
          if (interDehors.current) astuce(interDehors.current);
          interDehors.current = null;
        }}
        // La pièce qu'on vient de décorer : on rouvre pour comparer une autre teinte.
        pieceInitiale={eclaireeDepuisDecorer ?? pieceIsolee ?? selectedRoomId ?? decoree}
        dejaFaits={lampesPosees}
        onDecoree={setDecoree}
        onSoir={setAuSoir}
        reprise={repriseDuDecor.current}
        posee={poseeAuMur.current}
        chercherMur={auMur.chercher}
        onMur={peutPoserAuMur() ? (touche) => {
          repriseDuDecor.current = false;
          duDecor.current = true;
          setDecoree(touche.piece);
          const piece = toutesLesPieces.find((r) => r.id === touche.piece);
          if (piece) useScanStore.getState().allerAuNiveau(niveauDe(piece));
          setDecorant(false);
          if (vue === '2d') basculerVue();
          setMurTouche(touche);
        } : undefined}
        onEclairer={(id) => {
          setDecorant(false);
          repriseDuDecor.current = false;
          setDecoree(id);
          setEclaireeDepuisDecorer(id);
          setLampesPosees(0);
          // Les idées lisent l'étage affiché ; « Décorer » liste tout le logement.
          const piece = toutesLesPieces.find((r) => r.id === id);
          if (piece) useScanStore.getState().allerAuNiveau(niveauDe(piece));
          ouvrirApres(() => setEclairee(id));
        }}
        onIdees={(id) => {
          setDecorant(false);
          repriseDuDecor.current = false;
          setDecoree(id);
          setEclaireeDepuisDecorer(id);
          setLampesPosees(0);
          const piece = toutesLesPieces.find((r) => r.id === id);
          if (piece) useScanStore.getState().allerAuNiveau(niveauDe(piece));
          ouvrirApres(() => setIdeesDe({ piece: id, depuis: 'decorer' }));
        }}
        onMeubler={(id) => {
          setDecorant(false);
          // « Décorer » liste tout le logement ; le catalogue pose au niveau affiché.
          const piece = toutesLesPieces.find((r) => r.id === id);
          if (piece) useScanStore.getState().allerAuNiveau(niveauDe(piece));
          // Un meuble resté choisi donnerait sa famille au catalogue, à la place de la pièce.
          seuleSelection();
          ouvrirApres(() => ajouterUnMeuble(id));
        }}
      />

      {/* ---------- Éclairer une pièce, puis régler un luminaire ---------- */}
      <EclairageSheet
        roomId={eclairee}
        plan={planAEclairer}
        onClose={() => {
          setEclairee(null);
          if (eclaireeDepuisDecorer) ouvrirApres(rouvrirLeDecor);
          else if (eclaireeDepuisLesMeubles.current) ouvrirApres(() => setCatalogue(true));
          eclaireeDepuisLesMeubles.current = false;
        }}
        onPoser={(pose) => {
          useScanStore.getState().poserEclairage(pose);
          eclaireeDepuisLesMeubles.current = false;
          const dehors = modeElec && eclairee ? interrupteurAPoser(pose, eclairee, toutesLesPieces) : null;
          setEclairee(null);
          seuleSelection('plafond');
          haptic('succes');
          // Venu de « Décorer », on y revient : la pièce, éclairée, et son « Annuler ».
          if (eclaireeDepuisDecorer) {
            setLampesPosees(1);
            interDehors.current = dehors;
            ouvrirApres(rouvrirLeDecor);
            return;
          }
          // Un seul « Annuler » : en Édition, la flèche est déjà sous le doigt.
          astuce(dehors ? `Éclairage posé. ${dehors}` : 'Éclairage posé.', editMode ? undefined : { action: { label: 'Annuler', faire: () => useScanStore.getState().undo() } });
        }}
      />
      {/* ---------- Meubler toute une pièce d'un coup ---------- */}
      <IdeesMeublesSheet
        roomId={ideesDe?.piece ?? null}
        plan={planAMeubler}
        pieces={ideesDe?.pieces}
        onPiece={(piece) => setIdeesDe((d) => d && { ...d, piece })}
        onClose={() => {
          const d = ideesDe;
          setIdeesDe(null);
          ideesLaissees.current = d?.piece ?? null;
          if (d) ouvrirApres(() => (d.depuis === 'decorer' ? rouvrirLeDecor() : setCatalogue(true)));
        }}
        onUnParUn={() => {
          const d = ideesDe;
          setIdeesDe(null);
          if (!d) return;
          seuleSelection();
          ouvrirApres(() => ajouterUnMeuble(d.piece));
        }}
        onPoser={(pose) => {
          useScanStore.getState().poserMeubles(pose);
          ideesLaissees.current = null;
          const d = ideesDe;
          setIdeesDe(null);
          seuleSelection();
          haptic('succes');
          // Venu de « Décorer », on y revient : la pièce meublée, et son « Annuler ».
          if (d?.depuis === 'decorer') {
            setLampesPosees(1);
            ouvrirApres(rouvrirLeDecor);
            return;
          }
          astuce('Meubles posés.', editMode ? undefined : { action: { label: 'Annuler', faire: () => useScanStore.getState().undo() } });
        }}
      />
      <LuminaireDuPlan id={aRegler?.id ?? null} ligne={aRegler?.ligne} onClose={() => setARegler(null)} />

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
              { cle: 'piece', nom: 'Comme la pièce', hex: hexDePeinture(piece?.peinture) ?? MUR_RELEVE.hex },
              ...PEINTURES,
            ]}
            defaut="piece"
            choisie={murAPeindre ? piece?.accents?.[murAPeindre.wallId] ?? null : null}
            onChoisir={(cle) => {
              if (murAPeindre) {
                useScanStore.getState().setMursAccent(murAPeindre.roomId, murAPeindre.ids, cle);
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
        const nom = meuble ? nomEnPile(meuble).toLowerCase() : 'le meuble';
        return (
          <PeintureSheet
            visible={!!meuble}
            nomPiece={nom}
            titre={`Couleur : ${nom}`}
            aide="La teinte habille le meuble en 3D. Elle ne change rien au relevé."
            nuancier={meuble ? teintesDuMeuble(meuble, useScanStore.getState().showTextures) : TEINTES_MEUBLES}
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
          return o ? `Remplacer « ${nomEnPile(o)} » par` : undefined;
        })()}
        familleConseillee={familleAuCatalogue}
        plaqueEnTete={plaqueEnTete}
        onLampes={remplacant || !parts.some((p) => p.surface) ? undefined : (modeles) => {
          const { elle, grandes } = piecesAIdees();
          setCatalogue(false);
          setQuete('');
          // Sans pièce choisie : la plus grande encore sans lampe.
          const eclaire = (id: string) => lampesDeLaPiece(planAEclairer, id) > 0;
          const piece = elle ?? grandes.find((r) => !eclaire(r.id)) ?? grandes[0];
          const pose = poseDUneLampe(planAEclairer, piece.id, modeles);
          const neuve = pose && (pose.ceiling[0] ?? pose.fixtures.find((f) => f.kind === 'applique'));
          if (!pose || !neuve) {
            // Aucune place pour elle seule (sous une pente, un mur plein de baies) : les idées savent faire avec.
            eclaireeDepuisLesMeubles.current = true;
            ouvrirApres(() => setEclairee(piece.id));
            return;
          }
          useScanStore.getState().poserEclairage(pose);
          setShowCeiling(true);
          seuleSelection('plafond');
          setSelRow(null);
          setSelCeiling(neuve.id);
          haptic('succes');
          // UNE lampe, posée ; la feuille de ses modèles s'ouvre pour choisir la bonne.
          ouvrirApres(() => setARegler({ id: neuve.id, ligne: false }));
          const texte = grandes.length > 1 && piece.name ? `Lampe posée : ${piece.name}` : 'Lampe posée';
          astuce(texte, { icone: 'plafond', famille: 'historique', action: { label: 'Annuler', faire: () => useScanStore.getState().undo() } });
        }}
        onIdees={remplacant || !parts.some((p) => p.surface) ? undefined : () => {
          const { elle, grandes } = piecesAIdees();
          setCatalogue(false);
          // Sans pièce choisie, la feuille les propose toutes, la plus grande d'abord.
          const piece = elle?.id ?? pieceDesIdees(planAEclairer, grandes.map((r) => r.id), ideesLaissees.current);
          ouvrirApres(() => setIdeesDe({ piece, depuis: 'meubler', pieces: elle ? undefined : grandes.map((r) => ({ id: r.id, name: r.name })) }));
        }}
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
          if (!surLaMaquette) placeObject(item);
          // Posé où l'app le mettrait, puis réglé face à son mur. Le reste va au sol, sur le plan.
          else if (seFixeAuMur(item.key)) {
            placeObject(item);
            const neuf = useScanStore.getState().objects.at(-1);
            // Face au mur, on voit où il est : le mot « posée : Séjour » le cacherait.
            if (neuf?.modele === item.key && auMur.entrerPar(neuf.id, true)) useAstuce.getState().retirer('historique');
          } else {
            setCatalogue(false);
            surLePlan(() => placeObject(item));
          }
        }}
        /* Maintenue, la tuile se tire jusque sur le plan : le catalogue
           s'efface, le meuble suit le doigt, et il atterrit où on le lâche. */
        // On remplace : la tuile se touche, elle ne se tire pas sur le plan.
        enMaquette={surLaMaquette}
        onGlisser={remplacant || surLaMaquette ? undefined : suivreLeMeuble}
        onLacher={remplacant || surLaMaquette ? undefined : lacherLeMeuble}
        poseValide={poseValide}
      />

      {/* ---------- Électricité : catalogue, puis le mur vu de face ---------- */}
      <ElecSheet
        visible={elecOpen}
        vue={elecView}
        wallId={elecWallId}
        vuDe={elecVuDe}
        partie={elecPartie}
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
        onChangerDeMur={(id) => {
          setElecWallId(id);
          setElecPartie(false);
        }}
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
