/**
 * L'EXPLORATION — entrer dans la pièce, et s'y promener comme dans un jeu.
 *
 * Relevé du patron : « enlève la visualisation vidéo, mais ajoute un vrai
 * mode où l'on rentre dans la pièce créée, sous forme de point qui se balade
 * avec nos déplacements comme un jeu vidéo mobile, avec collisions sur murs
 * et meubles etc. »
 *
 * ─────────────────────────────────────────────────────────────────────────
 * LE GESTE DE TOUS LES JEUX MOBILES : deux pouces.
 *
 * Le gauche MARCHE — une manette sous le pouce, qui avance dans le sens où on
 * la pousse, d'autant plus vite qu'on la pousse loin. Le droit REGARDE — on
 * glisse, la tête tourne. Personne n'a à apprendre ce geste : il est celui de
 * tous les jeux de l'App Store, et c'est précisément le public qu'on vise.
 *
 * LE POINT QUI SE BALADE, c'est la mini-carte : le plan, et soi dessus, avec
 * le cône de ce qu'on regarde. On sait toujours où l'on est dans le logement
 * — ce que la vue à hauteur d'œil, à elle seule, ne dit jamais.
 *
 * CE QU'ON VOIT EST LA 3D DE L'APPLICATION, pas un rendu à part. La première
 * visite intérieure avait son propre dessin, et ses propres défauts ; celle-ci
 * montre ce que montre le volume — mêmes meubles, mêmes matières, mêmes
 * peintures — avec un sol et un plafond qu'il sait désormais tenir de
 * l'intérieur. La marche, elle, vit dans `geometry/exploration`, et s'éprouve
 * à la règle.
 */
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Text } from './Texte';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RoomScanVisite, poserCameraDeVisite, quandLaCarteEstLibre } from 'react-native-room-scan';
import { Iso3DView } from './Iso3DView';
import { SOLAIRES } from '../ui/solaires';
import { floorsOf, useScanStore } from '../store/scanStore';
import { useModeElec } from '../store/usage';
import { lesAppliques, lesLampes } from '../geometry/lampes';
import { estGardeCorps, filtrerAuNiveau, roomParts, type Pt, type WallSeg } from '../geometry/floorplan';
import { buildScene, type ScenePalette } from '../geometry/scene3d';
import { baiesDuJour } from '../geometry/jourvisite';
import { cameraNative, maillageDeLaVisite } from '../geometry/visite3d';
import { maillageDesMeubles } from '../geometry/modeles3d';
import { groupesDesAppareils, habillerLesTableaux } from '../geometry/appareils3d';
import { RAIL_VIDE, railDuReleve } from '../geometry/existant';
import { useTableauDeReference } from '../store/tableauDeReference';
import { affinerSousLesLampes } from '../geometry/flaques';
import { contexteDuPoint, foyersDeLaScene, foyersEnNombres } from '../geometry/lumieres';
import { emprisesDesReflets } from '../geometry/reflets';
import { empriseDe, luminaireDe } from '../geometry/luminaires';
import { regardDArrivee } from '../geometry/arrivee';
import { mixHex, pointInPolygon } from '../geometry/appearance';
import { MAQUETTE, matieresDesSols, plinthesDesPieces } from '../ui/maquette';
import { hexDePeinture } from '../ui/peintures';
import { accentsDesPieces, solsDesPieces } from '../ui/habillage';
import {
  HAUTEUR_OEIL,
  deplacer,
  obstaclesDeLaVisite,
  pointDeDepart,
  trousDuMur,
} from '../geometry/exploration';
import { haptic, releaseHaptic } from '../ui/haptic';
import { PLAFOND_TITRE } from './EnTetePage';
import { estSombre, light, ombreBouton, PLAFOND_BARRE, radius, themedStyles, useTheme, type Palette } from '../theme';
import { useFigePendantLeGeste } from '../store/geste';
import { useImageSansLogo } from '../store/accountStore';
import { usePriseDeVue } from '../ui/partageRendu';
import { AlerteHote } from './AlerteHote';
import { annoncer } from '../ui/annoncer';
import { useReduceMotion } from '../ui/useReduceMotion';
import { suivreOuverture, type Suivi3d } from '../ui/ouvertures3d';
import { PLUS_LONG_QUE_PREVU, SECOURS_PREMIERE_IMAGE, premiereImageSure, usePlusLongQuePrevu } from '../ui/premiereImage';
import { DELAI_EN_LISTE, Presse } from './Presse';

/*
  LES BOUTONS DE PIÈCE, À LA TAILLE D'UN DOIGT — revue d'accessibilité.

  Ils faisaient 26 points de haut, six d'écart, et 34 points de cible avec
  leur débord : on les touche debout, d'une main, parfois ganté, au bord
  droit de l'écran. 36 points dessinés, 44 sous le doigt (débord de 4 en
  haut et en bas), et huit points entre deux. La colonne n'en montre que
  quatre et demi au plus — la moitié du cinquième dit qu'elle défile — et
  elle suit le visiteur : la pièce où l'on est reste à l'écran.
*/
export const PIECE_H = 36;
export const PIECE_ECART = 8;
export const PIECE_DEBORD = (44 - PIECE_H) / 2;
/** Hauteur de la colonne des pièces : 42 % de l'écran, et 4,5 boutons au plus. */
export function hauteurColonnePieces(hauteurEcran: number): number {
  return Math.min(hauteurEcran * 0.42, 4 * (PIECE_H + PIECE_ECART) + PIECE_H / 2);
}
/**
 * LA PASTILLE QUI PASSE LE BORD S'EFFACE — coupée net, la cinquième semblait
 * une erreur. Rien ne masque un contenu en dégradé sur une vue 3D sans
 * bibliothèque : chacune pâlit donc de ce qu'elle dépasse, en haut comme en
 * bas. Les bornes, pour le décalage de la colonne et la pastille de rang `i`.
 */
export function fonduDePiece(i: number, hauteurColonne: number): { inputRange: number[]; outputRange: number[] } {
  const y = PIECE_DEBORD + i * (PIECE_H + PIECE_ECART);
  return { inputRange: [y - hauteurColonne, y + PIECE_H - hauteurColonne, y, y + PIECE_H], outputRange: [0, 1, 1, 0] };
}

/**
 * LE PAS — 1,65 m/s à fond de manette : celui de quelqu'un qui visite d'un
 * bon pas.
 *
 * Relevé du patron : « accélère légèrement la marche ». À 1,4 m/s, on
 * s'impatientait dans un couloir ; plus vite encore, on traverse un séjour
 * en deux secondes et l'on ne voit rien. L'élan, lui, ne bouge pas : on
 * part et on s'arrête aussi net qu'avant.
 */
export const VITESSE_MARCHE = 1.65;
/**
 * L'OUVERTURE DU REGARD — 68° EN LARGEUR, quelle que soit la forme de l'écran.
 *
 * La 3D compte son ouverture en HAUTEUR. Sur un téléphone tenu droit, 72° de
 * haut ne laissaient que 48° de large : on regardait le logement par une
 * fente, et, à deux mètres d'un mur, son pied tombait pile au bord bas de
 * l'écran — plus de sol du tout, ce qui se lit comme flotter. Les jeux fixent
 * l'ouverture sur la LARGEUR et en déduisent la hauteur ; on fait pareil.
 */
const OUVERTURE_LARGEUR = 68;
/** La hauteur qui donne cette largeur, pour un écran donné. */
const ouvertureVerticale = (w: number, h: number) => {
  if (!(w > 0) || !(h > 0)) return 72;
  const demi = ((OUVERTURE_LARGEUR / 2) * Math.PI) / 180;
  return (2 * Math.atan(Math.tan(demi) * (h / w)) * 180) / Math.PI;
};
/** Ce que le regard peut lever ou baisser : ni le plafond, ni les pieds. */
const TANGAGE_MAX = 0.6;
/**
 * LE REGARD — un demi-écran de pouce tourne la tête d'un quart de tour.
 *
 * Relevé du patron : « augmente la sensibilité des mouvements de la
 * visite ». À 0,0065 rad par point, se retourner demandait trois balayages
 * : la moitié droite de l'écran, celle du regard, ne faisait que 37° par
 * passage. À 0,0095, cent points font 54°, la demi-largeur d'un iPhone un
 * peu plus d'un quart de tour — on regarde derrière soi en deux gestes, et
 * un petit mouvement reste un petit regard.
 */
export const SENSIBILITE = 0.0095;
/**
 * LE RAYON DE LA MANETTE — 44 points : la pleine marche sous un pouce qui
 * glisse à peine.
 *
 * À 58 points il fallait étirer le pouce d'un centimètre et demi pour
 * marcher d'un bon pas ; la plupart des pouces s'arrêtaient avant et
 * traînaient à mi-vitesse. La vitesse de pointe, elle, ne change pas.
 */
export const RAYON_MANETTE = 44;
/**
 * L'ÉLAN ET L'ARRÊT — un dixième de seconde pour prendre sa vitesse, un
 * vingtième pour la perdre.
 *
 * La vitesse sautait de zéro à 1,4 m/s au premier millimètre de pouce, et
 * retombait à zéro d'un coup : la caméra démarrait et s'arrêtait par
 * secousses, ce qui se lit comme un défaut. Un jeu donne à la marche un
 * élan à peine perceptible ; on l'imite, sans qu'il devienne une glissade :
 * pouce levé, on est arrêté en moins de deux dixièmes de seconde.
 */
