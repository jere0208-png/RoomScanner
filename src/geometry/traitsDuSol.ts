/**
 * LES LAMES DU PARQUET ET LE SEMIS DE POINTS, EN VRAIS TRAITS.
 *
 * C'étaient des motifs (`<Pattern>`). Or `react-native-svg`, sur iPhone, pose un
 * motif droit à l'écran : il ignore son `patternTransform` ET le groupe où il
 * est peint (`paintPattern` ne donne à CoreGraphics que le cadre du dessin). Vu
 * sur l'iPhone simulé le 1/1/2027 : plan tourné de 28 degrés, les lames
 * éclataient en petits traits droits ; de 65, il n'y en avait plus. Le banc, un
 * navigateur, les montrait justes. Un trait, lui, tourne avec ses murs.
 *
 * Un seul tracé par pièce : autant de lignes que de lames, calculées avec la
 * feuille du plan, jamais pendant le geste.
 */
import { ecartAuTrait } from './viserJuste';

type P = { x: number; y: number };

interface Trame {
  /** Le sens des lignes, en radians sur la feuille. */
  sens: number;
  pas: number;
  /**
   * Le même repère pour toutes les pièces. Les lignes passent à un demi-pas de
   * lui : c'est souvent un coin de mur, où un trait ne se verrait pas.
   */
  origine: P;
}

/** Les lignes parallèles d'une trame, coupées au contour : du bout `t0` au bout `t1`, comptés le long de la ligne. */
function couper<T>(contour: readonly P[], { sens, pas, origine }: Trame, rendre: (en: (t: number) => P, t0: number, t1: number) => T): T[] {
  if (contour.length < 3 || !(pas > 0)) return [];
  const [ux, uy] = [Math.cos(sens), Math.sin(sens)];
  const q = contour.map((p) => {
    const [dx, dy] = [p.x - origine.x, p.y - origine.y];
    return { t: dx * ux + dy * uy, s: dy * ux - dx * uy };
  });
  const out: T[] = [];
  const fin = Math.max(...q.map((p) => p.s));
  for (let k = Math.ceil(Math.min(...q.map((p) => p.s)) / pas - 0.5); (k + 0.5) * pas <= fin; k++) {
    const s = (k + 0.5) * pas;
    const en = (t: number) => ({ x: origine.x + t * ux - s * uy, y: origine.y + t * uy + s * ux });
    const bords: number[] = [];
    q.forEach((b, i) => {
      const a = q[i ? i - 1 : q.length - 1];
      if (a.s > s !== b.s > s) bords.push(a.t + ((b.t - a.t) * (s - a.s)) / (b.s - a.s));
    });
    bords.sort((a, b) => a - b);
    for (let i = 0; i + 1 < bords.length; i += 2) out.push(rendre(en, bords[i], bords[i + 1]));
  }
  return out;
}

const trait = (a: P, b: P) => `M${a.x.toFixed(2)} ${a.y.toFixed(2)}L${b.x.toFixed(2)} ${b.y.toFixed(2)}`;

export const tracerLesLames = (contour: readonly P[], trame: Trame) => couper(contour, trame, (en, t0, t1) => trait(en(t0), en(t1))).join('');

/**
 * Le semis : une ligne par rangée, en tirets de longueur nulle au pas de la
 * trame (`strokeDasharray="0,pas"`) à bouts ronds — un point à chaque pas. Elle
 * part du premier point de la trame : d'une pièce à l'autre, la grille continue.
 * Un point trop près du contour ne se pose pas : le mur en montrerait la moitié.
 */
export const tracerLeSemis = (contour: readonly P[], trame: Trame) => {
  const { pas } = trame;
  const tour = contour.length ? [...contour, contour[0]] : [];
  return couper(contour, trame, (en, t0, t1) => {
    let d = '';
    let de: number | null = null;
    const fin = Math.floor(t1 / pas - 0.5);
    for (let i = Math.ceil(t0 / pas - 0.5); i <= fin + 1; i++) {
      const entier = i <= fin && ecartAuTrait(en((i + 0.5) * pas), tour) > pas / 12;
      if (entier) de ??= i;
      else if (de !== null) {
        // Un cheveu au-delà du dernier point : une ligne de longueur nulle ne se peint pas.
        d += trait(en((de + 0.5) * pas), en((i - 0.5) * pas + 0.05));
        de = null;
      }
    }
    return d;
  }).join('');
};
