/**
 * Construction de la scène 3D — partagée par la vue de l'app et par le PDF.
 *
 * Les deux rendus doivent montrer EXACTEMENT le même volume : mêmes onglets
 * de murs, mêmes bandes, mêmes couleurs relevées. Tout est donc calculé ici,
 * chaque rendu ne s'occupant plus que de projeter et de peindre.
 */
import { precision } from './precisions';
import { facadesEpaisses, maconnerieSeule, partsDedans } from './poche';
import { boutsDuGardeCorps } from './natureMurs';
import { groupesDesVolets, piecesDuVolet, posesDesVolets, TEINTE_DU_VOLET } from './volets';
import { balconsOuverts, groupesDesGardeCorps, hauteurDuGardeCorps, NEZ_DE_DALLE, piecesDuGardeCorps, TEINTE_GARDE_CORPS } from './gardecorps';
import { estUnCaisson } from './caisson';
import type { PieceHabillee } from './habillage';
import { facesDesPlinthes } from './plinthes';
import { credencePour, facesDesRevetements, surLeRevetement, teinteDuSolVu, type MeubleRevetu } from './revetements';
import { pasDePorte, type SolDePiece } from './seuils';
import type { GroupeLocal, PoseDeMeuble } from './modeles3d';
import { posesDUnLot, postesDuLot, type PoseDAppareil } from './appareils3d';
import type { FloorData, ObjectData, SurfaceTexture } from 'react-native-room-scan';
import {
  clampFootprint,
  estTraversante,
  pointOnSeg,
  pivotsDesBattants,
  roomOf,
  hauteurDeLaPiece,
  roomParts,
  toFootprint,
  wallQuads,
  demiFacesDe,
  epaisseurDe,
  wallsCentroid,
  WALL_T,
  type ObjectFootprint,
  type RoomShape,
  type Pt,
  type RoomSurface,
  type WallSeg,
  normaleVersLaPiece,
} from './floorplan';
import { aDeuxVantaux, bat, estRond, glisse, modeleDe, panneauxDe, placeDuPanneau } from './modelesOuvertures';
import { couleurMajoritaire, mixHex, pointInPolygon, sampleTexture, teinteDAppareil } from './appearance';
import { eclairerLeReleve } from './couleursMurs';
import { ombresAuMur } from './ombresAuMur';
import { dessinerLaCuisine } from './cuisineDessinee';
import { modeleVu } from './furniture';
import { porteurs } from './posesSurMeubles';
import { poseDeLaTele } from './piecesDeVie';
import { pieceDuMeubleDansLePlan } from './exploration';
import { AMBRE_MEUBLE, MEUBLE_MOELLEUX } from '../ui/maquette';
import { furnitureParts, type FurnPart } from './furniture3d';
import { CEILINGS, type CeilingFixture } from './ceiling';
import { contexteDuPoint } from './lumieres';
import { luminaireDe } from './luminaires';
import { dunTrait, type ParEtapes } from './parEtapes';
import { dessousDuRuban, lesMeublesHauts } from './ruban';
import type { TraceGaine } from './routing';
import {
  FIXTURES,
  PLAQUE,
  faceX,
  facePoint,
  wallFace,
  type Fixture,
  pieceDuCote as pieceDeLaFace,
} from './electrical';

export interface P3 {
  x: number;
  y: number;
  z: number;
}

export interface Face3D {
  pts: P3[];
  fill: string | null;
  /**
   * LA VRAIE IMAGE DE LA FACE — les morceaux de l'orthophoto qui la couvrent,
   * avec les coordonnées d'image de chaque sommet (voir `habillage`). La
   * carte graphique la dessine à la place de l'aplat ; le canevas et le PDF
   * gardent l'aplat.
   */
  habillage?: PieceHabillee[];
  /** Face d'une menuiserie (porte, fenêtre) : elle ne prend pas l'image du mur. */
  menuiserie?: boolean;
  /**
   * Ce panneau a son modèle EN VOLUME parmi les poses (une fenêtre) : le
   * canevas le peint, la carte graphique le saute.
   */
  enVolume?: boolean;
  stroke: string | null;
  /** Ombrage recalculé à la projection, selon l'orientation du pan. */
  shade?: boolean;
  /** La teinte vient du scan : l'ombrage doit conserver sa couleur. */
  captured?: boolean;
  /**
   * Le meuble dont cette face fait partie.
   *
   * Sert à l'effacer d'un bloc quand il cache un appareil électrique : sans
   * cette étiquette, il faudrait le retrouver à la géométrie, meuble par
   * meuble, à chaque image.
   */
  ownerId?: string;
  /**
   * Face d'un MEUBLE en caisses (voir `furniture3d`). La carte graphique ne
   * la reçoit pas : elle dessine le vrai modèle à sa place (`modeles3d`).
   */
  meuble?: boolean;
  /**
   * Face d'un APPAREIL en caisses — plaque et mécanisme de couleur. La carte
   * graphique ne la reçoit pas non plus : elle dessine la vraie prise, le
   * vrai tableau (voir `appareils3d`).
   */
  appareil?: boolean;
  /**
   * UN APPAREIL SANS MODÈLE — le ruban LED, le spot au sol : la carte
   * graphique n'a rien à dessiner à leur place, elle reçoit donc la face.
   * Relevé du patron : « la LED périmétrique n'apparaît pas en visite, ni
   * en 3D » — écartée avec les caisses des appareils, elle n'avait pas de
   * vrai modèle pour la remplacer.
   */
  sansModele?: boolean;
  /** Une plinthe, une barre de seuil, une faïence : posée sur le bâti, sans arêtes à elle, comme un meuble. */
  plinthe?: boolean;
  /** L'émail d'un carreau, le verre ou la pierre polie d'une crédence : il luit (voir `LUISANT`, visite3d). */
  luisant?: true;
  /** Biais de tri (m), pour départager deux faces à la même profondeur. */
  bias?: number;
  isFloor?: boolean;
  /**
   * LA MATIÈRE D'UN SOL, et le sens de ses lames — pour la visite en natif,
   * qui en fait une texture (voir `visite3d`). La maquette, elle, les lit
   * dans ses joints.
   */
  matiere?: 'parquet' | 'carrelage';
  sensLattes?: 'x' | 'z';
  /**
   * UNE OMBRE PORTÉE — la nappe décalquée sous un meuble, à même le sol.
   * La visite en natif n'en veut pas : sa lumière et son occlusion font le
   * contact, et une nappe posée sur le sol se battrait avec lui au pixel.
   */
  ombre?: boolean;
  /**
   * UN PLAFOND — émis seulement quand on se tient DANS le logement (voir
   * `SceneOptions.plafonds`). Sa normale regarde le sol : vu d'en haut, la
   * maquette ne le dessine jamais.
   */
  isCeiling?: boolean;
  /**
   * Face extérieure d'un mur : celle qui tourne le dos à sa pièce.
   *
   * Le rendu de l'app l'estompe quand elle nous fait face — c'est
   * l'écorché : on voit DANS la pièce sans avoir à tourner le modèle par
   * dessus. Les exports, eux, la gardent opaque : un plan qu'on imprime ne
   * se lit pas en transparence.
   */
  cutaway?: boolean;
  /**
   * TRI FIN, À L'INTÉRIEUR D'UN MÊME BLOC.
   *
   * Un meuble se trie comme un tout : toutes ses faces partagent le même
   * point de tri, celui qui le situe par rapport aux murs. Ses morceaux se
   * retrouvent donc à égalité parfaite entre eux, et c'est l'ordre de
   * construction qui tranchait — le dossier d'un canapé repeignait son
   * assise, pourtant plus proche de l'œil. On voyait ça comme des bandes,
   * et comme une transparence.
   *
   * Ce point-ci est la VRAIE position de la face. Il n'intervient qu'au
   * millième : assez pour ordonner les morceaux d'un même meuble entre eux,
   * bien trop peu pour le faire passer devant ou derrière quoi que ce soit
   * d'autre.
   */
  /**
  /**
   * L'ARÊTE APPARTIENT À UN PAN, et se peint juste après lui.
   *
   * Les trois quarts des faces d'un meuble sont ses arêtes : cent seize pour
   * un lit, dont quatre-vingt-huit traits. Triées séparément, celles du dos
   * passaient par-dessus l'avant — des traits en travers du meuble, qu'on lit
   * comme une transparence. On les attache donc à leur pan : où qu'il aille
   * dans l'ordre de peinture, elles le suivent.
   */
  bordDe?: number;
  /** Numéro de ce pan, pour que ses arêtes le retrouvent. */
  panId?: number;
  /**
   * LES COUTURES D'UN PAN DE MUR — les hauteurs où un voisin s'arrête en
   * chemin sur son bord p (`pts[0]`–`pts[3]`) ou q (`pts[1]`–`pts[2]`).
   *
   * Des points gris près des fenêtres : le trumeau montait d'un trait du sol
   * au plafond, quand l'allège, le tableau et le linteau d'à côté se
   * coupaient au bord de la baie. Une arête longue d'un côté, trois courtes
   * de l'autre : la carte graphique arrondit les deux différemment, et des
   * pixels n'étaient couverts par personne. Seule la carte graphique s'en
   * sert (`contourCousu`) ; le canevas et le PDF gardent leur rectangle.
   */
  coutures?: { p: number[]; q: number[] };
  /** Trait pointillé : réservé aux passages, qui sont des vides. */
  dashed?: boolean;
  /**
   * LA PIÈCE À LAQUELLE CETTE FACE APPARTIENT, et de quel côté elle regarde.
   *
   * Le tri du peintre range les faces sur UN nombre : leur profondeur. Deux
   * surfaces qui se croisent à l'écran n'ont pourtant pas d'ordre unique —
   * un mur de trois mètres passe devant un lit à un bout et derrière à
   * l'autre. Aucun nombre ne dit les deux, et c'est ce qui faisait
   * disparaître un meuble sous un mur en tournant le modèle.
   *
   * On ajoute donc au tri ce que la géométrie sait de façon SÛRE : une
   * pièce est une boîte, et pour un œil donné il n'y a que trois couches —
   * les murs qu'on voit PAR L'INTÉRIEUR (ils sont derrière tout le
   * contenu), le contenu lui-même, et les murs qu'on voit PAR L'EXTÉRIEUR
   * (ils sont devant tout). C'est vrai sous tous les angles, sans exception
   * ni réglage.
   *
   * `roomSide` est la normale du mur tournée vers sa pièce : c'est elle qui
   * dit, pour une caméra donnée, de quel côté on se trouve.
   */
  roomId?: string;
  roomSide?: P3;
  /** Le cœur d'un nœud de trois murs : de la maçonnerie, qui n'est à aucun des trois. Il arrête la lumière comme eux. */
  coeur?: true;
  /**
   * LE MUR DONT CETTE FACE EST FAITE.
   *
   * La maçonnerie d'un mur, ses menuiseries et l'appareillage qui y est
   * plaqué portent tous son identifiant. C'est ce qui permet de N'EN
   * MONTRER QU'UN — la visite guidée présente un mur à la fois, et les
   * autres sortent du champ le temps du carton.
   *
   * Cette étiquette est posée ici, à la construction, et non retrouvée à la
   * géométrie au moment du rendu : un mur soudé à ses voisins n'a pas de
   * frontière franche dans l'espace, et le chercher image par image
   * coûterait le prix d'une reconstruction.
   */
  wallId?: string;
  /**
   * Point dont la profondeur classe la face, à la place de son propre centre.
   *
   * Une ARÊTE doit se trier avec le pan qu'elle borde, pas pour elle-même :
   * l'arête basse d'un mur est à y = 0 alors que le pan a son centre à
   * mi-hauteur. Comme la profondeur croît avec l'altitude, l'arête basse
   * passait AVANT son propre pan, qui la repeignait aussitôt. C'est ce qui
   * effaçait le silhouettage — et pourquoi il réapparaissait pendant un
   * geste, où un pan non découpé porte un contour d'un seul tenant, centré
   * comme lui.
   */
  depthAt?: P3;
  /**
   * Plusieurs points de tri : les tuiles de mur que la face RECOUVRE.
   *
   * Une façade d'appareil large — un tableau électrique fait 55 cm —
   * recouvre deux tuiles de mur, et le tri ne peut pas se contenter d'une
   * seule : celle qu'on n'aurait pas prise passerait après, et repeindrait
   * la moitié du tableau.
   *
   * Laquelle retenir dépend du CÔTÉ d'où l'on regarde, et c'est tout le
   * piège — voir `depthFacing`.
   */
  depthRefs?: P3[];
  /**
   * De quel côté la face regarde : la normale sortante de SON mur.
   *
   * Le tri retenait toujours la tuile la plus PROCHE (`Math.max`). Vu de la
   * pièce, c'est juste : l'appareil doit passer devant chacune des tuiles
   * qu'il recouvre. Vu de l'autre côté de la cloison, c'est exactement
   * l'inverse — le tableau se triait sur la tuile la plus proche de l'œil,
   * alors que le pan qui le masque est à l'autre bout de son emprise. Sur
   * une pièce de 3,50 m regardée en biais, l'écart entre les deux bouts
   * d'un tableau de 55 cm dépasse largement l'épaisseur du mur : le
   * rectangle rouge flottait sur la maçonnerie.
   *
   * On garde donc la tuile la plus proche quand la face nous fait face, et
   * la plus LOINTAINE quand elle nous tourne le dos : dans ce cas, tout ce
   * qui la couvre passe après elle.
   */
  depthFacing?: P3;
  /**
   * Le côté de mur auquel la face APPARTIENT. Elle disparaît avec lui.
   *
   * Le tri par tuile ne peut pas résoudre ce cas, et c'est démontrable : un
   * appareil se trie sur la tuile qu'il occupe, mais le regard qui le
   * traverse ressort par une tuile VOISINE, plus proche de l'œil dès qu'on
   * est en biais. Sur une pièce de 3,50 m, un pas de tuile représente
   * jusqu'à dix centimètres de profondeur quand l'épaisseur du mur n'en
   * offre que six : le flanc du tableau repassait devant la maçonnerie, et
   * on voyait un rectangle rouge sur un mur plein.
   *
   * Aucun réglage de profondeur ne rattrape ça. Ce qui est posé sur la face
   * cachée d'un mur ne doit pas être dessiné du tout — c'est la règle du
   * bâtiment, pas une astuce de rendu.
   */
  facing?: P3;
  /**
   * Normale sortante d'une face de VOLUME. Sa présence dit que la face
   * appartient à un solide fermé : quand elle tourne le dos à la caméra, on
   * ne la dessine pas du tout. C'est ce qui empêche définitivement les deux
   * faces d'un même mur — distantes de 14 cm — de se disputer l'affichage.
   */
  normal?: P3;
}

/** Orientation de la caméra, telle que les deux rendus la calculent. */
export interface CameraTrig {
  /** cos/sin de l'azimut. */
  ct: number;
  st: number;
  /** cos/sin de l'inclinaison. */
  cp: number;
  sp: number;
}

/**
 * Face d'un solide qui tourne le dos à la caméra : à jeter avant même de la
 * projeter. La profondeur croît vers la caméra (`rz * sp + y * cp`), donc son
 * gradient `(st·sp, cp, ct·sp)` est la direction de l'observateur.
 */
/**
 * La profondeur de tri d'une face — la même pour la vue 3D, le PDF et les
 * planches de référence.
 *
 * Elle était recopiée dans les trois : six lignes identiques, qu'il fallait
 * penser à corriger trois fois. Une divergence entre elles ne se voit pas à
 * la lecture, seulement à l'impression — le genre d'écart qu'on découvre
 * sur un plan déjà remis au client.
 */
/** Écart entre deux couches : plus grand que toute profondeur réelle. */
const COUCHE = 1e4;

/**
 * À PARTIR D'OÙ UN MUR S'EFFACE, en écorché.
 *
 * Faire dépendre la COUCHE de tri du même seuil a été essayé — c'était la
 * piste la plus naturelle pour le mur qui passe sur la chaise — et écarté :
 * quelle que soit la valeur, le meuble d'angle se déchire sous six angles au
 * moins. Un remède qui casse ailleurs n'est pas un remède.
 */
const SEUIL_ECORCHE = 0.12;


/** Écart entre deux pièces : plus grand que trois couches. */
const PIECE = 1e6;

/**
 * OÙ SE RANGE CETTE FACE, avant même de regarder sa profondeur.
 *
 * Trois couches par pièce, dans cet ordre : les murs vus de l'intérieur
 * (derrière tout), le contenu — mobilier, appareillage, gaines —, puis les
 * murs vus de l'extérieur (devant tout). Et les pièces entre elles se
 * rangent de la plus lointaine à la plus proche : sans quoi le mobilier de
 * la chambre voisine se verrait au travers de la cloison mitoyenne.
 */
function couche(face: Face3D, cam: CameraTrig): number {
  if (!face.roomSide) return COUCHE;
  const vers =
    face.roomSide.x * cam.st * cam.sp +
    face.roomSide.y * cam.cp +
    face.roomSide.z * cam.ct * cam.sp;
  /*
    ON VOIT LE CÔTÉ PIÈCE : LE MUR EST AU FOND, derrière son contenu.

    CE SEUIL A ÉTÉ MIS EN CAUSE, PUIS DISCULPÉ. Relevé du patron, capture à
    l'appui : un pan de mur passe sur une chaise posée devant lui — vingt-deux
    angles de vue sur trente-six, mesurés. L'explication semblait tenir : un
    mur bascule ici en couche « devant » dès qu'on n'en voit plus la face
    intérieure, alors que l'écorché ne l'efface qu'à partir de 0,12 ; entre
    les deux, des murs opaques classés devant le mobilier.

    Aligner les deux seuils fait bien tomber le compte à six — et DÉCHIRE le
    meuble d'angle sous au moins six angles, quelle que soit la valeur
    choisie. La cause est ailleurs, plus profonde : voir le banc
    `chaisecachee`.
  */
  return vers > 0 ? 0 : 2 * COUCHE;
}

/**
 * La profondeur de TRI d'une face : rang de sa pièce, puis sa couche, puis
 * sa distance à l'œil.
 */
export function faceDepth(
  face: Face3D,
  project: (p: P3) => { depth: number },
  cam: CameraTrig,
  /** Rang de chaque pièce, de la plus lointaine (0) à la plus proche. */
  rangs?: Map<string, number>,
): number {
  // Le sol passe avant tout : il ne peut rien masquer.
  if (face.isFloor) return -Infinity;
  const rang = rangs && face.roomId ? (rangs.get(face.roomId) ?? 0) : 0;
  const calage = rang * PIECE + couche(face, cam);
  const bias = face.bias ?? 0;
  if (face.depthRefs && face.depthRefs.length > 0) {
    const ds = face.depthRefs.map((r) => project(r).depth);
    const n = face.depthFacing;
    const vers = n ? n.x * cam.st * cam.sp + n.y * cam.cp + n.z * cam.ct * cam.sp : 1;
    return calage + (vers >= 0 ? Math.max(...ds) : Math.min(...ds)) + bias;
  }
  if (face.depthAt) return calage + project(face.depthAt).depth + bias;
  return (
    calage +
    face.pts.reduce((s, p) => s + project(p).depth, 0) / face.pts.length +
    bias
  );
}

/**
 * Le rang de chaque pièce pour cette caméra : la plus lointaine d'abord.
 *
 * Deux pièces ne se traversent pas : leurs contenus se peignent l'un après
 * l'autre, dans l'ordre où l'œil les rencontre. Le centre suffit à les
 * ordonner — elles ne s'interpénètrent pas.
 */
/**
 * L'ORDRE INTERNE D'UN BLOC SE JUGE À L'ÉCRAN.
 *
 * Un meuble se trie comme un TOUT face au reste de la scène : c'est ce qui
 * l'empêche de passer devant le mur qu'il longe — son altitude ne doit pas
 * entrer en ligne de compte. Mais ses propres faces se retrouvent alors à
 * égalité, et c'est l'ordre de construction qui tranchait : la carcasse d'un
 * caisson repeignait sa porte, le dossier d'un canapé repeignait son assise.
 * Le chantier voyait des bandes en travers des meubles, et croyait à une
 * transparence.
 *
 * Aucune formule ne départage deux faces à coup sûr — ni leur milieu, ni
 * leur plan, ni un rayon tiré du centre : chacune a été mesurée au banc, et
 * chacune laissait autant de fautes qu'elle en corrigeait. On tranche donc
 * comme l'œil : LÀ OÙ DEUX FACES SE RECOUVRENT, celle qui est devant se
 * peint en dernier.
 *
 * Un tri par insertion, sur quelques dizaines de faces par meuble. Le
 * critère n'est pas transitif — trois faces peuvent se recouvrir en ronde —
 * et un tri général s'y perdrait.
 */
export interface FacePeinte {
  proj: { sx: number; sy: number; depth: number }[];
}

export function ordreLocal<T extends FacePeinte>(
  items: T[],
  /**
   * LIENS IMPOSÉS : « celle-ci d'abord », quoi qu'en dise le pixel.
   *
   * Une arête borde son pan : ils sont COPLANAIRES, et aucun test au pixel ne
   * peut les départager — deux millimètres les séparent. Sans ce lien, le
   * classement les laissait dans l'ordre où il les trouvait, et un pan passé
   * après son arête l'effaçait : au lâcher du doigt, le modèle perdait ses
   * traits. Le lien entre dans le graphe comme les autres, et l'arête garde
   * en plus ses propres contraintes — elle ne doit pas non plus passer
   * devant un pan qui la couvre.
   */
  liens: [number, number][] = [],
  /**
   * LE PAN DE CHAQUE FACE (ou −1). Une arête borde son pan : ce qui la couvre
   * couvre aussi le pan, et ce qu'elle couvre, le pan le couvre. Sans cette
   * propagation, le classement se contredisait — le pan avant l'arête (ils
   * sont coplanaires), l'arête avant un pan de devant, et ce pan de devant
   * avant le premier : une ronde impossible à dénouer, et des traits qui
   * passaient au travers.
   */
  panDe: number[] = [],
): T[] {
  if (items.length < 2) return items;
  const boites = items.map((it) => {
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    let sx = 0;
    let sy = 0;
    let d0 = Infinity;
    let d1 = -Infinity;
    for (const p of it.proj) {
      x0 = Math.min(x0, p.sx);
      x1 = Math.max(x1, p.sx);
      y0 = Math.min(y0, p.sy);
      y1 = Math.max(y1, p.sy);
      d0 = Math.min(d0, p.depth);
      d1 = Math.max(d1, p.depth);
      sx += p.sx;
      sy += p.sy;
    }
    const n = it.proj.length || 1;
    return { x0, x1, y0, y1, d0, d1, cx: sx / n, cy: sy / n };
  });

  /** `a` doit-elle être peinte AVANT `b` ? (donc : est-elle derrière ?) */
  const avant = (a: number, b: number): boolean | null => {
    const A = boites[a];
    const B = boites[b];

    /*
      OÙ REGARDER SI ELLES SE RECOUVRENT.

      Pour deux aplats, le milieu de l'un dans l'autre suffit : ils sont
      larges, et se manquer par le milieu tout en se recouvrant demande une
      géométrie tordue. Pour un TRAIT, non : une arête de mur longue d'un
      mètre peut ne croiser un meuble que sur son dernier tiers, et son
      milieu ne dit alors rien. On l'échantillonne donc en trois points —
      c'est le seul cas où le milieu ment souvent.
    */
    const points = (i: number, C: { cx: number; cy: number }) => {
      const p = items[i].proj;
      if (p.length !== 2) return [{ sx: C.cx, sy: C.cy }];
      return [0.25, 0.5, 0.75].map((t) => ({
        sx: p[0].sx + (p[1].sx - p[0].sx) * t,
        sy: p[0].sy + (p[1].sy - p[0].sy) * t,
      }));
    };
    const paires: [number, number, { sx: number; sy: number }][] = [];
    for (const pt of points(a, A)) paires.push([a, b, pt]);
    for (const pt of points(b, B)) paires.push([b, a, pt]);
    /*
      ET SI LES MILIEUX SE MANQUENT, ON REGARDE LES COINS.

      Deux pans de mur qui se croisent en biais ne se touchent souvent que par
      un angle : leurs milieux tombent chacun à côté de l'autre, aucune flèche
      n'était posée, et l'ordre restait celui de la construction. On essaie
      donc les sommets, ramenés d'un dixième vers le centre pour rester
      franchement à l'intérieur — et seulement en second recours, car c'est
      quatre fois plus de travail.
    */
    const coins = (i: number, C: { cx: number; cy: number }) => {
      const p = items[i].proj;
      if (p.length < 3) return [];
      return p.slice(0, 4).map((q) => ({
        sx: q.sx + (C.cx - q.sx) * 0.1,
        sy: q.sy + (C.cy - q.sy) * 0.1,
      }));
    };
    for (const pt of coins(a, A)) paires.push([a, b, pt]);
    for (const pt of coins(b, B)) paires.push([b, a, pt]);
    for (const [u, v, pt] of paires) {
      // Un trait ne contient rien : on ne teste que « le milieu de l'un
      // tombe-t-il DANS l'autre », et un trait n'est jamais le contenant.
      if (items[v].proj.length < 3) continue;
      if (!dansPoly(pt, items[v].proj)) continue;
      /*
        LE RACCOURCI QUI FAIT LA VITESSE.

        Elles se recouvrent : reste à savoir laquelle est devant. Si toute
        l'une est plus loin que le point le plus proche de l'autre, la
        réponse ne dépend d'aucun point particulier — et l'on évite
        l'interpolation, qui coûte dix fois plus cher.
      */
      if (A.d1 < B.d0 - 0.002) return true;
      if (B.d1 < A.d0 - 0.002) return false;
      const du = profondeurAu(items[u].proj, pt);
      const dv = profondeurAu(items[v].proj, pt);
      if (du === null || dv === null) continue;
      // Deux millimètres : en deçà, deux faces sont coplanaires à l'œil et
      // l'ordre n'a plus de sens.
      if (Math.abs(du - dv) < 0.002) continue;
      return (du < dv ? u : v) === a;
    }
    return null;
  };

  /*
    UN GRAPHE, PAS UN TRI PAR ÉCHANGES.

    La première version comparait toutes les paires et déplaçait les faces
    une à une, plusieurs fois de suite : sur un logement meublé, cela faisait
    des centaines de milliers de tests à CHAQUE image, et le modèle ramait dès
    qu'on le tournait — le chantier l'a senti tout de suite.

    On ne compare plus que les faces dont les BOÎTES se recouvrent à l'écran,
    repérées par balayage : les autres ne peuvent pas se cacher, quoi qu'en
    dise leur profondeur. Chaque comparaison utile devient une flèche « celle-ci
    d'abord », et un tri topologique donne l'ordre d'un seul coup. Ce qui
    reste dans un cycle — trois faces qui se recouvrent en ronde — garde
    l'ordre de construction : il faut bien trancher.
  */
  const n = items.length;
  const suivants: number[][] = Array.from({ length: n }, () => []);
  const degre = new Array<number>(n).fill(0);
  /*
    ON NE COMPARE QUE LES VOISINES.

    Il y a plus de mille faces dans un salon meublé. Les comparer deux à deux
    ferait un demi-million de tests par image — le modèle ramait dès qu'on le
    tournait, et le chantier l'a dit tout de suite. On les range donc par
    abscisse et l'on s'arrête dès qu'une boîte commence après la fin de la
    nôtre : les suivantes ne peuvent plus la recouvrir.

    (Une grille d'écran a été essayée, et mesurée : deux fois plus lente. Les
    faces d'une pièce se pressent dans quelques cases, et le rangement coûte
    plus que les tests évités.)
  */
  const fleche = (de: number, vers: number) => {
    suivants[de].push(vers);
    degre[vers] += 1;
  };
  for (const [de, vers] of liens) fleche(de, vers);
  const parX = Array.from({ length: n }, (_, i) => i).sort(
    (a, b) => boites[a].x0 - boites[b].x0,
  );
  for (let k = 0; k < parX.length; k++) {
    const i = parX[k];
    for (let l = k + 1; l < parX.length; l++) {
      const j = parX[l];
      if (boites[j].x0 > boites[i].x1) break;
      if (boites[i].y1 < boites[j].y0 || boites[j].y1 < boites[i].y0) continue;
      // DEUX TRAITS NE SE DÉPARTAGENT PAS : personne ne regarde lequel de
      // deux traits d'un centimètre passe au-dessus de l'autre.
      if (items[i].proj.length < 3 && items[j].proj.length < 3) continue;
      const r = avant(i, j);
      if (r === null) continue;
      const [de, vers] = r ? [i, j] : [j, i];
      fleche(de, vers);
      // Ce qui vaut pour une arête vaut pour le pan qu'elle borde.
      const pDe = panDe[de] ?? -1;
      const pVers = panDe[vers] ?? -1;
      if (pDe >= 0 && pDe !== vers) fleche(pDe, vers);
      if (pVers >= 0 && pVers !== de) fleche(de, pVers);
      if (pDe >= 0 && pVers >= 0 && pDe !== pVers) fleche(pDe, pVers);
    }
  }

  // Un TAS, et non une liste qu'on balaie : sur un logement meublé il y a
  // plus de mille faces, et chercher le plus petit à chaque tour coûtait à
  // lui seul autant que tout le reste.
  const pret: number[] = [];
  const monter = (k: number) => {
    while (k > 0) {
      const p = Math.floor((k - 1) / 2);
      if (pret[p] <= pret[k]) break;
      [pret[p], pret[k]] = [pret[k], pret[p]];
      k = p;
    }
  };
  const descendre = () => {
    let k = 0;
    for (;;) {
      const g = 2 * k + 1;
      const d = g + 1;
      let m = k;
      if (g < pret.length && pret[g] < pret[m]) m = g;
      if (d < pret.length && pret[d] < pret[m]) m = d;
      if (m === k) break;
      [pret[m], pret[k]] = [pret[k], pret[m]];
      k = m;
    }
  };
  const enfiler = (v: number) => {
    pret.push(v);
    monter(pret.length - 1);
  };
  for (let i = 0; i < n; i++) if (degre[i] === 0) enfiler(i);
  const ordre: number[] = [];
  const pose = new Array<boolean>(n).fill(false);
  /*
    LES RONDES SE DÉNOUENT PAR LE FOND.

    Trois faces peuvent se recouvrir en ronde — A devant B, B devant C, C
    devant A : c'est possible en géométrie, et aucun ordre ne les satisfait
    toutes. Il faut donc trancher. On les posait à la fin, c'est-à-dire par
    -dessus tout le reste : le plus mauvais choix possible, puisqu'une face
    coincée dans une ronde repeignait alors la scène entière. On sort désormais
    LA PLUS LOINTAINE : elle est celle qui a le plus de chances d'être
    réellement derrière, et la ronde se dénoue d'elle-même ensuite.
  */
  const moyenne = (i: number) => {
    let t = 0;
    for (const q of items[i].proj) t += q.depth;
    return t / Math.max(1, items[i].proj.length);
  };
  const denouer = () => {
    let choix = -1;
    for (let i = 0; i < n; i++) {
      if (pose[i] || degre[i] === 0) continue;
      if (choix < 0 || moyenne(i) < moyenne(choix)) choix = i;
    }
    if (choix < 0) return false;
    degre[choix] = 0;
    enfiler(choix);
    return true;
  };
  while (pret.length > 0 || denouer()) {
    // Le plus ancien d'abord : c'est ce qui rend le résultat stable.
    const i = pret[0];
    pret[0] = pret[pret.length - 1];
    pret.pop();
    descendre();
    ordre.push(i);
    pose[i] = true;
    for (const j of suivants[i]) {
      degre[j] -= 1;
      if (degre[j] === 0) enfiler(j);
    }
  }
  return ordre.map((i) => items[i]);
}

