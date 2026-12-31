import { placerEtiquettes, type Boite } from './cotes';

/**
 * LES CHIFFRES AUTOUR D'UN MEUBLE QU'ON RÈGLE — « 59 cm » se lisait « 59 m »,
 * la poignée posée sur ses lettres, et « 1,13 m » passait sous un bouton. Un
 * chiffre glisse le long de son trait, puis se range à côté, jusqu'à ne plus
 * toucher ni les poignées, ni les boutons, ni le meuble, ni un autre chiffre.
 * Il s'écrit droit : sur un trait court, c'est ce qui prend le moins de place.
 *
 * Tout est en points d'écran.
 */
interface P {
  x: number;
  y: number;
}
export interface Degagement {
  /** Du bord du meuble au mur. */
  a: P;
  b: P;
  texte: string;
}
export interface ChiffrePose {
  /** Le point du trait où il est accroché, compté de 0 (meuble) à 1 (mur). */
  t: number;
  /** De ce point au milieu du chiffre. */
  dx: number;
  dy: number;
}
/** Où se posent les poignées, devant le bord du meuble, et ce qu'elles couvrent. */
export const RECUL_DES_POIGNEES = 12;
const POIGNEE = { long: 17, large: 4.5 };

export const plaqueDuDegagement = (texte: string) => ({ w: texte.length * 6.6 + 10, h: 16 });

export function placesDesDegagements(list: Degagement[], meuble: Boite, commandes: Boite | null, poignees: boolean, encre = 1, dedans: (p: P) => boolean = () => true): ChiffrePose[] {
  const traits = list.map(({ a, b, texte }) => {
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const p = plaqueDuDegagement(texte);
    return { a, l, u: { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, taille: { w: p.w * encre, h: p.h * encre } };
  });
  const prises: Boite[] = commandes ? [commandes] : [];
  if (poignees)
    for (const { a, u } of traits) {
      const rx = Math.abs(u.x) * POIGNEE.large + Math.abs(u.y) * POIGNEE.long;
      const ry = Math.abs(u.y) * POIGNEE.large + Math.abs(u.x) * POIGNEE.long;
      prises.push({ x: a.x + u.x * RECUL_DES_POIGNEES - rx, y: a.y + u.y * RECUL_DES_POIGNEES - ry, w: 2 * rx, h: 2 * ry });
    }
  const poses = traits.map((s) => {
    const { a, u, l, taille } = s;
    // Ce que le chiffre occupe le long du trait, et en travers.
    const long = (Math.abs(u.x) * taille.w + Math.abs(u.y) * taille.h) / 2;
    const travers = (Math.abs(u.y) * taille.w + Math.abs(u.x) * taille.h) / 2;
    const debut = poignees ? RECUL_DES_POIGNEES + POIGNEE.large + long + 2.5 : long + 2.5;
    const fin = l - long - 2;
    const surLeTrait: number[] = [];
    if (fin >= debut) {
      const mil = Math.min(fin, Math.max(debut, l / 2));
      surLeTrait.push(mil);
      for (let k = 3; k < l; k += 3) for (const q of [mil + k, mil - k]) if (q >= debut && q <= fin) surLeTrait.push(q);
    }
    const n = { x: -u.y, y: u.x };
    const aCote = [l / 2, l, l / 4, (3 * l) / 4, 0].flatMap((q) =>
      [travers + 6, POIGNEE.long + travers + 3, POIGNEE.long + travers + 14, POIGNEE.long + travers + 26].flatMap((e) => [{ q, k: e }, { q, k: -e }]),
    );
    const placer = ({ q, k }: { q: number; k: number }) => ({ q, k, x: a.x + u.x * q + n.x * k, y: a.y + u.y * q + n.y * k });
    // À côté : au plus près du trait, et dans la même pièce que lui.
    const ecart = (p: P & { q: number; k: number }) => Math.abs(p.k) + Math.abs(p.q - l / 2) / 2 + (dedans(p) ? 0 : 60);
    return [...surLeTrait.map((q) => placer({ q, k: 0 })), ...aCote.map(placer).sort((p, q) => ecart(p) - ecart(q))];
  });
  // Le plus court choisit d'abord : il n'a presque pas le choix.
  const items = traits.map((s, i) => ({ id: String(i), places: poses[i], taille: s.taille, poids: -s.l }));
  const libres = placerEtiquettes(items, [...prises, meuble]);
  const reste = items.filter((e) => !libres.has(e.id));
  // Coincé partout, il passe sur le meuble plutôt que sous un bouton.
  const forces = reste.length
    ? placerEtiquettes(reste, [...prises, ...[...libres].map(([id, p]) => ({ x: p.x - items[+id].taille.w / 2, y: p.y - items[+id].taille.h / 2, ...items[+id].taille }))])
    : libres;
  return traits.map((s, i) => {
    const p = (libres.get(String(i)) ?? forces.get(String(i)) ?? poses[i][0]) as P & { q: number };
    return { t: p.q / s.l, dx: p.x - s.a.x - s.u.x * p.q, dy: p.y - s.a.y - s.u.y * p.q };
  });
}
