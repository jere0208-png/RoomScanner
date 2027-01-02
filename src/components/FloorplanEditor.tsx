import type { CadrageDuPlan } from '../ui/vueMaquette';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { texteDeMesure, type Mesure } from '../geometry/regle';
import {
  AccessibilityInfo,
  Animated,
  PanResponder,
  type GestureResponderEvent,
  type GestureResponderHandlers,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Text } from './Texte';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  Line,
  Path,
  Polygon,
  Polyline,
  Rect,
  Text as SvgText,
} from 'react-native-svg';
import { hexDePeinture } from '../ui/peintures';
import { matieresDesSols } from '../ui/maquette';
import { solDeLaPiece } from '../ui/teintesDesPieces';
import { piecesAPlacer } from '../geometry/accroche';
import { coteQuiSeTire, rectangleDe } from '../geometry/retailler';
import { horsToutDuPlan } from '../geometry/horsTout';
import { PLAFOND_BARRE, SURFACE_BOUTON_SOMBRE, estSombre, radius, shadowCard, themedStyles, useTheme, type Palette } from '../theme';
import {
  estGardeCorps,
  bounds,
  ecartsDuMeuble,
  ecartEnClair,
  empriseAuPlan,
  ECHELLE_MAX_PLAN,
  makeMapping,
  quadPoints,
  roomOf,
  angleAimante,
  anglesRemarquables,
  deplier,
  massifsTechniques,
  placeDuDetecteur,
  pivotsDesBattants,
  roomParts,
  solDesMurs,
  segLength,
  filtrerAuNiveau,
  trousDuRelevé,
  northScreenAngle,
  cadreDuTrace,
  planFrameAngle,
  wallQuads,
  wallRuns,
  wallRunsAuNu,
  WALL_T,
  type ObjectFootprint,
  type PoseDeMur,
  type Pt,
  type RoomPart,
  type RoomShape,
  type TrouDeReleve,
  type WallQuad,
  type WallRun,
  type WallSeg,
  niveauDe,
  pointOnSeg,
  epaisseurDe,
  facesDesMurs,
  type DemiFaces,
  etendueDeLaPiece,
  coteDuRefend,
  longueurCotee,
  nomAbrege,
  wallQuadsOf,
  jonctionsDetaillees,
  normaleVersLaPiece,
  coteDuPanneau,
  murPorteurDe,
} from '../geometry/floorplan';
import type { Fermeture } from '../geometry/fermetures';
import type { TraceGaine } from '../geometry/routing';
import { posesDesVolets, traitsDuVolet, voletsDesCotes } from '../geometry/volets';
import { dansUnMurClair, dessinDesNatures, renduNature, seDistingue, tracesDesGardeCorps } from '../geometry/natureMurs';
import { carnetDesMenuiseries, typeDeMenuiserie } from '../geometry/menuiseries';
import { aDeuxVantaux, bat, panneauxDe, placardBattant, traitsCoulissants } from '../geometry/modelesOuvertures';
import type { ObjectData } from 'react-native-room-scan';
import {
  faceX,
  facePoint,
  interiorSide,
  pieceDuCote as pieceDevantLeMur,
  wallFace,
} from '../geometry/electrical';
import { meridienneDe, modeleVu, symboleDuMeuble, traceFerme } from '../geometry/furniture';
import { estUnCaisson } from '../geometry/caisson';
import type { DepartDuMur, Visee } from '../geometry/traceMurs';
import { CalqueTrace } from './CalqueTrace';
import { estVerrouille } from '../geometry/alignement';

/** De l'axe des murs au bord de l'écran : les cotes de façade, puis la cote totale, y tiennent. */
const MARGE_DU_PLAN = 46;

/** De combien le milieu d'une cote peut sortir de l'écran avant qu'elle se recentre, en points. */
const MARGE_DE_COTE = 22;

/**
 * Quatre points de plus pour un logement courant : la cote totale touchait
 * presque le bord. Un très grand plan garde toute la largeur, ses noms la valent.
 */
const margeDuPlan = (b: { minX: number; maxX: number }): number => MARGE_DU_PLAN + (b.maxX - b.minX > 15 ? 0 : 4);

/** L'ordre du dessin des meubles : le tapis au sol, le caisson au plafond. */
const rangDuDessin = (o: { category?: string }) => (o.category === 'tapis' ? 0 : estUnCaisson(o) ? 2 : 1);
/** Le meuble choisi passe devant ; ce qui est posé dessus, devant lui. */
const passeDevant = (id: string, devant: string | null | undefined, porteur: string | undefined) => (!devant ? 0 : id === devant ? 1 : porteur === devant ? 2 : 0);
import { markColor } from '../geometry/schema';
import { tapisCaches } from '../geometry/compagnons';
import { porteurs } from '../geometry/posesSurMeubles';
import { faceDeLaPile, nomDansLaPile, nomsDeLaPile, posesDeLaPile, pileDuMeuble, type BoiteDeFace } from '../geometry/empiles';
import { PileDeFace } from './PileDeFace';
import { VignetteMeuble } from './VignetteMeuble';
import { useLecteurDEcran } from '../ui/annoncer';
import { bleuFenetre, encreElectrique } from '../ui/encreElec';
import { cheminDuPoche, facadesEpaisses, partsDedans, pocheDesMurs, pocheDUnePartie, SUREPAISSEUR_FACADE } from '../geometry/poche';
import { cibleDeFacade, cotesExterieurs } from '../geometry/cibleMur';
import { longueurDuMur, memeMur, murEntier, pansDuMur, pieceEnFace, pieceTouchee, type MurEntier } from '../geometry/murEntier';
import { CeilingLayer, LARGEUR_CIBLE_RUBAN, rayonDuPointLumineux } from './CeilingLayer';
import { CeilingIcon } from './CeilingIcon';
import { LampesLayer, PoigneeDApplique, rayonALEcran, SigneDeLampe } from './LampesLayer';
import { PoigneeDOuverture } from './PoigneeDOuverture';
import { boiteDeLaLampe, dessinDeLApplique, dessinDuPlafond, lampesSurUnObjet, lesAppliques, lesLampes, nomDeLApplique, nomDeLaLampe, type DessinDeLampe } from '../geometry/lampes';
import { direLesJumeaux } from '../geometry/jumeaux';
import { CadreAViser, GROUPE_MUET, LigneAViser, SurLaFeuille } from './SurLaFeuille';
import { degagementsDuPlafond } from './CeilingLayer';
import { CadreDesMotsContext, CoteEcrite, CoucheDesCotes, EtiquetteDuPlan, SousLeMot, TourLuContext, valeurDuPilote, type CadreDesMots, type MotDeLaCouche } from './EtiquetteDuPlan';
import { FixtureLayer, poseDeLUnite, rayonDAppareil, unitesDesAppareils } from './FixtureLayer';
import { VignetteAppareil } from './VignetteAppareil';
import { OndeePose, useNaissances } from './Vivant';
import { DoigtsDesNotes, NotesLayer } from './NotesLayer';
import { aimanterCoin, poserLibre } from '../geometry/poser';
import { RECUL_DES_POIGNEES, placesDesDegagements, plaqueDuDegagement } from '../geometry/degagements';
import { POIDS_ECART, TAILLE_ECART, etiquettesDesEcarts, type EtiquetteEcart } from '../ui/etiquettesPlafond';
import type { Boite } from '../ui/ecarter';
import { pointInPolygon as insidePoly } from '../geometry/appearance';
import { poleDe } from '../geometry/eclairagePiece';
import { tracerLeSemis, tracerLesLames } from '../geometry/traitsDuSol';
import { DEMI_DOIGT, ecartALaSurface, ecartAuTrait, porteeAutour, traitDuVantail } from '../geometry/viserJuste';
import { CORPS_DU_MOT, rangerLesMots } from '../geometry/motsDeLaPose';
import { FIXTURES, type Fixture } from '../geometry/electrical';
import { C_LED, type CeilingFixture } from '../geometry/ceiling';
import { CardinalRing, NorthBadge } from './CardinalRing';

/**
 * Les commandes du mur, en icônes.
 *
 * Quatre mots posés côte à côte, c'était quatre longueurs différentes et une
 * barre qui s'étirait. Une icône a toujours la même largeur ; le mot passe
 * dessous, en tout petit et en faible opacité — il est là pour la première
 * fois qu'on hésite, pas pour les cent suivantes.
 */
/**
 * La liste vide des appareils, partagée.
 *
 * Écrire `[]` à la volée en produirait une NEUVE à chaque rendu, ce qui
 * réveillerait les mémoïsations de la couche qu'on cherche justement à
 * alléger en la cachant.
 */
const AUCUN_MUR: WallSeg[] = [];
const VIDE: Fixture[] = [];
const AUCUN_DESSIN: DessinDeLampe[] = [];
const AUCUNE_LAMPE: CeilingFixture[] = [];
const AUCUNE_LAMPE_AU_MUR: Fixture[] = [];
/** Le même tableau vide à chaque rendu : voir `objects`. */
const VIDE_MEUBLES: ObjectData[] = [];

/**
 * L'encombrement du menu du mur — partagé avec le banc, qui prouve mur par
 * mur que la poignée de rotation ne le chevauche jamais.
 */

/**
 * LE CARTOUCHE GÊNE-T-IL EN CE POINT ? Obstacles : les meubles de la
 * pièce, et les appareils du plafond — relevé du patron, capture à
 * l'appui : après l'ajout d'une ligne de spots, le nom de la pièce se
 * posait SUR un spot. Chaque obstacle porte sa demi-emprise.
 *
 * `rot` : le plan tourné sous l'étiquette, qui reste droite à l'écran. On
 * compare alors sur les axes du plan ET sur ceux de l'écran : dégagés sur un
 * seul des quatre, ils ne se touchent pas.
 */
export function cartoucheHeurte(
  pt: { x: number; z: number },
  demiW: number,
  demiH: number,
  obstacles: Obstacle[],
  rot = 0,
): boolean {
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const co = Math.abs(cos);
  const si = Math.abs(sin);
  const e = { demiW, demiH, cos, sin, co, si, pw: co * demiW + si * demiH, ph: si * demiW + co * demiH };
  for (const o of obstacles) if (seTouchent(pt.x, pt.z, o, e)) return true;
  return false;
}
interface Emprises {
  demiW: number;
  demiH: number;
  cos: number;
  sin: number;
  co: number;
  si: number;
  /** La demi-boîte sur les axes du plan. */
  pw: number;
  ph: number;
}
interface Obstacle {
  x: number;
  z: number;
  rx: number;
  rz: number;
}
function seTouchent(x: number, z: number, o: Obstacle, e: Emprises): boolean {
  const dx = o.x - x;
  if (Math.abs(dx) >= o.rx + e.pw) return false;
  const dz = o.z - z;
  return (
    Math.abs(dz) < o.rz + e.ph &&
    Math.abs(dx * e.cos - dz * e.sin) < e.co * o.rx + e.si * o.rz + e.demiW &&
    Math.abs(dx * e.sin + dz * e.cos) < e.si * o.rx + e.co * o.rz + e.demiH
  );
}

/**
 * TOUS LES POINTS D'UNE EMPRISE, DU PLUS PROCHE D'UN CENTRE AU PLUS LOIN, en écarts à lui.
 * Dix mille points triés d'un coup pour un nom qui se pose au centième : c'était la
 * moitié de la première image d'un plan de trente pièces (82 ms). Une couronne ne se
 * cherche et ne se trie que si l'on va jusqu'à elle ; l'ordre est celui du tri entier. `bord` : la
 * bande, le long de l'emprise, où la plus petite des boîtes à poser déborderait déjà.
 */
export function duPlusPres(b: Boite, centre: Pt, pas: number, bord = { x: 0, z: 0 }): Iterable<readonly EcartAuCentre[]> {
  const grille = (de: number, large: number, garde: number, milieu: number) => {
    const out: number[] = [];
    for (let v = de + pas; v < de + large; v += pas) if (v >= de + garde && v <= de + large - garde) out.push(v - milieu);
    return out;
  };
  const dxs = grille(b.x, b.w, bord.x, centre.x);
  const dzs = grille(b.y, b.h, bord.z, centre.z);
  const bout = (l: number[]) => (l.length ? Math.max(Math.abs(l[0]), Math.abs(l[l.length - 1])) : 0);
  const large = 2 * pas;
  const nombre = dxs.length && dzs.length ? Math.floor(Math.hypot(bout(dxs), bout(dzs)) / large) + 1 : 0;
  const couronnes: EcartAuCentre[][] = [];
  const couronne = (i: number): EcartAuCentre[] => {
    const c: [number, number, number][] = [];
    const dehors = (i + 1) * large + 1e-9;
    const dedans = Math.max(0, i * large - 1e-9);
    for (const dx of dxs) {
      if (Math.abs(dx) > dehors) continue;
      const haut = Math.sqrt(dehors * dehors - dx * dx);
      const creux = Math.abs(dx) < dedans ? Math.sqrt(dedans * dedans - dx * dx) : 0;
      for (let k = Math.max(0, Math.floor((-haut - dzs[0]) / pas) - 1); k < dzs.length; k++) {
        const dz = dzs[k];
        if (dz > haut) break;
        if (dz > -creux && dz < creux) {
          // Le creux de la couronne : on passe de l'autre côté d'un coup.
          k = Math.max(k, Math.floor((creux - dzs[0]) / pas) - 2);
          continue;
        }
        const d = Math.hypot(dx, dz);
        if (Math.floor(d / large) === i) c.push([dx, dz, d]);
      }
    }
    return c.sort((p, q) => p[2] - q[2]);
  };
  return {
    *[Symbol.iterator]() {
      for (let i = 0; i < nombre; i++) yield (couronnes[i] ??= couronne(i));
    },
  };
}
/** Là, et nulle part autour. */
const SUR_PLACE: readonly EcartAuCentre[][] = [[[0, 0]]];
type EcartAuCentre = readonly [dx: number, dz: number, ...unknown[]];

/**
 * LE QUART DE CERCLE DE CHAQUE BATTANT, du côté où la porte s'ouvre : ses
 * quatre coins, en mètres (les deux bouts de la baie, puis les mêmes
 * avancés du rayon du vantail dans la pièce).
 *
 * UNE SEULE SOURCE pour les deux qui doivent le laisser libre : les cotes
 * (`encombrants`) et les cartouches des pièces (`obstacles`). Le sens
 * d'ouverture est une information de base d'un plan — un nom posé dessus
 * le cachait (capture clair-11 : « Bureau » et « Entrée » sur leurs
 * portes).
 */
export function battantsDuPlan(openings: WallSeg[], partOf: Map<string, RoomPart>): Pt[][] {
  const out: Pt[][] = [];
  for (const o of openings) {
    const placard = placardBattant(o);
    if (!bat(o) && !placard) continue;
    const l = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z);
    if (l < 0.05) continue;
    // Vers la pièce de la porte : voir `normaleVersLaPiece`.
    const versPiece = normaleVersLaPiece(o, [...partOf.values()]);
    if (!versPiece) continue;
    let nx = versPiece.x;
    let nz = versPiece.z;
    if (o.versExterieur) {
      nx = -nx;
      nz = -nz;
    }
    // Un placard, entrouvert d'un tiers depuis la face du mur (voir `traitsCoulissants`).
    const r = placard ? l / Math.max(1, panneauxDe(o)) / 2 + 0.1 : aDeuxVantaux(o) ? l / 2 : l;
    out.push([o.a, o.b, { x: o.a.x + nx * r, z: o.a.z + nz * r }, { x: o.b.x + nx * r, z: o.b.z + nz * r }]);
  }
  return out;
}

/** Le tracé d'un vantail : du pivot au bout, puis l'arc jusqu'au dormant. */
const arcDuVantail = (f: { pivot: { x: number; y: number }; bout: { x: number; y: number }; autre: { x: number; y: number }; r: number; sens: number }) =>
  `M ${f.pivot.x} ${f.pivot.y} L ${f.bout.x} ${f.bout.y} A ${f.r} ${f.r} 0 0 ${f.sens} ${f.autre.x} ${f.autre.y}`;

/**
 * LE MÊME BATTANT, À SA VRAIE FORME — quatre lames sous l'arc au lieu du carré
 * entier : le coin que le vantail ne balaie pas est de la place libre. C'est
 * là, sous la porte, que « Bureau » s'écrit au lieu de mordre sur la chaise.
 */
function lamesDesBattants(openings: WallSeg[], partOf: Map<string, RoomPart>, pivots: Map<string, 'a' | 'b'>): Pt[][] {
  const out: Pt[][] = [];
  for (const o of openings) {
    const [coins] = battantsDuPlan([o], partOf);
    if (!coins) continue;
    // Les portes d'un placard longent la baie : toute la bande est prise.
    if (placardBattant(o)) {
      out.push(coins);
      continue;
    }
    const [a, b, a2] = coins;
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    const r = Math.hypot(a2.x - a.x, a2.z - a.z);
    const n = { x: (a2.x - a.x) / r, z: (a2.z - a.z) / r };
    const u = { x: (b.x - a.x) / l, z: (b.z - a.z) / l };
    const vantail = (p: Pt, s: 1 | -1) => {
      for (let i = 0; i < 4; i++) {
        const [t0, t1] = [(i / 4) * r * s, ((i + 1) / 4) * r * s];
        const h = r * Math.sqrt(1 - (i / 4) ** 2);
        const q = (t: number, k: number) => ({ x: p.x + u.x * t + n.x * k, z: p.z + u.z * t + n.z * k });
        out.push([q(t0, 0), q(t1, 0), q(t0, h), q(t1, h)]);
      }
    };
    if (aDeuxVantaux(o) || pivots.get(o.id) !== 'b') vantail(a, 1);
    if (aDeuxVantaux(o) || pivots.get(o.id) === 'b') vantail(b, -1);
  }
  return out;
}

/** Au-delà, les tronçons de mur se cotent (px par mètre). */
export const SEUIL_TRONCONS = 80;
/** En deçà, on revient aux cotes globales (px par mètre). */
export const SEUIL_GLOBALES = 70;

/**
 * QUELLE FAMILLE DE COTES S'ÉCRIT : 0, les cotes globales des murs ; 1,
 * celles de leurs tronçons.
 *
 * Entre 55 et 95 px/m, les deux familles s'échangeaient en fondu : les
 * globales s'effaçaient pendant que les tronçons paraissaient. Mais le plan
 * ne se redessine qu'au lâcher, et l'on s'arrête souvent dans cette plage
 * (l'exemple s'ouvre vers 30 px/m : un zoom ×2,5 tombe à 75) — les deux
 * jeux s'affichaient alors à moitié, en gris doux : des chiffres fantômes,
 * illisibles au soleil sur un chantier.
 *
 * C'est donc une BASCULE NETTE, avec une marge (hystérésis) : les tronçons
 * au-dessus de `SEUIL_TRONCONS`, les globales sous `SEUIL_GLOBALES`, et
 * entre les deux, la famille d'avant reste — un zoom qui hésite autour du
 * seuil ne fait pas clignoter les cotes. Les tronçons qui n'ont pas la
 * place à ce seuil sont écartés par l'arbitre (`placerEtiquettes`) : ils
 * ne se chevauchent jamais, la valeur reste au métré.
 */
export function familleDesCotes(echelle: number, precedente: 0 | 1): 0 | 1 {
  if (echelle >= SEUIL_TRONCONS) return 1;
  if (echelle <= SEUIL_GLOBALES) return 0;
  return precedente;
}

/** Un cadrage du plan : ce que le geste fait varier. */
export interface CadragePlan {
  zoom: number;
  ox: number;
  oy: number;
  rot: number;
}

interface MargesDuPlan {
  haut: number;
  bas: number;
  tenues?: boolean;
}

/**
 * LA BANDE OÙ LE PLAN SE CADRE, entre les pastilles du haut et les outils du
 * bas. Un cadre trop bas pour ses marges les ignore : on préfère un plan
 * lisible derrière un bouton à un plan minuscule. Derrière un tiroir plein
 * (`tenues`), il ne se verrait pas : là, elles tiennent jusqu'au tiers.
 */
export function bandeDuPlan(h: number, marges?: MargesDuPlan): { haut: number; utile: number } {
  const haut = marges?.haut ?? 0;
  const utile = h - haut - (marges?.bas ?? 0);
  return utile < h * (marges?.tenues ? 0.33 : 0.5) ? { haut: 0, utile: h } : { haut, utile };
}

/** Les marges du plan quand une consigne de `consigne` points se pose sous l'en-tête. */
export function margesSousLaConsigne(
  marges: { haut: number; bas: number } | undefined,
  consigne: number,
  toile: { w: number; h: number },
  emprise: ReturnType<typeof bounds>,
  plafondDEchelle: number,
): { haut: number; bas: number } | undefined {
  if (!marges || !consigne || toile.h === 0) return marges;
  const avec = { haut: marges.haut + consigne, bas: marges.bas };
  // Trop bas pour tout loger : `bandeDuPlan` oublierait les marges.
  if (toile.h - avec.haut - avec.bas < toile.h * 0.5) return marges;
  const m = makeMapping(emprise, toile.w, toile.h - marges.haut - marges.bas, margeDuPlan(emprise), plafondDEchelle);
  // Vingt points au-dessus du mur : sa cote.
  const hautDuPlan = m.toPx({ x: emprise.minX, z: emprise.minZ }).y + marges.haut - 20;
  return hautDuPlan < avec.haut ? avec : marges;
}

/** Demi-pastille : ce qu'un bouton du meuble prend autour de son centre. */
const DEMI_PASTILLE = 17;

/**
 * OÙ SE POSE LA RANGÉE DE BOUTONS D'UN MEUBLE CHOISI (son premier centre).
 *
 * Au-dessus de lui ; dessous si l'en-tête, posé sur le plan, la couvrirait.
 * Près d'un bord de l'écran elle glisse pour rester entière — la croix
 * rouge d'un lit contre le mur de droite sortait de l'écran —, mais jamais
 * plus loin que sa propre moitié : elle reste devant SON meuble.
 */
export function placeDesCommandes(
  p: { x: number; y: number },
  boite: { hw: number; hh: number },
  rangeeW: number,
  recul: number,
  toile: { w: number; h: number },
  marges?: { haut: number; bas: number },
): { bx: number; by: number } {
  const haut = (marges?.haut ?? 0) + DEMI_PASTILLE;
  const bas = toile.h - (marges?.bas ?? 0) - DEMI_PASTILLE;
  const audessus = p.y - boite.hh - recul;
  const dessous = p.y + boite.hh + recul;
  // Ni dessus ni dessous : un meuble agrandi remplit la vue, elle se pose sur lui.
  const by = audessus >= haut ? audessus : dessous <= bas ? dessous : Math.min(dessous, Math.max(haut, audessus));
  const ideal = p.x - rangeeW / 2;
  const bord = DEMI_PASTILLE + 8;
  const dansLEcran = Math.max(bord, Math.min(toile.w - bord - rangeeW, ideal));
  return { bx: Math.max(ideal - rangeeW / 2, Math.min(ideal + rangeeW / 2, dansLEcran)), by };
}

/**
 * AUTOUR DE QUOI LE PLAN TOURNE : son propre centre, compté depuis le milieu
 * du cadre (négatif : au-dessus).
 *
 * Banc navigateur : un relevé aux murs de biais s'ouvrait 24 à 33 points à
 * côté du centre, et le retour de la 3D après une rotation sortait le plan
 * de l'écran. Avec 48 points de marge en haut et 170 en bas, il se centre 61
 * points au-dessus du milieu du cadre — mais tournait et zoomait autour de ce
 * milieu, et décrivait donc un arc. Le cadrage (`mapping`), le pincement et
 * la couche native prennent CE pivot-ci : qu'un seul l'oublie, et le plan
 * fuit sous les doigts ou saute au lâcher (`plantourne.test.tsx`).
 */
function pivotDuPlan(h: number, marges?: { haut: number; bas: number }): number {
  const { haut, utile } = bandeDuPlan(h, marges);
  return haut + utile / 2 - h / 2;
}

/**
 * CE QUE LA COUCHE DOIT PORTER POUR MENER D'UN CADRAGE À L'AUTRE.
 *
 * Pendant un geste, le dessin reste peint au cadrage de la PRISE et c'est
 * une transformation native qui le déplace — d'où la fluidité. Encore
 * faut-il que cette transformation mène AU PIXEL PRÈS au cadrage visé,
 * sinon le lâcher, qui recalcule tout, fait sauter le plan.
 *
 * Relevé du patron : « si je zoome avec un pincement en le déplaçant, au
 * lâcher il se recale et on voit une apparition du plan quelques pixels à
 * côté ». Le premier jet posait simplement la course des doigts en
 * translation. Il oubliait que le décalage DÉJÀ ACQUIS (`ox`, `oy` de la
 * prise) est peint dans le dessin, et qu'il subit donc lui aussi
 * l'agrandissement et la rotation de la couche. L'écart valait
 * `(1 − échelle) × décalage de départ` : nul tant qu'on n'avait rien
 * déplacé avant de zoomer — c'est pourquoi le glissement simple se calait
 * parfaitement — et de quelques pixels dès qu'on zoomait un plan déjà
 * déplacé.
 *
 * La formule tient en une ligne : la couche agrandit et tourne autour du
 * centre de la vue, puis translate ; il faut donc DÉFAIRE ce que
 * l'agrandissement a fait subir à l'ancien décalage, et poser le nouveau.
 *
 * `pivot` : de combien le plan tourne plus bas que le centre de la vue (voir
 * `pivotDuPlan`). La couche native, elle, tourne toujours autour du centre :
 * l'écart entre les deux se défait avec l'ancien décalage.
 */
export function transformeDuGeste(
  prise: CadragePlan,
  vise: CadragePlan,
  pivot = 0,
): { tx: number; ty: number; ech: number; rot: number } {
  const ech = vise.zoom / prise.zoom;
  const rot = vise.rot - prise.rot;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  return {
    tx: vise.ox - ech * (prise.ox * cos - (prise.oy + pivot) * sin),
    ty: vise.oy + pivot - ech * (prise.ox * sin + (prise.oy + pivot) * cos),
    ech,
    rot,
  };
}

/**
 * LES NOMS DES PIÈCES SUIVENT LE DÉZOOM — relevé du patron : « au dézoom du
 * plan 2D, les lumières restent bien en place, mais le ×2 et les noms de
 * pièces non ». Le cartouche gardait ses dix points et demi quel que soit le
 * zoom : sur la vue d'ensemble, le nom d'une petite pièce débordait sur ses
 * murs. Au cadrage d'ouverture et en zoomant, il garde sa taille, celle
 * qu'on lit ; en dézoomant, il rapetisse avec le plan, jusqu'à 45 %.
 */
export function echelleDesNoms(zoom: number): number {
  return Math.min(1, Math.max(0.45, zoom));
}

/**
 * LA TAILLE DE LA PASTILLE QUI REFERME UN TROU, À L'ÉCHELLE DU PLAN.
 *
 * Elle faisait trente-quatre points, quel que soit le zoom : sur la vue
 * d'ensemble d'un logement — celle qu'on regarde le plus — elle couvrait
 * une pièce entière. Relevé du patron, capture à l'appui : « le + d'une
 * ouverture sans porte est trop gros en dézoom ; il doit grandir au zoom
 * avec les proportions ».
 *
 * Elle est donc une taille DU MONDE : vingt-cinq centimètres de plan, la
 * largeur d'un bloc de maçonnerie. Deux bornes la tiennent aux extrêmes —
 * en dessous de quatorze points on ne la vise plus du doigt, au-dessus de
 * trente-quatre c'est elle qu'on regarde au lieu du mur qu'elle referme.
 */
export /**
 * LA MARGE DE PRISE D'UN MEUBLE, en pixels d'écran.
 *
 * Huit points de chaque côté : la cible d'une chaise dézoomée passe ainsi de
 * neuf à vingt-cinq millimètres, ce qui la rend attrapable sans viser. Plus
 * large, elle mordrait sur le meuble d'à côté — un salon meublé en compte
 * une dizaine à quelques centimètres les uns des autres.
 */
const PRISE_MARGE = 8;
/** Ce que le doigt a le droit de manquer autour d'une cote, en points d'écran. */
const AUTOUR_D_UNE_COTE = 12;
/** Et autour des lettres d'un nom : deux lignes de dix points, à la taille d'un doigt. */
const PORTEE_D_UN_NOM = 12;
/** À quelle distance du nu d'un mur le doigt le vise encore (px) : la moitié des 44 points d'une cible. */
const PORTEE_DE_POSE = 22;

const PASTILLE_TROU_M = 0.25;
export function taillePastilleTrou(echelle: number): number {
  return Math.round(Math.min(34, Math.max(14, echelle * PASTILLE_TROU_M)));
}

/**
 * UN SEGMENT PASSE-T-IL DANS UN CADRE ? — la question du menu de mur.
 *
 * Le menu d'un mur ne doit pas se poser sur le mur qu'on vient de choisir :
 * c'est le seul trait qu'on regarde à ce moment-là. Savoir s'il le recouvre
 * revient à demander si le segment traverse le rectangle de la barre.
 *
 * On échantillonne le segment plutôt que de croiser quatre droites : à
 * quarante pas, aucun mur d'un logement ne se faufile entre deux points
 * sans être vu, et la formule tient en trois lignes qu'on relit sans
 * crayon — un test de Liang-Barsky, non.
 */
export function segmentDansCadre(
  a: { x: number; y: number },
  b: { x: number; y: number },
  cadre: { x: number; y: number; rx: number; ry: number },
): boolean {
  for (let k = 0; k <= 40; k++) {
    const x = a.x + ((b.x - a.x) * k) / 40;
    const y = a.y + ((b.y - a.y) * k) / 40;
    if (Math.abs(x - cadre.x) < cadre.rx && Math.abs(y - cadre.y) < cadre.ry) {
      return true;
    }
  }
  return false;
}

type EffMapping = CadrageEcran;
import { RoomScan } from 'react-native-room-scan';
import type { AccrocheAuMur } from '../geometry/niche';
import { DECROCHE, meubleAuDoigt, meubleEtire, meubleTourne, mursDAccroche, posableAuDoigt, tableeAuDoigt, useScanStore, type ScanState } from '../store/scanStore';
import { finirLeGeste, mettreEnVol, signalerRefus, useEnVol } from '../store/geste';
import { PieceNeuveEnVol } from './PieceNeuveEnVol';
import { atterrir, usePlanEnVol, volerLAction, type PlanEnVol } from '../store/planEnVol';
import type { PlanNote } from '../store/scanStore';
import {
  boiteDePoints,
  encombrement,
  milieuVisible,
  PETITE_COTE,
  petiteCoteLisible,
  placerEtiquettes,
  plaqueDeCote,
  plaqueSurLeMur,
  type EtiquetteMobile,
  type Place,
} from '../geometry/cotes';
import { astuce } from '../ui/astuce';
import { haptic, releaseHaptic } from '../ui/haptic';
import { creerPrise, estUnGlissement, placeDuDoigt, torsionDuPincement, type PlaceDuDoigt } from '../ui/geste';
import { dansLeCadre, type CadreEcran } from '../geometry/lacher';
import { DEBORD_DOIGT } from '../ui/bandeau';
import { SOLAIRES } from '../ui/solaires';
import { ICONE_TOURNER } from '../ui/iconesOuvertures';
import { useModeElec } from '../store/usage';
import { reduireLesAnimations } from '../ui/useReduceMotion';
import { frM2 } from '../ui/mots';
import { usePremierDessin } from '../ui/usePremierDessin';
import type { ParEtapes } from '../geometry/parEtapes';
import { TRAIT_PLEIN } from '../ui/traitPlein';
import { Presse } from './Presse';
import {
  BORNES_DES_MOTS,
  cadrerLePlan,
  encreDuNom,
  largeurDuMot,
  encreDuPlan,
  RESSERRES_DES_NOMS,
  CORPS_DES_COTES,
  CORPS_SUR_L_IMAGE,
  ENCRE_MAX_DES_COTES,
  ENCRE_MAX_DU_CHOISI,
  GRANDE_PIECE,
  SERRE_DES_GRANDES,
  ENCRE_MAX_DES_NOMS,
  contreEncre,
  ENCRE_MAX_DES_TRAITS,
  lectureDuTrait,
  poserLaFeuille,
  tourDeLaFeuille,
  tourLuDuPlan,
  type CadrageEcran,
} from '../ui/feuilleDuPlan';


/**
 * Empreinte d'un meuble, recalée contre les murs de SA pièce seulement :
 * la cloison de la pièce voisine ne doit pas le repousser.
 */
/** Les emprises déjà calculées : voir `footprintOf`. */
const EMPRISES = new WeakMap<
  ObjectData,
  { partOf: Map<string, RoomPart>; faces: Map<string, DemiFaces>; f: ObjectFootprint }
>();

/**
 * TRADUIT UN BORD DU DESSIN VERS LE MAGASIN.
 *
 * Le dessin retourne certains meubles d'un demi-tour (`faceIntoRoom` : les
 * tiroirs ne s'ouvrent pas dans le plâtre) ; le magasin, lui, raisonne sur
 * le transform BRUT. La poignée posée sur le bord « + » du dessin désignait
 * alors le bord « − » du magasin — relevé du patron : « en glissant le côté
 * droit, c'est son côté gauche qui change ». Quand les deux lacets se
 * tournent le dos, le signe s'échange ; sinon rien à traduire.
 */
export function coteVersLeMagasin(
  cote: 'largeur+' | 'largeur-' | 'profondeur+' | 'profondeur-',
  yawDessin: number,
  yawBrut: number,
): 'largeur+' | 'largeur-' | 'profondeur+' | 'profondeur-' {
  if (Math.cos(yawDessin - yawBrut) >= 0) return cote;
  return (
    cote.endsWith('+') ? cote.slice(0, -1) + '-' : cote.slice(0, -1) + '+'
  ) as typeof cote;
}

function footprintOf(
  o: ObjectData,
  partOf: Map<string, RoomPart>,
  /** Les faces des murs du plan entier : voir `clampFootprint`. */
  faces: Map<string, DemiFaces>,
): ObjectFootprint {
  /*
    UNE EMPRISE PAR MEUBLE ET PAR PLAN, PAS QUATRE PAR RENDU. Le dessin, les
    cibles, les cartouches et les cotes la redemandaient chacun — et le
    recadrage contre les murs (`clampFootprint`) n'est pas gratuit. Le
    magasin rend un objet NEUF à chaque changement : la même référence, avec
    les mêmes pièces et les mêmes faces, a forcément la même emprise.
  */
  const deja = EMPRISES.get(o);
  if (deja && deja.partOf === partOf && deja.faces === faces) return deja.f;
  const f = empriseAuPlan(o, partOf.get(roomOf(o)), faces);
  EMPRISES.set(o, { partOf, faces, f });
  return f;
}

/** Le cadrage du plan : rotation (rad), zoom, et déplacement en pixels. */
export interface VuePlan {
  zoom: number;
  ox: number;
  oy: number;
  rot: number;
}

/**
 * LE PLAN DROIT ET ENTIER : zoom 1, centré, et tourné juste ce qu'il faut
 * pour que ses murs soient droits à l'écran (`planFrameAngle`). C'est le
 * cadrage d'ouverture de l'écran du plan, et celui que rend « Recadrer ».
 */
export function vueDroiteDuPlan(walls: WallSeg[]): VuePlan {
  const t = planFrameAngle(walls);
  const rot = t <= Math.PI / 4 ? -t : Math.PI / 2 - t;
  return { zoom: 1, ox: 0, oy: 0, rot: Math.abs(rot) < 1e-3 ? 0 : rot };
}

/** Le temps qu'un plan met à revenir droit et entier (ms) : celui de la maquette qui se recentre. */
const DUREE_DU_RETOUR = 350;

/** Le cadrage `v` est-il déjà le plan droit et entier `droite` ? */
export function estRecadre(v: VuePlan, droite: VuePlan): boolean {
  const d = Math.atan2(Math.sin(v.rot - droite.rot), Math.cos(v.rot - droite.rot));
  return (
    Math.abs(v.zoom - droite.zoom) < 1e-3 &&
    Math.abs(v.ox - droite.ox) < 0.5 &&
    Math.abs(v.oy - droite.oy) < 0.5 &&
    Math.abs(d) < 1e-3
  );
}

/**
 * DE QUOI VISER LE PLAN DEPUIS L'EXTÉRIEUR — le glisser-poser du catalogue.
 *
 * Le plan est le seul à savoir où il est à l'écran et quelle échelle il
 * porte : un meuble tiré depuis une fenêtre POSÉE PAR-DESSUS ne peut pas
 * atterrir sans le lui demander. Il remonte donc ces deux services, et rien
 * d'autre — l'écran n'a pas à connaître le zoom, la rotation, ni le cadrage.
 *
 * LA MESURE SE FAIT AU DÉBUT DU GESTE, pas au lâcher : `measureInWindow`
 * rend sa réponse plus tard, et un meuble qui se pose une image après le
 * doigt se pose à côté.
 */
export interface ViseurPlan {
  /** Le cadre du plan en coordonnées de page. `null` s'il n'est pas monté. */
  mesurer: (rendu: (cadre: CadreEcran | null) => void) => void;
  /** Un point de page vers le plan, en mètres. `null` s'il tombe dehors. */
  viser: (
    page: { x: number; y: number },
    cadre: CadreEcran,
  ) => { x: number; z: number } | null;
  /** Le cadrage à l'écran, pour poser la maquette dessus (voir `vueSurLePlan`). */
  cadrage: () => CadrageDuPlan | null;
  /** Où est le meuble choisi, dans le cadre du plan : sa fiche ne le cache pas (voir `leveePourLaFiche`). */
  tenu: () => { haut: number; bas: number; cadre: number } | null;
}

/**
 * SOUS LA RANGÉE DES PASTILLES (2D/3D, Visiter, contrôle…), qui tient le haut
 * du plan : 10 de marge, 34 de pastille, 10 d'air. Ce qui se pose en haut à
 * gauche du plan commence là — sans quoi il se colle à elles.
 */
const HAUT_SOUS_LES_PASTILLES = 54;

interface Props {
  /** Cotes visibles le long des murs. */
  showMeasures: boolean;
  /** Cadrage de départ — celui que la 3D avait, quand on en revient. */
  vueInitiale?: VuePlan;
  /**
   * CE QUE LES BARRES POSÉES SUR LE PLAN EN CACHENT, en haut et en bas (pt).
   * Vu sur les captures du simulateur : le plan se centrait sur tout le
   * canevas, et les pastilles du haut comme les outils du bas en mangeaient
   * les bords — un grand vide au-dessus, le bas sous les boutons. Le
   * cadrage de départ se centre sur ce qui reste visible.
   */
  marges?: MargesDuPlan;
  /** La page de fin de scan : les côtés pas vus, en tirets (voir `geometry/manquants`). */
  manquants?: { a: Pt; b: Pt }[];
  /** Les endroits restés ouverts, en orange : ils se voient hors Édition aussi (voir `geometry/fermetures`). */
  fermetures?: readonly Fermeture[];
  /** Un appui sur « Fermer ». Absent : le plan attend autre chose du doigt. */
  onFermer?: (f: Fermeture) => void;
  /** Une consigne de pose est affichée sous l'en-tête : ce qu'elle y prend (pt). */
  consigne?: number;
  /** Cadrage courant, remonté à chaque geste : la 3D le reprend tel quel. */
  onView?: (v: VuePlan) => void;
  /**
   * Remonte de quoi VISER le plan depuis l'écran — le glisser-poser du
   * catalogue. Appelé une fois au montage, et avec `null` au démontage.
   */
  onViseur?: (v: ViseurPlan | null) => void;
  /**
   * « RECADRER » : remonte de quoi remettre le plan droit et entier — une
   * fonction quand le plan a été déplacé, tourné ou zoomé, `null` quand il
   * l'est déjà (et au démontage). Voir `vueDroiteDuPlan`.
   */
  onRecadreur?: (recadrer: (() => void) | null) => void;
  /** Mode édition : sélection des murs + poignées de coin. */
  editable: boolean;
  /**
   * HORS ÉDITION, UNE PORTE, UNE FENÊTRE, UN MEUBLE OU LE CHIFFRE D'UNE COTE
   * RÉPOND QUAND MÊME à un appui franc : l'écran passe alors en édition avec
   * l'élément choisi (voir `ouvrirAuToucher`, `ResultScreen`). Rien d'autre ne
   * change : un mur, une pièce, un glissé gardent l'effet qu'ils ont hors édition.
   */
  toucherOuvre?: boolean;
  selectedWallId: string | null;
  /**
   * LE MUR TOUCHÉ, ET LA PIÈCE D'OÙ ON L'A TOUCHÉ : d'un côté c'est le mur du
   * bureau, de l'autre celui du WC (voir `murEntier`). `partie` : un bout
   * seulement, demandé exprès (« Une partie »).
   */
  onSelectWall: (id: string | null, vuDe?: string | null, partie?: boolean) => void;
  /** Le mur choisi, d'un angle à l'autre ; ou le bout qu'on a demandé. */
  murTenu?: MurEntier | null;
  /** « Une partie » est demandée, de ce mur-là : l'appui choisit un bout, un autre appui un autre bout. */
  partieDe?: MurEntier | null;
  /**
   * Cheminement des gaines, du tableau à chaque appareil. Calque optionnel :
   * sans tableau posé, l'écran n'en fournit pas, et rien ne se dessine.
   * La pose de chaque tracé dit où il retombe le long d'un mur.
   */
  cableRoutes?: TraceGaine[];
  /**
   * Repère de circuit par appareil (C1, C2…) : ce qu'on donne à celui qui
   * tire les gaines. Absent = pas de repérage, le plan reste nu.
   */
  circuitMarks?: Map<string, string>;
  /** Le mot de chaque appareil que « Normes auto » vient de poser ; absent, rien ne s'écrit. */
  pourquoi?: Map<string, string>;
  /**
   * LE PLAN DU NIVEAU DU DESSOUS, en filigrane.
   *
   * On ne recale pas un étage sur du vide : sans le plan du bas en
   * transparence, rien ne dit où tombe la cage d'escalier. C'est le seul
   * repère commun entre deux relevés qu'ARKit a démarrés à deux endroits
   * différents.
   *
   * Purement décoratif : rien ne s'y sélectionne et rien ne s'y aimante,
   * sinon on éditerait l'étage qu'on ne regarde pas.
   */
  filigrane?: WallSeg[];
  /**
   * L'IMAGE PARTAGÉE, PLEIN CADRE — revue « Léon » : l'image d'une chambre
   * de 3 m sortait au plafond d'échelle de l'écran (55 pt/m), le plan sur la
   * moitié de la largeur et le sol sur un dixième de l'image. Le temps de la
   * capture, un plan qu'on n'a ni zoomé ni déplacé s'agrandit jusqu'au
   * cadre. Un plan cadré à la main part tel qu'on le voit.
   */
  pleinCadre?: boolean;
  /** Une feuille couvre le plan : il garde son dessin, et se redessine une fois, découvert (voir `Fige`). */
  fige?: boolean;
  /**
   * LES POSES OFFERTES À UN MUR NEUF — les fantômes bleus qu'on touche.
   *
   * Relevé du patron : « "Ajouter un mur" doit afficher les multiples
   * possibilités d'attachement à un autre mur dans des angles de 90° et 180°
   * pour droit, à chaque fin de mur ; ces choix de pose doivent être en bleu
   * à faible opacité ».
   *
   * Elles se calculent dans la géométrie (`posesDeMur`) et se dessinent ici :
   * le plan sait où sont les bouts, il ne sait pas ce qu'on veut y faire.
   */
  poses?: PoseDeMur[];
  onPose?: (id: string) => void;
  /**
   * MODE RECALAGE : le glissement déplace L'ÉTAGE, pas la vue.
   *
   * Le filigrane du niveau du dessous ne sert à rien si l'on ne peut pas
   * poser l'étage dessus — c'était le cas : le repère s'affichait, et
   * aucun geste ne permettait de bouger le plan du dessus. On détourne
   * donc le geste le plus naturel, celui qu'on ferait spontanément :
   * prendre le plan et le glisser jusqu'à ce que la cage d'escalier tombe
   * en face de la cage d'escalier.
   *
   * Le déplacement arrive en MÈTRES : l'appelant n'a pas à connaître le
   * zoom ni la rotation de la vue.
   */
  recalage?: (dx: number, dz: number) => void;
  /** Photos de repérage punaisées sur les murs. */
  photos?: { id: string; wallId: string; along: number; auto?: boolean }[];
  onSelectPhoto?: (id: string) => void;
  /** Meuble sélectionné : surligné, déplaçable, supprimable. */
  selectedObjectId?: string | null;
  /**
   * PLUSIEURS MEUBLES CHOISIS — manque proposé par l'agent testeur MEUBLES.
   * Ils se dessinent comme le meuble tenu ; l'ensemble se glisse d'un doigt
   * (`GroupeDragHandle`), et toucher un meuble l'ajoute ou le retire (c'est
   * l'écran qui en décide, par `onSelectObject`).
   */
  meublesChoisis?: string[];
  /** La croix du mur choisi, à côté de sa poignée de rotation. */
  onDeleteWall?: (id: string) => void;
  /** Pièce sélectionnée : son cartouche est mis en avant. */
  selectedRoomId?: string | null;
  /** Appui sur le sol d'une pièce (mode édition) : la sélectionne. */
  onSelectRoom?: (id: string | null) => void;
  /**
   * DÉPLACER LA PIÈCE CHOISIE, au doigt.
   *
   * Une pièce ajoutée tombe à côté du plan ; il faut la pousser contre
   * celle qui la jouxte. Le doigt posé DANS son contour la prend et la
   * fait glisser — le même geste que pour un meuble, et le même aimant
   * à l'arrivée. Les déplacements arrivent en mètres, dans le repère du
   * monde : la vue peut être tournée, le plan ne s'en occupe pas.
   */
  /** `aimant` : faux pendant le glisser, vrai au lâcher (voir `moveRoom`). */
  onMoveRoom?: (dx: number, dz: number, aimant?: boolean) => void;
  /** Appui sur le cartouche d'une pièce (mode édition) : la renomme. */
  onEditRoomName?: (id: string) => void;
  /**
   * Pièces en défaut de conformité électrique : leurs murs passent en rouge
   * foncé. C'est le seul signal visible sans ouvrir un menu.
   */
  /** Cotes du meuble sélectionné : réclamées par « Mesures », dans sa fiche. */
  showObjectDims?: boolean;
  /** Appui sur le vide : `null` retire aussi la sélection d'un meuble. */
  onSelectObject?: (id: string | null) => void;
  /**
   * COMBLER UN TROU DU RELEVÉ : le mur manquant, et la porte avec.
   *
   * Sans ce geste, deux bouts de mur que le scan a laissés séparés ne se
   * rejoignaient par aucun moyen simple — il fallait deviner où poser un
   * mur à la main, au pixel près.
   */
  onComblerTrou?: (trou: TrouDeReleve) => void;
  /** Les meubles qui en chevauchent un autre : leur trait reste rouge. */
  meublesEnConflit?: Set<string>;
  /** Ceux qui retiennent la mesure tapée, tant que la phrase le dit : cernés de rouge, et à glisser sans les choisir d'abord. */
  retenuPar?: { ids: string[]; glisser: boolean } | null;
  /**
   * Appui sur un recoin poché en noir : `at` est un point dedans. Il sert à
   * le déclarer (« C'est un placard »).
   */
  onRecoin?: (at: Pt) => void;
  /** Ouverture sélectionnée : elle se retaille en largeur et en hauteur. */
  selectedOpeningId?: string | null;
  onSelectOpening?: (id: string | null) => void;
  /** Glissée, puis lâchée : ce qu'il faut en dire (place qui manque, allège descendue), ou rien. */
  onOuvertureDeplacee?: (id: string, mot: string | null, cible: Pt) => void;
  /** Appui sur un symbole d'appareillage : ouvre son mur vu de face. */
  onSelectFixture?: (id: string, wallId: string) => void;
  /**
   * Le PLAFOND : points lumineux, détecteurs, caméras, bouches de VMC.
   *
   * C'est le calque qui manquait pour faire un vrai plan d'électricien. Il
   * s'affiche ou se cache : superposé au sol et à son mobilier, il devient
   * vite illisible, et on ne le regarde pas en même temps que le reste.
   */
  ceiling?: CeilingFixture[];
  showCeiling?: boolean;
  /**
   * Les points cardinaux autour du plan.
   *
   * On les cache comme un calque : sur un plan serré, quatre pastilles au
   * bord prennent la place des cotes qu'on est venu lire.
   */
  showNorth?: boolean;
  /**
   * L'appareillage électrique, affiché ou non.
   *
   * C'est le sujet de l'application, donc il est là par défaut. Mais sur un
   * logement équipé, ses symboles couvrent la maçonnerie qu'on est venu
   * regarder : il faut pouvoir voir le plan nu sans rien supprimer.
   */
  showFixtures?: boolean;
  /** `null` = plus rien de sélectionné au plafond (appui dans le vide). */
  onSelectCeiling?: (id: string | null) => void;
  /**
   * Pose en cours : le prochain appui donne un POINT, et rien d'autre.
   *
   * Sans cette étape, l'appui était intercepté par ce qui se trouvait
   * dessous — un cartouche de pièce demandait à renommer, un mur se
   * sélectionnait, et le plafond ne recevait rien. Un calque de capture,
   * posé par-dessus tout le dessin, rend le geste indépendant de ce qui
   * traîne en dessous. Et l'appareil se pose là où le doigt s'est posé,
   * pas au centre de la pièce : quatre spots ne se posent pas au même
   * endroit.
   */
  placing?: boolean;
  /**
   * UN APPAREIL ATTEND SON MUR : le prochain appui donne le mur le plus proche
   * du doigt, comme `placing` donne un point.
   *
   * Meubles, menuiseries et appareils passent devant le mur : ils prenaient
   * l'appui, et la cuisine — le mur qu'on équipe le plus — n'offrait que
   * « 5 éléments ici », sans le mur parmi eux.
   *
   * `t` : où le mur a été touché, en fraction de son axe — l'appareil va là.
   * `at` : le point du plan, quand le doigt est franchement d'un côté du mur —
   * il dit quelle pièce on équipe.
   */
  onPoseAuMur?: (wallId: string, t: number, at: Pt | null) => void;
  /**
   * UN LIEN ATTEND SON AUTRE BOUT : ce qui peut l'être passe devant. Un
   * interrupteur est toujours près d'une porte, et « 2 éléments ici »
   * proposait la porte.
   */
  repondAuLien?: (id: string) => boolean;
  /**
   * ON TIRE UNE PIECE : poser, glisser, lacher.
   *
   * Releve du patron : « a la selection d'une piece a ajouter, elle se place
   * automatiquement et impossible de creer des murs pour faire la piece
   * facilement ». Le geste rend les deux coins ; le magasin en fait quatre
   * murs, et reprend ceux qui existent deja.
   */
  tracantPiece?: boolean;
  onTracerPiece?: (a: Pt, b: Pt) => void;
  /**
   * ON TRACE DES MURS, COIN APRÈS COIN — relevé du patron : « ajouter un mur
   * exactement là où on le souhaite ». Le calque `CalqueTrace` capte le
   * doigt ; un doigt pose un coin, deux doigts déplacent et zooment le plan.
   */
  /** `bas` : ce que la carte du tracé couvre du bas du plan. */
  traceMurs?: { coins: Pt[]; aimant: boolean; epaisseur?: number; bas?: number } | null;
  /** Un coin, ou — avec `depart` — un mur tiré du doigt (voir `lireLeGeste`). */
  onTraceCoin?: (v: Visee, depart?: DepartDuMur) => void;
  onPlaceAt?: (at: Pt) => void;
  /**
   * L'appareil de plafond en cours de réglage.
   *
   * Tant qu'on le déplace, le plan se DÉGAGE : meubles et cartouches de
   * pièce s'effacent. Un point lumineux se pose par rapport aux murs, et
   * c'est justement ce qu'un canapé dessiné par-dessus empêche de voir.
   */
  selectedCeilingId?: string | null;
  /**
   * LES MOTS ÉCRITS SUR LE PLAN — voir {@link NotesLayer}.
   *
   * Ils se peignent au-dessus de tout le reste : une remarque à moitié
   * cachée sous un canapé n'est pas une remarque.
   */
  notes?: PlanNote[];
  selectedNoteId?: string | null;
  onSelectNote?: (id: string | null) => void;
  /** La ligne de spots tenue en main : elle se surligne d'un bout à l'autre. */
  selectedCeilingRow?: string | null;
  /**
   * Le retour de mur choisi, ou `null`.
   *
   * L'écran en a besoin pour y poser un appareil : choisir un retour puis
   * demander une prise doit la mettre LÀ, pas au milieu du mur. Sans cette
   * remontée, la sélection restait un simple surlignage.
   */
  onPierChange?: (
    pier: { wallId: string; t0: number; t1: number; longueur: number } | null,
  ) => void;
  /**
   * UN JETON QUI EFFACE LE RETOUR CHOISI — l'écran le fait tourner quand
   * une autre sélection prend la main, ou quand on referme le menu : le
   * retour vit ici, et deux sélections ne coexistent pas.
   */
  retourEfface?: number;
  /**
   * LES PORTES QU'UN MEUBLE EMPÊCHE DE S'OUVRIR — relevé du patron, point 6
   * de la réflexion « grand public ». Leur battant se dessine en rouge, sa
   * surface teintée : on voit d'un coup d'œil quelle porte coince.
   */
  portesBloquees?: Set<string>;
  /**
   * Les mêmes, pour le meuble que le doigt tient en vol : la porte rougit
   * dès qu'il entre dans son battant, sans attendre le lâcher (voir
   * `useEnVol`).
   */
  bloqueesEnVol?: (meuble: ObjectData) => Set<string>;
  /** LES MEUBLES QUI DÉPASSENT DEVANT UNE PORTE LIBRE DE BATTRE (vote 59) : c'est eux qui rougissent, pas elle. */
  meublesDeTravers?: Set<string>;
  /** Le meuble que le doigt tient en vol en est-il un ? */
  deTraversEnVol?: (meuble: ObjectData) => boolean;
  /**
   * LA RÈGLE LIBRE — relevé du patron, point 7 de la réflexion « grand
   * public » : mesurer entre deux points du plan. Sortie (`regle` non nul),
   * chaque appui pose un bout ; ses bouts se glissent. L'écran accroche les
   * points (coins, nu des murs, meubles) : le plan ne fait que viser.
   */
  regle?: { a: Pt | null; b: Pt | null } | null;
  /** Un appui sur le plan, règle sortie : le point visé, et la largeur d'un doigt (m). */
  onRegleTap?: (p: Pt, tolerance: number) => void;
  /** Un bout de règle glissé. */
  onRegleBout?: (bout: 'a' | 'b', p: Pt, tolerance: number) => void;
  /** Les cotes gardées, à l'étage affiché. */
  mesures?: Mesure[];
  selectedMesureId?: string | null;
  onSelectMesure?: (id: string | null) => void;
}

/**
 * Plan 2D vu de dessus, dérivé du store (source de vérité paramétrique).
 * En lecture : plan épuré, cotes discrètes. En édition : murs sélectionnables
 * et coins déplaçables (les murs soudés au même coin suivent).
 */
/**
 * LES MARGES DE LA TOILE — ce qu'on peint au-delà de l'écran, tout autour.
 *
 * Relevés du patron, deux diagnostics à l'appui, vidéos image par image :
 *   1. « encore des bugs au zoom, pincer, relâcher » : sur un plan zoomé,
 *      l'écran se figeait au début du geste — la toile s'agrandissait à la
 *      prise du doigt, et tout le plan se repeignait sur sept écrans ;
 *   2. « pire qu'avant, il se déplace tout seul au relâcher » : les marges,
 *      recalculées à chaque lâcher, faisaient changer la taille de la toile
 *      ET son cadrage (`viewBox`) dans le même rendu. Le dessin natif restait
 *      calé sur l'ancien cadrage : le plan partait hors de l'écran au lâcher,
 *      et n'était remis en place qu'au geste suivant.
 *
 * Une seule règle tient les deux : LA TOILE NE CHANGE JAMAIS DE TAILLE. Sa
 * marge est fixe, la même de chaque côté, tirée des seules dimensions de la
 * zone du plan — elle ne bouge qu'avec elles (une rotation de l'écran). Un
 * geste n'a rien à repeindre en commençant, un lâcher ne change que le
 * dessin, et le plan ramené au centre n'est jamais coupé.
 */
export interface MargesDeToile {
  g: number;
  h: number;
  d: number;
  b: number;
}
const SANS_MARGE: MargesDeToile = { g: 0, h: 0, d: 0, b: 0 };
const MargeDeLaToile = React.createContext<MargesDeToile>(SANS_MARGE);

/** La marge fixe de la toile pour une zone de plan : quatre dixièmes de sa plus grande dimension. */
export function margeFixeDeToile(largeur: number, hauteur: number): MargesDeToile {
  if (largeur <= 0 || hauteur <= 0) return SANS_MARGE;
  const m = Math.round(0.4 * Math.max(largeur, hauteur));
  return { g: m, h: m, d: m, b: m };
}

/**
 * LA COUCHE DU GESTE, QUI PORTE LA TOILE.
 *
 * Ses marges viennent du rendu de l'éditeur, avec le cadrage : elles ne
 * changent jamais pendant un geste, et la couche n'est jamais reprise par
 * un commit qui ne la rend pas (voir la revue experte : sous Fabric, un tel
 * commit recopierait la transformation du dernier rendu React).
 */
function CoucheDuPlan({
  style,
  marges,
  gestes,
  children,
}: {
  style: React.ComponentProps<typeof Animated.View>['style'];
  marges: MargesDeToile;
  /** Le glissement de la pièce choisie : voir `piece` dans l'éditeur. */
  gestes?: GestureResponderHandlers;
  children: React.ReactNode;
}) {
  return (
    <MargeDeLaToile.Provider value={marges}>
      <Animated.View
        collapsable={false}
        style={style}
        pointerEvents="box-none"
        {...gestes}>
        {children}
      </Animated.View>
    </MargeDeLaToile.Provider>
  );
}

/**
 * Comment un nom a trouvé sa place : sur le blanc de sa pièce, par-dessus ses
 * meubles, par-dessus ses points lumineux, n'importe où chez lui, hors de la
 * pièce avec un trait de rappel, ou de force au milieu.
 */
type PoseDuNom = 'libre' | 'meubles' | 'portes' | 'tout' | 'hors' | 'force';
interface NomPose {
  /** Le milieu de sa boîte à l'ouverture. */
  pos: Pt;
  /**
   * Le point du plan où il est accroché : le milieu de SON NOM, la première
   * ligne, et de combien cette ligne est au-dessus du milieu. Le patron veut les
   * noms fixes ; accroché par le milieu de sa boîte, « Salon » et ses deux
   * lignes de mesures descendait de 4,5 points à ×2,5 en s'arrêtant de grandir.
   */
  accroche: Pt;
  montee: number;
  textes: { t: string; role: 'nom' | 'aire' | 'hors' | 'invite' | 'ligne' }[];
  wpx: number;
  hpx: number;
  /** Posé HORS de sa pièce : le point de la pièce où mène son trait de rappel. */
  rappel?: Pt;
  /** Resserré pour tenir dans sa pièce (1 = taille normale) : voir `RESSERRES`. */
  echelle: number;
  pose: PoseDuNom;
  /** Abrégé ou sorti à l'ouverture : comment il s'écrit une fois que le zoom lui a fait de la place, et à partir d'où. */
  ample?: { des: number; nom: NomPose };
}
/** L'air, en largeur, entre les lettres d'un nom de pièce et son cadre bleu. */
const AIR_DU_CADRE = 8;
/** Où deux traits se croisent. */
function croisee(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }, d: { x: number; y: number }) {
  const [ux, uy, vx, vy] = [b.x - a.x, b.y - a.y, d.x - c.x, d.y - c.y];
  const det = ux * vy - uy * vx;
  if (Math.abs(det) < 1e-9) return null;
  const t = ((c.x - a.x) * vy - (c.y - a.y) * vx) / det;
  const s = ((c.x - a.x) * uy - (c.y - a.y) * ux) / det;
  return t >= 0 && t <= 1 && s >= 0 && s <= 1 ? { x: a.x + ux * t, y: a.y + uy * t } : null;
}
interface PlaceDehors {
  pos: Pt;
  rappel: Pt;
  traverse: boolean;
  defaut: number;
}
/** La place d'un nom chez lui, gardée d'un plan à l'autre tant que sa pièce et ce qui la touche n'ont pas bougé. */
interface PlaceSue extends Pick<NomPose, 'pos' | 'textes' | 'echelle'> {
  boite: { w: number; h: number };
  gene: boolean;
  posee: PoseDuNom;
  place: boolean;
  /** Son autre écriture, selon la façon dont il s'est posé. */
  amples: Map<PoseDuNom, NomPose['ample']>;
  /** Sa place hors de la pièce, abrégé puis en entier, et tout ce dont elle dépendait. */
  dehors: { voisinage: string; place: PlaceDehors | null }[];
  /** Chez lui malgré une porte, quand son trait traverserait la voisine. */
  malgreTout?: { textes: NomPose['textes']; f: number; trouve: { cand: Pt; box: { w: number; h: number } } | null };
}
const SANS_NOMS = new Map<string, NomPose>();
/** Un mot resté à sa place garde son identité d'un plan à l'autre : rien ne le redessine. */
function garderLesMemes<T>(neufs: Map<string, T>, avant: Map<string, T>): Map<string, T> {
  let tous = neufs.size === avant.size;
  const out = new Map<string, T>();
  for (const [id, neuf] of neufs) {
    const a = avant.get(id);
    const pareil = a !== undefined && JSON.stringify(a) === JSON.stringify(neuf);
    out.set(id, pareil ? a : neuf);
    if (!pareil) tous = false;
  }
  return tous ? avant : out;
}
/** Le milieu de sa boîte sur la feuille `m`, écrit `k` fois plus grand qu'à l'ouverture. */
const milieuDuNom = (car: NomPose, m: Pick<EffMapping, 'toPx'>, k: number) => {
  const q = m.toPx(car.accroche);
  return { x: q.x, y: q.y + car.montee * k };
};
/** De la première ligne d'un nom au milieu de sa boîte, à l'encre 1. */
const monteeDuNom = (lignes: number, echelle: number) => ((lignes - 1) / 2) * 12.5 * echelle;
/** Celle de ses deux écritures qui se lit à ce zoom. */
const nomEcrit = (car: NomPose, zoom: number): NomPose => (car.ample && zoom >= car.ample.des ? car.ample.nom : car);

/** Un mot du nom d'une pièce ; ses mesures suivent le mur qu'on tire. */
function MotEnVol({ piece, t, ...texte }: { piece: string; t: string } & Omit<React.ComponentProps<typeof SvgText>, 'children'>) {
  const mot = usePlanEnVol((st) => {
    const s = st.plan && /\d m²?$/.test(t) ? st.plan.parts.find((p) => p.roomId === piece)?.surface : null;
    if (!s) return t;
    if (t.endsWith('m²')) return t.replace(/(≈ )?\d[\d\s]*(,\d+)? m²$/, `${s.exact ? '' : '≈ '}${frM2(s.area)} m²`);
    return etendueEcrite(s);
  });
  return <SvgText {...texte}>{mot}</SvgText>;
}

/** Le nom d'une pièce, tel que VoiceOver le dit : entier, même quand le plan l'abrège. */
export const ditLaPiece = (nom: string, surface: { area: number } | null | undefined) =>
  [nom || 'Pièce sans nom', surface && `${frM2(surface.area)} mètres carrés`].filter(Boolean).join(', ');

const etendueEcrite = (s: Parameters<typeof etendueDeLaPiece>[0]) => {
  const e = etendueDeLaPiece(s);
  return `${e.width.toFixed(2)} × ${e.depth.toFixed(2)} m`.replace(/\./g, ',');
};

function ToileDuPlan({
  largeur,
  hauteur,
  children,
}: {
  largeur: number;
  hauteur: number;
  children: React.ReactNode;
}) {
  const { g, h, d, b } = React.useContext(MargeDeLaToile);
  const l = largeur + g + d;
  const t = hauteur + h + b;
  return (
    <Svg
      width={l}
      height={t}
      viewBox={`${-g} ${-h} ${l} ${t}`}
      style={g || h ? { marginLeft: -g, marginTop: -h } : undefined}>
      {children}
    </Svg>
  );
}

/**
 * CE QUI SUIT LE MEUBLE TENU — et rien d'autre ne se rend.
 *
 * Relevé du patron : « optimise la fluidité des déplacements de meubles ».
 * Pendant un glisser, le meuble vit « en vol » (`store/geste`) et le magasin
 * n'est écrit qu'au lâcher : l'éditeur et l'écran qui le porte ne se rendent
 * plus à chaque image. Seuls les morceaux qui DESSINENT le meuble tenu — son
 * empreinte, ses dégagements, ses poignées, ses puces — passent par ici :
 * ils lisent le meuble en vol à la place de celui du magasin, et se rendent
 * seuls.
 *
 * `render` est le dessin d'avant, tel quel : il reçoit le meuble à dessiner.
 */
export function SuitLeDoigt({
  objet,
  render,
}: {
  objet: ObjectData;
  render: (o: ObjectData, refuse: boolean) => React.ReactNode;
}) {
  // Tenu lui-même, ou chaise de la table qu'on tient.
  const enVol = useEnVol((s) => (s.objet?.id === objet.id ? s.objet : s.suite?.get(objet.id) ?? null));
  // Le rouge ne regarde que le meuble tenu : les autres ne se rendent pas
  // quand il bascule.
  const refuse = useEnVol((s) => s.objet?.id === objet.id && s.refuse);
  // La pièce qu'on glisse emporte ses meubles (voir `store/planEnVol`).
  const avecLaPiece = usePlanEnVol((s) => s.plan?.meubles.get(objet.id) ?? null);
  return <>{render(enVol ?? avecLaPiece ?? objet, refuse)}</>;
}

/**
 * Le meuble tenu, quel qu'il soit — pour ce qui en dépend sans le dessiner
 * (les battants qu'il bloque). `null` hors geste.
 */
export function SuitLeVol({ render }: { render: (o: ObjectData | null) => React.ReactNode }) {
  const enVol = useEnVol((s) => s.objet);
  return <>{render(enVol)}</>;
}

/** Une chose qui se choisit sur le plan, telle que la carte du choix la nomme. */
interface CibleDuPlan {
  cle: string;
  libelle: string;
  /** Où elle est : au plafond, au mur, un meuble, une menuiserie. */
  genre: string;
  icone: React.ReactNode;
  choisir: () => void;
  /** Le meuble, pour le montrer sur le plan et de face. */
  meuble?: string;
  /** Sa hauteur (m), et où il est à l'écran : de quoi séparer deux jumeaux (voir `direLesJumeaux`). */
  haut?: number;
  x?: number;
  /** Du doigt à son dessin, en points d'écran. Dit quand il peut n'être que frôlé : un appareil, une lampe, une menuiserie. */
  ecart?: number;
  /** Trop loin du doigt pour répondre (voir `auPlusPres`). */
  hors?: boolean;
  /** Un ruban lumineux, tracé le long des murs. */
  ruban?: boolean;
}

/** Où est le plan à l'écran, et ce qu'on vient d'y toucher : du haut au bas, en points. */
interface PlanSousLaCarte {
  haut: number;
  bas: number;
  touche: { haut: number; bas: number };
}

/**
 * LA CARTE DU CHOIX — « Quel meuble ? ». Deux meubles l'un sur l'autre se
 * cachent vus de dessus : elle les montre de face, et celui qu'on tient du
 * doigt s'allume aussi sur le plan. Toucher ailleurs la referme sans rien
 * choisir.
 */
function ChoixSousLeDoigt({
  choix,
  largeur,
  hauteur,
  marges,
  plan,
  face,
  montre,
  onMontrer,
  onFermer,
}: {
  choix: { x: number; y: number; cibles: CibleDuPlan[] };
  largeur: number;
  hauteur: number;
  /** L'en-tête et la barre sont posés sur le plan : dessous, un appui leur va. */
  marges?: { haut: number; bas: number };
  plan: PlanSousLaCarte | null;
  /** Les meubles de la pile vus de face, le plus haut d'abord. */
  face: BoiteDeFace[];
  /** Celui que le doigt tient sur la carte. */
  montre: string | null;
  onMontrer: (id: string | null) => void;
  onFermer: () => void;
}) {
  const c = useTheme();
  const styles = getStyles(c);
  const lecteur = useLecteurDEcran();
  const titre = useRef<View>(null);
  // VoiceOver restait sur le plan, derrière la carte : le curseur vient à la question.
  useEffect(() => {
    if (!lecteur) return;
    const t = setTimeout(() => {
      try {
        if (titre.current) AccessibilityInfo.sendAccessibilityEvent(titre.current, 'focus');
      } catch {
        // Sans curseur, la carte reste trouvable par balayage.
      }
    }, 400);
    return () => clearTimeout(t);
  }, [lecteur]);
  const deFace = face.length > 1;
  const { fontScale } = useWindowDimensions();
  // Une lampe parmi les meubles porte son signe : sa place s'ajoute, son nom garde la sienne.
  const LARGEUR = deFace ? (choix.cibles.some((x) => !x.meuble) ? 336 : 286) : 232;
  const LIGNE = deFace ? 54 : 52;
  /** La place d'un nom : la carte, moins ses marges, le dessin de face et le signe. */
  const placeDuNom = (signe: boolean) => LARGEUR - 28 - (deFace ? 118 : 0) - (signe ? 46 : 0);
  const aLAise = deFace ? Math.max(choix.cibles.length * LIGNE, 132) : choix.cibles.length * LIGNE;
  const left = Math.max(8, Math.min(largeur - LARGEUR - 8, choix.x - LARGEUR / 2));
  const plafond = Math.max(8, marges?.haut ?? 0);
  const plancher = hauteur - Math.max(8, marges?.bas ?? 0);
  /*
    À L'OPPOSÉ DE CE QU'ON TOUCHE — deux lecteurs sur trois : « la carte
    couvre le plan ». Hors du plan s'il y a la place, d'abord du côté où le
    meuble n'est pas ; sinon au bord, et jamais sur lui. Quelques points lui
    manquaient à 375, et elle mordait la cote du mur : elle se serre d'abord,
    jusqu'à la taille d'un doigt par ligne.
  */
  const enBas = !!plan && plan.touche.haut + plan.touche.bas > plan.haut + plan.bas;
  const cotes = plan
    ? [
        { dessus: true, place: plan.haut - 14 - plafond - 40 },
        { dessus: false, place: plancher - plan.bas - 14 - 40 },
      ]
    : [];
  if (!enBas) cotes.reverse();
  const dehors = [aLAise, choix.cibles.length * (44 + 2)].flatMap((min) => cotes.find((x) => x.place >= min) ?? [])[0];
  const corps = dehors ? Math.min(aLAise, dehors.place) : aLAise;
  const haut = 40 + corps;
  const loin = (): number | null => {
    if (!plan) return null;
    if (dehors) return dehors.dessus ? plan.haut - 14 - haut : plan.bas + 14;
    const bord = enBas ? plafond : plancher - haut;
    return bord + haut <= plan.touche.haut - 6 || bord >= plan.touche.bas + 6 ? bord : null;
  };
  const auDoigt = choix.y - haut - 22;
  const top = loin() ?? (auDoigt >= plafond ? Math.min(auDoigt, plancher - haut) : Math.min(plancher - haut, choix.y + 22));
  const choisir = (cb: CibleDuPlan) => {
    onFermer();
    cb.choisir();
  };
  return (
    <>
      <TouchableOpacity
        style={StyleSheet.absoluteFill}
        activeOpacity={1}
        onPress={onFermer}
        accessibilityRole="button"
        accessibilityLabel="Fermer le choix"
      />
      <View
        style={[styles.choixCarte, { left, top: Math.max(plafond, top), width: LARGEUR }]}
        testID="carte-du-choix"
        accessibilityRole="menu"
        accessibilityViewIsModal
        onAccessibilityEscape={onFermer}>
        <View ref={titre} accessible accessibilityRole="header">
          <Text style={styles.choixTitre} maxFontSizeMultiplier={PLAFOND_BARRE}>
            {choix.cibles.every((x) => x.meuble) ? 'Quel meuble ?' : 'Quel élément ?'}
          </Text>
        </View>
        <View style={styles.choixCorps}>
          {deFace && (
            <PileDeFace
              face={face}
              lignes={choix.cibles.map((x) => x.meuble ?? null)}
              hauteur={corps}
              montre={montre}
              onMontrer={onMontrer}
              onChoisir={(id) => {
                const cb = choix.cibles.find((x) => x.meuble === id);
                if (cb) choisir(cb);
              }}
            />
          )}
          <View style={styles.choixLignes}>
            {choix.cibles.map((cb) => (
              <Presse
                key={cb.cle}
                style={[styles.choixLigne, { height: corps / choix.cibles.length }, !!montre && montre === cb.meuble && { backgroundColor: c.blueSoft }]}
                accessibilityRole="menuitem"
                accessibilityLabel={`Choisir ${cb.libelle}`}
                accessibilityValue={{ text: cb.genre }}
                onPressIn={() => onMontrer(cb.meuble ?? null)}
                onPressOut={() => onMontrer(null)}
                onPress={() => choisir(cb)}>
                {/* De face, les meubles sont dessinés à gauche ; une lampe, une prise n'y sont pas : elles gardent leur signe. */}
                {(!deFace || !cb.meuble) && cb.icone ? <View style={styles.choixIcone}>{cb.icone}</View> : null}
                <View style={styles.choixTextes}>
                  {/* Un nom long passe sur deux lignes : réduit sur une seule, « Réfrigérateur encastré » se lisait à dix points, puis se coupait. */}
                  <Text
                    style={[styles.choixNom, largeurDuMot(cb.libelle) * 15 * Math.min(fontScale, PLAFOND_BARRE) > placeDuNom(!deFace || !cb.meuble) && styles.choixNomLong]}
                    numberOfLines={2}
                    maxFontSizeMultiplier={PLAFOND_BARRE}>
                    {cb.libelle}
                  </Text>
                  <Text style={styles.choixGenre} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE}>
                    {cb.genre}
                  </Text>
                </View>
              </Presse>
            ))}
          </View>
        </View>
      </View>
    </>
  );
}

/**
 * LE PLAN COUVERT NE SUIT PAS LE MAGASIN. « Décorer » garde le plan dessous :
 * chaque teinte essayée le redessinait, caché (trente pièces, au banc : 387 ms
 * de calcul par appui, 268 figé). `etat` est le magasin tel
 * qu'il était quand la feuille l'a couvert ; `reprises` change quand il faut
 * le relire, et c'est ce qui redessine, une seule fois.
 */
interface Fige {
  etat: ScanState | null;
  reprises: number;
}
/** Ce que le plan montre du magasin : celui d'avant la feuille, tant qu'il est figé. */
const useMagasinDuPlan = <T,>(fige: Fige, lire: (s: ScanState) => T): T => useScanStore((s) => lire(fige.etat ?? s));

/**
 * L'ÉDITEUR, TEL QUE LES ÉCRANS LE MONTENT — une enveloppe qui ne dessine rien.
 *
 * Relevé des testeurs (fluidité du plan 2D) : « une simple sélection coûte de
 * 75 à 170 ms ». L'écran du plan a soixante-dix-huit états et passe au plan
 * une trentaine de rappels écrits en ligne : neufs à chaque rendu de l'écran
 * — un bandeau qui s'ouvre, un enregistrement, une feuille —, ils faisaient
 * redessiner le plan entier à chaque fois, quand rien de ce qu'il montre
 * n'avait changé.
 *
 * L'enveloppe donne au dessin (`EditeurDuPlan`, mémoïsé) des rappels
 * STABLES : un relais par nom, créé une fois, qui appelle la fonction du
 * DERNIER rendu de l'écran. C'est ce qu'un `useCallback` ferait côté écran,
 * pour chacun des trois écrans qui montent le plan, sans en oublier aucun —
 * et sans le piège qui vient d'être corrigé sur le glisser d'une pièce : un
 * rappel figé au premier rendu (`onMoveRoomRef`). Le relais lit toujours le
 * rappel à jour ; seule sa présence compte pour le dessin (un rappel absent
 * reste absent).
 */
export function FloorplanEditor(props: Props) {
  const vif = useRef(props);
  vif.current = props;
  const relais = useRef(new Map<string, (...args: unknown[]) => unknown>()).current;
  const magasin = useRef<Fige>({ etat: null, reprises: 0 }).current;
  if (props.fige) magasin.etat ??= useScanStore.getState();
  else if (magasin.etat) {
    // Rien n'a changé sous la feuille : rien à redessiner.
    if (magasin.etat !== useScanStore.getState()) magasin.reprises++;
    magasin.etat = null;
  }
  const stables: Record<string, unknown> = {};
  for (const [cle, v] of Object.entries(props)) {
    if (typeof v !== 'function') {
      stables[cle] = v;
      continue;
    }
    let f = relais.get(cle);
    if (!f) {
      f = (...args: unknown[]) => {
        const actuel = (vif.current as unknown as Record<string, unknown>)[cle];
        return typeof actuel === 'function' ? actuel(...args) : undefined;
      };
      relais.set(cle, f);
    }
    stables[cle] = f;
  }
  return <EditeurDuPlan {...(stables as unknown as Props)} magasin={magasin} reprises={magasin.reprises} />;
}

/**
 * LE DESSIN NE SE REFAIT QUE SI CE QU'IL MONTRE CHANGE — les rappels sont
 * stables (voir l'enveloppe), et le cadrage de départ n'est lu qu'au
 * montage : l'écran le remet à jour après chaque geste, ce n'est pas une
 * raison de tout redessiner.
 */
function memesProps(avant: Props, apres: Props): boolean {
  // Couvert, il garde son image : au dévoilement, il se compare à ce qu'il avait dessiné.
  if (apres.fige) return true;
  const cles = new Set([...Object.keys(avant), ...Object.keys(apres)]);
  for (const cle of cles) {
    if (cle === 'vueInitiale' || cle === 'fige') continue;
    if (!Object.is((avant as unknown as Record<string, unknown>)[cle], (apres as unknown as Record<string, unknown>)[cle])) {
      return false;
    }
  }
  return true;
}

// Le dessin garde le nom de l'éditeur : c'est lui que les bancs comptent dans
// les piles d'appels (voir `meublefluide`, `maj-plan2d`).
// eslint-disable-next-line @typescript-eslint/no-shadow
const EditeurDuPlan = React.memo(function FloorplanEditor({
  magasin,
  showMeasures,
  vueInitiale,
  marges: margesDeLEcran,
  consigne = 0,
  onView,
  onViseur,
  onRecadreur,
  editable,
  toucherOuvre = false,
  selectedWallId,
  onSelectWall,
  murTenu = null,
  partieDe = null,
  cableRoutes: cableRoutesDemandees,
  circuitMarks: circuitMarksDemandes,
  pourquoi,
  filigrane,
  pleinCadre,
  manquants,
  fermetures,
  onFermer,
  poses,
  onPose,
  recalage,
  photos,
  onSelectPhoto,
  selectedObjectId,
  meublesChoisis,
  onDeleteWall,
  selectedRoomId,
  onSelectRoom,
  onMoveRoom,
  onEditRoomName,
  retourEfface,
  portesBloquees,
  bloqueesEnVol,
  meublesDeTravers,
  deTraversEnVol,
  regle,
  onRegleTap,
  onRegleBout,
  mesures,
  selectedMesureId,
  onSelectMesure,
  onSelectFixture,
  ceiling,
  showCeiling: showCeilingDemande,
  showNorth = true,
  showFixtures: showFixturesDemande = true,
  onSelectCeiling,
  placing,
  onPoseAuMur,
  repondAuLien,
  tracantPiece,
  onTracerPiece,
  traceMurs,
  onTraceCoin,
  onPlaceAt,
  notes,
  selectedNoteId,
  onSelectNote,
  selectedCeilingId,
  selectedCeilingRow,
  onPierChange,
  selectedOpeningId,
  onSelectOpening,
  onOuvertureDeplacee,
  onSelectObject,
  onComblerTrou,
  meublesEnConflit,
  retenuPar,
  onRecoin,
  showObjectDims,
}: Props & { magasin: Fige; reprises: number }) {
  /*
    LE MODE ÉLECTRICITÉ, LU ICI ET NULLE PART AILLEURS POUR LE PLAN.

    Relevé du patron : « c'est trop axé électricité et pas très intuitif pour
    ceux qui n'y comprennent rien ». Sans le mode, le plan ne dessine ni
    appareils, ni plafond équipé, ni gaines, ni repères de circuit — même si
    le relevé en porte. Il les MASQUE : les données restent, et rallumer le
    mode les rend telles quelles (voir `store/usage`).

    C'EST LE PLAN QUI LIT LA PRÉFÉRENCE, et non l'écran qui la lui passe : il
    est monté par l'écran du relevé, par l'export, par l'exploration — un
    seul oubli parmi eux, et un particulier verrait réapparaître une prise.
    Une décision prise à la source ne s'oublie pas en route.
  */
  const modeElec = useModeElec();
  /** Les menuiseries et les meubles répondent-ils au doigt ? Voir `toucherOuvre`. */
  const prenable = editable || toucherOuvre;
  /*
    SANS LE MODE, RESTENT LES LAMPES — décision du patron : elles se voient pour
    tout le monde, en petites lampes claires (voir `LampesLayer`). Le reste de
    l'électricité ne se montre pas.
  */
  const lampes = modeElec ? AUCUNE_LAMPE : lesLampes(ceiling);
  /** L'appareil de plafond qu'on règle en électricien : autour de lui, le plan s'efface. Pas autour d'une lampe. */
  const plafondEnMain = modeElec ? selectedCeilingId : null;
  const ligneEnMain = modeElec ? selectedCeilingRow : null;
  const showFixtures = modeElec && showFixturesDemande;
  const showCeiling = modeElec ? showCeilingDemande : false;
  const cableRoutes = modeElec ? cableRoutesDemandees : undefined;
  const circuitMarks = modeElec ? circuitMarksDemandes : undefined;
  const tousLesMurs = useMagasinDuPlan(magasin, (s) => s.walls);
  const niveauCourant = useMagasinDuPlan(magasin, (s) => s.niveauCourant);
  const toutesLesOuvertures = useMagasinDuPlan(magasin, (s) => s.openings);
  const tousLesMeubles = useMagasinDuPlan(magasin, (s) => s.objects);
  const showFurniture = useMagasinDuPlan(magasin, (s) => s.showFurniture);
  const currentSaveId = useMagasinDuPlan(magasin, (s) => s.currentSaveId);
  const toutesLesPieces = useMagasinDuPlan(magasin, (s) => s.rooms);
  const toutLAppareillage = useMagasinDuPlan(magasin, (s) => s.fixtures);
  /*
    UN SEUL ÉTAGE À LA FOIS — relevé du patron, capture à l'appui :
    « ajouter un étage ne fonctionne pas bien, une construction mal faite
    apparaît sur un autre plan ».

    L'écran des résultats filtrait par niveau : ses chiffres, son métré, son
    dossier ne parlaient que de l'étage choisi. Le DESSIN, lui, ne filtrait
    rien — il lisait les murs, les pièces, les meubles et l'appareillage
    directement dans le magasin, tous niveaux confondus. On voyait donc deux
    logements l'un sur l'autre, chacun avec son cartouche de pièce.

    Et ce n'était pas seulement laid : les jonctions d'onglet se calculent
    sur le GRAPHE des murs. Deux étages mêlés, et un mur du haut s'assemble
    avec un mur du bas qu'il croise — c'est la « construction mal faite ».

    Le niveau du dessous reste visible, mais à sa place : en filigrane, un
    trait d'axe, posé par l'écran (`filigrane`).
  */
  const { walls, openings, rooms, fixtures, objects: meublesDuNiveau } = useMemo(
    () =>
      filtrerAuNiveau(
        {
          walls: tousLesMurs,
          openings: toutesLesOuvertures,
          rooms: toutesLesPieces,
          fixtures: toutLAppareillage,
          photos: [],
          objects: tousLesMeubles,
          ceiling: [],
        },
        niveauCourant,
      ),
    [
      tousLesMurs,
      toutesLesOuvertures,
      toutesLesPieces,
      toutLAppareillage,
      tousLesMeubles,
      niveauCourant,
    ],
  );
  const appliques = modeElec ? AUCUNE_LAMPE_AU_MUR : lesAppliques(fixtures);
  // Un appareil de plafond en réglage : le sol s'efface pour qu'on voie
  // où il tombe par rapport aux murs.
  /*
    STABLE D'UN RENDU À L'AUTRE — sinon les mémos qui en dépendent se
    refont à chaque image. Un tableau littéral `[]` est un objet NEUF à
    chaque rendu : le mémo des cartouches, qui compte les meubles à esquiver,
    se recalculerait cinquante fois par seconde pendant un glissement.
  */
  const objects = useMemo(
    () =>
      showFurniture && !plafondEnMain && !ligneEnMain
        ? meublesDuNiveau
        : VIDE_MEUBLES,
    [showFurniture, plafondEnMain, ligneEnMain, meublesDuNiveau],
  );
  const north = useMagasinDuPlan(magasin, (s) => s.north);
  const colorOpenings = useMagasinDuPlan(magasin, (s) => s.showOpeningColors);
  const showSurfaces = useMagasinDuPlan(magasin, (s) => s.showSurfaces);
  const showGrille = useMagasinDuPlan(magasin, (s) => s.showGrille);
  const showReperesBaies = useMagasinDuPlan(magasin, (s) => s.showReperesBaies);
  const c = useTheme();
  const styles = getStyles(c);
  /* Le conteneur du plan : c'est LUI qu'on mesure pour viser depuis
     l'ecran, pas son parent, qui porte des marges. */
  const hote = useRef<View>(null);
  const [layout, setLayout] = useState({ w: 0, h: 0 });
  const setNorth = useScanStore((s) => s.setNorth);
  /** La consigne d'orientation est affichée : le prochain appui valide. */
  const [invite, setInvite] = useState(false);
  // Un plan qu'on quitte en pleine invitation n'oublie pas la boussole allumée.
  const boussoleAllumee = useRef(false);
  useEffect(() => () => {
    if (boussoleAllumee.current) RoomScan.stopHeading().catch(() => {});
  }, []);

  // Navigation du plan : zoom (pincer), déplacement (glisser), rotation (torsion).
  const [view, setView] = useState(
    vueInitiale ?? { zoom: 1, ox: 0, oy: 0, rot: 0 },
  );
  /** Le dernier doigt posé, dans le cadre du plan (px). Voir `toucher`. */
  const dernierToucher = useRef<{ x: number; y: number } | null>(null);
  /** Le coin du cadre du plan dans la fenêtre (px) : voir le pincement. */
  const origineDuCadre = useRef({ x: 0, y: 0 });
  /** Un second doigt est posé, même immobile : le geste est au plan (voir `CalqueTrace`). */
  const plusieursDoigts = useRef(false);
  /** Le pivot du plan (`pivotDuPlan`), pour le geste qui vit dans un `useRef`. */
  const pivotRef = useRef(0);
  /** Plusieurs choses sous le doigt : la carte qui demande laquelle. */
  const [choixSousLeDoigt, setChoixSousLeDoigt] = useState<{
    x: number;
    y: number;
    cibles: CibleDuPlan[];
  } | null>(null);
  /** Le meuble que le doigt tient sur cette carte : il s'allume sur le plan. Carte fermée, plus rien. */
  const [tenuSurLaCarte, setTenuSurLaCarte] = useState<string | null>(null);
  const montre = choixSousLeDoigt ? tenuSurLaCarte : null;
  /*
    LA QUESTION TOMBE AVEC SON SUJET — superviseur compréhension, 02/01/2027 :
    une lampe posée depuis le catalogue ouvrait sa fiche par-dessus « Quel
    meuble ? », restée là. Quelque chose d'autre est pris, ou les meubles ont
    changé : elle se ferme.
  */
  const enMain = selectedWallId ?? selectedObjectId ?? selectedOpeningId ?? selectedCeilingId ?? selectedCeilingRow ?? selectedNoteId ?? selectedMesureId ?? selectedRoomId ?? null;
  const sujetDeLaCarte = useRef({ enMain, objects });
  useEffect(() => {
    const avant = sujetDeLaCarte.current;
    sujetDeLaCarte.current = { enMain, objects };
    if ((enMain && enMain !== avant.enMain) || objects !== avant.objects) setChoixSousLeDoigt(null);
  }, [enMain, objects]);
  // Le plan bouge : la carte, posée près d'un point, n'a plus de sens. Elle
  // se ferme au lâcher du geste, dans le même rendu (voir `poserLeGeste`).
  /*
    LE PLAN DIT OÙ IL EN EST — et la 3D reprend exactement là.

    Passer en volume donnait un logement orienté autrement : on avait tourné
    le plan pour l'avoir dans le bon sens, et la 3D repartait de son angle à
    elle. Le relevé du chantier est net : « le plan doit se placer exactement
    comme l'autre ». On remonte donc la rotation, le zoom et le déplacement à
    l'écran qui les tient, et c'est lui qui les repasse à la vue d'à côté.
  */
  /** De quoi ouvrir la toile le temps du geste (voir `ToileDuPlan`). */
  /*
    LE MEUBLE QU'ON NE PEUT PAS POSER LÀ.

    Relevé du patron : « impossible à placer sur un mur (meuble rouge au
    placement si impossible) ». Le refus se voit AVANT le lâcher : c'est ce
    qui distingue une aide d'une sanction — on sait qu'il ne faut pas lâcher
    ici, on n'a pas à le découvrir après coup.

    Il vit avec le meuble en vol (`signalerRefus`) : un état de l'éditeur le
    rendait tout entier à chaque bascule du rouge, en plein glisser.
  */
  /** Les deux coins du rectangle qu'on est en train de tirer, en metres. */
  const [tirage, setTirage] = useState<{ a: Pt; b: Pt } | null>(null);
  /** L'appui qui a ouvert le rectangle : son premier coin se relit dessus. */
  const poseDuTirage = useRef<PlaceDuDoigt | null>(null);

  /*
    ET IL NE LE DIT QU'UNE FOIS LE DOIGT LEVÉ.

    Relevé du chantier : « au mouvement, le modèle 3D bug moins que le 2D ».
    La cause n'était pas le dessin — mesuré, le plan en mouvement dessine
    quatre fois moins de nœuds que la vue 3D. Elle était ICI : l'annonce
    partait à chaque image du geste, donc l'écran qui porte le plan se
    rendait tout entier soixante fois par seconde, bandeaux, rangée d'outils
    et sept feuilles comprises. Le plan, lui, n'y était pour rien.

    Or le parent n'a besoin de cette position qu'AU MOMENT DE BASCULER en
    volume, c'est-à-dire une fois le geste fini. Elle ne change d'ailleurs
    qu'à ce moment-là : le geste vit dans `vueVive`, et l'état n'est posé
    qu'au lâcher. L'effet part donc avec la vue finale, et elle seule.
  */
  useEffect(() => {
    onView?.(view);
  }, [view, onView]);
  const viewRef = useRef(view);
  viewRef.current = view;

  /*
    LE GESTE VIT SUR LE FIL NATIF, PAS DANS L'ÉTAT.

    Relevé du patron : « plus les plans sont chargés en cotes et en meubles,
    plus au déplacement il est lent ». La mesure lui donne raison et dit où :
    le calcul n'est plus en cause — trier et projeter un logement meublé
    coûte trois dixièmes de milliseconde. Ce qui coûte, c'est le NOMBRE DE
    NŒUDS : trois cent quarante vues repeintes soixante fois par seconde,
    parce que chaque image du geste recalculait le cadrage et rendait tout
    le dessin.

    Or déplacer, tourner et agrandir un dessin DÉJÀ PEINT, c'est exactement
    ce qu'une transformation native sait faire — la leçon du ruban, du badge
    et de l'onde du bouton, appliquée au plan entier. Le dessin est calculé
    une fois, à la prise ; le geste ne touche plus que ces quatre valeurs,
    qui descendent au pilote natif sans réveiller React ; le vrai cadrage
    n'est posé qu'au lâcher, en UN rendu.

    Elles portent le DELTA depuis la prise, jamais la position absolue : le
    dessin sous elles est déjà à la position de départ.
  */
  /*
    LA COUCHE EST NEUVE À CHAQUE LÂCHER — et elle arrive AVEC le dessin.

    Relevés du patron : « au relâcher, on voit son ancienne position
    rapidement avant celle qu'on lâche », puis, vidéo à l'appui, « le plan
    au pincer-relâcher ne se pose pas toujours d'une traite : des
    millisecondes où il se décale pour revenir à sa position ». Mesuré image
    par image : six images (100 ms) du plan à sa position d'AVANT le geste,
    couche déjà à plat, avant que le nouveau dessin n'apparaisse.

    La cause principale était ailleurs — la couche calculée depuis le repère
    repris au changement du nombre de doigts (voir le pincement). Mais la
    remise à plat par `setValue`, même dans un effet de mise en page, passe
    par un autre chemin que le rendu (`setNativeProps`, revue experte sous
    Fabric) : elle ne tombe dans la même image que le nouveau dessin que
    parce que l'ordonnanceur les groupe aujourd'hui. On ne s'y fie plus.

    Au lâcher, l'éditeur prend une couche NEUVE, à plat dès sa naissance, et
    la pose dans le MÊME rendu que le nouveau cadrage : l'ancien dessin reste
    à l'écran, à sa place sous l'ancienne couche, jusqu'à ce que le nouveau
    le remplace — d'un coup, par construction.
  */
  /*
    ET CHAQUE COUCHE NEUVE PORTE SA MARQUE — un millième de point, en
    alternance. Diagnostic du patron sur la version 735, vidéo image par
    image : au lâcher d'un glissé rapide, le plan partait plus loin, de toute
    la longueur du geste, et n'en revenait qu'au premier mouvement du geste
    suivant. Le dessin était juste ; c'est la COUCHE qui gardait la pose du
    geste. Ses valeurs partent à l'écran sans passer par React : pour lui,
    elle était à plat avant le lâcher et l'est encore après — rien à
    envoyer, et l'écran gardait le déplacement en double.

    La marque fait différer la transformation que React rend d'un lâcher à
    l'autre : React l'envoie donc tout entière, à plat, DANS la mise à jour
    qui monte le nouveau dessin. Un millième de point ne se voit pas.
  */
  const nouvelleCouche = (marque = 0) => ({
    tx: new Animated.Value(0),
    ty: new Animated.Value(0),
    ech: new Animated.Value(1),
    rot: new Animated.Value(0),
    marque,
  });
  const [glisse, setGlisse] = useState(nouvelleCouche);
  /*
    LES MOTS S'ARRÊTENT DE GRANDIR PENDANT LE GESTE — voir `EtiquetteDuPlan`.
    Une valeur par taille de mot (les cotes, les noms, les noms resserrés à
    l'ouverture), posée au pilote seulement quand elle change. Au lâcher elles valent déjà ce qu'il faut ;
    un recadrage, qui ne passe pas par les doigts, en prend deux neuves.
  */
  const gen = useRef(0);
  const nouveauxMots = (zoom: number) => {
    return { valeurs: BORNES_DES_MOTS.map((max) => ({ max, v: contreEncre(zoom, max), t: valeurDuPilote(contreEncre(zoom, max)) })), gen: gen.current++ };
  };
  const [contres, setContres] = useState(() => nouveauxMots(view.zoom));
  const contresRef = useRef(contres);
  const reduireLesMots = (zoom: number) => {
    for (const m of contresRef.current.valeurs) {
      const v = contreEncre(zoom, m.max);
      if (Math.abs(v - m.v) > 0.002) m.t.setValue((m.v = v));
    }
  };
  /** La couche que le geste pousse : celle du dernier rendu, relue à chaque image. */
  const glisseRef = useRef(glisse);
  /*
    LA MARQUE SE CHOISIT CONTRE LA COUCHE MONTÉE, PAS CONTRE LA DERNIÈRE NÉE.

    Relevé au banc de l'écran fidèle (`ecranfidele.test.tsx`), qui rejoue
    ce que l'écran natif affiche : deux lâchers dans la MÊME tâche — un
    téléphone occupé à monter le dessin reçoit d'un seul paquet le lâcher
    d'un coup de doigt et tout le coup suivant. La marque alternait d'une
    couche NÉE à l'autre : la seconde couche du paquet reprenait la marque
    de celle que React avait montée en dernier, il rendait « à plat » après
    « à plat », n'envoyait rien — et le diagnostic 735 revenait tel quel :
    le plan restait décalé de tout le premier geste (deux cent vingt-cinq
    points au banc) jusqu'au premier mouvement du geste suivant.

    La marque neuve diffère donc de celle du dernier COMMIT, relevée après
    lui : React l'envoie toujours, quel que soit le nombre de lâchers
    qu'un même rendu rattrape.
  */
  const marqueMontee = useRef(glisse.marque);
  useLayoutEffect(() => {
    marqueMontee.current = glisse.marque;
  }, [glisse]);
  /** Le dernier cadrage calculé par le geste, posé pour de bon au lâcher. */
  const vueVive = useRef(view);
  /**
   * LE LÂCHER : le cadrage du geste, et sa couche neuve, dans le même rendu.
   * La toile se referme dans ce même rendu (son état est groupé avec eux).
   *
   * C'EST LA SEULE PORTE PAR OÙ LA VUE CHANGE : l'encre et les noms y passent
   * ensemble. `de` : d'où l'on part, quand le plan doit y glisser lui-même
   * (voir `revenirDepuis`) ; après un geste, on y est déjà.
   */
  const poserLeGeste = (de = vueVive.current) => {
    const vueAvant = viewRef.current;
    const couche = nouvelleCouche(marqueMontee.current ? 0 : 0.001);
    glisseRef.current = couche;
    setGlisse(couche);
    /*
      LA VUE QUI VA AVEC LA COUCHE NEUVE, DÈS LE LÂCHER — pas au rendu.

      Relevé au banc du pincer-relâcher (`pincerrelacher.test.tsx`) : deux
      gestes enchaînés, le second commencé AVANT que le rendu du premier
      lâcher n'ait eu lieu — un téléphone occupé à monter le nouveau dessin
      reçoit ses évènements tactiles par paquets. La prise du second geste
      repartait de `viewRef.current`, encore à la vue d'AVANT le premier :
      tout le premier geste était perdu, et le plan sautait au second lâcher
      de toute sa longueur (cinquante points au banc) — l'apparition « à sa
      position d'avant le geste » de la vidéo du patron, par un autre chemin.

      La couche neuve sera montée AVEC `vueVive` : c'est donc elle, dès
      maintenant, la vue dessinée sous la couche que le geste pousse. Le
      rendu qui suit réécrit la même valeur.
    */
    viewRef.current = vueVive.current;
    /*
      LA CARTE « QU'Y A-T-IL SOUS LE DOIGT ? » SE FERME DANS LE MÊME RENDU.

      Elle se fermait par un effet sur la vue : un `setState` APRÈS le
      commit du lâcher, donc un second rendu de tout l'éditeur dans la
      foulée — compté au banc, deux commits au lieu d'un, pendant que le
      pilote natif monte le nouveau dessin. Fermée ici, elle part avec lui.
    */
    if (vueVive.current !== vueAvant) setChoixSousLeDoigt(null);
    const { zoom } = de;
    if (contresRef.current.valeurs.some((m) => Math.abs(contreEncre(zoom, m.max) - m.v) > 0.005)) {
      contresRef.current = nouveauxMots(zoom);
      setContres(contresRef.current);
    }
    setView(vueVive.current);
    // La couche neuve n'est pas montée : elle naît avec cette pose, dans le même rendu.
    if (de !== vueVive.current) poserLaCouche(transformeDuGeste(vueVive.current, de, pivotRef.current));
  };
  /*
    UNE POSE PART À L'ÉCRAN EN UNE FOIS — quatre valeurs, UN envoi.

    Relevé au banc de l'écran fidèle (`ecranfidele.test.tsx`) : chaque
    `setValue` d'une valeur pilotée en JS part à l'écran par SON
    `setNativeProps`, et chacun est une révision à lui de l'arbre natif
    (`UIManager::setNativeProps_DEPRECATED` : un commit par appel). Quatre
    `setValue` à la file, c'étaient quatre révisions : l'échelle neuve sous
    l'ancienne translation, puis X neuf avec Y ancien. Le fil principal
    monte la dernière révision quand il est prêt, pas quand le geste a fini
    d'écrire : une image pouvait montrer une pose qui n'a jamais existé —
    au banc, jusqu'à soixante-dix points d'écart sur un glissé rapide en
    diagonale, un demi-point sur un pincement lent. Un tremblement d'une
    image, au hasard des vsyncs.

    Les trois premières valeurs se posent donc SANS RIEN ENVOYER : un
    `setOffset` ne pousse rien (`AnimatedValue.js` : seul `setValue` fait
    partir la valeur), et chaque couche naît à sa valeur de repos, sans
    décalage — le décalage EST la pose. La dernière part par `setValue` :
    un seul `setNativeProps`, qui relit les quatre — la pose entière, en
    une révision.
  */
  const poserLaCouche = (pose: { tx: number; ty: number; ech: number; rot: number }) => {
    const c = glisseRef.current;
    c.ech.setOffset(pose.ech - 1);
    c.rot.setOffset(pose.rot);
    c.tx.setOffset(pose.tx);
    c.ty.setValue(pose.ty);
  };
  /*
    LE PLAN REVIENT EN GLISSANT, comme la maquette se recentre (350 ms).

    Le dessin est déjà le bon, posé une fois à l'appui ; seule sa couche part
    de l'ancien cadrage et rejoint le nouveau. Dans l'autre sens, un plan très
    agrandi serait revenu coupé : ce qui sortait de la toile n'est pas peint.
    Même prix que sous les doigts : une pose par image, aucun rendu.
  */
  const retour = useRef<number | null>(null);
  const arreterLeRetour = () => {
    if (retour.current !== null) cancelAnimationFrame(retour.current);
    retour.current = null;
  };
  // Au démontage seulement : il n'arrête qu'une référence.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => arreterLeRetour, []);
  const revenirDepuis = (de: VuePlan) => {
    arreterLeRetour();
    const vers = vueVive.current;
    poserLeGeste(de);
    vueVive.current = de;
    // Par le plus court : un plan à l'envers ne fait pas trois quarts de tour.
    const tour = Math.atan2(Math.sin(de.rot - vers.rot), Math.cos(de.rot - vers.rot));
    let debut: number | null = null;
    const image = () => {
      // Compté de la première image, pas de l'appui : le rendu n'en mange rien.
      debut ??= Date.now();
      const t = Math.min(1, (Date.now() - debut) / DUREE_DU_RETOUR);
      const reste = Math.pow(1 - t, 3);
      const vue = t >= 1 ? vers : {
        zoom: vers.zoom + (de.zoom - vers.zoom) * reste,
        ox: vers.ox + (de.ox - vers.ox) * reste,
        oy: vers.oy + (de.oy - vers.oy) * reste,
        rot: vers.rot + tour * reste,
      };
      vueVive.current = vue;
      reduireLesMots(vue.zoom);
      poserLaCouche(transformeDuGeste(vers, vue, pivotRef.current));
      retour.current = t >= 1 ? null : requestAnimationFrame(image);
    };
    retour.current = requestAnimationFrame(image);
  };
  const navBase = useRef({
    v: { zoom: 1, ox: 0, oy: 0, rot: 0 },
    mode: 'pan' as 'pan' | 'pinch',
    dx0: 0,
    dy0: 0,
    d0: 1,
    mx0: 0,
    my0: 0,
    a0: 0,
    /** La rotation a franchi son seuil, et de combien elle a tourné (voir `torsionDuPincement`). */
    libre: false,
    tourne: 0,
  });
  /*
    LE RECALAGE, VU DU GESTE.

    Le responder de navigation n'est créé qu'UNE fois — le recréer en plein
    geste perdrait le suivi. Il ne peut donc pas lire une prop qui change :
    on lui laisse des références vives, relues à chaque image.
  */
  const recalageVif = useRef(recalage);
  recalageVif.current = recalage;
  /** La course déjà envoyée : le recalage avance par petits pas. */
  const dernierPas = useRef({ x: 0, y: 0 });
  const touchAngle = (t: { pageX: number; pageY: number }[]) =>
    Math.atan2(t[1].pageY - t[0].pageY, t[1].pageX - t[0].pageX);
  /*
    LES DOIGTS, TOUJOURS DANS LE MÊME ORDRE. Sous Fabric, la liste `touches`
    d'un évènement sort d'un ensemble non ordonné : rien ne garantit que le
    premier doigt d'une image soit le premier de la suivante. Deux doigts
    qui s'échangent ne changent ni leur écart ni leur milieu — mais leur
    ANGLE tourne d'un demi-tour, et le plan avec lui. Rangés par
    identifiant, ils ne s'échangent jamais.
  */
  const doigtsDe = (e: GestureResponderEvent) =>
    [...e.nativeEvent.touches].sort((a, b) => Number(a.identifier) - Number(b.identifier));
  /*
    LE REPÈRE SE REPREND SUR CE QU'ON VOIT, PAS SUR CE QUI EST RANGÉ.

    Il repartait de `viewRef.current` — la vue POSÉE DANS L'ÉTAT, qui ne se
    met à jour qu'au lâcher. Or ce repère se reprend aussi EN COURS DE
    GESTE, chaque fois que le nombre de doigts change : deux doigts ne se
    lèvent jamais à la même image, et il y a toujours un instant où il n'en
    reste qu'un. À cet instant, tout le zoom accumulé sous les doigts était
    remplacé par la vue d'avant le geste.

    `vueVive` est la vérité pendant le geste ; l'état ne la rattrape qu'à la
    fin, et c'est justement pour ça qu'on ne peut pas s'appuyer dessus
    entre-temps. À la prise, les deux sont égales — la ligne du `Grant` les
    aligne juste avant d'appeler ici.
  */
  const snapshot = (e: GestureResponderEvent, g: { dx: number; dy: number }) => {
    const t = doigtsDe(e);
    // Un troisième doigt posé ou levé ne remet pas en prise un plan qui tourne ;
    // un pincement qui (re)commence, si.
    const libre = navBase.current.mode === 'pinch' && t.length >= 2 && navBase.current.libre;
    navBase.current = {
      v: vueVive.current,
      mode: t.length >= 2 ? 'pinch' : 'pan',
      dx0: g.dx,
      dy0: g.dy,
      d0:
        t.length >= 2
          ? Math.max(8, Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY))
          : 1,
      mx0: t.length >= 2 ? (t[0].pageX + t[1].pageX) / 2 : 0,
      my0: t.length >= 2 ? (t[0].pageY + t[1].pageY) / 2 : 0,
      a0: t.length >= 2 ? touchAngle(t) : 0,
      libre,
      tourne: 0,
    };
    /*
      Le recalage aussi repart d'ici : sa course se compte en petits pas
      depuis le dernier évènement traité, et un pincement — qui ne les
      compte pas — ne doit pas se retrouver d'un coup dans le premier pas
      du glissement qui le suit.
    */
    dernierPas.current = { x: g.dx, y: g.dy };
  };
  // Pendant un déplacement du plan, les cotes sont masquées : leur recalcul
  // et leur rotation à chaque image faisaient saccader le geste.
  /** Emprise à l'écran du meuble sélectionné : zone interdite au plan. */
  const objBox = useRef<{ x: number; y: number; hw: number; hh: number } | null>(
    null,
  );
  // Lâché, il rend sa zone : elle restait morte au doigt, là où il avait été choisi.
  if (!selectedObjectId || !showFurniture) objBox.current = null;
  /**
   * Le doigt est-il dans le contour de la pièce choisie ?
   *
   * On travaille en pixels d'écran : le contour est déjà projeté, et c'est
   * la seule mesure que le geste connaît.
   */
  const contourChoisi = useRef<{ x: number; y: number }[] | null>(null);
  /*
    LE DOIGT SE SITUE PAR LA PAGE ET LA PLACE DU CADRE, PAS PAR
    `locationX` — comme `dernierToucher`. `locationX` se lit par rapport à
    la vue TOUCHÉE : ici le SVG du dessin, dont la toile déborde du cadre
    de sa marge fixe (voir `margeFixeDeToile`). Le cadrage (`mapping`), lui,
    est en pixels du cadre : lu tel quel, le doigt tombait à côté — de la
    pièce choisie, du meuble tenu, et des points de la règle, des spots et
    des notes, posés à toute la marge du doigt.
    `origineDuCadre` est mesuré à la pose du doigt (`onTouchStart`).

    UNE SEULE FONCTION pour tous les calques qui situent un appui : un
    calque oublié retombait dans l'ancien décalage.
  */
  const pointDuCadre = (e: PlaceDuDoigt) => {
    const org = origineDuCadre.current;
    return { x: e.nativeEvent.pageX - org.x, y: e.nativeEvent.pageY - org.y };
  };
  /** Le mur le plus proche du doigt reçoit l'appareil qu'on pose. */
  const poserSousLeDoigt = (e: GestureResponderEvent) => {
    if (!mapping || !onPoseAuMur) return;
    const p = pointDuCadre(e);
    let mieux: { w: WallSeg; t: number; auNu: number } | null = null;
    for (const w of walls) {
      const a = mapping.toPx(w.a);
      const b = mapping.toPx(w.b);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      // Au nu du mur, pas à son axe : le poché d'un gros mur est à lui.
      const auNu = Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y) - (epaisseurDe(w) / 2) * mapping.scale;
      if (!mieux || auNu < mieux.auNu) mieux = { w, t, auNu };
    }
    // Loin de tout mur : rien ne se pose, et la main le sent.
    if (!mieux || mieux.auNu > PORTEE_DE_POSE) {
      haptic('alerte');
      return;
    }
    onPoseAuMur(mieux.w.id, mieux.t, mieux.auNu > 0 ? mapping.toMeters(p) : null);
  };
  const pieceSousLeDoigt = (e: GestureResponderEvent) => {
    const poly = contourChoisi.current;
    if (!poly || poly.length < 3) return false;
    const { x, y } = pointDuCadre(e);
    let dedans = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      if (
        poly[i].y > y !== poly[j].y > y &&
        x <
          ((poly[j].x - poly[i].x) * (y - poly[i].y)) /
            (poly[j].y - poly[i].y) +
            poly[i].x
      ) {
        dedans = !dedans;
      }
    }
    return dedans;
  };

  /*
    LE DÉPLACEMENT DE LA PIÈCE PASSE PAR UNE RÉFÉRENCE, comme `tracantRef`.

    Relevé des testeurs : « glisser une pièce dans le plan 2D ne la déplace
    pas ». Le `PanResponder` ci-dessous est créé UNE FOIS : il appelait le
    `onMoveRoom` du tout premier rendu — celui de l'écran du plan, quand
    aucune pièce n'était encore choisie, et qui ne déplaçait donc rien. On
    lit la fonction À JOUR au moment du geste.
  */
  const onMoveRoomRef = useRef(onMoveRoom);
  onMoveRoomRef.current = onMoveRoom;
  /** La pièce choisie, relue au geste — même raison que `onMoveRoomRef`. */
  const pieceChoisieRef = useRef(selectedRoomId ?? null);
  pieceChoisieRef.current = selectedRoomId ?? null;
  /** La course de la pièce depuis la prise du doigt, en mètres. */
  const pieceCourse = useRef({ x: 0, z: 0 });

  /*
    LA PIÈCE GLISSE EN VOL — le magasin ne l'apprend qu'au lâcher.

    Relevé des testeurs : « chaque image d'une pièce tirée redessine deux
    fois tout l'écran et tout l'éditeur » — cent soixante-dix millisecondes
    par image sur l'exemple, plus d'une demi-seconde sur trente pièces.
    Chaque pas écrivait le magasin (`onMoveRoom` sans aimant), et tout ce qui
    le lit se rendait.

    Pendant le geste, la pièce vit dans `store/planEnVol` : ses murs, ses
    menuiseries, ses meubles et son sol se dessinent à leur place en vol, par
    la même action exécutée à blanc (`moveRoom`, sans aimant), et le reste du
    plan ne se rend plus. Au lâcher, `onMoveRoom` reçoit la course ENTIÈRE,
    avec l'aimant et la soudure : une écriture, un seul « Annuler ».

    La course se lit depuis la prise, pas à pas : le cadrage ne change pas
    pendant le geste (le plan ne se rend plus), et une course totale ne
    cumule aucun arrondi.
  */
  const pieceEnCours = useRef(false);
  const poserLaPiece = () => {
    const d = pieceCourse.current;
    pieceCourse.current = { x: 0, z: 0 };
    pieceEnCours.current = false;
    // Au lâcher : l'aimant et la soudure des murs qui se recouvrent.
    atterrir(() => onMoveRoomRef.current?.(d.x, d.z, true));
  };
  // Un plan qui s'en va en plein geste pose la pièce, et ne laisse rien en vol.
  useEffect(
    () => () => {
      if (pieceEnCours.current) poserLaPiece();
      atterrir();
    },
    // Au démontage seulement : `poserLaPiece` ne lit que des références.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  /** Le glissement de la pièce : en mètres, dans le repère du monde. */
  const piece = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (e, g) =>
        !!onMoveRoomRef.current &&
        estUnGlissement(g.dx, g.dy) &&
        pieceSousLeDoigt(e),
      onPanResponderGrant: () => {
        pieceCourse.current = { x: 0, z: 0 };
        pieceEnCours.current = true;
      },
      onPanResponderMove: (_e, g) => {
        const m = mappingRef.current;
        const id = pieceChoisieRef.current;
        if (!m || !id) return;
        // Écran → monde : la conversion est déjà écrite, rotation et zoom
        // compris. La réécrire ici, c'est se tromper d'un signe un jour.
        const d = m.deltaToMeters(g.dx, g.dy);
        pieceCourse.current = { x: d.x, z: d.z };
        // Pendant le geste, sans aimant : il ramenait la pièce à chaque pas.
        volerLAction((st) => st.moveRoom(id, d.x, d.z, false), { id, dx: d.x, dz: d.z });
      },
      onPanResponderRelease: () => poserLaPiece(),
      onPanResponderTerminate: () => poserLaPiece(),
    }),
  ).current;
  /*
    LE MODE TRACE PASSE PAR UNE REFERENCE, comme tout ce que le geste lit.

    Le `PanResponder` du plan est cree UNE FOIS (`useRef`) : une valeur lue
    dans sa fermeture y reste figee a ce qu'elle valait au premier rendu.
    `tracantPiece` y serait donc eternellement `false`, et le plan
    continuerait de voler le geste — le defaut aurait ete invisible a la
    lecture et evident au doigt.
  */
  const tracantRef = useRef(tracantPiece);
  tracantRef.current = tracantPiece || !!traceMurs;
  // Un doigt trace ; deux doigts déplacent et zooment, même pendant le tracé.
  const traceRef = useRef(!!traceMurs);
  traceRef.current = !!traceMurs;

  const nav = useRef(
    PanResponder.create({
      // Ne prend la main QUE sur un mouvement : les taps (sélection de mur)
      // et les poignées de coin gardent la priorité.
      onStartShouldSetPanResponder: () => false,
      // Pendant le tracé des murs, le plan reprend la main à DEUX doigts :
      // on zoome pour viser un coin, sans quitter le tracé.
      onMoveShouldSetPanResponderCapture: (e) => traceRef.current && doigtsDe(e).length >= 2,
      // Un geste qui COMMENCE sur le meuble sélectionné appartient au
      // meuble, jamais au plan. Sans cette exception, le plan se déplaçait
      // sous le doigt et le meuble ne bougeait pas d'un pouce.
      onMoveShouldSetPanResponder: (e, g) => {
        /*
          DEUX DOIGTS, C'EST TOUJOURS LE PLAN. Le glissement se mesure au
          milieu des doigts : écartés d'autant, ce milieu ne bouge pas, le
          zoom ne partait pas et le lâcher ouvrait la fiche de la pièce
          (voir `pincementsymetrique.test.tsx`).
        */
        if (doigtsDe(e).length < 2 && !estUnGlissement(g.dx, g.dy)) return false;
        /*
          PENDANT QU'ON TIRE UNE PIECE, LE PLAN NE BOUGE PAS.

          Le trace exige un GLISSEMENT — poser, glisser, lacher — et le plan
          prend la main des six pixels de mouvement. Sans cette exception, on
          promenerait le plan en croyant tirer un rectangle, et le geste
          neuf ne marcherait tout simplement pas.

          Trouve avant l'essai, en relisant qui reclame le doigt : le calque
          de POSE (un appareil de plafond) se contente d'un tap, il ne
          rencontrait donc jamais ce conflit.
        */
        if (tracantRef.current) return false;
        // Un geste qui commence DANS la pièce choisie lui appartient : il
        // la déplace au lieu de promener le plan.
        if (pieceSousLeDoigt(e)) return false;
        const b = objBox.current;
        if (b) {
          // L'emprise est en pixels du cadre : le doigt aussi.
          const { x, y } = pointDuCadre(e);
          if (
            Math.abs(x - b.x) < b.hw + 14 &&
            Math.abs(y - b.y) < b.hh + 14
          ) {
            return false;
          }
        }
        return true;
      },
      onPanResponderGrant: (e, g) => {
        // Rien à peindre à la prise : la toile a sa taille fixe (voir
        // `margeFixeDeToile`).
        // Un plan qui revient se reprend là où on le voit. Un simple appui, lui, ne
        // l'arrête pas : le second d'un double appui sur « Recadrer » le figeait.
        if (retour.current !== null) arreterLeRetour();
        else vueVive.current = viewRef.current;
        // Le recalage repart de zero a chaque prise (dans `snapshot`) : le
        // decalage se compte en petits pas, et un geste qui commence
        // n'herite pas du precedent. La rotation non plus : elle repasse son seuil.
        navBase.current.libre = false;
        snapshot(e, g);
      },
      /*
        UN DOIGT QUI SE POSE OU SE LÈVE : LE REPÈRE SE REPREND TOUT DE SUITE.

        Il ne se reprenait qu'au mouvement SUIVANT, quand on s'apercevait
        que le nombre de doigts avait changé : la course de ce mouvement-là
        était perdue, et de trois doigts à deux, la paire suivie pouvait
        changer sans reprise du tout. Repris à l'évènement même, le premier
        mouvement compte en entier. Le contrôle au mouvement reste, en
        filet : un doigt dont on n'aurait pas reçu la levée.
      */
      onPanResponderStart: (e, g) => snapshot(e, g),
      onPanResponderEnd: (e, g) => {
        if (e.nativeEvent.touches.length > 0) snapshot(e, g);
      },
      /*
        AU LÂCHER, LA VÉRITÉ — et la couche revient à zéro dans le MÊME
        rendu. Les deux se posent ensemble : si la couche se remettait à
        plat avant que le dessin ne soit recalculé, le plan sauterait à sa
        position d'avant le temps d'une image.
      */
      onPanResponderRelease: () => poserLeGeste(),
      onPanResponderTerminate: () => poserLeGeste(),
      onPanResponderMove: (e, g) => {
        const t = doigtsDe(e);
        const mode = t.length >= 2 ? 'pinch' : 'pan';
        if (mode !== navBase.current.mode) snapshot(e, g);
        const base = navBase.current;
        if (mode === 'pinch' && t.length >= 2) {
          const d = Math.max(
            8,
            Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY),
          );
          const mx = (t[0].pageX + t[1].pageX) / 2;
          const my = (t[0].pageY + t[1].pageY) / 2;
          // Zoomer ne fait pas tourner : la rotation attend un angle franc.
          const twist = torsionDuPincement(base, touchAngle(t), d);
          /*
            LE PINCEMENT EST UNE ÉCHELLE, PAS UN RECALCUL.

            Le zoom du modèle est pris sur le CENTRE de la vue, et la
            transformation native l'est aussi : les deux coïncident, et le
            dessin déjà peint peut être agrandi tel quel. Ce que l'on pousse
            ici est le RAPPORT depuis la prise, pas le zoom absolu.
          */
          /* Deux dixièmes, pas quatre : sur un plan déjà cadré serré — un
             étage minuscule — s'arrêter à quatre dixièmes ne rendait rien.
             « Impossible de le rendre plus petit que ça », relevé du
             patron. */
          const zoom = Math.min(6, Math.max(0.2, base.v.zoom * (d / base.d0)));
          /*
            LE PINCEMENT SE FAIT AUTOUR DES DOIGTS, PAS DU CENTRE DE L'ÉCRAN.

            Relevé au banc du pincer-relâcher (`pincerrelacher.test.tsx`) :
            le point du plan pris entre les deux doigts doit RESTER entre
            les deux doigts — c'est tout ce que la main attend d'un
            pincement. Le cadrage, lui, agrandit et tourne autour du centre
            du plan décalé (`C + o`) ; on n'y ajoutait que la course du
            milieu des doigts. Le point sous les doigts fuyait donc de
            `(échelle − 1) × sa distance à ce centre` : trois à cinq points
            au banc pour un petit geste, cent cinquante pour un zoom ×2
            commencé au bord — le plan glissait sous la main, et l'œil le
            voyait « se décaler ».

            Le décalage se recompose pour que le milieu des doigts de la
            reprise (`M0`) aille au milieu des doigts d'aujourd'hui (`M`) :
            o = (M − C) + k·R(torsion)·(C + o0 − M0), en coordonnées DU
            CADRE — les doigts arrivent en coordonnées de page, d'où
            `origineDuCadre` (mesuré à la pose du doigt). `k` est le rapport
            de zoom EFFECTIF, butées comprises : en butée, le plan cesse de
            grandir mais le point sous les doigts reste sous les doigts.
          */
          const k = zoom / base.v.zoom;
          const org = origineDuCadre.current;
          const cx = layoutRef.current.w / 2;
          const cy = layoutRef.current.h / 2 + pivotRef.current;
          const ux = cx + base.v.ox - (base.mx0 - org.x);
          const uy = cy + base.v.oy - (base.my0 - org.y);
          const ct = Math.cos(twist);
          const st = Math.sin(twist);
          vueVive.current = {
            zoom,
            ox: mx - org.x - cx + k * (ux * ct - uy * st),
            oy: my - org.y - cy + k * (ux * st + uy * ct),
            rot: base.v.rot + twist,
          };
          /*
            LA COUCHE SE CALCULE DEPUIS LE DESSIN, PAS DEPUIS LA REPRISE.

            Le repère du geste se reprend à chaque changement du nombre de
            doigts (`snapshot`) ; le DESSIN, lui, est resté à la vue de la
            prise. Calculée depuis la reprise, la couche perdait tout ce
            qu'on avait déjà pincé : le plan sautait au moment où un second
            doigt se posait ou se levait, et revenait au lâcher — la vidéo
            du patron, images 311 à 318.
          */
          reduireLesMots(zoom);
          poserLaCouche(transformeDuGeste(viewRef.current, vueVive.current, pivotRef.current));
        } else if (recalageVif.current) {
          /*
            EN RECALAGE, LE DOIGT DÉPLACE L'ÉTAGE, PAS LA VUE.

            On envoie le déplacement DEPUIS LA DERNIÈRE IMAGE, jamais
            depuis le début du geste : l'appelant applique un décalage
            cumulatif au plan, et lui renvoyer chaque fois la course totale
            ferait filer l'étage à une vitesse carrée.
          */
          const m = mappingRef.current;
          if (m) {
            const pas = m.deltaToMeters(
              g.dx - dernierPas.current.x,
              g.dy - dernierPas.current.y,
            );
            recalageVif.current(pas.x, pas.z);
          }
          dernierPas.current = { x: g.dx, y: g.dy };
        } else {
          // Le glissement : deux nombres au pilote natif, et rien d'autre.
          vueVive.current = {
            ...base.v,
            ox: base.v.ox + (g.dx - base.dx0),
            oy: base.v.oy + (g.dy - base.dy0),
          };
          // Depuis le dessin, comme le pincement : voir plus haut.
          poserLaCouche(transformeDuGeste(viewRef.current, vueVive.current, pivotRef.current));
        }
      },
    }),
  ).current;

  /*
    CADRAGE FIGÉ sur le scan chargé — et sur l'ÉTAGE regardé.

    Figé sur les éditions, sinon le plan « respire » pendant qu'on déplace un
    coin. Mais il se refait quand on change de niveau : depuis que chaque
    étage se dessine seul, garder le cadrage de l'autre revient à regarder à
    côté.

    IL COMPTE LE NIVEAU DU DESSOUS. C'est ce qu'on a sous les yeux — le
    filigrane — et c'est le repère sur lequel on aligne l'étage. Un relevé
    d'étage raté fait un mètre trente : cadré sur lui seul, il remplissait
    l'écran et le repère fuyait hors du cadre, c'est-à-dire que l'on perdait
    la seule chose qui aide. L'échelle est plafonnée par ailleurs
    (`ECHELLE_MAX_PLAN`) : deux murs ne se grossissent pas jusqu'au bord.

    ET IL SE REFAIT QUAND UNE PIÈCE ARRIVE (ou s'en va) — revue « Théo » :
    la chambre ajoutée à côté du séjour sortait de l'écran (507 points de
    plan pour 390 d'écran), et rien ne ramenait le plan entier sous les
    yeux. Le nombre de pièces ne bouge pas pendant qu'on tire un coin : le
    plan ne respire toujours pas sous le doigt.
  */
  const nbPieces = rooms.length;
  const auRepos =
    Math.abs(view.zoom - 1) < 1e-3 && Math.abs(view.ox) < 0.5 && Math.abs(view.oy) < 0.5 && Math.abs(view.rot) < 1e-3;
  const plafondDEchelle = pleinCadre && auRepos ? Infinity : ECHELLE_MAX_PLAN;
  /*
    RECADRER — UN APPUI, ET LE PLAN REVIENT DROIT ET ENTIER.

    Deux doigts qui vrillent franchement tournent aussi le plan (voir
    `torsionDuPincement`) : cotes et cartouches s'écrivent alors de travers.
    Rien ne ramenait le plan droit et entier à l'écran, il fallait le redresser à
    deux doigts sans repère. L'écran porte donc une pastille « Recadrer » tant
    que le cadrage n'est pas celui d'ouverture.

    LE RECADRAGE PREND LE CHEMIN DU LÂCHER (`poserLeGeste`) : la vue visée
    devient `vueVive`, et le lâcher pose couche neuve et cadrage dans le
    même rendu, exactement comme au bout d'un pincement. Le pincer-relâcher
    lui-même n'en est pas touché. Le plan y glisse ensuite (`revenirDepuis`),
    sauf s'il y est déjà ou si l'iPhone réduit les animations.
  */
  const vueDroite = useMemo(() => vueDroiteDuPlan(walls), [walls]);
  const recadre = estRecadre(view, vueDroite);
  const recadrerMaintenant = useRef(() => {});
  recadrerMaintenant.current = () => {
    const de = vueVive.current;
    vueVive.current = vueDroite;
    if (estRecadre(de, vueDroite) || reduireLesAnimations()) {
      arreterLeRetour();
      poserLeGeste();
    } else revenirDepuis(de);
  };
  const recadrer = useCallback(() => recadrerMaintenant.current(), []);
  useEffect(() => {
    if (!onRecadreur) return;
    onRecadreur(recadre ? null : recadrer);
    return () => onRecadreur(null);
  }, [onRecadreur, recadre, recadrer]);
  /*
    LE PLAN SE RANGE SOUS LA CONSIGNE — « Touchez un mur » se posait sur le
    mur du haut d'un plan en hauteur : le toucher ne posait rien. Seulement si
    elle le couvre, et au cadrage d'ouverture : un plan qu'on a déplacé
    soi-même reste où il est. Tranché à l'arrivée de la consigne, pas pendant
    le geste.
  */
  const marges = useMemo(
    () =>
      auRepos
        ? margesSousLaConsigne(margesDeLEcran, consigne, layout, bounds([...walls, ...(filigrane ?? [])]), plafondDEchelle)
        : margesDeLEcran,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [consigne, margesDeLEcran?.haut, margesDeLEcran?.bas, layout.w, layout.h],
  );
  const pivot = pivotDuPlan(layout.h, marges);
  pivotRef.current = pivot;
  /** Les coins déjà là à l'ouverture, sans un mur posé : un tracé repris. */
  const coinsRepris = useRef(walls.length === 0 ? (traceMurs?.coins ?? []) : []).current;
  const cadrageNeuf = useMemo(() => {
    if (layout.w === 0 || layout.h === 0) return null;
    const { haut, utile } = bandeDuPlan(layout.h, marges);
    const cadrer = (murs: WallSeg[]) => makeMapping(bounds(murs), layout.w, utile, margeDuPlan(bounds(murs)), plafondDEchelle);
    let m = cadrer([...walls, ...(filigrane ?? [])]);
    // Un tracé repris d'un brouillon, dessiné en vue large : ses coins, sortis
    // de l'écran, ne se retrouvaient pas. On recule jusqu'à les voir tous.
    const horsDeVue = coinsRepris.some((p) => {
      const q = m.toPx(p);
      return q.x < 0 || q.x > layout.w || q.y < 0 || q.y > utile;
    });
    if (horsDeVue) m = cadrer(coinsRepris.map((p) => ({ a: p, b: p }) as WallSeg));
    return {
      ...m,
      toPx: (p: { x: number; z: number }) => {
        const q = m.toPx(p);
        return { x: q.x, y: q.y + haut };
      },
      toMeters: (px: { x: number; y: number }) => m.toMeters({ x: px.x, y: px.y - haut }),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSaveId, niveauCourant, layout.w, layout.h, nbPieces, plafondDEchelle, marges?.haut, marges?.bas]);
  /*
    LA FEUILLE NE BOUGE PAS PENDANT QU'ON DESSINE DESSUS. Chaque pièce fermée
    recadrait le plan — de 176 points au banc — entre deux traits : le coin
    qu'on allait reprendre n'était plus sous le doigt, et la pièce suivante
    n'avait plus de place à côté. Le cadrage se reprend à la fin du tracé.
  */
  const feuille = useRef<{ m: NonNullable<typeof cadrageNeuf>; cle: string } | null>(null);
  const cleDeLaFeuille = `${niveauCourant}|${layout.w}|${layout.h}`;
  const enTrace = !!traceMurs;
  const baseMapping = enTrace && feuille.current?.cle === cleDeLaFeuille ? feuille.current.m : cadrageNeuf;
  feuille.current = baseMapping ? { m: baseMapping, cle: cleDeLaFeuille } : null;
  const dessinait = useRef<typeof baseMapping>(null);
  useEffect(() => {
    if (enTrace) {
      dessinait.current = baseMapping;
      return;
    }
    // Le plan a grandi pendant le tracé : on le montre en entier. Une cloison
    // de plus dans un plan zoomé, elle, ne fait pas bouger la vue.
    const avant = dessinait.current;
    dessinait.current = null;
    if (avant && baseMapping && Math.abs(avant.scale - baseMapping.scale) + Math.abs(avant.toPx({ x: 0, z: 0 }).x - baseMapping.toPx({ x: 0, z: 0 }).x) + Math.abs(avant.toPx({ x: 0, z: 0 }).y - baseMapping.toPx({ x: 0, z: 0 }).y) > 0.5)
      recadrer();
    // Au changement de mode seulement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enTrace]);

  // Cadrage composite : ajustement au canevas + navigation utilisateur.
  const centre = useMemo(() => ({ x: layout.w / 2, y: layout.h / 2 + pivot }), [layout.w, layout.h, pivot]);
  const mapping = useMemo(() => (baseMapping ? cadrerLePlan(baseMapping, view, centre) : null), [baseMapping, view, centre]);
  /*
    LES FEUILLES — ce qu'on voit sous les doigts est ce qu'on voit une fois
    lâché (voir `ui/feuilleDuPlan`). Le dessin se calcule sur une feuille, à
    l'échelle d'ouverture, et c'est elle que le lâcher pose à l'écran : tant
    que l'encre suit le zoom, glisser ou pincer ne recalcule plus rien.

    `mapping` reste le cadrage de l'ÉCRAN : le doigt, les poignées, la 3D. Une
    couche dessinée prend le cadrage de SA feuille et se pose avec `SurLaFeuille`.

    L'image partagée garde son dessin d'avant, à l'encre de l'écran.
  */
  const encreTraits = pleinCadre ? 1 : encreDuPlan(view.zoom, ENCRE_MAX_DES_TRAITS);
  const encreTextes = pleinCadre ? 1 : encreDuPlan(view.zoom, ENCRE_MAX_DES_NOMS);
  const encreCotes = pleinCadre ? 1 : encreDuPlan(view.zoom, ENCRE_MAX_DES_COTES);
  const encreDuChoisi = pleinCadre ? 1 : encreDuPlan(view.zoom, ENCRE_MAX_DU_CHOISI);
  const corpsDesCotes = pleinCadre ? CORPS_SUR_L_IMAGE : CORPS_DES_COTES;
  const surFeuille = (encre: number) => view.zoom / encre;
  const cadrerLaFeuille = (zoom: number, rot: number) => (baseMapping ? { ...cadrerLePlan(baseMapping, { zoom, rot, ox: 0, oy: 0 }, centre), tour: rot - rotDOuverture.current } : null);
  // L'angle du dessin : celui de la vue à l'ouverture et au recadrage, puis il attend (voir `tourDeLaFeuille`).
  const rotDessinee = useRef(view.rot);
  const rotDOuverture = useRef(view.rot);
  if (recadre) rotDOuverture.current = vueDroite.rot;
  rotDessinee.current = recadre || pleinCadre ? view.rot : tourDeLaFeuille(view.rot, rotDessinee.current);
  const rotTraits = rotDessinee.current;
  const zoomTraits = surFeuille(encreTraits);
  /*
    LES MOTS ONT UNE SEULE FEUILLE, CELLE DE L'OUVERTURE — relevé du patron sur
    son iPhone (30/12/2026) : « les noms des pièces ne font que s'adapter au
    zoom et à la position ». Leur place se cherchait de nouveau à chaque palier
    de zoom, à chaque quart de tour. Elle se cherche UNE fois, sur le plan tel
    qu'il s'ouvre ; ensuite un mot est un point du plan et un écart en points.
    Agrandir ne lui retire jamais de place : ce qui tenait tient toujours.
  */
  const zoomMots = pleinCadre ? view.zoom : 1;
  const rotMots = pleinCadre ? view.rot : rotDOuverture.current;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const mTraits = useMemo(() => cadrerLaFeuille(zoomTraits, rotTraits), [baseMapping, zoomTraits, rotTraits, centre]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const mFeuille = useMemo(() => cadrerLaFeuille(zoomMots, rotMots), [baseMapping, zoomMots, rotMots, centre]);
  const poserFeuille = (encre: number, tour = 0) => poserLaFeuille(encre, view, centre, tour);
  const fTraits = poserFeuille(encreTraits, view.rot - rotTraits);
  const fMots = poserFeuille(view.zoom / zoomMots, view.rot - rotMots);
  const grille = useMemo(() => {
    if (!showGrille || !mTraits || walls.length === 0) return null;
    const b = bounds(walls);
    const x0 = Math.floor(b.minX * 2) / 2 - 1;
    const x1 = Math.ceil(b.maxX * 2) / 2 + 1;
    const z0 = Math.floor(b.minZ * 2) / 2 - 1;
    const z1 = Math.ceil(b.maxZ * 2) / 2 + 1;
    const traits: React.ReactElement[] = [];
    const trait = (cle: string, a: { x: number; z: number }, d: { x: number; z: number }, metre: boolean) => {
      const p = mTraits.toPx(a);
      const q = mTraits.toPx(d);
      traits.push(
        <Line
          key={cle}
          x1={p.x}
          y1={p.y}
          x2={q.x}
          y2={q.y}
          stroke={metre ? c.lineStrong : c.line}
          strokeWidth={metre ? 1 : 0.6}
        />,
      );
    };
    for (let x = x0; x <= x1 + 1e-6; x += 0.5) {
      trait(`gx${x.toFixed(1)}`, { x, z: z0 }, { x, z: z1 }, Math.abs(x - Math.round(x)) < 1e-6);
    }
    for (let z = z0; z <= z1 + 1e-6; z += 0.5) {
      trait(`gz${z.toFixed(1)}`, { x: x0, z }, { x: x1, z }, Math.abs(z - Math.round(z)) < 1e-6);
    }
    return <G pointerEvents="none">{traits}</G>;
  }, [showGrille, mTraits, walls, c.line, c.lineStrong]);
  // La toile ne change jamais de taille : voir `margeFixeDeToile`.
  const margesToile = useMemo(() => margeFixeDeToile(layout.w, layout.h), [layout.w, layout.h]);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  /** Le geste lit le cadrage courant sans se reconstruire à chaque image. */
  const mappingRef = useRef(mapping);
  mappingRef.current = mapping;


  /**
   * Niveau de détail des cotes, 0 ou 1, piloté par le zoom.
   *
   * Coter chaque retour de mur en même temps que la longueur totale
   * surchargerait le plan. On les échange donc : la cote globale de chaque
   * mur de loin, ses tronçons de près — UNE SEULE FAMILLE À LA FOIS, à
   * 100 % d'opacité. Voir `familleDesCotes`.
   */
  const detailPrecedent = useRef<0 | 1>(0);
  const detail = mapping ? familleDesCotes(mapping.scale, detailPrecedent.current) : detailPrecedent.current;
  detailPrecedent.current = detail;

  /**
   * Niveau de détail de l'appareillage, de 0 à 1.
   *
   * Un symbole de plan fait 22 px, quel que soit le zoom : de loin, trois
   * prises sur le même pan se chevauchent en une bouillie. En dessous de
   * 60 px/m, il ne reste donc qu'un POINT de la couleur de l'appareil — on
   * voit qu'il y a quelque chose, et combien —, et le symbole ne revient
   * qu'au-delà de 100 px/m, quand il a la place de se lire. Entre les deux,
   * l'un s'efface pendant que l'autre paraît. Par quarts : chaque cran
   * redessine l'appareillage, un zoom continu le refaisait à chaque lâcher.
   */
  const elecLod = lodDesSymboles(mapping?.scale ?? 0);

  /**
   * Retour de mur sélectionné : `{ mur, index du tronçon }`.
   *
   * Un mur percé d'une baie n'est pas un objet unique sur le chantier : il
   * est fait de retours — les bouts de maçonnerie entre l'angle et la
   * menuiserie — et c'est SUR EUX qu'on prend une cote ou qu'on décide de
   * poser une prise. Un appui bref choisit donc le retour touché, et lui
   * seul ; l'appui long garde l'ancien geste et prend le mur entier,
   * ouvertures comprises.
   */
  const [pier, setPier] = useState<{ wallId: string; i: number } | null>(null);
  useEffect(() => {
    // Le mur entier l'emporte : les deux sélections ne coexistent pas.
    if (selectedWallId || !editable) setPier(null);
  }, [selectedWallId, editable]);
  // L'écran efface le retour quand une autre sélection prend la main.
  const premierJeton = useRef(true);
  useEffect(() => {
    if (premierJeton.current) {
      premierJeton.current = false;
      return;
    }
    setPier(null);
  }, [retourEfface]);

  // Corps des murs : onglets calculés une fois pour tout le rendu. Ils ne se
  // dessinent plus (voir le poché) : ils donnent les faces, et le toucher.
  const quads = useMemo(() => wallQuads(walls), [walls]);

  /**
   * Les retours de chaque mur percé. Un mur plein n'en a pas : le toucher
   * doit continuer à prendre le mur, sans quoi on aurait rendu l'ouverture
   * du panneau plus difficile sans rien apporter.
   */
  const retours = useMemo(() => {
    const m = new Map<string, WallRun[]>();
    for (const w of walls) {
      const runs = wallRuns(w, openings);
      if (!runs.some((r) => r.kind !== 'mur')) continue;
      m.set(
        w.id,
        runs.filter((r) => r.kind === 'mur'),
      );
    }
    return m;
  }, [walls, openings]);

  /** Les murs tels que le plan les noircit, façades épaissies. */
  const quadsNoirs = useMemo(
    () => facadesEpaisses(walls, quads, partsDedans(walls, rooms, roomParts(walls, rooms)).map((p) => p.surface?.pts ?? [])),
    [walls, quads, rooms],
  );
  /**
   * Le quadrilatère d'un tronçon de mur : l'onglet du mur à ses bouts, coupé
   * d'équerre au bord des ouvertures — le bleu tombe pile sur le noir.
   */
  const runQuad = useCallback((w: WallSeg, run: WallRun): Pt[] => {
    const q = quadsNoirs.get(w.id);
    const u = { x: w.b.x - w.a.x, z: w.b.z - w.a.z };
    const l2 = u.x * u.x + u.z * u.z || 1;
    // Le point de la face à l'aplomb de la cote `t`, prise sur l'axe du mur.
    const lp = (a: Pt, b: Pt, t: number) => {
      if (t <= 1e-6) return a;
      if (t >= 1 - 1e-6) return b;
      const ta = ((a.x - w.a.x) * u.x + (a.z - w.a.z) * u.z) / l2;
      const tb = ((b.x - w.a.x) * u.x + (b.z - w.a.z) * u.z) / l2;
      const k = Math.abs(tb - ta) < 1e-6 ? t : (t - ta) / (tb - ta);
      return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
    };
    if (q) {
      return [
        lp(q.a1, q.b1, run.t0),
        lp(q.a1, q.b1, run.t1),
        lp(q.a2, q.b2, run.t1),
        lp(q.a2, q.b2, run.t0),
      ];
    }
    const dx = w.b.x - w.a.x;
    const dz = w.b.z - w.a.z;
    const l = Math.hypot(dx, dz) || 1;
    const nx = (-dz / l) * (WALL_T / 2);
    const nz = (dx / l) * (WALL_T / 2);
    const at = (t: number) => ({ x: w.a.x + dx * t, z: w.a.z + dz * t });
    const p0 = at(run.t0);
    const p1 = at(run.t1);
    return [
      { x: p0.x + nx, z: p0.z + nz },
      { x: p1.x + nx, z: p1.z + nz },
      { x: p1.x - nx, z: p1.z - nz },
      { x: p0.x - nx, z: p0.z - nz },
    ];
  }, [quadsNoirs]);

  const pierRun =
    pier != null ? (retours.get(pier.wallId) ?? [])[pier.i] ?? null : null;
  // Le retour choisi remonte à l'écran, pour qu'on puisse y poser.
  const signalePier = useRef(onPierChange);
  signalePier.current = onPierChange;
  /** Ce que le mètre y lit, dans la pièce d'où on le regarde : le même chiffre sur le plan et dans la carte. */
  const longueurDuPan = useMemo(() => {
    const w = pierRun && walls.find((x) => x.id === pier?.wallId);
    if (!w || !pierRun) return 0;
    const toutes = roomParts(walls, rooms);
    const sienne = toutes.filter((p) => p.roomId === partieDe?.piece && p.surface?.nu);
    const ici = (l: typeof toutes) => wallRunsAuNu(walls, w, openings, l).find((x) => x.kind === 'mur' && x.t0 < pierRun.t1 && x.t1 > pierRun.t0)?.length;
    return (sienne.length > 0 && ici(sienne)) || ici(toutes) || pierRun.length;
  }, [pierRun, pier, walls, rooms, openings, partieDe]);
  useEffect(() => {
    signalePier.current?.(
      pier && pierRun
        ? { wallId: pier.wallId, t0: pierRun.t0, t1: pierRun.t1, longueur: longueurDuPan }
        : null,
    );
  }, [pier, pierRun, longueurDuPan]);
  // Son mur parti, le retour s'oublie : gardé, « Annuler » rouvrait sa fiche.
  useEffect(() => {
    if (pier && !pierRun) setPier(null);
  }, [pier, pierRun]);
  // La trame du logement : c'est SUR ELLE que les angles s'aimantent, et
  // jamais sur les axes de l'écran — un scan commencé de biais donnerait
  // sinon des meubles de biais avec des murs droits.
  const frame = useMemo(() => planFrameAngle(walls), [walls]);
  const wallById = useMemo(
    () => new Map(walls.map((w) => [w.id, w])),
    [walls],
  );
  // Pièces du plan : chacune a son contour, son centre et sa teinte de sol.
  const parts = useMemo(() => roomParts(walls, rooms), [walls, rooms]);
  /** Le côté du dehors de chaque façade : sa surépaisseur se touche aussi. */
  const dehorsDesMurs = useMemo(() => cotesExterieurs(walls, parts), [walls, parts]);
  /*
    Les trous du relevé : deux bouts de mur qui se font face sans se
    toucher. On les cherche à chaque changement de murs — c'est une
    poignée de comparaisons, et le résultat décide de ce qu'on dessine.
  */
  const trous = useMemo(
    // Déjà montré en orange : pas deux traits au même endroit.
    () => trousDuRelevé(walls).filter((t) => !fermetures?.some((f) => f.trou?.wallA === t.wallA && f.trou.wallB === t.wallB)),
    [walls, fermetures],
  );
  /*
    Les recoins techniques : les faces closes que rien n'ouvre. Ce sont
    elles qu'on poche en noir, pour qu'aucun vide blanc ne se fasse passer
    pour une pièce.
  */
  const massifs = useMemo(
    // Les pièces déclarées passent aussi : une pièce qu'on vient de tracer
    // n'a pas encore de porte, et elle n'est pas pour autant du plein.
    () => massifsTechniques(walls, openings, rooms),
    [walls, openings, rooms],
  );
  /*
    De quel bout chaque porte pivote : le choix se fait sur TOUTES les
    portes à la fois, pour qu'aucune paire de battants ne se croise.
  */
  const pivots = useMemo(
    () =>
      pivotsDesBattants(
        openings.filter((o) => o.type === 'door').map((o) => ({
          id: o.id,
          a: o.a,
          b: o.b,
          // Le bord choisi à la main passe avant la mise en place
          // automatique : sinon la correction ne survit pas au rendu.
          pivot: o.pivot,
        })),
      ),
    [openings],
  );

  /**
   * Le contour à l'écran de la pièce choisie, retenu pour le geste.
   *
   * Le glissement doit savoir, au moment où le doigt se pose, s'il tombe
   * dans la pièce : il lit donc le polygone déjà projeté, sans refaire le
   * cadrage ni parcourir la scène.
   */
  contourChoisi.current = useMemo(() => {
    if (!editable || !selectedRoomId || !mapping) return null;
    const part = parts.find((p) => p.roomId === selectedRoomId);
    const pts = part?.surface?.pts;
    if (!pts || pts.length < 3) return null;
    return pts.map((p) => mapping.toPx(p));
  }, [editable, selectedRoomId, mapping, parts]);

  const roomById = useMemo(() => new Map(rooms.map((r) => [r.id, r])), [rooms]);

  /*
    LE POCHÉ — relevé du patron, plans d'architecte à l'appui : « pas de
    triangle de jonction, tout est clean ; un mur en continu avec celui qu'il
    rencontre ; les murs extérieurs plus épais ». La maçonnerie se dessine
    d'UN seul tenant (voir `pocheDesMurs`) : les murs se fondent à leurs
    jonctions, les façades prennent leur épaisseur vers le dehors, les baies
    sont de vrais vides. Les murs d'une pièce qu'on vient de poser n'y
    entrent pas : leur trait reste ouvert, en tirets, jusqu'au lâcher.
  */
  const mursPoses = useMemo(
    () => walls.filter((w) => !roomById.get(roomOf(w) ?? '')?.neuve),
    [walls, roomById],
  );
  /*
    LE POCHÉ NE SE DIFFÈRE PLUS — relevé des testeurs : « le poché est
    calculé sur `useDeferredValue` dans le même composant monolithique : la
    passe différée re-rend donc tout l'éditeur une seconde fois pour
    économiser `pocheDesMurs`, soit environ 5 % du temps ». Deux rendus
    complets par image pour gagner un vingtième de l'un d'eux.

    Et il n'a plus à se presser : pendant un geste, le magasin n'est plus
    écrit (voir `store/planEnVol`) — le poché ne se refait qu'au lâcher, une
    fois, avec le reste du plan.
  */
  const poche = useMemo(
    () => pocheDesMurs(mursPoses, openings, rooms),
    [mursPoses, openings, rooms],
  );
  const [volets, voletsACoter] = useMemo(() => {
    const poses = posesDesVolets(mursPoses, openings, rooms);
    return [new Map(poses.map((p) => [p.id, traitsDuVolet(p)])), voletsDesCotes(poses)] as const;
  }, [mursPoses, openings, rooms]);
  const baieDuPoche = useMemo(() => new Map(poche.baies.map((b) => [b.id, b])), [poche]);
  /*
    LA NATURE DES MURS, PAR-DESSUS LE POCHÉ — relevé du patron, plan
    d'architecte à l'appui : la cloison en plaque de plâtre en gris cerné, le
    doublage en boucles, le mur à démolir en jaune, celui à créer en rouge
    (voir `natureMurs`). Le poché noir reste le fond : chaque corps de mur
    marqué s'y peint, découpé au poché pour que les baies restent des vides,
    et le cœur d'un nœud prend la nature de ses murs quand ils la partagent.
  */
  /*
    LES REPÈRES DES MENUISERIES, À L'ÉCRAN — le calque « Repères des
    menuiseries » du menu « Autres » : les mêmes P1, F1, B1 que le carnet et
    le plan du PDF, posés côté pièce au milieu de chaque baie.
  */
  const reperesBaies = useMemo(() => {
    if (!showReperesBaies || walls.length === 0) return [];
    const noms = Object.fromEntries(rooms.map((r) => [r.id, r.name ?? '']));
    const b = bounds(walls);
    const centre = { x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 };
    return carnetDesMenuiseries(walls, openings, rooms, noms).flatMap((l) => {
      const o = openings.find((x) => x.id === l.id);
      if (!o) return [];
      const L = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z);
      if (L < 1e-3) return [];
      let n = { x: -(o.b.z - o.a.z) / L, z: (o.b.x - o.a.x) / L };
      const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
      // Vers le centre du logement : côté pièce.
      if ((centre.x - m.x) * n.x + (centre.z - m.z) * n.z < 0) n = { x: -n.x, z: -n.z };
      return [{ id: l.id, texte: l.repere, m, n }];
    });
  }, [showReperesBaies, walls, openings, rooms]);
  const corpsDeNature = useMemo(
    () => dessinDesNatures(mursPoses, wallQuadsOf(mursPoses), jonctionsDetaillees(mursPoses)),
    [mursPoses],
  );
  // Le sol garde sa teinte neutre. Les couleurs relevées au scan ne servent
  // qu'à la vue 3D : sur un plan vu de dessus, sous le poché des murs et le
  // semis des points, elles ne se lisaient pas.
  /*
    LE PLAN ÉLECTRIQUE, COMME CELUI DE L'ARCHITECTE — relevé du patron :
    « fais pareil pour le plan électrique, comme le plan d'architecte ».
    Dès que l'électricité est affichée, elle parle d'une seule encre rouge
    (voir `ui/encreElec`), et l'architecture se met en retrait : sols en
    pastel, mobilier en gris clair. On lit l'électricité d'un coup d'œil.
  */
  const planElec = showFixtures || showCeiling;
  // Stable : les calques du plafond et de l'appareillage sont mémoïsés.
  const encre = useMemo(() => (planElec ? encreElectrique(c) : undefined), [planElec, c]);
  /*
    LE SOL CHOISI DANS « DÉCORER » SE VOIT — correctif de l'audit : le décor
    était invisible sur le plan 2D. Et chaque pièce garde sa couleur sur le plan
    de l'électricien (02/01/2027) : des sols tous blancs ne disaient plus où
    finit une pièce. L'encre de ses circuits y reste lisible (`solDeLaPiece`).
  */
  const fillOf = useMemo(
    () => (roomId: string) => solDeLaPiece(roomById.get(roomId), c, encre),
    [c, encre, roomById],
  );
  const partOf = useMemo(
    () => new Map(parts.map((p) => [p.roomId, p])),
    [parts],
  );
  const dessinsDesLampes = useMemo<DessinDeLampe[]>(() => {
    if (lampes.length + appliques.length === 0) return AUCUN_DESSIN;
    const murs = new Map(walls.map((w) => [w.id, w]));
    return [
      ...lampes.map((cl) => dessinDuPlafond(cl, rooms, partOf.get(cl.roomId)?.walls ?? walls, meublesDuNiveau)),
      ...appliques.flatMap((f) => (murs.has(f.wallId) ? [dessinDeLApplique(f, murs.get(f.wallId)!, quads.get(f.wallId))] : [])),
    ];
  }, [lampes, appliques, walls, rooms, partOf, meublesDuNiveau, quads]);
  const facesPlan = useMemo(() => facesDesMurs(walls), [walls]);
  /*
    LA PEINTURE DES MURS, EN BANDE LE LONG DE LEUR NU — correctif de
    l'audit : peindre un mur depuis la 2D ne changeait rien à l'écran. Une
    bande de la teinte de la pièce court sous les murs, tenue DANS la pièce
    (le voisin a la sienne) ; un mur d'accent porte la sienne par-dessus. Le
    mur, dessiné ensuite, en couvre la moitié : il en reste quatre points.
  */
  const decorDesMurs = useCallback((part: RoomPart, poly: string, echelle: number) => {
    const piece = roomById.get(part.roomId) as
      | { peinture?: string; accents?: Record<string, string> }
      | undefined;
    const teinte = hexDePeinture(piece?.peinture);
    const accents = Object.entries(piece?.accents ?? {})
      .map(([wallId, cle]) => ({ w: part.walls.find((x) => x.id === wallId), hex: hexDePeinture(cle) }))
      .filter((x): x is { w: WallSeg; hex: string } => !!x.w && !!x.hex);
    if (!teinte && accents.length === 0) return null;
    const clip = `decor-${part.roomId}`;
    const epais = Math.max(...part.walls.map((w) => epaisseurDe(w))) * echelle + 8;
    return (
      <G pointerEvents="none">
        <Defs>
          <ClipPath id={clip}>
            <Polygon points={poly} />
          </ClipPath>
        </Defs>
        {teinte ? (
          <Polygon pointerEvents="none" points={poly} fill="none" stroke={teinte} strokeWidth={epais} clipPath={`url(#${clip})`} />
        ) : null}
        {accents.map(({ w, hex }) => {
          const a = mTraits!.toPx(w.a);
          const b = mTraits!.toPx(w.b);
          return (
            <Line
              key={w.id}
              pointerEvents="none"
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={hex}
              strokeWidth={epaisseurDe(w) * echelle + 8}
              clipPath={`url(#${clip})`}
            />
          );
        })}
      </G>
    );
  }, [roomById, mTraits]);
  /**
   * OÙ SE POSE LE CARTOUCHE DE CHAQUE PIÈCE — CALCULÉ AVANT LES COTES.
   *
   * L'ORDRE EST LE SUJET. Le cartouche esquivait les cotes ; les cotes
   * ignoraient le cartouche. Chacun cherchait donc sa place contre un
   * adversaire qui avait déjà choisi la sienne, et dans une pièce serrée le
   * dernier arrivé n'avait plus rien : il se posait DESSUS.
   *
   * Le dossier imprimé avait tranché il y a longtemps, et dans l'autre
   * sens : « le cartouche évite les sigles, la cote évite les deux ». C'est
   * la bonne règle. Un nom de pièce se lit n'importe où DANS sa pièce — il
   * n'a qu'une contrainte, y rester. Une cote, elle, est attachée à ce
   * qu'elle mesure : elle glisse le long de son mur, mais elle ne peut pas
   * aller ailleurs.
   *
   * On pose donc les cartouches EN PREMIER, contre les meubles et les
   * appareils de plafond ; les cotes se rangent ensuite autour d'eux.
   *
   * CE MÉMO NE CALCULE QUE LA GÉOMÉTRIE — les textes, leur taille, la place
   * retenue. Les couleurs et les gestes restent au rendu : c'est la seule
   * façon d'avoir UNE source pour la boîte qu'on réserve et celle qu'on
   * dessine. Deux calculs de la même boîte finissent par diverger, et
   * l'arbitre protège alors une place que le dessin n'occupe pas.
   */
  /*
    LES NOTES ET LES COTES À LA RÈGLE PRENNENT LEUR PLACE — demande « plan
    intelligent ». Le nom d'une pièce et les cotes des murs les ignoraient :
    une note posée au milieu d'une chambre disparaissait sous le cartouche,
    une cote à la règle sous « 3,53 m ». Leurs pastilles (mêmes mesures que
    leur dessin, `NotesLayer` et la règle plus bas) se réservent, à l'écran.
  */
  const pastillesPosees = useMemo(() => {
    const out: Boite[] = [];
    if (!mFeuille) return out;
    for (const n of notes ?? []) {
      if ((n.niveau ?? 0) !== niveauCourant) continue;
      const p = mFeuille.toPx(n.at);
      const court = n.text.length > 22 ? n.text.slice(0, 21) + '…' : n.text;
      const larg = Math.max(34, court.length * 11 * 0.56 + 22);
      out.push({ x: p.x, y: p.y - 11, w: larg + 6, h: 19 });
    }
    for (const m of mesures ?? []) {
      const p1 = mFeuille.toPx(m.a);
      const p2 = mFeuille.toPx(m.b);
      const w = texteDeMesure(m).length * 6.8 + 12;
      out.push({ x: (p1.x + p2.x) / 2 - w / 2, y: (p1.y + p2.y) / 2 - 10, w, h: 20 });
    }
    return out;
  }, [notes, mesures, niveauCourant, mFeuille]);

  const echelleImage = pleinCadre ? echelleDesNoms(view.zoom) : 1;
  /*
    UN NOM SORTI RESTE DANS LE CADRE D'OUVERTURE, pas dans ce que l'écran montre
    à cet instant : sinon chaque glissement lui cherchait une autre place.
  */
  const cadreDesNoms = useMemo(
    () => (layout.w === 0 ? null : { x0: 4, y0: 4, x1: layout.w - 4, y1: layout.h - 4 }),
    [layout.w, layout.h],
  );
  const donneesDesNoms = useMemo(
    () => ({}),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [parts, partOf, facesPlan, roomById, objects, openings, pivots, ceiling, showCeiling, showFixtures, fixtures, walls, quads, dehorsDesMurs, showSurfaces, showMeasures, editable, baseMapping, notes, mesures, niveauCourant, pleinCadre, dessinsDesLampes],
  );
  /*
    LES DEUX COTES TOTALES — images de référence du patron : la largeur et la
    profondeur du logement, dehors, au-delà des cotes de chaque façade. Prises
    de nu extérieur à nu extérieur, dans la trame du bâti : un plan tourné garde
    ses vraies longueurs. En lecture seulement : en édition, un mur tiré les ferait
    mentir le temps du geste. Une seule pièce n'en a pas besoin, ses murs les disent.
    Ni tant qu'une pièce attend sa place : elles mesureraient le vide entre les deux.
  */
  const resteAPlacer = useMemo(() => piecesAPlacer(rooms).length > 0, [rooms]);
  const cotesTotales = useMemo(
    () =>
      showMeasures && mFeuille && rooms.length > 1 && !planElec && !editable && !resteAPlacer
        ? horsToutDuPlan(poche.contours, frame, mFeuille.toPx, walls.filter(estGardeCorps).flatMap((w) => [w.a, w.b]))
        : [],
    [showMeasures, mFeuille, rooms.length, planElec, editable, resteAPlacer, poche, frame, walls],
  );
  /** Les symboles tels qu'ils s'ouvrent : ceux que le zoom fait naître ne déplacent pas les noms. */
  const lodDesNoms = pleinCadre ? elecLod : lodDesSymboles(baseMapping?.scale ?? 0);
  /*
    LA RECHERCHE, UNE FOIS POUR TOUTES : ni le zoom, ni l'angle, ni le
    glissement n'entrent ici. Seul un plan qui change (un mur, un meuble, une
    porte, un nom, le mode) la relance.
  */
  const placesSues = useRef(new Map<string, PlaceSue>());
  const nomsDAvant = useRef(new Map<string, NomPose>());
  const rangement = useMemo(() => function* rangerLesNoms(): ParEtapes<Map<string, NomPose>> {
    const out = new Map<string, NomPose>();
    const connues = placesSues.current;
    placesSues.current = new Map();
    if (!mFeuille || !showSurfaces || !cadreDesNoms) return out;
    const foots = objects.map((o) => footprintOf(o, partOf, facesPlan));
    const obstacles = [
      /*
        UN MEUBLE TOURNÉ ÉCHANGE SA LARGEUR ET SA PROFONDEUR — le canapé dos
        au refend de l'exemple est tourné d'un quart de tour : réservé à plat,
        il laissait le cartouche se poser sur son assise.
      */
      ...foots.map((f) => {
        const co = Math.abs(Math.cos(f.yaw));
        const si = Math.abs(Math.sin(f.yaw));
        return {
          x: f.cx,
          z: f.cz,
          rx: (f.width / 2) * co + (f.depth / 2) * si,
          rz: (f.width / 2) * si + (f.depth / 2) * co,
        };
      }),
      ...(showCeiling ? ceiling ?? [] : []).map((sp) => ({
        x: sp.at.x,
        z: sp.at.z,
        rx: 0.3,
        rz: 0.3,
      })),
      /*
        LES SYMBOLES ÉLECTRIQUES AUSSI — en mode Électricité, une prise ou un
        interrupteur sous un nom de pièce ne se lit plus. Le symbole se pose
        à l'écran (sa sortie du mur dépend de l'échelle) : on le ramène en
        mètres, avec son rayon dessiné et trois points d'air.
      */
      ...(showFixtures
        ? unitesDesAppareils(fixtures ?? [], walls, quads).map((u) => {
            const q = mFeuille.toMeters(poseDeLUnite(u, mFeuille, walls, dehorsDesMurs, lodDesNoms).p);
            const r = (rayonDAppareil(mFeuille.scale) + 3) / mFeuille.scale;
            return { x: q.x, z: q.z, rx: r, rz: r };
          })
        : []),
      // Les lampes d'un particulier, à leur taille et un peu d'air : le nom se met à côté.
      ...dessinsDesLampes.flatMap(boiteDeLaLampe).map((b) => ({ ...b, rx: b.rx + 0.06, rz: b.rz + 0.06 })),
      // Les notes et les cotes à la règle : un disque qui couvre leur pastille.
      ...pastillesPosees.map((b) => {
        const q = mFeuille.toMeters({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
        const r = (Math.hypot(b.w, b.h) / 2 + 3) / mFeuille.scale;
        return { x: q.x, z: q.z, rx: r, rz: r };
      }),
    ];
    /*
      LES BATTANTS PASSENT AVANT TOUT — avis de l'architecte : « battant et
      baie, puis cotes, puis nom, puis surface ». On voit dans quel sens
      ouvrent les portes de l'entrée, du bureau, de la salle d'eau. Même le
      repli « par-dessus un meuble » ne se pose pas sur une porte : dans un
      WC ou un placard trop petits, le cartouche abrégé sort avec son trait
      de rappel plutôt que de masquer la porte. (La baie elle-même est déjà
      gardée : le cartouche reste à une demi-épaisseur des murs.)
    */
    const portes = lamesDesBattants(openings, partOf, pivots).map((coins) => {
      const xs = coins.map((q) => q.x);
      const zs = coins.map((q) => q.z);
      const x0 = Math.min(...xs);
      const x1 = Math.max(...xs);
      const z0 = Math.min(...zs);
      const z1 = Math.max(...zs);
      return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, rx: (x1 - x0) / 2, rz: (z1 - z0) / 2 };
    });
    obstacles.push(...portes);
    // Les mêmes sans les meubles, le point lumineux à sa taille dessinée.
    const meublesPoses = obstacles.slice(0, foots.length);
    // Trois points d'air autour du dessin : à ras de la chaise, le halo du nom lui mangeait son trait.
    const airDuNom = 3 / mFeuille.scale;
    const avecDeLAir = (air: number) => [
      ...meublesPoses.map((o) => ({ ...o, rx: o.rx + air, rz: o.rz + air })),
      ...obstacles.slice(foots.length),
    ];
    const aeres = avecDeLAir(airDuNom);
    const serres = avecDeLAir(airDuNom / 2);
    const nLampes = showCeiling ? ceiling?.length ?? 0 : 0;
    const rLampe = (rayonDuPointLumineux(mFeuille.scale) + 1) / mFeuille.scale;
    const horsMeubles = obstacles
      .slice(foots.length)
      .map((o, i) => (i < nLampes ? { ...o, rx: rLampe, rz: rLampe } : o));
    /* Les noms suivent le dézoom avec leur feuille (`ui/feuilleDuPlan`) ; l'image partagée n'en a pas. */
    const k = echelleImage;
    const PAD = 4 * k;
    const LH = 12.5 * k;
    const TAILLES: Record<string, number> = {
      nom: 10.5 * k,
      aire: 9.5 * k,
      hors: 8.5 * k,
      invite: 10.5 * k,
      ligne: 10 * k,
    };
    const emprise = (ls: { t: string; role: string }[], f = 1) => ({
      w: Math.max(
        44 * k * f,
        Math.max(...ls.map((l) => l.t.length * (TAILLES[l.role] * f * 0.62))) + 14 * k * f,
      ),
      h: (PAD * 2 + ls.length * LH) * f,
    });
    /** Ses seules lettres, sans la marge : ce que l'œil voit toucher un meuble. */
    const lettres = (ls: { t: string; role: string }[], f = 1) => ({
      w: Math.max(...ls.map((l) => largeurDuMot(l.t) * TAILLES[l.role] * f)) + 2,
      h: ((ls.length - 1) * LH + 0.75 * TAILLES[ls[0].role]) * f + 2,
    });
    /*
      UN NOM SE RESSERRE AVANT DE PERDRE SES MOTS — demande du patron : « un
      plan intelligent, qui s'adapte à toute situation ». Sur un téléphone,
      trente pièces de 4 × 3,20 m se dessinent à seize pixels le mètre : le
      cartouche « Pièce 12 / 12,80 m² » faisait 66 pixels dans une pièce de
      64, il sortait par le mur, posé de force au milieu. Il essaie d'abord
      un corps un peu plus petit (85 %, puis 72 %), jamais sous six points
      pour le nom — avant d'abréger, de sortir ou de déborder.
    */
    type Trouvee = { cand: Pt; box: ReturnType<typeof emprise>; prix: number };
    const [cos, sin] = [Math.cos(rotMots), Math.sin(rotMots)];
    const RESSERRES = RESSERRES_DES_NOMS.filter((f) => f === 1 || k * f >= 0.572);
    /*
      DES ANNEAUX DE PLUS EN PLUS LARGES, SEIZE DIRECTIONS CHACUN.

      Huit directions laissaient des trous : entre deux rayons à
      quarante-cinq degrés, la place libre d'une pièce étroite passe
      inaperçue. Et l'on va jusqu'à trois mètres — au-delà on sortirait de
      la plupart des pièces, et le contour refuse de toute façon.
    */
    const anneaux: [number, number][] = [[0, 0]];
    for (const r of [0.3, 0.6, 0.9, 1.2, 1.6, 2, 2.5, 3]) {
      for (let k = 0; k < 16; k++) {
        const a = (k * Math.PI) / 8;
        anneaux.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
    }
    /** Entre les anneaux, pour le repli sur un meuble : dix centimètres décident d'une chaise couverte ou non. */
    const anneauxFins: [number, number][] = [];
    for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) anneauxFins.push([i * 0.1, j * 0.1]);
    const toutesPlaces = [...anneaux, ...anneauxFins];
    /** Tous les deux centimètres, du plus près au plus loin : la grille sautait la seule place à l'aise. */
    const placesFines: [number, number][] = [];
    for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) placesFines.push([i * 0.02, j * 0.02]);
    placesFines.sort((p, q) => Math.hypot(p[0], p[1]) - Math.hypot(q[0], q[1]));
    /** Le point du plan à `dy` points au-dessus de celui-ci. */
    const auDessus = (p: Pt, dy: number) => {
      const q = mFeuille.toPx(p);
      return mFeuille.toMeters({ x: q.x, y: q.y - dy });
    };
    /** Les cartouches déjà posés, à l'écran : un cartouche sorti ne s'y pose pas. */
    const placesHors: Boite[] = [];
    /** Les noms sortis et leur trait : le trait de l'un ne barre pas le nom de l'autre. */
    const nomsHors: { boite: Boite; de: { x: number; y: number }; a: { x: number; y: number } }[] = [];
    /** Où le trait touche la boîte du nom : son point le plus proche, comme il est dessiné. */
    const auBordDe = (o: Boite, r: { x: number; y: number }) => ({
      x: Math.max(o.x, Math.min(o.x + o.w, r.x)),
      y: Math.max(o.y, Math.min(o.y + o.h, r.y)),
    });
    const passeSur = (de: { x: number; y: number }, a: { x: number; y: number }, o: Boite) => {
      for (let t = 0; t <= 1; t += 0.02) {
        const x = de.x + (a.x - de.x) * t;
        const y = de.y + (a.y - de.y) * t;
        if (x > o.x - 3 && x < o.x + o.w + 3 && y > o.y - 3 && y < o.y + o.h + 3) return true;
      }
      return false;
    };
    // Les cotes totales sont tracées au large : un nom sorti ne s'écrit ni sur leur trait, ni sur leur chiffre.
    for (const { a, b, longueur } of cotesTotales) {
      const m = encombrement(`${longueur.toFixed(2)} m`, corpsDesCotes.totale, lectureDuTrait(a, b, mFeuille.tour).angle);
      placesHors.push(boiteDePoints([a, b]), { x: (a.x + b.x - m.w) / 2 - 4, y: (a.y + b.y - m.h) / 2 - 2, w: m.w + 8, h: m.h + 4 });
    }
    const contoursPx = parts
      .map((p) => (p.surface?.pts ?? []).map((q) => {
        const e = mFeuille.toPx(q);
        return { x: e.x, z: e.y };
      }))
      .filter((cp) => cp.length >= 3);
    /**
     * UNE PLACE HORS DES PIÈCES, et le point de la pièce où mène le rappel.
     *
     * Hors de TOUTES les pièces — un cartouche posé dans la pièce voisine se
     * lirait comme le sien —, à distance de la façade et de la bande où
     * s'écrivent ses cotes, dans le cadre, et sans toucher un autre cartouche.
     */
    const etendues = contoursPx.map((cp) => boiteDePoints(cp.map((e) => ({ x: e.x, y: e.z }))));
    const lesPieces = JSON.stringify([contoursPx, cadreDesNoms]);
    const horsDesPieces = (part: RoomPart, w: number, h: number, deja: Boite[], sortis: typeof nomsHors): PlaceDehors | null => {
      const contour = part.surface?.pts;
      if (!contour || contour.length < 3) return null;
      const contourPx = contour.map((q) => {
        const e = mFeuille.toPx(q);
        return { x: e.x, z: e.y };
      });
      const marge = 0.2 * mFeuille.scale + 22;
      /*
        LE TRAIT NE BARRE NI UNE COTE NI UNE AUTRE PIÈCE — la cote s'écrit au
        milieu de son mur, et c'est par là que le trait d'un couloir sortait
        tout droit. On essaie donc aussi de partir un peu plus loin dans la
        pièce. Sans place dégagée, la moins mauvaise : une cote barrée se
        devine, un trait à travers le bureau fait croire que c'est son nom.
      */
      const milieux = part.walls
        .filter((m) => m.type === 'wall')
        .map((m) => mFeuille.toPx({ x: (m.a.x + m.b.x) / 2, z: (m.a.z + m.b.z) / 2 }));
      const autres = contoursPx.filter((cp) => !contourPx.every((q, n) => cp[n] && Math.abs(cp[n].x - q.x) + Math.abs(cp[n].z - q.z) < 0.01));
      const centre = mFeuille.toPx(part.labelAt);
      const departs = [part.labelAt];
      for (const [dx, dy] of [[0, -56], [0, 56], [-56, 0], [56, 0]]) {
        if (insidePoly({ x: centre.x + dx, z: centre.y + dy }, contourPx)) {
          departs.push(mFeuille.toMeters({ x: centre.x + dx, y: centre.y + dy }));
        }
      }
      let mieux: PlaceDehors | null = null;
      let fauteDuMieux = Infinity;
      for (const depart of departs) {
        for (const r of [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7]) {
          for (let k = 0; k < 32; k++) {
            // Les seize grandes directions d'abord, puis celles d'entre elles.
            const a = ((k % 16) * Math.PI) / 8 + (k < 16 ? 0 : Math.PI / 16);
            const cand = { x: depart.x + Math.cos(a) * r, z: depart.z + Math.sin(a) * r };
            const q = mFeuille.toPx(cand);
            const b = { x: q.x - w / 2, y: q.y - h / 2, w, h };
            if (b.x < cadreDesNoms.x0 || b.y < cadreDesNoms.y0 || b.x + b.w > cadreDesNoms.x1 || b.y + b.h > cadreDesNoms.y1) continue;
            const x0 = b.x - marge;
            const y0 = b.y - marge;
            const lx = b.w + 2 * marge;
            const ly = b.h + 2 * marge;
            if (deja.some((o) => !(b.x > o.x + o.w + 3 || o.x > b.x + b.w + 3 || b.y > o.y + o.h + 3 || o.y > b.y + b.h + 3))) continue;
            // Vingt-cinq points contre chaque pièce, c'était le plus long du lâcher : seules celles que la boîte touche comptent.
            const touchees = contoursPx.filter((_, i) => {
              const e = etendues[i];
              return e.x <= x0 + lx && e.x + e.w >= x0 && e.y <= y0 + ly && e.y + e.h >= y0;
            });
            const echantillons: Pt[] = [];
            for (let i = 0; i <= 4; i++) {
              for (let j = 0; j <= 4; j++) echantillons.push({ x: x0 + (lx * i) / 4, z: y0 + (ly * j) / 4 });
            }
            if (echantillons.some((e) => touchees.some((cp) => insidePoly(e, cp)))) continue;
            if (touchees.some((cp) => cp.some((e) => e.x > x0 && e.x < x0 + lx && e.z > y0 && e.z < y0 + ly))) continue;
            // Le rappel mène juste en deçà du mur, du côté du cartouche.
            let dedans = depart;
            for (let t = 0; t <= 1; t += 0.02) {
              const e = { x: depart.x + (cand.x - depart.x) * t, z: depart.z + (cand.z - depart.z) * t };
              if (!insidePoly(e, contour)) break;
              dedans = e;
            }
            const ux = cand.x - depart.x;
            const uz = cand.z - depart.z;
            const l = Math.hypot(ux, uz) || 1;
            const recul = Math.min(0.25, Math.hypot(dedans.x - depart.x, dedans.z - depart.z));
            const place = { pos: cand, rappel: { x: dedans.x - (ux / l) * recul, z: dedans.z - (uz / l) * recul } };
            const r0 = mFeuille.toPx(place.rappel);
            const dx = q.x - r0.x;
            const dy = q.y - r0.y;
            const barre = milieux.some((m) => {
              const t = Math.max(0, Math.min(1, ((m.x - r0.x) * dx + (m.y - r0.y) * dy) / (dx * dx + dy * dy || 1)));
              return Math.hypot(r0.x + dx * t - m.x, r0.y + dy * t - m.y) < 24;
            });
            let traverse = false;
            for (let t = 0.05; t < 1 && !traverse; t += 0.05) {
              const e = { x: r0.x + dx * t, z: r0.y + dy * t };
              traverse = autres.some((cp) => insidePoly(e, cp));
            }
            const bout = auBordDe(b, r0);
            const croise = sortis.some((n) => passeSur(r0, bout, n.boite) || passeSur(n.de, n.a, b));
            const defaut = (traverse || croise ? 2 : 0) + (barre ? 1 : 0);
            if (defaut === 0) return { ...place, traverse, defaut };
            if (defaut < fauteDuMieux) {
              fauteDuMieux = defaut;
              mieux = { ...place, traverse, defaut };
            }
          }
        }
      }
      return mieux;
    };
    /*
      UNE FAMILLE S'ÉCRIT D'UNE SEULE FAÇON. Trente chambres : quatre rangées
      disaient « Ch. 12 », la dernière « Chambre 13 », au ras de ses murs. Dès
      que le tiers s'abrège, les autres suivent ; une petite chambre seule
      n'abrège pas ses sœurs. Le document imprimé garde sa règle à lui.
    */
    const famille = (part: (typeof parts)[number]) => (roomById.get(part.roomId)?.name ?? '').replace(/\s*\d+$/, '');
    const enCourt = new Set<string>();
    const brefs = new Set<string>();
    const file = [...parts];
    /** Tous rangés : les familles à demi abrégées, dont les noms entiers se rangent une seconde fois. */
    const uneFamille = () => {
      const lots = new Map<string, typeof parts>();
      for (const part of parts) if (out.has(part.roomId)) lots.set(famille(part), [...(lots.get(famille(part)) ?? []), part]);
      for (const [nom, lot] of lots) {
        const longs = lot.filter((part) => {
          const e = out.get(part.roomId)!;
          return !e.rappel && (!brefs.has(part.roomId) || e.textes[0].role === 'ligne');
        });
        const courts = lot.filter((part) => brefs.has(part.roomId)).length;
        if (nom === '' || longs.length === 0 || courts < 2 || courts * 3 < lot.length) continue;
        enCourt.add(nom);
        file.push(...longs);
      }
      return file.length > parts.length;
    };
    for (let i = 0; i < file.length || (i === parts.length && !pleinCadre && uneFamille()); i++) {
      yield;
      const part = file[i];
      // Fin de scan : une pièce ouverte n'a pas de surface à annoncer, ses tirets le disent.
      if (manquants && !part.surface?.exact) continue;
      const roomName = roomById.get(part.roomId)?.name ?? '';
      // Au centième, comme la fiche, le métré et l'image partagée (revue « immobilier »).
      const areaText = part.surface
        ? `${part.surface.exact ? '' : '≈ '}${frM2(part.surface.area)} m²`
        : null;
      if (roomName === '' && !areaText && (!editable || !roomById.has(part.roomId))) continue;
      const extText =
        showMeasures && part.surface
          ? etendueEcrite(part.surface)
          : null;
      const textes: { t: string; role: 'nom' | 'aire' | 'hors' | 'invite' | 'ligne' }[] =
        [];
      if (roomName !== '') textes.push({ t: roomName, role: 'nom' });
      if (areaText) textes.push({ t: areaText, role: 'aire' });
      if (extText) textes.push({ t: extText, role: 'hors' });
      if (textes.length === 0 && roomName === '' && !areaText) {
        textes.push({ t: 'Nommer', role: 'invite' });
      }
      if (textes.length === 0) continue;
      /*
        ET S'IL NE TROUVE AUCUNE PLACE, IL EN DIT MOINS.

        Chercher plus loin ne suffit pas, et c'est la mesure qui l'a montré :
        sur un téléphone étroit, un logement de sept mètres se dessine à
        quarante pixels le mètre. Le cartouche à trois lignes fait alors
        soixante pixels de haut dans une chambre qui en fait cent — il n'y a
        PAS de place libre, et mieux la chercher ne la crée pas.

        Il cède donc ligne par ligne, de la moins utile à la plus utile :
        d'abord les hors-tout, puis la surface, et il ne reste que le NOM. Un
        nom seul fait vingt pixels de haut et trouve presque toujours où se
        mettre. C'est la règle du dossier imprimé, appliquée à l'écran :
        quand rien n'est libre, la valeur cède la place.
      */
      /*
        UNE SURFACE NE DISPARAÎT JAMAIS — revue des six testeurs (captures
        clair-11 et clair-23) : « Salle d'eau » sans ses m² à l'écran,
        « Entrée » sans les siens dans l'aperçu du PDF.

        Le cartouche cédait ligne par ligne jusqu'au NOM SEUL, et ce nom
        seul, vingt pixels de haut, trouvait sa place entre deux meubles
        AVANT que le repli « surface par-dessus un meuble » ne soit essayé :
        la surface partait alors qu'elle aurait tenu. La règle s'inverse — la
        surface passe avant le nom. Dans l'ordre, et la première qui tient
        gagne :
          1. le cartouche entier, puis sans hors-tout, puis au nom abrégé
             (« SdE », « Ch. 2 » : `nomAbrege`, la règle du dossier —
             plus de « Séjour-c… ») — sur le blanc de la pièce ;
          2. les mêmes, posés par-dessus un meuble (voir `gene`) ;
          3. le cartouche abrégé HORS de la pièce, relié à elle par un trait
             de rappel, comme sur un plan d'architecte ;
          4. faute de mieux, au milieu de la pièce, même s'il en déborde.
        Le nom seul ne reste que pour une pièce sans surface connue.
      */
      const variantes = [textes];
      if (textes.length > 2) variantes.push(textes.slice(0, 2));
      const nomCourt = nomAbrege(roomName);
      const avecAire = textes.some((l) => l.role === 'aire');
      if (roomName !== '' && avecAire && nomCourt !== roomName) {
        variantes.push([{ t: nomCourt, role: 'nom' }, textes[1]]);
      }
      /*
        UN NOM LONG VA À LA LIGNE AVANT DE S'ABRÉGER — contrôle du 30/12 :
        « Chambre parentale avec dressing » devenait « Ch. pare. avec dres. ».
      */
      const mots = roomName.split(' ');
      if (mots.length > 1 && roomName.length > 12 && textes[0].role === 'nom') {
        let coupe = 1;
        const large = (c: number) => Math.max(mots.slice(0, c).join(' ').length, mots.slice(c).join(' ').length);
        for (let c = 2; c < mots.length; c++) if (large(c) < large(coupe)) coupe = c;
        variantes.splice(Math.min(variantes.length, textes.length > 2 ? 2 : 1), 0, [
          { t: mots.slice(0, coupe).join(' '), role: 'nom' },
          { t: mots.slice(coupe).join(' '), role: 'nom' },
          ...textes.slice(1, 2),
        ]);
      }
      // Sans nom, la surface seule ; sans surface, le nom seul.
      if ((!avecAire || roomName === '') && textes.length > 1) variantes.push(textes.slice(0, 1));
      if (!avecAire && roomName !== '' && nomCourt !== roomName) {
        variantes.push([{ t: nomCourt, role: 'nom' }]);
      }
      /*
        UNE PIÈCE ÉTROITE PREND SON NOM SUR UNE LIGNE — « Couloir · 15,40 m² ».
        Un couloir de quatorze mètres sur un mètre dix n'a jamais la hauteur
        de deux lignes : il sortait avec un trait de rappel alors que toute
        sa longueur était libre. Essayé après le cartouche à deux lignes,
        avant l'abréviation ; le repli hors de la pièce reste le cartouche
        abrégé.
      */
      // Le repli hors de la pièce garde le cartouche compact à deux lignes.
      const dernier = variantes[variantes.length - 1];
      if (roomName !== '' && avecAire && areaText) {
        const enLigne: (typeof textes)[] = [[{ t: `${roomName} · ${areaText}`, role: 'ligne' }]];
        if (nomCourt !== roomName) enLigne.push([{ t: `${nomCourt} · ${areaText}`, role: 'ligne' }]);
        // Juste après le cartouche à deux lignes en toutes lettres.
        variantes.splice(textes.length > 2 ? 2 : 1, 0, ...enLigne);
      }
      const contour = part.surface?.pts;
      /*
        L'EMPRISE DE LA PIÈCE, une fois : un cartouche plus large ou plus haut
        qu'elle n'y tiendra nulle part, inutile d'essayer ses cent vingt-neuf
        places (c'était la moitié du temps d'un lâcher sur trente pièces).
      */
      const bornes = contour && contour.length >= 3 ? boiteDePoints(contour.map((q) => ({ x: q.x, y: q.z }))) : null;
      /*
        UNE PIÈCE ENCLAVÉE DANS UNE AUTRE — la salle d'eau au milieu d'un
        plateau. Le nom de la grande se posait à cheval sur ses murs, et
        prenait l'appui du doigt qui les visait.
      */
      const enclaves =
        contour && contour.length >= 3
          ? parts.filter((p) => p !== part && (p.surface?.pts.length ?? 0) >= 3 && p.surface!.pts.every((q) => insidePoly(q, contour)))
          : [];
      const pleins = part.walls
        .filter((w) => w.type === 'wall')
        .map((w) => {
          const demi = epaisseurDe(w) / 2;
          const b = boiteDe([w.a, w.b]);
          const au = demi + 1e-9;
          return { a: w.a, b: w.b, demi, x0: b.x0 - au, x1: b.x1 + au, z0: b.z0 - au, z1: b.z1 + au };
        });
      const mursEnclaves = enclaves.flatMap((p) => p.walls.filter((w) => w.type === 'wall'));
      const surUneEnclave = (coins: Pt[], cand: Pt) =>
        enclaves.some((p) => insidePoly(cand, p.surface!.pts)) ||
        mursEnclaves.some((w) => {
          const n = Math.max(1, Math.ceil(Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) / 0.1));
          for (let i = 0; i <= n; i++) {
            if (insidePoly({ x: w.a.x + ((w.b.x - w.a.x) * i) / n, z: w.a.z + ((w.b.z - w.a.z) * i) / n }, coins)) return true;
          }
          return coins.some((k) => pointOnSeg(k, w.a, w.b).dist < epaisseurDe(w) / 2);
        });
      /*
        UN MEUBLE POSÉ NE FAIT CHERCHER QUE SA PIÈCE. Chaque lâcher cherchait
        la place des trente noms, une demi-seconde. Une pièce ne regarde que ce
        qui la touche, et sa signature dit TOUT ce qu'elle regarde : la même
        signature, la même place. Dehors, les noms dépendent les uns des autres :
        ceux-là se cherchent à chaque fois.
      */
      // Il tient dans sa pièce : au-delà, rien ne le touche. Sur un plan tourné, `couvert` le compte à plat et déborde un peu.
      const large = 2 * airDuNom + (bornes && rotMots ? Math.hypot(bornes.w, bornes.h) / 2 : 0);
      const touche = (o: Obstacle) =>
        !bornes ||
        (o.x + o.rx + large > bornes.x && o.x - o.rx - large < bornes.x + bornes.w &&
          o.z + o.rz + large > bornes.y && o.z - o.rz - large < bornes.y + bornes.h);
      const [horsMeublesIci, portesIci, meublesIci] = [horsMeubles, portes, meublesPoses].map((lot) => lot.filter(touche));
      // Les mêmes, dans le même ordre, à leurs trois airs : `chercherAuMieux` les lit rang par rang.
      const ceuxDIci = obstacles.map((_, i) => i).filter((i) => touche(aeres[i]));
      const [obstaclesIci, aeresIci, serresIci] = [obstacles, aeres, serres].map((lot) => ceuxDIci.map((i) => lot[i]));
      const mursVus = (p: RoomPart) => p.walls.map((w) => [w.type, w.a.x, w.a.z, w.b.x, w.b.z, epaisseurDe(w)]);
      const signature = JSON.stringify([
        mFeuille.scale, rotMots, k, pleinCadre, roomName, textes, enCourt.has(famille(part)), part.surface?.area,
        part.labelAt, contour, mursVus(part), enclaves.map((p) => [p.surface!.pts, mursVus(p)]),
        obstaclesIci, horsMeublesIci, portesIci, meublesIci.length,
      ]);
      const sue = connues.get(signature);
      let { textes: retenues, boite, echelle, pos, gene, posee } = sue ?? { textes: dernier, boite: emprise(dernier), echelle: 1, pos: part.labelAt, gene: true, posee: 'force' as PoseDuNom };
      let rappel: Pt | undefined;
      /** La boîte d'une écriture, ou `null` si elle est plus large ou plus haute que la pièce. */
      const gabarit = (essai: typeof textes, f: number, auPlusJuste?: number) => {
        const box = emprise(essai, f);
        // `auPlusJuste` : ses lettres, et ce qu'on leur laisse d'air de chaque côté (points).
        const place = auPlusJuste === undefined ? box : lettres(essai, f);
        const lw = (place.w + 2 * (auPlusJuste ?? 0)) / mFeuille.scale;
        const lh = (place.h + 2 * (auPlusJuste ?? 0)) / mFeuille.scale;
        // L'étiquette reste droite à l'écran : ses coins tournent avec le plan.
        const pw = Math.abs(cos) * lw + Math.abs(sin) * lh;
        const ph = Math.abs(sin) * lw + Math.abs(cos) * lh;
        if (bornes && (pw >= bornes.w || ph >= bornes.h)) return null;
        return { box, lw, lh, pw, ph };
      };
      type Gabarit = NonNullable<ReturnType<typeof gabarit>>;
      /** Un coin hors de l'emprise est hors de la pièce : deux comparaisons, avant tout le reste. */
      const deborde = (x: number, z: number, { pw, ph }: Gabarit) =>
        !!bornes &&
        (x - pw / 2 < bornes.x - 1e-9 || x + pw / 2 > bornes.x + bornes.w + 1e-9 ||
          z - ph / 2 < bornes.y - 1e-9 || z + ph / 2 > bornes.y + bornes.h + 1e-9);
      const contourClos = contour && contour.length >= 3 ? contour : null;
      const dansLaPiece = (cand: Pt) => !contourClos || insidePoly(cand, contourClos);
      /*
        LE CARTOUCHE TIENT DANS SA PIÈCE, À L'ÉCART DES MURS — sans quoi,
        dans une petite pièce, il débordait sur le mur et lui volait le
        doigt (le mur de la salle d'eau ne se prenait plus). Ses quatre
        coins restent dedans, à une demi-épaisseur de mur au moins.
      */
      const aLEcartDesMurs = (cand: Pt, { lw, lh }: Gabarit) => {
        if (!contourClos) return true;
        const coins: Pt[] = [];
        for (let i = 0; i < 4; i++) {
          const dx = (i === 0 || i === 3 ? -lw : lw) / 2;
          const dy = (i < 2 ? -lh : lh) / 2;
          const coin = { x: cand.x + dx * cos + dy * sin, z: cand.z - dx * sin + dy * cos };
          if (!insidePoly(coin, contourClos)) return false;
          for (const m of pleins) {
            // Plus loin de sa boîte que sa demi-épaisseur : inutile de mesurer.
            if (coin.x < m.x0 || coin.x > m.x1 || coin.z < m.z0 || coin.z > m.z1) continue;
            if (pointOnSeg(coin, m.a, m.b).dist < m.demi) return false;
          }
          coins.push(coin);
        }
        return enclaves.length === 0 || !surUneEnclave(coins, cand);
      };
      const emprises = (demiW: number, demiH: number): Emprises => {
        const co = Math.abs(cos);
        const si = Math.abs(sin);
        return { demiW, demiH, cos, sin, co, si, pw: co * demiW + si * demiH, ph: si * demiW + co * demiH };
      };
      /** Les places autour du milieu de la pièce : dedans ou non, su une fois pour toutes ses écritures. */
      const dedans: (boolean | undefined)[] = [];
      /*
        LES TROIS AIRS D'UN COUP — une écriture se cherchait avec trois points
        d'air autour des meubles, puis un et demi, puis au ras : trois fois les
        mêmes quatre cents places, pour chaque texte et chaque taille. Ce qui
        touche au ras touche avec de l'air : une seule passe dit la première
        place de chacun. C'était le plus long de l'ouverture d'un plan.
      */
      const auMieux = new Map<readonly [typeof textes, number], (Trouvee | null)[]>();
      const chercherAuMieux = (possible: readonly [typeof textes, number], air: 0 | 1 | 2): Trouvee | null => {
        const su = auMieux.get(possible);
        if (su) return su[air];
        const g = gabarit(...possible);
        const trouvees: (Trouvee | null)[] = [null, null, null];
        auMieux.set(possible, trouvees);
        if (!g) return null;
        const e = emprises(g.lw / 2, g.lh / 2);
        /** La première place trouvée n'a plus à l'être que pour mieux qu'elle. */
        let aBattre = 3;
        for (let n = 0; n < toutesPlaces.length; n++) {
          const x = part.labelAt.x + toutesPlaces[n][0];
          const z = part.labelAt.z + toutesPlaces[n][1];
          if (deborde(x, z, g) || dedans[n] === false) continue;
          let ici = 0;
          for (let i = 0; i < aeresIci.length && ici < aBattre; i++) {
            if (!seTouchent(x, z, aeresIci[i], e)) continue;
            if (!seTouchent(x, z, serresIci[i], e)) ici = Math.max(ici, 1);
            else ici = seTouchent(x, z, obstaclesIci[i], e) ? 3 : 2;
          }
          if (ici >= aBattre) continue;
          const cand = { x, z };
          if (!(dedans[n] ??= dansLaPiece(cand)) || !aLEcartDesMurs(cand, g)) continue;
          for (let a = ici; a < aBattre; a++) trouvees[a] = { cand, box: g.box, prix: 0 };
          aBattre = ici;
          if (ici === 0) break;
        }
        return trouvees[air];
      };
      const chercher = (
        essai: typeof textes,
        gardes: Obstacle[],
        f: number,
        o: {
          /** Ce qu'on laisse de plus autour de la boîte (m). */
          enPlus?: number;
          et?: (cand: Pt, lw: number, lh: number) => boolean;
          /** Ce que coûte une place ; on peut s'arrêter de compter à `aBattre`. */
          cout?: (cand: Pt, lw: number, lh: number, aBattre: number) => number;
          autour?: Pt;
          auPlusJuste?: number;
          places?: Iterable<readonly EcartAuCentre[]>;
        } = {},
      ): Trouvee | null => {
        const g = gabarit(essai, f, o.auPlusJuste);
        if (!g) return null;
        const { box, lw, lh } = g;
        const e = emprises(lw / 2 + (o.enPlus ?? 0), lh / 2 + (o.enPlus ?? 0));
        let mieux: Trouvee | null = null;
        /** Ce que coûte cette place ; `null` : elle ne convient pas, ou ne vaut pas mieux que `aBattre`. */
        const juger = (cand: Pt, aBattre = Infinity): number | null => {
          // Les meubles d'abord : ils coûtent dix fois moins à juger que les murs.
          for (let i = 0; i < gardes.length; i++) if (seTouchent(cand.x, cand.z, gardes[i], e)) return null;
          if (!dansLaPiece(cand)) return null;
          if (o.et && !o.et(cand, lw, lh)) return null;
          const prix = o.cout ? o.cout(cand, lw, lh, aBattre) : 0;
          if (prix >= aBattre - 1e-6) return null;
          return aLEcartDesMurs(cand, g) ? prix : null;
        };
        const centre = o.autour ?? part.labelAt;
        parcours: for (const lot of o.places ?? [o.autour ? placesFines : toutesPlaces]) {
          for (const ecart of lot) {
            const x = centre.x + ecart[0];
            const z = centre.z + ecart[1];
            if (deborde(x, z, g)) continue;
            const cand = { x, z };
            const prix: number | null = juger(cand, mieux?.prix);
            if (prix === null) continue;
            if (!o.cout) return { cand, box, prix: 0 };
            mieux = { cand, box, prix };
            // Rien ne coûte moins que rien.
            if (prix <= 1e-6) break parcours;
          }
        }
        // Au contact d'un meuble, les derniers centimètres comptent : on s'écarte tant qu'on y gagne.
        for (let tour = 0; mieux && mieux.prix > 0 && tour < 6; tour++) {
          const { cand: d, prix: avant } = mieux as Trouvee;
          for (const [ox, oz] of [[0.02, 0], [-0.02, 0], [0, 0.02], [0, -0.02]]) {
            const cand = { x: d.x + ox, z: d.z + oz };
            const prix: number | null = deborde(cand.x, cand.z, g) ? null : juger(cand, mieux.prix);
            if (prix !== null) mieux = { cand, box, prix };
          }
          if (mieux.prix >= avant) break;
        }
        return mieux;
      };
      /*
        Dans l'ordre : chaque variante en taille normale puis à 85 % (garder
        ses mots vaut mieux que garder son corps), puis toutes à 72 %.
      */
      /*
        Le nom en toutes lettres passe avant le nom abrégé, à toutes les
        tailles : « Salle d'eau / 6,83 m² » resserré vaut mieux que « SdE ».
      */
      const abrege = (essai: typeof textes) =>
        nomCourt !== roomName && essai.some((l) => l.t === nomCourt || l.t.startsWith(`${nomCourt} · `));
      const essais: [typeof textes, number][] = [];
      for (const court of [false, true]) {
        const lot = variantes.filter((v) => abrege(v) === court);
        for (const essai of lot) for (const f of RESSERRES.filter((x) => x > 0.8)) essais.push([essai, f]);
        for (const essai of lot) for (const f of RESSERRES.filter((x) => x <= 0.8)) essais.push([essai, f]);
      }
      // Le nom entier au ras d'un meuble vaut mieux que son abrégé avec de l'air.
      const enBref = essais.filter(([essai]) => abrege(essai));
      // Sur deux lignes comme ses sœurs ; sur une seule, un couloir garde sa place.
      const possibles = enCourt.has(famille(part)) && enBref.length > 0 ? [...enBref].sort(([a], [b]) => Number(a[0].role === 'ligne') - Number(b[0].role === 'ligne')) : essais;
      const enClair = possibles.filter(([essai]) => !abrege(essai));
      const brefsDAbord = possibles.filter(([essai]) => abrege(essai));
      // Le nom d'une grande pièce ne descend sous les cotes que s'il ne tient pas autrement.
      const grande = !pleinCadre && (part.surface?.area ?? 0) >= GRANDE_PIECE;
      const auLarge = grande ? enClair.filter(([, f]) => f >= SERRE_DES_GRANDES) : [];
      /*
        AVANT D'ABRÉGER, TOUTE LA PIÈCE, AU PLUS JUSTE — « SdE » n'est pas
        compris. La lampe prenait la place de « Salle d'eau », et sa boîte,
        comptée large, ne passait plus nulle part. Ses lettres et un point et
        demi d'air tiennent ailleurs, entre les anneaux.
      */
      let partout: Iterable<readonly EcartAuCentre[]> | undefined;
      const enFinPossibles = brefsDAbord.length > 0 ? enClair.filter(([e]) => !e.some((l) => l.role === 'hors')) : [];
      const dansToute = () => {
        if (!partout && bornes) {
          const tailles = enFinPossibles.flatMap(([essai, f]) => gabarit(essai, f, 1.5) ?? []);
          // Un peu moins que la plus petite moitié : `deborde` tranche au ras.
          const bord = (m: number[]) => Math.max(0, Math.min(...m) / 2 - 1e-6);
          partout = duPlusPres(bornes, part.labelAt, 0.05, { x: bord(tailles.map((g) => g.pw)), z: bord(tailles.map((g) => g.ph)) });
        }
        return partout;
      };
      /*
        PAS DANS LA BANDE D'UN PAN COUPÉ PAR UNE PORTE — sa cote, de près, n'a
        que là où s'écrire : « Salle d'eau » chassait « 0,80 » du studio.
      */
      const pans = (sue || !brefsDAbord.length ? [] : part.walls)
        .filter((w) => w.type === 'wall' && !dehorsDesMurs.get(w.id))
        .flatMap((w) =>
          wallRunsAuNu(walls, w, openings, parts, !pleinCadre)
            .filter((run) => run.length >= PETITE_COTE && run.t1 - run.t0 < 0.98)
            .map((run) => ({ de: epaisseurDe(w) / 2, bouts: [run.t0, run.t1].map((t) => ({ x: w.a.x + (w.b.x - w.a.x) * t, z: w.a.z + (w.b.z - w.a.z) * t })) })),
        );
      const bande = (corpsDesCotes.troncon + 6) / mFeuille.scale;
      const horsDesPans = (cand: Pt, lw: number, lh: number) => {
        if (pans.length === 0) return true;
        for (let i = -1; i <= 1; i += 2) {
          for (let j = -1; j <= 1; j++) {
            const dx = (i * lw) / 2;
            const dy = (j * lh) / 2;
            const q = { x: cand.x + dx * cos + dy * sin, z: cand.z - dx * sin + dy * cos };
            for (const p of pans) if (pointOnSeg(q, p.bouts[0], p.bouts[1]).dist < p.de + bande) return false;
          }
        }
        return true;
      };
      premier: for (const [lot, air] of sue ? [] : [
        [auLarge, 0], [auLarge, 1], [auLarge, 2],
        [enClair, 0], [enClair, 1], [enClair, 2],
        [enFinPossibles, 'partout'], [brefsDAbord, 0], [brefsDAbord, 2],
      ] as const) {
        for (const possible of lot) {
          yield;
          const [essai, f] = possible;
          const trouve = air === 'partout' ? chercher(essai, obstaclesIci, f, { et: horsDesPans, auPlusJuste: 1.5, places: dansToute() }) : chercherAuMieux(possible, air);
          if (!trouve) continue;
          // Trouvé au ras d'un meuble : l'air manquant est souvent à deux centimètres.
          const aLAise = air === 0 ? null : chercher(essai, aeresIci, f, { autour: trouve.cand }) ?? chercher(essai, serresIci, f, { autour: trouve.cand });
          pos = (aLAise ?? trouve).cand;
          retenues = essai;
          boite = trouve.box;
          echelle = f;
          gene = false;
          posee = 'libre';
          break premier;
        }
      }
      /*
        LA SURFACE NE PART PAS POUR UN LIT — revue « Léa » : sur 390 pt, la
        chambre perdait ses m² parce que le lit occupait toute la place
        libre ; l'image du plan, gratuite, partait sans elle. Quand rien
        n'est libre, le cartouche à surface se pose PAR-DESSUS un meuble
        (fond presque plein, voir `gene`) plutôt que de la retirer.
      */
      let place = sue ? sue.place : !gene;
      /**
       * La part du cartouche posée sur des meubles, ou contre eux ; mordre sur
       * le trait coûte plus que manquer d'air. Une passe, sans objet : elle se
       * joue des milliers de fois à l'ouverture d'un plan.
       */
      const air = airDuNom;
      const meublesAvecAir = meublesIci.map((o) => {
        const nu = { x0: o.x - o.rx, x1: o.x + o.rx, z0: o.z - o.rz, z1: o.z + o.rz };
        return { ...nu, X0: nu.x0 - air, X1: nu.x1 + air, Z0: nu.z0 - air, Z1: nu.z1 + air };
      });
      const couvert = (cand: Pt, lw: number, lh: number, aBattre: number) => {
        let contre = 0;
        let dessus = 0;
        const [x0, x1, z0, z1, aire] = [cand.x - lw / 2, cand.x + lw / 2, cand.z - lh / 2, cand.z + lh / 2, lw * lh];
        for (const o of meublesAvecAir) {
          const lx = (x1 < o.X1 ? x1 : o.X1) - (x0 > o.X0 ? x0 : o.X0);
          if (lx <= 0) continue;
          const lz = (z1 < o.Z1 ? z1 : o.Z1) - (z0 > o.Z0 ? z0 : o.Z0);
          if (lz <= 0) continue;
          contre += (lx * lz) / aire;
          const tx = (x1 < o.x1 ? x1 : o.x1) - (x0 > o.x0 ? x0 : o.x0);
          const tz = (z1 < o.z1 ? z1 : o.z1) - (z0 > o.z0 ? z0 : o.z0);
          if (tx > 0 && tz > 0) dessus += (tx * tz) / aire;
          if (contre + 2 * dessus >= aBattre) break;
        }
        return contre + 2 * dessus;
      };
      // Par-dessus un meuble, jamais d'abord sur un point lumineux ou une prise.
      for (const interdits of sue ? [] : [horsMeublesIci, portesIci]) {
        if (place) break;
        /*
          LE MOINS POSSIBLE SUR LE MEUBLE — contrôle du 30/12 : « Bureau »
          s'écrivait en plein sur la chaise, à deux pas d'une place presque
          libre. On garde l'endroit qui en couvre le moins, et l'on préfère
          une écriture un peu plus courte à un nom posé sur un dessin.

          Et l'on compte SES LETTRES, pas sa marge : à 375 de large, faute de
          place pour la marge, « Bureau » se collait au dossier de la chaise.
          « Bureau · 4,38 m² », sur une ligne, tient dessous avec de l'air.
        */
        let moindre = Infinity;
        for (const [essai, f] of possibles) {
          yield;
          if (avecAire && !essai.some((l) => l.role === 'aire' || l.role === 'ligne')) continue;
          const trouve = chercher(essai, interdits, f, { enPlus: air, cout: couvert, auPlusJuste: 0 });
          // Le même texte, un cran plus petit : dès qu'il dégage un peu le meuble.
          if (!trouve || trouve.prix > moindre - (abrege(essai) ? 0.15 : 0.02)) continue;
          moindre = trouve.prix;
          pos = trouve.cand;
          retenues = essai;
          boite = trouve.box;
          echelle = f;
          place = true;
          posee = interdits === portesIci ? 'portes' : 'meubles';
          if (trouve.prix <= 0.02) break;
        }
      }
      const gardee: PlaceSue = sue ?? { textes: retenues, boite, echelle, pos, gene, posee, place, amples: new Map(), dehors: [] };
      placesSues.current.set(signature, gardee);
      /*
        ET SI LA PIÈCE EST TROP PETITE POUR LUI, IL SORT — avec un trait de
        rappel. Un WC d'un mètre, dessiné à quarante pixels le mètre, n'a pas
        la place d'un cartouche de deux lignes : on l'écrit à côté, sur le
        blanc du dehors, et un trait fin le relie à sa pièce.
      */
      if (!place && avecAire) {
        // Dehors, la place ne manque pas : son nom entier, s'il n'y barre rien de plus que l'abrégé.
        const sorties = [textes.slice(0, 2), dernier]
          .filter((v, i) => i > 0 || (v !== dernier && roomName !== ''))
          .map((compact) => {
            const box = emprise(compact);
            // Sorti, il dépend aussi des pièces et des noms posés avant lui : les mêmes, la même place.
            // Au-delà des sept mètres où il se cherche une place, un nom ne le gêne pas.
            const ici = mFeuille.toPx(part.labelAt);
            const loin = 7 * mFeuille.scale + 60 + box.w;
            const enVue = (b: Boite) => b.x < ici.x + loin && b.x + b.w > ici.x - loin && b.y < ici.y + loin && b.y + b.h > ici.y - loin;
            const deja = placesHors.filter(enVue);
            const sortis = nomsHors.filter((n) => enVue(boiteDePoints([n.de, n.a])) || enVue(n.boite));
            const voisinage = `${lesPieces}${JSON.stringify([box, deja, sortis])}`;
            const ligne = compact === dernier ? 0 : 1;
            if (gardee.dehors[ligne]?.voisinage !== voisinage) gardee.dehors[ligne] = { voisinage, place: horsDesPieces(part, box.w, box.h, deja, sortis) };
            return { compact, box, dehors: gardee.dehors[ligne].place };
          });
        const { compact, box, dehors } = sorties.reduce((m, s) => ((s.dehors?.defaut ?? 9) < (m.dehors?.defaut ?? 9) ? s : m));
        // Un trait à travers le bureau, jusque sur son nom ? Mieux vaut, chez
        // soi, passer sur le battant de sa porte.
        const chezElle = dehors?.traverse
          ? (gardee.malgreTout ??= essais
              .filter(([essai]) => essai.some((l) => l.role === 'aire' || l.role === 'ligne'))
              .map(([essai, f]) => ({ textes: essai, f, trouve: chercher(essai, [], f) }))
              .find((x) => x.trouve) ?? { textes: dernier, f: 1, trouve: null })
          : undefined;
        if (chezElle?.trouve) {
          pos = chezElle.trouve.cand;
          boite = chezElle.trouve.box;
          retenues = chezElle.textes;
          echelle = chezElle.f;
          place = true;
          posee = 'tout';
        } else if (dehors) {
          pos = dehors.pos;
          rappel = dehors.rappel;
          retenues = compact;
          boite = box;
          gene = false;
          place = true;
          posee = 'hors';
        }
      }
      if (!place && avecAire) {
        // Le dernier recours : au milieu, débordant s'il le faut — mais avec
        // sa surface.
        retenues = dernier;
        // En petit : en pleine taille, elle couvrait le nom de la voisine.
        echelle = RESSERRES[RESSERRES.length - 1];
        boite = emprise(retenues, echelle);
      }
      /*
        SES DEUX ÉCRITURES SE CHERCHENT ENSEMBLE. « SdE » redevient « Salle
        d'eau » quand le plan est assez grand, au MÊME point ; un nom sorti
        rentre chez lui. Le lâcher ne cherche rien : il choisit.
      */
      let ample = gardee.amples.get(posee);
      if (!gardee.amples.has(posee) && !pleinCadre && avecAire && roomName !== '' && (abrege(retenues) || posee === 'hors' || posee === 'force')) {
        // En toutes lettres sur une ligne, ou sur deux : « Salle / de bains » revient bien avant « Salle de bains ».
        const enDeux = variantes.find((v) => v.length > 2 && v[1].role === 'nom');
        const surUneLigne = retenues[0].role === 'ligne' ? [[{ t: `${roomName} · ${areaText}`, role: 'ligne' as const }]] : [];
        const ecritures = [textes.slice(0, 2), ...surUneLigne, ...(enDeux ? [enDeux] : [])];
        /** Accrochée par sa première ligne : le nom reste où il est, sa boîte descend sous lui. */
        const surLaLigne = posee === 'hors' || posee === 'force' ? undefined : auDessus(pos, monteeDuNom(retenues.length, k * echelle));
        for (let des = PAS_DES_COTES; des < 7 && !ample; des *= PAS_DES_COTES) {
          yield;
          const f = encreDuNom(des, 1) / des;
          for (const entier of ecritures) {
            const monte = monteeDuNom(entier.length, k);
            const chezElle = surLaLigne && auDessus(surLaLigne, -monte * f);
            // Ses lettres et trois points d'air : à tant par signe, « Cellier » se croyait deux fois plus large que lui.
            const trouve = chercher(entier, obstaclesIci, f, { autour: chezElle, auPlusJuste: 3 * f, places: chezElle && SUR_PLACE });
            if (!trouve) continue;
            const grand = emprise(entier);
            // Un cran plus loin que juste : les cotes de ses murs gardent leur place.
            const accroche = surLaLigne ?? auDessus(trouve.cand, monte * f);
            ample = { des: des * PAS_DES_COTES, nom: { pos: auDessus(accroche, -monte), accroche, montee: monte, textes: entier, wpx: grand.w, hpx: grand.h, echelle: 1, pose: 'libre' } };
            break;
          }
        }
      }
      gardee.amples.set(posee, ample);
      const q = mFeuille.toPx(pos);
      const occupe = { x: q.x - boite.w / 2, y: q.y - boite.h / 2, w: boite.w, h: boite.h };
      placesHors.push(occupe);
      if (rappel) {
        const de = mFeuille.toPx(rappel);
        nomsHors.push({ boite: occupe, de, a: auBordDe(occupe, de) });
      }
      if (abrege(retenues)) brefs.add(part.roomId);
      const montee = monteeDuNom(retenues.length, k * echelle);
      out.set(part.roomId, {
        pos,
        accroche: auDessus(pos, montee),
        montee,
        textes: retenues,
        wpx: boite.w,
        hpx: boite.h,
        echelle,
        pose: posee,
        ...(rappel ? { rappel } : {}),
        ...(ample ? { ample } : {}),
      });
    }
    // Au zoom aussi, une famille abrégée retrouve ses mots d'un seul coup.
    const abreges = new Map<string, string[]>();
    for (const part of parts) if (brefs.has(part.roomId)) abreges.set(famille(part), [...(abreges.get(famille(part)) ?? []), part.roomId]);
    for (const [nom, ids] of abreges) {
      if (ids.length < 2 || parts.some((part) => famille(part) === nom && out.has(part.roomId) && !brefs.has(part.roomId))) continue;
      const des = Math.max(...ids.map((id) => out.get(id)!.ample?.des ?? 0));
      for (const id of ids) {
        const { ample, ...car } = out.get(id)!;
        if (ample) out.set(id, { ...car, ample: { ...ample, des } });
      }
    }
    /*
      UNE PETITE PIÈCE NE S'ÉCRIT PAS PLUS GROS QU'UNE GRANDE — contrôle du
      30/12 : le séjour, resserré par ses meubles, s'écrivait plus petit que la
      chambre. Du plus vaste au plus petit, le corps ne remonte jamais.
    */
    let plafond = 1;
    for (const part of [...parts].sort((p, q) => (q.surface?.area ?? 0) - (p.surface?.area ?? 0))) {
      const e = out.get(part.roomId);
      if (!e || e.rappel) continue;
      if (e.echelle > plafond) {
        const r = plafond / e.echelle;
        out.set(part.roomId, { ...e, echelle: plafond, wpx: e.wpx * r, hpx: e.hpx * r, montee: e.montee * r, pos: auDessus(e.accroche, -e.montee * r) });
      }
      plafond = Math.max(0.85, Math.min(plafond, e.echelle));
    }
    return (nomsDAvant.current = garderLesMemes(out, nomsDAvant.current));
  }, [
    echelleImage, cadreDesNoms, rotMots, parts, partOf, facesPlan, roomById, objects, openings, pivots, ceiling, showCeiling,
    showFixtures, fixtures, walls, quads, dehorsDesMurs, lodDesNoms, showSurfaces, showMeasures, editable, mFeuille,
    cotesTotales, pastillesPosees, pleinCadre, corpsDesCotes, manquants, dessinsDesLampes,
  ]);
  /*
    LE PREMIER DESSIN NE FIGE PAS L'ÉCRAN — ranger les noms et monter mille deux
    cents traits d'un seul tenant, c'était un gel de 60 ms sur un T3, de 130 sur trente
    pièces, quatre fois plus sur un vieux téléphone. Les noms se rangent par tranches,
    puis le plan se monte en `startTransition`, que React coupe à la demande ; il paraît
    d'un coup, entier, noms à leur place. Ensuite, tout se refait d'un trait.
  */
  const nomsPrets = usePremierDessin(rangement, !!mFeuille && !pleinCadre);
  const nomsRanges = nomsPrets ?? SANS_NOMS;
  const mMots = nomsPrets && mFeuille;
  const amples = pleinCadre ? '' : [...nomsRanges].filter(([, car]) => nomEcrit(car, view.zoom) !== car).map(([id]) => id).join(' ');
  /** Les noms tels qu'on les lit. */
  const cartouches = useMemo(
    () => (amples ? new Map([...nomsRanges].map(([id, car]) => [id, nomEcrit(car, view.zoom)])) : nomsRanges),
    // Le zoom ne compte que lorsqu'un nom change d'écriture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nomsRanges, amples],
  );

  /**
   * OÙ S'ÉCRIT CHAQUE COTE, ET LAQUELLE ON SACRIFIE.
   *
   * Deux défauts relevés sur le chantier, une seule cause : personne ne
   * regardait où tombaient les chiffres.
   *
   * 1. **Elles se superposaient.** Sur un mur en dents de scie — des retours
   *    de vingt centimètres —, trois valeurs s'écrivaient au même endroit et
   *    formaient une tache grise. Un chiffre illisible est pire qu'un
   *    chiffre absent : absent, on va le chercher ; empilé, on croit
   *    l'avoir lu. Les grandes cotes passent donc d'abord, et ce qui
   *    viendrait les recouvrir renonce — la valeur reste au métré.
   *
   * 2. **Elles s'en allaient au zoom.** Une cote se pose au milieu de son
   *    mur ; zoomé sur un angle, ce milieu est à deux écrans de là. On
   *    croyait l'app incapable de coter de près, alors que c'est justement
   *    de près qu'on lit les cotes. Chaque valeur se recale donc au milieu
   *    de la PORTION VISIBLE de son mur.
   *
   * Les deux familles — la cote globale d'un mur et celles de ses tronçons —
   * s'arbitrent ENSEMBLE, mais seulement quand elles sont réellement à
   * l'écran : pendant la bascule du zoom, l'une s'efface tandis que l'autre
   * paraît, et une cote invisible ne doit pas voler la place d'une autre.
   */
  /*
    LES TRONÇONS SE COMPTENT DE NU À NU — enquête des chiffres : le premier
    et le dernier plein partaient de l'axe du mur d'angle (« 1,50 » à
    l'écran, « 1,43 » au PDF et au mètre). Mêmes bornes que la cote du mur.
  */
  /*
    LES MURS TELS QU'ON LES COTE — demande du patron (02/01/2027) : une pièce
    accolée coupait le mur de l'autre en deux chiffres. La façade se cote dehors,
    morceau par morceau, là où ça sert ; dedans, chaque pièce lit SON mur, d'un
    angle à l'autre, écrit de son côté.
  */
  const mursCotes = useMemo(() => {
    const out: MurCote[] = [];
    for (const w of walls) {
      const [p, q] = ([1, -1] as const).map((cote) => {
        const e = parts.length > 0 ? murEntier(walls, parts, w.id, pieceEnFace(w, cote, parts)?.roomId ?? '-') : null;
        return e && e.cote === cote && e.piece ? e : null;
      });
      const longs = [p, q].filter((e): e is MurEntier => !!e && e.ids.length > 1);
      const dehors = !!dehorsDesMurs.get(w.id);
      // Une façade que rien ne coupe, ni dehors ni dedans : un trait de trop dans le relevé, pas deux murs.
      const uneFacade = dehors && longs.length === 1 && longs[0].ids.every((id) => dehorsDesMurs.get(id)) ? longs[0] : null;
      if (uneFacade) {
        if (!out.some((m) => memeMur(m.e, uneFacade))) out.push({ cle: `${w.id}@${uneFacade.piece}`, w: uneFacade.mur, e: uneFacade, cote: 0 });
        continue;
      }
      // Entier d'un côté, bout d'un plus long de l'autre : sa cote reste du côté où elle est vraie.
      const seule = !dehors && longs.length === 1 && p && q ? (longs[0] === p ? -1 : 1) : 0;
      if (dehors || longs.length < 2) out.push({ cle: w.id, w, e: null, cote: seule });
      if (dehors) continue;
      for (const e of longs) if (!out.some((m) => memeMur(m.e, e))) out.push({ cle: `${w.id}@${e.piece}`, w: e.mur, e, cote: e.cote });
    }
    return out;
  }, [walls, parts, dehorsDesMurs]);
  const runsAuNu = useMemo(
    () =>
      new Map(
        mursCotes.map(({ cle, w, e }) => [cle, e ? pansDuMur(walls, e, openings, parts, !pleinCadre) : wallRunsAuNu(walls, w, openings, parts, !pleinCadre)]),
      ),
    [mursCotes, walls, openings, parts, pleinCadre],
  );
  /** Le seul côté où un refend se lit, quand ses deux faces n'ont pas la même longueur (voir `coteDuRefend`). */
  const sensDesRefends = useMemo(
    () =>
      new Map(
        mursCotes.flatMap(({ cle, w, e, cote }) => [
          [cle, cote || (e ? 0 : coteDuRefend(walls, w, parts))] as const,
          ...(runsAuNu.get(cle) ?? []).map((run, ri) => [cleDuTroncon(cle, ri), cote || (e ? 0 : coteDuRefend(walls, w, parts, run.t0, run.t1))] as const),
        ]),
      ),
    [mursCotes, walls, parts, runsAuNu],
  );
  /*
    OÙ SE LIT CHAQUE COTE LE LONG DE SON MUR (0 à 1) — au milieu tant qu'on le
    voit, au milieu de ce qui dépasse sinon. Une cote dont le milieu est à
    l'écran ne bouge donc pas quand on glisse le plan, et un mur sorti de
    l'écran garde la sienne : elle est déjà là quand il revient.

    La liste ne change que si une place change : glisser un plan coté ne refait
    pas son arbitrage.
  */
  const milieuxDuMoment = useMemo(() => {
    const out: Record<string, number> = {};
    if (!showMeasures || !mapping || layout.w === 0) return out;
    const noter = (cle: string, w: WallSeg, t0: number, t1: number) => {
      const au = (t: number) => mapping.toPx({ x: w.a.x + (w.b.x - w.a.x) * t, z: w.a.z + (w.b.z - w.a.z) * t });
      const m = au((t0 + t1) / 2);
      // À cheval sur le bord, elle reste chez elle : le lâcher l'en arrachait
      // de 39 pt alors qu'on en lisait encore la moitié sous le doigt.
      const hors = Math.max(-m.x, m.x - layout.w, -m.y, m.y - layout.h);
      if (hors <= MARGE_DE_COTE) return;
      const a = au(t0);
      const b = au(t1);
      const v = milieuVisible(a, b, layout);
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      if (v && l > 1) out[cle] = Math.round((t0 + ((t1 - t0) * Math.hypot(v.x - a.x, v.y - a.y)) / l) * 1000) / 1000;
    };
    for (const { cle, w } of mursCotes) {
      if (detail === 0 || dehorsDesMurs.get(w.id)) noter(cle, w, 0, 1);
      if (detail === 1) (runsAuNu.get(cle) ?? []).forEach((run, ri) => noter(cleDuTroncon(cle, ri), w, run.t0, run.t1));
    }
    return out;
  }, [showMeasures, mapping, layout, mursCotes, detail, runsAuNu, dehorsDesMurs]);
  const cleDesMilieux = JSON.stringify(milieuxDuMoment);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const milieux = useMemo(() => milieuxDuMoment, [cleDesMilieux]);
  /**
   * LES CANDIDATS : pour chaque cote, ses places de la meilleure à la moins
   * bonne, sur la feuille `m`. `milieux` : celles qu'on glisse au milieu de ce
   * qu'on voit de leur mur ; on ne rend alors qu'elles.
   */
  const candidatsDesCotes = useCallback((m: EffMapping, detail: 0 | 1, milieux?: Record<string, number>) => {
    const milieuDe = (cle: string, a: { x: number; y: number }, b: { x: number; y: number }, t0: number, t1: number) => {
      const t = milieux?.[cle] ?? (t0 + t1) / 2;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    };
    const items: EtiquetteMobile[] = [];
    const demandee = (cle: string) => !milieux || cle in milieux;
    const bodyPx = WALL_T * m.scale;
    /** Les murs tels qu'on les voit : une cote n'écrit sa plaque sur aucun autre que le sien. */
    const noirs = walls.map((w) => ({ id: w.id, q: quadsNoirs.get(w.id) })).flatMap(({ id, q }) => (q ? [{ id, coins: [q.a1, q.b1, q.b2, q.a2].map((p) => m.toPx(p)) }] : []));
    const horsDesMurs = (places: Place[], ids: readonly string[], lePx: number, corps: number, angle: number) =>
      places.filter((p) => !noirs.some((n) => !ids.includes(n.id) && plaqueSurLeMur(p, lePx, corps, angle, n.coins)));
    for (const { cle: sienne, w, e: entier } of mursCotes) {
      const siens = entier?.ids ?? [w.id];
      const a = m.toPx(w.a);
      const b = m.toPx(w.b);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const norm = Math.hypot(dx, dy) || 1;
      const { angle, n } = lectureDuTrait(a, b, m.tour);
      const leLong = { x: dx / norm, y: dy / norm };
      /*
        DE QUEL CÔTÉ, ET À QUELLE DISTANCE — revue des six testeurs (capture
        clair-11) : « 2,93 m » écrit sur les WC, « 4,93 m » sur le trait des
        fenêtres.

        Le côté préféré était « le haut de l'écran », quel que soit le mur :
        la cote d'une façade sud tombait DANS la pièce, sur ses meubles. Une
        façade se cote maintenant du côté du DEHORS (`cotesExterieurs`), où
        rien ne l'encombre ; un refend garde le haut de l'écran.

        Et la distance se compte depuis la FACE réelle du mur, surépaisseur
        de façade comprise (`facesDesMurs`, `SUREPAISSEUR_FACADE`) — plus
        depuis une demi-épaisseur théorique : le chiffre se posait sur la
        maçonnerie et sur les dormants des fenêtres qu'elle loge.
      */
      const L = segLength(w) || 1;
      const perpW = { x: -(w.b.z - w.a.z) / L, z: (w.b.x - w.a.x) / L };
      const milW = { x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 };
      const p0 = m.toPx(milW);
      const p1 = m.toPx({ x: milW.x + perpW.x, z: milW.z + perpW.z });
      const lp = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1;
      const perpS = { x: (p1.x - p0.x) / lp, y: (p1.y - p0.y) / lp };
      const ext = entier && !siens.every((id) => dehorsDesMurs.get(id)) ? undefined : dehorsDesMurs.get(w.id);
      const premier = ext ? { x: perpS.x * ext, y: perpS.y * ext } : n;
      const cotes = [premier, { x: -premier.x, y: -premier.y }];
      const demi = facesPlan.get(w.id) ?? { plus: epaisseurDe(w) / 2, moins: epaisseurDe(w) / 2 };
      /** Du trait à la face du côté `sens` (écran), en pixels. */
      const face = (sens: { x: number; y: number }) => {
        const s = sens.x * perpS.x + sens.y * perpS.y >= 0 ? 1 : -1;
        return ((s > 0 ? demi.plus : demi.moins) + (ext === s ? SUREPAISSEUR_FACADE + voletsACoter.recul : 0)) * m.scale;
      };
      /*
        LES PLACES, DE LA MEILLEURE À LA MOINS BONNE : contre le mur et
        glissées le long de lui, puis DÉCALÉES d'un ou deux crans avec un
        trait d'attache. Une façade se décale au-dehors et jamais dans la
        pièce ; un refend essaie ses deux côtés avant de se décaler.
      */
      const placesDe = (
        mil: { x: number; y: number },
        ecart: number,
        glisses: number[],
        longueurPx: number,
        decales: number,
        cle: string,
        // La part de l'écart qui grandit avec le plan : elle va avec l'accroche, pas avec l'encre.
        duPlan = 0,
      ): Place[] => {
        const nomme = (sens: { x: number; y: number }) => (sens.x * perpS.x + sens.y * perpS.y >= 0 ? '+' : '-');
        const pres = (sens: { x: number; y: number }) =>
          glisses.map((d) => ({
            nom: `${nomme(sens)}${d}`,
            x: mil.x + sens.x * (face(sens) + ecart) + leLong.x * d * longueurPx,
            y: mil.y + sens.y * (face(sens) + ecart) + leLong.y * d * longueurPx,
            pied: {
              x: mil.x + sens.x * (face(sens) + duPlan) + leLong.x * d * longueurPx,
              y: mil.y + sens.y * (face(sens) + duPlan) + leLong.y * d * longueurPx,
            },
          }));
        const loin = (sens: { x: number; y: number }) =>
          Array.from({ length: decales }, (_, k) => ({
            nom: `${nomme(sens)}loin${k}`,
            x: mil.x + sens.x * (face(sens) + ecart + 13 * (k + 1)),
            y: mil.y + sens.y * (face(sens) + ecart + 13 * (k + 1)),
            attache: { x: mil.x + sens.x * face(sens), y: mil.y + sens.y * face(sens) },
          }));
        const seul = sensDesRefends.get(cle);
        if (seul) {
          const la = { x: perpS.x * seul, y: perpS.y * seul };
          return [...pres(la), ...loin(la)];
        }
        return ext
          ? [...pres(cotes[0]), ...loin(cotes[0]), ...pres(cotes[1])]
          : [...pres(cotes[0]), ...pres(cotes[1]), ...loin(cotes[0]), ...loin(cotes[1])];
      };
      /*
        AU REPOS, LES FAÇADES SEULES — images de référence du patron : les cotes
        se lisent dehors, la pièce porte ses dimensions sous son nom. Les
        refends reviennent en édition, et tous les pleins dès qu'on approche.
      */
      /*
        DE PRÈS, LA LONGUEUR ENTIÈRE RESTE — « au zoom, la longueur totale
        disparaît au profit du détail » (30/12/2026). Le détail s'écrit contre
        la façade, l'entière passe au rang d'après, comme sur un plan
        d'architecte. Une façade d'un seul tenant garde sa cote : il n'y a pas
        de détail à lire.
      */
      const tenants = runsAuNu.get(sienne)?.length ?? 0;
      if (demandee(sienne) && (detail === 0 ? editable || ext || rooms.length < 2 : ext)) {
        const mil = milieuDe(sienne, a, b, 0, 1);
        const longueur = entier ? longueurDuMur(walls, entier, parts) : longueurCotee(walls, w, parts);
        const texte = `${longueur.toFixed(2)} m`.replace('.', ',');
        const lePx = texte.length * corpsDesCotes.mur * 0.55;
        if (petiteCoteLisible(longueur, norm, lePx)) {
          /*
            ELLE PEUT GLISSER LE LONG DE SON MUR — relevé du patron : « le
            placement intelligent des cotes SUR TOUTE LONGUEUR ».

            Elle se posait au milieu, un point et pas deux : quand ce point
            était pris, elle n'avait qu'un recours, disparaître. Or une cote
            glisse le long de ce qu'elle mesure sans rien perdre — elle reste
            sur le même mur, elle dit la même chose. C'est ce que fait un
            dessinateur, et c'est ce que fait déjà le dossier imprimé.

            Une PETITE cote, elle, ne glisse ni ne se décale : loin de son
            bout de mur, on ne saurait plus ce qu'elle mesure.
          */
          const petite = longueur < PETITE_COTE;
          // Dans la pièce, elle glisse entre les deux murs du bout, sans mordre dessus.
          const libre = ext ? Infinity : norm / 2 - (WALL_T / 2) * m.scale - lePx / 2 - 4;
          const pas = [0, 0.18, -0.18, 0.34, -0.34].filter((f) => f === 0 || Math.abs(f) * norm <= libre);
          // Au second rang, c'est là ou nulle part : poussée plus loin, elle passait derrière la cote totale.
          const auRang = detail === 1 && tenants > 1;
          const places = auRang
            ? placesDe(mil, 9 + RANG_DES_COTES + 2, pas, norm, 0, sienne).filter((p) => (p.x - mil.x) * premier.x + (p.y - mil.y) * premier.y > 0)
            : placesDe(mil, 9, petite ? [0] : pas, norm, petite ? 0 : 2, sienne);
          items.push({
            id: `w:${sienne}`,
            places: horsDesMurs(places, siens, lePx, corpsDesCotes.mur, angle),
            taille: encombrement(texte, corpsDesCotes.mur, angle),
            // La longueur du mur départage : c'est la grande cote qu'on lit.
            poids: 1000 + longueur,
          });
        }
      }
      if (detail === 1 && !(ext && tenants < 2)) {
        (runsAuNu.get(sienne) ?? []).forEach((run, ri) => {
          // Vingt-deux points d'axe à axe : dix-neuf de nu à nu, la largeur du chiffre.
          if ((run.t1 - run.t0) * norm < (pleinCadre ? 26 : 19)) return;
          // Le tronçon a ses propres bouts : c'est SA portion visible qui
          // compte, pas celle du mur entier.
          const cle = cleDuTroncon(sienne, ri);
          if (!demandee(cle)) return;
          const mil = milieuDe(cle, a, b, run.t0, run.t1);
          const texte = run.length.toFixed(2).replace('.', ',');
          const longueurPx = (run.t1 - run.t0) * norm;
          if (!petiteCoteLisible(run.length, longueurPx, texte.length * corpsDesCotes.troncon * 0.55)) return;
          /*
            UN TRONÇON GLISSE MOINS LOIN QU'UN MUR : il est plus court, et
            une cote poussée à son bout ne dit plus de quel morceau elle
            parle. Un peu plus d'un quart de sa longueur de chaque côté, pas
            davantage — et l'autre côté du mur en dernier recours, comme pour
            les murs entiers.

            Mesuré : à trois places seulement, un « 0,90 » de menuiserie ne
            trouvait plus où aller sur le plan de référence et renonçait. Un
            chiffre absent vaut mieux qu'un chiffre illisible, mais un chiffre
            LISIBLE vaut mieux que les deux.
          */
          const petite = run.length < PETITE_COTE;
          const places = placesDe(
            mil,
            // Une façade se lit sur une ligne : ses morceaux à la hauteur de ses murs entiers.
            ext ? 9 : bodyPx / 2 + 9,
            petite ? [0] : [0, 0.14, -0.14, 0.28, -0.28],
            longueurPx,
            petite ? 0 : 1,
            cle,
            ext ? 0 : bodyPx / 2,
          );
          items.push({
            id: `r:${cle}`,
            places: horsDesMurs(places, siens, texte.length * corpsDesCotes.troncon * 0.55, corpsDesCotes.troncon, angle),
            taille: encombrement(texte, corpsDesCotes.troncon, angle),
            poids: run.length,
          });
        });
      }
    }
    /*
      L'ARBITRAGE NE SE FAIT PLUS ICI — il se fait plus bas, sur TOUT.

      Ce mémo ne connaît que les murs. Il rendait donc son verdict entre
      cotes de mur, et les écarts d'une ligne de spots s'écrivaient de leur
      côté sans regarder personne : deux arbitres qui ne se parlaient pas.
      Mesuré sur le plan de référence à seize cadrages, 28 chevauchements sur
      478 étiquettes.

      Il rend maintenant ses CANDIDATS. Voir `rangerLesCotes`.
    */
    return items;
  }, [walls, mursCotes, quadsNoirs, dehorsDesMurs, facesPlan, parts, runsAuNu, sensDesRefends, editable, rooms.length, corpsDesCotes, voletsACoter, pleinCadre]);

  /**
   * TOUTES LES ÉTIQUETTES DU PLAN, ARBITRÉES ENSEMBLE.
   *
   * Relevé du patron : « fais un tour pour le placement intelligent des cotes
   * sur toute longueur. Il faut absolument pas que 2 cotes se touchent ou
   * qu'un élément vienne entraver la lecture d'une cote. »
   *
   * LE PLAN AVAIT DEUX ARBITRES QUI NE SE PARLAIENT PAS. `candidatsDesCotes` ne
   * connaît que les murs — il tranchait donc entre cotes de mur, et rien
   * d'autre. Les écarts d'une ligne de spots vivaient dans le calque du
   * plafond et s'écrivaient sans regarder personne. Le cartouche d'une pièce,
   * lui, esquivait les meubles et les spots, mais pas les cotes.
   *
   * Mesuré avant correction, sur le plan de référence à seize cadrages :
   * **28 chevauchements sur 478 étiquettes**. Trois familles, et toujours
   * entre deux systèmes différents : cote de mur contre cartouche (18 fois),
   * cote de mur contre écart de plafond (12), écart contre cartouche (4).
   *
   * UN SEUL ARBITRE, DONC, ET IL PASSE APRÈS LES PIÈCES : c'est ici qu'on
   * connaît enfin le plafond (`ceiling`), la trame (`frame`) et le découpage
   * en pièces (`partOf`). Les écarts entrent dans la même balance que les
   * cotes de mur, avec le poids que leur donne le métier — voir
   * `POIDS_ECART`.
   *
   * ET L'ON GARDE LES BOÎTES, pas seulement les gagnantes : le cartouche de
   * la pièce s'en sert plus bas pour se ranger ailleurs. Une mesure ne bouge
   * pas, un nom de pièce si — c'est déjà la règle du dossier imprimé.
   */
  /*
    CHAQUE COTE SE RANGE UNE FOIS, ELLE AUSSI. Le plan s'ouvre avec les siennes.
    Agrandi, il a de la place pour d'autres : elles s'AJOUTENT entre celles qui
    y sont, sans en déplacer une seule. Des étapes fixes, donc le même plan au
    même zoom, à l'aller comme au retour ; chacune se calcule une fois.
  */
  const rangerLesCotes = useCallback((zoom: number, detail: 0 | 1, dejaLa: Map<string, Place>, milieux?: Record<string, number>): CotesRangees => {
    const encre = pleinCadre ? 1 : encreDuPlan(zoom, ENCRE_MAX_DES_COTES);
    const m = cadrerLaFeuille(zoom / encre, rotMots);
    if (!showMeasures || !mMots || !m || layout.w === 0) return { m, poses: new Map(), ecarts: SANS_ECARTS, tailles: new Map(), prises: [] };
    const ecarts =
      showCeiling && ceiling
        ? etiquettesDesEcarts(ceiling, partOf, walls, frame, m.toPx)
        : SANS_ECARTS;
    const items: EtiquetteMobile[] = [
      ...candidatsDesCotes(m, detail, milieux),
      ...(milieux ? [] : ecarts).map((e) => ({
        id: e.id,
        /*
          UN ÉCART DE PLAFOND GLISSE PERPENDICULAIREMENT, pas le long de son
          trait : le long, il quitterait le segment qu'il mesure et l'on ne
          saurait plus de quel intervalle il parle. À côté, il reste en face.
        */
        places: [0, 11, -11, 22, -22].map((k) => {
          const ux = e.b.x - e.a.x;
          const uy = e.b.y - e.a.y;
          const l = Math.hypot(ux, uy) || 1;
          return { x: e.at.x - (uy / l) * k, y: e.at.y + (ux / l) * k, pied: e.at };
        }),
        taille: e.taille,
        poids: POIDS_ECART + e.valeur,
      })),
    ];
    /*
      LES CARTOUCHES SONT DÉJÀ POSÉS : ils ne bougeront plus, et les cotes se
      rangent autour. C'est la règle du dossier imprimé — « le cartouche évite
      les sigles, la cote évite les deux ».
    */
    const prises: Boite[] = [...nomsRanges.values()].map((range) => {
      const car = pleinCadre ? range : nomEcrit(range, zoom);
      const k = pleinCadre ? 1 : encreDuNom(zoom, car.echelle) / encre;
      const q = milieuDuNom(car, m, k);
      /*
        SES LETTRES, PAS SA MARGE : sur trente bureaux, celle de « Bureau 13 »
        dépassait sa façade et chassait la cote du dehors au-delà de la cote
        totale (31/12/2026).
      */
      // En édition, sa pièce choisie, il porte un cadre bleu (`AIR_DU_CADRE`) : la cote reste hors du cadre.
      const large = pleinCadre ? car.wpx : Math.min(car.wpx, Math.max(...lignesDuNom(car, 1, true).lignes.map((l, i) => largeurDuMot(car.textes[i].t) * l.corps)) + (editable ? AIR_DU_CADRE + 2 : 6));
      const haut = pleinCadre || editable ? car.hpx : car.hpx - 6 * car.echelle;
      return { x: q.x - (large * k) / 2, y: q.y - (haut * k) / 2, w: large * k, h: haut * k };
    });
    /*
      LES MEUBLES ET LES MENUISERIES RÉSERVENT LEUR PLACE — revue des six
      testeurs (capture clair-11) : « 3,60 m » en travers du canapé,
      « 2,93 m » sur les WC et le lavabo, « 4,93 m » et « 3,00 m » sur le
      trait des fenêtres. L'arbitre ne connaissait que les étiquettes ; une
      cote se posait sur tout le reste. Un tapis, lui, est sous les meubles :
      on écrit dessus comme sur le sol.
    */
    const encombrants: Boite[] = [];
    for (const o of objects) {
      if (o.category === 'tapis') continue;
      const f = footprintOf(o, partOf, facesPlan);
      const u = { x: (Math.cos(f.yaw) * f.width) / 2, z: (Math.sin(f.yaw) * f.width) / 2 };
      const v = { x: (-Math.sin(f.yaw) * f.depth) / 2, z: (Math.cos(f.yaw) * f.depth) / 2 };
      encombrants.push(
        boiteDePoints(
          [
            [1, 1],
            [1, -1],
            [-1, -1],
            [-1, 1],
          ].map(([i, j]) => m.toPx({ x: f.cx + u.x * i + v.x * j, z: f.cz + u.z * i + v.z * j })),
        ),
      );
    }
    for (const o of openings) {
      const baie = baieDuPoche.get(o.id);
      // La baie dans toute l'épaisseur de son mur, façade comprise.
      const coins = baie
        ? [baie.a, baie.b].flatMap((p) => [
            { x: p.x + baie.n.x * baie.plus, z: p.z + baie.n.z * baie.plus },
            { x: p.x - baie.n.x * baie.moins, z: p.z - baie.n.z * baie.moins },
          ])
        : [o.a, o.b];
      encombrants.push(boiteDePoints(coins.map((p) => m.toPx(p))));
    }
    // Et le quart de cercle de chaque battant, du côté où il s'ouvre.
    for (const coins of battantsDuPlan(openings, partOf)) {
      encombrants.push(boiteDePoints(coins.map((p) => m.toPx(p))));
    }
    // Les lampes d'un particulier : une cote se range à côté, jamais dessus.
    for (const b of dessinsDesLampes.flatMap(boiteDeLaLampe)) {
      encombrants.push(boiteDePoints([[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => m.toPx({ x: b.x + b.rx * i, z: b.z + b.rz * j }))));
    }
    for (const pts of voletsACoter.equerre) encombrants.push(boiteDePoints(pts.map((p) => m.toPx(p))));
    // Notes et mesures, à la taille des noms, autour de leur milieu.
    const kNotes = pleinCadre ? 1 : encreDuNom(zoom, 1) / encre;
    for (const b of pastillesPosees) {
      const q = m.toPx(mMots.toMeters({ x: b.x + b.w / 2, y: b.y + b.h / 2 }));
      encombrants.push({ x: q.x - (b.w * kNotes) / 2, y: q.y - (b.h * kNotes) / 2, w: b.w * kNotes, h: b.h * kNotes });
    }
    const totales = cotesTotales.map((t) => [t.a, t.b].map((p) => m.toPx(mMots.toMeters(p))));
    for (const [i, [a, b]] of totales.entries()) {
      encombrants.push(boiteDePoints([a, b]));
      if (pleinCadre) continue;
      const mot = encombrement(`${cotesTotales[i].longueur.toFixed(2)} m`, corpsDesCotes.totale, lectureDuTrait(a, b, m.tour).angle);
      encombrants.push(autourDe({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, mot));
    }
    // Le détail reste en deçà de la cote totale : au-delà, il se lit comme une autre mesure.
    if (!pleinCadre) {
      for (const e of items) e.places = e.places.filter((p) => !totales.some(([a, b]) => croisee(p.attache ?? p.pied ?? p, p, a, b)));
    }
    const tailles = new Map(items.map((e) => [e.id, e.taille]));
    const poses = new Map([...dejaLa].filter(([id]) => tailles.has(id)));
    const boites = [...poses].map(([id, p]) => autourDe(porterLaPlace(p, mMots, m), tailles.get(id)!));
    // Trois points de jeu : deux plaques ne se touchent pas (captures du simulateur).
    const trouvees = placerEtiquettes(items.filter((e) => !poses.has(e.id)), [...prises, ...boites], 3, encombrants);
    for (const [id, p] of trouvees) poses.set(id, porterLaPlace(p, m, mMots));
    return { m, poses, ecarts: ecarts.length ? ecarts.filter((e) => poses.has(e.id)) : SANS_ECARTS, tailles, prises };
    // `cadrerLaFeuille` ne dépend que de `baseMapping` et du centre, que `mMots` suit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    candidatsDesCotes, nomsRanges, objects, openings, baieDuPoche, voletsACoter, facesPlan, ceiling, showCeiling, partOf, walls, frame, mMots,
    rotMots, layout.w, showMeasures, pastillesPosees, cotesTotales, pleinCadre, corpsDesCotes, dessinsDesLampes, editable,
  ]);
  /** Les étapes, chacune rangée à sa première visite, sur la précédente. */
  const etapesDesCotes = useMemo(() => {
    const faites = new Map<string, CotesRangees>();
    /** L'étape où l'on est, et la première de chaque famille. */
    const rang = (zoom: number) => Math.max(0, Math.floor(Math.log(zoom) / Math.log(PAS_DES_COTES) + 1e-6));
    const premier = rang(SEUIL_GLOBALES / (baseMapping?.scale ?? SEUIL_GLOBALES));
    const ranger = (detail: 0 | 1, k: number): CotesRangees => {
      const cle = `${detail}|${k}`;
      let e = faites.get(cle);
      if (!e) {
        // De près, l'entière d'une façade percée change de rang : elle seule se repose.
        const auRang = ([id]: [string, Place]) => !id.startsWith('w:') || (runsAuNu.get(id.slice(2))?.length ?? 0) < 2;
        const avant = detail && k <= premier ? new Map([...ranger(0, 0).poses].filter(auRang)) : k > 0 ? ranger(detail, k - 1).poses : SANS_PLACES;
        faites.set(cle, (e = rangerLesCotes(PAS_DES_COTES ** k, detail, avant)));
      }
      return e;
    };
    return { ranger, rang, premier };
  }, [rangerLesCotes, baseMapping, runsAuNu]);
  const rangDesCotes = etapesDesCotes.rang(view.zoom);
  const cotesPosees = useMemo(
    () => (pleinCadre ? rangerLesCotes(view.zoom, detail, SANS_PLACES) : etapesDesCotes.ranger(detail, rangDesCotes)),
    [pleinCadre, rangerLesCotes, view.zoom, detail, etapesDesCotes, rangDesCotes],
  );
  // Les étapes suivantes se préparent au repos : le lâcher qui les montre n'a plus qu'à les écrire.
  useEffect(() => {
    if (pleinCadre || !showMeasures) return;
    const suite = [() => etapesDesCotes.ranger(detail, rangDesCotes + 1), () => etapesDesCotes.ranger(1, etapesDesCotes.premier)];
    let m = setTimeout(function preparer() {
      suite.shift()?.();
      if (suite.length) m = setTimeout(preparer, 60);
    }, 500);
    return () => clearTimeout(m);
  }, [etapesDesCotes, detail, rangDesCotes, pleinCadre, showMeasures]);
  /** Et celles dont le mur sort de l'écran : elles seules se recalent, au milieu de ce qu'on en voit. */
  const cotesArbitrees = useMemo(() => {
    const recalees = Object.keys(milieux).map((cle) => `${cle.includes(TRONCON) ? 'r' : 'w'}:${cle}`);
    if (!recalees.length || !mMots) return cotesPosees;
    const reste = new Map([...cotesPosees.poses].filter(([id]) => !recalees.includes(id)));
    const { m, tailles, prises } = cotesPosees;
    if (!m) return cotesPosees;
    const items = candidatsDesCotes(m, detail, milieux);
    const autour = [...reste].map(([id, p]) => autourDe(porterLaPlace(p, mMots, m), tailles.get(id)!));
    const trouvees = placerEtiquettes(items, [...prises, ...autour], 3);
    const poses = new Map(reste);
    for (const [id, p] of trouvees) poses.set(id, porterLaPlace(p, m, mMots));
    return { ...cotesPosees, poses };
  }, [cotesPosees, milieux, detail, mMots, candidatsDesCotes]);
  const posesDAvant = useRef(SANS_PLACES);
  const posesDesCotes = useMemo(() => (posesDAvant.current = garderLesMemes(cotesArbitrees.poses, posesDAvant.current)), [cotesArbitrees]);
  const ecartsDesCotes = cotesArbitrees.ecarts;

  const matieres = useMemo(() => matieresDesSols(rooms), [rooms]);
  /**
   * LES TRAITS DU SOL, attachés au logement : ils tournent et s'agrandissent
   * avec ses murs (voir `geometry/traitsDuSol`). Une lame fait vingt
   * centimètres, et huit points au moins au plan ouvert ; le semis, seize.
   */
  const tourDuSol = rotTraits - rotDOuverture.current;
  const trameDuSol = useMemo(() => {
    if (!mTraits || !baseMapping) return null;
    const k = mTraits.scale / baseMapping.scale;
    return { lame: Math.max(8, 0.2 * baseMapping.scale) * k, semis: 16 * k, origine: mTraits.toPx({ x: 0, z: 0 }), sens: Math.PI / 2 + tourDuSol };
  }, [mTraits, baseMapping, tourDuSol]);

  /*
    LES POSES SE VOIENT NAÎTRE — voir `Vivant`. Une pièce ajoutée, un
    meuble posé, une menuiserie percée : chacun salue d'une ondée, à sa
    taille. Rouvrir un dossier ne fait naître personne.
  */
  // Des listes stables : la mémoire des naissances ne se recompare qu'à un changement.
  const idsDesPieces = useMemo(() => rooms.map((r) => r.id), [rooms]);
  const idsDesMeubles = useMemo(() => objects.map((o) => o.id), [objects]);
  const idsDesBaies = useMemo(() => openings.map((o) => o.id), [openings]);
  const piecesNees = useNaissances(idsDesPieces);
  const meublesNes = useNaissances(idsDesMeubles);
  const menuiseriesNees = useNaissances(idsDesBaies);

  /*
    LE VISEUR — de quoi lâcher un meuble du catalogue à l'endroit du doigt.

    Il se publie UNE SEULE FOIS et lit le cadrage courant dans une
    référence. Le republier à chaque changement de cadrage voudrait dire un
    rappel par image pendant qu'on promène le plan, pour une valeur dont
    personne ne se sert entre deux gestes.
  */
  const cadrageVif = useRef(mapping);
  cadrageVif.current = mapping;
  const viseur = useMemo<ViseurPlan>(
    () => ({
      mesurer: (rendu) => {
        const vue = hote.current;
        if (!vue || typeof vue.measureInWindow !== 'function') {
          rendu(null);
          return;
        }
        vue.measureInWindow((x, y, w, h) => rendu({ x, y, w, h }));
      },
      viser: (page, cadre) => {
        const m = cadrageVif.current;
        if (!m) return null;
        const local = dansLeCadre(page, cadre);
        return local ? m.toMeters(local) : null;
      },
      cadrage: () => {
        const m = mappingRef.current;
        return m ? { echelle: m.scale, rot: viewRef.current.rot, toPx: m.toPx } : null;
      },
      tenu: () => {
        const b = objBox.current;
        return b && { haut: b.y - b.hh, bas: b.y + b.hh, cadre: layoutRef.current.h };
      },
    }),
    [],
  );
  useEffect(() => {
    onViseur?.(viseur);
    return () => onViseur?.(null);
  }, [onViseur, viseur]);

  /*
    PLUSIEURS CHOSES SOUS LE DOIGT : ON DEMANDE — relevé du patron : « si
    plusieurs éléments sur le même emplacement au clic, on demande la
    sélection ». Le dessin donnait la main à ce qui était peint par-dessus :
    le point lumineux au-dessus de la table, le ruban le long du mur où
    sont les prises. Au toucher, on cherche tout ce qui se choisit à cet
    endroit — chaque chose avec la cible qu'elle a au dessin —, et s'il y en
    a plus d'une, une carte les nomme près du doigt. Une seule : rien ne
    change, elle est prise.
  */
  /*
    LE VIDE D'UNE BAIE APPARTIENT À LA BAIE — relevé du patron : « lors du clic
    sur un ouvrant de porte sur le plan 2D (partie sans mur entre deux murs),
    ça sélectionne le mur et pas la porte ». La tolérance du mur déborde sur
    le vide de la baie, et le mur se peint par-dessus elle : avant de choisir
    le mur, on regarde si le doigt est tombé dans une baie.
  */
  const baieSousLeDoigt = (): string | null => {
    const p = dernierToucher.current;
    if (!p || !mapping || !editable || !onSelectOpening) return null;
    let sienne: { id: string; ecart: number } | null = null;
    for (const o of openings) {
      const { ecart, portee } = ecartDeLaBaie(o, p);
      if (ecart <= portee && ecart < (sienne?.ecart ?? Infinity)) sienne = { id: o.id, ecart };
    }
    // Le mur reste choisissable juste à côté d'une fenêtre : le plus proche du doigt des deux.
    return sienne && sienne.ecart <= ecartDuMur(p) ? sienne.id : null;
  };
  /** Dans l'épaisseur d'une façade percée, loin de toute maçonnerie, le halo du mur passe encore : c'est la fenêtre qu'on vise. */
  const baieDuVide = (): string | null => {
    const p = dernierToucher.current;
    if (!p || !mapping || !onSelectOpening || ecartDuMur(p) <= DEMI_DOIGT) return null;
    const [o] = openings.map((x) => ({ id: x.id, ecart: ecartDeLaBaie(x, p).ecart })).sort((a, b) => a.ecart - b.ecart);
    return o && o.ecart <= DEMI_DOIGT ? o.id : null;
  };
  /** Le mur dont la maçonnerie est la plus proche du doigt. */
  /** Le mur le plus près du doigt. `sinon` : à égalité, et tant que le doigt est bien près de lui, celui dont la cible a répondu. */
  const murAuDoigt = (p: { x: number; y: number }, sinon?: string): string | null => {
    if (!mapping) return null;
    const loin = (w: WallSeg) => {
      const q = quads.get(w.id);
      return q ? ecartALaSurface(p, [[q.a1, q.b1, q.b2, q.a2].map(mapping.toPx)]) : ecartAuTrait(p, [w.a, w.b].map(mapping.toPx));
    };
    const defaut = sinon ? walls.find((w) => w.id === sinon) : undefined;
    let sien: { id: string; ecart: number } | null = defaut ? { id: defaut.id, ecart: loin(defaut) } : null;
    // VoiceOver choisit sans poser le doigt : le dernier appui n'est pas le sien.
    if (sien && sien.ecart > 20) return sien.id;
    for (const w of walls) {
      const ecart = loin(w);
      if (ecart < (sien?.ecart ?? Infinity)) sien = { id: w.id, ecart };
    }
    return sien?.id ?? null;
  };
  /** Du doigt à la maçonnerie dessinée, en points : ses baies y sont de vrais trous. */
  const ecartDuMur = (p: { x: number; y: number }) => (mapping ? ecartALaSurface(p, poche.contours.map((l) => l.map(mapping.toPx))) : Infinity);
  /**
   * DU DOIGT À LA MENUISERIE, TELLE QU'ELLE SE DESSINE : sa trouée d'une face du
   * mur à l'autre, ce qui coulisse, ses volets, son vantail et l'arc. En points
   * d'écran. `portee` : jusqu'où elle répond à côté ; `pres`, sa cible d'avant.
   */
  const ecartDeLaBaie = (o: WallSeg, p: { x: number; y: number }): { ecart: number; portee: number; pres: number } => {
    const rien = { ecart: Infinity, portee: 0, pres: 0 };
    if (!mapping) return rien;
    const baie = baieDuPoche.get(o.id);
    const axe = [mapping.toPx(o.a), mapping.toPx(o.b)];
    if (!baie) {
      // La pièce qu'on vient de poser n'est pas au poché : son trait, entre ses deux bouts.
      const [dx, dy] = [axe[1].x - axe[0].x, axe[1].y - axe[0].y];
      const t = ((p.x - axe[0].x) * dx + (p.y - axe[0].y) * dy) / (dx * dx + dy * dy || 1);
      return t < 0.02 || t > 0.98 ? rien : { ecart: ecartAuTrait(p, axe), portee: 13, pres: 13 };
    }
    const bord = (q: Pt, d: number) => mapping.toPx({ x: q.x + baie.n.x * d, z: q.z + baie.n.z * d });
    const formes: { x: number; y: number }[][] = [
      [bord(baie.a, baie.plus), bord(baie.b, baie.plus), bord(baie.b, -baie.moins), bord(baie.a, -baie.moins)],
      ...[...(traitsCoulissants(o, baie, coteDuPanneau(o, [...partOf.values()])) ?? []), ...(volets.get(o.id) ?? [])].map((t) => t.pts.map(mapping.toPx)),
    ];
    const arcs = (battants.get(o.id) ?? []).map((f) => traitDuVantail(f).map(fTraits.versEcran));
    return {
      ecart: Math.min(...formes.map((l) => (l.length < 3 ? ecartAuTrait(p, l) : ecartALaSurface(p, [l]))), ...arcs.map((l) => ecartAuTrait(p, l))),
      portee: porteeAutour(((baie.plus + baie.moins) / 2) * mapping.scale),
      pres: Math.max(8, 13 - Math.min(baie.plus, baie.moins) * mapping.scale),
    };
  };
  /** Le nom de pièce le plus proche du doigt : à combien de points de ses lettres. Un nom reste droit et à sa taille : son cadre se lit à l'écran. */
  const nomAuDoigt = (): { id: string; ecart: number } | null => {
    const p = dernierToucher.current;
    if (!p || !mapping || !onEditRoomName) return null;
    let sien: { id: string; ecart: number } | null = null;
    for (const { roomId } of parts) {
      const car = roomId && roomId !== pieceReglee ? cartouches.get(roomId) : undefined;
      if (!car) continue;
      // Là où sont ses lettres (voir `doigtsDesNoms`) : accroché à son point, il ne s'en éloigne pas quand le plan grandit.
      const q = mapping.toPx(car.accroche);
      const k = pleinCadre ? view.zoom : encreDuNom(view.zoom, car.echelle);
      for (const l of lignesDuNom(car, echelleImage, !!roomById.get(roomId)?.name).lignes) {
        const ecart = Math.hypot(Math.max(0, Math.abs(p.x - q.x) - (l.large / 2) * k), Math.max(0, Math.abs(p.y - q.y - (car.montee + l.y) * k) - (l.haut / 2) * k));
        if (ecart < (sien?.ecart ?? Infinity)) sien = { id: roomId, ecart };
      }
    }
    return sien;
  };
  const nomSousLeDoigt = (): string | null => {
    const nom = nomAuDoigt();
    return nom && nom.ecart === 0 ? nom.id : null;
  };
  /** Toucher un nom, en édition ou non : le nom EST le bouton de sa pièce. */
  const choisirParSonNom = (roomId: string) => {
    if (editable) {
      // Toucher le sol, c'est quitter le meuble.
      onSelectObject?.(null);
      onSelectRoom?.(roomId);
    }
    onEditRoomName?.(roomId);
  };
  /**
   * UN PASSAGE LIBRE CÈDE AU NOM : il n'est qu'un vide entre deux murs, et sa
   * tolérance couvrait « Entrée ». Une vraie porte passe toujours avant.
   *
   * UNE COTE PLUS PROCHE DU DOIGT PASSE AVANT ELLE : à trois points du chiffre,
   * la porte dessinée à dix points de là s'ouvrait à la place (31/12). Dans le
   * vide de la baie, l'écart est nul : elle garde son appui.
   */
  const appuiSurLaBaie = (id: string) => {
    const [cote, o] = [coteAuDoigt(), openings.find((x) => x.id === id)];
    const p = dernierToucher.current;
    if (cote && o && p && cote.ecart < ecartDeLaBaie(o, p).ecart) return prendreLeMur(cote.id, cote.vuDe);
    const nom = openings.find((o) => o.id === id)?.type === 'opening' ? nomSousLeDoigt() : null;
    if (nom) choisirParSonNom(nom);
    // Hors édition, on ouvre toujours : la baie choisie avant « Terminer » s'y retient encore.
    else onSelectOpening?.(editable && id === selectedOpeningId ? null : id);
  };
  /**
   * LE MUR QU'ON TOUCHE EST ENTIER, d'un angle à l'autre, où que le doigt se
   * pose : ni une porte ni une pièce accolée n'en font deux. `vuDe` : de quel
   * côté ; sans lui, celui du doigt. « Une partie » demandée, l'appui choisit un
   * bout de ce mur-là, et lui seul.
   */
  const prendreLeMur = (id: string, vuDe?: string | null) => {
    if (partieDe?.ids.includes(id)) return choisirLaPartie(id);
    const w = walls.find((x) => x.id === id);
    const p = dernierToucher.current;
    const cote = vuDe !== undefined ? vuDe : w && p && mapping ? pieceTouchee(w, mapping.toMeters(p), parts) : null;
    if (!partieDe && murTenu && memeMur(murTenu, murEntier(walls, parts, id, cote))) onSelectWall(null);
    else onSelectWall(id, cote);
  };
  /** Le bout de ce mur sous le doigt : entre un angle et une porte s'il est percé, d'une pièce accolée à l'autre sinon. */
  const choisirLaPartie = (id: string) => {
    const pans = retours.get(id) ?? [];
    const w = walls.find((x) => x.id === id);
    const p = dernierToucher.current;
    if (!w || pans.length === 0) {
      setPier(null);
      onSelectWall(id === selectedWallId && murTenu?.ids.length === 1 && partieDe === partieVue.current ? null : id, partieDe?.piece, true);
      return;
    }
    const t = p && mapping ? pointOnSeg(mapping.toMeters(p), w.a, w.b).t : 0;
    const loin = (r: WallRun) => Math.max(r.t0 - t, t - r.t1, 0);
    const i = pans.reduce((mieux, r, k) => (loin(r) < loin(pans[mieux]) ? k : mieux), 0);
    if (pier?.wallId === id && pier.i === i) {
      setPier(null);
      return onSelectWall(null);
    }
    onSelectWall(null, null, true);
    setPier({ wallId: id, i });
  };
  /** « Une partie » vient d'être demandée : celle qu'on avait touchée, tout de suite. */
  const partieVue = useRef<MurEntier | null>(null);
  useLayoutEffect(() => {
    if (!partieDe) {
      if (partieVue.current) setPier(null);
    } else if (!partieVue.current && selectedWallId) choisirLaPartie(selectedWallId);
    partieVue.current = partieDe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partieDe]);
  const appuiSurLeMur = (id: string, vuDe?: string | null) => {
    // Hors édition, seul le chiffre de sa cote mène ici : deux doigts levés n'ouvrent rien.
    if (pincementRate()) return;
    const baie = baieSousLeDoigt();
    if (baie) {
      appuiSurLaBaie(baie);
      return;
    }
    // Sa cible déborde de son trait : au coin d'une pièce accolée, elle prenait l'appui du mur qu'on visait.
    prendreLeMur((vuDe === undefined && dernierToucher.current && murAuDoigt(dernierToucher.current, id)) || id, vuDe);
  };
  /**
   * Ce qui se choisit à ce point. `autour` : ce qui est à portée du doigt, même
   * si sa cible ne va pas jusque-là (voir `auPlusPres`) ; chacun dit son écart.
   * `hors` : trop loin pour répondre, mais assez près pour qu'on l'ait visé.
   */
  const ciblesAuPoint = (p: { x: number; y: number }, autour = false): CibleDuPlan[] => {
    if (!mapping) return [];
    const out: CibleDuPlan[] = [];
    /** À `d` du dessin, de demi-corps `demi` ; sa cible à lui va jusqu'à `pres`. */
    const poser = (cible: CibleDuPlan, d: number, demi: number, pres: number, dire = autour) => {
      if (d > (autour ? DEMI_DOIGT : pres)) return;
      out.push(dire ? { ...cible, ecart: Math.max(0, d), hors: autour && d > porteeAutour(demi) } : cible);
    };
    if (showCeiling && onSelectCeiling) {
      const r = rayonDuPointLumineux(mapping.scale / encreTraits) * encreTraits;
      for (const cl of ceiling ?? []) {
        if (cl.trace && cl.trace.length >= 2) {
          const e = cl.trace.map((pt) => mapping.toPx(pt));
          poser({ ...cibleDuPlafond(cl.id), ruban: true }, ecartAuTrait(p, cl.ferme ? [...e, e[0]] : e), 0, LARGEUR_CIBLE_RUBAN / 2, true);
        } else {
          poser(cibleDuPlafond(cl.id), ecartAuTrait(p, [mapping.toPx(cl.at)]) - r, r, Math.max(6, 14 - r), true);
        }
      }
    }
    if (onSelectCeiling) {
      for (const d of dessinsDesLampes) {
        if (d.forme === 'trait') {
          poser({ ...cibleDuPlafond(d.id), ruban: true }, ecartAuTrait(p, (d.ferme ? [...d.pts, d.pts[0]] : d.pts).map(mapping.toPx)), 0, LARGEUR_CIBLE_RUBAN / 2, true);
        } else {
          const r = rayonALEcran(d, mapping.scale);
          const q = mapping.toPx(d.at);
          const u = d.forme === 'barre' ? mapping.toPx({ x: d.at.x + Math.cos(d.angle), z: d.at.z + Math.sin(d.angle) }) : q;
          const k = r / (Math.hypot(u.x - q.x, u.y - q.y) || 1);
          const demi = d.forme === 'barre' ? Math.max(1.6, (d.large * mapping.scale) / 2) : r;
          const corps = d.forme === 'barre' ? [-k, k].map((e) => ({ x: q.x + e * (u.x - q.x), y: q.y + e * (u.y - q.y) })) : [q];
          poser(cibleDuPlafond(d.id), ecartAuTrait(p, corps) - demi, demi, d.forme === 'barre' ? PRISE_MARGE : Math.max(8, 14 - r), true);
        }
      }
    }
    if (showFixtures && onSelectFixture) {
      const corps = mTraits ? rayonDAppareil(mTraits.scale) * encreTraits : 0;
      const portee = autour ? corps + porteeAutour(corps) : Math.max(18, corps + 8);
      for (const u of mTraits ? unitesDesAppareils(fixtures ?? [], walls, quads) : []) {
        const q = fTraits.versEcran(poseDeLUnite(u, mTraits!, walls, dehorsDesMurs, elecLod).p);
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        // L'écart au symbole DESSINÉ : le doigt posé dessus le désigne, sans discussion.
        if (d <= portee) out.push({ ...cibleDeLAppareil(u.f.id), x: q.x, ecart: Math.max(0, d - corps) });
      }
    }
    if (onSelectObject && prenable) {
      const m = mapping.toMeters(p);
      for (const o of objects) {
        const f = footprintOf(o, partOf, facesPlan);
        const dx = m.x - f.cx;
        const dz = m.z - f.cz;
        const u = dx * Math.cos(f.yaw) + dz * Math.sin(f.yaw);
        const v = -dx * Math.sin(f.yaw) + dz * Math.cos(f.yaw);
        const d = Math.hypot(Math.max(0, Math.abs(u) - f.width / 2), Math.max(0, Math.abs(v) - f.depth / 2)) * mapping.scale;
        poser(cibleDuMeuble(o.id), d, (Math.min(f.width, f.depth) / 2) * mapping.scale, 0);
      }
    }
    if (prenable && onSelectOpening) {
      for (const o of openings) {
        const { ecart, portee, pres } = ecartDeLaBaie(o, p);
        if (ecart <= (autour ? DEMI_DOIGT : pres)) out.push({ ...cibleDeLaBaie(o.id), ecart, hors: autour && ecart > portee });
      }
    }
    const ici = out.filter((x): x is CibleDuPlan => !!x);
    const duLien = repondAuLien ? ici.filter((x) => repondAuLien(x.cle.slice(x.cle.indexOf(':') + 1))) : [];
    return duLien.length > 0 ? duLien : ici;
  };
  const cibleDuPlafond = (id: string): CibleDuPlan => {
    const cl = (ceiling ?? []).find((x) => x.id === id);
    const applique = cl ? undefined : appliques.find((x) => x.id === id);
    return {
      cle: `plafond:${id}`,
      // Le nom du modèle, celui que l'on a choisi : « Carré plat », pas « Point lumineux DCL ».
      libelle: cl ? nomDeLaLampe(cl, rooms, partOf.get(cl.roomId)?.walls, meublesDuNiveau) : applique ? nomDeLApplique(applique) : 'Appareil de plafond',
      genre: modeElec ? 'Au plafond' : 'Lampe',
      icone: modeElec && cl ? <CeilingIcon kind={cl.kind} size={22} /> : modeElec ? null : <Svg width={20} height={20} viewBox="0 0 24 24"><SigneDeLampe /></Svg>,
      choisir: () => onSelectCeiling?.(id),
    };
  };
  const cibleDeLAppareil = (id: string): CibleDuPlan => {
    const f = (fixtures ?? []).find((x) => x.id === id);
    const mur = f && walls.find((w) => w.id === f.wallId);
    const chez = f && mur ? pieceDevantLeMur(mur, f.side, walls, rooms) ?? roomOf(mur) : null;
    const piece = chez ? roomById.get(chez)?.name : undefined;
    return {
      cle: `appareil:${id}`,
      libelle: f ? FIXTURES[f.kind].label : 'Appareil',
      // Dos à dos dans une cloison, deux prises se lisaient pareil : sa pièce les sépare.
      genre: piece ? `${piece}, au mur` : 'Au mur',
      haut: f?.height,
      icone: f ? <VignetteAppareil kind={f.kind} taille={28} /> : null,
      choisir: () => f && onSelectFixture?.(f.id, f.wallId),
    };
  };
  const cibleDuMeuble = (id: string): CibleDuPlan => {
    const o = objects.find((x) => x.id === id);
    return {
      cle: `meuble:${id}`,
      meuble: id,
      libelle: o ? nomDansLaPile(o, objects, solDesMurs(walls), toutesLesPieces) : 'Meuble',
      genre: o ? `${o.width.toFixed(2)} × ${o.depth.toFixed(2)} m`.replace(/\./g, ',') : 'Meuble',
      // Lui-même, pas un fauteuil pour tous : un tapis s'y montrait en fauteuil.
      icone: o ? <VignetteMeuble objet={o} largeur={30} hauteur={28} devant /> : null,
      choisir: () => onSelectObject?.(id),
    };
  };
  const cibleDeLaBaie = (id: string): CibleDuPlan => {
    const o = openings.find((x) => x.id === id);
    return {
      cle: `baie:${id}`,
      // Le nom du bandeau : une fenêtre scannée y devenait « à deux battants », ce que personne n'a vu.
      libelle: !o ? 'Ouverture' : typeDeMenuiserie(o, murPorteurDe(o, walls).sol),
      // Ses mesures, comme un meuble : « Porte », dessous, aurait redit « Porte ».
      genre: o ? `${segLength(o).toFixed(2)} × ${o.height.toFixed(2)} m`.replace(/\./g, ',') : 'Ouverture',
      icone: (
        <Svg width={20} height={20} viewBox="0 0 24 24">
          <Path d={SOLAIRES.ouvertures} fill={c.inkSoft} />
        </Svg>
      ),
      choisir: () => onSelectOpening?.(id),
    };
  };
  /**
   * DEUX DOIGTS POSÉS PUIS LEVÉS SANS BOUGER ne choisissent rien hors édition.
   * Le plan ne prend la main qu'au mouvement : un pincement raté laissait son
   * appui à ce qu'il y avait dessous, et le plan serait passé en édition.
   */
  const pincementRate = () => toucherOuvre && plusieursDoigts.current;
  /** De combien le plan est tourné à l'écran. */
  const tourDuPlan = () => {
    const [o, x] = [{ x: 0, z: 0 }, { x: 1, z: 0 }].map((q) => mapping!.toPx(q));
    return Math.atan2(x.y - o.y, x.x - o.x);
  };
  /** La pile sous le doigt, et de quoi la dire : la carte du choix les montre de face, du plus haut au plus bas. */
  const demander = (p: { x: number; y: number }, cibles: CibleDuPlan[]) => {
    const pile = objects.filter((o) => cibles.some((x) => x.meuble === o.id));
    const sol = solDesMurs(walls);
    const noms = nomsDeLaPile(pile, objects, sol, toutesLesPieces, tourDuPlan());
    const poses = posesDeLaPile(pile, objects, walls, toutesLesPieces);
    const rang = new Map(faceDeLaPile(pile, sol).map((b, i) => [b.id, i]));
    haptic('leger');
    setTenuSurLaCarte(null);
    setChoixSousLeDoigt({
      x: p.x,
      y: p.y,
      cibles: direLesJumeaux(cibles.map((x) => (x.meuble ? { ...x, libelle: noms.get(x.meuble) ?? x.libelle, genre: poses.get(x.meuble) ?? x.genre } : x)))
        .sort((a, b) => (rang.get(a.meuble ?? '') ?? -1) - (rang.get(b.meuble ?? '') ?? -1)),
    });
  };
  /** Ce que la carte du choix doit éviter : le plan, et d'abord ce qu'on y touche. */
  const planSousLaCarte = (p: { y: number }, pile: readonly ObjectData[]): PlanSousLaCarte | null => {
    if (!mapping || walls.length === 0) return null;
    const ys = walls.flatMap((w) => [mapping.toPx(w.a).y, mapping.toPx(w.b).y]);
    const tour = tourDuPlan();
    const touche = pile.flatMap((o) => {
      const f = footprintOf(o, partOf, facesPlan);
      const y = mapping.toPx({ x: f.cx, z: f.cz }).y;
      const demi = ((Math.abs(Math.sin(f.yaw + tour)) * f.width + Math.abs(Math.cos(f.yaw + tour)) * f.depth) / 2) * mapping.scale;
      return [y - demi, y + demi];
    });
    // Au-delà des murs, les cotes et le mot « Nommer » : vingt-quatre points.
    return {
      haut: Math.min(...ys) - 24,
      bas: Math.max(...ys) + 24,
      touche: { haut: Math.min(p.y - 12, ...touche), bas: Math.max(p.y + 12, ...touche) },
    };
  };
  /**
   * LE DOIGT EST TOMBÉ À CÔTÉ : LE DESSIN LE PLUS PROCHE, S'IL EST À PORTÉE.
   *
   * Une cible de quarante-quatre points autour de chaque petit dessin volerait
   * l'appui de ses voisins. Ici rien ne se superpose : seul l'appui dont aucun
   * dessin n'a voulu — le sol, le vide, un débord — cherche autour de lui. Un
   * nom, un chiffre, un mur se voient aussi : plus proches, c'est eux qu'on
   * visait ; à un point du nom d'une pièce, le radiateur s'ouvrait. Et ce qui
   * est plus près, mais hors de portée, arrête la recherche.
   *
   * `de` : d'où vient l'appui. `sol`, la pièce touchée, garde son milieu : dans
   * des toilettes, la porte est toujours à vingt-deux points ; la portée
   * s'arrête donc à mi-chemin du centre. `mur` : le bord d'un mur, qui sait
   * déjà lequel. Rend faux quand il n'y a rien à prendre : l'appui fait alors
   * son effet.
   */
  const auPlusPres = (de: { sol?: Pt[]; mur?: boolean } = {}): boolean => {
    const p = dernierToucher.current;
    if (!prenable || !p || !mapping) return false;
    if (pincementRate()) return true;
    const autour = ciblesAuPoint(p, true).sort((a, b) => a.ecart! - b.ecart!);
    const sien = autour.find((x) => !x.hors);
    const ecart = sien && autour[0].ecart! >= sien.ecart! - 2 ? sien.ecart! : Infinity;
    const [nom, cote] = [nomAuDoigt(), actes.current.coteAuDoigt(true)];
    const mur = editable ? ecartDuMur(p) : Infinity;
    // Un symbole tient au mur : sur lui comme à côté, le mur ne lui prend pas sa marge. Un ruban, si : il longe
    // tous les murs de la pièce, et sa marge couvrait leur épaisseur. Dans la pièce, il garde la sienne.
    const tientAuMur = ecart <= PRISE_MARGE && /^(appareil|plafond):/.test(sien!.cle) && !(sien!.ruban && mur === 0);
    if (nom && nom.ecart < Math.min(ecart, cote?.ecart ?? Infinity, mur)) {
      // En Édition, le sol autour du nom choisit déjà sa pièce.
      if (nom.ecart > PORTEE_D_UN_NOM || (de.sol && editable)) return false;
      choisirParSonNom(nom.id);
      return true;
    }
    // En lecture, un chiffre frôlé ne change pas l'écran ; il garde l'appui devant ce qui est loin, et cède à ce qu'on frôle aussi.
    const coteFrolee = !editable && !!cote && cote.ecart > 0;
    if (cote && cote.ecart < Math.min(ecart, mur) && !(coteFrolee && ecart <= PRISE_MARGE)) {
      if (coteFrolee) return true;
      prendreLeMur(cote.id, cote.vuDe);
      return true;
    }
    // Le mur est peint par-dessus le meuble qu'un relevé lui a fait mordre.
    if ((mur < ecart - 1 && !tientAuMur) || (mur === 0 && sien!.meuble)) {
      const id = de.sol || de.mur || mur > PRISE_MARGE ? null : murAuDoigt(p);
      if (id) appuiSurLeMur(id);
      return !!id;
    }
    if (!sien || ecart === Infinity || sien.cle === `meuble:${selectedObjectId}` || (editable && sien.cle === `baie:${selectedOpeningId}`)) return false;
    if (editable && de.sol && de.sol.length >= 3) {
      const sol = de.sol;
      const centre = poleDe({ contour: sol, depart: { x: sol.reduce((t, q) => t + q.x, 0) / sol.length, z: sol.reduce((t, q) => t + q.z, 0) / sol.length } });
      const libre = ecartAuTrait(mapping.toPx(centre), [...sol, sol[0]].map(mapping.toPx));
      if (ecart > libre / 2) return false;
    }
    // Deux dessins sous le doigt, la lampe et son chevet : on demande, comme partout.
    // De même entre deux symboles frôlés d'aussi près, deux prises dos à dos : aucun n'est le plus proche.
    const symbole = (x: CibleDuPlan) => /^(appareil|plafond):/.test(x.cle);
    const dessous = autour.filter((x) => x.ecart === 0 || (!x.hors && symbole(sien) && symbole(x) && x.ecart! - ecart < 1));
    if (dessous.length > 1) demander(p, dessous);
    // Un passage libre cède encore au nom posé contre lui.
    else if (sien.cle.startsWith('baie:')) appuiSurLaBaie(sien.cle.slice('baie:'.length));
    else sien.choisir();
    return true;
  };
  /** Le geste d'un élément touché : seul sous le doigt, il agit ; sinon, on demande. */
  const toucher = (defaut: CibleDuPlan, agir: () => void) => {
    if (pincementRate()) return;
    const p = dernierToucher.current;
    let ici = p ? ciblesAuPoint(p) : [];
    /*
      EN LECTURE, L'APPAREIL PASSE AVANT LA PORTE ET LE MEUBLE : sa fiche
      s'ouvre d'un appui, et l'interrupteur touche presque toujours une porte.
      La carte « lequel ? » se serait mise en travers à chaque fois.
      Mais sa cible garde sa taille de doigt quand le plan rapetisse : vu de
      loin, elle couvrait la petite porte d'à côté presque entière. Entre les
      deux, le plus proche du doigt l'emporte.
    */
    const estAppareil = (x: CibleDuPlan) => x.cle.startsWith('appareil:');
    if (toucherOuvre && ici.some(estAppareil)) {
      const parEcart = (l: CibleDuPlan[]) => l.filter((x) => x.ecart !== undefined).sort((x, y) => x.ecart! - y.ecart!);
      const appareils = ici.filter(estAppareil);
      const [porte] = parEcart(ici.filter((x) => !estAppareil(x)));
      ici = porte && porte.ecart! < parEcart(appareils)[0].ecart! ? [porte] : appareils;
    }
    /*
      CE QUE LE DOIGT COUVRE PASSE AVANT CE QU'IL FRÔLE, et de deux choses
      frôlées la plus proche l'emporte : le chevet sous la fenêtre s'ouvre, sans
      demander « lequel ? ». La carte reste pour ce qui est vraiment dessous.
    */
    const frole = (x: CibleDuPlan) => x.ecart !== undefined && x.ecart > 1;
    const plusPres = Math.min(...ici.map((x) => x.ecart ?? Infinity));
    const surUnMeuble = ici.some((x) => x.meuble);
    // Rien de dessiné sous le doigt, que des marges : un meuble, lui, peut être plus près encore.
    if (ici.length > 0 && ici.every(frole) && auPlusPres()) return;
    ici = ici.filter((x) => !frole(x) || (x.ruban && surUnMeuble) || (x.ecart === plusPres && !(surUnMeuble && !estAppareil(x))));
    /*
      LE DESSIN NE DÉCIDE PAS SEUL DE CE QU'ON A TOUCHÉ — relevé du patron :
      « la LED est sélectionnée en cliquant au milieu ». Le moteur du dessin
      peut attribuer le doigt à un tracé qui fait le tour de la pièce alors
      qu'on touche son centre. La géométrie tranche : un élément que le
      doigt ne couvre pas cède la place à ce qui est vraiment dessous, et
      s'il n'y a rien, rien ne se passe.
    */
    if (p && !ici.some((x) => x.cle === defaut.cle)) {
      if (ici.length === 1) ici[0].choisir();
      else if (ici.length > 1) demander(p, ici);
      return;
    }
    const autres = ici.filter((x) => x.cle !== defaut.cle);
    if (!p || autres.length === 0) {
      agir();
      return;
    }
    demander(p, [ici.find((x) => x.cle === defaut.cle) ?? defaut, ...autres]);
  };

  /**
   * L'EMPREINTE D'UN MEUBLE AU PLAN — une fonction, parce que le meuble tenu
   * se dessine aussi depuis `SuitLeDoigt`, avec sa position en vol.
   */
  /*
    CELUI QU'ON TIENT PASSE DEVANT CEUX QUI LE CACHENT — le meuble bas choisi
    restait sous le meuble haut. Seul à sa place, rien ne change ; et un tapis
    ne monte pas sur la table.
  */
  const devant = useMemo(() => {
    if (montre) return montre;
    const o = objects.find((x) => x.id === selectedObjectId);
    return o && o.category !== 'tapis' && pileDuMeuble(o, objects).length > 1 ? o.id : null;
  }, [montre, objects, selectedObjectId]);
  /** Ce que VoiceOver lit de chacun : le nom de sa fiche. */
  const solDuPlan = useMemo(() => solDesMurs(walls), [walls]);
  /** La lampe se dessine par-dessus son chevet (voir `posesSurMeubles`). */
  const portesPar = useMemo(() => porteurs(objects, solDuPlan), [objects, solDuPlan]);
  /** Le tapis de bain passé sous sa douche agrandie : par-dessus hors de l'image partagée ; cerné, en Édition, avec ceux qu'on demande de glisser. */
  const caches = useMemo(() => (pleinCadre ? new Set<string>() : tapisCaches(objects)), [pleinCadre, objects]);
  const aGlisser = useMemo(
    () => new Set([...(retenuPar?.ids ?? []), ...(editable ? [...caches].filter((id) => id !== selectedObjectId) : [])]),
    [retenuPar, caches, selectedObjectId, editable],
  );
  const nomsDesMeubles = useMemo(
    () => new Map(objects.map((o) => [o.id, nomDansLaPile(o, objects, solDuPlan, toutesLesPieces)])),
    [objects, solDuPlan, toutesLesPieces],
  );
  const dessinerMeuble = useCallback((o: ObjectData, poseRefusee = false) => {
    if (!mTraits) return null;
    const f = footprintOf(o, partOf, facesPlan);
    const ctr = mTraits.toPx({ x: f.cx, z: f.cz });
    const w = f.width * mTraits.scale;
    const d = f.depth * mTraits.scale;
    // Tenu seul, ou l'un des meubles choisis à plusieurs : même trait bleu.
    const choisi = o.id === selectedObjectId || o.id === montre || !!meublesChoisis?.includes(o.id);
    const symbole = symboleDuMeuble(f.category, w, d, meridienneDe(o), modeleVu(o));
    const refuse = poseRefusee && o.id === selectedObjectId;
    // L'emprise se cerne si le symbole ne la dessine pas, ou si elle a quelque chose à dire.
    const deTravers = !!meublesDeTravers && (o.id === selectedObjectId && deTraversEnVol ? deTraversEnVol(o) : meublesDeTravers.has(o.id));
    const enConflit = deTravers || !!meublesEnConflit?.has(o.id);
    const cerne = symbole.corps || choisi || refuse || enConflit;
    const matiere = planElec ? c.surface : o.teinte ?? c.surface;
    const tapis = f.category === 'tapis';
    return (
      <G
        key={f.id}
        testID={`meuble-${f.id}`}
        opacity={montre && o.id !== montre ? 0.28 : undefined}
        transform={`translate(${ctr.x}, ${ctr.y}) rotate(${((f.yaw + rotTraits) * 180) / Math.PI})`}>
        {/*
          ROUGE QUAND ON NE PEUT PAS POSER LÀ — relevé du patron.
          Seul le meuble TENU se colore : les autres n'ont rien à
          dire, et un plan qui rougit en entier ne désigne plus
          rien.
        */}
        <Rect
          x={-w / 2}
          y={-d / 2}
          width={w}
          height={d}
          /*
            LA TEINTE CHOISIE SE VOIT AUSSI EN 2D — revue « Yasmine » :
            le canapé vert sauge de « Décorer » restait bleu pâle sur
            le plan. Hors plan électrique, le meuble prend sa teinte,
            adoucie pour que son symbole se lise encore.
          */
          fill={
            poseRefusee && o.id === selectedObjectId
              ? c.danger
              : planElec
                ? c.surface
                : o.teinte ?? c.surface
          }
          fillOpacity={
            refuse ? 0.35 : o.id === devant && symbole.corps ? 1 : !cerne || (choisi && !symbole.corps) ? 0 : estUnCaisson(o) ? 0.25 : planElec ? 1 : o.teinte ? 0.55 : tapis ? 0.5 : 0.82
          }
          // Et ce qui en chevauche un autre GARDE son trait rouge
          // une fois lâché (revue « Théo ») : le contrôle le dit
          // aussi, mais c'est sur le plan qu'on le corrige.
          stroke={
            poseRefusee && o.id === selectedObjectId
              ? c.danger
              : choisi
              ? c.blue
              : enConflit
                ? c.danger
                : !cerne
                  ? 'none'
                  : planElec
                    // Le même gris que ses traits : plus pâle, le contour
                    // s'effaçait et le meuble n'était plus qu'un détail en l'air.
                    ? c.inkFaint
                    : tapis
                      ? c.lineStrong
                      : c.inkSoft
          }
          strokeWidth={choisi ? 2.5 : enConflit ? 1.6 : 1}
          rx={estUnCaisson(o) ? 0 : 1.5}
          /*
            LE CAISSON SOUS PLAFOND EST AU-DESSUS : en pointillés, comme
            tout ce qu'un plan dessine au-dessus de la coupe, et presque
            transparent — on voit le meuble qui est dessous.
          */
          strokeDasharray={estUnCaisson(o) && !(poseRefusee && o.id === selectedObjectId) ? '6 4' : TRAIT_PLEIN}
        />
        {estUnCaisson(o) && (
          // Et ses deux diagonales : le signe du volume en hauteur.
          <Path
            d={`M${(-w / 2).toFixed(1)} ${(-d / 2).toFixed(1)} L${(w / 2).toFixed(1)} ${(d / 2).toFixed(1)} M${(w / 2).toFixed(1)} ${(-d / 2).toFixed(1)} L${(-w / 2).toFixed(1)} ${(d / 2).toFixed(1)}`}
            stroke={planElec ? c.inkFaint : c.inkSoft}
            strokeWidth={0.8}
            strokeDasharray="4 3"
            fill="none"
          />
        )}
        {/*
          UN TRAIT PAR POLYLIGNE, pas un nœud par segment.

          Le symbole d'un lit ou d'un canapé, c'est trois ou quatre
          lignes brisées. Elles étaient dessinées segment par
          segment, chacun dans sa balise, groupés dans une balise
          de plus : une quinzaine de nœuds par meuble, quand un
          seul tracé par ligne suffit. Sur un logement meublé, ça
          se compte en centaines — et chaque nœud se repaie à
          chaque image quand le plan glisse sous le doigt.

          Pendant le geste, le symbole s'efface même tout à fait :
          on déplace un plan pour VOIR OÙ L'ON VA, la silhouette du
          meuble suffit, et le détail revient au relâcher.
        */}
        {
          symbole.traits.map((line, li) => (
            <Path
              key={`s${li}`}
              d={line
                .map(
                  (p, pi) =>
                    `${pi === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`,
                )
                .join(' ')}
              stroke={planElec ? c.inkFaint : c.inkSoft}
              strokeWidth={1}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill={traceFerme(line) && !refuse ? matiere : 'none'}
              fillOpacity={planElec ? 1 : o.teinte ? 0.55 : 0.82}
            />
          ))}
        {/* La teinte du battant heurté, sur celui qui dépasse devant la porte. */}
        {deTravers && !refuse && (
          <Rect testID={`travers-${f.id}`} x={-w / 2} y={-d / 2} width={w} height={d} rx={1.5} fill={c.danger} fillOpacity={0.12} stroke="none" pointerEvents="none" />
        )}
        {/*
          PLUS DE NOM DE MEUBLE SUR LE PLAN — relevé du patron :
          « enlève le nom des meubles ». La silhouette dit déjà ce
          qu'est un lit ou une table ; le nom ajoutait un mot de
          plus là où le plan se lit déjà mal. Le meuble tenu, lui,
          garde son nom dans sa barre (`ObjectBar`).
        */}
        {/*
          LA CIBLE DU DOIGT EST PLUS LARGE QUE LE DESSIN.

          Relevé du patron : « le clic sur un meuble est
          capricieux, il faut parfois cliquer plusieurs fois et
          viser des endroits précis ». La cible était le DESSIN
          lui-même — l'aplat et les traits du symbole. Un aplat de
          quarante-cinq centimètres au cinquantième fait neuf
          millimètres à l'écran, moins que la pulpe d'un doigt, et
          les traits du symbole ne répondent que sur le trait.

          Elle est POSÉE EN DERNIER, donc au-dessus de tout ce que
          le meuble dessine : plus rien ne peut lui voler l'appui.
          Invisible, elle ne change pas le plan d'un pixel.
        */}
        {estVerrouille(o) && (
          /* LE CADENAS SUR LE PLAN — on voit d'un coup d'œil ce qui ne
             bougera pas (manque proposé par l'agent testeur MEUBLES). */
          <G
            testID={`cadenas-${f.id}`}
            transform={`rotate(${(-(f.yaw + rotTraits) * 180) / Math.PI}) translate(-6, -6) scale(0.5)`}>
            <Path d={SOLAIRES.cadenas} fill={c.amber} fillRule="evenodd" />
          </G>
        )}
        <CadreAViser
          accessibilityLabel={`Autour du meuble ${nomsDesMeubles.get(o.id)}`}
          x={-w / 2}
          y={-d / 2}
          width={w}
          height={d}
          marge={PRISE_MARGE}
          onPress={
            onSelectObject && prenable
              ? () => {
                  // Le débord n'est pas le meuble : la fenêtre ou la prise d'à côté peut être plus près.
                  if (actes.current.pincementRate() || actes.current.auPlusPres()) return;
                  onSelectObject(
                    o.id === selectedObjectId ? null : o.id,
                  );
                }
              : undefined
          }
        />
      </G>
    );
  }, [
    mTraits, partOf, facesPlan, rotTraits, selectedObjectId, planElec, c, meublesEnConflit, meublesDeTravers, deTraversEnVol,
    onSelectObject, prenable, meublesChoisis, montre, devant, nomsDesMeubles,
  ]);

  /*
    LES GESTES DES COUCHES MÉMOÏSÉES PASSENT PAR UNE RÉFÉRENCE : voir plus
    bas. Une couche gardée d'un rendu à l'autre ne peut pas capturer les
    fonctions de CE rendu — elle lirait une sélection périmée.
  */
  const doigtSurLaFeuille = () => (dernierToucher.current ? fMots.versFeuille(dernierToucher.current) : null);
  const actes = useRef({
    coteAuDoigt: (_enLecture?: boolean): { id: string; vuDe: string | null; ecart: number } | null => null,
    appuiSurLePoche: () => {},
    appuiSurLaBaie,
    choisirParSonNom,
    baieDuVide,
    appuiSurLeMur,
    prendreLeMur,
    pincementRate,
    toucher,
    auPlusPres,
    cibleDuMeuble,
    cibleDeLaBaie,
    cibleDuPlafond,
    cibleDeLAppareil,
    selectedObjectId,
    selectedWallId,
    selectedRoomId,
  });
  actes.current = {
    coteAuDoigt: actes.current.coteAuDoigt,
    appuiSurLePoche: actes.current.appuiSurLePoche,
    appuiSurLaBaie,
    choisirParSonNom,
    baieDuVide,
    appuiSurLeMur,
    prendreLeMur,
    pincementRate,
    toucher,
    auPlusPres,
    cibleDuMeuble,
    cibleDeLaBaie,
    cibleDuPlafond,
    cibleDeLAppareil,
    selectedObjectId,
    selectedWallId,
    selectedRoomId,
  };
  /** L'appui de chaque mur : un relais par mur, créé une fois (voir `WallBody`). */
  const appuisDesMurs = useRef(new Map<string, () => void>()).current;
  const appuiDuMur = useCallback(
    (id: string) => {
      let f = appuisDesMurs.get(id);
      if (!f) {
        f = () => actes.current.appuiSurLeMur(id);
        appuisDesMurs.set(id, f);
      }
      return f;
    },
    [appuisDesMurs],
  );
  /** Le poché lui-même : un chiffre écrit sur un mur y était muet en lecture, et un bout de maçonnerie trop court n'avait pas de cible en Édition. */
  const appuiDuPoche = useCallback(() => actes.current.appuiSurLePoche(), []);
  /** Le bord d'un mur déborde sur la pièce : un nom, un chiffre, un meuble plus proches du doigt passent avant lui. */
  const appuisDesBords = useRef(new Map<string, () => void>()).current;
  const appuiDuBord = useCallback(
    (id: string) => {
      let f = appuisDesBords.get(id);
      if (!f) {
        f = () => {
          const a = actes.current;
          if (a.auPlusPres({ mur: true })) return;
          const baie = a.baieDuVide();
          if (baie) a.appuiSurLaBaie(baie);
          else a.appuiSurLeMur(id);
        };
        appuisDesBords.set(id, f);
      }
      return f;
    },
    [appuisDesBords],
  );
  const choisirAuPlafond = useCallback(
    (id: string) =>
      actes.current.toucher(actes.current.cibleDuPlafond(id), () => onSelectCeiling?.(id)),
    [onSelectCeiling],
  );
  const choisirLAppareil = useCallback(
    (id: string, wallId: string) =>
      actes.current.toucher(actes.current.cibleDeLAppareil(id), () => onSelectFixture?.(id, wallId)),
    [onSelectFixture],
  );
  /** La cote de chaque mur, au nu : une fois par plan, pas une fois par sélection. */
  const longueurs = useMemo(
    () => new Map(walls.map((w) => [w.id, longueurCotee(walls, w, parts)])),
    [walls, parts],
  );
  /*
    UN REFEND SE COTE DANS LA PIÈCE OÙ S'ÉCRIT SA COTE — enquête des
    chiffres : entre une chambre (face de 2,93) et un bureau aux murs plus
    épais (face de 2,70), l'écran écrivait toujours la plus longue, même
    posée dans le bureau ; le PDF, lui, écrit la face de la pièce où il
    écrit. La pièce du côté de la cote donne sa face.
  */
  const pieceDuCote = useCallback(
    // `t` : où l'on regarde le long du mur — son milieu, ou celui d'un tronçon.
    (w: WallSeg, pose: { x: number; y: number } | undefined, t = 0.5) => {
      if (!pose || !mMots) return undefined;
      const siennes = parts.filter((pp) => pp.surface?.nu && pp.walls.some((x) => x.id === w.id));
      if (siennes.length < 2) return undefined;
      const L = segLength(w);
      if (L < 1e-6) return undefined;
      const a = mMots.toPx(w.a);
      const b = mMots.toPx(w.b);
      const cote = (q: { x: number; y: number }) => Math.sign((b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x));
      const sens = cote(pose);
      const m = { x: w.a.x + (w.b.x - w.a.x) * t, z: w.a.z + (w.b.z - w.a.z) * t };
      const n = { x: -(w.b.z - w.a.z) / L, z: (w.b.x - w.a.x) / L };
      const sonde = (s: number) => mMots.toPx({ x: m.x + n.x * s * 0.3, z: m.z + n.z * s * 0.3 });
      const sondeDuSens = cote(sonde(1)) === sens ? 1 : -1;
      const pt = { x: m.x + n.x * sondeDuSens * 0.3, z: m.z + n.z * sondeDuSens * 0.3 };
      return siennes.find((pp) => insidePoly(pt, pp.surface!.nu!));
    },
    [mMots, parts],
  );
  const longueurDuCote = useCallback(
    (w: WallSeg, pose: { x: number; y: number } | undefined) => {
      const tout = longueurs.get(w.id);
      const laSienne = pieceDuCote(w, pose);
      return laSienne ? longueurCotee(walls, w, [laSienne]) : tout;
    },
    [longueurs, pieceDuCote, walls],
  );
  /** Ce qu'une cote écrit : le mur entier de sa pièce, ou ce trait-ci. */
  const longueurEcrite = useCallback(
    ({ w, e }: MurCote, pose: { x: number; y: number } | undefined) => (e ? longueurDuMur(walls, e, parts) : longueurDuCote(w, pose)),
    [walls, parts, longueurDuCote],
  );
  /** La même, sur le plan en vol. `pose` dit de quelle pièce elle se lit, comme avant le geste. */
  const longueurEnVol = useCallback(
    (id: string, plan: PlanEnVol, pose: { x: number; y: number } | undefined) => {
      const ici = walls.find((x) => x.id === id);
      // Un mur que rien de ce qui bouge ne touchait garde sa longueur.
      const pres = (p: Pt) => ici && pointOnSeg(p, ici.a, ici.b).dist < 0.3;
      if (!ici || !walls.some((m) => plan.murs.has(m.id) && (m.id === id || pres(m.a) || pres(m.b)))) return null;
      const w = plan.tous.find((x) => x.id === id);
      if (!w) return null;
      const laSienne = pieceDuCote(ici, pose)?.roomId;
      const siennes = laSienne ? plan.parts.filter((p) => p.roomId === laSienne) : [];
      return longueurCotee(plan.tous, w, siennes.length ? siennes : plan.parts);
    },
    [walls, pieceDuCote],
  );
  const entierEnVol = useCallback((e: MurEntier, plan: PlanEnVol) => {
    if (!e.ids.some((id) => plan.murs.has(id)) && !walls.some((m) => plan.murs.has(m.id) && [m.a, m.b].some((p) => pointOnSeg(p, e.mur.a, e.mur.b).dist < 0.3))) return null;
    const la = murEntier(plan.tous, plan.parts, e.mur.id, e.piece);
    return la && longueurDuMur(plan.tous, la, plan.parts);
  }, [walls]);
  /*
    ET SES TRONÇONS AUSSI — banc navigateur : « 0,40 » du coin à la porte,
    écrit dans l'Entrée où le mètre lit 0,33. Les tronçons se comptaient sur
    la plus longue des deux faces, et la chaîne de l'Entrée faisait 1,80 sous
    une pièce de 1,73.
  */
  const longueurDuTroncon = useCallback(
    (w: WallSeg, ri: number, pose: { x: number; y: number } | undefined, cle = w.id) => {
      const run = runsAuNu.get(cle)?.[ri];
      if (!run) return 0;
      if (cle !== w.id || !walls.includes(w)) return run.length;
      const laSienne = pieceDuCote(w, pose, (run.t0 + run.t1) / 2);
      // Un tronçon hors de la face retenue y vaudrait zéro : il garde la sienne.
      return (laSienne && wallRunsAuNu(walls, w, openings, [laSienne])[ri]?.length) || run.length;
    },
    [runsAuNu, pieceDuCote, walls, openings],
  );

  /*
    LA COTE DE CE QU'ON CHOISIT SE CHERCHE UNE PLACE, elle aussi. L'arbitre
    n'en réserve pas : elle s'écrivait d'office au milieu, « 0,90 m » sur le
    « 4,93 m » du mur, « 1,80 m » sur le « 0,73 » de la porte. Contre le mur
    d'un côté puis de l'autre, puis un cran plus loin ; elle passe sur un
    meuble au besoin — on vient de la demander —, jamais sur un autre chiffre
    tant qu'une place reste. Faute de mieux, la première : on ne la tait pas.
  */
  /** La place que tient chaque cote écrite, sur la feuille de l'étape. */
  const boitesDesCotes = (m = cotesArbitrees.m) => {
    const { poses, tailles } = cotesArbitrees;
    return m && mMots ? [...poses].map(([id, p]) => autourDe(porterLaPlace(p, mMots, m), tailles.get(id)!)) : [];
  };
  const placeDuChoisi = (w: WallSeg, t0: number, t1: number, texte: string, cle: string): Place | undefined => {
    /*
      SUR LA FEUILLE DE CE ZOOM-CI, pas de l'étape : entre deux étapes, le plan
      grandit d'un cinquième et pas les mots. « 2,26 m », bien posé à l'étape,
      revenait toucher le « 0,33 » d'à côté.
    */
    const m = cadrerLaFeuille(view.zoom / encreCotes, rotMots);
    const deLEtape = cotesArbitrees.m;
    if (!mMots || !m || !deLEtape) return undefined;
    const prises = cotesArbitrees.prises.map((b) => autourDe(m.toPx(deLEtape.toMeters({ x: b.x + b.w / 2, y: b.y + b.h / 2 })), b));
    const A = m.toPx(w.a);
    const B = m.toPx(w.b);
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const { n: haut } = lectureDuTrait(A, B, m.tour);
    // Du côté où ce refend se lit, s'il n'en a qu'un.
    const P = m.toPx({ x: w.a.x - (w.b.z - w.a.z), z: w.a.z + (w.b.x - w.a.x) });
    const seul = (sensDesRefends.get(cle) ?? 0) * Math.sign((P.x - A.x) * haut.x + (P.y - A.y) * haut.y);
    const n = seul < 0 ? { x: -haut.x, y: -haut.y } : haut;
    const au = (t: number) => ({ x: A.x + dx * t, y: A.y + dy * t });
    const vu = mapping && milieuVisible(mapping.toPx(m.toMeters(au(t0))), mapping.toPx(m.toMeters(au(t1))), layout);
    const mil = vu && mapping ? m.toPx(mapping.toMeters(vu)) : au((t0 + t1) / 2);
    const ecart = WALL_T * m.scale + 10;
    // Au milieu des deux côtés d'abord, puis en glissant le long de ce qu'elle
    // mesure : les ronds du mur choisi tiennent le bas de son côté.
    const enGlissant = (glisses: number[], cotes: readonly number[] = seul ? [1] : [1, -1]) => [ecart, ecart + 13, ecart + 26].flatMap((k) =>
      glisses.flatMap((g) =>
        cotes.map((cote) => cote * k).map((e) => ({
          x: mil.x + n.x * e + dx * (t1 - t0) * g,
          y: mil.y + n.y * e + dy * (t1 - t0) * g,
          pied: {
            x: mil.x + n.x * Math.sign(e) * WALL_T * m.scale + dx * (t1 - t0) * g,
            y: mil.y + n.y * Math.sign(e) * WALL_T * m.scale + dy * (t1 - t0) * g,
          },
        })),
      ),
    );
    // Les pas d'entre-deux ensuite : une petite cote voisine peut tenir les premiers.
    const places = [...enGlissant([0, 0.3, -0.3]), ...enGlissant([0.15, -0.15, 0.4, -0.4])];
    const taille = encombrement(texte, 10, lectureDuTrait(A, B, m.tour).angle);
    const trouver = (occupees: Boite[], ou = places) => placerEtiquettes([{ id: 'choisi', places: ou, taille, poids: 1 }], occupees).get('choisi');
    const tout = [...boitesDesCotes(m), ...prises];
    // Dans un WC, le nom tient toute la place : bleue, contre son mur bleu, elle se lit aussi bien de l'autre côté que dessous.
    // Plutôt sur un meuble que sur un autre chiffre.
    return porterLaPlace(trouver(tout) ?? (seul ? trouver(tout, enGlissant([0, 0.3, -0.3], [-1])) : undefined) ?? trouver(boitesDesCotes(m)) ?? places[0], m, mMots);
  };

  /*
    LES COUCHES QUI NE BOUGENT PAS SE GARDENT D'UN RENDU À L'AUTRE.

    Relevé des testeurs : « une simple sélection coûte de 75 à 170 ms » —
    choisir un mur, une pièce, un meuble redessinait tout le plan : le poché,
    les sols, les vingt-six meubles, l'appareillage, les cotes. Chaque couche
    est maintenant un élément mémoïsé : React reprend l'arbre de la veille
    tant que ce qu'elle dessine n'a pas changé, et une sélection ne refait
    que ce qu'elle colore. Leurs appuis lisent la sélection du moment par
    `actes` (une couche gardée ne doit pas répondre avec celle de la veille).
  */
  const coucheDesSols = useMemo(() => {
    if (!mTraits) return null;
    return (
      <>
        {/* Surface au sol : aplat + semis de points, pour la distinguer
            d'un coup d'œil des murs pochés en noir. */}
        {showSurfaces && trameDuSol && (
          <G>
            {parts.map((part) => {
              if (!part.surface || (manquants && !part.surface.exact)) return null;
              const contour = part.surface.pts.map(mTraits.toPx);
              const poly = contour.map((q) => `${q.x},${q.y}`).join(' ');
              return (
                <CacheEnVol key={part.roomId} piece={part.roomId}>
                  <G
                    onPress={
                      editable && onSelectRoom
                        ? () => {
                            /*
                              TOUCHER LE SOL QUAND UN MEUBLE EST TENU,
                              C'EST LE LÂCHER — pas choisir la pièce.
                              Relevé du patron : la surface captait
                              l'appui et ouvrait le bandeau de la pièce
                              par-dessus le meuble encore tenu. Un
                              geste, un effet : le premier appui lâche,
                              le suivant prend la pièce.
                            */
                            if (actes.current.selectedObjectId) {
                              onSelectObject?.(null);
                              return;
                            }
                            /*
                              ET TOUCHER LE SOL QUAND UN MUR EST CHOISI,
                              C'EST LE LÂCHER — relevé du patron :
                              « lorsqu'un mur est sélectionné, le clic
                              n'importe où sur la surface doit quitter la
                              sélection ».

                              La règle existait déjà pour le meuble ; le
                              mur, lui, restait pris, et l'appui ouvrait
                              le bandeau de la pièce PAR-DESSUS son menu.
                              Un geste, un effet : le premier appui
                              lâche, le suivant prend la pièce.
                            */
                            if (actes.current.selectedWallId) {
                              onSelectWall(null);
                              return;
                            }
                            if (actes.current.auPlusPres({ sol: part.surface!.pts })) return;
                            onSelectRoom(
                              part.roomId === actes.current.selectedRoomId ? null : part.roomId,
                            );
                          }
                        : undefined
                    }>
                    <Polygon
                      points={poly}
                      fill={fillOf(part.roomId)}
                      stroke="none"
                    />
                    {/*
                      LE SEMIS N'EST QU'UN OUTIL D'ÉDITION — revue de Léa,
                      Sophie et Chloé : la grille de points sur les sols
                      « fait brouillon / debug ». Elle sert à s'aligner en
                      posant ; en lecture, à l'aperçu du dossier, le sol
                      est un aplat net, comme sur le PDF. Et même en
                      édition elle se fait plus discrète.
                    */}
                    {editable ? (
                      // Deux clés : sans elles React reprenait le même tracé, et l'iPhone gardait les tirets du semis sur les lames.
                      <Path
                        key="semis"
                        testID={`semis-${part.roomId}`}
                        d={tracerLeSemis(contour, { ...trameDuSol, pas: trameDuSol.semis })}
                        fill="none"
                        stroke={c.inkFaint}
                        strokeOpacity={0.55}
                        strokeWidth={1.8}
                        strokeLinecap="round"
                        strokeDasharray={`0,${trameDuSol.semis}`}
                      />
                    ) : !planElec && matieres[part.roomId] === 'parquet' ? (
                      <Path
                        key="lames"
                        testID={`lames-${part.roomId}`}
                        d={tracerLesLames(contour, { ...trameDuSol, pas: trameDuSol.lame })}
                        fill="none"
                        stroke={c.ink}
                        strokeOpacity={0.09}
                        strokeWidth={0.6}
                      />
                    ) : null}
                    {!planElec && mTraits && decorDesMurs(part, poly, mTraits.scale)}
                  </G>
                </CacheEnVol>
              );
            })}
          </G>
        )}
      </>
    );
  }, [
    showSurfaces, trameDuSol, mTraits, parts, editable, onSelectRoom, onSelectObject, onSelectWall,
    fillOf, planElec, decorDesMurs, c, matieres, manquants,
  ]);

  /** Le meuble dont on cote les dégagements : le choisi, s'il se voit. */
  const meubleCote = selectedObjectId && showFurniture && showObjectDims ? meublesDuNiveau.find((x) => x.id === selectedObjectId) : undefined;
  const pieceReglee = meubleCote ? roomOf(meubleCote) : undefined;

  /** Pas de point du semis sous un nom : ils s'y lisaient comme de la ponctuation, « 3,40 ×· ». Le nom caché, ils reviennent. */
  const coucheDesFonds = useMemo(() => {
    if (!mMots || !editable || !showSurfaces || plafondEnMain) return null;
    return [...cartouches].map(([id, car]) => {
      if (car.rappel || id === pieceReglee) return null;
      const k = pleinCadre ? 1 : encreDuNom(view.zoom, car.echelle) / view.zoom;
      const q = milieuDuNom(car, mMots, k);
      // Au plus juste : à la largeur du cartouche, il passait sous la cloison et teintait la pièce d'à côté.
      const large = Math.max(...lignesDuNom(car, echelleImage, true).lignes.map((l) => l.large)) + 4;
      return (
        <CacheEnVol key={`fond-${id}`} piece={id}>
          <Rect
            testID="fond-du-nom"
            x={q.x - (large * k) / 2}
            y={q.y - (car.hpx * k) / 2}
            width={large * k}
            height={car.hpx * k}
            fill={fillOf(id)}
            pointerEvents="none"
          />
        </CacheEnVol>
      );
    });
  }, [mMots, editable, showSurfaces, plafondEnMain, pieceReglee, cartouches, fillOf, pleinCadre, view.zoom, echelleImage]);

  const coucheDesHalos = useMemo(() => {
    if (!mTraits) return null;
    return (
      <>
        {walls.map((w) => (
          <WallBody
            key={`halo-${w.id}`}
            wall={w}
            quad={quads.get(w.id)}
            mapping={mTraits}
            couche="halo"
            neuve={!!roomById.get(roomOf(w) ?? '')?.neuve}
            selected={false}
            onPress={editable ? appuiDuBord(w.id) : undefined}
          />
        ))}
      </>
    );
  }, [walls, quads, mTraits, roomById, editable, appuiDuBord]);

  const coucheDesMeubles = useMemo(() => {
    if (!mTraits) return null;
    return (
      <>
        {[...objects]
          // Ce qui est posé, après les meubles ; puis les tapis d'abord, les caissons sous plafond en dernier : ils sont au-dessus de tout.
          .sort((a, b) => Number(portesPar.has(a.id)) - Number(portesPar.has(b.id)))
          .sort((a, b) => rangDuDessin(a) - rangDuDessin(b))
          .sort((a, b) => passeDevant(a.id, devant, portesPar.get(a.id)) - passeDevant(b.id, devant, portesPar.get(b.id)))
          .sort((a, b) => Number(caches.has(a.id)) - Number(caches.has(b.id)))
          /*
            LE MEUBLE TENU SE DESSINE EN VOL — voir `SuitLeDoigt`. À sa
            place dans l'ordre du dessin : il ne passe ni devant ni
            derrière les autres parce qu'on le glisse. TOUS passent par
            lui désormais : la pièce qu'on glisse emporte les siens
            (voir `store/planEnVol`), et chacun ne se rend que s'il bouge.
          */
          .map((meuble) => (
            <SuitLeDoigt key={meuble.id} objet={meuble} render={dessinerMeuble} />
          ))}
      </>
    );
  }, [objects, mTraits, dessinerMeuble, devant, portesPar, caches]);

  /*
    CEUX QUI RETIENNENT LA MESURE, CERNÉS DE ROUGE — tranché par les
    superviseurs : la phrase nommait « une table de chevet », et personne ne
    savait laquelle. Par-dessus tous les meubles : celui du dessus serait caché
    sous le meuble choisi.
  */
  const coucheDuRetenu =
    mTraits && showFurniture && aGlisser.size > 0
      ? meublesDuNiveau
          .filter((o) => aGlisser.has(o.id))
          .map((meuble) => (
            <SuitLeDoigt
              key={meuble.id}
              objet={meuble}
              render={(o) => {
                const f = footprintOf(o, partOf, facesPlan);
                const p = mTraits.toPx({ x: f.cx, z: f.cz });
                const [w, d] = [f.width * mTraits.scale, f.depth * mTraits.scale];
                return (
                  <Rect
                    testID={`cerne-${o.id}`}
                    x={-w / 2}
                    y={-d / 2}
                    width={w}
                    height={d}
                    rx={1.5}
                    transform={`translate(${p.x}, ${p.y}) rotate(${((f.yaw + rotTraits) * 180) / Math.PI})`}
                    fill="none"
                    stroke={c.danger}
                    // Le trait du meuble choisi, en rouge : plus épais, il pesait plus que lui.
                    strokeWidth={2.5}
                    pointerEvents="none"
                  />
                );
              }}
            />
          ))
      : null;

  const coucheDesPrises = useMemo(() => {
    if (!mTraits) return null;
    return (
      <>
        {onSelectObject &&
          prenable &&
          objects
            .map((o) => ({ o, f: footprintOf(o, partOf, facesPlan) }))
            .sort((a, b) => b.f.width * b.f.depth - a.f.width * a.f.depth)
            .map(({ o, f }) => {
              const ctr = mTraits.toPx({ x: f.cx, z: f.cz });
              const w = f.width * mTraits.scale;
              const d = f.depth * mTraits.scale;
              const nom = nomsDesMeubles.get(o.id) ?? '';
              return (
                <Rect
                  key={`prise-${f.id}`}
                  // Sans lui, le meuble a un nom que VoiceOver ne trouve jamais. En lecture, vingt-six meubles sépareraient les pièces des boutons.
                  accessible={editable}
                  accessibilityLabel={/^meuble /i.test(nom) ? nom : `Meuble ${nom}`}
                  x={-w / 2}
                  y={-d / 2}
                  width={w}
                  height={d}
                  fill="transparent"
                  transform={`translate(${ctr.x}, ${ctr.y}) rotate(${
                    ((f.yaw + rotTraits) * 180) / Math.PI
                  })`}
                  onPress={() =>
                    actes.current.toucher(actes.current.cibleDuMeuble(o.id), () =>
                      onSelectObject(o.id === actes.current.selectedObjectId ? null : o.id),
                    )
                  }
                />
              );
            })}
      </>
    );
  }, [onSelectObject, prenable, editable, objects, nomsDesMeubles, partOf, facesPlan, mTraits, rotTraits]);

  const coucheDesMassifs = useMemo(() => {
    if (!mTraits) return null;
    return (
      <>
        {massifs.map((contour, i) => (
          <Polygon
            key={`massif-${i}`}
            points={contour
              .map((p) => mTraits.toPx(p))
              .map((p) => `${p.x},${p.y}`)
              .join(' ')}
            fill={c.ink}
            accessible={editable && !!onRecoin}
            accessibilityLabel="Recoin fermé"
            // Un placard fermé sans porte se poche aussi : un appui le déclare.
            onPress={
              editable && onRecoin
                ? () =>
                    onRecoin({
                      x: contour.reduce((t, p) => t + p.x, 0) / contour.length,
                      z: contour.reduce((t, p) => t + p.z, 0) / contour.length,
                    })
                : undefined
            }
          />
        ))}
      </>
    );
  }, [massifs, mTraits, c, editable, onRecoin]);

  const coucheDuFiligrane = useMemo(() => {
    if (!mTraits) return null;
    return (
      <>
        {(filigrane ?? []).map((w) => {
          const a = mTraits.toPx(w.a);
          const b = mTraits.toPx(w.b);
          return (
            <Line
              key={`sous-${w.id}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={c.ink}
              strokeOpacity={0.16}
              strokeWidth={5}
              strokeLinecap="round"
              // L'autre niveau se regarde, il ne se touche pas : posé sur les meubles, il avalait leurs appuis.
              pointerEvents="none"
            />
          );
        })}
      </>
    );
  }, [filigrane, mTraits, c]);

  // La maçonnerie, d'un seul tenant : voir `pocheDesMurs` — et pendant un geste, `CoucheDuPoche`.
  const coucheDuPoche = useMemo(
    () =>
      mTraits ? (
        <CoucheDuPoche
          murs={mursPoses}
          baies={openings}
          parts={parts}
          roomById={roomById}
          poche={poche}
          onAppui={appuiDuPoche}
          natures={corpsDeNature}
          mapping={mTraits}
          c={c}
        />
      ) : null,
    [mursPoses, openings, parts, roomById, poche, corpsDeNature, mTraits, appuiDuPoche, c],
  );

  const coucheDesMurs = useMemo(() => {
    if (!mTraits) return null;
    return (
      <>
        {walls.map((w) => (
          <SuitLeMur
            key={w.id}
            wall={w}
            quad={quads.get(w.id)}
            mapping={mTraits}
            sansCorps
            exterieur={dehorsDesMurs.get(w.id)}
            /* Une piece qu'on vient de poser et qu'on n'a pas encore
               lachee : son trait reste ouvert. Voir `WallBody`. */
            neuve={!!roomById.get(roomOf(w) ?? '')?.neuve}
            selected={editable && (murTenu ? murTenu.ids.includes(w.id) : w.id === selectedWallId)}
            onPress={editable ? appuiDuMur(w.id) : undefined}
          />
        ))}
      </>
    );
  }, [
    walls, quads, mTraits, dehorsDesMurs, roomById, editable, selectedWallId, murTenu, appuiDuMur,
  ]);

  /*
    ON RÈGLE LE MEUBLE, LES MURS DE SA PIÈCE SE TAISENT, comme son nom : ses
    distances et ses poignées tombaient sur « 3,53 m » (refus du design,
    31/12/2026). Elles reviennent dès qu'on le lâche.
  */
  const mursTus = useMemo(
    () => new Set(pieceReglee ? partOf.get(pieceReglee)?.walls.map((w) => w.id) : []),
    [pieceReglee, partOf],
  );

  /** Les côtés de la pièce choisie qui se tirent au doigt. */
  const poignees = useMemo(() => {
    const contour = editable && selectedRoomId ? partOf.get(selectedRoomId)?.surface?.pts : undefined;
    if (!selectedRoomId || !contour || contour.length < 3) return null;
    const ids = new Set(roomById.get(selectedRoomId)?.wallIds ?? []);
    // Les murs de la pièce, comme les compte `resizeRoomSide`.
    const murs = walls.filter((w) => (ids.size > 0 ? ids.has(w.id) : roomOf(w) === selectedRoomId));
    const cotes = COTES_DE_LA_PIECE.filter(({ k, bord }) => coteQuiSeTire(murs, rooms, selectedRoomId, k, bord));
    return cotes.length > 0 ? { roomId: selectedRoomId, contour, murs, cotes } : null;
  }, [editable, selectedRoomId, partOf, roomById, walls, rooms]);
  /** La poignée prend la place d'une cote : la cote s'efface devant elle. */
  const sousUnePoignee = useCallback(
    (p: { x: number; y: number }) =>
      !!poignees && !!mMots && placesDesPoignees(boiteDe(poignees.contour), poignees.cotes, mMots).some((q) => Math.hypot(q.at.x - p.x, q.at.y - p.y) < 30),
    [poignees, mMots],
  );

  /** Le mur choisi n'a qu'une cote, la bleue : celles de ses morceaux s'effacent sous elle. */
  const cotesDuTenu = useCallback(
    ({ w, e }: MurCote) => (murTenu ? (e?.ids ?? [w.id]).every((id) => murTenu.ids.includes(id)) : w.id === selectedWallId),
    [murTenu, selectedWallId],
  );

  /** Les cotes, chacune sur son papier : le mur entier de loin, ses tronçons de près, les totales, les écarts du plafond. */
  const motsDesCotes = useMemo(() => {
    const out: MotDeLaCouche[] = [];
    if (!mMots || !showMeasures) return out;
    for (const m of mursCotes) {
      const { cle, w, e } = m;
      const pose = posesDesCotes.get(`w:${cle}`);
      if (!pose || cotesDuTenu(m) || (e?.ids ?? [w.id]).some((id) => mursTus.has(id)) || sousUnePoignee(pose)) continue;
      out.push({
        cle: `w:${cle}`,
        en: pose,
        mot: (
          <CoteDuMur
            wall={w}
            mapping={mMots}
            place={pose}
            longueur={longueurEcrite(m, pose)}
            longueurEnVol={e ? (_id, plan) => entierEnVol(e, plan) : longueurEnVol}
            fixe={!!e}
            selected={false}
            corps={corpsDesCotes.mur}
          />
        ),
      });
    }
    for (const { cle, w, e } of detail ? mursCotes : []) {
      if ((e?.ids ?? [w.id]).some((id) => mursTus.has(id))) continue;
      const { angle } = lectureDuTrait(mMots.toPx(w.a), mMots.toPx(w.b), mMots.tour);
      (runsAuNu.get(cle) ?? []).forEach((run, ri) => {
        // Où elle s'écrit, et si elle s'écrit : le placement a déjà tranché.
        const pose = posesDesCotes.get(`r:${cleDuTroncon(cle, ri)}`);
        if (!pose || sousUnePoignee(pose)) return;
        out.push({
          cle: `r:${cleDuTroncon(cle, ri)}`,
          en: pose,
          mot: (
            // Les cotes d'un mur tiré reviennent au lâcher, à leur place.
            <CacheEnVol mur={w.id}>
              <CoteEcrite
                place={pose}
                angle={angle}
                texte={longueurDuTroncon(w, ri, pose, cle).toFixed(2).replace('.', ',')}
                corps={corpsDesCotes.troncon}
                teinte={run.kind === 'mur' ? c.inkSoft : c.bleuTexte}
                trait={c.inkFaint}
                fond={c.surface}
                voile={0.92}
              />
            </CacheEnVol>
          ),
        });
      });
    }
    for (const e of ecartsDesCotes) {
      const pose = posesDesCotes.get(e.id)!;
      out.push({
        cle: e.id,
        en: pose,
        mot: <CoteEcrite place={pose} angle={e.angle} texte={e.texte} corps={TAILLE_ECART} teinte={c.inkSoft} fond={c.surface} />,
      });
    }
    for (const t of cotesTotales) {
      const { a, b } = t;
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      out.push({
        cle: `t:${t.cle}`,
        en: m,
        mot: (
          <CoteEcrite
            place={m}
            angle={lectureDuTrait(a, b, mMots.tour).angle}
            texte={`${t.longueur.toFixed(2).replace('.', ',')} m`}
            corps={corpsDesCotes.totale}
            gras={pleinCadre ? '700' : '600'}
            teinte={pleinCadre ? c.ink : c.inkSoft}
            fond={c.surface}
            marge={3}
            rond={0}
          />
        ),
      });
    }
    return out;
  }, [
    mursCotes, mMots, showMeasures, posesDesCotes, ecartsDesCotes, cotesTotales, detail, runsAuNu, longueurEcrite, entierEnVol,
    longueurDuTroncon, longueurEnVol, cotesDuTenu, mursTus, sousUnePoignee, c, corpsDesCotes, pleinCadre,
  ]);

  const coucheDesReperes = useMemo(() => {
    if (!mMots) return null;
    return (
      <>
        {reperesBaies.map((r) => {
          // Accroché à la face du mur, douze points plus loin : le mur grandit, l'écart non.
          const face = mMots.toPx({ x: r.m.x + (r.n.x * WALL_T) / 2, z: r.m.z + (r.n.z * WALL_T) / 2 });
          const decale = WALL_T / 2 + 12 / mMots.scale;
          const p = mMots.toPx({ x: r.m.x + r.n.x * decale, z: r.m.z + r.n.z * decale });
          const larg = 8 + r.texte.length * 6.4;
          return (
            <EtiquetteDuPlan
              key={`repere-${r.id}`}
              ancre={face}
              boite={{ x: p.x - larg / 2 - 1, y: p.y - 8.5, w: larg + 2, h: 17 }}
              mots={r.texte}
              droit>
            <G pointerEvents="none" testID={`repere-${r.texte}`}>
              <Rect pointerEvents="none" x={p.x - larg / 2} y={p.y - 7.5} width={larg} height={15} rx={4} fill={c.surface} stroke={c.blue} strokeWidth={1} />
              <SvgText x={p.x} y={p.y + 3.6} fontSize={10} fontWeight="700" fill={c.bleuTexte} textAnchor="middle">
                {r.texte}
              </SvgText>
            </G>
            </EtiquetteDuPlan>
          );
        })}
      </>
    );
  }, [reperesBaies, mMots, c]);

  const coucheDesRetours = useMemo(() => {
    if (!mTraits) return null;
    return (
      <>
        {editable &&
          walls.map((w) =>
            (retours.get(w.id) ?? []).map((run, ri) => {
              const pts = runQuad(w, run)
                .map((p) => mTraits.toPx(p))
                .map((p) => `${p.x},${p.y}`)
                .join(' ');
              return (
                <Polygon
                  key={`pier-hit-${w.id}-${ri}`}
                  // Un mur percé reste UN mur : VoiceOver ne l'annonce qu'une fois.
                  accessible={ri === 0}
                  accessibilityLabel={partieDe?.ids.includes(w.id) ? 'Une partie de ce mur' : 'Mur'}
                  points={pts}
                  fill="transparent"
                  stroke="transparent"
                  // 18 px de halo débordaient de NEUF pixels dans la
                  // pièce : un meuble plaqué contre le mur tombait
                  // dedans, et c'est le mur qui se sélectionnait. Il
                  // se vise sur sa maçonnerie, pas au large.
                  strokeWidth={6}
                  onPress={() => {
                    // Son bord dépasse de trois points sur le meuble adossé, qu'on voit.
                    if (!actes.current.auPlusPres({ mur: true })) actes.current.appuiSurLeMur(w.id);
                  }}
                />
              );
            }),
          )}
      </>
    );
  }, [editable, walls, retours, runQuad, mTraits, partieDe]);

  const coucheDesPhotos = useMemo(() => {
    if (!mMots) return null;
    return (
      <>
        {photos?.filter((ph) => !ph.auto).map((ph) => {
          const w = wallById.get(ph.wallId);
          if (!w) return null;
          const face = wallFace(w, quads.get(w.id), interiorSide(w, walls));
          const p = facePoint(face, faceX(face, ph.along), 0.14);
          const q = mMots.toPx(p);
          return (
            /*
              LE REPÈRE D'UNE PHOTO — l'appareil du jeu commun.

              Relevé du patron, lien à l'appui :
              `svgrepo.com/svg/525723/camera`, « utilise cette icône là
              où il y a la photo en icône pour la photo de mur ». C'est
              `solar:camera-bold`, celle que porte déjà la sortie
              « Image » : le même objet, le même dessin.

              Il était dessiné à la main — un rectangle et un rond au
              trait — et c'était le seul pictogramme de l'app à ne pas
              venir du jeu : posé à côté des silhouettes pleines, il se
              lisait comme un cadre vide.

              La pastille claire dessous reste : la silhouette est
              pleine, et sur un mur poché en noir elle disparaîtrait.
            */
            <EtiquetteDuPlan key={`photo-${ph.id}`} ancre={q} boite={{ x: q.x - 11, y: q.y - 11, w: 22, h: 22 }} mots="photo" droit>
            <G>
              <Circle
                cx={q.x}
                cy={q.y}
                r={10}
                fill={c.surface}
                stroke={c.line}
                strokeWidth={1}
              />
              <G
                transform={`translate(${q.x - 6.5} ${q.y - 6.5}) scale(${13 / 24})`}>
                <Path d={SOLAIRES.image} fill={c.ink} fillRule="evenodd" />
              </G>
            </G>
            </EtiquetteDuPlan>
          );
        })}
      </>
    );
  }, [photos, wallById, quads, walls, mMots, c]);

  const coucheDesTotales = useMemo(() => {
    if (cotesTotales.length === 0 || !mTraits || !mMots) return null;
    return (
      <G testID="cotes-totales" pointerEvents="none">
        {cotesTotales.map(({ cle, ...bouts }) => {
          const [a, b] = [bouts.a, bouts.b].map((p) => mTraits.toPx(mMots.toMeters(p)));
          const t = { cle, a, b };
          const dx = t.b.x - t.a.x;
          const dy = t.b.y - t.a.y;
          const l = Math.hypot(dx, dy) || 1;
          const u = { x: dx / l, y: dy / l };
          // Une pointe ouverte à chaque bout, tournée vers le mur qu'elle touche.
          const pointe = (q: { x: number; y: number }, s: number) =>
            `M${(q.x + s * (u.x * 5 - u.y * 3)).toFixed(1)} ${(q.y + s * (u.y * 5 + u.x * 3)).toFixed(1)}` +
            ` L${q.x.toFixed(1)} ${q.y.toFixed(1)}` +
            ` L${(q.x + s * (u.x * 5 + u.y * 3)).toFixed(1)} ${(q.y + s * (u.y * 5 - u.x * 3)).toFixed(1)}`;
          return (
              <Path
                key={t.cle}
                pointerEvents="none"
                d={`M${t.a.x.toFixed(1)} ${t.a.y.toFixed(1)} L${t.b.x.toFixed(1)} ${t.b.y.toFixed(1)} ${pointe(t.a, 1)} ${pointe(t.b, -1)}`}
                stroke={c.inkSoft}
                strokeWidth={1}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
          );
        })}
      </G>
    );
  }, [cotesTotales, mTraits, mMots, c]);

  /** Les vantaux de chaque porte, sur la feuille des traits : ce qu'on dessine, et ce que le doigt atteint. */
  const battants = useMemo(() => {
    const out = new Map<string, { pivot: { x: number; y: number }; bout: { x: number; y: number }; autre: { x: number; y: number }; r: number; sens: number }[]>();
    if (!mTraits) return out;
    /*
      OÙ S'OUVRE LE VANTAIL : vers la pièce, jamais vers le mur.

      Le pivot se met du côté du dormant le plus proche d'un angle
      — c'est ainsi qu'on pose une porte, pour que le battant se
      range contre le mur. Faute de mieux, le premier bout fait
      l'affaire : ce qui compte, c'est le SENS d'ouverture.
    */
    for (const o of openings) {
      const a = mTraits.toPx(o.a);
      const b = mTraits.toPx(o.b);
      // Garage, placard et portes coulissantes ne battent pas (voir `bat`).
      if (o.type !== 'door' || !bat(o)) continue;
      // Vers la pièce de la porte, sondée des deux côtés de la baie
      // (voir `normaleVersLaPiece`).
      const versPiece = normaleVersLaPiece(o, [...partOf.values()]);
      if (!versPiece) continue;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const ex = b.x - a.x;
      const ey = b.y - a.y;
      const r = Math.hypot(ex, ey);
      if (r < 6) continue;
      // La normale écran tournée vers l'intérieur de la pièce : la
      // normale du plan, portée à l'écran.
      const o0 = mTraits.toPx(o.a);
      const o1 = mTraits.toPx({ x: o.a.x + versPiece.x, z: o.a.z + versPiece.z });
      const ln = Math.hypot(o1.x - o0.x, o1.y - o0.y) || 1;
      let n = { x: (o1.x - o0.x) / ln, y: (o1.y - o0.y) / ln };
      // Une porte qui ouvre vers l'AUTRE pièce : le vantail
      // bascule de l'autre côté du dormant. Fréquent sur un
      // placard, un cellier, une porte palière.
      if (o.versExterieur) n = { x: -n.x, y: -n.y };
      /*
        LE PIVOT N'EST PLUS LE PREMIER BOUT VENU.

        Il l'était : celui que le scan avait livré en premier. Deux
        portes voisines tombant du même côté, leurs quarts de
        cercle se croisaient — le plan racontait un contact qui
        n'existe pas. `pivotsDesBattants` les range dos à dos.
      */
      const vantail = (pivot: { x: number; y: number }, opp: { x: number; y: number }) => {
        const rv = Math.hypot(opp.x - pivot.x, opp.y - pivot.y);
        const bout = { x: pivot.x + n.x * rv, y: pivot.y + n.y * rv };
        // Sens de l'arc : celui qui ramène le battant sur le dormant.
        const croix = n.x * (opp.y - pivot.y) - n.y * (opp.x - pivot.x);
        return { pivot, bout, autre: opp, r: rv, sens: croix > 0 ? 1 : 0 };
      };
      // La porte à deux vantaux : chacun de son tableau jusqu'au milieu.
      const paire = aDeuxVantaux(o) ? [vantail(a, { x: mx, y: my }), vantail(b, { x: mx, y: my })] : null;
      const cote = pivots.get(o.id) === 'b' ? b : a;
      out.set(o.id, paire ?? [vantail(cote, cote === a ? b : a)]);
    }
    return out;
  }, [openings, mTraits, partOf, pivots]);
  /*
    L'ARC CHOISIT SA PORTE — à quatorze points du mur, dans l'arc qu'on voit, le
    doigt ne trouvait rien. Tout ce que le vantail balaie répond, mais au rang
    du sol : un mur, un meuble, un nom posé là passent avant, et le plan se
    déplace sous le doigt comme ailleurs.
  */
  const doigtsDesArcs = useMemo(() => {
    if (!prenable || !onSelectOpening) return null;
    return [...battants].map(([id, vantaux]) => (
      <CacheEnVol key={`doigt-arc-${id}`} baie={id}>
        <Path
          testID={`doigt-arc-${id}`}
          d={vantaux.map(arcDuVantail).map((x) => `${x} Z`).join(' ')}
          fill="transparent"
          onPress={() => {
            if (actes.current.pincementRate()) return;
            onSelectOpening(editable && id === selectedOpeningId ? null : id);
          }}
        />
      </CacheEnVol>
    ));
  }, [battants, prenable, editable, onSelectOpening, selectedOpeningId]);

  // Sans galandage, glisser un mur ne redessine pas les baies pour autant.
  const mursDesCaissons = openings.some((o) => o.modele === 'galandage') ? walls : AUCUN_MUR;
  const coucheDesBaies = useMemo(() => {
    if (!mTraits) return null;
    return (
      <>
        {openings.map((o) => {
          /*
            LA BAIE EST UN VIDE DANS LE POCHÉ — plus un aplat posé sur le
            noir pour l'effacer (voir `pocheDesMurs`). La menuiserie se
            dessine DANS l'épaisseur réelle du mur, façade comprise : ses
            deux faces, en traits fins, comme sur un plan d'architecte.
          */
          const baie = baieDuPoche.get(o.id);
          const face = (cote: 1 | -1) =>
            baie
              ? [baie.a, baie.b].map((p) =>
                  mTraits.toPx({
                    x: p.x + baie.n.x * cote * (cote > 0 ? baie.plus : baie.moins),
                    z: p.z + baie.n.z * cote * (cote > 0 ? baie.plus : baie.moins),
                  }),
                )
              : null;
          const vitre = (decalage: number) =>
            baie
              ? [baie.a, baie.b].map((p) =>
                  mTraits.toPx({ x: p.x + baie.n.x * decalage, z: p.z + baie.n.z * decalage }),
                )
              : null;
          const a = mTraits.toPx(o.a);
          const b = mTraits.toPx(o.b);
          const color = colorOpenings
            ? o.type === 'door'
              ? c.amber
              : c.sky
            : c.inkFaint;
          // Hors de l'édition, plus rien n'est choisi : le bleu restait après « Terminer ».
          const choisie = editable && o.id === selectedOpeningId;
          const coulissants = baie ? traitsCoulissants(o, baie, coteDuPanneau(o, [...partOf.values()])) : null;
          const battant = battants.get(o.id);
          return (
            <CacheEnVol key={o.id} baie={o.id}>
              <G
                testID={`baie-${o.id}`}
                // L'arc de la porte, muet, faisait répondre tout son débattement, meubles compris.
                pointerEvents={GROUPE_MUET}
                accessible={editable}
                accessibilityLabel={actes.current.cibleDeLaBaie(o.id).libelle}
                onPress={
                  prenable && onSelectOpening
                    ? () => actes.current.toucher(actes.current.cibleDeLaBaie(o.id), () => actes.current.appuiSurLaBaie(o.id))
                    : undefined
                }>
                {/* Cible tactile : une menuiserie fait 3 px d'épaisseur. */}
                <LigneAViser x1={a.x} y1={a.y} x2={b.x} y2={b.y} marge={26} />
                {/* Et d'une face du mur à l'autre : de près, la façade sortait de cette ligne (voir `viserJuste`). */}
                {baie && <Polygon testID={`trouee-${o.id}`} points={[...face(1)!, ...face(-1)!.reverse()].map((p) => `${p.x},${p.y}`).join(' ')} fill="transparent" stroke="none" />}
                {/* Les deux faces du tableau : le dormant, en traits fins, dans
                    le bleu doux des fenêtres (voir `ui/encreElec`). */}
                {o.type === 'window' &&
                  [face(1), face(-1)].map((f, i) =>
                    f ? (
                      <Line
                        key={`f${i}`}
                        x1={f[0].x}
                        y1={f[0].y}
                        x2={f[1].x}
                        y2={f[1].y}
                        stroke={choisie ? c.blue : bleuFenetre(c)}
                        strokeWidth={1.2}
                      />
                    ) : null,
                  )}
                {/* Ses volets, ouverts : les battants contre la façade, ou le tablier roulé en tireté. */}
                {volets.get(o.id)?.map((t, i) => (
                  <Path
                    key={`volet${i}`}
                    testID={`volet-${o.id}`}
                    d={t.pts.map((p, k) => `${k ? 'L' : 'M'} ${mTraits.toPx(p).x} ${mTraits.toPx(p).y}`).join(' ')}
                    fill="none"
                    stroke={choisie ? c.blue : bleuFenetre(c)}
                    strokeWidth={1}
                    strokeDasharray={t.tirete ? '4,3' : TRAIT_PLEIN}
                  />
                ))}
                {/* Le vitrage : deux traits serrés au cœur du mur. */}
                {o.type === 'window' && !coulissants &&
                  [0.015, -0.015].map((d, i) => {
                    const v = vitre((baie?.coeur ?? 0) + d) ?? [a, b];
                    return (
                      <Line
                        key={`v${i}`}
                        x1={v[0].x}
                        y1={v[0].y}
                        x2={v[1].x}
                        y2={v[1].y}
                        stroke={choisie ? c.blue : bleuFenetre(c)}
                        strokeWidth={choisie ? 2 : 1.1}
                      />
                    );
                  })}
                {/* Un passage sans porte : son linteau, en tireté. */}
                {((o.type !== 'window' && o.type !== 'door') || o.garage) &&
                  [face(1), face(-1)].map((f, i) =>
                    f ? (
                      <Line
                        key={`p${i}`}
                        x1={f[0].x}
                        y1={f[0].y}
                        x2={f[1].x}
                        y2={f[1].y}
                        stroke={c.inkFaint}
                        strokeWidth={1}
                        strokeDasharray="4,3"
                      />
                    ) : null,
                  )}
                {/* La porte de garage : son tablier fermé, dans la trouée. */}
                {o.type === 'door' && o.garage && (
                  <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={choisie ? c.blue : color} strokeWidth={1.4} />
                )}
                {/* Ce qui coulisse : porte, galandage, placard, baie (voir `traitsCoulissants`). */}
                {coulissants?.map((t, i) => {
                  const trait = choisie ? c.blue : o.type === 'window' ? bleuFenetre(c) : color;
                  const d = `M ${t.pts
                    .map((p) => mTraits.toPx(p))
                    .map((p) => `${p.x} ${p.y}`)
                    .join(' L ')}`;
                  return (
                    <Path
                      key={`c${i}`}
                      testID={`coulisse-${o.id}`}
                      d={d}
                      // Le caisson se lit en clair dans le noir du mur, en pointillé comme tout ce qui est caché.
                      stroke={t.role === 'poche' ? (dansUnMurClair(t.pts, mursDesCaissons) ? c.ink : c.surface) : trait}
                      strokeWidth={t.role === 'course' ? 1 : 1.1}
                      strokeDasharray={t.role === 'course' ? '4,3' : t.role === 'poche' ? '3,2' : TRAIT_PLEIN}
                      fill={t.role === 'vantail' && o.type === 'door' ? c.surface : 'none'}
                    />
                  );
                })}
                {/* Le meneau d'une fenêtre à deux battants choisie au catalogue. */}
                {(o.modele === 'deux' || o.modele === 'portefenetre') && (() => {
                  const [f1, f2] = [face(1), face(-1)];
                  if (!f1 || !f2) return null;
                  const m = (f: { x: number; y: number }[]) => ({ x: (f[0].x + f[1].x) / 2, y: (f[0].y + f[1].y) / 2 });
                  const [p, q] = [m(f1), m(f2)];
                  return <Line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={choisie ? c.blue : bleuFenetre(c)} strokeWidth={1.1} />;
                })()}
                {/* La baie choisie : soulignée, quel que soit son genre. */}
                {choisie && o.type !== 'window' && (
                  <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={c.blue} strokeWidth={4} strokeLinecap="butt" />
                )}
                {/*
                  LE VANTAIL ET SON ARC.

                  Une porte, sur un plan, ce n'est pas un trait dans un
                  mur : c'est un battant et le quart de cercle qu'il
                  balaie. C'est ce qui dit de quel côté elle s'ouvre — donc
                  où l'on peut poser un interrupteur, et où rien ne doit
                  traîner. Tous les plans du métier le dessinent ; le nôtre
                  ne le faisait pas.
                */}
                {o.type === 'door' && battant && (
                  <SuitLeVol
                    render={(enVol) => {
                      const bloquee = enVol && bloqueesEnVol ? bloqueesEnVol(enVol).has(o.id) : !!portesBloquees?.has(o.id);
                      const arcs = battant.map(arcDuVantail);
                      const arc = arcs.join(' ');
                      return (
                        <>
                          {/* Un meuble dans le battant : la surface balayée
                              se teinte, la porte ne s'ouvre plus en grand. */}
                          {bloquee && (
                            <Path d={arcs.map((x) => `${x} Z`).join(' ')} fill={c.danger} fillOpacity={0.12} stroke="none" pointerEvents="none" />
                          )}
                          <Path
                            d={arc}
                            fill="none"
                            stroke={choisie ? c.blue : bloquee ? c.danger : color}
                            strokeWidth={bloquee ? 1.8 : 1.2}
                            strokeLinecap="round"
                            opacity={0.9}
                            // Le doigt le trouve plus bas, au rang du sol (voir `doigtsDesArcs`).
                            pointerEvents="none"
                          />
                        </>
                      );
                    }}
                  />
                )}
              </G>
            </CacheEnVol>
          );
        })}
      </>
    );
  }, [
    mursDesCaissons,
    openings, baieDuPoche, volets, mTraits, colorOpenings, c, selectedOpeningId, partOf, battants,
    portesBloquees, bloqueesEnVol, editable, prenable, onSelectOpening,
  ]);

  /** Les écarts gardés : le calque du plafond en trace la ligne, leur chiffre s'écrit avec les cotes. */
  const cleDesEcarts = cotesArbitrees.ecarts.map((e) => e.id).join(' ');
  // Tant que ce sont les mêmes, tout l'appareillage n'a pas à se redessiner.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ecartsGardes = useMemo(() => new Set(cotesArbitrees.ecarts.map((e) => e.id)), [cleDesEcarts]);
  const coucheElectrique = useMemo(() => {
    if (!mTraits) return null;
    return (
      <>
        {/*
          LE DÉTECTEUR D'OUVERTURE : « DO » en bleu, dans la baie, côté
          pièce — comme le plan d'architecte l'écrit.
        */}
        {showFixtures &&
          openings
            .filter((o) => o.detecteur)
            .map((o) => {
              const g = mTraits.toPx(placeDuDetecteur(o, partOf.get(roomOf(o))?.labelAt));
              const t = Math.max(6, Math.min(10, mTraits.scale * 0.1));
              return (
                <G key={`do-${o.id}`} pointerEvents="none">
                  <Rect
                    pointerEvents="none"
                    x={g.x - t * 1.2}
                    y={g.y - t * 0.65}
                    width={t * 2.4}
                    height={t * 1.3}
                    rx={t * 0.3}
                    fill={c.surface}
                    stroke={C_LED}
                    strokeWidth={0.9}
                  />
                  <SvgText x={g.x} y={g.y + t * 0.36} fontSize={t} fontWeight="800" fill={C_LED} textAnchor="middle">
                    DO
                  </SvgText>
                </G>
              );
            })}

        {/*
          LES GAINES : un filet tireté, du tableau à chaque appareil, en
          droite ligne au plafond. Son tracé est celui du métré porté au
          devis, pas une illustration.

          ELLES PASSENT SOUS LE PLAFOND, ET PLUS SEULEMENT SOUS LES
          APPAREILS — relevé du patron : « les chiffres sont cachés par
          le passage de la gaine, les pointillés gênent la lecture de la
          cote entre spots ».

          Elles étaient dessinées ENTRE le calque du plafond et celui des
          appareils : les tiretés se peignaient donc par-dessus les cotes
          de spots, qu'aucune plaque opaque ne pouvait protéger — une
          plaque ne protège rien de ce qui vient après elle. Elles
          remontent d'un cran. La règle ne change pas, elle s'applique
          simplement à un calque de plus : un CHEMINEMENT passe sous ce
          qui l'annote.
        */}
        {/* Une « RJ45 + prise » a deux gaines : le rang les distingue. */}
        {cableRoutes?.map((r, i) => (
          <Polyline
            key={`gaine-${i}-${r.id}`}
            points={r.path
              .map((p) => {
                const q = mTraits.toPx(p);
                return `${q.x},${q.y}`;
              })
              .join(' ')}
            fill="none"
            // La teinte du circuit, celle-là même que porte le schéma du
            // PDF : on suit un tracé à l'œil avant de lire son repère.
            stroke={
              circuitMarks?.get(r.id)
                ? markColor(circuitMarks.get(r.id)!)
                : c.blue
            }
            strokeWidth={1.6}
            strokeDasharray="7 4"
            strokeLinejoin="round"
            strokeLinecap="round"
            opacity={0.75}
          />
        ))}
        {/*
          LES RETOMBÉES, AU PIED DU TRACÉ — relevé du patron : « très
          souvent on passe par le plafond, et pas les murs, sauf pour les
          retombées vers les points d'élec ». Le tireté est la traversée
          au plafond ; le petit triangle plein, pointe en bas, dit qu'ici
          la gaine DESCEND le long du mur, jusqu'à la boîte. Même symbole
          que le PDF — et pas le cercle barré, qui est le point lumineux.
        */}
        {cableRoutes?.map((r, i) => {
          if (r.pose?.kind !== 'plafond' || r.pose.jusqua === undefined) return null;
          const fin = r.path[r.path.length - 1];
          if (!fin) return null;
          const q = mTraits.toPx(fin);
          const teinte = circuitMarks?.get(r.id)
            ? markColor(circuitMarks.get(r.id)!)
            : c.blue;
          // L'axe vertical de l'écran descend : la pointe est en y + k.
          const k = 4;
          return (
            <Polygon
              key={`retombee-${i}-${r.id}`}
              points={`${q.x - k},${q.y - k * 0.75} ${q.x + k},${q.y - k * 0.75} ${q.x},${q.y + k}`}
              fill={teinte}
              stroke={c.surface}
              strokeWidth={0.8}
              opacity={0.9}
            />
          );
        })}
        <CeilingLayer
          ecartsGardes={ecartsGardes}
          ceiling={modeElec ? ceiling : undefined}
          showCeiling={showCeiling}
          selectedCeilingId={selectedCeilingId}
          selectedCeilingRow={selectedCeilingRow}
          /* Le bouton « Cotes » vaut aussi pour le plafond : les écarts
             d'une ligne de spots s'y lisent comme ceux d'un mur. */
          showMeasures={showMeasures}
          onSelectCeiling={
            onSelectCeiling ? choisirAuPlafond : undefined
          }
          fixtures={showFixtures ? fixtures : VIDE}
          walls={walls}
          quads={quads}
          partOf={partOf}
          mapping={mTraits}
          frame={frame}
          encre={encre}
          c={c}
        />

        <FixtureLayer
          fixtures={showFixtures ? fixtures : VIDE}
          circuitMarks={circuitMarks}
          walls={walls}
          quads={quads}
          mapping={mTraits}
          viewRot={rotTraits}
          elecLod={elecLod}
          navigating={false}
          onSelectFixture={
            onSelectFixture ? choisirLAppareil : undefined
          }
          encre={encre}
          dehors={dehorsDesMurs}
          c={c}
        />
      </>
    );
  }, [
    showFixtures, openings, partOf, mTraits, c, cableRoutes, circuitMarks, ecartsGardes,
    ceiling, showCeiling, selectedCeilingId, selectedCeilingRow, showMeasures, onSelectCeiling,
    choisirAuPlafond, fixtures, walls, quads, frame, encre, rotTraits, elecLod, onSelectFixture,
    choisirLAppareil, dehorsDesMurs, modeElec,
  ]);

  /** La lampe en main, ou sa ligne entière. */
  const lampesEnMain = useMemo(
    () => new Set([...(selectedCeilingId ? [selectedCeilingId] : []), ...(selectedCeilingRow ? lampes.filter((x) => x.row === selectedCeilingRow).map((x) => x.id) : [])]),
    [selectedCeilingId, selectedCeilingRow, lampes],
  );
  const lampesSurUnVase = useMemo(
    () => lampesSurUnObjet(dessinsDesLampes, objects.map((o) => footprintOf(o, partOf, facesPlan))),
    [dessinsDesLampes, objects, partOf, facesPlan],
  );
  const coucheDesLampes = useMemo(
    () =>
      mTraits && dessinsDesLampes.length > 0 ? (
        <LampesLayer dessins={dessinsDesLampes} mapping={mTraits} choisies={lampesEnMain} enAnneau={lampesSurUnVase} onChoisir={onSelectCeiling ? choisirAuPlafond : undefined} c={c} />
      ) : null,
    [mTraits, dessinsDesLampes, lampesEnMain, lampesSurUnVase, onSelectCeiling, choisirAuPlafond, c],
  );

  /** Le trait de rappel d'un cartouche sorti de sa pièce trop petite : du bord de sa boîte à un point dans la pièce. */
  const coucheDesRappels = useMemo(() => {
    if (!mTraits || plafondEnMain) return null;
    return [...cartouches].map(([id, car]) => {
      if (!car.rappel) return null;
      const r = mTraits.toPx(car.rappel);
      const k = pleinCadre ? 1 : encreDuNom(view.zoom, car.echelle) / encreTraits;
      const p = milieuDuNom(car, mTraits, k);
      const [w, h] = [car.wpx * k, car.hpx * k];
      const bx = Math.max(p.x - w / 2, Math.min(p.x + w / 2, r.x));
      const by = Math.max(p.y - h / 2, Math.min(p.y + h / 2, r.y));
      const l = Math.hypot(r.x - bx, r.y - by) || 1;
      const [ux, uy] = [(r.x - bx) / l, (r.y - by) / l];
      return (
        <CacheEnVol key={`rappel-${id}`} piece={id}>
          <G testID={`rappel-${id}`} pointerEvents="none">
            {/* Une cote totale croisée s'ouvre autour de lui : on ne prend pas l'un pour l'autre. */}
            {cotesTotales.map((s) => {
              const x = mMots && croisee({ x: bx, y: by }, r, mTraits.toPx(mMots.toMeters(s.a)), mTraits.toPx(mMots.toMeters(s.b)));
              return x ? <Line testID="passage-du-rappel" pointerEvents="none" key={s.cle} x1={x.x - 3 * ux} y1={x.y - 3 * uy} x2={x.x + 3 * ux} y2={x.y + 3 * uy} stroke={c.surface} strokeWidth={8} /> : null;
            })}
            <Line pointerEvents="none" x1={bx} y1={by} x2={r.x} y2={r.y} stroke={c.inkSoft} strokeWidth={0.8} />
            <Circle pointerEvents="none" cx={r.x} cy={r.y} r={1.8} fill={c.inkSoft} />
          </G>
        </CacheEnVol>
      );
    });
  }, [mTraits, mMots, cotesTotales, view.zoom, encreTraits, pleinCadre, plafondEnMain, cartouches, c]);

  /** Un nom qui bouge ne redessine pas les vingt-neuf autres. */
  const nomsDessines = useMemo(
    () => new WeakMap<NomPose, React.ReactElement>(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [roomById, echelleImage, selectedRoomId, editable, mMots, c, fillOf],
  );
  const coucheDesCartouches = useMemo(() => {
    if (!mMots) return null;
    return (
      <>
        {/* Cartouche par pièce : nom encadré et surface au sol.
            Chacun esquive les meubles de sa pièce pour rester lisible.
            Il s'efface pendant qu'on règle un appareil de plafond : le
            cartouche tombe au CENTRE de la pièce, c'est-à-dire là où se
            pose un point lumineux. */}
        {(plafondEnMain ? [] : parts).map((part) => {
          /*
            LE CARTOUCHE NE SE CALCULE PLUS ICI — il se DESSINE.

            Sa géométrie (les textes retenus, leur taille, la place
            trouvée) vit dans le mémo `cartouches`, et pour une raison de
            fond : il doit être posé AVANT les cotes, qui se rangent
            ensuite autour de lui. Le calculer au rendu, c'était le
            calculer après elles — et dans une pièce serrée, le dernier
            arrivé n'avait plus de place et se posait dessus.

            Une SEULE source pour la boîte qu'on réserve et celle qu'on
            dessine : deux calculs de la même boîte finissent par
            diverger, et l'arbitre protège alors une place que le dessin
            n'occupe pas.

            Ce qui reste ici est ce qui ne regarde que le dessin : les
            couleurs, l'état de sélection, le geste de renommage.
          */
          const car = cartouches.get(part.roomId);
          // Pendant qu'on règle un meuble, le nom de sa pièce laisse la place à ses distances.
          if (!car || part.roomId === pieceReglee) return null;
          const deja = nomsDessines.get(car);
          if (deja) return deja;
          const roomName = roomById.get(part.roomId)?.name ?? '';
          const { pos, wpx, hpx } = car;
          const { k, lignes } = lignesDuNom(car, echelleImage, roomName !== '');
          const retenues = car.textes.map((t, li) => ({
            t: t.t,
            size: lignes[li].corps,
            y: lignes[li].y,
            fill:
              t.role === 'nom' || t.role === 'ligne'
                ? selectedRoomId === part.roomId && editable
                  ? c.bleuTexte
                  : c.ink
                : t.role === 'aire'
                  ? roomName !== ''
                    ? c.inkSoft
                    : c.ink
                  : // Les dimensions aussi : le gris pâle tombait à 3,6:1 sur un sol, en sombre.
                    c.inkSoft,
            bold: t.role === 'nom' || t.role === 'ligne' || t.role === 'invite' || roomName === '',
          }));
          const p = mMots.toPx(pos);
          const selected = editable && part.roomId === selectedRoomId;
          // Le cadre serre ses lettres : à la largeur du cartouche, il passait sous la cote d'à côté.
          const cadre = Math.min(wpx, Math.max(...lignes.map((l) => l.large)) + AIR_DU_CADRE * k);
          const dessin = (
            <CacheEnVol key={`label-${part.roomId}`} piece={part.roomId}>
            <EtiquetteDuPlan
              ancre={mMots.toPx(car.accroche)}
              droit
              max={ENCRE_MAX_DES_NOMS / car.echelle}
              taille={k}
              mots={car.textes.map((t) => t.t).join('\n')}
              // Un point d'air autour : le liseré du texte déborde de sa boîte.
              boite={{ x: p.x - wpx / 2 - 2, y: p.y - hpx / 2 - 2, w: wpx + 4, h: hpx + 4 }}>
              {/* Le dessin est muet pour VoiceOver : la pièce se dit d'un seul nom, et l'appui double la choisit comme le doigt. */}
              <G accessible accessibilityLabel={ditLaPiece(roomName, part.surface)}>
                <Rect
                  x={p.x - cadre / 2}
                  y={p.y - hpx / 2}
                  width={cadre}
                  height={hpx}
                  rx={5}
                  fill={c.surface}
                  /*
                    LE FOND LAISSE VOIR — relevé du patron. Il a été
                    opaque (les meubles le traversaient) ; maintenant que
                    le cartouche ESQUIVE meubles et spots, la
                    transparence ne coûte plus la lisibilité, et ce qui
                    passe dessous reste deviné.
                  */
                  /*
                    LE NOM EST UN TEXTE NU, posé à même le sol — image de
                    référence du patron (30/12/2026), et déjà la règle du plan
                    électrique. L'encadré ajoutait une boîte par pièce. Un
                    liseré de la teinte du sol le détache de ce qu'il croise ;
                    choisi, il prend son contour bleu. Le doigt, lui, le trouve
                    dans la grande toile (voir `doigtsDesNoms`).
                  */
                  fillOpacity={0}
                  stroke={selected ? c.blue : 'none'}
                  strokeWidth={selected ? 2 : 1}
                />
                {/* Le point ambre de conformité a vécu ici — relevé du
                    patron : rien sur le nom de la pièce. Les constats se
                    lisent dans le dossier, où ils se chiffrent. */}
                {/* Un liseré de la teinte du sol détache le texte des lames et des traits. */}
                {retenues.map((l, li) => (
                  <MotEnVol
                    piece={part.roomId}
                    t={l.t}
                    key={`fond-${li}`}
                    testID="halo-nom"
                    x={p.x}
                    y={p.y + l.y + l.size * 0.35}
                    // Sorti de sa pièce, il est sur la page : le sol de sa pièce l'entourait d'une tache.
                    fill={car.rappel ? c.surface : fillOf(part.roomId)}
                    stroke={car.rappel ? c.surface : fillOf(part.roomId)}
                    strokeWidth={3 * k}
                    strokeLinejoin="round"
                    fontSize={l.size}
                    fontWeight={l.bold ? '700' : '600'}
                    textAnchor="middle"
                  />
                ))}
                {retenues.map((l, li) => (
                  <MotEnVol
                    piece={part.roomId}
                    t={l.t}
                    key={li}
                    x={p.x}
                    y={p.y + l.y + l.size * 0.35}
                    fill={l.fill}
                    fontSize={l.size}
                    fontWeight={l.bold ? '700' : '600'}
                    textAnchor="middle"
                  />
                ))}
                {/*
                  PLUS D'ANNEAU À CÔTÉ DU NOM — relevé du patron : « enlève
                  les points verts qui sélectionnent la pièce, le nom
                  cliqué suffit ». L'anneau de progression (socles posés
                  sur exigés, vert une fois la pièce conforme) se lisait
                  comme un bouton collé au nom. Le nom, lui, reste le
                  geste : on le touche, la pièce est prise.
                */}
              </G>
            </EtiquetteDuPlan>
            </CacheEnVol>
          );
          nomsDessines.set(car, dessin);
          return dessin;
        })}
      </>
    );
  }, [
    plafondEnMain, parts, cartouches, roomById, echelleImage, selectedRoomId, editable, mMots,
    c, fillOf, pieceReglee, nomsDessines,
  ]);

  /** À quoi sert chaque plaque que « Normes auto » vient de poser (voir `rangerLesMots`). */
  const motsDeLaPose = useMemo(() => {
    if (!pourquoi?.size || !showFixtures || !mMots || !mTraits) return [];
    const feuille = (p: Pt) => mMots.toPx(p);
    const unites = unitesDesAppareils(fixtures, walls, quads).map((u) => ({ u, p: feuille(mTraits.toMeters(poseDeLUnite(u, mTraits, walls, dehorsDesMurs, elecLod).p)) }));
    const rayon = (rayonDAppareil(mTraits.scale) * encreTraits) / view.zoom;
    const lampe = (rayonDuPointLumineux(mTraits.scale) * encreTraits) / view.zoom;
    const o = feuille({ x: 0, z: 0 });
    const mots = unites.flatMap(({ u, p }) => {
      const mot = u.membres.map((f) => pourquoi.get(f.id)).find((m) => m);
      // De près, le symbole du tableau porte déjà son nom (`FixtureLayer`).
      if (!mot || (mot === 'Tableau' && elecLod >= 0.6)) return [];
      const v = feuille({ x: u.face.nx, z: u.face.nz });
      const l = Math.hypot(v.x - o.x, v.y - o.y) || 1;
      return [{ id: u.f.id, mot, p, n: { x: (v.x - o.x) / l, y: (v.y - o.y) / l } }];
    });
    const contours = parts.map((x) => (x.surface?.pts ?? []).map((q) => { const d = feuille(q); return { x: d.x, z: d.y }; }));
    return rangerLesMots(mots, {
      rayon,
      k: encreTextes / view.zoom,
      obstacles: [
        ...unites.map(({ p }) => ({ x: p.x - rayon, y: p.y - rayon, w: 2 * rayon, h: 2 * rayon })),
        // La lampe et le détecteur : un mot écrit dessus les efface.
        ...(showCeiling ? ceiling ?? [] : []).map((l) => { const q = feuille(l.at); return { x: q.x - lampe, y: q.y - lampe, w: 2 * lampe, h: 2 * lampe }; }),
        ...[...cartouches.values()].map((car) => {
          const k = encreDuNom(view.zoom, car.echelle) / view.zoom;
          const q = milieuDuNom(car, mMots, k);
          return { x: q.x - (car.wpx * k) / 2, y: q.y - (car.hpx * k) / 2, w: car.wpx * k, h: car.hpx * k };
        }),
      ],
      dedans: (coins, m) => {
        const contour = contours.find((q) => q.length > 2 && insidePoly({ x: m.p.x + m.n.x * rayon, z: m.p.y + m.n.y * rayon }, q));
        return !!contour && coins.every((q) => insidePoly({ x: q.x, z: q.y }, contour));
      },
    });
  }, [pourquoi, showFixtures, showCeiling, ceiling, mMots, mTraits, fixtures, walls, quads, dehorsDesMurs, elecLod, parts, cartouches, encreTraits, encreTextes, view.zoom]);
  const coucheDuPourquoi = motsDeLaPose.map(({ id, mot, p, ecart, w, h }) => (
    <EtiquetteDuPlan key={`pourquoi-${id}`} ancre={p} droit mots={mot} boite={{ x: p.x + ecart.x - w / 2 - 2, y: p.y + ecart.y - h / 2 - 2, w: w + 4, h: h + 4 }}>
      {/* Le liseré du papier, comme les noms de pièces : le mot se détache sans cacher le plan. */}
      {[3, 0].map((lisere) => (
        <SvgText key={lisere} testID={lisere ? undefined : 'pourquoi'} x={p.x + ecart.x} y={p.y + ecart.y + CORPS_DU_MOT * 0.35} fontSize={CORPS_DU_MOT} fontWeight="700" textAnchor="middle" fill={lisere ? c.surface : encre ?? c.blue} stroke={lisere ? c.surface : 'none'} strokeWidth={lisere} strokeLinejoin="round">
          {mot}
        </SvgText>
      ))}
    </EtiquetteDuPlan>
  ));

  const coucheDesNotes = useMemo(() => {
    if (!mMots) return null;
    return (
      <>
        {!!notes?.length && (
          <NotesLayer
            notes={notes}
            mapping={mMots}
            niveau={niveauCourant}
            selectedId={selectedNoteId ?? null}
            c={c}
          />
        )}
      </>
    );
  }, [notes, mMots, niveauCourant, selectedNoteId, c]);

  /*
    LE DOIGT NE TOUCHE JAMAIS UN MOT, IL TOUCHE LE PLAN. Chaque mot a son petit
    papier au-dessus du dessin, et sur l'iPhone un papier garde tout appui tombé
    dans son cadre : le mur qui passait derrière « Pièce 5 » ne répondait plus.
    La couche des mots est donc sourde tout entière, et ce qui se touche en elle
    a sa cible dans la grande toile, à son rang : SOUS les meubles, les murs et
    les menuiseries, et seulement sur ses lettres.

    Ces cibles suivent leur mot : accrochées au même point du plan, réduites et
    redressées comme lui.
  */
  const reduitNoms = (encreTextes * zoomMots) / view.zoom;
  const reduitCotes = (encreCotes * zoomMots) / view.zoom;
  /** Un nom resserré à l'ouverture grandit plus longtemps que les autres. */
  const reduitDuNom = useCallback((serre: number) => (pleinCadre ? 1 : encreDuNom(view.zoom, serre) / view.zoom), [pleinCadre, view.zoom]);
  const droitNoms = rotMots - view.rot;
  const doigtsDesNoms = useMemo(() => {
    if (!mMots || plafondEnMain || !(editable || onEditRoomName)) return null;
    return parts.map(({ roomId }) => {
      const car = cartouches.get(roomId);
      if (!car || roomId === pieceReglee) return null;
      const { lignes } = lignesDuNom(car, echelleImage, !!roomById.get(roomId)?.name);
      return (
        <CacheEnVol key={`doigt-${roomId}`} piece={roomId}>
          <SousLeMot
            key={`doigt-nom-${roomId}`}
            testID={`doigt-nom-${roomId}`}
            ancre={mMots.toPx(car.accroche)}
            reduit={reduitDuNom(car.echelle)}
            tour={droitNoms}
            // En édition, le nom EST le bouton de renommage. Hors édition aussi,
            // il ouvre ce qu'on peut faire de la pièce : sa fiche d'abord.
            onPress={() => actes.current.choisirParSonNom(roomId)}>
            {lignes.map((l, i) => (
              <Rect key={i} x={-l.large / 2} y={car.montee + l.y - l.haut / 2} width={l.large} height={l.haut} fill="transparent" />
            ))}
          </SousLeMot>
        </CacheEnVol>
      );
    });
  }, [mMots, plafondEnMain, editable, parts, cartouches, echelleImage, roomById, reduitDuNom, droitNoms, onEditRoomName, pieceReglee]);

  /** Toucher une cote choisit son mur. Celle du mur choisi n'en a pas besoin : à côté de lui, tout le lâche. */
  const cotesAToucher = useMemo(() => {
    if (!mMots || !prenable || !showMeasures) return null;
    return mursCotes.flatMap((m) => {
      const { cle, w, e } = m;
      const pose = posesDesCotes.get(`w:${cle}`);
      if (!pose || cotesDuTenu(m) || (e?.ids ?? [w.id]).some((id) => mursTus.has(id))) return [];
      const ancre = pose.attache ?? pose.pied ?? pose;
      const long = (longueurEcrite(m, pose) ?? segLength(w)).toFixed(2);
      const p = plaqueDeCote(`${long} m`, corpsDesCotes.mur);
      // Sa pièce : celle du côté où elle s'écrit. Une façade se lit du dehors, c'est le mur de la pièce derrière.
      const vuDe = e?.piece ?? pieceDuCote(w, pose)?.roomId ?? null;
      return [{ cle, id: w.id, vuDe, nom: `Mur de ${long.replace('.', ',')} mètres`, ancre, p, x: pose.x - ancre.x, y: pose.y - ancre.y, angle: lectureDuTrait(mMots.toPx(w.a), mMots.toPx(w.b), mMots.tour).angle }];
    });
  }, [mMots, prenable, showMeasures, mursCotes, posesDesCotes, cotesDuTenu, mursTus, longueurEcrite, pieceDuCote, corpsDesCotes]);
  /** La cote la plus proche du doigt, à combien de points d'écran de son chiffre. En Édition : en lecture, une porte ne cède jamais à une cote. */
  const coteAuDoigt = (enLecture = false) => {
    const doigt = doigtSurLaFeuille();
    if (!doigt || !cotesAToucher || !(editable || enLecture)) return null;
    let sienne: { id: string; vuDe: string | null; ecart: number } | null = null;
    for (const { id, vuDe, ancre, p, x, y, angle } of cotesAToucher) {
      const [dx, dy, r] = [doigt.x - ancre.x - x * reduitCotes, doigt.y - ancre.y - y * reduitCotes, (angle * Math.PI) / 180];
      const ecart =
        Math.hypot(
          Math.max(0, Math.abs(dx * Math.cos(r) + dy * Math.sin(r)) - (p.w / 2) * reduitCotes),
          Math.max(0, Math.abs(dy * Math.cos(r) - dx * Math.sin(r)) - (p.h / 2) * reduitCotes),
        ) *
        (view.zoom / zoomMots);
      if (ecart <= AUTOUR_D_UNE_COTE && ecart < (sienne?.ecart ?? Infinity)) sienne = { id, vuDe, ecart };
    }
    return sienne;
  };
  actes.current.appuiSurLePoche = () => {
    const [p, cote] = [dernierToucher.current, coteAuDoigt(true)];
    if (!prenable || !p || pincementRate()) return;
    // Le tableau d'une porte est peint par-dessus le bout du mur.
    const baie = onSelectOpening && openings.find((o) => ecartDeLaBaie(o, p).ecart <= 1);
    if (baie) return appuiSurLaBaie(baie.id);
    if (cote?.ecart === 0) return prendreLeMur(cote.id, cote.vuDe);
    const id = editable ? murAuDoigt(p) : null;
    if (id) prendreLeMur(id);
  };
  actes.current.coteAuDoigt = coteAuDoigt;
  const doigtsDesCotes = useMemo(() => {
    if (!cotesAToucher) return null;
    const cibles = (cle: string, autour: number, choisir: (id: string, vuDe: string | null) => () => void) =>
      cotesAToucher.map(({ cle: laSienne, id, vuDe, nom, ancre, p, x, y, angle }) => (
        // VoiceOver choisit le mur par son chiffre ; la marge autour du chiffre ne se lit pas en plus.
        <SousLeMot key={`${cle}-cote-${laSienne}`} accessible={!autour} accessibilityLabel={nom} ancre={ancre} reduit={reduitCotes} onPress={choisir(id, vuDe)}>
          <Rect
            x={x - p.w / 2 - autour}
            y={y - p.h / 2 - autour}
            width={p.w + 2 * autour}
            height={p.h + 2 * autour}
            fill="transparent"
            transform={`rotate(${angle}, ${x}, ${y})`}
          />
        </SousLeMot>
      ));
    // Deux petits murs voisins : leurs tolérances se recouvrent, et la dernière peinte volait l'autre.
    const laPlusProche = (id: string, vuDe: string | null) => () => {
      if (actes.current.auPlusPres()) return;
      const la = actes.current.coteAuDoigt() ?? { id, vuDe };
      actes.current.prendreLeMur(la.id, la.vuDe);
    };
    const leChiffre = (id: string, vuDe: string | null) => () => actes.current.appuiSurLeMur(id, vuDe);
    // `autour` : le chiffre fait dix points de haut, le doigt tombait à côté et rien ne répondait (31/12).
    // En lecture, le chiffre seul : un doigt à côté ne doit pas changer l'écran.
    return { dessus: cibles('doigt', 0, leChiffre), autour: editable ? cibles('autour', AUTOUR_D_UNE_COTE / encreCotes, laPlusProche) : null };
  }, [cotesAToucher, reduitCotes, encreCotes, editable]);

  /** Une photo, une note : posées exprès par-dessus le plan, elles gardent la première place. */
  const doigtsDesReperes = useMemo(() => {
    if (!mMots) return null;
    return (
      <>
        {onSelectPhoto &&
          photos?.filter((ph) => !ph.auto).map((ph) => {
            const w = wallById.get(ph.wallId);
            if (!w) return null;
            const face = wallFace(w, quads.get(w.id), interiorSide(w, walls));
            return (
              <SousLeMot
                key={`doigt-photo-${ph.id}`}
                testID={`doigt-photo-${ph.id}`}
                accessible
                accessibilityLabel="Photo du mur"
                ancre={mMots.toPx(facePoint(face, faceX(face, ph.along), 0.14))}
                reduit={reduitNoms}
                onPress={() => onSelectPhoto(ph.id)}>
                {/* De loin, la pastille rapetisse ; la cible du doigt, non. */}
                <Circle r={Math.max(12, 12 / encreTextes)} fill="transparent" />
              </SousLeMot>
            );
          })}
        {onSelectNote && !!notes?.length && (
          <DoigtsDesNotes notes={notes} niveau={niveauCourant} mapping={mMots} reduit={reduitNoms} tour={droitNoms} onSelect={onSelectNote} />
        )}
      </>
    );
  }, [mMots, photos, wallById, quads, walls, notes, niveauCourant, reduitNoms, droitNoms, encreTextes, onSelectPhoto, onSelectNote]);

  // La vue des mots change avec le zoom et l'angle, pas quand le plan glisse : ils glissent avec leur couche.
  const vueDesMots = useMemo(() => ({ zoom: view.zoom, rot: view.rot }), [view.zoom, view.rot]);
  const cadreDesMots = useMemo<CadreDesMots | null>(
    () =>
      mMots && {
        vue: vueDesMots,
        encre: (max) => (pleinCadre ? 1 : encreDuPlan(view.zoom, max)),
        contre: (max) => (pleinCadre ? null : contres.valeurs.find((x) => x.max === max)?.t ?? null),
        gen: contres.gen,
        centre,
        pas: view.zoom / zoomMots,
        tour: view.rot - rotMots,
        toPx: mMots.toPx,
        toMeters: mMots.toMeters,
      },
    [vueDesMots, centre, mMots, zoomMots, rotMots, view.zoom, view.rot, pleinCadre, contres],
  );
  /** Une cote loin de l'écran ne se monte pas : elle vient avec la toile qui l'entoure. */
  const pretDeLEcran = (p: { x: number; y: number }) => {
    const q = fMots.versEcran(p);
    return q.x > -margesToile.g - 40 && q.x < layout.w + margesToile.d + 40 && q.y > -margesToile.h - 40 && q.y < layout.h + margesToile.b + 40;
  };

  /** Points par mètre, comptés en points d'encre : la place qu'a un chiffre entre deux murs. */
  const echelleLue = mapping ? mapping.scale / encreDuChoisi : 0;
  /*
    Ce qui sépare un meuble des murs, sur ses quatre côtés : du milieu de chaque
    côté, perpendiculairement. Compté dans le monde, donc il tourne avec lui.
  */
  const degagementsDuMeuble = (o: ObjectData) => {
    // La même mesure que « Placer le meuble » (voir `ecartsDuMeuble`).
    return ecartsDuMeuble(o, objects ?? [], partOf.get(roomOf(o)), walls, facesPlan).flatMap(({ dir: d, ecart: gap, bord: from }) => {
      // Ni collé, ni à l'autre bout du logement : au-delà de 4 m, ce n'est plus un dégagement, c'est du vide.
      if (gap === null || gap < 0.02 || gap > 4 || !mMots || gap * echelleLue < 18) return [];
      return [{ from, to: { x: from.x + d.x * gap, z: from.z + d.z * gap }, gap }];
    });
  };
  const mesuresTracees = [
    ...(mesures ?? []).map((m) => ({ m, cle: m.id, vive: false })),
    ...(regle?.a && regle.b ? [{ m: { a: regle.a, b: regle.b }, cle: 'regle', vive: true }] : []),
  ];
  const choisirLaMesure = (cle: string, vive: boolean) =>
    !vive && !regle && editable && onSelectMesure ? () => onSelectMesure(cle === selectedMesureId ? null : cle) : undefined;

  /** Un meuble à l'écran : la boîte qu'on empoigne, et la poignée qui le tourne. */
  const autourDuMeuble = (f: ReturnType<typeof footprintOf>, p: { x: number; y: number }) => {
    const ang = f.yaw + view.rot;
    const cw = Math.abs(Math.cos(ang));
    const sw = Math.abs(Math.sin(ang));
    const w = f.width * (mapping?.scale ?? 0);
    const d = f.depth * (mapping?.scale ?? 0);
    // Marge de 10 px autour de l'emprise : le doigt tombe rarement
    // pile dessus, et rater la poignée déplaçait le plan.
    const hw = Math.max(28, (w * cw + d * sw) / 2 + 10);
    const hh = Math.max(28, (w * sw + d * cw) / 2 + 10);
    /*
      La poignée qui tourne : au-dessus du contour ; en dessous s'il n'y a pas
      la place. À quarante-sept points, elle ne mord pas sur la poignée du bord
      haut, et la distance tient entre les deux, sur son trait.
    */
    const { bx, by } = placeDesCommandes(p, { hw, hh }, 0, 47, layout, marges);
    return { hw, hh, bx, by, commandes: { x: bx - DEMI_PASTILLE, y: by - DEMI_PASTILLE, w: 2 * DEMI_PASTILLE, h: 2 * DEMI_PASTILLE } };
  };
  /** Ce point de l'écran tombe-t-il dans l'emprise de ce meuble ? */
  const estSousLeDoigt = (o: ObjectData, q: { x: number; y: number }) => {
    if (!mapping) return false;
    const m = mapping.toMeters(q);
    const f = footprintOf(o, partOf, facesPlan);
    const dx = m.x - f.cx;
    const dz = m.z - f.cz;
    const u = dx * Math.cos(f.yaw) + dz * Math.sin(f.yaw);
    const v = -dx * Math.sin(f.yaw) + dz * Math.cos(f.yaw);
    return Math.abs(u) <= f.width / 2 && Math.abs(v) <= f.depth / 2;
  };
  /** Ce qui sépare le meuble des murs, en chiffres : à l'écart des poignées et des boutons (voir `geometry/degagements`). */
  const chiffresDuMeuble = (o: ObjectData) => {
    if (!mapping || !mMots) return null;
    const f = footprintOf(o, partOf, facesPlan);
    const p = mapping.toPx({ x: f.cx, z: f.cz });
    const { hw, hh, commandes } = autourDuMeuble(f, p);
    const contour = partOf.get(roomOf(o))?.surface?.pts;
    const lignes = degagementsDuMeuble(o).map(({ from, to, gap }) => ({
      from,
      to,
      a: mapping.toPx(from),
      b: mapping.toPx(to),
      // Revue « Marc » : « 100 » pour 0,99999 m, et aucune unité — 100 quoi ?
      texte: ecartEnClair(gap),
    }));
    const noms = [...cartouches]
      .filter(([id]) => id !== pieceReglee)
      .map(([, car]) => {
        const k = encreDuNom(view.zoom, car.echelle);
        const q = milieuDuNom(car, mapping, k);
        const w = Math.max(...lignesDuNom(car, echelleImage, true).lignes.map((l) => l.large)) * k;
        return { x: q.x - w / 2, y: q.y - (car.hpx * k) / 2, w, h: car.hpx * k };
      });
    // Et les cotes des pièces d'à côté : dans le prolongement d'un trait, un chiffre passe la cloison.
    if (showMeasures)
      for (const [id, q] of cotesArbitrees.poses) {
        const taille = cotesArbitrees.tailles.get(id);
        if (taille && !mursTus.has((id.startsWith('r:') ? id.slice(2, id.lastIndexOf(TRONCON)) : id.slice(2)).split('@')[0])) noms.push(autourDe(porterLaPlace(q, mMots, mapping), { w: taille.w + 2, h: taille.h + 4 }));
      }
    // Ni sur les meubles cernés de rouge : « 1,02 m » en cachait un coin.
    for (const x of meublesDuNiveau)
      if (aGlisser.has(x.id)) {
        const e = footprintOf(x, partOf, facesPlan);
        const q = mapping.toPx({ x: e.cx, z: e.cz });
        const [cos, sin] = [Math.abs(Math.cos(e.yaw + view.rot)), Math.abs(Math.sin(e.yaw + view.rot))];
        const w = (e.width * cos + e.depth * sin) * mapping.scale + 3;
        const h = (e.width * sin + e.depth * cos) * mapping.scale + 3;
        noms.push({ x: q.x - w / 2, y: q.y - h / 2, w, h });
      }
    const poses = placesDesDegagements(lignes, { x: p.x - hw + 10, y: p.y - hh + 10, w: 2 * hw - 20, h: 2 * hh - 20 }, commandes, !estVerrouille(o), encreDuChoisi, (q) => !contour || insidePoly(mapping.toMeters(q), contour), noms, layout);
    return lignes.map(({ from, to, texte }, i) => {
      const pose = poses[i];
      if (!pose) return null;
      const { t, dx, dy } = pose;
      const ancre = mMots.toPx({ x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t });
      const { w, h } = plaqueDuDegagement(texte);
      const m = { x: ancre.x + dx / encreDuChoisi, y: ancre.y + dy / encreDuChoisi };
      return (
        <EtiquetteDuPlan key={i} ancre={ancre} boite={{ x: m.x - w / 2, y: m.y - h / 2, w, h }} mots={texte} droit max={ENCRE_MAX_DU_CHOISI}>
          <G testID="degagement">
            <Rect x={m.x - w / 2} y={m.y - h / 2} width={w} height={h} rx={5} fill={c.surface} opacity={0.94} />
            <SvgText x={m.x} y={m.y + 3.9} fill={c.bleuTexte} fontSize={11} fontWeight="800" textAnchor="middle">
              {texte}
            </SvgText>
          </G>
        </EtiquetteDuPlan>
      );
    });
  };

  /** Le chiffre au milieu d'un dégagement. */
  const chiffreAuMilieu = (cle: string | number, a: Pt, b: Pt, texte: string) => {
    const A = mMots!.toPx(a);
    const B = mMots!.toPx(b);
    return (
      <CoteEcrite
        key={cle}
        place={{ x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }}
        angle={lectureDuTrait(A, B, mMots!.tour).angle}
        texte={texte}
        gras="800"
        teinte={c.bleuTexte}
        fond={c.surface}
      />
    );
  };

  /** Les mots de ce qu'on a en main : le mur, le retour, le meuble, l'appareil de plafond, la règle. */
  const motsDuChoisi = () => {
    if (!mMots) return null;
    const entier = murTenu && murTenu.ids.length > 1 ? murTenu : null;
    const mur = entier?.mur ?? (selectedWallId ? walls.find((x) => x.id === selectedWallId) : undefined);
    const cleDuMur = (entier && mursCotes.find((m) => memeMur(m.e, entier))?.cle) ?? (entier ? `${entier.mur.id}@${entier.piece}` : mur?.id ?? '');
    const sienne = murTenu ? longueurDuMur(walls, murTenu, parts) : mur && longueurs.get(mur.id);
    // De près, ou sacrifiée par l'arbitre, sa cote n'a pas de place : on lui en cherche une.
    const poseDuMur = mur && (cotesArbitrees.poses.get(`w:${cleDuMur}`) ?? placeDuChoisi(mur, 0, 1, `${(sienne ?? 0).toFixed(2)} m`, cleDuMur));
    const murDuRetour = pierRun ? walls.find((x) => x.id === pier?.wallId) : undefined;
    const lampe = selectedCeilingId ? (ceiling ?? []).find((x) => x.id === selectedCeilingId) : undefined;
    return (
      <>
        {mur && poseDuMur && (
          <CoteDuMur
            key={mur.id}
            wall={mur}
            mapping={mMots}
            place={poseDuMur}
            longueur={murTenu ? sienne : longueurDuCote(mur, poseDuMur)}
            longueurEnVol={murTenu && !partieDe ? (_id, plan) => entierEnVol(murTenu, plan) : longueurEnVol}
            fixe={!!entier}
            selected
          />
        )}
        {pierRun &&
          murDuRetour &&
          (() => {
            const w = murDuRetour;
            const { angle } = lectureDuTrait(mMots.toPx(w.a), mMots.toPx(w.b), mMots.tour);
            /*
              Coté de près, le retour a déjà son chiffre sur le plan : on le
              repasse en bleu, même valeur, même place. Sinon le sien se range
              à côté des autres (voir `placeDuChoisi`).
            */
            const ri = (runsAuNu.get(w.id) ?? []).findIndex((x) => x.kind === 'mur' && x.t0 < pierRun.t1 && x.t1 > pierRun.t0);
            const enMetres = (v: number) => `${v.toFixed(2).replace('.', ',')} m`;
            const pose = posesDesCotes.get(`r:${cleDuTroncon(w.id, ri)}`) ?? placeDuChoisi(w, pierRun.t0, pierRun.t1, enMetres(longueurDuPan), cleDuTroncon(w.id, ri));
            if (!pose) return null;
            // « 2,50 m » est plus long que le « 2,50 » qu'il repasse : s'il
            // touche le chiffre voisin, il garde le mot du gris.
            const mesure = enMetres(longueurDuPan);
            const boite = encombrement(mesure, 10, angle);
            const ici = porterLaPlace(pose, mMots, cotesArbitrees.m ?? mMots);
            const touche = boitesDesCotes().some((b) => {
              const dx = Math.abs(b.x + b.w / 2 - ici.x);
              const dy = Math.abs(b.y + b.h / 2 - ici.y);
              return dx + dy > 2 && dx < (b.w + boite.w) / 2 && dy < (b.h + boite.h) / 2;
            });
            return (
              <CoteEcrite
                key={cleDuTroncon(w.id, ri)}
                place={{ x: pose.x, y: pose.y, pied: pose.attache ?? pose.pied }}
                angle={angle}
                texte={touche ? mesure.replace(' m', '') : mesure}
                gras="800"
                teinte={c.bleuTexte}
                fond={c.surface}
              />
            );
          })()}
        {meubleCote && (
          <SuitLeDoigt
            objet={meubleCote}
            render={chiffresDuMeuble}
          />
        )}
        {showCeiling &&
          lampe &&
          degagementsDuPlafond(lampe, partOf.get(lampe.roomId)?.walls ?? walls, walls, frame).map(({ to, gap, sens }) =>
            gap * echelleLue < 22 ? null : chiffreAuMilieu(sens, lampe.at, to, gap < 1 ? `${Math.round(gap * 100)}` : gap.toFixed(2).replace('.', ',')),
          )}
        {mesuresTracees.map(({ m, cle, vive }) => {
          const p1 = mMots.toPx(m.a);
          const p2 = mMots.toPx(m.b);
          const p = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
          const texte = texteDeMesure(m);
          const w = largeurDeMesure(texte);
          const encreDuMot = vive || cle === selectedMesureId ? c.bleuTexte : c.ink;
          return (
            <EtiquetteDuPlan key={cle} ancre={p} boite={{ x: p.x - w / 2 - 1, y: p.y - 11, w: w + 2, h: 22 }} mots={texte} droit max={ENCRE_MAX_DU_CHOISI}>
              <G>
                <Rect x={p.x - w / 2} y={p.y - 10} width={w} height={20} rx={10} fill={c.surface} stroke={encreDuMot} strokeWidth={1} />
                <SvgText x={p.x} y={p.y + 4} fill={encreDuMot} fontSize={12} fontWeight="700" textAnchor="middle">
                  {texte}
                </SvgText>
              </G>
            </EtiquetteDuPlan>
          );
        })}
      </>
    );
  };

  return (
    <View
      ref={hote}
      collapsable={false}
      style={styles.container}
      onLayout={(e) => {
        setLayout({
          w: e.nativeEvent.layout.width,
          h: e.nativeEvent.layout.height,
        });
        /*
          LA PLACE DU CADRE SE MESURE DÈS LA MISE EN PAGE, pas seulement à la
          pose du doigt : l'appui d'un calque (`onPressIn`) part AVANT
          `onTouchStart`. Sans elle, le tout premier appui se lisait depuis
          le coin de l'écran, et le réticule s'allumait 126 points trop bas.
          `onTouchStart` la reprend : le cadre peut bouger sans changer de
          taille.
        */
        hote.current?.measureInWindow?.((x, y) => {
          if (Number.isFinite(x) && Number.isFinite(y)) origineDuCadre.current = { x, y };
        });
      }}
      onTouchStart={(e) => {
        // Où le doigt s'est posé, dans le cadre du plan : voir `toucher`.
        // `locationX` d'abord ; puis, mieux, par la page et la place du
        // cadre — `locationX` se lit par rapport à la vue touchée, qui n'est
        // pas toujours le cadre. La mesure revient bien avant le lâcher.
        const { pageX, pageY, locationX, locationY } = e.nativeEvent;
        plusieursDoigts.current = (e.nativeEvent.touches?.length ?? 1) > 1;
        dernierToucher.current = { x: locationX, y: locationY };
        const vue = hote.current;
        if (vue && typeof vue.measureInWindow === 'function') {
          vue.measureInWindow((x, y) => {
            if (Number.isFinite(x) && Number.isFinite(y)) {
              dernierToucher.current = { x: pageX - x, y: pageY - y };
              origineDuCadre.current = { x, y };
            }
          });
        }
      }}
      {...nav.panHandlers}>
      {/*
        SANS CAP, ON PROPOSE DE L'ORIENTER — sans refaire le scan.

        Les relevés d'avant la boussole, et ceux où le magnétomètre s'est
        tu, n'ont pas d'orientation : on ne peut ni dessiner la couronne, ni
        l'inventer. Plutôt qu'un vide inexplicable, deux appuis suffisent :
        on se place face au HAUT du plan — la direction du haut de l'écran,
        que le dessin montre sans ambiguïté — et le cap du téléphone donne
        le reste. Le nord de l'écran est à la rotation du plan près : c'est
        toute la formule.
      */}
      {showNorth && north === null && layout.w > 0 && (
        <NorthBadge
          x={10}
          y={HAUT_SOUS_LES_PASTILLES}
          invite={invite}
          onPress={async () => {
            /*
              LA BOUSSOLE S'ALLUME À L'INVITATION. Elle n'était jamais
              démarrée : `heading` répondait toujours « rien », et le nord ne
              se posait jamais. Le premier appui l'allume — le temps de se
              tourner face au haut du plan, elle s'est calée —, la lecture
              l'éteint.
            */
            if (!invite) {
              setInvite(true);
              boussoleAllumee.current = true;
              RoomScan.startHeading().catch(() => {});
              return;
            }
            setInvite(false);
            const cap = await RoomScan.heading();
            boussoleAllumee.current = false;
            RoomScan.stopHeading().catch(() => {});
            if (cap === null) {
              haptic('alerte');
              return;
            }
            const rot = (viewRef.current.rot * 180) / Math.PI;
            setNorth(((cap - rot) % 360 + 360) % 360);
            haptic('succes');
          }}
        />
      )}
      {/*
          LA COUCHE QUI PORTE LE GESTE.

          Tout le dessin vit dessous — le SVG et les cartouches posés
          par-dessus lui. Pendant qu'on déplace le plan, c'est ELLE qui
          bouge : quatre valeurs poussées au pilote natif, aucun rendu, et
          les trois cent quarante vues du dessin restent exactement où
          elles sont. Le cadrage vrai n'est recalculé qu'au lâcher.

          `collapsable={false}` : sans lui, Android fond cette vue dans son
          parent à l'optimisation et la transformation n'a plus de support.
        */}
      {mapping && nomsPrets && (
        <CoucheDuPlan
          marges={margesToile}
          /*
            LE GLISSEMENT DE LA PIÈCE SE PREND SUR LA COUCHE, PAS À CÔTÉ.

            Il vivait dans une zone soeur posée SOUS le dessin. Or le toucher
            ne remonte qu'aux ANCÊTRES de ce qu'on touche, et en édition le
            SVG plein cadre — son fond qui désélectionne, la surface des
            pièces — prend tout appui : la zone n'était jamais consultée, et
            le plan, lui, s'écartait exprès devant la pièce. Le doigt ne
            faisait rien du tout. La couche est l'ancêtre de tout le dessin :
            elle est demandée avant le plan, ne répond qu'au mouvement, et
            seulement dans le contour de la pièce choisie — taper un mur,
            promener le plan, saisir un meuble restent inchangés.
          */
          gestes={
            editable && selectedRoomId && onMoveRoom
              ? piece.panHandlers
              : undefined
          }
          style={[
            StyleSheet.absoluteFill,
            {
              transform: [
                { translateX: glisse.tx },
                { translateY: glisse.ty },
                { rotate: glisse.rot.interpolate({
                    inputRange: [-Math.PI, Math.PI],
                    outputRange: ['-180deg', '180deg'],
                  }) },
                { scale: glisse.ech },
                // La marque de la couche : voir `nouvelleCouche`.
                { translateX: glisse.marque },
              ],
            },
          ]}>
          {/*
            LA TOILE S'OUVRE LE TEMPS DU GESTE.

            Relevé du patron : « si le plan sort du cadre et qu'on le ramène
            au centre, il est coupé — sa partie cachée reste cachée ». C'est
            le prix de la fluidité : le dessin est calculé UNE fois, à la
            prise, et ce qui débordait alors n'a pas été peint. Le geste ne
            fait que déplacer cette toile ; la ramener fait entrer du vide.

            Elle prend donc une marge tout autour — huit dixièmes de sa plus
            grande dimension, plus qu'un doigt ne peut parcourir d'un trait —
            et son cadrage (`viewBox`) est décalé d'autant, pour que les
            coordonnées du dessin ne bougent pas d'un pixel : c'est sa
            FENÊTRE qui s'ouvre, pas le plan qui se déplace.

            Et seulement PENDANT le geste : rastériser en permanence trois
            fois la surface de l'écran pour une seconde de glissement serait
            le contraire d'une optimisation. L'agrandir est demandé à la
            prise du doigt ; React le rend une tâche plus tard, quand la
            couche a déjà bougé — d'où la marge tenue par la couche elle-même
            (voir `CoucheDuPlan`).
          */}
          <ToileDuPlan largeur={layout.w} hauteur={layout.h}>
            {/* Toucher le vide désélectionne. Posé tout au fond du dessin :
                murs, meubles et cartouches gardent la priorité, et seul ce
                qui n'appartient à rien tombe ici. `transparent` et non
                `none` — une surface sans couleur n'est pas touchable. */}
            {/*
              Le fond répond MÊME HORS ÉDITION.
              Un meuble se sélectionne aussi en lecture — par sa vignette,
              ou en le touchant — et il fallait alors retoucher le meuble
              lui-même pour le lâcher : n'importe où ailleurs, rien ne se
              passait. Or « appuyer à côté », c'est le geste universel pour
              désélectionner ; il ne dépend pas d'un mode.
            */}
{/*
              ET IL RÉPOND POUR TOUT CE QUI SE SÉLECTIONNE.
              Il ne se montait que pour un meuble ; un appareil de plafond
              en réglage, lui, ne se lâchait qu'en le retouchant. Deux
              gestes contraires pour la même intention — c'est le genre
              d'incohérence qu'on n'explique pas à un compagnon.
            */}
            {/* En lecture, ni le vide ni le sol ne répondent ; mais à côté d'une fenêtre, l'appui est pour elle. */}
            <G onPress={prenable && !editable ? () => void actes.current.auPlusPres() : undefined}>
            {(prenable ||
              selectedObjectId ||
              selectedCeilingId ||
              selectedNoteId) && (
              <Rect
                x={0}
                y={0}
                width={layout.w}
                height={layout.h}
                fill="transparent"
                onPress={() => {
                  // Rien en main : l'appui est pour le dessin d'à côté ; en lecture, il n'a pas d'autre effet.
                  const tenu = selectedObjectId || selectedCeilingId || selectedNoteId || (editable && (selectedWallId || selectedOpeningId || selectedRoomId || pier));
                  if (!tenu && (actes.current.auPlusPres() || !editable)) return;
                  setPier(null);
                  onSelectWall(null);
                  onSelectRoom?.(null);
                  onSelectOpening?.(null);
                  onSelectObject?.(null);
                  onSelectCeiling?.(null);
                  /* La note aussi — relevé du patron : « une note doit
                     quitter son bloc d'édition si on clique ailleurs ».
                     Elle était la dernière à ne pas suivre la règle, et le
                     fond ne se montait même pas pour elle : hors édition,
                     avec une note en main, il n'y avait rien à toucher. */
                  onSelectNote?.(null);
                }}
              />
            )}

            {/*
              LA GRILLE — un trait tous les cinquante centimètres, un plus
              marqué tous les mètres, dans le repère du logement : elle tourne
              et s'agrandit avec lui. On estime une distance d'un coup d'œil,
              sans poser une cote.
            */}
            <SurLaFeuille f={fTraits}>
            {grille}

            {coucheDesSols}
            </SurLaFeuille>
            </G>
            <SurLaFeuille f={fMots}>{coucheDesFonds}</SurLaFeuille>
            {/* Tout au fond : la tolérance d'une cote ne prend que l'appui dont personne ne veut. */}
            {doigtsDesCotes ? <SurLaFeuille f={fMots}>{doigtsDesCotes.autour}</SurLaFeuille> : null}
            <SurLaFeuille f={fTraits}>
            {/* La pièce qu'on glisse : son sol suit le doigt (voir `SolEnVol`). */}
            <SolEnVol mapping={mTraits!} parts={parts} />

            {/*
              LE HALO DES MURS — la tolérance, et rien qu'elle.

              Elle est posée ICI, sous les meubles, et non avec les murs :
              voir `couche` dans `WallBody`. Un appui sur un meuble d'une
              petite pièce revenait au mur d'à côté, parce que le mur se
              peint après et que sa tolérance déborde de trois points.
              Ce qu'on touche prime sur ce qui est à côté.
            */}
            {doigtsDesArcs}
            {coucheDesHalos}

            {/*
              Objets (empreintes au sol). LES TAPIS D'ABORD — revue
              « Yasmine » : dessinés dans l'ordre d'ajout, le tapis posé
              après la table la recouvrait, sur l'image même qu'on envoie au
              client. Un tapis est sous les meubles ; il se dessine dessous.
            */}
            {coucheDesMeubles}
            {coucheDuRetenu}
            </SurLaFeuille>

            {/* Un mur, une menuiserie, un meuble passent toujours avant un mot : sa cible est dessous. */}
            {editable ? <SurLaFeuille f={fMots}>{doigtsDesNoms}</SurLaFeuille> : null}
            <SurLaFeuille f={fMots}>{doigtsDesCotes?.dessus}</SurLaFeuille>
            <SurLaFeuille f={fTraits}>

            {/*
              CE QU'ON VOIT SOUS LE DOIGT PASSE AVANT CE QUI EST À CÔTÉ.

              Relevé du patron : « quand un meuble est sur un autre,
              impossible de sélectionner celui qu'on souhaite facilement…
              pourtant on clique sur celui qu'on souhaite visuellement ».

              Chaque meuble porte une cible plus large que son dessin — huit
              points de débord, sans quoi une chaise dézoomée est invisable.
              Cette tolérance MORD sur le voisin : une chaise glissée sous une
              table voyait son dessin recouvert par le débord de la table, et
              c'est la table qui répondait. Pire, l'ordre des cibles était
              celui de la LISTE DES MEUBLES — donc l'ordre du scan, qui ne
              veut rien dire à l'écran.

              On sépare donc, comme pour le halo d'un mur : le débord reste
              avec le dessin, et la cible STRICTE — le dessin, exactement —
              passe par-dessus tous les meubles. Toucher un meuble prend ce
              meuble ; toucher à côté ne prend le voisin que si la place est
              libre.

              ET LE PLUS PETIT PASSE DEVANT. Une chaise posée sur un tapis est
              entièrement contenue dans lui : si le tapis gagnait, la chaise
              serait injoignable, alors que le tapis reste attrapable partout
              ailleurs. On range donc du plus grand au plus petit, et c'est le
              plus petit qui se pose en dernier.

              Cette couche reste SOUS les murs, les appareils et les
              menuiseries : eux sont dessinés par-dessus les meubles, et leur
              tour de priorité est déjà réglé.
            */}
            {/*
              UN MEUBLE NE SE PREND QU'EN ÉDITION, OU D'UN APPUI QUI Y MÈNE.
              Le patron avait demandé que rien ne se prenne en lisant le plan :
              un effleurement sortait un menu. Il a depuis accepté qu'un appui
              franc ouvre le meuble (voir `toucherOuvre`), et le glissé reste
              au plan : hors édition, aucun meuble ne porte de poignée.
            */}
            {coucheDesPrises}
            </SurLaFeuille>

            {/* Voile d'estompage : quand un mur est sélectionné, tout le
                reste passe en retrait pour qu'on ne lise plus que lui. */}
            {selectedWallId && (
              <Rect
                x={0}
                y={0}
                width={layout.w}
                height={layout.h}
                fill={c.surface}
                opacity={0.72}
                pointerEvents="none"
              />
            )}

            {/*
              LES RECOINS TECHNIQUES, POCHÉS COMME DE LA MAÇONNERIE.

              Relevé du patron : « quand il y a 4 murs qui encerclent un
              recoin vide, il doit être rempli de noir pour ne pas confondre
              avec une pièce ». Un vide blanc au milieu d'un plan se lit
              comme une pièce qu'on aurait oublié de nommer — alors que
              c'est du plein : une gaine, un coffre, l'épaisseur entre deux
              cloisons. On ne s'y pose rien et on n'y perce pas.

              Ils passent SOUS les murs : leur poché rejoint celui de la
              maçonnerie sans jamais mordre sur ses arêtes.
            */}
            <SurLaFeuille f={fTraits}>
            {coucheDesMassifs}

            {/*
              LE NIVEAU DU DESSOUS, EN TRANSPARENCE.

              Il passe sous tout le reste — c'est un repère, pas un plan :
              on s'en sert pour poser l'étage d'aplomb au-dessus, la cage
              d'escalier en face de la cage d'escalier. Un simple trait
              d'axe suffit ; le poché du bas donnerait deux plans mêlés au
              lieu d'un plan et de son ombre.
            */}
            {coucheDuFiligrane}

            {/*
              LES POSES D'UN MUR NEUF — en bleu, à faible opacité.

              Un fantôme par choix : droit dans la continuité, ou à l'équerre
              d'un côté ou de l'autre. Il a l'ÉPAISSEUR d'un mur, parce que
              c'est un mur qu'on va poser — un trait fin se lirait comme une
              cote ou un tracé de gaine.

              La cible du doigt est un second trait, transparent et large :
              une maçonnerie de quatorze centimètres fait cinq pixels au zoom
              d'ensemble, et personne ne vise cinq pixels.
            */}
            {(poses ?? []).map((pose) => {
              const a2 = mTraits!.toPx(pose.a);
              const b2 = mTraits!.toPx(pose.b);
              return (
                <G key={`pose-${pose.id}`}>
                  <Line
                    x1={a2.x}
                    y1={a2.y}
                    x2={b2.x}
                    y2={b2.y}
                    stroke={c.blue}
                    strokeOpacity={0.28}
                    strokeWidth={Math.max(5, mTraits!.scale * WALL_T)}
                    strokeLinecap="butt"
                  />
                  <LigneAViser
                    x1={a2.x}
                    y1={a2.y}
                    x2={b2.x}
                    y2={b2.y}
                    marge={26}
                    strokeLinecap="round"
                    accessible
                    accessibilityLabel="Poser le mur ici"
                    onPress={() => onPose?.(pose.id)}
                  />
                </G>
              );
            })}

            {coucheDuPoche}

            {/* Murs : leur corps ne se dessine plus (le poché le fait) ; il
                garde le toucher, la cote, et le bleu de la sélection. Leur
                tolérance de toucher, elle, est passée plus bas, sous les
                meubles. */}
            {coucheDesMurs}
            {/* Les murs nés pendant un geste (voir `MursNesEnVol`). */}
            <MursNesEnVol mapping={mTraits!} roomById={roomById} />


            {/* Les retours d'un mur percé, chacun touchable pour lui-même.
                Une zone invisible par tronçon : c'est le dessin qui répond
                « lequel », plutôt qu'un calcul de coordonnées sur un plan
                qu'on peut avoir tourné et zoomé. */}
            {/*
              LE TROU QUE LE SCAN A LAISSÉ — montré, et comblé d'un appui.

              Relevé du chantier : « le scan n'a pas su capter une porte, je
              me suis retrouvé avec deux murs séparés, et impossible de les
              joindre ». Le manque était invisible : deux bouts de mur qui
              ne se touchent pas se lisent comme un couloir, pas comme un
              défaut. Un tireté rouge le désigne, et la pastille le comble.
            */}
            {editable &&
              trous.map((t, i) => {
                const p0 = mTraits!.toPx(t.a);
                const p1 = mTraits!.toPx(t.b);
                // Un coin raté se dessine par son coin : les deux bouts y vont.
                const pts = t.coin ? [p0, mTraits!.toPx(t.coin), p1] : [p0, p1];
                return (
                  <Polyline
                    key={`trou-${i}`}
                    points={pts.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="none"
                    stroke={c.danger}
                    strokeWidth={2.4}
                    strokeDasharray="5 4"
                    strokeLinecap="round"
                    opacity={0.85}
                  />
                );
              })}

            {/* Les côtés que le scan n'a pas vus : voir `geometry/manquants`. */}
            {manquants?.map((t, i) => {
              const p0 = mTraits!.toPx(t.a);
              const p1 = mTraits!.toPx(t.b);
              return (
                <Line key={`manque-${i}`} testID="cote-manquant" x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y}
                  stroke={c.amber} strokeWidth={3.5} strokeDasharray="9 8" strokeLinecap="round" />
              );
            })}

            {/* Le même trait, une fois le scan accepté : l'endroit reste ouvert, il reste visible. */}
            {fermetures?.map((f, i) => (
              <Polyline key={`ouvert-${i}`} testID="endroit-ouvert" points={f.pts.map((p) => mTraits!.toPx(p)).map((p) => `${p.x},${p.y}`).join(' ')}
                fill="none" stroke={c.amber} strokeWidth={3.5} strokeDasharray="9 8" strokeLinecap="round" />
            ))}

            {coucheDesRetours}

            {/* Le retour choisi : lui seul se colore, pour qu'on voie bien
                que la sélection s'arrête au bout de la maçonnerie. */}
            {pierRun &&
              (() => {
                const w = walls.find((x) => x.id === pier?.wallId);
                if (!w) return null;
                return (
                  <Polygon
                    points={runQuad(w, pierRun)
                      .map((p) => mTraits!.toPx(p))
                      .map((p) => `${p.x},${p.y}`)
                      .join(' ')}
                    fill={c.blue}
                    stroke="none"
                  />
                );
              })()}

            </SurLaFeuille>
            {/* Le mur sélectionné repasse au-dessus du voile, bien lisible. */}
            {selectedWallId &&
              (() => {
                const siens = walls.filter((x) => (murTenu ? murTenu.ids.includes(x.id) : x.id === selectedWallId));
                if (siens.length === 0) return null;
                // Il suit le doigt quand on tire son coin ou qu'on le tourne.
                return (
                  <SurLaFeuille f={fTraits}>
                    {siens.map((w) => (
                      <SuitLeMur
                        key={w.id}
                        wall={w}
                        quad={quads.get(w.id)}
                        mapping={mTraits!}
                        selected
                        // L'autre côté du même trait est peut-être un autre mur, et une autre partie se choisit.
                        onPress={editable ? () => actes.current.appuiSurLeMur(w.id) : undefined}
                      />
                    ))}
                  </SurLaFeuille>
                );
              })()}


            {/*
              LES POINTS CARDINAUX, tout autour du plan.

              Le mur qui touche le N est le mur nord : c'est le nom que
              porteront aussi l'établi et le dossier imprimé. Le calcul de
              l'angle appartient à la vue — ici la rotation du plan —, le
              dessin est commun avec la 3D.
            */}
            {showNorth && north !== null && (
              <CardinalRing
                w={layout.w}
                h={layout.h}
                angleOf={(deg) =>
                  northScreenAngle(north, view.rot) + (deg * Math.PI) / 180
                }
              />
            )}

            <SurLaFeuille f={fTraits}>
            {/* Dégagements du meuble choisi : ce qui le sépare des murs, sur ses
                quatre côtés. Leur chiffre s'écrit avec les cotes. */}
            {meubleCote && (
              <SuitLeDoigt
                objet={meubleCote}
                render={(o) =>
                  degagementsDuMeuble(o).map(({ from, to }, i) => {
                    const A = mTraits!.toPx(from);
                    const B = mTraits!.toPx(to);
                    return (
                      <G key={i}>
                        <Line testID="trait-degagement" x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke={c.blue} strokeWidth={1} strokeDasharray="3 3" />
                        <Circle cx={A.x} cy={A.y} r={2} fill={c.blue} />
                        <Circle cx={B.x} cy={B.y} r={2} fill={c.blue} />
                      </G>
                    );
                  })
                }
              />
            )}
            {coucheDesTotales}
            {/* Portes / fenêtres : trouée dans le mur, puis trait de repérage */}
            {coucheDesBaies}
            {/* Les menuiseries qui suivent un mur en vol (voir `BaiesEnVol`). */}
            <BaiesEnVol mapping={mTraits!} />
            {/* Celle qu'on sort du tiroir. */}
            <PieceNeuveEnVol mapping={mTraits!} />
            </SurLaFeuille>

            {/* Hors édition, le nom passe avant tout, sauf l'appareillage au-dessus de lui. Un meuble dessiné, même sans geste, arrêterait l'appui sur l'iPhone. */}
            {editable ? null : <SurLaFeuille f={fMots}>{doigtsDesNoms}</SurLaFeuille>}
            <SurLaFeuille f={fTraits}>
            {coucheElectrique}
            {coucheDesLampes}

            {/* Les ondées des poses : pièces, meubles, menuiseries. */}
            {parts
              .filter((p) => piecesNees.has(p.roomId))
              .map((p) => {
                const g = mTraits!.toPx(p.labelAt);
                return (
                  <OndeePose
                    key={`nee-${p.roomId}`}
                    id={p.roomId}
                    cx={g.x}
                    cy={g.y}
                    color={c.blue}
                    rayon={44}
                  />
                );
              })}
            {objects
              .filter((o) => meublesNes.has(o.id))
              .map((o, i) => {
                const g = mTraits!.toPx({
                  x: o.transform[12],
                  z: o.transform[14],
                });
                return (
                  <OndeePose
                    key={`nee-${o.id}`}
                    id={o.id}
                    cx={g.x}
                    cy={g.y}
                    color={c.inkSoft}
                    rayon={30}
                    retard={i * 70}
                  />
                );
              })}
            {openings
              .filter((o) => menuiseriesNees.has(o.id))
              .map((o) => {
                const g = mTraits!.toPx({
                  x: (o.a.x + o.b.x) / 2,
                  z: (o.a.z + o.b.z) / 2,
                });
                return (
                  <OndeePose
                    key={`nee-${o.id}`}
                    id={o.id}
                    cx={g.x}
                    cy={g.y}
                    color={c.amber}
                    rayon={26}
                  />
                );
              })}

            </SurLaFeuille>

            <SurLaFeuille f={fTraits}>{coucheDesRappels}</SurLaFeuille>
            <SurLaFeuille f={fMots}>{doigtsDesReperes}</SurLaFeuille>
            {/* Le calque de capture : au-dessus de TOUT, et seulement
                pendant une pose. */}
            {/*
              LE CALQUE QUI TIRE UNE PIECE.

              Il vit au-dessus de tout, comme celui de la pose : on tire un
              rectangle sur le plan sans risquer d'attraper un mur ou un
              meuble en chemin. Il ne s'allume que quand on l'a demande.
            */}
            {traceMurs && mapping && (
              <CalqueTrace
                largeur={layout.w}
                hauteur={layout.h}
                mapping={mapping}
                walls={walls}
                coins={traceMurs.coins}
                aimant={traceMurs.aimant}
                cadre={cadreDuTrace(walls)}
                epaisseur={traceMurs.epaisseur}
                versCadre={pointDuCadre}
                onCoin={(v, depart) => onTraceCoin?.(v, depart)}
                marges={margesDeLEcran && { ...margesDeLEcran, bas: Math.max(margesDeLEcran.bas, traceMurs.bas ?? 0) }}
                plusieursDoigts={() => plusieursDoigts.current}
                couleurs={{ trait: c.blue, accroche: c.blueDark, texte: c.ink, fond: c.surface, cote: c.inkSoft }}
                corpsDesCotes={corpsDesCotes.mur * encreCotes}
              />
            )}
            {tracantPiece && (
              <Rect
                x={0}
                y={0}
                width={layout.w}
                height={layout.h}
                fill="transparent"
                accessibilityLabel="Tirer une pièce"
                onPressIn={(e) => {
                  /*
                    LES DEUX COINS SE COLLENT AUX MURS QUI SONT LA.

                    Sans aide, tomber sur un mur existant releve de la
                    chance : la reprise se joue a douze centimetres, deux
                    pixels sur un plan dezoome. L'aimant a la MEME portee que
                    la reprise — sinon il collerait la ou le magasin ne
                    reconnait plus rien, et l'on doublerait le mur.
                  */
                  const p = aimanterCoin(mapping.toMeters(pointDuCadre(e)), walls);
                  poseDuTirage.current = placeDuDoigt(e);
                  setTirage({ a: p, b: p });
                }}
                onResponderMove={(e) => {
                  /*
                    LE PREMIER COIN SE RELIT À CHAQUE PAS : l'appui part avant
                    la mesure du cadre (voir `CalqueTrace`). Lu une fois pour
                    toutes à l'appui, il restait où le cadre se tenait avant.
                  */
                  const pose = poseDuTirage.current;
                  const p = aimanterCoin(mapping.toMeters(pointDuCadre(e)), walls);
                  const a = pose ? aimanterCoin(mapping.toMeters(pointDuCadre(pose)), walls) : null;
                  setTirage((t) => (t ? { a: a ?? t.a, b: p } : t));
                }}
                onPressOut={() => {
                  const t = tirage;
                  poseDuTirage.current = null;
                  setTirage(null);
                  if (t) onTracerPiece?.(t.a, t.b);
                }}
              />
            )}
            {/*
              CE QU'ON EST EN TRAIN DE TIRER — et ses cotes, en direct.

              Sans elles, on tire a l'aveugle et l'on corrige apres coup :
              c'est precisement ce que le geste doit eviter.
            */}
            {tirage &&
              (() => {
                const p1 = mapping.toPx(tirage.a);
                const p2 = mapping.toPx(tirage.b);
                const x = Math.min(p1.x, p2.x);
                const y = Math.min(p1.y, p2.y);
                const w2 = Math.abs(p2.x - p1.x);
                const h2 = Math.abs(p2.y - p1.y);
                const lm = Math.abs(tirage.b.x - tirage.a.x);
                const pm = Math.abs(tirage.b.z - tirage.a.z);
                const cote = (v: number) =>
                  `${v.toFixed(2).replace('.', ',')} m`;
                return (
                  <G pointerEvents="none">
                    <Rect
                      x={x}
                      y={y}
                      width={w2}
                      height={h2}
                      fill={c.blue}
                      fillOpacity={0.12}
                      stroke={c.blue}
                      strokeWidth={2}
                      strokeDasharray="6 4"
                    />
                    <SvgText
                      x={x + w2 / 2}
                      y={y - 6}
                      fill={c.blue}
                      fontSize={12}
                      fontWeight="700"
                      textAnchor="middle">
                      {cote(lm)}
                    </SvgText>
                    <SvgText
                      x={x - 8}
                      y={y + h2 / 2}
                      fill={c.blue}
                      fontSize={12}
                      fontWeight="700"
                      textAnchor="end">
                      {cote(pm)}
                    </SvgText>
                  </G>
                );
              })()}
            {/*
              LES COTES DE LA RÈGLE — gardées, puis celle qu'on tire. Une
              cote d'architecte : un trait, deux talons, la longueur dans
              une pastille au milieu.
            */}
            <SurLaFeuille f={fTraits}>
            {mesuresTracees.map(({ m, cle, vive }) => {
              const p1 = mTraits!.toPx(m.a);
              const p2 = mTraits!.toPx(m.b);
              const L = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
              const tx = (-(p2.y - p1.y) / L) * 6;
              const ty = ((p2.x - p1.x) / L) * 6;
              const choisie = cle === selectedMesureId;
              const encre = vive || choisie ? c.blue : c.ink;
              return (
                <G key={cle} accessible={!vive && editable} accessibilityLabel={`Mesure de ${texteDeMesure(m)}`} onPress={choisirLaMesure(cle, vive)}>
                  {!vive && editable ? (
                    <>
                      <LigneAViser x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} marge={22} />
                      <SousLeMot ancre={{ x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }} reduit={encreDuChoisi / encreTraits} tour={rotTraits - view.rot}>
                        <Rect x={-largeurDeMesure(texteDeMesure(m)) / 2} y={-10} width={largeurDeMesure(texteDeMesure(m))} height={20} fill="transparent" />
                      </SousLeMot>
                    </>
                  ) : null}
                  <Line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={encre} strokeWidth={vive ? 2 : 1.4} />
                  {[p1, p2].map((q, i) => (
                    <Line key={i} x1={q.x - tx} y1={q.y - ty} x2={q.x + tx} y2={q.y + ty} stroke={encre} strokeWidth={vive ? 2 : 1.4} />
                  ))}
                </G>
              );
            })}
            </SurLaFeuille>
            {regle?.a && !regle.b && (
              <Circle cx={mapping.toPx(regle.a).x} cy={mapping.toPx(regle.a).y} r={5} fill={c.blue} pointerEvents="none" />
            )}
            {regle && (
              <Rect
                x={0}
                y={0}
                width={layout.w}
                height={layout.h}
                fill="transparent"
                onPress={(e) => {
                  // Le point tombe sous le doigt : voir `pointDuCadre`.
                  onRegleTap?.(mapping.toMeters(pointDuCadre(e)), 18 / mapping.scale);
                }}
              />
            )}
            {onPoseAuMur && (
              <Rect
                testID="calque-pose-murale"
                x={0}
                y={0}
                width={layout.w}
                height={layout.h}
                fill="transparent"
                onPress={poserSousLeDoigt}
              />
            )}
            {placing && (
              <Rect
                x={0}
                y={0}
                width={layout.w}
                height={layout.h}
                fill="transparent"
                onPress={(e) => {
                  // Le spot, le point lumineux ou la note tombe sous le
                  // doigt : voir `pointDuCadre`.
                  onPlaceAt?.(mapping.toMeters(pointDuCadre(e)));
                }}
              />
            )}
          </ToileDuPlan>
          {/* Tout ce qui se lit, chacun sur son papier (voir `EtiquetteDuPlan`). SOURD : ce qui s'y touche a sa cible dans la toile (voir `doigtsDesNoms`). */}
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            {/* Un glissement ne déplace que cette vue : aucun mot ne se rend. */}
            <View testID="mots-du-plan" collapsable={false} style={[StyleSheet.absoluteFill, { transform: [{ translateX: view.ox }, { translateY: view.oy }] }]}>
              <CadreDesMotsContext.Provider value={cadreDesMots}>
              <TourLuContext.Provider value={tourLuDuPlan(view.rot - rotMots)}>
                <CoucheDesCotes mots={motsDesCotes} donnees={donneesDesNoms} pres={pretDeLEcran} />
                {motsDuChoisi()}
                {coucheDesReperes}
                {coucheDesPhotos}
                {coucheDesCartouches}
                {coucheDuPourquoi}
                {coucheDesNotes}
              </TourLuContext.Provider>
              </CadreDesMotsContext.Provider>
            </View>
          </View>

          {/* La poignée de l'appareil de plafond choisi : hors du SVG, comme
              celle d'un meuble — un PanResponder ne vit pas dans un tracé. */}
          {editable &&
            selectedCeilingId &&
            (() => {
              const cl = (ceiling ?? []).find((x) => x.id === selectedCeilingId);
              const applique = cl ? undefined : appliques.find((x) => x.id === selectedCeilingId);
              const d = applique && dessinsDesLampes.find((x) => x.id === applique.id);
              const mur = applique && walls.find((x) => x.id === applique.wallId);
              if (applique && mur && d && d.forme === 'barre') {
                return <PoigneeDApplique key={applique.id} f={applique} wall={mur} center={mapping.toPx(d.at)} rayon={12} mapping={mapping} />;
              }
              if (!cl) return null;
              const q = mapping.toPx(cl.at);
              return (
                <CeilingDragHandle
                  id={cl.id}
                  center={q}
                  rayon={Math.max(8, rayonDuPointLumineux(mapping.scale / encreTraits) * encreTraits)}
                  mapping={mapping}
                  at={cl.at}
                  onTap={() => onSelectCeiling?.(cl.id)}
                />
              );
            })()}

          {/* Une ligne de spots choisie entière : chacun de ses spots la tire d'un bloc. */}
          {editable &&
            !selectedCeilingId &&
            selectedCeilingRow &&
            (ceiling ?? [])
              .filter((cl) => cl.row === selectedCeilingRow)
              .map((cl) => (
                <CeilingDragHandle
                  key={`ligne-${cl.id}`}
                  id={cl.id}
                  ligne={selectedCeilingRow}
                  center={mapping.toPx(cl.at)}
                  rayon={Math.max(8, rayonDuPointLumineux(mapping.scale / encreTraits) * encreTraits)}
                  mapping={mapping}
                  at={cl.at}
                  onTap={() => onSelectCeiling?.(cl.id)}
                />
              ))}

          {/* La porte ou la fenêtre choisie : elle se glisse, d'un bout du mur à l'autre et d'un mur à l'autre. */}
          {editable &&
            onSelectOpening &&
            openings
              .filter((o) => o.id === selectedOpeningId)
              .map((o) => (
                <PoigneeDOuverture
                  key={`glisser-${o.id}`}
                  o={o}
                  mapping={mapping}
                  onTap={() => actes.current.toucher(actes.current.cibleDeLaBaie(o.id), () => actes.current.appuiSurLaBaie(o.id))}
                  onDire={onOuvertureDeplacee}
                />
              ))}

          {/* Les bouts de la règle se glissent : un doigt n'y vise pas au centimètre. */}
          {regle &&
            (['a', 'b'] as const).map((bout) => {
              const at = regle[bout];
              if (!at) return null;
              return (
                <RegleHandle
                  key={bout}
                  center={mapping.toPx(at)}
                  at={at}
                  mapping={mapping}
                  onMove={(q, tol) => onRegleBout?.(bout, q, tol)}
                />
              );
            })}

          {/* PLUSIEURS MEUBLES CHOISIS : l'ensemble se glisse d'un doigt. */}
          {meublesChoisis && meublesChoisis.length >= 2 && showFurniture && editable &&
            (() => {
              const choisis = meublesDuNiveau.filter((x) => meublesChoisis.includes(x.id));
              if (choisis.length < 2) return null;
              // La boîte écran de l'ensemble : c'est elle qu'on empoigne.
              let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
              for (const o of choisis) {
                const f = footprintOf(o, partOf, facesPlan);
                const ang = f.yaw;
                for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
                  const q = mapping.toPx({
                    x: f.cx + Math.cos(ang) * (f.width / 2) * sx - Math.sin(ang) * (f.depth / 2) * sz,
                    z: f.cz + Math.sin(ang) * (f.width / 2) * sx + Math.cos(ang) * (f.depth / 2) * sz,
                  });
                  x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y);
                  x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y);
                }
              }
              return (
                <GroupeDragHandle
                  ids={choisis.map((o) => o.id)}
                  box={{ x: x0 - 8, y: y0 - 8, w: x1 - x0 + 16, h: y1 - y0 + 16 }}
                  mapping={mapping}
                  onTap={(q) => {
                    // Un appui sans glisser : le meuble dessous s'ajoute ou se retire.
                    const dessous = meublesDuNiveau.find((o) => estSousLeDoigt(o, q));
                    if (dessous) onSelectObject?.(dessous.id);
                  }}
                />
              );
            })()}

          {/* Meuble sélectionné : poignée de déplacement + bouton supprimer */}
          {/* Le meuble sélectionné : toute son emprise se glisse, sa croix
              et sa poignée de rotation flottent HORS de lui.

              Une poignée de 44 px au centre ne suffisait pas : dès qu'on
              posait le doigt à côté du centre — c'est-à-dire presque
              partout sur un lit —, c'était le plan qui se déplaçait. */}
          {selectedObjectId &&
            showFurniture &&
            (() => {
              const tenu = meublesDuNiveau.find((x) => x.id === selectedObjectId);
              if (!tenu) return null;
              return (
                <SuitLeDoigt
                  objet={tenu}
                  render={(o) => {
                    const f = footprintOf(o, partOf, facesPlan);
                    const p = mapping.toPx({ x: f.cx, z: f.cz });
                    const { hw, hh, bx, by } = autourDuMeuble(f, p);
                    objBox.current = { x: p.x, y: p.y, hw, hh };
                    /*
                      LES POIGNÉES S'EN VONT AVEC LE MEUBLE. Ses cinq ronds
                      vivaient ici, sans un mot ; ils sont dans sa fiche, comme
                      ceux d'une porte. Il reste ce qui se tire : lui, et sous
                      « Mesures » ses bords et la flèche qui le tourne. Poussé
                      hors du cadre, il les emmène.
                    */
                    const dansLeChamp =
                      p.x + hw > 0 &&
                      p.x - hw < layout.w &&
                      p.y + hh > 0 &&
                      p.y - hh < layout.h;
                    if (!dansLeChamp) return null;
                    /*
                      LES QUATRE BORDS SE TIRENT — quand les cotes sont demandées.

                      Hors cotes, on déplace ; en cotes, on dimensionne. Les
                      afficher en permanence poserait quatre cibles de plus autour
                      d'un meuble qu'on veut seulement pousser.
                    */
                    const cotesTirables: {
                      cote: 'largeur+' | 'largeur-' | 'profondeur+' | 'profondeur-';
                      n: { x: number; z: number };
                      demi: number;
                    }[] = [
                      { cote: 'largeur+', n: { x: Math.cos(f.yaw), z: Math.sin(f.yaw) }, demi: f.width / 2 },
                      { cote: 'largeur-', n: { x: -Math.cos(f.yaw), z: -Math.sin(f.yaw) }, demi: f.width / 2 },
                      { cote: 'profondeur+', n: { x: -Math.sin(f.yaw), z: Math.cos(f.yaw) }, demi: f.depth / 2 },
                      { cote: 'profondeur-', n: { x: Math.sin(f.yaw), z: -Math.cos(f.yaw) }, demi: f.depth / 2 },
                    ];
                    // Verrouillé : ni glisser, ni tourner, ni étirer — la corbeille et
                    // les cotes restent (manque proposé par l'agent testeur MEUBLES).
                    const fige = estVerrouille(o);
                    return (
                      <>
                        {!fige && (
                        <ObjectDragHandle
                          objectId={o.id}
                          center={p}
                          half={{ x: hw, y: hh }}
                          mapping={mapping}
                          raw={o}
                          onRefus={signalerRefus}
                          onTap={
                            onSelectObject
                              ? (q, hesite) => {
                                  // Dans la marge de la table, le doigt est sur sa chaise :
                                  // c'est elle qu'il veut, pas relâcher la table.
                                  // Le plus petit d'abord : la table basse, pas le tapis dessous.
                                  const voisin =
                                    q && !estSousLeDoigt(o, q)
                                      ? meublesDuNiveau
                                          .filter((x) => x.id !== o.id && estSousLeDoigt(x, q))
                                          .sort((x, y) => x.width * x.depth - y.width * y.depth)[0]
                                      : undefined;
                                  // Une phrase prend la place des flèches : ce premier appui les
                                  // rappelle (voir `retenuIci`), le suivant relâche.
                                  onSelectObject(voisin?.id ?? (retenuPar || hesite ? o.id : null));
                                }
                              : undefined
                          }
                        />
                        )}
                        {showObjectDims && !fige &&
                          cotesTirables.map((b) => {
                            // Milieu du bord, et un point voisin LE LONG du bord :
                            // deux projections suffisent à connaître son angle à
                            // l'écran, quelle que soit la rotation du plan.
                            const mil = mapping.toPx({
                              x: f.cx + b.n.x * b.demi,
                              z: f.cz + b.n.z * b.demi,
                            });
                            const cote2 = mapping.toPx({
                              x: f.cx + b.n.x * b.demi - b.n.z * 0.2,
                              z: f.cz + b.n.z * b.demi + b.n.x * 0.2,
                            });
                            const inclinaison =
                              (Math.atan2(cote2.y - mil.y, cote2.x - mil.x) * 180) /
                              Math.PI;
                            /*
                              LA POIGNÉE SE POSE JUSTE DEHORS, pas sur le meuble.

                              Sa zone touchable fait quarante points ; posées sur
                              les quatre bords d'un meuble de soixante centimètres,
                              elles se rejoignaient au milieu et couvraient toute
                              sa surface — il devenait impossible de le DÉPLACER,
                              chaque appui tombant sur une poignée. Douze points
                              vers l'extérieur, et l'intérieur du meuble redevient
                              ce qu'il doit être : la prise pour le pousser.
                            */
                            const vers = Math.hypot(mil.x - p.x, mil.y - p.y) || 1;
                            const at = {
                              x: mil.x + ((mil.x - p.x) / vers) * RECUL_DES_POIGNEES,
                              y: mil.y + ((mil.y - p.y) / vers) * RECUL_DES_POIGNEES,
                            };
                            return (
                              <SideHandle
                                key={b.cote}
                                objectId={o.id}
                                // Le magasin raisonne sur le transform brut : si le
                                // dessin a retourné le meuble, le bord se traduit.
                                cote={coteVersLeMagasin(
                                  b.cote,
                                  f.yaw,
                                  Math.atan2(o.transform[2], o.transform[0]),
                                )}
                                at={at}
                                angle={inclinaison}
                                normale={b.n}
                                mapping={mapping}
                              />
                            );
                          })}
                        {/* Tourner d'un quart est dans la fiche ; tourner au degré près se
                            règle, avec le reste, sous « Mesures ». */}
                        {showObjectDims && !fige && (
                        <RotateHandle
                          objectId={o.id}
                          center={p}
                          at={{ x: bx, y: by }}
                          raw={o}
                          viewRot={view.rot}
                          frame={frame}
                        />
                        )}
                      </>
                    );
                  }}
                />
              );
            })()}

          {/*
            CELUI QUI BLOQUE SE GLISSE DU PREMIER COUP. « Faites glisser une
            table de chevet », et le doigt posé dessus, le lit encore choisi,
            emmenait le plan. Au-dessus des poignées du lit : celle de son bord
            couvre la table. Le lit reste choisi, pour retaper sa mesure.
          */}
          {selectedObjectId &&
            showFurniture &&
            (retenuPar?.glisser || caches.size > 0) &&
            meublesDuNiveau
              .filter((o) => aGlisser.has(o.id) && (retenuPar?.glisser || caches.has(o.id)))
              .map((meuble) => (
                <SuitLeDoigt
                  key={`retient-${meuble.id}`}
                  objet={meuble}
                  render={(o) => {
                    const f = footprintOf(o, partOf, facesPlan);
                    const p = mapping.toPx({ x: f.cx, z: f.cz });
                    const { hw, hh } = autourDuMeuble(f, p);
                    return (
                      <ObjectDragHandle
                        objectId={o.id}
                        center={p}
                        half={{ x: Math.max(22, hw - 10), y: Math.max(22, hh - 10) }}
                        mapping={mapping}
                        raw={o}
                        onRefus={signalerRefus}
                        onTap={onSelectObject ? () => onSelectObject(o.id) : undefined}
                      />
                    );
                  }}
                />
              ))}

          {/*
            LA PIÈCE QU'ON VIENT DE POSER SE TIRE PAR SES BORDS.

            Relevé du patron : « le "ajouter une pièce" ne montre pas qu'il
            faut créer la pièce, et de plus au glissement, ça s'annule tout
            seul avec le déplacement du plan. On doit faire une pièce basique
            modifiable comme un meuble sur ses côtés, en pointillés, et on
            doit pouvoir le placer en le glissant avec le doigt dans sa
            surface ».

            UNE PAR CÔTÉ LIBRE (choix 50) : jamais sur un mur relevé, ni sur
            une cloison qu'une autre pièce partage (voir `coteQuiSeTire`).
          */}
          {poignees && (
            <PoigneesDeLaPiece
              roomId={poignees.roomId}
              cotes={poignees.cotes}
              contour={poignees.contour}
              murs={poignees.murs}
              mapping={mapping}
            />
          )}

          {/*
            LA PASTILLE QUI REFERME LE PLAN.

            Elle se pose au milieu du manque, et dit sa largeur : on sait ce
            qu'on va poser avant d'appuyer. Un appui tend le mur — avec la
            porte, si l'écart en a la taille.
          */}
          {editable &&
            onComblerTrou &&
            trous.map((t, i) => {
              const dPastille = taillePastilleTrou(mapping.scale);
              const p0 = mapping.toPx(t.a);
              const p1 = mapping.toPx(t.b);
              const pc = t.coin ? mapping.toPx(t.coin) : null;
              const mx = pc ? pc.x : (p0.x + p1.x) / 2;
              const my = pc ? pc.y : (p0.y + p1.y) / 2;
              return (
                <Presse
                  key={`combler-${i}`}
                  style={[
                    styles.trouPastille,
                    {
                      width: dPastille,
                      height: dPastille,
                      borderRadius: dPastille / 2,
                      left: mx - dPastille / 2,
                      top: my - dPastille / 2,
                    },
                  ]}
                  accessibilityLabel={
                    t.coin
                      ? `Fermer le coin ouvert de ${Math.round(t.ecart * 100)} cm`
                      : `Combler le trou de ${Math.round(t.ecart * 100)} cm`
                  }
                  /*
                    CE QU'ON VISE EST PETIT, CE QU'ON TOUCHE RESTE LARGE.

                    La pastille rétrécit avec le plan ; le doigt, lui, ne
                    rétrécit pas. Le débord reprend donc exactement ce
                    qu'elle a rendu — la cible garde les trente-quatre
                    points d'avant, plus les huit de marge.
                  */
                  hitSlop={(() => {
                    const d = Math.max(8, (34 - dPastille) / 2 + 8);
                    return { top: d, bottom: d, left: d, right: d };
                  })()}
                  onPress={() => onComblerTrou(t)}>
                  <Svg
                    width={dPastille * 0.53}
                    height={dPastille * 0.53}
                    viewBox="0 0 24 24">
                    {['M12 5 v14', 'M5 12 h14'].map((dd) => (
                      <Path
                        key={dd}
                        d={dd}
                        stroke="#FFFFFF"
                        strokeWidth={2.6}
                        strokeLinecap="round"
                        fill="none"
                      />
                    ))}
                  </Svg>
                </Presse>
              );
            })}

          {/* « FERMER » DIT CE QUE FAIT L'APPUI : un « + » seul sur un trait orange ne le disait pas. */}
          {!!onFermer &&
            fermetures?.map((f, i) => {
              const px = f.pts.map((p) => mapping.toPx(p));
              // Au milieu du plus long côté : sur un angle, le bouton cachait le coin.
              const [a, b] = px.slice(1).map((q, k) => [px[k], q]).sort((m, n) => Math.hypot(n[0].x - n[1].x, n[0].y - n[1].y) - Math.hypot(m[0].x - m[1].x, m[0].y - m[1].y))[0];
              return (
                <Presse
                  key={`fermer-${i}`}
                  accessibilityRole="button"
                  accessibilityLabel="Fermer la pièce"
                  accessibilityHint="Pose le mur qui manque"
                  hitSlop={8}
                  style={[styles.fermer, { left: (a.x + b.x) / 2 - 36, top: (a.y + b.y) / 2 - 16 }]}
                  onPress={() => onFermer(f)}>
                  <Text style={styles.fermerMot}>Fermer</Text>
                </Presse>
              );
            })}

          {/*
            PLUS DE MENU NI D'ASTUCE POSÉS SUR LE PLAN — relevé du patron,
            captures à l'appui : « le problème concerne le placement des
            menus de mur sur le plan 2D ; fais un menu fixe qui ne gênera pas
            la visibilité du plan ». La barre d'actions flottait à côté du mur
            choisi, et l'astuce du retour se posait sous les pastilles du
            haut : deux blocs de plus en travers du dessin, ajoutés à la carte
            du bas. Tout passe dans le menu fixe de l'écran (voir
            `carteOuverte`, `ResultScreen`) — gestes, mesures et consigne.
          */}
          {/*
            LES COINS QU'ON TIRE : CEUX DU MUR CHOISI, ET EUX SEULS.

            Chaque coin du plan portait une poignée INVISIBLE de quarante-
            quatre points, en permanence en mode édition. Elle prenait le
            doigt dès qu'il se posait : viser une prise près d'un angle,
            c'était tirer l'angle — le mur « se déformait tout seul ». Les
            poignées ne viennent plus qu'avec le mur qu'on a choisi, elles se
            VOIENT, et un simple appui dessus relâche le mur comme le ferait
            un appui sur lui.
          */}
          {editable &&
            selectedWallId &&
            // Pendant la pose, ces ronds couvraient un départ de cloison.
            !poses?.length &&
            (() => {
              const w = murTenu?.mur ?? walls.find((x) => x.id === selectedWallId);
              if (!w) return null;
              return (['a', 'b'] as const).map((end) => {
                // Le bout d'un mur de plusieurs traits est celui du dernier : tiré, il l'allonge sans le plier là où la pièce d'à côté s'accroche.
                const m = murTenu && murTenu.ids.length > 1 ? murTenu.morceaux[end === 'a' ? 0 : murTenu.morceaux.length - 1] : null;
                const bout = m ? { wallId: m.id, end: (m.sens > 0) === (end === 'a') ? ('a' as const) : ('b' as const), axe: { a: w.a, b: w.b } } : { wallId: w.id, end };
                return (
                <CornerHandle
                  key={`${w.id}:${end}`}
                  corner={{ x: w[end].x, z: w[end].z, ...bout }}
                  mapping={mapping}
                  onTap={() => onSelectWall(null)}
                />
                );
              });
            })()}

          {/*
            LE MUR CHOISI SE TOURNE — IL NE SE POUSSE PLUS AU DOIGT.

            Relevé du patron : « la sélection d'éléments sur le plan 2D est
            capricieuse, et le mur se déforme parfois sans faire exprès en
            essayant de cliquer sur un élément d'une pièce proche du mur ».
            La bande de prise du mur choisi — trente-quatre points, posée
            PAR-DESSUS le dessin — avalait l'appui destiné à la prise ou à
            l'interrupteur collé contre lui, et dix points de tremblement
            poussaient la cloison. Le décalage se dit maintenant au chiffre,
            dans la barre du mur (« Décaler ») ; la rotation garde sa
            poignée, posée à l'écart du mur.
          */}
          {editable &&
            selectedWallId &&
            (() => {
              const w = murTenu?.mur ?? walls.find((x) => x.id === selectedWallId);
              if (!w) return null;
              /*
                LA POIGNÉE PREND LE CÔTÉ OPPOSÉ AU MENU.

                Les deux se posent perpendiculairement au milieu du mur — le
                menu du côté de la pièce, et la poignée, avant, d'un côté
                FIXE : dès que ces deux côtés coïncidaient, quatorze points
                les séparaient et le rond bleu se posait SUR la barre
                (capture du chantier). Le côté de la pièce appartient au
                menu — c'est là qu'on lit ; la poignée, qui est un geste,
                prend l'autre flanc. Ils ne peuvent plus se toucher, par
                construction, et le banc le prouve mur par mur.
              */
              const a2 = mapping.toPx(w.a);
              const b2 = mapping.toPx(w.b);
              const mid = { x: (a2.x + b2.x) / 2, y: (a2.y + b2.y) / 2 };
              const ctr = partOf.get(roomOf(w))?.labelAt;
              const cc = ctr
                ? mapping.toPx(ctr)
                : { x: layout.w / 2, y: layout.h / 2 };
              const versPiece =
                -(b2.y - a2.y) * (cc.x - mid.x) +
                  (b2.x - a2.x) * (cc.y - mid.y) >=
                0
                  ? 1
                  : -1;
              /*
                ILS ONT ÉCHANGÉ LEURS FLANCS.

                Le menu prenait le côté de la pièce — « c'est là qu'on lit » —
                et la poignée l'autre. Relevé du patron : « affiche-la en
                dehors de la pièce si possible ». Le menu est sorti ; la
                poignée prend donc la place laissée, dedans. Ce qui compte
                n'a pas changé d'un pouce : ils sont sur des flancs OPPOSÉS,
                par construction, et le banc le prouve mur par mur.
              */
              /*
                … SAUF SUR UN NOM DE PIÈCE — contrôle du 30/12 : sur un petit
                iPhone, les deux ronds ne laissaient lire que « 33 ı » de
                « SdE · 6,83 m² ». L'autre flanc, s'il est libre.
              */
              const surUnNom = (s: 1 | -1) => {
                const ronds = [poigneeAt(w, mapping, s, { w: layout.w, h: layout.h }), croixDuMurAt(w, mapping, s, { w: layout.w, h: layout.h })];
                return [...cartouches.values()].some((car) => {
                  const k = encreDuNom(view.zoom, car.echelle);
                  const n = milieuDuNom(car, mapping, k);
                  return ronds.some((r) => Math.abs(r.x - n.x) < (car.wpx * k) / 2 + 19 && Math.abs(r.y - n.y) < (car.hpx * k) / 2 + 19);
                });
              };
              const autre = versPiece === 1 ? -1 : 1;
              const sens: 1 | -1 = surUnNom(versPiece) && !surUnNom(autre) ? autre : versPiece;
              return (
                <React.Fragment key={`mur-${w.id}`}>
                  {/* Une pièce accolée le tient droit : on n'en tourne qu'une partie (« Une partie »). */}
                  {(murTenu?.ids.length ?? 1) < 2 && (
                    <WallRotateHandle
                      wall={w}
                      mapping={mapping}
                      sens={sens}
                      borne={{ w: layout.w, h: layout.h }}
                    />
                  )}
                  {/*
                    LA CORBEILLE À CÔTÉ DE LA ROTATION — relevé du patron :
                    « une croix de suppression à côté du bouton de
                    rotation, directement à côté du mur, pour gagner du
                    temps ». Même flanc que la poignée, un cran plus loin
                    le long du mur : jamais sur la barre du mur, qui est
                    de l'autre côté.
                  */}
                  {onDeleteWall ? (
                    <CorbeilleDuMur
                      wall={w}
                      mapping={mapping}
                      sens={sens}
                      borne={{ w: layout.w, h: layout.h }}
                      onPress={() => onDeleteWall(w.id)}
                    />
                  ) : null}
                </React.Fragment>
              );
            })()}
        </CoucheDuPlan>
      )}
      {/* Plusieurs choses sous le doigt : laquelle ? (voir `toucher`) */}
      {choixSousLeDoigt && (
        <ChoixSousLeDoigt
          choix={choixSousLeDoigt}
          largeur={layout.w}
          hauteur={layout.h}
          marges={marges}
          {...(() => {
            const pile = objects.filter((o) => choixSousLeDoigt.cibles.some((x) => x.meuble === o.id));
            return { plan: planSousLaCarte(choixSousLeDoigt, pile), face: mapping ? faceDeLaPile(pile, solDesMurs(walls), tourDuPlan()) : [] };
          })()}
          montre={montre}
          onMontrer={setTenuSurLaCarte}
          onFermer={() => setChoixSousLeDoigt(null)}
        />
      )}
    </View>
  );
}, memesProps);

/**
 * Un mur au plan : corps poché dont les quatre coins viennent des onglets
 * partagés (`wallQuads`) — deux murs qui se rejoignent forment donc un angle
 * franc, sans recouvrement ni fente.
 */
/*
  MÉMOÏSÉ : DEUX TRACÉS PAR MUR, ET UN SEUL CHANGE QUAND ON EN CHOISIT UN.
  Relevé des testeurs : « WallBody non plus (2 instances par mur, avec des
  onPress en ligne) ». L'appui de chaque mur est désormais un relais stable
  (`appuiDuMur`), et le choix d'un mur ne redessine que lui.
*/
// Le même nom dedans : les bancs comptent ses rendus dans les piles d'appels.
// eslint-disable-next-line @typescript-eslint/no-shadow
const WallBody = React.memo(function WallBody({
  wall,
  quad,
  mapping,
  selected,
  neuve,
  sansCorps,
  couche = 'trait',
  exterieur,
  onPress,
  enVol,
}: {
  wall: WallSeg;
  quad?: WallQuad;
  /**
   * LE CÔTÉ DU DEHORS, pour un mur de façade : la surépaisseur que le poché
   * y dessine se touche aussi (voir `cibleDeFacade`).
   */
  exterieur?: 1 | -1;
  mapping: EffMapping;
  selected: boolean;
  /**
   * LE MUR D'UNE PIECE PAS ENCORE ARRETEE — il se dessine en pointillés.
   *
   * Relevé du patron sur la pièce qu'on ajoute : « on doit faire une pièce
   * basique modifiable comme un meuble sur ses côtés, en pointillés ». Le
   * poché noir dit la maçonnerie RELEVÉE ; celle qu'on est en train de
   * poser n'en est pas encore une, et le trait ouvert le dit sans un mot.
   * Il se referme au lâcher (`arreterPiece`).
   */
  neuve?: boolean;
  /**
   * Le corps ne se peint pas : le POCHÉ dessine la maçonnerie d'un seul
   * tenant (voir `pocheDesMurs`). Il reste pour le toucher — et se peint en
   * bleu quand le mur est choisi.
   */
  sansCorps?: boolean;
  /**
   * LES DEUX ZONES D'UN MUR N'ONT PAS LE MÊME DROIT.
   *
   * Relevé du patron : « fais en sorte que le mur ne soit pas sélectionné si
   * on clique sur le centre d'une petite pièce — par exemple je clique sur
   * un meuble dans une petite pièce, c'est le mur qui est sélectionné car
   * proche ».
   *
   * Ce n'était pas une affaire de taille de cible, mais d'ORDRE DE DESSIN.
   * Les murs se peignent APRÈS les meubles, donc au-dessus : les trois
   * points de tolérance qui débordent de chaque côté du poché volaient
   * l'appui à ce qui était dessous. Dans une salle d'eau de 3,8 m², une
   * baignoire est plaquée contre le mur — son nu et le nu du poché ne font
   * qu'un — et le halo mordait sur elle toute sa longueur.
   *
   * On sépare donc ce qui SE VOIT de ce qui ne se voit pas. Le `trait` — le
   * poché, ce qu'on vise — reste au-dessus de tout. Le `halo` — la
   * tolérance, invisible — descend SOUS les meubles, où il ne sert plus que
   * là où rien d'autre n'est dessiné. Toucher un mur prend le mur ; toucher
   * à côté d'un mur ne le prend que si la place est libre.
   */
  couche?: 'halo' | 'trait';
  /** Le mur borde une pièce en défaut de conformité électrique. */
  onPress?: () => void;
  /**
   * LE MUR SUIT LE DOIGT — voir `store/planEnVol`. Le poché ne le dessine
   * plus le temps du geste (voir `CoucheDuPoche`) : son corps se peint ici,
   * plein, avec ses onglets en vol.
   */
  enVol?: boolean;
}) {
  const c = useTheme();
  const a = mapping.toPx(wall.a);
  const b = mapping.toPx(wall.b);
  // Sous une certaine échelle le poché est plus fin qu'un trait : on garde
  // alors un trait plein, sinon le mur disparaît quand on dézoome.
  const bodyPx = WALL_T * mapping.scale;
  const body =
    quad && bodyPx >= 2.5
      ? quadPoints(quad)
          .map((p) => mapping.toPx(p))
          .map((p) => `${p.x},${p.y}`)
          .join(' ')
      : null;

  /*
    LA COUPE DU MUR EST NOIRE. TOUJOURS.

    Elle virait au rouge foncé dès qu'un constat de conformité touchait la
    pièce — et comme un salon en porte presque toujours un, TOUS les murs
    sortaient bordeaux. Le relevé du chantier, en comparant à un plan
    concurrent : « l'épaisseur vue du dessus est noire ». C'est la convention
    du dessin d'architecte, et c'est ce qui rend un plan lisible d'un coup
    d'œil : le poché dit la maçonnerie, rien d'autre.

    L'alerte n'est pas perdue pour autant : elle se dit sur le CARTOUCHE de
    la pièce, d'un point ambre à côté du nom. Un défaut se signale là où
    on lit la pièce, pas en repeignant ses quatre murs.
  */
  const teinte = selected ? c.blue : c.ink;

  if (couche === 'halo') {
    return (
      <G onPress={onPress} pointerEvents={GROUPE_MUET}>
        {/*
          LA CIBLE SUIT LE MUR DESSINÉ — relevé du patron : « la sélection
          d'un mur est capricieuse, et un clic au centre de la pièce
          sélectionne un mur proche… il faut que ce soit le mur qui soit
          strictement cliquable ».

          Elle faisait TRENTE points de large, en dur : quinze débordant dans
          la pièce, quinze au-dehors. Quinze points ne veulent rien dire tant
          qu'on ne sait pas à quelle échelle on regarde — à l'ouverture d'un
          logement ils valent trente-sept centimètres, et sur un plan dézoomé
          près d'un mètre. Le placard d'un mètre dix était alors entièrement
          couvert par les halos de ses quatre murs : plus un seul point où
          toucher le sol.

          Elle vaut donc l'ÉPAISSEUR DU POCHÉ plus trois points de chaque
          côté — ce qu'il faut pour le tremblement du doigt, et rien de plus.
          Elle grandit avec le zoom, comme le mur. Le plancher de douze points
          garde visable un mur dessiné fin ; en dessous, on zoome, comme pour
          tout le reste du plan.

          Le même défaut avait déjà été corrigé sur les retours de mur percés
          (« 18 px de halo débordaient de neuf pixels dans la pièce ») ; le mur
          entier, lui, était resté à trente.

          ET ELLE SE DESSINE SOUS LES MEUBLES — voir `couche` : une tolérance
          invisible n'a pas à voler l'appui d'un dessin qu'on voit.
        */}
        {/* En lecture il n'a rien à prendre : muet, il laisse l'appui à la fenêtre d'à côté. */}
        <LigneAViser x1={a.x} y1={a.y} x2={b.x} y2={b.y} corps={bodyPx} marge={6} mini={12} pointerEvents={onPress ? 'auto' : 'none'} />
      </G>
    );
  }

  /*
    TOUT LE TRAIT NOIR SE TOUCHE — relevé du patron : « on doit cliquer sur la
    partie intérieure de la largeur du mur ». La façade est dessinée plus
    épaisse vers le dehors ; cette part-là répond maintenant aussi.
  */
  const facade =
    exterieur && onPress && !neuve
      ? cibleDeFacade(wall, exterieur, undefined, quad ? distanceAuTrait(wall, exterieur > 0 ? quad.a1 : quad.a2) : undefined)
          .map((p) => mapping.toPx(p))
          .map((p) => `${p.x},${p.y}`)
          .join(' ')
      : null;

  // En lecture un mur ne se choisit pas : sourd, il laisse l'appui à la porte peinte sous son bout.
  const sourd = onPress ? undefined : ('none' as const);
  return (
    <G onPress={onPress} pointerEvents={GROUPE_MUET}>
      {facade ? <Polygon points={facade} fill="transparent" stroke="none" /> : null}
      {/*
        ICI, PLUS DE HALO : la cible de cette couche, c'est le poché
        lui-même — ce qu'on voit et ce qu'on vise. La tolérance est passée
        dessous, avec les meubles (voir `couche`).

        Un mur dessiné fin — plan dézoomé, poché plus mince qu'un trait —
        n'est donc plus visable QUE par son halo. C'est voulu : qui vise un
        mur fin zoome, comme pour tout le reste du plan.
      */}
      {neuve ? (
        // Le contour seul, en tirets : rien n'est poché tant que la pièce
        // n'est pas arrêtée.
        <Line
          pointerEvents={sourd}
          x1={a.x}
          y1={a.y}
          x2={b.x}
          y2={b.y}
          stroke={teinte}
          strokeWidth={2.5}
          strokeLinecap="butt"
          strokeDasharray="7,5"
        />
      ) : body ? (
        <Polygon pointerEvents={sourd} points={body} fill={sansCorps && !selected && !(enVol && !seDistingue(wall)) ? 'transparent' : teinte} stroke="none" />
      ) : (
        <Line
          pointerEvents={sourd}
          x1={a.x}
          y1={a.y}
          x2={b.x}
          y2={b.y}
          stroke={teinte}
          strokeWidth={2.5}
          strokeLinecap="butt"
        />
      )}
    </G>
  );
});

/**
 * LE MUR QUI SUIT LE DOIGT — et lui seul se redessine.
 *
 * Le pendant de `SuitLeDoigt` pour les murs (voir `store/planEnVol`) : tant
 * que son mur n'est pas en vol, il rend le mur du magasin, tel quel. Tiré,
 * tourné, emporté avec sa pièce, il le rend à sa place en vol — son corps
 * plein avec son onglet en vol (le poché ne le dessine plus le temps du
 * geste), le bleu du mur choisi, le tireté d'une pièce neuve. Les autres murs
 * ne se rendent pas.
 */
const SuitLeMur = React.memo(function MurQuiSuitLeDoigt(props: React.ComponentProps<typeof WallBody>) {
  const { wall } = props;
  const vol = usePlanEnVol((st) => st.plan?.murs.get(wall.id) ?? null);
  const quad = usePlanEnVol((st) => st.plan?.quads.get(wall.id));
  if (!vol) return <WallBody {...props} />;
  return <WallBody {...props} wall={vol} quad={quad} enVol />;
});

/**
 * LA COTE D'UN MUR ENTIER, posée où l'arbitre l'a mise : un mur seul ne peut pas
 * savoir laquelle recouvre laquelle. Pendant un geste, elle reste à la même
 * place le long de lui, et sa longueur se lit en direct.
 */
const CoteDuMur = React.memo(function CoteDuMur({
  wall,
  mapping,
  place,
  longueur,
  longueurEnVol,
  fixe,
  selected,
  corps,
}: {
  wall: WallSeg;
  mapping: EffMapping;
  place: Place;
  /** Au nu pour un mur dessiné (voir `longueurCotee`). */
  longueur?: number;
  longueurEnVol: (id: string, plan: PlanEnVol, pose: { x: number; y: number } | undefined) => number | null;
  /** Un mur de plusieurs traits : aucun ne dit où il va ; sa cote garde sa place, son chiffre suit. */
  fixe?: boolean;
  selected: boolean;
  corps?: number;
}) {
  const c = useTheme();
  const vol = usePlanEnVol((st) => (fixe ? null : st.plan?.murs.get(wall.id) ?? null));
  // Un mur resté en place change de longueur quand son voisin bouge.
  const direct = usePlanEnVol((st) => (st.plan ? longueurEnVol(wall.id, st.plan, place) : null));
  const w = vol ?? wall;
  return (
    <CoteEcrite
      place={vol ? placeSurLeMur(place, wall, vol, mapping) : place}
      angle={lectureDuTrait(mapping.toPx(w.a), mapping.toPx(w.b), mapping.tour).angle}
      texte={`${(direct ?? longueur ?? segLength(w)).toFixed(2).replace('.', ',')} m`}
      corps={corps}
      gras="600"
      teinte={selected ? c.bleuTexte : c.inkSoft}
      trait={c.inkFaint}
      fond={c.surface}
      voile={0.92}
    />
  );
});

/** Les cotes d'une étape : leurs places sur la feuille des mots, et de quoi en ranger d'autres autour, sur la feuille `m` de l'étape. */
interface CotesRangees {
  m: EffMapping | null;
  poses: Map<string, Place>;
  ecarts: EtiquetteEcart[];
  tailles: Map<string, { w: number; h: number }>;
  /** Les noms des pièces. */
  prises: Boite[];
}
const SANS_PLACES = new Map<string, Place>();
const SANS_ECARTS: EtiquetteEcart[] = [];
/**
 * LE TRONÇON D'UN MUR A SA MARQUE À LUI. Un mur coupé à une jonction s'appelle
 * déjà « m0#1 » : le tronçon 1 du mur « m0 » portait le même nom. Que le mur
 * « m0#1 » sorte de l'écran, et la fenêtre de « m0 », en plein milieu, perdait
 * sa cote (31/12/2026).
 */
const TRONCON = '|';
/** Un mur à coter : `e`, d'un angle à l'autre s'il tient en plusieurs traits ; `cote`, le seul côté où sa cote est vraie. */
interface MurCote {
  cle: string;
  w: WallSeg;
  e: MurEntier | null;
  cote: -1 | 0 | 1;
}
const cleDuTroncon = (mur: string, rang: number) => `${mur}${TRONCON}${rang}`;
/** D'un rang de cotes au suivant, devant une façade : l'entière au-delà du détail. */
const RANG_DES_COTES = 14;
/** D'une étape à la suivante, un cinquième de place en plus. */
const PAS_DES_COTES = 1.2;
const autourDe = (p: { x: number; y: number }, t: { w: number; h: number }): Boite => ({ x: p.x - t.w / 2, y: p.y - t.h / 2, w: t.w, h: t.h });

/** La même place sur une autre feuille : son accroche est un point du plan, son écart est en points d'encre. */
function porterLaPlace(p: Place, de: EffMapping, vers: EffMapping): Place {
  const porter = (q: { x: number; y: number }) => vers.toPx(de.toMeters(q));
  const a = p.attache ?? p.pied;
  if (!a) return { ...p, ...porter(p) };
  const b = porter(a);
  return { ...p, x: b.x + p.x - a.x, y: b.y + p.y - a.y, ...(p.attache ? { attache: b } : {}), ...(p.pied ? { pied: p.pied === a ? b : porter(p.pied) } : {}) };
}

/** Le niveau de détail de l'appareillage à cette échelle (points par mètre), par quarts. */
const lodDesSymboles = (echelle: number) => Math.round(Math.min(1, Math.max(0, (echelle - 60) / 40)) * 4) / 4;

/** La pastille d'une mesure tracée à la règle. */
const largeurDeMesure = (texte: string) => texte.length * 6.8 + 12;

/** LES LIGNES D'UN NOM, comptées depuis son milieu : ce qu'on écrit et ce que le doigt vise sont la même chose. */
function lignesDuNom(car: Pick<NomPose, 'textes' | 'hpx' | 'echelle'>, echelleImage: number, nommee: boolean) {
  // Le corps du cartouche, resserré s'il a fallu pour tenir dans sa pièce.
  const k = echelleImage * car.echelle;
  const haut = 12.5 * k;
  const CORPS = { nom: 10.5, aire: nommee ? 9.5 : 10.5, hors: 8.5, invite: 10.5, ligne: 10 } as const;
  return {
    k,
    lignes: car.textes.map(({ t, role }, li) => {
      const corps = CORPS[role] * k;
      return { corps, haut, y: -car.hpx / 2 + 4 * k + (li + 0.5) * haut, large: largeurDuMot(t) * corps + 2 };
    }),
  };
}

/** Une cote garde sa place le long de son mur, et son côté, pendant qu'il bouge. */
function placeSurLeMur(p: Place, avant: WallSeg, apres: WallSeg, mapping: EffMapping): Place {
  const repere = (w: WallSeg) => {
    const a = mapping.toPx(w.a);
    const b = mapping.toPx(w.b);
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { a, l, u: { x: (b.x - a.x) / l, y: (b.y - a.y) / l } };
  };
  const v = repere(avant);
  const n = repere(apres);
  const porter = (q: { x: number; y: number }) => {
    const t = (((q.x - v.a.x) * v.u.x + (q.y - v.a.y) * v.u.y) / v.l) * n.l;
    const d = (q.y - v.a.y) * v.u.x - (q.x - v.a.x) * v.u.y;
    return { x: n.a.x + n.u.x * t - n.u.y * d, y: n.a.y + n.u.y * t + n.u.x * d };
  };
  return { ...porter(p), ...(p.attache ? { attache: porter(p.attache) } : {}), ...(p.pied ? { pied: porter(p.pied) } : {}) };
}

/**
 * CE QUI EST RESTÉ À L'ANCIENNE PLACE S'EFFACE LE TEMPS DU GESTE — le
 * symbole d'une menuiserie qui suit son mur, les cotes de détail d'un mur
 * tiré, le sol et le cartouche de la pièce qu'on glisse. Ils reviennent au
 * lâcher, recalculés à la nouvelle place. Une seule question au vol, par
 * élément : seuls ceux dont la réponse change se rendent.
 */
function CacheEnVol({
  mur,
  baie,
  piece,
  children,
}: {
  mur?: string;
  baie?: string;
  piece?: string;
  children: React.ReactNode;
}) {
  const cache = usePlanEnVol((st) => {
    const p = st.plan;
    if (!p) return false;
    return (
      (mur !== undefined && p.murs.has(mur)) ||
      (baie !== undefined && p.baies.has(baie)) ||
      (piece !== undefined && p.piece?.id === piece)
    );
  });
  return cache ? null : <>{children}</>;
}

/**
 * LE POCHÉ PENDANT UN GESTE — la maçonnerie d'un seul tenant (`pocheDesMurs`),
 * SANS les murs qui bougent.
 *
 * Le refaire à chaque image pour le faire suivre le doigt coûtait onze
 * millisecondes sur l'exemple (mesuré, voir `maj-plan2d`) : l'union de tous
 * les murs, pour en déplacer deux. Il se refait donc UNE fois, à la première
 * image du geste, sans les murs que le geste emporte — ils se peignent seuls,
 * pleins, à leur place en vol (`SuitLeMur`, `MursNesEnVol`) — et ne bouge
 * plus jusqu'au lâcher, où le plan entier se recalcule. Les murs emportés
 * changent rarement en cours de geste ; s'ils changent, il se refait.
 * La nature des murs (plaque, doublage, à démolir…) suit la même règle.
 */
const CoucheDuPoche = React.memo(function CoucheDuPoche({
  murs,
  baies,
  parts,
  roomById,
  poche,
  natures,
  mapping,
  onAppui,
  c,
}: {
  onAppui: () => void;
  /** Les murs posés (hors pièce neuve) : ceux que le poché dessine. */
  murs: WallSeg[];
  baies: WallSeg[];
  parts: RoomPart[];
  roomById: Map<string, RoomShape & { neuve?: boolean }>;
  poche: ReturnType<typeof pocheDesMurs>;
  natures: ReturnType<typeof dessinDesNatures>;
  mapping: EffMapping;
  c: Palette;
}) {
  // Ce que le geste emporte, en une clé : elle ne change pas d'une image à l'autre.
  const emportes = usePlanEnVol((st) => (st.plan ? JSON.stringify([...st.plan.murs.keys()].sort()) : null));
  // Une porte qu'on glisse laisse son mur plein : son vide ne reste pas à l'ancienne place.
  const glissees = usePlanEnVol((st) => (st.plan && st.plan.murs.size === 0 && st.plan.baies.size > 0 ? JSON.stringify([...st.plan.baies.keys()]) : null));
  const vol = useMemo(() => {
    if (emportes === null) return null;
    const ids = new Set(JSON.parse(emportes) as string[]);
    const enVol = new Set(JSON.parse(glissees ?? '[]') as string[]);
    const partis = murs.filter((w) => ids.has(w.id));
    const pres = (p: Pt) => partis.some((w) => [w.a, w.b].some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 0.3));
    return {
      contours: pocheDUnePartie(murs.filter((w) => !ids.has(w.id)), { tous: murs, quads: wallQuadsOf(murs), baies: baies.filter((o) => !enVol.has(o.id)), parts: partsDedans(murs, [...roomById.values()], parts) }),
      natures: natures && {
        ...natures,
        corps: natures.corps.filter((m) => !ids.has(m.id)),
        coeurs: natures.coeurs.filter((m) => !m.poly.some(pres)),
        maconnerie: natures.maconnerie.filter((m) => !m.some(pres)),
        gardeCorps: tracesDesGardeCorps(murs.filter((w) => !ids.has(w.id))),
      },
    };
  }, [emportes, glissees, murs, baies, parts, roomById, natures]);
  return (
    <>
      {vol ? <PocheEnVol roomById={roomById} mapping={mapping} c={c} /> : null}
      <DessinDuPoche contours={vol?.contours ?? poche.contours} natures={vol ? vol.natures : natures} mapping={mapping} c={c} id="poche" onAppui={onAppui} />
    </>
  );
});

/**
 * CE QUE LE DOIGT EMMÈNE, DESSINÉ COMME LE LÂCHER LE DESSINERA : les murs qui
 * bougent et ceux qu'ils touchent, façade épaisse, angles et baies compris. Une
 * poignée de murs à chaque image, jamais tout le plan.
 */
function PocheEnVol({ roomById, mapping, c }: { roomById: Map<string, RoomShape & { neuve?: boolean }>; mapping: EffMapping; c: Palette }) {
  const plan = usePlanEnVol((st) => st.plan);
  if (!plan) return null;
  const poses = plan.tous.filter((w) => !roomById.get(roomOf(w) ?? '')?.neuve);
  const bouge = (w: WallSeg) => plan.murs.has(w.id) || plan.nes.includes(w);
  const bouges = poses.filter(bouge);
  if (bouges.length === 0) return null;
  const touche = (w: WallSeg) =>
    bouges.some((m) => [m.a, m.b].some((p) => pointOnSeg(p, w.a, w.b).dist < 0.05) || [w.a, w.b].some((p) => pointOnSeg(p, m.a, m.b).dist < 0.05));
  const partie = poses.filter((w) => bouge(w) || touche(w));
  const natures = dessinDesNatures(partie, plan.onglets, jonctionsDetaillees(partie, undefined, plan.onglets));
  return (
    <DessinDuPoche
      contours={pocheDUnePartie(partie, { tous: plan.tous, quads: plan.onglets, baies: plan.toutesLesBaies, parts: partsDedans(plan.tous, [...roomById.values()], plan.parts) })}
      natures={natures && { ...natures, corps: natures.corps.filter((m) => plan.murs.has(m.id) || plan.nes.some((w) => w.id === m.id)) }}
      mapping={mapping}
      c={c}
      id="poche-en-vol"
    />
  );
}

/** Pendant un geste, la moitié de ces morceaux n'a pas bougé : les mêmes points, le même dessin. */
const PolygoneTenu = React.memo(Polygon);
const TraitTenu = React.memo(Polyline);
const TIRETS_A_DEMOLIR = [5, 3];

function DessinDuPoche({
  contours,
  natures: corpsDeNature,
  mapping,
  c,
  id,
  onAppui,
}: {
  onAppui?: () => void;
  contours: Pt[][];
  natures: ReturnType<typeof dessinDesNatures>;
  mapping: EffMapping;
  c: Palette;
  id: 'poche' | 'poche-en-vol';
}) {
  return (
    <>
      {/* Les garde-corps d'abord : le poché les arrête à la face du mur qu'ils touchent. */}
      {corpsDeNature?.gardeCorps.ids.length ? (
        <Path
          testID="garde-corps"
          d={cheminDuPoche(corpsDeNature.gardeCorps.contours, mapping.toPx)}
          fill={c.surface}
          fillRule="evenodd"
          stroke={c.ink}
          strokeWidth={Math.min(1.4, Math.max(0.8, mapping.scale * 0.012))}
          pointerEvents="none"
        />
      ) : null}
      <Path
        testID={id === 'poche' ? 'poche-des-murs' : 'poche-en-vol'}
        onPress={onAppui}
        d={cheminDuPoche(contours, mapping.toPx)}
        fill={c.ink}
        fillRule="evenodd"
      />
      {corpsDeNature ? (
        <G testID="nature-des-murs" pointerEvents="none">
          {/* Chaque tracé se tait lui-même : sur l’iPhone, le silence du groupe ne couvre pas ses enfants (voir `GROUPE_MUET`). */}
          <Defs>
            <ClipPath id={`clip-${id}-nature`}>
              <Path d={cheminDuPoche(contours, mapping.toPx)} clipRule="evenodd" />
            </ClipPath>
          </Defs>
          <G clipPath={`url(#clip-${id}-nature)`} pointerEvents="none">
            {/* Un liseré de sa couleur sous chaque morceau : bord à bord, deux
                gris laissaient passer le noir du poché, un triangle au T. */}
            {[...corpsDeNature.coeurs, ...corpsDeNature.corps.map((m) => ({ poly: m.contour, nature: m.nature }))].map((j, i) => {
              const { fond } = renduNature(j.nature, c.ink, c.surface);
              return (
                <PolygoneTenu
                  pointerEvents="none"
                  key={`dessous-${i}`}
                  testID="dessous-nature"
                  points={j.poly.map((q) => mapping.toPx(q)).map((q) => `${q.x},${q.y}`).join(' ')}
                  fill={fond}
                  stroke={fond}
                  strokeWidth={1}
                />
              );
            })}
            {corpsDeNature.corps.map((m) => {
              const r = renduNature(m.nature, c.ink, c.surface);
              // Le trait est coupé de moitié par le poché : on le
              // double pour garder le filet fin du plan d'architecte.
              const trait = Math.min(2.4, Math.max(1.2, mapping.scale * 0.02));
              return (
                <G key={`nature-${m.id}`} pointerEvents="none">
                  <PolygoneTenu
                    pointerEvents="none"
                    testID={`nature-${m.nature}`}
                    points={m.contour.map((q) => mapping.toPx(q)).map((q) => `${q.x},${q.y}`).join(' ')}
                    fill={r.fond}
                  />
                  {m.filets.map((f, k) => (
                    <TraitTenu
                      pointerEvents="none"
                      key={k}
                      points={f.map((q) => mapping.toPx(q)).map((q) => `${q.x},${q.y}`).join(' ')}
                      fill="none"
                      stroke={r.contour}
                      strokeWidth={trait}
                      strokeDasharray={r.tirets ? TIRETS_A_DEMOLIR : TRAIT_PLEIN}
                    />
                  ))}
                  {m.boucles ? (
                    <TraitTenu
                      pointerEvents="none"
                      points={m.boucles.map((q) => mapping.toPx(q)).map((q) => `${q.x},${q.y}`).join(' ')}
                      fill="none"
                      stroke={r.contour}
                      strokeWidth={Math.max(0.6, trait * 0.45)}
                    />
                  ) : null}
                </G>
              );
            })}
            {/* La maçonnerie reprend la main aux butées : voir `dessinDesNatures`. */}
            {corpsDeNature.maconnerie.map((poly, i) => (
              <PolygoneTenu
                pointerEvents="none"
                key={`macon-${i}`}
                points={poly.map((q) => mapping.toPx(q)).map((q) => `${q.x},${q.y}`).join(' ')}
                fill={c.ink}
              />
            ))}
          </G>
        </G>
      ) : null}
    </>
  );
}

/**
 * LES MURS QUI NAISSENT EN VOL — la copie d'une cloison mitoyenne qu'une
 * pièce emporte, le morceau d'un mur partagé qu'on coupe. Ils n'ont pas de
 * tracé au plan : ce calque les peint, pleins (en tirets pour une pièce
 * neuve), le temps du geste.
 */
function MursNesEnVol({
  mapping,
  roomById,
}: {
  mapping: EffMapping;
  roomById: Map<string, { neuve?: boolean }>;
}) {
  const nes = usePlanEnVol((st) => st.plan?.nes);
  const quads = usePlanEnVol((st) => st.plan?.quads);
  if (!nes?.length) return null;
  return (
    <G pointerEvents="none">
      {nes.map((w) => (
        <WallBody
          key={`ne-${w.id}`}
          wall={w}
          quad={quads?.get(w.id)}
          mapping={mapping}
          selected={false}
          neuve={!!roomById.get(roomOf(w) ?? '')?.neuve}
          enVol
        />
      ))}
    </G>
  );
}

/**
 * LES MENUISERIES EN VOL — elles suivent leur mur, au doigt. Une trouée
 * claire dans le corps du mur en vol, et le trait de la baie, en bleu : le
 * détail (battant, vitrage, dormant) revient au lâcher, avec le poché qui
 * les loge.
 */
function BaiesEnVol({ mapping }: { mapping: EffMapping }) {
  const c = useTheme();
  const baies = usePlanEnVol((st) => st.plan?.baies);
  if (!baies?.size) return null;
  const trouee = Math.max(3, WALL_T * mapping.scale + 1);
  return (
    <G pointerEvents="none" testID="baies-en-vol">
      {[...baies.values()].map((o) => {
        const a = mapping.toPx(o.a);
        const b = mapping.toPx(o.b);
        return (
          <G key={`vol-${o.id}`}>
            <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={c.surface} strokeWidth={trouee} />
            <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={c.blue} strokeWidth={1.6} />
          </G>
        );
      })}
    </G>
  );
}

/**
 * LE SOL DE LA PIÈCE QU'ON GLISSE — son contour, décalé de la course du
 * doigt, en bleu léger : on voit où elle va se poser. Elle se recale sur
 * ses voisines au lâcher (l'aimant), et son vrai sol revient avec le plan.
 */
function SolEnVol({ mapping, parts }: { mapping: EffMapping; parts: RoomPart[] }) {
  const c = useTheme();
  const piece = usePlanEnVol((st) => st.plan?.piece ?? null);
  if (!piece) return null;
  const pts = parts.find((p) => p.roomId === piece.id)?.surface?.pts;
  if (!pts || pts.length < 3) return null;
  const poly = pts
    .map((p) => mapping.toPx({ x: p.x + piece.dx, z: p.z + piece.dz }))
    .map((q) => `${q.x},${q.y}`)
    .join(' ');
  return (
    <Polygon
      testID="sol-en-vol"
      points={poly}
      fill={c.blue}
      fillOpacity={0.1}
      stroke={c.blue}
      strokeWidth={1.5}
      strokeDasharray="6 4"
      pointerEvents="none"
    />
  );
}

interface CoteDePiece {
  cote: 'largeur+' | 'largeur-' | 'profondeur+' | 'profondeur-';
  k: 'x' | 'z';
  bord: 1 | -1;
}
const COTES_DE_LA_PIECE: readonly CoteDePiece[] = [
  { cote: 'largeur+', k: 'x', bord: 1 },
  { cote: 'largeur-', k: 'x', bord: -1 },
  { cote: 'profondeur+', k: 'z', bord: 1 },
  { cote: 'profondeur-', k: 'z', bord: -1 },
];
const boiteDe = (pts: Pt[]) => {
  const xs = pts.map((q) => q.x);
  const zs = pts.map((q) => q.z);
  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
};

/** Où se pose la poignée de chaque côté, et son inclinaison à l'écran. */
function placesDesPoignees(
  { x0, x1, z0, z1 }: ReturnType<typeof boiteDe>,
  cotes: readonly CoteDePiece[],
  mapping: Pick<EffMapping, 'toPx'>,
) {
  const centre = mapping.toPx({ x: (x0 + x1) / 2, z: (z0 + z1) / 2 });
  return cotes.map(({ cote, k, bord }) => {
    const n = k === 'x' ? { x: bord, z: 0 } : { x: 0, z: bord };
    const mid = k === 'x' ? { x: bord > 0 ? x1 : x0, z: (z0 + z1) / 2 } : { x: (x0 + x1) / 2, z: bord > 0 ? z1 : z0 };
    // Le milieu du bord et un point voisin LE LONG du bord : deux projections
    // donnent son angle à l'écran, quelle que soit la rotation du plan.
    const m = mapping.toPx(mid);
    const long = mapping.toPx({ x: mid.x - n.z * 0.2, z: mid.z + n.x * 0.2 });
    const angle = (Math.atan2(long.y - m.y, long.x - m.x) * 180) / Math.PI;
    // Juste DEHORS, comme pour un meuble : posées sur le bord, les quatre zones
    // de quarante points se rejoignaient au milieu d'une petite pièce et
    // l'empêchaient de se pousser. Trente-deux points : à douze, la poignée
    // couvrait la cote du côté.
    const vers = Math.hypot(m.x - centre.x, m.y - centre.y) || 1;
    const at = { x: m.x + ((m.x - centre.x) / vers) * 32, y: m.y + ((m.y - centre.y) / vers) * 32 };
    return { cote, n, at, angle };
  });
}

/**
 * LES POIGNÉES DE LA PIÈCE CHOISIE — elles suivent leurs bords en vol.
 *
 * L'étirement se montre en vol (voir `SideHandle`) : le plan ne se rend
 * plus, et des poignées calculées par lui resteraient où le geste a
 * commencé pendant que le bord s'en va sous le doigt. Elles lisent donc le
 * vol : le contour de la pièce se décale de ce dont ses murs ont bougé, bord
 * par bord.
 */
function PoigneesDeLaPiece({
  roomId,
  cotes,
  contour,
  murs,
  mapping,
}: {
  roomId: string;
  cotes: readonly CoteDePiece[];
  contour: Pt[];
  murs: WallSeg[];
  mapping: EffMapping;
}) {
  const vol = usePlanEnVol((st) => st.plan?.murs ?? null);
  const ici = boiteDe(contour);
  let { x0, x1, z0, z1 } = ici;
  if (vol && murs.length > 0) {
    const coins = (ws: WallSeg[]) => ws.flatMap((w) => [w.a, w.b]);
    const avant = boiteDe(coins(murs));
    const apres = boiteDe(coins(murs.map((w) => vol.get(w.id) ?? w)));
    x0 += apres.x0 - avant.x0;
    x1 += apres.x1 - avant.x1;
    z0 += apres.z0 - avant.z0;
    z1 += apres.z1 - avant.z1;
  }
  return (
    <>
      {placesDesPoignees({ x0, x1, z0, z1 }, cotes, mapping).map((b) => (
        <SideHandle key={b.cote} roomId={roomId} cote={b.cote} at={b.at} angle={b.angle} normale={b.n} mapping={mapping} />
      ))}
    </>
  );
}

// Exportées pour les tests : c'est la STABILITÉ de leur responder qu'on
// vérifie, et elle ne se voit que de l'extérieur.
/**
 * La poignée d'un appareil de PLAFOND.
 *
 * Même principe que celle d'un meuble, et même piège évité : le geste vit
 * dans une référence, jamais dans les dépendances d'un `useMemo`, sinon le
 * `PanResponder` se refabrique à chaque image et perd le déplacement cumulé
 * depuis l'appui.
 *
 * Différence avec un meuble : un point lumineux n'a pas d'emprise au sol
 * qui buterait sur les murs. Il se pose où l'on veut dans la pièce, y
 * compris contre une cloison — une applique, justement, s'y colle.
 */
export function CeilingDragHandle({
  id,
  center,
  rayon,
  mapping,
  at,
  onTap,
  ligne,
}: {
  id: string;
  /** La ligne de spots choisie en entier : le glissé la déplace d'un bloc. */
  ligne?: string;
  center: { x: number; y: number };
  rayon: number;
  mapping: EffMapping;
  at: Pt;
  /**
   * Un APPUI, par opposition à un glissement.
   *
   * La poignée couvre l'appareil : une fois celui-ci choisi, plus aucun
   * appui ne redescendait jusqu'au dessin, et le menu — celui qui porte
   * « Relier à une commande » — devenait inatteignable. On distinguait un
   * geste de l'autre nulle part : tout était traité comme un déplacement,
   * même de zéro pixel.
   */
  onTap?: () => void;
}) {
  const styles = getStyles(useTheme());
  const startRef = useRef(at);
  const live = useRef({ mapping, at });
  live.current = { mapping, at };
  /** Ce que la ligne a déjà avancé depuis le début du geste. */
  const avance = useRef({ x: 0, z: 0 });
  const tapRef = useRef(onTap);
  tapRef.current = onTap;
  /* Le verrou du slop : un tap sur la poignée ne déplace plus rien. */
  const seuil = useRef(creerPrise()).current;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: () => {
          seuil.reprendre();
          startRef.current = live.current.at;
          avance.current = { x: 0, z: 0 };
          haptic('accroche');
        },
        onPanResponderMove: (_e, g) => {
          if (!seuil.franchi(g.dx, g.dy)) return;
          const d = live.current.mapping.deltaToMeters(g.dx, g.dy);
          if (ligne) {
            const st = useScanStore.getState();
            const avant = st.ceiling.find((c) => c.id === id)?.at;
            st.moveCeilingRow(ligne, d.x - avance.current.x, d.z - avance.current.z);
            const apres = useScanStore.getState().ceiling.find((c) => c.id === id)?.at;
            if (avant && apres) {
              avance.current = {
                x: avance.current.x + (apres.x - avant.x),
                z: avance.current.z + (apres.z - avant.z),
              };
            }
            return;
          }
          useScanStore.getState().moveCeiling(id, {
            x: startRef.current.x + d.x,
            z: startRef.current.z + d.z,
          });
        },
        onPanResponderRelease: (_e, g) => {
          releaseHaptic('accroche');
          // Le doigt n'a pas glissé : il a touché.
          if (!seuil.hesite(g.dx, g.dy)) tapRef.current?.();
        },
        onPanResponderTerminate: () => releaseHaptic('accroche'),
      }),
    [id, seuil, ligne],
  );
  return (
    <View
      style={{
        ...styles.dragZone,
        left: center.x - rayon - 10,
        top: center.y - rayon - 10,
        width: (rayon + 10) * 2,
        height: (rayon + 10) * 2,
      }}
      {...pan.panHandlers}
    />
  );
}

/** Un bout de la règle : un point bleu qu'on glisse, accroché par l'écran. */
function RegleHandle({
  center,
  at,
  mapping,
  onMove,
}: {
  center: { x: number; y: number };
  at: Pt;
  mapping: EffMapping;
  onMove: (p: Pt, tolerance: number) => void;
}) {
  const c = useTheme();
  const depart = useRef(at);
  const vif = useRef({ mapping, at, onMove });
  vif.current = { mapping, at, onMove };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: () => {
          depart.current = vif.current.at;
          haptic('accroche');
        },
        onPanResponderMove: (_e, g) => {
          const d = vif.current.mapping.deltaToMeters(g.dx, g.dy);
          vif.current.onMove(
            { x: depart.current.x + d.x, z: depart.current.z + d.z },
            18 / vif.current.mapping.scale,
          );
        },
        onPanResponderRelease: () => releaseHaptic('accroche'),
        onPanResponderTerminate: () => releaseHaptic('accroche'),
      }),
    [],
  );
  return (
    <View
      accessibilityLabel="Bout de la règle"
      style={{
        position: 'absolute',
        left: center.x - 22,
        top: center.y - 22,
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
      }}
      {...pan.panHandlers}>
      <View
        style={{
          width: 18,
          height: 18,
          borderRadius: 9,
          backgroundColor: c.blue,
          borderWidth: 3,
          borderColor: '#FFFFFF',
        }}
      />
    </View>
  );
}

export function ObjectDragHandle({
  objectId,
  center,
  half,
  mapping,
  raw,
  onRefus,
  onTap,
}: {
  /**
   * Un appui sans glisser. Il tombait dans le vide : la poignée prend le
   * doigt au poser, et rien sous elle ne le recevait — ni la prise posée
   * derrière le meuble, ni le meuble lui-même pour le relâcher. Le point
   * touché est rendu : la poignée déborde sur les voisins. `hesite` : le
   * doigt a bougé un peu, sans rien déplacer ; il ne relâche pas le meuble.
   */
  onTap?: (q?: { x: number; y: number }, hesite?: boolean) => void;
  objectId: string;
  center: { x: number; y: number };
  /** Demi-largeur et demi-hauteur de l'emprise à l'écran. */
  half: { x: number; y: number };
  mapping: EffMapping;
  raw: {
    transform: number[];
    width: number;
    depth?: number;
    baseWidth?: number;
    baseDepth?: number;
  };
  /** Le meuble ne peut pas se poser là : l'écran le montre en ROUGE. */
  onRefus?: (refuse: boolean) => void;
}) {
  const styles = getStyles(useTheme());
  const startRef = useRef({ x: raw.transform[12], z: raw.transform[14] });
  /**
   * LE DERNIER POINT VISÉ — celui qu'on range, pas celui qui tenait.
   *
   * Il a gardé « la dernière position qui tenait », et le lâcher dans un mur
   * y REVENAIT : on poussait une commode contre un mur, on dépassait de
   * trois centimètres, et le meuble sautait jusqu'au dernier point valable
   * du glissement — parfois quarante centimètres en arrière. Le refus était
   * juste, la sanction aveugle.
   *
   * Le magasin RANGE désormais le point visé (`rangerMeuble`) : le mur
   * arrête au lieu de renvoyer. On garde donc le point du DOIGT, y compris
   * quand il est dans la maçonnerie — c'est justement là que la collision
   * sert.
   */
  const dernierVise = useRef<{ x: number; z: number } | null>(null);
  /** Le meuble était-il refusé à l'image précédente ? (pour ne vibrer qu'une fois) */
  const refuseAvant = useRef(false);
  /**
   * Ce qui change à chaque frame passe par une RÉFÉRENCE, jamais par les
   * dépendances du geste.
   *
   * C'est la panne du glissement, et elle est vicieuse : `raw` est un objet
   * neuf à chaque déplacement (le store recrée le meuble), donc le `useMemo`
   * refabriquait un `PanResponder` À CHAQUE MOUVEMENT. Or l'état d'un
   * responder — le `dx` cumulé depuis l'appui — vit DANS l'instance : la
   * nouvelle n'a jamais reçu l'appui, son `dx` repart de zéro, et le meuble
   * retourne à sa position de départ. D'où « impossible de le bouger » et
   * « il revient tout seul ». Le responder est maintenant créé une fois pour
   * la vie de la poignée.
   */
  const live = useRef({ mapping, raw, onRefus, onTap, center, half });
  /*
    LE RAPPORT DE REFUS PASSE PAR LA RÉFÉRENCE, comme tout ce qui change à
    chaque image : mis dans les dépendances du geste, il refabriquerait le
    `PanResponder` à chaque rendu du parent — et le déplacement en cours
    perdrait son point de départ.
  */
  live.current = { mapping, raw, onRefus, onTap, center, half };
  const appui = useRef({ x: 0, y: 0 });
  /* Le verrou du slop : un tap sur la poignée ne déplace plus rien. */
  const seuil = useRef(creerPrise()).current;
  /** Les murs du geste et leurs faces, lus une fois à l'appui. */
  const prepare = useRef<{
    murs: WallSeg[];
    faces?: ReturnType<typeof facesDesMurs>;
    accrocher?: ReturnType<typeof mursDAccroche>;
    /** La table et ses chaises, où elles étaient à l'appui. */
    suite?: ReturnType<typeof tableeAuDoigt>;
    /** Un petit objet : le meuble qu'il survole (voir `posableAuDoigt`). */
    poser?: ReturnType<typeof posableAuDoigt>;
    sur?: string;
  }>({ murs: [] });
  /** Le mur qui a tourné le meuble pendant CE geste (voir `accrocherAuMur`). */
  const accroche = useRef<AccrocheAuMur | null>(null);
  const pan = useMemo(
    () => {
      /*
        LE MAGASIN APPREND LE GESTE AU LÂCHER — et l'apprend comme avant.

        Il recevait chaque image (`setObjectCenter` au doigt), puis le
        rangement. On rejoue la dernière image, PUIS le rangement : le
        rangement part ainsi du même « d'où il vient » qu'avant (voir
        `rangerMeuble`), sous la même clé d'historique — un seul point
        d'annulation pour tout le geste. Le meuble en vol ne s'éteint
        qu'après : il n'y a pas d'image où l'on reverrait l'ancienne place.
      */
      const poserAuLacher = (vise: { x: number; z: number }) => {
        const st = useScanStore.getState();
        const tablee = prepare.current.suite?.tablee ?? null;
        st.setObjectCenter(objectId, vise.x, vise.z, true, accroche.current?.yaw);
        st.rangerMeuble(objectId, vise.x, vise.z, undefined, false, tablee?.chaises.map((c) => c.id));
        // Depuis leurs places de l'appui : ce que le mur leur a pris en route leur est rendu.
        st.suivreLaTable(tablee, `moveObject:${objectId}`);
        dernierVise.current = null;
        mettreEnVol(null);
        /*
          ET LE GESTE EST FINI POUR DE BON. Les écritures du lâcher ouvrent
          un « geste en cours » (`pasDeGeste`) : l'écran figeait ses analyses
          et se rendait une SECONDE fois, plan compris, un cinquième de
          seconde plus tard. Il n'y a plus d'image à venir : un seul rendu,
          analyses à jour.
        */
        finirLeGeste();
      };
      return PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        // Le geste ne se rend PAS au plan : `PanResponder` accepte par
        // défaut de céder la main, et le plan la redemande à chaque
        // mouvement — les premiers pixels déplaçaient le meuble, puis le
        // plan reprenait tout.
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: (e) => {
          seuil.reprendre();
          const { center: c, half: h } = live.current;
          appui.current = { x: c.x - h.x + e.nativeEvent.locationX, y: c.y - h.y + e.nativeEvent.locationY };
          const t = live.current.raw.transform;
          startRef.current = { x: t[12], z: t[14] };
          /*
            LE POINT VISÉ NE SURVIT PAS AU GESTE QUI L'A PRODUIT.

            Il vivait dans une référence que rien ne remettait à zéro, et le
            geste suivant en héritait. Entre deux glissements cela ne se
            voyait pas — chaque mouvement le réécrit avant le lâcher. Mais
            un APPUI simple ne bouge pas : le seuil n'est pas franchi,
            aucun mouvement n'est enregistré, et le lâcher rangeait le point
            du glissement PRÉCÉDENT. Toucher un meuble pour le sélectionner
            le renvoyait donc où le doigt l'avait laissé la dernière fois —
            en effaçant au passage tout ce que les flèches avaient réglé
            entre-temps. Quatre-vingts centimètres, sur le banc qui l'a
            attrapé.
          */
          dernierVise.current = null;
          refuseAvant.current = false;
          /*
            LES MURS DU GESTE SE PRÉPARENT UNE FOIS. Ils ne bougent pas
            pendant qu'on glisse un meuble : leurs faces se calculaient
            pourtant deux fois par image — une pour le refus, une pour la
            pose.
          */
          const etat = useScanStore.getState();
          const murs = etat.walls;
          prepare.current = {
            murs,
            faces: facesDesMurs(murs),
            accrocher: mursDAccroche(etat, objectId),
            suite: tableeAuDoigt(etat, objectId),
            poser: posableAuDoigt(etat, objectId, DECROCHE),
          };
          accroche.current = null;
        },
        /*
          LE DOIGT COMMANDE — relevé du patron : « on doit pouvoir les placer
          n'importe où, même traverser les murs, mais impossible à placer SUR
          un mur (meuble rouge au placement si impossible) ».

          Le meuble suit donc exactement, murs compris. Ce qui est refusé,
          c'est de LÂCHER dans la maçonnerie : tant que le doigt y est, le
          meuble se signale en rouge ; au lâcher, il revient à la dernière
          position qui tenait.
        */
        onPanResponderMove: (_e, g) => {
          if (!seuil.franchi(g.dx, g.dy)) return;
          const d = live.current.mapping.deltaToMeters(g.dx, g.dy);
          const vise = {
            x: startRef.current.x + d.x,
            z: startRef.current.z + d.z,
          };
          const tenu = useScanStore.getState().objects.find((x) => x.id === objectId);
          // Le magasin garde le cap du départ du geste ; `raw`, lui, a déjà pu tourner.
          const m = tenu ?? live.current.raw;
          const depart = Math.atan2(m.transform[2], m.transform[0]);
          /*
            UN PETIT OBJET SE POSE SOUS LE DOIGT : au-dessus d'un meuble, il
            s'y montre à sa place ; le lâcher écrit la même. Rien à refuser.
          */
          const pret = prepare.current;
          const pose0 = tenu && pret.poser?.(vise.x, vise.z);
          if (pose0 && (pose0.sur || pose0.auMur)) {
            accroche.current = null;
            const chez = pose0.sur?.id ?? 'mur';
            if (pret.sur !== undefined && pret.sur !== chez) haptic('accroche');
            pret.sur = chez;
            mettreEnVol(pose0.objet);
            live.current.onRefus?.(false);
            releaseHaptic('butee');
            // Fixé au mur, il le longe : on range la place qu'on voyait, pas celle du doigt.
            dernierVise.current = pose0.auMur ? { x: pose0.objet.transform[12], z: pose0.objet.transform[14] } : vise;
            refuseAvant.current = false;
            return;
          }
          pret.sur = '';
          const avant = accroche.current;
          accroche.current = prepare.current.accrocher?.(vise.x, vise.z, avant) ?? null;
          const cap = accroche.current?.yaw ?? depart;
          if (cap !== depart && cap !== avant?.yaw) haptic('accroche');
          // Le rapport de refus se lit dans la référence : il ne peut pas
          // entrer dans les dépendances du geste sans le refabriquer à
          // chaque image, et un geste refabriqué perd son point de départ.
          const dire = live.current.onRefus;
          const essai = poserLibre(
            vise,
            {
              width: m.baseWidth ?? m.width,
              // La profondeur du catalogue, à défaut celle du meuble : une
              // emprise sans profondeur n'existe pas, et le carré du dessin
              // est la plus sûre des valeurs par défaut.
              depth: m.baseDepth ?? m.depth ?? m.width,
              yaw: cap,
            },
            prepare.current.murs,
            prepare.current.faces,
          );
          /*
            LE MEUBLE SUIT LE DOIGT SANS ÉCRIRE LE MAGASIN — voir `useEnVol`.
            C'est la même pose que l'action écrira au lâcher (`meubleAuDoigt`)
            ; seules les vues qui le dessinent se rendent.
          */
          const pose = tenu && meubleAuDoigt(pose0?.objet ?? tenu, vise.x, vise.z, prepare.current.murs, prepare.current.faces, accroche.current?.yaw);
          if (pose) mettreEnVol(pose, prepare.current.suite?.suivre(pose));
          dire?.(!essai.valide);
          // On range CE point-là au lâcher, valable ou non : c'est le mur qui
          // arrêtera, pas un retour en arrière.
          dernierVise.current = vise;
          if (essai.valide) {
            releaseHaptic('butee');
          } else {
            haptic('butee', true);
          }
          refuseAvant.current = !essai.valide;
        },
        /*
          AU LÂCHER, LE MEUBLE SE RANGE — il ne revient pas en arrière.

          Le mur l'arrête au contact, le contour de la pièce le recadre s'il
          en dépasse, les autres meubles ne se laissent pas traverser. Rien
          ne l'attire : lâché au large, il ne bouge pas d'un millimètre.
          Voir `rangerMeuble` dans le magasin.

          Si le doigt n'a jamais franchi le seuil de glissement, il n'y a pas
          de point visé — c'était un appui, pas un déplacement, et on ne
          range rien : un simple tap ne doit pas déplacer un meuble que le
          relevé a posé de travers exprès.
        */
        onPanResponderRelease: (_e, g) => {
          releaseHaptic('butee');
          live.current.onRefus?.(false);
          // Glissé d'un trait puis tenu : plus aucun mouvement n'est venu le dire.
          if (!dernierVise.current && seuil.franchi(g.dx, g.dy)) {
            const d = live.current.mapping.deltaToMeters(g.dx, g.dy);
            dernierVise.current = { x: startRef.current.x + d.x, z: startRef.current.z + d.z };
          }
          const vise = dernierVise.current;
          if (vise) {
            poserAuLacher(vise);
            if (refuseAvant.current) haptic('accroche');
          } else {
            // Rien de visé : c'était un appui. Il relâche le meuble, comme
            // un appui sur un meuble déjà choisi — et ce qu'il cachait
            // redevient touchable.
            live.current.onTap?.(appui.current, seuil.hesite(g.dx, g.dy));
          }
        },
        /*
          UN GESTE COUPÉ NE LAISSE PAS LE MEUBLE DANS UN MUR.

          Un appel entrant, une notification tirée du haut, et le système
          reprend le toucher au milieu du mouvement : `Terminate` remplace
          alors `Release`. Il éteignait bien le halo rouge — mais il laissait
          le meuble là où le doigt l'avait mené, c'est-à-dire, une fois sur
          deux, DANS la maçonnerie, à une place que l'app elle-même refuse au
          lâcher. On repose donc à la dernière position qui tenait, comme
          au lâcher : c'est le même geste, il finit simplement autrement.
          Depuis que le lâcher RANGE au lieu de revenir en arrière, celui-ci
          range aussi — un appel entrant ne doit pas laisser le meuble dans
          un mur, mais il ne doit pas non plus le renvoyer d'où il vient.
        */
        onPanResponderTerminate: () => {
          releaseHaptic('butee');
          live.current.onRefus?.(false);
          const vise = dernierVise.current;
          if (vise) poserAuLacher(vise);
          else mettreEnVol(null);
        },
      });
    },
    [objectId, seuil],
  );
  /*
    UNE POIGNÉE QUI S'EN VA EN PLEIN GESTE NE LAISSE PAS UN MEUBLE EN VOL.
    Le magasin garde alors la dernière image, comme quand il l'apprenait à
    chaque mouvement — et le meuble en vol s'éteint, sinon il resterait
    dessiné à cet endroit la prochaine fois qu'on le choisirait.
  */
  useEffect(
    () => () => {
      const vise = dernierVise.current;
      // Seulement si c'est ELLE qui tenait le meuble (et non sa voisine
      // qui le fait pivoter).
      if (!vise || useEnVol.getState().objet?.id !== objectId) return;
      useScanStore.getState().setObjectCenter(objectId, vise.x, vise.z, true, accroche.current?.yaw);
      mettreEnVol(null);
    },
    [objectId],
  );
  return (
    <View
      {...pan.panHandlers}
      style={[
        styles.objDrag,
        {
          left: center.x - half.x,
          top: center.y - half.y,
          width: half.x * 2,
          height: half.y * 2,
        },
      ]}
    />
  );
}

/**
 * GLISSER PLUSIEURS MEUBLES ENSEMBLE — manque proposé par l'agent testeur
 * MEUBLES. Une poignée sur la boîte de l'ensemble : le doigt donne un
 * déplacement depuis l'appui, chaque meuble part de SA position de départ,
 * et au lâcher chacun se range (hors des murs, hors des voisins). Tout le
 * geste est un seul « Annuler » (clé continue, voir `deplacerMeubles`). Un
 * appui sans glisser rend la main à l'écran (`onTap`) : il ajoute ou retire
 * le meuble touché.
 */
export function GroupeDragHandle({
  ids,
  box,
  mapping,
  onTap,
}: {
  ids: string[];
  box: { x: number; y: number; w: number; h: number };
  mapping: EffMapping;
  onTap?: (p: { x: number; y: number }) => void;
}) {
  const live = useRef({ ids, mapping, onTap, box });
  live.current = { ids, mapping, onTap, box };
  const seuil = useRef(creerPrise()).current;
  const depart = useRef<Record<string, { x: number; z: number }>>({});
  const dernier = useRef<{ dx: number; dz: number } | null>(null);
  const appui = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: (e) => {
          seuil.reprendre();
          dernier.current = null;
          const b = live.current.box;
          appui.current = { x: b.x + e.nativeEvent.locationX, y: b.y + e.nativeEvent.locationY };
          const objets = useScanStore.getState().objects;
          depart.current = Object.fromEntries(
            objets
              .filter((o) => live.current.ids.includes(o.id))
              .map((o) => [o.id, { x: o.transform[12], z: o.transform[14] }]),
          );
        },
        onPanResponderMove: (_e, g) => {
          if (!seuil.franchi(g.dx, g.dy)) return;
          const d = live.current.mapping.deltaToMeters(g.dx, g.dy);
          dernier.current = { dx: d.x, dz: d.z };
          useScanStore.getState().deplacerMeubles(live.current.ids, d.x, d.z, { depuis: depart.current });
        },
        onPanResponderRelease: (_e, g) => {
          const tenu = !dernier.current && seuil.franchi(g.dx, g.dy) ? live.current.mapping.deltaToMeters(g.dx, g.dy) : null;
          const d = dernier.current ?? (tenu && { dx: tenu.x, dz: tenu.z });
          if (d) {
            useScanStore.getState().deplacerMeubles(live.current.ids, d.dx, d.dz, { depuis: depart.current, ranger: true });
            finirLeGeste();
          } else if (!seuil.hesite(g.dx, g.dy)) {
            live.current.onTap?.(appui.current);
          }
          dernier.current = null;
        },
        onPanResponderTerminate: () => {
          const d = dernier.current;
          if (d) useScanStore.getState().deplacerMeubles(live.current.ids, d.dx, d.dz, { depuis: depart.current, ranger: true });
          dernier.current = null;
        },
      }),
    [seuil],
  );
  return (
    <View
      {...pan.panHandlers}
      testID="glisser-les-meubles"
      accessibilityLabel="Glisser les meubles choisis"
      style={{ position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h }}
    />
  );
}

/**
 * La poignée de rotation : un demi-cercle fléché posé à un coin du meuble.
 *
 * On la tire, le meuble suit l'angle du doigt autour de son centre, et la
 * valeur s'affiche le temps du geste — sans elle, on tourne à l'aveugle et
 * on ne retrouve jamais l'aplomb. Elle s'arrête d'elle-même tous les 15°,
 * à 4° près : c'est ce qui permet de revenir à l'équerre du premier coup.
 */
export function RotateHandle({
  objectId,
  center,
  at,
  raw,
  viewRot,
  frame,
}: {
  objectId: string;
  center: { x: number; y: number };
  at: { x: number; y: number };
  raw: { transform: number[] };
  viewRot: number;
  /** Trame du logement : l'aimant s'y réfère. */
  frame: number;
}) {
  const c = useTheme();
  const styles = getStyles(c);
  const [angle, setAngle] = useState<number | null>(null);
  const base = useRef({ yaw: 0, touche: 0 });
  /** Le cap montré en vol, que le magasin n'a pas encore reçu. */
  const dernierCap = useRef<number | null>(null);
  /** La table et ses chaises, lues une fois, à l'appui (voir `ObjectDragHandle`). */
  const suite = useRef<ReturnType<typeof tableeAuDoigt>>(null);
  const poserLeCap = useMemo(
    () => () => {
      const yaw = dernierCap.current;
      dernierCap.current = null;
      if (yaw !== null) useScanStore.getState().setObjectYaw(objectId, yaw);
    },
    [objectId],
  );
  // Même règle que pour le déplacement : la poignée suit le meuble, donc
  // `at`, `center` et `raw` changent à chaque frame. Les mettre dans les
  // dépendances recréait le responder en plein geste et la rotation
  // repartait de zéro.
  const live = useRef({ at, center, raw, viewRot, frame });
  live.current = { at, center, raw, viewRot, frame };
  /* Le verrou du slop : un tap sur la poignée ne déplace plus rien. */
  const seuil = useRef(creerPrise()).current;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        // Le geste ne se rend PAS au plan : `PanResponder` accepte par
        // défaut de céder la main, et le plan la redemande à chaque
        // mouvement — les premiers pixels déplaçaient le meuble, puis le
        // plan reprenait tout.
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: () => {
          seuil.reprendre();
          dernierCap.current = null;
          suite.current = tableeAuDoigt(useScanStore.getState(), objectId);
          const L = live.current;
          base.current = {
            yaw: Math.atan2(L.raw.transform[2], L.raw.transform[0]),
            // Angle écran du point de départ de la poignée, autour du centre.
            touche: Math.atan2(L.at.y - L.center.y, L.at.x - L.center.x),
          };
          setAngle(Math.round(((base.current.yaw * 180) / Math.PI) % 360));
        },
        onPanResponderMove: (_e, g) => {
          if (!seuil.franchi(g.dx, g.dy)) return;
          const L = live.current;
          const { at: at0, center: c0, viewRot: vr, frame: fr } = L;
          const a = Math.atan2(
            at0.y + g.dy - c0.y,
            at0.x + g.dx - c0.x,
          );
          let yaw = base.current.yaw + (a - base.current.touche);
          // Aimant à deux forces, référé à la TRAME du logement :
          // les quarts de tour tirent de loin (8°) parce que c'est là que
          // tombent 99 % des meubles ; les seizièmes, de tout près (3°),
          // pour un meuble volontairement de biais.
          const rel = yaw - fr;
          const quart = Math.round(rel / (Math.PI / 2)) * (Math.PI / 2);
          const seizieme = Math.round(rel / (Math.PI / 12)) * (Math.PI / 12);
          if (Math.abs(rel - quart) < (8 * Math.PI) / 180) {
            yaw = fr + quart;
            // Pile sur l'équerre : un petit cran sous le doigt le dit mieux
            // qu'un chiffre qu'on ne regarde pas.
            haptic('accroche', true);
          } else if (Math.abs(rel - seizieme) < (3 * Math.PI) / 180) {
            yaw = fr + seizieme;
            haptic('accroche', true);
          } else {
            releaseHaptic('accroche');
          }
          // Le meuble tourne en vol ; le magasin l'apprend au lâcher (voir
          // `useEnVol`), par la même formule (`meubleTourne`).
          const tenu = useScanStore.getState().objects.find((x) => x.id === objectId);
          const tourne = tenu && meubleTourne(tenu, yaw);
          if (tourne) {
            dernierCap.current = yaw;
            mettreEnVol(tourne, suite.current?.suivre(tourne));
          }
          const deg = Math.round(((yaw - vr) * 180) / Math.PI);
          setAngle(((deg % 360) + 360) % 360);
        },
        /*
          UN TOUCHER TOURNE D'UN QUART — revue « Chloé » : toucher la flèche
          ne faisait rien, il fallait la tirer, et l'on croyait la rotation
          en panne. Le glisser garde l'angle libre ; le toucher, lui, fait le
          geste qu'on attend d'une flèche qui tourne.
        */
        onPanResponderRelease: (_e, g) => {
          if (!seuil.franchi(g.dx, g.dy)) {
            useScanStore.getState().rotateObject(objectId, 1);
            haptic('accroche');
          } else {
            // Le dernier cap d'abord : c'est ce que le magasin recevait à
            // chaque image, et c'est de lui que part le rangement.
            poserLeCap();
            // Tourné au doigt, il se range lui aussi (voir `rotateObject`).
            const o = useScanStore.getState().objects.find((x) => x.id === objectId);
            const tablee = suite.current?.tablee ?? null;
            if (o) {
              const st = useScanStore.getState();
              st.rangerMeuble(objectId, o.transform[12], o.transform[14], `yaw:${objectId}`, false, tablee?.chaises.map((c) => c.id));
              st.suivreLaTable(tablee, `yaw:${objectId}`);
            }
          }
          mettreEnVol(null);
          // Un seul rendu au lâcher, analyses à jour (voir la poignée de
          // déplacement).
          finirLeGeste();
          setAngle(null);
        },
        onPanResponderTerminate: () => {
          // Coupé par le système : le meuble garde le cap atteint, comme
          // quand le magasin l'apprenait image par image.
          poserLeCap();
          mettreEnVol(null);
          setAngle(null);
        },
      }),
    [objectId, seuil, poserLeCap],
  );
  // Démontée en plein geste : le cap atteint est gardé, et le meuble en vol
  // s'éteint — mais seulement si c'est ELLE qui le tenait.
  useEffect(
    () => () => {
      if (dernierCap.current === null || useEnVol.getState().objet?.id !== objectId) return;
      poserLeCap();
      mettreEnVol(null);
    },
    [objectId, poserLeCap],
  );
  return (
    <>
      <View
        {...pan.panHandlers}
        // VoiceOver ne fait pas tourner la poignée : un double appui, un quart de tour.
        accessible
        accessibilityRole="button"
        accessibilityLabel="Pivoter le meuble"
        onAccessibilityTap={() => useScanStore.getState().rotateObject(objectId, 1)}
        // Trente-quatre dessinés, quarante-six sous le doigt : la règle de
        // l'app, que ses deux voisines appliquaient déjà.
        hitSlop={DEBORD_DOIGT}
        style={[styles.rotHandle, { left: at.x - 17, top: at.y - 17 }]}>
        <IconeFixe d={ICONE_TOURNER} taille={19} teinte={c.bleuTexte} />
      </View>
      {angle !== null && (
        <View style={[styles.rotBadge, { left: at.x - 24, top: at.y - 46 }]}>
          <Text style={styles.rotBadgeText}>{`${angle}°`}</Text>
        </View>
      )}
    </>
  );
}

/**
 * LA POIGNÉE D'UN CÔTÉ — on prend le bord et on tire.
 *
 * Régler un meuble à la cote, c'était taper une largeur : il fallait faire le
 * calcul dans sa tête pour qu'il aille JUSQU'AU MUR. Sur un chantier on ne
 * calcule pas, on tire le mètre jusqu'à la maçonnerie. Le bord opposé reste
 * en place — c'est ce qui distingue un étirement d'un déplacement.
 *
 * Le doigt travaille dans le repère de l'ÉCRAN, la cote dans celui du
 * logement : on projette donc son déplacement sur la normale du bord, en
 * mètres. Un geste de travers ne compte que pour sa part utile, et le meuble
 * ne part jamais en biais.
 *
 * L'aimant du store finit le geste (`snapSideToWalls`) ; la main le sent
 * (`haptic`), parce que l'œil, lui, est caché par le doigt.
 */
export function SideHandle({
  objectId,
  roomId,
  cote,
  at,
  /** Angle du bord à l'écran, en degrés : la barre s'y couche. */
  angle,
  /** Normale sortante du bord, dans le repère du logement. */
  normale,
  mapping,
}: {
  objectId?: string;
  /**
   * UNE PIÈCE PLUTÔT QU'UN MEUBLE — même barre, même geste.
   *
   * Relevé du patron : « une pièce basique modifiable comme un meuble sur
   * ses côtés ». Comme un meuble : donc la même poignée, pas une cousine
   * qui se prendrait autrement. Seule change la cible du geste.
   */
  roomId?: string;
  cote: 'largeur+' | 'largeur-' | 'profondeur+' | 'profondeur-';
  at: { x: number; y: number };
  angle: number;
  normale: { x: number; z: number };
  mapping: EffMapping;
}) {
  const c = useTheme();
  const styles = getStyles(c);
  // Même précaution que la poignée de déplacement : le responder est créé
  // UNE FOIS, et tout ce qui change en cours de geste passe par la référence.
  const live = useRef({ mapping, normale });
  live.current = { mapping, normale };
  /**
   * LE MEUBLE TEL QU'IL ÉTAIT À L'APPUI — le point fixe du geste.
   *
   * On envoyait des pas relatifs : « agrandis de trois millimètres de
   * plus ». Chaque image repartait donc d'une taille déjà corrigée par
   * l'aimant ou par la butée des murs, et la correction se rajoutait à la
   * suivante. Le chantier l'a filmé : un meuble contre un mur passait de
   * 0,44 m à 1,53 puis 1,93, en traversant la maçonnerie.
   *
   * On retient donc l'état de départ, et l'on envoie la distance TOTALE
   * parcourue depuis. Rien ne se cumule.
   */
  const depart = useRef<
    { width: number; depth: number; cx: number; cz: number } | null
  >(null);
  /** Jusqu'où ce côté de la pièce se tire, et ce qu'on lit quand il bute : « 3,20 m au plus ». */
  const bornes = useRef<ReturnType<ScanState['bornesDuCote']>>(null);
  const [limite, setLimite] = useState<string | null>(null);
  const direLaLimite = (total: number | null) => {
    const b = bornes.current;
    const m = (v: number) => `${v.toFixed(2).replace('.', ',')} m`;
    const mot = !b || total === null ? null : total > b.course + 0.005 ? `${m(b.max)} au plus` : total < -b.recul - 0.005 ? `${m(b.min)} au moins` : null;
    if (mot) haptic('butee', true);
    else releaseHaptic('butee');
    setLimite(mot);
  };
  const dire = useRef(direLaLimite);
  dire.current = direLaLimite;
  /** L'emprise de la pièce à l'appui — même rôle, autre géométrie. */
  const departPiece = useRef<{
    x0: number;
    z0: number;
    largeur: number;
    profondeur: number;
  } | null>(null);
  /* Le verrou du slop : un tap sur la poignée ne déplace plus rien. */
  const seuil = useRef(creerPrise()).current;
  /** Les chaises de la table qu'on étire, lues à l'appui : elles se replacent autour. */
  const suite = useRef<ReturnType<typeof tableeAuDoigt>>(null);
  /** La course montrée en vol, que le magasin n'a pas encore reçue. */
  const dernierEtirement = useRef<number | null>(null);
  /*
    LE MAGASIN APPREND L'ÉTIREMENT AU LÂCHER : la dernière course, depuis
    le même état de départ — exactement ce qu'il recevait à la dernière
    image, sous la même clé d'historique.

    LA PIÈCE AUSSI, désormais — relevé des testeurs : « chaque image d'un
    côté tiré redessine deux fois tout l'écran et tout l'éditeur ». Son
    étirement est montré en vol (`volerLAction`, voir `store/planEnVol`) et
    `resizeRoomSide` n'est écrit qu'au lâcher, depuis la même emprise de
    départ.
  */
  const poserLEtirement = useMemo(
    () => () => {
      const total = dernierEtirement.current;
      dernierEtirement.current = null;
      if (roomId) {
        const dep = departPiece.current;
        // Rien de montré en vol : ce n'est pas elle qui tient la pièce.
        if (total === null) return;
        atterrir(dep ? (st) => st.resizeRoomSide(roomId, cote, total, dep) : undefined);
        return;
      }
      const base = depart.current;
      // Rien de montré en vol : ce n'est pas elle qui tient le meuble.
      if (!objectId || total === null) return;
      if (base) {
        useScanStore.getState().resizeObjectSide(objectId, cote, total, base);
        useScanStore.getState().suivreLaTable(suite.current?.tablee ?? null, `resizeSide:${objectId}`);
      }
      if (useEnVol.getState().objet?.id === objectId) mettreEnVol(null);
    },
    [objectId, roomId, cote],
  );
  /** L'état de départ du geste, au doigt comme à VoiceOver. */
  const prendreLEtat = useMemo(
    () => () => {
      if (roomId) {
        // Par son contour, comme `resizeRoomSide` : accrochée, elle partage un mur qui n'est pas à elle.
        const { walls, rooms } = useScanStore.getState();
        const ids = new Set(rooms.find((q) => q.id === roomId)?.wallIds ?? []);
        const r = rectangleDe(walls.filter((w) => (ids.size > 0 ? ids.has(w.id) : roomOf(w) === roomId)));
        departPiece.current = r ? { x0: r.x0, z0: r.z0, largeur: r.x1 - r.x0, profondeur: r.z1 - r.z0 } : null;
        bornes.current = useScanStore.getState().bornesDuCote(roomId, cote);
        return;
      }
      const o = useScanStore
        .getState()
        .objects.find((x) => x.id === objectId);
      suite.current = o ? tableeAuDoigt(useScanStore.getState(), o.id) : null;
      depart.current = o
        ? {
            width: o.width,
            depth: o.depth,
            cx: o.transform[12],
            cz: o.transform[14],
          }
        : null;
    },
    [objectId, roomId, cote],
  );
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: () => {
          seuil.reprendre();
          dernierEtirement.current = null;
          prendreLEtat();
        },
        onPanResponderMove: (_e, g) => {
          if (!seuil.franchi(g.dx, g.dy)) return;
          const d = live.current.mapping.deltaToMeters(g.dx, g.dy);
          const n = live.current.normale;
          const total = d.x * n.x + d.z * n.z;
          if (roomId) {
            const dep = departPiece.current;
            if (!dep) return;
            // Montrée en vol, écrite au lâcher. Elle bute : le doigt le sent, et la limite s'écrit.
            dire.current(total);
            if (volerLAction((st) => st.resizeRoomSide(roomId, cote, total, dep))) {
              dernierEtirement.current = total;
            }
            return;
          }
          const base = depart.current;
          if (!base || !objectId) return;
          // Le meuble s'étire en vol ; le magasin l'apprend au lâcher (voir
          // `useEnVol`), par la même formule (`meubleEtire`).
          const st = useScanStore.getState();
          const tenu = st.objects.find((x) => x.id === objectId);
          if (!tenu) return;
          const r = meubleEtire(st, tenu, cote, total, base);
          dernierEtirement.current = total;
          mettreEnVol(r.objet, suite.current?.suivre(r.objet));
          if (r.accroche) haptic('accroche', true);
          else releaseHaptic('accroche');
        },
        onPanResponderRelease: () => {
          // La pièce est posée ET son geste fermé par `atterrir`.
          poserLEtirement();
          // Un seul rendu au lâcher, analyses à jour (voir la poignée de
          // déplacement).
          if (objectId) finirLeGeste();
          depart.current = null;
          departPiece.current = null;
          releaseHaptic('accroche');
          dire.current(null);
        },
        onPanResponderTerminate: () => {
          poserLEtirement();
          dire.current(null);
          depart.current = null;
          departPiece.current = null;
          releaseHaptic('accroche');
        },
      }),
    [objectId, roomId, cote, seuil, poserLEtirement, prendreLEtat],
  );
  useEffect(() => () => poserLEtirement(), [poserLEtirement]);
  // « largeur- » est le mot du magasin. On dit le côté qu'on voit, plan tourné compris ;
  // et pile en biais, le même arrondi pour les quatre : deux « droit », et l'on ne sait plus.
  const [o, v] = [mapping.toPx({ x: 0, z: 0 }), mapping.toPx(normale)];
  const l = Math.hypot(v.x - o.x, v.y - o.y) || 1;
  const dehors = { x: (v.x - o.x) / l, y: (v.y - o.y) / l };
  const sens = ['droit', 'bas', 'gauche', 'haut'][((Math.round((Math.atan2(v.y - o.y, v.x - o.x) * 2) / Math.PI + 1e-6) % 4) + 4) % 4];
  return (
    <View
      {...pan.panHandlers}
      accessible
      accessibilityLabel={`Étirer le côté ${sens}${roomId ? ' de la pièce' : ''}`}
      // Sans doigt à glisser, VoiceOver règle par dix centimètres : en deçà, l'aimant ramènerait le bord au mur.
      accessibilityRole="adjustable"
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        prendreLEtat();
        dernierEtirement.current = e.nativeEvent.actionName === 'increment' ? 0.1 : -0.1;
        poserLEtirement();
        if (objectId) finirLeGeste();
      }}
      // La zone touchable déborde largement la barre : un doigt couvre
      // quinze points, la barre en fait huit.
      style={[styles.sideTouch, { left: at.x - 20, top: at.y - 20 }]}>
      <View
        style={[
          styles.sideBar,
          { transform: [{ rotate: `${angle}deg` }] },
        ]}
      />
      {limite ? (
        // Dans la pièce, sous le bord qui bute : dehors, le doigt et le bord de l'écran la cachaient.
        <View
          pointerEvents="none"
          style={[styles.limite, { left: 20 - 66 - dehors.x * (Math.abs(dehors.x) > Math.abs(dehors.y) ? 116 : 0), top: 20 - 14 - (Math.abs(dehors.x) > Math.abs(dehors.y) ? 0 : dehors.y * 66) }]}>
          <Text style={styles.limiteMot} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE}>
            {limite}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** Soudé à un coin, ou l'un butant sur l'autre (à la portée de l'aimant des murs) : le tourner d'un quart défait la pièce. */
function toucheUnAutreMur(w: WallSeg, murs: readonly WallSeg[]): boolean {
  const bute = (x: WallSeg, sur: WallSeg) => [x.a, x.b].some((p) => pointOnSeg(p, sur.a, sur.b).dist < 0.25);
  return murs.some((m) => m.id !== w.id && niveauDe(m) === niveauDe(w) && (bute(w, m) || bute(m, w)));
}

/**
 * LA POIGNÉE DE ROTATION D'UN MUR.
 *
 * PREMIÈRE VERSION, ET SON DÉFAUT — relevé sur vidéo : « ça part dans tous
 * les sens ». Elle lisait `locationX`/`locationY` de l'événement pour situer
 * le doigt. Or ces coordonnées sont relatives À LA VUE TOUCHÉE — la poignée
 * elle-même, trente-quatre points de côté — et non au plan : l'angle calculé
 * autour du milieu du mur n'avait donc aucun sens, et sautait à chaque image.
 * Le mur balayait le plan, la pièce passait de 0,8 à 6,7 m² en trois
 * dixièmes de seconde.
 *
 * CE QUI EST FIABLE, C'EST LE DÉPLACEMENT. `PanResponder` fournit `dx`/`dy`,
 * la course du doigt depuis l'appui, dans les mêmes unités que le plan. On
 * connaît la position de départ de la poignée : le doigt est donc à
 * « départ + course », et l'angle se calcule proprement autour du milieu.
 *
 * SECONDE VERSION, ET SON DÉFAUT — relevé du chantier : « la rotation ne
 * suit pas bien le mouvement ». Elle envoyait au plan des PAS : un demi-degré,
 * parfois moins, à chaque image. Or le magasin recollait chacun de ces pas
 * aux crans de quinze degrés, et le pas suivant repartait du cran atteint.
 * Le mur restait donc scotché à l'équerre pendant que le doigt s'en
 * éloignait, puis rattrapait d'un coup — et cent arrondis le faisaient
 * dériver au passage.
 *
 * ON NE COMPTE PLUS LE CHEMIN, ON LIT L'ARRIVÉE. À la prise, on retient
 * l'angle du mur et celui du doigt. Ensuite, à chaque image : le mur vaut
 * son angle de départ plus ce que le doigt a parcouru — un ANGLE ABSOLU,
 * posé tel quel. Rien ne s'accumule, donc rien ne dérive, et une image
 * perdue ne laisse aucune trace.
 *
 * L'accroche se décide ICI, une seule fois, sur cet angle voulu : à trois
 * degrés d'un cran on colle (avec le petit choc au doigt qui le dit), à
 * quatre on est libre. On s'en décolle aussi facilement qu'on s'y colle.
 *
 * DEUX GARDE-FOUS, parce qu'un pouce sur un écran de six pouces n'est pas
 * une souris :
 *
 *  - la poignée se pose PERPENDICULAIREMENT au milieu du mur, à quarante
 *    points : dans le prolongement du bout, sur un mur qui traverse l'écran,
 *    elle finissait dans un coin, parfois hors du cadre ;
 *  - l'angle du doigt est DÉPLIÉ (`deplier`) : franchir le demi-tour ne fait
 *    plus repartir le mur d'un tour complet en sens inverse.
 *
 * Le plafond de quatre-vingt-dix degrés par geste est tombé avec les pas :
 * il servait à borner une dérive qui n'existe plus, et il arrêtait net un
 * mur que le doigt continuait de tourner.
 */
function WallRotateHandle({
  wall,
  mapping,
  /** Le côté du mur où se poser : toujours l'OPPOSÉ du menu. */
  sens = 1,
  /** Le cadre du plan : une poignée hors écran est un geste introuvable. */
  borne,
}: {
  wall: WallSeg;
  mapping: EffMapping;
  sens?: 1 | -1;
  borne?: { w: number; h: number };
}) {
  const c = useTheme();
  const styles = getStyles(c);
  const [angle, setAngle] = useState<number | null>(null);
  const vif = useRef({ wall, mapping, sens, borne });
  vif.current = { wall, mapping, sens, borne };
  /*
    LE MUR TOURNE EN VOL — comme le coin tiré : `setWallAngle` est montré à
    chaque image (`volerLAction`) et n'est écrit qu'au lâcher, avec le
    dernier angle montré. La poignée suit son mur en vol ; le plan, lui, ne
    se rend plus.
  */
  const enVol = usePlanEnVol((st) => st.plan?.murs.get(wall.id) ?? null);
  const dernierAngle = useRef<{ id: string; deg: number } | null>(null);
  const poserLAngle = useMemo(
    () => () => {
      const d = dernierAngle.current;
      if (!d) return;
      dernierAngle.current = null;
      atterrir((st) => st.setWallAngle(d.id, d.deg));
    },
    [],
  );
  useEffect(() => () => poserLAngle(), [poserLAngle]);
  /**
   * L'état du geste : d'où part le doigt, l'angle qu'il faisait alors, celui
   * du mur au même instant, et les crans sur lesquels s'arrêter.
   */
  const geste = useRef({
    x: 0,
    y: 0,
    mx: 0,
    my: 0,
    doigt0: 0,
    doigt: 0,
    mur0: 0,
    crans: [] as number[],
    collait: false,
  });
  /* Le verrou du slop : un tap sur la poignée ne déplace plus rien. */
  const seuil = useRef(creerPrise()).current;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: () => {
          seuil.reprendre();
          dernierAngle.current = null;
          const { wall: w, mapping: m } = vif.current;
          const mid = m.toPx({
            x: (w.a.x + w.b.x) / 2,
            z: (w.a.z + w.b.z) / 2,
          });
          const p = poigneeAt(w, m, vif.current.sens, vif.current.borne);
          const d0 = (Math.atan2(p.y - mid.y, p.x - mid.x) * 180) / Math.PI;
          geste.current = {
            x: p.x,
            y: p.y,
            mx: mid.x,
            my: mid.y,
            doigt0: d0,
            doigt: d0,
            // L'angle vrai du mur, pas l'entier affiché : partir de l'arrondi
            // ferait sauter le mur d'un demi-degré à la prise.
            mur0: (Math.atan2(w.b.z - w.a.z, w.b.x - w.a.x) * 180) / Math.PI,
            // Les crans se figent à la prise : recalculés à chaque image, le
            // mur qu'on tourne s'offrirait ses propres angles successifs.
            crans: anglesRemarquables(useScanStore.getState().walls, w.id),
            collait: false,
          };
          setAngle(angleDe(w));
        },
        onPanResponderMove: (_e, g) => {
          if (!seuil.franchi(g.dx, g.dy)) return;
          const { wall: w } = vif.current;
          const b = geste.current;
          // Le doigt est à « départ + course » : c'est la seule position
          // fiable, et elle est dans les unités de l'écran.
          const brut =
            (Math.atan2(b.y + g.dy - b.my, b.x + g.dx - b.mx) * 180) /
            Math.PI;
          // Déplié depuis l'image précédente : le demi-tour ne casse rien.
          const doigt = deplier(b.doigt, brut);
          b.doigt = doigt;
          const vise = b.mur0 + (doigt - b.doigt0);
          const final = angleAimante(vise, b.crans, 3);
          // Le petit choc au doigt À L'INSTANT où l'on prend le cran : sans
          // lui, l'accroche ne se voit qu'en relisant le nombre.
          const colle = final !== vise;
          if (colle && !b.collait) haptic('accroche');
          b.collait = colle;
          if (volerLAction((st) => st.setWallAngle(w.id, final))) {
            dernierAngle.current = { id: w.id, deg: final };
            const apres = usePlanEnVol.getState().plan?.murs.get(w.id);
            if (apres) setAngle(angleDe(apres));
          } else {
            // Revenu à son angle de départ : rien à poser, rien en vol.
            if (dernierAngle.current) atterrir();
            dernierAngle.current = null;
            setAngle(angleDe(w));
          }
        },
        /*
          UN APPUI SANS GLISSER NE RESTE PAS SANS RÉPONSE — trois lecteurs
          neufs : celle du meuble tourne d'un quart, celle-ci ne faisait rien.
          Un mur qui ne tient à rien tourne pareil ; un mur de la pièce
          emmènerait ses voisins et la mettrait de travers : l'appui dit le
          geste.
        */
        onPanResponderRelease: (_e, g) => {
          const { wall: w } = vif.current;
          if (!seuil.franchi(g.dx, g.dy)) {
            const st = useScanStore.getState();
            if (toucheUnAutreMur(w, st.walls)) astuce('Faites glisser la flèche pour tourner ce mur.');
            else st.setWallAngle(w.id, geste.current.mur0 + 90);
            haptic('accroche');
          }
          poserLAngle();
          setAngle(null);
        },
        onPanResponderTerminate: () => {
          poserLAngle();
          setAngle(null);
        },
      }),
    [seuil, poserLAngle],
  );
  const at = poigneeAt(enVol ?? wall, mapping, sens, borne);
  return (
    <>
      <View
        {...pan.panHandlers}
        accessible
        accessibilityRole="button"
        accessibilityLabel="Tourner le mur"
        hitSlop={{ top: 7, bottom: 7, left: 7, right: 7 }}
        style={[styles.wallRotate, { left: at.x - 15, top: at.y - 15 }]}>
        <IconeFixe d={ICONE_TOURNER} taille={19} teinte={c.bleuTexte} />
      </View>
      {angle !== null && (
        <View style={[styles.wallAngle, { left: at.x - 26, top: at.y - 46 }]}>
          <Text style={styles.wallAngleText}>{`${angle}°`}</Text>
        </View>
      )}
    </>
  );
}

/** L'angle d'un mur, en degrés entiers — ce qu'on lit sur le plan. */
/** La distance d'un coin du corps de mur à son trait : où est sa face. */
function distanceAuTrait(w: WallSeg, p: Pt): number {
  const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) || 1;
  return Math.abs(((p.x - w.a.x) * -(w.b.z - w.a.z) + (p.z - w.a.z) * (w.b.x - w.a.x)) / L);
}

function angleDe(w: WallSeg): number {
  return Math.round((Math.atan2(w.b.z - w.a.z, w.b.x - w.a.x) * 180) / Math.PI);
}

/**
 * Où se pose la poignée : à quarante points du milieu, PERPENDICULAIREMENT,
 * du côté que `sens` désigne — l'appelant lui donne l'OPPOSÉ du menu.
 *
 * Dans le prolongement du bout, sur un mur qui traverse l'écran, elle
 * finissait dans un coin — parfois hors du cadre, et le geste devenait
 * introuvable. Au milieu, elle est toujours à côté de ce qu'elle fait
 * tourner. Et `borne` la retient au cadre : côté extérieur d'un mur de
 * façade, elle pourrait sinon sortir de l'écran.
 */
function poigneeAt(
  w: WallSeg,
  m: EffMapping,
  sens: 1 | -1 = 1,
  borne?: { w: number; h: number },
): { x: number; y: number } {
  const a = m.toPx(w.a);
  const b = m.toPx(w.b);
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const p = {
    x: mid.x + (-(b.y - a.y) / l) * 40 * sens,
    y: mid.y + ((b.x - a.x) / l) * 40 * sens,
  };
  if (borne) {
    p.x = Math.min(borne.w - 21, Math.max(21, p.x));
    p.y = Math.min(borne.h - 21, Math.max(21, p.y));
  }
  return p;
}

/**
 * Où se pose la croix du mur choisi : à côté de sa poignée de rotation, à
 * quarante points le long du mur, vers son bout le plus éloigné du bord
 * de l'écran.
 */
export function croixDuMurAt(
  w: WallSeg,
  m: EffMapping,
  sens: 1 | -1 = 1,
  borne?: { w: number; h: number },
): { x: number; y: number } {
  const p = poigneeAt(w, m, sens, borne);
  const a = m.toPx(w.a);
  const b = m.toPx(w.b);
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  const pose = (s: number) => ({ x: p.x + u.x * 40 * s, y: p.y + u.y * 40 * s });
  const dedans = (q: { x: number; y: number }) =>
    !borne || (q.x >= 21 && q.x <= borne.w - 21 && q.y >= 21 && q.y <= borne.h - 21);
  const q = pose(1);
  return dedans(q) ? q : pose(-1);
}

/** L'icône d'une poignée qui suit le doigt : la poignée bouge à chaque image, son dessin jamais. */
// eslint-disable-next-line @typescript-eslint/no-shadow
const IconeFixe = React.memo(function IconeFixe({ d, taille, teinte }: { d: string; taille: number; teinte: string }) {
  return (
    <Svg width={taille} height={taille} viewBox="0 0 24 24">
      <Path d={d} fill={teinte} fillRule="evenodd" />
    </Svg>
  );
});

/** La corbeille du mur choisi : elle suit le mur qu'on tire, comme sa poignée. */
function CorbeilleDuMur({
  wall,
  mapping,
  sens,
  borne,
  onPress,
}: {
  wall: WallSeg;
  mapping: EffMapping;
  sens: 1 | -1;
  borne: { w: number; h: number };
  onPress: () => void;
}) {
  const styles = getStyles(useTheme());
  const enVol = usePlanEnVol((st) => st.plan?.murs.get(wall.id) ?? null);
  const at = croixDuMurAt(enVol ?? wall, mapping, sens, borne);
  return (
    <Presse
      style={[styles.objDelete, { left: at.x - 17, top: at.y - 17 }]}
      accessibilityLabel="Retirer le mur"
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      onPress={onPress}>
      {/* La corbeille du meuble, telle quelle : la croix rouge se lisait « fermer » (patron, 31/12). */}
      <IconeFixe d={SOLAIRES.supprimer} taille={17} teinte="#FFFFFF" />
    </Presse>
  );
}

function CornerHandle({
  corner,
  mapping,
  onTap,
}: {
  /** `axe` : il ne va que le long de ce mur. */
  corner: { x: number; z: number; wallId: string; end: 'a' | 'b'; axe?: { a: Pt; b: Pt } };
  mapping: EffMapping;
  /** Un appui sans glisser : le mur se relâche. */
  onTap?: () => void;
}) {
  const styles = getStyles(useTheme());
  const startRef = useRef({ x: corner.x, z: corner.z });
  /* Le verrou du slop : un tap sur la poignée ne déplace plus rien. */
  const seuil = useRef(creerPrise()).current;
  /*
    LE GESTE EST CRÉÉ UNE FOIS. Il lit le coin et la projection courants par
    une référence : recréé à chaque image (le coin bouge sous le doigt), il
    coûtait un `PanResponder` neuf par image pendant tout le glisser.
  */
  const live = useRef({ corner, mapping, onTap });
  live.current = { corner, mapping, onTap };
  const cible = useRef({ wallId: corner.wallId, end: corner.end });
  const tire = useRef(false);
  /*
    LE COIN SE TIRE EN VOL — relevé des testeurs : « chaque image d'un coin
    tiré redessine deux fois tout l'écran et tout l'éditeur ». Il écrivait
    le magasin à chaque image ; il montre maintenant ce qu'écrirait
    `moveWallPoint` (`volerLAction`), et ne l'écrit qu'au lâcher — depuis le
    même coin de départ, donc exactement ce que montrait la dernière image.
    Le coin visé n'est plus repris d'une image sur l'autre : une soudure
    frôlée en chemin ne colle plus le coin au mur d'à côté.
  */
  const vise = useRef<Pt | null>(null);
  const poser = useMemo(
    () => () => {
      const p = vise.current;
      // Rien de montré : ce n'est pas elle qui tient le plan en vol.
      if (!p) return;
      vise.current = null;
      const { wallId, end } = cible.current;
      atterrir((st) => st.poserLeCoin(wallId, end, p));
    },
    [],
  );
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        // Le geste ne se rend PAS au plan : `PanResponder` accepte par
        // défaut de céder la main, et le plan la redemande à chaque
        // mouvement — les premiers pixels déplaçaient le meuble, puis le
        // plan reprenait tout.
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: () => {
          seuil.reprendre();
          tire.current = false;
          vise.current = null;
          const c = live.current.corner;
          startRef.current = { x: c.x, z: c.z };
          cible.current = { wallId: c.wallId, end: c.end };
        },
        // Un appui n'a rien tiré : c'est un appui sur le mur, il le relâche.
        onPanResponderRelease: () => {
          poser();
          if (!tire.current) live.current.onTap?.();
        },
        onPanResponderTerminate: () => poser(),
        onPanResponderMove: (_e, g) => {
          if (!seuil.franchi(g.dx, g.dy)) return;
          tire.current = true;
          const d = live.current.mapping.deltaToMeters(g.dx, g.dy);
          const axe = live.current.corner.axe;
          if (axe) {
            const L = Math.hypot(axe.b.x - axe.a.x, axe.b.z - axe.a.z) || 1;
            const u = { x: (axe.b.x - axe.a.x) / L, z: (axe.b.z - axe.a.z) / L };
            const le = d.x * u.x + d.z * u.z;
            d.x = u.x * le;
            d.z = u.z * le;
          }
          const p = { x: startRef.current.x + d.x, z: startRef.current.z + d.z };
          const { wallId, end } = cible.current;
          if (volerLAction((st) => st.moveWallPoint(wallId, end, p))) vise.current = p;
        },
      }),
    [seuil, poser],
  );
  // Une poignée qui s'en va en plein geste pose ce qu'elle montrait.
  useEffect(() => () => poser(), [poser]);
  // Le coin suit le doigt sans que le plan se rende : il lit son mur en vol.
  const enVol = usePlanEnVol((st) => st.plan?.murs.get(corner.wallId)?.[corner.end] ?? null);

  const px = mapping.toPx(enVol ?? corner);
  /*
    UN POINT QU'ON VOIT : ce qu'on peut tirer se montre. Invisible, la
    poignée prenait le doigt sans prévenir.

    TRENTE-DEUX POINTS DESSINÉS, QUARANTE-QUATRE SOUS LE DOIGT. La règle est
    celle de toute l'app, et cette poignée-ci l'avait ratée : elle offrait
    trente-deux points nus, à viser sur un chantier, avec des gants. Le
    débord ne coûte rien au dessin — elle est invisible.
  */
  return (
    <View
      {...pan.panHandlers}
      accessibilityLabel="Tirer le coin du mur"
      hitSlop={DEBORD_DOIGT}
      style={[styles.handle, { left: px.x - 16, top: px.y - 16 }]}>
      <View pointerEvents="none" style={styles.coinPoint} />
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
  /** La carte du choix sous le doigt (voir `ChoixSousLeDoigt`). */
  choixCarte: {
    position: 'absolute',
    backgroundColor: c.surface,
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 6,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.line,
  },
  choixTitre: {
    color: c.inkSoft,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
    paddingHorizontal: 10,
    paddingBottom: 6,
    textTransform: 'uppercase',
  },
  choixCorps: { flexDirection: 'row' },
  choixLignes: { flex: 1 },
  choixLigne: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  choixIcone: {
    minWidth: 36,
    paddingHorizontal: 3,
    height: 36,
    borderRadius: 10,
    backgroundColor: c.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choixTextes: { flex: 1 },
  choixNom: { color: c.ink, fontSize: 15, fontWeight: '600' },
  choixNomLong: { fontSize: 13, lineHeight: 15 },
  choixGenre: { color: c.inkSoft, fontSize: 12, marginTop: 1 },
  /** La poignée de rotation d'un mur : un rond bleu clair, comme au meuble. */
  wallRotate: {
    position: 'absolute',
    /* Relevé du patron : « réduis légèrement le bouton de rotation aussi ».
       Trente points dessinés, et le débord le ramène à quarante-quatre sous
       le doigt : c'est la règle de toute l'app. */
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: c.surface,
    borderWidth: 1.5,
    borderColor: c.bleuTexte,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadowCard,
    shadowOpacity: 0.1,
  },
  wallAngle: {
    position: 'absolute',
    minWidth: 52,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: c.blue,
    alignItems: 'center',
  },
  wallAngleText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '600' },
  handle: {
    position: 'absolute',
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  objDrag: { position: 'absolute' },
  /** Le coin tirable du mur choisi : un point blanc cerclé de bleu, celui des flèches (`bleuTexte`) : l'autre s'éteint en sombre. */
  coinPoint: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: c.surface,
    borderWidth: 2,
    borderColor: c.bleuTexte,
  },
  /**
   * LES VOIES DU PLAN — où chaque bloc flottant a le droit de se poser.
   *
   * Tout ce qui flotte au-dessus du dessin était placé à vue, chacun dans
   * son coin, sans que personne ne tienne la liste. Il a suffi que la
   * rangée d'outils reçoive ses titres pour qu'elle s'élargisse et vienne
   * couvrir la note du retour de mur, illisible dessous.
   *
   * Quatre voies, et une seule chose par voie :
   *
   * - EN HAUT À DROITE : la rangée d'ancrage (contrôle, édition, annuler,
   *   enregistrer). Elle grandit avec le nombre de boutons — rien d'autre
   *   ne doit compter sur cette bande.
   * - À DROITE : la colonne des calques.
   * - EN BAS À GAUCHE : ce qui explique l'état courant (attente de pose,
   *   note du retour de mur). Un seul à la fois.
   * - EN BAS, PLEINE LARGEUR : les barres de cotes.
   */
  pierNote: {
    position: 'absolute',
    /*
      EN HAUT À GAUCHE, là où il reste de la place.

      Elle était en bas à gauche — c'est-à-dire, depuis la refonte, DERRIÈRE la
      rangée de calques et le bandeau du mur : on lisait « Retour de mur » et
      la ligne qui explique le geste passait sous les boutons. Le haut du plan
      est libre : seule la pastille 2D/3D y tient, et elle est à droite.
    */
    top: 10,
    left: 10,
    maxWidth: 230,
    backgroundColor: c.blueSoft,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  pierNoteTitle: { color: c.bleuTexte, fontSize: 12, fontWeight: '600' },
  pierNoteHint: {
    color: c.inkSoft,
    fontSize: 10,
    fontWeight: '600',
    marginTop: 1,
  },
  /**
   * LA POIGNÉE D'UN BORD : une barre posée SUR le contour.
   *
   * Assez large pour se voir sans masquer le meuble, et sa zone touchable
   * déborde de tous les côtés — c'est elle qu'on vise du pouce, pas le trait.
   */
  sideTouch: {
    position: 'absolute',
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideBar: {
    width: 30,
    height: 7,
    borderRadius: 4,
    backgroundColor: c.surface,
    borderWidth: 2,
    borderColor: c.bleuTexte,
  },
  limite: {
    position: 'absolute',
    width: 132,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.blue,
  },
  limiteMot: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  rotHandle: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    // En sombre, la couleur du fond du plan en faisait une flèche sans bouton.
    backgroundColor: estSombre(c) ? SURFACE_BOUTON_SOMBRE : c.surface,
    borderWidth: estSombre(c) ? 1 : 0,
    borderColor: c.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadowCard,
    shadowOpacity: 0.16,
  },
  rotBadge: {
    position: 'absolute',
    minWidth: 48,
    borderRadius: radius.pill,
    backgroundColor: c.blue,
    paddingVertical: 4,
    alignItems: 'center',
  },
  rotBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  // Commandes du mur sélectionné : posées à côté de lui, jamais dessus.
  /*
    UNE PILULE, PAS UNE DALLE — relevé du patron : « trop imposant et
    vieillot ». Trois retouches qui se comptent : les colonnes perdent sept
    points (la barre, un quart de sa largeur), le rayon passe à la pilule,
    et un filet d'un cheveu la pose sur le plan — le contour des cartes de
    l'app, à la place d'une ombre qui portait seule tout le relief.
  */
  /*
    IL PASSE DEVANT LES POIGNÉES DU MUR.

    Relevé du patron : « le menu qui apparaît à côté du mur est pas
    cliquable ou pas facilement ». Rien ne portait de rang dans ce plan :
    c'est l'ORDRE DU RENDU qui tranchait, et le menu est dessiné avant les
    poignées de coin et de rotation. Une poignée qui tombe dessus prend le
    doigt à sa place, sans rien montrer — d'où le « pas facilement » : ça
    marchait, ou pas, selon l'endroit du mur.
  */
  wallActions: {
    position: 'absolute',
    zIndex: 6,
    flexDirection: 'row',
    /* Elle se pose SUR le plan, elle ne doit pas le trouer — relevé du
       patron : « cette barre devrait avoir une opacité sur son fond
       blanc ». Le mur qu'on règle passe dessous et se devine. */
    backgroundColor: c.surfaceVoile,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.line,
    paddingHorizontal: 5,
    paddingVertical: 4,
    ...shadowCard,
    shadowOpacity: 0.09,
    /* APRÈS l'ombre : elle porte sa propre élévation, et c'est la dernière
       écrite qui gagne. Android empile sur l'élévation, pas sur le zIndex. */
    elevation: 6,
  },
  /*
    QUATRE COLONNES DE MÊME LARGEUR — la barre ne s'étire pas au gré de la
    longueur des mots — ET DE LA HAUTEUR D'UN DOIGT.

    Elles faisaient trente-quatre points de haut, sans débord : sous la
    barre des quarante-quatre, c'est-à-dire qu'on visait juste ou qu'on
    ratait. Quarante dessinés, huit de débord : quarante-huit sous le
    doigt, et la barre ne grossit que de six points.
  */
  wallAction: {
    /* Resserrée d'un cran — relevé du patron : « réduis légèrement cette
       barre, proportionnellement en taille ». Le dessin descend de 48 × 40
       à 44 × 36 ; le débord rend au doigt les quatre points rendus à la
       carte, et la cible reste à quarante-quatre. */
    width: 44,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  wallActionText: {
    color: c.ink,
    fontSize: 8.5,
    fontWeight: '600',
    marginTop: 2,
    opacity: 0.5,
  },
  // Hors de l'emprise et en retrait : une croix rouge posée SUR le meuble
  // se lit comme une partie de lui, et se touche par accident.
  /** Zone de saisie d'une poignée : posée sur le dessin, sans décor. */
  dragZone: { position: 'absolute' as const },
  /* La pastille qui referme un trou du relevé : rouge comme le manque. */
  /* Taille et rayon viennent de l'échelle du plan : voir
     `taillePastilleTrou`. Ici, ce qui ne dépend pas du zoom. */
  trouPastille: {
    position: 'absolute',
    backgroundColor: c.danger,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0B0D12',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  fermer: {
    position: 'absolute',
    width: 72,
    height: 32,
    borderRadius: 16,
    backgroundColor: c.amber,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0B0D12',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  // Noir sur l'orange : le blanc n'y tenait pas le contraste.
  fermerMot: { color: '#0B0D12', fontSize: 13.5, fontWeight: '800' },
  objDelete: {
    position: 'absolute',
    opacity: 0.92,
    // Trente-quatre points, comme la poignée de rotation et la pastille des
    // cotes : trois tailles différentes sur une même rangée se voient.
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: c.danger,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0B0D12',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  handleDot: {
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: c.blue,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    shadowColor: '#0B0D12',
    shadowOpacity: 0.25,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 3,
  },
}));
