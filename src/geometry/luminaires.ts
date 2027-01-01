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
import type { RoomUse } from './nfc15100';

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
  /**
   * Orientation au plafond (rad), pour ce qui a un sens : barre, rail, spot
   * orientable. Son long suit (cos, sin) dans le repère (x, z) du plan.
   */
  angle?: number;
  blanc?: Blanc;
  /** 0,1 à 1. */
  intensite?: number;
  /**
   * L'APP L'A CHOISI, pas la personne : il suit l'ambiance de la pièce (voir
   * `ambiances`). Sa finition d'avant, ou rien s'il n'avait pas de modèle.
   */
  accord?: string;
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
  /** Les points qui peuvent le porter (voir `modelesPour`). */
  points: PointDeLumiere[];
  /** Ce que sa lumière dessine dans la pièce : c'est elle que montre la 3D. */
  forme: FormeDeLumiere;
  /**
   * SA HAUTEUR (m), câble non compris : une part fixe, et une part par mètre de
   * `taille`. Elle borne la descente : un abat-jour ne rentre pas dans le plafond.
   */
  corps: { fixe: number; parMetre: number };
  /** Il s'allonge : `taille` est une longueur, son flux et son emprise la suivent. */
  long?: boolean;
}

/** Le point électrique : un genre de plafond, ou l'applique du mur. */
export type PointDeLumiere = 'dcl' | 'spot' | 'applique' | 'led' | 'mural';

/**
 * LA FORME DE LA LUMIÈRE : `cone`, le faisceau d'un spot ; `halo`, un globe qui
 * éclaire partout ; `bas`, un abat-jour opaque, ouvert dessous ; `mur`, une
 * applique qui lave son mur ; `ligne`, un ruban ou une barre.
 */
export type FormeDeLumiere = 'cone' | 'halo' | 'bas' | 'mur' | 'ligne';

// ------------------------------------------------------------- les finitions

const F = {
  blanc: { id: 'blanc', nom: 'Blanc', teinte: '#F3F2EE' },
  noir: { id: 'noir', nom: 'Noir', teinte: '#2C2D30' },
  laiton: { id: 'laiton', nom: 'Laiton', teinte: '#B8935A' },
  acier: { id: 'acier', nom: 'Acier', teinte: '#C6CACE' },
  sauge: { id: 'sauge', nom: 'Vert sauge', teinte: '#8F9C86' },
  terre: { id: 'terre', nom: 'Terre cuite', teinte: '#B0755C' },
  sable: { id: 'sable', nom: 'Sable', teinte: '#D8CBB6' },
  lin: { id: 'lin', nom: 'Lin', teinte: '#E6DCCB' },
  gris: { id: 'gris', nom: 'Gris', teinte: '#A7A299' },
  naturel: { id: 'naturel', nom: 'Naturel', teinte: '#C79F6B' },
  chene: { id: 'chene', nom: 'Chêne', teinte: '#D2B48C' },
  noyer: { id: 'noyer', nom: 'Noyer', teinte: '#71503A' },
  fume: { id: 'fume', nom: 'Fumé', teinte: '#5C5650' },
  ambre: { id: 'ambre', nom: 'Ambre', teinte: '#B98249' },
  clair: { id: 'clair', nom: 'Clair', teinte: '#DDE6E6' },
} as const;

/** Le bas d'une suspension ne descend jamais plus près du sol, même sur une table (m). */
const BAS_MINIMAL = 1.2;
/** Sous une suspension où l'on passe, on garde de quoi passer, un chapeau sur la tête (m). */
const BAS_DE_PASSAGE = 2.1;
/** Hors d'une table, rien ne pend d'office sous ce plafond-là (m) : à deux mètres du sol, on l'a dans les yeux. */
const PLAFOND_A_SUSPENSION = 2.7;
/** Au-dessus d'un lit, on se redresse sans la toucher, et l'on voit le mur par-dessous (m). */
const BAS_SUR_LIT = 1.9;
/** Le câble le plus court qu'on laisse voir (m). */
const CABLE_MINIMAL = 0.08;

