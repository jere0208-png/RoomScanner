/**
 * DÉCORER — les murs, le sol et les meubles d'une pièce, au même endroit.
 *
 * Relevé du patron : « je ne vois pas la possibilité de changer la couleur
 * des meubles ou du sol ». Elle existait, mais en trois endroits cachés du
 * mode édition, sur le PLAN : la barre d'une pièce (« Peindre »), celle d'un
 * mur, celle d'un meuble. Or c'est en 3D qu'on voit ce qu'on change. La
 * maquette porte donc un bouton « Décorer », et cette feuille tient tout :
 * la pièce, puis ses murs, son sol, et chacun de ses meubles. Un appui
 * s'applique aussitôt — la maquette, au-dessus, se repeint sous les yeux.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Image, ScrollView, StyleSheet, View, useWindowDimensions, type GestureResponderEvent } from 'react-native';
import { Text } from './Texte';
import Svg, { Path } from 'react-native-svg';
import type { ObjectData } from 'react-native-room-scan';
import { EnTeteTirable, SheetShell } from './Sheet';
import { titreDeFenetre } from './EnTeteFenetre';
import { largeurDuMot } from '../ui/feuilleDuPlan';
import { haptic } from '../ui/haptic';
import { nomEnClair } from '../ui/nomDuPlan';
import { SOLAIRES } from '../ui/solaires';
import { COCHE_CLAIRE, COULEUR_PERSONNALISEE, MUR_RELEVE, PEINTURES, PEINTURE_DEFAUT, estCouleurLibre, hexDePeinture, type Peinture } from '../ui/peintures';
import { teintesDuMeuble } from '../ui/couleurDuMeuble';
import { SOLS, SOL_DEFAUT, TEINTES_MEUBLES, TEINTE_ORIGINE, cleDeTeinte, hexDeTeinte } from '../ui/habillage';
import { jamaisDeMoquette, solDEau } from '../ui/maquette';
import { lireHex } from '../ui/couleurLibre';
import { NuancierLibre } from './NuancierLibre';
import { SigneDesMeubles } from './PlanMeuble';
import { VignetteMeuble } from './VignetteMeuble';
import { ReglagesMeuble } from './ReglagesMeuble';
import { reglagesDuMeuble } from '../geometry/reglagesDuMeuble';
import { nomDansLaPile } from '../geometry/empiles';
import { nomDuMeuble } from '../geometry/furniture';
import { AMBIANCES } from '../geometry/ambiances';
import { laTeinteSeVoit } from '../geometry/modeles3d';
import { seFixeAuMur } from '../geometry/catalogue';
import { pointInPolygon } from '../geometry/appearance';
import { lampesDeLaPiece } from '../geometry/lampes';
import { useScanStore } from '../store/scanStore';
import { ecartEnClair, niveauDe, nomDuNiveau, roomParts, solDesMurs } from '../geometry/floorplan';
import { projeterParLaCamera } from '../geometry/maquette3d';
import { loinDuMur, meubleSousLeDoigt, pointDuMur, rayonDuDoigt, solSousLeDoigt, type FaceDePose } from '../geometry/poserAuMur';
import { useImageSansLogo } from '../store/accountStore';
import { RAPPORT, usePriseDeVue, type FormatImage } from '../ui/partageRendu';
import { alerte } from '../ui/alerte';
import { DEFAULT_VIEW3D, Iso3DView, type PlanDAvant, type View3DParams, type VueDeLaMaquette } from './Iso3DView';
import { facesDeLaPiece, type MurTouche } from './mur/useMurEn3D';
import { PLAFOND_BARRE, radius, themedStyles, useTheme, type Palette } from '../theme';
import { Bouton } from './Bouton';
import { ROND } from './BoutonRond';
import { Presse } from './Presse';

/** Une teinte foncée : la coche s'y pose en blanc. */
const sombre = (hex: string) => {
  const v = parseInt(hex.slice(1), 16);
  if (!isFinite(v)) return false;
  return 0.299 * ((v >> 16) & 255) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255) < 140;
};

/** Le nom d'un meuble : voir `geometry/furniture`. */
export { nomDuMeuble };

/*
  LA PIÈCE TOURNE SOUS LES YEUX — relevé du patron : « améliore cette option
  décorer pour voir en temps réel les changements avec une vue 3D
  tournante ». La maquette elle-même, réduite à la pièce qu'on décore
  (`focusRoomId`), qui tourne d'un tour lent ; un doigt la reprend, et elle
  repart seule deux secondes et demie après. Elle vit à part : vingt images
  par seconde n'ont pas à redessiner tout le nuancier.

  ET ELLE SE TAIT QUAND ON CHOISIT — relevé du patron : « le scroll des
  éléments est trop capricieux ». Vingt images par seconde de maquette
  occupaient le fil de l'application pendant qu'on faisait défiler les
  teintes : le doigt accrochait. Un toucher dans la liste l'arrête, comme
  un toucher sur elle (`repos`).

  LES MURS DE DEVANT S'EFFACENT — « les murs avant sont gênants » : la
  maquette est en écorché, quoi qu'on ait réglé ailleurs, et cadrée plus
  serré (« modèle trop petit »).
*/
/*
  AU TEMPS, PLUS À LA MINUTERIE — revue de lisibilité : un `setInterval` de
  50 ms avançait d'un pas FIXE ; le fil occupé, les pas se perdaient et la
  pièce saccadait. Elle tourne maintenant à l'image (`requestAnimationFrame`)
  d'un angle proportionnel au temps écoulé — 24° par seconde, le même tour
  lent qu'avant —, et ne se redessine qu'une fois le vingtième de seconde
  passé : le coût de la maquette reste celui qu'il était (voir plus haut).
  Et « Réduire les animations » l'arrête tout à fait : on la tourne au doigt.
*/
export const DEGRES_PAR_SECONDE = 24;
const IMAGE_MIN = 50;
/** Le temps de s'arrêter, et de repartir, sans à-coup (ms). */
const EN_DOUCEUR = 600;
/** Pour comparer des dispositions : vu de plus haut, le mur de devant ne barre plus les meubles. */
const DE_PLUS_HAUT = 33;
const REPOS_APRES_LE_DOIGT = 2500;
// En perspective, le coin avant vient vers l'œil : au-delà, il sortait par le bas en tournant.
const ZOOM_DECOR = 1.16;
/*
  LA PHOTO, SOUS UN BEL ANGLE — revue « découvreurs » (influenceuse déco) :
  une image partagée ne se prend pas au hasard du tour. Le temps de la
  capture, la pièce s'arrête de tourner et se pose de trois quarts, à
  l'angle par défaut de la maquette, recentrée ; elle repart ensuite d'où
  elle était.
*/
/*
  … ET ENTIÈRE — tour 3, testeur 3D : au zoom de l'aperçu, le coin haut des
  murs et le coin bas du sol sortaient de l'image. La maquette tient dans une
  sphère de 0,44 × le petit côté (`Iso3DView`) : à 1,13 elle touche le bord
  sans le passer, quelle que soit la pièce.
*/
export const ZOOM_PHOTO = 1.13;
export const VUE_PHOTO: View3DParams = { ...DEFAULT_VIEW3D, tilt: 50, zoom: ZOOM_PHOTO };

/** « Réduire les animations », lu au système et suivi s'il change. */
export function useMoinsDeMouvement(): boolean {
  const [moins, setMoins] = useState(false);
  useEffect(() => {
    let vivant = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((v) => vivant && v && setMoins(true))
      .catch(() => {});
    const abo = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v: boolean) => setMoins(!!v));
    return () => {
      vivant = false;
      abo?.remove?.();
    };
  }, []);
  return moins;
}

export function PieceTournante({
  pieceId,
  niveau,
  repos,
  photo = false,
  essai,
  onAppui,
  meubles,
  fixe = false,
  arretee = false,
  calme = false,
  versLui = null,
  soir,
  avant,
  surCouche,
}: {
  pieceId: string | null;
  niveau?: number;
  /** L'instant du dernier toucher, sur la maquette ou dans la liste. */
  repos: React.MutableRefObject<number>;
  /** Une photo se prend : l'angle de `VUE_PHOTO`, et le rendu que la capture sait lire. */
  photo?: boolean;
  /** Une idée d'éclairage à l'essai (voir `EclairageSheet`). */
  essai?: React.ComponentProps<typeof Iso3DView>['essai'];
  /** Un appui sur la maquette : un mur, pour y poser un objet. */
  onAppui?: React.ComponentProps<typeof Iso3DView>['onAppui'];
  /** Une idée de meubles à l'essai (voir `IdeesMeublesSheet`). */
  meubles?: ObjectData[] | null;
  /** Elle ne tourne qu'au doigt : d'une idée à l'autre, on compare sous le même angle. */
  fixe?: boolean;
  /** Elle s'arrête où elle est : un mur est choisi. */
  arretee?: boolean;
  /** Elle ralentit et s'arrête, puis reprend au même angle : on y vise un mur du doigt (vote 64). */
  calme?: boolean;
  /** Le mur pris au bouton : la pièce tourne jusqu'à ce qu'on l'ait devant soi. */
  versLui?: FaceDePose | null;
  soir?: boolean;
  avant?: PlanDAvant | null;
  surCouche?: React.ComponentProps<typeof Iso3DView>['surCouche'];
}) {
  const [vue, setVue] = useState<View3DParams>({ ...DEFAULT_VIEW3D, tilt: fixe ? DE_PLUS_HAUT : 50, zoom: ZOOM_DECOR });
  const moinsDeMouvement = useMoinsDeMouvement();
  const enPhoto = useRef(photo);
  enPhoto.current = photo;
  /** De 0, arrêtée, à 1, son allure. */
  const allure = useRef(calme ? 0 : 1);
  useEffect(() => {
    if (moinsDeMouvement || fixe || arretee) return;
    if (calme && allure.current === 0) return;
    let id = 0;
    let derniere = Date.now();
    let cumul = 0;
    const image = () => {
      const maintenant = Date.now();
      // Une application revenue du fond ne fait pas un tour d'un coup.
      const dt = Math.min(maintenant - derniere, 250);
      derniere = maintenant;
      if (enPhoto.current || maintenant - repos.current < REPOS_APRES_LE_DOIGT) {
        cumul = 0;
        // Le doigt l'a déjà arrêtée : elle ne finit pas son élan dessous.
        if (calme) allure.current = 0;
      } else {
        cumul += dt;
        if (cumul >= IMAGE_MIN) {
          allure.current = Math.min(1, Math.max(0, allure.current + ((calme ? -1 : 1) * cumul) / EN_DOUCEUR));
          const pas = (DEGRES_PAR_SECONDE * cumul * allure.current) / 1000;
          cumul = 0;
          setVue((v) => ({ ...v, theta: (v.theta + pas) % 360 }));
        }
      }
      if (!calme || allure.current > 0) id = requestAnimationFrame(image);
    };
    id = requestAnimationFrame(image);
    return () => cancelAnimationFrame(id);
  }, [repos, moinsDeMouvement, fixe, arretee, calme]);
  useEffect(() => {
    if (!versLui) return;
    // Un peu de biais : de face, la pièce n'aurait plus de volume.
    const but = (Math.atan2(versLui.nx, versLui.nz) * 180) / Math.PI + 20;
    let id = 0;
    let de = 0;
    const t0 = Date.now();
    setVue((v) => {
      de = v.theta;
      return v;
    });
    const image = () => {
      const k = moinsDeMouvement ? 1 : Math.min(1, (Date.now() - t0) / 420);
      // Par le plus court.
      const ecart = ((((but - de) % 360) + 540) % 360) - 180;
      setVue((v) => ({ ...v, theta: de + ecart * (1 - (1 - k) ** 3) }));
      if (k < 1) id = requestAnimationFrame(image);
    };
    id = requestAnimationFrame(image);
    return () => cancelAnimationFrame(id);
  }, [versLui, moinsDeMouvement]);
  return (
    <Iso3DView
      value={photo ? VUE_PHOTO : vue}
      onChange={(v) => {
        if (enPhoto.current) return;
        repos.current = Date.now();
        setVue(v);
      }}
      // La vue native (Metal) sort noire d'une capture : le rendu en
      // JavaScript la remplace le temps de la photo, comme sur le plan.
      gpu={!photo}
      focusRoomId={pieceId}
      niveau={niveau}
      showMeasures={false}
      showNorth={false}
      decor
      cutaway
      essai={essai}
      onAppui={onAppui}
      meublesEssai={meubles}
      soir={soir}
      avant={avant}
      surCouche={surCouche}
    />
  );
}

