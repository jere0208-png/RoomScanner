/**
 * LES PETITS MOTS QUI TRAHISSENT UNE APPLICATION.
 *
 * « 4 murs · 9,8 m² · 1 objets » : la ligne de résumé d'un relevé, dans la
 * bibliothèque. L'application sait pourtant accorder — le choix d'après-scan
 * dit « 1 meuble détecté », la visite client dit « 1 pièce » — mais chaque
 * endroit refaisait le calcul dans son coin, et trois d'entre eux l'avaient
 * oublié. Un pluriel fautif sur un dossier qu'on montre au client, c'est le
 * genre de détail qui fait douter du reste.
 *
 * Un seul endroit, donc, et plus personne ne l'oublie.
 */

/**
 * « 1 objet », « 2 objets », « 0 mur ».
 *
 * ZÉRO RESTE AU SINGULIER : c'est la règle du français, et l'app est
 * française. Le pluriel irrégulier se donne à la main — le jour où l'on
 * comptera des bureaux, on ne dira pas « 2 bureauxs ».
 */
export function pluriel(n: number, mot: string, pluriels?: string): string {
  return `${n} ${n > 1 ? pluriels ?? `${mot}s` : mot}`;
}

/**
 * UN GESTE, UN NOM — relevé du patron : « des incohérences dans l'UI ».
 *
 * Chaque écran avait écrit le sien : la promenade se disait « Visiter » à
 * l'accueil et « Explorer » sur le plan, la réalité augmentée « Sur la table »
 * puis « Chez moi » (deux noms que personne n'a compris). Qui a compris un écran devait réapprendre le suivant. Les
 * gestes qu'on rencontre à plusieurs endroits s'écrivent donc ici ; le banc
 * `memesmots` veille à ce que l'ancien mot ne revienne pas.
 */
export const GESTES = {
  visiter: 'Visiter',
  exporter: 'Exporter',
  realiteAugmentee: 'Réalité augmentée',
  aide: 'Poser une question',
} as const;

/** Une surface au sol, telle que le relevé la donne. */
export interface SurfaceResumee {
  area: number;
  /** Faux quand le contour ne se referme pas : la valeur est approchée. */
  exact: boolean;
}

/**
 * LA LIGNE DE RÉSUMÉ D'UN RELEVÉ — ses pièces et sa surface, comme l'en-tête
 * du plan ouvert.
 *
 * « 5 pièces · 16 murs · 45,82 m² · 26 objets » passait sur deux lignes à
 * toutes les tailles d'écran, sans aider à reconnaître un plan. « 1 pièce »
 * n'apprend rien : c'est le cas normal. Les murs ne se comptent que lorsqu'il
 * n'y a rien d'autre à dire.
 */
export function resumeDuScan(x: { pieces: number; murs: number; surface: SurfaceResumee | null }): string {
  const dits = [
    ...(x.pieces > 1 ? [pluriel(x.pieces, 'pièce')] : []),
    ...(x.surface ? [`${x.surface.exact ? '' : '≈ '}${frM2(x.surface.area)} m²`] : []),
  ];
  return dits.length > 0 ? dits.join(' · ') : pluriel(x.murs, 'mur');
}

/**
 * LES LIGATURES SE DÉPLIENT, ELLES NE DISPARAISSENT PAS — relevé des
 * exports : « Œil-de-bœuf » devenait « il-de-buf » dans le nom du fichier
 * et sur le DXF. La décomposition NFD ôte les accents mais ne touche pas à
 * « œ », « æ », « ß » : le filtre ASCII qui suit les effaçait. On les écrit
 * donc en deux lettres AVANT, comme on les écrirait à la main.
 */
export function deplierLigatures(s: string): string {
  return s
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .replace(/æ/g, 'ae')
    .replace(/Æ/g, 'AE')
    .replace(/ß/g, 'ss');
}

/**
 * LE TEXTE TEL QU'ON LE CHERCHE — sans casse, sans accents, sans apostrophes.
 *
 * Personne ne tape « Boîte d'encastrement » avec son accent circonflexe et
 * son apostrophe typographique : on tape « boite ». Un champ de recherche qui
 * exige l'orthographe exacte d'un libellé ne sert à rien sur un téléphone,
 * et il ne le dit pas — il rend simplement une liste vide.
 *
 * Ce n'est pas `sansAccent` de l'export DXF : celui-là translittère pour un
 * format ASCII, garde la casse et remplace les tirets. Ici on compare, on
 * n'écrit pas.
 */
export function pourChercher(s: string): string {
  return s
    .toLocaleLowerCase('fr')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’]/g, ' ');
}

/**
 * « a », « a et b », « a, b et c ».
 *
 * Une énumération séparée par des virgules jusqu'au bout — « 9 prises, 5
 * commandes, 1 RJ45 » — se lit comme une liste tronquée : on attend la suite.
 * Le « et » dit que c'est fini. C'est le genre de détail qui distingue une
 * phrase d'un tableau mis à plat.
 */
export function enumerer(morceaux: string[]): string {
  if (morceaux.length === 0) return '';
  if (morceaux.length === 1) return morceaux[0];
  return `${morceaux.slice(0, -1).join(', ')} et ${morceaux[morceaux.length - 1]}`;
}

/*
  UNE SURFACE S'ÉCRIT PARTOUT DE LA MÊME FAÇON — revue du géomètre : l'écran
  arrondissait par `toFixed(2)`, le PDF au centième d'abord ; une pièce de
  2,05 × 2,10 lisait 4,30 m² ici et 4,31 au dossier (7 % des pièces). Une
  seule règle, deux décimales, la virgule française.
*/
/**
 * Une surface arrondie au centième (m²). Pile entre deux, le calcul tombe un
 * milliardième à côté : le même placard de 1,50 × 0,65 lisait 0,97 ou 0,98 selon
 * sa place. Un dixième de centimètre carré tranche toujours vers le haut.
 */
export const arrondiM2 = (v: number): number => Math.round(v * 100 + 1e-3) / 100;
/** Une surface écrite : « 12,35 » (sans l'unité). */
export const frM2 = (v: number): string => arrondiM2(v).toFixed(2).replace('.', ',');

/**
 * PAS DE MOT SEUL À LA LIGNE — superviseur design, 02/01/2027 : « … pour tourner
 * ce » puis « mur. ». Le dernier mot, court, se lie au précédent par une espace
 * insécable : juste à toutes les largeurs, sans retour à la ligne forcé.
 */
export const sansMotSeul = (t: string): string => t.replace(/(\S+\s+\S+\s+\S{1,10}) (\S{1,10})$/, '$1\u00A0$2');
