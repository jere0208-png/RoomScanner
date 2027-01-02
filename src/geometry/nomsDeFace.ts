/**
 * LE NOM D'UN MEUBLE, FACE AU MUR, QU'AUCUN CONTOUR NE BARRE — relevé des
 * superviseurs (1/01/2027) : la chaise devant le bureau rayait « Bureau 75 » de
 * son pointillé. Le nom garde sa place tant qu'elle est libre ; sinon il glisse
 * dans sa silhouette, et à défaut se pose juste au-dessus de ce qui le barrait.
 *
 * NI SOUS UN APPAREIL, NI SUR LE BORD D'UNE BAIE (2/01/2027) : il ne restait que
 * « pé 2 » du « Canapé 2 places » devant la porte-fenêtre. Un nom sans place se
 * tait : à moitié caché, il ne dit rien.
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

/**
 * La ligne du nom d'une baie (corps 10 gras) : en bas de son cadre, ou plus haut
 * si un meuble ou un appareil passe devant.
 */
export function placerLeNomDeLaBaie(cadre: Silhouette, nom: string, meubles: readonly Silhouette[], appareils: readonly Silhouette[]): number | null {
  const milieu = (cadre.x0 + cadre.x1) / 2;
  const l = (nom.length * 5.8) / 2;
  const boite = (y: number): Boite => ({ x0: milieu - l, x1: milieu + l, y0: y - 9, y1: y + 3 });
  const dansLeCadre = (gene: (b: Boite) => boolean) => {
    for (let y = cadre.y1 - 8; y - 9 > cadre.y0; y -= 3) if (!gene(boite(y))) return y;
    return null;
  };
  return (
    dansLeCadre((b) => [...meubles, ...appareils].some((a) => seTouchent(a, b))) ??
    dansLeCadre((b) => appareils.some((a) => seTouchent(a, b)) || meubles.some((a) => barre(a, b)))
  );
}

/**
 * Où écrire chaque nom : le milieu de sa première ligne. `null` : rien à écrire.
 * `cadres` : les baies, derrière ; `pleins` : ce qui cache (les appareils).
 * `fond` : le nom passe sur le montant d'une baie, un fond l'interrompt.
 */
export function placerLesNoms(
  silhouettes: readonly Silhouette[],
  noms: readonly (readonly string[] | null)[],
  cadres: readonly Silhouette[] = [],
  pleins: readonly Silhouette[] = [],
): ({ x: number; y: number; fond?: Silhouette } | null)[] {
  const ecrits: Boite[] = [];
  return silhouettes.map((s, i) => {
    const lignes = noms[i];
    if (!lignes) return null;
    const milieu = (s.x0 + s.x1) / 2;
    const surUnCadre = (b: Boite) => cadres.some((a) => barre(a, b));
    const libre = (b: Boite) => !silhouettes.some((a, k) => k !== i && barre(a, b)) && ![...pleins, ...ecrits].some((e) => seTouchent(e, b));
    const poser = (x: number, y: number) => {
      const b = boiteDuNom(x, y, lignes);
      ecrits.push(b);
      return surUnCadre(b) ? { x, y, fond: b } : { x, y };
    };
    const jeu = (s.x1 - s.x0) / 2 - (boiteDuNom(0, 0, lignes).x1 + 1);
    // Dans sa silhouette : loin des montants d'abord, puis sur l'un d'eux s'il le faut.
    for (const permis of [false, true]) for (let y = s.y0 + 12; y === s.y0 + 12 || y + INTERLIGNE * (lignes.length - 1) + 4 <= s.y1; y += 6) {
      for (let d = 0; d === 0 || d <= jeu; d += 2) {
        for (const x of d === 0 ? [milieu] : [milieu - d, milieu + d]) {
          const b = boiteDuNom(x, y, lignes);
          if (libre(b) && (permis || !surUnCadre(b))) return poser(x, y);
        }
      }
    }
    // Plus rien de libre dedans : au-dessus, en montant par-dessus ce qui dépasse encore.
    for (let y = s.y0 - 4 - INTERLIGNE * (lignes.length - 1); y > MONTANTE; y -= 2) if (libre(boiteDuNom(milieu, y, lignes))) return poser(milieu, y);
    return null;
  });
}
