/**
 * LA PIÈCE QUE L'IPHONE N'A PAS SU RÉUNIR se pose à côté du plan. Elle y
 * reste tant qu'on ne l'a pas glissée à sa place : le mot qui le dit aussi.
 */
export const motPieceACote = (combien: number): string =>
  combien > 1
    ? 'Pièces posées à côté du plan : faites-les glisser à leur place.'
    : 'Pièce posée à côté du plan : faites-la glisser à sa place.';

/**
 * D'un axe de mur à l'autre. À un demi-mètre, les deux pièces avaient l'air
 * réunies, portes en face : il faut qu'on les voie détachées sans lire.
 */
export const ECART_A_COTE = 1.8;
