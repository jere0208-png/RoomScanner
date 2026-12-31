/**
 * CE QUE « REFAIRE » REFAIT, DIT PAREIL PARTOUT — le bouton, la pastille du
 * scan, la page de fin et le message du plan se suivent.
 *
 * Contrôle « compréhension » (31/12/2026) : le scan disait « votre plan reste
 * gardé », la page se taisait, et « Continuer » le supprimait. Le scan dit
 * maintenant jusqu'à quand il reste, la page qu'il va être remplacé, et le
 * plan où il est parti.
 */
import type { FinDuScan } from '../store/finDuScan';

export interface MotsDuRefait {
  bouton: string;
  /** Sur l'écran du scan. */
  pastille: string;
  /** Sous le titre de la page de fin. */
  ligne: string;
  /** Sur le plan, après « Continuer », à côté d'« Annuler ». */
  remplace: string;
  /** Le nom du geste, pour la flèche « Annuler » (voir `store/libelleDuGeste`). */
  cle: string;
}

export function ceQuOnRefait({ genre, niveau, incomplet }: Pick<FinDuScan, 'genre' | 'niveau'> & { incomplet?: boolean }): MotsDuRefait {
  if (genre === 'neuf') {
    return {
      bouton: 'Refaire le scan',
      pastille: 'Votre plan reste jusqu’à la fin',
      // Sous « Il manque un mur », « il » ne serait plus le plan.
      ligne: incomplet ? 'Ce plan remplace celui d’avant.' : 'Il remplace le plan d’avant.',
      remplace: 'Plan d’avant à\u00a0la\u00a0corbeille.',
      cle: 'scanRefait',
    };
  }
  if (genre === 'complement') {
    return {
      bouton: 'Refaire cette pièce',
      pastille: 'Pièce refaite · l’ancienne reste jusqu’à la fin',
      ligne: 'Cette pièce remplace celle d’avant.',
      remplace: 'Pièce d’avant remplacée.',
      cle: 'pieceRefaite',
    };
  }
  const [ce, mot] = niveau < 0 ? ['ce', 'sous-sol'] : niveau > 0 ? ['cet', 'étage'] : ['ce', 'niveau'];
  const grand = (x: string) => x[0].toUpperCase() + x.slice(1);
  return {
    bouton: `Refaire ${ce} ${mot}`,
    pastille: `${grand(mot)} refait · l’ancien reste jusqu’à la fin`,
    ligne: `${grand(ce)} ${mot} remplace celui d’avant.`,
    remplace: `${grand(mot)} d’avant remplacé.`,
    cle: niveau < 0 ? 'sousSolRefait' : niveau > 0 ? 'etageRefait' : 'niveauRefait',
  };
}