/**
 * L'ordre interne des blocs, écrit dans la profondeur de tri.
 *
 * Les faces d'un même meuble portent toutes la même profondeur — il se trie
 * d'un bloc. On les départage à l'écran (`ordreLocal`), puis on inscrit ce
 * classement dans un millésime de profondeur : le tri général, qui mêle les
 * pans, les arêtes et les cotes, le respectera sans rien savoir des meubles.
 *
 * L'écart est d'un millième de millimètre : il ne peut dépasser aucun autre
 * élément de la scène.
 */
/**
 * LES FLÈCHES « CE PAN MASQUE CETTE PIÈCE », pour un groupe de faces.
 *
 * Rend les couples (meuble d'abord, pan ensuite). Voir le champ `devant` :
 * une pièce est tout entière du côté intérieur de ses murs, donc derrière
 * celui de ses pans dont on voit la face extérieure.
 */
function masques<
  T extends FacePeinte & { owner?: string; cache?: readonly string[] },
>(groupe: T[]): [number, number][] {
  const parMeuble = new Map<string, number[]>();
  let aMasquer = false;
  groupe.forEach((g, i) => {
    if (g.cache && g.cache.length > 0) aMasquer = true;
    if (!g.owner) return;
    const l = parMeuble.get(g.owner);
    if (l) l.push(i);
    else parMeuble.set(g.owner, [i]);
  });
  if (!aMasquer || parMeuble.size === 0) return [];
  /*
    LA FLÈCHE NE VAUT QUE LÀ OÙ LES DEUX SE RENCONTRENT.

    Relevé de chantier, trois fois : « des murs sur la vue 3D qui vont sur
    les meubles alors que le meuble est plus vers nous ». La mesure a
    désigné le coupable, et ce n'était pas celui qu'on croyait : sans ces
    flèches, la scène du banc ne compte AUCUNE faute ; avec elles, trois.

    Ce sont donc les flèches imposées qui inversaient l'ordre — non parce
    qu'elles sont fausses, mais parce qu'elles ne disent rien du reste. Un
    pan qui doit passer après deux meubles descend dans le classement, et
    rien ne le retient de passer aussi après un TROISIÈME qu'il ne masque
    pas et qui, lui, est derrière lui. La flèche est juste ; sa conséquence
    ne l'est pas.

    On ne la pose donc qu'entre deux faces qui se rencontrent VRAIMENT à
    l'écran. Là où elles ne se recouvrent pas, l'ordre n'a aucune
    conséquence visible, et une contrainte sans conséquence visible est une
    contrainte qui n'a que des effets de bord.

    CETTE RESTRICTION SEULE NE SUFFISAIT PAS : elle rendait l'image du repos
    exacte et laissait dix-huit percées pendant un geste, là où l'ordre
    ressert quelques degrés. Il a fallu l'autre moitié — faire ENTRER les
    faces dans le classement par ordre de profondeur (voir `ajusterBlocs`) —
    pour que les deux tiennent ensemble, sous le doigt comme au repos.
  */
  const boite = (it: T & FacePeinte) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of it.proj) {
      x0 = Math.min(x0, p.sx); x1 = Math.max(x1, p.sx);
      y0 = Math.min(y0, p.sy); y1 = Math.max(y1, p.sy);
    }
    return { x0, x1, y0, y1 };
  };
  const boites = groupe.map((g) => boite(g as T & FacePeinte));
  const seCroisent = (a: number, b: number) =>
    !(boites[a].x1 < boites[b].x0 || boites[b].x1 < boites[a].x0 ||
      boites[a].y1 < boites[b].y0 || boites[b].y1 < boites[a].y0);
  const fleches: [number, number][] = [];
  groupe.forEach((g, j) => {
    const masques = new Set(g.cache ?? []);
    if (masques.size === 0) return;
    for (const [id, indices] of parMeuble) {
      if (!masques.has(id)) continue;
      for (const i of indices) {
        if (seCroisent(i, j)) fleches.push([i, j]);
      }
    }
  });
  return fleches;
}

/**
 * QUEL PAN MASQUE QUEL MEUBLE — la part qui ne dépend pas de l'angle.
 *
 * Pour chaque pan de mur, la liste des meubles entièrement situés du côté
 * INTÉRIEUR de son plan (le côté opposé à sa normale). Un meuble de cette
 * liste est derrière ce pan chaque fois que le pan nous fait face, et il
 * l'est sous tous les angles où c'est le cas. La géométrie ne bouge pas
 * quand la caméra tourne : ce calcul se fait donc une fois par scène.
 *
 * Rend, par numéro de pan, sa normale et les meubles qu'il masque.
 */
export function masquesDeScene(
  faces: Face3D[],
): Map<number, { n: P3; cache: string[] }> {
  /** La boîte monde de chaque meuble : huit coins suffisent à trancher. */
  const boites = new Map<string, { lo: P3; hi: P3 }>();
  for (const f of faces) {
    if (!f.ownerId) continue;
    const b = boites.get(f.ownerId);
    if (!b) {
      const lo = { ...f.pts[0] };
      const hi = { ...f.pts[0] };
      for (const p of f.pts) {
        lo.x = Math.min(lo.x, p.x); lo.y = Math.min(lo.y, p.y); lo.z = Math.min(lo.z, p.z);
        hi.x = Math.max(hi.x, p.x); hi.y = Math.max(hi.y, p.y); hi.z = Math.max(hi.z, p.z);
      }
      boites.set(f.ownerId, { lo, hi });
      continue;
    }
    for (const p of f.pts) {
      b.lo.x = Math.min(b.lo.x, p.x); b.lo.y = Math.min(b.lo.y, p.y); b.lo.z = Math.min(b.lo.z, p.z);
      b.hi.x = Math.max(b.hi.x, p.x); b.hi.y = Math.max(b.hi.y, p.y); b.hi.z = Math.max(b.hi.z, p.z);
    }
  }
  const out = new Map<number, { n: P3; cache: string[] }>();
  if (boites.size === 0) return out;
  for (const f of faces) {
    // Les meubles ne se masquent pas par cette règle : deux volumes qui se
    // touchent n'ont pas de côté « intérieur » commun, et c'est le pixel
    // qui les départage déjà très bien.
    if (f.ownerId || !f.normal || f.panId === undefined || f.pts.length < 3) continue;
    if (out.has(f.panId)) continue;
    const n = f.normal;
    const p0 = f.pts[0];
    const d = n.x * p0.x + n.y * p0.y + n.z * p0.z;
    const cache: string[] = [];
    for (const [id, b] of boites) {
      let derriere = true;
      for (const x of [b.lo.x, b.hi.x]) {
        for (const y of [b.lo.y, b.hi.y]) {
          for (const z of [b.lo.z, b.hi.z]) {
            // Cinq millimètres de marge : un meuble plaqué contre le nu du
            // mur ne doit pas se disputer le plan avec lui.
            if (n.x * x + n.y * y + n.z * z - d > -0.005) derriere = false;
          }
        }
      }
      if (derriere) cache.push(id);
    }
    if (cache.length > 0) out.set(f.panId, { n, cache });
  }
  return out;
}

export function ajusterBlocs<
  T extends FacePeinte & {
    depth: number;
    owner?: string;
    room?: string;
    /** Numéro du pan, pour les aplats. */
    pan?: number;
    /** Pan dont cette face est une arête. */
    bord?: number;
    /**
     * LES MEUBLES QUE CE PAN MASQUE — le seul fait qui ne se discute pas.
     *
     * Relevé du patron, capture à l'appui : « on voit clairement des meubles
     * traverser le mur blanc opaque… fais une correction stricte ». Le
     * classement tranchait au pixel, et il se trompait vingt-trois fois sur
     * cent quatre-vingts angles, murs pleins.
     *
     * Or il y a des cas où il n'y a RIEN à trancher. Un pan est un morceau de
     * plan. Si ce plan nous fait face — si sa normale va vers l'œil — alors
     * tout ce qui est de l'autre côté est derrière lui : le rayon qui va d'un
     * meuble à l'œil traverse forcément ce plan. Ce n'est pas une préférence
     * de tri, c'est de la géométrie, et c'est vrai sous TOUS les angles.
     *
     * On compare donc les meubles au plan de chaque pan — une boîte entière
     * d'un côté, sans ambiguïté — et le classement en fait une flèche
     * imposée : le meuble d'abord, le pan ensuite. Le pixel garde tout le
     * reste, qui est l'immense majorité.
     *
     * (Le calcul lourd — quelle boîte est de quel côté de quel plan — ne
     * dépend pas de l'angle : il se fait UNE fois par scène, voir
     * `masquesDeScene`. Par image, il ne reste qu'un produit scalaire par
     * pan pour savoir s'il nous fait face.)
     */
    cache?: readonly string[];
  },
>(
  items: T[],
  /**
   * EN MOUVEMENT, ON NE CLASSE QUE LES APLATS.
   *
   * Les arêtes sont les trois quarts des faces d'un meuble : les faire entrer
   * dans le classement coûte quatre fois plus cher, et c'est trop pour trente
   * images par seconde sur un téléphone. Pendant un geste, chacune suit donc
   * simplement SON pan — le volume reste juste, seul le trait d'un dos peut
   * apparaître une fraction de seconde. Dès qu'on lâche, tout se reclasse.
   */
  rapide = false,
): void {
  /*
    UN GROUPE PAR PIÈCE, ET NON PAR MEUBLE.

    Deux meubles voisins se recouvrent aussi — le canapé passait devant le
    caisson accroché au-dessus de lui. Or les meubles d'une même pièce
    occupent DÉJÀ une couche à eux, entre le mur du fond et celui de devant :
    rien de la maçonnerie ne peut se glisser entre eux. On peut donc les
    résoudre tous ensemble, sans risquer de déranger le reste.
  */
  /*
    ET LES MURS AUSSI, CALQUE PAR CALQUE.

    Relevé du chantier, capture à l'appui : « regarde l'ouverture, toutes les
    arêtes ne sont pas tracées ». Un mur percé d'une fenêtre est bâti en
    morceaux — trumeaux, linteau, allège, tableaux — et le pan d'un morceau
    passait par-dessus l'arête d'un autre : le trait disparaît, l'ouverture
    perd un côté.

    Le calque est déjà lisible dans la profondeur de tri : elle vaut
    rang-de-pièce puis numéro de couche, et le reste tient dans la décimale.
    On regroupe donc par calque — le mur du fond d'une pièce, son contenu,
    son mur de devant — et l'on résout chacun à l'écran. Rien ne peut fuir
    d'un calque à l'autre : chaque groupe se réécrit dans la plage qu'il
    occupait déjà.
  */
  const parBloc = new Map<string, T[]>();
  for (const it of items) {
    if (!isFinite(it.depth)) continue;
    /*
      LE MUR DU FOND ET CE QU'IL Y A DEDANS : UN SEUL GROUPE.

      Relevé du chantier, vidéo à l'appui : « à travers un retour de mur, le
      meuble qui est censé être derrière ». Le défaut n'était pas un accident
      de tri : il était dans la RÈGLE. Une pièce se peignait en trois
      couches — le mur du fond, le contenu, le mur de devant — et cette
      règle-là suppose une pièce CONVEXE. Dès qu'un refend rentre dans la
      pièce, un pan « vu de l'intérieur » se trouve DEVANT du mobilier, et
      aucune couche ne pouvait le dire.

      On fusionne donc les deux premières couches d'une même pièce et l'on
      tranche à l'écran, là où les faces se recouvrent vraiment. Le mur de
      devant, lui, garde sa couche : c'est lui qui s'efface en écorché, et
      son sort ne se joue pas à la géométrie mais au réglage.
    */
    /*
      LE CALQUE SE LIT À L'ARRONDI, JAMAIS AU PLANCHER.

      La profondeur vaut rang de pièce, couche, puis la distance à l'œil — et
      cette distance est SIGNÉE. Un mur du fond à cinquante centimètres
      derrière le centre de la scène donnait donc une profondeur négative, que
      le plancher rangeait dans un calque « moins un » : il se retrouvait
      seul dans son groupe, sans personne à qui se comparer, et rien
      n'empêchait plus ses voisins de lui passer dessus.

      L'audit l'a trouvé en balayant les inclinaisons rasantes, là où les
      profondeurs changent de signe : trois cents recouvrements sur les
      quinze cents caméras du banc. L'arrondi, lui, tombe juste des deux
      côtés de zéro — la distance ne pèse que deux millèmes de calque.
    */
    /*
      LE CALQUE SUFFIT À DÉSIGNER LE GROUPE — pas l'étiquette de pièce.

      Les volumes d'une ouverture (le dormant, le vitrage, le seuil) ne
      portent aucune pièce : ils appartiennent à un mur, qui est mitoyen par
      nature. Groupés sur l'étiquette, ils tombaient donc à côté des arêtes du
      mur qu'ils percent, et rien ne les départageait plus : c'est ce qui
      effaçait les traits autour des fenêtres. Le rang de la pièce, lui, est
      déjà dans la profondeur — il suffit, et il ne ment pas.

      En mouvement, on s'en tient aux meubles : le grand groupe d'une pièce
      compte un millier de faces, et le départager à chaque image coûterait
      les images elles-mêmes.
    */
    const cle = rapide
      ? it.owner
        ? `bloc:${it.room ?? it.owner}`
        : ''
      : /*
          AU REPOS, TOUT LE LOGEMENT DANS UN SEUL GROUPE.

          Les couches et les rangs de pièces sont des règles commodes — le mur
          du fond, le contenu, le mur de devant ; la pièce lointaine avant la
          proche. Elles tiennent de face et lâchent ailleurs : à la verticale,
          le canapé posé contre un mur passe au-dessus de lui ; entre deux
          pièces qui s'imbriquent, le rang se trompe de sens. L'audit l'a
          montré sur trois cents caméras.

          Au repos, on ne s'appuie donc sur aucune règle : toutes les faces
          d'un logement se départagent à l'écran, là où elles se recouvrent.
          Les règles restent la pensée de secours du mode rapide, pendant les
          gestes — elles sont bonnes neuf fois sur dix, et gratuites.
        */
        'logement';
    if (!cle) continue;
    const l = parBloc.get(cle);
    if (l) l.push(it);
    else parBloc.set(cle, [it]);
  }
  for (const groupe of parBloc.values()) {
    if (groupe.length < 2) continue;
    const bas = Math.min(...groupe.map((g) => g.depth));
    const haut = Math.max(...groupe.map((g) => g.depth));
    if (!rapide) {
      const pas = Math.max(1e-6, (haut - bas) / (groupe.length + 1));
      /*
        ON ENTRE DANS LE CLASSEMENT DANS L'ORDRE DE LA PROFONDEUR.

        Relevé de chantier, quatre fois : « des murs sur la vue 3D qui vont
        sur les meubles alors que le meuble est plus vers nous ». La mesure a
        fini par désigner le vrai coupable, et il ne se voyait pas.

        Le classement est un tri TOPOLOGIQUE : il pose des flèches — l'arête
        après son pan, le meuble avant le mur qui le masque — puis sort les
        faces dans un ordre qui les respecte. Mais entre deux faces qu'AUCUNE
        flèche ne relie, il ne dit rien : il rendait alors l'ordre d'ARRIVÉE,
        c'est-à-dire celui de la construction de la scène. Or un pan poussé
        par une flèche descend dans cet ordre, et rien ne le retient de
        passer sous des meubles construits plus tard.
        Le mur du lavabo était de ceux-là.

        Le groupe entre donc trié par PROFONDEUR. Les paires contraintes
        gardent leurs flèches ; toutes les autres — l'immense majorité —
        gardent l'ordre que la profondeur leur donnait déjà, et qui est juste.
        Le classement ne réordonne plus que ce qu'on lui demande de
        réordonner.
      */
      const range = [...groupe].sort((a, b) => a.depth - b.depth);
      // Les arêtes entrent dans le classement avec les aplats : c'est par
      // elles qu'on croyait voir au travers des meubles.
      // Chaque arête est LIÉE à son pan : elle passe après lui, sans perdre
      // ses propres contraintes.
      const ou = new Map<number, number>();
      range.forEach((g, i) => {
        if (g.pan !== undefined) ou.set(g.pan, i);
      });
      const liens: [number, number][] = [];
      const panDe = range.map(() => -1);
      range.forEach((g, i) => {
        if (g.bord === undefined) return;
        const j = ou.get(g.bord);
        if (j !== undefined && j !== i) {
          liens.push([j, i]);
          panDe[i] = j;
        }
      });
      for (const [i, j] of masques(range)) liens.push([i, j]);
      ordreLocal(range, liens, panDe).forEach((g, k) => {
        g.depth = bas + k * pas;
      });
      /*
        ET L'ARÊTE RECOLLE À SON PAN, TOUJOURS.

        Relevé du patron : « en tournant on voit les arêtes des murs, mais au
        relâchement des arêtes disparaissent ; si j'appuie seulement, tout
        apparaît ». Deux états du même modèle, deux dessins : c'est le
        classement qui changeait de règle en cours de route.

        Sous le doigt, chaque arête suit SON pan — elle se peint juste après
        lui, et rien ne peut se glisser entre les deux. Au repos, elle entrait
        dans le classement avec ses propres contraintes, et le lien qui la
        rattache à son pan n'était qu'une flèche de plus dans le graphe : dès
        qu'elle se trouvait prise dans une ronde (trois faces qui se
        recouvrent en cercle), il fallait trancher, et le dénouement la
        posait AVANT son pan — qui la repeignait aussitôt. Mesuré : deux
        cent dix-sept arêtes perdues sur quatre-vingt-dix angles, contre zéro
        sous le doigt.

        On applique donc la même règle dans les deux états. Elle ne coûte
        rien à l'ordre des PANS — le pas d'un rang étant deux fois l'écart
        qu'on ajoute, un pan qui passe après le nôtre passe encore après son
        arête — et le modèle cesse de changer de dessin quand on lâche.
      */
      const rangPan = new Map<number, number>();
      for (const g of groupe) {
        if (g.pan !== undefined) rangPan.set(g.pan, g.depth);
      }
      for (const g of groupe) {
        if (g.bord === undefined) continue;
        const d = rangPan.get(g.bord);
        if (d !== undefined) g.depth = d + pas / 2;
      }
      continue;
    }
    const aplats = groupe.filter((g) => g.proj.length >= 3 && g.pan !== undefined);
    if (aplats.length < 2) continue;
    const pas = Math.max(1e-6, (haut - bas) / (aplats.length + 1));
    /** Profondeur attribuée à chaque pan : ses arêtes la reprennent. */
    const rang = new Map<number, number>();
    // La règle du pan qui masque sa pièce vaut aussi sous le doigt : elle ne
    // coûte rien — c'est une flèche, pas un test au pixel.
    ordreLocal(aplats, masques(aplats)).forEach((g, k) => {
      g.depth = bas + k * pas;
      if (g.pan !== undefined) rang.set(g.pan, g.depth);
    });
    for (const g of groupe) {
      if (g.bord === undefined) continue;
      const d = rang.get(g.bord);
      // Juste APRÈS son pan : elle le borde, elle ne se laisse pas repeindre
      // par lui.
      if (d !== undefined) g.depth = d + pas / 2;
    }
  }
}

/** Le point est-il dans ce polygone d'écran ? */
function dansPoly(
  pt: { sx: number; sy: number },
  poly: { sx: number; sy: number }[],
): boolean {
  let dedans = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    if (
      poly[i].sy > pt.sy !== poly[j].sy > pt.sy &&
      pt.sx <
        ((poly[j].sx - poly[i].sx) * (pt.sy - poly[i].sy)) /
          (poly[j].sy - poly[i].sy) +
          poly[i].sx
    ) {
      dedans = !dedans;
    }
  }
  return dedans;
}

/**
 * La profondeur du plan de cette face au point donné. La projection étant
 * orthographique, elle s'interpole linéairement : trois sommets suffisent.
 */
function profondeurAu(
  proj: { sx: number; sy: number; depth: number }[],
  pt: { sx: number; sy: number },
): number | null {
  /*
    UN TRAIT AUSSI A UNE PROFONDEUR.

    Les trois quarts des faces d'un meuble sont ses arêtes, et un segment n'a
    pas d'aire : le tri ne pouvait rien en dire, et celles du dos passaient
    par-dessus l'avant — le meuble paraissait transparent. On interpole donc
    le long du segment, comme on interpole dans un triangle.
  */
  if (proj.length === 2) {
    const [a, b] = proj;
    const ex = b.sx - a.sx;
    const ey = b.sy - a.sy;
    const l2 = ex * ex + ey * ey;
    if (l2 < 1e-9) return a.depth;
    const t = Math.max(
      0,
      Math.min(1, ((pt.sx - a.sx) * ex + (pt.sy - a.sy) * ey) / l2),
    );
    return a.depth + (b.depth - a.depth) * t;
  }
  for (let i = 1; i + 1 < proj.length; i++) {
    const [a, b, c] = [proj[0], proj[i], proj[i + 1]];
    const det = (b.sy - c.sy) * (a.sx - c.sx) + (c.sx - b.sx) * (a.sy - c.sy);
    if (Math.abs(det) < 1e-9) continue;
    const l1 =
      ((b.sy - c.sy) * (pt.sx - c.sx) + (c.sx - b.sx) * (pt.sy - c.sy)) / det;
    const l2 =
      ((c.sy - a.sy) * (pt.sx - c.sx) + (a.sx - c.sx) * (pt.sy - c.sy)) / det;
    const l3 = 1 - l1 - l2;
    if (l1 < -0.02 || l2 < -0.02 || l3 < -0.02) continue;
    return a.depth * l1 + b.depth * l2 + c.depth * l3;
  }
  return null;
}

/**
 * LA CAMÉRA POSÉE DANS LE LOGEMENT — la vue à hauteur d'homme.
 *
 * Tout le reste de ce fichier travaille en projection ORTHOGRAPHIQUE : les
 * fuyantes restent parallèles, un mur du fond garde la taille d'un mur de
 * devant. C'est ce qu'il faut pour un plan — on y mesure — et c'est
 * exactement ce qu'il ne faut pas pour montrer une pièce à un client : dans
 * une maquette vue de loin, personne ne se projette.
 *
 * Cette projection-ci met l'œil DANS la pièce, à 1,60 m du sol, avec une
 * ouverture d'objectif : les murs s'écartent, le plafond passe au-dessus, et
 * l'on tourne sur soi-même comme dans un jeu. Rien d'autre ne change : les
 * mêmes faces, le même tri du plus lointain au plus proche, les mêmes
 * couleurs.
 *
 * `yaw` est l'azimut du regard (0 = vers les z croissants), `pitch` son
 * inclinaison (positif vers le haut), `fov` l'ouverture verticale en degrés.
 */
export interface PovCamera {
  at: P3;
  yaw: number;
  pitch: number;
  fov: number;
}

/** Distance minimale devant l'œil : en deçà, on coupe. */
const PRES = 0.05;

/**
 * Le repère de l'œil : avant, droite, haut. C'est la seule trigonométrie de
 * l'affaire, et elle se calcule une fois par image.
 */
export function povBase(cam: PovCamera) {
  const cy = Math.cos(cam.yaw);
  const sy = Math.sin(cam.yaw);
  const cp = Math.cos(cam.pitch);
  const sp = Math.sin(cam.pitch);
  /*
    LA DROITE EST −x QUAND ON REGARDE +z — et pas +x, comme on l'écrivait.

    Le plan est une vue de dessus : x vers la droite, z vers le bas de la
    feuille. Qui regarde vers +z sur ce plan — vers le bas de la feuille —
    a −x à sa droite. L'ancien repère mettait +x à droite : la vue à la
    première personne était le MIROIR du plan, la porte à gauche sur la
    mini-carte sortait à droite sous les yeux. C'est le produit vectoriel
    qui tranche : droite = avant × haut, dans un monde où y monte.
  */
  return {
    avant: { x: sy * cp, y: sp, z: cy * cp },
    droite: { x: -cy, y: 0, z: sy },
    haut: { x: -sy * sp, y: cp, z: -cy * sp },
  };
}

/**
 * Projette un point du monde à l'écran, vu de cette caméra.
 *
 * `depth` suit la même convention que la vue orthographique : il CROÎT quand
 * on se rapproche de l'œil, pour que le tri du plus lointain au plus proche
 * ne change pas d'un mode à l'autre.
 */
export function povProjector(
  cam: PovCamera,
  layout: { w: number; h: number },
): (p: P3) => { sx: number; sy: number; depth: number; devant: number } {
  const b = povBase(cam);
  // Focale : la moitié de la hauteur de l'écran divisée par la tangente du
  // demi-angle. C'est la définition même de l'ouverture.
  const f = layout.h / 2 / Math.tan(((cam.fov / 2) * Math.PI) / 180);
  return (p: P3) => {
    const dx = p.x - cam.at.x;
    const dy = p.y - cam.at.y;
    const dz = p.z - cam.at.z;
    const devant = dx * b.avant.x + dy * b.avant.y + dz * b.avant.z;
    const droite = dx * b.droite.x + dy * b.droite.y + dz * b.droite.z;
    const haut = dx * b.haut.x + dy * b.haut.y + dz * b.haut.z;
    const q = Math.max(PRES, devant);
    return {
      sx: layout.w / 2 + (droite / q) * f,
      sy: layout.h / 2 - (haut / q) * f,
      depth: -devant,
      devant,
    };
  };
}

/**
 * COUPE AU RAS DE L'ŒIL.
 *
 * Une face traversée par le plan de l'œil — le sol sous nos pieds, le mur
 * qu'on frôle — a des sommets devant ET derrière. Les projeter tous
 * donnerait un polygone retourné, qui barre l'écran. On découpe donc la
 * face contre ce plan, comme on taillerait une planche : les sommets de
 * devant sont gardés, et l'on ajoute le point de passage sur chaque arête
 * qui traverse.
 */
export function coupeDevant(pts: P3[], cam: PovCamera): P3[] {
  const b = povBase(cam);
  const devant = (p: P3) =>
    (p.x - cam.at.x) * b.avant.x +
    (p.y - cam.at.y) * b.avant.y +
    (p.z - cam.at.z) * b.avant.z;
  /*
    UN TRAIT SE TAILLE AUSSI — et ce n'est pas un détail.

    On ne coupait que les contours fermés : les ARÊTES, elles, partaient
    telles quelles. Une arête de mur qui traverse le plan de l'œil projette
    alors un point de l'autre côté de l'infini, et le trait barre l'écran en
    diagonale. L'audit en a compté quarante-cinq mille sur un tour d'horizon.

    Un segment se traite comme une ligne OUVERTE : on ne referme pas la
    boucle, sinon on invente une arête de retour qui n'existe pas.
  */
  if (pts.length === 2) {
    const [p, q] = pts;
    const dp = devant(p) - PRES;
    const dq = devant(q) - PRES;
    if (dp < 0 && dq < 0) return [];
    if (dp >= 0 && dq >= 0) return pts;
    const t = dp / (dp - dq);
    const coupe: P3 = {
      x: p.x + (q.x - p.x) * t,
      y: p.y + (q.y - p.y) * t,
      z: p.z + (q.z - p.z) * t,
    };
    return dp >= 0 ? [p, coupe] : [coupe, q];
  }
  const sortie: P3[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const c = pts[(i + 1) % pts.length];
    const da = devant(a) - PRES;
    const dc = devant(c) - PRES;
    if (da >= 0) sortie.push(a);
    if (da >= 0 !== dc >= 0) {
      const t = da / (da - dc);
      sortie.push({
        x: a.x + (c.x - a.x) * t,
        y: a.y + (c.y - a.y) * t,
        z: a.z + (c.z - a.z) * t,
      });
    }
  }
  return sortie;
}

/**
 * La face tourne-t-elle le dos à CE POINT DE VUE ?
 *
 * En orthographique, une seule direction de regard suffit pour toute la
 * scène. De l'intérieur d'une pièce, non : le mur de gauche et celui de
 * droite se regardent, et c'est la position de l'œil qui dit lequel des deux
 * nous montre sa face.
 */
/**
 * NE GARDER QU'UN MUR — la règle de la visite guidée.
 *
 * On présente un mur : les autres sortent du champ, avec leurs menuiseries
 * et l'appareillage qui y est plaqué. Tout ce qui n'appartient à aucun mur
 * — le sol, le mobilier, le plafond — reste : c'est ce qui dit dans quelle
 * pièce on se tient, et un pan de maçonnerie seul dans le vide ne se
 * comprend plus.
 *
 * Sans mur désigné, rien n'est retiré.
 */
export function visibleAvecLeMur(
  face: Face3D,
  focusWallId: string | null | undefined,
): boolean {
  return !focusWallId || !face.wallId || face.wallId === focusWallId;
}

export function dosTourne(face: Face3D, oeil: P3): boolean {
  const n = face.normal;
  if (!n) return false;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const p of face.pts) {
    cx += p.x;
    cy += p.y;
    cz += p.z;
  }
  const k = face.pts.length || 1;
  const vers =
    (cx / k - oeil.x) * n.x + (cy / k - oeil.y) * n.y + (cz / k - oeil.z) * n.z;
  return vers >= 0;
}

export function roomRanks(rooms: SceneRoom[], cam: CameraTrig): Map<string, number> {
  const cle = (r: SceneRoom) =>
    (r.centroid.x * cam.st + r.centroid.z * cam.ct) * cam.sp;
  return new Map(
    [...rooms]
      .sort((a, b) => cle(a) - cle(b))
      .map((r, i) => [r.roomId, i] as [string, number]),
  );
}

export function isHiddenFace(face: Face3D, cam: CameraTrig): boolean {
  const vers = (v: P3) =>
    v.x * cam.st * cam.sp + v.y * cam.cp + v.z * cam.ct * cam.sp;
  // Posé sur la face cachée d'un mur : le mur le masque, quoi qu'en dise le
  // tri en profondeur.
  if (face.facing && vers(face.facing) <= 0) return true;
  const n = face.normal;
  if (!n) return false;
  return vers(n) <= 0;
}

