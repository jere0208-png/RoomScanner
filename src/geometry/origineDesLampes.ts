/**
 * D'OÙ VIENT UNE LAMPE. Seul, et sans rien charger d'autre : le réglage du mode
 * Électricité (`store/usage`) le lit avant tout le reste.
 */

/** Le début de l'identifiant de tout ce que pose une idée d'éclairage : ses lampes, et leur interrupteur. */
export const PREFIXE = 'ecl-';
/** Le second mécanisme d'une plaque de commandes, celui du second groupe de lampes (voir `separerLesCommandes`). */
export const SECONDE = `${PREFIXE}bis`;

/**
 * CE PLAN EST-IL CELUI D'UN ÉLECTRICIEN ? Une belle lampe posée dans le salon ne
 * fait de personne un électricien : ce que les idées d'éclairage ont créé ne
 * compte pas (voir `deduireDuPasse`).
 */
export const estEquipe = (p: { fixtures?: readonly unknown[]; ceiling?: readonly unknown[] }): boolean =>
  [...(p.fixtures ?? []), ...(p.ceiling ?? [])].some((x) => !(x as { id?: string } | null)?.id?.startsWith?.(PREFIXE));

/**
 * LE NUMÉRO D'UNE COPIE dit la même origine que l'original : dupliquer sa
 * chambre et ses belles lampes ne fait de personne un électricien.
 */
export const numeroDeCopie = (original: string, neuf: string): string =>
  original.startsWith(SECONDE) ? `${SECONDE}-${neuf}` : original.startsWith(PREFIXE) ? `${PREFIXE}${neuf}` : neuf;
