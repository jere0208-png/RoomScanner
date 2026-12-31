/**
 * LA FLAQUE D'UNE LAMPE SUR UNE TABLE — demande du patron (31/12/2026) : « refais
 * entièrement le système d'éclairage ».
 *
 * Un meuble lit sa lumière sommet par sommet, et un plateau n'en a que quatre :
 * la suspension posée au-dessus l'éclairait d'un ton égal, comme si elle n'y
 * était pas. Le dessus des meubles se découpe donc plus fin, là seulement où une
 * lampe tombe dessus. La forme ne change pas, ni le nombre de dessins.
 */
import { ENTETE_GROUPE, PAR_SOMMET } from './modeles3d';
import type { Foyer } from './lumieres';

/** L'écart de deux sommets sous une lampe (m) : la flaque d'un dôme en compte une dizaine. */
const MAILLE = 0.16;
/** Jusqu'où, de côté, une lampe marque un plateau (m), et de quelle hauteur. */
const PORTEE = 1.5;
const HAUTEUR = 2.6;
/** Au plus, pour un logement entier : au-delà, les plateaux gardent leurs quatre coins. */
const TRIANGLES_AU_PLUS = 12000;
/** Les matières qui reçoivent le jour (voir `codeEclaire`, RoomScanJour.m), luminaires exclus. */
const RECOIT = (code: number) => code < 100 && code !== 3 && code !== 5 && code !== 6 && code !== 9;

export function affinerSousLesLampes(meubles: number[], foyers: readonly Foyer[]): number[] {
  const lampes = foyers.filter((f) => f.dy < -0.5 || f.partout > 0.5);
  if (lampes.length === 0) return meubles;
  const sous = (x: number, y: number, z: number, r: number) =>
    lampes.some((f) => f.y > y && f.y - y < HAUTEUR && (f.x - x) ** 2 + (f.z - z) ** 2 < (PORTEE + r) ** 2);
  const out: number[] = [];
  let reste = TRIANGLES_AU_PLUS;
  let copie = 0; // jusqu'où l'original est déjà recopié
  const recopier = (fin: number) => { for (; copie < fin; copie++) out.push(meubles[copie]); };
  for (let k = 0; k + ENTETE_GROUPE <= meubles.length;) {
    const [nV, nI] = [meubles[k + 6], meubles[k + 7]];
    const v0 = k + ENTETE_GROUPE;
    const i0 = v0 + nV * PAR_SOMMET;
    const fin = i0 + nI;
    if (!(nV > 0) || !(nI > 0) || fin > meubles.length) break;
    if (RECOIT(meubles[k])) {
      const neufs: number[] = [];
      const indices: number[] = [];
      const milieux = new Map<number, number>();
      const lire = (s: number, c: number) => (s < nV ? meubles[v0 + s * PAR_SOMMET + c] : neufs[(s - nV) * PAR_SOMMET + c]);
      const long = (a: number, b: number) => Math.hypot(lire(a, 0) - lire(b, 0), lire(a, 2) - lire(b, 2));
      /** Le milieu d'une arête, le même pour ses deux triangles : la surface reste fermée. */
      const milieu = (a: number, b: number) => {
        const cle = Math.min(a, b) * 1e7 + Math.max(a, b);
        let m = milieux.get(cle);
        if (m === undefined) {
          m = nV + neufs.length / PAR_SOMMET;
          for (let c = 0; c < PAR_SOMMET; c++) neufs.push((lire(a, c) + lire(b, c)) / 2);
          milieux.set(cle, m);
        }
        return m;
      };
      let change = false;
      for (let t = 0; t + 2 < nI; t += 3) {
        const tri = [meubles[i0 + t], meubles[i0 + t + 1], meubles[i0 + t + 2]];
        const pile = [tri];
        const dessus = tri.every((s) => lire(s, 4) > 0.95);
        while (pile.length > 0) {
          const [a, b, c] = pile.pop()!;
          // Toujours la plus longue arête : les triangles restent ramassés.
          const [ab, bc, ca] = dessus && reste > 0 ? [long(a, b), long(b, c), long(c, a)] : [0, 0, 0];
          const L = Math.max(ab, bc, ca);
          if (L <= MAILLE || !sous((lire(a, 0) + lire(b, 0) + lire(c, 0)) / 3, lire(a, 1), (lire(a, 2) + lire(b, 2) + lire(c, 2)) / 3, L / 2)) {
            indices.push(a, b, c);
            continue;
          }
          change = true;
          reste--;
          if (L === ab) { const m = milieu(a, b); pile.push([a, m, c], [m, b, c]); }
          else if (L === bc) { const m = milieu(b, c); pile.push([a, b, m], [a, m, c]); }
          else { const m = milieu(c, a); pile.push([a, b, m], [m, b, c]); }
        }
      }
      if (change) {
        recopier(v0);
        out[out.length - 2] = nV + neufs.length / PAR_SOMMET;
        out[out.length - 1] = indices.length;
        recopier(i0);
        for (const n of neufs) out.push(n);
        for (const i of indices) out.push(i);
        copie = fin;
      }
    }
    k = fin;
  }
  if (copie === 0) return meubles;
  recopier(meubles.length);
  return out;
}
