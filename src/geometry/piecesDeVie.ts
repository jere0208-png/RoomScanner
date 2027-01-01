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
 * l'armoire que RoomPlan a lue en deux boîtes. Puis, UNE fois, `deciderLesMeubles`
 * écrit dans chaque meuble ce qu'il est : son nom et son dessin en viennent.
 */
import type { ObjectData } from 'react-native-room-scan';
import { pointInPolygon, versLab, rgbDe } from './appearance';
import { roomParts, solDesMurs, type RoomShape, type WallSeg } from './floorplan';
import { nomParLaForme, type RoomKind } from './furniture';
import { EQUIPEMENT_DE_CUISINE, estCuisine, roomUse, type RoomUse } from './nfc15100';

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

const LIT = /\bbed\b/i;
const CANAPE = /sofa|couch/i;
const SIEGE = /chair/i;
const TABLE = /table|desk/i;
const dit = (o: Lu, quoi: RegExp) => (o.attributes ?? []).some((a) => quoi.test(a));

/** `v` est-il au droit de `sur`, vu de dessus ? */
const surplombe = (v: ObjectData, sur: ObjectData) => {
  const p = dans(sur, v);
  return Math.abs(p.u) < sur.width / 2 + 0.05 && Math.abs(p.v) < sur.depth / 2 + 0.12;
};

/**
 * OÙ TIENT LA TÉLÉ : son dessous corrigé (m, du sol), ou le mur, même à soixante
 * centimètres, quand rien ne la porte. Recalculé au dessin : elle suit son meuble.
 */
export function poseDeLaTele(o: ObjectData, voisins: readonly ObjectData[], sol: number, yb: number): { yb?: number; auMur?: boolean } {
  if (o.modele || !ECRAN.test(o.category)) return {};
  // Le plus haut des meubles qu'elle surmonte. Sa boîte s'y enfonce ou le survole de quelques centimètres : elle se pose dessus.
  const dessus = voisins
    .filter((v) => v.id !== o.id && (RANGEMENT.test(v.category) || TABLE.test(v.category)) && surplombe(o, v))
    .map((v) => sommet(v) - sol)
    .filter((y) => y <= yb + 0.15);
  const appui = dessus.length > 0 ? Math.max(...dessus) : 0;
  if (yb - appui <= 0.15) return yb > 0.2 || appui > 0 ? { yb: appui } : {};
  return { auMur: true };
}

/** La pièce où l'on devine. */
export interface PieceDevinee {
  usage: RoomUse;
  /** On y cuisine, même si elle s'appelle « Séjour ». */
  cuisine: boolean;
  /** On y dort ET on y mange : un lit n'y prouve plus une chambre. */
  studio?: boolean;
}

/**
 * QU'EST-CE QUE CE MEUBLE ? Une clé de `NOMS_DEVINES`, ou `''` dans le doute.
 *
 * Son nom s'écrit partout : mieux vaut « Rangement » qu'une console d'entrée
 * appelée « Buffet ». Un nom a donc sa preuve dans la pièce, jamais dans ses
 * seules cotes. `voisins` : les meubles de sa pièce.
 */
