/* eslint-disable no-bitwise -- encodeurs binaires (octets PDF, base64) */
/**
 * Générateur PDF maison (aucune dépendance) — rendu « plan d'architecte » :
 * murs pochés, symboles de portes/fenêtres, lignes de cote extérieures,
 * cadre de feuille et cartouche avec logo EchoPlan. En option, une feuille
 * de vues 3D avec les mesures portées sur les murs.
 * PDF 1.4 non compressé, A4, polices Helvetica (WinAnsi).
 */
import { piecesAPlacer } from '../geometry/accroche';
import { mentionProvisoire } from '../ui/pieceACote';
import { estUnCaisson } from '../geometry/caisson';
import { zlibSync } from 'fflate';
import { largeurWinAnsi } from './metriques';
import {
  aDesTravaux,
  mursDeLaPhase,
  bouclesDuDoublage,
  dansUnMurClair,
  dessinDesNatures,
  estDevinee,
  libelleNature,
  natureDe,
  naturesPresentes,
  renduNature,
  tracesDesGardeCorps,
  type NatureMur,
} from '../geometry/natureMurs';
import { pastelDeLaPiece } from '../ui/teintesDesPieces';
import { cleDuNombre, coteDuPanneau, jonctionsDetaillees, normaleVersLaPiece, wallQuadsOf as quadsDesMursNature } from '../geometry/floorplan';
import { dUnSeulTenant, memeMur, murEntier, pieceEnFace, type MurEntier } from '../geometry/murEntier';
import { aDeuxVantaux, bat, caissonsDuMur, estRond, jointsDeFace, traitsCoulissants } from '../geometry/modelesOuvertures';
import { carnetDesMenuiseries, nomSurLeMur } from '../geometry/menuiseries';
import { posesDesVolets, traitsDuVolet } from '../geometry/volets';
import { BLEU_FENETRE, ENCRE_ELEC } from '../ui/encreElec';
import { dansLeBati, pocheDesMurs, porteurDe, SUREPAISSEUR_FACADE } from '../geometry/poche';
import { cotesExterieurs } from '../geometry/cibleMur';
import { CarteDEncre, boiteDuMot } from './encre';
import type { FloorData, ObjectData } from 'react-native-room-scan';
import {
  castToWall,
  clampFootprint,
  solDesMurs,
  hauteurDeLaPiece,
  roomOf,
  roomParts,
  segLength,
  toFootprint,
  empriseDuCoffre,
  massifsTechniques,
  arcDuBattant,
  pivotsDesBattants,
  wallAreaM2,
  wallQuads,
  WALL_T,
  type RoomShape,
  type WallSeg,
} from '../geometry/floorplan';
import {
  diagnosticExistant,
  modulesLibres,
  type TableauExistant,
} from '../geometry/existant';
import {
  echelleElevation,
  type EchelleChoisie,
  echelleAuRatio,
  echelleNormalisee,
  graduationsRegle,
} from './echelle';
import { type Boite } from '../ui/ecarter';
import { mixHex, pointInPolygon } from '../geometry/appearance';
import {
  baiesDeLaPiece,
  mursNetsDe,
  perimetre as perimetreDe,
} from '../geometry/mursnets';
import { surfacesHabitables } from '../geometry/habitable';
import type { PlafondDeLaPiece } from '../geometry/fichePiece';
import { wallCardinal, wallLabel, type DeviceName } from '../geometry/naming';
import {
  FIXTURES,
  FIXTURE_TAG,
  libelleDuSymbole,
  motDansLeRond,
  USAGES,
  pointDuSymbole,
  porteeVersLeMur,
  assemblySymbol,
  faceX,
  faceXofT,
  facePoint,
  interiorSide,
  pieceDuCote,
  masonryRuns,
  postsOf,
  retourALaCote,
  symboleCompact,
  symbolePose,
  filetJusquAuSymbole,
  stackRanks,
  wallFace,
  ENTRAXE,
  PLAQUE,
  SYMBOL_SPAN,
  type Fixture,
  type FixtureKind,
  type SymbolStroke,
} from '../geometry/electrical';
import {
  USE_LABEL,
  wallFurniture,
  type Differential,
  type MaterialList,
  circuitsDuDifferentiel,
  coffretDuPlan,
} from '../geometry/nfc15100';
import { avecSonNom } from '../geometry/empiles';
import { auPluriel, type OrganeDuTableau } from '../geometry/coffret';
import {
  circuitMarks,
  differentielMarks,
  markColor,
  type MultiWireSchema,
  type SchemaRow,
} from '../geometry/schema';
import { conduitPour, type BuyRow, type PullRow } from '../geometry/conduits';
import { plaqueDeCote } from '../geometry/cotes';
import { pointDAccroche, zigzag } from '../geometry/ruban';
import {
  CEILINGS,
  ceilingChain,
  CEILING_SYMBOL,
  C_LED,
  lightingLoad,
  linkAnchor,
  linkCurve,
  type CeilingFixture,
} from '../geometry/ceiling';
import { boiteDeLaLampe, dessinDeLApplique, dessinDuPlafond, type DessinDeLampe } from '../geometry/lampes';
import { nomAbrege, planFrameAngle } from '../geometry/floorplan';
import { credencesDeFace } from '../geometry/credenceDeFace';
import { assignOpenings } from '../geometry/scene3d';
import {
  demiFacesDe,
  epaisseurDe,
  estGardeCorps,
  facesDesMurs,
  estDessine,
  etendueDeLaPiece,
  faceEntiere,
  longueurCotee,
  placeDuDetecteur,
  pointOnSeg,
  bornesAuNu,
  wallRuns,
} from '../geometry/floorplan';
import {
  ajusterBlocs,
  masquesDeScene,
  cutawayOpacity,
  faceDepth,
  buildScene,
  isHiddenFace,
  roomRanks,
  sceneFraming,
  shadeFill,
  type P3,
  type ScenePalette,
} from '../geometry/scene3d';
import { porteurs } from '../geometry/posesSurMeubles';
import { meridienneDe, modeleVu, nomDuMeuble, symboleDuMeuble, traceFerme } from '../geometry/furniture';
import { ecarterLesGaines, type PoseGaine } from '../geometry/routing';
import { matieresDesSols } from '../ui/maquette';
import { accentsDesPieces, peinturesDesPieces, solsDesPieces } from '../ui/habillage';
import { cotesExterieures, ECART_DE_COTE } from '../geometry/cotes3d';
import { arrondiM2, frM2 } from '../ui/mots';
import { angleDeLecture } from '../ui/feuilleDuPlan';
import { nomDeFichier } from './nomDeFichier';
import { tenirLesSignes } from '../ui/insecable';

const PAGE_W = 595;
const PAGE_H = 842;

// Couleurs du plan
const INK = '#141922';
const GREY = '#5A6472';
const GREY_LIGHT = '#98A1AE';
/** Le mobilier : plus clair que les cotes, reconnu d'un regard. */
const TRAIT_MEUBLE = '#A3AEBD';
/** Le bleu des cotes posées à la main, celui de l'app. */
const BLEU_REGLE = '#2F6BFF';
const AMBER = '#B97F26';
const SKY = '#2E93BD';

// ------------------------------------------------------------ encodage

/** Ramène une chaîne en Latin-1 (les autres signes → '?'). */
/**
 * Les signes typographiques que WinAnsi loge entre 0x80 et 0x9F.
 *
 * C'est LA case oubliée de l'encodage. Le document déclare bien ses polices
 * en `/WinAnsiEncoding`, mais l'écriture, elle, se contentait du Latin-1 :
 * tout ce qui dépassait 0xFF devenait un point d'interrogation. Or l'app
 * écrit en français typographié — apostrophes courbes, tirets cadratins,
 * points de suspension, et jusqu'au « ≈ » des cotes approchées. Des noms
 * comme « Éclairage — retour lampe » sortaient donc troués : « Éclairage ?
 * retour lampe ».
 *
 * WinAnsi les loge tous, simplement pas là où Unicode les met.
 */
const WIN_ANSI: Record<string, number> = {
  '\u20AC': 0x80, // €
  '\u201A': 0x82,
  '\u0192': 0x83,
  '\u201E': 0x84,
  '\u2026': 0x85, // …
  '\u2020': 0x86,
  '\u2021': 0x87,
  '\u02C6': 0x88,
  '\u2030': 0x89, // ‰
  '\u0160': 0x8a,
  '\u2039': 0x8b,
  '\u0152': 0x8c, // Œ
  '\u017D': 0x8e,
  '\u2018': 0x91,
  '\u2019': 0x92, // ’
  '\u201C': 0x93,
  '\u201D': 0x94,
  '\u2022': 0x95, // •
  '\u2013': 0x96, // –
  '\u2014': 0x97, // —
  '\u02DC': 0x98,
  '\u2122': 0x99,
  '\u0161': 0x9a,
  '\u203A': 0x9b,
  '\u0153': 0x9c, // œ
  '\u017E': 0x9e,
  '\u0178': 0x9f,
};

/**
 * Ce qu'aucun encodage 8 bits ne sait écrire, et son équivalent lisible.
 *
 * Mieux vaut un « ~ » qu'un « ? » : le premier dit « environ », le second
 * dit « l'application a un bug ».
 */
const REMPLACE: Record<string, string> = {
  '\u2248': '~', // ≈
  '\u2260': '<>',
  '\u2264': '<=',
  '\u2265': '>=',
  '\u00A0': ' ',
  '\u202F': ' ', // espace fine insécable
  '\u2212': '-',
  '\u2192': '->',
};

/** Une chaîne telle que le PDF l'écrira : un octet WinAnsi par signe. */
function latin1(s: string): string {
  let out = '';
  let efface = false;
  for (const ch of s) {
    const win = WIN_ANSI[ch];
    if (win !== undefined) {
      out += String.fromCharCode(win);
      continue;
    }
    const alt = REMPLACE[ch];
    if (alt !== undefined) {
      out += alt;
      continue;
    }
    /*
      UN EMOJI NE DEVIENT PAS « ? » — revue « Hugo » : « 🏠 Coloc des Lilas ✨ »
      s'imprimait « ? Coloc des Lilas ? ». Les pictogrammes, leurs
      sélecteurs de variante et leurs liaisons n'ont pas de forme en
      WinAnsi : ils s'effacent, le nom reste propre.
    */
    const code = ch.codePointAt(0)!;
    if (code === 0x200d || (code >= 0xfe00 && code <= 0xfe0f) || /\p{Extended_Pictographic}/u.test(ch) || (code >= 0x1f3fb && code <= 0x1f3ff)) {
      efface = true;
      continue;
    }
    out += code <= 0xff ? ch : '?';
  }
  // Le blanc qui séparait l'emoji du nom part avec lui.
  return efface ? out.replace(/ {2,}/g, ' ').replace(/^ | $/g, '') : out;
}

/**
 * LA LARGEUR RÉELLE D'UN TEXTE (pt), mesurée sur les métriques d'Helvetica
 * (voir `metriques.ts`) — pour centrer, caler à droite, couper ou passer à
 * la ligne. Toute estimation « au signe » finit par déborder ou couper trop
 * tôt : un « i » et un « M » n'ont pas la même largeur.
 */
export function largeurDuTexte(str: string, taille: number, gras = false): number {
  return largeurWinAnsi(latin1(str), taille, gras);
}

function escText(s: string): string {
  return latin1(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/** Tronque une chaîne pour tenir dans maxW points (Helvetica ≈ 0,52 em/signe). */
/**
 * LA LARGEUR D'UN SIGNE, POUR TOUT CE QUI SE TAILLE SUR SON TEXTE.
 *
 * Elle était écrite ici, à 0,52 em, et recopiée à 0,50 ailleurs — d'où une
 * légende dont les libellés tenaient au calcul et sortaient tronqués au
 * dessin. Deux estimations de la même chose finissent toujours par diverger ;
 * celle-ci a divergé de deux centièmes, ce qui suffit à couper « élévation »
 * en « élévati ».
 */
export const EM_TEXTE = 0.52;

/** Le titre d'une feuille, et son niveau quand le logement en a plusieurs. */
function avecNiveau(titre: string, ctx: { niveau?: string }): string {
  return ctx.niveau ? `${titre} — ${ctx.niveau}` : titre;
}

function fitText(s: string, size: number, maxW: number, gras = false): string {
  // Un point de marge : la mesure est exacte, l'impression l'est un peu moins.
  const place = maxW - 1;
  if (largeurDuTexte(s, size, gras) <= place) return s;
  const signes = [...s];
  let n = signes.length - 1;
  while (n > 1 && largeurDuTexte(`${signes.slice(0, n).join('').trimEnd()}…`, size, gras) > place) n--;
  return `${signes.slice(0, Math.max(1, n)).join('').trimEnd()}…`;
}

/**
 * LE NOM D'UNE PIÈCE DANS LA COLONNE D'UN TABLEAU, EN ENTIER.
 *
 * L'app accepte quarante signes, la colonne en logeait vingt : « Chambre
 * d'amis et… » deux fois de suite, et l'on ne savait plus laquelle. Le nom se
 * réduit, puis passe sur deux lignes dans la hauteur de sa rangée. S'il faut
 * vraiment couper, c'est au milieu : la fin (« 1 », « 2 ») les distingue.
 */
function ecrireNomDePiece(
  d: Draw,
  nom: string,
  x: number,
  y: number,
  place: number,
  o: { corps: number; gras: boolean; encre: string } = { corps: 10, gras: true, encre: INK },
) {
  const tient = (s: string, t: number) => largeurDuTexte(s, t, o.gras) <= place - 1;
  const ecrire = (s: string, yy: number, t: number) => d.text(s, x, yy, t, o.encre, { align: 'left', bold: o.gras });
  const seul = [o.corps, 9, 8].find((t) => tient(nom, t));
  if (seul) return ecrire(nom, y, seul);
  const enDeux = (t: number) => {
    const lignes = wrapText(nom, t, place, o.gras);
    return lignes.length === 2 && lignes.every((l) => tient(l, t)) ? lignes : null;
  };
  const corps = enDeux(8) ? 8 : 7;
  let lignes = enDeux(corps);
  if (!lignes) {
    const signes = [...nom];
    let n = signes.length;
    while (n > 1 && !tient(signes.slice(0, n).join(''), corps)) n--;
    let k = n;
    const fin = () => `${k > n ? '…' : ''}${signes.slice(k).join('').trimStart()}`;
    while (k < signes.length - 1 && !tient(fin(), corps)) k++;
    lignes = [signes.slice(0, n).join(''), fin()];
  }
  ecrire(lignes[0], y + 4.5, corps);
  ecrire(lignes[1], y - 4, corps);
}

/** Ce qui éclaire, pour qui n'est pas électricien. */
export interface LampesDuDossier {
  plafond: CeilingFixture[];
  appliques: Fixture[];
}
/** Le plus petit rayon d'une lampe imprimée (pt). */
const LAMPE_MINI = 2.4;

function dessinsDesLampes(
  ctx: SheetContext,
  murs: ReadonlyMap<string, WallSeg>,
  quads: ReturnType<typeof wallQuads>,
): DessinDeLampe[] {
  if (!ctx.lampes) return [];
  const rooms = (ctx.rooms ?? []).map((r) => ({ id: r.id, name: ctx.roomNames[r.id] }));
  return [
    ...ctx.lampes.plafond.map((cl) => dessinDuPlafond(cl, rooms, ctx.walls, ctx.objects)),
    ...ctx.lampes.appliques.flatMap((f) => (murs.has(f.wallId) ? [dessinDeLApplique(f, murs.get(f.wallId)!, quads.get(f.wallId))] : [])),
  ];
}

/** La lampe claire de l'écran (voir `LampesLayer`), en points de page. */
function dessinerUneLampe(d: Draw, l: DessinDeLampe, px: (p: { x: number; z: number }) => Pt): void {
  const [clair, cerne] = ['#FFF8E7', '#F5A300'];
  if (l.forme === 'trait') {
    const pts = (l.ferme ? [...l.pts, l.pts[0]] : l.pts).map(px);
    d.path(pts, 2.2, cerne);
    d.path(pts, 1.1, clair);
    return;
  }
  const q = px(l.at);
  const aLEchelle = (m: number) => {
    const b = px({ x: l.at.x + m, z: l.at.z });
    return Math.hypot(b.x - q.x, b.y - q.y);
  };
  if (l.forme === 'rond') {
    const r = Math.max(LAMPE_MINI, aLEchelle(l.r));
    d.circle(q.x, q.y, r, cerne);
    d.circle(q.x, q.y, r - 0.8, clair);
    return;
  }
  const u = px({ x: l.at.x + Math.cos(l.angle), z: l.at.z + Math.sin(l.angle) });
  const L = Math.hypot(u.x - q.x, u.y - q.y) || 1;
  const [ux, uy] = [(u.x - q.x) / L, (u.y - q.y) / L];
  const [a, b] = [Math.max(LAMPE_MINI + 1.5, aLEchelle(l.long / 2)), Math.max(1.7, aLEchelle(l.large / 2))];
  const cadre = (e: number) =>
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => ({
      x: q.x + ux * s * (a - e) - uy * t * (b - e),
      y: q.y + uy * s * (a - e) + ux * t * (b - e),
    }));
  d.contoursPleins([cadre(0)], cerne);
  d.contoursPleins([cadre(0.7)], clair);
}

/** Paramètres de cadrage validés dans l'aperçu (fractions de demi-boîte). */
export interface PlanViewParams {
  zoom: number;
  fx: number;
  fy: number;
}
export interface View3DParams {
  theta: number;
  tilt: number;
  zoom: number;
  fx: number;
  fy: number;
}
export interface PdfOptions {
  plan?: PlanViewParams;
  /**
   * Une page de garde en tête du dossier : le logement, à qui il est, ses
   * chiffres, une vue d'ensemble et le contenu du dossier (voir `gardePage`).
   */
  garde?: boolean;
  /**
   * TOUS LES NIVEAUX DU LOGEMENT, dans l'ordre où le dossier les montre —
   * correctif de l'audit : le dossier ne sortait que l'étage affiché.
   *
   * Chaque niveau garde ses feuilles (plan, métré, perspectives, murs de
   * face), titrées de son nom. Les feuilles électriques (existant, gaines,
   * schémas, plafond) ne sortent qu'avec le niveau `courant` ; la page de
   * garde vaut pour tout le logement. À moins de deux
   * niveaux, le dossier est celui du `scan`, comme avant.
   */
  niveaux?: {
    nom: string;
    scan: Omit<ScanForPdf, 'name'>;
    courant?: boolean;
    /** Le plafond de CE niveau (revue « Mehdi » : l'étage sortait sans le sien). */
    ceiling?: CeilingFixture[];
  }[];
  /**
   * Les perspectives à imprimer, une par page.
   *
   * Une liste, et non plus une paire : deux vues se partageaient une feuille
   * A4, chacune dans une case du tiers de la page, et sur un logement de
   * quatre pièces on n'y distinguait plus une porte d'une fenêtre. Autant
   * d'angles qu'il en faut pour montrer le logement, chacun en grand.
   */
  views?: View3DParams[];
  colorOpenings?: boolean;
  /** Cotes sur le plan 2D / sur les vues 3D. */
  measures2D?: boolean;
  measures3D?: boolean;
  /** Surface au sol (fond pointillé + valeur en m²). Activée par défaut. */
  surfaces?: boolean;
  /** Couleurs et textures relevées pendant le scan. */
  textures?: boolean;
  /** Feuille de métré par pièce (surfaces, périmètres, murs nets). */
  metre?: boolean;
  /**
   * Le tableau trouve sur place, en renovation. Sa presence ajoute la
   * feuille « installation existante » ; son absence ne change rien.
   */
  existant?: TableauExistant;
  /**
   * Le plafond, posé SUR le plan d'ensemble : points lumineux, détection,
   * ventilation, leurs cotes aux murs et le lien de commande de chacun.
   * Vide = le plan reste celui du sol.
   */
  ceiling?: CeilingFixture[];
  /**
   * Les élévations : un mur vu de face par feuille.
   *
   * C'est le dossier de pose — celui qu'on tient devant le mur, la
   * perceuse dans l'autre main. Optionnel, parce qu'un logement de douze
   * murs fait douze feuilles de plus, et qu'un plan pour l'architecte
   * n'en a que faire.
   */
  elevations?: boolean;
  /**
   * Toutes les élévations, et pas seulement celles des murs équipés.
   *
   * Réduire le dossier aux murs qui portent quelque chose lui a fait perdre
   * ce qu'un électricien vient parfois y chercher : le mur VU DE FACE, avec
   * ses retours cotés, même sans un seul appareil dessus — c'est le dessin
   * sur lequel on décide où percer AVANT d'avoir rien posé. Les deux usages
   * sont justes ; celui-ci se demande.
   */
  toutesElevations?: boolean;
  /**
   * Le schéma unifilaire : une feuille de plus, tirée des circuits déjà
   * calculés (et les repères des appareils pour le plan). Absent = pas de schéma.
   * Le dossier garde alors sa pagination d’avant.
   */
  /** Le schéma de la maison est sur la feuille d'un autre niveau : `schemas` ne sert ici qu'aux gaines. */
  schemaAilleurs?: boolean;
  /** Un niveau sans tableau : le nom de celui qui le porte. */
  tableauA?: string;
  schemas?: {
    rows: SchemaRow[];
    differentials: Differential[];
    multi: MultiWireSchema[];
    /** Repère de circuit par appareil : ce qui relie le plan au tableau. */
    marks: Map<string, string>;
    /** Plusieurs niveaux, un seul tableau : tous les appareils, pour nommer chaque départ. */
    maison?: Pick<ScanForPdf, 'fixtures' | 'deviceNames' | 'roomNames'> & { nom: string; ceiling: CeilingFixture[] };
  } | null;
  /**
   * LES REPÈRES SUR LES VUES 3D — relevé du patron : « donne la possibilité
   * d'enlever les repères sur plan 3D lors de la fiche d'export PDF ». Faux :
   * les perspectives montrent le logement seul, sans ses appareils.
   */
  reperes3D?: boolean;
}

/**
 * LES FLUX DE PAGE COMPRESSÉS (FlateDecode, par fflate) : un dossier de
 * vingt feuilles passait de quelques mégaoctets à quelques centaines de
 * kilo-octets — c'est lui qui part par mail. Les bancs lisent le texte des
 * pages : `ECHOPLAN_PDF_BRUT=1` (posé par `jest.setup.js`) les laisse en
 * clair ; `pdfcompresse.test.ts` vérifie la version compressée.
 */
export function fluxDePage(s: string): string {
  const brut = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.ECHOPLAN_PDF_BRUT === '1';
  if (brut) return `<< /Length ${s.length} >>\nstream\n${s}\nendstream`;
  const z = zlibSync(bytesOf(s), { level: 6 });
  let bin = '';
  for (let i = 0; i < z.length; i += 8192) {
    bin += String.fromCharCode.apply(null, Array.from(z.subarray(i, i + 8192)));
  }
  return `<< /Length ${z.length} /Filter /FlateDecode >>\nstream\n${bin}\nendstream`;
}

function bytesOf(s: string): Uint8Array {
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 0xff;
  return b;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/*
  LE BASE64 PAR LE MOTEUR, PAS PAR UNE BOUCLE — revue de performance : la
  boucle ci-dessous encodait le PDF octet par octet, quatre concaténations
  pour trois octets, d'un bloc sur le fil JS — après chaque option de
  l'export (l'aperçu) et à chaque « Partager ». Sur un dossier de 500 Ko,
  sans JIT, cela figeait l'écran une centaine de millisecondes ; photos
  comprises, bien plus. Hermes fournit `btoa` et `atob` (React Native 0.74
  et après) : on les prend quand ils sont là, la boucle reste en repli. La
  sortie est la même, octet pour octet.

  Des tranches de 3 × 8 192 octets : un multiple de trois, pour que chaque
  tranche s'encode sans « = » de bourrage et que les morceaux se recollent
  tels quels. Chaque tranche se lit en trois appels de 8 192 signes, la
  taille que `fluxDePage` donne déjà à `String.fromCharCode.apply`.
*/
const SIGNES_PAR_APPEL = 8192;
const TRANCHE_B64 = 3 * SIGNES_PAR_APPEL;
const btoaNatif = (): ((s: string) => string) | null =>
  typeof (globalThis as { btoa?: unknown }).btoa === 'function'
    ? (globalThis as unknown as { btoa: (s: string) => string }).btoa
    : null;
const atobNatif = (): ((s: string) => string) | null =>
  typeof (globalThis as { atob?: unknown }).atob === 'function'
    ? (globalThis as unknown as { atob: (s: string) => string }).atob
    : null;

export function toBase64(bytes: Uint8Array): string {
  const encoder = btoaNatif();
  if (encoder) {
    try {
      let out = '';
      for (let i = 0; i < bytes.length; i += TRANCHE_B64) {
        const fin = Math.min(i + TRANCHE_B64, bytes.length);
        let bin = '';
        for (let k = i; k < fin; k += SIGNES_PAR_APPEL) {
          bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(k, Math.min(k + SIGNES_PAR_APPEL, fin))));
        }
        out += encoder(bin);
      }
      return out;
    } catch {
      // Un moteur qui refuserait : la boucle fait le même travail.
    }
  }
  return toBase64Boucle(bytes);
}

function toBase64Boucle(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4)];
    out += i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : '=';
    out += i + 2 < bytes.length ? B64[c & 63] : '=';
  }
  return out;
}

/**
 * UNE PHOTO DANS LE DOSSIER — le JPEG entre tel quel.
 *
 * Un PDF sait porter un JPEG SANS LE TOUCHER : le flux compressé de
 * l'appareil photo devient le contenu de l'objet image, et le lecteur le
 * décode lui-même (`/DCTDecode`). On n'a donc ni à décompresser, ni à
 * réencoder — ce qu'aucune bibliothèque ne ferait ici de toute façon.
 *
 * Reste à lire ses DIMENSIONS, que le PDF exige et que le JPEG ne dit
 * qu'à l'intérieur : dans le marqueur SOF, quelque part après l'en-tête.
 * On parcourt donc les segments jusqu'à lui.
 */
export interface PdfImage {
  /** Nom de ressource dans la page : Im0, Im1… */
  name: string;
  /** Le JPEG, un octet par signe (ce que rend `fromBase64`). */
  data: string;
  w: number;
  h: number;
  /** 1 = gris, 3 = couleur, 4 = CMJN. */
  comps: number;
}

const B64_INV: Record<string, number> = {};
for (let i = 0; i < 64; i++) {
  B64_INV['ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'[i]] = i;
}

/** Base64 → chaîne d'octets. Tolère un préfixe `data:` et les sauts de ligne. */
export function fromBase64(b64: string): string {
  const src = b64.slice(b64.indexOf(',') + 1).replace(/[^A-Za-z0-9+/]/g, '');
  /*
    Le décodeur du moteur d'abord (voir `toBase64`), le bourrage rétabli :
    le nettoyage ci-dessus retire les « = », et tous les moteurs n'acceptent
    pas une chaîne sans eux. Une longueur impossible (4k + 1) n'a pas de
    bourrage valable : la boucle la décode comme elle l'a toujours fait.
  */
  const decodeur = atobNatif();
  const reste = src.length % 4;
  if (decodeur && reste !== 1) {
    try {
      return decodeur(reste === 0 ? src : src + (reste === 2 ? '==' : '='));
    } catch {
      // Repli : la boucle.
    }
  }
  let out = '';
  for (let i = 0; i < src.length; i += 4) {
    const a = B64_INV[src[i]] ?? 0;
    const b = B64_INV[src[i + 1]] ?? 0;
    const c = B64_INV[src[i + 2]] ?? 0;
    const d = B64_INV[src[i + 3]] ?? 0;
    out += String.fromCharCode((a << 2) | (b >> 4));
    if (i + 2 < src.length) out += String.fromCharCode(((b & 15) << 4) | (c >> 2));
    if (i + 3 < src.length) out += String.fromCharCode(((c & 3) << 6) | d);
  }
  return out;
}

/**
 * Les dimensions d'un JPEG, lues dans son marqueur SOF.
 *
 * `null` si ce n'est pas un JPEG lisible — auquel cas la photo est
 * simplement absente de la feuille. Un dossier sans photo se lit ; un
 * dossier qui refuse de s'exporter, non.
 */
export function jpegSize(
  data: string,
): { w: number; h: number; comps: number } | null {
  if (data.charCodeAt(0) !== 0xff || data.charCodeAt(1) !== 0xd8) return null;
  let i = 2;
  while (i + 9 < data.length) {
    if (data.charCodeAt(i) !== 0xff) {
      i += 1;
      continue;
    }
    const marqueur = data.charCodeAt(i + 1);
    // Les SOF\* portent la taille ; C4 (Huffman), C8 et CC n'en sont pas.
    if (
      marqueur >= 0xc0 &&
      marqueur <= 0xcf &&
      marqueur !== 0xc4 &&
      marqueur !== 0xc8 &&
      marqueur !== 0xcc
    ) {
      return {
        h: (data.charCodeAt(i + 5) << 8) | data.charCodeAt(i + 6),
        w: (data.charCodeAt(i + 7) << 8) | data.charCodeAt(i + 8),
        comps: data.charCodeAt(i + 9),
      };
    }
    if (marqueur === 0xd8 || (marqueur >= 0xd0 && marqueur <= 0xd9)) {
      i += 2;
      continue;
    }
    const taille = (data.charCodeAt(i + 2) << 8) | data.charCodeAt(i + 3);
    if (taille < 2) return null;
    i += 2 + taille;
  }
  return null;
}

/**
 * UNE PHOTO À BLANC — un JPEG gris de 2 × 2 px, le plus petit que `pdfImage`
 * accepte. Le sommaire et l'aperçu de l'export la posent à la place de
 * chaque vraie photo (relue sur le disque à l'envoi seulement) : une photo
 * vide était laissée de côté, son mur se rangeait avec un autre sur une
 * même feuille, et le nombre de feuilles annoncé était faux (revue des
 * exports).
 */
export const PHOTO_A_BLANC =
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/' +
  'wAALCAACAAIBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAABv/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AYv/Z';

/** Prépare une photo pour le document, ou `null` si elle est illisible. */
export function pdfImage(name: string, base64: string): PdfImage | null {
  const data = fromBase64(base64);
  const taille = jpegSize(data);
  if (!taille || taille.w < 2 || taille.h < 2) return null;
  return { name, data, ...taille };
}

// ------------------------------------------------------- document PDF

function buildDocument(
  pageStreams: string[],
  images: PdfImage[] = [],
  infos?: InfosDuDocument,
): Uint8Array {
  return assemblerLeDocument(pageStreams.map(fluxDePage), images, infos);
}

/**
 * LE TITRE ET L'AUTEUR DU DOCUMENT — revue de l'export : le PDF n'avait ni
 * dictionnaire /Info ni langue. Aperçu, Acrobat et la file d'impression
 * AirPrint n'affichaient que « Appartement-exemple.pdf », et Fichiers comme
 * Spotlight n'avaient ni titre ni auteur à indexer. Le dossier porte
 * maintenant son vrai titre et, quand l'artisan l'a renseignée, son
 * entreprise comme auteur.
 */
export interface InfosDuDocument {
  /** « Appartement exemple — Dossier du logement ». */
  titre: string;
  /** L'entreprise de l'artisan, si elle est renseignée. */
  auteur?: string;
  /** Les signets du document (voir `Signet`). */
  signets?: Signet[];
}

/**
 * UN SIGNET DU PDF — revue « structure » : un dossier de vingt feuilles
 * sans signets se feuillette page à page. Aperçu, Acrobat et Fichiers
 * montrent ces entrées dans leur panneau latéral ; un toucher mène à la
 * feuille. `page` compte depuis 0 ; `enfants`, un niveau au plus.
 */
export interface Signet {
  titre: string;
  page: number;
  enfants?: { titre: string; page: number }[];
}

/**
 * Une chaîne de texte du PDF hors des pages : en UTF-16 (gros-boutiste,
 * marquée), la seule écriture que tous les lecteurs lisent pour les
 * métadonnées — le WinAnsi des pages n'y vaut pas, et « — » s'y perdrait.
 */
function chaineDeTexte(s: string): string {
  let hex = 'FEFF';
  for (let i = 0; i < s.length; i++) {
    hex += s.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0');
  }
  return `<${hex}>`;
}

/**
 * La date du document, AU JOUR — celle que le cartouche imprime. À la
 * seconde, deux constructions du même dossier (l'aperçu, puis l'envoi)
 * n'auraient plus été identiques octet pour octet.
 */
function dateDuDocument(): string {
  const d = new Date();
  const deux = (v: number) => String(v).padStart(2, '0');
  return `D:${d.getFullYear()}${deux(d.getMonth() + 1)}${deux(d.getDate())}`;
}

/** Les métadonnées du dossier : son titre, l'artisan qui le remet, ses signets. */
function infosDuDossier(scan: ScanForPdf, feuilles: FeuilleAnnoncee[] = []): InfosDuDocument {
  // Le même mot que la page de garde (voir `gardePage`).
  const chantier = !scan.particulier && !!scan.modeElec;
  const nom = scan.name.trim();
  const genre = chantier ? 'Dossier de chantier' : 'Dossier du logement';
  return {
    titre: nom ? `${nom} \u2014 ${genre}` : genre,
    auteur: scan.entreprise?.nom?.trim() || undefined,
    ...(feuilles.length > 1 ? { signets: signetsDuDossier(feuilles) } : {}),
  };
}

/**
 * LES SIGNETS DU DOSSIER, DU MÊME PLAN QUE SON SOMMAIRE — une entrée par
 * sorte de feuille (le titre de la feuille quand elle est seule, celui du
 * groupe sinon), et sous les élévations, une entrée par feuille.
 */
function signetsDuDossier(feuilles: FeuilleAnnoncee[]): Signet[] {
  const out: Signet[] = [];
  let avant: FeuilleAnnoncee | null = null;
  feuilles.forEach((f, page) => {
    const dernier = out[out.length - 1];
    if (avant && dernier && avant.genre === f.genre && avant.partie === f.partie && avant.niveau === f.niveau) {
      if (f.genre === 'elevation') {
        dernier.enfants ??= [{ titre: avant.titre, page: dernier.page }];
        dernier.enfants.push({ titre: f.titre, page });
      }
      dernier.titre = avecNiveau(GENRE_EN_CLAIR[f.genre], f);
    } else {
      out.push({ titre: f.intitule, page });
    }
    avant = f;
  });
  return out;
}

/**
 * LE DOCUMENT, À PARTIR DES FLUX DE PAGE DÉJÀ PRÊTS — ce que fait
 * `buildDocument`, la compression en moins : le dossier bâti feuille par
 * feuille (`chantierDuDossier`) compresse chaque page à son tour, et ne
 * garde pour la fin que l'assemblage. Mêmes objets, même ordre, mêmes
 * octets.
 */
function assemblerLeDocument(
  fluxDesPages: string[],
  images: PdfImage[] = [],
  infos?: InfosDuDocument,
): Uint8Array {
  const objects: string[] = [];
  const add = (body: string) => {
    objects.push(body);
    return objects.length;
  };
  const f1 = add(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  );
  const f2 = add(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  );
  const COULEUR = ['', '/DeviceGray', '', '/DeviceRGB', '/DeviceCMYK'];
  const imgIds = images.map((im) =>
    add(
      `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} ` +
        `/ColorSpace ${COULEUR[im.comps] ?? '/DeviceRGB'} /BitsPerComponent 8 ` +
        `/Filter /DCTDecode /Length ${im.data.length} >>\nstream\n${im.data}\nendstream`,
    ),
  );
  // Toutes les images sont déclarées sur toutes les pages : une ressource
  // qu'une page n'appelle pas ne coûte rien, et ça évite de tenir une
  // comptabilité page par page pour rien.
  const xobj =
    images.length > 0
      ? ` /XObject << ${images
          .map((im, i) => `/${im.name} ${imgIds[i]} 0 R`)
          .join(' ')} >>`
      : '';
  // Les états de transparence de l'écorché : /GA1 = 10 %… /GA9 = 90 %.
  // Déclarés en dur sur toutes les pages — un état qu'une page n'appelle
  // pas ne coûte rien, comme les images.
  const gstates =
    ' /ExtGState << ' +
    Array.from({ length: 9 }, (_, i) => {
      const a = (i + 1) / 10;
      return `/GA${i + 1} << /ca ${a} /CA ${a} >>`;
    }).join(' ') +
    ' >>';
  const contentIds = fluxDesPages.map((flux) => add(flux));
  const pageIds = contentIds.map((cid) =>
    add(
      `<< /Type /Page /Parent @P 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
        `/Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >>${xobj}${gstates} >> ` +
        `/Contents ${cid} 0 R >>`,
    ),
  );
  const pagesId = add(
    `<< /Type /Pages /Kids [${pageIds.map((i) => `${i} 0 R`).join(' ')}] /Count ${pageIds.length} >>`,
  );
  /*
    LES SIGNETS : un dictionnaire /Outlines, et ses entrées chaînées
    (/Prev, /Next, /Parent), chacune menant à sa feuille (/Dest … /Fit).
  */
  const signets = infos?.signets ?? [];
  let outlinesId = 0;
  if (signets.length > 0) {
    outlinesId = add('');
    const ecrire = (liste: { titre: string; page: number; enfants?: { titre: string; page: number }[] }[], parent: number): number[] => {
      const ids = liste.map(() => add(''));
      liste.forEach((sg, i) => {
        const enfants = sg.enfants && sg.enfants.length > 0 ? ecrire(sg.enfants, ids[i]) : [];
        const page = pageIds[Math.min(Math.max(0, sg.page), pageIds.length - 1)];
        objects[ids[i] - 1] =
          `<< /Title ${chaineDeTexte(sg.titre)} /Parent ${parent} 0 R` +
          (i > 0 ? ` /Prev ${ids[i - 1]} 0 R` : '') +
          (i < ids.length - 1 ? ` /Next ${ids[i + 1]} 0 R` : '') +
          (enfants.length > 0 ? ` /First ${enfants[0]} 0 R /Last ${enfants[enfants.length - 1]} 0 R /Count -${enfants.length}` : '') +
          ` /Dest [${page} 0 R /Fit] >>`;
      });
      return ids;
    };
    const tete = ecrire(signets, outlinesId);
    objects[outlinesId - 1] = `<< /Type /Outlines /First ${tete[0]} 0 R /Last ${tete[tete.length - 1]} 0 R /Count ${tete.length} >>`;
  }
  /*
    LA LANGUE ET LE TITRE À L'OUVERTURE : /Lang dit au lecteur d'écran et à
    la recherche que le texte est français ; /DisplayDocTitle fait afficher
    le titre du document, pas le nom du fichier, dans la barre du lecteur.
  */
  const catalogId = add(
    infos
      ? `<< /Type /Catalog /Pages ${pagesId} 0 R /Lang (fr-FR) /ViewerPreferences << /DisplayDocTitle true >>${outlinesId ? ` /Outlines ${outlinesId} 0 R /PageMode /UseOutlines` : ''} >>`
      : `<< /Type /Catalog /Pages ${pagesId} 0 R >>`,
  );
  const infoId = infos
    ? add(
        `<< /Title ${chaineDeTexte(infos.titre)}` +
          (infos.auteur ? ` /Author ${chaineDeTexte(infos.auteur)}` : '') +
          ` /Creator (EchoPlan) /Producer (EchoPlan) /CreationDate (${dateDuDocument()}) >>`,
      )
    : 0;
  for (const i of pageIds) {
    objects[i - 1] = objects[i - 1].replace('@P', String(pagesId));
  }

  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    out += `${String(off).padStart(10, '0')} 00000 n \n`;
  }
  out +=
    `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R${infoId ? ` /Info ${infoId} 0 R` : ''} >>\n` +
    `startxref\n${xref}\n%%EOF`;
  return bytesOf(out);
}

// -------------------------------------------------- primitives de dessin

interface Pt {
  x: number;
  y: number;
}
const n2 = (v: number) => (Math.round(v * 100) / 100).toString();
const hexRgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16) / 255,
  parseInt(hex.slice(3, 5), 16) / 255,
  parseInt(hex.slice(5, 7), 16) / 255,
];

class Draw {
  ops: string[] = [];

  line(x1: number, y1: number, x2: number, y2: number, w: number, hex: string) {
    this.path([{ x: x1, y: y1 }, { x: x2, y: y2 }], w, hex);
  }

  /** Polyligne à bouts et angles ronds — pleine, quel que soit l'état.
   *  Sans le `[] 0 d`, un trait dessiné après un `poly(…, dashed)` héritait
   *  du motif de tireté resté dans l'état graphique et sortait pointillé. */
  path(pts: Pt[], w: number, hex: string) {
    if (pts.length < 2) return;
    const [r, g, b] = hexRgb(hex);
    this.ops.push(
      `${n2(r)} ${n2(g)} ${n2(b)} RG ${n2(w)} w [] 0 d 1 J 1 j ` +
        pts.map((p, i) => `${n2(p.x)} ${n2(p.y)} ${i === 0 ? 'm' : 'l'}`).join(' ') +
        ' S',
    );
  }

  /** Ligne brisée en tireté : le cheminement d'une gaine. `alpha` l'estompe
   *  (dixièmes, comme `poly`) : un lien de commande se lit sans dominer. */
  dashedPath(pts: Pt[], w: number, hex: string, dash: readonly number[], alpha = 1) {
    if (pts.length < 2) return;
    const [r, g, b] = hexRgb(hex);
    const ga = Math.round(Math.min(1, Math.max(0.1, alpha)) * 10);
    this.ops.push(
      `q ${ga < 10 ? `/GA${ga} gs ` : ''}[${dash.join(' ')}] 0 d ${n2(r)} ${n2(g)} ${n2(b)} RG ${n2(w)} w 1 J 1 j ` +
        pts.map((p, i) => `${n2(p.x)} ${n2(p.y)} ${i === 0 ? 'm' : 'l'}`).join(' ') +
        ' S Q',
    );
  }

  /**
   * UN REMPLISSAGE À TROUS — les contours en pair-impair : le poché des murs,
   * où chaque pièce est un trou dans la maçonnerie.
   */
  contoursPleins(contours: Pt[][], fillHex: string) {
    const valides = contours.filter((c) => c.length >= 3);
    if (valides.length === 0) return;
    const [r, g, b] = hexRgb(fillHex);
    this.ops.push(
      `[] 0 d ${n2(r)} ${n2(g)} ${n2(b)} rg ` +
        valides
          .map((c) => c.map((p, i) => `${n2(p.x)} ${n2(p.y)} ${i === 0 ? 'm' : 'l'}`).join(' ') + ' h')
          .join(' ') +
        ' f*',
    );
  }

  poly(
    pts: Pt[],
    fillHex: string | null,
    strokeHex: string | null,
    sw = 0.8,
    dashed = false,
    /**
     * Transparence, par dixièmes (0,1 à 0,9) : l'écorché de la vue 3D.
     * Les états `/GA1`…`/GA9` sont déclarés une fois par `buildDocument` ;
     * en dessous, on encadre l'opérateur de `q … Q` pour que l'état ne
     * contamine pas la suite du flux.
     */
    alpha = 1,
  ) {
    if (pts.length < 3) return;
    const ga = Math.round(Math.min(1, Math.max(0.1, alpha)) * 10);
    let op = ga < 10 ? `q /GA${ga} gs ` : '';
    op += dashed ? '[4 3] 0 d ' : '[] 0 d ';
    if (fillHex) {
      const [r, g, b] = hexRgb(fillHex);
      op += `${n2(r)} ${n2(g)} ${n2(b)} rg `;
    }
    if (strokeHex) {
      const [r, g, b] = hexRgb(strokeHex);
      op += `${n2(r)} ${n2(g)} ${n2(b)} RG ${n2(sw)} w 1 j `;
    }
    op += pts
      .map((p, i) => `${n2(p.x)} ${n2(p.y)} ${i === 0 ? 'm' : 'l'}`)
      .join(' ');
    op += fillHex && strokeHex ? ' b' : fillHex ? ' f' : ' s';
    if (ga < 10) op += ' Q';
    this.ops.push(op);
  }

  rect(x: number, y: number, w: number, h: number, fill: string | null, stroke: string | null, sw = 1) {
    this.poly(
      [
        { x, y },
        { x: x + w, y },
        { x: x + w, y: y + h },
        { x, y: y + h },
      ],
      fill,
      stroke,
      sw,
    );
  }

  /**
   * Fenêtre de découpe : tout ce qui suit est rogné à ce rectangle, jusqu'au
   * `restore()`. C'est la seule façon sûre de contenir un dessin dont
   * l'échelle vient de l'utilisateur — un plan zoomé dans l'aperçu d'export
   * débordait de sa zone et allait barrer le cartouche.
   */
  save() {
    this.ops.push('q');
  }

  restore() {
    this.ops.push('Q');
  }

  clip(x: number, y: number, w: number, h: number) {
    this.ops.push(`${n2(x)} ${n2(y)} ${n2(w)} ${n2(h)} re W n`);
  }

  /**
   * Découpe à des contours, en pair-impair — le poché des murs, pour que la
   * nature d'un mur (voir `natureMurs`) ne remplisse jamais une baie. Entre
   * `save()` et `restore()`, comme `clip`.
   */
  clipContours(contours: Pt[][]) {
    const valides = contours.filter((c) => c.length >= 3);
    if (valides.length === 0) return;
    this.ops.push(
      valides
        .map((c) => c.map((p, i) => `${n2(p.x)} ${n2(p.y)} ${i === 0 ? 'm' : 'l'}`).join(' ') + ' h')
        .join(' ') + ' W* n',
    );
  }

  circle(cx: number, cy: number, r: number, fill: string) {
    const pts: Pt[] = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
    }
    this.poly(pts, fill, null);
  }

  /** Texte ancré au centre (ou à gauche), tournable (degrés, sens trigo). */
  text(
    str: string,
    x: number,
    y: number,
    size: number,
    hex: string,
    opts: {
      bold?: boolean;
      angle?: number;
      /**
       * `right` cale la FIN du texte sur (x, y).
       *
       * Sans lui, une colonne de valeurs se posait à gauche d'un x fixe et
       * grandissait vers la droite : « 1 couronne de 100 m » sortait du
       * cadre de la feuille, tranchée par le bord.
       */
      align?: 'center' | 'left' | 'right';
    } = {},
  ) {
    const s = escText(str);
    const [r, g, b] = hexRgb(hex);
    const a = ((opts.angle ?? 0) * Math.PI) / 180;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    // La vraie largeur du texte (voir `largeurDuTexte`) : un titre centré
    // l'est vraiment, une colonne calée à droite finit au même bord.
    const large = largeurDuTexte(str, size, opts.bold);
    const w =
      opts.align === 'left' ? 0 : opts.align === 'right' ? large * 2 : large;
    const tx = x - (w / 2) * cos;
    const ty = y - (w / 2) * sin;
    this.ops.push(
      `BT /${opts.bold ? 'F2' : 'F1'} ${n2(size)} Tf ${n2(r)} ${n2(g)} ${n2(b)} rg ` +
        `${n2(cos)} ${n2(sin)} ${n2(-sin)} ${n2(cos)} ${n2(tx)} ${n2(ty)} Tm (${s}) Tj ET`,
    );
  }

  /**
   * Une image, posée dans un rectangle.
   *
   * Le repère d'une image PDF est le carré unité : c'est la matrice qui
   * lui donne sa taille et sa place. D'où le `cm` — largeur, hauteur,
   * puis coin bas gauche — encadré d'un `q`/`Q` pour ne pas contaminer
   * ce qui suit.
   */
  image(name: string, x: number, y: number, w: number, h: number) {
    this.ops.push(
      `q ${n2(w)} 0 0 ${n2(h)} ${n2(x)} ${n2(y)} cm /${name} Do Q`,
    );
  }

  stream(): string {
    return this.ops.join('\n');
  }
}

// ------------------------------------------------ logo vectoriel EchoPlan

/** Le logo de l'app, redessiné en vectoriel PDF (repère 76 → size) :
 *  fond blanc, glyphe noir, ondes en gris croissant vers l'angle. */
function drawLogo(d: Draw, x: number, y: number, size: number) {
  const k = size / 76;
  const X = (gx: number) => x + gx * k;
  const Y = (gy: number) => y + (76 - gy) * k; // repère glyphe (y bas) → PDF (y haut)
  d.rect(x, y, size, size, '#FFFFFF', '#D6DBE3', 0.8);
  for (const arc of [
    { r: 11, o: '#4A4E55' }, // ≈ noir à 70 %
    { r: 19, o: '#23262B' }, // ≈ noir à 90 %
  ]) {
    const pts: Pt[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = ((-85 + (80 * i) / 12) * Math.PI) / 180;
      pts.push({ x: X(25 + arc.r * Math.cos(a)), y: Y(51 + arc.r * Math.sin(a)) });
    }
    d.path(pts, 4.5 * k, arc.o);
  }
  d.path(
    [
      { x: X(25), y: Y(23) },
      { x: X(53), y: Y(23) },
      { x: X(53), y: Y(51) },
    ],
    5 * k,
    '#0B0D12',
  );
}

// --------------------------------------------------- cadre et cartouche

const FRAME = { x: 30, y: 30, w: PAGE_W - 60, h: PAGE_H - 60 };

/** L'entreprise de l'artisan, telle que le cartouche l'imprime. */
export interface EntreprisePdf {
  nom: string;
  adresse?: string;
  telephone?: string;
  email?: string;
  siret?: string;
}
/**
 * LA LIGNE DE TITRE, EN HAUT DE LA FEUILLE.
 *
 * Elle se calculait depuis le BAS du cadre, en retirant la hauteur du
 * cartouche : le titre se posait donc à quatre-vingt-dix points du bord
 * supérieur, avec un grand vide au-dessus et le dessin collé dessous. Un
 * plan d'exécution titre en haut à gauche, à une marge du bord — c'est
 * là que l'œil va chercher de quoi il s'agit.
 */
const TETE = FRAME.y + FRAME.h - 30;
/*
  LE GABARIT DES TITRES, UNE FOIS POUR TOUTES — revue « typographie » : le
  titre d'une feuille sautait de six points en feuilletant (x = 54 sur les
  plans, 60 sur les élévations et la garde), et un titre de section valait
  13 pt ici, 9 pt là. Une feuille se titre à TITRE_X, sur la ligne TITRE_Y ;
  H1 pour le titre de la feuille, H2 pour une section, H3 pour un intertitre.
*/
export const TITRE_X = FRAME.x + 24;
/** Un tableau déduit du plan ne se présente pas comme un relevé : une seule formule partout. */
export const TITRE_TABLEAU_PROJETE = 'Tableau projeté (non relevé)';
export const TITRE_Y = TETE + 2;
export const TITRE_H1 = 13;
export const TITRE_H2 = 11;
export const TITRE_H3 = 9;
/**
 * LA MARGE D'UN CADRE DE LÉGENDE — la même sur les quatre côtés.
 *
 * Chaque boîte avait ses propres retraits, ajustés à l'œil : le texte se
 * retrouvait collé en bas d'un cadre et flottant dans un autre, et il
 * suffisait d'ajouter une ligne pour que tout se décale. Un seul nombre,
 * appliqué partout, et la question ne se pose plus — y compris pour les
 * cadres qu'on ajoutera demain.
 */
const CADRE_MARGE = 10;
/** Hauteur d'une ligne de légende, texte compris. */
const CADRE_LIGNE = 12;
/** Largeur de la vignette qui précède un libellé, et son écart. */
const CADRE_PUCE = 23;

/**
 * Dessine un cadre de légende : titre(s), lignes colorées, marges égales.
 *
 * ELLE NE PARLE QUE DE CE QU'ON A SOUS LES YEUX — c'est la règle héritée de
 * `drawElecLegend`, qui dessinait autrefois la légende de l'appareillage à
 * elle seule et qui a disparu le jour où toutes les légendes ont pris le même
 * chemin. Une légende qui liste tout un catalogue n'apprend rien ; celle-ci se
 * lit en trois secondes parce qu'elle ne montre que les symboles présents.
 *
 * Le cadre se dimensionne SUR SON CONTENU. On lui donne des sections, il
 * rend sa hauteur — personne n'a plus à compter les lignes à la main.
 */
/** Une ligne de légende : sa vignette à gauche, son libellé à droite. */
interface LegendLine {
  texte: string;
  /** Un trait de couleur — pour un circuit, un conducteur, un lien. */
  couleur?: string;
  /** Le trait est un tireté estompé : celui des liens de commande. */
  tirete?: boolean;
  /** Ou un symbole dessiné — pour un appareil. */
  symbole?: { paths: SymbolStroke[]; color: string };
  /** Son nombre, comme sur le plan : « ×2 » pour une double prise. */
  fois?: number;
  /** Le mot écrit dans son rond (« VP », « 20A ») : voir `motDansLeRond`. */
  mot?: { texte: string; x: number; y: number; taille: number };
  /** Ou un tronçon de mur, rendu selon sa nature (voir `natureMurs`). */
  nature?: NatureMur;
  /** Le tireté propre d'une gaine (voir `motifDuRepere`), à pleine opacité. */
  motif?: readonly number[];
  /** Ou le triangle d'une retombée, à cette teinte. */
  retombee?: string;
  /** Ou un mot tel que le plan l'écrit : un repère cerné (« F1 »), un chiffre de cote (« 110 »). */
  echantillon?: { texte: string; couleur: string; cerne?: boolean };
}

interface LegendSection {
  titre?: string;
  /** La pastille de couleur devant le titre. */
  teinte?: string;
  lignes: LegendLine[];
}

/**
 * UN LIEN DE COMMANDE, ESTOMPÉ — relevé du patron : « rends ces lignes moins
 * opaques ». Un fil fin, à moitié transparent : on suit l'interrupteur
 * jusqu'à sa lampe sans qu'il passe devant le reste.
 */
const LIEN_LARGEUR = 0.55;
const LIEN_ALPHA = 0.5;
/** Le jour laissé entre un lien et le symbole qu'il frôle, en points. */
const MARGE_LIEN = 2.5;

/**
 * UN TRAIT QUI S'INTERROMPT AUTOUR DES SYMBOLES — relevé du patron : « les
 * éléments électriques ne doivent pas être en collision avec les
 * cheminements tracés de leur interaction avec l'interrupteur ; laisse une
 * marge ». Le lien partait du centre de l'interrupteur, finissait sur la
 * lampe et traversait au passage les prises qui se trouvaient là.
 *
 * Il est découpé : chaque disque (un symbole et sa marge) le coupe, et il
 * reprend de l'autre côté. Rend les morceaux qui restent, chacun d'au moins
 * deux points.
 */
export function horsDesDisques(
  pts: Pt[],
  disques: { x: number; y: number; r: number }[],
  pas = 1.2,
): Pt[][] {
  const dehors = (q: Pt) => disques.every((c) => Math.hypot(q.x - c.x, q.y - c.y) >= c.r);
  const morceaux: Pt[][] = [];
  let courant: Pt[] = [];
  const pousser = (q: Pt) => {
    if (dehors(q)) {
      courant.push(q);
      return;
    }
    if (courant.length >= 2) morceaux.push(courant);
    courant = [];
  };
  pts.forEach((b, i) => {
    if (i === 0) {
      pousser(b);
      return;
    }
    const a = pts[i - 1];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / pas));
    for (let k = 1; k <= n; k++) {
      pousser({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
    }
  });
  if (courant.length >= 2) morceaux.push(courant);
  // Les points intermédiaires d'une même droite ne disent rien : on garde
  // les coudes, le flux reste léger.
  return morceaux.map((m) =>
    m.filter((q, i) => {
      if (i === 0 || i === m.length - 1) return true;
      const a = m[i - 1];
      const b = m[i + 1];
      return Math.abs((q.x - a.x) * (b.y - a.y) - (q.y - a.y) * (b.x - a.x)) > 0.02;
    }),
  );
}

/** Un rectangle aux coins arrondis, en points de page. */
function rectArrondi(x: number, y: number, w: number, h: number, r: number): Pt[] {
  const k = Math.min(r, w / 2, h / 2);
  const pts: Pt[] = [];
  const coin = (cx: number, cy: number, a0: number) => {
    for (let i = 0; i <= 4; i++) {
      const a = a0 + (i / 4) * (Math.PI / 2);
      pts.push({ x: cx + k * Math.cos(a), y: cy + k * Math.sin(a) });
    }
  };
  coin(x + w - k, y + k, -Math.PI / 2);
  coin(x + w - k, y + h - k, 0);
  coin(x + k, y + h - k, Math.PI / 2);
  coin(x + k, y + k, Math.PI);
  return pts;
}

/**
 * Un cadre de légende, à UNE OU DEUX COLONNES.
 *
 * La feuille du plafond en portait deux, côte à côte et se recouvrant :
 * celle des appareils muraux, qui cherche le coin le plus libre, et celle du
 * plafond, posée à gauche. Deux cadres blancs l'un sur l'autre, dont on ne
 * lisait ni l'un ni l'autre. Un plan n'a qu'une légende — avec deux
 * colonnes s'il le faut.
 */
function drawLegendBox(
  d: Draw,
  x: number,
  y: number,
  larg: number,
  colonnes: LegendSection[][],
): number {
  const rangsDe = (sections: LegendSection[]) =>
    sections.reduce(
      (n, sec) => n + (sec.titre ? 1 : 0) + sec.lignes.length,
      0,
    );
  const rangs = Math.max(...colonnes.map(rangsDe));
  const haut = rangs * CADRE_LIGNE + CADRE_MARGE * 2;
  /*
    UNE CARTE, PAS UN FORMULAIRE — relevé du patron : « la légende n'est pas
    adaptée ; revois pour quelque chose de plus ludique ». Les coins
    s'arrondissent, chaque titre porte sa pastille de couleur, et chaque
    symbole se pose sur une vignette teintée, son « ×2 » au coin — comme sur
    le plan, qu'elle explique.
  */
  d.poly(rectArrondi(x, y, larg, haut, 7), '#FFFFFF', '#E1E6EE', 0.6);
  const largCol = (larg - CADRE_MARGE * (colonnes.length + 1)) / colonnes.length;
  colonnes.forEach((sections, ci) => {
    const tx = x + CADRE_MARGE + ci * (largCol + CADRE_MARGE);
    let base = y + haut - CADRE_MARGE - CADRE_LIGNE + 3.5;
    for (const sec of sections) {
      if (sec.titre) {
        // Un titre blanc garde son rang, sans pastille : la suite d'une
        // section sur une seconde colonne s'aligne sur la première.
        if (sec.titre.trim()) {
          d.circle(tx + 2.4, base + 2.2, 2.2, sec.teinte ?? ENCRE_ELEC);
          d.text(sec.titre, tx + 8, base, 6.3, GREY, { align: 'left', bold: true });
        }
        base -= CADRE_LIGNE;
      }
      for (const ligne of sec.lignes) {
        if (ligne.symbole) {
          // La vignette tient le symbole ; son « ×2 » se pose à côté, sur le
          // blanc, là où il se lit.
          d.poly(
            rectArrondi(tx, base - 2.6, 13, 10.4, 3),
            mixHex(ligne.symbole.color, '#FFFFFF', 0.9),
            null,
          );
          // Le rond qui porte un mot se lit sur du blanc, comme sur le plan.
          if (ligne.mot) {
            const c0 = pointDuSymbole({ x: ligne.mot.x, y: ligne.mot.y }, tx + 6.5, base + 2.5, 0.4);
            d.circle(c0.x, c0.y, 6.5 * 0.4, '#FFFFFF');
          }
          drawSymbol(
            d,
            ligne.symbole.paths,
            tx + 6.5,
            base + 2.5,
            0.4,
            ligne.symbole.color,
            0.9,
          );
          // Un rond seul se confond : il porte son mot, comme sur le plan.
          if (ligne.mot) {
            const t = ligne.mot.taille * 0.4;
            const c = pointDuSymbole({ x: ligne.mot.x, y: ligne.mot.y }, tx + 6.5, base + 2.5, 0.4);
            d.text(ligne.mot.texte, c.x, c.y - t * 0.36, t, ligne.symbole.color, { bold: true, align: 'center' });
          }
          // Lisible imprimé : 6 pt, comme sur le plan (revue « typographie »).
          if (ligne.fois) {
            d.text(`×${ligne.fois}`, tx + 13.5, base + 0.5, 6, ligne.symbole.color, {
              align: 'left',
              bold: true,
            });
          }
        } else if (ligne.nature) {
          // Un tronçon de mur, tel que le plan le dessine.
          const r = renduNature(ligne.nature, INK, '#FFFFFF');
          const x0 = tx;
          const mince = ligne.nature === 'gardecorps';
          const y0 = base - 0.5 + (mince ? 1.9 : 0);
          const w0 = CADRE_PUCE - 5;
          const h0 = mince ? 2.2 : 6;
          const cadre = [
            { x: x0, y: y0 },
            { x: x0 + w0, y: y0 },
            { x: x0 + w0, y: y0 + h0 },
            { x: x0, y: y0 + h0 },
          ];
          d.poly(cadre, r.fond, ligne.nature === 'porteur' ? null : r.contour, 0.5, r.tirets);
          if (r.boucles) {
            const b = bouclesDuDoublage({ a1: cadre[3], b1: cadre[2], b2: cadre[1], a2: cadre[0] } as never);
            d.path(b.map((p) => ({ x: p.x, y: (p as unknown as { z: number }).z })), 0.35, r.contour);
          }
        } else if (ligne.retombee) {
          symboleDeRetombee(d, { x: tx + 6, y: base + 2.6 }, ligne.retombee);
        } else if (ligne.echantillon) {
          const e = ligne.echantillon;
          const lw = largeurDuTexte(e.texte, 5.4, true) + 4;
          if (e.cerne) d.poly(rectArrondi(tx, base - 1.6, lw, 8.4, 2), '#FFFFFF', e.couleur, 0.6);
          d.text(e.texte, tx + lw / 2, base + 0.4, 5.4, e.couleur, { bold: true });
        } else if (ligne.couleur) {
          const trait = [
            { x: tx + 1, y: base + 2.5 },
            { x: tx + CADRE_PUCE - 5, y: base + 2.5 },
          ];
          if (ligne.motif) {
            d.dashedPath(trait, 1, ligne.couleur, ligne.motif);
          } else if (ligne.tirete) {
            d.dashedPath(trait, LIEN_LARGEUR * 1.4, ligne.couleur, [3, 2.2], LIEN_ALPHA);
          } else {
            d.path(trait, 2, ligne.couleur);
          }
        }
        d.text(
          fitText(ligne.texte, 7, largCol - CADRE_PUCE),
          tx + CADRE_PUCE,
          base,
          7,
          INK,
          { align: 'left' },
        );
        base -= CADRE_LIGNE;
      }
    }
  });
  return haut;
}

/**
 * LA LÉGENDE ÉTALÉE SUR LA LARGEUR DE LA FEUILLE — quand le plan descend
 * jusqu'à elle : autant de colonnes que `large` en loge, les plus courtes
 * possible, les sections dans leur ordre. Une section plus longue que sa
 * colonne continue sur la suivante, sous un titre blanc.
 */
function etalerLaLegende(
  colonnes: LegendSection[][],
  large: number,
  largeurDe: (cols: LegendSection[][]) => number,
): LegendSection[][] {
  // Une section sans titre continue la précédente (« Lien de commande »).
  const sections: LegendSection[] = [];
  for (const s of colonnes.flat()) {
    const avant = sections[sections.length - 1];
    if ((!s.titre || !s.titre.trim()) && avant) avant.lignes = [...avant.lignes, ...s.lignes];
    else sections.push({ ...s });
  }
  const ranger = (rangs: number, couper: boolean) => {
    const cols: LegendSection[][] = [[]];
    let pris = 0;
    const tourner = () => {
      if (pris > 0) cols.push([]);
      pris = 0;
    };
    for (const s of sections) {
      let { titre, lignes } = s;
      const entete = titre ? 1 : 0;
      if (pris + entete + (couper ? 1 : lignes.length) > rangs) tourner();
      while (lignes.length > 0) {
        const n = couper ? rangs - pris - entete : lignes.length;
        cols[cols.length - 1].push({ ...s, titre, lignes: lignes.slice(0, n) });
        pris += entete + Math.min(n, lignes.length);
        lignes = lignes.slice(n);
        if (lignes.length > 0) tourner();
        titre = titre ? ' ' : titre;
      }
    }
    return cols;
  };
  const total = sections.reduce((n, s) => n + 1 + s.lignes.length, 0);
  // Une section entière par colonne de préférence, coupée si c'est plus court.
  for (let rangs = 2; rangs < total; rangs++) {
    for (const couper of [false, true]) {
      const cols = ranger(rangs, couper);
      const trop = cols.some((c) => c.reduce((n, s) => n + (s.titre ? 1 : 0) + s.lignes.length, 0) > rangs);
      if (!trop && largeurDe(cols) <= large) return cols;
    }
  }
  return colonnes;
}
const TITLE_H = 66;
/**
 * LE BANDEAU DU TITRE EST RESERVE, pas partage.
 *
 * Le titre s'ecrivait par-dessus le dessin : sur un logement haut, le plan
 * montait jusqu'en tete de feuille et le barrait de ses murs. Le dessin
 * s'arrete donc sous le bandeau, et la fenetre de decoupe avec lui : c'est
 * la seule facon d'en etre sur, puisque le zoom vient de l'utilisateur.
 */
const BANDEAU = 44;
/**
 * LA FENETRE DE DECOUPE DU PLAN — annoncee, pas devinee.
 *
 * C'est le rectangle auquel `planPage` rogne son dessin : tout ce qui est
 * ecrit dedans appartient au plan, tout ce qui est ecrit dehors appartient
 * a la feuille (tete, cartouche). Elle etait ecrite en clair a l'endroit du
 * `clip`, et un banc qui voulait mesurer le plan devait la RECOPIER — deux
 * calculs de la meme chose divergent, c'est la lecon du bandeau du meuble :
 * celui qui dessine annonce son encombrement, personne ne le devine plus.
 */
/**
 * LE DISQUE D'UN APPAREIL DE PLAFOND, en points de page.
 *
 * Ni plus petit que lisible — un spot de 9 cm ferait deux points au 1:100 —
 * ni plus gros que le symbole. Le calcul était écrit trois fois dans la
 * feuille du plan ; c'est un chiffre que le dessin ANNONCE, et dont les
 * bancs se servent pour savoir jusqu'où un sigle a le droit d'aller.
 */
export const RAYON_PLAFOND_MIN = 7;
export const RAYON_PLAFOND_MAX = 16;
/**
 * JUSQU'OÙ LE SIGLE D'UN PLAFONNIER S'ÉCARTE DE SON DISQUE.
 *
 * Il tient à son symbole : c'est lui qu'il nomme. Il fait le tour du disque
 * — dessous d'abord, puis dessus, puis de part et d'autre — sans jamais
 * dépasser cet écart, sans quoi il désignerait l'appareil voisin.
 */
export const ECART_SIGLE_PLAFOND = 15;

export const FENETRE_PLAN = {
  x: FRAME.x + 2,
  y: FRAME.y + TITLE_H + 2,
  w: FRAME.w - 4,
  h: FRAME.h - TITLE_H - 4 - BANDEAU,
};

function drawSheetChrome(
  d: Draw,
  info: {
    project: string;
    filename: string;
    sheetTitle: string;
    sheet: string;
    scaleLabel: string | null;
    /** Le denominateur de l echelle : la regle graphique en depend. */
    scaleRatio?: number | null;
    /**
     * L'échelle du dessin en points par mètre : quand elle est là, le
     * cartouche dessine une BARRE D'ÉCHELLE graphique sous le ratio.
     * « ~ 1:75 » ne survit ni à la photocopie ni à « ajuster à la page » ;
     * la barre, elle, se mesure au double-décimètre quel que soit le
     * tirage — c'est pour ça que tous les plans en portent une.
     */
    metersToPoints?: number;
    /** À qui est le dossier : à défaut, on retombe sur le nom du fichier. */
    client?: string;
    address?: string;
    /** Un particulier : son dossier est à un PROPRIÉTAIRE, pas à un client. */
    particulier?: boolean;
    /** L'entreprise de l'artisan : elle prend la place de la marque. */
    entreprise?: EntreprisePdf | null;
    /** Le jour du relevé (ms), quand on le connaît : la date « Relevé » du cartouche. */
    releveLe?: number;
  },
) {
  // Cadre de feuille
  d.rect(FRAME.x, FRAME.y, FRAME.w, FRAME.h, null, INK, 1.2);

  // Cartouche — chaque texte est tronqué à la largeur de sa colonne.
  const ty = FRAME.y;
  d.line(FRAME.x, ty + TITLE_H, FRAME.x + FRAME.w, ty + TITLE_H, 1.2, INK);
  const cols = [FRAME.x + 148, FRAME.x + 318, FRAME.x + 408];
  const colEnd = [cols[1], cols[2], FRAME.x + FRAME.w];
  const width = (i: number) => colEnd[i] - cols[i] - 22;
  for (const cx of cols) {
    d.line(cx, ty, cx, ty + TITLE_H, 0.8, INK);
  }

  /*
    LE BLOC MARQUE, PLUS GRAND.

    Le logo tenait dans trente-huit points au creux d'un cartouche qui en
    fait soixante-six : sur une feuille imprimée, il passait pour une
    vignette de pied de page. C'est pourtant la seule marque du document —
    celle qu'on voit quand le dossier traîne sur un chantier, plié en deux
    sur un établi. Il occupe maintenant cinquante points, et le nom se
    décale d'autant.
  */
  /*
    L'ENTREPRISE DE L'ARTISAN, À LA PLACE DE LA MARQUE — correctif de
    l'audit : le dossier n'avait ni son nom ni ses coordonnées, et c'est
    lui qui le remet à son client. Son nom, puis trois lignes au plus :
    téléphone, e-mail, adresse ou SIRET.
  */
  const ent = info.entreprise?.nom ? info.entreprise : null;
  if (ent) {
    const large = cols[0] - FRAME.x - 24;
    // Revue « Marc » : « Lefèvre Plomberie Ch… » sur chaque feuille. Le nom
    // cède des points avant de céder des lettres, comme le projet.
    const corpsNom = [11, 10, 9, 8].find((t) => fitText(ent.nom, t, large) === ent.nom) ?? 8;
    d.text(fitText(ent.nom, corpsNom, large, true), FRAME.x + 12, ty + 46, corpsNom, INK, { bold: true, align: 'left' });
    const lignes = [
      ent.telephone,
      ent.email,
      ent.adresse,
      ent.siret ? `SIRET ${ent.siret}` : '',
    ].filter((x): x is string => !!x && !!x.trim());
    lignes.slice(0, 3).forEach((l, i) => {
      const corps = [7, 6.5, 6].find((t) => fitText(l, t, large) === l) ?? 6;
      d.text(fitText(l, corps, large), FRAME.x + 12, ty + 32 - i * 10, corps, GREY, { align: 'left' });
    });
  } else {
    drawLogo(d, FRAME.x + 12, ty + 8, 50);
    d.text('EchoPlan', FRAME.x + 70, ty + 28, 14, INK, { bold: true, align: 'left' });
  }

  /*
    LES ÉTIQUETTES DU CARTOUCHE, LISIBLES IMPRIMÉES — revue « senior » :
    « PROJET », « DATE », « FEUILLE » en 6,5 pt gris clair (contraste 2,6:1)
    disparaissaient au tirage. 7,5 pt et le gris des textes (6:1).
  */
  const etiquette = (mot: string, x: number, y: number) => d.text(mot, x, y, 7.5, GREY, { align: 'left' });

  // Bloc projet
  etiquette('PROJET', cols[0] + 12, ty + 50);
  // Le titre se resserre avant de se couper : « Plan du 12/10/2026 — Rez-d… »
  // perdait justement le niveau (revue « Léa »).
  const corpsProjet = [10.5, 9.5, 8.5].find((t) => fitText(info.project, t, width(0)) === info.project) ?? 8.5;
  d.text(fitText(info.project, corpsProjet, width(0)), cols[0] + 12, ty + 37, corpsProjet, INK, {
    bold: true,
    align: 'left',
  });
  /**
   * LA SECONDE LIGNE DIT À QUI EST LE DOSSIER.
   *
   * Elle portait le nom du fichier — que le lecteur a déjà sous les yeux,
   * puisqu'il l'a ouvert. Un plan d'exécution porte le nom du client et
   * l'adresse du chantier : c'est ce qu'on cherche sur une pile de plans,
   * et ce qui distingue deux T3 identiques de la même rue. Sans client
   * renseigné, on garde le fichier plutôt qu'une ligne vide.
   */
  const aQui = [info.client, info.address].filter(Boolean).join(' · ');
  /*
    LE PARTICULIER N'A PAS DE CLIENT — relevé du patron, point 1 de la
    réflexion « grand public » : le dossier parlait métier (« Client »,
    « Chantier ») à quelqu'un qui relève son propre logement.

    L'ÉTIQUETTE DIT CE QUI EST ÉCRIT DESSOUS — revue de l'export : l'adresse
    seule s'imprimait « PROPRIÉTAIRE : 12 rue des Lilas », et, rien de
    rempli, « FICHIER Appartement-exemple.pdf » sur chaque feuille — un nom
    technique, tirets compris, sur le dossier qu'on remet à un acheteur.
    Le nom renseigné : CLIENT ou PROPRIÉTAIRE. L'adresse seule : CHANTIER
    ou ADRESSE. Rien : PROJET ou LOGEMENT, et le nom du projet tel qu'on
    l'a écrit — ni la date (elle a sa case), ni une case vide.
  */
  const libelle = info.client
    ? info.particulier
      ? 'PROPRIÉTAIRE'
      : 'CLIENT'
    : info.address
      ? info.particulier
        ? 'ADRESSE'
        : 'CHANTIER'
      : info.particulier
        ? 'LOGEMENT'
        : 'PROJET';
  // Rien de renseigné : pas de seconde ligne. « PROJET / PROJET » répétait
  // le nom juste au-dessus (revue « structure »).
  if (aQui) etiquette(libelle, cols[0] + 12, ty + 24);
  /*
    SANS COUPER — relevé des revues du dossier : « 12 rue des Lila… » sur
    toutes les feuilles. Quand la ligne ne tient pas, le client et
    l'adresse prennent chacun la leur.
  */
  const surDeux =
    !!aQui && fitText(aQui, 8, width(0)) !== aQui && !!info.client && !!info.address;
  if (surDeux) {
    d.text(fitText(info.client!, 7, width(0)), cols[0] + 12, ty + 14, 7, GREY, { align: 'left' });
    d.text(fitText(info.address!, 7, width(0)), cols[0] + 12, ty + 5.5, 7, GREY, { align: 'left' });
  } else if (aQui) {
    d.text(fitText(aQui, 8, width(0)), cols[0] + 12, ty + 12, 8, GREY, {
      align: 'left',
    });
  }

  /*
    BLOC DATE / ÉCHELLE — revue « structure » : « DATE » donnait le jour de
    l'export, pris pour celui du relevé, et « ÉCHELLE — » sur une feuille
    sans dessin à l'échelle (un tableau, un schéma) se lisait comme un
    oubli. La date dit ce qu'elle est : « ÉDITÉ LE », et le jour du relevé
    au-dessus quand on le connaît et qu'il diffère. Sans dessin à l'échelle :
    « Sans échelle ».
  */
  const leJour = (t: Date) => `${two(t.getDate())}/${two(t.getMonth() + 1)}/${t.getFullYear()}`;
  const two = (v: number) => String(v).padStart(2, '0');
  const edite = leJour(new Date());
  const releve = info.releveLe ? leJour(new Date(info.releveLe)) : null;
  if (releve && releve !== edite) {
    etiquette('DATES', cols[1] + 12, ty + 50);
    d.text(fitText(`Relevé ${releve}`, 7.5, width(1) + 16), cols[1] + 12, ty + 40, 7.5, INK, { align: 'left' });
    d.text(fitText(`Édité ${edite}`, 7.5, width(1) + 16), cols[1] + 12, ty + 31.5, 7.5, GREY, { align: 'left' });
  } else {
    etiquette('ÉDITÉ LE', cols[1] + 12, ty + 50);
    d.text(edite, cols[1] + 12, ty + 38, 9.5, INK, { align: 'left' });
  }
  etiquette('ÉCHELLE', cols[1] + 12, ty + 24);
  d.text(fitText(info.scaleLabel ?? 'Sans échelle', 9.5, width(1) + 16), cols[1] + 12, ty + 12, 9.5, info.scaleLabel ? INK : GREY, {
    align: 'left',
  });
  /*
    LA RÈGLE GRAPHIQUE — la preuve de l'échelle annoncée juste au-dessus.

    Un cartouche qui dit 1:50 se croit sur parole ; une règle se VÉRIFIE, et
    elle survit à la photocopie qui a réduit la feuille — ce qui arrive à
    tous les plans de chantier.

    Ses graduations viennent de `graduationsRegle`, la même règle que celle
    qui sert à choisir l'échelle : deux calculs séparés auraient fini par
    dire deux choses différentes du même dessin.
  */
  if (info.metersToPoints && info.scaleRatio) {
    const r = graduationsRegle(info.scaleRatio, width(1) - 16);
    const bx = cols[1] + 12;
    const by = ty + 3.5;
    const wl = r.longueurPt;
    // Deux moitiés, l'une pleine l'autre vide : le peigne se lit d'un coup
    // d'œil, même mal imprimé.
    d.rect(bx, by, wl / 2, 3, INK, INK, 0.4);
    d.rect(bx + wl / 2, by, wl / 2, 3, '#FFFFFF', INK, 0.4);
    d.text(
      // « 1,5 m », à la française (revue « Claire » : « 1.5 m »).
      r.total < 1 ? `${Math.round(r.total * 100)} cm` : `${String(r.total).replace('.', ',')} m`,
      bx + wl + 3,
      by,
      5,
      GREY,
      { align: 'left' },
    );
  }

  // Bloc feuille
  etiquette('DOCUMENT', cols[2] + 12, ty + 50);
  /*
    LE TITRE TIENT, ET RESTE AÉRÉ — revues « typographie » et « structure » :
    « Estimatif des fournitu… » alors qu'il tenait (la largeur était
    estimée), et quatre lignes tassées à 8 pt d'interligne quand il passait
    sur deux. Mesuré, il cède d'abord des points (8,5 → 7,5), puis passe
    sur deux lignes ; et s'il déborde encore, il perd sa précision de queue
    (« , mur nord ») plutôt que des lettres au milieu d'un mot.
  */
  // Huit points d'air avant le bord du cadre : collé au trait, le titre semblait en sortir.
  const titreLarge = width(2) + 2;
  const corpsSeul = [8.5, 8, 7.5].find((t) => largeurDuTexte(info.sheetTitle, t) <= titreLarge);
  if (corpsSeul) {
    d.text(info.sheetTitle, cols[2] + 12, ty + 38, corpsSeul, INK, { align: 'left' });
  } else {
    const sansQueue = info.sheetTitle.replace(/,[^,—·]*$/, '');
    const candidats = [info.sheetTitle, sansQueue];
    /*
      À SEPT POINTS, ENTRE LES DEUX ÉTIQUETTES — revue des exports : à 7,5, la
      seconde ligne touchait « FEUILLE » sur chaque feuille d'une maison à
      étage. Et on passe à la ligne là où le titre respire : « Chambre / 5 »
      séparait la pièce de son numéro.
    */
    const T = 7;
    const auSens = (t: string): string[] | null => {
      for (const m of [...t.matchAll(/ [—/·] /g)].reverse()) {
        const deux = [t.slice(0, m.index! + 2), t.slice(m.index! + 3)];
        if (deux.every((l) => largeurDuTexte(l, T) <= titreLarge)) return deux;
      }
      return null;
    };
    const lignes =
      candidats.map((t) => auSens(t) ?? wrapText(t, T, titreLarge)).find((l) => l.length <= 2) ??
      wrapText(sansQueue, T, titreLarge);
    d.text(fitText(lignes[0], T, titreLarge), cols[2] + 12, ty + 42, T, INK, { align: 'left' });
    if (lignes.length > 1) {
      d.text(fitText(lignes.slice(1).join(' '), T, titreLarge), cols[2] + 12, ty + 34, T, INK, { align: 'left' });
    }
  }
  etiquette('FEUILLE', cols[2] + 12, ty + 24);
  d.text(info.sheet, cols[2] + 12, ty + 12, 10, INK, { bold: true, align: 'left' });
}

// ----------------------------------------------------------- géométrie 3D

/** Palette 3D de la feuille imprimée (encres du plan, pas du thème écran). */
const PDF_SCENE: ScenePalette = {
  floor: '#EFF1F5',
  floorStroke: '#C9D1DC',
  wall: '#FFFFFF',
  wallStroke: '#77828F',
  wallTop: '#F2F5F9',
  wallTopStroke: '#77828F',
  opening: '#B9C2CE',
  door: '#E8A13B',
  window: '#3EB8E5',
  passage: '#2F6BFF',
  object: '#D8E1F2',
  objectTop: '#E9EEF9',
  objectStroke: '#9FACBF',
};

/**
 * RANGE UNE COLONNE D'ÉTIQUETTES EN MARGE — chacune au plus près de la
 * hauteur de sa pièce, jamais à moins de `pas` de sa voisine, toutes entre
 * `bas` et `haut`, et dans l'ordre de leurs pièces à l'écran : les traits
 * qui les relient ne se croisent pas. Rend les hauteurs dans l'ordre reçu.
 */
export function rangerEnColonne(voulues: number[], bas: number, haut: number, pas: number): number[] {
  const n = voulues.length;
  if (n === 0) return [];
  // Trop d'étiquettes pour la hauteur : elles se serrent plutôt que de sortir.
  const ecart = n > 1 ? Math.min(pas, (haut - bas) / (n - 1)) : pas;
  const ordre = voulues.map((_, i) => i).sort((a, b) => voulues[b] - voulues[a]);
  const ys = ordre.map((i) => Math.min(Math.max(voulues[i], bas), haut));
  // De haut en bas : chacune sous sa voisine du dessus.
  for (let k = 1; k < n; k++) ys[k] = Math.min(ys[k], ys[k - 1] - ecart);
  // Puis de bas en haut : ce qui est sorti par le bas remonte la colonne.
  if (ys[n - 1] < bas) {
    ys[n - 1] = bas;
    for (let k = n - 2; k >= 0; k--) ys[k] = Math.max(ys[k], ys[k + 1] + ecart);
  }
  const out = new Array<number>(n);
  ordre.forEach((i, k) => {
    out[i] = ys[k];
  });
  return out;
}

function draw3DView(
  d: Draw,
  walls: WallSeg[],
  openings: WallSeg[],
  objects: ObjectData[],
  box: { x: number; y: number; w: number; h: number },
  view: View3DParams,
  opts: {
    colorOpenings?: boolean;
    showDims?: boolean;
    showSurfaces?: boolean;
    showTextures?: boolean;
    floors?: Record<string, FloorData | null | undefined>;
    roomNames?: Record<string, string>;
    rooms?: RoomShape[];
    fixtures?: Fixture[];
    lampes?: LampesDuDossier;
  } = {},
) {
  const thetaDeg = view.theta;
  const tiltDeg = view.tilt;
  const showDims = opts.showDims ?? true;
  // Exactement la même scène que la vue 3D de l'app.
  const scene = buildScene(walls, openings, objects, {
    palette: PDF_SCENE,
    colorOpenings: opts.colorOpenings,
    showSurfaces: opts.showSurfaces,
    showTextures: opts.showTextures,
    floors: opts.floors,
    rooms: opts.rooms,
    ...(opts.lampes ? { fixtures: opts.lampes.appliques, ceiling: opts.lampes.plafond } : { fixtures: opts.fixtures }),
    // Le dossier montre les mêmes sols que l'app : parquet et carrelage,
    // d'après le nom des pièces.
    matieres: matieresDesSols(opts.rooms ?? []),
    /*
      LE DÉCOR CHOISI — correctif de l'audit : on peignait le séjour dans
      « Décorer », et les perspectives du dossier le montraient blanc. Les
      pièces portent leur peinture, leur sol et leurs murs d'accent ; la
      scène les lit comme celle de l'app.
    */
    peintures: peinturesDesPieces(opts.rooms ?? []),
    sols: solsDesPieces(opts.rooms ?? []),
    accents: accentsDesPieces(opts.rooms ?? []),
  });
  const faces = scene.faces;
  if (faces.length === 0) return;
  // Même cadrage que la vue 3D de l'app : boîte englobante, pas moyenne.
  const { center: ctr, radius3d: r3 } = sceneFraming(faces);
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const ct = Math.cos(rad(thetaDeg));
  const st = Math.sin(rad(thetaDeg));
  const cp = Math.cos(rad(tiltDeg));
  const sp = Math.sin(rad(tiltDeg));
  /**
   * LE ZOOM DE L'ÉCRAN, MAIS BORNÉ — et surtout, la case est un cadre.
   *
   * À l'écran, la vue 3D vit dans un cadre qui la ROGNE : on zoome, le
   * modèle grandit, et ce qui dépasse disparaît derrière le bord. Le PDF
   * reprenait le même zoom sans le même rognage : un modèle agrandi
   * trois fois s'étalait sur toute la feuille, traversait la case voisine
   * et recouvrait le cartouche. C'est ce qu'on voyait — des murs coupés
   * par le bord du papier et deux vues emmêlées.
   *
   * Deux garde-fous, tous deux nécessaires : le zoom est ramené dans des
   * limites raisonnables, et le dessin est BORNÉ à sa case. La seconde
   * suffirait à sauver la feuille ; la première évite qu'on n'imprime,
   * en toute rigueur, un bout de mur pris de trop près.
   */
  const zoom = Math.min(2.2, Math.max(0.5, view.zoom || 1));
  /*
    LES NOMS DES PIÈCES SORTENT DU DESSIN — relevé du patron : « les notes
    avec les noms des pièces font cheap ; les sortir du plan pour ne pas
    gêner la vue, et faire un trait vers la pièce concernée ». Un cartouche
    blanc posé sur le modèle cachait justement les murs et les meubles
    qu'on voulait montrer. Les étiquettes se rangent en marge — à gauche les
    pièces de gauche, à droite celles de droite —, et la marge se réserve
    AVANT le cadrage : le modèle se loge entre les deux colonnes.
  */
  const mursDe = (id: string) => {
    const ids = new Set((opts.rooms ?? []).find((r) => r.id === id)?.wallIds ?? []);
    const siens = walls.filter((w) => ids.has(w.id));
    return siens.length > 0 ? siens : walls;
  };
  const etiquettes = (opts.showSurfaces ? scene.rooms : [])
    .filter((room) => !!room.surface)
    .map((room) => {
      const x = room.labelAt.x - ctr.x;
      const z = room.labelAt.z - ctr.z;
      return {
        id: room.roomId,
        monde: { x: room.labelAt.x, y: 0, z: room.labelAt.z },
        nom: opts.roomNames?.[room.roomId] ?? '',
        aire: `${room.surface!.exact ? '' : '≈ '}${frM2(room.surface!.area)} m²`,
        m2: room.surface!.area,
        gauche: x * ct - z * st < 0,
      };
    });
  const largeurDe = (e: { nom: string; aire: string }) =>
    Math.max(largeurDuTexte(e.nom, 9, true), largeurDuTexte(e.aire, 7.5));
  const marge = (cote: boolean) => {
    const siennes = etiquettes.filter((e) => e.gauche === cote);
    if (siennes.length === 0) return 0;
    return Math.min(Math.max(...siennes.map(largeurDe)) + 26, box.w * 0.24);
  };
  const margeG = marge(true);
  const margeD = marge(false);
  /*
    LA BOÎTE QUE DESSINE VRAIMENT LA PROJECTION (sans zoom réglé) : elle sert
    au cadrage plus bas, et d'abord à choisir où ranger les noms des pièces.
  */
  let boite: { minX: number; maxX: number; minY: number; maxY: number; bw: number; bh: number } | null = null;
  if (Math.abs(zoom - 1) < 1e-3) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const f of faces) {
      for (const p of f.pts) {
        const x = p.x - ctr.x;
        const y = p.y - ctr.y;
        const z = p.z - ctr.z;
        const rx = x * ct - z * st;
        const ry = -((x * st + z * ct) * cp - y * sp);
        minX = Math.min(minX, rx);
        maxX = Math.max(maxX, rx);
        minY = Math.min(minY, ry);
        maxY = Math.max(maxY, ry);
      }
    }
    const marge3D = showDims ? 2 * (ECART_DE_COTE + 0.35) : 0;
    const bw = maxX - minX + marge3D;
    const bh = maxY - minY + marge3D;
    if (isFinite(bw) && isFinite(bh) && bw > 1e-6 && bh > 1e-6) boite = { minX, maxX, minY, maxY, bw, bh };
  }
  /*
    LES NOMS AU-DESSUS ET AU-DESSOUS QUAND LA FEUILLE EST HAUTE — peaufinage
    EXPORTS : sur la feuille en portrait, une maquette large et plate se
    logeait entre deux colonnes de noms et n'occupait plus que la moitié de
    la largeur, au milieu d'un grand blanc. Quand une bande de noms en haut
    et une en bas lui laissent plus de place que deux colonnes, les noms
    passent en bandes ; sinon, ils restent en marge comme avant.
  */
  const BANDE = 38;
  const pasBande = etiquettes.length ? Math.max(...etiquettes.map(largeurDe)) + 14 : 0;
  const parBande = pasBande > 0 ? Math.floor((box.w - 12) / pasBande) : 0;
  const enBandes =
    !!boite &&
    etiquettes.length > 0 &&
    etiquettes.length <= 2 * parBande &&
    box.h - 2 * BANDE > 60 &&
    Math.min(box.w / boite.bw, (box.h - 2 * BANDE) / boite.bh) >
      Math.min((box.w - margeG - margeD) / boite.bw, box.h / boite.bh) * 1.08;
  const cadre = enBandes
    ? { x: box.x, y: box.y + BANDE, w: box.w, h: box.h - 2 * BANDE }
    : { x: box.x + margeG, y: box.y, w: box.w - margeG - margeD, h: box.h };
  // Les cotes courent hors du volume : le cadrage leur garde leur place.
  const scaleSphere = ((Math.min(cadre.w, cadre.h) * 0.46) / (r3 + (showDims ? ECART_DE_COTE + 0.35 : 0))) * zoom;
  /*
    LA MAQUETTE REMPLIT SA CASE — revue « dessins » : cadrée sur la sphère
    englobante, elle n'occupait que 35 % de la largeur de la feuille et 28 %
    de sa hauteur. Sans zoom réglé à l'écran, on cadre sur la boîte que
    dessine VRAIMENT la projection (à 90 %, cotes comprises) ; un zoom réglé
    dans l'aperçu garde le cadrage de l'app, qu'il a choisi.
  */
  let scale = scaleSphere;
  let milieuX = 0;
  let milieuY = 0;
  if (boite) {
    scale = Math.max(scaleSphere, Math.min(cadre.w / boite.bw, cadre.h / boite.bh) * 0.9);
    milieuX = (boite.minX + boite.maxX) / 2;
    milieuY = (boite.minY + boite.maxY) / 2;
  }
  const cx = cadre.x + cadre.w / 2 - milieuX * scale + view.fx * (box.w / 2);
  const cy = cadre.y + cadre.h / 2 - milieuY * scale - view.fy * (box.h / 2);

  const project = (p: P3) => {
    const x = p.x - ctr.x;
    const y = p.y - ctr.y;
    const z = p.z - ctr.z;
    const rx = x * ct - z * st;
    const rz = x * st + z * ct;
    return {
      x: cx + rx * scale,
      y: cy - (rz * cp - y * sp) * scale, // PDF : y vers le haut
      depth: rz * sp + y * cp,
    };
  };

  // Le cadre de la case : rien n'en sort, quel que soit le zoom.
  d.save();
  d.clip(box.x, box.y, box.w, box.h);

  // Même masquage des faces arrière que dans la vue de l'app : le PDF doit
  // montrer exactement le même volume.
  const cam = { ct, st, cp, sp };
  // Même ordre de calques que dans l'app : pièce par pièce, mur du fond,
  // contenu, mur de devant.
  const rangs = roomRanks(scene.rooms, cam);
  /*
    ET LA MEME REGLE STRICTE QUE DANS L'APP : un pan qui nous fait face
    masque tout ce qui est de l'autre cote de son plan. Le dossier imprime
    se regarde de plus pres qu'un ecran, et un meuble qui traverse un mur y
    reste sur le papier.
  */
  const masquesScene = masquesDeScene(faces);
  const masqueDe = (panId?: number) => {
    if (panId === undefined) return undefined;
    const m = masquesScene.get(panId);
    if (!m) return undefined;
    const vers = m.n.x * st * sp + m.n.y * cp + m.n.z * ct * sp;
    return vers > 0 ? m.cache : undefined;
  };
  const polys = faces
    .filter((f) => !isHiddenFace(f, cam))
    .map((f) => {
      const pts = f.pts.map(project);
      // Une arête se trie avec le pan qu'elle borde (`depthAt`), et une
      // façade large avec les tuiles qu'elle recouvre : la règle est écrite
      // une fois, dans `scene3d`.
      const depth = faceDepth(f, project, cam, rangs);
      const fill = shadeFill(f, ct, st);
      // Pan sans contour propre : bordé de sa propre couleur, sinon la couture
      // entre deux bandes voisines se voit à l'impression.
      return {
        pts,
        depth,
        fill,
        stroke: f.stroke ?? fill,
        dashed: !!f.dashed,
        // L'écorché de la vue app : un mur qui fait face à l'objectif
        // s'efface, sans quoi le canapé du séjour est invisible sur le
        // papier alors qu'il se voit à l'écran.
        alpha:
          f.cutaway && f.normal ? cutawayOpacity(f.normal, cam) : 1,
        // De quoi départager les faces d'un même meuble à l'écran : le PDF
        // peint dans le même ordre que l'application, sans quoi le dossier
        // d'un canapé s'imprimerait par-dessus son assise.
        proj: pts.map((q) => ({ sx: q.x, sy: q.y, depth: q.depth })),
        owner: f.ownerId,
        room: f.roomId,
        pan: f.panId,
        bord: f.bordDe,
        cache: masqueDe(f.panId),
      };
    });
  ajusterBlocs(polys);
  type Item =
    | {
        kind: 'poly';
        depth: number;
        pts: Pt[];
        fill: string | null;
        stroke: string | null;
        dashed?: boolean;
        alpha?: number;
      }
    | { kind: 'dot'; depth: number; x: number; y: number; color: string };
  const items: Item[] = polys.map((p) => ({ kind: 'poly' as const, ...p }));

  // Les noms et les surfaces des pièces se posent en marge : voir plus bas.

  items.sort((p, q) => p.depth - q.depth);
  /*
    LE TRAIT FINIT DANS SA PIÈCE — superviseur design, 02/01/2027 : le sol de la
    chambre, caché par une cloison, laissait son point sur un mur d'à côté. Le
    sol (ou un meuble à elle) se vise quand il se voit ; sinon le haut de la pièce, qui s'ouvre
    toujours au regard.
  */
  const peints = [...polys].sort((p, q) => q.depth - p.depth).filter((p) => p.pts.length > 2 && p.alpha > 0.5);
  for (const e of etiquettes) {
    const dessus = peints.find((p) => pointInPolygon({ x: project(e.monde).x, z: project(e.monde).y }, p.pts.map((q) => ({ x: q.x, z: q.y }))));
    if (!dessus || (dessus.pan !== undefined && !(dessus.owner && dessus.room === e.id))) {
      // La scène pose le sol à zéro, où qu'il soit dans le relevé.
      e.monde.y = Math.max(...mursDe(e.id).map((w) => w.yCenter + w.height / 2)) - solDesMurs(walls);
    }
  }
  for (const item of items) {
    if (item.kind === 'poly') {
      if (item.pts.length === 2 && item.stroke) {
        // Arête isolée : `poly` refuse deux points, il faut un trait.
        d.line(
          item.pts[0].x,
          item.pts[0].y,
          item.pts[1].x,
          item.pts[1].y,
          item.dashed ? 1.3 : 0.7,
          item.stroke,
        );
      } else {
        d.poly(
          item.pts,
          item.fill,
          item.stroke,
          item.dashed ? 1.3 : 0.7,
          item.dashed,
          item.alpha ?? 1,
        );
      }
    } else {
      d.circle(item.x, item.y, 0.55, item.color);
    }
  }

  /*
    LES COTES, À LA FAÇON D'UN ARCHITECTE — relevé du patron : « plus
    professionnelles, sans gros bloc blanc arrière ». Un pavé blanc
    « 3,00 m » se posait au faîte de chaque mur, cloisons comprises, et
    cachait ce qu'il cotait. Seule l'enveloppe se cote, HORS du volume (voir
    `geometry/cotes3d`) : la ligne de cote parallèle à la façade, deux
    rappels fins, une petite oblique à chaque bout, et le chiffre posé sur
    la ligne, côté extérieur, sans fond.
  */
  if (showDims) {
    const COTE = '#3C4654';
    const centre = project(ctr);
    // La hauteur se cote du côté qui porte le moins de noms de pièces.
    const aGauche = etiquettes.filter((e) => e.gauche).length;
    const cotes = cotesExterieures(
      walls,
      roomParts(walls, opts.rooms),
      { x: st, z: ct },
      undefined,
      aGauche <= etiquettes.length - aGauche ? 'gauche' : 'droite',
    );
    for (const c of cotes) {
      const pa = project(c.a);
      const pb = project(c.b);
      const lx = pb.x - pa.x;
      const ly = pb.y - pa.y;
      const l = Math.hypot(lx, ly);
      // Trop courte à l'écran, la cote ne porterait pas son chiffre.
      if (l < 16) continue;
      for (const [r0, r1] of c.rappels) {
        const q0 = project(r0);
        const q1 = project(r1);
        d.line(q0.x, q0.y, q1.x, q1.y, 0.3, COTE);
      }
      d.line(pa.x, pa.y, pb.x, pb.y, 0.45, COTE);
      // L'oblique d'architecte, à 45° de la ligne, à chaque bout.
      const ux = lx / l;
      const uy = ly / l;
      const ox = (ux - uy) * Math.SQRT1_2 * 3;
      const oy = (ux + uy) * Math.SQRT1_2 * 3;
      for (const q of [pa, pb]) d.line(q.x - ox, q.y - oy, q.x + ox, q.y + oy, 0.6, COTE);
      // Le chiffre suit la ligne, lisible de gauche à droite, côté extérieur.
      let angle = (Math.atan2(ly, lx) * 180) / Math.PI;
      if (angle > 90) angle -= 180;
      if (angle <= -90) angle += 180;
      const rad = (angle * Math.PI) / 180;
      const haut = { x: -Math.sin(rad), y: Math.cos(rad) };
      const mx = (pa.x + pb.x) / 2;
      const my = (pa.y + pb.y) / 2;
      const versDehors = (mx - centre.x) * haut.x + (my - centre.y) * haut.y >= 0;
      const taille = 7.5;
      const decale = versDehors ? 2.2 : -(taille + 1.2);
      d.text(c.texte, mx + haut.x * decale, my + haut.y * decale, taille, '#2A3340', { angle });
    }
  }

  /*
    LES ÉTIQUETTES EN MARGE, ET LEUR TRAIT. Le nom en gras, la surface en
    dessous ; un trait fin mène à la pièce, qu'un point marque. Chaque
    colonne suit l'ordre des pièces à l'écran : les traits ne se croisent
    pas.
  */
  if (enBandes) {
    /*
      EN BANDES : les pièces du haut du dessin en haut, celles du bas en bas,
      chacune au plus près de sa pièce sur la largeur, dans l'ordre de leurs
      pièces à l'écran (les traits ne se croisent pas). Une bande trop pleine
      cède ses noms les plus proches du milieu à l'autre.
    */
    const posees = etiquettes.map((e) => ({ ...e, ancre: project(e.monde) }));
    const milieu = cadre.y + cadre.h / 2;
    const ordreVertical = [...posees].sort((a, b) => b.ancre.y - a.ancre.y);
    let enHaut = ordreVertical.filter((e) => e.ancre.y >= milieu);
    let enBas = ordreVertical.filter((e) => e.ancre.y < milieu);
    while (enHaut.length > parBande) enBas = [enHaut.pop()!, ...enBas];
    while (enBas.length > parBande) enHaut = [...enHaut, enBas.shift()!];
    for (const [bande, haut] of [
      [enHaut, true],
      [enBas, false],
    ] as const) {
      if (bande.length === 0) continue;
      const xs = rangerEnColonne(
        bande.map((e) => e.ancre.x),
        box.x + 6 + pasBande / 2,
        box.x + box.w - 6 - pasBande / 2,
        pasBande,
      );
      /*
        Les noms se posent près du dessin, pas contre le bord de la case :
        juste au-dessus du haut de la maquette (cotes comprises), ou juste
        en dessous de son bas.
      */
      const debord = showDims ? (ECART_DE_COTE + 0.35) * scale : 0;
      const hautDessin = boite ? cy + boite.maxY * scale + debord : box.y + box.h;
      const basDessin = boite ? cy + boite.minY * scale - debord : box.y;
      const yNom = haut
        ? Math.min(box.y + box.h - 14, hautDessin + 26)
        : Math.max(box.y + 20, basDessin - 16);
      bande.forEach((e, i) => {
        const x = xs[i];
        // Le trait part sous la surface (en haut), au-dessus du nom (en bas).
        const attache = haut ? yNom - 15 : yNom + 11;
        d.line(x, attache, e.ancre.x, e.ancre.y, 0.5, GREY);
        d.circle(e.ancre.x, e.ancre.y, 2.4, '#FFFFFF');
        d.circle(e.ancre.x, e.ancre.y, 1.5, INK);
      });
      bande.forEach((e, i) => {
        const x = xs[i];
        if (e.nom) d.text(e.nom, x, yNom, 9, INK, { bold: true, align: 'center' });
        d.text(e.aire, x, e.nom ? yNom - 10 : yNom, e.nom ? 7.5 : 9, e.nom ? GREY : INK, {
          align: 'center',
          bold: !e.nom,
        });
      });
    }
  }
  for (const gauche of enBandes ? [] : [true, false]) {
    /*
      TROP DE PIÈCES POUR DEUX LIGNES CHACUNE — revue des exports : à trente
      pièces, chaque surface s'écrivait sur le nom d'en dessous. Sous vingt et
      un points d'écart, le nom et sa surface tiennent sur une ligne, plus
      petite ; et quand même elle ne tient plus, les plus grandes pièces
      gardent leur étiquette — le métré les donne toutes.
    */
    const PAS_MINI = 8;
    const hauteurUtile = box.h - 30;
    const toutes = etiquettes.filter((e) => e.gauche === gauche);
    const tiennent = new Set(
      [...toutes].sort((a, b) => b.m2 - a.m2).slice(0, Math.max(1, Math.floor(hauteurUtile / PAS_MINI) + 1)),
    );
    const siennes = toutes.filter((e) => tiennent.has(e)).map((e) => ({ ...e, ancre: project(e.monde) }));
    if (siennes.length === 0) continue;
    const pasReel = siennes.length > 1 ? hauteurUtile / (siennes.length - 1) : Infinity;
    const uneLigne = pasReel < 21;
    /*
      LE BORD SUIT LE DESSIN RÉEL — revue « typographie » : calé sur le
      cadrage, il laissait les étiquettes de la page de garde (zoomée) sur
      les arêtes et les sols. Il recule jusqu'à l'emprise vraie du modèle,
      sans sortir de la case.
    */
    const dessines = polys.flatMap((p) => p.pts).filter((q) => q.y >= box.y && q.y <= box.y + box.h);
    const bordDessin = gauche
      ? Math.min(cadre.x, ...dessines.map((q) => q.x)) - 10
      : Math.max(cadre.x + cadre.w, ...dessines.map((q) => q.x)) + 10;
    /*
      UN NOM LONG NE POUSSE PAS SA COLONNE SUR LA VUE — tour 5 : « Chambre
      d'amis de Maëlle et Zoé côté for » recouvrait la maquette et son propre
      point de repère, et entraînait « Bibliothèque » avec lui. Plus large que
      la marge, il passe sur deux lignes si la hauteur le permet ; sinon il
      s'abrège.
    */
    // La place jusqu'à la maquette elle-même, son coude de trait compris.
    const xs = dessines.map((q) => q.x);
    const place = Math.max(60, (gauche ? Math.min(cadre.x + cadre.w, ...xs) - box.x : box.x + box.w - Math.max(cadre.x, ...xs)) - 20);
    // Les noms entiers d'abord, quitte à perdre un point : « Ch. 18 » et
    // « Chambre 7 » dans la même colonne se lisaient comme deux sortes de pièces.
    const crans = [8, 7.5, 7, 6.5, 6].filter((t) => t <= Math.max(6, pasReel - 2));
    const corps = !uneLigne
      ? 9
      : crans.find((t) =>
          siennes.every((e) => largeurDuTexte(e.nom, t, true) + 5 + largeurDuTexte(e.aire, t - 0.5) <= place),
        ) ?? crans[0];
    const corpsAire = uneLigne ? corps - 0.5 : 7.5;
    const deuxLignes = (siennes.length - 1) * 36 <= box.h - 40;
    const enLignes = (nom: string, aire: string): string[] => {
      if (uneLigne) {
        const reste = place - largeurDuTexte(aire, corpsAire) - 5;
        return [largeurDuTexte(nom, corps, true) <= reste ? nom : fitText(nomAbrege(nom), corps, reste, true)];
      }
      if (largeurDuTexte(nom, 9, true) <= place) return [nom];
      const court = nomAbrege(nom);
      if (!deuxLignes) return [fitText(court, 9, place, true)];
      const entier = [nom, court].map((t) => wrapText(t, 9, place - 1, true)).find((ls) => ls.length <= 2);
      const lignes = entier ?? wrapText(court, 9, place - 1, true);
      return [lignes[0], ...(lignes.length > 1 ? [lignes.slice(1).join(' ')] : [])].map((l) => fitText(l, 9, place, true));
    };
    const colonne = siennes.map((e) => ({ ...e, lignes: e.nom ? enLignes(e.nom, e.aire) : [] }));
    const double = colonne.some((e) => e.lignes.length > 1);
    const ys = rangerEnColonne(
      colonne.map((e) => e.ancre.y),
      box.y + 16,
      box.y + box.h - (double ? 24 : 14),
      double ? 36 : 26,
    );
    const largeurLignes = (e: (typeof colonne)[0]) =>
      uneLigne && e.nom
        ? largeurDuTexte(e.lignes[0], corps, true) + 5 + largeurDuTexte(e.aire, corpsAire)
        : Math.max(...e.lignes.map((l) => largeurDuTexte(l, 9, true)), largeurDuTexte(e.aire, 7.5));
    const largeurMax = Math.max(...colonne.map(largeurLignes));
    const bord = gauche
      ? Math.max(box.x + 6 + largeurMax, bordDessin)
      : Math.min(box.x + box.w - 6 - largeurMax, bordDessin);
    const align = gauche ? 'right' : 'left';
    // Les traits d'abord, les fonds blancs et les mots ensuite : un trait
    // qui passe derrière une étiquette s'y interrompt.
    colonne.forEach((e, i) => {
      const y = ys[i];
      const attache = gauche ? bord + 6 : bord - 6;
      d.line(attache, y + 3, gauche ? attache + 6 : attache - 6, y + 3, 0.5, GREY);
      d.line(gauche ? attache + 6 : attache - 6, y + 3, e.ancre.x, e.ancre.y, 0.5, GREY);
      d.circle(e.ancre.x, e.ancre.y, 2.4, '#FFFFFF');
      d.circle(e.ancre.x, e.ancre.y, 1.5, INK);
    });
    // Un fond blanc seulement quand la colonne a dû rentrer SUR le dessin
    // (la case de la page de garde, zoomée) : en marge, aucun pavé blanc —
    // « sans gros bloc blanc », relevé du patron sur la perspective.
    const surLeDessin = gauche ? bord > bordDessin + 0.5 : bord < bordDessin - 0.5;
    colonne.forEach((e, i) => {
      const y = ys[i];
      const lw = largeurLignes(e) + 4;
      if (uneLigne && e.nom) {
        if (surLeDessin) d.rect(gauche ? bord - lw + 2 : bord - 2, y - 1.5, lw, corps + 1, '#FFFFFF', null);
        const lNom = largeurDuTexte(e.lignes[0], corps, true) + 5;
        const lAire = largeurDuTexte(e.aire, corpsAire) + 5;
        d.text(e.lignes[0], gauche ? bord - lAire : bord, y, corps, INK, { bold: true, align });
        d.text(e.aire, gauche ? bord : bord + lNom, y, corpsAire, GREY, { align });
        return;
      }
      const haut = e.nom ? 11 + 10 * e.lignes.length : 12;
      if (surLeDessin) d.rect(gauche ? bord - lw + 2 : bord - 2, (e.nom ? y - 13 : y - 3), lw, haut, '#FFFFFF', null);
      e.lignes.forEach((l, k) => d.text(l, bord, y + 10 * (e.lignes.length - 1 - k), 9, INK, { bold: true, align }));
      d.text(e.aire, bord, e.nom ? y - 10 : y, e.nom ? 7.5 : 9, e.nom ? GREY : INK, { align, bold: !e.nom });
    });
  }
  d.restore();

  // Le liseré de la case : il dit où s'arrête la vue, et rend lisible un
  // modèle qui touche le bord.
  d.rect(box.x, box.y, box.w, box.h, null, '#E3E7EE', 0.8);
}

// -------------------------------------------------------------- pages

/** Une section de conducteur comme on l'écrit : « 1,5 », « 2,5 », « 6 » — partout pareil. */
const frSection = (v: number) => String(v).replace('.', ',');

/*
  LE NOM ABRÉGÉ VIT AVEC LA GÉOMÉTRIE DU PLAN — l'écran s'en sert aussi
  (revue des six testeurs : l'écran coupait « Salle d'… » quand le dossier
  écrivait « SdE »). Une seule règle, réexportée ici pour qui l'importait.
*/
export { nomAbrege };
/**
 * DEUX DÉCIMALES AU MÉTRÉ — revue « Sébastien » : 22,9 au PDF, 22,95 à
 * l'écran de la fiche et au tableur.
 *
 * ET PARTOUT DANS LE DOSSIER — revue « Nadia », métreuse : le plan écrivait
 * 0,1 m², le métré 0,01, la page de garde 0,1 ; trois chiffres pour une
 * même pièce, et des totaux qui ne tombaient pas juste. Toute surface
 * s'écrit maintenant à deux décimales (`frM2`), et un total est la somme
 * des valeurs ÉCRITES (`sommeEcrite`) : on le refait à la calculette.
 */
const fr2 = (v: number) => v.toFixed(2).replace('.', ',');
const sommeEcrite = (valeurs: number[]) => arrondiM2(valeurs.reduce((t, v) => t + arrondiM2(v), 0));
const frLen = (v: number) => v.toFixed(2).replace('.', ',');
/** La même longueur en centimètres, au même arrondi : « 2,46 m » en haut du mur, « 247 » en bas. */
const enCm = (v: number) => Math.round(Number(v.toFixed(2)) * 100);

/** Ce qui est commun à toutes les feuilles d'un même export. */
interface SheetContext {
  name: string;
  /**
   * LES MURS QUI ONT LEUR FEUILLE D'ÉLÉVATION dans ce dossier — revues
   * « Thomas » et « Inès » : des numéros de 1 à 16 imprimés dans les murs
   * d'un dossier sans élévations, qui ne renvoyaient à rien, et un mur 11
   * sans feuille. Seuls ceux-là se numérotent ; absent, tous.
   */
  mursNumerotes?: string[];
  /** Déjà comptés : la feuille d'un mur entier lit le plan où il ne fait qu'un trait, et garde les numéros de l'autre. */
  numerosDesMurs?: Map<string, number>;
  /** Sur un logement à plusieurs niveaux, celui de cette feuille (revue « Thomas »). */
  niveau?: string;
  filename: string;
  /** Client et chantier, pour le cartouche. */
  client?: string;
  address?: string;
  /** Un particulier : le cartouche dit « Propriétaire ». */
  particulier?: boolean;
  /** Le dossier de l'électricien : la page de garde dit « chantier ». */
  modeElec?: boolean;
  /** L'entreprise de l'artisan, pour le cartouche. */
  entreprise?: EntreprisePdf | null;
  /** Le jour du relevé (ms), quand on le connaît (voir `ScanForPdf.releveLe`). */
  releveLe?: number;
  /** Les perspectives portent-elles les repères d'appareillage ? */
  reperes3D?: boolean;
  /**
   * LE PLAN PORTE LES REPÈRES DES MENUISERIES (P1, F1, B1…) — quand le
   * carnet des menuiseries est dans le dossier, et seulement alors : un
   * repère qui ne renvoie à aucun tableau ne dit rien.
   */
  reperesMenuiseries?: boolean;
  /**
   * LES REPÈRES DU CARNET, quand la feuille ne montre qu'une partie des
   * baies (la feuille « Projet ») : le repère reste celui du carnet, calculé
   * sur toutes, et ne se renumérote pas sur celles qui restent.
   */
  reperesDuCarnet?: ReadonlyMap<string, string>;
  walls: WallSeg[];
  openings: WallSeg[];
  objects: ObjectData[];
  /** Relevé du sol par pièce. */
  floors: Record<string, FloorData | null | undefined>;
  /** Nom donné à chaque pièce (vide = pièce non nommée). */
  roomNames: Record<string, string>;
  /** Pièces du scan, avec les murs qui bordent chacune. */
  rooms?: RoomShape[];
  /** Voir `ScanForPdf`. */
  lampes?: LampesDuDossier;
  /** Appareillage électrique posé sur les murs. */
  fixtures?: Fixture[];
  /**
   * Le circuit de chaque appareil (C1, C2…), pour la COULEUR de sa gaine
   * seulement — le plan coté n'écrit plus de repère (relevé du patron).
   */
  circuitsDesAppareils?: Map<string, string>;
  colorOpenings: boolean;
  showSurfaces: boolean;
  showTextures: boolean;
  /**
   * Cheminement des gaines, en coordonnées MONDE (`Pt` est ici la page) —
   * avec leur pose : c'est elle qui dit où dessiner les retombées.
   */
  routes?: { id: string; path: { x: number; z: number }[]; pose?: PoseGaine }[];
  /**
   * Le PLAFOND, posé sur le plan d'ensemble.
   *
   * Il a eu sa feuille à lui pendant un temps, et c'était une erreur : on
   * ne pose pas un point lumineux sans regarder où tombent les cloisons et
   * les meubles, donc on lisait les deux feuilles côte à côte, en
   * reportant les cotes de l'une sur l'autre. Un plan d'électricien porte
   * le sol ET le plafond — c'est la même pièce.
   */
  ceiling?: CeilingFixture[];
  /** Les mots écrits sur le plan, déjà filtrés à l'étage imprimé. */
  notes?: { id: string; text: string; at: { x: number; z: number } }[];
  /** Les cotes posées à la règle libre, déjà filtrées à l'étage imprimé. */
  mesures?: { a: { x: number; z: number }; b: { x: number; z: number } }[];
  /**
   * Le cap du scan : d'où vient le nord, en degrés horaires sur l'axe −Z.
   * `null` = boussole muette (scan ancien, appareil sans magnétomètre) : on
   * ne nomme alors aucun mur, plutôt que d'inventer une orientation.
   */
  north?: number | null;
}

/**
 * Ce qu'on dessine PAR-DESSUS le plan, une fois murs, meubles et appareils
 * en place : le tracé d'un schéma, par exemple. La fonction reçoit de quoi
 * passer du monde à la page, et l'échelle en points par mètre.
 */
type PlanOverlay = (
  d: Draw,
  px: (p: { x: number; z: number }) => Pt,
  scale: number,
  box: { x: number; y: number; w: number; h: number },
) => void;

/**
 * OÙ POINTE UN CAP SUR LA FEUILLE.
 *
 * Trois repères se superposent ici, et il suffit d'en retourner un pour
 * imprimer une boussole qui ment : le monde du scan (où le nord se trouve
 * à « moins north » degrés de l'axe −Z, comme dans la vue 3D), la TRAME
 * (le plan est redressé avant projection), et la page (dont l'axe Y monte,
 * alors que le Z du monde descend sur le dessin).
 *
 * Le signe du nord était pris à l'envers : la rose imprimée était le
 * MIROIR de la réalité dès que le scan n'avait pas démarré plein nord —
 * est et ouest échangés — alors que les murs, sur la même feuille,
 * portaient les bons noms (« mur nord », « mur est ») : la feuille se
 * contredisait elle-même. Si l'erreur a tenu si longtemps, c'est qu'à
 * nord = 0 les deux calculs tombent juste ensemble.
 *
 * Le banc d'épreuve vérifie désormais l'accord entre l'aiguille et le nom
 * du mur, sur des dizaines de caps et de trames.
 */
export function northPageDir(
  bearing: number,
  north: number,
  trame: number,
): { x: number; y: number } {
  const a = ((bearing - north) * Math.PI) / 180 - trame;
  return { x: Math.sin(a), y: Math.cos(a) };
}

/** Une feuille d'un plan coupé : sa lettre, et son morceau du logement, dans la trame du plan. */
interface ZoneDuPlan {
  lettre: string;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** Ses pièces. */
  pieces: string[];
}
interface PlanCoupe {
  zones: ZoneDuPlan[];
  /** La même échelle pour toutes. */
  ratio: number;
}

/**
 * LE PLAN COUPÉ EN FEUILLES REPÉRÉES — revue des exports : trente pièces
 * tenaient sur une A4 au 1:125, les cotes et les symboles les uns sur les
 * autres. Au-delà du 1:100, le plan d'ensemble situe, et chaque zone a sa
 * feuille au 1:50, ou au 1:75 s'il en fallait plus de six — comme un architecte
 * coupe un grand niveau. On coupe entre les pièces, jamais dedans.
 */
function decouperLePlan(ctx: Pick<SheetContext, 'walls' | 'rooms' | 'fixtures' | 'ceiling'>): PlanCoupe | null {
  const murs = ctx.walls.filter((w) => w.type === 'wall');
  if (murs.length === 0) return null;
  const trame = planFrameAngle(ctx.walls);
  const [c, s] = [Math.cos(-trame), Math.sin(-trame)];
  const boite = (pts: { x: number; z: number }[]) => {
    const xs = pts.map((p) => p.x * c - p.z * s);
    const zs = pts.map((p) => p.x * s + p.z * c);
    return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  };
  type Boite4 = ReturnType<typeof boite> & { pieces?: string[] };
  const unir = (bs: Boite4[]): Boite4 => ({
    x0: Math.min(...bs.map((b) => b.x0)),
    x1: Math.max(...bs.map((b) => b.x1)),
    z0: Math.min(...bs.map((b) => b.z0)),
    z1: Math.max(...bs.map((b) => b.z1)),
    pieces: bs.flatMap((b) => b.pieces ?? []),
  });
  // La place du dessin dans `planPage`, marges de cotes et légende comprises :
  // celle de l'appareillage prend cinq centimètres.
  const legende = (ctx.fixtures?.length ?? 0) + (ctx.ceiling?.length ?? 0) > 0 ? 130 : 20;
  const besoin = (b: Boite4) =>
    Math.max(
      echelleNormalisee(FRAME.w - 100, b.x1 - b.x0).ratio,
      echelleNormalisee(FRAME.h - TITLE_H - 100 - BANDEAU - legende, b.z1 - b.z0).ratio,
    );
  if (besoin(boite(murs.flatMap((w) => [w.a, w.b]))) <= 100) return null;
  const pieces: Boite4[] = roomParts(ctx.walls, ctx.rooms)
    .map((p) => ({ id: p.roomId, pts: p.surface?.pts ?? p.walls.flatMap((w) => [w.a, w.b]) }))
    .filter((p) => p.pts.length > 0)
    .map((p) => ({ ...boite(p.pts), pieces: [p.id] }));
  if (pieces.length < 2) return null;
  const couper = (tas: Boite4[], ratio: number): Boite4[] => {
    const tout = unir(tas);
    if (tas.length === 1 || besoin(tout) <= ratio) return [tout];
    let mieux: { a: Boite4[]; b: Boite4[]; cout: number } | null = null;
    for (const [de, a] of [['x0', 'x1'], ['z0', 'z1']] as const) {
      const tri = [...tas].sort((u, v) => u[de] + u[a] - v[de] - v[a]);
      for (let i = 1; i < tri.length; i++) {
        const [g, d] = [tri.slice(0, i), tri.slice(i)];
        const [bg, bd] = [unir(g), unir(d)];
        const aire = (b: Boite4) => (b.x1 - b.x0) * (b.z1 - b.z0);
        // Le moins de feuilles, puis le moins de recouvrement, puis deux moitiés égales.
        const cout =
          1000 * Math.max(besoin(bg), besoin(bd)) + 10 * (aire(bg) + aire(bd)) + Math.abs(aire(bg) - aire(bd));
        if (!mieux || cout < mieux.cout) mieux = { a: g, b: d, cout };
      }
    }
    return [...couper(mieux!.a, ratio), ...couper(mieux!.b, ratio)];
  };
  const fines = couper(pieces, 50);
  const ratio = fines.length <= 6 ? 50 : 75;
  const zones = ratio === 50 ? fines : couper(pieces, 75);
  if (zones.length < 2) return null;
  // Une pièce plus grande que la feuille impose la sienne à toutes.
  return {
    ratio: Math.max(ratio, ...zones.map(besoin)),
    zones: zones.map((z, i) => ({ lettre: String.fromCharCode(65 + (i % 26)), ...z, pieces: z.pieces ?? [] })),
  };
}

function planPage(
  ctx: SheetContext,
  sheet: string,
  planView?: PlanViewParams,
  showDims = true,
  extra?: {
    title: string;
    sub?: string;
    overlay?: PlanOverlay;
    /**
     * Tait la légende d'appareillage.
     *
     * Sur une feuille de schéma, la surcouche en dessine une qui dit tout —
     * appareils ET conducteurs. Deux boîtes cherchant chacune le coin le
     * plus libre finissaient l'une sur l'autre, et c'était illisible.
     */
    hideLegend?: boolean;
    /**
     * Tait les cotes de pose — appareillage et plafond.
     *
     * Sur la feuille des gaines, elles croisent les traces qu'on est venu
     * suivre : releve du patron, « il faut faire un systeme intelligent ou
     * rien ne se croise ». Elles se lisent sur le plan d'ensemble, qui
     * existe pour ca.
     */
    hideCotesPose?: boolean;
    /**
     * LA LÉGENDE DES GAINES — revue « dessins » : la feuille des gaines ne
     * légendait que les murs. Chaque circuit y montre sa teinte et son
     * tireté, et le triangle de retombée dit ce qu'il veut dire.
     */
    gaines?: string[];
    /** Le tableau n'est pas sur ce niveau : le point d'où ses gaines arrivent se marque. */
    arrivee?: boolean;
    /**
     * LA HAUTEUR QUE LA SURCOUCHE PREND EN HAUT DU CADRE — revue « dessins » :
     * le tableau de tirage se posait dans le blanc au-dessus du plan, sans
     * le réserver ; une légende plus haute remontait le plan sous le tableau.
     */
    reserveHaut?: number;
    /** Le plan coupé (voir `decouperLePlan`) : la feuille d'`ici`, ou l'ensemble qui situe les zones. */
    coupe?: PlanCoupe & { ici?: ZoneDuPlan };
  },
): string {
  const coupe = extra?.coupe;
  const zone = coupe?.ici;
  /** Le plan d'ensemble d'un plan coupé : il situe, les zones détaillent. */
  const ensemble = !!coupe && !zone;
  /** Le plan coté, entier ou coupé — ni les gaines, ni les travaux. */
  const planCote = !extra || (!!coupe && !extra.overlay);
  /** Une pièce attend sa place à côté du plan : la feuille le dit, et tait les cotes totales. */
  const provisoire = planCote ? mentionProvisoire(piecesAPlacer(ctx.rooms ?? []).length) : null;
  const {
    name,
    filename,
    walls,
    openings,
    objects,
    colorOpenings,
    showSurfaces,
    roomNames,
  } = ctx;
  const d = new Draw();
  /*
    UN SCAN SANS MUR LE DIT, il ne sort pas en page blanche.

    Le cas d'un premier utilisateur dont le relevé a échoué : la feuille
    s'imprimait entièrement vide, sans un mot — on dirait un export cassé.
    Le document explique ce qui manque et quoi refaire.
  */
  if (walls.length === 0) {
    d.text(
      avecNiveau(extra?.title ?? 'Plan d’ensemble coté', ctx),
      FRAME.x + 30,
      TETE,
      13,
      INK,
      { bold: true, align: 'left' },
    );
    d.text('Aucun mur relevé.', PAGE_W / 2, PAGE_H / 2 + 8, 12, INK, {
      bold: true,
    });
    d.text(
      'Reprenez le scan en longeant les murs, l’appareil face à la maçonnerie.',
      PAGE_W / 2,
      PAGE_H / 2 - 8,
      9,
      GREY,
    );
    drawSheetChrome(d, {
      project: name,
      filename,
      client: ctx.client,
      particulier: ctx.particulier,
    entreprise: ctx.entreprise,
      address: ctx.address,
      sheetTitle: avecNiveau(extra?.title ?? 'Plan d’ensemble coté', ctx),
      sheet,
      scaleLabel: null,
      releveLe: ctx.releveLe,
    });
    return d.stream();
  }
  // Une entrée par pièce : contour, centre, teinte de sol. Tout ce qui suit
  // (meubles, ouvertures, cotes, cartouches) se règle sur la pièce concernée.
  const parts = roomParts(walls, ctx.rooms);
  /**
   * QUI S'ÉCARTE DE QUI — l'ordre est celui des libertés.
   *
   * Relevé à l'œil sur le dossier imprimé : le sigle « DCL » d'un point
   * lumineux disparaissait sous le cartouche « Séjour · 12,0 m² ». Les deux
   * ont raison d'être là — un point lumineux se pose au milieu de la pièce,
   * et le cartouche aussi — mais le cartouche se peint APRÈS, avec son fond
   * blanc : il gagnait sans le savoir.
   *
   * Trois écritures se disputent le milieu d'une pièce, et elles n'ont pas
   * la même marge de manœuvre :
   *
   *   — LE SIGLE d'un appareil de plafond n'en a AUCUNE : il tient sous son
   *     symbole, sinon il ne nomme plus rien ;
   *   — LE CARTOUCHE en a un peu : il peut monter ou descendre de quelques
   *     points sans cesser de désigner sa pièce (c'est déjà ce qu'il fait à
   *     l'écran face aux meubles) ;
   *   — LA COTE en a beaucoup : elle glisse le long de son propre trait.
   *
   * Chacun s'écarte donc de ce qui est plus contraint que lui, et de rien
   * d'autre : le cartouche évite les sigles, la cote évite les deux. Une
   * réserve unique ferait chercher au cartouche une place introuvable au
   * milieu des cotes, et il resterait là où il gêne.
   */
  const siglesPlafond: Boite[] = [];
  /**
   * LES COTES DU PLAFOND — celles du cheminement, et les écarts de chaîne.
   *
   * Le cartouche de pièce s'en écarte comme il s'écarte des sigles : elles
   * sont posées avant lui, et une mesure ne se déplace pas pour un nom.
   */
  const cotesPlafond: Boite[] = [];
  const cartouchesPiece: Boite[] = [];
  const partOf = new Map(parts.map((p) => [p.roomId, p]));
  // Le « dedans » d'une pièce : le point au large, pas le barycentre des
  // extrémités de murs — celui-ci sort de la pièce dès qu'elle est en L.
  const centerOf = (roomId: string) =>
    partOf.get(roomId)?.labelAt ?? { x: 0, z: 0 };

  // Zone de dessin (cotes extérieures comprises)
  /*
    LA LÉGENDE RÉSERVE SA PLACE AVANT LE CADRAGE.

    Posée « au coin le plus vide », elle ne mesurait que l'emprise des
    murs : les chaînes de cotes qui longent les quatre bords ne comptaient
    pas, et sur un logement large elle finissait SUR la chaîne du bas — vu
    sur la feuille du T3, une cote à moitié mangée. Le dessin lui cède donc
    une bande en pied de feuille, et elle s'y pose toujours, à gauche.
  */
  const kindsLegende = extra?.hideLegend
    ? []
    : [...new Set((ctx.fixtures ?? []).map((f) => f.kind))];
  /*
    UNE LIGNE PAR SIGLE — revue « Mehdi » : le plan écrivait LV, LL, SL, PL
    dans les ronds, la légende disait « Prise 20 A » et « 20A ». Une
    alimentation à sigle se légende « Alim. lave-vaisselle (LV) », avec son
    mot, comme le plan d'architecte.
  */
  const siglesLegende = extra?.hideLegend
    ? []
    : [
        ...new Map(
          (ctx.fixtures ?? [])
            .filter((f) => !!f.usage)
            .map((f) => [`${f.kind}|${f.usage}`, { kind: f.kind, usage: f.usage! }] as const),
        ).values(),
      ];
  const plafondLegende = extra?.hideLegend
    ? []
    : [...new Set((ctx.ceiling ?? []).map((c) => c.kind))];
  /*
    UN LIEN DE COMMANDE N'ENTRE À LA LÉGENDE QUE S'IL EST TRACÉ — relevé des
    revues du dossier : elle l'annonçait dès qu'un point lumineux existait,
    et le plan n'en montrait aucun. Une légende qui promet un trait absent
    fait chercher ce qui n'est pas là.
  */
  const existeIci = (id: string) => (ctx.fixtures ?? []).some((x) => x.id === id);
  const liensTraces =
    (ctx.ceiling ?? []).some((cl) => (cl.commands ?? []).some(existeIci)) ||
    (ctx.fixtures ?? []).some((g) => (g.commands ?? []).some((cid) => cid !== g.id && existeIci(cid)));
  /**
   * CE QUE LA LÉGENDE VA DIRE — construit ICI, dessiné plus bas.
   *
   * Elle se dimensionnait sur trois largeurs écrites en clair (132, 154, 300)
   * et se remplissait mille lignes plus loin. Deux calculs de la même chose,
   * et le second ne savait pas ce que le premier avait réservé : le résultat
   * se lisait sur la feuille, où « Prise 16 A » sortait tronqué en
   * « Prise 16 » et « Tableau électrique » en « Tableau ». Une légende dont
   * les libellés ne tiennent pas n'explique rien — c'est le seul endroit du
   * dossier dont c'est la seule fonction.
   *
   * ON CONSTRUIT DONC LES COLONNES UNE FOIS, et la largeur se DÉDUIT du plus
   * long libellé : celui qui dessine annonce son encombrement, l'écran ne le
   * devine plus. C'est la même leçon que le bandeau du meuble et que la
   * fenêtre de découpe.
   */
  /*
    PLUS DE SECTION « PLAN » DANS LA LÉGENDE — relevé du patron : « sur le plan
    PDF, enlève les icônes présentant les portes, fenêtres et élévation, c'est
    logique ». Un battant de porte, un double trait de fenêtre, un numéro dans
    l'épaisseur d'un mur se lisent d'eux-mêmes ; la légende garde ce qui a
    besoin d'elle : l'appareillage et le plafond.
  */
  const colonnesLegende: LegendSection[][] = [];
  if (kindsLegende.length > 0) {
    /*
      LA LÉGENDE DESSINE CE QUE LE PLAN DESSINE — relevé du patron : « la
      légende n'est pas adaptée : un simple logo RJ, sans faire les prises à
      côté, se comprend comme RJ + PC ». Elle posait chaque poste d'un
      ensemble, trois symboles pour « RJ45 + prise double », quand le plan
      n'en pose qu'un (`symboleCompact`). Elle reprend donc le symbole du
      plan et son « ×2 » ; et ce qui se dessine pareil ne s'écrit qu'une
      fois — une RJ45, seule ou avec ses prises, c'est le même logo.
    */
    const groupes: {
      cle: string;
      kinds: FixtureKind[];
      symbole: SymbolStroke[];
      fois: number | null;
      mot: ReturnType<typeof motDansLeRond>;
    }[] = [];
    // Sans sigle, la ligne du type ; un type posé QUE sous sigles n'a pas la sienne.
    const sansSigle = new Set((ctx.fixtures ?? []).filter((f) => !f.usage).map((f) => f.kind));
    for (const k of kindsLegende.filter((x) => sansSigle.has(x))) {
      const { symbole, fois } = symboleCompact(postsOf(k), k);
      // Le mot du rond compte : un vidéophone n'est pas une prise 20 A.
      const mot = motDansLeRond(k);
      const cle = `${JSON.stringify(symbole)}|${fois ?? 1}|${mot?.texte ?? ''}`;
      const deja = groupes.find((g) => g.cle === cle);
      if (deja) deja.kinds.push(k);
      else groupes.push({ cle, kinds: [k], symbole, fois, mot });
    }
    const libelle = (kinds: FixtureKind[]) => {
      if (kinds.length === 1) return FIXTURES[kinds[0]].label;
      if (kinds.every((k) => postsOf(k).includes('rj45'))) return 'RJ45, seule ou avec prises';
      if (kinds.every((k) => postsOf(k).includes('tv'))) return 'Prise TV, seule ou avec prises';
      return kinds.map((k) => FIXTURES[k].label).join(' · ');
    };
    colonnesLegende.push([
      {
        titre: 'APPAREILLAGE',
        teinte: ENCRE_ELEC,
        lignes: [
          ...groupes.map((g) => ({
            texte: libelle(g.kinds),
            symbole: { paths: g.symbole, color: FIXTURES[g.kinds[0]].teintePropre ?? ENCRE_ELEC },
            ...(g.fois ? { fois: g.fois } : {}),
            ...(g.mot ? { mot: g.mot } : {}),
          })),
          ...siglesLegende.map(({ kind, usage }) => {
            const { symbole } = symboleCompact(postsOf(kind), kind);
            const appareil = USAGES.find((u) => u.sigle === usage)?.label ?? usage;
            const mot = motDansLeRond(kind, usage);
            return {
              texte: `Alim. ${appareil.charAt(0).toLowerCase()}${appareil.slice(1)} (${usage})`,
              symbole: { paths: symbole, color: FIXTURES[kind].teintePropre ?? ENCRE_ELEC },
              ...(mot ? { mot } : {}),
            };
          }),
        ],
      },
    ]);
  }
  {
    const seconde: LegendSection[] = [];
    /*
      LES MURS, QUAND ON A DIT DE QUOI ILS SONT FAITS — comme la légende d'un
      plan d'architecte : seulement les natures présentes (voir
      `natureMurs`). Un plan sans nature marquée n'a pas cette section.
    */
    const naturesDuPlan = naturesPresentes(walls);
    if (naturesDuPlan.length > 0) {
      seconde.push({
        titre: 'MURS',
        teinte: INK,
        /*
          DEVINÉE, ELLE LE DIT — revue « immobilier » : un mur que l'app
          suppose porteur (façade, épaisseur) s'imprimait « Mur porteur,
          maçonnerie », comme un mur vérifié. Un acheteur y lit qu'on ne
          peut pas l'abattre ; on écrit que c'est à confirmer.
        */
        lignes: [
          ...naturesDuPlan.map((n) => ({
            // Un garde-corps tient au nom de la pièce, qu'on a choisi : rien à confirmer.
            texte: n !== 'gardecorps' && walls.some((w) => w.type === 'wall' && w.nature === n && estDevinee(w))
              ? `${libelleNature(n).split(',')[0]} (${n === 'cloison' ? 'supposée' : 'supposé'}, à confirmer)`
              : libelleNature(n),
            nature: n,
          })),
          // Un plan dessiné : ses façades noires restaient sans légende.
          ...(!naturesDuPlan.includes('porteur') && naturesDuPlan.some((n) => n !== 'gardecorps') && walls.some((w) => w.type === 'wall' && !natureDe(w))
            ? [{ texte: 'Mur, nature non précisée', nature: 'porteur' as const }]
            : []),
        ],
      });
    }
    if (plafondLegende.length > 0) {
      seconde.push({
        titre: 'PLAFOND',
        // L'encre de ses symboles : la pastille orange annonçait une
        // couleur que rien ne portait sur le plan.
        teinte: ENCRE_ELEC,
        lignes: plafondLegende.map((k) => ({
          texte: CEILINGS[k].label,
          // Le ruban LED garde son bleu, comme sur le plan.
          symbole: { paths: CEILING_SYMBOL[k], color: k === 'led' ? C_LED : ENCRE_ELEC },
        })),
      });
    }
    if (liensTraces && !extra?.hideLegend) {
      seconde.push({ lignes: [{ couleur: ENCRE_ELEC, tirete: true, texte: 'Lien de commande' }] });
    }
    /*
      CE QUE LE PLAN ÉCRIT SANS L'EXPLIQUER — revue « dessins » : les cotes
      d'appareil en bleu (en cm) et les repères des menuiseries n'étaient
      nulle part en légende.
    */
    {
      const lignesPlan: LegendLine[] = [];
      // Seul le plafond se cote sur le plan : sans lui, la légende expliquait
      // un chiffre que personne ne trouvait.
      const cotesDePose = !extra?.hideLegend && !extra?.hideCotesPose && (ctx.ceiling?.length ?? 0) > 0;
      if (cotesDePose) lignesPlan.push({ texte: 'Cote d’appareil, en centimètres', echantillon: { texte: '110', couleur: SKY } });
      if (ctx.reperesMenuiseries && !extra?.overlay && ctx.openings.length > 0) {
        lignesPlan.push({ texte: 'Repère d’une porte, d’une fenêtre', echantillon: { texte: 'F1', couleur: BLEU_REPERE, cerne: true } });
      }
      if (lignesPlan.length > 0) seconde.push({ titre: 'REPÈRES', teinte: SKY, lignes: lignesPlan });
    }
    if (!extra?.hideLegend && ctx.fixtures && ctx.openings.some((o) => o.detecteur)) {
      seconde.push({
        lignes: [{ symbole: { paths: [{ d: 'M-7 -4 H7 V4 H-7 Z' }], color: C_LED }, texte: 'Détecteur d’ouverture (DO)' }],
      });
    }
    if (seconde.length > 0) colonnesLegende.push(seconde);
  }
  if (extra?.gaines && extra.gaines.length > 0) {
    // Tant de circuits que le tableau a sa feuille : le repère seul, sur sept
    // colonnes, son nom est au tableau. Les natures de murs cèdent leur place
    // (elles sont au plan d'ensemble) : leurs libellés feraient sortir le cadre.
    const nombreux = tirageAPart(extra.gaines.length);
    if (nombreux) colonnesLegende.length = 0;
    const lignes: LegendLine[] = [
      ...extra.gaines.map((mark) => ({
        texte: nombreux ? mark : `Gaine du circuit ${mark}`,
        couleur: markColor(mark),
        motif: motifDuRepere(mark),
      })),
      { texte: nombreux ? 'Retombée' : 'Retombée le long du mur', retombee: INK },
    ];
    // Sur deux colonnes au-delà de cinq lignes : la légende ne doit pas
    // prendre au plan la hauteur qu'elle lui explique.
    const parCol = nombreux ? Math.ceil(lignes.length / 7) : lignes.length > 6 ? Math.ceil(lignes.length / 2) : lignes.length;
    const cols: LegendSection[][] = [];
    for (let i = 0; i < lignes.length; i += parCol) {
      cols.push([i === 0 ? { titre: 'GAINES', teinte: INK, lignes: lignes.slice(0, parCol) } : { titre: ' ', lignes: lignes.slice(i, i + parCol) }]);
    }
    colonnesLegende.unshift(...cols);
  }
  /*
    LA LARGEUR SUIT LE PLUS LONG LIBELLÉ de chaque colonne — sa vignette, son
    écart, et la marge du cadre. Bornée : une légende plus large que le tiers
    de la feuille mangerait le dessin qu'elle explique.
  */
  const largeurColonne = (sections: LegendSection[]) =>
    Math.min(
      190,
      Math.max(
        // Des repères seuls (« C12 ») n'ont pas besoin de la largeur d'un libellé.
        extra?.gaines && tirageAPart(extra.gaines.length) ? 50 : 96,
        ...sections.flatMap((sec) => [
          largeurDuTexte(sec.titre ?? '', 6, true) + CADRE_PUCE,
          ...sec.lignes.map(
            // La MÊME largeur de signe que `fitText`, qui décidera de couper
            // ou non : deux estimations divergentes, c'est un libellé qui
            // tient au calcul et se coupe au dessin.
            (l) => largeurDuTexte(l.texte, 7) + CADRE_PUCE + 2,
          ),
        ]),
      ),
    );
  /*
    ET TOUTES LES COLONNES ONT LA MÊME LARGEUR, parce que c'est ainsi que
    `drawLegendBox` les répartit : il divise la place également. Calculer une
    largeur par colonne et en dessiner une autre, c'était refaire l'erreur
    qu'on venait de corriger — la boîte réservée doit être celle qu'on
    dessine, ici aussi.
  */
  const largeurLegende = (cols: LegendSection[][]) =>
    cols.length === 0
      ? 0
      : Math.max(...cols.map(largeurColonne)) * cols.length + CADRE_MARGE * (cols.length + 1);
  let legendeW = largeurLegende(colonnesLegende);
  /* Autant de rangs que la colonne la plus fournie — titres compris. */
  const rangsDeColonne = (sections: LegendSection[]) =>
    sections.reduce((t, sec) => t + (sec.titre ? 1 : 0) + sec.lignes.length, 0);
  const hauteurLegende = (cols: LegendSection[][]) =>
    cols.length === 0 ? 0 : Math.max(...cols.map(rangsDeColonne)) * CADRE_LIGNE + CADRE_MARGE * 2;
  let legendeH = hauteurLegende(colonnesLegende);
  const avecLegende = colonnesLegende.length > 0;
  /** Le bas de la légende : à seize points du cartouche, moins s'il faut la descendre. */
  let legendeY = FRAME.y + TITLE_H + 16;
  // 16 pt sous la légende, et 28 pt entre elle et la boîte du dessin (la marge
  // est passée de 70 à 50). Un plan qui remplit sa boîte y descend ses cotes :
  // voir « LA LÉGENDE NE COUVRE PAS LA COTE DU BAS ».
  const reserve = avecLegende ? Math.max(0, legendeH + 16 + 48 - 70) : 0;
  /*
    LA MARGE AUTOUR DU DESSIN — et l'effet de seuil qu'elle provoque.

    Relevé du patron, dossier rendu en image à l'appui : « je trouve le plan
    trop petit et illisible, trop de marge blanche non utilisée ». La mesure
    lui donne raison et dit où : un T3 de sept mètres demande 397 points de
    large au cinquantième, la boîte en offrait 395. Il manquait DEUX POINTS
    — sept dixièmes de millimètre — et le cran était refusé : on retombait à
    1:75, un plan une fois et demie plus petit au milieu de cinq centimètres
    de blanc.

    L'échelle normalisée n'y est pour rien et n'a pas bougé : un architecte
    pose son kutch sur le papier. C'était la marge, à soixante-dix points
    de chaque côté — deux centimètres et demi — là où les chaînes de cotes
    et leurs repères en demandent la moitié. Cinquante suffisent, et un cran
    d'échelle se gagne.
  */
  const MARGE = 50;
  const boxPleine = {
    x: FRAME.x + MARGE,
    y: FRAME.y + TITLE_H + MARGE + reserve,
    w: FRAME.w - MARGE * 2,
    h: FRAME.h - TITLE_H - MARGE * 2 - BANDEAU - reserve,
  };
  // Le plan cède le haut à la surcouche ; elle garde le cadre entier.
  const box = extra?.reserveHaut
    ? { ...boxPleine, h: Math.max(120, boxPleine.h - extra.reserveHaut) }
    : boxPleine;
  /**
   * Le plan se dessine SUR LA TRAME DU LOGEMENT, pas dans le repère du scan.
   *
   * ARKit oriente son monde selon l'endroit où le scan a commencé : un
   * appartement scanné de biais sortait de biais, ses cotes en écharpe,
   * leurs attaches filant vers les coins de la feuille. Une rotation de la
   * géométrie avant projection remet les murs d'aplomb — c'est ce que fait
   * n'importe quel dessinateur avant de coter.
   */
  const trame = planFrameAngle(walls);
  const cosT = Math.cos(-trame);
  const sinT = Math.sin(-trame);
  const R = (p: { x: number; z: number }) => ({
    x: p.x * cosT - p.z * sinT,
    z: p.x * sinT + p.z * cosT,
  });
  let minX = Infinity,
    minZ = Infinity,
    maxX = -Infinity,
    maxZ = -Infinity;
  for (const w of walls) {
    for (const p0 of [w.a, w.b]) {
      const p = R(p0);
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
    }
  }
  /*
    UN MUR ÉPAIS PREND SA PLACE DANS LE CADRE — revue « Claire » : l'échelle
    se choisissait sur les axes, et la marge de 50 points (faite pour les
    chaînes de cotes) devait aussi loger le poché. Avec des murs anciens de
    45 cm, à 1:30, les deux cotes de 3,00 m tombaient hors de la feuille. Ce
    qu'un mur dépasse d'un mur ordinaire s'ajoute à l'emprise.
  */
  if (isFinite(minX)) {
    // Toute l'épaisseur d'un mur relevé d'un côté part dehors (`facesDesMurs`).
    const faces = facesDesMurs(walls);
    const enPlus =
      Math.max(0, ...walls.map((w) => { const f = faces.get(w.id); return f ? Math.max(f.plus, f.moins) : epaisseurDe(w) / 2; })) - WALL_T / 2;
    if (enPlus > 1e-6) {
      minX -= enPlus;
      maxX += enPlus;
      minZ -= enPlus;
      maxZ += enPlus;
    }
  }
  // Une zone se cadre comme un logement : sur elle seule.
  if (zone) [minX, maxX, minZ, maxZ] = [zone.x0, zone.x1, zone.z0, zone.z1];
  let scaleLabel: string | null = null;
  let echellePtParM: number | undefined;
  /** Le denominateur choisi : la regle graphique en depend. */
  let echelleRatio: number | null = null;
  if (isFinite(minX)) {
    // Rien du plan ne peut sortir de la feuille : le zoom choisi dans
    // l'aperçu s'applique tel quel, et un plan agrandi allait jusqu'à
    // traverser le cartouche.
    d.save();
    // Une zone montre ses voisines : elles s'arrêtent sous le sous-titre.
    d.clip(FENETRE_PLAN.x, FENETRE_PLAN.y, FENETRE_PLAN.w, FENETRE_PLAN.h - (zone ? 14 : 0));
    /*
      UNE ÉCHELLE VRAIE, PAS UNE MISE À LA FEUILLE.

      Le plan était étiré jusqu'aux bords du cadre et l'échelle DÉDUITE de
      la place occupée : « ~ 1:100 » — le tilde disait la vérité, ce n'était
      l'échelle de rien. Un architecte, un bureau d'études, un économiste de
      la construction posent leur kutch sur le papier : à 1:98,3 toutes
      leurs cotes sont fausses, et le document ne vaut plus que comme
      illustration.

      On choisit donc l'échelle NORMALISÉE la plus grande qui tienne dans le
      cadre, et l'on trace à celle-là exactement. Le plan occupe un peu
      moins de place : c'est le prix, et c'est ainsi que travaille tout le
      monde.

      LE ZOOM DE L'APERÇU CHOISIT L'ÉCHELLE au lieu de la casser : zoomer
      fait passer de 1:100 à 1:75, puis à 1:50 — on reste toujours sur un
      cran de la série.
    */
    const zoom = planView?.zoom ?? 1;
    // Chaque direction impose son échelle ; on garde la plus contraignante,
    // c'est-à-dire le plus grand dénominateur — sinon le plan déborde dans
    // l'autre sens.
    const eLarg = echelleNormalisee(box.w * zoom, maxX - minX);
    const eHaut = echelleNormalisee(box.h * zoom, maxZ - minZ);
    const libreEchelle = eLarg.ratio >= eHaut.ratio ? eLarg : eHaut;
    const choisie = zone && coupe ? echelleAuRatio(coupe.ratio) : libreEchelle;
    const scale = choisie.ptParMetre;
    scaleLabel = choisie.label;
    echellePtParM = scale;
    echelleRatio = choisie.ratio;

    const cxw = (minX + maxX) / 2;
    const czw = (minZ + maxZ) / 2;
    const bcx = box.x + box.w / 2 + (planView?.fx ?? 0) * (box.w / 2);
    /*
      LA LÉGENDE NE COUVRE PAS LA COTE DU BAS — essai d'un studio : au 1:30, le
      plan remplit sa boîte, et la chaîne de cotes qui pend sous la façade
      passait derrière le cadre « Murs ». On rattrape juste ce qui manque : le
      plan remonte de ce que le sous-titre laisse libre, puis la légende descend
      vers le cartouche, puis, en dernier recours, elle perd son titre si elle
      n'a qu'une section (ses lignes se lisent sans lui). L'échelle, elle, ne cède pas : perdre un cran
      pour quelques points rapetisserait toute la feuille.

      NI LE SOUS-TITRE CELLE DU HAUT — tour 5 : un plan qui remplit sa boîte
      montait ses deux chaînes jusque sur « Surface au nu ». Il redescend d'autant ;
      et si la légende l'attend en bas, elle s'étale à droite, sur la largeur
      libre, et perd de la hauteur (voir `etalerLaLegende`).
    */
    const demiHauteur = ((maxZ - minZ) / 2) * scale;
    // Du trait du mur au bas de sa cote : le poché, la chaîne (`RANG_MURS`), le chiffre.
    const pendDeCote = (WALL_T / 2 + SUREPAISSEUR_FACADE) * scale + 27 + 11;
    const milieuBoite = box.y + box.h / 2;
    // Un plan agrandi dans l'aperçu déborde exprès : rien à rattraper.
    const aRattraper = demiHauteur * 2 <= box.h;
    // Sans légende, c'est le cartouche qu'on ne touche pas.
    const manqueEnBas = () => {
      if (!aRattraper || !(avecLegende || showDims)) return 0;
      return (avecLegende ? legendeY + legendeH : FRAME.y + TITLE_H) + 6 - (milieuBoite - demiHauteur - pendDeCote);
    };
    let manque = manqueEnBas();
    // Sous le sous-titre ; dix points de plus quand il passe sur deux lignes.
    const sousTitreLong = !!extra?.sub || (ctx.ceiling?.length ?? 0) > 0 || wallNumbers(ctx).size > 0;
    const libreEnHaut = box.y + box.h + (sousTitreLong ? 34 : 44) - (provisoire ? 10 : 0) - (milieuBoite + demiHauteur + pendDeCote);
    // Six points d'écart et huit de descente possible : au-delà, ça se touche.
    if (showDims && manque > 0 && manque - libreEnHaut > 8 + 6) {
      const etalee = etalerLaLegende(colonnesLegende, FRAME.w - 32, largeurLegende);
      if (hauteurLegende(etalee) < legendeH) {
        colonnesLegende.splice(0, colonnesLegende.length, ...etalee);
        legendeW = largeurLegende(etalee);
        legendeH = hauteurLegende(etalee);
        manque = manqueEnBas();
      }
    }
    // Négatif, le plan descend : rien ne se cote sur le sous-titre. Sans cotes
    // (la feuille des gaines), il n'y a rien à écarter.
    let monte = aRattraper ? Math.min(Math.max(0, manque), showDims ? libreEnHaut : Math.max(0, libreEnHaut)) : 0;
    legendeY -= Math.max(0, Math.min(manque - monte, 8));
    const [seule] = colonnesLegende;
    // Les six points d'écart entamés, le chiffre toucherait le cadre.
    if (manque - monte > 8 + 6 && colonnesLegende.length === 1 && seule.length === 1 && seule[0].titre) {
      seule[0] = { ...seule[0], titre: undefined };
      legendeH -= CADRE_LIGNE;
    }
    // À trois points près, l'air du haut se partage : le chiffre du bas garde sa
    // place sous son trait au lieu de se glisser entre les deux chaînes.
    if (showDims && aRattraper) monte += Math.max(0, Math.min(manqueEnBas() - monte - 3.5, 3));
    // Pris des deux côtés : les traits passent d'abord, en bas comme en haut, et
    // les chiffres se logent ailleurs sur leur ligne (voir `ecrire`).
    if (showDims) {
      legendeY -= Math.max(0, Math.min(manqueEnBas() - libreEnHaut - 12 - 12, 5));
      monte += Math.max(0, manqueEnBas() - monte - 12);
    }
    const surLeSousTitre = showDims && aRattraper && monte > libreEnHaut + 4;
    const bcy = milieuBoite + monte - (planView?.fy ?? 0) * (box.h / 2);
    const px = (p0: { x: number; z: number }): Pt => {
      const p = R(p0);
      return {
        x: bcx + (p.x - cxw) * scale,
        y: bcy + (czw - p.z) * scale,
      };
    };
    /** Dans le cadre de dessin ? Rien ne doit fuir vers les bords. */
    const dansLeCadre = (q: Pt) =>
      q.x > box.x - 30 &&
      q.x < box.x + box.w + 30 &&
      q.y > box.y - 30 &&
      q.y < box.y + box.h + 30;

    /*
      LE SOL DU PLAN IMPRIMÉ EST BLANC — relevé du patron : « fais la
      surface blanche et non avec des petits points ».

      Le semis vient de l'écran, où il donne l'échelle sous le doigt et
      distingue le sol des murs pochés. Sur le papier, il ne sert plus à
      rien : le plan porte ses cotes, et le lecteur y écrit. Mille cinq
      cents points gris derrière des chiffres bleus, c'est du bruit sous ce
      qu'on est venu lire — et une cartouche d'encre.

      L'aplat reste, en blanc franc : c'est lui qui pose la surface de la
      pièce sous les annotations, et qui dit où le logement s'arrête.
    */
    /*
      UNE TEINTE PAR USAGE — images de référence du patron (30/12/2026), la
      même qu'à l'écran. Le dossier de chantier aussi, depuis sa demande du
      02/01/2027 : sur un sol blanc, rien ne disait où finit une pièce. Des
      pastels : en noir et blanc, il n'en reste qu'un gris à peine posé.
    */
    const solDe = (roomId: string) => {
      // Le plan coté et celui des gaines. Les feuilles « existant » et « projet » gardent leur jaune et leur rouge sur blanc.
      if (!showSurfaces || !(planCote || ctx.routes)) return '#FFFFFF';
      const piece = (ctx.rooms ?? []).find((q) => q.id === roomId);
      return pastelDeLaPiece(roomNames[roomId], (piece as { kind?: string | null } | undefined)?.kind);
    };
    if (showSurfaces) {
      for (const part of parts) {
        if (!part.surface) continue;
        d.poly(part.surface.pts.map(px), solDe(part.roomId), null);
      }
    }

    /*
      UNE SEULE RÉSERVE POUR TOUTE LA FEUILLE.

      Relevé du patron : « fais en sorte que chaque ligne et chaque mesure
      n'empiète pas une autre ». Le plan écrit une dizaine de familles de
      mots — nom de meuble, cote de mur, largeur de menuiserie, cote
      d'appareil, sigle, repère de circuit, cartouche de pièce, note,
      numéro de mur — et chacune tenait sa propre liste, quand elle en
      tenait une. Deux familles qui ne se voient pas se marchent forcément
      dessus un jour : c'est le canapé sous la note, et la largeur de porte
      sous la cote d'une prise.

      Elles partagent donc UNE liste, dans l'ordre de ce qu'elles peuvent
      céder : ce qui ne peut pas bouger s'y inscrit d'abord, ce qui peut
      glisser s'écarte ensuite. `libre()` interroge, `posees.push()`
      réserve — et l'ordre du dessin fait le reste.
    */
    const posees: { x: number; y: number; w: number; h: number }[] = [];
    // Le cadre de la légende se pose en dernier et couvre ce qu'il trouve : il
    // réserve sa place comme les autres, aucun chiffre ne s'écrit dessous.
    if (avecLegende) posees.push({ x: FRAME.x + 16, y: legendeY, w: legendeW, h: legendeH });
    if (surLeSousTitre) {
      const lignes = (sousTitreLong ? 2 : 1) + (provisoire ? 1 : 0);
      posees.push({ x: TITRE_X, y: TITRE_Y - 6 - lignes * 10, w: FRAME.w - 48, h: lignes * 10 });
    }
    /**
     * L'étiquette tient-elle ENTIÈREMENT dans la fenêtre de la feuille ?
     *
     * On se règle sur la fenêtre de découpe, pas sur la zone de dessin : le
     * plan est cadré au plus juste dans celle-ci, et ses cotes extérieures
     * débordent forcément de quelques dizaines de points. Ce qui compte,
     * c'est qu'aucun chiffre ne se fasse trancher par le bord.
     */
    const dansLaFenetre = (b: { x: number; y: number; w: number; h: number }) =>
      b.x > FRAME.x + 4 &&
      b.x + b.w < FRAME.x + FRAME.w - 4 &&
      b.y > FRAME.y + TITLE_H + 4 &&
      b.y + b.h < FRAME.y + FRAME.h - 4;
    const libre = (b: { x: number; y: number; w: number; h: number }) =>
      posees.every(
        (o) =>
          b.x > o.x + o.w + 1.5 ||
          o.x > b.x + b.w + 1.5 ||
          b.y > o.y + o.h + 1.5 ||
          o.y > b.y + b.h + 1.5,
      );

    /*
      LA CARTE D'ENCRE, AVANT LA PREMIÈRE ÉTIQUETTE — voir `export/encre`.

      Relevé du patron : « trop d'éléments se chevauchent sur le plan coté ;
      surface au sol rentre en collision avec la cote de mur… on doit innover
      pour fournir un plan bien lisible ». La réserve `posees` savait qu'un
      mot ne doit pas en couvrir un autre ; elle ignorait les TRAITS. Toute
      la géométrie du plan — poché, recoins, meubles, battants, dormants,
      gaines — est donc calculée ICI et encrée sur la carte, avant qu'une
      seule étiquette ne cherche sa place : chacune prend ensuite, parmi ses
      places possibles, la plus blanche. Le dessin, plus bas, relit ces
      mêmes tracés : ce qui est encré est ce qui est dessiné.
    */
    const encre = new CarteDEncre(
      FENETRE_PLAN.x,
      FENETRE_PLAN.y,
      FENETRE_PLAN.w,
      FENETRE_PLAN.h,
    );
    /** Réserve une place : plus aucun mot ni aucun trait ne s'y pose. */
    const reserver = (b: { x: number; y: number; w: number; h: number }) => {
      posees.push(b);
      encre.boite(b);
    };
    const poche = pocheDesMurs(walls, openings, ctx.rooms);
    encre.aplat(poche.contours.map((c) => c.map(px)));
    // Un garde-corps est un trait du plan : une cote ne s'écrit pas dessus.
    const gardeCorps = tracesDesGardeCorps(walls).contours.map((c) => c.map(px));
    if (gardeCorps.length > 0) encre.aplat(gardeCorps);
    // Les cadres bleus des zones se peignent en dernier : sans cela, l'un d'eux barrait « 1,40 m ».
    if (ensemble) {
      for (const z of coupe!.zones) {
        const [p, q] = [px({ x: z.x0, z: z.z1 }), px({ x: z.x1, z: z.z0 })];
        const coins = [p, { x: q.x, y: p.y }, q, { x: p.x, y: q.y }];
        coins.forEach((c, i) => encre.segment(c, coins[(i + 1) % 4], 1.8));
      }
    }
    const baieDuPoche = new Map(poche.baies.map((b) => [b.id, b]));
    const massifs = massifsTechniques(walls, openings, ctx.rooms);
    encre.aplat(massifs.map((c) => c.map(px)));
    /*
      LA MAÇONNERIE SEULE, à part — tour 5, relecture des documents : la carte
      d'encre mêle murs, meubles et traits, et le nom d'une pièce étroite,
      faute de blanc, blanchissait ses deux cloisons comme il aurait couvert
      un canapé. On croyait voir une ouverture. Un mur ne se couvre jamais.
    */
    const maconnerie = new CarteDEncre(FENETRE_PLAN.x, FENETRE_PLAN.y, FENETRE_PLAN.w, FENETRE_PLAN.h);
    maconnerie.aplat(poche.contours.map((c) => c.map(px)));
    maconnerie.aplat(massifs.map((c) => c.map(px)));

    // Les meubles : leur contour et leurs traits d'architecte, recalés
    // devant les murs de LEUR pièce.
    // Ce qui est posé sur un meuble s'imprime après lui, par-dessus.
    const portesPar = porteurs(objects, solDesMurs(walls));
    const meublesDuPlan = [...objects].sort((a, b) => Number(portesPar.has(a.id)) - Number(portesPar.has(b.id))).map((ob) => {
      // Deux centimètres de jour sur le papier (0,4 mm au 1/50) : le trait
      // du meuble ne se fond pas dans le poché du mur qu'il touche. L'écran,
      // lui, le dessine au ras (voir `clampFootprint`).
      const o = clampFootprint(
        toFootprint(ob),
        partOf.get(roomOf(ob))?.walls ?? walls,
        centerOf(roomOf(ob)),
        undefined,
        0.02,
        facesDesMurs(walls),
        partOf.get(roomOf(ob))?.surface?.pts,
      );
      const cosY = Math.cos(o.yaw);
      const sinY = Math.sin(o.yaw);
      const loc = (lx: number, lz: number) =>
        px({ x: o.cx + lx * cosY - lz * sinY, z: o.cz + lx * sinY + lz * cosY });
      const hw = o.width / 2;
      const hd = o.depth / 2;
      const contour = [
        [-hw, -hd],
        [hw, -hd],
        [hw, hd],
        [-hw, hd],
      ].map(([lx, lz]) => loc(lx, lz));
      const symbole = symboleDuMeuble(o.category, o.width, o.depth, meridienneDe(ob), modeleVu(ob));
      const traits = symbole.traits.map((line) => line.map((q) => loc(q.x, q.y)));
      return { o, loc, contour, traits, corps: symbole.corps, pleins: symbole.traits.map(traceFerme) };
    });
    for (const m of meublesDuPlan) {
      if (m.corps) encre.contour(m.contour, 0.9);
      for (const t of m.traits) encre.trait(t, 0.8);
    }

    /*
      DE QUEL BOUT CHAQUE PORTE PIVOTE : le même calcul qu'à l'écran, pour
      que deux battants voisins ne se croisent pas sur le papier non plus.
    */
    const pivotsPorte = pivotsDesBattants(
      openings
        .filter((o) => o.type === 'door')
        // Le bord choisi à la main passe avant : le dossier imprime la
        // porte telle qu'elle s'ouvre sur place, pas telle qu'elle arrange
        // le dessin.
        .map((o) => ({ id: o.id, a: o.a, b: o.b, pivot: o.pivot })),
    );
    /** Les traits des menuiseries — battant, arc, dormants — calculés une fois. */
    const traitsMenuiserie: { pts: Pt[]; w: number; c: string; tirete?: boolean }[] = [];
    for (const o of openings) {
      const dx = o.b.x - o.a.x;
      const dz = o.b.z - o.a.z;
      const len = Math.hypot(dx, dz) || 1;
      // La baie est un VIDE dans le poché : plus d'aplat pour effacer le noir.
      const baie = baieDuPoche.get(o.id);

      // Côté intérieur de la pièce : le même qu'à l'écran (`normaleVersLaPiece`).
      const mid = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
      const versPiece = normaleVersLaPiece(o, parts) ?? { x: -dz / len, z: dx / len };
      let inx = versPiece.x;
      let inz = versPiece.z;
      // Une porte qui ouvre vers l'AUTRE pièce — placard, cellier, porte
      // palière : le vantail bascule de l'autre côté du dormant.
      if (o.versExterieur) {
        inx = -inx;
        inz = -inz;
      }

      const coulissants = baie ? traitsCoulissants(o, baie, coteDuPanneau(o, parts)) : null;
      if (o.modele === 'deux' || o.modele === 'portefenetre') {
        // Le meneau entre ses deux battants.
        if (baie) {
          const m = { x: (baie.a.x + baie.b.x) / 2, z: (baie.a.z + baie.b.z) / 2 };
          const au = (k: number) => px({ x: m.x + baie.n.x * k, z: m.z + baie.n.z * k });
          traitsMenuiserie.push({ pts: [au(baie.plus), au(-baie.moins)], w: 0.8, c: BLEU_FENETRE });
        }
      }
      if (coulissants) {
        // Porte coulissante, galandage, placard, baie : le dessin de l'écran.
        const encreVantail = o.type === 'window' ? BLEU_FENETRE : colorOpenings ? AMBER : GREY;
        for (const t of coulissants) {
          traitsMenuiserie.push({
            pts: t.pts.map(px),
            w: t.role === 'course' ? 0.6 : 0.9,
            c: t.role === 'poche' ? (dansUnMurClair(t.pts, walls) ? INK : '#FFFFFF') : encreVantail,
            tirete: t.role === 'course' || t.role === 'poche',
          });
        }
        if (o.type === 'window' && baie) {
          for (const k of [baie.plus, -baie.moins]) {
            traitsMenuiserie.push({
              pts: [baie.a, baie.b].map((p) => px({ x: p.x + baie.n.x * k, z: p.z + baie.n.z * k })),
              w: 0.7,
              c: BLEU_FENETRE,
            });
          }
        }
      } else if (bat(o)) {
        // Battant + arc d'ouverture, sur la charnière CHOISIE : deux
        // portes en vis-à-vis se rangent dos à dos plutôt que de croiser
        // leurs quarts de cercle.
        const gond = pivotsPorte.get(o.id) === 'b' ? o.b : o.a;
        const opp = gond === o.a ? o.b : o.a;
        // Deux vantaux : chacun de son tableau jusqu'au milieu.
        const feuilles: [{ x: number; z: number }, { x: number; z: number }][] = aDeuxVantaux(o) ? [[o.a, mid], [o.b, mid]] : [[gond, opp]];
        for (const [g, q] of feuilles) {
          const r = Math.hypot(q.x - g.x, q.z - g.z);
          traitsMenuiserie.push({
            pts: [px(g), px({ x: g.x + inx * r, z: g.z + inz * r })],
            w: 1.4,
            c: colorOpenings ? AMBER : GREY,
          });
          /*
            L'ARC DU BATTANT — le calcul commun.

            Il vivait ici recopié, et il portait le même défaut latent que
            l'export CAO : sur certaines orientations, l'écart d'angle passait
            la coupure à ±π et le tracé prenait le chemin long — un tour
            complet qui traverse le mur. Un seul calcul, une seule correction.
          */
          traitsMenuiserie.push({
            pts: arcDuBattant(g, q, { x: inx, z: inz }, r, 10).map(px),
            w: 0.8,
            c: GREY,
          });
        }
      } else if (o.type === 'window' && baie) {
        // Le dormant aux deux faces du tableau, le vitrage au cœur du mur.
        const ligne = (decalage: number, w: number, hex: string) => {
          const p1 = px({ x: baie.a.x + baie.n.x * decalage, z: baie.a.z + baie.n.z * decalage });
          const p2 = px({ x: baie.b.x + baie.n.x * decalage, z: baie.b.z + baie.n.z * decalage });
          traitsMenuiserie.push({ pts: [p1, p2], w, c: hex });
        };
        // Le bleu doux des fenêtres (voir `ui/encreElec`), dormant et vitrage.
        ligne(baie.plus, 0.7, BLEU_FENETRE);
        ligne(-baie.moins, 0.7, BLEU_FENETRE);
        ligne(baie.coeur + 0.015, 0.8, BLEU_FENETRE);
        ligne(baie.coeur - 0.015, 0.8, BLEU_FENETRE);
      } else {
        // Ouverture sans menuiserie — ou porte de garage, qui ne bat pas :
        // double trait dans la trouée.
        // Au cœur du mur : décalé vers le dehors pour un mur relevé d'un côté.
        const nx = baie ? baie.n.x : -dz / len;
        const nz = baie ? baie.n.z : dx / len;
        const k = baie?.coeur ?? 0;
        const ca = baie?.a ?? o.a;
        const cb = baie?.b ?? o.b;
        const color = !colorOpenings ? GREY : o.type === 'window' ? SKY : o.garage ? AMBER : GREY;
        for (const decal of [k + WALL_T / 4, k - WALL_T / 4]) {
          traitsMenuiserie.push({
            pts: [px({ x: ca.x + nx * decal, z: ca.z + nz * decal }), px({ x: cb.x + nx * decal, z: cb.z + nz * decal })],
            w: 1,
            c: color,
          });
        }
      }
    }
    // Les volets : battants ouverts contre la façade, ou le tablier roulé en tireté.
    for (const p of posesDesVolets(walls, openings, ctx.rooms)) {
      for (const t of traitsDuVolet(p)) traitsMenuiserie.push({ pts: t.pts.map(px), w: 0.5, c: BLEU_FENETRE, tirete: t.tirete });
    }
    for (const t of traitsMenuiserie) encre.trait(t.pts, Math.max(0.8, t.w));
    // Les gaines, en faisceau : elles passent sous les mots comme le reste.
    const gainesDuPlan =
      ctx.routes && ctx.routes.length > 0 ? ecarterLesGaines(ctx.routes) : [];
    for (const r of gainesDuPlan) {
      if (r.path.length >= 2) encre.trait(r.path.map(px), 0.8);
    }

    /**
     * LES MOTS DE L'APPAREILLAGE S'INSCRIVENT AVANT LES COTES.
     *
     * Mesuré sur trente cadrages du plan de référence : **47 chevauchements
     * sur 2 494 étiquettes** (banc `cotespdfsanschoc`). Le sigle d'un
     * appareil — « 20A », « 32A », « TV » — et son repère de circuit
     * s'écrivaient au moment du symbole, c'est-à-dire APRÈS les cotes, et
     * SANS INTERROGER la réserve : ils poussaient leur boîte dedans une fois
     * écrits, ce qui protégeait les suivants et personne d'autre. D'où
     * « 0,90 » de menuiserie barré par « 32A », et « 1,20 » par un « 9 ».
     *
     * C'EST L'ORDRE DES LIBERTÉS, et il était à l'envers. Un sigle tient à
     * son symbole : il le nomme, il ne peut pas partir ailleurs. Une cote
     * glisse le long de son propre trait sans rien perdre. C'est donc au
     * sigle de s'inscrire d'abord et à la cote de s'écarter — la même règle
     * que les numéros de mur juste au-dessus, et que le plan à l'écran.
     *
     * ILS SE DESSINENT PLUS BAS, à la place retenue ici. La boîte réservée
     * EST la boîte écrite : elles se calculaient séparément — le fond
     * réservait cinq points et demi de haut là où le texte en occupe quatre,
     * décalé de deux — et deux calculs de la même chose finissent par
     * diverger.
     */
    const murQuads = wallQuads(walls);
    const murParIdent = new Map(walls.map((w) => [w.id, w]));
    const poses = (ctx.fixtures ?? [])
      .map((f) => {
        const w = murParIdent.get(f.wallId);
        if (!w) return null;
        const face = wallFace(w, murQuads.get(w.id), f.side);
        return { f, face, along: faceX(face, f.along) };
      })
      .filter((v): v is NonNullable<typeof v> => !!v);
    /**
     * UN ENSEMBLE SE DESSINE UNE FOIS, avec tous ses postes.
     *
     * Le papier dessinait un symbole PAR APPAREIL : une double prise sortait
     * en deux symboles distants de 71 mm — deux pixels à l'échelle d'un
     * logement — qui se recouvraient. Sur le mur, c'est pourtant UNE plaque,
     * à deux mécanismes.
     */
    const lots = new Map<string, typeof poses>();
    for (const v of poses) {
      const cle = v.f.group
        ? `g:${v.f.group}:${v.f.wallId}:${v.f.side}`
        : `s:${v.f.id}`;
      const l = lots.get(cle);
      if (l) l.push(v);
      else lots.set(cle, [v]);
    }
    const unites = [...lots.values()].map((membres) => {
      const tri = [...membres].sort((a, b) => a.along - b.along);
      const xs = tri.map((m) => m.along);
      return {
        f: tri[0].f,
        face: tri[0].face,
        // Le symbole se pose au MILIEU de la plaque : c'est ce qu'on voit
        // sur le mur, et ce que l'écran dessine déjà.
        along: (Math.min(...xs) + Math.max(...xs)) / 2,
        postes: tri.flatMap((m) => postsOf(m.f.kind)),
        membres: tri,
      };
    });
    const ECHELLE_SYMBOLE = 0.5;
    // L'échelonnement compte les PLAQUES, pas les postes : deux appareils
    // d'un même ensemble ne s'écartent pas l'un de l'autre.
    const ranks = stackRanks(
      unites.map((v) => ({
        id: v.f.id,
        wallId: v.f.wallId,
        side: v.f.side,
        x: v.along,
      })),
      // Deux symboles de onze points ne se posent pas l'un sur l'autre.
      Math.max(0.12, (SYMBOL_SPAN * ECHELLE_SYMBOLE) / scale),
    );
    /*
      OÙ SORT LE SYMBOLE DU MUR — contre lui, comme sur le plan
      d'architecte : deux centimètres d'air plus ce que le symbole descend
      vers son mur ; le rang échelonne les suivants le long de leur filet.
      Posé sur la face EXTÉRIEURE d'une façade, il franchit d'abord sa
      surépaisseur (`pocheDesMurs`) : sinon il tombait dans le dessin des
      baies.
    */
    const dehorsDesMurs = cotesExterieurs(walls, parts);
    const murDeLAppareil = new Map(walls.map((w) => [w.id, w]));
    const bandeDehors = (g: Fixture) => {
      const w = murDeLAppareil.get(g.wallId);
      return w && w.epaisseur === undefined && dehorsDesMurs.get(g.wallId) === g.side ? SUREPAISSEUR_FACADE : 0;
    };
    const porteeDe = new Map(
      unites.map((v) => [
        v.f.id,
        { portee: porteeVersLeMur(symboleCompact(v.postes, v.f.kind).symbole), bande: bandeDehors(v.f) },
      ]),
    );
    const sortieDuMur = (id: string) => {
      const p0 = porteeDe.get(id);
      return 0.02 + (p0?.bande ?? 0) + ((p0?.portee ?? 10) * ECHELLE_SYMBOLE) / scale + (ranks.get(id) ?? 0) * 0.24;
    };
    /**
     * L'EMPAN DU SYMBOLE COMPOSÉ — ce qui l'entoure se pose dessus.
     *
     * Un rond fait pour un poste laissait les symboles d'un ensemble de
     * trois déborder des deux côtés. Le rayon suit donc l'empan RÉEL : même
     * pas d'entraxe que `postsSymbol`, demi-symbole aux extrémités, le tout
     * à l'échelle du dessin.
     */
    const rayonDuSymbole = (n: number) =>
      6.5 +
      ((Math.max(1, n) - 1) *
        ((ENTRAXE / PLAQUE) * SYMBOL_SPAN) *
        ECHELLE_SYMBOLE) /
        2;
    /** La taille des mots qui accompagnent un symbole. */
    const TAILLE_SIGLE = 6;
    /** Le mot de chaque symbole (« 2 », « RJ45 »…), à la place retenue. */
    const motsDesSymboles = new Map<string, { texte: string; base: { x: number; y: number }; taille: number }>();
    /** Un mot retenu ici, dessiné plus bas, à la place qu'il a trouvée. */
    const motsAppareil: {
      texte: string;
      x: number;
      y: number;
      couleur: string;
      bold: boolean;
    }[] = [];
    /*
      LES SYMBOLES S'ENCRENT AVANT LE PREMIER SIGLE — le disque de chaque
      plaque, le filet qui la relie au mur, les liens de commande : un sigle
      qui se pose ne doit tomber ni sur son voisin, ni sur un trait.
    */
    /*
      TOUS LES SYMBOLES, AVANT LE PREMIER MOT — « ×3 », « FO », « ×3 » s'écrivaient
      l'un sur l'autre : chaque mot se posait sans connaître les symboles encore
      à venir, et retombait à sa première place quand tout était pris.
    */
    const ronds = unites.flatMap(({ f, face, along, postes }) => {
      const x = Math.max(0, Math.min(face.len, along));
      const [a, q] = [px(facePoint(face, x, 0.02)), px(facePoint(face, x, sortieDuMur(f.id)))];
      const n = Math.ceil(Math.hypot(a.x - q.x, a.y - q.y) / 2);
      const { fois } = symboleCompact(postes, f.kind);
      return [
        { id: f.id, x: q.x, y: q.y, r: rayonDuSymbole(fois ? 1 : postes.length) - 0.5 },
        // Le filet qui le tient au mur.
        ...Array.from({ length: n }, (_, k) => ({ id: f.id, x: q.x + ((a.x - q.x) * (k + 1)) / n, y: q.y + ((a.y - q.y) * (k + 1)) / n, r: 1 })),
      ];
    });
    const surUnVoisin = (id: string, b: { x: number; y: number; w: number; h: number }) =>
      ronds.some((o) => o.id !== id && Math.hypot(Math.max(b.x - o.x, 0, o.x - b.x - b.w), Math.max(b.y - o.y, 0, o.y - b.y - b.h)) < o.r);
    for (const { f, face, along, postes, membres } of unites) {
      const x = Math.max(0, Math.min(face.len, along));
      const q = px(facePoint(face, x, sortieDuMur(f.id)));
      if (!dansLeCadre(q)) continue;
      /*
        LE MOT DE L'ARCHITECTE SE POSE ICI, AVANT SON DISQUE — « 2 »,
        « RJ45 », « LV » (voir `libelleDuSymbole`). Sa place d'abord (dans le
        rond, au bout de la tige), puis sur les côtés, puis plus loin : la
        première qui ne tombe ni sur un trait ni sur un mot. Il est encré et
        retenu aussitôt — les cotes et les cartouches l'évitent ensuite.
      */
      const lib = libelleDuSymbole(postes, f.kind, f.usage);
      if (lib) {
        const a0 = px(facePoint(face, x, 0.02));
        const Lw = Math.hypot(a0.x - q.x, a0.y - q.y) || 1;
        const versLeMur = { x: (a0.x - q.x) / Lw, y: (a0.y - q.y) / Lw };
        /*
          LISIBLE IMPRIMÉ — revues « dessins » et « typographie » : le mot
          rétrécissait avec le symbole, « RJ45 » à 2,9 pt, « LV » à 3. Il ne
          descend plus sous 6 pt, en gras ; s'il ne tient plus dans le rond,
          il se pose à côté, à la première place libre. Et un nombre de
          postes s'écrit « ×3 », comme dans la légende.
        */
        const t = Math.max(6, lib.taille * ECHELLE_SYMBOLE * 1.15);
        const texte = lib.compte && /^\d+$/.test(lib.texte) ? `×${lib.texte}` : lib.texte;
        const dedans = lib.ou.x === 0 && lib.ou.y > 0;
        // Le rond fait treize unités de symbole : ce qui est plus large en sort.
        const tientDansLeRond = largeurDuTexte(texte, t, true) <= 13 * ECHELLE_SYMBOLE;
        const essais = [
          ...(dedans && !tientDansLeRond ? [] : [lib.ou]),
          ...(dedans ? [{ x: 0, y: -9 }] : []),
          { x: 13, y: 0 },
          { x: -13, y: 0 },
          { x: 0, y: -16 },
          // Un voisin de chaque côté (le four entre deux prises triples) : de
          // biais, puis un cran plus loin, plutôt que mot sur mot.
          { x: 11, y: -11 },
          { x: -11, y: -11 },
          { x: 0, y: -24 },
          { x: 17, y: -17 },
          { x: -17, y: -17 },
          { x: 24, y: 0 },
          { x: -24, y: 0 },
          { x: 0, y: -36 },
          { x: 26, y: -26 },
          { x: -26, y: -26 },
        ];
        let choisi: ReturnType<typeof boiteDuMot> | null = null;
        let passable: ReturnType<typeof boiteDuMot> | null = null;
        for (const ou of essais) {
          const anc = pointDuSymbole(ou, 0, 0, ECHELLE_SYMBOLE, versLeMur);
          const L = Math.hypot(anc.x, anc.y) || 1;
          const auCentre = ou === lib.ou && dedans;
          const larg = largeurDuTexte(texte, t, true);
          const haut = t * 0.72;
          const demi = auCentre ? 0 : (Math.abs(anc.x / L) * larg + Math.abs(anc.y / L) * haut) / 2;
          const mot = boiteDuMot(texte, q.x + (anc.x / L) * (L + demi), q.y + (anc.y / L) * (L + demi), t);
          if (!dansLeCadre(mot.base) || !libre(mot.boite) || surUnVoisin(f.id, mot.boite)) continue;
          // À défaut de blanc, sur un trait du plan : jamais sur un autre mot ni un symbole.
          passable ??= mot;
          if (encre.sous(mot.boite) === 0) {
            choisi = mot;
            break;
          }
        }
        // Rien de libre autour de lui : il se tait, la légende et la liste le disent.
        choisi ??= passable;
        if (choisi) {
          encre.boite(choisi.boite);
          posees.push(choisi.boite);
          motsDesSymboles.set(f.id, { texte, base: choisi.base, taille: t });
        }
      }
      encre.disque(q, rayonDuSymbole(postes.length));
      encre.segment(px(facePoint(face, x, 0.02)), q, 0.8);
      for (const cid of membres.flatMap((m) => m.f.commands ?? [])) {
        const cible = unites.find((u) => u.membres.some((m) => m.f.id === cid));
        if (!cible) continue;
        const de = facePoint(face, x, sortieDuMur(f.id));
        const vers = facePoint(
          cible.face,
          Math.max(0, Math.min(cible.face.len, cible.along)),
          sortieDuMur(cible.f.id),
        );
        encre.trait(linkCurve({ x: de.x, z: de.z }, { x: vers.x, z: vers.z }).map(px), 0.8);
      }
    }
    for (const cl of ctx.ceiling ?? []) {
      for (const fid of cl.commands ?? []) {
        const f = (ctx.fixtures ?? []).find((v) => v.id === fid);
        const w = f ? murParIdent.get(f.wallId) : undefined;
        if (!f || !w) continue;
        const face = wallFace(w, murQuads.get(w.id), f.side);
        // Depuis le symbole de l'interrupteur, là où le lien se dessine.
        const depart = facePoint(face, faceX(face, f.along), sortieDuMur(f.id));
        const arrivee = cl.trace
          ? pointDAccroche(cl, { x: depart.x, z: depart.z })
          : linkAnchor({ x: depart.x, z: depart.z }, cl.at, CEILINGS[cl.kind].d * 0.7);
        encre.trait(linkCurve({ x: depart.x, z: depart.z }, arrivee).map(px), 0.8);
      }
    }
    /* LES LAMPES D'UN PARTICULIER retiennent leur place, elles aussi : ni nom, ni cote par-dessus. */
    const lampes = dessinsDesLampes(ctx, murParIdent, murQuads);
    const disquesDesLampes = lampes.flatMap(boiteDeLaLampe).map((b) => {
      const q = px(b);
      const bord = px({ x: b.x + Math.max(b.rx, b.rz), z: b.z });
      return { x: q.x, y: q.y, r: Math.max(LAMPE_MINI, Math.hypot(bord.x - q.x, bord.y - q.y)) + 1.5 };
    });
    for (const q of disquesDesLampes) encre.disque(q, q.r);
    /*
      LES NUMÉROS DE MUR S'INSCRIVENT AVANT LES COTES — et APRÈS l'encre
      des symboles : revues du dossier, « les numéros 14, 15 et 16 sont
      recouverts par des symboles de prise ». Ils cherchaient leur place sur
      une carte où les appareils n'étaient pas encore encrés.

      Ils se DESSINENT en dernier (ce sont des annotations posées sur le
      plan fini), mais leur place ne se discute pas : un numéro tient sur
      son mur, au milieu de son épaisseur — voir `placeDuNumero`. Il réserve
      sa place tout de suite, et les cotes s'en écartent au lieu de se faire
      recouvrir dix mille points plus loin. La place retenue est celle que
      le dessin relira.
    */
    const numerosPoses = new Map<
      string,
      { n: number; x: number; y: number; taille: number; couleur: string }
    >();
    {
      const numeros = wallNumbers(ctx);
      const centre = centreDesMurs(walls);
      for (const w of walls) {
        const n = numeros.get(w.id);
        if (!n) continue;
        const q = placeDuNumero(w, openings, n, scale, px, centre, poche.contours, encre, libre);
        numerosPoses.set(w.id, { n, ...q });
        posees.push(q.boite);
        // Hors du poché, le numéro est un mot posé sur le blanc : il réserve
        // aussi sa place sur la carte.
        if (q.couleur !== '#FFFFFF') encre.boite(q.boite);
      }
    }

    /*
      LES REPÈRES DES MENUISERIES — relevé du patron, plans « MEX » du
      dossier d'architecte à l'appui : chaque baie porte son repère (P1, F1,
      B1…), celui du carnet des menuiseries, dans une étiquette cernée.
      Côté dehors pour une baie de façade, côté pièce sinon ; glissée le
      long de la baie, la place la plus blanche gagne. Elle se réserve
      AVANT les cotes, comme les numéros de mur : ce sont les cotes qui
      s'écartent.
    */
    const reperesPoses: { texte: string; boite: Boite }[] = [];
    // Pas sur la feuille des gaines (sa surcouche) ; sur le plan coté et
    // sur la feuille « Projet », qui les demande (revue « architecte »).
    if (ctx.reperesMenuiseries && !extra?.overlay) {
      const centreR = centreDesMurs(walls);
      for (const l0 of carnetDesMenuiseries(walls, openings, ctx.rooms, ctx.roomNames)) {
        const l = { ...l0, repere: ctx.reperesDuCarnet?.get(l0.id) ?? l0.repere };
        const o = openings.find((x) => x.id === l.id);
        if (!o) continue;
        const L = segLength(o);
        if (L < 1e-3) continue;
        const u = { x: (o.b.x - o.a.x) / L, z: (o.b.z - o.a.z) / L };
        let nrm = { x: -u.z, z: u.x };
        const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
        // +n vers le dehors (loin du centre du logement).
        if ((centreR.x - m.x) * nrm.x + (centreR.z - m.z) * nrm.z > 0) nrm = { x: -nrm.x, z: -nrm.z };
        const hote = porteurDe(o, walls);
        const demi = (hote ? epaisseurDe(hote) : WALL_T) / 2;
        const facade = !dansLeBati(walls, { x: m.x + nrm.x * (demi + 0.3), z: m.z + nrm.z * (demi + 0.3) });
        const larg = 0.62 * TAILLE_REPERE * l.repere.length + 4;
        const haut = TAILLE_REPERE + 3;
        const candidats: { b: Boite; cout: number }[] = [];
        for (const cote of facade ? [1, -1] : [-1, 1]) {
          const ecart = demi + (cote === 1 && facade ? SUREPAISSEUR_FACADE : 0) + (haut / 2 + 2.5) / scale;
          for (const glisse of [0, -0.3, 0.3, -0.45, 0.45]) {
            const t = glisse * L;
            const c = px({ x: m.x + u.x * t + nrm.x * cote * ecart, z: m.z + u.z * t + nrm.z * cote * ecart });
            const b = { x: c.x - larg / 2, y: c.y - haut / 2, w: larg, h: haut };
            if (!dansLaFenetre(b) || !libre(b)) continue;
            candidats.push({ b, cout: encre.sous(b) * 10 + Math.abs(glisse) * 3 + (cote === (facade ? 1 : -1) ? 0 : 2) });
          }
        }
        candidats.sort((p, q) => p.cout - q.cout);
        const choix = candidats[0];
        if (!choix) continue;
        reserver(choix.b);
        reperesPoses.push({ texte: l.repere, boite: choix.b });
      }
    }

    /**
     * LE PLAFOND ANNONCE SES PASTILLES ET SES SIGLES, LUI AUSSI AVANT LES
     * COTES.
     *
     * Le sigle d'un plafonnier — « SP », « DCL », « DAAF » — n'a aucune
     * liberté : il tient sous SON symbole, sinon il ne nomme plus rien.
     * C'était écrit dans le code, et pourtant il passait EN DERNIER : il ne
     * s'écartait que de ses semblables et des disques, jamais du reste de la
     * feuille. Sur la mesure : « DAAF » sur un repère de circuit, « SP » sur
     * le cartouche « 9,0 m² ».
     *
     * Il s'inscrit donc ici, avec les mots de l'appareillage, dans le même
     * ordre des libertés — et ce sont les cotes qui s'écartent.
     */
    const plafondPose = ctx.ceiling ?? [];
    /**
     * LE DISQUE DU SYMBOLE se retient avant tout le reste.
     *
     * Un symbole de plafond ne pose plus de fond blanc, mais sa place reste
     * réservée : une cote écrite dessous se lisait à moitié — sur la
     * capture, « 243 » se lisait « 24 », le dernier chiffre mangé par le
     * spot qu'il servait justement à poser.
     */
    const pastillesPlafond: Boite[] = [];
    for (const cl of plafondPose) {
      // Un ruban LED retient son tracé, pas un disque.
      if (cl.trace && cl.trace.length >= 2) {
        encre.trait((cl.ferme ? [...cl.trace, cl.trace[0]] : cl.trace).map(px), 2.2);
        continue;
      }
      const q = px(cl.at);
      if (!dansLeCadre(q)) continue;
      const r =
        Math.max(
          RAYON_PLAFOND_MIN,
          Math.min(RAYON_PLAFOND_MAX, (CEILINGS[cl.kind].d / 2) * scale),
        ) + 2;
      pastillesPlafond.push({ x: q.x - r, y: q.y - r, w: r * 2, h: r * 2 });
      encre.disque(q, r - 2);
    }
    posees.push(...pastillesPlafond);

    /*
      LES TRAITS DU PLAFOND SE DÉCIDENT ICI, AVANT LE PREMIER MOT — relevé du
      patron : « fais pareil pour le plan électrique et le plan du plafond ».

      Les cotes de pose partaient de chaque appareil vers le mur de gauche et
      celui du haut, quoi qu'il y ait sur le chemin, et elles se traçaient en
      dernier : leur tireté barrait les « SP », les « DCL », les repères de
      circuit posés avant elles. Elles se décident donc ici, et s'encrent :
      ce qui s'écrit ensuite les évite.

        — chaque cote choisit SON MUR : à gauche ou à droite, en haut ou en
          bas — le chemin le plus blanc, le plus court à égalité. L'une ou
          l'autre pose l'appareil : on tend le mètre depuis le mur qu'on veut ;
        — une LIGNE de spots alignés ne se cote qu'une fois en travers : dix
          spots à 1,20 m du même mur, c'est une mesure, pas dix ;
        — la CHAÎNE d'une ligne (du mur au premier, entre chacun, du dernier
          au mur) s'encre elle aussi.
    */
    const cosP = Math.cos(trame);
    const sinP = Math.sin(trame);
    const rayonPlafond = (cl: CeilingFixture) =>
      Math.max(RAYON_PLAFOND_MIN, Math.min(RAYON_PLAFOND_MAX, (CEILINGS[cl.kind].d / 2) * scale));
    /*
      UNE LIGNE DE SPOTS SE COTE UNE FOIS, PAS DEUX.

      Relevé du patron, capture à l'appui : « les 3 spots au centre de la
      pièce sont recouverts de chiffres sur leur droite, on ne comprend pas
      si c'est la distance entre les spots ou autre ». La chaîne gagne dans
      l'axe de la ligne : c'est elle qu'on suit sur le chantier, cordeau
      tendu. Un spot en ligne ne porte donc plus de cote de pose DANS l'axe
      de sa ligne.
    */
    const axeDeLigne = new Map<string, { x: number; z: number }>();
    for (const row of new Set(plafondPose.map((cl) => cl.row).filter((r): r is string => !!r))) {
      const lot = plafondPose.filter((cl) => cl.row === row);
      if (lot.length < 2) continue;
      let a = lot[0];
      let b = lot[0];
      let max = -1;
      for (const u of lot) {
        for (const v of lot) {
          const dd = Math.hypot(u.at.x - v.at.x, u.at.z - v.at.z);
          if (dd > max) {
            max = dd;
            a = u;
            b = v;
          }
        }
      }
      if (max < 1e-6) continue;
      axeDeLigne.set(row, { x: (b.at.x - a.at.x) / max, z: (b.at.z - a.at.z) / max });
    }
    /** Les chaînes des lignes, segment par segment, telles qu'elles se traceront. */
    const chainesPlafond: { a: Pt; b: Pt; val: number }[] = [];
    for (const row of new Set(plafondPose.map((cl) => cl.row).filter(Boolean))) {
      const lot = plafondPose.filter((cl) => cl.row === row);
      const chaine = ceilingChain(lot, walls, trame);
      if (!chaine) continue;
      const jalons: ({ x: number; z: number } | null)[] = [
        chaine.bouts[0],
        ...chaine.points,
        chaine.bouts[1],
      ];
      chaine.cotes.forEach((val, i) => {
        const A = jalons[i];
        const B = jalons[i + 1];
        if (val === null || !A || !B) return;
        const a = px(A);
        const b = px(B);
        if (!dansLeCadre(a) || !dansLeCadre(b)) return;
        if (Math.hypot(b.x - a.x, b.y - a.y) < 14) return;
        chainesPlafond.push({ a, b, val });
        encre.segment(a, b, 0.8);
      });
    }
    /** Les cotes de pose, chacune vers le mur au chemin le plus blanc. */
    const cotesDePlafond: { a: Pt; b: Pt; dist: number }[] = [];
    {
      const dejaEnTravers = new Map<string, number[]>();
      // Un ruban LED ne se cote pas depuis son premier point : son tracé le dit.
      for (const cl of extra?.hideCotesPose ? [] : plafondPose.filter((c) => !c.trace)) {
        const q0 = px(cl.at);
        if (!dansLeCadre(q0)) continue;
        const r = rayonPlafond(cl);
        for (const axe of [
          { x: -cosP, z: -sinP },
          { x: sinP, z: -cosP },
        ]) {
          // Dans l'axe de sa propre ligne, la chaîne dit déjà tout.
          const sien = cl.row ? axeDeLigne.get(cl.row) : undefined;
          if (sien && Math.abs(sien.x * axe.x + sien.z * axe.z) > 0.9) continue;
          let mieux: { a: Pt; b: Pt; dist: number; cout: number } | null = null;
          for (const sens of [1, -1]) {
            const dir = { x: axe.x * sens, z: axe.z * sens };
            const dist = castToWall(cl.at, dir, walls);
            if (dist === null || dist < 0.02) continue;
            const b = px({ x: cl.at.x + dir.x * dist, z: cl.at.z + dir.z * dist });
            if (!dansLeCadre(b)) continue;
            const L = Math.hypot(b.x - q0.x, b.y - q0.y) || 1;
            const depart = {
              x: q0.x + ((b.x - q0.x) / L) * (r + 1.5),
              y: q0.y + ((b.y - q0.y) / L) * (r + 1.5),
            };
            const cout = encre.leLong(depart, b) + L * 0.04;
            if (!mieux || cout < mieux.cout) mieux = { a: q0, b, dist, cout };
          }
          if (!mieux) continue;
          // Une ligne alignée se cote une fois en travers.
          if (sien) {
            const cle = `${cl.row}|${cleDuNombre(axe.x)}`;
            const vus = dejaEnTravers.get(cle) ?? [];
            if (vus.some((v) => Math.abs(v - mieux!.dist) < 0.01)) continue;
            dejaEnTravers.set(cle, [...vus, mieux.dist]);
          }
          cotesDePlafond.push({ a: mieux.a, b: mieux.b, dist: mieux.dist });
          encre.segment(mieux.a, mieux.b, 0.8);
        }
      }
    }

    /*
      PLUS DE SIGLE SOUS LES APPAREILS DE PLAFOND — relevé du patron : « les
      "DCL" etc. ne sont pas utiles ». Le symbole dit déjà ce qu'est
      l'appareil, et la légende le nomme : le mot ne faisait qu'ajouter de
      l'écriture là où l'on vient lire les symboles. La table reste, vide :
      ce qui la consultait n'a plus rien à éviter.
    */
    const siglesPose = new Map<string, Boite>();

    /*
      PLUS DE MOTS À CÔTÉ DES SYMBOLES, NI SIGLES NI REPÈRES DE CIRCUIT — relevé
      du patron : « sur le plan, enlève les infos inutiles aux pros, comme les
      "C2, C4", qui ne sont pas utiles sur ce plan de cotes ». Le plan coté
      dit OÙ ; le circuit de chaque appareil se lit sur le schéma unifilaire
      et sur l'élévation de son mur, là où l'on tire les gaines.
    */

    /**
     * PUIS LE CARTOUCHE DE LA PIÈCE — avant les cotes, et il CÈDE LIGNE PAR
     * LIGNE.
     *
     * C'est la règle du dossier imprimé, et c'est celle que l'écran a
     * adoptée : « le cartouche évite les sigles, la cote évite les deux ».
     * Un nom de pièce se lit n'importe où DANS sa pièce ; une cote est
     * attachée à ce qu'elle mesure. Le papier faisait l'inverse — le
     * cartouche passait en dernier et ne cherchait qu'à monter ou descendre
     * de trente-quatre points. Quand il ne trouvait rien, il s'écrivait
     * quand même : sur la mesure, « SP » disparaissait sous « 9,0 m² ».
     *
     * DEUX LIBERTÉS, ET DANS CET ORDRE. Il se décale d'abord — en hauteur,
     * puis de côté, sans quitter sa pièce. Et s'il ne trouve toujours rien,
     * il se fait plus petit : le nom ABRÉGÉ, la surface en dessous.
     *
     * JAMAIS SANS SA SURFACE — revue « Nadia », métreuse : le repli était le
     * nom seul, et le séjour et l'entrée de l'exemple sortaient sans leurs
     * m². Un plan de logement sans surface oblige à chercher la feuille du
     * métré pour chaque pièce ; un nom abrégé (« Séj. ») se lit toujours.
     */
    interface CartoucheDePiece extends Boite {
      cx: number;
      cy: number;
      avecAire: boolean;
      /** Une pièce étroite écrit SES lignes, debout s'il le faut (voir `aLEtroit`). */
      lignes?: { texte: string; corps: number; gras: boolean }[];
      debout?: boolean;
    }
    const cartouchesPose = new Map<string, CartoucheDePiece>();
    const dimensionsPose = new Map<string, { texte: string; x: number; y: number }>();
    if (showSurfaces) {
      /*
        PLUS DISCRET — relevé du patron : « les noms de pièces sont trop
        imposants et mal placés, gênant la visibilité des éléments
        électriques ». Deux crans de moins, et il se tient à trois points de
        tout ce qui est encré (voir `candidat`).
      */
      const gros = parts.length === 1 ? 11 : 8.5;
      const petit = parts.length === 1 ? 8.5 : 7;
      /*
        LES PLACES, EN ANNEAUX AUTOUR DU MILIEU — c'est là qu'on va chercher
        le nom d'une pièce, et l'on s'en éloigne le moins possible.

        Une grille de neuf points en croix ne suffisait pas : dans une
        chambre chargée de spots et de sigles, aucune des neuf n'était libre
        et le cartouche retombait sur sa place d'origine, par-dessus un
        « SP ». On balaie donc tout le voisinage, du plus proche au plus
        loin — c'est ce que fait l'écran depuis `cotessanschoc`.
      */
      const PAS_CARTOUCHE = 9;
      const ecarts: [number, number][] = [];
      for (let i = -10; i <= 10; i++) {
        for (let j = -10; j <= 10; j++) {
          ecarts.push([i * PAS_CARTOUCHE, j * PAS_CARTOUCHE]);
        }
      }
      ecarts.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
      /*
        À CÔTÉ D'UNE LAMPE, ON CHERCHE PLUS FIN. Au milieu de la pièce, elle
        prend la place du nom ; tous les neuf points, il manquait d'un point le
        blanc d'à côté et s'écrivait sur la machine à laver. Sans lampe, rien
        ne change.
      */
      const ecartsFins: [number, number][] = [];
      if (disquesDesLampes.length > 0) {
        for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) ecartsFins.push([i * 3, j * 3]);
        ecartsFins.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
      }
      /**
       * IL NE SORT PAS DE SA PIÈCE.
       *
       * Un cartouche posé dans le couloir d'à côté ne nomme plus rien — et
       * il est pire qu'un cartouche gênant : on croit lire le nom de la
       * pièce où il se trouve. Le contour de la pièce, projeté sur la page,
       * borne donc la recherche.
       */
      const dansLaPiece = (contour: Pt[], q: Pt) => {
        let dedans = false;
        for (let i = 0, j = contour.length - 1; i < contour.length; j = i++) {
          const a = contour[i];
          const b = contour[j];
          if (
            a.y > q.y !== b.y > q.y &&
            q.x < ((b.x - a.x) * (q.y - a.y)) / (b.y - a.y) + a.x
          ) {
            dedans = !dedans;
          }
        }
        return dedans;
      };
      /*
        JAMAIS SUR UN SYMBOLE — revue « dessins » : le plafonnier du Bureau
        et celui de l'Entrée disparaissaient, délavés, sous le fond blanc de
        l'étiquette de pièce. Les disques des appareils (muraux et de
        plafond) sont interdits au cartouche ; il préfère un meuble, ou une
        place plus loin dans la pièce.
      */
      const disquesSymboles: { x: number; y: number; r: number }[] = [
        ...disquesDesLampes,
        ...(ctx.ceiling ?? []).map((cl) => {
          const q = px(cl.at);
          return { x: q.x, y: q.y, r: rayonPlafond(cl) + 1.5 };
        }),
        ...unites.map(({ f, face, along, postes }) => {
          const q = px(facePoint(face, Math.max(0, Math.min(face.len, along)), sortieDuMur(f.id)));
          return { x: q.x, y: q.y, r: rayonDuSymbole(postes.length) + 1 };
        }),
      ];
      const surUnSymbole = (b: Boite) =>
        disquesSymboles.some((c) => {
          const nx = Math.max(b.x, Math.min(c.x, b.x + b.w));
          const ny = Math.max(b.y, Math.min(c.y, b.y + b.h));
          return Math.hypot(nx - c.x, ny - c.y) < c.r;
        });
      /** De combien une boîte mord sur les symboles, en points. */
      const couvertDe = (b: Boite) =>
        disquesSymboles.reduce((t, c) => {
          const nx = Math.max(b.x, Math.min(c.x, b.x + b.w));
          const ny = Math.max(b.y, Math.min(c.y, b.y + b.h));
          return t + Math.max(0, c.r - Math.hypot(nx - c.x, ny - c.y));
        }, 0);
      for (const part of parts) {
        if (!part.surface) continue;
        const cp = px(part.labelAt);
        const label = roomNames[part.roomId] ?? '';
        const area = `${part.surface.exact ? '' : '≈ '}${frM2(part.surface.area)} m²`;
        /**
         * L'emprise du cartouche, avec ou sans sa ligne de surface — À LA
         * LARGEUR DE CE QUI S'ÉCRIT. Sans nom, la pièce dit « 21,0 m² » en
         * gras et « surface au sol » dessous : la réserve ne mesurait que la
         * surface, plus étroite que la ligne d'en dessous, et une cote venait
         * barrer « surface au sol » à l'endroit même que la réserve disait
         * libre. On mesure maintenant chaque ligne dessinée.
         */
        /*
          `avecAire` : le cartouche complet. Sans lui, le cartouche COMPACT —
          le nom abrégé et la surface, plus petits ; sans nom, la surface
          sans « surface au sol ». La surface ne cède jamais.
        */
        const abrege = nomAbrege(label);
        const emprise = (avecAire: boolean, cx: number, cy: number) => {
          const lignes: [string, number][] = label
            ? avecAire
              ? [
                  [label, gros * 1.05],
                  [area, petit],
                ]
              : [
                  [abrege, petit * 1.05],
                  [area, petit],
                ]
            : avecAire
              ? [
                  [area, (parts.length === 1 ? 12 : 9) * 1.05],
                  ['surface au sol', 6.5],
                ]
              : [[area, (parts.length === 1 ? 12 : 9) * 1.05]];
          const larg =
            Math.max(...lignes.map(([t, z], k) => largeurDuTexte(t, z, k === 0))) + 8;
          const haut = label ? (avecAire ? 23 : 19) : avecAire ? 25 : 14;
          return {
            x: cx - larg / 2,
            y: cy - (label ? (avecAire ? 11.5 : 9.5) : avecAire ? 12.5 : 7),
            w: larg,
            h: haut,
            cx,
            cy,
            avecAire,
          };
        };
        /*
          CE QUI SE CÈDE : la place du nom entier quand il y a un nom (il
          s'abrège, la surface reste) ; et sans nom, la ligne « surface au
          sol » — la surface reste, c'est l'information.
          Dans une entrée d'un mètre quatre-vingts, le cartouche complet ne
          trouvait de place que sur l'arc de la porte, et son fond blanc
          masquait ensuite la cote de la cloison.
        */
        const variantes = [true, false];
        const contour = (part.surface?.pts ?? []).map(px);
        /*
          ET SI RIEN N'EST LIBRE, IL EN DIT LE MOINS POSSIBLE.

          Le repli était le cartouche COMPLET à sa place d'origine : la
          pièce la plus chargée du plan — celle qui n'a justement pas de
          place — écopait de la plus grosse boîte. « 9,0 m² » s'écrivait
          alors par-dessus le sigle d'un spot. Le repli, c'est la dernière
          variante, pas la première : le cartouche compact, nom abrégé et
          surface.
        */
        let choisi: CartoucheDePiece = emprise(variantes[variantes.length - 1], cp.x, cp.y);
        let gene = true;
        /*
          SUR LE BLANC DE LA PIÈCE, pas sur un meuble ni sur un mur — voir la
          carte d'encre. Le cartouche pose un fond blanc : posé sur un canapé,
          il en effaçait la moitié, et posé contre un mur il rongeait le poché.
          On prend la place la plus proche du milieu qui ne couvre AUCUN trait
          — avec la surface d'abord, puis le nom seul ; et si toute la pièce
          est encombrée, la moins encrée, surface comprise.
        */
        /*
          ET IL LAISSE LA BANDE DES COTES. Le long de chaque mur, à l'intérieur,
          court la place où se cote une cloison ; un cartouche posé contre le
          mur la prenait toute, et la cote partait se loger dans la pièce
          voisine, en travers de ses meubles. Il s'en tient donc à quatorze
          points des murs quand il le peut — et s'en approche quand il le faut.
        */
        const entier = (b: Boite, marge = 0) =>
          contour.length < 3 ||
          [
            { x: b.x - marge, y: b.y - marge },
            { x: b.x + b.w + marge, y: b.y - marge },
            { x: b.x + b.w + marge, y: b.y + b.h + marge },
            { x: b.x - marge, y: b.y + b.h + marge },
          ].every((q) => dansLaPiece(contour, q));
        const candidat = (avecAire: boolean, propre: boolean, marge = 0, eviterSymboles = true, places = ecarts, air = 3) => {
          let mieux: ReturnType<typeof emprise> | null = null;
          let cout = Infinity;
          for (const [dx, dy] of places) {
            const q = { x: cp.x + dx, y: cp.y + dy };
            if (contour.length >= 3 && !dansLaPiece(contour, q)) continue;
            const b = emprise(avecAire, q.x, q.y);
            if (!libre(b) || !entier(b, marge)) continue;
            if (eviterSymboles && surUnSymbole(b)) continue;
            // Trois points d'air autour : un nom collé à une prise la cache
            // autant qu'un nom posé dessus.
            const tache = encre.sous({ x: b.x - air, y: b.y - air, w: b.w + 2 * air, h: b.h + 2 * air });
            if (propre) {
              if (tache === 0) return b;
              continue;
            }
            const c = tache + Math.hypot(dx, dy) * 0.05;
            if (c < cout) {
              cout = c;
              mieux = b;
            }
          }
          return mieux;
        };
        /*
          SI LA PIÈCE N'A PAS UNE PLACE SANS SYMBOLE, celle qui en couvre le
          moins, et le moins possible : dans une entrée de deux mètres, le
          nom glisse à côté du point lumineux plutôt que dessus.
        */
        const moinsCouvrant = (avecAire: boolean) => {
          let mieux: ReturnType<typeof emprise> | null = null;
          let cout = Infinity;
          for (const [dx, dy] of ecarts) {
            const q = { x: cp.x + dx, y: cp.y + dy };
            if (contour.length >= 3 && !dansLaPiece(contour, q)) continue;
            const b = emprise(avecAire, q.x, q.y);
            // Tout se paie ici, rien n'est exclu : un mot voisin, le bord de la
            // pièce, et surtout un symbole couvert.
            const gene0 = (libre(b) ? 0 : 25) + (entier(b) ? 0 : 60);
            const c0 = couvertDe(b) * 10 + gene0 + Math.hypot(dx, dy) * 0.05;
            if (c0 < cout) {
              cout = c0;
              mieux = b;
            }
          }
          return mieux;
        };
        // La surface est une information : elle passe avant la bande des
        // cotes, qui sait se replier ailleurs.
        const BANDE = 14;
        const trouve =
          candidat(variantes[0], true, BANDE) ??
          candidat(variantes[0], true, BANDE / 2) ??
          candidat(variantes[0], true) ??
          candidat(variantes[1], true, BANDE) ??
          candidat(variantes[1], true) ??
          candidat(variantes[0], true, 0, true, ecartsFins, 1) ??
          candidat(variantes[1], true, 0, true, ecartsFins, 1) ??
          candidat(variantes[0], false) ??
          candidat(variantes[1], false) ??
          moinsCouvrant(variantes[1]) ??
          candidat(variantes[1], false, 0, false);
        if (trouve) {
          choisi = trouve;
          gene = false;
        }
        /*
          UNE PIÈCE PLUS ÉTROITE QUE SON NOM — un cellier de 1,22 m, le WC d'un
          grand plateau : les lettres elles-mêmes tombaient sur les cloisons.
          Le nom passe sur deux lignes, puis s'abrège, puis se met debout,
          comme on l'écrit à la main dans un WC ; il ne se réduit qu'ensuite.
          La première mise en page qui tient entre les murs l'emporte.
        */
        /*
          `aToutPrix` : rien n'est libre. Au WC du T3 (1,16 × 1,06 m), la lampe,
          la cuvette et le numéro des murs prenaient tout, et « WC · 1,23 m² »
          s'écrivait sur la cloison, dont son fond effaçait le trait. Entre ses
          murs, ce qui gêne le moins ; jamais dessus.
        */
        const aLEtroit = (aToutPrix = false): CartoucheDePiece | null => {
          let dernier: CartoucheDePiece | null = null;
          let pire = Infinity;
          const plusLarge = (ls: string[], t: number) => Math.max(...ls.map((l) => largeurDuTexte(l, t, true)));
          /** Coupé à l'espace qui donne les deux lignes les plus courtes. */
          const enDeux = (nom: string, t: number) => {
            const signes = nom.split(' ');
            return signes
              .map((_, i) => [signes.slice(0, i).join(' '), signes.slice(i).join(' ')].filter(Boolean))
              // Une barre ou un tiret finit une ligne, il ne l'ouvre pas.
              .filter((ls) => !/^[^\p{L}\d]/u.test(ls[1] ?? ''))
              .reduce((a, b) => (plusLarge(b, t) < plusLarge(a, t) - 0.01 ? b : a), [nom]);
          };
          const pas = Array.from({ length: 41 }, (_, i) => i - 20);
          const places = pas
            .flatMap((i) => pas.map((j) => [i * 2.5, j * 6]))
            .sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
          for (const corps of [petit, 6, 5]) {
            const t = corps * 1.05;
            const noms = label ? [enDeux(label, t), [abrege], enDeux(abrege, t)] : [[]];
            for (const debout of [false, true]) {
              for (const nom of noms) {
                const lignes = [
                  ...nom.map((texte) => ({ texte, corps: t, gras: true })),
                  { texte: area, corps: label ? corps : t, gras: !label },
                ];
                const long = Math.max(...lignes.map((l) => largeurDuTexte(l.texte, l.corps, l.gras))) + 2;
                const epais = lignes.length * (corps + 1.2);
                let mieux: CartoucheDePiece | null = null;
                let cout = Infinity;
                for (const [dx, dy] of places) {
                  const q = { x: cp.x + dx, y: cp.y + dy };
                  if (contour.length >= 3 && !dansLaPiece(contour, q)) continue;
                  const [bw, bh] = debout ? [epais, long] : [long, epais];
                  const b = { x: q.x - bw / 2, y: q.y - bh / 2, w: bw, h: bh, cx: q.x, cy: q.y, avecAire: true, lignes, debout };
                  if (maconnerie.sous(b) > 0 || !entier(b)) continue;
                  const c = encre.sous(b) + Math.hypot(dx, dy) * 0.05;
                  if (!libre(b) || surUnSymbole(b)) {
                    const mal = c + (libre(b) ? 0 : 60) + couvertDe(b) * 20;
                    if (aToutPrix && mal < pire) {
                      pire = mal;
                      dernier = b;
                    }
                    continue;
                  }
                  if (c < cout) {
                    cout = c;
                    mieux = b;
                  }
                }
                if (mieux) return mieux;
              }
            }
          }
          return dernier;
        };
        // Les lettres, sans l'air autour : ce qui déborde de l'air seul, le fond s'en arrange.
        const lettres = { x: choisi.x + 3.5, y: choisi.y + 2, w: choisi.w - 7, h: choisi.h - 4 };
        if (maconnerie.sous(lettres) > 0) choisi = aLEtroit() ?? aLEtroit(true) ?? choisi;
        /*
          UNE PIÈCE SATURÉE GARDE SON NOM, ET C'EST LE SIGLE QUI S'EFFACE.

          Le cas est réel et il est extrême : une chambre où seize appareils
          de plafond, leurs sigles et l'appareillage des quatre murs ne
          laissent pas dix-huit points de libre. Il faut trancher, et le
          partage se fait sur CE QUI SE RETROUVE AILLEURS.

          Le sigle « SP » se retrouve : son symbole reste dessiné, et la
          légende de la feuille dit ce qu'est ce symbole. Le nom de la pièce,
          lui, n'est écrit qu'une fois sur tout le dossier — le perdre, c'est
          lire un plan de logement sans savoir quelle pièce on regarde. Le
          cartouche pose donc son fond, et les sigles qu'il recouvrirait ne
          s'écrivent pas : mieux vaut un sigle absent que deux mots empilés,
          où l'on croit avoir lu les deux.
        */
        if (gene) {
          for (const [id, b] of [...siglesPose]) {
            const dessous =
              choisi.x < b.x + b.w &&
              choisi.x + choisi.w > b.x &&
              choisi.y < b.y + b.h &&
              choisi.y + choisi.h > b.y;
            if (!dessous) continue;
            siglesPose.delete(id);
            const i = posees.indexOf(b);
            if (i >= 0) posees.splice(i, 1);
          }
        }
        // Réservé aux MOTS, pas encré : son fond blanc masquera les traits qui
        // passent derrière lui — voir « un cartouche n'est pas un mot nu ».
        posees.push(choisi);
        cartouchesPiece.push(choisi);
        cartouchesPose.set(part.roomId, choisi);
        /*
          LES DIMENSIONS SOUS LA SURFACE — images de référence du patron
          (30/12/2026) : « 4,93 × 4,13 m » dit la pièce mieux que ses mètres
          carrés. Seulement si la ligne tombe sur du blanc : sinon les cotes
          des murs le disent déjà.
        */
        const e = etendueDeLaPiece(part.surface);
        // Un L n'a pas deux cotes : le métré dit « forme libre », le plan se tait.
        if (showDims && planCote && !ensemble && label && choisi.avecAire && !choisi.lignes && remplitSonRectangle(e, part.surface.area)) {
          const texte = `${frLen(e.width)} × ${frLen(e.depth)} m`;
          const l = largeurDuTexte(texte, 6.5) + 6;
          const b = { x: choisi.cx - l / 2, y: choisi.y - 7.5, w: l, h: 8 };
          // Collée au cartouche, elle ne se compare pas à lui.
          const seule = { ...b, h: 5.8 };
          if (libre(seule) && entier(b, 2) && encre.sous(b) === 0 && !surUnSymbole(b)) {
            posees.push(b);
            cartouchesPiece.push(b);
            dimensionsPose.set(part.roomId, { texte, x: choisi.cx, y: b.y + 2 });
          }
        }
      }
    }

    // Meubles : contour + symbole d'architecte, tels qu'encrés plus haut.
    // SANS LEUR NOM — relevé du patron : « enlève le nom des meubles ». La
    // silhouette dit ce qu'est un lit ou une table ; le mot ajoutait de
    // l'écriture là où le plan coté doit d'abord laisser lire ses cotes.
    /*
      LE MOBILIER EN RETRAIT — revue « dessins » : à 0,8 pt, il pesait plus
      que les cotes (0,6) et leurs attaches (0,4) ; l'œil lisait le canapé
      avant la cote. Un trait fin et clair : la silhouette se reconnaît, la
      cote se lit d'abord.
    */
    for (const m of meublesDuPlan) {
      if (estUnCaisson(m.o)) continue;
      // Une table ou une chaise a sa forme : pas de boîte autour (voir `symboleDuMeuble`).
      if (m.corps) d.poly(m.contour, '#FFFFFF', TRAIT_MEUBLE, 0.4);
      m.traits.forEach((t, i) => {
        if (m.pleins[i]) d.poly(t.slice(0, -1), '#FFFFFF', TRAIT_MEUBLE, m.corps ? 0.3 : 0.4);
        else d.path(t, 0.3, TRAIT_MEUBLE);
      });
    }
    // Le caisson sous plafond, par-dessus : en pointillés, sans fond, ses
    // diagonales — comme à l'écran (voir `geometry/caisson`).
    for (const m of meublesDuPlan) {
      if (!estUnCaisson(m.o)) continue;
      d.poly(m.contour, null, '#9FACBF', 0.8, true);
      const [a, b, c, e] = m.contour;
      d.dashedPath([a, c], 0.5, '#9FACBF', [3, 2]);
      d.dashedPath([b, e], 0.5, '#9FACBF', [3, 2]);
    }

    /*
      LA MAÇONNERIE, D'UN SEUL TENANT — comme à l'écran (voir
      `pocheDesMurs`) : les murs se fondent à leurs jonctions, les façades
      prennent leur épaisseur vers le dehors, les baies sont des vides.
    */
    // Les garde-corps d'abord, en deux traits fins : le poché les arrête à la face du mur.
    if (gardeCorps.length > 0) d.contoursPleins(gardeCorps, '#FFFFFF');
    for (const contour of gardeCorps) d.path([...contour, contour[0]], 0.5, INK);
    d.contoursPleins(poche.contours.map((c) => c.map(px)), INK);
    /*
      LA NATURE DES MURS, PAR-DESSUS LE POCHÉ — comme à l'écran : cloison en
      gris cerné, doublage en boucles, à démolir en jaune, à créer en rouge.
      Découpée au poché : une baie reste un vide.
    */
    {
      const dessin = dessinDesNatures(walls, quadsDesMursNature(walls), jonctionsDetaillees(walls));
      if (dessin) {
        d.save();
        d.clipContours(poche.contours.map((c) => c.map(px)));
        // Un liseré de sa couleur sous chaque morceau : sans lui, le noir du poché se voit aux raccords.
        for (const j of [...dessin.coeurs, ...dessin.corps.map((m) => ({ poly: m.contour, nature: m.nature }))]) {
          const { fond } = renduNature(j.nature, INK, '#FFFFFF');
          d.poly(j.poly.map(px), fond, fond, 0.5);
        }
        for (const m of dessin.corps) {
          const r = renduNature(m.nature, INK, '#FFFFFF');
          d.poly(m.contour.map(px), r.fond, null);
          for (const f of m.filets) {
            if (r.tirets) d.dashedPath(f.map(px), 0.6, r.contour, [2.5, 1.5]);
            else d.path(f.map(px), 0.6, r.contour);
          }
          if (m.boucles) d.path(m.boucles.map(px), 0.3, r.contour);
        }
        // La maçonnerie reprend la main aux butées : voir `dessinDesNatures`.
        for (const poly of dessin.maconnerie) d.poly(poly.map(px), INK, null);
        d.restore();
      }
    }

    /*
      LES RECOINS TECHNIQUES, POCHÉS COMME LA MAÇONNERIE — la même encre
      qu'à l'écran. Un vide blanc au milieu d'un plan imprimé se lit comme
      une pièce qu'on aurait oublié de nommer ; c'est du plein.
    */
    for (const contour of massifs) {
      d.poly(contour.map(px), INK, null);
    }

    // Ouvertures : les traits calculés plus haut, tels qu'encrés.
    for (const t of traitsMenuiserie) {
      if (t.tirete) d.dashedPath(t.pts, t.w, t.c, [2.5, 2]);
      else d.path(t.pts, t.w, t.c);
    }

    /*
      LES COTES SE RANGENT COMME CHEZ L'ARCHITECTE.

      Relevé du patron : « trop d'éléments se chevauchent sur le plan coté ;
      essaie une technique de placement plus épurée, en gardant chaque cote
      et notes ». La cause tenait en une ligne : chaque mur se cotait « vers
      l'extérieur de SA pièce ». Pour une façade, c'est dehors ; pour une
      cloison, c'est EN PLEINE PIÈCE VOISINE — un trait de trois mètres en
      travers de la chambre, qui barrait son cartouche et ses meubles, et dont
      la valeur, faute de place, finissait souvent par s'effacer.

      Trois familles, trois places :

        — LES FAÇADES se cotent dehors, en deux chaînes parallèles : la plus
          proche détaille les pleins et les baies (c'est là que se lit la
          largeur d'une fenêtre), la plus éloignée donne la longueur de
          chaque mur. Rien n'entre dans le logement ;
        — LES CLOISONS portent une cote COURTE, collée à leur face, du côté
          et à l'endroit où elle ne coupe ni meuble, ni arc, ni mot — la
          carte d'encre arbitre, et la valeur glisse le long du trait ;
        — LES PORTES INTÉRIEURES disent leur largeur du côté où le battant
          ne tourne pas : son arc est de l'encre, l'autre côté est le
          passage, toujours libre.

      Et aucune valeur ne s'efface : si rien n'est parfaitement blanc, c'est
      la place la moins encombrée qui gagne.
    */
    if (showDims) {
      const partsAvecSurface = parts.filter((pt) => (pt.surface?.pts ?? []).length >= 3);
      const surfacesPieces = partsAvecSurface.map((pt) => pt.surface!.pts);
      const dansUnePiece = (q: { x: number; z: number }) =>
        surfacesPieces.some((poly) => dansLePoche(q, [poly]));
      // Les pièces sur la feuille : une cote reste dans la pièce de son mur.
      const piecesPage = surfacesPieces.map((poly) =>
        poly.map((p) => {
          const q = px(p);
          return { x: q.x, z: q.y };
        }),
      );
      const pieceDuPoint = (P: Pt) => piecesPage.findIndex((poly) => dansLePoche({ x: P.x, z: P.y }, [poly]));
      const centrePlan = centreDesMurs(walls);
      const TEXTE_COTE = '#2B313B';
      const TRAIT_COTE = '#6B7380';
      const unitaire = (v: Pt): Pt => {
        const l = Math.hypot(v.x, v.y) || 1;
        return { x: v.x / l, y: v.y / l };
      };
      /** L'angle de lecture d'un trait : la règle de l'écran (ici l'axe y monte). */
      const angleDe = (a: Pt, b: Pt) => -angleDeLecture((-Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI);
      /** La normale d'un mur, sur la page, du côté `cote` (+1 ou −1). */
      const normalePage = (w: WallSeg, cote: number): Pt => {
        const dx = w.b.x - w.a.x;
        const dz = w.b.z - w.a.z;
        const L = Math.hypot(dx, dz) || 1;
        const m = { x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 };
        const p0 = px(m);
        const p1 = px({ x: m.x + (-dz / L) * cote, z: m.z + (dx / L) * cote });
        return unitaire({ x: p1.x - p0.x, y: p1.y - p0.y });
      };
      const plus = (a: Pt, v: Pt, k: number): Pt => ({ x: a.x + v.x * k, y: a.y + v.y * k });
      const trace = (a: Pt, b: Pt, w: number, c: string) => {
        d.line(a.x, a.y, b.x, b.y, w, c);
        encre.segment(a, b, Math.max(0.8, w));
      };
      /**
       * CE TRAIT TRAVERSE-T-IL UN MOT DÉJÀ POSÉ ? — bouts compris. La carte
       * d'encre compte les traits sous un mot ; ici, c'est l'inverse : un trait
       * qu'on s'apprête à tirer ne doit barrer aucune étiquette réservée,
       * même par le tiret de son extrémité, qui dépasse de part et d'autre.
       */
      /*
        UN CARTOUCHE N'EST PAS UN MOT NU : il pose son fond blanc par-dessus
        tout le reste. Un trait de cote qui passe derrière lui s'interrompt
        proprement — c'est ainsi qu'un dessinateur coupe sa ligne pour écrire
        le nom d'une pièce. Le traverser coûte peu ; barrer un mot nu, tout.
      */
      const fondsBlancs = new Set(cartouchesPiece);
      const barreUnMot = (a: Pt, b: Pt, deborde = 3) => {
        const L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const ux = (b.x - a.x) / L;
        const uy = (b.y - a.y) / L;
        const n = Math.ceil((L + deborde * 2) / 0.75);
        let k = 0;
        for (let i = 0; i <= n; i++) {
          const s = -deborde + (i * (L + deborde * 2)) / n;
          const x = a.x + ux * s;
          const y = a.y + uy * s;
          for (const o of posees) {
            if (x > o.x + 0.3 && x < o.x + o.w - 0.3 && y > o.y + 0.3 && y < o.y + o.h - 0.3) {
              k += fondsBlancs.has(o) ? 0.01 : 1;
              break;
            }
          }
        }
        return k;
      };
      /** Le tiret à 45° d'une extrémité de cote. */
      const tiret = (P: Pt, u: Pt, n: Pt, t: number, w: number, c: string) =>
        trace(
          { x: P.x - (u.x + n.x) * t, y: P.y - (u.y + n.y) * t },
          { x: P.x + (u.x + n.x) * t, y: P.y + (u.y + n.y) * t },
          w,
          c,
        );
      /**
       * ÉCRIRE UNE VALEUR : parmi ses places, la plus blanche. Elles sont
       * nombreuses — de part et d'autre du trait, le long du trait, au-delà
       * de ses bouts —, et sur un logement réel l'une d'elles est toujours
       * libre (le banc `planepure` le tient : aucune cote ne cède). Si
       * VRAIMENT chacune tombe sur un autre mot — vingt retours de douze
       * centimètres côte à côte —, la valeur cède : un chiffre imprimé sur
       * un autre ne se lit pas, et fait douter des deux.
       */
      const ecrire = (
        txt: string,
        places: Pt[],
        taille: number,
        angle: number,
        couleur: string,
        surcout: (k: number) => number = () => 0,
        /** Au-delà, elle ne s'écrit pas ici : une unité d'encre vaut vingt. */
        plafond = 10000,
      ) => {
        let mieux: { base: Pt; boite: Boite } | null = null;
        let cout = Infinity;
        places.forEach((c, k) => {
          const q = boiteDuMot(txt, c.x, c.y, taille, angle);
          if (!dansLaFenetre(q.boite)) return;
          const chocs = posees.filter(
            (o) =>
              q.boite.x < o.x + o.w + 1.5 &&
              o.x < q.boite.x + q.boite.w + 1.5 &&
              q.boite.y < o.y + o.h + 1.5 &&
              o.y < q.boite.y + q.boite.h + 1.5,
          ).length;
          const v = chocs * 10000 + encre.sous(q.boite) * 20 + surcout(k);
          if (v < cout) {
            cout = v;
            mieux = q;
          }
        });
        const pose = mieux as { base: Pt; boite: Boite } | null;
        if (!pose || cout >= plafond) return false;
        reserver(pose.boite);
        d.text(txt, pose.base.x, pose.base.y, taille, couleur, { angle });
        return true;
      };

      // Quelle baie appartient à quel mur : celui dont l'axe la porte.
      const baiesDuMur = new Map<string, WallSeg[]>();
      for (const o of openings) {
        let mieux: WallSeg | null = null;
        let ecart = Infinity;
        for (const w of walls) {
          const da = pointOnSeg(o.a, w.a, w.b);
          const db = pointOnSeg(o.b, w.a, w.b);
          const tol = Math.max(epaisseurDe(w), 0.1);
          if (da.dist > tol || db.dist > tol) continue;
          if (da.t < -0.02 || da.t > 1.02 || db.t < -0.02 || db.t > 1.02) continue;
          if (da.dist + db.dist < ecart) {
            ecart = da.dist + db.dist;
            mieux = w;
          }
        }
        if (!mieux) continue;
        baiesDuMur.set(mieux.id, [...(baiesDuMur.get(mieux.id) ?? []), o]);
      }

      /** De quel côté est le dehors : +1, −1, ou 0 pour une cloison. */
      const coteDehors = (w: WallSeg): number => {
        const dx = w.b.x - w.a.x;
        const dz = w.b.z - w.a.z;
        const L = Math.hypot(dx, dz) || 1;
        const n = { x: -dz / L, z: dx / L };
        const h = epaisseurDe(w) / 2 + 0.3;
        /*
          LE DEHORS, PAS SEULEMENT « PAS UNE PIÈCE » — revue « Claire » :
          derrière les retours d'un coffre de cheminée ou les murs d'un
          placard, il n'y a pas de pièce, mais ce n'est pas la rue. Ces murs
          prenaient une chaîne de façade, tirée dans le poché. Ils se cotent
          maintenant comme des cloisons, du côté de la pièce.
        */
        const dehors = (sgn: number) =>
          [0.25, 0.5, 0.75].every((t) => {
            const m = { x: w.a.x + dx * t, z: w.a.z + dz * t };
            const q = { x: m.x + n.x * sgn * h, z: m.z + n.z * sgn * h };
            return !dansUnePiece(q) && !dansLeBati(walls, q);
          });
        const p = dehors(1);
        const m = dehors(-1);
        if (p && !m) return 1;
        if (m && !p) return -1;
        if (p && m) {
          const mid = { x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 };
          return n.x * (mid.x - centrePlan.x) + n.z * (mid.z - centrePlan.z) >= 0 ? 1 : -1;
        }
        return 0;
      };

      /*
        UNE FAÇADE EN CREUX SE COTE DANS SA PIÈCE — tour 5 : au fond de la cour
        d'un logement en U, « 1,71 m » (la longueur côté séjour) s'écrivait dans
        un vide de 1,57 m, le trait fini dans les deux ailes. Quand un mur part
        vers le dehors à chaque bout, la place est à la pièce, comme au DXF.
        Coupé par un refend, le fond de cour se suit d'un morceau à l'autre.
      */
      const murVersLeDehors = (w: WallSeg, P: WallSeg['a'], n: WallSeg['a'], vus: Set<string>): boolean => {
        vus.add(w.id);
        const u = { x: -n.z, z: n.x };
        for (const o of walls) {
          if (vus.has(o.id) || (o.type !== undefined && o.type !== 'wall')) continue;
          if (pointOnSeg(P, o.a, o.b).dist > 0.06) continue;
          const lo = segLength(o) || 1;
          const uo = { x: (o.b.x - o.a.x) / lo, z: (o.b.z - o.a.z) / lo };
          if (Math.abs(u.x * uo.z - u.z * uo.x) > 0.5) {
            const sort = Math.max(...[o.a, o.b].map((q) => (q.x - P.x) * n.x + (q.z - P.z) * n.z));
            if (sort > epaisseurDe(w) / 2 + 0.1) return true;
          } else if (Math.abs(u.x * uo.z - u.z * uo.x) < 0.05) {
            const loin = Math.hypot(o.a.x - P.x, o.a.z - P.z) > Math.hypot(o.b.x - P.x, o.b.z - P.z) ? o.a : o.b;
            if (murVersLeDehors(o, loin, n, vus)) return true;
          }
        }
        return false;
      };
      const enCreux = new Set(
        walls
          .filter((w) => {
            const sgn = coteDehors(w);
            if (sgn === 0) return false;
            const L = segLength(w) || 1;
            const n = { x: (-(w.b.z - w.a.z) / L) * sgn, z: ((w.b.x - w.a.x) / L) * sgn };
            const h = epaisseurDe(w) / 2 + 0.3;
            const dedans = { x: (w.a.x + w.b.x) / 2 - n.x * h, z: (w.a.z + w.b.z) / 2 - n.z * h };
            return (
              dansUnePiece(dedans) && murVersLeDehors(w, w.a, n, new Set()) && murVersLeDehors(w, w.b, n, new Set())
            );
          })
          .map((w) => w.id),
      );
      /** Le côté de la chaîne de façade, ou 0 : la cote se pose dans la pièce. */
      const coteFacade = (w: WallSeg): number => (enCreux.has(w.id) ? 0 : coteDehors(w));

      // Les grandes cotes d'abord : à égalité de place, elles gagnent.
      const parLongueur = [...walls].sort((u, v) => segLength(v) - segLength(u));

      // ------------------------------------------------ les façades, dehors
      const RANG_BAIES = 11;
      const RANG_MURS = 27;
      /** Les cotes de façade posées : une cloison parallèle de même valeur ne se recote pas. */
      const cotesDeFacade: { a: Pt; b: Pt; valeur: number }[] = [];
      /*
        DANS UN ANGLE RENTRANT, LA CHAÎNE SORT JUSQU'AU RANG D'À CÔTÉ — un WC
        ajouté au bord du logement (01/01/2027) : sa profondeur et la longueur
        du mur voisin se cotaient toutes deux à 27 points de leur mur, dans le
        même coin. Les traits se croisaient, entraient dans le noir des murs, et
        « 1,00 m » s'écrivait sur l'un d'eux. L'architecte aligne ses cotes sur
        la façade la plus avancée et n'y laisse descendre que des attaches.
        Aucun rang libre : la cote se pose dans la pièce, comme au fond d'une cour.
      */
      const facades = parLongueur
        .filter((w) => coteFacade(w) !== 0)
        .map((w) => {
          const sgn = coteFacade(w);
          const [a, b] = [px(w.a), px(w.b)];
          const u = unitaire({ x: b.x - a.x, y: b.y - a.y });
          const n = normalePage(w, sgn);
          // Du trait au bord du poché : le nu extérieur (toute l'épaisseur pour
          // un mur relevé d'un côté), puis la surépaisseur de façade.
          const facesW = demiFacesDe(walls, w);
          const E = ((sgn > 0 ? facesW.plus : facesW.moins) + SUREPAISSEUR_FACADE) * scale;
          const { s0, s1 } = bornesAuNu(walls, w, parts);
          const Lw = segLength(w) || 1;
          const surAxe = (t: number) => plus(a, u, Math.hypot(b.x - a.x, b.y - a.y) * t);
          const bouts: [Pt, Pt] = [surAxe(Math.min(0.5, s0 / Lw)), surAxe(Math.max(0.5, s1 / Lw))];
          const percee = (baiesDuMur.get(w.id) ?? []).length > 0;
          const rang = (r: number): [Pt, Pt] => [plus(bouts[0], n, E + r), plus(bouts[1], n, E + r)];
          return { w, n, E, percee, bouts, rang };
        });
      type Facade = (typeof facades)[number];
      const traitsDesChaines: [Pt, Pt][] = [];
      const tousLesBords = poche.contours.flat().map(px);
      /** Les traits que tirerait cette chaîne, poussée de `k` points. */
      const traitsDe = (f: Facade, k: number) => (f.percee ? [RANG_MURS, RANG_BAIES] : [RANG_MURS]).map((r) => f.rang(r + k));
      // À leur rang, leurs attaches partent du mur : elles non plus n'entrent dans aucun autre, ni n'en longent le bord.
      const dansUnMur = (f: Facade, k: number) => {
        const u = unitaire({ x: f.bouts[1].x - f.bouts[0].x, y: f.bouts[1].y - f.bouts[0].y });
        const attaches = [0, 1].map((i) => [f.rang(3)[i], f.rang(RANG_MURS + 3)[i]].map((p) => plus(p, u, i ? -1.5 : 1.5)));
        return [...traitsDe(f, k), ...(k ? [] : attaches)].some(([p, q]) => maconnerie.leLong(p, q) > 2);
      };
      /** Deux traits qui se coupent, ou qui se suivent l'un sur l'autre. Bout à bout, ils se continuent. */
      const seGenent = ([p, q]: [Pt, Pt], [r, s]: [Pt, Pt]) => {
        const v = unitaire({ x: q.x - p.x, y: q.y - p.y });
        const l = Math.hypot(q.x - p.x, q.y - p.y);
        const le = (c: Pt) => (c.x - p.x) * v.x + (c.y - p.y) * v.y;
        const loin = (c: Pt) => (c.y - p.y) * v.x - (c.x - p.x) * v.y;
        const [d, e] = [loin(r), loin(s)];
        if (Math.max(Math.abs(d), Math.abs(e)) < 9) return Math.min(l, Math.max(le(r), le(s))) - Math.max(0, Math.min(le(r), le(s))) > 3;
        if (d * e > 0) return false;
        const t = le(r) + ((le(s) - le(r)) * d) / (d - e);
        return t > -3 && t < l + 3;
      };
      const avance = (f: Facade, p: Pt) => (p.x - f.bouts[0].x) * f.n.x + (p.y - f.bouts[0].y) * f.n.y;
      /** De combien `g`, tournée du même côté, est plus avancée que `f` ; null si elle regarde ailleurs. */
      const devant = (f: Facade, g: Facade) => (g.n.x * f.n.x + g.n.y * f.n.y > 0.999 ? avance(f, g.bouts[0]) + g.E - f.E : null);
      /*
        NI PAR-DESSUS UNE AUTRE PIÈCE : sous un placard qui dépasse, la cote
        sautait la salle de bains et tombait dans le balcon (« 0,47 m »), à des
        mètres de ce qu'elle mesure. Du mur à sa ligne, rien que du dehors.
      */
      const surUnePiece = (f: Facade, k: number) => {
        const [a, b] = [f.rang(3), f.rang(RANG_MURS + k)];
        const n = Math.ceil((RANG_MURS + k - 3) / 6);
        return [0.08, 0.3, 0.5, 0.7, 0.92].some((t) => {
          const [p, q] = [a, b].map(([x, y]) => ({ x: x.x + (y.x - x.x) * t, y: x.y + (y.y - x.y) * t }));
          return Array.from({ length: n + 1 }, (_, i) => i / n).some((v) => pieceDuPoint({ x: p.x + (q.x - p.x) * v, y: p.y + (q.y - p.y) * v }) >= 0);
        });
      };
      const net = (f: Facade, k: number) =>
        !dansUnMur(f, k) && !surUnePiece(f, k) && traitsDe(f, k).every((t) => barreUnMot(...t) < 1 && !traitsDesChaines.some((x) => seGenent(x, t)));
      const pousseeDe = (f: Facade, ensemble: Facade[]): number | null => {
        const rangs = [...facades.map((g) => devant(f, g) ?? 0), Math.max(...tousLesBords.map((p) => avance(f, p))) - f.E].filter((k) => k > 1);
        return [0, ...rangs.sort((x, y) => x - y)].find((k) => ensemble.every((g) => net(g, k - (k && devant(f, g)!)))) ?? null;
      };
      // Sur une même ligne, elles avancent ensemble : une chaîne continue, d'un bout de la façade à l'autre.
      const lignes: Facade[][] = [];
      for (const f of facades) {
        const ligne = lignes.find(([g]) => Math.abs(devant(g, f) ?? 99) < 4);
        if (ligne) ligne.push(f);
        else lignes.push([f]);
      }
      const gene = (ligne: Facade[]) => ligne.some((f) => dansUnMur(f, 0) || surUnePiece(f, 0));
      // Celles qui ont leur place devant leur mur d'abord : elles ne bougent pas.
      const rangees = [...lignes.filter((l) => !gene(l)), ...lignes.filter(gene)].flatMap((ligne) => ligne.map((f, i) => ({ f, ligne, i })));
      const commune = new Map<Facade[], number | null>();
      /*
        L'ATTACHE S'INTERROMPT AUTOUR D'UN CHIFFRE, comme à la main : celles de
        la porte d'entrée, descendues au rang d'un WC ajouté, rayaient son
        « 1,00 m ». Elles comptent tout de suite dans l'encre, et se tirent une
        fois toutes les cotes posées.
      */
      const attachesDeFacade: [Pt, Pt, number][] = [];
      const attache = (a: Pt, b: Pt, w: number) => {
        encre.segment(a, b, 0.8);
        attachesDeFacade.push([a, b, w]);
      };
      /*
        LES CHIFFRES APRÈS TOUS LES TRAITS : écrits au fur et à mesure, le
        premier se faisait barrer par la chaîne de la façade d'à côté.
      */
      const longueurs: (() => void)[] = [];
      const baiesEcrites: (() => void)[] = [];
      /** Celles qu'une pièce d'en face renvoie dans la leur. */
      const chassees = new Set<string>();
      for (const { f, ligne, i } of rangees) {
        const { w, n } = f;
        if (i === 0) commune.set(ligne, pousseeDe(f, ligne));
        const c = commune.get(ligne) ?? null;
        const pousse = c === null ? pousseeDe(f, [f]) : c === 0 ? 0 : c - devant(ligne[0], f)!;
        if (pousse === null) {
          enCreux.add(w.id);
          chassees.add(w.id);
          continue;
        }
        traitsDesChaines.push(...traitsDe(f, pousse));
        const a = px(w.a);
        const b = px(w.b);
        const u = unitaire({ x: b.x - a.x, y: b.y - a.y });
        const E = f.E + pousse;
        /** D'où part une attache : du dernier mur qu'elle quitte, le sien ou celui d'un angle rentrant. */
        const pied = (P: Pt): number => {
          let k = E + RANG_BAIES - 2;
          const noir = (q: Pt) => maconnerie.sous({ x: q.x - 0.75, y: q.y - 0.75, w: 1.5, h: 1.5 }) > 0;
          while (k > f.E && !noir(plus(P, n, k))) k -= 0.5;
          return k + 2;
        };
        const angle = angleDe(a, b);
        // Au nu pour un mur dessiné : la cote de l'écran (revue « Léa »),
        // avec ses pièces — un pan coupé n'a pas un demi-mur à chaque bout
        // (revue « Claire » : 2,48 au lieu de 2,68).
        const L = longueurCotee(walls, w, parts);
        /*
          LA CHAÎNE VA D'UN NU À L'AUTRE — revue « Claire » : ses attaches
          partaient des axes (5,06 m mesurés au kutch sous « 4,80 »), et ses
          pleins se comptaient au prorata de l'axe — 0,86 / 1,00 au lieu de
          0,68 / 1,05, une chaîne de 4,93 sous un total de 4,80. Les bornes
          sont les nus ; chaque plein se mesure en mètres réels.
        */
        // Pour tout mur, plus seulement un mur dessiné — revue « Sandrine » :
        // sur un plan scanné, le dernier plein se mesurait jusqu'à l'axe du
        // refend (« 1,00 / 1,40 / 2,65 » sous un total de 5,00). Le retrait
        // d'un coin vaut zéro contre la face d'un mur relevé (`retraitDuCoin`).
        // Et contre un pan coupé, le nu ne recule pas d'une demi-épaisseur :
        // les bornes sont celles de la cote elle-même (`bornesAuNu`).
        const Lax = segLength(w) || 1;
        const nus = bornesAuNu(walls, w, parts);
        const t0nu = Math.min(0.5, nus.s0 / Lax);
        const t1nu = Math.max(0.5, nus.s1 / Lax);
        const surMur = (tt: number) => ({ x: a.x + (b.x - a.x) * tt, y: a.y + (b.y - a.y) * tt });
        const aNu = surMur(t0nu);
        const bNu = surMur(t1nu);
        cotesDeFacade.push({ a: aNu, b: bNu, valeur: L });

        // La chaîne des murs : la longueur de chacun.
        const A2 = plus(aNu, n, E + RANG_MURS);
        const B2 = plus(bNu, n, E + RANG_MURS);
        encre.segment(A2, B2, 0.8);
        for (const P of [A2, B2]) encre.segment(plus(plus(P, u, -3.2), n, -3.2), plus(plus(P, u, 3.2), n, 3.2), 1);
        for (const P of [aNu, bNu]) encre.segment(plus(P, n, pied(P)), plus(P, n, E + RANG_MURS + 3), 0.8);
        const mil2 = { x: (A2.x + B2.x) / 2, y: (A2.y + B2.y) / 2 };
        /*
          LA COTE TOTALE NE CÈDE JAMAIS — revue « Paul » : sur une cuisine de
          3,62 × 2,87, les côtés verticaux portaient leurs lignes de cote
          mais aucun chiffre ; dehors, la place sortait de la feuille, et la
          valeur cédait en silence. C'est pourtant la feuille qu'on donne au
          cuisiniste. En dernier recours, elle s'écrit entre le mur et sa
          ligne de cote, côté intérieur.
        */
        const dehors = [6.5, 9, 15, 24].flatMap((k) =>
          [0, -0.22, 0.22].map((g) => plus(plus(mil2, n, k), u, g * Math.hypot(b.x - a.x, b.y - a.y))),
        );
        const dedans = [-6.5, -RANG_MURS / 2].flatMap((k) =>
          [0, -0.22, 0.22].map((g) => plus(plus(mil2, n, k), u, g * Math.hypot(b.x - a.x, b.y - a.y))),
        );
        /*
          PLUS COURTE QUE SON CHIFFRE, il passe au bout de son trait : « 0,33 m »,
          tenu au milieu, mordait le garde-corps du balcon voisin.
        */
        const motL = `${frLen(L)} m`;
        const demi = Math.hypot(B2.x - A2.x, B2.y - A2.y) / 2 + largeurDuTexte(motL, 8.5) / 2 + 5;
        const auBout = [1, -1].map((v) => plus(mil2, u, v * demi));
        const serre = demi * 2 < largeurDuTexte(motL, 8.5) * 2 + 16;
        const places = [...dehors, ...dedans, ...(serre ? auBout : [])];
        const coins = (c: Pt) => [-1, 0, 1].map((v) => plus(c, u, (v * largeurDuTexte(motL, 8.5)) / 2));
        const cout = (k: number) =>
          // Dehors, toujours : écrit dans le balcon d'à côté, il mesurerait le balcon.
          (coins(places[k]).some((c) => pieceDuPoint(c) >= 0) ? 10000 : 0) +
          (k < dehors.length ? k * 3 : k < dehors.length + dedans.length ? 500 + k : 60 + k);
        longueurs.push(() => {
          /*
            Sur du blanc d'abord, à deux points de tout trait (la queue d'une
            virgule touchait l'attache de la fenêtre d'à côté), puis un cran plus petite. Une cote plus courte
            que son chiffre et sans place se déduit des autres : elle se tait, et
            son trait avec elle — un trait sans chiffre ne dit rien.
          */
          const surDuBlanc = (k: number) => {
            const { x, y, w: l, h } = boiteDuMot(motL, places[k].x, places[k].y, 8.5, angle).boite;
            return cout(k) + (encre.sous({ x: x - 2, y: y - 2, w: l + 4, h: h + 4 }) > 0 ? 10000 : 0);
          };
          const avant = d.ops.length;
          const ecrite =
            ecrire(motL, places, 8.5, angle, INK, surDuBlanc) ||
            (serre && ecrire(motL, places, 7, angle, INK, cout, 620)) ||
            (!serre && ecrire(motL, places, 8.5, angle, INK, cout));
          if (!ecrite) return;
          // Le chiffre se peint sur son trait, jamais dessous.
          const chiffre = d.ops.splice(avant);
          for (const P of [aNu, bNu]) attachesDeFacade.push([plus(P, n, pied(P)), plus(P, n, E + RANG_MURS + 3), 0.6]);
          trace(A2, B2, 0.8, INK);
          tiret(A2, u, n, 3.2, 1, INK);
          tiret(B2, u, n, 3.2, 1, INK);
          d.ops.push(...chiffre);
        });

        // La chaîne des baies : pleins et vides, au plus près de la façade.
        const baies = (baiesDuMur.get(w.id) ?? [])
          .map((o) => {
            const ta = pointOnSeg(o.a, w.a, w.b).t;
            const tb = pointOnSeg(o.b, w.a, w.b).t;
            return { o, t0: Math.max(t0nu, Math.min(ta, tb)), t1: Math.min(t1nu, Math.max(ta, tb)) };
          })
          .sort((x, y) => x.t0 - y.t0);
        if (baies.length === 0) continue;
        // Les positions restent celles du mur entier (0 à 1, d'axe à axe).
        const A1 = plus(a, n, E + RANG_BAIES);
        const B1 = plus(b, n, E + RANG_BAIES);
        trace(plus(aNu, n, E + RANG_BAIES), plus(bNu, n, E + RANG_BAIES), 0.6, TRAIT_COTE);
        const morceaux: { t0: number; t1: number; o?: WallSeg }[] = [];
        let t = t0nu;
        for (const bb of baies) {
          if (bb.t0 > t + 1e-4) morceaux.push({ t0: t, t1: bb.t0 });
          morceaux.push({ t0: bb.t0, t1: bb.t1, o: bb.o });
          t = Math.max(t, bb.t1);
        }
        if (t < t1nu - 1e-4) morceaux.push({ t0: t, t1: t1nu });
        const surLigne = (tt: number) => ({
          x: A1.x + (B1.x - A1.x) * tt,
          y: A1.y + (B1.y - A1.y) * tt,
        });
        const bornes = new Set<number>();
        for (const m of morceaux) {
          bornes.add(m.t0);
          bornes.add(m.t1);
        }
        for (const tt of bornes) {
          const P = surLigne(tt);
          tiret(P, u, n, 2.4, 0.8, TRAIT_COTE);
          // Les bords des baies se rappellent jusqu'à la façade.
          if (tt > t0nu + 1e-4 && tt < t1nu - 1e-4) {
            const F = { x: a.x + (b.x - a.x) * tt, y: a.y + (b.y - a.y) * tt };
            attache(plus(F, n, pied(F)), plus(F, n, E + RANG_BAIES + 2.5), 0.5);
          }
        }
        const longPage = Math.hypot(b.x - a.x, b.y - a.y);
        for (const m of morceaux) {
          const valeur = m.o ? segLength(m.o) : (m.t1 - m.t0) * Lax;
          if (!m.o && valeur < 0.05) continue;
          const txt = frLen(valeur);
          const centre = surLigne((m.t0 + m.t1) / 2);
          const place = (m.t1 - m.t0) * longPage;
          const largeurTxt = largeurDuTexte(txt, 7);
          const places = [
            plus(centre, n, 5.2),
            plus(centre, n, -4.6),
            plus(plus(centre, n, 5.2), u, place / 2 + largeurTxt / 2 + 2),
            plus(plus(centre, n, 5.2), u, -(place / 2 + largeurTxt / 2 + 2)),
          ];
          // Un plein trop court pour sa valeur se déduit des autres : il se
          // tait plutôt que de se loger chez le voisin. Une baie, jamais.
          if (!m.o && place < largeurTxt + 3) continue;
          baiesEcrites.push(() => ecrire(txt, places, 7, angle, TEXTE_COTE, (k) => k * 6));
        }
      }
      for (const poser of [...longueurs, ...baiesEcrites]) poser();

      /*
        L'ORDRE DES LIBERTÉS, ICI AUSSI : la largeur d'une porte ne peut pas
        s'éloigner de sa porte, la cote d'une cloison peut glisser le long de
        tout son mur. La porte se pose donc d'abord.
      */
      // -------------------------------- les menuiseries hors des façades
      const enFacade = new Set(
        walls.filter((w) => coteFacade(w) !== 0).flatMap((w) => (baiesDuMur.get(w.id) ?? []).map((o) => o.id)),
      );
      /** Les traits des baies d'une façade en creux : sa cote ne se pose pas dessus. */
      const traitsDuCreux: { mur: string; A: Pt }[] = [];
      // Sur l'ensemble d'un plan coupé, les cotes du dedans sont aux zones.
      for (const o of ensemble ? [] : openings) {
        if (enFacade.has(o.id)) continue;
        const a = px(o.a);
        const b = px(o.b);
        const longPage = Math.hypot(b.x - a.x, b.y - a.y);
        if (longPage < 4) continue;
        const u = unitaire({ x: b.x - a.x, y: b.y - a.y });
        const angle = angleDe(a, b);
        const porteur = walls.find((w) => (baiesDuMur.get(w.id) ?? []).includes(o));
        // Du trait au nu, de chaque côté : celui d'un mur relevé d'un côté
        // est sa face (voir `facesDesMurs`).
        const facesP = porteur ? demiFacesDe(walls, porteur) : { plus: WALL_T / 2, moins: WALL_T / 2 };
        const txt = frLen(segLength(o));
        let mieux: { A: Pt; B: Pt; n: Pt; texte: Pt; cout: number; dansLaBaie?: boolean } | null =
          null;
        /*
          DANS LA BAIE MÊME, quand le mur est assez épais pour porter le
          chiffre : entre ses deux tableaux, le vide est toujours blanc, et
          ses bords disent déjà ce qui est mesuré — c'est ainsi qu'on cote à
          la main une porte serrée entre deux pièces chargées. Pas de trait.
        */
        {
          const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          const q = boiteDuMot(txt, c.x, c.y, 7, angle);
          if (dansLaFenetre(q.boite) && libre(q.boite) && encre.sous(q.boite) === 0) {
            mieux = { A: c, B: c, n: { x: 0, y: 0 }, texte: c, cout: 6, dansLaBaie: true };
          }
        }
        for (const sgn of [1, -1]) {
          const n = normalePage(porteur ?? o, sgn);
          const F = (sgn > 0 ? facesP.plus : facesP.moins) * scale;
          for (const off of [5, 10, 15, 21]) {
            const A = plus(a, n, F + off);
            const B = plus(b, n, F + off);
            const encreTrait = encre.leLong(plus(A, u, 1.5), plus(B, u, -1.5));
            const barre = barreUnMot(A, B);
            /*
              Au milieu de la baie, puis de part et d'autre — et, en dernier
              recours, AU-DELÀ de ses bords, contre le tiret : c'est ainsi
              qu'on cote à la main une baie trop étroite pour son chiffre.
            */
            for (const t of [0.5, 0.3, 0.7, 0.14, 0.86, -0.35, 1.35, -0.6, 1.6]) {
              const c = plus({ x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t }, n, 4.4);
              const q = boiteDuMot(txt, c.x, c.y, 7, angle);
              if (!dansLaFenetre(q.boite)) continue;
              const chocs = libre(q.boite) ? 0 : 1;
              const cout =
                chocs * 10000 +
                // La largeur d'une porte s'écrit dans la pièce de son trait, pas de l'autre côté du mur.
                (pieceDuPoint(c) !== pieceDuPoint({ x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }) ? 3000 : 0) +
                encre.sous(q.boite) * 20 +
                encreTrait * 3 +
                barre * 400 +
                off * 0.4 +
                Math.abs(t - 0.5) * 10;
              if (!mieux || cout < mieux.cout) mieux = { A, B, n, texte: c, cout };
            }
          }
        }
        // Sans place d'aucun côté de sa porte, elle se tait : de l'autre côté d'un mur, « 1,40 » mesurait la pièce d'à côté.
        if (!mieux || mieux.cout >= 3000) continue;
        const { A, B, n } = mieux;
        if (!mieux.dansLaBaie) {
          if (porteur && enCreux.has(porteur.id)) traitsDuCreux.push({ mur: porteur.id, A });
          trace(A, B, 0.6, TRAIT_COTE);
          tiret(A, u, n, 2.4, 0.8, TRAIT_COTE);
          tiret(B, u, n, 2.4, 0.8, TRAIT_COTE);
        }
        ecrire(txt, [mieux.texte], 7, angle, TEXTE_COTE);
      }

      // ------------------------------------- hors tout, troisième rang
      /*
        LES DEUX COTES DU LOGEMENT ENTIER — images de référence du patron
        (30/12/2026) : ouvertures, pièces, puis le total. D'un bord à l'autre
        des façades, en bas et à gauche ; en haut ou à droite si la place y
        manque. Sans place, elles se taisent : elles s'additionnent.
      */
      if (parts.length > 1 && planCote && !zone && !provisoire) {
        const RANG_TOTAL = 45;
        const bord = poche.contours.flat().map(R);
        const [u0, u1] = [Math.min(...bord.map((q) => q.x)), Math.max(...bord.map((q) => q.x))];
        const [v0, v1] = [Math.min(...bord.map((q) => q.z)), Math.max(...bord.map((q) => q.z))];
        const P = (x: number, z: number): Pt => ({ x: bcx + (x - cxw) * scale, y: bcy + (czw - z) * scale });
        const cotes: { valeur: number; angle: number; cotes: [Pt, Pt, Pt][] }[] = [
          { valeur: u1 - u0, angle: 0, cotes: [[P(u0, v1), P(u1, v1), { x: 0, y: -1 }], [P(u0, v0), P(u1, v0), { x: 0, y: 1 }]] },
          { valeur: v1 - v0, angle: 90, cotes: [[P(u0, v1), P(u0, v0), { x: -1, y: 0 }], [P(u1, v1), P(u1, v0), { x: 1, y: 0 }]] },
        ];
        // Franchement à l'écart du titre et de la légende : en plus, jamais au prix d'une cote.
        const interdits = [
          { x: TITRE_X, y: TITRE_Y - 6 - (sousTitreLong ? 20 : 10), w: FRAME.w - 48, h: 60, air: 6 },
          ...(avecLegende ? [{ x: FRAME.x + 16, y: legendeY, w: legendeW, h: legendeH, air: 14 }] : []),
        ];
        const aLEcart = (b: Boite) =>
          interdits.every((o) => b.x > o.x + o.w + o.air || o.x > b.x + b.w + o.air || b.y > o.y + o.h + o.air || o.y > b.y + b.h + o.air);
        for (const c of cotes) {
          const txt = `${frLen(c.valeur)} m`;
          for (const [p, q, n] of c.cotes) {
            // Au large du balcon, comme à l'écran (`horsToutDuPlan`) : au-delà de
            // ses garde-corps et de leur cote, sans compter dans la longueur.
            const saillie = Math.max(0, ...[...gardeCorps.flat(), ...traitsDesChaines.flat()].map((g, i) => {
              const avance = (g.x - p.x) * n.x + (g.y - p.y) * n.y;
              return i < gardeCorps.flat().length ? avance : avance - RANG_MURS;
            }));
            const A = plus(p, n, RANG_TOTAL + saillie);
            const B = plus(q, n, RANG_TOTAL + saillie);
            const m = plus({ x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }, n, 6.5);
            const mot = boiteDuMot(txt, m.x, m.y, 9, c.angle);
            const bande = { x: Math.min(A.x, B.x) - 3, y: Math.min(A.y, B.y) - 3, w: Math.abs(A.x - B.x) + 6, h: Math.abs(A.y - B.y) + 6 };
            if (![mot.boite, bande].every((b) => dansLaFenetre(b) && libre(b) && aLEcart(b))) continue;
            const u = unitaire({ x: B.x - A.x, y: B.y - A.y });
            for (const vers of [A, B]) attache(plus(vers, n, -8), plus(vers, n, 3), 0.6);
            trace(A, B, 1, INK);
            tiret(A, u, n, 3.2, 1.2, INK);
            tiret(B, u, n, 3.2, 1.2, INK);
            reserver(mot.boite);
            posees.push(bande);
            d.text(txt, mot.base.x, mot.base.y, 9, INK, { angle: c.angle, bold: true });
            break;
          }
        }
      }

      // ------------------------------------------- les cloisons, collées
      /*
        LES COTES À L'ÉTROIT D'ABORD — revue « Claire » : la profondeur d'un
        placard, plus courte que son chiffre, n'a que quelques places autour
        de ses bouts ; posée après les grandes, elle les trouvait prises et
        allait se loger dans la pièce voisine. Une grande cote glisse le long
        de tout son mur : elle cède la place.
      */
      const etroite = (w: WallSeg) =>
        largeurDuTexte(`${frLen(longueurCotee(walls, w, parts))} m`, 7.5) > Math.hypot(px(w.b).x - px(w.a).x, px(w.b).y - px(w.a).y) - 4;
      const cloisons = parLongueur.filter((w) => coteFacade(w) === 0);
      const parPlace = [...cloisons.filter(etroite).reverse(), ...cloisons.filter((w) => !etroite(w))];
      /*
        UNE COTE NE SE DIT QU'UNE FOIS — revue « dessins » : « 2,93 m » en
        travers de la salle d'eau répétait la chaîne de façade parallèle. Une
        cloison qui a la même valeur, à un centimètre près, sur la même
        portée qu'une cote de façade déjà posée, ne se recote pas.
      */
      const dejaCoteeEnFacade = (a: Pt, b: Pt, valeur: number, portee = 0.8) => {
        const lc = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const uc = { x: (b.x - a.x) / lc, y: (b.y - a.y) / lc };
        return cotesDeFacade.some((f) => {
          if (Math.abs(f.valeur - valeur) > 0.0101) return false;
          const lf = Math.hypot(f.b.x - f.a.x, f.b.y - f.a.y) || 1;
          const uf = { x: (f.b.x - f.a.x) / lf, y: (f.b.y - f.a.y) / lf };
          if (Math.abs(uf.x * uc.y - uf.y * uc.x) > 0.03) return false;
          const ta = (a.x - f.a.x) * uf.x + (a.y - f.a.y) * uf.y;
          const tb = (b.x - f.a.x) * uf.x + (b.y - f.a.y) * uf.y;
          const commun = Math.min(Math.max(ta, tb), lf) - Math.max(Math.min(ta, tb), 0);
          return commun >= portee * Math.min(lf, lc);
        });
      };
      /** Les cotes de cloison posées, et de quelles pièces : l'autre côté d'une petite pièce les répète. */
      const cotesDeCloison: { pieces: Set<string>; mot: string; u: Pt; w: WallSeg }[] = [];
      const facesDe = (w: WallSeg) => partsAvecSurface.filter((p) => p.walls.some((x) => x.id === w.id));
      const morceauChasse = (w: WallSeg) => {
        const v = chassees.has(w.id) ? facesDe(w).map((p) => faceEntiere(w, p)) : [];
        return v.length === 1 && v[0] !== null && v[0] > longueurCotee(walls, w, parts) + 0.02;
      };
      // Ces morceaux en dernier : la face entière s'est dite, ou non.
      const dansLOrdre = [...parPlace.filter((w) => !morceauChasse(w)), ...parPlace.filter(morceauChasse)];
      for (const w of ensemble ? [] : dansLOrdre) {
        const a = px(w.a);
        const b = px(w.b);
        const longPage = Math.hypot(b.x - a.x, b.y - a.y);
        if (longPage < 4) continue;
        if (dejaCoteeEnFacade(a, b, longueurCotee(walls, w, parts))) continue;
        /*
          NI CELLE DONT CHAQUE FACE EST DÉJÀ DITE : la valeur ci-dessus est la
          plus longue des deux faces ; l'autre se recotait (« 3,53 », « 2,26 »),
          et un bout de mur entre deux jonctions s'écrivait « 0,53 m », une
          longueur qu'aucune des deux pièces ne montre.
        */
        const faces = facesDe(w).map((p) => faceEntiere(w, p));
        if (faces.length > 1 && faces.every((v) => v !== null && dejaCoteeEnFacade(a, b, v))) continue;
        // Ni le tronçon d'une cloison commune, plus court que ses deux faces : « 1,31 m » s'écrivait dans un WC de 1,40, coté dehors.
        const plusCourt = (v: number | null) => v !== null && v > longueurCotee(walls, w, parts) + 0.02;
        if (faces.length > 1 && faces.every(plusCourt) && faces.some((v) => dejaCoteeEnFacade(a, b, v!, 0.2))) continue;
        // Ni, chassé du dehors par la pièce d'en face, le morceau d'une face dite en entier.
        const u = unitaire({ x: b.x - a.x, y: b.y - a.y });
        if (
          morceauChasse(w) &&
          (dejaCoteeEnFacade(a, b, faces[0]!, 0.2) ||
            cotesDeCloison.some((c) => c.mot === `${frLen(faces[0]!)} m` && Math.abs(c.u.x * u.y - c.u.y * u.x) < 0.03 && facesDe(w).some((p) => c.pieces.has(p.roomId))))
        ) {
          continue;
        }
        const angle = angleDe(a, b);
        const facesC = demiFacesDe(walls, w);
        const txt = `${frLen(longueurCotee(walls, w, parts))} m`;
        /*
          LES LIGNES D'ATTACHE D'UNE COTE ÉCARTÉE — revue « Claire » : la
          profondeur d'un placard, cotée à un centimètre de papier de son mur,
          flottait seule dans la pièce voisine, sans rien qui dise ce qu'elle
          mesure. Un bout de trait qu'aucun mur de travers ne rejoint reçoit
          sa ligne d'attache, du mur au trait. Elle peut croiser un trait,
          comme à la main ; barrer un mot lui coûte, et sa longueur aussi.
        */
        const tolerance = 0.06 * scale;
        /** Jusqu'où, du côté n, un mur de travers prolonge le bout P du mur. */
        const porteeAuBout = (P: Pt, n: Pt) => {
          let m = 0;
          for (const o of walls) {
            if (o.id === w.id || (o.type !== undefined && o.type !== 'wall')) continue;
            const oa = px(o.a);
            const ob = px(o.b);
            const lo = Math.hypot(ob.x - oa.x, ob.y - oa.y);
            if (lo < 1e-6) continue;
            const uo = { x: (ob.x - oa.x) / lo, y: (ob.y - oa.y) / lo };
            if (Math.abs(u.x * uo.y - u.y * uo.x) < 0.5) continue;
            const t = (P.x - oa.x) * uo.x + (P.y - oa.y) * uo.y;
            if (t < -tolerance || t > lo + tolerance) continue;
            if (Math.abs((P.x - oa.x) * uo.y - (P.y - oa.y) * uo.x) > tolerance) continue;
            m = Math.max(m, (oa.x - P.x) * n.x + (oa.y - P.y) * n.y, (ob.x - P.x) * n.x + (ob.y - P.y) * n.y);
          }
          return m;
        };
        /*
          UNE COTE PLUS COURTE QUE SON CHIFFRE l'écrit au-delà d'un bout de
          son trait, dans son prolongement : c'est ainsi qu'on cote à la main
          la profondeur d'un placard, plutôt que de l'envoyer flotter dans la
          pièce voisine (revue « Claire »).
        */
        const longueurMot = largeurDuTexte(txt, 7.5);
        const courte = longueurMot > longPage - 4;
        const audela = courte ? [-(longueurMot / 2 + 3) / longPage, 1 + (longueurMot / 2 + 3) / longPage] : [];
        // Et elle reste près de son mur : loin, rien ne dit plus ce qu'elle
        // mesure — elle traversait la pièce et ses meubles (revue « dessins »).
        // Celle d'une façade en creux n'a que ce côté : elle peut passer sous les
        // prises et leur nom plutôt que de les barrer.
        const ecarts = enCreux.has(w.id) ? [6, 8.5, 11, 16, 20, 25] : [6, 8.5, 11];
        let mieux: {
          A: Pt;
          B: Pt;
          n: Pt;
          texte: Pt;
          cout: number;
          taille: number;
          attaches: (readonly [Pt, Pt])[];
          mot: string;
          ecrit: string;
          perdue: boolean;
        } | null = null;
        for (const sgn of enCreux.has(w.id) ? [-coteDehors(w)] : [1, -1]) {
          const n = normalePage(w, sgn);
          const F = (sgn > 0 ? facesC.plus : facesC.moins) * scale;
          const portees = [porteeAuBout(a, n), porteeAuBout(b, n)];
          const pieceDuBord = pieceDuPoint(plus({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, n, F + 1.5));
          /*
            LA COTE DE LA FACE QU'ON A SOUS LES YEUX — revue « Sandrine » : un
            refend coupé à la jonction de deux pièces se cotait au plus long
            de ses deux côtés, toutes pièces confondues (3,54 m côté chambre
            pour une chambre de 3,50). Écrite d'un côté, elle cote la pièce
            de ce côté.
          */
          const pieceIci = pieceDuBord >= 0 ? partsAvecSurface[pieceDuBord] : undefined;
          const longueurIci = pieceIci ? longueurCotee(walls, w, [pieceIci]) : null;
          const txtIci = longueurIci !== null ? `${frLen(longueurIci)} m` : txt;
          // De ce côté, le mur n'est qu'un tronçon d'une face plus longue : on
          // n'y écrit pas un morceau, on cote de l'autre côté.
          const entiere = pieceIci ? faceEntiere(w, pieceIci) : null;
          const morceau = longueurIci !== null && entiere !== null && entiere > longueurIci + 0.02;
          /*
            LA PIÈCE TROP PETITE POUR SES COTES LES PORTE DEHORS — un WC de
            1,06 × 1,16 : rien n'y tient, et la chambre d'à côté écrivait
            « 1,13 m », un morceau de SA face. Elle y prête sa place, la
            valeur et les deux bouts restent ceux du WC.
          */
          const dehors = morceau && faces.length > 1 && faces.some((v) => v !== null && Math.abs(v - longueurCotee(walls, w, parts)) < 0.01);
          const troncon = morceau && !dehors ? 5000 : 0;
          const mot = dehors ? txt : txtIci;
          const bornes = dehors ? bornesAuNu(walls, w, parts) : null;
          const surMur = (m: number) => plus(a, u, m * scale);
          for (const off of ecarts) {
            const A = plus(bornes ? surMur(bornes.s0) : a, n, F + off);
            const B = plus(bornes ? surMur(bornes.s1) : b, n, F + off);
            // Les bouts du trait passent dans les murs qu'il rejoint : on ne
            // compte que la portée libre.
            const rogne = Math.min(longPage / 3, F + 4);
            const encreTrait = encre.leLong(plus(A, u, rogne), plus(B, u, -rogne));
            const barre =
              barreUnMot(A, B) +
              (traitsDuCreux.some((q) => q.mur === w.id && Math.abs((q.A.x - A.x) * n.x + (q.A.y - A.y) * n.y) < 4) ? 1 : 0);
            const attaches = (
              [
                [bornes ? surMur(bornes.s0) : a, A, bornes ? 0 : portees[0]],
                [bornes ? surMur(bornes.s1) : b, B, bornes ? 0 : portees[1]],
              ] as const
            )
              .filter(([, , portee]) => portee < F + off - 1)
              .map(([P, Q]) => [plus(P, n, F + 1), plus(Q, n, 1.5)] as const);
            const coutAttaches = attaches.reduce(
              (s, [P, Q]) =>
                s + encre.leLong(plus(P, n, 0.5), plus(Q, n, -2.5)) * 0.3 + barreUnMot(P, Q, 0) * 150 + off * 0.4,
              0,
            );
            for (const [t, cote, taille] of [0.5, 0.38, 0.62, 0.26, 0.74, 0.16, 0.84, 0.08, 0.92, 0.02, 0.98, -0.14, 1.14, ...audela].flatMap((tt) =>
              // Le mot se pose au-delà du trait — ou, quand le trait est assez
              // loin du mur, entre les deux ; et un cran plus petit s'il le faut.
              [7.5, 6.5].flatMap((z) => (off >= 14 ? [[tt, 1, z], [tt, -1, z]] : [[tt, 1, z]])),
            )) {
              const c = plus({ x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t }, n, (taille * 0.64) * cote);
              // À l'étroit et sur un trait, la valeur perd son « m », comme une largeur de porte :
              // « 1,06 m » mordait l'arc de la porte du WC.
              for (const ecrit of taille < 7.5 ? [mot, mot.replace(' m', '')] : [mot]) {
              // Écrit au bout du trait, il s'écarte aussi de son tiret.
              const au = ecrit === mot ? c : plus(c, n, 2);
              const q = boiteDuMot(ecrit, au.x, au.y, taille, angle);
              if (!dansLaFenetre(q.boite)) continue;
              const chocs = libre(q.boite) ? 0 : 1;
              const cout =
                (ecrit === mot ? 0 : 60) +
                chocs * 10000 +
                encre.sous(q.boite) * 20 +
                // Traverser un meuble, un symbole, un battant coûte cher : la
                // cote se pose sur le blanc qui longe son mur.
                encreTrait * 20 +
                barre * 400 +
                coutAttaches +
                (pieceDuBord >= 0 && pieceDuPoint(c) !== pieceDuBord ? 3000 : 0) +
                troncon +
                (dehors ? 40 : 0) +
                off * 0.5 +
                Math.abs(t - 0.5) * 14 +
                (taille < 7.5 ? 25 : 0);
              const ou = pieceDuPoint(c);
              if (!mieux || cout < mieux.cout) mieux = { A, B, n, texte: au, cout, taille, attaches, mot, ecrit, perdue: (pieceDuBord >= 0 && ou >= 0 && ou !== pieceDuBord) || maconnerie.sous(q.boite) > 8 };
              }
            }
          }
        }
        if (!mieux) continue;
        // Déjà dite de l'autre côté de la même pièce : elle ne se répète pas à l'étroit.
        const miennes = partsAvecSurface.filter((p) => p.walls.some((x) => x.id === w.id));
        const siennes = miennes.map((p) => p.roomId);
        // La pièce est entre les deux : les retours d'un coffre, dos à dos, gardent chacun la leur.
        const entre = (v: WallSeg) => ({ x: (v.a.x + v.b.x + w.a.x + w.b.x) / 4, z: (v.a.z + v.b.z + w.a.z + w.b.z) / 4 });
        const redite = cotesDeCloison.some(
          (c) =>
            c.mot === mieux!.mot &&
            Math.abs(c.u.x * u.y - c.u.y * u.x) < 0.03 &&
            miennes.some((p) => c.pieces.has(p.roomId) && dansLePoche(entre(c.w), [p.surface!.pts])),
        );
        if (redite && mieux.cout > 60) continue;
        // Sans place ici, son chiffre tomberait chez la voisine, qui le prendrait pour elle, ou dans le noir d'un mur : il se tait.
        if (mieux.perdue) continue;
        cotesDeCloison.push({ pieces: new Set(siennes), mot: mieux.mot, u, w });
        const { A, B, n } = mieux;
        for (const [P, Q] of mieux.attaches) trace(P, Q, 0.4, TRAIT_COTE);
        trace(A, B, 0.6, TRAIT_COTE);
        tiret(A, u, n, 2.6, 0.8, TRAIT_COTE);
        tiret(B, u, n, 2.6, 0.8, TRAIT_COTE);
        ecrire(mieux.ecrit, [mieux.texte], mieux.taille, angle, TEXTE_COTE);
      }
      // En dernier : chaque mot a sa place.
      for (const [p, q, w] of attachesDeFacade) {
        const l = Math.hypot(q.x - p.x, q.y - p.y);
        const le = (k: number) => plus(p, { x: (q.x - p.x) / (l || 1), y: (q.y - p.y) / (l || 1) }, k);
        // Un point et demi : la virgule descend sous la boîte du mot, et le trait la touchait.
        const surUnMot = (c: Pt) => posees.some((o) => c.x > o.x - 1.5 && c.x < o.x + o.w + 1.5 && c.y > o.y - 1.5 && c.y < o.y + o.h + 1.5);
        let debut: number | null = null;
        for (let k = 0; k <= l + 0.5; k += 0.5) {
          const blanc = k <= l && !surUnMot(le(k));
          if (blanc) debut ??= k;
          else if (debut !== null) {
            const fin = k > l ? l : k - 0.5;
            if (fin - debut > 1) d.line(le(debut).x, le(debut).y, le(fin).x, le(fin).y, w, GREY);
            debut = null;
          }
        }
      }
    }

    // ------------------------------------------------- plan des gaines
    // Le cheminement passe SOUS les symboles : c'est un tracé de chantier,
    // pas une annotation. En tireté fin, il se lit sans manger le plan, et
    // il se superpose au métré du tableau de tirage — même source, mêmes
    // longueurs.
    if (ctx.routes && ctx.routes.length > 0) {
      /*
        LES GAINES S'ÉCARTENT EN FAISCEAU — voir `ecarterLesGaines`.

        Elles partent toutes du même tableau et longent le même contour :
        tracées telles quelles, trois départs font un seul tireté. L'écart se
        referme sur l'appareil, pour que chaque gaine finisse exactement sur
        le symbole qu'elle alimente.
      */
      for (const r of gainesDuPlan) {
        if (r.path.length < 2) continue;
        // Un tireté fin : lisible sans manger le plan, et distinct du trait
        // plein des murs comme du pointillé des passages.
        //
        // À LA COULEUR DE SON CIRCUIT — revues du dossier : les six départs
        // avaient le même bleu, quand le tableau de tirage juste au-dessus
        // les distingue chacun par sa teinte.
        const repere = ctx.circuitsDesAppareils?.get(r.id);
        // Et à son tireté propre : distinct sur une photocopie.
        d.dashedPath(r.path.map(px), 0.8, repere ? markColor(repere) : '#2F6BFF', motifDuRepere(repere));
      }
      /*
        LES RETOMBÉES, AU PIED DU TRACÉ — relevé du patron : « pour les
        gaines, très souvent on passe par le plafond, et pas les murs, sauf
        pour les retombées vers les points d'élec (inter, etc.) ».

        Le plan ne montre que la projection : sans repère, rien ne dit que
        la gaine descend le long du mur à cet endroit, et c'est pourtant là
        qu'on fera la saignée. Un petit triangle plein, pointe en bas, se
        pose sur le dernier point, à la couleur du circuit (voir
        `symboleDeRetombee`). Les points de plafond n'en ont pas : la gaine
        finit sur eux.

        Après TOUS les tiretés : une gaine voisine ne barre pas le symbole.
      */
      for (const r of gainesDuPlan) {
        if (r.path.length < 2 || r.pose?.kind !== 'plafond' || r.pose.jusqua === undefined) continue;
        const pied = px(r.path[r.path.length - 1]);
        if (!dansLeCadre(pied)) continue;
        const repere = ctx.circuitsDesAppareils?.get(r.id);
        symboleDeRetombee(d, pied, repere ? markColor(repere) : '#2F6BFF');
      }
      /*
        D'OÙ ELLES ARRIVENT, SUR UN NIVEAU SANS TABLEAU : sans repère, toutes
        les gaines partaient d'un point vide du plan. Un carré, et son mot.
      */
      const depart = extra?.arrivee ? ctx.routes.find((r) => r.pose?.depuis !== undefined && r.pose.kind === 'plafond') : undefined;
      if (depart) {
        const q = px(depart.path[0]);
        d.rect(q.x - 4.5, q.y - 4.5, 9, 9, '#FFFFFF', ENCRE_ELEC, 1.1);
        d.poly([{ x: q.x - 2.4, y: q.y - 1.8 }, { x: q.x + 2.4, y: q.y - 1.8 }, { x: q.x, y: q.y + 2.6 }], ENCRE_ELEC, null);
        const mot = 'Arrivée du tableau';
        const l = largeurDuTexte(mot, 6.5, true) + 4;
        const places = [
          { x: q.x + 7, y: q.y - 4 }, { x: q.x - 7 - l, y: q.y - 4 }, { x: q.x - l / 2, y: q.y + 7 }, { x: q.x - l / 2, y: q.y - 15 },
        ].map((c) => ({ ...c, w: l, h: 8 }));
        const b = places.find((c) => libre(c) && dansLaFenetre(c)) ?? places[0];
        reserver(b);
        d.rect(b.x, b.y, b.w, b.h, '#FFFFFF', null);
        d.text(mot, b.x + 2, b.y + 2, 6.5, ENCRE_ELEC, { bold: true, align: 'left' });
      }
      /*
        LE REPÈRE AU BOUT DE CHAQUE GAINE — revue « dessins » : aucun « Cn »
        n'était écrit sur le tracé ; il fallait remonter le tireté jusqu'au
        tableau pour savoir quel circuit descendait là. Chaque gaine porte son
        repère à son arrivée, une fois par grappe : trois prises voisines du
        même circuit n'écrivent pas trois fois « C4 ».
      */
      const reperesPoses: { x: number; y: number; mark: string }[] = [];
      for (const r of gainesDuPlan) {
        if (r.path.length < 2) continue;
        const repere = ctx.circuitsDesAppareils?.get(r.id);
        if (!repere) continue;
        const bout = px(r.path[r.path.length - 1]);
        if (!dansLeCadre(bout)) continue;
        if (reperesPoses.some((q) => q.mark === repere && Math.hypot(q.x - bout.x, q.y - bout.y) < 28)) continue;
        // À l'épaule du triangle, du côté où la gaine arrive : le texte ne
        // se pose pas sur le tracé qu'il nomme.
        const avant = px(r.path[r.path.length - 2]);
        const cote = bout.x - avant.x >= 0 ? 1 : -1;
        const T = 5.8;
        const larg = largeurDuTexte(repere, T, true) + 2;
        // Quatre places autour du bout, la première libre l'emporte : jamais
        // sur une étiquette de pièce, une cote ou un symbole déjà posés.
        const places = [
          { x: cote > 0 ? bout.x + 6 : bout.x - 6 - larg, y: bout.y + 2 },
          { x: cote > 0 ? bout.x - 6 - larg : bout.x + 6, y: bout.y + 2 },
          { x: bout.x - larg / 2, y: bout.y + 6 },
          { x: bout.x - larg / 2, y: bout.y - 6 - T },
        ].map((q) => ({ x: q.x - 1, y: q.y - 1.5, w: larg, h: T + 1.2 }));
        const boite = places.find((b) => libre(b) && dansLaFenetre(b));
        if (!boite) continue;
        posees.push(boite);
        d.rect(boite.x, boite.y, boite.w, boite.h, '#FFFFFF', null);
        d.text(repere, boite.x + 1, boite.y + 1.5, T, markColor(repere), { bold: true, align: 'left' });
        reperesPoses.push({ x: bout.x, y: bout.y, mark: repere });
      }
    }

    /*
      LES LIENS S'ÉCARTENT DES SYMBOLES — voir `horsDesDisques`. Chaque
      symbole, mural ou de plafond, retient son disque et sa marge ; un lien
      qui le traverse s'interrompt, et reprend de l'autre côté.
    */
    const disquesElec: { x: number; y: number; r: number }[] = [];
    for (const { f, face, along, postes } of unites) {
      const q = px(facePoint(face, Math.max(0, Math.min(face.len, along)), sortieDuMur(f.id)));
      disquesElec.push({ x: q.x, y: q.y, r: rayonDuSymbole(postes.length) + MARGE_LIEN });
      // Son « ×2 » aussi, posé à droite du symbole : un lien ne le barre pas.
      if (symboleCompact(postes, f.kind).fois) {
        disquesElec.push({ x: q.x + 7.7, y: q.y + 5.3, r: 4.5 + MARGE_LIEN });
      }
    }
    for (const cl of ctx.ceiling ?? []) {
      const q = px(cl.at);
      disquesElec.push({ x: q.x, y: q.y, r: rayonPlafond(cl) + MARGE_LIEN });
    }
    // Le mot d'un symbole aussi : un lien ne barre pas « RJ45 ».
    for (const mot of motsDesSymboles.values()) {
      const l = largeurDuTexte(mot.texte, mot.taille, true);
      const h = mot.taille * 0.72;
      disquesElec.push({ x: mot.base.x, y: mot.base.y + h / 2, r: Math.hypot(l, h) / 2 + MARGE_LIEN });
    }
    const tracerLien = (pts: Pt[]) => {
      for (const morceau of horsDesDisques(pts, disquesElec)) {
        d.dashedPath(morceau, LIEN_LARGEUR, ENCRE_ELEC, [3, 2.2], LIEN_ALPHA);
      }
    };

    for (const l of lampes) dessinerUneLampe(d, l, px);

    // ------------------------------------------- appareillage électrique
    // Même convention qu'à l'écran : le symbole se pose DANS la pièce,
    // devant la face qui le porte, relié au mur par un filet. Les appareils
    // qui tombent au même point s'échelonnent le long de ce filet.
    if (ctx.fixtures && ctx.fixtures.length > 0) {
      /*
        LES LIENS MURAUX D'ABORD — même règle que le plafond : ils passent
        SOUS les symboles, jamais dessus. Et le filet s'ancre LÀ OÙ EST le
        symbole (0,2 + rang × 0,24 du mur) : ancré à 0,16 fixe, il
        s'arrêtait vingt-huit centimètres avant un appareil échelonné.
      */
      const sortie = (g: Fixture) => sortieDuMur(g.id);
      /** L'unité qui porte cet appareil : un lien vise une PLAQUE. */
      const uniteDe = (id: string) =>
        unites.find((u) => u.membres.some((m) => m.f.id === id));
      for (const v of unites) {
        for (const cid of v.membres.flatMap((m) => m.f.commands ?? [])) {
          const cible = uniteDe(cid);
          if (!cible || cible === v) continue;
          const de = facePoint(
            v.face,
            Math.max(0, Math.min(v.face.len, v.along)),
            sortie(v.f),
          );
          const vers = facePoint(
            cible.face,
            Math.max(0, Math.min(cible.face.len, cible.along)),
            sortie(cible.f),
          );
          tracerLien(linkCurve({ x: de.x, z: de.z }, { x: vers.x, z: vers.z }).map(px));
        }
      }
      for (const { f, face, along, postes } of unites) {
        // Une cote d'appareil devenue folle — un mur recoupé depuis la pose,
        // par exemple — enverrait son symbole à l'autre bout de la feuille.
        // On la borne à la face, et on jette ce qui sortirait du cadre.
        const x = Math.max(0, Math.min(face.len, along));
        const anchor = px(facePoint(face, x, 0.02));
        const q = px(facePoint(face, x, sortieDuMur(f.id)));
        if (!dansLeCadre(q)) continue;
        /*
          LE SYMBOLE REGARDE SON MUR, ET SON FILET S'ARRÊTE AVANT LUI —
          relevé du patron : « les icônes doivent être tournées de façon à
          comprendre sur quel mur elles se posent », et « le trait rouge ne
          doit pas traverser l'icône mais s'arrêter 1 px avant ». Tous
          étaient posés droits, tige vers le bas de la feuille : à l'envers
          sur le mur du haut, en travers sur ceux de côté. Le jeu : la
          demi-épaisseur de la tige (0,45) et du filet (0,3), à bouts ronds,
          plus un pixel d'air (0,75 point).
        */
        const { symbole, fois } = symboleCompact(postes, f.kind);
        const { versLeMur, bout } = filetJusquAuSymbole(anchor, q, symbole, ECHELLE_SYMBOLE, 0.45 + 0.3 + 0.75);
        if (bout) d.path([anchor, bout], 0.6, ENCRE_ELEC);
        /*
          PLUS DE PASTILLE BLANCHE SOUS LE SYMBOLE — relevé du patron :
          « enlève le bloc blanc derrière les icônes des éléments
          électriques ».

          Elle protégeait le symbole des hachures du mur, et elle perçait le
          mur : une rangée de disques blancs mangeait la maçonnerie qu'on
          est venu lire. Le symbole se pose au nu du mur, du côté de la
          pièce, où le fond est clair de toute façon.
        */
        /*
          UN SYMBOLE, ET SON NOMBRE — relevé du patron : « si 3 prises en
          bloc de 3, mettre l'icône prise avec un "x3" en petit à côté ».
        */
        // L'interrupteur général garde son violet, comme dans la légende.
        const teintePropre = FIXTURES[f.kind].teintePropre;
        if (teintePropre) drawSymbol(d, symbole, q.x, q.y, ECHELLE_SYMBOLE, teintePropre, 0.9, versLeMur);
        else drawSymbol(d, symbole, q.x, q.y, ECHELLE_SYMBOLE, ENCRE_ELEC, 0.9, versLeMur);
        /*
          LE MOT DE L'ARCHITECTE — « 2 », « RJ45 », « LV »… — écrit droit, à
          la place retenue avant les cotes (voir plus haut).
        */
        const libelle = libelleDuSymbole(postes, f.kind, f.usage);
        const mot = motsDesSymboles.get(f.id);
        if (mot) d.text(mot.texte, mot.base.x, mot.base.y, mot.taille, ENCRE_ELEC, { bold: true });
        if (fois && !libelle?.compte) {
          d.text(`×${fois}`, q.x + SYMBOL_SPAN * ECHELLE_SYMBOLE * 0.45, q.y + SYMBOL_SPAN * ECHELLE_SYMBOLE * 0.3, 6, ENCRE_ELEC, {
            align: 'left',
            bold: true,
          });
        }
      }
      /*
        ET LES MOTS PAR-DESSUS, aux places retenues avant les cotes.

        Ils se dessinent après TOUS les symboles, jamais entre deux : un
        sigle passait sous le filet de l'appareil suivant, et le dernier
        dessiné gagnait — l'ordre de tracé bat l'opacité.
      */
      for (const m of motsAppareil) {
        d.text(m.texte, m.x, m.y, TAILLE_SIGLE, m.couleur, {
          align: 'left',
          bold: m.bold,
        });
      }
    }

    /*
      LES DÉTECTEURS D'OUVERTURE : « DO » en bleu, dans la baie, côté pièce —
      ce que le plan d'architecte écrit en toutes lettres.
    */
    if (ctx.fixtures) {
      for (const o of openings.filter((x) => x.detecteur)) {
        const g = px(placeDuDetecteur(o, partOf.get(roomOf(o))?.labelAt));
        if (!dansLeCadre(g)) continue;
        const t = 4.2;
        d.rect(g.x - t * 1.2, g.y - t * 0.65, t * 2.4, t * 1.3, '#FFFFFF', C_LED, 0.5);
        d.text('DO', g.x, g.y - t * 0.36, t, C_LED, { bold: true, align: 'center' });
      }
    }

    {
      /**
       * LE PLAFOND NE DÉPEND PAS DE L'APPAREILLAGE MURAL.
       *
       * Ce bloc vivait À L'INTÉRIEUR de celui des prises : un logement où
       * l'on avait posé six spots mais pas encore une seule prise sortait
       * avec un plan muet — ni symbole, ni cote, ni lien de commande. C'est
       * l'ordre de travail le plus naturel qui était puni : on équipe
       * souvent le plafond d'abord, pièce par pièce.
       */
      const quadsMur = wallQuads(walls);
      const murParId = new Map(walls.map((w) => [w.id, w]));
      /**
       * LE PLAFOND, SUR LE MÊME PLAN.
       *
       * Il a eu sa feuille à lui, et c'était une erreur : on ne place pas
       * un point lumineux sans voir où tombent les cloisons, les meubles
       * et les commandes murales qui l'allument. On lisait donc les deux
       * feuilles côte à côte en reportant les cotes de l'une sur
       * l'autre. Sol et plafond sont la même pièce : un seul plan.
       */
      const plafond = ctx.ceiling ?? [];
      /*
        LA PLACE DES CARTOUCHES, RETENUE AVANT LES COTES DU PLAFOND.

        Le cartouche se peint en dernier, avec son fond blanc : ce qui passe
        dessous disparaît. On calcule donc son emprise ici — la MÊME formule
        que le dessin, plus bas — pour que les cotes du plafond l'évitent.
        Voir `siglesPlafond` pour l'autre moitié de la règle.
      */
      // Les cartouches sont posés bien plus haut, AVANT les cotes : ils
      // sont déjà dans la réserve, il n'y a rien à y ajouter ici.

      if (plafond.length > 0) {
        // Les liens d'abord : ils passent SOUS les symboles, jamais dessus.
        for (const cl of plafond) {
          for (const fid of cl.commands ?? []) {
            const f = (ctx.fixtures ?? []).find((x) => x.id === fid);
            const w = f ? murParId.get(f.wallId) : undefined;
            if (!f || !w) continue;
            const face = wallFace(w, quadsMur.get(w.id), f.side);
            // Depuis le symbole de l'interrupteur — le disque le dégage.
            const depart = facePoint(face, faceX(face, f.along), sortieDuMur(f.id));
            const arrivee = cl.trace
              ? pointDAccroche(cl, { x: depart.x, z: depart.z })
              : linkAnchor({ x: depart.x, z: depart.z }, cl.at, CEILINGS[cl.kind].d * 0.7);
            tracerLien(linkCurve({ x: depart.x, z: depart.z }, arrivee).map(px));
          }
        }

        /**
         * LES COTES DE CHAQUE APPAREIL — sans elles, on ne pose pas.
         *
         * Le plan portait les cotes des MURS, et on le croyait complet :
         * il disait où sont les cloisons, jamais où percer le plafond. Un
         * point lumineux ne se place pas à l'œil — on tend un mètre
         * depuis deux murs, et c'est exactement ce que l'écran montre en
         * pointillés bleus quand on le déplace. Les deux cotes partent
         * d'équerre AVEC LA TRAME du logement, comme le dessin lui-même.
         */
        /*
          LE PLAFOND ÉCRIT DANS LA RÉSERVE DE LA FEUILLE, pas dans la
          sienne. Pastilles et sigles y sont retenus depuis le début ; les
          traits de ses cotes, décidés plus haut, sont déjà encrés.
        */
        const etiquettes = posees;
        const pastilles = pastillesPlafond;
        const sigles = siglesPose;
        // Et le cartouche, lui, n'aura que les sigles à éviter.
        siglesPlafond.push(...sigles.values());
        const seTouchent = (a: Boite, b: Boite) =>
          a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
        const auLarge = (b: Boite) =>
          !etiquettes.some((o) => seTouchent(b, o)) &&
          !pastilles.some((o) => seTouchent(b, o));
        /**
         * CE QUI EST DEJA COTE NE SE RECOTE PAS : la chaîne d'une ligne
         * commence par « du mur au premier », exactement ce que la cote de
         * pose vient de mesurer — même mur, même spot. On retient le SEGMENT.
         */
        const cotesPosees = new Set<string>();
        const cleCote = (a: Pt, b: Pt) => {
          const u = `${Math.round(a.x)},${Math.round(a.y)}`;
          const v = `${Math.round(b.x)},${Math.round(b.y)}`;
          return u < v ? `${u}|${v}` : `${v}|${u}`;
        };
        /**
         * L'emprise de la plaque d'une cote, centrée sur son point — taillée
         * sur le texte ; la même pour réserver et pour dessiner.
         */
        const TAILLE_COTE = 6.5;
        const boiteCote = (p: Pt, texte: string): Boite => {
          const q = plaqueDeCote(texte, TAILLE_COTE);
          return { x: p.x - q.w / 2, y: p.y - q.h / 2, w: q.w, h: q.h };
        };
        /*
          TOUS LES TRAITS D'ABORD, TOUTES LES VALEURS ENSUITE. Chaque cote
          traçait son tireté puis posait sa plaque, et le tireté de la cote
          SUIVANTE passait par-dessus la plaque d'avant : « 113 » barré par la
          cote du spot voisin. Les plaques se posent quand plus aucun trait ne
          viendra.
        */
        // Les mots des symboles (« RJ45 », « 2 ») : la cote s'interrompt
        // devant eux plutôt que de les barrer.
        const disquesDesMots = [
          ...[...motsDesSymboles.values()].map((mot) => {
            const l = largeurDuTexte(mot.texte, mot.taille, true);
            const h = mot.taille * 0.72;
            return { x: mot.base.x, y: mot.base.y + h / 2, r: Math.hypot(l, h) / 2 + 0.8 };
          }),
          // Et le « DO » d'un détecteur d'ouverture.
          ...(ctx.fixtures ? openings.filter((o) => o.detecteur) : []).map((o) => {
            const g = px(placeDuDetecteur(o, partOf.get(roomOf(o))?.labelAt));
            return { x: g.x, y: g.y, r: 6.5 };
          }),
        ];
        for (const c of cotesDePlafond) {
          cotesPosees.add(cleCote(c.a, c.b));
          for (const morceau of horsDesDisques([c.a, c.b], disquesDesMots)) {
            d.dashedPath(morceau, 0.6, SKY, [2, 3]);
          }
          const l = Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y) || 1;
          const nx = (c.b.y - c.a.y) / l;
          const ny = -(c.b.x - c.a.x) / l;
          d.line(c.b.x - nx * 3, c.b.y - ny * 3, c.b.x + nx * 3, c.b.y + ny * 3, 0.8, SKY);
        }
        const chainesTracees = chainesPlafond.filter((c) => !cotesPosees.has(cleCote(c.a, c.b)));
        for (const c of chainesTracees) {
          for (const morceau of horsDesDisques([c.a, c.b], disquesDesMots)) {
            d.dashedPath(morceau, 0.6, GREY, [2, 2]);
          }
        }
        /*
          L'ÉTIQUETTE GLISSE LE LONG DE SA COTE, sans jamais la quitter — de
          part et d'autre du milieu, puis de part et d'autre du trait ; et si
          RIEN n'est libre, la valeur cède : la ligne de cote et son repère
          restent. Entre deux places libres, la plus blanche.
        */
        const poserValeur = (a: Pt, b: Pt, texte: string, couleur: string, plafond: boolean) => {
          const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const sur = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
          const decale = (q: Pt, k: number) => ({
            x: q.x + ((b.y - a.y) / l) * k,
            y: q.y - ((b.x - a.x) / l) * k,
          });
          let p: Pt | null = null;
          let tache = Infinity;
          for (const k of [0, 9, -9, 18, -18]) {
            for (const t of [0.5, 0.34, 0.66, 0.22, 0.78, 0.14, 0.86]) {
              const q = decale(sur(t), k);
              const bx = boiteCote(q, texte);
              if (!auLarge(bx)) continue;
              // Sur son propre trait, la plaque le couvre : on ne compte que
              // ce qui dépasse de lui.
              const v = encre.sous(bx) - (k === 0 ? bx.w * 4 : 0) + Math.abs(k) * 0.5;
              if (v < tache) {
                tache = v;
                p = q;
              }
            }
          }
          if (!p) return;
          const boite = boiteCote(p, texte);
          etiquettes.push(boite);
          if (plafond) cotesPlafond.push(boite);
          encre.boite(boite);
          d.rect(boite.x, boite.y, boite.w, boite.h, '#FFFFFF', null, 0);
          d.text(texte, p.x, p.y - 2.5, TAILLE_COTE, couleur, { bold: true });
        };
        for (const c of cotesDePlafond) {
          poserValeur(c.a, c.b, `${Math.round(c.dist * 100)}`, SKY, true);
        }
        for (const c of chainesTracees) {
          poserValeur(c.a, c.b, `${Math.round(c.val * 100)}`, INK, true);
        }

        // Puis les appareils, à leur diamètre réel, jamais plus petits
        // que lisibles : un spot de 9 cm ferait deux points au 1:100.
        /**
         * LE SIGLE S'ECARTE DE CELUI DU VOISIN.
         *
         * Releve sur une capture du dossier : dans la circulation, le DAAF
         * est pose a quelques centimetres du point lumineux — la norme le
         * veut la, justement. Les deux sigles s'ecrivaient alors au meme
         * point, l'un sur l'autre, et le plan portait un mot qui n'existe
         * pas : « DCAF ». Deux informations perdues d'un coup.
         *
         * Meme remede que pour les notes : la punaise ne bouge pas, le mot
         * si. On cherche court (20 points) — un sigle pose loin de son
         * appareil ment davantage qu'un sigle serre.
         */
        for (const cl of plafond) {
          const spec = CEILINGS[cl.kind];
          const q = px(cl.at);
          if (!dansLeCadre(q)) continue;
          const r = Math.max(
        RAYON_PLAFOND_MIN,
        Math.min(RAYON_PLAFOND_MAX, (spec.d / 2) * scale),
      );
          /*
            PLUS DE PASTILLE BLANCHE SOUS LE SYMBOLE DE PLAFOND — relevé du
            patron : « enlève les blocs blancs derrière les icônes élec dans
            le plan ». C'était le dernier : celle des appareils muraux avait
            déjà sauté, pour la même raison. Le disque protégeait le symbole
            et perçait tout ce qui passait dessous — le sol, un meuble, un
            trait de cheminement. Sa place est RETENUE (voir `pastilles`) :
            aucune étiquette ne vient s'y écrire, et le symbole se lit sans
            avoir besoin de creuser un trou.
          */
          // Le ruban LED suit son tracé, en zigzag bleu (plan d'architecte).
          if (cl.trace && cl.trace.length >= 2) {
            d.path(zigzag(cl.trace.map(px), 3, 1, cl.ferme), 0.7, C_LED);
            continue;
          }
          drawSymbol(d, CEILING_SYMBOL[cl.kind], q.x, q.y, r / 9, ENCRE_ELEC, 1.1);
        }
      }


      /**
       * La légende se pose dans le coin le plus LIBRE, pas toujours à
       * gauche.
       *
       * Elle était clouée en bas à gauche. Sur un logement en L, ou dès
       * qu'on décalait le cadrage dans l'aperçu, elle se posait en plein
       * milieu des pièces — masquant les murs qu'elle était censée
       * expliquer. On mesure donc l'emprise du plan sur la page, et on
       * choisit le coin qu'il recouvre le moins.
       */
      // Sur une zone, elle vient après le voile (voir plus bas).
      if (colonnesLegende.length > 0 && !zone) {
        /*
          ON RELIT LES COLONNES, ON NE LES REFAIT PAS. Elles ont été bâties là
          où la place a été réservée : c'est la seule façon que la boîte
          dessinée soit celle qu'on a retenue.
        */
        drawLegendBox(d, FRAME.x + 16, legendeY, legendeW, colonnesLegende);
      }
    }

    /*
      CE QUI RÉSERVE DÉJÀ SA PLACE SUR LA FEUILLE.

      Les cartouches de pièce posent leur fond blanc — « on réserve la place
      du cartouche », comme sur un plan papier. Les notes viennent APRÈS eux
      et s'en écartent : sans ça, une note posée au milieu d'une pièce
      s'écrit en travers de sa surface, et le lecteur perd les deux.
    */
    const emprises: { x: number; y: number; w: number; h: number }[] = [];

    // Cartouche au centre de chaque pièce : son nom, sa surface. Le texte
    // rétrécit à mesure que les pièces se multiplient et se resserrent.
    if (showSurfaces) {
      const big = parts.length === 1;
      for (const part of parts) {
        if (!part.surface) continue;
        const label = roomNames[part.roomId] ?? '';
        const area = `${part.surface.exact ? '' : '≈ '}${frM2(part.surface.area)} m²`;
        /*
          LE CARTOUCHE POSE SON PROPRE FOND.

          « Au large » ne veut pas dire « seul » : la cote d'un refend tombe
          dans la pièce qu'il borde, et elle venait s'écrire en travers de
          « Chambre · 12,0 m² ». Déplacer l'un ou l'autre ne règle qu'un cas
          — le prochain élément qui passe par là recommencerait. Un
          rectangle blanc à la taille du texte règle tous les cas d'un coup,
          et c'est ce que fait un plan papier : on réserve la place du
          cartouche.
        */
        const gros = big ? 11 : 8.5;
        /*
          LA PLACE A ÉTÉ RETENUE AVANT LES COTES — voir « puis le cartouche
          de la pièce ». On la relit, on ne la recalcule pas : deux calculs
          de la même chose finissent par diverger, et l'arbitre protégerait
          alors une place que le dessin n'occupe pas.
        */
        const pose = cartouchesPose.get(part.roomId);
        if (!pose) continue;
        emprises.push(pose);
        // Un fond VOILÉ, pas un pavé blanc : ce qui passerait dessous — un
        // symbole, un lien — se devine encore. Et il s'arrête au nu des murs :
        // tout sauf la maçonnerie, en pair-impair (voir `maconnerie`).
        const surUnMur = maconnerie.sous(pose) > 0;
        if (surUnMur) {
          const page = rectArrondi(0, 0, PAGE_W, PAGE_H, 0);
          d.save();
          if (massifs.length > 0) d.clipContours([page, ...massifs.map((c) => c.map(px))]);
          d.clipContours([page, ...poche.contours.map((c) => c.map(px))]);
        }
        d.poly(
          rectArrondi(pose.x, pose.y, pose.w, pose.h, 3),
          solDe(part.roomId),
          null,
          0,
          false,
          0.8,
        );
        if (surUnMur) d.restore();
        if (pose.lignes) {
          const pasLigne = (pose.debout ? pose.w : pose.h) / pose.lignes.length;
          pose.lignes.forEach((l, i) => {
            // Du milieu de la ligne à sa base ; debout, on lit de bas en haut.
            const k = (i + 0.5) * pasLigne + 0.36 * l.corps;
            const encreLigne = l.gras ? INK : GREY;
            if (pose.debout) d.text(l.texte, pose.x + k, pose.cy, l.corps, encreLigne, { bold: l.gras, angle: 90 });
            else d.text(l.texte, pose.cx, pose.y + pose.h - k, l.corps, encreLigne, { bold: l.gras });
          });
          continue;
        }
        // Nom au-dessus, surface en dessous (l'axe y du PDF monte).
        const dims = dimensionsPose.get(part.roomId);
        if (dims) d.text(dims.texte, dims.x, dims.y, 6.5, GREY);
        if (label && pose.avecAire) {
          d.text(label, pose.cx, pose.cy + 2.2, gros, INK, { bold: true });
          d.text(area, pose.cx, pose.cy - 7.2, big ? 8.5 : 7, GREY);
        } else if (label) {
          // Le cartouche compact : le nom abrégé, la surface toujours.
          const petit = big ? 8.5 : 7;
          d.text(nomAbrege(label), pose.cx, pose.cy + 1.6, petit * 1.05, INK, { bold: true });
          d.text(area, pose.cx, pose.cy - 6.4, petit, GREY);
        } else if (pose.avecAire) {
          d.text(area, pose.cx, pose.cy + 3, big ? 12 : 9, INK, { bold: true });
          d.text('surface au sol', pose.cx, pose.cy - 8, 6.5, GREY);
        } else {
          // « surface au sol » a cédé la place : la surface seule, centrée.
          d.text(area, pose.cx, pose.cy - 0.36 * (big ? 12 : 9), big ? 12 : 9, INK, {
            bold: true,
          });
        }
      }
      /*
        UN SYMBOLE NE DISPARAÎT PAS SOUS UN NOM — revue « dessins » : dans une
        pièce trop petite pour loger son nom ailleurs, le fond voilé de
        l'étiquette délavait le point lumineux (Bureau, Entrée). Le symbole
        se redessine par-dessus : on lit les deux.
      */
      for (const cl of ctx.ceiling ?? []) {
        if (cl.trace && cl.trace.length >= 2) continue;
        const q = px(cl.at);
        const r = rayonPlafond(cl);
        const dessous = emprises.some((b) => {
          const nx = Math.max(b.x, Math.min(q.x, b.x + b.w));
          const ny = Math.max(b.y, Math.min(q.y, b.y + b.h));
          return Math.hypot(nx - q.x, ny - q.y) < r;
        });
        if (dessous && dansLeCadre(q)) drawSymbol(d, CEILING_SYMBOL[cl.kind], q.x, q.y, r / 9, ENCRE_ELEC, 1.1);
      }
      /*
        LES MOTS ÉCRITS SUR LE PLAN.

        « Colonne montante ici », « attente TV à confirmer avec le client »,
        « gaine à reprendre » : ce qu'on écrivait au crayon dans la marge du
        relevé papier. Elles n'entrent dans aucun métré et ne pèsent sur
        aucun contrôle — leur seul travail est de passer de celui qui relève
        à celui qui pose, et celui qui pose lit CETTE feuille.

        Elles s'impriment EN DERNIER, par-dessus murs, meubles et appareils :
        une remarque à moitié cachée sous un canapé n'est pas une remarque.
        Et la punaise tombe au point visé, le cartouche à côté — sans quoi il
        couvre exactement ce que la note désigne.
      */
      for (const note of ctx.notes ?? []) {
        const q = px(note.at);
        if (!dansLeCadre(q)) continue;
        const mot = fitText(note.text, 6.5, 150);
        const larg = largeurDuTexte(mot, 6.5) + 10;
        /*
          LA PUNAISE NE BOUGE PAS, LE MOT SI — ET IL PEUT ALLER LOIN.

          Le point visé porte le sens : « gaine à reprendre » ne veut rien
          dire trois mètres plus loin. Mais un FILET relie la punaise à son
          étiquette, et tant qu'il est là le mot peut se poser où il veut :
          on sait toujours ce qu'il désigne.

          Il ne cherchait qu'en MONTANT ET EN DESCENDANT, et s'écrivait quand
          même s'il ne trouvait rien. Sur la mesure, « colonne montante ici »
          barrait un « 3,00 m » et un « SP » à la fois — trois informations
          perdues pour une. Il tourne donc autour de sa punaise, du plus près
          au plus loin, comme le cartouche autour du milieu de sa pièce.
        */
        const voulu = { x: q.x + 5, y: q.y - 5.5, w: larg, h: 11 };
        const tours: [number, number][] = [];
        for (let i = -16; i <= 16; i++) {
          for (let j = -16; j <= 16; j++) tours.push([i * 11, j * 8]);
        }
        tours.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
        // La place la plus proche qui ne couvre aucun trait ; sinon la plus
        // proche libre de mots — la note se lit toujours.
        const essais = tours.map((t) => ({ ...voulu, x: voulu.x + t[0], y: voulu.y + t[1] }));
        const pose =
          essais.find((b) => libre(b) && dansLaFenetre(b) && encre.sous(b) === 0) ??
          essais.find((b) => libre(b) && dansLaFenetre(b)) ??
          voulu;
        d.path([q, { x: q.x + 5, y: q.y - 3.5 }, { x: q.x + 5, y: q.y + 3.5 }, q], 0.8, INK);
        // Le filet qui relie la punaise à son étiquette quand elle s'est
        // écartée : sans lui, on ne sait plus quel mot désigne quel point.
        if (Math.hypot(pose.x - voulu.x, pose.y - voulu.y) > 0.5) {
          d.line(q.x + 5, q.y, pose.x, pose.y + 5.5, 0.5, GREY);
        }
        d.rect(pose.x, pose.y, larg, 11, '#FFFFFFEE', INK, 0.5);
        d.text(mot, pose.x + 5, pose.y + 3.3, 6.5, INK, { align: 'left' });
        // Une note posée réserve sa place à son tour : deux notes voisines
        // se couvriraient l'une l'autre.
        emprises.push(pose);
        reserver(pose);
      }
    }

    /*
      LES COTES POSÉES À LA RÈGLE — relevé du patron, point 7 de la réflexion
      « grand public ». Une cote d'architecte, en bleu pour qu'on la
      distingue de celles que le plan calcule : un trait, deux talons, la
      longueur dans une pastille.
    */
    for (const m of ctx.mesures ?? []) {
      const a = px(m.a);
      const b = px(m.b);
      if (!dansLeCadre(a) && !dansLeCadre(b)) continue;
      const L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const t = { x: (-(b.y - a.y) / L) * 3, y: ((b.x - a.x) / L) * 3 };
      d.line(a.x, a.y, b.x, b.y, 0.7, BLEU_REGLE);
      for (const q of [a, b]) d.line(q.x - t.x, q.y - t.y, q.x + t.x, q.y + t.y, 0.7, BLEU_REGLE);
      const mot = `${(Math.hypot(m.b.x - m.a.x, m.b.z - m.a.z)).toFixed(2).replace('.', ',')} m`;
      const larg = largeurDuTexte(mot, 7, true) + 8;
      const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      d.rect(c.x - larg / 2, c.y - 5.5, larg, 11, '#FFFFFF', BLEU_REGLE, 0.5);
      d.text(mot, c.x, c.y - 2.4, 7, BLEU_REGLE, { bold: true });
    }

    /*
      LE NUMÉRO DE CHAQUE MUR, DANS SON ÉPAISSEUR.

      C'est le repère qui renvoie aux feuilles d'élévation — sans lui, une
      feuille « Séjour, nord » ne désigne rien de sûr sur un plan qui compte
      quatre pans au nord. Il s'écrit petit et maigre, à même le mur : voir
      `placeDuNumero`.

      Il se dessine APRÈS le mobilier et les cotes, AVANT la surcouche de
      schéma : c'est une annotation du plan, pas du schéma.
    */
    for (const q of numerosPoses.values()) {
      d.text(String(q.n), q.x, q.y - 0.36 * q.taille, q.taille, q.couleur);
    }
    // Les repères des menuiseries : une étiquette cernée, comme les « MEX ».
    for (const r of reperesPoses) {
      const b = r.boite;
      d.poly(rectArrondi(b.x, b.y, b.w, b.h, 2), '#FFFFFF', BLEU_REPERE, 0.6);
      d.text(r.texte, b.x + b.w / 2, b.y + b.h / 2 - 0.36 * TAILLE_REPERE, TAILLE_REPERE, BLEU_REPERE, { bold: true });
    }

    // La surcouche vient EN DERNIER, dans la même fenêtre de découpe : un
    // schéma se lit par-dessus le plan, jamais dessous.
    if (extra?.overlay) extra.overlay(d, px, scale, boxPleine);

    if (coupe) {
      const surLaPage = (x: number, z: number): Pt => ({ x: bcx + (x - cxw) * scale, y: bcy + (czw - z) * scale });
      const lettre = (c: Pt, mot: string, rayon: number) => {
        d.circle(c.x, c.y, rayon, BLEU_REPERE);
        d.text(mot, c.x, c.y - rayon * 0.42, rayon * 1.2, '#FFFFFF', { bold: true });
      };
      const F = FENETRE_PLAN;
      if (zone) {
        /*
          LE VOISIN EN RETRAIT : on voit où le plan continue, et sa lettre dit
          sur quelle feuille. Sans voile, on ne savait plus où finit la zone. Du
          côté de la rue, rien à voiler : les cotes de façade y sont.
        */
        const tout = coupe.zones;
        const bord = (ici: number, bout: number, sens: number) => ici + sens * (Math.abs(ici - bout) < 0.3 ? 1000 : 0.12);
        const p = surLaPage(bord(zone.x0, Math.min(...tout.map((z) => z.x0)), -1), bord(zone.z1, Math.max(...tout.map((z) => z.z1)), 1));
        const q = surLaPage(bord(zone.x1, Math.max(...tout.map((z) => z.x1)), 1), bord(zone.z0, Math.min(...tout.map((z) => z.z0)), -1));
        const cadre = (a: Pt, b: Pt): Pt[] => [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }];
        const dansF = (c: Pt): Pt => ({ x: Math.min(F.x + F.w, Math.max(F.x, c.x)), y: Math.min(F.y + F.h, Math.max(F.y, c.y)) });
        const feuille = cadre({ x: F.x, y: F.y }, { x: F.x + F.w, y: F.y + F.h });
        d.save();
        d.clipContours([feuille, cadre(dansF(p), dansF(q))]);
        d.poly(feuille, '#FFFFFF', null, 0, false, 0.7);
        d.restore();
        // Sous une zone du haut, le plan continue jusque derrière la légende.
        if (colonnesLegende.length > 0) {
          if (p.y > F.y) d.rect(F.x, F.y, F.w, legendeY + legendeH + 4 - F.y, '#FFFFFF', null);
          drawLegendBox(d, FRAME.x + 16, legendeY, legendeW, colonnesLegende);
        }
      }
      const basLibre = zone && colonnesLegende.length > 0 ? legendeY + legendeH + 8 : F.y;
      for (const z of coupe.zones) {
        const [p, q] = [surLaPage(z.x0, z.z1), surLaPage(z.x1, z.z0)];
        if (z === zone) continue;
        const [x0, x1] = [Math.max(p.x, F.x), Math.min(q.x, F.x + F.w)];
        const [y0, y1] = [Math.max(p.y, basLibre), Math.min(q.y, F.y + F.h - 14)];
        if (x1 - x0 < 1 || y1 - y0 < 1) continue;
        if (zone) {
          if (x1 - x0 > 16 && y1 - y0 > 16) lettre({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, z.lettre, 8);
          continue;
        }
        d.poly([p, { x: q.x, y: p.y }, q, { x: p.x, y: q.y }], null, BLEU_REPERE, 1.8);
        // La lettre au plus près du coin haut gauche, là où rien n'est écrit.
        const R0 = 9;
        let place = { x: p.x + R0 + 3, y: q.y - R0 - 3 };
        let cout = Infinity;
        for (let x = p.x + R0 + 3; x <= q.x - R0 - 3; x += 6) {
          for (let y = q.y - R0 - 3; y >= p.y + R0 + 3; y -= 6) {
            const b = { x: x - R0, y: y - R0, w: 2 * R0, h: 2 * R0 };
            const v = (libre(b) ? 0 : 100000) + encre.sous(b) * 100 + (x - p.x) + (q.y - y);
            if (v < cout) [cout, place] = [v, { x, y }];
          }
        }
        reserver({ x: place.x - R0, y: place.y - R0, w: 2 * R0, h: 2 * R0 });
        lettre(place, z.lettre, R0);
      }
    }

    d.restore();
  }

  /**
   * Et il y a TOUJOURS un titre.
   *
   * La première feuille n'en portait pas : le dossier s'ouvrait sur un
   * dessin sans nom, et il fallait descendre au cartouche pour savoir ce
   * qu'on regardait. Toutes les autres en ont un ; celle-là aussi
   * désormais, et le sous-titre dit ce qu'elle contient vraiment.
   */
  const titre = avecNiveau(extra?.title ?? 'Plan d\u2019ensemble cot\u00e9', ctx);
  /*
    LA SURFACE TOTALE, EN CLAIR SOUS LE TITRE \u2014 tout plan r\u00e9el l'\u00e9crit.

    C'est le premier chiffre qu'on cherche sur un plan de logement, et il
    fallait aller l'additionner soi-m\u00eame sur le m\u00e9tr\u00e9. \u00ab \u2248 \u00bb d\u00e8s qu'une
    pi\u00e8ce n'est pas relev\u00e9e en boucle ferm\u00e9e, comme partout ailleurs.
  */
  const surfaces = parts.filter((p) => p.surface);
  // La somme des surfaces que le plan écrit, pièce par pièce (revue « Nadia »).
  const totalM2 = sommeEcrite(surfaces.map((p) => p.surface?.area ?? 0));
  const exact = surfaces.every((p) => p.surface?.exact);
  // Les mots d'une mention restent ensemble (`LIE`) : « Surface » en fin de
  // ligne et « relevée : 45,82 m² » sur la suivante ne se lisent pas.
  const LIE = '\u0001';
  const lier = (t: string) => t.replace(/ /g, LIE);
  const mentionSurface =
    totalM2 > 0 && !zone
      ? ` \u00b7 ${lier(`Surface ${estDessine(walls) ? 'au nu' : 'relev\u00e9e'} : ${exact ? '' : '\u2248 '}${frM2(totalM2)} m\u00b2`)}`
      : '';
  const sous =
    (extra?.sub ??
      (ctx.ceiling && ctx.ceiling.length > 0
        ? 'Murs, ouvertures et surfaces, avec l\u2019appareillage et le plafond \u2014 ' +
          'cotes en m\u00e8tres, cotes d\u2019appareil en centim\u00e8tres.'
        : estDessine(walls)
          ? 'Murs, ouvertures et surfaces aux cotes int\u00e9rieures \u2014 cotes en m\u00e8tres.'
          : 'Murs, ouvertures et surfaces relev\u00e9s au scan \u2014 cotes en m\u00e8tres.')) +
    (extra?.sub && !(ensemble && planCote) ? '' : mentionSurface) +
    // Le numéro d'un mur se dit : il renvoie à sa feuille d'élévation.
    (!extra?.sub && wallNumbers(ctx).size > 0 ? ` \u00b7 ${lier('N\u00b0 de mur : sa feuille d\u2019\u00e9l\u00e9vation.')}` : '');
  d.text(titre, TITRE_X, TITRE_Y, TITRE_H1, INK, {
    bold: true,
    align: 'left',
  });
  /*
    LE SOUS-TITRE S'ARRÊTE AVANT LA ROSE DES VENTS.

    Relevé à l'œil sur le dossier imprimé : « … cotes d'appareil en
    centimètres. · Surface relevée : 21,5 m² » passait DERRIÈRE la rose, et
    l'on perdait les deux — le chiffre qu'on cherche en premier sur un plan
    de logement, et la seule chose qui dit de quel mur on parle.

    La surface passe donc à la ligne quand la place manque. Elle ne se perd
    pas, et la rose garde son coin : c'est là qu'un plan d'architecte la
    met, et c'est là qu'on va la chercher.
  */
  const largeurTexte = (t: string, taille: number) =>
    largeurDuTexte(t, taille);
  /* La place disponible s'arrête avant la rose, quand il y en a une. */
  // … et avant « Nord non relevé » sinon, qu'il ne faut pas recouvrir non plus.
  const dispoTete =
    (ctx.north !== null && ctx.north !== undefined
      ? FRAME.x + FRAME.w - 72
      : FRAME.x + FRAME.w - 24 - largeurDuTexte('Nord non relevé', 7) - 12) -
    TITRE_X -
    (zone ? 62 : 0);
  /** Coupe au mot, à la largeur donnée : deux lignes au plus. */
  const enLignes = (t: string, large: number, max = 2) => {
    const mots = t.split(' ');
    const out: string[] = [];
    let ligne = '';
    for (const mot of mots) {
      const essai = ligne ? `${ligne} ${mot}` : mot;
      if (largeurTexte(essai.split(LIE).join(' '), 8) <= large || !ligne) {
        ligne = essai;
        continue;
      }
      out.push(ligne);
      ligne = mot;
      if (out.length === max) break;
    }
    if (out.length < max && ligne) out.push(ligne);
    // Un « · » ne commence ni ne finit une ligne : il sépare deux mentions.
    return out.map((l) => l.split(LIE).join(' ').replace(/^\u00b7 /, '').replace(/ \u00b7$/, ''));
  };
  [...enLignes(sous, dispoTete), ...(provisoire ? [provisoire] : [])].forEach((ligne, i) => {
    d.text(ligne, TITRE_X, TITRE_Y - 14 - i * 10, 8, GREY, { align: 'left' });
  });

  /*
    LE PLAN DE REPÉRAGE — le logement en petit, sa zone pleine : la feuille se
    lit seule, sans chercher l'ensemble.
  */
  if (zone && coupe) {
    const g = coupe.zones;
    const [gx0, gx1] = [Math.min(...g.map((z) => z.x0)), Math.max(...g.map((z) => z.x1))];
    const [gz0, gz1] = [Math.min(...g.map((z) => z.z0)), Math.max(...g.map((z) => z.z1))];
    const k = Math.min(50 / (gx1 - gx0), 38 / (gz1 - gz0));
    const droite = TITRE_X + dispoTete + 58;
    const versLaPage = (p0: { x: number; z: number }): Pt => {
      const p = R(p0);
      return { x: droite - (gx1 - p.x) * k, y: TETE + 26 - (p.z - gz0) * k };
    };
    for (const part of parts) {
      if (part.surface) d.poly(part.surface.pts.map(versLaPage), zone.pieces.includes(part.roomId) ? BLEU_REPERE : '#E6EAF0', '#FFFFFF', 0.4);
    }
  }

  /**
   * LA ROSE DES VENTS — pour dire DE QUEL MUR on parle.
   *
   * « Le mur de gauche » ne veut rien dire une fois la feuille retournée,
   * et un identifiant de mur encore moins. Le nord, lui, se vérifie sur
   * place avec n'importe quel téléphone : c'est la seule désignation qui
   * traverse le chantier. Elle est relevée au magnétomètre pendant le
   * scan, et tourne avec la trame du plan comme le dessin lui-même.
   */
  if (ctx.north !== null && ctx.north !== undefined) {
    const cx = FRAME.x + FRAME.w - 44;
    const cy = TETE - 12;
    const nord = ctx.north;
    const dir = (deg: number) => northPageDir(deg, nord, planFrameAngle(walls));
    d.circle(cx, cy, 17, '#FFFFFF');
    d.poly(
      [
        { x: cx + dir(0).x * 15, y: cy + dir(0).y * 15 },
        { x: cx + dir(120).x * 5, y: cy + dir(120).y * 5 },
        { x: cx + dir(240).x * 5, y: cy + dir(240).y * 5 },
      ],
      // À l'encre du dessin : le rouge est celui de l'appareillage.
      INK,
      null,
    );
    /*
      LE NORD, ET LUI SEUL — relevé des revues du dossier : E, S et O
      flottaient autour de la flèche sans rien apprendre de plus. Une
      flèche et son N, c'est la convention d'un plan.
    */
    const pn = dir(0);
    d.text('N', cx + pn.x * 22, cy + pn.y * 22 - 2.5, 7.5, INK, { bold: true });
  } else {
    // Sans boussole au relevé, on le dit : une feuille sans nord se lit
    // comme un oubli (revue « dessins »).
    d.text('Nord non relevé', FRAME.x + FRAME.w - 24, TITRE_Y - 14, 7, GREY, { align: 'right' });
  }

  drawSheetChrome(d, {
    project: name,
    filename,
    client: ctx.client,
    particulier: ctx.particulier,
    entreprise: ctx.entreprise,
    address: ctx.address,
    sheetTitle: titre,
    sheet,
    scaleLabel,
    scaleRatio: echelleRatio,
    metersToPoints: echellePtParM,
    releveLe: ctx.releveLe,
  });
  return d.stream();
}

/**
 * Feuille de métré : une ligne par pièce.
 *
 * C'est ce qui transforme le plan en document de travail — surface au sol
 * pour un revêtement, surface murale nette pour de la peinture, cotes
 * hors-tout pour se repérer. Le total en pied de tableau est celui qu'on
 * recopie dans un devis.
 */
/**
 * LES LIGNES D'UNE FEUILLE DE MÉTRÉ — correctif de l'audit : le métré
 * tenait sur une seule page, et dans un grand logement les lignes de trop
 * et le total disparaissaient sans prévenir. Vingt-quatre pièces par feuille :
 * la dernière garde la place du total, de la surface habitable et de la
 * mention Carrez au-dessus du cartouche.
 */
const LIGNES_DU_METRE = 24;

/** Combien de feuilles le métré de ce logement demande. */
function feuillesDuMetre(walls: WallSeg[], rooms: RoomShape[] | undefined): number {
  return Math.max(1, Math.ceil(roomParts(walls, rooms).length / LIGNES_DU_METRE));
}

/** Le corps et l'encre des repères de menuiseries sur le plan. */
const TAILLE_REPERE = 5.4;
const BLEU_REPERE = '#286BC1';

/** Lignes du carnet des menuiseries par feuille. */
const LIGNES_DES_MENUISERIES = 28;

function feuillesDesMenuiseries(ctx: Pick<SheetContext, 'walls' | 'openings' | 'rooms' | 'roomNames'>): number {
  const n = carnetDesMenuiseries(ctx.walls, ctx.openings, ctx.rooms, ctx.roomNames).length;
  return n === 0 ? 0 : Math.ceil(n / LIGNES_DES_MENUISERIES);
}

/**
 * LE MÉTRÉ ET LES MENUISERIES SUR UNE FEUILLE, quand les deux y tiennent : un
 * petit logement donnait deux feuilles aux trois quarts vides, et on lit la
 * baie avec la pièce qui la porte. Vingt points par ligne, le reste est fixe :
 * en-têtes, total, habitable, mentions.
 */
function metreEtMenuiseriesEnsemble(ctx: Pick<SheetContext, 'walls' | 'openings' | 'rooms' | 'roomNames'>): boolean {
  const baies = carnetDesMenuiseries(ctx.walls, ctx.openings, ctx.rooms, ctx.roomNames).length;
  const pieces = roomParts(ctx.walls, ctx.rooms).length;
  const place = TETE - 22 - (FRAME.y + TITLE_H + 16);
  return baies > 0 && pieces > 0 && 210 + 20 * (pieces + baies) <= place;
}

/**
 * LE CARNET DES MENUISERIES — voir `geometry/menuiseries`. Le tableau que
 * l'architecte joint à son dossier (« MEX ») : repère, pièce, type,
 * largeur × hauteur, allège. Ce qu'on envoie au menuisier pour un devis.
 */
function menuiseriesPage(
  ctx: SheetContext,
  sheet: string,
  tranche: { page: number; pages: number },
): string {
  const d = new Draw();
  const titre = avecNiveau(tranche.page > 1 ? 'Portes et fenêtres, suite' : 'Portes et fenêtres', ctx);
  d.text(titre, TITRE_X, TITRE_Y, TITRE_H1, INK, { bold: true, align: 'left' });
  tableauDesMenuiseries(d, ctx, tranche, TETE - 22);
  drawSheetChrome(d, {
    project: ctx.name,
    filename: ctx.filename,
    client: ctx.client,
    particulier: ctx.particulier,
    entreprise: ctx.entreprise,
    address: ctx.address,
    sheetTitle: avecNiveau('Portes et fenêtres', ctx),
    sheet,
    scaleLabel: null,
    releveLe: ctx.releveLe,
  });
  return d.stream();
}

/** Le tableau des menuiseries, à partir de `y` : sur sa feuille, ou sous le métré. */
function tableauDesMenuiseries(d: Draw, ctx: SheetContext, tranche: { page: number; pages: number }, y: number) {
  const lignes = carnetDesMenuiseries(ctx.walls, ctx.openings, ctx.rooms, ctx.roomNames);
  const x0 = FRAME.x + 24;
  const w = FRAME.w - 48;
  // Une fenêtre dit aussi ses volets : le type prend la place qui reste devant les cotes, et se serre au besoin.
  const avecVolets = lignes.some((l) => l.volet);
  const cols = [0, 0.1, avecVolets ? 0.38 : 0.42, 0.66, 0.84].map((f) => x0 + f * w);
  const placeDuType = avecVolets ? cols[4] - 8 - largeurDuTexte('0,00 × 0,00', 9.5, false) - 10 - cols[2] : cols[3] - cols[2] - 6;
  const corpsDuType = (t: string) => (avecVolets ? Math.max(7.5, Math.min(9.5, (9.5 * (placeDuType - 2)) / largeurDuTexte(t, 9.5, false))) : 9.5);
  const heads = ['Repère', 'Pièce', 'Type', 'L × H (m)', 'Allège (m)'];
  /*
    LES COTES À DROITE — relecture « tableaux chiffrés » : les nombres
    s'alignent sur leurs unités, l'en-tête avec eux.
  */
  const aDroite = (i: number) => i >= 3;
  const xDe = (i: number) => (aDroite(i) ? (cols[i + 1] ?? x0 + w) - 8 : cols[i]);
  for (let i = 0; i < heads.length; i++) {
    d.text(heads[i], xDe(i), y, 8.5, GREY, { align: aDroite(i) ? 'right' : 'left' });
  }
  y -= 6;
  d.line(x0, y, x0 + w, y, 0.8, INK);
  const debut = (tranche.page - 1) * LIGNES_DES_MENUISERIES;
  for (const l of lignes.slice(debut, debut + LIGNES_DES_MENUISERIES)) {
    y -= 20;
    const cells = [
      l.repere,
      l.pieces,
      fitText(l.type, corpsDuType(l.type), placeDuType),
      `${frLen(l.largeur)} × ${frLen(l.hauteur)}`,
      l.allege === null ? '—' : frLen(l.allege),
    ];
    for (let i = 0; i < cells.length; i++) {
      if (i === 1) {
        ecrireNomDePiece(d, cells[i], xDe(i), y, cols[2] - cols[1] - 6, { corps: 9.5, gras: false, encre: '#2A3340' });
        continue;
      }
      d.text(cells[i], xDe(i), y, i === 0 ? 10 : i === 2 ? corpsDuType(l.type) : 9.5, i === 0 ? INK : '#2A3340', {
        align: aDroite(i) ? 'right' : 'left',
        bold: i === 0,
      });
    }
    d.line(x0, y - 7, x0 + w, y - 7, 0.4, GREY_LIGHT);
  }
  if (tranche.page >= tranche.pages) {
    y -= 22;
    const n = (t: string) => lignes.filter((l) => l.repere.startsWith(t)).length;
    d.text(
`${[
        [n('P'), 'porte', 'portes'] as const,
        [n('F'), 'fenêtre', 'fenêtres'] as const,
        [n('B'), 'passage libre', 'passages libres'] as const,
      ]
        // Ce qu'il n'y a pas ne se compte pas : « 0 passage libre ».
        .filter(([k]) => k > 0)
        .map(([k, un, des]) => auPluriel(k, un, des))
        .join(' · ')}. Cotes de tableau à confirmer sur place avant commande.`,
      x0,
      y,
      8,
      GREY,
      { align: 'left' },
    );
  } else {
    y -= 22;
    d.text('Suite sur la feuille suivante.', x0, y, 8.5, GREY, { align: 'left' });
  }
}

function metrePage(
  ctx: SheetContext,
  sheet: string,
  /** La feuille du métré (à partir de 1), et combien il en a. */
  tranche: { page: number; pages: number } = { page: 1, pages: 1 },
  /** Les menuiseries suivent sur la même feuille (voir `metreEtMenuiseriesEnsemble`). */
  avecMenuiseries = false,
): string {
  const d = new Draw();
  const parts = roomParts(ctx.walls, ctx.rooms);
  const premiere = (tranche.page - 1) * LIGNES_DU_METRE;
  const derniere = tranche.page >= tranche.pages;
  const x0 = FRAME.x + 24;
  const w = FRAME.w - 48;
  /**
   * UNE COLONNE POUR L'ÉCLAIRAGE.
   *
   * Le bilan par pièce — combien de points lumineux, quelle puissance —
   * était calculé depuis des semaines et n'allait nulle part. C'est
   * pourtant ce qu'on additionne pour dimensionner un départ d'éclairage :
   * la norme borne le NOMBRE de points par circuit, le chiffrage borne la
   * puissance. La colonne reste vide tant qu'aucun plafond n'est équipé.
   */
  const eclairage = lightingLoad(ctx.ceiling ?? []);
  const avecEclairage = (ctx.ceiling?.length ?? 0) > 0;
  // Colonnes : nom, cotes, sol, périmètre, hauteur, murs nets, éclairage.
  const cols = avecEclairage
    ? [0, 0.22, 0.37, 0.49, 0.59, 0.71, 0.85].map((f) => x0 + f * w)
    : [0, 0.28, 0.46, 0.6, 0.73, 0.85].map((f) => x0 + f * w);
  /*
    LA COLONNE DIT CE QU'ELLE COMPTE — relecture « structure » : « Éclairage »
    annonçait 6 points quand la liste en comptait 7 ; elle ne compte que les
    points AU PLAFOND (`lightingLoad`), et le dit.
  */
  const heads = [
    'Pièce',
    'Cotes (m)',
    'Sol (m²)',
    'Périm. (m)',
    'H. (m)',
    'Murs (m²)',
    ...(avecEclairage ? ['Points au plafond'] : []),
  ];
  /* Les nombres à droite, sur leur colonne : les virgules se suivent. */
  const xDe = (i: number) => (i === 0 ? cols[0] : (cols[i + 1] ?? x0 + w) - 8);
  const alignDe = (i: number): 'left' | 'right' => (i === 0 ? 'left' : 'right');
  let y = TETE - 22;

  const titre = avecNiveau(tranche.page > 1 ? 'Métré par pièce, suite' : 'Métré par pièce', ctx);
  d.text(titre, TITRE_X, TITRE_Y, TITRE_H1, INK, { bold: true, align: 'left' });
  for (let i = 0; i < heads.length; i++) {
    d.text(heads[i], xDe(i), y, i === 6 ? 8 : 8.5, GREY, { align: alignDe(i) });
  }
  y -= 6;
  d.line(x0, y, x0 + w, y, 0.8, INK);

  // Rien de relevé : le tableau le dit, plutôt que d'aligner des zéros.
  if (parts.length === 0) {
    y -= 24;
    d.text('Aucune pièce relevée pour l’instant.', x0, y, 10, GREY, {
      align: 'left',
    });
  }
  let totalArea2 = 0;
  let totalWalls = 0;
  let totalPoints = 0;
  // Le total compte TOUTES les pièces ; la feuille n'en dessine que sa tranche.
  parts.forEach((part, rang) => {
    const dessinee = rang >= premiere && rang < premiere + LIGNES_DU_METRE;
    if (dessinee) y -= 20;
    // Jamais l'identifiant interne sur un document client : une pièce
    // sans nom prend son rang, comme partout ailleurs dans l'app.
    const name =
      ctx.roomNames[part.roomId] || `Pièce ${parts.indexOf(part) + 1}`;
    const ext = part.surface
      ? etendueDeLaPiece(part.surface)
      : { width: 0, depth: 0 };
    /*
      UNE SEULE SURFACE DE MURS — relevé du patron, point 5 de la réflexion
      « grand public » : le PDF sommait les AXES des murs quand l'écran et
      le tableur prenaient le tour intérieur. Même calcul partout
      (`mursNetsDe`), et le périmètre du contour, comme au tableur.
    */
    const h = hauteurDeLaPiece(part);
    // Au nu des murs quand la pièce l'a — revues « Fatou » et « Claire » : la
    // feuille annonçait le « tour intérieur » et mesurait l'axe (30,2 m pour 28,4).
    const tourInterieur = part.surface ? part.surface.nu ?? part.surface.pts : null;
    const perim = tourInterieur
      ? perimetreDe(tourInterieur)
      : part.walls.reduce((s, x) => s + segLength(x), 0);
    const nets = tourInterieur
      ? mursNetsDe(tourInterieur, h, baiesDeLaPiece(part, ctx.openings), part.walls)
      : wallAreaM2(part.walls, ctx.openings);
    // Le total additionne ce que la ligne ÉCRIT (revue « Nadia »).
    totalArea2 = sommeEcrite([totalArea2, part.surface?.area ?? 0]);
    totalWalls = sommeEcrite([totalWalls, nets]);
    totalPoints += eclairage.get(part.roomId)?.points ?? 0;
    if (!dessinee) return;
    const lum = eclairage.get(part.roomId);
    const cells = [
      name,
      /*
        LA LONGUEUR × LA LARGEUR D'UNE PIÈCE QUI EN A — revue « Thomas » :
        un studio en L s'annonçait « 6,00 × 5,00 » pour 25 m², l'enveloppe
        du L. Une pièce qui ne remplit pas son rectangle n'a pas deux cotes.
      */
      part.surface && remplitSonRectangle(ext, part.surface.area)
        ? `${frLen(ext.width)} × ${frLen(ext.depth)}`
        : 'forme libre',
      part.surface ? `${part.surface.exact ? '' : '≈ '}${frM2(part.surface.area)}` : '—',
      fr2(perim),
      frLen(h),
      frM2(nets),
      ...(avecEclairage
        ? [
            lum && lum.points > 0
              ? // « 1 pts », relevé à l'œil sur la page du métré : un point
                // lumineux, un « s ». C'est une faute sur un document remis
                // au client, à côté de son nom et de son adresse de
                // chantier — et il la lit avant de lire les chiffres.
                // « pts » se lit d'ailleurs « points PostScript » par tout
                // le monde sauf un dessinateur : le mot entier tient dans
                // la colonne, et ne se lit que d'une façon.
                //
                // PLUS DE WATTS — relevé des revues du dossier : « 60 W »
                // par point ne veut rien dire avec des LED, et le total
                // débordait de son filet. Le nombre de points suffit.
                `${lum.points} point${lum.points > 1 ? 's' : ''}`
              : '—',
          ]
        : []),
    ];
    ecrireNomDePiece(d, name, cols[0], y, cols[1] - cols[0] - 6);
    for (let i = 1; i < cells.length; i++) {
      d.text(cells[i], xDe(i), y, 9.5, '#2A3340', { align: alignDe(i) });
    }
    d.line(x0, y - 7, x0 + w, y - 7, 0.4, GREY_LIGHT);
  });

  if (!derniere) {
    // Le total attend la dernière feuille : on le dit, plutôt que de le taire.
    y -= 22;
    d.text('Suite et total sur la feuille suivante.', x0, y, 8.5, GREY, { align: 'left' });
    drawSheetChrome(d, {
      project: ctx.name,
      filename: ctx.filename,
      client: ctx.client,
      particulier: ctx.particulier,
    entreprise: ctx.entreprise,
      address: ctx.address,
      sheetTitle: avecNiveau('Métré par pièce', ctx),
      sheet,
      scaleLabel: null,
      releveLe: ctx.releveLe,
    });
    return d.stream();
  }

  y -= 26;
  d.line(x0, y + 12, x0 + w, y + 12, 0.8, INK);
  d.text('Total', cols[0], y, 10, INK, { align: 'left', bold: true });
  d.text(frM2(totalArea2), xDe(2), y, 10, INK, { align: 'right', bold: true });
  d.text(frM2(totalWalls), xDe(5), y, 10, INK, { align: 'right', bold: true });
  if (avecEclairage && totalPoints > 0) {
    d.text(
      `${totalPoints} point${totalPoints > 1 ? 's' : ''}`,
      xDe(6),
      y,
      10,
      INK,
      { align: 'right', bold: true },
    );
  }

  /*
    LA SURFACE HABITABLE DU LOGEMENT — relevé du patron, point 2 de la
    réflexion « grand public » : le chiffre d'une annonce, sous le total.
  */
  const hab = surfacesHabitables(
    (ctx.rooms ?? []).map((r) => ({
      id: r.id,
      name: ctx.roomNames[r.id],
      releve: (r as { releve?: { plafond?: PlafondDeLaPiece | null } | null }).releve,
    })),
    parts,
    ctx.objects,
  );
  if (hab.pieces.length > 0) {
    y -= 22;
    d.text(`Surface habitable estimée : ${frM2(hab.total)} m²`, x0, y, 10, INK, { align: 'left', bold: true });
    const exclues = hab.pieces.filter((p) => p.raison).length;
    y -= 13;
    d.text(
      hab.aVerifier > 0
        ? `À vérifier : ${hab.aVerifier} pièce${hab.aVerifier > 1 ? 's ont' : ' a'} une part sous 1,80 m mal vue au relevé. Estimation tirée du relevé, pas un mesurage certifié.`
        : exclues > 0
          ? 'Hors garage, cave, balcon et annexes, et hors hauteur sous 1,80 m. Estimation tirée du relevé, pas un mesurage certifié.'
          : 'Estimation tirée du relevé, pas un mesurage certifié.',
      x0,
      y,
      8,
      GREY,
      { align: 'left' },
    );
  }

  /*
    LA MENTION CARREZ, CADRÉE — correctif de l'audit : le mot n'apparaissait
    nulle part, quand c'est le chiffre qu'un vendeur cherche d'abord, et
    celui qui lui coûte cher s'il se trompe de plus de 5 %. Ce métré n'en
    tient pas lieu : on le dit dans un cadre, pour qu'on ne le manque pas.
  */
  if (parts.length > 0) {
    // Une ligne : le renvoi suffit — le pavé de quatre lignes expliquait
    // la loi au lieu de dire ce que vaut ce métré (revues du dossier).
    const lignes = wrapText(
      'Surfaces indicatives : ce métré ne tient pas lieu de mesurage Loi Carrez.',
      8,
      w - 2 * CADRE_MARGE,
    );
    const haut = lignes.length * 11 + 2 * CADRE_MARGE - 3;
    y -= 14;
    d.rect(x0, y - haut, w, haut, '#FFF8EC', AMBER, 0.8);
    lignes.forEach((l, i) => {
      d.text(l, x0 + CADRE_MARGE, y - CADRE_MARGE - 7 - i * 11, 8, INK, { align: 'left' });
    });
    y -= haut;
  }

  y -= 16;
  d.text(
    'Surface murale nette : tour intérieur × hauteur, portes et fenêtres déduites.',
    x0,
    y,
    8,
    GREY,
    { align: 'left' },
  );
  if (avecMenuiseries) {
    y -= 36;
    d.text('Portes et fenêtres', TITRE_X, y, TITRE_H1, INK, { bold: true, align: 'left' });
    tableauDesMenuiseries(d, ctx, { page: 1, pages: 1 }, y - 22);
  }

  drawSheetChrome(d, {
    project: ctx.name,
    filename: ctx.filename,
    client: ctx.client,
    particulier: ctx.particulier,
    entreprise: ctx.entreprise,
    address: ctx.address,
    sheetTitle: avecNiveau(avecMenuiseries ? 'Métré, portes et fenêtres' : 'Métré par pièce', ctx),
    sheet,
    scaleLabel: null,
    releveLe: ctx.releveLe,
  });
  return d.stream();
}

/**
 * L'INSTALLATION EXISTANTE — ce qu'on a trouvé, et ce qu'il faut reprendre.
 *
 * C'est la feuille que le client garde et relit : le tableau tel qu'il est
 * aujourd'hui, puis les constats, du plus grave au moins pressant. Chaque
 * remède est écrit pour devenir une ligne de devis — c'est la même phrase
 * qu'on lui dira au téléphone.
 *
 * Elle ne s'imprime QUE si un tableau a été relevé : un chantier neuf n'a
 * rien à dire de l'existant, et une page vide dans un dossier remis au
 * client donne l'impression d'un travail bâclé.
 */
function existantPage(
  ctx: SheetContext,
  sheet: string,
  tableau: TableauExistant,
): string {
  const d = new Draw();
  const x0 = FRAME.x + 24;
  const w = FRAME.w - 48;
  let y = TETE - 22;

  const constats = diagnosticExistant(
    tableau.departs,
    tableau.rangees && tableau.parRangee
      ? { rangees: tableau.rangees, parRangee: tableau.parRangee }
      : undefined,
  );

  // Déduit du plan, il ne se fait pas passer pour un relevé (revue « Marc »).
  const titre = tableau.projete ? TITRE_TABLEAU_PROJETE : 'Installation existante';
  d.text(titre, TITRE_X, TITRE_Y, TITRE_H1, INK, {
    bold: true,
    align: 'left',
  });

  /* ------------------------------------------------ le tableau tel quel */
  /*
    CHAQUE ORGANE SOUS SON NOM, CHAQUE DÉPART SOUS SON DIFFÉRENTIEL —
    relecture « tableaux chiffrés » : l'interrupteur général s'imprimait
    « Disjoncteur », la colonne « Sous » ne disait que « — », et des lignes
    disparaissaient sans un mot en bas de feuille. Les départs se rangent
    maintenant en retrait sous le différentiel qui les protège ; ceux
    qu'aucun ne reprend viennent ensuite, sous « Sans différentiel ».
  */
  const cols = [0, 0.38, 0.5].map((f) => x0 + f * w);
  d.text('Organe', cols[0], y, 8.5, GREY, { bold: true, align: 'left' });
  d.text('Calibre', cols[1] + 40, y, 8.5, GREY, { bold: true, align: 'right' });
  d.text('Protège', cols[2], y, 8.5, GREY, { bold: true, align: 'left' });
  y -= 6;
  d.line(x0, y, x0 + w, y, 0.8, INK);

  /* Les différentiels sont numérotés ID1, ID2… comme sur l'unifilaire. */
  const diffs = tableau.departs.filter((x) => x.organe === 'differentiel');
  const rang = new Map(diffs.map((x, i) => [x.id, x.repere ?? `ID${i + 1}`]));
  const NOM_ORGANE: Record<string, string> = {
    disjoncteur: 'Disjoncteur',
    fusible: 'Porte-fusible',
    agcp: 'Disjoncteur d’abonné (AGCP)',
    interrupteur: 'Interrupteur général',
    repartiteur: 'Répartiteur',
    contacteur: 'Contacteur jour/nuit',
    telerupteur: 'Télérupteur',
    parafoudre: 'Parafoudre',
    autre: 'Autre organe',
  };
  const nomDe = (dep: (typeof tableau.departs)[number]) =>
    dep.organe === 'differentiel'
      ? `${rang.get(dep.id) ?? 'ID'} · ${dep.calibre ? `${dep.calibre} A ` : ''}${dep.sensibilite ?? 30} mA${dep.typeDiff ? ` type ${dep.typeDiff}` : ''}`
      : (NOM_ORGANE[dep.organe] ?? 'Organe');
  type Ligne = { dep: (typeof tableau.departs)[number]; retrait: boolean } | { titre: string };
  const lignes: Ligne[] = [];
  const sousUn = (dep: (typeof tableau.departs)[number]) => !!dep.sousDifferentiel && rang.has(dep.sousDifferentiel);
  // La tête : ce qui n'est ni différentiel ni départ raccordé (interrupteur général, AGCP, répartiteur…).
  const tete = tableau.departs.filter(
    (x) => x.organe !== 'differentiel' && !sousUn(x) && !['disjoncteur', 'fusible', 'contacteur', 'telerupteur'].includes(x.organe),
  );
  for (const dep of tete) lignes.push({ dep, retrait: false });
  for (const dif of diffs) {
    lignes.push({ dep: dif, retrait: false });
    for (const dep of tableau.departs.filter((x) => x.sousDifferentiel === dif.id)) lignes.push({ dep, retrait: true });
  }
  const seuls = tableau.departs.filter((x) => !tete.includes(x) && x.organe !== 'differentiel' && !sousUn(x));
  if (seuls.length > 0) {
    lignes.push({ titre: diffs.length > 0 ? 'Sans différentiel 30 mA en amont' : 'Départs' });
    for (const dep of seuls) lignes.push({ dep, retrait: true });
  }
  // Le pas se resserre avant de laisser une ligne dehors ; ce qui ne tient
  // toujours pas est ANNONCÉ, jamais avalé.
  const BAS_TABLEAU = FRAME.y + 300;
  const pas = Math.max(12.5, Math.min(17, (y - BAS_TABLEAU) / Math.max(1, lignes.length)));
  let ecrites = 0;
  for (const l of lignes) {
    if (y - pas < BAS_TABLEAU) break;
    y -= pas;
    ecrites += 1;
    if ('titre' in l) {
      d.text(l.titre, cols[0], y, 8.5, GREY, { bold: true, align: 'left' });
      continue;
    }
    const { dep, retrait } = l;
    const enTete = dep.organe === 'differentiel';
    const xNom = cols[0] + (retrait ? 14 : 0);
    d.text(fitText(nomDe(dep), 9.5, cols[1] - xNom - 6, enTete), xNom, y, 9.5, INK, { align: 'left', bold: enTete });
    d.text(dep.calibre ? `${dep.calibre} A` : '—', cols[1] + 40, y, 9.5, INK, { align: 'right' });
    const protege = [dep.usage, dep.piece].filter(Boolean).join(' · ');
    /*
      CE QU'IL PROTÈGE SE LIT EN ENTIER — peaufinage EXPORTS : la liste des
      pièces d'un départ d'éclairage finissait en « Bure… ». Elle passe à la
      ligne (deux au plus, la seconde coupée seulement si elle déborde
      encore), et la ligne suivante descend d'autant.
    */
    const largeurProtege = x0 + w - cols[2];
    const morceaux = wrapText(protege || '—', 9.5, largeurProtege);
    d.text(morceaux[0], cols[2], y, 9.5, GREY, { align: 'left' });
    if (morceaux.length > 1) {
      y -= 11;
      d.text(fitText(morceaux.slice(1).join(' '), 9.5, largeurProtege), cols[2], y, 9.5, GREY, { align: 'left' });
    }
    if (enTete) d.line(x0, y - 4, x0 + w, y - 4, 0.3, '#E3E7ED');
  }
  if (ecrites < lignes.length) {
    y -= 14;
    const n = lignes.length - ecrites;
    d.text(`… et ${auPluriel(n, 'ligne')} de plus, non reproduite${n > 1 ? 's' : ''} sur cette feuille : voir le tableau dans l’app.`, x0, y, 8.5, GREY, {
      align: 'left',
    });
  }

  if (tableau.rangees && tableau.parRangee) {
    y -= 20;
    const places = tableau.rangees * tableau.parRangee;
    const libres = modulesLibres(tableau.departs, tableau.rangees, tableau.parRangee);
    d.text(
      `Coffret : ${auPluriel(tableau.rangees, 'rangée')} de ${tableau.parRangee} modules — ` +
        `${auPluriel(libres, 'module libre', 'modules libres')} sur ${places}.`,
      x0,
      y,
      9.5,
      GREY,
      { align: 'left' },
    );
  }

  /* --------------------------------------------- ce qu'il faut reprendre */
  y -= 30;
  d.text('Ce qu’il faut reprendre', x0, y, 12, INK, {
    bold: true,
    align: 'left',
  });
  y -= 8;
  d.line(x0, y, x0 + w, y, 0.8, INK);

  let dits = 0;
  for (const k of constats) {
    if (y < FRAME.y + 80) break;
    dits += 1;
    y -= 20;
    const mot =
      k.gravite === 'danger'
        ? 'DANGER'
        : k.gravite === 'ecart'
          ? 'ÉCART'
          : 'À VÉRIFIER';
    d.text(mot, x0, y, 8, k.gravite === 'danger' ? '#C0392B' : GREY, {
      bold: true,
      align: 'left',
    });
    d.text(k.titre, x0 + 62, y, 10, INK, { bold: true, align: 'left' });
    y -= 13;
    for (const ligne of wrapText(k.detail, 9, w - 62)) {
      d.text(ligne, x0 + 62, y, 9, GREY, { align: 'left' });
      y -= 11;
    }
    /* La fleche ne survit pas au jeu de caracteres du PDF : elle sortait
       en « -> ». Un mot le dit mieux, et c'est celui qu'on emploie devant
       le client. */
    for (const ligne of wrapText(`À faire : ${k.remede.charAt(0).toLowerCase()}${k.remede.slice(1)}`, 9, w - 62)) {
      d.text(ligne, x0 + 62, y, 9, INK, { align: 'left' });
      y -= 11;
    }
    y += 7;
  }
  if (dits < constats.length) {
    y -= 16;
    d.text(`… et ${auPluriel(constats.length - dits, 'constat')} de plus : voir le tableau dans l’app.`, x0, y, 8.5, GREY, { align: 'left' });
  }

  drawSheetChrome(d, {
    project: ctx.name,
    filename: ctx.filename,
    client: ctx.client,
    particulier: ctx.particulier,
    entreprise: ctx.entreprise,
    address: ctx.address,
    sheetTitle: titre,
    sheet,
    scaleLabel: null,
    releveLe: ctx.releveLe,
  });
  return d.stream();
}

/**
 * Schéma unifilaire : l'architecture de l'installation.
 *
 * Ce que lit un contrôleur ou un confrère avant tout le reste — d'où part
 * quoi, sous quelle protection, avec quelle section. On ne réinvente aucun
 * circuit : ce sont exactement ceux de la liste du matériel, mis en forme.
 * Un document qui contredirait la liste ne servirait à rien.
 */
/**
 * Le schéma unifilaire — EN COLONNE, une ligne par départ.
 *
 * Il était dessiné en peigne : les départs s'alignaient horizontalement
 * sous leur différentiel. C'est la forme qu'on voit dans les manuels, et
 * elle ne tient que pour trois ou quatre circuits. Au-delà, la largeur de
 * la feuille est fixe : les départs se resserrent, les libellés se touchent,
 * et les différentiels qui ne rentraient plus étaient purement abandonnés
 * en cours de page — sans que rien ne le dise.
 *
 * Un tableau réel se lit de haut en bas, dans l'ordre des modules. Le
 * schéma suit donc cet ordre : une barre verticale, les différentiels
 * dessus, et chaque départ sur SA ligne, avec son disjoncteur, son nombre
 * de conducteurs, sa section et sa gaine alignés en colonnes. On en met
 * vingt sans se serrer, et ce qui ne tiendrait pas est ANNONCÉ.
 */
/** Repère rond posé sur un tracé : « C1 » dans une pastille blanche. */
function markerAt(d: Draw, at: Pt, texte: string, couleur: string, r = 7.5) {
  d.circle(at.x, at.y, r, '#FFFFFF');
  d.poly(
    [
      { x: at.x - r, y: at.y },
      { x: at.x, y: at.y + r },
      { x: at.x + r, y: at.y },
      { x: at.x, y: at.y - r },
    ],
    null,
    couleur,
    0.8,
  );
  const t = r < 7 ? 6 : 6.5;
  d.text(texte, at.x, at.y - t * 0.38, t, couleur, { bold: true });
}

/**
 * LA FEUILLE DES GAINES — le cheminement, et rien d'autre.
 *
 * Relevé du patron, plan exporté à l'appui : « sur un plan 2D rendu en export
 * pour une simple pièce aux normes, on y voit plein de traits
 * incompréhensibles ; il faut faire un système intelligent où rien ne se
 * croise et tout doit être compréhensible. Gaines sur plan à part "Plan de
 * gaines" avec les diamètres recommandés pour chaque tirage selon nombre de
 * fils aux normes ».
 *
 * Le plan d'ensemble portait TOUT : maçonnerie, appareillage, cotes de pose,
 * liens de commande ET cheminement des gaines. Sur une pièce de douze mètres
 * carrés, cela fait déjà six familles de traits qui se croisent ; personne
 * ne suit un départ à l'œil là-dedans, et le document perd sa raison d'être.
 *
 * Le cheminement part donc sur sa propre feuille, avec le tableau qui va
 * avec : un tirage par ligne, son diamètre de conduit, et le nombre de fils
 * qui l'a décidé. C'est ce qu'on emporte chez le grossiste.
 */
/*
  LE GABARIT DU TABLEAU DE TIRAGE — revue « dessins » : le losange de repère
  (15 pt de haut) débordait sur la ligne voisine, au pas de 13. Il est plus
  petit dans le tableau (`markerAt`, rayon 5,5), et le pas laisse de l'air.
*/
const GABARIT_TIRAGE = { PAS: 15, LIGNES_MAX: 12 };
/**
 * AU-DELÀ DE DEUX COLONNES PLEINES, LE TIRAGE A SA FEUILLE — revue des
 * exports : à trente et un circuits, le tableau (coupé à vingt-trois) et la
 * légende ne laissaient au plan qu'une bande au 1:400. Le plan reprend la
 * page, et le tableau, sur la suivante, dit tous les circuits.
 */
const tirageAPart = (n: number) => n > 2 * GABARIT_TIRAGE.LIGNES_MAX;
/*
  UNE SEULE COLONNE TANT QU'ELLE TIENT — relecture finale : sur deux
  colonnes de 210 points, « 2,5 mm² » se coupait en « 2,5 m… » et chaque nom
  de circuit en « Lave-vaissell… », alors que la feuille gardait un grand
  blanc entre le tableau et le plan (le plan est à 1:75, pas à 1:50 : il ne
  remplit pas la largeur). Douze circuits tiennent sur une colonne pleine
  largeur ; au-delà, deux colonnes.
*/
function dispositionDuTirage(n: number): { nCol: number; parColonne: number } {
  const { LIGNES_MAX } = GABARIT_TIRAGE;
  if (n <= LIGNES_MAX) return { nCol: 1, parColonne: Math.max(1, n) };
  return { nCol: 2, parColonne: Math.min(LIGNES_MAX, Math.ceil(n / 2)) };
}
/** La hauteur que le tableau de tirage prend en haut de la feuille, cotes du plan comprises. */
function hauteurDuTirage(n: number): number {
  if (n === 0) return 0;
  const { PAS } = GABARIT_TIRAGE;
  const { nCol, parColonne } = dispositionDuTirage(n);
  const lignes = Math.min(parColonne, Math.ceil(Math.min(n, parColonne * nCol) / nCol));
  // Titre, en-tête, lignes ; puis la place des chaînes de cotes qui pendent
  // au-dessus du plan, dans la marge du cadre.
  return 30 + lignes * PAS + 24;
}

/** Le tableau de tirage, posé en haut de `box`. */
/** « (Chambre 1, Chambre 2 + 6) » : une liste de pièces trop longue compte celles qui restent, au lieu de couper un nom. */
function sansCouperDePiece(texte: string, corps: number, place: number): string {
  const bouts = texte.split(', ');
  for (let k = bouts.length; k > 0; k--) {
    const t = k === bouts.length ? texte : `${bouts.slice(0, k).join(', ')} + ${bouts.length - k})`;
    if (largeurDuTexte(t, corps) <= place) return t;
  }
  return texte;
}

function dessinerLeTirage(
  d: Draw,
  rows: SchemaRow[],
  box: { x: number; y: number; w: number; h: number },
  { nCol, parColonne }: { nCol: number; parColonne: number },
): void {
  const { PAS } = GABARIT_TIRAGE;
  /*
    LE TABLEAU SE POSE SOUS LE TITRE, pas sous le plan.

    Premier jet : en dessous du dessin. Il se faisait couper par le
    cartouche des qu'il passait deux lignes — vu a l'oeil sur la feuille
    rendue en image. La place libre d'une feuille de plan est EN HAUT :
    le dessin est centre dans sa boite, et le blanc qui reste au-dessus ne
    sert a rien.
  */
  /*
    LE TABLEAU NE SE TRONQUE PLUS EN SILENCE — revue « Karim » : sur un
    T3 de dix circuits, C1 à C6 seulement, le reste coupé sans un mot. Il
    se pose sur deux colonnes quand une ne suffit pas, et ce qui ne tient
    toujours pas renvoie au schéma, en toutes lettres.
  */
  const capacite = parColonne * nCol;
  const affiches = rows.length > capacite ? rows.slice(0, capacite - 1) : rows;
  const reste = rows.length - affiches.length;
  const yTitre = box.y + box.h - 6;
  d.text('Tirage par circuit', box.x, yTitre, 9, INK, { bold: true, align: 'left' });
  const largeur = box.w / nCol;
  for (let c = 0; c < nCol; c++) {
    const x0 = box.x + c * largeur;
    const w = largeur - (nCol > 1 ? 10 : 0);
    let y = yTitre - 14;
    /*
      LE NOM DU CIRCUIT D'ABORD — revues « dessins » et « typographie » :
      « Four — Séjour… », « Lave-vaissell… » coupés, quand Section, Fils
      et Conduit avaient de la place à revendre. Ces trois-là tiennent en
      quelques caractères ; le libellé prend le reste.
    */
    // Les trois colonnes courtes, mesurées sur ce qu'elles écrivent ; le nom prend le reste.
    const larConduit = largeurDuTexte('ICTA Ø25', 8, true) + 6;
    const larFils = largeurDuTexte('Fils', 7) + 10;
    const larSection = largeurDuTexte('2,5 mm²', 8) + 10;
    const cols = [x0, x0 + 24, x0 + w - larConduit - larFils - larSection, x0 + w - larConduit - larFils, x0 + w - larConduit];
    d.text('Rep.', cols[0], y, 7, GREY, { align: 'left' });
    d.text('Circuit', cols[1], y, 7, GREY, { align: 'left' });
    d.text('Section', cols[2], y, 7, GREY, { align: 'left' });
    d.text('Fils', cols[3], y, 7, GREY, { align: 'left' });
    d.text('Conduit', cols[4], y, 7, GREY, { align: 'left' });
    y -= 4;
    d.line(x0, y, x0 + w, y, 0.6, '#D8DEE7');
    y -= 12;
    const tranche = affiches.slice(c * parColonne, (c + 1) * parColonne);
    tranche.forEach((r) => {
      // La teinte du REPÈRE, celle du tracé sur le plan et de l'unifilaire :
      // C4 est orange partout, pas selon son rang dans un tableau.
      const teinte = markColor(r.mark);
      markerAt(d, { x: x0 + 7, y: y + 2.5 }, r.mark, teinte, 5.5);
      d.text(fitText(r.label, 8, cols[2] - cols[1] - 8), cols[1], y, 8, INK, {
        align: 'left',
      });
      // « Courants faibles » débordait sur la colonne des fils (revue
      // « Nadia ») : le sigle du métier tient dans la case.
      d.text(
        fitText(r.section === null ? 'VDI' : `${frSection(r.section)} mm²`, 8, cols[3] - cols[2] - 4),
        cols[2],
        y,
        8,
        GREY,
        { align: 'left' },
      );
      d.text(r.section === null ? '—' : `${r.wires}`, cols[3], y, 8, GREY, { align: 'left' });
      // Le diamètre se CALCULE ici, sur le compte de fils de cette ligne :
      // c'est la règle du tiers, et elle se vérifie du regard.
      d.text(
        `ICTA Ø${conduitPour(r.section, r.wires)}`,
        cols[4],
        y,
        8,
        INK,
        { bold: true, align: 'left' },
      );
      y -= PAS;
    });
    if (c === nCol - 1 && reste > 0) {
      d.text(
        `+ ${reste} circuit${reste > 1 ? 's' : ''} : voir le schéma unifilaire.`,
        x0,
        y,
        8,
        GREY,
        { align: 'left' },
      );
    }
  }
}

/** Le tableau de tirage sur sa propre feuille (voir `tirageAPart`). */
function tiragePage(ctx: SheetContext, sheet: string, rows: SchemaRow[]): string {
  const d = new Draw();
  const titre = avecNiveau('Tirage des gaines', ctx);
  d.text(titre, TITRE_X, TITRE_Y, TITRE_H1, INK, { bold: true, align: 'left' });
  const box = { x: FRAME.x + 24, y: FRAME.y + TITLE_H + 16, w: FRAME.w - 48, h: TETE - 14 - (FRAME.y + TITLE_H + 16) };
  const parColonne = Math.floor((box.h - 38) / GABARIT_TIRAGE.PAS);
  dessinerLeTirage(d, rows, box, { nCol: rows.length > parColonne ? 2 : 1, parColonne });
  drawSheetChrome(d, {
    project: ctx.name,
    filename: ctx.filename,
    client: ctx.client,
    particulier: ctx.particulier,
    entreprise: ctx.entreprise,
    address: ctx.address,
    sheetTitle: titre,
    sheet,
    scaleLabel: null,
    releveLe: ctx.releveLe,
  });
  return d.stream();
}

/** Cette gaine finit-elle dans la zone ? Au nu du mur près. */
function arriveDansLaZone(walls: WallSeg[], path: { x: number; z: number }[], zone: ZoneDuPlan): boolean {
  const fin = path[path.length - 1];
  if (!fin) return false;
  const a = -planFrameAngle(walls);
  const x = fin.x * Math.cos(a) - fin.z * Math.sin(a);
  const z = fin.x * Math.sin(a) + fin.z * Math.cos(a);
  return x > zone.x0 - 0.3 && x < zone.x1 + 0.3 && z > zone.z0 - 0.3 && z < zone.z1 + 0.3;
}

/** « A à D » : les zones d'un plan coupé. */
const lettresDes = (c: PlanCoupe) => `${c.zones[0].lettre} ${c.zones.length > 2 ? 'à' : 'et'} ${c.zones[c.zones.length - 1].lettre}`;

function gainesPage(
  ctx: SheetContext,
  sheet: string,
  rows: SchemaRow[],
  /** Le niveau du tableau, quand ce n'est pas celui-ci. */
  tableauA?: string,
  coupe?: PlanCoupe & { ici: ZoneDuPlan },
): string {
  const zone = coupe?.ici;
  // Coupé, le plan prend toute la place : le tirage a sa feuille.
  const aPart = !!zone || tirageAPart(rows.length);
  /*
    LE TABLEAU SOUS LE PLAN, pas à côté.

    Celui qui tire regarde le tracé, puis descend lire ce qu'il commande.
    Posé en marge, le tableau oblige à traverser la feuille des yeux à
    chaque ligne.
  */
  const tirage: PlanOverlay = (d, _px, _scale, box) => {
    if (rows.length === 0 || aPart) return;
    dessinerLeTirage(d, rows, box, dispositionDuTirage(rows.length));
  };

  const page = planPage(ctx, sheet, undefined, false, {
    overlay: tirage,
    title: zone ? `Plan des gaines, zone ${zone.lettre}` : 'Plan des gaines',
    coupe,
    sub:
      /*
        PASSAGE EN PLAFOND — relevé du patron (voir `routing.ts`) : le
        sous-titre dit comment lire le tracé, et ce que veut le petit
        triangle au pied de chaque gaine.
      */
      'Passage en plafond, retombées le long des murs (triangle au pied du ' +
      'tracé). Diamètres calculés au tiers de remplissage, sur les fils que ' +
      'porte la gaine (navettes et retours compris).' +
      (tableauA ? ` Tableau : ${tableauA}.` : ''),
    arrivee: !!tableauA,
    // La légende d'appareillage se tait : la feuille parle de tirage, et
    // deux boîtes cherchant le coin le plus libre finissent l'une sur
    // l'autre.
    hideLegend: true,
    // Et les cotes de pose aussi : elles croisent les tracés qu'on est venu
    // suivre. Elles se lisent sur le plan d'ensemble.
    hideCotesPose: true,
    // Mais les gaines, elles, ont leur légende : teinte et tireté par circuit.
    gaines: rows.filter((r) => r.section !== null || r.breaker !== null).map((r) => r.mark),
    // Le tableau de tirage a sa place en haut ; le plan se pose dessous, ses
    // chaînes de cotes comprises.
    reserveHaut: aPart ? 0 : hauteurDuTirage(rows.length),
  });
  return page;
}

/**
 * LE SYMBOLE D'UNE RETOMBÉE : un petit triangle plein, pointe en bas.
 *
 * Il dit « ça descend » sans emprunter un symbole qui a déjà un sens sur
 * ce plan : le cercle barré, c'est le point lumineux (DCL). Plein, à la
 * couleur du circuit, cerné de blanc pour se détacher d'un tireté voisin.
 * Quatre points et demi de large — il se lit sans couvrir l'appareil,
 * posé plus loin dans la pièce.
 */
const DEMI_RETOMBEE = 2.2;

/**
 * UN TIRETÉ PAR CIRCUIT — revue « dessins » : toutes les gaines avaient le
 * même tiret [4, 3] ; en noir et blanc, on ne distinguait plus C3 de C4. Le
 * motif suit le numéro du repère, comme la teinte (`markColor`) : la feuille
 * se lit en couleur ET photocopiée.
 */
const MOTIFS_DE_GAINE: readonly (readonly number[])[] = [
  [4, 3],
  [1, 2],
  [7, 2, 1, 2],
  [2.5, 2.5],
  [9, 2.5],
  [1, 2, 4, 2],
  [6, 2, 1, 2, 1, 2],
  [3, 1.2],
  [12, 3],
  [1, 3.5],
];
export function motifDuRepere(mark: string | undefined): readonly number[] {
  const n = parseInt((mark ?? '').replace(/^\D+/, ''), 10);
  return MOTIFS_DE_GAINE[(Number.isFinite(n) && n > 0 ? n - 1 : 0) % MOTIFS_DE_GAINE.length];
}
function symboleDeRetombee(d: Draw, c: Pt, teinte: string) {
  const r = DEMI_RETOMBEE;
  // L'axe vertical de la page monte : la pointe est en y − r.
  d.poly(
    [
      { x: c.x - r, y: c.y + r * 0.75 },
      { x: c.x + r, y: c.y + r * 0.75 },
      { x: c.x, y: c.y - r },
    ],
    teinte,
    '#FFFFFF',
    0.4,
  );
}

/** Un différentiel (ou le coffret) et ses départs, sur le schéma. */
interface BlocUnifilaire {
  titre: string;
  sous: string;
  rows: SchemaRow[];
  aLaBarre: boolean;
}
const UNIFILAIRE = {
  /** La hauteur d'un départ, et celle de chaque ligne de plus sous son nom. */
  PAS: 27,
  T_DESSERT: 7.5,
  PAS_DESSERT: 9.5,
  /** La colonne des noms, et le bas de ce qui se dessine. */
  NOM: FRAME.x + 30 + 132,
  CABLE: FRAME.x + 30 + FRAME.w - 60,
  BAS: FRAME.y + TITLE_H + 30,
  /** Le premier différentiel : sous l'origine, ou en tête d'une suite. */
  HAUT: TETE - 58,
  HAUT_SUITE: TETE - 24,
};

/*
  LES POINTS DESSERVIS EN ENTIER, SUR DEUX LIGNES AU BESOIN — relevé des
  revues du dossier : « Prise plint… », « Bureau, mur no… » : on ne
  pouvait pas vérifier ce que dessert chaque départ, et la feuille avait
  la place.
*/
/*
  LISIBLE, ET JAMAIS UN MOT COUPÉ — revues « dessins » et « typographie » :
  6,5 pt gris clair, trois lignes, puis « Point lumine… ». Le détail passe
  à 7,5 pt en gris de texte, jusqu'à quatre lignes ; au-delà, on compte ce
  qui reste plutôt que de trancher un mot.
*/
function pointsDesservis(r: SchemaRow, detail?: Map<string, string>): string[] {
  const dessert = detail?.get(r.mark) || r.points;
  if (!dessert) return [];
  const lignes = wrapText(dessert, UNIFILAIRE.T_DESSERT, UNIFILAIRE.CABLE - UNIFILAIRE.NOM);
  if (lignes.length <= 4) return lignes;
  // Les points desservis sont séparés par des virgules : on compte ceux
  // qui ne tiennent pas dans les trois premières lignes.
  const gardes = lignes.slice(0, 3);
  const vus = gardes.join(' ').split(',').length;
  const total = dessert.split(',').length;
  const reste = Math.max(1, total - vus + 1);
  return [...gardes, `+ ${reste} point${reste > 1 ? 's' : ''} : voir la liste du matériel`];
}
const hauteurDuDepart = (r: SchemaRow, detail?: Map<string, string>) =>
  UNIFILAIRE.PAS + (Math.max(1, pointsDesservis(r, detail).length) - 1) * UNIFILAIRE.PAS_DESSERT;

/**
 * LE SCHÉMA, FEUILLE PAR FEUILLE — revue des exports : à trente pièces, la
 * feuille s'arrêtait sur « 20 départs de plus ». Le reste passe sur la feuille
 * suivante ; un différentiel coupé en deux y reprend son nom.
 */
function feuillesUnifilaires(rows: SchemaRow[], diffs: Differential[], detail?: Map<string, string>): BlocUnifilaire[][] {
  // Les départs, rangés sous leur différentiel.
  const parDiff = new Map<string, SchemaRow[]>();
  const libres: SchemaRow[] = [];
  for (const r of rows) {
    if (!r.under) libres.push(r);
    else parDiff.set(r.under, [...(parDiff.get(r.under) ?? []), r]);
  }
  const blocs: BlocUnifilaire[] = [];
  // Sous chaque différentiel, les départs dans l'ordre de leurs repères :
  // C6 avant C7 (revue « Nadia »).
  const rang = (r: SchemaRow) => Number(/\d+/.exec(r.mark)?.[0] ?? 0);
  const reperesDesDiffs = differentielMarks(diffs);
  diffs.forEach((diff, i2) => {
    const list = [...(parDiff.get(reperesDesDiffs[i2]) ?? [])].sort((a, b) => rang(a) - rang(b));
    blocs.push({
      titre: reperesDesDiffs[i2],
      // Sans départ, il est au tableau quand même : le schéma le tait, et on
      // en compte un de moins qu'à la liste du matériel.
      sous: `${diff.rating} A · 30 mA · type ${diff.type}${list.length === 0 ? ' · aucun départ' : ''}`,
      rows: list,
      aLaBarre: true,
    });
  });
  /*
    LE COFFRET DE COMMUNICATION SE NOMME, ET NE PEND PLUS SOUS LES
    DIFFÉRENTIELS — relevé des revues du dossier : titré « GTL » (la gaine,
    pas le coffret) et accroché à la barre, il se lisait alimenté derrière
    le dernier différentiel. Il est à part : courants faibles, sans
    protection au tableau.
  */
  if (libres.length > 0) {
    blocs.push({
      titre: 'Coffret',
      sous: 'de communication — courants faibles, hors protection',
      rows: libres,
      aLaBarre: false,
    });
  }
  const pages: BlocUnifilaire[][] = [[]];
  let y = UNIFILAIRE.HAUT;
  const tourner = () => {
    pages.push([]);
    y = UNIFILAIRE.HAUT_SUITE;
  };
  for (const bloc of blocs) {
    // Un bloc s'annonce, et ses départs suivent. On ne commence pas un
    // différentiel qu'on ne pourrait pas honorer d'au moins une ligne.
    const premier = bloc.rows.length > 0 ? hauteurDuDepart(bloc.rows[0], detail) : 0;
    if (y - 36 - premier < UNIFILAIRE.BAS) tourner();
    y -= 36;
    let ici: BlocUnifilaire = { ...bloc, rows: [] };
    pages[pages.length - 1].push(ici);
    for (const r of bloc.rows) {
      const pas = hauteurDuDepart(r, detail);
      if (y - pas < UNIFILAIRE.BAS) {
        tourner();
        y -= 36;
        ici = { ...bloc, sous: `${bloc.sous} · suite`, rows: [] };
        pages[pages.length - 1].push(ici);
      }
      y -= pas;
      ici.rows.push(r);
    }
    y -= 8;
  }
  return pages;
}

function unifilairePage(
  ctx: SheetContext,
  sheet: string,
  rows: SchemaRow[],
  diffs: Differential[],
  /**
   * CE QUE CHAQUE DÉPART DESSERT, NOMMÉ.
   *
   * « Prises 1 · C3 » ne se lit qu'avec le plan à côté et un doigt
   * dessus. Un vrai schéma nomme : « Séjour, mur nord — Prise plinthe 1,
   * Prise plinthe 2 ». Trois informations, et on trouve l'appareil sans
   * rien ouvrir d'autre. Vide (pas de boussole, pas de pièces nommées) :
   * on retombe sur le résumé d'avant.
   */
  detail?: Map<string, string>,
  /** La feuille du schéma, à partir de 1. */
  page = 1,
): string {
  const d = new Draw();
  const x0 = FRAME.x + 30;
  const w = FRAME.w - 60;
  let y = TETE - 22;
  const pages = feuillesUnifilaires(rows, diffs, detail);
  const titre = page > 1 ? 'Schéma unifilaire, suite' : 'Schéma unifilaire';

  d.text(titre, TITRE_X, TITRE_Y, TITRE_H1, INK, { bold: true, align: 'left' });
  d.text(
    'Origine, protections, départs. Sections et calibres selon NF C 15-100.',
    TITRE_X,
    TITRE_Y - 14,
    8,
    GREY,
    { align: 'left' },
  );
  /*
    POUR LE CONSUEL, CE QUE LE SCHÉMA DOIT PORTER — revue « Nadia » : le
    régime du neutre, le calibre de l'AGCP, la prise de terre et la liaison
    équipotentielle principale. L'app ne les mesure pas : un cadre à
    compléter sur place, plutôt qu'un oubli au moment du contrôle.
  */
  // En première feuille seulement, comme l'origine.
  if (page === 1) {
    const lw = 196;
    const lx = x0 + w - lw;
    const ly = y + 28;
    d.rect(lx, ly - 50, lw, 50, '#FFFFFF', GREY_LIGHT, 0.6);
    d.text('POUR LE CONSUEL — À COMPLÉTER', lx + 8, ly - 10, 6.5, GREY, { bold: true, align: 'left' });
    const lignes = [
      'Régime du neutre : TT',
      'AGCP : ........ A, 500 mA sélectif',
      'Prise de terre : ........ ohms (100 au plus)',
      'Liaison équipotentielle principale : oui / non',
    ];
    lignes.forEach((l, i) => d.text(l, lx + 8, ly - 20 - i * 8.5, 7, INK, { align: 'left' }));
  }
  y -= 10;

  // Les colonnes du schéma, fixées une fois : tout s'y aligne.
  const BUS = x0 + 26; // la barre verticale
  const DISJ = x0 + 74; // le disjoncteur
  const { NOM, CABLE, PAS, T_DESSERT, PAS_DESSERT, BAS } = UNIFILAIRE;

  // ---------------------------------------------------------- l'origine
  if (page === 1) {
    d.rect(BUS - 30, y - 26, 60, 24, '#FFFFFF', INK, 1.2);
    d.text('AGCP', BUS, y - 12, 8.5, INK, { bold: true });
    d.text('500 mA S', BUS, y - 21, 6.5, GREY);
    d.text(
      'Disjoncteur de branchement — origine de l’installation',
      BUS + 42,
      y - 12,
      7.5,
      GREY,
      { align: 'left' },
    );
    y -= 26;
  } else y = UNIFILAIRE.HAUT_SUITE;

  /** Une ligne de départ, avec tout ce qui se lit dessus. */
  const ligneDepart = (r: SchemaRow, cy: number, teinte: string) => {
    // La dérivation depuis la barre.
    d.line(BUS, cy, DISJ - 16, cy, 0.9, INK);
    // Le disjoncteur : un module, sa valeur.
    d.rect(DISJ - 16, cy - 9, 32, 18, '#FFFFFF', INK, 0.9);
    d.text(r.breaker === null ? 'com.' : `${r.breaker} A`, DISJ, cy - 3, 7.5, INK, {
      bold: true,
    });
    /**
     * LE TRAIT S'ARRÊTE AVANT LE TEXTE.
     *
     * Il allait d'un bout à l'autre de la ligne et passait DERRIÈRE le
     * libellé : « Prises 1 » sortait barré, comme raturé. Un trait qui
     * traverse un mot le rend illisible et, pire, lui donne l'air annulé.
     * Le départ se lit donc : dérivation, disjoncteur, nombre de
     * conducteurs, repère — puis le texte, seul, sur fond blanc.
     */
    const finTrait = NOM - 24;
    d.line(DISJ + 16, cy, finTrait, cy, 0.9, INK);
    // La barre oblique et le nombre de conducteurs : la convention de
    // l'unifilaire, qui dit en un signe ce que le multifilaire détaille.
    // L'oblique au MILIEU du segment, le chiffre à son épaule : posé au bout,
    // le chiffre tombait sous le disque blanc de la pastille de repère,
    // dessinée après lui — la légende promettait un chiffre invisible.
    /*
      UN DÉPART 230 V, C'EST TROIS CONDUCTEURS — relevé des revues du
      dossier : l'éclairage en annonçait six (navettes et retours comptés),
      quand le multifilaire en dessinait trois. Ce qui sort du disjoncteur,
      c'est phase, neutre, terre ; les navettes vivent entre les boîtiers.
      Les courants faibles n'ont pas de conducteurs à compter ici.
    */
    if (r.breaker !== null) {
      const oblique = (DISJ + 16 + finTrait) / 2;
      d.line(oblique - 4, cy - 5, oblique + 4, cy + 5, 0.9, INK);
      d.text('3', oblique + 7, cy + 4, 7, GREY);
    }
    // Le repère, à sa teinte de circuit : la même que sur le plan.
    markerAt(d, { x: NOM - 14, y: cy }, r.mark, teinte);
    // Le libellé dispose de toute la place jusqu'à la colonne de droite.
    const largeurNom = CABLE - NOM - 96;
    d.text(fitText(r.label, 8, largeurNom), NOM, cy - 3, 8, INK, {
      align: 'left',
    });
    // Toute la largeur : la colonne de droite est vide à cette hauteur.
    pointsDesservis(r, detail).forEach((l, k) => {
      d.text(l, NOM, cy - 13 - k * PAS_DESSERT, T_DESSERT, GREY, { align: 'left' });
    });
    const droite =
      r.section === null
        ? `ICTA Ø${r.conduit}`
        : `${frSection(r.section)} mm² · ICTA Ø${r.conduit}`;
    d.text(droite, CABLE, cy - 3, 7.5, INK, { align: 'right' });
  };

  /*
    LES DIFFÉRENTIELS EN PARALLÈLE, SUR UNE NOURRICE — relevé des revues du
    dossier : la barre s'interrompait sous ID1 et repartait vers ID2, et on
    lisait deux 30 mA en cascade. Chacun est alimenté par l'AGCP : une
    nourrice descend à gauche, et chaque différentiel s'y pique.
  */
  const NOURRICE = BUS - 40;
  const hautNourrice = y - 6;
  let basNourrice: number | null = null;
  if (page === 1) {
    d.line(BUS, y, BUS, hautNourrice, 1.2, INK);
    d.line(BUS, hautNourrice, NOURRICE, hautNourrice, 1.2, INK);
  }

  for (const bloc of pages[page - 1] ?? []) {
    y -= 16;
    if (bloc.aLaBarre) {
      d.line(NOURRICE, y - 10, BUS - 30, y - 10, 1.2, INK);
      basNourrice = y - 10;
    }
    d.rect(BUS - 30, y - 20, 60, 20, '#F3F6FB', INK, 1);
    // Centré dans sa boîte : la ligne de base à mi-hauteur moins un tiers du corps.
    d.text(bloc.titre, BUS, y - 10 - 8 * 0.35, 8, INK, { bold: true });
    d.text(bloc.sous, BUS + 42, y - 12, 7.5, GREY, { align: 'left' });
    y -= 20;

    const debut = y;
    for (const r of bloc.rows) {
      const pas = hauteurDuDepart(r, detail);
      y -= pas;
      // Ancré en HAUT de sa place : la seconde ligne des points desservis
      // descend dans le surplus, le départ reste où on l'attend.
      // La teinte du repère : la même que sur le plan des gaines.
      ligneDepart(r, y + pas - PAS / 2 - 2, markColor(r.mark));
    }
    // La barre qui porte les dérivations de ce différentiel.
    if (bloc.rows.length > 0) d.line(BUS, debut, BUS, y + 4, 1.2, INK);
    y -= 8;
  }
  // La nourrice descend jusqu'au pied quand un différentiel l'attend plus loin.
  const resteALaBarre = pages.slice(page).some((f) => f.some((bloc) => bloc.aLaBarre));
  if (resteALaBarre) basNourrice = BAS - 6;
  if (basNourrice !== null) d.line(NOURRICE, hautNourrice, NOURRICE, basNourrice, 1.2, INK);
  if (page < pages.length) {
    d.text('Suite du schéma sur la feuille suivante.', x0, FRAME.y + TITLE_H + 12, 7.5, GREY, { align: 'left' });
  }

  // Le rappel de lecture, en pied : un schéma se lit avec sa convention.
  if (page === pages.length && y > BAS + 24) {
    d.line(x0, BAS + 16, x0 + w, BAS + 16, 0.6, GREY_LIGHT);
    d.text(
      'La barre oblique et son chiffre donnent le nombre de conducteurs qui ' +
        'sortent du disjoncteur (phase, neutre, terre).',
      x0,
      BAS + 4,
      7,
      GREY,
      { align: 'left' },
    );
  }

  drawSheetChrome(d, {
    project: ctx.name,
    filename: ctx.filename,
    client: ctx.client,
    particulier: ctx.particulier,
    entreprise: ctx.entreprise,
    address: ctx.address,
    sheetTitle: titre,
    sheet,
    scaleLabel: null,
    releveLe: ctx.releveLe,
  });
  return d.stream();
}


/**
 * Les deux schémas se lisent SUR LE PLAN.
 *
 * Un unifilaire hors sol dit d'où part quoi ; il ne dit pas où ça passe. Sur
 * le chantier, la question est toujours la même — « ce départ, il va où ? » —
 * et la réponse se lit sur le plan de la pièce, pas sur un peigne abstrait.
 * On dessine donc les circuits À LEUR PLACE : le tracé depuis le tableau,
 * repéré C1, C2…, et le cartouche de départs en pied de feuille.
 *
 * Tout est borné par la fenêtre de découpe du plan (`d.clip`) : rien ne peut
 * sortir du cadre, quel que soit le zoom demandé.
 */
/**
 * L'ÉLÉVATION D'UN MUR — la feuille qu'on tient devant le mur.
 *
 * Le plan vu de dessus dit où sont les cloisons, jamais à quelle hauteur
 * percer. C'est pourtant la seule question du compagnon qui a la
 * perceuse en main, et jusqu'ici la réponse ne vivait QUE dans l'app :
 * face au mur, à l'écran, dans un téléphone qu'on ne sort pas les mains
 * pleines de plâtre. Ces feuilles la mettent sur le papier, un mur par
 * page, avec les trois cotes qui comptent — depuis la gauche, depuis le
 * sol, la longueur du retour quand le mur est percé — et la photo de
 * repérage dessous quand elle existe : trois jours plus tard, c'est elle
 * qui répond à « c'était quel mur, déjà ? ».
 */
function elevationPage(
  ctx: SheetContext,
  sheet: string,
  wall: WallSeg,
  cliches: { im: PdfImage; along?: number }[],
  /** La face regardée ; par défaut, celle de la pièce qui a relevé le mur. */
  cote?: 1 | -1,
  /** Le titre du sommaire (« Mur 6 · Entrée ») : le cartouche dit le même, en court. */
  titreCourt?: string,
): string {
  const d = new Draw();
  const r = dessinerUneFace(d, ctx, wall, cliches, cote, CADRE_FEUILLE);
  drawSheetChrome(d, {
    project: ctx.name,
    filename: ctx.filename,
    client: ctx.client,
    particulier: ctx.particulier,
    entreprise: ctx.entreprise,
    address: ctx.address,
    // Le numéro du mur d'abord : c'est par lui qu'on retrouve la feuille
    // depuis le plan (cinq feuilles s'appelaient « côté Séjour »).
    sheetTitle: titreCourt ?? r.titre,
    sheet,
    // Plus d'arrondi : le cartouche dit l'échelle à laquelle on a tracé.
    scaleLabel: r.echelle.label,
    metersToPoints: r.echelle.ptParMetre,
    releveLe: ctx.releveLe,
  });
  return d.stream();
}

/** Le cadre d'une feuille d'élévation entière : du titre aux photos. */
const CADRE_FEUILLE = { haut: TETE, bas: FRAME.y + TITLE_H + 34 };

/**
 * LA ZONE DU DESSIN, dans un cadre — la même règle pour une face seule ou
 * pour deux faces sur une feuille : sous le titre et la cote de longueur,
 * au-dessus des photos et de la chaîne du bas.
 */
function zoneDeLaFace(cadre: { haut: number; bas: number }, avecPhotos: boolean) {
  const hautPhoto = avecPhotos ? cadre.bas + 190 : cadre.bas;
  const MARGE_ELEV = 40;
  return {
    x: FRAME.x + MARGE_ELEV,
    y: hautPhoto + 46,
    w: FRAME.w - MARGE_ELEV * 2,
    h: cadre.haut - 62 - (hautPhoto + 46),
  };
}

/** Juste au-dessus du cartouche : le bas de la légende commune à deux faces. */
const BAS_DE_LA_LEGENDE = FRAME.y + TITLE_H + 8;

/**
 * LE PARTAGE DE LA FEUILLE ENTRE DEUX FACES, leur légende réservée en pied. Sa
 * hauteur se compte au plus large, avant le dessin : une ligne par sorte
 * d'appareil, une pour les plaques, une pour l'autre face.
 */
function cadreDeDeuxFaces(ctx: SheetContext, a: FaceAElever, b: FaceAElever) {
  const siens = [a, b].flatMap((f) => f.entier?.ids ?? [f.wall.id]);
  const surElles = (ctx.fixtures ?? []).filter((f) => siens.includes(f.wallId));
  const lignes = surElles.length > 0 ? new Set(surElles.map((f) => f.kind)).size + 2 : 0;
  const place = lignes > 0 ? (Math.ceil(lignes / 2) + 1) * CADRE_LIGNE + CADRE_MARGE * 2 : 0;
  const { haut } = CADRE_FEUILLE;
  const bas = Math.max(CADRE_FEUILLE.bas, place > 0 ? BAS_DE_LA_LEGENDE + place + 8 : 0);
  return { haut, bas, milieu: (haut + bas) / 2, place };
}

/**
 * DEUX FACES SUR UNE FEUILLE — relevé des revues du dossier : une feuille
 * par mur, à moitié vide, et des échelles qui changent d'une feuille à
 * l'autre (1:20, 1:25, 1:40 dans la même pièce). Un pro développe les murs
 * d'une pièce côte à côte, à une échelle. Ici, deux faces de la MÊME pièce
 * — ou les deux faces d'une même cloison, pour voir d'un coup d'œil qu'on
 * ne perce pas dos à dos — se partagent la feuille, à l'échelle commune.
 */
function elevationsDeDeuxFaces(
  ctx: SheetContext,
  sheet: string,
  a: FaceAElever,
  b: FaceAElever,
  echelle: EchelleChoisie,
  /** Le titre du sommaire (« Mur 12 · Salle d'eau / Entrée ») : le cartouche dit le même. */
  titreCourt?: string,
): string {
  const d = new Draw();
  const { haut, bas, milieu, place } = cadreDeDeuxFaces(ctx, a, b);
  const ra = dessinerUneFace(d, ctxDeLaFace(ctx, a), a.wall, [], a.cote, { haut, bas: milieu + 4 }, echelle);
  // Un filet sépare les deux faces : deux dessins, pas un.
  d.line(FRAME.x + 30, milieu - 2, FRAME.x + FRAME.w - 30, milieu - 2, 0.5, '#D6DBE3');
  const rb = dessinerUneFace(d, ctxDeLaFace(ctx, b), b.wall, [], b.cote, { haut: milieu - 20, bas }, echelle);
  /*
    UNE LÉGENDE POUR LES DEUX FACES : sous chaque demi-dessin il n'y avait
    jamais la place, et la feuille se photocopie seule. Ce qui est sur l'une et
    sur l'autre ne se dit qu'une fois.
  */
  const legende = [...ra.legende, ...rb.legende].filter((l, i, t) => t.findIndex((o) => o.texte === l.texte) === i);
  if (place > 0 && legende.length > 0) {
    const rangs = Math.ceil(legende.length / 2);
    const cote = (de: number) => ({ titre: de === 0 ? 'SUR CES DEUX FACES' : ' ', teinte: ENCRE_ELEC, lignes: legende.slice(de, de + rangs) });
    drawLegendBox(d, FRAME.x + 40, BAS_DE_LA_LEGENDE, FRAME.w - 80, legende.length > 1 ? [[cote(0)], [cote(rangs)]] : [[cote(0)]]);
  }
  drawSheetChrome(d, {
    project: ctx.name,
    filename: ctx.filename,
    client: ctx.client,
    particulier: ctx.particulier,
    entreprise: ctx.entreprise,
    address: ctx.address,
    sheetTitle:
      titreCourt ??
      (a.wall.id === b.wall.id
        ? `${ra.titre.split(' — ')[0]} — ses deux faces`
        : `${ra.titre.split(' — ')[0].replace(/^Mur /, 'Murs ')} et ${rb.titre.split(' — ')[0].replace(/^Mur /, '')}`),
    sheet,
    scaleLabel: echelle.label,
    metersToPoints: echelle.ptParMetre,
    releveLe: ctx.releveLe,
  });
  return d.stream();
}

/** Les vignettes que porte la bande d'un mur : au-delà, des timbres. */
const PHOTOS_PAR_MUR = 3;

/** Un appareil posé sur une face d'élévation : sa position le long de la face. */
interface PoseEnElevation {
  f: Fixture;
  x: number;
}

/**
 * LES GRAPPES D'APPAREILS D'UNE FACE — revues « dessins » et « typographie ».
 *
 * Des appareils dont les symboles se toucheraient à l'échelle de la feuille
 * (même hauteur à 12 points près, côte à côte) se dessinent comme une seule
 * plaque : un cadre, un symbole de poste, et ce qu'elle porte (« ×6 »,
 * « ×3 RJ »). Un appareil seul garde son symbole et son sigle.
 */
function grappesDAppareils(
  poses: PoseEnElevation[],
  scale: number,
): { membres: PoseEnElevation[]; cx: number; cy: number; demiLarg: number; etiquette: string | null }[] {
  const demi = (k: FixtureKind) => Math.max(5, postsOf(k).length * 4.5);
  const tas: PoseEnElevation[][] = [];
  for (const p of [...poses].sort((a, b) => a.x - b.x)) {
    const g = tas.find((t) =>
      t.some(
        (o) =>
          Math.abs(o.f.height - p.f.height) * scale < 12 &&
          Math.abs(o.x - p.x) * scale < demi(o.f.kind) + demi(p.f.kind) + 2,
      ),
    );
    if (g) g.push(p);
    else tas.push([p]);
  }
  return tas.map((membres) => {
    const xs = membres.map((m) => m.x);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cy = membres.reduce((t, m) => t + m.f.height, 0) / membres.length;
    if (membres.length === 1) {
      const k = membres[0].f.kind;
      return { membres, cx, cy, demiLarg: demi(k), etiquette: FIXTURE_TAG[k] ?? null };
    }
    const postes = membres.flatMap((m) => postsOf(m.f.kind));
    const prises = postes.filter((k) => k === 'prise').length;
    const autres = [...new Set(membres.map((m) => FIXTURE_TAG[m.f.kind]).filter((t): t is string => !!t))];
    const etiquette = [prises > 0 ? `×${prises}` : '', ...autres].filter(Boolean).join(' ') || `×${membres.length}`;
    const demiLarg = ((Math.max(...xs) - Math.min(...xs)) * scale) / 2 + Math.max(...membres.map((m) => demi(m.f.kind)));
    return { membres, cx, cy, demiLarg, etiquette };
  });
}

/** La face dessinée dans son cadre : le titre qu'elle donne, l'échelle tenue. */
function dessinerUneFace(
  d: Draw,
  ctx: SheetContext,
  wall: WallSeg,
  cliches: { im: PdfImage; along?: number }[],
  cote: 1 | -1 | undefined,
  cadre: { haut: number; bas: number },
  echelleImposee?: EchelleChoisie,
): { titre: string; echelle: EchelleChoisie; legende: LegendLine[] } {
  const walls = ctx.walls;
  const rooms = ctx.rooms ?? [];
  const side = cote ?? interiorSide(wall, walls, rooms);
  const face = wallFace(wall, wallQuads(walls).get(wall.id), side);
  const H = wall.height;
  const mine = (ctx.fixtures ?? []).filter((f) => f.wallId === wall.id);
  /* Ce qui est posé sur l'AUTRE face : on ne perce pas dos à dos. */
  const dos = mine.filter((f) => f.side !== side);
  /*
    LA PIÈCE DU CÔTÉ OBSERVÉ — relevé du patron : « sur les élévations,
    note aussi le nom de la pièce du côté du mur observé ; on peut se
    tromper si le mur joint deux pièces ». La pièce du mur (`roomOf`) est
    celle qui l'a relevé, pas forcément celle d'où on le regarde. On lit
    donc la pièce DEVANT la face dessinée, et celle qui est au dos.
  */
  const devant = pieceDuCote(wall, side, walls, rooms) ?? roomOf(wall);
  const derriere = pieceDuCote(wall, side === 1 ? -1 : 1, walls, rooms);
  const piece = ctx.roomNames[devant ?? ''] ?? '';
  const auDos = derriere && derriere !== devant ? ctx.roomNames[derriere] ?? '' : '';
  /**
   * DE QUEL MUR S'AGIT-IL ? Celui du nord, celui de l'est.
   *
   * « Élévation — Chambre » sur quatre feuilles d'affilée ne dit pas
   * laquelle on tient. L'orientation, elle, se vérifie sur place.
   */
  const centre = roomParts(ctx.walls, ctx.rooms).find(
    (p) => p.roomId === devant,
  )?.labelAt;
  // La face regardée tranche : c'est la pièce de CE côté que le mur ferme.
  const cardinal = centre ? wallLabel(wall, centre, ctx.north ?? null, side) : null;
  // Le numéro du mur, tel qu'il est écrit sur le plan : c'est par lui qu'on
  // retrouve le pan dont parle cette feuille.
  const numero = wallNumbers(ctx).get(wall.id);
  // Nom de pièce et cardinal, sans bégayer : une pièce sans nom donnait
  // « mur, mur nord-est » — le cardinal commence déjà par « mur », le
  // bouche-trou ne sert que s'il n'y a ni l'un ni l'autre.
  const quoi = [piece ? `côté ${piece}` : '', cardinal].filter(Boolean).join(', ') || 'mur';

  // ------------------------------------------------------------- cadre
  const hautTitre = cadre.haut;
  d.text(
    `Élévation — ${numero ? `Mur ${numero} · ` : ''}${quoi}`,
    TITRE_X,
    hautTitre === TETE ? TITRE_Y : hautTitre,
    TITRE_H1,
    INK,
    { bold: true, align: 'left' },
  );
  const poses0 = mine.length - dos.length;
  const sansElec = (ctx.fixtures ?? []).length === 0;
  /*
    LE SOUS-TITRE SE REPLIE — relevé des revues du dossier : « …de l'autre
    face. » sortait du cadre de la feuille. Deux lignes au plus, dans la
    largeur du cadre.
  */
  const sousTitre =
    (auDos ? `Au dos : ${auDos}. ` : '') +
      `Mur de ${face.len.toFixed(2).replace('.', ',')} m sous ` +
      `${H.toFixed(2).replace('.', ',')} m · ` +
      // Un dossier sans électricité ne parle pas d'appareils — revue
      // « Thomas » : « 0 appareil » sur chaque feuille d'un architecte.
      // Ni « 0 appareil » au-dessus d'« Aucun appareil sur ce mur » (revue « typographie »).
      (sansElec || poses0 === 0 ? '' : `${poses0} appareil${poses0 > 1 ? 's' : ''} · `) +
      'cotes en cm depuis le nu du mur et depuis le sol.' +
      // La légende n'existe que s'il y a quelque chose à expliquer : on
      // ne commente pas ce qui n'est pas dessiné.
      (dos.length > 0
        ? ` En clair : ${dos.length} appareil${
            dos.length > 1 ? 's' : ''
          } de l’autre face.`
        : '');
  const lignesSous = wrapText(sousTitre, 8, FRAME.w - 60);
  lignesSous.slice(0, 2).forEach((l, k) => {
    d.text(
      k === 1 && lignesSous.length > 2 ? fitText(lignesSous.slice(1).join(' '), 8, FRAME.w - 60) : l,
      TITRE_X,
      (hautTitre === TETE ? TITRE_Y : hautTitre) - 14 - k * 10,
      8,
      GREY,
      { align: 'left' },
    );
  });

  // Les photos prennent le bas de la feuille ; sans elles, le dessin descend.
  const BAS = cadre.bas;
  // Le dessin s'arrête SOUS le sous-titre, cote de longueur comprise : la
  // cote du haut dépasse le mur de 22 points, et c'est elle qui venait
  // barrer la ligne « Mur de 2,32 m sous 2,51 m ».
  /*
    LA MARGE LATÉRALE — et le cran d'échelle qu'elle décide.

    Cinquante-deux points de chaque côté laissaient 431 points au dessin.
    Un mur courant de 3,86 m demande 438 points au vingt-cinquième : il
    manquait sept points, le cran était refusé, et le mur sortait DEUX FOIS
    plus petit. Le même effet de seuil que sur le plan d'ensemble — relevé
    du patron : « trop petit et illisible, trop de marge blanche ».

    Quarante suffisent : la cote de longueur et ses attaches débordent de
    douze points, les repères de bord d'autant.
  */
  const zone = zoneDeLaFace(cadre, cliches.length > 0);
  /*
    L'ÉCHELLE VRAIE, ICI AUSSI.

    Le dessin était mis à la feuille et l'échelle DÉDUITE de la place
    occupée, puis arrondie au cartouche : « 1:25 » sans tilde pour un tracé
    à 1:25,4. C'est la feuille qu'on tient devant le mur, la perceuse dans
    l'autre main, et sur laquelle on reporte une cote au kutch — un pour
    cent et demi sur deux mètres cinquante, ce sont quatre centimètres.
  */
  const echelle = echelleImposee ?? echelleElevation(zone.w, zone.h, face.len, H);
  const scale = echelle.ptParMetre;
  const x0 = zone.x + (zone.w - face.len * scale) / 2;
  /**
   * Le dessin se CENTRE dans sa zone.
   *
   * Un mur large est bridé par la largeur de la feuille : à 6 m de long, il
   * ne fait plus que 18 cm de haut sur le papier. Calé en bas, il laissait
   * un tiers de page vide au-dessus, et les cotes du bas se retrouvaient
   * coincées contre le cartouche. Centré, la feuille respire des deux côtés.
   */
  const y0 = zone.y + Math.max(0, (zone.h - H * scale) / 2);
  const px = (x: number) => x0 + x * scale;
  const py = (y: number) => y0 + y * scale;

  // ------------------------------------------------------------- le mur
  d.rect(px(0), py(0), face.len * scale, H * scale, '#F4F6F9', INK, 1.2);
  // Le sol : trait franc et hachures, comme sur la face à l'écran.
  d.line(px(0) - 12, py(0), px(face.len) + 12, py(0), 2, INK);
  for (let x = px(0) - 10; x < px(face.len) + 10; x += 9) {
    d.line(x, py(0) - 6, x + 5, py(0), 0.6, GREY_LIGHT);
  }

  const solY = Math.min(...walls.map((w) => w.yCenter - w.height / 2));

  /*
    LES MEUBLES DEVANT LE MUR — ce que l'écran montre depuis toujours, et
    que le papier taisait.

    C'est le plus grave des trois écarts : la feuille imprimée montrait un
    mur LIBRE là où se dresse une bibliothèque. On emporte le dossier, on
    perce, et l'on découvre le caisson. Contre le mur (douze centimètres ou
    moins), la silhouette prend la convention du plan — bleu, trait plein ;
    plus loin, elle reste en creux.
  */
  /*
    LES NOMS DES MEUBLES SE POSENT APRÈS LES BAIES — revue « Thomas » :
    « 140 × 120 » s'imprimait sur « Rangement 90 », « Canapé 80 » sortait du
    mur (« pé 80 »), et ce chiffre collé au nom ne disait pas qu'il était une
    hauteur. Le libellé dit « h 80 cm », se taille à la largeur du meuble,
    reste dans le mur, et cherche une place que les baies n'occupent pas.
  */
  const etiquettesMeubles: { m: ReturnType<typeof wallFurniture>[number]; haut: number; bas: number; larg: number }[] = [];
  /** Les silhouettes des meubles : un nom évite de couper celle d'un autre. */
  const silhouettes: { m: unknown; x0: number; x1: number; y0: number; y1: number }[] = [];
  const occupees: { x0: number; x1: number; y0: number; y1: number }[] = [];
  /*
    LES APPAREILS RÉSERVENT LEUR PLACE AVANT LES NOMS DES MEUBLES — revues
    « dessins » et « typographie » : « Meub◯ 120 », le disque blanc d'une
    alimentation mangeait le nom du meuble, et les tiretés de hauteur
    barraient « Plante verte ». Les grappes d'appareils, leurs sigles et les
    fils de rappel des hauteurs se posent d'abord ; les noms s'en écartent.
  */
  const poses = mine
    .filter((f) => f.side === side)
    .map((f) => ({ f, x: faceX(face, f.along) }))
    .sort((a, b) => a.x - b.x);
  const grappes = grappesDAppareils(poses, scale);
  /*
    CEUX DE L'AUTRE FACE RÉSERVENT LA LEUR AUSSI : dessinés en clair, ils
    n'étaient dans aucun compte, et « Plante verte h 140 cm » s'écrivait sous
    deux interrupteurs du séjour.
  */
  const fantomes = dos.map((f) => {
    const pts = symbolePose(assemblySymbol(f.kind), px(faceX(face, f.along)), py(f.height), 0.62).flatMap((t) => t.pts);
    const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
    return { x0: Math.min(...xs) - 1.5, x1: Math.max(...xs) + 1.5, y0: Math.min(...ys) - 1.5, y1: Math.max(...ys) + 1.5 };
  });
  occupees.push(...fantomes);
  const trous = assignOpenings(walls, ctx.openings, solY).get(wall.id) ?? [];
  /*
    LE SIGLE CHERCHE SA PLACE — revue des exports : toujours à droite de son
    symbole, « RJ » s'écrivait contre la prise voisine et « 20 A » en travers
    du montant de la porte-fenêtre. À droite d'abord, puis à gauche, dessus,
    dessous : la première qui ne touche ni un symbole, ni un sigle, ni le
    bord d'une baie.
  */
  const placeDuSigle = new Map<(typeof grappes)[number], { x: number; y: number; align: 'left' | 'right' | 'center'; b: { x0: number; x1: number; y0: number; y1: number } }>();
  {
    const symboles = grappes.map((g) => ({ g, x0: px(g.cx) - g.demiLarg, x1: px(g.cx) + g.demiLarg, y0: py(g.cy) - 8, y1: py(g.cy) + 8 }));
    // « H 2,50 m », debout à droite du mur, tient déjà sa place.
    const sigles = [{ x0: px(face.len) + 8, x1: px(face.len) + 22, y0: py(H / 2) - 24, y1: py(H / 2) + 24 }];
    const baies = trous.map((t) => {
      const [xa, xb] = [px(faceXofT(face, t.t0)), px(faceXofT(face, t.t1))];
      return { x0: Math.min(xa, xb), x1: Math.max(xa, xb), y0: py(t.y0), y1: py(t.y1) };
    });
    for (const g of grappes) {
      if (!g.etiquette) continue;
      const cx = px(g.cx);
      const cy = py(g.cy);
      const l = largeurDuTexte(g.etiquette, 6.5, true);
      const choix = [
        { x: cx + g.demiLarg + 3, y: cy - 2.2, align: 'left' as const, x0: cx + g.demiLarg + 3 },
        { x: cx - g.demiLarg - 3, y: cy - 2.2, align: 'right' as const, x0: cx - g.demiLarg - 3 - l },
        { x: cx, y: cy + 10.5, align: 'center' as const, x0: cx - l / 2 },
        { x: cx, y: cy - 15, align: 'center' as const, x0: cx - l / 2 },
      ].map((c) => ({ ...c, b: { x0: c.x0 - 1, x1: c.x0 + l + 1, y0: c.y - 1, y1: c.y + 5.5 } }));
      const libre = ({ b }: (typeof choix)[number]) =>
        [...symboles.filter((o) => o.g !== g), ...sigles, ...fantomes].every((o) => b.x0 >= o.x1 || b.x1 <= o.x0 || b.y0 >= o.y1 || b.y1 <= o.y0) &&
        // Dans la baie ou dehors, jamais à cheval sur son bord.
        baies.every(
          (o) =>
            b.x0 >= o.x1 || b.x1 <= o.x0 || b.y0 >= o.y1 || b.y1 <= o.y0 ||
            (b.x0 >= o.x0 && b.x1 <= o.x1 && b.y0 >= o.y0 && b.y1 <= o.y1),
        );
      const c = choix.find(libre) ?? choix[0];
      sigles.push(c.b);
      occupees.push(c.b);
      placeDuSigle.set(g, c);
    }
  }
  for (const g of grappes) {
    const cx = px(g.cx);
    const cy = py(g.cy);
    occupees.push({ x0: cx - g.demiLarg - 3, x1: cx + g.demiLarg + 3, y0: cy - 11, y1: cy + 11 });
    occupees.push({ x0: px(0) - 40, x1: cx - g.demiLarg, y0: cy - 3, y1: cy + 3 });
  }
  type Case = { x0: number; x1: number; y0: number; y1: number };
  const estLibre = (b: Case) => occupees.every((o) => b.x0 >= o.x1 || b.x1 <= o.x0 || b.y0 >= o.y1 || b.y1 <= o.y0);
  const caseDuMot = (cx: number, y: number, texte: string, taille: number, gras = false): Case => {
    const w = largeurDuTexte(texte, taille, gras);
    return { x0: cx - w / 2 - 2, x1: cx + w / 2 + 2, y0: y - 2, y1: y + taille + 1 };
  };
  /*
    LES RETOURS DESCENDENT D'UN CRAN, TOUS ENSEMBLE, quand un appareil haut
    (applique, boîte) ou son fil tient leur ligne : un nombre de la chaîne
    s'écrivait dans le symbole.
  */
  const retours = masonryRuns(wallRuns(wall, ctx.openings), segLength(wall), face);
  const discsDesRetours = (y: number): Case[] =>
    retours.length > 1 ? retours.map((r) => ({ x0: px((r.x0 + r.x1) / 2) - 9, x1: px((r.x0 + r.x1) / 2) + 9, y0: y - 9, y1: y + 9 })) : [];
  const yRetours =
    Array.from({ length: 16 }, (_, i) => py(H) - 14 - i * 6).find((y) => y > py(H / 2) && discsDesRetours(y).every(estLibre)) ?? py(H) - 14;
  occupees.push(...discsDesRetours(yRetours));
  // Leur trait aussi tient sa place : il passait en travers d'un nom de meuble écrit debout.
  if (retours.length > 1) occupees.push(...retours.map((r) => ({ x0: px(r.x0), x1: px(r.x1), y0: yRetours - 1.5, y1: yRetours + 1.5 })));
  // Son nom tapé passe avant ce que le scan a vu : voir `roomUse`.
  const piecesNommees = (ctx.rooms ?? []).map((r) => ({ ...r, name: ctx.roomNames[r.id] }));
  // La crédence, sur le mur et derrière les meubles : la même qu'en 3D et que face au mur.
  for (const q of credencesDeFace(face, ctx.objects ?? [], solY, H, piecesNommees)) {
    d.rect(px(q.from), py(q.base), (q.to - q.from) * scale, (q.top - q.base) * scale, mixHex(q.teinte, '#FFFFFF', 0.35), GREY_LIGHT, 0.6);
    for (const [a, b] of q.joints) d.line(px(a.x), py(a.y), px(b.x), py(b.y), 0.35, GREY_LIGHT);
  }
  for (const m of wallFurniture(face, avecSonNom(ctx.objects ?? [], solY, piecesNommees), solY)) {
    const haut = Math.min(m.top, H);
    const bas = Math.min(m.base, haut);
    const contre = m.ecart <= 0.12;
    const larg = Math.max(2, (m.to - m.from) * scale);
    d.rect(
      px(m.from),
      py(bas),
      larg,
      Math.max(1, (haut - bas) * scale),
      /*
        EN GRIS, JAMAIS EN BLEU — relevé des revues du dossier : le meuble
        contre le mur avait le bleu et l'épaisseur des baies, et la fenêtre
        ne se distinguait plus du frigo. Le mobilier se dessine en trait
        fin ; contre le mur, un cran plus foncé.
      */
      '#F4F5F7',
      contre ? GREY : GREY_LIGHT,
      contre ? 0.8 : 0.6,
    );
    if (larg > 11) etiquettesMeubles.push({ m, haut, bas, larg });
    silhouettes.push({ m, x0: px(m.from), x1: px(m.from) + larg, y0: py(bas), y1: py(haut) });
  }

  /*
    PLUS DE LIGNES DE RÉFÉRENCE — relevé des revues du dossier : « applique
    210, tableau 135, commande 110, plinthe 25 » se traçaient sur chaque mur,
    même sans tableau ni applique, coupaient les baies et débordaient du
    mur. Une élévation de pro ne porte que les hauteurs de SES appareils,
    cotées depuis le sol fini : c'est ce que dit la colonne de gauche.
  */

  // ---------------------------------------------------- baies et retours
  // Le caisson d'un galandage, en tireté dans le mur, celui de la porte d'à côté aussi : on n'y perce pas.
  for (const q of caissonsDuMur(face, wall, solY, walls, ctx.openings)) {
    d.dashedPath([[q.de, q.y0], [q.de, q.y1], [q.a, q.y1], [q.a, q.y0], [q.de, q.y0]].map(([x, y]) => ({ x: px(x), y: py(y) })), 0.7, SKY, [3, 2]);
    if ((q.a - q.de) * scale > 42) d.text('CAISSON', px((q.de + q.a) / 2), py(q.y1) - 11, 6, SKY, { align: 'center' });
  }
  for (const t of trous) {
    const xa = faceXofT(face, t.t0);
    const xb = faceXofT(face, t.t1);
    const gx = Math.min(xa, xb);
    const larg = Math.abs(xb - xa);
    if (estRond(t.seg)) {
      // Un hublot est rond, y compris vu de face.
      const [cx, cy] = [px(gx + larg / 2), py((t.y0 + t.y1) / 2)];
      d.poly(
        Array.from({ length: 32 }, (_, i) => ({
          x: cx + Math.cos((i / 16) * Math.PI) * (larg / 2) * scale,
          y: cy + Math.sin((i / 16) * Math.PI) * ((t.y1 - t.y0) / 2) * scale,
        })),
        '#EAF2FA',
        SKY,
        1,
      );
    } else {
      d.rect(px(gx), py(t.y0), larg * scale, (t.y1 - t.y0) * scale, '#EAF2FA', SKY, 1);
      // Ses panneaux, ses vantaux : autant que sur le plan.
      // Le trait s'arrête au-dessus des cotes écrites dans la baie.
      const pied = py(t.y0) + (larg * scale > 40 && t.y0 < 0.15 ? 18 : 0);
      for (const k of jointsDeFace(t.seg)) d.line(px(gx + larg * k), pied, px(gx + larg * k), py(t.y1), 0.7, SKY);
    }
    /*
      LE COFFRE DE VOLET, au-dessus de sa baie — la zone où l'on ne perce
      pas. Le scan ne le voit pas ; déclaré à la main, il s'imprime comme
      il s'affiche : hachuré, ambre, coté.
    */
    const coffre = empriseDuCoffre(t.seg, gx, solY);
    if (coffre) {
      const hc = (coffre.y1 - coffre.y0) * scale;
      d.rect(
        px(coffre.x0),
        py(coffre.y0),
        (coffre.x1 - coffre.x0) * scale,
        hc,
        '#FDF3E2',
        AMBER,
        1,
      );
      if (larg * scale > 60 && hc > 9) {
        d.text(
          `COFFRE ${Math.round((t.seg.coffre ?? 0) * 100)}`,
          px(coffre.x0 + (coffre.x1 - coffre.x0) / 2),
          py(coffre.y0) + hc / 2 - 2.5,
          6.5,
          AMBER,
          { bold: true },
        );
      }
    }
    if (larg * scale > 40) {
      // Le nom du carnet : « Porte-fenêtre » pour une baie qui part du sol,
      // « Porte à galandage » pour ce qu'on a choisi au catalogue.
      const nom = nomSurLeMur(t.seg, t.y0);
      /*
        PLUS LONG QUE SA BAIE, IL PASSE SUR DEUX LIGNES : « Fenêtre à un
        battant », deux fois côte à côte, s'écrivait d'une fenêtre sur l'autre.
      */
      const lignes = largeurDuTexte(nom, 7, true) > larg * scale + 8 ? wrapText(nom, 7, larg * scale + 8, true) : [nom];
      // Au-dessus du COFFRE quand il y en a un : posé sur le linteau, le
      // nom de la baie tombait en plein dans le bandeau ambre. Un appareil au
      // linteau, sur cette face ou l'autre : plus haut, sinon dans la baie.
      const cx = px(gx + larg / 2);
      const linteau = py(t.y1 + (t.seg.coffre ?? 0)) + 5;
      const casesDuNom = (bas: number) => lignes.map((l, i) => caseDuMot(cx, bas + (lignes.length - 1 - i) * 8, l, 7, true));
      const plusHaut = [0, 4, 8, 12, 16, 20].map((k) => linteau + k).filter((y) => y === linteau || y + lignes.length * 8 < py(H));
      const dansLaBaie = [12, 20, 28].map((k) => py(t.y1) - k - (lignes.length - 1) * 8);
      const yNom = [...plusHaut, ...dansLaBaie].find((y) => casesDuNom(y).every(estLibre)) ?? linteau;
      casesDuNom(yNom).forEach((b, i) => {
        if (yNom < py(t.y1)) d.rect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, '#EAF2FA', null);
        d.text(lignes[i], cx, yNom + (lignes.length - 1 - i) * 8, 7, SKY, { bold: true });
      });
      // Dans la baie quand elle part du sol : dessous, le chiffre tombait
      // dans les hachures du sol (revues du dossier). Une prise sous la
      // fenêtre, ou au dos : la taille descend, sinon entre dans la baie.
      const taille = `${Math.round(larg * 100)} × ${Math.round((t.y1 - t.y0) * 100)}`;
      const auSol = t.y0 < 0.15;
      const parDedans = [8, 18, 28, 38].map((k) => py(t.y0) + k).filter((y) => y + 8 < py(t.y1));
      const dessous = [11, 15, 20, 26, 32].map((k) => py(t.y0) - k).filter((y) => y > py(0) + 3);
      const essais = auSol ? parDedans : [...dessous, ...parDedans];
      const yTaille = essais.find((y) => estLibre(caseDuMot(cx, y, taille, 6.5))) ?? (auSol ? py(t.y0) + 8 : py(t.y0) - 11);
      const bt = caseDuMot(cx, yTaille, taille, 6.5);
      if (yTaille > py(t.y0) + 8 || (!auSol && yTaille > py(t.y0))) d.rect(bt.x0, bt.y0, bt.x1 - bt.x0, bt.y1 - bt.y0, '#EAF2FA', null);
      d.text(taille, cx, yTaille, 6.5, SKY);
      occupees.push(...casesDuNom(yNom), bt);
      // La baie elle-même : un nom de meuble ne s'écrit pas dans la vitre.
      occupees.push({ x0: px(gx), x1: px(gx + larg), y0: py(t.y0), y1: py(t.y1) });
      /*
        L'ALLÈGE, COTÉE DU SOL AU REPOS DE LA BAIE.

        « 120 × 110 » dit la taille de la fenêtre, pas où elle commence —
        c'est pourtant la hauteur d'allège qui décide d'une prise sous
        fenêtre ou d'un convecteur, et il fallait la mesurer à la règle.
        Sur le jambage gauche, pour laisser le centre à l'étiquette de
        taille ; rien pour une porte, son allège est le sol.
      */
      if (t.y0 > 0.02) {
        const xa2 = px(gx) + 8;
        d.line(xa2, py(0), xa2, py(t.y0), 0.6, SKY);
        for (const yTick of [0, t.y0]) {
          d.line(xa2 - 3, py(yTick), xa2 + 3, py(yTick), 1, SKY);
        }
        const auMilieu = (py(0) + py(t.y0)) / 2;
        const ym =
          [0, 8, -8, 16, -16, 24, -24, 32, -32]
            .map((k) => auMilieu + k)
            .find((y) => y > py(0) + 9 && y < py(t.y0) - 9 && estLibre({ x0: xa2 - 9, x1: xa2 + 9, y0: y - 9, y1: y + 9 })) ?? auMilieu;
        d.circle(xa2, ym, 8, '#FFFFFF');
        occupees.push({ x0: xa2 - 9, x1: xa2 + 9, y0: ym - 9, y1: ym + 9 });
        occupees.push({ x0: xa2 - 2, x1: xa2 + 2, y0: py(0), y1: py(t.y0) });
        d.text(`${Math.round(t.y0 * 100)}`, xa2, ym - 2.5, 7, SKY, {
          bold: true,
        });
      }
    }
  }

  /*
    ET CE QUI EST POSÉ DE L'AUTRE CÔTÉ, en clair.

    Un mur a deux faces, et l'on ne perce pas dos à dos : une prise de la
    chambre tombant au même endroit qu'une prise du séjour, ce sont deux
    boîtes qui se rencontrent dans la cloison. L'écran garde donc les
    appareils de l'autre face en fantôme ; la feuille imprimée les jetait
    purement et simplement.
  */
  /*
    À l'encre des appareils, éclaircie de moitié seulement : à 62 % vers le
    blanc, elle disparaissait à l'impression (revue « dessins »).
  */
  const ENCRE_DOS = mixHex(ENCRE_ELEC, '#FFFFFF', 0.5);
  for (const f of dos) {
    const x = faceX(face, f.along);
    drawSymbol(d, assemblySymbol(f.kind), px(x), py(f.height), 0.62, ENCRE_DOS, 0.7);
  }

  for (const { m, haut, bas, larg } of etiquettesMeubles) {
    // Le même nom que sur le plan (voir `avecSonNom`) : « Douche à l'italienne »,
    // pas « Baignoire » (revue « Marc ») ; et un évier de salle d'eau est un lavabo.
    const nom = nomDuMeuble(m);
    const cm = `h ${Math.round(m.top * 100)} cm`;
    const place = Math.max(0, larg - 6);
    // Une ligne si tout tient ; sinon le nom (abrégé au besoin) sur la
    // hauteur ; sinon la hauteur seule. La première qui trouve une place
    // libre — hors des baies, de leurs cotes et des autres noms — l'emporte.
    /*
      LE NOM EN ENTIER AVANT LE NOM ABRÉGÉ — peaufinage EXPORTS : « Fauteuil… »
      sur un meuble étroit, alors que « Fauteuil de / bureau » tenait sur deux
      lignes. Le nom se coupe aux espaces quand la hauteur du meuble le permet
      ; il ne s'abrège qu'ensuite.
    */
    /*
      ET PLUS PETIT, PUIS DEBOUT, AVANT D'ÊTRE ABRÉGÉ : « Réfrigér… », « Table… »
      au chevet, et rien du tout sur une plante ou un chauffe-serviettes. Un nom
      qu'on ne peut pas lire en entier ne nomme rien.
    */
    type Etiquette = { lignes: string[]; taille: number; debout?: boolean };
    const enLarge = (taille: number): Etiquette[] => {
      const coupe = wrapText(nom, taille, place);
      return [
        [`${nom} · ${cm}`],
        [nom, cm],
        ...(coupe.length >= 2 && coupe.length <= 3 ? [[...coupe, cm]] : []),
      ].map((lignes) => ({ lignes, taille }));
    };
    const tient = ({ lignes, taille, debout }: Etiquette) => {
      const long = Math.max(...lignes.map((l) => largeurDuTexte(l, taille)));
      const vertical = (haut - bas) * scale;
      if (debout) return larg >= lignes.length * (taille + 2) + 1 && long <= vertical - 8;
      return long <= place && (lignes.length === 1 || vertical >= lignes.length * (taille + 2) + 8) && lignes[0].length >= 2;
    };
    const entieres: Etiquette[] = [
      ...enLarge(7),
      ...enLarge(6.2),
      ...enLarge(5.6),
      ...[7, 6.2, 5.6].flatMap((taille) => {
        const coupe = wrapText(nom, taille, (haut - bas) * scale - 8);
        return [[`${nom} · ${cm}`], [nom, cm], [...coupe, cm], [nom], coupe].map((lignes) => ({ lignes, taille, debout: true }));
      }),
    ].filter(tient);
    // « h 55 cm » sans nom ne nomme rien : à l'étroit, c'est la hauteur qui s'en va (chevet sous deux prises).
    const seuls: Etiquette[] = [7, 6.2, 5.6].flatMap((taille) => {
      // Plus étroit que le meuble aussi : une porte ou une prise en prend la moitié.
      const coupes = [1, 0.55].map((part) => wrapText(nom, taille, place * part)).filter((l) => l.length >= 2 && l.length <= 3);
      return [[nom], ...coupes].map((lignes) => ({ lignes, taille }));
    });
    const abregees: Etiquette[] = [...seuls, ...[[fitText(nom, 7, place), cm], [cm]].map((lignes) => ({ lignes, taille: 7 }))].filter((o) => o.lignes[0].length >= 2 && tient(o));
    let pose: (Etiquette & { cx: number; y: number; w: number; h: number }) | null = null;
    /*
      ET SANS COUPER LA SILHOUETTE D'UN AUTRE MEUBLE — peaufinage EXPORTS :
      « Bureau · h 75 cm » était barré par le contour du fauteuil posé devant.
      Une place libre de toute autre silhouette est cherchée d'abord ; à
      défaut, la première place libre de texte, comme avant.
    */
    const AIR = 2;
    const coupeUneSilhouette = (x0: number, x1: number, y0: number, y1: number) =>
      silhouettes.some(
        (q) =>
          q.m !== m &&
          x0 - AIR < q.x1 &&
          x1 + AIR > q.x0 &&
          y0 < q.y1 &&
          y1 > q.y0 &&
          // Seul un BORD qui traverse le texte gêne, ou le touche : un meuble qui l'englobe entier, non.
          !(q.x0 <= x0 - AIR && q.x1 >= x1 + AIR && q.y0 <= y0 && q.y1 >= y1),
      );
    for (const [options, strict] of [[entieres, true], [entieres, false], [abregees, true], [abregees, false]] as const) {
    for (const { lignes, taille, debout } of options) {
      const long = Math.max(...lignes.map((l) => largeurDuTexte(l, taille)));
      const epais = lignes.length * (taille + 2);
      const [w, h] = debout ? [epais, long] : [long, epais];
      const dansLeMur = (x: number) => Math.min(px(face.len) - w / 2 - 2, Math.max(px(0) + w / 2 + 2, x));
      const cxs = [px((m.from + m.to) / 2), px(m.from) + w / 2 + 3, px(m.to) - w / 2 - 3]
        .filter((x) => x - w / 2 >= px(m.from) - 0.5 && x + w / 2 <= px(m.to) + 0.5)
        .map(dansLeMur);
      const pied = py(bas) + 4 + h - (taille + 2);
      // En haut, en bas, puis toute la hauteur : un appareil au milieu du meuble laisse souvent une place au-dessus ou au-dessous.
      const ys = [py(haut) - 11, pied, py(haut) - 22];
      for (let v = py(haut) - 28; v > pied; v -= 6) ys.push(v);
      // Enfin juste au-dessus et au-dessous de ce qui occupe déjà le meuble : entre deux prises et leur cote.
      for (const o of occupees) if (o.x1 > px(m.from) && o.x0 < px(m.to) && o.y1 > py(bas) && o.y0 < py(haut)) ys.push(o.y1 + h - taille - 1.8, o.y0 - taille - 0.2);
      for (const y of ys) {
        if (y - h + taille + 2 < py(bas) + 1 || y + taille > py(haut)) continue;
        const cx = cxs.find(
          (x) =>
            !occupees.some((o) => x - w / 2 < o.x1 && x + w / 2 > o.x0 && y - h + taille + 2 < o.y1 && y + taille > o.y0) &&
            (!strict || !coupeUneSilhouette(x - w / 2, x + w / 2, y - h + taille + 2, y + taille)),
        );
        if (cx !== undefined) {
          pose = { cx, y, lignes, taille, debout, w, h };
          break;
        }
      }
      if (pose) break;
    }
    if (pose) break;
    }
    if (!pose) continue;
    const { lignes, taille, debout, w, h, cx, y } = pose;
    lignes.forEach((l, i) => {
      // Debout, il se lit de bas en haut, comme la hauteur du mur.
      if (debout) d.text(l, cx + (i - (lignes.length - 1) / 2) * (taille + 2) + taille * 0.35, y + taille + 2 - h / 2, taille, GREY, { angle: 90 });
      else d.text(l, cx, y - i * (taille + 2), taille, GREY);
    });
    occupees.push({ x0: pose.cx - w / 2 - 2, x1: pose.cx + w / 2 + 2, y0: pose.y - h + taille, y1: pose.y + taille + 1 });
  }

  if (retours.length > 1) {
    for (const r of retours) {
      const m = (r.x0 + r.x1) / 2;
      const yr = yRetours;
      d.line(px(r.x0) + 1, yr, px(r.x1) - 1, yr, 0.8, GREY);
      for (const x of [r.x0, r.x1]) d.line(px(x), yr - 3, px(x), yr + 3, 1, GREY);
      // Plus de tireté vertical au milieu du trumeau : il se lisait comme
      // l'axe d'un appareil (revues du dossier).
      d.circle(px(m), yr, 8.5, '#FFFFFF');
      // Arrondi AU CUMUL : chaque morceau arrondi pour lui-même, la chaîne
      // ne faisait plus la longueur du mur (97 + 83 + 164 = 344 pour 343).
      d.text(`${enCm(r.x1) - enCm(r.x0)}`, px(m), yr - 2.5, 7, GREY, {
        bold: true,
      });
    }
  }

  // -------------------------------------------------------- la longueur
  const yCote = py(H) + 22;
  d.line(px(0), yCote, px(face.len), yCote, 0.8, INK);
  for (const x of [0, face.len]) {
    d.line(px(x), yCote - 4, px(x), yCote + 4, 1.2, INK);
  }
  {
    /*
      UN FOND À LA LARGEUR DU TEXTE — revues « dessins » et « typographie » :
      le disque de quinze points était plus étroit que « 4,93 m » en gras de
      10, et le trait de cote touchait le 4 et le m.
    */
    const texteLong = `${face.len.toFixed(2).replace('.', ',')} m`;
    const lt = largeurDuTexte(texteLong, 10, true) + 10;
    d.rect(px(face.len / 2) - lt / 2, yCote - 6, lt, 12, '#FFFFFF', null);
    d.text(texteLong, px(face.len / 2), yCote - 3.5, 10, INK, { bold: true });
  }
  /*
    LA HAUTEUR SOUS PLAFOND, DEBOUT À DROITE.

    Elle était à gauche, à mi-hauteur du mur — exactement là où les cotes
    d'appareils posent leurs pastilles. Un interrupteur à 1,10 m dans un mur
    de 2,50 m tombe à mi-hauteur : on lisait « 110 » et « 2,50 m » l'un sur
    l'autre. La droite du dessin, elle, est vide — les retours sont en haut,
    la longueur en bas, les hauteurs à gauche.
  */
  d.text(
    `H ${H.toFixed(2).replace('.', ',')} m`,
    px(face.len) + 18,
    py(H / 2),
    8,
    GREY,
    { angle: 90 },
  );

  // ------------------------------------------------------- l'appareillage

  /**
   * LES HAUTEURS, à gauche, sur autant de colonnes qu'il faut.
   *
   * Deux appareils à 22 et 25 cm écrivaient leurs nombres au même
   * endroit : on lisait « 25 » par-dessus un « 22 » à moitié effacé.
   * Quand deux cotes se touchent, la seconde recule d'une colonne.
   */
  /*
    UNE HAUTEUR, UNE PASTILLE. Trois prises à 25 cm écrivaient « 25 » trois
    fois, en colonnes qui reculaient vers la gauche : l'anti-collision est
    fait pour des hauteurs VOISINES, pas identiques. On regroupe donc au
    centimètre, et le fil de rappel court jusqu'à l'appareil le plus loin.
  */
  const parCote = new Map<number, number>();
  for (const { f, x } of poses) {
    const cm = Math.round(f.height * 100);
    parCote.set(cm, Math.max(parCote.get(cm) ?? -Infinity, x));
  }
  const hauteurs = [...parCote.entries()].sort((a, b) => a[0] - b[0]);
  let hPrec = -Infinity;
  let colonne = 0;
  for (const [cm, xMax] of hauteurs) {
    const y = py(cm / 100);
    colonne = y - hPrec < 12 ? colonne + 1 : 0;
    if (colonne > 2) colonne = 0;
    hPrec = y;
    const lx = px(0) - 22 - colonne * 26;
    // Le fil passe SOUS les disques et les sigles : tracé après eux, il barrait « 20 A ».
    d.dashedPath(
      [
        { x: lx + 11, y },
        { x: px(xMax) - 10, y },
      ],
      0.5,
      '#B9C2CE',
      [2, 3],
    );
    d.circle(lx, y, 9, '#FFFFFF');
    d.text(`${cm}`, lx, y - 2.5, 7, INK, { bold: true });
  }

  /**
   * LES DISQUES D'ABORD, LES SYMBOLES ENSUITE.
   *
   * Chaque appareil se pose sur un disque blanc pour rester lisible sur une
   * baie. Dessinés appareil par appareil, le disque du second effaçait le
   * symbole du premier : une RJ45 à 3 cm d'une prise, et il ne restait
   * qu'une moitié de dessin. En deux passes, un disque ne peut plus rien
   * recouvrir d'autre que le mur.
   */
  /*
    UNE GRAPPE, UNE PLAQUE — revues « dessins » et « typographie » : deux
    prises triples à 110 cm donnaient six arcs entremêlés, impossibles à
    compter. Des appareils dont les symboles se toucheraient se dessinent
    comme ce qu'on pose : un cadre, UN symbole, et leur nombre de postes
    (« ×6 »). Et une seule encre, celle du plan : orange, bleu et violet ne
    se distinguaient plus une fois photocopiés.
  */
  for (const g of grappes) {
    d.circle(px(g.cx), py(g.cy), g.membres.length > 1 ? 6 : 9, '#FFFFFF');
  }
  for (const g of grappes) {
    const f = g.membres[0].f;
    const encreApp = FIXTURES[f.kind].teintePropre ?? ENCRE_ELEC;
    const cx = px(g.cx);
    const cy = py(g.cy);
    if (g.membres.length > 1) {
      // Le trait de plaque commune, comme le cadre d'un ensemble (0,95 pt).
      d.poly(rectArrondi(cx - g.demiLarg, cy - 8, g.demiLarg * 2, 16, 2), '#FFFFFF', encreApp, 0.95);
    }
    // Une grappe montre UN poste : le nombre est dans l'étiquette.
    const kindDessine = g.membres.length > 1 ? (postsOf(f.kind)[0] ?? f.kind) : f.kind;
    drawSymbol(d, assemblySymbol(kindDessine), cx, cy, 0.62, encreApp, 1);
    const sigle = placeDuSigle.get(g);
    if (g.etiquette && sigle) {
      // Un fond, comme sous une cote : le montant d'un meuble traversait « 32 A ».
      d.rect(sigle.b.x0, sigle.b.y0, sigle.b.x1 - sigle.b.x0, sigle.b.y1 - sigle.b.y0, '#FFFFFF', null);
      d.text(g.etiquette, sigle.x, sigle.y, 6.5, encreApp, { align: sigle.align, bold: true });
    }
  }

  /*
    LA PLAQUE COMMUNE D'UN ENSEMBLE — un cadre autour des postes réunis.

    C'est ce qu'on visse, et ça se voit sur le mur : deux mécanismes sous
    une seule plaque, ce n'est pas la même fourniture ni la même boîte que
    deux appareils voisins. L'écran l'encadre ; le papier ne le disait pas,
    et rien ne distinguait un ensemble de deux appareils côte à côte.
  */
  for (const g of new Set(poses.map((p) => p.f.group).filter(Boolean))) {
    const lot = poses.filter((p) => p.f.group === g);
    if (lot.length < 2) continue;
    // Déjà dessinée en grappe, sous un seul cadre.
    if (grappes.some((gr) => lot.every((p) => gr.membres.includes(p)))) continue;
    const xs = lot.map((p) => p.x);
    const ys = lot.map((p) => p.f.height);
    const larg = Math.max(...lot.map((p) => FIXTURES[p.f.kind].w));
    const haut = Math.max(...lot.map((p) => FIXTURES[p.f.kind].h));
    const gx0 = Math.min(...xs) - larg / 2;
    const gx1 = Math.max(...xs) + larg / 2;
    const gy0 = Math.min(...ys) - haut / 2;
    const gy1 = Math.max(...ys) + haut / 2;
    d.rect(
      px(gx0) - 3,
      py(gy0) - 3,
      (gx1 - gx0) * scale + 6,
      (gy1 - gy0) * scale + 6,
      null,
      GREY_LIGHT,
      0.95,
    );
  }

  /**
   * LA CHAÎNE DE COTES DU BAS — des segments, pas des rayons.
   *
   * Chaque appareil traçait sa distance depuis le bord gauche : quatre
   * appareils, quatre traits partant du même point, empilés sur deux rangs
   * et se traversant l'un l'autre — le nombre d'un trait tombait sur le
   * trait du suivant. Un dessinateur cote AUTREMENT : bord → premier
   * appareil → suivant → … → bord. C'est aussi ce qu'on fait au mètre, et
   * plus rien ne se croise.
   */
  const yb = py(0) - 20;
  const bornes = [0, ...poses.map((p) => p.x), face.len];
  for (const { x } of poses) {
    d.dashedPath(
      [
        { x: px(x), y: py(0) },
        { x: px(x), y: yb + 5 },
      ],
      0.5,
      '#B9C2CE',
      [2, 3],
    );
  }
  d.line(px(0), yb, px(face.len), yb, 0.6, GREY);
  for (const b of bornes) d.line(px(b), yb - 4, px(b), yb + 4, 1, GREY);
  let etage = 0;
  for (let i = 0; i < bornes.length - 1; i++) {
    const larg = bornes[i + 1] - bornes[i];
    if (larg < 0.02) continue;
    const m = (bornes[i] + bornes[i + 1]) / 2;
    // Un segment trop étroit pour son nombre l'écrit un cran plus bas,
    // avec un trait de rappel : mieux vaut décaler que superposer.
    const tient = larg * scale > 26;
    etage = tient ? 0 : etage === 0 ? 1 : 0;
    const yv = yb - etage * 13;
    // Un vrai trait de rappel : à 0,5 pt gris clair, on ne voyait plus à
    // quel segment appartenait le chiffre décalé (revue « dessins »).
    if (!tient) d.line(px(m), yb - 3, px(m), yv + 6, 0.6, GREY);
    d.circle(px(m), yv, 9, '#FFFFFF');
    // Arrondi au cumul : la chaîne fait la longueur du mur, au centimètre.
    d.text(`${enCm(bornes[i + 1]) - enCm(bornes[i])}`, px(m), yv - 2.5, 7, GREY, { bold: true });
  }

  // Un dossier sans électricité n'a pas à le dire, sur chaque feuille, au
  // milieu des baies et des meubles (revue « Thomas »).
  /*
    SOUS LA CHAÎNE DE COTES, ET SEULEMENT SI ELLE TIENT — revues
    « électricien » et des exports : écrite à mi-hauteur du mur, la mention
    tombait dans la fenêtre, et sortait du dessin sur un trumeau étroit.
    Sous la cote de longueur (son rond descend à 9 points sous la ligne),
    rien ne l'attend ; plus large que le mur, elle se tait.
  */
  const aucun = 'Aucun appareil sur ce mur.';
  if (poses.length === 0 && !sansElec && fitText(aucun, 8, face.len * scale) === aucun) {
    d.text(aucun, px(face.len / 2), yb - 20, 8, GREY);
  }

  // ------------------------------------------------------------ la photo
  /*
    PLUSIEURS VIGNETTES, CHACUNE LÉGENDÉE — relevé du patron.

    Le dossier n'en gardait qu'une par mur. Sur un mur percé, le pan de
    gauche et le tableau de droite sont deux chantiers : on photographie
    l'un sans l'autre, et la feuille doit dire lequel on regarde. La
    punaise (`along`) porte cette réponse, et le retour se déduit d'elle.
  */
  if (cliches.length > 0) {
    const marge = 14;
    const hMax = 150;
    // Trois vignettes de front tiennent encore la lecture ; au-delà, elles
    // deviennent des timbres. La bande n'en porte donc pas plus, et la
    // légende dit combien restent à l'app.
    const montrees = cliches.slice(0, PHOTOS_PAR_MUR);
    const reste = cliches.length - montrees.length;
    const wMax = Math.min(
      210,
      (FRAME.w - marge * (montrees.length + 1)) / montrees.length,
    );
    // Toutes à la même hauteur : des vignettes qui dansent d'un cliché à
    // l'autre donnent une bande bancale.
    const hCommune = Math.min(
      hMax,
      ...montrees.map((c) => (c.im.h * wMax) / c.im.w),
    );
    const largeurs = montrees.map((c) =>
      Math.min(wMax, (c.im.w * hCommune) / c.im.h),
    );
    const totale =
      largeurs.reduce((t, w2) => t + w2, 0) + marge * (montrees.length - 1);
    let cx = FRAME.x + (FRAME.w - totale) / 2;
    const pyp = BAS + 14;
    montrees.forEach((c, i) => {
      const pw = largeurs[i];
      d.rect(cx - 3, pyp - 3, pw + 6, hCommune + 6, '#FFFFFF', '#D6DBE3', 0.8);
      d.image(c.im.name, cx, pyp, pw, hCommune);
      /*
        LA LÉGENDE NOMME LE PAN. `retourALaCote` rend 0 pour un mur d'un
        seul tenant : on écrit alors la mention d'autrefois, qui suffit.
      */
      const n =
        c.along === undefined
          ? 0
          : retourALaCote(retours, faceX(face, c.along));
      const legende =
        n > 0
          ? `Retour ${n}`
          : montrees.length > 1
          ? `Photo ${i + 1}`
          : 'Photo de repérage';
      d.text(
        i === montrees.length - 1 && reste > 0
          ? `${legende} · +${reste}`
          : legende,
        cx + pw / 2,
        pyp + hCommune + 9,
        7,
        GREY_LIGHT,
      );
      cx += pw + marge;
    });
  }

  /*
    UNE MINI-LÉGENDE DES SYMBOLES DE CETTE FACE — revue « dessins » : aucune
    élévation n'avait de légende, et la feuille se photocopie seule. Elle se
    pose sous le dessin, à gauche, quand la place y est (pas de photos, et
    pas de chaîne de cotes à couvrir).
  */
  const legende: LegendLine[] = [];
  if (cliches.length === 0 && (poses.length > 0 || dos.length > 0)) {
    const kindsMontres = [
      ...new Set(grappes.map((g) => (g.membres.length > 1 ? postsOf(g.membres[0].f.kind)[0] ?? g.membres[0].f.kind : g.membres[0].f.kind))),
    ];
    const lignes: LegendLine[] = kindsMontres.map((k) => ({
      texte: FIXTURES[k].label,
      symbole: { paths: assemblySymbol(k), color: FIXTURES[k].teintePropre ?? ENCRE_ELEC },
    }));
    if (grappes.some((g) => g.membres.length > 1)) {
      lignes.push({ texte: 'Appareils sous une même plaque, et leurs postes', echantillon: { texte: '×3', couleur: ENCRE_ELEC } });
    }
    if (dos.length > 0) {
      lignes.push({
        texte: 'Appareil de l’autre face (ne pas percer dos à dos)',
        symbole: { paths: assemblySymbol(dos[0].kind), color: ENCRE_DOS },
      });
    }
    legende.push(...lignes);
    const parColonne = 5;
    const colonnes: LegendSection[][] = [];
    for (let i = 0; i < lignes.length; i += parColonne) {
      colonnes.push([{ titre: i === 0 ? 'SUR CETTE FACE' : ' ', teinte: ENCRE_ELEC, lignes: lignes.slice(i, i + parColonne) }]);
    }
    const rangs = Math.min(parColonne, lignes.length) + 1;
    const hautLegende = rangs * CADRE_LIGNE + CADRE_MARGE * 2;
    const basDuDessin = y0 - 50;
    const yLegende = cadre.bas + 4;
    // À deux sur la feuille, la légende est commune (voir `elevationsDeDeuxFaces`).
    if (!echelleImposee && yLegende + hautLegende < basDuDessin) {
      drawLegendBox(d, FRAME.x + 40, yLegende, Math.min(FRAME.w - 80, 230 * colonnes.length), colonnes);
    }
  }

  return { titre: numero ? `Mur ${numero} — ${quoi}` : `Élévation — ${quoi}`, echelle, legende };
}

/**
 * Les murs qui méritent leur feuille, dans l'ordre où on visite le
 * logement : pièce par pièce, et dans chaque pièce l'ordre du relevé.
 */
/**
 * LES MURS DU DOSSIER, DANS L'ORDRE OÙ ON LES LIT.
 *
 * Pièce par pièce, et dans l'ordre du relevé à l'intérieur de chacune :
 * c'est l'ordre dans lequel on fait le tour d'un logement, et celui des
 * feuilles d'élévation.
 *
 * Les murs de moins de 30 cm en sont écartés — un tableau de fenêtre, un
 * bout de refend : rien qu'on désigne, et rien où poser une pastille. Un
 * garde-corps non plus : rien ne s'y pose.
 */
function wallsInOrder(ctx: SheetContext): WallSeg[] {
  const ordre = new Map((ctx.rooms ?? []).map((r, i) => [r.id, i]));
  return ctx.walls
    .filter((w) => w.type === 'wall' && segLength(w) > 0.3 && !estGardeCorps(w))
    .map((w, i) => ({ w, i, r: ordre.get(roomOf(w) ?? '') ?? 999 }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((e) => e.w);
}

/**
 * LE NUMÉRO DE CHAQUE MUR — le seul repère qui traverse le dossier.
 *
 * Les élévations ne couvrent plus que les murs équipés : « Élévation —
 * Séjour, nord » ne suffit donc plus à retrouver DE QUEL pan il s'agit,
 * puisque rien, sur le plan, ne le désignait. Le numéro fait ce lien, et
 * il est le même partout : sur la pastille du plan, dans le titre de la
 * feuille, dans le renvoi des cotes.
 *
 * Il numérote TOUS les murs, équipés ou non : une numérotation qui sauterait
 * les murs nus renverrait, sur le plan, à des numéros absents des feuilles —
 * et personne ne saurait si le mur 5 manque parce qu'il est nu ou parce que
 * la feuille s'est perdue.
 */
function wallNumbers(ctx: SheetContext): Map<string, number> {
  if (ctx.numerosDesMurs) return ctx.numerosDesMurs;
  const retenus = ctx.mursNumerotes ? new Set(ctx.mursNumerotes) : null;
  return new Map(
    wallsInOrder(ctx)
      .filter((w) => !retenus || retenus.has(w.id))
      .map((w, i) => [w.id, i + 1]),
  );
}

/**
 * Où poser la pastille : au milieu du plus long RETOUR de maçonnerie.
 *
 * Au milieu du mur tout court, elle tombe en plein sur la porte dès que la
 * baie est centrée — c'est-à-dire souvent. Le plus long tronçon plein est
 * toujours du mur, et c'est là qu'il y a la place.
 */
/**
 * LE NUMÉRO D'UN MUR, ÉCRIT DANS SA MAÇONNERIE.
 *
 * Relevé du patron : « les numéros de mur sur le plan PDF sont trop
 * imposants ; il faut placer un petit numéro sur le mur, sans contour rond.
 * Il doit être léger mais visible. » C'était une pastille blanche cerclée
 * d'encre, de quatorze points de large : sur un T3, une dizaine de ronds
 * blancs posés sur le poché, plus visibles que les cotes.
 *
 * Il s'écrit maintenant EN RÉSERVE dans le poché — blanc, maigre, à la
 * taille que l'épaisseur du mur permet, jamais plus de six points. Rien
 * autour : le noir du mur suffit à le détacher.
 *
 * Et quand le mur, à l'échelle de la feuille, est trop mince pour le loger
 * (un grand logement sur un A4), le chiffre ne déborde pas en blanc sur du
 * blanc : il se pose juste à côté du mur, côté logement, en gris.
 */
const NUMERO_MAX = 6.5;
/*
  LISIBLE IMPRIMÉ — revues « dessins » et « typographie » : 4,4 pt en blanc
  sur une cloison gris clair, les numéros 13, 14, 16 disparaissaient à
  l'impression. Le chiffre ne descend plus sous 5,5 pt dans le mur ; à côté
  du mur, il s'écrit à 6,5 pt, à l'encre du texte.
*/
const NUMERO_MIN = 5.5;
const NUMERO_A_COTE = 6.5;
const GRIS_NUMERO = INK;

/** Le milieu du logement : c'est de ce côté qu'un numéro sorti du mur se pose. */
function centreDesMurs(walls: WallSeg[]): { x: number; z: number } {
  if (walls.length === 0) return { x: 0, z: 0 };
  let x = 0;
  let z = 0;
  for (const w of walls) {
    x += (w.a.x + w.b.x) / 2;
    z += (w.a.z + w.b.z) / 2;
  }
  return { x: x / walls.length, z: z / walls.length };
}

/** Dans le poché ? Pair-impair, comme le remplissage. */
function dansLePoche(p: { x: number; z: number }, contours: { x: number; z: number }[][]): boolean {
  let n = 0;
  for (const c of contours) {
    let dedans = false;
    for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
      const a = c[i];
      const b = c[j];
      if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) {
        dedans = !dedans;
      }
    }
    if (dedans) n++;
  }
  return n % 2 === 1;
}

/**
 * LE MILIEU DE LA MAÇONNERIE, en travers du mur — relevé du patron : « il
 * faut centrer les numéros sur la largeur du mur pour bien les lire ».
 *
 * L'axe d'un mur n'est pas le milieu de son poché : une façade s'épaissit
 * vers le dehors (`SUREPAISSEUR_FACADE`), et le chiffre posé sur l'axe
 * frôlait la face intérieure. On sort donc du poché des deux côtés, à partir
 * de l'axe, et l'on se pose au milieu des deux sorties — quelle que soit
 * l'épaisseur, façade ou refend.
 */
function milieuDuPoche(
  p: { x: number; z: number },
  n: { x: number; z: number },
  contours: { x: number; z: number }[][],
  defaut: number,
): { centre: { x: number; z: number }; epaisseur: number } {
  if (!dansLePoche(p, contours)) {
    /*
      LE TRAIT D'UN MUR SCANNÉ EST SUR LE BORD DU POCHÉ — c'est sa face, et
      la maçonnerie part d'un seul côté (voir `facesDesMurs`). On entre
      donc dans le mur du côté où il est, d'un pas de quatre millimètres.
    */
    let dedans: { x: number; z: number } | null = null;
    for (let k = 0.004; !dedans && k <= defaut; k += 0.004) {
      for (const s of [1, -1]) {
        const q = { x: p.x + n.x * s * k, z: p.z + n.z * s * k };
        if (dansLePoche(q, contours)) {
          dedans = q;
          break;
        }
      }
    }
    if (!dedans) return { centre: p, epaisseur: defaut };
    p = dedans;
  }
  const dedans = (s: number, k: number) => dansLePoche({ x: p.x + n.x * s * k, z: p.z + n.z * s * k }, contours);
  const sortie = (s: number) => {
    let k = 0;
    while (k < 0.6 && dedans(s, k)) k += 0.004;
    if (k === 0 || k >= 0.6) return k;
    // Le bord se cherche ensuite à la dichotomie : le pas de quatre
    // millimètres décentrait le numéro d'un demi-point.
    let lo = k - 0.004;
    let hi = k;
    for (let i = 0; i < 12; i++) {
      const mi = (lo + hi) / 2;
      if (dedans(s, mi)) lo = mi;
      else hi = mi;
    }
    return (lo + hi) / 2;
  };
  const plus = sortie(1);
  const moins = sortie(-1);
  const decale = (plus - moins) / 2;
  return {
    centre: { x: p.x + n.x * decale, z: p.z + n.z * decale },
    epaisseur: plus + moins,
  };
}

export function placeDuNumero(
  w: WallSeg,
  openings: WallSeg[],
  n: number,
  scale: number,
  px: (p: { x: number; z: number }) => Pt,
  centre: { x: number; z: number },
  contours: { x: number; z: number }[][] = [],
  encre?: CarteDEncre,
  libre?: (b: Boite) => boolean,
): { x: number; y: number; taille: number; couleur: string; boite: Boite } {
  const tag = wallTagAt(w, openings);
  const chiffres = String(n).length;
  // Helvetica : un chiffre fait 0,556 em de large, 0,72 em de haut.
  const large = (t: number) => 0.556 * chiffres * t;
  const haut = (t: number) => 0.72 * t;
  const pa = px(w.a);
  const pb = px(w.b);
  const debout = Math.abs(pb.y - pa.y) > Math.abs(pb.x - pa.x);
  // Ce que le chiffre occupe EN TRAVERS du mur : sa largeur sur un mur
  // debout, sa hauteur sur un mur couché.
  const travers = (t: number) => (debout ? large(t) : haut(t));
  const dx = w.b.x - w.a.x;
  const dz = w.b.z - w.a.z;
  const len = Math.hypot(dx, dz) || 1;
  const normale = { x: -dz / len, z: dx / len };
  const milieu = milieuDuPoche(tag, normale, contours, epaisseurDe(w));
  const epaisseur = milieu.epaisseur * scale;
  const tient = (epaisseur - 1.6) / travers(1);
  const boite = (x: number, y: number, t: number): Boite => ({
    x: x - large(t) / 2 - 0.8,
    y: y - haut(t) / 2 - 0.8,
    w: large(t) + 1.6,
    h: haut(t) + 1.6,
  });
  if (tient >= NUMERO_MIN) {
    const taille = Math.min(NUMERO_MAX, tient);
    const p = px(milieu.centre);
    // En réserve, blanc, sur le poché sombre ; à l'encre sur un fond clair
    // (cloison grise, doublage, mur à créer) : blanc sur gris clair ne se
    // lit pas une fois imprimé.
    const [r0, g0, b0] = hexRgb(renduNature(w.nature ?? 'porteur', INK, '#FFFFFF').fond);
    const clair = 0.299 * r0 + 0.587 * g0 + 0.114 * b0 > 0.5;
    return { x: p.x, y: p.y, taille, couleur: clair ? INK : '#FFFFFF', boite: boite(p.x, p.y, taille) };
  }
  /*
    TROP MINCE : À CÔTÉ DU MUR, LÀ OÙ LE PAPIER EST BLANC. Côté logement
    d'abord, au milieu du pan d'abord ; puis de part et d'autre, le long du
    mur, et de l'autre côté — la place la plus blanche de la carte gagne.
  */
  let vers = 1;
  if ((centre.x - tag.x) * normale.x + (centre.z - tag.z) * normale.z < 0) vers = -1;
  const taille = NUMERO_A_COTE;
  const ecart = milieu.epaisseur / 2 + (1.5 + travers(taille) / 2) / scale;
  const candidats: { p: Pt; cout: number }[] = [];
  const plein = wallRuns(w, openings).filter((r) => r.kind === 'mur');
  const tMilieu = (tag.x - w.a.x) * (dx / len) + (tag.z - w.a.z) * (dz / len);
  for (const cote of [vers, -vers]) {
    for (const glisse of [0, -0.25, 0.25, -0.5, 0.5, -0.8, 0.8]) {
      const t = tMilieu + glisse;
      if (t < 0.1 || t > len - 0.1) continue;
      if (plein.length > 0 && !plein.some((r) => t >= r.t0 * len && t <= r.t1 * len)) continue;
      const surAxe = { x: w.a.x + (dx / len) * t, z: w.a.z + (dz / len) * t };
      const p = px({ x: surAxe.x + normale.x * cote * ecart, z: surAxe.z + normale.z * cote * ecart });
      const b = boite(p.x, p.y, taille);
      if (libre && !libre(b)) continue;
      const tache = encre ? encre.sous(b) : 0;
      candidats.push({ p, cout: tache * 10 + Math.abs(glisse) * 4 + (cote === vers ? 0 : 3) });
    }
  }
  candidats.sort((a, b) => a.cout - b.cout);
  const p =
    candidats[0]?.p ??
    px({ x: tag.x + normale.x * vers * ecart, z: tag.z + normale.z * vers * ecart });
  return { x: p.x, y: p.y, taille, couleur: GRIS_NUMERO, boite: boite(p.x, p.y, taille) };
}

function wallTagAt(w: WallSeg, openings: WallSeg[]): { x: number; z: number } {
  const pleins = wallRuns(w, openings)
    .filter((r) => r.kind === 'mur')
    .sort((a, b) => b.length - a.length);
  const t = pleins.length > 0 ? (pleins[0].t0 + pleins[0].t1) / 2 : 0.5;
  return {
    x: w.a.x + (w.b.x - w.a.x) * t,
    z: w.a.z + (w.b.z - w.a.z) * t,
  };
}

/**
 * LES MURS QUI MÉRITENT UNE FEUILLE : ceux qui portent quelque chose.
 *
 * Quatre murs donnaient quatre feuilles, dont trois annonçaient « Aucun
 * appareil ». On feuillette du vide, et la seule feuille utile se perd au
 * milieu — dans un dossier qu'on ouvre les mains pleines de plâtre, c'est
 * le pire défaut possible.
 *
 * UN MUR PHOTOGRAPHIÉ EN EST UN AUSSI. On ne sort pas l'appareil photo
 * pour rien : un mur qu'on a pris en photo est un mur sur lequel on a
 * quelque chose à dire — un existant à montrer, une contrainte à
 * expliquer. Sa vignette disparaissait purement et simplement du dossier
 * tant qu'aucune prise n'y était posée.
 */
/**
 * UNE FEUILLE PAR FACE ÉQUIPÉE, pas par mur — relevé des quatre revues du
 * dossier : « 7 appareils sur 23 ne sont cotés nulle part ». Le mur avait
 * une feuille, vue de la pièce qui l'a relevé ; ce qui était posé de l'autre
 * côté d'une cloison n'y paraissait qu'en clair, sans cote, parfois caché
 * sous le disque de la prise de devant. Chaque face qui porte un appareil a
 * maintenant sa feuille, vue de sa pièce, cotée depuis son propre nu. Les
 * deux faces d'une cloison se suivent : on vérifie d'un coup d'œil qu'on ne
 * perce pas dos à dos.
 */
interface FaceAElever {
  wall: WallSeg;
  /** La face regardée : le côté du mur où l'on se tient. */
  cote: 1 | -1;
  /** Tenu en plusieurs traits par une pièce accolée derrière : le mur entier de sa pièce (voir `murEntier`). */
  entier?: MurEntier;
}

/** Le plan où ce mur ne fait qu'un trait : sa feuille va d'un angle de la pièce à l'autre. */
const ctxDeLaFace = (ctx: SheetContext, f: FaceAElever): SheetContext =>
  f.entier ? { ...dUnSeulTenant(ctx, f.entier), numerosDesMurs: wallNumbers(ctx) } : ctx;

function elevationWalls(
  ctx: SheetContext,
  toutes = false,
  photographies: Set<string> = new Set(),
): FaceAElever[] {
  const out: FaceAElever[] = [];
  const quads = wallQuads(ctx.walls);
  const parts = roomParts(ctx.walls, ctx.rooms);
  const vus: MurEntier[] = [];
  for (const w of wallsInOrder(ctx)) {
    const interieur = interiorSide(w, ctx.walls, ctx.rooms ?? []);
    // Une façade coupée par une pièce accolée avait une feuille par morceau.
    const entiers = ([1, -1] as const).flatMap((c) => {
      const e = murEntier(ctx.walls, parts, w.id, pieceEnFace(w, c, parts)?.roomId ?? '-');
      return e && e.cote === c && e.piece && e.ids.length > 1 ? [e] : [];
    });
    for (const e of entiers) {
      if (vus.some((v) => memeMur(v, e))) continue;
      vus.push(e);
      const plan = dUnSeulTenant(ctx, e);
      const long = wallFace(e.mur, wallQuads(plan.walls).get(e.mur.id), e.cote).len >= 0.6;
      const equipe = (plan.fixtures ?? []).some((f) => f.wallId === e.mur.id && f.side === e.cote);
      if ((toutes && long) || equipe || e.ids.some((id) => photographies.has(id))) out.push({ wall: e.mur, cote: e.cote, entier: e });
    }
    const dit = (c: 1 | -1) => entiers.some((e) => e.cote === c);
    const appareils = (ctx.fixtures ?? []).filter((f) => f.wallId === w.id);
    const devant = appareils.some((f) => f.side === interieur);
    const derriere = appareils.some((f) => f.side !== interieur);
    /*
      « TOUS LES MURS », PAS LES ÉCLATS — revue « Claire » : 33 élévations,
      dont des joues de cheminée de 0,28 m et deux murs fantômes derrière
      un pan coupé. Un mur nu de moins de 60 cm, ou qui ne borde aucune
      pièce, n'a pas sa feuille ; équipé ou photographié, si.
    */
    const borde = (ctx.rooms ?? []).some((r) => (r.wallIds ?? []).includes(w.id)) || !(ctx.rooms ?? []).some((r) => r.wallIds);
    // La longueur de la FACE, pas de l'axe : une joue de 0,53 m entre deux
    // refends de 14 cm passait le seuil par son axe (revue « structure »).
    const digne = wallFace(w, quads.get(w.id), interieur).len >= 0.6 && borde;
    if (!dit(interieur) && ((toutes && digne) || devant || (photographies.has(w.id) && entiers.length === 0))) out.push({ wall: w, cote: interieur });
    if (derriere && !dit(interieur === 1 ? -1 : 1)) out.push({ wall: w, cote: interieur === 1 ? -1 : 1 });
  }
  return out;
}

/**
 * UNE SEULE perspective par défaut.
 *
 * Le dossier en portait deux d'office, dos à dos sur la même feuille — la
 * seconde ne montrait souvent que l'envers des mêmes murs. On en imprime
 * une, en grand ; les autres angles s'ajoutent avant l'export, quand ils
 * apportent quelque chose.
 */
export const DEFAULT_PDF_VIEWS: View3DParams[] = [
  { theta: -32, tilt: 58, zoom: 1, fx: 0, fy: 0 },
];

/** Deux vues sous le même angle, au degré près : la même image. */
function memeAngle(a: View3DParams, b: View3DParams): boolean {
  return Math.abs(a.theta - b.theta) < 1 && Math.abs(a.tilt - b.tilt) < 1;
}

/**
 * UNE PERSPECTIVE, TOUTE LA PAGE.
 *
 * Deux vues se partageaient une feuille : chacune tenait dans une case de
 * 290 points, soit le tiers d'un A4. Sur un logement de quatre pièces, on
 * n'y distinguait plus une porte d'une fenêtre — et c'est justement ce
 * qu'un client regarde en premier, avant même de lire une cote.
 *
 * Chaque angle a donc sa page, et le dossier en porte autant qu'on en a
 * réglé avant l'export. Le titre les numérote : « Perspective 2 » désigne
 * quelque chose, « Vues 3D » répété quatre fois ne désigne rien.
 */
function threeDPage(
  ctx: SheetContext,
  sheet: string,
  view: View3DParams,
  showDims = true,
  rang = 1,
  combien = 1,
): string {
  const d = new Draw();
  const opts = {
    colorOpenings: ctx.colorOpenings,
    showSurfaces: ctx.showSurfaces,
    showTextures: ctx.showTextures,
    floors: ctx.floors,
    roomNames: ctx.roomNames,
    rooms: ctx.rooms,
    // Les repères d'appareillage se retirent des perspectives à la demande.
    fixtures: ctx.reperes3D === false ? [] : ctx.fixtures,
    lampes: ctx.lampes,
    showDims,
  };
  const titre = combien > 1 ? `Perspective ${rang}` : 'Perspective';
  d.text(titre, TITRE_X, TITRE_Y, TITRE_H1, INK, {
    bold: true,
    align: 'left',
  });
  // Plus de « angle −32°, inclinaison 58° » : des degrés ne disent rien à
  // qui regarde la maquette (revues du dossier).
  // Toute la hauteur disponible entre le cartouche et le titre.
  draw3DView(
    d,
    ctx.walls,
    ctx.openings,
    ctx.objects,
    {
      x: FRAME.x + 24,
      y: FRAME.y + TITLE_H + 24,
      w: FRAME.w - 48,
      h: FRAME.h - TITLE_H - 72,
    },
    view,
    opts,
  );

  drawSheetChrome(d, {
    project: ctx.name,
    filename: ctx.filename,
    client: ctx.client,
    particulier: ctx.particulier,
    entreprise: ctx.entreprise,
    address: ctx.address,
    sheetTitle: showDims ? `${titre} cotée` : titre,
    sheet,
    scaleLabel: null,
    releveLe: ctx.releveLe,
  });
  return d.stream();
}

// ---------------------------------------------------------------- API

export interface ScanForPdf {
  name: string;
  /** Le niveau, quand le logement en a plusieurs : il s'écrit dans les titres. */
  niveau?: string;
  walls: WallSeg[];
  openings: WallSeg[];
  objects: ObjectData[];
  /** Couleurs du sol relevées au scan, par pièce. */
  floors?: Record<string, FloorData | null | undefined>;
  /** Nom donné à chaque pièce, par identifiant de pièce. */
  roomNames?: Record<string, string>;
  /** Pièces du scan, avec les murs qui bordent chacune. */
  rooms?: RoomShape[];
  /** Appareillage électrique posé sur les murs. */
  fixtures?: Fixture[];
  /** Cheminement des gaines, du tableau à chaque appareil (repère monde). */
  routes?: { id: string; path: { x: number; z: number }[]; pose?: PoseGaine }[];
  /**
   * LES MOTS ÉCRITS SUR LE PLAN.
   *
   * Une note qui ne vit qu'à l'écran n'a servi qu'à celui qui l'a écrite —
   * or l'intérêt de ces phrases est justement de passer du relevé à celui
   * qui pose, et celui qui pose lit le PDF sur le chantier. Elles arrivent
   * DÉJÀ FILTRÉES à l'étage imprimé, comme les murs.
   */
  notes?: { id: string; text: string; at: { x: number; z: number } }[];
  /** Les cotes posées à la règle libre, déjà filtrées à l'étage imprimé. */
  mesures?: { a: { x: number; z: number }; b: { x: number; z: number } }[];
  /**
   * Cap du scan, pour nommer les murs par leur orientation — et dessiner
   * la rose des vents, DE SÉRIE, sur la seule feuille du plan 2D. Elle a
   * été une option ; le patron a tranché : un dossier qui désigne ses murs
   * par leur cardinal imprime le repère qui permet de le vérifier sur
   * place. Sans cap relevé, ni nom ni rose — on n'invente pas un nord.
   */
  north?: number | null;
  /** À qui est ce dossier : le client, et l'adresse du chantier. */
  client?: string;
  address?: string;
  /** Un particulier : le cartouche dit « Propriétaire », pas « Client ». */
  particulier?: boolean;
  /**
   * LE JOUR DU RELEVÉ (ms) — revue « structure » : la garde disait « Établi
   * le » avec le jour de l'export, qu'on prenait pour celui du relevé. Elle
   * dit maintenant les deux quand ils diffèrent.
   */
  releveLe?: number;
  /**
   * LE DOSSIER DE L'ÉLECTRICIEN (mode Électricité) : sa page de garde dit
   * « Dossier de chantier ». Hors de ce mode, c'est un logement.
   */
  /**
   * LES LAMPES, HORS DU MODE ÉLECTRICITÉ — petites et claires sur le plan, à
   * leur place dans les perspectives. Ni symbole, ni lien, ni légende, ni
   * feuille de plus : le reste du dossier ne change pas (voir `geometry/lampes`).
   */
  lampes?: LampesDuDossier;
  modeElec?: boolean;
  /**
   * L'entreprise de l'artisan (voir `store/entreprise`) : elle prend la
   * place de la marque EchoPlan dans le cartouche de chaque feuille.
   */
  entreprise?: EntreprisePdf | null;
  /**
   * Le nom de chaque appareil : « Prise plinthe 2 », sa pièce, son mur.
   * Calculé par l'écran d'export, qui connaît le placement et la boussole.
   */
  deviceNames?: Map<string, DeviceName>;
  /**
   * Les photos de repérage, en JPEG base64.
   *
   * L'app les garde en fichiers ; le PDF, lui, ne peut embarquer que des
   * octets. C'est donc l'écran d'export qui les relit et les réduit avant
   * de les passer ici — une photo d'appareil pleine résolution pèse
   * quatre mégaoctets, et un dossier de douze murs deviendrait
   * impartageable.
   *
   * PLUSIEURS PAR MUR — relevé du patron. Le dossier n'en gardait qu'une :
   * « deux vignettes de la même cloison n'apprennent rien de plus ». C'est
   * faux dès qu'un mur est percé — le pan de gauche et le tableau de
   * droite sont deux chantiers. `along` dit à quelle cote la punaise est
   * plantée : c'est elle qui nomme le retour sur la feuille.
   */
  photos?: { wallId: string; base64: string; along?: number }[];
}


// -------------------------------------- symboles électriques, en vectoriel

/**
 * Trace un symbole d'appareillage dans le PDF.
 *
 * Les symboles sont écrits une seule fois, en données de chemin SVG, et
 * servent au plan de l'app comme à ce PDF : deux jeux de dessins finiraient
 * par diverger. Leur traduction en points est celle de la 3D
 * (`symbolPolylines`), et leur pose — tournée vers le mur — celle de
 * `symbolePose`.
 *
 * `versLeMur` : où est le mur, vu du symbole, sur la feuille (y vers le
 * haut). Par défaut le symbole est droit : c'est ce que veulent la légende
 * et les élévations, qui regardent le mur de face.
 */
function drawSymbol(
  d: Draw,
  paths: SymbolStroke[],
  cx: number,
  cy: number,
  k: number,
  color: string,
  width = 1.1,
  versLeMur: Pt = { x: 0, y: -1 },
) {
  for (const { pts, fill } of symbolePose(paths, cx, cy, k, versLeMur)) {
    if (fill) d.poly(pts, color, color, width);
    else d.path(pts, width, color);
  }
}


// ------------------------------------------ feuille « liste du matériel »

/** Une pièce que ses deux cotes disent : elle remplit son rectangle, à 3 % près. */
function remplitSonRectangle(e: { width: number; depth: number }, aire: number): boolean {
  return Math.abs(e.width * e.depth - aire) <= 0.03 * Math.max(aire, 0.01);
}

/** Découpe un texte en lignes qui tiennent dans `maxW` points. */
function wrapText(str: string, size: number, maxW: number, gras = false): string[] {
  // Mesuré, pas estimé (voir `largeurDuTexte`) : plus de mot seul renvoyé à
  // la ligne alors qu'il tenait, ni de ligne qui déborde.
  const place = Math.max(size * 4, maxW - 1);
  const out: string[] = [];
  let line = '';
  // « : » et « m » ne commencent pas une ligne ; écrite, l'insécable est une espace (voir `REMPLACE`).
  for (const word of tenirLesSignes(str).split(' ')) {
    if (line && largeurDuTexte(`${line} ${word}`, size, gras) > place) {
      if (line) out.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) out.push(line);
  return out;
}

/**
 * La liste du matériel, prête à chiffrer.
 *
 * Une feuille par section, qui déborde sur autant de pages que nécessaire :
 * l'appareillage pièce par pièce, le tableau (un disjoncteur par circuit,
 * les différentiels), puis les constats de conformité. C'est le document
 * qu'on envoie à un client ou à un fournisseur — il porte donc le cartouche
 * et le logo comme les autres feuilles.
 */
/**
 * LE TABLEAU, EN IMAGE — la moitié manquante du dossier d'exécution.
 *
 * L'app savait répartir l'appareillage en circuits et proposer la protection
 * de chacun ; elle en donnait la LISTE. Or un tableau ne se monte pas avec
 * une liste : on le monte rangée par rangée, module par module, et ce qu'on
 * cherche sur le chantier c'est « qu'est-ce qui va où ».
 *
 * Le dessin suit la façon dont on l'équipe réellement :
 *
 * - **une rangée par interrupteur différentiel**, lui-même en tête de sa
 *   rangée (deux modules), suivi des disjoncteurs qu'il protège ;
 * - **treize modules par rangée**, la largeur d'un coffret courant. Un
 *   différentiel qui déborde passe à la rangée suivante plutôt que d'être
 *   dessiné hors du coffret ;
 * - **la réserve reste dessinée**, en emplacements vides : la norme demande
 *   20 % de modules libres, et un tableau plein à ras bord est un tableau
 *   qu'on ne pourra pas faire évoluer. On la voit, donc on la compte ;
 * - **les modules sont numérotés**, et la légende dessous dit le circuit, sa
 *   section et son calibre. Un libellé de circuit ne tient pas dans quatorze
 *   points de large ; le numéro, si — c'est d'ailleurs ce qu'on écrit sur
 *   l'étiquette du tableau.
 *
 * Les courants faibles n'y figurent pas : ils ne sont pas protégés par un
 * disjoncteur et rejoignent le coffret de communication, qui est un autre
 * boîtier.
 */
const MODULES_PAR_RANGEE = 13;

export interface BoardModule {
  /** Numéro d'ordre, celui qu'on écrit sur l'étiquette. */
  numero: number;
  /** Ce qui s'écrit dans le module : le calibre, ou « ID ». */
  marque: string;
  /** Largeur en modules : deux pour un différentiel, un pour le reste. */
  largeur: number;
  /** La légende de la ligne, sous le dessin. */
  legende: string;
  differentiel: boolean;
}

export interface BoardRow {
  label: string;
  modules: BoardModule[];
  /** Emplacements laissés libres dans la rangée. */
  libres: number;
}

/**
 * Répartit circuits et différentiels en rangées de treize modules.
 *
 * Exportée : c'est un calcul, pas un dessin, et c'est lui qu'on vérifie.
 */
export function boardRows(
  list: MaterialList,
  /** Les contacteurs et télérupteurs du tableau (`organesDuTableau`). */
  organes: readonly OrganeDuTableau[] = [],
): BoardRow[] {
  const rows: BoardRow[] = [];
  let numero = 0;
  const marques = circuitMarks(list.circuits);
  const reperesDesDiffs = differentielMarks(list.differentials);
  for (const [rangDiff, diff] of list.differentials.entries()) {
    // Par identifiant : deux circuits du même libellé restent deux (revue « Nicolas »).
    const proteges = circuitsDuDifferentiel(diff, list.circuits);
    // Le différentiel en tête, puis ses disjoncteurs, treize par treize.
    let reste = proteges;
    let premiere = true;
    do {
      const place = MODULES_PAR_RANGEE - (premiere ? 2 : 0);
      const lot = reste.slice(0, place);
      reste = reste.slice(place);
      const modules: BoardModule[] = [];
      if (premiere) {
        numero += 1;
        modules.push({
          numero,
          marque: 'ID',
          largeur: 2,
          // Nommé comme sur l'unifilaire : « ID1 · 40 A 30 mA type A ».
          legende: `${reperesDesDiffs[rangDiff]} · ${diff.rating} A 30 mA type ${diff.type}`,
          differentiel: true,
        });
      }
      for (const c of lot) {
        numero += 1;
        modules.push({
          numero,
          marque: c.breaker === null ? '—' : `${c.breaker}`,
          largeur: 1,
          legende:
            `${marques.get(c.id)} · ${c.label} · ${c.breaker} A · ` +
            `${String(c.section).replace('.', ',')} mm²` +
            (c.rooms.length > 0 ? ` (${c.rooms.join(', ')})` : ''),
          differentiel: false,
        });
      }
      const pris = modules.reduce((n, m) => n + m.largeur, 0);
      rows.push({
        label: `${reperesDesDiffs[rangDiff]} · ${diff.rating} A 30 mA type ${diff.type}`,
        modules,
        libres: Math.max(0, MODULES_PAR_RANGEE - pris),
      });
      premiere = false;
    } while (reste.length > 0);
  }
  /*
    LES ORGANES DE COMMANDE PRENNENT LA PLACE LIBRE, PUIS LES RANGÉES DE
    RÉSERVE — la même règle que la feuille du tableau
    (`tailleDuCoffret`) : le dessin montre le coffret qu'on commande.
  */
  const enOrganes = organes.flatMap((o) => Array.from({ length: o.quantity }, () => o));
  for (const o of enOrganes) {
    let r = rows.find((x) => x.libres > 0);
    if (!r) {
      r = { label: 'Commandes', modules: [], libres: MODULES_PAR_RANGEE };
      rows.push(r);
    }
    numero += 1;
    r.modules.push({ numero, marque: o.marque, largeur: 1, legende: o.label, differentiel: false });
    r.libres -= 1;
  }
  const voulues = coffretDuPlan(list.circuits, list.differentials, organes).rangees;
  while (rows.length > 0 && rows.length < voulues) {
    rows.push({ label: 'Réserve', modules: [], libres: MODULES_PAR_RANGEE });
  }
  return rows;
}

export function buildMaterialPdf(
  name: string,
  list: MaterialList,
  /**
   * Ce que lit le patron avant tout le reste : ce qu'il faut tirer, et ce
   * qu'il faut acheter. Optionnel — sans plan des gaines, la liste garde sa
   * forme d'avant.
   */
  tirage?: { pull: PullRow[]; buy: BuyRow[] },
  /**
   * À QUI EST LE DOCUMENT — relecture « structure » : le cartouche disait
   * « PROJET / PROJET » et la marque EchoPlan, sans l'entreprise ni le client.
   */
  contexte?: { entreprise?: EntreprisePdf | null; client?: string; address?: string; particulier?: boolean },
): Uint8Array {
  const x0 = FRAME.x + 24;
  const w = FRAME.w - 48;
  const TOP = TETE - 22;
  // Au-dessus du cartouche, avec une ligne d'air : la dernière note de la
  // feuille passait sous son filet.
  const BOTTOM = FRAME.y + TITLE_H + 16;

  const pages: Draw[] = [];
  let d = new Draw();
  pages.push(d);
  let y = TOP;
  /*
    CE QU'UNE PAGE DE SUITE REDESSINE — relecture « tableaux chiffrés » : les
    lignes du tirage et de « Quantités à prévoir » reprenaient en haut de page sans
    leur en-tête de colonnes, et le lecteur ne savait plus ce qu'il lisait.
    Chaque tableau pose ici son rappel : « Section (suite) », puis ses
    colonnes.
  */
  let reprise: (() => void) | null = null;
  const need = (h: number) => {
    if (y - h < BOTTOM) {
      d = new Draw();
      pages.push(d);
      y = TOP;
      reprise?.();
    }
  };
  /**
   * Un titre de section, qui RÉSERVE la place de son premier bloc : un titre
   * seul en bas de page, son contenu sur la suivante, ne se lit pas.
   */
  const titre = (t: string, premierBloc = 16) => {
    reprise = null;
    need(30 + premierBloc);
    y -= 6;
    d.text(t, x0, y, TITRE_H1, INK, { bold: true, align: 'left' });
    y -= 8;
    d.line(x0, y, x0 + w, y, 1, INK);
    y -= 16;
  };
  const suiteDe = (t: string) => {
    d.text(`${t} (suite)`, x0, y, 9, GREY, { bold: true, align: 'left' });
    y -= 16;
  };
  /** Une ligne d'en-tête de colonnes : des libellés gris, puis un filet. */
  const colonnes = (cols: { t: string; x: number; align: 'left' | 'right' }[]) => {
    for (const c of cols) d.text(c.t, c.x, y, 8, GREY, { align: c.align, bold: true });
    y -= 6;
    d.line(x0, y, x0 + w, y, 0.6, '#D6DBE3');
    y -= 12;
  };
  /**
   * Une ligne à deux colonnes : la désignation, et sa valeur.
   *
   * La valeur était posée à gauche d'un x fixe et s'étendait vers la
   * droite : dès qu'elle dépassait soixante points — « 1 couronne de
   * 100 m » — elle sortait du cadre. Elle se cale désormais sur le bord
   * DROIT de la colonne, et la désignation se tronque à ce qui reste.
   */
  const COL_VAL = 118;
  const ligne = (
    gauche: string,
    droite: string,
    o: { bold?: boolean; grey?: boolean; indent?: number } = {},
  ) => {
    need(16);
    const col = o.grey ? GREY : INK;
    // Sans valeur à droite, la désignation dispose de TOUTE la ligne :
    // réserver la colonne d'une valeur absente tronquait la liste des
    // circuits d'un différentiel en « Spéciali… », la place libre à côté.
    const dispo = w - (droite ? COL_VAL + 10 : 0) - (o.indent ?? 0);
    d.text(fitText(gauche, 10, dispo), x0 + (o.indent ?? 0), y, 10, col, {
      align: 'left',
      bold: o.bold,
    });
    if (droite) {
      d.text(fitText(droite, 10, COL_VAL), x0 + w, y, 10, col, {
        align: 'right',
        bold: o.bold,
      });
    }
    y -= 15;
  };
  /** Une note en gris, en retrait par l'abscisse (jamais par des espaces). */
  const note = (t: string, retrait = 0) => {
    for (const l of wrapText(t, 8.5, w - retrait)) {
      need(12);
      d.text(l, x0 + retrait, y, 8.5, GREY, { align: 'left' });
      y -= 11;
    }
  };

  // ------------------------------------------------------------ en-tête
  const appareils = list.rooms.reduce(
    (n, r) => n + r.rows.reduce((m, x) => m + x.quantity, 0),
    0,
  );
  d.text('Liste du matériel', x0, y, 19, INK, { bold: true, align: 'left' });
  y -= 20;
  d.text(
    `${appareils} appareil${appareils > 1 ? 's' : ''} · ` +
      `${list.circuits.length} circuit${list.circuits.length > 1 ? 's' : ''} · ` +
      `${list.rooms.length} pièce${list.rooms.length > 1 ? 's' : ''}`,
    x0,
    y,
    10,
    GREY,
    { align: 'left' },
  );
  y -= 22;

  // ------------------------------------------------ appareillage par pièce
  titre('Appareillage par pièce', 60);
  const enTetePieces = () => colonnes([
    { t: 'Désignation', x: x0, align: 'left' },
    { t: 'Qté', x: x0 + w, align: 'right' },
  ]);
  enTetePieces();
  reprise = () => {
    suiteDe('Appareillage par pièce');
    enTetePieces();
  };
  for (const room of list.rooms) {
    if (room.rows.length === 0) continue;
    // La pièce ne reste pas seule en bas de page : son nom et ses premières lignes passent ensemble.
    need(17 + Math.min(3, room.rows.length) * 15);
    /*
      L'USAGE DÉDUIT NE SE RAPPELLE QUE S'IL APPREND QUELQUE CHOSE.

      Pour une pièce non renommée, il EST le nom, et la feuille bégayait
      « Cuisine … Cuisine · 20,0 m² ». La règle ne couvrait qu'un cas :
      celui où l'usage RÉPÈTE le nom.

      « Autre pièce » est le fourre-tout — le mot que l'application emploie
      quand elle n'a PAS su. L'imprimer, c'est écrire son propre échec à
      côté du nom du client, sur le document qu'il lit avant les chiffres.
      Il se tait aussi, et la surface reste : c'est elle qu'on vient lire.
    */
    const surface = `${frM2(room.area)} m²`;
    const usageParlant =
      !!room.use && room.use !== room.room && room.use !== USE_LABEL.autre;
    // L'étage, quand la liste en compte plusieurs : deux « Chambre » ne se confondent pas.
    const usage = [room.niveau, usageParlant ? room.use : '', surface].filter(Boolean).join(' · ');
    // L'usage suit la fin réelle du nom : à une place fixe, un nom long s'y
    // collait. Le nom se réduit s'il le faut, l'usage et la surface restent.
    const placeNom = w - largeurDuTexte(usage, 9) - 13;
    const corpsNom = [TITRE_H2, 10, 9].find((t) => largeurDuTexte(room.room, t, true) <= placeNom - 1) ?? 8;
    const nom = fitText(room.room, corpsNom, placeNom, true);
    d.text(nom, x0, y, corpsNom, INK, { bold: true, align: 'left' });
    const xUsage = Math.max(200, largeurDuTexte(nom, corpsNom, true) + 12);
    d.text(fitText(usage, 9, w - xUsage), x0 + xUsage, y, 9, GREY, { align: 'left' });
    y -= 15;
    for (const row of room.rows) {
      ligne(row.label, `${row.quantity}`, { indent: 14 });
    }
    y -= 6;
  }
  if (appareils === 0) {
    note('Aucun appareil posé pour l’instant.');
  }

  // ------------------------------------------------------------- tableau
  /*
    LE COFFRET, DESSINÉ — puis sa légende.

    On monte un tableau rangée par rangée, module par module : c'est cette
    image-là qu'on cherche sur le chantier, pas une liste. Elle vient donc
    AVANT le tableau des protections, qui reste pour le chiffrage. Les
    rangées sont celles du coffret qu'on commande (`tailleDuCoffret`) : les
    contacteurs et télérupteurs y prennent leur place, la réserve aussi.
  */
  const organes: OrganeDuTableau[] = (tirage?.buy ?? [])
    .filter((r) => r.code === 'contacteur-ig' || r.code === 'contacteur-jn' || r.code === 'telerupteur')
    .map((r) => ({
      code: r.code as OrganeDuTableau['code'],
      label: r.label,
      spec: r.spec ?? '',
      quantity: r.quantity,
      marque: r.code === 'telerupteur' ? 'TL' : r.code === 'contacteur-jn' ? 'HC' : 'KM',
    }));
  const rangees = boardRows(list, organes);
  // Le coffret prend la LARGEUR DE LA FEUILLE : bridés à vingt points, les
  // modules se serraient dans le quart gauche de la page, illisibles, et
  // les trois quarts restaient blancs.
  const MOD_W = (w - 12) / MODULES_PAR_RANGEE;
  const MOD_H = 30;
  const hauteurRangee = (r: BoardRow) => MOD_H + 30 + Math.max(1, r.modules.length) * 15;
  if (rangees.length > 0) {
    titre('Tableau électrique', hauteurRangee(rangees[0]));
    for (const r of rangees) {
      // La rangée et ses légendes ne se coupent jamais en deux pages.
      need(hauteurRangee(r));
      const x1 = x0 + 6;
      // Le rail : un cadre qui tient les treize emplacements.
      d.rect(x1 - 4, y - MOD_H - 4, MOD_W * MODULES_PAR_RANGEE + 8, MOD_H + 8, null, GREY_LIGHT, 0.8);
      let mx = x1;
      for (const m of r.modules) {
        const mw = MOD_W * m.largeur;
        d.rect(mx, y - MOD_H, mw - 2, MOD_H, m.differentiel ? '#EEF2FA' : '#FFFFFF', INK, 0.9);
        // Le calibre, gros : c'est ce qu'on lit en levant les yeux.
        d.text(m.marque, mx + (mw - 2) / 2, y - 13, 10.5, INK, { bold: true, align: 'center' });
        // Le numéro d'ordre, en pied de module : celui de l'étiquette.
        d.text(`${m.numero}`, mx + (mw - 2) / 2, y - MOD_H + 5, 7.5, GREY, { align: 'center' });
        mx += mw;
      }
      // La RÉSERVE, dessinée vide : la norme en demande 20 %, et un tableau
      // plein à ras bord est un tableau qu'on ne fera pas évoluer.
      for (let i = 0; i < r.libres; i++) {
        d.rect(mx, y - MOD_H, MOD_W - 2, MOD_H, null, GREY_LIGHT, 0.6);
        mx += MOD_W;
      }
      // Le cadre descend quatre points sous les modules : la réserve s'écrit
      // dessous, pas sur son trait.
      y -= MOD_H + 14;
      if (r.libres > 0) {
        d.text(auPluriel(r.libres, 'module de réserve', 'modules de réserve'), x0 + w, y, 7.5, GREY, { align: 'right' });
      }
      y -= 10;
      if (r.modules.length === 0) ligne('Rangée de réserve', '', { indent: 10, grey: true });
      for (const m of r.modules) {
        ligne(sansCouperDePiece(`${m.numero} — ${m.legende}`, 10, w - 11), '', { indent: 10, grey: true });
      }
      y -= 8;
    }
    const vdi = list.circuits.filter((c) => c.nature === 'vdi').length;
    if (vdi > 0) {
      note(
        `Les courants faibles (${auPluriel(vdi, 'circuit')}) ne sont pas protégés par un disjoncteur : ` +
          'ils rejoignent le coffret de communication.',
      );
    }
    y -= 6;
  }

  // ---------------------------------------------------- les protections
  /*
    QUATRE COLONNES, PLUS DE « … » — relecture « tableaux chiffrés » : tout
    tenait sur une ligne, et la longueur de câble, justement ce qu'on vient
    chercher, était la partie coupée. Le circuit, ses pièces (sur deux lignes
    s'il le faut), son câble, sa protection ; la note du circuit dessous, en
    retrait, rattachée à SA ligne.
  */
  const P_PIECES = x0 + 190;
  const P_CABLE = x0 + 392;
  const enTeteProtections = () => colonnes([
    { t: 'Circuit', x: x0, align: 'left' },
    { t: 'Points · pièces', x: P_PIECES, align: 'left' },
    { t: 'Câble', x: P_CABLE, align: 'right' },
    { t: 'Protection', x: x0 + w, align: 'right' },
  ]);
  titre(rangees.length > 0 ? 'Protections, circuit par circuit' : 'Tableau électrique', 40);
  enTeteProtections();
  reprise = () => {
    suiteDe('Protections, circuit par circuit');
    enTeteProtections();
  };
  const marques = circuitMarks(list.circuits);
  for (const c of list.circuits) {
    const protection =
      c.breaker === null ? 'coffret com.' : `${c.breaker} A · ${String(c.section).replace('.', ',')} mm²`;
    const pieces = wrapText(
      `${auPluriel(c.points, 'point')}${c.rooms.length > 0 ? ` · ${c.rooms.join(', ')}` : ''}`,
      9,
      P_CABLE - 48 - P_PIECES,
    );
    const notes = c.note ? wrapText(c.note, 8, w - 14) : [];
    // Sur deux lignes, jamais coupé : la fin du nom dit l'étage.
    const nom = wrapText(`${marques.get(c.id)} · ${c.label}`, 9.5, P_PIECES - x0 - 8);
    const lignes = Math.max(pieces.length, nom.length);
    const h = lignes * 12 + 4 + (notes.length > 0 ? notes.length * 10 + 7 : 0);
    need(h);
    nom.forEach((l, i) => d.text(l, x0, y - i * 12, 9.5, INK, { align: 'left' }));
    pieces.forEach((l, i) => d.text(l, P_PIECES, y - i * 12, 9, GREY, { align: 'left' }));
    // Le métré, à même la ligne du circuit : c'est là qu'on le cherche au moment de chiffrer.
    d.text(c.cable ? `${c.cable} m` : '—', P_CABLE, y, 9.5, INK, { align: 'right' });
    d.text(protection, x0 + w, y, 9.5, INK, { align: 'right' });
    y -= lignes * 12;
    if (notes.length > 0) {
      for (const l of notes) {
        d.text(l, x0 + 14, y, 8, GREY, { align: 'left' });
        y -= 10;
      }
      y -= 3;
    }
    d.line(x0, y + 6, x0 + w, y + 6, 0.3, '#E3E7ED');
    y -= 6;
  }
  if (list.circuits.length === 0) note('Aucun circuit : rien à protéger.');

  // ------------------------------------------------------------- tirage
  if (tirage && tirage.pull.length > 0) {
    y -= 8;
    const T_DEPARTS = x0 + 262;
    const T_COND = x0 + 352;
    const enTeteTirage = () => colonnes([
      { t: 'Circuit', x: x0, align: 'left' },
      { t: 'Départs', x: T_DEPARTS, align: 'right' },
      { t: 'Conducteur', x: T_COND, align: 'right' },
      { t: 'Gaine · longueur', x: x0 + w, align: 'right' },
    ]);
    titre('Tirage — gaines et conducteurs', 40);
    enTeteTirage();
    reprise = () => {
      suiteDe('Tirage — gaines et conducteurs');
      enTeteTirage();
    };
    for (const r of tirage.pull) {
      need(16);
      // « ≈ » comme sur les surfaces : la même réserve, écrite pareil.
      const approche = r.approx && r.conduitLength > 0 ? '≈ ' : '';
      const gaine = r.conduitLength > 0 ? `ICTA Ø${r.conduit} · ${approche}${r.conduitLength} m` : `ICTA Ø${r.conduit}`;
      d.text(fitText(`${marques.get(r.circuitId)} · ${r.label}`, 9.5, T_DEPARTS - 60 - x0), x0, y, 9.5, INK, { align: 'left' });
      d.text(auPluriel(r.runs, 'départ'), T_DEPARTS, y, 9.5, INK, { align: 'right' });
      d.text(r.cableLength > 0 ? `${approche}${r.cableLength} m` : '—', T_COND, y, 9.5, INK, { align: 'right' });
      d.text(gaine, x0 + w, y, 9.5, INK, { align: 'right' });
      y -= 15;
    }
    reprise = null;
    note('Remplissage NF C 15-100 : la section des conducteurs ne dépasse pas le tiers de celle du conduit.');
    if (tirage.pull.some((r) => r.approx && r.conduitLength > 0)) {
      note(
        'Les longueurs marquées « ≈ » longent un contour reconstitué : la pièce n’a pas été relevée ' +
          'en boucle fermée. Prévoyez une marge, ou refaites le tour de la pièce.',
      );
    }
    if (tirage.pull.every((r) => r.conduitLength === 0)) {
      note('Posez le tableau sur le plan pour obtenir les longueurs.');
    }
  }

  // -------------------------------------------------- quantités à prévoir
  //
  // C'EST LA PAGE QU'ON TEND AU COMPTOIR. Elle était une suite de phrases
  // — « Plaque 1 poste — 82 mm de large ... 5 plaques » — où la
  // désignation, la précision et l'unité se mélangeaient sur une seule
  // ligne, et où la quantité débordait de la feuille. Un fournisseur lit
  // un bordereau : un rayon, une désignation, une quantité, une unité.
  // C'est exactement ce qu'on lui donne maintenant.
  if (tirage && tirage.buy.length > 0) {
    y -= 8;
    const COL_U = 62; // l'unité, calée à droite
    const COL_Q = 34; // la quantité, juste avant
    const xU = x0 + w;
    const xQ = xU - COL_U;
    const largeurDesignation = w - COL_U - COL_Q - 12;
    const enTeteCommande = () => colonnes([
      { t: 'Désignation', x: x0, align: 'left' },
      { t: 'Qté', x: xQ, align: 'right' },
      { t: 'Unité', x: xU, align: 'right' },
    ]);
    const bandeau = (t: string) => {
      d.rect(x0, y - 4, w, 15, '#EEF2F8', null);
      d.text(t.toUpperCase(), x0 + 7, y, 7.5, INK, { align: 'left', bold: true });
      y -= 19;
    };
    titre('Quantités à prévoir', 70);
    enTeteCommande();
    let famille = '';
    reprise = () => {
      suiteDe('Quantités à prévoir');
      enTeteCommande();
      if (famille) bandeau(`${famille} (suite)`);
    };

    let bande = 0;
    for (const r of tirage.buy) {
      // Le texte sous la désignation passe sur deux lignes plutôt que de
      // perdre ce qui compte (« jusqu'à 3 con… »).
      const dessous = [r.spec, r.note].filter(Boolean).join(' · ');
      const lignesDessous = dessous ? wrapText(dessous, 8, largeurDesignation).slice(0, 2) : [];
      const hauteur = 15 + lignesDessous.length * 10;
      if (r.family !== famille) {
        // Le rayon fini s'efface AVANT de tourner la page : elle s'ouvrait
        // sur son rappel « (suite) », sans une seule ligne dessous.
        famille = '';
        need(30 + hauteur);
        famille = r.family;
        bande = 0;
        y -= 4;
        // Le rayon, en bandeau : on parcourt le magasin dans cet ordre.
        bandeau(famille);
      }
      need(hauteur + 2);
      // Une bande sur deux, très pâle : l'œil suit la ligne jusqu'à sa
      // quantité sans avoir à poser le doigt sur la feuille.
      if (bande % 2 === 1) {
        d.rect(x0, y - hauteur + 11, w, hauteur, '#FAFBFD', null);
      }
      bande += 1;
      d.text(fitText(r.label, 10, largeurDesignation), x0 + 3, y, 10, INK, { align: 'left' });
      d.text(`${r.quantity}`, xQ, y, 10, INK, { align: 'right', bold: true });
      d.text(fitText(r.unit, 9, COL_U - 6), xU - 3, y, 9, GREY, { align: 'right' });
      y -= 12;
      for (const l of lignesDessous) {
        d.text(l, x0 + 3, y, 8, GREY, { align: 'left' });
        y -= 10;
      }
      y -= 3;
    }
    reprise = null;
    y -= 4;
    /*
      LE MÉTRÉ DIT COMMENT IL PASSE — relevé du patron : « très souvent on
      passe par le plafond, et pas les murs, sauf pour les retombées ». Une
      longueur dont on ne sait pas comment elle a été prise ne se vérifie
      pas au comptoir.
    */
    note(
      'Quantités établies sur le relevé, chutes non comprises. Les longueurs de conduit et de conducteur ' +
        'sont mesurées sur le plan, pas estimées au mètre carré : montée du tableau au plafond, passage en ' +
        'plafond, retombée le long du mur jusqu’à chaque appareil.',
    );
  }

  if (list.differentials.length > 0) {
    y -= 8;
    titre('Protection différentielle 30 mA', 40);
    const reperesDesDiffs = differentielMarks(list.differentials);
    list.differentials.forEach((diff, rangDiff) => {
      // Le label porte déjà son type (« Différentiel type A 1 ») : le
      // répéter écrivait « type A … type A » sur chaque ligne. Et la liste
      // des circuits SE REPLIE : sur un T3, elle dépasse la ligne et
      // sortait tronquée en « Spéci… » — ce que protège un différentiel ne
      // se devine pas.
      // Nommé comme sur l'unifilaire et la feuille du tableau : « ID1 · 40 A 30 mA type A ».
      const texteDiff =
        `${reperesDesDiffs[rangDiff]} · ${diff.rating} A 30 mA type ${diff.type}` +
        (diff.circuits.length ? ` : ${circuitsDuDifferentiel(diff, list.circuits).map((c) => `${marques.get(c.id)} ${c.label}`).join(', ')}` : '');
      for (const l of wrapText(texteDiff, 10, w - 14)) {
        need(16);
        d.text(l, x0 + 14, y, 10, INK, { align: 'left' });
        y -= 15;
      }
    });
    note(
      'Un différentiel de type A au minimum : les courants de défaut de la ' +
        'cuisson et du lave-linge peuvent comporter une composante continue ' +
        'qu’un type AC ne détecte pas.',
    );
  }

  // -------------------------------------------------------- fournitures
  /*
    LE TOTAL DE CÂBLE N'EST PAS UN ARTICLE DU TABLEAU — relecture
    « tableaux chiffrés » : « Câble — 257 m au total » se glissait entre les
    disjoncteurs et additionnait des sections différentes. Il passe en note
    sous la liste ; le détail par section est au bordereau.
  */
  const articles = list.board.filter((r) => r.quantity > 0);
  const totaux = list.board.filter((r) => r.quantity <= 0);
  if (list.board.length > 0) {
    y -= 8;
    titre('Fournitures de tableau', Math.min(3, Math.max(1, articles.length)) * 15);
    reprise = () => suiteDe('Fournitures de tableau');
    for (const row of articles) ligne(row.label, `${row.quantity}`);
    reprise = null;
    for (const row of totaux) note(`${row.label} — toutes sections confondues.`);
  }

  // -------------------------------------------------------- conformité
  const mention =
    'Document établi d’après les exigences usuelles de ' +
    'la NF C 15-100. Il ne vaut pas attestation de conformité : les ' +
    'volumes de la salle d’eau ne sont vérifiés que là où la baignoire ou la ' +
    'douche a été relevée, et la puissance réellement raccordée ne l’est pas.';
  /*
    UN CONSTAT NE SE COUPE PAS, ET LA MENTION NE PART PAS SEULE — revue des
    exports : la règle d'un constat finissait sur la feuille suivante, et une
    liste de cinq pages en ouvrait une sixième pour ces trois lignes. La
    mention suit donc le dernier constat, et une section courte passe
    entière sur la feuille d'après plutôt que d'y laisser un seul constat.
  */
  // Un plan sans un seul appareil n'a rien à juger : « aucun écart » serait faux, la liste des manques prématurée.
  if (list.issues.length > 0 || list.rooms.some((r) => r.rows.length > 0)) {
    const hauteurMention = 10 + wrapText(mention, 8.5, w).length * 11;
    const hauteurConstat = (i: MaterialList['issues'][number]) => 19 + wrapText(i.regle, 8.5, w - 14).length * 10;
    y -= 8;
    const hauteurTotale = 15 + list.issues.reduce((h, i) => h + hauteurConstat(i), 0) + hauteurMention;
    titre('Conformité', hauteurTotale <= 240 ? hauteurTotale : 30);
    reprise = () => suiteDe('Conformité');
    const alertes = list.issues.filter((i) => i.severity === 'alerte');
    if (alertes.length === 0) {
      ligne('Aucun écart relevé sur ce qui est vérifiable.', '');
    }
    list.issues.forEach((issue, rang) => {
      need(hauteurConstat(issue) + (rang === list.issues.length - 1 ? hauteurMention : 0));
      d.circle(x0 + 3, y + 3, 2.6, issue.severity === 'alerte' ? '#C0392B' : '#98A1AE');
      d.text(fitText(issue.message, 10, w - 30), x0 + 14, y, 10, INK, {
        align: 'left',
        bold: issue.severity === 'alerte',
      });
      y -= 13;
      for (const l of wrapText(issue.regle, 8.5, w - 14)) {
        need(11);
        d.text(l, x0 + 14, y, 8.5, GREY, { align: 'left' });
        y -= 10;
      }
      y -= 6;
    });

    y -= 10;
    note(mention);
  }

  const filename = materialFilename(name);
  pages.forEach((p, i) =>
    drawSheetChrome(p, {
      project: name,
      filename,
      sheetTitle: 'Liste du matériel',
      sheet: `${i + 1} / ${pages.length}`,
      scaleLabel: null,
      ...(contexte?.client ? { client: contexte.client } : {}),
      ...(contexte?.address ? { address: contexte.address } : {}),
      ...(contexte?.particulier ? { particulier: true } : {}),
      ...(contexte?.entreprise ? { entreprise: contexte.entreprise } : {}),
    }),
  );
  return buildDocument(
    pages.map((p) => p.stream()),
    [],
    { titre: name.trim() ? `${name.trim()} — Liste du matériel` : 'Liste du matériel' },
  );
}

/** « Dupont - Liste du matériel.pdf » — plus de « ---materiel ». */
export function materialFilename(name: string): string {
  return nomDeFichier(name, 'pdf', { genre: 'Liste du matériel' });
}

/**
 * « Dupont - Plan.pdf », « Dupont - 1er étage - Plan.pdf » : la règle
 * commune à tous les exports (voir `nomDeFichier`). Les accents restent —
 * « 1er étage » ne devient plus « 1er-etage » —, le « + » de « R+1 » aussi.
 */
export function pdfFilename(name: string, niveau?: string): string {
  return nomDeFichier(name, 'pdf', { genre: 'Plan', niveau });
}

/**
 * De quoi ordonner les murs avant même d'avoir monté le contexte complet :
 * la pagination doit être connue dès la première feuille.
 */
/**
 * Ce que chaque circuit dessert, en clair et nommé.
 *
 * Les noms viennent de l'écran d'export, qui seul connaît le placement des
 * appareils dans les pièces et le cap de la boussole. On les regroupe ici
 * par circuit — le repère C1, C2… que porte déjà le plan — en gardant
 * l'ordre du tableau, et groupés par pièce : c'est ainsi qu'on relit un
 * départ, pièce par pièce.
 */
function detailDesDeparts(
  scan: ScanForPdf,
  marks: Map<string, string>,
  rows: SchemaRow[],
  ceiling: CeilingFixture[] = [],
): Map<string, string> {
  const noms = scan.deviceNames;
  const out = new Map<string, string>();
  if (!noms || noms.size === 0) return out;
  for (const r of rows) {
    const parPiece = new Map<string, string[]>();
    for (const f of scan.fixtures ?? []) {
      if (marks.get(f.id) !== r.mark) continue;
      const n = noms.get(f.id);
      if (!n) continue;
      const ou = [n.piece, n.mur].filter(Boolean).join(', ');
      parPiece.set(ou, [...(parPiece.get(ou) ?? []), n.nom]);
    }
    // Ce que le départ allume : les points du plafond, par pièce.
    const auPlafond = new Map<string, Map<string, number>>();
    for (const cl of ceiling) {
      if (marks.get(cl.id) !== r.mark) continue;
      const piece = (cl.roomId ? scan.roomNames?.[cl.roomId] : '') || '';
      const parType = auPlafond.get(piece) ?? new Map<string, number>();
      const label = CEILINGS[cl.kind].label;
      parType.set(label, (parType.get(label) ?? 0) + 1);
      auPlafond.set(piece, parType);
    }
    for (const [piece, parType] of auPlafond) {
      const ou = piece ? `${piece}, plafond` : 'Plafond';
      const liste = [...parType.entries()].map(([l, q]) => (q > 1 ? `${q} × ${l}` : l));
      parPiece.set(ou, [...(parPiece.get(ou) ?? []), ...liste]);
    }
    const morceaux = [...parPiece.entries()].map(([ou, liste]) =>
      ou ? `${ou} \u2014 ${liste.join(', ')}` : liste.join(', '),
    );
    if (morceaux.length > 0) out.set(r.mark, morceaux.join(' \u00b7 '));
  }
  return out;
}

function ctxTemporaire(scan: ScanForPdf): SheetContext {
  return {
    name: scan.name,
    filename: '',
    walls: scan.walls,
    openings: scan.openings,
    objects: scan.objects,
    floors: scan.floors ?? {},
    roomNames: scan.roomNames ?? {},
    rooms: scan.rooms,
    fixtures: scan.fixtures ?? [],
    north: scan.north ?? null,
    colorOpenings: false,
    showSurfaces: false,
    showTextures: false,
  };
}

/**
 * LA PAGE DE GARDE — correctif de l'audit « dans la peau d'un utilisateur » :
 * le dossier s'ouvrait directement sur le plan coté. Un dossier qu'on remet
 * à un acheteur, à un artisan ou à un client commence par dire de quoi il
 * s'agit : le logement et à qui il est, ses chiffres, une vue d'ensemble, et
 * ce que contient chaque feuille.
 */
/*
  LE NOM D'UN GROUPE DE FEUILLES, TEL QUE LES FEUILLES LE PORTENT — revue
  « structure » : le sommaire annonçait « Plan coté », « Métré », « Murs de
  face » ; les feuilles s'intitulaient « Plan d'ensemble coté », « Métré par
  pièce », « Élévation — … ». On cherche une feuille par son titre.
*/
const GENRE_EN_CLAIR: Record<FeuilleDuDossier['genre'], string> = {
  garde: 'Page de garde',
  // Plusieurs feuilles : un plan coupé (voir `decouperLePlan`).
  plan: 'Plan coté, ensemble et zones',
  phases: 'État existant et projet',
  metre: 'Métré par pièce',
  menuiseries: 'Portes et fenêtres',
  existant: 'Installation existante',
  gaines: 'Plan des gaines',
  perspective: 'Perspectives',
  elevation: 'Élévations',
  unifilaire: 'Schéma unifilaire',
};

/** « 9 à 11, 15 » : des numéros de feuille, les suites resserrées. */
function suiteDeNumeros(ns: number[]): string {
  const tri = [...new Set(ns)].sort((a, b) => a - b);
  const bouts: string[] = [];
  for (let i = 0; i < tri.length; i++) {
    let j = i;
    while (j + 1 < tri.length && tri[j + 1] === tri[j] + 1) j++;
    bouts.push(j > i + 1 ? `${tri[i]} à ${tri[j]}` : j === i + 1 ? `${tri[i]}, ${tri[j]}` : String(tri[i]));
    i = j;
  }
  return bouts.join(', ');
}

/** Une ligne du contenu du dossier, sur la page de garde. */
type LigneDuContenu =
  | { sorte: 'partie'; texte: string }
  | { sorte: 'groupe'; texte: string; pages: string }
  | { sorte: 'piece'; texte: string; pages: string };

/**
 * LE CONTENU DU DOSSIER, LIGNE PAR LIGNE — une ligne par sorte de feuille,
 * avec ses numéros ; les deux parties quand le dossier en a deux ; et sous
 * les murs de face, une ligne par pièce (« Chambre : 12, 15 ») : « Murs de
 * face 9 à 21 » ne disait pas où trouver la chambre (revue « structure »).
 */
export function contenuDuDossier(suite: FeuilleAnnoncee[], premiere = 2): LigneDuContenu[] {
  const groupes: { f: FeuilleAnnoncee; de: number; a: number; pieces: Map<string, number[]> }[] = [];
  suite.forEach((f, i) => {
    const numero = i + premiere;
    const dernier = groupes[groupes.length - 1];
    const g =
      dernier && dernier.f.genre === f.genre && dernier.f.partie === f.partie && dernier.f.niveau === f.niveau
        ? dernier
        : (groupes.push({ f, de: numero, a: numero, pieces: new Map() }), groupes[groupes.length - 1]);
    g.a = numero;
    for (const p of f.pieces ?? []) g.pieces.set(p, [...(g.pieces.get(p) ?? []), numero]);
  });
  const deuxParties = new Set(suite.map((f) => f.partie)).size > 1;
  const out: LigneDuContenu[] = [];
  let partie: FeuilleAnnoncee['partie'] | null = null;
  for (const g of groupes) {
    if (deuxParties && g.f.partie !== partie) {
      partie = g.f.partie;
      out.push({ sorte: 'partie', texte: partie === 'electricite' ? 'L’électricité' : 'Le logement' });
    }
    out.push({
      sorte: 'groupe',
      texte: g.a > g.de ? avecNiveau(GENRE_EN_CLAIR[g.f.genre], g.f) : g.f.intitule,
      pages: g.a > g.de ? `${g.de} à ${g.a}` : String(g.de),
    });
    if (g.f.genre === 'elevation' && g.a > g.de) {
      for (const [piece, ns] of g.pieces) out.push({ sorte: 'piece', texte: piece, pages: suiteDeNumeros(ns) });
    }
  }
  return out;
}

/** Les pièces d'un groupe à la suite (« Séjour : 7 à 9 · Cuisine : 14, 23 »), au lieu d'une ligne chacune. */
function serrerLesPieces(contenu: LigneDuContenu[], largeur: number): LigneDuContenu[] {
  const out: LigneDuContenu[] = [];
  for (const l of contenu) {
    const avant = out[out.length - 1];
    // Les deux-points : « Chambre 1 24 à 27 » se lisait « Chambre 124 ».
    const mot = l.sorte === 'piece' ? `${l.texte} : ${l.pages}` : '';
    const ligne = avant?.sorte === 'piece' ? `${avant.texte} \u00b7 ${mot}` : '';
    if (l.sorte !== 'piece') out.push(l);
    // Jamais coupé au milieu d'une pièce.
    else if (ligne && largeurDuTexte(ligne, 9) <= largeur) out[out.length - 1] = { sorte: 'piece', texte: ligne, pages: '' };
    else out.push({ sorte: 'piece', texte: mot, pages: '' });
  }
  return out;
}

/** La hauteur (pt) d'une ligne du contenu, sur la page de garde. */
const PAS_DU_CONTENU: Record<LigneDuContenu['sorte'], number> = { partie: 18, groupe: 14, piece: 12 };

function gardePage(
  ctx: SheetContext,
  sheet: string,
  suite: FeuilleAnnoncee[],
  /** Les niveaux du logement, quand il en a plusieurs : ses chiffres en font la somme. */
  niveaux?: { nom: string; ctx: SheetContext }[],
  /** La vue d'ensemble : l'interrupteur « Vue 3D » de l'export. */
  avecVue = true,
): string {
  const d = new Draw();
  const x0 = FRAME.x + 30;
  const w = FRAME.w - 60;
  let y = TETE - 4;

  /*
    SOBRE — la marque est au cartouche, une fois : la garde s'ouvrait dessus,
    en double, avec son slogan. Seule l'entreprise de l'artisan signe en tête :
    c'est elle qui remet le dossier.
  */
  const ent = ctx.entreprise?.nom ? ctx.entreprise : null;
  if (ent) {
    d.text(fitText(ent.nom, TITRE_H1, w, true), x0, y, TITRE_H1, INK, { bold: true, align: 'left' });
    const coord = [ent.telephone, ent.email, ent.adresse].filter((x): x is string => !!x && !!x.trim()).join(' · ');
    const sousLeNom = [coord, ent.siret ? `SIRET ${ent.siret}` : ''].filter(Boolean);
    sousLeNom.forEach((l, i) => d.text(fitText(l, 8.5, w), x0, y - 14 - i * 12, 8.5, GREY, { align: 'left' }));
    y -= 14 + sousLeNom.length * 12;
    d.line(x0, y, x0 + w, y, 0.6, GREY_LIGHT);
    y -= 30;
  } else y -= 16;

  /*
    UN CHANTIER POUR L'ÉLECTRICIEN, UN LOGEMENT POUR LES AUTRES — revue
    « immobilier » : l'agente qui imprime son agence remettait à l'acheteur
    un « Dossier de chantier », adresse sous « Chantier ». Le client reste
    un client ; le dossier, hors mode Électricité, est celui du logement.
  */
  const chantier = !ctx.particulier && !!ctx.modeElec;
  d.text(chantier ? 'Dossier de chantier' : 'Dossier du logement', x0, y, 11, GREY, { align: 'left' });
  y -= 32;
  /*
    UN NOM LONG PASSE À LA LIGNE, IL NE SE COUPE PLUS : la feuille a la place,
    et c'est ici qu'on lit de quel logement il s'agit. Au plus grand corps qui
    le loge en deux lignes.
  */
  const titreA = (corps: number) => wrapText(ctx.name, corps, w, true);
  const corpsTitre =
    [26, 22, 19].find((t) => titreA(t).length <= 2 && titreA(t).every((l) => fitText(l, t, w, true) === l)) ?? 16;
  const [titre1, ...titreSuite] = titreA(corpsTitre);
  d.text(fitText(titre1 ?? '', corpsTitre, w, true), x0, y, corpsTitre, INK, { bold: true, align: 'left' });
  if (titreSuite.length > 0) {
    y -= corpsTitre + 4;
    d.text(fitText(titreSuite.join(' '), corpsTitre, w, true), x0, y, corpsTitre, INK, { bold: true, align: 'left' });
  }
  y -= 20;
  // L'adresse d'abord : c'est par elle qu'on reconnaît un logement.
  if (ctx.address) {
    const corps = [12, 11, 10].find((t) => fitText(ctx.address!, t, w) === ctx.address) ?? 10;
    d.text(fitText(ctx.address, corps, w), x0, y, corps, INK, { align: 'left' });
    y -= 16;
  }
  if (ctx.client) {
    d.text(fitText(`${ctx.particulier ? 'Propriétaire' : 'Client'} : ${ctx.client}`, 10, w), x0, y, 10, GREY, { align: 'left' });
    y -= 15;
  }
  if (niveaux && niveaux.length > 1) {
    d.text(fitText(`${niveaux.length} niveaux : ${niveaux.map((x) => x.nom).join(', ')}`, 10, w), x0, y, 10, GREY, {
      align: 'left',
    });
    y -= 15;
  }

  // Ses chiffres, sur tous les niveaux du logement.
  let nPieces = 0;
  let sol = 0;
  let habitable = 0;
  let avecHabitable = false;
  let aVerifier = 0;
  let toutFerme = true;
  for (const c of niveaux ? niveaux.map((x) => x.ctx) : [ctx]) {
    const parts = roomParts(c.walls, c.rooms);
    nPieces += parts.length;
    toutFerme = toutFerme && parts.every((p) => !!p.surface?.exact);
    // La somme des surfaces écrites au métré, à deux décimales (revue « Nadia »).
    sol = sommeEcrite([sol, ...parts.map((p) => p.surface?.area ?? 0)]);
    const hab = surfacesHabitables(
      (c.rooms ?? []).map((r) => ({
        id: r.id,
        name: c.roomNames[r.id],
        releve: (r as { releve?: { plafond?: PlafondDeLaPiece | null } | null }).releve,
      })),
      parts,
      c.objects,
    );
    habitable = sommeEcrite([habitable, hab.total]);
    avecHabitable = avecHabitable || hab.pieces.length > 0;
    aVerifier += hab.aVerifier;
  }
  const two = (v: number) => String(v).padStart(2, '0');
  const leJour = (t: Date) => `${two(t.getDate())}/${two(t.getMonth() + 1)}/${t.getFullYear()}`;
  const edite = leJour(new Date());
  // Le jour du relevé, quand il n'est pas celui de l'export (revue « structure »).
  const releve = ctx.releveLe ? leJour(new Date(ctx.releveLe)) : null;
  const cases: [string, string][] = [
    // Une pièce restée ouverte : la surface est approchée, et elle le dit
    // (revue « Malik » : « 129,4 m² » sous une mezzanine ouverte).
    ['Surface au sol', `${toutFerme ? '' : '≈ '}${frM2(sol)} m²`],
    // Seulement quand elle dit AUTRE CHOSE que la surface au sol : deux
    // cases au même chiffre se lisaient comme une erreur (revues du dossier).
    // « À vérifier » dans l'intitulé : dans le chiffre, il débordait de sa
    // case (revues « Léon » et « Malik »).
    ...(avecHabitable && (Math.abs(habitable - sol) >= 0.05 || aVerifier > 0)
      ? ([
          [aVerifier > 0 ? 'Habitable, à vérifier' : 'Habitable estimée', `≈ ${frM2(habitable)} m²`],
        ] as [string, string][])
      : []),
    ['Pièces', String(nPieces)],
    releve && releve !== edite ? ['Relevé le', releve] : ['Édité le', edite],
  ];
  /** La bande des chiffres, entre la vue et le contenu. */
  const FAITS = 44;

  /*
    LE CONTENU DÉCIDE DE SA PLACE — avec les deux parties et une ligne par
    pièce sous les murs de face, la liste peut être longue : la vue d'ensemble
    lui cède ce qu'il faut, et disparaît plutôt que de se réduire à une
    vignette illisible. Courte, elle rend sa place à la vue.

    AVANT DE DISPARAÎTRE, LES PIÈCES SE SERRENT, à la suite sur quelques
    lignes : c'est la seule vue 3D du dossier, et onze pièces l'effaçaient.
  */
  const basDe = (lignes: LigneDuContenu[]) =>
    FRAME.y + TITLE_H + 52 + lignes.reduce((h, l) => h + PAS_DU_CONTENU[l.sorte], 0);
  /** Ce qui reste à la vue, une fois les chiffres et la liste posés. */
  const resteALaVue = (lignes: LigneDuContenu[]) => y - 12 - (basDe(lignes) + FAITS);
  const montrerLaVue = avecVue && ctx.walls.length > 0;
  let contenu = contenuDuDossier(suite);
  if (montrerLaVue && resteALaVue(contenu) <= 120) {
    const serre = serrerLesPieces(contenu, w - 34);
    if (resteALaVue(serre) > 120) contenu = serre;
  }
  /*
    LA LISTE NE MONTE PAS SUR LES CHIFFRES — relecture des documents : une
    maison de quatre niveaux posait « Contenu du dossier » sur ses trois
    cases. Sans place pour la vue, les pièces se serrent aussi ; puis les
    lignes se rapprochent, juste de ce qu'il faut.
  */
  const plafond = y - 8 - FAITS;
  if (basDe(contenu) > plafond) contenu = serrerLesPieces(contenu, w - 34);
  const hauteurDesLignes = contenu.reduce((h, l) => h + PAS_DU_CONTENU[l.sorte], 0);
  const serrage = Math.max(0.8, Math.min(1, (plafond - FRAME.y - TITLE_H - 52) / Math.max(1, hauteurDesLignes)));
  const pasDe = (l: LigneDuContenu) => PAS_DU_CONTENU[l.sorte] * serrage;
  const voit = montrerLaVue && resteALaVue(contenu) > 120;
  // Sans vue, la liste suit les chiffres au lieu de pendre en bas de page.
  const hautDuContenu = voit ? basDe(contenu) : plafond;
  const basVue = hautDuContenu + FAITS;
  cases.forEach(([mot, valeur], i) => {
    const cx = x0 + (i * w) / cases.length;
    const retrait = i === 0 ? 0 : 12;
    if (i > 0) d.line(cx, basVue - 6, cx, basVue - 34, 0.6, GREY_LIGHT);
    d.text(mot.toUpperCase(), cx + retrait, basVue - 12, 7, GREY, { align: 'left' });
    d.text(valeur, cx + retrait, basVue - 30, 14, INK, { bold: true, align: 'left' });
  });
  if (voit) {
    draw3DView(
      d,
      ctx.walls,
      ctx.openings,
      ctx.objects,
      { x: x0, y: basVue, w, h: y - 12 - basVue },
      // Sans zoom : `draw3DView` cadre alors sur ce qu'il dessine vraiment, au
      // plus grand dans la case. Un agrandissement fixe rognait les studios.
      DEFAULT_PDF_VIEWS[0],
      {
        showDims: false,
        showSurfaces: ctx.showSurfaces,
        floors: ctx.floors,
        roomNames: ctx.roomNames,
        rooms: ctx.rooms,
        fixtures: [],
        lampes: ctx.lampes,
      },
    );
  }

  /*
    LE CONTENU DU DOSSIER — une ligne par sorte de feuille, avec ses
    numéros : un dossier de trente murs de face ne déroule pas trente
    lignes, il dit « Élévations, 6 à 35 », puis où est chaque pièce.
  */
  let yl = hautDuContenu - 22;
  d.text('Contenu du dossier', x0, yl, TITRE_H2, INK, { bold: true, align: 'left' });
  yl -= 6;
  d.line(x0, yl, x0 + w, yl, 0.6, INK);
  for (const l of contenu) {
    if (yl - pasDe(l) < FRAME.y + TITLE_H + 10) break;
    yl -= pasDe(l);
    if (l.sorte === 'partie') {
      d.text(l.texte.toUpperCase(), x0, yl, 8, GREY, { bold: true, align: 'left' });
      continue;
    }
    const retrait = l.sorte === 'piece' ? 16 : 0;
    const corps = l.sorte === 'piece' ? 9 : 10;
    const pages = l.pages;
    const largeurPages = largeurDuTexte(pages, corps);
    d.text(fitText(l.texte, corps, w - retrait - largeurPages - 16), x0 + retrait, yl, corps, l.sorte === 'piece' ? GREY : INK, {
      align: 'left',
    });
    d.text(pages, x0 + w, yl, corps, GREY, { align: 'right' });
  }

  drawSheetChrome(d, {
    project: ctx.name,
    filename: ctx.filename,
    client: ctx.client,
    particulier: ctx.particulier,
    entreprise: ctx.entreprise,
    address: ctx.address,
    sheetTitle: 'Page de garde',
    sheet,
    scaleLabel: null,
    releveLe: ctx.releveLe,
  });
  return d.stream();
}

/**
 * Le nom de chaque pièce sur un document : le sien, ou « Pièce n », rangée
 * parmi les seules pièces qui n'en ont pas.
 */
export function nomsDesPieces(
  rooms: { id: string; name?: string }[] | undefined,
  noms: Record<string, string> | undefined,
): Record<string, string> {
  const out: Record<string, string> = { ...(noms ?? {}) };
  let rang = 0;
  for (const r of rooms ?? []) {
    const nom = (out[r.id] ?? r.name ?? '').trim();
    out[r.id] = nom || `Pièce ${++rang}`;
  }
  return out;
}

/** Une feuille du dossier, telle que le sommaire la nomme. */
export interface FeuilleDuDossier {
  genre:
    | 'garde'
    | 'plan'
    | 'phases'
    | 'metre'
    | 'menuiseries'
    | 'existant'
    | 'gaines'
    | 'perspective'
    | 'elevation'
    | 'unifilaire';
  titre: string;
}

/**
 * LES CHAMPS DU CONTEXTE QUE TOUTES LES FEUILLES NE LISENT PAS — les
 * réglages d'affichage, et ce qui relie le plan aux autres feuilles.
 *
 * Tout le reste du contexte (la maçonnerie, les pièces, l'appareillage, le
 * plafond, le cartouche…) compte pour chaque feuille. Ceux-ci ne comptent
 * que pour celles qui les lisent — relevé au code, champ par champ, et tenu
 * par `maj-export.test.ts`, qui bascule chacun et vérifie que les autres
 * feuilles n'ont pas bougé d'un octet :
 *   — `planPage` (plan, avant/après, gaines) lit les surfaces, la couleur
 *     des baies, les repères des menuiseries, les murs numérotés, le
 *     cheminement et les repères de circuit ;
 *   — `threeDPage` (perspectives) lit les surfaces, les textures, la couleur
 *     des baies et les repères 3D ;
 *   — `dessinerUneFace` (murs de face) lit les murs numérotés ;
 *   — la page de garde est tenue pour tout lire.
 */
type ChampSelectif =
  | 'showSurfaces'
  | 'showTextures'
  | 'colorOpenings'
  | 'reperes3D'
  | 'reperesMenuiseries'
  | 'mursNumerotes'
  | 'routes'
  | 'circuitsDesAppareils';
const CHAMPS_SELECTIFS: readonly ChampSelectif[] = [
  'showSurfaces',
  'showTextures',
  'colorOpenings',
  'reperes3D',
  'reperesMenuiseries',
  'mursNumerotes',
  'routes',
  'circuitsDesAppareils',
];
/** Ce que `planPage` lit de ces champs. */
const LU_PAR_LE_PLAN: readonly ChampSelectif[] = [
  'showSurfaces',
  'colorOpenings',
  'reperesMenuiseries',
  'mursNumerotes',
  'routes',
  'circuitsDesAppareils',
];
/** Le plan coté et les avant/après passent `routes: undefined` : le cheminement n'y est pas. */
const LU_PAR_LE_PLAN_SANS_GAINES = LU_PAR_LE_PLAN.filter((c) => c !== 'routes');
const LU_PAR_LA_PERSPECTIVE: readonly ChampSelectif[] = ['showSurfaces', 'showTextures', 'colorOpenings', 'reperes3D'];
const LU_PAR_LES_FACES: readonly ChampSelectif[] = ['mursNumerotes'];
const RIEN_DE_SELECTIF: readonly ChampSelectif[] = [];

/**
 * CE DONT UNE FEUILLE DÉPEND — sa clé dans le cache du dossier.
 *
 * Le contexte qu'elle reçoit (sans les champs sélectifs qu'elle ne lit
 * pas), et TOUT ce que sa fabrication capture d'autre : ses arguments.
 * Une feuille dont la fabrication change doit changer ici aussi : une
 * dépendance oubliée, c'est une feuille périmée dans le PDF.
 */
interface DependancesDeLaFeuille {
  ctx: SheetContext;
  lit: readonly ChampSelectif[] | 'tout';
  args: unknown[];
}

/**
 * Une feuille telle que la page de garde et les signets l'annoncent : le
 * titre qu'elle porte (`intitule`), sa partie du dossier, et les pièces
 * qu'elle montre (pour les murs de face).
 */
interface FeuilleAnnoncee extends FeuilleDuDossier {
  /** Le titre imprimé SUR la feuille : le sommaire dit le même. */
  intitule: string;
  partie: 'logement' | 'electricite' | 'garde';
  pieces?: string[];
  /** Son étage, dans une maison : un groupe de feuilles n'en mêle jamais deux. */
  niveau?: string;
}

/** Une feuille prévue, et la façon de la fabriquer une fois numérotée. */
interface FeuillePlanifiee extends FeuilleAnnoncee {
  fabriquer: (numero: string) => ReturnType<typeof planPage>;
  depend: DependancesDeLaFeuille;
}

function planifierUnNiveau(
  scan: ScanForPdf,
  include3D: boolean,
  opts: PdfOptions,
  /** Le préfixe des images : deux niveaux n'ont pas le droit au même nom. */
  prefixe = '',
): { feuilles: FeuillePlanifiee[]; images: PdfImage[]; ctx: SheetContext } {
  /*
    UNE PIÈCE SANS NOM S'APPELLE PAREIL SUR TOUTES LES FEUILLES — revue
    « Thomas » : le plan n'en disait rien, le métré la nommait « Pièce 3 »,
    et une enfilade commençait à « Pièce 2 ». Elle reçoit ici son nom, une
    fois, rangée parmi les seules pièces sans nom.
  */
  scan = { ...scan, roomNames: nomsDesPieces(scan.rooms, scan.roomNames) };
  const filename = pdfFilename(scan.name);
  const withMetre = opts.metre ?? true;
  /* La feuille de l existant : seulement si un tableau a ete releve. */
  const existant = opts.existant?.departs.length ? opts.existant : null;
  // Les schémas ne s'impriment que s'il y a une installation à montrer.
  const schemas = opts.schemas ?? null;
  const withSchema = !!schemas && schemas.rows.length > 0 && !opts.schemaAilleurs;

  const murs = opts.elevations
    ? elevationWalls(
        ctxTemporaire(scan),
        opts.toutesElevations,
        // Un mur photographié mérite sa feuille : sinon la vignette qu'on
        // est allé chercher sur le chantier n'arrive nulle part.
        new Set((scan.photos ?? []).map((p) => p.wallId)),
      )
    : [];
  /**
   * Les photos, prêtes à être posées : TOUTES celles de chaque mur, dans
   * l'ordre où elles ont été prises.
   *
   * Une photo illisible — fichier tronqué, format inattendu — est
   * simplement laissée de côté : la feuille sort sans elle. Un dossier
   * qui refuse de s'exporter serait bien pire qu'un dossier sans photo.
   */
  const photos = new Map<string, { im: PdfImage; along?: number }[]>();
  const images: PdfImage[] = [];
  /*
    N'EMBARQUE QUE CE QUI SE VOIT — revue des exports : la bande d'un mur
    montre trois vignettes (« +2 » pour le reste, voir `dessinerUneFace`),
    mais les cinq partaient dans le fichier, et celles d'un mur sans feuille
    d'élévation aussi. Toutes restent comptées ; seules les montrées pèsent.
  */
  const avecFeuille = new Set(murs.flatMap((m) => m.entier?.ids ?? [m.wall.id]));
  (scan.photos ?? []).forEach((p, i) => {
    const im = pdfImage(`${prefixe}Im${i}`, p.base64);
    if (!im) return;
    const lot = photos.get(p.wallId) ?? [];
    lot.push({ im, along: p.along });
    photos.set(p.wallId, lot);
    if (lot.length <= PHOTOS_PAR_MUR && avecFeuille.has(p.wallId)) images.push(im);
  });
  // Trois feuilles : l'unifilaire hors sol, puis les deux schémas sur le
  // plan. Les tracés viennent des mêmes cheminements que le métré.
  // Au moins une perspective quand on en demande : sans réglage, c'est la
  // vue de trois quarts par défaut. Sauf sans le moindre mur — la
  // perspective d'un logement vide est une page blanche, pas une feuille.
  const vues =
    scan.walls.length === 0
      ? []
      : opts.views && opts.views.length > 0
        ? opts.views
        : [...DEFAULT_PDF_VIEWS];
  /*
    LA FEUILLE DES GAINES existe des qu'un cheminement a ete calcule : c'est
    l'appelant qui decide de le fournir, et le fournir veut dire qu'on veut
    la feuille.
  */
  const withGaines = (scan.routes?.length ?? 0) > 0;
  const ctx: SheetContext = {
    name: scan.name,
    niveau: scan.niveau,
    mursNumerotes: [...new Set(murs.map((m) => m.wall.id))],
    filename,
    client: scan.client,
    address: scan.address,
    particulier: scan.particulier,
    modeElec: scan.modeElec,
    entreprise: scan.entreprise ?? null,
    releveLe: scan.releveLe,
    reperes3D: opts.reperes3D ?? true,
    reperesMenuiseries: opts.metre ?? true,
    walls: scan.walls,
    openings: scan.openings,
    objects: scan.objects,
    floors: scan.floors ?? {},
    roomNames: scan.roomNames ?? {},
    rooms: scan.rooms,
    fixtures: scan.fixtures ?? [],
    lampes: scan.lampes,
    routes: scan.routes,
    circuitsDesAppareils: schemas?.marks,
    ceiling: opts.ceiling ?? [],
    notes: scan.notes,
    mesures: scan.mesures,
    north: scan.north ?? null,
    colorOpenings: opts.colorOpenings ?? false,
    showSurfaces: opts.surfaces ?? true,
    showTextures: opts.textures ?? false,
  };
  /*
    LE PLAN D'ENSEMBLE NE PORTE PLUS LES GAINES.

    Relevé du patron : « on y voit plein de traits incompréhensibles ». Le
    cheminement part sur sa feuille — voir `gainesPage` — et le plan
    d'ensemble redevient ce qu'il est : la maçonnerie, l'appareillage et
    leurs cotes.
  */
  /*
    DEUX PARTIES, DANS L'ORDRE OÙ ON LES LIT — revue « structure » : la
    partie de l'électricien était éclatée (tableau feuille 6, gaines 7,
    unifilaire 22), et le plan des gaines renvoyait au schéma quinze feuilles
    plus loin. D'abord LE LOGEMENT (la perspective, le plan, le métré, les
    menuiseries, les finitions), puis L'ÉLECTRICITÉ (le tableau, son schéma,
    le plan des gaines, et chaque mur équipé). Sans électricité, les murs de
    face suivent le logement.
  */
  const logement: FeuillePlanifiee[] = [];
  const electricite: FeuillePlanifiee[] = [];
  const faces: FeuillePlanifiee[] = [];
  const LOGEMENT = 'logement' as const;
  const ELEC = 'electricite' as const;
  if (include3D) {
    /*
      LA PERSPECTIVE QUI REDIT LA GARDE S'EN VA — relevé des revues du
      dossier : la même vue, sous le même angle, ouvrait le dossier et
      occupait une feuille avec 70 % de blanc. Un autre angle, réglé à
      l'export, garde sa feuille. SAUF COTÉE — revue « structure » : la vue
      de la garde n'est ni cotée ni entière (elle est rognée pour remplir sa
      case) ; avec les cotes 3D, la perspective du même angle apprend
      quelque chose et reste.

      ET LES AUTRES SE RENUMÉROTENT — revue « Thomas » : trois vues
      imprimaient « Perspective 2 » et « Perspective 3 », sans 1.
    */
    const cotee = opts.measures3D ?? true;
    const gardees = vues.filter((v) => !(opts.garde && !cotee && memeAngle(v, DEFAULT_PDF_VIEWS[0])));
    gardees.forEach((v, i) => {
      const titre = gardees.length > 1 ? `Perspective ${i + 1}` : 'Perspective';
      logement.push({
        genre: 'perspective',
        titre,
        // Le titre que porte la feuille (voir `threeDPage`).
        intitule: cotee ? `${titre} cotée` : titre,
        partie: LOGEMENT,
        fabriquer: (n) => threeDPage(ctx, n, v, cotee, i + 1, gardees.length),
        depend: { ctx, lit: LU_PAR_LA_PERSPECTIVE, args: [v, cotee, i + 1, gardees.length] },
      });
    });
  }
  /*
    LE PLAN D'ENSEMBLE NE PORTE PLUS LES GAINES.

    Relevé du patron : « on y voit plein de traits incompréhensibles ». Le
    cheminement part sur sa feuille — voir `gainesPage` — et le plan
    d'ensemble redevient ce qu'il est : la maçonnerie, l'appareillage et
    leurs cotes.
  */
  const coupe = decouperLePlan(ctx);
  logement.push({
    genre: 'plan',
    titre: 'Plan coté',
    intitule: 'Plan d’ensemble coté',
    partie: LOGEMENT,
    fabriquer: (n) =>
      coupe
        ? planPage(
            // L'ensemble situe : la maçonnerie, les noms, les cotes de façade.
            { ...ctx, routes: undefined, fixtures: [], ceiling: [], objects: [], notes: [], mesures: [], reperesMenuiseries: false, mursNumerotes: [] },
            n,
            opts.plan,
            opts.measures2D ?? true,
            { title: 'Plan d’ensemble coté', sub: `Cotes de façade. Le détail de chaque pièce est aux feuilles ${lettresDes(coupe)}.`, coupe },
          )
        : planPage({ ...ctx, routes: undefined }, n, opts.plan, opts.measures2D ?? true),
    depend: { ctx, lit: LU_PAR_LE_PLAN_SANS_GAINES, args: [opts.plan, opts.measures2D ?? true] },
  });
  for (const zone of coupe?.zones ?? []) {
    logement.push({
      genre: 'plan',
      titre: `Plan coté, zone ${zone.lettre}`,
      intitule: `Plan coté, zone ${zone.lettre}`,
      partie: LOGEMENT,
      fabriquer: (n) =>
        planPage({ ...ctx, routes: undefined }, n, undefined, opts.measures2D ?? true, {
          title: `Plan coté, zone ${zone.lettre}`,
          coupe: { ...coupe!, ici: zone },
        }),
      // La découpe se déduit des murs et des pièces du contexte : la lettre suffit.
      depend: { ctx, lit: LU_PAR_LE_PLAN_SANS_GAINES, args: [zone.lettre, opts.measures2D ?? true] },
    });
  }
  /*
    AVANT ET APRÈS LES TRAVAUX — relevé du patron, dossier d'architecte à
    l'appui : dès qu'un mur est marqué « à démolir » ou « à créer », le
    dossier porte l'ÉTAT EXISTANT (les murs à démolir en jaune, ceux à créer
    pas encore là) et le PROJET (les murs créés en rouge, les démolis en
    tirets) — voir `mursDeLaPhase`. Le plan coté, lui, montre les deux. Ces
    feuilles sont d'architecture : ni appareillage, ni plafond.
  */
  if (aDesTravaux(scan.walls)) {
    /*
      LES REPÈRES P1, F1, B1 SUR LA FEUILLE « PROJET » — revue « architecte » :
      c'est elle qu'on lit avec le carnet des menuiseries (les baies à
      poser y sont), et elle n'en portait aucun. Ceux du carnet, sur toutes
      les baies : une baie du mur démoli ne décale pas la numérotation.
    */
    const reperesDuCarnet = new Map(
      carnetDesMenuiseries(ctx.walls, ctx.openings, ctx.rooms, ctx.roomNames).map((l) => [l.id, l.repere] as const),
    );
    for (const phase of ['existant', 'projet'] as const) {
      const m = mursDeLaPhase(ctx.walls, ctx.openings, phase, porteurDe);
      const titre = phase === 'existant' ? 'État existant' : 'Projet';
      logement.push({
        genre: 'phases',
        titre,
        intitule: titre,
        partie: LOGEMENT,
        fabriquer: (n) =>
          planPage(
            {
              ...ctx,
              walls: m.walls,
              openings: m.openings,
              routes: undefined,
              fixtures: [],
              ceiling: [],
              lampes: undefined,
              reperesMenuiseries: phase === 'projet' ? ctx.reperesMenuiseries : false,
              reperesDuCarnet,
            },
            n,
            opts.plan,
            opts.measures2D ?? true,
            phase === 'existant'
              ? { title: 'État existant', sub: 'Avant travaux : les murs à démolir en jaune.', hideLegend: true }
              : { title: 'Projet', sub: 'Après travaux : les murs à créer en rouge, les murs démolis en tirets.', hideLegend: true },
          ),
        // `m` et les repères du carnet se déduisent du contexte : la phase suffit.
        depend: { ctx, lit: LU_PAR_LE_PLAN_SANS_GAINES, args: [phase, opts.plan, opts.measures2D ?? true] },
      });
    }
  }
  if (withMetre) {
    const pages = feuillesDuMetre(scan.walls, scan.rooms);
    const ensemble = metreEtMenuiseriesEnsemble(ctx);
    for (let page = 1; page <= pages; page++) {
      logement.push({
        genre: 'metre',
        titre: ensemble ? 'Métré, portes et fenêtres' : page > 1 ? 'Métré (suite)' : 'Métré',
        // Le titre que porte la feuille (voir `metrePage`).
        intitule: ensemble ? 'Métré, portes et fenêtres' : page > 1 ? 'Métré par pièce, suite' : 'Métré par pièce',
        partie: LOGEMENT,
        fabriquer: (n) => metrePage(ctx, n, { page, pages }, ensemble),
        depend: { ctx, lit: RIEN_DE_SELECTIF, args: [page, pages, ensemble] },
      });
    }
    // Les menuiseries suivent le métré : les baies de chaque pièce, cotées.
    const pagesMenuiseries = ensemble ? 0 : feuillesDesMenuiseries(ctx);
    for (let page = 1; page <= pagesMenuiseries; page++) {
      logement.push({
        genre: 'menuiseries',
        titre: page > 1 ? 'Portes et fenêtres (suite)' : 'Portes et fenêtres',
        intitule: page > 1 ? 'Portes et fenêtres, suite' : 'Portes et fenêtres',
        partie: LOGEMENT,
        fabriquer: (n) => menuiseriesPage(ctx, n, { page, pages: pagesMenuiseries }),
        depend: { ctx, lit: RIEN_DE_SELECTIF, args: [page, pagesMenuiseries] },
      });
    }
  }
  /*
    L'ÉLECTRICITÉ, DANS L'ORDRE DU CHANTIER : ce qu'il y a au tableau, son
    schéma, puis par où passent les gaines — le plan des gaines dit « le
    compte de fils est celui du schéma », le schéma est juste avant.
  */
  if (existant) {
    // Déduit du plan, il ne se présente pas comme un relevé (revue « Marc »).
    const titre = existant.projete ? TITRE_TABLEAU_PROJETE : 'Tableau existant';
    electricite.push({
      genre: 'existant',
      titre,
      intitule: existant.projete ? TITRE_TABLEAU_PROJETE : 'Installation existante',
      partie: ELEC,
      fabriquer: (n) => existantPage(ctx, n, existant),
      depend: { ctx, lit: RIEN_DE_SELECTIF, args: [existant] },
    });
  }
  if (withSchema && schemas) {
    /**
     * LE SCHÉMA HORS SOL : l'unifilaire.
     *
     * Le dossier portait aussi les deux mêmes schémas POSÉS SUR LE PLAN,
     * un par mode de tracé. Ils promettaient de montrer où passe chaque
     * départ et ne montraient qu'un écheveau : sur un logement réel, une
     * dizaine de circuits se croisent, et aucun d'eux ne se suit à l'œil.
     * Le cheminement se lit sur le plan des gaines, l'architecture sur
     * l'unifilaire.
     *
     * PLUS DE FEUILLE MULTIFILAIRE — relevé unanime des revues du dossier :
     * des traits de couleur parallèles, sans appareil ni borne, qui
     * annonçaient des navettes là où chaque pièce est en simple allumage.
     */
    const sch = schemas;
    const quoi = sch.maison ? { ...scan, ...sch.maison } : scan;
    const auPlafond = sch.maison?.ceiling ?? opts.ceiling ?? [];
    const ctxSchema = sch.maison ? { ...ctx, name: sch.maison.nom } : ctx;
    const detail = detailDesDeparts(quoi, sch.marks, sch.rows, auPlafond);
    const pages = feuillesUnifilaires(sch.rows, sch.differentials, detail).length;
    for (let page = 1; page <= pages; page++) {
      electricite.push({
        genre: 'unifilaire',
        titre: page > 1 ? 'Schéma unifilaire (suite)' : 'Schéma unifilaire',
        intitule: page > 1 ? 'Schéma unifilaire, suite' : 'Schéma unifilaire',
        partie: ELEC,
        fabriquer: (n) => unifilairePage(ctxSchema, n, sch.rows, sch.differentials, detail, page),
        depend: { ctx, lit: RIEN_DE_SELECTIF, args: [sch.rows, sch.differentials, sch.marks, scan, opts.ceiling ?? [], page] },
      });
    }
  }
  /*
    LE CHEMINEMENT : le tableau de tirage se lit sous le tracé, sur la même
    feuille — celui qui commande la couronne a tout sous les yeux.
  */
  if (withGaines) {
    // Les seuls départs tracés sur ce niveau : le tableau, lui, est celui de la maison.
    const ici = new Set((scan.routes ?? []).map((r) => schemas?.marks.get(r.id)));
    const rangs = (schemas?.rows ?? []).filter((r) => !schemas?.maison || ici.has(r.mark));
    /*
      COUPÉ, PAS DE FEUILLE D'ENSEMBLE : au 1:125, trente circuits partant du
      tableau n'étaient qu'un écheveau. Chaque zone ne porte que les gaines qui
      y arrivent, et le tirage a sa feuille.
    */
    for (const zone of coupe?.zones ?? [undefined]) {
      const quoi = zone ? `Plan des gaines, zone ${zone.lettre}` : 'Plan des gaines';
      const routes = zone ? (ctx.routes ?? []).filter((x) => arriveDansLaZone(ctx.walls, x.path, zone)) : ctx.routes;
      const arrivent = new Set((routes ?? []).map((x) => schemas?.marks.get(x.id)));
      const lignes = zone ? rangs.filter((x) => arrivent.has(x.mark)) : rangs;
      electricite.push({
        genre: 'gaines',
        titre: quoi,
        intitule: quoi,
        partie: ELEC,
        fabriquer: (n) =>
          gainesPage(zone ? { ...ctx, routes } : ctx, n, lignes, opts.tableauA, zone ? { ...coupe!, ici: zone } : undefined),
        // `gainesPage` dessine sur `planPage`, cheminement compris.
        depend: { ctx, lit: LU_PAR_LE_PLAN, args: [rangs, opts.tableauA, zone?.lettre] },
      });
    }
    if (coupe || tirageAPart(rangs.length)) {
      electricite.push({
        genre: 'gaines',
        titre: 'Tirage des gaines',
        intitule: 'Tirage des gaines',
        partie: ELEC,
        fabriquer: (n) => tiragePage(ctx, n, rangs),
        depend: { ctx, lit: RIEN_DE_SELECTIF, args: [rangs] },
      });
    }
  }
  // Les photos d'un mur vont à sa PREMIÈRE feuille : celle de la face de
  // la pièce qui l'a relevé, d'où on l'a photographié (la première de
  // `elevationWalls`).
  const clichesDe = new Map<FaceAElever, { im: PdfImage; along?: number }[]>();
  {
    const dejaPhotographie = new Set<string>();
    for (const f of murs) {
      const siens = (f.entier?.ids ?? [f.wall.id]).filter((id) => !dejaPhotographie.has(id));
      clichesDe.set(
        f,
        siens.flatMap((id) =>
          (photos.get(id) ?? []).map((x) =>
            f.entier && x.along !== undefined
              ? { ...x, along: dUnSeulTenant({ walls: [], photos: [{ wallId: id, along: x.along }] }, f.entier).photos[0].along }
              : x,
          ),
        ),
      );
      for (const id of siens) dejaPhotographie.add(id);
    }
  }
  /*
    DEUX FACES PAR FEUILLE quand elles vont ensemble (même pièce, ou les
    deux faces d'une cloison), qu'aucune ne porte de photo, et que l'échelle
    commune reste lisible : au 1:50 au moins. Voir `elevationsDeDeuxFaces`.
  */
  const pieceDe = (f: FaceAElever) => f.entier?.piece ?? pieceDuCote(f.wall, f.cote, ctx.walls, ctx.rooms ?? []);
  const echelleCommune = (a: FaceAElever, b: FaceAElever): EchelleChoisie | null => {
    const cadre = cadreDeDeuxFaces(ctx, a, b);
    const zoneMoitie = zoneDeLaFace({ haut: cadre.haut, bas: cadre.milieu + 4 }, false);
    const e = [a, b].map((f) => {
      const len = wallFace(f.wall, wallQuads(ctxDeLaFace(ctx, f).walls).get(f.wall.id), f.cote).len;
      return echelleElevation(zoneMoitie.w, zoneMoitie.h, len, f.wall.height);
    });
    const pire = e[0].ratio >= e[1].ratio ? e[0] : e[1];
    return pire.ratio <= 50 ? pire : null;
  };
  /*
    UNE LÉGENDE QUI DIT QUELLE PIÈCE — revue de l'export : le sommaire porte
    la pièce et l'orientation, en court : « Mur 1 · Séjour N », « Murs 2 et
    3 · Chambre », « Mur 12 · Salle d'eau / Entrée ».

    ET LE NUMÉRO DU PLAN — revue « structure » : le sommaire comptait les
    FACES (« Murs 20-21 »), les feuilles et le plan numérotent les MURS
    (« Mur 16 ») ; à partir de la première cloison vue des deux côtés, plus
    rien ne concordait. C'est `wallNumbers`, celui que la feuille imprime.
  */
  // Le découpage des pièces, calculé au premier mur nommé seulement : sans
  // murs de face, le sommaire ne le paie pas.
  let parties: ReturnType<typeof roomParts> | null = null;
  const partiesDesPieces = () => (parties ??= roomParts(ctx.walls, ctx.rooms));
  const AIRE_COURTE: Record<string, string> = {
    nord: 'N',
    'nord-est': 'NE',
    est: 'E',
    'sud-est': 'SE',
    sud: 'S',
    'sud-ouest': 'SO',
    ouest: 'O',
    'nord-ouest': 'NO',
  };
  const pieceDeLaFace = (f: FaceAElever) => pieceDe(f) ?? roomOf(f.wall);
  const nomDeLaPiece = (f: FaceAElever) => ctx.roomNames[pieceDeLaFace(f)] ?? '';
  const legendeDeLaFace = (f: FaceAElever) => {
    const centre = partiesDesPieces().find((p) => p.roomId === pieceDeLaFace(f))?.labelAt;
    const aire = centre ? wallCardinal(f.wall, centre, ctx.north ?? null, f.cote) : null;
    return [nomDeLaPiece(f), aire ? AIRE_COURTE[aire] ?? '' : ''].filter(Boolean).join(' ');
  };
  const numeros = murs.length > 0 ? wallNumbers(ctx) : new Map<string, number>();
  const numeroDe = (f: FaceAElever) => numeros.get(f.wall.id) ?? 0;
  /*
    RANGÉES PAR PIÈCE — revue « structure » : rangées mur par mur, les faces
    du séjour tombaient sur cinq feuilles éparses. Chaque pièce garde ses
    murs ensemble, dans l'ordre des pièces du relevé ; les deux faces d'une
    même cloison vont ensemble d'abord, sur une feuille, sous la pièce de la
    première.
  */
  const rangDesPieces = new Map((ctx.rooms ?? []).map((r, i) => [r.id, i] as const));
  const rangDe = (f: FaceAElever) => rangDesPieces.get(pieceDeLaFace(f)) ?? Number.MAX_SAFE_INTEGER;
  const ordre = murs
    .map((f, i) => ({ f, i }))
    .sort((p, q) => rangDe(p.f) - rangDe(q.f) || p.i - q.i)
    .map((x) => x.f);
  const prises = new Set<FaceAElever>();
  const sansPhoto = (f: FaceAElever) => (clichesDe.get(f) ?? []).length === 0;
  for (const a of ordre) {
    if (prises.has(a)) continue;
    prises.add(a);
    // Le partenaire : l'autre face de la même cloison, sinon la face suivante, de la même pièce.
    const libres = ordre.filter((f) => !prises.has(f));
    const b =
      libres.find((f) => f.wall.id === a.wall.id) ??
      (libres.length > 0 && pieceDe(a) !== null && pieceDe(libres[0]) === pieceDe(a) ? libres[0] : undefined);
    const commune = b && sansPhoto(a) && sansPhoto(b) ? echelleCommune(a, b) : null;
    if (b && commune) {
      prises.add(b);
      const memeMur = a.wall.id === b.wall.id;
      const deux = [...new Set([nomDeLaPiece(a), nomDeLaPiece(b)].filter(Boolean))];
      const titre = memeMur
        ? `Mur ${numeroDe(a)}${deux.length ? ` · ${deux.join(' / ')}` : ''}`
        : `Murs ${numeroDe(a)} et ${numeroDe(b)}${nomDeLaPiece(a) ? ` · ${nomDeLaPiece(a)}` : ''}`;
      faces.push({
        genre: 'elevation',
        titre,
        intitule: `${memeMur ? 'Élévation' : 'Élévations'} — ${titre}`,
        partie: ELEC,
        pieces: deux,
        fabriquer: (n) => elevationsDeDeuxFaces(ctx, n, a, b, commune, titre),
        depend: { ctx, lit: LU_PAR_LES_FACES, args: [a, b, commune] },
      });
      continue;
    }
    const cliches = clichesDe.get(a) ?? [];
    const quoi = legendeDeLaFace(a);
    const titre = `Mur ${numeroDe(a)}${quoi ? ` · ${quoi}` : ''}`;
    faces.push({
      genre: 'elevation',
      titre,
      intitule: `Élévation — ${titre}`,
      partie: ELEC,
      pieces: nomDeLaPiece(a) ? [nomDeLaPiece(a)] : [],
      fabriquer: (n) => elevationPage(ctxDeLaFace(ctx, a), n, a.wall, cliches, a.cote, titre),
      // Une photo compte par ce que la page en écrit : son nom, sa taille,
      // sa cote — pas ses octets, qui vont au document, pas à la page.
      depend: {
        ctx,
        lit: LU_PAR_LES_FACES,
        args: [a.wall, cliches.map((c) => ({ ...c.im, data: undefined, along: c.along })), a.cote],
      },
    });
  }
  // Sans électricité, les murs de face sont du logement.
  const avecElec = electricite.length > 0;
  const feuilles: FeuillePlanifiee[] = [
    ...logement,
    ...electricite,
    ...faces.map((f) => (avecElec ? f : { ...f, partie: LOGEMENT })),
  ];
  return { feuilles, images, ctx };
}

function planifierLeDossier(
  scan: ScanForPdf,
  include3D: boolean,
  opts: PdfOptions = {},
): { feuilles: FeuillePlanifiee[]; images: PdfImage[] } {
  const niveaux = opts.niveaux && opts.niveaux.length > 1 ? opts.niveaux : null;
  let feuilles: FeuillePlanifiee[];
  let images: PdfImage[];
  /** Le logement, pour la page de garde ; et ses niveaux, pour ses chiffres. */
  let ctx: SheetContext;
  let ctxNiveaux: { nom: string; ctx: SheetContext }[] | undefined;
  if (!niveaux) {
    ({ feuilles, images, ctx } = planifierUnNiveau(scan, include3D, opts));
  } else {
    feuilles = [];
    images = [];
    ctxNiveaux = [];
    const auTableau = niveaux.find((nv) => (nv.scan.fixtures ?? []).some((f) => f.kind === 'tableau'));
    niveaux.forEach((nv, k) => {
      // Ce qui est au logement (son nom, à qui il est) ; ce qui est au niveau.
      const sien: ScanForPdf = {
        ...nv.scan,
        name: `${scan.name} — ${nv.nom}`,
        niveau: nv.nom,
        client: scan.client,
        address: scan.address,
        particulier: scan.particulier,
        modeElec: scan.modeElec,
        entreprise: scan.entreprise,
        releveLe: scan.releveLe,
        north: scan.north,
      };
      const r = planifierUnNiveau(
        sien,
        include3D,
        {
          ...opts,
          niveaux: undefined,
          existant: nv.courant ? opts.existant : undefined,
          // Les gaines d'un étage se repèrent aux circuits de la maison ; son
          // schéma ne s'imprime qu'une fois, au niveau courant.
          schemas: nv.courant || opts.schemas?.maison ? opts.schemas : null,
          schemaAilleurs: !nv.courant,
          tableauA: auTableau && auTableau !== nv ? auTableau.nom : undefined,
          ceiling: nv.courant ? opts.ceiling : nv.ceiling,
        },
        `N${k}`,
      );
      for (const f of r.feuilles) {
        // Le schéma est celui de la maison : pas de niveau à son titre.
        const deLaMaison = f.genre === 'unifilaire' && !!opts.schemas?.maison;
        feuilles.push(
          deLaMaison ? f : { ...f, niveau: nv.nom, titre: `${f.titre} — ${nv.nom}`, intitule: `${f.intitule} — ${nv.nom}` },
        );
      }
      images.push(...r.images);
      ctxNiveaux!.push({ nom: nv.nom, ctx: r.ctx });
    });
    // Le logement : le niveau courant pour la vue d'ensemble, le nom du tout.
    const courant = ctxNiveaux[Math.max(0, niveaux.findIndex((x) => x.courant))].ctx;
    ctx = { ...courant, name: scan.name, filename: pdfFilename(scan.name) };
    /*
      LES MURS DE FACE, TOUS AU MÊME CHAPITRE — le schéma n'est bâti que pour
      le niveau affiché : ses murs partaient sous « L'électricité », ceux des
      autres niveaux restaient sous « Le logement ». Le chapitre se décide
      pour la maison entière.
    */
    if (feuilles.some((f) => f.partie === 'electricite')) {
      feuilles = feuilles.map((f) => (f.genre === 'elevation' ? { ...f, partie: 'electricite' as const } : f));
    }
    // Les deux parties, sur tout le logement : chaque niveau garde son ordre.
    // Le schéma et les gaines d'abord, comme sur un seul niveau.
    const rangDePartie = (f: FeuillePlanifiee) => (f.partie !== 'electricite' ? 0 : f.genre === 'elevation' ? 2 : 1);
    feuilles = feuilles.map((f, i) => ({ f, i })).sort((p, q) => rangDePartie(p.f) - rangDePartie(q.f) || p.i - q.i).map((x) => x.f);
  }
  // La page de garde ouvre le dossier, et annonce les feuilles qui suivent.
  if (opts.garde) {
    const suite: FeuilleAnnoncee[] = feuilles.map(({ genre, titre, intitule, partie, pieces, niveau }) => ({
      genre, titre, intitule, partie, pieces, niveau,
    }));
    const duLogement = ctx;
    const parNiveau = ctxNiveaux;
    feuilles.unshift({
      genre: 'garde',
      titre: 'Page de garde',
      intitule: 'Page de garde',
      partie: 'garde',
      fabriquer: (n) => gardePage(duLogement, n, suite, parNiveau, include3D),
      depend: { ctx: duLogement, lit: 'tout', args: [suite, parNiveau, include3D] },
    });
  }
  return { feuilles, images };
}

/**
 * LE SOMMAIRE DU DOSSIER — ses feuilles, dans l'ordre, sans en fabriquer
 * une seule.
 *
 * L'écran d'export le montre : combien de feuilles, lesquelles, et ce que
 * chaque réglage ajoute. Il vient du MÊME plan que le document
 * (`planifierLeDossier`) : un sommaire écrit à part finirait par annoncer
 * une feuille que le PDF n'imprime plus.
 */
export function sommaireDuDossier(
  scan: ScanForPdf,
  include3D: boolean,
  opts: PdfOptions = {},
): FeuilleDuDossier[] {
  return planifierLeDossier(scan, include3D, opts).feuilles.map(({ genre, titre }) => ({ genre, titre }));
}

export function buildScanPdf(
  scan: ScanForPdf,
  include3D: boolean,
  opts: PdfOptions = {},
): Uint8Array {
  const { feuilles, images } = planifierLeDossier(scan, include3D, opts);
  const total = feuilles.length;
  const pages = feuilles.map((f, i) => f.fabriquer(`${i + 1} / ${total}`));
  return buildDocument(pages, images, infosDuDossier(scan, feuilles));
}

/*
  LE DOSSIER BÂTI FEUILLE PAR FEUILLE — revue « électricien », « bug-exports »
  et « bug-fluidité » : chaque case cochée rebâtissait tout le dossier d'un
  bloc, sur le fil JavaScript, et l'écran se figeait (0,8 s pour dix-neuf
  feuilles sous Node ; une à quatre secondes estimées sur iPhone). Les
  interrupteurs et le défilement ne répondaient plus, et l'électricien,
  qui règle plusieurs options à la suite, en souffrait le plus.

  Le chantier fait le MÊME document que `buildScanPdf`, octet pour octet,
  mais un petit pas à la fois — dessiner une feuille, la compresser, puis
  assembler —, et l'appelant rend la main entre deux pas (voir
  `batirSansFiger`). Et il ne refait pas ce qui n'a pas changé : chaque
  feuille dessinée se garde dans le cache, par ce dont elle dépend.
*/

/**
 * LE NUMÉRO RÉSERVÉ — une feuille se dessine sans son numéro, qu'on pose
 * ensuite.
 *
 * Cocher « Plan des gaines » ajoute une feuille, et renumérote toutes les
 * autres : « 3 / 19 » devient « 3 / 20 ». Si le numéro faisait partie du
 * dessin, aucune feuille ne se réutiliserait jamais. Or il ne s'écrit qu'à
 * un endroit, calé à GAUCHE dans le cartouche (`drawSheetChrome`) : sa
 * longueur ne déplace rien. La feuille se dessine donc avec ce repère, et
 * le vrai numéro le remplace. Un repère qui n'apparaîtrait pas exactement
 * une fois, et la feuille se refait avec son numéro, sans cache.
 */
const NUMERO_RESERVE = 'N§FEUILLE§N';
const OP_DU_NUMERO_RESERVE = `(${escText(NUMERO_RESERVE)}) Tj`;

function numeroter(dessin: string, numero: string): string | null {
  const morceaux = dessin.split(OP_DU_NUMERO_RESERVE);
  if (morceaux.length !== 2 || dessin.split(NUMERO_RESERVE).length !== 2) return null;
  return `${morceaux[0]}(${escText(numero)}) Tj${morceaux[1]}`;
}

/**
 * L'EMPREINTE D'UNE VALEUR — son JSON, sans rien perdre de ce qu'un JSON
 * tait : une `Map` (les repères de circuit) ou un `Set` s'écriraient `{}`,
 * un `NaN` s'écrirait `null`. Deux valeurs d'empreintes égales dessinent
 * la même feuille.
 */
function empreinteDe(v: unknown): string {
  return JSON.stringify(v, (_k, x: unknown) => {
    if (x instanceof Map) return { '§Map': [...x.entries()] };
    if (x instanceof Set) return { '§Set': [...x] };
    if (typeof x === 'number' && !Number.isFinite(x)) return `§${x}`;
    if (typeof x === 'function') return `§fn ${String(x)}`;
    // `undefined` aussi se distingue : `[undefined]` et `[null]` ne disent
    // pas la même chose à une fonction qui a une valeur par défaut.
    if (x === undefined) return '§u';
    return x;
  });
}

/**
 * LE CACHE DU DOSSIER — à garder d'une construction à l'autre (l'écran
 * d'export le tient dans une référence).
 *
 * `dessins` : chaque feuille dessinée, numéro réservé, par ses dépendances ;
 * `flux` : chaque page numérotée et compressée ; `empreintes` : chaque
 * empreinte rencontrée et son numéro d'ordre, pour que la clé d'une feuille
 * reste courte SANS condensé — deux empreintes ne se confondent que si
 * elles sont égales, signe pour signe. Il ne garde que ce qui a servi aux
 * deux derniers dossiers achevés : décocher puis recocher une case retrouve
 * ses feuilles, sans que la mémoire grossisse à chaque geste.
 */
export interface CacheDuDossier {
  dessins: Map<string, string>;
  flux: Map<string, string>;
  empreintes: Map<string, number>;
  /** Le numéro de la prochaine empreinte. */
  suivante: number;
  /** Les clés du dernier dossier achevé. */
  precedent: Set<string>;
}

export function nouveauCacheDuDossier(): CacheDuDossier {
  return { dessins: new Map(), flux: new Map(), empreintes: new Map(), suivante: 0, precedent: new Set() };
}

/** Le chantier d'un dossier : ses feuilles, et le pas suivant. */
export interface ChantierDuDossier {
  /** Les feuilles prévues, dans l'ordre : le sommaire du document qu'il bâtit. */
  readonly sommaire: FeuilleDuDossier[];
  /** Le nombre de pas : deux par feuille (dessin, compression), et l'assemblage. */
  readonly pas: number;
  /** Fait UN pas. Rend `true` quand le document est prêt. */
  avancer(): boolean;
  /** Le document, une fois prêt ; `null` avant. */
  octets(): Uint8Array | null;
  /** Ce que le cache a épargné : feuilles reprises, pages reprises. */
  readonly repris: { dessins: number; flux: number };
}

/**
 * Prépare le dossier — la planification seule, le prix d'un sommaire — et
 * rend son chantier. Mêmes arguments que `buildScanPdf`, même document.
 */
export function chantierDuDossier(
  scan: ScanForPdf,
  include3D: boolean,
  opts: PdfOptions = {},
  cache: CacheDuDossier = nouveauCacheDuDossier(),
): ChantierDuDossier {
  const { feuilles, images } = planifierLeDossier(scan, include3D, opts);
  const total = feuilles.length;
  const vus = new Set<string>();
  const repris = { dessins: 0, flux: 0 };
  /** Le numéro d'ordre d'une empreinte : le même pour deux empreintes égales. */
  const numeroDe = (empreinte: string) => {
    let n = cache.empreintes.get(empreinte);
    if (n === undefined) {
      n = cache.suivante++;
      cache.empreintes.set(empreinte, n);
    }
    vus.add(empreinte);
    return n;
  };
  /** Le contexte, hors champs sélectifs : une empreinte par contexte et par dossier. */
  const fonds = new Map<SheetContext, number>();
  const fondDe = (ctx: SheetContext) => {
    let n = fonds.get(ctx);
    if (n === undefined) {
      const fond: Record<string, unknown> = { ...ctx };
      for (const c of CHAMPS_SELECTIFS) delete fond[c];
      n = numeroDe(empreinteDe(fond));
      fonds.set(ctx, n);
    }
    return n;
  };
  const cleDe = (f: FeuillePlanifiee) => {
    const { ctx, lit, args } = f.depend;
    const champs = lit === 'tout' ? CHAMPS_SELECTIFS : lit;
    const selectifs = champs.map((c) => ctx[c]);
    return `${f.genre}|${fondDe(ctx)}|${numeroDe(empreinteDe([f.titre, champs, selectifs, args]))}`;
  };
  /** Les pages numérotées, puis compressées, à mesure. */
  const pages: (string | null)[] = new Array(total).fill(null);
  /*
    Chaque page compressée est prise EN MAIN dès qu'on la trouve : entre
    deux pas, un autre dossier (l'envoi, bâti d'une traite) peut achever le
    sien et faire le ménage du cache. Ce dossier-ci ne relit jamais le cache
    pour une feuille qu'il a déjà commencée.
  */
  const flux: (string | null)[] = new Array(total).fill(null);
  const cles: (string | null)[] = new Array(total).fill(null);
  let etape = 0;
  let fini: Uint8Array | null = null;
  const dessiner = (i: number) => {
    const f = feuilles[i];
    const numero = `${i + 1} / ${total}`;
    const cle = cleDe(f);
    cles[i] = cle;
    vus.add(cle);
    const prete = cache.flux.get(`${cle}|${numero}`);
    if (prete !== undefined) {
      // La page compressée attend déjà : rien à dessiner.
      repris.flux += 1;
      flux[i] = prete;
      vus.add(`${cle}|${numero}`);
      return;
    }
    let dessin = cache.dessins.get(cle);
    if (dessin !== undefined) repris.dessins += 1;
    else {
      dessin = f.fabriquer(NUMERO_RESERVE);
      cache.dessins.set(cle, dessin);
    }
    const page = numeroter(dessin, numero);
    if (page === null) {
      // Le repère n'est pas seul sur la feuille : elle se refait avec son
      // numéro, et ne se garde pas.
      cache.dessins.delete(cle);
      cles[i] = null;
      pages[i] = f.fabriquer(numero);
    } else pages[i] = page;
  };
  const compresser = (i: number) => {
    if (flux[i] !== null) return; // reprise telle quelle au dessin
    const cle = cles[i];
    const fait = fluxDePage(pages[i]!);
    flux[i] = fait;
    if (cle !== null) {
      const k = `${cle}|${i + 1} / ${total}`;
      cache.flux.set(k, fait);
      vus.add(k);
    }
    pages[i] = null;
  };
  const assembler = () => {
    fini = assemblerLeDocument(flux as string[], images, infosDuDossier(scan, feuilles));
    // Le cache ne garde que les deux derniers dossiers achevés.
    for (const m of [cache.dessins, cache.flux, cache.empreintes] as Map<string, unknown>[]) {
      for (const k of [...m.keys()]) if (!vus.has(k) && !cache.precedent.has(k)) m.delete(k);
    }
    cache.precedent = vus;
  };
  return {
    sommaire: feuilles.map(({ genre, titre }) => ({ genre, titre })),
    pas: 2 * total + 1,
    repris,
    octets: () => fini,
    avancer() {
      if (fini) return true;
      if (etape < 2 * total) {
        const i = etape >> 1;
        if (etape % 2 === 0) dessiner(i);
        else compresser(i);
        etape += 1;
        return false;
      }
      assembler();
      return true;
    },
  };
}
