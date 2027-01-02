/**
 * LES PRÉCISIONS D'UN MODÈLE — ce qu'il est quand on n'a rien choisi.
 *
 * Un meuble ne garde dans ses `attributes` que ce que son propriétaire a choisi
 * (`Housse:cuir`, `Tablettes:4`). Le reste est au modèle, et se lit ici : un plan
 * d'hier qui n'en dit rien se dessine juste, la vignette du catalogue aussi, et
 * un meuble remplacé n'emporte pas les choix de l'ancien.
 *
 * Aucune dépendance : modèles, fiche de réglages et pose au mur lisent la même table.
 */
export const PRECISIONS: Record<string, readonly string[] | undefined> = {
  etagereflottante: ['Tablettes:1', 'Support:cache', 'Garniture:melange'],
  etagereequerres: ['Tablettes:2', 'Support:equerres', 'Matiere:naturel', 'Epaisseur:30', 'Garniture:melange'],
  // Retirée du catalogue au profit de la précédente ; les plans déjà faits la gardent.
  etagerebureau: ['Tablettes:1', 'Support:equerres', 'Matiere:naturel', 'Garniture:livres'],
  etageretablettes: ['Tablettes:3', 'Support:cache', 'Matiere:blanc', 'Garniture:livres'],
  tapisuni: ['Motif:uni'],
  tapismotif: ['Motif:arches'],
  tapisorient: ['Motif:orient'],
  tapisjute: ['Motif:jute'],
  tapiscouloir: ['Motif:rayures'],
  etagerecremaillere: ['Tablettes:5', 'Support:cremaillere', 'Garniture:melange'],
};

const nomDe = (a: string) => a.slice(0, a.indexOf(':') + 1).toLowerCase();

/** Les précisions du modèle, recouvertes par celles du meuble. */
export function precisionsDe(modele: string | undefined, attributs: readonly string[] | undefined): string[] {
  const choisies = [...(attributs ?? [])];
  const defauts = PRECISIONS[(modele ?? '').replace('sur-mesure:', '').toLowerCase()];
  if (!defauts) return choisies;
  const dites = new Set(choisies.map(nomDe));
  return [...choisies, ...defauts.filter((d) => !dites.has(nomDe(d)))];
}

/** La même liste, une précision écrite, ou retirée (`null`). Jamais de virgule : la clé du cache les joint. */
export function avecPrecision(attributs: readonly string[] | undefined, nom: string, valeur: string | number | null): string[] {
  const autres = (attributs ?? []).filter((a) => nomDe(a) !== `${nom.toLowerCase()}:`);
  return valeur === null ? autres : [...autres, `${nom}:${valeur}`];
}

/** La valeur écrite, en minuscules. */
export const precision = (attributs: readonly string[] | undefined, nom: string): string | undefined =>
  attributs?.find((a) => nomDe(a) === `${nom.toLowerCase()}:`)?.slice(nom.length + 1).toLowerCase();

/** Une porte de meuble haut : vingt centimètres au moins, quatre-vingts au plus (m). */
const PORTE_HAUTE = { min: 0.2, max: 0.8 };

/**
 * LES PORTES D'UN MEUBLE HAUT : celles qu'on a choisies, ou une par quarante-cinq
 * centimètres. Rétréci, il n'en garde que ce qui tient ; le choix reste écrit, et
 * revient avec la largeur.
 */
export function portesDuMeubleHaut(largeur: number, attributs: readonly string[] | undefined): { nombre: number; min: number; max: number } {
  const min = Math.max(1, Math.ceil(largeur / PORTE_HAUTE.max - 1e-6));
  const max = Math.max(min, Math.floor(largeur / PORTE_HAUTE.min + 1e-6));
  const dit = Number(precision(attributs, 'Portes'));
  return { nombre: dit > 0 ? Math.min(max, Math.max(min, Math.round(dit))) : Math.max(1, Math.round(largeur / 0.45)), min, max };
}

// ---------------------------------------------------------- le décor posé

/**
 * L'ORIGINE DU DÉCOR d'une étagère (`Decor:`) : la distance, en millimètres
 * entiers, de son bord GAUCHE vu de la pièce au point d'où l'on a posé les livres.
 * Ils se rangent de part et d'autre, et n'en bougent plus. Absente, elle est au bord.
 */
export const origineDuDecor = (attributs: readonly string[] | undefined): number => {
  const v = Number(precision(attributs, 'Decor'));
  return Number.isFinite(v) ? v / 1000 : 0;
};

/**
 * LE BORD GAUCHE A BOUGÉ de `versLaGauche` mètres (négatif : il est rentré).
 * L'origine reste où elle est sur le mur, donc rien de ce qui est posé ne glisse.
 * À calculer depuis le DÉBUT du geste, avec les précisions d'alors.
 */
export function decorFixe(attributs: readonly string[] | undefined, versLaGauche: number): string[] {
  const mm = Math.round((origineDuDecor(attributs) + versLaGauche) * 1000);
  return avecPrecision(attributs, 'Decor', mm === 0 ? null : mm);
}
