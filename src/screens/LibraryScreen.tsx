import React, { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BackChevron } from '../components/BackChevron';
import { RetourGlisse } from '../components/RetourGlisse';
import { GlisserPourSupprimer } from '../components/GlisserPourSupprimer';
import { BandeauAnnuler, useSuppressionDifferee } from '../components/BandeauAnnuler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { etatDAttente, rangerLeTravail, useMaintenant } from '../ui/miseDeCote';
import {
  Animated,
  Easing,
  FlatList,
  PanResponder,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Text } from '../components/Texte';
import Svg, { G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { PLAFOND_TITRE } from '../components/EnTetePage';
import { ombreBouton, ombreAction, PLAFOND_BARRE, radius, shadowCard, themedStyles, useTheme, type Palette } from '../theme';
import { bounds, niveauDe, roomParts, totalArea, WALL_T } from '../geometry/floorplan';
import { surfacesHabitables } from '../geometry/habitable';
import { rangeesDuTableau } from '../geometry/listedulogement';
import {
  checkElectrical,
  estUnManque,
  fixturePlacement,
  logementEntier,
  plansDeTravailParMur,
  roomInputsOf,
  roomsInAlert,
  volumesDesAppareils,
  wallToRooms,
} from '../geometry/nfc15100';
import { useAccountStore } from '../store/accountStore';
import { annoncer } from '../ui/annoncer';
import { astuce } from '../ui/astuce';
import { sansPerdreLeReleve } from '../ui/releveInterrompu';
import { correspondAuPlan } from '../ui/recherchePlans';
import { nomDonneParLApp, nomEnClair } from '../ui/nomDuPlan';
import { solDeLaPiece } from '../ui/teintesDesPieces';
import {
  NOM_PLAN_MAX,
  brutDuPlanIllisible,
  horsCorbeille,
  niveauDeDepart,
  useScanStore,
  type SavedScan,
  type ScanFolder,
} from '../store/scanStore';
import { COURRIEL_SUPPORT, envoyerUnDiagnostic, infosDeLApp } from '../native/support';
import { haptic } from '../ui/haptic';
import { dureeDuMouvement, reduireLesAnimations } from '../ui/useReduceMotion';
import { alerte } from '../ui/alerte';
import { estEquipe } from '../geometry/origineDesLampes';
import { useModeElec } from '../store/usage';
import {
  ActionSheet,
  PromptSheet,
  type ActionData,
  type PromptData,
} from '../components/Sheet';
import { IconeAccueil } from '../components/IconeAccueil';
import { MoreDots } from '../components/MoreDots';
import { pluriel, resumeDuScan } from '../ui/mots';
import { CloseCross } from '../components/CloseCross';
import { DELAI_EN_LISTE, Presse } from '../components/Presse';

/**
 * Le dessin de l'état vide.
 *
 * Un écran vide qui n'affiche que du texte se lit comme une panne. Le même
 * écran avec un croquis se lit comme une invitation — et celui-ci n'est pas
 * un décor : c'est un plan au trait, exactement ce que l'app produira, posé
 * dans les teintes du thème pour ne pas jurer en mode sombre.
 */
function EmptyPlanArt({ c }: { c: Palette }) {
  return (
    <Svg width={132} height={104} viewBox="0 0 132 104">
      {/* La feuille */}
      <Path
        d="M14 12 h104 a4 4 0 0 1 4 4 v72 a4 4 0 0 1 -4 4 H14 a4 4 0 0 1 -4 -4 V16 a4 4 0 0 1 4 -4 z"
        fill={c.surfaceSunken}
        stroke={c.line}
        strokeWidth={1.5}
      />
      {/* Deux pièces et leur cloison, la porte laissée ouverte */}
      <Path
        d="M26 28 h80 v48 H26 z M74 28 v20 M74 60 v16"
        fill="none"
        stroke={c.lineStrong}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
      {/* La cote extérieure, tirets compris : la signature du document */}
      <Line x1={26} y1={86} x2={106} y2={86} stroke={c.inkFaint} strokeWidth={1.2} />
      <Line x1={26} y1={83} x2={26} y2={89} stroke={c.inkFaint} strokeWidth={1.2} />
      <Line x1={106} y1={83} x2={106} y2={89} stroke={c.inkFaint} strokeWidth={1.2} />
      {/* Un appareil posé sur un mur, en bleu : l'app, c'est ça */}
      <Path d="M46 24 v8" stroke={c.blue} strokeWidth={3} strokeLinecap="round" />
      <Path
        d="M46 20 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0"
        fill={c.blue}
        opacity={0.9}
      />
    </Svg>
  );
}

const two = (n: number) => String(n).padStart(2, '0');
function formatDate(ts: number): string {
  const d = new Date(ts);
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()} · ${two(
    d.getHours(),
  )}h${two(d.getMinutes())}`;
}

/**
 * LE DÉCOUPAGE D'UN RELEVÉ, CALCULÉ UNE FOIS.
 *
 * Chaque ligne de la liste redessine le plan en vignette et énumère ses
 * pièces sous son nom : deux appels à `roomParts()` — le découpage du
 * logement, contour de chaque pièce compris — PAR LIGNE ET PAR RENDU. À
 * trente relevés, cela faisait soixante découpages de plan à chaque lettre
 * tapée dans la recherche, à chaque appui, à chaque ouverture de menu.
 *
 * Or un scan enregistré est immuable : le retoucher en produit un autre
 * objet. Sa RÉFÉRENCE est donc une clé de cache exacte — pas une
 * approximation qu'il faudrait invalider à la main —, et une `WeakMap`
 * laisse partir l'entrée avec le scan qu'on supprime.
 */
const decoupages = new WeakMap<
  SavedScan,
  { parts: ReturnType<typeof roomParts>; details: string }
>();

function decoupageDe(item: SavedScan) {
  const vu = decoupages.get(item);
  if (vu) return vu;
  const parts = roomParts(item.walls, item.rooms);
  const calcule = { parts, details: ligneDetails(item, parts) };
  decoupages.set(item, calcule);
  return calcule;
}

/**
 * CE QUE VOICEOVER DIT D'UNE LIGNE — revue d'accessibilité.
 *
 * La ligne se réduisait à « Ouvrir Salon » : ni le client, ni l'adresse, ni
 * la date, ni l'état « non enregistré » n'étaient lus (le libellé posé sur
 * le texte intérieur est ignoré : c'est la ligne, l'élément accessible).
 * Deux « Salon » de deux clients ne se distinguaient pas. Elle dit
 * maintenant ce qu'on voit, dans l'ordre où on le lit ; ce que fait l'appui
 * passe en indice (« Ouvre le plan »).
 */
export function libelleDeLigne(item: SavedScan, maintenant = Date.now()): string {
  const attente = etatDAttente(item, maintenant);
  return [
    nomEnClair(item.name),
    [item.client, item.address].filter(Boolean).join(', '),
    attente ? attente.texte : formatDate(item.updatedAt),
    decoupageDe(item).details,
  ]
    .filter(Boolean)
    .join(', ')
    .replace(/\s*·\s*/g, ', ');
}

/**
 * LES PIÈCES EN DÉFAUT D'UN SCAN, mémoïsées comme son découpage.
 *
 * La vignette les relançait à CHAQUE rendu de la liste — une frappe dans la
 * recherche, un menu ouvert, une minute qui passe : le contrôle complet de
 * la NF C 15-100, pour chaque plan. Le scan est immuable, sa référence suffit.
 */
const alertesDesScans = new WeakMap<SavedScan, Set<string>>();

export function alertesDe(scan: SavedScan, parts: ReturnType<typeof roomParts>): Set<string> {
  const vu = alertesDesScans.get(scan);
  if (vu) return vu;
  let out = new Set<string>();
  try {
    const inputs = roomInputsOf(scan.rooms, parts, scan.objects ?? []);
    const fx = scan.fixtures ?? [];
    // Rien de posé, ou de simples lampes : la norme n'a encore rien à dire de ce plan.
    if (!estEquipe(scan)) return out;
    const placement = fixturePlacement(fx, scan.walls, inputs);
    /*
      LE ROUGE DIT UNE ERREUR, comme le bouclier du plan : des prises encore à
      poser peignaient tout le logement en rouge. En échange, ce qui est faux
      s'y voit vraiment : la prise dans la douche, l'appareil dans une baie.
    */
    out = roomsInAlert(
      checkElectrical(
        inputs,
        fx,
        wallToRooms(inputs),
        placement,
        volumesDesAppareils(scan.walls, scan.rooms, fx, placement, scan.objects ?? [], scan.ceiling ?? []),
        // Comme sur le plan : sans eux, un salon à cuisine ouverte sortait en
        // défaut (« 32 A hors cuisine »).
        plansDeTravailParMur(scan.walls, inputs, scan.objects ?? []),
        undefined,
        { walls: scan.walls, openings: scan.openings },
        // Comme sur le plan : un tableau se juge à ses rangées.
        { ...logementEntier(inputs, fx, scan.ceiling ?? []), rangees: rangeesDuTableau({ ...scan, fixtures: fx, ceiling: scan.ceiling ?? [] }) },
      )
        .filter((i) => !estUnManque(i))
        // Un défaut de pose nomme l'appareil, pas sa pièce.
        .map((i) => (i.roomId || !i.fixtureId ? i : { ...i, roomId: placement.get(i.fixtureId) })),
    );
  } catch {
    // Un plan illisible n'a pas de pièce en défaut à montrer.
  }
  alertesDesScans.set(scan, out);
  return out;
}

/** Ce qu'un plan raconte en une ligne : `src/ui/mots.ts` sait l'accorder. */
function ligneDetails(item: SavedScan, parts: ReturnType<typeof roomParts>): string {
  /*
    LE CHIFFRE DE L'EN-TÊTE DU PLAN, pas un voisin : l'habitable, pièce par
    pièce arrondie, niveau par niveau (69,31 ici, 69,32 une fois ouvert).
  */
  const niveaux = [...new Set(item.rooms.map(niveauDe))];
  const lus = niveaux.map((n) => {
    const pieces = item.rooms.filter((r) => niveauDe(r) === n);
    const partsN = niveaux.length < 2 ? parts : roomParts(item.walls.filter((w) => niveauDe(w) === n), pieces);
    const ids = new Set(pieces.map((r) => r.id));
    const hab = surfacesHabitables(pieces, partsN, (item.objects ?? []).filter((o) => niveaux.length < 2 || (!!o.roomId && ids.has(o.roomId))));
    const sol = totalArea(partsN);
    return hab.pieces.length ? { area: hab.total, exact: (sol?.exact ?? true) && hab.aVerifier === 0 } : sol;
  });
  const connues = lus.filter((s) => s !== null);
  const surface = connues.length ? { area: connues.reduce((a, s) => a + s.area, 0), exact: connues.every((s) => s.exact) } : totalArea(parts);
  return resumeDuScan({ pieces: parts.length, murs: item.walls.length, surface });
}

/**
 * Appui long au bout duquel un scan se décolle.
 *
 * Une seconde, c'était long : le doigt croit que rien ne se passe et repart.
 * Une demi-seconde suffit à distinguer l'appui long du simple appui.
 */
/**
 * LE TEMPS QU'ON LAISSE AU GESTE POUR SE DÉCLARER.
 *
 * Relevé du chantier : « les fichiers deviennent des bulles pour le
 * déplacement mais trop facilement, le temps de poser le doigt pour scroll
 * il se cible ». Une demi-seconde, c'est le délai d'un appui long
 * ordinaire ; sur une liste qui défile, c'est trop court — le doigt qui se
 * pose pour glisser n'a pas fini son mouvement que la bulle s'est levée.
 */
export const HOLD_MS = 700;

/** Au-delà, ce n'est plus une main posée : c'est un glissement. */
const BOUGE_MAX = 8;

/**
 * CE DOIGT PREND-IL ENCORE LE RELEVÉ ?
 *
 * Le compte à rebours démarrait au contact et RIEN ne l'arrêtait : la
 * `ScrollView` finit bien par annuler le toucher de ses enfants, mais trop
 * tard — la bulle était déjà en l'air. On surveille donc nous-mêmes : huit
 * points d'écart et l'on renonce. Moins, c'est le tremblement d'une main
 * posée ; plus, c'est une intention de faire défiler.
 */
export function prendLeRelevé(
  depart: { x: number; y: number },
  courant: { x: number; y: number },
): boolean {
  return Math.hypot(courant.x - depart.x, courant.y - depart.y) <= BOUGE_MAX;
}
/**
 * La clé de la zone « hors dossier » : l'en-tête, quand on est dedans.
 *
 * Pas la chaîne vide — c'est déjà, dans `byFolder`, la clé des scans qui ne
 * sont dans aucun dossier, et deux sens pour une même clé finissent toujours
 * par se croiser.
 */
const RACINE = '@racine';
/** La clé d'une ligne : l'identifiant de son plan. */
const cleDeLigne = (s: SavedScan) => s.id;
const THUMB_W = 78;
const THUMB_H = 62;

/**
 * L'aperçu du plan, redessiné à la volée.
 *
 * Pas une capture d'écran : le plan est une liste de murs, on le retrace en
 * quelques traits dans 54 px. Rien à stocker, rien à invalider — un scan
 * retouché montre son nouveau contour à l'ouverture suivante de la liste.
 */
/**
 * CE QUE LA VIGNETTE TIRE DU PLAN, CALCULÉ UNE FOIS — comme son découpage
 * (voir `decoupages`) : le niveau de départ, ses murs et ses baies, les
 * pièces de chaque mur, le cadre. Relevé « bug-fluidité » : tout se
 * recalculait à chaque rendu de chaque ligne.
 */
const vignettes = new WeakMap<
  SavedScan,
  {
    niveaux: number;
    parts: ReturnType<typeof roomParts>;
    murs: SavedScan['walls'];
    baies: SavedScan['openings'];
    roomsOfWall: Map<string, string[]>;
    b: ReturnType<typeof bounds>;
  }
>();

function vignetteDe(scan: SavedScan) {
  const vu = vignettes.get(scan);
  if (vu) return vu;
  /*
    UN SEUL NIVEAU, CELUI QUI S'OUVRE — revue « Hugo » : la vignette
    superposait le rez-de-chaussée et l'étage (« ChambreChambre 2 »). Elle
    montre le niveau de départ, et une pastille dit combien il y en a.
  */
  const n0 = niveauDeDepart(scan.walls);
  const niveaux = new Set(scan.walls.filter((w) => w.type === 'wall').map((w) => niveauDe(w))).size;
  const { parts: tousLesParts } = decoupageDe(scan);
  const parts = niveaux > 1 ? tousLesParts.filter((p) => p.walls.some((w) => niveauDe(w) === n0)) : tousLesParts;
  const murs = niveaux > 1 ? scan.walls.filter((w) => niveauDe(w) === n0) : scan.walls;
  const baies = niveaux > 1 ? scan.openings.filter((o) => niveauDe(o) === n0) : scan.openings;
  const roomsOfWall = new Map<string, string[]>();
  for (const r of scan.rooms) {
    for (const id of r.wallIds ?? []) {
      roomsOfWall.set(id, [...(roomsOfWall.get(id) ?? []), r.id]);
    }
  }
  // Le plan ENTIER, vu de dessus, redressé sur sa trame : une vignette de
  // travers ne ressemble pas au plan qu'on va ouvrir.
  const calcule = { niveaux, parts, murs, baies, roomsOfWall, b: bounds(murs) };
  vignettes.set(scan, calcule);
  return calcule;
}

/** Aucune alerte : le même ensemble vide à chaque rendu. */
const SANS_ALERTE: ReadonlySet<string> = new Set<string>();

/*
  EN `React.memo` — relevé « bug-fluidité » : la vignette se redessinait à
  chaque lettre tapée, à chaque minute, à chaque survol d'un dossier. Son
  plan est immuable : même plan, même palette, même dessin.
*/
export const PlanThumb = React.memo(function PlanThumb({ scan, c }: { scan: SavedScan; c: Palette }) {
  const { niveaux, parts, murs, baies, roomsOfWall, b } = vignetteDe(scan);
  const modeElec = useModeElec();
  // Les mêmes constats que sur le plan : une pièce en défaut sort en rouge
  // ici aussi, sinon la vignette raconterait autre chose que le plan.
  //
  // EN MODE ÉLECTRICITÉ SEULEMENT. Sans une prise posée, toutes les pièces
  // manquent à la NF C 15-100 : la vignette du salon de quelqu'un venu le
  // meubler sortait tout en rouge, pour une norme qu'il n'a jamais ouverte.
  const alertes = modeElec ? alertesDe(scan, parts) : SANS_ALERTE;
  const pad = 5;
  const w = Math.max(0.5, b.maxX - b.minX);
  const h = Math.max(0.5, b.maxZ - b.minZ);
  const k = Math.min((THUMB_W - pad * 2) / w, (THUMB_H - pad * 2) / h);
  const px = (x: number) =>
    pad + (x - b.minX) * k + (THUMB_W - pad * 2 - w * k) / 2;
  const py = (z: number) =>
    pad + (z - b.minZ) * k + (THUMB_H - pad * 2 - h * k) / 2;
  const epais = Math.max(1.6, WALL_T * k);
  return (
    <Svg width={THUMB_W} height={THUMB_H}>
      {parts.map((part) =>
        part.surface ? (
          <Polygon
            key={part.roomId}
            points={part.surface.pts.map((p) => `${px(p.x)},${py(p.z)}`).join(' ')}
            // La couleur du plan qu'on va ouvrir : on le reconnaît avant de lire son nom.
            fill={solDeLaPiece(scan.rooms.find((r) => r.id === part.roomId), c)}
          />
        ) : null,
      )}
      {murs.map((wall) => (
        <Line
          key={wall.id}
          x1={px(wall.a.x)}
          y1={py(wall.a.z)}
          x2={px(wall.b.x)}
          y2={py(wall.b.z)}
          stroke={
            (roomsOfWall.get(wall.id) ?? []).some((id) => alertes.has(id))
              ? '#8E1B1B'
              : c.ink
          }
          strokeWidth={epais}
          strokeLinecap="butt"
        />
      ))}
      {/* Les ouvertures percent le mur : c'est ce qui fait reconnaître un
          plan d'un coup d'œil. */}
      {baies.map((o) => (
        <Line
          key={o.id}
          x1={px(o.a.x)}
          y1={py(o.a.z)}
          x2={px(o.b.x)}
          y2={py(o.b.z)}
          stroke={o.type === 'window' ? c.sky : c.blue}
          strokeWidth={epais}
          strokeLinecap="butt"
        />
      ))}
      {niveaux > 1 && (
        <G>
          <Rect x={THUMB_W - 46} y={3} width={43} height={12} rx={6} fill={c.blue} />
          <SvgText x={THUMB_W - 24.5} y={11.6} fill="#FFFFFF" fontSize={7} fontWeight="700" textAnchor="middle">
            {`${niveaux} niveaux`}
          </SvgText>
        </G>
      )}
    </Svg>
  );
});

/**
 * LES DEUX TEINTES D'UN DOSSIER, selon qu'on le vise ou non.
 *
 * La façade passait au ciel quand le doigt la survolait — un cyan clair. Sur
 * fond blanc, la cible de dépôt se DILUAIT au moment précis où elle doit
 * s'affirmer : on lâchait sans être sûr d'avoir visé juste. Le survol fonce
 * donc les deux plans, et c'est la taille qui crie « c'est ici ».
 *
 * Exportée parce qu'un banc la vérifie : la façade doit trancher sur le dos
 * dans les deux états, sinon le dossier redevient une tache bleue.
 */
const assombrir = (hex: string, k: number) => {
  const brut = hex.replace('#', '');
  const canaux = [0, 2, 4].map((i) => parseInt(brut.slice(i, i + 2), 16));
  return `#${canaux
    .map((v) =>
      Math.round(v * (1 - k))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
};

export const teintesDossier = (vise: boolean, c: Palette) =>
  vise
    ? { back: assombrir(c.blueDark, 0.45), front: assombrir(c.blue, 0.32) }
    : { back: c.blueDark, front: c.blue };

/**
 * LA DURÉE DE LA CHUTE.
 *
 * 760 ms, c'était un clignement : on lâche le scan en regardant le doigt,
 * pas le dossier, et le mouvement était fini avant que l'œil arrive. Une
 * seconde et demie laisse le temps de le rattraper du coin de l'œil.
 */
export const CHUTE_MS = 1500;

/** Un groupe SVG qu'on peut animer : la façade pivote, la feuille tombe. */
const AnimatedG = Animated.createAnimatedComponent(G);

/**
 * LE DOSSIER QUI AVALE LE SCAN.
 *
 * Un scan lâché sur un dossier disparaissait de la liste : c'est juste, et
 * ça ne se voit pas. On ne sait pas s'il est RANGÉ ou PERDU — et sur un
 * dossier de chantier, le doute revient à rouvrir pour vérifier.
 *
 * Le dossier joue donc le geste : une feuille tombe entre le dos et la
 * façade, la façade se relève pour la laisser passer, puis se referme et le
 * dossier tressaute. C'est le même dessin qu'avant, à la même taille — on ne
 * change pas une icône que l'utilisateur a appris à viser —, simplement il
 * est fait de trois plans au lieu de deux.
 *
 * L'animation ne se déclenche PAS au survol : au survol, on hésite encore.
 * Elle part au dépôt, une fois, et dit ce qui vient de se passer.
 */
export function FolderGlyph({
  back,
  front,
  /** La feuille : 0 = rien, 1 = un tour d'animation à jouer. */
  chute,
  page,
}: {
  back: string;
  front: string;
  chute?: Animated.Value;
  page?: string;
}) {
  const t = chute ?? new Animated.Value(0);
  return (
    <Svg width={72} height={58} viewBox="0 0 72 58">
      {/* Le dos du dossier : il ne bouge jamais. */}
      <Path
        d="M3 12 a7 7 0 0 1 7 -7 h15.5 a5 5 0 0 1 3.9 1.9 l4.2 5.3 h31.4 a7 7 0 0 1 7 7 v31.8 a7 7 0 0 1 -7 7 H10 a7 7 0 0 1 -7 -7 z"
        fill={back}
      />
      {/*
        UNE LIASSE, PAS UNE FEUILLE.

        Une seule page tombait, et l'œil n'en voyait rien : le geste se fait
        au doigt, en regardant le scan qu'on lâche, pas le dossier. Trois
        feuilles s'engouffrent donc l'une après l'autre, DÉCALÉES d'un
        cinquième de l'animation chacune — c'est le décalage qui fait la
        liasse ; trois pages qui tombent ensemble ne feraient qu'une page
        épaisse.

        Elles ne partent pas du même point non plus : quelques pixels
        d'écart en abscisse, comme des feuilles mal alignées qu'on jette
        dans une chemise.
      */}
      {[0, 1, 2].map((i) => {
        const retard = i * 0.19;
        // Le fondu de la dernière feuille doit tenir DANS l'animation :
        // au-delà de 1, elle s'évanouit d'un coup à la fin du geste.
        const fin = Math.min(0.86, 0.5 + retard);
        return (
          <AnimatedG
            key={i}
            opacity={t.interpolate({
              inputRange: [retard, retard + 0.06, fin, fin + 0.14],
              outputRange: [0, 1, 1, 0],
              extrapolate: 'clamp',
            })}
            // La descente se pilote par un NOMBRE, pas par une chaîne de
            // transformation : interpoler « translate(0 -26) scale(1) » vers
            // « translate(0 12) » exige le même nombre de composants de part
            // et d'autre, et la moindre distraction fait tomber le rendu
            // entier.
            /*
              LA COURSE VISIBLE EST ÉTROITE — d'où son étirement.

              Une feuille n'est vue qu'entre le haut du dossier et le bord
              de la façade : dix-sept points. Elle part donc de plus haut et
              s'enfonce plus bas que le strict nécessaire, pour traverser
              cette fenêtre lentement plutôt que de la franchir en deux
              images.
            */
            y={t.interpolate({
              inputRange: [retard, retard + 0.46, 1],
              outputRange: [-32, 16, 16],
              extrapolate: 'clamp',
            })}>
            <Rect
              x={20 + (i - 1) * 4}
              y={12}
              width={32}
              height={26}
              rx={4}
              fill={page ?? '#FFFFFF'}
              stroke="rgba(11,13,18,0.12)"
              strokeWidth={1}
            />
            {/* Deux traits : c'est un document, pas une carte blanche. */}
            <Path
              d={`M${26 + (i - 1) * 4} 21 h20 M${26 + (i - 1) * 4} 27 h14`}
              stroke="rgba(11,13,18,0.25)"
              strokeWidth={2}
              strokeLinecap="round"
            />
          </AnimatedG>
        );
      })}
      {/* La façade : elle bascule sur son bord bas pour laisser entrer la
          feuille, puis se referme. */}
      <AnimatedG
        originX={36}
        originY={56}
        rotation={t.interpolate({
          inputRange: [0, 0.18, 0.55, 0.8, 1],
          outputRange: [0, -13, -13, 3, 0],
          extrapolate: 'clamp',
        })}>
        <Path
          d="M3 22 h66 v26.9 a7 7 0 0 1 -7 7 H10 a7 7 0 0 1 -7 -7 z"
          fill={front}
        />
      </AnimatedG>
    </Svg>
  );
}

interface TileProps {
  folder: ScanFolder;
  count: number;
  over: boolean;
  /** Incrémenté à chaque scan rangé ICI : c'est le signal de l'animation. */
  recu: number;
  lift: Animated.Value;
  styles: ReturnType<typeof getStyles>;
  palette: Palette;
  onOpen: () => void;
  onMenu: () => void;
  bind: (node: View | null) => void;
}

/**
 * Une tuile de dossier.
 *
 * Elle grossit dès qu'un scan est décollé, et davantage encore quand le
 * doigt la survole : c'est le seul moyen de faire comprendre, sans une
 * ligne de texte, qu'on peut lâcher là.
 */
function FolderTile({
  folder,
  count,
  over,
  recu,
  lift,
  styles,
  palette,
  onOpen,
  onMenu,
  bind,
}: TileProps) {
  const scale = lift.interpolate({
    inputRange: [0, 1],
    outputRange: [1, over ? 1.26 : 1.12],
  });
  /*
    LA CHUTE SE JOUE UNE FOIS, quand un scan atterrit ici.

    Elle part du signal `recu` plutôt que du survol : au survol on hésite
    encore, et une feuille qui tombe à chaque passage du doigt raconterait
    un rangement qui n'a pas eu lieu.
  */
  const chute = useRef(new Animated.Value(0)).current;
  const premier = useRef(true);
  useEffect(() => {
    if (premier.current) {
      premier.current = false;
      return;
    }
    if (reduireLesAnimations()) return;
    chute.setValue(0);
    Animated.timing(chute, {
      toValue: 1,
      duration: CHUTE_MS,
      easing: Easing.out(Easing.cubic),
      // Les attributs SVG ne passent pas par le fil natif.
      useNativeDriver: false,
    }).start();
  }, [recu, chute]);
  return (
    <Animated.View style={[styles.tile, { transform: [{ scale }] }]}>
      <View ref={bind} collapsable={false}>
        <Presse
          unstable_pressDelay={DELAI_EN_LISTE}
          // Le dossier s'annonce AVEC SON COMPTE : un lecteur d'écran qui
          // énumère le contenu de la tuile dit « Chantier, 3 » sans qu'on
          // sache si trois est un nombre de plans ou un rang. « plans »,
          // comme le titre « Mes plans » (revue des découvreurs : un plan
          // dessiné n'est pas un scan).
          accessibilityLabel={`Dossier ${folder.name}, ${count} plan${
            count > 1 ? 's' : ''
          }`}
          onPress={onOpen}
          // Un dossier ne se PREND pas, il reçoit : rien ne se dispute son
          // appui long, et trois points sur une tuile de 96 points
          // encombraient la cible qu'on vise justement avec un scan au bout
          // du doigt. Le « … » reste aux relevés, dont l'appui long est pris
          // par le rangement.
          onLongPress={onMenu}
          style={styles.tileTouch}>
          <View style={styles.tileGlyph}>
            <FolderGlyph
              back={teintesDossier(over, palette).back}
              front={teintesDossier(over, palette).front}
              chute={chute}
              /* Une feuille est BLANCHE, quel que soit le thème : la
                 teinte de surface suit le mode sombre, et l'animation y
                 faisait tomber des feuilles noires dans un dossier bleu —
                 on ne voyait plus rien tomber du tout. */
              page="#FFFFFF"
            />
            {count > 0 && (
              <View style={styles.tileBadge}>
                <Text style={styles.tileBadgeText}>{count}</Text>
              </View>
            )}
          </View>
          <Text style={styles.tileName} numberOfLines={2}>
            {folder.name}
          </Text>
        </Presse>
      </View>

    </Animated.View>
  );
}

interface RowProps {
  item: SavedScan;
  /** L'heure des comptes à rebours : voir `ui/miseDeCote`. */
  maintenant: number;
  pris: boolean;
  fige: boolean;
  lift: Animated.Value;
  styles: ReturnType<typeof getStyles>;
  palette: Palette;
  onOpen: () => void;
  /** Le « … » : renommer, dupliquer, sortir du dossier, supprimer. */
  onMenu: () => void;
  onHold: (at: { x: number; y: number }) => void;
  /** Le doigt a bougé : au-delà d'un cheveu, il fait défiler. */
  onHoldMove: (at: { x: number; y: number }) => void;
  onRelease: (deposer: boolean) => void;
  /** Referme la corbeille entrouverte — et dit qu'elle l'était. */
  refermer?: () => boolean;
  /** La mise à la corbeille, pour l'action VoiceOver « Supprimer ». */
  onSupprimer?: () => void;
  /** Le nom écrit sur la ligne même. */
  onNommer: (nom: string) => void;
}

/**
 * Une ligne de scan.
 *
 * Composant à part entière, et pas une fonction interne au rendu : définie
 * dedans, React en voyait un type neuf à chaque changement d'état et
 * démontait la ligne — le doigt perdait en plein geste celle qu'il tenait.
 *
 * Décollée, elle RÉTRÉCIT et s'efface : elle devient le fantôme de ce qu'on
 * déplace, et laisse toute la place aux dossiers qui, eux, grossissent.
 */
/*
  EN `React.memo`, AUX APPELS STABLES — relevé « bug-fluidité » : à deux cents
  plans, chaque frappe dans la recherche, chaque minute et chaque survol
  redessinaient toutes les lignes (1,2 à 1,4 s). Une ligne ne se redessine
  plus que si SON plan, son compte à rebours ou l'état du glisser changent.
*/
const ScanRow = React.memo(function ScanRow({
  item,
  maintenant,
  pris,
  fige,
  lift,
  styles,
  palette,
  onOpen,
  onMenu,
  onHold,
  onHoldMove,
  onRelease,
  refermer,
  onSupprimer,
  onNommer,
}: RowProps) {
  /*
    « DONNER UN NOM », SUR LA LIGNE — planche acceptée par le patron
    (31/12/2026). « Renommer » attendait derrière les trois points, et la
    retraitée qui lisait la page craignait qu'ils ne suppriment le plan. Un
    plan que personne n'a nommé le demande lui-même ; un appui, et l'on écrit
    là où le nom se lira.
  */
  const [ecrit, setEcrit] = useState<string | null>(null);
  const aNommer = nomDonneParLApp(item.name) !== null;
  const valider = () => {
    if (ecrit === null) return;
    setEcrit(null);
    if (ecrit.trim()) onNommer(ecrit);
  };
  /*
    LA LIGNE NE SE DÉPLACE PLUS : ELLE LAISSE SA PLACE.

    Elle rétrécissait sur elle-même et suivait le doigt en hauteur — ni
    vraiment tenue, ni vraiment posée : on croyait manipuler la liste, pas un
    objet. Ce qu'on tient maintenant, c'est une BULLE qui flotte au-dessus de
    l'écran (voir plus bas) ; la ligne, elle, reste où elle est et s'efface,
    comme le trou laissé par ce qu'on a pris.
  */
  const attente = etatDAttente(item, maintenant);
  const anim = pris
    ? {
        opacity: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0.28] }),
      }
    : null;
  return (
    <Animated.View
      style={[styles.row, styles.rowDansGlissante, pris && styles.rowGhost, anim]}
      onTouchStart={(e) => {
        // Le doigt posé dans le champ place le curseur : il ne lève pas le plan.
        if (ecrit === null) onHold({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY });
      }}
      onTouchMove={(e) =>
        onHoldMove({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })
      }
      onTouchEnd={() => onRelease(true)}
      onTouchCancel={() => onRelease(false)}>
      {/*
        L'APPUI LONG NE FAIT PLUS QU'UNE CHOSE : LEVER LA BULLE.

        Il ouvrait aussi le menu, et les deux se disputaient le même doigt :
        la feuille montait à 420 ms, la bulle se levait à 500 ms derrière
        elle, et le scan restait décollé sous une fenêtre qu'on n'avait pas
        demandée. Un geste = une intention ; celle de l'appui long, c'est
        prendre le relevé pour le ranger. Ce qu'on peut FAIRE du relevé est
        sous le « … », visible en permanence — donc trouvable sans rien
        savoir d'avance.
      */}
      {/* Le geste PRINCIPAL de cette liste n'était pas nommé : « … » et
          « Nouveau dossier » l'étaient, mais pas ouvrir un relevé. Un
          lecteur d'écran annonçait le contenu de la ligne sans jamais dire
          ce qu'un appui ferait. */}
      <Presse
        unstable_pressDelay={DELAI_EN_LISTE}
        style={styles.rowMain}
        disabled={fige || ecrit !== null}
        // Pendant qu'on écrit, VoiceOver doit atteindre le champ et « OK ».
        accessible={ecrit === null}
        accessibilityRole="button"
        accessibilityLabel={libelleDeLigne(item, maintenant)}
        accessibilityHint="Ouvre le plan"
        /*
          LES GESTES CACHÉS, DANS LE ROTOR « ACTIONS » — comme dans Mail. Le
          glissé qui jette et le « … » se trouvent au doigt ; avec VoiceOver,
          on balaie vers le haut sur la ligne et l'on choisit.
        */
        accessibilityActions={[
          ...(aNommer ? [{ name: 'nommer', label: 'Donner un nom' }] : []),
          { name: 'options', label: 'Options' },
          ...(onSupprimer ? [{ name: 'supprimer', label: 'Mettre à la corbeille' }] : []),
        ]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'nommer') setEcrit('');
          else if (e.nativeEvent.actionName === 'options') onMenu();
          else if (e.nativeEvent.actionName === 'supprimer') onSupprimer?.();
        }}
        onPress={() => {
          // Une corbeille entrouverte se referme d'abord : on n'ouvre pas un
          // plan par accident en voulant la ranger.
          if (refermer?.()) return;
          onOpen();
        }}>
        <View style={styles.thumb}>
          <PlanThumb scan={item} c={palette} />
        </View>
        <View style={styles.rowTexts}>
          {ecrit !== null ? (
            <View style={styles.nommer}>
              <TextInput
                autoFocus
                style={styles.nommerChamp}
                value={ecrit}
                onChangeText={setEcrit}
                onSubmitEditing={valider}
                // Toucher ailleurs garde ce qui est écrit : rien à retaper.
                onBlur={valider}
                maxLength={NOM_PLAN_MAX}
                maxFontSizeMultiplier={PLAFOND_BARRE}
                placeholder="Nom du plan"
                placeholderTextColor={palette.inkFaint}
                accessibilityLabel="Nom du plan"
                returnKeyType="done"
              />
              <Presse accessibilityRole="button" accessibilityLabel="OK" style={styles.nommerOk} onPress={valider}>
                <Text style={styles.nommerOkMot} maxFontSizeMultiplier={PLAFOND_BARRE}>OK</Text>
              </Presse>
            </View>
          ) : (
            <View style={styles.nomEtBouton}>
              {/* La date, en grand texte, passe à la ligne : coupée, « T3 du 1e… » ne dit plus le jour. */}
              {/* Un rien plus petit plutôt que coupé : sur un petit iPhone, « Appartement exemple » et « … 2 » se lisaient pareil. */}
              <Text style={styles.rowName} numberOfLines={aNommer ? 2 : 1} adjustsFontSizeToFit={!aNommer} minimumFontScale={0.85}>
                {nomEnClair(item.name)}
              </Text>
              {aNommer && (
                <Presse
                  accessibilityRole="button"
                  accessibilityLabel="Donner un nom"
                  hitSlop={{ top: 9, bottom: 9, left: 9, right: 9 }}
                  style={styles.donnerUnNom}
                  onPress={() => setEcrit('')}>
                  <Text style={styles.donnerUnNomMot} maxFontSizeMultiplier={PLAFOND_BARRE}>Donner un nom</Text>
                </Presse>
              )}
            </View>
          )}
          {/* Le client passe AVANT la date : c'est ce qu'on cherche. */}
          {item.client || item.address ? (
            <Text style={styles.rowClient} numberOfLines={1}>
              {[item.client, item.address].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
          {attente ? (
            <View style={styles.attente}>
              <View
                style={[
                  styles.attentePoint,
                  attente.sorte === 'nouveau' && styles.attentePointNeuf,
                ]}
              />
              <View style={styles.attenteTextes}>
                <Text style={styles.attenteTexte} numberOfLines={1} accessibilityLabel={attente.texte}>
                  {attente.titre}
                </Text>
                {/* Le compte à rebours, petit et gris : il ne se coupe plus. */}
                <Text style={styles.attenteDelai} numberOfLines={1}>
                  {attente.delai}
                </Text>
              </View>
            </View>
          ) : (
            <Text style={styles.rowSub}>{formatDate(item.updatedAt)}</Text>
          )}
          <Text style={styles.rowDetails}>{decoupageDe(item).details}</Text>
        </View>
      </Presse>
      {!pris && (
        <Presse
          style={styles.more}
          hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          accessibilityRole="button"
          accessibilityLabel={`Options de ${nomEnClair(item.name)}`}
          onPress={onMenu}>
          <MoreDots size={20} color={palette.inkSoft} />
        </Presse>
      )}
    </Animated.View>
  );
});

