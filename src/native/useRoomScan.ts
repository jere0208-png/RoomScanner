import { useEffect } from 'react';
import { RoomScan, scanEvents, type ScanResult, type ScanUpdate } from 'react-native-room-scan';
import { useScanStore, type PhotoDuPlan } from '../store/scanStore';
import { mettreDeCote, reprendreDeCote, tenirDesPassages, trierDeCote } from './passagesDeCote';
import { astuce, useAstuce, type DonneesAstuce } from '../ui/astuce';
import { alerte } from '../ui/alerte';
import { signaler } from '../ui/panne';
import { useAccountStore } from '../store/accountStore';
import { usePremieresFois } from '../store/premieresFois';
import { bilanDuReleve } from '../geometry/bilan';
import { rangerSansMot } from '../ui/miseDeCote';
import { useUsage } from '../store/usage';
import { useFinDuScan, type FinDuScan, type ReleveDAvant } from '../store/finDuScan';
import { ceQuOnRefait } from '../ui/refaire';
import { cleDuDernierRetour, lacherLaCopie, meublesDuDernierRetour } from '../store/scanStore';
import { direLeRetour } from '../store/libelleDuGeste';
import { filtrerAuNiveau, nomDuNiveau } from '../geometry/floorplan';
import { vitresDuScan } from '../geometry/baieOuPorte';
import { avecLesHautsLus } from '../geometry/hautDeBaie';
import { avecLesHautsDesMurs, hautsARejouer } from '../geometry/hautDesMurs';
import { avecLesFacadesLues } from '../geometry/facades';
import { avecLesRetoursLus, lireLesGrandesBaies } from '../geometry/retours';
import { RETOURS_LUS } from '../geometry/retoursPoses';
import { bilanDesReliefs } from '../geometry/reliefs';
import { sansCeQuOnAVuParLaPorte, type Ecartes } from '../geometry/traversee';
import { garderLeReleveBrut, garderLesHauts, type ModeDuReleve } from '../ui/relevesBruts';
import { lireApresLePlan } from './lireApresLePlan';
import { lireLaRaison, phraseInterruption, motsDuManque } from '../ui/interruption';
import { haptic } from '../ui/haptic';
import { annoncer } from '../ui/annoncer';
import { cleDuPlanOuvert, enregistrerPanne, usePannes } from '../ui/journalPannes';

/**
 * UNE PIÈCE DE PLUS, réunie au relevé courant.
 *
 * `StructureBuilder` (iOS 17) aligne les passages : on relève le séjour, on
 * ferme la porte, on relève la chambre — et le plan se complète tout seul,
 * au lieu qu'on recolle les murs à la main.
 *
 * Fonction LIBRE, pas une commande du hook : l'écran des résultats l'appelle
 * sans avoir à s'abonner au flux du scan, dont il n'a que faire.
 */
/**
 * LE SCAN EST PARTI D'UN PLAN — et l'abandon y ramène, même après un échec.
 *
 * Revue « Inès » : un scan de cave raté désarmait le niveau en cours ;
 * « Quitter le scan » ne savait plus d'où l'on venait, remettait tout à zéro
 * et renvoyait à l'accueil, dossier refermé, brouillon effacé. On retient
 * le départ jusqu'à la sortie, quelle qu'elle soit.
 */
let partiDUnPlan = false;

/**
 * DE QUOI REFAIRE LE MÊME SCAN — « Recommencer », après un assemblage raté.
 * L'échec désarme l'étage et la pièce en cours (sinon le scan SUIVANT y
 * tomberait) : on retient donc le départ lui-même, qui remet tout à neuf.
 */
let refaireLeScan: () => Promise<void> = lancerUnScan;

/**
 * LE RELEVÉ QU'ON EST EN TRAIN DE REFAIRE — celui que montrait la page de fin
 * de scan. Tant que le nouveau n'est pas assemblé, il reste où il est : dans
 * le magasin, dans la bibliothèque et sur le disque (voir `refaireLeReleve`).
 */
let enRefait: { fin: FinDuScan; jeton: number; astuces: DonneesAstuce[]; photo?: PhotoDuPlan } | null = null;
/** « Continuer » vient d'être touché : le logement d'avant peut encore revenir (voir `proposerDAnnuler`). */
let annulable: ReleveDAvant | null = null;
/**
 * LES PASSAGES DU PLAN QUITTÉ POUR UN ÉTAGE — lecture « robustesse » : le scan
 * d'un étage repart à neuf, et l'iPhone les oubliait. L'étage abandonné, la
 * pièce suivante se posait à côté, sous un écran qui annonçait « se raccordera
 * au plan ». Ils attendent de côté, et reviennent si l'étage ne vient pas.
 */
let duPlanQuitte: number | null = null;
/** À appeler juste avant un scan à neuf lancé d'un plan. « Recommencer » : c'est déjà fait. */
function garderLesPassagesDuPlan(): void {
  const { passagesNatifs, cleDuReleve } = useScanStore.getState();
  if (duPlanQuitte === null && passagesNatifs && passagesNatifs.cle === cleDuReleve) duPlanQuitte = mettreDeCote();
}
/** Rien n'a démarré : l'iPhone reprend les passages mis de côté. */
function rienNeDemarre(): void {
  (RoomScan as { abandon?: () => void }).abandon?.();
  revenirAuReleveDAvant();
}
/** Le message qui le propose, et le temps où un geste le retire pour le remettre. */
const FAMILLE_DU_REFAIT = 'refait';
// Celui qu'on refait, et celui qui attend qu'on choisisse. Les autres sont à l'historique du plan.
tenirDesPassages(() => {
  const enAttente = [annulable, enRefait?.fin.avant, useFinDuScan.getState().fin?.avant];
  return [duPlanQuitte ?? undefined, enRefait?.jeton, ...enAttente.map((a) => a?.jeton)];
}, true);
// Et ceux que leurs flèches « Annuler » rendront, le temps que le nouveau relevé s'assemble.
tenirDesPassages(() =>
  [enRefait?.photo, useFinDuScan.getState().fin?.avant?.photo].flatMap((p) => p?.history ?? []).map((p) => p.jeton),
);
// Choisi, ou un autre plan ouvert : l'iPhone n'a plus à les garder.
useFinDuScan.subscribe((e, avant) => {
  if (avant.fin && !e.fin) trierDeCote();
});
/** L'écran de scan le dit en entrant, et quand on abandonne. */
export const onRefait = (): boolean => enRefait !== null;