type Descente = NonNullable<ModeleDeLuminaire['descente']>;
const suspension = (
  m: Omit<ModeleDeLuminaire, 'pose' | 'points' | 'descente'> & { descente?: Partial<Descente> },
): ModeleDeLuminaire => ({
  ...m,
  pose: 'suspendu',
  points: ['dcl'],
  // Un câble se commande long : sous cinq mètres de plafond, la table a quand même sa lampe.
  descente: { min: 0.25, max: 4.5, defaut: 0.75, ...m.descente },
});

// ------------------------------------------------------------- le catalogue

/**
 * LE CATALOGUE — ce qui se trouve en magasin aujourd'hui, une forme par entrée :
 * deux modèles ne se distinguent jamais par la seule couleur, qui est une finition.
 * Les flux sont ceux des lampes et des modules courants : 806 lm, la lampe
 * « 60 W » d'aujourd'hui ; 1 055, la « 75 W » ; 450, un spot encastré ; environ
 * 90 lm par watt pour un module intégré. L'ordre est celui de l'affichage.
 */
export const LUMINAIRES: ModeleDeLuminaire[] = [
  // ------------------------------------------------------------ suspensions
  suspension({
    id: 'abat-jour', nom: 'Abat-jour en tissu', styles: ['chaleureux', 'epure', 'chic'],
    finitions: [F.lin, F.blanc, F.gris, F.noir, F.terre],
    taille: { min: 0.3, max: 0.7, defaut: 0.45 }, lumens: 1055, faisceau: 360, forme: 'halo',
    corps: { fixe: 0, parMetre: 0.58 },
  }),
  suspension({
    id: 'globe-opalin', nom: 'Globe opalin', styles: ['epure', 'chic'],
    finitions: [F.noir, F.blanc, F.laiton],
    taille: { min: 0.2, max: 0.5, defaut: 0.3 }, lumens: 1055, faisceau: 360, forme: 'halo',
    corps: { fixe: 0.05, parMetre: 1 },
  }),
  suspension({
    id: 'dome', nom: 'Dôme en métal', styles: ['industriel', 'epure'],
    finitions: [F.noir, F.blanc, F.sauge, F.terre, F.laiton],
    taille: { min: 0.3, max: 0.6, defaut: 0.4 }, lumens: 806, faisceau: 110, forme: 'bas',
    corps: { fixe: 0.06, parMetre: 0.48 },
  }),
  suspension({
    id: 'cloche', nom: 'Cloche en métal', styles: ['industriel', 'chaleureux'],
    finitions: [F.blanc, F.noir, F.sauge, F.laiton],
    taille: { min: 0.18, max: 0.45, defaut: 0.28 }, lumens: 806, faisceau: 90, forme: 'bas',
    corps: { fixe: 0.05, parMetre: 0.95 },
  }),
  suspension({
    id: 'cone-ceramique', nom: 'Petit cône en céramique', styles: ['naturel', 'chaleureux'],
    finitions: [F.blanc, F.sable, F.terre, F.noir],
    taille: { min: 0.15, max: 0.35, defaut: 0.22 }, lumens: 470, faisceau: 90, forme: 'bas',
    corps: { fixe: 0.03, parMetre: 0.8 },
  }),
  suspension({
    id: 'cylindre', nom: 'Cylindre étroit', styles: ['epure', 'industriel', 'chic'],
    finitions: [F.noir, F.blanc, F.laiton],
    taille: { min: 0.05, max: 0.14, defaut: 0.07 }, lumens: 450, faisceau: 40, forme: 'cone',
    corps: { fixe: 0.3, parMetre: 0 },
  }),
  suspension({
    id: 'disque-suspendu', nom: 'Disque fin', styles: ['epure', 'chic'],
    finitions: [F.blanc, F.noir, F.laiton],
    taille: { min: 0.35, max: 0.8, defaut: 0.5 }, lumens: 2000, faisceau: 120, forme: 'bas',
    corps: { fixe: 0.08, parMetre: 0 },
  }),
  suspension({
    id: 'anneau', nom: 'Anneau lumineux', styles: ['chic', 'epure'],
    finitions: [F.laiton, F.noir, F.blanc],
    taille: { min: 0.4, max: 1.2, defaut: 0.7 }, lumens: 2400, faisceau: 120, forme: 'bas',
    corps: { fixe: 0.05, parMetre: 0 },
  }),
  suspension({
    id: 'tressee', nom: 'Fibre tressée', styles: ['naturel', 'chaleureux'],
    finitions: [F.naturel, F.noir, F.blanc],
    taille: { min: 0.35, max: 0.7, defaut: 0.5 }, lumens: 1055, faisceau: 360, forme: 'halo',
    corps: { fixe: 0, parMetre: 0.62 },
  }),
  suspension({
    id: 'papier', nom: 'Boule en papier', styles: ['naturel', 'epure'],
    finitions: [F.blanc, F.sable],
    taille: { min: 0.35, max: 0.8, defaut: 0.45 }, lumens: 1055, faisceau: 360, forme: 'halo',
    corps: { fixe: 0, parMetre: 0.94 },
  }),
  suspension({
    id: 'lamelles', nom: 'Lamelles de bois', styles: ['naturel', 'chaleureux'],
    finitions: [F.chene, F.noyer],
    taille: { min: 0.3, max: 0.6, defaut: 0.42 }, lumens: 1055, faisceau: 360, forme: 'halo',
    corps: { fixe: 0, parMetre: 0.6 },
  }),
  suspension({
    id: 'verre-souffle', nom: 'Verre soufflé', styles: ['chic', 'industriel'],
    finitions: [F.fume, F.ambre, F.clair],
    taille: { min: 0.16, max: 0.4, defaut: 0.24 }, lumens: 470, faisceau: 360, forme: 'halo',
    corps: { fixe: 0.05, parMetre: 1.1 },
  }),
  suspension({
    id: 'trois-globes', nom: 'Trois globes', styles: ['chic', 'chaleureux'],
    finitions: [F.laiton, F.noir],
    taille: { min: 0.3, max: 0.6, defaut: 0.4 }, lumens: 1410, faisceau: 360, forme: 'halo',
    corps: { fixe: 0.04, parMetre: 1.3 }, descente: { min: 0.5, defaut: 0.9 },
  }),
  suspension({
    id: 'barre', nom: 'Barre lumineuse', styles: ['epure', 'industriel', 'chic'],
    finitions: [F.noir, F.blanc, F.laiton, F.chene],
    taille: { min: 0.8, max: 1.8, defaut: 1.2 }, lumens: 2400, faisceau: 120, forme: 'ligne',
    corps: { fixe: 0.05, parMetre: 0 }, long: true,
  }),
  suspension({
    id: 'trois-alignes', nom: 'Trois abat-jour alignés', styles: ['industriel', 'chaleureux'],
    finitions: [F.noir, F.blanc, F.sauge, F.laiton],
    taille: { min: 0.7, max: 1.6, defaut: 1 }, lumens: 1410, faisceau: 90, forme: 'bas',
    corps: { fixe: 0.2, parMetre: 0 }, long: true,
  }),

  // ----------------------------------------------------------- plafonniers
  {
    id: 'plafonnier-disque', nom: 'Disque plat', pose: 'plafond', points: ['dcl', 'applique'],
    styles: ['epure', 'chic'], finitions: [F.blanc, F.noir, F.laiton],
    taille: { min: 0.22, max: 0.6, defaut: 0.35 }, lumens: 2000, faisceau: 120, forme: 'bas',
    corps: { fixe: 0.045, parMetre: 0 }, humide: true,
  },
  {
    id: 'plafonnier-dome', nom: 'Dôme opalin', pose: 'plafond', points: ['dcl', 'applique'],
    styles: ['epure', 'chaleureux'], finitions: [F.blanc, F.acier, F.laiton],
    taille: { min: 0.22, max: 0.45, defaut: 0.3 }, lumens: 1500, faisceau: 360, forme: 'halo',
    corps: { fixe: 0.02, parMetre: 0.28 }, humide: true,
  },
  {
    id: 'plafonnier-carre', nom: 'Carré plat', pose: 'plafond', points: ['dcl', 'applique'],
    styles: ['epure', 'industriel'], finitions: [F.blanc, F.noir],
    taille: { min: 0.22, max: 0.6, defaut: 0.3 }, lumens: 1800, faisceau: 120, forme: 'bas',
    corps: { fixe: 0.05, parMetre: 0 }, humide: true,
  },
  {
    id: 'plafonnier-tissu', nom: 'Tambour en tissu', pose: 'plafond', points: ['dcl', 'applique'],
    styles: ['chaleureux', 'chic'], finitions: [F.lin, F.blanc, F.gris, F.noir],
    taille: { min: 0.3, max: 0.6, defaut: 0.4 }, lumens: 1600, faisceau: 360, forme: 'halo',
    corps: { fixe: 0.15, parMetre: 0 },
  },
  {
    id: 'plafonnier-globe', nom: 'Globe au plafond', pose: 'plafond', points: ['dcl', 'applique'],
    styles: ['chic', 'chaleureux'], finitions: [F.laiton, F.noir, F.blanc],
    taille: { min: 0.14, max: 0.3, defaut: 0.2 }, lumens: 806, faisceau: 360, forme: 'halo',
    corps: { fixe: 0.06, parMetre: 1 }, humide: true,
  },

  // ----------------------------------------------------------------- spots
  {
    id: 'spot-rond', nom: 'Spot rond', pose: 'encastre', points: ['spot'],
    styles: ['epure', 'chaleureux', 'industriel', 'naturel', 'chic'], finitions: [F.blanc, F.noir, F.laiton, F.acier],
    taille: { min: 0.07, max: 0.12, defaut: 0.085 }, lumens: 450, faisceau: 60, forme: 'cone',
    corps: { fixe: 0.006, parMetre: 0 }, humide: true,
  },
  {
    id: 'spot-carre', nom: 'Spot carré', pose: 'encastre', points: ['spot'],
    styles: ['epure', 'chic'], finitions: [F.blanc, F.noir, F.acier],
    taille: { min: 0.07, max: 0.12, defaut: 0.085 }, lumens: 450, faisceau: 60, forme: 'cone',
    corps: { fixe: 0.006, parMetre: 0 }, humide: true,
  },
  {
    id: 'spot-orientable', nom: 'Spot orientable', pose: 'encastre', points: ['spot'],
    styles: ['epure', 'chic', 'industriel'], finitions: [F.blanc, F.noir, F.acier],
    taille: { min: 0.08, max: 0.12, defaut: 0.09 }, lumens: 450, faisceau: 38, forme: 'cone',
    corps: { fixe: 0.022, parMetre: 0 },
  },
  {
    id: 'spot-double', nom: 'Spot double', pose: 'encastre', points: ['spot'],
    styles: ['industriel', 'epure'], finitions: [F.noir, F.blanc],
    taille: { min: 0.16, max: 0.24, defaut: 0.18 }, lumens: 900, faisceau: 38, forme: 'cone',
    corps: { fixe: 0.022, parMetre: 0 },
  },
  {
    id: 'spot-saillie', nom: 'Cylindre au plafond', pose: 'plafond', points: ['spot', 'dcl'],
    styles: ['epure', 'industriel', 'chic'], finitions: [F.noir, F.blanc, F.laiton],
    taille: { min: 0.06, max: 0.13, defaut: 0.08 }, lumens: 450, faisceau: 60, forme: 'cone',
    corps: { fixe: 0.1, parMetre: 0 }, humide: true,
  },
  {
    id: 'rail', nom: 'Rail à spots', pose: 'plafond', points: ['dcl', 'spot'],
    styles: ['industriel', 'epure'], finitions: [F.noir, F.blanc],
    taille: { min: 0.8, max: 3, defaut: 1.5 }, lumens: 1800, faisceau: 38, forme: 'cone',
    corps: { fixe: 0.135, parMetre: 0 }, long: true,
  },

  // -------------------------------------------------------------- appliques
  {
    id: 'applique-haut-bas', nom: 'Haut et bas', pose: 'mural', points: ['mural'],
    styles: ['epure', 'chic', 'industriel'], finitions: [F.blanc, F.noir, F.laiton],
    taille: { min: 0.08, max: 0.25, defaut: 0.12 }, lumens: 600, faisceau: 100, forme: 'mur',
    corps: { fixe: 0.072, parMetre: 0 }, humide: true,
  },
  {
    id: 'applique-globe', nom: 'Globe au mur', pose: 'mural', points: ['mural'],
    styles: ['chic', 'epure', 'chaleureux'], finitions: [F.laiton, F.noir, F.blanc],
    taille: { min: 0.1, max: 0.2, defaut: 0.14 }, lumens: 470, faisceau: 360, forme: 'halo',
    corps: { fixe: 0.02, parMetre: 1 }, humide: true,
  },
  {
    id: 'applique-abat-jour', nom: 'Abat-jour au mur', pose: 'mural', points: ['mural'],
    styles: ['chaleureux', 'chic'], finitions: [F.lin, F.blanc, F.gris, F.noir],
    taille: { min: 0.14, max: 0.28, defaut: 0.18 }, lumens: 470, faisceau: 360, forme: 'mur',
    corps: { fixe: 0.02, parMetre: 0.85 },
  },
  {
    id: 'liseuse', nom: 'Liseuse', pose: 'mural', points: ['mural'],
    styles: ['epure', 'industriel', 'chaleureux'], finitions: [F.noir, F.blanc, F.laiton],
    taille: { min: 0.15, max: 0.35, defaut: 0.22 }, lumens: 250, faisceau: 40, forme: 'cone',
    corps: { fixe: 0.12, parMetre: 0 },
  },
  {
    id: 'applique-disque', nom: 'Disque au mur', pose: 'mural', points: ['mural'],
    styles: ['chic', 'epure', 'naturel'], finitions: [F.blanc, F.laiton, F.noir, F.chene],
    taille: { min: 0.15, max: 0.4, defaut: 0.22 }, lumens: 500, faisceau: 180, forme: 'mur',
    corps: { fixe: 0, parMetre: 1 },
  },
  {
    id: 'barre-de-miroir', nom: 'Barre de miroir', pose: 'mural', points: ['mural'],
    styles: ['epure', 'chic'], finitions: [F.acier, F.noir, F.blanc],
    taille: { min: 0.3, max: 1.2, defaut: 0.6 }, lumens: 900, faisceau: 120, forme: 'ligne',
    corps: { fixe: 0.045, parMetre: 0 }, humide: true, long: true,
  },

  // ---------------------------------------------------------------- rubans
  // `taille` est la LARGEUR du profilé ; sa longueur est son tracé, et son flux se compte PAR MÈTRE.
  {
    id: 'ruban-profile', nom: 'Profilé au plafond', pose: 'ruban', points: ['led'],
    styles: ['epure', 'industriel'], finitions: [F.blanc, F.noir, F.acier],
    taille: { min: 0.017, max: 0.05, defaut: 0.024 }, lumens: 900, faisceau: 120, forme: 'ligne',
    corps: { fixe: 0.013, parMetre: 0 }, humide: true,
  },
  {
    id: 'ruban-encastre', nom: 'Ligne encastrée', pose: 'ruban', points: ['led'],
    styles: ['epure', 'chic'], finitions: [F.blanc, F.noir],
    taille: { min: 0.02, max: 0.07, defaut: 0.035 }, lumens: 1200, faisceau: 120, forme: 'ligne',
    corps: { fixe: 0.002, parMetre: 0 },
  },
  {
    id: 'ruban-corniche', nom: 'Corniche lumineuse', pose: 'ruban', points: ['led'],
    styles: ['chaleureux', 'chic', 'naturel'], finitions: [F.blanc],
    taille: { min: 0.06, max: 0.14, defaut: 0.08 }, lumens: 900, faisceau: 180, forme: 'ligne',
    corps: { fixe: 0.08, parMetre: 0 },
  },
];

