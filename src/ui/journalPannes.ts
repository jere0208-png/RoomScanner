/**
 * LE JOURNAL DES PANNES — ce qui s'est passé quand l'application a quitté.
 *
 * Relevé du patron : « l'app a quitté plusieurs fois après des clics sur des
 * meubles. Fais en sorte qu'on ait un diagnostic d'erreurs. »
 *
 * CE QUI SE PASSAIT, ET POURQUOI ON N'EN SAVAIT RIEN. Une erreur JavaScript
 * non rattrapée dans un gestionnaire d'appui — le doigt sur un meuble — ne
 * passe PAS par les frontières d'erreur de React : celles-ci n'attrapent que
 * le rendu. Elle remonte au gestionnaire global, et en production elle est
 * FATALE : l'application se ferme. Sans console branchée, il ne reste rien —
 * ni message, ni pile, ni même la certitude qu'il s'agissait d'un défaut du
 * programme plutôt que d'un manque de mémoire.
 *
 * CE JOURNAL EST DONC LA PREMIÈRE CHOSE À FAIRE, avant même de chercher le
 * défaut : sans lui, on cherche à l'aveugle un plantage qu'on ne sait pas
 * reproduire. Avec lui, on lit le message et la pile sur le téléphone du
 * chantier, deux jours plus tard.
 *
 * IL EST ÉCRIT SUR LE DISQUE AVANT TOUT LE RESTE. C'est la seule contrainte
 * qui compte ici : une panne fatale ne laisse pas le temps d'une deuxième
 * opération. On écrit, puis on s'occupe de l'affichage.
 *
 * DIX INCIDENTS, PAS DAVANTAGE. Un journal qui grossit sans fin finit par
 * peser dans le stockage d'un téléphone, et personne ne lit le onzième : ce
 * qu'on cherche, c'est le dernier, et éventuellement de voir qu'il s'est déjà
 * produit trois fois.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import type { EnergieDuScan, MesuresDuScan } from 'react-native-room-scan';
import type { RaccordDuPlan } from '../geometry/reunionSure';
import type { MaillageReleve } from '../geometry/maillage';
import type { BilanDesReliefs, BilanDesRetours } from '../geometry/reliefs';

export interface Panne {
  /** Quand, en millisecondes depuis l'époque : l'affichage met en français. */
  quand: number;
  /** Le message de l'erreur, tel quel. C'est lui qu'on lit en premier. */
  message: string;
  /** La pile d'appels, tronquée : au-delà, c'est du code de bibliothèque. */
  pile: string;
  /** L'écran affiché au moment de la panne — la moitié du diagnostic. */
  ecran: string;
  /** Fatale : l'application se serait fermée sans le garde-fou. */
  fatale: boolean;
  /** Déjà signalée au développeur (voir `diagnostic/pannesAuto`). */
  envoyee?: boolean;
}

const CLE = 'roomscanner.pannes.v1';
/** La dépense du dernier scan — durée, batterie, chaleur — à part des pannes. */
const CLE_ENERGIE = 'roomscanner.energie.v1';
/** Ce qu'on garde : le dernier compte, et les précédents pour voir un motif. */
export const PANNES_GARDEES = 10;
/**
 * LA PILE EST COUPÉE À MILLE SIGNES.
 *
 * Les premières lignes disent où ça a cassé ; les suivantes sont le chemin de
 * React et de ses bibliothèques, identique à chaque fois. Tout garder ferait
 * un journal illisible et un fichier qui gonfle.
 */
const PILE_MAX = 1000;

/** Ce que le dernier scan a coûté et compté. Des nombres : jamais de géométrie. */
export type DernierScan = EnergieDuScan & {
  quand: number;
  maillage?: MaillageReleve;
  mesures?: MesuresDuScan;
  reliefs?: BilanDesReliefs;
  /** De « Terminer » au plan prêt (ms). */
  attentePlan?: number;
};

/** Le maillage réduit à ses comptes : sa carte du plafond est une géométrie, elle reste au plan. */
function sansGeometrie(m: MaillageReleve): MaillageReleve {
  const { ancres, faces, sommets, classe, fichier, octets } = m;
  return {
    ancres,
    faces,
    sommets,
    classe,
    ...(fichier !== undefined ? { fichier } : {}),
    ...(octets !== undefined ? { octets } : {}),
  };
}

