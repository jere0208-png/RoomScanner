/**
 * LA TAILLE D'UN APPAREIL, FACE AU MUR — refusé par le superviseur design
 * (2/01/2027). Une plaque de 8 cm ferait cinq points : on l'agrandit pour qu'elle
 * se lise et se prenne au doigt. Mais deux prises triples voisines, agrandies
 * sans se regarder, se recouvraient et cachaient la crédence. Un appareil
 * grandit donc jusqu'à sa voisine, jamais par-dessus, et jamais sous sa vraie
 * taille.
 */
export interface AppareilVu {
  /** Son centre, en points. */
  x: number;
  y: number;
  /** Son emprise vraie, en centimètres. */
  w: number;
  h: number;
  /** Le côté qui doit atteindre la taille visée. */
  cote: number;
}

/** Le blanc gardé entre deux plaques, en points. */
const JOUR = 2;

/** Points par mètre pour chaque appareil : `echelle` est celle du mur, `vise` la taille souhaitée en points. */
export function taillesDesAppareils(vus: readonly AppareilVu[], echelle: number, vise: number): number[] {
  const voulues = vus.map((a) => Math.max(echelle, (vise * 100) / a.cote));
  return vus.map((a, i) => {
    let k = voulues[i];
    vus.forEach((b, j) => {
      if (j === i) return;
      const [dx, dy] = [Math.abs(a.x - b.x), Math.abs(a.y - b.y)];
      // Le plus grand facteur commun qui laisse du jour entre les deux, en largeur ou en hauteur.
      const jusqua = (jour: number) => Math.max(((dx - jour) * 200) / (a.w + b.w), ((dy - jour) * 200) / (a.h + b.h));
      // Déjà l'un sur l'autre au mur : les rapetisser n'y changerait rien.
      if (jusqua(0) < echelle) return;
      // Le voisin s'arrête au même facteur : il n'y a qu'à comparer à la taille qu'il voulait.
      if ((a.w * k + b.w * voulues[j]) / 200 + JOUR <= dx || (a.h * k + b.h * voulues[j]) / 200 + JOUR <= dy) return;
      k = Math.min(k, Math.max(echelle, jusqua(JOUR)));
    });
    return k;
  });
}
