import { NOM_EXEMPLE, appartementExemple, type PlanPret } from '../data/exemple';
import { CLES_DES_LOGEMENTS, logementPret, nomDuLogement, type CleDeLogement } from '../data/logements';
import { aDeuxVantaux, bat, champsDuModele, estRond, ficheDe, glisse as coulisse, modeleDe, placeDuPanneau, type CleModele } from '../geometry/modelesOuvertures';
import { avecLesFermetures, type Fermeture } from '../geometry/fermetures';
import { battantsDesPortes, meublesQuiBloquent, seuilDeLaBaie, zonesDesBattants } from '../geometry/passage';
import { coinsDuMeuble, type Mesure } from '../geometry/regle';
import { photosDesMurs } from '../geometry/photosAuto';
import {
  angleDEquerre,
  baiesRetouchees,
  correctionsTenues,
  memeBattant,
  coffresEcartes,
  coffresRendus,
  meublesRetouches,
  mursDeplaces,
  mursRetires,
  mursRetouches,
  sansBruts,
  sousLesRetouches,
  suiteDuMurCorrige,
  coinsDuPlan,
  memeBaie,
  memeTrait,
  prisesTenues,
  sansPointsDroits,
  dejaAuPlan,
  type Bruts,
  pieceRescannee,
  versLeBrut as versLeBrutDe,
  versLePlan,
  type PieceEcartee,
  type Cale,
  type PlanRendu,
} from '../geometry/retouches';
import { trajetDe } from '../geometry/traversee';
import { create } from 'zustand';
import { taillesPlusPetites } from '../geometry/taillesPlusPetites';
import { rangerSansSuperposer } from '../geometry/sansSuperposer';
import { creuxDuMur, entames, pleinsA } from '../geometry/murPlein';
import { ecarterDuCaisson, phraseDuCaisson } from '../geometry/ecarterDuCaisson';
import { emporterLesPrises, liensApres, type LienAuto } from '../geometry/auto';
import { aHauteurDuPlateau, auPointSurUnMeuble, copieDUnObjetPose, copiesDeCeQuIlPorte, emporterCeQuiEstPose, microOndesReleve, porteurDe, posesSur, sePose, seFixeAussi, suivreSonMeuble, surLeMeubleQuiLAttend, tombes, toutCeQuIlPorte } from '../geometry/posesSurMeubles';
import { HEIGHT_RULES, estCuisine, fixturePlacement, heightRuleAt, roomInputsOf, roomUse, worktopsOnWall } from '../geometry/nfc15100';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { noterCoteRetapee } from '../diagnostic/cotesRetapees';
import { pasDeGeste } from './geste';
import { catalogueDesPlans, deposerPlan, reprendrePlan, type Identite, retirerPlan } from '../net/coffrePlans';
import { enRangeesDe, implanter, rattacher, sansLaRangee, type DepartExistant, type TableauExistant } from '../geometry/existant';
import { rendreLesReperes, reperesLus, type Reperes } from '../geometry/reperes';
import { reperesDuPlan } from '../geometry/tableauFini';
import { plafondDeLaPiece, solReleveDe, type PlafondDeLaPiece } from '../geometry/fichePiece';
import {
  CAISSON_PROFONDEUR,
  CAISSON_RETOMBEE,
  caissonsDuVolume,
  coteDeLaPiece,
  empriseDuCaisson,
  estUnCaisson,
  NOM_COFFRE,
  objetCaisson,
} from '../geometry/caisson';
import { baiesSousUnVolume, mursAuPlafond, volumesPoses } from '../geometry/hautDesMurs';

export type { TableauExistant };
import {
  cleanModelFiles,
  deletePhotoFiles,
  reposerDuCoffre,
  type IssueRepose,
} from '../ui/photos';
import { jourEnLettres, nomDonneParLApp, nomEnClair } from '../ui/nomDuPlan';
import { bornerCalage, CALAGE_NEUTRE, type Calage } from '../ui/calage';
import { ACCENT_DEFAUT, estUnAccent } from '../ui/accents';
import { ICONE_DEFAUT, estUneIcone, poserIcone } from '../ui/icone';
import type { RaisonInterruption } from '../ui/interruption';
import { ontChange, pieceReglee, taillesDe, uneTropEtroite, type Tailles } from '../geometry/taillesDesPieces';
import { astuce, useAstuce } from '../ui/astuce';
import { motDesEcartes } from '../ui/motDeLaPiece';
import { ECART_A_COTE, motPieceACote } from '../ui/pieceACote';
import { effacerLaCopie, garderLaCopie, prendreLaCopie } from '../native/copieDeSecours';
import { alerte } from '../ui/alerte';
import { CLE_MONTES, CLE_REPRISE, identiteDuCompte, useAccountStore } from './accountStore';
import {
  CEILINGS,
  insetOnRing,
  type CeilingFixture,
  type CeilingKind,
  type SpotAxis,
} from '../geometry/ceiling';
import type { Luminaire } from '../geometry/luminaires';
import { accorderALaPiece, avecLAmbiance, poseeParLApp, sans } from '../geometry/ambiances';
import { numeroDeCopie } from '../geometry/origineDesLampes';
import { sansDoublon } from '../geometry/doublons';
import { marqueNeuve, numeroNeuf } from '../geometry/numeroNeuf';
import { avecLaPose, type PoseDEclairage } from '../geometry/pieceAEclairer';
import { avecCesMeubles, type PoseDeMeubles } from '../geometry/pieceAVivre';
import { sansCesLampes } from '../geometry/lampes';
import type {
  FloorData,
  JugementDePhoto,
  ObjectData,
  RetourDuMur,
  ScanResult,
  ScanUpdate,
  SurfaceData,
} from 'react-native-room-scan';
import {
  ECLAT,
  DEFAULT_ROOM_ID,
  detectRooms,
  massifsTechniques,
  mergeColinear,
  sansEclats,
  baiesVitrees,
  portesVuesOuvertes,
  baiesHorsDesAngles,
  lesPortesDeGarage,
  porteDeGarage,
  LARGEUR_DE_BAIE,
  solDesMurs,
  pointOnSeg,
  murDeLOuverture,
  pushOutOfObjects,
  separerMeubles,
  glisseDessous,
  meublesQuiSeChevauchent,
  toFootprint,
  castToWall,
  pushOutOfWalls,
  nearestOnRing,
  snapSideToWalls,
  hauteurDeLaPiece,
  roomOf,
  empriseAuPlan,
  piecesSansNom,
  roomParts,
  coupeDePiece,
  type SaisieCoupe,
  type SaisieOuverture,
  WALL_T,
  planFrameAngle,
  marquerLesFacesVues,
  reprojectOpenings,
  segLength,
  snapAngle,
  snapToNeighbours,
  soudureAuBout,
  splitAtJunctions,
  toSegment,
  wallQuadsOf,
  weldCorners,
  facadesDePlacard,
  souderLesMurs,
  estDessine,
  longueurCotee,
  bornesAuNu,
  repereDePiece,
  coteDeLaFace,
  demiFacesDe,
  epaisseurDe,
  estGardeCorps,
  faceDuCote,
  facesDesMurs,
  tenirLesFaces,
  NIVEAU_RDC,
  niveauDe,
  niveauxPresents,
  niveauDeReference,
  recollerApresRetrait,
  soucheDuMur,
  souderLesRecouvrements,
  contourAuNu,
  filtrerAuNiveau,
  partRecouverte,
  estRecouvert,
  murPorteurDe,
  recadrerAuCadre,
  type RoomPart,
  reporterOuverture,
  deplacerNiveau,
  pivoterNiveau,
  pivoterPoint,
  centreDuNiveau,
  COFFRE_H,
  type TrouDeReleve,
  type Pt,
  type ReglageDOuverture,
  type WallSeg,
  wallQuads,
} from '../geometry/floorplan';
import { peserLaBaie } from '../geometry/baieOuPorte';
import { coulissantesDoubles } from '../geometry/grandesPortes';
import { poserParEtapes, tracerLesRetours, type RetoursPoses } from '../geometry/retoursPoses';
import type { ParEtapes } from '../geometry/parEtapes';
import { avecCoffresDuLidar, COFFRES_LUS, repondreAuCoffre } from '../geometry/coffreLidar';
import { rangerLaCuisine } from '../geometry/cuisineRelevee';
import { solRepare } from '../geometry/solRepare';
import { redevenirLisible, remettreLesMurs } from '../geometry/planRepare';
import { deciderLesMeubles } from '../geometry/piecesDeVie';
import { rangerLaSalleDEau, rangerLeReleve } from '../geometry/salleDeBainsRelevee';
import { avecLesBordsDuLidar, portesDoubles, releveSoude, sansMeublesEnDouble } from '../geometry/logique';
import type { MurDouteux } from '../geometry/murDouteux';
import { reunirLesCanapesDAngle } from '../geometry/canapeAngle';
import {
  accrocherAuMur,
  PRES_DU_MUR,
  adosserAuMurProche,
  alignerLesMeubles,
  axeDeLaPiece,
  calerDansLaNiche,
  calerLesMeubles,
  capSurLesMurs,
  contreLeMurLePlusProche,
  estDeLaCuisine,
  placeDosAuMur,
  placeLibreAuMur,
  sAdosse,
  seGenent,
  type AccrocheAuMur,
} from '../geometry/niche';
import { meublesVus, type MeubleVu, type MeublesConnus } from '../geometry/meublesDesScans';
import { contours as contoursDe, dernierScan, partage, perdues, reunionSure, type DitDeLaReunion, type IssueDuRaccord, type Pourquoi } from '../geometry/reunionSure';
import { cleDuPlanOuvert, usePannes } from '../ui/journalPannes';
import { articleDe, auMurOuRien, juger, jugerSurPlace, neTientPas, placeQuiReste, placer as placerMeuble, poseDe, seCherche, type MeublePose, type PieceAMeubler } from '../geometry/poseMeubles';
import { checkPlan } from '../geometry/diagnostics';
import { aCote, dEquerreSurSonMur, PORTE_FENETRE_MIN, eclatsDe, estLibre, mordUneBaie, mursDoubles, placeALaCloison, rectangleLibre, type Boite } from '../geometry/placeDePiece';
import { mursDroits } from '../geometry/mursDroits';
import { baiesDeLaPiece, estUneEntree, estUnPlacard, FACADE_MIN, sePasse, porteALaLargeur, passagePar, portesDuPlacard, rangePar } from '../geometry/baiesDeLaPiece';
import { meublePose, pieceAMeubler } from '../geometry/pieceAMeubler';
import { carnetDesMenuiseries } from '../geometry/menuiseries';
import { dansLeBati } from '../geometry/poche';
import { meublesQuiSuivent, pointQuiSuit } from '../geometry/redressement';
import {
  coinsDesEcrases,
  SUR_LE_MUR,
  baiesQuiTiennent,
  horsDuMur,
  bordsSansConfondus,
  fondreLesRecouvrements,
  mursConfondus,
  ouverturesAuMur,
  perceeDans,
  peutApprocher,
} from '../geometry/apresLeGeste';
import {
  cibleDAlignement,
  cibleDeRepartition,
  estVerrouille,
  type AxeDeRepartition,
  type ModeDAlignement,
} from '../geometry/alignement';
import { SUR_MESURE, catalogTransform, seFixeAuMur, type CatalogItem, catalogItem, familleDeLaPiece, familleDuMeuble } from '../geometry/catalogue';
import { appliquerLeReglage, aUneCredence, bornesDeLargeur, laTeinteCouvre, sansLesChoix, teteQuiReste } from '../geometry/reglagesDuMeuble';
import { avecPrecision, precision } from '../geometry/precisions';
import { A_DIRE, aHabiller, aLaTailleDuBain, autourDuLit, bainDe, bainQuiAttend, compagnonsAvec, copierLesCompagnons, credenceQuiManque, emmenerLesCompagnons, enFace, MAL_MIS, poserSurSonBain, saCredence, sesCompagnons, sonBain, suitUnBain, suivreSonBain, tenirASonBain, type LieuDuBain } from '../geometry/compagnons';
import {
  COMMANDES_MURALES,
  FIXTURES,
  placeRepetee,
  faceX,
  fromFaceX,
  snapToMasonry,
  interiorSide,
  pieceDuCote,
  newFixture,
  reprojectAnchors,
  reprojectFixtures,
  overlaps,
  seCommande,
  wallFace,
  type Fixture,
  type FixtureKind,
} from '../geometry/electrical';
import { equilibrerLaScene, pointInPolygon, solDeLaPiece } from '../geometry/appearance';
import { poserLibre } from '../geometry/poser';
import { cotesEntreVoisins } from '../geometry/cederLaPlace';
import { commeCeluiDuDessous, hauteurEntreVoisins, voisinsQuiArretent } from '../geometry/empiles';
import { BAIES_A_L_ETROIT, murArrete, balconQuiCede, motDesBaiesPoussees, direLaChute, direLeMalMis, direLesPartis, direLaTaille, direLaCopieAilleurs, direPlusCourte, direQueCestPlein, direSansEux, direSurQuoiIlDepasse, longueurInchangee, tailleInchangee, videQuiReste, murEnDeux, plusDePlaceDansLaPiece, tropGrandPourLaPiece, voisineQuiCede, porteQuiPasse, MUR_RESTE, type MeublesDuRetour } from './libelleDuGeste';
import { aCoteDeLaBaie, murDeLObjet } from '../geometry/poserAuMur';
import { avecSesChaises, deplacementDuBloc, emmenerLesChaises, placeDeLaCopie, sansLesChaises, tableeDe, type Tablee } from '../geometry/tablee';
import { arreteParLesMurs, meublesEnPlace, mordLesMurs, sortisDesMurs } from '../geometry/meublesEnPlace';
import { mursAvecLesMeubles } from '../geometry/murEtMeuble';
import { orienterLesSieges } from '../geometry/sieges';
import { CAISSON_MIN, conseilDeLaPorte, DEHORS, unePorteRangee, motDuRangement, piecesOuvertes, rangerLaPorte, elargie, hauteurMaxDe, largeurMaxDe, ouvertureMesuree, motDuDeplacement, PASSAGE_MIN, copieDOuverture, pieceDuMur, placeDeLaPose, placeDeLOuverture, placeDuDeplacement } from '../geometry/placeDesOuvertures';
import { accrocher, piecesAPlacer, rattraper, tenirPourPlacees } from '../geometry/accroche';
import { peutSEcarter, suivreLesMursBouges } from '../geometry/suivreLeMur';
import { espacerLesBaies } from '../geometry/espacerLesBaies';
import { avancerLaLigne, ceQuiSeDefait, DEUX_MURS, seDefait } from '../geometry/longueurSure';
import { accoleesAuMur, dUnSeulTenant, enMorceaux, ligneDuMur, longueurDuMur, murEntier, recouper, type MurEntier } from '../geometry/murEntier';
import { coteQuiSeTire, courseDuBord, rectangleDe, retaillerUnBord, seChevauchent, type Axe } from '../geometry/retailler';
import { devinerLesNatures, type NatureMur } from '../geometry/natureMurs';
import { voletsPossibles, type GenreDeVolet } from '../geometry/volets';
import { bordsDuBalcon, ceQuiNeTientPlus, estUnBalcon } from '../geometry/gardecorps';
import { baiesNeuves, memePieceScannee, meublesNeufs } from '../geometry/memePieceScannee';
import { fauxPlafondsGardes, hauteurPropre, meublesSousLePlafond, mursSousLePlafond, rangerSousLePlafond } from '../geometry/sousLePlafond';
import { ceQuiManque, coinsSurLesMurs, estACote, repasseSurLui } from '../geometry/surLeMur';
import { aireSignee, contourCroise, JONCTION_DEPART_M, type Accroche } from '../geometry/traceMurs';
import type { SurfaceTexture } from 'react-native-room-scan';
import { mettreDeCote, reprendreDeCote, tenirDesPassages, trierDeCote } from '../native/passagesDeCote';
import {
  deduceRoomKind, deduireLaPiece,
  roomKindLabel,
  type RoomKind,
} from '../geometry/furniture';

export type Screen =
  | 'home'
  | 'scan'
  | 'result'
  | 'library'
  | 'export'
  | 'camera'
  | 'profil'
  | 'notifications'
  | 'confidentialite'
  /*
    LE DIAGNOSTIC D'UN PLAN — une page, pas une feuille : une liste de
    problèmes, une liste à cocher et un champ de texte doivent défiler.
  */
  | 'diagnostic';

/**
 * Une pièce du scan. La géométrie reste À PLAT dans `walls`/`openings`/
 * `objects` — chaque élément porte son `roomId` — parce que tout le rendu
 * (plan, 3D, PDF) travaille sur des listes de murs. Ici on ne garde que ce
 * qui est propre à la pièce : son nom et le relevé de son sol.
 */
export interface RoomEntry {
  /**
   * ELLE VIENT D'ETRE POSEE ET N'EST PAS ENCORE ARRETEE.
   *
   * Releve du patron : « on doit faire une piece basique modifiable comme un
   * meuble sur ses cotes, EN POINTILLES ». Le pointille dit ce qu'aucun mot
   * ne dirait aussi vite : ceci n'est pas encore un mur, c'est une intention
   * qu'on est en train de regler.
   *
   * Absent partout ailleurs : une piece scannee ou rouverte est arretee par
   * definition.
   */
  neuve?: boolean;
  /**
   * POSÉE À CÔTÉ DU PLAN, ELLE ATTEND SA PLACE (voir `piecesAPlacer`). S'en va
   * dès qu'elle s'accroche, ou par la croix du message : « c'est sa place ».
   * Absent des plans d'avant : on ne leur demande rien.
   */
  aPlacer?: true;
  /**
   * LA PORTE ET LA FENÊTRE QU'ELLE A REÇUES EN S'ACCROCHANT (choix 50), telles
   * que l'app les a mises. Vide : posée à côté, elle les attend encore. La pièce
   * glissée ailleurs ou retaillée, elles se replacent, avec le modèle, la teinte
   * et la largeur qu'on leur a donnés ; celle dont on a réglé la place ou le sens
   * (`regles`) est à la personne, et reste où elle est.
   */
  baiesPosees?: { id: string; etat?: string }[];
  id: string;
  /** Nom affiché sur le plan ; vide = pièce non nommée. */
  name: string;
  /**
   * Murs qui bordent la pièce. C'est la pièce qui liste ses murs, et non
   * l'inverse : un refend borde deux pièces, il figure dans les deux listes.
   * Absent sur les scans d'avant la détection automatique.
   */
  wallIds?: string[];
  /** Type déduit du mobilier (`kitchen`, `bedroom`…), si déduction il y a. */
  kind?: RoomKind;
  /** Couleurs du sol relevées au scan. */
  floor?: FloorData | null;
  /**
   * LA PEINTURE CHOISIE POUR SES MURS — une clé de `ui/peintures`.
   *
   * Absent = le mur reste tel que le relevé l'a vu, ou au blanc du dessin.
   * On garde la CLÉ et non la teinte : une palette qui s'ajuste d'une
   * version à l'autre repeint alors les dossiers déjà faits, au lieu de les
   * laisser avec un hexadécimal orphelin dont plus personne ne sait le nom.
   */
  peinture?: string;
  /**
   * LE SOL CHOISI — une clé de `ui/habillage` (`SOLS`). Absent : la
   * maquette le devine d'après le nom de la pièce (parquet, carrelage).
   */
  sol?: string;
  /**
   * LA TEINTE LIBRE DU SOL — `#RRGGBB`, choisie au sélecteur RGB de Décorer.
   * Elle repeint le sol SANS changer sa matière (`sol`, ou celle que le nom
   * de la pièce suggère) : un parquet reste un parquet. Choisir un sol du
   * nuancier la retire — il porte sa propre teinte.
   */
  solTeinte?: string;
  /** L'AMBIANCE CHOISIE — une clé d'`AMBIANCES` : ce qu'on ajoute ensuite en prend les teintes. */
  ambiance?: string;
  /**
   * LES MURS D'ACCENT — identifiant de mur → clé de peinture. Seule la face
   * qui regarde CETTE pièce prend la teinte : le mur d'accent du séjour ne
   * déborde pas dans la chambre voisine.
   */
  accents?: Record<string, string>;
  /**
   * L'ÉTAGE de la pièce. Absent = rez-de-chaussée, comme pour les murs.
   * Ne pas confondre avec `floor`, qui est la couleur du SOL.
   */
  niveau?: number;
  /**
   * UN RECOIN QU'ON A DIT ÊTRE UNE PIÈCE — revue « Karim » : un placard
   * fermé, sans porte et sous 1,2 m², se lisait comme une gaine technique —
   * poché en noir, hors des surfaces. « C'est un placard » le déclare : il
   * reste une pièce à chaque redétection.
   */
  declaree?: boolean;
  /**
   * SA HAUTEUR SOUS PLAFOND À ELLE (m) — un faux plafond qui ne touche pas
   * aux murs partagés avec ses voisines. Voir `hauteurDeLaPiece`.
   */
  hauteur?: number;
  /** La hauteur que la personne a tapée pour elle seule : « Tout le logement » ne la relève pas sans le dire (voir `fauxPlafondsGardes`). */
  plafondChoisi?: number;
  /**
   * CE QUE LE SCAN A MESURÉ DE LA PIÈCE, au-delà de ses murs : son plafond
   * relevé au LiDAR (hauteurs, rampant, surface habitable) et la surface de
   * son sol selon RoomPlan. Absent sur un relevé d'avant, ou dessiné.
   */
  releve?: { plafond?: PlafondDeLaPiece | null; surfaceSol?: number | null };
}

/**
 * LE RELEVÉ D'UNE PIÈCE, TIRÉ DU SCAN — le plafond dans son contour, le sol
 * que RoomPlan y a mesuré. `undefined` quand le scan n'en dit rien.
 */
/** Les meubles du relevé, au même endroit que ses murs une fois posés : ils disent ce qu'est une pièce. */
const meublesEn = (objets: readonly ObjectData[], placer: (p: Pt) => Pt): ObjectData[] =>
  objets.map((o) => {
    const p = placer({ x: o.transform[12], z: o.transform[14] });
    const transform = [...o.transform];
    transform[12] = p.x;
    transform[14] = p.z;
    return { ...o, transform };
  });

/**
 * La surface des pièces que ces murs referment : de quoi refuser un retour qui en
 * casserait une. Une fois par retour essayé : une seule soudure, sans filet.
 */
const piecesDesMurs = (murs: WallSeg[]): number[] => detectRooms(souderLesMurs(murs)).map((p) => p.area);

/** Les surfaces du relevé, en traits du plan : les coffres et les bords du LiDAR, les façades de placard. */
const segmentsDuReleve = (r: ScanResult, surfaces: readonly SurfaceData[], objets: readonly ObjectData[]) => {
  const pieces = new Map((r.rooms ?? []).flatMap((x, i) => (x.surfaces ?? []).map((s): [string, number] => [s.id, i])));
  // Un mur arrêté sous un coffre, ou derrière des rideaux, monte jusqu'au plafond (voir `hautDesMurs`).
  const segments = mursAuPlafond(surfaces.map((s) => toSegment(s)), r, pieces);
  const couvertes = baiesSousUnVolume(segments, r.hautsDesMurs, surfaces.map((s) => toSegment(s)));
  const sans = <T,>(x: Record<string, T> | undefined) =>
    x && couvertes.size > 0 ? Object.fromEntries(Object.entries(x).filter(([id]) => !couvertes.has(id))) : x;
  // Le volume du mur remplace son coffre à elle ; qu'il y en ait un reste un indice de baie vitrée (`baieOuPorte`).
  // Et la baie s'arrête sous lui : RoomPlan la mène parfois jusque derrière.
  const marques = couvertes.size === 0 ? segments : segments.map((s) => {
    const bas = couvertes.get(s.id);
    if (bas === undefined) return s;
    const [pied, haut] = [s.yCenter - s.height / 2, Math.min(s.yCenter + s.height / 2, bas)];
    return { ...s, hautVu: 'coffre' as const, ...(haut - pied > 0.3 ? { height: haut - pied, yCenter: (haut + pied) / 2 } : {}) };
  });
  // Le flanc d'une armoire n'est pas un mur ; le trou qu'elle cache se ferme (voir `murEtMeuble`).
  const justes = mursAvecLesMeubles(marques, objets, r, new Map(surfaces.filter((s) => s.transform).map((s) => [s.id, s.transform![13] + s.height / 2])));
  return facadesDePlacard(avecLesBordsDuLidar(avecCoffresDuLidar(justes, sans(r.dessus), sans(r.hauts)), r.dessus, r.tableaux), objets);
};

/**
 * LES RETOURS LUS, POSÉS À BLANC : combien tiendraient au plan, et pourquoi les
 * autres non. Rien ne s'écrit au magasin.
 */
export function* retoursABlanc(r: ScanResult, lus: readonly RetourDuMur[]): ParEtapes<Pick<RetoursPoses, 'poses' | 'ecartes'>> {
  const pieces = r.rooms?.length ? r.rooms : [r];
  const { segments } = segmentsDuReleve(r, pieces.flatMap((x) => x.surfaces ?? []), pieces.flatMap((x) => x.objects ?? []));
  yield;
  const { poses, ecartes } = yield* poserParEtapes(segments, lus, piecesDesMurs);
  return { poses, ecartes };
}

/** Les portes qui mènent à une pièce non relevée (voir `geometry/traversee`), celles où le LiDAR hésite (`geometry/baieOuPorte`). */
function marquerLesPortes<O extends WallSeg>(openings: O[], r: ScanResult): O[] {
  const [ids, vitres] = [new Set(r.portesVersNonReleve ?? []), new Set(r.vitres ?? [])];
  if (ids.size + vitres.size === 0) return openings;
  return openings.map((o) =>
    ids.has(o.id) || vitres.has(o.id)
      ? { ...o, ...(ids.has(o.id) && { versNonReleve: true }), ...(vitres.has(o.id) && { vitreAuLidar: true }) }
      : o,
  );
}

function releveDeLaPiece(
  r: ScanResult,
  contour: { x: number; z: number }[],
  aire: number,
  /** Les murs de la pièce, dans le repère du scan : ses jambettes (voir `plafondDeLaPiece`). */
  murs: readonly { a: Pt; b: Pt; height: number }[] = [],
  /** Les caissons trouvés dans la pièce, dans le repère du scan : pas son plafond. */
  caissons: readonly Pt[][] = [],
): RoomEntry['releve'] | undefined {
  const plafond = plafondDeLaPiece(r.maillage?.volume, contour, aire, murs, caissons);
  const surfaceSol = solReleveDe(r.sols, contour, murs);
  return plafond || surfaceSol ? { plafond, surfaceSol } : undefined;
}

/**
 * LES CAISSONS SOUS PLAFOND DU RELEVÉ — lus pièce par pièce dans la carte du
 * plafond (voir `geometry/caisson`), posés comme meubles du plan, collés au
 * plafond. Leurs emprises, dans le repère du scan, écartent leurs carreaux du
 * plafond de la pièce (`releveDeLaPiece`).
 *
 * `existants` : les caissons déjà au plan (un relevé qu'on complète) — un
 * caisson retrouvé là où il y en a déjà un ne se pose pas deux fois.
 * `ecartes` : la place de ceux qu'on a retirés ou retouchés. Ce qui est retiré ne
 * revient pas, même remesuré un peu plus long.
 */
function caissonsDuScan(
  r: ScanResult,
  pieces: { roomId: string; outline: Pt[]; murs: WallSeg[] }[],
  versLeBrut: (p: Pt) => Pt,
  sol: number,
  marque: string,
  existants: ObjectData[] = [],
  ecartes: Pt[][] = [],
): { objets: ObjectData[]; emprises: Map<string, Pt[][]> } {
  const objets: ObjectData[] = [];
  const emprises = new Map<string, Pt[][]>();
  const deja = existants.filter(estUnCaisson).map(empriseDuCaisson);
  const poser = (o: ObjectData, roomId: string | undefined, allume: boolean) => {
    const [ici, lui] = [{ x: o.transform[12], z: o.transform[14] }, empriseDuCaisson(o)];
    if (deja.some((e) => pointInPolygon(ici, e))) return;
    const retouche = ecartes.some((e) => pointInPolygon(ici, e) || pointInPolygon({ x: (e[0].x + e[2].x) / 2, z: (e[0].z + e[2].z) / 2 }, lui));
    // Éteint, rien ne se pose ; ses carreaux, eux, ne passent toujours pas pour un plafond bas.
    if (allume && !retouche) objets.push(o);
    deja.push(empriseDuCaisson(o));
    if (roomId) emprises.set(roomId, [...(emprises.get(roomId) ?? []), empriseDuCaisson(o).map(versLeBrut)]);
  };
  /*
    MESURÉS DANS LA PROFONDEUR D'ABORD, au centimètre et sans maillage : le coffre
    du patron, d'un angle à l'autre, n'avait ni l'un ni l'autre lecteur. Une pièce
    restée ouverte n'a pas de contour : le volume tient à son mur, pas à elle.
  */
  const murs = [...new Map(pieces.flatMap((p) => p.murs).map((w): [string, WallSeg] => [w.id, w])).values()];
  volumesPoses(r.hautsDesMurs, murs, versLeBrut, sol).forEach((v, k) => {
    const o: ObjectData = { ...objetCaisson(v.mur, v, sol, `caisson-${marque}-h${k}`), ...(v.surBaie ? { nom: NOM_COFFRE } : {}) };
    const ici = { x: o.transform[12], z: o.transform[14] };
    const piece = pieces.find((p) => p.outline.length >= 3 && pointInPolygon(ici, p.outline)) ?? pieces.find((p) => p.murs.some((w) => w.id === v.mur.id));
    poser(piece ? { ...o, roomId: piece.roomId } : o, piece?.roomId, COFFRES_LUS.poser);
  });
  const volume = r.maillage?.volume;
  if (!volume) return { objets, emprises };
  for (const piece of pieces) {
    const trouves = caissonsDuVolume(volume, piece.outline, piece.murs, versLeBrut);
    trouves.forEach((c, k) => {
      const w = piece.murs.find((m) => m.id === c.wallId);
      if (w) poser(objetCaisson(w, c, sol, `caisson-${marque}-${piece.roomId}-${k}`, piece.roomId), piece.roomId, COFFRES_LUS.poser && COFFRES_LUS.parLaCarte);
    });
  }
  return { objets, emprises };
}

/** Un dossier de la bibliothèque. Il ne porte qu'un nom : ce sont les scans
 *  qui désignent le dossier où ils sont rangés. */
export interface ScanFolder {
  id: string;
  name: string;
}

/**
 * Photo de repérage, punaisée sur un mur.
 *
 * Un relevé se fait vite ; sa relecture, trois jours plus tard, achoppe
 * toujours sur la même question — « c'était quoi, ce mur ? ». Le chemin
 * pointe un fichier des Documents de l'app : il ne survit PAS à une
 * réinstallation, comme le `.usdz` du scan, et l'app doit donc supporter
 * qu'il ait disparu.
 */
export interface ScanPhoto extends JugementDePhoto {
  id: string;
  wallId: string;
  /** Cote sur le mur (m depuis A), pour la punaise du plan. */
  along: number;
  /**
   * Le fichier de cache, dans les Documents de l'app. Il ne survit PAS à une
   * réinstallation : c'est `asset` qui le reconstruit.
   */
  path: string;
  /**
   * L'IDENTIFIANT DURABLE de l'image dans la photothèque de l'utilisateur.
   *
   * Les Documents de l'app disparaissent avec l'app ; la photothèque, elle,
   * appartient à l'utilisateur — l'image y survit à la réinstallation, part
   * dans sa sauvegarde iCloud et se retrouve dans ses Photos. Absent sur les
   * photos d'avant le coffre, et sur celles prises quand l'accès a été
   * refusé : le fichier est alors tout ce qu'on a.
   */
  asset?: string;
  /** Horodatage de la prise de vue. */
  at: number;
  /**
   * SON CALAGE SUR L'ÉLÉVATION DU MUR — absent tant qu'on ne l'a pas bougée.
   *
   * En fractions du mur, jamais en points d'écran : un calage retenu en
   * points ne veut plus rien dire sur un autre téléphone ni après une
   * rotation. Voir `ui/calage`.
   */
  calage?: Calage;
  /**
   * La FACE du mur qu'elle montre, quand on la connaît : une photo prise et
   * redressée par le scan regarde un côté précis du mur, et ne se pose que
   * derrière l'élévation de ce côté-là.
   */
  side?: 1 | -1;
  /**
   * PRISE ET REDRESSÉE PAR LE SCAN (voir `geometry/photosAuto`) : cadrée au
   * centimètre, elle couvre son mur ; elle n'a pas de punaise sur le plan —
   * chaque mur en a une.
   */
  auto?: boolean;
  /** Une photo du scan qu'on a recalée à la main : elle n'est plus garantie à l'échelle. */
  calageManuel?: boolean;
}

/**
 * CE QU'UNE ANCIENNE VERSION AVAIT VISÉ SANS TROUVER DE MUR, en clair : combien,
 * et quoi. `null` quand il n'y a rien à dire (ou rien de lisible).
 */
function appareilsAReplacer(poses: unknown): { titre: string; message: string } | null {
  const comptes = new Map<string, number>();
  for (const p of Array.isArray(poses) ? poses : []) {
    const kind = (p as { kind?: unknown } | null)?.kind;
    if (typeof kind !== 'string') continue;
    const nom = FIXTURES[kind as FixtureKind]?.label ?? CEILINGS[kind as CeilingKind]?.label ?? 'Appareil';
    comptes.set(nom, (comptes.get(nom) ?? 0) + 1);
  }
  const n = [...comptes.values()].reduce((a, b) => a + b, 0);
  if (n === 0) return null;
  const liste = [...comptes].map(([nom, k]) => (k > 1 ? `${nom}\u00a0×\u00a0${k}` : nom)).join(', ');
  return {
    titre: n > 1 ? `${n} appareils à replacer` : 'Un appareil à replacer',
    message: `Visé${n > 1 ? 's' : ''} pendant ce scan sans trouver de mur : ${liste}. À poser à la main, sur le plan.`,
  };
}

/** Ce qu'un brouillon retient : de quoi reprendre là où l'on s'est arrêté. */
export interface BrouillonScan {
  /** Horodatage de l'écriture : c'est lui qu'on montre à l'utilisateur. */
  at: number;
  name: string;
  walls: WallSeg[];
  openings: WallSeg[];
  objects: ObjectData[];
  rooms: RoomEntry[];
  fixtures: Fixture[];
  ceiling: CeilingFixture[];
  /**
   * Absentes des brouillons écrits par les versions d'avant les notes : un
   * relevé sauvé il y a dix minutes par l'ancienne app doit se rouvrir.
   */
  notes?: PlanNote[];
  /** Les cotes posées à la règle. Absentes des brouillons d'avant. */
  mesures?: Mesure[];
  photos: ScanPhoto[];
  modelPath: string | null;
  /**
   * Le tableau relevé sur place, s'il y en a un. Le brouillon existe pour
   * qu'un téléphone qui meurt ne coûte pas la visite : le quart d'heure
   * passé à noter les départs d'un tableau en fait partie.
   */
  existant?: TableauExistant;
  /** Les numéros des circuits et des différentiels (voir `reperes`). Absents d'avant. */
  reperes?: Reperes;
  /**
   * Et le chiffrage d'hier, gardé avec le plan (voir `DevisEnregistre`) : sans
   * cette ligne, reprendre le brouillon l'effacerait du dossier.
   */
  devis?: DevisEnregistre;
  /**
   * LE CARTOUCHE ET LE NORD — revue « Agathe » : la reprise d'un relevé
   * interrompu rendait un client, une adresse et un nord VIDES, et le premier
   * enregistrement les effaçait du dossier. Le PDF partait sans cartouche.
   * Absents des brouillons d'avant : on les reprend alors au dossier.
   */
  client?: string;
  address?: string;
  north?: number;
  /** Voir `cleDuReleve` : les passages de l'iPhone se reconnaissent après une reprise. */
  cleDuReleve?: string;
  /**
   * LES POSES D'AVANT, qu'aucun mur n'avait reçues — on ne pose plus rien
   * pendant un scan, et rien ne les écrit plus. Un relevé interrompu par une
   * ancienne version peut encore en porter : on les nomme à la reprise (voir
   * `appareilsAReplacer`), l'iPhone ayant perdu le repère où les placer.
   */
  posesEnAttente?: { kind: string }[];
  /**
   * LE DOSSIER DONT CE BROUILLON EST LA RETOUCHE, s'il en a un.
   *
   * Sans lui, la reprise d'un dossier de bibliothèque renaissait en plan
   * SANS entrée : on enregistrait, et la bibliothèque portait deux « Maison
   * Dupont » — l'ancien sans les prises, le nouveau sans l'historique.
   * Absent des brouillons d'avant, et des relevés jamais enregistrés.
   */
  saveId?: string;
  /**
   * LES COINS D'UN TRACÉ PAS FINI — testeur « robustesse » : six coins posés
   * au doigt, un appel, iOS ferme l'app, et rien n'en restait. Gardés tels
   * quels et jamais posés d'office : celui qui revient d'un simple appel
   * continue son tracé.
   */
  trace?: TraceEnCours & {
    /** L'étage où l'on traçait : les coins n'ont pas d'autre endroit où le dire. */
    niveau: number;
    /** Le plan dessous était enregistré : le reprendre ne le salit pas. */
    planIntact?: boolean;
  };
  /** Un étage ou une pièce refait, et « Continuer » pas encore touché : voir `choixGarde`. */
  choix?: ChoixEnAttente;
  /** Un étage ou une pièce coupés net par une panne : « Reprendre » les ajoute à ce plan, comme « Terminer ». */
  ajout?: { genre: GenreDAjout; niveau: number; releve: ScanResult };
}
type GenreDAjout = 'etage' | 'complement';

/**
 * DE QUOI ROUVRIR LA PAGE DE FIN DE SCAN — contrôle « compréhension »
 * (31/12/2026) : l'app fermée sur la page d'un étage refait, le nouveau relevé
 * s'ouvrait à la place de l'ancien, puis s'enregistrait par-dessus.
 */
export interface ChoixEnAttente {
  /** Ce que disait la page, et ce qu'elle disait du relevé d'avant (voir `FinDuScan`). */
  fin: unknown;
  finDAvant: unknown;
  /** Le point d'avant l'ajout, puis chaque relevé refait : ce que rend la flèche « Annuler ». */
  points: Snapshot[];
  /** Le relevé que porte la bibliothèque, dans `points` ; et celui où l'on revient. */
  enregistre: number;
  avant: number;
}

/**
 * CE QU'EST DEVENU LE PLAN EN COURS QU'ON A RANGÉ — `neuf` : un plan de plus ;
 * `enregistre` : ses retouches sont dans le plan ; `retouche` : gardées à côté
 * du plan, qui n'a pas bougé ; `garde` : pour douze heures ; `rien` : il n'y
 * avait rien à garder ; `echec` : pas écrit, et rien n'a changé.
 */
export type SuiteDuRangement = 'rien' | 'neuf' | 'enregistre' | 'retouche' | 'garde' | 'echec';

/** La page de fin vit dans un autre magasin (voir `finDuScan`), qui se branche ici. */
export const pageDeFin: {
  /** Ce qui attend un choix, ou rien. */
  lire: () => { fin: unknown; finDAvant: unknown; jeton: number } | null;
  rouvrir: (c: { fin: unknown; finDAvant: unknown; jeton: number; photo: PhotoDuPlan }) => void;
} = { lire: () => null, rouvrir: () => {} };

/** Le tracé que porte un brouillon, s'il a de quoi faire au moins un mur. */
function traceDuBrouillon(b: BrouillonScan): BrouillonScan['trace'] | null {
  const t = b.trace;
  if (!t || !Array.isArray(t.coins) || t.coins.length < 2) return null;
  // Une écriture abîmée ne coûte pas les murs qui sont à côté.
  return t.coins.every((p) => Number.isFinite(p?.x) && Number.isFinite(p?.z)) ? t : null;
}

/**
 * L'EXEMPLE OU UN LOGEMENT TOUT PRÊT, TEL QU'ON L'A OUVERT : il se visite, on
 * n'en remplit pas « Mes plans ». Le moindre geste dessus en fait le travail de
 * quelqu'un : il s'enregistre comme un autre, et ne s'efface plus seul.
 */
function estUnModeleIntact(b: BrouillonScan): boolean {
  if (b.saveId || traceDuBrouillon(b)) return false;
  const nom = (b.name ?? '').replace(/ \d+$/, '');
  const cle = CLES_DES_LOGEMENTS.find((c) => nomDuLogement(c) === nom);
  if (!cle && nom !== NOM_EXEMPLE) return false;
  if (b.client || b.address || b.existant || b.devis || b.photos?.length || b.notes?.length || b.mesures?.length) return false;
  const contenu = (p: Pick<BrouillonScan, 'walls' | 'openings' | 'rooms' | 'objects' | 'fixtures' | 'ceiling'>) =>
    JSON.stringify([p.walls, p.openings, p.rooms, p.objects, p.fixtures, p.ceiling]);
  return contenu(b) === contenu(cle ? logementPret(cle) : appartementExemple());
}

/** LE TRACÉ DES MURS EN COURS : les coins posés, pas encore des murs. */
export interface TraceEnCours {
  coins: Pt[];
  accroches: Accroche[];
  aimant: boolean;
  epaisseur: number;
}

/**
 * UNE NOTE POSÉE SUR LE PLAN — le mot qu'on écrivait au crayon dans la marge.
 *
 * « Colonne montante ici », « attente TV à confirmer avec le client »,
 * « gaine à reprendre ». Ces phrases existent sur tous les plans papier du
 * métier, et l'application n'avait aucun endroit pour elles : le nom de
 * pièce nomme, le nom du plan est unique, l'appareillage se compte au métré.
 * Faute de place elles finissaient dans le nom du plan — « T3 Pasteur
 * (vérifier colonne) » — ou nulle part, c'est-à-dire dans la tête de celui
 * qui a fait le relevé, et qui n'est pas toujours celui qui pose.
 *
 * ELLE TIENT À UN POINT, PAS À UNE PIÈCE : ce qu'on signale est souvent
 * justement ce qui n'a pas encore de pièce — une arrivée dans un couloir,
 * un percement dans une cloison qu'on n'a pas fini de tracer.
 */
export interface PlanNote {
  id: string;
  /** Le texte, tel qu'il a été tapé. */
  text: string;
  /** Où elle est posée, dans le repère du plan. */
  at: Pt;
  /** L'étage qui la porte. Absent = le rez, comme partout ailleurs. */
  niveau?: number;
}

/** Un plan porte des mots, pas des paragraphes : au-delà, plus rien ne se lit. */
export const NOTE_MAX = 140;

/**
 * LE CHIFFRAGE FAIT DU TEMPS OÙ L'APP AVAIT UN DEVIS — gamme, quantités, prix
 * corrigés, lignes libres, numéro du devis envoyé.
 *
 * L'écran est parti (demande du patron : « supprime le devis […], on essaye
 * d'alléger l'application »), pas le travail des dossiers déjà faits. L'app
 * n'en lit plus rien : elle le repose tel quel, sans le trier
 * ni le corriger, à chaque enregistrement, copie, brouillon ou dépôt en ligne.
 */
export interface DevisEnregistre {
  /** Le numéro donné au devis envoyé : une copie du plan ne le reprend pas. */
  numero?: string;
  [champ: string]: unknown;
}

/**
 * LE TRAVAIL NON ENREGISTRÉ NE DEMANDE PLUS RIEN EN PARTANT — il se range.
 *
 * Relevé du patron : « lorsqu'on quitte un plan pas enregistré, on ne doit
 * plus voir le message pop-up qui embête ; on doit juste afficher dans la
 * liste des plans ce plan non enregistré, avec un "autosuppression dans", et
 * il s'autosupprime dans les 12 h, si c'est un plan qui n'a jamais été créé
 * avant. Si c'est une modification apportée à un plan existant, trouve un
 * moyen peu gênant de faire comprendre qu'il faut sauvegarder son plan pour
 * ne pas risquer de le perdre. »
 *
 * Douze heures : la journée de chantier, et la soirée où l'on reprend ses
 * relevés au calme. Au-delà, ce qu'on n'a pas voulu garder s'en va seul.
 */
export const GARDE_NON_ENREGISTRE_MS = 12 * 3600 * 1000;

/** Ce qu'un plan contient — ce qu'une retouche remplace en entier. */
export type ContenuDuPlan = Pick<
  SavedScan,
  | 'name'
  | 'client'
  | 'address'
  | 'rooms'
  | 'walls'
  | 'openings'
  | 'objects'
  | 'fixtures'
  | 'photos'
  | 'ceiling'
  | 'notes'
  | 'mesures'
  | 'north'
  | 'modelPath'
  | 'devis'
  | 'existant'
  | 'reperes'
  | 'cleDuReleve'
>;

/**
 * LES MODIFICATIONS D'UN PLAN ENREGISTRÉ, GARDÉES À CÔTÉ DE LUI.
 *
 * On ne les écrit PAS dans le plan : il reste tel qu'on l'a enregistré, et
 * c'est ce qu'un export, une copie ou le compte en ligne en voient. Elles
 * attendent ici qu'on les enregistre — d'un appui sur la pastille qui le
 * propose en sortant, sur le « … » de la ligne, ou en rouvrant le plan, qui
 * les reprend telles quelles. Sinon elles s'en vont à `jusqua`.
 */
export interface RetoucheEnAttente {
  /** Quand on les a laissées. */
  at: number;
  /** Quand elles s'en iront, si personne ne les enregistre. */
  jusqua: number;
  plan: ContenuDuPlan;
}

export interface SavedScan {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  /**
   * LA VERSION DU FORMAT, écrite avec le plan (voir `SCHEMA_PLAN`). Un plan
   * déjà à jour saute les migrations au chargement suivant. Absente des
   * plans d'avant ce champ : ils sont migrés une fois, puis réécrits.
   */
  schema?: number;
  /**
   * UN PLAN JAMAIS ENREGISTRÉ, rangé en partant : il s'efface seul à cette
   * date. Absent = un plan enregistré, qui ne s'efface jamais seul.
   */
  supprimeLe?: number;
  /**
   * MIS À LA CORBEILLE CE JOUR-LÀ (ms) — revues « Fatou » et « Hugo ».
   * Supprimer effaçait pour de bon, copie en ligne comprise, après un
   * bandeau de 4,5 s ; en supprimer un second pendant ce temps emportait le
   * premier sans retour. Le plan attend désormais 30 jours à la corbeille,
   * sa copie en ligne avec lui, et se restaure d'un geste.
   */
  corbeille?: number;
  /** Des modifications laissées sans être enregistrées. */
  retouche?: RetoucheEnAttente;
  modelPath: string | null;
  rooms: RoomEntry[];
  walls: WallSeg[];
  openings: WallSeg[];
  objects: ObjectData[];
  /** Appareillage électrique ajouté à la main. Absent des scans d'avant. */
  fixtures?: Fixture[];
  /** Photos de repérage. Absentes des scans d'avant. */
  photos?: ScanPhoto[];
  /** Appareils de plafond — points lumineux, détecteurs, VMC. */
  ceiling?: CeilingFixture[];
  /** Notes écrites sur le plan. Absentes des relevés d'avant. */
  notes?: PlanNote[];
  /** Cotes posées à la règle libre. Absentes des relevés d'avant. */
  mesures?: Mesure[];
  /**
   * LE TABLEAU QU'ON A TROUVÉ EN ARRIVANT.
   *
   * Un relevé de rénovation porte deux installations : celle qui existe et
   * celle qu'on va poser. La première ne se dessine pas sur le plan — c'est
   * une liste de départs — mais elle voyage avec le scan et s'imprime dans
   * le dossier. Absente sur un chantier neuf, et sur tous les scans d'avant
   * la rénovation.
   */
  existant?: TableauExistant;
  /**
   * LES NUMÉROS DU TABLEAU : C1, C2…, ID1… Imprimés et collés, ils ne se
   * recomptent plus. Absents d'un plan d'avant : ils se prennent dans l'ordre
   * d'alors à la première ouverture (voir `openSave`).
   */
  reperes?: Reperes;
  /**
   * Le chiffrage fait sur ce plan, gardé sans être montré : voir `DevisEnregistre`.
   */
  devis?: DevisEnregistre;
  /**
   * L'IDENTITÉ DU RELEVÉ SCANNÉ, telle que les passages de l'iPhone la
   * portent (voir `passagesNatifs`). Un dossier rouvert dans la même session
   * se reconnaît : « Scanner une pièce » y réunit ses passages. Absent des
   * plans dessinés et des relevés d'avant.
   */
  cleDuReleve?: string;
  /** Dossier qui contient ce scan. Absent = à la racine. */
  folderId?: string;
  /**
   * À QUI EST CE RELEVÉ : le client, et l'adresse du chantier.
   *
   * Un scan ne s'appelait que « Scan du 17/08 à 11h54 ». À trente relevés,
   * plus personne ne sait lequel est le T3 de la rue Pasteur — et le
   * dossier remis au client ne portait que le nom du fichier, là où un
   * devis porte toujours le nom de celui qui le reçoit.
   */
  client?: string;
  address?: string;
  /**
   * Cap de l'axe −Z du repère de scan, en degrés depuis le nord. Absent
   * quand le magnétomètre n'a rien donné de sûr — et sur tous les scans
   * d'avant la boussole.
   */
  north?: number;
  /** Scans d'avant le multi-pièces : nom unique de la pièce. */
  roomName?: string;
  /** Scans d'avant le multi-pièces : sol unique. */
  floor?: FloorData | null;
}

/**
 * Nomme les pièces d'un scan.
 *
 * Le type vient du mobilier (`deduceRoomKind`) ; deux chambres dans le même
 * appartement deviennent « Chambre » et « Chambre 2 ». Quand rien n'est assez
 * net pour trancher, la pièce prend son rang : « Pièce 3 ».
 */
/**
 * UN COULOIR SE RECONNAÎT À SA FORME — revues « Thomas » et « Gérard » :
 * RoomPlan ne nomme jamais un couloir, qui n'a pas de meuble ; il restait
 * « Pièce 2 », et le tableau et le détecteur de fumée, qui vont en
 * circulation, partaient au séjour. Une pièce de 2 m² au moins, large de
 * 1,60 m au plus et deux fois et demie plus longue que large en est un. La
 * largeur se lit de l'aire et du tour : un couloir en L aussi.
 */
function estUnCouloir(contour: Pt[]): boolean {
  if (contour.length < 3) return false;
  let aire = 0;
  let tour = 0;
  for (let i = 0, j = contour.length - 1; i < contour.length; j = i++) {
    aire += contour[j].x * contour[i].z - contour[i].x * contour[j].z;
    tour += Math.hypot(contour[i].x - contour[j].x, contour[i].z - contour[j].z);
  }
  aire = Math.abs(aire) / 2;
  const demi = tour / 2;
  const disc = demi * demi - 4 * aire;
  if (aire < 2 || disc < 0) return false;
  const largeur = (demi - Math.sqrt(disc)) / 2;
  return largeur <= 1.6 && demi - largeur >= 2.5 * largeur;
}

/**
 * LES GARAGES — voir `porteDeGarage`. Une pièce dont rien ne dit l'usage,
 * ou que seuls un congélateur, un lave-linge disent cellier ou cuisine, et
 * qui s'ouvre sur la rue par une porte de garage, est un garage. Le type
 * est réécrit sur place ; rend les portes de garage trouvées.
 */
function nommerLesGarages(
  kinds: (RoomKind | null)[],
  contours: Pt[][],
  categoriesDe: (i: number) => string[],
  openings: WallSeg[],
  walls: WallSeg[],
): Set<string> {
  const portes = new Set<string>();
  kinds.forEach((k, i) => {
    const categories = categoriesDe(i);
    const cuisine = categories.some((c) => /stove|oven|dishwasher|sink/i.test(c));
    if (k && k !== 'cellier' && !(k === 'kitchen' && !cuisine)) return;
    const porte = porteDeGarage(contours[i] ?? [], contours, openings, categories, walls);
    if (!porte) return;
    kinds[i] = 'garage';
    portes.add(porte);
  });
  return portes;
}

/**
 * LA NICHE FERMÉE PAR UNE FAÇADE DE PLACARD S'APPELLE « PLACARD » — revue
 * d'un expert : elle ressortait « Pièce 2 », 1,2 m², avec l'alerte « pièce
 * minuscule ». Une petite pièce sans meuble parlant, dont un mur porte une
 * façade de placard et aucune autre porte.
 */
function nommerLesPlacards(
  names: string[],
  kinds: (RoomKind | null)[],
  shapes: { outline: Pt[]; wallIds: string[]; area: number }[],
  walls: WallSeg[],
  openings: WallSeg[],
): string[] {
  const facades = openings.filter((o) => o.placard);
  if (facades.length === 0) return names;
  return names.map((nom, i) => {
    const sh = shapes[i];
    if (kinds[i] || !sh || sh.area <= 0 || sh.area >= 3) return nom;
    const siens = walls.filter((w) => sh.wallIds.includes(w.id));
    const surSesMurs = (o: WallSeg) => {
      const mur = murDeLOuverture(o, siens);
      return !!mur && pointOnSeg({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }, mur.a, mur.b).dist < 0.1;
    };
    if (!facades.some(surSesMurs)) return nom;
    if (openings.some((o) => !o.placard && o.type !== 'window' && surSesMurs(o))) return nom;
    return 'Placard';
  });
}

/** Sans rangement vu dedans, un dressing ne dépasse pas cela ; en dessous de deux mètres carrés, on n'y entre pas (m²). */
const DRESSING_VIDE_AU_PLUS = 8;
const DRESSING_RANGE_AU_PLUS = 12;
const DRESSING_AU_MOINS = 2;

/**
 * LE DRESSING, AU LIEU DE « PIÈCE 2 » — une pièce qui ne s'ouvre que par une
 * façade de placard ou une porte à deux vantaux, vers une autre pièce relevée,
 * sans fenêtre, avec rien d'autre que du rangement. Vide, elle doit être petite.
 * Même prudence que `nommerLEntree` : au moindre indice contraire, le numéro reste.
 */
function nommerLeDressing(
  names: string[],
  kinds: (RoomKind | null)[],
  shapes: { outline: Pt[]; wallIds: string[]; area: number }[],
  categoriesDe: (i: number) => string[],
  walls: WallSeg[],
  openings: WallSeg[],
): string[] {
  if (shapes.length < 2) return names;
  const auBord = (o: WallSeg, c: Pt[]) => {
    const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
    return c.some((q, k) => pointOnSeg(m, q, c[(k + 1) % c.length]).dist < WALL_T / 2 + 0.15);
  };
  const pris = [...names];
  names.forEach((nom, i) => {
    const sh = shapes[i];
    if (kinds[i] || !sh || nom !== `Pièce ${i + 1}` || sh.outline.length < 3) return;
    if (sh.area < DRESSING_AU_MOINS || shapes.every((s) => s.area <= sh.area)) return;
    const dedans = categoriesDe(i);
    if (!dedans.every((c) => /storage|cabinet|wardrobe|shelf/i.test(c))) return;
    if (sh.area > (dedans.length > 0 ? DRESSING_RANGE_AU_PLUS : DRESSING_VIDE_AU_PLUS)) return;
    const siennes = openings.filter((o) => auBord(o, sh.outline));
    if (siennes.length !== 1) return;
    const [porte] = siennes;
    if (porte.type !== 'door' || porte.garage || !(porte.placard || aDeuxVantaux(porte))) return;
    if (!shapes.some((s, k) => k !== i && s.outline.length >= 3 && auBord(porte, s.outline))) return;
    let n = 1;
    while (pris.includes(n === 1 ? 'Dressing' : `Dressing ${n}`)) n++;
    pris[i] = n === 1 ? 'Dressing' : `Dressing ${n}`;
  });
  return pris;
}

/** Une entrée plus grande que cela est une pièce de vie dont on n'a pas vu les meubles (m²). */
const ENTREE_AU_PLUS = 12;

/**
 * LA PIÈCE OÙ DONNE LA PORTE DU LOGEMENT EST L'ENTRÉE — tour 7 : elle
 * s'appelait « Pièce 5 ». Le carnet des menuiseries sait déjà quelle porte ne
 * donne que d'un côté ; on lit la même réponse, pour qu'un document ne
 * contredise jamais le plan.
 *
 * UN NOM FAUX EST PIRE QU'UN NUMÉRO, d'où les réserves : rien d'autre ne la
 * nomme, on n'y cuisine, n'y dort ni ne s'y assoit, elle mène à une autre
 * pièce, et elle n'est ni la plus grande ni une grande pièce (un séjour encore
 * vide). Et si des portes donnent dehors depuis deux pièces, rien ne dit
 * laquelle est la bonne : on se tait.
 */
function nommerLEntree(
  names: string[],
  kinds: (RoomKind | null)[],
  shapes: { outline: Pt[]; wallIds: string[]; area: number }[],
  categoriesDe: (i: number) => string[],
  walls: WallSeg[],
  openings: WallSeg[],
): string[] {
  if (shapes.length < 2) return names;
  const rang = (i: number) => String(i);
  const carnet = carnetDesMenuiseries(
    walls,
    // Une porte vers une pièce qu'on n'a pas relevée n'est pas celle du palier.
    openings.filter((o) => !o.versNonReleve),
    shapes.map((s, i) => ({ id: rang(i), wallIds: s.wallIds })),
    Object.fromEntries(shapes.map((_, i) => [rang(i), rang(i)])),
  );
  /** Derrière elle, encore l'intérieur du bâti : une pièce qui manque au relevé, pas le palier. */
  const versLInterieur = (id: string) => {
    const o = openings.find((x) => x.id === id)!;
    const L = segLength(o) || 1;
    return [0.45, -0.45].every((d) =>
      dansLeBati(walls, {
        x: (o.a.x + o.b.x) / 2 - ((o.b.z - o.a.z) / L) * d,
        z: (o.a.z + o.b.z) / 2 + ((o.b.x - o.a.x) / L) * d,
      }),
    );
  };
  const dehors = new Set(
    carnet.filter((l) => l.type === 'Porte d’entrée' && !versLInterieur(l.id)).map((l) => l.pieces),
  );
  if (dehors.size !== 1) return names;
  const i = shapes.findIndex((_, k) => dehors.has(rang(k)));
  if (i < 0 || kinds[i] || names[i] !== `Pièce ${i + 1}`) return names;
  if (categoriesDe(i).some((c) => /refrigerator|stove|oven|dishwasher|sink|bed|sofa|couch/i.test(c))) return names;
  const aire = shapes[i].area;
  if (aire > ENTREE_AU_PLUS || shapes.every((s) => s.area <= aire)) return names;
  if (!carnet.some((l) => l.pieces.split(' / ').length > 1 && l.pieces.split(' / ').includes(rang(i)))) return names;
  return names.map((n, k) => (k === i ? 'Entrée' : n));
}

/** Au-delà, une pièce où seule la cuvette est reconnue n'est plus un cabinet de toilette (m²). */
const WC_AU_PLUS = 3;

/*
  « WC, 7,19 m² » — tour 7, essai au doigt : dans une salle d'eau, le scan ne
  reconnaît souvent que la cuvette, et la pièce s'appelait « WC ». Un cabinet
  de toilette fait un à deux mètres carrés ; plus grand, c'est une salle d'eau
  dont la douche ou le lavabo a échappé au relevé. Le type est réécrit avec le
  nom : les règles électriques lisent les deux, et ne doivent pas se contredire.
*/
function nameRooms(kinds: (RoomKind | null)[], contours?: Pt[][]): string[] {
  const taken: string[] = [];
  return kinds.map((kind, i) => {
    const couloir = !kind && !!contours?.[i] && estUnCouloir(contours[i]);
    if (!kind && !couloir) return `Pièce ${i + 1}`;
    const grandWc = kind === 'wc' && Math.abs(aireSignee(contours?.[i] ?? [])) > WC_AU_PLUS;
    if (grandWc) kinds[i] = 'bathroom';
    const base = grandWc ? 'Salle d’eau' : kind ? roomKindLabel(kind) : 'Couloir';
    const same = taken.filter(
      (n) => n === base || n.startsWith(`${base} `),
    ).length;
    const name = same === 0 ? base : `${base} ${same + 1}`;
    taken.push(name);
    return name;
  });
}

/**
 * LE MEUBLE NE VOTE QUE CHEZ LUI — revue « Camille » : le séjour manqué au
 * scan, son lit, son canapé et sa table se rattachaient à la pièce la plus
 * proche — et le dégagement s'appelait « Cuisine 2 ». Le rattachement au
 * plus proche reste (une télé plaquée au mur a son centre dehors), mais
 * seul ce qui est dans la pièce, ou à moins d'un demi-mètre de son
 * contour, dit ce qu'elle est.
 */
function voteDansLaPiece(o: { transform: number[] }, contour: Pt[]): boolean {
  // Sans contour (rien ne se referme), tout ce qui est relevé parle encore.
  if (contour.length < 3) return true;
  const p = { x: o.transform[12], z: o.transform[14] };
  if (pointInPolygon(p, contour)) return true;
  for (let a = 0, b = contour.length - 1; a < contour.length; b = a++) {
    if (pointOnSeg(p, contour[b], contour[a]).dist < 0.5) return true;
  }
  return false;
}

/**
 * UN SEUL EXEMPLAIRE DE CHAQUE NOM — revue « Camille » : deux « Cuisine 2 »
 * renumérotées donnaient « Cuisine 2 2 ». Le premier garde son nom ; le
 * suivant prend le premier numéro libre de la même base (« Cuisine 3 »).
 */
function sansNomEnDouble(rooms: RoomEntry[]): void {
  const pris = new Set<string>();
  for (const r of rooms) {
    if (!r.name || !pris.has(r.name)) {
      if (r.name) pris.add(r.name);
      continue;
    }
    const base = r.name.replace(/ \d+$/, '');
    let k = 2;
    while (pris.has(`${base} ${k}`)) k++;
    r.name = `${base} ${k}`;
    pris.add(r.name);
  }
}

/**
 * Premier point où un rayon parti de `from` rencontre le contour d'une pièce.
 * Sert à poser une cloison qui touche pile les murs, des deux côtés.
 */
function castToOutline(
  from: { x: number; z: number },
  dir: { x: number; z: number },
  poly: { x: number; z: number }[],
): { x: number; z: number } | null {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const p = poly[j];
    const q = poly[i];
    const ex = q.x - p.x;
    const ez = q.z - p.z;
    const den = dir.x * ez - dir.z * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((p.x - from.x) * ez - (p.z - from.z) * ex) / den;
    const u = ((p.x - from.x) * dir.z - (p.z - from.z) * dir.x) / den;
    if (t > 1e-4 && u >= -1e-6 && u <= 1 + 1e-6 && t < best) best = t;
  }
  if (!isFinite(best)) return null;
  return { x: from.x + dir.x * best, z: from.z + dir.z * best };
}

/**
 * REMPLACE UNE TRANCHE D'UNE LISTE, À SA PLACE.
 *
 * Un geste fait sur un niveau rend la tranche de ce niveau refaite ; le
 * reste de la liste ne bouge pas, et la tranche reprend la place qu'elle
 * avait — un plan de plain-pied garde l'ordre exact d'avant.
 */
function remplacer<T>(tout: T[], tranche: T[], neufs: T[]): T[] {
  if (tranche.length === tout.length) return neufs;
  const dedans = new Set(tranche);
  const reste = tout.filter((x) => !dedans.has(x));
  const i = tout.findIndex((x) => dedans.has(x));
  const at = i < 0 ? reste.length : tout.slice(0, i).filter((x) => !dedans.has(x)).length;
  return [...reste.slice(0, at), ...neufs, ...reste.slice(at)];
}

/**
 * DEUX MURS À MOINS DE QUINZE DEGRÉS SONT DANS LE MÊME ALIGNEMENT (le sinus).
 *
 * Le bout d'un mur voisin glisse le long de SA ligne jusqu'au mur poussé. À
 * six degrés près dans l'alignement, les deux lignes ne se croisent qu'à
 * quinze mètres de là : une cote changée de deux mètres envoyait la cloison de
 * la chambre à quinze mètres de la maison. Dans l'alignement, elle glisse avec
 * le mur, sans aller chercher le croisement.
 */
const PRESQUE_ALIGNE = 0.26;

/** Ce que montre un niveau du plan à l'écran : le filtre du plan lui-même. */
function jeuDuNiveau(
  st: Pick<ScanState, 'walls' | 'openings' | 'rooms' | 'fixtures' | 'photos' | 'objects' | 'ceiling'>,
  n: number,
) {
  return filtrerAuNiveau(
    {
      walls: st.walls,
      openings: st.openings,
      rooms: st.rooms,
      fixtures: st.fixtures,
      photos: st.photos,
      objects: st.objects,
      ceiling: st.ceiling,
    },
    n,
  );
}

/** Les meubles de `r`, là où l'iPhone les a livrés : remis en place, `r` peut les avoir bougés. */
const meublesLivres = (livre: ScanResult, r: ScanResult): MeubleVu[] => {
  const siens = new Set((r.objects ?? []).map((o) => o.id));
  return meublesVus(livre.objects?.filter((o) => siens.has(o.id)));
};
/** Ce qu'on sait des meubles des scans d'avant. */
const meublesConnus = (pn: ScanState['passagesNatifs']): MeublesConnus => ({ refuses: pn?.ecartes?.flatMap((e) => e.meubles ?? []), gardes: pn?.meubles });
/** Ce que portent, au plan, les scans posés à côté (voir `passagesNatifs.ecartes`). */
const marquesDe = (pn: ScanState['passagesNatifs']): string[] => pn?.ecartes?.flatMap((e) => e.marque ?? []) ?? [];

/**
 * LE PLAN SANS CE QUI ATTEND À CÔTÉ. `placee` : une de ces pièces a été mise à
 * sa place à la main ; elle est du plan, et plus rien ne se refait d'après le scan.
 */
function sansLAttente<J extends Pick<ScanState, 'walls' | 'openings' | 'rooms' | 'objects'> & Partial<Pick<ScanState, 'fixtures' | 'photos' | 'ceiling'>>>(jeu: J, marques: string[]): { ici: J; attente: J; placee: boolean } {
  const rien = { ...jeu, walls: [], openings: [], rooms: [], objects: [], fixtures: [], photos: [], ceiling: [] };
  const marque = (id: string) => marques.some((m) => id.includes(`-${m}`));
  if (marques.length === 0) return { ici: jeu, attente: rien, placee: false };
  const attendent = new Set(piecesAPlacer(jeu.rooms).filter((r) => marque(r.id)).map((r) => r.id));
  const autres = jeu.rooms.filter((r) => !attendent.has(r.id));
  const poses = new Set(autres.flatMap((r) => r.wallIds ?? []));
  const placee = autres.some((r) => marque(r.id)) || [...poses].some(marque);
  const murs = new Set(jeu.rooms.flatMap((r) => (attendent.has(r.id) ? r.wallIds ?? [] : [])));
  for (const w of jeu.walls) if (marque(w.id) && !poses.has(w.id)) murs.add(w.id);
  const ses = jeu.walls.filter((w) => murs.has(w.id));
  const part = (dedans: boolean): J => {
    const de = <T>(l: readonly T[], x: (t: T) => boolean) => l.filter((t) => x(t) === dedans);
    return {
      ...jeu,
      walls: de(jeu.walls, (w) => murs.has(w.id)),
      openings: de(jeu.openings, (o) => marque(o.id) || ses.some((w) => pointOnSeg({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }, w.a, w.b).dist < 0.05)),
      rooms: de(jeu.rooms, (r) => attendent.has(r.id)),
      objects: de(jeu.objects, (o) => attendent.has(roomOf(o) ?? '')),
      ...(jeu.fixtures ? { fixtures: de(jeu.fixtures, (f) => murs.has(f.wallId)) } : {}),
      ...(jeu.photos ? { photos: de(jeu.photos, (p) => murs.has(p.wallId)) } : {}),
      ...(jeu.ceiling ? { ceiling: de(jeu.ceiling, (c) => attendent.has(c.roomId ?? '')) } : {}),
    };
  };
  return { ici: part(false), attente: part(true), placee };
}

type Listes = Pick<ScanState, 'walls' | 'openings' | 'rooms' | 'objects' | 'fixtures' | 'photos' | 'ceiling'>;
/** Le plan, liste par liste, sans celles de `x`, ou avec. */
const listes = (st: Listes, x: Listes, f: <T>(l: T[], m: T[]) => T[]): Listes => ({
  walls: f(st.walls, x.walls), openings: f(st.openings, x.openings), rooms: f(st.rooms, x.rooms), objects: f(st.objects, x.objects),
  fixtures: f(st.fixtures, x.fixtures), photos: f(st.photos, x.photos), ceiling: f(st.ceiling, x.ceiling),
});
const sansEux = (st: Listes, x: Listes) => listes(st, x, (l, m) => l.filter((y) => !m.includes(y)));
const avecEux = (st: Listes, x: Listes) => listes(st, x, (l, m) => [...l, ...m]);

/**
 * Ces deux groupes de murs se recouvrent-ils, ou se touchent-ils à cinq
 * centimètres près ? Leurs vrais contours : dans le creux d'un plan en L, non.
 * Une pièce restée ouverte n'a pas de contour : son cadre.
 */
function seTouchent(a: WallSeg[], b: WallSeg[]): boolean {
  const pres = (l: WallSeg[], m: WallSeg[]) => l.some((w) => [w.a, w.b].some((p) => m.some((v) => pointOnSeg(p, v.a, v.b).dist < 0.05)));
  const tours = (l: WallSeg[]): Pt[][] => {
    const fermes = detectRooms(l).map((r) => r.outline);
    if (fermes.length > 0) return fermes;
    const [x, z] = [l.flatMap((w) => [w.a.x, w.b.x]), l.flatMap((w) => [w.a.z, w.b.z])];
    const [x0, x1, z0, z1] = [Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)];
    return [[{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }]];
  };
  const [p, q] = [tours(a), tours(b)];
  return pres(a, b) || pres(b, a) || p.some((x) => q.some((y) => Math.max(partage(x, y).a, partage(y, x).a) > 0.02));
}

/**
 * LE CENTRE D'UN MEUBLE SORTI DES MURS DE SA PIÈCE — sans le déplacer
 * ailleurs : le mur l'arrête par le plus court chemin (`pushOutOfWalls`),
 * du côté où se trouve son centre. Null s'il n'a pas de pièce.
 */
function horsDesMurs(
  st: Pick<ScanState, 'walls' | 'openings' | 'rooms' | 'fixtures' | 'photos' | 'objects' | 'ceiling' | 'niveauCourant'>,
  o: ObjectData,
): Pt | null {
  const jeu = jeuDuNiveau(st, niveauDe(st.rooms.find((r) => r.id === o.roomId)) ?? st.niveauCourant);
  const centre = { x: o.transform[12], z: o.transform[14] };
  const parts = roomParts(jeu.walls, jeu.rooms);
  const part =
    parts.find((p) => p.roomId === o.roomId) ?? parts.find((p) => pointInPolygon(centre, p.surface?.pts ?? []));
  if (!part) return null;
  const box = { width: o.width, depth: o.depth, yaw: Math.atan2(o.transform[2], o.transform[0]) };
  return pushOutOfWalls(centre, box, part.walls, part.labelAt, part.surface?.pts, centre, facesDesMurs(jeu.walls));
}

/**
 * CE QUI VIENT DU RELEVÉ porte l'identifiant que RoomPlan lui a donné — un
 * UUID, suffixé quand un étage ou un découpage l'a repris. Ce qui a été
 * tracé ou posé à la main porte le nôtre (`mur-`, `cl-`, `mb-`…).
 */
export function duReleve(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(id);
}

/**
 * Le groupe (`roomId`) que portent les murs d'une pièce, s'ils en portent un
 * — celui du plus grand nombre. Une pièce scannée n'en a pas : rien.
 */
function groupeDesMurs(murs: { roomId?: string }[]): { roomId?: string } {
  const compte = new Map<string, number>();
  for (const w of murs) if (w.roomId) compte.set(w.roomId, (compte.get(w.roomId) ?? 0) + 1);
  let roomId: string | undefined;
  let max = 0;
  for (const [id, k] of compte) if (k > max) [roomId, max] = [id, k];
  return roomId ? { roomId } : {};
}

/**
 * LA HAUTEUR D'UNE PIÈCE NEUVE : celle de SON niveau — revue « Léa » : les
 * pièces dessinées à l'étage prenaient la hauteur du rez-de-chaussée (le
 * premier mur du plan). Sans mur à ce niveau, celle du plan ; sans plan,
 * 2,50 m.
 */
function hauteurDuNiveau(walls: WallSeg[], n: number): number {
  return (walls.find((w) => w.type === 'wall' && niveauDe(w) === n) ?? walls[0])?.height ?? 2.5;
}

/** Le temps qu'un plan attend à la corbeille avant de s'effacer : 30 jours. */
export const CORBEILLE_MS = 30 * 24 * 3600 * 1000;

/** Les plans de la bibliothèque, hors corbeille. */
export const horsCorbeille = <T extends { corbeille?: number }>(saves: T[]): T[] =>
  saves.some((x) => x.corbeille) ? saves.filter((x) => !x.corbeille) : saves;

/**
 * COUPER UN NOM SANS CASSER UN CARACTÈRE — revue « Hugo » : la coupe à 40
 * laissait la moitié d'un émoji (`\ud83d` orphelin).
 */
export function couperLeNom(nom: string, max: number): string {
  const lettres = Array.from(nom);
  return lettres.length <= max ? nom : lettres.slice(0, max).join('').trimEnd();
}

/**
 * UN NOM DE PIÈCE QUE PERSONNE NE PORTE ENCORE — revues « Hugo » et
 * « Inès ». On comptait les homonymes au lieu de chercher un rang libre
 * (« Chambre, Bureau, Chambre 3, Chambre 3 », une « Chambre 4 » sans 2 ni
 * 3), la coupe à 40 venait après le numéro (deux noms longs identiques),
 * et deux gabarits « Salle de bains » le restaient. Le premier rang libre,
 * et le numéro après la coupe.
 */
export function nomDePieceLibre(nom: string, pris: string[], max = 40): string {
  const propre = couperLeNom(nom.trim(), max);
  if (!propre) return '';
  const deja = new Set(pris.map((x) => x.trim().toLowerCase()));
  if (!deja.has(propre.toLowerCase())) return propre;
  const base = propre.replace(/ \d+$/, '');
  for (let k = 2; ; k++) {
    const suffixe = ` ${k}`;
    const essai = `${couperLeNom(base, max - suffixe.length)}${suffixe}`;
    if (!deja.has(essai.toLowerCase())) return essai;
  }
}

/**
 * Un nom de plan que personne ne porte encore : « Version A », sinon
 * « Version A — version 2 », « — version 3 »…
 */
export function nomDeVersion(nom: string, pris: string[], max = NOM_PLAN_MAX): string {
  const deja = new Set(pris.map((x) => x.trim().toLowerCase()));
  /*
    SOIXANTE SIGNES, SUFFIXE COMPRIS — relevé « bug-données » : la copie d'un
    plan au nom de 60 signes en portait 68 (« … (copie) »), puis 80 avec
    « — version 2 ». La base se coupe AVANT le numéro, comme pour les pièces
    (voir `nomDePieceLibre`).
  */
  const propre = couperLeNom(nom.trim(), max);
  if (!deja.has(propre.toLowerCase())) return propre;
  const base = propre.replace(/ — version \d+$/, '');
  const essai = (k: number) => {
    const suffixe = ` — version ${k}`;
    return `${couperLeNom(base, max - suffixe.length)}${suffixe}`;
  };
  let k = 2;
  while (deja.has(essai(k).toLowerCase())) k++;
  return essai(k);
}

/**
 * LE NOM D'UN PLAN NEUF : « Plan du 29 déc. », puis « Plan 2 du … ».
 *
 * Il devenait « Plan du 29/12/2026 — version 2 » : ce n'est pas une version du
 * premier, c'est un autre logement — et, coupés au même endroit dans la liste
 * et sur l'accueil, les deux se lisaient pareil. Le numéro passe devant.
 */
export function nomDuJour(jour: string, pris: string[]): string {
  const deja = new Set(pris.map((x) => x.trim().toLowerCase()));
  let k = 1;
  const essai = () => (k === 1 ? `Plan du ${jour}` : `Plan ${k} du ${jour}`);
  while (deja.has(essai().toLowerCase())) k++;
  return essai();
}

/**
 * LE NOM D'UNE COPIE : « Copie de X », puis « Copie 2 de X ».
 *
 * « X (copie) » se coupait dans la liste juste avant le mot qui distinguait :
 * la copie et l'original se lisaient pareil. Ce qui distingue passe devant,
 * comme pour un plan neuf. Une copie de copie reste « Copie … de X » : on
 * retire le préfixe, et les fins de nom des versions d'avant (« (copie) »,
 * « — version 2 »). Le nom d'origine se coupe pour laisser sa place au préfixe.
 */
export function nomDeCopie(nom: string, pris: string[], max = NOM_PLAN_MAX, mot = 'Copie'): string {
  const deja = new Set(pris.map((x) => x.trim().toLowerCase()));
  const base = nom
    .trim()
    .replace(/^(?:Copie|Retouches) (?:\d+ )?de (\S.*)$/, '$1')
    .replace(/^(.*\S) — version \d+$/, '$1')
    .replace(/^(.*\S) \(copie\)$/, '$1');
  const essai = (k: number) => {
    const prefixe = k === 1 ? `${mot} de ` : `${mot} ${k} de `;
    return `${prefixe}${couperLeNom(base, max - prefixe.length)}`;
  };
  let k = 1;
  while (deja.has(essai(k).toLowerCase())) k++;
  return essai(k);
}

/**
 * UN APPAREIL DE PLAFOND BOUGE AVEC SON TRACÉ — le ruban LED n'est pas un
 * point : quand la pièce glisse, se recadre ou tourne, chaque point de son
 * tracé suit le même chemin que son ancre.
 */
function avecSaTrace(cl: CeilingFixture, f: (p: Pt) => Pt): CeilingFixture {
  return cl.trace ? { ...cl, at: f(cl.at), trace: cl.trace.map(f) } : { ...cl, at: f(cl.at) };
}

/**
 * Pièce à laquelle rattacher un point. Un meuble plaqué contre un mur — une
 * télé, une étagère — a souvent son centre HORS du contour : on prend alors
 * la pièce la plus proche, et non la première venue.
 */
function roomIndexAt(p: { x: number; z: number }, outlines: Pt[][]): number {
  const inside = outlines.findIndex(
    (o) => o.length >= 3 && pointInPolygon(p, o),
  );
  if (inside >= 0) return inside;
  let best = 0;
  let bestD = Infinity;
  outlines.forEach((o, i) => {
    for (let a = 0, b = o.length - 1; a < o.length; b = a++) {
      const d = pointOnSeg(p, o[b], o[a]).dist;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  });
  return best;
}

/**
 * LE CAISSON SOUS PLAFOND RESTE COLLÉ AU PLAFOND — quand la hauteur d'une
 * pièce change, ses caissons (voir `geometry/caisson`) remontent ou
 * descendent avec lui : leur dessus se pose au sol de ses murs plus la
 * hauteur tapée. `hauteur(roomId)` : la nouvelle hauteur, `null` pour une
 * pièce qui ne change pas.
 */
function recollerLesCaissons(
  objects: ObjectData[],
  walls: WallSeg[],
  rooms: { id: string; wallIds?: string[] }[],
  hauteur: (roomId: string) => number | null,
): ObjectData[] {
  let change = false;
  const out = objects.map((o) => {
    if (!estUnCaisson(o) || !o.roomId) return o;
    const h = hauteur(o.roomId);
    if (h === null) return o;
    const ids = new Set(rooms.find((r) => r.id === o.roomId)?.wallIds ?? []);
    const siens = walls.filter((w) => ids.has(w.id));
    if (siens.length === 0) return o;
    const sol = Math.min(...siens.map((w) => w.yCenter - w.height / 2));
    const t = [...o.transform];
    t[13] = sol + h - o.height / 2;
    if (Math.abs(t[13] - o.transform[13]) < 1e-9) return o;
    change = true;
    return { ...o, transform: t };
  });
  return change ? out : objects;
}

/**
 * LES COTES DU BÂTIMENT COURANT, par nature de menuiserie.
 *
 * Une ouverture posée à la main prenait 60 % de la longueur du mur et 85 %
 * de sa hauteur : sur un mur de cinq mètres, une baie de trois mètres sur
 * deux dix. Ce ne sont les proportions d'aucune menuiserie — c'était un
 * trou, à recoter entièrement à la main.
 *
 * On pose donc ce qu'un électricien retrouve sur neuf chantiers sur dix :
 * le passage de circulation 83, la fenêtre à allège 95. Rien ici n'est un
 * réglage d'application : ce sont des cotes de catalogue, un point de
 * départ qu'on corrige au bandeau quand le mètre dit autre chose.
 */
export const COTES_MENUISERIE: Record<
  'door' | 'window' | 'opening',
  { largeur: number; hauteur: number; allege: number }
> = {
  door: { largeur: 0.83, hauteur: 2.04, allege: 0 },
  window: { largeur: 1.2, hauteur: 1.15, allege: 0.95 },
  // Une baie libre est un passage : la largeur d'une porte double moins un
  // dormant, et la hauteur d'un linteau de circulation.
  opening: { largeur: 0.9, hauteur: 2.1, allege: 0 },
};

/**
 * L'APPAREILLAGE SUIT SON MUR — enquête des gestes : la cote d'un appareil
 * (`along`) se compte depuis le bout `a` de son mur ; tirer ce bout, taper
 * une longueur, tourner ou pousser le mur faisait glisser toutes ses prises
 * (sept prises de cuisine décalées de 30 cm, un RJ sorti du logement),
 * pendant que les menuiseries restaient calées sur le bout FIXE
 * (`reporterOuverture`). Même règle ici : la cote se garde depuis le bout
 * qui n'a pas bougé ; si le mur raccourci ne la loge plus, depuis le coin
 * déplacé — une prise sous la fenêtre ne passe pas dans la chambre.
 */
export function appareilsQuiSuivent(avant: WallSeg[], apres: WallSeg[], fixtures: Fixture[], fixturesAvant?: Fixture[]): Fixture[] {
  const avantDe = new Map(avant.map((w) => [w.id, w]));
  const apresDe = new Map(apres.map((w) => [w.id, w]));
  // Ce que le geste a déjà recalé lui-même ne se recale pas deux fois.
  const intacts = fixturesAvant ? new Map(fixturesAvant.map((f) => [f.id, f])) : null;
  const meme = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z) < 1e-6;
  let change = false;
  const out = fixtures.map((f) => {
    if (intacts && intacts.get(f.id) !== f) return f;
    const w0 = avantDe.get(f.wallId);
    const w1 = apresDe.get(f.wallId);
    if (!w0 || !w1 || w0 === w1) return f;
    const l1 = Math.hypot(w0.b.x - w0.a.x, w0.b.z - w0.a.z);
    const l2 = Math.hypot(w1.b.x - w1.a.x, w1.b.z - w1.a.z);
    if (l1 < 1e-6 || l2 < 1e-6) return f;
    const aFixe = meme(w0.a, w1.a);
    const bFixe = meme(w0.b, w1.b);
    let along = f.along;
    if (aFixe !== bFixe) {
      const dFixe = aFixe ? f.along : l1 - f.along;
      const dMobile = l1 - dFixe;
      // Le mur raccourci ne la loge plus : elle garde sa distance au coin
      // qui a bougé (« à 28 cm de l'angle » le reste).
      const tient = dFixe <= l2 - Math.min(dMobile, 0.1);
      const depuisLeFixe = tient ? dFixe : l2 - dMobile;
      along = aFixe ? depuisLeFixe : l2 - depuisLeFixe;
    }
    along = Math.min(l2, Math.max(0, along));
    if (Math.abs(along - f.along) < 1e-9) return f;
    change = true;
    return { ...f, along };
  });
  return change ? out : fixtures;
}

/**
 * LA FACE DEHORS S'ARRÊTE OÙ S'ARRÊTE LE MUR : à un angle, elle passe devant le bout
 * du mur voisin. Celui-ci retiré, l'appareil posé là restait en l'air ; il revient au bord.
 */
function surLeurFace(walls: WallSeg[], fixtures: Fixture[]): Fixture[] {
  return fixtures.map((f) => {
    const w = walls.find((x) => x.id === f.wallId);
    if (!w || (f.along >= 0 && f.along <= segLength(w))) return f;
    const face = wallFace(w, wallQuads(walls.filter((x) => niveauDe(x) === niveauDe(w))).get(w.id), f.side);
    const x = faceX(face, f.along);
    return x >= 0 && x <= face.len ? f : { ...f, along: fromFaceX(face, Math.max(0, Math.min(face.len, x))) };
  });
}

/**
 * LES MENUISERIES DES MURS VOISINS SUIVENT AUSSI — enquête des gestes :
 * tourner le mur nord du séjour de 5° faisait pivoter le mur de la chambre
 * qui lui est accroché, mais sa fenêtre restait sur l'ancienne ligne, à
 * 14 cm du mur. Chaque geste range les baies de SON mur ; celles d'un mur
 * voisin entraîné, que le geste n'a pas touchées et qu'aucun mur ne porte
 * plus, se reportent depuis le bout resté fixe (`reporterOuverture`), ou
 * glissent avec lui s'il a été translaté d'un bloc.
 */
export function ouverturesQuiSuivent(avant: WallSeg[], apres: WallSeg[], ouverturesAvant: WallSeg[], ouvertures: WallSeg[]): WallSeg[] {
  const apresDe = new Map(apres.map((w) => [w.id, w]));
  const intactes = new Map(ouverturesAvant.map((o) => [o.id, o]));
  const meme = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z) < 1e-6;
  const ecart = (o: WallSeg, w: WallSeg) => Math.max(pointOnSeg(o.a, w.a, w.b).dist, pointOnSeg(o.b, w.a, w.b).dist);
  let change = false;
  const out = ouvertures.map((o) => {
    if (intactes.get(o.id) !== o) return o;
    const n = niveauDe(o);
    const hote = murDeLOuverture(o, avant.filter((w) => niveauDe(w) === n));
    if (!hote) return o;
    const w1 = apresDe.get(hote.id);
    if (!w1 || w1 === hote || (meme(w1.a, hote.a) && meme(w1.b, hote.b))) return o;
    const tolere = ecart(o, hote) + 0.01;
    if (apres.some((w) => w.type === 'wall' && niveauDe(w) === n && ecart(o, w) <= tolere)) return o;
    const aFixe = meme(w1.a, hote.a);
    const bFixe = meme(w1.b, hote.b);
    let suite: WallSeg | null = null;
    if (aFixe !== bFixe) suite = reporterOuverture(o, hote, w1, aFixe ? 'a' : 'b');
    else {
      const da = { x: w1.a.x - hote.a.x, z: w1.a.z - hote.a.z };
      const db = { x: w1.b.x - hote.b.x, z: w1.b.z - hote.b.z };
      if (Math.hypot(da.x - db.x, da.z - db.z) < 1e-6) {
        suite = { ...o, a: { x: o.a.x + da.x, z: o.a.z + da.z }, b: { x: o.b.x + da.x, z: o.b.z + da.z } };
      }
    }
    if (!suite) return o;
    change = true;
    return suite;
  });
  return change ? out : ouvertures;
}

/**
 * LES MURS D'ACCENT D'UNE PIÈCE, sur ses murs d'aujourd'hui : par leur
 * identifiant, ou à défaut par leur place (le graphe recousu, le passage de
 * plus ont pu les renommer).
 */
function accentsRepris(
  accents: Record<string, string>,
  siens: string[],
  avant: WallSeg[],
  apres: WallSeg[],
): Record<string, string> | undefined {
  const out: Record<string, string> = {};
  for (const [id, cle] of Object.entries(accents)) {
    if (siens.includes(id)) {
      out[id] = cle;
      continue;
    }
    const vieux = avant.find((w) => w.id === id);
    if (!vieux) continue;
    const m = { x: (vieux.a.x + vieux.b.x) / 2, z: (vieux.a.z + vieux.b.z) / 2 };
    const neuf = apres.find((w) => siens.includes(w.id) && pointOnSeg(m, w.a, w.b).dist < 0.05);
    if (neuf) out[neuf.id] = cle;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Mur le plus proche d'une ouverture, et à quelle distance — sur SON niveau :
 * le recalage superpose les murs des étages, et la fenêtre d'une pièce
 * retirée au rez restait accrochée au mur de l'étage (enquête des gestes).
 */
function nearestWall(o: WallSeg, walls: WallSeg[]): { dist: number; id?: string } {
  const mid = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
  const n = niveauDe(o);
  let dist = Infinity;
  let id: string | undefined;
  for (const w of walls) {
    if (niveauDe(w) !== n) continue;
    const d = pointOnSeg(mid, w.a, w.b).dist;
    if (d >= dist) continue;
    dist = d;
    id = w.id;
  }
  return { dist, id };
}

/**
 * CE QUE LES MENUISERIES OCCUPENT DÉJÀ SUR UN MUR — en distances depuis son
 * début `a`, triées. Une ouverture compte si elle est posée sur la ligne du
 * mur (à 15 cm près), à son niveau.
 */
function occupeesSurLeMur(mur: WallSeg, openings: WallSeg[]): [number, number][] {
  const L = segLength(mur);
  if (L < 1e-6) return [];
  const u = { x: (mur.b.x - mur.a.x) / L, z: (mur.b.z - mur.a.z) / L };
  const t = (p: Pt) => (p.x - mur.a.x) * u.x + (p.z - mur.a.z) * u.z;
  const d = (p: Pt) => Math.abs((p.x - mur.a.x) * -u.z + (p.z - mur.a.z) * u.x);
  const out: [number, number][] = [];
  for (const o of openings) {
    if (niveauDe(o) !== niveauDe(mur)) continue;
    if (d(o.a) > 0.15 || d(o.b) > 0.15) continue;
    const t0 = Math.min(t(o.a), t(o.b));
    const t1 = Math.max(t(o.a), t(o.b));
    if (t1 < 0 || t0 > L) continue;
    out.push([t0, t1]);
  }
  return out.sort((x, y) => x[0] - y[0]);
}

/** Le bout de l'ouverture au-delà duquel le mur laisse le plus de place. */
const coteLibre = (o: WallSeg, murs: WallSeg[], openings: WallSeg[]): 'a' | 'b' => {
  const place = placeDuPanneau(o, murs, openings.filter((x) => niveauDe(x) === niveauDe(o)));
  return place.b > place.a ? 'b' : 'a';
};

/** Les champs vides ne s'écrivent pas sur une ouverture neuve. */
const sansVides = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

/**
 * REMET LE BLANC D'APLOMB SUR TOUT UN RELEVÉ.
 *
 * Relevé du patron : « mon mur blanc devient marron ». Le relevé est fidèle
 * — une caméra ne voit pas une couleur, elle voit une couleur ÉCLAIRÉE — et
 * c'est justement pour ça qu'il faut le corriger avant de le montrer.
 *
 * ICI ET PAS AU RENDU : la 3D, le plan 2D, le PDF et l'export lisent tous
 * les mêmes champs. Corrigé une fois à l'arrivée du scan, tout le monde voit
 * la même chose, et personne n'a à se souvenir d'appliquer un gain.
 */
function blancsDAplomb<
  W extends { color?: string; texture?: SurfaceTexture },
  O extends { color?: string; texture?: SurfaceTexture },
>(walls: W[], objects: O[]): { walls: W[]; objects: O[] } {
  return equilibrerLaScene({ walls, objects });
}

/** Relevés de sol indexés par pièce, tels que `buildScene` les attend. */
export function floorsOf(
  rooms: RoomEntry[],
): Record<string, FloorData | null | undefined> {
  const out: Record<string, FloorData | null | undefined> = {};
  for (const r of rooms) out[r.id] = r.floor;
  return out;
}

/** Scans enregistrés avant le multi-pièces : une seule pièce, implicite. */
/**
 * DÉSENCHÊTRE LE MOBILIER D'UN RELEVÉ.
 *
 * Appelé à l'ouverture d'un scan, une fois pour toutes : deux meubles que le
 * scanner a fait se traverser sont écartés du strict nécessaire. Voir
 * `separerMeubles` pour les trois garde-fous — chevauchement franc seulement,
 * le plus petit cède, jamais plus que la pénétration.
 *
 * C'est une modification du relevé, demandée en connaissance de cause : sur le
 * modèle, une table qui traverse un canapé coûte plus cher en crédibilité
 * qu'un meuble déplacé de trois centimètres.
 */
function separerLeMobilier(
  objects: ObjectData[],
  /*
    NIVEAU PAR NIVEAU — revue « Nadia » : à la réouverture d'une maison,
    les meubles des deux étages, recalés l'un au-dessus de l'autre, se
    poussaient mutuellement. Le WC du bas reculait de 68 cm, le lit de la
    chambre traversait la façade, et la retouche suivante l'enregistrait.
    Avec ses pièces, chaque étage ne se sépare que de lui-même.
  */
  rooms?: readonly { id: string; niveau?: number }[],
): ObjectData[] {
  if (rooms && objects.length >= 2) {
    const niveauDuMeuble = (o: ObjectData) => niveauDe(rooms.find((r) => r.id === o.roomId));
    const niveaux = [...new Set(objects.map(niveauDuMeuble))];
    if (niveaux.length > 1) {
      const suite = objects.map((o) => o);
      for (const n of niveaux) {
        const indices = objects.map((o, i) => (niveauDuMeuble(o) === n ? i : -1)).filter((i) => i >= 0);
        const separes = separerLeMobilier(indices.map((i) => objects[i]));
        indices.forEach((i, k) => {
          suite[i] = separes[k];
        });
      }
      return suite;
    }
  }
  if (objects.length < 2) return objects;
  const bouges = separerMeubles(
    objects.map((o) => ({
      category: o.category,
      cx: o.transform[12],
      cz: o.transform[14],
      width: o.width,
      depth: o.depth,
      yaw: Math.atan2(o.transform[2], o.transform[0]),
      y0: o.transform[13] - o.height / 2,
      y1: o.transform[13] + o.height / 2,
    })),
  );
  if (bouges.length === 0) return objects;
  const suite = objects.map((o) => o);
  for (const b of bouges) {
    const o = suite[b.index];
    const t = [...o.transform];
    t[12] += b.dx;
    t[14] += b.dz;
    suite[b.index] = { ...o, transform: t };
  }
  return suite;
}

/** Un rangement du relevé sur un plan gardé, étage par étage, et pour les seuls meubles relevés : ce qu'on a posé à la main ne se découpe pas. */
function meublesRanges(objects: ObjectData[], walls: WallSeg[], rooms: readonly { id: string; niveau?: number }[], ranger: typeof rangerLeReleve<ObjectData>): ObjectData[] {
  const etage = (o: ObjectData) => niveauDe(rooms.find((r) => r.id === o.roomId));
  let out = objects;
  for (const n of new Set(objects.map(etage))) {
    const ici = out.filter((o) => etage(o) === n && duReleve(o.id));
    const ranges = ranger(ici, walls.filter((w) => niveauDe(w) === n));
    if (ranges === ici) continue;
    const avant = new Set(ici);
    out = [...out.filter((o) => !avant.has(o)), ...ranges];
  }
  return out;
}

/**
 * LA VERSION DU FORMAT DES PLANS — relevé « bug-fluidité » : à chaque
 * lancement, toutes les migrations se rejouaient sur chaque plan (éclats,
 * découpage des pièces pour les baies vitrées, portes d'angle). Deux cents
 * plans, près de deux secondes de fil JavaScript bloqué, l'accueil affiché
 * mais sourd au doigt.
 *
 * Un plan migré porte désormais `schema: SCHEMA_PLAN`, et le chargement
 * suivant saute les migrations géométriques. À AUGMENTER À CHAQUE MIGRATION
 * AJOUTÉE À `migrateSave` : c'est ce qui la fait jouer sur les plans déjà
 * estampillés.
 */
export const SCHEMA_PLAN = 4;

/** Un point du plan : deux coordonnées qui sont des nombres. */
function pointSain(p: unknown): boolean {
  if (!p || typeof p !== 'object') return false;
  const q = p as { x?: unknown; z?: unknown };
  return Number.isFinite(q.x) && Number.isFinite(q.z);
}

/** Un mur ou une ouverture qu'on peut dessiner : deux extrémités lisibles. */
function segmentSain(x: unknown): boolean {
  if (!x || typeof x !== 'object') return false;
  const w = x as { a?: unknown; b?: unknown };
  return pointSain(w.a) && pointSain(w.b);
}

/** Un meuble qu'on peut poser : une matrice de 16 nombres et trois cotes. */
function meubleSain(x: unknown): boolean {
  if (!x || typeof x !== 'object') return false;
  const o = x as { transform?: unknown; width?: unknown; height?: unknown; depth?: unknown };
  return (
    Array.isArray(o.transform) &&
    o.transform.length >= 16 &&
    o.transform.every((v) => Number.isFinite(v)) &&
    Number.isFinite(o.width) &&
    Number.isFinite(o.height) &&
    Number.isFinite(o.depth)
  );
}

/** Une pièce : un objet qui porte son identifiant. */
function pieceSaine(x: unknown): boolean {
  return !!x && typeof x === 'object' && typeof (x as { id?: unknown }).id === 'string';
}

/**
 * LES ÉLÉMENTS ABÎMÉS S'EN VONT, LE PLAN RESTE — relevé « bug-données » : un
 * seul mur sans extrémité faisait lever la migration, et le plan ENTIER,
 * seize murs sains compris, disparaissait de la bibliothèque sans un mot
 * (« Aucun plan enregistré »). On écarte le mur, l'ouverture, le meuble ou
 * la pièce illisible ; le reste du relevé s'ouvre. Rend la même liste quand
 * rien n'est à écarter.
 */
function elementsSains<T>(liste: T[] | undefined, sain: (x: unknown) => boolean): T[] | undefined {
  if (!Array.isArray(liste)) return liste;
  return liste.every(sain) ? liste : liste.filter(sain);
}

/**
 * UN CONTENU RÉPARÉ : ce qui peut se relire se relit (`redevenirLisible`), ce
 * qui reste illisible est écarté, aucun numéro n'est porté deux fois
 * (`sansDoublon`), et chaque pièce a ses murs (`remettreLesMurs`). Sain, il
 * ressort le même objet.
 */
function contenuSain<C extends Partial<Pick<SavedScan, 'walls' | 'openings' | 'objects' | 'rooms'>>>(entree: C): C {
  const c = redevenirLisible(entree);
  const walls = elementsSains(c.walls, segmentSain);
  const openings = elementsSains(c.openings, segmentSain);
  const objects = elementsSains(c.objects, meubleSain);
  const rooms = elementsSains(c.rooms, pieceSaine);
  const memes = walls === c.walls && openings === c.openings && objects === c.objects && rooms === c.rooms;
  return remettreLesMurs(sansDoublon(memes ? c : { ...c, walls, openings, objects, rooms }));
}

/**
 * LE RELEVÉ INTERROMPU PASSE PAR LE MÊME TAMIS QUE LES PLANS — lecture
 * « robustesse » : un seul mur sans extrémité, et « Reprendre » tombait. Le
 * relevé était là, sans aucun moyen de l'ouvrir.
 */
function filetSain<C extends object>(entree: C): C {
  const s = { ...contenuSain(entree as Partial<BrouillonScan>) } as Record<string, unknown>;
  for (const champ of ['walls', 'openings', 'objects', 'rooms', 'fixtures', 'photos', 'ceiling', 'notes', 'mesures']) {
    const liste = s[champ];
    if (liste != null) s[champ] = Array.isArray(liste) ? liste.filter((x) => x != null) : [];
  }
  // Interrompu sous une version d'avant, ses murs ont pu tomber aussi. Sur un relevé d'aujourd'hui, `solRepare` ne trouve rien.
  return solRepare(s as Partial<BrouillonScan>, duReleve) as C;
}

/** Le plan porte-t-il déjà la version de ce format (ou d'un plus récent) ? */
function estampille(s: { schema?: unknown }, version = SCHEMA_PLAN): boolean {
  return typeof s.schema === 'number' && s.schema >= version;
}

function migrateSave(entree: SavedScan): SavedScan {
  // D'abord ce qui est abîmé, à chaque ouverture et quel que soit le format : voir `geometry/planRepare`.
  let brut = contenuSain(entree);
  if (brut.retouche?.plan) {
    const plan = contenuSain(brut.retouche.plan);
    if (plan !== brut.retouche.plan) brut = { ...brut, retouche: { ...brut.retouche, plan } };
  }
  // Déjà migré par cette version (ou une plus récente) : voir `SCHEMA_PLAN`.
  // UNE BORNE PAR RÉPARATION, jamais une pour deux : 1 la géométrie, 2 la cuisine, 3 la vasque et son meuble, 4 le sol des murs.
  const solRemis = estampille(brut, 4);
  const vasqueRangee = estampille(brut, 3);
  const cuisineRangee = estampille(brut, 2);
  // Les migrations d'avant, version 1 : les rejouer écarterait des meubles que l'on a rapprochés depuis à la main.
  const aJour = estampille(brut, 1);
  let s: SavedScan = brut;
  /*
    UN PLAN SANS NOM EN REÇOIT UN — relevé « bug-données » : un plan revenu
    sans `name` (sauvegarde bancale, ancien format) faisait lever
    « Dupliquer » et le tri par nom, qui lisent `name` comme un texte.
  */
  if (typeof s.name !== 'string') {
    s = { ...s, name: defaultName(new Date(typeof s.createdAt === 'number' ? s.createdAt : Date.now())) };
  }
  /*
    LES LISTES FACULTATIVES ABÎMÉES SONT ÉCARTÉES, PAS LE PLAN — relevé
    « bug-données » : des `photos` qui n'étaient pas une liste faisaient
    lever le ménage de `deleteSave`, qui parcourt les photos de TOUS les
    plans : plus aucune suppression ne passait. Les murs, eux, sont gardés
    par `planValide` ; une liste facultative illisible ne vaut pas qu'on
    cache tout le relevé — elle repart vide.
  */
  const facultatives = ['fixtures', 'photos', 'ceiling', 'notes', 'mesures'] as const;
  if (facultatives.some((champ) => s[champ] != null && !Array.isArray(s[champ]))) {
    const repare: SavedScan = { ...s };
    for (const champ of facultatives) {
      if (repare[champ] != null && !Array.isArray(repare[champ])) delete repare[champ];
    }
    s = repare;
  }
  // Une entrée vide ne dit rien de perdu, et faisait tomber l'écran du plan.
  for (const champ of facultatives) {
    const liste = s[champ] as unknown[] | undefined;
    if (liste?.some((x) => x == null)) s = { ...s, [champ]: liste.filter((x) => x != null) };
  }
  /*
    UNE LISTE QUI MANQUE EST UNE LISTE VIDE — testeur « robustesse » :
    l'accueil lit `walls`, `openings` et `objects` de TOUS les plans ; un seul
    plan à qui l'une manquait empêchait d'ouvrir l'app.
  */
  if (!s.walls || !s.openings || !s.objects) {
    s = { ...s, walls: s.walls ?? [], openings: s.openings ?? [], objects: s.objects ?? [] };
  }
  /*
    LES MIGRATIONS GÉOMÉTRIQUES — les seules qui coûtent : sautées pour un
    plan déjà à jour (voir `SCHEMA_PLAN`).
  */
  if (!aJour) {
    /*
      D'ABORD, LES BAIES D'AVANT PRENNENT LE NIVEAU DE LEUR MUR — tout ce qui
      suit se fait étage par étage (revue « Nadia »).

      LES BAIES D'AVANT PRENNENT LE NIVEAU DE LEUR MUR — revue « Léa » : posées
      à l'étage, elles n'en portaient aucun et se rangeaient au
      rez-de-chaussée. On ne tranche que quand un seul niveau a un mur sous la
      baie ; deux niveaux superposés au même endroit, on ne devine pas.
    */
    if ((s.openings ?? []).some((o) => o.niveau === undefined) && (s.walls ?? []).some((w) => niveauDe(w) !== NIVEAU_RDC)) {
      const murs = (s.walls ?? []).filter((w) => w.type === 'wall');
      let change = false;
      const baies = s.openings.map((o) => {
        if (o.niveau !== undefined) return o;
        const mid = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
        const niveaux = new Set(murs.filter((w) => pointOnSeg(mid, w.a, w.b).dist < 0.3).map((w) => niveauDe(w)));
        if (niveaux.size !== 1) return o;
        const n = [...niveaux][0];
        if (n === NIVEAU_RDC) return o;
        change = true;
        return { ...o, niveau: n };
      });
      if (change) s = { ...s, openings: baies };
    }
    /*
      LA BAIE VITRÉE D'UN PLAN D'AVANT, rangée parmi les portes : elle balayait
      le séjour d'un vantail de 2,40 m (voir `baiesVitrees`). Les contours sont
      ceux des pièces DE SON ÉTAGE : celles du dessous ne disent pas si elle
      donne dehors.
    */
    if ((s.openings ?? []).some((o) => o.type === 'door' && segLength(o) >= LARGEUR_DE_BAIE)) {
      const niveaux = [...new Set(s.openings.map((o) => niveauDe(o)))];
      let ouvertures = s.openings;
      for (const n of niveaux) {
        const murs = (s.walls ?? []).filter((w) => niveauDe(w) === n);
        const contours = roomParts(murs, (s.rooms ?? []).filter((r) => niveauDe(r) === n))
          .map((p) => p.surface?.pts ?? [])
          .filter((c) => c.length >= 3);
        const ici = ouvertures.filter((o) => niveauDe(o) === n);
        const revues = baiesVitrees(ici, murs, contours);
        if (revues !== ici) {
          const parId = new Map(revues.map((o) => [o.id, o]));
          ouvertures = ouvertures.map((o) => parId.get(o.id) ?? o);
        }
      }
      if (ouvertures !== s.openings) s = { ...s, openings: ouvertures };
    }
    /*
      LA PORTE D'UN PLAN D'AVANT, ENFONCÉE DANS LE MUR D'ANGLE — relevé du
      patron : « la porte est imbriquée dans le mur, cachant une partie ». Elle
      se dégage à l'ouverture du plan (voir `baiesHorsDesAngles`).
    */
    if ((s.openings ?? []).length > 0) {
      const recalees = baiesHorsDesAngles(s.openings, s.walls ?? []);
      if (recalees !== s.openings) s = { ...s, openings: recalees };
    }
  }
  /*
    LA PORTE DOUBLE RESTÉE OUVERTE PENDANT LE SCAN n'avait qu'un battant
    (voir `portesDoubles`). `open` ne vient que du scan : un choix à la main
    l'efface, et n'est donc jamais repris ici.
  */
  if (s.openings.some((o) => o.open === true && o.type === 'door')) {
    const openings = s.openings.map((o) => (o.open === true ? portesDoubles([o])[0] : o));
    if (openings.some((o, i) => o !== s.openings[i])) s = { ...s, openings };
  }
  if (!aJour && s.objects.length >= 2) {
    // Les meubles d'un vieux relevé se désenchevêtrent une fois, ici.
    const objects = separerLeMobilier(s.objects, Array.isArray(s.rooms) ? s.rooms : undefined);
    if (objects !== s.objects) s = { ...s, objects };
  }
  // Le sol d'abord : la cuisine et la salle d'eau comptent leurs hauteurs depuis le pied des murs.
  if (!solRemis) {
    // Les murs qu'une version d'avant avait reposés à zéro, loin de leur sol (voir `solRepare`) : le plan, et ses retouches, chacun sur ses propres témoins.
    s = solRepare(s, duReleve);
    const plan = s.retouche?.plan && solRepare(s.retouche.plan, duReleve);
    if (plan && plan !== s.retouche!.plan) s = { ...s, retouche: { ...s.retouche!, plan } };
  }
  /*
    LA CUISINE DÉCOUPÉE PAR UNE VERSION 2 OU 3 laissait le four hors de sa
    colonne et l'angle mal partagé. Elle se reprend sur un relevé que personne
    n'a retouché depuis : là seulement, aucun meuble n'a été rangé à la main.
  */
  const jamaisRetouche = !!s.cleDuReleve && s.createdAt === s.updatedAt && !s.retouche;
  if ((!cuisineRangee || (!solRemis && jamaisRetouche)) && s.objects.length >= 2) {
    // La cuisine d'un plan déjà fait : l'évier dans son meuble, l'appareil sous le même plan de travail (voir `rangerLaCuisine`).
    const objects = meublesRanges(s.objects, s.walls, Array.isArray(s.rooms) ? s.rooms : [], rangerLaCuisine);
    if (objects !== s.objects) s = { ...s, objects };
  }
  if (!vasqueRangee && s.objects.length >= 2) {
    // La vasque et son meuble d'un seul tenant (voir `rangerLaSalleDEau`), après la cuisine, qui garde ses éviers.
    const objects = meublesRanges(s.objects, s.walls, Array.isArray(s.rooms) ? s.rooms : [], rangerLaSalleDEau);
    if (objects !== s.objects) s = { ...s, objects };
  }
  const fixtures = Array.isArray(s.fixtures) ? s.fixtures : [];
  if (s.fixtures !== fixtures) s = { ...s, fixtures };
  // Un plan d'aujourd'hui peut n'avoir AUCUNE pièce (des murs tracés, pas
  // encore refermés) : lui en inventer une, sans nom, l'ajoutait au métré.
  if (!Array.isArray(s.rooms) || (s.rooms.length === 0 && !aJour)) {
    s = {
      ...s,
      rooms: [
        { id: DEFAULT_ROOM_ID, name: s.roomName ?? '', floor: s.floor ?? null },
      ],
    };
  }
  /*
    DEUX PIÈCES SOUS LE MÊME NUMÉRO — un tour en U ou en L tracé par-dessus une
    cloison en laissait, le 30/12/2026 : nommer l'une nommait l'autre, la
    retirer retirait les deux. La seconde reprend un numéro à elle, avec ce
    qu'elle contient.
  */
  if (new Set(s.rooms.map((r) => r.id)).size < s.rooms.length) {
    const vus = new Set<string>();
    const pris = new Set(s.rooms.map((r) => r.id));
    const neuves = new Set<string>();
    const rooms = s.rooms.map((r) => {
      if (!vus.has(r.id)) {
        vus.add(r.id);
        return r;
      }
      let k = 1;
      const nom = () => (niveauDe(r) === NIVEAU_RDC ? `room-${k}` : `room-${niveauDe(r)}-${k}`);
      while (pris.has(nom())) k++;
      const id = nom();
      pris.add(id);
      neuves.add(id);
      return { ...r, id };
    });
    const contours = roomParts(s.walls, rooms).filter((p) => neuves.has(p.roomId) && p.surface);
    const chez = <T extends { roomId?: string }>(x: T, q: Pt): T => {
      const p = contours.find((c) => vus.has(x.roomId ?? '') && pointInPolygon(q, c.surface!.pts));
      return p ? { ...x, roomId: p.roomId } : x;
    };
    s = {
      ...s,
      rooms,
      objects: s.objects.map((o) => chez(o, { x: o.transform[12], z: o.transform[14] })),
      ...(s.ceiling ? { ceiling: s.ceiling.map((x) => chez(x, x.at)) } : {}),
    };
  }
  /*
    LES MEUBLES D'UN PLAN DÉJÀ FAIT se décident à sa première ouverture, avec
    les pièces telles qu'elles s'appellent. Sans nouveau numéro de format : seul
    ce qui n'est pas décidé se lit, et les mêmes meubles donnent les mêmes noms.
  */
  const decides = deciderLesMeubles(s.objects, s.walls, s.rooms);
  if (decides !== s.objects) s = { ...s, objects: decides };
  // Ce que le catalogue posait en l'air au-dessus de son meuble le touche (voir `aHauteurDuPlateau`).
  const posees = aHauteurDuPlateau(s.objects, (o) => solSous({ walls: s.walls, rooms: s.rooms ?? [] }, o));
  if (posees !== s.objects) s = { ...s, objects: posees };
  /*
    ESTAMPILLÉ, IL NE SE MIGRE PLUS — un plan qui ne portait pas la version
    devient un nouvel objet : le chargement le voit et le réécrit une fois
    (voir `loadSaves`), et le lancement suivant saute tout ce qui précède.
  */
  return estampille(brut) ? s : { ...s, schema: SCHEMA_PLAN };
}

/**
 * DEUX MORCEAUX BOUT À BOUT, UN SEUL MUR : dessinés l'un et l'autre, ou coupés
 * dans le même. Deux murs que le scan a vus séparés restent séparés, avec leurs
 * images. `origine` : d'où vient une copie (voir `moveRoom`).
 */
const unSeulMur =
  (origine: (id: string) => string = (id) => id) =>
  (p: WallSeg, q: WallSeg): boolean => {
    const [x, y] = [origine(p.id), origine(q.id)];
    if (soucheDuMur(x) === soucheDuMur(y)) return true;
    return !duReleve(x) && !duReleve(y) && !p.texture && !q.texture && !p.orthos && !q.orthos;
  };

/**
 * UN TOUR QUI REPASSE SUR UN DE SES CÔTÉS N'A QU'UN MUR À CET ENDROIT — tirage
 * au sort, graine 918273 : partie d'un point, passée par un coin, la pièce
 * revenait à ce coin avant de se fermer, et deux murs se posaient l'un sur
 * l'autre. Chaque côté cède la place à ceux d'avant lui. Le mur longé deux fois
 * ne borde pas la pièce : il n'est à elle que s'il est dedans.
 */
function souderLeTour(murs: WallSeg[], neufs: WallSeg[], rooms: RoomEntry[], piece: RoomEntry, tour: Pt[]): { walls: WallSeg[]; rooms: RoomEntry[] } {
  let soude = { walls: murs, rooms: [...rooms, piece] };
  for (const w of neufs) soude = souderLesRecouvrements([...soude.walls, w], soude.rooms, new Set([w.id]));
  const milieu = (w: WallSeg): Pt => ({ x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 });
  const parId = new Map(soude.walls.map((w) => [w.id, w]));
  const siens = (soude.rooms[soude.rooms.length - 1].wallIds ?? []).filter((id) => parId.has(id));
  const passages = (id: string) => tour.filter((p, i) => pointOnSeg(milieu(parId.get(id)!), p, tour[(i + 1) % tour.length]).dist < 0.02).length;
  const bords = siens.filter((id) => passages(id) < 2);
  const contour = roomParts(soude.walls, [{ ...piece, wallIds: bords }])[0]?.surface?.pts;
  const wallIds = contour ? siens.filter((id) => bords.includes(id) || pointInPolygon(milieu(parId.get(id)!), contour)) : siens;
  return { walls: soude.walls, rooms: soude.rooms.map((r) => (r.id === piece.id ? { ...r, wallIds } : r)) };
}

/** Les murs déjà relevés gardent leur face quand une pièce se colle derrière (`tenirLesFaces`). */
const tenues = <T extends { walls: WallSeg[] }>(avant: WallSeg[], soude: T): T => ({
  ...soude,
  walls: tenirLesFaces(avant, soude.walls),
});

/**
 * CE QUI TIENT À UN MUR COUPÉ PASSE SUR SON MORCEAU — et rien d'autre ne bouge.
 *
 * `reprojectFixtures` prend le mur le plus proche, tous étages confondus. Dans
 * une maison dont les étages se superposent, tracer une pièce en bas y faisait
 * descendre toutes les prises du haut (juge de la stabilité).
 */
function surLesMorceaux<T extends { wallId: string }>(
  avant: WallSeg[],
  apres: WallSeg[],
  items: T[],
  faire: (vieux: WallSeg[], neufs: WallSeg[], items: T[]) => T[],
): T[] {
  if (avant === apres || items.length === 0) return items;
  const vieux = new Map(avant.map((w) => [w.id, w]));
  const restes = new Map(apres.map((w) => [w.id, w]));
  let change = false;
  const out = items.map((x) => {
    const v = vieux.get(x.wallId);
    if (!v || restes.get(x.wallId) === v) return x;
    change = true;
    return faire([v], apres.filter((w) => w.type === 'wall' && niveauDe(w) === niveauDe(v)), [x])[0];
  });
  return change ? out : items;
}

/** Le même mur, allongé ou glissé sur sa droite : ce qu'il porte reste où c'était, compté depuis son nouveau bout. */
function surLeSien<T extends { wallId: string }>(
  avant: WallSeg[],
  apres: WallSeg[],
  items: T[],
  faire: (vieux: WallSeg[], neufs: WallSeg[], items: T[]) => T[],
): T[] {
  if (avant === apres || items.length === 0) return items;
  const vieux = new Map(avant.map((w) => [w.id, w]));
  const neufs = new Map(apres.map((w) => [w.id, w]));
  return items.map((x) => {
    const [v, w] = [vieux.get(x.wallId), neufs.get(x.wallId)];
    return v && w && v !== w ? faire([v], [w], [x])[0] : x;
  });
}

/**
 * DÉCOLLÉE D'UN MUR RELEVÉ, UNE PIÈCE DESSINÉE GARDE SES COTES. Le trait d'un
 * mur relevé est la face de la voisine ; celui d'une pièce dessinée, l'axe. La
 * copie emportée redevient un axe, une demi-épaisseur plus près : sans cela,
 * une chambre de 3,00 m en faisait 3,07.
 */
function decollerDuReleve(murs: WallSeg[], miens: ReadonlySet<string>, copies: ReadonlySet<string>): WallSeg[] {
  const siens = murs.filter((w) => miens.has(w.id));
  if (!siens.some((w) => w.auNu && !copies.has(w.id))) return murs;
  const pts = siens.flatMap((w) => [w.a, w.b]);
  const c = { x: pts.reduce((t, p) => t + p.x, 0) / pts.length, z: pts.reduce((t, p) => t + p.z, 0) / pts.length };
  const pres = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z) < 0.02;
  // Chaque côté emporté, d'un coin à l'autre : ce qui le prolonge recule avec lui.
  const cotes = siens.flatMap((w) => {
    const L = segLength(w);
    if (w.auNu || !copies.has(w.id) || L < 1e-6) return [];
    const n = { x: -(w.b.z - w.a.z) / L, z: (w.b.x - w.a.x) / L };
    const hors = (p: Pt) => (p.x - w.a.x) * n.x + (p.z - w.a.z) * n.z;
    const k = (hors(c) > 0 ? 1 : -1) * (epaisseurDe(w) / 2);
    const bouts = [w.a, w.b];
    const murs2 = new Set([w.id]);
    for (let n0 = 0; n0 !== murs2.size; ) {
      n0 = murs2.size;
      for (const v of siens) {
        if (murs2.has(v.id) || Math.abs(hors(v.a)) > 0.02 || Math.abs(hors(v.b)) > 0.02) continue;
        if (!bouts.some((p) => pres(p, v.a) || pres(p, v.b))) continue;
        murs2.add(v.id);
        bouts.push(v.a, v.b);
      }
    }
    return [{ murs: murs2, bouts, v: { x: n.x * k, z: n.z * k } }];
  });
  if (cotes.length === 0) return murs;
  const suivre = (p: Pt): Pt => {
    // Deux morceaux d'un même côté ne poussent leur coin qu'une fois.
    const v = cotes
      .filter((q) => q.bouts.some((b) => pres(b, p)))
      .map((q) => q.v)
      .filter((q, i, tous) => tous.findIndex((r) => pres(r, q)) === i);
    return { x: p.x + v.reduce((t, q) => t + q.x, 0), z: p.z + v.reduce((t, q) => t + q.z, 0) };
  };
  const recules = new Set(cotes.flatMap((q) => [...q.murs]));
  return murs.map((w) => (miens.has(w.id) ? { ...w, a: suivre(w.a), b: suivre(w.b), ...(recules.has(w.id) ? { auNu: true } : {}) } : w));
}

/**
 * COMMENT TENIR UNE MESURE TAPÉE, dans l'ordre : chaque pièce pousse les siennes ; la ligne
 * avance d'un bloc (`avancerLaLigne`) ; seule la pièce réglée bouge, et la voisine lâche la ligne.
 */
type Facon = 'pousser' | 'bloc' | 'lacher';
/** Ce qu'un bord poussé déplace. */
type Pose = Pick<
  ScanState,
  'walls' | 'rooms' | 'openings' | 'fixtures' | 'photos' | 'notes' | 'mesures' | 'objects' | 'ceiling'
>;

/**
 * UN BORD DE PIÈCE POUSSÉ, ET TOUT CE QUI VA AVEC (voir `geometry/retailler`).
 * Les voisines poussées emportent leurs portes, leurs prises, leurs meubles,
 * leur plafond, leurs notes : comme au doigt (`moveRoom`).
 */
function pousserUnBord(e: Pose, roomId: string, k: Axe, bord: 1 | -1, delta: number, ensemble?: ReadonlySet<string>): Pose | null {
  const pas = retaillerUnBord(e.walls, e.rooms, roomId, k, bord, delta, ensemble);
  if (!pas) return null;
  const { poussees, partis, copies, deplaces, etires, coupes, enDeux, de } = pas;
  const glisse = (q: Pt): Pt => ({ x: q.x + de.x, z: q.z + de.z });

  // Ce qui était de part et d'autre d'un coin parti ne fait plus qu'un mur.
  const bougeaient = new Set(e.rooms.filter((r) => r.id === roomId || poussees.has(r.id)).flatMap((r) => r.wallIds ?? []));
  const anciens = new Map(e.walls.map((w) => [w.id, w]));
  const coins = [...e.walls.filter((w) => bougeaient.has(w.id)), ...coupes.filter((w) => anciens.get(w.id) !== w)];
  const net = tenues(e.walls, recollerApresRetrait(pas.walls, pas.rooms, coins));
  const enDessous = new Map(coupes.map((w) => [w.id, w]));

  // La prise d'une face suit sa pièce, sur la copie qu'elle emporte.
  const aQui = e.fixtures.length > 0 ? pieceDesAppareils(e) : new Map<string, string>();
  const surSaCopie = <T extends { id: string; wallId: string }>(x: T): T => {
    const c = copies.get(x.wallId);
    return c?.pour.has(aQui.get(x.id) ?? '') ? { ...x, wallId: c.id } : x;
  };
  const suivre = <T extends { id: string; wallId: string }>(
    items: T[],
    faire: (vieux: WallSeg[], neufs: WallSeg[], items: T[]) => T[],
    surPlace: (vieux: WallSeg[], neufs: WallSeg[], items: T[]) => T[],
  ): T[] => {
    if (items.length === 0) return items;
    const poses = surPlace(deplaces, etires, items.map(surSaCopie));
    const tailles = poses.map((x) =>
      enDeux.has(x.wallId) || !enDessous.has(x.wallId)
        ? surLesMorceaux(etires, coupes, [x], faire)[0]
        : surPlace(etires, coupes, [x])[0],
    );
    return surLesMorceaux(coupes, net.walls, tailles, faire);
  };
  /*
    ELLE RESTE DANS SA PIÈCE : la prise du bout de mur qu'on a rogné revient sur
    le mur le plus proche de la même pièce. Laissée sur sa cloison, au-delà du
    nouveau coin, elle n'était plus chez personne.
  */
  const parId = new Map(net.walls.map((w) => [w.id, w]));
  const desSiens = new Map(net.rooms.map((r) => [r.id, r.wallIds ?? []]));
  const chezElle = (f: Fixture, apres: string | undefined): Fixture => {
    if (aQui.get(f.id) !== roomId || apres === roomId) return f;
    const siens = (desSiens.get(roomId) ?? []).flatMap((id) => parId.get(id) ?? []);
    const [la] = siens.length > 0 ? reprojectFixtures(net.walls, siens, [f]) : [f];
    return la;
  };
  const surAncres = (vieux: WallSeg[], neufs: WallSeg[], items: Pose['photos']) => surLeSien(vieux, neufs, items, reprojectAnchors);

  const n = niveauDe(e.rooms.find((r) => r.id === roomId));
  const contours =
    poussees.size > 0 && (e.notes.length > 0 || e.mesures.length > 0)
      ? roomParts(
          e.walls.filter((w) => niveauDe(w) === n),
          e.rooms.filter((r) => niveauDe(r) === n),
        )
          .filter((p) => poussees.has(p.roomId))
          .map((p) => p.surface?.pts ?? [])
          .filter((c) => c.length >= 3)
      : [];
  const auSol = (q: Pt) => contours.some((c) => pointInPolygon(q, c));
  const dedans = (q: Pt) => auSol(q) || contours.some((c) => c.some((p, i) => pointOnSeg(q, p, c[(i + 1) % c.length]).dist < 0.25));
  const murs = e.walls.filter((w) => w.type === 'wall' && niveauDe(w) === n);
  const fixtures = suivre(e.fixtures, reprojectFixtures, appareilsQuiSuivent);
  const logees =
    fixtures.length > 0 ? pieceDesAppareils({ fixtures, walls: net.walls, rooms: net.rooms }) : new Map<string, string>();
  /*
    LA PORTE DU BOUT ROGNÉ GLISSE LE LONG DE SON CÔTÉ, à sa largeur : le côté peut
    compter plusieurs murs, et le sien avoir disparu. Là où il y en a déjà une, elle s'en va avec son mur.
  */
  const aMoi = new Set(e.rooms.find((r) => r.id === roomId)?.wallIds ?? []);
  const aElleSeule = (w: WallSeg) => aMoi.has(w.id) && !e.rooms.some((r) => r.id !== roomId && r.wallIds?.includes(w.id));
  const loin = Math.min(...e.walls.filter((w) => aMoi.has(w.id)).flatMap((w) => [w.a[k] * bord, w.b[k] * bord])) * bord;
  const glissee = (o: WallSeg): WallSeg | null => {
    const [s, t] = [o.a[k], o.b[k]];
    const sort = Math.max(s * bord, t * bord) - pas.bord * bord;
    if (sort < 1e-6) return o;
    const l = Math.min(Math.abs(t - s), Math.abs(pas.bord - loin) * 0.9);
    const fin = Math.max(pas.bord * bord - Math.min(0.05, Math.abs(pas.bord - loin) * 0.05), loin * bord + l);
    const [pres, bout] = [(fin - l) * bord, fin * bord];
    const neuve = s * bord < t * bord ? { ...o, a: { ...o.a, [k]: pres }, b: { ...o.b, [k]: bout } } : { ...o, a: { ...o.a, [k]: bout }, b: { ...o.b, [k]: pres } };
    const prise = e.openings.some((v) => {
      if (v.id === o.id || niveauDe(v) !== n || horsDuMur(v, [neuve]) > segLength(v) + segLength(neuve)) return false;
      const [p, q] = [Math.min(v.a[k] * bord, v.b[k] * bord), Math.max(v.a[k] * bord, v.b[k] * bord)];
      const autre = k === 'x' ? 'z' : 'x';
      return Math.abs(v.a[autre] - o.a[autre]) < 0.15 && Math.abs(v.b[autre] - o.b[autre]) < 0.15 && p < fin && q > fin - l;
    });
    return prise ? null : neuve;
  };
  return {
    walls: net.walls,
    rooms: net.rooms.map((r) => {
      if (!r.accents) return r;
      const les = Object.entries(r.accents).map(([id, cle]) => [copies.get(id)?.pour.has(r.id) ? copies.get(id)!.id : id, cle]);
      return { ...r, accents: Object.fromEntries(les) as Record<string, string> };
    }),
    openings: e.openings.flatMap((o) => {
      const hote = niveauDe(o) === n ? murs.find((w) => perceeDans(o, w, murs)) : undefined;
      if (!hote) return [o];
      if (partis.has(hote.id)) return [{ ...o, a: glisse(o.a), b: glisse(o.b) }];
      return aElleSeule(hote) ? glissee(o) ?? [] : [o];
    }),
    fixtures: fixtures.map((f) => chezElle(f, logees.get(f.id))),
    photos: suivre(e.photos, reprojectAnchors, surAncres),
    notes: contours.length === 0 ? e.notes : e.notes.map((x) => (niveauDe(x) === n && auSol(x.at) ? { ...x, at: glisse(x.at) } : x)),
    mesures:
      contours.length === 0
        ? e.mesures
        : e.mesures.map((x) => (niveauDe(x) === n && dedans(x.a) && dedans(x.b) ? { ...x, a: glisse(x.a), b: glisse(x.b) } : x)),
    objects:
      poussees.size === 0
        ? e.objects
        : e.objects.map((o) =>
            poussees.has(roomOf(o) ?? '')
              ? { ...o, transform: o.transform.map((v, i) => (i === 12 ? v + de.x : i === 14 ? v + de.z : v)) }
              : o,
          ),
    ceiling:
      poussees.size === 0 ? e.ceiling : e.ceiling.map((cl) => (poussees.has(cl.roomId ?? '') ? avecSaTrace(cl, glisse) : cl)),
  };
}

/**
 * LA COTE TAPÉE POUSSE LA VOISINE, elle ne la rogne plus (choix 80) : comme
 * « Cotes », mais c'est toute la ligne du mur d'en bout qui avance, le refend
 * reste droit. Les pièces d'en deçà la suivent, celles d'au-delà partent d'un
 * bloc avec ce qu'elles contiennent.
 *
 * Si les pousser sépare deux pièces qui se touchaient (l'entrée qui passe sous le
 * séjour ET la chambre), la ligne avance avec tout ce qui lui tient, et le moins de
 * pièces possible changent de taille (`avancerLaLigne`).
 *
 * Sans rien, l'appelant garde l'ancienne règle (pièces coincées, de biais, ou qui en enveloppent une autre).
 */
function pousserLaLigne(
  e: Pose,
  tape: WallSeg,
  ligne: ReadonlySet<string>,
  depuis: Pt,
  u: Pt,
  delta: number,
  facon: Facon = 'pousser',
): Pose | null {
  const n = niveauDe(tape);
  const tours = (x: Pose) =>
    new Map(
      piecesSansNom(
        x.walls.filter((w) => niveauDe(w) === n),
        x.rooms.filter((r) => niveauDe(r) === n),
      ).map((p) => [p.roomId, p.surface]),
    );
  const avant = tours(e);
  // De quel côté de la ligne est chaque pièce qui la borde : un point juste à côté du mur le dit.
  const deca: RoomEntry[] = [];
  const dela: RoomEntry[] = [];
  for (const r of e.rooms) {
    const pts = avant.get(r.id)?.pts;
    if (niveauDe(r) !== n || !pts || pts.length < 3) continue;
    const bord = e.walls.find((w) => ligne.has(w.id) && r.wallIds?.includes(w.id) && segLength(w) > 0.02);
    if (!bord) continue;
    const m = { x: (bord.a.x + bord.b.x) / 2, z: (bord.a.z + bord.b.z) / 2 };
    (pointInPolygon({ x: m.x - u.x * 0.01, z: m.z - u.z * 0.01 }, pts) ? deca : dela).push(r);
  }
  const k: Axe = Math.abs(u.x) >= Math.abs(u.z) ? 'x' : 'z';
  const o: Axe = k === 'x' ? 'z' : 'x';
  if (Math.abs(u[o]) > 1e-3) return null;
  const sens = u[k] > 0 ? 1 : -1;
  const pas = delta * sens;
  const fixe = Math.hypot(tape.a.x - depuis.x, tape.a.z - depuis.z) < 1e-3 ? tape.b : tape.a;
  const but = { x: depuis.x + u.x * delta, z: depuis.z + u.z * delta };
  /*
    TOUT CE QUI EST AU-DELÀ PART D'UN BLOC, d'une cloison à l'autre : rien ne
    s'ouvre entre ces pièces-là. Sauf si l'une d'elles tient aussi à une pièce
    d'en deçà, ailleurs que par ce refend (un couloir en travers).
  */
  const ensemble = new Set(dela.map((r) => r.id));
  const enDeca = new Set(deca.map((r) => r.id));
  for (let taille = 0; taille !== ensemble.size; ) {
    taille = ensemble.size;
    for (const r of e.rooms) {
      if (ensemble.has(r.id) || enDeca.has(r.id) || niveauDe(r) !== n) continue;
      if (e.rooms.some((x) => ensemble.has(x.id) && x.wallIds?.some((id) => r.wallIds?.includes(id)))) ensemble.add(r.id);
    }
  }
  const retenu = e.rooms.some((r) => enDeca.has(r.id) && r.wallIds?.some((id) => !ligne.has(id) && e.rooms.some((x) => ensemble.has(x.id) && x.wallIds?.includes(id))));
  const siennes = e.rooms.filter((r) => r.wallIds?.includes(tape.id)).map((r) => r.id);
  if (facon === 'lacher') {
    const pose = deca.filter((r) => siennes.includes(r.id)).reduce<Pose | null>((x, r) => x && pousserUnBord(x, r.id, k, sens, pas), e);
    return pose && pose !== e ? enUnSeulMur({ ...pose, walls: facesRendues(e, pose.walls, pose.rooms) }, tape.id, fixe, but) : null;
  }
  const essais: (() => Pose | null)[] = [];
  if (deca.length > 0 && ensemble.size > 0 && !retenu) {
    const personne = new Set<string>();
    // En agrandissant, la première pousse et les autres suivent ; en rétrécissant, la dernière tire, les autres ont lâché.
    const meneuse = delta > 0 ? 0 : deca.length - 1;
    essais.push(() => deca.reduce<Pose | null>((x, r, i) => x && pousserUnBord(x, r.id, k, sens, pas, i === meneuse ? ensemble : personne), e));
  }
  // Sinon chacune pousse les siennes, comme « Cotes » ; l'une doit parfois lâcher la voisine avant que l'autre la tire à elle.
  for (const ordre of deca.length > 1 ? [deca, [...deca].reverse()] : deca.length > 0 ? [deca] : []) {
    essais.push(() => ordre.reduce<Pose | null>((x, r) => x && pousserUnBord(x, r.id, k, sens, pas), e));
  }
  for (const essai of facon === 'bloc' ? [] : essais) {
    let pose = essai();
    if (pose) pose = { ...pose, walls: facesRendues(e, pose.walls, pose.rooms) };
    const verdict = pose ? juste(pose) : 'non';
    if (verdict === 'personne') break;
    if (pose && verdict === 'oui' && !seDefait(e, pose, n, { enCours: true })) return enUnSeulMur(pose, tape.id, fixe, but);
  }
  return ligneQuiAvance(e, ligne, fixe, k, pas, new Set(deca.length > 0 ? siennes.filter((id) => enDeca.has(id)) : siennes));

  /** Chaque pièce est-elle à sa taille, celles d'en deçà à la cote, celles d'au-delà d'un bloc ? */
  function juste(pose: Pose): 'oui' | 'non' | 'personne' {
    const apres = tours(pose);
    const bornes = (pts: Pt[]) => (['x', 'z'] as const).flatMap((a) => [Math.min(...pts.map((p) => p[a])), Math.max(...pts.map((p) => p[a]))]);
    const ici = k === 'x' ? [0, 1] : [2, 3];
    const meneur = sens > 0 ? ici[1] : ici[0];
    let bougees = 0;
    for (const r of e.rooms) {
      const [s, t] = [avant.get(r.id), apres.get(r.id)];
      if (!s || s.pts.length < 3) continue;
      if (!t || t.pts.length < 3 || (s.exact && !t.exact)) return 'non';
      const ecarts = bornes(t.pts).map((v, i) => v - bornes(s.pts)[i]);
      const pareil = (voulu: (i: number) => number) => ecarts.every((d, i) => Math.abs(d - voulu(i)) < 2e-3);
      if (deca.includes(r)) {
        if (!pareil((i) => (i === meneur ? pas : 0))) return 'non';
        continue;
      }
      // Ni rognée ni agrandie : où elle était, ou poussée d'un bloc.
      const poussee = pareil((i) => (ici.includes(i) ? pas : 0));
      if (poussee) bougees++;
      if (Math.abs(s.area - t.area) > 0.01 || (!poussee && (dela.includes(r) || !pareil(() => 0)))) return 'non';
    }
    return bougees > 0 ? 'oui' : 'personne';
  }
}

/** La ligne avance sans rien séparer, ce qui part d'un bloc emporte ce qu'il contient. Voir `avancerLaLigne`. */
function ligneQuiAvance(e: Pose, ligne: ReadonlySet<string>, fixe: Pt, k: Axe, pas: number, mesurees: ReadonlySet<string>): Pose | null {
  const n = niveauDe(e.walls.find((w) => ligne.has(w.id)));
  const pris = avancerLaLigne(e, ligne, fixe, k, pas, mesurees);
  if (!pris || seDefait(e, { ...pris, rooms: e.rooms }, n, { enCours: true })) return null;
  const { walls, openings, blocs } = pris;
  const glisse = (p: Pt): Pt => ({ ...p, [k]: p[k] + pas });
  const sols = piecesSansNom(
    e.walls.filter((w) => niveauDe(w) === n),
    e.rooms.filter((r) => niveauDe(r) === n),
  ).flatMap((p) => (blocs.has(p.roomId) && p.surface ? [p.surface.pts] : []));
  const dedans = (x: { niveau?: number }, ...pts: Pt[]) => niveauDe(x) === n && sols.some((c) => pts.every((p) => pointInPolygon(p, c)));
  return {
    walls,
    openings,
    rooms: e.rooms,
    fixtures: appareilsQuiSuivent(e.walls, walls, e.fixtures),
    photos: surLeSien(e.walls, walls, e.photos, reprojectAnchors),
    notes: e.notes.map((x) => (dedans(x, x.at) ? { ...x, at: glisse(x.at) } : x)),
    mesures: e.mesures.map((x) => (dedans(x, x.a, x.b) ? { ...x, a: glisse(x.a), b: glisse(x.b) } : x)),
    objects: e.objects.map((o) =>
      blocs.has(roomOf(o) ?? '') ? { ...o, transform: o.transform.map((v, i) => (i === (k === 'x' ? 12 : 14) ? v + pas : v)) } : o,
    ),
    ceiling: e.ceiling.map((cl) => (blocs.has(cl.roomId ?? '') ? avecSaTrace(cl, glisse) : cl)),
  };
}

/**
 * DÉCOLLÉES PUIS RECOLLÉES, DEUX PIÈCES RETROUVENT LEUR CLOISON COMME ELLE ÉTAIT.
 * Le temps d'un pas, chacune avait la sienne, et sa face s'était figée d'un côté
 * (`tenirLesFaces`) : l'une des deux y perdait sept centimètres.
 */
function facesRendues(avant: Pick<Pose, 'walls' | 'rooms'>, walls: WallSeg[], rooms: RoomEntry[]): WallSeg[] {
  if (!walls.some((w) => w.faceTenue)) return walls;
  const cle = (w: WallSeg, rs: RoomEntry[]) => `${soucheDuMur(w.id)} ${rs.filter((r) => r.wallIds?.includes(w.id)).map((r) => r.id).sort().join('|')}`;
  const libres = new Map(avant.walls.filter((w) => !w.faceTenue).map((w) => [cle(w, avant.rooms), w]));
  return walls.map((w) => {
    const v = w.faceTenue ? libres.get(cle(w, rooms)) : undefined;
    return v ? { ...w, faceTenue: undefined, vu: v.vu } : w;
  });
}

/** Le mur qui part de `de` vers `vers`, sur cette ligne. */
function murSur(walls: readonly WallSeg[], de: Pt, vers: Pt): WallSeg | undefined {
  const l = Math.hypot(vers.x - de.x, vers.z - de.z) || 1;
  const au = (d: number): Pt => ({ x: de.x + ((vers.x - de.x) * d) / l, z: de.z + ((vers.z - de.z) * d) / l });
  return walls.find((w) => w.type === 'wall' && [0.02, 0.06].every((d) => pointOnSeg(au(d), w.a, w.b).dist < 5e-3));
}

/** Un autre mur arrive-t-il là ? */
const arriveUneCloison = (walls: readonly WallSeg[], p: Pt, sauf: readonly string[]): boolean =>
  walls.some((v) => v.type === 'wall' && !sauf.includes(v.id) && niveauDe(v) === niveauDe(walls.find((w) => w.id === sauf[0])) && pointOnSeg(p, v.a, v.b).dist < 2e-3);

/**
 * LE MUR TOUCHÉ VA JUSQU'À SA COTE. Le bout qu'il gagne borde les mêmes pièces :
 * c'est lui, et pas un tronçon de plus derrière lui. Là où une cloison arrive de
 * l'autre côté, le mur reste en deux parties : les pièces n'y sont plus les mêmes.
 */
function enUnSeulMur(e: Pose, id: string, fixe: Pt, but: Pt): Pose {
  const meme = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z) < 1e-3;
  // Fondu dans celui d'à côté, il garde son nom : c'est lui qu'on tient.
  const nom = e.walls.some((w) => w.id === id) ? null : murSur(e.walls, fixe, but)?.id;
  if (nom) {
    const sien = <T extends { wallId: string }>(x: T): T => (x.wallId === nom ? { ...x, wallId: id } : x);
    e = {
      ...e,
      walls: e.walls.map((w) => (w.id === nom ? { ...w, id } : w)),
      rooms: e.rooms.map((r) =>
        r.wallIds?.includes(nom)
          ? {
              ...r,
              wallIds: r.wallIds.map((x) => (x === nom ? id : x)),
              ...(r.accents ? { accents: Object.fromEntries(Object.entries(r.accents).map(([m, c]) => [m === nom ? id : m, c])) as typeof r.accents } : {}),
            }
          : r,
      ),
      fixtures: e.fixtures.map(sien),
      photos: e.photos.map(sien),
    };
  }
  const bordees = (wid: string) => e.rooms.filter((r) => r.wallIds?.includes(wid)).map((r) => r.id).sort().join('|');
  for (let garde = 0; garde < 20; garde++) {
    const moi = e.walls.find((w) => w.id === id);
    if (!moi) return e;
    const L = segLength(moi);
    const suite = e.walls.find((w) => {
      if (w.id === id || w.type !== 'wall' || niveauDe(w) !== niveauDe(moi)) return false;
      const bout = [moi.a, moi.b].find((p) => meme(w.a, p) || meme(w.b, p));
      if (!bout) return false;
      // Une cloison tracée en deux fois : son bout neuf n'est encore à aucune pièce, et rien ne le sépare du reste.
      if (bordees(w.id) !== bordees(id) && (bordees(w.id) !== '' || arriveUneCloison(e.walls, bout, [id, w.id]))) return false;
      const [loin, autre] = [meme(w.a, bout) ? w.b : w.a, bout === moi.a ? moi.b : moi.a];
      // Sur sa ligne, vers sa cote, sans la dépasser.
      return pointOnSeg(loin, autre, but).dist < 2e-3 && pointOnSeg(bout, autre, loin).dist < 2e-3 && Math.hypot(loin.x - autre.x, loin.z - autre.z) > L;
    });
    if (!suite) return e;
    const long = { ...moi, ...(meme(suite.a, moi.a) || meme(suite.b, moi.a) ? { a: meme(suite.a, moi.a) ? suite.b : suite.a } : { b: meme(suite.a, moi.b) ? suite.b : suite.a }) };
    const passer = <T extends { wallId: string }>(items: T[], faire: (v: WallSeg[], w: WallSeg[], i: T[]) => T[]) =>
      items.map((x) => (x.wallId === id ? faire([moi], [long], [x])[0] : x.wallId === suite.id ? faire([suite], [long], [x])[0] : x));
    e = {
      ...e,
      walls: e.walls.flatMap((w) => (w.id === id ? [long] : w.id === suite.id ? [] : [w])),
      rooms: e.rooms.map((r) => (r.wallIds?.includes(suite.id) ? { ...r, wallIds: r.wallIds.filter((x) => x !== suite.id) } : r)),
      fixtures: passer(e.fixtures, reprojectFixtures),
      photos: passer(e.photos, reprojectAnchors),
    };
  }
  return e;
}

/**
 * UN PLAN DE LA BIBLIOTHÈQUE, TEL QU'ON L'A LAISSÉ.
 *
 * Ce qui est en mémoire est déjà à jour (voir `ecrirePlans`, qui l'estampille
 * sur le disque) : chargé, il a été migré ; fait ici, il est à son format. Sans
 * la marque, chaque réouverture dans la même session rejouait les migrations
 * des vieux plans : la porte qu'on venait de poser reculait de sept
 * centimètres, et « Revenir à la version enregistrée » écartait les chaises.
 */
const relireLePlan = (plan: SavedScan): SavedScan =>
  migrateSave({ ...plan, schema: Math.max(Number.isFinite(plan.schema) ? (plan.schema as number) : 0, SCHEMA_PLAN) });

/**
 * LES NUMÉROS D'UN PLAN ENREGISTRÉ : ceux qu'il garde ou, s'il date d'avant,
 * ceux que l'app lui a toujours montrés — ils sont peut-être collés sur un
 * tableau. Un plan bancal s'ouvre sans : ils ne valent pas de le perdre.
 */
const numerosDe = (plan: SavedScan): Reperes | null => {
  try {
    return reperesLus(plan.reperes) ?? reperesDuPlan(relireLePlan(plan), null, true);
  } catch {
    return null;
  }
};

/**
 * L'ancienne clé : TOUTE la bibliothèque dans une seule chaîne JSON.
 *
 * Elle n'est plus écrite, seulement lue une dernière fois pour reprendre les
 * scans d'avant. On la garde nommée ici : un jour où l'autre quelqu'un se
 * demandera pourquoi il traîne une clé « v1 » dans le stockage.
 */
/**
 * PURGE LES LIENS MORTS — par TOUS les chemins de suppression.
 *
 * `removeFixture` faisait le ménage, mais un interrupteur part aussi avec
 * son mur ou sa pièce : les `commands` gardaient alors son id, le contrôle
 * croyait le point « commandé » à jamais, et le constat « sans commande »
 * ne tombait plus. La règle vit ici, et chaque suppression la traverse.
 */
function sansLiensMorts(
  fixtures: Fixture[],
  ceiling: CeilingFixture[],
): { fixtures: Fixture[]; ceiling: CeilingFixture[] } {
  const vivants = new Set(fixtures.map((f) => f.id));
  const purge = (commands?: string[]) => {
    if (!commands) return commands;
    const restants = commands.filter((x) => vivants.has(x));
    if (restants.length === commands.length) return commands;
    return restants.length > 0 ? restants : undefined;
  };
  return {
    fixtures: fixtures.map((f) => ({ ...f, commands: purge(f.commands) })),
    ceiling: ceiling.map((c) => ({ ...c, commands: purge(c.commands) })),
  };
}

/** Le chiffrage d'un plan, sans le numéro donné au devis envoyé. */
function sansNumero<D extends { numero?: string }>(devis: D | undefined): D | undefined {
  if (!devis?.numero) return devis;
  const reste = { ...devis };
  delete reste.numero;
  return reste;
}

/**
 * LA PIÈCE OÙ DONNE CHAQUE APPAREIL — par sa face, pas par son mur : un refend
 * porte les prises des DEUX pièces qu'il sépare (voir `fixturePlacement`).
 */
function pieceDesAppareils(st: { fixtures: Fixture[]; walls: WallSeg[]; rooms: RoomEntry[] }): Map<string, string> {
  return fixturePlacement(st.fixtures, st.walls, roomInputsOf(st.rooms, piecesSansNom(st.walls, st.rooms)));
}

const STORAGE_KEY = 'roomscanner.saves.v1';
/** L'ordre des scans. Le contenu, lui, vit une clé par scan. */
const INDEX_KEY = 'roomscanner.index.v2';
const scanKey = (id: string) => `roomscanner.scan.v2.${id}`;
/**
 * LE BROUILLON — le relevé en cours, écrit sans qu'on le demande.
 *
 * Un scan tenait entièrement en mémoire tant qu'on n'avait pas touché
 * « Enregistrer ». Une app tuée par le système — un appel, une photo, un
 * téléphone à court de mémoire — et la visite était à refaire. C'est le seul
 * défaut de cette application qui coûte un déplacement.
 *
 * Il ne remplace pas la bibliothèque : c'est un filet, effacé dès que le
 * relevé est enregistré pour de bon.
 */
const DRAFT_KEY = 'roomscanner.brouillon.v1';
/**
 * À QUEL PLAN S'AJOUTE LE SCAN EN COURS. L'étage ou la pièce coupés par une
 * panne revenaient en plan à part : la copie de secours vient de l'iPhone, qui
 * ne connaît pas nos plans. Écrit au départ du scan, effacé par le suivant.
 */
const AJOUT_KEY = 'roomscanner.ajout.v1';
interface NoteDAjout {
  at: number;
  genre: GenreDAjout;
  niveau: number;
  saveId?: string;
  /** Voir `cleDuReleve` : le plan jamais enregistré n'a qu'elle. */
  cle?: string;
}

/**
 * LE PLAN DE CETTE NOTE, S'IL EST ENCORE LÀ TEL QU'ON L'AVAIT LAISSÉ : celui qui
 * attend d'être repris, sinon celui de la bibliothèque. Au moindre doute, rien :
 * le scan coupé redevient un plan à part.
 */
function planDeLaNote(note: NoteDAjout | null, attend: BrouillonScan | null, saves: SavedScan[]): BrouillonScan | null {
  if (!note || (note.genre !== 'etage' && note.genre !== 'complement') || !Number.isFinite(note.niveau)) return null;
  let b: BrouillonScan | null = null;
  if (attend) {
    const lui = note.saveId ? attend.saveId === note.saveId : !attend.saveId && !!note.cle && attend.cleDuReleve === note.cle;
    b = lui && !attend.trace && !attend.ajout ? attend : null;
  } else {
    const range = saves.find((x) => x.id === note.saveId && !x.corbeille);
    if (range) {
      const p = relireLePlan({ ...range, ...(range.retouche ? range.retouche.plan : null) });
      b = {
        at: range.updatedAt,
        saveId: range.id,
        name: p.name,
        walls: p.walls,
        openings: p.openings,
        objects: p.objects,
        rooms: p.rooms,
        fixtures: p.fixtures ?? [],
        ceiling: p.ceiling ?? [],
        notes: p.notes,
        mesures: p.mesures,
        existant: p.existant,
        reperes: p.reperes,
        photos: p.photos ?? [],
        modelPath: p.modelPath,
        devis: p.devis,
        client: p.client,
        address: p.address,
        north: p.north,
        cleDuReleve: p.cleDuReleve,
      };
    }
  }
  if (!b || b.walls.length === 0) return null;
  // Cet étage y est déjà : deux relevés l'un sur l'autre.
  return note.genre === 'etage' && b.walls.some((w) => niveauDe(w) === note.niveau) ? null : b;
}
/** Le relevé refait qui attend « Continuer » : à part, pour que le filet du plan ouvert ne l'écrase pas. */
const CHOIX_KEY = 'roomscanner.choix.v1';
const FOLDERS_KEY = 'roomscanner.folders.v1';
/** Ce qu'un meuble occupe de part et d'autre de son centre, le long de l'axe. */
const demiEmprise = (o: ObjectData, k: Axe): number => {
  const [i, j] = k === 'x' ? [0, 8] : [2, 10];
  const [lx, lz] = [Math.hypot(o.transform[0], o.transform[2]) || 1, Math.hypot(o.transform[8], o.transform[10]) || 1];
  return (Math.abs(o.transform[i]) / lx) * (o.width / 2) + (Math.abs(o.transform[j]) / lz) * (o.depth / 2);
};
/** Tenue au doigt, une pièce s'aimante au mur dont elle est à moins d'un mètre. */
const PORTEE_DE_LA_PIECE = 1;
/** Un mur qu'on tire au doigt s'aligne sur un autre, à moins de (m). */
const APLOMB = 0.1;
/** Jusqu'où chaque mur peut aller, appris en le tirant ; le plan écrit, tout est à rapprendre. */
const limites = new WeakMap<WallSeg[], Map<string, { ok: number; ko: number; baies: boolean }>>();
/** Une place où la porte bute sur un meuble que rien n'écarte : moins grave qu'une porte chez la mauvaise voisine (0,5). */
const BUTE = 0.4;
/** Un placard, un balcon lâché à moins de tant d'un mur va s'y accrocher (m) : au milieu du vide, il ne sert à rien. */
const LARGE_DE_L_ANNEXE = 2;
/** La plus grande cote qu'un mur puisse recevoir. Voir `setWallLength`. */
const MUR_MAX_M = 60;
/*
  LA LONGUEUR DES NOMS, BORNÉE À LA SAISIE.

  Le cartouche d'une pièce fait quelques centimètres sur le plan, et la
  ligne d'un scan dans la bibliothèque une largeur d'écran. Deux cents
  caractères n'y tiennent pas : ils se tronquent à l'affichage, mais on les
  traîne dans chaque export, dans chaque sauvegarde et dans le courrier du
  support. On coupe donc une fois pour toutes, là où le nom entre.
*/
/** Les longueurs permises d'un nom : une pièce, un plan (revue « Hugo »). */
export const NOM_PIECE_MAX = 40;
export const NOM_PLAN_MAX = 60;
const THEME_KEY = 'roomscanner.themePref.v1';
const ACCENT_KEY = 'roomscanner.accentPref.v1';
const ICONE_KEY = 'roomscanner.iconePref.v1';
const COLORS_KEY = 'roomscanner.openingColors.v1';
const FURNITURE_KEY = 'roomscanner.showFurniture.v1';
const SURFACES_KEY = 'roomscanner.showSurfaces.v1';
const TEXTURES_KEY = 'roomscanner.showTextures.v1';
const HAUT_DES_MURS_KEY = 'roomscanner.hautDesMursNoir.v1';
/**
 * LE MARQUEUR « J'AI DÉJÀ REPRIS MES PLANS ICI ».
 *
 * Il vit dans le stockage de l'application — donc il PART avec elle. C'est
 * exactement ce qu'on veut : une réinstallation le perd, et la reprise se
 * refait ; une app qui tourne depuis six mois le garde, et ne redemande
 * jamais rien au serveur.
 *
 * Sans lui, chaque lancement reposerait les plans que l'électricien a
 * supprimés la veille : le contraire d'un service.
 *
 * La sauvegarde iCloud le ramène avec les plans : sur un iPhone neuf, c'est le
 * compte qui l'efface (voir `charger` dans `accountStore`).
 */
const REPRISE_KEY = CLE_REPRISE;

/**
 * TROIS CHOIX, ET « SYSTÈME » EN FAIT PARTIE.
 *
 * Le thème se bornait à clair ou sombre, choisis à la main sur l'accueil.
 * Un électricien passe sa journée dehors et sa soirée dans un tableau
 * électrique : c'est le téléphone qui sait quand basculer, pas nous. Le
 * réglage rejoint donc la page profil avec l'option qui manquait — suivre
 * l'appareil — et c'est elle qui accueille les nouveaux venus.
 */
export type ThemePref = 'system' | 'light' | 'dark';

/**
 * CE QUI EST DÉJÀ SUR LE DISQUE, par scan — pour n'écrire QUE ce qui change.
 *
 * On gardait le JSON ENTIER de chaque plan, et chaque sauvegarde
 * resérialisait TOUTE la bibliothèque pour la comparer à ces copies : trente
 * plans, plus d'un mégaoctet de JSON fabriqué sur le fil de l'interface à
 * chaque renommage — et surtout à la sortie du plan, en pleine transition
 * vers l'accueil. La copie elle-même doublait la bibliothèque en mémoire.
 *
 * Un plan modifié est un NOUVEL objet (le magasin ne mute jamais un plan en
 * place) : un plan dont la référence et la date n'ont pas bougé depuis la
 * dernière écriture n'est donc pas resérialisé. Pour les autres, on ne garde
 * qu'une empreinte du JSON (sa longueur et un hachage), pas le texte.
 */
interface Ecrit {
  ref: SavedScan | null;
  quand: number | undefined;
  empreinte: string;
}
const ecrits = new Map<string, Ecrit>();
/*
  RIEN NE S'EFFACE AVANT QUE TOUT SOIT LU — revue « bibliothèque » : un seul
  plan qui faisait lever `migrateSave` faisait tomber tout le chargement ;
  `saves` restait vide alors qu'`ecrits` connaissait déjà chaque plan, et le
  premier enregistrement effaçait du disque les clés de TOUS les autres. La
  bibliothèque entière, pour un plan abîmé.

  Deux garde-fous, indépendants :
  - `bibliothequeChargee` : tant que le chargement n'a pas abouti, aucune
    clé de plan ne s'efface et l'index ne fait que S'AGRANDIR ;
  - `gardes` : les plans présents sur le disque mais absents de la
    bibliothèque (illisibles, ou pas encore lus). Ils restent dans l'index
    et sur le disque : une mise à jour qui saura les relire les rendra.
*/
let bibliothequeChargee = false;
const gardes = new Set<string>();
/**
 * L'ORIGINAL D'UN PLAN QU'ON A RÉPARÉ OU MIS AU FORMAT, AU CARACTÈRE PRÈS —
 * demande du patron : ne jamais perdre ni abîmer un plan. Réparé à
 * l'ouverture, un plan se réécrit ; si la réparation se trompait, rien ne
 * rendait ce qu'il y avait avant. Son texte passe donc à côté AVANT, et s'en
 * va à la première modification de la personne : le plan est alors le sien.
 *
 * Ici, ceux de cette session, pas encore mis à côté : le texte lu, et le plan
 * qu'on en a fait, pour savoir s'il a été modifié depuis.
 */
const originaux = new Map<string, { brut: string; plan: SavedScan }>();
const avantKey = (id: string) => `roomscanner.avant.v1.${id}`;
/** Ce que la personne dessine et pose. Le ranger dans un dossier ou le jeter n'est pas le modifier. */
const DESSINE = ['walls', 'openings', 'objects', 'rooms', 'fixtures', 'ceiling', 'notes', 'mesures', 'photos', 'existant'] as const;

/** Le plan lu n'est pas celui qui est écrit : son texte est à garder. */
function retenirLOriginal(brut: string, lu: SavedScan, plan: SavedScan) {
  const touche = (Object.keys(lu) as (keyof SavedScan)[]).some((k) => k !== 'schema' && lu[k] !== plan[k]);
  if (touche) originaux.set(plan.id, { brut, plan });
}

/** Une liste absente et une liste vide disent la même chose : l'une devient l'autre en rouvrant. */
const memeListe = (a: unknown, b: unknown) => a === b || ((a == null || (Array.isArray(a) && a.length === 0)) && (b == null || (Array.isArray(b) && b.length === 0)));

/** Les plans dont on sait, dans cette session, qu'aucun original n'attend sur le disque. */
const sansOriginal = new Set<string>();

/** Le plan est devenu celui de la personne, et il est écrit : l'original s'en va, s'il y en avait un. */
async function oublierLOriginal(id: string) {
  if (sansOriginal.has(id)) return;
  sansOriginal.add(id);
  try {
    if (await AsyncStorage.getItem(avantKey(id))) await AsyncStorage.removeItem(avantKey(id));
  } catch {
    sansOriginal.delete(id);
  }
}

/** Les écritures d'un plan dont l'original se range encore : la suivante attend son tour, sans quoi l'ancienne la recouvrirait. */
const ecrituresDuPlan = new Map<string, Promise<void>>();

/** Écrit un plan, son original mis à côté d'abord ; modifié, l'original s'en va, une fois le plan écrit. */
function ecrireLePlan(s: SavedScan, json: string, avant: SavedScan | null | undefined): Promise<void> {
  const { id } = s;
  const original = originaux.get(id);
  const reference = original?.plan ?? avant;
  const modifie = !!reference && DESSINE.some((k) => !memeListe(s[k], reference[k]));
  const ecrire = () => {
    const ecriture = AsyncStorage.setItem(scanKey(id), json);
    ecriture.then(
      () => {
        if (originaux.get(id) === original) originaux.delete(id);
        if (modifie) oublierLOriginal(id);
      },
      () => {},
    );
    return ecriture;
  };
  const enVol = ecrituresDuPlan.get(id);
  // Le cas de tous les jours part aussitôt : l'app peut se fermer derrière.
  if (!enVol && (!original || modifie)) return ecrire();
  const suite = (enVol ?? Promise.resolve())
    .catch(() => {})
    .then(async () => {
      // Le premier gardé reste : c'est lui, le plus vrai. Refusé par le disque, le plan ne s'écrit pas non plus.
      if (original && !modifie) {
        sansOriginal.delete(id);
        if (!(await AsyncStorage.getItem(avantKey(id)))) await AsyncStorage.setItem(avantKey(id), original.brut);
      }
      // Effacé pendant ce temps : il ne revient pas.
      if (!ecrits.has(id)) await AsyncStorage.removeItem(avantKey(id));
      else await ecrire();
    })
    .finally(() => {
      if (ecrituresDuPlan.get(id) === suite) ecrituresDuPlan.delete(id);
    });
  ecrituresDuPlan.set(id, suite);
  return suite;
}

/**
 * Le texte d'un plan réparé, tel qu'il était. Il reste sur le téléphone : le joindre
 * au diagnostic envoyé demande l'accord du patron (`dossierDuDiagnostic` sait le lire).
 */
export async function originalDuPlan(id: string): Promise<string | null> {
  return originaux.get(id)?.brut ?? (await AsyncStorage.getItem(avantKey(id)).catch(() => null));
}
/**
 * LA DERNIÈRE HEURE VUE — lecture « robustesse » : la corbeille croyait
 * l'horloge sur parole. Une date avancée d'un an dans les Réglages, et les
 * trente jours étaient passés : tout partait à l'ouverture. `null` : pas
 * encore relue (voir `loadSaves`), l'horloge ne se juge pas.
 */
const HEURE_KEY = 'roomscanner.heure.v1';
let heureVue: number | null = null;
/** Celle que porte le disque : une écriture par heure suffit. */
let heureEcrite = 0;
const JOUR_MS = 24 * 3600 * 1000;
/** Au-delà, ce n'est plus une nuit ni un week-end : app fermée longtemps, ou horloge changée. */
const SAUT_MS = 3 * JOUR_MS;

/**
 * LES ÉCHÉANCES APRÈS UN SAUT DE L'HORLOGE, ou `null` si elle n'a pas sauté.
 *
 * On ne sait pas distinguer deux mois d'absence d'une date changée : l'absence
 * compte pour UN jour de corbeille. Rien ne part d'un coup à la réouverture, et
 * la corbeille finit quand même par se vider. En arrière, une échéance ne peut pas
 * être plus loin que si l'on jetait maintenant.
 */
function echeancesRecalees(saves: SavedScan[], maintenant: number): SavedScan[] | null {
  if (heureVue === null) return null;
  const ecart = maintenant - heureVue;
  if (ecart >= 0 && ecart <= SAUT_MS) return null;
  const pousse = Math.max(0, ecart);
  return saves.map((x) => {
    if (!x.corbeille && !x.supprimeLe) return x;
    const corbeille = x.corbeille && Math.min(maintenant, x.corbeille + Math.max(0, pousse - JOUR_MS));
    const supprimeLe = x.supprimeLe && Math.min(maintenant + GARDE_NON_ENREGISTRE_MS, x.supprimeLe + pousse);
    return corbeille === x.corbeille && supprimeLe === x.supprimeLe ? x : { ...x, corbeille, supprimeLe };
  });
}

/** Retient l'heure, une fois les échéances recalées sur le disque : l'inverse les perdrait. */
function retenirLHeure(maintenant: number) {
  if (heureVue === null) return;
  heureVue = maintenant;
  if (Math.abs(maintenant - heureEcrite) < 3600 * 1000) return;
  const avant = heureEcrite;
  heureEcrite = maintenant;
  apresEcriture()
    .then((ok) => (ok ? AsyncStorage.setItem(HEURE_KEY, String(maintenant)) : Promise.reject(new Error('plans non écrits'))))
    .catch(() => {
      heureEcrite = avant;
    });
}

/**
 * Remis à zéro par les tests qui repartent à neuf : une bibliothèque neuve
 * est vide ET entièrement connue.
 */
export function resetPersistCache() {
  ecrits.clear();
  gardes.clear();
  originaux.clear();
  ecrituresDuPlan.clear();
  sansOriginal.clear();
  bibliothequeChargee = true;
  // La file des suppressions se relira du disque (voir `chargerLaFile`).
  fileDesSuppressions = null;
  rejouEnCours = null;
  monteeEnCours = null;
  depotsEnVol.clear();
  brouillonDeLaCopie = null;
  scanCoupeAPart = null;
  filetEnPanne = false;
  brouillonEnVol = Promise.resolve(true);
  heureVue = null;
}

/**
 * UN PLAN LU EST-IL UN PLAN ? Un objet, à son propre identifiant, aux listes
 * qui sont des listes : le reste de l'app ne se demande plus si `walls` est
 * un tableau. Ce qui n'y ressemble pas est GARDÉ sur le disque, pas chargé.
 */
function planValide(x: unknown, id: string): x is SavedScan {
  if (!x || typeof x !== 'object') return false;
  const p = x as Record<string, unknown>;
  if (p.id !== id) return false;
  for (const champ of ['walls', 'openings', 'objects', 'rooms']) {
    if (p[champ] !== undefined && !Array.isArray(p[champ])) return false;
  }
  return contenuCompris(p) && contenuCompris((p.retouche as { plan?: unknown } | undefined)?.plan);
}

/**
 * CE QUE CETTE VERSION NE CONNAÎT PAS N'EST PAS À ELLE — testeur
 * « robustesse » : un appareil venu d'une version plus récente faisait tomber
 * l'app à l'ouverture du plan. L'écarter aurait ôté du devis un appareil posé,
 * et le premier enregistrement l'aurait effacé. Le plan est donc gardé tel
 * quel, et signalé (voir `gardes`) : la version qui le connaît le rendra.
 */
function contenuCompris(x: unknown): boolean {
  if (!x || typeof x !== 'object') return true;
  const p = x as Record<string, unknown>;
  // Une entrée vide n'a rien à perdre : `migrateSave` l'écarte.
  const tous = (liste: unknown, compris: (e: { kind?: unknown; at?: unknown }) => boolean) =>
    !Array.isArray(liste) || liste.every((e) => e == null || compris(e));
  return (
    tous(p.fixtures, (f) => Object.keys(FIXTURES).includes(f.kind as string)) &&
    tous(p.ceiling, (c) => Object.keys(CEILINGS).includes(c.kind as string)) &&
    // Une place illisible se répare (voir `planRepare`) ; une note sans place du tout vient d'ailleurs.
    tous(p.notes, (n) => !!n.at && typeof n.at === 'object' && 'x' in n.at && 'z' in n.at)
  );
}

/**
 * Met un plan que cette version ne comprend pas sur le disque, au caractère
 * près, parmi ceux que la bibliothèque signale. Rend faux si le disque refuse.
 */
async function garderTelQuel(id: string, contenu: string): Promise<boolean> {
  // La copie déjà ici a pu être retouchée depuis : elle reste.
  if (gardes.has(id)) return true;
  try {
    await AsyncStorage.setItem(scanKey(id), contenu);
    gardes.add(id);
    return true;
  } catch {
    return false;
  }
}

/**
 * ILLISIBLE N'EST PAS VIDE — lecture « robustesse » : un relevé interrompu
 * qu'on ne savait pas relire s'effaçait. Laissé en place, le prochain relevé
 * l'écraserait : son texte passe à côté. Refusé par le disque, il reste.
 */
async function mettreLIllisibleDeCote(cle: string, texte: string): Promise<void> {
  try {
    await AsyncStorage.setItem(`${cle}.illisible`, texte);
    await AsyncStorage.removeItem(cle);
  } catch {
    // Pas de place : il attend là où il est.
  }
}

/** L'empreinte d'un texte : sa longueur et un hachage FNV-1a sur 32 bits. */
export function empreinteDe(texte: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${texte.length}:${(h >>> 0).toString(36)}`;
}

/**
 * LES CLÉS DE LA BIBLIOTHÈQUE, EN UN SEUL ALLER-RETOUR.
 *
 * Un `getItem` par plan, l'un après l'autre : trente plans, trente
 * allers-retours au stockage natif avant que l'accueil puisse les montrer.
 *
 * `getMany` D'ABORD — relevé de l'expert fiabilité : la bibliothèque cherchait
 * `multiGet`, qu'AsyncStorage 3 n'expose plus (son stockage par défaut n'a
 * que `getMany`, qui rend un objet clé → valeur). Le lot ne partait donc
 * jamais, et chaque lancement retombait dans la boucle. `multiGet` reste
 * compris (anciennes versions, doublures des bancs) ; sans l'un ni l'autre,
 * ou si le stockage refuse le lot, la boucle, plus lente, reste sûre.
 */
async function lireLesCles(cles: string[]): Promise<(string | null)[]> {
  const stockage = AsyncStorage as {
    getMany?: (k: string[]) => Promise<Record<string, string | null | undefined>>;
    multiGet?: (k: string[]) => Promise<readonly (readonly [string, string | null])[]>;
  };
  if (cles.length > 1 && typeof stockage.getMany === 'function') {
    try {
      const parCle = await stockage.getMany(cles);
      if (parCle && typeof parCle === 'object') return cles.map((k) => parCle[k] ?? null);
    } catch {
      // Le stockage refuse le lot : la boucle, plus lente, reste sûre.
    }
  } else if (cles.length > 1 && typeof stockage.multiGet === 'function') {
    try {
      const paires = await stockage.multiGet(cles);
      const parCle = new Map(paires.map(([k, v]) => [k, v] as const));
      return cles.map((k) => parCle.get(k) ?? null);
    } catch {
      // Même repli.
    }
  }
  const out: (string | null)[] = [];
  for (const k of cles) out.push(await AsyncStorage.getItem(k));
  return out;
}

/**
 * Relit la bibliothèque, et reprend au passage celle de l'ancien format.
 *
 * L'ancienne clé unique est lue une dernière fois, éclatée en une clé par
 * scan, puis effacée — mais seulement après que tout a été réécrit. Une
 * migration qui efface avant d'avoir fini est une migration qui perd des
 * données le jour où le téléphone s'éteint au mauvais moment.
 */
async function loadLibrary(): Promise<{ plans: SavedScan[]; migres: number } | null> {
  const index = await AsyncStorage.getItem(INDEX_KEY);
  /*
    UN INDEX ABSENT N'EST PAS UNE BIBLIOTHÈQUE VIDE — agent « données » :
    des plans écrits chacun à sa clé, sans index (une migration coupée), ne
    revenaient jamais. S'il y a des clés de plan, l'index se rebâtit.
  */
  const sansIndex = !index && (await clesDePlans()).length > 0;
  if (index || sansIndex) {
    let ids: string[] | null = null;
    try {
      const lu = index ? (JSON.parse(index) as string[]) : null;
      if (Array.isArray(lu)) ids = lu;
    } catch {
      // Un index illisible n'est pas une bibliothèque perdue : voir plus bas.
    }
    /*
      L'INDEX SAIT SE REBÂTIR. Il ne donne que l'ORDRE ; les scans, eux,
      portent chacun leur clé. Un index corrompu — une écriture coupée par
      une extinction — se reconstruit donc en les énumérant, du plus récent
      au plus ancien, et se réécrit pour que le prochain démarrage reprenne
      le chemin normal. Abandonner trente chantiers pour un kilooctet abîmé
      serait la pire réponse possible.
    */
    const rebati = ids === null;
    if (ids === null) ids = await clesDePlans();
    /*
      UN IDENTIFIANT, UN PLAN — relevé « bug-données » : un index qui citait
      deux fois le même plan le chargeait deux fois, et la bibliothèque
      montrait deux lignes au même identifiant (renommer l'une renommait
      l'autre, supprimer l'une emportait les deux).
    */
    ids = [...new Set(ids)];
    // Tout ce que l'index connaît est gardé tant qu'il n'est pas chargé.
    for (const id of ids) gardes.add(id);
    const out: SavedScan[] = [];
    // Les plans qui ne portaient pas la version : migrés, à réécrire.
    let migres = 0;
    const bruts = await lireLesCles(ids.map(scanKey));
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const raw = bruts[i];
      if (!raw) {
        gardes.delete(id);
        continue;
      }
      /*
        CHAQUE PLAN DANS SA GARDE, MIGRATION COMPRISE. Un plan corrompu — ou
        qu'une migration ne sait pas lire — est sauté et reste sur le disque ;
        les autres se chargent. `ecrits` ne connaît que ce qui est chargé.
      */
      try {
        const lu: unknown = JSON.parse(raw);
        if (!planValide(lu, id)) continue;
        const plan = migrateSave(lu);
        retenirLOriginal(raw, lu, plan);
        out.push(plan);
        /*
          PAS D'EMPREINTE AU CHARGEMENT — relevé « bug-fluidité » : un
          hachage calculé caractère par caractère sur tout le JSON lu, 2,8 Mo
          pour deux cents plans, plus de quatre cents millisecondes à chaque
          lancement. Il ne servait qu'à éviter, au premier enregistrement,
          la réécriture d'un plan modifié puis remis à l'identique : la
          référence suffit à reconnaître un plan intact, et le pire que
          coûte l'empreinte vide est une réécriture de trop, inoffensive.
        */
        ecrits.set(id, { ref: lu, quand: lu.updatedAt, empreinte: '' });
        if (!estampille(lu)) migres += 1;
        gardes.delete(id);
      } catch {
        // Un scan corrompu est sauté, les autres restent lisibles — c'est
        // tout l'intérêt de ne plus tout mettre dans la même chaîne.
      }
    }
    /*
      L'ANCIENNE CLÉ, TANT QU'ELLE EST LÀ, EST ENCORE RELUE — agent
      « données » : une migration coupée (disque plein) laissait des plans
      dans l'ancien format ; dès qu'un index existait, on ne la lisait plus,
      et ces plans disparaissaient de la liste pour toujours.
    */
    // Seuls les plans trouvés à leur clé sont connus : un plan que l'index
    // cite sans que sa clé ait été écrite revient de l'ancienne.
    const trouves = new Set(ids.filter((_, k) => !!bruts[k]));
    const reste = await reprendreLAncienFormat(trouves);
    if (reste && reste.plans.length > 0) {
      out.push(...reste.plans);
      migres += reste.migres;
      ids = [...new Set([...ids, ...reste.plans.map((x) => x.id)])];
      await AsyncStorage.setItem(INDEX_KEY, JSON.stringify(ids)).catch(() => {});
    }
    // L'ancienne clé ne part qu'une fois l'index écrit, et tout réécrit.
    if (reste?.tousEcrits) await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
    if (rebati) {
      // L'ordre exact de l'index est perdu ; les scans, non. Les plus
      // récents remontent en tête, comme partout dans la bibliothèque — et
      // l'index se réécrit pour que le prochain démarrage soit ordinaire.
      out.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
      // Les plans illisibles restent listés, en queue : rien ne s'oublie.
      await AsyncStorage.setItem(
        INDEX_KEY,
        JSON.stringify([...out.map((x) => x.id), ...ids.filter((id) => gardes.has(id))]),
      ).catch(() => {});
    }
    return { plans: out, migres };
  }

  // --------------------------------------------- reprise de l'ancien format
  const lu = await reprendreLAncienFormat(new Set());
  if (!lu) return null;
  const indexEcrit = await AsyncStorage.setItem(INDEX_KEY, JSON.stringify(lu.ids)).then(
    () => true,
    () => false,
  );
  if (indexEcrit && lu.tousEcrits) await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
  return { plans: lu.plans, migres: lu.migres };
}

/** Les identifiants des plans écrits chacun à sa clé, trouvés sur le disque. */
async function clesDePlans(): Promise<string[]> {
  const prefixe = scanKey('');
  const enumerer = (AsyncStorage as { getAllKeys?: () => Promise<string[]> }).getAllKeys;
  const toutes = enumerer ? await enumerer().catch(() => [] as string[]) : [];
  return (toutes ?? []).filter((k) => k.startsWith(prefixe)).map((k) => k.slice(prefixe.length));
}

/**
 * L'ancienne clé unique, éclatée en une clé par plan — sauf les plans déjà
 * connus (`deja`). Chaque plan dans sa garde : un plan qu'on n'arrive pas à
 * écrire (disque plein) se charge quand même, et l'ancienne clé ne part que
 * si TOUS ont été écrits.
 */
async function reprendreLAncienFormat(
  deja: Set<string>,
): Promise<{ plans: SavedScan[]; ids: string[]; migres: number; tousEcrits: boolean } | null> {
  const legacy = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
  if (!legacy) return null;
  let saves: SavedScan[];
  try {
    saves = JSON.parse(legacy) as SavedScan[];
  } catch {
    return null;
  }
  if (!Array.isArray(saves)) return null;
  // Ce qui n'a pas d'identifiant ne peut pas avoir de clé : on n'éclate
  // que les vrais plans, et l'ancienne clé ne part que si TOUS l'ont été.
  const eclates = saves.filter(
    (s): s is SavedScan => !!s && typeof s === 'object' && typeof s.id === 'string' && s.id !== '',
  );
  const charges: SavedScan[] = [];
  let migres = 0;
  let tousEcrits = eclates.length === saves.length;
  for (const s of eclates) {
    if (deja.has(s.id)) continue;
    const json = JSON.stringify(s);
    const ecrit = await AsyncStorage.setItem(scanKey(s.id), json).then(
      () => true,
      () => false,
    );
    if (!ecrit) tousEcrits = false;
    try {
      if (!planValide(s, s.id)) throw new Error('plan invalide');
      const plan = migrateSave(s);
      retenirLOriginal(json, s, plan);
      charges.push(plan);
      if (ecrit) ecrits.set(s.id, { ref: s, quand: s.updatedAt, empreinte: empreinteDe(json) });
      if (!estampille(s) || !ecrit) migres += 1;
    } catch {
      // Écrit à sa clé, gardé, mais pas chargé : voir `gardes`.
      gardes.add(s.id);
    }
  }
  return { plans: charges, ids: eclates.map((s) => s.id), migres, tousEcrits };
}

/**
 * Charge la bibliothèque dans le magasin, et ne déclare la bibliothèque
 * « entièrement chargée » — ce qui autorise enfin les effacements — que si
 * tout s'est passé jusqu'au bout.
 */
async function chargerLaBibliotheque(poser: (saves: SavedScan[]) => void): Promise<number> {
  const lu = await loadLibrary();
  if (lu) poser(lu.plans);
  bibliothequeChargee = true;
  return lu?.migres ?? 0;
}

/**
 * LES PLANS QUI N'ONT PAS PU ÊTRE LUS — sur le disque, gardés (voir
 * `gardes`), mais absents de la bibliothèque. Relevé « bug-données » : rien
 * ne le disait, et l'écran affichait « Aucun plan enregistré » à côté d'un
 * plan bien présent. La bibliothèque les compte et propose de les envoyer.
 */
function plansGardes(): string[] {
  return [...gardes];
}

/**
 * LE CONTENU BRUT D'UN PLAN ILLISIBLE, tel qu'il est sur le disque — de quoi
 * l'envoyer au support, qui saura peut-être le réparer. `nom` est celui que
 * le plan porte encore, s'il se lit.
 */
export async function brutDuPlanIllisible(
  id: string,
): Promise<{ nom: string; fichier: string; contenu: string } | null> {
  try {
    const contenu = await AsyncStorage.getItem(scanKey(id));
    if (!contenu) return null;
    let nom = '';
    try {
      const lu = JSON.parse(contenu) as { name?: unknown };
      if (lu && typeof lu.name === 'string') nom = lu.name;
    } catch {
      // Illisible jusqu'au nom : on l'envoie tel quel.
    }
    const sur = id.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) || 'plan';
    return { nom, fichier: `plan-illisible-${sur}.json`, contenu };
  } catch {
    return null;
  }
}

/**
 * LES SUPPRESSIONS QUI N'ONT PAS ENCORE ATTEINT LE SERVEUR.
 *
 * Relevé « bug-données » : supprimer un plan retirait aussi sa copie en
 * ligne — une seule tentative, dont l'échec était avalé. Supprimé dans une
 * cave, sur un chantier sans réseau, le plan restait dans le coffre et
 * revenait après une réinstallation. Pour l'électricien, c'est le dossier
 * d'un client qu'il croyait jeté.
 *
 * Chaque suppression entre donc d'abord dans cette file, écrite sur le
 * disque ; elle n'en sort que quand le serveur a dit « c'est fait ». La file
 * se rejoue au lancement, au retour au premier plan, et dès qu'un échange
 * avec le serveur réussit (voir `rejouerLesSuppressions`). Et la reprise du
 * compte ne redescend jamais un plan qui y attend.
 */
interface SuppressionEnAttente {
  scan: string;
  /** Le compte qui l'a demandée : seul lui peut la rejouer. */
  identifiant: string;
  le: number;
}
const SUPPRESSIONS_KEY = 'roomscanner.suppressions.v1';
/** Au-delà, les plus anciennes partent : un filet, pas un registre. */
const SUPPRESSIONS_MAX = 500;
let fileDesSuppressions: Promise<SuppressionEnAttente[]> | null = null;

/** La file, lue une fois (puis tenue en mémoire). Ne lève jamais. */
function chargerLaFile(): Promise<SuppressionEnAttente[]> {
  if (!fileDesSuppressions) {
    fileDesSuppressions = AsyncStorage.getItem(SUPPRESSIONS_KEY).then(
      (brut) => {
        try {
          const lu: unknown = brut ? JSON.parse(brut) : [];
          return Array.isArray(lu)
            ? lu.filter(
                (x): x is SuppressionEnAttente =>
                  !!x &&
                  typeof x === 'object' &&
                  typeof (x as SuppressionEnAttente).scan === 'string' &&
                  typeof (x as SuppressionEnAttente).identifiant === 'string',
              )
            : [];
        } catch {
          return [];
        }
      },
      () => [],
    );
  }
  return fileDesSuppressions;
}

/**
 * Change la file, puis l'écrit. Les changements s'enchaînent l'un derrière
 * l'autre : deux suppressions rapprochées ne s'écrasent pas sur le disque.
 */
function changerLaFile(
  change: (file: SuppressionEnAttente[]) => SuppressionEnAttente[],
): Promise<SuppressionEnAttente[]> {
  fileDesSuppressions = chargerLaFile().then((file) => {
    const suite = change(file).slice(-SUPPRESSIONS_MAX);
    AsyncStorage.setItem(SUPPRESSIONS_KEY, JSON.stringify(suite)).catch(() => {});
    return suite;
  });
  return fileDesSuppressions;
}

/** Les plans dont la suppression attend le serveur (tous comptes confondus). */
async function scansASupprimer(): Promise<Set<string>> {
  return new Set((await chargerLaFile()).map((x) => x.scan));
}

/** Une seule relance à la fois : deux rejoueurs enverraient tout en double. */
let rejouEnCours: Promise<number> | null = null;

/**
 * REJOUE LES SUPPRESSIONS EN ATTENTE pour ce compte. Rend le nombre de
 * suppressions que le serveur a confirmées. Au premier échec, on s'arrête :
 * le réseau n'est pas revenu, inutile d'attendre cinq secondes par plan.
 */
function rejouerPour(qui: Identite | null): Promise<number> {
  if (!qui) return Promise.resolve(0);
  if (rejouEnCours) return rejouEnCours;
  const tour = (async () => {
    let faites = 0;
    const file = await chargerLaFile();
    for (const x of file.filter((e) => e.identifiant === qui.identifiant)) {
      let ok = false;
      try {
        ok = (await retirerPlan(qui, x.scan)) === true;
      } catch {
        ok = false;
      }
      if (!ok) break;
      faites += 1;
      await changerLaFile((f) => f.filter((e) => !(e.scan === x.scan && e.identifiant === x.identifiant)));
    }
    return faites;
  })();
  rejouEnCours = tour.finally(() => {
    rejouEnCours = null;
  });
  return rejouEnCours;
}

/**
 * CE QUE LE COMPTE A DÉJÀ REÇU, plan par plan.
 *
 * `maj` est la version en ligne dont ce téléphone est parti, `ici` la date
 * qu'avait alors le plan. On compare ces deux-là à l'identique, jamais « plus
 * récent que » : deux téléphones n'ont pas la même heure, et un iPhone restauré
 * d'une sauvegarde repart d'une vieille version.
 *
 * Un plan ici et pas en ligne, c'est aussi deux histoires contraires : jamais
 * monté, il doit partir ; monté, puis jeté depuis un autre téléphone, il ne doit
 * surtout pas revenir. Le catalogue ne dit pas laquelle ; cette liste, si.
 */
interface Monte {
  maj: number;
  ici: number;
  /** Envoyés sans réponse : ils ont pu arriver. Les prendre pour ceux d'un autre ferait une copie de trop. */
  essais?: number[];
  /** On ne sait pas si le plan d'ici a été retouché depuis : il ne se remplace pas. */
  doute?: true;
}
type Montes = Record<string, Monte>;
let notesEnVol: Promise<unknown> = Promise.resolve();
/** Relit la liste de ce compte, change ce que `f` change, et la rend. Ne lève jamais. */
function lesMontes(qui: Identite, f: (m: Montes) => Montes = (m) => m): Promise<Montes> {
  const suite = notesEnVol.then(async () => {
    let avant: Montes = {};
    try {
      const lu = JSON.parse((await AsyncStorage.getItem(CLE_MONTES)) ?? 'null');
      // La liste d'un autre compte ne dit rien de celui-ci.
      if (lu?.identifiant === qui.identifiant && lu.plans) avant = lu.plans;
    } catch {
      // Illisible : au pire, un plan jeté ailleurs remonte une fois.
    }
    const apres = f(avant);
    if (apres !== avant) {
      await AsyncStorage.setItem(CLE_MONTES, JSON.stringify({ identifiant: qui.identifiant, plans: apres })).catch(() => {});
    }
    return apres;
  });
  notesEnVol = suite;
  return suite;
}
const noterMonte = (qui: Identite, id: string, m: Monte) => lesMontes(qui, (avant) => ({ ...avant, [id]: m }));
/**
 * UN PLAN D'AVANT CETTE LISTE : en ligne et pas plus récent, c'est le nôtre ;
 * plus récent, il vient d'ailleurs, et ce téléphone est parti du sien.
 */
const departSuppose = (ici: number, enLigne: number): Monte => ({
  maj: Math.min(ici, enLigne),
  ici: Math.min(ici, enLigne),
  ...(enLigne > ici ? { doute: true as const } : {}),
});
/** Un plan ne se dépose qu'une fois à la fois : deux dépôts feraient deux copies. */
const depotsEnVol = new Map<string, Promise<unknown>>();
function aSonTour<T>(id: string, faire: () => Promise<T>): Promise<T> {
  const tour = (depotsEnVol.get(id) ?? Promise.resolve()).then(faire);
  depotsEnVol.set(id, tour.catch(() => {}));
  return tour;
}

/** Une seule montée à la fois : deux enverraient tout en double. */
let monteeEnCours: Promise<number> | null = null;
/** Trois échecs de suite : le réseau n'est pas là, inutile d'insister. */
const RATES_DE_SUITE = 3;

let persistTimer: ReturnType<typeof setTimeout> | null = null;
/**
 * Enregistrer un scan ne réécrit plus la bibliothèque entière.
 *
 * Tout tenait dans une seule clé : renommer un scan de 40 ko en réécrivait
 * trente autres avec lui, à chaque sauvegarde, soit plusieurs mégaoctets
 * sérialisés puis écrits sur le disque pour un mot changé. Sur un iPhone
 * chargé de relevés, ça se sent — et c'est le genre d'écriture qui, coupée
 * en plein vol, emporte la bibliothèque plutôt qu'un scan.
 *
 * Désormais : une clé par scan, plus un index qui donne l'ordre. On compare
 * au dernier état écrit et on ne touche qu'aux scans réellement modifiés.
 */
/**
 * UNE ÉCRITURE PERDUE SE DIT.
 *
 * Le disque d'un téléphone se remplit, et le stockage de l'app a ses limites :
 * un relevé chargé en photos peut ne PAS s'écrire. Jusqu'ici, l'échec était
 * avalé en silence — trois `catch` vides — et l'électricien repartait du
 * chantier en croyant son dossier enregistré. C'est le seul défaut de cette
 * application qui pouvait lui coûter une visite entière.
 *
 * Le store porte donc un témoin d'échec, que l'écran affiche. On ne prévient
 * qu'UNE FOIS par incident : une alerte à chaque tentative rendrait l'app
 * inutilisable précisément au moment où il faut sauver ce qui peut l'être.
 */
export type PanneEcriture = { quand: number; message: string } | null;
let signalerPanne: (p: PanneEcriture) => void = () => {};
/**
 * LE FILET QUI NE S'ÉCRIT PAS SE DIT, UNE FOIS — lecture « robustesse » : en
 * mode Électricité rien ne s'enregistre tout seul, le filet est donc seul à
 * garder le travail, et son échec se taisait. Vrai tant que la panne déjà
 * dite dure : il réessaie toutes les trente secondes, le message non.
 */
let filetEnPanne = false;
function direQueLeFiletRate() {
  if (!filetEnPanne) signalerPanne({ quand: Date.now(), message: 'Vos derniers changements n’ont pas pu être gardés' });
  filetEnPanne = true;
}

/**
 * TOUTES LES TRENTE SECONDES, PAS PLUS SOUVENT.
 *
 * Un relevé produit des murs en continu ; écrire à chaque image userait le
 * stockage pour rien. Trente secondes, c'est ce qu'on accepte de refaire —
 * quelques pas dans un couloir — et c'est assez rare pour ne pas peser sur
 * la cadence du scan.
 */
const DRAFT_PERIODE = 30000;
let draftTimer: ReturnType<typeof setInterval> | null = null;
/** Ce qui est déjà écrit : on ne réécrit pas un relevé qui n'a pas bougé. */
let draftEcrit = '';
/** La même chose pour `CHOIX_KEY`. */
let choixEcrit = '';
/**
 * Le brouillon qui tient le travail est-il sur le disque ? Vrai quand il n'y
 * en a pas besoin. Ce qu'il remplace ne s'efface qu'après lui.
 */
let brouillonEnVol: Promise<boolean> = Promise.resolve(true);

function arreterBrouillon() {
  if (draftTimer) clearInterval(draftTimer);
  draftTimer = null;
}

/**
 * ARME LE FILET DES TRENTE SECONDES — et le RÉARME, toujours.
 *
 * On ne se contente pas de « s'il n'y en a pas déjà un » : une minuterie
 * retenue par une référence morte — un retour de veille, un cycle de vie qui
 * a coupé les horloges — laisserait le relevé sans filet, et rien ne le
 * dirait.
 *
 * ELLE S'ARME À CHAQUE PORTE DE L'ÉDITEUR, pas seulement au scan. Elle ne
 * vivait que dans `setScanning` : « Dessiner un plan », un dossier rouvert
 * depuis la bibliothèque et le brouillon repris lui-même travaillaient SANS
 * filet — une heure de pose au clavier, l'app jetée par iOS pendant un
 * appel, et tout était perdu. Exactement le scénario que le brouillon avait
 * été construit pour empêcher.
 */
/**
 * LE BROUILLON S'ÉCRIT QUAND L'APP PASSE EN ARRIÈRE-PLAN — revue « Agathe » :
 * il ne s'écrivait que toutes les trente secondes, et un appel, une batterie
 * à plat ou iOS qui ferme l'app coûtaient jusqu'à trente secondes de pose.
 * Seulement quand le filet est armé : un plan ouvert, pas l'accueil.
 */
export function brouillonAuDepart(): void {
  if (draftTimer) useScanStore.getState().ecrireBrouillon();
}

function armerBrouillon(tick: () => void) {
  arreterBrouillon();
  draftTimer = setInterval(tick, DRAFT_PERIODE);
  // Sous Node (les bancs), une minuterie vivante retient le processus ;
  // `unref` la laisse mourir avec lui. N'existe pas sur téléphone : tant pis.
  (draftTimer as { unref?: () => void }).unref?.();
}

/**
 * DEUX SECONDES APRÈS LE DERNIER GESTE, LE PLAN MONTE.
 *
 * Enregistrer, renommer, dupliquer : trois gestes qui se suivent souvent à
 * la seconde près, pour un seul et même relevé. Sans ce délai, le même
 * texte partirait trois fois — trois fois le forfait de données du patron,
 * sur un chantier où le réseau est déjà mauvais.
 *
 * Le délai est court exprès : ce qui compte, c'est que le plan soit AU
 * COMPTE avant que le téléphone ne soit rangé dans la poche.
 */
const DEPOT_DELAI = 2000;
/** Un dépôt en attente par plan : deux plans différents ne s'annulent pas. */
const depots = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * DES NOMBRES QUI EN SONT VRAIMENT.
 *
 * LA PORTE DU MAGASIN EST LE SEUL ENDROIT OÙ ÇA SE VÉRIFIE. Un NaN qui entre
 * ici ne repart plus : il nourrit le dessin 2D, le volume 3D, le métré et le
 * PDF, et finit en coordonnées `NaN,NaN` dans un tracé SVG — ce qui fait
 * tomber la couche native, c'est-à-dire l'application, sans un mot.
 *
 * ET IL FAUT L'ÉCRIRE AINSI, EN EXIGEANT. Une garde qui cherche ce qu'elle
 * REFUSE — `x <= 0`, `Math.max(0.1, Math.min(6, x))` — laisse toujours passer
 * NaN, parce que toute comparaison avec NaN est fausse et que `Math.min` le
 * propage. C'est le défaut qu'un banc de balayage a trouvé quatorze fois dans
 * ce fichier (`aucunnombrefou`), sur les gestes les plus utilisés de
 * l'application : pousser un mur, tirer un coin, déplacer une pièce.
 */
function sontFinis(...v: (number | undefined)[]): boolean {
  return v.every((x) => x === undefined || Number.isFinite(x));
}

/*
  LE MEUBLE TEL QUE LE DOIGT LE TIENT — calculé, PAS ÉCRIT.

  Relevé du patron sur iPhone : « optimise la fluidité des déplacements de
  meubles ». Mesuré sur l'exemple : chaque image d'un glisser écrivait le
  magasin, et l'écran du plan tout entier se rendait — ses sept feuilles,
  ses bandeaux, le métré, les plans de travail, les portes bloquées —, pour
  un meuble qui bougeait de deux pixels. Le doigt tient désormais le meuble
  « en vol » (`store/geste`) ; le magasin n'est écrit qu'au lâcher.

  Ces trois calculs sont ceux des actions du même nom, sortis tels quels
  pour que la poignée montre EXACTEMENT ce que l'action écrira : une seule
  formule, deux usages, aucune divergence possible.
*/
/** `setObjectCenter(…, auDoigt)` sans l'écriture. `null` : rien à poser. */
export function meubleAuDoigt(
  meuble: ObjectData,
  x: number,
  z: number,
  walls: WallSeg[],
  faces?: ReturnType<typeof facesDesMurs>,
  /** Le cap que lui donne le mur touché (voir `accrocherAuMur`). */
  cap?: number,
): ObjectData | null {
  if (!sontFinis(x, z, cap)) return null;
  const obj = cap === undefined ? meuble : meubleTourne(meuble, cap) ?? meuble;
  const pose = poserLibre(
    { x, z },
    {
      width: obj.baseWidth ?? obj.width,
      depth: obj.baseDepth ?? obj.depth,
      yaw: Math.atan2(obj.transform[2], obj.transform[0]),
    },
    walls,
    faces,
  );
  const t = [...obj.transform];
  t[12] = pose.centre.x;
  t[14] = pose.centre.z;
  return {
    ...obj,
    transform: t,
    // Les cotes du catalogue, toujours : on ne rabote plus.
    width: obj.baseWidth ?? obj.width,
    depth: obj.baseDepth ?? obj.depth,
  };
}

/** Les murs autour d'un groupe qu'on glisse. Ils ne bougent pas pendant le geste : lus une fois, pas à chaque image. */
type MursDuBloc = { murs: WallSeg[]; faces: ReturnType<typeof facesDesMurs>; pieces: ReturnType<typeof roomParts>; contours: Pt[][] };
let blocLu: { walls: unknown; rooms: unknown; niveau: number; lu: MursDuBloc } | null = null;
function mursDuBloc(st: Parameters<typeof jeuDuNiveau>[0], niveau: number): MursDuBloc {
  if (blocLu && blocLu.walls === st.walls && blocLu.rooms === st.rooms && blocLu.niveau === niveau) return blocLu.lu;
  const { walls: murs, rooms } = jeuDuNiveau(st, niveau);
  const pieces = roomParts(murs, rooms);
  const lu = { murs, faces: facesDesMurs(murs), pieces, contours: pieces.map((p) => p.surface?.pts ?? []) };
  blocLu = { walls: st.walls, rooms: st.rooms, niveau, lu };
  return lu;
}

/**
 * LES MURS QUI PEUVENT TOURNER CE MEUBLE, lus une fois au début du glissé.
 * Null pour ce qui garde son cap : une table, un meuble relevé, et tout ce
 * qu'on a tourné à la main (voir `capAuto`).
 */
export function mursDAccroche(
  st: Pick<ScanState, 'walls' | 'openings' | 'rooms' | 'fixtures' | 'photos' | 'objects' | 'ceiling' | 'niveauCourant'>,
  id: string,
): ((x: number, z: number, tenu: AccrocheAuMur | null, portee?: number) => AccrocheAuMur | null) | null {
  const o = st.objects.find((m) => m.id === id);
  if (!o?.capAuto || !(sAdosse(o.modele) || seFixeAuMur(o.modele))) return null;
  const jeu = jeuDuNiveau(st, niveauDe(st.rooms.find((r) => r.id === o.roomId)) ?? st.niveauCourant);
  const faces = facesDesMurs(jeu.walls);
  const contours = roomParts(jeu.walls, jeu.rooms).map((p) => p.surface?.pts ?? []).filter((c) => c.length >= 3);
  const box = {
    width: o.baseWidth ?? o.width,
    depth: o.baseDepth ?? o.depth,
    yaw: Math.atan2(o.transform[2], o.transform[0]),
  };
  return (x, z, tenu, portee) => accrocherAuMur({ x, z }, box, jeu.walls, faces, contours, tenu, portee);
}

/**
 * LÂCHÉ PRÈS D'UN MUR, IL LUI TOURNE LE DOS — novice : un meuble télé mené du mur
 * du haut à celui d'en face, lâché à quinze centimètres, montrait son dos au
 * canapé. Seulement le cap, sa place ne bouge pas : s'il fallait l'écarter pour
 * le tourner, il garde son sens. Indéfini : rien à tourner.
 */
function capAuLacher(st: Parameters<typeof mursDAccroche>[0], o: ObjectData, x: number, z: number): number | undefined {
  const yaw = mursDAccroche(st, o.id)?.(x, z, null, PRES_DU_MUR)?.yaw;
  const tourne = yaw === undefined ? null : meubleTourne(o, yaw);
  if (!tourne) return undefined;
  const en = (m: ObjectData): ObjectData => ({ ...m, transform: m.transform.map((v, i) => (i === 12 ? x : i === 14 ? z : v)) });
  const box = { width: o.baseWidth ?? o.width, depth: o.baseDepth ?? o.depth };
  const bute = (cap: number) => !poserLibre({ x, z }, { ...box, yaw: cap }, mursDeSonEtage(st, o)).valide;
  if (bute(yaw!) && !bute(Math.atan2(o.transform[2], o.transform[0]))) return undefined;
  const sien = new Set([o.id, ...[...posesSur(o, duMemeEtage(st, o), solSous(st, o)), ...sesCompagnons(o, st.objects)].map((m) => m.id), ...(tableeDe(o, st.objects)?.chaises ?? []).map((c) => c.id)]);
  const genes = (m: ObjectData) => st.objects.filter((v) => !sien.has(v.id) && seGenent(m, v)).length;
  return genes(en(tourne)) > genes(en(o)) ? undefined : yaw;
}

/** Le sol sous ce meuble : celui de son étage. */
const solSous = (st: Pick<ScanState, 'walls' | 'rooms'>, o: ObjectData): number =>
  solDuNiveau(st.walls, niveauDe(st.rooms.find((r) => r.id === o.roomId)));

/** La hauteur sous plafond de sa pièce (m) : ses murs les plus hauts, à défaut ceux de l'étage. */
const plafondSur = (st: Pick<ScanState, 'walls' | 'rooms'>, o: ObjectData): number => {
  const piece = st.rooms.find((r) => r.id === o.roomId);
  const siens = st.walls.filter((w) => piece?.wallIds?.includes(w.id));
  return Math.max(0, ...(siens.length > 0 ? siens : st.walls.filter((w) => niveauDe(w) === niveauDe(piece))).map((w) => w.height)) || Infinity;
};

const decale = (o: ObjectData, dx: number, dz: number): ObjectData => ({ ...o, transform: o.transform.map((v, i) => (i === 12 ? v + dx : i === 14 ? v + dz : v)) });
const loinDe = (o: ObjectData, p: Pt): number => Math.hypot(o.transform[12] - p.x, o.transform[14] - p.z);

/** Les murs de l'étage de ce meuble. */
const mursDeSonEtage = (st: Pick<ScanState, 'walls' | 'rooms'>, o: ObjectData): WallSeg[] => {
  const ici = niveauDe(st.rooms.find((r) => r.id === o.roomId));
  return st.walls.filter((w) => niveauDe(w) === ici);
};
/** Une télé relevée dos au mur y est accrochée, même si elle frôle le meuble d'en dessous. */
const teleAuMur = (st: Pick<ScanState, 'walls' | 'rooms'>, o: ObjectData): boolean =>
  /^television$/i.test(o.category) && !o.modele && !!murDeLObjet(mursDeSonEtage(st, o), o);

/** Au-delà, le doigt l'a décroché (m). En deçà, il suit son mur sans qu'on ait à viser. */
export const DECROCHE = 0.15;
/**
 * CE QU'ON A FIXÉ AU MUR, GLISSÉ LE LONG (voir `auPointSurUnMeuble`) : un micro-ondes
 * en hauteur, une barre de son sous la télé. `aimant` : ce que le doigt s'en écarte
 * sans le décrocher ; aux flèches, rien.
 */
const leLongDuMur = (st: Pick<ScanState, 'walls' | 'rooms'>, aimant: number) => (o: ObjectData, p: Pt): ObjectData | null => {
  const murs = mursDeSonEtage(st, o);
  if (!murDeLObjet(murs, o)) return null;
  const en = (x: number, z: number): ObjectData => ({ ...o, transform: o.transform.map((v, i) => (i === 12 ? x : i === 14 ? z : v)) });
  const [dx, dz] = [p.x - o.transform[12], p.z - o.transform[14]];
  const [c, s] = [o.transform[0], o.transform[2]];
  // Le dos est en +z local : au-delà du mur, c'est encore lui.
  const ecart = dx * s - dz * c;
  const la = aimant > 0 && ecart <= aimant && ecart > -1 ? en(o.transform[12] + c * (dx * c + dz * s), o.transform[14] + s * (dx * c + dz * s)) : en(p.x, p.z);
  return murDeLObjet(murs, la) ? la : null;
};

/** Un objet tombé de son meuble tient-il là : dans sa pièce, hors des murs ? */
const tientParTerre = (st: Pick<ScanState, 'walls' | 'rooms'>) => {
  const parts = new Map<string, { contour: Pt[]; faces: ReturnType<typeof facesDesMurs>; murs: WallSeg[] }>();
  return (o: ObjectData): boolean => {
    const cle = o.roomId ?? '';
    if (!parts.has(cle)) {
      const part = roomParts(st.walls, st.rooms).find((p) => p.roomId === o.roomId);
      const murs = part?.walls ?? st.walls;
      parts.set(cle, { contour: part?.surface?.pts ?? [], murs, faces: facesDesMurs(murs) });
    }
    const { contour, murs, faces } = parts.get(cle)!;
    const c = { x: o.transform[12], z: o.transform[14] };
    const cap = Math.atan2(o.transform[2], o.transform[0]);
    return (contour.length < 3 || pointInPolygon(c, contour)) && poserLibre(c, { width: o.width, depth: o.depth, yaw: cap }, murs, faces).valide;
  };
};

/**
 * OÙ S'ASSOIT CE QUI VA AVEC UNE DOUCHE : les murs, les portes et les meubles de la
 * pièce où elle est, lus une fois par pièce (voir `compagnons`).
 */
function lieuDesBains(st: Pick<ScanState, 'walls' | 'openings' | 'rooms'>): LieuDuBain {
  let parts: ReturnType<typeof roomParts> | null = null;
  const lus = new Map<string, { part: ReturnType<typeof roomParts>[number]; salle: PieceAMeubler; sol: number; faces: ReturnType<typeof facesDesMurs> } | null>();
  const chez = (bain: ObjectData) => {
    const etage = niveauDe(st.rooms.find((r) => r.id === bain.roomId));
    parts ??= roomParts(st.walls, st.rooms);
    const ici = { x: bain.transform[12], z: bain.transform[14] };
    const part = parts.find((p) => niveauDe(st.rooms.find((r) => r.id === p.roomId)) === etage && pointInPolygon(ici, p.surface?.pts ?? [])) ?? parts.find((p) => p.roomId === bain.roomId);
    const cle = part?.roomId ?? '';
    if (!lus.has(cle)) {
      const jeu = { walls: st.walls.filter((w) => niveauDe(w) === etage), openings: st.openings.filter((w) => niveauDe(w) === etage), rooms: st.rooms };
      const sol = solDesMurs(jeu.walls);
      const salle = part && pieceAMeubler(jeu, part, [], sol);
      lus.set(cle, part && salle ? { part, salle, sol, faces: facesDesMurs(jeu.walls) } : null);
    }
    return lus.get(cle);
  };
  return {
    gene: (o, bain, autres) => {
      const la = chez(bain);
      if (!la) return 0;
      const moi = meublePose(o, la.sol);
      const tapis = o.modele === 'tapisBain';
      // Le moteur laisse un tapis partout : sous une porte il la bloque, sous un meuble il ne se voit pas.
      const epais = (m: MeublePose): MeublePose => (tapis && m.haut - m.bas < 0.05 ? { ...m, cle: undefined, category: undefined, haut: m.bas + 0.1 } : m);
      const defauts = (meubles: readonly ObjectData[]) => jugerSurPlace({ ...la.salle, meubles: meubles.map((x) => epais(meublePose(x, la.sol))) }, epais(moi)).filter((d) => d.grave).map((d) => d.sorte);
      // Le rideau pend au-dessus du tapis : compté comme un meuble, il l'envoyait sur le côté, sous le WC.
      const graves = defauts(autres.filter((x) => x.id !== bain.id && !(tapis && suitUnBain(x)) && loinDe(x, { x: moi.cx, z: moi.cz }) < 3));
      return (
        (graves.includes('mur') ? 4 : 0) +
        (graves.includes('porte') ? 2 : 0) +
        (graves.includes('chevauche') ? (tapis ? 0.3 : 1) : 0) +
        // Sous le receveur, ou dedans : en dernier recours.
        (defauts([bain]).includes('chevauche') ? MAL_MIS : 0)
      );
    },
    rentrer: (o, bain) => {
      const la = chez(bain);
      if (!la) return o;
      const box = { width: o.width, depth: o.depth, yaw: Math.atan2(o.transform[2], o.transform[0]) };
      const p = pushOutOfWalls({ x: o.transform[12], z: o.transform[14] }, box, la.part.walls, la.part.labelAt, la.part.surface?.pts, { x: bain.transform[12], z: bain.transform[14] }, la.faces);
      return { ...o, transform: o.transform.map((v, i) => (i === 12 ? p.x : i === 14 ? p.z : v)) };
    },
  };
}

/**
 * LE PETIT OBJET QUE LE DOIGT GLISSE : sur quel meuble il se poserait, à chaque
 * image. La même règle que `setObjectCenter` au lâcher (`auPointSurUnMeuble`).
 */
export function posableAuDoigt(st: Pick<ScanState, 'walls' | 'rooms' | 'objects'>, id: string, aimant = 0): ((x: number, z: number) => ReturnType<typeof auPointSurUnMeuble>) | null {
  const o = st.objects.find((x) => x.id === id);
  if (!o) return null;
  const [sol, etage] = [solSous(st, o), duMemeEtage(st, o)];
  if (!sePose(o.modele) && !porteurDe(o, etage, sol)) return null;
  const auMur = leLongDuMur(st, aimant);
  return (x, z) => auPointSurUnMeuble(o, { x, z }, etage, sol, auMur);
}

/**
 * LA TABLE ET SES CHAISES, lues une fois au début du geste, et où elles vont
 * quand elle bouge. Contre les murs de son étage seulement : ceux du dessous
 * ne l'arrêtent pas. Et ce qui est posé dessus. Null pour ce que rien ne suit.
 */
export function tableeAuDoigt(
  st: Pick<ScanState, 'walls' | 'openings' | 'rooms' | 'fixtures' | 'photos' | 'objects' | 'ceiling' | 'niveauCourant'>,
  id: string,
): { tablee: Tablee | null; suivre: (table: ObjectData) => ObjectData[] } | null {
  const meuble = st.objects.find((o) => o.id === id);
  const tablee = tableeDe(meuble, st.objects);
  const poses = meuble ? posesSur(meuble, duMemeEtage(st, meuble), solSous(st, meuble)) : [];
  const avecLui = meuble ? sesCompagnons(meuble, duMemeEtage(st, meuble)) : [];
  if (meuble && avecLui.length > 0) {
    const lieu = lieuDesBains(st);
    const siens = new Set([meuble.id, ...avecLui.map((o) => o.id)]);
    const autres = st.objects.filter((o) => !siens.has(o.id));
    return { tablee, suivre: (la) => compagnonsAvec(meuble, la, avecLui, autres, lieu) };
  }
  if (meuble && poses.length > 0) {
    const sol = solSous(st, meuble);
    const avec = tablee && tableeAuDoigtSeule(st, tablee);
    return {
      tablee,
      suivre: (la) => [
        ...(avec?.suivre(la) ?? []),
        // Chacun fait place à ceux d'avant : étiré, le meuble les resserre.
        ...poses.reduce<ObjectData[]>((deja, o) => [...deja, suivreSonMeuble(o, meuble, la, deja, sol)], []),
      ],
    };
  }
  return tablee && tableeAuDoigtSeule(st, tablee);
}

function tableeAuDoigtSeule(
  st: Pick<ScanState, 'walls' | 'openings' | 'rooms' | 'fixtures' | 'photos' | 'objects' | 'ceiling' | 'niveauCourant'>,
  tablee: Tablee,
): { tablee: Tablee; suivre: (table: ObjectData) => ObjectData[] } {
  const { walls, rooms } = jeuDuNiveau(st, niveauDe(st.rooms.find((r) => r.id === tablee.table.roomId)) ?? st.niveauCourant);
  const faces = facesDesMurs(walls);
  const part = roomParts(walls, rooms).find((p) => p.roomId === roomOf(tablee.table));
  return {
    tablee,
    suivre: (table) => {
      // Autour de la table telle que le plan la montre, retenue contre le mur. Le
      // doigt parti bien au-delà, une chaise se dessinait dehors, dans la rue.
      const f = empriseAuPlan(table, part, faces);
      const t = [...table.transform];
      t[12] = f.cx;
      t[14] = f.cz;
      return emmenerLesChaises(tablee, { ...table, transform: t }, walls, faces);
    },
  };
}

/** `setObjectYaw` sans l'écriture. */
export function meubleTourne(obj: ObjectData, yaw: number): ObjectData | null {
  if (!sontFinis(yaw)) return null;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const t = [...obj.transform];
  t[0] = cos;
  t[2] = sin;
  t[8] = -sin;
  t[10] = cos;
  return { ...obj, transform: t };
}

/** Les meubles de son étage : celui du dessous n'arrête pas celui du dessus. */
function duMemeEtage(st: { objects?: ObjectData[]; rooms: ScanState['rooms'] }, o: ObjectData): ObjectData[] {
  const etage = (x: ObjectData) => niveauDe(st.rooms.find((r) => r.id === x.roomId));
  return (st.objects ?? []).filter((x) => etage(x) === etage(o));
}

/**
 * Les autres meubles de son étage, sans ce qui est posé sur lui, ni le rideau et la
 * paroi de sa douche : cela le suit, cela ne l'arrête pas. Sauf le micro-ondes relevé, souvent pris entre le meuble bas et le haut.
 */
function sansCeQuIlPorte(st: { objects?: ObjectData[]; rooms: ScanState['rooms']; walls: WallSeg[] }, o: ObjectData): ObjectData[] {
  const etage = duMemeEtage(st, o);
  const siens = new Set([...posesSur(o, etage, solSous(st, o)).filter((x) => !microOndesReleve(x)), ...sesCompagnons(o, etage)].map((x) => x.id));
  return siens.size > 0 ? etage.filter((x) => !siens.has(x.id)) : etage;
}

/** Ceux qui peuvent l'arrêter quand il grandit : pas ses propres chaises, qui lui font place. */
function duMemeEtageSansSesChaises(st: { objects?: ObjectData[]; rooms: ScanState['rooms']; walls: WallSeg[] }, o: ObjectData): ObjectData[] {
  const siennes = new Set(avecSesChaises(o.id, st.objects ?? []).slice(1));
  return sansCeQuIlPorte(st, o).filter((x) => !siennes.has(x.id));
}

/** `resizeObjectSide` sans l'écriture : le meuble étiré, et l'aimant a-t-il pris ? */
export function meubleEtire(
  st: { walls: WallSeg[]; rooms: ScanState['rooms']; objects?: ObjectData[] },
  obj: ObjectData,
  cote: 'largeur+' | 'largeur-' | 'profondeur+' | 'profondeur-',
  distance: number,
  depuis?: { width: number; depth: number; cx: number; cz: number },
): { objet: ObjectData; accroche: boolean } {
  const yaw = Math.atan2(obj.transform[2], obj.transform[0]);
  // Axe de la largeur, puis celui de la profondeur : la même convention
  // que le plaquage et la poussée.
  const axe =
    cote === 'largeur+' || cote === 'largeur-'
      ? { x: Math.cos(yaw), z: Math.sin(yaw) }
      : { x: -Math.sin(yaw), z: Math.cos(yaw) };
  const sens = cote.endsWith('+') ? 1 : -1;
  const n = { x: axe.x * sens, z: axe.z * sens };
  // La direction du bord lui-même : elle sert aux rayons de butée.
  const leLong = { x: -n.z, z: n.x };
  const surLargeur = cote.startsWith('largeur');
  // Tout se calcule depuis l'état du DÉBUT du geste : sans ce point
  // fixe, les corrections de l'aimant et de la butée se cumulent d'une
  // image à l'autre, et le meuble part en vrille.
  const base = depuis ?? {
    width: obj.width,
    depth: obj.depth,
    cx: obj.transform[12],
    cz: obj.transform[14],
  };
  const avant = surLargeur ? base.width : base.depth;
  const long = surLargeur ? base.depth : base.width;
  // Dix centimètres au minimum : en deçà, le meuble devient un trait
  // qu'on ne sait plus attraper.
  let apres = Math.max(0.1, Math.min(12, avant + distance));
  /*
    LE BORD OPPOSÉ NE BOUGE PAS : c'est lui le point fixe du geste, et
    c'est de lui qu'on mesure tout le reste.
  */
  const fixe = {
    x: base.cx - n.x * (avant / 2),
    z: base.cz - n.z * (avant / 2),
  };
  const parts = roomParts(st.walls, st.rooms);
  const ici = { x: base.cx, z: base.cz };
  const part =
    parts.find((p) => p.roomId === obj.roomId) ??
    parts.find((p) => pointInPolygon(ici, p.surface?.pts ?? []));
  const murs = part?.walls ?? st.walls;
  /*
    ET LA MAÇONNERIE ARRÊTE LE GESTE.

    Un meuble qu'on agrandit contre un mur le traversait : on tirait, il
    entrait dans la cloison, et le plan montrait un caisson au milieu du
    béton. Sur le chantier, un meuble qui bute est un meuble qui bute.

    Trois rayons plutôt qu'un — le milieu du bord fixe et ses deux
    bouts : un seul rayon manque le mur qu'un coin touche déjà, sur un
    logement dont les angles ne sont jamais droits.
  */
  if (distance > 0) {
    let libre = Infinity;
    for (const k of [-0.5, 0, 0.5]) {
      const de = {
        x: fixe.x + leLong.x * (long * k),
        z: fixe.z + leLong.z * (long * k),
      };
      const d = castToWall(de, n, murs, facesDesMurs(st.walls));
      if (d !== null) libre = Math.min(libre, d);
    }
    // Une butée qui vaudrait zéro — un bord déjà dans la maçonnerie —
    // écraserait le meuble : on ne la retient que si elle laisse de quoi
    // exister.
    if (isFinite(libre) && libre > 0.1) apres = Math.min(apres, libre);
  }
  // L'aimant : le bord tiré se pose sur le nu du mur qu'il longe, ou sur
  // le bout de celui qui se termine.
  const bord = {
    x: fixe.x + n.x * apres,
    z: fixe.z + n.z * apres,
  };
  const colle = snapSideToWalls(bord, n, long / 2, murs, undefined, facesDesMurs(st.walls));
  if (colle !== 0) {
    apres = Math.max(0.1, Math.min(12, apres + colle));
  }
  const etire = (long_: number): ObjectData => {
    const t = [...obj.transform];
    t[12] = fixe.x + n.x * (long_ / 2);
    t[14] = fixe.z + n.z * (long_ / 2);
    const width = surLargeur ? long_ : obj.width;
    const depth = surLargeur ? obj.depth : long_;
    // La cote tirée à la main devient LA référence, comme celle qu'on
    // tape : elle ne doit pas être reprise par l'ajustement en niche.
    return { ...obj, width, depth, baseWidth: width, baseDepth: depth, transform: t };
  };
  // Et le voisin l'arrête comme le mur : un meuble n'en traverse pas un autre.
  let bute = false;
  if (apres > avant) {
    const voisins = voisinsQuiArretent(etire(avant), duMemeEtageSansSesChaises(st, obj));
    // Le mur lu d'une boîte entière, et non de trois rayons : le bout d'un refend passait entre deux.
    const auMur = mordLesMurs(etire(avant), murs, st.walls);
    const mord = (l: number) => voisins.some((x) => seGenent(etire(l), x)) || auMur(etire(l));
    if (mord(apres)) {
      bute = true;
      let [bon, trop] = [avant, apres];
      while (trop - bon > 0.001) {
        const l = (bon + trop) / 2;
        if (mord(l)) trop = l;
        else bon = l;
      }
      apres = bon;
    }
  }
  return { objet: etire(apres), accroche: colle !== 0 || bute };
}

/**
 * UNE COTE VALABLE : un nombre fini, strictement positif, et pas délirant.
 *
 * Douze mètres est la borne haute de tout ce qui se saisit dans cette
 * application — un mur, un meuble, une pièce. Au-delà, ce n'est plus une
 * faute de frappe, c'est un calcul qui a dérapé.
 */
function estUneCote(v: number): boolean {
  return Number.isFinite(v) && v > 0 && v < 12;
}

/**
 * CE QUE L'ÉCRITURE A DONNÉ — revue « Agathe ».
 *
 * Le plan se disait enregistré, et le brouillon s'effaçait, AVANT que
 * l'écriture ait lieu (elle part six cents millisecondes plus tard) — et
 * même quand elle échouait : disque plein, le message disait « touchez
 * Enregistrer » sous un bouton déjà disparu, et le filet n'était plus là.
 * `apresEcriture` dit, une fois sur le disque, si tout ce qui a été demandé
 * jusqu'ici y est ; `surEchecDEcriture` rend le plan « à enregistrer ».
 */
let ecritureEnVol: Promise<boolean> = Promise.resolve(true);
let enAttenteDEcriture: ((ok: boolean) => void)[] = [];
let surEchecDEcriture: (id: string) => void = () => {};
export function apresEcriture(): Promise<boolean> {
  if (persistTimer) return new Promise((r) => enAttenteDEcriture.push(r));
  return ecritureEnVol;
}

/**
 * LE RELEVÉ EST SUR LE DISQUE, SA COPIE DE SECOURS S'EFFACE — pas avant : un
 * disque plein, ou l'app fermée pendant l'assemblage, et elle revient au
 * lancement suivant (voir `native/copieDeSecours`).
 */
export function lacherLaCopie(): void {
  Promise.all([apresEcriture(), brouillonEnVol]).then((ecrits) => {
    if (ecrits.every(Boolean)) effacerLaCopie();
  });
}

/**
 * Le « Reprendre » né d'une copie que le disque n'a pas voulue en brouillon :
 * la copie reste, et ne part que lorsqu'on a tranché pour ce relevé-là.
 */
let brouillonDeLaCopie: number | null = null;

/**
 * Un étage ou une pièce qui n'a pas pu s'ajouter à son plan, tant qu'il n'est pas
 * écrit à part : le brouillon est seul à le porter, et ne se réécrit pas sans lui.
 */
let scanCoupeAPart: (() => Promise<boolean>) | null = null;

/** Les plans de la dernière demande d'écriture, tant qu'elle attend. */
let plansEnAttente: SavedScan[] | null = null;

function persistSoon(saves: SavedScan[]) {
  if (persistTimer) clearTimeout(persistTimer);
  plansEnAttente = saves;
  persistTimer = setTimeout(() => ecrirePlans(saves), 600);
}

/**
 * L'ÉCRITURE EN ATTENTE PART TOUT DE SUITE — revue « fiabilité » : quand
 * l'app passe en arrière-plan, seul le brouillon s'écrivait. Un
 * « Enregistrer » suivi d'un appel ou d'un verrouillage attendait encore ses
 * six cents millisecondes, et iOS pouvait fermer l'app avant : la
 * bibliothèque n'était pas à jour, le plan revenait « à reprendre ». Rien à
 * faire quand aucune écriture n'attend.
 */
export function ecrirePlansMaintenant(): void {
  if (!persistTimer || !plansEnAttente) return;
  clearTimeout(persistTimer);
  ecrirePlans(plansEnAttente);
}

function ecrirePlans(saves: SavedScan[]) {
  persistTimer = null;
  plansEnAttente = null;
  const attente = enAttenteDEcriture;
  enAttenteDEcriture = [];
  const ecritures: Promise<boolean>[] = [];
  try {
    const vus = new Set<string>();
    for (const s of saves) {
      vus.add(s.id);
      // Revenu dans la bibliothèque (repris du compte…) : plus à garder.
      gardes.delete(s.id);
      const deja = ecrits.get(s.id);
      // Le même objet, à la même date : rien n'a bougé, rien à sérialiser.
      if (deja && deja.ref === s && deja.quand === s.updatedAt) continue;
      /*
        CE QUI EST EN MÉMOIRE EST À JOUR : chargé, il est passé par
        `migrateSave` ; fait par cette version, il est à son format. Il
        s'écrit donc estampillé (voir `SCHEMA_PLAN`), sans que chaque
        chemin qui fabrique un plan ait à y penser.
      */
      /*
        JAMAIS EN ARRIÈRE — revue « fiabilité » : un plan venu d'un appareil
        déjà mis à jour porte un format plus récent. Le réécrire au nôtre
        ferait croire à la version récente qu'il n'est pas migré, et elle
        rejouerait ses migrations sur des données déjà migrées.
      */
      const schema = Math.max(Number.isFinite(s.schema) ? (s.schema as number) : 0, SCHEMA_PLAN);
      const json = JSON.stringify(s.schema === schema ? s : { ...s, schema });
      /*
        Un plan chargé sans empreinte (voir `loadLibrary`) n'en reçoit pas
        ici non plus : la première écriture après une mise à jour réécrit
        les deux cents plans estampillés, et les hacher tous referait, une
        fois, les quatre cents millisecondes ôtées au chargement.
      */
      const empreinte = deja && deja.empreinte === '' ? '' : empreinteDe(json);
      // Sans empreinte, rien à comparer : on écrit.
      if (deja && empreinte !== '' && deja.empreinte === empreinte) {
        ecrits.set(s.id, { ref: s, quand: s.updatedAt, empreinte });
        continue;
      }
      ecrits.set(s.id, { ref: s, quand: s.updatedAt, empreinte });
      ecritures.push(
        ecrireLePlan(s, json, deja?.ref).then(
          () => true,
          (e) => {
            // Écriture perdue : on oublie ce qu'on croyait avoir écrit, la
            // prochaine sauvegarde réessaiera — et on le DIT.
            ecrits.delete(s.id);
            // « Enregistrer » revient : la consigne du message se suit.
            surEchecDEcriture(s.id);
            signalerPanne({
              quand: Date.now(),
              message:
                `« ${s.name} » n'a pas pu être enregistré : ` +
                `${e?.message ?? 'stockage indisponible'}. ` +
                'Libérez de la place, puis touchez Enregistrer.',
            });
            return false;
          },
        ),
      );
    }
    // Un plan disparu de la bibliothèque s'efface — mais JAMAIS avant
    // qu'elle soit entièrement chargée, ni un plan gardé (voir `gardes`).
    if (bibliothequeChargee) {
      for (const id of [...ecrits.keys()]) {
        if (vus.has(id) || gardes.has(id)) continue;
        ecrits.delete(id);
        originaux.delete(id);
        AsyncStorage.removeItem(scanKey(id)).catch(() => {});
        AsyncStorage.removeItem(avantKey(id)).catch(() => {});
      }
    }
    const liste = [...saves.map((s) => s.id), ...[...gardes].filter((id) => !vus.has(id))];
    // Pas encore tout lu : l'index sur le disque ne perd aucun de ses ids.
    const ecrireIndex = (ids: string[]) =>
      AsyncStorage.setItem(INDEX_KEY, JSON.stringify(ids));
    const index = bibliothequeChargee
      ? ecrireIndex(liste)
      : AsyncStorage.getItem(INDEX_KEY).then(
          (brut) => {
            let avant: unknown = null;
            try {
              avant = brut ? JSON.parse(brut) : null;
            } catch {
              avant = null;
            }
            const anciens = Array.isArray(avant)
              ? avant.filter((x): x is string => typeof x === 'string' && !liste.includes(x))
              : [];
            return [...liste, ...anciens];
          },
          () => liste,
        ).then(ecrireIndex);
    ecritures.push(
      index.then(
        () => true,
        (e) => {
          signalerPanne({
            quand: Date.now(),
            message:
              `La liste des scans n'a pas pu être écrite : ` +
              `${e?.message ?? 'stockage indisponible'}.`,
          });
          return false;
        },
      ),
    );
  } catch {
    // Un scan illisible ne doit pas emporter les autres.
    ecritures.push(Promise.resolve(false));
  }
  ecritureEnVol = Promise.all(ecritures).then((oks) => oks.every(Boolean));
  ecritureEnVol.then((ok) => attente.forEach((f) => f(ok)));
}

/**
 * Historique d'annulation : une pile de photos du plan, bornée.
 *
 * Les gestes continus (déplacer un coin, glisser un meuble) appellent leur
 * action des dizaines de fois par seconde : on ne photographie qu'une fois
 * par geste, en regroupant les appels de même nature rapprochés.
 */
interface Snapshot {
  walls: WallSeg[];
  openings: WallSeg[];
  objects: ObjectData[];
  rooms: RoomEntry[];
  fixtures: Fixture[];
  photos: ScanPhoto[];
  ceiling: CeilingFixture[];
  notes: PlanNote[];
  mesures: Mesure[];
  /*
    LE NORD AUSSI — agent testeur PLAN 2D : « Tourner le nord » posait un
    point de reprise, mais l'instantané ne le portait pas. « Annuler » ne
    rendait pas le nord, et défaisait en silence le geste d'avant.
  */
  north: number | null;
  /**
   * LE TABLEAU RELEVÉ AUSSI — agent testeur ÉLECTRICITÉ : « Vider le
   * tableau » promettait que « Annuler » du plan le rendait ; l'instantané ne
   * le portait pas, et un quart d'heure de relevé des départs partait pour
   * de bon. Absent d'un instantané : on n'y touche pas.
   */
  existant?: TableauExistant | null;
  /** Les numéros du tableau : « Annuler » rend le circuit ET son numéro. */
  reperes?: Reperes | null;
  /**
   * LE REPÈRE DES PASSAGES DE L'IPHONE SUIT L'ÉTAGE — testeur « robustesse » :
   * « Annuler » un recalage rendait les murs, pas le repère, et compléter
   * l'étage le dédoublait. Absent d'un instantané : on n'y touche pas (voir
   * `empilerUnReleve`, qui le retire quand l'iPhone change de session).
   */
  passagesNatifs?: ScanState['passagesNatifs'];
  /**
   * LE NOM QUE CE GESTE A RECOMPTÉ — testeur « robustesse » : « T4 » devenu
   * « T8 » à l'étage restait « T8 » une fois l'étage annulé. Les deux noms, et
   * pas seulement l'ancien : un nom tapé entre-temps ne ressemble à aucun, et
   * il reste.
   */
  renomme?: { avant: string; apres: string };
  /**
   * La clé du geste qui a mené à l'état SUIVANT (celle de `pushHistory`) :
   * « Annuler » dit ce qu'il défait, « Refaire » ce qu'il rétablit (voir
   * `store/libelleDuGeste`). Elle ne part jamais dans l'état du magasin.
   */
  cle?: string;
  /**
   * CE POINT EST UN RELEVÉ QU'ON A REFAIT : « Annuler » le rend, avec les
   * passages que l'iPhone garde sous ce numéro (voir `native/passagesDeCote`).
   */
  jeton?: number;
  /** Sa copie à la corbeille, tant qu'il est remplacé : le rendre l'en retire. */
  copie?: SavedScan;
}
const HISTORY_MAX = 40;
const history: Snapshot[] = [];

/** Ce qui fait LE PLAN À L'ÉCRAN, et rien des réglages : voir `photoDuPlan`. */
const CLES_DU_PLAN = [
  'walls', 'openings', 'objects', 'rooms', 'fixtures', 'photos', 'ceiling', 'notes', 'mesures', 'existant', 'reperes', 'north',
  'devis', 'modelPath', 'scanName', 'client', 'address', 'currentSaveId', 'cleDuReleve', 'passagesNatifs',
  'piecesEcartees', 'niveauCourant', 'arrivage', 'resultOrigin', 'dirty',
] as const satisfies readonly (keyof ScanState)[];
export interface PhotoDuPlan {
  etat: Pick<ScanState, (typeof CLES_DU_PLAN)[number]>;
  history: Snapshot[];
  avenir: Snapshot[];
  savedDepth: number;
  signatureEnregistree: string;
}
/**
 * LA MENUISERIE QU'ON VIENT DE POSER, et le point de reprise de sa pose —
 * revue « Sophie » : poser une fenêtre puis taper ses cotes demandait deux
 * « Annuler » pour la retirer. Tant que rien d'autre n'est venu s'inscrire
 * dans l'historique, ses cotes complètent la pose au lieu d'en être un
 * geste de plus.
 */
let ouverturePosee: { id: string; reprise: Snapshot | undefined } | null = null;
/** La clé du geste que le dernier « Annuler » ou « Refaire » a traversé ; `null` s'il n'y avait rien. */
let dernierRetour: string | null = null;
/**
 * CE QUE LE DERNIER « ANNULER » (OU « REFAIRE ») VIENT DE TRAVERSER : la clé
 * de son geste (voir `Snapshot.cle` et `store/libelleDuGeste`), `null` s'il
 * n'y avait plus rien à défaire.
 */
export function cleDuDernierRetour(): string | null {
  return dernierRetour;
}
/** Les meubles avant et après ce geste : de quoi dire LESQUELS reviennent (voir `libelleDuRetour`). */
let meublesDuRetour: MeublesDuRetour | null = null;
export const meublesDuDernierRetour = (): MeublesDuRetour | null => meublesDuRetour;
let lastKey = '';
let lastAt = 0;

/**
 * LE NOM D'UN RELEVÉ NEUF — assez court pour tenir.
 *
 * Il s'appelait « Scan du 25/08 à 23h45 » : vingt et un caractères, quand
 * l'en-tête du plan en affiche dix-huit. Il était donc tronqué À CHAQUE
 * FOIS — « Scan du 25/08 à 2… » —, dès la première seconde, sur l'écran où
 * l'on passe le plus de temps, et pareil dans la bibliothèque.
 *
 * Trois mots n'y servaient à rien : « du », « à », et la place qu'ils
 * prennent. « Scan 25/08 · 23h45 » dit exactement la même chose et tient.
 *
 * LES RELEVÉS EXISTANTS NE SONT PAS RENOMMÉS : un nom est ce que
 * l'électricien a sous les yeux depuis des semaines, parfois ce qu'il a
 * dicté au client. Seuls les nouveaux prennent la forme courte.
 */
/**
 * APRÈS « ANNULER » OU « REFAIRE », ON VOIT CE QUI A CHANGÉ — revue
 * « Hugo » : annuler le scan de l'étage laissait la vue sur un niveau vidé
 * (« Aucun mur détecté », et le seul bouton remettait tout à zéro) ;
 * annuler un renommage de l'étage, depuis le rez-de-chaussée, ne montrait
 * rien. La vue va au niveau touché ; s'il est vide, au plus proche qui ne
 * l'est pas.
 */
export function niveauApresRetour(
  avant: readonly WallSeg[],
  apres: readonly WallSeg[],
  courant: number,
  piecesAvant: readonly { niveau?: number }[] = [],
  piecesApres: readonly { niveau?: number }[] = [],
): number {
  const deja = new Set<unknown>(avant);
  const nouveaux = new Set<unknown>(apres);
  const memesPieces = new Set<unknown>(piecesAvant);
  const touche =
    apres.find((w) => w.type === 'wall' && !deja.has(w)) ??
    avant.find((w) => w.type === 'wall' && !nouveaux.has(w)) ??
    piecesApres.find((r) => !memesPieces.has(r));
  let cible = touche ? niveauDe(touche) : courant;
  const niveaux = [...new Set(apres.filter((w) => w.type === 'wall').map((w) => niveauDe(w)))];
  if (niveaux.length > 0 && !niveaux.includes(cible)) {
    cible = niveaux.reduce((m, n) => (Math.abs(n - cible) < Math.abs(m - cible) ? n : m), niveaux[0]);
  }
  return niveaux.length === 0 ? courant : cible;
}

/** Le niveau où s'ouvre un plan : le rez-de-chaussée s'il a des murs, sinon le plus bas. */
export function niveauDeDepart(walls: readonly WallSeg[]): number {
  const niveaux = [...new Set(walls.filter((w) => w.type === 'wall').map((w) => niveauDe(w)))];
  if (niveaux.length === 0 || niveaux.includes(NIVEAU_RDC)) return NIVEAU_RDC;
  return Math.min(...niveaux);
}

export function defaultName(d: Date, pieces?: { name?: string; kind?: RoomKind | null }[]): string {
  /*
    CE QU'ON A RELEVÉ, PLUTÔT QUE L'HEURE — revue « Bernard » : la pièce
    était reconnue « Chambre », le plan s'appelait « Scan 13/10 · 21h31 ».
    Une pièce nommée donne son nom, plusieurs leur nombre ; la date reste.
  */
  const jour = jourEnLettres(d.getDate(), d.getMonth());
  const nommees = (pieces ?? []).filter((p) => (p.name ?? '').trim() !== '');
  if (pieces && pieces.length === 1 && nommees.length === 1) {
    const nom = nommees[0].name!.trim();
    if (nom.length <= 10) return `${nom} du ${jour}`;
  }
  /*
    UN T2 EST UN T2 — revue « Yasmine », agente immobilière : « 5 pièces »
    pour un séjour, une chambre, une salle de bains, un WC et un couloir ;
    en immobilier, c'est un T5. On compte les pièces PRINCIPALES : séjour,
    chambres, salle à manger, et toute pièce qu'on n'a pas su nommer.
  */
  if (pieces && pieces.length > 1) {
    const principales = pieces.filter((p) =>
      p.kind
        ? p.kind === 'living' || p.kind === 'bedroom' || p.kind === 'sejourCuisine' || p.kind === 'dining'
        : !/couloir|entr[ée]e|d[ée]gagement|placard|dressing|cellier|buanderie|garage|wc|toilette|bain|eau|cuisine/i.test(p.name ?? ''),
    ).length;
    return principales > 0 ? `T${principales} du ${jour}` : `${pieces.length} pièces du ${jour}`;
  }
  // L'heure se lit dessous, dans « Mes plans » : ici, elle faisait couper le nom.
  return `Scan du ${jour}`;
}

/*
  LE PLAN PREND LE NOM DE SON CHANTIER — peaufinage APPLI : la bibliothèque
  se remplissait de « Scan du 19 oct. » et de « T3 du 19 oct. » qu'il fallait
  renommer un par un, alors que le client et l'adresse étaient déjà tapés
  pour le dossier. Tant que le plan porte encore un nom donné par l'app
  (`defaultName`), le client — ou à défaut le début de l'adresse — le
  remplace, en gardant ce que le nom disait du logement : « Dupont · T3 ».
  Un nom choisi à la main n'est jamais touché.
*/
export function nomDuChantier(nomActuel: string, client: string, adresse: string): string | null {
  const m = nomDonneParLApp(nomActuel);
  // « Plan du 31 déc. » : un plan dessiné gardait son nom, il le garde.
  if (!m || /^Plan\b/.test(m.quoi)) return null;
  const qui = client.trim() || adresse.split(/[,\n]/)[0].trim();
  if (!qui) return null;
  // « T3 », « 4 pièces », « Chambre » : ce que le nom disait du logement ; sinon la date.
  const logement = m.quoi === 'Scan' ? m.jour : m.quoi;
  return couperLeNom(`${qui} · ${logement}`, NOM_PLAN_MAX);
}

export interface ScanState {
  screen: Screen;
  /** Le plan que la page du diagnostic examine (voir `ouvrirDiagnostic`). */
  diagnosticId: string | null;
  supported: boolean | null;
  scanning: boolean;
  paused: boolean;
  processing: boolean;
  error: string | null;
  /** Le scan s'est arrêté tout seul, relevé gardé : pourquoi (voir `ui/interruption`). */
  interruption: RaisonInterruption | null;
  /** L'iPhone cherche la pièce d'avant ; le scan n'a pas commencé (voir `RoomScanRaccord.swift`). */
  chercheLaPieceDAvant: boolean;

  // Pendant le scan (aperçu temps réel)
  /**
   * MURS QUE ROOMPLAN VOIT MAL, en direct.
   *
   * Chaque surface arrive avec la confiance qu'il lui accorde, deux fois
   * par seconde — et l'app n'en gardait que le NOMBRE de murs. C'est
   * pourtant là que tout se joue : un mur douteux se repasse en dix
   * secondes tant qu'on est dans la pièce, et coûte une demi-heure de
   * retouches une fois rentré (trous à combler, linteaux à remonter,
   * pièces qui ne se referment pas).
   */
  mursDouteux: number;
  /** Le plus proche des murs mal vus, nommé (voir `murDouteux`). */
  murDouteux: MurDouteux | null;
  /** L'instant où le mur désigné a été bien vu : l'écran le fête. */
  murValideA: number;
  /**
   * LE MUR QUI MANQUE, en direct — le plus grand trou du contour (m), zéro
   * quand la pièce est fermée. On le dit au moment de terminer, pendant
   * qu'on peut encore aller le balayer (voir `ScanScreen`).
   */
  trouContour: number;
  /**
   * Le scan en cours COMPLÈTE le relevé au lieu de le remplacer : c'est
   * une pièce de plus, et l'appareillage déjà posé doit survivre.
   */
  complementEnCours: boolean;
  /**
   * L'IDENTITÉ DU RELEVÉ À L'ÉCRAN, côté passages de l'iPhone.
   *
   * Revue « Agathe » : « Scanner une pièce » réunissait la pièce du jour aux
   * passages que l'iPhone gardait EN MÉMOIRE — ceux de la veille avant un
   * redémarrage (aucun), ceux d'un autre chantier scanné entre-temps. Le
   * plan ne montrait plus que la pièce neuve, ou les pièces d'un autre
   * client. Un relevé scanné reçoit une clé ; les passages de l'iPhone
   * portent celle du relevé qui les a faits (`passagesNatifs`). Seuls des
   * passages À CE PLAN se réunissent.
   */
  cleDuReleve: string | null;
  /**
   * Les passages que l'iPhone garde : de quel relevé, de quel niveau, et de
   * combien ils ont été décalés en entrant dans le plan (le pré-calage d'un
   * étage). Non persisté : un redémarrage les efface, côté iPhone aussi.
   */
  /**
   * LES PIÈCES RETIRÉES D'UN PLAN SCANNÉ — revue « Thomas » : la pièce du
   * voisin, scannée par erreur puis retirée, revenait à chaque passage, car
   * l'iPhone relivre tous les passages faits. On garde son contour ; ce que
   * le passage suivant y relivre ne revient pas. Comme les passages, non
   * enregistré : un redémarrage les efface, côté iPhone aussi.
   */
  piecesEcartees: PieceEcartee[];
  /** Les pièces que le dernier passage a posées à côté du plan, faute de pouvoir les réunir. */
  piecesACote: string[];
  passagesNatifs: {
    cle: string;
    niveau: number;
    dx: number;
    dz: number;
    /**
     * LA ROTATION DU RECALAGE (radians) — revue « Nadia » : un étage tourné
     * de 7° pour se poser sur le rez-de-chaussée gardait ses passages à 0°.
     * Le passage brut tourne d'abord autour de l'origine de sa session,
     * puis glisse de (dx, dz). Absente : pas de rotation.
     */
    angle?: number;
    /** Le plan tel que ce passage l'a rendu : ce qui en diffère est une retouche (voir `geometry/retouches`). */
    rendu?: PlanRendu;
    /** Où en était le chemin de la caméra (voir `pieceRescannee`). */
    trajet?: number;
    /**
     * LES SCANS POSÉS À CÔTÉ, que l'iPhone relivre à chaque fois : leur premier
     * nom, et la marque de ce qu'ils ont laissé au plan. Les suivants se
     * réunissent sans eux ; un seul refus arrêtait tout le logement.
     */
    ecartes?: { lot: string; marque?: string; meubles?: MeubleVu[] }[];
    /** Les meubles réunis au plan, là où l'iPhone les a livrés (voir `geometry/meublesDesScans`). */
    meubles?: MeubleVu[];
    /** L'un d'eux l'a été sous le doute (voir `Memoire.doute`). */
    doute?: boolean;
  } | null;
  /** Les passages de l'iPhone sont ceux du plan et du niveau à l'écran. */
  passagesDuPlanOuvert: () => boolean;
  /**
   * L'ÉTAGE qu'on regarde. Le plan, le métré et l'établi ne montrent que
   * lui ; le niveau du dessous s'affiche en filigrane, pour se repérer.
   */
  niveauCourant: number;
  /**
   * Le niveau que le prochain scan viendra remplir, quand on a demandé
   * « Ajouter un étage ». `null` = un scan ordinaire.
   */
  etageEnCours: number | null;
  /**
   * LE TABLEAU TROUVÉ SUR PLACE. `null` tant qu'on n'en a pas relevé un :
   * un chantier neuf ne porte pas de feuille « existant ».
   */
  existant: TableauExistant | null;
  /** Les numéros gardés avec le plan, ou rien tant qu'il n'a été ni enregistré ni sorti (voir `reperes`). */
  reperes: Reperes | null;
  /** Garde les numéros qu'on vient de montrer. N'est ni un geste ni une modification. */
  retenirLesReperes: () => void;
  /** Un document part : ses numéros ne changent plus. */
  ecrireLesReperes: () => void;
  /** Note un départ de plus sur le rail ; rend son identifiant. */
  /** `coffret` : la rangée ou la largeur qu'il a fallu ajouter pour lui (voir `placeAuTableau`), dans le même « Annuler ». */
  ajouterDepart: (d: Omit<DepartExistant, 'id'>, coffret?: { rangees?: number; parRangee?: number }) => string;
  /** Corrige un départ déjà noté. */
  modifierDepart: (id: string, champs: Partial<DepartExistant>) => void;
  retirerDepart: (id: string) => void;
  /** Décrit le contenant : rangées, modules par rangée, note libre. */
  decrireTableau: (t: Partial<Omit<TableauExistant, 'departs'>>) => void;
  /** Le coffret change de largeur : ce qui n'y tient plus passe à la rangée suivante. Rend combien, ou `null`. */
  elargirLeTableau: (parRangee: number) => number | null;
  /**
   * CONSTITUE LE TABLEAU D'APRÈS CELUI QU'ON VOYAIT — relevé du patron : la
   * feuille d'édition s'ouvrait vide quand la 3D montrait le tableau que le
   * plan appelle. Ne fait rien si un tableau est déjà constitué.
   */
  constituerLeTableau: (t: TableauExistant) => void;
  /** Repart d'un tableau vide (qui reste constitué : vide, il se dessine vide). */
  viderLeTableau: () => void;
  /** Le tableau déduit du plan a été vérifié sur place : il devient un relevé. */
  confirmerLeReleve: () => void;
  /**
   * Retire la rangée `k`, VIDE, où qu'elle soit : celles du dessous
   * remontent (voir `sansLaRangee`). Une rangée garnie ne bouge pas.
   */
  retirerLaRangee: (k: number) => void;
  /**
   * Déplace un organe sur le rail : d'une place à gauche ou à droite dans sa
   * rangée (`pas`), ou dans une autre rangée, à la suite de ce qui y est.
   */
  deplacerDepart: (id: string, vers: { pas?: -1 | 1; rangee?: number }, coffret?: { rangees?: number; parRangee?: number }) => void;
  /** Change d'étage. */
  allerAuNiveau: (n: number) => void;
  /** Arme le prochain scan pour cet étage ; `null` désarme. */
  scannerUnEtage: (n: number | null) => void;
  /**
   * Glisse un étage entier au-dessus de celui du dessous, murs, meubles et
   * plafonniers compris. Les autres niveaux ne bougent pas.
   */
  recalerNiveau: (n: number, dx: number, dz: number) => void;
  /**
   * TOURNE UN ÉTAGE de `angle` radians autour de son centre — tout ce qui
   * y vit le suit : murs, menuiseries, meubles, plafond, notes.
   */
  tournerNiveau: (n: number, angle: number) => void;
  /**
   * RETIRE UN ÉTAGE DU DOSSIER, avec tout ce qui vit dessus.
   *
   * Relevé du patron : « rien ne peut se séparer ». Le menu savait ajouter
   * un étage et le recaler, jamais le retirer — un relevé raté restait dans
   * le dossier pour toujours, et c'est justement le relevé qu'on rate le
   * plus souvent : on monte un escalier, on scanne trois murs de travers,
   * et il n'y a plus qu'à recommencer le dossier entier.
   *
   * Le dernier niveau ne se retire pas : un dossier sans un seul mur n'est
   * pas un dossier, c'est un plan vierge — et cela se demande autrement.
   */
  retirerNiveau: (n: number) => void;
  /**
   * Range le relevé qui arrive à l'étage `n`, sans toucher aux niveaux déjà
   * présents. C'est « compléter le relevé » à l'envers : rien à fusionner,
   * ce ne sont pas les mêmes murs.
   */
  finalizeEtage: (r: ScanResult, n: number) => void;
  setComplement: (v: boolean) => void;
  wallCount: number;
  objectCount: number;
  doorCount: number;
  windowCount: number;
  /** Remet à zéro les compteurs au démarrage d'un scan. */
  beginScan: () => void;

  // Scan courant — SOURCE DE VÉRITÉ paramétrique :
  // le plan 2D et la vue 3D se dérivent de `walls`, jamais du maillage.
  modelPath: string | null;
  scanName: string;
  /** Client et adresse du chantier courant (vides = non renseignés). */
  client: string;
  address: string;
  currentSaveId: string | null;
  /** Modifications du plan non enregistrées (bouton de sauvegarde visible). */
  dirty: boolean;
  /** Ce que l'app vient d'adapter pour qu'une porte se range, à dire une fois ; `null` s'il n'y a rien. */
  adaptee: { id: string; mot: string; rienDeFait?: true } | null;
  /** Pièces du scan courant, dans l'ordre de capture. */
  rooms: RoomEntry[];
  /** Renomme une pièce ; nom vide = plus de cartouche nommé. */
  setRoomName: (roomId: string, name: string) => void;
  /** Peint les murs d'une pièce. `null` la ramène au blanc du dessin. */
  setRoomPeinture: (roomId: string, cle: string | null) => void;
  /** Choisit le sol d'une pièce. `null` le rend à la maquette. */
  setRoomSol: (roomId: string, cle: string | null) => void;
  /** Une ambiance : murs et sol de plusieurs pièces, en UN geste annulable. */
  appliquerAmbiance: (roomIds: string[], peinture: string | null, sol: string | null, gardentLeurSol?: string[]) => void;
  /** Peint les murs de plusieurs pièces (« Tout le logement »), en UN geste annulable. */
  setPeintureDesPieces: (roomIds: string[], cle: string | null) => void;
  /** Pose le même sol sur plusieurs pièces, en UN geste annulable. */
  setSolDesPieces: (roomIds: string[], cle: string | null) => void;
  /** La teinte libre du sol d'une pièce (#RRGGBB). `null` rend celle du nuancier. */
  setRoomSolTeinte: (roomId: string, hex: string | null) => void;
  /** La même teinte libre de sol sur plusieurs pièces, en UN geste annulable. */
  setSolTeinteDesPieces: (roomIds: string[], hex: string | null) => void;
  /** Peint un mur d'une pièce, côté pièce. `null` lui rend la teinte de la pièce. */
  setMurAccent: (roomId: string, wallId: string, cle: string | null) => void;
  /** La même chose pour un mur en plusieurs morceaux, ou pour tous : UN geste annulable. */
  setMursAccent: (roomId: string, wallIds: string[], cle: string | null) => void;
  /** Teinte un meuble (#RRGGBB). `null` lui rend sa couleur d'origine. */
  setObjectTeinte: (objectId: string, hex: string | null) => void;
  /** Cale une photo sur l'élévation de son mur. `null` la remet au neutre. */
  setPhotoCalage: (photoId: string, calage: Calage | null) => void;
  /** Retire une pièce du scan (sa géométrie part avec elle). */
  removeRoom: (roomId: string) => void;
  /**
   * DÉPLACE UNE PIÈCE ENTIÈRE, avec ce qu'elle porte.
   *
   * Une pièce ajoutée tombe à côté du plan : il faut pouvoir la pousser
   * contre celle qui la jouxte. On translate donc ses murs, son mobilier,
   * son appareillage et ses points lumineux d'un bloc — tout ce qui la
   * compose reste à sa place DANS la pièce.
   *
   * Et à l'arrivée, elle S'AIMANTE : si l'un de ses murs se retrouve à
   * moins de vingt-cinq centimètres d'un mur parallèle du plan, elle se cale
   * dessus exactement. C'est ce qui permet de construire un appartement sans
   * jamais viser au pixel.
   *
   * Une pièce qui PARTAGE déjà un mur ne bouge pas : la déplacer
   * déchirerait sa voisine. Elle est déjà à sa place, par construction.
   */
  /**
   * Glisse une pièce. `aimant` (par défaut) : l'aimant et la soudure des
   * murs qui se recouvrent — au LÂCHER seulement pendant un glisser au doigt.
   */
  /** `'surPlace'` : soudée là où elle est, sans chercher mieux à côté. */
  moveRoom: (roomId: string, dx: number, dz: number, aimant?: boolean | 'surPlace') => void;
  /** « C'est sa place » : ce qui attendait à côté du plan y reste, et l'on n'en reparle plus. */
  laisserOuElleEst: () => void;
  /** Réunit deux pièces en une : la cloison qui les sépare cesse de les séparer. */
  mergeRooms: (a: string, b: string) => void;
  /** Oublie le chantier d'avant (voir `reset`) sans changer d'écran : un scan neuf commence. */
  repartirANeuf: () => void;
  /** Pose une cloison en travers d'une pièce, puis redétecte : elle se scinde. */
  splitRoom: (roomId: string) => void;
  /**
   * COUPE LA PIÈCE À UNE COTE DONNÉE, d'une cloison de l'épaisseur donnée —
   * voir `coupeDePiece`. Rend faux quand la coupe ne tombe pas dans la
   * pièce (rien n'est alors touché, pas même l'historique).
   */
  couperPiece: (roomId: string, saisie: SaisieCoupe) => boolean;
  /**
   * Relit le graphe des murs et refait la liste des pièces — d'UN niveau,
   * celui qu'on regarde à défaut d'un autre. Les autres n'en savent rien.
   */
  redetectRooms: (niveau?: number) => void;
  /**
   * LE BOUT D'UN MUR TIRÉ AU DOIGT, à l'endroit `p` : de côté, le mur glisse, parallèle à lui-même ; dans son
   * sens, c'est le mur qu'il touche qui avance. Jamais plié. `vuDe` : la pièce d'où on le tient.
   */
  tirerLeBout: (id: string, end: 'a' | 'b', p: Pt, vuDe?: string | null) => void;
  /**
   * LE COIN LÂCHÉ — comme `moveWallPoint`, puis la pièce qu'il vient de
   * fermer (ou de couper en deux) naît, dans la même annulation. Pas pendant
   * le glissé : une pièce clignoterait sous le doigt. Et seulement quand un
   * contour de plus se ferme : une pièce retirée exprès ne revient pas.
   */
  poserLeCoin: (id: string, end: 'a' | 'b', p: Pt) => void;
  /** Redresse le niveau affiché sur sa propre trame : les angles redeviennent droits. */
  straightenPlan: () => void;
  /** Hauteur sous plafond d'une pièce (applique à tous ses murs). */
  setRoomHeight: (roomId: string, height: number) => void;
  /**
   * LA MÊME HAUTEUR PARTOUT — un plancher est coulé d'un seul tenant.
   *
   * Le réglage par pièce reste juste, mais sur un T4 c'est huit fois le
   * même geste. Voir l'action pour ce qui suit, et ce qui ne suit pas.
   */
  /** `tout` : les faux plafonds choisis aussi. Rend ceux qu'elle a gardés, et leur hauteur. */
  setAllRoomHeights: (height: number, tout?: boolean) => ReadonlyMap<string, number>;
  /**
   * La hauteur d'UN mur, sans toucher aux autres.
   *
   * Une retombée de poutre, une sous-pente, un muret de cuisine à 1,10 m :
   * la hauteur d'un logement n'est pas une constante par pièce, et c'est
   * elle qui commande le métré du mur, sa surface à peindre et la place
   * qu'on a pour poser un appareil.
   */
  setWallHeight: (wallId: string, height: number) => void;
  /**
   * UN CAISSON SOUS PLAFOND CONTRE CE MUR, du côté de cette pièce — de nu à
   * nu, collé à son plafond (voir `geometry/caisson`). Rend son identifiant.
   */
  ajouterCaisson: (wallId: string, roomId: string) => string | null;
  /**
   * LE CAISSON CONTRE UN AUTRE MUR DE SA PIÈCE — bonus du manque proposé par
   * l'agent testeur MEUBLES : pivoté, un caisson traversait la pièce comme
   * une poutre. Il se recolle de nu à nu contre le mur choisi, avec sa
   * profondeur et sa retombée, sous le même identifiant. Rend `false` si ce
   * mur ne borde pas sa pièce.
   */
  recollerCaisson: (id: string, wallId: string) => boolean;
  /** Retire un mur du plan (et les ouvertures qu'il portait). */
  removeWall: (wallId: string) => void;
  /**
   * RETIRE UN RETOUR — le pan de mur entre `t0` et `t1` (fractions de sa
   * longueur), et lui seul : le reste du mur, ses portes, ses appareils et
   * les pièces qu'il borde restent (diagnostic du patron : « impossible de
   * supprimer un retour de mur »).
   */
  retirerUnRetour: (wallId: string, t0: number, t1: number) => void;
  /**
   * COUPE UN MUR EN DEUX à `distance` mètres de son début `a` : deux pans
   * soudés au point de coupe, qu'on plie ou qu'on déplace ensuite chacun.
   * Refusé au milieu d'une menuiserie ou à moins de 10 cm d'un bout.
   */
  couperMur: (wallId: string, distance: number) => string | null;
  /**
   * COPIE UNE PIÈCE ET TOUT CE QU'ELLE PORTE, à côté d'elle.
   *
   * Trois chambres qui se ressemblent, deux WC : on les équipait une par
   * une, aux mêmes cotes. Le gain n'est pas la géométrie — quatre murs se
   * retracent vite — c'est l'APPAREILLAGE.
   */
  duplicateRoom: (roomId: string) => string | null;
  /**
   * Repose une pièce RECTANGULAIRE à ses cotes, coin haut-gauche fixe.
   *
   * Un contour libre n'a pas de « largeur × profondeur » unique : le geste
   * ne s'applique qu'aux rectangles, et les autres gardent leurs murs.
   */
  /**
   * Repose une pièce rectangulaire à ses cotes. `auNu` : ce sont des cotes
   * INTÉRIEURES, de mur à mur (une pièce dessinée, voir `contourAuNu`).
   */
  resizeRoom: (roomId: string, largeur: number, profondeur: number, opts?: { auNu?: boolean }) => void;
  /**
   * Etire une piece RECTANGULAIRE par un de ses bords, le bord oppose fixe.
   *
   * `depuis` porte l'emprise au DEBUT du geste, et la poignee envoie la
   * distance TOTALE parcourue : sans ce point fixe, chaque image repart
   * d'une cote deja bornee et la piece part en vrille — le defaut filme sur
   * le chantier avec les meubles (voir `resizeObjectSide`).
   */
  resizeRoomSide: (
    roomId: string,
    cote: 'largeur+' | 'largeur-' | 'profondeur+' | 'profondeur-',
    distance: number,
    depuis?: { x0: number; z0: number; largeur: number; profondeur: number },
  ) => void;
  /**
   * JUSQU'OÙ CE CÔTÉ SE TIRE, en cotes intérieures : au plus, contre la première
   * pièce sur son chemin ; au moins, ce que ses meubles demandent. `course` : de
   * combien il peut avancer. `null` : il ne se tire pas (contour libre, mur commun, mur relevé).
   */
  bornesDuCote: (
    roomId: string,
    cote: 'largeur+' | 'largeur-' | 'profondeur+' | 'profondeur-',
  ) => { min: number; max: number; course: number; recul: number } | null;
  /**
   * Trace un mur entre deux points choisis sur le plan. Le premier est
   * généralement l'extrémité d'un mur existant, pour que le nouveau s'y
   * raccroche ; le second se déplace ensuite par sa poignée.
   *
   * `epaisseur` : celle qu'on a choisie à la pose (absente, celle de tous).
   * `depuis` : le mur de départ — le neuf entre dans SA pièce, sans quoi
   * l'onglet et la jonction en T ne se feraient pas (`wallQuads` n'assemble
   * que les murs d'une même pièce). `duTrace` : un pan dessiné dans une
   * suite, qui garde ses quelques centimètres. Rend l'identifiant du mur posé.
   */
  addWallBetween: (
    a: Pt,
    b: Pt,
    opts?: {
      epaisseur?: number;
      depuis?: string;
      duTrace?: boolean;
      /** Le mur dont celui-ci est la suite, tout droit : il en prend le corps, et n'en fait qu'un si son bout est libre. */
      suite?: string;
      /** Ce qui restait d'un trait, les murs qu'il longe retirés : il n'y a plus rien à en retirer. */
      reste?: boolean;
      /** Une part d'un trait déjà coupé aux murs qu'il croise : il ne se recoupe pas. */
      coupe?: boolean;
    },
  ) => string | undefined;
  /**
   * POSE UN TRACÉ DE MURS — relevé du patron : « ajouter un mur exactement
   * là où on le souhaite ». Les coins posés au doigt ou aux cotes
   * (`traceMurs.ts`) deviennent :
   *   — `ferme` : une PIÈCE, en un seul « Annuler ». Tracée seule
   *     (`accroche` faux), ses coins sont les coins INTÉRIEURS — ce qu'on
   *     mesure au mètre — et les axes passent une demi-épaisseur dehors ;
   *     accrochée au plan, ses coins sont des axes et elle partage les murs
   *     qu'elle longe ;
   *   — sinon une suite de murs, un « Annuler » par mur (`addWallBetween` :
   *     soudure aux coins, jonction en T, pièce redécoupée si elle se ferme).
   * Rend la pièce créée et le nombre de murs posés, ou `null` si le tracé
   * n'en fait rien (moins de deux coins, contour croisé, pièce minuscule).
   */
  poserLeTrace: (
    coins: Pt[],
    opts: { ferme: boolean; epaisseur?: number; accroche?: boolean },
  ) => { roomId: string | null; murs: number } | null;
  /**
   * LES COINS DU TRACÉ EN COURS — testeur « robustesse » : ils ne vivaient
   * que dans l'écran du plan. « Retour » rangeait le travail avant que
   * l'écran, en se démontant, ne pose les murs : le plan n'était nulle part.
   * Ici, ce qui range le travail les voit.
   */
  traceEnCours: TraceEnCours | null;
  /** Pose le tracé en cours tel quel, un mur par pan, et le clôt. */
  poserLeTraceEnCours: () => void;
  /**
   * UNE PIÈCE DE N COINS (axes des murs), comme `addRoomRect` en a quatre :
   * les murs qui existent déjà sur ses côtés sont repris, ce qui dépasse
   * reste à elle (`souderLesRecouvrements`). Rend son identifiant.
   */
  addRoomPolygone: (coins: Pt[], opts?: { nom?: string; epaisseur?: number }) => string | null;
  /**
   * L'ÉPAISSEUR D'UN MUR — cloison, doublage, mur, porteur. Voir
   * `EPAISSEURS` et `WallSeg.epaisseur`.
   */
  setEpaisseurMur: (id: string, epaisseur: number) => void;
  /** Les morceaux de mur trop minces pour un caisson de porte à galandage passent à dix centimètres, d'un seul geste. */
  epaissirPourLeCaisson: (ids: string[]) => void;
  /**
   * LA NATURE D'UN MUR — porteur, cloison en plaque de plâtre, doublage, à
   * démolir, à créer ; `null` la retire. Voir `natureMurs`.
   */
  setNatureMur: (id: string, nature: NatureMur | null) => void;
  /** Tout le bord d'un balcon d'un seul geste : en garde-corps, ou en murs. */
  setBordsDuBalcon: (ids: string[], gardeCorps: boolean) => void;
  /**
   * DEVINE LA NATURE DE TOUS LES MURS qui n'en ont pas de choisie (épaisseur,
   * façade — voir `devinerNature`). Rend le nombre de murs qui en ont reçu
   * une ou en ont changé.
   */
  devinerLesNaturesDuPlan: () => number;
  /**
   * COMBLE UN TROU DU RELEVÉ — le mur manquant, et la porte avec.
   *
   * Le défaut de scan le plus courant : une porte ouverte que la caméra
   * traverse, et le logement sort en deux morceaux. Le geste tend le mur
   * d'un bout à l'autre et, si l'écart a la taille d'une menuiserie, y
   * pose la porte que le scan n'a pas vue — le tout en UN pas d'histoire.
   */
  comblerTrou: (trou: TrouDeReleve) => void;
  /** Pose d'un coup les murs qui ferment un endroit resté ouvert (voir `geometry/fermetures`). Rend le plus long mur posé. */
  fermerLaPiece: (fermetures: readonly Fermeture[]) => string | null;
  /** Écrit une réparation du contrôle, en un seul « Annuler » (voir `store/reparer`). */
  reparer: (changes: Partial<Pick<ScanState, 'walls' | 'openings' | 'objects' | 'fixtures' | 'ceiling'>>) => void;
  /**
   * « C'EST UN PLACARD » — le recoin fermé qui contient `at`, poché en noir
   * comme une gaine, devient une pièce (`RoomEntry.declaree`), sous un seul
   * « Annuler ».
   */
  declarerRecoin: (at: Pt, nom?: string) => void;
  /**
   * AJOUTE UNE PIÈCE RECTANGULAIRE au plan, et rend son identifiant.
   *
   * Un logement ne se scanne pas toujours d'un trait : on relève le séjour,
   * on est appelé ailleurs, on revient pour la chambre. Jusqu'ici, la seule
   * porte de sortie était « Nouveau scan » — qui efface tout. On pose donc
   * une pièce de la taille demandée, accolée au plan existant, qu'on ajuste
   * ensuite au doigt comme n'importe quel mur.
   */
  /**
   * Cree une piece RECTANGULAIRE entre deux coins tires au doigt.
   *
   * Rend son identifiant, ou `null` si le rectangle est trop petit pour
   * etre une piece. Voir l'action pour le pourquoi du geste.
   */
  /**
   * Pose une piece rectangulaire AU MILIEU de ce qui existe, prete a etre
   * poussee et etiree. Rend son identifiant.
   */
  addRoomLibre: (largeur: number, profondeur: number, nom?: string, opts?: { auNu?: boolean }) => string | null;
  /**
   * UNE PIÈCE D'UN GESTE (choix 50) : elle s'accroche à la meilleure cloison,
   * sa porte vers la voisine et sa fenêtre en façade. Cotes intérieures.
   * `mur` : celui qu'on a touché. `doigt` : elle est tenue, et s'aimante au mur
   * le plus proche. Aucune place : posée à côté, sans rien percer. Un seul « Annuler ».
   */
  /**
   * SUR UN PLAN DESSINÉ, deux murs qui se doublent, un bout qui ne ferme rien :
   * l'app y remet de l'ordre et vérifie que le plan en sort juste. `false` : elle n'a rien touché.
   */
  remettreDAplomb: (wallIds: string[]) => boolean;
  poserUnePiece: (largeur: number, profondeur: number, nom: string, ou?: { mur?: string | null; doigt?: Pt }) => string | null;
  /** La piece cesse d'etre neuve : son trait se ferme. */
  arreterPiece: (roomId: string) => void;
  /** `seule` : posée telle quelle, sans s'accrocher à rien. */
  addRoomRect: (
    a: Pt,
    b: Pt,
    nom?: string,
    opts?: { seule?: boolean },
  ) => string | null;
  addRoomBox: (
    largeur: number,
    profondeur: number,
    nom: string,
    /**
     * LE MUR CONTRE LEQUEL ON L'ACCOLE, s'il y en a un.
     *
     * C'est ce qui permet de bâtir un appartement de proche en proche :
     * on touche un mur, on ajoute une pièce, elle se pose de l'autre côté
     * en PARTAGEANT ce mur — pas à côté, pas par-dessus, accolée. Le mur
     * mitoyen appartient alors aux deux pièces, comme dans un vrai
     * logement, et la cloison ne se dessine qu'une fois.
     */
    contreWallId?: string | null,
    /** `auNu` : largeur et profondeur sont intérieures (voir `resizeRoom`). `vers` : de ses places le long du mur, la plus proche de ce point. */
    opts?: { auNu?: boolean; vers?: Pt },
  ) => string;
  /** Appareillage électrique posé sur les murs (prises, commandes, RJ45…). */
  fixtures: Fixture[];
  /** Cap du scan : d'où vient le nord. `null` = boussole muette. */
  north: number | null;
  /**
   * Pose un appareil sur un mur, à 20 cm du coin bas gauche de la face qui
   * regarde la pièce. Renvoie son identifiant, pour l'ouvrir aussitôt.
   */
  /**
   * Pose un appareil sur un mur.
   *
   * `at` vise une abscisse précise SUR LA FACE, en mètres : c'est ce que
   * donne un retour de mur choisi au plan. Sans elle, l'appareil se pose au
   * milieu, comme avant.
   */
  /**
   * `cote` : la face où poser (+1 / −1). À défaut, celle de la pièce que le
   * mur borde — sur une cloison, la première trouvée, d'où l'intérêt de la dire.
   */
  addFixture: (kind: FixtureKind, wallId: string, at?: number, cote?: 1 | -1, hauteur?: number) => string | null;
  /** Déplace un appareil sur sa face : cote depuis le bord, hauteur d'axe. */
  /**
   * RÉPÈTE UN APPAREIL LE LONG DE SON MUR, AU PAS DE LA SÉRIE.
   *
   * Relevé du patron : « duplication d'un appareil — six socles identiques,
   * c'est six poses ; il n'existe aucun geste de duplication ».
   *
   * Rend l'identifiant de la copie, ou `null` quand il n'y a de place nulle
   * part : un appareil posé dans une baie vitrée ou hors du mur est pire
   * qu'une copie qu'on refait à la main.
   */
  repeterFixture: (id: string) => string | null;
  moveFixture: (id: string, along: number, height: number) => void;
  /**
   * LE GESTE FINI, RIEN NE RESTE SUPERPOSÉ : sous la même plaque (`plaque`), ou à
   * la place libre la plus proche (`cote`), dans le même « Annuler » que le geste.
   * Aucune place : il revient où il était (`depuis`, sur la face). `null` : rien à faire.
   */
  rangerLAppareil: (id: string, options?: { depuis?: { x: number; y: number }; seul?: boolean }) => 'plaque' | 'cote' | 'plein' | null;
  /** Bascule l'appareil sur l'autre face du mur, sans le déplacer si la place y est libre. `false` : aucune place. */
  flipFixture: (id: string) => boolean;
  /**
   * PORTE L'APPAREIL (ou sa plaque entière) SUR UN AUTRE MUR, sans le
   * supprimer ni le reposer : hauteur, nature, liens, plaque gardés. `at` :
   * l'abscisse visée sur la face du nouveau mur (m) ; sans elle, le milieu
   * de la plus grande place libre. `cote` : la face ; sans elle, celle qui
   * donne dans la pièce de l'appareil. Rend `false` si rien n'a bougé.
   */
  deplacerVersLeMur: (id: string, wallId: string, at?: number, cote?: 1 | -1) => boolean;
  /**
   * L'APPAREIL QU'ELLE DESSERT (« LV », « PL »…, voir `USAGES`) — il
   * s'écrit dans son symbole. `undefined` le retire.
   */
  setFixtureUsage: (id: string, usage: string | undefined) => void;
  /**
   * Repose les DEUX appareils d'un ensemble d'un coup.
   *
   * Choisir « ensemble centré » déplace aussi le premier : il faut donc
   * pouvoir écrire les deux positions dans la même retouche, sinon
   * l'annulation en défait la moitié.
   */
  placeAssembly: (
    baseId: string,
    movedId: string,
    base: { along: number; height: number },
    moved: { along: number; height: number },
  ) => void;
  /** Sort un appareil de son ensemble et l'écarte franchement. `false` : aucune place. */
  splitFixture: (id: string, along: number) => boolean;
  /** Photos de repérage du scan courant. */
  /**
   * Le PLAFOND : points lumineux, détecteurs, caméras, bouches de VMC.
   *
   * Une liste à part de l'appareillage mural, parce que ce n'est pas le
   * même objet : un appareil de plafond se repère à deux coordonnées dans
   * la pièce, pas sur une face de mur à une hauteur.
   */
  ceiling: CeilingFixture[];
  /**
   * Les mots écrits sur le plan — voir {@link PlanNote}.
   *
   * Ils ne comptent dans aucun métré et ne pèsent sur aucun contrôle : ce
   * sont des mots pour l'humain qui posera. C'est précisément pour ça
   * qu'ils n'avaient nulle part où aller.
   */
  notes: PlanNote[];
  /** Écrit une note à un point du plan. Un texte vide n'en crée aucune. */
  addNote: (text: string, at: Pt) => void;
  /** Déplace une note. */
  moveNote: (id: string, at: Pt) => void;
  /** Corrige le texte d'une note. Le vider la retire. */
  editNote: (id: string, text: string) => void;
  /** Retire une note. */
  removeNote: (id: string) => void;
  /**
   * LES COTES DE LA RÈGLE LIBRE — relevé du patron, point 7 de la réflexion
   * « grand public » : mesurer entre deux points du plan, et garder la cote.
   */
  mesures: Mesure[];
  /** Garde une cote, à l'étage affiché. Une cote nulle n'en crée aucune. */
  addMesure: (a: Pt, b: Pt) => void;
  /** Retire une cote gardée. */
  removeMesure: (id: string) => void;
  /** Pose un appareil au plafond, dans la pièce dont on donne le contour. */
  addCeiling: (
    kind: CeilingKind,
    roomId: string,
    at: Pt,
    /** La ligne à laquelle il appartient, quand on pose en série. */
    ligne?: { row: string; axe: SpotAxis },
  ) => string;
  moveCeiling: (id: string, at: Pt) => void;
  /**
   * POSE UN RUBAN LED — un tracé ouvert ou fermé dans la pièce (voir
   * `ruban.ts`). Rend son identifiant, ou `undefined` sans tracé valable.
   */
  addRuban: (roomId: string, trace: Pt[], ferme: boolean, retrait?: number) => string | undefined;
  /** Retrace un ruban à un autre retrait, sous un seul « Annuler ». */
  retracerRuban: (id: string, trace: Pt[], retrait?: number) => void;
  removeCeiling: (id: string) => void;
  /** Repose toute une ligne de spots : nouvelles places, nouvel axe. */
  setCeilingRow: (row: string, pts: Pt[], axe: SpotAxis) => void;
  /** Retire la ligne entière, d'un seul repentir. */
  removeCeilingRow: (row: string) => void;
  /**
   * Relie une commande murale à un point de plafond, ou défait le lien.
   *
   * C'est LE trait du plan d'électricien : celui qui dit quel interrupteur
   * allume quoi. Sans lui, un plan montre six commandes et huit points sans
   * jamais dire lequel va avec lequel.
   */
  toggleCeilingCommand: (ceilingId: string, fixtureId: string) => void;
  photos: ScanPhoto[];
  /** Punaise une photo sur un mur, à la cote donnée. */
  /**
   * Punaise une photo sur un mur. `asset` est son identifiant durable dans
   * la photothèque, quand l'utilisateur a laissé l'application l'y ranger.
   */
  addPhoto: (
    wallId: string,
    along: number,
    path: string,
    asset?: string,
  ) => string;
  /**
   * Redemande au coffre l'image d'une photo dont le fichier a disparu —
   * après une réinstallation, typiquement — et réécrit le cache.
   *
   * Rend l'issue, pour que la fiche de la photo l'explique : `repose`, ou
   * pourquoi pas — accès refusé, accès limité (la photo est peut-être hors
   * de la sélection), image effacée des Photos, ou photo jamais confiée à
   * la photothèque.
   */
  reposerPhoto: (id: string) => Promise<IssueRepose>;
  /**
   * Dépose un relevé sous le compte, pour qu'il survive au téléphone.
   *
   * Silencieux : sans compte, sans serveur ou sans réseau, il ne se passe
   * rien — c'est un filet, jamais une condition pour travailler.
   */
  deposerAuCompte: (id: string, qui: Identite | null) => Promise<void>;
  /**
   * L'ÉTAT DE LA SAUVEGARDE EN LIGNE — peaufinage APPLI : un dépôt manqué
   * (pas de réseau, serveur muet) ne se disait nulle part ; on croyait ses
   * plans à l'abri. `enAttente` : les plans dont le dernier envoi a échoué ;
   * `dernierEnvoi` : l'heure du dernier envoi réussi.
   */
  envoiEnLigne: { enAttente: string[]; dernierEnvoi: number | null };
  /** Renvoie les plans dont l'envoi a échoué ; rend combien sont passés. */
  renvoyerLesPlansEnAttente: (qui: Identite | null) => Promise<number>;
  /** Compare le téléphone au compte, et envoie ce qui manque ou a vieilli en ligne ; rend combien sont passés. */
  mettreEnLigneCeQuiManque: () => Promise<number>;
  /**
   * Redescend les relevés que le compte garde et que ce téléphone n'a pas,
   * et rend leur nombre. C'est le geste d'après une réinstallation. Un plan
   * coupé en route laisse la reprise à refaire : voir `repriseAuBesoin`.
   */
  reprendreDuCompte: (qui: Identite | null) => Promise<number>;
  removePhoto: (id: string) => void;
  /**
   * Presse-papier d'appareillage : le relevé d'un mur, cotes comprises.
   *
   * Dans un couloir ou une chambre symétrique, on repose trois fois le même
   * équipement, à la même cote du coin. Le refaire à la main, c'est trois
   * fois l'occasion de se tromper d'un centimètre.
   */
  /** Relève l'appareillage d'un mur (face intérieure). */
  /**
   * Noue ou dénoue le lien entre un appareil mural et sa commande — le
   * même geste qu'au plafond. Refuse ce qui ne se commande pas (courant
   * faible, circuits spécialisés) et ce qui ne commande pas (une prise
   * n'allume rien) : la garde vit ICI, quel que soit le chemin.
   */
  toggleFixtureCommand: (fixtureId: string, commandeId: string) => void;
  /**
   * NOUER (OU DÉNOUER) LE LIEN ENTRE DEUX ÉLÉMENTS, DANS N'IMPORTE QUEL SENS.
   *
   * Relevé du patron : « si on clique sur un interrupteur, on ne voit pas
   * "lier", alors que sur prise et éclairage si. »
   *
   * Le geste n'existait que dans UN sens : on tenait la prise, on désignait
   * l'interrupteur. L'inverse — tenir l'interrupteur et désigner ce qu'il
   * allume — était impossible, alors que c'est le sens naturel quand on pose
   * une installation : on sait qu'il y a une commande à l'entrée, on cherche
   * ce qu'elle commandera.
   *
   * LA RÈGLE VIT DONC ICI, SUR LA PAIRE, et non dans l'écran à l'endroit du
   * geste. On donne deux identifiants, le magasin trouve lequel commande et
   * lequel s'allume — et l'ordre des appuis cesse d'avoir un sens, ce qui est
   * la bonne réponse puisqu'il n'en a jamais eu pour l'utilisateur.
   *
   * Rend FAUX quand la paire n'a pas de sens : deux interrupteurs, deux
   * prises, un courant faible. L'écran s'en sert pour le dire.
   */
  lierElements: (aId: string, bId: string) => boolean;
  /** Repose le relevé sur un autre mur. Renvoie le nombre d'appareils posés. */
  /**
   * Un appareil vient d'être rangé à côté d'un autre, sous une plaque
   * commune : l'écran de face le propose à l'utilisateur, qui choisit le
   * côté ou recentre l'ensemble. Consommé une fois lu.
   */
  pendingJoin: { moved: string; base: string } | null;
  clearPendingJoin: () => void;
  /** L'appareil que l'app vient d'écarter du côté où une porte à galandage se range : le mur vu de face le dit. Consommé une fois lu. */
  ecarte: string | null;
  clearEcarte: () => void;
  /**
   * Oriente le plan à la main, quand le scan n'a pas de cap.
   *
   * Les relevés d'avant la boussole n'en ont pas, et refaire le scan d'un
   * appartement pour une aiguille serait absurde. La valeur suit la même
   * convention que celle du magnétomètre : cap de l'axe −Z du repère de
   * scan, en degrés horaires depuis le nord.
   */
  setNorth: (deg: number | null) => void;
  /** Renseigne le client et l'adresse du chantier courant. */
  setClientInfo: (client: string, address: string) => void;
  /** Renomme une entrée de la bibliothèque sans l'ouvrir. */
  renameSave: (id: string, name: string) => void;
  /** Copie une entrée : même plan, autre nom, autre vie. Rend l'id de la copie, ou null. */
  duplicateSave: (id: string) => string | null;
  /**
   * Remet l'appareillage tel qu'il était — pour abandonner ce qu'on vient
   * de poser sur un mur sans toucher au reste du plan.
   */
  restoreFixtures: (list: Fixture[]) => void;
  /**
   * ACCEPTER OU REFUSER LE PONTAGE D'UNE PRISE.
   *
   * Relevé du patron, sur la fiche de pose : « on propose de lier le câblage
   * élec des prises entre elles ; on peut refuser pour faire un circuit
   * indépendant par prise ». Le pontage est proposé par défaut — c'est
   * l'installation courante — et ce geste le retire.
   */
  basculerPontage: (id: string) => void;
  /**
   * LIER DES SPOTS EN UNE LIGNE, OU EN SORTIR UN.
   *
   * Relevé du patron : « on doit pouvoir lier des spots entre eux pour la
   * logique de pontage, et délier un spot sur une ligne ». Une ligne, c'est
   * un pontage : les spots s'y tirent de proche en proche au lieu de
   * redescendre chacun au tableau (voir `planRoutes`).
   *
   * `lierPlafond` rattache un spot à la ligne d'un autre — et crée la ligne
   * si le voisin n'en a pas encore. `delierPlafond` l'en sort, et il repart
   * seul du tableau.
   */
  lierPlafond: (id: string, voisin: string) => void;
  delierPlafond: (id: string) => void;
  removeFixture: (id: string) => void;
  /**
   * Retire d'un geste l'appareillage d'une pièce — ses appareils muraux (ceux
   * qui donnent dans la pièce) et son plafond. Rend le nombre d'éléments retirés.
   */
  viderAppareillage: (roomId: string) => number;
  /**
   * Reporte l'appareillage d'une pièce dans une autre : appareils muraux mur
   * à mur (même orientation), plafond à la même place relative. Rend le
   * nombre d'éléments copiés et celui qui n'a pas trouvé de place.
   */
  copierEquipement: (sourceId: string, cibleId: string) => { copies: number; sansPlace: number };
  /**
   * Annule la dernière retouche. Vide = plus rien à annuler. La clé du
   * geste défait se lit ensuite par `cleDuDernierRetour`.
   */
  undo: () => void;
  /** Les points de reprise du moment : un repère, à rendre à `retouchesDepuis`. */
  pointsDeReprise: () => readonly object[];
  /** Combien de gestes l'historique compte de plus qu'à ce repère : ce qu'« Annuler » aurait à défaire. */
  retouchesDepuis: (repere: readonly object[]) => number;
  /** Refait ce qu'une annulation vient de retirer. Voir `avenir`. */
  redo: () => void;
  canUndo: boolean;
  /** Y a-t-il quelque chose à refaire ? (une annulation, non suivie d'un
   *  geste neuf) */
  canRedo: boolean;
  /** D'où vient l'écran résultat : le bouton retour y renvoie. */
  resultOrigin: 'scan' | 'library';
  walls: WallSeg[];
  openings: WallSeg[];
  objects: ObjectData[];

  // Bibliothèque persistée
  saves: SavedScan[];
  /**
   * La bibliothèque du téléphone a été RELUE depuis le stockage.
   *
   * Tant que c'est faux, `saves` est vide parce qu'on n'a pas encore lu —
   * pas parce qu'il n'y a rien. La reprise du compte s'y fie : comparer le
   * coffre à une bibliothèque pas encore lue redescendrait en double des
   * plans déjà là.
   */
  savesCharges: boolean;
  /** Le disque se lit : on ne sait pas encore si un plan en cours attend (voir `quandLu`). */
  lectureEnCours: boolean;
  /**
   * LES PLANS QUI N'ONT PAS PU ÊTRE LUS — leurs identifiants. Ils restent
   * sur le disque ; la bibliothèque le dit et propose de les envoyer au
   * support (voir `brutDuPlanIllisible`).
   */
  plansIllisibles: string[];
  /**
   * Efface du téléphone un plan illisible, après qu'on l'a demandé. Sa copie
   * en ligne, si elle existe, n'est PAS touchée : c'est peut-être la seule
   * qui se lise encore.
   */
  oublierPlanIllisible: (id: string) => Promise<void>;
  /**
   * Renvoie au serveur les suppressions faites sans réseau. Rend le nombre
   * de suppressions confirmées.
   */
  rejouerLesSuppressions: () => Promise<number>;
  /** Dossiers de la bibliothèque, dans l'ordre de création. */
  folders: ScanFolder[];
  /** Crée un dossier et renvoie son identifiant. */
  addFolder: (name?: string) => string;
  renameFolder: (id: string, name: string) => void;
  /** Supprime le dossier ; les scans qu'il contenait reviennent à la racine. */
  removeFolder: (id: string) => void;
  /** Range un scan dans un dossier, ou l'en sort (`null`). */
  moveToFolder: (scanId: string, folderId: string | null) => void;

  // Apparence : clair par défaut, bascule manuelle.
  themePref: ThemePref;
  /**
   * LA TEINTE D'ACCENT — voir `ui/accents`.
   *
   * Une CLÉ, jamais une couleur : une palette qui s'ajuste d'une version
   * à l'autre suit alors le réglage, au lieu de le laisser figé sur un
   * hexadécimal dont plus personne ne sait le nom.
   */
  accentPref: string;
  /**
   * L'ICÔNE DE L'APPLICATION — voir `ui/icone`.
   *
   * À PART de la teinte, et c'est iOS qui l'impose : changer d'icône fait
   * apparaître une alerte du système, qu'on ne veut pas voir surgir trois
   * fois pendant qu'on compare des teintes.
   */
  iconePref: string;
  setThemePref: (p: ThemePref) => void;
  setAccentPref: (cle: string) => void;
  setIconePref: (cle: string) => void;

  // Couleur des portes/fenêtres (2D, 3D, PDF). Décoché par défaut.
  showOpeningColors: boolean;
  setShowOpeningColors: (v: boolean) => void;

  // Meubles visibles (sinon : murs et sols seuls). Activé par défaut.
  showFurniture: boolean;
  setShowFurniture: (v: boolean) => void;
  /** Le chiffrage du plan ouvert, en transit : ni lu ni montré (voir `DevisEnregistre`). */
  devis: DevisEnregistre | null;

  // Surface au sol : fond pointillé + valeur en m². Activée par défaut.
  showSurfaces: boolean;
  setShowSurfaces: (v: boolean) => void;
  /**
   * LES SURFACES DE LA MAQUETTE, à part de celles du plan — comme les cotes.
   * Le plan s'ouvre avec ses pièces nommées ; la 3D, sur ses meubles et ses
   * murs seulement (relevé du patron).
   */
  show3DSurfaces: boolean;
  setShow3DSurfaces: (v: boolean) => void;
  /**
   * LE SOL EN 3D, INDÉPENDANT DES SURFACES — relevé du patron : « Sol (activé
   * par défaut, et doit être indépendant de “Surfaces”, qui doit afficher les
   * surfaces uniquement) ». « Surfaces » ne pose plus que les étiquettes des
   * pièces et leurs mètres carrés ; le sol, ses lattes ou son image relevée
   * ont leur propre calque.
   */
  showSol: boolean;
  setShowSol: (v: boolean) => void;
  /** Les notes écrites sur le plan, affichées ou non (hors édition). */
  showNotes: boolean;
  setShowNotes: (v: boolean) => void;
  /** Les repères des photos sur le plan, affichés ou non (hors édition). */
  showPhotos: boolean;
  setShowPhotos: (v: boolean) => void;
  /** Une grille de cinquante centimètres sous le plan, pour estimer d'un coup d'œil. */
  showGrille: boolean;
  setShowGrille: (v: boolean) => void;
  /** Les repères des menuiseries (P1, F1, B1…), ceux du carnet du PDF. */
  showReperesBaies: boolean;
  setShowReperesBaies: (v: boolean) => void;

  // Couleurs et textures relevées au scan (2D, 3D, PDF). Décoché par défaut.
  showTextures: boolean;
  /**
   * Murs pleins en 3D, ou écorché.
   *
   * L'écorché efface le mur qui nous fait face pour montrer la pièce ; c'est
   * le bon réglage neuf fois sur dix — c'est donc celui d'ouverture — mais
   * pas quand on veut juger un volume bâti ou montrer une façade. Le choix
   * reste à l'utilisateur.
   */
  solidWalls: boolean;
  toggleSolidWalls: () => void;
  /**
   * Le haut des murs en noir dans la 3D, comme sur le plan (demande du
   * patron) ; éteint, il prend la couleur du mur. Un goût, pas un calque de
   * travail : il se retient d'un plan à l'autre.
   */
  hautDesMursNoir: boolean;
  setHautDesMursNoir: (v: boolean) => void;
  setShowTextures: (v: boolean) => void;

  setScreen: (s: Screen) => void;
  /** Ouvre la page du diagnostic d'un plan enregistré. */
  ouvrirDiagnostic: (id: string) => void;
  /**
   * UN RACCOURCI A DEMANDÉ UN RELEVÉ — voir `ui/raccourci`.
   *
   * Le drapeau vit ici et non dans l'accueil parce que la demande peut
   * arriver alors que l'accueil n'est même pas monté : on dit la phrase
   * en marchant, l'app était restée sur un plan. L'accueil le consomme
   * quand il paraît, et le scan part par SON chemin — celui du bouton.
   */
  raccourciEnAttente: boolean;
  /** Où le plan s'ouvre, demandé par l'accueil : le plan le consomme en paraissant. */
  gesteDOuverture: '3d' | 'ra' | 'decorer' | 'envoyer' | 'visiter' | 'meubler' | null;
  setRaccourciEnAttente: (v: boolean) => void;
  setSupported: (v: boolean) => void;
  /** `refait` : ce scan remplace un étage ou une pièce déjà au plan, il ne s'y ajoute pas. */
  setScanning: (v: boolean, refait?: boolean) => void;
  setPaused: (v: boolean) => void;
  setProcessing: (v: boolean) => void;
  setError: (m: string | null) => void;
  applyLiveUpdate: (u: ScanUpdate) => void;
  /**
   * `refait` : on REFAIT un relevé (voir `refaireLeReleve`). Il reste en
   * bibliothèque jusqu'à « Continuer avec ce plan ». `remplace` est un essai
   * plus ancien dont on n'a plus besoin (jamais une pile) : il part une fois
   * le nouveau sur le disque. Sans un seul mur neuf, rien ne change.
   */
  finalize: (r: ScanResult, refait?: { remplace: string | null; complet: boolean }) => void;
  /** Le plan d'un relevé d'un seul tenant, sans rien poser à l'écran ni en bibliothèque. */
  planDuReleve: (r: ScanResult) => {
    walls: WallSeg[];
    openings: WallSeg[];
    /** Les meubles relevés, puis les mêmes avec les caissons sous plafond. */
    objects: ObjectData[];
    objetsDuPlan: ObjectData[];
    kept: RoomEntry[];
    photosAuto: ScanPhoto[];
  };
  /**
   * UN PASSAGE DE PLUS, réuni au relevé courant.
   *
   * Le logement se scanne pièce par pièce, et `StructureBuilder` (iOS 17)
   * aligne les passages : le résultat REMPLACE la géométrie DU NIVEAU
   * affiché. Mais l'électricien a pu poser vingt prises entre-temps — les
   * perdre parce qu'il ajoute une chambre serait pire que tout. On remplace
   * donc les murs, les ouvertures et les meubles du relevé ; on GARDE
   * l'appareillage, le plafond, les photos, ce qui a été tracé ou posé à la
   * main, et les autres niveaux.
   *
   * Des passages qui ne sont pas ceux du plan (l'iPhone les a oubliés, ou
   * ce sont ceux d'un autre) ne remplacent rien : la pièce s'ajoute à côté.
   *
   * Et l'on ne consomme aucun essai : c'est le MÊME plan qu'on complète.
   */
  finalizeMerge: (r: ScanResult) => void;
  /**
   * L'ARRIVAGE d'un scan qui vient de finir : ce que le popup de choix
   * propose d'intégrer. RoomPlan DÉTECTE les meubles ; l'électricité, elle,
   * ne peut être que PROPOSÉE (l'implantation NF C 15-100, hors meubles) —
   * une prise fait trois centimètres, le LiDAR voit des meubles. `null` =
   * rien à demander (scan vide, ou choix déjà fait).
   */
  arrivage: { meubles: number } | null;
  oublierArrivage: () => void;
  /** Le patron a décoché les meubles : le plan s'en sépare d'un coup. */
  retirerMeubles: () => void;
  moveWallPoint: (id: string, end: 'a' | 'b', p: { x: number; z: number }) => void;
  /**
   * POUSSE un mur entier, ses voisins restant accrochés.
   *
   * Un mur ne se retouchait que par ses coins, un par un : pour décaler une
   * cloison de dix centimètres, il fallait viser deux fois le même
   * déplacement au doigt — ce qui ne donne jamais deux fois le même, et le
   * mur arrivait de travers.
   *
   * `aimant` à faux : le décalage tapé au chiffre se pose tel quel, sans
   * être rattrapé par la cloison voisine.
   */
  moveWall: (id: string, dx: number, dz: number, aimant?: boolean, cle?: string) => void;
  /**
   * BOUGE LE MUR ENTIER, d'un angle à l'autre (voir `geometry/murEntier`), vu de la
   * pièce `vuDe`. Ce qui y tient part avec lui, pièces accolées comprises ; celle
   * qui n'en a pas la place s'adapte, et l'app le dit.
   */
  bougerLeMur: (id: string, dx: number, dz: number, vuDe?: string | null, cle?: string) => void;
  /** La longueur du mur entier, lue dans la pièce d'où on le regarde : il grandit vers la droite, ou vers le bas, comme `setWallLength`. */
  coterLeMurEntier: (id: string, longueur: number, vuDe?: string | null) => void;
  /** L'épaisseur du mur entier. La face de la pièce d'où on le regarde ne bouge pas. */
  setEpaisseurDuMur: (id: string, epaisseur: number, vuDe?: string | null) => void;
  /** Le même geste sur chaque morceau d'un mur, sous un seul « Annuler ». */
  surChaqueMorceau: (ids: readonly string[], cle: string, geste: (st: ScanState, id: string) => void) => void;
  /**
   * UN GESTE SUR LE MUR ENTIER : il le trouve d'un seul trait, sous le nom `id`,
   * avec ce qui y est posé ; puis chaque chose retourne sur son morceau.
   */
  surLeMur: <T>(id: string, vuDe: string | null | undefined, geste: (st: ScanState) => T) => T;
  /**
   * DESSOUDE UN MUR DE SES VOISINS.
   *
   * Deux murs qui partagent un point bougent ensemble : c'est ce qu'il faut
   * pour le coin d'une pièce — sans quoi le contour s'ouvre, la surface
   * disparaît et le métré avec elle. Mais pour un retour qu'on veut
   * simplement allonger, c'est l'inverse : « si j'essaye de prolonger ce
   * retour, c'est le long mur qui est impacté ».
   *
   * On ne devine pas laquelle des deux intentions on a : on la DIT. Détaché,
   * le mur se déplace seul — et l'aimant le raccroche dès qu'on ramène son
   * extrémité à moins de vingt-cinq centimètres d'une autre.
   */
  detacherMur: (id: string) => void;
  /**
   * POSE l'angle du mur, en degrés absolus, sans rien accrocher.
   *
   * Le geste de rotation empilait des petits pas, chacun re-collé aux crans
   * de quinze degrés : le mur restait scotché à l'équerre pendant que le
   * doigt continuait, et les arrondis dérivaient. L'angle se pose donc
   * d'un coup, tel que le doigt le désigne — c'est le GESTE qui décide de
   * l'accroche, une seule fois, sur l'angle voulu.
   */
  setWallAngle: (id: string, deg: number) => void;
  /**
   * Avec `opts` (quelle que soit la valeur d'`auNu`) : la longueur tapée se
   * lit sur la cote que l'écran affiche (`longueurCotee`) — intérieure, de nu
   * à nu, quand le plan la donne ainsi. Sans `opts` : la longueur à l'axe.
   */
  setWallLength: (id: string, length: number, opts?: { auNu?: boolean }) => void;
  renameCurrent: (name: string) => void;
  saveAsCopy: (name: string) => void;
  /** Enregistre les modifications du plan dans la bibliothèque. */
  commitCurrent: () => void;
  /**
   * RANGE LE TRAVAIL NON ENREGISTRÉ, sans rien demander — voir
   * `GARDE_NON_ENREGISTRE_MS`. Un plan neuf entre dans la bibliothèque pour
   * douze heures (`nouveau`) ; les modifications d'un plan enregistré sont
   * gardées à côté de lui (`retouche`). Rien à perdre : `rien`.
   */
  mettreDeCote: () => 'rien' | 'nouveau' | 'retouche';
  /**
   * LE PLAN S'ENREGISTRE TOUT SEUL — relevé du patron, point 4 de la
   * réflexion « grand public ». Écrit le plan dans la bibliothèque, comme
   * « Enregistrer », s'il y a quelque chose à écrire ; rend `true` s'il l'a
   * fait. Ni un plan vide, ni l'appartement d'exemple qu'on visite.
   */
  enregistrerAuto: () => boolean;
  /**
   * LE PLAN À L'ÉCRAN, ENTIER, avec ses « Annuler » — pour y revenir si le
   * scan qu'on refait ne plaît pas (voir `refaireLeReleve`).
   */
  photoDuPlan: () => PhotoDuPlan;
  /** Le remet tel quel. La bibliothèque, elle, ne bouge pas. */
  remettreLePlan: (p: PhotoDuPlan) => void;
  /** Défait l'étage ou la pièce qu'on refait, essais compris : le nouveau relevé part du plan d'avant. */
  retirerLeReleve: () => void;
  /**
   * LE RELEVÉ REFAIT SE POSE PAR-DESSUS L'ANCIEN — « Annuler » rend `p`, puis
   * ce qu'il y avait sous lui, et seulement après retire l'ajout.
   */
  empilerLeReleve: (p: PhotoDuPlan, jeton: number, cle: string) => void;
  /**
   * UN RELEVÉ REFAIT ATTEND QU'ON CHOISISSE — l'entrée de la bibliothèque porte
   * toujours l'ancien, et « Mes plans » l'ouvre. L'accueil propose de reprendre
   * celui-ci : la page de fin revient, avec ses deux choix.
   */
  choixGarde: BrouillonScan | null;
  reprendreLeChoix: () => void;
  /** Choisi, ou jeté exprès. */
  oublierLeChoix: () => void;
  /** Un autre plan se refait : celui qui attendait encore va à la corbeille. */
  choixALaCorbeille: () => void;
  /** « Continuer » va écrire par-dessus l'ancien relevé : il attend trente jours à la corbeille. */
  ancienALaCorbeille: () => void;
  /** Écrit dans le plan les modifications qui l'attendaient. */
  enregistrerRetouche: (id: string) => void;
  /** Laisse le plan tel qu'il a été enregistré. */
  jeterRetouche: (id: string) => void;
  /** Un plan gardé douze heures devient un plan enregistré. */
  garderLePlan: (id: string) => void;
  /** Efface ce dont l'échéance est passée. Rend le nombre de plans partis. */
  purgerLesEchus: (maintenant?: number) => number;
  /**
   * Pose une menuiserie au milieu d'un mur, aux cotes de sa nature
   * (`COTES_MENUISERIE`). Sans nature dite, c'est une baie libre.
   */
  addOpening: (
    wallId: string,
    nature?: 'door' | 'window' | 'opening' | CleModele,
    /** Le bout de mur touché, en fractions du mur (0 à 1) : elle s'y pose, ou nulle part. */
    ici?: [number, number],
    /** Trop court pour y passer : elle se pose à côté, sur le même mur. À dire (voir `motDeLaPlace`). */
    aCote?: boolean,
  ) => string | undefined;
  /** Donne à une ouverture un modèle du catalogue ; ses cotes relevées restent. */
  setModeleOuverture: (id: string, cle: CleModele) => void;
  /** La porte que la pièce vient de recevoir, changée d'un appui : le modèle ET sa largeur. Rend la largeur obtenue. */
  choisirLaPorte: (id: string, cle: CleModele) => number | null;
  /**
   * TOUTES LES COTES D'UNE OUVERTURE, EN UN GESTE — largeur, hauteur,
   * allège, et la position depuis le nu du coin. Voir `OuvertureSheet`.
   * Une seule annulation les défait toutes.
   */
  coterOuverture: (id: string, s: SaisieOuverture) => void;
  /**
   * Retaille une ouverture. La largeur se prend autour de son axe, la
   * hauteur depuis son allège : une fenêtre monte, elle ne descend pas.
   */
  resizeOpening: (id: string, width?: number, height?: number) => void;
  /**
   * Replace une ouverture sur son mur : `bord` est la cote DU TABLEAU
   * depuis le début du mur, en mètres. Voir l'action pour le pourquoi.
   */
  moveOpening: (id: string, bord: number) => void;
  /**
   * Au doigt, vers ce point du plan : au plus près sur son mur, ou sur celui
   * qu'on vise. Elle garde ses mesures. Rend ce qu'il faut en dire, ou rien.
   */
  /** `franc` : là où est le doigt, même si elle donne dehors. */
  deplacerOuverture: (id: string, cible: Pt, franc?: boolean) => string | null;
  /**
   * Retourne le battant d'une porte : son bord de pivot, ou la pièce vers
   * laquelle il s'ouvre. Sans effet sur une fenêtre, qui n'en dessine pas.
   */
  flipBattant: (id: string, quoi: 'pivot' | 'sens') => void;
  /**
   * Pose l'allège d'une fenêtre à la cote donnée, du sol au repos de la
   * baie. La menuiserie MONTE, elle ne se rogne pas. Sans effet sur une
   * porte, dont l'allège est le sol par définition.
   */
  setAllege: (id: string, h: number) => void;
  /**
   * Déclare ce qu'est une ouverture : porte, fenêtre ou baie libre.
   *
   * Ce n'est pas une étiquette — la nature commande le dessin (le battant
   * d'une porte) et les cotes (l'allège d'une fenêtre). Voir l'action.
   */
  setOpeningType: (id: string, type: 'door' | 'window' | 'opening') => void;
  /**
   * DÉCLARE (ou retire) LE COFFRE DE VOLET qui coiffe cette menuiserie.
   *
   * Le scan ne le voit pas — c'est un accident de maçonnerie au-dessus de
   * la baie, pas une surface qu'ARKit sait nommer. Un geste le pose, à la
   * hauteur courante d'un tunnel ; on la corrige ensuite si le chantier
   * en décide autrement.
   */
  toggleCoffre: (id: string, hauteur?: number) => void;
  /** Les volets de ces fenêtres (voir `volets`) ; `null` les retire. Un seul geste annulable. */
  setVolet: (ids: string[], genre: GenreDeVolet | null) => void;
  /** La réponse à « Est-ce un coffre de volet ? » : « Oui » le pose, « Non » se retient (voir `coffrePropose`). */
  repondreCoffre: (id: string, oui: boolean) => void;
  /** Pose ou retire le détecteur d'ouverture d'une menuiserie (alarme). */
  toggleDetecteurOuverture: (id: string) => void;
  /** La teinte d'une porte (« #RRGGBB »), ou `null` pour le blanc d'office. */
  setTeintePorte: (id: string, hex: string | null) => void;
  /** Les panneaux d'une façade de placard : leur nombre (`undefined`, celui de sa largeur), un miroir ou non, et s'ils battent. */
  setFacadeDePlacard: (id: string, facade: { panneaux?: number; miroir?: boolean; battant?: boolean }) => void;
  removeOpening: (id: string) => void;
  /**
   * La même menuiserie, une place plus loin sur son mur : à côté d'elle,
   * dans la place libre la plus proche. Null s'il n'y a plus la place.
   */
  dupliquerOuverture: (id: string) => string | null;
  /**
   * Pose un meuble du catalogue au point donné. Renvoie son identifiant,
   * pour le sélectionner aussitôt : un meuble qu'on vient de poser, on va
   * le déplacer.
   */
  /** `degage` : le point n'est pas choisi au doigt, on peut le décaler d'un battant de porte. */
  /** `vu` : ce meuble est-il sous les yeux ? Un petit objet n'en choisit un caché qu'en dernier. */
  /** Vide : il ne tient pas dans la pièce visée, rien n'est posé, et l'app l'a dit. */
  addObject: (item: CatalogItem, x: number, z: number, degage?: boolean, vu?: (m: ObjectData) => boolean) => string;
  /**
   * Posé, déplacé, étiré ou remplacé au mur, en 3D (voir `PoserAuMur`) : sa place
   * vient de la règle de ce mur, rien ne la retouche. Un appel, un « Annuler ».
   */
  mettreAuMur: (objet: ObjectData) => void;
  /** Plusieurs à la fois — un mur de cadres —, et ceux qu'ils remplacent : UN geste annulable. */
  mettreTousAuMur: (objets: ObjectData[], retires?: string[]) => void;
  /** Fait pivoter un meuble d'un quart de tour. */
  rotateObject: (id: string, quarts?: number) => void;
  /** Déplace toute une ligne de spots d'un bloc, sans la sortir de sa pièce. */
  moveCeilingRow: (row: string, dx: number, dz: number) => void;
  /** Le côté de la méridienne d'un canapé d'angle (revue « Yasmine »). */
  setMeridienne: (id: string, cote: 'gauche' | 'droite') => void;
  /** Sa taille du commerce, sa matière, son dessin (voir `reglagesDuMeuble`) : un seul « Annuler ». */
  reglerMeuble: (id: string, cle: string, valeur: string | number) => void;
  /** Oriente un meuble à l'angle donné (radians). */
  setObjectYaw: (id: string, yaw: number) => void;
  /**
   * La dernière écriture qui a échoué, tant que l'électricien ne l'a pas lue.
   * `null` = tout va bien.
   */
  panne: PanneEcriture;
  /** Il a lu l'avertissement : on l'oublie jusqu'au prochain incident. */
  oublierPanne: () => void;
  /**
   * Octets rendus par le dernier balayage des modèles 3D, `null` si rien
   * n'a été effacé. La bibliothèque le dit une fois, puis l'oublie : un
   * ménage muet laisse l'électricien devant le même téléphone plein.
   */
  placeRendue: number | null;
  /** Il a lu le chiffre : on n'y revient pas. */
  oublierPlaceRendue: () => void;
  removeObject: (id: string) => void;
  /**
   * VERROUILLER UN MEUBLE — manque proposé par l'agent testeur MEUBLES. Un
   * meuble verrouillé ne se déplace, ne tourne et ne se redimensionne plus
   * (ni au doigt, ni aux flèches) ; il reste sélectionnable et supprimable.
   */
  verrouillerMeuble: (id: string, verrou: boolean) => void;
  /**
   * PLUSIEURS MEUBLES D'UN COUP — manque proposé par l'agent testeur
   * MEUBLES. `rot` est la rotation du plan à l'écran : « à gauche » est la
   * gauche qu'on voit. Chaque geste est UN « Annuler » ; les meubles
   * verrouillés ne bougent pas (ils servent d'ancre à l'alignement).
   */
  alignerMeubles: (ids: string[], mode: ModeDAlignement, rot: number) => void;
  repartirMeubles: (ids: string[], axe: AxeDeRepartition, rot: number) => void;
  /**
   * Déplace l'ensemble de (dx, dz). `depuis` : les positions de départ d'un
   * glisser (le doigt donne un déplacement depuis l'appui, pas depuis l'image
   * d'avant) ; `ranger` : au lâcher, le bloc s'arrête aux murs et aux voisins,
   * écarts gardés. Un glisser entier ne coûte qu'un « Annuler ».
   */
  deplacerMeubles: (
    ids: string[],
    dx: number,
    dz: number,
    opts?: { depuis?: Record<string, { x: number; z: number }>; ranger?: boolean },
  ) => void;
  /** Retire plusieurs meubles, en un seul « Annuler ». */
  retirerLesMeubles: (ids: string[]) => void;
  /**
   * UN MEUBLE DE PLUS, LE MÊME — quatre chaises autour d'une table, deux
   * chevets. Rend l'identifiant de la copie, posée à côté de l'original.
   */
  dupliquerMeuble: (id: string, vu?: (o: ObjectData) => boolean) => string | null;
  /** Une porte vient d'être posée où ils sont accrochés : ils glissent à côté, dans le même geste. Faux : pas de place pour tous. */
  ecarterDesBaies: (ids: string[]) => boolean;
  /**
   * Copie les meubles choisis, ensemble si la pièce a la place, avec ce qu'ils portent et
   * leurs chaises ; un objet posé sur un meuble qu'on n'a pas choisi va, lui, comme seul.
   * Un seul « Annuler ». Rend les copies de ceux qu'on avait choisis.
   */
  dupliquerMeubles: (ids: string[], vu?: (o: ObjectData) => boolean) => string[];
  /**
   * CE N'EST PAS CE MEUBLE-LÀ — remplacé par un meuble du catalogue, à la
   * même place et dans le même sens. Un meuble RELEVÉ garde ses cotes (c'est
   * la mesure) ; un meuble du catalogue prend celles du nouveau. `tour` : de
   * combien il pivote sur place (radians), pour la baignoire qui cherche la sienne.
   */
  remplacerMeuble: (id: string, item: CatalogItem, tour?: number) => void;
  /** Pose en une fois ce que « Normes auto » propose. */
  poserDAuto: (
    fixtures: Fixture[],
    ceiling: CeilingFixture[],
    /** Points déjà posés à relier à une commande : voir `LienAuto`. */
    liens?: LienAuto[],
    /** Interrupteurs déjà posés, tels qu'ils deviennent : voir `PoseAuto.changes`. */
    changes?: Fixture[],
  ) => void;
  /**
   * POSE UNE PROPOSITION D'ÉCLAIRAGE : l'ancien éclairage de la pièce part, le
   * neuf arrive, en un seul « Annuler » (voir `geometry/pieceAEclairer`).
   */
  poserEclairage: (pose: PoseDEclairage) => void;
  /** Pose une idée de meubles, et retire ce qu'elle remplace : un seul « Annuler ». Rien n'est retouché ailleurs. */
  poserMeubles: (pose: PoseDeMeubles) => void;
  /** Retire des lampes, et l'interrupteur caché qui n'allumait qu'elles : un seul « Annuler » (voir `sansCesLampes`). */
  retirerLampes: (ids: string[]) => void;
  /**
   * RÈGLE LE LUMINAIRE de ces points — plafond ou applique —, d'un seul geste.
   * `cle` : le réglage tenu au doigt, pour qu'un curseur ne fasse qu'un pas.
   */
  reglerLuminaires: (reglages: Record<string, Luminaire>, cle?: string) => void;
  /**
   * Pose le meuble à cet endroit.
   *
   * `aimant` commande le PLAQUAGE : au doigt il vaut mieux le garder — on
   * vise à peu près, et un jour de trois centimètres contre un mur n'existe
   * pas sur un chantier. À la flèche, non : le pas d'un centimètre est une
   * demande explicite, et l'aimant le reprenait aussitôt. Le meuble revenait
   * se coller, et le bouton paraissait mort.
   */
  /**
   * Pose un meuble. `libre` = LE DOIGT COMMANDE : aucune aide, aucun
   * rabotage, on peut traverser les murs — voir `poserLibre`.
   */
  setObjectCenter: (
    id: string,
    x: number,
    z: number,
    /**
     * `true` = LE DOIGT TIENT ENCORE LE MEUBLE : on pose brut, sans
     * collision, pour que l'écran puisse montrer le refus en rouge. Au
     * lâcher, c'est `rangerMeuble` qui range.
     *
     * `false` (ou omis) = la flèche, qui range aussitôt.
     */
    libre?: boolean,
    /** Le cap que lui donne le mur touché, sous le même « Annuler » (voir `accrocherAuMur`). */
    cap?: number,
  ) => void;
  /**
   * RANGE LE MEUBLE LÀ OÙ LE DOIGT L'A LÂCHÉ — par collision, sans aimant.
   *
   * Le mur l'arrête, le contour de la pièce le recadre, les autres meubles
   * ne se traversent pas. Rien ne l'attire : au large, il ne bouge pas d'un
   * millimètre. Voir l'implémentation pour l'ordre des quatre passes.
   */
  /**
   * Range un meuble lâché en (x, z) : hors des murs, hors des voisins. `cle`
   * : la clé d'historique du geste dont il est la queue (le glisser par
   * défaut, la rotation quand on vient de tourner).
   */
  rangerMeuble: (
    id: string,
    x: number,
    z: number,
    cle?: string,
    sansHistorique?: boolean,
    /** Ceux qui le suivent : ils n'arrêtent pas la table qui les emmène. */
    saufEux?: string[],
  ) => void;
  /**
   * Pose les chaises là où leur table les a emmenées (voir `geometry/tablee`),
   * depuis leurs places du début du geste. `cle` : celle du geste dont c'est la
   * queue — un seul « Annuler » pour la table et ses chaises.
   */
  suivreLaTable: (tablee: Tablee | null, cle: string) => void;
  resizeObject: (id: string, width: number, depth: number) => void;
  /**
   * LA TROISIÈME COTE, et la hauteur à laquelle elle commence.
   *
   * `height` est la hauteur du meuble, `base` celle de son DESSOUS au-dessus
   * du sol. Les deux sont indépendantes : rehausser un meuble haut de
   * cuisine ne doit pas décoller son fond du plan de travail, et le monter
   * de dix centimètres ne doit pas le rendre plus grand. Omettre l'une la
   * laisse telle quelle.
   */
  /** Cale le meuble dans sa niche (voir `calerDansLaNiche`). */
  calerMeuble: (id: string) => void;
  setObjectHeight: (id: string, height?: number, base?: number) => void;
  /** La largeur et les deux bords du meuble du dessous, ou du dessus (voir `commeCeluiDuDessous`). */
  memeLargeur: (id: string) => void;
  /**
   * ÉTIRE UN MEUBLE PAR UN DE SES CÔTÉS, le côté opposé restant en place.
   *
   * C'est le geste du mètre ruban : on prend un bord et on le tire. Régler
   * une largeur au clavier oblige à faire le calcul dans sa tête — on veut
   * que le meuble aille JUSQU'AU MUR, pas qu'il fasse 1,47 m.
   *
   * `cote` désigne le bord tiré dans le repère du meuble : `largeur+` est
   * celui vers lequel pointe son axe de largeur, `profondeur-` le bord
   * arrière. `distance` est le déplacement de ce bord, en mètres, compté
   * vers l'extérieur : positif, le meuble grandit.
   *
   * Le bord s'accroche au nu des murs qu'il longe (voir `snapSideToWalls`) :
   * viser l'affleurement au doigt, à trois millimètres près, n'est pas un
   * geste humain.
   */
  resizeObjectSide: (
    id: string,
    cote: 'largeur+' | 'largeur-' | 'profondeur+' | 'profondeur-',
    distance: number,
    /**
     * L'ÉTAT AU DÉBUT DU GESTE — et pourquoi il ne peut pas s'en passer.
     *
     * Le premier jet appliquait des pas RELATIFS : « agrandis de trois
     * millimètres de plus ». Chaque image repartait donc de la taille que le
     * store venait d'écrire — c'est-à-dire d'une taille déjà corrigée par
     * l'aimant ou par la butée. La correction se rajoutait à la suivante, et
     * le meuble partait en vrille : 0,44 m, puis 1,53, puis 1,93, en
     * traversant les murs. C'est le défaut filmé sur le chantier.
     *
     * La poignée retient donc la taille et le centre à l'appui, et envoie la
     * distance TOTALE parcourue depuis. Rien ne se cumule : à doigt égal,
     * résultat égal, quelle que soit la cadence des images.
     */
    depuis?: { width: number; depth: number; cx: number; cz: number },
  ) => { accroche: boolean };
  /** Abandonne les modifications : recharge la dernière sauvegarde. */
  revertCurrent: () => void;
  /**
   * Le relevé retrouvé au démarrage, en attente d'une réponse.
   *
   * `null` = rien à reprendre. Sinon, l'écran d'accueil le propose : c'est
   * un choix, jamais une reprise d'office — l'utilisateur peut avoir quitté
   * volontairement un essai raté.
   */
  brouillon: BrouillonScan | null;
  /** Écrit le relevé en cours. Appelée par la minuterie, et à la demande. */
  ecrireBrouillon: () => void;
  /** Reprend le relevé retrouvé : il redevient le scan courant. */
  reprendreBrouillon: () => void;
  /** Jette le brouillon : la question ne se reposera plus. */
  oublierBrouillon: () => void;
  /**
   * RANGE LE RELEVÉ RETROUVÉ, et ne rend la main qu'une fois le plan SUR LE
   * DISQUE. `ranger` dit comment (voir `rangerLePlanEnCours`). Pas écrit : tout
   * redevient comme avant, le relevé attend toujours, et rien n'est compté.
   */
  rangerLeBrouillon: (ranger: () => void) => Promise<SuiteDuRangement>;
  loadSaves: () => Promise<void>;
  /**
   * REDESCEND LES PLANS DU COMPTE, UNE FOIS, APRÈS UNE RÉINSTALLATION.
   *
   * Rend le nombre de relevés repris. Ne fait rien tant que la
   * bibliothèque locale n'est pas relue, ni sans compte connecté — et pose
   * alors son marqueur, pour ne plus jamais reposer un plan que
   * l'électricien aurait supprimé depuis.
   */
  repriseAuBesoin: () => Promise<number>;
  openSave: (id: string) => void;
  deleteSave: (id: string) => void;
  /** Met un plan à la corbeille : il y attend 30 jours (`CORBEILLE_MS`). */
  mettreALaCorbeille: (id: string) => void;
  /** Le rend à la bibliothèque. */
  restaurerDeLaCorbeille: (id: string) => void;
  /** Efface pour de bon tout ce qui est à la corbeille. */
  viderLaCorbeille: () => void;
  reset: () => void;
  /**
   * OUVRE UN PLAN VIERGE, SANS SCANNER.
   *
   * Trois besoins, une seule réponse. Les appareils SANS LiDAR — iPhone non
   * Pro, iPad d'entrée de gamme, Android — n'avaient accès à rien :
   * l'accueil annonçait « appareil non compatible » et l'application
   * s'arrêtait là, alors que les neuf dixièmes de sa valeur — les normes,
   * les circuits, le métré, le tableau existant, le dossier — ne demandent
   * aucun capteur. Les PETITES INTERVENTIONS ensuite : pour ajouter deux
   * prises dans une cuisine, on ne relève pas l'appartement, on trace la
   * pièce et l'on chiffre. Les ARCHITECTES enfin, qui esquissent au mètre
   * avant d'avoir mis un pied sur le chantier.
   *
   * Le magasin savait déjà bâtir un logement de proche en proche
   * (`addRoomBox`) : il n'y manquait que la porte d'entrée.
   */
  commencerAuClavier: () => void;
  /**
   * L'APPARTEMENT D'EXEMPLE, ouvert comme un relevé — voir `src/data/exemple`.
   * Rien n'est enregistré tant qu'on ne touche pas « Enregistrer » : c'est
   * une visite, pas un plan de plus dans la bibliothèque.
   */
  ouvrirExemple: () => void;
  /**
   * LE MÊME, CRÉÉ DEPUIS « DESSINER » — demande du patron (02/01/2027). Un plan
   * ordinaire : dans « Mes plans » aussitôt, supprimable, numéroté s'il y en a
   * déjà un.
   */
  creerLExemple: () => void;
  /** Un logement tout prêt (voir `data/logements`). Un nom déjà pris en reçoit un numéro : « T2 2 ». */
  ouvrirLogement: (cle: CleDeLogement) => void;
  /**
   * Vrai quand le plan a été ouvert AU CLAVIER, sans scanner.
   *
   * L écran vide n a pas le même sens dans les deux cas : après un scan
   * raté, il faut conseiller de balayer autrement ; après « Dessiner un
   * plan », ce conseil n a aucun sens et le geste attendu est d ajouter une
   * pièce. Un booléen franc vaut mieux qu une déduction fragile tirée du
   * nom du dossier ou de la présence d un modèle 3D.
   */
  planVierge: boolean;
}

/** Altitude du sol : le pied du mur le plus bas. */
const solDe = (walls: WallSeg[]) =>
  walls.length > 0
    ? Math.min(...walls.map((w) => w.yCenter - w.height / 2))
    : 0;

/**
 * LE SOL D'UN NIVEAU : un mur dessiné y pose son pied, comme ses voisins. Sur un
 * vrai relevé il est vers −1,40 m ; posé à zéro, il y portait ses portes en l'air.
 * Un niveau encore vide part du sol du plan.
 */
const solDuNiveau = (walls: WallSeg[], n: number) => {
  const siens = walls.filter((w) => w.type === 'wall' && niveauDe(w) === n);
  return solDe(siens.length > 0 ? siens : walls);
};

/** Un mur mis à cette hauteur : son pied reste où il est, c'est le plafond qui bouge. */
const aCetteHauteur = (w: WallSeg, height: number): WallSeg => ({ ...w, height, yCenter: w.yCenter + (height - w.height) / 2 });

/**
 * LES CALQUES D'UN PLAN QUI S'OUVRE.
 *
 * Relevé du patron, deux fois : « sur la vue 3D de base au scan, on coche
 * les boutons pour afficher les meubles et les murs seulement », puis, la
 * chose n'ayant pas tenu sur l'appareil : « sur le plan 3D, de base on doit
 * avoir actif les meubles et les murs ».
 *
 * Elle n'avait pas tenu pour une raison qu'aucun banc ne voyait : le calque
 * des meubles est GARDÉ d'une session à l'autre. Éteint une fois, sur un
 * plan quelconque, il restait éteint — sur le scan suivant, et sur tous les
 * suivants. Le réglage était juste ; ce qui ne l'était plus, c'est le
 * défaut sur lequel il s'appliquait.
 *
 * Un plan qui s'ouvre repose donc ses calques. Ce qu'on éteint ensuite vaut
 * pour la séance, pas pour la vie de l'application : un plan s'ouvre sur ce
 * qu'il montre, pas sur ce qu'on cachait la dernière fois.
 */
const CALQUES_DE_BASE = {
  showFurniture: true,
  /*
    L'ÉCORCHÉ D'OFFICE — relevé du patron : « la vue 3D doit par défaut ne
    pas afficher les murs en face ». On ouvre la maquette pour voir DEDANS ;
    les murs pleins restent à un appui, dans « Autres ».
  */
  solidWalls: false,
  /*
    LE PLAN PARLE DÈS L'OUVERTURE — correctif de l'audit : il s'ouvrait sans
    un nom de pièce ni un mètre carré, parce que le calque des surfaces était
    commun à la 2D et à la 3D. Ils sont séparés : la 2D s'ouvre nommée, la 3D
    reste sur ses meubles et ses murs.
  */
  showSurfaces: true,
  show3DSurfaces: false,
  showTextures: false,
  showSol: true,
  showNotes: true,
  showPhotos: true,
  showGrille: false,
  showReperesBaies: false,
} as const;

/**
 * LE TABLEAU, RANGÉ APRÈS CHAQUE GESTE — chaque organe reçoit la rangée où
 * il se trouve (un relevé ancien, rangé dans l'ordre, s'y fixe) et le
 * différentiel qui le précède sur le rail (voir `rattacher`) : on ne demande
 * plus « sous quel différentiel ? », on le lit sur le tableau.
 */
function rangerLeTableau(t: TableauExistant): TableauExistant {
  const impl = implanter(t);
  const rangeeDe = new Map(impl.modules.map((m) => [m.depart.id, m.rangee]));
  const places = t.departs.map((d) => {
    const r = rangeeDe.get(d.id);
    return r === undefined || r === d.rangee ? d : { ...d, rangee: r };
  });
  return { ...t, departs: rattacher(places, impl) };
}

/*
  LE MAGASIN À BLANC — l'essai en cours de `simuler`, ou rien.

  Tant qu'il est posé, les actions lisent et écrivent CETTE copie de l'état,
  et l'historique ne retient rien : voir `simuler`, plus bas.
*/
type Essai = { etat: ScanState; ecrit: boolean; cle?: string };
let essaiABlanc: Essai | null = null;

/** Ce que porte l'identifiant d'une pièce posée à côté : son niveau, et la marque de son passage (voir `empilerUnReleve`). */
const PASSAGE_POSE = /^(room--?\d+-p[0-9a-z]+(?:-[0-9a-z]+)*)-\d+$/;

/**
 * POSÉES ENSEMBLE, ELLES GLISSENT ENSEMBLE. Une chambre et sa salle d'eau vues
 * dans le même passage sont justes l'une par rapport à l'autre : en glisser une
 * l'arrachait à l'autre. Dès que l'une est accrochée au plan (un mur commun avec
 * le reste), chacune redevient libre, comme n'importe quelle pièce.
 */
function poseesEnsemble(rooms: readonly RoomEntry[], roomId: string): string[] {
  const passage = PASSAGE_POSE.exec(roomId)?.[1];
  const elles = passage ? rooms.filter((r) => PASSAGE_POSE.exec(r.id)?.[1] === passage) : [];
  if (elles.length < 2) return [roomId];
  const leurs = new Set(elles.flatMap((r) => r.wallIds ?? []));
  const accrochee = rooms.some((r) => !elles.includes(r) && (r.wallIds ?? []).some((id) => leurs.has(id)));
  return accrochee ? [roomId] : elles.map((r) => r.id);
}

/**
 * LE MOT RESTE TANT QU'UNE PIÈCE ATTEND SA PLACE — cinq secondes ne suffisaient
 * pas : il passait pendant qu'on regardait le plan. Accrochée ou retirée, il
 * n'est plus vrai. Un garage, lui, est bien là où on l'a mis : la croix le dit,
 * et l'on n'en reparle plus, même au plan rouvert.
 */
const SUIT_LES_PIECES = 'pieceACote';
const DIT_DU_CAISSON = 'caisson';
let attendaient = 0;
function direLesPiecesAPlacer(st: ScanState): void {
  const combien = st.screen === 'result' ? piecesAPlacer(st.rooms).length : 0;
  if (combien === attendaient) return;
  attendaient = combien;
  if (combien === 0) useAstuce.getState().retirer(SUIT_LES_PIECES);
  else {
    astuce(motPieceACote(combien), {
      icone: 'rooms',
      famille: SUIT_LES_PIECES,
      reste: true,
      croix: { nom: combien > 1 ? 'Laisser les pièces où elles sont' : 'Laisser la pièce où elle est', faire: () => useScanStore.getState().laisserOuElleEst() },
    });
  }
}

export const useScanStore = create<ScanState>((setVrai, getVrai) => {
  /*
    LES ACTIONS PASSENT PAR CES DEUX PORTES — et l'essai à blanc s'y glisse.

    Hors essai, elles sont exactement celles de zustand. Pendant un essai
    (`simuler`), `get` rend la copie de l'essai et `set` l'écrit, elle :
    personne n'est réveillé, rien ne s'enregistre, et l'action, elle, ne
    sait pas qu'on l'essaie — c'est tout l'intérêt.
  */
  const get = (): ScanState => essaiABlanc?.etat ?? getVrai();
  /** « Annuler » et « Refaire » rendent un état entier : personne n'y suit personne. */
  let retourEnCours = false;
  const rendreLEtat = (etat: Partial<ScanState>) => {
    useAstuce.getState().retirer(DIT_DU_CAISSON);
    retourEnCours = true;
    try {
      set(etat);
    } finally {
      retourEnCours = false;
    }
  };
  /** Les prises des appareils que le doigt tient loin de tout mur (`emporterLesPrises`). */
  const prisesEnRoute = new Map<string, Fixture>();
  /** Où étaient les appareils que la porte à galandage écarte, le temps de son geste : elle passe, ils reviennent. */
  let places: { point: Snapshot | undefined; avant: ReadonlyMap<string, Fixture> } | null = null;
  /** L'écriture vient du mur vu de face, qui a ses propres mots. */
  let faceAuMur = false;
  /**
   * SANS PLACE POUR L'UN D'EUX, ON LE DIT — une fois, le geste fini : un lâcher écrit
   * deux fois, et le rideau mal mis à la première est souvent bien à la seconde.
   */
  let malMis: ReadonlySet<string> | null = null;
  const direLesMalMis = (eux: readonly ObjectData[]) => {
    if (eux.length === 0) return;
    if (malMis) return void (malMis = new Set([...malMis, ...eux.map((o) => o.id)]));
    malMis = new Set(eux.map((o) => o.id));
    void Promise.resolve().then(() => {
      const ids = malMis!;
      malMis = null;
      const st = getVrai();
      const lieu = lieuDesBains(st);
      direLeMalMis(st.objects.filter((o) => {
        const bain = ids.has(o.id) && bainDe(o, st.objects);
        return bain && lieu.gene(o, bain, st.objects.filter((x) => x.id !== o.id)) >= A_DIRE;
      }));
    });
  };
  const set = ((partiel: Parameters<typeof setVrai>[0], ecraser?: boolean) => {
    const essai = essaiABlanc;
    /*
      UN MEUBLE EMMÈNE CE QU'ON A POSÉ DESSUS — ici aussi, à la porte de tous les
      gestes : la lampe suit son chevet déplacé, tourné, étiré, remplacé, poussé
      par un mur, et part avec lui, sous le même « Annuler » (voir
      `posesSurMeubles`). Un retour en arrière, lui, rend tout le monde à sa place.
    */
    if (typeof partiel !== 'function' && partiel.objects && !retourEnCours) {
      const st = get();
      if (partiel.objects !== st.objects) {
        const la = { walls: partiel.walls ?? st.walls, rooms: partiel.rooms ?? st.rooms };
        const sol = (o: ObjectData) => solSous(la, o);
        const objects = emporterCeQuiEstPose(st.objects, partiel.objects, sol, tientParTerre(la), (o) => plafondSur(la, o), (o) => teleAuMur(la, o));
        if (objects !== partiel.objects) {
          // Un meuble rétréci, ou remplacé par un cadre, posait la lampe par terre sans un mot.
          // Ce que le doigt descend lui-même ne tombe pas ; face au mur, l'écran le dit.
          const laisses = new Set(partiel.objects);
          if (!essai && !faceAuMur) direLaChute(tombes(st.objects.filter((o) => laisses.has(o)), objects, sol, st.objects));
          partiel = { ...partiel, objects };
        }
        // Le tapis, le rideau, la paroi vont avec leur douche ou leur baignoire (voir `compagnons`).
        const suite = emmenerLesCompagnons(st.objects, partiel.objects!, lieuDesBains({ ...la, openings: partiel.openings ?? st.openings }), pointsPoses);
        if (suite.objects !== partiel.objects) partiel = { ...partiel, objects: suite.objects };
        if (!essai) {
          direLesMalMis(suite.malMis);
          // Retirée, le message du retrait les nomme ; remplacée, personne ne les dirait.
          const la = new Set(partiel.objects!.map((o) => o.id));
          const remplace = suite.partis.filter((o) => la.has(bainDe(o, st.objects, pointsPoses)?.id ?? ''));
          direLesPartis(remplace, () => getVrai().undo());
        }
      }
    }
    // La porte qui écartait le tapis est partie, seule : il revient devant (voir `saPlaceVoulue`).
    if (typeof partiel !== 'function' && partiel.openings && !partiel.objects && !partiel.walls && !retourEnCours) {
      const st = get();
      if (st.objects.some((o) => suitUnBain(o) && 'voulu' in o)) {
        const { objects } = emmenerLesCompagnons(st.objects, st.objects, lieuDesBains({ ...st, openings: partiel.openings }), pointsPoses);
        if (objects !== st.objects) partiel = { ...partiel, objects };
      }
    }
    /*
      UN APPAREIL DÉPLACÉ EMMÈNE SA PRISE — ici, à la porte de tous les gestes
      qui bougent un meuble (doigt, flèche, rotation, rangement), et dans la même
      écriture : un seul « Annuler » ramène les deux.
    */
    if (typeof partiel !== 'function' && partiel.objects && !partiel.fixtures && !partiel.walls) {
      const st = get();
      if (partiel.objects !== st.objects && st.fixtures.length > 0) {
        const fixtures = emporterLesPrises(st, st.objects, partiel.objects, prisesEnRoute);
        if (fixtures) partiel = { ...partiel, fixtures };
      }
    }
    /*
      LA PORTE À GALANDAGE ÉCARTE CE QU'ELLE TROUVE — choix voté (02/01/2027) :
      ajoutée, élargie, menée, retournée, remplacée, elle rentre dans le mur là
      où une prise était posée. Ici, à la porte de tous les gestes qui changent
      une ouverture, et sous le même « Annuler ».
    */
    if (!essai && typeof partiel !== 'function' && partiel.openings && !partiel.walls && !retourEnCours) {
      const st = get();
      const point = history[history.length - 1];
      if (places?.point !== point) places = null;
      const la = ecarterDuCaisson({ walls: st.walls, rooms: partiel.rooms ?? st.rooms, openings: partiel.openings }, st.openings, partiel.fixtures ?? st.fixtures, places?.avant);
      if (la) {
        partiel = { ...partiel, fixtures: la.fixtures };
        places = { point, avant: la.avant };
        const dit = phraseDuCaisson(la.fixtures.filter((f) => la.avant.has(f.id)));
        // Sa famille à lui : ce que l'écran dit ensuite de la porte (mur porteur, place qui manque) passe après, sans l'effacer.
        if (dit) astuce(dit, { icone: 'elec', famille: DIT_DU_CAISSON, action: { label: 'Annuler', faire: () => getVrai().undo() } });
        // Elle a passé son chemin, ils ont repris leur place : le mot n'est plus vrai.
        else useAstuce.getState().retirer(DIT_DU_CAISSON);
      }
    }
    if (essai) {
      const p = typeof partiel === 'function' ? partiel(essai.etat) : partiel;
      essai.etat = { ...essai.etat, ...p };
      essai.ecrit = true;
      return;
    }
    setVrai(partiel as never, ecraser as never);
  }) as typeof setVrai;
  // Le pont entre l'écriture différée — qui vit hors du store — et l'état que
  // l'écran observe. Une seule alerte par incident : voir `persistSoon`.
  signalerPanne = (p) => {
    // Un plan refusé par le disque vient de le dire : le filet n'a pas à le redire.
    filetEnPanne = true;
    if (p && get().panne) return;
    set({ panne: p });
  };
  surEchecDEcriture = (id) => {
    if (get().currentSaveId === id) set({ dirty: true });
  };
  /**
   * Photographie le plan avant de le modifier. `key` regroupe les appels
   * rapprochés d'un même geste : un glissement de coin ne doit produire
   * qu'UNE entrée d'historique, pas une par image.
   */
  /** Un geste sur les murs, et l'appareillage qui suit (`appareilsQuiSuivent`). */
  // Ce qui est posé sur les murs suit les murs qu'un geste a changés :
  // l'appareillage et les baies des murs voisins. Un geste qui en appelle
  // un autre (`setWallLength` → `moveWall`) ne recale qu'une fois, au
  // geste du dehors.
  let gesteEnCours = 0;
  type Fonte = 'tout' | 'pile' | 'rien';
  const suivreLesMurs =
    <A extends unknown[]>(geste: (...args: A) => void, fonte?: Fonte, cotee = false) =>
    (...args: A) => {
      if (gesteEnCours > 0) return geste(...args);
      const depart = getVrai();
      const poses = pointsPoses;
      const dejaDit = motsDuGeste();
      const { walls: avant, openings: ouverturesAvant, fixtures: appareilsAvant } = depart;
      gesteEnCours++;
      baiesALEtroit = false;
      aPousse = false;
      coteVisee = null;
      resteSurPlace = [];
      accolees = null;
      coteManquee = false;
      try {
        geste(...args);
      } finally {
        gesteEnCours--;
      }
      const st = getVrai();
      if (essaiABlanc) {
        // Ce qu'on voit sous le doigt est ce que le lâcher écrira : les baies des murs voisins y suivent aussi.
        const la = get();
        if (la.walls === avant) return;
        const suivies = ouverturesAuMur(avant, la.walls, ouverturesAvant, ouverturesQuiSuivent(avant, la.walls, ouverturesAvant, la.openings));
        const { openings, impossible } = espacerLesBaies(avant, la.walls, ouverturesAvant, suivies);
        baiesALEtroit = impossible;
        if (openings !== la.openings) set({ openings });
        return;
      }
      if (st.walls === avant) return;
      const fixtures = appareilsQuiSuivent(avant, st.walls, st.fixtures, appareilsAvant);
      const openings = ouverturesQuiSuivent(avant, st.walls, ouverturesAvant, st.openings);
      if (fixtures !== st.fixtures || openings !== st.openings) setVrai({ fixtures, openings });
      // Un geste sur un mur le nomme en premier ; c'est lui qu'on tient.
      rangerApresLeGeste(avant, ouverturesAvant, typeof args[0] === 'string' ? args[0] : undefined, aPousse ? 'pile' : fonte);
      if (aPousse) {
        // La pièce poussée puis rendue laissait sa cloison en deux, là où elle s'était arrêtée.
        const la = getVrai();
        const deja = new Set(avant);
        const net = recollerApresRetrait(la.walls, la.rooms, la.walls.filter((w) => w.type === 'wall' && !deja.has(w)));
        const walls = facesRendues(depart, net.walls, net.rooms);
        if (walls !== la.walls) {
          setVrai({
            walls,
            rooms: net.rooms,
            fixtures: surLesMorceaux(la.walls, net.walls, la.fixtures, reprojectFixtures),
            photos: surLesMorceaux(la.walls, net.walls, la.photos, reprojectAnchors),
          });
        }
      }
      emmenerLesAccolees(depart);
      // L'épaisseur seule change : la face côté pièce ne bouge pas.
      if (typeof args[4] === 'string' && args[4].startsWith('epaisseur:')) return;
      garderLesBalcons(depart, cotee ? (args[0] as string) : null, args[0]);
      if (!placerLesBaies(depart, poses, dejaDit)) return;
      const la = getVrai();
      const suite = suivreLesMursBouges(depart, la);
      // Par la porte commune : la lampe part avec sa commode, la prise avec son appareil.
      if (suite.ceiling !== la.ceiling) setVrai({ ceiling: suite.ceiling });
      if (suite.objects !== la.objects) set({ objects: suite.objects });
      horsDesMursNeufs(depart);
      // Le mur a pris la place d'un tapis, ou l'a rendue : chacun se revoit.
      const fini = getVrai();
      const assis = emmenerLesCompagnons(depart.objects, fini.objects, lieuDesBains(fini), pointsPoses, true);
      if (assis.objects !== fini.objects) setVrai({ objects: assis.objects });
      direLesMalMis(assis.malMis);
      const visee = coteVisee as { fixe: Pt; but: Pt; tapee: number } | null;
      if (visee) coteManquee = !tenirLaCote(args[0] as string, visee);
      if (visee && !coteManquee && !essaiABlanc && duReleve(args[0] as string)) {
        setVrai({ walls: getVrai().walls.map((w) => (w.id === args[0] ? { ...w, coteTapee: visee.tapee } : w)) });
      }
      if (resteSurPlace.length > 0) direQuiCede(depart, getVrai(), resteSurPlace);
    };
  /** Aucun meuble ne reste dans un mur qu'un geste vient de bouger ou d'épaissir (voir `meublesEnPlace`). */
  const horsDesMursNeufs = (depart: Pick<ScanState, 'walls' | 'objects' | 'rooms'>) => {
    const la = getVrai();
    const etage = (o: ObjectData) => niveauDe(la.rooms.find((r) => r.id === o.roomId));
    for (const n of new Set(la.objects.map(etage))) {
      const jeu = (x: typeof depart) => ({ objects: x.objects.filter((o) => etage(o) === n), walls: x.walls.some((w) => niveauDe(w) !== n) ? x.walls.filter((w) => niveauDe(w) === n) : x.walls });
      const ici = jeu(la);
      const sortis = sortisDesMurs(jeu(depart), ici, (o) => duReleve(o.id), estVerrouille);
      if (sortis === ici.objects) continue;
      const neufs = new Map(sortis.map((o) => [o.id, o]));
      set({ objects: getVrai().objects.map((o) => neufs.get(o.id) ?? o) });
    }
  };
  /** Le mur raccourci ne loge plus ses ouvertures, même réduites. Un geste qui a d'autres façons de faire les essaie (`sansRienDefaire`, `tirerLeBout`). */
  let baiesALEtroit = false;
  let autreFacon = 0;
  /** Le plan d'avant, et les points de reprise posés depuis : rien n'a eu lieu. */
  const rendreLeDepart = (depart: ScanState, poses: number) => {
    for (let k = pointsPoses - poses; k > 0; k--) history.pop();
    pointsPoses = poses;
    lastKey = '';
    rendreLEtat({ ...depart, canUndo: history.length > 0, canRedo: avenir.length > 0 });
  };
  /** Voir `geometry/espacerLesBaies`. Rend `false` si le mur ne les loge plus : il est resté où il était. */
  const placerLesBaies = (depart: ScanState, poses: number, dejaDit: ReturnType<typeof motsDuGeste>): boolean => {
    const la = getVrai();
    const { openings, glissees, reduites, impossible } = espacerLesBaies(depart.walls, la.walls, depart.openings, la.openings);
    baiesALEtroit = impossible;
    if (impossible) {
      if (autreFacon > 0) return false;
      rendreLeDepart(depart, poses);
      astuce(BAIES_A_L_ETROIT, { icone: 'murs', famille: 'historique' });
      return false;
    }
    if (openings !== la.openings) {
      setVrai({ openings });
      // L'app les a poussées, personne ne les a réglées : celles de la pièce la suivent encore.
      const poussees = new Set(reduites.map((o) => o.id));
      const avant = la.rooms.map((r) => baiesIntactes(r, depart.openings));
      const rooms = la.rooms.map((r, i) =>
        r.baiesPosees?.some((b) => poussees.has(b.id) && avant[i].has(b.id))
          ? { ...r, baiesPosees: r.baiesPosees.map((b) => (poussees.has(b.id) && avant[i].has(b.id) ? { ...b, etat: etatDeLaBaie(openings.find((o) => o.id === b.id)!) } : b)) }
          : r,
      );
      if (rooms.some((r, i) => r !== la.rooms[i])) setVrai({ rooms });
    }
    const mot = motDesBaiesPoussees(glissees, reduites, solDesMurs(la.walls));
    if (mot) astuce([mot, motsDuGeste() === dejaDit ? '' : motsDuGeste()?.texte].filter(Boolean).join(' '), { icone: 'murs', famille: 'historique' });
    return true;
  };
  const tenirLaCote = (id: string, visee: NonNullable<typeof coteVisee>) => direEnDeux(id, visee) || coteEstLa(id, visee.tapee);
  /** Le mur tapé fait-il ce qu'on a tapé ? Ses deux bouts partis ensemble, il gardait sa longueur, et une pièce plus loin payait. */
  const coteEstLa = (id: string, tapee: number): boolean => {
    const la = getVrai();
    const w = la.walls.find((x) => x.id === id);
    ecartDeCote = NaN;
    if (!w) return false;
    const jeu = jeuDuNiveau(la, niveauDe(w));
    const lue = longueurCotee(jeu.walls, w, roomParts(jeu.walls, jeu.rooms));
    ecartDeCote = tapee - lue;
    return [segLength(w), lue].some((l) => Math.abs(l - tapee) < 0.011);
  };
  /**
   * LE MUR VA À SA COTE, EN DEUX PARTIES : une cloison y arrive avant, et les
   * pièces ne sont plus les mêmes après elle. Sa cote à lui s'arrête là : 4,50
   * tapé se relisait 4,13, et la saisie semblait refusée. Sans cloison qui
   * arrive là, ce sont deux bouts d'un même mur : ils n'en font plus qu'un.
   */
  const direEnDeux = (id: string, { fixe, but, tapee }: NonNullable<typeof coteVisee>): boolean => {
    const L = Math.hypot(but.x - fixe.x, but.z - fixe.z);
    const court = () => getVrai().walls.find((x) => x.id === id && segLength(x) <= L - 0.01);
    if (L < 0.1 || !court()) return false;
    const la = getVrai();
    const uni = enUnSeulMur(la, id, fixe, but);
    if (uni !== la) setVrai({ walls: uni.walls, rooms: uni.rooms, fixtures: uni.fixtures, photos: uni.photos });
    const w = court();
    if (essaiABlanc || !w) return false;
    const { walls } = getVrai();
    const suite = murSur(walls, fixe, but) === w ? murSur(walls, but, fixe) : undefined;
    if (!suite || ![w.a, w.b].some((p) => arriveUneCloison(walls, p, [w.id, suite.id]) && Math.hypot(p.x - fixe.x, p.z - fixe.z) > 0.01)) return false;
    astuce(murEnDeux(tapee), { icone: 'cotes', famille: 'historique' });
    return true;
  };
  /**
   * UN MUR LIBRE POSÉ LE LONG D'UN REFEND N'EN FAIT QU'UN AVEC LUI (choix 77).
   * Allongé, il en restait deux l'un sur l'autre ; ou le mur libre prenait la
   * place du refend, avec son épaisseur à lui, et toutes les pièces d'autour
   * perdaient des surfaces. C'est le refend qui reste, avec ce qu'il porte, et
   * qui s'allonge de ce qui manque. Un doublage collé à la face reste un mur.
   */
  const prolongerCeluiDessous = (wall: WallSeg, fixe: Pt, but: Pt): boolean => {
    const st = get();
    const n = niveauDe(wall);
    if (n !== st.niveauCourant || st.rooms.some((r) => r.wallIds?.includes(wall.id))) return false;
    const autres = st.walls.filter((w) => w.id !== wall.id);
    const duNiveau = autres.filter((w) => w.type === 'wall' && niveauDe(w) === n);
    const aDesPieces = (w: WallSeg) => st.rooms.some((r) => r.wallIds?.includes(w.id));
    const e = epaisseurDe(wall);
    // Là où il est déjà, ou là où il arrive s'il y trouve un mur des pièces.
    const ici = ceQuiManque(duNiveau, wall.a, wall.b, e);
    if (!ici && !ceQuiManque(duNiveau, fixe, but, e)?.couverts.some((c) => aDesPieces(c.mur))) return false;
    pushHistory(`setWallLength:${wall.id}`);
    dansLeMemeGeste(() => {
      const siennes = st.openings.filter((o) => perceeDans(o, wall, st.walls));
      set({ walls: autres, dirty: true });
      get().addWallBetween(fixe, but, { epaisseur: e });
      const la = get();
      const murs = la.walls.filter((w) => w.type === 'wall' && niveauDe(w) === n);
      const porte = (x: { wallId: string }) => x.wallId === wall.id;
      set({
        fixtures: la.fixtures.map((f) => (porte(f) ? reprojectFixtures([wall], murs, [f])[0] : f)),
        photos: la.photos.map((f) => (porte(f) ? reprojectAnchors([wall], murs, [f])[0] : f)),
        // Sa porte à lui se pose dans le mur qui reste.
        openings: la.openings.map((o) => {
          const hote = siennes.some((x) => x.id === o.id) ? murDeLOuverture(o, murs) : undefined;
          const sur = (p: Pt): Pt => {
            const { t } = pointOnSeg(p, hote!.a, hote!.b);
            return { x: hote!.a.x + (hote!.b.x - hote!.a.x) * t, z: hote!.a.z + (hote!.b.z - hote!.a.z) * t };
          };
          return hote ? { ...o, a: sur(o.a), b: sur(o.b) } : o;
        }),
      });
    });
    return true;
  };
  /** Une voisine qu'on n'a pas pu pousser a changé de taille : on dit laquelle. Jamais pour une pièce qui n'a pas bougé. */
  const direQuiCede = (avant: ScanState, apres: ScanState, ids: string[]) => {
    if (essaiABlanc) return;
    const aires = (x: ScanState) => new Map(piecesSansNom(x.walls, x.rooms).map((p) => [p.roomId, p.surface?.area ?? 0]));
    const [a, b] = [aires(avant), aires(apres)];
    const noms = ids.filter((id) => Math.abs((a.get(id) ?? 0) - (b.get(id) ?? 0)) > 0.01).map((id) => avant.rooms.find((r) => r.id === id)?.name ?? '');
    if (noms.length > 0) astuce(voisineQuiCede(noms), { icone: 'murs', famille: 'historique' });
  };
  /** Une longueur tapée mène le mur : voir « à moins d'un centimètre », dans `moveWall`. */
  let coteTenue = false;
  /** Elle a poussé les voisines (`pousserLaLigne`) : ne se fond que ce qui est pile au même endroit, comme avec « Cotes ». */
  let aPousse = false;
  let facon: Facon = 'pousser';
  /** Les axes où c'est le bord d'en face qui avance, parce qu'une pièce en devenait trop étroite. */
  let autreCote: '' | 'x' | 'z' | 'xz' = '';
  /** « Cotes » à deux centimètres près : ils restent entre les deux murs (choix 88, voté). */
  let deuxMurs = false;
  /** Ce qui s'affiche du dernier geste, courant ou en attente. */
  const motsDuGeste = () => [useAstuce.getState().courante, ...useAstuce.getState().file].find((x) => x?.famille === 'historique');
  /**
   * TOUTE PIÈCE QUI CHANGE EST NOMMÉE, sauf celle qu'on règle : la chambre passait de
   * 10,20 à 7,20 m² sans un mot. À la suite de ce que le geste a déjà dit de lui-même.
   */
  const direLesTailles = (avant: Tailles, apres: Tailles, reglee: string | undefined, dejaDit: ReturnType<typeof motsDuGeste>) => {
    // Dans un geste plus grand, c'est lui qui nomme, une fois fini.
    if (gesteEnCours > 0) return;
    const dit = motsDuGeste();
    const debut = dit && dit !== dejaDit ? dit.texte : '';
    const noms = ontChange(avant, apres, reglee).filter((nom) => !debut.startsWith(`${nom} rétréci`));
    if (noms.length > 0) astuce([debut, voisineQuiCede(noms)].filter(Boolean).join(' '), { icone: 'murs', famille: 'historique' });
  };
  /**
   * JAMAIS DE PLAN FAUX EN SILENCE. Quelle que soit la règle qui a servi, on relit
   * le plan fini : une porte déliée, un vide, une alerte neuve, et rien n'a bougé.
   * La cote tapée ne se perd pas sans un mot, et « Annuler » n'a rien à défaire.
   */
  const sansRienDefaire =
    <A extends [string, ...unknown[]]>(
      geste: (...args: A) => void,
      /** Le niveau, si ce geste peut séparer deux pièces. */
      niveauDuGeste: (depart: ScanState, ...args: A) => number | null,
      /** Ce qu'on dit quand aucun essai n'est juste. */
      refus: (depart: ScanState, ...args: A) => string,
      /** Une mesure qu'on a prise vaut mieux qu'un refus : en dernier, un vide reste, et l'app dit entre qui. */
      videPermis = false,
    ) =>
    (...args: A): void => {
      const [depart, poses] = [getVrai(), pointsPoses];
      const n = niveauDuGeste(depart, ...args);
      // Une pièce seule : personne à séparer.
      if (essaiABlanc || n === null || depart.rooms.filter((r) => niveauDe(r) === n).length < 2) return geste(...args);
      const tailles = (x: ScanState) => taillesDe(jeuDuNiveau(x, n));
      const avant = tailles(depart);
      const reglee = pieceReglee(depart, args[0], avant);
      const dejaDit = motsDuGeste();
      let presque = false;
      let aLEtroit = false;
      const jouer = (comment: Facon, cote: typeof autreCote, reprise = 0) => {
        [facon, autreCote, deuxMurs, repriseDeCote] = [comment, cote, false, reprise];
        autreFacon++;
        try {
          geste(...args);
        } finally {
          autreFacon--;
          [facon, autreCote, repriseDeCote] = ['pousser', '', 0];
        }
        aLEtroit ||= baiesALEtroit;
        /*
          Le mur d'en bout n'est plus le même, ou se compte de l'autre face : 2,30 tapé
          se relisait 2,26. L'écart se reprend, une fois, comme pour « Mesures ».
        */
        if (!reprise && coteManquee && Math.abs(ecartDeCote) < 0.15) {
          const ecart = ecartDeCote;
          presque ||= Math.abs(ecart) < 0.05;
          rendre();
          jouer(comment, cote, ecart);
        }
      };
      const rendre = () => {
        rendreLeDepart(depart, poses);
        // Ce que cet essai-là avait à dire n'est plus vrai.
        useAstuce.getState().retirer('historique');
      };
      /** Juste, mais une pièce n'y sert plus à rien : on le rejoue si l'autre côté ne fait pas mieux. */
      let fauteDeMieux: (() => void) | null = null;
      const autres = videPermis ? (['x', 'z', 'xz'] as const) : (['x'] as const);
      const essais: [Facon, typeof autreCote][] = [
        ['pousser', ''],
        ['bloc', ''],
        // Pour sauver une pièce : le mur de l'autre côté avance, ou elle lâche la ligne et reste où elle est.
        ...autres.flatMap((cote): [Facon, typeof autreCote][] => [['pousser', cote], ['bloc', cote]]),
        ...(['', ...autres] as const).map((cote): [Facon, typeof autreCote] => ['lacher', cote]),
      ];
      for (const [i, [comment, cote]] of essais.entries()) {
        if (i > 1 && !fauteDeMieux) break;
        jouer(comment, cote);
        if (getVrai().walls === depart.walls) {
          if (i === 0) return;
          continue;
        }
        const { grave, portes, vides } = ceQuiSeDefait(depart, getVrai(), n, { deuxMurs });
        if (!coteManquee && !baiesALEtroit && !grave && !portes && vides.length === 0) {
          const apres = tailles(getVrai());
          if (!uneTropEtroite(avant, apres, reglee)) return direLesTailles(avant, apres, reglee, dejaDit);
          fauteDeMieux ??= () => {
            jouer(comment, cote);
            direLesTailles(avant, tailles(getVrai()), reglee, dejaDit);
          };
        }
        rendre();
      }
      if (fauteDeMieux) return (fauteDeMieux as () => void)();
      // Entre deux cloisons d'épaisseurs différentes, cette cote-là ne se lit nulle part : l'axe, lui, y est.
      for (const comment of presque ? (['pousser', 'bloc'] as const) : []) {
        jouer(comment, '', 1e-9);
        const { grave, portes, vides } = ceQuiSeDefait(depart, getVrai(), n, { deuxMurs });
        if (Math.abs(ecartDeCote) < 0.05 && !baiesALEtroit && !grave && !portes && vides.length === 0) return direLesTailles(avant, tailles(getVrai()), reglee, dejaDit);
        rendre();
      }
      if (videPermis) {
        jouer('pousser', '');
        const { grave, vides } = ceQuiSeDefait(depart, getVrai(), n, { deuxMurs });
        if (!grave && !baiesALEtroit) {
          if (vides.length > 0) astuce(videQuiReste(vides[0].map((id) => depart.rooms.find((r) => r.id === id)?.name ?? '')), { icone: 'murs', famille: 'historique' });
          return direLesTailles(avant, tailles(getVrai()), reglee, dejaDit);
        }
        rendre();
      }
      // Aucune façon n'a tenu, et c'est une ouverture qui bloquait : `coterLeMurEntier` le redit.
      baiesALEtroit = aLEtroit;
      // « C'est moins que l'ouverture de ce mur » en dit déjà plus.
      const non = refus(depart, ...args);
      astuce(aLEtroit && !/ouverture/.test(non) ? BAIES_A_L_ETROIT : non, { icone: 'cotes', famille: 'historique' });
    };
  /** La pièce de ce mur dont « Mesures » est offert : une pièce rectangulaire, celle d'où on le regarde d'abord. */
  const pieceAMesurer = (st: ScanState, id: string, vuDe?: string | null): string | undefined => {
    const bonnes = st.rooms.filter((r) => r.wallIds?.includes(id) && rectangleDe(st.walls.filter((w) => r.wallIds!.includes(w.id))));
    return (bonnes.find((r) => r.id === vuDe) ?? bonnes[0])?.name;
  };
  /** UN MUR BOUGÉ N'OUVRE AUCUNE PIÈCE : plutôt qu'un plan faux, il reste où il est, et l'app le dit. */
  const fermees = (st: ScanState) => piecesSansNom(st.walls, st.rooms).filter((p) => p.surface?.exact).length;
  /** Les baies qui ne sont plus dans un mur. */
  const enLAir = (st: ScanState) =>
    st.openings.filter((o) => !st.walls.some((w) => niveauDe(w) === niveauDe(o) && [o.a, o.b].every((p) => peutApprocher(p, w, 0.05) && pointOnSeg(p, w.a, w.b).dist < 0.05))).length;
  const sansRienOuvrir =
    <A extends [string, ...unknown[]]>(geste: (...args: A) => void, mot: string | null = MUR_RESTE) =>
    (...args: A) => {
      const depart = getVrai();
      geste(...args);
      const la = getVrai();
      if (essaiABlanc || gesteEnCours > 0) return;
      if (la.walls !== depart.walls && fermees(la) >= fermees(depart) && enLAir(la) <= enLAir(depart)) return;
      const { walls, rooms, openings, objects, fixtures, photos, ceiling, notes, mesures } = depart;
      rendreLEtat({ walls, rooms, openings, objects, fixtures, photos, ceiling, notes, mesures });
      if (mot) astuce(baiesALEtroit ? BAIES_A_L_ETROIT : mot, { icone: 'murs', famille: 'historique' });
    };
  /** Le mur réuni a fait son geste : ses morceaux reprennent leurs noms, leur rang, et leurs pièces. */
  const rendreSesMorceaux = (avant: ScanState, walls: WallSeg[], e: MurEntier) => {
    const rang = new Map(avant.walls.map((x, i) => [x.id, i]));
    const suivies = new Map(get().rooms.map((r) => [r.id, r]));
    const siens = new Map(avant.rooms.map((r) => [r.id, (r.wallIds ?? []).filter((x) => e.ids.includes(x))]));
    set({
      walls: [...walls].sort((p, q) => (rang.get(p.id) ?? Infinity) - (rang.get(q.id) ?? Infinity) || 0),
      rooms: avant.rooms.map((r) => {
        const v = suivies.get(r.id);
        return v && e.ids.length > 1 && v.wallIds?.includes(e.mur.id)
          ? { ...v, wallIds: v.wallIds.flatMap((x) => (x === e.mur.id ? siens.get(r.id) ?? [x] : [x])) }
          : v ?? r;
      }),
      dirty: true,
    });
  };
  /** D'un seul trait le temps du geste : coter le dernier morceau poussait tout le logement, sauf la pièce accolée. */
  const coterSesMorceaux = (id: string, ecart: number, e: MurEntier) =>
    sansTraceSiRien(
      sansRienOuvrir(
        suivreLesMurs<[string]>((mur) => {
          const st = get();
          pushHistory(`setWallLength:${mur}`);
          dansLeMemeGeste(() => {
            const uni = dUnSeulTenant(st, e);
            set({ walls: uni.walls, rooms: uni.rooms });
            const jeu = jeuDuNiveau(get(), niveauDe(e.mur));
            const auNu = !!e.mur.auNu;
            get().setWallLength(mur, longueurCotee(jeu.walls, e.mur, roomParts(jeu.walls, jeu.rooms)) + ecart, { auNu });
            const long = get().walls;
            const walls = recouper(st.walls, long, e, { x: 0, z: 0 }, new Set());
            if (walls) {
              rendreSesMorceaux(st, walls, e);
              // Toute autre pièce qui change avec lui se nomme, l'accolée comprise.
              resteSurPlace = st.rooms.filter((r) => r.id !== e.piece).map((r) => r.id);
              // Ses prises se comptent sur le mur entier : sur leur seul morceau, l'une d'elles glissait de toute la différence.
              let de = 0;
              const neuf = { ...e, morceaux: e.morceaux.map((m) => ({ ...m, de, a: (de += segLength(walls.find((x) => x.id === m.id)!)) })) };
              const tenues = new Map(enMorceaux(appareilsQuiSuivent(uni.walls, long, uni.fixtures.filter((f) => f.wallId === e.mur.id)), neuf).map((f) => [f.id, f]));
              set({ fixtures: get().fixtures.map((f) => tenues.get(f.id) ?? f) });
            } else set({ walls: st.walls, rooms: st.rooms, openings: st.openings });
          });
        }),
        null,
      ),
    )(id);
  /** D'où part le mur coté, et où sa cote l'amène. */
  let coteManquee = false;
  /** De combien, et ce qu'on y ajoute au second essai. */
  let ecartDeCote = 0;
  let repriseDeCote = 0;
  let coteVisee: { fixe: Pt; but: Pt; tapee: number } | null = null;
  /** Un mur d'un seul tenant a changé ces pièces-là aussi : l'app les nomme (voir `direQuiCede`). */
  let resteSurPlace: string[] = [];
  /** Les pièces parties d'un bloc avec le mur bougé, leurs murs à elles, et de combien. Voir `bougerLeMur`. */
  let accolees: { pieces: ReadonlySet<string>; murs: ReadonlySet<string>; pas: Pt } | null = null;
  /** Ses murs ont suivi ; ce que la pièce accolée contient part avec elle, à la même place dedans. */
  const emmenerLesAccolees = (avant: ScanState) => {
    if (!accolees) return;
    const { pieces, murs, pas } = accolees;
    const st = getVrai();
    const glisse = (p: Pt): Pt => ({ x: p.x + pas.x, z: p.z + pas.z });
    const n = niveauDe(avant.walls.find((w) => murs.has(w.id)));
    const duNiveau = avant.walls.filter((w) => w.type === 'wall' && niveauDe(w) === n);
    const sols = roomParts(avant.walls, avant.rooms).flatMap((p) => (pieces.has(p.roomId) && p.surface ? [p.surface.pts] : []));
    const dedans = (x: { niveau?: number }, ...pts: Pt[]) => niveauDe(x) === n && sols.some((c) => pts.every((p) => pointInPolygon(p, c)));
    const baies = new Map(
      avant.openings.flatMap((o) => {
        const hote = niveauDe(o) === n ? duNiveau.find((w) => perceeDans(o, w, duNiveau)) : undefined;
        return hote && murs.has(hote.id) ? [[o.id, { ...o, a: glisse(o.a), b: glisse(o.b) }] as const] : [];
      }),
    );
    const prises = new Map(avant.fixtures.filter((f) => murs.has(f.wallId)).map((f) => [f.id, f]));
    const meubles = new Map(avant.objects.filter((o) => pieces.has(roomOf(o))).map((o) => [o.id, o]));
    set({
      openings: st.openings.map((o) => baies.get(o.id) ?? o),
      fixtures: st.fixtures.map((f) => prises.get(f.id) ?? f),
      objects: st.objects.map((o) => {
        const v = meubles.get(o.id);
        return v ? { ...o, transform: v.transform.map((t, i) => (i === 12 ? t + pas.x : i === 14 ? t + pas.z : t)) } : o;
      }),
      ceiling: st.ceiling.map((cl) => (pieces.has(cl.roomId ?? '') ? avecSaTrace(avant.ceiling.find((x) => x.id === cl.id) ?? cl, glisse) : cl)),
      notes: st.notes.map((x) => (dedans(x, x.at) ? { ...x, at: glisse(x.at) } : x)),
      mesures: st.mesures.map((x) => (dedans(x, x.a, x.b) ? { ...x, a: glisse(x.a), b: glisse(x.b) } : x)),
    });
  };
  /**
   * LE BALCON SUIT LA FAÇADE, il ne la paie pas : la chambre agrandie de quarante
   * centimètres laissait un balcon de 0,80 au lieu de 1,20, sans un mot. Il se
   * décale d'un bloc, avec ce qu'il porte, s'il a la place dehors ; sinon il cède,
   * et l'app le dit. Entre deux pièces du logement, la cloison TIRÉE passe de l'une
   * à l'autre ; une cote tapée, elle, pousse la voisine (`pousserLaLigne`, comme
   * « Cotes »). `cote` : le mur dont on a tapé la longueur.
   */
  const garderLesBalcons = (avant: ScanState, cote: string | null, tenu: unknown) => {
    const mursDe = (st: Pick<ScanState, 'walls'>, r: RoomEntry) => st.walls.filter((w) => r.wallIds?.includes(w.id));
    for (const r0 of avant.rooms) {
      // Sa propre cote tapée : c'est bien lui qu'on change.
      if (!r0.wallIds || !estUnBalcon(r0.name) || r0.id === tenu || (cote && r0.wallIds.includes(cote))) continue;
      const st = getVrai();
      const r1 = st.rooms.find((r) => r.id === r0.id);
      const murs0 = mursDe(avant, r0);
      const q0 = rectangleDe(murs0);
      const q1 = r1 && rectangleDe(mursDe(st, r1));
      if (!r1 || !q0 || !q1) continue;
      const bords = ([['x', -1, q1.x0 - q0.x0], ['x', 1, q1.x1 - q0.x1], ['z', -1, q1.z0 - q0.z0], ['z', 1, q1.z1 - q0.z1]] as [Axe, 1 | -1, number][]).filter(([, , d]) => Math.abs(d) > 1e-4);
      if (bords.length !== 1) continue;
      const [k, bord, delta] = bords[0];
      const c = k === 'x' ? (bord > 0 ? q0.x1 : q0.x0) : bord > 0 ? q0.z1 : q0.z0;
      const surLeBord = (w: WallSeg) => Math.abs(w.a[k] - c) < 2e-3 && Math.abs(w.b[k] - c) < 2e-3;
      const aDAutres = (w: WallSeg) => avant.rooms.filter((r) => r.id !== r0.id && r.wallIds?.includes(w.id));
      const voisines = new Set(murs0.filter(surLeBord).flatMap((w) => aDAutres(w)));
      // Son propre bord, ou une pièce qui l'enveloppe : c'est bien elle qu'on change.
      if ([...voisines].every((r) => estUnBalcon(r.name))) continue;
      if (murs0.some((w) => !surLeBord(w) && aDAutres(w).some((r) => voisines.has(r)))) continue;
      const loin = -bord as 1 | -1;
      const sEloigne = delta * loin > 0;
      const mursIci = mursDe(st, r1);
      const e = sEloigne && courseDuBord(st.walls, mursIci, k, loin) < Math.abs(delta) - 1e-6 ? null : pousserUnBord(st, r0.id, k, loin, delta);
      if (!e) {
        if (sEloigne) astuce(balconQuiCede(r0.name), { icone: 'murs', famille: 'historique' });
        continue;
      }
      const glisse = (p: Pt): Pt => ({ ...p, [k]: p[k] + delta });
      const dedans = (p: Pt) => p.x > q0.x0 - 0.02 && p.x < q0.x1 + 0.02 && p.z > q0.z0 - 0.02 && p.z < q0.z1 + 0.02;
      const n = niveauDe(murs0[0]);
      const objetsAvant = new Map(avant.objects.map((o) => [o.id, o]));
      const sien = new Set(murs0.filter((w) => aDAutres(w).length === 0).map((w) => w.id));
      const duNiveau = avant.walls.filter((w) => niveauDe(w) === n);
      const baies = new Map(
        avant.openings.flatMap((o) => {
          const hote = niveauDe(o) === n ? murs0.find((w) => !surLeBord(w) && sien.has(w.id) && perceeDans(o, w, duNiveau)) : undefined;
          return hote ? [[o.id, { ...o, a: glisse(o.a), b: glisse(o.b) }] as const] : [];
        }),
      );
      const prises = new Map(avant.fixtures.filter((f) => sien.has(f.wallId)).map((f) => [f.id, f]));
      set({
        ...e,
        // Tout ce qu'elle contient part avec elle.
        openings: e.openings.map((o) => baies.get(o.id) ?? o),
        fixtures: e.fixtures.map((f) => (prises.get(f.id)?.wallId === f.wallId ? prises.get(f.id)! : f)),
        objects: e.objects.map((o) => {
          const v = objetsAvant.get(o.id);
          return roomOf(o) === r0.id && v ? { ...o, transform: v.transform.map((t, i) => (i === (k === 'x' ? 12 : 14) ? t + delta : t)) } : o;
        }),
        ceiling: e.ceiling.map((cl) => (cl.roomId === r0.id ? avecSaTrace(cl, glisse) : cl)),
        notes: e.notes.map((x) => (niveauDe(x) === n && dedans(x.at) ? { ...x, at: glisse(x.at) } : x)),
      });
    }
  };
  /**
   * UN GESTE NE LAISSE NI MUR ÉCRASÉ, NI MUR EN DOUBLE, NI BAIE DANS LE VIDE
   * (voir `geometry/apresLeGeste`). Sous le même point de reprise que lui.
   * `fonte` : ce que deviennent deux murs qui se recouvrent en partie (voir
   * `fondreLesRecouvrements`).
   */
  const rangerApresLeGeste = (avant: WallSeg[], ouverturesAvant: WallSeg[], tenu?: string, fonte: Fonte = 'tout', encore = true) => {
    const tenus = new Set(tenu ? [tenu, ...(getVrai().rooms.find((r) => r.id === tenu)?.wallIds ?? [])] : []);
    const serres = coinsDesEcrases(avant, getVrai().walls, tenus);
    if (serres !== getVrai().walls) setVrai({ walls: serres });
    const st = getVrai();
    const confondus = mursConfondus(avant, st.walls, tenu);
    const { partis, remplaces } = confondus;
    if (partis.size + remplaces.size > 0) {
      const enTrop = (id: string) => partis.has(id) || remplaces.has(id);
      const walls = st.walls
        .filter((w) => !enTrop(w.id))
        // L'un des deux séparait encore deux pièces : celui qui reste aussi.
        .map((w) => {
          if (!w.nonSeparateur) return w;
          const separait = st.walls.some((v) => remplaces.get(v.id) === w.id && !v.nonSeparateur);
          return separait ? { ...w, nonSeparateur: undefined } : w;
        });
      // Ce que portait un mur parti passe sur celui qui a pris sa place, au même endroit.
      const reporter = <T extends { id: string; wallId: string }>(
        items: T[],
        faire: (vieux: WallSeg[], neufs: WallSeg[], items: T[]) => T[],
      ): T[] =>
        items.some((x) => enTrop(x.wallId))
          ? items.map((x) => {
              if (!enTrop(x.wallId)) return x;
              const vieux = st.walls.filter((w) => w.id === x.wallId);
              const n = niveauDe(vieux[0]);
              return faire(vieux, walls.filter((w) => w.type === 'wall' && niveauDe(w) === n), [x])[0];
            })
          : items;
      setVrai({
        walls,
        rooms: st.rooms.map((r) =>
          r.wallIds?.some(enTrop) ? { ...r, wallIds: bordsSansConfondus(r.wallIds, confondus) } : r,
        ),
        fixtures: reporter(st.fixtures, reprojectFixtures),
        photos: reporter(st.photos, reprojectAnchors),
        // La porte d'un mur écrasé n'a plus de mur du tout… sauf si un autre
        // passe maintenant là où elle est : elle y reste, à ses cotes.
        openings: st.openings.flatMap((o) => {
          const n = niveauDe(o);
          const vieille = ouverturesAvant.find((x) => x.id === o.id) ?? o;
          const hote = murDeLOuverture(vieille, avant.filter((w) => niveauDe(w) === n));
          if (!hote || !partis.has(hote.id)) return [o];
          return horsDuMur(vieille, walls) <= SUR_LE_MUR ? [vieille] : [];
        }),
      });
    }
    const { walls, openings } = getVrai();
    const remises = ouverturesAuMur(avant, walls, ouverturesAvant, openings);
    if (remises !== openings) setVrai({ openings: remises });
    // Les baies d'abord : elles reviennent sur leur mur tant qu'il porte encore son nom.
    const la = getVrai();
    const fondus = fonte === 'rien' ? null : fondreLesRecouvrements(avant, la.walls, la.rooms, tenu, fonte === 'pile');
    if (fondus) {
      // Le mur qui a cédé laissait ses coupes sur l'autre : là où rien d'autre n'arrive, il se recolle.
      const restent = new Set(fondus.walls.map((w) => w.id));
      const recolle = recollerApresRetrait(fondus.walls, fondus.rooms, la.walls.filter((w) => w.type === 'wall' && !restent.has(w.id)));
      const { walls, rooms } = tenues(la.walls, recolle);
      setVrai({
        walls,
        rooms,
        fixtures: surLesMorceaux(la.walls, walls, la.fixtures, reprojectFixtures),
        photos: surLesMorceaux(la.walls, walls, la.photos, reprojectAnchors),
      });
      // Les coins ont suivi : un mur de trois centimètres a pu s'écraser.
      if (encore) rangerApresLeGeste(avant, ouverturesAvant, tenu, fonte, false);
    }
  };
  /**
   * Recoudre les coins (`weldCorners`) rabat un bout de mur sur un nœud voisin,
   * parfois jusque sur la ligne d'un autre mur : les pièces recomposées, le plan
   * se range comme après un geste.
   */
  const redetecterUnNiveau = (n: number, historique = true, declarerEn?: Pt): boolean => {
    const { walls, openings } = getVrai();
    if (!recomposerUnNiveau(n, historique, declarerEn)) return false;
    rangerApresLeGeste(walls, openings);
    return true;
  };
  /** Couper, scinder, glisser une pièce : ce qui se pose pile sur un autre mur s'y fond. */
  const rangeApres =
    <A extends unknown[], R>(geste: (...args: A) => R, fonte?: Fonte) =>
    (...args: A): R => {
      const { walls, openings } = getVrai();
      const rendu = geste(...args);
      // Au milieu d'un plus grand geste (une pièce retaillée qui pousse ses voisines), tout n'est pas encore à sa place.
      if (getVrai().walls !== walls) rangerApresLeGeste(walls, openings, undefined, gesteEnCours > 0 ? 'rien' : fonte);
      return rendu;
    };
  // Un geste en appelle d'autres (l'étage scanné se tourne et se recentre,
  // voir `finalizeEtage`) : ils n'ajoutent pas de point de reprise au sien.
  let suiteDuGeste = false;
  // Ce qu'un geste a écrit dans l'historique : voir `sansTraceSiRien`.
  let pointsPoses = 0;
  let pointsFondus = 0;
  const pushHistory = (key: string) => {
    // Un essai à blanc ne laisse pas de trace : voir `simuler`.
    if (essaiABlanc || suiteDuGeste) {
      // Le geste, lui, dit son nom : `surLeMur` le pose pour de vrai ensuite.
      if (essaiABlanc) essaiABlanc.cle ??= key;
      return;
    }
    const now = Date.now();
    /*
      LA FUSION NE VAUT QUE POUR LES GESTES CONTINUS.

      Trouvé en simulant un utilisateur qui équipe un mur : on pose deux
      prises l'une après l'autre, on touche « Annuler »… et les DEUX
      disparaissent. Deux gestes distincts n'en faisaient qu'un.

      La fusion a pourtant une bonne raison d'être, et il faut la garder :
      un mur qu'on fait glisser envoie cinquante états par seconde, et sans
      elle il faudrait cinquante annulations pour revenir en arrière d'un
      seul geste. Mais elle ne concerne QUE ces gestes-là, ceux qui suivent
      le doigt — et ils se reconnaissent à leur clé, qui désigne l'objet
      manipulé (`move:mur-3:a`, `moveObject:o1`).

      Un geste DISCRET — poser une prise, ajouter une pièce, supprimer un
      mur — porte une clé simple, sans deux-points, et ne se fusionne
      jamais avec le suivant : si rapide soit-il, c'est un geste de plus, et
      « Annuler » lui doit un retour en arrière.
    */
    const continu = key.includes(':');
    // Le doigt bouge : les analyses de l'écran attendent qu'il se lève.
    if (continu) pasDeGeste();
    if (continu && key === lastKey && now - lastAt < 800) {
      lastAt = now;
      pointsFondus++;
      return;
    }
    lastKey = key;
    lastAt = now;
    // « Mur retiré · Annuler » ne vaut que pour ce geste-là : resté à l'écran
    // après le suivant, il défaisait le suivant.
    useAstuce.getState().oublierLesAnnulations();
    // Un geste neuf ferme l'avenir : voir `avenir`.
    if (avenir.length > 0) {
      avenir.length = 0;
      /*
        L'ÉTAT ENREGISTRÉ PART AVEC L'AVENIR — relevé « bug-données » :
        enregistré à trois gestes, deux « Annuler », puis deux gestes neufs,
        l'historique retombait à trois et le plan se disait « enregistré »
        alors qu'il ne l'était plus. L'état enregistré était DANS l'avenir
        qu'on vient de jeter : aucun « Annuler » ne le retrouvera.
      */
      if (history.length < savedDepth) savedDepth = -1;
      if (get().canRedo) set({ canRedo: false });
      trierDeCote();
    }
    const st = get();
    // Un plan « propre » juste avant le geste EST l'état enregistré : sa
    // profondeur et ce que l'historique ne porte pas s'y recalent.
    if (!st.dirty) {
      savedDepth = history.length;
      signatureEnregistree = signatureHorsHistoire();
    }
    pointsPoses++;
    history.push({
      walls: st.walls,
      openings: st.openings,
      objects: st.objects,
      rooms: st.rooms,
      fixtures: st.fixtures,
      photos: st.photos,
      ceiling: st.ceiling,
      notes: st.notes,
      mesures: st.mesures,
      existant: st.existant,
      reperes: st.reperes,
      north: st.north,
      passagesNatifs: st.passagesNatifs,
      cle: key,
    });
    if (history.length > HISTORY_MAX) {
      history.shift();
      /*
        LA MARQUE D'ENREGISTREMENT GLISSE AVEC L'HISTORIQUE — revue « Hugo » :
        après cinquante gestes et quarante « Annuler », l'app disait « rien à
        enregistrer » sur un plan qui n'était PAS celui enregistré (la
        hauteur à 2,60 au lieu de la sienne), et « Revenir à la version
        enregistrée » disparaissait. L'état enregistré recule d'un cran avec
        le plus ancien point ; sorti de l'historique, il n'est plus jamais
        « retrouvé » par un « Annuler ».
      */
      savedDepth = savedDepth > 0 ? savedDepth - 1 : -1;
    }
    if (!st.canUndo) set({ canUndo: true });
  };

  /**
   * La profondeur d'historique au moment du dernier enregistrement.
   *
   * C'est elle qui dit si le plan a VRAIMENT changé. `dirty` était posé à
   * vrai par chaque retouche et jamais repris : en annulant jusqu'à
   * revenir à l'état enregistré, le bouton de sauvegarde restait affiché,
   * proposant d'enregistrer ce qui l'était déjà. Comparer la profondeur
   * répond exactement à la question — et sans effacer l'historique, donc
   * sans priver d'annulation ce qui a été fait avant la sauvegarde.
   */
  let savedDepth = 0;
  /*
    CE QUE L'HISTORIQUE NE PORTE PAS — agent « novice » : le client,
    l'adresse, le nord changent sans passer par « Annuler ».
    Revenir à la profondeur enregistrée déclarait le plan « propre » alors
    que le client tapé n'était écrit nulle part, et il se perdait en
    quittant. Leur empreinte au dernier enregistrement dit s'ils ont bougé.
  */
  let signatureEnregistree = '';
  const signatureHorsHistoire = (st: ScanState = get()): string => {
    return JSON.stringify([st.scanName, st.client, st.address, st.north, st.existant ?? null]);
  };
  // `st` : l'état où l'on ARRIVE. « Annuler » jugeait celui qu'il quittait, et
  // un nom rendu laissait « à enregistrer » un plan identique à l'enregistré.
  const salePourDeBon = (st: ScanState) =>
    history.length !== savedDepth || signatureHorsHistoire(st) !== signatureEnregistree;

  /** Le plan d'un scan coupé par une panne, à lui seul ; `null` s'il n'a pas un mur. */
  const planDuScanCoupe = (at: number, releve: ScanResult) => {
    const plan = get().planDuReleve(releve);
    if (plan.walls.length === 0) return null;
    return {
      name: defaultName(new Date(at), plan.kept),
      rooms: plan.kept,
      ...blancsDAplomb(plan.walls, plan.objetsDuPlan),
      openings: plan.openings,
      fixtures: [],
      ceiling: [],
      photos: [],
      modelPath: null,
    };
  };
  /**
   * Il entre dans les plans pour douze heures. Son identifiant dit sa date : il n'y
   * entre qu'une fois. Rend vrai une fois sur le disque.
   */
  const garderLeScanCoupe = (at: number, contenu: NonNullable<ReturnType<typeof planDuScanCoupe>>): Promise<boolean> => {
    const id = `secours-${at}`;
    if (!get().saves.some((x) => x.id === id)) {
      const saves: SavedScan[] = [
        { ...contenu, id, createdAt: at, updatedAt: at, supprimeLe: Date.now() + GARDE_NON_ENREGISTRE_MS },
        ...get().saves,
      ];
      set({ saves });
    }
    persistSoon(get().saves);
    ecrirePlansMaintenant();
    return apresEcriture();
  };

  /** La copie d'un relevé remplacé entre à la corbeille, ou en sort. Restaurée, elle est un plan : on n'y touche plus. */
  const rangerLaCopie = (copie: SavedScan, dedans: boolean) => {
    const { saves } = get();
    const la = saves.find((x) => x.id === copie.id);
    if (dedans ? la : !la?.corbeille) return;
    const suite = dedans ? [...saves, copie] : saves.filter((x) => x !== la);
    set({ saves: suite });
    persistSoon(suite);
  };
  const photosDuChoix = (b: BrouillonScan | null): ScanPhoto[] =>
    b ? [b.photos, ...(b.choix?.points ?? []).map((p) => p.photos)].flatMap((p) => (Array.isArray(p) ? p : [])) : [];
  /** Sous le nouveau, les relevés refaits d'affilée : où commence le premier. */
  const premierReleve = (): number => {
    let i = history.length;
    while (i > 0 && history[i - 1].jeton !== undefined) i--;
    return i;
  };

  /** On défait pour refaire : le relevé suivant dira ce que l'iPhone tient. */
  let passagesEnPlace = false;
  /**
   * LE PLAN CHANGE DE RELEVÉ, L'IPHONE AUSSI : les passages du plan quitté
   * attendent sous un nouveau numéro, ceux du plan rendu reviennent. S'il les a
   * oubliés, `perdus` le note, et la pièce suivante viendra à côté.
   */
  const echangerLesPassages = (jeton: number | undefined): { jeton?: number; perdus?: { passagesNatifs: null } } => {
    if (jeton === undefined || passagesEnPlace) return {};
    const quitte = mettreDeCote();
    return { jeton: quitte, ...(reprendreDeCote(jeton) ? {} : { perdus: { passagesNatifs: null } }) };
  };

  /**
   * CE POINT DE REPRISE EST-IL L'ÉTAT D'AUJOURD'HUI ? Le contenu fait foi, pas
   * les tableaux : « Redresser » en refait de neufs même quand rien ne penche.
   */
  // Une cote reposée se recalcule, un coin se ressoude : cela bouge de quelques
  // microns, et le plan est le même. Au dixième de millimètre, rien ne se voit.
  // Et « rien » s'écrit de deux façons (champ absent, ou `null`) : c'est le même rien.
  // L'écart se mesure, il ne s'arrondit pas : quinze microns à cheval sur un
  // arrondi passaient pour un geste, et « Annuler » ne montrait rien.
  const pareil = (a: unknown, b: unknown): boolean => {
    if (a === b || (a ?? null) === (b ?? null)) return true;
    if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 1e-4;
    if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
    const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
    return [...new Set([...Object.keys(x), ...Object.keys(y)])].every((k) => pareil(x[k], y[k]));
  };
  const pointVide = (point: Snapshot, st: ScanState): boolean => {
    if (point.renomme) return false;
    return (Object.keys(point) as (keyof Snapshot)[]).every((k) => {
      if (k === 'cle' || k === 'renomme') return true;
      const a = point[k];
      const b = (st as unknown as Record<string, unknown>)[k];
      if (a === b) return true;
      // Un meuble glissé refait la liste entière, soixante fois par seconde : on n'écrit que celui qui a changé.
      if (Array.isArray(a) && Array.isArray(b)) {
        return a.length === b.length && a.every((x, i) => x === b[i] || pareil(x, b[i]));
      }
      return pareil(a, b);
    });
  };
  /**
   * « ANNULER » DÉFAIT TOUJOURS QUELQUE CHOSE.
   *
   * Un geste qui n'a rien changé (un plan déjà droit qu'on redresse, un coin
   * ramené où il était) laisse un point de reprise pareil à ce qu'on voit :
   * on touchait « Annuler », rien ne bougeait, et l'on croyait avoir mal
   * appuyé. Ces points-là se jettent, et la marque d'enregistrement recule
   * d'autant. Rend le plus ancien point jeté.
   */
  const jeterLesPointsVides = (auPlus = Infinity) => {
    const st = get();
    let jete: Snapshot | undefined;
    for (let k = 0; k < auPlus && history.length > 0 && pointVide(history[history.length - 1], st); k++) {
      jete = history.pop();
      if (savedDepth > history.length) savedDepth--;
    }
    return jete;
  };
  /**
   * LA CLOISON DESSINÉE AVANT LE TOUR — juge de « Dessiner » : on trace le
   * refend, puis le contour par-dessus ses bouts ; les axes du contour passent
   * une demi-épaisseur dehors, la cloison s'arrêtait donc à 7 cm d'eux, et le
   * plan disait « 1 pièce ». Ses bouts libres, un peu courts ou un peu longs,
   * vont jusqu'au mur neuf, et le niveau se redécoupe sous le même « Annuler ».
   */
  const raccorderAuTour = (roomId: string, epaisseur: number) => {
    const st = get();
    const n = st.niveauCourant;
    const tour = new Set(st.rooms.find((r) => r.id === roomId)?.wallIds ?? []);
    const duNiveau = st.walls.filter((w) => w.type === 'wall' && niveauDe(w) === n);
    const neufs = duNiveau.filter((w) => tour.has(w.id));
    const anciens = duNiveau.filter((w) => !tour.has(w.id));
    const bout = (w: WallSeg, p: Pt, autre: Pt): Pt => {
      if (anciens.some((o) => o.id !== w.id && pointOnSeg(p, o.a, o.b).dist < 0.05)) return p;
      const L = Math.hypot(p.x - autre.x, p.z - autre.z);
      if (L < 1e-6) return p;
      const u = { x: (p.x - autre.x) / L, z: (p.z - autre.z) / L };
      const portee = Math.min(JONCTION_DEPART_M + epaisseur / 2, L / 2);
      let mieux: { q: Pt; d: number } | null = null;
      for (const m of neufs) {
        const v = { x: m.b.x - m.a.x, z: m.b.z - m.a.z };
        const den = u.x * v.z - u.z * v.x;
        // Il longe la cloison, il ne la barre pas.
        if (Math.abs(den) < 0.5 * Math.hypot(v.x, v.z)) continue;
        const t = ((m.a.x - autre.x) * v.z - (m.a.z - autre.z) * v.x) / den;
        const k = ((m.a.x - autre.x) * u.z - (m.a.z - autre.z) * u.x) / den;
        const d = Math.abs(t - L);
        if (k < 0 || k > 1 || d > portee || (mieux && d >= mieux.d)) continue;
        mieux = { q: { x: autre.x + u.x * t, z: autre.z + u.z * t }, d };
      }
      return mieux ? mieux.q : p;
    };
    let touches = false;
    const walls = st.walls.map((w) => {
      if (!anciens.includes(w)) return w;
      const a = bout(w, w.a, w.b);
      const b = bout(w, w.b, w.a);
      if (a !== w.a || b !== w.b) touches = true;
      return a === w.a && b === w.b ? w : { ...w, a, b };
    });
    if (!touches) return;
    /*
      ET ELLES ENTRENT DANS SON GROUPE, comme une cloison tracée après lui
      (`groupeDesMurs`). Les coins s'assemblent par groupe : restée à part, la
      cloison laissait la façade courir jusqu'à son axe, et le mur de face se
      cotait 4,01 m quand le plan disait 3,94 (relecture des documents).
    */
    const contour = roomParts(st.walls, st.rooms).find((p) => p.roomId === roomId)?.surface?.pts;
    const groupe = groupeDesMurs(neufs);
    const groupes = walls.map((w) => {
      if (w.roomId || !contour || w.type !== 'wall' || niveauDe(w) !== n || tour.has(w.id)) return w;
      return pointInPolygon({ x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 }, contour) ? { ...w, ...groupe } : w;
    });
    set({
      walls: groupes,
      fixtures: surLesMorceaux(st.walls, walls, st.fixtures, reprojectFixtures),
      photos: surLesMorceaux(st.walls, walls, st.photos, reprojectAnchors),
    });
    const avant = st.rooms.length;
    if (!redetecterUnNiveau(n, false)) return;
    const s = get();
    if (s.rooms.length <= avant) return;
    const surface = roomParts(s.walls, s.rooms)
      .filter((p) => p.surface && niveauDe(s.rooms.find((r) => r.id === p.roomId) ?? {}) === n)
      .reduce((t, p) => t + p.surface!.area, 0);
    const combien = s.rooms.filter((r) => niveauDe(r) === n).length;
    astuce(`${combien} pièces : ${surface.toFixed(2).replace('.', ',')} m². Pour les nommer, touchez la coche bleue, puis une pièce.`, {
      icone: 'rooms',
      famille: 'trace',
    });
  };

  /** Ceux qu'on aligne : les chaises d'une table choisie suivent leur table (voir `sansLesChaises`). */
  const pourEux = (ids: string[]) => {
    const st = get();
    const restent = sansLesChaises(ids, st.objects);
    // La lampe d'un chevet choisi suit son chevet : elle ne s'aligne pas pour elle-même.
    return st.objects.filter((o) => restent.includes(o.id) && !ids.includes(porteurDe(o, duMemeEtage(st, o), solSous(st, o))?.id ?? ''));
  };
  const rangerAvecSesChaises = (vers: ReadonlyMap<string, { x: number; z: number }>, cle: string) => {
    // Lues avant que rien ne bouge : une table passée près d'une autre lui prendrait les siennes.
    const tablees = new Map([...vers.keys()].map((id) => [id, tableeDe(get().objects.find((o) => o.id === id), get().objects)]));
    // Le point de reprise est posé : les chaises sont la queue du geste, pas un de plus.
    suiteDuGeste = true;
    try {
      for (const [id, p] of vers) {
        const tablee = tablees.get(id) ?? null;
        get().rangerMeuble(id, p.x, p.z, cle, true, tablee?.chaises.map((c) => c.id));
        get().suivreLaTable(tablee, cle);
      }
    } finally {
      suiteDuGeste = false;
    }
  };

  /** Le même meuble, debout à cette place, tourné dans ce sens. */
  const auPoint = (o: ObjectData, { x, z, yaw }: { x: number; z: number; yaw: number }): ObjectData => {
    const t = [...o.transform];
    [t[0], t[2], t[8], t[10]] = [Math.cos(yaw), Math.sin(yaw), -Math.sin(yaw), Math.cos(yaw)];
    [t[12], t[14]] = [x, z];
    return { ...o, transform: t };
  };
  /** Une copie se déplace, même celle d'un meuble verrouillé : sa place n'est pas encore choisie. */
  const double = (o: ObjectData, t = o.transform): ObjectData => {
    const neuf: ObjectData & { verrou?: boolean } = { ...o, id: numeroNeuf('mb'), transform: t };
    delete neuf.verrou;
    return neuf;
  };
  /** Accroché au mur : sa copie y va aussi, jamais au milieu de la pièce. */
  const tientAuMur = (st: ScanState, o: ObjectData): boolean =>
    (seFixeAuMur(o.modele) || o.transform[13] - o.height / 2 - solSous(st, o) > 0.25) &&
    !estUnCaisson(o) &&
    (!sePose(o.modele) || seFixeAussi(o.modele)) &&
    !!murDeLObjet(mursDeSonEtage(st, o), o) &&
    !porteurDe(o, duMemeEtage(st, o), solSous(st, o));
  /** Un petit objet, sur un meuble ou par terre : sa copie se pose de même. */
  const seraPosee = (st: ScanState, o: ObjectData): boolean =>
    !!porteurDe(o, duMemeEtage(st, o), solSous(st, o)) || (sePose(o.modele) && !tientAuMur(st, o));
  /** Ajoute la copie au plan, avec ce que l'original porte. */
  const ajouterLaCopie = (de: ObjectData, copie: ObjectData, objets: readonly ObjectData[], sol: number) =>
    set({ objects: [...get().objects.filter((o) => o.id !== copie.id), copie, ...copiesDeCeQuIlPorte(de, copie, objets, sol, () => numeroNeuf('mb'))], dirty: true });

  /**
   * PLUSIEURS MEUBLES D'UNE PIÈCE, D'UN BLOC : écarts gardés, à la place libre la plus
   * proche. Ce qui tient au mur doit en retrouver un. Null : la pièce n'a pas la place.
   */
  const copierLeBloc = (siens: ObjectData[], vu: (o: ObjectData) => boolean, encore: (copies: ObjectData[]) => boolean = () => true, leLong = false, tour = 0): string[] | null => {
    const st = get();
    const jeu = jeuDuNiveau(st, niveauDe(st.rooms.find((r) => r.id === siens[0].roomId)) ?? st.niveauCourant);
    /** `tour` : le bloc se tourne autour du premier, son dos aussi près du mur d'en face que du sien. */
    const auDos = (o: ObjectData) => castToWall({ x: o.transform[12], z: o.transform[14] }, { x: -o.transform[2], z: o.transform[0] }, jeu.walls) ?? 0;
    let pivot = siens[0];
    if (tour !== 0) {
      pivot = meubleTourne(pivot, Math.atan2(pivot.transform[2], pivot.transform[0]) + tour) ?? pivot;
      const recul = auDos(pivot) - auDos(siens[0]);
      pivot = decale(pivot, -pivot.transform[2] * recul, pivot.transform[0] * recul);
    }
    const vire = (o: ObjectData) => (tour === 0 ? o : o === siens[0] ? pivot : suivreSonBain(o, siens[0], pivot));
    const modeles = siens.map(vire);
    const contour = roomParts(jeu.walls, jeu.rooms).find((p) => p.roomId === roomOf(siens[0]))?.surface?.pts;
    if (!contour) return null;
    const sol = solSous(st, siens[0]);
    const charges = siens.map((o) => toutCeQuIlPorte(o, duMemeEtage(st, o), sol).map(vire));
    const auMur = siens.map((o) => tientAuMur(st, o));
    const tient = (copies: ObjectData[], vus: boolean) =>
      copies.every((c, i) => {
        if (vus && !vu(c)) return false;
        if (auMur[i] && !murDeLObjet(jeu.walls, c)) return false;
        const [dx, dz] = [c.transform[12] - modeles[i].transform[12], c.transform[14] - modeles[i].transform[14]];
        return charges[i].every((o) => !st.objects.some((x) => seGenent(decale(o, dx, dz), x)));
      }) && encore(copies);
    const placer = (vus: boolean) =>
      placeDeLaCopie({ table: modeles[0], chaises: modeles.slice(1) }, jeu.walls, facesDesMurs(jeu.walls), contour, st.objects, (c) => tient(c, vus), leLong);
    const copies = (placer(true) ?? placer(false))?.map((o) => double(o));
    if (!copies) return null;
    siens.forEach((o, i) => {
      // Le tapis de cette douche est à elle, même entre deux.
      const bain = siens.findIndex((p) => p.id === bainDe(o, st.objects)?.id);
      if (bain >= 0) tenirASonBain(copies[i], copies[bain]);
    });
    copies.forEach((c, i) => ajouterLaCopie(siens[i], c, duMemeEtage(get(), siens[i]), sol));
    return copies.map((c) => c.id);
  };

  /** Les meubles où celui-ci entre. Ce qu'il porte et ce qui va avec lui n'en sont pas. */
  const mordusPar = (st: Pick<ScanState, 'objects' | 'walls'>, id: string): ObjectData[] => {
    const moi = st.objects.find((o) => o.id === id);
    if (!moi) return [];
    const sol = solSous(st as ScanState, moi);
    const autres = st.objects.filter((o) => o.id !== id && o.roomId === moi.roomId && bainDe(o, st.objects)?.id !== id && porteurDe(o, st.objects, sol)?.id !== id);
    const boites = [moi, ...autres].map((o) => {
      const f = toFootprint(o);
      return { ...f, id: o.id, category: o.category, y0: f.yCenter - f.height / 2, y1: f.yCenter + f.height / 2 };
    });
    const eux = new Set(meublesQuiSeChevauchent(boites).filter((p) => p.includes(id)).flat());
    return autres.filter((o) => eux.has(o.id));
  };

  /** Pourquoi l'article n'a pas été posé, à dire si aucune taille ne tient. */
  let refusDeLaPose: string | null = null;
  /** IL N'Y TIENT PAS : la plus grande taille qui tient, sous le même « Annuler », et on la dit (voir `taillesPlusPetites`). */
  const aLaTailleQuiTient =
    (poser: ScanState['addObject']): ScanState['addObject'] =>
    (choisi, x, z, degage, vu) => {
      refusDeLaPose = null;
      const id = poser(choisi, x, z, degage, vu);
      if (id) return id;
      const refus = refusDeLaPose;
      const avant = suiteDuGeste;
      suiteDuGeste = true;
      try {
        /*
          De préférence une taille qui laisse la porte s'ouvrir, à peine plus
          petite : un lit pour deux ne devient pas un lit d'une personne pour une porte.
        */
        const essai = (item: CatalogItem) => {
          const la = simuler(() => void poser(item, x, z, degage, vu));
          const neuf = la?.objects.filter((o) => !get().objects.some((q) => q.id === o.id)) ?? [];
          if (!la || neuf.length === 0) return null;
          return { gene: meublesQuiBloquent(battantsDesPortes(la.openings, la.walls, la.rooms), neuf, solDesMurs(la.walls)).size > 0 };
        };
        const tailles = taillesPlusPetites(choisi);
        const tiennent = essaiABlanc ? [] : tailles.map((t) => ({ t, ...essai(t.item) })).filter((e) => e.gene !== undefined);
        const aire = (e: { t: { item: CatalogItem } }) => e.t.item.w * e.t.item.d;
        const ouvre = tiennent.find((e) => !e.gene && aire(e) > aire(tiennent[0]) * (/^lit/.test(choisi.key) ? 0.85 : 0.7))?.t;
        for (const { item, dit } of ouvre ? [ouvre, ...tailles] : tailles) {
          const petit = poser(item, x, z, degage, vu);
          if (petit && !essaiABlanc) direLaTaille(dit);
          if (petit) return petit;
        }
      } finally {
        suiteDuGeste = avant;
      }
      if (refus && !essaiABlanc) astuce(refus, { icone: 'meubles', famille: 'historique' });
      return '';
    };

  /**
   * LA BAIGNOIRE QUI TIENT À LA PLACE DE LA DOUCHE — superviseur compréhension,
   * 02/01/2027 : 1,70 m de baignoire entraient de 7 cm dans le WC de l'exemple.
   * Comme sur le chantier : on la tourne contre l'autre mur de l'angle, sinon on
   * la prend plus courte (1,60, 1,50, 1,40 m, celles du commerce). Essayé sur une
   * copie du plan. Rien : elle tient telle quelle, ou rien n'y fait.
   */
  const leBainQuiTient = (id: string, item: CatalogItem): { item: CatalogItem; tour: number } | null => {
    if (item.category !== 'bathtub') return null;
    const portes = (st: ScanState) => meublesQuiBloquent(battantsDesPortes(st.openings, st.walls, st.rooms), st.objects.filter((o) => o.id === id), solDesMurs(st.walls)).size;
    const avant = portes(get());
    const tient = (x: CatalogItem, tour: number) => {
      const la = simuler((st) => st.remplacerMeuble(id, x, tour));
      const o = la?.objects.find((b) => b.id === id);
      if (!la || !o || mordusPar(la, id).length > 0 || portes(la) > avant) return false;
      // Tournée, elle garde son dos au mur.
      const dos = { x: -o.transform[2], z: o.transform[0] };
      return tour === 0 || (castToWall({ x: o.transform[12], z: o.transform[14] }, dos, la.walls) ?? 9) < o.depth / 2 + 0.15;
    };
    for (const w of [item.w, ...(/^baignoire/.test(item.key) ? [1.6, 1.5, 1.4].filter((l) => l < item.w) : [])])
      for (const tour of [0, Math.PI / 2, -Math.PI / 2]) {
        const x = w === item.w ? item : { ...item, w };
        if (tient(x, tour)) return x === item && tour === 0 ? null : { item: x, tour };
      }
    return null;
  };

  /** Ce qui va avec ce meuble sans être posé dessus : sa paroi, son tapis, ses chevets, sa crédence. */
  const ceQuiVaAvec = (o: ObjectData, etage: readonly ObjectData[]): ObjectData[] => [...sesCompagnons(o, etage), ...autourDuLit(o, etage), ...saCredence([o], etage)];
  /** Ceux qu'une copie n'a pas pu prendre, le temps du geste : un seul mot pour tous. */
  let restes: ObjectData[] = [];
  const copieQuiLeDit = <T>(copier: () => T): T => {
    restes = [];
    const rendu = copier();
    if (!essaiABlanc) direSansEux(restes);
    return rendu;
  };

  /**
   * UN MEUBLE SE COPIE AVEC CE QUI VA AVEC LUI — vote 90 : la douche venait sans paroi ni
   * tapis, le lit sans ses chevets, quand une table amène ses chaises. Le bain et le meuble
   * de cuisine se posent comme nus, puis chacun s'assoit ; un lit cherche d'abord une place
   * au mur pour tout le monde. Ce qui ne tient nulle part ne se pose pas.
   */
  const copierUnMeuble = (id: string, vu: (o: ObjectData) => boolean = () => true): string | null => {
    const st = get();
    const obj = st.objects.find((o) => o.id === id);
    const siens = obj ? ceQuiVaAvec(obj, duMemeEtage(st, obj)) : [];
    if (!obj || siens.length === 0) return copierNu(id, vu);
    const jeu = jeuDuNiveau(st, niveauDe(st.rooms.find((r) => r.id === obj.roomId)) ?? st.niveauCourant);
    const [part, leSol, lieu] = [roomParts(jeu.walls, jeu.rooms).find((p) => p.roomId === roomOf(obj)), solSous(st, obj), lieuDesBains(st)];
    const bains = new Set(sesCompagnons(obj, st.objects).map((o) => o.id));
    /** À sa place dans la pièce : hors des murs, des portes, des autres meubles. */
    const tient = (o: ObjectData, autres: readonly ObjectData[]) => {
      const salle = part && pieceAMeubler(jeu, part, autres.filter((x) => roomOf(x) === roomOf(o)), leSol);
      if (o.modele === 'credence') return !!murDeLObjet(jeu.walls, o) && !autres.some((x) => seGenent(o, x));
      return !!salle && !jugerSurPlace(salle, meublePose(o, leSol)).some((d) => d.grave) && !autres.some((x) => seGenent(o, x));
    };
    const adosse = (o: ObjectData) => (castToWall({ x: o.transform[12], z: o.transform[14] }, { x: -o.transform[2], z: o.transform[0] }, jeu.walls) ?? 9) < o.depth / 2 + 0.25;
    const auMur = adosse(obj);
    /** Tous ensemble, à la même place les uns des autres. */
    const tousEnsemble = (tour = 0) =>
      copierLeBloc([obj, ...siens], vu, (copies) =>
        (!auMur || adosse(copies[0])) &&
        copies.every((c, i) => {
          if (i === 0 || !bains.has(siens[i - 1].id)) return tient({ ...c, id: '' }, st.objects);
          return lieu.gene({ ...c, id: '' }, copies[0], st.objects) < A_DIRE && sonBain(c, [...st.objects, { ...copies[0], id: '' }])?.id === '';
        }),
        auMur,
        tour,
      );
    pushHistory(`copieGarnie:+${numeroNeuf('mb')}`);
    const avant = suiteDuGeste;
    suiteDuGeste = true;
    try {
      const auLit = bains.size === 0 && /^bed$/i.test(obj.category);
      // Plus de place sur son mur : il se tourne vers un autre, plutôt que d'aller au milieu, ses chevets à ses pieds.
      const dUnBloc = auLit ? [0, Math.PI, Math.PI / 2, -Math.PI / 2].slice(0, auMur ? 4 : 1).reduce<string[] | null>((mis, tour) => mis ?? tousEnsemble(tour), null) : null;
      if (dUnBloc) return dUnBloc[0];
      const nue = copierNu(id, vu);
      const q = nue && get().objects.find((o) => o.id === nue);
      if (!q) return null;
      const garnir = () => {
        const { poses, sans } = copierLesCompagnons(obj, q, siens.filter((o) => bains.has(o.id)), get().objects, lieu, (o) => double(o));
        if (poses.length > 0) set({ objects: [...get().objects, ...poses], dirty: true });
        for (const o of siens.filter((x) => !bains.has(x.id))) {
          const la = suivreSonBain(o, obj, q);
          const voulues = o.modele === 'credence' ? [credenceQuiManque(la, st.objects)] : [la, enFace(la, q)];
          // Une crédence court déjà derrière la copie : il ne lui manque rien.
          if (voulues[0] === null) continue;
          const place = voulues.find((c) => c && tient({ ...c, id: '' }, get().objects));
          if (place) ajouterLaCopie(o, double(place), duMemeEtage(st, o), leSol);
          else sans.push(o);
        }
        return sans;
      };
      const sans = garnir();
      if (sans.length > 0 && !auLit) {
        // À côté, l'un d'eux n'a pas la place : plus loin, ils l'ont peut-être tous.
        const partiel = get().objects;
        set({ objects: st.objects });
        const ailleurs = tousEnsemble();
        if (ailleurs) return ailleurs[0];
        set({ objects: partiel });
      }
      restes.push(...sans);
      return q.id;
    } finally {
      suiteDuGeste = avant;
    }
  };

  /**
   * PLUS DE PLACE DANS SA PIÈCE : la plus proche où il tient à sa taille, habillé
   * pareil. Un meuble relevé, sans modèle, n'est pas au catalogue : il ne part pas.
   */
  const copierAilleurs = (id: string): string | null => {
    const st = get();
    const o = st.objects.find((x) => x.id === id);
    const i = o && catalogItem(o.modele ?? '');
    if (!o || !i || essaiABlanc || seraPosee(st, o)) return null;
    const ici = { x: o.transform[12], z: o.transform[14] };
    const jeu = jeuDuNiveau(st, niveauDe(st.rooms.find((r) => r.id === o.roomId)) ?? st.niveauCourant);
    const loin = (p: RoomPart) => Math.hypot(p.labelAt.x - ici.x, p.labelAt.z - ici.z);
    const article = { ...i, w: o.width, d: o.depth, h: o.height };
    for (const part of roomParts(jeu.walls, jeu.rooms).filter((p) => p.surface && p.roomId !== roomOf(o) && !pointInPolygon(ici, p.surface.pts)).sort((a, b) => loin(a) - loin(b))) {
      const nom = st.rooms.find((r) => r.id === part.roomId)?.name ?? '';
      // Un lit ne part pas dans la salle d'eau, ni un lavabo au séjour.
      const [f, g] = [familleDuMeuble(o), familleDeLaPiece(nom)];
      if (f !== g && /eau|Balcon|Cuisine/.test(`${f} ${g}`)) continue;
      const essai = simuler((s) => void s.addObject(article, part.labelAt.x, part.labelAt.z, true))?.objects.find((x) => !st.objects.some((q) => q.id === x.id));
      if (!essai || essai.modele !== o.modele || Math.abs(essai.width - o.width) > 0.005 || roomOf(essai) !== part.roomId) continue;
      const neuf = get().addObject(article, part.labelAt.x, part.labelAt.z, true);
      if (!neuf) continue;
      set({ objects: get().objects.map((x) => (x.id === neuf ? { ...o, id: neuf, transform: x.transform, roomId: x.roomId } : x)), dirty: true });
      direLaCopieAilleurs(nom);
      return neuf;
    }
    return null;
  };

  /** LA COPIE D'UN MEUBLE, et ce qu'il porte. Null : la pièce n'a pas de place pour elle. */
  const copierNu = (id: string, vu: (o: ObjectData) => boolean = () => true): string | null => {
    const st = get();
    const obj = st.objects.find((o) => o.id === id);
    if (!obj || !sontFinis(obj.transform[12], obj.transform[14])) return null;
    const [leSol, etage] = [solSous(st, obj), duMemeEtage(st, obj)];
    const copie = double(obj);
    // LA CLÉ DU RANGEMENT QUI SUIT : la copie, ce qu'elle porte et son rangement
    // ne font qu'UN geste, et « Annuler » les défait d'un seul appui.
    const cle = `copieMeuble:${copie.id}`;
    /*
      LA COPIE D'UN OBJET POSÉ va au meuble libre qui l'attend, sinon à côté de
      lui, sur le même meuble ou par terre (voir `copieDUnObjetPose`).
    */
    if (seraPosee(st, obj)) {
      const la = copieDUnObjetPose(obj, copie, etage.filter((o) => roomOf(o) === roomOf(obj)), leSol, tientParTerre(st), vu);
      if (!la) return null;
      pushHistory(cle);
      ajouterLaCopie(obj, la, etage, leSol);
      return copie.id;
    }
    const jeu = jeuDuNiveau(st, niveauDe(st.rooms.find((r) => r.id === obj.roomId)) ?? st.niveauCourant);
    const part = roomParts(jeu.walls, jeu.rooms).find((p) => p.roomId === roomOf(obj));
    const contour = part?.surface?.pts;
    const charge = toutCeQuIlPorte(obj, etage, leSol);
    const yaw = Math.atan2(obj.transform[2], obj.transform[0]);
    const ax = { x: Math.cos(yaw), z: Math.sin(yaw) };
    const az = { x: -Math.sin(yaw), z: Math.cos(yaw) };
    const ici = { x: obj.transform[12], z: obj.transform[14] };
    /** Ce que le meuble et ce qu'il porte prennent, d'un bout à l'autre, dans ce sens. */
    const envergure = (d: Pt) => {
      const bouts = [obj, ...charge].flatMap((o) => coinsDuMeuble(o).map((p) => p.x * d.x + p.z * d.z));
      return Math.max(...bouts) - Math.min(...bouts);
    };
    /*
      CE QUI TIENT AU MUR SE COPIE AU MUR : sa place prise à droite et à gauche,
      la copie d'une étagère se posait devant elle, en l'air au milieu de la
      pièce. Elle glisse le long, ou change de mur ; et la lampe qu'elle porte
      doit passer aussi.
    */
    if (part && contour && tientAuMur(st, obj)) {
      const dessus = (o: ObjectData) => o.transform[13] + o.height / 2;
      const boite = { width: obj.width, depth: obj.depth, y0: obj.transform[13] - obj.height / 2, y1: Math.max(...[obj, ...charge].map(dessus)) };
      const voisins = etage
        .filter((o) => roomOf(o) === roomOf(obj))
        .map((o) => ({
          cx: o.transform[12], cz: o.transform[14], width: o.width, depth: o.depth, yaw: Math.atan2(o.transform[2], o.transform[0]),
          y0: o.transform[13] - o.height / 2, y1: dessus(o),
        }));
      const places = [1, -1]
        .map((sens) => placeLibreAuMur(
          { x: ici.x + ax.x * sens * (obj.width + 0.1), z: ici.z + ax.z * sens * (obj.width + 0.1) },
          boite, part.walls, jeu.walls, contour, voisins, /^(rideaux|voilage|store)/.test(obj.modele ?? '') ? [] : jeu.openings,
        ))
        .filter((p): p is { centre: Pt; yaw: number } => !!p)
        .map((p) => ({ ...meubleTourne(copie, p.yaw)!, transform: meubleTourne(copie, p.yaw)!.transform.map((v, i) => (i === 12 ? p.centre.x : i === 14 ? p.centre.z : v)) }))
        .sort((a, b) => Number(vu(b)) - Number(vu(a)) || loinDe(a, ici) - loinDe(b, ici));
      if (places.length === 0) return null;
      pushHistory(cle);
      ajouterLaCopie(obj, places[0], etage, leSol);
      return copie.id;
    }
    /*
      À CÔTÉ, PAS PAR-DESSUS — et du côté où il y a la place. On essaie
      à droite, à gauche, devant, derrière, à dix centimètres de jour ;
      la première place qui reste dans la pièce l'emporte. Le rangement
      (`rangerMeuble`) fait ensuite ce qu'il fait au lâcher : le mur
      arrête, les voisins ne se traversent pas.
    */
    // Une télé plus large que son meuble dépasse : deux côte à côte ne se touchent pas.
    const [large, profond] = [Math.max(obj.width + 0.1, envergure(ax) + 0.02), Math.max(obj.depth + 0.1, envergure(az) + 0.02)];
    const pas = [
      { d: ax, l: large },
      { d: { x: -ax.x, z: -ax.z }, l: large },
      { d: az, l: profond },
      { d: { x: -az.x, z: -az.z }, l: profond },
    ].map(({ d, l }) => ({ x: ici.x + d.x * l, z: ici.z + d.z * l }));
    /*
      … ET OÙ LA PLACE EST LIBRE — agent testeur MEUBLES : la copie d'un
      meuble haut de cuisine tombait sur le frigo voisin, et le rangement
      la repoussait au milieu de la pièce, en l'air. On préfère le côté où
      elle ne heurte rien à sa hauteur ; à défaut, le premier qui reste
      dans la pièce.
    */
    const dansLaPiece = (p: Pt) => (contour ? pointInPolygon(p, contour) : true);
    const la = (o: ObjectData, p: Pt) => decale(o, p.x - ici.x, p.z - ici.z);
    const libre = (p: Pt) => ![obj, ...charge].some((o) => st.objects.some((x) => x.id !== obj.id && seGenent(la(o, p), x)));
    // Une table se copie avec ses chaises, s'il y a la place pour toutes ; sinon seule, comme avant.
    const tablee = contour ? tableeDe(obj, st.objects) : null;
    if (tablee && contour) {
      const placer = (vus: boolean) =>
        placeDeLaCopie(tablee, jeu.walls, facesDesMurs(jeu.walls), contour, st.objects, (c) => !vus || c.every(vu));
      const [table, ...chaises] = placer(true) ?? placer(false) ?? [];
      if (table) {
        pushHistory(cle);
        ajouterLaCopie(obj, { ...copie, transform: table.transform }, etage, leSol);
        set({ objects: [...get().objects, ...chaises.map((o) => double(o))] });
        return copie.id;
      }
    }
    if (tablee) restes.push(...tablee.chaises);
    const aCote = pas.find((p) => dansLaPiece(p) && libre(p) && vu(la(obj, p))) ?? pas.find((p) => dansLaPiece(p) && libre(p));
    pushHistory(cle);
    /** Ce que le rangement a rendu : ni dans un mur, ni sur un autre meuble. */
    const sol = solDesMurs(jeu.walls);
    const salle = part ? pieceAMeubler(jeu, part, st.objects.filter((o) => roomOf(o) === roomOf(obj)), sol) : null;
    const tient = (o: ObjectData) =>
      salle
        ? roomOf(o) === roomOf(obj) && !neTientPas(salle, meublePose(o, sol))
        : !st.objects.some((x) => seGenent(o, x) && (x.id === obj.id || !seGenent(obj, x)));
    const essayer = (cible: Pt) => {
      set({ objects: [...st.objects, la(copie, cible)], dirty: true });
      get().rangerMeuble(copie.id, cible.x, cible.z, cle);
      return get().objects.find((o) => o.id === copie.id)!;
    };
    let rangee = aCote ? essayer(aCote) : null;
    if (!rangee || !tient(rangee)) {
      // Rien de libre tout contre : la place la plus proche dans la pièce, dans ce sens ou dans l'autre.
      set({ objects: st.objects });
      const ailleurs = copierLeBloc([obj], vu);
      if (ailleurs) return ailleurs[0];
      const o = meublePose(obj, sol);
      const reste =
        salle && charge.length === 0
          ? placeQuiReste(salle, { ...o, cle: o.cle ?? '', height: obj.height, base: o.bas }, ici, yaw, { adosse: sAdosse(obj.modele) })
          : null;
      // Pièce pleine : pas de copie, et l'écran le dit ; elle se posait par-dessus un autre.
      // Ni là où l'app ne voit pas de pièce : le quatrième fauteuil y tombait sur le premier.
      if (!reste) return null;
      rangee = auPoint(copie, reste);
      set({ objects: [...st.objects, rangee], dirty: true });
    }
    if (charge.length > 0) ajouterLaCopie(obj, rangee, etage, leSol);
    return copie.id;
  };

  /** CE QUI EST ROND LE RESTE : sa hauteur suit sa largeur, autour de son milieu, entre le sol et le plafond de sa pièce. */
  const enRond = (o: ObjectData): ObjectData => {
    if (!bornesDeLargeur(o.modele)?.rond) return o;
    const st = get();
    const jeu = jeuDuNiveau(st, niveauDe(st.rooms.find((r) => r.id === o.roomId)) ?? st.niveauCourant);
    const part = roomParts(jeu.walls, jeu.rooms).find((p) => p.roomId === o.roomId);
    const plafond = (part && hauteurDeLaPiece(part)) || Infinity;
    const [cote, sol] = [Math.min(o.width, plafond), solDesMurs(st.walls)];
    const t = [...o.transform];
    t[13] = Math.max(sol + cote / 2, Math.min(t[13], sol + plafond - cote / 2));
    return { ...o, width: cote, height: cote, ...(o.baseWidth ? { baseWidth: cote } : {}), transform: t };
  };

  /** Un geste discret qui, au bout du compte, n'a rien changé : ni point de reprise, ni « à enregistrer ». */
  let gestesEmboites = 0;
  const sansTraceSiRien =
    <A extends unknown[], R = void>(geste: (...args: A) => R) =>
    (...args: A): R => {
      const poses = pointsPoses;
      const fondus = pointsFondus;
      const { dirty } = get();
      gestesEmboites++;
      let rendu: R;
      try {
        rendu = geste(...args);
      } finally {
        gestesEmboites--;
      }
      // Un geste appelé PAR un autre ne juge rien : celui du dehors n'a pas fini, son point servirait encore.
      if (essaiABlanc || gestesEmboites > 0) return rendu;
      /*
        IL NE JETTE QUE CE QU'IL A ÉCRIT — juge de la stabilité : « Répartir »
        pose un point, puis range chaque meuble ; le premier ne bougeait pas,
        et le point du geste ENTIER partait. « Annuler » défaisait alors aussi
        le geste d'avant.
      */
      const siens = pointsPoses - poses;
      // Fondu dans le geste d'avant (quatre « Pivoter » de suite), il a pu le ramener à son départ.
      const fondu = siens === 0;
      if (fondu && pointsFondus === fondus) return rendu;
      const jete = jeterLesPointsVides(Math.max(1, siens));
      if (jete) {
        lastKey = '';
        /*
          RIEN NE BOUGE, PAS MÊME DE SEIZE MICRONS — juge de la fonction : un coin tiré
          que l'équerre ramène retombait sur l'angle droit exact. Trop peu pour se voir,
          donc pour s'annuler ; mais le plan avait changé sans aucun « Annuler » à lui.
        */
        const { walls, openings, objects, rooms, fixtures, ceiling } = jete;
        rendreLEtat({ walls, openings, objects, rooms, fixtures, ceiling, dirty: fondu ? salePourDeBon(get()) : dirty, canUndo: history.length > 0 });
      }
      return rendu;
    };

  /**
   * UNE ENTRÉE DE BIBLIOTHÈQUE DE PLUS — le palier gratuit décide, et paie.
   *
   * Relevé du patron : « vérifie que pour un utilisateur pas abonné, il ne
   * peut scanner qu'un seul plan ». Deux gestes créaient une entrée sans
   * jamais consulter la règle NI la débiter : « Dupliquer » dans la
   * bibliothèque, et « Enregistrer une copie » dans le bandeau du plan. Un
   * plan dupliqué dix fois faisait dix plans, et le compteur en voyait
   * toujours un.
   *
   * Une copie EST un plan : elle se chiffre à part, elle s'exporte à part,
   * elle vit sa vie. Elle se compte donc comme un plan.
   */
  const placePourUnPlanDePlus = (): boolean => {
    const compte = useAccountStore.getState();
    if (!compte.peutCreerPlan()) return false;
    compte.noterPlanCree();
    return true;
  };

  /*
    CE PLAN A-T-IL DÉJÀ ÉTÉ COMPTÉ ?

    Le palier gratuit se consomme quand une entrée de bibliothèque naît. Or
    on peut supprimer cette entrée et garder le plan sous les yeux — c'est
    voulu, « on ne retire pas la 3D des mains de qui la regarde ». Le
    ré-enregistrer créait alors une SECONDE entrée, et débitait une seconde
    fois : un relevé payé deux fois.

    La règle du projet dit que supprimer ne REND pas le quota ; elle ne dit
    pas qu'il peut se prendre deux fois pour le même travail. La marque
    suit donc le plan à l'écran, et ne se lève qu'en repartant d'un plan
    neuf (`reset`, qui est le passage obligé de tout nouveau relevé).
  */
  let dejaCompte = false;
  /** La dernière reprise du compte a laissé un plan en route (réseau coupé). */
  let repriseARefaire = false;
  /*
    LA PLACE CHOISIE AVANT DE TOURNER — agent testeur MEUBLES : chaque quart
    de tour se range (`rotateObject`), et chaque rangement repartait de la
    place laissée par le précédent. Quatre quarts de tour ramenaient un
    canapé à 64 cm de là où on l'avait mis, une armoire à 21 cm de son mur.
    Tant qu'on ne fait que tourner, chaque quart se range depuis la place
    d'avant le premier : quatre quarts reviennent où l'on était.
  */
  const ancresDeRotation = new Map<string, { depart: Pt; apres: Pt; tablee: Tablee | null; posees: ObjectData[] }>();

  /*
    L'AVENIR : CE QU'UNE ANNULATION A RETIRÉ.

    L'application savait revenir en arrière, jamais repartir en avant. Sur
    un chantier, on annule d'un geste de trop — le doigt appuie deux fois,
    ou l'on se ravise — et le travail était perdu pour de bon : le seul
    chemin pour le retrouver était de le refaire à la main. C'est encore une
    perte de travail, et la plus vicieuse : elle vient d'un bouton dont le
    rôle est précisément de rattraper les erreurs.

    Un geste NEUF vide cette pile : on ne refait pas ce qui n'a plus de sens
    dans un plan qui a changé de branche. C'est la règle de tous les
    éditeurs, et l'inverse produirait des états impossibles.
  */
  const avenir: Snapshot[] = [];
  tenirDesPassages(() => [...history, ...avenir].map((p) => p.jeton));

  /**
   * LE NOM QUE L'APP A DONNÉ SUIT LES PIÈCES — quatre pièces font un « T4 » ;
   * la salle de bains et l'entrée nommées, c'est un T2, et le plan restait
   * « T4 ». Seul bouge le nom que l'app aurait donné à CES pièces, à la date
   * du plan : tout autre a été choisi. À appeler après `pushHistory`, pour que
   * « Annuler » le rende (voir `Snapshot.renomme`).
   */
  const nomQuiSuit = (apres: RoomEntry[]): { scanName?: string } => {
    const st = get();
    const creeLe = st.saves.find((x) => x.id === st.currentSaveId)?.createdAt;
    if (creeLe === undefined || nomEnClair(st.scanName) !== defaultName(new Date(creeLe), st.rooms)) return {};
    const scanName = defaultName(new Date(creeLe), apres);
    if (scanName === st.scanName) return {};
    // Deux noms d'affilée sur la même pièce ne font qu'un geste : le plan
    // retrouve celui d'avant le premier.
    const geste = history[history.length - 1];
    if (geste && !essaiABlanc) geste.renomme = { avant: geste.renomme?.avant ?? st.scanName, apres: scanName };
    return { scanName };
  };

  /**
   * Repart d'un plan vierge d'historique (nouveau scan, ouverture, revert).
   *
   * `modifie` : le plan qu'on ouvre porte du travail qu'aucun enregistrement
   * n'a — relevé repris, modifications gardées à côté, plan lu. Testeur
   * « robustesse » : le zéro de l'historique passait alors pour l'état
   * enregistré ; un geste, « Annuler », et le plan se disait à l'abri. La
   * sortie effaçait le brouillon, six prises et une note avec. Celui qui
   * ouvre le DIT : lire `dirty` ici prendrait celui du plan qu'on quitte
   * (`reset` vide l'historique avant de le reposer).
   */
  const clearHistory = (modifie: boolean) => {
    history.length = 0;
    /*
      L'AVENIR PART AVEC LE PASSÉ.

      Sans cette ligne, « Refaire » ressortirait des morceaux du relevé
      PRÉCÉDENT dans le plan qu'on vient d'ouvrir : la pile survit au
      changement de dossier, elle, et rien n'irait dire à l'utilisateur d'où
      sortent ces murs.
    */
    avenir.length = 0;
    lastKey = '';
    savedDepth = modifie ? -1 : 0;
    signatureEnregistree = signatureHorsHistoire();
    set({ canUndo: false, canRedo: false });
    // Plus d'« Annuler » possible : les photos retirées en chemin peuvent partir.
    purgerLesPhotosEnSursis();
    trierDeCote();
  };

  /*
    UNE PHOTO RETIRÉE ATTEND QU'ON NE PUISSE PLUS L'ANNULER — agent
    « données » : supprimer un mur effaçait tout de suite le fichier de sa
    photo, et « Annuler » rendait une punaise sans image. Le fichier attend
    que l'historique soit vidé (un autre plan ouvert, un nouveau scan), puis
    part s'il ne sert plus à personne : ni au plan à l'écran, ni à un plan
    enregistré, ni à une retouche, ni au brouillon.
  */
  let photosEnSursis: string[] = [];
  const mettreEnSursis = (chemins: string[]) => {
    photosEnSursis = [...new Set([...photosEnSursis, ...chemins])];
  };
  function purgerLesPhotosEnSursis() {
    if (photosEnSursis.length === 0) return;
    const st = get();
    const de = (ps: unknown) =>
      (Array.isArray(ps) ? ps : []).map((p) => (p as ScanPhoto | undefined)?.path).filter((x): x is string => typeof x === 'string');
    const gardees = new Set([
      ...de(st.photos),
      ...st.saves.flatMap((x) => [...de(x.photos), ...de(x.retouche?.plan?.photos)]),
      ...de(st.brouillon?.photos),
      ...photosDuChoix(st.choixGarde).map((p) => p?.path),
    ]);
    const partis = photosEnSursis.filter((p) => !gardees.has(p));
    photosEnSursis = [];
    deletePhotoFiles(partis);
  }

  /*
    LE DÉCLENCHEUR DE LA MONTÉE.

    Le coffre et le geste `deposerAuCompte` existaient déjà, mais personne
    ne les appelait : le patron pouvait réinstaller l'application et
    retrouver une bibliothèque vide alors qu'il avait un compte. On accroche
    donc le dépôt à l'ENREGISTREMENT — le geste par lequel un relevé devient
    un dossier, et le seul moment où l'électricien considère son travail
    comme acquis.

    Rien n'est attendu : la fonction rend la main tout de suite, et un
    serveur injoignable ne se voit nulle part. Le plan est déjà écrit dans
    le téléphone quand on arrive ici.
  */
  const deposerPlusTard = (id: string) => {
    const enCours = depots.get(id);
    if (enCours) clearTimeout(enCours);
    depots.set(
      id,
      setTimeout(() => {
        depots.delete(id);
        // La sauvegarde en ligne est Pro : sans abonnement, le plan reste
        // dans le téléphone (il y est déjà écrit), et rien ne monte.
        if (!useAccountStore.getState().pro) return;
        // Un plan gardé douze heures n'est pas enregistré : il ne monte pas.
        // Un plan à la corbeille non plus : sa copie en ligne l'attend telle quelle.
        const plan = get().saves.find((x) => x.id === id);
        if (plan?.supprimeLe || plan?.corbeille) return;
        get()
          .deposerAuCompte(id, identiteDuCompte())
          .catch(() => {
            // Un dépôt manqué ne se dit pas : le prochain retour dans l'app
            // le remontera (voir `mettreEnLigneCeQuiManque`), et l'original
            // n'a jamais quitté le téléphone.
          });
      }, DEPOT_DELAI),
    );
  };

  /** Dit au profil si ce plan est en ligne. `null` : il n'avait rien à y envoyer. */
  const noterLEnvoi = (id: string, ok: boolean | null) => {
    const e = get().envoiEnLigne;
    const autres = e.enAttente.filter((x) => x !== id);
    set({
      envoiEnLigne: {
        enAttente: ok === false ? [...autres, id] : autres,
        dernierEnvoi: ok ? Date.now() : e.dernierEnvoi,
      },
    });
  };

  const deposerLePlan = async (id: string, qui: Identite) => {
    const save = get().saves.find((s) => s.id === id);
    // Ce que le compte garde, c'est ce qu'on a ENREGISTRÉ : ni le plan
    // rangé pour douze heures, ni les modifications qui attendent.
    if (!save || save.supprimeLe) return;
    /*
      LA VERSION EN LIGNE A-T-ELLE CHANGÉ SANS NOUS ? — un iPhone restauré d'une
      sauvegarde retrouve un vieux plan ; retouché, il se datait d'aujourd'hui
      et écrasait celui d'hier, fait depuis.
    */
    const liste = await catalogueDesPlans(qui).catch(() => null);
    if (!liste) {
      noterLEnvoi(id, false);
      return;
    }
    const enLigne = liste.find((p) => p.scan === id)?.maj;
    const note = (await lesMontes(qui))[id] ?? (enLigne === undefined ? undefined : departSuppose(save.updatedAt, enLigne));
    if (note && enLigne !== undefined && enLigne !== note.maj && !note.essais?.includes(enLigne)) {
      // Pas retouché ici : il n'y a rien à garder, et rien à envoyer.
      if (save.updatedAt === note.ici) noterLEnvoi(id, null);
      else await garderLesDeux(save, qui);
      return;
    }
    const essais = note?.essais ?? [];
    // Toujours au-dessus de ce que le serveur a pu recevoir : sur une horloge en
    // retard, il répondait « reçu » et gardait l'ancien.
    const maj = Math.max(save.updatedAt, ...[...essais, enLigne ?? -1].map((x) => x + 1));
    await noterMonte(qui, id, { maj: note?.maj ?? 0, ici: note?.ici ?? 0, essais: [...essais.slice(-19), maj] });
    let depose: Awaited<ReturnType<typeof deposerPlan>> = false;
    try {
      depose = await deposerPlan(qui, {
        scan: save.id,
        nom: save.name,
        maj,
        contenu: JSON.stringify({ ...save, retouche: undefined }),
        depart: enLigne ?? 0,
      });
    } catch (e) {
      noterLEnvoi(id, false);
      throw e;
    }
    // Un autre téléphone a écrit entre notre lecture et cet envoi. On oublie cet
    // essai : l'autre a pu tirer la même date, et sa version passerait pour la
    // nôtre. Le prochain retour dans l'app gardera les deux.
    if (depose === 'croise') await noterMonte(qui, id, { maj: note?.maj ?? 0, ici: note?.ici ?? 0, essais });
    /*
      JETÉ PENDANT QU'IL MONTAIT : la demande de retrait a pu arriver au
      serveur avant lui. On la refait, sinon il reviendrait après une
      réinstallation.
    */
    if (!get().saves.some((s) => s.id === id)) {
      await changerLaFile((f) => [
        ...f.filter((e) => !(e.scan === id && e.identifiant === qui.identifiant)),
        { scan: id, identifiant: qui.identifiant, le: Date.now() },
      ]);
    } else {
      noterLEnvoi(id, depose === true);
      // Noté seulement si le plan est aussi sur le disque : sinon, au lancement
      // suivant, l'ancien resté là passerait pour une retouche et l'écraserait.
      if (depose === true && (await apresEcriture())) await noterMonte(qui, id, { maj, ici: save.updatedAt });
    }
    // Le serveur répond : c'est le moment de lui renvoyer les suppressions
    // faites sans réseau (voir `SuppressionEnAttente`).
    if (depose === true) rejouerPour(qui).catch(() => {});
  };

  /** Ni ouvert, ni à reprendre à l'accueil, ni touché depuis qu'on l'a lu : on peut le remplacer. */
  const auRepos = (save: SavedScan): boolean => {
    const st = get();
    const aLEcran = st.currentSaveId === save.id && (st.dirty || !['home', 'library', 'profil'].includes(st.screen));
    const aReprendre = st.brouillon?.saveId === save.id || st.choixGarde?.saveId === save.id;
    return !aLEcran && !aReprendre && st.saves.find((x) => x.id === save.id) === save;
  };

  /**
   * La version du compte, à la place de celle d'ici : le rangement en dossiers et
   * les fichiers des photos sont à ce téléphone, ils ne changent pas.
   */
  const aLaPlaceDe = (ici: SavedScan, lu: SavedScan): SavedScan => {
    const chemins = new Map((ici.photos ?? []).map((p) => [p.id, p.path]));
    const plan = migrateSave(lu);
    return {
      ...plan,
      folderId: ici.folderId,
      photos: plan.photos?.map((p) => ({ ...p, path: chemins.get(p.id) ?? p.path })),
    };
  };

  /**
   * UN AUTRE TÉLÉPHONE A AVANCÉ CE PLAN, ET PERSONNE N'Y A TOUCHÉ ICI : on prend
   * sa version, sans rien dire. Resté en arrière, le plan ferait une copie
   * « Retouches de … » à la première retouche, à chaque passage d'un téléphone à
   * l'autre. Dans le doute, il reste tel quel. Rend faux si le compte n'a pas répondu.
   */
  const suivreLeCompte = async (id: string, qui: Identite): Promise<boolean> => {
    const save = get().saves.find((x) => x.id === id);
    const note = (await lesMontes(qui))[id];
    // Des modifications rangées, pas encore enregistrées, sont des retouches aussi.
    if (!save || save.retouche || save.supprimeLe || save.corbeille || save.updatedAt !== note?.ici || !auRepos(save)) return true;
    let plan: Awaited<ReturnType<typeof reprendrePlan>>;
    try {
      plan = await reprendrePlan(qui, id);
    } catch {
      return false;
    }
    let lu: SavedScan | null = null;
    try {
      lu = plan && (JSON.parse(plan.contenu) as SavedScan);
    } catch {
      // Illisible : le plan d'ici reste.
    }
    // Écrite par une version plus récente de l'app, on ne saurait pas tout en garder.
    if (!plan || !lu || (lu.schema ?? 0) > SCHEMA_PLAN || !planValide(lu as unknown, id) || !auRepos(save)) return true;
    const suivi = aLaPlaceDe(save, lu);
    const saves = get().saves.map((x) => (x === save ? suivi : x));
    set({ saves });
    persistSoon(saves);
    // Le plan d'abord, la note ensuite : l'inverse ferait passer l'ancien pour une retouche.
    if (await apresEcriture()) await noterMonte(qui, id, { maj: plan.maj, ici: suivi.updatedAt });
    return true;
  };

  /**
   * DEUX VERSIONS DU MÊME PLAN : on garde les deux, sans rien demander. Celle du
   * compte reprend sa place ; ce qu'on a retouché ici devient « Retouches de … »,
   * un plan à lui. L'inverse ferait la même chose à l'autre téléphone, et les
   * copies se renverraient la balle.
   *
   * Un plan ouvert, ou à reprendre à l'accueil, ne change pas sous les doigts :
   * rien ne monte, et l'on y revient au prochain retour dans l'app.
   */
  const garderLesDeux = async (save: SavedScan, qui: Identite) => {
    const { id } = save;
    const intact = () => auRepos(save);
    // Tant que rien n'est tranché, rien ne monte : la version du compte reste.
    noterLEnvoi(id, false);
    if (!intact()) return;
    const plan = await reprendrePlan(qui, id).catch(() => null);
    let lu: SavedScan | null = null;
    try {
      lu = plan && (JSON.parse(plan.contenu) as SavedScan);
    } catch {
      // Illisible : la version du compte reste où elle est.
    }
    if (!plan || !lu || !planValide(lu as unknown, id) || !intact()) return;
    const original = aLaPlaceDe(save, lu);
    const contenu = (x: SavedScan) => JSON.stringify({ ...x, updatedAt: 0, schema: 0, retouche: undefined, folderId: undefined });
    if (contenu(original) === contenu(save)) {
      // Le même plan, monté sans que la réponse nous revienne.
      if (await apresEcriture()) await noterMonte(qui, id, { maj: plan.maj, ici: save.updatedAt });
      noterLEnvoi(id, true);
      return;
    }
    const copie: SavedScan = {
      ...save,
      id: marqueNeuve(),
      name: nomDeCopie(save.name, get().saves.map((x) => x.name), NOM_PLAN_MAX, 'Retouches'),
      // Un numéro de devis envoyé n'appartient qu'à un seul plan.
      devis: lu.devis?.numero === save.devis?.numero ? sansNumero(save.devis) : save.devis,
    };
    const ecrire = (saves: SavedScan[]) => {
      set({ saves });
      persistSoon(saves);
    };
    ecrire([copie, ...get().saves]);
    // La copie sur le disque d'abord : l'app peut se fermer entre les deux.
    if (!(await apresEcriture()) || !intact()) {
      ecrire(get().saves.filter((x) => x.id !== copie.id));
      return;
    }
    ecrire(get().saves.map((x) => (x.id === id ? original : x)));
    // Ce que l'éditeur a encore en main, c'est la retouche.
    if (get().currentSaveId === id) set({ currentSaveId: copie.id, scanName: copie.name });
    usePannes.getState().suivreLePlan(id, copie.id);
    // Le plan d'abord, la note ensuite : l'inverse ferait monter l'ancien par-dessus.
    if (await apresEcriture()) await noterMonte(qui, id, { maj: plan.maj, ici: original.updatedAt });
    noterLEnvoi(id, null);
    deposerPlusTard(copie.id);
    astuce('Une version plus récente était en ligne. Vos retouches sont à côté.', { icone: 'save', partout: true });
  };

  /** Ce que le plan à l'écran contient — tel qu'une entrée le garderait. */
  const contenuCourant = (): ContenuDuPlan => {
    const st = get();
    return {
      name: st.scanName,
      client: st.client || undefined,
      address: st.address || undefined,
      rooms: st.rooms,
      walls: st.walls,
      openings: st.openings,
      objects: st.objects,
      fixtures: st.fixtures,
      photos: st.photos,
      ceiling: st.ceiling,
      notes: st.notes,
      mesures: st.mesures,
      north: st.north ?? undefined,
      modelPath: st.modelPath,
      // Le chiffrage d'hier suit le plan : voir `DevisEnregistre`.
      devis: st.devis ?? undefined,
      /*
        LE TABLEAU EXISTANT S'ENREGISTRE AVEC LE PLAN — revue « Agathe » :
        « Enregistrer » sur un plan déjà en bibliothèque (c'est le cas de
        tout plan scanné) écrivait tout SAUF lui. L'écran disait « Dernière
        MAJ », le brouillon s'effaçait, et le relevé des départs — ce quart
        d'heure devant le tableau — manquait à la réouverture.
      */
      existant: st.existant ?? undefined,
      reperes: st.reperes ?? undefined,
      cleDuReleve: st.cleDuReleve ?? undefined,
    };
  };

  /** Recopie le scan courant dans son entrée de bibliothèque et persiste. */
  const syncCurrent = () => {
    const st = get();
    if (!st.currentSaveId) return;
    const contenu = contenuCourant();
    const saves = st.saves.map((s) =>
      s.id === st.currentSaveId
        ? {
            ...s,
            ...contenu,
            /*
              ENREGISTRER, C'EST GARDER POUR DE BON : le plan rangé pour
              douze heures ne s'efface plus, et les modifications qui
              attendaient sont celles qu'on vient d'écrire.
            */
            supprimeLe: undefined,
            retouche: undefined,
            // Et un plan qu'on enregistre n'est plus à la corbeille
            // (relevé « bug-données ») : il se cachait, enregistré.
            corbeille: undefined,
            updatedAt: Date.now(),
          }
        : s,
    );
    set({ saves });
    persistSoon(saves);
    deposerPlusTard(st.currentSaveId);
  };

  /**
   * LA REDÉTECTION D'UN NIVEAU — et d'un seul.
   *
   * Revue « Inès », vérifiée sur le vrai magasin : la redétection nettoyait
   * et cherchait les pièces sur les murs de TOUS les niveaux mélangés, puis
   * renumérotait `room-1…` sans niveau. Avec trois niveaux, il ne restait
   * qu'une pièce, au rez-de-chaussée ; l'étage et la cave perdaient leurs
   * pièces, leurs surfaces et leurs meubles. Et ce sont précisément les
   * gestes de correction — « Redétecter », « Redresser », « Scinder ».
   *
   * On prend la tranche du niveau (le filtre du plan : murs et pièces à leur
   * niveau, le reste suit son support), on la refait, et on la remet à sa
   * place. Les identifiants d'étage portent leur niveau (`room-1-2`), comme
   * ceux d'un étage scanné.
   */
  const recomposerUnNiveau = (n: number, historique: boolean, declarerEn?: Pt): boolean => {
    const st = get();
    const jeu = jeuDuNiveau(st, n);
    const olds = roomParts(jeu.walls, jeu.rooms);
    // Les recoins déclarés restent des pièces : un point dans chacun.
    const declarees = olds
      .filter((p) => jeu.rooms.find((r) => r.id === p.roomId)?.declaree)
      .map((p) => p.labelAt);
    if (declarerEn) declarees.push(declarerEn);
    // Le graphe a pu changer (cloison ajoutée, coin déplacé) : on le
    // renettoie avant d'y rechercher les faces.
    const walls = sansEclats(mergeColinear(splitAtJunctions(weldCorners(jeu.walls))), []).walls.map(
      (w) => (n === NIVEAU_RDC || w.niveau === n ? w : { ...w, niveau: n }),
    );
    // Les menuiseries départagent une petite PIÈCE d'une gaine technique :
    // ce qui s'ouvre est une pièce, si petit soit-il. La cloison de deux
    // pièces fusionnées ne sépare plus rien (voir `nonSeparateur`).
    const shapes = detectRooms(walls.filter((w) => !w.nonSeparateur), undefined, jeu.openings, declarees);
    if (shapes.length === 0) return false;
    /*
      LA GARDE PASSE AVANT LE POINT DE REPRISE.

      `pushHistory` veut dire « retiens l'état d'avant ». Appelé puis suivi
      d'un renoncement, il laisse dans l'historique un point qui ne
      correspond à AUCUN changement — et au doigt, cela donne : on touche
      « Annuler », il ne se passe rien, on touche une seconde fois, et là
      ça revient en arrière.

      C'est l'un des rares défauts qu'on ne signale jamais, parce qu'on
      croit avoir mal appuyé. Voir `annulerunefois`.

      Un geste qui a déjà le sien (le mur qui referme une pièce) n'en
      ajoute pas : un appui sur « Annuler » défait le tout.
    */
    if (historique) pushHistory('redetect');
    const liens = shapes.map((s) =>
      olds.find((p) => pointInPolygon(p.labelAt, s.outline)),
    );
    /*
      UNE PIÈCE GARDE SON IDENTIFIANT. Renumérotées par leur rang, les pièces
      échangeaient ce qui les désigne par lui : la Chambre isolée en 3D
      devenait le Salon. Seule une pièce neuve prend un numéro, jamais déjà
      porté.
    */
    const ids: string[] = [];
    const portes = new Set(st.rooms.map((r) => r.id));
    liens.forEach((l, i) => {
      // À l'étage, seulement un numéro qui porte le niveau.
      if (l && !ids.includes(l.roomId) && (n === NIVEAU_RDC || l.roomId.startsWith(`room-${n}-`))) {
        ids[i] = l.roomId;
        // Un plan sans pièce déclarée en a une implicite (`room-1`), absente de
        // `st.rooms` : le tour tracé par-dessus une cloison donnait ce numéro
        // à ses deux moitiés, et retirer l'une retirait l'autre.
        portes.add(l.roomId);
      } else {
        let k = 1;
        const nom = () => (n === NIVEAU_RDC ? `room-${k}` : `room-${n}-${k}`);
        while (portes.has(nom())) k++;
        ids[i] = nom();
        portes.add(ids[i]);
      }
    });
    const idPiece = (i: number) => ids[i];
    // La porte sait dans quelle pièce elle s'ouvre par ce numéro : perdu, son
    // battant se retournait (« Murs droits » sur un plan déjà d'équerre).
    const renommees = new Map(liens.flatMap((l, i) => (l && l.roomId !== ids[i] && !ids.includes(l.roomId) ? [[l.roomId, ids[i]] as const] : [])));
    /*
      UNE PIÈCE RESTÉE OUVERTE (un mur retiré) N'A PAS DE CONTOUR À RETROUVER :
      fermer une cloison ailleurs l'effaçait, avec son nom et sa peinture, et
      donnait ses meubles aux voisines. Elle reste, sauf si une pièce neuve
      reprend deux de ses murs : c'est elle, refermée.
    */
    const ouvertes: RoomEntry[] = olds
      .filter((p) => !p.surface?.exact && !liens.includes(p))
      .flatMap((p) => {
        const r = jeu.rooms.find((x) => x.id === p.roomId);
        const siens = walls
          .filter((w) => {
            const m = { x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 };
            return p.walls.some((v) => v.id === w.id || pointOnSeg(m, v.a, v.b).dist < 0.05);
          })
          .map((w) => w.id);
        const reprise = shapes.some((s, i) => !liens[i] && s.wallIds.filter((id) => siens.includes(id)).length >= 2);
        return r?.wallIds && siens.length >= 2 && !reprise ? [{ ...r, wallIds: siens }] : [];
      });
    /** La pièce d'un point : celle qui le contient, sinon l'ouverte où il était, sinon la plus proche. */
    const pieceEn = (q: Pt, avant?: string) =>
      ouvertes.some((r) => r.id === avant) && !contours.some((o) => pointInPolygon(q, o))
        ? avant!
        : idPiece(roomIndexAt(q, contours));
    /**
     * Le graphe vient d'être recousu : un mur coupé en deux ne garde son
     * identifiant que sur le premier morceau, un mur fusionné que celui
     * du plus long. Tout ce qui s'accroche à un mur doit donc être
     * reporté sur le nouveau jeu, par sa POSITION — sans quoi une prise
     * de la seconde moitié d'un mur se dessine hors du mur, et une prise
     * de mur fusionné disparaît de l'écran, des comptages et du métré.
     */
    const fixtures = reprojectFixtures(jeu.walls, walls, jeu.fixtures);
    const photos = reprojectAnchors(jeu.walls, walls, jeu.photos);
    const contours = shapes.map((s) => s.outline);
    const objects = jeu.objects.map((o) => ({
      ...o,
      roomId: pieceEn({ x: o.transform[12], z: o.transform[14] }, o.roomId),
    }));
    const categoriesDe = (i: number) =>
      objects.filter((o) => o.roomId === idPiece(i) && voteDansLaPiece(o, shapes[i].outline)).map((o) => o.category);
    const kinds = shapes.map((_, i) => deduceRoomKind(categoriesDe(i)));
    const ouvertures = lesPortesDeGarage(jeu.openings, nommerLesGarages(kinds, contours, categoriesDe, jeu.openings, walls));
    const auto = nameRooms(kinds, shapes.map((s) => s.outline));
    // Les noms donnés à la main survivent : on rattache chaque nouvelle
    // pièce à l'ancienne dont le point de cartouche tombe dedans.
    /*
      QUELLE ANCIENNE PIÈCE DEVIENT QUELLE NOUVELLE : le lien sert deux
      fois — garder les noms donnés à la main, et REPOSER le plafond. La
      soudure des coins (`weldCorners`) vient peut-être de tirer un pan de
      mur de plusieurs centimètres pour refermer un interstice : la pièce
      s'est recalée, ses spots doivent se recaler du même coup.
    */
    // Le lien (`liens`) est tiré plus haut.
    /*
      LA DÉCO SURVIT AU RECALCUL — revue « Yasmine » : « Redétecter » et
      « Redresser » ne reportaient que le nom et le type. Peinture Lin, sol
      Chêne, mur d'accent terracotta : tout repartait au blanc, et seul un
      « Annuler » remarqué à temps le rendait. Un mur d'accent se retrouve
      par son identifiant, ou à défaut par sa place (le graphe recousu a pu
      le renommer).
    */
    const rooms: RoomEntry[] = shapes.map((s, i) => {
      const previous = liens[i];
      const kept = previous
        ? jeu.rooms.find((r) => r.id === previous.roomId)
        : undefined;
      const declaree =
        kept?.declaree || declarees.some((p) => pointInPolygon(p, s.outline));
      const accents = kept?.accents ? accentsRepris(kept.accents, s.wallIds, jeu.walls, walls) : undefined;
      // Le relevé du plafond ne vaut que pour la même pièce, pas pour ses moitiés.
      const seule = !!previous && liens.filter((x) => x === previous).length === 1;
      return {
        id: idPiece(i),
        name: kept?.name || auto[i],
        wallIds: s.wallIds,
        // Le type relevé par RoomPlan au scan survit au recalcul : les
        // meubles seuls en savent moins que lui.
        kind: kept?.kind ?? kinds[i] ?? undefined,
        // Son sol, pas celui de la première pièce de la liste.
        floor: kept?.floor ?? null,
        ...(n === NIVEAU_RDC ? {} : { niveau: n }),
        ...(declaree ? { declaree: true } : {}),
        ...(kept?.peinture ? { peinture: kept.peinture } : {}),
        ...(kept?.hauteur ? { hauteur: kept.hauteur } : {}),
        ...(kept?.plafondChoisi ? { plafondChoisi: kept.plafondChoisi } : {}),
        ...(kept?.sol ? { sol: kept.sol } : {}),
        ...(kept?.solTeinte ? { solTeinte: kept.solTeinte } : {}),
        ...(kept?.ambiance ? { ambiance: kept.ambiance } : {}),
        ...(accents ? { accents } : {}),
        ...(seule && kept?.releve ? { releve: kept.releve } : {}),
      };
    });
    rooms.push(...ouvertes);
    // Deux pièces peuvent hériter du même nom : on renumérote les doublons.
    sansNomEnDouble(rooms);
    /*
      LE PLAFOND SUIT LA RENUMÉROTATION. Les pièces reçoivent de
      nouveaux identifiants : un point lumineux qui garderait l'ancien
      deviendrait orphelin — la pièce ressortait « sans point lumineux »
      avec un DCL au plafond, et « Poser le DCL » en posait un deuxième.
      Chaque point se rattache à la pièce qui contient son ancrage.
    */
    const ceiling = jeu.ceiling.map((cl) => {
      /*
        LE POINT SE REPOSE D'ABORD, PUIS SE RATTACHE. Sa pièce d'avant se
        retrouve par son identifiant, ou à défaut par le polygone qui le
        contient (les identifiants d'avant la détection) ; sa pièce
        d'après est celle que le lien désigne. Entre les deux boîtes, il
        garde sa position relative — le centre reste le centre.
      */
      const vieille =
        olds.find((r) => r.roomId === cl.roomId) ??
        olds.find((r) => r.surface && pointInPolygon(cl.at, r.surface.pts));
      const j = vieille ? liens.findIndex((l) => l === vieille) : -1;
      const at =
        vieille?.surface && j >= 0
          ? recadrerAuCadre(cl.at, vieille.surface.pts, shapes[j].outline)
          : cl.at;
      // Le tracé d'un ruban suit le même recadrage que son ancre.
      const deplace = vieille?.surface && j >= 0
        ? avecSaTrace(cl, (p) => recadrerAuCadre(p, vieille!.surface!.pts, shapes[j].outline))
        : cl;
      return { ...deplace, at, roomId: pieceEn(at, cl.roomId) };
    });
    /*
      LES MENUISERIES SUIVENT LE GRAPHE RECOUSU : la soudure des coins tire un
      mur, la fusion redresse deux tronçons, et la porte restait où le mur
      n'est plus — l'appareillage et les photos, eux, suivaient déjà.
    */
    const auMur = ouverturesAuMur(jeu.walls, walls, jeu.openings, ouvertures);
    const portesSuivies = renommees.size
      ? auMur.map((o) => (o.roomId && renommees.has(o.roomId) ? { ...o, roomId: renommees.get(o.roomId) } : o))
      : auMur;
    set({
      walls: remplacer(st.walls, jeu.walls, walls),
      ...(portesSuivies !== jeu.openings ? { openings: remplacer(st.openings, jeu.openings, portesSuivies) } : {}),
      rooms: remplacer(st.rooms, jeu.rooms, rooms),
      objects: remplacer(st.objects, jeu.objects, objects),
      fixtures: remplacer(st.fixtures, jeu.fixtures, fixtures),
      photos: remplacer(st.photos, jeu.photos, photos),
      ceiling: remplacer(st.ceiling, jeu.ceiling, ceiling),
      dirty: true,
    });
    return true;
  };

  /** Retient ce que ce passage vient de rendre : tout écart, ensuite, est une retouche (voir `geometry/retouches`). */
  const noterLeRendu = (r: ScanResult, bruts: Bruts = sansBruts(), livre: ScanResult = r) => {
    const { passagesNatifs: pn } = get();
    if (!pn) return;
    // Ce qui attend à côté n'en est pas : ce n'est pas de là que repart le scan suivant.
    const { walls, openings, objects } = sansLAttente(get(), marquesDe(pn)).ici;
    const coffres = coffresRendus(objects, pn, pn.rendu?.coffres);
    set({
      passagesNatifs: {
        ...pn,
        ...(r.trajet ? { trajet: r.trajet.length } : {}),
        meubles: meublesLivres(livre, r),
        rendu: {
          dx: pn.dx,
          dz: pn.dz,
          angle: pn.angle,
          walls: walls.filter((w) => niveauDe(w) === pn.niveau).map((w) => ({ ...w, ...bruts.walls.get(w.id) })),
          // Ce qu'on a posé à la main n'est pas au relevé : il reste, quoi qu'il arrive.
          openings: sousLesRetouches(openings.filter((o) => niveauDe(o) === pn.niveau && duReleve(o.id)), bruts.openings),
          objects: sousLesRetouches(objects.filter((o) => duReleve(o.id)), bruts.objects),
          ...(coffres.length > 0 ? { coffres } : {}),
        },
      },
    });
  };

  /**
   * LE DERNIER SCAN, À CÔTÉ, ET LES SUIVANTS QUI CONTINUENT. Il reste dans
   * l'iPhone, qui le relivrera : on retient lequel, pour réunir sans lui.
   */
  const poserACote = (livre: ScanResult, seul: ScanResult, n: number) => {
    const pn = get().passagesDuPlanOuvert() ? get().passagesNatifs : null;
    const marque = empilerUnReleve(seul, n, true);
    const lots = livre.lots ?? [];
    if (!pn || lots.length < 2) return;
    set({
      passagesNatifs: {
        ...pn,
        ...(livre.trajet ? { trajet: livre.trajet.length } : {}),
        doute: pn.doute || !!livre.mesures?.reprises?.raccord?.origine?.doute,
        ecartes: [...(pn.ecartes ?? []), { lot: lots[lots.length - 1][0], ...(marque ? { marque } : {}), meubles: meublesLivres(livre, seul) }],
      },
    });
  };

  /** Pour le diagnostic, et lui seul : rien ne s'affiche, et rien ne casse s'il échoue. */
  const direLeRaccord = (livre: ScanResult, dit: DitDeLaReunion | undefined, avant: Pick<ScanState, 'walls' | 'openings' | 'passagesNatifs' | 'niveauCourant'>, issue: IssueDuRaccord, pourquoi?: Pourquoi) => {
    try {
      const pn = avant.passagesNatifs;
      const corriges = pn?.niveau === avant.niveauCourant ? correctionsTenues(pn.rendu, avant, get(), { dx: pn.dx, dz: pn.dz, angle: pn.angle }) : null;
      usePannes.getState().noterLeRaccord(livre.mesures, { issue, ...(pourquoi ? { pourquoi } : {}), ...dit, ...(corriges ? { corriges } : {}) });
    } catch {
      // Le diagnostic se passe de cette ligne.
    }
  };

  /** Le plan s'est agrandi jusque sur une pièce qui attendait : elle se range plus loin, d'un bloc. */
  const ecarterLAttente = (n: number, marques: string[]) => {
    const dehors = suiteDuGeste;
    suiteDuGeste = true;
    try {
      for (const { id } of sansLAttente(jeuDuNiveau(get(), n), marques).attente.rooms) {
        const { ici, attente } = sansLAttente(jeuDuNiveau(get(), n), marques);
        const siens = attente.walls.filter((w) => attente.rooms.find((r) => r.id === id)?.wallIds?.includes(w.id));
        if (siens.length === 0 || !seTouchent(siens, ici.walls)) continue;
        // À droite de tout le reste, celles qui attendent comprises : deux pièces refusées se rangeaient l'une sur l'autre.
        const droite = Math.max(...[...ici.walls, ...attente.walls.filter((w) => !siens.includes(w))].flatMap((w) => [w.a.x, w.b.x]));
        get().moveRoom(id, droite + ECART_A_COTE - Math.min(...siens.flatMap((w) => [w.a.x, w.b.x])), 0, false);
      }
    } finally {
      suiteDuGeste = dehors;
    }
  };

  /**
   * UN RELEVÉ QUI S'AJOUTE AU DOSSIER SANS RIEN REMPLACER.
   *
   * Deux chemins y mènent : l'ÉTAGE qu'on monte (`finalizeEtage`), pré-calé
   * centre sur centre sur le niveau du dessous ; et la PIÈCE que l'iPhone ne
   * sait plus réunir au plan (`finalizeMerge`, passages oubliés ou
   * étrangers) — elle se pose à droite de ce qui existe, comme une pièce
   * dessinée, et se glisse ensuite à sa place.
   *
   * Deux précautions qui viennent du terrain :
   *
   * — les identifiants portent le niveau (`room-1-3`) — et, pour la pièce
   *   posée à côté, une marque à elle : détectés séparément, deux relevés
   *   produisaient chacun un « room-1 », le meuble du salon se rattachait à
   *   la chambre du dessus, et le métré comptait deux fois la même pièce ;
   *
   * — l'étage est PRÉ-CALÉ sur celui du dessous. ARKit repart de l'endroit
   *   où l'on a appuyé sur « Scanner » : après l'escalier, le relevé du haut
   *   tombe à vingt mètres de celui du bas. On aligne les emprises pour
   *   partir d'un empilement plausible ; le recalage fin se fait ensuite à
   *   la main, sur le filigrane.
   */
  const empilerUnReleve = (r: ScanResult, n: number, aCote: boolean, prouvee?: Required<Cale>): string | undefined => {
    const st = get();
    const surfaces = r.rooms?.length
      ? r.rooms.flatMap((x) => x.surfaces ?? [])
      : r.surfaces ?? [];
    const entrants = r.rooms?.length
      ? r.rooms.flatMap((x) => x.objects ?? [])
      : r.objects ?? [];
    // Le coffre de volet, que RoomPlan lisse, relu dans le maillage LiDAR ;
    // et l'encadrement réel de chaque baie (voir `geometry/logique`).
    // Les façades de placard, que RoomPlan range parmi les portes.
    const placardsEtage = segmentsDuReleve(r, surfaces, entrants);
    const segments = tracerLesRetours(placardsEtage.segments, r.retours, piecesDesMurs);
    // Le coin resté ouvert se ferme ici aussi, comme dans `finalize` : sinon la
    // même chambre, juste au rez-de-chaussée, disparaissait à l'étage.
    // Puis la logique de construction : d'équerre, sur des niveaux communs.
    const logique = releveSoude(segments.filter((s) => s.type === 'wall'), segments.filter((s) => s.type !== 'wall'));
    if (logique.walls.length === 0) {
      // Rien d'exploitable : on rend le plan tel qu'il était (voir `stop`, qui le dit).
      set({
        processing: false,
        scanning: false,
        etageEnCours: null,
        screen: 'result',
      });
      return undefined;
    }
    const bruts = logique.walls;
    const ouverturesBrutes = logique.openings;

    const emprise = (ws: WallSeg[]) => {
      const xs = ws.flatMap((w) => [w.a.x, w.b.x]);
      const zs = ws.flatMap((w) => [w.a.z, w.b.z]);
      return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
    };
    /*
      LA PIÈCE D'UN AUTRE JOUR ARRIVE D'ÉQUERRE — tour 3, testeur scan : le
      repère de l'iPhone part de là où il regarde au premier instant ; la
      chambre se posait à 23° du salon, et aucun geste ne tourne une pièce.
      L'étage, lui, se redresse d'un bloc (voir `finalizeEtage`).
    */
    const duNiveau = st.walls.filter((w) => niveauDe(w) === n);
    const angle = prouvee ? prouvee.angle :
      aCote && duNiveau.length >= 3 && bruts.length >= 3
        ? angleDEquerre(
            planFrameAngle(duNiveau),
            planFrameAngle(bruts),
            typeof r.north === 'number' && st.north !== null ? ((r.north - st.north) * Math.PI) / 180 : 0,
          )
        : 0;
    const redresser = (p: Pt) => versLePlan(p, { dx: 0, dz: 0, angle });
    const venu = emprise(bruts.map((w) => ({ ...w, a: redresser(w.a), b: redresser(w.b) })));
    let dx = 0;
    let dz = 0;
    if (prouvee) {
      // Les deux scans ont dit où elle est (voir `poserContreLeMurCorrige`).
      ({ dx, dz } = prouvee);
    } else if (aCote) {
      /* À droite du niveau, franchement détachée, alignée sur son haut. */
      const ici = st.walls.filter((w) => niveauDe(w) === n);
      if (ici.length > 0) {
        const e = emprise(ici);
        dx = e.x1 + ECART_A_COTE - venu.x0;
        dz = e.z0 - venu.z0;
      }
    } else {
      /* Le pré-calage : les deux emprises, centre sur centre. */
      const dessous = st.walls.filter((w) => niveauDe(w) === n - 1);
      const reference = dessous.length > 0 ? dessous : st.walls;
      if (reference.length > 0) {
        const cible = emprise(reference);
        dx = (cible.x0 + cible.x1) / 2 - (venu.x0 + venu.x1) / 2;
        dz = (cible.z0 + cible.z1) / 2 - (venu.z0 + venu.z1) / 2;
      }
    }
    const placer = (p: Pt) => versLePlan(p, { dx, dz, angle });
    const marque = aCote ? `p${marqueNeuve()}` : `n${n}`;
    const pose = <T extends WallSeg>(ws: T[]): T[] =>
      ws.map((w) => ({
        ...w,
        id: `${w.id}-${marque}`,
        a: placer(w.a),
        b: placer(w.b),
        niveau: n,
      }));
    // La nature de chaque mur, devinée (épaisseur, façade) : voir `devinerNature`.
    const walls = devinerLesNatures(pose(bruts));
    // Les portes vers une pièce non relevée se marquent AVANT `pose`, qui
    // change les identifiants : le relevé ne connaît que les siens.
    let openings = baiesHorsDesAngles(
      baiesVitrees(coulissantesDoubles(portesVuesOuvertes(pose(marquerLesPortes(ouverturesBrutes, r)), walls), walls, meublesEn(entrants, placer)), walls, undefined, peserLaBaie(meublesEn(entrants, placer))),
      walls,
    );

    const detected = detectRooms(walls, undefined, openings);
    const shapes =
      detected.length > 0
        ? detected
        : [{ outline: [], wallIds: walls.map((w) => w.id), area: 0 }];
    const idPiece = (i: number) => (aCote ? `room-${n}-${marque}-${i + 1}` : `room-${n}-${i + 1}`);

    const objects: ObjectData[] = meublesEnPlace(alignerLesMeubles(calerLesMeubles(orienterLesSieges(
      separerLeMobilier(
        // La cuisine en modules d'abord : séparé de son meuble, le lave-linge partait dans le mur.
        rangerLeReleve(
          // Le canapé d'angle d'abord : séparé, sa méridienne serait repoussée.
          reunirLesCanapesDAngle(sansMeublesEnDouble(entrants.filter((o) => !placardsEtage.meublesDuPlacard.has(o.id)))).map((o) => {
            const t = [...o.transform];
            if (angle) {
              for (const k of [0, 4, 8]) {
                const axe = redresser({ x: t[k], z: t[k + 2] });
                t[k] = axe.x;
                t[k + 2] = axe.z;
              }
            }
            const p = placer({ x: t[12], z: t[14] });
            t[12] = p.x;
            t[14] = p.z;
            return {
              ...o,
              id: `${o.id}-${marque}`,
              transform: t,
              roomId: idPiece(
                roomIndexAt(
                  { x: t[12], z: t[14] },
                  shapes.map((s) => s.outline),
                ),
              ),
            };
          }),
          walls,
        ),
      ),
      walls,
    ), walls), walls), walls);
    const categoriesDe = (i: number) =>
      objects.filter((o) => o.roomId === idPiece(i) && voteDansLaPiece(o, shapes[i].outline)).map((o) => o.category);
    const kinds = shapes.map((sh, i) =>
      deduireLaPiece(
        // Les sections arrivent brutes : elles se décalent comme les murs.
        (r.sections ?? [])
          .filter(
            (x) => sh.outline.length >= 3 && pointInPolygon(placer({ x: x.x, z: x.z }), sh.outline),
          )
          .map((x) => x.label),
        categoriesDe(i),
      ),
    );
    openings = lesPortesDeGarage(
      openings,
      nommerLesGarages(kinds, shapes.map((s) => s.outline), categoriesDe, openings, walls),
    );
    /*
      DEUX « CHAMBRE » D'UN NIVEAU À L'AUTRE — revue « Hugo » : l'étage
      reprenait les noms du rez-de-chaussée ; la coloc avait deux « Chambre »
      et deux « Chambre 2 » dans le plan, la liste et la vignette. Les noms
      se numérotent sur tout le logement.
    */
    const prisAilleurs = get().rooms.map((r) => r.name ?? '').filter(Boolean);
    // La niche fermée par une façade de placard, comme au premier scan.
    const niches = nommerLesPlacards(nameRooms(kinds, shapes.map((s) => s.outline)), kinds, shapes, walls, openings);
    const devines = nommerLeDressing(niches, kinds, shapes, categoriesDe, walls, openings);
    const noms = devines.reduce<string[]>((acc, nom) => {
      acc.push(nom ? nomDePieceLibre(nom, [...prisAilleurs, ...acc]) || nom : nom);
      return acc;
    }, []);
    /*
      LE PLAFOND RELEVÉ À L'ÉTAGE AUSSI — revue « Malik » : le relevé du
      rez-de-chaussée gardait sa hauteur et son rampant, celui de l'étage
      les perdait. Le contour, décalé dans le plan, se relit dans le
      repère brut du scan.
    */
    const versLeBrutEtage = (p: Pt) => versLeBrutDe(p, { dx, dz, angle });
    // Les caissons sous plafond de l'étage (voir `caissonsDuScan`).
    const caissons = caissonsDuScan(
      r,
      shapes.map((s, i) => ({ roomId: idPiece(i), outline: s.outline, murs: walls.filter((w) => s.wallIds.includes(w.id)) })),
      versLeBrutEtage,
      solDe(walls),
      marque,
    );
    const pieces: RoomEntry[] = shapes.map((s, i) => {
      const releve = releveDeLaPiece(
        r,
        s.outline.map(versLeBrutEtage),
        s.area,
        walls
          .filter((w) => s.wallIds.includes(w.id))
          .map((w) => ({ a: versLeBrutEtage(w.a), b: versLeBrutEtage(w.b), height: w.height })),
        caissons.emprises.get(idPiece(i)),
      );
      return {
        id: idPiece(i),
        name: noms[i],
        wallIds: s.wallIds,
        kind: kinds[i] ?? undefined,
        floor: solDeLaPiece(r.floor ?? r.rooms?.[0]?.floor, s.outline.map(versLeBrutEtage)),
        niveau: n,
        ...(releve ? { releve } : {}),
        ...(aCote ? { aPlacer: true as const } : {}),
      };
    });

    const cleDuPlan = st.cleDuReleve ?? marqueNeuve();
    /*
      LE NOM AUTOMATIQUE SUIT LE LOGEMENT — revue « Hugo » : la coloc de six
      pièces sur deux niveaux restait « T3 · 14/10 ». Tant que le plan porte
      le nom que l'app lui avait donné, il se recompte ; un nom choisi reste.
    */
    pushHistory(aCote ? 'completerReleve' : n < 0 ? 'ajouterSousSol' : 'ajouterEtage');
    /*
      L'IPHONE N'A QU'UNE SESSION EN MÉMOIRE, celle de ce relevé. « Annuler »
      ne lui rend pas les passages d'avant : y croire réunirait la pièce
      suivante aux murs de l'étage, à la place du rez-de-chaussée. Un relevé
      refait, lui, a les siens de côté (voir `Snapshot.jeton`).
    */
    for (const h of history) if (h.jeton === undefined) delete h.passagesNatifs;
    set({
      ...nomQuiSuit([...st.rooms, ...pieces]),
      walls: [...st.walls, ...walls],
      openings: [...st.openings, ...openings],
      rooms: [...st.rooms, ...pieces],
      objects: [...st.objects, ...deciderLesMeubles(objects, walls, pieces), ...caissons.objets],
      photos: [
        ...st.photos,
        ...photosDesMurs(r.photosMurs ?? [], surfaces, walls, { decalage: { dx, dz, angle } }),
      ],
      // On travaille au niveau qu'on vient de relever, pas à celui qu'on a
      // quitté.
      niveauCourant: n,
      etageEnCours: null,
      /*
        L'ÉTAGE FINIT COMME LE REZ-DE-CHAUSSÉE — revue « Nadia » : celui-ci
        recevait l'électricité aux normes, l'étage rien. Pour une pièce posée
        à côté, on ne pose rien : elle n'est pas encore à sa place.
      */
      ...(aCote ? {} : { arrivage: { meubles: objects.length } }),
      processing: false,
      scanning: false,
      screen: 'result',
      planVierge: false,
      dirty: true,
      cleDuReleve: cleDuPlan,
      /*
        LES PASSAGES QUE GARDE L'IPHONE sont désormais ceux de cet étage,
        dans leur repère brut : un passage de plus y sera décalé du même
        pré-calage. La pièce posée à côté n'a pas de place sûre — le
        passage suivant repartira à neuf.
      */
      passagesNatifs: aCote ? null : { cle: cleDuPlan, niveau: n, dx, dz },
    });
    if (aCote) {
      set({ piecesACote: pieces.map((p) => p.id) });
    } else {
      noterLeRendu(r);
    }
    return marque;
  };

  /**
   * LE PLAN CORRIGÉ AU MÈTRE, ET LA PIÈCE SUIVANTE À SA PLACE. Réunir refait
   * les murs d'après le scan : la cote tapée partait. Ici le plan ne bouge pas
   * d'un millimètre ; la pièce neuve suit le mur corrigé, et s'accroche comme
   * au doigt (`accrocher`). Rend faux, sans laisser de trace, si un mur du plan
   * bouge, si elle en recouvre une autre, ou si elle ne s'accroche pas.
   */
  const poserContreLeMurCorrige = (r: ScanResult, n: number, rendu: PlanRendu, cale: Cale, tous = false): boolean => {
    const entier = get();
    const memoire = entier.photoDuPlan();
    const pn = entier.passagesNatifs;
    // Un étage recalé depuis son scan : deux repères, on ne s'y risque pas.
    if (!pn || rendu.dx !== cale.dx || rendu.dz !== cale.dz || (rendu.angle ?? 0) !== (cale.angle ?? 0)) return false;
    /*
      CE QUI ATTEND À CÔTÉ SE LÈVE, ET REVIENT APRÈS. Là où la pièce neuve
      arrive, il passait pour le plan : elle y perdait ses meubles, et leurs
      murs se soudaient.
    */
    const { ici: jeu, attente } = sansLAttente(jeuDuNiveau(entier, n), marquesDe(pn));
    const avant = { ...entier, ...sansEux(entier, attente) };
    const dernier = dernierScan(r, meublesConnus(pn));
    // Les murs du plan qu'on a revus par la porte y sont déjà : la pièce neuve n'apporte que les siens (`tous` : il lui en manquait un).
    const seule = { ...dernier, surfaces: (dernier.surfaces ?? []).filter((s) => tous || s.type !== 'wall' || !dejaAuPlan(toSegment(s), rendu)) };
    const venus = (seule.surfaces ?? []).filter((s) => s.type === 'wall').map((s) => toSegment(s)).map((w) => ({ ...w, a: versLePlan(w.a, cale), b: versLePlan(w.b, cale) }));
    const suite = suiteDuMurCorrige(rendu, jeu.walls, jeu.openings, venus, cale);
    if (!suite) return false;
    const tours = (s: Listes = get()) => new Map(roomParts(s.walls, s.rooms).flatMap((p) => (p.surface ? [[p.roomId, p.surface] as const] : [])));
    const surfacesAvant = tours(avant);
    const dehors = suiteDuGeste;
    // Le canapé du séjour, revu par la porte, y est déjà, ou on l'en a retiré.
    const deja = (o: ObjectData) => {
      const p = versLePlan({ x: o.transform[12], z: o.transform[14] }, cale);
      return [...surfacesAvant].some(([id, c]) => niveauDe(avant.rooms.find((x) => x.id === id) ?? {}) === n && pointInPolygon({ x: p.x + suite.x, z: p.z + suite.z }, c.pts));
    };
    empilerUnReleve({ ...seule, objects: (seule.objects ?? []).filter((o) => !deja(o)) }, n, true, { dx: cale.dx + suite.x, dz: cale.dz + suite.z, angle: cale.angle ?? 0 });
    const neuves = new Set(get().piecesACote);
    set(sansEux(get(), attente));
    // Un coin à deux centimètres de celui du plan : c'est le sien, et c'est la pièce neuve qui s'y range.
    const mienne = (w: WallSeg) => !avant.walls.some((x) => x.id === w.id);
    const ranges = coinsDuPlan(get().walls.filter(mienne), get().openings.filter((o) => !avant.openings.some((x) => x.id === o.id)), jeu.walls);
    // La porte retirée ou refaite ailleurs ne revient pas : l'iPhone l'avait déjà rendue.
    const connues = rendu.openings.map((o) => ({ ...o, a: versLePlan(versLeBrutDe(o.a, rendu), cale), b: versLePlan(versLeBrutDe(o.b, rendu), cale) }));
    // Ce que l'iPhone a mesuré se reconnaît à sa largeur d'alors, quoi qu'on en ait fait ; ce qu'on a posé à la main, à sa place.
    const mesurees = new Set(connues.map((o) => o.id));
    const auPlanDeja = (o: WallSeg) => connues.some((x) => memeBaie(o, x, true)) || jeu.openings.some((x) => !mesurees.has(x.id) && memeBaie(o, x));
    set({ walls: [...avant.walls, ...ranges.murs], openings: [...avant.openings, ...ranges.baies.filter((o) => !auPlanDeja(o))] });
    const seuleTours = tours();
    const places = new Map(get().walls.map((w) => [w.id, w]));
    suiteDuGeste = true;
    try {
      const [premiere] = neuves;
      if (premiere) get().moveRoom(premiere, 0, 0, 'surPlace');
    } finally {
      suiteDuGeste = dehors;
    }
    set({ fixtures: prisesTenues(avant, get()) });
    const st = get();
    const apres = tours();
    const pareil = (p: Pt[] | undefined, q: Pt[] | undefined) => {
      const [a, b] = [p, q].map((c) => (c ? sansPointsDroits(c) : []));
      const dans = (c: Pt[], d: Pt[]) => c.every((x) => d.some((y) => Math.hypot(x.x - y.x, x.z - y.z) < 5e-4));
      return a.length > 2 && dans(a, b) && dans(b, a);
    };
    const auPlan = (w: WallSeg) => avant.walls.some((x) => pointOnSeg(w.a, x.a, x.b).dist < 5e-4 && pointOnSeg(w.b, x.a, x.b).dist < 5e-4);
    const tient =
      neuves.size > 0 &&
      // Un mur peut se couper là où la pièce neuve s'arrête, comme au doigt : sa droite et le tour de sa pièce restent, sa cote avec.
      avant.walls.every((w) => {
        const v = st.walls.find((x) => x.id === w.id);
        return !!v && pointOnSeg(v.a, w.a, w.b).dist < 5e-4 && pointOnSeg(v.b, w.a, w.b).dist < 5e-4;
      }) &&
      !st.walls.some((w) => segLength(w) < 0.1 && mienne(w)) &&
      // Un mur dessiné deux fois ; et la cloison coupée dont un seul morceau a bougé, la pièce neuve la doublait à côté.
      !st.walls.some((w) => mienne(w) && st.walls.some((v) => v.id !== w.id && niveauDe(v) === n && memeTrait(w, v, auPlan(w) === auPlan(v) ? 0.06 : 0.25))) &&
      [...surfacesAvant].every(([id, c]) => pareil(c.pts, apres.get(id)?.pts) && Math.abs(c.area - apres.get(id)!.area) < 2e-3) &&
      [...neuves].every((id) => {
        const [c, seul] = [apres.get(id), seuleTours.get(id)];
        if (!c?.exact || !seul || Math.abs(c.area / seul.area - 1) > 0.01) return false;
        // Le plan dessus, même pour une part : c'est peut-être la pièce qu'on avait dessinée là.
        return ![...surfacesAvant].some(([autre, a]) => niveauDe(st.rooms.find((x) => x.id === autre) ?? {}) === n && Math.max(partage(a.pts, c.pts).a, partage(c.pts, a.pts).a) > 0.02);
      }) &&
      !piecesAPlacer(st.rooms).some((x) => neuves.has(x.id));
    if (!tient) {
      history.splice(0, history.length, ...memoire.history);
      avenir.splice(0, avenir.length, ...memoire.avenir);
      savedDepth = memoire.savedDepth;
      signatureEnregistree = memoire.signatureEnregistree;
      lastKey = '';
      set(entier);
      return !tous && poserContreLeMurCorrige(r, n, rendu, cale, true);
    }
    /*
      LE SCAN D'APRÈS REPART DE LÀ : ce que l'iPhone a rendu de la pièce neuve
      s'ajoute à ce qu'on savait ; la correction reste une correction.
    */
    const auReleve = <T extends WallSeg>(w: T): T => ({ ...w, a: { x: w.a.x - suite.x, z: w.a.z - suite.z }, b: { x: w.b.x - suite.x, z: w.b.z - suite.z } });
    const connus = new Set([...avant.walls, ...avant.openings].map((w) => w.id));
    const meubles = new Set(avant.objects.map((o) => o.id));
    set({
      ...avecEux(st, attente),
      piecesACote: [],
      passagesNatifs: {
        ...pn,
        ...(r.trajet ? { trajet: r.trajet.length } : {}),
        meubles: meublesVus(r.objects),
        rendu: {
          ...rendu,
          coffres: coffresRendus(st.objects.filter((o) => !meubles.has(o.id)), { dx: cale.dx + suite.x, dz: cale.dz + suite.z, angle: cale.angle }, rendu.coffres),
          walls: [...rendu.walls, ...st.walls.flatMap((w) => (connus.has(w.id) ? [] : [auReleve(places.get(w.id) ?? w)]))],
          openings: [...rendu.openings, ...st.openings.filter((o) => !connus.has(o.id)).map(auReleve)],
          objects: [...rendu.objects, ...st.objects.filter((o) => !meubles.has(o.id) && duReleve(o.id)).map((o) => ({ ...o, transform: o.transform.map((v, i) => (i === 12 ? v - suite.x : i === 14 ? v - suite.z : v)) }))],
        },
      },
    });
    return true;
  };

  /** Le dernier scan n'a rien changé au plan : ce qu'il y avait au-dessus de l'historique, et ses passages d'avant. */
  let scanSansTrace: { dessus: Snapshot; passages: ScanState['passagesNatifs'] } | null = null;
  /**
   * LA MÊME PIÈCE, RESCANNÉE APRÈS UNE COTE TAPÉE (voir `memePieceScannee`).
   * Le plan reste tel quel ; ce que ce scan voit de neuf s'ajoute, et l'écart
   * se dit, avec de quoi prendre la mesure du scan. Faux : ce n'est pas ce cas.
   */
  const garderMesCotes = (livre: ScanResult, seul: ScanResult, rendu: PlanRendu, cale: Cale, n: number, jeu: Pick<ScanState, 'walls' | 'openings' | 'objects' | 'rooms'>): boolean => {
    const auPlan = <W extends WallSeg>(w: W): W => ({ ...w, a: versLePlan(w.a, cale), b: versLePlan(w.b, cale), ...(n === NIVEAU_RDC ? {} : { niveau: n }) });
    const surfaces = (seul.surfaces ?? []).map((x) => auPlan(toSegment(x)));
    const venu = releveSoude(surfaces.filter((w) => w.type === 'wall'), surfaces.filter((w) => w.type !== 'wall'));
    const parts = roomParts(jeu.walls, jeu.rooms).filter((p) => p.surface);
    const meme = memePieceScannee(rendu, jeu, venu, cale, (w) => longueurCotee(jeu.walls, w, parts));
    if (!meme) return false;
    const st = get();
    const baies = baiesNeuves(rendu, jeu, venu.openings, cale);
    const venus = (seul.objects ?? []).map((o) => {
      const t = [...o.transform];
      for (const k of [0, 4, 8]) {
        const axe = versLePlan({ x: t[k], z: t[k + 2] }, { dx: 0, dz: 0, angle: cale.angle });
        [t[k], t[k + 2]] = [axe.x, axe.z];
      }
      const p = versLePlan({ x: t[12], z: t[14] }, cale);
      [t[12], t[14]] = [p.x, p.z];
      const chez = parts.find((x) => pointInPolygon(p, x.surface!.pts));
      return { ...o, transform: t, roomId: chez?.roomId };
    });
    const neufs = meublesNeufs(rendu, jeu.objects, venus.filter((o) => o.roomId && meme.tours.some((c) => pointInPolygon({ x: o.transform[12], z: o.transform[14] }, c))), cale);
    const ranges = neufs.length === 0 ? [] : deciderLesMeubles(alignerLesMeubles(calerLesMeubles(orienterLesSieges(rangerLeReleve(reunirLesCanapesDAngle(sansMeublesEnDouble(neufs)), jeu.walls), jeu.walls), jeu.walls), jeu.walls), jeu.walls, jeu.rooms);
    if (baies.length + ranges.length > 0) pushHistory('completerReleve');
    else scanSansTrace = { dessus: history[history.length - 1], passages: st.passagesNatifs };
    const pn = st.passagesNatifs!;
    set({
      // Un tableau neuf : c'est à cela que l'écran du scan voit qu'un passage a relevé des murs.
      walls: [...st.walls],
      ...(baies.length > 0 ? { openings: [...st.openings, ...baies] } : {}),
      ...(ranges.length > 0 ? { objects: [...st.objects, ...ranges] } : {}),
      passagesNatifs: {
        ...pn,
        ...(livre.trajet ? { trajet: livre.trajet.length } : {}),
        meubles: meublesLivres(livre, livre),
        rendu: { ...rendu, openings: [...rendu.openings, ...baies], objects: [...rendu.objects, ...ranges] },
      },
      processing: false,
      scanning: false,
      screen: 'result',
      dirty: true,
    });
    const mur = meme.ecart && jeu.walls.find((w) => w.id === meme.ecart!.id);
    if (!meme.ecart || !mur) {
      astuce('Pièce déjà au plan : vos mesures sont gardées.', { icone: 'cotes', famille: 'historique' });
      return true;
    }
    const tapee = longueurCotee(jeu.walls, mur, parts);
    const lue = tapee - meme.ecart.de;
    const m = (x: number) => x.toFixed(2).replace('.', ',');
    astuce(`Votre mesure de ${m(tapee)}\u00a0m est gardée. Le scan lit ${m(lue)}\u00a0m.`, {
      icone: 'cotes',
      famille: 'historique',
      action: { label: `Prendre ${m(lue)}`, faire: () => get().setWallLength(mur.id, lue, { auNu: !!mur.auNu }) },
    });
    return true;
  };

  /**
   * LES MURS D'UNE PIÈCE — son contour d'abord, l'étiquette ensuite.
   *
   * Revue « Hugo » : « Cotes » de la pièce ne faisait plus rien dès qu'une
   * cloison était posée. Les gestes cherchaient les murs par l'étiquette
   * posée à la création (`roomId`) ; la redétection renomme les pièces
   * sans réécrire les murs, la cloison hérite de l'étiquette du studio, et
   * la pièce accolée partage un mur qui n'est pas « à elle ». Le contour
   * (`wallIds`) est ce que l'écran montre, et ce que le bouton « Cotes »
   * regarde déjà : le magasin regarde la même chose.
   */
  const mursDeLaPiece = (roomId: string): WallSeg[] => {
    const st = get();
    const piece = st.rooms.find((r) => r.id === roomId);
    if (piece?.wallIds?.length) {
      const ids = new Set(piece.wallIds);
      const contour = st.walls.filter((w) => ids.has(w.id));
      if (contour.length > 0) return contour;
    }
    return st.walls.filter((w) => w.roomId === roomId);
  };

  /** Un plan tout fait, comme on ouvre un relevé. Rien n'est gardé tant qu'on n'y touche pas. */
  const ouvrirUnModele = (nom: string, ex: PlanPret) => {
    get().reset();
    const pris = new Set(horsCorbeille(get().saves).map((x) => x.name.trim().toLowerCase()));
    let libre = nom;
    for (let k = 2; pris.has(libre.toLowerCase()); k++) libre = `${nom} ${k}`;
    set({
      planVierge: false,
      ...CALQUES_DE_BASE,
      screen: 'result',
      scanName: libre,
      // On en revient à l'accueil, d'où l'on est parti.
      resultOrigin: 'scan',
      niveauCourant: NIVEAU_RDC,
      walls: ex.walls,
      openings: ex.openings,
      rooms: ex.rooms,
      objects: ex.objects,
      // L'installation électrique de la vitrine : on voit, dès l'accueil,
      // ce que l'établi sait poser (affichée en mode électricité).
      fixtures: ex.fixtures,
      ceiling: ex.ceiling,
      photos: [],
      notes: [],
      mesures: [],
      currentSaveId: null,
      dirty: false,
    });
  };

  /**
   * REPOSE UNE PIECE RECTANGULAIRE a de nouvelles cotes.
   *
   * Le fond commun de deux gestes : taper « 5,18 x 4,05 » dans le
   * bandeau, et tirer un cote au doigt. Ils ne different que par le coin
   * qui ne bouge pas (`origine`) et par la cle d'historique — continue
   * pour le doigt, qui envoie cinquante images par seconde, discrete
   * pour le clavier, ou chaque saisie merite son « Annuler ».
   *
   * LES VOISINES GARDENT LEURS COTES : celles du bord qui bouge se déplacent
   * d'un bloc, avec ce qu'elles contiennent (voir `geometry/retailler`).
   */
  const reposerPiece = (
    roomId: string,
    largeur: number,
    profondeur: number,
    origine: Pt | null,
    cle: string,
    auNu = false,
  ) => {
    const st = get();
    const murs = mursDeLaPiece(roomId);
    // Un contour qui n'est pas un rectangle d'aplomb : on ne touche pas à ce
    // qu'on ne sait pas reconstruire.
    const rect = rectangleDe(murs);
    if (!rect) return;
    // Une cote nulle ou négative n'est pas une intention, c'est une
    // saisie ratée : on ne la borne pas, on l'ignore.
    if (!(largeur > 0) || !(profondeur > 0)) return;
    let L = Math.min(MUR_MAX_M, Math.max(0.6, largeur));
    let P = Math.min(MUR_MAX_M, Math.max(0.6, profondeur));
    const { x0, x1, z0, z1 } = rect;
    const niveau = niveauDe(murs[0]);
    /*
      DES COTES INTÉRIEURES — décision du patron pour les plans dessinés :
      on tape ce que donne le mètre, de mur à mur. Le plan dessine les
      axes : chaque côté recule d'une demi-épaisseur de SON mur.

      ET LE NU QUE LE PLAN CONNAÎT, QUELLE QUE SOIT LA PIÈCE — enquête des
      chiffres : la feuille « Cotes » propose l'étendue au nu de toute
      pièce qui en a un (accolée à un mur relevé, bordée d'un refend
      relevé des deux faces), mais l'écart ne se reprenait que pour une
      pièce entièrement dessinée : valider sans rien toucher la
      rapetissait de 14 à 21 cm. L'écart se lit sur le contour lui-même.
    */
    const auNuDans = (e: Pick<Pose, 'walls' | 'rooms'>): { x: number; z: number } | null => {
      const nu = roomParts(
        e.walls.filter((w) => niveauDe(w) === niveau),
        e.rooms.filter((r) => niveauDe(r) === niveau),
      ).find((pp) => pp.roomId === roomId)?.surface?.nu;
      if (!nu || nu.length < 3) return null;
      const etendue = (k: Axe) => Math.max(...nu.map((q) => q[k])) - Math.min(...nu.map((q) => q[k]));
      return { x: etendue('x'), z: etendue('z') };
    };
    const voulue = { x: L, z: P };
    const nuDuPlan = auNu ? auNuDans(st) : null;
    const surX = (x: number) => (w: WallSeg) => Math.abs(w.a.x - x) < 1e-3 && Math.abs(w.b.x - x) < 1e-3;
    const surZ = (z: number) => (w: WallSeg) => Math.abs(w.a.z - z) < 1e-3 && Math.abs(w.b.z - z) < 1e-3;
    if (nuDuPlan) {
      L = Math.min(MUR_MAX_M, L + Math.max(0, x1 - x0 - nuDuPlan.x));
      P = Math.min(MUR_MAX_M, P + Math.max(0, z1 - z0 - nuDuPlan.z));
    } else if (auNu && estDessine(murs)) {
      const demi = (garde: (w: WallSeg) => boolean) => {
        const w = murs.find(garde);
        return (w ? epaisseurDe(w) : WALL_T) / 2;
      };
      L = Math.min(MUR_MAX_M, L + demi(surX(x0)) + demi(surX(x1)));
      P = Math.min(MUR_MAX_M, P + demi(surZ(z0)) + demi(surZ(z1)));
    }
    /*
      LE COIN D'APPUI EST DONNE, il n'est plus toujours le haut-gauche.

      Poser des cotes au clavier fait grandir la piece vers la droite
      et vers le bas — rien ne saute a l'ecran. Mais TIRER un cote au
      doigt, c'est l'inverse : le bord qu'on tient doit rester sous le
      doigt, et c'est le bord OPPOSE qui ne bouge pas. Un seul calcul,
      deux gestes.

      AU CLAVIER, LE CÔTÉ MITOYEN NE BOUGE PAS — revue « Théo » : le coin
      haut-gauche reste l'appui, sauf quand c'est le bord d'en face qui est
      partagé et que celui-ci ne l'est pas : on s'appuie alors sur le mitoyen.
    */
    const voisines = st.rooms.filter((r) => r.id !== roomId);
    const bordPartage = (garde: (w: WallSeg) => boolean) =>
      murs.some((w) => garde(w) && voisines.some((r) => r.wallIds?.includes(w.id)));
    let ax = x0;
    let az = z0;
    // Bord par bord : chacun pousse les siennes. Tout ou rien : une cote sur
    // deux, ce n'est pas ce qu'on a tapé.
    const poser = (): Pose | null => {
      ax = origine?.x ?? ((bordPartage(surX(x1)) && !bordPartage(surX(x0))) !== autreCote.includes('x') ? x1 - L : x0);
      az = origine?.z ?? ((bordPartage(surZ(z1)) && !bordPartage(surZ(z0))) !== autreCote.includes('z') ? z1 - P : z0);
      let e: Pose | null = st;
      for (const [k, bord, delta] of [
        ['x', -1, ax - x0],
        ['x', 1, ax + L - x1],
        ['z', -1, az - z0],
        ['z', 1, az + P - z1],
      ] as const) {
        if (!e || Math.abs(delta) < 1e-6) continue;
        const pousse = pousserUnBord(e, roomId, k, bord, delta);
        /*
          LES TOILETTES DU T3 ÉLARGIES DE QUARANTE CENTIMÈTRES laissaient un vide entre
          l'entrée et la chambre 2, et la porte dedans. Une porte déliée, un vide, une alerte
          neuve (choix 101) : la ligne avance (`avancerLaLigne`), la voisine qui longe change
          de taille, et l'app la nomme. À deux centimètres près, chacune garde ses cotes (choix 88).
        */
        if (!pousse || origine || facon === 'lacher' || (facon === 'pousser' && !seDefait(e, pousse, niveau, { enCours: true, deuxMurs: deuxMurs ||= Math.abs(delta) < DEUX_MURS }))) {
          e = pousse;
          continue;
        }
        const siens = e.walls.filter((w) => e!.rooms.find((r) => r.id === roomId)?.wallIds?.includes(w.id));
        const q = rectangleDe(siens)!;
        const [ici, loin] = k === 'x' ? [bord > 0 ? q.x1 : q.x0, bord > 0 ? q.x0 : q.x1] : [bord > 0 ? q.z1 : q.z0, bord > 0 ? q.z0 : q.z1];
        const face = siens.filter((w) => Math.abs(w.a[k] - ici) < 2e-3 && Math.abs(w.b[k] - ici) < 2e-3);
        const avance = ligneQuiAvance(e, new Set(face.map((w) => w.id)), k === 'x' ? { x: loin, z: q.z0 } : { x: q.x0, z: loin }, k, delta, new Set([roomId]));
        e = avance ?? pousse;
      }
      return e;
    };
    let e = poser();
    /*
      LA COTE TAPÉE EST CELLE QU'ON RELIT. Raccourci, un côté peut ne plus
      longer que le mur relevé, plus épais de son côté que la cloison : la
      pièce tapée 2,86 s'affichait à 2,79. On reprend l'écart, une fois.
    */
    const obtenue = auNu && e && e !== st ? auNuDans(e) : null;
    if (obtenue && Math.max(Math.abs(obtenue.x - voulue.x), Math.abs(obtenue.z - voulue.z)) > 1e-3) {
      L = Math.min(MUR_MAX_M, L + voulue.x - obtenue.x);
      P = Math.min(MUR_MAX_M, P + voulue.z - obtenue.z);
      e = poser();
    }
    if (!e || e === st) return;

    pushHistory(cle);
    /*
      LE PLAFOND GARDE SON CENTRAGE — relevé du patron : « il faut qu'ils
      gardent une cohérence de centrage si c'était voulu ». Le centre
      reste le centre, le quart reste le quart : la position RELATIVE dans
      la boîte de la pièce est ce qu'on a voulu en posant le semis.
    */
    const boite = (ox: number, oz: number, l: number, p: number): Pt[] => [
      { x: ox, z: oz },
      { x: ox + l, z: oz },
      { x: ox + l, z: oz + p },
      { x: ox, z: oz + p },
    ];
    const bAvant = boite(x0, z0, x1 - x0, z1 - z0);
    const bApres = boite(ax, az, L, P);
    set({
      walls: e.walls,
      rooms: e.rooms,
      openings: e.openings,
      fixtures: e.fixtures,
      photos: e.photos,
      notes: e.notes,
      mesures: e.mesures,
      ceiling: e.ceiling.map((cl) =>
        cl.roomId === roomId ? avecSaTrace(cl, (p) => recadrerAuCadre(p, bAvant, bApres)) : cl,
      ),
      // Le meuble posé dehors que la pièce englobe devient le sien. Pas sous
      // le doigt : un bord tiré puis ramené l'aurait pris au passage.
      objects: origine
        ? e.objects
        : e.objects.map((o) =>
            !e.rooms.some((r) => r.id === o.roomId) &&
            niveau === NIVEAU_RDC &&
            pointInPolygon({ x: o.transform[12], z: o.transform[14] }, bApres)
              ? { ...o, roomId }
              : o,
          ),
      dirty: true,
    });
  };

  /** Le niveau affiché, et le contour de ses pièces. Celles des autres ne prennent pas la place. */
  const planDuNiveau = () => {
    const st = get();
    const jeu = jeuDuNiveau(st, st.niveauCourant);
    return {
      ...jeu,
      contours: new Map(
        roomParts(jeu.walls, jeu.rooms).flatMap((r) => (r.surface && r.surface.pts.length > 2 ? [[r.roomId, r.surface.pts] as const] : [])),
      ),
    };
  };

  /** Devant un placard, deux vantaux ou des panneaux qui glissent en sont la façade : ils en prennent toute la largeur. Celle d'un relevé garde la sienne. */
  const enFacade = (plan: Pick<ReturnType<typeof planDuNiveau>, 'walls' | 'rooms'>, o: WallSeg, cle: CleModele): boolean => {
    if (duReleve(o.id) || !['double', 'coulissante', 'placard'].includes(cle)) return false;
    const siens = plan.walls.filter((w) => w.type === 'wall' && perceeDans(o, w, plan.walls)).map((w) => w.id);
    return plan.rooms.some((r) => estUnPlacard(r.name) && r.wallIds?.some((id) => siens.includes(id)));
  };

  /** La suite d'un geste : elle n'ajoute pas d'« Annuler ». */
  const dansLeMemeGeste = (faire: () => void) => {
    const dehors = suiteDuGeste;
    suiteDuGeste = true;
    try {
      faire();
    } finally {
      suiteDuGeste = dehors;
    }
  };

  /** Ce que la personne vient de régler sur cette ouverture, et que l'app ne défera pas sans un mot. */
  const avecRegles = (o: WallSeg, ...quoi: ReglageDOuverture[]): WallSeg =>
    quoi.every((q) => o.regles?.includes(q)) ? o : { ...o, regles: [...new Set([...(o.regles ?? []), ...quoi])] };
  /** Elle est exactement où elle était, à la même taille : rien n'a été réglé, et « Annuler » n'a rien à rendre. */
  const pareille = (o: WallSeg, n: WallSeg): boolean =>
    [o.a.x - n.a.x, o.a.z - n.a.z, o.b.x - n.b.x, o.b.z - n.b.z, o.height - n.height, o.yCenter - n.yCenter].every((d) => Math.abs(d) < 1e-6);

  /**
   * LA PORTE QUI GLISSE SE RANGE D'ELLE-MÊME (voir `rangerLaPorte`), dans le geste
   * en cours. Ce qu'on avait réglé et qui a dû céder se lit dans `adaptee`.
   * `auMieux` : son modèle vient de changer, tout se choisit. `voulue` : la largeur
   * qu'on vient de demander ; à défaut, la plus grande qui se range, au centimètre.
   */
  const rangerSiBesoin = (id: string, { auMieux = false, voulue, fixe = false }: { auMieux?: boolean; voulue?: number; fixe?: boolean } = {}) => {
    const st = get();
    const o = st.openings.find((x) => x.id === id);
    const ranger = (opts: Parameters<typeof rangerLaPorte>[4]) => rangerLaPorte(o!, st.walls, st.openings, st.rooms, opts);
    const chercher = (): ReturnType<typeof rangerLaPorte> => {
      if (fixe || duReleve(id)) return ranger({ largeurFixe: true });
      if (auMieux) return ranger({});
      // On n'a parlé que de sa place ou de son côté : sa largeur ne cède que si rien d'autre ne marche.
      if (voulue === undefined) return ranger({ largeurFixe: true }) ?? ranger({});
      const largeurs = [segLength(o!)];
      for (let l = Math.ceil(segLength(o!) * 100 - 1) / 100; l > PASSAGE_MIN - 1e-6; l -= 0.01) largeurs.push(l);
      return ranger({ largeurs });
    };
    const r = o && coulisse(o) && (auMieux || conseilDeLaPorte(o, st.walls, st.openings, st.rooms)?.manque) ? chercher() : null;
    const mot = o && r ? motDuRangement(o, r) : null;
    if (st.adaptee || mot) set({ adaptee: mot ? { id, mot } : null });
    if (!o || !r || r.change.length === 0) return;
    const neuve = unePorteRangee(o, r);
    const regles = o.regles?.filter((x) => !r.change.includes(x));
    set({ openings: get().openings.map((x) => (x.id === id ? { ...neuve, ...(regles ? { regles } : {}) } : x)), dirty: true });
  };

  /**
   * UNE PIÈCE OÙ L'ON ENTRAIT GARDE UNE ENTRÉE — relevé du patron (02/01/2027) :
   * la porte du WC menée ailleurs, le WC n'en avait plus. Celle qu'on a menée
   * en laisse une pareille à son ancienne place, et on le dit. Rend la phrase.
   */
  const rendreLesAcces = (avant: WallSeg[], id: string): string | null => {
    const plan = planDuNiveau();
    const etait = avant.find((o) => o.id === id);
    if (!etait || etait.type === 'window') return null;
    const acces = (l: WallSeg[]) => piecesOuvertes(plan.walls, l.filter((o) => niveauDe(o) === niveauDe(etait)), plan.rooms);
    const [eu, la] = [acces(avant), acces(get().openings)];
    const perdu = [...eu].find((x) => !la.has(x));
    if (perdu === undefined) return null;
    const neuve = numeroNeuf('op');
    set({ openings: [...get().openings, { ...sans(sans(etait, 'regles'), 'parentId'), id: neuve }] });
    // Celle qu'on a menée à côté lui prend peut-être son caisson.
    rangerSiBesoin(neuve);
    const nom = plan.rooms.find((r) => r.id === perdu)?.name;
    return perdu === DEHORS ? 'Une porte d’entrée reste à sa place : sans elle, on n’entrait plus.' : `${nom || 'La pièce'} : une porte y reste, sinon on n’y entrait plus.`;
  };

  /**
   * LES OUVERTURES QUE LA PIÈCE A REÇUES ET QUI LA SUIVENT : toutes, sauf celles
   * dont la personne a réglé la place ou le sens.
   */
  const baiesQuiSuivent = (piece: RoomEntry, openings: WallSeg[]): WallSeg[] => {
    const siennes = (piece.baiesPosees ?? []).map((b) => openings.find((o) => o.id === b.id));
    // Une porte retirée exprès ne revient pas avec la pièce : ce qui reste est à la personne.
    if (siennes.some((o) => !o)) return [];
    return (siennes as WallSeg[]).filter((o) => !o.regles?.some((x) => x !== 'largeur' && x !== 'modele'));
  };

  /** Ces garde-corps redeviennent des murs : rien d'autre ne change. */
  const rendreLesMurs = (lesquels: (w: WallSeg) => boolean) => {
    const { walls } = get();
    const rendus = new Set(walls.filter((w) => estGardeCorps(w) && lesquels(w)).map((w) => w.id));
    if (rendus.size > 0) set({ walls: walls.map((w) => (rendus.has(w.id) ? { ...w, nature: undefined, natureDevinee: undefined } : w)) });
  };

  /** Ce qu'on regarde pour savoir si quelqu'un a retouché une ouverture : tout, sauf où elle est. */
  const etatDeLaBaie = (o: WallSeg) =>
    [o.type, o.modele, segLength(o).toFixed(2), o.height.toFixed(2), o.pivot, o.versExterieur, o.teintePorte, o.volet, o.vantaux, o.placard].join('|');
  /** Les ouvertures que la pièce a reçues en se posant, et que personne n'a retouchées : une teinte choisie compte. */
  const baiesIntactes = (piece: RoomEntry, openings: WallSeg[]): Set<string> => {
    const siennes = (piece.baiesPosees ?? []).map((b) => ({ ...b, o: openings.find((o) => o.id === b.id) }));
    if (siennes.some((b) => !b.o)) return new Set();
    return new Set(siennes.filter((b) => etatDeLaBaie(b.o!) === b.etat).map((b) => b.id));
  };

  const usageDe = (rooms: readonly RoomEntry[], id: string) => {
    const r = rooms.find((x) => x.id === id);
    return roomUse(r?.name ?? '', r?.kind);
  };
  /** Les pièces de part et d'autre de cette ouverture ; une seule : elle donne dehors. */
  const quiElleJoint = (plan: Pick<ReturnType<typeof planDuNiveau>, 'walls' | 'rooms'>, o: WallSeg): string[] => {
    const siens = plan.walls.filter((w) => w.type === 'wall' && perceeDans(o, w, plan.walls)).map((w) => w.id);
    return plan.rooms.filter((r) => r.wallIds?.some((id) => siens.includes(id))).map((r) => r.id);
  };
  /** Va-t-on de l'une à l'autre sans sortir, ni passer par cette porte-là ? */
  const seRejoignent = (de: string, a: string, sauf: string): boolean => {
    const plan = planDuNiveau();
    const sol = solDesMurs(plan.walls);
    const liens = plan.openings.filter((o) => o.id !== sauf && sePasse(o, sol)).map((o) => quiElleJoint(plan, o)).filter((l) => l.length > 1);
    const vus = new Set([de]);
    for (const id of vus) for (const l of liens) if (l.includes(id)) for (const x of l) vus.add(x);
    return vus.has(a);
  };
  /**
   * LA PORTE D'ENTRÉE VA OÙ L'ON ENTRE VRAIMENT (choix 93, voté) : du séjour à
   * l'« Entrée » qu'on ajoute ; d'un WC ou d'une chambre au premier séjour ou
   * couloir. Seulement celle que l'app a posée, et que personne n'a déplacée ni
   * réglée. `'aucune'` : le logement n'en a plus (l'entrée qu'on recolle les refait).
   */
  const entreeACeder = (plan: ReturnType<typeof planDuNiveau>, roomId: string): { id: string; chez: string } | 'aucune' | null => {
    const rang = (r: RoomEntry | undefined) => {
      const u = roomUse(r?.name ?? '', r?.kind);
      return r && estUneEntree(r.name) ? 2 : u === 'circulation' || u === 'sejour' ? 1 : 0;
    };
    const moi = plan.rooms.find((r) => r.id === roomId);
    if (rang(moi) === 0) return null;
    const dehors = plan.openings.filter((o) => o.type === 'door' && !o.placard && quiElleJoint(plan, o).length === 1);
    if (dehors.length === 0) return rang(moi) === 2 && !!moi?.baiesPosees ? 'aucune' : null;
    for (const r of plan.rooms) {
      if (rang(r) >= rang(moi) || estUnBalcon(r.name) || estUnPlacard(r.name)) continue;
      const intactes = baiesIntactes(r, plan.openings);
      const elle = dehors.find((o) => intactes.has(o.id) && quiElleJoint(plan, o)[0] === r.id && !o.regles?.length);
      if (elle) return { id: elle.id, chez: r.id };
    }
    return null;
  };
  /** SA PORTE VERS LA VOISINE, L'ENTRÉE DU LOGEMENT S'IL N'EN A PAS, SA FENÊTRE EN FAÇADE (voir `geometry/baiesDeLaPiece`). */
  const percerLaPiece = (roomId: string, anciennes: readonly WallSeg[] = [], { ecarter = false }: { ecarter?: boolean } = {}) => {
    // Un garde-corps qui la touche n'en est plus un : sa porte vers le balcon s'y perce.
    const bordent = (w: WallSeg) => get().rooms.filter((r) => r.wallIds?.includes(w.id));
    rendreLesMurs((w) => bordent(w).some((r) => r.id === roomId) && bordent(w).length > 1 && bordent(w).some((r) => !estUnBalcon(r.name)));
    rendreLesFenetres();
    const plan = planDuNiveau();
    const usage = (id: string) => usageDe(plan.rooms, id);
    const cede = entreeACeder(plan, roomId);
    // Celles qu'elle avait, et qu'elle garde : le modèle, la teinte, la hauteur ; la largeur si on l'a réglée.
    const portes = anciennes.filter((o) => o.type !== 'window');
    const choix = baiesDeLaPiece({ ...plan, usage, veutLEntree: cede !== null }, roomId, { ecarter });
    if (choix.porte && estUnPlacard(plan.rooms.find((r) => r.id === roomId)?.name)) choix.porte = portesDuPlacard({ ...plan, usage }, choix.porte);
    if (choix.aOuvrir) {
      choix.porte = null;
      ouvrirPourLeBalcon(choix.aOuvrir, roomId);
    }
    const posees: { id: string; etat?: string }[] = [];
    const ecartes = new Map(choix.porte?.ecartes?.map((o) => [o.id, o]));
    dansLeMemeGeste(() => {
      if (ecartes.size > 0) set({ objects: get().objects.map((o) => ecartes.get(o.id) ?? o) });
      for (const b of [choix.porte, choix.entree, choix.fenetre]) {
        if (!b) continue;
        if (b === choix.entree && cede && cede !== 'aucune') {
          // Sans elle, la pièce qui l'avait doit encore s'atteindre : on n'enferme personne.
          if (!seRejoignent(roomId, cede.chez, cede.id)) continue;
          set({
            openings: get().openings.filter((o) => o.id !== cede.id),
            rooms: get().rooms.map((r) => (r.id === cede.chez ? { ...r, baiesPosees: r.baiesPosees?.filter((x) => x.id !== cede.id) } : r)),
          });
        }
        const neuve = get().addOpening(b.mur, b.modele, b.ici);
        if (!neuve) continue;
        const posee = get().openings.find((o) => o.id === neuve)!;
        const elle = posee.type === 'window' ? anciennes.find((o) => o.type === 'window') : portes.shift();
        let o: WallSeg = b.dans ? { ...posee, roomId: b.dans, pivot: b.pivot } : posee;
        // Une porte-fenêtre ne devient pas la porte d'une chambre, ni l'inverse : chacune à sa place.
        if (elle && elle.type === posee.type && !elle.placard === !posee.placard) {
          o = { ...elle, a: posee.a, b: posee.b, yCenter: posee.yCenter - posee.height / 2 + elle.height / 2 + (elle.type === 'window' ? elle.yCenter - elle.height / 2 - (posee.yCenter - posee.height / 2) : 0), roomId: o.roomId, pivot: o.pivot };
          if (elle.versExterieur) delete o.versExterieur;
          delete o.parentId;
          const voulue = elle.regles?.includes('largeur') || elle.type === 'window' ? segLength(elle) : ficheDe(modeleDe(elle, elle.yCenter - elle.height / 2)).largeur;
          const place = porteALaLargeur({ walls: plan.walls, openings: get().openings }, { ...o, id: neuve }, voulue);
          if (place) o = { ...o, ...place };
        }
        set({ openings: get().openings.map((x) => (x.id === neuve ? o : x)) });
        rangerSiBesoin(o.id, { auMieux: true });
        posees.push({ id: o.id, etat: etatDeLaBaie(get().openings.find((x) => x.id === o.id)!) });
      }
    });
    // Ses cotes changées ensuite sont un geste de plus : voir `ouverturePosee`.
    ouverturePosee = null;
    if (ecartes.size > 0) set({ adaptee: { id: roomId, mot: motDesEcartes([...ecartes.values()]) } });
    const avant = get().rooms.find((r) => r.id === roomId)?.baiesPosees;
    if (posees.length === 0 && avant?.length === 0) return;
    set({ rooms: get().rooms.map((r) => (r.id === roomId ? { ...r, baiesPosees: posees } : r)) });
  };

  /** La fenêtre derrière ce balcon devient sa porte-fenêtre : même place, même largeur, sous le même linteau. */
  const ouvrirPourLeBalcon = (id: string, piece: string) => {
    const avant = get().openings.find((o) => o.id === id)!;
    dansLeMemeModele = true;
    try {
      dansLeMemeGeste(() => get().setModeleOuverture(id, 'portefenetre'));
    } finally {
      dansLeMemeModele = false;
    }
    const { type, modele, vantaux, volet, height, yCenter } = avant;
    set({
      openings: get().openings.map((o) => {
        if (o.id !== id) return o;
        // L'app l'a choisie, pas la personne.
        const neuve = { ...o, choisie: avant.choisie, regles: avant.regles };
        return { ...neuve, pourLeBalcon: { id, piece, etat: etatDeLaBaie(neuve), etait: { type, modele, vantaux, volet, height, yCenter } } };
      }),
    });
  };
  /** Le balcon retiré ou glissé plus loin, sa porte-fenêtre donnerait dans le vide : la fenêtre revient, sauf si l'on y a touché. */
  const rendreLesFenetres = () => {
    const { openings, rooms, walls } = get();
    if (!openings.some((o) => o.pourLeBalcon)) return;
    set({
      openings: openings.map((o) => {
        const du = o.pourLeBalcon;
        if (!du) return o;
        const intacte = du.id === o.id && du.etat === etatDeLaBaie(o);
        if (intacte && estUnBalcon(rooms.find((r) => r.id === du.piece)?.name) && quiElleJoint({ walls: walls.filter((w) => niveauDe(w) === niveauDe(o)), rooms }, o).includes(du.piece)) return o;
        return sans(intacte ? { ...o, ...du.etait } : o, 'pourLeBalcon');
      }),
    });
  };

  /** Une cloison arrive dans son ouverture, ou à moins de dix centimètres (son axe). */
  const dansUnAngle = (o: WallSeg, murs: WallSeg[]): boolean => {
    const l = segLength(o) || 1;
    const u = { x: (o.b.x - o.a.x) / l, z: (o.b.z - o.a.z) / l };
    return murs.some(
      (w) =>
        w.type === 'wall' &&
        Math.abs((w.b.x - w.a.x) * u.z - (w.b.z - w.a.z) * u.x) > 0.3 &&
        [w.a, w.b].some((p) => {
          const t = (p.x - o.a.x) * u.x + (p.z - o.a.z) * u.z;
          return Math.abs((p.x - o.a.x) * u.z - (p.z - o.a.z) * u.x) < 0.1 && t > -0.07 && t < l + 0.07;
        }),
    );
  };
  /**
   * RETAILLÉE, LA PIÈCE REVOIT SA PORTE — demande du patron (02/01/2027) : celle
   * que l'app a mise se replace si une meilleure place s'est ouverte ou si la
   * sienne gêne ; celle dont on a réglé la place ou le sens ne bouge pas.
   */
  const revoirLesPortes = (avant: WallSeg[], dejaDit: ReturnType<typeof motsDuGeste>) => {
    const la = get();
    if (la.walls === avant) return;
    const etaient = new Set(avant);
    const change = new Set(la.walls.filter((w) => !etaient.has(w)).map((w) => w.id));
    for (const { id } of la.rooms.filter((r) => r.baiesPosees?.length && r.wallIds?.some((w) => change.has(w)))) {
      const piece = get().rooms.find((r) => r.id === id)!;
      const elle = baiesQuiSuivent(piece, get().openings).find((o) => o.type !== 'window');
      if (!elle || get().openings.some((o) => o.id !== elle.id && o.type !== 'window' && piece.baiesPosees!.some((b) => b.id === o.id))) continue;
      const plan = planDuNiveau();
      const sansElle = { ...plan, openings: plan.openings.filter((o) => o.id !== elle.id) };
      const usage = (q: string) => {
        const x = plan.rooms.find((y) => y.id === q);
        return roomUse(x?.name ?? '', x?.kind);
      };
      const choix = baiesDeLaPiece({ ...sansElle, usage }, id, { deja: elle });
      if (!choix.porte) continue;
      if (choix.deja && !estUnPlacard(piece.name)) {
        // À la même place, elle s'ouvre peut-être mieux dans l'autre sens.
        const mur = plan.walls.find((w) => w.id === choix.porte!.mur)!;
        const memeSens = (elle.b.x - elle.a.x) * (mur.b.x - mur.a.x) + (elle.b.z - elle.a.z) * (mur.b.z - mur.a.z) > 0;
        const pivot = choix.porte.pivot && !memeSens ? (choix.porte.pivot === 'a' ? 'b' : 'a') : choix.porte.pivot;
        if (bat(elle) && choix.porte.dans && !elle.versExterieur && (elle.roomId !== choix.porte.dans || (elle.pivot ?? 'a') !== pivot))
          set({ openings: get().openings.map((o) => (o.id === elle.id ? { ...o, roomId: choix.porte!.dans, pivot } : o)) });
        continue;
      }
      const autres = piece.baiesPosees!.filter((b) => b.id !== elle.id);
      // Elle relie toujours les deux mêmes pièces : sinon, elle reste où elle est. Coincée
      // dans un angle, elle n'y peut rester : vers une autre pièce alors, mais jamais dehors.
      const reliait = quiElleJoint(plan, elle).sort().join('|');
      const coincee = dansUnAngle(elle, plan.walls);
      const { openings, rooms } = get();
      set({ openings: openings.filter((o) => o.id !== elle.id) });
      percerLaPiece(id, [elle]);
      const siennes = new Set(get().rooms.find((r) => r.id === id)?.baiesPosees?.map((b) => b.id));
      const convient = (o: WallSeg) => {
        const joint = quiElleJoint(planDuNiveau(), o).sort();
        return coincee ? joint.length > 1 : joint.join('|') === reliait;
      };
      if (reliait.includes('|') && !get().openings.some((o) => siennes.has(o.id) && o.type !== 'window' && convient(o))) {
        set({ openings, rooms });
        continue;
      }
      const voisine = (ids: readonly string[]) => ids.find((q) => q !== id);
      const sonNom = (q?: string) => plan.rooms.find((r) => r.id === q)?.name ?? '';
      const chezQui = voisine(quiElleJoint(planDuNiveau(), get().openings.find((o) => siennes.has(o.id) && o.type !== 'window') ?? elle));
      if (reliait.includes('|') && chezQui && !reliait.includes(chezQui)) astuce([motsDuGeste() === dejaDit ? '' : motsDuGeste()?.texte, porteQuiPasse(piece.name, sonNom(chezQui))].filter(Boolean).join(' '), { icone: 'murs', famille: 'historique' });
      set({ rooms: get().rooms.map((x) => (x.id === id ? { ...x, baiesPosees: [...(x.baiesPosees ?? []), ...autres.filter((b) => !x.baiesPosees?.some((y) => y.id === b.id))] } : x)) });
    }
  };
  const avecSaPorte =
    <A extends unknown[]>(geste: (...args: A) => void) =>
    (...args: A) => {
      const { walls } = get();
      const dejaDit = motsDuGeste();
      geste(...args);
      revoirLesPortes(walls, dejaDit);
    };

  /*
    UN BALCON EN EST UN DÈS QU'IL EXISTE — un débutant l'a créé « Sur mesure »,
    nommé « Balcon » d'emblée : quatre murs de 2,50 m et une porte de chambre.
    Le garde-corps ne venait qu'au renommage. Posé, tracé, copié ou renommé, il
    passe donc par ici, à la FIN du geste : accroché, on sait ce qui est dehors.
    Seuls les murs tracés à la main changent (voir `gardecorps`) : un mur que le
    scan a vu existe. Et la pièce qui s'accole à un garde-corps posé par l'app
    retrouve un mur ; il n'en reste jamais un entre deux pièces.
  */
  const habillerLesBalcons = (avant: RoomEntry[]) => {
    const etait = new Map(avant.map((r) => [r.id, r]));
    const bordaitAvant = new Set(avant.flatMap((r) => r.wallIds ?? []));
    const enBalcon = (r: RoomEntry) => estUnBalcon(r.name) && !estUnBalcon(etait.get(r.id)?.name);
    const redevient = (r: RoomEntry) => !estUnBalcon(r.name) && estUnBalcon(etait.get(r.id)?.name);
    for (const r of get().rooms) {
      if (!enBalcon(r) && !redevient(r)) continue;
      const siens = new Set(r.wallIds);
      if (redevient(r)) rendreLesMurs((w) => siens.has(w.id) && !!w.natureDevinee);
      // Sa porte d'avant, si c'est l'app qui l'avait mise, laisse la place à la bonne ; celle d'un relevé existe.
      const aElle = [...siens].filter((id) => !get().rooms.some((x) => x.id !== r.id && x.wallIds?.includes(id)));
      const dessine = aElle.length > 0 && !aElle.some(duReleve);
      const intactes = new Set(etait.has(r.id) ? baiesQuiSuivent(r, get().openings).filter((o) => !o.regles).map((o) => o.id) : []);
      const aRefaire = intactes.size > 0 || (redevient(r) && get().openings.some((o) => o.pourLeBalcon?.piece === r.id)) || (enBalcon(r) && dessine && !r.baiesPosees);
      if (!aRefaire) continue;
      if (intactes.size > 0) set({ openings: get().openings.filter((o) => !intactes.has(o.id)) });
      percerLaPiece(r.id);
    }
    // Ce qui borde maintenant une vraie pièce est un mur ; ce qu'un balcon vient de découvrir, un garde-corps.
    const { rooms } = get();
    if (!rooms.some((r) => estUnBalcon(r.name))) return;
    const bordsDedans = (toutes: RoomEntry[]) => new Set(toutes.filter((r) => !estUnBalcon(r.name)).flatMap((r) => r.wallIds ?? []));
    const [dedans, dedansAvant] = [bordsDedans(rooms), bordsDedans(avant)];
    rendreLesMurs((w) => dedans.has(w.id) && (!!w.natureDevinee || !dedansAvant.has(w.id)));
    const gardes = new Set(get().walls.filter((w) => estGardeCorps(w) && w.natureDevinee).map((w) => w.id));
    const accolee = (r: RoomEntry | undefined, toutes: RoomEntry[]) => !!r?.wallIds?.some((id) => toutes.some((x) => x.id !== r.id && x.wallIds?.includes(id)));
    /*
      Accroché ou décroché, tout son tour se relit ; et une loggia seule n'a pas
      de face au vide : on ne la connaît que quand elle touche le logement.
      « Garder le mur » a retiré tous les garde-corps posés : on n'y revient pas.
    */
    const aRelire = (r: RoomEntry) =>
      etait.has(r.id) &&
      ((/loggia/i.test(r.name) && !accolee(etait.get(r.id), avant)) ||
        (!!r.wallIds?.some((id) => gardes.has(id)) &&
          (accolee(r, rooms) !== accolee(etait.get(r.id), avant) || r.wallIds!.some((id) => !bordaitAvant.has(id)))));
    // Le mur de la façade qu'il emporte en s'en allant n'est que sa copie : sa nature ne compte plus.
    const copie = (r: RoomEntry, w: WallSeg) => etait.has(r.id) && !bordaitAvant.has(w.id.split('#')[0]);
    const st = get();
    const bords = new Set(
      st.rooms
        .filter((r) => estUnBalcon(r.name) && (enBalcon(r) || aRelire(r)))
        .flatMap((r) => bordsDuBalcon(st, r.id).filter((w) => !duReleve(w.id) && (!w.nature || w.natureDevinee || copie(r, w))))
        .map((w) => w.id),
    );
    if (bords.size > 0) set({ walls: st.walls.map((w) => (bords.has(w.id) && !estGardeCorps(w) ? { ...w, nature: 'gardecorps', natureDevinee: true } : w)) });
  };
  /** « Changer la porte » lui donne aussi sa largeur : elle ne se range qu'après. */
  let dansLeMemeModele = false;
  let creationEnCours = 0;
  /** Un geste qui crée, nomme ou déplace une pièce : ses balcons sont des balcons. */
  const avecSesBalcons =
    <A extends unknown[], R>(geste: (...args: A) => R) =>
    (...args: A): R => {
      if (creationEnCours > 0) return geste(...args);
      const { rooms, walls } = get();
      creationEnCours++;
      try {
        const rendu = geste(...args);
        // Glissée près du logement sans s'y souder, une loggia ne change que de murs : elle a pourtant sa face au vide.
        if (get().rooms !== rooms || (get().walls !== walls && rooms.some((r) => estUnBalcon(r.name)))) dansLeMemeGeste(() => habillerLesBalcons(rooms));
        rendreLesFenetres();
        return rendu;
      } finally {
        creationEnCours--;
      }
    };

  return {
    screen: 'home',
    diagnosticId: null,
    supported: null,
    scanning: false,
    brouillon: null,
    choixGarde: null,
    paused: false,
    processing: false,
    error: null,
    interruption: null,
    chercheLaPieceDAvant: false,
    mursDouteux: 0,
    murDouteux: null,
    murValideA: 0,
    trouContour: 0,
    complementEnCours: false,
    cleDuReleve: null,
    passagesNatifs: null,
    piecesEcartees: [],
    piecesACote: [],
    passagesDuPlanOuvert: () => {
      const st = get();
      const p = st.passagesNatifs;
      return !!p && !!st.cleDuReleve && p.cle === st.cleDuReleve && p.niveau === st.niveauCourant;
    },
    wallCount: 0,
    objectCount: 0,
    doorCount: 0,
    windowCount: 0,
    modelPath: null,
    scanName: '',
    client: '',
    address: '',
    currentSaveId: null,
    pendingJoin: null,
    ecarte: null,
    photos: [],
    ceiling: [],
    notes: [],
    mesures: [],
    existant: null,
    reperes: null,
    planVierge: false,
    dirty: false,
    adaptee: null,
    resultOrigin: 'scan',
    rooms: [],
    walls: [],
    openings: [],
    objects: [],
    fixtures: [],
    north: null,
    canUndo: false,
    canRedo: false,
    traceEnCours: null,
    saves: [],
    savesCharges: false,
    lectureEnCours: false,
    plansIllisibles: [],
    folders: [],
    themePref: 'system',
    accentPref: ACCENT_DEFAUT,
    iconePref: ICONE_DEFAUT,
    showOpeningColors: false,

    setThemePref: (themePref) => {
      set({ themePref });
      AsyncStorage.setItem(THEME_KEY, themePref).catch(() => {});
    },

    /**
     * CHOISIT LA TEINTE D'ACCENT.
     *
     * Une clé inconnue est REFUSÉE plutôt que posée : elle ressortirait à
     * chaque démarrage, l'app retomberait silencieusement sur le bleu, et le
     * réglage montrerait un choix qui n'a aucun effet.
     */
    setAccentPref: (cle) => {
      const sain = estUnAccent(cle) ? cle : ACCENT_DEFAUT;
      set({ accentPref: sain });
      AsyncStorage.setItem(ACCENT_KEY, sain).catch(() => {});
    },

    /**
     * CHOISIT L'ICÔNE DE L'APPLICATION.
     *
     * Le réglage est posé TOUT DE SUITE, sans attendre le système : la
     * pastille se marque à l'instant du doigt, et l'alerte d'iOS arrive
     * par-dessus. Si le système refuse — un contexte où les icônes
     * alternatives n'existent pas —, on revient à l'origine plutôt que de
     * montrer un réglage qui ne correspond à rien sur l'écran d'accueil.
     */
    setIconePref: (cle) => {
      const sain = estUneIcone(cle) ? cle : ICONE_DEFAUT;
      set({ iconePref: sain });
      AsyncStorage.setItem(ICONE_KEY, sain).catch(() => {});
      poserIcone(sain).then((pose) => {
        if (!pose && sain !== ICONE_DEFAUT) {
          set({ iconePref: ICONE_DEFAUT });
          AsyncStorage.setItem(ICONE_KEY, ICONE_DEFAUT).catch(() => {});
        }
      });
    },

    setShowOpeningColors: (showOpeningColors) => {
      set({ showOpeningColors });
      AsyncStorage.setItem(COLORS_KEY, showOpeningColors ? '1' : '0').catch(() => {});
    },

    showFurniture: true,
    setShowFurniture: (showFurniture) => {
      set({ showFurniture });
      AsyncStorage.setItem(FURNITURE_KEY, showFurniture ? '1' : '0').catch(() => {});
    },

    devis: null,

    /*
      LE MODÈLE S'OUVRE SUR LE BÂTI — relevé du patron : « sur la vue 3D de
      base au scan, on coche les boutons pour afficher les meubles et les
      murs seulement, le reste reste décoché ».

      Les surfaces teintées, le plafond, les repères et les cotes répondent
      chacun à une question précise ; allumés d'office, ils couvrent ce
      qu'on vient regarder — la maçonnerie et ce qu'il y a dedans.
    */
    showSurfaces: true,
    show3DSurfaces: false,
    setShow3DSurfaces: (show3DSurfaces) => set({ show3DSurfaces }),
    setShowSurfaces: (showSurfaces) => {
      set({ showSurfaces });
      AsyncStorage.setItem(SURFACES_KEY, showSurfaces ? '1' : '0').catch(() => {});
    },
    showSol: true,
    setShowSol: (showSol) => set({ showSol }),
    showNotes: true,
    setShowNotes: (showNotes) => set({ showNotes }),
    showPhotos: true,
    setShowPhotos: (showPhotos) => set({ showPhotos }),
    showGrille: false,
    setShowGrille: (showGrille) => set({ showGrille }),
    showReperesBaies: false,
    setShowReperesBaies: (showReperesBaies) => set({ showReperesBaies }),

    showTextures: false,
    // L'écorché d'office (voir `CALQUES_DE_BASE`) : les murs qui font face
    // s'effacent. Les murs pleins restent à un appui, pour juger le bâti.
    solidWalls: false,
    toggleSolidWalls: () => set({ solidWalls: !get().solidWalls }),
    hautDesMursNoir: true,
    setHautDesMursNoir: (hautDesMursNoir) => {
      set({ hautDesMursNoir });
      AsyncStorage.setItem(HAUT_DES_MURS_KEY, hautDesMursNoir ? '1' : '0').catch(() => {});
    },
    setShowTextures: (showTextures) => {
      set({ showTextures });
      AsyncStorage.setItem(TEXTURES_KEY, showTextures ? '1' : '0').catch(() => {});
    },

    setRoomName: avecSesBalcons<Parameters<ScanState['setRoomName']>, void>((roomId, name) => {
      pushHistory(`roomName:${roomId}`);
      const rooms = get().rooms.map((r) =>
        r.id === roomId
          ? { ...r, name: couperLeNom(name.trim(), NOM_PIECE_MAX) }
          : r,
      );
      set({
        rooms,
        ...nomQuiSuit(rooms),
        dirty: true,
      });
    }),

    /**
     * PEINDRE LES MURS D'UNE PIÈCE.
     *
     * Un seul geste, annulable comme les autres. La clé s'enregistre avec
     * le dossier ; `null` retire la peinture, et le mur retrouve la teinte
     * que le scan lui avait relevée — ou le blanc du dessin.
     */
    /*
      UNE TEINTE, UN GESTE — revue « Hugo » : la clé portait « : », la marque
      des gestes continus ; deux teintes choisies en moins d'une seconde
      fusionnaient, et « Annuler » sautait la première.
    */
    setRoomPeinture: (roomId, cle) => {
      const st = get();
      const piece = st.rooms.find((r) => r.id === roomId);
      if (!piece || (piece.peinture ?? null) === cle) return;
      pushHistory(`peinture-${roomId}`);
      set({
        rooms: st.rooms.map((r) =>
          r.id === roomId
            ? cle
              ? { ...r, peinture: cle }
              // Le champ s'EFFACE plutot que de valoir « null » : un
              // dossier relu ne doit pas avoir deux facons de dire
              // « jamais peinte ».
              : (({ peinture: _retiree, ...reste }) => reste)(r)
            : r,
        ),
        dirty: true,
      });
    },

    /*
      L'HABILLAGE — relevé du patron, point 9 de la réflexion « grand
      public » : le sol, un mur d'accent, la couleur d'un meuble. Mêmes
      règles que la peinture : annulable, et le champ s'EFFACE plutôt que de
      valoir « null ».
    */
    /*
      UN SOL DU NUANCIER PORTE SA TEINTE — il retire la teinte libre : sans
      quoi « Noyer » choisi après une teinte libre ne changerait rien à
      l'écran.
    */
    setRoomSol: (roomId, cle) => get().setSolDesPieces([roomId], cle),

    setSolDesPieces: (roomIds, cle) => {
      const st = get();
      const vise = new Set(roomIds);
      const change = st.rooms.some((r) => vise.has(r.id) && ((r.sol ?? null) !== cle || !!r.solTeinte));
      if (!change) return;
      pushHistory(roomIds.length === 1 ? `sol-${roomIds[0]}` : 'sol-pieces');
      set({
        rooms: st.rooms.map((r) => {
          if (!vise.has(r.id)) return r;
          const reste = { ...r };
          delete reste.sol;
          delete reste.solTeinte;
          return cle ? { ...reste, sol: cle } : reste;
        }),
        dirty: true,
      });
    },

    setRoomSolTeinte: (roomId, hex) => get().setSolTeinteDesPieces([roomId], hex),

    /*
      LA TEINTE LIBRE DU SOL — un geste, annulable, sur une pièce ou sur tout
      le logement. La matière (`sol`) ne bouge pas ; le champ s'EFFACE plutôt
      que de valoir « null », comme les autres.
    */
    setSolTeinteDesPieces: (roomIds, hex) => {
      const st = get();
      const vise = new Set(roomIds);
      const propre = hex && /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex.toUpperCase() : null;
      if (hex && !propre) return;
      const change = st.rooms.some((r) => vise.has(r.id) && (r.solTeinte ?? null) !== propre);
      if (!change) return;
      pushHistory(roomIds.length === 1 ? `sol-teinte-${roomIds[0]}` : 'sol-teinte-pieces');
      set({
        rooms: st.rooms.map((r) => {
          if (!vise.has(r.id)) return r;
          const reste = { ...r };
          delete reste.solTeinte;
          return propre ? { ...reste, solTeinte: propre } : reste;
        }),
        dirty: true,
      });
    },

    /* « Tout le logement » : la même peinture partout, UN « Annuler ». */
    setPeintureDesPieces: (roomIds, cle) => {
      if (roomIds.length === 1) {
        get().setRoomPeinture(roomIds[0], cle);
        return;
      }
      const st = get();
      const vise = new Set(roomIds);
      const change = st.rooms.some((r) => vise.has(r.id) && (r.peinture ?? null) !== cle);
      if (!change) return;
      pushHistory('peinture-pieces');
      set({
        rooms: st.rooms.map((r) => {
          if (!vise.has(r.id)) return r;
          const reste = { ...r };
          delete reste.peinture;
          return cle ? { ...reste, peinture: cle } : reste;
        }),
        dirty: true,
      });
    },

    /*
      UNE AMBIANCE, UN GESTE — les murs et le sol de chaque pièce visée
      changent ensemble, et « Annuler » les rend ensemble (deux entrées par
      pièce, sinon : quatre appuis pour défaire une ambiance sur deux pièces).
    */
    appliquerAmbiance: (roomIds, peinture, sol, gardentLeurSol) => {
      const suite = avecLAmbiance(get(), roomIds, peinture, sol, gardentLeurSol);
      if (!suite) return;
      pushHistory('ambiance');
      set({ ...suite, dirty: true });
    },

    setMurAccent: (roomId, wallId, cle) => get().setMursAccent(roomId, [wallId], cle),

    setMursAccent: (roomId, wallIds, cle) => {
      const st = get();
      const piece = st.rooms.find((r) => r.id === roomId);
      if (!piece || wallIds.every((id) => (piece.accents?.[id] ?? null) === cle)) return;
      pushHistory(`accent-${roomId}-${wallIds.join('+')}`);
      set({
        rooms: st.rooms.map((r) => {
          if (r.id !== roomId) return r;
          const accents = { ...(r.accents ?? {}) };
          for (const id of wallIds) {
            delete accents[id];
            if (cle) accents[id] = cle;
          }
          if (Object.keys(accents).length > 0) return { ...r, accents };
          // Plus aucun mur d'accent : le champ s'efface, comme la peinture.
          return (({ accents: _vides, ...reste }) => reste)(r);
        }),
        dirty: true,
      });
    },

    setObjectTeinte: (objectId, hex) => {
      const st = get();
      const meuble = st.objects.find((o) => o.id === objectId);
      if (!meuble || ((meuble.teinte ?? null) === hex && (hex || !meuble.accord))) return;
      pushHistory(`teinte-${objectId}`);
      set({
        objects: st.objects.map((o) => {
          if (o.id !== objectId) return o;
          const reste = sans(o, 'teinte', 'accord');
          // « D'origine », choisi : aucune ambiance n'y touche plus.
          return hex ? { ...reste, teinte: hex } : { ...reste, accord: null };
        }),
        dirty: true,
      });
    },

    /**
     * CALER UNE PHOTO SUR L'ÉLÉVATION DE SON MUR.
     *
     * Le calage est BORNÉ à l'entrée : ce qui s'enregistre doit être sain.
     * Un calage aberrant écrit dans le dossier ressort tel quel à la
     * réouverture, et le garde-fou du dessin n'aurait plus rien à corriger
     * si personne ne retouche la photo.
     *
     * Un calage de repérage n'entre PAS dans l'historique d'annulation : on
     * le règle au doigt, en continu, et vingt points de reprise pour un
     * geste rendraient le bouton « Annuler » inutilisable.
     */
    setPhotoCalage: (photoId, calage) => {
      const st = get();
      if (!st.photos.some((p) => p.id === photoId)) return;
      const sain = calage ? bornerCalage(calage) : null;
      const neutre =
        !sain ||
        (sain.dx === CALAGE_NEUTRE.dx &&
          sain.dy === CALAGE_NEUTRE.dy &&
          sain.k === CALAGE_NEUTRE.k);
      set({
        photos: st.photos.map((p) => {
          if (p.id !== photoId) return p;
          // Une photo du scan recalée à la main n'est plus « à l'échelle » :
          // c'est l'œil qui l'a posée, et l'établi le dira.
          if (p.auto) return { ...p, calage: sain ?? CALAGE_NEUTRE, calageManuel: true };
          // Le champ s'EFFACE au neutre : une photo jamais calée et une
          // photo remise à neuf se relisent pareil.
          if (neutre) {
            const copie = { ...p };
            delete copie.calage;
            return copie;
          }
          return { ...p, calage: sain };
        }),
        dirty: true,
      });
    },

    moveRoom: sansTraceSiRien(avecSesBalcons(rangeApres<Parameters<ScanState['moveRoom']>, void>((roomId, dx, dz, aimant = true) => {
      if (!sontFinis(dx, dz)) return;
      const lu = get();
      const piece = lu.rooms.find((r) => r.id === roomId);
      if (!piece) return;
      // La porte et la fenêtre qu'elle a reçues en se posant se refont à sa nouvelle place.
      const suivent = aimant && Math.hypot(dx, dz) > 0.01 ? baiesQuiSuivent(piece, lu.openings) : [];
      const partent = new Set(suivent.map((o) => o.id));
      const st = partent.size > 0 ? { ...lu, openings: lu.openings.filter((o) => !partent.has(o.id)) } : lu;
      // Celles que l'iPhone a relevées d'un même morceau vont ensemble (voir `poseesEnsemble`).
      const groupe = new Set(poseesEnsemble(st.rooms, roomId));
      const aMoi = new Set(
        st.rooms
          .filter((r) => groupe.has(r.id))
          .flatMap((r) => r.wallIds ?? st.walls.filter((w) => roomOf(w) === r.id).map((w) => w.id)),
      );
      if (aMoi.size === 0) return;

      /*
        DÉPLACER UNE PIÈCE MITOYENNE LA DÉTACHE.

        Le déplacement refusait tout net dès qu'un mur était partagé.
        Depuis que l'ajout accole toujours la nouvelle pièce, cela revenait
        à ne plus pouvoir en déplacer AUCUNE. Et laisser passer le geste tel
        quel serait pire : le mur mitoyen appartient aussi à la voisine, le
        tirer déchirerait son contour.

        La cloison se DÉDOUBLE donc — la pièce déplacée emporte sa copie, la
        voisine garde la sienne et ne bouge pas d'un millimètre. C'est ce qui
        arrive quand on décolle deux boîtes qui se touchaient, et c'est
        exactement l'inverse de la soudure qui les recollera.

        L'appareillage, lui, reste sur l'original : il est posé sur la
        maçonnerie qui n'a pas bougé.
      */
      const mitoyens = st.walls.filter(
        (w) =>
          aMoi.has(w.id) &&
          st.rooms.some(
            (r) => !groupe.has(r.id) && (r.wallIds ?? []).includes(w.id),
          ),
      );
      let murs = st.walls;
      let pieces = st.rooms;
      let mesMurs = aMoi;
      /** La copie d'une cloison → celle dont elle vient. */
      let origines = new Map<string, string>();
      if (mitoyens.length > 0) {
        const graine = marqueNeuve();
        const copies = mitoyens.map((w, i) => ({
          ...w,
          id: `mur-${graine}-${i}`,
          // À celle du groupe qui le bordait : c'est elle qui dit où est son dedans.
          roomId: st.rooms.find((r) => groupe.has(r.id) && r.wallIds?.includes(w.id))?.id ?? roomId,
        }));
        const remap = new Map(mitoyens.map((w, i) => [w.id, copies[i].id]));
        origines = new Map(mitoyens.map((w, i) => [copies[i].id, w.id]));
        mesMurs = new Set([...aMoi].map((id) => remap.get(id) ?? id));
        murs = decollerDuReleve([...st.walls, ...copies], mesMurs, new Set(copies.map((w) => w.id)));
        pieces = st.rooms.map((r) =>
          groupe.has(r.id) && r.wallIds
            ? { ...r, wallIds: r.wallIds.map((id) => remap.get(id) ?? id) }
            : r,
        );
      }

      /*
        L'AIMANT AU LÂCHER, ET SUR LES DEUX AXES — revues « Sophie » et
        « Théo ». Appliqué à chaque image d'un glisser, il ramenait la pièce
        à chaque petit pas : un glissement lent d'un mètre ne la bougeait pas
        d'un centimètre. Et il ne rattrapait qu'un écart, le plus petit : il
        restait cinq centimètres de décalage sur l'autre axe. Il ne cherche
        qu'à SON niveau (revue « Léa » : l'étage se soudait au rez-de-chaussée).
      */
      const niveau = niveauDe(piece);
      const cale = aimant === true ? rattraper(murs, pieces, mesMurs, groupe, niveau, { x: dx, z: dz }) : { x: 0, z: 0 };
      const ddx = dx + cale.x;
      const ddz = dz + cale.z;

      /**
       * PUIS LA SOUDURE : deux murs superposés n'en font plus qu'un.
       *
       * L'aimant colle la pièce contre sa voisine — et laisse DEUX
       * maçonneries au même endroit, l'une à la nouvelle pièce, l'autre à
       * l'ancienne. Sur le dessin ça ne se voit pas ; dans le métré, si :
       * la cloison est comptée deux fois, et le dossier ment d'un mur.
       *
       * On soude donc : le mur déplacé disparaît, et la pièce récupère celui
       * qui était déjà là, sans rien perdre de ses cotes (voir `accrocher`).
       * Le mitoyen appartient alors aux deux, comme une cloison de vrai
       * logement — et l'appareillage qu'il portait le suit.
       */
      pushHistory(`moveRoom:${roomId}`);
      const deplaces = murs.map((w) =>
        mesMurs.has(w.id)
          ? {
              ...w,
              a: { x: w.a.x + ddx, z: w.a.z + ddz },
              b: { x: w.b.x + ddx, z: w.b.z + ddz },
            }
          : w,
      );
      const accroche = aimant ? accrocher(deplaces, pieces, mesMurs, groupe, niveau) : null;
      /*
        ET LA COUPE QU'ELLE LAISSE SE RECOLLE — relevé du patron (01/01/2027) :
        la porte posée sur ce mur y naissait à 39 cm. Là d'où elle part, et chez
        elle, là où les cloisons de ses voisines arrivaient.
      */
      const recolle =
        accroche &&
        recollerApresRetrait(
          accroche.walls,
          accroche.rooms,
          [...st.walls.filter((w) => aMoi.has(w.id)), ...accroche.etires.filter((w) => mesMurs.has(w.id))],
          unSeulMur((id) => origines.get(soucheDuMur(id)) ?? id),
        );
      const soude = recolle ? tenues(murs, recolle) : { walls: deplaces, rooms: pieces };
      const etires = accroche?.etires ?? deplaces;
      // Accrochée, elle a sa place, et celles de son passage avec elle : plus tard écartée, on ne la réclame pas.
      const attend = new Set(piecesAPlacer(soude.rooms).map((r) => r.id));
      const enBloc = [...groupe].some((id) => !attend.has(id)) ? groupe : new Set<string>();
      const placees = tenirPourPlacees(soude.rooms, new Set(soude.rooms.map((r) => r.id).filter((id) => enBloc.has(id) || !attend.has(id))));
      // Les menuiseries de ces murs suivent, sinon elles restent en l'air.
      const suiveuses = new Set<string>();
      const portees = st.openings.map((o) => {
        /*
          SA PORTE, PAS CELLE DU VOISIN — tour 3 : glisser la chambre le long
          du salon emportait la porte du salon, à trente centimètres de là.
          Une baie suit le mur dont elle est le plus près.
        */
        const proche = nearestWall(o, murs.filter((w) => mesMurs.has(w.id)));
        const ailleurs = nearestWall(o, murs.filter((w) => !mesMurs.has(w.id)));
        if (proche.dist >= 0.4 || proche.dist >= ailleurs.dist || niveauDe(o) !== niveauDe(piece)) return o;
        suiveuses.add(o.id);
        // Son mur a rejoint celui de la voisine, à une épaisseur de là : elle aussi.
        const plus = accroche?.decales.get(proche.id ?? '') ?? { x: 0, z: 0 };
        return {
          ...o,
          a: { x: o.a.x + ddx + plus.x, z: o.a.z + ddz + plus.z },
          b: { x: o.b.x + ddx + plus.x, z: o.b.z + ddz + plus.z },
        };
      });
      /*
        UNE PORTE, PAS DEUX : vue depuis chaque pièce, celle de la cloison
        commune restait en double une fois la pièce recollée. Deux portes d'un
        même mur ne se chevauchent pas : on garde celle qui était déjà là.
      */
      const communs = aimant
        ? soude.walls.filter((w) => soude.rooms.filter((x) => x.wallIds?.includes(w.id)).length > 1)
        : [];
      const milieuDe = (o: WallSeg) => ({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 });
      const openings = portees.filter((o) => {
        if (!suiveuses.has(o.id) || nearestWall(o, communs).dist > 0.15) return true;
        const m = milieuDe(o);
        return !portees.some((v) => {
          const q = milieuDe(v);
          return !suiveuses.has(v.id) && v.type === o.type && niveauDe(v) === niveauDe(o) && Math.hypot(m.x - q.x, m.z - q.z) < (segLength(o) + segLength(v)) / 2 - 0.05;
        });
      });
      set({
        walls: soude.walls,
        rooms: placees,
        // L'appareillage d'un mur soudé passe sur le mur conservé, par sa position —
        // et d'abord sur le sien, qui s'est prolongé : à un coin, un autre était plus près.
        fixtures: surLesMorceaux(etires, soude.walls, surLeSien(deplaces, etires, st.fixtures, reprojectFixtures), reprojectFixtures),
        photos: surLesMorceaux(etires, soude.walls, surLeSien(deplaces, etires, st.photos, reprojectAnchors), reprojectAnchors),
        // Et la porte dont le mur s'est soudé à un plus court y rentre.
        openings: ouverturesAuMur(st.walls, soude.walls, st.openings, openings),
        // Le mobilier et le plafond de la pièce voyagent avec elle.
        objects: st.objects.map((o) =>
          groupe.has(roomOf(o) ?? '')
            ? {
                ...o,
                transform: o.transform.map((v, i) =>
                  i === 12 ? v + ddx : i === 14 ? v + ddz : v,
                ),
              }
            : o,
        ),
        ceiling: st.ceiling.map((cl) =>
          groupe.has(cl.roomId ?? '')
            ? avecSaTrace(cl, (p) => ({ x: p.x + ddx, z: p.z + ddz }))
            : cl,
        ),
        /*
          ET SES NOTES, ET SES COTES À LA RÈGLE — agent testeur PLAN 2D : la
          pièce partait avec ses meubles et son plafond, mais « tableau à
          remplacer » restait au milieu de l'ancienne place, et la cote prise
          d'un mur à l'autre flottait dans le vide. Ce qui est DANS la pièce
          (une note ; une cote dont les deux bouts y sont, murs compris) la
          suit.
        */
        ...(() => {
          if (st.notes.length === 0 && st.mesures.length === 0) return {};
          const contours = roomParts(
            murs.filter((w) => mesMurs.has(w.id)),
            pieces.filter((r) => groupe.has(r.id)).map((r) => (r.id === roomId && !r.wallIds ? { ...r, wallIds: [...mesMurs] } : r)),
          )
            .map((p) => p.surface?.pts ?? [])
            .filter((c) => c.length >= 3);
          if (contours.length === 0) return {};
          const n = niveauDe(piece);
          const auSol = (q: Pt) => contours.some((c) => pointInPolygon(q, c));
          const dedans = (q: Pt) =>
            auSol(q) || contours.some((c) => c.some((p, i) => pointOnSeg(q, p, c[(i + 1) % c.length]).dist < 0.25));
          const glisse = (q: Pt): Pt => ({ x: q.x + ddx, z: q.z + ddz });
          return {
            notes: st.notes.map((x) => (niveauDe(x) === n && auSol(x.at) ? { ...x, at: glisse(x.at) } : x)),
            mesures: st.mesures.map((x) =>
              niveauDe(x) === n && dedans(x.a) && dedans(x.b) ? { ...x, a: glisse(x.a), b: glisse(x.b) } : x,
            ),
          };
        })(),
        dirty: true,
      });
      /*
        LA PORTE ET LA FENÊTRE VIENNENT À L'ACCROCHAGE (choix 50, cas 1) : pour
        elle, et pour celle qui attendait à côté et qu'on vient de rejoindre.
      */
      if (!aimant) return;
      const bords = (r: RoomEntry) => r.wallIds ?? [];
      for (const r of get().rooms) {
        if (!r.baiesPosees || (r.baiesPosees.length > 0 && (r.id !== roomId || partent.size === 0))) continue;
        if (r.id !== roomId && !bords(r).some((id) => bords(get().rooms.find((x) => x.id === roomId)!).includes(id))) continue;
        percerLaPiece(r.id, r.id === roomId ? suivent : []);
      }
      // Une pièce entière : l'accroche a dit quels murs gardent leurs cotes relevées, à un ou deux
      // centimètres d'un autre. Seul ce qui est pile au même endroit se fond.
    }, 'pile'))),

    laisserOuElleEst: () => {
      const { rooms } = get();
      const placees = tenirPourPlacees(rooms, new Set(piecesAPlacer(rooms).map((r) => r.id)));
      if (placees === rooms) return;
      pushHistory('laisserOuElleEst');
      set({ rooms: placees, dirty: true });
    },

    removeRoom: (roomId) => {
      const st = get();
      if (st.rooms.length <= 1) return;
      pushHistory('removeRoom');
      const gone = st.rooms.find((r) => r.id === roomId);
      // Une pièce retirée d'un plan scanné ne revient pas au passage suivant.
      const contour = st.cleDuReleve ? roomParts(st.walls, st.rooms).find((p) => p.roomId === roomId)?.surface?.pts : null;
      // Posée à côté, elle ne se réunit déjà plus (voir `passagesNatifs.ecartes`), et sa place n'était pas la sienne.
      const aCote = marquesDe(st.passagesNatifs).some((m) => roomId.includes(`-${m}`));
      if (st.cleDuReleve && contour && contour.length >= 3 && !aCote) {
        set({
          piecesEcartees: [
            ...st.piecesEcartees,
            {
              cle: st.cleDuReleve,
              niveau: niveauDe(gone),
              contour: contour.map((q) => ({ ...q })),
              ...(st.passagesNatifs?.trajet !== undefined ? { trajet: st.passagesNatifs.trajet } : {}),
            },
          ],
        });
      }
      const restantes = st.rooms.filter((r) => r.id !== roomId);
      // Un refend borde deux pièces : il ne part que si plus aucune autre
      // pièce ne s'appuie dessus.
      const stillUsed = new Set(restantes.flatMap((r) => r.wallIds ?? []));
      const doomed = new Set(
        gone?.wallIds
          ? gone.wallIds.filter((id) => !stillUsed.has(id))
          : st.walls.filter((w) => roomOf(w) === roomId).map((w) => w.id),
      );
      const debout = st.walls.filter((w) => !doomed.has(w.id));
      // La façade qu'elle avait coupée redevient un seul mur, et une seule cote.
      const { walls, rooms } = recollerApresRetrait(
        debout,
        restantes,
        st.walls.filter((w) => doomed.has(w.id)),
        unSeulMur(),
      );
      const dansLaPiece = pieceDesAppareils(st);
      /*
        SES NOTES ET SES COTES PARTENT AVEC ELLE — peaufinage PLAN 2D : la
        chambre retirée laissait « Tableau à remplacer » et sa cote de 2,60 m
        flotter dans le vide, au plan comme au PDF. Ce qui est DANS la pièce
        (la note, ou les deux bouts de la cote) s'en va ; « Annuler » rend tout.
      */
      const contourDeLaPiece =
        contour ?? roomParts(st.walls, st.rooms).find((p) => p.roomId === roomId)?.surface?.pts ?? null;
      const dedans = (q: Pt) =>
        !!contourDeLaPiece && contourDeLaPiece.length >= 3 && pointInPolygon(q, contourDeLaPiece);
      set({
        notes: st.notes.filter((x) => !(niveauDe(x) === niveauDe(gone) && dedans(x.at))),
        mesures: st.mesures.filter((x) => !(niveauDe(x) === niveauDe(gone) && dedans(x.a) && dedans(x.b))),
        rooms,
        walls,
        // Les ouvertures des murs supprimés s'en vont avec eux.
        openings: baiesQuiTiennent(st.walls, walls, st.openings),
        objects: st.objects.filter((o) => roomOf(o) !== roomId),
        // Les appareils des murs partis, ET les liens qui les visaient.
        /*
          ET CEUX DE LA PIÈCE SUR LES MURS QUI RESTENT — agent testeur
          ÉLECTRICITÉ : un refend survit à la pièce retirée (la voisine s'y
          appuie), et les prises de SA face restaient au plan, tournées vers
          le vide — « hors pièce », comptées au devis et aux circuits.
        */
        ...sansLiensMorts(
          surLesMorceaux(
            debout,
            walls,
            st.fixtures.filter((f) => !doomed.has(f.wallId) && dansLaPiece.get(f.id) !== roomId),
            reprojectFixtures,
          ),
          // Le plafond d'une pièce détruite n'a plus rien à éclairer —
          // il restait pourtant dessiné au-dessus du vide, et compté au
          // métré comme aux circuits.
          st.ceiling.filter((c) => c.roomId !== roomId),
        ),
        photos: surLesMorceaux(debout, walls, st.photos.filter((p) => !doomed.has(p.wallId)), reprojectAnchors),
        dirty: true,
      });
      rendreLesFenetres();
      {
        const partis = st.photos
          .filter((p) => doomed.has(p.wallId))
          .map((p) => p.path);
        mettreEnSursis(partis);
      }
    },

    mergeRooms: (aId, bId) => {
      const st = get();
      const a = st.rooms.find((r) => r.id === aId);
      const b = st.rooms.find((r) => r.id === bId);
      if (!a || !b || aId === bId) return;
      /*
        LA GARDE PASSE AVANT LE POINT DE REPRISE.

        `pushHistory` veut dire « retiens l'état d'avant ». Appelé puis suivi
        d'un renoncement, il laisse dans l'historique un point qui ne
        correspond à AUCUN changement — et au doigt, cela donne : on touche
        « Annuler », il ne se passe rien, on touche une seconde fois, et là
        ça revient en arrière.

        C'est l'un des rares défauts qu'on ne signale jamais, parce qu'on
        croit avoir mal appuyé. Voir `annulerunefois`.
      */
      // La cloison commune cesse de border : elle devient intérieure à la
      // pièce réunie, et le contour se referme sur l'enveloppe des deux.
      const inA = new Set(a.wallIds ?? []);
      const inB = new Set(b.wallIds ?? []);
      /*
        ON NE FUSIONNE QUE DES VOISINES.

        Sans mur commun, réunir les deux listes produit une pièce faite de
        deux contours DISJOINTS : plus de surface calculable, plus de métré,
        et à l'écran rien d'autre qu'un nom qui disparaît. C'est ce qu'on a
        pris pour « la fusion ne fait que renommer ».
      */
      const mitoyen = [...inA].some((id) => inB.has(id));
      if (!mitoyen) return;
      // Après la garde (revue « Hugo » : une fusion refusée laissait un
      // « Annuler » qui ne faisait rien).
      pushHistory('mergeRooms');
      const wallIds = [...new Set([...inA, ...inB])].filter(
        (id) => !(inA.has(id) && inB.has(id)),
      );
      // La cloison commune reste dessinée, mais ne sépare plus : la fusion
      // survit à « Redétecter » et à « Redresser » (voir `nonSeparateur`).
      const communs = new Set([...inA].filter((id) => inB.has(id)));
      /*
        LA PIÈCE RÉUNIE PREND LE BON NOM — peaufinage PLAN 2D : elle gardait
        toujours celui de la pièce touchée en premier. Le placard réuni à la
        chambre s'appelait « Placard » (et perdait les règles de la chambre
        au contrôle électrique), la cuisine réunie au séjour restait
        « Cuisine ». Cuisine et séjour font un « Séjour-cuisine » ; sinon la
        pièce de vie l'emporte sur un placard, un couloir, un dressing, et à
        usage égal, la plus grande.
      */
      const nomReuni = (() => {
        const ua = roomUse(a.name ?? '', a.kind);
        const ub = roomUse(b.name ?? '', b.kind);
        if (new Set([ua, ub]).size === 2 && [ua, ub].includes('cuisine') && [ua, ub].includes('sejour')) {
          const pris = st.rooms.filter((r) => r.id !== aId && r.id !== bId).map((r) => r.name ?? '');
          return { name: nomDePieceLibre(roomKindLabel('sejourCuisine'), pris, NOM_PIECE_MAX), kind: 'sejourCuisine' as RoomKind };
        }
        const secondaire = (u: string) => u === 'autre' || u === 'circulation';
        let gagnante = a;
        if (secondaire(ua) !== secondaire(ub)) gagnante = secondaire(ua) ? b : a;
        else {
          const aires = new Map(roomParts(st.walls, st.rooms).map((p) => [p.roomId, p.surface?.area ?? 0]));
          gagnante = (aires.get(bId) ?? 0) > (aires.get(aId) ?? 0) * 1.05 ? b : a;
        }
        return gagnante === a ? null : { name: b.name, kind: b.kind };
      })();
      set({
        walls: st.walls.map((w) => (communs.has(w.id) ? { ...w, nonSeparateur: true } : w)),
        rooms: st.rooms
          .filter((r) => r.id !== bId)
          .map((r) => {
            if (r.id !== aId) return r;
            const reunie: RoomEntry = { ...r, wallIds };
            if (!nomReuni) return reunie;
            reunie.name = nomReuni.name;
            if (nomReuni.kind) reunie.kind = nomReuni.kind;
            else delete reunie.kind;
            return reunie;
          }),
        objects: st.objects.map((o) =>
          roomOf(o) === bId ? { ...o, roomId: aId } : o,
        ),
        // Le plafond de la pièce absorbée suit ses meubles : sans ça, la
        // pièce fusionnée était signalée « aucun point lumineux » alors
        // qu'elle en porte.
        ceiling: st.ceiling.map((c) =>
          c.roomId === bId ? { ...c, roomId: aId } : c,
        ),
        dirty: true,
      });
    },

    couperPiece: rangeApres<Parameters<ScanState['couperPiece']>, boolean>((roomId, saisie) => {
      const st = get();
      const part = roomParts(st.walls, st.rooms).find((p) => p.roomId === roomId);
      if (!part?.surface) return false;
      const seg = coupeDePiece(part, saisie, st.walls);
      // La garde AVANT le point de reprise : voir `splitRoom`.
      if (!seg) return false;
      pushHistory('splitRoom');
      const h = hauteurDeLaPiece(part) || 2.5;
      const e = saisie.epaisseur;
      const wall: WallSeg = {
        id: numeroNeuf('cl'),
        type: 'wall',
        a: seg.a,
        b: seg.b,
        height: h,
        yCenter: solDe(part.walls) + h / 2,
        niveau: part.walls[0]?.niveau,
        // Le groupe de ses murs : voir `splitRoom`.
        ...groupeDesMurs(part.walls),
        /*
          Dans une pièce SCANNÉE, son trait est son AXE (`deuxFaces`) —
          enquête des chiffres : comptée comme un mur relevé d'une face,
          « 1,50 au nu, cloison de 10 » donnait 1,55 × 3,00 = 4,65 m².
        */
        ...(estDessine(part.walls) ? { auNu: true } : { deuxFaces: true }),
        ...(Math.abs(e - WALL_T) > 1e-6
          ? { epaisseur: Math.min(Math.max(e, 0.03), 0.6) }
          : {}),
      };
      set({ walls: [...st.walls, wall], dirty: true });
      // Sous le même point de reprise que la cloison : un « Annuler » défait le tout (revue « Nicolas »).
      redetecterUnNiveau(niveauDe(wall), false);
      return true;
    }),

    splitRoom: rangeApres<Parameters<ScanState['splitRoom']>, void>((roomId) => {
      const st = get();
      const part = roomParts(st.walls, st.rooms).find((p) => p.roomId === roomId);
      if (!part?.surface) return;
      /*
        LA GARDE PASSE AVANT LE POINT DE REPRISE.

        `pushHistory` veut dire « retiens l'état d'avant ». Appelé puis suivi
        d'un renoncement, il laisse dans l'historique un point qui ne
        correspond à AUCUN changement — et au doigt, cela donne : on touche
        « Annuler », il ne se passe rien, on touche une seconde fois, et là
        ça revient en arrière.

        C'est l'un des rares défauts qu'on ne signale jamais, parce qu'on
        croit avoir mal appuyé. Voir `annulerunefois`. (Peaufinage PLAN 2D :
        le point de reprise venait AVANT le calcul de la coupe, et une coupe
        introuvable laissait justement ce point vide ; il vient après.)
      */
      // Cloison posée en travers, perpendiculaire au grand axe et passant par
      // le point le plus au large. Ses deux bouts s'arrêtent EXACTEMENT sur
      // le contour : sans ça rien ne se soude, aucun nœud n'apparaît et la
      // redétection ne voit pas la coupure. On la déplace ensuite au doigt.
      /*
        EN TRAVERS DU GRAND CÔTÉ — revue « Camille » : l'angle du contour
        suit l'arête retenue, pas le grand axe, et une pièce de 5,2 × 2,4 se
        coupait en deux bandes de 5,2 × 1,2. Le repère de « Couper » sait
        lequel est le grand côté.
      */
      const repere = repereDePiece(part.surface.pts);
      const dir = repere.court;
      /*
        PAS AU TRAVERS D'UNE PORTE — enquête des gestes : dans l'entrée, la
        cloison tombait sur la porte palière et sur le passage, deux
        menuiseries à cheval sur deux murs. On la glisse le long du grand
        côté, de dix en dix centimètres, jusqu'à ce que ses deux bouts
        évitent tout tableau (à quinze centimètres près) ; faute de mieux,
        elle reste au milieu.
      */
      const pts = part.surface.pts;
      const niveauPiece = niveauDe(part.walls[0] ?? { niveau: undefined });
      const baies = st.openings.filter((o) => niveauDe(o) === niveauPiece);
      const surUneBaie = (q: Pt) => baies.some((o) => pointOnSeg(q, o.a, o.b).dist < 0.15 + (o.epaisseur ?? WALL_T) / 2);
      const traverse = (off: number) => {
        const o = { x: part.labelAt.x + repere.long.x * off, z: part.labelAt.z + repere.long.z * off };
        if (!pointInPolygon(o, pts)) return null;
        const ca = castToOutline(o, dir, pts);
        const cb = castToOutline(o, { x: -dir.x, z: -dir.z }, pts);
        return ca && cb ? { a: ca, b: cb } : null;
      };
      const libre = (c: { a: Pt; b: Pt } | null) => !!c && !surUneBaie(c.a) && !surUneBaie(c.b);
      let coupe = traverse(0);
      const demi = (repere.eLong.max - repere.eLong.min) / 2;
      if (coupe && !libre(coupe)) {
        for (let k = 1; k * 0.1 < demi * 0.8; k++) {
          const essai = [traverse(k * 0.1), traverse(-k * 0.1)].find(libre);
          if (essai) {
            coupe = essai;
            break;
          }
        }
      }
      if (!coupe) return;
      const { a, b } = coupe;
      /*
        LA CLOISON Y EST DÉJÀ : dans un placard d'un mètre, les deux moitiés
        sont trop petites pour faire des pièces ; toucher « Scinder » une
        seconde fois en posait une autre, exactement par-dessus.
      */
      const dejaLa = (w: WallSeg) =>
        w.type === 'wall' &&
        niveauDe(w) === niveauPiece &&
        pointOnSeg(a, w.a, w.b).dist < 0.02 &&
        pointOnSeg(b, w.a, w.b).dist < 0.02;
      if (st.walls.some(dejaLa)) return;
      pushHistory('splitRoom');
      const h = hauteurDeLaPiece(part) || 2.5;
      const wall: WallSeg = {
        id: numeroNeuf('cl'),
        type: 'wall',
        a,
        b,
        height: h,
        yCenter: solDe(part.walls) + h / 2,
        // À L'ÉTAGE DE LA PIÈCE — revue « Inès » : sans niveau, la cloison
        // d'une chambre du premier tombait au rez-de-chaussée.
        niveau: part.walls[0]?.niveau,
        /*
          ET DANS LE GROUPE DE SES MURS. La redétection recoud les murs
          alignés groupe par groupe (`mergeColinear`) : une cloison sans
          groupe, posée dans une pièce DESSINÉE (dont les murs en ont un),
          ne comptait pas comme un bras au nœud — le mur coupé se recollait,
          et la pièce ne se scindait jamais. Seules les pièces scannées, sans
          groupe, le faisaient.
        */
        ...groupeDesMurs(part.walls),
        // Dans une pièce dessinée, elle se cote au nu comme les autres ;
        // dans une pièce scannée, son trait est son axe (voir `couperPiece`).
        ...(estDessine(part.walls) ? { auNu: true } : { deuxFaces: true }),
      };
      set({ walls: [...st.walls, wall], dirty: true });
      // Sous le même point de reprise que la cloison : un « Annuler » défait le tout (revue « Nicolas »).
      redetecterUnNiveau(niveauDe(wall), false);
    }),

    straightenPlan: sansTraceSiRien<Parameters<ScanState['straightenPlan']>>(() => {
      const st = get();
      /*
        LE NIVEAU AFFICHÉ, ET LUI SEUL — revue « Inès » : redresser la maison
        entière cherchait UNE trame pour trois niveaux relevés à trois caps
        différents, et la redétection qui suit mêlait leurs murs.
      */
      const n = st.niveauCourant;
      const jeu = jeuDuNiveau(st, n);
      if (jeu.walls.length === 0) return;
      // Même clé que la redétection qui suit : les deux ne comptent que pour
      // une annulation, l'utilisateur n'a fait qu'un geste.
      pushHistory('redetect');
      const droits = mursDroits(jeu.walls);
      /*
        LE PLAFOND PREND LE MÊME BLOC QUE SA PIÈCE — relevé du patron :
        « au redressage d'une pièce, les spots se décentrent ». Un spot est
        posé PAR RAPPORT à sa pièce (au centre, aux tiers) : quand l'équerre
        recale les murs, il garde sa position relative dans la boîte —
        `recadrerAuCadre`.
      */
      const avantParts = roomParts(jeu.walls, jeu.rooms);
      const apresParts = roomParts(droits, jeu.rooms);
      const cadreDe = (parts: RoomPart[], roomId: string) =>
        parts.find((r) => r.roomId === roomId)?.surface?.pts;
      set({
        walls: remplacer(st.walls, jeu.walls, droits),
        // Les portes et fenêtres suivent leur mur : sans ça elles restaient
        // sur place, décalées, et le rendu ne les rattachait plus.
        openings: remplacer(st.openings, jeu.openings, reprojectOpenings(jeu.walls, droits, jeu.openings)),
        // L'appareillage et les photos aussi : ils sont accrochés à un
        // identifiant de mur, et le redressement le change.
        fixtures: remplacer(st.fixtures, jeu.fixtures, reprojectFixtures(jeu.walls, droits, jeu.fixtures)),
        photos: remplacer(st.photos, jeu.photos, reprojectAnchors(jeu.walls, droits, jeu.photos)),
        ceiling: remplacer(
          st.ceiling,
          jeu.ceiling,
          jeu.ceiling.map((cl) => {
            const v = cadreDe(avantParts, cl.roomId);
            const nv = cadreDe(apresParts, cl.roomId);
            return v && nv ? avecSaTrace(cl, (p) => recadrerAuCadre(p, v, nv)) : cl;
          }),
        ),
        /*
          ET CE QUI EST POSÉ CONTRE LE MUR — peaufinage PLAN 2D : le canapé
          adossé au mur redressé gardait son biais (2,6 cm dans le mur à un
          bout, un jour à l'autre), les notes et les cotes à la règle prises
          contre lui restaient où il n'était plus. Voir `redressement.ts`.
        */
        objects: remplacer(st.objects, jeu.objects, meublesQuiSuivent(jeu.objects, jeu.walls, droits)),
        notes: st.notes.map((x) => (niveauDe(x) === n ? { ...x, at: pointQuiSuit(x.at, jeu.walls, droits) } : x)),
        mesures: st.mesures.map((x) =>
          niveauDe(x) === n ? { ...x, a: pointQuiSuit(x.a, jeu.walls, droits), b: pointQuiSuit(x.b, jeu.walls, droits) } : x,
        ),
        dirty: true,
      });
      // Deux murs presque confondus se redressent sur la même ligne : un seul reste.
      rangerApresLeGeste(st.walls, st.openings);
      // Sans seconde entrée d'historique : « Redresser » s'annule d'un seul geste (enquête).
      redetecterUnNiveau(n, false);
    }),

    redetectRooms: sansTraceSiRien<Parameters<ScanState['redetectRooms']>>((niveau) => {
      redetecterUnNiveau(niveau ?? get().niveauCourant);
    }),

    /*
      DUPLIQUER UNE PIÈCE — avec tout ce qu'on vient d'y poser.

      Un logement a trois chambres qui se ressemblent, deux WC, des combles
      découpés en cellules identiques. On les relevait une par une, et
      surtout on les ÉQUIPAIT une par une : cinq socles, un interrupteur, un
      point lumineux, à chaque fois, aux mêmes cotes.

      Le gain n'est pas la géométrie — quatre murs se retracent vite. C'est
      L'APPAREILLAGE : c'est lui qui prend le temps, et c'est lui que la
      copie emporte, avec les ouvertures, le mobilier et les points de
      plafond. Une chambre dupliquée est une chambre FINIE.
    */
    /*
      REDIMENSIONNER UNE PIÈCE À SES COTES.

      On pose un « Séjour 5,00 × 4,00 » depuis le catalogue, puis le mètre
      donne 5,18 × 4,05. Il fallait alors déplacer QUATRE murs à la main, un
      par un, en veillant à ne pas ouvrir les coins — pour une correction de
      dix-huit centimètres. Le bandeau affichait pourtant ces cotes, juste à
      côté d'une hauteur éditable d'un appui.

      LE GESTE N'A DE SENS QUE SUR UN RECTANGLE : redimensionner un contour
      en L à « largeur × profondeur » n'a pas de réponse unique, et l'on
      n'en invente pas. Les autres pièces gardent leurs murs, qu'on déplace
      un à un — c'est le prix d'une forme libre.

      LE COIN HAUT-GAUCHE NE BOUGE PAS : la pièce grandit vers la droite et
      vers le bas, donc ce qu'on regarde ne saute pas et les pièces voisines
      restent où elles sont.
    */
    // Les murs voisins qu'elle étire emportent leur appareillage (`suivreLesMurs`).
    resizeRoom: avecSaPorte(sansRienDefaire(suivreLesMurs<Parameters<ScanState['resizeRoom']>>((roomId, largeur, profondeur, opts) =>
      reposerPiece(roomId, largeur, profondeur, null, 'resizeRoom', !!opts?.auNu),
    'pile'), (st, roomId) => niveauDe(st.walls.find((w) => st.rooms.find((r) => r.id === roomId)?.wallIds?.includes(w.id))), () => tailleInchangee, true)),

    /*
      ET LE MEME RECTANGLE SE TIRE PAR UN BORD.

      Releve du patron sur la piece qu'on ajoute : « on doit faire une
      piece basique modifiable comme un meuble sur ses cotes ». C'est le
      geste du metre sur le chantier — on tire jusqu'a la maconnerie, on
      ne calcule pas une largeur dans sa tete.

      LE BORD OPPOSE EST LE POINT FIXE, comme pour un meuble : sans lui,
      la piece se decalerait a chaque image et le geste serait un
      deplacement, pas un etirement.
    */
    resizeRoomSide: avecSaPorte(suivreLesMurs<Parameters<ScanState['resizeRoomSide']>>((roomId, cote, distance, depuis) => {
      const r = rectangleDe(mursDeLaPiece(roomId));
      if (!r) return;
      // Tout se mesure depuis l'etat de l'APPUI : voir `resizeObjectSide`,
      // ou le cumul d'une image sur l'autre a ete filme sur le chantier.
      const base = depuis ?? {
        x0: r.x0,
        z0: r.z0,
        largeur: r.x1 - r.x0,
        profondeur: r.z1 - r.z0,
      };
      const surLargeur = cote.startsWith('largeur');
      const avant = surLargeur ? base.largeur : base.profondeur;
      /*
        IL S'ARRÊTE CONTRE LA PIÈCE D'À CÔTÉ (choix 50, cas 6) : au doigt, on ne
        pousse que ce qu'on touche déjà. Et il ne rentre pas dans ses meubles.
      */
      const bornes = get().bornesDuCote(roomId, cote);
      const taille = surLargeur ? r.x1 - r.x0 : r.z1 - r.z0;
      const apres = Math.min(
        MUR_MAX_M,
        bornes ? taille + bornes.course : Infinity,
        // Le doigt revenu à moins d'un centimètre du départ n'a rien tiré : il laissait un décroché de cinq millimètres.
        Math.max(0.6, bornes ? taille - bornes.recul : 0, Math.abs(distance) < 0.01 ? taille : avant + distance),
      );
      // Le bord tire recule vers l'exterieur : le coin d'appui suit,
      // pour que l'autre bord reste exactement ou il est.
      const recul = cote.endsWith('-') ? apres - avant : 0;
      reposerPiece(
        roomId,
        surLargeur ? apres : base.largeur,
        surLargeur ? base.profondeur : apres,
        {
          x: base.x0 - (surLargeur ? recul : 0),
          z: base.z0 - (surLargeur ? 0 : recul),
        },
        `resizeRoomSide:${roomId}`,
      );
    }, 'pile')),

    bornesDuCote: (roomId, cote) => {
      const murs = mursDeLaPiece(roomId);
      const r = rectangleDe(murs);
      const k: Axe = cote.startsWith('largeur') ? 'x' : 'z';
      const bord = cote.endsWith('+') ? 1 : -1;
      if (!r || !coteQuiSeTire(murs, get().rooms, roomId, k, bord)) return null;
      const s = roomParts(
        get().walls.filter((w) => niveauDe(w) === niveauDe(murs[0])),
        get().rooms.filter((x) => niveauDe(x) === niveauDe(murs[0])),
      ).find((x) => x.roomId === roomId)?.surface;
      const q = s?.nu ?? s?.pts;
      if (!q) return null;
      const la = Math.max(...q.map((p) => p[k])) - Math.min(...q.map((p) => p[k]));
      const taille = k === 'x' ? r.x1 - r.x0 : r.z1 - r.z0;
      const course = Math.min(courseDuBord(get().walls, murs, k, bord), MUR_MAX_M - taille);
      // Un meuble, au moins, doit y tenir ; et l'on n'y entre plus sous soixante centimètres.
      const meubles = get().objects.filter((o) => roomOf(o) === roomId).map((o) => demiEmprise(o, k) * 2);
      // Ni passer sur sa porte ou sa fenêtre : elles restent à la même distance de l'autre coin.
      const duNiveau = get().walls.filter((w) => niveauDe(w) === niveauDe(murs[0]));
      const coin = Math.max(...q.map((p) => p[k] * bord));
      const baies = get()
        .openings.filter((o) => murs.some((w) => Math.abs(w.a[k] - w.b[k]) > 0.1 && perceeDans(o, w, duNiveau)))
        .map((o) => coin - Math.max(o.a[k] * bord, o.b[k] * bord) - 0.05);
      const recul = Math.max(0, Math.min(la - Math.max(0.6, ...meubles), ...baies));
      return { max: la + course, min: la - recul, course, recul };
    },

    duplicateRoom: rangeApres<Parameters<ScanState['duplicateRoom']>, ReturnType<ScanState['duplicateRoom']>>((roomId) => {
      const st = get();
      const source = st.rooms.find((r) => r.id === roomId);
      const mursSource = mursDeLaPiece(roomId);
      if (!source || mursSource.length === 0) return null;

      /*
        ELLE SE POSE À DROITE, comme une pièce neuve — jamais par-dessus
        l'originale : deux pièces au même endroit, c'est un métré qui double
        sans raison et deux cartouches illisibles l'un sur l'autre.
      */
      const xs = st.walls.flatMap((w) => [w.a.x, w.b.x]);
      const dx =
        Math.max(...xs) +
        0.5 -
        Math.min(...mursSource.flatMap((w) => [w.a.x, w.b.x]));
      // Elle se pose SUR LA MÊME LIGNE que l'originale : côte à côte, comme
      // deux chambres d'un couloir — pas en diagonale.
      const dz = 0;

      const cle = marqueNeuve();
      const neufId = `piece-${cle}`;
      /** Chaque mur copié retient d'où il vient : l'appareillage suivra. */
      const parMur = new Map<string, string>();
      const murs = mursSource.map((w, i) => {
        const id = `mur-${cle}-${i}`;
        parMur.set(w.id, id);
        return {
          ...w,
          id,
          a: { x: w.a.x + dx, z: w.a.z + dz },
          b: { x: w.b.x + dx, z: w.b.z + dz },
          roomId: neufId,
          niveau: st.niveauCourant,
        };
      });

      /*
        LE NOM SE NUMÉROTE, il ne se répète pas : deux « Chambre » sur un
        plan, et le dossier ne dit plus laquelle porte quoi. On prend le
        premier rang libre — une troisième copie ne redevient pas « 2 ».
      */
      const base = (source.name || 'Pièce').replace(/\s+\d+$/, '');
      const pris = new Set(st.rooms.map((r) => r.name));
      let n = 2;
      while (pris.has(`${base} ${n}`)) n += 1;

      /*
        LES OUVERTURES SUIVENT LEUR MUR — et elles ne portent pas de pièce :
        c'est la PROXIMITÉ qui les rattache, la même règle que partout
        ailleurs (voir `nearestWall`). Une porte copiée reste une porte, au
        même endroit du même mur.
      */
      const copiees = baiesQuiTiennent(st.walls, mursSource, st.openings, false);
      const idBaie = new Map(copiees.map((o, i) => [o.id, `op-${cle}-${i}`]));
      const baies = copiees
        .map((o, i) => ({
          ...o,
          id: `op-${cle}-${i}`,
          a: { x: o.a.x + dx, z: o.a.z + dz },
          b: { x: o.b.x + dx, z: o.b.z + dz },
          roomId: neufId,
          niveau: st.niveauCourant,
        }));

      /*
        L'APPAREILLAGE DE LA PIÈCE, ET SON CÂBLAGE — agent testeur ÉLECTRICITÉ :
          — seulement ce qui DONNE dans la pièce : un refend porte aussi les
            prises de la voisine, et la copie de l'entrée emportait quatre
            appareils du séjour et de la chambre ;
          — les liens se recâblent entre copies : l'applique copiée restait
            commandée par l'interrupteur de l'ORIGINALE (la clé effacée,
            `commandes`, n'existait pas), et les plafonniers copiés aussi ;
          — les plaques et les lignes de spots ont leurs identifiants à elles :
            les spots copiés rejoignaient la ligne de l'originale, et la
            déplacer emmenait les deux pièces ;
          — le tracé d'un ruban LED suit son ancre.
      */
      const piece = pieceDesAppareils(st);
      const sources = st.fixtures.filter((f) => parMur.has(f.wallId) && (piece.get(f.id) ?? roomId) === roomId);
      const idAppareil = new Map(sources.map((f, i) => [f.id, numeroDeCopie(f.id, `fx-${cle}-${i}`)]));
      const recable = (commands?: string[]) => {
        const neufs = (commands ?? []).map((c) => idAppareil.get(c)).filter((c): c is string => !!c);
        return neufs.length > 0 ? neufs : undefined;
      };
      const groupes = new Map<string, string>();
      const groupeNeuf = (g?: string) => {
        if (!g) return undefined;
        if (!groupes.has(g)) groupes.set(g, `grp-${cle}-${groupes.size}`);
        return groupes.get(g);
      };
      const appareils = sources.map((f) => ({
        ...f,
        id: idAppareil.get(f.id)!,
        wallId: parMur.get(f.wallId)!,
        commands: recable(f.commands),
        group: groupeNeuf(f.group),
      }));

      const lignes = new Map<string, string>();
      const ligneNeuve = (r?: string) => {
        if (!r) return undefined;
        if (!lignes.has(r)) lignes.set(r, `row-${cle}-${lignes.size}`);
        return lignes.get(r);
      };
      const plafond = st.ceiling
        .filter((c) => c.roomId === roomId)
        .map((c, i) => ({
          ...avecSaTrace(c, (p) => ({ x: p.x + dx, z: p.z + dz })),
          id: numeroDeCopie(c.id, `pl-${cle}-${i}`),
          roomId: neufId,
          commands: recable(c.commands),
          row: ligneNeuve(c.row),
        }));

      const meubles = st.objects
        .filter((o) => roomOf(o) === roomId)
        .map((o, i) => ({
          ...o,
          id: `ob-${cle}-${i}`,
          roomId: neufId,
          transform: o.transform
            ? o.transform.map((v, k) => (k === 12 ? v + dx : k === 14 ? v + dz : v))
            : o.transform,
        }));

      pushHistory('duplicateRoom');
      set({
        walls: [...st.walls, ...murs],
        openings: [...st.openings, ...baies],
        fixtures: [...st.fixtures, ...appareils],
        ceiling: [...st.ceiling, ...plafond],
        objects: [...st.objects, ...meubles],
        rooms: [
          ...st.rooms,
          {
            ...source,
            id: neufId,
            // Ses ouvertures à elle : déplacée, la copie refaisait la porte de l'original.
            ...(source.baiesPosees ? { baiesPosees: source.baiesPosees.map((b) => ({ ...b, id: idBaie.get(b.id) ?? b.id })) } : {}),
            name: `${base} ${n}`,
            niveau: st.niveauCourant,
            wallIds: murs.map((w) => w.id),
          },
        ],
        dirty: true,
      });
      return neufId;
    }),

    removeWall: (wallId) => {
      const st = get();
      pushHistory('removeWall');
      const walls = st.walls.filter((w) => w.id !== wallId);
      /*
        UNE PIÈCE SANS UN SEUL MUR N'EST PLUS UNE PIÈCE.

        Elle restait pourtant dans la liste : invisible sur le plan, mais
        bien présente au métré, au contrôle des normes (« Séjour : 0 socle
        sur 5 exigés ») et dans le dossier PDF. Un fantôme qu'on ne peut ni
        voir ni corriger, et qui reproche à l'électricien de ne pas l'avoir
        équipé.

        Elle s'en va donc avec son dernier mur — et elle seule : une pièce à
        qui il reste un pan est une pièce en cours de retouche, pas une
        pièce morte.
      */
      /*
        VIVANTE SI IL LUI RESTE UN MUR — par son contour (`wallIds`), et par
        l'étiquette seulement pour les pièces d'avant les contours. Revue
        « Camille » : la règle ne regardait que l'étiquette `roomId`, que les
        murs SCANNÉS n'ont pas — retirer un mur fantôme d'un relevé effaçait
        toutes les pièces, leurs noms et leurs rattachements.
      */
      const restants = new Set(walls.map((w) => w.id));
      const etiquettes = new Set(walls.map((w) => w.roomId).filter(Boolean));
      /*
        UN MUR DOUBLÉ QU'ON RETIRE LAISSE SA PLACE À L'AUTRE — revue
        « Sophie » : le contrôle conseille « gardez le plus long et
        supprimez l'autre », et le suivre ouvrait les pièces qui comptaient
        sur le mur supprimé (sept sur huit). Le mur confondu, sur la même
        ligne et le même niveau, prend sa place dans leur contour.
      */
      const parti = st.walls.find((w) => w.id === wallId);
      const confondu = parti
        ? walls.find((w) => {
            if (w.type !== 'wall' || niveauDe(w) !== niveauDe(parti)) return false;
            const L = segLength(parti);
            if (L < 1e-6) return false;
            const u = { x: (parti.b.x - parti.a.x) / L, z: (parti.b.z - parti.a.z) / L };
            const ecart = (q: Pt) => Math.abs((q.x - parti.a.x) * u.z - (q.z - parti.a.z) * u.x);
            if (ecart(w.a) > 0.03 || ecart(w.b) > 0.03) return false;
            const t = (q: Pt) => (q.x - parti.a.x) * u.x + (q.z - parti.a.z) * u.z;
            const o0 = Math.max(0, Math.min(t(w.a), t(w.b)));
            const o1 = Math.min(L, Math.max(t(w.a), t(w.b)));
            return o1 - o0 >= 0.5 * L;
          })
        : undefined;
      let rooms = st.rooms
        .map((r) => ({
          ...r,
          wallIds: r.wallIds?.includes(wallId) && confondu
            ? [...new Set(r.wallIds.map((id) => (id === wallId ? confondu.id : id)))]
            : r.wallIds?.filter((id) => id !== wallId),
        }))
        // Un seul mur ne fait pas une pièce : une pièce accolée qui a perdu
        // ses trois murs à elle s'en va, même s'il lui reste le mitoyen.
        .filter((r) =>
          r.wallIds ? r.wallIds.filter((id) => restants.has(id)).length >= 2 : etiquettes.has(r.id),
        );
      /*
        ABATTRE UNE CLOISON RÉUNIT LES DEUX PIÈCES — agent testeur PLAN 2D.
        Retirer le refend entre le séjour et la chambre laissait deux pièces
        OUVERTES l'une sur l'autre : surfaces approchées (« ≈ »), contrôle
        des normes faussé, et rien à l'écran pour dire qu'il fallait encore
        « Fusionner ». Le mur qui séparait exactement deux pièces du même
        niveau les réunit : la plus grande garde son nom, l'autre lui donne
        ses meubles et son plafond (comme `mergeRooms`).
      */
      let mursReunis = walls;
      let meubles = st.objects;
      let plafond = st.ceiling;
      /*
        LA PIÈCE S'EN VA, CE QU'ELLE CONTENAIT RESTE — les meubles gardaient le
        nom d'une pièce qui n'existe plus : rattachés à rien, ils ne suivaient
        plus aucun geste. Son plafond, lui, n'a plus où tenir.
      */
      const encore = new Set(rooms.map((r) => r.id));
      const disparues = new Set(st.rooms.filter((r) => !encore.has(r.id)).map((r) => r.id));
      if (disparues.size > 0) {
        const parts = roomParts(walls, rooms);
        meubles = meubles.map((o) => {
          if (!o.roomId || !disparues.has(o.roomId)) return o;
          const q = { x: o.transform[12], z: o.transform[14] };
          const ici = parts.find((p) => p.surface?.exact && pointInPolygon(q, p.surface.pts));
          return { ...o, roomId: ici?.roomId };
        });
        plafond = plafond.filter((c) => !disparues.has(c.roomId));
      }
      const deuxCotes = st.rooms.filter((r) => r.wallIds?.includes(wallId));
      const [p1, p2] = deuxCotes;
      if (!confondu && deuxCotes.length === 2 && rooms.some((r) => r.id === p1.id) && rooms.some((r) => r.id === p2.id)) {
        const aires = new Map(roomParts(st.walls, st.rooms).map((p) => [p.roomId, p.surface?.area ?? 0]));
        const [garde, absorbee] = (aires.get(p1.id) ?? 0) >= (aires.get(p2.id) ?? 0) ? [p1, p2] : [p2, p1];
        const inG = new Set(rooms.find((r) => r.id === garde.id)?.wallIds ?? []);
        const inA = new Set(rooms.find((r) => r.id === absorbee.id)?.wallIds ?? []);
        const communs = new Set([...inG].filter((id) => inA.has(id)));
        const reunis = [...new Set([...inG, ...inA])].filter((id) => !communs.has(id));
        rooms = rooms
          .filter((r) => r.id !== absorbee.id)
          .map((r) => (r.id === garde.id ? { ...r, wallIds: reunis } : r));
        // Un autre pan commun reste dessiné, mais ne sépare plus (voir `mergeRooms`).
        if (communs.size > 0) mursReunis = walls.map((w) => (communs.has(w.id) ? { ...w, nonSeparateur: true } : w));
        meubles = meubles.map((o) => (roomOf(o) === absorbee.id ? { ...o, roomId: garde.id } : o));
        plafond = plafond.map((c) => (c.roomId === absorbee.id ? { ...c, roomId: garde.id } : c));
      }
      set({
        walls: mursReunis,
        rooms,
        objects: meubles,
        // Une ouverture sans mur d'accueil n'a plus de sens.
        openings: baiesQuiTiennent(st.walls, walls, st.openings),
        // Une prise non plus : elle était posée sur la face de ce mur —
        // et les liens vers un interrupteur parti s'effacent avec lui.
        ...sansLiensMorts(
          surLeurFace(mursReunis, st.fixtures.filter((f) => f.wallId !== wallId)),
          plafond,
        ),
        // La photo de repérage montrait CE mur : l'épingle n'a plus où
        // vivre, et son fichier part s'il ne sert à personne d'autre.
        photos: st.photos.filter((p) => p.wallId !== wallId),
        dirty: true,
      });
      {
        const partis = st.photos
          .filter((p) => p.wallId === wallId)
          .map((p) => p.path);
        mettreEnSursis(partis);
      }
    },

    retirerUnRetour: (wallId, t0, t1) => {
      const st = get();
      const mur = st.walls.find((w) => w.id === wallId);
      if (!mur) return;
      const lo = Math.max(0, Math.min(t0, t1));
      const hi = Math.min(1, Math.max(t0, t1));
      // Moins de deux centimètres de reste, c'est un bout de doigt, pas un pan de mur.
      const reste = Math.max(1e-3, 0.02 / Math.max(segLength(mur), 1e-6));
      // Et deux millimètres à retirer n'en sont pas un non plus : le coin s'ouvrait sans que rien ne se voie.
      if (hi - lo < Math.min(reste, 1)) return;
      const avant = lo > reste;
      const apres = hi < 1 - reste;
      // Le retour, c'est tout le mur : le retirer, c'est retirer le mur.
      if (!avant && !apres) {
        get().removeWall(wallId);
        return;
      }
      pushHistory(`retour:${wallId}`);
      const L = segLength(mur);
      const en = (t: number): Pt => ({
        x: mur.a.x + (mur.b.x - mur.a.x) * t,
        z: mur.a.z + (mur.b.z - mur.a.z) * t,
      });
      /*
        Le morceau d'avant garde l'identité du mur — ses pièces, ses
        appareils, sa photo, sa teinte le suivent sans rien renommer ; le
        morceau d'après en prend une nouvelle, et les pièces qui comptaient
        sur le mur comptent sur les deux.
      */
      const nouvelId = numeroNeuf('mur');
      const morceaux: WallSeg[] = [];
      if (avant) morceaux.push({ ...mur, b: en(lo) });
      if (apres) morceaux.push({ ...mur, id: avant ? nouvelId : mur.id, a: en(hi) });
      const idApres = avant ? nouvelId : mur.id;
      const walls = st.walls.flatMap((w) => (w.id === wallId ? morceaux : [w]));
      const rooms = st.rooms.map((r) =>
        avant && apres && r.wallIds?.includes(wallId) ? { ...r, wallIds: [...r.wallIds, nouvelId] } : r,
      );
      // Les appareils : sur le retour, ils partent ; après lui, ils suivent
      // le morceau d'après, mesurés depuis son nouveau départ.
      const fixtures = st.fixtures.flatMap((f) => {
        if (f.wallId !== wallId) return [f];
        if (f.along >= lo * L && f.along <= hi * L) return [];
        if (f.along > hi * L) return [{ ...f, wallId: idApres, along: f.along - hi * L }];
        return [f];
      });
      /*
        LES MENUISERIES DU RETOUR PARTENT AUSSI — agent testeur PLAN 2D : les
        appareils du morceau retiré s'en allaient, mais une fenêtre posée
        dessus restait suspendue dans le vide. Celle qui était surtout sur
        le morceau part ; celle qui n'y mordait qu'un peu se rabote au bord
        du pan qui reste.
      */
      const u = { x: (mur.b.x - mur.a.x) / L, z: (mur.b.z - mur.a.z) / L };
      const surLeMur = new Set(
        st.openings
          .filter((o) => niveauDe(o) === niveauDe(mur))
          .filter((o) => [o.a, o.b].every((q) => Math.abs((q.x - mur.a.x) * -u.z + (q.z - mur.a.z) * u.x) <= 0.15))
          .map((o) => o.id),
      );
      const g0 = lo * L;
      const g1 = hi * L;
      const openings = st.openings.flatMap((o) => {
        if (!surLeMur.has(o.id)) return [o];
        const ta = (o.a.x - mur.a.x) * u.x + (o.a.z - mur.a.z) * u.z;
        const tb = (o.b.x - mur.a.x) * u.x + (o.b.z - mur.a.z) * u.z;
        const t0o = Math.min(ta, tb);
        const t1o = Math.max(ta, tb);
        const recouvre = Math.min(t1o, g1) - Math.max(t0o, g0);
        if (recouvre <= 1e-6) return [o];
        if (recouvre >= 0.5 * (t1o - t0o)) return [];
        // Rabotée du côté du vide : elle reste entière sur son pan.
        const [n0, n1] = t0o < g0 ? [t0o, g0] : [g1, t1o];
        const en2 = (t: number): Pt => ({ x: mur.a.x + u.x * t, z: mur.a.z + u.z * t });
        return [ta <= tb ? { ...o, a: en2(n0), b: en2(n1) } : { ...o, a: en2(n1), b: en2(n0) }];
      });
      set({
        walls,
        rooms,
        openings,
        ...sansLiensMorts(fixtures, st.ceiling),
        dirty: true,
      });
    },

    /*
      COUPER UN MUR — agent testeur PLAN 2D, un manque : le scan rend d'un
      seul trait un mur qui, sur place, fait un décroché (une niche, un
      coffrage, un mur qui tourne de quelques degrés). On ne pouvait que le
      retirer et en retracer deux. On le coupe maintenant où l'on veut : le
      premier pan garde l'identité du mur (ses pièces, sa teinte, sa photo),
      le second en prend une neuve ; les pièces comptent sur les deux, et
      l'appareillage suit le pan qui le porte.
    */
    couperMur: (wallId, distance) => {
      const st = get();
      const mur = st.walls.find((w) => w.id === wallId);
      if (!mur || mur.type !== 'wall' || !sontFinis(distance)) return null;
      const L = segLength(mur);
      if (distance < 0.1 || distance > L - 0.1) return null;
      // Pas au milieu d'une fenêtre : elle n'aurait plus de mur entier.
      if (occupeesSurLeMur(mur, st.openings).some(([t0, t1]) => distance > t0 + 1e-6 && distance < t1 - 1e-6)) return null;
      pushHistory('couperMur');
      const k = distance / L;
      const p: Pt = { x: mur.a.x + (mur.b.x - mur.a.x) * k, z: mur.a.z + (mur.b.z - mur.a.z) * k };
      const nouvelId = numeroNeuf('mur');
      set({
        walls: st.walls.flatMap((w) => (w.id === wallId ? [{ ...mur, b: p }, { ...mur, id: nouvelId, a: p }] : [w])),
        rooms: st.rooms.map((r) => (r.wallIds?.includes(wallId) ? { ...r, wallIds: [...r.wallIds, nouvelId] } : r)),
        fixtures: st.fixtures.map((f) =>
          f.wallId === wallId && f.along > distance ? { ...f, wallId: nouvelId, along: f.along - distance } : f,
        ),
        dirty: true,
      });
      return nouvelId;
    },

    poserLeTrace: (coins, opts) => {
      // Deux coins confondus (un double appui) ne font pas un mur.
      const pts: Pt[] = [];
      for (const p of coins) {
        if (!sontFinis(p.x, p.z)) continue;
        const prec = pts[pts.length - 1];
        if (prec && Math.hypot(p.x - prec.x, p.z - prec.z) < 0.02) continue;
        pts.push(p);
      }
      /*
        LE LONG D'UN MUR, LES COINS VIENNENT SUR SON AXE, les pans d'un même
        coin ensemble : ramenés un par un, le pan suivant partait à quelques
        centimètres du précédent.
      */
      const murs = get().walls.filter((w) => w.type === 'wall' && niveauDe(w) === get().niveauCourant);
      if (opts.ferme) {
        const premier = pts[0];
        const dernier = pts[pts.length - 1];
        if (pts.length > 3 && premier && dernier && Math.hypot(premier.x - dernier.x, premier.z - dernier.z) < 0.02) {
          pts.pop();
        }
        if (pts.length < 3 || contourCroise(pts) || Math.abs(aireSignee(pts)) < 0.5) return null;
        const e = Math.min(Math.max(opts.epaisseur ?? WALL_T, 0.03), 0.6);
        /*
          TRACÉE SEULE, ELLE SE COTE À L'INTÉRIEUR — décision du patron
          (revues « Hugo » et « Lucas ») : un plan dessiné aux cotes se compte
          au nu des murs. Les coins posés sont donc les coins de la pièce
          qu'on mesure au mètre, et les axes passent une demi-épaisseur
          dehors (`contourAuNu`, à demi-épaisseur négative).
        */
        const axes = opts.accroche ? pts : contourAuNu(pts, [], () => -e / 2);
        const tour = coinsSurLesMurs(murs, axes, e, true).filter((p, i, l) => {
          const q = l[(i + 1) % l.length];
          return Math.hypot(p.x - q.x, p.z - q.z) >= 0.02;
        });
        const dejaLa = new Set(get().rooms.map((r) => r.id));
        const trace = get().addRoomPolygone(tour, { epaisseur: e });
        if (!trace) return null;
        raccorderAuTour(trace, e);
        /*
          SA SURFACE SE LIT UNE FOIS LE PLAN REDÉCOUPÉ : tracée autour d'une autre
          pièce, elle s'annonçait avec elle, 35,93 m² quand le plan disait 13,93.
          Le redécoupage a pu la renommer : c'est la plus grande des nouvelles.
        */
        const parts = roomParts(get().walls, get().rooms).filter((p) => p.surface);
        const aire = (p: RoomPart) => p.surface!.area;
        const neuve = parts.find((p) => p.roomId === trace) ?? parts.filter((p) => !dejaLa.has(p.roomId)).sort((p, q) => aire(q) - aire(p))[0];
        if (neuve) {
          astuce(`Pièce tracée : ${aire(neuve).toFixed(2).replace('.', ',')} m². Touchez la coche, puis la pièce pour la nommer.`, {
            icone: 'rooms',
            famille: 'trace',
          });
        }
        return { roomId: neuve?.roomId ?? trace, murs: tour.length };
      }
      if (pts.length < 2) return null;
      let poses = 0;
      const axes = coinsSurLesMurs(murs, pts, opts.epaisseur ?? WALL_T, false);
      for (let i = 0; i + 1 < axes.length; i++) {
        if (get().addWallBetween(axes[i], axes[i + 1], { epaisseur: opts.epaisseur, duTrace: true })) poses++;
      }
      return poses > 0 ? { roomId: null, murs: poses } : null;
    },

    poserLeTraceEnCours: () => {
      const t = get().traceEnCours;
      if (!t) return;
      // Clos d'abord : la sortie range, puis l'écran se démonte. Le second
      // passage ne trouve plus rien à poser.
      set({ traceEnCours: null });
      get().poserLeTrace(t.coins, {
        ferme: false,
        epaisseur: t.epaisseur,
        accroche: t.accroches.some((a) => a === 'coin' || a === 'mur'),
      });
    },

    addRoomPolygone: avecSesBalcons(rangeApres<Parameters<ScanState['addRoomPolygone']>, ReturnType<ScanState['addRoomPolygone']>>((coins, opts) => {
      const st = get();
      if (coins.length < 3 || coins.some((p) => !sontFinis(p.x, p.z))) return null;
      if (contourCroise(coins) || Math.abs(aireSignee(coins)) < 0.5) return null;
      pushHistory('addRoom');
      const h = hauteurDuNiveau(st.walls, st.niveauCourant);
      const cle = marqueNeuve();
      const roomId = `piece-${cle}`;
      const e = opts?.epaisseur;
      const epaisseur = e && e > 0 && Math.abs(e - WALL_T) > 1e-6 ? { epaisseur: Math.min(Math.max(e, 0.03), 0.6) } : {};
      // Le mur qui porte déjà ce côté, s'il y en a un : voir `addRoomRect`.
      const dejaLa = (p: Pt, q: Pt) =>
        st.walls.find((w) => {
          if (w.type !== 'wall' || niveauDe(w) !== st.niveauCourant) return false;
          const memeSens = Math.hypot(w.a.x - p.x, w.a.z - p.z) < 0.12 && Math.hypot(w.b.x - q.x, w.b.z - q.z) < 0.12;
          const sensInverse = Math.hypot(w.a.x - q.x, w.a.z - q.z) < 0.12 && Math.hypot(w.b.x - p.x, w.b.z - p.z) < 0.12;
          return memeSens || sensInverse;
        });
      const neufs: WallSeg[] = [];
      const wallIds: string[] = [];
      coins.forEach((p, i) => {
        const q = coins[(i + 1) % coins.length];
        const repris = dejaLa(p, q);
        if (repris) {
          wallIds.push(repris.id);
          return;
        }
        const mur: WallSeg = {
          id: `mur-${cle}-${i}`,
          type: 'wall',
          a: { x: p.x, z: p.z },
          b: { x: q.x, z: q.z },
          height: h,
          yCenter: solDuNiveau(st.walls, st.niveauCourant) + h / 2,
          roomId,
          niveau: st.niveauCourant,
          // Tracé à la main : ses cotes sont intérieures (voir `WallSeg.auNu`).
          auNu: true,
          ...epaisseur,
        };
        neufs.push(mur);
        wallIds.push(mur.id);
      });
      /*
        ELLE SE NOMME TOUTE SEULE, comme une pièce détectée (`nameRooms`) :
        « Couloir » si elle en a la forme, sinon « Pièce N » — on la renomme
        d'un appui, mais elle n'arrive jamais sans nom.
      */
      const auNiveau = st.rooms.filter((r) => niveauDe(r) === st.niveauCourant).length;
      const nomParDefaut = estUnCouloir(coins) ? 'Couloir' : `Pièce ${auNiveau + 1}`;
      const piece: RoomEntry = {
        id: roomId,
        name: nomDePieceLibre(opts?.nom || nomParDefaut, st.rooms.map((r) => r.name), NOM_PIECE_MAX),
        floor: null,
        niveau: st.niveauCourant,
        wallIds,
      };
      // Un côté qui longe en partie un mur existant le partage (`souderLesRecouvrements`).
      const ids = new Set(neufs.map((w) => w.id));
      const soude = tenues(
        st.walls,
        repasseSurLui(coins, epaisseur.epaisseur ?? WALL_T)
          ? souderLeTour(st.walls, neufs, st.rooms, piece, coins)
          : souderLesRecouvrements([...st.walls, ...neufs], [...st.rooms, piece], ids),
      );
      set({
        walls: 'epaisseur' in epaisseur ? devinerLesNatures(soude.walls, ids) : soude.walls,
        rooms: soude.rooms,
        // Un mur partagé se coupe : ses prises et ses photos passent sur leur morceau.
        fixtures: surLesMorceaux(st.walls, soude.walls, st.fixtures, reprojectFixtures),
        photos: surLesMorceaux(st.walls, soude.walls, st.photos, reprojectAnchors),
        dirty: true,
      });
      return roomId;
    })),

    addWallBetween: sansTraceSiRien<Parameters<ScanState['addWallBetween']>, string | undefined>((a, b, opts) => {
      const st = get();
      if (!sontFinis(a.x, a.z, b.x, b.z)) return undefined;
      /*
        UN DÉCROCHÉ DE 15 CM EST UN MUR. Sous vingt centimètres, un mur seul
        est un faux appui ; dans un tracé, le jeter laissait un trou entre ses
        deux voisins.
      */
      if (Math.hypot(b.x - a.x, b.z - a.z) < (opts?.duTrace ? 0.02 : 0.2)) return undefined;
      const depart = opts?.depuis
        ? st.walls.find((w) => w.id === opts.depuis)
        : undefined;
      // La hauteur de son mur de départ : un muret de cuisine prolongé
      // reste un muret. Sinon celle du plan.
      const h = depart?.height ?? hauteurDuNiveau(st.walls, st.niveauCourant);
      let id = numeroNeuf('mur');
      const e = opts?.epaisseur;
      const n = depart ? niveauDe(depart) : st.niveauCourant;
      /*
        LE BOUT QUI BUTE SUR LE NU D'UN MUR VA JUSQU'À SON AXE — revues
        « Sophie » et « Karim » : une cloison tapée nu à nu (6,00) jusqu'à un
        mur de 20 cm s'arrêtait à 10 cm de son axe, et rien ne se fermait ;
        une cloison en T contre le mur mitoyen d'une pièce accolée, à 7 cm.
        À moins d'une demi-épaisseur (et 3 cm) d'un mur de son niveau, le
        bout se pose sur l'axe de ce mur.
      */
      const murs = st.walls.filter((w) => w.type === 'wall' && niveauDe(w) === n);
      let trait = [a, b];
      const versLAxe = (p: Pt): Pt => {
        let mieux: { q: Pt; d: number } | null = null;
        for (const w of murs) {
          // Un doublage collé à ce mur longe sa face : il n'y entre pas.
          if (estACote(murs, w, trait[0], trait[1], e)) continue;
          const { dist, t } = pointOnSeg(p, w.a, w.b);
          if (t < -1e-6 || t > 1 + 1e-6 || dist > epaisseurDe(w) / 2 + 0.03 || dist < 1e-9) continue;
          if (!mieux || dist < mieux.d) {
            mieux = { q: { x: w.a.x + (w.b.x - w.a.x) * t, z: w.a.z + (w.b.z - w.a.z) * t }, d: dist };
          }
        }
        return mieux ? mieux.q : p;
      };
      /*
        UN MUR POSÉ AU BOUT D'UN AUTRE EN FAIT UN COIN — revues « Hugo » et
        « Karim ». La longueur tapée du premier pan allait jusqu'à son bout
        d'axe ; le second, centré sur ce bout, lui mangeait une
        demi-épaisseur : la salle d'eau tapée à 1,60 faisait 1,565 à
        l'intérieur, le L 29,825 m² au lieu de 30. Posé à l'équerre au bout
        LIBRE de son mur de départ, le mur neuf le prolonge d'une
        demi-épaisseur (la sienne), et se décale d'autant : la face
        intérieure tombe à la cote tapée.
      */
      let prolonge: WallSeg | null = null;
      if (depart && depart.type === 'wall') {
        const ldep = segLength(depart);
        const bout = Math.hypot(a.x - depart.b.x, a.z - depart.b.z) < 1e-3
          ? 'b'
          : Math.hypot(a.x - depart.a.x, a.z - depart.a.z) < 1e-3
            ? 'a'
            : null;
        const lneuf = Math.hypot(b.x - a.x, b.z - a.z);
        if (bout && ldep > 1e-6 && lneuf > 1e-6) {
          const E = depart[bout];
          const autre = bout === 'b' ? depart.a : depart.b;
          const libreAuBout = !st.walls.some(
            (w) => w.id !== depart.id && niveauDe(w) === n && pointOnSeg(E, w.a, w.b).dist < 1e-3,
          );
          const dehors = { x: (E.x - autre.x) / ldep, z: (E.z - autre.z) / ldep };
          const uNeuf = { x: (b.x - a.x) / lneuf, z: (b.z - a.z) / lneuf };
          if (libreAuBout && Math.abs(dehors.x * uNeuf.z - dehors.z * uNeuf.x) > 0.5) {
            const d = (e && e > 0 ? Math.min(Math.max(e, 0.03), 0.6) : WALL_T) / 2;
            const glisse = (q: Pt): Pt => ({ x: q.x + dehors.x * d, z: q.z + dehors.z * d });
            prolonge = { ...depart, [bout]: glisse(E) } as WallSeg;
            a = glisse(a);
            b = glisse(b);
          }
        }
      }
      /*
        LE LONG D'UN MUR, SEUL CE QUI MANQUE SE POSE (`ceQuiManque`) : poussé
        au-delà de son bout, le trait posait un second mur sur toute sa
        longueur. Ce qui manque prolonge le mur, sous un seul « Annuler ».
      */
      /** Le bout de ce mur d'où part le trait. */
      const boutDe = (w: WallSeg): 'a' | 'b' | null =>
        Math.hypot(w.a.x - a.x, w.a.z - a.z) < 1e-3 ? 'a' : Math.hypot(w.b.x - a.x, w.b.z - a.z) < 1e-3 ? 'b' : null;
      // Une part posée avant celle-ci a pu recoudre le plan : le mur prolongé se retrouve alors par son bout.
      const hote = opts?.suite
        ? (murs.find((w) => w.id === opts.suite && boutDe(w)) ??
           murs.find((w) => boutDe(w) && pointOnSeg(w[boutDe(w)!], w[boutDe(w) === 'a' ? 'b' : 'a'], b).dist < 2e-3))
        : undefined;
      let manque = opts?.reste ? null : ceQuiManque(murs, a, b, e, opts?.duTrace);
      if (!manque) {
        trait = [a, b];
        if (!hote) a = versLAxe(a);
        b = versLAxe(b);
        // Un bout de trait posé le long d'un mur : ses deux bouts tombent au même point de l'axe.
        if (Math.hypot(b.x - a.x, b.z - a.z) < ECLAT) return undefined;
        // Ses bouts ramenés sur un mur, le trait peut en longer un autre.
        if (!opts?.reste) manque = ceQuiManque(murs, a, b, e, opts?.duTrace);
      }
      if (manque) {
        pushHistory('addWall');
        // Le mur de départ, allongé pour faire le coin (`prolonge`), va jusqu'à l'axe de celui qu'on longe.
        if (prolonge) {
          const coin = { ...prolonge, [prolonge.a === depart!.a ? 'b' : 'a']: manque.bouts[0] } as WallSeg;
          set({ walls: st.walls.map((w) => (w.id === coin.id ? coin : w)), dirty: true });
        }
        // Retracé d'un bout à l'autre, un muret devient un mur, et la cloison
        // entre deux pièces réunies les sépare de nouveau. Un bout de trait
        // posé dessus ne change rien.
        const releves = new Map<string, WallSeg>();
        for (const { mur, de, a: fin } of manque.couverts) {
          if (!(mur.nonSeparateur || mur.height < h - 0.01) || ![mur.a, mur.b].every((p) => pointOnSeg(p, de, fin).dist < 0.05)) continue;
          releves.set(mur.id, { ...aCetteHauteur(mur, Math.max(h, mur.height)), nonSeparateur: undefined });
        }
        if (releves.size > 0) set({ walls: get().walls.map((w) => releves.get(w.id) ?? w), dirty: true });
        const dehors = suiteDuGeste;
        suiteDuGeste = true;
        let neuf: string | undefined;
        try {
          for (const p of manque.parts) {
            neuf = get().addWallBetween(p.a, p.b, { epaisseur: e, duTrace: true, reste: true, suite: p.suite?.id, coupe: opts?.coupe }) ?? neuf;
          }
          if (manque.couverts.some(({ mur }) => mur.nonSeparateur && releves.has(mur.id))) redetecterUnNiveau(n, false);
        } finally {
          suiteDuGeste = dehors;
        }
        return neuf ?? manque.couverts[0].mur.id;
      }
      /*
        LÀ OÙ IL CROISE UN MUR, LES DEUX FONT UN COIN. Une cloison tracée de
        dehors à dehors traversait les deux façades sans les couper : le plan
        gardait une seule pièce. Le trait se pose en parts, de mur en mur, sous
        un seul « Annuler » ; ce qui dépasse reste où on l'a tracé.
      */
      const Lt = Math.hypot(b.x - a.x, b.z - a.z);
      const ut = { x: (b.x - a.x) / Lt, z: (b.z - a.z) / Lt };
      const coupes: { t: number; q: Pt }[] = [];
      for (const w of opts?.coupe ? [] : murs) {
        const Lw = segLength(w);
        const uw = { x: (w.b.x - w.a.x) / (Lw || 1), z: (w.b.z - w.a.z) / (Lw || 1) };
        const sinus = ut.x * uw.z - ut.z * uw.x;
        if (Lw < 0.05 || Math.abs(sinus) < 0.2) continue;
        const d = { x: w.a.x - a.x, z: w.a.z - a.z };
        const t = (d.x * uw.z - d.z * uw.x) / sinus;
        const s = (d.x * ut.z - d.z * ut.x) / sinus;
        if (t < 0.02 || t > Lt - 0.02 || s < -0.02 || s > Lw + 0.02) continue;
        // Un coin est déjà là : c'est lui qui sert.
        const q = s < 0.02 ? { ...w.a } : s > Lw - 0.02 ? { ...w.b } : { x: a.x + ut.x * t, z: a.z + ut.z * t };
        if (!coupes.some((c) => Math.hypot(c.q.x - q.x, c.q.z - q.z) < 0.02)) coupes.push({ t, q });
      }
      if (coupes.length > 0) {
        pushHistory('addWall');
        if (prolonge) {
          const coin = prolonge;
          set({ walls: get().walls.map((w) => (w.id === coin.id ? coin : w)), dirty: true });
        }
        const points = [a, ...coupes.sort((x, y) => x.t - y.t).map((c) => c.q), b];
        const dehors = suiteDuGeste;
        suiteDuGeste = true;
        let long: { id: string; l: number } | null = null;
        try {
          for (let i = 0; i + 1 < points.length; i++) {
            const pose = get().addWallBetween(points[i], points[i + 1], { epaisseur: e, duTrace: true, coupe: true });
            const l = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].z - points[i].z);
            if (pose && (!long || l > long.l)) long = { id: pose, l };
          }
        } finally {
          suiteDuGeste = dehors;
        }
        return long?.id;
      }
      // Un trait de quelques centimètres, en travers d'un mur : ses deux bouts y tombent.
      const dessous = prolonge
        ? undefined
        : murs.find((w) => pointOnSeg(a, w.a, w.b).dist < 0.02 && pointOnSeg(b, w.a, w.b).dist < 0.02);
      if (dessous) return dessous.id;
      pushHistory('addWall');
      /** Les murs de son niveau que touche ce bout. */
      const touche = (p: Pt) =>
        st.walls.filter(
          (w) => w.type === 'wall' && niveauDe(w) === n && pointOnSeg(p, w.a, w.b).dist < 0.08,
        );
      const auxBouts = [...touche(a), ...touche(b)];
      // Sans mur de départ, le groupe de ce qu'il touche : voir `splitRoom`.
      const groupe = depart?.roomId ? { roomId: depart.roomId } : groupeDesMurs(auxBouts);
      /*
        DANS UNE PIÈCE SCANNÉE, SON TRAIT EST SON AXE — comme `couperPiece` et
        `splitRoom`. Cotée au nu, elle faisait prendre les murs relevés pour
        ceux d'une voisine : leur épaisseur entière partait de la pièce neuve
        (7,03 m² pour 8,11).
      */
      const auMilieu = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      const chezLui = jeuDuNiveau(st, n);
      const dansUnReleve = roomParts(chezLui.walls, chezLui.rooms).some(
        (p) => p.surface?.exact && !estDessine(p.walls) && pointInPolygon(auMilieu, p.surface.pts),
      );
      const neuf: WallSeg = {
        id,
        type: 'wall',
        a,
        b,
        height: h,
        yCenter: solDuNiveau(st.walls, n) + h / 2,
        // Il naît à l'étage où l'on travaille : voir `addRoomBox`.
        niveau: depart?.niveau ?? st.niveauCourant,
        ...groupe,
        // Tracé à la main : voir `WallSeg.auNu`.
        ...(dansUnReleve ? { deuxFaces: true } : { auNu: true }),
        ...(e && e > 0 && Math.abs(e - WALL_T) > 1e-6
          ? { epaisseur: Math.min(Math.max(e, 0.03), 0.6) }
          : {}),
      };
      if (hote) {
        /*
          LA SUITE D'UN MUR EN A LE CORPS : sa hauteur, son épaisseur, sa face.
          Par un bout libre, c'est lui qui s'allonge, et ce qu'il porte reste à
          sa place. À un angle, ou pour un mur relevé, dont l'image tient à sa
          longueur, un second morceau le continue.
        */
        const face = coteDeLaFace(st.walls, hote);
        const tenu = face ? { auNu: undefined, vu: face, faceTenue: true } : {};
        const libre =
          !duReleve(hote.id) && !hote.texture && !hote.orthos &&
          !murs.some((w) => w !== hote && pointOnSeg(a, w.a, w.b).dist < 0.02);
        if (libre) {
          id = hote.id;
          const duDebut = boutDe(hote) === 'a';
          const gagne = duDebut ? Math.hypot(b.x - a.x, b.z - a.z) : 0;
          const glisser = <T extends { wallId: string; along: number }>(l: T[]) =>
            gagne > 0 && l.some((x) => x.wallId === id) ? l.map((x) => (x.wallId === id ? { ...x, along: x.along + gagne } : x)) : l;
          set({
            walls: st.walls.map((w) => (w === hote ? { ...w, ...tenu, [duDebut ? 'a' : 'b']: b } : w)),
            fixtures: glisser(st.fixtures),
            photos: glisser(st.photos),
            dirty: true,
          });
        } else {
          const { height, yCenter, epaisseur, nature, color, auNu, deuxFaces, vu, faceTenue } = hote;
          const corps = { height, yCenter, epaisseur, nature, color, auNu, deuxFaces, vu, faceTenue, ...tenu };
          set({ walls: [...st.walls, { ...neuf, ...corps, ...(hote.roomId ? { roomId: hote.roomId } : {}) }], dirty: true });
        }
      } else {
        set({
          walls: [...(prolonge ? st.walls.map((w) => (w.id === prolonge!.id ? prolonge! : w)) : st.walls), neuf],
          dirty: true,
        });
      }
      // Posé à « Cloison · 7 cm » : il se dessine en cloison (`devinerNature`).
      if (e && e > 0 && !hote) set({ walls: devinerLesNatures(get().walls, new Set([id])) });
      /*
        LE MUR QUI REFERME UNE PIÈCE LA FAIT APPARAÎTRE — revue « Hugo » :
        les deux pans de la cloison de sa salle d'eau posés, le plan disait
        toujours « 1 pièce, 24,0 m² ». Il fallait deviner « … » puis
        « Redétecter les pièces », et rien ne le suggérait.

        Un mur dont les DEUX bouts touchent le plan peut refermer une pièce :
        on relit son niveau, sous le même « Annuler » que le tracé, et on
        dit ce qui est apparu.
      */
      if (touche(a).length === 0 || touche(b).length === 0) {
        /*
          UNE CLOISON QUI NE FERME RIEN APPARTIENT À LA PIÈCE OÙ ELLE EST —
          revue « Karim » : le retour d'une niche n'était à personne, et la
          chambre gardait sous lui ses 6 dm² de sol. Elle entre dans la liste
          de la pièce qui la contient ; la surface au nu la retire.
        */
        const s = get();
        const milieu = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
        const jeu = jeuDuNiveau(s, n);
        const chez = new Set(
          roomParts(jeu.walls, jeu.rooms)
            .filter((p) => p.surface && pointInPolygon(milieu, p.surface.pts))
            .map((p) => p.roomId),
        );
        if (chez.size > 0) {
          set({
            rooms: s.rooms.map((r) =>
              chez.has(r.id) && r.wallIds && !r.wallIds.includes(id) ? { ...r, wallIds: [...r.wallIds, id] } : r,
            ),
          });
        }
        return id;
      }
      const avant = st.rooms.filter((r) => niveauDe(r) === n).length;
      if (!redetecterUnNiveau(n, false)) return id;
      const s = get();
      // Recousu, le mur a pu changer de nom : c'est celui qui porte son milieu.
      const milieu = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      const lui =
        s.walls.find((w) => w.id === id) ??
        s.walls.find((w) => niveauDe(w) === n && pointOnSeg(milieu, w.a, w.b).dist < 0.01);
      if (s.rooms.filter((r) => niveauDe(r) === n).length > avant && lui) {
        const bordees = roomParts(s.walls, s.rooms).filter(
          (p) => p.surface && s.rooms.find((r) => r.id === p.roomId)?.wallIds?.includes(lui.id),
        );
        const neuve = bordees.reduce<RoomPart | null>(
          (m, p) => (!m || p.surface!.area < m.surface!.area ? p : m),
          null,
        );
        if (neuve?.surface) {
          astuce(
            // L'outil encore en main, toucher la pièce poserait un coin.
            `Nouvelle pièce : ${neuve.surface.area.toFixed(1).replace('.', ',')} m².${s.traceEnCours ? '' : ' Touchez-la pour la nommer.'}`,
            { icone: 'rooms', famille: 'trace' },
          );
        }
      } else if (lui) {
        /*
          LE PLACARD QU'ON VIENT DE FERMER — revue « Karim » : sans porte et
          sous 1,2 m², il se lit comme une gaine (poché noir, hors des
          surfaces), et rien ne le disait. On le dit, avec de quoi le compter.
        */
        const jeu = jeuDuNiveau(s, n);
        const recoin = massifsTechniques(jeu.walls, jeu.openings, jeu.rooms).find((c) =>
          c.some((p) => pointOnSeg(p, lui.a, lui.b).dist < 0.01),
        );
        if (recoin) {
          const at = {
            x: recoin.reduce((t, p) => t + p.x, 0) / recoin.length,
            z: recoin.reduce((t, p) => t + p.z, 0) / recoin.length,
          };
          astuce('Recoin fermé sans porte : compté comme une gaine, en noir.', {
            icone: 'rooms',
            action: { label: 'C’est un placard', faire: () => get().declarerRecoin(at) },
          });
        }
      }
      return lui?.id ?? id;
    }),

    setEpaisseurMur: (id, epaisseur) => {
      if (!sontFinis(epaisseur) || epaisseur <= 0) return;
      const st = get();
      const w = st.walls.find((x) => x.id === id);
      if (!w) return;
      // Trois centimètres (une plaque collée) à soixante (un mur de pierre).
      const e = Math.min(Math.max(epaisseur, 0.03), 0.6);
      const e0 = w.epaisseur ?? WALL_T;
      if (Math.abs(e0 - e) < 1e-6) return;
      pushHistory(`epaisseur:${id}`);
      set({
        // L'épaisseur dite peut changer la nature devinée (7 cm : une
        // cloison) — jamais une nature choisie. Voir `devinerNature`.
        walls: devinerLesNatures(
          st.walls.map((x) => {
            if (x.id !== id) return x;
            // Revenue à l'épaisseur de tous, elle ne s'écrit plus : le mur
            // redevient comme ceux que RoomPlan a relevés.
            const reste: WallSeg = { ...x };
            delete reste.epaisseur;
            return Math.abs(e - WALL_T) < 1e-6 ? reste : { ...reste, epaisseur: e };
          }),
          new Set([id]),
        ),
        dirty: true,
      });
      /*
        LA FACE DE LA PIÈCE NE BOUGE PAS — revues « Sophie » et « Karim » : un
        mur dessiné aux cotes intérieures qu'on épaississait gardait son axe,
        et mordait la pièce (séjour 5,10 → 5,07, la maison −1 m²). Un mur qui
        ne borde qu'UNE pièce s'épaissit vers le dehors : son axe recule
        d'une demi-différence, et ses voisins le suivent. Une cloison entre
        deux pièces garde son axe : elle prend sur les deux.
      */
      if (w.auNu) {
        const bordees = st.rooms.filter((r) => (r.wallIds ?? []).includes(id) && niveauDe(r) === niveauDe(w));
        const L = segLength(w);
        if (bordees.length === 1 && L > 1e-6) {
          const dedans = interiorSide(w, st.walls, st.rooms);
          const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
          const recul = (e - e0) / 2;
          // `dedans` dit le côté de la pièce par rapport à (−uz, ux) : on recule de l'autre.
          get().moveWall(id, u.z * dedans * recul, -u.x * dedans * recul, false, `epaisseur:${id}`);
        }
      }
      if (gesteEnCours === 0) horsDesMursNeufs(st);
    },

    coterLeMurEntier: (id, longueur, vuDe) => {
      const st = get();
      const w = st.walls.find((x) => x.id === id);
      if (!w || !sontFinis(longueur) || longueur <= 0) return;
      const jeu = jeuDuNiveau(st, niveauDe(w));
      const parts = roomParts(jeu.walls, jeu.rooms);
      const e = murEntier(jeu.walls, parts, id, vuDe);
      if (!e) return;
      // `setWallLength` compte sur la plus longue des deux faces ; on a tapé celle de cette pièce-ci.
      const ecart = longueur - longueurDuMur(jeu.walls, e, parts);
      if (e.ids.length < 2) return get().setWallLength(id, longueurCotee(jeu.walls, w, parts) + ecart, { auNu: !!w.auNu });
      if (Math.abs(ecart) < 1e-6) return;
      coterSesMorceaux(id, ecart, e);
      if (get().walls !== st.walls) return;
      let aLEtroit = baiesALEtroit;
      if (aLEtroit) useAstuce.getState().retirer('historique');
      // D'un seul trait, une pièce s'ouvrirait. Son dernier morceau seul, alors : tout ce qui est au-delà se pousse. Sinon rien, et l'app le dit.
      const aBouge = Math.abs(e.mur.b.x - e.mur.a.x) >= Math.abs(e.mur.b.z - e.mur.a.z) ? e.mur.a.x > e.mur.b.x : e.mur.a.z > e.mur.b.z;
      const bout = jeu.walls.find((x) => x.id === e.morceaux[aBouge ? 0 : e.morceaux.length - 1].id)!;
      const cible = longueurCotee(jeu.walls, bout, parts) + ecart;
      const poses = pointsPoses;
      if (cible > 0.1) get().setWallLength(bout.id, cible, { auNu: !!bout.auNu });
      aLEtroit ||= baiesALEtroit;
      const apres = jeuDuNiveau(get(), niveauDe(w));
      const ps = roomParts(apres.walls, apres.rooms);
      const la = murEntier(apres.walls, ps, id, vuDe);
      if (la && Math.abs(longueurDuMur(apres.walls, la, ps) - longueur) < 0.006 && fermees(get()) >= fermees(st) && enLAir(get()) <= enLAir(st)) return;
      if (get().walls !== st.walls) {
        rendreLeDepart(st, poses);
      }
      useAstuce.getState().retirer('historique');
      astuce(aLEtroit ? BAIES_A_L_ETROIT : longueurInchangee(longueur, false, pieceAMesurer(st, id, e.piece)), { icone: 'cotes', famille: 'historique' });
    },

    setEpaisseurDuMur: (id, epaisseur, vuDe) => {
      const st = get();
      const w = st.walls.find((x) => x.id === id);
      if (!w || !sontFinis(epaisseur) || epaisseur <= 0) return;
      const jeu = jeuDuNiveau(st, niveauDe(w));
      const parts = roomParts(jeu.walls, jeu.rooms);
      const e = murEntier(jeu.walls, parts, id, vuDe);
      if (!e || e.ids.length < 2) return get().setEpaisseurMur(id, epaisseur);
      const avant = epaisseurDe(w);
      get().surChaqueMorceau(e.ids, `epaisseur:${id}`, (la, un) => {
        // Un par un, chacun reculerait de son côté : ils prennent leur épaisseur, puis le mur recule d'un bloc.
        const auNu = la.walls.find((x) => x.id === un)!.auNu;
        set({ walls: la.walls.map((x) => (x.id === un ? { ...x, auNu: undefined } : x)) });
        get().setEpaisseurMur(un, epaisseur);
        if (auNu) set({ walls: get().walls.map((x) => (x.id === un ? { ...x, auNu } : x)) });
      });
      // La même règle que `setEpaisseurMur` : en façade, il s'épaissit vers le dehors ; entre deux pièces, des deux côtés.
      const partage = (un: string) => jeu.rooms.filter((r) => r.wallIds?.includes(un)).length > 1;
      if (!w.auNu || e.ids.every(partage) || ligneDuMur(jeu.walls, parts, id, vuDe)!.ids.length !== e.ids.length) return horsDesMursNeufs(st);
      const neuve = epaisseurDe(get().walls.find((x) => x.id === id)!);
      const L = segLength(w);
      const recul = ((neuve - avant) / 2) * e.cote;
      dansLeMemeGeste(() => get().bougerLeMur(id, ((w.b.z - w.a.z) / L) * recul, (-(w.b.x - w.a.x) / L) * recul, vuDe, `epaisseur:${id}`));
    },

    surChaqueMorceau: sansTraceSiRien<Parameters<ScanState['surChaqueMorceau']>>((ids, cle, geste) => {
      pushHistory(cle);
      dansLeMemeGeste(() => {
        for (const id of ids) if (get().walls.some((w) => w.id === id)) geste(get(), id);
      });
    }),

    surLeMur: (id, vuDe, geste) => {
      const depart = get();
      const w = depart.walls.find((x) => x.id === id);
      const jeu = w && jeuDuNiveau(depart, niveauDe(w));
      const e = jeu ? murEntier(jeu.walls, roomParts(jeu.walls, jeu.rooms), id, vuDe) : null;
      if (!e || e.ids.length < 2 || essaiABlanc) return geste(depart);
      const uni = dUnSeulTenant(depart, e);
      const essai: Essai = { etat: uni, ecrit: false };
      let rendu: ReturnType<typeof geste>;
      essaiABlanc = essai;
      try {
        rendu = geste(uni);
      } finally {
        essaiABlanc = null;
      }
      const { etat } = essai;
      if (!essai.ecrit) return rendu;
      // Ce que le geste n'a pas touché reste l'objet d'avant ; le reste retourne sur son morceau.
      const rendre = <T extends { id: string; wallId: string; along: number; side?: 1 | -1 }>(avant: T[], reunis: T[], apres: T[]): T[] => {
        const tels = new Map(reunis.map((x, i) => [x, avant[i]]));
        return apres.map((x) => tels.get(x) ?? enMorceaux([x], e)[0]);
      };
      if (essai.cle) pushHistory(essai.cle);
      const { openings, objects, ceiling, pendingJoin, ecarte } = etat;
      set({
        pendingJoin,
        ecarte,
        openings,
        objects,
        ceiling,
        fixtures: etat.fixtures === uni.fixtures ? depart.fixtures : rendre(depart.fixtures, uni.fixtures, etat.fixtures),
        photos: etat.photos === uni.photos ? depart.photos : rendre(depart.photos, uni.photos, etat.photos),
        ...(etat.rooms === uni.rooms ? {} : { rooms: etat.rooms.map((r, i) => (uni.rooms[i] === r ? depart.rooms[i] : { ...r, wallIds: depart.rooms.find((x) => x.id === r.id)?.wallIds ?? r.wallIds })) }),
        dirty: true,
      });
      return rendu;
    },

    epaissirPourLeCaisson: (ids) => {
      pushHistory('caisson');
      dansLeMemeGeste(() => ids.forEach((id) => get().setEpaisseurMur(id, CAISSON_MIN)));
    },

    setNatureMur: (id, nature) => {
      const st = get();
      const w = st.walls.find((x) => x.id === id);
      if (!w || w.type !== 'wall') return;
      if ((w.nature ?? null) === nature && !w.natureDevinee) return;
      // Rien ne tient sur un garde-corps : ce que ce mur porte s'en va avec lui, et un seul « Annuler » le rend (voir `ceQuiNeTientPlus`).
      const partent = nature === 'gardecorps' ? ceQuiNeTientPlus(w, st) : null;
      // Un geste discret : chaque choix s'annule pour lui-même.
      pushHistory('natureMur');
      set({
        ...(partent?.baies.size ? { openings: st.openings.filter((o) => !partent.baies.has(o.id)) } : {}),
        ...(partent?.meubles.size ? { objects: st.objects.filter((o) => !partent.meubles.has(o.id)) } : {}),
        ...(partent?.appareils.size ? sansLiensMorts(st.fixtures.filter((f) => !partent.appareils.has(f.id)), st.ceiling) : {}),
        walls: st.walls.map((x) => {
          if (x.id !== id) return x;
          const reste: WallSeg = { ...x };
          delete reste.nature;
          // Choisie : elle n'est plus devinée, et ne se reprendra plus seule.
          delete reste.natureDevinee;
          return nature ? { ...reste, nature } : reste;
        }),
        dirty: true,
      });
    },

    setBordsDuBalcon: (ids, gardeCorps) => {
      const vises = new Set(ids);
      pushHistory('natureMur');
      set({
        walls: get().walls.map((x) => {
          if (!vises.has(x.id)) return x;
          const reste: WallSeg = { ...x };
          delete reste.nature;
          delete reste.natureDevinee;
          return gardeCorps ? { ...reste, nature: 'gardecorps' } : reste;
        }),
        dirty: true,
      });
    },

    devinerLesNaturesDuPlan: () => {
      const st = get();
      const apres = devinerLesNatures(st.walls);
      if (apres === st.walls) return 0;
      const avant = new Map(st.walls.map((w) => [w.id, w]));
      const n = apres.filter((w) => (avant.get(w.id)?.nature ?? null) !== (w.nature ?? null)).length;
      pushHistory('natureMur');
      set({ walls: apres, dirty: true });
      return n;
    },

    declarerRecoin: avecSesBalcons<Parameters<ScanState['declarerRecoin']>, void>((at, nom = 'Placard') => {
      const n = get().niveauCourant;
      pushHistory('declarerRecoin');
      if (!redetecterUnNiveau(n, false, at)) return;
      const s = get();
      const lui = roomParts(s.walls, s.rooms).find(
        (p) =>
          p.surface &&
          pointInPolygon(at, p.surface.pts) &&
          s.rooms.find((r) => r.id === p.roomId && niveauDe(r) === n)?.declaree,
      );
      if (!lui) return;
      const pris = new Set(
        s.rooms.filter((r) => niveauDe(r) === n && r.id !== lui.roomId).map((r) => r.name),
      );
      let nomLibre = nom;
      for (let k = 2; pris.has(nomLibre); k++) nomLibre = `${nom} ${k}`;
      set({ rooms: s.rooms.map((r) => (r.id === lui.roomId ? { ...r, name: nomLibre } : r)) });
    }),

    comblerTrou: rangeApres<Parameters<ScanState['comblerTrou']>, void>((trou) => {
      const st = get();
      const ecart = Math.hypot(trou.b.x - trou.a.x, trou.b.z - trou.a.z);
      if (ecart < 0.02) return;
      pushHistory('comblerTrou');
      const n = niveauDe(st.walls.find((w) => w.id === trou.wallA));
      /*
        LE COIN RATÉ SE FERME EN PROLONGEANT LES DEUX MURS jusqu'à leur point
        de rencontre (voir `TrouDeReleve.coin`), et la pièce qu'il ouvrait
        réapparaît aussitôt, sous le même « Annuler ».
      */
      if (trou.coin) {
        const c = trou.coin;
        const pres = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z) < 1e-4;
        set({
          walls: st.walls.map((w) => {
            if (niveauDe(w) !== n) return w;
            const a = pres(w.a, trou.a) || pres(w.a, trou.b) ? { ...c } : w.a;
            const b = pres(w.b, trou.a) || pres(w.b, trou.b) ? { ...c } : w.b;
            return a === w.a && b === w.b ? w : { ...w, a, b };
          }),
          dirty: true,
        });
        redetecterUnNiveau(n, false);
        return;
      }
      const h = hauteurDuNiveau(st.walls, st.niveauCourant);
      const mur: WallSeg = {
        id: numeroNeuf('mur'),
        type: 'wall',
        a: { ...trou.a },
        b: { ...trou.b },
        height: h,
        yCenter: solDuNiveau(st.walls, n) + h / 2,
        // Le morceau neuf appartient à la pièce de ses voisins : sans ça
        // il flotterait hors de tout, et la surface ne se refermerait pas.
        roomId: st.walls.find((w) => w.id === trou.wallA)?.roomId,
      };
      /*
        UNE PORTE MANQUÉE RESTE UNE PORTE.

        Entre soixante centimètres et un mètre trente, un trou de relevé
        n'est pas un défaut de maçonnerie : c'est la menuiserie que la
        caméra a traversée. On la repose donc, sur toute la largeur du
        manque — et si l'on s'est trompé, « Fermer » la referme d'un
        appui, puisque le geste existe.
      */
      const porte: WallSeg[] =
        ecart >= 0.6 && ecart <= 1.3
          ? [
              {
                id: numeroNeuf('op'),
                type: 'door',
                roomId: mur.roomId,
                ...(niveauDe(mur) !== NIVEAU_RDC ? { niveau: niveauDe(mur) } : {}),
                a: { ...trou.a },
                b: { ...trou.b },
                height: Math.min(2.05, h * 0.85),
                yCenter: mur.yCenter - h / 2 + Math.min(2.05, h * 0.85) / 2,
              },
            ]
          : [];
      set({
        walls: [...st.walls, mur],
        openings: [...st.openings, ...porte],
        dirty: true,
      });
      // Le contour s'est refermé : la pièce se relit, sous le même « Annuler ».
      redetecterUnNiveau(n, false);
    }),

    fermerLaPiece: (fermetures) => {
      const st = get();
      if (fermetures.length === 0) return null;
      pushHistory('fermerLaPiece');
      const avant = new Set(st.walls.map((w) => w.id));
      dansLeMemeGeste(() => {
        for (const f of fermetures) if (f.trou) get().comblerTrou(f.trou);
        const murs = fermetures.filter((f) => !f.trou);
        if (murs.length === 0) return;
        const { walls, niveauCourant: n } = get();
        const h = hauteurDuNiveau(walls, n);
        const yCenter = solDuNiveau(walls, n) + h / 2;
        set({
          walls: avecLesFermetures(walls, murs, (a, b) => ({ id: numeroNeuf('mur'), type: 'wall', a, b, height: h, yCenter, ...(n === NIVEAU_RDC ? {} : { niveau: n }) } as WallSeg)),
          dirty: true,
        });
        redetecterUnNiveau(n, false);
      });
      // Un mur coupé par le neuf reçoit aussi un identifiant (« …#1 ») : ce n'est pas celui qu'on vient de poser.
      return get().walls.filter((w) => !avant.has(w.id) && !w.id.includes('#')).sort((a, b) => segLength(b) - segLength(a))[0]?.id ?? null;
    },

    reparer: (changes) => {
      pushHistory('reparer');
      set({ ...changes, dirty: true });
    },

    /*
      TIRER UNE PIECE AU DOIGT — releve du patron : « a la selection d'une
      piece a ajouter, elle se place automatiquement et impossible de creer
      des murs pour faire la piece facilement. Il faut repenser un systeme
      complet facile pour l'utilisateur ».

      L'application posait la piece TOUTE SEULE : elle cherchait le mur
      exterieur le plus long, s'accolait dessus, et prenait SA longueur. Le
      resultat est une piece qu'on n'a pas choisie, a un endroit qu'on n'a
      pas vise, aux cotes qu'on n'a pas demandees — une « chambre 3 x 3 »
      sortant en 5 x 3 parce que le mur d'appui faisait cinq metres.

      Deux coins suffisent a decrire un rectangle, et un rectangle decrit
      presque toutes les pieces d'un logement. Pour un L, on en tire deux et
      on les fusionne : l'application sait deja le faire.

      ET LA CLOISON RESTE PARTAGEE : un cote qui tombe sur un mur existant
      ne le double pas, il le REPREND. Une seule maconnerie entre deux
      pieces, cotee une fois, equipee des deux cotes — sans quoi le metre
      compte double et « fusionner » n'a plus rien a reunir.
    */
    /*
      UNE PIECE BASIQUE, POSEE DEVANT SOI.

      Releve du patron, apres essai du geste precedent : « le "ajouter une
      piece" ne montre pas qu'il faut creer la piece, et de plus au
      glissement, ca s'annule tout seul avec le deplacement du plan ».

      Tirer un rectangle dans le vide ne montre rien : un ecran qui attend un
      geste qu'il n'annonce pas est un ecran ou il ne se passe rien. On POSE
      donc la piece — on la voit, elle est la — et ce qui reste a faire se
      lit sur elle : des pointilles disent « pas encore arretee », ses cotes
      s'attrapent comme celles d'un meuble, et le doigt la pousse ou l'on
      veut. Trois gestes qu'on connait deja, sur un objet qu'on voit.

      AU MILIEU DE CE QUI EXISTE, parce que c'est la que l'oeil est deja
      pose. Sur un plan vierge, a l'origine — il n'y a pas d'ailleurs.
    */
    addRoomLibre: avecSesBalcons<Parameters<ScanState['addRoomLibre']>, ReturnType<ScanState['addRoomLibre']>>((largeur, profondeur, nom, opts) => {
      const st = get();
      // Des cotes intérieures : les axes passent une demi-épaisseur plus loin, de chaque côté.
      const t = opts?.auNu ? WALL_T : 0;
      const l = Math.min(MUR_MAX_M, Math.max(0.6, largeur) + t);
      const p = Math.min(MUR_MAX_M, Math.max(0.6, profondeur) + t);
      const auNiveau = st.walls.filter((w) => niveauDe(w) === st.niveauCourant);
      const xs = auNiveau.flatMap((w) => [w.a.x, w.b.x]);
      const zs = auNiveau.flatMap((w) => [w.a.z, w.b.z]);
      /*
        LA PREMIÈRE PIÈCE D'UN NIVEAU VIDE SE POSE D'APLOMB — revue « Léa » :
        elle se posait à onze mètres, à côté du rez-de-chaussée, et il
        fallait la ramener au doigt, à deux millimètres près. Elle part du
        coin de l'emprise du niveau de référence (le dessous, à défaut le
        dessus) : une enveloppe aux mêmes cotes tombe pile dessus.
      */
      const ref = auNiveau.length === 0
        ? niveauDeReference(niveauxPresents(st.walls, st.rooms), st.niveauCourant)
        : null;
      const sous = ref === null ? [] : st.walls.filter((w) => niveauDe(w) === ref);
      const cx = xs.length > 0
        ? (Math.min(...xs) + Math.max(...xs)) / 2
        : sous.length > 0
          ? Math.min(...sous.flatMap((w) => [w.a.x, w.b.x])) + l / 2
          : l / 2;
      const cz = zs.length > 0
        ? (Math.min(...zs) + Math.max(...zs)) / 2
        : sous.length > 0
          ? Math.min(...sous.flatMap((w) => [w.a.z, w.b.z])) + p / 2
          : p / 2;
      /*
        ELLE S'ACCOLE — essai au banc du 01/01/2027 : la chambre flottait à
        côté du séjour, et il fallait l'y ramener au doigt. Elle prend la
        meilleure cloison (voir `placeDePiece`) ; aucune ne convient, elle se
        pose à côté, jamais dessus.
      */
      const plan = planDuNiveau();
      const vers = { x: cx, z: cz };
      const accolee = placeALaCloison(plan, l, p, vers, { avecPorte: true }) ?? placeALaCloison(plan, l, p, vers);
      const place = accolee ?? aCote(plan, l, p, vers);
      const id = get().addRoomRect({ x: place.x0, z: place.z0 }, { x: place.x1, z: place.z1 }, nom);
      if (!id) return null;
      set({
        rooms: get().rooms.map((r) => (r.id === id ? { ...r, neuve: true } : r)),
      });
      if (accolee) {
        // La cloison commune n'en fait qu'une : la fin du même geste, un seul « Annuler ».
        dansLeMemeGeste(() => get().moveRoom(id, 0, 0));
      }
      return id;
    }),

    remettreDAplomb: sansTraceSiRien((wallIds) => {
      const avant = get();
      const niveau = avant.niveauCourant;
      const lire = () => {
        const jeu = jeuDuNiveau(get(), niveau);
        return {
          maux: checkPlan(jeu.walls, jeu.rooms, jeu.openings).filter((i) => i.severity === 'alerte' || i.kind === 'murCourt' || i.kind === 'murIsole').length,
          aires: new Map(roomParts(jeu.walls, jeu.rooms).map((r) => [r.roomId, r.surface?.area ?? 0])),
        };
      };
      const depart = lire();
      const murs = wallIds.flatMap((id) => avant.walls.find((w) => w.id === id) ?? []);
      const pieces = (w: WallSeg) => avant.rooms.filter((r) => r.wallIds?.includes(w.id));
      // La plus petite bouge : c'est elle qu'on vient de poser à côté de l'autre.
      const aBouger = [...new Set(murs.flatMap(pieces))].sort((r, v) => (depart.aires.get(r.id) ?? 0) - (depart.aires.get(v.id) ?? 0));
      const essais: (() => void)[] = murs.filter((w) => pieces(w).length === 0).map((w) => () => get().removeWall(w.id));
      // Le relevé range parfois un bout de mur isolé parmi ceux d'une pièce : il se retire quand même.
      if (murs.length === 1 && aBouger.length > 0) essais.push(() => get().removeWall(murs[0].id));
      for (const r of aBouger) essais.push(() => get().moveRoom(r.id, 0, 0));
      // L'aimant a suivi un autre mur : tout droit vers celui qu'elle double.
      for (const r of aBouger) {
        const sien = murs.find((w) => r.wallIds?.includes(w.id))!;
        const autre = murs.find((w) => w !== sien);
        if (!autre) continue;
        const l = segLength(autre) || 1;
        const n = { x: -(autre.b.z - autre.a.z) / l, z: (autre.b.x - autre.a.x) / l };
        const m = { x: (sien.a.x + sien.b.x) / 2, z: (sien.a.z + sien.b.z) / 2 };
        const e = (autre.a.x - m.x) * n.x + (autre.a.z - m.z) * n.z;
        essais.push(() => get().moveRoom(r.id, n.x * e, n.z * e));
      }
      // Sa place ne convient pas : elle va à la meilleure, avec ce qu'elle contient.
      for (const r of aBouger) {
        const plan = planDuNiveau();
        const contour = plan.contours.get(r.id);
        if (!contour) continue;
        const partages = new Set(plan.rooms.filter((x) => x.id !== r.id).flatMap((x) => x.wallIds ?? []));
        const sans = { ...plan, rooms: plan.rooms.filter((x) => x.id !== r.id), walls: plan.walls.filter((w) => !r.wallIds?.includes(w.id) || partages.has(w.id)), contours: new Map([...plan.contours].filter(([id]) => id !== r.id)) };
        const [xs, zs] = [contour.map((p) => p.x), contour.map((p) => p.z)];
        const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
        const vers = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
        for (const place of [placeALaCloison(sans, x1 - x0, z1 - z0, vers, { avecPorte: true }), aCote(sans, x1 - x0, z1 - z0, vers)])
          if (place) essais.push(() => get().moveRoom(r.id, place.x0 - x0, place.z0 - z0));
      }
      for (const faire of essais) {
        faire();
        const apres = lire();
        const juste = [...depart.aires].every(([id, aire]) => Math.abs((apres.aires.get(id) ?? 0) - aire) < 0.02);
        if (apres.maux < depart.maux && (juste || murs.length === 1)) return true;
        const { walls, rooms, openings, fixtures, photos, objects, ceiling, notes, mesures } = avant;
        set({ walls, rooms, openings, fixtures, photos, objects, ceiling, notes, mesures });
      }
      return false;
    }),

    poserUnePiece: avecSesBalcons(rangeApres<Parameters<ScanState['poserUnePiece']>, ReturnType<ScanState['poserUnePiece']>>((largeur, profondeur, nom, ou = {}) => {
      const plan = planDuNiveau();
      // La première du niveau : d'aplomb sur celui du dessous, et rien à quoi s'accrocher.
      if (!plan.walls.some((w) => w.type === 'wall')) {
        const id = get().addRoomLibre(largeur, profondeur, nom, { auNu: true });
        if (id) {
          get().arreterPiece(id);
          percerLaPiece(id);
        }
        return id;
      }
      const l = Math.min(MUR_MAX_M, Math.max(0.6, largeur) + WALL_T);
      const p = Math.min(MUR_MAX_M, Math.max(0.6, profondeur) + WALL_T);
      const xs = plan.walls.flatMap((w) => [w.a.x, w.b.x]);
      const zs = plan.walls.flatMap((w) => [w.a.z, w.b.z]);
      const vers = ou.doigt ?? { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
      const placard = estUnPlacard(nom);
      const balcon = estUnBalcon(nom);
      /** On doit pouvoir y entrer ; un placard, l'ouvrir, et sans murer une porte qui est déjà là. */
      const sens = { auLongDuMur: placard || balcon, balcon };
      const entree = { ...sens, avecPorte: true, ...(placard ? { passage: FACADE_MIN, sansPorte: true } : balcon ? { passage: PORTE_FENETRE_MIN } : {}) };
      const detour = (id: string) => {
        const usage = usageDe(plan.rooms, id);
        return placard ? rangePar(usage) : passagePar(usage, balcon);
      };
      const contours = [...plan.contours.values()];
      /** On n'entre pas dans une chambre par un placard. */
      const parOu = (id: string) => (estUnPlacard(plan.rooms.find((x) => x.id === id)?.name) ? 9 : detour(id));
      /*
        ON N'ENTRE PAS DANS LA CUISINE PAR LA CHAMBRE (choix 94, voté) : contre une
        pièce de passage d'abord, même un peu plus loin ; puis la cuisine, le garage ;
        contre une chambre ou une salle d'eau quand il n'y a rien d'autre ; et contre un balcon en dernier.
        Des toilettes ou une salle d'eau donnent sur l'entrée ou le couloir plutôt que sur le séjour.
      */
      const deLEau = ['wc', 'sdb'].includes(roomUse(nom));
      const chezQui = (de: number, a: number) => (id: string) => parOu(id) >= de && parOu(id) <= a;
      const parRangs = [[...(deLEau ? [chezQui(0, 0)] : []), chezQui(0, 1)], [chezQui(2, 3)], [chezQui(4, 7)]];
      /*
        UN MUR DE BIAIS, ou un plan relevé de travers : la pièce s'y accole dans
        son sens à lui. `addRoomBox` sait le faire ; d'aplomb, elle y laisserait un coin vide.
      */
      const deBiais = (w: WallSeg) => Math.min(Math.abs(w.b.x - w.a.x), Math.abs(w.b.z - w.a.z)) > 0.02 * segLength(w);
      const touche = ou.mur ? plan.walls.find((w) => w.id === ou.mur) : undefined;
      const penches = plan.walls.filter(
        (w) =>
          w.type === 'wall' &&
          deBiais(w) &&
          plan.rooms.filter((r) => r.wallIds?.includes(w.id)).length === 1 &&
          !plan.openings.some((o) => o.type === 'window' && perceeDans(o, w, plan.walls)),
      );
      /*
        ELLE RESTE OÙ LE DOIGT LA MET — recul du 02/01/2027 : des WC menés à l'angle de
        l'exemple s'en écartaient de trente centimètres, pour un meuble derrière la cloison.
        C'est sa porte qui s'arrange, ou le meuble qui fait un pas de côté (`geometry/degagerLaPorte`).
        Rien ne s'écarte : d'un pas au plus, si sa porte s'y ouvre ; sinon elle reste là, et on le dit.
      */
      const sansMeubles = placard || balcon ? plan : { ...plan, objects: [] };
      const lesFixes = placard || balcon ? plan : { ...plan, objects: plan.objects.filter((o) => !peutSEcarter(o, plan.objects)) };
      /** Celle du doigt, quand sa porte y bute : on n'en cherche une autre que sur le même mur, à un pas. */
      let laSienne: (Boite & { mur?: string }) | null = null;
      /** Les places essayées, où la soudure l'aurait poussée sur une voisine. */
      const sauf: Boite[] = [];
      const placeIci = (): { place: Boite; accolee: boolean; entrable?: boolean; par?: (id: string) => boolean } | { penche: WallSeg } => {
        if (ou.doigt) {
          const { x, z } = ou.doigt;
          const aPortee = (b: Boite | null, portee: number) => !!b && Math.hypot((b.x0 + b.x1) / 2 - x, (b.z0 + b.z1) / 2 - z) <= portee;
          const ici: Boite = { x0: x - l / 2, x1: x + l / 2, z0: z - p / 2, z1: z + p / 2 };
          // Loin de tout mur, et la place est nette : on l'a voulue là. Un placard ou un balcon, lui, va à un mur : plus loin.
          const k = placard || balcon ? LARGE_DE_L_ANNEXE : 0.5;
          const auLarge = estLibre({ x0: ici.x0 - k, x1: ici.x1 + k, z0: ici.z0 - k, z1: ici.z1 + k }, plan.walls, contours);
          // Deux pas plus loin, on peut y entrer : elle y va plutôt que de se poser là sans porte. Un placard ou
          // un balcon sans porte ne sert à rien : aussi loin qu'il le faut.
          const portee = (placard || balcon) && !auLarge ? Infinity : 2 * PORTEE_DE_LA_PIECE;
          const entrable = placeALaCloison(laSienne ? lesFixes : sansMeubles, l, p, vers, { doigt: ou.doigt, ...entree, ...(laSienne ? { mur: laSienne.mur } : {}), sauf });
          const place = aPortee(entrable, portee) ? entrable : placeALaCloison(plan, l, p, vers, { doigt: ou.doigt, ...sens, sauf });
          if (place && (place === entrable || aPortee(place, PORTEE_DE_LA_PIECE))) return { place, accolee: true, entrable: place === entrable };
          const loin = (w: WallSeg) => pointOnSeg(ou.doigt!, w.a, w.b).dist;
          const penche = penches.sort((v, w) => loin(v) - loin(w))[0];
          if (penche && loin(penche) < Math.max(l, p) / 2 + PORTEE_DE_LA_PIECE) return { penche };
          // Plus près, elle boucherait une fenêtre.
          if (auLarge) return { place: ici, accolee: false };
          if (place) return { place, accolee: true };
        } else {
          if (touche && deBiais(touche)) return { penche: touche };
          // Le mur touché d'abord, et là où l'on peut y entrer d'abord.
          const essais = [
            ...(touche ? [{ mur: touche.id, ...entree }, ...(placard ? [] : [{ mur: touche.id, ...sens }])] : []),
            // Chez la même pièce, là où la porte s'ouvre d'abord ; plutôt un meuble à pousser qu'une chambre à traverser.
            ...(touche || placard || balcon
              ? [{ detour: parOu, ...entree, libre: true }]
              : parRangs.flatMap((rang) => [true, false].flatMap((libre) => rang.map((par) => ({ detour: parOu, par, ...entree, libre }))))),
            { detour: parOu, ...entree },
            { detour: parOu, sansPorte: placard, ...sens },
          ];
          for (const e of essais) {
            const place = placeALaCloison(plan, l, p, vers, { ...e, sauf });
            if (place) return { place, accolee: true, entrable: 'avecPorte' in e, ...('par' in e ? { par: e.par } : {}) };
          }
        }
        const penche = penches.sort((v, w) => segLength(w) - segLength(v))[0];
        return penche ? { penche } : { place: aCote(plan, l, p, vers), accolee: false };
      };
      const avant = get();
      /** Le premier essai fait le point de reprise ; les suivants sont le même geste. */
      let entame = false;
      const essayer = (faire: () => string | null): string | null => {
        let r: string | null = null;
        if (entame) dansLeMemeGeste(() => (r = faire()));
        else r = faire();
        entame = true;
        return r;
      };
      const poser = (b: Boite) => essayer(() => get().addRoomRect({ x: b.x0, z: b.z0 }, { x: b.x1, z: b.z1 }, nom, { seule: true }));
      const rendre = () =>
        set({ walls: avant.walls, rooms: avant.rooms, openings: avant.openings, fixtures: avant.fixtures, photos: avant.photos, objects: avant.objects });
      const surfacesDe = () => new Map(roomParts(get().walls, get().rooms.filter((r) => niveauDe(r) === get().niveauCourant)).map((x) => [x.roomId, x.surface]));
      const airesAvant = surfacesDe();
      const eclatsAvant = eclatsDe(plan.walls).length;
      /** Soudée à une voisine, et sur aucune. */
      const tient = (id: string, aElle: Set<string>) => {
        const parts = surfacesDe();
        const sol = (r: string) => parts.get(r)?.pts ?? [];
        const siens = new Set(get().rooms.find((r) => r.id === id)!.wallIds);
        return (
          // Le mur d'une voisine, ou un mur tracé seul qui devient le sien.
          (plan.rooms.some((r) => get().rooms.find((x) => x.id === r.id)?.wallIds?.some((w) => siens.has(w))) || [...siens].some((w) => !aElle.has(w.split('#')[0]))) &&
          !plan.rooms.some((r) => sol(r.id).length > 2 && seChevauchent(sol(id), sol(r.id), 0.03)) &&
          !mordUneBaie(get().walls.filter((w) => siens.has(w.id)), plan.openings, plan.walls)
        );
      };
      /**
       * CE QUE LA POSE LAISSE DE TRAVERS : une surface qui n'est pas celle qu'on a demandée, une voisine rognée,
       * un mur doublé, un éclat. Zéro : elle est juste. Le contrôle du plan le verrait ; autant essayer la place d'après.
       */
      const travers = (id: string) => {
        const aires = surfacesDe();
        const ecart = (r: string, voulue: number | undefined) => Math.abs((aires.get(r)?.area ?? 0) - (voulue ?? 0));
        const rognee = ecart(id, (l - WALL_T) * (p - WALL_T)) + plan.rooms.reduce((n, r) => n + ecart(r.id, airesAvant.get(r.id)?.area), 0);
        const murs = get().walls.filter((w) => w.type === 'wall' && niveauDe(w) === get().niveauCourant);
        return (rognee < 0.006 ? 0 : 1 + rognee) + Math.max(0, eclatsDe(murs).length - eclatsAvant) + 2 * mursDoubles(murs, new Set(get().rooms.find((r) => r.id === id)!.wallIds));
      };
      /** Sa porte y mènera-t-elle ? Un meuble derrière la cloison l'envoie chez une autre voisine. */
      const entreChez = (id: string, par: (id: string) => boolean) => {
        const ici = planDuNiveau();
        const { porte, dejaUnPassage } = baiesDeLaPiece({ ...ici, usage: (r) => usageDe(ici.rooms, r) }, id);
        return dejaUnPassage || ici.rooms.some((r) => r.id !== id && !!porte && r.wallIds?.includes(porte.mur) && par(r.id));
      };
      const bute = (id: string) => {
        const ici = planDuNiveau();
        return baiesDeLaPiece({ ...ici, usage: (r) => usageDe(ici.rooms, r) }, id, { ecarter: true }).bute;
      };
      /*
        ELLE SE SOUDE, UN SEUL « ANNULER ». L'aimant la cale aussi sur un second
        mur, à quelques centimètres de là ; s'il la pousse sur une autre pièce ou
        la décolle, elle se soude où on l'avait mise, sinon à la place suivante.
        Et la première place JUSTE l'emporte ; aucune ne l'est : la moins mauvaise.
      */
      let id: string | null = null;
      const photoDuPlan = () => (({ walls, rooms, openings, fixtures, photos, objects }) => ({ walls, rooms, openings, fixtures, photos, objects }))(get());
      let passable: { id: string; travers: number; plan: ReturnType<typeof photoDuPlan> } | null = null;
      for (let essai = 0; essai < 30 && !id; essai++) {
        // Ailleurs non plus, elle ne s'ouvre pas : la première place, là où le doigt l'a mise, est la bonne.
        if (laSienne && essai > 1) break;
        const choix = placeIci();
        if (laSienne && ('penche' in choix || !choix.entrable || Math.hypot(choix.place.x0 - laSienne.x0, choix.place.z0 - laSienne.z0) > PORTEE_DE_LA_PIECE)) break;
        if ('penche' in choix) {
          if (passable) break;
          id = essayer(() => get().addRoomBox(largeur, profondeur, nom, choix.penche.id, { auNu: true, ...(ou.doigt ? { vers: ou.doigt } : {}) }));
          // Posée du bout du trait, elle y laissait sa marche : l'aimant l'aligne sur la façade, comme d'aplomb.
          const posee = photoDuPlan();
          if (id) dansLeMemeGeste(() => get().moveRoom(id!, 0, 0));
          if (id && !tient(id, new Set())) set(posee);
        } else if (!choix.accolee) {
          if (passable) break;
          id = poser(choix.place);
          if (!id) return null;
        } else {
          for (const aimant of [true, 'surPlace'] as const) {
            const neuve = poser(choix.place);
            if (!neuve) return null;
            const aElle = new Set(get().rooms.find((r) => r.id === neuve)!.wallIds);
            dansLeMemeGeste(() => get().moveRoom(neuve, 0, 0, aimant === true ? undefined : aimant));
            if (tient(neuve, aElle)) {
              // D'équerre sur le mur d'un relevé, toujours tourné d'un rien.
              const droite = get().walls;
              const siens = new Set(get().rooms.find((r) => r.id === neuve)!.wallIds);
              const neufs = new Set([...siens].filter((w) => aElle.has(w.split('#')[0])));
              set({ walls: dEquerreSurSonMur(droite, siens, neufs) });
              if (!tient(neuve, aElle)) set({ walls: droite });
              // Une place juste où l'on n'entre pas ne vaut pas celle, à un éclat près, où l'on entre.
              const mal: number = travers(neuve) + (choix.entrable === false && passable ? 3 : 0) + (choix.par && !entreChez(neuve, choix.par) ? 0.5 : 0) + (ou.doigt && choix.entrable && !placard && !balcon && bute(neuve) ? BUTE : 0);
              if (mal === BUTE) laSienne ??= choix.place;
              if (mal === 0) {
                id = neuve;
                break;
              }
              if (!passable || mal < passable.travers - 1e-6) passable = { id: neuve, travers: mal, plan: photoDuPlan() };
            }
            rendre();
          }
          sauf.push(choix.place);
        }
      }
      if (!id && passable) {
        set(passable.plan);
        id = passable.id;
      }
      if (!id) id = poser(aCote(plan, l, p, vers));
      if (!id) return null;
      percerLaPiece(id, [], { ecarter: true });
      return id;
    })),

    /*
      « PAS DE BOUTON VALIDER » — deja tranche pour les meubles, et la regle
      vaut ici. La piece cesse d'etre neuve quand on la lache : le trait se
      ferme, et c'est le geste qu'on faisait de toute facon.
    */
    arreterPiece: (roomId) => {
      set({
        rooms: get().rooms.map((r) =>
          r.id === roomId ? { ...r, neuve: undefined } : r,
        ),
      });
    },

    addRoomRect: avecSesBalcons<Parameters<ScanState['addRoomRect']>, ReturnType<ScanState['addRoomRect']>>((a, b, nom, opts) => {
      const st = get();
      const x0 = Math.min(a.x, b.x);
      const x1 = Math.max(a.x, b.x);
      const z0 = Math.min(a.z, b.z);
      const z1 = Math.max(a.z, b.z);
      // Un appui sans glissement n'est pas une piece, c'est un doigt pose.
      if (x1 - x0 < 0.5 || z1 - z0 < 0.5) return null;

      pushHistory('addRoom');
      const h = hauteurDuNiveau(st.walls, st.niveauCourant);
      const cle = marqueNeuve();
      const roomId = `piece-${cle}`;
      const coins: Pt[] = [
        { x: x0, z: z0 },
        { x: x1, z: z0 },
        { x: x1, z: z1 },
        { x: x0, z: z1 },
      ];

      /**
       * LE MUR EXISTANT QUI PORTE DEJA CE COTE, s'il y en a un.
       *
       * PILE DESSUS, IL SE PARTAGE. A quelques centimetres, non : pris quand
       * meme, le mur d'a cote ouvrait la piece et faussait ses cotes. C'est
       * elle qui vient s'y accrocher, entiere (voir la fin).
       */
      const dejaLa = (p: Pt, q: Pt, jeu: number) =>
        st.walls.find((w) => {
          // Un mur d'un autre niveau, même pile au-dessus, n'est pas celui-ci (revue « Léa »).
          if (w.type !== 'wall' || niveauDe(w) !== st.niveauCourant) return false;
          const memeSens =
            Math.hypot(w.a.x - p.x, w.a.z - p.z) < jeu &&
            Math.hypot(w.b.x - q.x, w.b.z - q.z) < jeu;
          const sensInverse =
            Math.hypot(w.a.x - q.x, w.a.z - q.z) < jeu &&
            Math.hypot(w.b.x - p.x, w.b.z - p.z) < jeu;
          return memeSens || sensInverse;
        });

      const neufs: WallSeg[] = [];
      const wallIds: string[] = [];
      coins.forEach((p, i) => {
        const q = coins[(i + 1) % coins.length];
        const repris = dejaLa(p, q, 2e-3);
        if (repris) {
          // Le mur mitoyen : il figure desormais dans les deux pieces.
          wallIds.push(repris.id);
          return;
        }
        const mur: WallSeg = {
          id: `mur-${cle}-${i}`,
          type: 'wall',
          a: p,
          b: q,
          height: h,
          yCenter: solDuNiveau(st.walls, st.niveauCourant) + h / 2,
          roomId,
          // A l'etage ou l'on travaille : voir `addRoomBox`.
          niveau: st.niveauCourant,
          // Trace a la main : ses cotes sont interieures (voir `WallSeg.auNu`).
          auNu: true,
        };
        neufs.push(mur);
        wallIds.push(mur.id);
      });

      set({
        walls: [...st.walls, ...neufs],
        rooms: [
          ...st.rooms,
          {
            id: roomId,
            name: nomDePieceLibre(nom ?? '', st.rooms.map((r) => r.name), NOM_PIECE_MAX),
            floor: null,
            niveau: st.niveauCourant,
            wallIds,
          },
        ],
        dirty: true,
      });
      if (!opts?.seule && neufs.some((w) => dejaLa(w.a, w.b, 0.12))) {
        // Le même geste : il n'écrit qu'un point de reprise.
        dansLeMemeGeste(() => get().moveRoom(roomId, 0, 0));
      }
      return roomId;
    }),

    addRoomBox: avecSesBalcons(rangeApres<Parameters<ScanState['addRoomBox']>, ReturnType<ScanState['addRoomBox']>>((largeur, profondeur, nom, contreWallId, opts) => {
      const st = get();
      nom = nomDePieceLibre(nom ?? '', st.rooms.map((r) => r.name), NOM_PIECE_MAX);
      pushHistory('addRoom');
      const h = hauteurDuNiveau(st.walls, st.niveauCourant);
      const cle = marqueNeuve();
      const roomId = `piece-${cle}`;

      /**
       * ACCOLÉE À UN MUR : elle en prend la longueur, et le partage.
       *
       * Le mur choisi devient la cloison mitoyenne — il figure dans les
       * listes des DEUX pièces. On n'ajoute donc que trois murs, et le plan
       * reste cohérent : une seule maçonnerie entre deux pièces, cotée une
       * fois, équipée des deux côtés.
       *
       * La nouvelle pièce prend la LONGUEUR du mur plutôt que celle du
       * modèle : c'est la seule façon d'avoir une cloison qui coïncide
       * exactement. Sa profondeur, elle, est bien celle qu'on a choisie.
       */
      /*
        ELLE S'ACCROCHE TOUJOURS À UN MUR.

        Sans mur choisi, elle se posait à droite de l'emprise avec un jeu
        d'un demi-mètre : une boîte flottant dans le vide, reliée à rien. Le
        plan montrait deux logements, la détection n'y voyait aucune cloison
        commune, et « fusionner » n'avait plus rien à réunir.

        À défaut de choix, on prend le mur EXTÉRIEUR LE PLUS LONG : c'est
        celui qui a le plus de chances d'avoir de la place derrière lui, et
        c'est là qu'on agrandit un logement dans la vraie vie. La pièce se
        pose de l'autre côté, et le mur devient mitoyen.
      */
      const choisi = contreWallId
        ? st.walls.find((w) => w.id === contreWallId)
        : undefined;
      const bordures = new Set(
        st.rooms.flatMap((r) => r.wallIds ?? []),
      );
      /*
        ON NE S'ACCOLE QU'À UN MUR DE SON PROPRE ÉTAGE.

        Le choix se faisait parmi TOUS les murs du plan, étages confondus :
        une chambre posée depuis le premier sortait avec trois murs à elle
        et un quatrième emprunté au rez-de-chaussée. La feuille du premier
        montrait alors une pièce OUVERTE — le filtre par étage retire le mur
        emprunté, le contour ne ferme plus, et sans contour il n'y a ni
        surface, ni métré, ni contrôle des normes. La feuille du rez, elle,
        montrait un mur bordant une pièce d'un autre niveau, et corriger les
        cotes de l'une déformait l'autre un étage plus bas.
      */
      const autres = st.walls
        .filter((w) => w.type === 'wall' && niveauDe(w) === st.niveauCourant)
        .filter((w) => bordures.has(w.id))
        // Un mur qui borde DEUX pièces est un refend : lui accoler une
        // troisième pièce la poserait dans l'une des deux.
        .filter(
          (w) =>
            st.rooms.filter((r) => (r.wallIds ?? []).includes(w.id)).length === 1,
        )
        .sort((p, q) => segLength(q) - segLength(p));
      const duNiveau = st.walls.filter((w) => niveauDe(w) === st.niveauCourant);
      const dejaLa = roomParts(
        duNiveau,
        st.rooms.filter((r) => niveauDe(r) === st.niveauCourant),
      )
        .map((pp) => pp.surface?.pts ?? [])
        .filter((pts) => pts.length >= 3);
      const occupants = duNiveau.filter((w) => w.type === 'wall');
      /*
        JAMAIS PAR-DESSUS UNE PIÈCE. On regardait ce qu'il y a des deux côtés
        en UN point, à mi-profondeur : une grande pièce passait sur ses
        voisines, plus d'un appartement tiré au hasard sur trois. C'est toute
        son étendue qui doit être libre (`rectangleLibre`), d'un côté du mur
        puis de l'autre, calée sur un bout puis sur l'autre. Ce mur-là n'a pas
        la place : le plus long qui l'a ; aucun : à côté.

        Dès l'écart qu'une cote montre : à trente centimètres près, 3,80 devenait 4,00.
      */
      const JEU = 0.006;
      const place = (w: WallSeg) => {
        const len = segLength(w);
        if (len <= 0.4) return null;
        const u = { x: (w.b.x - w.a.x) / len, z: (w.b.z - w.a.z) / len };
        const W = Math.max(0.6, largeur) + (opts?.auNu ? WALL_T : 0);
        const partielle = !!opts?.auNu && W < len - JEU;
        const prolongee = !!opts?.auNu && W > len + JEU;
        const dedansW = interiorSide(w, st.walls, st.rooms);
        const places = [];
        for (const dedans of [dedansW, -dedansW as 1 | -1]) {
          const nuMitoyen = faceDuCote(demiFacesDe(st.walls, w), -dedans);
          const p = Math.max(0.6, profondeur) + (opts?.auNu ? nuMitoyen + WALL_T / 2 : 0);
          // La normale qui s'éloigne de la pièce existante : la nouvelle se pose
          // de l'autre côté. `interiorSide` parle par rapport à (−uz, ux).
          const n = { x: u.z * dedans, z: -u.x * dedans };
          for (const bout of partielle || prolongee ? (['a', 'b'] as const) : (['a'] as const)) {
            const sens = bout === 'a' ? 1 : -1;
            const debut = w[bout];
            const fin = partielle || prolongee ? { x: debut.x + u.x * W * sens, z: debut.z + u.z * W * sens } : w.b;
            const c1 = { x: fin.x + n.x * p, z: fin.z + n.z * p };
            const c2 = { x: debut.x + n.x * p, z: debut.z + n.z * p };
            if (rectangleLibre([debut, fin, c1, c2], occupants, dejaLa)) places.push({ contre: w, bout, debut, fin, c1, c2, partielle, prolongee });
          }
        }
        const d = (x: { debut: Pt; c1: Pt }) => (opts?.vers ? Math.hypot((x.debut.x + x.c1.x) / 2 - opts.vers.x, (x.debut.z + x.c1.z) / 2 - opts.vers.z) : 0);
        return places.sort((x, y) => d(x) - d(y))[0] ?? null;
      };
      let libre = choisi && niveauDe(choisi) === st.niveauCourant ? place(choisi) : null;
      for (const w of autres) libre ??= place(w);
      if (libre) {
        const { contre, bout, debut, fin, c1, c2, partielle, prolongee } = libre;
        /*
          LA PROFONDEUR TAPÉE EST INTÉRIEURE : du nu du mur mitoyen (à une
          demi-épaisseur de son axe, ou à toute son épaisseur du trait d'un
          mur relevé) au nu du mur du fond.

          LA LARGEUR TAPÉE EST TENUE — revues « Théo » et « Nicolas » : la
          pièce accolée prenait toute la longueur du mur choisi, et la
          largeur tapée était ignorée sans un mot (3,20 × 3,00 demandée,
          3,00 × 3,80 obtenue). Plus courte que le mur, elle part d'un de ses
          bouts, et le mur mitoyen se COUPE là où elle s'arrête : la part
          partagée garde son nom, le reste en prend un, et la voisine garde
          les deux — son contour ne bouge pas.

          PLUS LARGE QUE LE MUR, ELLE LE PROLONGE — revue « Sophie » : une
          chambre tapée 2,90 contre un mur de 1,00 sortait en 1,00 × 3,10,
          sans un mot. Le mur choisi est partagé sur toute sa longueur, et
          un prolongement porte le reste ; s'il tombe sur le mur d'une
          autre pièce, il le partage aussi (voir `souderLesRecouvrements`).
        */
        const murs = [
          { a: fin, b: c1 },
          { a: c1, b: c2 },
          { a: c2, b: debut },
        ].map((seg, i) => ({
          id: `mur-${cle}-${i}`,
          type: 'wall' as const,
          a: seg.a,
          b: seg.b,
          height: h,
          yCenter: solDuNiveau(st.walls, st.niveauCourant) + h / 2,
          roomId,
          // À L'ÉTAGE OÙ L'ON TRAVAILLE, pas au rez-de-chaussée.
          //
          // Seul le scan d'un étage posait le niveau ; tout ce qui se
          // dessine à la main l'ignorait — or c'est précisément le chemin
          // de ceux qui n'ont pas de caméra. La chambre ajoutée depuis le
          // premier étage arrivait donc AU REZ-DE-CHAUSSÉE, superposée au
          // séjour : deux pièces au même endroit, un métré faux, et une
          // surface au sol qui double sans raison.
          niveau: st.niveauCourant,
          // Tracé à la main : voir `WallSeg.auNu`.
          auNu: true,
        }));
        /*
          LE PROLONGEMENT EST DANS L'ALIGNEMENT DU MUR : contre une façade
          relevée, il en reprend la face. Centré sur le trait, il faisait
          une marche de sept centimètres dans la pièce neuve.
        */
        const face = coteDeLaFace(st.walls, contre);
        const prolongement: WallSeg[] = prolongee
          ? [
              {
                ...murs[0],
                id: `mur-${cle}-p`,
                a: { ...contre[bout === 'a' ? 'b' : 'a'] },
                b: { ...fin },
                ...(face ? { auNu: undefined, vu: face, faceTenue: true, epaisseur: contre.epaisseur } : {}),
              },
            ]
          : [];
        let walls: WallSeg[] = [...st.walls, ...murs, ...prolongement];
        let rooms = st.rooms;
        let fixtures = st.fixtures;
        let photos = st.photos;
        if (partielle) {
          const pris = new Set(st.walls.map((w) => w.id));
          let k = 1;
          while (pris.has(`${contre.id}#${k}`)) k++;
          const resteId = `${contre.id}#${k}`;
          const partage: WallSeg = bout === 'a' ? { ...contre, b: fin } : { ...contre, a: fin };
          const reste: WallSeg = bout === 'a' ? { ...contre, id: resteId, a: fin } : { ...contre, id: resteId, b: fin };
          walls = [...st.walls.flatMap((w) => (w.id === contre.id ? [partage, reste] : [w])), ...murs];
          rooms = st.rooms.map((r) =>
            r.wallIds?.includes(contre.id)
              ? { ...r, wallIds: r.wallIds.flatMap((id) => (id === contre.id ? [id, resteId] : [id])) }
              : r,
          );
          // Ce qui était posé sur le reste du mur passe sur son morceau.
          fixtures = surLesMorceaux(st.walls, walls, st.fixtures, reprojectFixtures);
          photos = surLesMorceaux(st.walls, walls, st.photos, reprojectAnchors);
        }
        // Un côté qui tombe sur le mur d'une autre pièce le partage (voir `souderLesRecouvrements`).
        const soude = tenues(st.walls, souderLesRecouvrements(
          walls,
          [
            ...rooms,
            {
              id: roomId,
              name: nom,
              floor: null,
              niveau: st.niveauCourant,
              // Le mur mitoyen d'abord : c'est lui qui les relie.
              wallIds: [contre.id, ...prolongement.map((w) => w.id), ...murs.map((w) => w.id)],
            },
          ],
          new Set([...murs, ...prolongement].map((w) => w.id)),
        ));
        set({
          walls: soude.walls,
          fixtures: surLesMorceaux(walls, soude.walls, fixtures, reprojectFixtures),
          photos: surLesMorceaux(walls, soude.walls, photos, reprojectAnchors),
          rooms: soude.rooms,
          dirty: true,
        });
        return roomId;
      }
      /**
       * OÙ SE POSE LA NOUVELLE PIÈCE : À DROITE DE CE QUI EXISTE.
       *
       * Au centre, elle recouvrirait le plan ; au hasard, on la chercherait.
       * Collée au bord droit de l'emprise, avec un jeu d'un demi-mètre, elle
       * se voit d'emblée et se pousse ensuite où l'on veut. Le premier scan
       * d'un logement vide, lui, la pose à l'origine.
       */
      /*
        LA PREMIÈRE PIÈCE D'UN ÉTAGE VIDE SE POSE AU-DESSUS DE CELUI DU
        DESSOUS.

        « À droite de ce qui existe, avec un jeu d'un demi-mètre » est la
        bonne réponse pour une pièce de PLUS au même étage : elle se voit
        d'emblée et se pousse ensuite. Pour la première pièce d'un étage
        neuf, c'est la mauvaise : un étage se superpose à celui qu'il
        couvre, et la poser à côté oblige à la ramener à la main sur six
        mètres — après l'avoir cherchée au dézoom.

        On part donc du coin de l'emprise du niveau du dessous, et
        `recalerNiveau` ajuste ensuite au centimètre.
      */
      const memeNiveau = st.walls.filter(
        (w) => niveauDe(w) === st.niveauCourant,
      );
      const dessous = st.walls.filter((w) => niveauDe(w) === st.niveauCourant - 1);
      const reference = memeNiveau.length > 0 ? memeNiveau : dessous;
      const xs = reference.flatMap((w) => [w.a.x, w.b.x]);
      const zs = reference.flatMap((w) => [w.a.z, w.b.z]);
      const x0 =
        xs.length === 0
          ? 0
          : memeNiveau.length > 0
          ? Math.max(...xs) + 0.5
          : Math.min(...xs);
      const z0 = zs.length > 0 ? Math.min(...zs) : 0;
      const x1 = x0 + Math.max(0.6, largeur) + (opts?.auNu ? WALL_T : 0);
      const z1 = z0 + Math.max(0.6, profondeur) + (opts?.auNu ? WALL_T : 0);
      const coins: Pt[] = [
        { x: x0, z: z0 },
        { x: x1, z: z0 },
        { x: x1, z: z1 },
        { x: x0, z: z1 },
      ];
      const murs = coins.map((p, i) => ({
        id: `mur-${cle}-${i}`,
        type: 'wall' as const,
        a: p,
        b: coins[(i + 1) % coins.length],
        height: h,
        yCenter: solDuNiveau(st.walls, st.niveauCourant) + h / 2,
        roomId,
        // À l'étage où l'on travaille : voir le bloc accolé, plus haut.
        niveau: st.niveauCourant,
        // Tracé à la main : voir `WallSeg.auNu`.
        auNu: true,
      }));
      const soude = tenues(st.walls, souderLesRecouvrements(
        [...st.walls, ...murs],
        [
          ...st.rooms,
          {
            id: roomId,
            name: nom,
            floor: null,
            niveau: st.niveauCourant,
            wallIds: murs.map((w) => w.id),
          },
        ],
        new Set(murs.map((w) => w.id)),
      ));
      set({
        walls: soude.walls,
        rooms: soude.rooms,
        fixtures: surLesMorceaux(st.walls, soude.walls, st.fixtures, reprojectFixtures),
        photos: surLesMorceaux(st.walls, soude.walls, st.photos, reprojectAnchors),
        dirty: true,
      });
      return roomId;
    })),

    addFixture: (kind, wallId, at, cote, hauteur) => {
      const st = get();
      const wall = st.walls.find((w) => w.id === wallId);
      if (!wall || estGardeCorps(wall)) return null;
      const id = numeroNeuf('el');
      /*
        LA FACE QU'ON REGARDE — revue « Nicolas » : sur une cloison, la face
        était celle du premier contour trouvé, et neuf poses sur trente-huit
        partaient chez le voisin ; dans l'établi, la vue basculait de pièce.
        Celui qui pose dit sa face ; à défaut, on la devine comme avant.
      */
      const side = cote ?? interiorSide(wall, st.walls, st.rooms);
      const quad = wallQuadsOf(st.walls).get(wallId);
      const f = newFixture(id, kind, wall, quad, side);

      /**
       * Un appareil posé là où il y en a déjà un ne s'EMPILE pas : il se
       * range à côté, à 71 mm d'entraxe, et les deux passent sous la même
       * plaque. C'est ce que fait l'électricien, et c'est ce qu'attend
       * quiconque pose une deuxième prise au même endroit — quatre prises
       * ajoutées de suite donnaient jusqu'ici quatre plaques superposées,
       * illisibles au plan comme en 3D.
       */
      const face = wallFace(wall, quad, side);
      const spec = FIXTURES[kind];
      const mine = st.fixtures.filter(
        (o) => o.wallId === wallId && o.side === side,
      );
      // Toujours sur la face, où qu'on ait touché : une cote plus longue que
      // le mur laissait l'appareil à côté de lui.
      const bord = Math.min(spec.w, face.len) / 2;
      const vise = Math.min(face.len - bord, Math.max(bord, at ?? faceX(face, f.along)));
      const creux = creuxDuMur(wall, face, st.walls, st.openings);
      const pleinsPour = (y: number) => pleinsA(creux, face.len, y - spec.h / 2, y + spec.h / 2);
      /*
        AU-DESSUS D'UN PLAN DE TRAVAIL, À 1,10 M — revue « Karim » : la
        prise de cuisine partait à 25 cm, derrière le meuble, et l'alerte
        « trop bas » tombait aussitôt. Là où le mur longe un plan de
        travail, elle se pose 20 cm au-dessus, dans la plage de la crédence.
      */
      const piece = st.rooms.find((r) => r.id === roomOf(wall));
      const plans = worktopsOnWall(face, st.objects, estCuisine(piece?.name ?? '', piece?.kind), solDesMurs(st.walls));
      const normale = f.height;
      const hauteurA = (px: number) => {
        if (hauteur !== undefined) return Math.max(spec.h / 2, Math.min(wall.height - spec.h / 2, hauteur));
        const regle = plans.length > 0 ? heightRuleAt(kind, px, plans) : null;
        const plan = plans.find((w) => px >= w.from - 0.05 && px <= w.to + 0.05);
        return regle && plan && regle !== HEIGHT_RULES[kind]
          ? Math.min(regle.max ?? Infinity, Math.max(regle.min ?? 0, plan.height + 0.2))
          : normale;
      };
      // Le doigt dans une baie : l'huisserie la plus proche, AVANT de regarder
      // qui est déjà là. Recalé à la fin, il retombait sur le voisin. Sous une
      // fenêtre, à la hauteur de la plaque, l'allège est du mur plein.
      let x = snapToMasonry(pleinsPour(hauteurA(vise)), vise, spec.w / 2, face.len);
      f.height = hauteurA(x);
      const dansLeCaisson = entames(creux, vise, hauteurA(vise), spec.w, spec.h).some((c) => c.caisson);
      /*
        SOUS UNE MÊME PLAQUE, SEULEMENT CE QUI S'Y MET — revue « Nicolas » : la
        prise 20 A du four, posée sur la prise de crédence, passait sans un mot
        sous sa plaque. Un circuit spécialisé, un tableau, une sortie de câble
        ont leur boîte à eux : ils s'écartent, à la place libre la plus proche
        du point touché, sur du mur (voir `rangerSansSuperposer`, la même règle
        qu'un appareil glissé).
      */
      const la = rangerSansSuperposer({
        bloc: [{ id, kind, x, y: f.height }],
        autres: mine.map((o) => ({ id: o.id, kind: o.kind, x: faceX(face, o.along), y: o.height, group: o.group })),
        longueur: face.len,
        pleins: (dy) => pleinsPour(f.height + dy),
        haut: wall.height,
        rentrer: creux.length > 0,
        hautSansVoisin: Math.min(wall.height, (HEIGHT_RULES[kind]?.max ?? Infinity) + spec.h / 2),
        ...(at !== undefined ? { doigt: vise, dyA: (dx: number) => hauteurA(x + dx) - f.height } : {}),
      });
      // Une porte, son caisson, une vitre sur toute la largeur : il n'y a pas de mur où le tenir.
      if (la === 'plein' || (!la && entames(creux, x, f.height, spec.w, spec.h).length > 0)) {
        astuce('Ce mur est plein : plus de place pour cet appareil.', { icone: 'elec', famille: 'historique' });
        return null;
      }
      const voisin = la?.avec ? mine.find((o) => o.id === la.avec) : undefined;
      const group = voisin ? voisin.group ?? numeroNeuf('pl') : undefined;
      if (la) {
        x += la.dx;
        f.height += la.dy;
      }
      pushHistory('addFixture');

      const pose = { ...f, along: fromFaceX(face, x), group };
      set({
        fixtures: [
          ...st.fixtures.map((o) =>
            group && voisin && o.id === voisin.id ? { ...o, group } : o,
          ),
          pose,
        ],
        // L'écran de face proposera le côté, ou de recentrer l'ensemble :
        // on range d'abord pour que rien ne se superpose, on demande ensuite.
        pendingJoin: group && voisin ? { moved: id, base: voisin.id } : null,
        ecarte: dansLeCaisson ? id : null,
        dirty: true,
      });
      return id;
    },

    /**
     * RÉPÈTE UN APPAREIL LE LONG DE SON MUR — la série d'un plan de travail.
     *
     * UN « COPIER » A DÉJÀ VÉCU DANS CETTE APPLICATION, et il a été retiré :
     * relevé du patron, « enlève le bouton copier, remplace-le par un bouton
     * lien ». Ce geste-ci n'est pas celui-là. Un copier posait un jumeau à
     * côté et laissait l'électricien le traîner à sa place ; celui-ci pose la
     * copie LÀ OÙ LA SUIVANTE DOIT TOMBER — au pas de la série — et se
     * resélectionne. Six appuis font six socles régulièrement espacés, sans
     * un seul glissement au doigt.
     *
     * LE PAS SE DEVINE. La première copie prend `PAS_SERIE`, le module d'une
     * cuisine ; **dès la deuxième, on reprend l'écart réel du précédent** —
     * l'appareil de même type, même hauteur et même face le plus proche à
     * l'opposé du sens de pose. On règle donc le deuxième socle où on veut, et
     * les quatre suivants suivent.
     *
     * LES RÈGLES D'UNE POSE ORDINAIRE NE S'ASSOUPLISSENT PAS parce que le
     * geste est plus rapide : la copie reste dans son mur, sur la maçonnerie,
     * et ne s'empile pas sur une voisine. À droite d'abord — le sens de
     * lecture d'une série —, puis à gauche, puis on renonce.
     *
     * ET CE N'EST PAS UN POSTE DE PLUS SOUS LA MÊME PLAQUE : la copie ne
     * reprend pas le `group` de son modèle. Une série le long d'un plan de
     * travail, ce sont des boîtes séparées.
     */
    repeterFixture: (id) => {
      const st = get();
      const src = st.fixtures.find((f) => f.id === id);
      if (!src) return null;
      const wall = st.walls.find((w) => w.id === src.wallId);
      if (!wall) return null;
      const quad = wallQuadsOf(st.walls).get(src.wallId);
      const face = wallFace(wall, quad, src.side);
      const spec = FIXTURES[src.kind];
      const x0 = faceX(face, src.along);

      /*
        LES VOISINS DE LA MÊME SÉRIE : même type, même hauteur, même face. Un
        interrupteur posé à côté d'une prise ne dit rien du pas d'une série de
        prises, et une prise plinthe ne dit rien d'une prise de plan de
        travail — c'est la hauteur qui les sépare.
      */
      const memeSerie = st.fixtures
        .filter(
          (o) =>
            o.id !== src.id &&
            o.wallId === src.wallId &&
            o.side === src.side &&
            o.kind === src.kind &&
            Math.abs(o.height - src.height) < 0.02,
        )
        .map((o) => faceX(face, o.along));

      /** La maçonnerie du mur : une copie ne tombe pas dans une baie. */
      const pleins = pleinsA(creuxDuMur(wall, face, st.walls, st.openings), face.len, src.height - spec.h / 2, src.height + spec.h / 2);
      if (pleins.length === 0) return null;
      const place = placeRepetee({
        x0,
        hauteur: src.height,
        largeur: spec.w,
        longueur: face.len,
        serie: memeSerie,
        occupe: st.fixtures
          .filter((o) => o.wallId === src.wallId && o.side === src.side)
          .map((o) => ({ x: faceX(face, o.along), y: o.height, kind: o.kind })),
        kind: src.kind,
        pleins,
      });
      // Nulle part où la poser : on ne pose pas. Le mur de face dit pourquoi (voir `motDuMurPlein`).
      if (place === null) return null;

      pushHistory('repeterFixture');
      const neuf: Fixture = {
        ...src,
        id: numeroNeuf('el'),
        along: fromFaceX(face, place),
        // Une série, ce sont des boîtes SÉPARÉES : la copie ne rejoint pas la
        // plaque de son modèle, et elle ne garde pas ses liens de commande —
        // un interrupteur qui commanderait six socles d'un coup parce qu'on a
        // appuyé six fois serait un câblage qu'on n'a pas demandé.
        group: undefined,
        commands: undefined,
      };
      set({ fixtures: [...st.fixtures, neuf], dirty: true });
      return neuf.id;
    },

    rangerLAppareil: (id, options = {}) => {
      const st = get();
      const f = st.fixtures.find((x) => x.id === id);
      const wall = f && st.walls.find((w) => w.id === f.wallId);
      if (!f || !wall) return null;
      const face = wallFace(wall, wallQuadsOf(st.walls).get(wall.id), f.side);
      const meme = (o: Fixture) => o.id === id || (!options.seul && !!f.group && o.group === f.group);
      const laFace = st.fixtures
        .filter((o) => o.wallId === f.wallId && o.side === f.side)
        .map((o) => ({ o, s: { id: o.id, kind: o.kind, x: faceX(face, o.along), y: o.height, group: o.group } }));
      const bloc = laFace.filter(({ o }) => meme(o));
      const creux = creuxDuMur(wall, face, st.walls, st.openings);
      const [bas, haut] = [Math.min(...bloc.map(({ s }) => s.y - FIXTURES[s.kind].h / 2)), Math.max(...bloc.map(({ s }) => s.y + FIXTURES[s.kind].h / 2))];
      const la = rangerSansSuperposer({
        bloc: bloc.map(({ s }) => s),
        autres: laFace.filter(({ o }) => !meme(o)).map(({ s }) => s),
        longueur: face.len,
        pleins: (dy) => pleinsA(creux, face.len, bas + dy, haut + dy),
        seul: options.seul,
        rentrer: !options.depuis,
        haut: options.depuis ? undefined : wall.height,
        hautSansVoisin: options.depuis ? undefined : Math.min(wall.height, Math.max(...bloc.map(({ s }) => (HEIGHT_RULES[s.kind]?.max ?? Infinity) + FIXTURES[s.kind].h / 2))),
      });
      if (!la) return null;
      const siens = new Set(bloc.map(({ o }) => o.id));
      // Pas une place sur ce mur : il revient d'où il vient, avec sa plaque.
      const { dx, dy } =
        la !== 'plein' ? la : options.depuis ? { dx: options.depuis.x - faceX(face, f.along), dy: options.depuis.y - f.height } : { dx: 0, dy: 0 };
      const voisin = la !== 'plein' && la.avec ? st.fixtures.find((o) => o.id === la.avec) : undefined;
      const group = voisin && (voisin.group ?? numeroNeuf('pl'));
      const avant = suiteDuGeste;
      suiteDuGeste = true;
      try {
        set({
          fixtures: st.fixtures.map((o) =>
            siens.has(o.id)
              ? { ...o, along: fromFaceX(face, faceX(face, o.along) + dx), height: o.height + dy, ...(group ? { group } : {}) }
              : group && o.id === voisin!.id
                ? { ...o, group }
                : o,
          ),
          // Le bandeau de la plaque s'ouvre : l'autre côté, ou « Séparer ». Une plaque entière, elle, a déjà son ordre.
          pendingJoin: voisin && siens.size === 1 ? { moved: id, base: voisin.id } : null,
          ...(la !== 'plein' && bloc.some(({ s }) => entames(creux, s.x, s.y, FIXTURES[s.kind].w, FIXTURES[s.kind].h).some((c) => c.caisson)) ? { ecarte: id } : {}),
          dirty: true,
        });
      } finally {
        suiteDuGeste = avant;
      }
      return la === 'plein' ? 'plein' : voisin ? 'plaque' : 'cote';
    },

    moveFixture: (id, along, height) => {
      if (!sontFinis(along, height)) return;
      const st = get();
      const f = st.fixtures.find((x) => x.id === id);
      const wall = f ? st.walls.find((w) => w.id === f.wallId) : null;
      if (!f || !wall) return;
      const face = wallFace(wall, wallQuadsOf(st.walls).get(wall.id), f.side);

      /**
       * Un ensemble se déplace D'UN BLOC.
       *
       * Deux prises sous une même plaque, ce n'est plus deux appareils :
       * c'est une plaque de 153 mm avec deux mécanismes. En déplacer un
       * seul cassait l'entraxe — l'ensemble n'existait que tant qu'on n'y
       * touchait pas. On déplace donc tout le lot du même vecteur, et on
       * borne le BLOC au mur, pas chaque poste séparément : sans quoi le
       * premier arrivé au bord écrase les autres contre lui.
       */
      const lot =
        f.group
          ? st.fixtures.filter(
              (o) => o.group === f.group && o.wallId === f.wallId && o.side === f.side,
            )
          : [f];

      // Emprise du bloc, mesurée sur la face.
      let x0 = Infinity;
      let x1 = -Infinity;
      let y0 = Infinity;
      let y1 = -Infinity;
      for (const o of lot) {
        const sp = FIXTURES[o.kind];
        const cx = faceX(face, o.along);
        x0 = Math.min(x0, cx - sp.w / 2);
        x1 = Math.max(x1, cx + sp.w / 2);
        y0 = Math.min(y0, o.height - sp.h / 2);
        y1 = Math.max(y1, o.height + sp.h / 2);
      }
      const largeur = x1 - x0;
      const hauteur = y1 - y0;

      // Le vecteur demandé, puis ce que le mur en laisse passer.
      const vise = { x: faceX(face, along), y: height };
      let dx = vise.x - faceX(face, f.along);
      let dy = vise.y - f.height;
      dx = Math.min(face.len - x1, Math.max(-x0, dx));
      dy = Math.min(wall.height - y1, Math.max(-y0, dy));
      // Un bloc plus large que son mur : on le colle au bord, sans pousser.
      if (largeur > face.len) dx = -x0;
      if (hauteur > wall.height) dy = -y0;

      /**
       * ET SUR DE LA MAÇONNERIE, pas dans une baie.
       *
       * Le mur vu de face montre bien ses ouvertures, mais le doigt les
       * traversait sans résistance : on posait une prise au milieu d'une
       * porte-fenêtre, et elle partait au métré comme si elle tenait sur
       * du vide. Or les RETOURS — les trente centimètres de mur entre
       * l'angle et l'huisserie — sont justement là où se pose
       * l'interrupteur d'entrée : ce sont des emplacements à viser, pas des
       * zones à éviter. Le bloc se recale donc sur le retour le plus proche
       * capable de l'accueillir en entier, À SA HAUTEUR : sous une fenêtre,
       * l'allège est du mur plein ; le côté où une porte se range, non.
       */
      const creux = creuxDuMur(wall, face, st.walls, st.openings);
      const pleins = (d: number) => pleinsA(creux, face.len, y0 + d, y1 + d).filter((p) => p.x1 - p.x0 >= largeur - 1e-6);
      // Que du vide à cette hauteur (le mur n'est qu'une fenêtre) : il s'arrête en chemin, où il tient encore.
      if (pleins(dy).length === 0) {
        for (let k = 0.01, sens = Math.sign(dy); k < Math.abs(dy) + 0.01; k += 0.01) {
          const essai = sens * Math.max(0, Math.abs(dy) - k);
          if (pleins(essai).length === 0) continue;
          dy = essai;
          break;
        }
      }
      const centre = (x0 + x1) / 2 + dx;
      const cale = pleins(dy).length > 0 && largeur <= face.len ? snapToMasonry(pleins(dy), centre, largeur / 2, face.len) : centre;
      const ecarte = Math.abs(cale - centre) > 0.005 && entames(creux, centre, (y0 + y1) / 2 + dy, largeur, hauteur).some((c) => c.caisson);
      if (cale !== centre) dx += cale - centre;

      pushHistory(`fixture:${f.group ?? id}`);
      const ids = new Set(lot.map((o) => o.id));
      set({
        fixtures: st.fixtures.map((o) =>
          ids.has(o.id)
            ? {
                ...o,
                along: fromFaceX(face, faceX(face, o.along) + dx),
                height: o.height + dy,
              }
            : o,
        ),
        ecarte: ecarte ? id : null,
        dirty: true,
      });
    },

    clearPendingJoin: () => set({ pendingJoin: null }),
    clearEcarte: () => set({ ecarte: null }),

    setNorth: (deg) => {
      pushHistory('north');
      set({ north: deg, dirty: true });
    },

    setClientInfo: (client, address) => {
      const st = get();
      const nouveauNom = nomDuChantier(st.scanName, client ?? '', address ?? '');
      set({
        client: (client ?? '').trim(),
        address: (address ?? '').trim(),
        // Un nom déjà pris par un autre plan devient « — version 2 » (`nomDeVersion`).
        ...(nouveauNom
          ? { scanName: nomDeVersion(nouveauNom, st.saves.filter((x) => x.id !== st.currentSaveId).map((x) => x.name)) }
          : {}),
        dirty: true,
      });
    },

    renameSave: (id, name) => {
      // Soixante caractères, comme l'en-tête (revue « Hugo » : 300 passaient).
      if (!couperLeNom(name.trim(), NOM_PLAN_MAX)) return;
      const st = get();
      /*
        UN NOM DÉJÀ PRIS DEVIENT « — VERSION 2 » — relevé « bug-données » :
        « Renommer » acceptait le nom d'un autre plan, et la bibliothèque
        montrait deux « Version A » sans dire laquelle était laquelle. Même
        règle que la copie (`nomDeVersion`) ; le plan renommé ne se gêne pas
        lui-même.
      */
      const clean = nomDeVersion(
        name,
        st.saves.filter((x) => x.id !== id).map((x) => x.name),
      );
      // La retouche en attente prend le nom aussi : l'enregistrer, ou rouvrir
      // le plan, remettait l'ancien (agent « données »).
      const saves = st.saves.map((x) =>
        x.id === id
          ? {
              ...x,
              name: clean,
              updatedAt: Date.now(),
              ...(x.retouche ? { retouche: { ...x.retouche, plan: { ...x.retouche.plan, name: clean } } } : {}),
            }
          : x,
      );
      set({
        saves,
        // Le scan ouvert est le même : son en-tête doit suivre.
        scanName: st.currentSaveId === id ? clean : st.scanName,
      });
      persistSoon(saves);
      // Le nouveau nom monte aussi en ligne (revue « Fatou »).
      deposerPlusTard(id);
    },

    /**
     * DUPLIQUER : chiffrer deux variantes de la même installation.
     *
     * On copie l'entrée telle quelle, sans l'ouvrir — les photos restent
     * partagées avec l'original, ce sont des fichiers sur le disque et
     * personne ne veut les voir doubler de poids à chaque copie.
     */
    duplicateSave: (id) => {
      const st = get();
      const source = st.saves.find((x) => x.id === id);
      if (!source) return null;
      // Une copie est un plan : voir `placePourUnPlanDePlus`.
      if (!placePourUnPlanDePlus()) return null;
      const now = Date.now();
      const copie: SavedScan = {
        ...source,
        id: marqueNeuve(),
        // Un nom à elle (revues « Fatou » et « Hugo ») : voir `nomDeCopie`.
        name: nomDeCopie(source.name, st.saves.map((x) => x.name)),
        createdAt: now,
        updatedAt: now,
        // Copier, c'est vouloir garder : la copie est enregistrée, et
        // reprend ce qui l'a été — pas les modifications en attente.
        supprimeLe: undefined,
        retouche: undefined,
        // Le numéro du devis envoyé reste à l'original (voir `saveAsCopy`).
        devis: sansNumero(source.devis),
      };
      // Le dernier scan suit sa copie, sauf une pièce ajoutée que l'original n'a pas encore enregistrée : la copie ne l'a pas.
      const attend = !!source.retouche || (st.currentSaveId === id && st.dirty) || st.brouillon?.saveId === id;
      if (!attend || source.createdAt >= (usePannes.getState().filDuScan?.quand ?? Infinity)) usePannes.getState().suivreLePlan(id, copie.id);
      const i = st.saves.findIndex((x) => x.id === id);
      const saves = [...st.saves];
      saves.splice(i + 1, 0, copie);
      set({ saves });
      persistSoon(saves);
      // La copie a sa sauvegarde en ligne, comme tout plan (revue « Fatou »).
      deposerPlusTard(copie.id);
      // Son identifiant, pour dire SON nom : elle se range juste après
      // l'original, pas en tête de liste (relevé « bug-données »).
      return copie.id;
    },

    restoreFixtures: (list) => {
      pushHistory('restore');
      set({ fixtures: list, dirty: true });
    },

    addPhoto: (wallId, along, path, asset) => {
      pushHistory('photo');
      const id = numeroNeuf('ph');
      set({
        photos: [
          ...get().photos,
          { id, wallId, along, path, at: Date.now(), ...(asset ? { asset } : null) },
        ],
        dirty: true,
      });
      return id;
    },

    /*
      REPOSE UNE PHOTO DONT LE FICHIER A DISPARU.

      Relevé du chantier : « que les photos soient lues même s'il réinstalle
      l'application ». Les Documents de l'app partent avec l'app ; la
      photothèque de l'utilisateur, non. On redemande donc l'image au coffre
      et l'on réécrit le cache — le reste de l'application ne voit qu'un
      fichier, comme avant.

      Rien à enregistrer au passage : reposer une photo n'est pas modifier le
      plan. Marquer le scan « modifié » ici ferait réclamer une sauvegarde à
      chaque ouverture, pour un travail que l'utilisateur n'a pas fait.
    */
    /*
      LE RELEVÉ MONTE AU COMPTE, LES IMAGES RESTENT AU TÉLÉPHONE.

      Un relevé de logement entier fait quelques dizaines de kilo-octets :
      des murs, des ouvertures, de l'appareillage et les IDENTIFIANTS des
      photos. C'est du texte, il monte sans rien coûter — et les images,
      elles, ne quittent jamais la photothèque de l'électricien.
    */
    deposerAuCompte: (id, qui) => (qui ? aSonTour(id, () => deposerLePlan(id, qui)) : Promise.resolve()),

    envoiEnLigne: { enAttente: [], dernierEnvoi: null },

    renvoyerLesPlansEnAttente: async (qui) => {
      if (!qui) return 0;
      let passes = 0;
      for (const id of [...get().envoiEnLigne.enAttente]) {
        // Un plan supprimé ou jeté entre-temps n'a plus à monter.
        const plan = get().saves.find((x) => x.id === id);
        if (!plan || plan.corbeille || plan.supprimeLe) {
          set({ envoiEnLigne: { ...get().envoiEnLigne, enAttente: get().envoiEnLigne.enAttente.filter((x) => x !== id) } });
          continue;
        }
        await get().deposerAuCompte(id, qui).catch(() => {});
        if (!get().envoiEnLigne.enAttente.includes(id)) passes += 1;
      }
      return passes;
    },

    /*
      CE QUI N'EST JAMAIS MONTÉ MONTE — lecture « robustesse » : la montée ne
      tenait qu'à un minuteur de deux secondes et à une file en mémoire.
      Enregistré sans réseau puis l'app fermée, ou fait avant de prendre le
      Pro, un plan ne partait jamais, et rien ne le disait.

      N'y monte que ce qui manque au catalogue, ou qu'on a retouché ici depuis
      (voir `Monte`). Une version venue d'un autre téléphone reste, et remplace
      ici le plan qu'on n'a pas retouché (voir `suivreLeCompte`). Un par un, sans
      rien afficher.
    */
    mettreEnLigneCeQuiManque: () => {
      if (monteeEnCours) return monteeEnCours;
      const tour = (async () => {
        const qui = identiteDuCompte();
        const permis = () =>
          useAccountStore.getState().pro && identiteDuCompte()?.identifiant === qui?.identifiant;
        if (!qui || !permis() || !get().savesCharges) return 0;
        const liste = await catalogueDesPlans(qui);
        if (!liste) return 0;
        const vivant = (id: string) => get().saves.find((x) => x.id === id && !x.corbeille && !x.supprimeLe);
        const file = get().envoiEnLigne;
        // Jeté entre-temps, il n'attend plus rien.
        if (!file.enAttente.every(vivant)) set({ envoiEnLigne: { ...file, enAttente: file.enAttente.filter(vivant) } });
        const enLigne = new Map(liste.map((p) => [p.scan, p.maj]));
        const ici = get().saves.map((x) => x.id);
        // Noté AVANT toute retouche : un plan en retard le resterait sans qu'on le sache.
        const montes = await lesMontes(qui, (m) => {
          const neufs = get().saves.filter((x) => enLigne.has(x.id) && !m[x.id]);
          if (neufs.length === 0) return m;
          return { ...m, ...Object.fromEntries(neufs.map((x) => [x.id, departSuppose(x.updatedAt, enLigne.get(x.id)!)])) };
        });
        let passes = 0;
        let rates = 0;
        for (const id of ici) {
          if (!permis()) break;
          const plan = vivant(id);
          // Son minuteur court : il part dans deux secondes, avec le dernier geste.
          if (!plan || depots.has(id)) continue;
          const aJour = plan.updatedAt === montes[id]?.ici;
          if (aJour && !get().envoiEnLigne.enAttente.includes(id)) {
            const maj = enLigne.get(id);
            if (maj === undefined || maj === montes[id].maj || montes[id].doute) continue;
            if (await aSonTour(id, () => suivreLeCompte(id, qui))) rates = 0;
            else if (++rates >= RATES_DE_SUITE) break;
            continue;
          }
          await get().deposerAuCompte(id, qui).catch(() => {});
          if (!get().envoiEnLigne.enAttente.includes(id)) {
            passes += 1;
            rates = 0;
          } else if (++rates >= RATES_DE_SUITE) break;
        }
        return passes;
      })();
      monteeEnCours = tour.catch(() => 0).finally(() => {
        monteeEnCours = null;
      });
      return monteeEnCours;
    },

    /*
      CE QUE LE COMPTE GARDE ET QUE CE TÉLÉPHONE N'A PAS.

      On ne redescend QUE ce qui manque : un plan déjà présent ici a pu être
      retouché depuis, et l'écraser avec la version du serveur ferait perdre
      le travail de la matinée. En cas de doute, c'est le téléphone qui a
      raison — c'est lui qui était sur le chantier.
    */
    reprendreDuCompte: async (qui) => {
      if (!qui) return 0;
      const liste = await catalogueDesPlans(qui);
      // Le serveur n'a pas répondu : −1, pour que la reprise se retente.
      if (liste === null) return -1;
      /*
        LE SERVEUR A RÉPONDU : le réseau est là. Les suppressions faites sans
        lui partent d'abord — et un plan dont la suppression attend encore
        ne redescend pas (relevé « bug-données »).
      */
      await rejouerPour(qui);
      repriseARefaire = false;
      if (!liste.length) return 0;
      const supprimes = await scansASupprimer();
      const ici = new Set(get().saves.map((s) => s.id));
      let repris = 0;
      for (const p of liste) {
        if (ici.has(p.scan) || supprimes.has(p.scan)) continue;
        let plan: Awaited<ReturnType<typeof reprendrePlan>>;
        try {
          plan = await reprendrePlan(qui, p.scan);
        } catch {
          repriseARefaire = true;
          continue;
        }
        if (!plan) continue;
        try {
          const lu = JSON.parse(plan.contenu) as SavedScan;
          if (!lu?.id) continue;
          /*
            UN SEUL PLAN PAR IDENTIFIANT — relevé « bug-données » : le
            catalogue citait deux fois le même plan, ou un contenu portait un
            autre identifiant que sa fiche (un plan déjà ici) : la reprise
            posait deux plans au même id. Un contenu qui ne dit pas le même
            plan que sa fiche est laissé au serveur.
          */
          if (lu.id !== p.scan || ici.has(lu.id)) continue;
          ici.add(lu.id);
          if (!planValide(lu as unknown, p.scan)) {
            if (!(await garderTelQuel(p.scan, plan.contenu))) repriseARefaire = true;
            set({ plansIllisibles: plansGardes() });
            persistSoon(get().saves);
            continue;
          }
          const revenu = migrateSave(lu);
          if (Number.isFinite(plan.maj)) await noterMonte(qui, lu.id, { maj: plan.maj, ici: revenu.updatedAt });
          const saves = [revenu, ...get().saves];
          // Un plan illisible ici, lisible au compte : il revient, et la
          // ligne « n'a pas pu être lu » le lâche.
          set({ saves, plansIllisibles: get().plansIllisibles.filter((x) => x !== lu.id) });
          persistSoon(saves);
          repris += 1;
        } catch {
          // Un plan illisible ne doit pas arrêter les suivants : le compte
          // en garde peut-être neuf autres qui vont très bien.
        }
      }
      return repris;
    },

    reposerPhoto: async (id) => {
      const ph = get().photos.find((p) => p.id === id);
      if (!ph?.asset) return 'sans-coffre';
      const { chemin, acces } = await reposerDuCoffre(ph.asset);
      if (!chemin) {
        // Le POURQUOI compte autant que l'échec : un accès limité se
        // répare d'un geste, une photo effacée des Photos, jamais.
        if (acces === 'refuse') return 'refuse';
        if (acces === 'limite') return 'limite';
        return 'introuvable';
      }
      set({
        photos: get().photos.map((p) =>
          p.id === id ? { ...p, path: chemin } : p,
        ),
      });
      return 'repose';
    },

    addCeiling: (kind, roomId, at, ligne) => {
      pushHistory('addCeiling');
      const id = numeroNeuf('pl');
      set({
        ceiling: [
          ...get().ceiling,
          { id, kind, roomId, at, ...(ligne ? { row: ligne.row, axe: ligne.axe } : {}) },
        ],
        dirty: true,
      });
      return id;
    },

    addRuban: (roomId, trace, ferme, retrait) => {
      if (trace.length < 2 || trace.some((p) => !sontFinis(p.x, p.z))) return undefined;
      pushHistory('addCeiling');
      const id = numeroNeuf('pl');
      set({
        ceiling: [
          ...get().ceiling,
          {
            id,
            kind: 'led',
            roomId,
            at: { ...trace[0] },
            trace: trace.map((p) => ({ ...p })),
            ferme,
            ...(retrait !== undefined ? { retrait } : {}),
          },
        ],
        dirty: true,
      });
      return id;
    },

    /*
      LE RETRAIT D'UN RUBAN SE RETOUCHE — revue « Yasmine » : un caisson posé
      à 50 cm ne se ramenait pas à 40. Le bandeau proposait la « distance au
      mur de gauche » de son premier coin (230 cm) ; taper 40 faisait glisser
      tout le tracé de 1,90 m, deux sommets hors de la pièce. On retrace.
    */
    retracerRuban: (id, trace, retrait) => {
      const st = get();
      const cl = st.ceiling.find((c) => c.id === id);
      if (!cl || trace.length < 2 || trace.some((p) => !sontFinis(p.x, p.z))) return;
      pushHistory(`retracerRuban:${id}`);
      set({
        ceiling: st.ceiling.map((c) =>
          c.id === id
            ? {
                ...c,
                at: { ...trace[0] },
                trace: trace.map((p) => ({ ...p })),
                ...(retrait !== undefined ? { retrait } : {}),
              }
            : c,
        ),
        dirty: true,
      });
    },

    /**
     * REPOSER UNE LIGNE, d'un seul geste et d'un seul repentir.
     *
     * Retourner une ligne de six spots, c'était six déplacements au
     * centimètre — et six lignes dans l'historique, donc six annulations
     * pour revenir en arrière. Les spots gardent leur ordre : le premier
     * de la liste reçoit la première place, et les liens de commande
     * déjà tirés vers un interrupteur suivent leur point.
     */
    setCeilingRow: (row, pts, axe) => {
      const st = get();
      const dansLaLigne = st.ceiling.filter((c) => c.row === row);
      if (dansLaLigne.length === 0 || pts.length === 0) return;
      pushHistory(`ceilingRow:${row}`);
      let k = 0;
      set({
        ceiling: st.ceiling.map((c) =>
          c.row === row
            ? { ...c, at: pts[Math.min(k++, pts.length - 1)], axe }
            : c,
        ),
        dirty: true,
      });
    },

    removeCeilingRow: (row) => {
      pushHistory('removeCeilingRow');
      set({
        ceiling: get().ceiling.filter((c) => c.row !== row),
        dirty: true,
      });
    },

    /*
      UNE LIGNE DE SPOTS SE DÉPLACE D'UN BLOC — revue « Mehdi » : il fallait
      glisser les quatre spots un par un pour la recaler. Elle avance
      entière ; un pas qui en sortirait un de la pièce est refusé.
    */
    moveCeilingRow: (row, dx, dz) => {
      const st = get();
      const ligne = st.ceiling.filter((c) => c.row === row);
      if (ligne.length === 0 || (!dx && !dz)) return;
      const part = roomParts(st.walls, st.rooms).find((p) => p.roomId === ligne[0].roomId);
      const ring = part?.surface?.pts ?? [];
      if (ring.length >= 3 && ligne.some((c) => !pointInPolygon({ x: c.at.x + dx, z: c.at.z + dz }, ring))) return;
      pushHistory(`ceilingRow:${row}`);
      set({
        ceiling: st.ceiling.map((c) =>
          c.row === row ? avecSaTrace(c, (p) => ({ x: p.x + dx, z: p.z + dz })) : c,
        ),
        dirty: true,
      });
    },

    moveCeiling: (id, at) => {
      const st = get();
      const cl = st.ceiling.find((c) => c.id === id);
      if (!cl) return;
      /**
       * LES MURS L'ARRÊTENT, comme un meuble.
       *
       * Un point lumineux posé hors de sa pièce n'existe pas : il n'a ni
       * circuit, ni métré, ni sens sur le chantier. Le doigt dépasse
       * pourtant tout le temps — on vise le coin, on sort d'un
       * centimètre. Le contour de la pièce ramène donc la position sur
       * son bord le plus proche, légèrement en retrait pour que le
       * symbole ne chevauche pas la maçonnerie.
       */
      const part = roomParts(st.walls, st.rooms).find(
        (p) => p.roomId === cl.roomId,
      );
      const ring = part?.surface?.pts ?? [];
      const pose =
        ring.length >= 3 && !pointInPolygon(at, ring)
          ? insetOnRing(ring, at, WALL_T / 2 + 0.03)
          : at;
      pushHistory(`ceiling:${id}`);
      // Un ruban glisse en entier : son tracé suit son ancre.
      const dx = pose.x - cl.at.x;
      const dz = pose.z - cl.at.z;
      set({
        ceiling: st.ceiling.map((c) =>
          c.id === id ? avecSaTrace(c, (p) => ({ x: p.x + dx, z: p.z + dz })) : c,
        ),
        dirty: true,
      });
    },

    /*
      LES NOTES DU PLAN.

      Elles n'entrent dans aucun calcul : ni surface, ni métré, ni contrôle
      des normes. C'est ce qui les rend simples — et c'est aussi pourquoi
      elles ont attendu si longtemps, chaque fonction de l'app ayant préféré
      ce qui se compte.
    */
    addNote: (text, at) => {
      const propre = text.trim().slice(0, NOTE_MAX);
      // Un appui par mégarde ne sème pas de pastille muette sur le plan.
      if (!propre) return;
      pushHistory('addNote');
      const st = get();
      set({
        notes: [
          ...st.notes,
          {
            id: numeroNeuf('note'),
            text: propre,
            at,
            niveau: st.niveauCourant,
          },
        ],
        dirty: true,
      });
    },

    moveNote: (id, at) => {
      pushHistory(`moveNote:${id}`);
      set({
        notes: get().notes.map((n) => (n.id === id ? { ...n, at } : n)),
        dirty: true,
      });
    },

    editNote: (id, text) => {
      const propre = text.trim().slice(0, NOTE_MAX);
      // Effacer ce qu'on avait écrit, c'est retirer la note : une pastille
      // vide ne se lit plus et ne se vise plus.
      if (!propre) {
        get().removeNote(id);
        return;
      }
      pushHistory('editNote');
      set({
        notes: get().notes.map((n) => (n.id === id ? { ...n, text: propre } : n)),
        dirty: true,
      });
    },

    removeNote: (id) => {
      pushHistory('removeNote');
      set({ notes: get().notes.filter((n) => n.id !== id), dirty: true });
    },

    addMesure: (a, b) => {
      // Deux appuis au même endroit ne font pas une cote.
      if (Math.hypot(b.x - a.x, b.z - a.z) < 0.01) return;
      pushHistory('addMesure');
      const st = get();
      set({
        mesures: [
          ...st.mesures,
          {
            id: numeroNeuf('mesure'),
            a,
            b,
            niveau: st.niveauCourant,
          },
        ],
        dirty: true,
      });
    },

    removeMesure: (id) => {
      pushHistory('removeMesure');
      set({ mesures: get().mesures.filter((m) => m.id !== id), dirty: true });
    },

    removeCeiling: (id) => {
      const parti = get().ceiling.find((c) => c.id === id);
      if (!parti) return;
      pushHistory('removeCeiling');
      /*
        UN SPOT SEUL N'EST PAS UNE LIGNE — agent testeur ÉLECTRICITÉ : retirer
        l'un des deux spots d'une ligne laissait l'autre dans une « ligne »
        d'un seul, ponté vers personne. Même règle que `delierPlafond`.
      */
      const restants = parti.row ? get().ceiling.filter((c) => c.row === parti.row && c.id !== id) : [];
      const aDefaire = !!parti.row && restants.length <= 1;
      set({
        ceiling: get()
          .ceiling.filter((c) => c.id !== id)
          .map((c) => (aDefaire && c.row === parti.row ? { ...c, row: undefined, axe: undefined } : c)),
        dirty: true,
      });
    },

    toggleCeilingCommand: (ceilingId, fixtureId) => {
      const cl = get().ceiling.find((c) => c.id === ceilingId);
      if (!cl || !CEILINGS[cl.kind].commandable) return;
      /*
        UNE LIGNE DE SPOTS SE RELIE, ET SE DÉLIE, EN UN SEUL « ANNULER » —
        revue « Mehdi » : relier quatre spots à leur interrupteur en
        demandait quatre. La clé nomme la commande : les liens noués d'un
        même geste se fondent.
      */
      pushHistory(`ceilingCommand:${fixtureId}`);
      set({
        ceiling: get().ceiling.map((c) => {
          if (c.id !== ceilingId) return c;
          const cur = c.commands ?? [];
          return {
            ...c,
            commands: cur.includes(fixtureId)
              ? cur.filter((x) => x !== fixtureId)
              : [...cur, fixtureId],
          };
        }),
        dirty: true,
      });
    },

    removePhoto: (id) => {
      pushHistory('photo');
      set({ photos: get().photos.filter((p) => p.id !== id), dirty: true });
    },

    lierElements: (aId, bId) => {
      if (aId === bId) return false;
      const st = get();
      /*
        CE QUI COMMANDE, ET CE QUI S'ALLUME — les deux listes du modèle
        électrique, et pas une troisième écrite ici. `COMMANDES_MURALES` dit
        ce qui allume ; `seCommande` dit ce qui s'allume au mur ; un point du
        plafond s'allume toujours.
      */
      const mural = (id: string) => st.fixtures.find((f) => f.id === id);
      const plafond = (id: string) => st.ceiling.find((c) => c.id === id);
      const estCommande = (id: string) => {
        const f = mural(id);
        return !!f && COMMANDES_MURALES.includes(f.kind);
      };
      const sAllume = (id: string) => {
        const f = mural(id);
        if (f) return seCommande(f.kind);
        // Un détecteur de fumée, une bouche de VMC ne s'allument pas (revue
        // « Mehdi » : on pouvait relier le détecteur à un interrupteur).
        const c = plafond(id);
        return !!c && CEILINGS[c.kind].commandable;
      };
      const [commande, cible] = estCommande(aId)
        ? [aId, bId]
        : estCommande(bId)
        ? [bId, aId]
        : [null, null];
      // Ni l'un ni l'autre n'allume : deux prises, deux points, un fantôme.
      if (!commande || !cible || !sAllume(cible)) return false;
      const point = plafond(cible);
      if (point) {
        /*
          TOUTE LA LIGNE, COMME DANS L'AUTRE SENS — agent testeur ÉLECTRICITÉ :
          partir du spot reliait la ligne entière (« toute la ligne d'un coup,
          ou le point seul : même geste »), partir de l'interrupteur ne
          reliait que le spot touché ; les trois autres restaient « sans
          commande » au contrôle. Les spots d'une ligne prennent tous l'état
          que prend le spot touché.
        */
        const relie = !(point.commands ?? []).includes(commande);
        const ligne = point.row ? st.ceiling.filter((c) => c.row === point.row) : [point];
        for (const c of ligne) {
          if ((c.commands ?? []).includes(commande) !== relie) get().toggleCeilingCommand(c.id, commande);
        }
      } else get().toggleFixtureCommand(cible, commande);
      return true;
    },

    toggleFixtureCommand: (fixtureId, commandeId) => {
      const st = get();
      const cible = st.fixtures.find((f) => f.id === fixtureId);
      const commande = st.fixtures.find((f) => f.id === commandeId);
      // La garde vit au magasin : un lien qui n'existe pas dans la realite
      // ne doit se nouer par AUCUN chemin.
      if (!cible || !commande) return;
      if (!seCommande(cible.kind)) return;
      if (!COMMANDES_MURALES.includes(commande.kind)) return;
      pushHistory('fixtureCommand');
      set({
        fixtures: st.fixtures.map((f) => {
          if (f.id !== fixtureId) return f;
          const cur = f.commands ?? [];
          return {
            ...f,
            commands: cur.includes(commandeId)
              ? cur.filter((x) => x !== commandeId)
              : [...cur, commandeId],
          };
        }),
        dirty: true,
      });
    },

    placeAssembly: (baseId, movedId, base, moved) => {
      const st = get();
      const b = st.fixtures.find((f) => f.id === baseId);
      if (!b) return;
      pushHistory('assemblage');
      const group =
        b.group ?? numeroNeuf('pl');
      set({
        fixtures: st.fixtures.map((f) => {
          if (f.id === baseId) return { ...f, ...base, group };
          if (f.id === movedId) return { ...f, ...moved, group, side: b.side };
          return f;
        }),
        dirty: true,
      });
    },

    splitFixture: (id, along) => {
      const avant = get().fixtures;
      const lui = avant.find((f) => f.id === id);
      if (!sontFinis(along) || !lui) return false;
      pushHistory('separer');
      // Une plaque dont il ne reste qu'un poste redevient simple (voir `removeFixture`).
      const restants = get().fixtures.filter((f) => f.id !== id && f.group && f.group === lui.group);
      set({
        fixtures: get().fixtures.map((f) =>
          f.id === id ? { ...f, along, group: undefined } : restants.length === 1 && f.id === restants[0].id ? { ...f, group: undefined } : f,
        ),
        dirty: true,
      });
      // À quarante centimètres, il pouvait tomber sur un troisième. Nulle part où aller : rien ne bouge.
      if (get().rangerLAppareil(id, { seul: true }) !== 'plein') return true;
      set({ fixtures: avant });
      return false;
    },

    setFixtureUsage: (id, usage) => {
      const f = get().fixtures.find((x) => x.id === id);
      if (!f || (f.usage ?? undefined) === usage) return;
      pushHistory('setFixtureUsage');
      set({
        fixtures: get().fixtures.map((x) => {
          if (x.id !== id) return x;
          const neuf = { ...x };
          if (usage) neuf.usage = usage;
          else delete neuf.usage;
          return neuf;
        }),
        dirty: true,
      });
    },

    flipFixture: (id) => {
      const avant = get().fixtures;
      const f0 = avant.find((f) => f.id === id);
      if (!f0) return false;
      /*
        UNE PLAQUE CHANGE DE FACE D'UN BLOC — agent testeur ÉLECTRICITÉ :
        « Autre face » sur une prise d'un double passait ce seul poste de
        l'autre côté du mur ; la plaque restait « commune » à deux faces, et
        le déplacement suivant (qui ne prend que la face) cassait l'entraxe.
        Comme pour `moveFixture`, l'ensemble bouge entier.
      */
      const lot = new Set(
        f0.group
          ? get()
              .fixtures.filter((o) => o.group === f0.group && o.wallId === f0.wallId && o.side === f0.side)
              .map((o) => o.id)
          : [id],
      );
      pushHistory(`flip:${f0.group ?? id}`);
      set({
        fixtures: get().fixtures.map((f) =>
          lot.has(f.id) ? { ...f, side: (f.side > 0 ? -1 : 1) as 1 | -1 } : f,
        ),
        dirty: true,
      });
      // De l'autre côté, la place pouvait être prise, ou tomber dans une baie.
      if (get().rangerLAppareil(id) !== 'plein') return true;
      set({ fixtures: avant });
      return false;
    },

    /*
      UN APPAREIL CHANGE DE MUR SANS ÊTRE REPOSÉ — manque proposé par
      l'agent testeur ÉLECTRICITÉ : pour passer une prise du mur nord au
      mur est, il fallait la supprimer puis la reposer, et l'on perdait sa
      hauteur réglée, son lien de commande, son sigle, sa plaque. Elle
      change maintenant de mur porteur d'un bloc — la plaque entière si
      elle en a une, postes dans le même ordre —, du côté de SA pièce, sur
      de la maçonnerie et sans s'empiler sur ce qui s'y trouve déjà.
    */
    deplacerVersLeMur: (id, wallId, at, cote) => {
      const st = get();
      const f = st.fixtures.find((x) => x.id === id);
      const ancien = f ? st.walls.find((w) => w.id === f.wallId) : undefined;
      const mur = st.walls.find((w) => w.id === wallId && w.type === 'wall');
      if (!f || !ancien || !mur || estGardeCorps(mur) || wallId === f.wallId) return false;
      const quads = wallQuadsOf(st.walls);
      const face0 = wallFace(ancien, quads.get(ancien.id), f.side);
      const lot = f.group
        ? st.fixtures.filter((o) => o.group === f.group && o.wallId === f.wallId && o.side === f.side)
        : [f];
      // La face qui donne dans la pièce de l'appareil ; à défaut, l'intérieur.
      const piece = pieceDuCote(ancien, f.side, st.walls, st.rooms) ?? roomOf(ancien);
      const side: 1 | -1 =
        cote ??
        (pieceDuCote(mur, 1, st.walls, st.rooms) === piece
          ? 1
          : pieceDuCote(mur, -1, st.walls, st.rooms) === piece
            ? -1
            : interiorSide(mur, st.walls, st.rooms));
      const face = wallFace(mur, quads.get(mur.id), side);
      // Le bloc, en abscisses relatives à l'appareil tenu, sur l'ancienne face.
      const x0f = faceX(face0, f.along);
      const rel = lot.map((o) => ({ o, dx: faceX(face0, o.along) - x0f }));
      let g = Infinity;
      let d = -Infinity;
      for (const { o, dx } of rel) {
        g = Math.min(g, dx - FIXTURES[o.kind].w / 2);
        d = Math.max(d, dx + FIXTURES[o.kind].w / 2);
      }
      const largeur = d - g;
      // Un mur plus bas ne garde pas l'appareil au-dessus de lui.
      const hauteur = (o: Fixture) => Math.min(o.height, Math.max(0, mur.height - FIXTURES[o.kind].h / 2));
      const creux = creuxDuMur(mur, face, st.walls, st.openings);
      const [bas, haut] = [Math.min(...lot.map((o) => hauteur(o) - FIXTURES[o.kind].h / 2)), Math.max(...lot.map((o) => hauteur(o) + FIXTURES[o.kind].h / 2))];
      const pleins = pleinsA(creux, face.len, bas, haut);
      // Ce qui occupe déjà cette face, à la hauteur des appareils déplacés.
      const deja = st.fixtures.filter((o) => o.wallId === wallId && o.side === side);
      const libre = (centre: number) =>
        !rel.some(({ o, dx }) =>
          deja.some((v) =>
            overlaps(
              { x: centre + dx, y: o.height, kind: o.kind },
              { x: faceX(face, v.along), y: v.height, kind: v.kind },
            ),
          ),
        );
      // La place visée : le doigt, sinon le milieu du plus grand plein.
      let vise = at;
      if (vise === undefined) {
        const grand = [...pleins].sort((a, b) => b.x1 - b.x0 - (a.x1 - a.x0))[0];
        vise = grand ? (grand.x0 + grand.x1) / 2 : face.len / 2;
      }
      // Le CENTRE du bloc se cale ; l'appareil tenu suit à son décalage.
      const caler = (centreBloc: number) => snapToMasonry(pleins, centreBloc, largeur / 2, face.len);
      let centre = caler(vise);
      if (!libre(centre - (g + d) / 2)) {
        let trouve: number | null = null;
        for (let k = 1; k <= 60 && trouve === null; k++) {
          for (const sens of [1, -1]) {
            const essai = caler(vise + sens * k * 0.05);
            if (libre(essai - (g + d) / 2)) {
              trouve = essai;
              break;
            }
          }
        }
        if (trouve !== null) centre = trouve;
      }
      const xTenu = centre - (g + d) / 2;
      pushHistory(`deplacerVersLeMur:${f.group ?? id}`);
      const nouvelles = new Map(
        rel.map(({ o, dx }) => [
          o.id,
          {
            ...o,
            wallId,
            side,
            along: fromFaceX(face, xTenu + dx),
            height: hauteur(o),
          },
        ]),
      );
      set({
        fixtures: st.fixtures.map((o) => nouvelles.get(o.id) ?? o),
        ecarte: entames(creux, vise, (bas + haut) / 2, largeur, haut - bas).some((c) => c.caisson) ? id : null,
        dirty: true,
      });
      get().rangerLAppareil(id);
      return true;
    },

    /*
      L'HISTOIRE AVANT LE CHANGEMENT, ET LE PLAN « À ENREGISTRER » — agent
      testeur ÉLECTRICITÉ : le point de reprise se prenait APRÈS la bascule
      (« Annuler » rendait l'état déjà basculé : rien ne se défaisait), et
      `dirty` restait faux — refuser le pontage d'une prise ne s'enregistrait
      pas, le devis la repontait au prochain chargement. Même défaut pour
      lier et délier des spots en ligne.
    */
    basculerPontage: (id) => {
      if (!get().fixtures.some((f) => f.id === id)) return;
      pushHistory('basculerPontage');
      set((e) => ({
        fixtures: e.fixtures.map((f) =>
          f.id === id ? { ...f, sansPontage: !f.sansPontage } : f,
        ),
        dirty: true,
      }));
    },

    lierPlafond: (id, voisin) => {
      if (id === voisin || !get().ceiling.some((x) => x.id === id) || !get().ceiling.some((x) => x.id === voisin)) return;
      // Avant le changement, comme toute retouche (voir `basculerPontage`).
      pushHistory('lierPlafond');
      set((e) => {
        const cible = e.ceiling.find((x) => x.id === voisin);
        if (!cible) return {};
        // Le voisin n'a pas encore de ligne : on en ouvre une, et il la
        // rejoint aussi — une ligne d'un seul spot n'aurait aucun sens.
        const row = cible.row ?? `row-${voisin}`;
        return {
          ceiling: e.ceiling.map((x) =>
            x.id === id || x.id === voisin ? { ...x, row } : x,
          ),
          dirty: true,
        };
      });
    },

    delierPlafond: (id) => {
      if (!get().ceiling.find((x) => x.id === id)?.row) return;
      pushHistory('delierPlafond');
      set((e) => {
        const moi = e.ceiling.find((x) => x.id === id);
        if (!moi?.row) return {};
        const restants = e.ceiling.filter(
          (x) => x.row === moi.row && x.id !== id,
        );
        /*
          UN SPOT SEUL N'EST PAS UNE LIGNE.

          Sortir l'avant-dernier laisserait le dernier dans une ligne d'un
          seul — il se croirait ponté et n'aurait personne à qui se ponter.
          On défait donc la ligne entière quand il ne resterait qu'un.
        */
        const aDefaire = restants.length <= 1;
        return {
          ceiling: e.ceiling.map((x) =>
            x.id === id || (aDefaire && x.row === moi.row)
              ? { ...x, row: undefined, axe: undefined }
              : x,
          ),
          dirty: true,
        };
      });
    },

    removeFixture: (id) => {
      // L'histoire se photographie AVANT le dégroupage : prise après, elle
      // rendait à l'annulation deux prises sans leur plaque commune.
      pushHistory('removeFixture');
      // Un ensemble réduit à un poste n'est plus un ensemble : sa plaque
      // redevient simple, et l'appareil restant redevient libre.
      {
        const st0 = get();
        const parti = st0.fixtures.find((f) => f.id === id);
        if (parti?.group) {
          const restants = st0.fixtures.filter(
            (f) => f.group === parti.group && f.id !== id,
          );
          if (restants.length === 1) {
            const seul = restants[0].id;
            set({
              fixtures: st0.fixtures.map((f) =>
                f.id === seul ? { ...f, group: undefined } : f,
              ),
            });
          }
        }
      }
      /*
        ET SES LIENS PARTENT AVEC LUI. Un interrupteur supprimé restait la
        « commande » des appliques et des points du plafond : le contrôle
        croyait le point commandé alors que sa commande n'existe plus, et
        le constat « sans commande » ne tombait jamais.
      */
      const purge = (commands?: string[]) => {
        if (!commands?.includes(id)) return commands;
        const restants = commands.filter((x) => x !== id);
        return restants.length > 0 ? restants : undefined;
      };
      set({
        fixtures: get()
          .fixtures.filter((f) => f.id !== id)
          .map((f) => ({ ...f, commands: purge(f.commands) })),
        ceiling: get().ceiling.map((cl) => ({
          ...cl,
          commands: purge(cl.commands),
        })),
        dirty: true,
      });
    },

    /*
      REPARTIR DE ZÉRO DANS UNE PIÈCE — agent testeur ÉLECTRICITÉ, manque
      relevé en rénovation : l'électricien qui refait la cuisine retirait ses
      quinze appareils un par un. D'un geste, et d'un seul « Annuler » : les
      appareils muraux qui donnent dans la pièce (pas ceux de la voisine sur
      le même refend), son plafond, et les liens qui les visaient.
    */
    viderAppareillage: (roomId) => {
      const st = get();
      const piece = pieceDesAppareils(st);
      const muraux = new Set(st.fixtures.filter((f) => piece.get(f.id) === roomId).map((f) => f.id));
      const plafond = st.ceiling.filter((c) => c.roomId === roomId).length;
      if (muraux.size + plafond === 0) return 0;
      pushHistory('viderAppareillage');
      // Une plaque dont il ne reste qu'un poste redevient simple (voir `removeFixture`).
      const restants = st.fixtures.filter((f) => !muraux.has(f.id));
      const parGroupe = new Map<string, number>();
      for (const f of restants) if (f.group) parGroupe.set(f.group, (parGroupe.get(f.group) ?? 0) + 1);
      set({
        ...sansLiensMorts(
          restants.map((f) => (f.group && parGroupe.get(f.group) === 1 ? { ...f, group: undefined } : f)),
          st.ceiling.filter((c) => c.roomId !== roomId),
        ),
        pendingJoin: null,
        ecarte: null,
        dirty: true,
      });
      return muraux.size + plafond;
    },

    /*
      L'ÉQUIPEMENT D'UNE PIÈCE, COPIÉ DANS UNE AUTRE — manque proposé par
      l'agent testeur ÉLECTRICITÉ : trois chambres équipées pareil, c'était
      trois fois la même pose, appareil par appareil. Chaque appareil mural
      part sur le mur de la pièce cible qui REGARDE DANS LE MÊME SENS (la
      face dont la normale est la plus proche, à 45° près), à la même
      fraction de sa longueur, sur de la maçonnerie et sans s'empiler ; une
      plaque part entière. Le plafond garde sa place relative dans la pièce.
      Les liens se recâblent entre les copies — jamais vers l'originale —,
      plaques et lignes ont leurs identifiants à elles (comme
      `duplicateRoom`). Un appareil sans mur pour le recevoir n'est pas
      inventé : il est compté.
    */
    copierEquipement: (sourceId, cibleId) => {
      const st = get();
      if (sourceId === cibleId) return { copies: 0, sansPlace: 0 };
      const piece = pieceDesAppareils(st);
      const sources = st.fixtures.filter((f) => piece.get(f.id) === sourceId);
      const plafondSource = st.ceiling.filter((c) => c.roomId === sourceId);
      if (sources.length + plafondSource.length === 0) return { copies: 0, sansPlace: 0 };
      const quads = wallQuadsOf(st.walls);
      // Les faces de la pièce cible qui donnent dans la pièce.
      const facesCible = mursDeLaPiece(cibleId)
        .filter((w) => w.type === 'wall' && segLength(w) > 0.3 && !estGardeCorps(w))
        .flatMap((w) =>
          ([1, -1] as const)
            .filter((sd) => pieceDuCote(w, sd, st.walls, st.rooms) === cibleId)
            .map((sd) => ({ w, side: sd, face: wallFace(w, quads.get(w.id), sd) })),
        );
      const cle = marqueNeuve();
      const idAppareil = new Map(sources.map((f, i) => [f.id, numeroDeCopie(f.id, `fx-${cle}-${i}`)]));
      const recable = (commands?: string[]) => {
        const neufs = (commands ?? []).map((c) => idAppareil.get(c)).filter((c): c is string => !!c);
        return neufs.length > 0 ? neufs : undefined;
      };
      // Une plaque part d'un bloc : on regroupe par plaque (ou appareil seul).
      const blocs = new Map<string, Fixture[]>();
      for (const f of sources) {
        const k = f.group ? `g:${f.group}:${f.wallId}:${f.side}` : `f:${f.id}`;
        blocs.set(k, [...(blocs.get(k) ?? []), f]);
      }
      const poses: Fixture[] = [];
      let sansPlace = 0;
      let rang = 0;
      for (const bloc of blocs.values()) {
        const tenu = bloc[0];
        const mur0 = st.walls.find((w) => w.id === tenu.wallId);
        if (!mur0) {
          sansPlace += bloc.length;
          continue;
        }
        const face0 = wallFace(mur0, quads.get(mur0.id), tenu.side);
        let cible: (typeof facesCible)[number] | undefined;
        let mieux = Math.cos(Math.PI / 4);
        for (const c of facesCible) {
          const dot = c.face.nx * face0.nx + c.face.nz * face0.nz;
          if (dot > mieux + 1e-9 || (cible && Math.abs(dot - mieux) < 1e-9 && c.face.len > cible.face.len)) {
            mieux = dot;
            cible = c;
          }
        }
        if (!cible) {
          sansPlace += bloc.length;
          continue;
        }
        const { w, side, face } = cible;
        const x0f = faceX(face0, tenu.along);
        const rel = bloc.map((o) => ({ o, dx: faceX(face0, o.along) - x0f }));
        let g = Infinity;
        let d = -Infinity;
        for (const { o, dx } of rel) {
          g = Math.min(g, dx - FIXTURES[o.kind].w / 2);
          d = Math.max(d, dx + FIXTURES[o.kind].w / 2);
        }
        const largeur = d - g;
        if (largeur > face.len) {
          sansPlace += bloc.length;
          continue;
        }
        const aLaHauteur = (o: Fixture) => Math.min(o.height, Math.max(0, w.height - FIXTURES[o.kind].h / 2));
        const pleins = pleinsA(
          creuxDuMur(w, face, st.walls, st.openings),
          face.len,
          Math.min(...bloc.map((o) => aLaHauteur(o) - FIXTURES[o.kind].h / 2)),
          Math.max(...bloc.map((o) => aLaHauteur(o) + FIXTURES[o.kind].h / 2)),
        );
        // Que du vide à cette hauteur : pas de mur pour le recevoir, il est compté.
        if (!pleins.some((p) => p.x1 - p.x0 >= largeur)) {
          sansPlace += bloc.length;
          continue;
        }
        const occupe = [...st.fixtures, ...poses].filter((o) => o.wallId === w.id && o.side === side);
        const libre = (xTenu: number) =>
          !rel.some(({ o, dx }) =>
            occupe.some((v) =>
              overlaps(
                { x: xTenu + dx, y: o.height, kind: o.kind },
                { x: faceX(face, v.along), y: v.height, kind: v.kind },
              ),
            ),
          );
        // Même fraction de la longueur, le bloc entier sur la maçonnerie.
        const centreVoulu = ((x0f + (g + d) / 2) / face0.len) * face.len;
        const caler = (c: number) => snapToMasonry(pleins, c, largeur / 2, face.len);
        let xTenu: number | null = null;
        for (let k = 0; k <= 60 && xTenu === null; k++) {
          for (const sens of k === 0 ? [0] : [1, -1]) {
            const essai = caler(centreVoulu + sens * k * 0.05) - (g + d) / 2;
            if (libre(essai)) {
              xTenu = essai;
              break;
            }
          }
        }
        if (xTenu === null) {
          sansPlace += bloc.length;
          continue;
        }
        const groupe = tenu.group ? `grp-${cle}-${rang}` : undefined;
        rang += 1;
        for (const { o, dx } of rel) {
          poses.push({
            ...o,
            id: idAppareil.get(o.id)!,
            wallId: w.id,
            side,
            along: fromFaceX(face, xTenu + dx),
            height: aLaHauteur(o),
            group: groupe,
            commands: undefined,
          });
        }
      }
      // Les commandes, une fois tous les identifiants connus — et seulement
      // vers ce qui a été copié.
      const posees = new Set(poses.map((p) => p.id));
      const recablePose = (commands?: string[]) => {
        const neufs = recable(commands)?.filter((c) => posees.has(c));
        return neufs && neufs.length > 0 ? neufs : undefined;
      };
      const parSource = new Map(sources.map((f) => [idAppareil.get(f.id)!, f]));
      const appareils = poses.map((p) => ({ ...p, commands: recablePose(parSource.get(p.id)?.commands) }));
      // Le plafond : même place relative dans la boîte de la pièce.
      const parts = roomParts(st.walls, st.rooms);
      const boite = (id: string) => {
        const pts = parts.find((p) => p.roomId === id)?.surface?.pts ?? mursDeLaPiece(id).flatMap((x) => [x.a, x.b]);
        if (pts.length === 0) return null;
        const xs = pts.map((q) => q.x);
        const zs = pts.map((q) => q.z);
        return { x0: Math.min(...xs), z0: Math.min(...zs), w: Math.max(...xs) - Math.min(...xs) || 1, h: Math.max(...zs) - Math.min(...zs) || 1 };
      };
      const bs = boite(sourceId);
      const bc = boite(cibleId);
      const lignes = new Map<string, string>();
      const ligneNeuve = (r?: string) => {
        if (!r) return undefined;
        if (!lignes.has(r)) lignes.set(r, `row-${cle}-${lignes.size}`);
        return lignes.get(r);
      };
      const plafond =
        bs && bc
          ? plafondSource.map((c, i) => ({
              ...avecSaTrace(c, (q) => ({ x: bc.x0 + ((q.x - bs.x0) / bs.w) * bc.w, z: bc.z0 + ((q.z - bs.z0) / bs.h) * bc.h })),
              id: numeroDeCopie(c.id, `pl-${cle}-${i}`),
              roomId: cibleId,
              commands: recablePose(c.commands),
              row: ligneNeuve(c.row),
            }))
          : [];
      if (!bs || !bc) sansPlace += plafondSource.length;
      if (appareils.length + plafond.length === 0) return { copies: 0, sansPlace };
      pushHistory('copierEquipement');
      set({
        fixtures: [...st.fixtures, ...appareils],
        ceiling: [...st.ceiling, ...plafond],
        dirty: true,
      });
      return { copies: appareils.length + plafond.length, sansPlace };
    },

    pointsDeReprise: () => [...history],
    retouchesDepuis: (repere) => {
      // Un geste revenu à son départ n'est pas une retouche.
      jeterLesPointsVides();
      if (history.length === 0 && get().canUndo) set({ canUndo: false, dirty: salePourDeBon(get()) });
      const connus = new Set(repere);
      return history.filter((x) => !connus.has(x)).length;
    },
    undo: () => {
      jeterLesPointsVides();
      if (history.length === 0 && get().canUndo) set({ canUndo: false, dirty: salePourDeBon(get()) });
      const instantane = history.pop();
      dernierRetour = instantane ? instantane.cle ?? '' : null;
      if (!instantane) return;
      // Le même geste, refait aussitôt, est un geste de plus : fondu dans celui
      // qu'on annule, il emportait le précédent au « Annuler » suivant.
      lastKey = '';
      // La clé reste à l'historique : l'état du magasin ne la porte pas.
      const { cle, renomme, jeton, copie, ...prev } = instantane;
      const st = get();
      meublesDuRetour = { avant: prev.objects, apres: st.objects, sol: solDesMurs(st.walls), rooms: st.rooms, baies: { avant: prev.openings, apres: st.openings } };
      const echange = echangerLesPassages(jeton);
      // Ce qu'on quitte part dans l'avenir : « Refaire » le ressortira.
      avenir.push({
        walls: st.walls,
        openings: st.openings,
        objects: st.objects,
        rooms: st.rooms,
        fixtures: st.fixtures,
        photos: st.photos,
        ceiling: st.ceiling,
        notes: st.notes,
        mesures: st.mesures,
        existant: st.existant,
        reperes: st.reperes,
        north: st.north,
        passagesNatifs: st.passagesNatifs,
        renomme,
        cle,
        jeton: echange.jeton,
        copie,
      });
      if (copie) rangerLaCopie(copie, false);
      const rendu = { ...prev, reperes: rendreLesReperes(prev.reperes, st.reperes), ...echange.perdus, ...(renomme && st.scanName === renomme.apres ? { scanName: renomme.avant } : {}) };
      rendreLEtat({
        ...rendu,
        niveauCourant: niveauApresRetour(st.walls, prev.walls, st.niveauCourant, st.rooms, prev.rooms),
        canUndo: history.length > 0,
        canRedo: true,
        // Revenu à l'état enregistré : il n'y a plus rien à enregistrer, et
        // le bouton de sauvegarde n'a plus lieu d'être.
        dirty: salePourDeBon({ ...st, ...rendu }),
      });
      if (jeton !== undefined) trierDeCote();
    },

    redo: () => {
      const instantane = avenir.pop();
      dernierRetour = instantane ? instantane.cle ?? '' : null;
      if (!instantane) return;
      // Voir `undo`.
      lastKey = '';
      const { cle, renomme, jeton, copie, ...suite } = instantane;
      const st = get();
      meublesDuRetour = { avant: st.objects, apres: suite.objects, sol: solDesMurs(st.walls), rooms: st.rooms, baies: { avant: st.openings, apres: suite.openings } };
      const echange = echangerLesPassages(jeton);
      // Et le voyage se fait dans les deux sens : ce qu'on quitte en
      // avançant redevient annulable.
      history.push({
        walls: st.walls,
        openings: st.openings,
        objects: st.objects,
        rooms: st.rooms,
        fixtures: st.fixtures,
        photos: st.photos,
        ceiling: st.ceiling,
        notes: st.notes,
        mesures: st.mesures,
        existant: st.existant,
        reperes: st.reperes,
        north: st.north,
        passagesNatifs: st.passagesNatifs,
        renomme,
        cle,
        jeton: echange.jeton,
        copie,
      });
      if (copie) rangerLaCopie(copie, true);
      const rendu = { ...suite, reperes: rendreLesReperes(suite.reperes, st.reperes), ...echange.perdus, ...(renomme && st.scanName === renomme.avant ? { scanName: renomme.apres } : {}) };
      rendreLEtat({
        ...rendu,
        niveauCourant: niveauApresRetour(st.walls, suite.walls, st.niveauCourant, st.rooms, suite.rooms),
        canUndo: true,
        canRedo: avenir.length > 0,
        dirty: salePourDeBon({ ...st, ...rendu }),
      });
      if (jeton !== undefined) trierDeCote();
    },

    retirerLeReleve: () => {
      // Ce scan n'a rien changé au plan (voir `garderMesCotes`) : le geste du dessus est à la personne, c'est sa cote.
      const sansTrace = scanSansTrace;
      scanSansTrace = null;
      if (sansTrace && sansTrace.dessus === history[history.length - 1]) return set({ passagesNatifs: sansTrace.passages });
      // Sous les relevés déjà refaits, le geste qui a ajouté l'étage ou la pièce.
      passagesEnPlace = true;
      for (let refait = true; refait && history.length > 0; ) {
        refait = history[history.length - 1].jeton !== undefined;
        get().undo();
      }
      passagesEnPlace = false;
    },

    empilerLeReleve: (p, jeton, cle) => {
      const st = get();
      const { walls, openings, objects, rooms, fixtures, photos, ceiling, notes, mesures, existant, reperes, north, passagesNatifs, scanName } =
        p.etat;
      const points: Snapshot[] = [
        ...p.history,
        {
          walls, openings, objects, rooms, fixtures, photos, ceiling, notes, mesures, existant, reperes, north, passagesNatifs,
          ...(scanName !== st.scanName ? { renomme: { avant: scanName, apres: st.scanName } } : {}),
          cle,
          jeton,
        },
      ];
      // Gardé à côté du plan enregistré, l'ancien reste « à enregistrer » (comme `remettreLePlan`).
      savedDepth = st.saves.find((x) => x.id === st.currentSaveId)?.retouche ? -1 : p.savedDepth;
      signatureEnregistree = p.signatureEnregistree;
      if (points.length > HISTORY_MAX) {
        // Le plus ancien s'en va, jamais le plan d'où l'on refait.
        points.splice(points[1].jeton === undefined ? 0 : 1, 1);
        savedDepth = savedDepth > 0 ? savedDepth - 1 : -1;
      }
      history.splice(0, history.length, ...points);
      avenir.length = 0;
      lastKey = '';
      set({ dirty: true, canUndo: true, canRedo: false });
      trierDeCote();
    },

    setRoomHeight: sansTraceSiRien<Parameters<ScanState['setRoomHeight']>>((roomId, height) => {
      if (!(height > 1) || height > 6) return;
      const st = get();
      pushHistory('height');
      const ids = new Set(st.rooms.find((r) => r.id === roomId)?.wallIds ?? []);
      /*
        UN FAUX PLAFOND RESTE DANS SA PIÈCE — revue « Claire ». Baisser le
        couloir à 2,60 m abaissait aussi les murs qu'il partage avec le double
        séjour à 3,20 m. Un mur MITOYEN ne descend pas sous la hauteur de sa
        voisine : il garde la sienne, et la pièce porte sa hauteur à elle
        (`hauteur`, lue par `hauteurDeLaPiece`). Ses murs à elle seule suivent.
      */
      const mitoyens = new Set(
        st.rooms.filter((r) => r.id !== roomId).flatMap((r) => (r.wallIds ?? []).filter((id) => ids.has(id))),
      );
      // Un muret, un mur réglé plus bas ne vont pas au plafond : ils restent (voir `sousLePlafond`).
      const walls = mursSousLePlafond(st.walls, st.rooms, height, (w) => ids.has(w.id) && !(mitoyens.has(w.id) && w.height > height));
      const rooms = st.rooms.map((r) => {
        if (r.id !== roomId) return r;
        // Tous ses murs à cette hauteur : la pièce n'a pas besoin de la sienne.
        const hauteur = hauteurPropre(r, walls.filter((w) => ids.has(w.id)), height);
        return { ...sans(r, 'hauteur'), plafondChoisi: height, ...(hauteur === undefined ? {} : { hauteur }) };
      });
      // Les prises et les menuiseries de CES murs-là suivent leur plafond —
      // et une baie d'un mur mitoyen, celui de la pièce baissée.
      const pieceDe = pieceDesAppareils(st);
      const suite = rangerSousLePlafond(walls.filter((w) => ids.has(w.id)), rooms, st.fixtures, st.openings, (f) => pieceDe.get(f.id));
      const plafond = (id: string) => (id === roomId ? height : null);
      const objects = meublesSousLePlafond(recollerLesCaissons(st.objects, walls, rooms, plafond), walls, rooms, plafond);
      set({ walls, rooms, ...suite, objects, dirty: true });
    }),

    /*
      LA HAUTEUR DE TOUT LE LOGEMENT, EN UN GESTE.

      Relevé du patron : « optimise des choses qui pourraient prendre plus en
      facilité et moins de temps ». La hauteur se réglait pièce par pièce :
      sur un T4 — séjour, cuisine, trois chambres, salle de bain, WC,
      dégagement — huit fois le même geste, pour une cote que le plancher
      impose partout.

      TOUS LES MURS, y compris ceux qu'aucune pièce ne revendique : un recoin
      technique, un placard sous escalier, un mur de refend laissé de côté
      par la détection. Les oublier produirait un logement à deux plafonds,
      visible en 3D et faux au métré.

      L'accident garde son réglage à lui : une retombée de poutre, une
      sous-pente, un muret de cuisine se règlent mur par mur
      (`setWallHeight`), et c'est le geste qu'on fait APRÈS avoir posé la
      hauteur du logement.
    */
    setAllRoomHeights: (height, tout = false) => {
      if (!(height > 1) || height > 6) return new Map();
      const st = get();
      // Rien à changer, rien à annuler : un pas d'historique pour rien est
      // une annulation qui ne défait rien, et le geste paraît perdu.
      /*
        LE NIVEAU QU'ON REGARDE, ET LUI SEUL — revue « Léa » : « tout le
        logement à 2,40 » mettait aussi le rez-de-chaussée à 2,40 m. Chaque
        niveau a son plancher.
      */
      const n = st.niveauCourant;
      /*
        CE QU'ON A CHOISI PLUS BAS LE RESTE — règle du patron (02/01/2027) :
        le faux plafond de la salle de bains s'effaçait, un muret de 1,10 m
        montait au plafond. Les murs d'un faux plafond restent, sauf ceux
        qu'il partage avec une pièce qui monte.
      */
      const gardees = tout ? new Map<string, number>() : fauxPlafondsGardes(st.walls, st.rooms, n, height);
      const change = (r: RoomEntry) => niveauDe(r) === n && !gardees.has(r.id);
      const suit = (w: WallSeg) => {
        if (niveauDe(w) !== n) return false;
        const siennes = st.rooms.filter((r) => r.wallIds?.includes(w.id));
        return siennes.length === 0 || siennes.some(change);
      };
      const walls = mursSousLePlafond(st.walls, st.rooms, height, suit);
      const rooms = st.rooms.map((r) => {
        if (!change(r)) return r;
        const siens = walls.filter((w) => r.wallIds?.includes(w.id));
        const hauteur = siens.length > 0 ? hauteurPropre(r, siens, height) : undefined;
        if (r.hauteur === hauteur && r.plafondChoisi === undefined) return r;
        return { ...sans(sans(r, 'hauteur'), 'plafondChoisi'), ...(hauteur === undefined ? {} : { hauteur }) };
      });
      const memePlafond = st.rooms.every((r, i) => r.hauteur === rooms[i].hauteur);
      if (memePlafond && walls.every((w, i) => w === st.walls[i])) return gardees;
      pushHistory('height');
      const pieceDe = pieceDesAppareils(st);
      const suite = rangerSousLePlafond(walls.filter(suit), rooms, st.fixtures, st.openings, (f) => pieceDe.get(f.id));
      const duNiveau = new Set(st.rooms.filter(change).map((r) => r.id));
      const plafond = (id: string) => (duNiveau.has(id) ? height : null);
      const objects = meublesSousLePlafond(recollerLesCaissons(st.objects, walls, rooms, plafond), walls, rooms, plafond);
      set({ walls, rooms, ...suite, objects, dirty: true });
      return gardees;
    },

    ajouterCaisson: (wallId, roomId) => {
      const st = get();
      const w = st.walls.find((x) => x.id === wallId);
      if (!w) return null;
      const jeu = jeuDuNiveau(st, niveauDe(w));
      const parts = roomParts(jeu.walls, jeu.rooms);
      const part = parts.find((p) => p.roomId === roomId);
      const contour = part?.surface?.pts;
      if (!part || !contour) return null;
      const sens = coteDeLaPiece(w, contour);
      if (sens === null) return null;
      const { s0, s1 } = bornesAuNu(jeu.walls, w, [part]);
      if (s1 - s0 < 0.1) return null;
      pushHistory('ajouterCaisson');
      const id = numeroNeuf('caisson');
      const o = objetCaisson(
        w,
        {
          t0: s0,
          t1: s1,
          profondeur: CAISSON_PROFONDEUR,
          retombee: CAISSON_RETOMBEE,
          plafond: hauteurDeLaPiece(part) || hauteurDuNiveau(st.walls, niveauDe(w)),
          sens,
        },
        solDesMurs(part.walls),
        id,
        roomId,
        faceDuCote(demiFacesDe(jeu.walls, w), sens),
      );
      set({ objects: [...st.objects, o], dirty: true });
      return id;
    },

    recollerCaisson: (id, wallId) => {
      const st = get();
      const avant = st.objects.find((o) => o.id === id);
      const w = st.walls.find((x) => x.id === wallId);
      if (!avant || !estUnCaisson(avant) || !w || !avant.roomId) return false;
      const jeu = jeuDuNiveau(st, niveauDe(w));
      const part = roomParts(jeu.walls, jeu.rooms).find((p) => p.roomId === avant.roomId);
      const contour = part?.surface?.pts;
      if (!part || !contour || !part.walls.some((x) => x.id === wallId)) return false;
      const sens = coteDeLaPiece(w, contour);
      if (sens === null) return false;
      const { s0, s1 } = bornesAuNu(jeu.walls, w, [part]);
      if (s1 - s0 < 0.1) return false;
      pushHistory('recollerCaisson');
      const o = objetCaisson(
        w,
        {
          t0: s0,
          t1: s1,
          // Ses cotes à lui, pas celles d'un caisson neuf.
          profondeur: avant.depth,
          retombee: avant.height,
          plafond: hauteurDeLaPiece(part) || hauteurDuNiveau(st.walls, niveauDe(w)),
          sens,
        },
        solDesMurs(part.walls),
        id,
        avant.roomId,
        faceDuCote(demiFacesDe(jeu.walls, w), sens),
      );
      set({ objects: st.objects.map((x) => (x.id === id ? { ...o, ...(avant.teinte ? { teinte: avant.teinte } : {}), ...(avant.accord !== undefined ? { accord: avant.accord } : {}) } : x)), dirty: true });
      return true;
    },

    setWallHeight: sansTraceSiRien<Parameters<ScanState['setWallHeight']>>((wallId, height) => {
      /*
        LA BORNE BASSE N'EST PAS CELLE D'UNE PIÈCE.

        Le réglage par pièce refuse tout ce qui est sous le mètre — une
        pièce de 80 cm de haut n'existe pas. Un MUR de 80 cm, si : c'est un
        muret, une allège, un retour de cloison de douche. On garde
        seulement le garde-fou du dessus, et un plancher à 30 cm en dessous
        duquel ce n'est plus un mur mais une plinthe.
      */
      if (!(height >= 0.3) || height > 6) return;
      const st = get();
      const wall = st.walls.find((w) => w.id === wallId);
      if (!wall || Math.abs(wall.height - height) < 1e-6) return;
      pushHistory(`wallHeight:${wallId}`);
      // Le sol reste où il est : c'est le plafond qui monte ou descend.
      const sol = wall.yCenter - wall.height / 2;
      // Choisie pour lui seul : plus bas que le plafond, il n'en suit plus les changements.
      const neuf: WallSeg = { ...sans(wall, 'avantLePlafond'), height, yCenter: sol + height / 2, hauteurAPart: true };
      // Prises et menuiseries suivent : voir `rangerSousLePlafond`, qui
      // sert aussi au réglage par pièce et à celui de tout le logement.
      const pieceDe = pieceDesAppareils(st);
      const suite = rangerSousLePlafond([neuf], st.rooms, st.fixtures, st.openings, (f) => pieceDe.get(f.id));
      set({
        walls: st.walls.map((w) => (w.id === wallId ? neuf : w)),
        ...suite,
        dirty: true,
      });
    }),

    /*
      UN SCAN NEUF N'HÉRITE RIEN DU PRÉCÉDENT — agent testeur SCAN : après un
      relevé, « Scanner une pièce » s'ouvrait sur « 12 murs · 3 portes », le
      bandeau « Repassez le mur… » et sa flèche, et le trou du contour du
      relevé d'avant : un « Terminer » rapide répondait « Il manque un mur »
      pour un mur d'une autre pièce. Tout ce que le direct affiche repart de
      zéro.
    */
    beginScan: () => {
      useAstuce.getState().toutOublier();
      set({
        wallCount: 0,
        objectCount: 0,
        doorCount: 0,
        windowCount: 0,
        mursDouteux: 0,
        murDouteux: null,
        trouContour: 0,
        interruption: null,
        chercheLaPieceDAvant: false,
      });
    },

    setScreen: (screen) => set({ screen }),
    ouvrirDiagnostic: (id) => set({ diagnosticId: id, screen: 'diagnostic' }),

    raccourciEnAttente: false,
    gesteDOuverture: null,
    setRaccourciEnAttente: (raccourciEnAttente) =>
      set({ raccourciEnAttente }),
    setSupported: (supported) => set({ supported }),
    setScanning: (scanning, refait) => {
      set({ scanning });
      /*
        LA MINUTERIE VIT AVEC LE RELEVÉ.

        Elle démarre au premier scan et continue APRÈS : un relevé terminé
        mais non enregistré se perd exactement comme un relevé en cours, et
        c'est même le cas le plus fréquent — on scanne, on regarde le plan,
        le téléphone meurt.
      */
      if (scanning) {
        armerBrouillon(() => get().ecrireBrouillon());
        const st = get();
        const genre: GenreDAjout | null = st.etageEnCours !== null ? 'etage' : st.complementEnCours ? 'complement' : null;
        const note: NoteDAjout | null =
          genre && !refait && st.walls.length > 0 && !pageDeFin.lire()
            ? {
                at: Date.now(),
                genre,
                niveau: st.etageEnCours ?? st.niveauCourant,
                saveId: st.currentSaveId ?? undefined,
                cle: st.cleDuReleve ?? undefined,
              }
            : null;
        // Effacée d'abord : disque plein, celle d'un autre plan ne doit pas rester.
        AsyncStorage.removeItem(AJOUT_KEY)
          .then(() => (note ? AsyncStorage.setItem(AJOUT_KEY, JSON.stringify(note)) : undefined))
          .catch(() => {});
        // Le plan qui attend l'étage part sur le disque avec elle.
        if (note) st.ecrireBrouillon();
      }
    },
    // Reprendre, terminer, repartir : la raison de l'arrêt ne vaut que pour cette pause.
    setPaused: (paused) => set(paused ? { paused, chercheLaPieceDAvant: false } : { paused, interruption: null }),
    setProcessing: (processing) => set({ processing }),
    setError: (error) => set({ error }),
    setComplement: (v) => set({ complementEnCours: v }),

    applyLiveUpdate: (u) =>
      set({
        // RoomPlan parle : il est parti, on ne cherche plus.
        ...(get().chercheLaPieceDAvant ? { chercheLaPieceDAvant: false } : {}),
        wallCount: u.wallCount,
        objectCount: u.objectCount,
        doorCount: u.doorCount,
        windowCount: u.windowCount,
        /*
          « medium » compte AUTANT que « low ». RoomPlan ne réserve pas sa
          confiance haute aux cas parfaits : un mur moyen est un mur qu'on
          ferait mieux de repasser, et le repasser ne coûte rien tant qu'on
          est devant. C'est le compte qui compte, pas le détail : on ne va
          pas demander à quelqu'un qui balaie une pièce de lire une liste.
        */
        // Le compte vient du natif (cinq nombres au lieu des surfaces
        // entières, deux fois par seconde) ; un natif ancien les envoie
        // encore, et l'on sait toujours compter.
        trouContour: typeof u.trouContour === 'number' ? u.trouContour : 0,
        // Le plus proche des murs mal vus, nommé par le natif.
        murDouteux: u.murDouteux ?? null,
        ...(u.murValide ? { murValideA: Date.now() } : {}),
        mursDouteux:
          typeof u.mursDouteux === 'number'
            ? u.mursDouteux
            : (u.surfaces ?? []).filter((s2) => {
                const c2 = String(s2.confidence ?? '').toLowerCase();
                return (
                  (s2.type ?? 'wall') === 'wall' &&
                  (c2 === 'low' || c2 === 'medium')
                );
              }).length,
      }),

    arrivage: null,
    oublierArrivage: () => set({ arrivage: null }),
    retirerMeubles: () => {
      pushHistory('retirerMeubles');
      // Ceux de l'étage à l'écran : décocher les meubles de l'étage qu'on
      // vient de relever ne vide pas le rez-de-chaussée.
      const st = get();
      const n = st.niveauCourant;
      set({
        objects: st.objects.filter((o) => niveauDe(st.rooms.find((r) => r.id === o.roomId)) !== n),
        dirty: true,
      });
    },

    finalizeMerge: (livre) => {
      // D'abord, chaque pièce à sa place ; et si la réunion devait en perdre une, la nouvelle se pose à côté.
      const su = get().passagesDuPlanOuvert() ? get().passagesNatifs : null;
      const marques = marquesDe(su);
      const { r, aCote: seule, coins, dit } = reunionSure(livre, { ...su, ...meublesConnus(su), ecartes: su?.ecartes?.map((e) => e.lot) });
      const st = get();
      const n = st.niveauCourant;
      const dire = (issue: IssueDuRaccord, pourquoi?: Pourquoi) => direLeRaccord(livre, dit, st, issue, pourquoi);
      if (seule) {
        poserACote(livre, r, n);
        dire('aCote', 'regles');
        get().ecrireBrouillon();
        return;
      }
      const surfaces = r.rooms?.length
        ? r.rooms.flatMap((x) => x.surfaces ?? [])
        : r.surfaces ?? [];
      const entrants = r.rooms?.length
        ? r.rooms.flatMap((x) => x.objects ?? [])
        : r.objects ?? [];
      /*
        LE REPÈRE DES PASSAGES. Ceux d'un étage sont entrés dans le plan
        décalés du pré-calage (voir `empilerUnReleve`) : le passage de plus,
        rendu dans le repère brut de l'iPhone, prend le même décalage.
      */
      const cale = st.passagesNatifs?.niveau === n ? st.passagesNatifs : null;
      const repere = { dx: cale?.dx ?? 0, dz: cale?.dz ?? 0, angle: cale?.angle ?? 0 };
      const dx = cale?.dx ?? 0;
      const dz = cale?.dz ?? 0;
      // Et sa rotation, quand l'étage a été tourné (voir `passagesNatifs`).
      const angle = cale?.angle ?? 0;
      const ORIGINE = { x: 0, z: 0 };
      const placer = (p: Pt): Pt => {
        const q = angle ? pivoterPoint(p, ORIGINE, angle) : p;
        return { x: q.x + dx, z: q.z + dz };
      };
      const versLeBrut = (p: Pt): Pt => pivoterPoint({ x: p.x - dx, z: p.z - dz }, ORIGINE, -angle);
      const decaler = <T extends WallSeg>(w: T): T =>
        dx === 0 && dz === 0 && angle === 0 ? w : { ...w, a: placer(w.a), b: placer(w.b) };
      // Le coffre de volet, que RoomPlan lisse, relu dans le maillage LiDAR.
      // Les façades de placard, reconnues dans le repère du passage.
      const placardsPassage = segmentsDuReleve(r, surfaces, entrants);
      const relivres = tracerLesRetours(placardsPassage.segments, r.retours, piecesDesMurs).map(decaler);
      /*
        CE QUI A ÉTÉ RETIRÉ NE REVIENT PAS — revue « Thomas » : la pièce du
        voisin, retirée, revenait à chaque passage. Ce que le passage relivre
        dans son contour s'écarte, sauf le mur qu'une pièce gardée borde
        aussi.

        SAUF CE QU'ON EST ALLÉ REFAIRE — tour 3, testeur scan : une chambre
        ratée, retirée puis rescannée au même endroit, était jetée avec son lit
        et sa fenêtre. Le chemin de la caméra y est repassé depuis : elle revient.
      */
      const refaites = st.piecesEcartees.filter(
        (p) => p.cle === st.cleDuReleve && p.niveau === n && pieceRescannee(p, r.trajet, repere, pointInPolygon),
      );
      const refait = (p: Pt) => refaites.some((e) => pointInPolygon(p, e.contour));
      const ecartees = st.piecesEcartees
        .filter((p) => p.cle === st.cleDuReleve && p.niveau === n && !refaites.includes(p))
        .map((p) => p.contour);
      const gardees =
        ecartees.length > 0
          ? roomParts(jeuDuNiveau(st, n).walls, jeuDuNiveau(st, n).rooms)
              .map((p) => p.surface?.pts ?? [])
              .filter((c) => c.length >= 3)
          : [];
      const pres = (p: Pt, c: Pt[]) =>
        pointInPolygon(p, c) || c.some((q, i) => pointOnSeg(p, q, c[(i + 1) % c.length]).dist <= 0.15);
      const ecarte = (p: Pt) => ecartees.some((c) => pres(p, c)) && !gardees.some((c) => pres(p, c));
      const milieuDe = (w: WallSeg) => ({ x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 });
      const segments = ecartees.length > 0 ? relivres.filter((w) => !ecarte(milieuDe(w))) : relivres;
      const meublesDuPassage = entrants.filter(
        (o) =>
          !placardsPassage.meublesDuPlacard.has(o.id) &&
          !(ecartees.length > 0 && ecarte(placer({ x: o.transform[12], z: o.transform[14] }))),
      );
      /*
        LA CLOISON MITOYENNE EST VUE DEUX FOIS — une fois depuis chaque
        pièce. Sans les réunir, chaque arête doublée fausse le parcours des
        faces, et le logement ressort en une seule pièce, ou en aucune.
      */
      // Puis la logique de construction : d'équerre, sur des niveaux communs.
      const soude = releveSoude(segments.filter((x) => x.type === 'wall'), segments.filter((x) => x.type !== 'wall'));
      const logique = { ...soude, walls: coins(soude.walls) };
      if (logique.walls.length === 0) {
        // Rien d'exploitable : on rend le plan tel qu'il était.
        set({
          processing: false,
          scanning: false,
          screen: 'result',
        });
        dire('aCote', 'vide');
        return;
      }
      const venus = logique.walls;
      // Ce qui attend à côté y reste : ni refait, ni perdu.
      const { ici: jeu, attente, placee } = sansLAttente(jeuDuNiveau(st, n), marques);
      /*
        CES PASSAGES SONT-ILS CEUX DU PLAN ? — revues « Agathe » et « Inès ».

        L'iPhone ne garde ses passages qu'en mémoire : après un redémarrage,
        il n'en a plus aucun, et le relevé ne rend que la pièce du jour ;
        après un autre chantier, ce sont les siens. Le résultat REMPLAÇAIT
        quand même le plan : trois pièces disparues, les prises entassées
        sur les murs de la seule pièce neuve, et l'enregistrement automatique
        partait une seconde et demie plus tard.

        Un passage seul, ou un relevé qui ne retrouve pas les murs déjà là,
        ne remplace rien : la pièce s'ajoute à côté.
      */
      if ((r.passages ?? 2) < 2 || partRecouverte(jeu.walls, venus) < 0.5) {
        // Ceux d'avant sont déjà au plan : seul le dernier scan s'ajoute.
        empilerUnReleve(dernierScan(r, meublesConnus(su)), n, true);
        dire('aCote', (r.passages ?? 2) < 2 ? 'seule' : 'autrePlan');
        // Sur le disque tout de suite : voir `finalizeEtage`.
        get().ecrireBrouillon();
        return;
      }
      /*
        CE QUI A ÉTÉ TRACÉ OU POSÉ À LA MAIN RESTE. Le relevé remplace ce
        qu'il a vu — ses murs, ses baies, ses meubles, qui portent les
        identifiants de RoomPlan — pas la cloison qu'on a dessinée, la
        porte qu'il avait manquée, le canapé qu'on a posé.
      */
      const idsVenus = new Set(venus.map((w) => w.id));
      const tracesALaMain = jeu.walls.filter(
        (w) => !duReleve(w.id) && !idsVenus.has(w.id) && !estRecouvert(w, venus),
      );
      const auNiveau = <T extends WallSeg>(w: T): T =>
        n === NIVEAU_RDC || w.niveau === n ? w : { ...w, niveau: n };
      /*
        CE QU'ON A RÉGLÉ RESTE RÉGLÉ (voir `geometry/retouches`) : la hauteur,
        l'épaisseur, la nature des murs ici ; les baies, les meubles et la
        décoration des pièces plus bas.
      */
      const rendu = cale?.rendu;
      // La même pièce rescannée après une cote tapée : la cote tient, et rien ne se pose en double.
      if (rendu && mursDeplaces(rendu, jeu.walls, repere) && garderMesCotes(livre, dernierScan(r, meublesConnus(su)), rendu, repere, n, jeu)) {
        dire('reunie', 'corrige');
        get().ecrireBrouillon();
        return;
      }
      const bruts = sansBruts();
      const walls = devinerLesNatures(
        mursRetouches(
          rendu,
          jeu.walls,
          (tracesALaMain.length > 0
            ? sansEclats(mergeColinear(splitAtJunctions(weldCorners([...venus, ...tracesALaMain]))), []).walls
            : venus
          ).map(auNiveau),
          repere,
          bruts,
        ),
      );
      // La baie vitrée que RoomPlan a prise pour une porte (voir `baiesVitrees`),
      // et la porte collée à l'angle, dégagée du mur d'angle (voir
      // `baiesHorsDesAngles`).
      const { baies: baiesVenues, retouchees: baiesReglees } = baiesRetouchees(
        rendu,
        jeu.openings,
        baiesHorsDesAngles(baiesVitrees(coulissantesDoubles(marquerLesPortes(portesVuesOuvertes(logique.openings, walls), r), walls, meublesEn(entrants, placer)), walls, undefined, peserLaBaie(meublesEn(entrants, placer))), walls),
        walls,
        repere,
        refait,
        bruts,
      );
      const milieu = (o: WallSeg) => ({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 });
      const baiesALaMain = jeu.openings.filter(
        (o) =>
          !duReleve(o.id) &&
          !baiesVenues.some((v) => {
            const p = milieu(v);
            const q = milieu(o);
            return Math.hypot(p.x - q.x, p.z - q.z) < 0.4;
          }),
      );
      let openings = [...baiesVenues, ...baiesALaMain].map(auNiveau);

      const detected = detectRooms(walls, undefined, openings);
      /*
        CE QU'ON A CORRIGÉ À LA MAIN VAUT PLUS QU'UNE PIÈCE BIEN POSÉE. Le
        passage relivre ses murs : le muret retiré revenait, le mur recalé au
        mètre aussi, et la pièce dessinée là où l'on vient de scanner s'y
        perdait. Dans le doute, la pièce se pose à côté, et rien ne bouge.
      */
      if ((livre.lots?.length ?? 0) > 1) {
        // La pièce d'à côté, posée à la main contre le plan : rien ne se refait, la neuve vient contre ce qui est là.
        if (placee) {
          const contre = !!rendu && poserContreLeMurCorrige(r, n, rendu, repere);
          if (!contre) poserACote(livre, dernierScan(r, meublesConnus(su)), n);
          ecarterLAttente(n, marques);
          dire(contre ? 'contreLeMur' : 'aCote', 'placee');
          get().ecrireBrouillon();
          return;
        }
        const avant = roomParts(jeu.walls, jeu.rooms).flatMap((p) => (p.surface?.exact ? [p] : []));
        const aLaMain = (p: RoomPart) => p.walls.filter((w) => duReleve(w.id)).length < p.walls.length / 2;
        const apres = contoursDe({ walls, openings });
        const tour = (l: RoomPart[]) => l.map((p) => p.surface!.pts);
        const corrige = mursDeplaces(rendu, jeu.walls, repere);
        const retire = mursRetires(rendu, jeu.walls, repere, duReleve, (p) => refait(p) || ecartees.some((c) => pres(p, c)));
        if (corrige && !retire && rendu && poserContreLeMurCorrige(r, n, rendu, repere)) {
          ecarterLAttente(n, marques);
          dire('contreLeMur', 'corrige');
          get().ecrireBrouillon();
          return;
        }
        if (
          corrige || retire ||
          perdues(tour(avant.filter((p) => !aLaMain(p))), apres) > 0 ||
          perdues(tour(avant.filter(aLaMain)), apres, false) > 0
        ) {
          poserACote(livre, dernierScan(r, meublesConnus(su)), n);
          dire('aCote', corrige ? 'corrige' : retire ? 'retire' : 'pieceDuPlan');
          get().ecrireBrouillon();
          return;
        }
      }
      pushHistory('completerReleve');
      const shapes =
        detected.length > 0
          ? detected
          : [{ outline: [], wallIds: walls.map((w) => w.id), area: 0 }];
      const contours = shapes.map((x) => x.outline);
      const idPiece = (i: number) => (n === NIVEAU_RDC ? `room-${i + 1}` : `room-${n}-${i + 1}`);

      /*
        CE QUI S'ACCROCHE À UN MUR SE REPOSE SUR LE NOUVEAU JEU.

        Les murs du second passage portent d'autres identifiants, et la
        fusion a pu les redécouper : sans reprojection, chaque prise posée
        se retrouverait sur un mur qui n'existe plus — disparue de l'écran,
        des comptages et du métré.
      */
      const fixtures = reprojectFixtures(jeu.walls, walls, jeu.fixtures);
      const photos = reprojectAnchors(jeu.walls, walls, jeu.photos);

      const floor = r.floor ?? r.rooms?.[0]?.floor ?? null;
      // Les sièges regardent la pièce, pas le mur : voir `orienterLesSieges`.
      const meublesVenus: ObjectData[] = meublesEnPlace(alignerLesMeubles(calerLesMeubles(orienterLesSieges(
        separerLeMobilier(
          // La cuisine en modules d'abord : séparé de son meuble, le lave-linge partait dans le mur.
          rangerLeReleve(
            // Le canapé d'angle d'abord : séparé, sa méridienne serait repoussée.
            reunirLesCanapesDAngle(sansMeublesEnDouble(meublesDuPassage)).map((o) => {
              const t = [...o.transform];
              if (angle) {
                const cs = Math.cos(angle);
                const sn = Math.sin(angle);
                for (const k of [0, 4, 8]) {
                  const x = t[k];
                  const z = t[k + 2];
                  t[k] = x * cs - z * sn;
                  t[k + 2] = x * sn + z * cs;
                }
              }
              const p = placer({ x: t[12], z: t[14] });
              t[12] = p.x;
              t[14] = p.z;
              return {
                ...o,
                transform: t,
                roomId: idPiece(roomIndexAt({ x: t[12], z: t[14] }, contours)),
              };
            }),
            walls,
          ),
        ),
        walls,
      ), walls), walls), walls);
      // Le meuble retiré ne revient pas ; le déplacé, le teinté reste où il est.
      const tries = meublesRetouches(rendu, jeu.objects, meublesVenus, repere, refait, bruts);
      const meublesALaMain = [...tries.gardes, ...jeu.objects.filter((o) => !duReleve(o.id))].map((o) => ({
        ...o,
        roomId: idPiece(roomIndexAt({ x: o.transform[12], z: o.transform[14] }, contours)),
      }));
      const objects = [...tries.venus, ...meublesALaMain];
      // Ce que RoomPlan dit de chaque pièce d'abord, le mobilier ensuite.
      const categoriesDe = (i: number) =>
        objects.filter((o) => o.roomId === idPiece(i) && voteDansLaPiece(o, shapes[i].outline)).map((o) => o.category);
      const kinds = shapes.map((sh, i) =>
        deduireLaPiece(
          (r.sections ?? [])
            .filter((x) => sh.outline.length >= 3 && pointInPolygon(placer({ x: x.x, z: x.z }), sh.outline))
            .map((x) => x.label),
          categoriesDe(i),
        ),
      );
      openings = lesPortesDeGarage(openings, nommerLesGarages(kinds, contours, categoriesDe, openings, walls));
      // La niche fermée par une façade de placard, comme au premier scan.
      const niches = nommerLesPlacards(nameRooms(kinds, shapes.map((s) => s.outline)), kinds, shapes, walls, openings);
      const devines = nommerLeDressing(niches, kinds, shapes, categoriesDe, walls, openings);
      const auto = n === NIVEAU_RDC ? nommerLEntree(devines, kinds, shapes, categoriesDe, walls, openings) : devines;
      // Les noms donnés à la main survivent au second passage : on rattache
      // chaque pièce neuve à l'ancienne dont le cartouche tombe dedans.
      const anciennes = roomParts(jeu.walls, jeu.rooms);
      // Les caissons sous plafond de ce passage ; un caisson déjà au plan ne
      // se pose pas deux fois (voir `caissonsDuScan`).
      const caissons = caissonsDuScan(
        r,
        shapes.map((sh, i) => ({ roomId: idPiece(i), outline: sh.outline, murs: walls.filter((w) => sh.wallIds.includes(w.id)) })),
        versLeBrut,
        solDe(walls),
        marqueNeuve(),
        objects,
        coffresEcartes(rendu, jeu.objects, repere, refait),
      );
      /** L'ancien numéro de chaque pièce, et le sien aujourd'hui. */
      const numeros = new Map<string, string>();
      const kept: RoomEntry[] = shapes.map((sh, i) => {
        const avant = anciennes.find((pa) =>
          pointInPolygon(pa.labelAt, sh.outline),
        );
        const garde = avant
          ? jeu.rooms.find((x) => x.id === avant.roomId)
          : undefined;
        // Le plafond relevé par ce passage (dans le repère de l'iPhone), ou
        // celui du passage d'avant.
        const brut = sh.outline.map(versLeBrut);
        const sesMurs = walls
          .filter((w) => sh.wallIds.includes(w.id))
          .map((w) => ({ a: versLeBrut(w.a), b: versLeBrut(w.b), height: w.height }));
        const releve = releveDeLaPiece(r, brut, sh.area, sesMurs, caissons.emprises.get(idPiece(i))) ?? garde?.releve;
        if (garde) numeros.set(garde.id, numeros.get(garde.id) ?? idPiece(i));
        // Sa décoration et sa hauteur la suivent, comme dans `redetectRooms`.
        const accents = garde?.accents ? accentsRepris(garde.accents, sh.wallIds, jeu.walls, walls) : undefined;
        return {
          id: idPiece(i),
          name: garde?.name || auto[i],
          wallIds: sh.wallIds,
          kind: kinds[i] ?? undefined,
          floor: solDeLaPiece(floor, brut) ?? garde?.floor ?? null,
          ...(n === NIVEAU_RDC ? {} : { niveau: n }),
          ...(releve ? { releve } : {}),
          ...(garde?.declaree ? { declaree: true } : {}),
          ...(garde?.peinture ? { peinture: garde.peinture } : {}),
          ...(garde?.hauteur ? { hauteur: garde.hauteur } : {}),
          ...(garde?.plafondChoisi ? { plafondChoisi: garde.plafondChoisi } : {}),
          ...(garde?.sol ? { sol: garde.sol } : {}),
          ...(garde?.solTeinte ? { solTeinte: garde.solTeinte } : {}),
          ...(garde?.ambiance ? { ambiance: garde.ambiance } : {}),
          ...(accents ? { accents } : {}),
        };
      });
      /*
        LA PORTE POSÉE À LA MAIN GARDE SA PIÈCE — tour 3 : les pièces se
        renumérotent à chaque passage, et son battant s'ouvrait chez le voisin.
      */
      const piecesNeuves = roomParts(walls, kept);
      openings = openings.map((o) => {
        const main = duReleve(o.id) ? undefined : jeu.openings.find((x) => x.id === o.id);
        const avant = main ?? baiesReglees.get(o.id);
        if (!avant) return o;
        const sienne = main?.roomId ? numeros.get(main.roomId) : undefined;
        return memeBattant(sienne ? { ...o, roomId: sienne } : o, avant, anciennes, piecesNeuves);
      });
      // Un nom gardé et un nom deviné peuvent se croiser : voir `sansNomEnDouble`. Celle qui attend à côté garde le sien.
      sansNomEnDouble([...attente.rooms.map((x) => ({ ...x })), ...kept]);
      /*
        LE PLAFOND SUIT SA PIÈCE, par la position de son ancrage : les
        identifiants de pièce sont refaits à neuf.
      */
      const ceiling = jeu.ceiling.map((cl) => ({
        ...cl,
        roomId: idPiece(roomIndexAt(cl.at, contours)),
      }));

      // Le blanc remis d'aplomb, une fois pour toutes : voir
      // `blancsDAplomb`. Tout ce qui lit ces champs — 3D, plan, dossier,
      // export — voit désormais la même chose.
      const aplomb = blancsDAplomb(walls, [...deciderLesMeubles(objects, walls, kept), ...caissons.objets]);
      set({
        ...nomQuiSuit(remplacer(st.rooms, jeu.rooms, kept)),
        modelPath: r.modelPath ?? st.modelPath,
        rooms: remplacer(st.rooms, jeu.rooms, kept),
        walls: remplacer(st.walls, jeu.walls, aplomb.walls),
        objects: remplacer(st.objects, jeu.objects, aplomb.objects),
        openings: remplacer(st.openings, jeu.openings, openings),
        fixtures: remplacer(st.fixtures, jeu.fixtures, fixtures),
        // Les photos de mur du scan sont refaites : la fusion a pu recoudre
        // les murs, et le natif les a gardées toutes, passage après passage.
        photos: remplacer(st.photos, jeu.photos, [
          ...photos.filter((ph) => !ph.auto),
          ...photosDesMurs(r.photosMurs ?? [], surfaces, walls, { decalage: { dx, dz, angle } }),
        ]),
        ceiling: remplacer(st.ceiling, jeu.ceiling, ceiling),
        // Un étage qu'on a tourné n'est plus dans le repère de son relevé : la
        // boussole de ce passage dit le nord de l'iPhone, pas celui du plan.
        north: typeof r.north === 'number' && !angle ? r.north : st.north,
        ...(refaites.length > 0 ? { piecesEcartees: st.piecesEcartees.filter((p) => !refaites.includes(p)) } : {}),
        processing: false,
        scanning: false,
        screen: 'result',
        dirty: true,
      });
      noterLeRendu(r, bruts, livre);
      ecarterLAttente(n, marques);
      dire('reunie');
      // Une longueur ne se reporte pas : la pièce neuve s'est calée sur les murs mesurés. On le dit.
      if (mursDeplaces(rendu, jeu.walls, repere)) {
        astuce('Ce scan a remesuré les murs que vous aviez corrigés. Vérifiez-les.', { icone: 'cotes' });
      }
      // Sur le disque tout de suite : voir `finalizeEtage`.
      get().ecrireBrouillon();
    },

    /*
      LE TABLEAU EXISTANT — il naît du premier départ noté.

      Pas de structure vide posée d'avance : sa seule présence commande la
      feuille « installation existante » du dossier, et un chantier neuf
      n'a rien à en dire. Elle apparaît quand on ouvre un tableau, pas
      quand on ouvre l'application.
    */

    ajouterDepart: (d, coffret) => {
      const id = numeroNeuf('dep');
      const ex = get().existant;
      // Chaque retouche du tableau est un point de reprise : l'instantané
      // porte le tableau (voir `Snapshot.existant`).
      pushHistory('ajouterDepart');
      set({
        existant: rangerLeTableau({
          ...(ex ?? { departs: [] }),
          ...coffret,
          departs: [...(ex?.departs ?? []), { ...d, id }],
        }),
        dirty: true,
      });
      return id;
    },

    modifierDepart: (id, champs) => {
      const ex = get().existant;
      if (!ex?.departs.some((d) => d.id === id)) return;
      // Les retouches d'un même organe, de suite, ne font qu'un « Annuler ».
      pushHistory(`depart:${id}`);
      set({
        existant: rangerLeTableau({
          ...ex,
          departs: ex.departs.map((d) =>
            d.id === id ? { ...d, ...champs, id } : d,
          ),
        }),
        dirty: true,
      });
    },

    retirerDepart: (id) => {
      const ex = get().existant;
      if (!ex?.departs.some((d) => d.id === id)) return;
      pushHistory('retirerDepart');
      set({
        existant: rangerLeTableau({ ...ex, departs: ex.departs.filter((d) => d.id !== id) }),
        dirty: true,
      });
    },

    deplacerDepart: (id, vers, coffret) => {
      const avant = get().existant;
      if (!avant) return;
      const ex = { ...avant, ...coffret };
      const ici = ex.departs.find((d) => d.id === id);
      if (!ici) return;
      let departs = ex.departs;
      if (typeof vers.rangee === 'number' && vers.rangee !== ici.rangee) {
        // Une autre rangée : il s'y clipse à la suite, s'il y a la place.
        const autres = departs.filter((d) => d.id !== id);
        departs = [...autres, { ...ici, rangee: vers.rangee }];
        if (implanter({ ...ex, departs }).horsRail.some((d) => d.id === id)) return;
      } else if (vers.pas) {
        // Dans sa rangée : il échange sa place avec son voisin.
        const memes = departs.filter((d) => d.rangee === ici.rangee);
        const k = memes.findIndex((d) => d.id === id);
        const voisin = memes[k + vers.pas];
        if (!voisin) return;
        const i = departs.indexOf(ici);
        const j = departs.indexOf(voisin);
        departs = [...departs];
        departs[i] = voisin;
        departs[j] = ici;
      } else return;
      pushHistory(`deplacerDepart:${id}`);
      set({ existant: rangerLeTableau({ ...ex, departs }), dirty: true });
    },

    elargirLeTableau: (parRangee) => {
      const ex = get().existant ?? { departs: [] };
      const la = enRangeesDe(ex, parRangee);
      if (!la) return null;
      pushHistory('decrireTableau:');
      set({ existant: rangerLeTableau(la.tableau), dirty: true });
      return la.passes;
    },

    decrireTableau: (t) => {
      const ex = get().existant;
      pushHistory('decrireTableau:');
      set({
        existant: rangerLeTableau({ ...(ex ?? { departs: [] }), ...t }),
        dirty: true,
      });
    },

    retenirLesReperes: () => {
      const reperes = reperesDuPlan(get(), get().reperes, false);
      if (reperes !== get().reperes) set({ reperes });
    },

    ecrireLesReperes: () => {
      const reperes = reperesDuPlan(get(), get().reperes, true);
      if (reperes !== get().reperes) set({ reperes });
    },

    constituerLeTableau: (t) => {
      // La garde AVANT le point de reprise : voir `annulerunefois`.
      if (get().existant) return;
      pushHistory('constituerLeTableau');
      set({
        existant: {
          ...rangerLeTableau({
            ...t,
            departs: t.departs.map((d) => ({
              ...d,
              id: numeroNeuf('dep'),
            })),
          }),
          // Déduit du plan : la feuille le dit (voir `TableauExistant.projete`).
          projete: true,
        },
        dirty: true,
      });
    },

    confirmerLeReleve: () => {
      const ex = get().existant;
      if (!ex?.projete) return;
      pushHistory('confirmerLeReleve');
      const releve = { ...ex };
      delete releve.projete;
      set({ existant: releve, dirty: true });
    },

    retirerLaRangee: (k) => {
      const ex = get().existant;
      if (!ex) return;
      const apres = sansLaRangee(ex, k);
      // La garde AVANT le point de reprise : voir `annulerunefois`.
      if (apres === ex) return;
      pushHistory('retirerLaRangee');
      set({ existant: rangerLeTableau(apres), dirty: true });
    },

    viderLeTableau: () => {
      const ex = get().existant;
      if (!ex || ex.departs.length === 0) return;
      pushHistory('viderLeTableau');
      set({
        existant: { departs: [], ...(ex.rangees ? { rangees: ex.rangees } : {}), ...(ex.parRangee ? { parRangee: ex.parRangee } : {}) },
        dirty: true,
      });
    },

    niveauCourant: NIVEAU_RDC,
    etageEnCours: null,
    allerAuNiveau: (n) => set({ niveauCourant: n }),
    scannerUnEtage: (n) => set({ etageEnCours: n, complementEnCours: false }),

    recalerNiveau: sansTraceSiRien<Parameters<ScanState['recalerNiveau']>>((n, dx, dz) => {
      const st = get();
      if (dx === 0 && dz === 0) return;
      pushHistory(`recalerNiveau:${n}`);
      /*
        LES PASSAGES DE L'IPHONE SUIVENT LEUR ÉTAGE — revue « Nadia » : un
        étage interrompu, recalé, puis complété, voyait sa pièce de plus
        tomber à l'ancienne place : « L'iPhone n'avait plus les passages ».
      */
      const pn = st.passagesNatifs;
      if (pn && pn.niveau === n) set({ passagesNatifs: { ...pn, dx: pn.dx + dx, dz: pn.dz + dz } });
      const bouge = (p: Pt) => ({ x: p.x + dx, z: p.z + dz });
      const auNiveau = (w: WallSeg) => niveauDe(w) === n;
      const idsDuNiveau = new Set(
        st.walls.filter(auNiveau).map((w) => w.id),
      );
      set({
        walls: deplacerNiveau(st.walls, n, dx, dz),
        openings: deplacerNiveau(st.openings, n, dx, dz),
        // Le mobilier suit sa pièce, et le plafond son ancrage : tout ce qui
        // vit à cet étage voyage avec lui, sinon on recalerait les murs en
        // laissant les meubles vingt mètres plus loin.
        objects: st.objects.map((o) => {
          // Hors de toute pièce, il est au rez-de-chaussée, comme dans le filtre
          // (`filtrerAuNiveau`) : l'étage bougé, il restait seul sur place.
          if (niveauDe(st.rooms.find((r) => r.id === o.roomId)) !== n) return o;
          const t = [...o.transform];
          t[12] += dx;
          t[14] += dz;
          return { ...o, transform: t };
        }),
        ceiling: st.ceiling.map((cl) =>
          niveauDe(st.rooms.find((r) => r.id === cl.roomId)) === n ? avecSaTrace(cl, bouge) : cl,
        ),
        /*
          LES NOTES SUIVENT LEUR ÉTAGE. Elles portent leur niveau en propre
          (voir `filtrerAuNiveau`), et le recalage les oubliait : on posait
          l'étage sur le filigrane, et « arrivée gaz » restait dans le vide,
          à la place qu'avait la cuisine avant le recalage.
        */
        notes: st.notes.map((x) => (niveauDe(x) === n ? { ...x, at: bouge(x.at) } : x)),
        mesures: st.mesures.map((x) => (niveauDe(x) === n ? { ...x, a: bouge(x.a), b: bouge(x.b) } : x)),
        dirty: true,
      });
      // L'appareillage et les photos tiennent à un mur par une cote le long
      // de ce mur : le mur bouge, elles bougent avec lui sans rien à faire.
      void idsDuNiveau;
    }),

    tournerNiveau: (n, angle) => {
      if (!sontFinis(angle) || angle === 0) return;
      const st = get();
      const c = centreDuNiveau(st.walls, n);
      if (!c) return;
      pushHistory(`recalerNiveau:${n}`);
      const cs = Math.cos(angle);
      const sn = Math.sin(angle);
      const tourne = (p: Pt) => pivoterPoint(p, c, angle);
      // Les passages de l'iPhone tournent avec leur étage (voir `recalerNiveau`).
      const pn = st.passagesNatifs;
      if (pn && pn.niveau === n) {
        const d = tourne({ x: pn.dx, z: pn.dz });
        set({ passagesNatifs: { ...pn, dx: d.x, dz: d.z, angle: (pn.angle ?? 0) + angle } });
      }
      // Hors de toute pièce, au rez-de-chaussée (voir `recalerNiveau`).
      const dansLeNiveau = (roomId?: string) => niveauDe(st.rooms.find((r) => r.id === roomId)) === n;
      set({
        walls: pivoterNiveau(st.walls, n, c, angle),
        openings: pivoterNiveau(st.openings, n, c, angle),
        objects: st.objects.map((o) => {
          if (!dansLeNiveau(o.roomId)) return o;
          const t = [...o.transform];
          // Les trois axes du meuble tournent avec lui, puis sa place.
          for (const k of [0, 4, 8]) {
            const x = t[k];
            const z = t[k + 2];
            t[k] = x * cs - z * sn;
            t[k + 2] = x * sn + z * cs;
          }
          const p = tourne({ x: t[12], z: t[14] });
          t[12] = p.x;
          t[14] = p.z;
          return { ...o, transform: t };
        }),
        ceiling: st.ceiling.map((cl) =>
          dansLeNiveau(cl.roomId) ? avecSaTrace(cl, tourne) : cl,
        ),
        notes: st.notes.map((x) => (niveauDe(x) === n ? { ...x, at: tourne(x.at) } : x)),
        mesures: st.mesures.map((x) => (niveauDe(x) === n ? { ...x, a: tourne(x.a), b: tourne(x.b) } : x)),
        dirty: true,
      });
    },

    /*
      RETIRER UN ÉTAGE — relevé du patron : « rien ne peut se séparer ».

      Le menu savait en ajouter et les recaler, jamais en retirer. Or c'est
      le relevé qu'on rate le plus souvent : on monte un escalier, on scanne
      trois murs de travers, et le dossier entier est bon à refaire.

      Ce qui part avec lui n'est pas une liste écrite à la main : c'est ce
      que le FILTRE désigne — le même que celui du plan, de la 3D et du
      dossier. Un étage, c'est exactement ce qu'on voit quand on le regarde ;
      le retirer, c'est retirer cela.

      Le DERNIER niveau ne se retire pas. Un dossier sans un seul mur n'est
      pas un dossier, c'est un plan vierge, et cela se demande autrement.
    */
    retirerNiveau: (n) => {
      const st = get();
      const restants = niveauxPresents(st.walls, st.rooms).filter((x) => x !== n);
      if (restants.length === 0) return;
      const aGarder = <T extends { niveau?: number }>(xs: T[]) =>
        xs.filter((x) => niveauDe(x) !== n);
      /*
        CE QUI TIENT À UN SUPPORT SUIT L'ÉTAGE DE CE SUPPORT — et l'orphelin
        est au rez-de-chaussée, comme dans le filtre (`filtrerAuNiveau`).
        Relevé « bug-données » : retirer l'étage emportait aussi les meubles
        SANS pièce, qu'on voyait pourtant en bas ; ils ne partent plus qu'avec
        le rez-de-chaussée, là où on les montre.
      */
      const niveauDuMur = new Map(st.walls.map((w) => [w.id, niveauDe(w)]));
      const niveauDeLaPiece = new Map(st.rooms.map((r) => [r.id, niveauDe(r)]));
      const ailleurs = (table: Map<string, number>, cle: string | undefined) =>
        (table.get(cle ?? '') ?? NIVEAU_RDC) !== n;
      pushHistory(`retirerNiveau:${n}`);
      set({
        walls: aGarder(st.walls),
        rooms: aGarder(st.rooms),
        openings: aGarder(st.openings),
        notes: aGarder(st.notes),
        mesures: aGarder(st.mesures),
        // Ce qui tient à un mur s'en va avec lui ; ce qui tient à une pièce
        // aussi. Aucun orphelin : un appareil sans mur ne se dessine nulle
        // part et fausse le métré en silence.
        // Et les liens vers un interrupteur parti s'effacent avec lui
        // (enquête : un va-et-vient d'escalier gardait l'étage retiré).
        ...sansLiensMorts(
          st.fixtures.filter((f) => ailleurs(niveauDuMur, f.wallId)),
          st.ceiling.filter((cl) => ailleurs(niveauDeLaPiece, cl.roomId)),
        ),
        photos: st.photos.filter((ph) => ailleurs(niveauDuMur, ph.wallId)),
        objects: st.objects.filter((o) => ailleurs(niveauDeLaPiece, o.roomId)),
        // On ne reste pas sur un étage qui n'existe plus : on redescend au
        // plus proche de ce qui reste, en dessous de préférence.
        niveauCourant:
          st.niveauCourant === n
            ? restants.reduce((meilleur, x) =>
                Math.abs(x - n) < Math.abs(meilleur - n) ||
                (Math.abs(x - n) === Math.abs(meilleur - n) && x < meilleur)
                  ? x
                  : meilleur,
              )
            : st.niveauCourant,
        dirty: true,
      });
    },

    /*
      L'ÉTAGE S'EMPILE, IL NE REMPLACE RIEN.

      « Compléter le relevé » repasse un scan et FUSIONNE avec l'existant :
      ce sont les mêmes murs, vus une seconde fois. Un étage, c'est le
      contraire — d'autres murs, d'autres pièces, et rien à fusionner. On
      ajoute donc, en estampillant le niveau, sans toucher à ce qui est en
      bas.

      Deux précautions qui viennent du terrain :

      — les identifiants de pièce portent le niveau (`room-1-3`). Détectés
        séparément, les deux étages produisaient chacun un « room-1 » : le
        meuble du salon se rattachait à la chambre du dessus, et le métré
        comptait deux fois la même pièce.

      — l'étage est PRÉ-CALÉ sur celui du dessous. ARKit repart de l'endroit
        où l'on a appuyé sur « Scanner » : après l'escalier, le relevé du
        haut tombe à vingt mètres de celui du bas. On aligne les emprises
        pour partir d'un empilement plausible ; le recalage fin se fait
        ensuite à la main, sur le filigrane.
    */
    finalizeEtage: (r, n) => {
      const avant = get();
      empilerUnReleve(r, n, false);
      // Rien d'exploitable dans ce relevé : le plan n'a pas bougé.
      if (get().walls === avant.walls) return;
      /*
        SUR LE DISQUE TOUT DE SUITE — testeur « robustesse » : on attendait la
        minuterie, jusqu'à trente secondes. Un plantage dans l'intervalle, et
        l'étage était à rescanner. Écrit avant le redressement aussi : de
        travers, il vaut mieux que perdu.
      */
      get().ecrireBrouillon();
      /*
        ET D'ÉQUERRE AVEC CELUI DU DESSOUS. Le repère d'ARKit part de là où
        l'iPhone regardait au premier instant : l'étage se posait au bon
        endroit, tourné de n'importe quel angle, et il fallait le redresser
        à la main sur le filigrane.

        Les murs donnent l'angle juste, mais au quart de tour près : un
        rectangle se ressemble de quatre côtés. La boussole, fausse de dix
        ou quinze degrés dans une maison, ne sait dire que ce quart de tour,
        et c'est tout ce qu'on lui demande. Sans elle, le plus petit angle
        qui met d'équerre.
      */
      const dessous = avant.walls.filter((w) => niveauDe(w) === n - 1);
      const reference = dessous.length > 0 ? dessous : avant.walls;
      const etage = get().walls.filter((w) => niveauDe(w) === n);
      // Un ou deux murs ne font pas une trame.
      if (reference.length < 3 || etage.length < 3) return;
      const cap =
        typeof r.north === 'number' && avant.north !== null ? ((r.north - avant.north) * Math.PI) / 180 : 0;
      const angle = angleDEquerre(planFrameAngle(reference), planFrameAngle(etage), cap);
      if (angle === 0) return;
      /*
        UN SEUL « ANNULER » RETIRE L'ÉTAGE. Tourner et recentrer sont la fin
        du même geste : avec leur propre point de reprise, « Annuler »
        remettait d'abord l'étage de travers.
      */
      suiteDuGeste = true;
      try {
        get().tournerNiveau(n, angle);
        // Le pré-calage alignait les emprises de l'étage de travers ; celle
        // d'un plan en L n'a plus le même centre une fois d'équerre.
        const vise = centreDuNiveau(reference.map((w) => ({ ...w, niveau: n })), n);
        const venu = centreDuNiveau(get().walls, n);
        if (vise && venu) get().recalerNiveau(n, vise.x - venu.x, vise.z - venu.z);
      } finally {
        suiteDuGeste = false;
      }
      get().ecrireBrouillon();
    },

    planDuReleve: (r) => {
      // Le scan est d'un seul tenant : une liste de surfaces, une liste de
      // meubles. Les pièces, on les trouve nous-mêmes.
      const surfaces = r.rooms?.length
        ? r.rooms.flatMap((x) => x.surfaces ?? [])
        : r.surfaces ?? [];
      const incomingObjects = r.rooms?.length
        ? r.rooms.flatMap((x) => x.objects ?? [])
        : r.objects ?? [];
      const floor = r.floor ?? r.rooms?.[0]?.floor ?? null;

      // Le coffre de volet, que RoomPlan lisse, relu dans le maillage LiDAR ;
      // et l'encadrement réel de chaque baie (voir `geometry/logique`).
      // Les façades de placard, que RoomPlan range parmi les portes : voir
      // `facadesDePlacard`.
      const placards = segmentsDuReleve(r, surfaces, incomingObjects);
      // Les retours lus dans la profondeur, avant tout le reste ; aucun tant que `RETOURS_LUS` est éteint.
      const segments = tracerLesRetours(placards.segments, r.retours, piecesDesMurs);
      // Souder les coins, COUPER les murs là où une cloison vient buter
      // (sans ça aucun cycle ne passe par elle et tout l'appartement ressort
      // en une seule pièce), recoller les morceaux alignés, PUIS chercher les
      // pièces : le graphe doit être propre avant d'y chercher des faces.
      /*
        LA CLOISON VUE DES DEUX CÔTÉS, AUSSI DANS UN SCAN D'UN SEUL TENANT —
        appartements témoins : RoomPlan rend parfois les deux faces d'une
        cloison, à son épaisseur l'une de l'autre. Seules la fusion et
        l'étage les réunissaient ; ici, les deux pièces ressortaient en une
        seule, ouverte, « deux murs se superposent ».
      */
      /*
        LA LOGIQUE DE CONSTRUCTION — relevé du patron : « même si le scan
        repère quelques centimètres de différence, il doit les réaligner ».
        Les murs d'équerre et à la même hauteur, les baies sur leurs niveaux
        communs (voir `geometry/logique`).
      */
      const logique = releveSoude(segments.filter((s) => s.type === 'wall'), segments.filter((s) => s.type !== 'wall'));
      // Le refend relevé d'un seul côté : le chemin de la caméra dit lequel
      // (voir `marquerLesFacesVues`, D7).
      // Et la nature de chaque mur, devinée — épaisseur mesurée, façade —, à
      // corriger d'un appui (voir `devinerNature`).
      const walls = devinerLesNatures(marquerLesFacesVues(logique.walls, trajetDe(r)));
      // La baie vitrée que RoomPlan a prise pour une porte (voir `baiesVitrees`),
      // et la porte collée à l'angle, dégagée du mur d'angle (voir
      // `baiesHorsDesAngles`).
      let openings = baiesHorsDesAngles(baiesVitrees(coulissantesDoubles(marquerLesPortes(portesVuesOuvertes(logique.openings, walls), r), walls, incomingObjects), walls, undefined, peserLaBaie(incomingObjects)), walls);

      // Détection automatique : les pièces sont les faces du graphe des murs.
      // Si rien ne se referme (scan trop partiel), tout tient en une pièce.
      const detected = detectRooms(walls, undefined, openings);
      const shapes =
        detected.length > 0
          ? detected
          : [{ outline: [], wallIds: walls.map((w) => w.id), area: 0 }];

      // Chaque meuble revient à la pièce qui le contient.
      // À la sortie du scan comme à l'ouverture d'un dossier : deux meubles que
      // la caméra a fait se traverser sont écartés du strict nécessaire.
      // Les sièges regardent la pièce, pas le mur : voir `orienterLesSieges`.
      const objects: ObjectData[] = meublesEnPlace(alignerLesMeubles(calerLesMeubles(orienterLesSieges(
        separerLeMobilier(
          // La cuisine en modules d'abord : séparé de son meuble, le lave-linge partait dans le mur.
          rangerLeReleve(
            // Le canapé d'angle d'abord : séparé, sa méridienne serait repoussée.
            reunirLesCanapesDAngle(sansMeublesEnDouble(incomingObjects.filter((o) => !placards.meublesDuPlacard.has(o.id)))).map((o) => ({
              ...o,
              roomId: `room-${roomIndexAt(
                { x: o.transform[12], z: o.transform[14] },
                shapes.map((s) => s.outline),
              ) + 1}`,
            })),
            walls,
          ),
        ),
        walls,
      ), walls), walls), walls);

      /*
        LE TYPE DE CHAQUE PIÈCE : ce que RoomPlan en dit (iOS 17), puis le
        mobilier — voir `deduireLaPiece`.
      */
      const categoriesDe = (i: number) =>
        objects.filter((o) => o.roomId === `room-${i + 1}` && voteDansLaPiece(o, shapes[i].outline)).map((o) => o.category);
      const kinds = shapes.map((sh, i) =>
        deduireLaPiece(
          (r.sections ?? [])
            .filter((x) => sh.outline.length >= 3 && pointInPolygon({ x: x.x, z: x.z }, sh.outline))
            .map((x) => x.label),
          categoriesDe(i),
        ),
      );
      // Le garage, que ni RoomPlan ni le mobilier ne nomment : voir `porteDeGarage`.
      openings = lesPortesDeGarage(
        openings,
        nommerLesGarages(kinds, shapes.map((s) => s.outline), categoriesDe, openings, walls),
      );
      /* Chaque mur, photographié et redressé pendant le scan. */
      const photosAuto = photosDesMurs(r.photosMurs ?? [], surfaces, walls);
      const niches = nommerLesPlacards(nameRooms(kinds, shapes.map((s) => s.outline)), kinds, shapes, walls, openings);
      const names = nommerLEntree(
        nommerLeDressing(niches, kinds, shapes, categoriesDe, walls, openings),
        kinds,
        shapes,
        categoriesDe,
        walls,
        openings,
      );
      // Les caissons sous plafond, que RoomPlan ne relève pas (voir `caissonsDuScan`).
      const caissons = caissonsDuScan(
        r,
        shapes.map((s, i) => ({ roomId: `room-${i + 1}`, outline: s.outline, murs: walls.filter((w) => s.wallIds.includes(w.id)) })),
        (p) => p,
        solDe(walls),
        marqueNeuve(),
      );
      const kept: RoomEntry[] = shapes.map((s, i) => {
        const releve = releveDeLaPiece(
          r,
          s.outline,
          s.area,
          walls.filter((w) => s.wallIds.includes(w.id)),
          caissons.emprises.get(`room-${i + 1}`),
        );
        return {
          id: `room-${i + 1}`,
          name: names[i],
          wallIds: s.wallIds,
          kind: kinds[i] ?? undefined,
          floor: solDeLaPiece(floor, s.outline),
          ...(releve ? { releve } : {}),
        };
      });
      // Les pièces ont leur nom : chaque meuble peut avoir le sien.
      const objetsDuPlan = [...deciderLesMeubles(objects, walls, kept), ...caissons.objets];
      return { walls, openings, objects, objetsDuPlan, kept, photosAuto };
    },

    finalize: (r, refait) => {
      const { walls, openings, objects, objetsDuPlan, kept, photosAuto } = get().planDuReleve(r);
      if (refait && walls.length === 0) {
        // On refaisait un plan : il est toujours là, et il reste (voir `stop`, qui le dit).
        set({ processing: false, scanning: false, screen: 'result' });
        return;
      }
      // Le plan qu'on refait s'oublie ici, comme au départ d'un scan neuf.
      if (refait) get().repartirANeuf();

      if (walls.length === 0) {
        // Rien d'exploitable : on montre l'état vide, sans polluer la bibliothèque.
        set({
          modelPath: r.modelPath ?? null,
          scanName: 'Scan vide',
          currentSaveId: null,
          rooms: [],
          walls: [],
          openings: [],
          objects: [],
          fixtures: [],
          photos: [],
          ceiling: [],
          notes: [],
          mesures: [],
          processing: false,
          scanning: false,
          /* Un plan qui s'ouvre repose ses calques. */
          ...CALQUES_DE_BASE,
          screen: 'result',
          // Rien d'exploitable : rien à proposer non plus.
          arrivage: null,
        });
        return;
      }

      // Sauvegarde automatique : aucun scan terminé ne peut se perdre.
      // C'est ICI que le palier gratuit se consomme — « générer un plan »,
      // c'est en garder un. Un essai jeté avant la fin ne compte pas, et
      // supprimer un relevé ne rend pas le quota.
      // Et refaire un plan n'en crée pas un second.
      if (!refait) useAccountStore.getState().noterPlanCree();
      dejaCompte = true;
      const cle = marqueNeuve();
      const now = new Date();
      const save: SavedScan = {
        cleDuReleve: cle,
        id: marqueNeuve(),
        name: defaultName(now, kept),
        createdAt: now.getTime(),
        updatedAt: now.getTime(),
        modelPath: r.modelPath ?? null,
        rooms: kept,
        // Le blanc remis d'aplomb, une fois pour toutes : voir
        // `blancsDAplomb`. Tout ce qui lit ces champs — 3D, plan, dossier,
        // export — voit désormais la même chose.
        ...blancsDAplomb(walls, objetsDuPlan),
        openings,
        fixtures: [],
        photos: photosAuto,
        ceiling: [],
        north: typeof r.north === 'number' ? r.north : undefined,
      };
      const saves = [save, ...get().saves];
      set({
        modelPath: save.modelPath,
        scanName: save.name,
        client: '',
        address: '',
        currentSaveId: save.id,
        dirty: false,
        resultOrigin: 'scan',
        rooms: kept,
        // Le blanc remis d'aplomb, une fois pour toutes : voir
        // `blancsDAplomb`. Tout ce qui lit ces champs — 3D, plan, dossier,
        // export — voit désormais la même chose.
        ...blancsDAplomb(walls, objetsDuPlan),
        openings,
        fixtures: [],
        photos: photosAuto,
        ceiling: [],
        north: typeof r.north === 'number' ? r.north : null,
        saves,
        // Les passages que garde l'iPhone sont ceux de CE relevé, au rez-de-chaussée.
        cleDuReleve: cle,
        passagesNatifs: { cle, niveau: NIVEAU_RDC, dx: 0, dz: 0 },
        piecesEcartees: [],
        processing: false,
        scanning: false,
        /* Un plan qui s'ouvre repose ses calques. */
        ...CALQUES_DE_BASE,
        /*
          LES COULEURS RELEVÉES SE MONTRENT D'EMBLÉE — relevé du patron :
          « récupère la couleur majoritaire d'un mur pour la reconstituer ».
          Plus d'images de décor (jamais qualitatives) : un scan qui a relevé
          la couleur de ses murs ouvre ses couleurs.
        */
        ...(walls.some((w) => !!w.color) ? { showTextures: true } : {}),
        screen: 'result',
        /*
          Un scan vient d'arriver : `ResultScreen` l'oublie en paraissant, et
          ne pose rien, même en mode Électricité.
        */
        arrivage: { meubles: objects.length },
        /*
          LE BROUILLON MEURT AVEC L'ENREGISTREMENT — relevé du chantier :
          « le message de reprise est inutile, on le retrouve dans mes
          scans ». Le filet ne protège que ce qui n'est PAS en bibliothèque ;
          un scan terminé y est. Laisser la carte, c'était proposer de
          reprendre un relevé déjà rangé.
        */
        brouillon: null,
      });
      noterLeRendu(r);
      clearHistory(false);
      persistSoon(saves);
      /*
        … MAIS UNE FOIS LE PLAN SUR LE DISQUE — agent « données » : effacé
        tout de suite, le brouillon disparaissait six cents millisecondes
        avant que le relevé soit écrit. Même règle que `ecrireBrouillon`.
      */
      draftEcrit = '';
      apresEcriture().then((ok) => {
        if (ok && draftEcrit === '') AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
        // Le nouveau est en sûreté : l'essai dont on n'a plus besoin peut partir.
        if (!ok || !refait?.remplace) return;
        // Un plan complet ne s'efface pas : il attend à la corbeille.
        if (refait.complet) get().mettreALaCorbeille(refait.remplace);
        else get().deleteSave(refait.remplace);
      });
      // Un scan terminé est un dossier : il monte comme les autres, sans
      // attendre que le patron pense à toucher « Enregistrer ».
      deposerPlusTard(save.id);
    },

    /**
     * Déplace une extrémité de mur. Les extrémités soudées au même coin
     * (autres murs) suivent, et l'angle snappe à l'horizontale/verticale.
     */
    moveWallPoint: suivreLesMurs<Parameters<ScanState['moveWallPoint']>>((id, end, p) => {
      const { walls } = get();
      const wall = walls.find((w) => w.id === id);
      if (!wall || !sontFinis(p?.x, p?.z)) return;
      const fixed = wall[end === 'a' ? 'b' : 'a'];
      // Un bout posé sur l'autre ne fait plus un mur (enquête des gestes).
      const MUR_MIN = 0.05;
      if (Math.hypot(p.x - fixed.x, p.z - fixed.z) < MUR_MIN) return;
      /*
        LA GARDE PASSE AVANT LE POINT DE REPRISE.

        `pushHistory` veut dire « retiens l'état d'avant ». Appelé puis suivi
        d'un renoncement, il laisse dans l'historique un point qui ne
        correspond à AUCUN changement — et au doigt, cela donne : on touche
        « Annuler », il ne se passe rien, on touche une seconde fois, et là
        ça revient en arrière.

        C'est l'un des rares défauts qu'on ne signale jamais, parce qu'on
        croit avoir mal appuyé. Voir `annulerunefois`.
      */
      pushHistory(`move:${id}:${end}`);
      const old = wall[end];
      // Le magnétisme se règle sur la trame du LOGEMENT, jamais sur les axes
      // du repère ARKit — ceux-ci dépendent de l'endroit où le scan a
      // commencé, et le magnétisme ne se déclenchait alors que par hasard.
      /*
        SON NIVEAU, ET LUI SEUL — revue « Inès » : changer la longueur d'un
        mur du premier déplaçait le mur du rez-de-chaussée juste en dessous,
        dès que leurs coins se superposaient — ce qui est précisément le but
        du recalage. L'aimant, les voisins entraînés et la trame ne
        regardent que les murs du niveau du mur.
      */
      const memes = walls.filter((w) => niveauDe(w) === niveauDe(wall));
      const frame = planFrameAngle(memes);
      /*
        LA SOUDURE PASSE AVANT TOUT LE RESTE.

        Relevé du chantier : « une facilité pour le joindre à une extrémité
        de mur ». L'aide au doigt alignait PAR AXE — le x d'un bout, le z
        d'un autre — et ne joignait donc jamais rien : le coin se posait à
        l'aplomb de deux extrémités sans en toucher aucune, et le contour
        fuyait par un interstice qu'on ne voit pas à l'écran. Pas de
        contour fermé, pas de surface, pas de métré.

        Un bout de mur à moins de vingt-cinq centimètres, c'est une
        intention : on s'y pose EXACTEMENT, et on ne redresse plus rien
        après — l'équerre déferait la jonction qu'on vient de faire.
      */
      /*
        PAS SUR SON PROPRE BOUT — enquête des gestes : le retour de refend
        de 60 cm, ramené à 20 cm, se soudait au coin d'où il part (à moins
        de 25 cm) et devenait un mur de longueur nulle, des sommets NaN dans
        la 3D. L'autre bout du mur n'est pas une cible.
      */
      const soudure = soudureAuBout(p, memes, 0.25, [old, fixed]);
      const aligned = soudure ?? snapToNeighbours(p, memes, frame, 0.12, old);
      const aimante = soudure ?? snapAngle(fixed, aligned, 5, frame);
      const snapped = Math.hypot(aimante.x - fixed.x, aimante.z - fixed.z) < MUR_MIN ? p : aimante;
      const room = roomOf(wall);
      /*
        UN MUR DÉTACHÉ SE DÉPLACE SEUL.

        Relevé du chantier : « si j'essaye de prolonger ce retour, c'est le
        long mur qui est impacté ». Les deux comportements sont justes, mais
        pas au même moment — le coin d'une pièce doit entraîner ses murs,
        sinon le contour s'ouvre et la surface disparaît ; un retour qu'on
        allonge ne doit toucher que lui.

        On ne devine pas l'intention, on la lit : « Détacher ce mur » l'a
        dite, et la marque survit jusqu'au raccrochage.
      */
      const seul = wall.libre === true;
      // Raccrocher, c'est ressouder : un bout ramené sur celui d'un autre
      // rend le mur solidaire, sans quoi il resterait libre pour toujours
      // et le contour ne se refermerait jamais vraiment.
      const rendreSolidaire = seul && soudure !== null;
      /*
        CE QUI EST PERCÉ DANS UN MUR SUIT LE MUR — relevé du patron : « les
        ouvrants ne suivent pas la modification lors de mouvements du mur et
        rotations ».

        Pousser une cloison et lui poser un angle emportaient déjà les
        percements ; tirer un coin, non. Or c'est le geste le plus courant
        des trois : il rallonge, raccourcit et fait pivoter en même temps, et
        la porte restait où elle était — dans le vide.

        Chaque mur qui bouge garde donc ses ouvertures à leur cote depuis le
        bout FIXE (`reporterOuverture`), les VOISINS compris : un mur qui
        s'allonge parce qu'on a tiré le coin d'à côté emporte aussi sa
        fenêtre.
      */
      const bouges: { avant: WallSeg; apres: WallSeg; ancre: 'a' | 'b' }[] = [];
      const murs = walls.map((w) => {
        if (w.id === id) {
          const bouge = { ...w, [end]: snapped } as WallSeg;
          bouges.push({ avant: w, apres: bouge, ancre: end === 'a' ? 'b' : 'a' });
          return rendreSolidaire ? { ...bouge, libre: undefined } : bouge;
        }
        if (seul) return w;
        if (niveauDe(w) !== niveauDe(wall)) return w;
        // Seuls les murs de la MÊME pièce suivent le coin : la cloison
        // d'en face garde la sienne, même si les deux se touchent.
        if (roomOf(w) !== room) return w;
        const colle = (pt: { x: number; z: number }) =>
          Math.hypot(pt.x - old.x, pt.z - old.z) < 1e-4;
        if (!colle(w.a) && !colle(w.b)) return w;
        const suivi = {
          ...w,
          a: colle(w.a) ? snapped : w.a,
          b: colle(w.b) ? snapped : w.b,
        } as WallSeg;
        bouges.push({ avant: w, apres: suivi, ancre: colle(w.a) ? 'b' : 'a' });
        return suivi;
      });
      set({
        walls: murs,
        openings: get().openings.map((o) => {
          // La porte de SON mur, pas celle du mur voisin (voir `perceeDans`).
          const sur = bouges.find((m) => perceeDans(o, m.avant, walls));
          return sur ? reporterOuverture(o, sur.avant, sur.apres, sur.ancre) : o;
        }),
        // Pas de sauvegarde automatique : le bouton d'enregistrement apparaît.
        dirty: true,
      });
    }),

    poserLeCoin: sansTraceSiRien<Parameters<ScanState['poserLeCoin']>>((id, end, p) => {
      const w = get().walls.find((x) => x.id === id);
      if (!w) return;
      const n = niveauDe(w);
      const closes = () => {
        const jeu = jeuDuNiveau(get(), n);
        const murs = sansEclats(mergeColinear(splitAtJunctions(weldCorners(jeu.walls))), []).walls;
        return detectRooms(murs.filter((x) => !x.nonSeparateur), undefined, jeu.openings).length;
      };
      const avant = closes();
      get().moveWallPoint(id, end, p);
      if (closes() > avant) redetecterUnNiveau(n, false);
    }),

    /*
      TIRER LE BOUT D'UN MUR — constat du 02/01/2027, entre le séjour et la chambre : tirée
      de côté, la poignée ne faisait rien et ne disait rien ; tirée de soixante centimètres
      vers le bas, elle pliait la façade en V, ses fenêtres avec. Elle ne menait que le
      SOMMET, et un sommet où trois murs se rencontrent ne bouge pas sans en plier un.

      Ce que l'œil attend, c'est un mur qui glisse. Un mur de biais garde donc son biais :
      on l'incline par sa poignée de rotation. Le bout d'un mur seul, d'un retour, d'un mur
      détaché se tire comme avant : il ne borde rien.
    */
    tirerLeBout: (id, end, p, vuDe) => {
      const st = get();
      const w = st.walls.find((x) => x.id === id);
      if (!w || !sontFinis(p?.x, p?.z)) return;
      const n = niveauDe(w);
      const jeu = jeuDuNiveau(st, n);
      const coin = w[end];
      const unite = (v: WallSeg): Pt => {
        const l = segLength(v) || 1;
        return { x: (v.b.x - v.a.x) / l, z: (v.b.z - v.a.z) / l };
      };
      const croix = (a: Pt, b: Pt) => a.x * b.z - a.z * b.x;
      const u = unite(w);
      const pieces = piecesSansNom(jeu.walls, jeu.rooms);
      const borde = (v: WallSeg) => pieces.some((r) => r.walls.some((x) => x.id === v.id));
      const ici = jeu.walls.filter((v) => v.id !== id && v.type === 'wall' && !v.libre && !v.nonSeparateur && segLength(v) > 0.02 && pointOnSeg(coin, v.a, v.b).dist < 0.05);
      const autre = ici.filter((v) => borde(v) && Math.abs(croix(u, unite(v))) > 0.35).sort((v, x) => Math.abs(croix(u, unite(x))) - Math.abs(croix(u, unite(v))))[0];
      if (w.libre || w.nonSeparateur || !borde(w) || !autre) {
        // Un mur de plusieurs traits s’allonge sans se plier là où la pièce d'à côté s'accroche.
        const entier = !w.libre && (murEntier(jeu.walls, roomParts(jeu.walls, jeu.rooms), id, vuDe)?.ids.length ?? 1) > 1;
        const t = (p.x - coin.x) * u.x + (p.z - coin.z) * u.z;
        const la = entier ? { x: coin.x + u.x * t, z: coin.z + u.z * t } : p;
        if (essaiABlanc) st.moveWallPoint(id, end, la);
        else st.poserLeCoin(id, end, la);
        return;
      }
      const uA = unite(autre);
      const d = { x: p.x - coin.x, z: p.z - coin.z };
      const det = croix(u, uA);
      // Où va le croisement, le long de l'un et le long de l'autre.
      let [long, cote] = [croix(d, uA) / det, croix(u, d) / det];
      // Un mur qui continue au-delà du croisement : un T, une croix. On n'y mène qu'un mur à la fois.
      const traverse = (v: WallSeg) => [-1, 1].every((s) => [v, ...ici, w].some((x) => Math.abs(croix(unite(x), unite(v))) < 0.05 && [x.a, x.b].some((q) => s * ((q.x - coin.x) * unite(v).x + (q.z - coin.z) * unite(v).z) > 0.05)));
      const seuil = traverse(w) || traverse(autre) ? Infinity : Math.max(0.12, 0.27 * Math.max(Math.abs(long), Math.abs(cote)));
      if (Math.abs(long) < Math.abs(cote)) long = Math.abs(long) < seuil ? 0 : long;
      else cote = Math.abs(cote) < seuil ? 0 : cote;
      /** À l'aplomb d'un mur parallèle, il s'y aligne ; sinon, au centimètre. */
      const cale = (mur: WallSeg, pas: number, le: Pt): number => {
        const v = unite(mur);
        const k = croix(v, le);
        const la = jeu.walls
          .filter((x) => x.type === 'wall' && segLength(x) > 0.3 && Math.abs(croix(unite(x), v)) < 0.01)
          .map((x) => croix(v, { x: x.a.x - mur.a.x, z: x.a.z - mur.a.z }) / k)
          .filter((t) => Math.abs(t) > 0.05 && Math.abs(t - pas) < APLOMB)
          .sort((s, t) => Math.abs(s - pas) - Math.abs(t - pas))[0];
        return la ?? Math.round(pas * 100) / 100;
      };
      const voulus = [
        { mur: autre, pas: long && cale(autre, long, u), le: u },
        { mur: w, pas: cote && cale(w, cote, uA), le: uA },
      ]
        .filter((x) => Math.abs(x.pas) >= 0.03)
        .sort((x, y) => Math.abs(y.pas) - Math.abs(x.pas));
      if (voulus.length === 0) return;
      const pousser = (mur: WallSeg, pas: number, le: Pt) =>
        get().bougerLeMur(mur.id, le.x * pas, le.z * pas, mur === w || st.rooms.find((r) => r.id === vuDe)?.wallIds?.includes(mur.id) ? vuDe : null);
      /*
        AUSSI LOIN QU'IL LE PEUT : au-delà, une pièce s'ouvrirait, une porte ne tiendrait
        plus. Le geste est essayé à blanc ; ce qu'on a appris à une image sert aux suivantes.
      */
      const connues = limites.get(st.walls) ?? new Map<string, { ok: number; ko: number; baies: boolean }>();
      limites.set(st.walls, connues);
      const faits: { mur: WallSeg; pas: number; le: Pt }[] = [];
      const avant = taillesDe(jeu);
      const [ferme, pendent] = [fermees(st), enLAir(st)];
      let [arrete, baies] = [false, false];
      const enVol = !!essaiABlanc;
      const decider = () => {
        for (const { mur, pas, le } of voulus) {
          // Le sens dans le logement, pas celui du trait : du mur d'à côté, le même signe disait l'inverse.
          const vers = [le.x, le.z].map((v) => Math.round(v * Math.sign(pas) * 50)).join();
          const cle = `${mur.id}:${vers}:${vuDe ?? ''}:${faits.map((f) => `${f.mur.id}=${f.pas}`).join()}`;
          const su = connues.get(cle) ?? { ok: 0, ko: Infinity, baies: false };
          connues.set(cle, su);
          const { walls, rooms, openings, objects, fixtures } = get();
          const rendre = () => set({ walls, rooms, openings, objects, fixtures });
          const tient = (t: number) => {
            rendre();
            pousser(mur, Math.sign(pas) * t, le);
            const la = get();
            const { grave, portes, vides } = ceQuiSeDefait(st, la, n);
            const bon = la.walls !== walls && !baiesALEtroit && fermees(la) >= ferme && enLAir(la) <= pendent && !grave && !portes && vides.length === 0 && !uneTropEtroite(avant, taillesDe(jeuDuNiveau(la, n)));
            if (bon) su.ok = Math.max(su.ok, t);
            else if (t < su.ko) [su.ko, su.baies] = [t, baiesALEtroit];
            return bon;
          };
          const voulu = Math.abs(pas);
          /** Le mur y va, sans rien relire : on sait déjà qu'il y tient. */
          const va = (t: number) => {
            rendre();
            pousser(mur, Math.sign(pas) * t, le);
            return get().walls !== walls && !baiesALEtroit;
          };
          let fait = 0;
          if (enVol && voulu <= su.ok) fait = va(voulu) ? voulu : 0;
          // Entre ce qui tient et ce qui ne tient pas, moins de deux centimètres : il est au bout.
          else if (voulu < su.ko && !(enVol && su.ko - su.ok < 0.02)) {
            /*
              SOUS LE DOIGT, ON REGARDE DEVANT. Relire tout le logement à chaque image
              coûtait dix fois le geste ; essayé un mètre plus loin, le mur
              y va ensuite sans qu'on relise. Le lâcher, lui, vérifie toujours.
            */
            const loin = su.ko === Infinity ? voulu + 1 : (voulu + su.ko) / 2;
            const devant = enVol && faits.length === 0 && loin - voulu > 0.03 && tient(loin);
            fait = (devant ? va(voulu) : tient(voulu)) ? voulu : 0;
          }
          if (!fait) {
            while (Math.min(su.ko, voulu) - su.ok > 0.02) tient(Math.round((su.ok + Math.min(su.ko, voulu)) * 50) / 100);
            fait = su.ok >= 0.03 && (enVol ? va(su.ok) : tient(su.ok)) ? su.ok : 0;
            arrete = true;
            baies ||= su.baies;
          }
          if (fait) faits.push({ mur, pas: Math.sign(pas) * fait, le });
          else rendre();
        }
      };
      if (essaiABlanc) {
        decider();
        return;
      }
      simuler(decider);
      const dejaDit = motsDuGeste();
      faits.forEach((f, i) => (i === 0 ? pousser(f.mur, f.pas, f.le) : dansLeMemeGeste(() => pousser(f.mur, f.pas, f.le))));
      if (!arrete) return;
      const suite = motsDuGeste() === dejaDit ? '' : motsDuGeste()?.texte;
      astuce(faits.length === 0 ? (baies ? BAIES_A_L_ETROIT : MUR_RESTE) : [murArrete(baies), suite].filter(Boolean).join(' '), { icone: 'murs', famille: 'historique' });
    },

    detacherMur: (id) => {
      const st = get();
      const wall = st.walls.find((w) => w.id === id);
      if (!wall || wall.libre) return;
      /*
        RIEN NE BOUGE — on défait seulement la soudure.

        Les murs ne se tiennent pas par une référence mais par leurs
        COORDONNÉES : deux bouts au même endroit sont un coin. Écarter les
        points pour les séparer déplacerait le mur, ce qu'on ne veut à aucun
        prix — un retour se détache pour être allongé, pas pour sauter de
        deux centimètres.

        On pose donc une marque, et c'est `moveWallPoint` qui la lit : un
        mur libre se déplace seul, ses voisins restent où ils sont.
      */
      const colle = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z) < 1e-4;
      const tientAQuelquun = st.walls.some(
        (w) =>
          w.id !== id &&
          (colle(w.a, wall.a) ||
            colle(w.b, wall.a) ||
            colle(w.a, wall.b) ||
            colle(w.b, wall.b)),
      );
      // Un mur seul au monde n'a rien à détacher : ne pas toucher au plan
      // évite une entrée d'historique et un bouton d'enregistrement pour
      // un geste qui n'a rien fait.
      if (!tientAQuelquun) return;
      pushHistory(`detacher:${id}`);
      set({
        walls: st.walls.map((w) => (w.id === id ? { ...w, libre: true } : w)),
        dirty: true,
      });
    },

    moveWall: suivreLesMurs<Parameters<ScanState['moveWall']>>((id, dx, dz, aimant = true, cle) => {
      if (!sontFinis(dx, dz)) return;
      const st = get();
      const wall = st.walls.find((w) => w.id === id);
      if (!wall || (Math.abs(dx) < 1e-9 && Math.abs(dz) < 1e-9)) return;

      /*
        L'AIMANT RATTRAPE LA MAIN, IL NE LA CONTREDIT PAS.

        Une cloison poussée à trois centimètres de l'aplomb d'une autre est
        une cloison qu'on voulait aligner : le doigt ne fait pas mieux sur un
        écran de six pouces. Au-delà de douze centimètres, c'est un choix —
        et le reprendre serait insupportable.

        On ne regarde que les murs PARALLÈLES dont la projection recouvre la
        nôtre : deux murs alignés bout à bout ne s'aimantent pas, ils se
        suivent déjà.
      */
      const AIMANT = aimant ? 0.12 : 0;
      const A = { x: wall.a.x + dx, z: wall.a.z + dz };
      const B = { x: wall.b.x + dx, z: wall.b.z + dz };
      const lm = Math.hypot(B.x - A.x, B.z - A.z) || 1;
      const um = { x: (B.x - A.x) / lm, z: (B.z - A.z) / lm };
      const n = { x: -um.z, z: um.x };
      let cale = 0;
      let mieux = AIMANT;
      for (const o of st.walls) {
        // L'aimant ne cherche qu'à son niveau : voir `moveWallPoint`.
        if (o.id === id || niveauDe(o) !== niveauDe(wall)) continue;
        const lo = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z) || 1;
        const uo = { x: (o.b.x - o.a.x) / lo, z: (o.b.z - o.a.z) / lo };
        if (Math.abs(um.x * uo.z - um.z * uo.x) > 0.05) continue;
        const t = (p: Pt) => (p.x - o.a.x) * uo.x + (p.z - o.a.z) * uo.z;
        const t0 = Math.min(t(A), t(B));
        const t1 = Math.max(t(A), t(B));
        if (t1 < 0.05 || t0 > lo - 0.05) continue;
        const e = (A.x - o.a.x) * n.x + (A.z - o.a.z) * n.z;
        if (Math.abs(e) < mieux) {
          mieux = Math.abs(e);
          cale = -e;
        }
      }
      /*
        À MOINS D'UN CENTIMÈTRE DU BOUT D'UN VOISIN, IL VA JUSQU'À CE BOUT — banc
        du hasard : décalé de 51 cm vers un coin à 50,5, il laissait un mur de cinq
        millimètres, que personne ne voit ni ne touche. Sauf s'il en part : poussé
        centimètre par centimètre, il resterait collé au coin. Et jamais pour une
        longueur ou une épaisseur tapée : elles se tiennent au millimètre.
      */
      let reste = coteTenue || cle?.startsWith('epaisseur:') ? 0 : 0.01;
      for (const o of st.walls) {
        if (o.id === id || o.type !== 'wall' || niveauDe(o) !== niveauDe(wall)) continue;
        for (const [p, q] of [[o.a, o.b], [o.b, o.a]]) {
          if (![wall.a, wall.b].some((r) => Math.hypot(p.x - r.x, p.z - r.z) < 1e-4)) continue;
          const avant = (q.x - wall.a.x) * n.x + (q.z - wall.a.z) * n.z;
          const e = avant - (dx * n.x + dz * n.z);
          // Presque dans son prolongement : il ne raccourcit pas, il tourne.
          if (Math.abs(avant) < Math.max(reste, 0.2 * segLength(o)) || Math.abs(e) >= reste) continue;
          reste = Math.abs(e);
          cale = e;
        }
      }
      const ddx = dx + n.x * cale;
      const ddz = dz + n.z * cale;

      /*
        LES VOISINS RESTENT ACCROCHÉS.

        Dans un logement, pousser une cloison ÉTIRE les deux murs qui la
        tiennent. Les laisser où ils étaient ouvrirait le contour, et la
        pièce cesserait d'avoir une surface. On déplace donc TOUT point du
        plan qui coïncidait avec un bout du mur — c'est la même règle que
        pour un coin tiré à la main.
      */
      pushHistory(cle ?? `moveWall:${id}`);
      const colle = (p: Pt, ref: Pt) => Math.hypot(p.x - ref.x, p.z - ref.z) < 1e-4;
      const glisse = (p: Pt) => ({ x: p.x + ddx, z: p.z + ddz });
      const A2 = glisse(wall.a);
      const B2 = glisse(wall.b);
      /*
        LE VOISIN GLISSE LE LONG DE SON PROPRE MUR — revue « Karim » : le
        bout accroché recevait le même déplacement que le mur poussé. Pour
        un angle droit, c'est pareil ; pour un pan coupé ou un mur à 80°, le
        voisin se tordait (la cuisine perdait 0,27 m²). Son bout va là où sa
        propre ligne croise la nouvelle ligne du mur.
      */
      const versLaLigne = (o: WallSeg, p: Pt): Pt => {
        const q = colle(o.a, p) ? o.b : o.a;
        const d1 = { x: p.x - q.x, z: p.z - q.z };
        const d2 = { x: B2.x - A2.x, z: B2.z - A2.z };
        const den = d1.x * d2.z - d1.z * d2.x;
        const l1 = Math.hypot(d1.x, d1.z);
        const l2 = Math.hypot(d2.x, d2.z);
        if (l1 < 1e-9 || l2 < 1e-9 || Math.abs(den) < PRESQUE_ALIGNE * l1 * l2) return glisse(p);
        const t = ((A2.x - q.x) * d2.z - (A2.z - q.z) * d2.x) / den;
        return { x: q.x + d1.x * t, z: q.z + d1.z * t };
      };
      /*
        ET LA PIÈCE VOISINE NE SE DÉFORME PAS — revue « Sophie » : décaler
        le mur du fond d'une cuisine accolée sur toute la longueur du séjour
        déplaçait aussi le bout du mur du séjour qui le prolongeait, et le
        séjour devenait un trapèze. Un mur d'une AUTRE pièce qui touche
        seulement le coin ne suit pas ; le mur que partagent les deux pièces
        se coupe là où arrive le mur poussé (ou se prolonge pour lui seul),
        et la voisine garde le sien.
      */
      const piecesDe = (wid: string) =>
        st.rooms.filter((r) => (r.wallIds ?? []).includes(wid) && niveauDe(r) === niveauDe(wall)).map((r) => r.id);
      const miennes = new Set(piecesDe(id));
      const pris = new Set(st.walls.map((w) => w.id));
      const nomLibre = (base: string) => {
        let k = 1;
        while (pris.has(`${base}#${k}`)) k++;
        const nid = `${base}#${k}`;
        pris.add(nid);
        return nid;
      };
      const ajouts: WallSeg[] = [];
      const pourLesPieces = new Map<string, Map<string, string[]>>();
      const ajouter = (roomId: string, apres: string, ids: string[]) => {
        const m = pourLesPieces.get(roomId) ?? new Map<string, string[]>();
        m.set(apres, [...(m.get(apres) ?? [apres]), ...ids]);
        pourLesPieces.set(roomId, m);
      };
      /*
        UN SEUL MORCEAU POUR DEUX PIÈCES — enquête des gestes : à un T, le
        mur poussé reculait de 50 cm ; le refend du séjour gardait son
        reste, celui de l'entrée se prolongeait d'autant, et les deux
        morceaux tombaient l'un sur l'autre : deux murs superposés. Le
        morceau déjà créé au même endroit sert aux deux pièces.
      */
      const morceau = (w: WallSeg, a: Pt, b: Pt): string => {
        const deja = ajouts.find(
          (x) => (colle(x.a, a) && colle(x.b, b)) || (colle(x.a, b) && colle(x.b, a)),
        );
        if (deja) return deja.id;
        const nouveau: WallSeg = { ...w, id: nomLibre(w.id), a: { ...a }, b: { ...b } };
        ajouts.push(nouveau);
        return nouveau.id;
      };
      /*
        LE MUR POUSSÉ RETROUVE SES VOISINS — enquête des chiffres : le mur
        était translaté tel quel, ses voisins glissaient sur LEUR ligne
        jusqu'à la sienne. Pour un angle droit poussé d'équerre, c'est le
        même point ; pour un pan coupé (ou une poussée qui n'est pas
        d'équerre), le bout du voisin et celui du mur ne se retrouvaient
        plus, la pièce s'ouvrait et sa surface devenait « ≈ ». Chaque bout du
        mur poussé se pose là où son voisin le rejoint.

        LE VOISIN LE PLUS D'ÉQUERRE MÈNE — juge de la stabilité : à un coin de
        trois murs, la cloison en biais (16°) menait, son croisement tombait
        1,70 m plus loin, et le refend dont on venait de taper la cote partait
        en oblique. Un voisin dans l'alignement ne mène jamais.
      */
      const rejointes: { a?: Pt; b?: Pt } = {};
      for (const bout of ['a', 'b'] as const) {
        const p = wall[bout];
        let force = PRESQUE_ALIGNE;
        for (const w of st.walls) {
          if (w.id === id || niveauDe(w) !== niveauDe(wall) || colle(w.a, p) === colle(w.b, p)) continue;
          const q = colle(w.a, p) ? w.b : w.a;
          if (colle(q, wall.a) || colle(q, wall.b)) continue;
          const siennes = piecesDe(w.id);
          if (miennes.size > 0 && siennes.length > 0 && !siennes.some((r) => miennes.has(r))) continue;
          const l = Math.hypot(p.x - q.x, p.z - q.z) * Math.hypot(B2.x - A2.x, B2.z - A2.z);
          if (l < 1e-9) continue;
          const sinus = Math.abs((p.x - q.x) * (B2.z - A2.z) - (p.z - q.z) * (B2.x - A2.x)) / l;
          if (sinus <= force + 1e-6) continue;
          force = sinus;
          rejointes[bout] = versLaLigne(w, p);
        }
      }
      const suivi = (w: WallSeg): WallSeg => {
        if (w.id === id) return { ...w, a: A2, b: B2 };
        if (niveauDe(w) !== niveauDe(wall)) return w;
        const bouts = (['a', 'b'] as const).filter((k) => colle(w[k], wall.a) || colle(w[k], wall.b));
        if (bouts.length !== 1) {
          return bouts.length === 0 ? w : { ...w, a: glisse(w.a), b: glisse(w.b) };
        }
        const k = bouts[0];
        const p = w[k];
        // Tout le coin va au même point : celui de son meneur.
        const cible = rejointes[colle(p, wall.a) ? 'a' : 'b'] ?? versLaLigne(w, p);
        if (miennes.size === 0) {
          return { ...w, [k]: cible } as WallSeg;
        }
        const siennes = piecesDe(w.id);
        const communes = siennes.filter((r) => miennes.has(r));
        const autres = siennes.filter((r) => !miennes.has(r));
        if (siennes.length > 0 && communes.length === 0) return w;
        if (siennes.length === 0 || autres.length === 0) return { ...w, [k]: cible } as WallSeg;
        // Partagé : la voisine garde son mur entier.
        const q = k === 'a' ? w.b : w.a;
        const L = Math.hypot(p.x - q.x, p.z - q.z);
        if (L < 1e-9) return w;
        const s = ((cible.x - q.x) * (p.x - q.x) + (cible.z - q.z) * (p.z - q.z)) / (L * L);
        const surSaLigne = Math.abs((cible.x - q.x) * (p.z - q.z) - (cible.z - q.z) * (p.x - q.x)) / L < 1e-6;
        /*
          DANS L'ALIGNEMENT, LA VOISINE NE SE TORD PAS — enquête des gestes :
          la cloison séjour/bureau poussée de 20 cm tirait le bout de la
          cloison séjour/entrée qui la prolongeait ; celle-ci partait en
          oblique, l'entrée perdait 0,23 m² et le passage restait dans le
          vide. Elle reste où elle est, et un retour d'équerre la relie au
          mur poussé, pour les pièces qu'ils bordent tous deux. De même quand
          le meneur du coin (voir `rejointes`) l'emmènerait hors de sa ligne :
          la cloison droite d'une pièce qu'on ne touche pas penchait de 30 cm.
        */
        if (!surSaLigne) {
          const retour = morceau(w, p, cible);
          for (const r of communes) ajouter(r, w.id, [retour]);
          return w;
        }
        if (Math.abs(s - 1) < 1e-9) return { ...w, [k]: cible } as WallSeg;
        if (s < 1) {
          const reste = morceau(w, cible, p);
          for (const r of autres) ajouter(r, w.id, [reste]);
          return { ...w, [k]: cible } as WallSeg;
        }
        const prolongement = morceau(w, p, cible);
        for (const r of communes) ajouter(r, w.id, [prolongement]);
        return w;
      };
      /*
        ET CEUX QUI SUIVENT LE BOUT DU MUR vont où il s'est posé, pas où la
        seule translation l'aurait mis : à un coin de trois murs, le retour
        d'équerre partait deux mètres hors de la maison pendant que le mur,
        lui, s'arrêtait sur la façade.
      */
      const auBout = (p: Pt): Pt =>
        rejointes.a && colle(p, A2) ? { ...rejointes.a } : rejointes.b && colle(p, B2) ? { ...rejointes.b } : p;
      const suivis = st.walls.map(suivi);
      const murs = suivis.map((w, i) => {
        if (w === st.walls[i]) return w;
        const a = auBout(w.a);
        const b = auBout(w.b);
        return a === w.a && b === w.b ? w : { ...w, a, b };
      });
      for (let i = ajouts.length - 1; i >= 0; i--) {
        const r = ajouts[i];
        ajouts[i] = { ...r, a: auBout(r.a), b: auBout(r.b) };
        if (segLength(ajouts[i]) > ECLAT) continue;
        ajouts.splice(i, 1);
        for (const m of pourLesPieces.values()) for (const [k, ids] of m) m.set(k, ids.filter((x) => x !== r.id));
      }
      let rooms =
        pourLesPieces.size === 0
          ? st.rooms
          : st.rooms.map((r) => {
              const m = pourLesPieces.get(r.id);
              return m && r.wallIds ? { ...r, wallIds: r.wallIds.flatMap((x) => m.get(x) ?? [x]) } : r;
            });
      let tous = [...murs, ...ajouts];
      /*
        LE RACCORD SE FOND DANS LE MUR QU'IL PROLONGE — tour 3 : corriger une
        longueur en façade laissait un bout de mur de 20 cm au ras du suivant ;
        la cote d'en face restait l'ancienne, et dix retouches donnaient dix
        murs de trop. Droit dans l'axe, seul à ce coin, mêmes pièces des deux
        côtés, et aucun mur ne revenant par-dessus : c'est le même mur.
      */
      for (const { id: rid } of ajouts) {
        const r = tous.find((w) => w.id === rid);
        if (!r) continue;
        const bordees = (wid: string) => rooms.filter((q) => (q.wallIds ?? []).includes(wid)).map((q) => q.id).sort().join('|');
        for (const k of ['a', 'b'] as const) {
          const P = r[k];
          const Q = k === 'a' ? r.b : r.a;
          const ici = tous.filter((w) => w.id !== rid && w.type === 'wall' && niveauDe(w) === niveauDe(r) && (colle(w.a, P) || colle(w.b, P)));
          const v = ici[0];
          if (ici.length !== 1 || v.id === id || bordees(v.id) !== bordees(rid)) continue;
          const loin = colle(v.a, P) ? v.b : v.a;
          const c = (P.x - loin.x) * (Q.z - P.z) - (P.z - loin.z) * (Q.x - P.x);
          const sens = (P.x - loin.x) * (Q.x - P.x) + (P.z - loin.z) * (Q.z - P.z);
          if (sens <= 0 || Math.abs(c) > 0.02 * sens) continue;
          const dessus = tous.some((w) => {
            if (w.id === rid || w.id === v.id || (!colle(w.a, Q) && !colle(w.b, Q))) return false;
            const o = colle(w.a, Q) ? w.b : w.a;
            const s1 = (o.x - Q.x) * (P.x - Q.x) + (o.z - Q.z) * (P.z - Q.z);
            return s1 > 0 && Math.abs((o.x - Q.x) * (P.z - Q.z) - (o.z - Q.z) * (P.x - Q.x)) < 0.02 * s1;
          });
          if (dessus) continue;
          tous = tous.filter((w) => w.id !== rid).map((w) => (w.id === v.id ? { ...w, [colle(w.a, P) ? 'a' : 'b']: { ...Q } } : w));
          rooms = rooms.map((q) => (q.wallIds?.includes(rid) ? { ...q, wallIds: q.wallIds.filter((x) => x !== rid) } : q));
          break;
        }
      }
      set({
        walls: tous,
        rooms,
        // Ce qui est PERCÉ dans ce mur voyage avec lui : une baie restée en
        // arrière serait une baie dans le vide.
        openings: st.openings.map((o) =>
          perceeDans(o, wall, st.walls) ? { ...o, a: glisse(o.a), b: glisse(o.b) } : o,
        ),
        dirty: true,
      });
    }),

    bougerLeMur: sansTraceSiRien(sansRienOuvrir(suivreLesMurs<Parameters<ScanState['bougerLeMur']>>((id, dx, dz, vuDe, cle) => {
      if (!sontFinis(dx, dz) || Math.hypot(dx, dz) < 1e-9) return;
      const st = get();
      const w = st.walls.find((x) => x.id === id);
      if (!w) return;
      const jeu = jeuDuNiveau(st, niveauDe(w));
      const parts = roomParts(jeu.walls, jeu.rooms);
      const vu = murEntier(jeu.walls, parts, id, vuDe);
      const ligne = ligneDuMur(jeu.walls, parts, id, vuDe);
      if (!vu || !ligne) return;
      // D'équerre : le long de lui-même, un mur ne va nulle part.
      const L = segLength(w);
      const n = { x: -(w.b.z - w.a.z) / L, z: (w.b.x - w.a.x) / L };
      const d = dx * n.x + dz * n.z;
      const pas = { x: n.x * d, z: n.z * d };
      const avec = accoleesAuMur(jeu.walls, jeu.rooms, ligne, vu);
      const ici = new Set(avec.pieces);
      // Au large, la pièce accolée part d'un bloc ; contre une autre, elle cède, et l'app le dit.
      const sols = parts.filter((p) => (p.surface?.pts.length ?? 0) >= 3);
      const gene = sols.some((p) => {
        if (!ici.has(p.roomId)) return false;
        const la = p.surface!.pts.map((q) => ({ x: q.x + pas.x, z: q.z + pas.z }));
        // Celles d'en face, sur ce mur, se retirent avec lui.
        return sols.some((q) => !ici.has(q.roomId) && !q.walls.some((x) => ligne.ids.includes(x.id)) && seChevauchent(la, q.surface!.pts, 0.02) && !seChevauchent(p.surface!.pts, q.surface!.pts, 0.02));
      });
      const portes = gene ? new Set<string>() : avec.murs;
      pushHistory(cle ?? `moveWall:${id}`);
      dansLeMemeGeste(() => {
        const uni = dUnSeulTenant(st, ligne);
        // Les accolées se remettent après, d'un bloc : elles ne décident pas où va le coin des autres.
        const parties = new Set(portes.size > 0 ? avec.pieces : []);
        set({ walls: uni.walls.filter((x) => !portes.has(x.id)), rooms: uni.rooms.filter((r) => !parties.has(r.id)) });
        get().moveWall(id, pas.x, pas.z, false, cle);
        const apres = get();
        const la = apres.walls.find((x) => x.id === id);
        // Sur un mur de biais, le coin glisse : l'accolée du coin va avec lui.
        const coin = (['a', 'b'] as const).find((k) => st.walls.some((x) => portes.has(x.id) && [x.a, x.b].some((p) => Math.hypot(p.x - ligne.mur[k].x, p.z - ligne.mur[k].z) < 1e-3)));
        const leur = coin && la ? { x: la[coin].x - ligne.mur[coin].x, z: la[coin].z - ligne.mur[coin].z } : pas;
        const walls = la && recouper(st.walls, [...apres.walls, ...st.walls.filter((x) => portes.has(x.id))], ligne, leur, portes);
        if (!walls) {
          // Il n'y a plus la place de l'un de ses morceaux : le mur reste où il est.
          set({ walls: st.walls, rooms: st.rooms, openings: st.openings });
          return;
        }
        rendreSesMorceaux(st, walls, ligne);
        if (portes.size > 0) accolees = { pieces: parties, murs: portes, pas: leur };
        else if (gene) resteSurPlace = avec.pieces;
      });
    }))),

    /*
      L'ANGLE SE POSE, IL NE S'ACCUMULE PAS.

      Relevé du chantier : « la rotation ne suit pas bien le mouvement ».
      Le geste envoyait des petits pas — un demi-degré, parfois moins — et
      CHACUN était re-collé aux crans de quinze degrés avant d'être appliqué,
      le pas suivant repartant du cran atteint. Deux conséquences : le mur
      restait scotché à l'équerre pendant que le doigt s'en éloignait, et
      cent arrondis successifs le faisaient dériver.

      On pose donc l'angle voulu, d'un seul coup, tel quel. L'accroche
      appartient au geste, qui la décide UNE FOIS sur l'angle absolu —
      voir `angleAimante`. Et le pivot reste le milieu : autour d'un bout,
      l'autre extrémité part au loin et l'on ne vise plus rien.
    */
    setWallAngle: suivreLesMurs<Parameters<ScanState['setWallAngle']>>((id, deg) => {
      const st = get();
      const wall = st.walls.find((w) => w.id === id);
      if (!wall || !Number.isFinite(deg)) return;
      const centre = {
        x: (wall.a.x + wall.b.x) / 2,
        z: (wall.a.z + wall.b.z) / 2,
      };
      const actuel =
        (Math.atan2(wall.b.z - wall.a.z, wall.b.x - wall.a.x) * 180) / Math.PI;
      // Le chemin le plus court : poser 359° après 1° ne fait pas faire un
      // tour complet au mur.
      const ecart = ((deg - actuel + 540) % 360) - 180;
      if (Math.abs(ecart) < 1e-6) return;
      const rot = (ecart * Math.PI) / 180;
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);
      const tourne = (p: Pt) => {
        const x = p.x - centre.x;
        const z = p.z - centre.z;
        return {
          x: centre.x + x * cos - z * sin,
          z: centre.z + x * sin + z * cos,
        };
      };
      const na = tourne(wall.a);
      const nb = tourne(wall.b);
      pushHistory(`setWallAngle:${id}`);
      const colle = (p: Pt, ref: Pt) => Math.hypot(p.x - ref.x, p.z - ref.z) < 1e-4;
      // Un angle tapé hors de l'équerre est voulu : « Redresser » le garde.
      const reste = ((deg % 90) + 90) % 90;
      const dEquerre = Math.min(reste, 90 - reste) < 1e-6;
      set({
        walls: st.walls.map((w) => {
          if (w.id === id) {
            const neuf: WallSeg = { ...w, a: na, b: nb };
            if (dEquerre) delete neuf.angleVoulu;
            else neuf.angleVoulu = true;
            return neuf;
          }
          if (niveauDe(w) !== niveauDe(wall)) return w;
          // Les voisins suivent le bout auquel ils sont soudés : le contour
          // reste fermé, quitte à ce qu'ils s'allongent ou raccourcissent.
          const suit = (p: Pt) =>
            colle(p, wall.a) ? na : colle(p, wall.b) ? nb : p;
          return { ...w, a: suit(w.a), b: suit(w.b) };
        }),
        openings: st.openings.map((o) =>
          perceeDans(o, wall, st.walls) ? { ...o, a: tourne(o.a), b: tourne(o.b) } : o,
        ),
        dirty: true,
      });
    }),

    /** Donne au mur la longueur tapée : voir plus bas. */
    setWallLength: sansRienDefaire(suivreLesMurs<Parameters<ScanState['setWallLength']>>((id, length, opts) => {
      if (!sontFinis(length)) return;
      const st = get();
      const wall = st.walls.find((w) => w.id === id);
      if (!wall || length <= 0) return;
      const tapee = Math.min(length, MUR_MAX_M);
      /*
        LA COTE TAPÉE SE LIT SUR LA COTE AFFICHÉE — revue « Nadia » : le
        champ se pré-remplit de `longueurCotee` (intérieure sur un mur
        dessiné, ET sur un mur scanné dont la pièce se compte au nu), mais
        l'écart n'était repris que pour un mur dessiné. Sur un mur scanné,
        4,93 lu à l'intérieur s'appliquait comme 4,93 à l'axe : sept
        centimètres de faux. Quel que soit le mur, la différence entre l'axe
        et la cote affichée s'ajoute à ce qu'on a tapé.
      */
      if (opts) {
        const jeu = jeuDuNiveau(st, niveauDe(wall));
        length += segLength(wall) - longueurCotee(jeu.walls, wall, roomParts(jeu.walls, jeu.rooms));
      }
      length += repriseDeCote;
      /*
        NEUF CENT QUATRE-VINGT-DIX-NEUF MÈTRES.

        La saisie acceptait n'importe quel nombre : un doigt qui tape
        « 999 » au lieu de « 9,99 » — deux touches d'écart — envoyait un mur
        à un kilomètre, et tout le plan devenait un point à l'écran sans
        qu'on comprenne ce qu'on venait de faire. Le minimum était déjà
        borné plus bas (soixante centimètres) ; il manquait l'autre bout.

        Soixante mètres : trois fois la façade d'une maison, bien au-delà du
        plus grand hangar qu'on relèvera avec un téléphone. Au-delà, ce
        n'est plus une cote, c'est une faute de frappe.
      */
      length = Math.min(length, MUR_MAX_M);
      const cur = segLength(wall);
      if (cur < 1e-6) return;
      /*
        LE COIN DE GAUCHE — OU DU HAUT — NE BOUGE PAS. Revue « Hugo » : le
        bout qui bougeait était celui où le tracé finissait, donc le droit
        sur le mur du haut et le gauche sur le mur du bas. Comme « Cotes »
        de la pièce, le mur grandit vers la droite, ou vers le bas. Sauf si
        une pièce en devenait trop étroite (`autreCote`).
      */
      const horizontal = Math.abs(wall.b.x - wall.a.x) >= Math.abs(wall.b.z - wall.a.z);
      const aBouge = (horizontal ? wall.a.x > wall.b.x : wall.a.z > wall.b.z) !== (autreCote !== '');
      const fixe = aBouge ? wall.b : wall.a;
      const mobile = aBouge ? wall.a : wall.b;
      const u = { x: (mobile.x - fixe.x) / cur, z: (mobile.z - fixe.z) / cur };
      const delta = length - cur;
      if (Math.abs(delta) < 1e-6) return;
      // Comparé à ce que le scan a rendu, quand on l'a encore : le mur d'en face,
      // corrigé avant lui, a pu l'emmener déjà à la bonne cote.
      if (st.cleDuReleve && duReleve(id)) {
        const brut = st.passagesNatifs?.rendu?.walls.find((w) => w.id === id) ?? wall;
        noterCoteRetapee(st.cleDuReleve, id, segLength(brut), length);
      }
      /*
        LA COTE TAPÉE N'EST PAS AIMANTÉE, ET LA PIÈCE RESTE D'ÉQUERRE —
        revue « Hugo » : 6,05, 6,10, 5,92 redevenaient 6,00 (l'aimant du
        doigt, à vingt-cinq centimètres, s'appliquait à ce qu'on avait
        TAPÉ), et au-delà le mur d'en bout pivotait autour de son autre
        coin : la pièce n'était plus un rectangle, et « Cotes » disparaissait.

        Le mur d'en bout se DÉCALE de toute la différence, comme « Décaler »,
        et ce qui lui est accroché suit. Rien au bout : le bout libre
        s'allonge seul, exactement.
      */
      const n = niveauDe(wall);
      const but = { x: fixe.x + u.x * length, z: fixe.z + u.z * length };
      if (prolongerCeluiDessous(wall, fixe, but)) return;
      coteVisee = { fixe, but, tapee };
      const colle = (q: Pt) => Math.hypot(q.x - mobile.x, q.z - mobile.z) < 1e-3;
      const auBout = st.walls.find((w) => {
        if (w.id === id || w.type !== 'wall' || niveauDe(w) !== n) return false;
        if (!colle(w.a) && !colle(w.b)) return false;
        const lw = segLength(w) || 1;
        const v = { x: (w.b.x - w.a.x) / lw, z: (w.b.z - w.a.z) / lw };
        // Un prolongement dans l'alignement n'est pas un mur d'en bout.
        return Math.abs(u.x * v.z - u.z * v.x) > 0.5;
      });
      /*
        TOUTE LA LIGNE DU MUR D'EN BOUT SE DÉCALE — revue « Nadia » : sur
        l'exemple, 4,93 tapé au mur nord du séjour ne poussait que le premier
        tronçon du refend (de 0 à 3,60) ; le suivant partait en oblique de
        (4,93 ; 3,60) à (5,00 ; 4,20), la chambre s'élargissait en trapèze et
        un bout de mur de 7 cm naissait au pied. Un refend coupé aux
        jonctions reste UN mur : ses tronçons alignés et reliés bout à bout
        glissent ensemble, et chaque mur accroché à l'un de leurs bouts suit
        le long de sa propre ligne.
      */
      if (auBout) {
        const lb = segLength(auBout) || 1;
        const ub = { x: (auBout.b.x - auBout.a.x) / lb, z: (auBout.b.z - auBout.a.z) / lb };
        const surLaLigne = (q: Pt) => Math.abs((q.x - auBout.a.x) * ub.z - (q.z - auBout.a.z) * ub.x) < 1e-3;
        const memeBout = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z) < 1e-3;
        // Les tronçons alignés, reliés de proche en proche au mur d'en bout.
        const ligne = new Map<string, WallSeg>([[auBout.id, auBout]]);
        for (let grandit = true; grandit; ) {
          grandit = false;
          for (const w of st.walls) {
            if (ligne.has(w.id) || w.type !== 'wall' || niveauDe(w) !== n) continue;
            if (!surLaLigne(w.a) || !surLaLigne(w.b)) continue;
            const relie = [...ligne.values()].some(
              (l) => memeBout(w.a, l.a) || memeBout(w.a, l.b) || memeBout(w.b, l.a) || memeBout(w.b, l.b),
            );
            if (!relie) continue;
            ligne.set(w.id, w);
            grandit = true;
          }
        }
        /*
          LA VOISINE GARDE SA TAILLE ET SE POUSSE (choix 80), comme avec
          « Cotes ». Coincée, c'est l'ancienne règle, et l'app dit qui a changé.
        */
        const pose = pousserLaLigne(st, wall, new Set(ligne.keys()), mobile, u, delta, facon);
        if (pose) {
          pushHistory(`setWallLength:${id}`);
          aPousse = true;
          set({ ...pose, dirty: true });
          return;
        }
        if (ligne.size <= 1) {
          coteTenue = true;
          try {
            get().moveWall(auBout.id, u.x * delta, u.z * delta, false);
          } finally {
            coteTenue = false;
          }
          /*
            LE MUR TOUCHÉ PREND LA LONGUEUR TAPÉE, MÊME S'IL CONTINUE APRÈS
            LE T. Sur l'exemple, 4,00 tapé sur le refend de 3,60 : la cloison
            du bout se décalait, mais `moveWall` comblait les 40 cm avec un
            tronçon neuf (il ne sait pas quel mur on a touché), et le refend
            se relisait 3,60 — la saisie semblait refusée. Quand ce tronçon
            va exactement de l'ancien bout au nouveau, c'est le mur qui
            s'allonge, et le tronçon s'en va.

            Trois conditions. On ALLONGE : raccourcir, c'est l'affaire du
            geste. Les deux bordent LES MÊMES PIÈCES : sinon le tronçon sépare
            d'autres pièces que le mur, et les fondre en perdrait une. Et le
            tronçon SUIVANT dans l'alignement est plus long que l'écart : sinon
            le mur allongé se poserait par-dessus.
          */
          if (delta <= 0) return;
          const apres = get();
          const memes = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z) < 1e-4;
          const choisi = apres.walls.find((w) => w.id === id);
          // Le geste l'a déjà mené au but, ou l'a emporté ailleurs : rien à combler.
          if (!choisi || !memes(aBouge ? choisi.a : choisi.b, mobile)) return;
          const connus = new Set(st.walls.map((w) => w.id));
          const bordees = (wid: string) =>
            apres.rooms
              .filter((r) => (r.wallIds ?? []).includes(wid))
              .map((r) => r.id)
              .sort()
              .join('|');
          const rallonge = apres.walls.find(
            (w) =>
              !connus.has(w.id) &&
              ((memes(w.a, mobile) && memes(w.b, but)) || (memes(w.b, mobile) && memes(w.a, but))) &&
              bordees(w.id) === bordees(id),
          );
          if (!rallonge) return;
          const suivant = st.walls.find((w) => {
            if (w.id === id || w.type !== 'wall' || niveauDe(w) !== n || (!colle(w.a) && !colle(w.b))) return false;
            const lw = segLength(w) || 1;
            return Math.abs(((w.b.x - w.a.x) * u.z - (w.b.z - w.a.z) * u.x) / lw) < 0.02;
          });
          if (suivant && segLength(suivant) <= delta + 1e-3) return;
          // Pas de nouveau point de reprise : « Annuler » défait la saisie entière.
          set({
            walls: apres.walls
              .filter((w) => w.id !== rallonge.id)
              .map((w) => (w.id === id ? { ...w, [aBouge ? 'a' : 'b']: but } : w)),
            rooms: apres.rooms.map((r) =>
              r.wallIds?.includes(rallonge.id) ? { ...r, wallIds: r.wallIds.filter((x) => x !== rallonge.id) } : r,
            ),
          });
          return;
        }
        // D'ÉQUERRE À LA LIGNE : une cloison en biais poussait aussi le refend
        // le long de lui-même, et ses quatre coins s'ouvraient de quelques
        // millimètres — les surfaces des pièces passaient à « ≈ ».
        const pousse = delta * (u.z * ub.x - u.x * ub.z);
        const dx = -ub.z * pousse;
        const dz = ub.x * pousse;
        const bouts = [...ligne.values()].flatMap((l) => [l.a, l.b]);
        const surUnBout = (p: Pt) => bouts.some((q) => memeBout(p, q));
        const glisse = (p: Pt) => ({ x: p.x + dx, z: p.z + dz });
        // Le mur accroché glisse le long de SA ligne jusqu'à la nouvelle
        // ligne du refend (même règle que `moveWall`, revue « Karim »).
        const versLaLigne = (w: WallSeg, p: Pt): Pt => {
          const q = memeBout(w.a, p) ? w.b : w.a;
          const d1 = { x: p.x - q.x, z: p.z - q.z };
          const den = d1.x * ub.z - d1.z * ub.x;
          const l1 = Math.hypot(d1.x, d1.z);
          if (l1 < 1e-9 || Math.abs(den) < PRESQUE_ALIGNE * l1) return glisse(p);
          const o = glisse(auBout.a);
          const t = ((o.x - q.x) * ub.z - (o.z - q.z) * ub.x) / den;
          return { x: q.x + d1.x * t, z: q.z + d1.z * t };
        };
        // Les pièces de la ligne : un mur d'une autre pièce qui ne fait que
        // toucher un bout ne suit pas (revue « Sophie », `moveWall`).
        const pieces = new Set(
          st.rooms
            .filter((r) => niveauDe(r) === n && (r.wallIds ?? []).some((x) => ligne.has(x)))
            .map((r) => r.id),
        );
        const desPieces = (wid: string) => st.rooms.filter((r) => niveauDe(r) === n && (r.wallIds ?? []).includes(wid));
        const suit = (w: WallSeg) => {
          if (ligne.has(w.id) || w.type !== 'wall' || niveauDe(w) !== n) return false;
          if (surUnBout(w.a) === surUnBout(w.b)) return false;
          const siennes = desPieces(w.id);
          return pieces.size === 0 || siennes.length === 0 || siennes.some((r) => pieces.has(r.id));
        };
        /** Où va chaque nœud de la ligne : là où l'y rejoint le mur coté, sinon son voisin le plus d'équerre (voir `moveWall`). Pour TOUS ceux qui s'y touchent. */
        const deBiais = (w: WallSeg) => {
          const l = segLength(w) || 1;
          return Math.abs(((w.b.x - w.a.x) * ub.z - (w.b.z - w.a.z) * ub.x) / l);
        };
        const suiveurs = [wall, ...st.walls.filter((w) => w.id !== id).sort((v, w) => deBiais(w) - deBiais(v))].filter(suit);
        const auNoeud = (p: Pt): Pt => {
          const v = suiveurs.find((w) => memeBout(w.a, p) || memeBout(w.b, p));
          return v ? versLaLigne(v, p) : glisse(p);
        };
        pushHistory(`setWallLength:${id}`);
        set({
          walls: st.walls.map((w) => {
            if (ligne.has(w.id)) return { ...w, a: auNoeud(w.a), b: auNoeud(w.b) };
            if (niveauDe(w) !== n) return w;
            const aSuit = surUnBout(w.a);
            const bSuit = surUnBout(w.b);
            if (!aSuit && !bSuit) return w;
            const siennes = desPieces(w.id);
            if (pieces.size > 0 && siennes.length > 0 && !siennes.some((r) => pieces.has(r.id))) return w;
            return { ...w, a: aSuit ? auNoeud(w.a) : w.a, b: bSuit ? auNoeud(w.b) : w.b };
          }),
          // Les baies percées dans la ligne voyagent avec elle.
          openings: st.openings.map((o) => {
            if (niveauDe(o) !== n) return o;
            const lo = segLength(o) || 1;
            const parallele = Math.abs(((o.b.x - o.a.x) * ub.z - (o.b.z - o.a.z) * ub.x) / lo) < 0.05;
            const mid = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
            const dedans = [...ligne.values()].some((l) => pointOnSeg(mid, l.a, l.b).dist < 0.4);
            return parallele && dedans ? { ...o, a: glisse(o.a), b: glisse(o.b) } : o;
          }),
          dirty: true,
        });
        return;
      }
      pushHistory(`setWallLength:${id}`);
      const cible = { x: fixe.x + u.x * length, z: fixe.z + u.z * length };
      const apres = { ...wall, [aBouge ? 'a' : 'b']: cible } as WallSeg;
      set({
        walls: st.walls.map((w) => {
          if (w.id === id) return apres;
          if (niveauDe(w) !== n) return w;
          return { ...w, a: colle(w.a) ? cible : w.a, b: colle(w.b) ? cible : w.b };
        }),
        openings: st.openings.map((o) =>
          perceeDans(o, wall, st.walls) ? reporterOuverture(o, wall, apres, aBouge ? 'b' : 'a') : o,
        ),
        dirty: true,
      });
    }, 'tout', true),
    // Un mur libre ne sépare personne.
    (st, id) => (st.rooms.some((r) => r.wallIds?.includes(id)) ? niveauDe(st.walls.find((w) => w.id === id)) : null),
    (st, id, length) => {
      const mur = st.walls.find((w) => w.id === id)!;
      return longueurInchangee(length, st.openings.some((o) => perceeDans(o, mur, st.walls) && segLength(o) > length), pieceAMesurer(st, id));
    }),

    renameCurrent: (name) => {
      // Sans couper un émoji en deux (revue « Hugo »).
      const clean = couperLeNom(name.trim(), NOM_PLAN_MAX);
      if (!clean) return;
      set({ scanName: clean });
      // Le renommage est une action explicite : il s'enregistre seul,
      // sans emporter les modifications de plan en attente.
      const st = get();
      if (st.currentSaveId) {
        const saves = st.saves.map((s) =>
          s.id === st.currentSaveId ? { ...s, name: clean, updatedAt: Date.now() } : s,
        );
        set({ saves });
        persistSoon(saves);
        // Le compte garde le NOM avec le plan : un « Chantier Dupont »
        // renommé ici et resté « Sans titre » au coffre serait introuvable
        // après une réinstallation.
        deposerPlusTard(st.currentSaveId);
      } else if (st.walls.length > 0) {
        // Nommé, un plan pas encore gardé (l'exemple, un logement tout prêt) est à quelqu'un.
        set({ dirty: true });
      }
    },

    commitCurrent: () => {
      /*
        UN PLAN QUI N'A PAS ENCORE D'ENTRÉE S'EN VOIT CRÉER UNE.

        Trouvé en parcourant l'application comme un utilisateur qui la
        découvre : on choisit « Dessiner un plan », on pose un séjour, on
        touche « Enregistrer »… et rien n'est enregistré. `syncCurrent`
        recopie le plan courant DANS SON entrée de bibliothèque, et un plan
        dessiné n'en a jamais eu — la fonction sortait donc sans rien faire,
        puis le drapeau des modifications s'effaçait quand même.
        L'application affirmait que le travail était sauvé alors qu'il
        n'existait nulle part.

        C'est le défaut le plus cher de cette application — le seul qui
        coûte un déplacement. Seul un scan terminé créait une entrée, parce
        que lui s'auto-enregistre à la fin du relevé ; le plan tracé à la
        main n'avait pas son équivalent.

        ET C'EST ICI QUE LE PALIER GRATUIT SE CONSOMME, exactement pour la
        même raison qu'après un scan : « générer un plan, c'est en garder
        un ». La règle ne dépend pas du chemin — un plan tracé à la main est
        un plan. Un plan VIDE, lui, n'est rien : on ne débite pas l'essai de
        quelqu'un qui a seulement ouvert l'écran.
      */
      get().ecrireLesReperes();
      const st = get();
      if (!st.currentSaveId) {
        if (st.walls.length === 0) return;
        if (!dejaCompte) {
          useAccountStore.getState().noterPlanCree();
          dejaCompte = true;
        }
        const now = Date.now();
        const save: SavedScan = {
          id: marqueNeuve(),
          name: st.scanName || defaultName(new Date(now)),
          createdAt: now,
          updatedAt: now,
          modelPath: st.modelPath,
          rooms: st.rooms,
          walls: st.walls,
          openings: st.openings,
          objects: st.objects,
          fixtures: st.fixtures,
          photos: st.photos,
          ceiling: st.ceiling,
        notes: st.notes,
        mesures: st.mesures,
          existant: st.existant ?? undefined,
          reperes: st.reperes ?? undefined,
          north: st.north ?? undefined,
          client: st.client || undefined,
          address: st.address || undefined,
          devis: st.devis ?? undefined,
        };
        const saves = [save, ...st.saves];
        usePannes.getState().suivreLePlan(cleDuPlanOuvert(st), save.id);
        set({ saves, currentSaveId: save.id, dirty: false });
        persistSoon(saves);
        savedDepth = history.length;
      signatureEnregistree = signatureHorsHistoire();
        // Le plan monte au compte comme n'importe quel enregistrement.
        deposerPlusTard(save.id);
        // Enregistré : le brouillon n'a plus rien à protéger — voir plus bas.
        get().ecrireBrouillon();
        return;
      }
      // Le plan rangé pour douze heures n'avait rien coûté : c'est
      // maintenant qu'on le garde, maintenant qu'il compte.
      if (
        !dejaCompte &&
        st.saves.find((x) => x.id === st.currentSaveId)?.supprimeLe
      ) {
        useAccountStore.getState().noterPlanCree();
        dejaCompte = true;
      }
      syncCurrent();
      savedDepth = history.length;
      signatureEnregistree = signatureHorsHistoire();
      set({ dirty: false });
      /*
        LE FILET SE REPLIE SUR-LE-CHAMP, pas au prochain tour de minuterie.

        La fenêtre de trente secondes était un piège : on enregistre, on
        ferme l'app — et le brouillon d'AVANT l'enregistrement traîne sur le
        disque. Au prochain démarrage, l'accueil proposait de « reprendre »
        un relevé déjà rangé. `ecrireBrouillon` sait déjà faire : un plan
        enregistré tel quel efface sa clé.
      */
      get().ecrireBrouillon();
    },

    mettreDeCote: () => {
      if (!get().dirty) return 'rien';
      get().ecrireLesReperes();
      const st = get();
      const now = Date.now();
      const jusqua = now + GARDE_NON_ENREGISTRE_MS;
      const entree = st.currentSaveId
        ? st.saves.find((x) => x.id === st.currentSaveId)
        : undefined;
      let saves: SavedScan[];
      let sorte: 'nouveau' | 'retouche';
      if (!entree) {
        // Un plan vide n'est rien : il n'y a rien à garder.
        if (st.walls.length === 0) return 'rien';
        const neuf: SavedScan = {
          ...contenuCourant(),
          id: marqueNeuve(),
          name: st.scanName || defaultName(new Date(now)),
          createdAt: now,
          updatedAt: now,
          existant: st.existant ?? undefined,
          supprimeLe: jusqua,
        };
        saves = [neuf, ...st.saves];
        usePannes.getState().suivreLePlan(cleDuPlanOuvert(st), neuf.id);
        set({ currentSaveId: neuf.id });
        sorte = 'nouveau';
      } else if (entree.supprimeLe) {
        /*
          UN PLAN DÉJÀ GARDÉ DOUZE HEURES, ROUVERT PUIS LAISSÉ : il prend ce
          qu'on vient d'y faire, et son délai repart de maintenant — on l'a
          touché, il n'est pas oublié.
        */
        saves = st.saves.map((x) =>
          x.id === entree.id
            ? {
                ...x,
                ...contenuCourant(),
                existant: st.existant ?? undefined,
                updatedAt: now,
                supprimeLe: jusqua,
              }
            : x,
        );
        sorte = 'nouveau';
      } else {
        const plan: ContenuDuPlan = {
          ...contenuCourant(),
          existant: st.existant ?? undefined,
        };
        saves = st.saves.map((x) =>
          x.id === entree.id ? { ...x, retouche: { at: now, jusqua, plan } } : x,
        );
        sorte = 'retouche';
      }
      set({ saves, dirty: false });
      persistSoon(saves);
      savedDepth = history.length;
      signatureEnregistree = signatureHorsHistoire();
      // Rangé : le filet des trente secondes n'a plus rien à tenir.
      get().ecrireBrouillon();
      return sorte;
    },

    enregistrerAuto: () => {
      const st = get();
      if (!st.dirty || st.walls.length === 0) return false;
      // L'exemple et les logements tout prêts aussi : tels quels, ils ne sont
      // jamais « modifiés » et ne laissent rien ; touchés, ils sont à quelqu'un.
      get().commitCurrent();
      return !get().dirty;
    },

    photoDuPlan: () => {
      const st = get();
      const etat = Object.fromEntries(CLES_DU_PLAN.map((k) => [k, st[k]])) as PhotoDuPlan['etat'];
      return { etat, history: [...history], avenir: [...avenir], savedDepth, signatureEnregistree };
    },

    remettreLePlan: (p) => {
      history.splice(0, history.length, ...p.history);
      avenir.splice(0, avenir.length, ...p.avenir);
      lastKey = '';
      // Gardé à côté du plan enregistré, il reste « à enregistrer » (comme `openSave`).
      const entree = get().saves.find((x) => x.id === p.etat.currentSaveId);
      const enAttente = !!entree?.retouche || !!entree?.supprimeLe;
      savedDepth = enAttente ? -1 : p.savedDepth;
      signatureEnregistree = p.signatureEnregistree;
      if (entree) dejaCompte = !entree.supprimeLe;
      set({ ...p.etat, dirty: p.etat.dirty || enAttente, canUndo: history.length > 0, canRedo: avenir.length > 0 });
      trierDeCote();
      // Le filet portait l'autre relevé.
      get().ecrireBrouillon();
    },

    enregistrerRetouche: (id) => {
      const st = get();
      const entree = st.saves.find((x) => x.id === id);
      if (!entree?.retouche) return;
      const plan = entree.retouche.plan;
      const saves = st.saves.map((x) =>
        x.id === id
          ? { ...x, ...plan, retouche: undefined, updatedAt: Date.now() }
          : x,
      );
      set({ saves });
      persistSoon(saves);
      deposerPlusTard(id);
    },

    jeterRetouche: (id) => {
      const st = get();
      if (!st.saves.some((x) => x.id === id && x.retouche)) return;
      const saves = st.saves.map((x) =>
        x.id === id ? { ...x, retouche: undefined } : x,
      );
      set({ saves });
      persistSoon(saves);
    },

    garderLePlan: (id) => {
      const st = get();
      if (!st.saves.some((x) => x.id === id && x.supprimeLe)) return;
      // Garder un plan, c'est en créer un : il compte comme tel.
      useAccountStore.getState().noterPlanCree();
      if (st.currentSaveId === id) dejaCompte = true;
      const saves = st.saves.map((x) =>
        x.id === id ? { ...x, supprimeLe: undefined, updatedAt: Date.now() } : x,
      );
      set({ saves });
      persistSoon(saves);
      deposerPlusTard(id);
    },

    purgerLesEchus: (heure) => {
      let st = get();
      const maintenant = heure ?? Date.now();
      // Une heure dictée n'est pas l'horloge du téléphone : elle ne se juge pas.
      if (heure === undefined) {
        const saves = echeancesRecalees(st.saves, maintenant);
        if (saves?.some((x, i) => x !== st.saves[i])) {
          set({ saves });
          persistSoon(saves);
          // Et l'on fait le ménage quand même : ouverte une fois par semaine,
          // l'app verrait un saut à chaque fois et ne jetterait jamais rien.
          st = get();
        }
        retenirLHeure(maintenant);
      }
      // Le plan qu'on a sous les yeux ne s'efface pas sous le doigt.
      const ouvert = st.screen === 'result' ? st.currentSaveId : null;
      const partis = st.saves.filter(
        (x) =>
          (x.id !== ouvert && !!x.supprimeLe && x.supprimeLe <= maintenant) ||
          // La corbeille se vide seule au bout de 30 jours.
          (!!x.corbeille && x.corbeille + CORBEILLE_MS <= maintenant),
      );
      /*
        LES MODIFICATIONS D'UN PLAN ENREGISTRÉ NE S'EFFACENT JAMAIS SEULES —
        revue « Agathe ». Elles partaient au bout de douze heures, sans un
        mot : en mode Électricité, tout ce qui suit le scan en est (les
        prises, les pièces scannées en plus, les étages), et une journée de
        pose s'effaçait entre le vendredi et le lundi. Elles attendent qu'on
        les enregistre ou qu'on les abandonne — c'est tout.
      */
      // `deleteSave` fait aussi le ménage des photos et du modèle 3D.
      for (const x of partis) get().deleteSave(x.id);
      return partis.length;
    },

    /*
      LA NATURE SE CHOISIT A LA POSE, et elle apporte ses cotes.

      Relevé du chantier : « ça devrait proposer directement si on veut une
      porte, une fenêtre, etc. » Le menu du mur posait une baie, toujours, et
      il fallait ensuite quatre gestes — ouvrir le bandeau, entrer dans les
      réglages de la menuiserie, déclarer la nature, recoter — pour obtenir
      une porte. Le plan restait couvert de trous entre-temps.

      Le paramètre est facultatif : `addOpening(mur)` continue de poser une
      baie, comme le geste d'avant.
    */
    addOpening: (wallId, nature = 'opening', ici, sinonACote = false) => {
      const st = get();
      const wall = st.walls.find((w) => w.id === wallId);
      // Rien à poser : pas d'entrée d'historique non plus, sinon l'annulation
      // suivante ne défait rien et se lit comme un geste raté.
      if (!wall) return;
      // Une nature seule garde les cotes d'avant ; un modèle apporte les siennes.
      const modele = nature === 'door' || nature === 'window' || nature === 'opening' ? null : ficheDe(nature);
      const cotes = modele ?? { ...COTES_MENUISERIE[nature as 'door' | 'window' | 'opening'], type: nature as 'door' | 'window' | 'opening' };
      /*
        OÙ ELLE TIENT, ET DE QUELLE LARGEUR : voir `placeDeLaPose`. Entre deux
        vrais murs et deux voisines, jamais plus étroite qu'un passage ; aucune
        place, rien ne se pose, et l'écran dit pourquoi (`motDeLaPlace`).
      */
      const pose = placeDeLaPose(wall, st.walls, st.openings, cotes, { ici, aCote: sinonACote, rooms: st.rooms });
      if (!pose.ok) return;
      pushHistory('addOpening');
      const base = wall.yCenter - wall.height / 2;
      // Le mur borne aussi la hauteur, avec son allège.
      const allege = Math.min(cotes.allege, Math.max(0, wall.height - 0.4));
      const h = Math.min(modele?.cle === 'hublot' ? pose.largeur : cotes.hauteur, wall.height - allege);
      const opening: WallSeg = {
        id: numeroNeuf('op'),
        ...(modele ? sansVides(champsDuModele(modele.cle)) : {}),
        type: cotes.type,
        ...(pose.pivot ? { pivot: pose.pivot } : {}),
        ...(pose.versExterieur ? { versExterieur: true } : {}),
        roomId: pieceDuMur(wall, st.rooms),
        /*
          À L'ÉTAGE DE SON MUR — revue « Léa » : sans niveau, une fenêtre
          posée au premier se rangeait au rez-de-chaussée, invisible à
          l'étage, déduite des murs du bas dans le métré.
        */
        ...(niveauDe(wall) !== NIVEAU_RDC ? { niveau: niveauDe(wall) } : {}),
        a: pose.a,
        b: pose.b,
        height: h,
        yCenter: base + allege + h / 2,
      };
      set({ openings: [...st.openings, opening], dirty: true });
      ouverturePosee = { id: opening.id, reprise: history[history.length - 1] };
      return opening.id;
    },

    coterOuverture: sansTraceSiRien<Parameters<ScanState['coterOuverture']>>((id, s) => {
      if (!sontFinis(s.largeur, s.hauteur, s.depuis)) return;
      const st = get();
      const o = st.openings.find((x) => x.id === id);
      if (!o) return;
      // Sur SON étage, entre ses voisines : voir `ouvertureMesuree`.
      const mesuree = ouvertureMesuree(o, st.walls, st.openings, s);
      const cote = mesuree && { a: mesuree.a, b: mesuree.b, height: mesuree.height, yCenter: mesuree.yCenter };
      // La garde AVANT le point de reprise : voir `annulerunefois`.
      if (!cote) return;
      // Ses cotes juste après la pose : le même geste (voir `ouverturePosee`).
      const memePose =
        ouverturePosee?.id === id &&
        ouverturePosee.reprise !== undefined &&
        history[history.length - 1] === ouverturePosee.reprise;
      ouverturePosee = null;
      if (!memePose) pushHistory('coterOuverture');
      const neuve = { ...o, ...cote };
      const [m0, m1] = [o, neuve].map((x) => ({ x: (x.a.x + x.b.x) / 2, z: (x.a.z + x.b.z) / 2 }));
      const reglee = avecRegles(
        neuve,
        // La largeur demandée, pas celle que le mur a laissée ; la place, quand son bord a vraiment bougé.
        ...(Math.abs(s.largeur - segLength(o)) > 0.006 ? (['largeur'] as const) : []),
        ...(Math.hypot(m0.x - m1.x, m0.z - m1.z) > Math.abs(segLength(o) - segLength(neuve)) / 2 + 0.006 ? (['place'] as const) : []),
      );
      set({ openings: st.openings.map((x) => (x.id === id ? reglee : x)), dirty: true });
      rangerSiBesoin(id, Math.abs(s.largeur - segLength(o)) > 0.006 ? { voulue: s.largeur } : {});
    }),

    setTeintePorte: (id, hex) => {
      const st = get();
      if (!st.openings.some((o) => o.id === id)) return;
      pushHistory('teintePorte');
      set({
        openings: st.openings.map((o) => {
          if (o.id !== id) return o;
          const neuf = { ...o };
          if (hex) neuf.teintePorte = hex;
          else delete neuf.teintePorte;
          return neuf;
        }),
        dirty: true,
      });
    },

    setFacadeDePlacard: (id, facade) => {
      const st = get();
      if (!st.openings.some((o) => o.id === id && o.placard)) return;
      pushHistory('facade');
      set({ openings: st.openings.map((o) => (o.id === id ? sansVides({ ...o, ...facade, choisie: true }) : o)), dirty: true });
    },

    toggleDetecteurOuverture: (id) => {
      const st = get();
      if (!st.openings.some((o) => o.id === id)) return;
      pushHistory('detecteurOuverture');
      set({
        openings: st.openings.map((o) => {
          if (o.id !== id) return o;
          const neuf = { ...o };
          if (o.detecteur) delete neuf.detecteur;
          else neuf.detecteur = true;
          return neuf;
        }),
        dirty: true,
      });
    },

    setVolet: (ids, genre) => {
      const vises = new Set(ids);
      pushHistory('volet');
      set({
        openings: get().openings.map((o) => {
          if (!vises.has(o.id)) return o;
          const neuf = { ...o };
          delete neuf.volet;
          return genre ? { ...neuf, volet: genre } : neuf;
        }),
        dirty: true,
      });
    },

    toggleCoffre: (id, hauteur) => {
      const st = get();
      const o = st.openings.find((x) => x.id === id);
      if (!o) return;
      pushHistory('coffre');
      const neuf = hauteur ?? (o.coffre ? undefined : COFFRE_H);
      set({
        openings: st.openings.map((x) => {
          if (x.id !== id) return x;
          // Posé ou retiré à la main : le scan n'a plus rien à demander sur cette baie.
          const baie = { ...x, coffre: neuf };
          delete baie.coffrePropose;
          if (neuf) delete baie.coffreRefuse;
          else baie.coffreRefuse = true;
          return baie;
        }),
        dirty: true,
      });
    },

    repondreCoffre: (id, oui) => {
      const st = get();
      if (!st.openings.some((x) => x.id === id && x.coffrePropose)) return;
      pushHistory('coffre');
      set({ openings: st.openings.map((x) => (x.id === id ? repondreAuCoffre(x, oui) : x)), dirty: true });
    },

    resizeOpening: sansTraceSiRien<Parameters<ScanState['resizeOpening']>>((id, width, height) => {
      const st = get();
      const o = st.openings.find((x) => x.id === id);
      if (!o) return;
      pushHistory(`opening:${id}`);
      const len = segLength(o) || 1;
      const voulue = (v: number | undefined): v is number => v !== undefined && Number.isFinite(v);
      // L'allège ne bouge pas : c'est le linteau qui monte ou descend, jamais
      // au-delà du haut du mur qui la porte (revue « Malik »).
      const base = o.yCenter - o.height / 2;
      const plafond = hauteurMaxDe(o, st.walls);
      const place = placeDeLOuverture(o, st.walls, st.openings);
      // Un hublot est rond : sa hauteur suit sa largeur, et l'inverse.
      const rond = estRond(o);
      const demandee = voulue(width) ? width : rond && voulue(height) ? height : undefined;
      const largeur =
        demandee === undefined
          ? len
          : Math.min(Math.max(rond ? 0.2 : 0.1, demandee), largeurMaxDe(o, st.walls, st.openings));
      const h = rond ? largeur : voulue(height) ? Math.max(0.2, Math.min(plafond, height)) : o.height;
      /*
        ÉLARGIE, ELLE RESTE DANS SON MUR, et elle y prend tout ce qu'il donne :
        son axe glisse pour qu'elle tienne (voir `elargie`). Sans mur, autour du sien.
      */
      const bouts =
        demandee === undefined
          ? { a: o.a, b: o.b }
          : elargie(o, place ?? { mur: o, de: -Infinity, a: Infinity, largeurMax: Infinity }, largeur);
      const neuve: WallSeg = { ...o, ...bouts, height: h, yCenter: base + h / 2 };
      set({
        openings: st.openings.map((x) => (x.id === id ? avecRegles(neuve, ...(demandee === undefined || pareille(o, neuve) ? [] : (['largeur'] as const))) : x)),
        dirty: true,
      });
      if (demandee !== undefined) rangerSiBesoin(id, { voulue: demandee });
    }),

    /*
      REPLACER UNE OUVERTURE SUR SON MUR.

      Le bandeau donnait la largeur, la hauteur, le coffre et la fermeture —
      rien pour la BOUGER. Or `resizeOpening` travaille autour du MILIEU :
      élargir une porte l'ouvre symétriquement, elle ne se décale jamais.
      Une porte posée à trente centimètres du bon endroit ne pouvait donc
      que se supprimer et se reposer, en reperdant sa hauteur, son type et
      son coffre.

      ON REÇOIT LA COTE DU BORD, PAS DU MILIEU. Personne ne mesure jusqu'à
      l'axe d'une porte : on mesure jusqu'à son tableau, mètre posé contre
      le mur de refend. Le magasin fait la conversion, une fois, ici.
    */
    moveOpening: sansTraceSiRien<Parameters<ScanState['moveOpening']>>((id, bord) => {
      if (!sontFinis(bord)) return;
      const st = get();
      const o = st.openings.find((x) => x.id === id);
      if (!o) return;
      /*
        ELLE RESTE DANS SON MUR, ET S'ARRÊTE CONTRE SA VOISINE, contre le nu du
        refend — agent testeur PLAN 2D : poussée sur la fenêtre d'à côté, la
        porte-fenêtre se posait PAR-DESSUS. Sa largeur, elle, ne change jamais.
      */
      const place = placeDeLOuverture(o, st.walls, st.openings);
      if (!place) return;
      const { mur, de, a } = place;
      const L = segLength(mur);
      const l = segLength(o);
      if (L <= 0 || l <= 0) return;
      const u = { x: (mur.b.x - mur.a.x) / L, z: (mur.b.z - mur.a.z) / L };
      const d0 = Math.min(Math.max(bord, de), Math.max(de, a - l));
      const en = (k: number): Pt => ({ x: mur.a.x + u.x * k, z: mur.a.z + u.z * k });
      const sens = (o.b.x - o.a.x) * u.x + (o.b.z - o.a.z) * u.z >= 0;
      pushHistory(`opening:${id}`);
      const pose = sens ? { a: en(d0), b: en(d0 + l) } : { a: en(d0 + l), b: en(d0) };
      set({ openings: st.openings.map((x) => (x.id === id ? (pareille(x, { ...x, ...pose }) ? x : avecRegles({ ...x, ...pose }, 'place')) : x)), dirty: true });
      rangerSiBesoin(id);
    }),

    /*
      AU DOIGT, D'UN BOUT DU MUR À L'AUTRE, ET D'UN MUR À L'AUTRE — relevé du
      patron (01/01/2027) : « vérifier dans tous les cas possibles que tout est
      bien faisable ». Une porte posée sur le mauvais mur se retirait et se
      reposait, en reperdant son modèle, sa teinte et ses mesures.
    */
    deplacerOuverture: sansTraceSiRien<Parameters<ScanState['deplacerOuverture']>, ReturnType<ScanState['deplacerOuverture']>>((id, cible, franc = false) => {
      const st = get();
      const o = st.openings.find((x) => x.id === id);
      if (!o || !sontFinis(cible.x, cible.z)) return null;
      const va = placeDuDeplacement(o, st.walls, st.openings, cible, st.rooms, { franc });
      if (!va) return null;
      const { a, b, yCenter, roomId, pivot, versExterieur, mur } = va.pose;
      const bouge = Math.hypot(a.x - o.a.x, a.z - o.a.z) > 1e-6 || Math.hypot(b.x - o.b.x, b.z - o.b.z) > 1e-6;
      const cede = pivot !== undefined && pivot !== o.pivot && o.regles?.includes('cote');
      // Le lâcher l'écrit une fois (`atterrir`) : chaque glisser a son « Annuler ».
      pushHistory('deplacerOuverture');
      // Le mur que l'iPhone lui connaissait n'est peut-être plus le sien.
      const neuve: WallSeg = {
        ...(o.parentId === mur.id ? o : sans(o, 'parentId')),
        a,
        b,
        yCenter,
        ...(roomId ? { roomId } : {}),
        ...(pivot ? { pivot } : {}),
        ...(versExterieur !== undefined ? { versExterieur } : {}),
      };
      set({ openings: st.openings.map((x) => (x.id === id ? (bouge ? avecRegles(neuve, 'place') : neuve) : x)), dirty: true });
      const rendu = bouge ? rendreLesAcces(st.openings, id) : null;
      if (bouge && !va.refus) rangerSiBesoin(id);
      return motDuDeplacement(va.refus ?? va.pose) ?? rendu ?? (cede ? 'Pour se ranger, elle passe de l’autre côté.' : null);
    }),

    /*
      LE SENS D'OUVERTURE, CORRIGÉ À LA MAIN.

      Le plan devine le battant, et il se trompe une fois sur deux : une
      porte réelle pivote du côté que le menuisier a choisi. Pour un
      électricien ce n'est pas un détail de trait — l'interrupteur se pose
      du côté de la POIGNÉE, jamais du côté des paumelles, et une porte
      dessinée à l'envers envoie percer derrière le battant.

      DEUX GESTES, PAS UN. Le bord du pivot et la pièce vers laquelle le
      vantail s'ouvre sont deux questions indépendantes ; un bouton unique
      faisant le tour des quatre combinaisons obligerait à appuyer trois
      fois pour revenir à la bonne.
    */
    flipBattant: (id, quoi) => {
      const st = get();
      const o = st.openings.find((x) => x.id === id);
      // Une fenêtre ne dessine pas de battant : un réglage invisible est un
      // réglage qu'on croit raté.
      if (!o || o.type !== 'door') return;
      /*
        PAS DE MUR DE L'AUTRE CÔTÉ : elle reste où elle se range, et on le dit ;
        changer puis revenir laissait un « Annuler » pour rien.
      */
      const neuve: WallSeg =
        quoi === 'pivot'
          ? avecRegles({ ...o, pivot: (o.pivot ?? 'a') === 'a' ? 'b' : 'a' }, 'cote')
          : avecRegles({ ...o, versExterieur: !o.versExterieur }, 'sens');
      const r = coulisse(o) ? rangerLaPorte(neuve, st.walls, st.openings, st.rooms, { largeurFixe: true }) : null;
      if (r?.change.includes(quoi === 'pivot' ? 'cote' : 'sens')) {
        const mot = quoi === 'pivot' ? 'Pas assez de mur de l’autre côté pour la ranger.' : 'Pas assez de mur sur l’autre face pour la ranger.';
        return void set({ adaptee: { id, mot, rienDeFait: true } });
      }
      pushHistory(`battant:${id}:${quoi}`);
      set({ openings: st.openings.map((x) => (x.id === id ? neuve : x)), dirty: true });
      rangerSiBesoin(id);
    },

    /*
      L'ALLÈGE, RÉGLÉE À LA MAIN.

      Le plan la COTE déjà — sur l'élévation du mur et sur le jambage gauche
      du dossier — parce que c'est elle qui décide d'une prise sous fenêtre
      ou d'un convecteur. Elle était la seule cote de menuiserie qu'on
      pouvait lire sans pouvoir la corriger : `resizeOpening` la tient
      expressément fixe, ce qui est le bon réflexe quand on retaille une
      baie, et une impasse quand le scan l'a posée dix centimètres trop
      haut.

      ON DÉPLACE, ON NE ROGNE PAS : une fenêtre remontée de dix centimètres
      reste une fenêtre de la même taille. Régler l'allège en mangeant la
      hauteur donnerait deux gestes qui se défont l'un l'autre.
    */
    setAllege: (id, h) => {
      if (!sontFinis(h)) return;
      const st = get();
      const o = st.openings.find((x) => x.id === id);
      // Une porte a le sol pour allège, par définition : un réglage qui ne
      // peut valoir que zéro est un réglage qu'on croit raté.
      if (!o || o.type === 'door') return;
      /*
        ELLE RESTE DANS SON MUR.

        Poussée au-delà, la menuiserie sortirait par le plafond : la 3D la
        découperait hors maçonnerie et le métré compterait une pose
        impossible. On s'arrête au linteau — et le chiffre relu après coup
        dit la vérité, ce qu'un refus muet ne ferait pas.
      */
      const { sol, hauteur: plafond } = murPorteurDe(o, st.walls);
      // `h` se compte DEPUIS LE SOL DU MUR — c'est ce que l'électricien
      // mesure, mètre posé sur le plancher, et pas la cote dans le repère
      // du scan (voir `murPorteurDe`).
      const base =
        sol + Math.min(Math.max(0, h), Math.max(0, plafond - o.height));
      pushHistory(`allege:${id}`);
      set({
        openings: st.openings.map((x) =>
          x.id === id ? { ...x, yCenter: base + x.height / 2 } : x,
        ),
        dirty: true,
      });
    },

    /*
      CE QU'EST UNE OUVERTURE — et pourquoi ça ne s'invente pas.

      Une ouverture posée à la main sortait toujours en BAIE : le bandeau
      donnait sa largeur, sa hauteur, sa position, son coffre, jamais ce
      qu'elle EST. Un plan tracé sans scanner ne comportait donc ni porte ni
      fenêtre, rien que des trous — et les deux réglages qui dépendent de la
      nature (le sens du battant, l'allège) s'offraient à une ouverture qui
      n'y avait pas droit, sans que personne puisse la lui donner.

      LA NATURE COMMANDE LES COTES, donc on les ajuste en la déclarant :

        — une PORTE part du sol. Une porte à soixante centimètres du
          plancher n'existe pas, et garder l'ancienne allège produirait une
          menuiserie qu'aucun contrôle ne rattraperait ;

        — une FENÊTRE a une allège. Posée au sol, elle prend la cote la plus
          courante — 95 cm — plutôt que de rester une baie qui s'appelle
          fenêtre. Celle qui en avait déjà une la garde : c'est un relevé,
          on ne le remplace pas par une valeur de catalogue.
    */
    setOpeningType: (id, type) => {
      const st = get();
      const o = st.openings.find((x) => x.id === id);
      // Une façade de placard « déclarée porte » change de nature, même si
      // son type était déjà « door ».
      if (!o || (o.type === type && !o.placard)) return;
      pushHistory(`nature:${id}`);
      const base = o.yCenter - o.height / 2;
      // Le SOL DU MUR, pas le zéro du repère : voir `murPorteurDe`.
      const { sol, hauteur: plafond } = murPorteurDe(o, st.walls.filter((w) => niveauDe(w) === niveauDe(o)));
      let nouvelleBase = base;
      if (type === 'door') nouvelleBase = sol;
      /*
        UNE PORTE-FENÊTRE RESTE AU SOL — revue « Amandine » : la porte-fenêtre
        que RoomPlan avait prise pour une porte, corrigée en « fenêtre »,
        remontait à 35 cm du sol, posée sur une allège qu'elle n'a pas. Une
        baie de la hauteur d'une porte qui part du sol reste au sol.
      */
      else if (type === 'window' && base - sol < 0.05 && o.height < 1.8) {
        // Bornée au mur : sur un mur bas, une baie haute ne peut pas
        // remonter de 95 cm sans sortir par le plafond.
        nouvelleBase =
          sol + Math.max(0, Math.min(COTES_MENUISERIE.window.allege, plafond - o.height));
      }
      set({
        openings: st.openings.map((x) =>
          x.id === id
            ? {
                ...x,
                type,
                yCenter: nouvelleBase + x.height / 2,
                // Une PORTE déclarée n'est plus un passage qu'on traverse (revue « Camille »).
                ...(type !== 'opening' ? { open: undefined } : {}),
                // Corrigée à la main, ce n'est plus une porte de garage, ni
                // une façade de placard.
                garage: undefined,
                placard: undefined,
                panneaux: undefined,
                miroir: undefined,
                battant: undefined,
                // Un vantail ne dépasse pas un mètre (voir `portesDoubles`).
                vantaux: type === 'door' && segLength(x) > 1.05 ? (2 as const) : undefined,
                choisie: true,
                // Un modèle de porte ne survit pas à une fenêtre.
                modele: undefined,
                // Une porte n'a pas de volets.
                ...(type !== 'window' ? { volet: undefined } : {}),
              }
            : x,
        ),
        dirty: true,
      });
    },

    /*
      CHANGER DE MODÈLE NE CHANGE PAS SA LARGEUR. L'ouverture est là, mesurée :
      une porte de 78 qui devient vitrée reste à 78, et à sa hauteur. Entre une
      fenêtre et une porte, c'est le HAUT qui reste : la fenêtre de la chambre
      devenue porte faisait 1,20 m de haut, et la porte devenue fenêtre montait
      au plafond. Un hublot est rond.
    */
    choisirLaPorte: (id, cle) => {
      dansLeMemeModele = true;
      try {
        get().setModeleOuverture(id, cle);
      } finally {
        dansLeMemeModele = false;
      }
      const { openings } = get();
      const o = openings.find((x) => x.id === id);
      if (!o) return null;
      // Personne n'a encore mesuré cette porte : elle prend la largeur de son modèle, dans le même geste.
      const plan = planDuNiveau();
      // La façade d'un placard a déjà pris sa largeur (voir `setModeleOuverture`) : rien n'est raboté, rien à en dire.
      if (enFacade(plan, o, cle)) return null;
      const place = o.regles?.includes('largeur') ? null : porteALaLargeur(plan, o, ficheDe(cle).largeur);
      if (place) set({ openings: openings.map((x) => (x.id === id ? { ...x, ...place } : x)), dirty: true });
      rangerSiBesoin(id, { auMieux: true });
      return segLength(get().openings.find((x) => x.id === id)!);
    },

    setModeleOuverture: (id, cle) => {
      const st = get();
      const o = st.openings.find((x) => x.id === id);
      if (!o) return;
      const murs = st.walls.filter((w) => niveauDe(w) === niveauDe(o));
      const { sol, hauteur: plafond } = murPorteurDe(o, murs);
      if (modeleDe(o, sol) === cle) return;
      pushHistory(`nature:${id}`);
      const f = ficheDe(cle);
      const avant = o.yCenter - o.height / 2;
      const haut = Math.min(avant + o.height - sol, plafond);
      const auSol = avant - sol < 0.05;
      let height = o.height;
      let base = avant;
      if (cle === 'hublot') {
        height = Math.min(segLength(o), plafond);
        base = sol + Math.max(0, Math.min(auSol ? Math.min(f.allege, haut - height) : avant - sol, plafond - height));
      } else if (f.allege === 0) {
        base = sol;
        // Le haut reste ; sous 1,90 m on n'y passe pas, et le modèle donne sa hauteur.
        if (!auSol || o.type === 'window') height = haut >= 1.9 ? haut : Math.min(f.hauteur, plafond);
      } else if (auSol) {
        // Elle prend l'allège de son modèle, sous le même linteau.
        const allege = Math.max(0, Math.min(f.allege, haut - 0.4));
        height = haut - allege;
        base = sol + allege;
      }
      const neuf: WallSeg = {
        ...o,
        ...champsDuModele(cle),
        choisie: true,
        // Deux vantaux qui battaient deviennent deux vantaux qui glissent.
        ...((cle === 'coulissante' || cle === 'galandage') && aDeuxVantaux(o) ? { vantaux: 2 as const, pivot: undefined } : {}),
        // Elle se range du côté où le mur a de la place, pas dans le refend.
        ...((cle === 'coulissante' || cle === 'galandage') && !coulisse(o) && !aDeuxVantaux(o) ? { pivot: coteLibre(o, murs, st.openings) } : {}),
        // Une porte garde sa teinte, le blanc d'office compris : on a changé son
        // modèle, pas sa couleur. Le modèle ne donne la sienne qu'à ce qui n'en avait pas.
        teintePorte: f.type !== 'door' ? undefined : o.type === 'door' ? o.teintePorte : f.teinte,
        open: undefined,
        height,
        yCenter: base + height / 2,
      };
      /*
        UNE FENÊTRE DE 60 DEVENUE PORTE S'ÉLARGIT JUSQU'AU PASSAGE : on n'y
        entrait pas. C'est la seule largeur qu'un modèle change.
      */
      if (f.type !== 'window' && o.type === 'window' && segLength(neuf) < PASSAGE_MIN) {
        const place = placeDeLOuverture(neuf, st.walls, st.openings);
        if (place) Object.assign(neuf, elargie(neuf, place, PASSAGE_MIN));
      }
      // Deux vantaux devant un placard en couvrent toute la largeur, pas celle de la porte qu'ils remplacent.
      const jeu = planDuNiveau();
      if (enFacade(jeu, neuf, cle)) Object.assign(neuf, porteALaLargeur(jeu, neuf, Infinity));
      // Un hublot, une porte n'ont pas de volets : ils s'en vont, au lieu d'attendre cachés.
      if (neuf.volet && !voletsPossibles(neuf, sol).includes(neuf.volet)) delete neuf.volet;
      // Le côté d'une charnière n'est pas celui où l'on se range : ce réglage-là ne passe pas de l'une à l'autre.
      if (coulisse(o) !== coulisse(neuf) && neuf.regles) neuf.regles = neuf.regles.filter((x) => x === 'place' || x === 'largeur' || x === 'modele');
      set({ openings: st.openings.map((x) => (x.id === id ? avecRegles(neuf, 'modele') : x)), dirty: true });
      if (!dansLeMemeModele) rangerSiBesoin(id, { auMieux: true });
    },

    /*
      DUPLIQUER UNE MENUISERIE — agent testeur PLAN 2D, un manque : une
      façade à trois fenêtres identiques se posait trois fois, avec trois
      fois ses cotes à taper. La copie garde la nature, la largeur, la
      hauteur et l'allège ; elle se pose dans la place libre la plus proche
      sur le même mur, à 60 cm de trumeau si la place le permet.
    */
    dupliquerOuverture: (id) => {
      const st = get();
      const o = st.openings.find((x) => x.id === id);
      const place = o && copieDOuverture(o, st.walls, st.openings, st.rooms);
      if (!o || !place?.ok) return null;
      const { a, b, yCenter, roomId, pivot } = place;
      pushHistory('dupliquerOuverture');
      const copie: WallSeg = { ...sans(o, 'parentId'), id: numeroNeuf('op'), a, b, yCenter, ...(roomId ? { roomId } : {}), ...(pivot ? { pivot } : {}) };
      // Ses cotes sont celles de l'original ; sa place et son côté, l'app vient de les choisir.
      if (copie.regles) copie.regles = copie.regles.filter((x) => x === 'largeur');
      set({ openings: [...st.openings, copie], dirty: true });
      rangerSiBesoin(copie.id, { fixe: true });
      return copie.id;
    },

    removeOpening: (id) => {
      pushHistory('removeOpening');
      set({
        openings: get().openings.filter((o) => o.id !== id),
        dirty: true,
      });
    },

    addObject: sansTraceSiRien<Parameters<ScanState['addObject']>, string>(aLaTailleQuiTient((choisi, x, z, degage, vu) => {
      const st = get();
      /*
        UNE TÊTE DE LIT EST CELLE DU LIT, UNE CRÉDENCE CELLE DE LA CUISINE : choisies
        là où il y en a un, elles l'habillent (voir `compagnons`). C'est lui qu'on
        rend : ses réglages s'ouvrent, et le même « Annuler » la retire.
      */
      if (choisi.key === 'teteLit' || choisi.key === 'credence') {
        const la = jeuDuNiveau(st, st.niveauCourant);
        const piece = roomParts(la.walls, la.rooms).find((p) => pointInPolygon({ x, z }, p.surface?.pts ?? []))?.roomId;
        const habille = aHabiller(choisi.key, la.objects.filter((o) => roomOf(o) === piece && !estVerrouille(o)), { x, z }, !degage);
        if (habille) {
          if (habille.valeur) get().reglerMeuble(habille.id, habille.cle, habille.valeur);
          return habille.id;
        }
      }
      pushHistory('addObject');
      const id = numeroNeuf('mb');
      // Le meuble RETIENT sa pièce dès la pose. Sans ça, il n'appartenait à
      // rien : c'est le point visé qui décidait, à chaque image, des murs
      // qui devaient l'arrêter — et dès que le doigt sortait de la pièce,
      // plus aucun mur ne le retenait. Il traversait donc la cloison au
      // moment précis où on cherchait à l'y plaquer.
      // La pièce du niveau qu'on regarde (revue « Léa » : le lit de l'étage allait au séjour du bas).
      const ici = jeuDuNiveau(st, st.niveauCourant);
      const accueil = roomParts(ici.walls, ici.rooms).find((p) =>
        pointInPolygon({ x, z }, p.surface?.pts ?? []),
      );
      /*
        LE RIDEAU, LA PAROI, LE TAPIS VONT À LEUR DOUCHE, touchés au catalogue ou
        lâchés dessus : la même place, à sa largeur. Lâchés au doigt, ils se posaient
        en travers et dépassaient de quatre-vingts centimètres.
      */
      const duLieu = accueil ? ici.objects.filter((o) => roomOf(o) === accueil.roomId) : [];
      const bain = bainQuiAttend(choisi.key, duLieu, { x, z }, !degage);
      if (bain) degage = true;
      const item = bain ? aLaTailleDuBain(choisi, [bain]) : choisi;
      const leSol = solDe(ici.walls.length > 0 ? ici.walls : st.walls);
      // Aux teintes de sa pièce, si elle a une ambiance.
      const neuf = accorderALaPiece({
            id,
            category: item.category,
            width: item.w,
            depth: item.d,
            height: item.h,
            roomId: accueil?.roomId,
            // La référence voyage avec le meuble : c'est elle qui
            // spécialise la silhouette 3D et sa matière.
            modele: item.key,
            matiere: item.matiere,
            // Un meuble sur mesure garde le nom qu'on lui a donné.
            ...(item.key === SUR_MESURE ? { nom: item.label } : {}),
            ...(sAdosse(item.key) || seFixeAuMur(item.key) ? { capAuto: true } : {}),
            // Sur LE sol du scan, pas sur l'altitude zéro : ARKit place le
            // plancher où il l'a trouvé, souvent un demi-mètre plus bas, et
            // le meuble se retrouvait sinon suspendu en l'air.
            transform: catalogTransform(sePose(item.key) ? { ...item, base: 0 } : item, x, z, leSol),
          }, st.rooms);
      const assis = bain && poserSurSonBain(neuf, bain, duLieu, lieuDesBains(st));
      if (assis) {
        set({ objects: [...st.objects, assis], dirty: true });
        return id;
      }
      /*
        UN PETIT OBJET VA SUR UN MEUBLE — lâché dessus, il s'y pose ; choisi d'un
        appui, il va à celui qui l'attend dans la pièce (voir `posesSurMeubles`).
        Sans meuble pour lui, il est au sol, d'où il se glisse.
      */
      if (sePose(item.key)) {
        const la = degage
          ? surLeMeubleQuiLAttend(neuf, { x, z }, ici.objects.filter((o) => roomOf(o) === roomOf(neuf)), leSol, vu)
          : auPointSurUnMeuble(neuf, { x, z }, ici.objects, leSol, undefined, true);
        if (la?.sur) {
          set({ objects: [...st.objects, la.objet], dirty: true });
          return id;
        }
      }
      set({ objects: [...st.objects, neuf], dirty: true });
      /*
        UN MEUBLE POSÉ NE S'EMPILE PAS — revue « Théo » : six appuis brefs
        dans le séjour posaient six meubles au même point, quinze
        chevauchements. S'il y a déjà des meubles dans la pièce, il se range
        aussitôt, comme au lâcher, sous le même « Annuler » que la pose.
      */
      /*
        AU MUR, CE QUI SE FIXE AU MUR — agent testeur MEUBLES : le meuble
        haut, la télévision, le tableau, le radiateur arrivaient au milieu de
        la pièce, en l'air. Ils viennent au mur le plus proche du point visé,
        dos au nu (voir `seFixeAuMur`, `contreLeMurLePlusProche`).
      */
      /*
        ET CE QUI S'ADOSSE, LÂCHÉ PRÈS D'UN MUR — peaufinage MEUBLES : le lit,
        l'armoire, le canapé, le lave-linge viennent dos au mur proche, sans
        se poser devant une porte (voir `adosserAuMurProche`). Lâchés au
        milieu de la pièce, ils restent où on les a mis, d'aplomb avec ses
        murs (une pièce relevée de biais les recevait de travers).
      */
      const mural = seFixeAuMur(item.key);
      // Posés sur un îlot, la plaque ou l'évier sont pour lui : même s'il touche
      // un mur par un bout, ils n'iront pas s'y adosser.
      const surUnIlot = st.objects.some((o) => {
        if (o.modele !== 'ilot' && o.modele !== 'ilotRepas') return false;
        const [dx, dz] = [x - o.transform[12], z - o.transform[14]];
        return (
          Math.abs(dx * o.transform[0] + dz * o.transform[2]) < o.width / 2 &&
          Math.abs(dx * o.transform[8] + dz * o.transform[10]) < o.depth / 2
        );
      });
      let auMur = !accueil
        ? null
        : mural
          ? contreLeMurLePlusProche({ x, z }, { width: item.w, depth: item.d }, accueil.walls, accueil.labelAt)
          : surUnIlot
          ? null
          : adosserAuMurProche(
              item.key,
              { x, z },
              { width: item.w, depth: item.d },
              accueil.walls,
              accueil.labelAt,
              ici.openings,
            );
      const meublee = !!accueil && st.objects.some((o) => o.roomId === accueil.roomId);
      const boite = () => {
        const moi = get().objects.find((o) => o.id === id)!;
        return { width: item.w, depth: item.d, y0: moi.transform[13] - item.h / 2, y1: moi.transform[13] + item.h / 2 };
      };
      const voisins = () => {
        const salle = st.rooms.find((r) => r.id === accueil?.roomId);
        const enCuisine = estCuisine(salle?.name ?? '', salle?.kind);
        return st.objects
          .filter((o) => roomOf(o) === accueil?.roomId)
          .map((o) => ({
            cx: o.transform[12],
            cz: o.transform[14],
            width: o.width,
            depth: o.depth,
            yaw: Math.atan2(o.transform[2], o.transform[0]),
            y0: o.transform[13] - o.height / 2,
            y1: o.transform[13] + o.height / 2,
            cuisine: estDeLaCuisine(o, enCuisine),
          }));
      };
      /*
        CHOISI D'UN APPUI, IL VA DOS AU MUR, À UNE PLACE LIBRE — tour 7 (voir
        `placeDosAuMur`). Lâché au doigt, il reste où on l'a mis.
      */
      const adosse =
        degage && !mural && accueil?.surface
          ? placeDosAuMur(
              item.key,
              { x, z },
              boite(),
              { walls: accueil.walls, contour: accueil.surface.pts },
              ici.walls,
              voisins(),
              ici.openings,
              [
                ...zonesDesBattants(battantsDesPortes(ici.openings, ici.walls, ici.rooms)),
                ...ici.openings.filter((o) => o.type !== 'window' && !bat(o)).map((o) => seuilDeLaBaie(o)),
              ],
            )
          : null;
      /*
        LE BON SENS DE LA POSE — T2 créé de zéro au banc, 01/01/2027 : la table
        arrivait sur le canapé, le meuble TV au milieu du séjour, le chevet
        derrière la porte. Ce qui va avec un autre meuble, ou loin des murs, se
        cherche par `poseMeubles` ; l'adossé garde sa place si rien n'y cloche.
        ET TOUT LE RESTE AUSSI : un grand vase, un vélo d'appartement, un portant
        arrivaient au milieu de la pièce, au pied du lit, en plein passage.
      */
      const aMeubler =
        degage && accueil && !surUnIlot && (!mural || seCherche(item.key))
          ? pieceAMeubler(ici, accueil, st.objects.filter((o) => roomOf(o) === accueil.roomId), solDesMurs(ici.walls))
          : null;
      const article = articleDe(item);
      const juste = (p: { centre: Pt; yaw: number } | null) =>
        !!p && juger(aMeubler!, poseDe(article, { x: p.centre.x, z: p.centre.z, yaw: p.yaw })).length === 0;
      const sensee = aMeubler && (item.category !== 'tapis' || item.key === 'tapisBain') && (!sAdosse(item.key) || seCherche(item.key) || !juste(adosse)) ? placerMeuble(aMeubler, article, { pres: { x, z } }) : null;
      const choisie = sensee ? { centre: { x: sensee.x, z: sensee.z }, yaw: sensee.yaw } : adosse;
      if (choisie) auMur = choisie;
      /*
        UN MURAL SE RANGE LE LONG DES MURS, PAS VERS LA PIÈCE (voir
        `placeLibreAuMur`). Sa place prise, il va à la plus proche ; ailleurs
        qu'à l'endroit visé, il évite aussi portes et fenêtres, que personne
        ne lui a demandé de couvrir. Sans place, il garde la sienne, au mur.
      */
      if (mural && auMur && !choisie && meublee && accueil?.surface) {
        const [emprise, autour] = [boite(), voisins()];
        const vise = auMur.centre;
        const libre = (baies: WallSeg[]) =>
          placeLibreAuMur(vise, emprise, accueil.walls, ici.walls, accueil.surface!.pts, autour, baies);
        const surPlace = libre([]);
        const tient = surPlace && Math.hypot(surPlace.centre.x - vise.x, surPlace.centre.z - vise.z) < 0.15;
        auMur = (tient ? surPlace : libre(item.key === 'rideaux' ? [] : ici.openings)) ?? auMur;
      }
      const axe = !auMur && accueil ? axeDeLaPiece(accueil.walls) : 0;
      const cap = auMur ? auMur.yaw : axe;
      if (auMur || axe) {
        const centre = auMur ? auMur.centre : { x, z };
        set({ objects: get().objects.map((o) => (o.id === id ? auPoint(o, { ...centre, yaw: cap }) : o)) });
      }
      const pose = auMur ? auMur.centre : { x, z };
      if (meublee && !choisie && !(mural && auMur)) {
        get().rangerMeuble(id, pose.x, pose.z, undefined, true);
      }
      /*
        PAS DANS LE BATTANT D'UNE PORTE — tour 3 : posé d'un appui, le meuble
        va au milieu de la pièce, et il y gênait une porte une fois sur
        quatre. On cherche à côté, au plus près ; sans place, il reste au
        milieu et le plan le signale. Lâché au doigt, il reste où on l'a mis.
      */
      if (degage && accueil && !auMur) {
        const battants = battantsDesPortes(ici.openings, ici.walls, ici.rooms);
        const sol = solDesMurs(ici.walls);
        const moi = () => get().objects.find((o) => o.id === id)!;
        const gene = () => meublesQuiBloquent(battants, [moi()], sol).size > 0;
        if (battants.length > 0 && gene()) {
          const avant = get().objects;
          let trouve = false;
          for (let r = 0.15; r <= 1.5 && !trouve; r += 0.15) {
            for (let k = 0; k < 8 && !trouve; k++) {
              const a = (k * Math.PI) / 4;
              const p = { x: x + r * Math.cos(a), z: z + r * Math.sin(a) };
              if (!pointInPolygon(p, accueil.surface?.pts ?? [])) continue;
              set({ objects: avant });
              get().rangerMeuble(id, p.x, p.z, undefined, true);
              const m = moi();
              trouve =
                !gene() &&
                m.roomId === accueil.roomId &&
                Math.hypot(m.transform[12] - p.x, m.transform[14] - p.z) < 0.02;
            }
          }
          if (!trouve) set({ objects: avant });
        }
      }
      /*
        IL RESTE DANS LA PIÈCE QU'ON REGARDE, ou il n'est pas posé. Plus de place
        à son goût, il tombait où le rangement le poussait : un canapé en U dans
        la salle d'eau, à cheval sur la façade ; un billard sur le canapé. On
        cherche donc la place qui RESTE (`placeQuiReste`), et s'il n'y en a pas,
        on le dit. Posé sur un îlot, il est pour lui.
      */
      if (accueil?.surface && !surUnIlot) {
        const sol = solDesMurs(ici.walls);
        const salle = pieceAMeubler(ici, accueil, st.objects.filter((o) => roomOf(o) === accueil.roomId), sol);
        const moi = get().objects.find((o) => o.id === id)!;
        const auMurSeul = degage && !choisie && auMurOuRien(item.key);
        if (salle && (auMurSeul || moi.roomId !== accueil.roomId || neTientPas(salle, meublePose(moi, sol)))) {
          const chercher = (ou: PieceAMeubler) => placeQuiReste(ou, article, { x, z }, axeDeLaPiece(accueil.walls), { adosse: sAdosse(item.key), mural: mural || auMurSeul });
          const place = chercher(salle);
          if (!place) {
            set({ objects: st.objects });
            const nom = roomParts(ici.walls, ici.rooms).length > 1 && st.rooms.find((r) => r.id === accueil.roomId)?.name;
            refusDeLaPose = chercher({ ...salle, meubles: [] }) ? plusDePlaceDansLaPiece(nom || '') : tropGrandPourLaPiece(nom || '');
            return '';
          }
          set({ objects: get().objects.map((o) => (o.id === id ? { ...auPoint(o, place), roomId: accueil.roomId } : o)) });
        }
      }
      return id;
    })),

    mettreAuMur: (objet) => get().mettreTousAuMur([objet]),

    mettreTousAuMur: (objets, retires = []) => {
      if (objets.some((o) => ![o.width, o.depth, o.height, ...o.transform].every(Number.isFinite))) return;
      const { objects } = get();
      const neufs = new Map(objets.map((o) => [o.id, o]));
      const partent = new Set(retires);
      const touches = objects.filter((o) => neufs.has(o.id) || partent.has(o.id));
      if (touches.some(estVerrouille) || (neufs.size === 0 && touches.length === 0)) return;
      pushHistory('mettreAuMur');
      const connus = new Set(objects.map((o) => o.id));
      faceAuMur = true;
      try {
        set({
          objects: [...objects.filter((o) => !partent.has(o.id) || neufs.has(o.id)).map((o) => neufs.get(o.id) ?? o), ...objets.filter((o) => !connus.has(o.id))],
          dirty: true,
        });
      } finally {
        faceAuMur = false;
      }
    },

    setMeridienne: (id, cote) => {
      const st = get();
      const o = st.objects.find((x) => x.id === id);
      if (!o) return;
      const autres = (o.attributes ?? []).filter((a) => !/^(SofaType|SofaAngle):/i.test(a));
      pushHistory(`meridienne:${id}`);
      set({
        objects: st.objects.map((x) =>
          x.id === id ? { ...x, attributes: [...autres, 'SofaType:lShaped', `SofaAngle:${cote}`] } : x,
        ),
        dirty: true,
      });
    },

    reglerMeuble: sansTraceSiRien<Parameters<ScanState['reglerMeuble']>>((id, cle, valeur) => {
      const o = get().objects.find((x) => x.id === id);
      if (!o) return;
      const r = appliquerLeReglage(o, cle, valeur);
      const retaille = Math.abs(r.width - o.width) > 1e-4 || Math.abs(r.depth - o.depth) > 1e-4;
      const rehausse = Math.abs(r.height - o.height) > 1e-4 || Math.abs(r.dessous) > 1e-4;
      const memes = (r.attributes.join(',') === (o.attributes ?? []).join(',')) && !r.sansTeinte && (r.modele ?? o.modele) === o.modele;
      if (memes && !retaille && !rehausse) return;
      // Verrouillé, il garde sa place et ses cotes ; sa housse se change encore, comme sa couleur.
      if (estVerrouille(o) && (retaille || rehausse)) return;
      pushHistory(`regler-${id}`);
      const avant = suiteDuGeste;
      suiteDuGeste = true;
      try {
        /*
          CE QUI TIENT AU MUR Y RESTE : plus mince ou plus profond, il change du
          côté de la pièce. Le milieu recule ou avance de la moitié de l'écart.
        */
        const recul = o.modele && (seFixeAuMur(o.modele) || sAdosse(o.modele)) ? (o.depth - r.depth) / 2 : 0;
        set({
          objects: get().objects.map((x) => {
            if (x.id !== id) return x;
            const t = [...x.transform];
            t[12] += t[8] * recul;
            t[14] += t[10] * recul;
            const neuf: ObjectData = { ...x, ...(r.modele ? { modele: r.modele } : {}), attributes: r.attributes, transform: t };
            if (r.attributes.length === 0) delete neuf.attributes;
            if (r.sansTeinte) delete neuf.teinte;
            // Son choix passe aussi devant la teinte de l'ambiance, qui le recouvrait.
            if (neuf.accord && laTeinteCouvre(neuf.modele, cle)) neuf.accord = null;
            return neuf;
          }),
          dirty: true,
        });
        // La crédence court derrière toute la cuisine : l'évier, la plaque et le four disent la même.
        if (cle === 'Credence' && o.modele !== 'credence') {
          const dite = precision(r.attributes, 'Credence') ?? null;
          set({ objects: get().objects.map((x) => (x.id !== id && roomOf(x) === roomOf(o) && aUneCredence(x) ? { ...x, attributes: avecPrecision(x.attributes, 'Credence', dite) } : x)) });
        }
        if (rehausse) get().setObjectHeight(id, r.height, Math.max(0, o.transform[13] - o.height / 2 + r.dessous - solDesMurs(get().walls)));
        if (retaille) get().resizeObject(id, r.width, r.depth);
      } finally {
        suiteDuGeste = avant;
      }
    }),

    rotateObject: sansTraceSiRien<Parameters<ScanState['rotateObject']>>((id, quarts = 1) => {
      const avant = get().objects.find((x) => x.id === id);
      if (!avant || estVerrouille(avant)) return;
      const ici = { x: avant.transform[12], z: avant.transform[14] };
      const ancre = ancresDeRotation.get(id);
      const depart =
        ancre && Math.hypot(ancre.apres.x - ici.x, ancre.apres.z - ici.z) < 1e-4 ? ancre.depart : ici;
      // Ses chaises aussi reviennent où elles étaient au quatrième quart, si personne n'y a touché entre-temps.
      const tablee =
        ancre?.tablee && depart === ancre.depart && ancre.posees.every((c) => get().objects.includes(c))
          ? ancre.tablee
          : tableeDe(avant, get().objects);
      pushHistory(`rotate:${id}`);
      /*
        LE QUART DE TOUR RETOMBE D'APLOMB AVEC LES MURS — peaufinage MEUBLES :
        un meuble relevé de 3° de travers gardait son travers à chaque quart
        de tour. Il se recale sur l'axe de sa pièce (`capSurLesMurs`).
      */
      const saPiece = avant.roomId
        ? roomParts(get().walls, get().rooms).find((p) => p.roomId === avant.roomId)
        : undefined;
      const axe = saPiece ? axeDeLaPiece(saPiece.walls) : null;
      set({
        objects: get().objects.map((o) => {
          if (o.id !== id) return o;
          const t = [...o.transform];
          const brut = Math.atan2(t[2], t[0]);
          const yaw = axe === null ? brut + (Math.PI / 2) * quarts : capSurLesMurs(brut, quarts, axe);
          const cos = Math.cos(yaw);
          const sin = Math.sin(yaw);
          t[0] = cos;
          t[2] = sin;
          t[8] = -sin;
          t[10] = cos;
          // Tourné à la main : plus aucun mur ne le retournera.
          return { ...o, transform: t, capAuto: undefined };
        }),
        dirty: true,
      });
      /*
        TOURNÉ, IL SE RANGE — revue « Théo » : un canapé plaqué au mur qu'on
        faisait pivoter entrait de 53 à 66 cm dans la maçonnerie. Le quart de
        tour finit comme un glisser, sous la même annulation.
      */
      const siennes = (tablee?.chaises ?? []).map((c) => c.id);
      get().rangerMeuble(id, depart.x, depart.z, `rotate:${id}`, false, siennes);
      get().suivreLaTable(tablee, `rotate:${id}`);
      const o = get().objects.find((x) => x.id === id);
      if (o)
        ancresDeRotation.set(id, {
          depart,
          apres: { x: o.transform[12], z: o.transform[14] },
          tablee,
          posees: get().objects.filter((x) => siennes.includes(x.id)),
        });
    }),

    setObjectYaw: sansTraceSiRien<Parameters<ScanState['setObjectYaw']>>((id, yaw) => {
      if (!sontFinis(yaw) || estVerrouille(get().objects.find((o) => o.id === id))) return;
      const tablee = tableeDe(get().objects.find((o) => o.id === id), get().objects);
      pushHistory(`yaw:${id}`);
      set({
        // Tourné à la main : plus aucun mur ne le retournera.
        objects: get().objects.map((o) => (o.id === id ? { ...(meubleTourne(o, yaw) ?? o), capAuto: undefined } : o)),
        dirty: true,
      });
      get().suivreLaTable(tablee, `yaw:${id}`);
    }),

    suivreLaTable: sansTraceSiRien<Parameters<ScanState['suivreLaTable']>>((tablee, cle) => {
      const st = get();
      const table = tablee && st.objects.find((o) => o.id === tablee.table.id);
      if (!tablee || !table) return;
      const { walls } = jeuDuNiveau(st, niveauDe(st.rooms.find((r) => r.id === table.roomId)) ?? st.niveauCourant);
      const la = new Map(emmenerLesChaises(tablee, table, walls, facesDesMurs(walls), st.objects).map((c) => [c.id, c]));
      pushHistory(cle);
      set({ objects: st.objects.map((o) => la.get(o.id) ?? o), dirty: true });
    }),

    /**
     * POSE D'UN COUP tout ce que « Normes auto » a calculé.
     *
     * Un seul pas d'historique : c'est UN geste pour l'électricien, même s'il
     * ajoute quinze appareils. Devoir annuler quinze fois serait une punition.
     */
    poserDAuto: (fixtures, ceiling, liens = [], changes = []) => {
      if (fixtures.length === 0 && ceiling.length === 0 && liens.length === 0) return;
      pushHistory('normesAuto');
      const st = get();
      // Les points déjà posés qu'on relie, dans le même « Annuler » (peaufinage ÉLECTRICITÉ).
      const relier = <T extends CeilingFixture | Fixture>(c: T): T => ({ ...c, ...liensApres(c, liens) });
      set({
        fixtures: [...st.fixtures.map((f) => changes.find((c) => c.id === f.id) ?? f), ...fixtures].map(relier),
        ceiling: [...st.ceiling, ...ceiling].map(relier),
        dirty: true,
      });
    },

    poserEclairage: (pose) => {
      if (pose.retirer.length + pose.ceiling.length + pose.fixtures.length === 0) return;
      pushHistory('eclairage');
      const st = get();
      set({ ...avecLaPose(st, { ...pose, ceiling: pose.ceiling.map(poseeParLApp), fixtures: pose.fixtures.map(poseeParLApp) }), dirty: true });
    },

    poserMeubles: (pose) => {
      const st = get();
      if (!pose.ajouter.length && !st.objects.some((o) => pose.retirer.includes(o.id))) return;
      pushHistory('idees-meubles');
      set({
        objects: avecCesMeubles(st.objects, {
          ...pose,
          ajouter: pose.ajouter.map((o) => accorderALaPiece({ ...o, id: numeroNeuf('mb') }, st.rooms)),
        }),
        dirty: true,
      });
    },

    retirerLampes: (ids) => {
      const st = get();
      if (![...st.ceiling, ...st.fixtures].some((x) => ids.includes(x.id))) return;
      pushHistory('retirerLampes');
      set({ ...avecLaPose(st, sansCesLampes(st, ids)), dirty: true });
    },

    reglerLuminaires: (reglages, cle) => {
      const st = get();
      const change = <T extends { id: string; luminaire?: Luminaire }>(x: T): T =>
        reglages[x.id] ? { ...x, luminaire: reglages[x.id] } : x;
      if (![...st.ceiling, ...st.fixtures].some((x) => reglages[x.id])) return;
      pushHistory(cle ? `luminaire:${cle}:${Object.keys(reglages)[0]}` : 'luminaire');
      set({ ceiling: st.ceiling.map(change), fixtures: st.fixtures.map(change), dirty: true });
    },

    panne: null,
    oublierPanne: () => set({ panne: null }),

    placeRendue: null,
    oublierPlaceRendue: () => set({ placeRendue: null }),

    dupliquerMeuble: sansTraceSiRien<Parameters<ScanState['dupliquerMeuble']>, string | null>((id, vu) => copieQuiLeDit(() => copierUnMeuble(id, vu)) ?? copierAilleurs(id)),

    ecarterDesBaies: (ids) => {
      const st = get();
      let objets = st.objects;
      for (const id of ids) {
        const o = objets.find((x) => x.id === id);
        const etage = (x: { niveau?: number }) => niveauDe(x) === niveauDe(st.rooms.find((r) => r.id === o?.roomId));
        const la = o && !estVerrouille(o) && aCoteDeLaBaie(st.walls.filter(etage), st.openings.filter(etage), duMemeEtage({ ...st, objects: objets }, o), o, solSous(st, o));
        if (!la) return false;
        objets = objets.map((x) => (x.id === id ? la : x));
      }
      set({ objects: objets, dirty: true });
      return true;
    },

    dupliquerMeubles: sansTraceSiRien<Parameters<ScanState['dupliquerMeubles']>, string[]>((ids, vu = () => true) => copieQuiLeDit(() => {
      const st = get();
      // Ce qui va avec un meuble choisi vient avec lui, choisi ou non ; la crédence, sur la longueur des meubles choisis.
      const choisis = new Set(ids.flatMap((id) => avecSesChaises(id, st.objects)));
      const suivent = new Set(st.objects.filter((o) => choisis.has(o.id)).flatMap((o) => ceQuiVaAvec(o, duMemeEtage(st, o)).map((x) => x.id)).filter((id) => !choisis.has(id)));
      const credences = saCredence(st.objects.filter((o) => choisis.has(o.id)), st.objects).filter((o) => suivent.has(o.id));
      for (const id of suivent) choisis.add(id);
      const porteur = (o: ObjectData) => porteurDe(o, duMemeEtage(st, o), solSous(st, o));
      // La lampe d'un chevet choisi vient avec lui : choisie elle aussi, elle ne se copie pas deux fois.
      const vient = (o: ObjectData): boolean => {
        const p = porteur(o);
        return !!p && (choisis.has(p.id) || vient(p));
      };
      const chefs = st.objects.filter((o) => choisis.has(o.id) && sontFinis(o.transform[12], o.transform[14]) && !vient(o));
      if (chefs.length === 0) return [];
      pushHistory(`copieMeubles:+${numeroNeuf('mb')}`);
      const avant = suiteDuGeste;
      suiteDuGeste = true;
      try {
        // Un petit objet choisi sans son meuble se pose, comme copié seul : il n'a pas à garder sa place dans l'ensemble.
        const enBloc = chefs.filter((o) => !seraPosee(st, o));
        const neufs: string[] = [];
        const seuls = chefs.filter((o) => !enBloc.includes(o)).map((o) => o.id);
        for (const roomId of new Set(enBloc.map((o) => o.roomId))) {
          const siens = enBloc.filter((o) => o.roomId === roomId).map((o) => credences.find((c) => c.id === o.id) ?? o);
          const copies = siens.length > 1 ? copierLeBloc(siens, vu) : null;
          // Pas la place pour l'ensemble : chacun à côté du sien, une table avec ses chaises.
          if (copies) neufs.push(...copies);
          else {
            const suite = new Set(siens.flatMap((o) => ceQuiVaAvec(o, st.objects).map((x) => x.id)));
            seuls.push(...sansLesChaises(siens.map((o) => o.id), st.objects).filter((id) => !suite.has(id)));
          }
        }
        for (const id of seuls) {
          const copie = copierUnMeuble(id, vu);
          if (copie) neufs.push(copie);
        }
        return neufs;
      } finally {
        suiteDuGeste = avant;
      }
    })),

    /*
      REMPLACER UN MEUBLE — agent testeur MEUBLES : RoomPlan prend un frigo
      pour un « rangement », un bureau pour une « table », et rien ne
      permettait de le corriger sauf retirer le meuble puis en reposer un
      autre au jugé — perdant sa place exacte, son orientation et ses cotes
      relevées. On garde la place et le sens ; la nature, le modèle 3D et le
      nom viennent du catalogue. Les cotes : celles du relevé pour un meuble
      scanné (c'est la mesure), celles du catalogue sinon (et son dessous :
      un meuble bas remplacé par un meuble haut monte au mur).
    */
    remplacerMeuble: (id, voulu, tour) => {
      const st = get();
      const o = st.objects.find((x) => x.id === id);
      if (!o || !sontFinis(o.transform[12], o.transform[14])) return;
      const releve = !o.modele;
      if (tour === undefined && !releve && !essaiABlanc) {
        const place = leBainQuiTient(id, voulu);
        if (place) {
          get().remplacerMeuble(id, place.item, place.tour);
          if (place.item !== voulu) direPlusCourte(place.item.w);
          return;
        }
      }
      const item = voulu;
      const deja = new Set(mordusPar(st, id).map((x) => x.id));
      pushHistory(`remplacer:${id}`);
      const t = [...(tour ? meubleTourne(o, Math.atan2(o.transform[2], o.transform[0]) + tour)! : o).transform];
      let { width, depth, height } = o;
      if (!releve) {
        const jeu = jeuDuNiveau(st, niveauDe(st.rooms.find((r) => r.id === o.roomId)) ?? st.niveauCourant);
        width = item.w;
        depth = item.d;
        height = item.h;
        // Un petit objet pour un autre, sur le même meuble ; sinon au sol, d'où il se glisse.
        const dessous = o.transform[13] - o.height / 2;
        const pose = sePose(item.key) && porteurDe(o, duMemeEtage(st, o), solSous(st, o));
        t[13] = (pose ? dessous : solDe(jeu.walls.length > 0 ? jeu.walls : st.walls) + (sePose(item.key) ? 0 : item.base ?? 0)) + item.h / 2;
      }
      // Le nom et les cotes de référence de l'ancien meuble ne le suivent pas.
      const reste: ObjectData = { ...o };
      delete reste.nom;
      delete reste.devine;
      delete reste.baseWidth;
      delete reste.baseDepth;
      const neuf: ObjectData = {
        ...reste,
        category: item.category,
        modele: item.key,
        ...(item.matiere ? { matiere: item.matiere } : {}),
        ...(item.key === SUR_MESURE ? { nom: item.label } : {}),
        // La méridienne n'a de sens que pour un canapé.
        attributes: sansLesChoix(item.category === 'sofa' ? o.attributes : (o.attributes ?? []).filter((a) => !/^Sofa/i.test(a))),
        width,
        depth,
        height,
        transform: t,
      };
      // Un lit pour un autre garde la tête qu'on lui a choisie.
      const tete = teteQuiReste(o, item);
      if (tete) {
        neuf.attributes = tete.attributes;
        neuf.height = tete.height;
        neuf.transform = t.map((v, i) => (i === 13 ? v - height / 2 + tete.height / 2 : v));
      }
      // La teinte d'une ambiance va avec la sorte de meuble : un canapé devenu table prend le bois.
      const accorde = neuf.accord ? accorderALaPiece(sans(neuf, 'accord') as ObjectData, st.rooms) : accorderALaPiece(neuf, st.rooms);
      set({ objects: st.objects.map((x) => (x.id === id ? accorde : x)), dirty: true });
      // Aux cotes du catalogue, il se range sous le même « Annuler ». Un meuble
      // relevé garde ses cotes : sa place est la mesure, il ne bouge pas.
      if (releve) return;
      // Une table pour une autre : les chaises se replacent autour. Pour un lit, elles restent.
      const tablee = neuf.category === 'table' ? tableeDe(o, st.objects) : null;
      get().rangerMeuble(id, t[12], t[14], undefined, true, tablee?.chaises.map((c) => c.id));
      get().suivreLaTable(tablee, `remplacer:${id}`);
      if (!essaiABlanc) direSurQuoiIlDepasse(get().objects.find((x) => x.id === id)!, mordusPar(get(), id).filter((x) => !deja.has(x.id)));
    },

    removeObject: (id) => {
      pushHistory('removeObject');
      set({ objects: get().objects.filter((o) => o.id !== id), dirty: true });
    },

    verrouillerMeuble: (id, verrou) => {
      const o = get().objects.find((x) => x.id === id);
      if (!o || estVerrouille(o) === verrou) return;
      pushHistory(`verrou:${id}`);
      set({
        objects: get().objects.map((x) => {
          if (x.id !== id) return x;
          if (verrou) return { ...x, verrou: true };
          const libre: ObjectData & { verrou?: boolean } = { ...x };
          delete libre.verrou;
          return libre;
        }),
        dirty: true,
      });
    },

    alignerMeubles: sansTraceSiRien<Parameters<ScanState['alignerMeubles']>>((ids, mode, rot) => {
      const vers = cibleDAlignement(pourEux(ids), mode, rot);
      if (vers.size === 0) return;
      // Un seul point de reprise pour tout le geste ; chacun se range ensuite
      // comme au lâcher du doigt : le mur l'arrête, le voisin ne se traverse pas.
      pushHistory('alignerMeubles');
      rangerAvecSesChaises(vers, 'alignerMeubles');
    }),

    repartirMeubles: sansTraceSiRien<Parameters<ScanState['repartirMeubles']>>((ids, axe, rot) => {
      const vers = cibleDeRepartition(pourEux(ids), axe, rot);
      if (vers.size === 0) return;
      pushHistory('repartirMeubles');
      rangerAvecSesChaises(vers, 'repartirMeubles');
    }),

    deplacerMeubles: sansTraceSiRien<Parameters<ScanState['deplacerMeubles']>>((ids, dx, dz, opts) => {
      if (!sontFinis(dx, dz)) return;
      const bougent = get().objects.filter((o) => ids.includes(o.id) && !estVerrouille(o));
      if (bougent.length === 0) return;
      // Clé continue (avec deux-points) : un glisser entier fusionne en un
      // seul « Annuler », comme le glisser d'un meuble seul.
      const cle = `deplacerMeubles:${[...ids].sort().join(',')}`;
      pushHistory(cle);
      const depart = (o: ObjectData) => opts?.depuis?.[o.id] ?? { x: o.transform[12], z: o.transform[14] };
      const en = (o: ObjectData, d: { x: number; z: number }): ObjectData => {
        const p = depart(o);
        const t = [...o.transform];
        t[12] = p.x + d.x;
        t[14] = p.z + d.z;
        return { ...o, transform: t };
      };
      const ensemble = new Set(bougent.map((o) => o.id));
      /*
        D'un bloc : c'est lui que le mur arrête (voir `deplacementDuBloc`), et
        sous le doigt déjà. Retenu chacun pour soi, le groupe se serrait contre
        le mur puis se rouvrait au lâcher. Les meubles d'à côté, eux, ne
        l'arrêtent qu'au lâcher : on passe par-dessus en route.
      */
      const st = get();
      const { murs, faces, pieces, contours } = mursDuBloc(st, niveauDe(st.rooms.find((r) => r.id === bougent[0].roomId)) ?? st.niveauCourant);
      const [t0, p0] = [bougent[0].transform, depart(bougent[0])];
      const enRoute = opts?.ranger ? undefined : { x: t0[12] - p0.x, z: t0[14] - p0.z };
      const d = deplacementDuBloc(
        bougent.map((o) => en(o, { x: 0, z: 0 })), { x: dx, z: dz }, murs, faces, contours,
        // Ce qu'un meuble porte le suit : cela ne l'arrête pas.
        opts?.ranger ? st.objects.filter((o) => !ids.includes((porteurDe(o, st.objects, solSous(st, o)) ?? bainDe(o, st.objects, pointsPoses))?.id ?? '')) : [], enRoute,
      );
      // Un petit objet choisi sans son meuble se pose où il arrive, comme sous le doigt.
      // Lu où il était au départ du geste : en route, plus rien ne le portait déjà.
      const auDepart = st.objects.map((o) => (ensemble.has(o.id) ? en(o, { x: 0, z: 0 }) : o));
      const seuls = new Set(
        opts?.ranger
          ? bougent.filter((o) => {
              const p = porteurDe(en(o, { x: 0, z: 0 }), auDepart, solSous(st, o));
              return p ? !ids.includes(p.id) : sePose(o.modele);
            }).map((o) => o.id)
          : [],
      );
      /** Là où il arrive : sur un meuble, le long de son mur, ou par terre. */
      const poserSeul = (o: ObjectData, vise: ObjectData): ObjectData => {
        const p = { x: vise.transform[12], z: vise.transform[14] };
        const la = auPointSurUnMeuble(en(o, { x: 0, z: 0 }), p, duMemeEtage({ ...st, objects: auDepart }, o), solSous(st, o), leLongDuMur(st, 0));
        if (!la || la.sur || la.auMur) return la?.objet ?? vise;
        return { ...vise, transform: vise.transform.map((v, i) => (i === 13 ? la.objet.transform[13] : v)) };
      };
      set({
        objects: get().objects.map((o) => {
          if (!ensemble.has(o.id)) return o;
          const vise = en(o, d);
          const la = seuls.has(o.id) ? poserSeul(o, vise) : vise;
          const chez = opts?.ranger && pieces.find((p) => pointInPolygon({ x: la.transform[12], z: la.transform[14] }, p.surface?.pts ?? []));
          return chez ? { ...la, roomId: chez.roomId } : la;
        }),
        dirty: true,
      });
    }),

    retirerLesMeubles: (ids) => {
      const restent = get().objects.filter((o) => !ids.includes(o.id));
      if (restent.length === get().objects.length) return;
      pushHistory('retirerMeubles');
      set({ objects: restent, dirty: true });
    },

    /**
     * Déplace un meuble. Les murs l'ARRÊTENT, ils ne l'attirent pas.
     *
     * L'aimant d'avant collait le meuble au mur et lui imposait son angle à
     * chaque déplacement : dans une chambre de 2,44 m, un lit de 1,90 est à
     * portée d'aimant partout — il restait donc collé, toute rotation était
     * effacée, et le meuble semblait revenir à sa place tout seul. Une
     * simple collision fait mieux et sans surprise : on pousse jusqu'au mur,
     * ça s'arrête pile contre le nu.
     */
    setObjectCenter: sansTraceSiRien<Parameters<ScanState['setObjectCenter']>>((id, x, z, auDoigt = false, cap) => {
      /*
        IL N'Y AVAIT AUCUNE GARDE ICI, et c'est le chemin du GLISSEMENT —
        celui qu'on emprunte en traînant un meuble du doigt.

        La poignée calcule le nouveau centre avec `t0[12] + dx` : si la
        matrice d'un meuble n'a pas la longueur attendue — un scan bancal, un
        vieux plan relu —, `t0[12]` vaut `undefined`, et `undefined + dx`
        vaut NaN. Personne ne s'en aperçoit avant le dessin, et le dessin
        emporte l'application.

        ELLE SE POSE AVANT `pushHistory` : un geste refusé qui empile quand
        même un point d'annulation oblige à appuyer deux fois sur « Annuler »
        pour défaire une seule chose — et l'on croit que l'annulation est
        cassée.
      */
      const st = get();
      const obj = st.objects.find((o) => o.id === id);
      // Verrouillé, il ne bouge plus — ni au doigt, ni à la flèche.
      if (!obj || estVerrouille(obj) || !sontFinis(x, z)) return;
      /*
        LA GARDE PASSE AVANT LE POINT DE REPRISE.

        `pushHistory` veut dire « retiens l'état d'avant ». Appelé puis suivi
        d'un renoncement, il laisse dans l'historique un point qui ne
        correspond à AUCUN changement — et au doigt, cela donne : on touche
        « Annuler », il ne se passe rien, on touche une seconde fois, et là
        ça revient en arrière.

        C'est l'un des rares défauts qu'on ne signale jamais, parce qu'on
        croit avoir mal appuyé. Voir `annulerunefois`.
      */
      const tablee = tableeDe(obj, st.objects);
      pushHistory(`moveObject:${id}`);
      /*
        EN LIBRE, LE MAGASIN N'ARBITRE PLUS.

        Relevé du patron : « on doit pouvoir les placer n'importe où, même
        traverser les murs ». Les trois aides d'en dessous — repousser hors
        de la maçonnerie, retourner pour entrer dans une niche, raboter pour
        tenir dans un recoin — sont chacune défendable seule ; ensemble,
        elles font glisser le meuble tout seul sous le doigt.

        Ici on pose où l'on demande, et l'on se contente d'AIMANTER ce qui
        frôle un mur. Dire si la position tient revient à l'écran, qui la
        montre en rouge : c'est lui qui a le doigt sous les yeux.
      */
      if (auDoigt) {
        // Le calcul est celui que la poignée montre pendant le geste : voir
        // `meubleAuDoigt`.
        // Un petit objet se pose sur le meuble qu'il survole (voir `posableAuDoigt`).
        const sur = posableAuDoigt(st, id)?.(x, z);
        const pose = sur?.sur || sur?.auMur ? sur.objet : meubleAuDoigt(sur?.objet ?? obj, x, z, st.walls, undefined, cap ?? capAuLacher(st, obj, x, z));
        set({
          objects: st.objects.map((o) => (o.id === id && pose ? pose : o)),
          dirty: true,
        });
        get().suivreLaTable(tablee, `moveObject:${id}`);
        return;
      }
      /*
        LA FLÈCHE FAIT EXACTEMENT CE QUE FAIT LE DOIGT.

        Relevé du patron, après lui avoir montré la mesure : une commode de
        1,40 m poussée à la flèche dans une alcôve de 1,20 m ressortait
        **rabotée à 1,04 m** — ses cotes changées toutes seules, sans rien
        demander, sur un plan qui sert à commander du meuble. Au doigt, elle
        gardait ses 1,40 m et l'alcôve la repoussait, ce qui est la vérité du
        chantier. « Oui comme le doigt pour les flèches. »

        Les trois aides s'en vont donc du dernier chemin qui les portait :
        `alignToFit` (le quart de tour qui fait entrer), `fitInNook` (le
        rabotage à la place disponible), `hugWall` (le plaquage au nu). Elles
        avaient chacune une bonne raison — et ensemble, elles faisaient un
        meuble qui décide à la place de celui qui le pose.

        Il ne reste qu'une chose, la même pour les deux gestes : `rangerMeuble`.
        Le mur arrête, le contour recadre, les voisins ne se traversent pas.
        Le rabotage réversible qui vivait ici disparaît avec elles : les
        cotes rendues sont TOUJOURS celles du catalogue.
      */
      get().rangerMeuble(id, x, z, undefined, false, tablee?.chaises.map((c) => c.id));
      get().suivreLaTable(tablee, `moveObject:${id}`);
    }),

    /*
      LE RANGEMENT AU LÂCHER — LA COLLISION, PAS L'AIMANT.

      Relevé du patron : « peaufine les meubles et sa physique, enlève
      l'attraction mais mets une collision intelligente (pas collé au mur,
      recadré si dépasse de la zone surface, etc) ».

      CE QU'IL Y AVAIT AVANT, ET POURQUOI ÇA NE POUVAIT PAS TENIR. Le geste
      au doigt gardait en mémoire la dernière position valable, et le lâcher
      dans un mur y REVENAIT. Sur le papier c'est raisonnable ; à l'usage, on
      pousse une commode contre un mur, on dépasse de trois centimètres, et
      le meuble saute quarante centimètres en arrière — jusqu'au dernier
      point où il tenait, qui peut dater du milieu du glissement. Le refus
      était juste, la sanction était aveugle.

      UNE COLLISION RÉPOND À LA MÊME QUESTION SANS PUNIR : le mur arrête, il
      ne renvoie pas. Le meuble ressort par le plus court chemin — là où le
      doigt l'a amené — et s'arrête AU CONTACT, dos au nu. C'est aussi ce que
      fait déjà la flèche depuis toujours (`pushOutOfWalls`) : les deux
      chemins se rejoignent enfin, et pour la même raison.

      ON REPREND DONC LA MÉCANIQUE DE LA FLÈCHE, MOINS SES TROIS AIDES.
      Pas d'`alignToFit` (qui fait pivoter), pas de `fitInNook` (qui rabote),
      pas de `hugWall` (qui plaque). Ce sont exactement les aides que le
      patron avait fait retirer du doigt — « elles font glisser le meuble
      tout seul » —, et une collision n'a pas besoin d'elles. Il reste :

        1. le mur, qui arrête ;
        2. le contour de la pièce, qui RECADRE ce qui en dépasse (c'est
           `pushOutOfWalls` qui le fait, en ramenant d'abord le point sur le
           contour : sans cela, un meuble lâché au-delà d'un ANGLE n'est en
           face d'aucun des deux murs et s'échappe par la diagonale) ;
        3. les autres meubles, qui ne se traversent pas — mais qui se
           SUPERPOSENT quand ils sont à des étages différents : une télé se
           pose sur un meuble bas, et l'interdire serait une régression ;
        4. le mur, une seconde fois. Relevé du chantier : « on voit le
           meuble légèrement dépassé de l'autre côté du mur ». La poussée des
           voisins peut renvoyer dans la maçonnerie ce que la première avait
           sorti. Un meuble qui chevauche un voisin se voit ; un meuble qui
           sort du logement ne se pardonne pas.

      Et `aimant = false` sur les voisins : le jour lâché est le jour gardé.

      LA PIÈCE EST CELLE OÙ LE MEUBLE ATTERRIT, pas celle d'où il vient.
      C'est l'inverse de la flèche, et c'est voulu : traverser une cloison
      pour changer une commode de pièce est LE geste que le doigt sait faire.
      Le ranger dans son ancienne pièce le ferait revenir sur ses pas.
    */
    rangerMeuble: sansTraceSiRien<Parameters<ScanState['rangerMeuble']>>((id, x, z, cle, sansHistorique, saufEux) => {
      /*
        LA MÊME CLÉ QUE LE GLISSEMENT — le lâcher en est la QUEUE, pas un
        geste de plus.

        L'historique fusionne les états d'un geste continu, et il les
        reconnaît à leur clé : `moveObject:o1`. Poussé sous une clé à lui,
        le rangement coûtait une seconde annulation — et la première
        ramenait le meuble là où le doigt l'avait lâché, c'est-à-dire, une
        fois sur deux, DANS un mur. « Annuler » rendait une position que
        l'application refuse elle-même de produire.
      */
      const st = get();
      const tenu = st.objects.find((o) => o.id === id);
      if (!tenu || estVerrouille(tenu) || !sontFinis(x, z)) return;
      /*
        LA GARDE PASSE AVANT LE POINT DE REPRISE.

        `pushHistory` veut dire « retiens l'état d'avant ». Appelé puis suivi
        d'un renoncement, il laisse dans l'historique un point qui ne
        correspond à AUCUN changement — et au doigt, cela donne : on touche
        « Annuler », il ne se passe rien, on touche une seconde fois, et là
        ça revient en arrière.

        C'est l'un des rares défauts qu'on ne signale jamais, parce qu'on
        croit avoir mal appuyé. Voir `annulerunefois`.
      */
      if (!sansHistorique) pushHistory(cle ?? `moveObject:${id}`);
      // Un petit objet se range SUR le meuble qui est là ; sorti du sien, il descend au sol et se range comme un autre.
      const sur = posableAuDoigt(st, id)?.(x, z);
      if (sur?.sur) {
        if (sur.objet.transform.some((v, i) => Math.abs(v - tenu.transform[i]) > 1e-9) || sur.objet.roomId !== tenu.roomId)
          set({ objects: st.objects.map((o) => (o.id === id ? sur.objet : o)), dirty: true });
        if (sur.plein && !essaiABlanc) direQueCestPlein(tenu, sur.plein);
        return;
      }
      const obj = sur?.objet ?? tenu;
      const yaw = Math.atan2(obj.transform[2], obj.transform[0]);
      const box = {
        width: obj.baseWidth ?? obj.width,
        depth: obj.baseDepth ?? obj.depth,
        yaw,
      };
      /** D'où il vient : c'est ce qui dit de quel côté chaque mur repousse. */
      const ici = { x: obj.transform[12], z: obj.transform[14] };
      // Le niveau du meuble — celui de sa pièce, à défaut celui qu'on regarde.
      const niveauDuMeuble = niveauDe(st.rooms.find((r) => r.id === obj.roomId)) ?? st.niveauCourant;
      const jeu = jeuDuNiveau(st, st.rooms.some((r) => r.id === obj.roomId) ? niveauDuMeuble : st.niveauCourant);
      const parts = roomParts(jeu.walls, jeu.rooms);
      const dansUnePiece = parts.find((p) => pointInPolygon({ x, z }, p.surface?.pts ?? []));
      /*
        LE RENFONCEMENT QU'AUCUNE PIÈCE NE FERME — relevé du patron : « un
        meuble plus petit qu'une zone, avec la zone où je souhaite
        l'imbriquer, ne veut pas y aller ». La niche n'était dans aucune pièce
        fermée (un mur manquait autour), et le rangement prenait alors la
        pièce d'OÙ VENAIT le meuble : il le ramenait dans son contour, contre
        le mur, du mauvais côté.

        Lâché dans un lieu que des murs entourent — six directions sur huit
        butent sur un mur à moins de trois mètres —, le meuble y RESTE : les
        murs autour l'arrêtent, rien ne le renvoie. Lâché vraiment dehors,
        au-delà d'une façade, il revient dans sa pièce, comme avant.
      */
      const bordes = (walls: WallSeg[]) =>
        Array.from({ length: 8 }, (_, k) => (k * Math.PI) / 4).filter((a) => {
          const d = castToWall({ x, z }, { x: Math.cos(a), z: Math.sin(a) }, walls);
          return d !== null && d < 3;
        }).length;
      // Bordé des seuls murs d'une pièce fermée, ce creux est dehors, entre les ailes d'un L : le meuble revient chez lui.
      const fermes = new Set(parts.flatMap((p) => (p.surface?.exact ? p.walls.map((w) => w.id) : [])));
      const entoure = !dansUnePiece && bordes(jeu.walls) >= 6 && (fermes.size === 0 || bordes(jeu.walls.filter((w) => !fermes.has(w.id))) > 0);
      const part = entoure
        ? undefined
        : dansUnePiece ??
          parts.find((p) => pointInPolygon(ici, p.surface?.pts ?? [])) ??
          parts.find((p) => p.roomId === obj.roomId);
      // Sans pièce reconnue — un plan dont les contours ne se referment pas
      // — les murs arrêtent quand même : c'est le mur qui fait la collision,
      // la pièce ne fait que dire de quel côté.
      const murs = part ? part.walls : jeu.walls;
      /*
        Dans un renfoncement ouvert, c'est le point lâché qui dit le côté.
        LÂCHÉ AU-DELÀ D'UNE FAÇADE, il revient dans sa pièce — revue
        « Yasmine » : pendant le glissé, « d'où il venait » est la position
        de l'image d'avant, déjà au-delà du mur ; la collision le gardait de
        ce côté-là, collé à la façade, dehors (8 lâchers sur 19). Hors de
        toute pièce, il est censé venir de l'intérieur, juste en face :
        le point lâché, reflété dans le contour (l'ancre de la pièce, au
        milieu d'un L, tromperait le mur).
      */
      const enFace = (() => {
        if (dansUnePiece || entoure || !part?.surface) return null;
        const q = nearestOnRing({ x, z }, part.surface.pts);
        const reflet = { x: 2 * q.x - x, z: 2 * q.z - z };
        return pointInPolygon(reflet, part.surface.pts) ? reflet : null;
      })();
      const depuis = entoure ? { x, z } : dansUnePiece ? ici : enFace ?? undefined;
      const ancre = part ? part.labelAt : depuis ?? ici;
      const contour = part?.surface?.pts;
      const arrete = pushOutOfWalls({ x, z }, box, murs, ancre, contour, depuis, facesDesMurs(jeu.walls));
      /*
        LES VOISINS SONT CEUX DE LA PIÈCE D'ARRIVÉE, PAS CEUX D'AVANT.

        Le défaut que ce geste a rendu visible : le meuble gardait le
        `roomId` de sa pièce d'origine en traversant une cloison. Il était
        donc DESSINÉ dans le séjour et COMPTÉ dans la chambre — et, ce qui
        est pire pour une collision, il se cognait aux meubles de la chambre
        À TRAVERS LE MUR pendant qu'il traversait sans rien sentir ceux qui
        l'entouraient vraiment.
      */
      const piece = part?.roomId ?? roomOf(obj);
      // Garni, il se range comme nu : sa paroi et son tapis le suivent, ils ne le chassent pas.
      const portes = new Set([...posesSur(tenu, duMemeEtage(st, tenu), solSous(st, tenu)), ...sesCompagnons(tenu, st.objects, pointsPoses)].map((o) => o.id));
      const voisins = st.objects
        .filter((o) => o.id !== id && roomOf(o) === piece && !portes.has(o.id))
        // Tourner la table à manger la faisait sauter de 1,20 m, chassée par ses propres chaises.
        .filter((o) => !(o.category === 'chair' && glisseDessous(o, obj)) && !saufEux?.includes(o.id))
        .map((o) => ({
          cx: o.transform[12],
          cz: o.transform[14],
          width: o.width,
          depth: o.depth,
          yaw: Math.atan2(o.transform[2], o.transform[0]),
          y0: o.transform[13] - o.height / 2,
          y1: o.transform[13] + o.height / 2,
        }));
      const boite = {
        ...box,
        y0: obj.transform[13] - obj.height / 2,
        y1: obj.transform[13] + obj.height / 2,
      };
      /** Les deux dernières passes, enchaînées : les voisins, puis le mur. */
      const resoudre = (depart: { x: number; z: number }) =>
        pushOutOfWalls(
          // Pas de jour refermé : au doigt, on ne déplace pas ce qui tenait.
          pushOutOfObjects(depart, boite, voisins, false),
          box,
          murs,
          ancre,
          contour,
          depuis,
          facesDesMurs(jeu.walls),
        );
      /**
       * RESTE-T-IL UN CHEVAUCHEMENT ? (deux rectangles tournés, par axes)
       *
       * Les quatre axes des deux emprises suffisent à trancher : s'il en
       * existe un qui les sépare, elles ne se touchent pas. Et deux meubles
       * d'étages différents ne se gênent jamais — une télé se pose sur un
       * meuble bas.
       */
      const chevauchePar = (p: { x: number; z: number }) =>
        voisins.find((o) => {
          const bas = Math.max(boite.y0, o.y0);
          const haut = Math.min(boite.y1, o.y1);
          if (haut - bas <= 0.05) return false;
          const demi = (
            e: { width: number; depth: number; yaw: number },
            n: { x: number; z: number },
          ) =>
            Math.abs(Math.cos(e.yaw) * n.x + Math.sin(e.yaw) * n.z) *
              (e.width / 2) +
            Math.abs(-Math.sin(e.yaw) * n.x + Math.cos(e.yaw) * n.z) *
              (e.depth / 2);
          for (const n of [
            { x: Math.cos(box.yaw), z: Math.sin(box.yaw) },
            { x: -Math.sin(box.yaw), z: Math.cos(box.yaw) },
            { x: Math.cos(o.yaw), z: Math.sin(o.yaw) },
            { x: -Math.sin(o.yaw), z: Math.cos(o.yaw) },
          ]) {
            const d = (p.x - o.cx) * n.x + (p.z - o.cz) * n.z;
            // Un demi-millimètre de tolérance : deux meubles à touche-touche
            // se séparent par un flottant, pas par un chevauchement.
            if (Math.abs(d) - demi(box, n) - demi(o, n) > -0.0005) return false;
          }
          return true;
        });
      const chevauche = (p: { x: number; z: number }) => !!chevauchePar(p);

      let pose = resoudre(arrete);
      /*
        QUAND LE PLUS COURT CHEMIN NE MÈNE NULLE PART, ON SORT DE L'AUTRE CÔTÉ.

        Relevé fait à l'image sur ce code même : un canapé plaqué au mur sud
        laisse vingt-huit centimètres derrière lui, la commode en fait
        quarante-cinq. Lâchée dessus, elle sortait PAR LE SUD — le côté le
        plus court, celui qui dérange le moins la position visée — et le mur
        la renvoyait aussitôt dans le canapé. Elle finissait à cheval sur les
        deux, et personne ne repassait.

        Chacune des deux passes fait pourtant bien son travail : c'est leur
        ENCHAÎNEMENT qui échoue, et aucune des deux ne peut le voir seule. On
        essaie donc les autres sorties du meuble qui bloque — quatre, une par
        côté — et l'on garde celle qui tient VRAIMENT, la plus proche du point
        visé. C'est ce qui sépare une collision d'une collision intelligente.

        Si aucune ne tient — une pièce trop pleine, un meuble trop grand — on
        garde la première : le mur a le dernier mot, et un meuble qui
        chevauche un voisin se voit, quand un meuble hors du logement ne se
        pardonne pas.
      */
      const bloqueur = chevauchePar(pose);
      if (bloqueur) {
        let meilleur: { p: { x: number; z: number }; d: number } | null = null;
        for (const n of [
          { x: Math.cos(box.yaw), z: Math.sin(box.yaw) },
          { x: -Math.sin(box.yaw), z: Math.cos(box.yaw) },
        ]) {
          for (const sens of [1, -1]) {
            const axe = { x: n.x * sens, z: n.z * sens };
            const demi = (e: { width: number; depth: number; yaw: number }) =>
              Math.abs(Math.cos(e.yaw) * axe.x + Math.sin(e.yaw) * axe.z) *
                (e.width / 2) +
              Math.abs(-Math.sin(e.yaw) * axe.x + Math.cos(e.yaw) * axe.z) *
                (e.depth / 2);
            // Le point qui dégage tout juste le meuble gênant de ce côté.
            const ecart = demi(box) + demi(bloqueur);
            const essai = resoudre({
              x: bloqueur.cx + axe.x * ecart,
              z: bloqueur.cz + axe.z * ecart,
            });
            if (chevauche(essai)) continue;
            const d = Math.hypot(essai.x - x, essai.z - z);
            if (!meilleur || d < meilleur.d) meilleur = { p: essai, d };
          }
        }
        if (meilleur) pose = meilleur.p;
      }
      /*
        ET S'IL RESTE À CHEVAL SUR LA MAÇONNERIE, IL SORT DU CUL-DE-SAC.

        Découvert en retirant le rabotage du chemin des flèches : une table de
        1,48 m poussée dans une niche de 1,10 m y RESTAIT, à cheval sur les
        deux murs qui la bordent. Le rabotage la masquait — il la faisait
        maigrir jusqu'à ce qu'elle entre — et sans lui le défaut apparaît nu.

        C'est mécanique : deux murs qui se font face poussent chacun dans son
        sens, s'annulent, et la boucle finit là où elle a commencé. Aucune
        passe supplémentaire n'y changera rien ; il faut CHANGER D'ENDROIT.

        On glisse donc le meuble vers l'ancre de la pièce — le point au large,
        celui qui porte le cartouche — et l'on s'arrête au PREMIER pas où il
        tient. C'est le geste de quelqu'un qui essaie une place, voit que ça ne
        rentre pas, et recule d'un mètre. Le meuble reste ENTIER : c'est ce que
        le patron a demandé en retirant le rabotage.

        `poserLibre` répond exactement à la question posée ici — « cette
        emprise mord-elle un mur ? » —, c'est déjà elle qui allume le halo
        rouge sous le doigt. Deux réponses valent mieux qu'une seule mesure
        écrite deux fois.
      */
      // De l'autre côté du mur, plus aucun mur ne le touche : il est pourtant hors du logement.
      const chezLui = (p: Pt) => !part?.surface?.exact || pointInPolygon(p, part.surface.pts);
      if (!poserLibre({ x: pose.x, z: pose.z }, box, murs, facesDesMurs(jeu.walls)).valide || !chezLui(pose)) {
        for (let k = 1; k <= 10; k++) {
          const t = k / 10;
          const essai = resoudre({
            x: x + (ancre.x - x) * t,
            z: z + (ancre.z - z) * t,
          });
          if (poserLibre(essai, box, murs, facesDesMurs(jeu.walls)).valide && chezLui(essai)) {
            pose = essai;
            break;
          }
        }
      }
      /*
        TOURNER N'EST PAS DÉPLACER — refus « fonction » (31/12/2026) : un
        canapé tourné de 21° entre deux meubles partait à 2,27 m. Il s'écarte
        d'un pas s'il le faut ; plus loin, il reste où on le voyait, hors des
        murs, et le plan dit en rouge ce qu'il touche.
      */
      if (
        /^(yaw|rotate):/.test(cle ?? '') &&
        Math.hypot(pose.x - x, pose.z - z) > Math.max(0.6, Math.hypot(box.width, box.depth) / 2) &&
        poserLibre(arrete, box, murs, facesDesMurs(jeu.walls)).valide
      ) {
        pose = arrete;
      }
      /*
        ET IL S'AJUSTE À LA NICHE OÙ IL ATTERRIT — s'il est RELEVÉ. RoomPlan
        rend une boîte un peu plus petite que le meuble (voir `niche.ts`) :
        lâché entre deux murs qui se font face, il en remplit l'intervalle,
        comme en fin de scan. Un meuble du CATALOGUE garde ses cotes — ce
        sont celles d'un produit, et le patron a retiré le rabotage
        automatique ; « Caler dans sa niche » reste à un appui.
      */
      const range = (o: ObjectData): ObjectData => {
        const t = [...o.transform];
        t[12] = pose.x;
        t[14] = pose.z;
        // Les cotes du catalogue, toujours : le doigt ne rabote pas.
        const pose_: ObjectData = {
          ...o,
          transform: t,
          width: o.baseWidth ?? o.width,
          depth: o.baseDepth ?? o.depth,
          // Il appartient à la pièce où il ATTERRIT. Sans pièce reconnue —
          // un plan dont les contours ne se referment pas — on ne lui
          // retire pas la sienne : une étiquette vide est pire qu'une
          // étiquette ancienne. (Lâché hors de toute pièce, les murs ont pu
          // l'y faire rentrer : c'est la place FINALE qui le dit.)
          roomId: part ? piece : parts.find((p) => pointInPolygon(pose, p.surface?.pts ?? []))?.roomId ?? piece,
        };
        if (o.modele) return pose_;
        return calerDansLaNiche(pose_, st.walls) ?? pose_;
      };
      set({
        objects: st.objects.map((o) => (o.id === id ? range(obj) : o)),
        dirty: true,
      });
    }),

    resizeObjectSide: (id, cote, distance, depuis) => {
      const st = get();
      const obj = st.objects.find((o) => o.id === id);
      if (!obj || estVerrouille(obj)) return { accroche: false };
      pushHistory(`resizeSide:${id}`);
      // Le calcul est celui que la poignée montre pendant le geste : voir
      // `meubleEtire`.
      const r = meubleEtire(st, obj, cote, distance, depuis);
      set({
        objects: st.objects.map((o) => (o.id === id ? enRond(r.objet) : o)),
        dirty: true,
      });
      return { accroche: r.accroche };
    },

    resizeObject: sansTraceSiRien<Parameters<ScanState['resizeObject']>>((id, width, depth) => {
      /*
        UNE COTE EST UN NOMBRE FINI ET POSITIF — et l'on EXIGE ça, on ne
        refuse plus le contraire.

        La garde d'avant s'écrivait `width <= 0 || depth <= 0`. Elle paraît
        complète, et elle laissait passer LE pire des nombres : `NaN <= 0`
        vaut FAUX. Un NaN traversait donc les deux conditions et s'écrivait
        dans le meuble.

        ET UN NaN NE RESTE PAS OÙ IL EST NÉ. La largeur nourrit le dessin 2D,
        le volume 3D, le métré et le PDF ; elle devient des coordonnées
        `NaN,NaN` dans un tracé SVG, et un tracé illisible fait tomber la
        couche native — c'est-à-dire l'application, sans un mot.

        LA LEÇON, ET ELLE VAUT PARTOUT : une garde qui cherche ce qu'elle
        REFUSE laisse toujours passer NaN, parce que toute comparaison avec
        NaN est fausse. Une garde qui exige ce qu'elle ACCEPTE ne peut pas se
        tromper.
      */
      if (!estUneCote(width) || !estUneCote(depth)) return;
      if (estVerrouille(get().objects.find((o) => o.id === id))) return;
      pushHistory(`resize:${id}`);
      /*
        IL GRANDIT DU CÔTÉ DE LA PIÈCE — agent testeur MEUBLES : la cote
        saisie agrandissait le meuble de part et d'autre de son centre. Un
        meuble bas de 60 passé à 80 de profondeur entrait de 10 cm dans le
        mur auquel il était adossé, un lit élargi traversait la cloison. Le
        mur l'arrête désormais (comme au glisser) : il grandit vers la pièce,
        et ses cotes restent celles qu'on a tapées.
      */
      const st0 = get();
      const o0 = st0.objects.find((o) => o.id === id);
      const centre = o0 ? horsDesMurs(st0, { ...o0, width, depth }) : null;
      // Et ses voisins lui font place, ou l'arrêtent (`cederLaPlace`) : élargi contre le lave-linge, il entrait dedans.
      const voisins = o0 ? duMemeEtageSansSesChaises(st0, o0) : [];
      const tablee = tableeDe(o0, st0.objects);
      const elargi = o0 && { ...o0, width, depth, transform: o0.transform.map((v, i) => (centre && i === 12 ? centre.x : centre && i === 14 ? centre.z : v)) };
      const jeu0 = o0 && jeuDuNiveau(st0, niveauDe(st0.rooms.find((r) => r.id === o0.roomId)));
      const entre = o0 && voisinsQuiArretent(o0, voisins).some((x) => seGenent(elargi!, x)) ? cotesEntreVoisins(o0, width, depth, voisins, jeu0!) : null;
      // Sa place s'arrête aussi au mur d'en face : dans sa niche, il la prend toute et n'entre pas dedans.
      const auMur = o0 && arreteParLesMurs(o0, entre?.objet ?? elargi!, jeu0!.walls);
      // Repoussé du mur dans son voisin : il n'a pas la place, et garde ses cotes.
      const arrete = auMur && voisinsQuiArretent(o0, voisins).some((x) => seGenent(auMur.objet, x)) ? { objet: o0, voisins: [] } : (auMur ?? entre);
      const pousses = new Map(arrete?.voisins.map((v) => [v.id, v]));
      set({
        objects: get().objects.map((o) => {
          if (o.id !== id) return pousses.get(o.id) ?? o;
          if (arrete) return enRond(arrete.objet);
          const t = [...o.transform];
          if (centre) {
            t[12] = centre.x;
            t[14] = centre.z;
          }
          // Une cote saisie à la main devient LA référence : c'est
          // l'électricien qui a mesuré, et son chiffre prime sur celui
          // du scanner comme sur l'ajustement d'une niche.
          return enRond({ ...o, width, depth, baseWidth: width, baseDepth: depth, transform: t });
        }),
        dirty: true,
      });
      get().suivreLaTable(tablee, `resize:${id}`);
    }),

    calerMeuble: (id) => {
      const st = get();
      const o = st.objects.find((x) => x.id === id);
      if (!o || estVerrouille(o)) return;
      const cale = calerDansLaNiche(o, st.walls);
      // La garde AVANT le point de reprise : voir `annulerunefois`.
      if (!cale) return;
      pushHistory(`caler:${id}`);
      set({ objects: st.objects.map((x) => (x.id === id ? cale : x)), dirty: true });
    },

    memeLargeur: (id) => {
      const st = get();
      const o = st.objects.find((x) => x.id === id);
      if (!o || estVerrouille(o)) return;
      const r = commeCeluiDuDessous(o, sansCeQuIlPorte(st, o), jeuDuNiveau(st, niveauDe(st.rooms.find((p) => p.id === o.roomId))));
      // La garde AVANT le point de reprise : voir `annulerunefois`.
      if (!r) return;
      pushHistory(`memeLargeur:${id}`);
      const poses = new Map([r.objet, ...r.voisins].map((x) => [x.id, x]));
      set({ objects: st.objects.map((x) => poses.get(x.id) ?? x), dirty: true });
    },

    setObjectHeight: (id, height, base) => {
      const o = get().objects.find((x) => x.id === id);
      if (!o || estVerrouille(o)) return;
      // Un meuble de deux centimètres ou de neuf mètres est une faute de
      // frappe, pas un relevé ; une pose négative enfoncerait le meuble dans
      // la dalle.
      if (height !== undefined && !(height > 0.05 && height <= 4)) return;
      if (base !== undefined && !(base >= 0 && base <= 6)) return;
      if (height === undefined && base === undefined) return;
      // Un rond n'a qu'une cote : sa hauteur écrite est aussi sa largeur.
      if (height !== undefined && base === undefined && bornesDeLargeur(o.modele)?.rond) return get().resizeObject(id, height, o.depth);
      let h = height ?? o.height;
      /*
        LA POSE SE COMPTE DEPUIS LE SOL DU PLAN — RoomPlan ne le met pas à
        zéro (voir `solDesMurs`). « 0 » pose le meuble par terre, pas à
        quatre-vingts centimètres au-dessus.
      */
      let b = base !== undefined ? base + solDesMurs(get().walls) : o.transform[13] - o.height / 2;
      /*
        LE CAISSON SOUS PLAFOND GARDE SON DESSUS AU PLAFOND : sa hauteur est
        sa retombée, et sa pose le dessous de la retombée — l'une ou l'autre
        se règle, le plafond ne bouge pas.
      */
      if (estUnCaisson(o)) {
        const dessus = o.transform[13] + o.height / 2;
        if (base !== undefined) h = dessus - b;
        if (!(h > 0.05 && h <= 4)) return;
        b = dessus - h;
      } else {
        /*
          SOUS LE PLAFOND — agent testeur MEUBLES : une armoire passée à
          3,20 m dans une pièce de 2,50 m, un meuble haut descendu à 2,20 m du
          sol traversaient le plafond, en 3D comme au PDF. La valeur qu'on
          règle l'emporte, l'autre cède : une hauteur se borne à ce qui reste
          sous le plafond, un dessous se borne pour que le meuble y tienne.
        */
        const st0 = get();
        const jeu = jeuDuNiveau(st0, niveauDe(st0.rooms.find((r) => r.id === o.roomId)) ?? st0.niveauCourant);
        const part = roomParts(jeu.walls, jeu.rooms).find((p) => p.roomId === o.roomId);
        const hPiece = part ? hauteurDeLaPiece(part) : 0;
        if (hPiece > 0) {
          const sol = solDesMurs(st0.walls);
          const plafond = sol + hPiece;
          if (b + h > plafond + 0.005) {
            if (height === undefined) b = Math.max(sol, plafond - h);
            h = Math.min(h, plafond - b);
            if (!(h > 0.05)) return;
          }
        }
        // Entre celui du dessous et celui du dessus : un meuble n'en traverse pas un autre.
        const sol = solDesMurs(st0.walls);
        const tient = hauteurEntreVoisins(o, h, b - sol, base !== undefined, sansCeQuIlPorte(st0, o), sol);
        if (!tient) return;
        h = tient.height;
        b = tient.base + sol;
      }
      pushHistory(`objectHeight:${id}`);
      set({
        objects: get().objects.map((x) => {
          if (x.id !== id) return x;
          const t = [...x.transform];
          // L'altitude vit dans la matrice, à l'index 13 : c'est le centre
          // du volume, donc le dessous plus la moitié de la hauteur.
          t[13] = b + h / 2;
          return { ...x, height: h, transform: t };
        }),
        dirty: true,
      });
    },

    revertCurrent: () => {
      const st = get();
      const save = st.saves.find((s) => s.id === st.currentSaveId);
      if (!save) return;
      // Revenir au plan enregistré, c'est renoncer à ce qui l'attendait.
      if (save.retouche) get().jeterRetouche(save.id);
      const migrated = relireLePlan(save);
      set({
        walls: migrated.walls,
        openings: migrated.openings,
        objects: migrated.objects,
        rooms: migrated.rooms,
        fixtures: migrated.fixtures ?? [],
        // TOUT revient, pas les cinq premières listes : abandonner les
        // modifications laissait les spots ajoutés, les photos prises et
        // le nord tourné — et `dirty: false` promettait au prochain
        // enregistrement d'écrire ce mélange dans la bibliothèque.
        ceiling: migrated.ceiling ?? [],
        photos: migrated.photos ?? [],
        // Les notes, les cotes, le tableau trouvé sur place aussi (agent
        // « données ») : abandonner laissait une note effacée par erreur
        // effacée pour de bon, et l'historique vidé ne la rendait plus.
        notes: migrated.notes ?? [],
        mesures: migrated.mesures ?? [],
        existant: migrated.existant ?? null,
        reperes: rendreLesReperes(migrated.reperes ?? null, st.reperes),
        cleDuReleve: migrated.cleDuReleve ?? null,
        modelPath: migrated.modelPath,
        north: migrated.north ?? null,
        client: migrated.client ?? '',
        address: migrated.address ?? '',
        devis: migrated.devis ?? null,
        dirty: false,
      });
      clearHistory(false);
    },

    /** Enregistre l'état courant comme NOUVELLE entrée de bibliothèque
     *  (l'original reste tel quel) et bascule dessus. */
    saveAsCopy: (name) => {
      if (get().walls.length === 0) return;
      // Une copie est un plan : voir `placePourUnPlanDePlus`.
      if (!placePourUnPlanDePlus()) return;
      get().ecrireLesReperes();
      const st = get();
      const now = Date.now();
      /*
        UNE COPIE PORTE UN NOM À ELLE — revue « Chloé » : le champ gardait le
        nom du plan, et « Mes scans » montrait deux « Version A » sans dire
        laquelle on modifiait. Un nom déjà pris devient « … — version 2 ».
      */
      const ancien = st.scanName;
      const clean = nomDeVersion(name.trim() || ancien || 'Plan', st.saves.map((x) => x.name));
      // La copie reste dans le dossier de l'original (revue « Fatou »).
      const dossier = st.saves.find((x) => x.id === st.currentSaveId)?.folderId;
      const save: SavedScan = {
        id: marqueNeuve(),
        name: clean,
        createdAt: now,
        updatedAt: now,
        ...(dossier ? { folderId: dossier } : {}),
        modelPath: st.modelPath,
        rooms: st.rooms,
        walls: st.walls,
        openings: st.openings,
        objects: st.objects,
        fixtures: st.fixtures,
        photos: st.photos,
        ceiling: st.ceiling,
        notes: st.notes,
        mesures: st.mesures,
        existant: st.existant ?? undefined,
        reperes: st.reperes ?? undefined,
        north: st.north ?? undefined,
        client: st.client || undefined,
        address: st.address || undefined,
        // Le numéro reste au plan dont le devis est parti chez le client : une
        // variante ne le prend pas.
        devis: sansNumero(st.devis ?? undefined),
      };
      const saves = [save, ...st.saves];
      const avaitUneEntree = !!st.currentSaveId;
      usePannes.getState().suivreLePlan(cleDuPlanOuvert(st), save.id);
      set({ saves, currentSaveId: save.id, scanName: clean, dirty: false, devis: sansNumero(st.devis ?? undefined) ?? null });
      persistSoon(saves);
      deposerPlusTard(save.id);
      // L'écran bascule sur la copie : on le dit (revue « Chloé »).
      astuce(
        avaitUneEntree
          ? `Vous êtes dans « ${clean} ». L’original n’a pas bougé.`
          : `Copie créée : vous êtes dans « ${clean} ».`,
        { icone: 'save' },
      );
    },

    addFolder: (name) => {
      const id = numeroNeuf('dos');
      const folders = [
        ...get().folders,
        { id, name: name?.trim() || `Dossier ${get().folders.length + 1}` },
      ];
      set({ folders });
      AsyncStorage.setItem(FOLDERS_KEY, JSON.stringify(folders)).catch(() => {});
      return id;
    },

    renameFolder: (id, name) => {
      const clean = name.trim();
      if (!clean) return;
      const folders = get().folders.map((f) =>
        f.id === id ? { ...f, name: clean } : f,
      );
      set({ folders });
      AsyncStorage.setItem(FOLDERS_KEY, JSON.stringify(folders)).catch(() => {});
    },

    removeFolder: (id) => {
      const folders = get().folders.filter((f) => f.id !== id);
      // Supprimer un dossier ne supprime pas ce qu'il contient : les scans
      // remontent à la racine, où on les retrouve.
      const saves = get().saves.map((s) =>
        s.folderId === id ? { ...s, folderId: undefined } : s,
      );
      set({ folders, saves });
      AsyncStorage.setItem(FOLDERS_KEY, JSON.stringify(folders)).catch(() => {});
      persistSoon(saves);
    },

    moveToFolder: (scanId, folderId) => {
      const saves = get().saves.map((s) =>
        s.id === scanId ? { ...s, folderId: folderId ?? undefined } : s,
      );
      set({ saves });
      persistSoon(saves);
      deposerPlusTard(scanId);
    },

    ancienALaCorbeille: () => {
      const st = get();
      const i = premierReleve();
      const entree = st.saves.find((x) => x.id === st.currentSaveId);
      if (!entree || i === history.length || history[i].copie) return;
      const now = Date.now();
      const copie: SavedScan = {
        ...entree,
        ...(entree.retouche ? entree.retouche.plan : null),
        id: marqueNeuve(),
        retouche: undefined,
        supprimeLe: undefined,
        // Le numéro du devis envoyé reste au plan (voir `duplicateSave`).
        devis: sansNumero(entree.retouche ? entree.retouche.plan.devis : entree.devis),
        corbeille: now,
      };
      history[i] = { ...history[i], copie };
      rangerLaCopie(copie, true);
    },

    oublierLeChoix: () => {
      choixEcrit = '';
      if (get().choixGarde) set({ choixGarde: null });
      // Une fois le plan choisi sur le disque, et pas avant (voir `ecrireBrouillon`) :
      // dans la bibliothèque, ou dans le brouillon que l'électricien enregistrera.
      Promise.all([apresEcriture(), brouillonEnVol]).then(([ok, tenu]) => {
        if (ok && tenu && choixEcrit === '') AsyncStorage.removeItem(CHOIX_KEY).catch(() => {});
      });
    },

    choixALaCorbeille: () => {
      const b = get().choixGarde;
      if (!b) return;
      const now = Date.now();
      const copie: SavedScan & Partial<BrouillonScan> = {
        ...b,
        id: marqueNeuve(),
        createdAt: b.at,
        updatedAt: b.at,
        devis: sansNumero(b.devis),
        corbeille: now,
      };
      delete copie.choix;
      delete copie.saveId;
      delete copie.at;
      rangerLaCopie(copie, true);
      get().oublierLeChoix();
    },

    reprendreLeChoix: () => {
      const b = get().choixGarde;
      if (!b) return;
      const { choix, ...plan } = b;
      const entree = get().saves.find((x) => x.id === b.saveId && !x.corbeille);
      set({ brouillon: plan });
      get().reprendreBrouillon();
      // Son plan est parti : il n'y a plus à choisir, il devient un plan à lui seul.
      if (!entree || !choix || !choix.points[choix.enregistre] || !choix.points[choix.avant]) {
        get().ecrireBrouillon();
        get().oublierLeChoix();
        return;
      }
      /*
        L'ANCIEN EST CELUI DE LA BIBLIOTHÈQUE, tel qu'il est aujourd'hui : on a pu
        l'ouvrir et le retoucher entre-temps. Les numéros négatifs ne sont à
        personne : l'iPhone n'a plus ces passages, la pièce suivante viendra à côté.
      */
      const ancien = relireLePlan({ ...entree, ...(entree.retouche ? entree.retouche.plan : null) });
      const points = choix.points.map((p, i): Snapshot => {
        const jeton = p.jeton === undefined ? undefined : -1 - i;
        if (i !== choix.enregistre) return { ...p, jeton };
        const apres = p.renomme?.apres ?? b.name;
        return {
          walls: ancien.walls,
          openings: ancien.openings,
          objects: ancien.objects,
          rooms: ancien.rooms,
          fixtures: ancien.fixtures ?? [],
          photos: ancien.photos ?? [],
          ceiling: ancien.ceiling ?? [],
          notes: ancien.notes ?? [],
          mesures: ancien.mesures ?? [],
          existant: ancien.existant ?? null,
          reperes: numerosDe(entree),
          north: ancien.north ?? null,
          renomme: ancien.name === apres ? undefined : { avant: ancien.name, apres },
          cle: p.cle,
          jeton,
        };
      });
      /*
        RELUS DU DISQUE, LES MÊMES MURS SONT DES COPIES : « Annuler » y voyait un
        rez-de-chaussée changé, et quittait l'étage (voir `niveauApresRetour`).
      */
      const vus = new Map<string, unknown>();
      const partager = <T,>(liste: T[]): T[] =>
        liste.map((x) => {
          const cle = JSON.stringify(x);
          if (!vus.has(cle)) vus.set(cle, x);
          return vus.get(cle) as T;
        });
      for (const p of points) Object.assign(p, { walls: partager(p.walls), rooms: partager(p.rooms) });
      set({ walls: partager(get().walls), rooms: partager(get().rooms) });
      history.splice(0, history.length, ...points);
      savedDepth = entree.retouche ? -1 : choix.enregistre;
      signatureEnregistree = signatureHorsHistoire({
        ...get(),
        scanName: ancien.name,
        north: ancien.north ?? null,
        existant: ancien.existant ?? null,
      });
      const { niveau } = choix.fin as { niveau: number };
      set({ canUndo: true, passagesNatifs: null, niveauCourant: niveau });
      const { jeton, renomme } = points[choix.avant];
      const { walls, openings, objects, rooms, fixtures, photos, ceiling, notes, mesures, existant, reperes, north } =
        points[choix.avant];
      const photo = get().photoDuPlan();
      pageDeFin.rouvrir({
        fin: choix.fin,
        finDAvant: choix.finDAvant,
        jeton: jeton!,
        photo: {
          ...photo,
          history: points.slice(0, choix.avant),
          etat: {
            ...photo.etat,
            walls, openings, objects, rooms, fixtures, photos, ceiling, notes, mesures, north,
            existant: existant ?? null,
            reperes: reperes ?? null,
            passagesNatifs: null,
            scanName: renomme?.avant ?? b.name,
            ...(choix.avant === choix.enregistre
              ? { modelPath: ancien.modelPath, devis: ancien.devis ?? null, dirty: !!entree.retouche }
              : {}),
          },
        },
      });
    },

    ecrireBrouillon: () => {
      const aPart = scanCoupeAPart;
      if (aPart) {
        brouillonEnVol = aPart().then((ok) => {
          if (!ok) return false;
          if (scanCoupeAPart === aPart) scanCoupeAPart = null;
          get().ecrireBrouillon();
          return brouillonEnVol;
        });
        return;
      }
      const st = get();
      const enChoix = pageDeFin.lire();
      // Un seul coin ne fait pas un mur : rien à reprendre.
      const trace = st.traceEnCours && st.traceEnCours.coins.length > 1 ? st.traceEnCours : null;
      const planIntact = !!st.currentSaveId && !st.dirty;
      // Rien à sauver : pas de murs, ou un relevé déjà enregistré tel quel.
      if (!enChoix && !trace && (st.walls.length === 0 || planIntact)) {
        brouillonEnVol = Promise.resolve(true);
        if (draftEcrit !== '') {
          draftEcrit = '';
          /*
            LE FILET NE SE REPLIE QU'UNE FOIS LE PLAN SUR LE DISQUE — revue
            « Agathe » : il s'effaçait tout de suite, le plan n'était écrit
            que six cents millisecondes plus tard (pour un plan dessiné,
            c'était sa PREMIÈRE écriture), et un disque plein ne l'écrivait
            jamais. Un brouillon réécrit entre-temps n'est pas touché.
          */
          apresEcriture().then((ok) => {
            if (ok && draftEcrit === '') AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
          });
        }
        return;
      }
      const brouillon: BrouillonScan = {
        at: Date.now(),
        name: st.scanName,
        saveId: st.currentSaveId ?? undefined,
        walls: st.walls,
        openings: st.openings,
        objects: st.objects,
        rooms: st.rooms,
        fixtures: st.fixtures,
        ceiling: st.ceiling,
        notes: st.notes,
        mesures: st.mesures,
        existant: st.existant ?? undefined,
        reperes: st.reperes ?? undefined,
        photos: st.photos,
        modelPath: st.modelPath,
        devis: st.devis ?? undefined,
        client: st.client || undefined,
        address: st.address || undefined,
        north: st.north ?? undefined,
        cleDuReleve: st.cleDuReleve ?? undefined,
        ...(trace ? { trace: { ...trace, niveau: st.niveauCourant, ...(planIntact ? { planIntact } : {}) } } : {}),
      };
      /*
        PAS ENCORE CHOISI ENTRE DEUX RELEVÉS : le nouveau s'écrit à sa place à
        lui, avec ce que rend la flèche. Le plan enregistré n'en sait rien.
      */
      if (enChoix) {
        const premier = premierReleve();
        const debut = Math.max(0, premier - 1);
        const points = history.slice(debut).map((p) => ({ ...p, copie: undefined }));
        const avant = points.findIndex((p) => p.jeton === enChoix.jeton);
        brouillon.choix = { fin: enChoix.fin, finDAvant: enChoix.finDAvant, points, enregistre: premier - debut, avant };
        const vu = JSON.stringify({ ...brouillon, at: 0 });
        if (vu === choixEcrit) return;
        choixEcrit = vu;
        set({ choixGarde: brouillon });
        /*
          Le filet ordinaire, écrit pendant l'assemblage, porte le même relevé :
          repris, il s'enregistrerait par-dessus l'ancien. Il ne part pourtant
          qu'une fois sa relève écrite — lecture « robustesse » : effacé avant,
          un stockage plein ne laissait ni l'un ni l'autre.
        */
        const filet = draftEcrit;
        AsyncStorage.setItem(CHOIX_KEY, JSON.stringify(brouillon)).then(
          () => {
            filetEnPanne = false;
            // Choisi entre-temps, c'est ce filet-là qui tient le plan.
            if (choixEcrit !== vu || draftEcrit !== filet) return;
            draftEcrit = '';
            brouillonEnVol = Promise.resolve(true);
            AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
          },
          () => {
            choixEcrit = '';
            direQueLeFiletRate();
          },
        );
        return;
      }
      // L'horodatage change à chaque tick : on compare SANS lui, sinon on
      // réécrirait un relevé identique toutes les trente secondes.
      const empreinte = JSON.stringify({ ...brouillon, at: 0 });
      if (empreinte === draftEcrit) return;
      draftEcrit = empreinte;
      brouillonEnVol = AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(brouillon)).then(
        () => {
          filetEnPanne = false;
          return true;
        },
        () => {
          draftEcrit = '';
          direQueLeFiletRate();
          return false;
        },
      );
    },

    reprendreBrouillon: () => {
      const b = get().brouillon;
      if (!b) return;
      // Le dossier dont c'est la retouche : il rend le cartouche aux brouillons d'avant.
      const dossier = b.saveId ? get().saves.find((s) => s.id === b.saveId) : undefined;
      const trace = traceDuBrouillon(b);
      // Des coins ne changent ni un plan enregistré, ni une page vierge : il
      // n'y a rien à enregistrer tant qu'ils ne sont pas des murs.
      const modifie = !(trace && (b.walls.length === 0 || (trace.planIntact && dossier && !dossier.corbeille)));
      set({
        /*
          LE CARTOUCHE REVIENT AVEC LE RELEVÉ — revue « Agathe » : repris
          vides, le client, l'adresse et le nord étaient effacés du dossier
          au premier enregistrement, et le PDF partait sans cartouche.
        */
        client: b.client ?? dossier?.client ?? '',
        address: b.address ?? dossier?.address ?? '',
        north: b.north ?? dossier?.north ?? null,
        cleDuReleve: b.cleDuReleve ?? null,
        /* Un plan qui s'ouvre repose ses calques. */
        ...CALQUES_DE_BASE,
        screen: 'result',
        resultOrigin: 'scan',
        scanName: b.name ?? '',
        walls: b.walls,
        // Repris au rez-de-chaussée, un tracé de l'étage s'y poserait.
        niveauCourant: trace?.niveau ?? niveauDeDepart(b.walls),
        traceEnCours: trace
          ? {
              coins: trace.coins,
              accroches: Array.isArray(trace.accroches) ? trace.accroches : [],
              aimant: trace.aimant !== false,
              epaisseur: trace.epaisseur,
            }
          : null,
        // Le tracé annulé, un plan sans mur redevient la page vierge d'où il
        // venait, pas un scan raté.
        planVierge: b.walls.length === 0,
        /*
          UN BROUILLON INCOMPLET SE REPREND QUAND MÊME — relevé
          « bug-données » : seul `walls` est vérifié à la lecture, et un
          brouillon écrit sans meubles ni plafond (version d'avant, écriture
          coupée) faisait lever « Reprendre ». Ce qui manque repart vide.

          ET LES MEUBLES REVIENNENT OÙ ON LES A LAISSÉS : le scan les a déjà
          désenchevêtrés, une reprise ne déplace rien.
        */
        openings: b.openings ?? [],
        objects: b.objects ?? [],
        rooms: b.rooms ?? [],
        fixtures: b.fixtures ?? [],
        ceiling: b.ceiling ?? [],
        /*
          TOUT CE QUI A ÉTÉ ÉCRIT EST RENDU.

          Le brouillon sauvait déjà les notes et le tableau existant ; la
          reprise, elle, les laissait sur le disque. Un filet qui retient la
          moitié de ce qui tombe est un filet qui MENT : on croit avoir tout
          retrouvé, et l'on repart sans le relevé des départs — ce quart
          d'heure debout dans un couloir devant une porte ouverte, qui est
          justement ce qui justifie le devis de remise aux normes.

          Absents des brouillons écrits par les versions d'avant : un relevé
          sauvé il y a dix minutes par l'ancienne app doit se reprendre.
        */
        notes: b.notes ?? [],
        mesures: b.mesures ?? [],
        existant: b.existant ?? null,
        reperes: reperesLus(b.reperes) ?? (dossier ? numerosDe(dossier) : null),
        photos: b.photos ?? [],
        modelPath: b.modelPath ?? null,
        // Le chiffrage d'hier aussi ; un brouillon qui n'en dit rien prend celui du dossier.
        devis: b.devis ?? dossier?.devis ?? null,
        /*
          LES RETOUCHES REVIENNENT DANS LEUR DOSSIER. Un brouillon qui porte
          un `saveId` encore en bibliothèque rouvre CE dossier : enregistrer
          retombe dans son entrée, pas dans un clone. Un brouillon d'avant,
          ou dont le dossier a été supprimé entre-temps, redevient ce qu'il
          était : un plan à enregistrer.
        */
        // Ni un dossier mis à la corbeille entre-temps (relevé
        // « bug-données ») : la retouche s'y cachait avec lui.
        currentSaveId:
          b.saveId && get().saves.some((s) => s.id === b.saveId && !s.corbeille)
            ? b.saveId
            : null,
        dirty: modifie,
        brouillon: null,
      });
      /*
        L'HISTOIRE D'UN AUTRE PLAN NE SUIT PAS — agent « novice » : après un
        plan ouvert puis quitté, « Annuler » sur le relevé repris y remettait
        les murs de l'autre plan.
      */
      clearHistory(modifie);
      dejaCompte = !!(b.saveId && get().saves.some((s) => s.id === b.saveId && !s.corbeille));
      /*
        DES APPAREILS VISÉS PENDANT CE SCAN ATTENDAIENT UN MUR — posés par une
        version d'avant, quand le scan savait encore le faire. Leur repère
        est mort avec la session de l'iPhone : personne ne peut plus les
        placer. On les NOMME donc, une fois, dans une fenêtre qu'on referme
        soi-même : c'est tout ce qu'il en reste d'utile, et un bandeau qui
        file les aurait perdus en silence.
      */
      const aReplacer = appareilsAReplacer(b.posesEnAttente);
      if (aReplacer) alerte(aReplacer.titre, aReplacer.message);
      // Le filet qui vient de vous sauver se réarme derrière vous.
      armerBrouillon(() => get().ecrireBrouillon());
      if (b.ajout) {
        const { genre, niveau, releve } = b.ajout;
        const seul = get().photoDuPlan();
        // L'étage ou la pièce coupés, par le chemin de « Terminer » : « Annuler » les retire.
        try {
          if (genre === 'etage') get().finalizeEtage(releve, niveau);
          else empilerUnReleve(releve, niveau, true);
          if (get().walls === seul.etat.walls) throw new Error('aucun mur ajouté');
          get().ecrireBrouillon();
        } catch {
          /*
            IL N'Y ENTRE PAS, IL NE SE PERD PAS : le brouillon qui le portait va se
            réécrire sans lui. Il part dans les plans d'abord (voir
            `scanCoupeAPart`) ; et le plan revient tel quel, sans une moitié d'étage.
          */
          const contenu = planDuScanCoupe(b.at, releve);
          if (contenu) scanCoupeAPart = () => garderLeScanCoupe(b.at, contenu);
          get().remettreLePlan(seul);
          alerte(
            'Scan interrompu',
            'Votre plan est intact. Le scan coupé n’a pas pu s’y ajouter : il est à part dans vos plans, pour 12 heures.',
          );
        }
      }
      if (b.at === brouillonDeLaCopie) {
        get().ecrireBrouillon();
        lacherLaCopie();
      }
    },

    rangerLeBrouillon: async (ranger) => {
      const b = get().brouillon;
      if (!b) return 'rien';
      if (estUnModeleIntact(b)) {
        get().oublierBrouillon();
        return 'rien';
      }
      const { screen, panne } = get();
      const dossier = get().saves.find((x) => x.id === b.saveId && !x.corbeille);
      const plansAvant = get().saves;
      const avant = get().photoDuPlan();
      let id: string | null = null;
      let sorte: SuiteDuRangement = 'echec';
      try {
        get().reprendreBrouillon();
        // Le plan ne s'affiche pas : on reste sur l'écran d'où l'on part.
        set({ screen });
        // Le plan se compte une fois écrit, et pas avant : voir plus bas.
        dejaCompte = true;
        ranger();
        id = get().currentSaveId;
        const range = get().saves.find((x) => x.id === id);
        sorte =
          get().saves === plansAvant || !range
            ? 'rien'
            : range.retouche
              ? 'retouche'
              : range.supprimeLe
                ? 'garde'
                : dossier && !dossier.supprimeLe
                  ? 'enregistre'
                  : 'neuf';
        if (sorte !== 'rien') {
          ecrirePlansMaintenant();
          if (!(await apresEcriture())) sorte = 'echec';
        }
      } catch {
        sorte = 'echec';
      }
      if (sorte === 'echec') {
        /*
          RIEN N'EST SUR LE DISQUE, RIEN N'A CHANGÉ : le plan ne paraît pas dans
          la liste, et le relevé attend toujours à l'accueil. Le reste de la
          bibliothèque, lui, a pu bouger pendant l'écriture : on n'y touche pas.
        */
        const saves = get().saves.flatMap((x) => (x.id !== id ? [x] : dossier ? [dossier] : []));
        set({ saves });
        if (id && !dossier) {
          ecrits.delete(id);
          AsyncStorage.removeItem(scanKey(id)).catch(() => {});
        }
        // Le filet porte toujours ce relevé : remettre le plan d'avant, vide, l'effacerait.
        draftEcrit = '';
        get().remettreLePlan(avant);
        // C'est l'appelant qui le dit : ce message-là parle d'un bouton du plan.
        set({ screen, brouillon: b, traceEnCours: null, panne });
        return sorte;
      }
      // Un plan de plus se compte ; les retouches d'un plan déjà payé, non.
      if (sorte === 'neuf') useAccountStore.getState().noterPlanCree();
      dejaCompte = sorte !== 'garde';
      if (b.at === brouillonDeLaCopie) effacerLaCopie();
      get().oublierBrouillon();
      return sorte;
    },

    oublierBrouillon: () => {
      draftEcrit = '';
      if (get().brouillon?.at === brouillonDeLaCopie) effacerLaCopie();
      set({ brouillon: null });
      AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
    },

    loadSaves: async () => {
      set({ lectureEnCours: true });
      // Une relecture commence : rien ne s'efface avant qu'elle aboutisse.
      bibliothequeChargee = false;
      try {
        /*
          LES RÉGLAGES EN UNE SEULE LECTURE, ET UN SEUL `set` — relevé de
          l'expert performance : huit `getItem` l'un après l'autre (thème,
          accent, icône, couleurs, meubles, surfaces, textures…), chacun avec
          son aller-retour natif et son `set` qui réveillait tous les
          abonnés, avant même la lecture des plans. Chaque valeur se valide
          comme avant ; seules les valables entrent dans l'unique `set`.
        */
        const [pref, accent, icone, colors, furn, surf, tex, hautNoir, heure] = await lireLesCles([
          THEME_KEY,
          ACCENT_KEY,
          ICONE_KEY,
          COLORS_KEY,
          FURNITURE_KEY,
          SURFACES_KEY,
          TEXTURES_KEY,
          HAUT_DES_MURS_KEY,
          HEURE_KEY,
        ]);
        // Avant les plans : le ménage passe dès qu'ils arrivent (voir `useMaintenant`).
        heureEcrite = Number(heure) || 0;
        heureVue = heureEcrite || Date.now();
        const reglages: Partial<ScanState> = {};
        if (pref === 'light' || pref === 'dark' || pref === 'system') {
          reglages.themePref = pref;
        }
        if (estUnAccent(accent)) reglages.accentPref = accent as string;
        /* L'icône, elle, n'est PAS reposée au démarrage : elle est déjà sur
           l'écran d'accueil, et la reposer déclencherait l'alerte du système
           à chaque lancement. On ne lit que le réglage, pour le montrer. */
        if (estUneIcone(icone)) reglages.iconePref = icone as string;
        if (colors === '1' || colors === '0') {
          reglages.showOpeningColors = colors === '1';
        }
        if (furn === '1' || furn === '0') {
          reglages.showFurniture = furn === '1';
        }
        if (surf === '1' || surf === '0') {
          reglages.showSurfaces = surf === '1';
        }
        if (tex === '1' || tex === '0') {
          reglages.showTextures = tex === '1';
        }
        if (hautNoir === '1' || hautNoir === '0') {
          reglages.hautDesMursNoir = hautNoir === '1';
        }
        if (Object.keys(reglages).length > 0) set(reglages);
        /*
          CHAQUE CLÉ DANS SA GARDE. Tout se lisait dans le même try/catch,
          et les dossiers de rangement se lisent AVANT les scans : trois
          octets abîmés dans cette petite clé-là, et la bibliothèque entière
          paraissait vide — puis le premier enregistrement réécrivait
          l'index par-dessus. Une clé d'un kilooctet effaçait trente
          chantiers.
        */
        try {
          const dossiers = await AsyncStorage.getItem(FOLDERS_KEY);
          if (dossiers) {
            const parsed = JSON.parse(dossiers) as ScanFolder[];
            if (Array.isArray(parsed)) set({ folders: parsed });
          }
        } catch {
          // Des dossiers illisibles : les scans restent, le rangement se
          // refait d'un geste.
        }
        // Chaque plan est migré dans SA garde (voir `loadLibrary`) : un plan
        // qui fait lever la migration ne vide plus la bibliothèque.
        const migres = await chargerLaBibliotheque((saves) => set({ saves }));
        // Ce qui n'a pas pu être lu se dit (voir `plansGardes`).
        set({ plansIllisibles: plansGardes() });
        /*
          LES PLANS MIGRÉS S'ÉCRIVENT UNE FOIS, estampillés — un instant après
          le chargement, comme tout enregistrement. Le lancement suivant
          saute leurs migrations (voir `SCHEMA_PLAN`).
        */
        if (migres > 0) persistSoon(get().saves);
        // La file des suppressions à rejouer : lue avant toute reprise.
        await chargerLaFile();
        // Ce qui a passé ses douze heures pendant que l'app dormait s'en va.
        // Dans SA garde (relevé « bug-données ») : un ménage qui lève ne
        // coûte plus le relevé interrompu ni le balayage des modèles.
        try {
          get().purgerLesEchus();
        } catch {
          // Le ménage se refera à la prochaine minute (voir `useMaintenant`).
        }
        /*
          LE RELEVÉ INTERROMPU, retrouvé au démarrage.

          On ne le reprend PAS d'office : l'utilisateur a pu quitter
          volontairement un essai raté, et se voir imposer son retour serait
          pire que de l'avoir perdu. L'écran d'accueil pose la question.

          UNE LECTURE RATÉE N'EFFACE RIEN — lecture « robustesse » : le
          stockage qui ne répondait pas une fois au lancement coûtait le
          relevé, pourtant intact. Il se relira au lancement suivant.
        */
        let filetLu = true;
        const lireLeFilet = (cle: string) =>
          AsyncStorage.getItem(cle).catch(() => {
            filetLu = false;
            return null;
          });
        const brutDuFilet = await lireLeFilet(DRAFT_KEY);
        try {
          const brut = brutDuFilet;
          if (brut) {
            const b = JSON.parse(brut) as BrouillonScan;
            // Un brouillon vide n'a rien à proposer.
            if (b && Array.isArray(b.walls) && (b.walls.length > 0 || traceDuBrouillon(b))) {
              if (contenuCompris(b)) set({ brouillon: filetSain(b) });
              else {
                // Le prochain relevé écrirait par-dessus : il devient un plan gardé.
                const id = `brouillon-${b.at}`;
                if (await garderTelQuel(id, JSON.stringify({ ...b, id, createdAt: b.at, updatedAt: b.at }))) {
                  set({ plansIllisibles: plansGardes() });
                  persistSoon(get().saves);
                  await AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
                }
              }
            } else {
              await AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
            }
          }
        } catch {
          // Laissé là, il referait trébucher CHAQUE démarrage.
          if (brutDuFilet) await mettreLIllisibleDeCote(DRAFT_KEY, brutDuFilet);
        }
        /*
          L'APP S'EST FERMÉE EN PLEIN SCAN : la dernière pièce vue revient comme
          un relevé interrompu, par le même chemin qu'à « Terminer ».

          L'ÉTAGE OU LA PIÈCE RETROUVE SON PLAN (voir `planDeLaNote`) : le
          brouillon porte alors les deux.

          LA PLACE EST PEUT-ÊTRE PRISE, par le brouillon d'un autre plan ou par un
          texte illisible que le disque plein n'a pas laissé mettre de côté. On
          n'écrit pas dessus, et l'on ne pose pas deux questions : la copie entre
          dans les plans, pour douze heures. Laissée où elle est, le scan suivant
          l'effacerait.

          LA COPIE NE S'EFFACE QU'UNE FOIS LE RELEVÉ ÉCRIT : disque plein, elle
          reviendra au lancement suivant.
        */
        const placePrise = !!(await lireLeFilet(DRAFT_KEY));
        try {
          const attend = get().brouillon;
          const note = await AsyncStorage.getItem(AJOUT_KEY)
            .then((x) => (x ? (JSON.parse(x) as NoteDAjout) : null))
            .catch(() => null);
          let sien: BrouillonScan | null = null;
          try {
            sien = planDeLaNote(note, attend, get().saves);
          } catch {
            // Son plan ne se relit pas : le scan revient à part.
          }
          const copie = !filetLu || get().scanning ? null : await prendreLaCopie();
          const contenu = copie && planDuScanCoupe(copie.at, copie.releve);
          // Rien à en tirer, ou le brouillon la porte déjà : l'app s'était fermée avant de l'effacer.
          if (copie && (!contenu || attend?.at === copie.at)) effacerLaCopie();
          else if (copie && contenu) {
            let b: BrouillonScan | null = placePrise ? null : { at: copie.at, ...contenu };
            // Un plan écrit APRÈS la copie porte déjà ce scan : la panne est venue à la toute fin.
            if (sien && note && (attend || !placePrise) && copie.at >= Math.max(note.at, sien.at)) {
              b = { ...sien, at: copie.at, ajout: { genre: note.genre, niveau: note.niveau, releve: copie.releve } };
            }
            if (b) {
              set({ brouillon: b });
              if (await AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(b)).then(() => true, () => false)) effacerLaCopie();
              else {
                brouillonDeLaCopie = b.at;
                garderLaCopie();
              }
            } else {
              // Sans l'attendre : l'accueil s'ouvre pendant ce temps.
              garderLeScanCoupe(copie.at, contenu).then((ok) => (ok ? effacerLaCopie() : garderLaCopie()));
              astuce('Un scan interrompu est dans vos plans, pour 12 heures.', { icone: 'save', partout: true });
            }
          }
        } catch {
          // Une copie qui ne donne pas de plan ne coûte que le scan coupé : une autre version saura peut-être.
          garderLaCopie();
        }
        const brutDuChoix = await lireLeFilet(CHOIX_KEY);
        try {
          const brut = brutDuChoix;
          const b = brut ? (JSON.parse(brut) as BrouillonScan) : null;
          // Écrit par une version plus récente, il attend sur le disque qu'elle revienne.
          if (b && Array.isArray(b.walls) && b.walls.length > 0 && Array.isArray(b.choix?.points) && contenuCompris(b)) {
            const { choix, ...plan } = filetSain(b);
            // Une étape illisible : plus de choix possible, le relevé s'ouvre à lui seul.
            const entier = choix!.points.every((p) => p && Array.isArray(p.walls));
            set({
              choixGarde: entier ? { ...plan, choix: { ...choix!, points: choix!.points.map(filetSain) } } : { ...plan, saveId: undefined },
            });
          }
        } catch {
          if (brutDuChoix) await mettreLIllisibleDeCote(CHOIX_KEY, brutDuChoix);
        }
        /*
          LE GRAND BALAYAGE DES MODÈLES, une fois par ouverture.

          Effacer le modèle d'un scan supprimé ne rend rien à qui ne supprime
          jamais de scan — et ce sont justement les modèles entassés par les
          versions précédentes, quand rien n'était effacé, qui ont fini par
          remplir le téléphone du patron au point qu'une mise à jour ne
          tenait plus.

          On balaie donc au démarrage, en donnant tout ce que la bibliothèque
          et le brouillon réclament encore. Le natif ne touche qu'aux
          `scan-….usdz` de la racine des Documents : rien de ce que l'app
          n'a pas écrit elle-même n'est en jeu.
        */
        const apres = get();
        // Un plan gardé (voir `gardes`) ne dit pas son modèle : tant qu'il y
        // en a un, rien ne s'efface. Ni un relevé interrompu qu'on n'a pas pu lire.
        if (gardes.size === 0 && filetLu) {
          cleanModelFiles(
            [
              ...apres.saves.map((s) => s.modelPath),
              apres.brouillon?.modelPath ?? null,
              apres.choixGarde?.modelPath ?? null,
              apres.modelPath,
            ].filter((m): m is string => !!m),
          ).then((octets) => {
            if (octets > 0) set({ placeRendue: octets });
          });
        }
      } catch {
        // Stockage illisible : on repart des valeurs en mémoire.
      }
      // Lue ou illisible, la question est tranchée : ce que `saves` contient
      // maintenant est TOUT ce que le téléphone avait. La reprise du compte
      // peut s'y comparer sans risquer le doublon.
      set({ savesCharges: true, lectureEnCours: false });
    },

    /*
      LE LENDEMAIN D'UNE RÉINSTALLATION.

      Le téléphone est neuf ou l'app a été réinstallée : les Documents sont
      vides, mais le compte, lui, garde les relevés. On les redescend une
      seule fois — et le marqueur qui le dit part avec l'application, donc
      une vraie réinstallation le refera, et un lancement ordinaire jamais.

      L'ordre compte : sans compte connecté, on ne marque RIEN. Le patron
      ouvre souvent l'app avant de se connecter, et une reprise déclarée
      faite alors qu'elle n'a rien repris serait une bibliothèque perdue
      pour de bon.
    */
    repriseAuBesoin: async () => {
      if (!get().savesCharges) return 0;
      const qui = identiteDuCompte();
      if (!qui) return 0;
      try {
        if (await AsyncStorage.getItem(REPRISE_KEY)) return 0;
      } catch {
        // Marqueur illisible : mieux vaut une reprise de trop qu'une
        // bibliothèque vide. `reprendreDuCompte` ne pose que ce qui manque.
      }
      const repris = await get().reprendreDuCompte(qui);
      /*
        UNE REPRISE MANQUÉE SE RETENTE — revue « Thomas » : le serveur muet
        au premier lancement, la reprise était déclarée faite, et la
        bibliothèque restait vide pour toujours. On ne pose le marqueur
        qu'une fois le serveur entendu, et l'on dit ce qui est revenu.
      */
      if (repris < 0) return 0;
      /*
        UN SEUL PLAN COUPÉ EN ROUTE SUFFIT À LA RETENTER — testeur
        « robustesse » : deux plans sur trois redescendus, le réseau lâche,
        et le troisième restait au serveur sans que personne n'aille plus le
        chercher. Au lancement suivant, seul lui repart : les autres sont là.
      */
      if (!repriseARefaire) AsyncStorage.setItem(REPRISE_KEY, String(Date.now())).catch(() => {});
      if (repris > 0) {
        astuce(`${repris} plan${repris > 1 ? 's' : ''} récupéré${repris > 1 ? 's' : ''} depuis votre compte.`, { icone: 'save', partout: true });
      }
      return repris;
    },

    rejouerLesSuppressions: () => rejouerPour(identiteDuCompte()),

    oublierPlanIllisible: async (id) => {
      if (!gardes.has(id)) return;
      gardes.delete(id);
      set({ plansIllisibles: plansGardes() });
      await AsyncStorage.removeItem(scanKey(id)).catch(() => {});
      // L'index le lâche aussi : la prochaine écriture le réécrit sans lui.
      persistSoon(get().saves);
    },

    openSave: (id) => {
      const found = get().saves.find((s) => s.id === id);
      if (!found) return;
      // Ce plan existe déjà : il a été payé le jour de sa création — sauf
      // s'il n'est que gardé douze heures, et qu'on ne l'a jamais enregistré.
      dejaCompte = !found.supprimeLe;
      /*
        LES MODIFICATIONS QUI ATTENDAIENT REVIENNENT À L'ÉCRAN, et le plan
        se rouvre « à enregistrer » : on reprend exactement là où on l'avait
        laissé. Le plan enregistré, lui, n'a pas bougé — « Abandonner les
        modifications » y ramène.
      */
      const enAttente = !!found.retouche || !!found.supprimeLe;
      const save = relireLePlan({ ...found, ...(found.retouche ? found.retouche.plan : null) });
      /*
        UN PLAN D'AVANT PREND SES NUMÉROS ICI (voir `numerosDe`), et ils
        s'écrivent dans son entrée sans la dater ni la dire modifiée : rien n'y
        change que ce qu'on lisait déjà.
      */
      const numeros = numerosDe(found);
      if (numeros && !reperesLus(found.reperes)) {
        const saves = get().saves.map((x) => (x.id === id ? { ...x, reperes: numeros } : x));
        set({ saves });
        persistSoon(saves);
      }
      const reperes = reperesLus(found.retouche?.plan.reperes) ?? numeros;
      set({
        modelPath: save.modelPath,
        scanName: save.name,
        client: save.client ?? '',
        address: save.address ?? '',
        currentSaveId: save.id,
        // Un tracé appartient au plan qu'on quitte.
        traceEnCours: null,
        // Rouvert dans la même session, il reconnaît encore ses passages.
        cleDuReleve: save.cleDuReleve ?? null,
        rooms: save.rooms,
        walls: save.walls,
        // Revue « Hugo » : le niveau regardé dans un AUTRE plan restait
        // affiché ; le plan s'ouvrait sur un étage vide, « Aucun mur détecté ».
        niveauCourant: niveauDeDepart(save.walls),
        openings: save.openings,
        // TEL QU'ON L'A LAISSÉ : désenchevêtrer est l'affaire du scan (et de la
        // migration des vieux plans). À chaque ouverture, un meuble posé
        // exprès contre un autre se déplaçait tout seul.
        objects: save.objects,
        fixtures: save.fixtures ?? [],
        photos: save.photos ?? [],
        ceiling: save.ceiling ?? [],
        // Les relevés d'avant les notes n'en portent aucune, et c'est bien.
        notes: save.notes ?? [],
        mesures: save.mesures ?? [],
        // Un dossier ouvert n est pas un plan vierge, meme s il est vide.
        planVierge: false,
        // Le tableau trouvé sur place revient avec son relevé.
        existant: save.existant ?? null,
        reperes,
        pendingJoin: null,
        ecarte: null,
        // L'arrivage appartient au scan qui vient de finir : ouvert sur un
        // autre dossier, le popup proposerait d'y intégrer les meubles
        // d'un autre logement.
        arrivage: null,
        north: save.north ?? null,
        // Le chiffrage d'hier suit son plan — surtout pas celui du chantier d'avant.
        devis: save.devis ?? null,
        dirty: enAttente,
        resultOrigin: 'library',
        /* Un plan qui s'ouvre repose ses calques. */
        ...CALQUES_DE_BASE,
        // Un relevé qui a ses couleurs se rouvre en couleurs.
        ...((save.walls ?? []).some((w) => !!w.color) ? { showTextures: true } : {}),
        screen: 'result',
      });
      clearHistory(enAttente);
      // Vingt prises ajoutées sur place méritent le même filet qu'un scan.
      armerBrouillon(() => get().ecrireBrouillon());
    },

    mettreALaCorbeille: (id) => {
      const st = get();
      if (!st.saves.some((x) => x.id === id && !x.corbeille)) return;
      const saves = st.saves.map((x) => (x.id === id ? { ...x, corbeille: Date.now() } : x));
      set({
        saves,
        ...(st.currentSaveId === id ? { currentSaveId: null, arrivage: null } : null),
      });
      persistSoon(saves);
    },

    restaurerDeLaCorbeille: (id) => {
      const st = get();
      if (!st.saves.some((x) => x.id === id && x.corbeille)) return;
      const saves = st.saves.map((x) => {
        if (x.id !== id) return x;
        /*
          RESTAURER N'EST PAS MODIFIER — relevé « bug-données » : le plan
          revenait « modifié aujourd'hui », remontait en tête du tri par
          date et Spotlight le datait du jour. Il revient tel qu'il était.
        */
        const rendu: SavedScan = { ...x };
        delete rendu.corbeille;
        return rendu;
      });
      set({ saves });
      persistSoon(saves);
    },

    viderLaCorbeille: () => {
      for (const x of get().saves.filter((s) => s.corbeille)) get().deleteSave(x.id);
    },

    deleteSave: (id) => {
      const st = get();
      const parti = st.saves.find((s) => s.id === id);
      /*
        UN PLAN SUPPRIMÉ DU TÉLÉPHONE NE RESTE PAS SUR LE SERVEUR — même
        supprimé sans réseau (relevé « bug-données ») : la demande entre
        d'abord dans la file écrite sur le disque, et n'en sort que quand le
        serveur l'a confirmée (voir `SuppressionEnAttente`).
      */
      const qui = identiteDuCompte();
      if (qui) {
        const demande: SuppressionEnAttente = { scan: id, identifiant: qui.identifiant, le: Date.now() };
        changerLaFile((f) => [...f.filter((e) => !(e.scan === id && e.identifiant === qui.identifiant)), demande])
          .then(() => retirerPlan(qui, id))
          .then((ok) => {
            if (ok === true) {
              return changerLaFile((f) => f.filter((e) => !(e.scan === id && e.identifiant === qui.identifiant)));
            }
          })
          .catch(() => {
            // Sans réseau : la demande attend dans la file, elle sera rejouée.
          });
      }
      const saves = st.saves.filter((s) => s.id !== id);
      // Les photos de repérage vivent dans les Documents de l'app : sans
      // ce ménage, elles s'accumulent pour toujours, sans que personne
      // puisse les retrouver ni les effacer. On ne touche qu'à celles que
      // plus aucun scan ne réclame.
      /*
        UN PLAN ABÎMÉ NE BLOQUE PAS LE MÉNAGE DES AUTRES — relevé
        « bug-données » : des `photos` qui n'étaient pas une liste, dans UN
        plan, faisaient lever chaque suppression de la bibliothèque.
      */
      const cheminsDe = (s: SavedScan | undefined) =>
        (Array.isArray(s?.photos) ? s.photos : [])
          .map((p) => p?.path)
          .filter((p): p is string => typeof p === 'string');
      /*
        NI CE QU'UNE RETOUCHE, LE PLAN À L'ÉCRAN OU LE BROUILLON RÉCLAMENT
        ENCORE — agent « données » : une photo prise dans A, gardée par sa
        retouche, puis dupliquée dans B, partait avec B.
      */
      const gardees = new Set([
        ...saves.flatMap(cheminsDe),
        ...saves.flatMap((s) => cheminsDe(s.retouche?.plan as SavedScan | undefined)),
        ...(st.currentSaveId !== id ? cheminsDe({ photos: st.photos } as SavedScan) : []),
        ...cheminsDe(st.brouillon as unknown as SavedScan | undefined),
        ...cheminsDe({ photos: photosDuChoix(st.choixGarde) } as SavedScan),
      ]);
      const aEffacer = cheminsDe(parti).filter((p) => !gardees.has(p));
      // Ni ce qu'un plan gardé réclame peut-être (voir `gardes`).
      if (gardes.size === 0) deletePhotoFiles(aEffacer);
      /*
        LE MODÈLE 3D PART AVEC SON SCAN.

        Chaque relevé écrit un `scan-….usdz` de plusieurs mégaoctets dans les
        Documents, et rien ne l'effaçait jamais : la place ne revenait qu'en
        désinstallant l'app. Une mise à jour a fini par ne plus tenir sur le
        téléphone.

        On envoie les modèles ENCORE réclamés plutôt que celui qui part : le
        natif efface tout le reste, ce qui emporte du même coup les orphelins
        laissés par les versions d'avant. Le modèle du plan à l'écran reste
        gardé même si sa sauvegarde s'en va — on ne retire pas la 3D des mains
        de qui la regarde.
      */
      if (parti?.modelPath && gardes.size === 0) {
        const modeles = saves
          .map((s) => s.modelPath)
          .concat(st.modelPath, st.choixGarde?.modelPath ?? null)
          .filter((m): m is string => !!m);
        cleanModelFiles(modeles);
      }
      set({
        saves,
        // Supprimer le scan courant emporte aussi sa question de fin de
        // scan : l'arrivage appartient au scan qui vient de finir.
        ...(st.currentSaveId === id
          ? { currentSaveId: null, arrivage: null }
          : null),
      });
      persistSoon(saves);
    },

    repartirANeuf: () => {
      /*
        UN SCAN NEUF N'HÉRITE DE RIEN — revue « Agathe » : lancé de
        l'accueil, il gardait les notes, les cotes à la règle, le tableau
        existant, le devis et l'étage du chantier d'avant, qui
        s'imprimaient dans le PDF du nouveau client. `reset` sait tout ce
        qu'il faut oublier ; on garde seulement l'écran où l'on est.
      */
      const ecran = get().screen;
      get().reset();
      set({ screen: ecran });
    },

    commencerAuClavier: () => {
      /*
        On repart d'un plan VIERGE, comme après un scan raté : le dossier
        ouvert précédemment n'a rien à faire ici, et son nom encore moins.
        `resultOrigin` dit « scan » parce que c'est un relevé qui commence,
        même sans caméra — c'est ce qui commande le retour de l'écran.
      */
      get().reset();
      set({
        planVierge: true,
        /* Un plan qui s'ouvre repose ses calques. */
        ...CALQUES_DE_BASE,
        screen: 'result',
        // Deux plans du même jour ne portent pas le même nom (revue « Inès »).
        scanName: nomDuJour(
          jourEnLettres(new Date().getDate(), new Date().getMonth()),
          get().saves.map((x) => x.name),
        ),
        resultOrigin: 'scan',
        niveauCourant: NIVEAU_RDC,
      });
      // `reset` vient d'arrêter la minuterie : un plan au clavier se
      // construit sous le même filet qu'un scan.
      armerBrouillon(() => get().ecrireBrouillon());
    },

    ouvrirExemple: () => ouvrirUnModele(NOM_EXEMPLE, appartementExemple()),

    creerLExemple: () => {
      get().ouvrirExemple();
      get().commitCurrent();
      // Le filet de tout plan qu'on ouvre : ce qu'on y fera survit à une panne.
      armerBrouillon(() => get().ecrireBrouillon());
    },

    ouvrirLogement: (cle) => ouvrirUnModele(nomDuLogement(cle), logementPret(cle)),

    reset: () => {
      /*
        UN NOUVEAU SCAN EFFACE LE FILET.

        Le brouillon décrit LE relevé en cours ; en repartir un autre le rend
        caduc, et le garder ferait proposer au démarrage suivant un relevé
        que l'utilisateur vient lui-même de jeter.
      */
      arreterBrouillon();
      draftEcrit = '';
      /*
        LE PASSÉ NE SURVIT PAS À UN NOUVEAU RELEVÉ.

        L'historique était de portée MODULE : il traversait le « Nouveau
        scan » sans broncher, et une annulation ramenait alors le plan
        précédent — sans son entrée de bibliothèque, sans son nom, sorti de
        nulle part. Le filet s'était transformé en piège.
      */
      clearHistory(false);
      // Un nouveau relevé se paie, lui : la marque tombe avec l'ancien.
      dejaCompte = false;
      AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
      set({
        screen: 'home',
        brouillon: null,
        traceEnCours: null,
        scanning: false,
        paused: false,
        processing: false,
        error: null,
        mursDouteux: 0,
        murDouteux: null,
        murValideA: 0,
        trouContour: 0,
        complementEnCours: false,
        // Un autre relevé commence : les passages de l'iPhone ne sont plus les siens.
        cleDuReleve: null,
        wallCount: 0,
        objectCount: 0,
        doorCount: 0,
        windowCount: 0,
        modelPath: null,
        scanName: '',
        currentSaveId: null,
        dirty: false,
        rooms: [],
        walls: [],
        openings: [],
        objects: [],
        fixtures: [],
        photos: [],
        ceiling: [],
        notes: [],
        mesures: [],
        existant: null,
        reperes: null,
        north: null,
        // Le popup de fin de scan appartient au scan qui vient de finir.
        arrivage: null,
        /*
          ET TOUT CE QUI DÉSIGNE LE CHANTIER PRÉCÉDENT.

          Trouvé en comparant, champ par champ, ce que l'état contient et ce
          que ce `reset` reposait : cinquante-neuf champs de données,
          vingt-huit reposés à la main. Une liste écrite à la main finit
          toujours par prendre du retard sur la structure qu'elle décrit.

          LE NOM ET L'ADRESSE SONT LE PIRE DES SIX, et de loin : ils vont
          dans le CARTOUCHE DU PDF. On relève un logement rue Pasteur, on en
          relève un autre le lendemain, on exporte — et l'on tend à quelqu'un
          un dossier au nom d'un autre, avec son adresse. Ce n'est pas un
          défaut d'affichage, c'est une fuite entre deux clients.

          L'ÉTAGE COURANT LAISSAIT UN PLAN VIDE : les murs d'un relevé neuf
          sont au niveau zéro, et rester au premier ne montrait rien. Un plan
          vide après un scan se lit comme un scan raté — on recommence, et ça
          refait la même chose.

          L'ÉTAGE ARMÉ, lui, faisait atterrir le scan SUIVANT au premier
          étage d'un dossier qui n'avait rien demandé. Le code connaît ce
          piège : il le désarme à l'abandon et à l'échec du post-traitement,
          mais pas quand on repart d'un relevé neuf.
        */
        // Vides, pas absents : l'export les lit comme du texte (diagnostic
        // du patron : « Cannot read property 'trim' of undefined »).
        client: '',
        address: '',
        niveauCourant: 0,
        etageEnCours: null,
        panne: null,
        pendingJoin: null,
        ecarte: null,
        // Et le chiffrage : gardé, celui d'un chantier s'écrirait dans le dossier du suivant.
        devis: null,
      });
    },
  };
});

/**
 * CE QU'ÉCRIRAIT UNE ACTION, SANS RIEN ÉCRIRE — l'état d'après, ou `null` si
 * l'action n'a rien changé (un mur introuvable, un geste refusé).
 *
 * Relevé des testeurs (fluidité du plan 2D) : « chaque image d'un coin,
 * d'un côté ou d'une pièce tirée redessine deux fois tout l'écran et tout
 * l'éditeur » — deux cent dix millisecondes par image sur l'exemple, trois
 * cent soixante-dix sur trente pièces. Le meuble avait déjà sa parade : il
 * vit « en vol » pendant le geste, et le magasin n'apprend sa place qu'au
 * lâcher (voir `useEnVol`). Les murs et les pièces la prennent à leur tour
 * (voir `store/planEnVol`).
 *
 * Mais leurs gestes passent par des actions longues — la soudure des coins,
 * le dédoublement d'une cloison mitoyenne, les menuiseries qui suivent, la
 * pièce recousue à ses voisines. Les recopier pour le vol, c'était deux
 * formules qui divergeraient un jour, et un mur qui saute au lâcher. On
 * EXÉCUTE donc l'action elle-même, sur une copie : elle lit et écrit l'essai
 * (voir les deux portes `get` et `set` du magasin), l'historique n'en garde
 * rien, et personne n'est réveillé. Le doigt voit exactement ce que le
 * lâcher écrira — c'est la même action, une fois pour de vrai.
 *
 * `action` reçoit l'état du magasin : elle appelle l'action voulue dessus
 * (`(st) => st.moveWallPoint(…)`). Tout se passe dans l'appel, sans rien
 * d'asynchrone : l'essai est retiré avant de rendre la main.
 */
export function simuler(action: (st: ScanState) => void): ScanState | null {
  // Pas d'essai dans un essai : le second écrirait dans le premier.
  if (essaiABlanc) return null;
  const essai = { etat: useScanStore.getState(), ecrit: false };
  essaiABlanc = essai;
  try {
    action(essai.etat);
  } finally {
    essaiABlanc = null;
  }
  return essai.ecrit ? essai.etat : null;
}

/**
 * LE DOIGT S'EST LEVÉ : le prochain geste sera une annulation de plus.
 *
 * L'historique fusionne les pas d'un geste continu par leur clé et l'horloge
 * (huit dixièmes de seconde, voir `pushHistory`). Un geste « en vol » n'écrit
 * qu'une fois, au lâcher ; sans cette fermeture, deux coins tirés coup sur
 * coup — le même, à moins d'une seconde — ne feraient qu'un « Annuler ».
 */
export function cloreLeGesteDansLHistorique(): void {
  lastKey = '';
}

useScanStore.subscribe((st, avant) => {
  if (st.rooms !== avant.rooms || st.screen !== avant.screen) direLesPiecesAPlacer(st);
});
