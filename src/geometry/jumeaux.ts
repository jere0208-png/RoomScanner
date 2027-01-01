/**
 * DEUX LIGNES PAREILLES DANS « QUEL ÉLÉMENT ? » : deux prises de la même pièce,
 * sous le même doigt. Elles se disent par leur hauteur, sinon par leur côté à
 * l'écran, sinon par leur rang (comme les meubles empilés, voir `nomsDeLaPile`).
 */
export interface LigneDuChoix {
  libelle: string;
  /** « Chambre, au mur ». */
  genre: string;
  /** Sa hauteur, depuis le sol (m). */
  haut?: number;
  /** Où il est à l'écran, de gauche à droite (points). */
  x?: number;
}

export function direLesJumeaux<T extends LigneDuChoix>(lignes: readonly T[]): T[] {
  const cle = (l: T) => `${l.libelle}|${l.genre}`;
  return lignes.map((l) => {
    const pareils = lignes.filter((x) => cle(x) === cle(l));
    if (pareils.length < 2) return l;
    const hauts = pareils.map((x) => Math.round((x.haut ?? -1) * 100));
    if (l.haut !== undefined && new Set(hauts).size === pareils.length) {
      return { ...l, genre: l.genre.replace(/(^|, )au mur$/i, (_m, v: string) => `${v || ''}${v ? 'à' : 'À'} ${Math.round(l.haut! * 100)} cm du sol`) };
    }
    const [a, b] = pareils;
    const ecart = pareils.length === 2 ? (a.x ?? 0) - (b.x ?? 0) : 0;
    if (Math.abs(ecart) > 4) return { ...l, libelle: `${l.libelle} ${(l === a) === ecart < 0 ? 'à gauche' : 'à droite'}` };
    return { ...l, libelle: `${l.libelle} ${pareils.indexOf(l) + 1}` };
  });
}