const PAR_ID = new Map(LUMINAIRES.map((m) => [m.id, m]));

/** Le modèle d'un identifiant ; `undefined` s'il vient d'une version plus récente. */
export const modeleDe = (id: string | undefined): ModeleDeLuminaire | undefined =>
  id === undefined ? undefined : PAR_ID.get(id);

/** Ce qui se pose sur ce point, dans l'ordre du catalogue. `humide` : salle d'eau, dehors. */
export const modelesPour = (point: PointDeLumiere, humide = false): ModeleDeLuminaire[] =>
  LUMINAIRES.filter((m) => m.points.includes(point) && (!humide || m.humide));

/** Sa hauteur (m), câble non compris. */
export const hauteurDuCorps = (m: ModeleDeLuminaire, taille = m.taille.defaut): number =>
  m.corps.fixe + m.corps.parMetre * taille;

const entre = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export interface Bornes {
  taille: { min: number; max: number };
  /** Suspendus seulement. */
  descente?: { min: number; max: number };
}

/**
 * JUSQU'OÙ IL SE RÈGLE, dans CETTE pièce. La descente part du corps, plus un
 * bout de câble, et s'arrête à 1,20 m du sol : le bas d'une suspension de table.
 */
export function bornes(modele: ModeleDeLuminaire, hauteur = 2.5, taille = modele.taille.defaut): Bornes {
  const t = { min: modele.taille.min, max: modele.taille.max };
  if (!modele.descente) return { taille: t };
  const min = Math.max(modele.descente.min, hauteurDuCorps(modele, entre(taille, t.min, t.max)) + CABLE_MINIMAL);
  return { taille: t, descente: { min, max: Math.max(min, Math.min(modele.descente.max, hauteur - BAS_MINIMAL)) } };
}