const ELAN = 0.09;
const ARRET = 0.05;
/** En dessous, on est arrêté : pas de glissade de quelques millimètres sans fin. */
const VITESSE_NULLE = 0.05;
/** La mini-carte suit à dix images par seconde : c'est un repère, pas un film. */
const PERIODE_CARTE = 100;
/*
  L'ENTRÉE ATTEND LA PREMIÈRE IMAGE — revue « 3D / visite » : sur un grand
  logement, la vue native reçoit tout le maillage et le bâtit avant sa première
  image ; on ne voyait qu'un fond uni, ou un pré vide, qu'on prenait pour une
  panne. Le voile, le plan du logement et « Préparation de la visite… » tiennent la
  place, « Retour au plan » reste sous le doigt, puis la 3D apparaît en fondu. La
  règle est celle de la maquette : voir `ui/premiereImage`.
*/
export { SECOURS_PREMIERE_IMAGE };
/** Le fondu d'entrée : bref, de quoi ne pas voir la scène surgir d'un coup. */
const FONDU_ENTREE = 180;
/**
 * « ALLER DANS » UNE PIÈCE : UN FONDU, PAS UN SAUT — revue « 3D / visite ».
 * Le voile monte en 120 ms, la caméra se pose dessous, il redescend en
 * 180 ms : 300 ms en tout, et l'œil comprend qu'il a changé de pièce.
 */
export const FONDU_PIECE_MONTEE = 120;
const FONDU_PIECE_DESCENTE = 180;
/** Le nom de la pièce d'arrivée reste affiché une seconde. */
export const DUREE_NOM_DE_PIECE = 1000;
/** Au centre, la manette ne fait rien : le pouce posé tremble toujours —
 *  quatre points, pas davantage, sur une manette plus courte. */
const ZONE_MORTE = 0.09;
/** Une image toutes les trente-trois millisecondes, pas davantage. */
const PERIODE = 33;
/**
 * EN NATIF, UNE IMAGE PAR RAFRAÎCHISSEMENT. SceneKit tient la scène sur la
 * carte graphique ; le JavaScript n'a plus qu'à déplacer le point et poser
 * six nombres. Soixante fois par seconde, c'est un pas qui ne saccade pas.
 */
export const PERIODE_NATIF = 16;
/** Au pire, huit images par seconde : en dessous, on ne marche plus, on saute. */
const PERIODE_MAX = 125;

/**
 * LA CADENCE SUIT CE QUE COÛTE UNE IMAGE.
 *
 * Demander une image toutes les 33 ms quand chacune en coûte 80, c'est
 * occuper le fil JavaScript sans relâche : les pouces n'y trouvent plus de
 * place, la manette répond en retard — et c'est ÇA qui se sent fébrile,
 * davantage qu'une image de moins par seconde. On laisse donc un tiers du
 * temps libre (l'image coûte deux tiers de la période), sans jamais
 * descendre sous trente images par seconde quand le téléphone les tient.
 */
export function cadenceDeMarche(coutMs: number, plancher = PERIODE): number {
  if (!Number.isFinite(coutMs)) return plancher;
  return Math.max(plancher, Math.min(PERIODE_MAX, Math.round(coutMs * 1.5)));
}

/** Où l'on se tient, et où l'on regarde — `lacet` à la façon de la 3D. */
interface Pose {
  x: number;
  z: number;
  /** 0 = z croissants, π/2 = x croissants (convention de `PovCamera`). */
  lacet: number;
  tangage: number;
}

/** L'avant et la droite du regard, couchés sur le sol. */
const reperes = (lacet: number) => ({
  avant: { x: Math.sin(lacet), z: Math.cos(lacet) },
  // La droite de qui regarde +z est −x : voir `povBase`, même repère.
  droite: { x: -Math.cos(lacet), z: Math.sin(lacet) },
});

/** La vignette de la mini-carte : carrée, 112 points, et sa marge intérieure. */
const TAILLE_CARTE = 112;
const MARGE_CARTE = 10;

/**
 * LE CADRE DE LA MINI-CARTE — le plan CENTRÉ dans la vignette.
 *
 * Revue « 3D / visite » : le cadre prenait le plus grand côté du logement et
 * ancrait le plan en haut à gauche ; un logement plus large que haut
 * laissait vide le tiers bas de la vignette. L'échelle ne change pas (le plus
 * grand côté tient toujours dans la vignette) ; c'est l'axe court qui se
 * centre, de la moitié de l'espace libre.
 */
export function cadreDeLaCarte(
  murs: { a: Pt; b: Pt }[],
  taille = TAILLE_CARTE,
  marge = MARGE_CARTE,
): { x0: number; z0: number; k: number; dx: number; dy: number } {
  const xs = murs.flatMap((m) => [m.a.x, m.b.x]);
  const zs = murs.flatMap((m) => [m.a.z, m.b.z]);
  const x0 = Math.min(...xs);
  const z0 = Math.min(...zs);
  const lx = Math.max(...xs) - x0;
  const lz = Math.max(...zs) - z0;
  const l = Math.max(lx, lz, 1);
  const k = (taille - marge * 2) / l;
  return { x0, z0, k, dx: marge + (taille - marge * 2 - lx * k) / 2, dy: marge + (taille - marge * 2 - lz * k) / 2 };
}

type TraitDeCarte = { a: Pt; b: Pt; fin?: boolean };

/**
 * LES TRAITS DE LA MINI-CARTE — les murs, COUPÉS AUX PORTES.
 *
 * On cherche d'abord sur la carte où est la porte. Le trait s'interrompt
 * donc là où l'on passe — une porte, ou un passage sans battant —, et c'est
 * tout : ni arc de battant, ni fenêtre, qui chargeraient une vignette de
 * onze centimètres (avis de l'architecte). Un garde-corps n'est pas un mur :
 * son trait est `fin`, comme sur le plan.
 */
export function traitsDeLaCarte(murs: WallSeg[], ouvertures: WallSeg[]): TraitDeCarte[] {
  const portes = ouvertures.filter((o) => o.type === 'door' || o.type === 'opening');
  const out: TraitDeCarte[] = [];
  for (const w of murs) {
    const fin = estGardeCorps(w);
    const len = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
    const trous = portes.length > 0 && len > 1e-6 ? trousDuMur(w, portes, 0) : [];
    if (trous.length === 0) {
      out.push({ a: w.a, b: w.b, fin });
      continue;
    }
    const point = (t: number): Pt => ({
      x: w.a.x + ((w.b.x - w.a.x) * t) / len,
      z: w.a.z + ((w.b.z - w.a.z) * t) / len,
    });
    let curseur = 0;
    for (const trou of trous) {
      if (trou.de > curseur + 1e-3) out.push({ a: point(curseur), b: point(trou.de), fin });
      curseur = Math.max(curseur, trou.a);
    }
    if (curseur < len - 1e-3) out.push({ a: point(curseur), b: point(len), fin });
  }
  return out;
}

type CadreDeCarte = ReturnType<typeof cadreDeLaCarte>;
const versLaCarte = (cadre: CadreDeCarte, p: Pt) => ({
  x: cadre.dx + (p.x - cadre.x0) * cadre.k,
  y: cadre.dy + (p.z - cadre.z0) * cadre.k,
});

/**
 * LE FOND DE LA CARTE — la pièce où l'on est, puis les murs. Il ne change
 * qu'avec le plan ou la pièce : pendant la marche, seuls le point et le
 * cône se redessinent.
 */
const FondDeCarte = React.memo(function FondDeCarte({
  traits,
  cadre,
  pieceIci,
  teinte,
}: {
  traits: TraitDeCarte[];
  cadre: CadreDeCarte;
  pieceIci: Pt[] | null;
  teinte: Palette;
}) {
  const sol =
    pieceIci && pieceIci.length >= 3
      ? pieceIci
          .map((p, i) => {
            const q = versLaCarte(cadre, p);
            return `${i === 0 ? 'M' : 'L'}${q.x} ${q.y}`;
          })
          .join(' ') + ' Z'
      : null;
  return (
    <>
      {/* La pièce où l'on se tient : une teinte très légère, sous les murs —
          le point bleu reste ce qu'on voit d'abord. */}
      {sol && <Path testID="carte-piece-ici" d={sol} fill={teinte.blue} opacity={0.1} />}
      {traits.map((m, i) => {
        const a = versLaCarte(cadre, m.a);
        const b = versLaCarte(cadre, m.b);
        return (
          <Line
            key={i}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={teinte.ink}
            strokeWidth={m.fin ? 0.8 : 2}
            strokeLinecap="round"
            opacity={0.7}
          />
        );
      })}
    </>
  );
});

/**
 * CE QUE LA MINI-CARTE ÉCOUTE — la dernière pose, et qui la suit.
 *
 * Revue « 3D / visite » : la pose de la carte vivait dans l'état de tout
 * l'écran ; dix fois par seconde, pendant la marche, React redessinait les
 * 1 100 lignes de la visite — styles, mémos, pastilles, boutons, chaque
 * trait de la carte — sur le fil même qui pose la caméra. Désormais la
 * boucle remet la pose ici, et seule la carte se redessine.
 */
interface SourceDeCarte {
  pose: Pose;
  ecoute: ((p: Pose) => void) | null;
}