/**
 * Ce que l'écran fait d'une ligne — des fonctions qui ne changent JAMAIS
 * d'identité (voir `LibraryScreen`), pour que `React.memo` serve à quelque
 * chose.
 */
interface ActionsDeLigne {
  ouvrir: (id: string) => void;
  menu: (id: string) => void;
  jeter: (id: string, nom: string) => void;
  nommer: (id: string, nom: string) => void;
  tenir: (id: string, at: { x: number; y: number }) => void;
  bouger: (at: { x: number; y: number }) => void;
  lacher: (deposer: boolean) => void;
}

/** Une ligne de la liste : le glissé qui jette, et le plan devant. */
const LigneDePlan = React.memo(function LigneDePlan({
  item,
  maintenant,
  pris,
  fige,
  lift,
  styles,
  palette,
  actions,
}: {
  item: SavedScan;
  maintenant: number;
  pris: boolean;
  fige: boolean;
  lift: Animated.Value;
  styles: ReturnType<typeof getStyles>;
  palette: Palette;
  actions: ActionsDeLigne;
}) {
  const { id, name } = item;
  const onOpen = useCallback(() => actions.ouvrir(id), [actions, id]);
  const onMenu = useCallback(() => actions.menu(id), [actions, id]);
  const onHold = useCallback((at: { x: number; y: number }) => actions.tenir(id, at), [actions, id]);
  const onSupprimer = useCallback(() => actions.jeter(id, name), [actions, id, name]);
  const onNommer = useCallback((nom: string) => actions.nommer(id, nom), [actions, id]);
  return (
    <GlisserPourSupprimer
      libelle={name}
      rayon={radius.md + 2}
      style={styles.rowGlissante}
      onSupprimer={onSupprimer}>
      {(refermer) => (
        <ScanRow
          item={item}
          maintenant={maintenant}
          pris={pris}
          fige={fige}
          lift={lift}
          styles={styles}
          palette={palette}
          onOpen={onOpen}
          onMenu={onMenu}
          onHold={onHold}
          /*
            LE DOIGT QUI GLISSE FAIT DÉFILER, il ne prend pas le relevé : le
            compte à rebours s'arrête au premier vrai mouvement, sans
            attendre que la liste réclame le geste.
          */
          onHoldMove={actions.bouger}
          onRelease={actions.lacher}
          refermer={refermer}
          onSupprimer={onSupprimer}
          onNommer={onNommer}
        />
      )}
    </GlisserPourSupprimer>
  );
});

