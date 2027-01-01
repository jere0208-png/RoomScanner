/**
 * LES MATIÈRES QU'ON CHOISIT — le bois d'un pied, la housse d'un canapé, le
 * plateau d'une table.
 *
 * Demande du patron : « fournir différents meubles […] décorer à sa guise avec
 * beaucoup de variété possible ». La couleur d'un meuble se choisissait déjà ;
 * sa matière, non. Elle voyage avec lui dans ses précisions (`Bois:noyer`,
 * `Housse:cuir`), comme la méridienne d'un canapé d'angle : rien de plus à
 * enregistrer, et un plan d'hier, qui n'en dit rien, garde son dessin.
 *
 * Aucune dépendance : les modèles et la fiche de réglages lisent les mêmes listes.
 */
import type { Matiere } from './modeles3d';

export interface MatiereAuChoix {
  valeur: string;
  nom: string;
  mat: Matiere;
  hex: string;
}

/** Les bois, et les peintures qui les remplacent. */
export const BOIS: MatiereAuChoix[] = [
  { valeur: 'chene', nom: 'Chêne clair', mat: 'bois', hex: '#E2CFB2' },
  { valeur: 'naturel', nom: 'Chêne', mat: 'bois', hex: '#C39A6B' },
  { valeur: 'noyer', nom: 'Noyer', mat: 'bois', hex: '#71503A' },
  { valeur: 'boisnoir', nom: 'Bois noir', mat: 'bois', hex: '#3A332E' },
  { valeur: 'blanc', nom: 'Blanc', mat: 'laque', hex: '#F1F0EC' },
  { valeur: 'noir', nom: 'Noir', mat: 'noir', hex: '#2C2D30' },
];

/** Ce dont on fait un plateau : les bois, la pierre, le verre. */
export const PLATEAUX: MatiereAuChoix[] = [
  ...BOIS,
  { valeur: 'marbre', nom: 'Marbre clair', mat: 'pierre', hex: '#EEEBE5' },
  { valeur: 'pierrenoire', nom: 'Pierre noire', mat: 'pierre', hex: '#3B3D40' },
  { valeur: 'verre', nom: 'Verre', mat: 'verre', hex: '#CFE3EA' },
];

/** Ce dont on fait un piètement ou un cadre fin. */
export const METAUX: MatiereAuChoix[] = [
  { valeur: 'noir', nom: 'Métal noir', mat: 'noir', hex: '#2C2D30' },
  { valeur: 'laiton', nom: 'Laiton', mat: 'inox', hex: '#B8925A' },
  { valeur: 'acier', nom: 'Acier', mat: 'inox', hex: '#8E9396' },
  { valeur: 'blanc', nom: 'Métal blanc', mat: 'laque', hex: '#F1F0EC' },
];

/** La housse d'un siège ou d'un lit. Sans couleur choisie, le cuir et le velours ont la leur. */
export const HOUSSES: MatiereAuChoix[] = [
  { valeur: 'tissu', nom: 'Tissu', mat: 'tissu', hex: '' },
  { valeur: 'velours', nom: 'Velours', mat: 'velours', hex: '#4F6B5E' },
  { valeur: 'cuir', nom: 'Cuir', mat: 'cuir', hex: '#9A6444' },
];

export const matiereDe = (liste: MatiereAuChoix[], valeur: string | undefined): MatiereAuChoix | undefined =>
  valeur === undefined ? undefined : liste.find((m) => m.valeur === valeur);
