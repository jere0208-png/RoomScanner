/**
 * LE TRAVAIL NON ENREGISTRÉ SE RANGE EN PARTANT — sans rien demander.
 *
 * Relevé du patron : « lorsqu'on quitte un plan pas enregistré, on ne doit
 * plus voir le message pop-up qui embête ». La fenêtre « Modifications non
 * enregistrées » posait une question à chaque sortie ; on la balayait sans
 * la lire, et le jour où elle comptait, on la balayait aussi.
 *
 * Plus de question, donc, mais plus de perte non plus — `mettreDeCote` (voir
 * `scanStore`) range ce qu'il y a à ranger :
 *
 *   — UN PLAN NEUF, jamais enregistré, entre dans la liste des plans avec son
 *     compte à rebours, « Autosuppression dans 11 h 52 ». Douze heures pour
 *     l'enregistrer d'un appui ; ensuite il s'en va seul. C'est tout : la
 *     liste le dit, rien d'autre ne le répète ;
 *
 *   — LES MODIFICATIONS D'UN PLAN ENREGISTRÉ sont gardées à côté de lui, sans
 *     échéance (revue « Agathe » : elles s'effaçaient au bout de douze heures). Une
 *     pastille passe en bas de l'écran — elle ne prend pas le doigt, ne
 *     bloque rien — avec de quoi les enregistrer sur-le-champ ; et la ligne
 *     du plan porte un rappel ambré tant qu'elles attendent.
 *
 * Un seul endroit pour les trois sorties (la flèche de retour, « Nouveau
 * scan », un autre plan ouvert depuis la bibliothèque) : une sortie qui
 * naîtrait demain n'aurait qu'à l'appeler.
 */
import { useEffect, useState } from 'react';
import { apresEcriture, couperLeNom, ecrirePlansMaintenant, useScanStore, type SavedScan, type SuiteDuRangement } from '../store/scanStore';
import { choixEnAttente, laisserLeChoix } from '../store/finDuScan';
import { useUsage } from '../store/usage';
import { astuce } from './astuce';

const deux = (n: number) => String(n).padStart(2, '0');

