import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  Line,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
  Polygon,
} from 'react-native-svg';

/*
  UN CERCLE ANIMABLE : le halo d'une lampe respire, et une valeur animée ne
  se pose pas sur une balise SVG ordinaire.
*/
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
import {
  RoomScanCanvas,
  RoomScanVisite,
  passerLaMaquette,
  poserLeveeDeMaquette,
  poserOrbiteDeMaquette,
  saitTenir,
} from 'react-native-room-scan';
import {
  cameraOrbite,
  grandissement,
  maillageDeLaMaquette,
  maquetteParEtapes,
  type MaillageDeMaquette,
  projeterParLaCamera,
  avanceDeLaCible,
  reculDeLOeil,
} from '../geometry/maquette3d';
import { frM2 } from '../ui/mots';
import { maillageDesMeubles, meublesParEtapes } from '../geometry/modeles3d';
import { dunTrait, parTranches, type ParEtapes } from '../geometry/parEtapes';
import { groupesDesAppareils, habillerLesTableaux } from '../geometry/appareils3d';
import { affinerSousLesLampes } from '../geometry/flaques';
import { foyersDeLaScene, foyersEnNombres } from '../geometry/lumieres';
import { emprisesDesReflets } from '../geometry/reflets';
import { baiesDuJour, baiesEteintes } from '../geometry/jourvisite';
import { RAIL_VIDE, railDuReleve } from '../geometry/existant';
import { useTableauDeReference } from '../store/tableauDeReference';
import { grouperTraces } from '../ui/traces';
import { suivreOuverture, type Suivi3d } from '../ui/ouvertures3d';
import { PLUS_LONG_QUE_PREVU, secoursDePremiereImage, usePlusLongQuePrevu } from '../ui/premiereImage';
import { facadesACoter } from '../geometry/cotes3d';
import { facadesEpaisses, partsDedans } from '../geometry/poche';
import { obstaclesDesCotes, pleinsDeLaMaison, rangerLesCotes } from '../ui/cotesEcran';
import { rangerLesEtiquettes, type Etiquette3D } from '../ui/etiquettes3d';
import { mettreAPlat } from '../ui/canevas';
import { estUnGlissement, estUnTap } from '../ui/geste';
import { estSombre, themedStyles, useTheme, type Palette } from '../theme';
import {
  filtrerAuNiveau,
  pointOnSeg,
  roomOf,
  roomParts,
  segLength,
  wallQuads,
  type Pt,
  type WallSeg,
  solDesMurs,
} from '../geometry/floorplan';
import type { TraceGaine } from '../geometry/routing';

/** Milieu d'une ouverture, au sol. */
const midOf = (o: WallSeg): Pt => ({
  x: (o.a.x + o.b.x) / 2,
  z: (o.a.z + o.b.z) / 2,
});
import {
  faceDepth,
  buildScene,
  sceneParEtapes,
  ajusterBlocs,
  masquesDeScene,
  coupeDevant,
  cutawayOpacity,
  dosTourne,
  povProjector,
  visibleAvecLeMur,
  type PovCamera,
  isHiddenFace,
  sceneFraming,
  shadeFill,
  roomRanks,
  type P3,
  type Scene,
  type ScenePalette,
} from '../geometry/scene3d';
import { hiddenByBox } from '../geometry/furniture';
import {
  contourDuVolume,
  meublesDeLaPiece,
  wetZones,
} from '../geometry/volumes';
import { DUREE_LEVEE, hauteurLevee } from '../ui/levee';
import { reduireLesAnimations, useReduceMotion } from '../ui/useReduceMotion';
import { contexteDuPoint, eclatDe, type Eclat } from '../geometry/lumieres';
import { luminaireDe } from '../geometry/luminaires';
import { jalonsDuRuban } from '../geometry/ruban';
import { ECLAT_LAMPE,
  ENCRE_DES_MURS,
  ENCRE_DES_MURS_SOMBRE,
  MAQUETTE,
  crepuscule,
  dorer,
  soiree,
  matieresDesSols,
  plinthesDesPieces,
} from '../ui/maquette';
import { hexDePeinture } from '../ui/peintures';
import { accentsDesPieces, solsDesPieces } from '../ui/habillage';
import { useModeElec } from '../store/usage';
import { parImage } from '../ui/parImage';
import { haptic } from '../ui/haptic';
import { floorsOf, useScanStore } from '../store/scanStore';
import { CardinalRing } from './CardinalRing';
import { Text } from './Texte';
import {
  FIXTURES,
  assemblyTag,
  faceX,
  facePoint,
  pieceDuCote,
  postsOf,
  wallFace,
  type Fixture,
  type FixtureKind,
} from '../geometry/electrical';
import { fixturePlacement, roomInputsOf, volumesDesAppareils, type Circuit } from '../geometry/nfc15100';
import { apresUnAppui, groupesDeLaPlaque } from '../geometry/allumage';
import { lesAppliques, lesLampes } from '../geometry/lampes';
import { horsDesMurs, masquesPour, ouvertureDuVoile, pansPleins, solVisible } from '../geometry/lumiereCachee';
import { type CeilingFixture } from '../geometry/ceiling';
import { enInclinant, tourDuLogement, vueEntre, type CadreDeLaMaquette } from '../ui/vueMaquette';
import { type CadreDuMur } from '../geometry/vueDuMur';
import {
  PASSAGE,
  dureeDuRetour,
  posesDuPassage,
  vueEnRoute,
  type CheminDuPassage,
  type SensDuPassage,
} from '../ui/passageMaquette';
import { annoncerLaMaquette, cleDeLaMaquette } from '../ui/realiteAugmentee';
import { circuitMarks, markColor } from '../geometry/schema';

/** Paramètres de caméra de la vue 3D (contrôlables de l'extérieur). */
export interface View3DParams {
  theta: number;
  tilt: number;
  zoom: number;
  ox: number;
  oy: number;
}

export const DEFAULT_VIEW3D: View3DParams = {
  theta: -32,
  /* Le logement vu d'assez haut pour lire chaque pièce derrière des murs pleins. */
  tilt: 34,
  zoom: 1,
  ox: 0,
  oy: 0,
};

/** Le cartouche d'une pièce : à la mesure de ses mots, et la même boîte pour le ranger et le dessiner. */
const tailleDeLEtiquette = (nom: string, aire: string) => ({
  w: Math.max(46, Math.max(nom.length, aire.length) * 6 + 14),
  h: nom ? 38 : 24,
});

/** La même, réduite à son nom. */
const HAUTEUR_DU_NOM = 22;

const rad = (d: number) => (d * Math.PI) / 180;

/**
 * DE COMBIEN DE DEGRÉS ON PEUT SE PASSER D'UN NOUVEAU CLASSEMENT.
 *
 * Le classement exact — chaque face départagée au pixel, là où elle en
 * recouvre une autre — coûte quelques millisecondes sur un logement meublé,
 * et rien du tout sur une pièce nue. Le seuil était FIXE, à quatre degrés,
 * réglé pour le pire cas : une pièce vide payait donc le prix d'un T5
 * meublé, et laissait passer des percées qu'elle aurait pu s'épargner.
 *
 * Mesure au banc `percemur`, sur deux pièces meublées, en comptant les
 * angles où un meuble traverse un mur pendant la rotation :
 *
 *     ordre frais 0 · 1° 0 · 2° 3 · 3° 3 · 4° 6 · 6° 9 · 8° 13
 *
 * À un degré, il n'y a plus rien à voir. Le seuil suit donc ce que le
 * classement a COÛTÉ la dernière fois : un degré tant qu'il reste sous deux
 * millisecondes et demie, quatre au-delà. Personne ne paie pour la scène du
 * voisin.
 */
export function seuilDeReclassement(coutMs: number): number {
  return Math.max(1, Math.min(4, Math.round(coutMs / 2.5)));
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * LA TAILLE DU SIGLE (PC, INT…) SUIT LE ZOOM.
 *
 * Relevé du patron : « même en dézoomé ils sont trop gros — il faut une
 * intelligence de zoom qui augmente la taille des noms avec ». Écrit en 10
 * fixe, « PC » couvrait la moitié d'une chambre vue de loin. La taille est
 * donc une fonction du zoom (pixels par mètre), bornée aux deux bouts :
 * discret de loin sans devenir illisible, et jamais plus gros qu'avant de
 * près — au-delà, c'est la désignation longue qui prend le relais.
 */
/**
 * LA TOLÉRANCE DE LA CIBLE D'UN INTERRUPTEUR, en pixels d'écran.
 *
 * Relevé du patron : « élargis un tout petit peu la zone autour de
 * l'interrupteur pour que le clic soit plus facile ». Vingt-deux points : le
 * doigt d'un adulte en couvre quarante-quatre — c'est le chiffre que la maison
 * emploie déjà pour la CIBLE des appareils sur le plan —, mais un interrupteur
 * a des voisins, et une cible trop large volerait l'appui du mécanisme d'à
 * côté. La moitié du doigt, donc : assez pour rattraper la visée, assez peu
 * pour que deux commandes voisines restent distinctes.
 */
export const RAYON_CIBLE = 22;

/**
 * LA PORTÉE D'UNE LAMPE, EN MÈTRES — et non en pixels.
 *
 * Relevé du patron, capture à l'appui : « un plan 3D dézoomé avec la lumière
 * allumée fait que la lumière devient trop grosse pour le plan ».
 *
 * Les trois cercles du halo avaient des rayons écrits EN PIXELS D'ÉCRAN — 54,
 * 26 et 9 — posés à l'œil sur une maquette vue de près. Dézoomé, un logement
 * entier tient dans cent cinquante pixels : un halo de cinquante-quatre le
 * noie, et l'on ne voit plus qu'une tache jaune. C'est la faute que cette
 * maison connaît sous un autre nom — un réglage nommé par son chiffre, qui ne
 * vaut que pour le cadrage où on l'a posé.
 *
 * ET CE N'EST PAS UNE PORTÉE — c'est une MARQUE. Relevé du patron, après
 * l'avoir vu tourner : « fais moins gros les lumières allumées au clic d'un
 * interrupteur, divise par 2 l'étendue. On veut juste voir que ça allume. »
 *
 * La première version valait un mètre dix : la portée utile d'un point lumineux
 * de plafond sur le sol, ce qu'on voit s'éclairer sous une suspension. Le
 * raisonnement était juste et le résultat trop gros — mesuré sur le rendu réel,
 * soixante-trois points de rayon à zoom 1, et un diamètre qui couvrait 32 % de
 * la largeur du logement dessiné, à TOUS les cadrages puisqu'il suit l'échelle.
 * Une pièce sur trois passait en jaune pour dire qu'une ampoule est allumée.
 *
 * CINQUANTE-CINQ CENTIMÈTRES : ce qu'il faut pour voir qu'une lampe est
 * allumée sans éclairer la pièce. Le halo ne simule rien, il signale — et le
 * nom suit le sens, parce qu'un nom qui dit « portée » sur une marque est un
 * commentaire qui ment. Il reste EN MÈTRES, et se projette avec l'échelle de la
 * maquette : c'est la leçon qui, elle, n'a pas changé.
 */
const HALO_LAMPE = 0.55;
/**
 * ET ELLE EST BORNÉE AUX DEUX BOUTS — dont un qui n'est PAS un nombre de
 * pixels.
 *
 * EN BAS, un plancher absolu : une lampe doit rester visible quand on regarde
 * un logement de très loin, sinon elle s'éteint sans qu'on l'ait éteinte.
 *
 * EN HAUT, une FRACTION DU LOGEMENT PROJETÉ, et c'est là qu'était la vraie
 * faute. Un plafond en pixels ne veut rien dire : soixante-quatre points sont
 * une lampe sur une maquette qui remplit l'écran, et un brouillard sur celle
 * de la capture, où le logement entier tient dans cent cinquante. Ce qui
 * compte n'est pas la taille du halo, c'est SA PART DU DESSIN — une lampe
 * n'éclaire jamais la moitié d'un appartement.
 */
/*
  LES DEUX BORNES SUIVENT LA MÊME DIVISION : borner à trente centièmes du
  logement une marque qui n'en vaut plus que quinze laisserait le halo repasser
  à sa taille d'avant sur les petites pièces, là même où il gênait le plus. Et
  un plancher qui ne bouge pas ferait, de loin, une lampe plus grosse que le
  dessin qui l'entoure.
*/
const HALO_MIN = 4.5;
const HALO_PART = 0.15;

/**
 * LA BAGUE D'UN DÉPART, EN MÈTRES — et pour la même raison que le halo.
 *
 * Elle marque un APPAREIL : sa taille est celle de l'appareil, pas celle d'un
 * écran. Seize centimètres de rayon, soit une plaque simple (8 cm) débordée de
 * ce qu'il faut pour qu'on voie la bague sans qu'elle cache le symbole. Écrite
 * en pixels, elle aurait fait le coup du halo de 54 : juste sur la maquette où
 * on l'a posée, absurde à tout autre cadrage.
 *
 * ET IL N'Y A PAS DE BORNE HAUTE, à la différence du halo. Une portée de
 * lumière peut couvrir une petite pièce entière — d'où sa fraction du
 * logement ; une bague de seize centimètres ne peut couvrir qu'une plaque, à
 * n'importe quel zoom. Seul le plancher est utile : de très loin, on doit
 * encore voir QUELS appareils sont sur le départ.
 */
/**
 * LA PART DU HALO POUR UN POINT MURAL — applique, prise commandée.
 *
 * Une applique éclaire son pan de mur, un plafonnier éclaire la pièce : le
 * même halo aux sept dixièmes dit cette différence sans qu'on ait à l'écrire.
 */
const HALO_MURAL = 0.7;

/** Le rond de lumière d'une lampe sur ce qu'elle éclaire, tel qu'il se voit à l'écran. */
function flaqueALEcran(
  project: (p: { x: number; y: number; z: number }) => { sx: number; sy: number },
  p: { x: number; y: number; z: number },
  r: number,
) {
  const pts = Array.from({ length: 12 }, (_, k) => {
    const t = (k / 12) * Math.PI * 2;
    return project({ x: p.x + Math.cos(t) * r, y: p.y, z: p.z + Math.sin(t) * r });
  });
  const [x0, x1] = [Math.min(...pts.map((q) => q.sx)), Math.max(...pts.map((q) => q.sx))];
  const [y0, y1] = [Math.min(...pts.map((q) => q.sy)), Math.max(...pts.map((q) => q.sy))];
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, rx: (x1 - x0) / 2, ry: (y1 - y0) / 2 };
}

/** Le contour d'un faisceau à l'écran : la lampe, et le rond qu'il ouvre `portee` mètres plus bas. */
function traceDuFaisceau(
  project: (p: { x: number; y: number; z: number }) => { sx: number; sy: number },
  p: { x: number; y: number; z: number },
  demi: number,
  portee: number,
): { sx: number; sy: number }[] {
  const r = Math.tan(demi) * portee;
  const pts = [project(p)];
  for (let k = 0; k < 14; k++) {
    const t = (k / 14) * Math.PI * 2;
    pts.push(project({ x: p.x + Math.cos(t) * r, y: p.y - portee, z: p.z + Math.sin(t) * r }));
  }
  // L'enveloppe : vu de dessus, la lampe est DANS le rond ; vu de côté, elle est sa pointe.
  pts.sort((a, b) => a.sx - b.sx || a.sy - b.sy);
  const moitie = (l: typeof pts) => {
    const h: typeof pts = [];
    for (const q of l) {
      while (h.length > 1) {
        const [a, b] = [h[h.length - 2], h[h.length - 1]];
        if ((b.sx - a.sx) * (q.sy - a.sy) - (b.sy - a.sy) * (q.sx - a.sx) > 0) break;
        h.pop();
      }
      h.push(q);
    }
    return h.slice(0, -1);
  };
  return [...moitie(pts), ...moitie([...pts].reverse())];
}
const BAGUE_DEPART = 0.16;
const BAGUE_MIN = 4;

/*
  ET C'EST UN RAYON, PLUS UN POLYGONE.

  Le tap visait autrefois les MURS, et un mur est un quadrilatère : il fallait
  savoir si le doigt tombait dedans (`pointInPoly`, parti avec le recadrage).
  Un interrupteur, lui, n'a pas de forme à l'écran — c'est un point, et l'on
  vise autour. Une distance suffit, et elle a l'avantage de départager
  proprement deux commandes voisines : la plus proche gagne, ce qu'un test
  d'appartenance ne sait pas faire quand deux zones se chevauchent.
*/

export function tailleDuSigle(scale: number): number {
  return Math.max(5.5, Math.min(10, scale * 0.085));
}

/** Où en est le passage du plan à la maquette (voir `Props.passage`). */
export type PassageDeLaMaquette = 'attente' | 'monte' | 'descend';
/** Ce que l'écran demande à la maquette, sans attendre un rendu (voir `Props.commandes`). */
export interface CommandesDeLaMaquette {
  /**
   * Lève la maquette, ou la replie, en allant de `de` à `vers`. `repart` : non de `de`,
   * mais de ce qui est à l'écran, en pleine course. Rend la durée retenue ; `fini` vient une fois
   * la dernière image dessinée, jamais si une autre course a pris la suite.
   */
  partir: (o: { sens: SensDuPassage; de?: View3DParams; vers: View3DParams; repart: boolean; duree?: number; fini: () => void }) => number;
}

interface Props {
  /**
   * LE GABARIT DES VOLUMES DE SALLE D'EAU, posé sur la maquette.
   *
   * La géométrie existait depuis longtemps (`volumes.ts`) et ne servait qu'au
   * contrôle ÉCRIT — une ligne dans la feuille des diagnostics. Personne ne
   * relit une ligne de texte pour une pièce qu'il croit connaître, et un socle
   * en volume 1 se voit au Consuel : il se dépose, se rebouche, se repeint.
   *
   * On le montre donc LÀ OÙ L'ON POSE. Éteint par défaut : un gabarit
   * permanent finirait par masquer la maquette qu'il sert à vérifier.
   */
  showVolumes?: boolean;
  /**
   * LA TOMBÉE DU JOUR — pour qu'on VOIE les lumières s'allumer.
   *
   * Un état de VISITE, comme les lampes allumées : on essaie l'installation
   * comme sur un chantier fini, le relevé n'en sait rien, et fermer la
   * maquette rallume le jour.
   */
  nuit?: boolean;
  /**
   * LE LOGEMENT SE LÈVE À L'OUVERTURE — le récap de fin de relevé.
   *
   * Les murs montent du sol en une seconde, et le logement qu'on vient de
   * relever se construit sous les yeux. Ce n'est pas un ornement : c'est le
   * moment qu'on montre à quelqu'un. Voir `ui/levee`.
   */
  leveeAuMontage?: boolean;
  /**
   * L'ŒIL DANS LE LOGEMENT, au lieu de la maquette vue de loin.
   *
   * Quand cette caméra est fournie, la vue passe en PERSPECTIVE : on se tient
   * dans la pièce, à hauteur d'homme, et l'on tourne sur soi-même. Les murs
   * s'écartent, le plafond passe au-dessus. C'est la « visite » du chantier,
   * et ça ne sert qu'à montrer — on ne mesure pas sur une fuyante.
   */
  pov?: PovCamera | null;
  /**
   * L'ŒIL EST EN MOUVEMENT — on marche, ou l'on tourne la tête.
   *
   * La vue à la première personne n'a pas de doigt sur elle : c'est
   * l'exploration qui la pilote, et elle seule sait qu'un geste est en
   * cours. Elle le dit ici, et la vue s'accorde la même économie que sous
   * le doigt en orbite : l'ordre de peinture se réutilise sur quelques
   * centimètres et quelques degrés, puis l'ordre EXACT revient à l'arrêt.
   */
  enMarche?: boolean;
  /** Mode contrôlé (aperçu d'export) : état de caméra fourni par le parent. */
  value?: View3DParams;
  /**
   * Le niveau à montrer, quand ce n'est pas celui qu'on regarde — l'aperçu
   * de « Décorer » montre la pièce choisie à SON niveau.
   */
  niveau?: number;
  onChange?: (v: View3DParams) => void;
  /**
   * TOUCHER LE TABLEAU OUVRE SON RENDU RÉALISTE — relevé du patron : « sur
   * le plan 3D, le clic sur le modèle tableau doit ouvrir son visuel
   * réaliste ». Sans lui, le tableau n'offre aucune cible : il n'allume rien
   * et n'est sur aucun départ.
   */
  onTapTableau?: () => void;
  /** Cotes sur les arêtes (arêtes en noir). */
  showMeasures?: boolean;
  /**
   * Les repères électriques : la désignation posée sur chaque appareil, sa
   * hauteur et sa cote au bord.
   *
   * Ils sont indispensables pour poser, et encombrants pour montrer. Une
   * pièce équipée en porte une dizaine ; dès qu'on veut regarder le volume,
   * le lever de plan ou une couleur de mur, ils couvrent la moitié de la
   * scène. Comme tous les autres calques, ils s'éteignent.
   */
  showElecTags?: boolean;
  /** N'afficher qu'une pièce : ses murs, son sol, ses meubles. */
  focusRoomId?: string | null;
  /** Ni appareils, ni repères, ni plafond équipé : la décoration seule. */
  sansElectricite?: boolean;
  /** « Décorer » : sans électricité, et toujours avec les meubles et le sol. */
  decor?: boolean;
  /**
   * UNE IDÉE D'ÉCLAIRAGE À L'ESSAI (voir `EclairageSheet`) : ces lampes à la
   * place de celles du plan, toutes allumées, le soir. Rien d'autre ne
   * s'ajoute à la pièce, et le plan n'en sait rien.
   */
  essai?: { ceiling: CeilingFixture[]; fixtures: Fixture[] } | null;
  /** LE SOIR : les lampes du plan allumées, dans le rendu d'une idée à l'essai. */
  soir?: boolean;
  /** LA PIÈCE D'AVANT (voir `DecorSheet`) : ceci à la place de ce que le plan en dit. Rien ne s'écrit. */
  avant?: PlanDAvant | null;
  /** UNE IDÉE DE MEUBLES À L'ESSAI (voir `IdeesMeublesSheet`) : ceux-là à la place de ceux du plan. */
  meublesEssai?: ReturnType<typeof useScanStore.getState>['objects'] | null;
  /**
   * N'AFFICHER QU'UN MUR — celui qu'on est en train de présenter.
   *
   * La visite guidée se place face à un mur et annonce ce qui s'y trouve.
   * Les trois autres restaient dans le champ : celui de gauche et celui de
   * droite fuyaient vers l'œil et mangeaient la moitié de l'image, et le
   * client ne savait plus lequel on lui montrait — on lui disait « ce
   * mur-là » devant quatre murs.
   *
   * À la différence de `focusRoomId`, qui écarte les murs AVANT de bâtir la
   * scène, celui-ci filtre à la peinture : un mur soudé à ses voisins tire
   * sa forme de tout le graphe — le retirer des entrées changerait les
   * onglets des coins du mur qu'on garde, et la maçonnerie présentée ne
   * serait plus celle du logement.
   */
  focusWallId?: string | null;
  /** Les points cardinaux autour de la vue, comme sur le plan. */
  showNorth?: boolean;
  /** Le calque du plafond, comme sur le plan 2D. */
  showCeiling?: boolean;
  /**
   * LES GAINES, en volume : le même calque que sur le plan.
   *
   * Sur le plan, un tireté suffit — on lit un tracé. Dans le modèle, on
   * prépare une pose : il faut voir le tube monter du tableau, courir sous
   * le plafond et retomber le long du mur jusqu'à la boîte (`TraceGaine`).
   */
  cableRoutes?: TraceGaine[];
  /** Hauteur de l'appareil desservi, pour dessiner la remontée. */
  routeHeights?: Record<string, number>;
  /**
   * Force l'écorché, quel que soit le réglage de l'utilisateur.
   *
   * Pendant la présentation, on ne demande pas au client d'aller cocher
   * « murs pleins » : montrer un mur équipé en gardant opaque la cloison
   * qui se trouve devant, c'est ne rien montrer du tout.
   */
  cutaway?: boolean;
  /** La maquette est à l'écran, première image comprise. */
  /** `dessinee` faux : le secours a parlé, la maison n'est pas encore à l'écran. */
  onPrete?: (dessinee?: boolean) => void;
  /**
   * LE PASSAGE DU PLAN À LA MAQUETTE, vu du dessus — demande du patron. « attente » :
   * le logement est à plat au niveau du haut des murs, caché sous le plan ; « monte »
   * et « descend » : une course est en route, et rien ne se repose par-dessus.
   * Absent : d'aplomb.
   */
  passage?: PassageDeLaMaquette | null;
  /**
   * ELLE SE BÂTIT PAR PETITS MORCEAUX, sous le plan que personne n'a encore quitté :
   * `peut` dit si l'on peut travailler (aucun doigt posé), `presse` si on l'attend.
   * Absente, elle se bâtit d'un trait, à son premier rendu.
   */
  parEtapes?: { peut: () => boolean; presse: () => boolean };
  /** Reçoit de quoi lancer le passage À L'APPUI : attendre un rendu coûtait un dixième de seconde. */
  commandes?: React.RefObject<CommandesDeLaMaquette | null>;
  /** L'opacité des cotes et des noms posés sur la maquette. Absente : pleine. */
  voileDesNoms?: Animated.Value;
  /** Le cadrage de la maquette, dès qu'il est connu et à chaque fois qu'il change. */
  onCadre?: (cadre: CadreDeLaMaquette) => void;
  /** La vue où la 3D s'est ouverte : ce qui la cadre tant qu'on ne fait que tourner (voir `enTournant`). */
  ouverture?: React.RefObject<View3DParams | null>;
  /**
   * LES COTES DE LA PRÉSENTATION, EN FONDU — de 0 à 1.
   *
   * `null` = le comportement ordinaire (elles suivent le bouton « Cotes »
   * et le zoom). Un nombre = la présentation les pilote : toutes les cotes
   * du mur paraissent ENSEMBLE, en fondu, tiennent le temps qu'on les lise,
   * puis s'effacent.
   *
   * Elles se déroulaient auparavant comme un mètre qu'on tire, chaque filet
   * s'étirant de l'appareil vers le mur. Le geste était joli et il coûtait
   * cher : pendant qu'un filet s'allonge, son nombre n'est pas encore là, et
   * l'œil du client suit le mouvement au lieu de lire la valeur. Un mur
   * équipé porte huit cotes ; huit petits mouvements successifs, c'est du
   * bruit. Un fondu simultané pose le tout d'un coup, et l'on regarde.
   */
  elecCotes?: number | null;
  /**
   * RENDU ALLÉGÉ EN CONTINU — pour ce qui bouge tout seul.
   *
   * Le mode existait déjà, mais seulement pendant un geste : dès que le
   * doigt se lève, le modèle repasse en pans découpés. Une présentation,
   * elle, bouge sans qu'aucun doigt ne la touche : elle se rendait donc
   * toujours en qualité pleine, et un logement meublé — mille faces — ne
   * suivait plus. Vu de loin, en mouvement, la découpe en bandes ne se
   * voit pas ; les saccades, si.
   */
  light?: boolean;
  /**
   * LES PIÈCES À BÂTIR D'AVANCE.
   *
   * La présentation change de pièce à chaque étape, et chaque changement
   * refait le modèle : murs extrudés, mobilier, appareillage. Cent
   * millisecondes de calcul, pile au moment où la caméra part — un à-coup
   * par étape, toujours au même endroit, celui qu'on remarque.
   *
   * Avec cette liste, les modèles sont bâtis pendant le rideau de
   * préparation et rangés : les étapes n'ont plus qu'à les reprendre.
   */
  prebuildRooms?: (string | null)[];
  /**
   * LES DÉPARTS DU TABLEAU — pour que la prise puisse montrer son circuit.
   *
   * Ils viennent de l'écran, ils ne se recalculent PAS ici. `planCircuits`
   * découpe les circuits d'après la pièce de chaque appareil, et cette pièce
   * se déduit du contour au sol : refaire le calcul dans la maquette avec des
   * entrées légèrement différentes donnerait un plan qui dit « C3 » et un
   * modèle qui dit « C2 » pour la même prise. Un seul calcul, celui du
   * dossier, passé de main en main.
   *
   * Absents — la visite guidée, l'aperçu d'export —, l'appareillage ne
   * répond plus au doigt sauf pour allumer : une cible qui ne mène nulle part
   * donne à l'écran l'air d'être en panne.
   */
  circuits?: Circuit[];
  /**
   * LA CARTE GRAPHIQUE, quand elle est là — vrai par défaut. Faux le temps
   * d'une capture d'écran : l'image partagée sort du rendu en JavaScript,
   * celui que la capture a toujours su lire.
   */
  gpu?: boolean;
  /**
   * LA SCÈNE EN PAUSE — revue I5 : pendant que la feuille « Décorer » est
   * ouverte, la maquette de l'écran du plan, montée DERRIÈRE elle, rebâtissait
   * tout son logement à chaque teinte essayée — le calcul le plus lourd de la
   * vue, pour une maquette que personne ne voit. Vraie, la scène garde la
   * dernière construction ; à la reprise, elle se rebâtit UNE fois.
   */
  enPause?: boolean;
  /** Une autre vue la couvre entière (« Décorer », la visite) : ni le souffle des lampes ni l'onde des prises n'y tournent. */
  cachee?: boolean;
  /**
   * POSER AU MUR (voir `PoserAuMur`) — un cadre à soi, face au mur : la vue y vole
   * depuis ce qui est à l'écran, et en revient quand il s'en va. Le plafond se voit.
   */
  cadre?: CadreDuMur | null;
  /** Ce que la pose tient à part : absent du lot des meubles et des lampes dessinées. */
  hors?: readonly string[];
  /** Un appui sur la maquette. Vrai : il a servi, la vue n'en fait rien d'autre. */
  onAppui?: (x: number, y: number, vue: VueDeLaMaquette) => boolean;
  /** Ce qui se pose par-dessus, calé sur la caméra du moment. */
  surCouche?: (vue: VueDeLaMaquette) => React.ReactNode;
}