/**
 * LE TOUR DU SCAN — un de plus à chaque abandon. L'écran d'attente offre de
 * quitter un assemblage qui s'éternise ; s'il aboutit après coup, alors
 * qu'un AUTRE scan a commencé (et rallumé `scanning`), son résultat
 * ouvrirait le plan qu'on avait quitté au milieu du nouveau relevé, ou
 * poserait son échec sur lui. Chaque « Terminer » retient son tour.
 */
let tourDuScan = 0;

/**
 * LA CAMÉRA AVANT LE SCAN D'UN PLAN OUVERT — relevé App Store : « Scanner un
 * étage » partait sans demander l'autorisation caméra. RoomPlan échouait
 * alors en silence, ou laissait l'étage « en cours » sur un refus.
 *
 * On ne passe PAS par la page caméra : son « Autoriser » lance un relevé
 * NEUF (`begin` → `repartirANeuf`), et l'étage qu'on voulait ajouter
 * effacerait le plan ouvert. On pose donc la question du système ici même
 * quand elle n'a jamais été posée ; refusée, on le DIT, et rien n'est
 * commencé — comme sans LiDAR.
 */
async function exigerLaCamera(): Promise<void> {
  const etat = await RoomScan.cameraStatus();
  if (etat === 'granted') return;
  if (etat === 'undetermined' && (await RoomScan.requestCamera())) return;
  throw new Error('Le scan demande l’accès à la caméra : autorisez-le dans Réglages › EchoPlan.');
}

export async function demarrerComplement(): Promise<void> {
  const st = useScanStore.getState();
  await exigerLaCamera();
  partiDUnPlan = true;
  refaireLeScan = demarrerComplement;
  /*
    L'ÉCHEC D'AVANT NE S'INVITE PAS AU SCAN SUIVANT — un scan de pièce raté,
    « Quitter le scan », puis « Scanner une autre pièce » : le nouvel écran
    s'ouvrait directement sur « Le relevé n'a pas abouti », par-dessus la
    caméra. Comme `lancerUnScan` et `begin`, on part d'une ardoise propre.
  */
  enRefait = null;
  st.setError(null);
  // Les compteurs du relevé d'avant ne s'affichent pas sur celui-ci (voir `beginScan`).
  st.beginScan();
  /*
    ADDITIF SEULEMENT AVEC LES PASSAGES DU PLAN — revue « Agathe ». L'iPhone
    ne garde les passages qu'en mémoire : après un redémarrage il n'en a
    plus, après un autre chantier ce sont ceux de l'autre. Réunir la pièce
    du jour à ceux-là remplaçait le plan, ou y faisait entrer les pièces
    d'un autre client. Sans les passages du plan à l'écran, on scanne à
    neuf, et la pièce s'ajoute à côté (voir `finalizeMerge`).
  */
  let cherche = false;
  if (st.passagesDuPlanOuvert()) cherche = (await RoomScan.startAdditional()) === true;
  else {
    garderLesPassagesDuPlan();
    try {
      await RoomScan.start();
    } catch (e) {
      rienNeDemarre();
      throw e;
    }
  }
  st.setComplement(true);
  // Sa première image le dit déjà (voir `ScanScreen`).
  useScanStore.setState({ chercheLaPieceDAvant: cherche });
  st.setScreen('scan');
  st.setScanning(true);
  st.setPaused(false);
}

/**
 * SCANNER UN ÉTAGE, et l'empiler sur le relevé ouvert.
 *
 * Le geste du chantier : on relève le rez-de-chaussée, on monte l'escalier,
 * on relève l'étage — et c'est le MÊME dossier.
 *
 * Le scan repart À NEUF, jamais en additif : ce sont d'autres murs, et
 * `StructureBuilder` chercherait à les recoller à ceux du bas. On aurait un
 * seul plan monstrueux au lieu de deux niveaux. Le rez-de-chaussée, lui,
 * reste dans le magasin — le natif oublie ses passages, pas le JS son plan.
 */
export async function demarrerEtage(n: number): Promise<void> {
  const st = useScanStore.getState();
  /*
    LE PALIER GRATUIT SE JUGE ICI, À LA PORTE COMMUNE.

    Relevé du patron : « vérifie que pour un utilisateur pas abonné, il ne peut
    scanner qu'un seul plan, et même pas ajouter d'étage etc. » La règle était
    juste et tenue par deux bancs — et TROIS boutons ne la consultaient pas :
    « Scanner un étage de plus », « Scanner un étage », « Scanner un sous-sol ».
    Le palier s'arrêtait à l'accueil, et l'on montait autant d'étages qu'on
    voulait sur le plan qu'on avait le droit de faire.

    Le verrou est posé à la fonction que les trois appellent, et non dans
    chacun des trois : un quatrième bouton demain retombe sur le même verrou.
    C'est la règle de la maison sur les sources uniques, appliquée à une porte.

    ET C'EST L'OFFRE QUI S'OUVRE, PAS UN REFUS. Exactement comme à l'accueil :
    le popup « Surprise ! » et son −20 % tendent la page Pro. On ne met pas un
    mur devant quelqu'un qui vient de relever un logement.
  */
  const compte = useAccountStore.getState();
  if (!compte.peutCreerPlan()) {
    compte.ouvrirSurprise();
    return;
  }
  // Sans LiDAR, on le DIT — et rien n'est commencé (l'étage restait « en cours »).
  if (st.supported === false) {
    throw new Error('Le scan demande un iPhone Pro (capteur LiDAR).');
  }
  await exigerLaCamera();
  st.scannerUnEtage(n);
  st.beginScan();
  partiDUnPlan = true;
  refaireLeScan = () => demarrerEtage(n);
  enRefait = null;
  // L'échec d'un scan précédent ne rouvre pas l'étage sur son panneau.
  st.setError(null);
  garderLesPassagesDuPlan();
  try {
    await RoomScan.start();
  } catch (e) {
    useScanStore.setState({ etageEnCours: null });
    rienNeDemarre();
    throw e;
  }
  st.setScreen('scan');
  st.setScanning(true);
  st.setPaused(false);
}