/**
 * Le même, prêt à quitter l'iPhone : sans le chemin du fichier, qui n'a de sens
 * qu'ici. `seul` : personne ne l'a demandé, c'est une panne qui se signale ; le
 * suivi d'ARKit au retour d'un appel reste alors sur l'iPhone.
 */
export function dernierScanAEnvoyer(seul = false): DernierScan | null {
  let d = usePannes.getState().dernierScan;
  if (seul && d?.mesures?.reprises) {
    const mesures = { ...d.mesures };
    delete mesures.reprises;
    d = { ...d, mesures };
  }
  if (!d?.maillage) return d;
  const maillage = sansGeometrie(d.maillage);
  delete maillage.fichier;
  return { ...d, maillage };
}

interface EtatPannes {
  charge: boolean;
  incidents: Panne[];
  /**
   * CE QUE LE DERNIER SCAN A COÛTÉ. Relevé du patron : « le scan consomme
   * beaucoup de batterie ». Un chiffre par scan, ici, pour comparer — un scan
   * à l'autre, une version à l'autre.
   */
  dernierScan: DernierScan | null;
  noterScan: (e: EnergieDuScan, maillage?: MaillageReleve, mesures?: MesuresDuScan, reliefs?: BilanDesReliefs) => void;
  /** Le plan est prêt : combien de temps « Terminer » l'a fait attendre. */
  noterLePlan: (ms: number) => void;
  /** Ce que le plan a fait de la pièce suivante. `mesures` : celles de ce scan-là ; d'un autre, on n'écrit rien. */
  noterLeRaccord: (mesures: MesuresDuScan | undefined, plan: RaccordDuPlan) => void;
  /** Les retours du scan noté à `quand`, lus après l'affichage du plan. */
  noterLesRetours: (quand: number | undefined, retours: BilanDesRetours) => void;
  charger: () => Promise<void>;
  /** Ces pannes-là sont parties : on ne les renverra pas. */
  marquerEnvoyees: (parties: Panne[]) => void;
  vider: () => void;
}

export const usePannes = create<EtatPannes>((set, get) => ({
  charge: false,
  incidents: [],
  dernierScan: null,
  noterScan: (e, maillage, mesures, reliefs) => {
    const d = {
      secondes: e.secondes,
      batterie: e.batterie,
      thermique: e.thermique,
      quand: Date.now(),
      ...(maillage ? { maillage: sansGeometrie(maillage) } : {}),
      ...(mesures ? { mesures } : {}),
      ...(reliefs ? { reliefs } : {}),
    };
    set({ dernierScan: d });
    AsyncStorage.setItem(CLE_ENERGIE, JSON.stringify(d)).catch(() => {});
  },
  noterLePlan: (ms) => {
    const avant = get().dernierScan;
    if (!avant) return;
    const d = { ...avant, attentePlan: Math.round(ms) };
    set({ dernierScan: d });
    AsyncStorage.setItem(CLE_ENERGIE, JSON.stringify(d)).catch(() => {});
  },
  noterLeRaccord: (mesures, plan) => {
    const avant = get().dernierScan;
    if (!avant || !mesures || avant.mesures !== mesures) return;
    const { reprises } = mesures;
    const d = { ...avant, mesures: { ...mesures, reprises: { ...reprises, raccord: { ...reprises?.raccord, plan } } } };
    set({ dernierScan: d });
    AsyncStorage.setItem(CLE_ENERGIE, JSON.stringify(d)).catch(() => {});
  },
  noterLesRetours: (quand, retours) => {
    const avant = get().dernierScan;
    if (!avant?.reliefs || avant.quand !== quand) return;
    const d = { ...avant, reliefs: { ...avant.reliefs, retours } };
    set({ dernierScan: d });
    AsyncStorage.setItem(CLE_ENERGIE, JSON.stringify(d)).catch(() => {});
  },
  charger: async () => {
    const brutEnergie = await AsyncStorage.getItem(CLE_ENERGIE).catch(() => null);
    try {
      const e = JSON.parse(brutEnergie ?? 'null');
      if (e && typeof e === 'object' && typeof e.secondes === 'number') {
        set({ dernierScan: e });
      }
    } catch {
      // Un journal illisible ne vaut pas une panne.
    }
    const brut = await AsyncStorage.getItem(CLE).catch(() => null);
    let lu: unknown = [];
    try {
      lu = JSON.parse(brut ?? '[]');
    } catch {
      lu = [];
    }
    const propre = Array.isArray(lu)
      ? (lu.filter(
          (x) =>
            !!x &&
            typeof x === 'object' &&
            typeof (x as Panne).message === 'string' &&
            typeof (x as Panne).quand === 'number',
        ) as Panne[])
      : [];
    // Une panne pendant la lecture du disque ne doit pas être effacée par elle.
    // Elle attendait nos lignes pour s'écrire à leur suite (voir `enregistrerPanne`).
    const { charge, incidents: tombees } = usePannes.getState();
    if (charge) return;
    const tout = [...tombees, ...propre].slice(0, PANNES_GARDEES);
    set({ charge: true, incidents: tout });
    if (tombees.length > 0) AsyncStorage.setItem(CLE, JSON.stringify(tout)).catch(() => {});
  },
  marquerEnvoyees: (parties) => {
    const cle = (p: Panne) => `${p.quand}|${p.message}`;
    const faites = new Set(parties.map(cle));
    set((e) => ({ incidents: e.incidents.map((p) => (faites.has(cle(p)) ? { ...p, envoyee: true } : p)) }));
    AsyncStorage.setItem(CLE, JSON.stringify(usePannes.getState().incidents)).catch(() => {});
  },
  vider: () => {
    set({ incidents: [] });
    AsyncStorage.removeItem(CLE).catch(() => {});
  },
}));

