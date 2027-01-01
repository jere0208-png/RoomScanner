/**
 * Les silhouettes que « Solar » n'a pas, dessinées comme elles : une seule
 * forme pleine, sur vingt-quatre points, `evenodd`.
 */
/** Deux panneaux qui se recouvrent, sous leur rail. */
export const ICONE_PANNEAUX =
  'M3 2.5h18a1 1 0 0 1 1 1v1a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-1a1 1 0 0 1 1-1ZM3.5 7H11v14.5H3.5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1ZM12.8 7h7.7a1 1 0 0 1 1 1v12.5a1 1 0 0 1-1 1h-7.7Z';
/** Une glace, et ses deux reflets. */
export const ICONE_MIROIR =
  'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM8 11.6 14 5.6 15.3 6.9 8 14.2ZM11.2 16.6 16 11.8V14.4L12.5 17.9Z';
/** Deux panneaux sous un même rail, qui s'écartent. */
export const ICONE_COULISSE =
  'M3 2.5h18a1 1 0 0 1 1 1v.8a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-.8a1 1 0 0 1 1-1ZM3.5 7H8a1 1 0 0 1 1 1v12.5a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1ZM6.4 11.4 4 14.2 6.4 17ZM16 7h4.5a1 1 0 0 1 1 1v12.5a1 1 0 0 1-1 1H16a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1ZM17.6 11.4 20 14.2 17.6 17Z';
/** Un mur pris entre deux flèches : montrée seule, elle s'est lue « changer l'épaisseur du mur » (31/12). */
export const ICONE_EPAISSEUR =
  'M10.8 2.5H13.2A1.6 1.6 0 0 1 14.8 4.1V19.9A1.6 1.6 0 0 1 13.2 21.5H10.8A1.6 1.6 0 0 1 9.2 19.9V4.1A1.6 1.6 0 0 1 10.8 2.5ZM8.2 12 4 8V11H.8V13H4V16ZM15.8 12 20 8V11H23.2V13H20V16Z';
/** Un objet et la flèche qui le tourne : ronde et seule, elle se lisait « Annuler » (31/12). */
export const ICONE_TOURNER =
  'M11.6 2.1A9.6 9.6 0 0 1 21.2 11.5H22.6A.8.8 0 0 1 23.2 12.8L20.7 15.8A.8.8 0 0 1 19.5 15.8L17 12.8A.8.8 0 0 1 17.6 11.5H19A7.4 7.4 0 0 0 11.6 4.3A1.1 1.1 0 0 1 11.6 2.1ZM5 7.6L12.3 9.6A1.5 1.5 0 0 1 13.4 11.4L11.4 18.8A1.5 1.5 0 0 1 9.6 19.9L2.2 17.9A1.5 1.5 0 0 1 1.1 16.1L3.1 8.7A1.5 1.5 0 0 1 5 7.6Z';
/** La lampe de poche de l'iPhone : l'éclair disait « électricité », ou rien (31/12). */
export const ICONE_TORCHE =
  'M7.6 2H16.4A.9.9 0 0 1 17.3 2.9V5.3A2 2 0 0 1 16.9 6.5L15 9.1V20.1A1.9 1.9 0 0 1 13.1 22H10.9A1.9 1.9 0 0 1 9 20.1V9.1L7.1 6.5A2 2 0 0 1 6.7 5.3V2.9A.9.9 0 0 1 7.6 2ZM12 11.3A1 1 0 0 0 11 12.3V14.7A1 1 0 0 0 13 14.7V12.3A1 1 0 0 0 12 11.3Z';
/**
 * LES QUATRE SUIVANTES, VOTÉES LE 01/01 PAR QUATRE LECTEURS — un geste, un
 * dessin, sur toutes les fiches. « Mesurer » entre deux points garde la règle
 * de Solar (`ruler`).
 */
