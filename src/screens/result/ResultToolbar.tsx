/**
 * LA BARRE DU PLAN — en lecture, en édition, en 3D.
 *
 * En lecture, on REGARDE : « Afficher » règle ce que le plan montre, puis
 * viennent les gestes de tous les jours. En édition, on TRAVAILLE : les
 * outils de pose prennent la place, et les calques restent tels qu'on les
 * avait laissés.
 *
 * Les calques sont dans le magasin : la barre les lit elle-même plutôt que
 * de se les faire passer, et ne reçoit que ce qui appartient à l'écran —
 * l'animation, sa place, et les gestes en attente.
 */
import React, { useState } from 'react';
import { Animated, View } from 'react-native';
import { BarreDuPlan, PanneauAfficher } from '../../components/BarreDuPlan';
import { ToolPill, TuileCalque } from '../../components/ToolPill';
import { CeilingIcon } from '../../components/CeilingIcon';
import { VignetteProduit } from '../../components/VignetteProduit';
import { photoDe } from '../../ui/produits';

import {
  CEILINGS,
  CEILING_KINDS,
  type CeilingKind,
} from '../../geometry/ceiling';
import { type FixtureKind } from '../../geometry/electrical';
import { type ActionData } from '../../components/Sheet';
import { useScanStore } from '../../store/scanStore';
import { useModeElec } from '../../store/usage';

/*
  LES OUTILS DE L'ÉLECTRICIEN, PAR LEUR CLÉ — voir `store/usage`.

  Sans le mode Électricité, la barre du plan ne propose ni d'appareil à poser,
  ni de plafond à équiper, ni de gaines à montrer ; celle du volume, ni la nuit
  (qui n'allume que des luminaires posés), ni le gabarit des volumes de salle
  d'eau, ni les repères d'appareils. Relevé du patron : « c'est trop axé
  électricité et pas très intuitif pour ceux qui n'y comprennent rien ».

  ON FILTRE PAR CLÉ, à la sortie, plutôt que d'envelopper chaque pastille
  d'une condition : une pastille ajoutée demain au milieu de la rangée n'a pas
  à savoir qu'il existe un mode, et la liste de ce qui est électrique se lit
  ici, en une ligne, au lieu d'être éparpillée dans deux cents lignes de JSX.
*/
const OUTILS_ELEC_PLAN = new Set(['plus', 'plafond', 'gaines', 'elec']);
const OUTILS_ELEC_VOLUME = new Set(['volumes', 'nuit', 'plafond', 'reperes']);

/* Revue « Bernard » : « Cotes » est un mot de métier ; le particulier
   cherche les « Dimensions ». Et l'électricien aussi, désormais — revue des
   « découvreurs » : « Cotes » ici, « Dimensions » là, pour le même calque,
   selon la vue ou le mode. Un mot, partout. */
const DIMENSIONS = 'Dimensions';

const sansElec = (
  outils: (React.ReactElement | null | false | undefined)[],
  cles: Set<string>,
  modeElec: boolean,
): React.ReactElement[] =>
  outils.filter(
    (el): el is React.ReactElement =>
      !!el && (modeElec || !cles.has(String(el.key))),
  );
import { CalquesSheet } from '../../components/CalquesSheet';
import { astuce } from '../../ui/astuce';

/*
  RIEN À MONTRER, ET LA PASTILLE LE DIT — relevé du patron : « sur le plan
  2D, empêche l'activation des boutons Appareils, Meubles, etc. si aucun
  élément à afficher ; au clic, le bouton ne devient pas actif et affiche un
  petit message au-dessus. Pareil pour “Nord” » — puis « fais de même sur
  plan 3D ».

  Chaque calque qui peut être vide a sa phrase : ce qui manque, et où aller
  le chercher. `null` : il y a de quoi montrer, la pastille s'allume.
*/
const RIEN = {
  cotes: 'Aucun mur à coter : scannez ou dessinez une pièce.',
  meubles2D: 'Aucun meuble à afficher — passez en mode édition pour en ajouter.',
  meubles3D: 'Aucun meuble à afficher — ajoutez-en en mode édition, sur le plan.',
  appareils: 'Aucun appareil à afficher — passez en mode édition pour en poser.',
  surfaces: 'Aucune pièce refermée : pas de surface à afficher.',
  nuit: 'Aucun luminaire à allumer — posez-en en mode édition, sur le plan.',
  murs: 'Aucun mur à afficher : scannez ou dessinez une pièce.',
  plafond: 'Aucun appareil au plafond — posez-en en mode édition.',
  gaines: 'Posez le tableau sur le plan : l’app propose alors un tracé de gaines (pas vos câbles réels).',
  notes: 'Aucune note — écrivez-en en mode édition.',
  photos: 'Aucune photo — en édition, touchez un mur puis « Photo ».',
  couleurs: 'Aucune couleur relevée sur ce plan.',
  reperes: 'Aucun appareil posé — passez en mode édition, sur le plan.',
  volumes: 'Aucune baignoire ni douche relevée.',
  decorer: 'Aucune pièce refermée à décorer : scannez ou dessinez une pièce.',
  mesurer: 'Aucun mur à mesurer : scannez ou dessinez une pièce.',
} as const;

