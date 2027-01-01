/**
 * LE NOM D'UN MEUBLE, FACE AU MUR, QU'AUCUN CONTOUR NE BARRE — relevé des
 * superviseurs (1/01/2027) : la chaise devant le bureau rayait « Bureau 75 » de
 * son pointillé. Le nom garde sa place tant qu'elle est libre ; sinon il glisse
 * dans sa silhouette, et à défaut se pose juste au-dessus de ce qui le barrait.
 */
export interface Silhouette {
  x0: number;
  x1: number;
  /** Son dessus et son dessous à l'écran (le haut est le plus petit). */
  y0: number;
  y1: number;
}
type Boite = Silhouette;

/** Corps 8,5 gras : la largeur d'un signe, la montante, et l'interligne. */
const SIGNE = 4.9;
const MONTANTE = 7;
export const INTERLIGNE = 10;

const boiteDuNom = (x: number, y: number, lignes: readonly string[]): Boite => {
  const l = (Math.max(...lignes.map((t) => t.length)) * SIGNE) / 2 + 1;
  return { x0: x - l, x1: x + l, y0: y - MONTANTE, y1: y + INTERLIGNE * (lignes.length - 1) + 2 };
};
const seTouchent = (a: Boite, b: Boite) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
/** Un des quatre côtés de `s` passe-t-il dans `b` ? Tout entier dedans ou dehors, il ne barre rien. */
const barre = (s: Silhouette, b: Boite) => seTouchent(s, b) && !(s.x0 <= b.x0 && s.x1 >= b.x1 && s.y0 <= b.y0 && s.y1 >= b.y1);

/** Où écrire chaque nom : le milieu de sa première ligne. `null` : rien à écrire. */
export function placerLesNoms(silhouettes: readonly Silhouette[], noms: readonly (readonly string[] | null)[]): ({ x: number; y: number } | null)[] {
  const ecrits: Boite[] = [];
  return silhouettes.map((s, i) => {
    const lignes = noms[i];
    if (!lignes) return null;
    const milieu = (s.x0 + s.x1) / 2;
    const libre = (b: Boite) => !silhouettes.some((a, k) => k !== i && barre(a, b)) && !ecrits.some((e) => seTouchent(e, b));
    const poser = (x: number, y: number) => {
      ecrits.push(boiteDuNom(x, y, lignes));
      return { x, y };
    };
    const jeu = (s.x1 - s.x0) / 2 - (boiteDuNom(0, 0, lignes).x1 + 1);
    for (let y = s.y0 + 12; y === s.y0 + 12 || y + INTERLIGNE * (lignes.length - 1) + 4 <= s.y1; y += 6) {
      for (let d = 0; d === 0 || d <= jeu; d += 2) {
        for (const x of d === 0 ? [milieu] : [milieu - d, milieu + d]) if (libre(boiteDuNom(x, y, lignes))) return poser(x, y);
      }
    }
    // Plus rien de libre dedans : au-dessus, en montant par-dessus ce qui dépasse encore.
    for (let y = s.y0 - 4 - INTERLIGNE * (lignes.length - 1); y > MONTANTE; y -= 2) if (libre(boiteDuNom(milieu, y, lignes))) return poser(milieu, y);
    return poser(milieu, s.y0 + 12);
  });
}