export function deviner(o: ObjectData, voisins: readonly ObjectData[], sol: number, { usage, cuisine, studio }: PieceDevinee): string {
  const { width: W, depth: D, height: H, category } = o;
  const autres = voisins.filter((v) => v !== o && v.id !== o.id);
  const ya = (quoi: RegExp) => autres.some((v) => quoi.test(v.category));
  const onCuisine = cuisine || ya(EN_CUISINE);
  const chambre = (usage === 'chambre' || (usage === 'autre' && !studio && ya(LIT))) && !onCuisine && !ya(CANAPE);

  if (SIEGE.test(category)) {
    // Un fauteuil a la place de s'y enfoncer ; une chaise, même à accoudoirs, fait moins de soixante-cinq centimètres.
    return !dit(o, /swivel|stool/i) && W >= 0.68 && D >= 0.68 && H >= 0.62 && W < 1.15 ? 'fauteuil' : '';
  }
  if (TABLE.test(category)) {
    const [long, fond] = [Math.max(W, D), Math.min(W, D)];
    if (H < 0.62 || H > 0.86 || fond < 0.45 || fond > 0.9 || long < 0.7 || long > 2 || dit(o, /coffee|circular|elliptic|dining/i)) return '';
    const sieges = autres.filter((v) => SIEGE.test(v.category) && Math.hypot(v.transform[12] - o.transform[12], v.transform[14] - o.transform[14]) < long / 2 + 0.7);
    if (sieges.length > 1) return '';
    if (sieges.some((v) => dit(v, /ChairType:swivel/i))) return 'bureau';
    // Dans une chambre, on ne dîne pas. Mais un studio dont la cuisine n'a pas été relevée lui ressemble, et sa petite table est presque carrée.
    return (chambre || usage === 'bureau') && fond <= 0.75 && long >= 1.5 * fond ? 'bureau' : '';
  }
  if (!RANGEMENT.test(category) || usage === 'sdb' || usage === 'wc' || ya(SALLE_D_EAU)) return '';
  // Un relevé flotte parfois un peu : la maquette le repose par terre, lui aussi.
  const haut = dessous(o) - sol;
  if (haut >= 0.45) {
    // LE CHAUFFE-EAU MURAL, lu « rangement » : aussi profond que large, haut, seul. Un meuble d'angle de cuisine, lui, a ses voisins.
    const seul = !autres.some((v) => RANGEMENT.test(v.category) && dessous(v) - sol > 0.9 && Math.hypot(v.transform[12] - o.transform[12], v.transform[14] - o.transform[14]) < (W + v.width) / 2 + 0.15);
    return Math.abs(W - D) <= 0.06 && D >= 0.44 && W <= 0.64 && H >= 0.65 && seul ? 'cumulus' : '';
  }
  const forme = nomParLaForme({ ...o, base: 0 }, usage === 'cuisine' ? 'kitchen' : chambre ? 'bedroom' : usage === 'sejour' ? 'living' : null);
  if (usage === 'cuisine') return forme === 'Colonne' ? 'colonne' : H >= 0.7 && H <= 1.05 ? 'meubleBas' : '';
  if (dit(o, /StorageType:shelf/i)) return H >= 1.2 ? 'biblio' : '';
  if (forme === 'Armoire') return 'armoire';
  if (forme === 'Bibliothèque') return 'biblio';
  if (forme === 'Chevet') return 'chevet';
  // Posée dessus, la télé le dit partout. Accrochée au-dessus d'une commode ou d'un coffre de chambre, elle n'en dit rien.
  const teles = autres.filter((v) => ECRAN.test(v.category) && surplombe(v, o));
  if (H <= 0.75 && W >= 0.8 && teles.some((v) => !ya(LIT) || dessous(v) - sommet(o) < 0.25)) return 'meubleTv';
  if (H <= 0.72) return forme === 'Meuble TV' && !ya(LIT) ? 'meubleTv' : '';
  if (cuisine && H <= 1.05 && D >= 0.45) return 'meubleBas';
  if (onCuisine || H > 1.25) return '';
  // Vingt-deux centimètres de fond : ni commode ni buffet, des abattants à chaussures. Plus bas que 90 cm, c'est aussi bien une console.
  if (D >= 0.14 && D <= 0.27 && H >= 0.9 && W >= 0.45 && W <= 1.3) return 'meubleChaussures';
  if (H <= 1.05) {
    // Plus étroit, c'est aussi bien un petit placard à portes.
    if (chambre && W >= 0.75 && D >= 0.36) return W > 1.15 ? 'commodeLarge' : 'commode';
    // Moins profond, c'est une console. Et sans rien d'un salon autour, un meuble d'entrée.
    const sejour = usage === 'sejour' || (usage === 'autre' && (ya(CANAPE) || ya(ECRAN) || ya(TABLE)));
    if (sejour && !ya(LIT) && W > 1.15 && D >= 0.4) return 'buffet';
  }
  return 'rangement';
}

/**
 * LE NOM ET LE DESSIN DE CHAQUE MEUBLE, DÉCIDÉS ENSEMBLE ET UNE FOIS — voté par
 * les superviseurs (1/01/2027). Relus à chaque image, ils changeaient sous le
 * doigt : la télé retirée, le meuble TV redevenait un rangement. Ce qui est
 * déjà décidé, ou du catalogue, ne se relit jamais. Rend la même liste quand il
 * n'y a rien à décider.
 */
export function deciderLesMeubles<O extends ObjectData>(
  objets: O[],
  murs: WallSeg[],
  pieces: readonly (RoomShape & { kind?: RoomKind | null; niveau?: number })[],
): O[] {
  const aFaire = (o: O) => !o.modele && o.devine === undefined && (RANGEMENT.test(o.category) || TABLE.test(o.category) || SIEGE.test(o.category));
  if (!objets.some(aFaire)) return objets;
  // Un vieux relevé ne dit pas toujours la pièce d'un meuble : celle qui le contient, comme pour la maquette.
  const parId = new Map(pieces.map((p) => [p.id, p]));
  const contours = objets.every((o) => parId.has(o.roomId ?? '')) ? [] : roomParts(murs, [...pieces]).filter((p) => (p.surface?.pts.length ?? 0) >= 3);
  const chez = new Map(
    objets.map((o) => [o, parId.has(o.roomId ?? '') ? o.roomId : contours.find((p) => pointInPolygon({ x: o.transform[12], z: o.transform[14] }, p.surface!.pts))?.roomId]),
  );
  return objets.map((o) => {
    if (!aFaire(o)) return o;
    const piece = parId.get(chez.get(o) ?? '');
    const voisins = objets.filter((v) => chez.get(v) === chez.get(o));
    const [nom, kind] = [piece?.name ?? '', piece?.kind];
    const siens = murs.filter((w) => (w.niveau ?? 0) === (piece?.niveau ?? 0));
    return {
      ...o,
      devine: deviner(o, voisins, solDesMurs(siens.length > 0 ? siens : murs), {
        usage: roomUse(nom, kind),
        cuisine: estCuisine(nom, kind, voisins.some((v) => EQUIPEMENT_DE_CUISINE.test(v.category))),
        studio: /studio/i.test(nom),
      }),
    };
  });
}