/*
  LA MÊME BARRE EN 2D ET EN 3D — revue des « découvreurs » : les boutons
  changeaient de place, de mot et d'icône selon la vue. « Afficher » d'abord,
  puis les gestes, dans le même ordre ; « Mesurer » vise un point au
  centimètre, il ne vit que sur le plan.

  L'ICÔNE DE L'ACTION N'EST PAS CELLE DU CALQUE : le fauteuil, c'est le
  calque « Meubles » (les montrer, les cacher). L'action s'appelle
  « Meubler » — relevé du patron : « le “+ Meuble” me dérange » — et prend
  un autre meuble, la commode et sa lampe.
*/
function gestesDeLaBarre({
  onMesurer,
  mesurerVide = null,
  mesurant = false,
  onAjouterMeuble,
  onDecorer,
  decorerVide,
  ouvert,
  allumes,
  basculerAfficher,
}: {
  onMesurer?: () => void;
  mesurerVide?: string | null;
  mesurant?: boolean;
  onAjouterMeuble?: () => void;
  onDecorer?: () => void;
  /** Rien à décorer : le bouton reste à sa place, grisé, avec sa phrase. */
  decorerVide: string | null;
  ouvert: boolean;
  /** Combien de tuiles sont allumées : le bouton le dit sans l'ouvrir. */
  allumes: number;
  basculerAfficher: () => void;
}): React.ReactElement[] {
  const rien = () => {};
  return [
    <ToolPill
      key="afficher"
      icon="surface"
      label="Afficher"
      active={ouvert}
      compte={allumes}
      onPress={basculerAfficher}
    />,
    ...(onMesurer
      ? [
          <ToolPill
            key="mesurer"
            icon="cotes3d"
            label="Mesurer"
            active={mesurant}
            vide={mesurerVide}
            onPress={onMesurer}
          />,
        ]
      : []),
    <ToolPill
      key="ajoutMeuble"
      icon="meubler"
      label="Meubler"
      active={false}
      vide={onAjouterMeuble ? null : 'Ouvrez le plan pour ajouter un meuble.'}
      onPress={onAjouterMeuble ?? rien}
    />,
    <ToolPill
      key="decorer"
      icon="rouleau"
      label="Décorer"
      active={false}
      vide={onDecorer ? decorerVide : RIEN.decorer}
      onPress={onDecorer ?? rien}
    />,
  ];
}

/** Les tuiles allumées, comptées sur ce qu'elles montrent vraiment. */
const compterAllumees = (tuiles: React.ReactElement[]): number =>
  tuiles.filter((t) => {
    const p = t.props as { active: boolean; vide?: string | null };
    return p.active && !p.vide;
  }).length;

/** Ce qui s'allume la nuit : une applique au mur, un luminaire au plafond. */
const LUMINAIRES_AU_PLAFOND = new Set(['dcl', 'spot', 'applique', 'ventilateur']);

/** De quoi juger ce que chaque calque a à montrer — lu une fois par rangée. */
function useContenus() {
  const murs = useScanStore((s) => s.walls.length);
  const meubles = useScanStore((s) => s.objects.length);
  const appareils = useScanStore((s) => s.fixtures.length);
  const pieces = useScanStore((s) => s.rooms.length);
  const nord = useScanStore((s) => s.north !== null && s.north !== undefined);
  const notes = useScanStore((s) => s.notes.length);
  const photos = useScanStore((s) => s.photos.length);
  const plafond = useScanStore((s) => s.ceiling.length);
  const luminaires = useScanStore(
    (s) =>
      s.fixtures.some((f) => f.kind === 'applique') ||
      s.ceiling.some((cl) => LUMINAIRES_AU_PLAFOND.has(cl.kind)),
  );
  return { murs, meubles, appareils, pieces, nord, luminaires, notes, photos, plafond };
}

/** Ce que les deux barres partagent : la place qu'elles occupent. */
type Cadre = {
  anim: Animated.Value;
  /** Place tenue à droite par le bouton bleu. */
  reserve: number;
  /** Ligne de fond : au-dessus de l'indicateur d'accueil. */
  bas: number;
  /**
   * Le panneau « Afficher » est-il ouvert ? L'écran le sait : il range la
   * ligne du dessus, que le panneau recouvre, et le referme en changeant de vue.
   */
  afficher: boolean;
  setAfficher: (v: boolean) => void;
  /** Ce que le panneau occupe : le plan se pousse d'autant. */
  onHauteurPanneau?: (h: number) => void;
};