/**
 * Opacité d'une face extérieure de mur, selon l'angle de vue.
 *
 * Un mur vu de champ ne cache rien : il reste plein. Plus il nous fait
 * face, plus il masque la pièce, et plus il s'efface — jusqu'à 15 %, de
 * quoi garder l'arête qui dit où il est. Le passage est progressif : un
 * mur qui disparaîtrait d'un coup ferait sauter le dessin à chaque degré
 * de rotation.
 */
export function cutawayOpacity(
  n: P3,
  cam: CameraTrig,
  /**
   * CE QUE CE PAN CACHE — la liste que `masquesDeScene` en donne.
   *
   * Relevé de chantier, cinq fois, capture et vidéo à l'appui : « le mur se
   * place sur le lavabo », « en relâché comme au toucher ». Le classement
   * n'y était pour rien, et c'est ce qui rendait le défaut introuvable : ces
   * murs-là sont VRAIMENT entre l'œil et le meuble, et le tri a raison de
   * les peindre en dernier. C'est l'écorché qui aurait dû les effacer.
   *
   * Il ne regardait que l'ANGLE : « un mur vu de champ ne cache rien, il
   * reste plein ». C'est vrai d'un mur vu de champ au milieu de nulle part ;
   * c'est faux du mur vu de champ qui coupe justement le lavabo. Sur les
   * trois salles d'eau du banc, deux mille trois cent soixante-six prises de
   * vue montraient un pan extérieur opaque posé devant un meuble.
   *
   * La règle devient : un mur vu de champ ne cache rien — SAUF quand il
   * cache vraiment quelque chose. Alors il se voile FRANCHEMENT, sans
   * dégradé : ce qu'il masque ne se découvre pas à moitié.
   *
   * Et la bascule ne clignote pas. Ce qu'un pan masque ne dépend pas de
   * l'angle (c'est de la géométrie, calculée une fois par scène) ; seul le
   * `vers > 0` bascule, et il bascule quand le mur est vu exactement de
   * champ — c'est-à-dire quand il n'a aucune largeur à l'écran.
   */
  cache?: readonly string[],
): number {
  const vers = n.x * cam.st * cam.sp + n.y * cam.cp + n.z * cam.ct * cam.sp;
  if (vers > 0 && cache && cache.length > 0) return 1 - 0.85;
  if (vers <= SEUIL_ECORCHE) return 1;
  const t = Math.min(1, (vers - SEUIL_ECORCHE) / 0.45);
  // Lissage cubique : ni marche, ni rampe linéaire visible.
  const doux = t * t * (3 - 2 * t);
  return 1 - 0.85 * doux;
}

/** Couleurs neutres du rendu (l'app suit son thème, le PDF le sien). */
export interface ScenePalette {
  floor: string;
  floorStroke: string;
  wall: string;
  /**
   * LA FACE D'UN MUR CÔTÉ PIÈCE, quand ni peinture ni relevé ne la teinte.
   * Absente, `wall`. Relevé du patron : « les murs intérieurs, en visite et
   * en 3D, sont de base trop gris — donne-leur un ton plus beige ».
   */
  wallInside?: string;
  wallStroke: string;
  wallTop: string;
  wallTopStroke: string;
  /**
   * LE HAUT DES MURS À L'ENCRE DU PLAN — demande du patron (30/12/2026) :
   * « le haut des murs en noir […] pour avoir une référence du plan 2D quand
   * on est en vue du dessus ». Seulement l'arase : l'appui d'une fenêtre, le
   * dessous d'un linteau gardent la couleur du mur. Absente, l'arase aussi.
   */
  arase?: string;
  /** Les plinthes : la laque des portes et des fenêtres. Absente, la teinte des murs. */
  plinthe?: string;
  opening: string;
  door: string;
  window: string;
  /** Baie libre ou porte ouverte : un vide, tracé en pointillé. */
  passage: string;
  object: string;
  objectTop: string;
  objectStroke: string;
}

export interface SceneOptions {
  palette: ScenePalette;
  /**
   * Les vraies images du relevé sur les murs et le sol (voir `habillage`).
   * Par défaut, dès qu'il y en a ; `false` les éteint.
   */
  habillage?: boolean;
  /** Portes et fenêtres teintées. */
  colorOpenings?: boolean;
  /** Sol visible (surface de la pièce). */
  showSurfaces?: boolean;
  /**
   * Le sol (et l'ombre de contact des meubles), à part des surfaces : voir
   * `showSol` dans le magasin. Absent, il suit `showSurfaces`, comme avant.
   */
  showSol?: boolean;
  /** Couleurs et textures relevées pendant le scan. */
  showTextures?: boolean;
  /** Relevé du sol par pièce, indexé par identifiant de pièce. */
  floors?: Record<string, FloorData | null | undefined>;
  /** Pièces du scan, avec les murs qui bordent chacune. */
  rooms?: RoomShape[];
  /**
   * LA MATIÈRE DU SOL, pièce par pièce — relevé du patron : « revoir aussi
   * le sol et murs pour un réalisme profond ». Parquet dans les pièces
   * sèches, carrelage dans les pièces d'eau : c'est l'appelant qui tranche
   * (il connaît les NOMS des pièces), la scène dessine.
   */
  matieres?: Record<string, 'parquet' | 'carrelage' | undefined>;
  /**
   * LA PEINTURE CHOISIE, pièce par pièce — teinte déjà résolue en hexa.
   *
   * Chaque FACE de mur prend la peinture de la pièce qu'elle regarde : un
   * refend borde deux pièces, et peindre le mur entier ferait déborder le
   * vert d'eau du séjour dans la chambre. La face extérieure d'un mur de
   * façade ne regarde aucune pièce, elle reste au blanc du dessin.
   *
   * Elle l'emporte sur la couleur relevée : le relevé dit ce qui EST, la
   * peinture dit ce qu'on PROJETTE, et quand on vient de choisir une teinte
   * on veut la voir — c'est la seule raison pour laquelle on l'a choisie.
   */
  peintures?: Record<string, string | undefined>;
  /**
   * LE SOL CHOISI, pièce par pièce (`ui/habillage`) : sa teinte, et le
   * dessin de ses joints. Il passe devant la matière devinée par le nom.
   */
  sols?: Record<string, { hex: string; motif?: 'parquet' | 'carrelage' | null } | undefined>;
  /**
   * LES MURS D'ACCENT : pièce → mur → teinte. La face d'un mur qui regarde
   * cette pièce prend cette teinte plutôt que celle de la pièce.
   */
  accents?: Record<string, Record<string, string> | undefined>;
  /**
   * LES PIÈCES QUI ONT DES PLINTHES (voir `plinthes` et `plinthesDesPieces`).
   * Absent : aucune. Seule la carte graphique les demande (3D et visite) ; le
   * canevas et les documents n'en portent pas.
   */
  plinthes?: Record<string, boolean>;
  /**
   * LE LOGEMENT ENTIER, quand la scène ne montre qu'une pièce (« Décorer ») :
   * de quoi savoir ce qu'il y a derrière sa porte (voir `seuils`).
   */
  autour?: { walls: WallSeg[]; rooms: SceneOptions['rooms'] };
  /**
   * LES PLAFONDS DES PIÈCES — pour l'exploration à la première personne.
   *
   * La maquette se regarde d'en haut : un plafond n'y aurait aucun sens, il
   * cacherait tout. Mais dès qu'on se tient DANS le logement, à hauteur
   * d'œil, il en faut un : sans lui, on voit le vide par-dessus les murs, et
   * la pièce se lit comme un décor de théâtre ouvert sur le ciel. Leur
   * normale regarde le sol, si bien qu'une maquette vue d'en haut ne les
   * dessine de toute façon jamais.
   */
  plafonds?: boolean;
  /** Appareillage électrique posé sur les faces de murs. */
  fixtures?: Fixture[];
  /**
   * LE PLAFOND : points lumineux, détection, ventilation.
   *
   * Le plan le portait, le dossier imprimé aussi, la 3D non : on équipait
   * un plafond, on basculait en 3D pour montrer à un client, et tout avait
   * disparu. Ils se posent à la hauteur du plafond de LEUR pièce — un
   * logement n'a pas partout la même hauteur sous plafond.
   */
  ceiling?: CeilingFixture[];
  /**
   * LES GAINES, en volume.
   *
   * Le plan les montrait en tireté, la 3D pas du tout : on préparait un
   * chantier sur un modèle qui ne disait pas où passe le conduit. Ce sont
   * des TUBES — de quoi lire un cheminement sans le déduire. Avec sa pose
   * (`TraceGaine`), le tube monte du tableau, court sous le plafond et
   * retombe le long du mur ; sans elle, il court dans la chape et remonte
   * à l'appareil, comme avant.
   */
  routes?: TraceGaine[];
  /** Hauteur de l'appareil desservi par chaque gaine, pour la remontée. */
  routeHeights?: Record<string, number>;
  /**
   * Rendu allégé pendant un geste : les pans ne sont plus découpés en bandes,
   * ce qui divise le nombre de polygones par cinq. Le volume reste complet,
   * contours compris — seule la finesse du tri en profondeur baisse, et le
   * rendu exact revient dès que le doigt se lève.
   */
  coarse?: boolean;
}

/** Décalage de la lumière par rapport à l'azimut de la caméra (35°). */
const LIGHT_COS = Math.cos((35 * Math.PI) / 180);
const LIGHT_SIN = Math.sin((35 * Math.PI) / 180);

/** Découpe des pans : au-delà, le tri « du peintre » devient faux localement. */
const STEP = 0.6;
/** Mode « geste » : pans d'un seul tenant, pour tenir 60 images par seconde. */
const COARSE_STEP = 1e6;
/** Nombre maximum de rangées de texels rendues sur un mur. */
const MAX_TEX_ROWS = 4;
/** Ce qui se pose forcément par terre : rien de tout ça ne se suspend. */
const POSE_AU_SOL =
  /bed|sofa|couch|table|desk|chair|stool|refrigerator|fridge|stove|oven|dishwasher|washer|dryer|toilet|bathtub|shower|storage|cabinet|wardrobe|plant/i;

/** Épaisseur d'une plaque d'appareillage (8 mm), et côté d'un mécanisme. */
const PLAQUE_EP = 0.008;
const MECANISME = 0.045;

const lerp2 = (P: Pt, Q: Pt, t: number): Pt => ({
  x: P.x + (Q.x - P.x) * t,
  z: P.z + (Q.z - P.z) * t,
});

/** Normale sortante d'un pan p→q, avec la convention de `vquad`. */
const outwardOf = (p: Pt, q: Pt): P3 => {
  const dx = q.x - p.x;
  const dz = q.z - p.z;
  const len = Math.hypot(dx, dz) || 1;
  return { x: -dz / len, y: 0, z: dx / len };
};

/** L'abscisse `t` du trait d'un mur, reportée d'équerre sur un de ses nus (voir `pushWallBlock`). */
const auNu = (axe: { a: Pt; b: Pt } | undefined, A: Pt, B: Pt, t: number): Pt => {
  if (!axe) return lerp2(A, B, t);
  const { a, b } = axe;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  // Aux deux bouts, le coin du nu — le bon, même quand la face se lit de B vers A :
  // une plinthe barrait la porte posée jusqu'au bout d'un morceau de mur.
  if (t <= 1e-6 || t >= 1 - 1e-6) return lerp2(A, B, (B.x - A.x) * dx + (B.z - A.z) * dz < 0 ? 1 - t : t);
  const l2 = dx * dx + dz * dz;
  if (l2 < 1e-12) return lerp2(A, B, t);
  const sA = ((A.x - a.x) * dx + (A.z - a.z) * dz) / l2;
  const sB = ((B.x - a.x) * dx + (B.z - a.z) * dz) / l2;
  if (Math.abs(sB - sA) < 1e-9) return lerp2(A, B, t);
  return lerp2(A, B, Math.max(0, Math.min(1, (t - sA) / (sB - sA))));
};

const lerp3 = (p: Pt, r: Pt, s: number) => ({ x: p.x + (r.x - p.x) * s, z: p.z + (r.z - p.z) * s });

/** Le vitrage carré d'un hublot, ramené à l'ovale inscrit (coins dans l'ordre de `vquad`). */
const enRond = (c: P3[]): P3[] => {
  if (c.length !== 4) return c;
  const n = 4 * FACETTES_DU_QUART;
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    const s = 0.5 + 0.5 * Math.cos(t);
    return { ...lerp3(c[0], c[1], s), y: c[0].y + (c[2].y - c[0].y) * (0.5 + 0.5 * Math.sin(t)) };
  });
};

/** Le nombre de côtés d'un quart de hublot : le cercle se lit rond à 28 facettes. */
const FACETTES_DU_QUART = 7;

/** Ouverture rattachée à un mur, en fraction de longueur et en hauteur. */
export interface WallHole {
  seg: WallSeg;
  t0: number;
  t1: number;
  y0: number;
  y1: number;
  /**
   * Percé dans un mur CONFONDU avec celui de l'ouverture : le trou s'y fait,
   * mais le seuil, le dormant et le vantail ne se posent qu'une fois, sur le
   * mur principal.
   */
  secondaire?: boolean;
  /**
   * SA VRAIE LARGEUR, quand elle passe d'un morceau du mur au suivant : la
   * menuiserie s'y pose d'un bord à l'autre, au lieu de s'arrêter à la coupe.
   */
  tout?: { t0: number; t1: number };
  /**
   * LE MORCEAU D'À CÔTÉ de la même baie : son seuil et sa vitre s'y
   * dessinent, mais sa menuiserie en volume, entière, est déjà posée.
   */
  suite?: boolean;
}

/**
 * Rattache chaque porte/fenêtre au mur qui la porte.
 *
 * RoomPlan livre les ouvertures comme des surfaces indépendantes, posées dans
 * le plan de leur mur mais sans lien avec lui. Sans ce rattachement, on ne
 * peut que les poser PAR-DESSUS le mur — et c'est exactement ce qui les
 * faisait passer devant ou derrière selon l'angle de vue.
 *
 * La clé `used:<id>` marque les ouvertures effectivement rattachées.
 */
export function assignOpenings(
  walls: WallSeg[],
  openings: WallSeg[],
  floorY: number,
): Map<string, WallHole[]> {
  const out = new Map<string, WallHole[]>();
  for (const o of openings) {
    const od = { x: o.b.x - o.a.x, z: o.b.z - o.a.z };
    const ol = Math.hypot(od.x, od.z) || 1;
    const ou = { x: od.x / ol, z: od.z / ol };
    const mid = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };

    /*
      LA PIÈCE DÉPARTAGE, ELLE N'EXCLUT PAS.

      Le filtre était éliminatoire : tout mur dont la pièce différait de
      celle de l'ouverture était écarté d'emblée. Une baie sans `roomId` —
      un scan d'avant la détection des pièces, une ouverture ajoutée à la
      main — ne trouvait alors AUCUN mur, disparaissait du modèle 3D et de
      la feuille d'élévation, pendant que le plan 2D continuait de la
      dessiner. La porte était sur le plan et absente du mur vu de face,
      sans que rien ne le signale.

      La pièce reste ce qui tranche quand deux murs se superposent — une
      porte de palier ne doit pas percer la cloison du voisin — mais elle ne
      décide plus seule qu'il n'y a pas de mur du tout : à égalité de
      géométrie, le mur de sa pièce gagne ; sinon, le plus proche fait
      l'affaire.
    */
    let best: { wall: WallSeg; dist: number; sienne: boolean } | null = null;
    for (const w of walls) {
      const wd = { x: w.b.x - w.a.x, z: w.b.z - w.a.z };
      const wl = Math.hypot(wd.x, wd.z) || 1;
      // Parallèle à moins de ~25°, et posée à même le mur.
      if (Math.abs((wd.x * ou.x + wd.z * ou.z) / wl) < 0.9) continue;
      const { dist } = pointOnSeg(mid, w.a, w.b);
      if (dist > 0.6) continue;
      const sienne = roomOf(w) === roomOf(o);
      /*
        « À ÉGALITÉ » VEUT DIRE À ÉGALITÉ — enquête 3D : le mur de sa pièce
        l'emportait jusqu'à 60 cm sur un mur nettement plus proche. Une porte
        posée sur une cloison, relevée depuis un placard de 50 cm, perçait le
        fond du placard et laissait la cloison murée. Le mur de sa pièce
        départage deux murs confondus (à 3 cm près), pas davantage.
      */
      const mieux =
        !best ||
        dist < best.dist - 0.03 ||
        (Math.abs(dist - best.dist) <= 0.03 && sienne && !best.sienne);
      if (mieux) best = { wall: w, dist, sienne };
    }
    if (!best) continue;

    /*
      ET TOUS LES MURS CONFONDUS AVEC LUI — revues « Sophie » et « Théo » :
      deux murs posés l'un sur l'autre (deux pièces glissées l'une contre
      l'autre, un plan d'avant la soudure) ; un seul se perçait, et la porte
      restait murée en 3D pendant que la visite la traversait.

      « CONFONDUS » : LEURS ÉPAISSEURS SE MORDENT — un balcon tracé contre la
      façade a son propre mur, à sept centimètres de l'autre ; vue du séjour,
      la porte-fenêtre était murée. Deux murs qui se touchent seulement (un
      doublage, le fond d'un placard) restent deux murs.
    */
    const b0 = best.wall;
    const lb = Math.hypot(b0.b.x - b0.a.x, b0.b.z - b0.a.z) || 1;
    const ub = { x: (b0.b.x - b0.a.x) / lb, z: (b0.b.z - b0.a.z) / lb };
    const surSaLigne = (x: WallSeg, q: Pt) =>
      Math.abs((q.x - b0.a.x) * ub.z - (q.z - b0.a.z) * ub.x) < Math.max(0.03, (epaisseurDe(b0) + epaisseurDe(x)) / 2 - 0.03);
    const cibles = [b0, ...walls.filter(
      (x) =>
        x !== b0 && x.type === 'wall' && surSaLigne(x, x.a) && surSaLigne(x, x.b) && pointOnSeg(mid, x.a, x.b).dist < Math.max(0.6, ol / 2),
    )];
    let pose = false;
    const principal = (p: Pt) => ((p.x - b0.a.x) * ub.x + (p.z - b0.a.z) * ub.z) / lb;
    let [tout0, tout1] = [Infinity, -Infinity];
    for (const w of cibles) {
      const wd = { x: w.b.x - w.a.x, z: w.b.z - w.a.z };
      const wl2 = wd.x * wd.x + wd.z * wd.z || 1;
      const along = (p: Pt) =>
        ((p.x - w.a.x) * wd.x + (p.z - w.a.z) * wd.z) / wl2;
      const ta = along(o.a);
      const tb = along(o.b);
      const t0 = Math.max(0, Math.min(ta, tb));
      const t1 = Math.min(1, Math.max(ta, tb));
      if (t1 - t0 < 1e-3) continue;
      const y0 = Math.max(0, o.yCenter - o.height / 2 - floorY);
      const y1 = Math.min(w.height, y0 + o.height);
      if (y1 - y0 < 1e-3) continue;

      const [k0, k1] = [t0, t1].map((t) => principal({ x: w.a.x + wd.x * t, z: w.a.z + wd.z * t })).sort((x, y) => x - y);
      // Bout à bout avec ce qui est déjà posé : la même baie continue. Par-dessus : un mur confondu.
      const suite = w !== b0 && out.get(b0.id)?.some((h) => h.seg === o) && Math.min(k1, tout1) - Math.max(k0, tout0) < 0.01 / lb;
      const list = out.get(w.id) ?? [];
      list.push({ seg: o, t0, t1, y0, y1, ...(w === b0 ? {} : suite ? { suite: true } : { secondaire: true }) });
      out.set(w.id, list);
      pose = true;
      if (w === b0 || suite) [tout0, tout1] = [Math.min(tout0, k0), Math.max(tout1, k1)];
    }
    const sien = out.get(b0.id)?.find((h) => h.seg === o);
    if (sien && (tout0 < sien.t0 - 1e-3 || tout1 > sien.t1 + 1e-3)) sien.tout = { t0: tout0, t1: tout1 };
    if (pose) out.set(`used:${o.id}`, []);
  }
  return out;
}

/** Un morceau plein de mur : trumeau, linteau ou allège. */
export interface WallPanel {
  t0: number;
  t1: number;
  y0: number;
  y1: number;
  /**
   * LES CHANTS QUI SE VOIENT, à chaque bout du panneau : les tranches de
   * hauteur [bas, haut] où son bout borde le vide (un tableau de baie, le
   * bout du mur). Absent : tout le bout. Un tableau vide : aucun chant.
   *
   * Relevé du patron, sur la maquette : « on voit encore des traits
   * verticaux autour des ouvrants ; on doit avoir un mur continu et une
   * fenêtre posée dessus ». Chaque morceau d'un mur percé — trumeau,
   * allège, linteau — dessinait ses deux bouts sur toute sa hauteur, y
   * compris là où il touche son voisin, DANS l'épaisseur du mur : au-dessus
   * et au-dessous de chaque fenêtre, sur toute la hauteur du trumeau. À
   * travers les murs voilés de la maquette, ces faces enfouies se lisaient
   * comme des traits de haut en bas. Ne restent que les vrais tableaux.
   */
  chants?: { debut?: [number, number][]; fin?: [number, number][] };
}

/**
 * Découpe un mur autour de ses ouvertures. Le mur ne se construit JAMAIS
 * dans le vide laissé par une porte : à gauche et à droite un trumeau pleine
 * hauteur, au-dessus un linteau, en dessous une allège s'il y en a une.
 * Deux ouvertures qui se chevauchent sont fusionnées plutôt que superposées.
 */
export function wallPanels(holes: WallHole[], height: number): WallPanel[] {
  if (holes.length === 0) return [{ t0: 0, t1: 1, y0: 0, y1: height }];
  // Les trous effectivement percés : triés, rognés là où ils se chevauchent.
  const trous: { t0: number; t1: number; vide: [number, number] }[] = [];
  let cursor = 0;
  for (const hole of [...holes].sort((a, b) => a.t0 - b.t0)) {
    const t0 = Math.max(cursor, hole.t0);
    const t1 = Math.max(t0, Math.min(1, hole.t1));
    if (t1 - t0 < 1e-4) continue;
    trous.push({ t0, t1, vide: [Math.max(0, hole.y0), Math.min(height, hole.y1)] });
    cursor = t1;
  }
  const out: WallPanel[] = [];
  cursor = 0;
  trous.forEach((trou, k) => {
    const { t0, t1, vide } = trou;
    const avant = trous[k - 1];
    const apres = trous[k + 1];
    /** La baie d'avant touche celle-ci, sans trumeau entre elles. */
    const jointeAvant = !!avant && t0 - avant.t1 <= 1e-4;
    const jointeApres = !!apres && apres.t0 - t1 <= 1e-4;
    if (t0 - cursor > 1e-4) {
      out.push({
        t0: cursor,
        t1: t0,
        y0: 0,
        y1: height,
        // Le trumeau ne montre son bout que face au vide des baies qui le bordent.
        chants: { ...(avant ? { debut: [avant.vide] } : {}), fin: [vide] },
      });
    }
    /*
      L'allège et le linteau touchent le trumeau de chaque côté : leurs bouts
      sont enfouis — sauf au bout du mur (tout le bout), ou contre la baie
      d'à côté quand deux baies se touchent sans trumeau entre elles : leur
      bout borde alors le vide de la voisine (enquête 3D : une porte suivie
      d'une fenêtre laissait l'allège ouverte, on voyait au travers du mur).
    */
    const debut: [number, number][] | undefined = t0 < 1e-4 ? undefined : jointeAvant ? [avant!.vide] : [];
    const fin: [number, number][] | undefined = t1 > 1 - 1e-4 ? undefined : jointeApres ? [apres!.vide] : [];
    if (vide[0] > 1e-3) out.push({ t0, t1, y0: 0, y1: vide[0], chants: { debut, fin } });
    if (vide[1] < height - 1e-3) {
      out.push({ t0, t1, y0: vide[1], y1: height, chants: { debut, fin } });
    }
    cursor = t1;
  });
  if (cursor < 1 - 1e-4) {
    const dernier = trous[trous.length - 1];
    out.push({ t0: cursor, t1: 1, y0: 0, y1: height, ...(dernier ? { chants: { debut: [dernier.vide] } } : {}) });
  }
  return out;
}

const vquad = (p: Pt, q: Pt, yb: number, yt: number): P3[] => [
  { x: p.x, y: yb, z: p.z },
  { x: q.x, y: yb, z: q.z },
  { x: q.x, y: yt, z: q.z },
  { x: p.x, y: yt, z: p.z },
];

/**
 * Ombrage d'un pan vertical selon l'angle de vue : les faces tournées vers
 * la caméra sont claires, celles de profil s'assombrissent. `ct`/`st` sont
 * le cosinus et le sinus de l'azimut de la caméra.
 */
export function shadeFill(face: Face3D, ct: number, st: number): string | null {
  if (!face.shade || !face.fill) return face.fill;
  let nx: number;
  let nz: number;
  if (face.normal) {
    nx = face.normal.x;
    nz = face.normal.z;
  } else {
    const a = face.pts[0];
    const b = face.pts[1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    nx = -dz / len;
    nz = dx / len;
  }
  // Lumière DÉCALÉE de la caméra (35°). Éclairée dans l'axe du regard, deux
  // faces symétriques par rapport à celui-ci reçoivent exactement la même
  // teinte : l'arête entre elles s'efface et le meuble paraît amputé d'un
  // flanc. Le décalage garantit que deux faces voisines diffèrent toujours.
  const lx = st * LIGHT_COS + ct * LIGHT_SIN;
  const lz = ct * LIGHT_COS - st * LIGHT_SIN;
  const facing = (nx * lx + nz * lz + 1) / 2;
  return face.captured
    ? mixHex(
        mixHex(face.fill, '#3B424E', 0.34),
        mixHex(face.fill, '#FFFFFF', 0.24),
        facing,
      )
    : /*
         L'OMBRE TIRE SUR LE BRUN, PAS SUR LE BLEU.

         Le côté sombre d'un mur empruntait un gris bleuté — la couleur
         d'une ombre au néon. Dans une pièce éclairée par le jour, une ombre
         garde la chaleur de ce qu'elle assombrit. C'est le même calcul, à
         une teinte près, et c'est ce qui fait passer le rendu du dessin
         technique à la maquette.
      */
      mixHex(
        mixHex(face.fill, '#A08D74', 0.38),
        mixHex(face.fill, '#FFFFFF', 0.34),
        facing,
      );
}

/** Une pièce telle que la scène l'a rendue : de quoi poser cotes et semis. */
export interface SceneRoom {
  roomId: string;
  /** Contour et aire du sol, si la pièce en a un. */
  surface: RoomSurface | null;
  /** Centre de la pièce. */
  centroid: Pt;
  /** Où poser le cartouche : au large, jamais dans un mur. */
  labelAt: Pt;
  /** Couleur de fond du sol effectivement employée. */
  floorFill: string;
}

export interface Scene {
  faces: Face3D[];
  /** Une entrée par pièce du scan. */
  rooms: SceneRoom[];
  /**
   * Chaque meuble À SA PLACE — recalé hors de la maçonnerie, posé au sol :
   * exactement là où ses faces sont dessinées. La carte graphique y pose le
   * vrai modèle (voir `modeles3d`).
   */
  meubles?: PoseDeMeuble[];
  /**
   * Chaque appareil À SA PLACE — la plaque au nu de son mur, le luminaire au
   * nu du plafond. La carte graphique y pose le vrai modèle, comme pour les
   * meubles (voir `appareils3d`).
   */
  appareils?: PoseDAppareil[];
  /** Les garde-corps et les volets, fabriqués et posés, prêts pour la carte graphique. */
  ouvrages?: GroupeLocal[];
}

/**
 * Cadrage d'une scène : centre et rayon englobants.
 *
 * Le centre vient de la BOÎTE englobante, pas de la moyenne des points : la
 * moyenne dépend du nombre de sommets, donc du découpage en bandes, et le
 * modèle sauterait au moment où le rendu passe en mode geste. La boîte, elle,
 * ne dépend que des extrémités — identique dans les deux modes. La vue de
 * l'app et le PDF partagent ce calcul, donc le même cadrage.
 */
export function sceneFraming(faces: Face3D[]): {
  center: P3;
  radius3d: number;
} {
  let lo = { x: Infinity, y: Infinity, z: Infinity };
  let hi = { x: -Infinity, y: -Infinity, z: -Infinity };
  let n = 0;
  for (const f of faces) {
    for (const p of f.pts) {
      n++;
      lo = { x: Math.min(lo.x, p.x), y: Math.min(lo.y, p.y), z: Math.min(lo.z, p.z) };
      hi = { x: Math.max(hi.x, p.x), y: Math.max(hi.y, p.y), z: Math.max(hi.z, p.z) };
    }
  }
  if (n === 0) return { center: { x: 0, y: 0, z: 0 }, radius3d: 1 };
  const center = {
    x: (lo.x + hi.x) / 2,
    y: (lo.y + hi.y) / 2,
    z: (lo.z + hi.z) / 2,
  };
  const radius3d = Math.max(
    0.5,
    Math.hypot(hi.x - center.x, hi.y - center.y, hi.z - center.z),
  );
  return { center, radius3d };
}

/**
 * UN SEGMENT, GARDÉ LÀ OÙ IL EST DANS LA PIÈCE.
 *
 * Les joints du parquet et du carrelage traversent la boîte englobante ;
 * dans une pièce en L, la moitié serait dans la pièce d'à côté. On coupe le
 * segment aux bords du contour et l'on ne garde que les tronçons dont le
 * MILIEU est dedans — la règle robuste pour un polygone quelconque.
 */
function clipAuContour(a: Pt, b: Pt, poly: Pt[]): [Pt, Pt][] {
  const ts = [0, 1];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const ex = q.x - p.x;
    const ez = q.z - p.z;
    const den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-12) continue;
    const t = ((p.x - a.x) * ez - (p.z - a.z) * ex) / den;
    const u = ((p.x - a.x) * dz - (p.z - a.z) * dx) / den;
    if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t);
  }
  ts.sort((x, y) => x - y);
  const out: [Pt, Pt][] = [];
  for (let i = 0; i + 1 < ts.length; i++) {
    const t0 = ts[i];
    const t1 = ts[i + 1];
    if (t1 - t0 < 1e-6) continue;
    const milieu = { x: a.x + dx * (t0 + t1) / 2, z: a.z + dz * (t0 + t1) / 2 };
    if (!pointInPolygon(milieu, poly)) continue;
    out.push([
      { x: a.x + dx * t0, z: a.z + dz * t0 },
      { x: a.x + dx * t1, z: a.z + dz * t1 },
    ]);
  }
  return out;
}