/**
 * LA BIBLIOTHÈQUE SE RETROUVE COMME ON L'A LAISSÉE — relevé « bug-données » :
 * ouvrir un plan depuis un dossier, ou après une recherche, puis revenir,
 * ramenait à la racine, recherche vide et tri par date. On refaisait le
 * chemin à chaque plan d'un chantier. Le dossier ouvert, la recherche et le
 * tri vivent donc hors de l'écran, le temps que l'app vit.
 */
export type TriDesPlans = 'date' | 'nom' | 'client';
export const vueRetenue: { quete: string; tri: TriDesPlans; inside: string | null } = {
  quete: '',
  tri: 'date',
  inside: null,
};

/*
  TROIS TRIS, ET DES NOMS QUI SE RANGENT COMME ON LES LIT — peaufinage APPLI :
  « A → Z » rangeait « Plan 10 » avant « Plan 2 » et « T10 » avant « T3 »
  (ordre des caractères) ; les chiffres se comparent maintenant comme des
  nombres. Et l'électricien qui suit plusieurs chantiers d'un même client
  les retrouve côte à côte : « Client » range par client (les plans sans
  client à la fin), puis du plus récent au plus ancien.
*/
export const TRI_SUIVANT: Record<TriDesPlans, TriDesPlans> = { date: 'nom', nom: 'client', client: 'date' };
const LIBELLE_DU_TRI: Record<TriDesPlans, { court: string; dit: string }> = {
  date: { court: 'Récents', dit: 'date' },
  nom: { court: 'A → Z', dit: 'nom' },
  client: { court: 'Client', dit: 'client' },
};
const comparerNoms = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base', numeric: true });
export function trierLesPlans<T extends { name: string; client?: string; updatedAt: number }>(plans: T[], tri: TriDesPlans): T[] {
  return [...plans].sort((a, b) => {
    if (tri === 'nom') return comparerNoms(a.name, b.name) || b.updatedAt - a.updatedAt;
    if (tri === 'client') {
      const ca = (a.client ?? '').trim();
      const cb = (b.client ?? '').trim();
      if (!ca !== !cb) return ca ? -1 : 1;
      return comparerNoms(ca, cb) || b.updatedAt - a.updatedAt;
    }
    return b.updatedAt - a.updatedAt;
  });
}

