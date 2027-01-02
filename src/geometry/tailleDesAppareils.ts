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

/** Deux plaques posées l'une contre l'autre : moins de ce jour entre elles, en centimètres. */
const CONTRE = 1;
/** Une plaque de quatre postes, la plus large qu'on agrandisse d'un bloc : au-delà, la rangée couvrirait la crédence. */
const QUATRE_POSTES = 30;

/**
 * OÙ ET DE QUELLE TAILLE CHACUN SE DESSINE. Une prise contre un interrupteur a sa
 * plaque à elle : sans ce détour, aucune des deux ne pouvait grandir, et le couple
 * tenait en quinze points. Elles grandissent ensemble, autour de leur milieu.
 */
export function dessinDesAppareils(vus: readonly AppareilVu[], echelle: number, vise: number): { x: number; k: number }[] {
  const rangees: number[][] = [];
  const ordre = vus.map((_, i) => i).sort((i, j) => Math.round(vus[i].y - vus[j].y) || vus[i].x - vus[j].x);
  const bloc = (ids: readonly number[]): AppareilVu => {
    if (ids.length === 1) return vus[ids[0]];
    const bord = (s: 1 | -1) => ids.map((i) => vus[i].x + (s * vus[i].w * echelle) / 200);
    const [x0, x1] = [Math.min(...bord(-1)), Math.max(...bord(1))];
    return { x: (x0 + x1) / 2, y: vus[ids[0]].y, w: ((x1 - x0) * 100) / echelle, h: Math.max(...ids.map((i) => vus[i].h)), cote: Math.min(...ids.map((i) => vus[i].cote)) };
  };
  for (const i of ordre) {
    const avec = rangees[rangees.length - 1];
    const d = avec && vus[avec[avec.length - 1]];
    const jour = d ? ((vus[i].x - d.x) * 100) / echelle - (vus[i].w + d.w) / 2 : Infinity;
    if (d && Math.abs(d.y - vus[i].y) < 1e-6 && jour > -0.01 && jour < CONTRE && bloc([...avec, i]).w <= QUATRE_POSTES) avec.push(i);
    else rangees.push([i]);
  }
  const blocs = rangees.map(bloc);
  const k = taillesDesAppareils(blocs, echelle, vise);
  const rendu: { x: number; k: number }[] = [];
  rangees.forEach((ids, r) => ids.forEach((i) => (rendu[i] = { x: blocs[r].x + ((vus[i].x - blocs[r].x) * k[r]) / echelle, k: k[r] })));
  return rendu;
}