/**
 * LES JOINTS D'UN SOL — ce qui fait lire la matière d'un coup d'œil.
 *
 * PARQUET : les lames courent le long de la pièce (pas de 0,22 m), leurs
 * abouts décalés d'une demi-lame un rang sur deux — le calepinage réel.
 * CARRELAGE : la trame carrée de 0,60, dans les deux sens. Les joints sont
 * des ARÊTES (deux points), posées un souffle au-dessus du sol pour passer
 * devant lui au tri — quelques dizaines par pièce, pas des centaines.
 */
function jointsDuSol(
  poly: Pt[],
  matiere: 'parquet' | 'carrelage',
  /** Le sens des lames, quand le RELEVÉ l'a dit ; sinon le grand côté. */
  sens?: 'x' | 'z',
): [Pt, Pt][] {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const q of poly) {
    minX = Math.min(minX, q.x);
    maxX = Math.max(maxX, q.x);
    minZ = Math.min(minZ, q.z);
    maxZ = Math.max(maxZ, q.z);
  }
  const out: [Pt, Pt][] = [];
  if (matiere === 'carrelage') {
    const PAS = 0.6;
    for (let x = minX + PAS; x < maxX; x += PAS) {
      out.push(...clipAuContour({ x, z: minZ }, { x, z: maxZ }, poly));
    }
    for (let z = minZ + PAS; z < maxZ; z += PAS) {
      out.push(...clipAuContour({ x: minX, z }, { x: maxX, z }, poly));
    }
    return out;
  }
  const LAME = 0.22;
  const LONG = 1.35;
  const auLong = sens ? sens === 'x' : maxX - minX >= maxZ - minZ;
  const across = auLong ? maxZ - minZ : maxX - minX;
  let rang = 0;
  for (let d = LAME; d < across; d += LAME, rang++) {
    const a = auLong
      ? { x: minX, z: minZ + d }
      : { x: minX + d, z: minZ };
    const b = auLong
      ? { x: maxX, z: minZ + d }
      : { x: minX + d, z: maxZ };
    out.push(...clipAuContour(a, b, poly));
  }
  // Les abouts, décalés d'une demi-lame un rang sur deux.
  rang = 0;
  for (let d = 0; d < across; d += LAME, rang++) {
    const depart = rang % 2 === 0 ? LONG / 2 : LONG;
    const fin = auLong ? maxX - minX : maxZ - minZ;
    for (let l = depart; l < fin; l += LONG) {
      const a = auLong
        ? { x: minX + l, z: minZ + d }
        : { x: minX + d, z: minZ + l };
      const b = auLong
        ? { x: minX + l, z: minZ + Math.min(d + LAME, across) }
        : { x: minX + Math.min(d + LAME, across), z: minZ + l };
      out.push(...clipAuContour(a, b, poly));
    }
  }
  return out;
}

/** Les teintes de matière : le bois chaud de la maquette, le blanc
 *  d'électroménager, la céramique des sanitaires. */
const TEINTE_MATIERE: Record<string, string> = {
  bois: '#B9905F',
  boisFonce: '#8A6A45',
  tissu: AMBRE_MEUBLE,
  /*
    LA PALETTE DE LA MISE EN AMBIANCE — relevé du patron : « coussins
    blancs, sommier bois, couverture neutre blanc cassé/beige.. tous les
    mobiliers dans ce style. Ils ne servent pas à redécorer mais à imaginer
    la pièce seulement. » Des neutres chauds, aucun motif : ce qui se pose
    doit suggérer l'échelle et l'usage, jamais imposer un goût.
  */
  blanc: '#F1EEE7',
  beige: '#E4D8C6',
  lin: '#D8CCB8',
  ceramique: '#E9ECEC',
  inox: '#C9CDD0',
  sombre: '#3A3F46',
  verre: '#D7E0E2',
  feuillage: '#7E9B6E',
};

/** Ce que la catégorie laisse deviner, quand le catalogue n'a rien dit. */
const MATIERE_PAR_CATEGORIE: [RegExp, string][] = [
  [/refrigerator|washer|dryer|dishwasher|oven/i, 'blanc'],
  [/sink|toilet|bathtub/i, 'ceramique'],
  [/television|stove/i, 'sombre'],
  [/table|storage|chair|stool/i, 'bois'],
];

function matiereDuMeuble(obj: {
  matiere?: string;
  category?: string;
}): string | undefined {
  if (obj.matiere && TEINTE_MATIERE[obj.matiere]) {
    return TEINTE_MATIERE[obj.matiere];
  }
  const c = obj.category ?? '';
  for (const [motif, matiere] of MATIERE_PAR_CATEGORIE) {
    if (motif.test(c)) return TEINTE_MATIERE[matiere];
  }
  return undefined;
}

/**
 * CONTRE QUELS MURS LA DOUCHE EST-ELLE POSÉE ? — testeur 3D, tour 5 : sa paroi
 * de verre était toujours du même côté, et doublait le mur dans un angle sur
 * deux. Le modèle ne voit pas la pièce ; la scène lui dit lequel de ses flancs
 * (gauche : −x local) touche un mur, et il met son verre de l'autre côté.
 */
function avecLesMursDeLaDouche(o: ObjectFootprint, attributs: string[] | undefined, walls: WallSeg[]): string[] | undefined {
  const bain = /bathtub|shower/i.test(o.category);
  // Comme `baignoire`, dans les modèles : une « baignoire » de deux mètres de haut est une douche.
  const douche = /^douche/i.test(o.modele ?? '') || (bain && o.height > 1.2);
  const wc = !o.modele && /toilet/i.test(o.category) && o.height < 0.6;
  if (!douche && !bain && !wc) return attributs;
  const ex = { x: Math.cos(o.yaw), z: Math.sin(o.yaw) };
  const ez = { x: -ex.z, z: ex.x };
  /** Le jeu, de ce flanc à la face dessinée du mur qu'il longe (m, négatif s'il y entre) ; `undefined` : aucun mur. */
  const jeu = (axe: Pt, demi: number): number | undefined => {
    for (const w of walls) {
      const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
      if (w.type !== 'wall' || L < 1e-6 || w.height < 1.5) continue;
      const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
      // Un mur le long de ce flanc, qui passe à son milieu.
      if (Math.abs(axe.x * u.x + axe.z * u.z) > 0.2) continue;
      const p = { x: o.cx + axe.x * demi - w.a.x, z: o.cz + axe.z * demi - w.a.z };
      const s = p.x * u.x + p.z * u.z;
      if (s < 0 || s > L) continue;
      const f = demiFacesDe(walls, w);
      const d = p.x * -u.z + p.z * u.x;
      if (d >= f.plus + 0.12 || d <= -f.moins - 0.12) continue;
      // La pièce est du côté d'où vient le meuble : c'est cette face-là qu'on voit.
      return (axe.x * -u.z + axe.z * u.x) * Math.sign(demi) < 0 ? d - f.plus : -d - f.moins;
    }
    return undefined;
  };
  const touche = (axe: Pt, demi: number) => jeu(axe, demi) !== undefined;
  // La cuvette relevée seule : sa plaque de commande va sur le mur, s'il est là.
  if (wc) {
    const derriere = jeu(ez, o.depth / 2);
    return derriere === undefined ? attributs : [...(attributs ?? []), `MurDerriere:${derriere.toFixed(3)}`];
  }
  // Une baignoire relevée en long se dessine tournée d'un quart : ses bouts sont sur sa profondeur.
  const enLong = !douche && o.depth > o.width * 1.15;
  const gauche = enLong ? touche(ez, o.depth / 2) : touche(ex, -o.width / 2);
  const droite = enLong ? touche(ez, -o.depth / 2) : touche(ex, o.width / 2);
  if (!gauche && !droite) return attributs;
  const ou = gauche && droite ? 'deux' : gauche ? 'gauche' : 'droite';
  return [...(attributs ?? []), `${douche ? 'DoucheMur' : 'BaignoireMur'}:${ou}`];
}

/** Construit la scène complète : sol, murs, ouvertures, meubles. */
export const buildScene = (...args: Parameters<typeof sceneParEtapes>): Scene => dunTrait(sceneParEtapes(...args));

/** En visite, un mur de façade plus bas que cela est un garde-corps ou un muret : il reste ouvert (m). */
const FACADE_AU_MOINS = 1.8;
/** Une cloison qui s'arrête à moins de cela d'un plafond voulait le toucher (m). */
const PRES_DU_PLAFOND = 0.12;

