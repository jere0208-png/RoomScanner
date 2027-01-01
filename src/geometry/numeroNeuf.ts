/**
 * LE NUMÉRO D'UN MORCEAU DE PLAN ne se tire pas qu'au hasard.
 *
 * « Normes auto » pose soixante appareils dans la même milliseconde : trois ou
 * quatre lettres au hasard retombaient parfois sur les mêmes. Deux organes au
 * même numéro n'en font plus qu'un : on en déplace un, l'autre suit. Le rang
 * les sépare dans cette séance, l'heure et le hasard d'une séance à l'autre.
 *
 * Murs, portes, meubles, appareils, notes, photos, plans, dossiers : tout ce
 * que l'app numérote passe ici.
 */
let rang = 0;
/** Sans préfixe : pour un plan, ou pour marquer d'un coup tout ce qu'une copie ou un relevé amène. */
export const marqueNeuve = (): string =>
  `${Date.now().toString(36)}-${(rang++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export const numeroNeuf = (prefixe: string): string => `${prefixe}-${marqueNeuve()}`;
