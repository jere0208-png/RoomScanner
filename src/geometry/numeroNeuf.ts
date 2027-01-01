/**
 * LE NUMÉRO D'UN APPAREIL POSÉ EN SÉRIE ne se tire pas qu'au hasard.
 *
 * « Normes auto » en pose soixante dans la même milliseconde : trois ou quatre
 * lettres au hasard retombaient parfois sur les mêmes. Deux organes au même
 * numéro n'en font plus qu'un : on en déplace un, l'autre suit. Le rang les
 * sépare dans cette séance, l'heure et le hasard d'une séance à l'autre.
 */
let rang = 0;
export const numeroNeuf = (prefixe: string): string =>
  `${prefixe}-${Date.now().toString(36)}-${(rang++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