/**
 * LANCER UN SCAN DEPUIS N'IMPORTE OÙ — « Refaire un scan », « Nouveau scan »
 * ramenaient à l'accueil au lieu de scanner. Sans LiDAR, on le dit ; sans
 * caméra, on passe par sa page.
 */
export async function lancerUnScan(): Promise<void> {
  const st = useScanStore.getState();
  if (st.supported === false) {
    throw new Error('Le scan demande un iPhone Pro (capteur LiDAR).');
  }
  const status = await RoomScan.cameraStatus();
  if (status !== 'granted') {
    st.setScreen('camera');
    return;
  }
  // Un relevé neuf : rien du chantier d'avant (voir `repartirANeuf`).
  st.repartirANeuf();
  useFinDuScan.getState().fermer();
  enRefait = null;
  duPlanQuitte = null;
  partiDUnPlan = false;
  refaireLeScan = lancerUnScan;
  st.setError(null);
  st.beginScan();
  await RoomScan.start();
  st.setScanning(true);
  st.setPaused(false);
  st.setScreen('scan');
}

/**
 * REFAIRE LE SCAN QU'ON VIENT DE FINIR — et rien d'autre.
 *
 * Demande du patron (30/12/2026) : « la possibilité de refaire un scan ou
 * alors de continuer avec celui-ci ». Ce qu'on refait dépend de ce qu'on
 * vient de scanner :
 *
 * — un LOGEMENT : un nouveau relevé, à côté de l'ancien ;
 * — un ÉTAGE : ce niveau seul, les autres ne bougent pas ;
 * — une PIÈCE ajoutée (même à un plan enregistré la veille) : ce passage
 *   seul, le plan d'avant ne bouge pas.
 *
 * RIEN NE SE PERD AVANT QU'ON AIT CHOISI. L'ancien relevé reste le plan ouvert
 * pendant tout le nouveau scan ; quitter ramène à la page, avec lui. Le
 * nouveau arrivé, l'ancien attend de côté (`ReleveDAvant`) jusqu'à « Continuer
 * avec ce plan ». Aucun essai gratuit ne se consomme : on refait un plan déjà
 * compté.
 */
export async function refaireLeReleve(): Promise<void> {
  const fin = useFinDuScan.getState().fin;
  if (!fin) return;
  const st = useScanStore.getState();
  if (st.supported === false) throw new Error('Le scan demande un iPhone Pro (capteur LiDAR).');
  await exigerLaCamera();
  // La page s'est fermée pendant la question de la caméra.
  if (useFinDuScan.getState().fin !== fin) return;
  const complement = fin.genre === 'complement';
  // Une pièce qui s'était raccordée se raccorde encore, sans le passage qu'on refait.
  const additif = complement && st.passagesDuPlanOuvert();
  partiDUnPlan = true;
  refaireLeScan = refaireLeReleve;
  // « Recommencer » après un échec : ses passages sont déjà de côté.
  const jeton = enRefait?.fin === fin ? enRefait.jeton : mettreDeCote();
  // Ce qui attendait d'être dit parle du plan : rien pendant le scan, tout si l'on y revient.
  const astuces = enRefait?.fin === fin ? enRefait.astuces : useAstuce.getState().toutOublier();
  enRefait = { fin, jeton, astuces };
  st.setError(null);
  st.beginScan();
  let cherche = false;
  try {
    if (additif) cherche = (await RoomScan.startAdditional()) === true;
    else await RoomScan.start();
  } catch (e) {
    rienNeDemarre();
    throw e;
  }
  if (fin.genre === 'etage') st.scannerUnEtage(fin.niveau);
  st.setComplement(complement);
  useScanStore.setState({ chercheLaPieceDAvant: cherche });
  st.setScreen('scan');
  st.setScanning(true, true);
  st.setPaused(false);
}

/** Le nouveau scan n'aura rien donné : passages et messages d'avant reviennent. */
function revenirAuReleveDAvant(): void {
  if (duPlanQuitte !== null) {
    const repris = reprendreDeCote(duPlanQuitte);
    duPlanQuitte = null;
    // L'iPhone ne les a plus : on n'annonce pas un raccord qu'il ne fera pas.
    if (!repris) useScanStore.setState({ passagesNatifs: null });
  }
  if (!enRefait) return;
  reprendreDeCote(enRefait.jeton);
  for (const a of enRefait.astuces) useAstuce.getState().poser(a);
  enRefait = null;
}

/**
 * LEQUEL ATTEND DE CÔTÉ : le relevé qu'on vient de refaire, sauf s'il était
 * incomplet et qu'un complet attendait déjà. Toujours un seul.
 */
function relevePourRevenir(refait: { fin: FinDuScan; jeton: number }): ReleveDAvant | undefined {
  const { avant, ...fin } = refait.fin;
  if (avant && !avant.fin.incomplet && fin.incomplet) return avant;
  const st = useScanStore.getState();
  // Rien n'avait été vu : il n'y a rien où revenir.
  if (st.walls.length === 0) return undefined;
  /*
    Sur le disque avant que le nouveau prenne l'écran : l'app peut se fermer.
    Sauf un étage ou une pièce déjà refait sans « Continuer » : la bibliothèque
    porte le premier, et personne n'a encore accepté de le remplacer.
  */
  if (fin.genre === 'neuf' || !avant) rangerSansMot();
  return { fin, jeton: refait.jeton, photo: useScanStore.getState().photoDuPlan() };
}

/**
 * « CONTINUER AVEC CE PLAN » — l'ancien relevé cède la place maintenant, et pas
 * avant. Contrôle « compréhension » (31/12/2026) : deux pièces refaites en une
 * seule, un appui, et le bon plan disparaissait. Un logement va donc à la
 * corbeille, où il attend trente jours ; et l'on peut annuler aussitôt. Pour
 * un étage ou une pièce, c'est une copie du plan d'avant qui y va : la flèche
 * « Annuler » ne survit pas à l'app fermée.
 */
