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

/**
 * DES PASSAGES MANQUENT AU PLAN — après une pause ou un appel, l'iPhone peut
 * refuser de réunir ce qu'il a relevé avant et après. Le plan ouvre le
 * passage le plus complet ; on dit que le reste n'y est pas. Rien sinon.
 */
export function phrasePassagesPerdus(perdus: number | undefined): string | null {
  if (!perdus || perdus < 1) return null;
  if (!reunitLesPassages()) {
    return 'Une partie du scan n’a pas pu être réunie : refaites-le d’une traite pour avoir tout le logement.';
  }
  return 'Une partie du scan n’a pas pu être réunie : ajoutez-la avec « Scanner une autre pièce ».';
}
