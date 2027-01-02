/**
 * LES REPÈRES DE LA POSE — chaque nombre, et d'où il vient.
 *
 * Deux natures, à ne jamais confondre :
 *   — IMPOSÉ : la règle, écrite dans `nfc15100` (comptes, hauteurs, volumes,
 *     rien au-dessus des feux ni de l'évier). Rien d'ici ne la contredit.
 *   — USAGE : ce que fait un électricien soigneux. Aucune alerte n'en dépend.
 *
 * Recherche du 31/12/2026, lue par extraits (les pages des fabricants ne
 * s'ouvraient pas toutes) ; « pas de source » veut dire : habitude de chantier.
 */

/** Plinthe. USAGE : 20 à 25 cm du sol (Ynspir, Castorama) ; la norme fixe 5 cm au moins. */
export const H_PLINTHE = 0.25;
/**
 * PLUS UNE PLACE À LA PLINTHE, NI SOUS UNE FENÊTRE : plus bas quand l'allège est courte,
 * puis plus haut, au-dessus d'un meuble bas. Toutes permises par la norme (axe de 5 cm
 * à 1,30 m) : « Normes auto » répondait « Aucune place libre » devant un mur qui en avait.
 */
export const H_PLUS_BAS = [0.2, 0.15, 0.1];
export const H_PLUS_HAUT = [0.35, 0.5, 0.65, 0.8, 0.95, 1.1, 1.25];
/**
 * Au chevet. USAGE : à hauteur de la table de nuit, 60 à 70 cm (Ynspir) ; une
 * double de chaque côté pour la lampe et le téléphone (Forumconstruire, Trustup).
 */
export const H_CHEVET = 0.65;
/** L'interrupteur du lit. USAGE : 0,90 m, à portée couché (Legrand) ; c'est aussi le plancher de la règle. */
export const H_INTER_LIT = 0.9;
/** Du bord du lit à l'axe de la plaque, sans table de nuit : 30 à 40 cm de plus que le lit (Forumconstruire). */
export const RECUL_LIT = 0.25;
/** Au-dessus d'un bureau. USAGE, pas de source. */
export const AU_DESSUS = 0.15;
/** Derrière un écran accroché : à sa hauteur, 1,10 m le plus souvent (Ynspir), sous la limite de 1,30 m. */
export const H_ECRAN = { min: 0.9, max: 1.25 };
/** À côté de la vasque : le cordon du sèche-cheveux, face au miroir. USAGE, pas de source. */
export const H_VASQUE = 1.1;
/** Au garage, au-dessus d'un établi de 90 cm. USAGE, pas de source ; sous la limite de 1,30 m. */
export const H_ETABLI = 1.1;
/** Du bord du canapé à l'axe : la lampe et le téléphone, sans se pencher derrière. USAGE, pas de source. */
export const RECUL_CANAPE = 0.2;

/**
 * LE PLAN DE TRAVAIL. IMPOSÉ : quatre socles, jamais au-dessus des feux ni de
 * l'évier. USAGE : deux plaques plutôt que quatre, de part et d'autre de l'eau
 * et du feu ; demande du patron, « privilégier des doubles ou triples ». La
 * distance de 60 cm à l'évier se lit partout et ne se retrouve pas dans la
 * règle (une source le dit) : on ne l'impose pas, on s'éloigne quand on peut.
 */
export const CREDENCE = {
  /** Entre le bord de la plaque et les feux ou la cuve. */
  jeu: 0.08,
  /** Du coin de la pièce, là où deux plans se rejoignent : la profondeur du meuble d'à côté. */
  angle: 0.6,
  /** Au-delà, un appareil posé là n'atteint plus de prise : son cordon fait un mètre. USAGE, pas de source. */
  portee: 1.2,
  /** Un plan plus long que cela mérite cinq socles plutôt que quatre. */
  longueur5: 1.9,
  /** Un bout de plan isolé plus court que cela ne porte aucun appareil : il se passe de prise. */
  appareil: 0.3,
  /** En dessous, on ne pose qu'une simple : la place d'un appareil. */
  court: 0.3,
};

/** Deux plaques de besoins différents, sur le même mur, se regroupent en dessous. */
export const TROP_PRES = 0.5;
/** En plinthe, une prise sert plus large : on y laisse traîner un cordon qu'on ne veut pas sur un plan de travail. */
export const TROP_PRES_AU_SOL = 0.9;
/** Deux accès plus éloignés que cela : une commande à chacun (même seuil que le contrôle). */
export const ACCES_ELOIGNES = 4;
/** De la baie à la commande de son volet. USAGE : « près de la fenêtre » (Legrand). */
export const RECUL_VOLET = 0.2;