/**
 * ENREGISTRE UNE PANNE — appelable de n'importe où, y compris hors de React.
 *
 * ELLE NE PEUT PAS ÉCHOUER, et c'est sa seule vraie exigence : une fonction de
 * diagnostic qui lève une erreur pendant qu'on traite une erreur fait perdre
 * la panne d'origine, et l'on se retrouve à chercher un défaut qui n'existe
 * pas. Tout ce qu'elle fait est donc sous garde.
 */
export function enregistrerPanne(
  erreur: unknown,
  contexte: { ecran?: string; fatale?: boolean } = {},
): Panne {
  const message = (() => {
    try {
      if (erreur instanceof Error) return erreur.message || String(erreur);
      if (typeof erreur === 'string') return erreur;
      return JSON.stringify(erreur) ?? 'Erreur sans message';
    } catch {
      return 'Erreur illisible';
    }
  })();
  const pile = (() => {
    try {
      const p = erreur instanceof Error ? erreur.stack ?? '' : '';
      // Le chemin du programme sur l'iPhone, répété à chaque ligne, mangeait
      // les mille signes : on ne gardait que sept appels sur vingt.
      return p.replace(/(?:file:\/\/)?\/[^\s()]*\/main\.jsbundle/g, 'main.jsbundle').slice(0, PILE_MAX);
    } catch {
      return '';
    }
  })();
  const panne: Panne = {
    quand: Date.now(),
    message: message.slice(0, 400),
    pile,
    ecran: contexte.ecran ?? '?',
    fatale: contexte.fatale ?? false,
  };
  try {
    const avant = usePannes.getState().incidents;
    // Le plus récent en tête : c'est celui qu'on vient chercher.
    const apres = [panne, ...avant].slice(0, PANNES_GARDEES);
    usePannes.setState({ incidents: apres });
    /*
      ON ÉCRIT TOUT DE SUITE, SANS ATTENDRE.

      Une panne fatale ne laisse pas le temps d'une deuxième opération : si
      l'écriture était différée — regroupée, retardée d'une seconde —, la
      seule panne qui compte vraiment serait justement celle qu'on perdrait.
    */
    // AVANT LA LECTURE DU DISQUE, on écrirait par-dessus les pannes d'hier :
    // la lecture, lancée ici si besoin, écrit alors les deux ensemble.
    if (usePannes.getState().charge) AsyncStorage.setItem(CLE, JSON.stringify(apres)).catch(() => {});
    else usePannes.getState().charger().catch(() => {});
  } catch {
    // Le journal ne fait jamais tomber ce qu'il observe.
  }
  return panne;
}

/** La panne mise en français, pour l'écran de diagnostic. */
export function datePanne(quand: number): string {
  try {
    return new Date(quand).toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}