/** Ce que la pièce dit du point. Tout est facultatif : l'inconnu se lit sobrement. */
export interface Contexte {
  usage?: RoomUse;
  /** Sous plafond, faux plafond compris (m). */
  hauteur?: number;
  /**
   * On ne passe PAS dessous (table, îlot, lit) : la suspension peut descendre
   * plus bas. Par défaut, on y passe, et son bas reste à deux mètres du sol.
   */
  surMeuble?: boolean;
}

/** Tous les réglages, remplis : ce que la 3D dessine et ce qu'un écran affiche. */
export type LuminaireComplet = Required<Omit<Luminaire, 'descente' | 'accord'>> & { descente?: number };

/** LE LUMINAIRE D'UN POINT QUI N'EN A PAS : sobre, selon la pièce, jamais une ampoule nue. */
export function luminaireParDefaut(point: PointDeLumiere, c: Contexte = {}): LuminaireComplet {
  return complet({ modele: idParDefaut(point, c) }, c);
}

function idParDefaut(point: PointDeLumiere, c: Contexte): string {
  const humide = c.usage === 'sdb' || c.usage === 'wc' || c.usage === 'exterieur';
  switch (point) {
    case 'spot':
      return 'spot-rond';
    case 'led':
      return 'ruban-profile';
    case 'mural':
      return c.usage === 'chambre' ? 'applique-abat-jour' : 'applique-haut-bas';
    case 'applique':
      return humide ? 'plafonnier-dome' : 'plafonnier-disque';
    case 'dcl':
      if (humide || c.usage === 'autre') return 'plafonnier-dome';
      // Une suspension pend au-dessus d'une table, ou dans une pièce haute : ailleurs, on l'a devant les yeux.
      if (c.usage === 'sejour') return c.surMeuble || (c.hauteur ?? 2.5) >= PLAFOND_A_SUSPENSION ? 'abat-jour' : 'plafonnier-tissu';
      if (c.usage === 'chambre') return 'plafonnier-tissu';
      return 'plafonnier-disque';
  }
}