export function LibraryScreen() {
  const tousLesPlans = useScanStore((s) => s.saves);
  // La bibliothèque montre ce qui n'est pas à la corbeille ; la corbeille a sa ligne.
  const saves = useMemo(() => horsCorbeille(tousLesPlans), [tousLesPlans]);
  const aLaCorbeille = useMemo(() => tousLesPlans.filter((x) => !!x.corbeille), [tousLesPlans]);
  const folders = useScanStore((s) => s.folders);
  const setScreen = useScanStore((s) => s.setScreen);
  const openSave = useScanStore((s) => s.openSave);
  const oublierBrouillon = useScanStore((s) => s.oublierBrouillon);

  /*
    OUVRIR UN AUTRE PLAN NE JETTE PAS CELUI QU'ON TIENT — et ne demande rien.

    Ce qui n'était pas enregistré se range (voir `ui/miseDeCote`) : rouvrir
    le même plan reprend ce qu'on y avait laissé, en ouvrir un autre laisse
    le premier dans la liste, avec son attente.
  */
  const ouvrirLeScan = (id: string) => {
    /*
      UN RELEVÉ INTERROMPU SE RANGE AVANT D'OUVRIR — relevé
      « bug-données » : ouvrir un plan d'ici laissait le filet réécrire le
      brouillon par-dessus, sans un mot. La même garde que les portes de
      l'accueil (voir `sansPerdreLeReleve`).
    */
    // C'est CE plan qui attend : le reprendre, sans l'opposer à lui-même.
    if (useScanStore.getState().brouillon?.saveId === id) {
      useScanStore.getState().reprendreBrouillon();
      useScanStore.setState({ resultOrigin: 'library' });
      return;
    }
    sansPerdreLeReleve(() => {
      oublierBrouillon();
      rangerLeTravail();
      openSave(id);
    });
  };

  const enregistrerRetouche = useScanStore((s) => s.enregistrerRetouche);
  const jeterRetouche = useScanStore((s) => s.jeterRetouche);
  const garderLePlan = useScanStore((s) => s.garderLePlan);
  // Les comptes à rebours avancent, et ce qui a passé son heure s'en va.
  const maintenant = useMaintenant();

  const mettreALaCorbeille = useScanStore((s) => s.mettreALaCorbeille);
  /*
    UN PLAN SE JETTE D'UN GLISSÉ — relevé du patron : « on doit pouvoir
    supprimer un plan en slidant comme les notifications, sur la gauche ».
    Le menu « … » passe par la même attente : un seul chemin pour jeter, et
    la même chance de se raviser.
  */
  const enLigne = useAccountStore((st) => !!st.compte && !!st.jeton && st.pro);
  const suppression = useSuppressionDifferee(mettreALaCorbeille);
  const marges = useSafeAreaInsets();
  const addFolder = useScanStore((s) => s.addFolder);
  const renameFolder = useScanStore((s) => s.renameFolder);
  const removeFolder = useScanStore((s) => s.removeFolder);
  const moveToFolder = useScanStore((s) => s.moveToFolder);
  const renameSave = useScanStore((s) => s.renameSave);
  const duplicateSave = useScanStore((s) => s.duplicateSave);
  const placeRendue = useScanStore((s) => s.placeRendue);
  const plansIllisibles = useScanStore((s) => s.plansIllisibles);
  /*
    LE NOM QUE PORTE ENCORE UN PLAN ILLISIBLE — lu sur le disque, pour que
    le menu dise « Maison Durand » plutôt qu'un identifiant.
  */
  const [nomsIllisibles, setNomsIllisibles] = useState<Record<string, string>>({});
  useEffect(() => {
    // Rien d'illisible, rien à lire : pas de rendu pour rien.
    if (plansIllisibles.length === 0) return;
    let vivant = true;
    Promise.all(plansIllisibles.map((id) => brutDuPlanIllisible(id))).then((bruts) => {
      if (!vivant) return;
      const noms: Record<string, string> = {};
      plansIllisibles.forEach((id, i) => {
        if (bruts[i]?.nom) noms[id] = bruts[i]!.nom;
      });
      setNomsIllisibles(noms);
    });
    return () => {
      vivant = false;
    };
  }, [plansIllisibles]);
  const palette = useTheme();
  const styles = getStyles(palette);

  /*
    LA SUPPRESSION N'EST PLUS ARMÉE, ELLE EST RANGÉE.

    Une croix au bord de chaque ligne s'armait au premier appui et
    supprimait au second : deux appuis, mais tous deux au même endroit, et
    cet endroit était sur le trajet du pouce qui fait défiler. Elle vit
    maintenant au fond du « … », en rouge, là où on ne tombe pas dessus par
    accident — c'est le même nombre de gestes, et aucun ne se fait au bord
    d'une liste qui bouge.
  */

  /**
   * CHERCHER ET TRIER — à trente relevés, faire défiler ne suffit plus.
   *
   * On tape trois lettres du nom, du client ou de l'adresse ; la recherche
   * balaie les trois, parce que personne ne se souvient sous lequel il a
   * rangé son chantier. Et le tri par nom sert dès qu'on nomme ses
   * relevés — par date, un dossier repris hier remonte en tête et on ne
   * le retrouve plus où on l'avait laissé.
   */
  const [quete, setQuete] = useState(vueRetenue.quete);
  const [tri, setTri] = useState<TriDesPlans>(vueRetenue.tri);

  // Dossier ouvert : on n'affiche plus que son contenu.
  const [inside, setInside] = useState<string | null>(vueRetenue.inside);
  // Retenus pour le prochain passage : voir `vueRetenue`.
  useEffect(() => {
    vueRetenue.quete = quete;
    vueRetenue.tri = tri;
    vueRetenue.inside = inside;
  }, [quete, tri, inside]);
  const byFolder = useMemo(() => {
    const m = new Map<string, SavedScan[]>();
    /*
      UN DOSSIER QUI N'EXISTE PLUS N'AVALE PAS SES PLANS — un plan revenu du
      serveur après une réinstallation garde son dossier, qui, lui, ne
      revient pas : il disparaissait de la liste. Il revient à la racine.
    */
    const dossiersConnus = new Set(folders.map((f) => f.id));
    for (const s of saves) {
      const key = s.folderId && dossiersConnus.has(s.folderId) ? s.folderId : '';
      const list = m.get(key) ?? [];
      list.push(s);
      m.set(key, list);
    }
    return m;
  }, [saves, folders]);
  const dossierOuvert = folders.find((f) => f.id === inside) ?? null;
  /*
    LA LETTRE TAPÉE S'AFFICHE TOUT DE SUITE, LA LISTE SUIT — relevé
    « bug-fluidité » : 1,2 à 1,4 s par lettre à deux cents plans. Le champ
    garde sa saisie sans attendre ; la liste filtrée suit la valeur DIFFÉRÉE,
    qu'une frappe suivante interrompt au lieu de s'y ajouter.
  */
  const queteDifferee = useDeferredValue(quete);
  const liste = useMemo(() => {
    const brute = dossierOuvert
      ? byFolder.get(dossierOuvert.id) ?? []
      : byFolder.get('') ?? [];
    const q = queteDifferee.trim().toLowerCase();
    // Une recherche cherche PARTOUT : dans un dossier ouvert comme à la
    // racine, elle porte sur toute la bibliothèque — sinon il faudrait
    // savoir d'avance où chercher, ce qui est précisément le problème.
    const base = q ? saves : brute;
    // Accents, fautes de frappe, client, adresse : voir `recherchePlans`.
    const filtre = q ? base.filter((x) => correspondAuPlan(x, q)) : base;
    return trierLesPlans(filtre, tri);
  }, [byFolder, dossierOuvert, saves, queteDifferee, tri]);

  // ------------------------------------------------------- glisser-déposer
  //
  // Le doigt tient le scan une demi-seconde, il se décolle, et la liste
  // cesse de défiler tant qu'on le tient : sans ça, le geste de déplacement
  // et celui de défilement se disputent le même mouvement vertical.
  //
  // Les cadres des dossiers sont mesurés À L'ÉCRAN au moment où le scan se
  // décolle. Les mesurer plus tôt ne servirait à rien (la liste peut avoir
  // défilé), plus tard non plus (il faut savoir survoler dès le premier
  // pixel de mouvement).
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  /** Combien de scans ont atterri dans chaque dossier depuis l'ouverture. */
  const [ranges, setRanges] = useState<Record<string, number>>({});
  const dragRef = useRef<string | null>(null);
  const overRef = useRef<string | null>(null);
  const shift = useRef(new Animated.Value(0)).current;
  /** Où flotte la bulle, en coordonnées d'écran. */
  const bulle = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  /** Le dernier point touché : c'est de là que la bulle se lève. */
  const doigt = useRef({ x: 0, y: 0 });
  const lift = useRef(new Animated.Value(0)).current;
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const zones = useRef<
    { id: string; top: number; bottom: number; left: number; right: number }[]
  >([]);
  const tileRefs = useRef(new Map<string, View | null>());

  const mesurer = () => {
    zones.current = [];
    tileRefs.current.forEach((node, id) => {
      node?.measureInWindow((x, y, w, h) => {
        // Cible élargie de 12 px : viser une icône au doigt, ce n'est pas
        // viser un pixel.
        zones.current.push({
          id,
          top: y - 12,
          bottom: y + h + 12,
          left: x - 12,
          right: x + w + 12,
        });
      });
    });
  };

  const stopHold = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };

  const endDrag = (deposer: boolean) => {
    const scan = dragRef.current;
    const cible = overRef.current;
    stopHold();
    dragRef.current = null;
    overRef.current = null;
    setDragId(null);
    setOver(null);
    shift.setValue(0);
    Animated.timing(lift, {
      toValue: 0,
      duration: dureeDuMouvement(160),
      useNativeDriver: true,
    }).start();
    if (deposer && scan && cible) {
      moveToFolder(scan, cible === RACINE ? null : cible);
      if (cible === RACINE) return;
      // Le dossier joue sa chute : c'est ce qui dit que le scan est RANGÉ,
      // et non perdu quelque part entre deux listes.
      setRanges((r) => ({ ...r, [cible]: (r[cible] ?? 0) + 1 }));
    }
  };

  const pan = useRef(
    PanResponder.create({
      // Tant que rien n'est décollé, la liste garde la main : c'est elle qui
      // doit défiler.
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: () => dragRef.current !== null,
      onPanResponderMove: (e, g) => {
        if (!dragRef.current) return;
        shift.setValue(g.dy);
        const x = e.nativeEvent.pageX;
        const y = e.nativeEvent.pageY;
        doigt.current = { x, y };
        // La bulle suit le doigt en X ET EN Y : on la pose où l'on veut.
        bulle.setValue({ x, y });
        const zone = zones.current.find(
          (z) => y >= z.top && y <= z.bottom && x >= z.left && x <= z.right,
        );
        const id = zone?.id ?? null;
        if (id !== overRef.current) {
          overRef.current = id;
          setOver(id);
        }
      },
      onPanResponderRelease: () => endDrag(true),
      onPanResponderTerminate: () => endDrag(false),
    }),
  ).current;

  /** Le doigt se pose : au bout d'une demi-seconde, le scan se décolle. */
  const beginHold = (id: string, at?: { x: number; y: number }) => {
    stopHold();
    if (at) doigt.current = at;
    /*
      RIEN À VISER, PAS DE BULLE — mais « dedans » compte comme une cible.

      Le geste ne se levait qu'à la racine, devant des dossiers. Dans un
      dossier ouvert il ne produisait rien : un appui long qui ne répond pas
      se lit comme une panne de l'app, pas comme une absence de destination.
      Dedans, la destination existe — c'est la sortie, et elle est en haut.
    */
    if (!dossierOuvert && folders.length === 0) return;
    holdTimer.current = setTimeout(() => {
      mesurer();
      dragRef.current = id;
      setDragId(id);
      // Elle naît là où le doigt se trouve, pas au coin de l'écran.
      bulle.setValue({ ...doigt.current });
      if (reduireLesAnimations()) {
        lift.setValue(1);
        return;
      }
      Animated.spring(lift, {
        toValue: 1,
        damping: 15,
        stiffness: 220,
        mass: 0.7,
        useNativeDriver: true,
      }).start();
    }, HOLD_MS);
  };

  /** Le doigt se lève : on dépose, ou on renonce. */
  const releaseRow = (deposer: boolean) => {
    stopHold();
    if (dragRef.current) endDrag(deposer);
  };


  // Nos fenêtres, pas celles du système : même typographie, mêmes rayons,
  // même bleu — et une icône par choix, qui se lit plus vite qu'un mot.
  const [menu, setMenu] = useState<ActionData | null>(null);
  const [prompt, setPrompt] = useState<PromptData | null>(null);

  /*
    UNE FENÊTRE QUI S'OUVRE REPOSE CE QU'ON TENAIT.

    Relevé du chantier : « sa réduction est permanente, même après avoir
    fermé le menu ». C'est le cycle tactile qui se rompt — quand une fenêtre
    modale s'ouvre par-dessus, la vue du dessous ne reçoit ni fin ni
    annulation de toucher, et le scan restait décollé pour toujours, effacé
    au milieu de sa liste.

    Le menu et la saisie reposent donc ce qui était en l'air : c'est le seul
    endroit qui voit passer les deux.
  */
  useEffect(() => {
    if (!menu && !prompt) return;
    stopHold();
    if (dragRef.current) endDrag(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu, prompt]);

  const folderMenu = (f: ScanFolder) =>
    setMenu({
      title: f.name,
      subtitle: `${(byFolder.get(f.id) ?? []).length} plan${
        (byFolder.get(f.id) ?? []).length > 1 ? 's' : ''
      } rangés ici.`,
      actions: [
        {
          label: 'Renommer',
          icon: 'etiquette',
          onPress: () =>
            setPrompt({
              title: 'Nom du dossier',
              subtitle: 'Il ne sert qu’au rangement : aucun fichier n’est déplacé.',
              value: f.name,
              onSubmit: (t) => renameFolder(f.id, t),
            }),
        },
        {
          label: 'Supprimer le dossier',
          hint: 'Les plans qu’il contient reviennent à la racine.',
          icon: 'supprimer',
          danger: true,
          onPress: () => {
            removeFolder(f.id);
            if (inside === f.id) setInside(null);
          },
        },
      ],
    });

  /** Ce qu'on peut faire d'un relevé, sans l'ouvrir. */
  const scanMenu = (item: SavedScan) =>
    setMenu({
      title: nomEnClair(item.name),
      subtitle: [item.client, item.address].filter(Boolean).join(' · ') ||
        undefined,
      actions: [
        ...(item.supprimeLe
          ? [
              {
                label: 'Enregistrer le plan',
                hint: 'Il reste dans vos plans, sans autosuppression.',
                icon: 'sauver' as const,
                onPress: () => garderLePlan(item.id),
              },
            ]
          : []),
        ...(item.retouche
          ? [
              {
                label: 'Enregistrer les modifications',
                hint: 'Elles remplacent la version enregistrée.',
                icon: 'sauver' as const,
                onPress: () => enregistrerRetouche(item.id),
              },
              {
                label: 'Jeter les modifications',
                hint: 'Le plan reste tel qu’il a été enregistré.',
                icon: 'supprimer' as const,
                danger: true,
                onPress: () => jeterRetouche(item.id),
              },
            ]
          : []),
        {
          label: 'Renommer',
          icon: 'etiquette',
          onPress: () =>
            setPrompt({
              title: 'Nom du plan',
              value: nomEnClair(item.name),
              onSubmit: (t) => renameSave(item.id, t),
            }),
        },
        {
          label: 'Dupliquer',
          hint: 'Pour comparer deux variantes.',
          icon: 'dupliquer',
          onPress: () => {
            const idCopie = duplicateSave(item.id);
            /*
              LA COPIE SE MONTRE, ELLE NE S'ANNONCE PLUS — sa ligne paraît dans
              la liste, « Copie de … » en tête. Le message d'avant se posait
              sur la recherche, et parfois au-dessus du bandeau « Annuler » :
              deux messages à la fois. VoiceOver, lui, l'entend.
            */
            const copie = idCopie ? useScanStore.getState().saves.find((x) => x.id === idCopie) : undefined;
            if (copie) annoncer(`Copie créée : « ${copie.name} »`);
            // Refusée par le palier gratuit : on ne dit pas qu'elle existe.
            else astuce('Pas de copie : votre offre ne permet pas un plan de plus.', { icone: 'dupliquer' });
          },
        },
        // Sortir d'un dossier n'a de sens que dedans : ailleurs, la ligne
        // porterait un choix sans effet.
        ...(item.folderId
          ? [
              {
                label: 'Sortir du dossier',
                hint: 'Le plan revient à la racine de la bibliothèque.',
                icon: 'sortir' as const,
                onPress: () => moveToFolder(item.id, null),
              },
            ]
          : []),
        /*
          LE DIAGNOSTIC DU PLAN — relevé du patron : « chaque utilisateur
          pourra envoyer un diagnostic depuis les options des plans ». Ses
          problèmes, ses données, ce qui n'allait pas — et l'envoi au
          support.
        */
        {
          label: 'Diagnostiquer le plan',
          hint: 'Ce qui cloche, et nous le signaler.',
          icon: 'diagnostic',
          onPress: () => useScanStore.getState().ouvrirDiagnostic(item.id),
        },
        {
          label: 'Supprimer',
          icon: 'supprimer',
          danger: true,
          onPress: () => suppression.jeter(item.id, item.name),
        },
      ],
    });

  /*
    LES APPELS DES LIGNES NE CHANGENT JAMAIS D'IDENTITÉ — sans quoi
    `React.memo` ne servirait à rien : des fonctions écrites dans le rendu
    sont neuves à chaque frappe. Celles-ci lisent la dernière version de
    l'écran par une référence, mise à jour après chaque rendu.
  */
  const dernieresActions = useRef<ActionsDeLigne | null>(null);
  useLayoutEffect(() => {
    dernieresActions.current = {
      ouvrir: ouvrirLeScan,
      menu: (id) => {
        const item = saves.find((x) => x.id === id);
        if (item) scanMenu(item);
      },
      jeter: (id, nom) => suppression.jeter(id, nom),
      nommer: renameSave,
      tenir: (id, at) => beginHold(id, at),
      bouger: (at) => {
        if (!dragRef.current && !prendLeRelevé(doigt.current, at)) stopHold();
      },
      lacher: releaseRow,
    };
  });
  const actions = useMemo<ActionsDeLigne>(
    () => ({
      ouvrir: (id) => dernieresActions.current?.ouvrir(id),
      menu: (id) => dernieresActions.current?.menu(id),
      jeter: (id, nom) => dernieresActions.current?.jeter(id, nom),
      nommer: (id, nom) => dernieresActions.current?.nommer(id, nom),
      tenir: (id, at) => dernieresActions.current?.tenir(id, at),
      bouger: (at) => dernieresActions.current?.bouger(at),
      lacher: (deposer) => dernieresActions.current?.lacher(deposer),
    }),
    [],
  );
  const lignes = useMemo(
    () => liste.filter((x) => x.id !== suppression.masque),
    [liste, suppression.masque],
  );
  /*
    LE TIC DE MINUTE NE TOUCHE QUE LES COMPTES À REBOURS — relevé
    « bug-fluidité » : il redessinait les deux cents lignes (1,4 s) pour un
    texte que seules les lignes « Non enregistré » affichent. Les autres
    reçoivent toujours 0, et `React.memo` les laisse en paix.
  */
  const rendreLigne = useCallback(
    ({ item }: { item: SavedScan }) => (
      <LigneDePlan
        item={item}
        maintenant={item.supprimeLe ? maintenant : 0}
        pris={dragId === item.id}
        fige={dragId !== null}
        lift={lift}
        styles={styles}
        palette={palette}
        actions={actions}
      />
    ),
    [maintenant, dragId, lift, styles, palette, actions],
  );

  /**
   * UN PLAN ILLISIBLE PART AU SUPPORT — relevé « bug-données » : il était sur
   * le disque, mais ni l'écran ni le support ne pouvaient l'atteindre. Le
   * courrier part avec le plan tel qu'il est écrit, en pièce jointe ; sans
   * compte Mail, par la feuille de partage (voir `envoyerUnDiagnostic`).
   */
  const envoyerIllisible = async (id: string) => {
    const brut = await brutDuPlanIllisible(id);
    if (!brut) {
      alerte('Ce plan n’est plus sur le téléphone', 'Il a été effacé entre-temps : il n’y a plus rien à envoyer.');
      return;
    }
    const infos = await infosDeLApp();
    const corps = [
      'Bonjour,',
      '',
      'Un de mes plans ne s’ouvre plus dans EchoPlan : il est joint à ce message, tel qu’il est enregistré sur mon téléphone.',
      '',
      `Plan : ${brut.nom || '(sans nom)'} · ${id}`,
      `Application : ${infos.version ?? 'inconnue'} · ${infos.appareil ?? ''} ${infos.systeme ?? ''}`.trim(),
    ].join('\n');
    const sortie = await envoyerUnDiagnostic(
      `Plan illisible — ${brut.nom || id}`,
      corps,
      brut.fichier,
      brut.contenu,
    );
    if (sortie === 'sent') astuce('Envoyé : merci, nous regardons s’il peut être réparé.', { icone: 'sirene', fete: true });
    else if (sortie === 'partage') astuce(`Choisissez votre messagerie, et envoyez le fichier à ${COURRIEL_SUPPORT}.`, { icone: 'sirene' });
    else if (sortie === 'unavailable') alerte('Impossible d’ouvrir une messagerie', `Écrivez-nous à ${COURRIEL_SUPPORT}.`);
  };

  const menuIllisibles = () => {
    const n = plansIllisibles.length;
    const nomDe = (id: string) => nomsIllisibles[id] || 'Plan sans nom lisible';
    setMenu({
      title: n > 1 ? `${n} plans n’ont pas pu être lus` : 'Un plan n’a pas pu être lu',
      subtitle:
        'Il est toujours sur le téléphone, tel qu’il a été écrit. Envoyez-le au support : nous verrons s’il peut être réparé.',
      actions: [
        ...plansIllisibles.map((id) => ({
          label: n > 1 ? `Envoyer « ${nomDe(id)} »` : 'Envoyer au support',
          hint: n > 1 ? 'Au support, en pièce jointe' : nomDe(id),
          icon: 'diagnostic' as const,
          onPress: () => {
            envoyerIllisible(id).catch(() => {});
          },
        })),
        ...plansIllisibles.map((id) => ({
          label: n > 1 ? `Effacer « ${nomDe(id)} »` : 'Effacer du téléphone',
          hint: 'Sa copie en ligne, s’il en a une, est gardée',
          icon: 'supprimer' as const,
          danger: true,
          onPress: () =>
            alerte('Effacer ce plan illisible ?', 'Il ne pourra plus être envoyé au support depuis ce téléphone.', [
              { label: 'Annuler' },
              {
                label: 'Effacer',
                danger: true,
                onPress: () => {
                  useScanStore.getState().oublierPlanIllisible(id).catch(() => {});
                },
              },
            ]),
        })),
      ],
    });
  };

  // Le plan masqué en attendant « Annuler » n'est déjà plus là pour l'œil : compté,
  // le dernier supprimé laissait une page blanche sous un « 0 ».
  const vide = saves.every((x) => x.id === suppression.masque) && folders.length === 0;
  /*
    LA CORBEILLE — revues « Fatou » et « Hugo ». Un plan supprimé y attend
    30 jours, avec sa copie en ligne : il se restaure d'un geste, ou
    s'efface pour de bon. Le lien vit hors de la liste : au pied de celle-ci,
    il disparaissait avec le dernier plan supprimé, au moment où l'on en a
    le plus besoin.
  */
  const n = aLaCorbeille.length;
  const contenuCorbeille = `${pluriel(n, 'plan')}, restaurable${n > 1 ? 's' : ''} 30 jours`;
  const lienCorbeille = n > 0 && (
    <Presse
      accessibilityRole="button"
      accessibilityLabel={`Corbeille, ${contenuCorbeille}`}
      onPress={() =>
        setMenu({
          title: 'Corbeille',
          subtitle: enLigne
            ? `Effacé${n > 1 ? 's' : ''} au bout de 30 jours, ici et de votre sauvegarde en ligne.`
            : `Effacé${n > 1 ? 's' : ''} au bout de 30 jours.`,
          actions: [
            ...aLaCorbeille.map((x) => ({
              label: x.name,
              hint: `Restaurer · supprimé le ${new Date(x.corbeille!).toLocaleDateString('fr-FR')}`,
              onPress: () => {
                useScanStore.getState().restaurerDeLaCorbeille(x.id);
                haptic('succes');
              },
            })),
            {
              label: 'Vider la corbeille',
              hint: n > 1 ? 'Efface ces plans pour de bon' : 'Efface ce plan pour de bon',
              danger: true,
              onPress: () =>
                alerte(
                  'Vider la corbeille ?',
                  `${aLaCorbeille.length} plan${aLaCorbeille.length > 1 ? 's' : ''} ${
                    aLaCorbeille.length > 1 ? 'seront effacés' : 'sera effacé'
                  } pour de bon${enLigne ? ', ici et de votre sauvegarde en ligne' : ''}.`,
                  [
                    { label: 'Annuler' },
                    {
                      label: 'Vider',
                      danger: true,
                      onPress: () => useScanStore.getState().viderLaCorbeille(),
                    },
                  ],
                ),
            },
          ],
        })
      }>
      <Text style={styles.emptyFolder}>
        {`Corbeille · ${contenuCorbeille}`}
      </Text>
    </Presse>
  );

  // Une recherche qui ne trouve aucun plan ne garde que les dossiers de ce nom :
  // les autres repoussaient sa réponse sous le clavier d'un petit iPhone.
  const cherche = queteDifferee.trim().toLowerCase();
  const dossiersVus =
    cherche && liste.length === 0 ? folders.filter((f) => f.name.toLowerCase().includes(cherche)) : folders;

  return (
    /*
      LE BORD GAUCHE REFERME LE DOSSIER, comme la flèche — et sur toute la
      hauteur. En ENVELOPPE plutôt qu'en bande : la liste se touche, et une
      bande posée par-dessus mangerait les vingt-quatre premiers points de
      chaque vignette sans que rien ne l'explique.
    */
    <RetourGlisse
      onRetour={() => (dossierOuvert ? setInside(null) : setScreen('home'))}
      /*
        L'ENVELOPPE REMPLIT L'ÉCRAN, ELLE NE MET PAS EN PAGE.

        Elle portait `container` — le style de la page, marges comprises —
        et le bloc qu'elle entoure le portait aussi. React Native additionne
        deux boîtes imbriquées : la marge du haut a doublé d'un coup, en
        silence. Relevé du patron, capture à l'appui : « dans mes scans tout
        est descendu sans raison en laissant une marge en haut ».

        L'enveloppe n'a besoin que de la HAUTEUR : c'est le bord gauche
        qu'elle écoute. La mise en page reste où elle a toujours été.
      */
      style={styles.enveloppe}>
    <View style={[styles.container, { paddingTop: marges.top + 12 }]} {...pan.panHandlers}>
      <View
        style={[styles.headerRow, over === RACINE && styles.headerRowOver]}
        collapsable={false}
        ref={(node: View | null) => {
          // Elle n'est une cible que dans un dossier : à la racine, un scan
          // lâché sur le titre n'aurait nulle part où aller.
          if (dossierOuvert) tileRefs.current.set(RACINE, node);
          else tileRefs.current.delete(RACINE);
        }}>
        <Presse
          style={styles.backButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          // Le chevron était un caractère, et c'est lui qui nommait le
          // bouton pour un lecteur d'écran. Devenu tracé, il ne dit plus
          // rien : le nom s'écrit.
          accessibilityRole="button"
          accessibilityLabel="Retour"
          onPress={() => (dossierOuvert ? setInside(null) : setScreen('home'))}>
          <BackChevron color={palette.ink} />
        </Presse>
        {/*
          LE TITRE SUIT LE BOUTON DE RETOUR, LA PASTILLE LE SUIT.

          Il a été centré sur l'écran le temps d'une version, la pastille
          accrochée à son bord droit : une belle mécanique dont personne
          n'avait besoin ici. Sur cet écran-là, le titre est un TITRE DE
          LISTE — il commence à gauche, après le retour, comme le nom d'un
          dossier qu'on vient d'ouvrir. C'est le bouton de l'accueil qui
          demandait ce centrage, et lui seul.
        */}
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header" maxFontSizeMultiplier={PLAFOND_TITRE}>
          {/* « Mes plans » : le même nom que sur l'accueil qui y mène. */}
          {dossierOuvert ? dossierOuvert.name : 'Mes plans'}
        </Text>
        {/* Rien à compter ni à ranger tant qu'il n'y a rien : le « + » s'y
            lisait comme « nouveau plan ». */}
        {!vide && (
          <View style={styles.countPill} accessible accessibilityLabel={pluriel(lignes.length, 'plan')}>
            <Text style={styles.countText}>{lignes.length}</Text>
          </View>
        )}
        {/*
          « NOUVEAU DOSSIER » VIT DANS LA BARRE, À DROITE — plus en bouton
          flottant. Relevé du patron : « un style plus "Apple like" ». Le
          rond bleu posé en bas à droite de la liste est un motif d'Android
          (Material) ; sur iOS, l'action principale d'une liste se tient en
          haut à droite de sa barre — Notes, Rappels, Fichiers. Un disque de
          verre, jumeau du retour, le « + » à l'encre de la maison.
        */}
        {!dossierOuvert && !vide && (
          <Presse
            accessibilityRole="button"
            style={styles.ajouter}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="Nouveau dossier"
            onPress={() => addFolder()}>
            {/* Un « + » seul promettait un nouveau plan : c'est un dossier, et il se voit. */}
            <IconeAccueil quoi="nouveauDossier" couleur={palette.bleuTexte} taille={24} />
          </Presse>
        )}
      </View>

      {/*
        LA PLACE RENDUE, DITE UNE FOIS.

        Chaque relevé écrit un modèle 3D de plusieurs mégaoctets, et aucune
        version d'avant n'en effaçait jamais un seul : le téléphone du
        chantier a fini par refuser une mise à jour, faute de place.
        L'app balaie maintenant les modèles orphelins à l'ouverture — et
        elle le DIT, sinon rien ne distingue le ménage de l'inaction.
      */}
      {placeRendue !== null && (
        <View style={styles.menageRow}>
          <Text style={styles.menageTexte} numberOfLines={2}>
            {`${Math.round(placeRendue / 1e6)} Mo rendus : anciens modèles 3D effacés`}
          </Text>
          <Presse
            accessibilityLabel="Fermer"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            onPress={() => useScanStore.getState().oublierPlaceRendue()}>
            <CloseCross size={16} color={palette.inkFaint} />
          </Presse>
        </View>
      )}

      {/*
        LES PLANS QUI N'ONT PAS PU ÊTRE LUS, DITS — relevé « bug-données » :
        l'écran affichait « Aucun plan enregistré » à côté d'un plan bien
        présent sur le disque. On le compte, et on propose de l'envoyer.
      */}
      {plansIllisibles.length > 0 && (
        <Presse
          style={styles.menageRow}
          accessibilityRole="button"
          accessibilityLabel={
            plansIllisibles.length > 1
              ? `${plansIllisibles.length} plans n’ont pas pu être lus. Les envoyer au support`
              : '1 plan n’a pas pu être lu. L’envoyer au support'
          }
          onPress={menuIllisibles}>
          <Text style={styles.menageTexte} numberOfLines={2}>
            {plansIllisibles.length > 1
              ? `${plansIllisibles.length} plans n’ont pas pu être lus — `
              : '1 plan n’a pas pu être lu — '}
            <Text style={styles.illisibleAction}>
              {plansIllisibles.length > 1 ? 'les envoyer au support' : 'l’envoyer au support'}
            </Text>
          </Text>
        </Presse>
      )}

      {!vide && (
        <View style={styles.chercheRow}>
          <View style={styles.champ}>
            <Svg width={16} height={16} viewBox="0 0 24 24">
              <Path
                d="M11 4 a7 7 0 1 0 0 14 a7 7 0 0 0 0 -14 M16.5 16.5 L21 21"
                stroke={palette.inkFaint}
                strokeWidth={2}
                strokeLinecap="round"
                fill="none"
              />
            </Svg>
            <TextInput
              style={styles.champInput}
              maxFontSizeMultiplier={PLAFOND_BARRE}
              value={quete}
              onChangeText={setQuete}
              accessibilityLabel="Rechercher un plan"
              placeholder="Nom, client, adresse…"
              placeholderTextColor={palette.inkFaint}
              autoCorrect={false}
              clearButtonMode="while-editing"
            />
          </View>
          <Presse
            style={styles.triBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={`Trier par ${LIBELLE_DU_TRI[TRI_SUIVANT[tri]].dit}`}
            accessibilityValue={{ text: LIBELLE_DU_TRI[tri].court }}
            onPress={() => setTri(TRI_SUIVANT[tri])}>
            {/* « Récents » seul ne disait pas ce qu'il fait : les flèches disent « trier ». */}
            <Svg width={14} height={14} viewBox="0 0 24 24">
              <Path
                d="M7 4v16M3.5 16.5L7 20l3.5-3.5M17 20V4M13.5 7.5L17 4l3.5 3.5"
                fill="none"
                stroke={palette.bleuTexte}
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
            <Text style={styles.triText} maxFontSizeMultiplier={PLAFOND_BARRE}>{LIBELLE_DU_TRI[tri].court}</Text>
          </Presse>
        </View>
      )}

      {/*
        LA BULLE — ce qu'on tient vraiment.

        Elle flotte au-dessus de tout, suit le doigt en X et en Y, et ne
        reçoit aucun appui : c'est un reflet de ce qu'on transporte, pas une
        cible. Le scan d'origine, lui, reste à sa place, effacé — le trou
        laissé par ce qu'on a pris.
      */}
      {dragId !== null && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.bulle,
            {
              transform: [
                { translateX: Animated.subtract(bulle.x, 62) },
                { translateY: Animated.subtract(bulle.y, 78) },
                {
                  scale: lift.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.8, 1],
                  }),
                },
              ],
              opacity: lift,
            },
          ]}>
          {(() => {
            const tenu = saves.find((x) => x.id === dragId);
            if (!tenu) return null;
            return (
              <>
                <View style={styles.bulleVignette}>
                  <PlanThumb scan={tenu} c={palette} />
                </View>
                <Text style={styles.bulleNom} numberOfLines={1}>
                  {tenu.name}
                </Text>
              </>
            );
          })()}
        </Animated.View>
      )}

      {dragId !== null && (
        <View style={[styles.dragHint, { top: marges.top + 58 }]}>
          <Text style={styles.dragHintText}>
            {over
              ? dossierOuvert
                ? 'Relâchez pour le sortir du dossier'
                : 'Relâchez pour ranger ici'
              : dossierOuvert
              ? 'Remontez le plan sur le titre pour l’en sortir'
              : 'Amenez le plan sur un dossier'}
          </Text>
        </View>
      )}

      {vide ? (
        <View style={styles.empty}>
          <EmptyPlanArt c={palette} />
          <Text style={styles.emptyTitle}>
            {plansIllisibles.length > 0 ? 'Aucun plan à afficher' : 'Aucun plan enregistré'}
          </Text>
          {/*
            LES DEUX PORTES, PAS SEULEMENT LE SCAN. L'état vide ne parlait
            que du scan — or l'accueil offre aussi le tracé au doigt, et sur
            un téléphone sans LiDAR le scan est précisément la porte qui
            refuse. Le premier écran qu'un nouveau venu voit vide ne doit
            pas le pousser vers la seule chose que son appareil ne sait pas
            faire.
          */}
          <Text style={styles.emptyText}>
            Scannez ou dessinez votre logement : vos plans se rangeront ici.
          </Text>
          <Presse
            style={styles.primaryButton}
            onPress={() => setScreen('home')}>
            <Text style={styles.primaryText}>Scanner ou dessiner</Text>
          </Presse>
          {lienCorbeille && <View style={styles.corbeilleVide}>{lienCorbeille}</View>}
        </View>
      ) : (
        <FlatList
          data={lignes}
          keyExtractor={cleDeLigne}
          renderItem={rendreLigne}
          /*
            UNE LISTE QUI NE MONTE QUE CE QUI SE VOIT — relevé « bug-fluidité » :
            la ScrollView montait les deux cents lignes d'un coup, 5 200 traits
            de vignette, 3,9 s avant le premier défilement. Une dizaine de
            lignes d'abord, le reste à mesure qu'on descend.
          */
          initialNumToRender={10}
          maxToRenderPerBatch={8}
          windowSize={7}
          // « OK » répond du premier appui, clavier ouvert, et la ligne reste au-dessus de lui.
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          style={styles.liste}
          contentContainerStyle={styles.list}
          // Pendant qu'on tient un scan, la liste ne défile pas : les deux
          // gestes sont le même mouvement du doigt.
          scrollEnabled={dragId === null}
          ListHeaderComponent={
            <>
              {/* Les dossiers d'abord, en grandes icônes : c'est le rangement,
                  il précède ce qui est rangé, et une icône se vise bien mieux
                  qu'une ligne quand on lui amène quelque chose. */}
              {!dossierOuvert && dossiersVus.length > 0 && (
                <View style={styles.grid}>
                  {dossiersVus.map((f) => (
                    <FolderTile
                      key={f.id}
                      folder={f}
                      count={(byFolder.get(f.id) ?? []).length}
                      over={over === f.id}
                      recu={ranges[f.id] ?? 0}
                      lift={lift}
                      styles={styles}
                      palette={palette}
                      onOpen={() => setInside(f.id)}
                      onMenu={() => folderMenu(f)}
                      bind={(node) => {
                        tileRefs.current.set(f.id, node);
                      }}
                    />
                  ))}
                </View>
              )}

              {lignes.length === 0 && (
                <View style={styles.emptyFolderBox}>
                  <EmptyPlanArt c={palette} />
                  <Text style={styles.emptyFolder}>
                    {/* La recherche d'abord : elle porte sur toute la
                        bibliothèque, dossiers compris. */}
                    {queteDifferee.trim()
                      ? 'Aucun plan ne correspond.'
                      : dossierOuvert
                      ? 'Ce dossier est vide. Revenez en arrière et amenez-y un plan.'
                      : 'Tous vos plans sont rangés dans des dossiers.'}
                  </Text>
                </View>
              )}
            </>
          }
          ListFooterComponent={
            <>
              {!dossierOuvert && lienCorbeille}
            </>
          }
        />
      )}

      <ActionSheet data={menu} onClose={() => setMenu(null)} />
      <PromptSheet data={prompt} onClose={() => setPrompt(null)} />
      {suppression.enAttente && (
        <BandeauAnnuler
          // La corbeille le garde 30 jours, copie en ligne comprise.
          // Le fait d'abord : un nom long mangeait la fin, donc le verbe.
          texte={`À la corbeille : ${suppression.enAttente.nom}`}
          bas={marges.bottom + 18}
          onAnnuler={suppression.annuler}
        />
      )}

    </View>
    </RetourGlisse>
  );
}