/** « Mesures » d'un mur, d'un meuble, d'une pièce : une cote entre ses deux butées. Le crayon se lisait « écrire ». */
export const ICONE_MESURES =
  'M2.9 4.5A1.3 1.3 0 0 1 4.2 5.8V18.2A1.3 1.3 0 0 1 1.6 18.2V5.8A1.3 1.3 0 0 1 2.9 4.5ZM21.1 4.5A1.3 1.3 0 0 1 22.4 5.8V18.2A1.3 1.3 0 0 1 19.8 18.2V5.8A1.3 1.3 0 0 1 21.1 4.5ZM5.4 12 9.8 7.8V10.8H14.2V7.8L18.6 12 14.2 16.2V13.2H9.8V16.2Z';
/** Déplacer : le chevron seul se lisait « suivant ». */
export const ICONE_BOUGER =
  'M12 .8 16 5.2H13.2V10.8H18.8V8L23.2 12 18.8 16V13.2H13.2V18.8H16L12 23.2 8 18.8H10.8V13.2H5.2V16L.8 12 5.2 8V10.8H10.8V5.2H8Z';
/** Poser à une distance exacte : la feuille de métré ne parlait à personne. */
export const ICONE_PLACER =
  'M12 1.5A7.8 7.8 0 0 1 19.8 9.3C19.8 14.6 15.2 18.8 12 22.6 8.8 18.8 4.2 14.6 4.2 9.3A7.8 7.8 0 0 1 12 1.5ZM12 6.3A3.1 3.1 0 1 0 12 12.5 3.1 3.1 0 1 0 12 6.3Z';
/** La couleur d'un meuble, tant qu'on n'en a pas choisi : les rayures se lisaient « interdit ». */
export const ICONE_PINCEAU =
  'M19.2 3.4C19.9 4 19.8 5 19.1 5.7L13.1 12.1L11.7 11L17 3.9C17.5 3.1 18.5 2.8 19.2 3.4ZM10.2 11.3L13 13.6C13.2 16.2 12.4 18.1 10.4 19.2 8.7 20.2 6.6 20.3 4.7 20.7 4.8 18.7 4.5 16.6 5.2 14.9 6 12.7 7.7 11.5 10.2 11.3Z';
/** Un mur, et un plus : la règle de « Ajouter un mur » parlait de mesurer. */
export const ICONE_MUR_NEUF =
  'M4.6 2.5H7A1.6 1.6 0 0 1 8.6 4.1V19.9A1.6 1.6 0 0 1 7 21.5H4.6A1.6 1.6 0 0 1 3 19.9V4.1A1.6 1.6 0 0 1 4.6 2.5ZM15.1 6.5H17.9V10.6H22V13.4H17.9V17.5H15.1V13.4H11V10.6H15.1Z';
/** Un angle de mur et un crayon : « Tracer des murs » portait une gomme, l'inverse du geste (vote 57). */
export const ICONE_TRACER_MURS =
  'M3.8 2.5H20.2A1.3 1.3 0 0 1 21.5 3.8V5.7A1.3 1.3 0 0 1 20.2 7H7V20.2A1.3 1.3 0 0 1 5.7 21.5H3.8A1.3 1.3 0 0 1 2.5 20.2V3.8A1.3 1.3 0 0 1 3.8 2.5ZM16.74 10.76 20.84 14.86 14.9 20.8 9.6 22 10.8 16.7ZM17.87 9.63 18.3 9.2A2.9 2.9 0 0 1 22.4 13.3L21.97 13.73Z';
/** Un étage qui descend sur l'autre. Du vide autour de la flèche : collée au plateau du bas, elle se lisait « télécharger ». */
export const ICONE_ALIGNER =
  'M12.7 1.6 21.4 5.3A.8.8 0 0 1 21.4 6.8L12.7 10.5A1.8 1.8 0 0 1 11.3 10.5L2.6 6.8A.8.8 0 0 1 2.6 5.3L11.3 1.6A1.8 1.8 0 0 1 12.7 1.6ZM10.8 12.3H13.2V14.1H15.8L12 18 8.2 14.1H10.8ZM3.8 16.2A.95.95 0 0 0 3 17.9L11.3 21.7A1.7 1.7 0 0 0 12.7 21.7L21 17.9A.95.95 0 0 0 20.2 16.2L12 19.9Z';