/** La même, mur par mur et meuble par meuble : préparée sous le plan, elle rend la main entre deux. */
export function* sceneParEtapes(
  walls: WallSeg[],
  openings: WallSeg[],
  objects: ObjectData[],
  opts: SceneOptions,
): ParEtapes<Scene> {
  const { palette: pal } = opts;
  const faces: Face3D[] = [];
  const parts = roomParts(walls, opts.rooms);
  // Les nœuds de `wallQuads` sont déjà cloisonnés par pièce : un seul appel
  // suffit, deux pièces mitoyennes n'y forment pas d'onglet commun.
  const {
    murs: releves,
    quads,
    jonctions,
  } = maconnerieSeule(
    walls,
    facadesEpaisses(
      walls,
      wallQuads(walls),
      partsDedans(walls, opts.rooms, parts).map((p) => p.surface?.pts ?? []),
    ),
  );
  /** Un balcon n'a pas de plafond ; une loggia garde le sien. */
  const sansPlafond = new Set(balconsOuverts(walls, opts.rooms).filter((b) => !b.couvert).map((b) => b.id));
  const interiorOf = new Map(parts.map((p) => [p.roomId, p.labelAt]));
  const contourOf = new Map(parts.map((p) => [p.roomId, p.surface?.pts]));
  const wallsOf = new Map(parts.map((p) => [p.roomId, p.walls]));
  const fallbackInterior = wallsCentroid(walls);
  /*
    SOUS UN PLAFOND, LE MUR MONTE JUSQU'À LUI — 02/01/2027 : un mur un peu plus
    bas que les autres, comme en rend un scan, laissait en visite une bande de
    ciel sous le plafond. Un garde-corps, un muret, une cloison voulue basse
    gardent leur hauteur ; en maquette, chaque mur garde la sienne.
  */
  const plafonds = opts.plafonds
    ? parts.flatMap((p) => ((p.surface?.pts.length ?? 0) >= 3 && !sansPlafond.has(p.roomId) ? [{ pts: p.surface!.pts, haut: hauteurDeLaPiece(p) || 2.5 }] : []))
    : [];
  const pleins = plafonds.length === 0 ? releves : releves.map((w) => {
    const l = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) || 1;
    const loin = epaisseurDe(w) / 2 + 0.05;
    const n = { x: (-(w.b.z - w.a.z) / l) * loin, z: ((w.b.x - w.a.x) / l) * loin };
    // Plusieurs points : un long mur peut border deux pièces l'une après l'autre.
    const cotes = [1, -1].map((s) => [0.15, 0.5, 0.85].flatMap((t) => {
      const q = { x: w.a.x + (w.b.x - w.a.x) * t + n.x * s, z: w.a.z + (w.b.z - w.a.z) * t + n.z * s };
      return plafonds.filter((p) => pointInPolygon(q, p.pts)).map((p) => p.haut);
    }));
    const tous = cotes.flat();
    if (tous.length === 0) return w;
    const haut = Math.max(...tous);
    // Dehors d'un côté : tout mur de façade ferme sa pièce. Entre deux pièces : seulement s'il touchait déjà un plafond.
    const ferme = cotes.some((c) => c.length === 0) ? w.height >= FACADE_AU_MOINS : w.height >= Math.min(...tous) - PRES_DU_PLAFOND;
    return ferme && w.height < haut - 1e-3 ? { ...w, height: haut, yCenter: w.yCenter - w.height / 2 + haut / 2 } : w;
  });
  /*
    LA SCÈNE PART DU SOL : tout s'y pose depuis zéro. Le sol du RELEVÉ, lui, est
    vers −1,40 m (RoomPlan compte depuis l'iPhone) : `floorY` ne sert qu'à en
    RETRANCHER une hauteur relevée, jamais à poser quoi que ce soit.
  */
  const floorY =
    walls.length > 0 ? Math.min(...walls.map((w) => w.yCenter - w.height / 2)) : 0;

  // --------------------------------------------------------------- sols
  // Un sol par pièce : sa couleur moyenne, puis le détail des cases
  // entièrement contenues dans SON contour.
  /** Les pièces carrelées : leur plinthe est du même carrelage. */
  const carreles = new Set<string>();
  /** Ce que chaque sol prolonge sous une porte (voir `seuils`). */
  const solsDesPieces: SolDePiece[] = [];
  const solDe = (roomId: string) => {
    const floor = opts.floors?.[roomId] ?? null;
    /*
      LE SOL GARDE UNE COULEUR, LA MAJORITAIRE — relevé du patron : « enlève
      la récupération exacte des couleurs et des décors, c'est jamais
      qualitatif ». Plus de lattes ni de carreaux devinés dans la grille du
      relevé, plus d'image du sol : sa couleur majoritaire
      (`couleurMajoritaire`), et la matière que le nom de la pièce suggère.
    */
    /*
      LE SOL CHOISI PASSE DEVANT TOUT — relevé du patron, point 9 de la
      réflexion « grand public ». Comme la peinture : le relevé dit ce qui
      EST, le choix dit ce qu'on PROJETTE, et c'est lui qu'on veut voir.
    */
    const choisi = opts.sols?.[roomId];
    // Un motif absent (une teinte libre sur un sol « selon la pièce ») garde
    // la matière devinée ; un motif `null` (béton, moquette) n'en a pas.
    const matiere: 'parquet' | 'carrelage' | undefined =
      choisi && choisi.motif !== undefined ? choisi.motif ?? undefined : opts.matieres?.[roomId];
    const floorFill =
      (!choisi && opts.showTextures ? couleurMajoritaire(floor?.texture, floor?.color) : undefined) ??
      teinteDuSolVu(pal.floor, matiere, choisi);
    return { floor, matiere, floorFill };
  };
  const retenirLeSol = (part: (typeof parts)[number], absente = false) => {
    const contour = part.surface?.pts;
    if (!contour || contour.length < 3) return;
    const { matiere, floorFill: teinte } = solDe(part.roomId);
    const etendue = (k: 'x' | 'z') => Math.max(...contour.map((p) => p[k])) - Math.min(...contour.map((p) => p[k]));
    solsDesPieces.push({ roomId: part.roomId, contour, teinte, matiere, sens: etendue('x') >= etendue('z') ? 'x' : 'z', absente });
  };
  if (opts.plinthes) {
    for (const part of parts) retenirLeSol(part);
    if (opts.autour) {
      const ici = new Set(parts.map((p) => p.roomId));
      for (const part of roomParts(opts.autour.walls, opts.autour.rooms)) if (!ici.has(part.roomId)) retenirLeSol(part, true);
    }
  }
  const rooms: SceneRoom[] = parts.map((part) => {
    const { matiere, floorFill } = solDe(part.roomId);
    if (matiere === 'carrelage') carreles.add(part.roomId);
    const surface = part.surface;
    if (surface && opts.plafonds && !sansPlafond.has(part.roomId)) {
      /*
        Le plafond suit le contour de la pièce, à SA hauteur — une
        mezzanine et un séjour n'ont pas la même. On inverse l'ordre des
        sommets pour que la face regarde vers le bas, et la normale le dit
        aussi : c'est elle que lit la règle des faces de dos.
      */
      const hp = hauteurDeLaPiece(part) || 2.5;
      faces.push({
        pts: [...surface.pts].reverse().map((p) => ({ x: p.x, y: hp, z: p.z })),
        // Le blanc du plafond : un ton plus clair que les murs côté pièce,
        // jamais le blanc pur (relevé du patron : « sans blanc pur »).
        fill: mixHex(pal.wallInside ?? pal.wall, '#FFFFFF', 0.35),
        stroke: null,
        normal: { x: 0, y: -1, z: 0 },
        isCeiling: true,
      });
    }
    if (surface && (opts.showSol ?? opts.showSurfaces)) {
      const pts = surface.pts.map((p) => ({ x: p.x, y: 0, z: p.z }));
      faces.push({
        pts,
        fill: floorFill,
        stroke: pal.floorStroke,
        isFloor: true,
        matiere,
      });
      if (matiere) {
        const joint = mixHex(floorFill, '#0B0D12', 0.22);
        for (const [a, b] of jointsDuSol(surface.pts, matiere, undefined)) {
          faces.push({
            pts: [
              { x: a.x, y: 0.004, z: a.z },
              { x: b.x, y: 0.004, z: b.z },
            ],
            fill: null,
            stroke: joint,
            isFloor: true,
          });
        }
      }
      /*
        LA MOSAÏQUE DE CASES A DISPARU — c'était elle, le patchwork sombre :
        chaque case portait sa moyenne locale, ombres comprises. Le sol
        porte maintenant SA teinte au pic, et sa matière détectée dessine
        les joints. Un sol se lit, il ne se pixelise pas.
      */
    }
    return {
      roomId: part.roomId,
      surface,
      centroid: part.centroid,
      labelAt: part.labelAt,
      floorFill,
    };
  });

  const step = opts.coarse ? COARSE_STEP : STEP;

  /**
   * Arête isolée. Un contour ne peut PAS être un grand polygone posé sur tout
   * le pan : sa profondeur moyenne le placerait devant un meuble pourtant
   * plus proche, et on verrait le trait le traverser. Chaque arête est donc
   * un segment à part, trié à sa propre profondeur.
   */
  /**
   * Biais de tri des arêtes, en mètres.
   *
   * Il valait 4 mm — dérisoire à côté d'une épaisseur de mur de 14 cm : la
   * moindre face voisine, dessinée après, effaçait le trait. Le silhouettage
   * disparaissait alors sur fond blanc, sauf pendant un geste où un pan n'est
   * pas découpé et son contour redevient un quadrilatère plus large.
   *
   * 5 cm : une arête l'emporte sur tout ce qui la frôle (faces coplanaires,
   * bandes voisines, menuiserie en retrait de 22 %), mais reste masquée par
   * une géométrie franchement plus proche — un mur devant en cache toujours
   * un autre.
   */
  const EDGE_BIAS = 0.02;

  /** `at` = centre du pan bordé : c'est lui qui donne sa place à l'arête. */
  /** Numéro du pan en cours : ses arêtes le porteront. */
  let panCourant = 0;
  /** La teinte de l'arase de chaque mur : le cœur des jonctions la reprend. */
  const araseDe = new Map<string, string>();
  /** La teinte de sa face côté pièce : le côté du même cœur, au-dessus d'un mur plus bas, la reprend. */
  const flancDe = new Map<string, string>();
  const pushEdge = (p: P3, q: P3, stroke: string, normal?: P3, at?: P3) => {
    faces.push({
      pts: [p, q],
      fill: null,
      stroke,
      bias: EDGE_BIAS,
      normal,
      depthAt: at,
      bordDe: panCourant || undefined,
    });
  };

  /** Contour d'un quadrilatère non découpé : un seul polygone suffit. */
  const pushOutline = (pts: P3[], stroke: string, normal?: P3) => {
    faces.push({
      pts,
      fill: null,
      stroke,
      bias: EDGE_BIAS,
      normal,
      bordDe: panCourant || undefined,
    });
  };

  /**
   * Pan vertical découpé en bandes. Avec une texture, chaque bande est en
   * plus découpée en hauteur : la grille de couleurs relevée au scan se
   * retrouve telle quelle sur le mur.
   *
   * `outline` fait dessiner le contour du pan SANS ses coupures internes :
   * les bandes sont un artifice de tri, elles ne doivent pas se voir.
   */
  const pushStrips = (
    p: Pt,
    q: Pt,
    yb: number,
    yt: number,
    fill: string,
    o: {
      shade?: boolean;
      captured?: boolean;
      tex?: SurfaceTexture;
      /** Position dans la texture aux extrémités p et q (0 = extrémité A). */
      uFrom?: number;
      uTo?: number;
      outline?: string;
      normal?: P3;
      /** Le pan appartient à la face extérieure d'un mur. */
      cutaway?: boolean;
      /**
       * D'UN SEUL TENANT — aucune découpe en bandes.
       *
       * Un mur se découpe : ses bandes lui donnent la finesse de tri qu'un
       * grand pan n'a pas, et sa texture s'y échantillonne. Un MEUBLE, non.
       * Ses morceaux se touchent presque — une porte dépasse de seize
       * millimètres du caisson qui la porte — et chaque bande du caisson,
       * triée sur son propre milieu, pouvait repasser par-dessus la porte :
       * autant de rayures en travers du meuble. C'est ce que le chantier a
       * photographié sur le canapé.
       *
       * D'un seul tenant, il n'y a plus de bande à mal trier — et le modèle
       * s'allège d'autant.
       */
      whole?: boolean;
      /**
       * ALTITUDE DE TRI : un mur se classe COMME UN PLAN, pas morceau par
       * morceau.
       *
       * La vue peint du plus lointain au plus proche, et la profondeur
       * mêle l'éloignement à l'altitude : plus un point est haut, plus il
       * est près de l'œil. Un mur percé d'une fenêtre est découpé en
       * panneaux — celui sous l'allège a son centre à cinquante
       * centimètres, celui du linteau à deux mètres vingt : plus d'un
       * mètre de profondeur d'écart entre deux morceaux du MÊME plan.
       * Tout ce qui se glissait entre les deux — une armoire derrière le
       * mur — passait devant l'un et derrière l'autre : le meuble
       * traversait la cloison.
       *
       * En classant chaque morceau à la mi-hauteur du mur, le mur
       * redevient une seule surface : rien ne peut plus s'y intercaler.
       */
      depthY?: number;
      /**
       * LES MONTANTS À TRACER, au bout p et au bout q : les tranches de
       * hauteur [bas, haut]. Absent : toute la hauteur. Le pan d'un morceau
       * de mur percé ne cerne que les bouts qui bordent un vide (voir
       * `WallPanel.chants`) — sinon le PDF et les vignettes montraient un
       * trait de haut en bas au droit de chaque jambage.
       */
      montants?: { p?: [number, number][]; q?: [number, number][] };
      /** Les vides que bordent les bouts p et q (voir `Face3D.coutures`). */
      vides?: { p?: [number, number][]; q?: [number, number][] };
    } = {},
  ) => {
    const restreint = !!o.montants;
    /** Les hauteurs où le bord d'une tuile rencontre le coin d'un vide, bords de la tuile exclus. */
    const couturesDe = (tranches: [number, number][] | undefined, bot: number, top: number): number[] => [
      ...new Set((tranches ?? []).flat().filter((y) => y > bot + 1e-3 && y < top - 1e-3)),
    ];
    const cols = o.whole
      ? 1
      : Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / step));
    // PAS de découpe en hauteur — sauf pour poser une texture.
    //
    // Je l'avais ajoutée sur un raisonnement : un pan pleine hauteur se trie
    // sur une profondeur moyenne dominée par son altitude, donc un meuble
    // pourrait le traverser. Sur l'appareil, elle a surtout produit des
    // défauts visibles : deux surfaces voisines découpées sur des grilles
    // DIFFÉRENTES (un trumeau de 2,5 m et une fenêtre de 1,1 m ne tombent pas
    // sur les mêmes coupures) s'entrelacent au tri et dessinent un escalier
    // le long des ouvertures. Le vrai remède au meuble traversant était
    // ailleurs — c'est `clampFootprint` qui le sort du mur.
    const rows = o.tex
      ? Math.min(MAX_TEX_ROWS, Math.max(1, o.tex.rows))
      : 1;
    for (let i = 0; i < cols; i++) {
      const s0 = lerp2(p, q, i / cols);
      const s1 = lerp2(p, q, (i + 1) / cols);
      for (let r = 0; r < rows; r++) {
        const top = yt - ((yt - yb) * r) / rows;
        const bot = yt - ((yt - yb) * (r + 1)) / rows;
        let paint = fill;
        if (o.tex) {
          const uf = o.uFrom ?? 0;
          const ut = o.uTo ?? 1;
          const u = uf + (ut - uf) * ((i + 0.5) / cols);
          const s = sampleTexture(o.tex, u, (r + 0.5) / rows);
          if (s) paint = s;
        }
        panCourant += 1;
        /*
          UN PAN D'UN SEUL TENANT PORTE SON CONTOUR.

          Un mur se découpe en bandes, et l'on ne peut pas border chaque
          bande : on verrait les coupures. Ses arêtes sont donc des faces à
          part, triées avec le reste. Un MEUBLE, lui, est d'un seul tenant
          depuis qu'on a supprimé ses bandes : son contour se trace avec son
          aplat, d'un seul trait.

          Ce n'est pas un détail. Les trois quarts des faces d'un meuble
          étaient ses arêtes — quatre-vingt-huit traits pour un lit —, et
          aucun tri ne peut départager un trait de son propre pan : ils sont
          coplanaires. Tantôt le trait passait au travers du meuble, tantôt
          le pan l'effaçait et le modèle perdait ses arêtes au lâcher du
          doigt. Tracé AVEC son pan, le contour ne peut plus être ni perdu ni
          déplacé — et le modèle s'allège des trois quarts de ses faces.
        */
        const cp = i === 0 ? couturesDe(o.vides?.p, bot, top) : [];
        const cq = i === cols - 1 ? couturesDe(o.vides?.q, bot, top) : [];
        faces.push({
          panId: panCourant,
          pts: vquad(s0, s1, bot, top),
          ...(cp.length + cq.length ? { coutures: { p: cp, q: cq } } : {}),
          fill: paint,
          stroke: o.whole && !restreint ? o.outline ?? null : null,
          shade: o.shade,
          captured: o.captured || !!o.tex,
          normal: o.normal,
          cutaway: o.cutaway,
          depthAt:
            o.depthY === undefined
              ? undefined
              : {
                  x: (s0.x + s1.x) / 2,
                  y: o.depthY,
                  z: (s0.z + s1.z) / 2,
                },
        });

        // D'un seul tenant : le contour est déjà posé sur l'aplat.
        if (o.whole && !restreint) continue;

        // Contour du POURTOUR, tuile par tuile.
        //
        // Une arête doit se trier avec la TUILE qu'elle borde, pas avec le pan
        // entier : depuis qu'on découpe aussi en hauteur, les tuiles d'un même
        // pan s'étalent sur près d'un mètre de profondeur. Une arête calée sur
        // le milieu du pan passait donc avant les tuiles hautes, qui la
        // repeignaient en escalier — c'est exactement ce qu'on voyait le long
        // des fenêtres, et ce qui laissait des bouts d'arêtes en l'air.
        if (!o.outline) continue;
        const tuile: P3 = {
          x: (s0.x + s1.x) / 2,
          y: (bot + top) / 2,
          z: (s0.z + s1.z) / 2,
        };
        const E = (a: P3, b: P3) => pushEdge(a, b, o.outline!, o.normal, tuile);
        if (r === 0) {
          E({ x: s0.x, y: yt, z: s0.z }, { x: s1.x, y: yt, z: s1.z });
        }
        if (r === rows - 1) {
          E({ x: s0.x, y: yb, z: s0.z }, { x: s1.x, y: yb, z: s1.z });
        }
        const montant = (pt: Pt, tranches: [number, number][] | undefined) => {
          for (const [b, h] of tranches ?? [[bot, top]]) {
            const bas = Math.max(bot, b);
            const haut = Math.min(top, h);
            if (haut - bas > 1e-3) E({ x: pt.x, y: bas, z: pt.z }, { x: pt.x, y: haut, z: pt.z });
          }
        };
        if (i === 0) montant(s0, o.montants?.p);
        if (i === cols - 1) montant(s1, o.montants?.q);
      }
    }
  };

  const pushTopStrips = (
    e1a: Pt,
    e1b: Pt,
    e2a: Pt,
    e2b: Pt,
    y: number,
    fill: string,
    outline?: string,
    /** +1 = dessus d'un volume, −1 = dessous (linteau vu d'en dessous). */
    facing: 1 | -1 = 1,
    /** D'un seul tenant : un dessus de meuble ne se découpe pas. */
    whole = false,
    /**
     * Les bouts à cerner. Là où des murs se rejoignent, la coupe d'onglet
     * est INTERNE à la maçonnerie : la tracer dessinait, à une jonction de
     * trois murs, le contour d'un triangle au milieu de l'arase.
     */
    bouts: { debut: boolean; fin: boolean } = { debut: true, fin: true },
  ) => {
    const tousLesBouts = bouts.debut && bouts.fin;
    const n = whole
      ? 1
      : Math.max(1, Math.ceil(Math.hypot(e1b.x - e1a.x, e1b.z - e1a.z) / step));
    const at = (p: Pt): P3 => ({ x: p.x, y, z: p.z });
    const normal: P3 = { x: 0, y: facing, z: 0 };
    for (let i = 0; i < n; i++) {
      const t0 = i / n;
      const t1 = (i + 1) / n;
      const c1 = lerp2(e1a, e1b, t0);
      const c2 = lerp2(e1a, e1b, t1);
      const c3 = lerp2(e2a, e2b, t1);
      const c4 = lerp2(e2a, e2b, t0);
      panCourant += 1;
      faces.push({
        panId: panCourant,
        pts: [c1, c2, c3, c4].map(at),
        fill,
        // Même raison qu'au-dessus : d'un seul tenant, le dessus d'un meuble
        // porte son propre contour.
        stroke: whole && tousLesBouts ? outline ?? null : null,
        normal,
      });
      if (!outline || (whole && tousLesBouts)) continue;
      if (n === 1 && tousLesBouts) {
        pushOutline([c1, c2, c3, c4].map(at), outline, normal);
        continue;
      }
      const mid: P3 = {
        x: (c1.x + c2.x + c3.x + c4.x) / 4,
        y,
        z: (c1.z + c2.z + c3.z + c4.z) / 4,
      };
      /*
        Les longs côtés, par BANDES : un dessus d'un seul tenant dont on ne
        cerne pas les bouts trace ses côtés lui-même, et un trait de quatre
        mètres se trierait à une profondeur moyenne — à travers les meubles.
      */
      const bandes = whole ? Math.max(1, Math.ceil(Math.hypot(c2.x - c1.x, c2.z - c1.z) / step)) : 1;
      for (let b = 0; b < bandes; b++) {
        const u0 = b / bandes;
        const u1 = (b + 1) / bandes;
        const h1 = lerp2(c1, c2, u0);
        const h2 = lerp2(c1, c2, u1);
        const k1 = lerp2(c4, c3, u0);
        const k2 = lerp2(c4, c3, u1);
        const milieu: P3 =
          bandes === 1
            ? mid
            : { x: (h1.x + h2.x + k1.x + k2.x) / 4, y, z: (h1.z + h2.z + k1.z + k2.z) / 4 };
        pushEdge(at(h1), at(h2), outline, normal, milieu);
        pushEdge(at(k1), at(k2), outline, normal, milieu);
      }
      if (i === 0 && bouts.debut) pushEdge(at(c1), at(c4), outline, normal, mid);
      if (i === n - 1 && bouts.fin) pushEdge(at(c2), at(c3), outline, normal, mid);
    }
  };

  /**
   * Un VOLUME découpé dans l'épaisseur d'un mur, entre deux abscisses le long
   * de celui-ci. `t0`/`t1` sont des fractions de la longueur du mur, `shrink`
   * un retrait sur l'épaisseur (la porte est en retrait dans son tableau).
   *
   * Les quatre faces verticales, le dessus et le dessous portent chacun leur
   * normale sortante : le rendu jette celles qui tournent le dos. Deux faces
   * d'un même volume ne peuvent donc plus jamais se disputer l'affichage,
   * quel que soit l'angle de vue — c'est ce qui faisait clignoter les murs.
   */
  const pushWallBlock = (
    q: { a1: Pt; b1: Pt; b2: Pt; a2: Pt },
    t0: number,
    t1: number,
    yb: number,
    yt: number,
    o: {
      fill: string;
      /**
       * La teinte de la face −n, quand elle diffère de `fill`.
       *
       * Un refend regarde DEUX pièces : chacune peut avoir sa peinture. Sans
       * cette seconde teinte, le mur entier prenait celle d'une seule, et la
       * couleur traversait la cloison — ce qui se voit avant tout le reste
       * sur une maquette qu'on montre.
       */
      fillMoins?: string;
      top: string;
      /** Le dessous, quand le dessus porte une autre teinte (voir `ScenePalette.arase`). */
      dessous?: string;
      stroke: string;
      topStroke: string;
      captured?: boolean;
      /** Le bloc est un mur : ses deux faces se distinguent dedans/dehors. */
      cutaway?: boolean;
      /** Texture appliquée à la face +n (`plus`) ou −n. */
      tex?: SurfaceTexture;
      texOnPlus?: boolean;
      shrink?: number;
      /** Dessous fermé : un linteau se regarde par en dessous. */
      closeBottom?: boolean;
      /** Ombrage selon l'orientation (les meubles restent en aplat). */
      shade?: boolean;
      /** Pans d'un seul tenant : voir `pushStrips`. */
      whole?: boolean;
      /** Altitude de tri commune à tout le mur (voir `pushStrips`). */
      depthY?: number;
      /**
       * Seulement les deux grandes faces — ni chants, ni dessus, ni dessous.
       *
       * Une menuiserie n'a pas de flancs à elle : ses flancs, c'est le
       * TABLEAU DU MUR, que les panneaux voisins dessinent déjà en
       * maçonnerie. Les dessiner aussi, c'est poser deux surfaces au même
       * endroit — et laisser le tri décider laquelle gagne. On voyait donc
       * l'épaisseur du mur peinte en bleu vitrage, selon l'angle.
       */
      facesSeules?: boolean;
      /** Les extrémités du mur qui rejoignent d'autres murs (voir `pushTopStrips`). */
      joints?: { a: boolean; b: boolean };
      /** Les chants qui se voient (voir `WallPanel.chants`). */
      chants?: WallPanel['chants'];
      /**
       * Les montants que cernent les deux grandes faces — les chants du
       * découpage, AVANT qu'un bout enfoui dans un autre mur ne perde son
       * chant : l'angle d'une pièce garde son trait.
       */
      montants?: WallPanel['chants'];
      /**
       * Le TRAIT du mur : `t0`/`t1` sont alors des fractions de SA longueur,
       * reportées d'équerre sur chaque nu (voir `surLeNu`).
       */
      axe?: { a: Pt; b: Pt };
    },
  ) => {
    if (t1 - t0 < 1e-4 || yt - yb < 1e-4) return;
    const s = o.shrink ?? 0;
    /*
      UNE ABSCISSE DU TRAIT, REPORTÉE D'ÉQUERRE SUR UN NU.

      Relevé du patron, vidéo à l'appui : « il y a un espace sur les côtés
      des ouvrants fenêtres, baie, on peut voir l'intérieur depuis
      l'extérieur ». Une ouverture se repère en fraction du TRAIT du mur
      (`assignOpenings`), et la menuiserie en volume se pose à ces abscisses-
      là. Mais le trou se perçait à la même FRACTION de chaque nu — et les
      deux nus n'ont pas la longueur du trait : l'onglet allonge l'un,
      raccourcit l'autre. Sur la façade nord de l'exemple (trait de 5 m, mur
      de 14 cm relevé d'un côté), le nu intérieur mesure 4,93 m et le nu
      extérieur 5,14 m : le bord de la fenêtre du séjour, posé à x = 0,80,
      se perçait à 0,789 dedans et à 0,682 dehors. Le tableau partait en
      biais, et entre lui et le dormant (à 0,80) restait une fente de part
      en part du mur : 12 cm sur la façade, encore 1 cm au nu intérieur.
      Toutes les baies de l'exemple en avaient une, d'un côté ou de l'autre.

      Le trou se perce donc au point du nu qui tombe D'ÉQUERRE sous
      l'abscisse du trait : les tableaux sont perpendiculaires au mur et
      tombent pile sur les bords de la menuiserie. Les bouts du mur (0 et 1)
      restent ceux du nu, onglet compris : un trumeau rejoint toujours
      l'angle.
    */
    const surLeNu = (A: Pt, B: Pt, t: number): Pt => auNu(o.axe, A, B, t);
    const plus0 = surLeNu(q.a1, q.b1, t0);
    const plus1 = surLeNu(q.a1, q.b1, t1);
    const moins0 = surLeNu(q.a2, q.b2, t0);
    const moins1 = surLeNu(q.a2, q.b2, t1);
    // p1/q1 longent la face +n, p2/q2 la face −n.
    const p1 = lerp2(plus0, moins0, s);
    const r1 = lerp2(plus1, moins1, s);
    const p2 = lerp2(moins0, plus0, s);
    const r2 = lerp2(moins1, plus1, s);

    const face = (
      p: Pt,
      r: Pt,
      tex?: SurfaceTexture,
      uFrom = 0,
      uTo = 1,
      extra: {
        cutaway?: boolean;
        fill?: string;
        montants?: { p?: [number, number][]; q?: [number, number][] };
        vides?: { p?: [number, number][]; q?: [number, number][] };
      } = {},
    ) =>
      pushStrips(p, r, yb, yt, extra.fill ?? o.fill, {
        montants: extra.montants,
        vides: extra.vides,
        shade: o.shade ?? true,
        captured: o.captured,
        tex,
        uFrom,
        uTo,
        outline: o.stroke,
        normal: outwardOf(p, r),
        cutaway: extra.cutaway,
        depthY: o.depthY,
        whole: o.whole,
      });

    // `texOnPlus` dit déjà quelle face regarde la pièce : l'AUTRE est
    // l'extérieure, celle que l'écorché estompe.
    const dehors = o.cutaway;
    // Le mur passe ses montants (absents : rien à restreindre) ; les autres blocs, leurs chants.
    const montants = 'montants' in o ? o.montants : o.chants;
    face(p1, r1, o.texOnPlus ? o.tex : undefined, t0, t1, {
      cutaway: dehors === undefined ? undefined : !o.texOnPlus,
      montants: montants && { p: montants.debut, q: montants.fin },
      vides: { p: o.chants?.debut, q: o.chants?.fin },
    });
    face(r2, p2, o.texOnPlus ? undefined : o.tex, t1, t0, {
      cutaway: dehors === undefined ? undefined : !!o.texOnPlus,
      fill: o.fillMoins,
      montants: montants && { p: montants.fin, q: montants.debut },
      vides: { p: o.chants?.fin, q: o.chants?.debut },
    });
    if (o.facesSeules) return;
    // Tableaux (chants) : trop étroits pour mériter un découpage. Seulement
    // là où ils bordent le vide (voir `WallPanel.chants`).
    const chant = (p: Pt, r: Pt, tranches: [number, number][] | undefined) => {
      for (const [b, h] of tranches ?? [[yb, yt]]) {
        const bas = Math.max(yb, b);
        const haut = Math.min(yt, h);
        if (haut - bas < 1e-3) continue;
        pushStrips(p, r, bas, haut, o.fill, {
          shade: o.shade ?? true,
          captured: o.captured,
          outline: o.stroke,
          normal: outwardOf(p, r),
          depthY: o.depthY,
          whole: o.whole,
        });
      }
    };
    chant(p2, p1, o.chants?.debut);
    chant(r1, r2, o.chants?.fin);
    // Un bout du dessus se cerne s'il borde le vide jusqu'en haut : contre
    // le morceau voisin, la coupe est dans la maçonnerie.
    const jusquEnHaut = (tr: [number, number][] | undefined) =>
      tr === undefined || tr.some(([b, h]) => h >= yt - 1e-3 && b < yt - 1e-3);
    pushTopStrips(p1, r1, p2, r2, yt, o.top, o.topStroke, 1, o.whole, {
      debut: !(o.joints?.a && t0 < 1e-6) && jusquEnHaut(montants?.debut),
      fin: !(o.joints?.b && t1 > 1 - 1e-6) && jusquEnHaut(montants?.fin),
    });
    if (o.closeBottom) {
      pushTopStrips(r1, p1, r2, p2, yb, o.dessous ?? o.top, o.dessous ? o.stroke : o.topStroke, -1, o.whole);
    }
  };

  // --------------------------------------------------------------- murs
  // Chaque ouverture est rattachée à son mur, puis le mur est bâti AUTOUR
  // d'elle : trumeaux de part et d'autre, linteau au-dessus, allège en
  // dessous. Plus rien ne se superpose, donc plus une seule couleur qui en
  // recouvre une autre selon l'angle.
  const holes = assignOpenings(walls, openings, floorY);
  /** La couleur relevée de chaque mur ; un mur absent garde celle du bâti. */
  const { murs: releveDesMurs, jour } = opts.showTextures
    ? eclairerLeReleve(
        pleins.map((w) => ({
          id: w.id,
          piece: roomOf(w),
          longueur: Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) || 1,
          hauteur: w.height,
          color: w.color,
          texture: w.texture,
          baies: (holes.get(w.id) ?? []).map((h) => ({ t0: h.t0, t1: h.t1, y0: h.y0, y1: h.y1, vitree: h.seg.type === 'window' })),
        })),
        [...Object.values(opts.floors ?? {}).map((f) => couleurMajoritaire(f?.texture, f?.color)), ...objects.map((o) => o.color)],
      )
    : { murs: new Map<string, string>(), jour: (hex: string) => hex };
  /** Les portes de la scène, que la carte graphique dessinera en volume. */
  const portesAPoser: { seg: WallSeg; w: WallSeg; t0: number; t1: number; y0: number; y1: number }[] = [];
  /** Les fenêtres et les baies vitrées, de même. */
  const fenetresAPoser: { seg: WallSeg; w: WallSeg; t0: number; t1: number; y0: number; y1: number }[] = [];

  /*
    ON NE DÉCOUPE UN MUR QUE S'IL Y A QUELQUE CHOSE À DÉPARTAGER.

    Relevé du patron : « la 3D n'est pas du tout fluide, même sans meuble ».
    La mesure lui a donné raison : une pièce VIDE — quatre murs, rien dedans
    — produisait trois cent cinquante-trois faces, dont deux cent
    vingt-neuf à repeindre à chaque image du geste.

    Elles venaient du découpage des pans en bandes de soixante centimètres,
    qui a une raison et une seule : donner au tri du peintre la finesse
    qu'un pan d'un seul tenant n'a pas, pour qu'un meuble posé devant la
    moitié proche d'un long mur ne soit pas classé derrière tout le mur.
    C'est le canapé du chantier, et c'est pour lui que le mode « grossier »
    a été retiré.

    Mais dans une pièce vide, il n'y a RIEN à départager : on payait la
    finesse d'un tri sans litige à trancher. On regarde donc, mur par mur,
    s'il a quelque chose devant lui — un meuble, un appareil — assez près
    pour que la question se pose. Sinon, le pan reste d'un seul tenant.

    La MARGE est large exprès (deux mètres) : elle se compare au centre de
    l'objet, dont on ignore ici l'encombrement exact et l'orientation, et
    une bande de trop ne coûte qu'un peu de dessin — une bande manquante
    fait disparaître un canapé.
  */
  const MARGE_LITIGE = 2;
  const devantLeMur = (w: WallSeg): boolean => {
    const ax = w.a.x;
    const az = w.a.z;
    const vx = w.b.x - ax;
    const vz = w.b.z - az;
    const long2 = vx * vx + vz * vz || 1;
    const proche = (px: number, pz: number) => {
      // Distance du point au SEGMENT, pas à sa droite : un meuble situé
      // dans le prolongement d'un mur n'est pas devant lui.
      const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / long2));
      const dx = px - (ax + vx * t);
      const dz = pz - (az + vz * t);
      return dx * dx + dz * dz < MARGE_LITIGE * MARGE_LITIGE;
    };
    for (const o of objects) {
      const m = o.transform;
      if (m && m.length >= 15 && proche(m[12], m[14])) return true;
    }
    /*
      UN APPAREIL EST PLAQUÉ SUR SON MUR, en saillie de quelques
      centimètres : c'est le litige le plus serré qui soit, et c'est
      justement celui que les tuiles tranchent (voir `depthAt`). Un mur qui
      porte de l'appareillage garde donc ses bandes, sans qu'on ait à
      mesurer quoi que ce soit.
    */
    return (opts.fixtures ?? []).some((f) => f.wallId === w.id);
  };

  /*
    LES GARDE-CORPS : leur nez de dalle, à la place du pied de mur, et leurs
    barreaux. La carte graphique a les siens en volume (`ouvrages`) ; ces
    faces-ci servent au canevas, au PDF et aux fichiers 3D.
  */
  for (const w of walls) {
    const q = w.type === 'wall' && w.nature === 'gardecorps' ? quads.get(w.id) : null;
    if (!q) continue;
    const dalle = mixHex(pal.floor, '#8C8F92', 0.35);
    const tour = [q.a1, q.b1, q.b2, q.a2];
    faces.push({ pts: tour.map((p) => ({ x: p.x, y: NEZ_DE_DALLE, z: p.z })), fill: dalle, stroke: null, normal: { x: 0, y: 1, z: 0 }, wallId: w.id });
    const c = { x: (q.a1.x + q.b2.x) / 2, z: (q.a1.z + q.b2.z) / 2 };
    tour.forEach((p, i) => {
      const r = tour[(i + 1) % 4];
      const L = Math.hypot(r.x - p.x, r.z - p.z);
      if (L < 1e-6) return;
      const n = { x: (r.z - p.z) / L, y: 0, z: -(r.x - p.x) / L };
      const s = (p.x - c.x) * n.x + (p.z - c.z) * n.z >= 0 ? 1 : -1;
      const bout = [
        { x: p.x, y: 0, z: p.z },
        { x: r.x, y: 0, z: r.z },
        { x: r.x, y: NEZ_DE_DALLE, z: r.z },
        { x: p.x, y: NEZ_DE_DALLE, z: p.z },
      ];
      faces.push({ pts: bout, fill: mixHex(dalle, '#000000', 0.12), stroke: null, normal: { x: n.x * s, y: 0, z: n.z * s }, wallId: w.id });
    });
    const { a: de, b: vers } = boutsDuGardeCorps(w, walls);
    const L = Math.hypot(vers.x - de.x, vers.z - de.z) || 1;
    const u = { x: (vers.x - de.x) / L, z: (vers.z - de.z) / L };
    for (const [x0, x1, y0, y1] of piecesDuGardeCorps(L, hauteurDuGardeCorps(w))) {
      const coin = (x: number, y: number) => ({ x: de.x + u.x * x, y, z: de.z + u.z * x });
      faces.push({
        pts: [coin(x0, y0), coin(x1, y0), coin(x1, y1), coin(x0, y1)],
        fill: TEINTE_GARDE_CORPS,
        stroke: null,
        wallId: w.id,
        enVolume: true,
      });
    }
  }

  yield;
  // LES VOLETS, de même : leur face pour le canevas, leur volume pour la carte graphique.
  const volets = posesDesVolets(walls, openings, opts.rooms, quads);
  for (const p of volets) {
    for (const { origine: o, u, n, boite: [x0, x1, y0, y1, , z1] } of piecesDuVolet(p)) {
      const coin = (x: number, y: number) => ({ x: o.x + u.x * x + n.x * z1, y, z: o.z + u.z * x + n.z * z1 });
      faces.push({
        pts: [coin(x0, y0), coin(x1, y0), coin(x1, y1), coin(x0, y1)],
        fill: TEINTE_DU_VOLET,
        stroke: null,
        wallId: p.murId,
        menuiserie: true,
        enVolume: true,
      });
    }
  }

  const rangDuMur = new Map(pleins.map((w, k) => [w.id, k]));
  for (const w of pleins) {
    yield;
    let q = quads.get(w.id);
    if (!q) continue;
    // Seule la face tournée vers la pièce a été vue par la caméra — et c'est
    // le centre de SA pièce qui dit de quel côté elle regarde.
    const interior = interiorOf.get(roomOf(w)) ?? fallbackInterior;
    const mid = { x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 };
    const len = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) || 1;
    const nrm = { x: -(w.b.z - w.a.z) / len, z: (w.b.x - w.a.x) / len };
    const plusIsInner =
      (interior.x - mid.x) * nrm.x + (interior.z - mid.z) * nrm.z > 0;
    /*
      QUELLE PIÈCE CHAQUE FACE REGARDE-T-ELLE ?

      `plusIsInner` répond pour LA pièce du mur ; un refend en borde deux, et
      la peinture se choisit par pièce. On sonde donc de part et d'autre du
      mur, à une demi-épaisseur : le point qui tombe dans un contour désigne
      la pièce de ce côté-là. Aucun contour ne le contient — c'est la façade,
      et cette face ne regarde rien.
    */
    const pieceDuCote = (signe: 1 | -1): string | null => {
      const px = mid.x + nrm.x * signe * WALL_T;
      const pz = mid.z + nrm.z * signe * WALL_T;
      for (const part of parts) {
        const pts = part.surface?.pts;
        if (pts && pts.length >= 3 && pointInPolygon({ x: px, z: pz }, pts)) {
          return part.roomId;
        }
      }
      return null;
    };
    /*
      UN MUR EN COULEUR EST D'UNE SEULE COULEUR.

      Relevé du patron, troisième passage sur le même sujet : « il y a des
      bandes sur les murs en couleur, tout doit être uni ».

      Les deux premiers avaient corrigé la MATIÈRE — le relevé rendait des
      cases bariolées, et `sampleTexture` les a ramenées à une teinte dont on
      ne s'écarte que pour un vrai pan d'accent. Restait la DÉCOUPE : un mur
      se dessine en bandes — c'est elle qui permet au tri du peintre de
      départager un mur long d'un meuble posé devant sa moitié proche — et
      chaque bande allait chercher SA teinte dans la texture. Quatre rangées,
      une nuance par rangée : des bandes horizontales sur un mur que le
      relevé donne pourtant uni à deux unités près.

      On garde la découpe, qui sert au tri, et on lui retire sa palette : le
      mur porte partout la MOYENNE relevée. Ce que ça coûte est assumé — un
      mur peint en deux couleurs, bas lambrissé et haut clair, sort d'une
      seule teinte. « Tout doit être uni » : c'est la réponse.

      La texture reste relevée et transmise (le sol s'en sert, case par case,
      et c'est là que la variation a un sens : un carrelage n'est pas un mur
      peint).
    */
    // Le pic du relevé, pas sa moyenne : même règle que le sol — la teinte
    // du mur là où la lumière le montre.
    // Sans la baie ni son rideau, et la pénombre compensée (voir `couleursMurs`).
    const avg = releveDesMurs.get(w.id);
    /*
      LA PEINTURE CHOISIE PASSE DEVANT LE RELEVÉ.

      Le relevé dit ce qui EST, la peinture dit ce qu'on PROJETTE — et quand
      on vient de choisir une teinte on veut la voir, c'est la seule raison
      pour laquelle on l'a choisie. Le côté qu'on n'a pas peint, lui, garde
      la parole du scan.
    */
    // Un mur d'accent passe devant la peinture de la pièce, côté pièce.
    const peintureDe = (roomId: string | null) =>
      roomId ? opts.accents?.[roomId]?.[w.id] ?? opts.peintures?.[roomId] : undefined;
    const peintPlus = peintureDe(pieceDuCote(1));
    const peintMoins = peintureDe(pieceDuCote(-1));
    // Côté pièce, le beige du bâti ; côté dehors, le blanc cassé de la façade.
    const nu = (signe: 1 | -1) => (pieceDuCote(signe) ? pal.wallInside ?? pal.wall : pal.wall);
    /*
      LA COULEUR VUE DEDANS RESTE DEDANS — relevé du patron (02/01/2027) : un mur
      orange l'était aussi sur la façade, que le scan n'a jamais vue.
    */
    const dedans = { plus: pieceDuCote(1) !== null, moins: pieceDuCote(-1) !== null };
    const vuDe = (signe: 1 | -1) => (dedans.plus || dedans.moins ? (signe === 1 ? dedans.plus : dedans.moins) : plusIsInner === (signe === 1));
    const fondPlus = peintPlus ?? (vuDe(1) ? avg : undefined) ?? nu(1);
    const fondMoins = peintMoins ?? (vuDe(-1) ? avg : undefined) ?? nu(-1);
    /*
      L'ARASE SUIT LA FACE INTÉRIEURE. Vue de dessus, elle borde la pièce
      qu'on regarde ; la caler sur la façade donnerait un liseré blanc autour
      d'une pièce peinte, qu'on lirait comme une plinthe de plafond.
    */
    const fondDedans = plusIsInner ? fondPlus : fondMoins;
    const teinteMur = peintPlus ?? peintMoins ?? avg;
    /** Une extrémité est jointe si un autre mur y aboutit, ou la porte. */
    const jointe = (p: Pt) =>
      pleins.some(
        (v) =>
          v.id !== w.id &&
          ([v.a, v.b].some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1e-3) ||
            pointOnSeg(p, v.a, v.b).dist < epaisseurDe(v) / 2 + 1e-3),
      );
    const dessus =
      fondDedans === pal.wall || fondDedans === pal.wallInside ? pal.wallTop : mixHex(fondDedans, '#FFFFFF', 0.45);
    araseDe.set(w.id, pal.arase ?? dessus);
    flancDe.set(w.id, fondDedans);
    const skin = {
      joints: { a: jointe(w.a), b: jointe(w.b) },
      // Marque les deux faces : `pushWallBlock` saura laquelle est dehors.
      cutaway: true,
      fill: fondPlus,
      fillMoins: fondMoins,
      top: dessus,
      stroke: pal.wallStroke,
      topStroke: pal.wallTopStroke,
      captured: !!teinteMur,
      texOnPlus: plusIsInner,
    };

    /**
     * La normale du mur tournée VERS SA PIÈCE.
     *
     * C'est elle qui dira au tri, pour une caméra donnée, si l'on regarde
     * ce mur du dedans (il est alors au fond, derrière le mobilier) ou du
     * dehors (il est devant tout).
     */
    const versLaPiece: P3 = {
      x: plusIsInner ? nrm.x : -nrm.x,
      y: 0,
      z: plusIsInner ? nrm.z : -nrm.z,
    };
    const avantMur = faces.length;
    /** Ce mur a-t-il quelque chose devant lui, à trier contre ses bandes ? */
    const litige = devantLeMur(w);

    /*
      LES BOUTS ENFOUIS DANS UN AUTRE MUR — enquête 3D : à chaque angle, le
      bout d'un mur s'arrête dans la maçonnerie de son voisin (l'onglet), et
      son chant y était dessiné quand même : deux faces pleine hauteur dos à
      dos dans l'épaisseur, qui restaient opaques quand la façade se voile —
      une bande verticale à chaque angle de la maquette. Un bout dont le
      chant, poussé de quatre millimètres vers le dehors, tombe tout entier
      dans la maçonnerie d'un autre mur ne se dessine plus.
    */
    const bas = w.yCenter - w.height / 2;
    const voisins = pleins.filter((v) => {
      if (v.id === w.id || v.type !== 'wall') return false;
      const vb = v.yCenter - v.height / 2;
      return vb < bas + w.height - 0.05 && vb + v.height > bas + 0.05;
    });
    /** À cette hauteur (m, dans la session) : un voisin plus bas ne cache que ce qu'il couvre. */
    const la = (v: WallSeg, y?: number) => y === undefined || (y > v.yCenter - v.height / 2 - 0.01 && y < v.yCenter + v.height / 2 + 0.01);
    const dansUnVoisin = (p: Pt, y?: number) =>
      voisins.some((v) => {
        if (!la(v, y)) return false;
        const qv = quads.get(v.id);
        return !!qv && pointInPolygon(p, [qv.a1, qv.b1, qv.b2, qv.a2]);
      });
    const enfoui = (A: Pt, B: Pt, sens: 1 | -1, y?: number) =>
      [0.2, 0.5, 0.8].every((t) =>
        dansUnVoisin({
          x: A.x + (B.x - A.x) * t + (w.b.x - w.a.x) / len * 0.004 * sens,
          z: A.z + (B.z - A.z) * t + (w.b.z - w.a.z) / len * 0.004 * sens,
        }, y),
      );
    const surLeContour = (c: Pt, v: WallSeg): boolean => {
      const qv = quads.get(v.id);
      const tour = qv ? [qv.a1, qv.b1, qv.b2, qv.a2] : [];
      return tour.some((r, n) => {
        const e = tour[(n + 1) % 4];
        const [dx, dz] = [e.x - r.x, e.z - r.z];
        const t = Math.max(0, Math.min(1, ((c.x - r.x) * dx + (c.z - r.z) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(r.x + dx * t - c.x, r.z + dz * t - c.z) < 1e-3;
      });
    };
    /*
      AU PIED D'UNE CLOISON EN T, TROIS ONGLETS SE FERMENT L'UN SUR L'AUTRE :
      entre eux reste un coin de maçonnerie qui n'est dans aucun des trois murs.
      Un bout dont les deux coins touchent des voisins aussi hauts est
      enfoui là — il affleurait au nu, en pointillé sombre, à chaque cloison.
    */
    const coinTenu = (c: Pt, y?: number) =>
      voisins.some((v) => {
        const qv = quads.get(v.id);
        if (!qv || !la(v, y)) return false;
        // Dedans, ou sur son contour : un angle posé contre le nu d'un troisième mur y est tenu aussi.
        return pointInPolygon(c, [qv.a1, qv.b1, qv.b2, qv.a2]) || surLeContour(c, v);
      });
    /*
      DEUX MORCEAUX D'UN MÊME MUR NE SE RECOUVRENT PAS — l'ancien et celui d'une
      pièce ajoutée couraient l'un sur l'autre de 14 cm, dans le même nu : la
      lumière, cuite pour chacun, y laissait un trait. Le second s'arrête où
      commence le premier.
    */
    const memeMur = (v: WallSeg) => Math.abs((v.b.x - v.a.x) * (w.b.z - w.a.z) - (v.b.z - v.a.z) * (w.b.x - w.a.x)) < 0.02 * len * (Math.hypot(v.b.x - v.a.x, v.b.z - v.a.z) || 1);
    const milieuDe = (m: WallSeg): Pt => ({ x: (m.a.x + m.b.x) / 2, z: (m.a.z + m.b.z) / 2 });
    const auBordDe = (c: Pt, sens: 1 | -1): Pt => {
      const u = { x: (-(w.b.x - w.a.x) / len) * sens, z: (-(w.b.z - w.a.z) / len) * sens };
      const devers = (m: Pt) => Math.sign((m.x - c.x) * u.z - (m.z - c.z) * u.x);
      for (const v of voisins) {
        const qv = quads.get(v.id);
        if (!qv || rangDuMur.get(v.id)! > rangDuMur.get(w.id)! || !memeMur(v) || v.yCenter + v.height / 2 < bas + w.height - 0.01 || devers(milieuDe(v)) !== devers(milieuDe(w))) continue;
        for (const [r, e] of [[qv.a1, qv.b1], [qv.b1, qv.a1], [qv.a2, qv.b2], [qv.b2, qv.a2]]) {
          const avance = (e.x - c.x) * u.x + (e.z - c.z) * u.z;
          const derriere = (r.x - c.x) * u.x + (r.z - c.z) * u.z;
          if (derriere < 1e-3 && avance > 1e-3 && avance < Math.min(0.6, len / 2) && Math.abs((e.x - c.x) * u.z - (e.z - c.z) * u.x) < 1e-3 && Math.abs((r.x - c.x) * u.z - (r.z - c.z) * u.x) < 1e-3) return e;
        }
      }
      return c;
    };
    q = { ...q, a1: auBordDe(q.a1, -1), a2: auBordDe(q.a2, -1), b1: auBordDe(q.b1, 1), b2: auBordDe(q.b2, 1) };
    // Contre le cœur d'un nœud, qui monte au plus haut de ses murs : le bout est tenu sur toute sa hauteur.
    const auCoeur = (A: Pt, B: Pt) => jonctions.some((j) => [A, B].every((c) => j.some((k) => Math.hypot(k.x - c.x, k.z - c.z) < 1e-3)));
    const ferme = (A: Pt, B: Pt, y?: number) => auCoeur(A, B) || (coinTenu(A, y) && coinTenu(B, y));
    const clos = { a: ferme(q.a1, q.a2), b: ferme(q.b1, q.b2) };
    /*
      DEUX MURS DE HAUTEURS DIFFÉRENTES — relevé du patron (02/01/2027) : à chaque
      angle, des fentes blanches. Le bout du plus haut, caché en bas par son
      voisin, se voit au-dessus de lui : on ne dessine que cette part.
    */
    const ceQuiDepasse = (cache: (y: number) => boolean): [number, number][] => {
      const coupes = [...new Set([0, w.height, ...voisins.flatMap((v) => [v.yCenter - v.height / 2 - bas, v.yCenter + v.height / 2 - bas])])]
        .filter((y) => y >= 0 && y <= w.height)
        .sort((y, z) => y - z);
      return coupes.slice(1).flatMap((y, k): [number, number][] => (y - coupes[k] > 0.005 && !cache(bas + (coupes[k] + y) / 2) ? [[coupes[k], y]] : []));
    };
    /*
      UN MUR QUI TRAVERSE SON VOISIN JUSQU'AU NU D'EN FACE — ceux d'une pièce
      ajoutée contre une façade — y affleure du même trait : chacun de ses
      coins s'arrête avant, dans l'épaisseur.
    */
    const rentrer = (c: Pt, sens: 1 | -1): Pt => {
      const vers = (d: number): Pt => ({ x: c.x - ((w.b.x - w.a.x) / len) * d * sens, z: c.z - ((w.b.z - w.a.z) / len) * d * sens });
      // Le morceau suivant du même mur part de ce coin : reculer le fendrait d'un centimètre.
      const suite = voisins.some((v) => memeMur(v) && surLeContour(c, v));
      if (suite || !dansUnVoisin(vers(0.004)) || dansUnVoisin(vers(-0.004))) return c;
      // Au cœur de la maçonnerie : à un centimètre du nu, vu par la tranche, il perçait encore.
      return vers([0.12, 0.09, 0.07, 0.05, 0.03].find((d) => dansUnVoisin(vers(d)) && dansUnVoisin(vers(2 * d - 0.01))) ?? 0.01);
    };
    const [a1, a2, b1, b2] = [rentrer(q.a1, -1), rentrer(q.a2, -1), rentrer(q.b1, 1), rentrer(q.b2, 1)];
    const enfouiDebut = clos.a || (a1 !== q.a1 && a2 !== q.a2) || enfoui(q.a1, q.a2, -1) || enfoui(a1, a2, -1);
    const enfouiFin = clos.b || (b1 !== q.b1 && b2 !== q.b2) || enfoui(q.b1, q.b2, 1) || enfoui(b1, b2, 1);
    const q0 = q;
    const rentres = (A: Pt, A0: Pt, B: Pt, B0: Pt, y: number) => A !== A0 && B !== B0 && dansUnVoisin(A, y) && dansUnVoisin(B, y);
    const depasse = {
      a: enfouiDebut ? ceQuiDepasse((y) => ferme(q0.a1, q0.a2, y) || rentres(a1, q0.a1, a2, q0.a2, y) || enfoui(q0.a1, q0.a2, -1, y) || enfoui(a1, a2, -1, y)) : [],
      b: enfouiFin ? ceQuiDepasse((y) => ferme(q0.b1, q0.b2, y) || rentres(b1, q0.b1, b2, q0.b2, y) || enfoui(q0.b1, q0.b2, 1, y) || enfoui(b1, b2, 1, y)) : [],
    };
    q = { ...q, a1, a2, b1, b2 };
    /*
      UNE FAÇADE CONTINUE N'A PAS DE COUTURE — deux murs dans le
      prolongement l'un de l'autre, de même épaisseur (une façade coupée au
      pied d'une cloison), ne cernent pas leur jonction : c'est un même mur.
    */
    const ux = (w.b.x - w.a.x) / len;
    const uz = (w.b.z - w.a.z) / len;
    const prolonge = (p: Pt, sens: 1 | -1) =>
      voisins.some((v) => {
        const lv = Math.hypot(v.b.x - v.a.x, v.b.z - v.a.z);
        if (lv < 1e-6 || Math.abs(epaisseurDe(v) - epaisseurDe(w)) > 0.01) return false;
        if (Math.abs(ux * (v.b.z - v.a.z) / lv - uz * (v.b.x - v.a.x) / lv) > 0.02) return false;
        const pres = (r: Pt) => Math.hypot(r.x - p.x, r.z - p.z) < 1e-3;
        const autre = pres(v.a) ? v.b : pres(v.b) ? v.a : null;
        return !!autre && ((autre.x - p.x) * ux + (autre.z - p.z) * uz) * sens > 0;
      });
    const coutureDebut = prolonge(w.a, -1);
    const coutureFin = prolonge(w.b, 1);
    const mine = holes.get(w.id) ?? [];
    for (const panel of wallPanels(mine, w.height)) {
      const chants = {
        ...panel.chants,
        ...(enfouiDebut && panel.t0 < 1e-6 ? { debut: depasse.a } : {}),
        ...(enfouiFin && panel.t1 > 1 - 1e-6 ? { fin: depasse.b } : {}),
      };
      const montants =
        (coutureDebut && panel.t0 < 1e-6) || (coutureFin && panel.t1 > 1 - 1e-6)
          ? {
              ...panel.chants,
              ...(coutureDebut && panel.t0 < 1e-6 ? { debut: [] as [number, number][] } : {}),
              ...(coutureFin && panel.t1 > 1 - 1e-6 ? { fin: [] as [number, number][] } : {}),
            }
          : panel.chants;
      pushWallBlock(q, panel.t0, panel.t1, panel.y0, panel.y1, {
        ...skin,
        ...(pal.arase && panel.y1 > w.height - 1e-3 ? { top: pal.arase, topStroke: pal.arase, dessous: dessus } : {}),
        chants,
        montants,
        axe: w,
        // Rien devant : le pan reste d'un seul tenant (voir `devantLeMur`).
        whole: !litige,
        closeBottom: panel.y0 > 1e-3,
        // Tous les morceaux d'un mur se classent à sa mi-hauteur : le mur
        // est un plan, pas une collection de tuiles.
        depthY: w.height / 2,
      });
    }
    /*
      UN HUBLOT EST ROND. Les morceaux de mur se découpent d'équerre : on
      rend à la maçonnerie les quatre coins entre le carré et le cercle, sur
      les deux nus, à la teinte du mur — et le contour du carré s'efface.
    */
    for (const h of mine) {
      if (!estRond(h.seg)) continue;
      const nus = [
        { p: auNu(w, q.a1, q.b1, h.t0), r: auNu(w, q.a1, q.b1, h.t1), fond: fondPlus, dehors: !plusIsInner },
        { p: auNu(w, q.a2, q.b2, h.t1), r: auNu(w, q.a2, q.b2, h.t0), fond: fondMoins, dehors: plusIsInner },
      ];
      const auBord = (f: P3) =>
        f.y > h.y0 - 1e-3 &&
        f.y < h.y1 + 1e-3 &&
        nus.some(({ p, r }) => {
          const d = pointOnSeg({ x: f.x, z: f.z }, p, r);
          return d.dist < 1e-3;
        });
      for (let k = faces.length - 1; k >= avantMur; k--) {
        if (faces[k].pts.length === 2 && faces[k].pts.every(auBord)) faces.splice(k, 1);
      }
      const ym = (h.y0 + h.y1) / 2;
      const ry = (h.y1 - h.y0) / 2;
      for (const { p, r, fond, dehors } of nus) {
        const en = (s: number, y: number): P3 => ({ ...lerp3(p, r, s), y });
        const arc = (i: number) => {
          const t = (i / FACETTES_DU_QUART) * (Math.PI / 2);
          return en(0.5 + 0.5 * Math.cos(t), ym + ry * Math.sin(t));
        };
        for (let k = 0; k < 4; k++) {
          const coin = en(k === 0 || k === 3 ? 1 : 0, k < 2 ? h.y1 : h.y0);
          for (let i = 0; i < FACETTES_DU_QUART; i++) {
            const n0 = k * FACETTES_DU_QUART + i;
            faces.push({
              pts: [coin, arc(n0 + 1), arc(n0)],
              fill: fond,
              stroke: null,
              shade: true,
              captured: !!teinteMur,
              normal: outwardOf(p, r),
              cutaway: dehors,
              depthAt: { x: (p.x + r.x) / 2, y: w.height / 2, z: (p.z + r.z) / 2 },
            });
          }
        }
      }
    }

    // ---------------------------------------- portes / fenêtres du mur
    /*
      LA MENUISERIE SE POSE DANS LE TROU PERCÉ — enquête 3D : deux baies qui
      se chevauchent voient leur trou rogné (`wallPanels`), mais la fenêtre
      en volume gardait sa largeur lue et entrait de 20 cm dans la porte.
    */
    const perce = new Map<WallHole, { t0: number; t1: number }>();
    {
      let curseur = 0;
      for (const h of [...mine].sort((x, y) => x.t0 - y.t0)) {
        const t0 = Math.max(curseur, h.t0);
        const t1 = Math.max(t0, Math.min(1, h.t1));
        perce.set(h, { t0, t1 });
        curseur = Math.max(curseur, t1);
      }
    }
    /** Ce que la menuiserie remplit : le trou percé ici, et sa suite sur le morceau voisin. */
    const rempli = (h: WallHole) => {
      const { t0, t1 } = perce.get(h) ?? h;
      return h.tout ? { t0: t0 < 1e-3 ? Math.min(t0, h.tout.t0) : t0, t1: t1 > 1 - 1e-3 ? Math.max(t1, h.tout.t1) : t1 } : { t0, t1 };
    };
    for (const hole of mine) {
      // Le trou d'un mur confondu : percé, mais rien ne s'y pose deux fois.
      if (hole.secondaire) continue;
      /*
        UNE PORTE EST UN TROU, PAS UN PANNEAU DE PLUS.

        Relevé de chantier, capture à l'appui : « en choisissant la porte,
        elle est opaque, pas d'ouverture réelle ». Le mur était bien bâti
        AUTOUR de la baie — trumeaux, linteau — puis le trou se rebouchait
        d'un aplat de la couleur des portes : un rectangle beige sur un mur
        beige, qui ne disait ni qu'on passe là, ni de quel côté ça s'ouvre.

        Une porte se dessine donc comme une baie — le pourtour du vide, on
        voit à travers — et porte son SEUIL, qui dit qu'ici on ferme. Le
        sens d'ouverture, lui, reste l'affaire du plan : voir la note du
        seuil, plus bas, pour le vantail en volume qu'on a écarté.
      */
      const porte = hole.seg.type === 'door';
      /*
        Une baie libre ou une porte, ça se TRAVERSE : pas de panneau, et
        PLUS DE POURTOUR EN POINTILLÉ — relevé du patron : « enlève les
        pointillés des ouvertures sur le plan 3D ». Le tireté cernait le
        vide sur les deux faces du mur : un trait de dessin technique posé
        sur une maquette, qui se lisait comme un gabarit à découper. Le trou
        se dit tout seul — le mur s'arrête, ses tableaux tournent dans
        l'épaisseur, on voit au travers —, et la porte garde ce qui la
        distingue d'une baie : son SEUIL.
      */
      if (porte || estTraversante(hole.seg)) {
        // Entre deux pièces, la carte graphique prolonge leurs sols jusqu'à la barre (voir `seuils`).
        const bornes = perce.get(hole) ?? hole;
        const pas =
          opts.plinthes && (opts.showSol ?? opts.showSurfaces) && hole.y0 < 0.02 && bornes.t1 - bornes.t0 > 1e-3
            ? pasDePorte(
                {
                  a1: auNu(w, q.a1, q.b1, bornes.t0),
                  b1: auNu(w, q.a1, q.b1, bornes.t1),
                  b2: auNu(w, q.a2, q.b2, bornes.t1),
                  a2: auNu(w, q.a2, q.b2, bornes.t0),
                },
                solsDesPieces,
                mixHex(pal.plinthe ?? pal.wall, '#8F9396', 0.55),
              )
            : null;
        if (pas) faces.push(...pas);
        /*
          LE SEUIL — ce qui distingue une porte d'un trou dans un mur.

          UN VANTAIL EN VOLUME A ÉTÉ ESSAYÉ, ET ÉCARTÉ. Le plan 2D dessine
          le battant ouvert à l'équerre et son quart de cercle ; le porter en
          trois dimensions paraissait aller de soi. La mesure a dit non : sur
          la chambre meublée du banc d'audit — porte de 90 sur le mur ouest,
          lit à quarante-cinq centimètres de là — le vantail ouvert TRAVERSE
          le lit. Deux volumes qui s'interpénètrent n'ont pas d'ordre de
          peinture : l'audit comptait cent dix recouvrements, et le chantier
          aurait vu une porte plantée dans un matelas. Le débattement réel
          demanderait de connaître ce qui l'encombre, meuble par meuble, à
          chaque image — c'est le prix qu'on a refusé AU CANEVAS. La carte
          graphique, elle, a un tampon de profondeur : elle reçoit le
          vantail en volume, ouvert sans rien heurter (`portesAPoser`).

          Reste ce qu'un seuil dit à lui seul : ici on FERME, alors qu'une
          baie libre se traverse. Il tient dans l'épaisseur du mur, ne
          rencontre donc rien, et se lit de tous les angles.
        */
        if (porte) {
          // Le vantail en volume se pose après les meubles : voir `portesAPoser`.
          if (!hole.suite) portesAPoser.push({ seg: hole.seg, w, ...rempli(hole), y0: hole.y0, y1: hole.y1 });
          const teinte = opts.colorOpenings ? pal.door : pal.opening;
          if (!pas) pushWallBlock(q, hole.t0, hole.t1, hole.y0, hole.y0 + 0.02, {
            axe: w,
            fill: teinte,
            top: mixHex(teinte, '#FFFFFF', 0.25),
            stroke: mixHex(teinte, '#000000', 0.12),
            topStroke: mixHex(teinte, '#000000', 0.12),
            shade: true,
            depthY: w.height / 2,
          });
        }
        continue;
      }
      const captured = opts.showTextures ? hole.seg.color : undefined;
      const paint = opts.colorOpenings
        ? hole.seg.type === 'door'
          ? pal.door
          : pal.window
        : captured ?? pal.opening;
      /*
        LE SEUIL D'UNE BAIE QUI DESCEND AU SOL — même relevé que plus haut
        (« on voit l'intérieur depuis l'extérieur »). Une fenêtre a son
        allège, qui ferme le bas de l'embrasure ; une porte-fenêtre n'en a
        pas, et le sol de la pièce s'arrête au nu intérieur : entre la façade
        et le dormant restait une rainure ouverte sur le vide, sur toute la
        largeur. Elle reçoit le seuil d'une porte, d'un nu à l'autre, un rien
        plus bas que la traverse du dormant pour ne pas s'y confondre.
      */
      if (hole.y0 <= 1e-3) {
        pushWallBlock(q, hole.t0, hole.t1, hole.y0, hole.y0 + 0.015, {
          axe: w,
          fill: paint,
          top: mixHex(paint, '#FFFFFF', 0.25),
          stroke: mixHex(paint, '#000000', 0.12),
          topStroke: mixHex(paint, '#000000', 0.12),
          shade: true,
          depthY: w.height / 2,
        });
      }
      /**
       * UNE MENUISERIE N'EST PAS UN CAISSON.
       *
       * Elle était bâtie comme un bloc de mur : ses six faces cernées du
       * même trait gris que la maçonnerie, et enfoncée de 22 % dans
       * l'épaisseur. À l'écran, ça donnait un halo d'arêtes autour de
       * chaque fenêtre — le dormant, le tableau, le linteau, chacun son
       * trait — et, sous un angle rasant, on voyait le JOUR entre le
       * vitrage et le nu du mur : le mur paraissait percé de part en part.
       *
       * Le vitrage remplit donc l'épaisseur (plus de retrait, donc plus de
       * jour), et ne porte plus de contour propre : c'est son aplat qui la
       * dessine, comme une vitre. Le mur, lui, garde les siens — ce sont
       * eux qui donnent la baie.
       */
      const avantMenuiserie = faces.length;
      pushWallBlock(q, hole.t0, hole.t1, hole.y0, hole.y1, {
        axe: w,
        fill: paint,
        top: mixHex(paint, '#FFFFFF', 0.3),
        stroke: paint,
        topStroke: mixHex(paint, '#FFFFFF', 0.3),
        captured: !!captured,
        // Légèrement en retrait, mais SANS flancs : le tableau du mur est
        // dessiné par les panneaux voisins, en maçonnerie. Deux surfaces au
        // même endroit se disputaient l'affichage — d'où l'épaisseur bleue
        // qui apparaîssait sur le côté d'une fenêtre selon l'angle.
        shrink: 0.06,
        facesSeules: true,
        // La menuiserie appartient au plan du mur : elle s'y classe avec lui.
        depthY: w.height / 2,
      });
      /*
        LA FENÊTRE EN VOLUME — relevé du patron : « fais aussi un 3D pour les
        ouvrants baie et fenêtres, avec le bleu de dehors pour les espaces
        vitrés ». Le canevas garde son aplat ; la carte graphique, elle, le
        saute (`enVolume`) et reçoit la vraie menuiserie (`fenetresAPoser`).
      */
      const enVolume = hole.seg.type === 'window';
      if (estRond(hole.seg)) {
        for (let k = avantMenuiserie; k < faces.length; k++) faces[k].pts = enRond(faces[k].pts);
      }
      if (enVolume && !hole.suite) fenetresAPoser.push({ seg: hole.seg, w, ...rempli(hole), y0: hole.y0, y1: hole.y1 });
      for (let k = avantMenuiserie; k < faces.length; k++) {
        faces[k].menuiserie = true;
        if (enVolume) faces[k].enVolume = true;
      }
      /*
        LE COFFRE DE VOLET EN VOLUME — relevé du patron : « il y a bien un
        coffrage, donc une forme différente d'un mur plat ». Quand le
        maillage LiDAR l'a mesuré (`coffreLidar`), il avance de sa saillie
        dans la pièce, au-dessus de la baie, sur sa largeur et cinq
        centimètres de part et d'autre. Un coffre déclaré à la main n'a pas
        de saillie : un tunnel noyé dans la maçonnerie ne se voit pas.
      */
      const saillie = hole.seg.coffreSaillie ?? 0;
      const coffreH = hole.seg.coffre ?? 0;
      if (q && saillie > 0.02 && coffreH > 0.02 && hole.y1 < w.height - 0.02) {
        const nuA = plusIsInner ? q.a1 : q.a2;
        const nuB = plusIsInner ? q.b1 : q.b2;
        const devant = (p: Pt) => ({ x: p.x + versLaPiece.x * saillie, z: p.z + versLaPiece.z * saillie });
        const marge = 0.05 / len;
        /*
          LA BOÎTE DANS LE BON SENS — relevé du patron : « le coffrage est
          ouvert, on voit le bleu ciel de l'extérieur ». Un bloc oriente ses
          faces d'après le sens du mur : son côté « 1 » est le côté +n. Quand
          la pièce est du côté −n, la face avant du coffre doit donc être
          son côté « 2 » — sinon toutes ses faces regardent vers le dedans,
          et la carte graphique, qui ne dessine pas une face vue de dos,
          ouvre la boîte.
        */
        const boite = plusIsInner
          ? { a1: devant(nuA), b1: devant(nuB), b2: nuB, a2: nuA }
          : { a1: nuA, b1: nuB, b2: devant(nuB), a2: devant(nuA) };
        pushWallBlock(
          boite,
          Math.max(0, hole.t0 - marge),
          Math.min(1, hole.t1 + marge),
          hole.y1,
          Math.min(w.height, hole.y1 + coffreH),
          {
            axe: w,
            fill: fondDedans,
            top: dessus,
            stroke: pal.wallStroke,
            topStroke: pal.wallTopStroke,
            captured: !!teinteMur,
            closeBottom: true,
            depthY: w.height / 2,
          },
        );
      }
    }

    // Tout ce que ce mur vient de poser — pans, chants, couronnement,
    // menuiseries — appartient à sa pièce et regarde du même côté.
    for (let i = avantMur; i < faces.length; i++) {
      faces[i].roomId = roomOf(w);
      faces[i].roomSide = versLaPiece;
      faces[i].wallId = w.id;
      /*
        PLUS DE MUR EN VRAIE IMAGE — relevé du patron : « enlève la
        récupération exacte des couleurs et des décors, c'est jamais
        qualitatif ». Les orthophotos d'un ancien plan restent dans ses
        données, mais la 3D n'en pose plus : le mur porte sa couleur
        majoritaire, ou la peinture choisie.
      */
    }
  }

  // ------------------------------------------------------------- gaines
  /**
   * LA GAINE EST UN TUBE, pas un trait.
   *
   * Section carrée de vingt-cinq millimètres — un ICTA 25, celui qu'on
   * tire pour du 2,5 mm² — posée à cinq centimètres du nu de la dalle,
   * dans la chape. Quatre faces par tronçon, pas une de plus : un
   * appartement compte cent mètres de conduit, et un tube à douze pans les
   * ferait payer en images par seconde.
   *
   * La couleur est celle du chantier, orange ICTA, et les faces portent le
   * remplissage « annelure » : c'est la vue qui dessine les nervures, à
   * l'échelle de l'écran, là où des arêtes réelles coûteraient mille faces.
   */
  const R_GAINE = 0.0125;
  const gaineTeinte = '#E4702A';
  const tronc = (
    a: { x: number; y: number; z: number },
    b: { x: number; y: number; z: number },
  ) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-4) return;
    // Repère du tronçon : l'axe, puis deux perpendiculaires.
    const ux = dx / len;
    const uy = dy / len;
    const uz = dz / len;
    // Une première perpendiculaire, prise sur la verticale sauf si l'axe
    // l'est déjà (une remontée le long d'un mur).
    const vertical = Math.abs(uy) > 0.9;
    const px = vertical ? 1 : -uz;
    const py = 0;
    const pz = vertical ? 0 : ux;
    const pl = Math.hypot(px, py, pz) || 1;
    const p = { x: (px / pl) * R_GAINE, y: 0, z: (pz / pl) * R_GAINE };
    // La seconde : le produit vectoriel axe ∧ première.
    const qx = uy * p.z - uz * p.y;
    const qy = uz * p.x - ux * p.z;
    const qz = ux * p.y - uy * p.x;
    const ql = Math.hypot(qx, qy, qz) || 1;
    const q = {
      x: (qx / ql) * R_GAINE,
      y: (qy / ql) * R_GAINE,
      z: (qz / ql) * R_GAINE,
    };
    const coin = (
      base: { x: number; y: number; z: number },
      sp: number,
      sq: number,
    ) => ({
      x: base.x + p.x * sp + q.x * sq,
      y: base.y + p.y * sp + q.y * sq,
      z: base.z + p.z * sp + q.z * sq,
    });
    const signes: [number, number][] = [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ];
    for (let i = 0; i < 4; i++) {
      const s0 = signes[i];
      const s1 = signes[(i + 1) % 4];
      const pts = [
        coin(a, s0[0], s0[1]),
        coin(a, s1[0], s1[1]),
        coin(b, s1[0], s1[1]),
        coin(b, s0[0], s0[1]),
      ];
      // La normale sortante de cette face : le milieu des deux signes.
      const nx = (p.x * (s0[0] + s1[0])) / 2 + (q.x * (s0[1] + s1[1])) / 2;
      const ny = (p.y * (s0[0] + s1[0])) / 2 + (q.y * (s0[1] + s1[1])) / 2;
      const nz = (p.z * (s0[0] + s1[0])) / 2 + (q.z * (s0[1] + s1[1])) / 2;
      const nl = Math.hypot(nx, ny, nz) || 1;
      faces.push({
        pts,
        fill: gaineTeinte,
        stroke: '#9C4412',
        shade: true,
        normal: { x: nx / nl, y: ny / nl, z: nz / nl },
        ownerId: 'gaine',
      });
    }
  };

  for (const route of opts.routes ?? []) {
    const pts = route.path;
    if (pts.length < 2) continue;
    /*
      PAR LE PLAFOND — relevé du patron : « très souvent on passe par le
      plafond, et pas les murs, sauf pour les retombées vers les points
      d'élec ». Le tube court quatre centimètres sous le plafond (son rayon
      et un peu d'air : il ne traverse pas la dalle), monte du tableau au
      départ, retombe le long du mur à l'arrivée. Un pontage de prises, lui,
      court au mur à la hauteur des socles.
    */
    const pose = route.pose;
    if (pose) {
      const niveau = pose.kind === 'plafond' ? Math.max(0.1, pose.niveau - 0.04) : pose.niveau;
      for (let i = 1; i < pts.length; i++) {
        tronc(
          { x: pts[i - 1].x, y: niveau, z: pts[i - 1].z },
          { x: pts[i].x, y: niveau, z: pts[i].z },
        );
      }
      const debut = pts[0];
      const fin = pts[pts.length - 1];
      if (pose.depuis !== undefined && pose.depuis < niveau - 0.05) {
        tronc(
          { x: debut.x, y: pose.depuis, z: debut.z },
          { x: debut.x, y: niveau, z: debut.z },
        );
      }
      if (pose.jusqua !== undefined && pose.jusqua < niveau - 0.05) {
        tronc(
          { x: fin.x, y: niveau, z: fin.z },
          { x: fin.x, y: pose.jusqua, z: fin.z },
        );
      }
      continue;
    }
    const sol = 0.05;
    for (let i = 1; i < pts.length; i++) {
      tronc(
        { x: pts[i - 1].x, y: sol, z: pts[i - 1].z },
        { x: pts[i].x, y: sol, z: pts[i].z },
      );
    }
    // La remontée jusqu'à l'appareil : c'est elle qu'on cherche des yeux
    // quand on se demande par où arrive le fil.
    const haut = opts.routeHeights?.[route.id];
    const fin = pts[pts.length - 1];
    if (haut !== undefined && haut > 0.1) {
      tronc(
        { x: fin.x, y: sol, z: fin.z },
        { x: fin.x, y: haut, z: fin.z },
      );
    }
  }

  // ------------------------------------------- appareillage électrique
  // Une prise est un petit VOLUME plaqué sur la face du mur, pas une
  // pastille peinte dessus : elle porte ses normales sortantes comme le
  // reste du modèle, donc elle disparaît d'elle-même dès qu'on passe
  // derrière son mur, et rien ne peut la faire flotter au travers.
  const wallById = new Map(walls.map((w) => [w.id, w]));

  /**
   * Les appareils réunis se dessinent ENSEMBLE.
   *
   * Deux prises côte à côte, ce ne sont pas deux plaques qui se chevauchent :
   * c'est UNE plaque de 151 mm et deux mécanismes de 45 mm à 71 mm
   * d'entraxe. C'est ce que voit l'électricien sur le mur, et ce que le
   * modèle doit montrer — sans quoi une double prise ressemble à une prise
   * posée de travers sur une autre.
   */
  const appareils: PoseDAppareil[] = [];
  const lots = new Map<string, Fixture[]>();
  for (const f of opts.fixtures ?? []) {
    const cle = f.group ? `g:${f.group}:${f.wallId}:${f.side}` : `s:${f.id}`;
    const l = lots.get(cle);
    if (l) l.push(f);
    else lots.set(cle, [f]);
  }

  for (const lot of lots.values()) {
    yield;
    const w = wallById.get(lot[0].wallId);
    if (!w) continue;
    const face = wallFace(w, quads.get(w.id), lot[0].side);
    const avant = faces.length;

    /** Un point de la face : `dx` le long du mur, `out` en saillie. */
    const at = (fx: number, out: number): Pt => ({
      x: face.A.x + face.ux * fx + face.nx * out,
      z: face.A.z + face.uz * fx + face.nz * out,
    });

    /** Un volume plaqué sur le mur : de `out0` à `out1` en saillie. */
    const poser = (
      cx: number,
      largeur: number,
      cy: number,
      hauteur: number,
      out0: number,
      out1: number,
      fill: string,
      stroke: string,
    ) => {
      const hx = largeur / 2;
      pushWallBlock(
        {
          a1: at(cx - hx, out1),
          b1: at(cx + hx, out1),
          b2: at(cx + hx, out0),
          a2: at(cx - hx, out0),
        },
        0,
        1,
        Math.max(0, cy - hauteur / 2),
        Math.max(0, cy - hauteur / 2) + hauteur,
        {
          fill,
          top: mixHex(fill, '#FFFFFF', 0.3),
          stroke,
          topStroke: stroke,
          shade: true,
          closeBottom: true,
        },
      );
    };

    // Les postes réels : une boîte d'encastrement par mécanisme, à
    // l'entraxe, qu'ils viennent d'un appareil multiposte du catalogue ou de
    // deux appareils réunis à la main.
    const postes = postesDuLot(lot, (f) => faceX(face, f.along));
    appareils.push(
      ...posesDUnLot(
        lot.map((f) => f.id).join('+'),
        w.id,
        postes,
        (fx, fy) => {
          // Un demi-millimètre devant le nu : le dos de la plaque ne se bat
          // pas avec le mur.
          const q = at(fx, 0.0005);
          return { x: q.x, y: fy, z: q.z };
        },
        { nx: face.nx, nz: face.nz },
        lot.some((f) => f.kind === 'applique')
          ? contexteDuPoint(pieceDeLaFace(w, lot[0].side, walls, opts.rooms), w.height, opts.rooms)
          : undefined,
      ),
    );

    // Un appareil hors gabarit — tableau, applique, thermostat large — n'est
    // pas de l'appareillage encastré : il garde son volume propre.
    const encastre = lot.every((f) => FIXTURES[f.kind].h <= 0.12);
    let x0: number;
    let x1: number;
    let y0: number;
    let y1: number;

    if (encastre) {
      x0 = Math.min(...postes.map((q) => q.x)) - PLAQUE / 2;
      x1 = Math.max(...postes.map((q) => q.x)) + PLAQUE / 2;
      y0 = Math.min(...postes.map((q) => q.y)) - PLAQUE / 2;
      y1 = Math.max(...postes.map((q) => q.y)) + PLAQUE / 2;
      // La plaque : blanche, comme sur le mur, et fine (8 mm).
      const blanc = mixHex(pal.object, '#FFFFFF', 0.72);
      poser(
        (x0 + x1) / 2,
        x1 - x0,
        (y0 + y1) / 2,
        y1 - y0,
        0.001,
        PLAQUE_EP,
        blanc,
        pal.objectStroke,
      );
      // Puis un mécanisme par poste, en saillie de la plaque.
      for (const q of postes) {
        const sp = FIXTURES[q.kind];
        const col = sp.color;
        poser(
          q.x,
          MECANISME,
          q.y,
          MECANISME,
          PLAQUE_EP,
          Math.max(PLAQUE_EP + 0.004, sp.depth),
          col,
          mixHex(col, '#000000', 0.4),
        );
      }
    } else {
      const f = lot[0];
      const sp = FIXTURES[f.kind];
      const cx = faceX(face, f.along);
      x0 = cx - sp.w / 2;
      x1 = cx + sp.w / 2;
      y0 = f.height - sp.h / 2;
      y1 = f.height + sp.h / 2;
      poser(
        cx,
        sp.w,
        f.height,
        sp.h,
        0.001,
        sp.depth,
        sp.color,
        mixHex(sp.color, '#000000', 0.4),
      );
    }

    // ---- Le tri en profondeur : un appareil se range AVEC SA TUILE.
    //
    // Deux erreurs successives, et la seconde vaut d'être écrite. Un pan de
    // mur se découpe en tuiles et chacune se trie sur SON centre, donc à
    // mi-hauteur du pan ; une prise se triait sur son propre centre, à
    // 25 cm du sol. Le terme d'altitude de la profondeur la mettait un
    // mètre DERRIÈRE le mur qui la porte, et le mur la repeignait : à
    // l'écran, plus un seul appareil, seulement ses cotes.
    //
    // Le premier remède — même hauteur, plus un biais d'une demi-tuile — a
    // guéri ça et provoqué l'inverse : un biais est une avance CONSTANTE,
    // qui faisait aussi passer l'appareil devant le mur vu de dos. On voyait
    // les prises au travers des cloisons.
    //
    // Le bon repère n'a rien d'approximatif : c'est le centre exact de la
    // tuile qui porte l'appareil, avancé d'un millimètre vers la pièce. Vu
    // de face, ce millimètre compte positivement et l'appareil passe juste
    // après sa tuile ; vu de dos, il compte négativement et le mur le
    // recouvre. Aucun biais, donc aucun cas où l'un l'emporte à tort.
    const xm = (x0 + x1) / 2;
    const ym = (y0 + y1) / 2;
    const saillie = 0.001 + PLAQUE_EP;
    /*
      UNE SEULE RANGÉE, comme le mur lui-même.

      Ce repère sert à savoir de quelle TUILE dépend un appareil, pour que le
      tri le pose juste devant elle. Il comptait les rangées de la texture —
      quatre — alors que le mur, depuis qu'il est uni, n'en dessine plus
      qu'une. Deux découpages différents pour la même maçonnerie, et
      l'appareil se serait référé à une tuile qui n'existe pas.
    */
    const rows = 1;
    const xOf = (t: number) => (lot[0].side > 0 ? t : 1 - t) * face.len;
    let xa = 0;
    let xb = face.len;
    let ya = 0;
    let yz = w.height;
    for (const panel of wallPanels(holes.get(w.id) ?? [], w.height)) {
      const e0 = xOf(panel.t0);
      const e1 = xOf(panel.t1);
      const lo = Math.min(e0, e1);
      const hi = Math.max(e0, e1);
      if (xm < lo - 1e-6 || xm > hi + 1e-6) continue;
      if (ym < panel.y0 - 1e-6 || ym > panel.y1 + 1e-6) continue;
      xa = lo;
      xb = hi;
      ya = panel.y0;
      yz = panel.y1;
      break;
    }
    const largeurPan = Math.max(1e-6, xb - xa);
    const cols = Math.max(1, Math.ceil(largeurPan / step));
    const tw = largeurPan / cols;
    const hautPan = Math.max(1e-6, yz - ya);
    const rh = hautPan / rows;
    const ri = Math.min(rows - 1, Math.max(0, Math.floor((ym - ya) / rh)));
    const yTuile = ya + (ri + 0.5) * rh;
    /** Le point de tri de la tuile qui contient cette abscisse de face. */
    const tuileDe = (xf: number): P3 => {
      const k = Math.min(cols - 1, Math.max(0, Math.floor((xf - xa) / tw)));
      const a2 = facePoint(face, xa + (k + 0.5) * tw, saillie);
      return { x: a2.x, y: yTuile, z: a2.z };
    };
    const c0 = Math.min(cols - 1, Math.max(0, Math.floor((x0 - xa) / tw)));
    const c1 = Math.min(cols - 1, Math.max(0, Math.floor((x1 - xa) / tw)));
    const refs: P3[] = [];
    for (let k = c0; k <= c1; k++) {
      const a2 = facePoint(face, xa + (k + 0.5) * tw, saillie);
      refs.push({ x: a2.x, y: yTuile, z: a2.z });
    }
    // Le DOS d'une plaque n'existe pour personne : il est plaqué au nu du
    // mur, à un millimètre. On ne peut le voir qu'en se plaçant DANS la
    // maçonnerie — c'est-à-dire jamais —, et large comme il est, il se
    // triait mal vu de l'autre côté de la cloison : il traversait.
    for (let i = faces.length - 1; i >= avant; i--) {
      const nf = faces[i].normal;
      if (nf && nf.x * face.nx + nf.z * face.nz < -0.9) faces.splice(i, 1);
    }
    for (let i = avant; i < faces.length; i++) {
      const fa = faces[i];
      // L'appareil appartient à une FACE de mur : il n'existe que pour qui
      // regarde ce côté-là.
      fa.facing = { x: face.nx, y: 0, z: face.nz };
      fa.appareil = true;
      /*
        ET IL SE PEINT AVEC LE CONTENU DE LA PIÈCE QU'IL DESSERT.

        Un appareil est posé SUR un mur, mais il se voit depuis la pièce :
        il appartient donc à la couche du contenu, entre le mur du fond et
        le mur de devant. Sans ça, une prise se rangeait avec la maçonnerie
        et le mobilier lui passait dessus.
      */
      fa.roomId = roomOf(w);
      fa.roomSide = undefined;
      // Une prise part avec son mur : montrer l'appareillage d'une cloison
      // qu'on a retirée le ferait flotter en l'air.
      fa.wallId = w.id;
      const nf = fa.normal;
      const devant = !!nf && nf.x * face.nx + nf.z * face.nz > 0.9;
      // La façade se compare à TOUTES les tuiles qu'elle recouvre. Les
      // flancs, eux, tiennent chacun dans UNE tuile : on prend la leur, pas
      // celle du milieu de l'appareil — sinon un flanc de tableau se
      // retrouvait trié avec une tuile voisine, et repassait devant le dos
      // du mur quand on regardait la cloison de l'autre côté.
      // Toute face qui S'ÉTEND sur plusieurs tuiles se compare à toutes :
      // le dessus d'un tableau de 55 cm en couvre deux, et la tuile qu'on
      // n'aurait pas prise repassait devant — c'est le liseré blanc qui
      // mordait le coin de l'appareil.
      const xs = fa.pts.map(
        (q) => (q.x - face.A.x) * face.ux + (q.z - face.A.z) * face.uz,
      );
      const large = Math.max(...xs) - Math.min(...xs) > tw * 0.5;
      if ((devant || large) && refs.length > 1) {
        fa.depthRefs = refs;
        fa.depthFacing = { x: face.nx, y: 0, z: face.nz };
      } else {
        const cxf =
          fa.pts.reduce(
            (s2, q) => s2 + (q.x - face.A.x) * face.ux + (q.z - face.A.z) * face.uz,
            0,
          ) / fa.pts.length;
        fa.depthAt = tuileDe(cxf);
      }
    }
  }

  // ------------------------- ouvertures sans mur d'accueil identifiable
  // Rare (mur supprimé à l'édition) : le bloc est posé sur sa propre emprise.
  for (const o of openings) {
    if (holes.has(`used:${o.id}`)) continue;
    const yb = Math.max(0, o.yCenter - o.height / 2 - floorY);
    const captured = opts.showTextures ? o.color : undefined;
    const paint = opts.colorOpenings
      ? o.type === 'door'
        ? pal.door
        : pal.window
      : captured ?? pal.opening;
    const dx = o.b.x - o.a.x;
    const dz = o.b.z - o.a.z;
    const l = Math.hypot(dx, dz) || 1;
    const h = { x: (-dz / l) * (WALL_T / 2), z: (dx / l) * (WALL_T / 2) };
    const box = {
      a1: { x: o.a.x + h.x, z: o.a.z + h.z },
      b1: { x: o.b.x + h.x, z: o.b.z + h.z },
      b2: { x: o.b.x - h.x, z: o.b.z - h.z },
      a2: { x: o.a.x - h.x, z: o.a.z - h.z },
    };
    pushWallBlock(box, 0, 1, yb, yb + o.height, {
      fill: paint,
      top: mixHex(paint, '#FFFFFF', 0.3),
      stroke: pal.wallStroke,
      topStroke: pal.wallStroke,
      captured: !!captured,
      closeBottom: true,
    });
  }

  yield;
  const pieceDe = (o: ObjectData): string => pieceDuMeubleDansLePlan(o, parts);
  const parPiece = new Map<string, ObjectData[]>();
  for (const o of objects) parPiece.set(pieceDe(o), [...(parPiece.get(pieceDe(o)) ?? []), o]);
  // La cuisine se dessine d'un seul tenant : un plan de travail, un nu, une teinte (voir `dessinerLaCuisine`).
  const enCuisine = new Map([...parPiece.values()].flatMap((os) => [...dessinerLaCuisine(os, walls, floorY)]));
  // Un ruban posé sous les meubles hauts suit leur dessous, tel qu'il se dessine.
  const meublesHauts = lesMeublesHauts(objects.map((o) => toFootprint(enCuisine.get(o)?.objet ?? o)), floorY);

  // ----------------------------------------------------------- plafond
  //
  // Un appareil de plafond est une PASTILLE ÉPAISSE, à son diamètre réel :
  // un spot de 9 cm reste un spot de 9 cm. Elle porte sa teinte de famille
  // — lumière, sécurité, ventilation —, la même que sur le plan et dans
  // le dossier, et son dessus est peint comme son dessous : dans une
  // maquette ouverte, on la regarde par au-dessus.
  for (const cl of opts.ceiling ?? []) {
    const spec = CEILINGS[cl.kind];
    /*
      AU PLAFOND DE SA PIÈCE, FAUX PLAFOND COMPRIS — agent testeur PLAN 3D :
      la hauteur se prenait sur le plus haut mur de la pièce. Un séjour
      baissé à 2,30 garde ses murs mitoyens à 2,50 (voir `setRoomHeight`) :
      son plafond se dessinait à 2,30, ses points lumineux à 2,50 — vingt
      centimètres au-dessus, invisibles de l'intérieur, flottant sur la
      maquette. C'est la hauteur de la pièce qui commande, comme le plafond.
    */
    const partDuPlafond = parts.find((p) => p.roomId === cl.roomId);
    const mursDeLaPiece = walls.filter((w) => roomOf(w) === cl.roomId);
    const haut = partDuPlafond
      ? hauteurDeLaPiece(partDuPlafond)
      : (mursDeLaPiece.length > 0 ? mursDeLaPiece : walls).reduce((m, w) => Math.max(m, w.height), 0);
    if (!(haut > 0.5)) continue;
    /*
      LE RUBAN LED : une bande bleue juste sous le plafond, le long de son
      tracé — dessus et dessous, pour qu'on la voie d'en haut comme d'en
      bas —, et sa joue de trois centimètres, qu'on voit de face en visite :
      à hauteur d'œil, une bande à plat sous le plafond se lit par la tranche,
      c'est-à-dire pas du tout. Pas de modèle à poser : c'est une ligne de
      lumière (`sansModele`).
    */
    if (cl.kind === 'led') {
      const tr = cl.trace ?? [];
      const chemin = cl.ferme && tr.length > 2 ? [...tr, tr[0]] : tr;
      const sousMeubles = dessousDuRuban(tr, cl.ferme, meublesHauts);
      const porteur = sousMeubles === null ? haut : Math.min(haut, sousMeubles);
      const yb = porteur - 0.03;
      /*
        ET SON DIFFUSEUR, EN VRAI MODÈLE — c'est lui qu'on voit dans la
        visite, toujours éteint (voir `ruban`, `lampesDeLaScene`). La bande
        bleue reste sur la maquette : c'est elle qu'on voit de loin.

        DANS LA PIÈCE, PAS DE SYMBOLE BLEU — capture du patron, 30/12/2026 :
        en visite, la bande bleue se lisait comme un trait de plan collé au
        plafond. Le vrai profilé la remplace (voir `profileDuRuban`) ; la vue
        en JavaScript, celle de la photo, garde la bande, en blanc opalin.
      */
      const dedans = !!opts.plafonds;
      if (tr.length >= 2) {
        appareils.push({
          id: `cl-${cl.id}`,
          genre: 'plafond',
          plafond: 'led',
          x: tr[0].x,
          y: porteur,
          z: tr[0].z,
          nx: 0,
          nz: 0,
          trace: tr.map((q) => ({ x: q.x - tr[0].x, z: q.z - tr[0].z })),
          ferme: cl.ferme,
          luminaire: luminaireDe(cl.luminaire, 'led', contexteDuPoint(cl.roomId, haut, opts.rooms)),
        });
      }
      const teinteDuRuban = dedans ? '#F3F1EA' : spec.color;
      for (let i = 0; i + 1 < chemin.length; i++) {
        const p = chemin[i];
        const q = chemin[i + 1];
        const L = Math.hypot(q.x - p.x, q.z - p.z);
        if (L < 1e-6) continue;
        const nx = (-(q.z - p.z) / L) * 0.02;
        const nz = ((q.x - p.x) / L) * 0.02;
        const bande = [
          { x: p.x + nx, y: yb, z: p.z + nz },
          { x: q.x + nx, y: yb, z: q.z + nz },
          { x: q.x - nx, y: yb, z: q.z - nz },
          { x: p.x - nx, y: yb, z: p.z - nz },
        ];
        const milieu: P3 = { x: (p.x + q.x) / 2, y: yb, z: (p.z + q.z) / 2 };
        const ruban = {
          stroke: null,
          shade: false,
          ownerId: `cl-${cl.id}`,
          roomId: cl.roomId,
          depthAt: milieu,
          appareil: true,
          // Dans la pièce, le profilé suffit : la carte graphique n'a pas besoin de la bande.
          ...(dedans && tr.length >= 2 ? null : { sansModele: true }),
        };
        for (const sens of [1, -1]) {
          faces.push({
            ...ruban,
            pts: sens > 0 ? bande : [...bande].reverse(),
            fill: teinteDuRuban,
            normal: { x: 0, y: sens, z: 0 },
          });
        }
        // La joue, sur l'axe du tracé : ses deux faces, une vers chaque côté.
        const joue = [
          { x: p.x, y: yb, z: p.z },
          { x: q.x, y: yb, z: q.z },
          { x: q.x, y: yb - 0.03, z: q.z },
          { x: p.x, y: yb - 0.03, z: p.z },
        ];
        for (const sens of [1, -1]) {
          faces.push({
            ...ruban,
            pts: sens > 0 ? joue : [...joue].reverse(),
            fill: mixHex(teinteDuRuban, '#FFFFFF', 0.35),
            normal: { x: (nx / 0.02) * sens, y: 0, z: (nz / 0.02) * sens },
          });
        }
      }
      continue;
    }
    /*
      LE SPOT AU SOL : sa pastille, au ras du sol — il éclaire vers le haut,
      il ne pend pas sous le plafond.
    */
    if (cl.kind === 'spotSol') {
      const rs = Math.max(0.04, spec.d / 2);
      const ys = 0.006;
      const disque = Array.from({ length: 10 }, (_, i) => ({
        x: cl.at.x + rs * Math.cos((i / 10) * Math.PI * 2),
        y: ys,
        z: cl.at.z + rs * Math.sin((i / 10) * Math.PI * 2),
      }));
      faces.push({
        pts: disque,
        fill: mixHex(spec.color, '#FFFFFF', 0.25),
        stroke: null,
        shade: false,
        normal: { x: 0, y: 1, z: 0 },
        ownerId: `cl-${cl.id}`,
        roomId: cl.roomId,
        depthAt: { x: cl.at.x, y: ys, z: cl.at.z },
        appareil: true,
        sansModele: true,
      });
      continue;
    }
    const r = Math.max(0.05, spec.d / 2);
    const y1 = haut - 0.01;
    const y0 = y1 - 0.06;
    const cotes = 10;
    const bord = (i: number): Pt => ({
      x: cl.at.x + r * Math.cos((i / cotes) * Math.PI * 2),
      z: cl.at.z + r * Math.sin((i / cotes) * Math.PI * 2),
    });
    const dessus = Array.from({ length: cotes }, (_, i) => bord(i));
    const centre: P3 = { x: cl.at.x, y: (y0 + y1) / 2, z: cl.at.z };
    appareils.push({
      id: `cl-${cl.id}`,
      genre: 'plafond',
      plafond: cl.kind,
      ...(cl.kind === 'dcl' || cl.kind === 'spot' || cl.kind === 'applique'
        ? { luminaire: luminaireDe(cl.luminaire, cl.kind, contexteDuPoint(cl.roomId, haut, opts.rooms, cl.at, objects)) }
        : null),
      x: cl.at.x,
      y: haut,
      z: cl.at.z,
      nx: 0,
      nz: 0,
    });
    for (let i = 0; i < cotes; i++) {
      const p = dessus[i];
      const q = dessus[(i + 1) % cotes];
      faces.push({
        pts: vquad(p, q, y0, y1),
        fill: spec.color,
        stroke: null,
        shade: true,
        normal: outwardOf(p, q),
        ownerId: `cl-${cl.id}`,
        roomId: cl.roomId,
        depthAt: centre,
        appareil: true,
      });
    }
    // Dessus et dessous : le même disque, deux normales opposées.
    for (const [y, sens] of [
      [y1, 1],
      [y0, -1],
    ] as [number, number][]) {
      const pts = dessus.map((p) => ({ x: p.x, y, z: p.z }));
      faces.push({
        pts: sens > 0 ? pts : [...pts].reverse(),
        fill: sens > 0 ? mixHex(spec.color, '#FFFFFF', 0.25) : spec.color,
        stroke: null,
        shade: false,
        normal: { x: 0, y: sens, z: 0 },
        ownerId: `cl-${cl.id}`,
        roomId: cl.roomId,
        depthAt: centre,
        appareil: true,
      });
    }
  }

  /** La pièce dont le contour contient ce point, s'il y en a une. */
  const pieceDuPoint = (p: Pt): string | undefined =>
    parts.find(
      (part) =>
        (part.surface?.pts.length ?? 0) >= 3 &&
        pointInPolygon(p, part.surface!.pts),
    )?.roomId;

  // ------------------------------------------------------------ jonctions
  /*
    LE CŒUR DES NŒUDS DE TROIS MURS — relevé du patron : « des triangles
    visibles dans les murs lors de jonctions ». Les chants des murs bordent
    ce cœur (voir `jonctionsDeMurs`), mais personne ne le couvrait : vu d'en
    haut, un puits dans l'arase. On lui pose son dessus, à la hauteur des
    murs qui s'y rejoignent et de la couleur de leur arase.
  */
  for (const j of jonctions) {
    const cx = j.reduce((a, p) => a + p.x, 0) / j.length;
    const cz = j.reduce((a, p) => a + p.z, 0) / j.length;
    const autour = pleins.filter((w) =>
      [w.a, w.b].some((p) => Math.hypot(p.x - cx, p.z - cz) < 0.3),
    );
    if (autour.length === 0) continue;
    const y = Math.max(...autour.map((w) => w.height));
    // Un rien plus large que son vide : bord à bord avec les murs, un pointillé clair le cernait.
    const milieu = { x: j.reduce((s, p) => s + p.x, 0) / j.length, z: j.reduce((s, p) => s + p.z, 0) / j.length };
    const deborde = (p: Pt) => {
      const d = Math.hypot(p.x - milieu.x, p.z - milieu.z) || 1;
      return { x: p.x + ((p.x - milieu.x) / d) * 0.004, y, z: p.z + ((p.z - milieu.z) / d) * 0.004 };
    };
    /*
      AU-DESSUS D'UN MUR PLUS BAS, SES FLANCS — relevé du patron (02/01/2027) :
      le cœur monte jusqu'au plus haut des murs du nœud ; là où un plus bas s'y
      appuie, rien ne fermait son côté, et on voyait le jour au pied de la cloison.
    */
    j.forEach((p, n) => {
      const r = j[(n + 1) % j.length];
      const bout = autour.filter((w) => {
        const q = quads.get(w.id)!;
        return [[q.a1, q.a2], [q.b1, q.b2]].some((e) => [p, r].every((c) => e.some((k) => Math.hypot(k.x - c.x, k.z - c.z) < 1e-3)));
      });
      if (bout.length === 0) return;
      const appui = Math.max(...bout.map((w) => w.height));
      if (y - appui < 0.005) return;
      const dehors = { x: r.z - p.z, z: p.x - r.x };
      const sens = dehors.x * ((p.x + r.x) / 2 - milieu.x) + dehors.z * ((p.z + r.z) / 2 - milieu.z) < 0 ? -1 : 1;
      const long = Math.hypot(dehors.x, dehors.z) || 1;
      panCourant += 1;
      faces.push({
        panId: panCourant,
        pts: vquad(p, r, appui, y),
        coeur: true,
        fill: flancDe.get(autour.find((w) => w.height === y)!.id) ?? pal.wall,
        stroke: null,
        shade: true,
        normal: { x: (dehors.x / long) * sens, y: 0, z: (dehors.z / long) * sens },
      });
    });
    panCourant += 1;
    faces.push({
      panId: panCourant,
      pts: j.map(deborde),
      coeur: true,
      fill: araseDe.get(autour[0].id) ?? pal.wallTop,
      stroke: null,
      normal: { x: 0, y: 1, z: 0 },
      // Peint AVANT les traits des faces : son liseré, de sa propre couleur,
      // ne doit pas entamer le trait de la face extérieure qu'il touche.
      bias: -EDGE_BIAS,
    });
  }

  // ------------------------------------------------------------ meubles
  // Un meuble n'est recalé que contre les murs de SA pièce : sinon la
  // cloison d'à côté le repousserait au milieu du salon.
  const poses: PoseDeMeuble[] = [];
  /*
    UN OBJET POSÉ SE DESSINE SUR SON MEUBLE TEL QU'IL SE DESSINE : une cuisine
    redessinée d'un seul tenant, un buffet ressorti d'un mur l'emmènent avec eux
    (voir `posesSurMeubles`).
  */
  const portesPar = porteurs(objects, floorY);
  const parId = new Map(objects.map((o) => [o.id, o]));
  const auDessin = (brut: ObjectData) =>
    clampFootprint(toFootprint(enCuisine.get(brut)?.objet ?? brut), walls, interiorOf.get(pieceDe(brut)) ?? fallbackInterior, undefined, undefined, undefined, contourOf.get(pieceDe(brut)));
  const surSonMeuble = (o: ObjectData) => {
    const porteur = parId.get(portesPar.get(o.id) ?? '');
    if (!porteur) return null;
    const [avant, la, f] = [toFootprint(porteur), auDessin(porteur), toFootprint(o)];
    return { ...f, cx: f.cx + la.cx - avant.cx, cz: f.cz + la.cz - avant.cz, yCenter: f.yCenter + la.yCenter + la.height / 2 - avant.yCenter - avant.height / 2 };
  };
  for (const brut of objects) {
    yield;
    const source = enCuisine.get(brut)?.objet ?? brut;
    /*
      RESSORTI DE TOUTE MAÇONNERIE, PAS SEULEMENT DE LA SIENNE.

      Relevé du chantier, capture à l'appui : « le meuble est coupé par le
      mur ». Il l'était vraiment — son caisson chevauchait un refend, et là où
      deux volumes se traversent, aucun ordre de peinture ne peut trancher :
      la maçonnerie recouvre une moitié, le meuble l'autre. C'est la même
      limite que pour les pièces d'un meuble, et le même remède : la
      géométrie, pas le tri.

      On ne le recalait que contre les murs de SA pièce — par prudence, pour
      qu'une cloison voisine ne le repousse pas au milieu du salon. Mais un
      retour de mur appartient souvent à la pièce d'à côté, ou à aucune : ce
      mur-là ne le poussait jamais, et le meuble restait planté dedans.

      Le garde-fou tient ailleurs, et il tient toujours : `clampFootprint` ne
      déplace que ce qui est VRAIMENT dans la maçonnerie, et jamais de plus
      que sa propre profondeur.
    */
    /*
      SA PIÈCE, MÊME SANS ÉTIQUETTE — agent testeur PLAN 3D : un meuble sans
      pièce (relevé ancien, pièce supprimée) était repoussé vers le milieu du
      LOGEMENT, à travers ses propres murs (72 cm pour l'armoire de la
      chambre de l'exemple), alors que le plan le laissait à sa place. La
      pièce qui le contient le recale, comme elle le ferait de son étiquette.
    */
    const pieceDuMeuble = pieceDe(brut);
    const obj = surSonMeuble(brut) ?? clampFootprint(
      toFootprint(source),
      walls,
      interiorOf.get(pieceDuMeuble) ?? fallbackInterior,
      undefined,
      undefined,
      undefined,
      contourOf.get(pieceDuMeuble),
    );
    /*
      UN MEUBLE ILLISIBLE NE PART PAS À LA CARTE GRAPHIQUE — agent testeur
      PLAN 3D : un relevé abîmé (une position NaN) ne dessinait aucune face,
      mais sa pose partait quand même au rendu natif, sommets NaN compris.
    */
    if (![obj.cx, obj.cz, obj.yaw, obj.width, obj.depth, obj.height, obj.yCenter].every(Number.isFinite)) continue;
    const cosY = Math.cos(obj.yaw);
    const sinY = Math.sin(obj.yaw);
    /**
     * Un meuble POSE PAR TERRE.
     *
     * Le catalogue place le meuble en supposant le sol à l'altitude zéro,
     * or le sol d'un scan est où ARKit l'a trouvé — souvent 50 cm plus bas.
     * Le lit flottait donc en l'air. On rattrape ici tout ce qui plane à
     * moins de 45 cm sans raison : aucun meuble de cette liste ne se
     * suspend, et une télé murale, elle, est bien plus haut.
     */
    let yb = Math.max(0, obj.yCenter - obj.height / 2 - floorY);
    /*
      … SAUF CE QUE LE CATALOGUE A POSÉ EN HAUTEUR — agent testeur PLAN 3D :
      le « Meuble TV suspendu » (un rangement à 30 cm du sol) tombait par
      terre, comme un lit que RoomPlan aurait fait flotter. Un modèle choisi
      dans le catalogue porte sa hauteur voulue ; seul un relevé brut se
      rattrape.
    */
    if (yb > 0 && yb < 0.45 && !obj.modele && POSE_AU_SOL.test(obj.category ?? '')) yb = 0;
    // La télé se pose sur son meuble, ou tient au mur.
    const pose = poseDeLaTele(source, parPiece.get(pieceDuMeuble) ?? [], floorY, yb);
    yb = pose.yb ?? yb;
    /*
      L'AMBRE DU MOBILIER MOELLEUX — lits, canapés, fauteuils.

      C'est la signature de la maquette que le patron a montrée : le bâti
      est neutre, et ce qu'on POSE dedans porte la couleur. Elle sert aussi
      à LIRE le plan — on repère un lit d'un coup d'œil, là où quinze
      volumes gris se ressemblent tous.

      La couleur RELEVÉE au scan passe devant, quand elle est demandée :
      celle-là n'est pas un parti pris de dessin, c'est une mesure.
    */
    const teinteMoelleuse = MEUBLE_MOELLEUX.test(obj.category ?? '')
      ? AMBRE_MEUBLE
      : undefined;
    // La teinte CHOISIE passe devant tout (point 9 de la réflexion « grand
    // public ») ; sinon la couleur relevée, quand on la demande.
    const skin = source.teinte ?? source.accord?.teinte ?? (opts.showTextures ? teinteDAppareil(enCuisine.get(brut)?.habille ? 'storage' : obj.category, obj.color && jour(obj.color), obj.modele) : undefined);
    /*
      LA MATIÈRE HABILLE LE MEUBLE — relevé du patron : « un réalisme
      profond ». Quinze volumes du même gris se ressemblent tous ; un frigo
      est BLANC, une table est BOIS, un lavabo est CÉRAMIQUE. La matière du
      catalogue prime (elle est déclarée pièce par pièce) ; à défaut, la
      catégorie la devine. La couleur RELEVÉE au scan reste devant : c'est
      une mesure, pas un parti pris.
    */
    // Le caisson sous plafond est du bâti : il prend la teinte des murs.
    const base =
      skin ?? (estUnCaisson(obj) ? pal.wall : undefined) ?? matiereDuMeuble(obj) ?? teinteMoelleuse ?? pal.object;
    const teintes = {
      body: base,
      soft: mixHex(base, '#FFFFFF', 0.45),
      dark: mixHex(base, '#0B0D12', 0.42),
    };
    // Un meuble est un VOLUME, comme un mur : ses faces portent leur normale
    // sortante et celles qui tournent le dos ne sont pas dessinées. Sans ça,
    // les quatre flancs se disputaient l'ordre d'affichage et l'un ou l'autre
    // clignotait au fil de la rotation.
    //
    // L'ordre des coins est celui qui donne des normales SORTANTES avec la
    // convention de `pushWallBlock` : c3→c2 borde le côté +n.
    /**
     * Une pièce du meuble, posée dans son repère.
     *
     * `pushWallBlock` attend un quadrilatère au sol et deux altitudes : on
     * lui donne l'emprise de la pièce, tournée comme le meuble. L'ordre des
     * coins est celui qui donne des normales SORTANTES — c3→c2 borde le
     * côté +n —, sans quoi les quatre flancs se disputent l'affichage.
     */
    const poser = (part: FurnPart) => {
      const bloc = [
        [part.x0, part.z0],
        [part.x1, part.z0],
        [part.x1, part.z1],
        [part.x0, part.z1],
      ].map(([ux, uz]) => {
        const lx = (ux - 0.5) * obj.width;
        const lz = (uz - 0.5) * obj.depth;
        return {
          x: obj.cx + lx * cosY - lz * sinY,
          z: obj.cz + lx * sinY + lz * cosY,
        };
      });
      const fond = yb + part.y0 * obj.height;
      const haut = yb + part.y1 * obj.height;
      if (haut - fond < 1e-4) return;
      // La matière de la PIÈCE prime ; sans elle, le rôle de teinte
      // décline la couleur du meuble — et la couleur relevée au scan, si
      // elle est demandée, garde le dernier mot via `base`.
      const fill =
        !skin && part.mat && TEINTE_MATIERE[part.mat]
          ? TEINTE_MATIERE[part.mat]
          : teintes[part.tone];
      pushWallBlock(
        { a1: bloc[3], b1: bloc[2], b2: bloc[1], a2: bloc[0] },
        0,
        1,
        fond,
        haut,
        {
          fill,
          top: mixHex(fill, '#FFFFFF', 0.3),
          stroke: pal.objectStroke,
          topStroke: pal.objectStroke,
          captured: !!skin,
          // Toujours ombré : deux flancs du même aplat ne se distinguent
          // que par leur contour, et un meuble paraît alors amputé d'une
          // face.
          shade: true,
          // Une télé ou une étagère ne touchent pas le sol : leur dessous se
          // voit depuis le bas de la pièce.
          closeBottom: fond > 1e-3,
          // Pas de bandes sur un meuble : elles se repeignaient entre elles.
          whole: true,
        },
      );
    };

    /**
     * L'ombre portée : deux nappes sombres sous le meuble.
     *
     * Sans elle, un meuble ne POSE pas — il flotte, même quand sa géométrie
     * est juste au millimètre. C'est le contact avec le sol que l'œil
     * cherche, et un aplat ne le donne pas. Deux nappes concentriques, la
     * plus large à peine teintée, suffisent à le suggérer : on ne calcule
     * aucune lumière, on décalque l'emprise, décalée d'un rien.
     *
     * Rien pour ce qui ne touche pas le sol : une ombre au pied d'une télé
     * accrochée au mur désignerait un objet qui n'est pas là.
     */
    if ((opts.showSol ?? opts.showSurfaces) !== false && yb < 0.3) {
      const nappe = (marge: number, force: number) => {
        const pts = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([sx, sz]) => {
          const lx = sx * (obj.width / 2 + marge);
          const lz = sz * (obj.depth / 2 + marge);
          return {
            x: obj.cx + lx * cosY - lz * sinY + 0.05,
            y: 0,
            z: obj.cz + lx * sinY + lz * cosY + 0.05,
          };
        });
        faces.push({
          pts,
          fill: mixHex(pal.floor, '#0B0D12', force),
          stroke: null,
          // Comme le sol : tout au fond du tri, dans l'ordre où on les
          // pousse — donc par-dessus le sol, sous tout le reste.
          isFloor: true,
          ombre: true,
        });
      };
      nappe(0.09, 0.07);
      nappe(0.02, 0.13);
    }

    /**
     * Un meuble PLAQUÉ contre un mur se trie AVEC lui.
     *
     * Même piège que pour l'appareillage, et il ressort sur les objets
     * plats : un pan de mur se trie sur le centre de sa tuile, donc à
     * mi-hauteur ; une télé accrochée à 1,35 m se trie plus haut, et le
     * terme d'altitude de la profondeur la faisait passer DEVANT le mur —
     * on la voyait depuis la pièce d'à côté. On donne donc à ses faces le
     * point de tri du mur qu'elle longe, avancé de sa saillie : vu de la
     * pièce, elle passe juste après le mur ; vu de dos, le mur la couvre.
     *
     * Réservé à ce qui est VRAIMENT contre un mur (50 cm de saillie au
     * plus) : un lit de 1,90 m trié avec le mur de sa tête passerait devant
     * ce qui se trouve à son pied.
     */
    /**
     * OÙ se trie un meuble : à SA PLACE AU SOL, à hauteur de mur.
     *
     * Le tri en profondeur de cette scène comporte un terme d'ALTITUDE :
     * à position au sol égale, ce qui est haut passe devant ce qui est bas.
     * C'est nécessaire pour que le dessus d'un mur se pose sur son pan, et
     * c'est justement ce terme qui dérange partout ailleurs : un pan de mur
     * se trie à mi-hauteur, soit 1,25 m, là où un rangement de 90 cm se trie
     * à 45. L'écart d'altitude — 80 cm — pesait plus lourd que l'écart de
     * position, et le mur, dessiné après, tranchait le meuble en deux. C'est
     * ce qu'on voyait dans les angles de pièce.
     *
     * On donne donc à chaque meuble le point de tri d'un mur imaginaire posé
     * à sa place : ses coordonnées au sol, l'altitude commune. Le terme
     * d'altitude disparaît de la comparaison, et il ne reste que ce qui
     * compte — qui est devant qui.
     *
     * Ce qui était réservé aux meubles « vraiment contre un mur » (moins
     * d'un demi-mètre de saillie) vaut maintenant pour tous : le seuil ne
     * protégeait de rien, et il laissait dehors les rangements de 45 cm,
     * dont la saillie atteint 51 — un centimètre de trop pour être bien
     * dessinés.
     */
    const hauteurTri =
      (wallsOf.get(pieceDuMeuble) ?? walls).reduce(
        (h, w) => Math.max(h, w.height),
        0,
      ) || 2.5;
    /**
     * Et CHAQUE MORCEAU SUR PLACE quand il est ADOSSÉ à un mur.
     *
     * Un rangement d'un mètre vu en biais déborde de vingt-cinq centimètres
     * de part et d'autre de son centre : le pan de mur qui longe son bout le
     * plus proche se trouvait devant le point de tri et derrière le meuble,
     * et il le repeignait — le meuble d'angle tranché en deux. On avait
     * donc donné au meuble entier la profondeur de son bout le PLUS PROCHE.
     *
     * Le banc d'épreuve a montré le revers : un meuble de deux mètres vu en
     * enfilade se triait alors tout entier comme son bout le plus proche,
     * quatre-vingts centimètres devant sa vraie place — et son arête haute
     * passait par-dessus le couronnement du mur qui aurait dû la masquer.
     * Un bout de trait au-dessus du mur, sur vingt configurations.
     *
     * On garde donc l'idée — se trier sur le PLAN DU MEUBLE, avancé de sa
     * saillie devant le nu du mur — mais chaque morceau s'y projette À SA
     * PROPRE ABSCISSE. Le meuble bat son mur partout où il le couvre
     * (il est devant, de toute sa saillie), et nulle part ailleurs. Le côté
     * n'a plus à être dit : vu de dos, le plan avancé est naturellement
     * derrière la maçonnerie, et le mur le couvre.
     */
    let triRefs: P3[] = [{ x: obj.cx, y: hauteurTri / 2, z: obj.cz }];
    let triCote: P3 | undefined;
    {
      const murs = wallsOf.get(pieceDuMeuble) ?? walls;
      let best = Infinity;
      for (const w of murs) {
        const len = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
        if (len < 1e-6) continue;
        const u = { x: (w.b.x - w.a.x) / len, z: (w.b.z - w.a.z) / len };
        const t = ((obj.cx - w.a.x) * u.x + (obj.cz - w.a.z) * u.z) / len;
        if (t < -0.15 || t > 1.15) continue;
        const n = { x: -u.z, z: u.x };
        const d = (obj.cx - w.a.x) * n.x + (obj.cz - w.a.z) * n.z;
        if (Math.abs(d) > best) continue;
        // Demi-emprise PERPENDICULAIRE au mur : une télé de 1,20 m de large
        // et 8 cm d'épaisseur, posée à plat, ne déborde que de 4 cm.
        const demi =
          Math.abs(cosY * n.x + sinY * n.z) * (obj.width / 2) +
          Math.abs(-sinY * n.x + cosY * n.z) * (obj.depth / 2);
        // Le meuble TOUCHE-T-IL ce mur ? On compare le jeu entre son dos et
        // le nu de la maçonnerie, pas sa profondeur : un rangement de 45 cm
        // est adossé comme une télé de 8, et l'ancien seuil de saillie le
        // laissait dehors pour un centimètre.
        // Le nu de SON côté : sur le trait pour un mur relevé d'un côté.
        const faces = demiFacesDe(walls, w);
        const jeu = Math.abs(d) - demi - (d >= 0 ? faces.plus : faces.moins);
        if (jeu > 0.12) continue;
        best = Math.abs(d);
        const sens = d >= 0 ? 1 : -1;
        const saillie = Math.abs(d) + demi;
        triRefs = [
          {
            x: w.a.x + u.x * (t * len) + n.x * sens * saillie,
            y: hauteurTri / 2,
            z: w.a.z + u.z * (t * len) + n.z * sens * saillie,
          },
        ];
        triCote = undefined;
      }
    }

    const avantMeuble = faces.length;

    // La silhouette du meuble, s'il en a une ; sinon, la boîte pleine.
    // Elle reste montée PENDANT les gestes : voir le lit se changer en
    // caisse dès qu'on tourne la pièce, puis redevenir un lit au relâcher,
    // c'est pire que tout — et une douzaine de faces de plus par meuble ne
    // se sent pas.
    const morceaux = furnitureParts(obj.category ?? '', obj.modele);
    if (morceaux.length === 0) {
      poser({ x0: 0, x1: 1, y0: 0, y1: 1, z0: 0, z1: 1, tone: 'body' });
    } else {
      for (const part of morceaux) poser(part);
    }
    /*
      LES VRAIES MESURES — relevé du patron : « les meubles détectés,
      transformés dans leur forme 3D aux mesures respectées ». Le garde-fou
      des murs peut RABOTER un meuble coincé entre deux cloisons ; la
      position garde ce recadrage, le modèle garde les cotes relevées.
    */
    const relevees = toFootprint(source);
    poses.push({
      id: obj.id,
      category: obj.category ?? '',
      modele: modeleVu(source),
      width: relevees.width,
      depth: relevees.depth,
      height: obj.height,
      cx: obj.cx,
      cz: obj.cz,
      yaw: obj.yaw,
      yb,
      // UNE couleur par meuble : plus de dessus ni de côtés relevés à part.
      color: skin,
      ...(source.accord && !source.teinte ? { accent: source.accord.accent, second: source.accord.second, bois: source.accord.bois } : null),
      attributes: pose.auMur
        ? [...((source as { attributes?: string[] }).attributes ?? []), 'AuMur:oui']
        : avecLesMursDeLaDouche(obj, (source as { attributes?: string[] }).attributes, walls),
    });
    for (let i = avantMeuble; i < faces.length; i++) {
      const f = faces[i];
      f.ownerId = obj.id;
      f.meuble = true;
      /*
        LA PIÈCE D'UN MEUBLE SE LIT SUR LE PLAN, pas sur son étiquette.

        Le scanner ne dit pas toujours à quelle pièce appartient un meuble :
        `roomOf` retombe alors sur une pièce par défaut, qui n'est celle
        d'aucun mur. Le meuble se rangeait donc dans une couche à lui, et
        les murs des vraies pièces lui passaient dessus. On cherche donc le
        contour qui le CONTIENT ; l'étiquette ne sert que de recours.
      */
      f.roomId = pieceDuPoint({ x: obj.cx, z: obj.cz }) ?? roomOf(source);
      if (f.isFloor) continue;
      f.depthFacing = triCote;
      /*
        LE BLOC SE TRIE EN UN POINT, SES MORCEAUX À LEUR VRAIE PLACE.

        Deux tris, et non un seul. Face au reste de la scène — les murs, les
        autres meubles — le meuble compte pour UN : toutes ses faces
        partagent le point de tri calculé plus haut, celui qui le pose devant
        sa maçonnerie sans que son altitude s'en mêle. Entre elles, les faces
        d'un même meuble s'ordonnent à leur VRAIE profondeur.

        On avait essayé de tout régler d'un seul point par face, projeté sur
        le plan du mur : les morceaux tombaient à égalité et l'ordre de
        construction tranchait au hasard — le dossier du canapé repeignait
        son assise. Le banc en comptait plus de mille par scène.
      */
      f.depthAt = undefined;
      f.depthRefs = triRefs;
    }
  }

  /*
    LES PORTES EN VOLUME — relevé du patron : « ajoute des portes 3D lors des
    ouvrants portes ; si rien derrière, la porte doit être fermée ».

    Un vantail en volume avait été écarté : dessiné au canevas, ouvert, il
    traversait le lit voisin et le peintre ne savait plus les ordonner. La
    carte graphique, elle, a un tampon de profondeur — et l'on ne l'ouvre
    plus à l'aveugle :
      — RIEN DERRIÈRE (le dehors, ce qu'on n'a pas relevé) : FERMÉE ;
      — une pièce de chaque côté : OUVERTE, du côté du battant du plan (le
        même gond, le même sens que le dessin), jusqu'à l'angle le plus grand
        où le vantail ne heurte aucun meuble — fermée si aucun ne passe.
    Seule la carte graphique les reçoit : le canevas garde le seuil.
  */
  const pivots = pivotsDesBattants(portesAPoser.map((p) => p.seg));
  const contours = parts.map((p) => p.surface?.pts).filter((x): x is Pt[] => !!x && x.length >= 3);
  const dansUnePiece = (p: Pt) => contours.some((c) => pointInPolygon(p, c));
  const heurte = (p: Pt) =>
    poses.some((m) => {
      if (m.category === 'porte3d') return false;
      // Au-dessus du vantail — un caisson sous plafond, une étagère haute :
      // la porte passe dessous (même seuil que `meublesQuiBloquent`).
      if (m.yb >= 2.05) return false;
      const dx = p.x - m.cx;
      const dz = p.z - m.cz;
      const c = Math.cos(m.yaw);
      const s = Math.sin(m.yaw);
      const lx = dx * c + dz * s;
      const lz = -dx * s + dz * c;
      return Math.abs(lx) <= m.width / 2 + 0.03 && Math.abs(lz) <= m.depth / 2 + 0.03;
    });
  for (const p of portesAPoser) {
    yield;
    const L = Math.hypot(p.w.b.x - p.w.a.x, p.w.b.z - p.w.a.z) || 1;
    const u = { x: (p.w.b.x - p.w.a.x) / L, z: (p.w.b.z - p.w.a.z) / L };
    const A = { x: p.w.a.x + u.x * p.t0 * L, z: p.w.a.z + u.z * p.t0 * L };
    const B = { x: p.w.a.x + u.x * p.t1 * L, z: p.w.a.z + u.z * p.t1 * L };
    const largeur = Math.hypot(B.x - A.x, B.z - A.z);
    if (largeur < 0.3) continue;
    const ep = epaisseurDe(p.w);
    const n = { x: -u.z, z: u.x };
    // Au cœur du mur : décalé vers le dehors pour un mur relevé d'un côté.
    const facesP = demiFacesDe(walls, p.w);
    const coeurP = (facesP.plus - facesP.moins) / 2;
    const centre = { x: (A.x + B.x) / 2 + n.x * coeurP, z: (A.z + B.z) / 2 + n.z * coeurP };
    // Le battant du plan : sa normale vers la pièce de la porte, retournée si
    // elle ouvre vers l'extérieur ; son gond, celui du dessin.
    // Le même côté que le plan (`normaleVersLaPiece`), sur le trait de la porte.
    const versPiece = normaleVersLaPiece(p.seg, parts);
    const dedans = versPiece ? null : interiorOf.get(roomOf(p.seg)) ?? interiorOf.get(roomOf(p.w));
    let sens: 1 | -1 = 1;
    if (versPiece) sens = versPiece.x * n.x + versPiece.z * n.z < 0 ? -1 : 1;
    else if (dedans && (dedans.x - centre.x) * n.x + (dedans.z - centre.z) * n.z < 0) sens = -1;
    if (p.seg.versExterieur) sens = sens === 1 ? -1 : 1;
    const pointGond = pivots.get(p.seg.id) === 'b' ? p.seg.b : p.seg.a;
    const gond: 1 | -1 = (pointGond.x - centre.x) * u.x + (pointGond.z - centre.z) * u.z > 0 ? 1 : -1;
    // Rien derrière : fermée. Une pièce de chaque côté : ouverte, sans heurter.
    const recul = ep / 2 + 0.35;
    const deuxPieces =
      dansUnePiece({ x: centre.x + n.x * recul, z: centre.z + n.z * recul }) &&
      dansUnePiece({ x: centre.x - n.x * recul, z: centre.z - n.z * recul });
    /*
      DEUX VANTAUX, DEUX ESSAIS — tour 3 : une porte de 1,40 m s'ouvrait d'un
      seul vantail et butait dans un canapé que le plan disait hors de portée.
      Chacun part de son tableau, sur un demi-passage, avec son propre angle.
    */
    const deuxVantaux = aDeuxVantaux(p.seg);
    const portee = deuxVantaux ? largeur / 2 : largeur;
    /** Le plus grand angle où le vantail de ce gond ne heurte rien ; 0, fermé. */
    const angleLibre = (gond: 1 | -1): number => {
      if (!deuxPieces) return 0;
      const gondMonde = { x: centre.x + u.x * gond * (largeur / 2), z: centre.z + u.z * gond * (largeur / 2) };
      /*
        LE VANTAIL NE TRAVERSE PAS UN MUR NON PLUS — enquête 3D : seuls les
        meubles l'arrêtaient ; une porte de 83 cm ouvrant sur un dégagement
        de 65 cm passait son bout au travers de la cloison d'en face. Les
        murs qui portent le gond (le sien, l'angle contre lequel il bat) ne
        comptent pas.
      */
      const quad = (v: WallSeg) => {
        const qv = quads.get(v.id);
        return qv ? [qv.a1, qv.b1, qv.b2, qv.a2] : null;
      };
      /** Un mur confondu avec celui de la porte (l'autre pièce l'a relevé aussi) : le même mur. */
      const confondu = (v: WallSeg) => {
        const lv = Math.hypot(v.b.x - v.a.x, v.b.z - v.a.z);
        if (lv < 1e-6 || Math.abs(u.x * (v.b.z - v.a.z) / lv - u.z * (v.b.x - v.a.x) / lv) > 0.05) return false;
        return pointOnSeg(centre, v.a, v.b).dist < 0.35;
      };
      const mursEnTravers = walls.filter((v) => {
        if (v.type !== 'wall' || v.id === p.w.id || confondu(v)) return false;
        const poly = quad(v);
        return !!poly && !pointInPolygon(gondMonde, poly);
      });
      const dansUnMur = (pt: Pt) =>
        mursEnTravers.some((v) => {
          const poly = quad(v);
          return !!poly && pointInPolygon(pt, poly);
        });
      for (const essai of [85, 70, 55, 40, 25]) {
        const r = (essai * Math.PI) / 180;
        // Le vantail part du gond vers l'autre bord, puis tourne vers `sens`.
        const dir = {
          x: -gond * u.x * Math.cos(r) + sens * n.x * Math.sin(r),
          z: -gond * u.z * Math.cos(r) + sens * n.z * Math.sin(r),
        };
        let libre = true;
        for (let k = 1; k <= 8 && libre; k++) {
          const d = (portee * k) / 8;
          const pt = { x: gondMonde.x + dir.x * d, z: gondMonde.z + dir.z * d };
          if (heurte(pt) || dansUnMur(pt)) libre = false;
        }
        if (libre) return essai;
      }
      return 0;
    };
    /*
      CE QUI COULISSE S'OUVRE EN SE RANGEANT — entre deux pièces, comme un
      battant : autant que le mur le permet, sans couvrir l'ouverture voisine
      ni passer dans un meuble. Le galandage, lui, disparaît dans le mur.
    */
    const cle = modeleDe(p.seg, p.seg.yCenter - p.seg.height / 2);
    const rangeVersB = p.seg.pivot === 'b';
    const boutRange = rangeVersB ? p.seg.b : p.seg.a;
    const versT = (boutRange.x - centre.x) * u.x + (boutRange.z - centre.z) * u.z > 0 ? 1 : -1;
    /** `versT` : le bord vers lequel ce panneau se range. À deux, chacun a la moitié de la baie. */
    const libre = glisse(p.seg) ? placeDuPanneau({ ...p.seg, a: A, b: B }, walls, openings, { x: n.x * sens, z: n.z * sens }) : { a: 0, b: 0 };
    const placeVers = (versT: 1 | -1): number => (versT > 0 ? libre.b : libre.a);
    /*
      DANS LA VISITE, ELLE LAISSE TOUJOURS PASSER — sans assez de mur, elle
      restait entrouverte, et l'on butait dessus. Elle s'ouvre en entier ; ce qui
      n'a pas la place de se ranger ne se voit pas (`PorteLogement`), et l'on a
      dit, sur le plan, qu'il manquait de mur.
    */
    const ouvertureGlissee = deuxPieces ? 92 : 0;
    /** Le mur où le panneau se range de ce côté : jusqu'au coin, à la voisine, et sur le mur jusqu'au premier meuble (cm). */
    const placeOuSeRanger = (versT: 1 | -1): number => {
      const mur = Math.min(9, placeVers(versT));
      if (cle === 'galandage') return Math.floor(mur * 100);
      const course = Math.min(mur, portee);
      const e = sens * (ep / 2 + 0.05);
      for (let d = 0.05; d <= course; d += 0.05) {
        const t = largeur / 2 + d;
        if (heurte({ x: centre.x + u.x * versT * t + n.x * e, z: centre.z + u.z * versT * t + n.z * e })) return Math.floor((d - 0.05) * 100 + 1e-6);
      }
      return Math.floor(mur * 100);
    };
    const logement = glisse(p.seg) ? [`PorteLogement:${placeOuSeRanger(-1)}/${placeOuSeRanger(1)}`] : [];
    poses.push({
      id: `porte-${p.seg.id}`,
      category: 'porte3d',
      width: largeur,
      depth: ep,
      height: Math.max(0.5, p.y1 - p.y0),
      cx: centre.x,
      cz: centre.z,
      yaw: Math.atan2(u.z, u.x),
      yb: Math.max(0, p.y0),
      attributes: [
        `PorteAngle:${bat(p.seg) ? angleLibre(gond) : 0}`,
        `PorteGond:${(glisse(p.seg) ? versT : gond) === 1 ? 'droite' : 'gauche'}`,
        `PorteSens:${sens}`,
        ...(cle !== 'porte' && cle !== 'double' ? [`PorteModele:${cle}`] : []),
        ...logement,
        ...(glisse(p.seg) ? [`PorteGlisse:${ouvertureGlissee}`, ...(deuxVantaux ? [`PorteGlisse2:${ouvertureGlissee}`] : [])] : []),
        ...(p.seg.placard ? [`PortePanneaux:${panneauxDe(p.seg)}`, ...(p.seg.miroir ? ['PorteMiroir:1'] : []), ...(p.seg.battant ? ['PorteBattant:1'] : [])] : []),
        ...(deuxVantaux ? ['PorteVantaux:2', ...(bat(p.seg) ? [`PorteAngle2:${angleLibre(gond === 1 ? -1 : 1)}`] : [])] : []),
      ],
      // La teinte choisie pour cette porte (voir `teintesPortes`).
      ...(p.seg.teintePorte ? { color: p.seg.teintePorte } : {}),
      murId: p.w.id,
    });
  }

  /*
    LES FENÊTRES EN VOLUME — le dormant, les vantaux, le vitrage au BLEU DU
    DEHORS : celui du ciel que la visite peint derrière les baies (la teinte
    des fenêtres, adoucie de blanc). Fermées : une fenêtre ne s'ouvre pas sur
    le vide. Leur type se lit à la baie :
      — elle descend au sol : une porte-fenêtre ; à partir d'un mètre
        quatre-vingts, une baie coulissante ;
      — sinon une fenêtre, à deux vantaux dès quatre-vingt-dix centimètres.
  */
  const bleuDuDehors = mixHex(pal.window, '#FFFFFF', 0.55);
  for (const f of fenetresAPoser) {
    yield;
    const L = Math.hypot(f.w.b.x - f.w.a.x, f.w.b.z - f.w.a.z) || 1;
    const u = { x: (f.w.b.x - f.w.a.x) / L, z: (f.w.b.z - f.w.a.z) / L };
    const largeur = (f.t1 - f.t0) * L;
    if (largeur < 0.2) continue;
    const tm = (f.t0 + f.t1) / 2;
    const n = { x: -u.z, z: u.x };
    const facesF = demiFacesDe(walls, f.w);
    const coeurF = (facesF.plus - facesF.moins) / 2;
    const centre = { x: f.w.a.x + u.x * tm * L + n.x * coeurF, z: f.w.a.z + u.z * tm * L + n.z * coeurF };
    const dedans = interiorOf.get(roomOf(f.seg)) ?? interiorOf.get(roomOf(f.w));
    const sens = dedans && (dedans.x - centre.x) * n.x + (dedans.z - centre.z) * n.z < 0 ? -1 : 1;
    const auSol = f.y0 < 0.3;
    // Le modèle choisi au catalogue commande ; sans lui, la largeur décide.
    const choisi = f.seg.modele;
    const coulissant = choisi ? choisi === 'baie2' || choisi === 'baie3' : auSol && largeur >= 1.8;
    const type = estRond(f.seg) ? 'hublot' : coulissant ? 'coulissant' : auSol ? 'portefenetre' : 'fenetre';
    const vantaux = coulissant ? (choisi === 'baie3' ? 3 : 2) : choisi === 'un' ? 1 : choisi || largeur >= 0.9 ? 2 : 1;
    poses.push({
      id: `fenetre-${f.seg.id}`,
      category: 'fenetre3d',
      width: largeur,
      depth: epaisseurDe(f.w),
      height: Math.max(0.3, f.y1 - f.y0),
      cx: centre.x,
      cz: centre.z,
      yaw: Math.atan2(u.z, u.x),
      yb: Math.max(0, f.y0),
      color: bleuDuDehors,
      /*
        DU DEHORS, ON VOIT À TRAVERS — relevé du patron : « depuis
        l'extérieur sur la vue 3D, on doit voir transparent dans les
        fenêtres, pas bleu ». Le jour bleu est celui qu'on voit DE
        L'INTÉRIEUR (la visite) ; la maquette, qu'on regarde du dehors, reçoit
        un verre clair.
      */
      attributes: [
        `FenetreType:${type}`,
        `Vantaux:${vantaux}`,
        `FenetreSens:${sens}`,
        `Vitrage:${opts.plafonds ? 'jour' : 'clair'}`,
      ],
      murId: f.w.id,
    });
  }

  /*
    LES PLINTHES, en dernier : elles s'arrêtent contre les menuiseries et les
    meubles tels qu'ils viennent d'être posés (voir `plinthes`).
  */
  yield;
  const ombres: GroupeLocal[] = [];
  if (opts.plinthes) {
    const bati = { walls: pleins, quads, holes, jonctions, auNu };
    // Et la crédence, la faïence, derrière ce qui les appelle (voir `revetements`).
    const revetus = poses.flatMap((m) => {
      const genre = estEncastre(m) ? genreRevetu(m) : null;
      if (!genre) return [];
      // La faïence s'accorde au carrelage, celui qu'on choisit dans « Décorer » compris, d'un blanc chaud et franc : à mi-chemin d'un gris froid, ses carreaux se lisaient comme du ciment à côté d'un mur clair.
      const emprise = empriseAuSol(m);
      const centre = { x: (emprise[0].x + emprise[2].x) / 2, z: (emprise[0].z + emprise[2].z) / 2 };
      const sol = solsDesPieces.find((s) => pointInPolygon(centre, s.contour));
      const clair = '#F1EEE8';
      const teinte = mixHex(sol?.matiere === 'carrelage' ? sol.teinte : mixHex(pal.floor, clair, 0.6), clair, 0.62);
      const choix = precision(m.attributes, 'Credence');
      const brut = objects.find((o) => o.id === m.id);
      return [{ id: m.id, emprise, genre, haut: m.yb + m.height, teinte, credence: credencePour(choix, sol, brut?.teinte ?? brut?.accord?.teinte), choisie: !!choix }];
    });
    const panneaux = facesDesRevetements({ ...bati, meubles: revetus });
    if (panneaux.length > 0) appareils.forEach((a, i) => (appareils[i] = surLeRevetement(a, panneaux)));
    const auMur = ombresAuMur({ ...bati, meubles: poses, revetements: panneaux });
    if (auMur) ombres.push(auMur);
    yield;
    faces.push(
      ...panneaux,
      ...(yield* facesDesPlinthes({
        ...bati,
        pieces: rooms.flatMap(({ roomId, surface, floorFill }) =>
          opts.plinthes?.[roomId] && surface && surface.pts.length >= 3
            ? [{ roomId, contour: surface.pts, teinte: carreles.has(roomId) ? floorFill : pal.plinthe ?? pal.wallInside ?? pal.wall }]
            : [],
        ),
        encastres: poses.filter(estEncastre).map(empriseAuSol),
        traversante: (s) => s.type !== 'door' && estTraversante(s),
        chambranle: (s) => s.type === 'door' && !s.garage && !s.placard,
      })),
    );
  }

  return { faces: faces.filter(nonDegenere), rooms, meubles: poses, appareils, ouvrages: [...groupesDesGardeCorps(walls), ...groupesDesVolets(volets), ...ombres] };
}

