import * as Natif from 'react-native-room-scan';

/**
 * UNE VUE 3D NE SE DÉCOUVRE QU'UNE FOIS DESSINÉE — la maquette comme la visite.
 * Ce qui tient sa place (le voile, la silhouette, le plan) attend l'image annoncée
 * par le natif (`onPremiereImage`), aussi longtemps qu'il faut : à froid, l'iPhone
 * simulé a mis jusqu'à vingt-six secondes, et les délais d'avant (2,5 s, 8 s)
 * ouvraient sur le vide.
 *
 * Un seul secours, pour un module natif qui n'annonce pas sûrement : lui pourrait
 * laisser son voile sur une vue déjà là.
 */
export const SECOURS_PREMIERE_IMAGE = 20000;

/** Le natif qui dit quand la carte graphique est libre annonce toujours sa première image. */
export const premiereImageSure = () =>
  typeof Natif.laCarteSeDit === 'function' && Natif.laCarteSeDit();

/** `decouvrir` au bout du secours, sauf si l'annonce est sûre. Rend de quoi l'annuler. */
export function secoursDePremiereImage(decouvrir: () => void): () => void {
  if (premiereImageSure()) return () => {};
  const h = setTimeout(decouvrir, SECOURS_PREMIERE_IMAGE);
  return () => clearTimeout(h);
}