/**
 * LE LUMINAIRE D'UN POINT, tous réglages remplis et ramenés dans leurs bornes.
 * Un modèle inconnu, ou qui ne va pas sur ce point, se lit comme le défaut de la
 * pièce ; le choix enregistré, lui, n'est jamais retouché.
 */
export function luminaireDe(l: Luminaire | undefined, point: PointDeLumiere, c: Contexte = {}): LuminaireComplet {
  if (l && modeleDe(l.modele)?.points.includes(point)) return complet(l, c);
  // Le blanc et l'intensité ne dépendent pas du modèle : on les garde.
  return complet({ modele: idParDefaut(point, c), blanc: l?.blanc, intensite: l?.intensite }, c);
}

const nombre = (x: number | undefined, defaut: number) => (typeof x === 'number' && Number.isFinite(x) ? x : defaut);

function complet(l: Luminaire, c: Contexte): LuminaireComplet {
  const m = modeleDe(l.modele) ?? LUMINAIRES[0];
  const hauteur = c.hauteur ?? 2.5;
  // Où l'on passe, le bas reste à deux mètres ; un choix de l'utilisateur, lui, est respecté.
  const libre = !m.descente ? 0
    : !c.surMeuble ? Math.min(m.descente.defaut, hauteur - BAS_DE_PASSAGE)
    : c.usage === 'chambre' ? Math.min(m.descente.defaut, hauteur - BAS_SUR_LIT)
    : m.descente.defaut;
  // Trop haut pour la place qu'il a, un modèle dont personne n'a choisi la taille se fait plus petit.
  const place = m.descente && m.corps.parMetre > 0 ? Math.floor(((libre - CABLE_MINIMAL - m.corps.fixe) / m.corps.parMetre) * 100 + 1e-6) / 100 : Infinity;
  const taille = entre(nombre(l.taille, Math.min(m.taille.defaut, place)), m.taille.min, m.taille.max);
  const b = bornes(m, hauteur, taille).descente;
  let descente: number | undefined;
  if (b && m.descente) {
    descente = entre(nombre(l.descente, libre), b.min, b.max);
  }
  const doux = c.usage === 'sejour' || c.usage === 'chambre';
  return {
    modele: m.id,
    finition: (m.finitions.find((f) => f.id === l.finition) ?? m.finitions[0]).id,
    taille,
    ...(descente !== undefined ? { descente } : null),
    angle: nombre(l.angle, 0),
    blanc: l.blanc === 2700 || l.blanc === 3000 || l.blanc === 4000 ? l.blanc : doux ? 2700 : 3000,
    intensite: entre(nombre(l.intensite, 1), 0.1, 1),
  };
}