/** Ce qu'un décor change au plan. */
export type PlanDAvant = Pick<ReturnType<typeof useScanStore.getState>, 'rooms' | 'objects' | 'ceiling' | 'fixtures'>;

/** Ce qu'il faut savoir de la maquette pour dessiner dessus, et pour y toucher. */
export interface VueDeLaMaquette {
  /** La clé de la vue native (voir `tenirUnObjet`). */
  cle: string;
  orbite: number[];
  layout: { w: number; h: number };
  scene: Scene;
  /** L'image est là, et la vue ne vole plus. */
  posee: boolean;
  /** Décaler la vue, en points : un mur trop long suit l'objet. */
  decaler: (dx: number) => void;
  /** Le décalage est fini : la vue remonte à l'écran du plan, qui peut de nouveau la mener. */
  rendre: () => void;
}

/** Le vol vers un mur, et le retour (ms). */
const VOL = 460;
const AUCUN_HORS: readonly string[] = [];

/** Tant qu'elle se prépare : rien. */
const SCENE_A_VENIR: Scene = { faces: [], rooms: [] };
type Rail = typeof RAIL_VIDE;
/** Ce qu'une préparation a bâti, et de quoi elle l'a bâti (voir `parEtapes`). */
interface MaquetteFaite {
  recette: () => ParEtapes<Scene>;
  focusWallId: string | null | undefined;
  rail: Rail;
  hors: readonly string[];
  scene: Scene;
  maquette: MaillageDeMaquette;
  meubles: number[];
}
const facesDuMur = (scene: Scene, mur: string | null | undefined) => scene.faces.filter((f) => visibleAvecLeMur(f, mur));
/** Derrière la maquette, le soir : la nuit, assez claire pour que le haut noir des murs s'y détache. */
const FOND_DU_SOIR = '#39435A';
/** Les meubles et l'appareillage à envoyer. Un mur isolé ne garde que ses portes et ses appareils : pas de vantail en l'air. */
const aMeubler = (scene: Scene, hors: readonly string[], mur: string | null | undefined, rail: Rail): Parameters<typeof meublesParEtapes> =>
  [
    (scene.meubles ?? []).filter((m) => !hors.includes(m.id) && (!mur || !m.murId || m.murId === mur)),
    [
      ...groupesDesAppareils(habillerLesTableaux((scene.appareils ?? []).filter((a) => !hors.includes(a.id) && (!mur || !a.wallId || a.wallId === mur)), rail)),
      ...(mur ? [] : scene.ouvrages ?? []),
    ],
  ];

/**
 * Vue 3D axonométrique du scan, dérivée des mêmes données paramétriques
 * que le plan 2D : murs épais extrudés, portes/fenêtres, meubles.
 * Un doigt : tourner/incliner. Deux doigts : pincer pour zoomer, déplacer.
 */
/*
  DES LISTES VIDES STABLES, pour le mode sans électricité. Un `[]` écrit dans
  le rendu serait un objet NEUF à chaque image : tous les mémos qui en
  dépendent — la scène, son tri, son cadrage — se referaient pendant qu'on
  tourne le modèle, ce qui est précisément le moment où l'on n'en a pas les
  moyens.
*/
/*
  UNE BAIE DE CE MUR, ET PAS DU VOISIN — revues « Inès » et « Hugo » : à
  0,6 m près, la fenêtre de la cuisine, posée près du coin du séjour, entrait
  dans l'aperçu du séjour et décentrait le cadrage. Sur l'axe du mur (15 cm),
  et dans sa longueur.
*/
function baieDuMur(o: WallSeg, w: WallSeg): boolean {
  const m = midOf(o);
  const p = pointOnSeg(m, w.a, w.b);
  if (p.dist > 0.15) return false;
  const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) || 1;
  const t = ((m.x - w.a.x) * (w.b.x - w.a.x) + (m.z - w.a.z) * (w.b.z - w.a.z)) / (L * L);
  return t > 0.001 && t < 0.999;
}

const AUCUN_APPAREIL: Fixture[] = [];
const AUCUN_PLAFOND: CeilingFixture[] = [];