/** LA BARRE DU PLAN 2D. */
export function Toolbar2D({
  anim,
  reserve,
  bas,
  afficher,
  setAfficher,
  onHauteurPanneau,
  edition,
  pendingKind,
  pendingCeiling,
  pendingNote,
  onNote,
  showMeasures,
  setShowMeasures,
  showRoutes,
  showFixtures,
  setShowFixtures,
  setShowRoutes,
  hasRoutes,
  showCeiling,
  setShowCeiling,
  onFixture,
  onFurniture,
  onFurnitureOff,
  seulGeste,
  setMenu,
  setPendingCeiling,
  setPendingSpots,
  onDecorer,
  onAjouterMeuble,
  onMesurer,
  mesurant,
}: Cadre & {
  /** La règle libre : entre deux points du plan. */
  onMesurer: () => void;
  mesurant: boolean;
  /** Ouvre « Décorer » (la vue passe en 3D). */
  onDecorer?: () => void;
  /** Passe en édition et ouvre le catalogue des meubles. */
  onAjouterMeuble?: () => void;
  /** Le jeu de pastilles affiché : il RETARDE sur le mode d'édition. */
  edition: boolean;
  pendingKind: FixtureKind | null;
  pendingCeiling: CeilingKind | null;
  /** On attend le point où poser le mot : la pastille reste allumée. */
  pendingNote: boolean;
  onNote: () => void;
  showMeasures: boolean;
  setShowMeasures: (f: (v: boolean) => boolean) => void;
  showRoutes: boolean;
  /** L'appareillage : un calque, qu'on éteint pour voir le plan nu. */
  showFixtures: boolean;
  setShowFixtures: (f: (v: boolean) => boolean) => void;
  setShowRoutes: (f: (v: boolean) => boolean) => void;
  /** Un tableau est posé : on sait d'où part le câble. */
  hasRoutes: boolean;
  /*
    PLUS D'OPTION « NORD » — relevé du patron : « enlève l'option Nord,
    affiche-la que si elle a été calculée lors du scan, pour l'export PDF ».
    Le dossier PDF porte la rose des vents quand le scan a relevé le nord ;
    l'application ne la propose plus.
  */
  showCeiling: boolean;
  setShowCeiling: (v: boolean) => void;
  onFixture: () => void;
  onFurniture: () => void;
  /** Éteindre le calque des meubles éteint ce qui l'accompagne. */
  onFurnitureOff: () => void;
  seulGeste: (garde?: 'mur' | 'plafond' | 'lien' | 'reglage') => void;
  setMenu: (m: ActionData | null) => void;
  setPendingCeiling: (k: CeilingKind | null) => void;
  setPendingSpots: (n: number | null) => void;
}) {
  const rooms = useScanStore((s) => s.rooms);
  const showFurniture = useScanStore((s) => s.showFurniture);
  const setShowFurniture = useScanStore((s) => s.setShowFurniture);
  const showSurfaces = useScanStore((s) => s.showSurfaces);
  const setShowSurfaces = useScanStore((s) => s.setShowSurfaces);
  const straightenPlan = useScanStore((s) => s.straightenPlan);
  const modeElec = useModeElec();
  const contenu = useContenus();
  const showNotes = useScanStore((s) => s.showNotes);
  const setShowNotes = useScanStore((s) => s.setShowNotes);
  const showPhotos = useScanStore((s) => s.showPhotos);
  const setShowPhotos = useScanStore((s) => s.setShowPhotos);
  const showGrille = useScanStore((s) => s.showGrille);
  const setShowGrille = useScanStore((s) => s.setShowGrille);
  const showOpeningColors = useScanStore((s) => s.showOpeningColors);
  const setShowOpeningColors = useScanStore((s) => s.setShowOpeningColors);
  const showReperesBaies = useScanStore((s) => s.showReperesBaies);
  const setShowReperesBaies = useScanStore((s) => s.setShowReperesBaies);
  const nbBaies = useScanStore((s) => s.openings.length);
  /** Le reste des calques, dans sa feuille : grille, repères, notes, photos. */
  const [autres, setAutres] = useState(false);
  /*
    « REDRESSER » DIT CE QU'IL A FAIT — revue « Léa » : il remettait tout le
    plan d'équerre sans un mot ; elle croyait qu'il redressait un meuble, ou
    qu'il ne faisait rien. Et il s'appelle « Murs droits » : ni « Redresser »
    ni « Aligner » ne disait QUOI, quatre lecteurs neufs sur quatre s'y sont
    arrêtés (patron, 31/12).
  */
  const redresser = () => {
    const avant = new Map(useScanStore.getState().walls.map((w) => [w.id, w]));
    straightenPlan();
    const bouge = useScanStore
      .getState()
      .walls.some((w) => {
        const v = avant.get(w.id);
        return !v || Math.hypot(w.a.x - v.a.x, w.a.z - v.a.z) > 1e-3 || Math.hypot(w.b.x - v.b.x, w.b.z - v.b.z) > 1e-3;
      });
    if (bouge) {
      astuce('Murs remis droits.', { action: { label: 'Annuler', faire: () => useScanStore.getState().undo() } });
    } else {
      astuce('Les murs étaient déjà droits.');
    }
  };

  /**
   * LE MENU DU PLAFOND.
   *
   * On choisit l'appareil, puis on touche la pièce qui le reçoit — comme
   * pour les murs. La LIGNE DE SPOTS y tient la première place : quatre
   * spots dans un séjour, c'était quatre poses suivies de quatre réglages,
   * un quart d'heure pour ce que personne ne fait à la main sur un
   * chantier.
   */
  const menuDuPlafond = () => {
    seulGeste('plafond');
    setShowCeiling(true);
    setMenu({
      title: 'Équiper le plafond',
      subtitle:
        'Choisissez, puis touchez la pièce.',
      actions: [
        ...(rooms.length > 0
          ? [
              {
                label: 'Ligne de spots',
                node: <CeilingIcon kind="spots" />,
                onPress: () =>
                  setMenu({
                    title: 'Combien de spots ?',
                    subtitle:
                      'Ils se répartissent tout seuls.',
                    actions: [2, 3, 4, 5, 6, 8].map((n) => ({
                      label: `${n} spots`,
                      hint:
                        n <= 3
                          ? 'Petite pièce, ou une simple ligne d’appoint.'
                          : n >= 6
                          ? 'Grande pièce, ou éclairage sans plafonnier.'
                          : undefined,
                      onPress: () => {
                        seulGeste('plafond');
                        setPendingSpots(n);
                      },
                    })),
                  }),
              },
            ]
          : []),
        /*
          LE CATALOGUE SE LIT D'UN COUP D'ŒIL.

          Chaque appareil portait sa règle en trois lignes grises : la liste
          faisait deux écrans, et il fallait dérouler pour trouver un spot.
          Un électricien sait ce qu'est un détecteur de fumée ; ce qu'il
          veut, c'est le toucher. Les règles n'ont pas disparu pour autant —
          elles restent là où elles servent : le contrôle de conformité et
          le dossier imprimé.
        */
        /*
          ET IL SE CHOISIT EN PHOTOS, COMME LES MURS — relevé du patron :
          « trouve des images pour celles qui manquent, comme pour le
          matériel de devis ». Le catalogue des murs montrait déjà le
          produit ; le plafond restait en pictogrammes, faute de photos
          pour le spot, la DCL, le plafonnier et le ventilateur. Elles
          existent maintenant : on choisit ce qu'on posera, tel qu'on
          l'achètera. La LIGNE de spots garde son pictogramme — c'est un
          geste, pas un produit.
        */
        /*
          SANS PHOTO, SON DESSIN — pas son nom écrit dans une pastille.
          Le ruban LED et le spot au sol n'ont pas de photo : leur vignette
          écrivait « Ruban LED » en petit au milieu des produits. Ils
          prennent leur pictogramme, comme la ligne de spots.
        */
        ...CEILING_KINDS.map((k) => ({
          label: CEILINGS[k].label,
          node: photoDe(`plafond-${k}`) ? (
            <VignetteProduit code={`plafond-${k}`} libelle={CEILINGS[k].label} taille={36} />
          ) : (
            <View style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
              <CeilingIcon kind={k} size={30} />
            </View>
          ),
          onPress: () => setPendingCeiling(k),
        })),
      ],
    });
  };

  /*
    LES TUILES NE PORTENT QUE CE QU'ON ALLUME TOUS LES JOURS — relevé du
    patron : « affiche hors du “…” les boutons les plus utiles, comme les
    meubles, les cotes, les surfaces ». Le reste — grille, repères, notes,
    photos — vit dans la feuille que leur dernière ligne ouvre. Un calque
    vide est grisé, avec sa phrase, plutôt que retiré : il garde sa place.
  */
  const tuiles = sansElec(
    [
      <TuileCalque
        key="ruler"
        icon="ruler"
        label={DIMENSIONS}
        active={showMeasures}
        vide={contenu.murs === 0 ? RIEN.cotes : null}
        onPress={() => setShowMeasures((v) => !v)}
      />,
      <TuileCalque
        key="furniture"
        icon="furniture"
        label="Meubles"
        active={showFurniture}
        vide={contenu.meubles === 0 ? RIEN.meubles2D : null}
        onPress={() => {
          // Éteindre le calque éteint tout ce qui l'accompagne : les
          // poignées d'un meuble invisible restaient à l'écran, orphelines.
          if (showFurniture) onFurnitureOff();
          setShowFurniture(!showFurniture);
        }}
      />,
      <TuileCalque
        key="surface"
        icon="surface"
        label="Surfaces"
        active={showSurfaces}
        vide={contenu.pieces === 0 ? RIEN.surfaces : null}
        onPress={() => setShowSurfaces(!showSurfaces)}
      />,
      // La PRISE, comme le bouton « Appareil » de l'édition — relevé du
      // patron : l'éclair disait « électricité », pas « ce que j'ai posé ».
      <TuileCalque
        key="elec"
        icon="appareil"
        label="Appareils"
        active={showFixtures}
        vide={contenu.appareils === 0 ? RIEN.appareils : null}
        onPress={() => setShowFixtures((v) => !v)}
      />,
      <TuileCalque
        key="plafond"
        icon="plafond"
        label="Plafond"
        active={showCeiling}
        vide={contenu.plafond === 0 ? RIEN.plafond : null}
        onPress={() => setShowCeiling(!showCeiling)}
      />,
      <TuileCalque
        key="gaines"
        icon="gaines"
        label="Gaines"
        active={showRoutes}
        vide={hasRoutes ? null : RIEN.gaines}
        onPress={() => setShowRoutes((v) => !v)}
      />,
    ],
    OUTILS_ELEC_PLAN,
    modeElec,
  );

  const outils = edition
    ? [
        /*
          « REDRESSER » OUVRE LA RANGÉE — relevé du patron : « mets le bouton
          Redresser tout à gauche des autres boutons ».

          Il était deuxième, entre deux poses. Or il ne pose rien : il agit
          sur TOUT le plan d'un coup, et c'est le geste qu'on fait EN
          PREMIER en entrant en édition — on remet le relevé d'équerre, puis
          on place. Les quatre autres ajoutent un objet ; celui-ci corrige
          le fond sur lequel on va les poser.
        */
        <ToolPill
          key="square"
          auMot={modeElec}
          icon="square"
          label="Murs droits"
          active={false}
          onPress={redresser}
        />,
        /*
          LE MEUBLE PASSE DEVANT L'APPAREIL — relevé du patron : « l'app
          n'est pas destinée de base qu'aux électriciens (...) comment faire
          comprendre à l'utilisateur que ce n'est pas que pour les élec mais
          aussi pour modéliser son appartement et placer des meubles pour se
          projeter ».

          La rangée d'édition se lisait « Redresser · Appareil · Meuble » :
          le premier geste de pose qu'on proposait était électrique. Or le
          meuble est ce que TOUT LE MONDE pose — l'électricien y compris,
          qui a besoin du plan de travail et du lit avant de savoir où va la
          prise. L'appareil ne perd que son rang : il reste le second, celui
          qu'on trouve sans chercher.
        */
        // En édition, la pastille des meubles OUVRE LE CATALOGUE.
        //
        // Elle portait un « + » à côté d'elle, et restait par ailleurs un
        // interrupteur d'affichage : deux boutons pour un même sujet, dont
        // l'un modifiait le plan et l'autre non. Or on n’entre pas en
        // édition pour cacher les meubles — on y entre pour en poser.
        // Afficher ou cacher redevient ce que c’est, un calque, et se règle
        // hors édition.
        <ToolPill
          key="furniture"
          auMot={modeElec}
          icon="furniture"
          /*
            « MEUBLE », AU SINGULIER — relevé du patron.

            Le mot dit le SUJET, comme ses voisins de la rangée ; ce qu'on
            en fait dépend du mode. Et en édition, on n'en pose qu'UN : le
            bouton ouvre le catalogue pour choisir une pièce, exactement
            comme « Appareil », « Plafond » et « Note » à côté de lui — tous
            au singulier. Le pluriel appartient au CALQUE, hors édition, qui
            montre ou cache tout le mobilier d'un coup.
          */
          label="Meuble"
          active={false}
          ajout
          onPress={onFurniture}
        />,
        <ToolPill
          key="plus"
          auMot={modeElec}
          icon="appareil"
          label="Appareil"
          active={!!pendingKind}
          ajout
          onPress={onFixture}
        />,
        // Le plafond s'équipe comme les murs : on choisit l'appareil, puis
        // on touche la pièce qui le reçoit.
        <ToolPill
          key="plafond"
          auMot={modeElec}
          icon="plafond"
          label="Plafond"
          active={!!pendingCeiling}
          ajout
          onPress={menuDuPlafond}
        />,
        /*
          LE MOT QU'ON ÉCRIVAIT AU CRAYON DANS LA MARGE.

          « Colonne montante ici », « attente TV à confirmer avec le
          client », « gaine à reprendre ». Ces phrases sont sur tous les
          plans papier du métier et n'avaient nulle part où aller : elles
          finissaient dans le nom du plan — « T3 Pasteur (vérifier
          colonne) » — ou dans la tête de celui qui a fait le relevé, qui
          n'est pas toujours celui qui pose.

          Elle est EN ÉDITION : écrire sur le plan, c'est le modifier.
        */
        <ToolPill
          key="note"
          auMot={modeElec}
          icon="note"
          label="Note"
          active={pendingNote}
          ajout
          onPress={onNote}
        />,
      ]
    : gestesDeLaBarre({
        onMesurer,
        mesurant,
        mesurerVide: contenu.murs === 0 ? RIEN.mesurer : null,
        onAjouterMeuble,
        onDecorer,
        decorerVide: contenu.pieces === 0 ? RIEN.decorer : null,
        ouvert: afficher,
        allumes: compterAllumees(tuiles),
        basculerAfficher: () => setAfficher(!afficher),
      });

  return (
    <>
    {afficher && !edition ? (
      <PanneauAfficher
        bas={bas}
        titre="Afficher sur le plan"
        tuiles={tuiles}
        suite={['Grille, repères', contenu.notes > 0 && 'notes', contenu.photos > 0 && 'photos'].filter(Boolean).join(', ')}
        onSuite={() => {
          setAfficher(false);
          setAutres(true);
        }}
        onClose={() => setAfficher(false)}
        onHauteur={onHauteurPanneau}
      />
    ) : null}
    <BarreDuPlan
      anim={anim}
      reserve={reserve}
      bas={bas}
      elements={sansElec(outils, OUTILS_ELEC_PLAN, modeElec)}
    />
    <CalquesSheet
      visible={autres}
      onClose={() => setAutres(false)}
      titre="Afficher sur le plan"
      sousTitre="Rien n’est supprimé du plan."
      // La feuille ne répète pas les tuiles : elle ne porte que le reste.
      sections={[
        {
          lignes: [
            { cle: 'grille', icone: 'grille', libelle: 'Grille', aide: 'Un trait tous les 50 cm', actif: showGrille, vide: contenu.murs === 0 ? RIEN.murs : null, onBascule: () => setShowGrille(!showGrille) },
            { cle: 'ouvertures', icone: 'ouvertures', libelle: 'Portes et fenêtres en couleur', aide: 'Portes en ambre, fenêtres en bleu', actif: showOpeningColors, onBascule: () => setShowOpeningColors(!showOpeningColors) },
            // Les repères du carnet des menuiseries du PDF (dossier d'architecte du patron).
            { cle: 'reperesBaies', icone: 'etiquette', libelle: 'Repères des menuiseries', aide: 'P1, F1, B1…, comme dans le PDF', actif: showReperesBaies, vide: nbBaies === 0 ? 'Aucune porte ni fenêtre relevée.' : null, onBascule: () => setShowReperesBaies(!showReperesBaies) },
            // Une note, une photo : la ligne n'apparaît qu'avec la première.
            ...(contenu.notes > 0 ? [{ cle: 'notes', icone: 'note', libelle: 'Notes', aide: 'Les mots écrits sur le plan', actif: showNotes, onBascule: () => setShowNotes(!showNotes) } as const] : []),
            ...(contenu.photos > 0 ? [{ cle: 'photos', icone: 'image', libelle: 'Photos', aide: 'Les repères des photos prises sur place', actif: showPhotos, onBascule: () => setShowPhotos(!showPhotos) } as const] : []),
          ],
        },
      ]}
    />
    </>
  );
}

