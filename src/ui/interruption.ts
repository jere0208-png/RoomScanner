import { Platform } from 'react-native';

/**
 * LE SCAN S'EST ARRÊTÉ TOUT SEUL — et rien n'est perdu.
 *
 * iPhone trop chaud, logement trop grand, suivi perdu : RoomPlan ferme la
 * session. Ce qui est relevé est gardé par le natif (`onScanInterrompu`),
 * l'écran passe en pause, et la carte dit pourquoi et quoi faire.
 */
export type RaisonInterruption = 'chaud' | 'grand' | 'suivi' | 'autre';

const FAIRE: Record<RaisonInterruption, string> = {
  chaud: 'L’iPhone a trop chauffé. Vos murs sont gardés : terminez, ou laissez-le refroidir avant de reprendre.',
  grand: 'C’est le plus grand scan possible d’un coup. Terminez, puis « Scanner une autre pièce » pour la suite.',
  suivi: 'L’iPhone a perdu ses repères. Vos murs sont gardés : visez un mur déjà relevé pour reprendre.',
  autre: 'Vos murs sont gardés : visez un mur déjà relevé pour reprendre, ou terminez.',
};

/** La raison du natif, ou « autre » si une version plus récente en dit une nouvelle. */
export function lireLaRaison(raison: unknown): RaisonInterruption {
  return typeof raison === 'string' && raison in FAIRE ? (raison as RaisonInterruption) : 'autre';
}

/** « Scanner une autre pièce » réunit les passages avec iOS 17 : avant, on ne le conseille pas. */
function reunitLesPassages(): boolean {
  const version = parseFloat(String(Platform.Version));
  return !(version < 17);
}

export function phraseInterruption(raison: RaisonInterruption): string {
  if (raison === 'grand' && !reunitLesPassages()) {
    return 'C’est le plus grand scan possible d’un coup. Vos murs sont gardés : terminez.';
  }
  return FAIRE[raison];
}

/** Ce que le natif sait dire de ce qu'il a écarté (voir `Reperes.absence`). */
export type CeQuiManque = 'piece' | 'peutEtre' | 'partie';

/**
 * DES PASSAGES MANQUENT AU PLAN — après une pause ou un appel, l'iPhone peut
 * refuser de réunir ce qu'il a relevé avant et après. Le titre ne dit que ce
 * qu'on sait : une pièce, un bout, ou peut-être rien (la même pièce revue).
 * `null` : rien ne manque.
 *
 * `completer` : la page propose de scanner ce qui manque. Pas avant iOS 17,
 * où rien ne se réunit, ni quand l'ancien plan attend encore le choix : le
 * nouveau deviendrait la base d'un troisième scan. On refait alors, d'une traite.
 */
export function motsDuManque(
  perdus: number | undefined,
  manque: CeQuiManque | undefined,
  ancienEnAttente = false,
): { titre: string; phrase: string; sur: boolean; completer: boolean } | null {
  if (!perdus || perdus < 1) return null;
  const completer = reunitLesPassages() && !ancienEnAttente;
  if (manque === 'peutEtre') {
    return { titre: 'Il manque peut-être une pièce', phrase: 'Le scan a été interrompu. Comparez le plan à votre logement.', sur: false, completer };
  }
  if (!completer) {
    return {
      titre: 'Il manque une partie du scan',
      phrase: 'Une partie du scan n’a pas pu être réunie : refaites-le d’une traite pour avoir tout le logement.',
      sur: true,
      completer,
    };
  }
  const quoi = manque === 'piece' ? 'pièce' : 'partie';
  return {
    titre: manque === 'piece' ? 'Il manque une pièce' : 'Il manque une partie du scan',
    phrase: `Le scan a été interrompu. Scannez la ${quoi} qui n’est pas sur ce plan.`,
    sur: true,
    completer,
  };
}
