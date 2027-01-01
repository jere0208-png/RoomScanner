/** De l'air entre le meuble et sa fiche, comme entre lui et l'en-tête (pt). */
const AIR = 12;

/**
 * DE COMBIEN LE PLAN MONTE POUR QUE LA FICHE NE CACHE PAS SON MEUBLE (pt, ≤ 0).
 *
 * Juste assez, et jamais au point de le passer sous l'en-tête. Sorti de
 * l'écran, on ne court pas après : c'est qu'on regarde ailleurs.
 *
 * `boite` : le meuble dans le cadre du plan, et la hauteur de ce cadre.
 * `sommet` : où commence la fiche. `tete` : où finit l'en-tête.
 */
export function leveePourLaFiche(boite: { haut: number; bas: number; cadre: number }, sommet: number, tete: number): number {
  if (boite.haut >= boite.cadre) return 0;
  const monte = Math.min(boite.bas + AIR - sommet, boite.haut - AIR - tete);
  return monte > 0 ? -monte : 0;
}