export function Iso3DView({
  gpu = true,
  pov,
  enMarche = false,
  value,
  onChange,
  onTapTableau,
  niveau,
  showMeasures,
  showElecTags: showElecTagsDemande = true,
  focusRoomId,
  focusWallId,
  showNorth = true,
  showCeiling: showCeilingDemande = true,
  showVolumes: showVolumesDemande = false,
  nuit: nuitDemandee = false,
  leveeAuMontage = false,
  cableRoutes: cableRoutesDemandees,
  routeHeights,
  cutaway,
  onPrete,
  passage = null,
  parEtapes,
  commandes,
  voileDesNoms,
  onCadre,
  ouverture,
  elecCotes = null,
  light = false,
  prebuildRooms,
  circuits,
  sansElectricite = false,
  decor = false,
  enPause = false,
  cachee = false,
  essai: idee = null,
  soir = false,
  avant = null,
  cadre = null,
  hors = AUCUN_HORS,
  onAppui,
  surCouche,
  meublesEssai = null,
}: Props) {
  const faceAuMur = cadre !== null;
  /*
    LE MODE ÉLECTRICITÉ, LU À LA SOURCE — comme pour le plan (voir
    `FloorplanEditor` et `store/usage`).

    Sans lui, le volume ne montre ni appareils, ni plafond équipé, ni
    gaines, ni repères, ni gabarit des volumes de salle d'eau — et la nuit,
    qui n'éclaire que des luminaires posés, n'aurait rien à allumer : elle
    s'éteint avec eux. La 3D est montée par l'écran du relevé, par l'export
    et par l'exploration ; c'est donc ICI que la décision se prend, une fois.
  */
  /*
    SANS ÉLECTRICITÉ, MÊME EN MODE ÉLECTRICITÉ — « Décorer » montre les
    murs, le sol et les meubles ; les repères de prises et le plafond équipé
    n'y ont rien à faire (relevé du patron).
  */
  const modeElec = useModeElec() && !sansElectricite && !decor;
  /*
    LES LAMPES SE VOIENT POUR TOUT LE MONDE, ALLUMÉES — décision du patron : ce
    qui éclaire, et rien d'autre (voir `geometry/lampes`). « Décorer » fait de
    même, dans les deux modes : on y choisit ses lampes comme ses murs.
  */
  const lePlafondDuPlan = useScanStore((s) => s.ceiling);
  const lAppareillageDuPlan = useScanStore((s) => s.fixtures);
  const toutLePlafondStocke = avant?.ceiling ?? lePlafondDuPlan;
  const toutLAppareillageStocke = avant?.fixtures ?? lAppareillageDuPlan;
  const essai = useMemo(
    () => idee ?? (soir ? { ceiling: lesLampes(toutLePlafondStocke), fixtures: lesAppliques(toutLAppareillageStocke) } : null),
    [idee, soir, toutLePlafondStocke, toutLAppareillageStocke],
  );
  const lampesSeules = !essai && !modeElec && !sansElectricite;
  const showElecTags = modeElec && showElecTagsDemande;
  const showCeiling = !!essai || lampesSeules || (modeElec && showCeilingDemande);
  const showVolumes = modeElec && showVolumesDemande;
  const essaiEnCours = !!essai;
  /** La lumière se pose au sol : à l'essai, et là où les lampes sont allumées d'office. */
  const lumiereAuSol = essaiEnCours || lampesSeules;
  const nuit = essaiEnCours || (modeElec && nuitDemandee);
  /** La carte graphique dessine la maquette (voir plus bas) : elle seule reçoit les plinthes. */
  const natif = gpu && !!RoomScanVisite && !pov && !light;
  /**
   * LE SOIR DE LA CARTE GRAPHIQUE EST UN VRAI SOIR (02/01/2027, « le soir ressemble trop au jour ») : il se cuit comme
   * celui de la visite, chaque lampe éclaire sa zone et laisse le reste dans la pénombre. Les teintes restent donc
   * celles du jour, et rien ne se peint par-dessus. `soiree` et ses halos restent au dessin sans carte graphique.
   */
  const soirCuit = natif && essaiEnCours;
  const cableRoutes = modeElec ? cableRoutesDemandees : undefined;
  const tousLesMurs = useScanStore((s) => s.walls);
  const toutesLesOuvertures = useScanStore((s) => s.openings);
  const lesMeublesDuPlan = useScanStore((s) => s.objects);
  const tousLesMeubles = meublesEssai ?? avant?.objects ?? lesMeublesDuPlan;
  const niveauAffiche = useScanStore((s) => s.niveauCourant);
  const niveauCourant = niveau ?? niveauAffiche;
  // « Décorer » montre toujours les meubles et le sol : c'est ce qu'on y teint.
  const showFurniture = useScanStore((s) => s.showFurniture) || decor;
  // Le sol, à part des surfaces (qui ne sont plus que les étiquettes).
  const showSol = useScanStore((s) => s.showSol) || decor;
  const north = useScanStore((s) => s.north);
  const lesPiecesDuPlan = useScanStore((s) => s.rooms);
  const toutesLesPieces = avant?.rooms ?? lesPiecesDuPlan;
  /* Le tableau relevé se dessine tel quel dans la maquette. */
  /*
    LE TABLEAU DE RÉFÉRENCE — le même que le rendu réaliste et la feuille
    d'édition (voir `useTableauDeReference`) ; vide, il se dessine vide.
  */
  const reference = useTableauDeReference();
  const rail = useMemo(() => railDuReleve(reference.tableau) ?? RAIL_VIDE, [reference.tableau]);
  // Masqués, pas effacés : la scène reçoit des listes vides, le relevé
  // garde les siennes.
  const toutLePlafond = essai ? essai.ceiling : modeElec ? toutLePlafondStocke : lampesSeules ? lesLampes(toutLePlafondStocke) : AUCUN_PLAFOND;
  const toutLAppareillage = essai ? essai.fixtures : modeElec ? toutLAppareillageStocke : lampesSeules ? lesAppliques(toutLAppareillageStocke) : AUCUN_APPAREIL;
  /*
    UN SEUL ÉTAGE À LA FOIS — et en volume, l'enjeu est plus grave qu'en
    plan.

    Les deux niveaux n'ont pas d'altitude propre : un étage se distingue par
    son numéro, pas par une hauteur dans la scène. Rendus ensemble, ils sont
    posés au MÊME niveau du sol — le haut est DANS le bas, murs au travers
    des murs, meubles au travers des meubles. C'est la « construction mal
    faite » du relevé du patron, vue en volume.

    Le filtre est le même que celui du plan et de l'écran des résultats :
    une seule règle, écrite une fois (`filtrerAuNiveau`).
  */
  const {
    walls: tousLesMursDuNiveau,
    openings: toutesLesOuverturesDuNiveau,
    rooms: piecesDuNiveau,
    fixtures: appareillageDuNiveau,
    objects: meublesDuNiveau,
    ceiling: plafondDuNiveau,
  } = useMemo(
    () =>
      filtrerAuNiveau(
        {
          walls: tousLesMurs,
          openings: toutesLesOuvertures,
          rooms: toutesLesPieces,
          fixtures: toutLAppareillage,
          photos: [],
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
      tousLesMeubles,
      toutLePlafond,
      niveauCourant,
    ],
  );
  const walls = tousLesMursDuNiveau;
  const openings = toutesLesOuverturesDuNiveau;
  const objects = useMemo(
    () => (showFurniture ? meublesDuNiveau : []),
    [showFurniture, meublesDuNiveau],
  );
  const colorOpenings = useScanStore((s) => s.showOpeningColors);
  // Les surfaces de la MAQUETTE : un calque à part de celles du plan.
  const showSurfaces = useScanStore((s) => s.show3DSurfaces);
  /*
    DEDANS — l'œil est-il DANS le logement ?

    Un booléen, et non la caméra : elle change à chaque pas de l'exploration,
    et la scène — le calcul le plus lourd de la vue — se rebâtirait trente
    fois par seconde. Être dedans ou dehors, en revanche, ne change qu'à
    l'entrée et à la sortie.
  */
  const dedans = !!pov;
  const showTextures = useScanStore((s) => s.showTextures);
  // Dans « Décorer », le mur de devant s'ouvre : son arête noire flotterait devant la pièce.
  const hautDesMursNoir = useScanStore((s) => s.hautDesMursNoir) && !decor;
  const solidWallsReglage = useScanStore((s) => s.solidWalls);
  // La présentation impose l'écorché ; ailleurs, c'est le réglage qui décide.
  const solidWalls = cutaway === undefined ? solidWallsReglage : !cutaway;
  const allRooms = piecesDuNiveau;
  /*
    LE PLAFOND DE LA PIÈCE VISÉE, ET LUI SEUL — relevé du patron, capture de
    « Décorer » à l'appui : les suspensions et les spots des autres pièces
    flottaient autour du bureau, et tiraient le cadrage de côté.
  */
  const ceiling = useMemo(
    () => (focusRoomId ? plafondDuNiveau.filter((cl) => cl.roomId === focusRoomId) : plafondDuNiveau),
    [plafondDuNiveau, focusRoomId],
  );
  // Coupe : on ne garde que la pièce visée, murs et meubles compris.
  const rooms = useMemo(
    () => (focusRoomId ? allRooms.filter((r) => r.id === focusRoomId) : allRooms),
    [allRooms, focusRoomId],
  );
  const keptWalls = useMemo(() => {
    if (!focusRoomId) return walls;
    const ids = new Set(rooms[0]?.wallIds ?? []);
    return walls.filter((w) => ids.has(w.id));
  }, [walls, rooms, focusRoomId]);
  const enFace = cadre?.enFace;
  const keptOpenings = useMemo(() => {
    if (!focusRoomId) return openings;
    // Face à un mur, les fenêtres du mur d'en face passaient devant lui (voir `mursDEnFace`).
    const murs = enFace ? keptWalls.filter((w) => !enFace.includes(w.id)) : keptWalls;
    return openings.filter((o) => murs.some((w) => baieDuMur(o, w)));
  }, [openings, keptWalls, focusRoomId, enFace]);
  const keptObjects = useMemo(
    () =>
      // Le roomId exact : un meuble sans pièce n'appartient pas à « room-1 »
      // (revue « Hugo » : il décentrait et rapetissait l'aperçu).
      focusRoomId ? objects.filter((o) => o.roomId === focusRoomId) : objects,
    [objects, focusRoomId],
  );
  // L'appareillage suit son mur : en coupe sur une pièce, les prises des
  // autres pièces s'en vont avec les murs qui les portaient.
  const allFixtures = appareillageDuNiveau;
  const fixtures = useMemo(() => {
    if (!focusRoomId) return allFixtures;
    const parId = new Map(keptWalls.map((w) => [w.id, w]));
    /*
      ET SEULEMENT CELLES DE SA FACE — revue « Nicolas » : la coupe du séjour
      embarquait les quatre prises que la cuisine porte de l'autre côté de
      la cloison, collées en l'air contre le mur coupé.
    */
    return allFixtures.filter((f) => {
      const w = parId.get(f.wallId);
      if (!w) return false;
      if (f.side === undefined) return true;
      const piece = pieceDuCote(w, f.side, walls, allRooms);
      return piece === null || piece === focusRoomId;
    });
  }, [allFixtures, keptWalls, focusRoomId, walls, allRooms]);
  /*
    LE MÊME JUGEMENT QUE LE CONTRÔLE (`volumesDesAppareils`) — la maquette
    rougissait aussi la prise de la chambre, de l'autre côté de la cloison de
    la douche.
  */
  const enVolume = useMemo(
    () =>
      showVolumes
        ? volumesDesAppareils(
            walls,
            allRooms,
            allFixtures,
            fixturePlacement(allFixtures, walls, roomInputsOf(allRooms, roomParts(walls, allRooms))),
            objects,
          )
        : null,
    [showVolumes, walls, allRooms, allFixtures, objects],
  );
  const floors = useMemo(() => floorsOf(allRooms), [allRooms]);
  const roomNames = useMemo(
    () => new Map(rooms.map((r) => [r.id, r.name])),
    [rooms],
  );
  const c = useTheme();
  const styles = getStyles(c);

  const [layout, setLayout] = useState({ w: 0, h: 0 });
  const [inner, setInner] = useState<View3DParams>(DEFAULT_VIEW3D);
  /*
    LA VUE VIVE, PENDANT LE GESTE — elle reste ICI.

    La vue était remontée à l'écran du plan à chaque image du doigt
    (`onChange`), et c'est TOUT l'écran du plan — cinq mille lignes, ses
    calques, ses cheminements — qui se redessinait soixante fois par
    seconde pour qu'une maquette tourne. Le geste garde donc sa vue pour
    lui, et ne la rend qu'au lâcher : l'écran du plan apprend où l'on s'est
    arrêté, pas chaque degré du chemin.
  */
  const [geste, setGeste] = useState<View3DParams | null>(null);
  /** Le passage en cours. `menee` : la carte graphique mène l'œil jusqu'au bout. */
  const course = useRef<(CheminDuPassage & { depart: number; menee: boolean }) | null>(null);
  const view = geste ?? value ?? inner;
  const viewRef = useRef(view);
  const changeRef = useRef<Props['onChange']>(undefined);
  useEffect(() => {
    viewRef.current = view;
  }, [view]);
  useEffect(() => {
    changeRef.current = onChange;
  }, [onChange]);

  /*
    UN SEUL RENDU PAR IMAGE.

    Le tactile d'un iPhone récent remonte jusqu'à cent vingt fois par
    seconde. Chaque mouvement du doigt reconstruisait la scène entière —
    plusieurs centaines de tracés — alors qu'entre deux images affichées,
    tous les rendus intermédiaires sauf le dernier finissent à la poubelle :
    on calculait deux fois pour montrer une fois. C'est de la chaleur pure,
    et une image de retard.

    `viewRef` reste mis à jour SUR-LE-CHAMP — le geste s'appuie dessus pour
    calculer la suite, il ne peut pas attendre l'écran — et seul l'affichage
    est reporté au battement suivant.
  */
  const rendu = useRef(
    parImage<View3DParams>((v) => {
      if (changeRef.current) setGeste(v);
      else setInner(v);
    }),
  ).current;
  useEffect(() => rendu.annuler, [rendu]);

  /* Le geste a-t-il déplacé la vue ? Un appui seul ne doit rien remonter. */
  const aBouge = useRef(false);
  /** D'où part le doigt : en plein passage, de ce qui est à l'écran et non de l'arrivée. */
  const sousLeDoigt = (): View3DParams => {
    const c = course.current;
    return c?.menee && !aBouge.current ? vueEnRoute(c, Date.now() - c.depart) : viewRef.current;
  };
  const update = (v: View3DParams) => {
    viewRef.current = v;
    aBouge.current = true;
    // Le doigt a pris l'œil : la carte graphique finit les murs seule.
    if (course.current) course.current.menee = false;
    rendu(v);
  };

  /*
    AU LÂCHER, LA VUE REMONTE — une fois. L'image en attente est annulée :
    arrivée après, elle reposerait une vue vive par-dessus celle qu'on vient
    de rendre, et l'écran du plan ne pourrait plus la changer.
  */
  const rendreLaVue = () => {
    rendu.annuler();
    const v = viewRef.current;
    const bouge = aBouge.current;
    aBouge.current = false;
    if (!bouge) {
      setGeste(null);
      return;
    }
    if (changeRef.current) {
      changeRef.current(v);
      setGeste(null);
    } else {
      setInner(v);
    }
  };

  const baseRef = useRef({
    v: DEFAULT_VIEW3D,
    mode: 'rotate' as 'rotate' | 'pinch',
    dx0: 0,
    dy0: 0,
    d0: 1,
    mx0: 0,
    my0: 0,
    a0: 0,
  });

  const touchAngle = (t: { pageX: number; pageY: number }[]) =>
    Math.atan2(t[1].pageY - t[0].pageY, t[1].pageX - t[0].pageX);
  const tapRef = useRef({ x: 0, y: 0, multi: false, t0: 0 });
  // Pendant un geste, les cotes sont masquées : c'est leur recalcul à
  // chaque frame qui faisait ramer les mouvements.
  const [interacting, setInteracting] = useState(false);
  /** Le geste a-t-il réellement commencé ? Voir `onPanResponderMove`. */
  const enGeste = useRef(false);
  const finirLeGeste = () => {
    if (!enGeste.current) return;
    enGeste.current = false;
    setInteracting(false);
  };
  /**
   * Le classement du dernier calcul : l'angle où il a été fait, la scène à
   * laquelle il appartient, et la profondeur de chaque pan.
   */
  const ordreMemo = useRef<{
    theta: number;
    tilt: number;
    /** Où se tenait l'œil, à la première personne. */
    lieu: { x: number; z: number } | null;
    faces: typeof faces;
    d: Map<number, number>;
  } | null>(null);

  // Créé UNE seule fois : un responder recréé en plein geste perd le suivi.
  /**
   * LES LUMIÈRES ALLUMÉES — un état de VISITE, pas du plan.
   *
   * On allume pour essayer l'installation, comme on le ferait sur un chantier
   * fini ; ça ne modifie pas le relevé et ça n'a rien à faire dans le magasin.
   * Fermer la maquette éteint tout, et c'est très bien : un plan ne se souvient
   * pas de quelle lampe on a essayée.
   */
  const [allumeesAuDoigt, setAllumees] = useState<ReadonlySet<string>>(
    () => new Set<string>(),
  );
  const allumees = useMemo<ReadonlySet<string>>(
    // Une bouche de VMC, un détecteur, un ventilateur ne s'allument pas.
    () => {
      if (essai) return new Set([...lesLampes(essai.ceiling), ...essai.fixtures].map((x) => x.id));
      return lampesSeules ? new Set([...toutLePlafond, ...toutLAppareillage].map((x) => x.id)) : allumeesAuDoigt;
    },
    [essai, lampesSeules, toutLePlafond, toutLAppareillage, allumeesAuDoigt],
  );
  /**
   * LA LEVÉE DU MODÈLE — de 0 (à plat) à 1 (d'aplomb).
   *
   * Elle est pilotée DEPUIS JAVASCRIPT, et c'est voulu : elle change la
   * PROJECTION, donc la géométrie à l'écran, et le pilote natif ne sait pas
   * animer ça. C'est la même mécanique que la maquette de l'accueil — le
   * seul endroit de l'app où l'on assume une horloge JS, parce qu'elle dure
   * une seconde et ne se rejoue pas.
   */
  /*
    AU BATTEMENT DE L'ÉCRAN, ET PAS DU TOUT SI L'ON N'EN VEUT PAS — revue
    I5. L'horloge était un `setInterval` à 33 ms : trente images par seconde
    sur un écran qui en affiche cent vingt, décalées de lui, donc des
    saccades sur le moment même qu'on montre. Elle suit maintenant
    `requestAnimationFrame`.

    Et elle se SAUTE : « Réduire les animations » actif, le logement est
    d'aplomb d'entrée ; un doigt posé pendant la levée la termine sur-le-champ
    — on ne fait pas attendre une seconde quelqu'un qui veut déjà tourner.
  */
  const reduitAnimations = useReduceMotion();
  const [leve, setLeve] = useState(leveeAuMontage && !reduireLesAnimations() ? 0 : 1);
  const finirLaLevee = useRef<() => void>(() => undefined);
  useEffect(() => {
    if (!leveeAuMontage || reduitAnimations) {
      setLeve(1);
      return;
    }
    let jeton: number | null = null;
    let depart: number | null = null;
    const finir = () => {
      if (jeton !== null) cancelAnimationFrame(jeton);
      jeton = null;
      setLeve(1);
    };
    finirLaLevee.current = finir;
    const image = (maintenant: number) => {
      if (depart === null) depart = maintenant;
      const t = maintenant - depart;
      setLeve(hauteurLevee(t));
      jeton = t >= DUREE_LEVEE ? null : requestAnimationFrame(image);
    };
    setLeve(hauteurLevee(0));
    jeton = requestAnimationFrame(image);
    return () => {
      if (jeton !== null) cancelAnimationFrame(jeton);
      finirLaLevee.current = () => undefined;
    };
  }, [leveeAuMontage, reduitAnimations]);
  /**
   * LE DÉPART D'UN APPAREIL — index dressé une fois pour toutes.
   *
   * Le rang compte autant que le circuit : c'est lui qui donne le repère du
   * tableau (`C3`) et la teinte de la roue. Les points de PLAFOND sont dans le
   * même index — un circuit d'éclairage porte des appliques au mur et des
   * spots au plafond, et l'on ne va pas montrer la moitié d'un départ.
   */
  const departDe = useMemo(() => {
    const m = new Map<string, { circuit: Circuit; rang: number }>();
    (circuits ?? []).forEach((circuit, rang) => {
      for (const id of circuit.fixtureIds) m.set(id, { circuit, rang });
      for (const id of circuit.ceilingIds ?? []) m.set(id, { circuit, rang });
    });
    return m;
  }, [circuits]);
  /**
   * LE DÉPART QU'ON REGARDE — un état de VISITE, comme les lumières.
   *
   * On en montre UN à la fois, et c'est tout l'intérêt : dix départs entourés
   * de dix couleurs, c'est le plan des gaines, qui existe déjà et qui répond à
   * une autre question. Ici on demande « celle-là, elle est sur quoi ? ».
   *
   * L'ANCRE est l'appareil qu'on a touché. Elle sert à deux choses : poser
   * l'étiquette du départ près du doigt, et savoir quel second appui éteint —
   * retoucher LA MÊME prise referme, toucher une autre prise passe à son
   * départ. Éteindre au toucher d'une sœur serait cohérent et déroutant : on
   * vient de dire à l'écran « celles-là m'intéressent ».
   */
  const [departMontre, setDepartMontre] = useState<{
    circuit: string;
    ancre: string;
  } | null>(null);
  /**
   * LE SCINTILLEMENT — une seule boucle pour toutes les lampes.
   *
   * Relevé du patron : « on doit voir les lumières scintiller ». Une animation
   * par lampe ferait tourner autant de boucles qu'il y a de points lumineux, et
   * cette vue se bat déjà pour ses images. Une seule valeur, partagée : les
   * lampes d'un logement battent ensemble, ce qui est d'ailleurs plus juste —
   * elles sont sur le même réseau.
   *
   * ET C'EST UN SOUFFLE, PAS UN CLIGNOTEMENT. Entre soixante-dix et cent
   * centièmes d'opacité : une lampe qui s'éteint à moitié se lit comme une
   * panne. Deux secondes et demie l'aller-retour — le rythme d'une respiration,
   * celui du halo de la pastille de contrôle.
   */
  /** À plat sous le plan 2D, ou couverte, personne ne la voit : ni le souffle ni l'onde n'y tournent. */
  const endormie = passage === 'attente' || cachee;
  const battement = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    // « Réduire les animations » : la lampe reste allumée, sans souffler.
    if (endormie || allumees.size === 0 || reduitAnimations) return;
    const boucle = Animated.loop(
      Animated.sequence([
        Animated.timing(battement, {
          toValue: 1,
          duration: 1250,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(battement, {
          toValue: 0,
          duration: 1250,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    boucle.start();
    return () => boucle.stop();
  }, [allumees.size, battement, reduitAnimations, endormie]);
  /*
    LA NUIT ÉCLAIRE PLUS FORT — voir `ECLAT_LAMPE`. Éteindre la maquette
    sans rehausser les halos, c'est perdre des deux côtés : le bâti s'assombrit
    et la lampe reste timide. Les bornes sont nommées et mesurées.
  */
  const eclatLampe = nuit ? ECLAT_LAMPE.nuit : ECLAT_LAMPE.jour;
  const scintille = battement.interpolate({
    inputRange: [0, 1],
    outputRange: eclatLampe.nappe,
  });
  const halo2 = battement.interpolate({
    inputRange: [0, 1],
    outputRange: eclatLampe.coeur,
  });

  /**
   * LE PULSE D'UNE PRISE ALIMENTÉE — une onde bleue qui part du socle.
   *
   * Relevé du patron : « montre aussi une prise alimentée par une légère
   * animation dessus sur le plan 3D, comme un pulse bleu. »
   *
   * TROIS ANNEAUX FIXES, ET C'EST L'OPACITÉ QUI VOYAGE. Un anneau qui grandit
   * demanderait d'animer son RAYON — et le rayon d'un cercle SVG ne passe pas
   * par le pilote natif : la boucle rendrait la main à JavaScript soixante
   * fois par seconde, sur une vue qui se bat déjà pour ses images. Trois
   * anneaux posés à trois distances, dont l'éclat s'allume l'un après
   * l'autre, donnent la même onde et ne coûtent rien.
   *
   * UNE SEULE BOUCLE POUR TOUTES LES PRISES, comme pour le scintillement des
   * lampes : elles sont sur le même réseau, elles pulsent ensemble.
   *
   * ET ELLE VA DANS UN SEUL SENS — du socle vers le dehors. Un aller-retour
   * ferait revenir l'onde vers le centre, ce qui se lit comme une aspiration :
   * exactement l'inverse de ce qu'on veut dire.
   */
  const onde = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    // Sans l'onde, le premier anneau reste : la prise se lit encore alimentée.
    if (endormie || allumees.size === 0 || reduitAnimations) return;
    const boucle = Animated.loop(
      Animated.timing(onde, {
        toValue: 1,
        duration: 1600,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    boucle.start();
    return () => boucle.stop();
  }, [allumees.size, onde, reduitAnimations, endormie]);
  /** L'éclat de l'anneau de rang `k` : il passe, puis c'est au suivant. */
  const eclat = (k: number) =>
    onde.interpolate({
      /*
        LES BORNES DÉBORDENT DE [0, 1], ET C'EST VOULU : le premier anneau
        doit être à son éclat DÈS la première image, sinon l'onde commence
        par une absence. Un `Math.max(0, …)` sur la borne basse écraserait
        les deux premières valeurs l'une sur l'autre — et une plage
        d'entrée qui ne croît pas strictement n'est pas interpolable.
      */
      inputRange: [k * 0.3 - 0.22, k * 0.3, k * 0.3 + 0.34],
      outputRange: [0, 0.65, 0],
      extrapolate: 'clamp',
    });

  /*
    LE POINT PINCÉ RESTE ENTRE LES DOIGTS — comme sur le plan. La maquette
    grossissait autour du centre de l'écran : on écartait deux doigts sur une
    chambre, et la chambre fuyait (85 points pour un agrandissement de 1,87).

    Pour la tenir, il faut situer les doigts DANS la vue. Pas par le
    `locationX` de chacun : il se lit par rapport à la vue touchée par CE
    doigt, et le second peut tomber sur un bouton posé par-dessus la
    maquette. Celui qui ouvre le geste, lui, est sur la vue même : tout ce
    qu'elle contient ignore les doigts (`pointerEvents="none"`). Il donne donc
    la place de la vue dans la page, et le milieu des doigts se situe par la
    page.

    La taille passe par une référence : le responder est créé une fois, au
    premier rendu, quand la vue mesure encore 0 × 0.
  */
  const placeDeLaVue = useRef({ x: 0, y: 0 });
  const tailleRef = useRef(layout);
  tailleRef.current = layout;
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_e, g) => estUnGlissement(g.dx, g.dy),
      onPanResponderGrant: (e, g) => {
        const t = e.nativeEvent.touches;
        // Un doigt posé pendant la levée : le logement est d'aplomb, tout de suite.
        finirLaLevee.current();
        placeDeLaVue.current = {
          x: e.nativeEvent.pageX - e.nativeEvent.locationX,
          y: e.nativeEvent.pageY - e.nativeEvent.locationY,
        };
        tapRef.current = {
          x: e.nativeEvent.locationX,
          y: e.nativeEvent.locationY,
          multi: t.length >= 2,
          /*
            LE TEMPS DU DOIGT, PAS CELUI DE LA MACHINE. La fenêtre du tap se
            mesurait à `Date.now()` : sur un thread JS occupé — une grosse
            scène à digérer, une CI sous charge —, le relâcher est TRAITÉ
            une seconde après l'appui alors que le doigt n'a touché qu'un
            dixième, et le tap était requalifié en appui long. Les
            horodatages des événements tactiles, eux, datent le geste.
          */
          t0: e.nativeEvent.timestamp ?? Date.now(),
        };
        baseRef.current = {
          v: sousLeDoigt(),
          mode: t.length >= 2 ? 'pinch' : 'rotate',
          dx0: g.dx,
          dy0: g.dy,
          d0:
            t.length >= 2
              ? Math.max(8, Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY))
              : 1,
          mx0: t.length >= 2 ? (t[0].pageX + t[1].pageX) / 2 : 0,
          my0: t.length >= 2 ? (t[0].pageY + t[1].pageY) / 2 : 0,
          a0: t.length >= 2 ? touchAngle(t) : 0,
        };
      },
      onPanResponderMove: (e, g) => {
        const t = e.nativeEvent.touches;
        /*
          LE GESTE COMMENCE AU PREMIER VRAI MOUVEMENT — revue I5. L'état
          « en geste » se posait dès le contact : un simple tap (allumer une
          lampe) éteignait les cotes, les étiquettes et les surfaces, puis
          les rallumait au lâcher — deux rendus complets pour un appui.
        */
        if (!enGeste.current && (t.length >= 2 || estUnGlissement(g.dx, g.dy))) {
          enGeste.current = true;
          setInteracting(true);
        }
        const mode = t.length >= 2 ? 'pinch' : 'rotate';
        // Un second doigt, meme une fraction de seconde, ote au geste tout
        // droit a etre lu comme un tap au relachement.
        if (t.length >= 2) tapRef.current.multi = true;
        if (mode !== baseRef.current.mode) {
          // Le nombre de doigts a changé en plein geste : on repart d'ici.
          baseRef.current = {
            v: sousLeDoigt(),
            mode,
            dx0: g.dx,
            dy0: g.dy,
            d0:
              t.length >= 2
                ? Math.max(8, Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY))
                : 1,
            mx0: t.length >= 2 ? (t[0].pageX + t[1].pageX) / 2 : 0,
            my0: t.length >= 2 ? (t[0].pageY + t[1].pageY) / 2 : 0,
            a0: t.length >= 2 ? touchAngle(t) : 0,
          };
        }
        const base = baseRef.current;
        if (mode === 'pinch' && t.length >= 2) {
          const d = Math.max(8, Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY));
          const mx = (t[0].pageX + t[1].pageX) / 2;
          const my = (t[0].pageY + t[1].pageY) / 2;
          // Torsion des deux doigts : le modèle pivote en suivant les doigts.
          let twist = ((touchAngle(t) - base.a0) * 180) / Math.PI;
          twist = ((twist + 540) % 360) - 180;
          /*
            Le zoom APRÈS ses butées : réglé sur l'écart des doigts, le
            décalage continuerait de courir une fois la butée atteinte.

            La torsion, elle, tourne toujours autour de la maquette. La faire
            tourner autour des doigts dans le plan de l'écran serait faux dès
            que la maquette est penchée.
          */
          const zoom = clamp(base.v.zoom * (d / base.d0), 0.4, 4);
          const k = zoom / base.v.zoom - 1;
          const { w, h } = tailleRef.current;
          const lx0 = base.mx0 - placeDeLaVue.current.x;
          const ly0 = base.my0 - placeDeLaVue.current.y;
          update({
            theta: base.v.theta + twist,
            tilt: base.v.tilt,
            zoom,
            ox: base.v.ox + (mx - base.mx0) + k * (w / 2 + base.v.ox - lx0),
            oy: base.v.oy + (my - base.my0) + k * (h / 2 + base.v.oy - ly0),
          });
        } else {
          const ddx = g.dx - base.dx0;
          const ddy = g.dy - base.dy0;
          const tilt = clamp(base.v.tilt - ddy * 0.3, 0, 80);
          update({
            // Glisser à droite « pousse » la face avant vers la droite.
            ...enInclinant(base.v, tilt, base.v.theta - ddx * 0.45, ouverture?.current),
          });
        }
      },
      onPanResponderRelease: (e, g) => {
        finirLeGeste();
        rendreLaVue();
        // Tap simple (sans glisser) : cadrer la vue sur le mur touché.
        //
        // « Sans glisser » ne suffisait pas : un pincement court laisse un
        // `dx` de centroïde minuscule, donc la vue se recadrait toute seule
        // au relâchement, comme si on avait tapé un mur. Un geste à deux
        // doigts n'est JAMAIS un tap — on s'en souvient pour toute la durée
        // du geste —, et un tap ne dure pas une seconde.
        const geste = tapRef.current;
        if (
          !geste.multi &&
          baseRef.current.mode === 'rotate' &&
          estUnTap(g.dx, g.dy) &&
          (e.nativeEvent.timestamp ?? Date.now()) - geste.t0 < 500
        ) {
          basculerRef.current?.(geste.x, geste.y);
        }
      },
      onPanResponderTerminate: () => {
        finirLeGeste();
        rendreLaVue();
      },
    }),
  ).current;

  /*
    LA PALETTE DE LA MAQUETTE — relevé du patron, image de référence à
    l'appui : « j'aimerais que le rendu d'un plan 3D soit tel quel, fais en
    sorte d'avoir le même réalisme en optimisant la fluidité ».

    Elle vient des neutres du thème : bleu-gris, traits foncés — la palette
    d'un écran technique. L'image montre une maquette de présentation :
    crème, sable, blanc cassé, une touche d'ambre sur ce qui se pose. Tout
    le gain est là, et il ne coûte pas un nœud de plus (voir
    `src/ui/maquette.ts`).

    Les menuiseries gardent les teintes du THÈME : elles ne décorent pas,
    elles désignent, et elles doivent rester les mêmes que sur le plan 2D.
  */
  const palette: ScenePalette = useMemo(() => {
    const jour: ScenePalette = {
      ...MAQUETTE,
      door: c.amber,
      window: c.sky,
      passage: c.blue,
      ...(hautDesMursNoir ? { arase: estSombre(c) ? ENCRE_DES_MURS_SOMBRE : ENCRE_DES_MURS } : {}),
    };
    /*
      LA NUIT EST UNE PALETTE, PAS UN CALQUE — voir `crepuscule`. On éteint
      le bâti pour que les halos des lampes se voient enfin : l'application
      savait déjà quoi allume quoi, il lui manquait la pénombre.
    */
    // À l'essai, la pièce est ÉCLAIRÉE par ses lampes : on doit en avoir envie (voir `soiree`).
    return soirCuit ? jour : essaiEnCours ? soiree(jour) : nuit ? crepuscule(jour) : jour;
  }, [c, nuit, essaiEnCours, soirCuit, hautDesMursNoir]);

  /**
   * LE MODÈLE DÉJÀ BÂTI SE RETROUVE, il ne se refait pas.
   *
   * Une pièce revue — la présentation qui repasse, un aller-retour entre
   * deux étapes — coûtait un modèle entier à chaque fois. On les range
   * par pièce, et on les jette dès que le plan bouge : le magasin est
   * remis à zéro par la même dépendance qui rebattrait les cartes.
   */
  const magasin = useRef(new Map<string, Scene>());
  /**
   * Le vidage saute le PREMIER passage.
   *
   * Un effet se joue après le rendu : au montage, il jetait le modèle que
   * ce rendu venait de bâtir, et le préchargement le refaisait derrière.
   * Trois constructions là où deux suffisent — c'est l'épreuve qui les a
   * comptées.
   */
  const premier = useRef(true);
  useEffect(() => {
    if (premier.current) {
      premier.current = false;
      return;
    }
    magasin.current.clear();
  }, [
    walls,
    openings,
    objects,
    allFixtures,
    plafondDuNiveau,
    palette,
    showSurfaces,
    showSol,
    showTextures,
    colorOpenings,
    showCeiling,
    cableRoutes,
    routeHeights,
    light,
  ]);

  /** Les entrées d'une pièce : le même filtrage que pour la pièce montrée. */
  const entreesDe = useCallback(
    (focus: string | null) => {
      const rs = focus ? allRooms.filter((r) => r.id === focus) : allRooms;
      const ids = new Set(rs[0]?.wallIds ?? []);
      const ws = focus ? walls.filter((w) => ids.has(w.id)) : walls;
      const os = focus
        ? openings.filter((o) => ws.some((w) => baieDuMur(o, w)))
        : openings;
      const murs = new Map(ws.map((w) => [w.id, w]));
      return {
        rooms: rs,
        walls: ws,
        openings: os,
        objects: focus ? objects.filter((o) => o.roomId === focus) : objects,
        // Les appareils de sa face seulement : voir `fixtures` plus haut.
        fixtures: focus
          ? allFixtures.filter((f) => {
              const w = murs.get(f.wallId);
              if (!w) return false;
              if (f.side === undefined) return true;
              const piece = pieceDuCote(w, f.side, walls, allRooms);
              return piece === null || piece === focus;
            })
          : allFixtures,
      };
    },
    [allRooms, walls, openings, objects, allFixtures],
  );

  /** Bâtir la scène d'une pièce, ou la reprendre au magasin. */
  /*
    LES PEINTURES CHOISIES, résolues en teintes.

    La pièce garde une CLÉ (« sauge ») ; la scène veut un hexadécimal. La
    traduction se fait ici, une fois, et une clé inconnue — un dossier
    enregistré par une version plus récente — ne donne rien : le mur retombe
    sur le blanc du dessin plutôt que sur une couleur tirée au sort.
  */
  // Le sol choisi et les murs d'accent, pièce par pièce (point 9).
  // Le soir, ce qu'on a peint prend le doré des lampes, comme le reste de la pièce.
  const lueur = useCallback((hex: string) => (essaiEnCours && !soirCuit ? dorer(hex) : hex), [essaiEnCours, soirCuit]);
  const sols = useMemo(
    () => Object.fromEntries(Object.entries(solsDesPieces(rooms)).map(([id, sol]) => [id, { ...sol, hex: lueur(sol.hex) }])),
    [rooms, lueur],
  );
  const accents = useMemo(
    () => Object.fromEntries(Object.entries(accentsDesPieces(rooms)).map(([id, l]) => [id, Object.fromEntries(Object.entries(l).map(([w, hex]) => [w, lueur(hex)]))])),
    [rooms, lueur],
  );
  const peintures = useMemo(() => {
    const out: Record<string, string> = {};
    for (const r of rooms) {
      const hex = hexDePeinture(r.peinture);
      if (hex) out[r.id] = lueur(hex);
    }
    return out;
  }, [rooms, lueur]);

  const batir = useCallback(
    (focus: string | null): Scene => {
      const cle = focus ?? '—';
      const deja = magasin.current.get(cle);
      if (deja) return deja;
      const e = entreesDe(focus);
      const faite = buildScene(e.walls, e.openings, e.objects, {
        palette,
        colorOpenings,
        showSurfaces,
        showSol,
        showTextures,
        floors: floorsOf(e.rooms),
        rooms: e.rooms,
        fixtures: e.fixtures,
        // Le plafond de CETTE pièce : la scène bâtie d'avance ne dépend pas
        // de la pièce regardée à l'instant.
        ceiling: showCeiling ? (focus ? plafondDuNiveau.filter((cl) => cl.roomId === focus) : plafondDuNiveau) : [],
        peintures,
        sols,
        accents,
        routes: cableRoutes,
        routeHeights,
        coarse: true,
      });
      magasin.current.set(cle, faite);
      return faite;
    },
    [
      entreesDe,
      palette,
      colorOpenings,
      showSurfaces,
      showSol,
      showTextures,
      plafondDuNiveau,
      showCeiling,
      peintures,
      sols,
      accents,
      cableRoutes,
      routeHeights,
    ],
  );

  /**
   * On bâtit d'avance, une fois, ce que la présentation va montrer.
   *
   * Le calcul est lourd et volontairement SYNCHRONE : il tombe derrière le
   * rideau de préparation, là où il ne se voit pas. Le geler ailleurs
   * serait impardonnable ; ici, c'est exactement le moment prévu pour ça.
   */
  useEffect(() => {
    if (!prebuildRooms || prebuildRooms.length === 0) return;
    for (const id of prebuildRooms) batir(id);
  }, [prebuildRooms, batir]);

  /*
    EN PAUSE, LA SCÈNE NE SE REBÂTIT PAS — voir `enPause`. La dernière
    construction est gardée ; le mémo se rejoue bien à chaque teinte (ses
    entrées changent), mais il rend la scène gelée sans rien calculer. À la
    reprise, `enPause` repasse à faux : c'est une entrée du mémo, il rebâtit
    une fois, avec tout ce qui a changé entre-temps.
  */
  const sceneGelee = useRef<Scene | null>(null);
  // Scène partagée avec le PDF : mêmes onglets, mêmes bandes, mêmes couleurs.
  const recette = useCallback(
    () =>
      sceneParEtapes(keptWalls, keptOpenings, keptObjects, {
          palette,
          colorOpenings,
          /*
            DEDANS, IL FAUT UN SOL ET UN PLAFOND — voir l'exploration.
            Le calque « Surfaces » éteint ne vaut que pour la maquette vue
            d'en haut ; à hauteur d'œil, sans sol, on marcherait sur le vide.
          */
          showSurfaces: showSurfaces || dedans,
          showSol: showSol || dedans,
          plafonds: dedans || faceAuMur,
          showTextures,
          floors,
          rooms,
          fixtures,
          // Le plafond suit son propre calque, comme sur le plan :
          // superposé au mobilier, il ne se lit plus.
          ceiling: showCeiling ? ceiling : [],
          // Parquet et carrelage, d'après le nom des pièces : le réalisme
          // du sol coûte quelques arêtes, pas un calque de plus.
          matieres: matieresDesSols(allRooms),
          // La peinture choisie, face par face : voir `ui/peintures`.
          peintures,
          sols,
          accents,
          ...(natif ? { plinthes: plinthesDesPieces(rooms) } : null),
          // Une pièce seule : le sol de la voisine se voit sous leur porte.
          ...(natif && focusRoomId ? { autour: { walls, rooms: allRooms } } : null),
          routes: cableRoutes,
          routeHeights,
          /*
            LES MURS GARDENT LEURS BANDES, MÊME EN PLEIN GESTE.

            Relevé du chantier, capture à l'appui : « il y a des modèles 3D
            qui se font superposer par des murs lorsqu'on reste appuyé pour
            tourner ». Le meuble disparaît derrière un mur qui est pourtant
            derrière lui, et il revient dès qu'on lâche le doigt.

            La scène se bâtissait alors en mode GROSSIER — chaque mur d'un
            seul tenant au lieu d'être découpé en bandes de soixante
            centimètres — pour alléger le rendu. Or c'est le découpage qui
            permet au tri du peintre de départager un mur long d'un objet
            posé devant lui : d'un seul tenant, le mur ne porte plus qu'UNE
            profondeur, celle de son centre, et il passe devant ou derrière
            EN BLOC. Un meuble placé devant sa moitié proche se retrouve
            classé derrière tout le mur.

            Le mode grossier disparaît donc, et avec lui deux dépenses
            qu'on ne voyait pas : la scène entière était RECONSTRUITE au
            premier contact du doigt, puis une seconde fois au lâcher —
            deux fois le calcul le plus lourd de la vue, à chaque geste.
            Ce qu'on croyait économiser en pans, on le payait en
            reconstructions. Le geste reste allégé là où c'est sans
            conséquence : cotes, étiquettes et surfaces se taisent tant que
            le doigt est posé.
          */
        }),
    [
      keptWalls,
      keptOpenings,
      keptObjects,
      cableRoutes,
      routeHeights,
      palette,
      colorOpenings,
      showSurfaces,
      showSol,
      dedans,
      showTextures,
      floors,
      rooms,
      walls,
      allRooms,
      peintures,
      sols,
      accents,
      ceiling,
      showCeiling,
      fixtures,
      focusRoomId,
      natif,
      faceAuMur,
    ],
  );
  /*
    PRÉPARÉE SOUS LE PLAN, ELLE SE FAIT MORCEAU PAR MORCEAU — superviseur fluidité,
    01/01/2027 : d'un trait, un T3 gelait le plan 157 ms juste après son ouverture, et
    trente pièces 451. Tant qu'elle n'est pas finie, rien n'est monté ; finie, elle
    arrive d'un coup, comme avant. Ensuite, elle se retouche d'un trait.
  */
  const faite = useRef<MaquetteFaite | null>(null);
  if (faite.current && faite.current.recette !== recette) faite.current = null;
  /** Bâtie une fois, d'une façon ou de l'autre : elle ne disparaît plus le temps d'une retouche. */
  const batie = useRef(false);
  const [, arriver] = useState(0);
  const enPreparation = !!parEtapes && natif && !batie.current;
  const rythme = useRef(parEtapes);
  rythme.current = parEtapes;
  useEffect(() => {
    if (!enPreparation) return;
    const finie = (f: MaquetteFaite | null) => {
      faite.current = f;
      batie.current = true;
      arriver((n) => n + 1);
    };
    const tout = function* (): ParEtapes<MaquetteFaite> {
      const bati = yield* recette();
      const maillage = yield* maquetteParEtapes(facesDuMur(bati, focusWallId), { sansMeubles: true });
      const meubles = yield* meublesParEtapes(...aMeubler(bati, hors, focusWallId, rail));
      return { recette, focusWallId, rail, hors, scene: bati, maquette: maillage, meubles };
    };
    return parTranches(tout(), {
      peut: () => rythme.current?.peut() ?? true,
      presse: () => rythme.current?.presse() ?? true,
      fini: finie,
      // Une erreur se relit au rendu, d'un trait : là où l'écran sait la dire.
      rate: () => finie(null),
    });
  }, [enPreparation, recette, focusWallId, rail, hors]);
  const scene = useMemo(
    () =>
      enPreparation
        ? SCENE_A_VENIR
        : enPause && sceneGelee.current
        ? sceneGelee.current
        : light
        ? batir(focusRoomId ?? null)
        : faite.current?.scene ?? dunTrait(recette()),
    [enPreparation, enPause, light, batir, focusRoomId, recette],
  );
  if (!enPreparation) batie.current = true;
  sceneGelee.current = scene;
  const faces = scene.faces;

  // Centre pris sur la BOÎTE ENGLOBANTE, jamais sur la moyenne des points :
  // la moyenne dépend de la finesse du découpage. La scène ne change plus de
  // finesse en cours de geste, mais la règle reste la bonne — un centre qui
  // dépend du nombre de points est un centre qui bouge pour rien.
  const cadrage = useMemo(() => sceneFraming(faces), [faces]);
  const center = cadre?.centre ?? cadrage.center;
  const radius3d = cadre?.rayon ?? cadrage.radius3d;
  /** Le haut des murs : à la verticale, c'est lui qui est à l'échelle du plan (voir `avanceDeLaCible`). */
  /** Les façades à coter : elles ne dépendent pas de l'angle de vue. */
  const mursDessines = useMemo(
    () => facadesEpaisses(keptWalls, wallQuads(keptWalls), partsDedans(keptWalls, rooms, scene.rooms).map((r) => r.surface?.pts ?? [])),
    [keptWalls, rooms, scene.rooms],
  );
  const facades = useMemo(() => facadesACoter(keptWalls, scene.rooms, mursDessines), [keptWalls, scene.rooms, mursDessines]);
  const hautDesMurs = useMemo(
    () => keptWalls.reduce((m, w) => Math.max(m, w.height), 0),
    [keptWalls],
  );

  /*
    LA MAQUETTE SUR LA CARTE GRAPHIQUE — relevé du patron : « le modèle 3D
    d'un plan avec des meubles est très lent ; les autres apps sont fluides,
    peu importe le nombre de meubles ».

    Quand SceneKit est là (l'iPhone), les faces partent UNE fois vers lui,
    en triangles, et la carte graphique juge la profondeur au pixel. Plus
    rien n'est projeté, trié ni redessiné face par face à chaque image : le
    geste n'envoie que la caméra. Ce qui reste peint ici, par-dessus, ce sont
    les quelques étiquettes — cotes, noms de pièces, repères —, sur la même
    projection, donc au même pixel.

    La première personne garde son chemin (l'exploration a le sien), et le
    rendu allégé des vignettes aussi : ni l'un ni l'autre ne tourne au doigt.
  */
  /** Ce qui sort de la préparation vaut tant que rien de ce qu'elle a lu n'a changé. */
  const prise = () => (faite.current?.scene === scene && faite.current.focusWallId === focusWallId ? faite.current : null);
  const maquette = useMemo(
    () => (!natif || enPreparation ? null : prise()?.maquette ?? maillageDeLaMaquette(facesDuMur(scene, focusWallId), { sansMeubles: true })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [natif, enPreparation, scene, focusWallId],
  );
  /*
    LES VRAIS MEUBLES — relevé du patron : « des modèles réalistes aux
    mesures réelles, non pas des cubes codés ». La carte graphique reçoit
    chaque meuble FABRIQUÉ à ses cotes (voir `modeles3d`), à la place exacte
    que la scène lui a donnée ; ses caisses restent au canevas, qui ne sait
    pas peindre mille triangles par meuble.
  */
  /*
    ET LE VRAI APPAREILLAGE — relevé du patron : « on ne doit plus voir un
    bloc noté mais une vraie prise ajoutée, comme le rendu qu'on aura à la
    fin ». Plaques, prises, interrupteurs, tableau, luminaires : fabriqués à
    leurs cotes (`appareils3d`), dans le même flux que les meubles. Un mur
    isolé ne garde que ses appareils, comme il ne garde que ses caisses.
  */
  /** Les lampes du soir, telles que la visite les allume (voir `lumieres`). Un mur isolé reste au jour. */
  const foyers = useMemo(
    () => (!soirCuit || enPreparation || focusWallId ? null : foyersDeLaScene((scene.appareils ?? []).filter((a) => !hors.includes(a.id)))),
    [soirCuit, enPreparation, focusWallId, scene, hors],
  );
  const lampes = useMemo(() => (foyers && foyers.length > 0 ? foyersEnNombres(foyers) : undefined), [foyers]);
  /** Le soir, où sont les fenêtres : leur tableau prend les lampes, sans filet sombre (voir `baiesEteintes`). */
  const baies = useMemo(() => (lampes ? baiesEteintes(baiesDuJour(walls, openings, allRooms)) : undefined), [lampes, walls, openings, allRooms]);
  const emprises = useMemo(() => (lampes ? emprisesDesReflets(aMeubler(scene, hors, focusWallId, rail)[0]) : undefined), [lampes, scene, hors, focusWallId, rail]);
  const meublesNatifs = useMemo(() => {
    if (!natif || enPreparation) return null;
    if (lampes && foyers) {
      const [poses, appareils] = aMeubler(scene, hors, focusWallId, rail);
      return affinerSousLesLampes(maillageDesMeubles(poses, appareils, true), foyers);
    }
    const f = prise();
    return f && f.rail === rail && f.hors === hors ? f.meubles : maillageDesMeubles(...aMeubler(scene, hors, focusWallId, rail));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [natif, enPreparation, scene, focusWallId, rail, hors, lampes, foyers]);

  /*
    LA CAMÉRA DE LA MAQUETTE NE PASSE PLUS PAR LES PROPRIÉTÉS — relevé du
    patron : « corrige aussi la maquette 3D en rotation de la même façon »
    (voir la visite, `RoomScanVisite.cle`).

    La vue native est montée par la couche de compatibilité de React Native :
    chaque propriété changée lui faisait reconvertir et recomparer TOUTES les
    autres — le maillage du logement, ses sols, ses meubles —, et l'orbite
    changeait à chaque image du doigt, la levée à chaque image de son
    animation. La vue reçoit donc sa caméra et sa levée D'ENTRÉE, une fois à
    son montage ; ensuite la régie les lui pose, à la clé de la vue. Sans
    régie (ancien binaire), elles repassent par les propriétés.
  */
  const cleMaquette = useRef(
    `maquette-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  ).current;
  const vueNativeMontee = natif && !!maquette && !!RoomScanVisite;
  /*
    LA MAQUETTE S'ANNONCE — pour qu'on puisse la poser chez soi, en réalité
    augmentée, telle qu'elle est à l'écran (voir `ui/realiteAugmentee`).
  */
  useEffect(() => {
    if (!vueNativeMontee) return;
    annoncerLaMaquette(cleMaquette);
    return () => {
      if (cleDeLaMaquette() === cleMaquette) annoncerLaMaquette(null);
    };
  }, [vueNativeMontee, cleMaquette]);
  // Les cotes courent hors du volume : allumées, le cadrage leur garde leur place, au dessin ET sur la carte graphique.
  const horsDuVolume = showMeasures ? 0.9 : 0;
  const rayonCadre = radius3d + horsDuVolume;
  const orbite = cameraOrbite(view, center, rayonCadre, layout, hautDesMurs);
  const direLeCadre = useRef(onCadre);
  direLeCadre.current = onCadre;
  const coins = useMemo(() => (enPreparation ? [] : tourDuLogement(faces, horsDuVolume)), [enPreparation, faces, horsDuVolume]);
  useLayoutEffect(() => {
    if (layout.w > 0 && layout.h > 0 && !enPreparation) direLeCadre.current?.({ centre: center, rayon: rayonCadre, layout, coins, haut: hautDesMurs });
  }, [center, rayonCadre, layout, enPreparation, coins, hautDesMurs]);
  /*
    LA LEVÉE POSÉE AU NATIF. En attente, à plat au haut des murs ; pendant le
    passage, la carte graphique mène la course (`passerLaMaquette`) et rien ne se
    repose par-dessus. Course finie, ce qu'on repose est ce qui est à l'écran.
  */
  const aPlat = passage === 'attente';
  const kPose = aPlat ? 0 : leve;
  const pivotPose = aPlat ? hautDesMurs : 0;
  /*
    L'ORBITE D'ENTRÉE ATTEND LA TAILLE DE LA VUE — revue I5, trois testeurs :
    « la 3D s'affiche de face (ou blanche), lisible seulement après un
    glissement ».

    L'orbite d'entrée était saisie au PREMIER rendu, avant `onLayout` : la
    vue mesurait 0 × 0, l'échelle valait zéro, et `cameraOrbite` rendait des
    NaN (0/0 pour la cible et la demi-hauteur). Le natif refuse une caméra
    non finie — il gardait donc la sienne, celle de SceneKit par défaut :
    l'œil à l'origine du relevé, à hauteur d'appareil, regardant droit
    devant. C'est l'élévation frontale des captures. Seule la régie pouvait
    rattraper le coup, et elle court sur un autre chemin que le montage de la
    vue : quand elle passait avant, son orbite était perdue derrière le NaN.

    L'entrée n'est donc prise que sur une orbite FINIE — la vue native n'est
    de toute façon montée qu'une fois la taille connue —, et l'orbite est
    reposée par la régie juste après le montage (voir plus bas).
  */
  const orbiteFinie = layout.w > 0 && layout.h > 0 && orbite.every(Number.isFinite);
  const entreeOrbite = useRef<number[] | null>(null);
  const entreeLevee = useRef<{ k: number; solY: number } | null>(null);
  if (!vueNativeMontee) {
    entreeOrbite.current = null;
    entreeLevee.current = null;
  } else {
    if (!entreeOrbite.current && orbiteFinie) entreeOrbite.current = orbite;
    if (!entreeLevee.current) entreeLevee.current = { k: kPose, solY: pivotPose };
  }
  const [secoursOrbite, setSecoursOrbite] = useState<number[] | null>(null);
  const [secoursLevee, setSecoursLevee] = useState<{ k: number; solY: number } | null>(null);
  const cleOrbite = orbite.join(',');
  /*
    LE VOL VERS UN MUR — le cadre change d'un coup (la pièce seule, un autre centre,
    un autre recul) ; l'œil, lui, part de ce qui est à l'écran. La carte graphique
    mène la course, comme pour le passage du plan à la maquette.
  */
  const cadreDAvant = useRef({ cadre, centre: center, rayon: rayonCadre, vue: view });
  const [enVol, setEnVol] = useState(false);
  const volAFaire = cadreDAvant.current.cadre !== cadre;
  useLayoutEffect(() => {
    const avant = cadreDAvant.current;
    cadreDAvant.current = { cadre, centre: center, rayon: rayonCadre, vue: view };
    if (avant.cadre === cadre || !vueNativeMontee || !orbiteFinie || typeof passerLaMaquette !== 'function') return;
    const poses: number[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const k = 1 - Math.pow(1 - t, 3);
      const mi = (a: number, b: number) => a + (b - a) * k;
      const c0 = avant.centre;
      poses.push(1, ...cameraOrbite(
        // L'échelle dépend du recul : elle se mêle avec lui, sinon le zoom sauterait en route.
        { ...vueEntre(avant.vue, view, k), zoom: (mi(avant.vue.zoom / avant.rayon, view.zoom / rayonCadre)) * mi(avant.rayon, rayonCadre) },
        { x: mi(c0.x, center.x), y: mi(c0.y, center.y), z: mi(c0.z, center.z) },
        mi(avant.rayon, rayonCadre), layout, hautDesMurs,
      ));
    }
    const parti = passerLaMaquette(cleMaquette, poses, 1, 0, reduireLesAnimations() ? 0 : VOL, true, () => setEnVol(false));
    if (parti) setEnVol(true);
    // Le vol ne part que d'un changement de cadre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cadre, view, center, rayonCadre]);
  useLayoutEffect(() => {
    if (!vueNativeMontee || !orbiteFinie || volAFaire) return;
    // La carte graphique y mène déjà l'œil : poser l'arrivée au départ le ferait sauter. Un doigt, lui, le prend.
    if (course.current?.menee && !geste) return;
    const pose =
      typeof poserOrbiteDeMaquette === 'function' && poserOrbiteDeMaquette(cleMaquette, orbite);
    if (!pose) setSecoursOrbite(orbite);
    // L'orbite est lue par sa valeur : un rendu qui ne la change pas ne
    // pose rien.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vueNativeMontee, cleOrbite, cleMaquette]);
  /*
    ET UNE FOIS LA VUE MONTÉE, L'ORBITE ET LA LEVÉE COURANTES SONT REPOSÉES —
    à l'image suivante, quand la vue native a reçu sa clé. Deux nombres de
    trop sur le pont, une fois ; c'est le prix d'une maquette qui arrive en
    trois quarts sans qu'on la touche.
  */
  const viveRef = useRef({ orbite, leve: kPose, solY: pivotPose });
  viveRef.current = { orbite, leve: kPose, solY: pivotPose };
  const vueNativeAffichee = vueNativeMontee && orbiteFinie;
  useEffect(() => {
    if (!vueNativeAffichee) return;
    const jeton = requestAnimationFrame(() => {
      const v = viveRef.current;
      if (v.orbite.every(Number.isFinite) && typeof poserOrbiteDeMaquette === 'function') {
        poserOrbiteDeMaquette(cleMaquette, v.orbite);
      }
      if (typeof poserLeveeDeMaquette === 'function') {
        poserLeveeDeMaquette(cleMaquette, v.leve, v.solY);
      }
    });
    return () => cancelAnimationFrame(jeton);
  }, [vueNativeAffichee, cleMaquette]);
  /*
    LA PREMIÈRE IMAGE — revue I5 : « Passer en 3D », et 2,7 secondes de
    blanc (capture clair-14). Le maillage d'un logement meublé part en une
    fois vers SceneKit, qui le bâtit au tour suivant ; pendant ce temps,
    rien ne disait que quelque chose venait. Une silhouette douce du plan —
    les sols, projetés par la MÊME caméra que la maquette — tient la place
    jusqu'à ce que la vue native annonce sa première image
    (`onPremiereImage`, et `ui/premiereImage` pour le secours) ; levée à l'horloge,
    elle laissait un écran VIDE sur un appareil lent (capture clair-14 du 30/12).
    Le plan se relève quand la maquette est là, pas avant.
  */
  const [premiereImage, setPremiereImage] = useState<false | 'secours' | 'dessinee'>(false);
  const suivi = useRef<Suivi3d | null>(null);
  useEffect(() => {
    if (!vueNativeAffichee) {
      setPremiereImage(false);
      return;
    }
    const ouverture = suivreOuverture('maquette');
    suivi.current = ouverture;
    const arreter = secoursDePremiereImage(() => {
      ouverture.secours();
      setPremiereImage((p) => p || 'secours');
    });
    return () => {
      arreter();
      ouverture.quitter();
    };
  }, [vueNativeAffichee]);
  const surPremiereImage = useCallback(() => {
    suivi.current?.image();
    setPremiereImage('dessinee');
  }, []);
  const attenteNative = vueNativeAffichee && !premiereImage;
  const tropLong = usePlusLongQuePrevu(attenteNative);
  const prete = useRef(onPrete);
  prete.current = onPrete;
  // Avant la mise en page, rien n'est monté : ce n'est pas encore « prête ».
  const estPrete = natif && !!RoomScanVisite ? vueNativeAffichee && !!premiereImage : true;
  useEffect(() => {
    if (estPrete) prete.current?.(premiereImage !== 'secours');
  }, [estPrete, premiereImage]);
  useLayoutEffect(() => {
    if (!vueNativeMontee || passage === 'monte' || passage === 'descend') return;
    const pose =
      typeof poserLeveeDeMaquette === 'function' &&
      poserLeveeDeMaquette(cleMaquette, kPose, pivotPose);
    if (!pose) setSecoursLevee({ k: kPose, solY: pivotPose });
  }, [vueNativeMontee, kPose, pivotPose, cleMaquette, passage]);
  /*
    LE PASSAGE PART À L'APPUI — demande du patron (31/12/2026) : « améliorer la
    rapidité du passage du 2D en 3D et inversement ». L'écran lance la course
    d'ici, avant de se redessiner. Tout se lit par une référence : la commande,
    elle, ne change jamais.
  */
  const cadreVif = useRef({ centre: center, rayon: rayonCadre, layout, haut: hautDesMurs });
  cadreVif.current = { centre: center, rayon: rayonCadre, layout, haut: hautDesMurs };
  const partir = useRef<CommandesDeLaMaquette['partir']>(({ sens, de: depart, vers, repart, duree, fini }) => {
    const { haut, ...cadre } = cadreVif.current;
    const avant = course.current;
    const ecoule = avant ? Date.now() - avant.depart : 0;
    // Au milieu d'une course, la vue de React est restée celle du départ.
    const de = !repart ? depart ?? vers : avant ? vueEnRoute(avant, ecoule) : viewRef.current;
    let dure = duree ?? (sens === 'monte' && !repart ? PASSAGE.monte : dureeDuRetour(de, vers));
    // Un aller à moitié fait se défait en deux fois moins de temps.
    if (avant && avant.duree > 0) dure = Math.round(dure * Math.max(0.5, Math.min(1, ecoule / avant.duree)));
    const chemin = { sens, de, vers, duree: dure, depart: Date.now(), menee: false };
    course.current = chemin;
    const finir = () => {
      if (course.current !== chemin) return;
      course.current = null;
      // Arrivée, c'est déjà là ; interrompue, l'œil s'était arrêté en chemin.
      if (sens === 'monte' && chemin.menee && viveRef.current.orbite.every(Number.isFinite)) poserOrbiteDeMaquette?.(cleMaquette, viveRef.current.orbite);
      fini();
    };
    /*
      La première image de la course peut se faire attendre, et le plan s'efface déjà :
      dessous, la maquette est à sa place, pas sous l'angle où on l'avait laissée.
    */
    if (sens === 'monte' && !repart) poserOrbiteDeMaquette?.(cleMaquette, cameraOrbite(de, cadre.centre, cadre.rayon, cadre.layout, haut));
    const mene =
      typeof passerLaMaquette === 'function' &&
      passerLaMaquette(
        cleMaquette, posesDuPassage(chemin, cadre, haut), sens === 'monte' ? 1 : 0, haut, dure, repart,
        // Reprise par une pose directe : personne d'autre ne dira la fin.
        finir,
      );
    // Un binaire d'avant, ou le banc : l'arrivée se pose d'un coup, à l'heure dite.
    chemin.menee = mene && sens === 'monte';
    if (!mene) setTimeout(finir, dure);
    return dure;
  }).current;
  useLayoutEffect(() => {
    if (!commandes) return;
    (commandes as React.MutableRefObject<CommandesDeLaMaquette | null>).current = vueNativeAffichee ? { partir } : null;
    return () => {
      (commandes as React.MutableRefObject<CommandesDeLaMaquette | null>).current = null;
    };
  }, [commandes, partir, vueNativeAffichee]);
  const orbiteDeLaVue = secoursOrbite ?? entreeOrbite.current ?? orbite;
  const silhouette = useMemo(() => {
    if (!attenteNative) return null;
    // L'orbite COURANTE : la silhouette suit le relèvement du plan en volume.
    const cam = orbiteFinie ? orbite : orbiteDeLaVue;
    let d = '';
    for (const f of faces) {
      if (!f.isFloor || !f.fill || f.pts.length < 3) continue;
      f.pts.forEach((p, i) => {
        const q = projeterParLaCamera(cam, p, layout);
        d += `${i === 0 ? 'M' : 'L'}${q.sx.toFixed(1)} ${q.sy.toFixed(1)}`;
      });
      d += 'Z';
    }
    return d || null;
    // L'orbite est lue par sa valeur (`cleOrbite`), comme pour la régie.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attenteNative, cleOrbite, orbiteDeLaVue, faces, layout]);
  const leveeDeLaVue = secoursLevee ?? entreeLevee.current ?? { k: kPose, solY: pivotPose };

  /** Les murs qui arrêtent la lumière des lampes (voir `lumiereCachee`) : une fois par scène. */
  const pansQuiCachent = useMemo(
    () => (lumiereAuSol && !enPreparation ? pansPleins(facesDuMur(scene, focusWallId), focusWallId ? [] : scene.meubles) : []),
    [lumiereAuSol, enPreparation, scene, focusWallId],
  );
  /**
   * Quel pan masque quel meuble : la part qui ne dépend pas de l'angle.
   * Recalculée seulement quand la scène change, jamais quand on tourne.
   */
  // Sur la carte graphique, la profondeur se juge au pixel : ce que chaque
  // pan cache ne sert plus qu'au tri fait à la main, ici.
  const masquesScene = useMemo(
    () => (natif ? new Map() as ReturnType<typeof masquesDeScene> : masquesDeScene(faces)),
    [natif, faces],
  );

  /**
   * Ce qu'a coûté le dernier classement exact, en millisecondes. Il décide
   * de la fréquence du suivant : voir `seuilDeReclassement`.
   */
  const coutTri = useRef(10);

  /*
    LE RENDU COURANT, LU PAR LE GESTE.

    Une valeur lue dans un `PanResponder` est FIGÉE au premier rendu — la
    leçon que cette maison a payée plusieurs fois. Le geste passe donc par une
    référence, remise à jour à chaque rendu.
  */
  const renduRef = useRef<{
    ciblesInter: {
      id: string;
      cx: number;
      cy: number;
      groupes: string[][];
      departs: string[];
      tableau?: boolean;
    }[];
  } | null>(null);
  /* L'ouverture du tableau passe par une référence, comme tout le geste. */
  const onTapTableauRef = useRef(onTapTableau);
  onTapTableauRef.current = onTapTableau;
  const tableauTouchable = !!onTapTableau;

  const rendered = useMemo(() => {
    if (layout.w === 0 || layout.h === 0) return null;
    const ct = Math.cos(rad(view.theta));
    const st = Math.sin(rad(view.theta));
    const cp = Math.cos(rad(view.tilt));
    const sp = Math.sin(rad(view.tilt));
    const scale = ((Math.min(layout.w, layout.h) * 0.44) / rayonCadre) * view.zoom;

    /*
      DEUX PROJECTIONS, UN SEUL RESTE.

      En perspective, l'œil est DANS la pièce : les fuyantes convergent, et
      c'est la position de l'œil — non plus une direction unique — qui dit
      quelles faces nous montrent leur dos. Tout le reste du rendu ne
      s'aperçoit de rien : mêmes faces, même tri du plus lointain au plus
      proche, mêmes couleurs.
    */
    const perspective = pov ? povProjector(pov, layout) : null;
    /*
      LA LEVÉE SE FAIT ICI, ET NULLE PART AILLEURS.

      Chaque point est projeté PLUS BAS tant que le modèle monte : le sol
      reste où il est, tout ce qui est dessus s'écrase vers lui. Rebâtir la
      scène à chaque image aurait joué quarante fois le calcul le plus lourd
      de la vue — l'accueil l'avait appris en animant sa maquette. Ici, rien
      n'est reconstruit, et les meubles montent avec leurs murs.
    */
    const leverY = (p: P3): P3 =>
      leve >= 1 ? p : { ...p, y: p.y * leve };
    const perspectiveLevee = perspective
      ? (p: P3) => perspective(leverY(p))
      : null;
    // La même perspective que la carte graphique : les cotes posées par-dessus tombent au même pixel.
    const recul = natif ? reculDeLOeil(view.tilt, rayonCadre) : 0;
    const avance = avanceDeLaCible(view.tilt, hautDesMurs, center.y);
    const project = perspectiveLevee
      ? (p0: P3) => perspectiveLevee(p0)
      : (p0: P3) => {
      const p = leverY(p0);
      const x = p.x - center.x;
      const y = p.y - center.y;
      const z = p.z - center.z;
      const rx = x * ct - z * st;
      const rz = x * st + z * ct;
      const depth = rz * sp + y * cp;
      const k = grandissement(recul, depth - avance);
      return {
        sx: layout.w / 2 + (view.ox + rx * scale) * k,
        sy: layout.h / 2 + (view.oy + (rz * cp - y * sp) * scale) * k,
        depth,
      };
    };

    const versLEcran = (p: P3) => {
      const q = project(p);
      return { x: q.sx, y: q.sy };
    };

    // Faces de volume qui tournent le dos à la caméra : jetées avant même
    // d'être projetées. Un mur ne peut donc plus montrer ses deux faces à la
    // fois, et aucun tri en profondeur n'a à les départager.
    const cam = { ct, st, cp, sp };
    // Le rang des pièces pour CETTE caméra : de la plus lointaine à la plus
    // proche. C'est lui qui empêche le mobilier de la pièce voisine de se
    // voir au travers de la cloison mitoyenne.
    const rangs = roomRanks(scene.rooms, cam);
    /**
     * LES MEUBLES QU'UN PAN MASQUE, POUR CETTE CAMÉRA.
     *
     * La liste, elle, ne dépend pas de l'angle (`masquesDeScene`) : reste à
     * savoir si le plan nous fait face. C'est le même produit scalaire que
     * l'écorché — la direction de l'œil, en projection orthographique, est
     * (st·sp, cp, ct·sp).
     *
     * En vue subjective, l'œil est DANS la pièce et cette direction unique
     * n'existe plus : la règle ne s'applique pas, et le pixel reprend la
     * main comme avant.
     */
    const masqueDe = (panId?: number) => {
      if (pov || panId === undefined) return undefined;
      const m = masquesScene.get(panId);
      if (!m) return undefined;
      const vers = m.n.x * st * sp + m.n.y * cp + m.n.z * ct * sp;
      return vers > 0 ? m.cache : undefined;
    };
    // Sur la carte graphique, aucune face n'est plus projetée ici : seules
    // les étiquettes le sont, plus bas.
    const polys = (natif ? faces.slice(0, 0) : faces)
      .filter((face) =>
        /*
          LE SOL RESTE, DEDANS. Il était retranché quand la seule vue à la
          première personne était une présentation qui défilait à hauteur de
          mur ; pour marcher, sans lui on avance au-dessus du vide. Il se
          peint en PREMIER (voir `fond`), ce qui règle ce qui l'avait fait
          exclure : un grand pan, dont la profondeur moyenne tombait au
          milieu de la pièce, repeignait les meubles du fond.
        */
        pov ? !dosTourne(face, pov.at) : !isHiddenFace(face, cam),
      )
      /*
        UN MUR PRÉSENTÉ, C'EST LUI SEUL.

        On ne retire QUE ce qui appartient à un autre mur : sa maçonnerie,
        ses menuiseries, l'appareillage qui y est plaqué. Le sol, le
        mobilier et le plafond restent — ils situent la pièce, et une pièce
        vide autour d'un pan de mur ne se comprend plus.

        Le filtre est posé APRÈS le cadrage : la vue garde le centre et
        l'échelle du logement entier, sinon le modèle sauterait à chaque
        mur présenté.
      */
      .filter((face) => visibleAvecLeMur(face, focusWallId))
      .map((face) => {
      // De l'intérieur, une face peut être à cheval sur le plan de l'œil :
      // on la taille avant de la projeter, sinon elle se retourne et barre
      // l'écran.
      // La coupe vaut pour les arêtes autant que pour les pans : un trait
      // qui traverse le plan de l'œil barre l'écran en diagonale.
      const pts = pov ? coupeDevant(face.pts, pov) : face.pts;
      const proj = pts.map(project);
      // Une arête se trie avec le pan qu'elle borde (`depthAt`), pas sur sa
      // propre position : sinon l'arête basse d'un mur passe avant lui et le
      // pan la repeint — c'est ce qui effaçait le silhouettage.
      // Le rang de la pièce entre dans le tri : deux pièces ne se
      // traversent pas, et leurs contenus se peignent l'un après l'autre.
      const depth = pov
        ? // En perspective, la profondeur est la distance à l'œil : ni rang
          // de pièce ni couche — on est dedans, il n'y a plus de « dehors ».
          proj.reduce((t, q) => t + q.depth, 0) / Math.max(1, proj.length)
        : faceDepth(face, project, cam, rangs);

      // Lumière liée à la caméra : les pans face à nous sont clairs, ceux de
      // profil s'assombrissent — le volume se lit immédiatement.
      /*
        LA LUMIÈRE SUIT LE REGARD, même quand l'œil est dans la pièce.

        L'ombrage se calcule par rapport à l'axe de la vue. En perspective,
        cet axe n'est plus celui de la maquette mais celui de la tête : sans
        ça, tous les murs reçoivent la même teinte et l'on se retrouve devant
        un aplat blanc, sans un angle pour dire où s'arrête la pièce.
      */
      const fill =
        (pov
          ? shadeFill(face, Math.cos(pov.yaw), Math.sin(pov.yaw))
          : shadeFill(face, ct, st)) ?? 'none';
      // Écorché : un mur qui nous fait face s'efface pour laisser voir la
      // pièce. Il garde son arête, donc sa présence.
      const voile =
        // Dedans, pas d'écorché : il se calcule pour la caméra de la
        // maquette, et rendrait translucides les cloisons qu'on longe.
        !pov && !solidWalls && face.cutaway && face.normal
          ? // Et ce qu'il masque décide de son voile : un mur vu de champ
            // qui coupe un meuble ne reste pas plein (voir `cutawayOpacity`).
            cutawayOpacity(face.normal, cam, masquesScene.get(face.panId ?? -1)?.cache)
          : 1;

      // Un pan sans contour propre est bordé de SA PROPRE couleur : sans ça,
      // l'anticrénelage laisse une couture blanche entre deux bandes voisines
      // et le mur paraît fait de morceaux.
      // Le mode cotes ne noircit plus les arêtes — relevé du patron : « sans
      // gêner le plan avec les délimitations ». Le modèle garde ses traits ;
      // les cotes, elles, courent hors du volume (voir plus bas).
      const stroke = face.stroke ?? fill;
      return {
        proj,
        depth,
        fill,
        stroke,
        voile,
        dashed: !!face.dashed,
        owner: face.ownerId,
        room: face.roomId,
        // Le pan, et l'arête qui le borde : elles voyagent ensemble dans
        // l'ordre de peinture (voir `ajusterBlocs`).
        pan: face.panId,
        bord: face.bordDe,
        /*
          ET LE PAN DIT LES MEUBLES QU'IL MASQUE.

          Voir `ajusterBlocs`. La liste ne dépend pas de l'angle (elle est
          calculée une fois par scène) ; ce qui en dépend est la seule
          question posée ici : ce plan nous fait-il face ? Si oui, tout ce
          qu'il masque est derrière lui, et le classement n'a plus à en
          juger.

          La règle vaut dans les deux réglages : murs pleins, le pan cache ;
          en écorché, il se voile — et un voile se peint par-dessus ce qu'il
          voile, sinon il ne voile rien.
        */
        cache: masqueDe(face.panId),
        /*
          LE FOND D'UNE PIÈCE VUE DE DEDANS — 2 pour un sol, 1 pour un
          plafond, 0 pour le reste. Ils se peignent avant tout le reste (voir
          plus bas) : rien n'est jamais derrière le sol sur lequel on marche,
          ni derrière le plafond au-dessus de la tête.
        */
        fond: pov ? (face.isFloor ? 2 : face.isCeiling ? 1 : 0) : 0,
      };
      });
    // Ce que la coupe a entièrement retranché — une face derrière l'œil —
    // n'a plus rien à dessiner.
    const dessinables = pov ? polys.filter((p) => p.proj.length >= 2) : polys;
    /*
      PENDANT UN GESTE, ON GARDE LE CLASSEMENT DU DERNIER REPOS.

      Le classement exact — chaque face départagée à l'écran, là où elle en
      recouvre une autre — coûte une dizaine de millisecondes sur un logement
      meublé : trop pour le refaire trente fois par seconde. On repliait donc
      la scène sur la règle des couches le temps du geste, et cette règle lâche
      justement dans les angles rasants. Le chantier l'a vu deux fois : un mur
      qui passe devant toute la pièce en pleine rotation, et un coussin de
      canapé qui paraît plus bas que son voisin selon l'angle — « tout n'est
      pas comme un vrai modèle 3D, fixe dans toutes les positions ».

      Or une scène qui tourne ne change pas de FORME, seulement d'angle : un
      ordre juste à un angle le reste quelques degrés plus loin. On le
      recalcule donc tous les quatre degrés, et l'on réutilise le précédent
      entre-temps — chaque pan retrouve sa profondeur par son numéro, chaque
      arête suit le sien. Le coût moyen retombe au quart, et le modèle garde
      le classement EXACT dans toutes les positions.
    */
    const memoire = ordreMemo.current;
    /*
      ET DÈS QUE LA VUE SE POSE, L'ORDRE EXACT REVIENT.

      Relevé du patron, capture à l'appui : « les meubles dépassent encore
      parfois des murs selon un angle, comme le meuble intérieur qui dépasse
      sur la photo ». L'économie ci-dessus valait AUSSI AU REPOS : le doigt
      se levait à trois degrés du dernier calcul, et le modèle restait là,
      immobile, avec un ordre de peinture qui n'était pas le sien. Ce que la
      capture montre est une image FIXE — et une image fixe, on la regarde.

      Mesuré au banc (`percemur`), sur deux pièces meublées : l'ordre de
      l'angle courant laisse sept angles fautifs sur cent quatre-vingts,
      celui d'il y a quatre degrés en laisse quatre-vingt-neuf. Treize fois
      plus, pour une économie qui ne sert qu'en mouvement.

      La mémoire ne sert donc plus que là où elle a un sens : sous le doigt,
      et pendant une présentation qui tourne toute seule (`light`). Là,
      l'image suivante arrive dans trente millisecondes et un trait de dos
      qui paraît le temps d'un clignement ne se voit pas.
    */
    /*
      À LA PREMIÈRE PERSONNE, LE MÊME PACTE — voir `enMarche`. L'angle se
      lit sur le regard (en degrés, comme l'orbite), et la marche compte
      aussi : cinq centimètres par degré de seuil, soit vingt au plus — un
      pas et demi de visite. Au-delà, l'œil a pu franchir le plan d'un pan,
      et l'ordre d'avant mentirait.
    */
    const enMouvement = interacting || light || (!!pov && enMarche);
    const seuil = seuilDeReclassement(coutTri.current);
    const theta = pov ? (pov.yaw * 180) / Math.PI : view.theta;
    const tilt = pov ? (pov.pitch * 180) / Math.PI : view.tilt;
    const lieu = pov ? { x: pov.at.x, z: pov.at.z } : null;
    const perime =
      !memoire ||
      !enMouvement ||
      Math.abs(theta - memoire.theta) > seuil ||
      Math.abs(tilt - memoire.tilt) > seuil ||
      !lieu !== !memoire.lieu ||
      (!!lieu &&
        !!memoire.lieu &&
        Math.hypot(lieu.x - memoire.lieu.x, lieu.z - memoire.lieu.z) >
          seuil * 0.05) ||
      memoire.faces !== faces;
    if (perime) {
      const t0 = Date.now();
      // Le fond n'a rien à départager avec le reste, et c'est le plus grand
      // des pans : le laisser au classement exact coûterait sans rien gagner.
      ajusterBlocs(
        pov ? dessinables.filter((p) => p.fond === 0) : dessinables,
        false,
      );
      // Ce que ce classement vient de coûter décide du prochain seuil.
      coutTri.current = Date.now() - t0;
      const table = new Map<number, number>();
      for (const p of dessinables) {
        if (p.pan !== undefined) table.set(p.pan, p.depth);
      }
      ordreMemo.current = {
        theta,
        tilt,
        lieu,
        faces,
        d: table,
      };
    } else {
      for (const p of dessinables) {
        const d = p.pan !== undefined ? memoire!.d.get(p.pan) : undefined;
        if (d !== undefined) p.depth = d;
        else if (p.bord !== undefined) {
          const dp = memoire!.d.get(p.bord);
          if (dp !== undefined) p.depth = dp + 1e-6;
        }
      }
    }

    // Cotes insérées DANS le tri de profondeur : un mur proche recouvre
    // les cotes des éléments situés derrière lui (fini les fuites).
    type Item =
      | {
          kind: 'poly';
          /** Le meuble dont ce pan fait partie, s'il en vient d'un. */
          owner?: string;
          depth: number;
          proj: typeof polys[0]['proj'];
          fill: string;
          stroke: string;
          /** Écorché : 1 = plein, 0,15 = mur effacé pour voir la pièce. */
          voile: number;
          dashed: boolean;
        }
      | { kind: 'dot'; depth: number; x: number; y: number; color: string }
      | {
          kind: 'elec';
          /** Bout de la ligne de cote vers le bord du mur. */
          /** Avancement du tracé des cotes, de 0 à 1. */
          fondu?: number;
          bx?: number;
          by?: number;
          /** Bout de la ligne de cote vers le sol. */
          sx?: number;
          sy?: number;
          /** Désignation courte, posée au-dessus de l'appareil. */
          nom?: string;
          /** Sa taille : elle grandit avec le zoom. */
          nomTaille?: number;
          depth: number;
          x: number;
          y: number;
          color: string;
          sigle?: string;
          /** Sa taille : elle suit le zoom, comme la désignation longue. */
          sigleTaille?: number;
          /** Opacité du point de repère : 1 de loin, 0 dès qu'on voit la plaque. */
          pastille: number;
          /** Cotes lues sur la face, affichées une fois zoomé dessus. */
          haut?: string;
          bord?: string;
          /**
           * Un meuble le cache.
           *
           * De loin, on n'en montre qu'un point de sa couleur : il ne s'agit
           * pas de lire l'appareil, mais de savoir qu'il y en a un. De près,
           * le meuble s'efface et le repère revient en entier.
           */
          derriere?: boolean;
        }
      | {
          kind: 'label';
          depth: number;
          x: number;
          y: number;
          angle: number;
          text: string;
          /** Les cotes de détail apparaissent en fondu, avec le zoom. */
          opacity: number;
        }
      | {
          kind: 'area';
          depth: number;
          x: number;
          y: number;
          /** Nom de la pièce, tel qu'il est posé sur le plan 2D. */
          name: string;
          area: string;
          /** Sans la surface : elle ne tenait pas dans la pièce. */
          court?: boolean;
        }
      | {
          /** Une cote d'architecte : ses traits, et son chiffre sur la ligne. */
          kind: 'cote';
          depth: number;
          traits: { x1: number; y1: number; x2: number; y2: number; w: number }[];
          x: number;
          y: number;
          angle: number;
          text: string;
        };
    /*
      SOLS D'ABORD, PLAFONDS ENSUITE, LE RESTE PAR PROFONDEUR — dedans.

      C'est la règle d'un intérieur, et elle vaut pour plusieurs pièces à la
      fois : à travers une porte, le sol de la pièce voisine se peint en
      premier, puis les murs proches le recouvrent partout sauf dans
      l'embrasure. Sans elle, la profondeur moyenne d'un sol tombe au milieu
      de sa pièce, et il repeint les meubles du fond.
    */
    const items: Item[] = dessinables.map((p) => ({
      kind: 'poly' as const,
      ...p,
      depth: p.fond ? p.depth - p.fond * 1e7 : p.depth,
    }));
    /*
      OÙ APPUYER POUR ALLUMER, ET OÙ LA LUMIÈRE SE POSE.

      Relevé du patron : « un clic sur un interrupteur qui est lié à une
      lumière allume celle-ci ». Les deux listes se remplissent PENDANT la
      projection, avec les mêmes nombres que le dessin : une cible calculée à
      part finirait par viser à côté de ce qu'on voit.
    */
    const ciblesInter: {
      id: string;
      cx: number;
      cy: number;
      groupes: string[][];
      departs: string[];
      tableau?: boolean;
    }[] = [];
    /**
     * OÙ SE POSE LA BAGUE D'UN DÉPART.
     *
     * La même liste que les cibles, à ceci près qu'elle garde AUSSI ce qui
     * n'est touchable par personne : le tableau, qui n'appartient à aucun
     * circuit et qu'on entoure pourtant à chaque fois — c'est de lui que part
     * tout ce qu'on montre.
     */
    const posAppareils: {
      id: string;
      cx: number;
      cy: number;
      departs: string[];
      tableau: boolean;
    }[] = [];
    /**
     * CE QUI EST ALLUMÉ — et de quelle façon ça se montre.
     *
     * `genre` sépare deux choses que le même lien produit : une LUMIÈRE
     * (plafonnier, applique) éclaire, et se dessine en halo chaud ; une PRISE
     * COMMANDÉE, elle, n'éclaire rien — elle est simplement SOUS TENSION.
     * Relevé du patron : « montre aussi une prise alimentée par une légère
     * animation dessus sur le plan 3D, comme un pulse bleu. »
     *
     * Leur donner le même halo jaune dirait qu'une prise émet de la lumière,
     * ce qui est faux et se voit : on chercherait l'ampoule.
     */
    const posLampes: {
      id: string;
      /** La clé du dessin, quand une lampe a plusieurs halos (un ruban). */
      cle?: string;
      cx: number;
      cy: number;
      r: number;
      genre: 'lumiere' | 'alimente';
      /** Sa teinte, sa force ; et son faisceau, quand elle en a un. */
      eclat?: Eclat;
      faisceau?: string;
      /** Ce qu'elle éclaire au sol, à l'essai. */
      flaque?: { cx: number; cy: number; rx: number; ry: number; roomId: string };
      /** Un ruban n'a pas d'ampoules : une lueur continue, et son trait allumé. */
      ruban?: { trait: string; large: number };
    }[] = [];
    // Semis du sol : même code que le plan 2D, projeté sur le plan y = 0.
    // C'est ce fond pointillé qui distingue la surface au sol des murs.
    /**
     * UN PAN DE MUR PLEIN SE DRESSE-T-IL ENTRE L'ŒIL ET CE POINT ?
     *
     * Même raisonnement que le masquage strict des meubles : un pan est un
     * morceau de plan ; si sa normale va vers l'œil et que le point est de
     * l'autre côté, le rayon qui va du point à l'œil traverse ce plan. Reste
     * à savoir si le morceau, à l'écran, couvre le point — sinon on regarde
     * à côté du mur.
     */
    const masqueParUnMur = (
      monde: { x: number; z: number },
      ecran: { sx: number; sy: number },
    ) => {
      const vers = { x: st * sp, y: cp, z: ct * sp };
      for (const f of faces) {
        if (f.ownerId || !f.normal || f.pts.length < 3 || f.isFloor) continue;
        const n = f.normal;
        if (n.x * vers.x + n.y * vers.y + n.z * vers.z <= 0) continue;
        const p0 = f.pts[0];
        // Le point du sol, à hauteur d'homme : c'est la pièce qu'on cherche
        // à voir, pas le millimètre de plancher sous le nu du mur.
        const q3 = { x: monde.x, y: 1.2, z: monde.z };
        const d =
          n.x * (q3.x - p0.x) + n.y * (q3.y - p0.y) + n.z * (q3.z - p0.z);
        if (d > -0.01) continue;
        const poly = f.pts.map((pt) => project(pt));
        let dedans = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
          if (
            poly[i].sy > ecran.sy !== poly[j].sy > ecran.sy &&
            ecran.sx <
              ((poly[j].sx - poly[i].sx) * (ecran.sy - poly[i].sy)) /
                (poly[j].sy - poly[i].sy) +
                poly[i].sx
          ) {
            dedans = !dedans;
          }
        }
        if (dedans) return true;
      }
      return false;
    };

    /*
      PLUS DE SEMIS SUR LES SOLS — relevé du patron : « enlève les points
      de la surface sur le plan 3D. On doit voir le nom et le sol, sans
      pointillés. » Le sol porte désormais sa matière (teinte au pic,
      lattes ou carreaux) : les points ne disaient plus rien qu'elle ne
      dise mieux. L'ÉTIQUETTE, elle, reste — « le nom et le sol ».
    */
    /*
      LES COTES DE L'ENVELOPPE, À LA FAÇON D'UN ARCHITECTE — relevé du
      patron : « plus professionnelles, sans gêner le plan avec les
      délimitations et sans gros bloc blanc arrière ». Seule l'enveloppe se
      cote, hors du volume : la ligne parallèle à la façade, deux rappels
      fins, une oblique à chaque bout, le chiffre sans fond. La hauteur, une
      fois. Leur place se cherche à l'écran (`ui/cotesEcran`), avant celle
      des étiquettes, qui s'en écartent.
    */
    const cotes =
      showMeasures && !interacting && !pov
        ? rangerLesCotes(
            facades,
            pleinsDeLaMaison(keptWalls, mursDessines, scene.rooms.map((r) => r.surface?.pts ?? []), versLEcran),
            { x: st, z: ct },
            versLEcran,
            layout,
            cp >= 0.85,
          )
        : [];
    if (showSurfaces && !interacting) {
      const posees: Etiquette3D[] = [];
      const premiere = items.length;
      for (const room of scene.rooms) {
        if (!room.surface) continue;
        // Même cartouche qu'en 2D, au même endroit : le nom donné sur le
        // plan se retrouve au centre de la pièce sur le modèle.
        /*
          À HAUTEUR DU FAÎTE : c'est par l'ouverture du haut qu'on voit dans
          une pièce. Au sol, maison inclinée, le point visé passait derrière
          la cloison et « Chambre » se lisait sur le canapé du séjour.
        */
        const yNom = pov ? 0 : hautDesMurs;
        const q = project({ x: room.labelAt.x, y: yNom, z: room.labelAt.z });
        // Et elle ne s'écrit pas sur une façade aveugle : quand un pan
        // PLEIN se dresse entre l'œil et son point, on se tait.
        if (!solidWalls || !masqueParUnMur(room.labelAt, project({ x: room.labelAt.x, y: 0, z: room.labelAt.z }))) {
          const nom = roomNames.get(room.roomId) ?? '';
          // La même surface que sur le plan, écrite par la même règle.
          const aire = `${room.surface.exact ? '' : '≈ '}${frM2(room.surface.area)} m²`;
          const taille = tailleDeLEtiquette(nom, aire);
          posees.push({
            x: q.sx,
            y: q.sy,
            ...taille,
            contour: room.surface.pts.map((p) => {
              const e = project({ x: p.x, y: yNom, z: p.z });
              return { x: e.sx, y: e.sy };
            }),
          });
          items.push({
            kind: 'area',
            depth: Infinity,
            x: q.sx,
            y: q.sy,
            name: nom,
            area: aire,
          });
        }
      }
      const places = rangerLesEtiquettes(posees, obstaclesDesCotes(cotes), HAUTEUR_DU_NOM);
      places.forEach((p, k) => {
        const it = items[premiere + k];
        if (p && it.kind === 'area') Object.assign(it, p);
      });
      // Celles qui n'ont de place nulle part se taisent, la dernière d'abord.
      for (let k = places.length - 1; k >= 0; k--) if (!places[k]) items.splice(premiere + k, 1);
    }

    // ------------------------------------------- appareillage électrique
    // Le volume posé sur le mur fait 8 cm : à l'échelle d'un logement
    // entier, c'est deux pixels. On pose donc au-dessus un repère de taille
    // FIXE pour qu'un appareil se voie quel que soit le zoom.
    /*
      LES COTES D'APPAREIL APPARTIENNENT AU BOUTON « COTES ».

      Relevé du patron : « sur le plan 3D, afficher les cotes des éléments
      élec en même temps que les murs à l'activation du bouton de cotes ».
      Elles vivaient dans le calque « Repères », qui porte la DÉSIGNATION et
      qui part éteint : le bouton « Cotes » ne pouvait donc rien montrer
      tant qu'on n'avait pas allumé un autre calque, dont le nom ne parle
      pas de cotes.

      La couche se monte donc pour l'un OU l'autre, et chacun n'y prend que
      ce qui est à lui : « Repères » la désignation, « Cotes » les nombres.
    */
    /*
      OÙ APPUYER POUR ALLUMER — indépendamment de tout calque.

      La collecte vivait d'abord DANS la couche des étiquettes, qui ne se monte
      que si « Repères » ou « Cotes » est allumé. La cible d'un interrupteur en
      dépendait donc : maquette nue, un appui ne faisait rien, et l'on aurait
      cherché longtemps pourquoi — le geste marchait « parfois ». Essayer
      l'installation n'a rien à voir avec l'affichage des repères.

      ELLE NE DÉPEND PAS NON PLUS DES COTES NI DU ZOOM : la cible existe dès
      qu'un appareil commande une lumière et que sa face regarde la caméra.
    */
    {
      const quadsC = wallQuads(keptWalls);
      const murParId = new Map(keptWalls.map((w) => [w.id, w]));
      const lotsC = new Map<string, typeof fixtures>();
      for (const f of fixtures) {
        const cle = f.group ? `g:${f.group}:${f.wallId}:${f.side}` : `s:${f.id}`;
        const l = lotsC.get(cle);
        if (l) l.push(f);
        else lotsC.set(cle, [f]);
      }
      for (const lot of lotsC.values()) {
        /*
          CE LOT COMMANDE-T-IL UNE LUMIÈRE ? Un appareil et un plafonnier sont
          liés par `commands`, dans un sens comme dans l'autre : c'est le lien
          qu'on noue à l'établi, et celui que le plan dessine en tireté.
        */
        const mes = lot.map((f) => f.id);
        const groupes = groupesDeLaPlaque(lot, showCeiling ? (ceiling ?? []) : [], fixtures);
        /*
          ET CE QUI S'ALLUME AU MUR — la prise commandée, l'applique.

          RELEVÉ DU PATRON : « j'ai lié une prise à un interrupteur (PC
          commandée) et au clic, ça allume la lumière alors qu'aucun lien avec
          cet interrupteur. »

          LE DÉFAUT ÉTAIT PIRE QUE CE QU'IL DISAIT. On ne cherchait ce qu'un
          interrupteur allume QUE dans le plafond. L'interrupteur d'une prise
          commandée n'avait donc AUCUNE lumière, donc AUCUNE cible — et comme
          la cible est plus large que le symbole, le doigt tombait sur la cible
          voisine la plus proche : l'autre interrupteur, dont la lampe
          s'allumait. D'où le « aucun lien avec cet interrupteur », qui était
          exactement vrai.

          ET L'APPLIQUE ÉTAIT DANS LE MÊME CAS. C'est un point lumineux, il est
          au MUR, et il ne s'allumait donc jamais — un défaut plus gros que
          celui qui a été relevé, découvert en cherchant celui-là. Ce que dit
          `seCommande` est la liste de ce qui s'allume depuis un interrupteur ;
          c'est cette liste-là qu'on lit maintenant, et pas la seule table du
          plafond.
        */
        /*
          ET SUR QUEL DÉPART EST-IL ?

          Un lot est ce qu'on voit sous une même plaque, et rien n'oblige ses
          socles à partager un circuit : le neuvième socle d'un départ plein
          bascule sur le suivant, plaque ou pas. On garde donc TOUS les départs
          du lot — la bague se pose dès que l'un d'eux est celui qu'on montre,
          et c'est le premier qui répond à l'appui.
        */
        const departs: string[] = [];
        for (const id of mes) {
          const d = departDe.get(id);
          if (d && !departs.includes(d.circuit.id)) departs.push(d.circuit.id);
        }
        const w = murParId.get(lot[0].wallId);
        if (!w) continue;
        const face = wallFace(w, quadsC.get(w.id), lot[0].side);
        // Face qui tourne le dos à la caméra : l'appareil est derrière le mur.
        // À l'essai, ce mur-là est ouvert : sa lampe se voit, sa lumière aussi.
        const deDos = face.nx * st * sp + face.nz * ct * sp <= 0;
        if (deDos && !essaiEnCours && !decor) continue;
        const cx =
          lot.reduce((t, f) => t + faceX(face, f.along), 0) / lot.length;
        const hauteur = lot.reduce((t, f) => t + f.height, 0) / lot.length;
        const pc = facePoint(face, cx, 0.06);
        const qc = project({ x: pc.x, y: hauteur, z: pc.z });
        if (!deDos) posAppareils.push({
          id: lot[0].id,
          cx: qc.sx,
          cy: qc.sy,
          departs,
          tableau: lot.some((f) => f.kind === 'tableau'),
        });
        /*
          CE LOT EST-IL COMMANDÉ ? Alors il peut s'allumer, et il lui faut une
          place où poser son halo — au mur, là où il est.

          LE HALO D'UN MUR EST PLUS PETIT que celui d'un plafond, et c'est
          juste : une applique éclaire son pan, un plafonnier éclaire la pièce.
          C'est une FRACTION du même halo et non un troisième nombre — deux
          réglages indépendants finissent par se contredire au premier
          changement d'échelle.
        */
        for (const f of lot) {
          if ((f.commands ?? []).length === 0) continue;
          posLampes.push({
            id: f.id,
            cx: qc.sx,
            cy: qc.sy,
            r:
              Math.max(
                HALO_MIN,
                Math.min(HALO_PART * radius3d * scale, HALO_LAMPE * scale),
              ) * HALO_MURAL,
            // Une applique éclaire ; une prise commandée est alimentée.
            genre: f.kind === 'applique' ? 'lumiere' : 'alimente',
            ...(f.kind === 'applique'
              ? { eclat: eclatDe(luminaireDe(f.luminaire, 'mural', contexteDuPoint(pieceDuCote(w, f.side, walls, rooms), w.height, rooms))) }
              : null),
          });
        }
        /*
          UN APPAREIL QUI NE RÉPOND À RIEN N'OFFRE AUCUNE CIBLE : un appui qui
          ne fait rien donne à l'écran l'air d'être en panne. Restent le
          tableau — qui n'est sur aucun départ — et, quand l'écran ne passe
          pas ses circuits, tout ce qui n'allume pas.
        */
        if (deDos) continue;
        // Le tableau, lui, se touche pour s'ouvrir — quand l'écran sait l'ouvrir.
        if (tableauTouchable && lot.some((f) => f.kind === 'tableau')) {
          ciblesInter.push({ id: lot[0].id, cx: qc.sx, cy: qc.sy, groupes: [], departs: [], tableau: true });
          continue;
        }
        if (groupes.length === 0 && departs.length === 0) continue;
        ciblesInter.push({
          id: lot[0].id,
          cx: qc.sx,
          cy: qc.sy,
          groupes,
          departs,
        });
      }
    }

    if (!interacting && (showElecTags || showMeasures)) {
      const quads = wallQuads(keptWalls);
      const byId = new Map(keptWalls.map((w) => [w.id, w]));

      // Un ensemble se désigne UNE fois : deux prises sous une même plaque
      // ne portent pas deux étiquettes, ni deux jeux de cotes.
      const lots = new Map<string, typeof fixtures>();
      for (const f of fixtures) {
        const cle = f.group ? `g:${f.group}:${f.wallId}:${f.side}` : `s:${f.id}`;
        const l = lots.get(cle);
        if (l) l.push(f);
        else lots.set(cle, [f]);
      }

      /**
       * Les boîtes des meubles, dans le repère du monde.
       *
       * Un appareil posé derrière un rangement disparaît purement et
       * simplement du modèle : rien ne dit qu'il existe, et l'électricien
       * qui fait le tour compte une prise de moins. On regarde donc, image
       * par image, ce que chaque meuble intercepte.
       */
      const solY = Math.min(
        ...keptWalls.map((w2) => w2.yCenter - w2.height / 2),
      );
      const boites = keptObjects.map((o) => {
        const bas = o.transform[13] - o.height / 2 - solY;
        return {
          id: o.id,
          cx: o.transform[12],
          cz: o.transform[14],
          y0: bas,
          y1: bas + o.height,
          width: o.width,
          depth: o.depth,
          yaw: Math.atan2(o.transform[8], o.transform[10]),
        };
      });
      const versOeil = { x: st * sp, y: cp, z: ct * sp };

      for (const lot of lots.values()) {
        const w = byId.get(lot[0].wallId);
        if (!w) continue;
        const face = wallFace(w, quads.get(w.id), lot[0].side);
        // Face qui tourne le dos à la caméra : l'appareil est derrière le
        // mur, on ne le montre pas (même test que `isHiddenFace`).
        if (face.nx * st * sp + face.nz * ct * sp <= 0) continue;

        // L'emprise de la plaque commune, et les postes qu'elle porte.
        const postes: FixtureKind[] = [];
        let x0 = Infinity;
        let x1 = -Infinity;
        let saillie = 0;
        for (const f of lot) {
          const sp2 = FIXTURES[f.kind];
          const cx = faceX(face, f.along);
          x0 = Math.min(x0, cx - sp2.w / 2);
          x1 = Math.max(x1, cx + sp2.w / 2);
          saillie = Math.max(saillie, sp2.depth);
          postes.push(...postsOf(f.kind));
        }
        const x = (x0 + x1) / 2;
        const hauteur =
          lot.reduce((t, f) => t + f.height, 0) / lot.length;
        const p = facePoint(face, x, saillie + 0.01);
        const q = project({ x: p.x, y: hauteur, z: p.z });
        const cachePar = boites.filter((b) =>
          hiddenByBox({ x: p.x, y: hauteur, z: p.z }, versOeil, b),
        );
        /**
         * LE MEUBLE NE S'EFFACE QUE SI LES MURS S'EFFACENT AUSSI.
         *
         * Le fondu répondait à un vrai besoin — voir la prise derrière le
         * rangement — mais il s'appliquait dans les DEUX modes. Murs
         * pleins, on se retrouvait avec un lit fantôme flottant dans une
         * pièce fermée : le modèle disait à la fois « ce mur est opaque »
         * et « ce meuble est transparent », deux affirmations qui ne
         * tiennent pas ensemble. En mode plein, on ne fond plus rien.
         */
        // Tant que la plaque est trop petite pour se voir, un point de sa
        // couleur en tient lieu ; il s'efface à mesure qu'elle grandit.
        const taille = (x1 - x0) * scale;
        const pastille = Math.max(0, Math.min(1, (16 - taille) / 8));

        // Les deux cotes se lisent comme sur un plan : un filet pointillé
        // jusqu'au bord du mur, un autre jusqu'au sol, et le nombre posé
        // dessus.
        const versBord = x <= face.len / 2 ? 0 : face.len;
        const pb = facePoint(face, versBord, saillie + 0.01);
        const qb = project({ x: pb.x, y: hauteur, z: pb.z });
        const qs = project({ x: p.x, y: 0, z: p.z });
        items.push({
          kind: 'elec',
          pastille,
          // AU-DESSUS de la géométrie, comme les cartouches de pièce.
          //
          // Trié à sa profondeur, un repère bas — une prise à 20 cm —
          // passait AVANT le pan de mur qui le porte, et le mur le
          // repeignait aussitôt : on ne voyait plus que sa cote, qui
          // dépassait sous le mur. Un repère est une annotation, pas un
          // volume ; il se lit par-dessus, et c'est le masquage des faces
          // arrière qui l'empêche de traverser une cloison.
          depth: 1e6,
          x: q.sx,
          y: q.sy,
          color: FIXTURES[lot[0].kind].color,
          // Le sigle de la famille : c'est lui qu'on écrit de loin, à la
          // place du point de couleur.
          // Le sigle appartient à « Repères » : avec les seules cotes
          // allumées, l'appareil se marque d'un point et se cote, mais ne
          // se nomme pas.
          sigle: showElecTags ? assemblyTag(postes) : undefined,
          sigleTaille: tailleDuSigle(scale),
          /**
           * LES COTES D'UN APPAREIL SONT DES COTES.
           *
           * Elles s'affichaient en zoomant, quel que soit l'état du bouton
           * « Cotes » : on l'éteignait pour regarder le volume, les cotes
           * des murs disparaîbssaient, et celles des prises restaient —
           * avec leurs filets pointillés jusqu'au sol. Un calque qui
           * n'éteint que la moitié de ce qu'il nomme n'est pas un calque.
           */
          /*
            LA PRÉSENTATION DÉCIDE SEULE quand les cotes paraissent ; sinon
            c'est le bouton « Cotes », et lui seul.

            Il y avait un second verrou : quatre-vingt-dix pixels par mètre.
            Le seuil se défendait — une dizaine de cotes sur une vue
            d'ensemble font une bouillie — mais il rendait le bouton
            menteur : on l'allume, les murs se cotent, les prises non, et
            rien ne dit qu'il faut s'approcher. Relevé du patron : « en même
            temps que les murs ». Qui allume les cotes les veut toutes.
          */
          haut:
            (elecCotes === null ? showMeasures : elecCotes > 0.02)
              ? `${Math.round(hauteur * 100)}`
              : undefined,
          bord:
            (elecCotes === null ? showMeasures : elecCotes > 0.02)
              ? `${Math.round(Math.abs(x - versBord) * 100)}`
              : undefined,
          fondu: elecCotes === null ? 1 : Math.max(0, Math.min(1, elecCotes)),
          /*
            LA DÉSIGNATION VIENT AU ZOOM, ET SE POSE À CÔTÉ.

            Elle s'écrivait SUR l'appareil, à taille fixe, dès qu'on
            distinguait le logement : sur une vue d'ensemble, « DOUBLE PC »
            barrait le meuble qu'il désigne et couvrait ses voisins. C'est
            l'inverse de ce qu'on attend d'un plan — c'est petit d'abord, et
            plus on agrandit, plus on lit.

            Elle n'apparaît donc qu'au-delà de cent dix pixels par mètre,
            grandit avec le zoom, et se pose AU-DESSUS du repère : ce qu'on
            nomme reste visible.
          */
          nom: scale > 110 ? assemblyTag(postes) : undefined,
          nomTaille: Math.max(7, Math.min(11, 7 + (scale - 110) * 0.02)),
          /*
            CACHÉ PAR UN MEUBLE : le repère le dit, à tous les zooms.

            Ce drapeau ne valait qu'en dessous du zoom où le meuble
            s'effaçait — au-delà, l'appareil n'était plus « derrière »
            puisqu'on avait rendu le meuble fantôme. Le meuble reste
            maintenant plein : l'appareil est derrière lui, point.
          */
          derriere: cachePar.length > 0,
          bx: qb.sx,
          by: qb.sy,
          sx: qs.sx,
          sy: qs.sy,
        });
      }
    }

    if (showMeasures && !interacting) {
      /**
       * Niveau de détail, de 0 à 1, piloté par le zoom — la même idée qu'au
       * plan 2D. De loin, on ne garde que les grandes cotes : une vue
       * criblée de nombres ne se lit pas. En s'approchant, les petites
       * arêtes et les hauteurs sous plafond de CHAQUE mur apparaissent en
       * fondu, sans jamais sauter à l'écran.
       */
      const detail = Math.max(0, Math.min(1, (scale - 55) / 45));
      const edgeLabel = (
        p0: { sx: number; sy: number; depth: number },
        p1: { sx: number; sy: number; depth: number },
        text: string,
        /** Cote de détail : elle n'existe qu'une fois assez zoomé. */
        fine = false,
      ) => {
        const dx = p1.sx - p0.sx;
        const dy = p1.sy - p0.sy;
        const norm = Math.hypot(dx, dy) || 1;
        // Sous 22 px, le texte serait plus long que l'arête qu'il cote :
        // aucun zoom ne le rendrait lisible.
        if (norm < 22) return;
        const courte = norm < 46;
        const opacity = fine || courte ? detail : 1;
        // Franche ou absente : à demi effacée, elle se lit comme un défaut.
        if (opacity < 0.6) return;
        let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (angle > 90) angle -= 180;
        if (angle < -90) angle += 180;
        let n = { x: -dy / norm, y: dx / norm };
        if (n.y > 0) n = { x: -n.x, y: -n.y };
        items.push({
          kind: 'label',
          depth: (p0.depth + p1.depth) / 2 + 0.03,
          x: (p0.sx + p1.sx) / 2 + n.x * 9,
          y: (p0.sy + p1.sy) / 2 + n.y * 9,
          angle,
          text,
          opacity,
        });
      };
      // Les menuiseries : largeur sur le linteau, hauteur sur le tableau.
      // Ce sont des cotes de détail — elles n'apparaissent qu'en approchant,
      // sinon elles s'empilent sur celles du mur qui les porte.
      const solY = keptWalls.length
        ? Math.min(...keptWalls.map((x) => x.yCenter - x.height / 2))
        : 0;
      // Vue du dessus, une menuiserie n'a ni hauteur ni face : sa cote tombait sur le mur.
      for (const o of cp > 0.9 && !pov ? [] : keptOpenings) {
        const y0 = Math.max(0, o.yCenter - o.height / 2 - solY);
        const y1 = y0 + o.height;
        const pa = project({ x: o.a.x, y: y1, z: o.a.z });
        const pb = project({ x: o.b.x, y: y1, z: o.b.z });
        edgeLabel(pa, pb, `${segLength(o).toFixed(2).replace('.', ',')} m`, true);
        const bas = project({ x: o.a.x, y: y0, z: o.a.z });
        edgeLabel(bas, pa, `${o.height.toFixed(2).replace('.', ',')} m`, true);
      }

      for (const k of cotes) {
        const l = Math.hypot(k.b.x - k.a.x, k.b.y - k.a.y);
        const traits = k.rappels.map(([p, q]) => ({ x1: p.x, y1: p.y, x2: q.x, y2: q.y, w: 0.75 }));
        traits.push({ x1: k.a.x, y1: k.a.y, x2: k.b.x, y2: k.b.y, w: 1 });
        // L'oblique d'architecte, à 45° de la ligne, à chaque bout.
        const ux = (k.b.x - k.a.x) / l;
        const uy = (k.b.y - k.a.y) / l;
        const ox = (ux - uy) * Math.SQRT1_2 * 4;
        const oy = (ux + uy) * Math.SQRT1_2 * 4;
        for (const q of [k.a, k.b]) traits.push({ x1: q.x - ox, y1: q.y - oy, x2: q.x + ox, y2: q.y + oy, w: 1.3 });
        items.push({ kind: 'cote', depth: 1e6, traits, x: k.x, y: k.y, angle: k.angle, text: k.texte });
      }
    }

    /*
      LE FONDU DES MEUBLES A ÉTÉ RETIRÉ — il effaçait pour rien.

      Un meuble qui cachait un appareil passait à 22 % d'opacité une fois
      zoomé : c'est ce qui faisait « disparaître » le haut d'un rangement
      ou une tête de lit, d'un angle à l'autre, sans qu'on comprenne
      pourquoi. Deux meubles voisins détectés séparément par le scanner —
      le cas courant — et c'est la moitié d'une armoire qui s'évapore.

      Or le repère d'appareil est déjà peint PAR-DESSUS toute la géométrie
      (`depth: 1e6`, quelques lignes plus haut) : la prise derrière le
      rangement se voit de toute façon. On effaçait donc le meuble pour
      découvrir ce qui était déjà visible.
    */

    items.sort((p, q) => p.depth - q.depth);
    /*
      LE DESSIN SE SÉPARE EN DEUX : la géométrie, recollée en tracés (voir
      `grouperTraces`), et le reste — repères, semis, étiquettes —, qui ne
      se fusionne pas et garde ses propres nœuds.

      Les deux listes suivent l'ordre de peinture : les tracés d'abord, ce
      qui est posé PAR-DESSUS ensuite. C'est déjà ce que faisait le tri —
      un repère d'appareil se classe à `1e6`, tout au-devant.
    */
    /*
      LA LUMIÈRE SE POSE SOUS LE PLAFONNIER, pas dessus : c'est de là qu'elle
      tombe. On la projette au ras du plafond de sa pièce, comme la pastille
      que `buildScene` y dessine.
    */
    const versLOeil = { x: st * sp, y: cp, z: ct * sp };
    // De la cible à l'œil, glissement du doigt compris (voir `cameraOrbite`) ; sans recul, l'œil est au loin.
    const loin = recul > 0 ? recul + avance : 1e4;
    const [gx, gy] = [view.ox / scale, view.oy / scale];
    const masques = pov
      ? []
      : masquesPour(pansQuiCachent, {
          project,
          oeil: {
            x: center.x + versLOeil.x * loin - ct * gx - st * cp * gy,
            y: center.y + versLOeil.y * loin + sp * gy,
            z: center.z + versLOeil.z * loin + st * gx - ct * cp * gy,
          },
          vers: versLOeil,
          voile: !solidWalls,
          facadesOuvertes: cutaway === true,
        });
    for (const cl of showCeiling ? (ceiling ?? []) : []) {
      const mursDeLaPiece = walls.filter((w) => roomOf(w) === cl.roomId);
      const haut = (mursDeLaPiece.length > 0 ? mursDeLaPiece : walls).reduce(
        (m, w) => Math.max(m, w.height),
        0,
      );
      if (!(haut > 0.5)) continue;
      // À L'AMPOULE, pas au support : une DCL pend sous sa rosace.
      const eclairant = cl.kind === 'dcl' || cl.kind === 'spot' || cl.kind === 'applique' || cl.kind === 'led' ? cl.kind : null;
      // Le même luminaire que dans la scène, donc la même lumière (voir `eclatDe`).
      const eclat = eclairant ? eclatDe(luminaireDe(cl.luminaire, eclairant, contexteDuPoint(cl.roomId, haut, rooms, cl.at, objects))) : undefined;
      const source = haut - (eclat?.descente ?? 0.36);
      const q = project({ x: cl.at.x, y: source, z: cl.at.z });
      /*
        LE RUBAN S'ALLUME SUR TOUTE SA LONGUEUR — relevé du patron : « la LED
        s'allume bien si liée à un interrupteur ? ». Son halo unique se posait
        à son premier point, dans un coin de la pièce. Il en porte un petit à
        chaque jalon de son tracé.
      */
      if (cl.kind === 'led' && (cl.trace?.length ?? 0) >= 2) {
        // Là où la scène l'a posé : au plafond, ou sous les meubles hauts.
        const source = scene.appareils?.find((a) => a.id === `cl-${cl.id}`)?.y ?? haut;
        const r = Math.max(HALO_MIN, Math.min(HALO_PART * radius3d * scale, HALO_LAMPE * scale)) * 0.55;
        const trait = cl.trace!.map((t, k) => { const e = project({ x: t.x, y: source, z: t.z }); return `${k ? 'L' : 'M'}${e.sx.toFixed(1)} ${e.sy.toFixed(1)}`; }).join(' ') + (cl.ferme ? ' Z' : '');
        jalonsDuRuban(cl.trace!, cl.ferme).forEach((j, k) => {
          const qj = project({ x: j.x, y: source, z: j.z });
          posLampes.push({ id: cl.id, cle: `${cl.id}-${k}`, cx: qj.sx, cy: qj.sy, r, genre: 'lumiere', eclat, ruban: { trait: k ? '' : trait, large: r * 0.14 } });
        });
        continue;
      }
      // Le rayon se calcule ICI, avec l'échelle du dessin : le rendu n'a plus
      // qu'à le poser, et il ne peut plus le deviner de travers.
      posLampes.push({
        id: cl.id,
        cx: q.sx,
        cy: q.sy,
        r: Math.max(
          HALO_MIN,
          Math.min(HALO_PART * radius3d * scale, HALO_LAMPE * scale),
        ) * (eclat?.part ?? 1),
        genre: 'lumiere',
        eclat,
        /*
          CE QU'ELLE ÉCLAIRE, à l'essai : une flaque dorée au sol, ou sur la table
          juste dessous. Sans elle, on voyait des ampoules et pas de lumière.
        */
        flaque: lumiereAuSol && eclat
          ? (() => {
              const bas = contexteDuPoint(cl.roomId, haut, rooms, cl.at, objects).surMeuble ? 0.76 : 0.02;
              const r = Math.max(0.55, Math.min(1.5, (source - bas) * Math.tan(eclat.demi ?? 0.62)));
              return { ...flaqueALEcran(project, { x: cl.at.x, y: bas, z: cl.at.z }, r), roomId: cl.roomId };
            })()
          : undefined,
        /*
          TOUT LE LOGEMENT À L'ÉCRAN, PAS DE FAISCEAU : dessiné par-dessus la
          maquette, il traversait les murs et débordait dehors. La flaque au
          sol, elle, s'arrête aux murs, et suffit.
        */
        faisceau: eclat?.demi && !(lampesSeules && !focusRoomId) ? horsDesMurs(traceDuFaisceau(project, { x: cl.at.x, y: source, z: cl.at.z }, eclat.demi, Math.min(1.2, source * 0.6)), { x: cl.at.x, y: source, z: cl.at.z }, masques) || undefined : undefined,
      });
    }
    /*
      LES VOLUMES DE SALLE D'EAU — dessinés au sol, comme un gabarit tracé à la
      craie avant de percer.

      DEUX NAPPES ET PAS TROIS : le volume 0 est l'intérieur de la baignoire
      elle-même, déjà dessinée par le meuble ; le redoubler d'une nappe
      n'apprendrait rien. On montre le 1 — au droit de la zone humide — et le 2
      — soixante centimètres autour —, qui sont ceux où l'on hésite.

      AU SOL, ET NON À HAUTEUR DE POSE. Un volume monte à 2,25 m, mais une
      nappe verticale masquerait le mur qu'on regarde. Le sol suffit à situer :
      c'est l'aplomb qui compte pour savoir si une boîte tombe dedans.
    */
    const volumes: { id: string; niveau: 1 | 2; pts: { sx: number; sy: number }[] }[] = [];
    const interdits: { id: string; cx: number; cy: number }[] = [];
    if (showVolumes) {
      const contours = scene.rooms.map((r) => ({ id: r.roomId, outline: r.surface?.pts }));
      const zones = keptObjects.flatMap((o) => {
        const piece = contours.find((r) => r.outline && meublesDeLaPiece([o], r, contours).length > 0)?.outline;
        return wetZones([o], solDesMurs(keptWalls)).map((z) => ({ z, piece }));
      });
      for (const [i, { z, piece }] of zones.entries()) {
        // Le volume 1, et son débord — celui-là même que juge le contrôle.
        for (const niveau of [2, 1] as const) {
          const pts = contourDuVolume(z, niveau, piece).map((q) => {
            const pr = project({ x: q.x, y: 0.01, z: q.z });
            return { sx: pr.sx, sy: pr.sy };
          });
          volumes.push({ id: `${i}`, niveau, pts });
        }
      }
      /*
        ET L'APPAREIL QUI TOMBE DEDANS SE SIGNALE SUR PLACE. On ne demande pas
        à l'électricien d'aller lire une feuille pour savoir que la prise qu'il
        regarde est interdite.
      */
      if (zones.length > 0) {
        const quadsV = wallQuads(keptWalls);
        const murV = new Map(keptWalls.map((w) => [w.id, w]));
        for (const f of fixtures) {
          const w = murV.get(f.wallId);
          if (!w) continue;
          const face = wallFace(w, quadsV.get(w.id), f.side);
          if (face.nx * st * sp + face.nz * ct * sp <= 0) continue;
          const pf = facePoint(face, faceX(face, f.along), 0.02);
          // La norme ne dit pas la même chose de tout : un socle est interdit
          // en volume 2, un luminaire y est admis. C'est `volumeVerdict` qui
          // tranche — une seule source pour la règle, ici comme au contrôle.
          if (enVolume?.get(f.id)?.allowed !== false) continue;
          const q = project({ x: pf.x, y: f.height, z: pf.z });
          interdits.push({ id: f.id, cx: q.sx, cy: q.sy });
        }
      }
    }
    const geometrie = items.filter((it) => it.kind === 'poly');
    const groupes = grouperTraces(geometrie as never);
    const autres = items.filter((it) => it.kind !== 'poly');
    /*
      ET LE MÊME DESSIN, MIS À PLAT POUR LE CANEVAS NATIF.

      Les deux chemins partent des MÊMES faces, dans le même ordre : le
      canevas quand le natif est là, les balises sinon (Android, banc
      d'essai). Deux transcriptions d'une seule vérité — jamais deux
      calculs.
    */
    const canevas = mettreAPlat(geometrie as never);
    return {
      groupes,
      autres,
      canevas,
      ciblesInter,
      posAppareils,
      posLampes,
      // Vue couchée, les meubles debout passent devant le sol, et la flaque sur eux : elle s'adoucit.
      flaques: cutaway ? 1 : 1 - 0.5 * ouvertureDuVoile(1, cp, false),
      // Le sol des pièces, tel qu'on le voit : une flaque n'en sort pas, et ne passe pas à travers un mur.
      sols: lumiereAuSol
        ? scene.rooms
            .filter((r) => r.surface && posLampes.some((l) => l.flaque?.roomId === r.roomId))
            .map((r) => ({ roomId: r.roomId, ...solVisible(r.surface!.pts.map((p) => ({ x: p.x, y: 0, z: p.z })), masques, project) }))
            .filter((r) => r.d && r.force > 0.01)
        : [],
      volumes,
      interdits,
      // Le rayon de la bague se calcule ICI, avec l'échelle du dessin, comme
      // celui du halo : le rendu ne fait que le poser.
      rBague: Math.max(BAGUE_MIN, BAGUE_DEPART * scale),
    };
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [
    leve,
    scene,
    faces,
    fixtures,
    elecCotes,
    keptWalls,
    keptOpenings,
    roomNames,
    layout,
    view,
    center,
    radius3d,
    rayonCadre,
    showMeasures,
    showElecTags,
    enVolume,
    keptObjects,
    showSurfaces,
    solidWalls,
    walls,
    masquesScene,
    pansQuiCachent,
    cutaway,
    interacting,
    // Le rendu allege pilote aussi la fraicheur du classement : sans lui
    // dans cette liste, une presentation qui demarre garderait l'ordre
    // calcule avant elle.
    light,
    pov,
    // Le pouce qui se lève doit rendre l'ordre exact à l'image arrêtée.
    enMarche,
    focusWallId,
    showVolumes,
    departDe,
    natif,
    tableauTouchable,
    lumiereAuSol,
    lampesSeules,
    focusRoomId,
    decor,
  ]);

  /**
   * TAPER SUR UN INTERRUPTEUR ALLUME CE QU'IL COMMANDE.
   *
   * Relevé du patron : « enlève le clic sur un mur qui donne la caméra face à
   * ce mur ; ajoute un système qui fait qu'un clic sur un interrupteur qui est
   * lié à une lumière allume celle-ci ».
   *
   * CE QUE LE TAP FAISAIT, ET POURQUOI ÇA GÊNAIT. Il cadrait la caméra face au
   * mur touché — bonne idée pour lire une élévation, mauvaise pour tout le
   * reste : la maquette bougeait dès qu'on la touchait sans vouloir la tourner,
   * et il ne restait AUCUN appui disponible pour agir sur ce qu'on voit. Un
   * geste qui recadre bloque tous les autres.
   *
   * LA CIBLE EST PLUS LARGE QUE LE SYMBOLE, et c'est le relevé qui le demande :
   * « élargis un tout petit peu la zone autour de l'interrupteur ». Un mécanisme
   * fait sept centimètres sur un mur de cinq mètres — quelques pixels à
   * l'écran — et l'on vise avec un doigt. C'est la règle du plan 2D : la cible
   * est plus tolérante que le dessin, et elle ne se confond jamais avec lui.
   *
   * ET TOUT LE RESTE MONTRE SON DÉPART. Une commande a déjà son travail ; une
   * prise, une sortie de câble, une prise de communication n'avaient rien à
   * répondre. Elles répondent à la question qu'on pose vraiment devant un
   * logement qu'on n'a pas câblé soi-même — « celle-là, elle est sur quoi ? » —
   * en entourant leurs sœurs du même circuit, et le tableau avec elles.
   *
   * UN APPAREIL NE FAIT JAMAIS LES DEUX. Faire allumer ET entourer une
   * commande poserait des bagues à demeure dès qu'une lampe est allumée, et
   * l'on ne désignerait plus rien. Le partage se lit sans notice : ce qui
   * commande allume, ce qui consomme montre d'où il vient.
   */
  const vueDuMoment: VueDeLaMaquette = {
    cle: cleMaquette,
    orbite,
    layout,
    scene,
    posee: estPrete && !enVol && !volAFaire,
    decaler: (dx) => update({ ...viewRef.current, ox: viewRef.current.ox + dx }),
    rendre: rendreLaVue,
  };
  const basculerRef = useRef<((tx: number, ty: number) => void) | null>(null);
  basculerRef.current = (tx, ty) => {
    if (onAppui?.(tx, ty, vueDuMoment)) return;
    const cibles = renduRef.current?.ciblesInter ?? [];
    let touchee: (typeof cibles)[number] | null = null;
    let plusProche = Infinity;
    for (const c of cibles) {
      const d = Math.hypot(tx - c.cx, ty - c.cy);
      // La plus proche DANS la cible : deux interrupteurs voisins sur une
      // même plaque ne doivent pas se disputer l'appui.
      if (d <= RAYON_CIBLE && d < plusProche) {
        plusProche = d;
        touchee = c;
      }
    }
    if (!touchee) return;
    const cible = touchee;
    haptic('leger');
    if (cible.tableau) {
      onTapTableauRef.current?.();
      return;
    }
    if (cible.groupes.length === 0) {
      // Ce qui ne commande rien montre son départ.
      const depart = cible.departs[0];
      if (!depart) return;
      setDepartMontre((avant) =>
        avant && avant.ancre === cible.id ? null : { circuit: depart, ancre: cible.id },
      );
      return;
    }
    /*
      UN INTERRUPTEUR BASCULE TOUT SON GROUPE ENSEMBLE — on ne laisse pas un
      va-et-vient dans un état que la vraie installation ne peut pas prendre.
      Deux groupes sous la même plaque passent l'un après l'autre (`allumage`).
    */
    setAllumees((avant) => apresUnAppui(cible.groupes, avant));
  };

  // La référence suit le rendu : le geste lit toujours l'état affiché.
  renduRef.current = rendered ? { ciblesInter: rendered.ciblesInter } : null;

  /**
   * LE DÉPART MONTRÉ, MIS EN FORME — repère, teinte, libellé.
   *
   * Le repère et la teinte se déduisent de son NUMÉRO au tableau, exactement
   * comme le plan, le PDF et le schéma unifilaire les déduisent : `C3` est le
   * troisième départ, et sa couleur est la troisième de la roue. Une teinte
   * choisie ici dirait « C2 » en vert sur le dossier et en bleu sur le modèle.
   *
   * LE DÉPART S'ANNONCE, SINON LA COULEUR NE DIT RIEN. Trois prises entourées
   * de violet, c'est joli et muet : ce qu'on veut savoir, c'est quel
   * disjoncteur couper et sous quelle section. Le libellé porte donc le
   * repère, le nom du départ et sa protection — le calibre d'abord, c'est lui
   * qu'on cherche.
   */
  const departVu = (() => {
    if (!departMontre) return null;
    const rang = (circuits ?? []).findIndex((x) => x.id === departMontre.circuit);
    if (rang < 0) return null;
    const circuit = (circuits ?? [])[rang];
    const repere = circuitMarks(circuits ?? []).get(circuit.id)!;
    // La virgule décimale du métier : « 2,5 mm² », jamais « 2.5 ».
    const section =
      circuit.section === null ? null : String(circuit.section).replace('.', ',');
    const protection =
      circuit.breaker === null
        ? 'sans disjoncteur'
        : `${circuit.breaker} A${section ? ` · ${section} mm²` : ''}`;
    return {
      id: circuit.id,
      /** Les points de PLAFOND du départ : eux aussi portent la bague. */
      plafond: new Set(circuit.ceilingIds ?? []),
      teinte: markColor(repere),
      /*
        DEUX LIGNES, ET C'EST UNE MESURE, PAS UN GOÛT.

        Sur une seule ligne, « C2 · Prises 1 — 20 A · 2,5 mm² » réserve 228
        pixels. Vu à l'œil sur le rendu réel dézoomé à 0,35, le logement entier
        tenait dans 145 : l'étiquette recouvrait le plan qu'elle commente. Le
        halo l'avait déjà fait à sa façon, et la leçon est la même — ce qui
        s'écrit en pixels ne rétrécit pas avec le dessin, il faut donc qu'il
        soit COURT.

        Coupée en deux — l'identité au-dessus, les caractéristiques en
        dessous —, elle tombe à 116 pixels. C'est la forme du cartouche de
        pièce, dix lignes plus bas dans ce même fichier : même estimation de
        largeur, même hauteur, même partage. Deux cartouches sur une maquette
        ne s'inventent pas chacun leur mise en page.
      */
      titre: `${repere} · ${circuit.label}`,
      protection,
    };
  })();

  return (
    <View
      style={styles.container}
      onLayout={(e) =>
        setLayout({
          w: e.nativeEvent.layout.width,
          h: e.nativeEvent.layout.height,
        })
      }
      {...pan.panHandlers}>
      {/* pointerEvents="none" : le SVG ne doit pas voler les gestes. */}
      {rendered && (
        <View pointerEvents="none">
          {/*
            LE CANEVAS PORTE LA GÉOMÉTRIE, le SVG ce qui se pose dessus.

            Les repères d'appareillage, les semis de sol et les étiquettes
            restent des balises : ils sont peu nombreux, ils portent du
            TEXTE, et rien ne gagnerait à les décrire en nombres. La
            géométrie, elle — trois cents formes recalculées à chaque image
            —, passe au canevas natif : une seule vue, un seul dessin.
          */}
          {enPreparation ? null : natif && maquette && RoomScanVisite ? (
            <RoomScanVisite
              testID="maquette-native"
              style={{ width: layout.w, height: layout.h }}
              maillage={maquette.maillage}
              orientes={maquette.orientes}
              ecorche={maquette.ecorche}
              legers={maquette.legers}
              aretes={maquette.aretes}
              sols={maquette.sols}
              textures={maquette.textures}
              texturees={maquette.texturees}
              meubles={meublesNatifs ?? undefined}
              {...(typeof saitTenir === 'function' && saitTenir() ? { hors: hors as string[] } : null)}
              voile={!solidWalls}
              facadesOuvertes={cutaway === true}
              orbite={orbiteDeLaVue}
              levee={leveeDeLaVue.k}
              solY={leveeDeLaVue.solY}
              cle={cleMaquette}
              fond={lampes ? FOND_DU_SOIR : c.surface}
              foyers={lampes}
              emprises={emprises}
              baies={baies}
              soir={!!lampes}
              /* Étalé : un module natif d'avant ne déclare pas l'annonce. */
              {...({ onPremiereImage: surPremiereImage } as object)}
            />
          ) : (
            !!RoomScanCanvas && (
              <RoomScanCanvas
                style={{ width: layout.w, height: layout.h }}
                formes={rendered.canevas.formes}
                styles={rendered.canevas.styles}
              />
            )
          )}
          {/* Pendant le passage, cotes et noms s'effacent : ils ne suivent pas ce qui se déplie. */}
          {cadre || enVol || volAFaire ? null : <Animated.View
            style={[
              RoomScanCanvas || natif ? StyleSheet.absoluteFill : undefined,
              voileDesNoms ? { opacity: voileDesNoms } : undefined,
            ]}>
          <Svg width={layout.w} height={layout.h}>
            {/*
              LES FACES VOISINES DE MÊME PEAU EN UN SEUL TRACÉ.

              Chaque face était une vue native, réconciliée et repeinte à
              chaque image : cinq cent cinquante d'entre elles sur un
              logement meublé, et c'est le mur — relevé du patron, MagicScan
              à l'appui. Le calcul, lui, ne coûte que trois dixièmes de
              milliseconde : il n'a jamais été en cause.

              `grouperTraces` recolle les faces QUE le tri a laissées côte à
              côte, sans en réordonner aucune : le dessin est le même, au
              pixel près, pour moitié moins de vues.
            */}
            {!RoomScanCanvas &&
              rendered.groupes.map((g, i) =>
              g.trait ? (
                <Path
                  key={`t${i}`}
                  d={g.d}
                  fill="none"
                  stroke={g.stroke}
                  strokeWidth={g.dashed ? 1.8 : 1}
                  strokeDasharray={g.dashed ? '6 4' : '0'}
                  strokeLinecap="round"
                  opacity={g.voile}
                />
              ) : (
                <Path
                  key={`p${i}`}
                  d={g.d}
                  fill={g.fill}
                  stroke={g.stroke}
                  strokeWidth={g.dashed ? 1.8 : 1}
                  strokeDasharray={g.dashed ? '6 4' : '0'}
                  strokeLinejoin="round"
                  // L'aplat s'efface, l'arête reste : un mur estompé doit
                  // continuer à dire où il passe.
                  fillOpacity={g.voile}
                  strokeOpacity={0.25 + 0.75 * g.voile}
                />
                ),
              )}
            {/*
              LE GABARIT DES VOLUMES, AU RAS DU SOL.

              Il se dessine AVANT tout le reste : c'est un fond de repérage, il
              passe sous les appareils qu'il sert à juger. Le volume 2 d'abord,
              le volume 1 par-dessus — du plus large au plus serré, sinon le
              grand recouvrirait le petit.

              LES TEINTES SONT CELLES DU CONTRÔLE : l'ambre pour « regarde »,
              le rouge pour « interdit ». Elles ne veulent rien dire d'autre
              ailleurs dans l'application.
            */}
            {rendered.volumes.map((v) => (
              <Polygon
                key={`volume-${v.niveau}-${v.id}`}
                testID={`volume-${v.niveau}-${v.id}`}
                points={v.pts.map((q) => `${q.sx},${q.sy}`).join(' ')}
                fill={v.niveau === 1 ? c.danger : c.amber}
                opacity={v.niveau === 1 ? 0.22 : 0.13}
                stroke={v.niveau === 1 ? c.danger : c.amber}
                strokeWidth={1}
                strokeOpacity={0.5}
              />
            ))}
            {/*
              ET L'APPAREIL INTERDIT ROUGIT SUR PLACE — une bague, pas un
              disque : elle cercle le repère sans le cacher, et c'est le repère
              qu'on est venu regarder.
            */}
            {rendered.interdits.map((f) => (
              <Circle
                key={`interdit-${f.id}`}
                testID={`interdit-${f.id}`}
                cx={f.cx}
                cy={f.cy}
                r={13}
                fill="none"
                stroke={c.danger}
                strokeWidth={2.5}
              />
            ))}
            {/*
              LES LUMIÈRES ALLUMÉES, PAR-DESSUS LA MAQUETTE.

              Relevé du patron : « on doit voir les lumières scintiller et plus
              brillantes ». Le halo se pose EN SVG, et non dans la scène : la
              scène est mise en cache par pièce, et la repeindre à chaque appui
              coûterait tout ce qu'on a gagné à passer au canevas natif. Un
              cercle par lampe allumée, c'est tout.

              TROIS CERCLES CONCENTRIQUES plutôt qu'un dégradé : le plus large
              et le plus pâle donne la portée, le plus serré donne la source.
              C'est ce qui fait qu'on lit une lumière et non une pastille de
              couleur.
            */}
            {/*
              LES PRISES ALIMENTÉES — l'onde bleue, avant les halos.

              Elles passent EN PREMIER pour une raison de dessin : une prise
              commandée est souvent sous une applique qu'elle partage, et
              c'est la lumière qui doit couvrir l'électricité, jamais
              l'inverse. On voit ce qui éclaire ; on devine ce qui alimente.
            */}
            {rendered.posLampes
              .filter((l) => l.genre === 'alimente' && allumees.has(l.id))
              .flatMap((l) =>
                [0, 1, 2].map((k) => (
                  <AnimatedCircle
                    key={`pulse-${l.id}-${k}`}
                    testID={`pulse-${l.id}`}
                    cx={l.cx}
                    cy={l.cy}
                    r={l.r * (0.34 + k * 0.28)}
                    fill="none"
                    stroke={c.blue}
                    strokeWidth={1.6}
                    opacity={eclat(k)}
                  />
                )),
              )}
            {/* Et le socle lui-même, bleu plein : sans lui, l'onde partirait
                de nulle part. */}
            {rendered.posLampes
              .filter((l) => l.genre === 'alimente' && allumees.has(l.id))
              .map((l) => (
                <Circle
                  key={`vif-${l.id}`}
                  cx={l.cx}
                  cy={l.cy}
                  r={Math.max(1.6, l.r * 0.16)}
                  fill={c.blue}
                  opacity={0.9}
                />
              ))}
            {/* LES FLAQUES, SOUS LES HALOS : un dégradé qui meurt au bord, tenu dans le sol de la pièce. */}
            {!lampes && rendered.sols.map((p) => (
              <G key={`sol-${p.roomId}`}>
                <Defs>
                  <ClipPath id={`sol-${p.roomId}`}><Path d={p.d} /></ClipPath>
                  <RadialGradient id={`flaque-${p.roomId}`} cx="50%" cy="50%" r="50%">
                    <Stop offset="0" stopColor="#FFE2A6" stopOpacity="0.62" />
                    <Stop offset="0.55" stopColor="#FFCF7E" stopOpacity="0.28" />
                    <Stop offset="1" stopColor="#FFC05C" stopOpacity="0" />
                  </RadialGradient>
                </Defs>
                <G clipPath={`url(#sol-${p.roomId})`}>
                  {rendered.posLampes.filter((l) => l.flaque?.roomId === p.roomId && allumees.has(l.id)).map((l) => (
                    <Ellipse key={l.id} testID={`flaque-${l.id}`} cx={l.flaque!.cx} cy={l.flaque!.cy} rx={l.flaque!.rx} ry={l.flaque!.ry} fill={`url(#flaque-${p.roomId})`} opacity={(l.eclat?.force ?? 1) * p.force * rendered.flaques} />
                  ))}
                </G>
              </G>
            ))}
            {(lampes ? [] : rendered.posLampes)
              .filter((l) => l.genre === 'lumiere' && allumees.has(l.id))
              .map((l) => (
                <React.Fragment key={`lum-${l.cle ?? l.id}`}>
                  {/* LE FAISCEAU D'UN SPOT, d'un dôme : un cône pâle, de la lampe vers le sol. */}
                  {l.faisceau && (
                    <Path testID={`faisceau-${l.id}`} d={l.faisceau} fill={l.eclat?.lueur} opacity={0.16 * (l.eclat?.force ?? 1)} />
                  )}
                  {/*
                    TROIS CERCLES TIRÉS D'UN SEUL RAYON — la portée, la nappe,
                    la source. Trois nombres indépendants finiraient par se
                    contredire au premier changement d'échelle : ce sont des
                    FRACTIONS du même halo.
                  */}
                  <AnimatedCircle
                    testID={`halo-${l.id}`}
                    cx={l.cx}
                    cy={l.cy}
                    r={l.r}
                    /* Une lueur chaude, pas un voile pâle : posée PAR-DESSUS
                       la maquette, elle blanchissait les meubles dessous. */
                    fill={l.eclat?.lueur ?? '#FFC96B'}
                    fillOpacity={l.eclat?.force ?? 1}
                    opacity={scintille}
                  />
                  {l.ruban?.trait ? <Path testID={`ruban-${l.id}`} d={l.ruban.trait} fill="none" stroke={l.eclat?.coeur ?? '#FFF3CE'} strokeWidth={Math.max(2, l.ruban.large)} strokeLinejoin="round" /> : null}
                  {/* Un cœur à chaque jalon du ruban se lisait comme une rangée de spots. */}
                  {l.ruban ? null : <AnimatedCircle
                    cx={l.cx}
                    cy={l.cy}
                    r={l.r * 0.48}
                    fill={l.eclat?.coeur ?? '#FFF3CE'}
                    fillOpacity={l.eclat?.force ?? 1}
                    opacity={halo2}
                  />}
                  {/*
                    LE PLANCHER DE LA SOURCE SUIT AUSSI. À un point et demi
                    près, il valait trois : sur un halo divisé par deux, le
                    cœur devenait plus large que la nappe qui l'entoure —
                    trois contre trois virgule zéro cinq, à zoom 0,2. Trois
                    cercles qui se croisent ne se lisent plus comme une
                    lumière.
                  */}
                  {l.ruban ? null : <Circle
                    cx={l.cx}
                    cy={l.cy}
                    r={Math.max(1.5, l.r * 0.17)}
                    fill="#FFFDF4"
                    opacity={0.95}
                  />}
                </React.Fragment>
              ))}
            {/*
              LE DÉPART QU'ON MONTRE : ses appareils, et le tableau.

              UNE BAGUE, PAS UN DISQUE — la même règle que l'appareil interdit :
              elle cercle le repère sans le cacher, et c'est le repère qu'on est
              venu regarder. Le tableau la porte à chaque fois : savoir que deux
              prises sont sœurs sans savoir d'où elles viennent ne dit pas où
              couper, et couper est la raison pour laquelle on pose la question.

              ELLES SE POSENT AVANT LES CIBLES et après les halos : ce qu'on
              touche prime sur ce qui est à côté.
            */}
            {departVu && (
              <>
                {rendered.posAppareils
                  .filter((a) => a.tableau || a.departs.includes(departVu.id))
                  .map((a) => (
                    <Circle
                      key={`bague-${a.id}`}
                      testID={`bague-${a.id}`}
                      cx={a.cx}
                      cy={a.cy}
                      r={rendered.rBague}
                      fill="none"
                      stroke={departVu.teinte}
                      strokeWidth={2.5}
                    />
                  ))}
                {/* Un circuit d'éclairage porte des appliques au mur ET des
                    points au plafond : montrer la moitié d'un départ vaudrait
                    mieux ne rien montrer. */}
                {rendered.posLampes
                  .filter((l) => departVu.plafond.has(l.id))
                  .map((l) => (
                    <Circle
                      key={`bague-${l.cle ?? l.id}`}
                      testID={`bague-${l.id}`}
                      cx={l.cx}
                      cy={l.cy}
                      r={rendered.rBague}
                      fill="none"
                      stroke={departVu.teinte}
                      strokeWidth={2.5}
                    />
                  ))}
                {(() => {
                  /*
                    L'ÉTIQUETTE SE POSE PRÈS DU DOIGT — sur l'appareil qu'on
                    vient de toucher. Ancrée au tableau, elle aurait obligé à
                    chercher des yeux à l'autre bout du logement ce qu'on vient
                    de demander ; ancrée en haut de l'écran, elle aurait dépendu
                    de ce que le parent met par-dessus la vue.

                    L'ANCRE PEUT AVOIR TOURNÉ HORS DU CHAMP : on retombe alors
                    sur le premier appareil visible du départ, et s'il n'y en a
                    aucun, l'étiquette se tait — le départ reste montré, il n'y
                    a simplement plus rien à désigner de ce côté-ci.
                  */
                  const ancre =
                    rendered.posAppareils.find(
                      (a) => a.id === departMontre?.ancre,
                    ) ??
                    rendered.posAppareils.find((a) =>
                      a.departs.includes(departVu.id),
                    );
                  if (!ancre) return null;
                  // La même estimation de largeur que le cartouche de pièce,
                  // quelques lignes plus bas : deux mesures divergentes
                  // finissent toujours par tronquer un libellé.
                  const wpx = Math.max(
                    46,
                    Math.max(departVu.titre.length, departVu.protection.length) *
                      7 +
                      18,
                  );
                  const hpx = 38;
                  const x = clamp(ancre.cx, wpx / 2 + 6, layout.w - wpx / 2 - 6);
                  const y = Math.max(
                    hpx / 2 + 6,
                    ancre.cy - rendered.rBague - 24,
                  );
                  return (
                    <>
                      <Rect
                        x={x - wpx / 2}
                        y={y - hpx / 2}
                        width={wpx}
                        height={hpx}
                        rx={6}
                        fill={c.surface}
                        stroke={departVu.teinte}
                        strokeWidth={1.5}
                      />
                      <SvgText
                        testID="etiquette-depart"
                        x={x}
                        y={y - 3}
                        fontSize={11}
                        fontWeight="700"
                        fill={c.ink}
                        textAnchor="middle">
                        {departVu.titre}
                      </SvgText>
                      <SvgText
                        testID="etiquette-protection"
                        x={x}
                        y={y + 12}
                        fontSize={10}
                        fontWeight="700"
                        fill={c.inkSoft}
                        textAnchor="middle">
                        {departVu.protection}
                      </SvgText>
                    </>
                  );
                })()}
              </>
            )}
            {/*
              LA CIBLE D'UN INTERRUPTEUR — invisible, et plus large que lui.

              Elle est dessinée APRÈS les halos : ce qu'on touche prime sur ce
              qui est à côté, et c'est la règle de la maison. Elle ne porte
              aucune couleur : un halo de visée sur une maquette se lirait
              comme une lampe de plus.
            */}
            {rendered.ciblesInter.map((c) => (
              <Circle
                key={`cible-${c.id}`}
                testID={`cible-${c.id}`}
                cx={c.cx}
                cy={c.cy}
                r={RAYON_CIBLE}
                fill="#000000"
                opacity={0}
              />
            ))}
            {rendered.autres.map((item, i) =>
              item.kind === 'dot' ? (
                <Circle key={i} cx={item.x} cy={item.y} r={1.1} fill={item.color} />
              ) : item.kind === 'elec' ? (
                <G key={i}>
                  {/* DERRIÈRE UN MEUBLE : un point de sa couleur, cerné de
                      blanc, et rien d'autre. On ne cherche pas à lire
                      l'appareil — le meuble est devant — mais à savoir
                      qu'il y en a un, sans quoi on en compte un de moins en
                      faisant le tour du modèle. En zoomant, le meuble
                      s'efface et le repère revient en entier. */}
                  {item.derriere && (
                    <>
                      <Circle
                        cx={item.x}
                        cy={item.y}
                        r={5.2}
                        fill={c.surface}
                        opacity={0.92}
                      />
                      <Circle
                        cx={item.x}
                        cy={item.y}
                        r={3.4}
                        fill={item.color}
                        opacity={0.55}
                      />
                      <Circle
                        cx={item.x}
                        cy={item.y}
                        r={5.2}
                        stroke={item.color}
                        strokeWidth={1}
                        strokeDasharray="2.2 2"
                        fill="none"
                        opacity={0.75}
                      />
                    </>
                  )}
                  {/*
                    LE SIGLE, ÉCRIT — et non un point de couleur.

                    Vu de loin, l'appareil se réduisait à une pastille : on
                    savait qu'il y avait quelque chose, jamais quoi. Le sigle
                    tient dans la même place et dit la nature ; son liseré
                    clair le détache d'un mur sombre comme d'un meuble.
                  */}
                  {!item.derriere && item.pastille > 0.02 && (
                    <>
                      <SvgText
                        x={item.x}
                        y={item.y + 3.4}
                        fill="none"
                        stroke={c.surface}
                        strokeWidth={2.8}
                        fontSize={item.sigleTaille ?? 10}
                        fontWeight="800"
                        textAnchor="middle"
                        opacity={item.pastille}>
                        {item.sigle}
                      </SvgText>
                      <SvgText
                        x={item.x}
                        y={item.y + 3.4}
                        fill={item.color}
                        fontSize={item.sigleTaille ?? 10}
                        fontWeight="800"
                        textAnchor="middle"
                        opacity={item.pastille}>
                        {item.sigle}
                      </SvgText>
                    </>
                  )}
                  {item.haut && (
                    <>
                      {/* Cote du bord : filet pointillé jusqu'au retour de
                          mur, nombre posé dessus. */}
                      {/* Le filet est ENTIER dès qu'il paraît : c'est son
                          opacité qui monte, pas sa longueur. Un trait qui
                          s'allonge attire l'œil sur le mouvement ; ce qu'on
                          veut faire lire, c'est le nombre au bout. */}
                      <Line
                        x1={item.x}
                        y1={item.y}
                        x2={item.bx ?? item.x}
                        y2={item.by ?? item.y}
                        stroke={c.ink}
                        strokeWidth={1}
                        strokeDasharray="2 3"
                        opacity={0.5 * (item.fondu ?? 1)}
                      />
                      {(item.fondu ?? 1) > 0.02 && (
                        <SvgText
                          x={((item.bx ?? item.x) + item.x) / 2}
                          y={((item.by ?? item.y) + item.y) / 2 - 4}
                          fill={c.ink}
                          fontSize={9.5}
                          fontWeight="800"
                          opacity={item.fondu ?? 1}
                          textAnchor="middle">
                          {item.bord}
                        </SvgText>
                      )}
                      {/* Cote du sol : même filet, à l'aplomb. */}
                      <Line
                        x1={item.x}
                        y1={item.y}
                        x2={item.sx ?? item.x}
                        y2={item.sy ?? item.y}
                        stroke={c.ink}
                        strokeWidth={1}
                        strokeDasharray="2 3"
                        opacity={0.5 * (item.fondu ?? 1)}
                      />
                      {(item.fondu ?? 1) > 0.02 && (
                        <SvgText
                          x={((item.sx ?? item.x) + item.x) / 2 + 7}
                          y={((item.sy ?? item.y) + item.y) / 2 + 3}
                          fill={c.ink}
                          fontSize={9.5}
                          fontWeight="800"
                          opacity={item.fondu ?? 1}>
                          {item.haut}
                        </SvgText>
                      )}
                      {/* La désignation, AU CENTRE de l'appareil. Deux
                          passes : un liseré clair dessous, le texte
                          par-dessus — sans quoi « PC » disparaît sur un
                          mécanisme ambre. */}
                      {item.nom && (
                        <>
                          <SvgText
                            x={item.x}
                            y={item.y - 13}
                            fill="none"
                            stroke={c.surface}
                            strokeWidth={2.6}
                            strokeLinejoin="round"
                            fontSize={item.nomTaille ?? 9}
                            fontWeight="800"
                            textAnchor="middle">
                            {item.nom}
                          </SvgText>
                          <SvgText
                            x={item.x}
                            y={item.y - 13}
                            fill={c.ink}
                            fontSize={item.nomTaille ?? 9}
                            fontWeight="800"
                            textAnchor="middle">
                            {item.nom}
                          </SvgText>
                        </>
                      )}
                    </>
                  )}
                </G>
              ) : item.kind === 'cote' ? (
                <G key={i}>
                  {item.traits.map((t, j) => (
                    <Line
                      key={j}
                      x1={t.x1}
                      y1={t.y1}
                      x2={t.x2}
                      y2={t.y2}
                      stroke={c.inkSoft}
                      strokeWidth={t.w}
                      strokeLinecap="round"
                    />
                  ))}
                  <SvgText
                    x={item.x}
                    y={item.y}
                    fontSize={10.5}
                    fontWeight="600"
                    fill={c.ink}
                    textAnchor="middle"
                    transform={`rotate(${item.angle}, ${item.x}, ${item.y})`}>
                    {item.text}
                  </SvgText>
                </G>
              ) : item.kind === 'area' ? (
                (() => {
                  // Cartouche identique à celui du plan 2D : cadre, nom
                  // au-dessus, surface en dessous.
                  const { w: wpx, h: entiere } = tailleDeLEtiquette(item.name, item.area);
                  const hpx = item.court ? HAUTEUR_DU_NOM : entiere;
                  return (
                    <React.Fragment key={i}>
                      <Rect
                        x={item.x - wpx / 2}
                        y={item.y - hpx / 2}
                        width={wpx}
                        height={hpx}
                        rx={6}
                        fill={c.surface}
                        stroke={c.lineStrong}
                        strokeWidth={1}
                      />
                      {item.name !== '' && (
                        <SvgText
                          x={item.x}
                          y={item.y + (item.court ? 4 : -3)}
                          fontSize={11}
                          fontWeight="700"
                          fill={c.ink}
                          textAnchor="middle">
                          {item.name}
                        </SvgText>
                      )}
                      {!item.court && (
                        <SvgText
                          x={item.x}
                          y={item.y + (item.name !== '' ? 12 : 4)}
                          fontSize={item.name !== '' ? 10 : 11}
                          fontWeight="700"
                          fill={c.inkSoft}
                          textAnchor="middle">
                          {item.area}
                        </SvgText>
                      )}
                    </React.Fragment>
                  );
                })()
              ) : (
                <G key={i} opacity={item.opacity}>
                  <SvgText
                    x={item.x}
                    y={item.y}
                    fontSize={10}
                    fontWeight="700"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={3}
                    textAnchor="middle"
                    transform={`rotate(${item.angle}, ${item.x}, ${item.y})`}>
                    {item.text}
                  </SvgText>
                  <SvgText
                    x={item.x}
                    y={item.y}
                    fontSize={10}
                    fontWeight="700"
                    fill="#0B0D12"
                    textAnchor="middle"
                    transform={`rotate(${item.angle}, ${item.x}, ${item.y})`}>
                    {item.text}
                  </SvgText>
                </G>
              ),
            )}
            {/*
              LES POINTS CARDINAUX, ici aussi.

              Le plan les portait, pas la 3D — et c'est pourtant là qu'on
              tourne autour du logement jusqu'à ne plus savoir quel mur on
              regarde. L'angle se calcule autrement : la caméra tourne et
              s'incline, donc une direction du monde s'aplatit à l'écran.
              Le dessin, lui, est le même que sur le plan.
            */}
            {showNorth && north !== null && (
              <CardinalRing
                w={layout.w}
                h={layout.h}
                angleOf={(bearing) => {
                  // La direction du monde pour ce cap, dans le repère du
                  // scan : le nord y est à −`north` degrés de l'axe −Z.
                  const b = ((bearing - north) * Math.PI) / 180;
                  const dx = Math.sin(b);
                  const dz = -Math.cos(b);
                  const ct = Math.cos(rad(view.theta));
                  const st = Math.sin(rad(view.theta));
                  const cp = Math.cos(rad(view.tilt));
                  return Math.atan2((dx * st + dz * ct) * cp, dx * ct - dz * st);
                }}
              />
            )}
          </Svg>
          </Animated.View>}
          {attenteNative && (
            <View
              testID="maquette-attente"
              accessible
              accessibilityLabel={tropLong ? PLUS_LONG_QUE_PREVU : 'Préparation de la vue 3D'}
              style={[StyleSheet.absoluteFill, styles.attente]}>
              {silhouette && (
                <Svg width={layout.w} height={layout.h}>
                  <Path
                    d={silhouette}
                    fill={c.surfaceSunken}
                    stroke={c.line}
                    strokeWidth={1}
                    strokeLinejoin="round"
                  />
                </Svg>
              )}
              {tropLong && <Text style={styles.attenteLongue}>{PLUS_LONG_QUE_PREVU}</Text>}
            </View>
          )}
        </View>
      )}
      {surCouche && layout.w > 0 && surCouche(vueDuMoment)}
    </View>
  );
}

const getStyles = themedStyles((c: Palette) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: c.surface,
    borderRadius: 20,
    overflow: 'hidden',
  },
  // Le fond de la carte, pour couvrir l'image par défaut de SceneKit.
  attente: { backgroundColor: c.surface },
  attenteLongue: {
    position: 'absolute',
    top: '70%',
    alignSelf: 'center',
    maxWidth: 280,
    textAlign: 'center',
    color: c.ink,
    fontSize: 15,
    fontWeight: '600',
  },
}));