/**
 * CE QUI PREND LA PLACE DE LA PLINTHE : la baignoire, la douche, les éléments
 * de cuisine, un escalier. Derrière un lit, un buffet, un réfrigérateur, elle
 * continue, comme chez soi.
 */
const ENCASTRE = /bathtub|shower|stove|oven|cooktop|dishwasher|stair|fireplace/i;
const ELEMENT_DE_CUISINE = /^(sur-mesure:)?(meublebas|meubleangle|ilot|evier|colonne(four|cuisine))/i;
/** Posée à distance du mur : ni faïence derrière elle — un panneau de carreaux y flottait, seul —, ni plinthe coupée. */
const EN_ILOT = /^(sur-mesure:)?baignoireilot/i;
/** Un appareil glissé sous le plan de travail (« SousPlan:oui ») fait partie de la cuisine, lave-linge compris. */
const sousPlan = (m: PoseDeMeuble): boolean => (m.attributes ?? []).some((a) => /^sousplan:/i.test(a));
const estEncastre = (m: PoseDeMeuble): boolean =>
  m.yb < 0.05 && !EN_ILOT.test(m.modele ?? '') && (sousPlan(m) || ENCASTRE.test(m.category) || ELEMENT_DE_CUISINE.test(m.modele ?? ''));

/** Ce qu'un élément appelle sur son mur : de la faïence, ou une crédence (voir `revetements`). */
const genreRevetu = (m: PoseDeMeuble): MeubleRevetu['genre'] | null => {
  const modele = m.modele ?? '';
  if (/bathtub|shower/i.test(m.category)) return 'eau';
  if (/^colonne/i.test(modele) || m.height < 0.75 || m.height > 1.1) return null;
  // Un four sous le plan a sa plaque au-dessus de lui : la crédence y est aussi.
  if (/stove|cooktop|oven/i.test(m.category) || /^(sur-mesure:)?evier/i.test(modele)) return 'cuisson';
  return sousPlan(m) || /dishwasher/i.test(m.category) || ELEMENT_DE_CUISINE.test(modele) ? 'plan' : null;
};