export function continuerAvecCePlan(): void {
  const { fin, fermer } = useFinDuScan.getState();
  annulable = (fin?.genre === 'neuf' && fin.avant) || null;
  fermer();
  if (!fin?.avant) return;
  const st = useScanStore.getState();
  let range = false;
  if (fin.genre === 'neuf') {
    if (fin.avant.fin.plan) st.mettreALaCorbeille(fin.avant.fin.plan);
  } else range = accepterCeReleve();
  // On dit où il est parti, comme pour un logement : « remplacé » le laissait croire perdu.
  proposerDAnnuler(fin, fin.avant, range ? ceQuOnRefait({ genre: 'neuf', niveau: 0 }).remplace : ceQuOnRefait(fin).remplace);
}

/** Choisi : ce relevé devient le plan, et celui que portait la bibliothèque attend à la corbeille. */
function accepterCeReleve(): boolean {
  const st = useScanStore.getState();
  const corbeille = () => useScanStore.getState().saves.filter((x) => x.corbeille).length;
  const avant = corbeille();
  st.ancienALaCorbeille();
  const range = corbeille() > avant;
  // L'électricien enregistre lui-même : le filet le tient jusque-là.
  if (useUsage.getState().modeElec) st.ecrireBrouillon();
  else st.enregistrerAuto();
  st.oublierLeChoix();
  return range;
}

/**
 * Un étage, une pièce : le geste même de la flèche « Annuler », qui garde
 * chaque relevé bien après le message. Un logement est un autre plan : il
 * revient de la corbeille, et l'iPhone tient ses passages le temps du message.
 */
function proposerDAnnuler(fin: FinDuScan, avant: ReleveDAvant, mots: string): void {
  const famille = FAMILLE_DU_REFAIT;
  const plan = useScanStore.getState().currentSaveId;
  astuce(mots, {
    icone: 'undo',
    famille,
    action: {
      label: 'Annuler',
      faire: () => {
        const st = useScanStore.getState();
        if (st.currentSaveId !== plan) return;
        if (fin.genre !== 'neuf') {
          st.undo();
          // L'installation posée à l'arrivée est au-dessus du relevé : elle part la première.
          if (cleDuDernierRetour() === 'normesAuto') st.undo();
          direLeRetour('annule', cleDuDernierRetour(), meublesDuDernierRetour());
          // Le plan enregistré portait déjà le nouveau relevé.
          if (!useUsage.getState().modeElec) st.enregistrerAuto();
          return;
        }
        reprendreDeCote(avant.jeton);
        if (avant.fin.plan) st.restaurerDeLaCorbeille(avant.fin.plan);
        st.remettreLePlan(avant.photo);
        // Lui non plus n'avait pas reçu l'installation : « Annuler » ne pose rien.
        st.oublierArrivage();
        // Le nouveau attend à son tour à la corbeille : rien ne se perd.
        if (plan) st.mettreALaCorbeille(plan);
      },
    },
  });
  if (fin.genre !== 'neuf') return;
  const cesser = useAstuce.subscribe((e) => {
    if ([e.courante, ...e.file].some((x) => x?.famille === famille)) return;
    cesser();
    annulable = null;
    trierDeCote();
  });
}

/** « GARDER LE PLAN D'AVANT » — il revient entier, passages de l'iPhone compris ; l'essai moins bon s'en va. */
export function reprendreLePlanDAvant(): void {
  const { fin, fermer } = useFinDuScan.getState();
  if (!fin?.avant) return;
  reprendreDeCote(fin.avant.jeton);
  fermer();
  const st = useScanStore.getState();
  st.remettreLePlan(fin.avant.photo);
  if (fin.genre !== 'neuf') accepterCeReleve();
  else if (fin.plan) st.deleteSave(fin.plan);
}

/**
 * UN À-CÔTÉ QUI RATE NE COÛTE PAS LE SCAN — lecture « robustesse » : les murs
 * étaient assemblés, et une erreur dans le compte des pièces ou la lecture
 * d'un coffre répondait « Rien n'a été enregistré ». Il se note, on fait sans.
 */
function sansCasser<T, S>(calcul: () => T, sinon: S): T | S {
  try {
    return calcul();
  } catch (e) {
    enregistrerPanne(e, { ecran: 'scan · calcul', fatale: false });
    return sinon;
  }
}

type EtatDuScan = ReturnType<typeof useScanStore.getState>;

/** Ce qu'un niveau contient, et rien des autres (même filtre que le plan). */
function jeuDuNiveau(st: EtatDuScan, n: number) {
  const jeu = filtrerAuNiveau(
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
  return { rooms: jeu.rooms, walls: jeu.walls, openings: jeu.openings, objects: jeu.objects };
}

/** Le compte d'un niveau, avec de quoi dire si la pièce scannée est vraiment venue. */
interface TotauxDuNiveau {
  pieces: number;
  /** Surface au sol, au dixième de mètre carré. */
  surface: number;
  fermees: number;
  /** Mètres de murs, tous bouts comptés. */
  longueur: number;
}

function totauxDuNiveau(st: EtatDuScan, n: number): TotauxDuNiveau {
  const jeu = jeuDuNiveau(st, n);
  const b = bilanDuReleve(jeu);
  if (!b) return { pieces: 0, surface: 0, fermees: 0, longueur: 0 };
  const longueur = jeu.walls
    .filter((w) => w.type === 'wall')
    .reduce((t, w) => t + Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z), 0);
  return { pieces: b.pieces, surface: b.surface, fermees: b.fermees, longueur };
}

/**
 * LA PIÈCE SCANNÉE N'EST PAS AU PLAN — tour 5, testeur scan : la cuisine
 * reprise avec un mur manqué s'annonçait « Relevé complété, Excellent »,
 * alors qu'elle n'avait ni nom ni surface ; pire, un passage pouvait défaire
 * une pièce déjà fermée sans un mot.
 *
 * Reprendre la MÊME pièce n'est pas un raté : il faut des murs en plus, sans
 * pièce ni surface en plus. Et le mur aperçu par une porte ne compte pas.
 */