/** Le doigt gardé sur la pièce montre celle d'avant (ms) ; il a bougé de tant, il la tourne (points). */
const DOIGT_GARDE = 350;
const DOIGT_BOUGE = 8;

/** Le mur choisi, cerné sur la maquette. */
function ContourDuMur({ face, vue }: { face: FaceDePose; vue: VueDeLaMaquette }) {
  const bords = [...face.plafond].sort((a, b) => a.x - b.x);
  const d = [{ x: 0, h: 0 }, ...(bords[0]?.x > 0.01 ? [{ x: 0, h: bords[0].h }] : []), ...bords, ...(bords.length && bords[bords.length - 1].x < face.len - 0.01 ? [{ x: face.len, h: bords[bords.length - 1].h }] : []), { x: face.len, h: 0 }]
    .map((p, i) => {
      const q = projeterParLaCamera(vue.orbite, pointDuMur(face, p.x, p.h), vue.layout);
      return `${i ? 'L' : 'M'}${q.sx.toFixed(1)} ${q.sy.toFixed(1)}`;
    })
    .join('');
  return (
    <Svg width={vue.layout.w} height={vue.layout.h} style={StyleSheet.absoluteFill} pointerEvents="none" testID="contour-du-mur">
      <Path d={`${d}Z`} fill="none" stroke="#FFFFFF" strokeOpacity={0.9} strokeWidth={5} strokeLinejoin="round" />
      <Path d={`${d}Z`} fill="none" stroke="#1F5BFF" strokeWidth={2.5} strokeLinejoin="round" />
    </Svg>
  );
}

/** Le même mot partout où un mur attend le doigt. */
export const TOUCHEZ_UN_MUR = 'Touchez un mur pour y poser un objet.';

export const MUR_A_PEINDRE = 'Touchez un mur pour le peindre.';

type Onglet = 'ambiances' | 'murs' | 'sol' | 'meubles';

/** Un mur peint à part qui reprend la couleur de sa pièce. */
const COMME_LA_PIECE = 'piece';
const nomDeLAccent = (cle: string | null) => (!cle ? 'Comme la pièce' : estCouleurLibre(cle) ? COULEUR_PERSONNALISEE : PEINTURES.find((p) => p.cle === cle)?.nom);

/** La clé d'un mur ou d'une ambiance sans rien de posé (voir `MUR_RELEVE`). */
const ORIGINE = PEINTURE_DEFAUT;
const nbsp = (texte: string) => texte.replace(/ :/g, '\u00A0:');

/*
  LES AMBIANCES, EN UN APPUI — relevé du patron : « trop compliqué pour
  choisir… fais une refonte intelligente, plus ludique et moderne ». Une
  ambiance pose ensemble les murs, le sol, les teintes des meubles et les
  lampes (voir `geometry/ambiances`) ; on part d'elle, puis on retouche.
  « D'origine » rend la pièce telle que relevée.
*/
export { AMBIANCES };

// Une clé du nuancier, ou une couleur libre (`#RRGGBB`) : `hexDePeinture` lit les deux.
const hexPeinture = (cle: string) => hexDePeinture(cle) ?? MUR_RELEVE.hex;
const hexSol = (cle: string, teinteLibre?: string) =>
  lireHex(teinteLibre) ?? SOLS.find((p) => p.cle === cle)?.hex ?? '#D9CBB4';

/*
  « AUTRE COULEUR… » — relevé du patron : « donne la possibilité de choisir
  beaucoup de couleurs pour meubles, murs, sols, dans une palette de
  sélection RGB ». La dernière pastille de chaque nuancier ouvre le
  sélecteur (`NuancierLibre`), posé sur la couleur du moment ; les teintes
  du nuancier restent devant, en raccourcis.
*/
/** La clé qu'aucune pastille du nuancier ne porte : la couleur est libre. */
const PRISE_LIBRE = '#libre';
/** Les six quartiers de l'arc-en-ciel de la pastille « Autre couleur… ». */
const ARC_EN_CIEL = ['#FF4D4D', '#FFB23F', '#F5E663', '#4CD07D', '#3E8BFF', '#A35BFF'];
const quartier = (i: number, n: number) => {
  const a0 = (i / n) * Math.PI * 2 - Math.PI / 2;
  const a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
  const p = (a: number) => `${(12 + 12 * Math.cos(a)).toFixed(3)} ${(12 + 12 * Math.sin(a)).toFixed(3)}`;
  return `M12 12 L${p(a0)} A12 12 0 0 1 ${p(a1)} Z`;
};

/** La taille des vignettes de meuble dans leur carte, en points. */
export const VIGNETTE_CARTE = { largeur: 92, hauteur: 54 };