/** LA BARRE DE LA VUE 3D : la même, moins ce qui n'a de sens que sur le plan. */
export function Toolbar3D({
  anim,
  reserve,
  bas,
  afficher,
  setAfficher,
  onHauteurPanneau,
  showMeasures,
  setShowMeasures,
  showCeiling,
  setShowCeiling,
  showVolumes,
  setShowVolumes,
  nuit,
  setNuit,
  zonesHumides,
  showElecTags,
  setShowElecTags,
  colorsAvailable,
  pieces,
  pieceIsolee,
  setPieceIsolee,
  onDecorer,
  onAjouterMeuble,
}: Cadre & {
  /** Revient au plan, en édition, catalogue ouvert : on pose un meuble en 2D. */
  onAjouterMeuble?: () => void;
  /**
   * DÉCORER — relevé du patron : « je ne vois pas la possibilité de changer
   * la couleur des meubles ou du sol ». C'est ici, sur la maquette, qu'on
   * voit ce qu'on change : le bouton y vit.
   */
  onDecorer?: () => void;
  showMeasures: boolean;
  setShowMeasures: (f: (v: boolean) => boolean) => void;
  /*
    PLUS D'OPTION « NORD » — relevé du patron : « enlève l'option Nord,
    affiche-la que si elle a été calculée lors du scan, pour l'export PDF ».
    Le dossier PDF porte la rose des vents quand le scan a relevé le nord ;
    l'application ne la propose plus.
  */
  showCeiling: boolean;
  setShowCeiling: (v: boolean) => void;
  /**
   * LA TOMBÉE DU JOUR — l'essai de l'installation, pour de vrai.
   *
   * On éteint la maquette, et toucher un interrupteur allume ce qu'il
   * commande. Un état de VISITE : le relevé n'en sait rien, et refermer la
   * maquette rallume le jour.
   */
  nuit: boolean;
  setNuit: (f: (v: boolean) => boolean) => void;
  /**
   * LE GABARIT DES VOLUMES DE SALLE D'EAU — et de quoi savoir s'il existe.
   *
   * Il vit sur la barre de la 3D parce que c'est la maquette qui le dessine :
   * un calque proposé là où rien ne s'allumerait serait un bouton en panne.
   * Il a d'abord été posé sur la barre du PLAN, par erreur — `tsc` l'a dit
   * aussitôt, et c'est exactement pour ça qu'on l'écoute.
   */
  showVolumes: boolean;
  setShowVolumes: (v: boolean) => void;
  zonesHumides: number;
  showElecTags: boolean;
  setShowElecTags: (f: (v: boolean) => boolean) => void;
  /** Le scan a relevé des couleurs : sinon la pastille n'allume rien. */
  colorsAvailable: boolean;
  /** Les pièces du niveau affiché : les seules que la maquette sait isoler. */
  pieces: { id: string; name?: string }[];
  /** La pièce isolée en coupe, par son identifiant (null : tout le logement). */
  pieceIsolee: string | null;
  setPieceIsolee: (id: string | null) => void;
}) {
  const fixtures = useScanStore((s) => s.fixtures);
  const showFurniture = useScanStore((s) => s.showFurniture);
  const setShowFurniture = useScanStore((s) => s.setShowFurniture);
  // La maquette a SES surfaces, éteintes à l'ouverture (voir `show3DSurfaces`).
  const show3DSurfaces = useScanStore((s) => s.show3DSurfaces);
  const setShow3DSurfaces = useScanStore((s) => s.setShow3DSurfaces);
  const showTextures = useScanStore((s) => s.showTextures);
  const setShowTextures = useScanStore((s) => s.setShowTextures);
  const solidWalls = useScanStore((s) => s.solidWalls);
  const hautDesMursNoir = useScanStore((s) => s.hautDesMursNoir);
  const setHautDesMursNoir = useScanStore((s) => s.setHautDesMursNoir);
  const toggleSolidWalls = useScanStore((s) => s.toggleSolidWalls);
  const modeElec = useModeElec();
  // Même règle qu'en plan : un calque vide ne s'allume pas, une bulle dit pourquoi.
  const contenu = useContenus();
  const showSol = useScanStore((s) => s.showSol);
  const setShowSol = useScanStore((s) => s.setShowSol);
  const showOpeningColors = useScanStore((s) => s.showOpeningColors);
  const setShowOpeningColors = useScanStore((s) => s.setShowOpeningColors);
  /** Le reste des calques de la maquette, dans sa feuille. */
  const [autres, setAutres] = useState(false);

  /*
    LES MÊMES TUILES QU'EN PLAN, dans le même ordre ; les repères électriques
    tiennent la place des appareils, et la nuit celle des gaines. Le sol, les
    murs, les couleurs, les volumes de salle d'eau et la pièce isolée passent
    dans la feuille — relevé du patron : « peu de gens demandent cela ».
  */
  const tuiles = sansElec(
    [
      <TuileCalque
        key="ruler"
        icon="ruler"
        label={DIMENSIONS}
        active={showMeasures}
        vide={contenu.murs === 0 ? RIEN.cotes : null}
        onPress={() => setShowMeasures((v) => !v)}
      />,
      <TuileCalque
        key="furniture"
        icon="furniture"
        label="Meubles"
        active={showFurniture}
        vide={contenu.meubles === 0 ? RIEN.meubles3D : null}
        onPress={() => setShowFurniture(!showFurniture)}
      />,
      /* « Surfaces » ne pose que le nom et les m² de chaque pièce : le sol a
         son propre calque, dans la feuille. */
      <TuileCalque
        key="surface"
        icon="surface"
        label="Surfaces"
        active={show3DSurfaces}
        vide={contenu.pieces === 0 ? RIEN.surfaces : null}
        onPress={() => setShow3DSurfaces(!show3DSurfaces)}
      />,
      /* Les repères électriques : indispensables pour poser, encombrants pour
         montrer. Une pièce équipée en porte une dizaine. */
      <TuileCalque
        key="reperes"
        icon="reperes"
        label="Repères"
        active={showElecTags}
        vide={fixtures.length === 0 ? RIEN.reperes : null}
        onPress={() => setShowElecTags((v) => !v)}
      />,
      <TuileCalque
        key="plafond"
        icon="plafond"
        label="Plafond"
        active={showCeiling}
        vide={contenu.plafond === 0 ? RIEN.plafond : null}
        onPress={() => setShowCeiling(!showCeiling)}
      />,
      <TuileCalque
        key="nuit"
        icon="lune"
        label="Nuit"
        active={nuit}
        vide={contenu.luminaires ? null : RIEN.nuit}
        onPress={() => setNuit((v) => !v)}
      />,
    ],
    OUTILS_ELEC_VOLUME,
    modeElec,
  );

  return (
    <>
    {afficher ? (
      <PanneauAfficher
        bas={bas}
        titre="Afficher sur la maquette"
        tuiles={tuiles}
        suite={pieces.length < 2 ? 'Sol, murs, couleurs' : 'Sol, murs, couleurs, pièce isolée'}
        onSuite={() => {
          setAfficher(false);
          setAutres(true);
        }}
        onClose={() => setAfficher(false)}
        onHauteur={onHauteurPanneau}
      />
    ) : null}
    <BarreDuPlan
      anim={anim}
      reserve={reserve}
      bas={bas}
      elements={gestesDeLaBarre({
        onAjouterMeuble,
        onDecorer,
        decorerVide: null,
        ouvert: afficher,
        allumes: compterAllumees(tuiles),
        basculerAfficher: () => setAfficher(!afficher),
      })}
    />
    <CalquesSheet
      visible={autres}
      onClose={() => setAutres(false)}
      titre="Afficher sur la maquette"
      sousTitre="Ce que la 3D montre — rien n'est supprimé."
      // La pièce isolée n'a de sens qu'à partir de deux pièces.
      vue={pieces.length < 2 ? null : {
        titre: 'Pièce isolée',
        aide: 'La maquette se réduit à la pièce choisie.',
        options: [{ cle: '', libelle: 'Tout le logement' }, ...pieces.map((r, i) => ({ cle: r.id, libelle: r.name || `Pièce ${i + 1}` }))],
        actuel: pieceIsolee ?? '',
        onChoix: (cle) => setPieceIsolee(cle || null),
      }}
      // La feuille ne répète pas les tuiles : voir le plan 2D.
      sections={[
        {
          titre: 'Le logement',
          lignes: [
            { cle: 'sol', icone: 'grille', libelle: 'Sol', aide: 'Le sol de chaque pièce, ses lattes ou son image relevée', actif: showSol, vide: contenu.pieces === 0 ? RIEN.surfaces : null, onBascule: () => setShowSol(!showSol) },
            { cle: 'murs', icone: 'murs', libelle: 'Murs pleins', aide: 'Éteint, ceux de devant s’effacent', actif: solidWalls, vide: contenu.murs === 0 ? RIEN.murs : null, onBascule: toggleSolidWalls },
            { cle: 'arase', icone: 'selection', libelle: 'Haut des murs comme le plan', aide: 'Éteint, il prend la couleur du mur', actif: hautDesMursNoir, vide: contenu.murs === 0 ? RIEN.murs : null, onBascule: () => setHautDesMursNoir(!hautDesMursNoir) },
          ],
        },
        {
          titre: 'Ambiance',
          lignes: [
            { cle: 'couleurs', icone: 'colors', libelle: 'Couleurs relevées', aide: 'La couleur de chaque mur et du sol, relevée au scan', actif: showTextures, vide: colorsAvailable ? null : RIEN.couleurs, onBascule: () => setShowTextures(!showTextures) },
            { cle: 'ouvertures', icone: 'ouvertures', libelle: 'Portes et fenêtres en couleur', aide: 'Portes en ambre, fenêtres en bleu', actif: showOpeningColors, onBascule: () => setShowOpeningColors(!showOpeningColors) },
          ],
        },
        {
          titre: 'Électricité',
          lignes: modeElec
            ? [
                { cle: 'volumes', icone: 'goutte', libelle: 'Volumes de salle d’eau', aide: 'Les volumes 0, 1 et 2 autour de la baignoire et de la douche', actif: showVolumes, vide: zonesHumides > 0 ? null : RIEN.volumes, onBascule: () => setShowVolumes(!showVolumes) },
              ]
            : [],
        },
      ]}
    />
    </>
  );
}