/** La teinte de sa finition. */
export function teinteDe(l: { modele: string; finition?: string }): string {
  const f = modeleDe(l.modele)?.finitions ?? [F.blanc];
  return (f.find((x) => x.id === l.finition) ?? f[0]).teinte;
}

/**
 * SON EMPRISE VUE DE DESSUS (m) : `long` suit `angle`. Pour centrer une barre
 * sur une table, ou garder un rail à distance d'un mur.
 */
export function empriseDe(l: { modele: string; taille?: number }): { long: number; large: number } {
  const m = modeleDe(l.modele);
  if (!m) return { long: 0.3, large: 0.3 };
  const t = entre(nombre(l.taille, m.taille.defaut), m.taille.min, m.taille.max);
  if (m.id === 'spot-double') return { long: t, large: t / 2 };
  if (!m.long) return { long: t, large: t };
  return { long: t, large: m.id === 'trois-alignes' ? 0.18 : m.id === 'rail' ? 0.1 : 0.05 };
}

/** Le nombre de spots d'un rail : un tous les quarante centimètres environ, deux au moins. */
export const spotsDuRail = (taille: number): number => Math.max(2, Math.round(taille / 0.4));

/**
 * SON FLUX (lumens), à sa taille et à son intensité. Ce qui s'allonge éclaire
 * plus ; une lampe dans un abat-jour plus grand, non. `longueur` : celle du ruban.
 */
export function fluxDe(l: { modele: string; taille?: number; intensite?: number }, longueur = 1): number {
  const m = modeleDe(l.modele);
  if (!m) return 0;
  const t = nombre(l.taille, m.taille.defaut);
  let k = 1;
  if (m.pose === 'ruban') k = longueur;
  else if (m.id === 'rail') k = spotsDuRail(t) / spotsDuRail(m.taille.defaut);
  else if (m.long && m.id !== 'trois-alignes') k = t / m.taille.defaut;
  return Math.round(m.lumens * k * nombre(l.intensite, 1));
}

/** La couleur d'un blanc, telle qu'un écran la montre : du doré au blanc franc. */
export const TEINTE_DU_BLANC: Record<Blanc, string> = { 2700: '#FFE3B8', 3000: '#FFEDD2', 4000: '#FFF9F0' };