function passageRate(
  avant: TotauxDuNiveau,
  apres: TotauxDuNiveau,
  vuParLaPorte: boolean,
): Pick<FinDuScan, 'titre' | 'phrase' | 'phraseDAbord'> | null {
  const perdues = avant.fermees - apres.fermees;
  if (perdues > 0) {
    return perdues > 1
      ? {
          titre: `${perdues} pièces de moins`,
          phrase: 'Refaites ce scan\u00a0: elles reviennent avec lui.',
          phraseDAbord: true,
        }
      : {
          titre: 'Une pièce de moins',
          phrase: 'Refaites ce scan\u00a0: elle revient avec lui.',
          phraseDAbord: true,
        };
  }
  // La pièce restée ouverte qui se ferme enfin ne fait pas monter le compte : c'est un succès.
  const gagne =
    perdues < 0 || apres.pieces > avant.pieces || apres.surface - avant.surface >= 1;
  if (gagne || vuParLaPorte || apres.longueur - avant.longueur < 1.5) return null;
  return {
    titre: 'Pièce non ajoutée',
    phrase: 'Elle n’est pas fermée\u00a0: il lui manque un mur.',
  };
}

/**
 * « RECALCULER LES PIÈCES » RÉPOND — tour 5, testeur scan : devant une pièce
 * sans nom ni surface, c'est le bouton qu'on essaie ; il vibrait, et rien
 * d'autre. Quand rien ne change, il dit maintenant ce qu'il a trouvé, et ce
 * qui manque pour fermer la pièce restée ouverte.
 */
export function recalculerLesPieces(): void {
  const lire = () => {
    const st = useScanStore.getState();
    return jeuDuNiveau(st, st.niveauCourant);
  };
  const signature = () => JSON.stringify(lire().rooms.map((r) => [r.id, r.name, r.wallIds]));
  const avant = signature();
  useScanStore.getState().redetectRooms();
  const b = bilanDuReleve(lire());
  const n = b?.fermees ?? 0;
  const trouvees = `${n} pièce${n > 1 ? 's' : ''} trouvée${n > 1 ? 's' : ''}`;
  astuce(
    n === 0
      ? 'Aucune pièce fermée\u00a0: ajoutez le mur qui manque.'
      : b?.manque || n < (b?.pieces ?? 0)
        ? 'Un mur manque à une pièce\u00a0: ajoutez-le.'
        : signature() === avant
          ? `${trouvees}, rien n’a changé.`
          : `${trouvees}.`,
    { icone: 'rooms', famille: 'recalcul' },
  );
}

/**
 * CE QU'ON N'A VU QUE PAR UNE PORTE, DIT EN UNE PHRASE — sinon on croirait
 * le scan incomplet, alors qu'il a fait exactement ce qu'on attend de lui.
 * Rien si rien n'a été écarté.
 */
function direCeQuiEstEcarte(e: Ecartes): string | undefined {
  if (e.murs + e.ouvertures + e.meubles === 0) return undefined;
  return 'La pièce vue par la porte n’est pas relevée\u00a0: entrez-y pour la scanner.';
}

/**
 * LA PAGE DE FIN S'OUVRE — le seul endroit où elle s'ouvre, quel que soit le
 * scan qui finit, et sans rien entre l'assemblage et elle, ni entre elle et le
 * plan : on attend son plan, pas des questions (demande du patron,
 * 30/12/2026).
 *
 * On contrôle un relevé NIVEAU PAR NIVEAU : un étage incomplet se cachait
 * derrière un rez-de-chaussée parfait.
 */
function ouvrirLaPageDeFin(scan: {
  genre: FinDuScan['genre'];
  /** Le niveau d'avant ce passage, pour dire s'il a vraiment ajouté sa pièce. */
  avant: TotauxDuNiveau | null;
  precision?: string;
  /** Des passages que l'iPhone n'a pas su réunir : combien, et ce qu'il en sait. */
  perdus: Pick<ScanResult, 'passagesPerdus' | 'manque'>;
  /** Les pièces de ce passage, que l'iPhone n'a pas su réunir au plan. */
  aCote: string[];
  /** Le relevé qu'on a refait : il attend qu'on choisisse. */
  deCote?: ReleveDAvant;
}): void {
  const st = useScanStore.getState();
  const niveau = st.niveauCourant;
  // Le bout de mur laissé par la pièce du voisin écartée n'est pas une pièce ratée.
  const vuParLaPorte = !!scan.precision;
  const b = sansCasser(() => bilanDuReleve({ ...jeuDuNiveau(st, niveau), vuParLaPorte }), null);
  const { avant } = scan;
  const rate = avant ? sansCasser(() => passageRate(avant, totauxDuNiveau(st, niveau), vuParLaPorte), null) : null;
  const troue = !b || b.manque || b.fermees < b.pieces || !!rate;
  // Le plan lui-même a un trou : « peut-être » n'a plus lieu d'être.
  const verdict = troue && scan.perdus.manque === 'peutEtre' ? 'partie' : scan.perdus.manque;
  const manque = motsDuManque(scan.perdus.passagesPerdus, verdict, !!scan.deCote);
  const incomplet = troue || !!manque?.sur;
  const dit = manque ? { titre: manque.titre, phrase: manque.phrase, phraseDAbord: true, completer: manque.completer } : rate;
  useFinDuScan.getState().montrer({
    genre: scan.genre,
    niveau,
    incomplet,
    plan: st.currentSaveId,
    nom: st.scanName,
    ...dit,
    ...(scan.aCote.length ? { aCote: scan.aCote } : {}),
    ...(scan.precision && !incomplet ? { precision: scan.precision } : {}),
    ...(scan.deCote ? { avant: scan.deCote } : {}),
  });
}

/**
 * Abonne le store aux événements natifs et expose les commandes du scan.
 *
 * SANS S'ABONNER LUI-MÊME. Ce crochet appelait `useScanStore()` sans
 * sélecteur — l'abonnement intégral : chaque écriture du magasin re-rendait
 * l'écran porteur. Or il est porté par les trois écrans les plus sensibles,
 * l'écran de scan en tête, où le natif écrit plusieurs fois par seconde
 * pendant que le téléphone se bat déjà pour suivre le LiDAR. Le crochet ne
 * rend que des COMMANDES, et une commande lit le magasin au moment du geste :
 * `getState()`, jamais un abonnement.
 */