const getStyles = themedStyles((c: Palette) => StyleSheet.create({
  // Voir le commentaire de `RetourGlisse`, plus haut : la hauteur et le
  // fond, rien de plus.
  enveloppe: { flex: 1, backgroundColor: c.bg },
  container: {
    flex: 1,
    backgroundColor: c.bg,
    // Le haut suit la zone sûre de l'appareil (voir le rendu), comme à l'accueil :
    // les deux en-têtes tombent à la même hauteur.
    paddingHorizontal: 20,
  },
  // Le titre respire, et la pastille de comptage d'un dossier a la place
  // de dépasser : posée à −2 du haut de son icône, elle passait sous le
  // bloc du titre et se faisait trancher.
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  menageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: c.surface,
  },
  menageTexte: { flex: 1, color: c.inkSoft, fontSize: 13 },
  illisibleAction: { color: c.bleuTexte, fontWeight: '700' },
  chercheRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  champ: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: c.surface,
  },
  champInput: { flex: 1, color: c.ink, fontSize: 15, paddingVertical: 0 },
  triBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: c.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  triText: { color: c.bleuTexte, fontSize: 13.5, fontWeight: '600' },
  rowClient: { color: c.bleuTexte, fontSize: 12, fontWeight: '700', marginTop: 1 },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    ...ombreBouton,
  },
  /* Cinquante-six points de part et d'autre : la largeur du bouton de
     retour et celle de la pastille, marges comprises. Le titre s'y centre,
     et se coupe plutôt que de passer dessous. */
  title: {
    color: c.ink,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.5,
    flexShrink: 1,
  },
  // Cadre de hauteur fixe qui centre son chiffre : un Text à rembourrage
  // retombe plus bas que le titre, sa boîte incluant l'interligne.
  countPill: {
    minWidth: 26,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 8,
    marginLeft: 10,
    backgroundColor: c.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { color: c.bleuTexte, fontSize: 13.5, fontWeight: '600' },
  /**
   * LA BULLE — une carte qu'on tient au bout du doigt.
   *
   * Elle est posée en coordonnées d'ÉCRAN et non dans la liste : c'est ce
   * qui lui permet de passer par-dessus les dossiers, la barre de recherche
   * et tout le reste. Son ombre la décolle franchement — un objet qu'on
   * porte ne rase pas la table.
   */
  bulle: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 124,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: radius.md,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.blue,
    shadowColor: '#0B0D12',
    shadowOpacity: 0.28,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
    zIndex: 40,
  },
  bulleVignette: {
    width: 96,
    height: 62,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  bulleNom: {
    color: c.ink,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
    maxWidth: 108,
  },
  dragHint: {
    position: 'absolute',
    left: 20,
    right: 20,
    zIndex: 20,
    backgroundColor: c.blue,
    borderRadius: radius.pill,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    ...ombreAction,
  },
  dragHintText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  // Plus de bouton flottant à dégager en bas : la liste respire, sans plus.
  // Elle va d'un bord à l'autre et rend la marge à son contenu : l'ombre des
  // cartes était tranchée net à gauche et à droite.
  liste: { marginHorizontal: -20 },
  list: { paddingTop: 6, paddingBottom: 40, paddingHorizontal: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4, marginBottom: 20 },
  tile: { width: '33.33%', alignItems: 'center', marginBottom: 18 },
  tileTouch: { alignItems: 'center', width: 96 },
  tileGlyph: { alignItems: 'center', justifyContent: 'center' },
  tileBadge: {
    position: 'absolute',
    top: -2,
    right: 4,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadowCard,
    shadowOpacity: 0.14,
    shadowRadius: 6,
  },
  tileBadgeText: { color: c.ink, fontSize: 11.5, fontWeight: '600' },
  tileName: {
    color: c.ink,
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 16,
  },
  emptyFolderBox: { alignItems: 'center', paddingTop: 22, opacity: 0.85 },
  emptyFolder: {
    color: c.inkFaint,
    fontSize: 13.5,
    lineHeight: 19,
    textAlign: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: c.surface,
    borderRadius: radius.md + 2,
    padding: 12,
    marginBottom: 10,
    ...shadowCard,
  },
  // Le scan décollé : plus petit, plus pâle, cerné de bleu. Un fantôme de
  // ce qu'on déplace — la place est aux dossiers, qui grossissent.
  rowGhost: {
    borderWidth: 1.5,
    borderColor: c.blue,
    zIndex: 10,
    elevation: 10,
  },
  rowMain: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  // L'aperçu du plan : un carré sobre, qui laisse le nom en tête d'affiche.
  thumb: {
    width: THUMB_W,
    height: THUMB_H,
    borderRadius: radius.sm,
    backgroundColor: c.bg,
    marginRight: 12,
    overflow: 'hidden',
  },
  rowTexts: { flex: 1, marginRight: 10 },
  rowName: { color: c.ink, fontSize: 16, fontWeight: '700' },
  // Le bouton tient à côté du nom, ou passe dessous : le nom ne se coupe pas pour lui.
  nomEtBouton: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 4 },
  donnerUnNom: { minHeight: 26, borderRadius: 13, paddingHorizontal: 10, justifyContent: 'center', backgroundColor: c.blueSoft },
  donnerUnNomMot: { color: c.bleuTexte, fontSize: 12.5, fontWeight: '700' },
  nommer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nommerChamp: {
    flex: 1,
    minWidth: 0,
    minHeight: 38,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: c.blue,
    paddingHorizontal: 10,
    paddingVertical: 0,
    fontSize: 16,
    fontWeight: '700',
    color: c.ink,
  },
  nommerOk: { minHeight: 38, borderRadius: 19, paddingHorizontal: 13, justifyContent: 'center', backgroundColor: c.blue },
  nommerOkMot: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  rowSub: { color: c.inkFaint, fontSize: 12, marginTop: 2 },
  /*
    CE QUI ATTEND D'ÊTRE ENREGISTRÉ se dit à la place de la date, en ambre :
    assez pour qu'on le voie en parcourant la liste, pas assez pour faire
    croire à une erreur. Le point est creux pour un plan qui n'a jamais été
    enregistré — il n'existe encore qu'à moitié —, plein pour des
    modifications qui attendent.
  */
  attente: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 3 },
  attentePoint: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: c.amber, marginTop: 4 },
  attentePointNeuf: {
    backgroundColor: 'transparent',
    borderWidth: 1.6,
    borderColor: c.amber,
  },
  attenteTextes: { flexShrink: 1 },
  attenteTexte: { flexShrink: 1, color: c.ambreTexte, fontSize: 12, fontWeight: '600' },
  attenteDelai: { color: c.inkFaint, fontSize: 11, marginTop: 1 },
  /* La ligne glissante porte l'écart : la corbeille s'arrête à la ligne. */
  rowGlissante: { marginBottom: 10, borderRadius: radius.md + 2 },
  rowDansGlissante: { marginBottom: 0 },
  rowDetails: { color: c.inkSoft, fontSize: 13, marginTop: 4, fontWeight: '500' },
  headerRowOver: {
    backgroundColor: c.surfaceSunken,
    borderRadius: radius.md,
  },
  more: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ajouter: {
    backgroundColor: c.surface,
    width: 44,
    height: 44,
    borderRadius: 22,
    marginLeft: 'auto',
    alignItems: 'center',
    justifyContent: 'center',
    ...ombreBouton,
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyTitle: { color: c.ink, fontSize: 19, fontWeight: '600', marginTop: 14, textAlign: 'center' },
  emptyText: {
    color: c.inkSoft,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  // Elle reprend la marge de l'état vide : sinon « jours » passait seul à la ligne à 375 points.
  corbeilleVide: { marginHorizontal: -24, marginTop: 6 },
  primaryButton: {
    backgroundColor: c.blue,
    borderRadius: radius.pill,
    paddingVertical: 15,
    paddingHorizontal: 30,
    alignItems: 'center',
    ...ombreAction,
  },
  primaryText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', textAlign: 'center' },
}));