/** « 11 h 05 », « 38 min », « moins d'une minute ». */
export function delaiRestant(jusqua: number, maintenant = Date.now()): string {
  const min = Math.floor((jusqua - maintenant) / 60000);
  if (min < 1) return 'moins d’une minute';
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${deux(min % 60)}`;
}

/**
 * Ce qu'une ligne de plan dit de son attente — ou rien.
 *
 * EN DEUX TEMPS — relevé du patron : « sur le menu, "autosuppression…" est
 * coupé et on ne voit pas la suite ; mets-le en petit et gris sous le "non
 * enregistré" ». La phrase tenait sur UNE ligne, et la largeur d'une carte
 * coupait justement le délai, c'est-à-dire ce qu'on venait lire. `titre` dit
 * l'état (en ambre), `delai` le compte à rebours (petit, gris, dessous) ;
 * `texte` garde la phrase entière pour la synthèse vocale.
 */
export function etatDAttente(
  scan: SavedScan,
  maintenant = Date.now(),
): { sorte: 'nouveau' | 'retouche'; titre: string; delai: string; texte: string } | null {
  if (scan.supprimeLe) {
    const d = delaiRestant(scan.supprimeLe, maintenant);
    return {
      sorte: 'nouveau',
      titre: 'Non enregistré',
      delai: `Autosuppression dans ${d}`,
      texte: `Non enregistré · autosuppression dans ${d}`,
    };
  }
  if (scan.retouche) {
    // Elles n'expirent plus (voir `purgerLesEchus`) : pas de compte à rebours.
    return {
      sorte: 'retouche',
      // Les mots de l'accueil, qui tiennent sur la ligne d'un petit iPhone.
      titre: 'À enregistrer',
      delai: 'Modifications gardées',
      texte: 'Modifications non enregistrées · gardées à côté du plan',
    };
  }
  return null;
}

/**
 * L'HEURE QUI AVANCE, pour les comptes à rebours — et le ménage qui va avec.
 *
 * Une fois par minute : c'est la finesse du compte à rebours affiché, et ce
 * qui a passé son échéance quitte la liste au même rythme, sous les yeux.
 */
export function useMaintenant(pas = 60000): number {
  const [maintenant, setMaintenant] = useState(() => Date.now());
  useEffect(() => {
    const tic = () => {
      setMaintenant(Date.now());
      useScanStore.getState().purgerLesEchus();
    };
    tic();
    const id = setInterval(tic, pas);
    return () => clearInterval(id);
  }, [pas]);
  return maintenant;
}

/**
 * Range le travail de l'écran, et le dit quand il faut le dire.
 *
 * LE PARTICULIER N'A RIEN À RANGER : son plan s'enregistre tout seul —
 * relevé du patron, point 4 de la réflexion « grand public ». La mise de
 * côté reste l'outil de l'électricien, qui retouche le dossier d'un client
 * et décide, lui, quand la retouche devient le plan remis.
 */
export function rangerLeTravail(): void {
  // Des murs qu'on traçait encore se posent AVANT : posés au démontage de
  // l'écran, ils arrivaient après le rangement, et n'étaient nulle part.
  useScanStore.getState().poserLeTraceEnCours();
  if (choixEnAttente()) {
    laisserLeChoix();
    return;
  }
  const st = useScanStore.getState();
  const id = st.currentSaveId;
  if (rangerSansMot() !== 'retouche' || !id) return;
  // Court : l'icône, le bouton et la croix lui laissent deux lignes de vingt signes.
  astuce('Modifications non enregistrées', {
    icone: 'save',
    partout: true,
    action: {
      label: 'Enregistrer',
      faire: () => {
        useScanStore.getState().enregistrerRetouche(id);
        astuce('Plan enregistré', { icone: 'save', partout: true });
      },
    },
  });
}

/**
 * RANGER, ET ATTENDRE QUE CE SOIT SUR LE DISQUE — pour un départ que personne
 * n'a touché à l'écran (Siri, Spotlight). Rend faux si le stockage n'en a pas
 * voulu : on reste alors sur le plan, et le message de l'écriture dit quoi
 * faire. Un nouveau relevé efface le filet : parti quand même, il emportait
 * la seule copie.
 */
export async function rangerSurLeDisque(): Promise<boolean> {
  const avant = useScanStore.getState().saves;
  rangerLeTravail();
  if (useScanStore.getState().saves === avant) return true;
  ecrirePlansMaintenant();
  return apresEcriture();
}

/** La même chose, sans rien dire. Rend ce que `mettreDeCote` a fait. */
export function rangerSansMot(): 'rien' | 'nouveau' | 'retouche' {
  const st = useScanStore.getState();
  /*
    UN RELEVÉ NEUF S'ENREGISTRE, MÊME EN MODE ÉLECTRICITÉ — revues « Karim »
    et « Sophie » : la visite du lundi, quittée sans « Enregistrer »,
    s'effaçait le mardi soir, sans un mot. La mise de côté garde son sens
    pour la RETOUCHE d'un plan client déjà enregistré : c'est là que
    l'électricien décide lui-même du plan remis.
  */
  if ((!useUsage.getState().modeElec || planJamaisEnregistre()) && st.enregistrerAuto()) return 'rien';
  return st.mettreDeCote();
}

/**
 * OÙ EST PARTI LE PLAN EN COURS. Des retouches nomment leur plan : dites sur
 * celui qu'on vient d'ouvrir, « gardées à côté du plan » parlait du mauvais.
 */
export function motDuRangement(sorte: Exclude<SuiteDuRangement, 'rien' | 'echec'>, nom: string): string {
  const plan = nom.trim() ? `« ${couperLeNom(nom.trim(), 24)} »` : 'votre plan';
  if (sorte === 'retouche') return `Modifications gardées à côté de ${plan}`;
  if (sorte === 'enregistre') return `Modifications enregistrées dans ${plan}`;
  return sorte === 'garde' ? 'Plan en cours gardé 12 h dans « Mes plans »' : 'Plan en cours rangé dans « Mes plans »';
}

/**
 * LE PLAN EN COURS, RETROUVÉ AU DÉMARRAGE, SE RANGE COMME EN LE QUITTANT : ses
 * derniers murs posés, puis la même règle que la flèche de retour — un plan
 * neuf s'enregistre, la retouche d'un plan client reste à côté de lui en mode
 * Électricité. Rend la main une fois le tout écrit.
 */
export async function rangerLePlanEnCours(): Promise<SuiteDuRangement> {
  /*
    LE MODE SE LIT AVANT DE RANGER : pris pour un particulier parce que le
    disque n'avait pas répondu, l'électricien voyait ses retouches écrites dans
    le plan remis à son client.
  */
  if (!useUsage.getState().charge) {
    await useUsage.getState().charger();
    useUsage.getState().deduireDuPasse(useScanStore.getState().saves);
  }
  return useScanStore.getState().rangerLeBrouillon(() => {
    useScanStore.getState().poserLeTraceEnCours();
    rangerSansMot();
  });
}

/**
 * Le plan à l'écran n'a jamais été enregistré : neuf, ou seulement gardé
 * douze heures. Il n'a encore rien d'un plan remis — il ne doit pas se
 * perdre.
 */
export function planJamaisEnregistre(): boolean {
  const st = useScanStore.getState();
  if (!st.currentSaveId) return true;
  const entree = st.saves.find((x) => x.id === st.currentSaveId);
  return !entree || !!entree.supprimeLe;
}
