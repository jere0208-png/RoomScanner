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
import { useScanStore, type SavedScan } from '../store/scanStore';
import { choixEnAttente, moinsBonQuAvant, useFinDuScan } from '../store/finDuScan';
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
    quitterSansChoisir();
    return;
  }
  const st = useScanStore.getState();
  const id = st.currentSaveId;
  if (rangerSansMot() !== 'retouche' || !id) return;
  // Court : l'icône, le bouton et la croix lui laissent deux lignes de vingt signes.
  astuce('Modifications non enregistrées', {
    icone: 'save',
    action: {
      label: 'Enregistrer',
      faire: () => {
        useScanStore.getState().enregistrerRetouche(id);
        astuce('Plan enregistré', { icone: 'save' });
      },
    },
  });
}

/**
 * Un autre plan s'ouvre pendant qu'on choisissait entre deux relevés d'un
 * étage ou d'une pièce : l'ancien est dans le plan, le nouveau se garde à
 * côté. En mode Électricité, l'ancien occupe déjà cette place : il y reste
 * s'il est le seul complet.
 */
function quitterSansChoisir(): void {
  const { fin, fermer } = useFinDuScan.getState();
  const st = useScanStore.getState();
  if (fin?.avant && useUsage.getState().modeElec && moinsBonQuAvant(fin)) {
    const { photo } = fin.avant;
    // Les passages de l'iPhone sont ceux du nouveau : la pièce suivante viendra à côté.
    st.remettreLePlan({ ...photo, etat: { ...photo.etat, passagesNatifs: null } });
  } else st.mettreDeCote();
  fermer();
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