/** Le même, pour un meuble du plan : le mur vu de face et le dossier dessinent la crédence de la 3D (voir `credencesDeFace`). */
export const genreAuMur = (m: Pick<PoseDeMeuble, 'category' | 'modele' | 'height' | 'yb' | 'attributes'>): MeubleRevetu['genre'] | null =>
  estEncastre(m as PoseDeMeuble) ? genreRevetu(m as PoseDeMeuble) : null;

/** Les quatre coins d'un meuble posé, vus de dessus. */
const empriseAuSol = (m: PoseDeMeuble): Pt[] => {
  const [c, s] = [Math.cos(m.yaw), Math.sin(m.yaw)];
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => {
    const [x, z] = [(i * m.width) / 2, (k * m.depth) / 2];
    return { x: m.cx + x * c - z * s, z: m.cz + x * s + z * c };
  });
};

/**
 * UNE FACE D'AIRE NULLE N'EST PAS INVISIBLE : ELLE DESSINE UN TRAIT.
 *
 * Un chant de mur dont les deux nus se rejoignent — ça arrive à l'about
 * d'un mur biais, où l'onglet réduit l'épaisseur à rien — sort du
 * constructeur comme un quadrilatère plat. Son aplat ne couvre aucun
 * pixel, mais son CONTOUR, lui, trace une barre verticale en plein milieu
 * du dessin, et le tri en profondeur la place où il veut. C'est une de ces
 * « arêtes fantômes » qu'on voyait traîner sur le modèle.
 *
 * Le banc d'épreuve la trouve toute seule : elle passait devant un meuble
 * qu'elle aurait dû laisser voir.
 *
 * Le seuil est large — un centimètre carré — et sans danger : le plus
 * petit élément du modèle, un mécanisme de prise, en fait vingt.
 */
function nonDegenere(f: Face3D): boolean {
  // Un trait (deux points) n'a pas d'aire : ce n'est pas une face.
  if (f.pts.length < 3) return true;
  let nx = 0;
  let ny = 0;
  let nz = 0;
  for (let i = 0; i < f.pts.length; i++) {
    const a = f.pts[i];
    const b = f.pts[(i + 1) % f.pts.length];
    nx += (a.y - b.y) * (a.z + b.z);
    ny += (a.z - b.z) * (a.x + b.x);
    nz += (a.x - b.x) * (a.y + b.y);
  }
  return Math.hypot(nx, ny, nz) / 2 > 1e-4;
}
