/**
 * LA CHAMBRE ET LE SÉJOUR TELS QU'ILS SONT MEUBLÉS.
 *
 * RoomPlan ne connaît que « storage », « table », « chair » : une commode, un
 * meuble TV et un meuble bas de cuisine sont pour lui le même objet. Dessinés
 * sur leurs seules cotes, la commode de la chambre recevait un plan de travail
 * et une plinthe de cuisine, le meuble TV les portes d'un buffet, le bureau les
 * pieds d'une table à manger. Ce qui les entoure tranche : une télé posée
 * dessus, un lit dans la pièce, un fauteuil à roulettes devant.
 *
 * Deux temps. À L'ARRIVÉE DU SCAN, `reunirLesRangements` rend d'un seul tenant
 * l'armoire que RoomPlan a lue en deux boîtes. AU DESSIN, `dessinDuMeuble` dit
 * quel modèle fabriquer : rien ne s'écrit dans le plan, et les plans déjà faits
 * en profitent. Un doute laisse le meuble comme il était.
 */
import type { ObjectData } from 'react-native-room-scan';
import { versLab, rgbDe } from './appearance';

const RANGEMENT = /storage|cabinet/i;
const EN_CUISINE = /refrigerator|fridge|stove|cooktop|oven|dishwasher|sink/i;
const SALLE_D_EAU = /toilet|bathtub|shower/i;
const ECRAN = /television|^tv$/i;

type Lu = ObjectData & { attributes?: string[]; teinte?: string };

const dessous = (o: ObjectData) => o.transform[13] - o.height / 2;
const sommet = (o: ObjectData) => o.transform[13] + o.height / 2;

/** La place de `o` le long (u) et en travers (v) de `r` ; `carre` : d'équerre et dans le même sens, à 8° près. */
function dans(r: ObjectData, o: ObjectData) {
  const [t, p] = [r.transform, o.transform];
  const [lx, lz] = [Math.hypot(t[0], t[2]) || 1, Math.hypot(t[8], t[10]) || 1];
  const [dx, dz] = [p[12] - t[12], p[14] - t[14]];
  const cos = (t[0] * p[0] + t[2] * p[2]) / (lx * (Math.hypot(p[0], p[2]) || 1));
  return { u: (dx * t[0] + dz * t[2]) / lx, v: (dx * t[8] + dz * t[10]) / lz, carre: Math.abs(cos) > 0.99 };
}

const ecartDeTeinte = (a?: string, b?: string) => {
  if (!a || !b) return 0;
  const [x, y] = [versLab(...rgbDe(a)), versLab(...rgbDe(b))];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};
const sorte = (o: Lu) => (o.attributes ?? []).find((a) => /^StorageType:/i.test(a)) ?? '';

/** Ces deux rangements n'en font-ils qu'un ? Côte à côte, au même nu, de même teinte, à la même hauteur. */
function memeMeuble(a: Lu, b: Lu): boolean {
  const { u, v, carre } = dans(a, b);
  if (!carre || sorte(a) !== sorte(b) || (a.roomId ?? '') !== (b.roomId ?? '')) return false;
  if (Math.abs(dessous(a) - dessous(b)) > 0.15 || ecartDeTeinte(a.color, b.color) > 12) return false;
  const jeu = Math.abs(u) - (a.width + b.width) / 2;
  const haut = a.height >= 1.5 && b.height >= 1.5;
  // Le haut d'une armoire se lit mal, derrière la corniche : vingt-cinq centimètres de doute. Un meuble bas, lui, se voit de dessus.
  if (jeu > 0.06 || jeu < -0.2 || Math.abs(a.height - b.height) > (haut ? 0.25 : 0.06)) return false;
  const nu = Math.min(Math.abs(v - (b.depth - a.depth) / 2), Math.abs(v + (b.depth - a.depth) / 2));
  return nu < 0.08 && Math.abs(a.depth - b.depth) <= (haut ? 0.14 : 0.06);
}

/**
 * L'ARMOIRE LUE EN DEUX BOÎTES : deux portes à 2,14 m, deux à 1,93 m, l'une
 * sept centimètres derrière l'autre. Un seul meuble, à la plus haute et à la
 * plus profonde des deux. À passer AVANT `separerLeMobilier`, qui les
 * écarterait. Une cuisine et une salle d'eau ont leurs propres règles.
 */
export function reunirLesRangements<O extends ObjectData>(objets: O[]): O[] {
  const ailleurs = new Set(objets.filter((o) => EN_CUISINE.test(o.category) || SALLE_D_EAU.test(o.category)).map((o) => o.roomId ?? ''));
  const suite = [...objets];
  for (let i = 0; i < suite.length; i++) {
    const a = suite[i] as Lu;
    if (a.modele || !RANGEMENT.test(a.category) || a.height < 0.35 || ailleurs.has(a.roomId ?? '')) continue;
    const j = suite.findIndex((b, k) => k > i && !b.modele && RANGEMENT.test(b.category) && b.height >= 0.35 && memeMeuble(a, b as Lu));
    if (j < 0) continue;
    const b = suite[j];
    const grand = a.width * a.height >= b.width * b.height ? a : b;
    const { u, v } = dans(a, b);
    const [u0, u1] = [Math.min(-a.width / 2, u - b.width / 2), Math.max(a.width / 2, u + b.width / 2)];
    const [v0, v1] = [Math.min(-a.depth / 2, v - b.depth / 2), Math.max(a.depth / 2, v + b.depth / 2)];
    // Trop long pour un seul meuble : deux meubles côte à côte.
    if (u1 - u0 > 3.6) continue;
    const t = [...a.transform];
    const [lx, lz] = [Math.hypot(t[0], t[2]) || 1, Math.hypot(t[8], t[10]) || 1];
    const [cu, cv] = [(u0 + u1) / 2, (v0 + v1) / 2];
    const [bas, haut] = [Math.min(dessous(a), dessous(b)), Math.max(sommet(a), sommet(b))];
    t[12] += (a.transform[0] / lx) * cu + (a.transform[8] / lz) * cv;
    t[13] = (bas + haut) / 2;
    t[14] += (a.transform[2] / lx) * cu + (a.transform[10] / lz) * cv;
    suite[i] = { ...grand, width: u1 - u0, depth: v1 - v0, height: haut - bas, transform: t } as O;
    suite.splice(j, 1);
    // Une armoire de trois mètres se lit parfois en trois.
    i--;
  }
  return suite.length === objets.length ? objets : suite;
}

