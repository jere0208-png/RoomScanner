import { placerEtiquettes, type Boite } from './cotes';

/**
 * LES CHIFFRES AUTOUR D'UN MEUBLE QU'ON RÈGLE — « 59 cm » se lisait « 59 m »,
 * la poignée posée sur ses lettres, et « 1,13 m » passait sous un bouton. Un
 * chiffre glisse le long de son trait, puis se range à côté, jusqu'à ne plus
 * toucher ni les poignées, ni les boutons, ni le meuble, ni un autre chiffre.
 * Il s'écrit droit : sur un trait court, c'est ce qui prend le moins de place.
 *
 * Et il reste DU CÔTÉ qu'il mesure. Dans une salle d'eau, « 65 cm » à droite du
 * lave-linge s'écrivait au-dessus de lui, et se lisait comme la distance du haut
 * (refus de la compréhension, 31/12/2026). Sans place de ce côté, il ne s'écrit
 * pas : « Placer le meuble » le donne, et un chiffre mal rangé trompe.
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

export function placesDesDegagements(list: Degagement[], meuble: Boite, commandes: Boite | null, poignees: boolean, encre = 1, dedans: (p: P) => boolean = () => true, /** Les noms des pièces voisines. */ noms: Boite[] = [], /** L'écran : à moins de huit points du bord, un chiffre se cherche une autre place. */ ecran?: { w: number; h: number }): (ChiffrePose | null)[] {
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
    const debut = poignees ? RECUL_DES_POIGNEES + POIGNEE.large + long + 2.1 : long + 2.1;
    // Un point sur le mur, pas plus.
    const fin = l - long + 1;
    const surLeTrait: number[] = [];
    if (fin >= debut) {
      const mil = Math.min(fin, Math.max(debut, l / 2));
      surLeTrait.push(mil);
      for (let k = 3; k < l; k += 3) for (const q of [mil + k, mil - k]) if (q >= debut && q <= fin) surLeTrait.push(q);
      // Au ras de la poignée ou du mur : entre elle et les boutons, un point décide.
      surLeTrait.push(debut, fin);
    }
    const n = { x: -u.y, y: u.x };
    const aCote = [4, 8, 2, 6, 0, 3, 5, 1, 7].flatMap((h) =>
      [6, 13, 20].flatMap((e) => [{ q: (l * h) / 8, k: travers + e }, { q: (l * h) / 8, k: -travers - e }]),
    );
    // Dans le prolongement du trait, passé le mur ou l'obstacle : on lit encore dans l'axe.
    const bout = Math.max(l, poignees ? RECUL_DES_POIGNEES + POIGNEE.large : 0) + long + 3;
    const auBout = [0, 6, 12, 18].flatMap((e) => [0, 6, -6, 12, -12].map((k) => ({ q: bout + e, k })));
    const placer = ({ q, k }: { q: number; k: number }) => ({ q, k, x: a.x + u.x * q + n.x * k, y: a.y + u.y * q + n.y * k });
    // À côté : au plus près du trait, et tout entier dans la même pièce que lui.
    // À cheval sur la façade, « 1,07 m » ne disait plus de quoi (refus du design, 31/12/2026).
    const dehors = (p: P) => [-1, 1].flatMap((i) => [-1, 1].map((j) => ({ x: p.x + (i * taille.w) / 2, y: p.y + (j * taille.h) / 2 }))).filter((q) => !dedans(q)).length;
    // Sur le trait d'un voisin, il se lirait comme le sien : « 63 cm » sous la chaise, qui était à sa gauche.
    const surUnAutre = (p: P) =>
      traits.some((v) => {
        if (v === s) return false;
        const [x, y] = [p.x - v.a.x, p.y - v.a.y];
        const loin = Math.abs(x * v.u.y - y * v.u.x);
        const auLong = x * v.u.x + y * v.u.y;
        const demi = (Math.abs(v.u.x) * taille.w + Math.abs(v.u.y) * taille.h) / 2 + 3;
        return loin < (Math.abs(v.u.y) * taille.w + Math.abs(v.u.x) * taille.h) / 2 + 3 && auLong > -demi && auLong < v.l + demi;
      });
    // Plus loin du meuble dans son sens qu'en travers : vu du meuble, il est de ce côté et d'aucun autre.
    // Sa demi-largeur se lit sur les traits d'équerre : la boîte, elle, est élargie pour le doigt.
    const demiTravers = Math.min(
      (Math.abs(n.x) * meuble.w + Math.abs(n.y) * meuble.h) / 2,
      ...traits.filter((v) => Math.abs(v.u.x * n.x + v.u.y * n.y) > 0.9).map((v) => Math.abs((v.a.x - a.x) * n.x + (v.a.y - a.y) * n.y)),
    );
    // Et aucun autre trait n'est plus près de lui que le sien : c'est au plus proche qu'on le rapporte.
    const loinDe = (p: P, v: (typeof traits)[number]) => {
      const m = Math.max(0, Math.min(v.l, (p.x - v.a.x) * v.u.x + (p.y - v.a.y) * v.u.y));
      const [x, y] = [Math.abs(p.x - v.a.x - v.u.x * m) - taille.w / 2, Math.abs(p.y - v.a.y - v.u.y * m) - taille.h / 2];
      return Math.hypot(Math.max(0, x), Math.max(0, y));
    };
    const deSonCote = (p: P) => {
      const [x, y] = [p.x - a.x, p.y - a.y];
      if (x * u.x + y * u.y <= Math.abs(x * n.x + y * n.y) - demiTravers) return false;
      const sien = loinDe(p, s);
      return traits.every((v) => v === s || loinDe(p, v) > sien + 2);
    };
    const auBord = (p: P) =>
      !!ecran && (p.x - taille.w / 2 < 8 || p.x + taille.w / 2 > ecran.w - 8 || p.y - taille.h / 2 < 8 || p.y + taille.h / 2 > ecran.h - 8);
    const ecart = (p: P & { q: number; k: number }) =>
      Math.abs(p.k) + Math.abs(p.q - l / 2) / 2 + (dedans(p) ? 0 : 60) + 15 * dehors(p) + (surUnAutre(p) ? 80 : 0);
    return [
      ...surLeTrait.map((q) => ({ ...placer({ q, k: 0 }), prix: 0 })).filter((p) => !auBord(p)),
      ...[
        ...aCote.map(placer).map((p) => ({ ...p, prix: ecart(p) })),
        // Dans l'axe, passer le mur ne trompe pas : ce n'est que plus loin.
        ...auBout.map(placer).map((p) => ({ ...p, prix: 40 + p.q - bout + Math.abs(p.k) + (surUnAutre(p) ? 80 : 0) })),
      ]
        .filter(deSonCote)
        .map((p) => (auBord(p) ? { ...p, prix: p.prix + 60 } : p))
        .sort((p, q) => p.prix - q.prix),
    ];
  });
  /*
    QUI CHOISIT D'ABORD ? Le plus court : il n'a presque pas le choix. Puis on
    essaie de faire passer chacun en dernier, et l'on garde l'ordre qui les laisse
    au plus près de leur trait. Écarté du sien, le plus court prenait la place du
    voisin, qui n'avait qu'elle : « 1,07 m » du lit finissait sur la façade.
  */
  const ranger = (ordre: number[], fixes: Boite[]) => {
    const la = placerEtiquettes(ordre.map((i, rang) => ({ id: String(i), places: poses[i], taille: traits[i].taille, poids: -rang })), fixes);
    let prix = 0;
    for (const i of ordre) prix += (la.get(String(i)) as { prix: number } | undefined)?.prix ?? 1000;
    return { la, prix };
  };
  const parLongueur = traits.map((_, i) => i).sort((p, q) => traits[p].l - traits[q].l);
  let mieux = ranger(parLongueur, [...prises, meuble, ...noms]);
  for (const i of parLongueur) {
    if (mieux.prix === 0) break;
    const essai = ranger([...parLongueur.filter((x) => x !== i), i], [...prises, meuble, ...noms]);
    if (essai.prix < mieux.prix - 0.5) mieux = essai;
  }
  const libres = mieux.la;
  const reste = parLongueur.filter((i) => !libres.has(String(i)));
  // Coincé partout, il passe sur le meuble plutôt que sous un bouton.
  const forces = reste.length
    ? ranger(reste, [...prises, ...noms, ...[...libres].map(([id, p]) => ({ x: p.x - traits[+id].taille.w / 2, y: p.y - traits[+id].taille.h / 2, ...traits[+id].taille }))]).la
    : libres;
  return traits.map((s, i) => {
    const p = (libres.get(String(i)) ?? forces.get(String(i))) as (P & { q: number }) | undefined;
    if (!p) return null;
    const q = Math.min(p.q, s.l);
    return { t: q / s.l, dx: p.x - s.a.x - s.u.x * q, dy: p.y - s.a.y - s.u.y * q };
  });
}
