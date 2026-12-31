/**
 * LE LUMINAIRE CHOISI — ce qui pend, s'encastre ou s'accroche à un point lumineux.
 *
 * Demande du patron (31/12/2026) : « tout doit être personnalisable et réaliste.
 * Plus d'ampoules qui tombent, mais un large choix de suspensions ».
 *
 * Le POINT (`CeilingFixture`, ou l'applique murale) dit où et sur quel circuit ;
 * le LUMINAIRE dit à quoi il ressemble et ce qu'il éclaire. Deux objets, pour
 * que changer de suspension ne touche ni la norme, ni les liens, ni les cotes.
 *
 * SOCLE COMMUN des deux chantiers (modèles 3D, propositions) : le premier
 * remplit le catalogue, le second y choisit. Un champ absent vaut le défaut du
 * modèle ; un modèle inconnu (plan venu d'une version plus récente) se lit
 * comme le défaut de sa pièce, sans jamais effacer le choix.
 */
export type PoseDeLuminaire = 'suspendu' | 'plafond' | 'encastre' | 'mural' | 'ruban';
export type StyleDeLuminaire = 'epure' | 'chaleureux' | 'industriel' | 'naturel' | 'chic';
/** La couleur du blanc, en kelvins. */
export type Blanc = 2700 | 3000 | 4000;

/** Ce que l'utilisateur a réglé. Tout est facultatif sauf le modèle. */
export interface Luminaire {
  modele: string;
  /** Finition, parmi celles du modèle. */
  finition?: string;
  /** Diamètre ou longueur (m), dans les bornes du modèle. */
  taille?: number;
  /** Bas du luminaire sous le plafond (m) — suspendus seulement. */
  descente?: number;
  /** Orientation au plafond (rad), pour ce qui a un sens : barre, rail. */
  angle?: number;
  blanc?: Blanc;
  /** 0,1 à 1. */
  intensite?: number;
}

export interface ModeleDeLuminaire {
  id: string;
  /** Le mot que lit l'utilisateur. Ni marque, ni jargon. */
  nom: string;
  pose: PoseDeLuminaire;
  styles: StyleDeLuminaire[];
  finitions: { id: string; nom: string; teinte: string }[];
  taille: { min: number; max: number; defaut: number };
  descente?: { min: number; max: number; defaut: number };
  /** Flux au plein (lumens) à la taille par défaut : il décide du NOMBRE de points. */
  lumens: number;
  /** Ouverture du faisceau (degrés) ; 360 pour ce qui éclaire partout. */
  faisceau: number;
  /** Accepté dans les volumes de la salle d'eau et dehors. */
  humide?: boolean;
}
