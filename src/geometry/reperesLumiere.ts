/**
 * LES REPÈRES DE L'ÉCLAIRAGISTE — chaque nombre, et d'où il vient.
 *
 * Demande du patron (31/12/2026) : des propositions « adaptées à chaque
 * situation ». Une proposition ne vaut que si ses écarts sont ceux du métier :
 * ils sont tous ici, avec leur source (recherche du 31/12/2026), et nulle part
 * ailleurs dans le code. « Usage » : pas de source publiée trouvée, c'est
 * l'habitude du chantier, à reprendre si on en trouve une.
 */
import type { RoomUse } from './nfc15100';

/**
 * L'ÉCLAIREMENT GÉNÉRAL VISÉ, en lux ; multiplié par la surface, il donne les
 * lumens à installer (« lux × m² », guides Leroy Merlin et IZI by EDF).
 *   — séjour 200, cuisine 300, salle de bains 300, chambre 100 : Leroy Merlin,
 *     « Choisir son luminaire en fonction de la pièce ». Bricomarché donne 250
 *     pour un séjour avec repas, 80 pour une chambre.
 *   — chambre d'enfant 300 : même guide ; on y joue et on y travaille.
 *   — couloir 150 : Bricomarché. WC : comme le couloir (usage).
 *   — bureau 300 : comme la chambre d'enfant ; le plan de travail a sa lampe.
 *   — dressing 250 : Leroy Merlin, « près du dressing ».
 *   — autre pièce (cellier, buanderie, garage) 200 : usage.
 */
export const LUX: Record<RoomUse, number> = {
  sejour: 200,
  cuisine: 300,
  chambre: 100,
  bureau: 300,
  sdb: 300,
  wc: 150,
  circulation: 150,
  exterieur: 50,
  autre: 200,
};
export const LUX_ENFANT = 300;
export const LUX_DRESSING = 250;
/** Sur la table où l'on mange : 200 à 300 lux. Sur le plan de travail : 400 à 500 (Ledkia, « Niveaux d'éclairage recommandés dans les habitations » ; guides croisés le 31/12/2026). */
export const LUX_TABLE = 250;
export const LUX_PLAN = 400;

/** La hauteur où l'on travaille et où l'on mange (m). */
export const PLAN_UTILE = 0.75;
/**
 * L'ÉCART ENTRE DEUX SPOTS — au plus la hauteur du plafond au-dessus du plan
 * utile (règle ERCO, « Arranging luminaires ») : 1,75 m sous 2,50 m. 123elec
 * donne la même fourchette, 1 à 2 m.
 */
export const ecartMax = (hauteur: number): number => Math.min(2, Math.max(1.3, hauteur - PLAN_UTILE));
/** Une tolérance : à 60°, deux faisceaux se touchent encore à 1,15 fois cette hauteur. */
export const JEU_ECART = 1.15;
/** Plus serrés que cela, ils font un trait, pas un éclairage (123elec : 1 m au moins ; Castorama : 0,60 à 0,80). */
export const ECART_MIN = 0.8;
/**
 * DU MUR AU PREMIER SPOT — la moitié de l'écart (ERCO), jamais sous 0,50 m :
 * plus près, le mur est taché de cônes (123elec : 0,60 m pour un petit spot ;
 * 0,45 à 0,60 m aux guides de cuisine).
 */
export const MUR_MIN = 0.5;
/** Un spot par angle se pose sur la diagonale, au même écart des deux murs (ERCO, « 45° line »). */
export const ANGLE = { min: 0.6, max: 0.9 };
/** La paire serrée demandée par le patron : 20 cm d'axe en axe. */
export const PAIRE = 0.2;

/** Un mur s'éclaire du tiers de la hauteur du plafond (ERCO, « wallwashing »)… */
export const reculDuMur = (hauteur: number): number => hauteur / 3;
/** … et ses spots sont espacés d'au plus 1,3 fois ce recul (ERCO). */
export const ECART_LAVAGE = 1.3;
/** Devant un meuble, le recul se compte depuis sa FACE (ERCO, rayonnages). */
export const RECUL_FACE = 0.5;

/** Bas d'une suspension au-dessus d'une table : 55 à 70 cm (Louis Poulsen, Bora). */
export const AU_DESSUS_TABLE = 0.65;
/** Au-dessus d'un îlot, on travaille debout : 76 à 91 cm (Philips Hue). */
export const AU_DESSUS_ILOT = 0.8;
/** Son diamètre : du tiers à la moitié de la largeur de la table (Louis Poulsen). */
export const DIAMETRE_TABLE = 0.42;
/** Plusieurs suspensions : 80 cm d'axe en axe sur une table (Louis Poulsen), 61 à 91 cm sur un îlot (Philips Hue). */
export const ENTRE_SUSPENSIONS = { min: 0.6, max: 0.95 };
/** Du bout du plateau à la première : 30 cm (Philips Hue). */
export const BOUT_DE_TABLE = 0.3;
/** Une barre fait de la moitié aux deux tiers de la table (Build.com). */
export const BARRE_TABLE = 0.62;

/** Où l'on passe, le bas d'une suspension reste à 2,10 m au moins (Bricomarché). */
export const PASSAGE = 2.1;
/** Diamètre d'un point central : longueur + largeur de la pièce, en pieds, donnent des pouces (Visual Comfort, Lamps Plus), soit 8,3 cm par mètre. */
export const DIAMETRE_CENTRE = 0.083;

/** Le plan de travail s'éclaire du bord avant, 60 cm du mur : plus loin, on se fait de l'ombre (guides de cuisine : 45 à 60 cm). */
export const RECUL_PLAN = 0.6;
/** … un spot tous les 0,90 à 1,20 m (Angi, « 3 to 4 feet »). */
export const ECART_PLAN = 1.2;

/** Appliques de chevet : 1,40 à 1,65 m du sol, 15 à 30 cm hors du matelas (Lighting New York). Suspendues : le bas à 1,20 m, 60 cm au-dessus du matelas (même guide : 50 à 70). */
export const CHEVET = { hauteur: 1.45, ecart: 0.25, bas: 1.2 };
/** Appliques du miroir : 1,65 m du sol, 0,90 à 1 m l'une de l'autre ; au-dessus du miroir : 1,90 à 2,05 m (American Lighting Association, Hunker). */
export const MIROIR = { hauteur: 1.65, ecart: 0.95, dessus: 1.95 };
/** Appliques de couloir : 1,80 à 2 m du sol, une tous les 2 à 2,50 m (Bricomarché). */
export const COULOIR = { hauteur: 1.85, ecart: 2.5 };

/** Ruban qui éclaire la pièce : environ 1 100 lm par mètre ; 300 en décor (Hornbach). */
export const CORNICHE = { retrait: 0.1, plafondMin: 2.4 };

/** À l'écart d'un détecteur de fumée : 50 cm de tout obstacle (notice Loxone). */
export const LIBRE = {
  daaf: 0.5,
  /** Bouche d'extraction : on la démonte, on la nettoie (usage). */
  vmc: 0.3,
  camera: 0.4,
  detecteur: 0.4,
  /** Au-delà des pales : un spot au-dessus d'elles clignote (usage). */
  ventilateur: 1.0,
} as const;
