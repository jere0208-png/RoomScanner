/**
 * LA RANGÉE DES GESTES, PAGE PAR PAGE — contrôles du 30/12 : la flèche coupait
 * toujours un mot, « Pein » à l'ouverture, « Ca » à la page suivante. Chaque
 * page ne montre que des gestes entiers : ils s'écartent d'un rien, juste
 * assez pour que le suivant commence sous la flèche.
 */
/** Assez large pour qu'un geste qui passe s'efface avant la flèche. */
export const FONDU = 46;
/** Ce qu'une flèche prend au bord : elle, et dix points d'air. */
export const RESERVE = 38;
/** L'écart de base entre deux gestes. */
export const ECART = 7;

export interface PagesDeGestes {
  /** Où commence chaque geste. */
  gauches: number[];
  /** Où s'arrête le défilement, page après page. */
  arrets: number[];
  /** La largeur du contenu. */
  large: number;
}

export function pagesDeGestes(largeurs: number[], largeur: number): PagesDeGestes {
  const gauches: number[] = [];
  const arrets: number[] = [];
  let i = 0;
  let x = 0;
  while (i < largeurs.length) {
    arrets.push(x);
    const debut = i === 0 ? 0 : FONDU;
    const reste = largeurs.slice(i).reduce((s, l) => s + l + ECART, -ECART);
    let ecart = ECART;
    let n = largeurs.length - i;
    if (debut + reste > largeur) {
      let bout = debut;
      n = 0;
      while (i + n < largeurs.length && bout + largeurs[i + n] <= largeur - RESERVE - 2) bout += largeurs[i + n++] + ECART;
      if (n === 0) bout += largeurs[i] + ECART;
      n = Math.max(1, n);
      ecart += Math.max(0, largeur - RESERVE - bout) / n;
    }
    let gauche = x + debut;
    for (let k = 0; k < n; k++) {
      gauches.push(gauche);
      gauche += largeurs[i + k] + ecart;
    }
    i += n;
    if (i < largeurs.length) x = gauche - FONDU;
  }
  const dernier = largeurs.length - 1;
  return { gauches, arrets, large: Math.max(x + largeur, dernier < 0 ? 0 : gauches[dernier] + largeurs[dernier]) };
}