/**
 * LE POINT QUI SE BALADE — la mini-carte.
 *
 * Le plan tel qu'on l'a vu en 2D, nord en haut, et soi dessus : un point et
 * le cône du regard. Elle ne tourne pas avec la tête, et c'est voulu : une
 * carte qui tourne ne se compare plus au plan qu'on vient de quitter.
 */
const MiniCarte = React.memo(function MiniCarte({
  murs,
  ouvertures,
  pieceIci,
  source,
  styles,
  teinte,
}: {
  murs: WallSeg[];
  ouvertures: WallSeg[];
  pieceIci: Pt[] | null;
  source: React.MutableRefObject<SourceDeCarte>;
  styles: ReturnType<typeof getStyles>;
  teinte: Palette;
}) {
  const [pose, setPose] = useState<Pose>(source.current.pose);
  useEffect(() => {
    const s = source.current;
    s.ecoute = setPose;
    setPose(s.pose);
    return () => {
      if (s.ecoute === setPose) s.ecoute = null;
    };
  }, [source]);
  const cadre = useMemo(() => cadreDeLaCarte(murs), [murs]);
  const traits = useMemo(() => traitsDeLaCarte(murs, ouvertures), [murs, ouvertures]);
  const ici = versLaCarte(cadre, pose);
  const { avant } = reperes(pose.lacet);
  const demi = ((OUVERTURE_LARGEUR / 2) * Math.PI) / 180;
  const cone = (s: number) => {
    const c = Math.cos(s * demi);
    const n = Math.sin(s * demi);
    // L'avant tourné de ±demi, sur le plan (x à droite, z vers le bas).
    const dx = avant.x * c - avant.z * n;
    const dz = avant.x * n + avant.z * c;
    return { x: ici.x + dx * 22, y: ici.y + dz * 22 };
  };
  const g = cone(-1);
  const d = cone(1);
  return (
    <View style={styles.carte} pointerEvents="none" accessibilityLabel="Plan">
      <Svg width={TAILLE_CARTE} height={TAILLE_CARTE}>
        <FondDeCarte traits={traits} cadre={cadre} pieceIci={pieceIci} teinte={teinte} />
        <Path
          d={`M${ici.x} ${ici.y} L${g.x} ${g.y} L${d.x} ${d.y} Z`}
          fill={teinte.blue}
          opacity={0.22}
        />
        <Circle testID="carte-ici" cx={ici.x} cy={ici.y} r={6} fill="#FFFFFF" />
        <Circle cx={ici.x} cy={ici.y} r={4.5} fill={teinte.blue} />
      </Svg>
    </View>
  );
});

/**
 * SON LOGEMENT QUI VIENT — pendant que la visite se prépare, le voile montre le plan
 * de la personne plutôt qu'un fond vide. Ses pièces respirent : l'écran vit. Ses
 * murs foncent quand la maquette est prête et que la visite commence à se bâtir :
 * une vraie étape, jamais une barre inventée.
 */
const TAILLE_VOILE = 200;
const LogementQuiVient = React.memo(function LogementQuiVient({
  murs,
  ouvertures,
  pieces,
  commencee,
  reduit,
  teinte,
}: {
  murs: WallSeg[];
  ouvertures: WallSeg[];
  pieces: Pt[][];
  /** La visite elle-même se bâtit. */
  commencee: boolean;
  reduit: boolean;
  teinte: Palette;
}) {
  const souffle = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    if (reduit) {
      souffle.setValue(0.5);
      return;
    }
    const vers = (toValue: number) => Animated.timing(souffle, { toValue, duration: 700, useNativeDriver: true });
    const boucle = Animated.loop(Animated.sequence([vers(1), vers(0.25)]));
    boucle.start();
    return () => boucle.stop();
  }, [reduit, souffle]);
  const [dMurs, dPieces] = useMemo(() => {
    const cadre = cadreDeLaCarte(murs, TAILLE_VOILE);
    const ligne = (pts: Pt[]) =>
      pts
        .map((p, i) => {
          const q = versLaCarte(cadre, p);
          return `${i === 0 ? 'M' : 'L'}${q.x} ${q.y}`;
        })
        .join(' ');
    return [
      traitsDeLaCarte(murs, ouvertures).map((t) => ligne([t.a, t.b])).join(' '),
      pieces.map((p) => `${ligne(p)} Z`).join(' '),
    ];
  }, [murs, ouvertures, pieces]);
  return (
    <View testID="logement-qui-vient" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={{ opacity: souffle }}>
        <Svg width={TAILLE_VOILE} height={TAILLE_VOILE}>
          <Path d={dPieces} fill={teinte.blue} opacity={0.3} />
        </Svg>
      </Animated.View>
      <Svg width={TAILLE_VOILE} height={TAILLE_VOILE} style={StyleSheet.absoluteFill}>
        <Path
          d={dMurs}
          fill="none"
          stroke={light.ink}
          strokeWidth={3}
          strokeLinecap="round"
          opacity={commencee ? 0.8 : 0.35}
        />
      </Svg>
    </View>
  );
});

/** Les murs côté pièce de la visite (voir `palette`). */
export const MURS_DE_LA_VISITE = '#F6F1E8';