export function useRoomScan() {
  const store = useScanStore.getState();

  useEffect(() => {
    const subs = [
      scanEvents.addListener('onScanUpdate', (u: ScanUpdate) =>
        useScanStore.getState().applyLiveUpdate(u),
      ),
      // Pas d'écoute d'`onInstruction` : RoomPlan affiche lui-même ses consignes.
      scanEvents.addListener('onScanError', (e: { message: string }) =>
        useScanStore.getState().setError(e.message),
      ),
      // Trouvée ou non, le scan commence : une vibration, et l'écran change de phrase.
      scanEvents.addListener('onRaccord', (e: { cherche?: boolean }) => {
        const s = useScanStore.getState();
        if (!s.scanning || s.paused || s.processing || s.chercheLaPieceDAvant === !!e?.cherche) return;
        useScanStore.setState({ chercheLaPieceDAvant: !!e?.cherche });
        if (!e?.cherche) haptic('leger');
      }),
      /*
        LA SESSION EST TOMBÉE, LE RELEVÉ EST GARDÉ : on passe en pause au lieu
        d'annoncer un échec. Reprendre ou terminer, comme après un appel.
      */
      scanEvents.addListener('onScanInterrompu', (e: { raison?: string }) => {
        const s = useScanStore.getState();
        if (!s.scanning || s.processing || s.interruption) return;
        const raison = lireLaRaison(e?.raison);
        useScanStore.setState({ paused: true, interruption: raison });
        haptic('alerte');
        annoncer(`Scan interrompu. ${phraseInterruption(raison)}`);
      }),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);

  /** Démarre réellement la session (caméra déjà accordée). */
  const begin = async () => {
    // Un relevé neuf : rien du chantier d'avant (voir `repartirANeuf`).
    store.repartirANeuf();
    useFinDuScan.getState().fermer();
    enRefait = null;
    duPlanQuitte = null;
    partiDUnPlan = false;
    refaireLeScan = lancerUnScan;
    store.setError(null);
    store.beginScan();
    /*
      UNE SESSION QUI NE DÉMARRE PAS SE DIT — agent testeur SCAN : l'accueil
      et la page caméra appellent `begin` sans attendre sa réponse. Quand
      RoomPlan refusait de démarrer (caméra prise par un appel vidéo,
      session indisponible), la promesse échouait dans le vide : on touchait
      « Scanner », et rien ne se passait.
    */
    try {
      await RoomScan.start();
    } catch (e) {
      const p = signaler('releve', e ?? 'Le scan n’a pas pu démarrer.', 'scan');
      alerte(p.titre, p.message);
      return;
    }
    store.setScanning(true);
    store.setPaused(false);
    store.setScreen('scan');
  };

  return {
    begin,
    /** Point d'entrée : passe par la page caméra si l'accès n'est pas accordé. */
    start: async () => {
      const status = await RoomScan.cameraStatus();
      if (status === 'granted') return begin();
      store.setScreen('camera');
    },
    pause: () => {
      RoomScan.pause();
      store.setPaused(true);
    },
    resume: () => {
      RoomScan.resume();
      store.setPaused(false);
    },
    /**
     * Termine le scan. Il n'y a rien à découper à la main : l'appartement se
     * scanne d'une traite, et les pièces sont ensuite déduites du graphe des
     * murs puis nommées d'après le mobilier (`finalize`).
     */
    stop: async () => {
      /*
        UN SEUL ARRÊT — revue I5 : deux appuis sur « Terminer » dans la même
        image appelaient deux fois `RoomScan.stop`, et le second tombait sur
        une session déjà en train de s'assembler (au mieux une erreur, au
        pire un second dossier). Le drapeau est lu AU MAGASIN, pas dans une
        fermeture : il est vrai dès le premier appel, de façon synchrone.
      */
      if (useScanStore.getState().processing) return;
      store.setProcessing(true);
      const complement = useScanStore.getState().complementEnCours;
      const etage = useScanStore.getState().etageEnCours;
      const tour = tourDuScan;
      const depart = Date.now();
      /** Le plan d'où part ce scan, tant que le nouveau relevé n'y est pas entré. */
      let retour: PhotoDuPlan | null = null;
      try {
        // Le post-traitement RoomPlan prend quelques secondes.
        const rendu = await RoomScan.stop();
        /*
          LE HAUT DES BAIES SE LIT ICI : un coffre remonte sa fenêtre, il ne
          peut pas arriver après coup sans bouger une cote (dix baies : 0,2 s
          sans compilateur). Les murs, eux, se lisent après l'affichage. Leurs
          points n'entrent ni au plan, ni au relevé gardé.
        */
        const baies = rendu && sansCasser(() => avecLesHautsLus(rendu), { ...rendu, abords: undefined });
        // De même le haut des murs arrêtés trop bas : ils montent, ils ne peuvent pas attendre.
        const hauts = baies && sansCasser(() => avecLesHautsDesMurs(baies), { ...baies, dessusDesMurs: undefined });
        // Et la hotte, le bas des meubles hauts : la cuisine se range avec le plan (voir `geometry/facades`).
        const lu = hauts && sansCasser(() => avecLesFacadesLues(hauts), hauts);
        const devants = lu && !RETOURS_LUS.tracer ? lu.devants : undefined;
        // Baie ou double porte : cela aussi décide du plan. Un seul mur se lit, et seulement si sa porte est large.
        const sansAbords = lu && { ...lu, devants: undefined, vitres: sansCasser(() => vitresDuScan(lu), undefined) };
        const brut =
          lu && sansAbords &&
          sansCasser(
            () => (!devants ? avecLesRetoursLus(lu) : RETOURS_LUS.coulissants ? { ...sansAbords, retours: lireLesGrandesBaies(devants) } : sansAbords),
            sansAbords,
          );
        const mode: ModeDuReleve = etage !== null ? 'etage' : complement ? 'complement' : 'scan';
        const quand = Date.now();
        // Le relevé tel que RoomPlan l'a rendu, pour pouvoir l'envoyer
        // (profil › Diagnostic) avec les cotes prises au mètre.
        const garde = brut && garderLeReleveBrut(brut, mode, quand);
        /*
          CE QU'ON A VU PAR LA PORTE N'EST PAS RELEVÉ : il faut traverser
          l'ouvrant (voir `geometry/traversee`). Écarté ici, une fois, avant
          les trois issues — scan neuf, étage, passage de plus.
        */
        const { releve: result, ecartes } = brut
          ? sansCasser(() => sansCeQuOnAVuParLaPorte(brut), { releve: brut, ecartes: null })
          : { releve: brut, ecartes: null };
        // Ce que ce scan a coûté : noté même si l'on abandonne ensuite, c'est
        // une mesure, pas un dossier.
        if (result?.energie) {
          const { energie, maillage, mesures } = result;
          sansCasser(() => usePannes.getState().noterScan(energie, maillage, mesures, bilanDesReliefs(result), quand), null);
        }
        /** Le diagnostic n'emporte ce scan qu'avec le plan où il est entré. */
        const lierAuPlan = () => sansCasser(() => usePannes.getState().lierLeScan(quand, cleDuPlanOuvert(useScanStore.getState())), null);
        /*
          ET SI L'ON A ABANDONNÉ ENTRE-TEMPS, ON N'OUVRE RIEN.

          L'assemblage dure quelques secondes. Un abandon pendant ce
          moment-là remettait le magasin à zéro, puis le résultat arrivait
          et ouvrait le plan qu'on venait de jeter. Le drapeau `scanning`
          suffit à le dire : `cancel` et `reset` l'éteignent tous les deux.
        */
        // Quitté, puis un autre scan commencé : rien de ce relevé ne le touche.
        if (tour !== tourDuScan) return;
        if (!useScanStore.getState().scanning) {
          store.setProcessing(false);
          return;
        }
        /*
          TROIS ISSUES, ET UNE SEULE OUVRE UN DOSSIER.

          Un ÉTAGE s'empile sur le relevé ouvert : d'autres murs, d'autres
          pièces, rien à fusionner. UN PASSAGE DE PLUS complète le relevé au
          lieu de le remplacer — l'appareillage déjà posé survit, reprojeté
          sur les murs neufs. Un scan ordinaire, lui, ouvre un dossier.
        */
        /*
          CE QU'ON REFAIT PASSE DE CÔTÉ MAINTENANT : le nouveau relevé est
          assemblé, et il part du plan d'avant l'étage ou la pièce. `photo` rend
          l'ancien si le nouveau n'a pas un mur, et le glisse sinon sous la
          flèche « Annuler » (voir plus bas).
        */
        const refait = enRefait;
        const deCote = refait ? relevePourRevenir(refait) : undefined;
        const photo = refait ? useScanStore.getState().photoDuPlan() : null;
        if (refait && photo) refait.photo = photo;
        retour = photo ?? (etage !== null || complement ? useScanStore.getState().photoDuPlan() : null);
        const ajout = refait?.fin.genre !== 'neuf' && useScanStore.getState().canUndo;
        if (refait && ajout) {
          useScanStore.getState().retirerLeReleve();
          if (complement) useScanStore.setState({ niveauCourant: refait.fin.niveau });
        }
        // Le niveau qu'un passage de plus vient compléter, compté AVANT lui.
        const avant = complement
          ? sansCasser(() => totauxDuNiveau(useScanStore.getState(), useScanStore.getState().niveauCourant), null)
          : null;
        // Les murs d'avant : s'ils n'ont pas bougé, l'étage ou le passage n'a rien apporté.
        const mursAvant = useScanStore.getState().walls;
        // Un étage, une pièce : c'est déjà le scan de ce plan, même s'il n'y entre pas.
        if (etage !== null || complement) lierAuPlan();
        if (etage !== null) {
          useScanStore.getState().finalizeEtage(result, etage);
        } else if (complement) {
          useScanStore.setState({ piecesACote: [] });
          useScanStore.getState().finalizeMerge(result);
          useScanStore.getState().setComplement(false);
        } else {
          // Des deux plus anciens, celui qui n'attend plus : jamais une pile.
          const essais = refait ? [refait.fin.plan, refait.fin.avant?.fin.plan] : [];
          useScanStore.getState().finalize(
            result,
            refait
              ? {
                  remplace: essais.find((p) => p && deCote && p !== deCote.fin.plan) ?? null,
                  // Le relevé qu'on vient de refaire a pris la place d'un plan complet.
                  complet: !!refait.fin.avant && deCote !== refait.fin.avant && !refait.fin.avant.fin.incomplet,
                }
              : undefined,
          );
        }
        lierAuPlan();
        /*
          UN PASSAGE QUI N'A RIEN VU LE DIT — agent testeur SCAN. Un étage
          terminé sans un mur laissait l'écran de scan figé (la caméra, des
          boutons qui ne répondaient plus, aucun message) ; un « Scanner une
          pièce » vide s'annonçait « Relevé complété ». Le plan
          revient tel qu'il était, et l'on dit pourquoi rien n'a changé.
        */
        if ((etage !== null || complement || refait) && useScanStore.getState().walls === mursAvant) {
          partiDUnPlan = false;
          revenirAuReleveDAvant();
          if (photo) useScanStore.getState().remettreLePlan(photo);
          useScanStore.setState({
            processing: false,
            scanning: false,
            paused: false,
            etageEnCours: null,
            complementEnCours: false,
            screen: 'result',
          });
          if (refait) {
            // La page est toujours là, avec le relevé d'avant.
            alerte(
              'Rien de relevé',
              mursAvant.length === 0
                ? 'Aucun mur n’a été vu. Balayez lentement, du sol au plafond.'
                : 'Ce nouveau scan n’a vu aucun mur\u00a0: votre plan d’avant est gardé.',
            );
          } else if (etage !== null) {
            alerte(
              `${nomDuNiveau(etage)} : rien de relevé`,
              'Aucun mur n’a été vu : le niveau n’est pas créé. Relancez « Scanner un étage » et balayez ses murs avant de terminer.',
            );
          } else {
            alerte(
              'Aucune pièce ajoutée',
              'Ce passage n’a relevé aucun mur : le plan reste tel qu’il était. Entrez dans la pièce et balayez ses murs avant de terminer.',
            );
          }
          return;
        }
        if (refait && ajout && photo) {
          useScanStore.getState().empilerLeReleve(photo, refait.jeton, ceQuOnRefait(refait.fin).cle);
        }
        retour = null;
        // Arrivé au plan : le prochain scan dira lui-même d'où il part.
        partiDUnPlan = false;
        // La page dit « Votre plan est prêt » : l'écran du plan ne le refête pas.
        usePremieresFois.getState().marquer('planGarde');
        usePannes.getState().noterLePlan(Date.now() - depart);
        const perdus = { passagesPerdus: result?.passagesPerdus, manque: result?.manque };
        // Au journal aussi : on saura si ça arrive souvent, et pour combien de passages.
        if (perdus.passagesPerdus) enregistrerPanne(`Passages non réunis : ${perdus.passagesPerdus} (${perdus.manque ?? 'partie'})`, { ecran: 'scan · releve', fatale: false });
        ouvrirLaPageDeFin({
          genre: etage !== null ? 'etage' : complement ? 'complement' : 'neuf',
          avant,
          precision: ecartes ? direCeQuiEstEcarte(ecartes) : undefined,
          perdus,
          aCote: complement ? useScanStore.getState().piecesACote : [],
          deCote,
        });
        // Un étage ou une pièce : l'ancien est dans le plan, le nouveau à part sur le disque.
        if (refait) {
          // Un autre relevé attendait encore, repris nulle part : il garde une place.
          if (!refait.fin.avant) useScanStore.getState().choixALaCorbeille();
          useScanStore.getState().ecrireBrouillon();
        }
        lacherLaCopie();
        enRefait = null;
        duPlanQuitte = null;
        trierDeCote();
        if (rendu) sansCasser(() => garderLesHauts(hautsARejouer(rendu), quand, rendu.mesures?.lecture?.memoire?.aretesVues), null);
        if (devants && brut) {
          const encore = () => tour === tourDuScan && !useScanStore.getState().scanning;
          lireApresLePlan(devants, brut, result, { mode, quand, garde: garde!, encore, points: { abords: rendu?.abords, dessusDesMurs: rendu?.dessusDesMurs } });
        }
      } catch (e: any) {
        // L'échec d'un scan quitté ne se pose pas sur le suivant.
        if (tour !== tourDuScan) return;
        store.setProcessing(false);
        store.setComplement(false);
        // Un scan qui échoue ne laisse pas l'application armée pour
        // l'étage : sans ça, le scan SUIVANT — celui d'un autre logement —
        // atterrirait au premier étage d'un dossier qui n'a rien demandé.
        useScanStore.getState().scannerUnEtage(null);
        // Le relevé qu'on refaisait était déjà retiré : quitter ouvrait un plan troué.
        if (retour) useScanStore.getState().remettreLePlan(retour);
        // Le détail technique ne se montre plus après un vrai relevé : il va au journal.
        signaler('releve', e, 'scan');
        store.setError(e?.message ?? 'Échec du traitement du scan');
      }
    },
    startComplement: demarrerComplement,
    /**
     * RECOMMENCER APRÈS UN ÉCHEC — le même scan, à neuf : compteurs, panneau
     * et résultat tardif de l'essai raté s'en vont. S'il ne repart pas, le
     * panneau revient : sans lui, on resterait devant une caméra morte.
     */
    recommencer: async () => {
      tourDuScan += 1;
      const s = useScanStore.getState();
      s.setError(null);
      s.setPaused(false);
      try {
        await refaireLeScan();
      } catch (e: any) {
        useScanStore.getState().setError(e?.message ?? 'Le scan n’a pas pu démarrer.');
      }
    },
    /**
     * ABANDONNE LE SCAN EN COURS — ET RIEN D'AUTRE.
     *
     * Relevé au doigt, sur l'écran de scan : la croix est en haut à GAUCHE,
     * exactement là où se pose l'index de la main qui tient le téléphone
     * pendant qu'on balaie une pièce. Elle appelait `reset`, c'est-à-dire
     * la remise à zéro du magasin : murs, pièces, appareillage, notes.
     *
     * Sur un scan neuf, c'est le bon geste — il n'y a rien d'autre à jeter
     * que le scan lui-même. Sur les DEUX autres entrées, c'est une perte
     * sèche : « Scanner une pièce » et « Monter un étage » partent d'un
     * logement déjà relevé, souvent pas encore enregistré. Un doigt qui
     * frotte la croix, et le chantier de la matinée disparaît.
     *
     * On revient donc au plan, intact, quand le scan partait D'UN PLAN. Le
     * natif, lui, s'éteint pour de bon (`abandon`) : la session suivante
     * repart de zéro.
     *
     * « PARTAIT D'UN PLAN » SE SAIT, IL NE SE DEVINE PAS. La garde regardait
     * aussi s'il restait des murs dans le magasin — et il en reste presque
     * toujours : le plan qu'on vient de regarder, l'appartement témoin, un
     * relevé de la veille. Relevé du patron : « lorsqu'on commence un scan
     * et qu'on le quitte, ça mène directement au plan témoin, ça devrait
     * afficher le menu ». Seuls « Scanner une pièce » et « Scanner un
     * étage » partent d'un plan, et tous deux le disent
     * (`complementEnCours`, `etageEnCours`) ; tout autre scan est un relevé
     * neuf, lancé de l'accueil, et l'abandonner y ramène.
     */
    cancel: () => {
      // La session s'éteint pour de bon (caméra, LiDAR) : voir `abandonRoomScan`.
      const abandon = (RoomScan as { abandon?: () => void }).abandon;
      if (abandon) abandon();
      else RoomScan.pause();
      tourDuScan += 1;
      revenirAuReleveDAvant();
      const s = useScanStore.getState();
      if (partiDUnPlan || s.complementEnCours || s.etageEnCours !== null) {
        partiDUnPlan = false;
        s.setComplement(false);
        // Le panneau d'échec reste au scan qu'il concernait : revenu au plan,
        // le prochain scan d'étage ou de pièce ne doit pas s'ouvrir dessus.
        s.setError(null);
        // Sans ça, le scan SUIVANT atterrirait à l'étage qu'on vient
        // d'abandonner : c'est la même précaution que sur l'échec du
        // post-traitement.
        s.scannerUnEtage(null);
        s.setScanning(false);
        s.setPaused(false);
        s.setProcessing(false);
        s.setScreen('result');
        return;
      }
      s.reset();
    },
  };
}