/** Ce que la scène dit d'un meuble relevé : le modèle à fabriquer, et la hauteur de son dessous quand elle se corrige (m, du sol). */
export interface Dessin {
  modele?: string;
  yb?: number;
  /** Une télé que rien ne porte tient au mur, même à soixante centimètres du sol. */
  auMur?: boolean;
}

/** À quoi sert ce meuble, vu ce qui l'entoure ? `voisins` : les meubles de sa pièce. `yb` : son dessous, du sol. */
export function dessinDuMeuble(o: ObjectData, voisins: readonly ObjectData[], sol: number, yb: number): Dessin {
  if (o.modele) return {};
  const { width: W, depth: D, height: H, category } = o;
  const autres = voisins.filter((v) => v !== o && v.id !== o.id);
  const posee = (v: ObjectData, sur: ObjectData) => {
    const p = dans(sur, v);
    return Math.abs(p.u) < sur.width / 2 + 0.05 && Math.abs(p.v) < sur.depth / 2 + 0.12;
  };
  if (ECRAN.test(category)) {
    // Le plus haut des meubles qu'elle surmonte. Sa boîte s'y enfonce ou le survole de quelques centimètres : elle se pose dessus.
    const dessus = autres.filter((v) => /storage|cabinet|table|desk/i.test(v.category) && posee(o, v)).map((v) => sommet(v) - sol).filter((y) => y <= yb + 0.15);
    const appui = dessus.length > 0 ? Math.max(...dessus) : 0;
    if (yb - appui <= 0.15) return yb > 0.2 || appui > 0 ? { yb: appui } : {};
    return { auMur: true };
  }
  if (/chair/i.test(category)) {
    // Un fauteuil a la place de s'y enfoncer ; une chaise, même à accoudoirs, fait moins de soixante-cinq centimètres.
    const roulant = ((o as Lu).attributes ?? []).some((a) => /swivel|stool/i.test(a));
    return !roulant && W >= 0.68 && D >= 0.68 && H >= 0.62 && W < 1.15 ? { modele: 'fauteuil' } : {};
  }
  if (/table|desk/i.test(category)) {
    const dit = (o as Lu).attributes ?? [];
    if (H < 0.62 || H > 0.86 || D > 0.9 || W < 0.7 || W > 2 || dit.some((a) => /coffee|circular|elliptic|dining/i.test(a))) return {};
    const sieges = autres.filter((v) => /chair/i.test(v.category) && Math.hypot(v.transform[12] - o.transform[12], v.transform[14] - o.transform[14]) < Math.max(W, D) / 2 + 0.7);
    const roulant = sieges.some((v) => ((v as Lu).attributes ?? []).some((a) => /ChairType:swivel/i.test(a)));
    // Dans une chambre, on ne dîne pas ; ailleurs, c'est le fauteuil à roulettes qui le dit.
    const chambre = autres.some((v) => /\bbed\b/i.test(v.category)) && !autres.some((v) => /sofa|refrigerator|stove|oven/i.test(v.category));
    return sieges.length <= 1 && (roulant || chambre) ? { modele: 'bureau' } : {};
  }
  if (RANGEMENT.test(category) && yb >= 0.3) {
    // LE CHAUFFE-EAU MURAL, lu « rangement » : aussi profond que large, haut, seul. Un meuble d'angle de cuisine, lui, a ses voisins.
    const seul = !autres.some((v) => RANGEMENT.test(v.category) && dessous(v) - sol > 0.9 && Math.hypot(v.transform[12] - o.transform[12], v.transform[14] - o.transform[14]) < (W + v.width) / 2 + 0.15);
    return Math.abs(W - D) <= 0.06 && D >= 0.44 && W <= 0.64 && H >= 0.65 && seul ? { modele: 'cumulus' } : {};
  }
  if (!RANGEMENT.test(category) || ((o as Lu).attributes ?? []).some((a) => /StorageType:shelf/i.test(a))) return {};
  if (H <= 0.75 && W >= 0.8 && autres.some((v) => ECRAN.test(v.category) && posee(v, o))) return { modele: 'meubleTv' };
  if (autres.some((v) => EN_CUISINE.test(v.category) || SALLE_D_EAU.test(v.category))) return {};
  // Vingt-deux centimètres de fond : ni commode ni buffet, des abattants à chaussures.
  if (D <= 0.27 && D >= 0.14 && H >= 0.75 && H <= 1.45 && W >= 0.45 && W <= 1.3) return { modele: 'meubleChaussures' };
  const lit = autres.some((v) => /\bbed\b/i.test(v.category));
  if (H > 0.72 && H <= 1.25 && D >= 0.36) {
    if (lit || W <= 1.1) return { modele: W > 1.15 ? 'commodeLarge' : 'commode' };
    return { modele: 'buffet' };
  }
  return {};
}