export function Exploration({
  visible,
  pieceInitiale,
  versLaMaquette = false,
  soir = false,
  onClose,
}: {
  visible: boolean;
  /** La pièce où entrer : celle qu'on a isolée. Sans elle, la plus grande. */
  pieceInitiale?: string | null;
  /** Entré depuis la 3D, on y revient : « Retour au plan » serait faux. */
  versLaMaquette?: boolean;
  /** On vient de regarder le logement le soir, dans « Décorer » : on le visite à la même heure. */
  soir?: boolean;
  onClose: () => void;
}) {
  const teinte = useTheme();
  const styles = getStyles(teinte);
  const marges = useSafeAreaInsets();

  // Le niveau qu'on regarde, et lui seul : on ne marche pas dans deux étages.
  const tousLesMurs = useScanStore((s) => s.walls);
  const toutesLesOuvertures = useScanStore((s) => s.openings);
  const toutesLesPieces = useScanStore((s) => s.rooms);
  const tousLesMeubles = useScanStore((s) => s.objects);
  const niveauCourant = useScanStore((s) => s.niveauCourant);
  // L'appareillage ne se voit qu'en mode Électricité ; les lampes, toujours (voir `geometry/lampes`).
  const modeElec = useModeElec();
  const toutLAppareillage = useScanStore((s) => s.fixtures);
  /* Le tableau relevé, tel quel, au mur de la visite. */
  /*
    LE TABLEAU DE RÉFÉRENCE — le même que le rendu réaliste et la feuille
    d'édition (voir `useTableauDeReference`) ; vide, il se dessine vide.
  */
  const reference = useTableauDeReference();
  const rail = useMemo(() => railDuReleve(reference.tableau) ?? RAIL_VIDE, [reference.tableau]);
  const toutLePlafond = useScanStore((s) => s.ceiling);
  const showTextures = useScanStore((s) => s.showTextures);
  const colorOpenings = useScanStore((s) => s.showOpeningColors);
  /*
    FIGÉ PENDANT UN GESTE DU PLAN (voir `store/geste`) : la scène se
    prébâtit toujours, mais une fois au lâcher, plus à chaque image d'un
    meuble qu'on fait glisser.
  */
  const { walls, openings, rooms, objects, fixtures, ceiling } = useFigePendantLeGeste(useMemo(
    () =>
      filtrerAuNiveau(
        {
          walls: tousLesMurs,
          openings: toutesLesOuvertures,
          rooms: toutesLesPieces,
          fixtures: modeElec ? toutLAppareillage : lesAppliques(toutLAppareillage),
          photos: [],
          objects: tousLesMeubles,
          ceiling: modeElec ? toutLePlafond : lesLampes(toutLePlafond),
        },
        niveauCourant,
      ),
    [
      tousLesMurs,
      toutesLesOuvertures,
      toutesLesPieces,
      tousLesMeubles,
      modeElec,
      toutLAppareillage,
      toutLePlafond,
      niveauCourant,
    ],
  ));
  const partiesDesPieces = useMemo(() => roomParts(walls, rooms).filter((p) => p.surface), [walls, rooms]);
  const contoursDesPieces = useMemo(
    () => partiesDesPieces.map((p) => p.surface?.pts ?? []).filter((c) => c.length >= 3),
    [partiesDesPieces],
  );
  const piecesNommees = useMemo(
    () =>
      partiesDesPieces.map((p, i) => ({
        id: p.roomId,
        nom: rooms.find((r) => r.id === p.roomId)?.name || `Pièce ${i + 1}`,
      })),
    [partiesDesPieces, rooms],
  );

  /*
    LA SCÈNE EST BÂTIE AVANT QU'ON ENTRE — et une seule fois.

    Relevé du patron : « il faut précharger le rendu ». Ce composant est
    monté avec l'écran du relevé, fermé ; les triangles se calculent donc
    ici, pendant qu'on regarde encore le plan, et ne changent qu'avec lui.
    À l'ouverture, le natif reçoit une scène prête ; ensuite, seule la
    caméra voyage. La maquette (`buildScene`) reste la source unique du
    modèle : mêmes baies, mêmes meubles, mêmes teintes relevées — avec un
    sol et un plafond, puisqu'on est dedans.
  */
  const natif = !!RoomScanVisite;
  /*
    LES MURS DE LA VISITE : le blanc chaud du rendu retenu par le patron
    (« Chaleureux du soir », voir `RoomScanVisite.RENDU`) — un blanc à peine
    crème, qui reste blanc dans la pénombre du soir.
  */
  const palette = useMemo<ScenePalette>(
    () => ({
      ...MAQUETTE,
      wallInside: MURS_DE_LA_VISITE,
      door: teinte.amber,
      window: teinte.sky,
      passage: teinte.blue,
    }),
    [teinte],
  );
  // Le sol choisi et les murs d'accent, pièce par pièce (point 9).
  const sols = useMemo(() => solsDesPieces(rooms), [rooms]);
  const accents = useMemo(() => accentsDesPieces(rooms), [rooms]);
  const peintures = useMemo(() => {
    const out: Record<string, string> = {};
    for (const r of rooms) {
      const hex = hexDePeinture(r.peinture);
      if (hex) out[r.id] = hex;
    }
    return out;
  }, [rooms]);
  /*
    FERMÉE, ELLE NE CALCULE RIEN — demande du patron : « une fluidité
    maximale ». La visite reste montée derrière le plan : chaque teinte
    essayée dans « Décorer », chaque meuble déplacé refaisait ici toute la
    maison, soixante à cent millisecondes que personne ne voyait. Le calcul
    se fait à l'ouverture, derrière le voile d'entrée.
  */
  /** L'instant où l'on entre : le calcul du logement compte dans l'attente. */
  const demandee = useMemo(() => (visible ? Date.now() : 0), [visible]);
  const suivi = useRef<Suivi3d | null>(null);
  const maille = useMemo(() => {
    if (!natif || !visible || walls.length === 0) return null;
    const { faces, meubles, appareils, ouvrages } = buildScene(walls, openings, objects, {
      palette,
      colorOpenings,
      showSurfaces: true,
      plafonds: true,
      showTextures,
      floors: floorsOf(rooms),
      rooms,
      fixtures,
      ceiling,
      matieres: matieresDesSols(rooms),
      plinthes: plinthesDesPieces(rooms),
      peintures,
      sols,
      accents,
    });
    const foyers = foyersDeLaScene(appareils ?? []);
    // Les caisses restent au canevas : la visite a les vrais meubles, et la
    // vraie prise au mur (voir `appareils3d`).
    return {
      ...maillageDeLaVisite(faces, { sansMeubles: true }),
      // Par où le jour entre : le natif en cuit les ombres, une fois (voir `jourvisite`).
      baies: baiesDuJour(walls, openings, rooms),
      // Les luminaires, allumés en entrant : leur lumière se cuit avec le jour (voir `lumieres`).
      foyers: foyersEnNombres(foyers),
      emprises: emprisesDesReflets(meubles ?? []),
      jardin: walls.some(estGardeCorps),
      // Les portes telles que la 3D les pose : la marche les suit (voir `obstaclesDeLaVisite`).
      portes: (meubles ?? []).filter((m) => m.category === 'porte3d'),
      meubles: affinerSousLesLampes(
        maillageDesMeubles(
          meubles ?? [],
          [...groupesDesAppareils(habillerLesTableaux(appareils ?? [], rail), true), ...(ouvrages ?? [])],
          true,
        ),
        foyers,
      ),
    };
  }, [
    natif,
    visible,
    walls,
    openings,
    objects,
    palette,
    colorOpenings,
    showTextures,
    rooms,
    fixtures,
    ceiling,
    peintures,
    sols,
    accents,
    rail,
  ]);
  const portesDeLaScene = maille?.portes;
  const obstacles = useMemo(
    // Fermée, la visite n'a rien à contourner : chaque meuble posé sur le plan les refaisait.
    () => (visible ? obstaclesDeLaVisite(walls, openings, objects, rooms, portesDeLaScene) : []),
    [visible, walls, openings, objects, rooms, portesDeLaScene],
  );
  // Derrière les baies : un ciel clair, dans la teinte du thème.
  const fond = useMemo(() => mixHex(teinte.sky, '#FFFFFF', 0.55), [teinte.sky]);

  /*
    LA POSE VIT DANS UNE RÉFÉRENCE — ET PLUS AUCUN RENDU PAR IMAGE.

    Relevé du patron : « la visite est bug encore plus qu'avant pour le
    déplacement ; rends-moi un système de visite 3D parfait ». Chaque pas
    réécrivait l'état de cet écran : React redessinait tout — la mini-carte,
    le bâton, la vue native —, et la caméra arrivait à la vue par ses
    PROPRIÉTÉS, ce qui faisait reconvertir le maillage entier du logement à
    chaque image (voir `RoomScanVisite.cle`). Plus le logement avait de
    meubles, plus la marche saccadait.

    Désormais une seule boucle, par image d'écran, hors de React : elle lit
    les pouces, fait le pas, et pose la caméra directement sur la vue native
    (`poserCameraDeVisite`). React ne redessine plus que la mini-carte, dix
    fois par seconde. Sans le natif (banc d'essai), la vue en JavaScript reçoit
    sa caméra comme avant, au rythme de ce qu'elle coûte.
  */
  const pose = useRef<Pose>({ x: 0, z: 0, lacet: 0, tangage: 0 });
  /** La vitesse, dans le repère du regard (m/s) : elle prend son élan. */
  const vitesse = useRef({ avant: 0, droite: 0 });
  const manette = useRef({ x: 0, y: 0 });
  /** La vue en JavaScript (sans natif) : sa caméra vit dans l'état. */
  const [vue, setVue] = useState<Pose & { geste?: boolean }>(pose.current);
  /** La mini-carte : la pose, dix fois par seconde — remise à elle seule. */
  const sourceCarte = useRef<SourceDeCarte>({ pose: pose.current, ecoute: null });
  /** La pièce où l'on se tient : sa pastille se teinte, et suit le visiteur. */
  const [pieceIci, setPieceIci] = useState<string | null>(null);
  /** La caméra d'ENTRÉE de la vue native — elle ne change qu'en entrant. */
  const [entree, setEntree] = useState<Pose>(pose.current);
  /** Sans régie native (ancien binaire), la caméra repasse par la propriété. */
  const [secours, setSecours] = useState<number[] | null>(null);
  const [aBouge, setABouge] = useState(false);
  const dernierRendu = useRef(0);
  const derniereCarte = useRef(0);
  /** La clé de la vue native : c'est par elle que la caméra lui parvient. */
  const cle = useRef(
    `visite-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  ).current;
  const natifPret = natif && !!maille;

  /*
    LA CARTE SUIT SANS REDESSINER L'ÉCRAN — voir `SourceDeCarte`. La pose
    part à la mini-carte seule ; l'écran ne se redessine que le jour où l'on
    change de pièce (la pastille se teinte) — React ne fait rien d'un état
    qui ne change pas.
  */
  const poserCarte = (p: Pose) => {
    const src = sourceCarte.current;
    src.pose = p;
    src.ecoute?.(p);
    setPieceIci(
      partiesDesPieces.find((q) => q.surface && pointInPolygon({ x: p.x, z: p.z }, q.surface.pts))?.roomId ?? null,
    );
  };

  const { width: largeur, height: hauteur } = useWindowDimensions();
  const ouverture = ouvertureVerticale(largeur, hauteur);
  const cameraDe = (p: Pose) => ({
    at: { x: p.x, y: HAUTEUR_OEIL, z: p.z },
    yaw: p.lacet,
    pitch: p.tangage,
    fov: ouverture,
  });

  const plancher = natif ? PERIODE_NATIF : PERIODE;
  const cadence = useRef(plancher);
  const demande = useRef(0);
  /** La vue en JavaScript : une image au rythme de ce qu'elle coûte. */
  const montrer = (force = false) => {
    const t = Date.now();
    if (!force && t - dernierRendu.current < cadence.current) return;
    dernierRendu.current = t;
    demande.current = t;
    setVue({ ...pose.current, geste: !force });
  };
  // Ce qu'a coûté l'image qu'on vient de poser décide de la suivante.
  useLayoutEffect(() => {
    if (!demande.current) return;
    cadence.current = cadenceDeMarche(Date.now() - demande.current, plancher);
    demande.current = 0;
  }, [vue, plancher]);

  /** Pose la caméra là où elle doit aller — vue native, ou vue JavaScript. */
  const publier = (arret: boolean) => {
    if (natifPret) {
      const cam = cameraNative(cameraDe(pose.current));
      const pris = typeof poserCameraDeVisite === 'function' && poserCameraDeVisite(cle, cam);
      if (!pris) setSecours(cam);
    } else {
      montrer(arret);
    }
  };

  /*
    LA BOUCLE — une par image d'écran, tant qu'un pouce est posé ou que
    l'élan n'est pas retombé. Pouce levé et pas fini, rien ne tourne : une
    visite posée sur une table ne vide pas la batterie.
  */
  interface Doigt {
    role: 'marche' | 'regard';
    x0: number;
    y0: number;
    x: number;
    y: number;
  }
  const doigts = useRef(new Map<number, Doigt>());
  const enCours = useRef(false);
  const dernierTic = useRef(-1);
  const regardBouge = useRef(false);
  const tic = useRef<(ts: number) => void>(() => {});
  tic.current = (ts: number) => {
    if (!enCours.current) return;
    const dt =
      dernierTic.current < 0 ? 1 / 60 : Math.min(0.05, Math.max(0, (ts - dernierTic.current) / 1000));
    dernierTic.current = ts;

    // La vitesse voulue, et l'élan pour y aller.
    const j = manette.current;
    const voulue = { avant: -j.y * VITESSE_MARCHE, droite: j.x * VITESSE_MARCHE };
    const v = vitesse.current;
    const accelere = Math.hypot(voulue.avant, voulue.droite) >= Math.hypot(v.avant, v.droite);
    const k = 1 - Math.exp(-dt / (accelere ? ELAN : ARRET));
    v.avant += (voulue.avant - v.avant) * k;
    v.droite += (voulue.droite - v.droite) * k;
    if (voulue.avant === 0 && voulue.droite === 0 && Math.hypot(v.avant, v.droite) < VITESSE_NULLE) {
      v.avant = 0;
      v.droite = 0;
    }

    let bouge = regardBouge.current;
    regardBouge.current = false;
    if (v.avant !== 0 || v.droite !== 0) {
      const p = pose.current;
      const { avant: f, droite: r } = reperes(p.lacet);
      const vise = {
        x: p.x + (f.x * v.avant + r.x * v.droite) * dt,
        z: p.z + (f.z * v.avant + r.z * v.droite) * dt,
      };
      const arrive = deplacer({ x: p.x, z: p.z }, vise, obstacles);
      /*
        LA BUTÉE SE SENT, UNE FOIS. Un mur contre lequel on pousse arrête
        presque tout le pas : une secousse le dit à la main, sans qu'on ait à
        regarder. Elle ne se répète qu'après qu'on s'en est écarté — sans
        quoi longer une cloison vibrerait sans fin.
      */
      const voulu = Math.hypot(vise.x - p.x, vise.z - p.z);
      const fait = Math.hypot(arrive.x - p.x, arrive.z - p.z);
      if (voulu > 1e-4 && fait < voulu * 0.25) haptic('butee', true);
      else if (fait > voulu * 0.6) releaseHaptic('butee');
      pose.current = { ...p, x: arrive.x, z: arrive.z };
      bouge = true;
    }
    if (bouge) publier(false);
    if (bouge && ts - derniereCarte.current >= PERIODE_CARTE) {
      derniereCarte.current = ts;
      poserCarte({ ...pose.current });
    }

    const actif = doigts.current.size > 0 || v.avant !== 0 || v.droite !== 0;
    if (!actif) {
      // Arrêté : l'image exacte, la carte à jour, et la boucle se tait.
      enCours.current = false;
      releaseHaptic('butee');
      publier(true);
      poserCarte({ ...pose.current });
      return;
    }
    requestAnimationFrame((t) => tic.current(t));
  };
  const demarrer = () => {
    if (enCours.current) return;
    enCours.current = true;
    dernierTic.current = -1;
    requestAnimationFrame((t) => tic.current(t));
  };
  const arreterTout = () => {
    enCours.current = false;
    doigts.current.clear();
    manette.current = { x: 0, y: 0 };
    vitesse.current = { avant: 0, droite: 0 };
    regardBouge.current = false;
  };

  /** Où l'on se tient, et la plus belle vue de la pièce depuis là (voir `arrivee`). */
  const arriverDans = (roomId?: string) => regardDArrivee(pointDeDepart(walls, rooms, obstacles, undefined, roomId), {
    walls, openings, rooms, objects, obstacles, roomId,
    lampes: (ceiling ?? []).flatMap((c) => {
      if (c.kind !== 'dcl' && c.kind !== 'applique') return [];
      const h = Math.max(...walls.map((w) => w.height), 0) || 2.5;
      const l = luminaireDe(c.luminaire, c.kind, contexteDuPoint(c.roomId, h, rooms, c.at, objects));
      return [{ x: c.at.x, z: c.at.z, y: h - (l.descente ?? 0.15), rayon: l.descente ? empriseDe(l).large / 2 : 0 }];
    }),
  });
  /*
    À chaque entrée : au cœur de la pièce isolée, sinon de la plus grande,
    face à sa profondeur. On venait de réduire la maquette au bureau, et la
    visite s'ouvrait au séjour. Une pièce où l'on ne tient pas debout (un
    placard plein) ne rend aucun point : l'entrée habituelle, plutôt que rien.
  */
  useEffect(() => {
    if (!visible) {
      arreterTout();
      return;
    }
    const d =
      (pieceInitiale ? arriverDans(pieceInitiale) : null) ?? arriverDans();
    if (!d) return;
    arreterTout();
    // `yaw` est un angle du plan (0 = x croissants) ; la 3D compte depuis
    // les z croissants. La conversion se fait ici, une fois.
    pose.current = { x: d.at.x, z: d.at.z, lacet: Math.PI / 2 - d.yaw, tangage: d.tangage };
    setVue({ ...pose.current });
    poserCarte({ ...pose.current });
    setEntree({ ...pose.current });
    setSecours(null);
    setABouge(false);
    // On n'y revient qu'en rouvrant : un plan modifié pendant la visite ne
    // doit pas téléporter le visiteur.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  /*
    L'ENTRÉE ATTEND LA PREMIÈRE IMAGE — voir `SECOURS_PREMIERE_IMAGE`. Le
    voile tient tant que la vue native n'a pas annoncé sa première image
    (`onPremiereImage`, déjà émis pour la maquette), puis se lève en fondu.
    Avec « Réduire les animations », il se retire d'un coup.
  */
  const reduit = useReduceMotion();
  const visitePrevue = visible && walls.length > 0 && !!RoomScanVisite && !!maille;
  // Montée pendant que la maquette se prépare, elle figerait l'écran : le voile, lui, reste vivant.
  const [carteLibre, setCarteLibre] = useState(false);
  const [premiereImage, setPremiereImage] = useState(false);
  const [voileLeve, setVoileLeve] = useState(false);
  const voileEntree = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!visitePrevue) {
      setCarteLibre(false);
      setPremiereImage(false);
      setVoileLeve(false);
      voileEntree.setValue(1);
      return;
    }
    const ouverture = suivreOuverture('visite', demandee);
    suivi.current = ouverture;
    let la = true;
    const libre = () => {
      if (la) setCarteLibre(true);
    };
    if (typeof quandLaCarteEstLibre !== 'function' || !quandLaCarteEstLibre(libre)) libre();
    // Le secours n'attend plus la maquette ; il ne lève le voile que si rien ne s'annonce.
    const h = setTimeout(() => {
      libre();
      if (premiereImageSure()) return;
      ouverture.secours();
      setPremiereImage(true);
    }, SECOURS_PREMIERE_IMAGE);
    return () => {
      la = false;
      clearTimeout(h);
      ouverture.quitter();
    };
  }, [visitePrevue, voileEntree, demandee]);
  const vueNativeMontee = visitePrevue && carteLibre;
  /*
    LES COMMANDES ARRIVENT AVEC L'IMAGE — « Pouce gauche : marcher » devant un voile
    n'a rien dit à trois lecteurs sur trois (01/01/2027). En attendant : le logement
    qui se prépare, et la sortie. Un pouce posé trop tôt n'efface donc pas la consigne.
  */
  const arrivee = !visitePrevue || premiereImage;
  // Sans vue native, pas de voile : elles sont là d'emblée.
  const avecLImage = visitePrevue && { opacity: voileEntree.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) };
  const tropLong = usePlusLongQuePrevu(visitePrevue && !premiereImage);
  useEffect(() => {
    if (tropLong) annoncer(PLUS_LONG_QUE_PREVU);
  }, [tropLong]);

  useEffect(() => {
    if (!premiereImage) return;
    if (reduit) {
      voileEntree.setValue(0);
      setVoileLeve(true);
      return;
    }
    const fondu = Animated.timing(voileEntree, { toValue: 0, duration: FONDU_ENTREE, useNativeDriver: true });
    fondu.start(({ finished }) => {
      if (finished) setVoileLeve(true);
    });
    return () => fondu.stop();
    // `reduit` est lu à l'instant du fondu : le changer ensuite ne le rejoue pas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [premiereImage, voileEntree]);
  // Stable : la vue native ne doit recevoir aucune propriété nouvelle pour rien.
  const surPremiereImage = useCallback(() => {
    suivi.current?.image();
    setPremiereImage(true);
  }, []);

  /*
    « ALLER DANS » : UN VOILE, LA POSE DESSOUS, LE NOM DE LA PIÈCE — voir
    `FONDU_PIECE_MONTEE`. Le voile a la couleur du ciel de la visite, pas le
    noir d'un écran qui s'éteint ; le nom de la pièce d'arrivée reste une
    seconde. Avec « Réduire les animations » : une coupure franche.
  */
  const voilePiece = useRef(new Animated.Value(0)).current;
  const [nomDeLaPiece, setNomDeLaPiece] = useState<string | null>(null);
  const minuteurs = useRef<{ pose?: ReturnType<typeof setTimeout>; nom?: ReturnType<typeof setTimeout> }>({});
  const oublierLesMinuteurs = () => {
    if (minuteurs.current.pose) clearTimeout(minuteurs.current.pose);
    if (minuteurs.current.nom) clearTimeout(minuteurs.current.nom);
    minuteurs.current = {};
  };

  // Démonté en pleine marche : la boucle s'arrête avec l'écran.
  useEffect(
    () => () => {
      arreterTout();
      oublierLesMinuteurs();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  // Refermée pendant un fondu : rien ne doit se poser, ni s'afficher, après.
  useEffect(() => {
    if (visible) return;
    oublierLesMinuteurs();
    voilePiece.stopAnimation();
    voilePiece.setValue(0);
    setNomDeLaPiece(null);
  }, [visible, voilePiece]);

  /*
    ALLER DANS UNE PIÈCE, D'UN APPUI — correctif de l'audit : on ne
    choisissait pas la pièce de départ. Le visiteur s'y pose comme à
    l'entrée : au cœur de la pièce, face à sa profondeur.
  */
  const allerDans = (roomId: string, nom: string) => {
    const d = arriverDans(roomId);
    if (!d) return;
    haptic('leger');
    arreterTout();
    oublierLesMinuteurs();
    voilePiece.stopAnimation();
    const arriver = () => {
      // Un pouce posé pendant le voile est oublié : la pose repart d'ici.
      arreterTout();
      pose.current = { x: d.at.x, z: d.at.z, lacet: Math.PI / 2 - d.yaw, tangage: d.tangage };
      setVue({ ...pose.current });
      poserCarte({ ...pose.current });
      setEntree({ ...pose.current });
      setSecours(null);
      /*
        LA VUE NATIVE SUIT AUSSI — enquête de la visite : revenir dans la
        pièce d'entrée redonnait les mêmes nombres de caméra, que React ne
        renvoie pas ; la vue restait là où l'on avait marché, pendant que le
        voile et la mini-carte annonçaient l'arrivée. On la pose ici.
      */
      publier(true);
      setNomDeLaPiece(nom);
      minuteurs.current.nom = setTimeout(() => setNomDeLaPiece(null), DUREE_NOM_DE_PIECE);
    };
    if (reduit) {
      voilePiece.setValue(0);
      arriver();
      return;
    }
    Animated.timing(voilePiece, { toValue: 1, duration: FONDU_PIECE_MONTEE, useNativeDriver: true }).start();
    minuteurs.current.pose = setTimeout(() => {
      minuteurs.current.pose = undefined;
      arriver();
      Animated.timing(voilePiece, { toValue: 0, duration: FONDU_PIECE_DESCENTE, useNativeDriver: true }).start();
    }, FONDU_PIECE_MONTEE);
  };
  /** La pièce où l'on est, sur la mini-carte : son contour, ou rien. */
  const contourIci = useMemo(
    () => partiesDesPieces.find((p) => p.roomId === pieceIci)?.surface?.pts ?? null,
    [partiesDesPieces, pieceIci],
  );

  /*
    UN SEUL GESTE POUR LES DEUX POUCES.

    Relevé du patron : « on ne peut pas se déplacer et tourner en même
    temps ». Une seule vue reçoit tous les doigts et les départage — par
    leur identifiant, et par la moitié de l'écran où ils se posent : à
    gauche on marche, à droite on regarde. Deux doigts, deux rôles.

    ET PLUS DE MANETTE À L'ÉCRAN — relevé du patron : « enlève l'affichage
    des joysticks au clic ». Elle naissait sous le pouce, un anneau et un
    bouton par-dessus la vue ; le pouce posé sait déjà où il est. La manette
    est toujours là — elle part de là où le pouce se pose —, elle ne se
    dessine plus. Un léger choc à la pose dit qu'elle a pris.
  */
  type Touche = { identifier: number | string; pageX: number; pageY: number };
  const touchesDe = (e: GestureResponderEvent) =>
    (e.nativeEvent.touches ?? []) as Touche[];
  /*
    SEULS LES DOIGTS QUI ONT BOUGÉ — relevé du patron : « le déplacement se
    coupe lorsqu'on change en même temps la vue dans la visite ». Quand seul
    le pouce du regard bouge, iOS peut redonner celui de la marche à sa
    position d'arrivée dans la liste complète (`touches`) : un doigt ne se met
    à jour que par les événements qui le concernent (`changedTouches`).
  */
  const changesDe = (e: GestureResponderEvent) =>
    ((e.nativeEvent.changedTouches as Touche[] | undefined) ?? touchesDe(e)) as Touche[];
  const accueillir = (e: GestureResponderEvent) => {
    for (const t of changesDe(e)) {
      const id = Number(t.identifier);
      if (doigts.current.has(id)) continue;
      const roles = new Set([...doigts.current.values()].map((d) => d.role));
      const aGauche = t.pageX < largeur / 2;
      const voulu: Doigt['role'] = aGauche ? 'marche' : 'regard';
      const autre: Doigt['role'] = aGauche ? 'regard' : 'marche';
      // Le rôle de sa moitié d'écran, sinon l'autre s'il est libre.
      const role = !roles.has(voulu) ? voulu : !roles.has(autre) ? autre : null;
      if (!role) continue;
      doigts.current.set(id, { role, x0: t.pageX, y0: t.pageY, x: t.pageX, y: t.pageY });
      if (role === 'marche') haptic('leger');
      demarrer();
    }
  };
  const suivre = (e: GestureResponderEvent) => {
    for (const t of changesDe(e)) {
      const d = doigts.current.get(Number(t.identifier));
      if (!d) continue;
      if (d.role === 'marche') {
        let dx = t.pageX - d.x0;
        let dy = t.pageY - d.y0;
        const dist = Math.hypot(dx, dy);
        if (dist > RAYON_MANETTE) {
          dx = (dx / dist) * RAYON_MANETTE;
          dy = (dy / dist) * RAYON_MANETTE;
        }
        const vx = dx / RAYON_MANETTE;
        const vy = dy / RAYON_MANETTE;
        const force = Math.hypot(vx, vy);
        if (force < ZONE_MORTE) manette.current = { x: 0, y: 0 };
        else {
          const k = (force - ZONE_MORTE) / (1 - ZONE_MORTE) / force;
          manette.current = { x: vx * k, y: vy * k };
          if (!aBouge) setABouge(true);
        }
      } else {
        const ddx = t.pageX - d.x;
        const ddy = t.pageY - d.y;
        if (ddx !== 0 || ddy !== 0) {
          // Glisser vers la droite tourne vers la droite — c'est-à-dire
          // vers −x quand on regarde +z : le lacet DÉCROÎT (voir `povBase`).
          // Le regard s'applique tout de suite ; la boucle le montre à
          // l'image suivante.
          const p = pose.current;
          pose.current = {
            ...p,
            lacet: p.lacet - ddx * SENSIBILITE,
            tangage: Math.max(-TANGAGE_MAX, Math.min(TANGAGE_MAX, p.tangage - ddy * SENSIBILITE)),
          };
          regardBouge.current = true;
          if (!aBouge) setABouge(true);
        }
      }
      d.x = t.pageX;
      d.y = t.pageY;
    }
    demarrer();
  };
  const lacher = (e: GestureResponderEvent) => {
    // Les doigts LEVÉS sont ceux de l'événement ; à défaut, ceux qui ne sont
    // plus posés.
    const changes = e.nativeEvent.changedTouches as Touche[] | undefined;
    const vivants = new Set(touchesDe(e).map((t) => Number(t.identifier)));
    const leves = changes
      ? new Set(changes.map((t) => Number(t.identifier)))
      : new Set([...doigts.current.keys()].filter((id) => !vivants.has(id)));
    for (const id of [...doigts.current.keys()]) {
      if (!leves.has(id)) continue;
      const d = doigts.current.get(id)!;
      doigts.current.delete(id);
      if (d.role === 'marche') manette.current = { x: 0, y: 0 };
    }
  };
  /*
    LA FIN DU GESTE N'EST PAS LA FIN DES DOIGTS — relevé du patron : « un
    déplacement se coupe lorsqu'on tourne en même temps puis qu'on lâche que
    la partie du regard ; ils doivent fonctionner indépendamment ».

    React Native peut déclarer le geste fini (`onResponderRelease`, ou un
    `Terminate`) alors qu'un pouce est encore posé : avec la nouvelle
    architecture, lever un doigt sur deux suffit parfois. On remettait alors
    TOUT à zéro — la manette au centre, les doigts oubliés —, et au mouvement
    suivant le pouce de la marche était réaccueilli comme un doigt neuf, sa
    manette repartant de là où il se trouvait : la marche tombait à zéro.

    On ne lâche donc que les doigts que l'événement ne compte plus parmi les
    posés. Ceux qui restent gardent leur rôle et leur point de départ ; leur
    prochain mouvement redonne la main à la vue, et leur levée se lit par
    `onTouchEnd`, qui arrive même quand la vue n'a plus la main.
  */
  const toutLacher = (e?: GestureResponderEvent) => {
    const poses = new Set(e ? touchesDe(e).map((t) => Number(t.identifier)) : []);
    if ([...doigts.current.keys()].some((id) => poses.has(id))) {
      for (const id of [...doigts.current.keys()]) {
        if (poses.has(id)) continue;
        const d = doigts.current.get(id)!;
        doigts.current.delete(id);
        if (d.role === 'marche') manette.current = { x: 0, y: 0 };
      }
      demarrer();
      return;
    }
    // Plus aucun doigt : ce qu'on regarde se montre tout de suite ; l'élan
    // retombe, et la boucle s'arrête d'elle-même.
    doigts.current.clear();
    manette.current = { x: 0, y: 0 };
    publier(true);
    demarrer();
  };

  /*
    LA PHOTO DE LA VISITE — revue « découvreurs » : « impossible de faire une
    photo pendant la visite ». Un rond en bas, et la mécanique de l'image du
    plan (`usePriseDeVue`) : ce qu'on regarde, en pleine définition, le logo
    sur l'image gratuite, et le partage.

    LA VUE NATIVE NE SE PHOTOGRAPHIE PAS : SceneKit dessine en Metal, que
    `captureRef` rend noir. Le temps de la capture, la vue en JavaScript —
    celle du banc d'essai, à la même pose exacte — se pose par-dessus, sur un
    fond opaque ; la vue native reste montée dessous, et ne reconvertit rien.
  */
  const estPro = useImageSansLogo();
  const { capturant, prete, prendre } = usePriseDeVue();
  const vueCapturee = useRef<View>(null);
  const [posePhoto, setPosePhoto] = useState<Pose | null>(null);
  const photographier = () => {
    if (capturant) return;
    arreterTout();
    setPosePhoto({ ...pose.current });
    // L'écran entier, tel qu'on le voit — en haute définition (voir `tailleDeCapture`).
    prendre(vueCapturee, 'carre', () => ({ w: largeur, h: hauteur }));
  };
  useEffect(() => {
    if (!capturant) setPosePhoto(null);
  }, [capturant]);
  // « Image prête » se DIT aussi : `accessibilityLiveRegion` est muet sur iOS.
  useEffect(() => {
    if (prete && !capturant) annoncer('Image prête');
  }, [prete, capturant]);

  /*
    LA PIÈCE OÙ L'ON EST RESTE DANS LA COLONNE — quand elle défile (plus de
    quatre pièces ; l'app est en portrait seulement, et même un SE garde
    ses quatre boutons et demi sous les 42 % d'écran), elle suit
    le visiteur : à
    chaque changement de pièce, la colonne glisse juste ce qu'il faut pour
    que le bouton teinté soit visible.
  */
  const colonne = useRef<ScrollView>(null);
  const hautsDesPieces = useRef(new Map<string, number>());
  const decalageColonne = useRef(0);
  const defilement = useRef(new Animated.Value(0)).current;
  const suivreLaColonne = useRef(
    Animated.event([{ nativeEvent: { contentOffset: { y: defilement } } }], {
      useNativeDriver: true,
      listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        decalageColonne.current = e.nativeEvent.contentOffset.y;
      },
    }),
  ).current;
  const hauteurColonne = hauteurColonnePieces(hauteur);
  useEffect(() => {
    if (!pieceIci) return;
    const y = hautsDesPieces.current.get(pieceIci);
    if (y == null) return;
    const haut = decalageColonne.current;
    let vers: number | null = null;
    if (y - PIECE_DEBORD < haut) vers = y - PIECE_DEBORD;
    else if (y + PIECE_H + PIECE_DEBORD > haut + hauteurColonne) vers = y + PIECE_H + PIECE_DEBORD - hauteurColonne;
    if (vers != null) colonne.current?.scrollTo?.({ y: Math.max(0, vers), animated: !reduit });
  }, [pieceIci, hauteurColonne, reduit]);
  const cameraPhoto = useMemo(
    () => (posePhoto ? cameraDe(posePhoto) : null),
    [posePhoto, ouverture], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // La vue en JavaScript (sans natif) : sa caméra suit l'état.
  const camera = useMemo(() => cameraDe(vue), [vue, ouverture]); // eslint-disable-line react-hooks/exhaustive-deps
  // La vue native : la caméra d'entrée, puis la régie à chaque image.
  const cameraPlate = useMemo(
    () => secours ?? cameraNative(cameraDe(entree)),
    [secours, entree, ouverture], // eslint-disable-line react-hooks/exhaustive-deps
  );

  return (
    <Modal
      visible={visible}
      animationType="fade"
      presentationStyle="fullScreen"
      onRequestClose={onClose}>
      {/* Le « Z » à deux doigts de VoiceOver quitte la visite, comme
          le bouton du haut. */}
      <View
        style={styles.fond}
        onAccessibilityEscape={() => {
          arreterTout();
          onClose();
        }}>
        {/* La 3D, à hauteur d'œil. Elle ne prend aucun doigt : les deux
            pouces sont pour la manette et le regard. */}
        <View ref={vueCapturee} collapsable={false} style={StyleSheet.absoluteFill} pointerEvents="none">
          {vueNativeMontee && RoomScanVisite && maille && (
            <RoomScanVisite
              style={StyleSheet.absoluteFill}
              maillage={maille.maillage}
              aretes={maille.aretes}
              sols={maille.sols}
              textures={maille.textures}
              texturees={maille.texturees}
              meubles={maille.meubles}
              baies={maille.baies}
              foyers={maille.foyers}
              emprises={maille.emprises}
              jardin={maille.jardin}
              // Sans une lampe, le soir serait noir : on garde le jour.
              soir={soir && maille.foyers.length > 0}
              camera={cameraPlate}
              cle={cle}
              fond={fond}
              onPremiereImage={surPremiereImage}
            />
          )}
          {/* Sans le natif (banc d'essai), la vue en JavaScript tient lieu. */}
          {visible && walls.length > 0 && !(RoomScanVisite && maille) && (
            <Iso3DView
              pov={camera}
              enMarche={!!vue.geste}
              showMeasures={false}
              showNorth={false}
            />
          )}
          {/* La photo : le rendu que la capture sait lire, à la pose exacte. */}
          {capturant && cameraPhoto && walls.length > 0 && (
            <View testID="photo-de-secours" style={[StyleSheet.absoluteFill, { backgroundColor: fond }]}>
              <Iso3DView pov={cameraPhoto} gpu={false} showMeasures={false} showNorth={false} />
            </View>
          )}
          {capturant && !estPro && (
            <View style={styles.logoPhoto} testID="logo-photo-visite">
              <Image source={require('../assets/echoplan.png')} style={styles.logoPhotoImage} resizeMode="contain" />
            </View>
          )}
        </View>

        {/* L'entrée : le ciel de la visite, et ce qui se prépare dessous. */}
        {visitePrevue && !voileLeve && (
          <Animated.View
            testID="voile-entree"
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.voileEntree, { backgroundColor: fond, opacity: voileEntree }]}>
            {!premiereImage && (
              <>
                <LogementQuiVient
                  murs={walls}
                  ouvertures={openings}
                  pieces={contoursDesPieces}
                  commencee={carteLibre}
                  reduit={reduit}
                  teinte={teinte}
                />
                <Text style={styles.voileTexte}>{tropLong ? PLUS_LONG_QUE_PREVU : 'Préparation de la visite…'}</Text>
              </>
            )}
          </Animated.View>
        )}
        {/* « Aller dans » : le voile du changement de pièce, transparent au repos. */}
        <Animated.View
          testID="voile-piece"
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: fond, opacity: voilePiece }]}
        />
        {nomDeLaPiece && (
          <View style={styles.nomDePiece} pointerEvents="none" testID="nom-de-la-piece">
            <Text style={styles.nomDePieceTexte} numberOfLines={1}>
              {nomDeLaPiece}
            </Text>
          </View>
        )}

        {/* Les deux pouces, une seule vue : voir « UN SEUL GESTE ». */}
        {arrivee && (
        <View
          style={StyleSheet.absoluteFill}
          accessible
          accessibilityLabel="Marcher et regarder"
          accessibilityHint="Pouce gauche pour marcher, pouce droit pour regarder"
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={accueillir}
          onResponderStart={accueillir}
          onResponderMove={(e) => {
            accueillir(e);
            suivre(e);
          }}
          onResponderEnd={lacher}
          onResponderRelease={toutLacher}
          onResponderTerminate={toutLacher}
          /* Un pouce levé alors que la vue n'a plus la main (voir
             `toutLacher`) : ces événements-là arrivent toujours. Lâcher deux
             fois le même doigt ne fait rien : il n'est plus suivi. */
          onTouchEnd={lacher}
          onTouchCancel={lacher}
        />
        )}

        {/*
          AVANT LE PREMIER PAS : DEUX REPÈRES, NETS — qui disent qu'on peut
          marcher et tourner. Ils s'effacent avec la consigne, au premier
          mouvement : ensuite, la vue est toute à la visite.
        */}
        {arrivee && !aBouge && (
          <Animated.View style={[StyleSheet.absoluteFill, avecLImage]} pointerEvents="none">
            <View
              style={[styles.repere, styles.repereGauche, { bottom: marges.bottom + 34 }]}
              pointerEvents="none">
              <View style={styles.repereRond}>
                <Svg width={22} height={22} viewBox="0 0 24 24">
                  <Path d={SOLAIRES.marcher} fill={teinte.blue} fillRule="evenodd" />
                </Svg>
              </View>
            </View>
            <View
              style={[styles.repere, styles.repereDroit, { bottom: marges.bottom + 34 }]}
              pointerEvents="none">
              <View style={styles.repereRond}>
                <Svg width={22} height={22} viewBox="0 0 24 24">
                  <Path d={SOLAIRES.pivoter} fill={teinte.blue} fillRule="evenodd" />
                </Svg>
              </View>
            </View>
          </Animated.View>
        )}

        <View style={[styles.haut, { top: marges.top + 8 }]} pointerEvents="box-none">
          {/*
            PAS DE CARTE SANS MUR — relevé « bug-3d » : sur un niveau sans
            mur, le cadre de la mini-carte naissait d'un minimum sans valeur
            (Infinity), et tout son dessin tombait en NaN. Une vue vide tient
            sa place : le retour reste à droite.
          */}
          {walls.length > 0 && arrivee ? (
            <Animated.View style={avecLImage}>
            <MiniCarte
              murs={walls}
              ouvertures={openings}
              pieceIci={contourIci}
              source={sourceCarte}
              styles={styles}
              teinte={teinte}
            />
            </Animated.View>
          ) : (
            <View />
          )}
          {/*
            LE RETOUR EST SA PILULE — relevé du patron : « le bouton quitter
            est mal fait, le bouton plus petit que le texte ». Le mot vivait
            dans une vue native de verre, posée dans le bouton : sa taille ne
            suivait pas celle du texte. Le bouton porte maintenant lui-même
            son fond, sa hauteur et son rembourrage : ce qu'on voit est ce
            qu'on touche, et le mot ne peut plus en sortir.
          */}
          <View style={styles.hautDroite} pointerEvents="box-none">
          <Presse
            accessibilityRole="button"
            accessibilityLabel={versLaMaquette ? 'Retour' : 'Retour au plan'}
            accessibilityHint="Quitte la visite"
            style={styles.terminer}
            hitSlop={10}
            onPress={() => {
              arreterTout();
              onClose();
            }}>
            {/* « Terminer » inquiétait : « est-ce que ça ferme tout ? » (patron, 31/12). */}
            <Text style={styles.terminerTexte} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE}>
              {versLaMaquette ? 'Retour' : 'Retour au plan'}
            </Text>
          </Presse>
          </View>
        </View>

        {/*
          LES PIÈCES, EN MARGE — relevé du patron : « réduis les boutons de
          pièces et place-les plus intelligemment en gênant moins la visite,
          et donne une couleur à celui de la pièce où l'on se trouve ». Une
          rangée de grosses pilules barrait le haut de la vue, en plein
          regard. Elles se rangent en colonne, petites et voilées, sous
          le retour, contre le bord droit : le regard passe au milieu.
          Celle de la pièce où l'on est se teinte, et suit le visiteur.
        */}
        {arrivee && piecesNommees.length > 1 && (
          <Animated.ScrollView
            ref={colonne}
            testID="pieces-de-la-visite"
            style={[styles.pieces, { top: marges.top + 58, maxHeight: hauteurColonne }, avecLImage]}
            contentContainerStyle={styles.piecesFond}
            scrollEventThrottle={16}
            onScroll={suivreLaColonne}>
            {piecesNommees.map((p, i) => {
              const ici = p.id === pieceIci;
              return (
                <Animated.View
                  key={p.id}
                  onLayout={(e) => hautsDesPieces.current.set(p.id, e.nativeEvent.layout.y)}
                  style={{ opacity: defilement.interpolate({ ...fonduDePiece(i, hauteurColonne), extrapolate: 'clamp' }) }}>
                <Presse
                  accessibilityRole="button"
                  accessibilityLabel={`Aller dans : ${p.nom}`}
                  accessibilityState={{ selected: ici }}
                  hitSlop={{ top: PIECE_DEBORD, bottom: PIECE_DEBORD, left: 8, right: 8 }}
                  unstable_pressDelay={DELAI_EN_LISTE}
                  style={[styles.piece, ici && styles.pieceIci]}
                  onPress={() => allerDans(p.id, p.nom)}>
                  <Text style={[styles.pieceTexte, ici && styles.pieceTexteIci]} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_TITRE}>
                    {p.nom}
                  </Text>
                </Presse>
                </Animated.View>
              );
            })}
          </Animated.ScrollView>
        )}

        {/*
          LA CONSIGNE, TANT QU'ON N'A PAS BOUGÉ — et pas une seconde de plus.
          Le geste est celui de tous les jeux mobiles ; une phrase suffit à le
          rappeler, et elle s'efface dès le premier pas.
        */}
        {arrivee && !aBouge && (
          <Animated.View style={[styles.consigne, { bottom: marges.bottom + 118 }, avecLImage]} pointerEvents="none">
            <Text style={styles.consigneTexte}>Pouce gauche : marcher · droit : regarder</Text>
          </Animated.View>
        )}

        {/*
          L'APPAREIL PHOTO — rond, discret, au milieu du bas : entre les deux
          pouces, là où aucun ne se pose. Il quitte l'écran le temps de la
          photo (il n'est pas dans l'image, qui ne porte que la 3D).
        */}
        {arrivee && !capturant && (
          <Presse
            accessibilityRole="button"
            accessibilityLabel="Prendre une photo de la visite"
            accessibilityHint="Capture la vue et ouvre le partage"
            hitSlop={8}
            style={[styles.photo, { bottom: marges.bottom + 30 }]}
            onPress={photographier}>
            <Svg width={22} height={22} viewBox="0 0 24 24">
              <Path d={SOLAIRES.image} fill={teinte.ink} fillRule="evenodd" />
            </Svg>
          </Presse>
        )}
        {prete && !capturant && (
          <View
            style={[styles.prete, { bottom: marges.bottom + 92 }]}
            pointerEvents="none"
            testID="image-prete"
            accessibilityLiveRegion="polite">
            <Text style={styles.preteTexte}>Image prête</Text>
          </View>
        )}
        {/* Une capture qui échoue le dit DANS la visite, pas sous elle. */}
        <AlerteHote imbrique actif={visible} />
      </View>
    </Modal>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    fond: { flex: 1, backgroundColor: c.bg },
    haut: {
      position: 'absolute',
      left: 14,
      right: 14,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
    },
    carte: {
      width: 112,
      height: 112,
      borderRadius: radius.lg,
      backgroundColor: c.surface,
      ...ombreBouton,
    },
    terminer: {
      height: 40,
      paddingHorizontal: 18,
      borderRadius: 20,
      backgroundColor: c.surface,
      alignItems: 'center',
      justifyContent: 'center',
      ...ombreBouton,
    },
    terminerTexte: { color: c.bleuTexte, fontSize: 16, fontWeight: '600' },
    hautDroite: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    /* Une colonne contre le bord droit : sa hauteur, voir `hauteurColonnePieces`.
       Le débord du haut et du bas tient dans la colonne (rembourrage). */
    pieces: { position: 'absolute', right: 14, maxWidth: 150 },
    piecesFond: { alignItems: 'flex-end', gap: PIECE_ECART, paddingVertical: PIECE_DEBORD },
    piece: {
      height: PIECE_H,
      paddingHorizontal: 12,
      // Celle de la colonne : un nom trop long finit par « … », au lieu de perdre son début.
      maxWidth: 150,
      borderRadius: PIECE_H / 2,
      backgroundColor: c.surfaceVoile,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pieceIci: { backgroundColor: c.blue },
    pieceTexte: { color: c.ink, fontSize: 12, fontWeight: '600' },
    // Blanc en sombre aussi : la surface y est presque noire, sur le bleu.
    pieceTexteIci: { color: '#FFFFFF' },
    photo: {
      position: 'absolute',
      alignSelf: 'center',
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: c.surfaceVoile,
      alignItems: 'center',
      justifyContent: 'center',
      ...ombreBouton,
    },
    prete: {
      position: 'absolute',
      alignSelf: 'center',
      paddingHorizontal: 14,
      height: 32,
      borderRadius: 16,
      backgroundColor: c.surface,
      justifyContent: 'center',
      ...ombreBouton,
    },
    preteTexte: { color: c.ink, fontSize: 14, fontWeight: '700' },
    logoPhoto: {
      position: 'absolute',
      bottom: 24,
      right: 16,
      backgroundColor: 'rgba(255,255,255,0.88)',
      borderRadius: 9,
      paddingHorizontal: 9,
      paddingVertical: 5,
    },
    logoPhotoImage: { width: 92, height: 59, opacity: 0.85 },
    consigne: {
      position: 'absolute',
      left: 24,
      right: 24,
      alignItems: 'center',
    },
    consigneTexte: {
      color: c.ink,
      fontSize: 14,
      fontWeight: '600',
      textAlign: 'center',
      backgroundColor: c.surfaceVoile,
      overflow: 'hidden',
      borderRadius: radius.pill,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    /*
      LES REPÈRES DISENT UN GESTE, PAS UN BOUTON — revue « 3D / visite » :
      deux ronds blancs ombrés de 52 points, identiques au bouton photo du
      milieu ; on s'attendait à pouvoir les toucher. Ils deviennent une
      indication : un contour fin, un fond à peine teinté, sans ombre, un
      peu plus petits. Seule la photo garde l'allure d'un bouton.

      EN SOMBRE, LE FOND DE LA PHOTO : la maquette reste claire, et le bleu
      nuit à demi transparent y donnait un gris où le dessin s'effaçait.
    */
    repere: { position: 'absolute' },
    repereGauche: { left: 30 },
    repereDroit: { right: 30 },
    repereRond: {
      width: 44,
      height: 44,
      borderRadius: 22,
      borderWidth: 1.5,
      borderColor: c.blue,
      backgroundColor: estSombre(c) ? c.surfaceVoile : `${c.blueSoft}8C`,
      alignItems: 'center',
      justifyContent: 'center',
    },
    voileEntree: { alignItems: 'center', justifyContent: 'center', gap: 20 },
    // Le ciel du voile est clair dans les deux thèmes : l'encre aussi est la même.
    voileTexte: { color: light.ink, fontSize: 15, fontWeight: '600', textAlign: 'center', maxWidth: 280 },
    nomDePiece: {
      position: 'absolute',
      top: '42%',
      alignSelf: 'center',
      paddingHorizontal: 16,
      height: 36,
      borderRadius: 18,
      backgroundColor: c.surfaceVoile,
      justifyContent: 'center',
    },
    nomDePieceTexte: { color: c.ink, fontSize: 16, fontWeight: '700' },
  }),
);