export function DecorSheet({
  visible,
  onClose,
  pieceInitiale,
  meubleInitial = null,
  onDecoree,
  onSoir,
  onMeubler,
  onEclairer,
  chercherMur,
  onMur,
  onIdees,
  dejaFaits = 0,
  reprise = false,
  posee = null,
}: {
  visible: boolean;
  onClose: () => void;
  /** La pièce qu'on vient de changer : la visite s'y ouvre (voir `ResultScreen`). */
  onDecoree?: (pieceId: string) => void;
  /** On regarde la pièce le soir, ou de nouveau le jour : la visite qui suit prend la même heure. */
  onSoir?: (soir: boolean) => void;
  /** Ouvrir le catalogue sur cette pièce, qui n'a pas encore de meuble. */
  onMeubler?: (pieceId: string) => void;
  /** Les idées d'éclairage de cette pièce ; on revient ici ensuite. */
  onEclairer?: (pieceId: string) => void;
  /** Le mur sous le doigt, sur la maquette de l'aperçu. */
  chercherMur?: (x: number, y: number, vue: VueDeLaMaquette, accroches?: boolean) => MurTouche | null;
  /** Poser un objet sur ce mur. Absent, rien ne le propose. */
  onMur?: (mur: MurTouche) => void;
  /** Ouvre les idées de meubles de cette pièce. */
  onIdees?: (pieceId: string) => void;
  /** Ce qu'on vient de poser pour cette pièce avant de rouvrir : « Annuler » le défait aussi. */
  dejaFaits?: number;
  /** On y revient, après les lampes, les idées ou un mur : « Avant » reste la pièce de la première ouverture. */
  reprise?: boolean;
  /** Ce qu'on avait en main sur le mur d'où l'on revient. */
  posee?: string | null;
  /** La pièce à décorer d'abord : celle qu'on regarde, ou la première. */
  pieceInitiale?: string | null;
  /** Le meuble qu'on vient de toucher : la feuille s'ouvre sur lui. */
  meubleInitial?: string | null;
}) {
  const c = useTheme();
  const s = getStyles(c);
  const nomDuPlan = useScanStore((st) => nomEnClair(st.scanName));
  const rooms = useScanStore((st) => st.rooms);
  const objects = useScanStore((st) => st.objects);
  const couleursLues = useScanStore((st) => st.showTextures);
  const canUndo = useScanStore((st) => st.canUndo);
  // « Annuler » ne défait que ce qu'on a changé ici (revue « Inès » : il
  // pouvait défaire une retouche du plan faite avant d'ouvrir la feuille).
  /*
    SUR PLUSIEURS NIVEAUX, CHAQUE PIÈCE DIT LE SIEN — correctif de l'audit :
    deux « Chambre » ne se distinguaient pas, et l'aperçu restait celui du
    niveau affiché. Les pièces se rangent par niveau, du rez-de-chaussée en
    montant, puis les sous-sols.
  */
  const plusieursNiveaux = new Set(rooms.map((r) => niveauDe(r))).size > 1;
  const nommees = useMemo(
    () =>
      plusieursNiveaux
        ? [...rooms].sort((a, b) => {
            const rang = (n: number) => (n >= 0 ? n : 100 - n);
            return rang(niveauDe(a)) - rang(niveauDe(b));
          })
        : rooms,
    [rooms, plusieursNiveaux],
  );
  const nomDeLaPiece = (r: (typeof rooms)[number], _i: number) => {
    // Le même numéro que sur le plan, pas celui du tri par niveau.
    const nom = r.name || `Pièce ${rooms.indexOf(r) + 1}`;
    return plusieursNiveaux ? `${nom} · ${nomDuNiveau(niveauDe(r))}` : nom;
  };
  const [pieceId, setPieceId] = useState<string | null>(null);
  const [onglet, setOnglet] = useState<Onglet>('murs');
  const [partout, setPartout] = useState(false);
  /** Les changements faits depuis l'ouverture : « Annuler » ne défait qu'eux. */
  const [faits, setFaits] = useState(0);
  /*
    OÙ EN ÉTAIT L'HISTORIQUE EN ARRIVANT. On peint, on va poser un miroir au mur, on
    revient : le compte repartait de zéro et « Annuler » disparaissait, la peinture et
    le miroir avec lui. Au retour d'un détour, c'est l'historique qu'on compte.
  */
  const reperes = useRef<readonly object[]>([]);
  const peutAnnuler = canUndo && faits > 0;
  /*
    LA PIÈCE CHOISIE NE SE PERD PLUS — relevé du patron : « lorsqu'on change
    de pièce, on revient à la première pièce si on change de couleur ». Elle
    ne se reprend qu'à l'ouverture de la feuille.
  */
  const etaitVisible = useRef(false);
  /** Le soir, lampes allumées. */
  const [soir, setSoir] = useState(false);
  /** Le mur qu'on peint seul : sa pièce, et lui. */
  const [murPris, setMurPris] = useState<MurTouche | null>(null);
  const [versLeMur, setVersLeMur] = useState<FaceDePose | null>(null);
  /** Le plan tel qu'à l'ouverture, et s'il se montre à la place de celui d'aujourd'hui. */
  const ouverture = useRef<PlanDAvant | null>(null);
  const [montreAvant, setMontreAvant] = useState(false);
  /*
    ET SA PASTILLE SE VOIT — ouverte depuis « Pièce isolée : Bureau », la
    feuille décorait bien le Bureau, mais la bande montrait les trois
    premières pièces et aucune n'était prise : on ne savait pas laquelle on
    peignait. La bande amène donc la pastille en vue quand elle se mesure, à
    l'ouverture. UNE fois : ensuite la bande est au doigt, et une pastille
    remesurée plus tard ne doit pas la faire filer sous lui.
  */
  const bande = useRef<ScrollView>(null);
  const aMontrer = useRef<string | null>(null);
  /** Ouverte depuis un meuble : sa pièce arrive, et c'est lui qu'on montre, pas les murs. */
  const versLeMeuble = useRef<{ id: string; piece: string } | null>(null);
  const meubleAMontrer = useRef<string | null>(null);
  const bandeDesMeubles = useRef<ScrollView>(null);
  /** Où est la carte de chaque meuble, pour la montrer quand on touche le meuble dans la pièce. */
  const cartes = useRef(new Map<string, number>());
  const [meubleId, setMeubleId] = useState<string | null>(null);
  useEffect(() => {
    if (visible && !etaitVisible.current) {
      const chezLui = objects.find((o) => o.id === meubleInitial)?.roomId;
      const ou = chezLui ?? (reprise ? pieceId : null) ?? pieceInitiale;
      aMontrer.current = ou ?? null;
      setPieceId(ou ?? nommees[0]?.id ?? null);
      // Chaque ouverture repart des murs, sur la pièce seule (revue « Inès » :
      // « Tout le logement » restait armé d'une fois sur l'autre).
      // Au retour d'un détour, on retrouve l'onglet d'où l'on est parti : une étagère posée
      // depuis « Meubles » ramenait aux couleurs des murs. Et c'est elle qui est choisie.
      // Revenu sans rien poser, c'est encore celui qu'on réglait : sa carte restait hors de vue.
      const ici = (id: string | null) => (reprise && onglet === 'meubles' ? objects.find((o) => o.id === id && o.roomId === ou)?.id : undefined);
      const pose = ici(posee) ?? ici(meubleId);
      if (!reprise || chezLui) {
        setOnglet(chezLui ? 'meubles' : 'murs');
        setMeubleId(chezLui ? meubleInitial : null);
        setMurPris(null);
      } else if (pose) setMeubleId(pose);
      versLeMeuble.current = chezLui && meubleInitial ? { id: meubleInitial, piece: chezLui } : null;
      meubleAMontrer.current = chezLui ? meubleInitial : pose ?? null;
      setPartout(false);
      if (reprise && ouverture.current) setFaits(useScanStore.getState().retouchesDepuis(reperes.current));
      else {
        setFaits(dejaFaits);
        reperes.current = useScanStore.getState().pointsDeReprise();
        const { rooms: r, objects: o, ceiling, fixtures } = useScanStore.getState();
        ouverture.current = { rooms: r, objects: o, ceiling, fixtures };
        setSoir(false);
      }
    }
    etaitVisible.current = visible;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  const piece = nommees.find((r) => r.id === pieceId) ?? nommees[0] ?? null;
  /*
    LES TAPIS SE DÉCORENT AUSSI — revue « Yasmine » : ils n'étaient pas dans
    la liste, alors que la 3D sait les teindre (`tapis`, dans `modeles3d`).
  */
  const meubles = useMemo(
    () => (piece ? objects.filter((o) => o.roomId === piece.id) : []),
    [objects, piece],
  );
  const nLampes = useScanStore((st) => (piece ? lampesDeLaPiece(st, piece.id) : 0));
  const murs = useScanStore((st) => st.walls);
  const nomDe = useCallback((o: ObjectData) => nomDansLaPile(o, objects, solDesMurs(murs), rooms), [objects, murs, rooms]);
  // « Chaise 1 », « Chaise 2 » : deux meubles du même nom se distinguent.
  const nomsDesMeubles = useMemo(() => {
    const total = new Map<string, number>();
    for (const o of meubles) total.set(nomDe(o), (total.get(nomDe(o)) ?? 0) + 1);
    const vu = new Map<string, number>();
    return new Map(
      meubles.map((o) => {
        const nom = nomDe(o);
        if ((total.get(nom) ?? 0) < 2) return [o.id, nom];
        const k = (vu.get(nom) ?? 0) + 1;
        vu.set(nom, k);
        return [o.id, `${nom} ${k}`];
      }),
    );
  }, [meubles, nomDe]);

  const st = useScanStore.getState;
  const { height: hauteurEcran, width: largeurEcran, fontScale } = useWindowDimensions();
  // Deux cartes et trois quarts : quelle que soit la largeur, la suivante dépasse. Tablette : une feuille de 560.
  const carteMeuble = largeurEcran > 620 ? 112 : Math.round((largeurEcran - BORD - 16) / 2.75);
  // L'aperçu prend un bon quart de l'écran : on décore ce qu'on voit, et
  // tout le reste tient en dessous sans se marcher dessus.
  /** La plus grande hauteur prise par le corps, tous onglets confondus. */
  const [plancher, setPlancher] = useState(0);
  const hauteurApercu = Math.round(
    hauteurEcran < 700 ? Math.max(150, hauteurEcran * 0.22) : Math.min(320, Math.max(180, hauteurEcran * 0.29)),
  );
  /*
    LA PHRASE AU-DESSUS DE LA PIÈCE, PAS DESSUS — superviseur design, 02/01/2027 :
    en tournant, le coin du mur touchait « Touchez un mur… ». Elle prend le blanc
    sous les pièces, la maquette garde sa place ; en gros caractères, elle a deux
    lignes, et la maquette descend d'autant.
  */
  const corpsDuMot = CORPS_DU_MOT * Math.min(Math.max(1, fontScale), 1.3);
  const deuxLignes = largeurDuMot(TOUCHEZ_UN_MUR) * corpsDuMot > largeurEcran - 2 * BORD - 2 * COTE_DU_MOT;
  const hautDeLaPiece = BLANC_DE_LA_PHRASE + Math.ceil(((deuxLignes ? 2 : 1) * corpsDuMot - CORPS_DU_MOT) * 1.25);
  const repos = useRef(0);
  /*
    PARTAGER LA PIÈCE DÉCORÉE — revue « découvreurs » : « la vue de la pièce
    dans Décorer est la plus belle image de l'app, et elle ne peut pas
    sortir ». La mécanique de l'image du plan (`usePriseDeVue`) : un cadre
    carré par défaut (les réseaux), 4:3 à l'appui long (une annonce), un fond
    propre, la pièce et son ambiance en légende, le logo sur l'image
    gratuite — pas de barrière : c'est une signature.
  */
  const estPro = useImageSansLogo();
  const { capturant, prete, prendre } = usePriseDeVue();
  const cadre = useRef<View>(null);
  const largeurApercu = useRef(0);
  /** La hauteur mesurée du cadre : la photo l'attend (voir `usePriseDeVue`). */
  const hauteurCadre = useRef(0);
  const partager = (format: FormatImage) => {
    if (!piece) return;
    // Envoyé, l'exemple ou un logement tout prêt est à quelqu'un : il se garde.
    if (!useScanStore.getState().currentSaveId) useScanStore.getState().commitCurrent();
    prendre(cadre, format, () => {
      const w = largeurApercu.current;
      return w > 0 ? { w, h: w / RAPPORT[format] } : null;
    }, () => Math.abs(hauteurCadre.current - largeurApercu.current / RAPPORT[format]) < 1);
  };
  const choisirFormat = () => {
    if (!piece) return;
    haptic('leger');
    alerte('Format de l’image', undefined, [
      { label: 'Carré · réseaux sociaux', onPress: () => partager('carre') },
      { label: 'Paysage 4:3 · annonce', onPress: () => partager('paysage') },
    ]);
  };
  /*
    LA PIÈCE D'AVANT, SOUS LE DOIGT — gardé sur l'aperçu sans bouger, il montre la
    pièce telle qu'à l'ouverture ; levé, il rend la nouvelle. Rien ne s'écrit. Qui
    bouge tourne la pièce, qui touche brièvement choisit un mur.
  */
  const change = useScanStore((x) => {
    const o = ouverture.current;
    return !!o && (o.rooms !== x.rooms || o.objects !== x.objects || o.ceiling !== x.ceiling || o.fixtures !== x.fixtures);
  });
  const doigt = useRef<{ x: number; y: number; minuterie: ReturnType<typeof setTimeout> } | null>(null);
  /** Ce doigt-là a montré l'avant : en se levant, il ne choisit pas de mur. */
  const aMontreAvant = useRef(false);
  const boutonTenu = useRef(false);
  const oublierLeDoigt = useCallback(() => {
    if (doigt.current) clearTimeout(doigt.current.minuterie);
    doigt.current = null;
    setMontreAvant(false);
  }, []);
  const lacherLAvant = () => {
    oublierLeDoigt();
    repos.current = Date.now();
  };
  // La feuille s'ouvre ou change de pièce : plus de doigt, et la pièce tourne aussitôt.
  useEffect(() => {
    if (repos.current === Infinity) repos.current = 0;
    return oublierLeDoigt;
  }, [visible, piece?.id, oublierLeDoigt]);
  const montrerLAvant = () => {
    aMontreAvant.current = true;
    // La pièce ne repart pas sous le doigt.
    repos.current = Infinity;
    haptic('leger');
    setMontreAvant(true);
  };
  const surLApercu = {
    onTouchStart: (e: GestureResponderEvent) => {
      // Un doigt posé, même immobile, arrête le tour (revue « Hugo »).
      lacherLAvant();
      aMontreAvant.current = false;
      const { touches, pageX, pageY } = e.nativeEvent;
      if (!change || (touches?.length ?? 1) > 1) return;
      doigt.current = { x: pageX, y: pageY, minuterie: setTimeout(montrerLAvant, DOIGT_GARDE) };
    },
    onTouchMove: (e: GestureResponderEvent) => {
      const d = doigt.current;
      if (aMontreAvant.current) return;
      repos.current = Date.now();
      if (d && Math.hypot(e.nativeEvent.pageX - d.x, e.nativeEvent.pageY - d.y) > DOIGT_BOUGE) lacherLAvant();
    },
    onTouchEnd: lacherLAvant,
    onTouchCancel: lacherLAvant,
  };
  /** Le sélecteur libre ouvert, et pour quoi. */
  const [libre, setLibre] = useState<Onglet | null>(null);
  /** Un doigt dans le sélecteur : la liste ne défile pas sous lui. */
  const [geste, setGeste] = useState(false);
  const corps = useRef<ScrollView>(null);
  const versLeSelecteur = useRef(false);
  // Une autre pièce : on repart des murs, sans meuble choisi.
  useEffect(() => {
    const vers = versLeMeuble.current;
    if (vers) {
      // Sa pièce est là : la suivante, choisie à la main, repartira des murs.
      if (vers.piece === piece?.id) versLeMeuble.current = null;
      return;
    }
    setOnglet((o) => (o === 'ambiances' ? o : 'murs'));
    setMeubleId(null);
  }, [piece?.id]);
  // Un autre onglet, un autre meuble, une autre pièce : le sélecteur se referme.
  useEffect(() => {
    setLibre(null);
    setGeste(false);
  }, [onglet, meubleId, piece?.id, visible]);
  const meuble = meubles.find((o) => o.id === meubleId) ?? meubles[0] ?? null;
  const peinture = piece
    ? piece.peinture
      ? estCouleurLibre(piece.peinture)
        ? { cle: piece.peinture, nom: COULEUR_PERSONNALISEE, hex: piece.peinture }
        : PEINTURES.find((p) => p.cle === piece.peinture) ?? { cle: piece.peinture, nom: 'Teinte inconnue', hex: MUR_RELEVE.hex }
      : MUR_RELEVE
    : undefined;
  const solDuNuancier = piece
    ? SOLS.find((p) => p.cle === (piece.sol ?? SOL_DEFAUT)) ?? { cle: piece.sol ?? '', nom: 'Sol inconnu', hex: '#D9CBB4', motif: null }
    : undefined;
  /*
    LA TEINTE LIBRE DU SOL garde sa matière : « Chêne clair, teinte libre »
    reste un parquet, repeint.
  */
  const solLibre = lireHex(piece?.solTeinte);
  const sol =
    solDuNuancier && solLibre
      ? {
          ...solDuNuancier,
          hex: solLibre,
          nom: solDuNuancier.cle === SOL_DEFAUT ? COULEUR_PERSONNALISEE : `${solDuNuancier.nom}, teinte libre`,
        }
      : solDuNuancier;
  /*
    UNE TEINTE HORS NUANCIER SE DIT — revue « Hugo » : « D’origine » se
    cochait sur un meuble peint d'une couleur que le nuancier ne connaît pas.
  */
  const pastilleDe = (o: ObjectData) => {
    const teinte = o.teinte ?? o.accord?.teinte;
    if (teinte && !TEINTES_MEUBLES.some((t) => t.hex.toLowerCase() === teinte.toLowerCase())) {
      return { cle: PRISE_LIBRE, nom: o.teinte ? COULEUR_PERSONNALISEE : 'Couleur du style', hex: teinte };
    }
    return teintesDuMeuble(o, couleursLues).find((p) => p.cle === (teinte ? cleDeTeinte(teinte) : TEINTE_ORIGINE));
  };

  /** Un changement compté seulement s'il change quelque chose. */
  const compter = (fait: () => void) => {
    const avant = st().rooms;
    const avantMeubles = st().objects;
    const avantLampes = st().ceiling;
    fait();
    if (st().rooms === avant && st().objects === avantMeubles && st().ceiling === avantLampes) return;
    setFaits((n) => n + 1);
    if (piece) onDecoree?.(piece.id);
  };
  /*
    « TOUT LE LOGEMENT » VAUT AUSSI POUR LES MURS ET LE SOL — et pour une
    couleur libre : la même teinte partout, en UN geste qu'« Annuler » défait.
  */
  /** Le mur choisi, tant qu'il est à cette pièce et toujours là. */
  const mur = murPris && murPris.piece === piece?.id && murPris.face.murs.every((id) => piece.wallIds?.includes(id)) ? murPris : null;
  const accent = mur ? piece!.accents?.[mur.face.mur] ?? null : null;
  const choisirMur = (m: MurTouche | null, parBouton = false) => {
    setMurPris(m);
    setVersLeMur(m && parBouton ? m.face : null);
    if (m) {
      setPieceId(m.piece);
      setPartout(false);
    }
  };
  /** « Un mur » : le premier, puis le suivant ; le doigt, lui, prend celui qu'il touche. */
  const murSuivant = () => {
    if (!piece) return;
    const tous = facesDeLaPiece(piece.id);
    if (tous.length === 0) return;
    const i = mur ? tous.findIndex((f) => f.face.mur === mur.face.mur) : -1;
    const { face, vers } = tous[(i + 1) % tous.length];
    choisirMur({ piece: piece.id, face, vers, ici: { x: face.len / 2, y: 1.4 } }, true);
    AccessibilityInfo.announceForAccessibility?.(`Mur de ${ecartEnClair(face.len)}`);
  };
  const visees = (roomId: string) => (partout ? nommees.map((r) => r.id) : [roomId]);
  const peindre = (roomId: string, cle: string) =>
    compter(() => {
      if (mur) return st().setMursAccent(roomId, mur.face.murs, cle === COMME_LA_PIECE ? null : cle);
      const voulue = cle === ORIGINE ? null : cle;
      const r = rooms.find((x) => x.id === roomId);
      // La couleur déjà prise, touchée encore : les murs peints à part la reprennent.
      if (!partout && r?.accents && (r.peinture ?? null) === voulue) return st().setMursAccent(roomId, Object.keys(r.accents), null);
      st().setPeintureDesPieces(visees(roomId), voulue);
    });
  const poserSol = (roomId: string, cle: string) =>
    compter(() => st().setSolDesPieces(visees(roomId), cle === SOL_DEFAUT ? null : cle));
  const teinterSol = (roomId: string, hex: string) => compter(() => st().setSolTeinteDesPieces(visees(roomId), hex));
  /** Un parquet, une moquette : là où l'eau ou la pluie tombe, un style mis partout n'en pose pas. */
  const estSec = (sol: string) => sol === 'moquette' || SOLS.find((x) => x.cle === sol)?.motif === 'parquet';
  const auCarrelage = (r: (typeof rooms)[number]) => solDEau(r, objects.filter((o) => o.roomId === r.id));
  /** L'ambiance, sur la pièce — ou sur tout le logement. */
  const appliquer = (a: { peinture: string; sol: string }) => {
    if (!piece) return;
    haptic('succes');
    compter(() =>
      st().appliquerAmbiance(
        (partout ? nommees : [piece]).map((r) => r.id),
        a.peinture === ORIGINE ? null : a.peinture,
        a.sol === SOL_DEFAUT ? null : a.sol,
        partout && estSec(a.sol) ? nommees.filter(auCarrelage).map((r) => r.id) : [],
      ),
    );
  };
  /** Le hasard : une teinte de mur et un sol qui ne sont pas ceux d'avant. */
  const surprise = () => {
    if (!piece) return;
    const murs = PEINTURES.filter((p) => p.cle !== (piece.peinture ?? ORIGINE));
    // Sur tout le logement, le même sol va aussi dans la salle d'eau.
    const seche = (partout ? nommees : [piece]).every((r) => !jamaisDeMoquette(r, objects.filter((o) => o.roomId === r.id)));
    const sols = SOLS.filter((p) => p.cle !== SOL_DEFAUT && p.cle !== (piece.sol ?? SOL_DEFAUT) && (seche || p.cle !== 'moquette'));
    appliquer({
      peinture: murs[Math.floor(Math.random() * murs.length)].cle,
      sol: sols[Math.floor(Math.random() * sols.length)].cle,
    });
  };
  const ambianceActuelle = piece
    ? AMBIANCES.find(
        (a) => a.peinture === (piece.peinture ?? ORIGINE) && ((!piece.solTeinte && a.sol === (piece.sol ?? SOL_DEFAUT)) || (piece.ambiance === a.cle && estSec(a.sol) && auCarrelage(piece))),
      )
    : undefined;

  /** Une grille de pastilles : la coche sur celle qui est prise, qui grossit. */
  const nuancier = (
    liste: (Peinture & { motif?: 'parquet' | 'carrelage' | null })[],
    prise: string,
    dire: (p: Peinture) => string,
    choisir: (cle: string) => void,
    taille = 46,
    autre?: { hex: string; actif: boolean; quoi: string; ouvert: boolean; ouvrir: () => void },
  ) => (
    <View style={s.nuancier}>
      {liste.map((p) => {
        const on = p.cle === prise;
        /*
          LE NOM SOUS LE ROND — revue « Chloé » : sept blancs et beiges
          indiscernables sur fond blanc, et rien pour dire « vert sauge et
          chêne clair » à quelqu'un.
        */
        return (
          <View key={p.cle} style={s.teinte}>
            {/* La touche tient ses propres échelles : c'est ce qui l'entoure qui la grossit. */}
            <View style={on && s.pastilleChoisie}>
            <Presse
              accessibilityRole="button"
              accessibilityLabel={dire(p)}
              accessibilityState={{ selected: on }}
              hitSlop={4}
              onPress={() => {
                haptic('leger');
                choisir(p.cle);
              }}
              style={[s.pastille, { width: taille, height: taille, borderRadius: taille / 2, backgroundColor: p.hex }, on && { borderColor: c.blue, borderWidth: 3 }]}>
              {p.motif ? (
                <Svg width={taille} height={taille} viewBox="0 0 24 24" style={StyleSheet.absoluteFill}>
                  {p.motif === 'parquet'
                    ? [6, 12, 18].map((y) => <Path key={y} d={`M0 ${y} H24`} stroke="#00000026" strokeWidth={0.8} />)
                    : [8, 16].flatMap((k) => [
                        <Path key={`h${k}`} d={`M0 ${k} H24`} stroke="#FFFFFF99" strokeWidth={0.9} />,
                        <Path key={`v${k}`} d={`M${k} 0 V24`} stroke="#FFFFFF99" strokeWidth={0.9} />,
                      ])}
                </Svg>
              ) : null}
              {on && (
                <Svg width={taille * 0.5} height={taille * 0.5} viewBox="0 0 24 24">
                  <Path
                    d={SOLAIRES.coche}
                    fill="none"
                    stroke={sombre(p.hex) ? '#FFFFFF' : COCHE_CLAIRE}
                    strokeWidth={2.6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              )}
            </Presse>
            </View>
            {/* Un mot seul se resserre : agrandi, « D'origine » se coupait en « D'origin / e ». */}
            {/* Toucher le nom choisit aussi ; il est déjà annoncé par le rond. */}
            <Text
              style={[s.teinteNom, on && s.teinteNomPrise]}
              suppressHighlighting
              accessible={false}
              onPress={() => {
                haptic('leger');
                choisir(p.cle);
              }}
              numberOfLines={p.nom.includes(' ') ? 2 : 1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              maxFontSizeMultiplier={PLAFOND_BARRE}>
              {p.nom}
            </Text>
          </View>
        );
      })}
      {autre ? (
        <View style={s.teinte}>
          <View style={(autre.actif || autre.ouvert) && s.pastilleChoisie}>
          <Presse
            accessibilityRole="button"
            accessibilityLabel={`${autre.quoi} : autre couleur…`}
            accessibilityHint="Ouvre le sélecteur de couleur RGB"
            accessibilityState={{ selected: autre.actif, expanded: autre.ouvert }}
            hitSlop={4}
            testID={`autre-couleur-${onglet}`}
            onPress={() => {
              haptic('leger');
              autre.ouvrir();
            }}
            style={[s.pastille, { width: taille, height: taille, borderRadius: taille / 2 }, (autre.actif || autre.ouvert) && { borderColor: c.blue, borderWidth: 3 }]}>
            {/* L'arc-en-ciel, et la couleur libre du moment au cœur. */}
            <Svg width={taille} height={taille} viewBox="0 0 24 24" style={StyleSheet.absoluteFill}>
              {ARC_EN_CIEL.map((t, i) => (
                <Path key={t} d={quartier(i, ARC_EN_CIEL.length)} fill={t} />
              ))}
            </Svg>
            <View
              style={[
                s.autreCoeur,
                { width: taille * 0.5, height: taille * 0.5, borderRadius: taille * 0.25 },
                { backgroundColor: autre.actif ? autre.hex : c.surface },
              ]}>
              {autre.actif ? null : (
                <Svg width={taille * 0.3} height={taille * 0.3} viewBox="0 0 24 24">
                  <Path d="M12 5v14M5 12h14" stroke={c.ink} strokeWidth={3} strokeLinecap="round" />
                </Svg>
              )}
            </View>
          </Presse>
          </View>
          <Text
            style={[s.teinteNom, autre.actif && s.teinteNomPrise]}
            numberOfLines={2}
            maxFontSizeMultiplier={PLAFOND_BARRE}
            suppressHighlighting
            accessible={false}
            onPress={() => {
              haptic('leger');
              autre.ouvrir();
            }}>
            {autre.actif ? autre.hex.toUpperCase() : 'Autre…'}
          </Text>
        </View>
      ) : null}
    </View>
  );

  /** Ouvre (ou referme) le sélecteur libre de l'onglet, et y fait défiler la liste. */
  const basculerLibre = (quoi: Onglet) => {
    setLibre((l) => {
      const ouvre = l !== quoi;
      versLeSelecteur.current = ouvre;
      return ouvre ? quoi : null;
    });
  };
  /** Le sélecteur libre, sous le nuancier de l'onglet. */
  const selecteur = (titre: string, initiale: string, appliquerTel: (hex: string) => void) => {
    /*
      LA MÊME COULEUR NE CHANGE RIEN — ouvrir le sélecteur sur « Vert sauge »
      et valider sans y toucher ne doit pas changer la clé du nuancier en
      couleur libre (ni compter un geste). Sauf sur « Tout le logement » :
      c'est alors étendre la couleur aux autres pièces.
    */
    const appliquer = (hex: string) => {
      if (!partout && hex.toUpperCase() === initiale.toUpperCase()) return;
      appliquerTel(hex);
    };
    return (
      <View
        key={`libre-${onglet}-${piece?.id ?? ''}-${meuble?.id ?? ''}`}
        onLayout={(e) => {
          if (!versLeSelecteur.current) return;
          versLeSelecteur.current = false;
          corps.current?.scrollTo?.({ y: Math.max(0, e.nativeEvent.layout.y - 8), animated: true });
        }}>
        <NuancierLibre
          titre={titre}
          initiale={initiale}
          onGeste={setGeste}
          onLacher={appliquer}
          onAppliquer={(hex) => {
            appliquer(hex);
            setLibre(null);
            setGeste(false);
          }}
          onFermer={() => {
            setLibre(null);
            setGeste(false);
          }}
          enTete={onglet !== 'meubles' ? portee() : null}
        />
      </View>
    );
  };

  /**
   * « Cette pièce » / « Toutes », CÔTE À CÔTE — planche acceptée par le patron
   * (31/12/2026). Un seul mot qui changeait à l'appui ne disait pas qu'il y
   * avait un choix : aucun des deux lecteurs neufs n'y a touché.
   */
  const portee = () => {
    const choix = [
      ...(onglet === 'murs' && chercherMur ? ['mur' as const] : []),
      'piece' as const,
      ...(nommees.length > 1 ? ['toutes' as const] : []),
    ];
    if (choix.length < 2) return null;
    return (
      <View style={s.portee}>
        {choix.map((x) => {
          const pris = x === (mur && onglet === 'murs' ? 'mur' : partout ? 'toutes' : 'piece');
          return (
            <Presse
              key={x}
              accessibilityRole="button"
              accessibilityLabel={x === 'toutes' ? 'Toutes les pièces' : x === 'piece' ? 'Cette pièce' : mur ? `Ce mur, ${ecartEnClair(mur.face.len)}` : 'Un mur'}
              accessibilityHint={x === 'mur' && mur ? 'Passer au mur suivant' : undefined}
              accessibilityState={{ selected: pris }}
              hitSlop={{ top: 10, bottom: 10 }}
              style={[s.porteeCase, pris && s.porteeOn]}
              onPress={() => {
                haptic('leger');
                if (x === 'mur') return murSuivant();
                choisirMur(null);
                setPartout(x === 'toutes');
              }}>
              <Text style={[s.porteeTexte, pris && s.porteeTexteOn]} maxFontSizeMultiplier={PLAFOND_BARRE}>
                {x === 'toutes' ? 'Toutes' : x === 'piece' ? 'Cette pièce' : mur ? 'Ce mur' : 'Un mur'}
              </Text>
            </Presse>
          );
        })}
      </View>
    );
  };

  /*
    QUATRE TUILES, CE QU'ON CHANGE — la refonte. Les puces des pièces, les
    onglets et les nuanciers se chevauchaient dans la feuille (relevé du
    patron, capture à l'appui) : trois bandes souples se disputaient une
    hauteur fixe. Chaque bande a maintenant sa hauteur ; seule la liste du
    bas défile. Une tuile montre sa teinte du moment, en grand : on sait ce
    qui est pris avant d'ouvrir.
  */
  /*
    CINQ TUILES : chacune a la place de son mot. À parts égales, « Meubles » se
    coupait quand « Sol » avait de l'air. En grands caractères, la valeur
    descend sous le titre du nuancier, et le nom reste entier.
  */
  const grandTexte = fontScale > 1.15;
  const place = (nom: string) => ({ flexGrow: (grandTexte ? PLACE_EN_GRAND : PLACE_DU_MOT)[nom] ?? 1 });
  const titre = (mot: string, pris: string | undefined) => (
    <View style={s.titreEtPris}>
      <Text accessibilityRole="header" style={[s.section, s.sectionEnLigne]} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE}>
        {nbsp(mot)}
      </Text>
      {grandTexte && pris ? (
        <Text style={s.prisEnGrand} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE}>
          {pris}
        </Text>
      ) : null}
    </View>
  );
  /** Chaque onglet s'ouvre en haut : il gardait le défilement du précédent. */
  const allerA = (cle: Onglet) => {
    if (onglet !== cle) corps.current?.scrollTo?.({ y: 0, animated: false });
    setOnglet(cle);
  };
  const tuile = (cle: Onglet, nom: string, valeur: string, visuel: React.ReactNode, ouvre?: () => void) => {
    const pris = onglet === cle;
    return (
      <Presse
        key={cle}
        accessibilityRole={ouvre ? 'button' : 'tab'}
        accessibilityLabel={nom}
        accessibilityState={{ selected: pris }}
        style={[s.tuile, place(nom), pris && s.tuilePrise]}
        onPress={() => {
          haptic('leger');
          if (ouvre) return ouvre();
          allerA(cle);
        }}>
        {visuel}
        {/* L'onglet a une hauteur fixe : au-delà du plafond, la valeur poussait le nom dehors. */}
        <Text
          style={[s.tuileNom, pris && s.tuileNomPris]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          maxFontSizeMultiplier={PLAFOND_BARRE}>
          {nom}
        </Text>
        {grandTexte ? null : (
          <Text style={s.tuileValeur} numberOfLines={2} maxFontSizeMultiplier={PLAFOND_BARRE}>
            {valeur}
          </Text>
        )}
      </Presse>
    );
  };
  const rondTuile = (hex: string, motif?: 'parquet' | 'carrelage' | null, icone?: string) => (
    <View style={[s.tuileRond, { backgroundColor: hex }]}>
      {motif ? (
        <Svg width={30} height={30} viewBox="0 0 24 24" style={StyleSheet.absoluteFill}>
          {motif === 'parquet'
            ? [6, 12, 18].map((y) => <Path key={y} d={`M0 ${y} H24`} stroke="#00000026" strokeWidth={0.8} />)
            : [8, 16].flatMap((k) => [
                <Path key={`h${k}`} d={`M0 ${k} H24`} stroke="#FFFFFF99" strokeWidth={0.9} />,
                <Path key={`v${k}`} d={`M${k} 0 V24`} stroke="#FFFFFF99" strokeWidth={0.9} />,
              ])}
        </Svg>
      ) : null}
      {icone ? (
        <Svg width={18} height={18} viewBox="0 0 24 24">
          <Path d={icone} fill={sombre(hex) ? '#FFFFFF' : COCHE_CLAIRE} fillRule="evenodd" />
        </Svg>
      ) : null}
    </View>
  );

  /** Ce que porte ce qu'on peint : le mur choisi, ou la pièce. */
  const prise = mur ? accent : piece?.peinture ?? null;
  const hexDuMur = (mur && hexDePeinture(accent ?? undefined)) || (peinture?.hex ?? MUR_RELEVE.hex);
  const auSoir = soir && nLampes > 0;
  const direLHeure = useRef(onSoir);
  direLHeure.current = onSoir;
  useEffect(() => direLHeure.current?.(auSoir), [auSoir]);
  const appuiSurLApercu = (x: number, y: number, v: VueDeLaMaquette): boolean => {
    if (aMontreAvant.current) return true;
    const m = chercherMur?.(x, y, v, onglet !== 'murs') ?? null;
    /*
      CE QU'ON TOUCHE S'OUVRE — liste des impasses (02/01/2027) : un meuble au sol, le
      plancher ne répondaient pas. Le meuble devant le mur se choisit, le sol mène à ses
      revêtements. Sous « Murs », on vise un mur : le meuble ne compte que s'il n'y en a pas.
    */
    const rayon = v.orbite ? rayonDuDoigt(v.orbite, { sx: x, sy: y }, v.layout) : null;
    const touche = !rayon || (onglet === 'murs' && (m || mur)) ? null : meubleSousLeDoigt(rayon, meubles.filter((o) => !seFixeAuMur(o.modele)), solDesMurs(murs));
    if (rayon && touche && (!m || touche.loin < loinDuMur(rayon, m.face))) {
      haptic('leger');
      const la = cartes.current.get(touche.meuble.id);
      if (onglet !== 'meubles') meubleAMontrer.current = touche.meuble.id;
      else if (la !== undefined) bandeDesMeubles.current?.scrollTo?.({ x: Math.max(0, la - BORD - 40), animated: true });
      setMeubleId(touche.meuble.id);
      allerA('meubles');
      return true;
    }
    const p = m || !rayon || (onglet === 'murs' && mur) ? null : solSousLeDoigt(rayon);
    if (p && piece && pointInPolygon(p, roomParts(murs, rooms).find((r) => r.roomId === piece.id)?.surface?.pts ?? [])) {
      haptic('leger');
      allerA('sol');
      return true;
    }
    if (onglet === 'murs') {
      if (!m && !mur) return false;
      haptic('leger');
      // Le même mur, ou à côté : on revient à la pièce.
      choisirMur(m && m.face.mur !== mur?.face.mur ? m : null);
      return true;
    }
    if (!m || !onMur) return false;
    haptic('leger');
    onMur(m);
    return true;
  };


  return (
    <SheetShell visible={visible} onClose={onClose} defile={false} styleFeuille={s.feuille}>
      <EnTeteTirable style={s.tete} onTouchStart={() => (repos.current = Date.now())}>
        {/* Le nom du plan : ouverte depuis l'accueil, la feuille cache le sien,
            et l'on pouvait peindre l'exemple en croyant peindre chez soi. */}
        <View style={s.titres}>
          {/* Une ligne : en gros caractères, le mot se cassait en « Décore / r ». */}
          <Text accessibilityRole="header" style={s.titre} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={PLAFOND_BARRE}>
            Décorer
          </Text>
          {!!nomDuPlan && (
            <Text style={s.sousTitre} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE}>
              {nomDuPlan}
            </Text>
          )}
        </View>
        {/*
          DES RONDS, ET SEULEMENT CEUX QUI SERVENT — relevé du patron :
          « Partager » collait à la barre grise du haut, poussé là par un
          « Annuler » le plus souvent éteint. Annuler ne paraît qu'une fois
          qu'il y a quelque chose à défaire, et à gauche des autres : ni
          « Partager » ni la croix ne bougent sous le doigt.
        */}
        {peutAnnuler && (
          <Presse
            accessibilityRole="button"
            accessibilityLabel="Annuler le dernier changement"
            hitSlop={8}
            style={[s.partager, s.rondDeTete, dejaFaits > 0 && s.annulerEnToutesLettres]}
            onPress={() => {
              haptic('leger');
              st().undo();
              setFaits((n) => Math.max(0, n - 1));
            }}>
            <Svg width={20} height={20} viewBox="0 0 24 24">
              <Path d={SOLAIRES.undo} fill={c.ink} fillRule="evenodd" />
            </Svg>
            {/* On vient de promettre « Vous pourrez annuler » : une flèche seule ne tient pas la promesse. */}
            {dejaFaits > 0 ? <Text style={s.motAnnuler} maxFontSizeMultiplier={1.2}>Annuler</Text> : null}
          </Presse>
        )}
        {piece ? (
          <Presse
            accessibilityRole="button"
            accessibilityLabel="Partager une image de la pièce"
            accessibilityHint="Appui long pour choisir carré ou paysage 4:3"
            accessibilityActions={[{ name: 'longpress', label: 'Choisir le format' }]}
            onAccessibilityAction={(e) => e.nativeEvent.actionName === 'longpress' && choisirFormat()}
            accessibilityState={{ busy: !!capturant }}
            hitSlop={8}
            style={[s.partager, s.rondDeTete]}
            onPress={() => partager('carre')}
            onLongPress={choisirFormat}>
            <Svg width={17} height={17} viewBox="0 0 24 24">
              <Path d={SOLAIRES.partage} fill={c.ink} fillRule="evenodd" />
            </Svg>
          </Presse>
        ) : null}
      </EnTeteTirable>

      {nommees.length === 0 ? (
        <Text style={s.vide}>Aucune pièce sur ce plan : dessinez vos pièces sur le plan pour les décorer.</Text>
      ) : (
        <>
          {/* LES PIÈCES, chacune avec ses deux couleurs du moment. */}
          {nommees.length > 1 && (
            <ScrollView
              ref={bande}
              horizontal
              showsHorizontalScrollIndicator={false}
              style={s.pucesBande}
              contentContainerStyle={s.puces}
              onTouchStart={() => {
                repos.current = Date.now();
                aMontrer.current = null;
              }}>
              {nommees.map((r, i) => {
                const prise = r.id === piece?.id;
                return (
                  <Presse
                    key={r.id}
                    accessibilityRole="button"
                    accessibilityLabel={nomDeLaPiece(r, i)}
                    accessibilityState={{ selected: prise }}
                    onLayout={(e) => {
                      if (r.id !== aMontrer.current) return;
                      aMontrer.current = null;
                      // Un bout de la pastille d'avant reste visible : la bande continue à gauche.
                      bande.current?.scrollTo({ x: Math.max(0, e.nativeEvent.layout.x - 24), animated: false });
                    }}
                    style={[s.puce, prise && s.pucePrise]}
                    onPress={() => {
                      haptic('leger');
                      setPieceId(r.id);
                    }}>
                    <View style={s.puceTeintes}>
                      <View style={[s.puceTeinte, { backgroundColor: hexPeinture(r.peinture ?? ORIGINE) }]} />
                      <View style={[s.puceTeinte, s.puceTeinte2, { backgroundColor: hexSol(r.sol ?? SOL_DEFAUT, r.solTeinte) }]} />
                    </View>
                    <View style={s.puceMots}>
                      <Text style={[s.puceTexte, prise && s.puceTextePris]} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE}>
                        {r.name || `Pièce ${rooms.indexOf(r) + 1}`}
                      </Text>
                      {plusieursNiveaux ? (
                        <Text style={[s.puceNiveau, prise && s.puceTextePris]} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE}>
                          {nomDuNiveau(niveauDe(r))}
                        </Text>
                      ) : null}
                    </View>
                  </Presse>
                );
              })}
            </ScrollView>
          )}

          {visible && piece ? (
            <View
              style={[s.apercu, { height: BLANC_DE_LA_PHRASE + hauteurApercu }, capturant && s.apercuPhoto]}
              onLayout={(e) => (largeurApercu.current = e.nativeEvent.layout.width)}>
              {/*
                LE CADRE DE LA PHOTO — le même arbre que l'aperçu, pour que la
                maquette ne se remonte pas : il prend, le temps de la capture,
                la forme de l'image (carré ou 4:3, sur toute la largeur) et
                passe par-dessus les tuiles. Rien d'autre n'y entre.
              */}
              <View
                ref={cadre}
                collapsable={false}
                testID="cadre-photo-decor"
                {...surLApercu}
                onLayout={(e) => (hauteurCadre.current = e.nativeEvent.layout.height)}
                style={
                  capturant
                    ? [
                        s.cadrePhoto,
                        largeurApercu.current > 0
                          ? { height: largeurApercu.current / RAPPORT[capturant] }
                          : { aspectRatio: RAPPORT[capturant] },
                      ]
                    : StyleSheet.absoluteFill
                }>
                <View style={[StyleSheet.absoluteFill, !capturant && { top: hautDeLaPiece }]} testID="piece-a-decorer">
                  <PieceTournante pieceId={piece.id} niveau={niveauDe(piece)} repos={repos} photo={!!capturant} arretee={!!mur} calme={onglet === 'murs'} versLui={versLeMur} soir={auSoir} avant={montreAvant ? ouverture.current : null}
                    onAppui={chercherMur && appuiSurLApercu}
                    surCouche={mur && onglet === 'murs' && !capturant && !montreAvant ? (v) => <ContourDuMur face={mur.face} vue={v} /> : undefined}
                  />
                </View>
                {chercherMur && !capturant && !(mur && onglet === 'murs') && (onglet === 'murs' || onMur) ? (
                  <View style={s.motDuMur} pointerEvents="none">
                    <Text style={s.motDuMurTexte} numberOfLines={2} maxFontSizeMultiplier={1.3}>{onglet === 'murs' ? MUR_A_PEINDRE : TOUCHEZ_UN_MUR}</Text>
                  </View>
                ) : null}
                {capturant ? (
                  <View style={s.legendePhoto} pointerEvents="none">
                    <Text style={s.legendePhotoPiece} numberOfLines={1}>
                      {piece.name || `Pièce ${rooms.indexOf(piece) + 1}`}
                    </Text>
                    {ambianceActuelle && ambianceActuelle.cle !== 'origine' ? (
                      <Text style={s.legendePhotoAmbiance} numberOfLines={1}>
                        {`Style ${ambianceActuelle.nom}`}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
                {/* Le logo signe l'image gratuite, pas celle du Pro (revue « Inès »). */}
                {capturant && !estPro ? (
                  <View style={s.logoPhoto} pointerEvents="none" testID="logo-photo-decor">
                    <Image source={require('../assets/echoplan.png')} style={s.logoPhotoImage} resizeMode="contain" />
                  </View>
                ) : null}
              </View>
              {capturant ? null : (
                <>
                  {change ? (
                    <Presse
                      accessibilityRole="button"
                      accessibilityLabel="Avant"
                      accessibilityHint="Montre la pièce telle qu’à l’ouverture"
                      accessibilityState={{ selected: montreAvant }}
                      hitSlop={6}
                      testID="voir-avant"
                      style={[s.surLaPiece, s.avant, montreAvant && s.surLaPieceOn]}
                      // VoiceOver ne garde pas le doigt : chez lui, un appui montre, le suivant rend.
                      onPressIn={() => {
                        boutonTenu.current = true;
                        montrerLAvant();
                      }}
                      onPressOut={lacherLAvant}
                      onPress={() => {
                        if (!boutonTenu.current) setMontreAvant((v) => !v);
                        boutonTenu.current = false;
                      }}>
                      <Text style={[s.surLaPieceTexte, montreAvant && s.porteeTexteOn]} maxFontSizeMultiplier={1.3}>Avant</Text>
                    </Presse>
                  ) : null}
                  {nLampes > 0 || onEclairer ? (
                    <Presse
                      accessibilityRole="button"
                      accessibilityLabel="Voir la pièce le soir"
                      accessibilityHint={nLampes > 0 ? undefined : 'Aucune lampe ici : ouvre les idées d’éclairage'}
                      accessibilityState={{ selected: auSoir }}
                      hitSlop={6}
                      testID="voir-le-soir"
                      style={[s.surLaPiece, s.soir, auSoir && s.surLaPieceOn]}
                      onPress={() => {
                        haptic('leger');
                        // Sans lampe, le soir serait noir : on en choisit, et l'on revient au soir.
                        setSoir(nLampes === 0 || !soir);
                        if (nLampes === 0) onEclairer?.(piece.id);
                      }}>
                      <Svg width={20} height={20} viewBox="0 0 24 24">
                        <Path d={SOLAIRES.lune} fill={auSoir ? '#FFFFFF' : c.ink} fillRule="evenodd" />
                      </Svg>
                    </Presse>
                  ) : null}
                  {mur && onglet === 'murs' && onMur ? (
                    <Presse
                      accessibilityRole="button"
                      accessibilityLabel="Poser un objet sur ce mur"
                      hitSlop={6}
                      style={[s.surLaPiece, s.poserIci]}
                      onPress={() => onMur(mur)}>
                      <Text style={s.surLaPieceTexte} numberOfLines={1} maxFontSizeMultiplier={1.3}>Poser un objet</Text>
                    </Presse>
                  ) : null}
                </>
              )}
              {prete && !capturant ? (
                <View style={s.prete} pointerEvents="none" testID="image-prete" accessibilityLiveRegion="polite">
                  <Svg width={14} height={14} viewBox="0 0 24 24">
                    <Path d={SOLAIRES.coche} fill="none" stroke={c.blue} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
                  </Svg>
                  <Text style={s.preteTexte}>Image prête</Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {piece && (
            <View style={s.tuiles} accessibilityRole="tablist" onTouchStart={() => (repos.current = Date.now())}>
              {tuile(
                'ambiances',
                // « Ambiance », à côté de « Lampes », se lisait comme un éclairage.
                'Style',
                ambianceActuelle?.nom ?? 'Libre',
                <View style={s.tuileRond}>
                  <View style={[s.demiRond, { backgroundColor: peinture?.hex ?? '#FFFFFF' }]} />
                  <View style={[s.demiRond, { backgroundColor: sol?.hex ?? '#D9CBB4' }]} />
                </View>,
              )}
              {tuile('murs', 'Murs', peinture?.nom ?? '', rondTuile(peinture?.hex ?? '#FFFFFF'))}
              {tuile('sol', 'Sol', sol?.nom ?? '', rondTuile(sol?.hex ?? '#D9CBB4', sol?.motif))}
              {onEclairer ? (
                <Presse
                  key="lampes"
                  accessibilityRole="button"
                  accessibilityLabel="Lampes"
                  style={[s.tuile, place('Lampes')]}
                  onPress={() => {
                    haptic('leger');
                    onEclairer(piece.id);
                  }}>
                  {rondTuile('#FFE2A6', null, AMPOULE)}
                  <Text style={s.tuileNom} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={PLAFOND_BARRE}>
                    Lampes
                  </Text>
                  {grandTexte ? null : (
                    <Text style={s.tuileValeur} numberOfLines={2} maxFontSizeMultiplier={PLAFOND_BARRE}>
                      {nLampes > 0 ? `${nLampes} lampe${nLampes > 1 ? 's' : ''}` : 'Des idées'}
                    </Text>
                  )}
                </Presse>
              ) : null}
              {tuile(
                'meubles',
                'Meubles',
                meubles.length > 0 ? `${meubles.length} meuble${meubles.length > 1 ? 's' : ''}` : onIdees ? 'Des idées' : 'Aucun',
                rondTuile(c.surfaceSunken, null, SOLAIRES.meubles),
                // Vide, elle n'a rien à recolorer : elle mène aux idées, comme « Lampes ».
                meubles.length === 0 && onIdees ? () => onIdees(piece.id) : undefined,
              )}
            </View>
          )}

          <ScrollView
            ref={corps}
            style={s.corps}
            // D'un onglet à l'autre, la fenêtre ne change pas de hauteur sous le doigt.
            onLayout={(e) => {
              const h = e.nativeEvent.layout.height;
              setPlancher((p) => (h > p + 0.5 ? h : p));
            }}
            contentContainerStyle={[s.corpsFond, { minHeight: plancher }]}
            scrollEnabled={!geste}
            keyboardShouldPersistTaps="handled"
            onTouchStart={() => (repos.current = Date.now())}
            onScrollBeginDrag={() => (repos.current = Date.now())}>
            {piece && onglet === 'ambiances' && (
              <>
                <View style={s.ligneTitre}>
                  <Text accessibilityRole="header" style={[s.section, s.sectionEnLigne]} maxFontSizeMultiplier={PLAFOND_BARRE}>Styles</Text>
                  {portee()}
                </View>
                <View style={s.ambiances}>
                  <Presse
                    accessibilityRole="button"
                    accessibilityLabel="Surprise : un style au hasard"
                    style={[s.ambiance, s.ambianceSurprise]}
                    onPress={surprise}>
                    <Text style={s.de} maxFontSizeMultiplier={PLAFOND_BARRE}>🎲</Text>
                    <Text style={[s.ambianceNom, { color: '#FFFFFF' }]} maxFontSizeMultiplier={PLAFOND_BARRE}>Surprise</Text>
                  </Presse>
                  {AMBIANCES.map((a) => {
                    const prise = ambianceActuelle?.cle === a.cle;
                    return (
                      <Presse
                        key={a.cle}
                        accessibilityRole="button"
                        accessibilityLabel={`Style : ${a.nom}`}
                        accessibilityState={{ selected: prise }}
                        style={[s.ambiance, prise && s.ambiancePrise]}
                        onPress={() => appliquer(a)}>
                        {/* Le mur au-dessus, le sol en dessous : la pièce en miniature. */}
                        <View style={s.miniature}>
                          <View style={[s.miniMur, { backgroundColor: hexPeinture(a.peinture) }]} />
                          <View style={[s.miniSol, { backgroundColor: hexSol(a.sol) }]} />
                        </View>
                        <Text style={[s.ambianceNom, prise && s.ambianceNomPris]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={PLAFOND_BARRE}>
                          {a.nom}
                        </Text>
                      </Presse>
                    );
                  })}
                </View>
              </>
            )}
            {piece && onglet === 'murs' && (
              <>
                <View style={s.ligneTitre}>
                  {/* La couleur prise se lit sur la tuile et sur sa coche ; une teinte libre n'a que son numéro. */}
                  {titre(
                    mur ? `Mur de ${ecartEnClair(mur.face.len)}${estCouleurLibre(accent ?? undefined) ? ` : ${accent}` : ''}` : `${chercherMur ? 'Couleur' : 'Couleur des murs'}${estCouleurLibre(piece.peinture) ? ` : ${piece.peinture}` : ''}`,
                    mur ? nomDeLAccent(accent) : peinture?.nom,
                  )}
                  {libre === 'murs' ? null : portee()}
                </View>
                {nuancier(
                  [mur ? { cle: COMME_LA_PIECE, nom: 'Comme la pièce', hex: peinture?.hex ?? MUR_RELEVE.hex } : MUR_RELEVE, ...PEINTURES],
                  prise && estCouleurLibre(prise) ? PRISE_LIBRE : prise ?? (mur ? COMME_LA_PIECE : ORIGINE),
                  (p) => `${mur ? 'Ce mur' : 'Murs'} : ${p.nom}`,
                  (cle) => peindre(piece.id, cle),
                  46,
                  {
                    hex: hexDuMur,
                    actif: estCouleurLibre(prise ?? undefined),
                    quoi: 'Murs',
                    ouvert: libre === 'murs',
                    ouvrir: () => basculerLibre('murs'),
                  },
                )}
                {libre === 'murs' &&
                  selecteur('Autre couleur', hexDuMur, (hex) => peindre(piece.id, hex))}
                {/* Une couleur libre n'a pas de pot au rayon : elle se fait teinter. */}
                {estCouleurLibre(prise ?? undefined) ? (
                  <Text style={s.aide}>Teinte sur mesure : le pot se fait teinter en magasin.</Text>
                ) : null}
              </>
            )}
            {piece && onglet === 'sol' && (
              <>
                <View style={s.ligneTitre}>
                  {titre(`Matière du sol${solLibre ? ` : ${solLibre}` : ''}`, sol?.nom)}
                  {libre === 'sol' ? null : portee()}
                </View>
                {nuancier(
                  SOLS,
                  solLibre ? PRISE_LIBRE : piece.sol ?? SOL_DEFAUT,
                  (p) => `Sol : ${p.nom}`,
                  (cle) => poserSol(piece.id, cle),
                  46,
                  {
                    hex: sol?.hex ?? '#D9CBB4',
                    actif: !!solLibre,
                    quoi: 'Sol',
                    ouvert: libre === 'sol',
                    ouvrir: () => basculerLibre('sol'),
                  },
                )}
                {libre === 'sol' &&
                  selecteur(
                    solDuNuancier && solDuNuancier.cle !== SOL_DEFAUT
                      ? `Teinte du sol · ${solDuNuancier.nom}`
                      : 'Teinte du sol',
                    sol?.hex ?? '#D9CBB4',
                    (hex) => teinterSol(piece.id, hex),
                  )}
              </>
            )}
            {piece && onglet === 'meubles' && (
              meubles.length === 0 || !meuble ? (
                <View style={s.videMeubles}>
                  <Text style={s.vide}>Aucun meuble dans cette pièce.</Text>
                  {/* « Fermez, puis touchez « Meubler » » : le bouton lui-même, plutôt que le chemin. */}
                  {onMeubler && (
                    <Bouton label="Meubler" variante="secondaire" style={s.meubler} onPress={() => onMeubler(piece.id)} />
                  )}
                </View>
              ) : (
                <>
                  {/*
                    LES MEUBLES EN CARTES QUI DÉFILENT — chacune à sa teinte du
                    moment ; on en touche une, son nuancier s'ouvre dessous.
                  */}
                  <ScrollView
                    ref={bandeDesMeubles}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={s.meublesBande}
                    contentContainerStyle={s.meubles}
                    onTouchStart={() => (repos.current = Date.now())}>
                    {/* En tête, comme « Surprise » en tête des styles. */}
                    {onIdees ? (
                      <Presse
                        accessibilityRole="button"
                        accessibilityLabel="Des idées de meubles"
                        style={[s.meubleCarte, s.carteIdees, { width: carteMeuble }]}
                        onPress={() => {
                          haptic('leger');
                          onIdees(piece.id);
                        }}>
                        <SigneDesMeubles taille={38} couleur="#FFFFFF" />
                        <Text style={s.carteIdeesMot} maxFontSizeMultiplier={PLAFOND_BARRE}>Des idées</Text>
                      </Presse>
                    ) : null}
                    {meubles.map((o) => {
                      const nom = nomsDesMeubles.get(o.id) ?? nomDe(o);
                      const pris = o.id === meuble.id;
                      const teinte = pastilleDe(o);
                      // Le numéro à part : coupé en fin de nom, il ne distinguait plus rien.
                      const rang = nom === nomDe(o) ? null : nom.slice(nomDe(o).length + 1);
                      return (
                        <Presse
                          key={o.id}
                          accessibilityRole="button"
                          accessibilityLabel={nom}
                          accessibilityState={{ selected: pris }}
                          onLayout={(e) => {
                            cartes.current.set(o.id, e.nativeEvent.layout.x);
                            if (meubleAMontrer.current !== o.id) return;
                            meubleAMontrer.current = null;
                            bandeDesMeubles.current?.scrollTo?.({ x: Math.max(0, e.nativeEvent.layout.x - BORD - 40), animated: false });
                          }}
                          style={[s.meubleCarte, { width: carteMeuble }, pris && s.meubleCartePrise]}
                          onPress={() => {
                            haptic('leger');
                            setMeubleId(o.id);
                          }}>
                          {/*
                            LE MODÈLE DU MEUBLE, À SA TEINTE — relevé du patron :
                            « le choix des meubles dans Décorer doit afficher le
                            modèle du meuble choisi ». La pastille reste, en
                            petit, par-dessus : la teinte se lit d'un coup d'œil.
                          */}
                          <View style={s.meubleHaut}>
                            <VignetteMeuble
                              objet={o}
                              largeur={VIGNETTE_CARTE.largeur}
                              hauteur={VIGNETTE_CARTE.hauteur}
                              testID={`vignette-meuble-${o.id}`}
                            />
                            {laTeinteSeVoit(o) && <View style={[s.meubleTeinte, { backgroundColor: teinte?.hex ?? c.surface }]} />}
                            {rang ? (
                              <View style={s.meubleRang}>
                                <Text style={s.meubleRangTexte} maxFontSizeMultiplier={PLAFOND_BARRE}>{rang}</Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={[s.meubleNom, pris && s.meubleNomPris]} numberOfLines={2} maxFontSizeMultiplier={PLAFOND_BARRE}>
                            {nomDe(o)}
                          </Text>
                        </Presse>
                      );
                    })}
                  </ScrollView>
                  {(() => {
                    const nom = nomsDesMeubles.get(meuble.id) ?? nomDe(meuble);
                    const pastille = pastilleDe(meuble);
                    const horsNuancier = pastille?.cle === PRISE_LIBRE;
                    const choix = (
                      <ReglagesMeuble
                        meuble={meuble}
                        quoi={nom}
                        marge={BORD}
                        onRegler={(cle, valeur) => compter(() => st().reglerMeuble(meuble.id, cle, valeur))}
                      />
                    );
                    // Un WC, une télévision : aucune couleur n'y changerait rien, on n'en propose pas.
                    if (!laTeinteSeVoit(meuble)) {
                      return (
                        // La place d'un nuancier : la feuille ne saute pas d'un meuble à l'autre.
                        <View style={{ minHeight: 110 }}>
                          {choix}
                          {reglagesDuMeuble(meuble).length === 0 && <Text style={s.aide}>Ce modèle garde sa couleur d’origine.</Text>}
                        </View>
                      );
                    }
                    return (
                      <>
                        {choix}
                        <Text style={s.section} maxFontSizeMultiplier={PLAFOND_BARRE}>
                          {nbsp(`${nom} : ${pastille?.nom ?? ''}${horsNuancier && meuble.teinte ? ` ${pastille.hex.toUpperCase()}` : ''}`)}
                        </Text>
                        {nuancier(
                          teintesDuMeuble(meuble, couleursLues),
                          pastille?.cle ?? TEINTE_ORIGINE,
                          (p) => `${nom} : ${p.nom}`,
                          (cle) => compter(() => st().setObjectTeinte(meuble.id, hexDeTeinte(cle))),
                          44,
                          {
                            hex: pastille?.hex ?? '#D8E1F2',
                            actif: horsNuancier,
                            quoi: nom,
                            ouvert: libre === 'meubles',
                            ouvrir: () => basculerLibre('meubles'),
                          },
                        )}
                        {libre === 'meubles' &&
                          selecteur(`Couleur · ${nom}`, meuble.teinte ?? pastille?.hex ?? '#D8E1F2', (hex) =>
                            compter(() => st().setObjectTeinte(meuble.id, hex)),
                          )}
                      </>
                    );
                  })()}
                </>
              )
            )}
          </ScrollView>
        </>
      )}
    </SheetShell>
  );
}

/** La marge de la feuille (`Sheet`), que les rangées défilantes traversent. */
const BORD = 18;
/** « Touchez un mur… » : son corps, ce qu'elle laisse de chaque côté, et le blanc qu'elle prend au-dessus de la maquette. */
const CORPS_DU_MOT = 13;
const COTE_DU_MOT = 12;
const BLANC_DE_LA_PHRASE = 8;
/** Une ampoule, pour la tuile « Lampes ». */
const AMPOULE = 'M9 21h6v-1.5H9V21Zm3-19a7 7 0 0 0-4 12.7V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.3A7 7 0 0 0 12 2Z';
/** La part de chaque tuile, d'après la longueur de son mot. */
const PLACE_DU_MOT: Record<string, number> = { Style: 62, Murs: 62, Sol: 62, Lampes: 60, Meubles: 65 };
const PLACE_EN_GRAND: Record<string, number> = { Style: 58, Murs: 53, Sol: 45, Lampes: 67, Meubles: 74 };

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    tete: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 48, flexShrink: 0 },
    titres: { flex: 1, minWidth: 0 },
    // La réserve de la croix est sur la rangée (`tete`).
    titre: { ...titreDeFenetre(c), paddingRight: 0 },
    sousTitre: { color: c.inkSoft, fontSize: 13, marginTop: 1 },
    /* Sur la ligne de la croix, à la hauteur du titre. */
    annulerEnToutesLettres: { width: 'auto', flexDirection: 'row', gap: 6, paddingHorizontal: 12 },
    motAnnuler: { color: c.ink, fontSize: 14, fontWeight: '700' },
    rondDeTete: { alignSelf: 'flex-start', marginTop: -7 },
    partager: {
      width: ROND,
      height: ROND,
      borderRadius: ROND / 2,
      borderWidth: 1,
      borderColor: c.lineStrong,
      backgroundColor: c.surfaceSunken,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // Les rangées filent jusqu'aux bords de la fenêtre : coupées net à la marge, elles avaient l'air finies.
    pucesBande: { flexGrow: 0, flexShrink: 0, height: 48, marginTop: 10, marginHorizontal: -BORD },
    puces: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: BORD },
    puce: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingLeft: 6,
      paddingRight: 14,
      height: 40,
      borderRadius: 20,
      backgroundColor: c.surfaceSunken,
    },
    pucePrise: { backgroundColor: c.ink },
    puceTeintes: { flexDirection: 'row' },
    puceTeinte: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: c.surface },
    puceTeinte2: { marginLeft: -8 },
    puceMots: { maxWidth: 190 },
    puceTexte: { color: c.ink, fontSize: 14, fontWeight: '700' },
    puceNiveau: { color: c.inkSoft, fontSize: 10.5, fontWeight: '600' },
    puceTextePris: { color: c.surface },
    apercu: {
      flexShrink: 0,
      borderRadius: radius.lg,
      overflow: 'hidden',
      // Le fond de la maquette : la phrase se pose au-dessus d'elle sans bande grise.
      backgroundColor: c.surface,
    },
    motDuMur: { position: 'absolute', left: COTE_DU_MOT, right: COTE_DU_MOT, top: 4, alignItems: 'center' },
    /* Ce qui se touche par-dessus la pièce. */
    surLaPiece: {
      position: 'absolute', minWidth: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceVoile,
      shadowColor: '#0B0D12', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
    },
    surLaPieceOn: { backgroundColor: c.blue },
    surLaPieceTexte: { color: c.ink, fontSize: 13.5, fontWeight: '700' },
    avant: { left: 8, bottom: 8, paddingHorizontal: 12 },
    soir: { right: 8, bottom: 8 },
    poserIci: { bottom: 8, alignSelf: 'center', paddingHorizontal: 14 },
    motDuMurTexte: { color: c.inkSoft, fontSize: CORPS_DU_MOT, fontWeight: '600', textAlign: 'center' },
    // Le temps de la photo, le cadre déborde de l'aperçu, par-dessus les tuiles.
    apercuPhoto: { overflow: 'visible', zIndex: 10 },
    cadrePhoto: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      borderRadius: radius.lg,
      overflow: 'hidden',
      // Un fond propre et uni : rien d'autre que la pièce.
      backgroundColor: c.surface,
    },
    legendePhoto: { position: 'absolute', left: 14, bottom: 12, right: 120 },
    legendePhotoPiece: { color: c.ink, fontSize: 15, fontWeight: '800', letterSpacing: -0.2 },
    legendePhotoAmbiance: { color: c.inkSoft, fontSize: 12.5, fontWeight: '600', marginTop: 1 },
    logoPhoto: {
      position: 'absolute',
      bottom: 8,
      right: 10,
      backgroundColor: 'rgba(255,255,255,0.88)',
      borderRadius: 9,
      paddingHorizontal: 8,
      paddingVertical: 0,
    },
    logoPhotoImage: { width: 72, height: 46, opacity: 0.85 },
    prete: {
      position: 'absolute',
      top: 10,
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      height: 28,
      borderRadius: 14,
      backgroundColor: c.surfaceVoile,
    },
    preteTexte: { color: c.ink, fontSize: 13, fontWeight: '700' },
    tuiles: { flexDirection: 'row', gap: 5, marginTop: 10, flexShrink: 0 },
    tuile: {
      flexBasis: 0,
      flexShrink: 1,
      height: 102,
      borderRadius: radius.md,
      backgroundColor: c.surfaceSunken,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 1,
      borderWidth: 2,
      borderColor: 'transparent',
    },
    tuilePrise: { backgroundColor: c.surface, borderColor: c.blue },
    tuileRond: {
      width: 30,
      height: 30,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: c.line,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    // Le style réunit les murs et le sol : sa pastille montre les deux.
    demiRond: { flex: 1, alignSelf: 'stretch' },
    tuileNom: { color: c.ink, fontSize: 12.5, fontWeight: '700', marginTop: 6 },
    tuileNomPris: { color: c.bleuTexte, fontWeight: '800' },
    tuileValeur: { color: c.inkSoft, fontSize: 11, lineHeight: 13, marginTop: 1, textAlign: 'center' },
    corps: { flexShrink: 1, minHeight: 140, marginTop: 4, marginHorizontal: -BORD },
    /* La marge du bas est dans ce qui défile : rien ne s'arrête net avant le bord. */
    feuille: { paddingBottom: 0 },
    corpsFond: { paddingBottom: 52, paddingHorizontal: BORD },
    // Les deux choix passent sous le titre quand l'écran est étroit, ou le texte grand.
    ligneTitre: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8, alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 30, marginTop: 12, marginBottom: 10 },
    section: {
      flexShrink: 1,
      color: c.inkSoft,
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 0.7,
      textTransform: 'uppercase',
      marginTop: 14,
      marginBottom: 10,
    },
    sectionEnLigne: { marginTop: 0, marginBottom: 0 },
    titreEtPris: { flexShrink: 1 },
    prisEnGrand: { color: c.ink, fontSize: 13, fontWeight: '600' },
    portee: {
      flexShrink: 0,
      flexDirection: 'row',
      alignSelf: 'flex-start',
      padding: 3,
      borderRadius: 16,
      backgroundColor: c.surfaceSunken,
    },
    porteeCase: { minHeight: 26, paddingHorizontal: 11, borderRadius: 13, justifyContent: 'center' },
    porteeOn: { backgroundColor: c.blue },
    porteeTexte: { color: c.inkSoft, fontSize: 12.5, fontWeight: '700' },
    porteeTexteOn: { color: '#FFFFFF' },
    ambiances: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    ambiance: {
      width: '30%',
      flexGrow: 1,
      minWidth: 96,
      height: 92,
      borderRadius: radius.md,
      backgroundColor: c.surfaceSunken,
      padding: 8,
      borderWidth: 2,
      borderColor: 'transparent',
    },
    ambiancePrise: { borderColor: c.blue, backgroundColor: c.surface },
    ambianceSurprise: { backgroundColor: c.blue, alignItems: 'center', justifyContent: 'center' },
    de: { fontSize: 28 },
    miniature: { flex: 1, borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: c.line },
    miniMur: { flex: 1.4 },
    miniSol: { flex: 1 },
    ambianceNom: { color: c.ink, fontSize: 13, fontWeight: '700', marginTop: 6, textAlign: 'center' },
    ambianceNomPris: { color: c.bleuTexte, fontWeight: '800' },
    // Cinq par rangée, sur toute la largeur : plus de vide à droite.
    nuancier: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
    teinte: { alignItems: 'center', width: '20%' },
    teinteNom: { color: c.inkSoft, fontSize: 12, lineHeight: 15, marginTop: 5, textAlign: 'center' },
    teinteNomPrise: { color: c.ink, fontWeight: '700' },
    pastilleChoisie: { transform: [{ scale: 1.08 }] },
    pastille: {
      borderWidth: 1,
      borderColor: c.line,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    // Jusqu'aux bords de la fenêtre : la carte coupée dit qu'il y en a d'autres.
    meublesBande: { flexGrow: 0, flexShrink: 0, height: 120, marginTop: 12, marginHorizontal: -BORD },
    meubles: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: BORD },
    meubleCarte: {
      height: 112,
      borderRadius: radius.md,
      backgroundColor: c.surfaceSunken,
      padding: 8,
      borderWidth: 2,
      borderColor: 'transparent',
      justifyContent: 'space-between',
    },
    meubleCartePrise: { borderColor: c.blue, backgroundColor: c.surface },
    carteIdees: { backgroundColor: c.blue, alignItems: 'center', justifyContent: 'center', gap: 6 },
    carteIdeesMot: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
    meubleHaut: { width: 92, height: 54, alignSelf: 'center' },
    autreCoeur: { borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
    meubleRang: {
      position: 'absolute',
      top: -2,
      right: -2,
      minWidth: 22,
      height: 22,
      borderRadius: 11,
      paddingHorizontal: 6,
      backgroundColor: c.ink,
      alignItems: 'center',
      justifyContent: 'center',
    },
    meubleRangTexte: { color: c.surface, fontSize: 12, fontWeight: '800' },
    // La pastille de teinte, en petit, sur la vignette.
    meubleTeinte: {
      position: 'absolute',
      top: -2,
      left: -2,
      width: 18,
      height: 18,
      borderRadius: 9,
      borderWidth: 2,
      borderColor: c.surface,
    },
    meubleNom: { color: c.ink, fontSize: 13, fontWeight: '600' },
    meubleNomPris: { fontWeight: '800' },
    vide: { color: c.inkSoft, fontSize: 13.5, lineHeight: 19, marginTop: 10 },
    videMeubles: { marginTop: 6 },
    meubler: { marginTop: 14 },
    aide: { color: c.inkSoft, fontSize: 13, lineHeight: 18, marginTop: 14 },
  }),
);
