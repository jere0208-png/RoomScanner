/**
 * CE QUI VA AVEC UN AUTRE MEUBLE, sans être posé dessus.
 *
 * LE TAPIS DE BAIN, LE RIDEAU, LA PAROI SUIVENT LEUR DOUCHE ou leur baignoire :
 * comme la lampe sur son chevet (`posesSurMeubles`) et les chaises d'une table
 * (`tablee`), personne ne le déclare. Ce qui la touche par-devant est à elle.
 *
 * LA TÊTE DE LIT ET LA CRÉDENCE S'HABILLENT : choisies là où il y a un lit, une
 * cuisine, elles deviennent les leurs. À leur largeur, elles bougent, se copient
 * et s'annulent avec eux ; il n'y a rien à aligner.
 */
import type { ObjectData } from 'react-native-room-scan';
import { catalogItem, type CatalogItem } from './catalogue';
import type { Pt } from './floorplan';
import { modeleVu } from './furniture';
import { TETE_D_OFFICE } from './modelesFinitions3d';
import { precision } from './precisions';
import { aUneCredence, porteUneTete } from './reglagesDuMeuble';

const SUIT = /^(tapisBain|rideauDouche|paroiDouche)$/;
/** Va avec une douche ou une baignoire : rideau, paroi, tapis. */
export const suitUnBain = (o: Pick<ObjectData, 'modele'>): boolean => SUIT.test(o.modele ?? '');
/** Une douche, une baignoire : du catalogue, ou relevée. */
export const estUnBain = (o: Pick<ObjectData, 'category' | 'modele'>): boolean => /^(bathtub|shower)$/i.test(o.category) && !SUIT.test(o.modele ?? '');
/** La douche a déjà ses vitres : un rideau, une paroi de plus n'y vont qu'à défaut d'une autre. */
export const dejaFerme = (cle: string | undefined): boolean => /^(douche|doucheAngle|doucheItalienne|baignoireDouche)$/.test(cle ?? '');
/** Assez près pour être à elle (m). */
const TOUCHE = 0.16;

const capDe = (o: ObjectData) => Math.atan2(o.transform[2], o.transform[0]);
const chez = (p: ObjectData, q: Pt): Pt => {
  const [c, s] = [Math.cos(capDe(p)), Math.sin(capDe(p))];
  const [x, z] = [q.x - p.transform[12], q.z - p.transform[14]];
  return { x: x * c + z * s, z: z * c - x * s };
};
const centre = (o: ObjectData): Pt => ({ x: o.transform[12], z: o.transform[14] });

/** La douche ou la baignoire de ce tapis, de ce rideau, s'il en touche une. */
export function sonBain(o: ObjectData, objets: readonly ObjectData[]): ObjectData | null {
  if (!SUIT.test(o.modele ?? '')) return null;
  let mieux: { p: ObjectData; d: number } | null = null;
  for (const p of objets) {
    if (p.id === o.id || !estUnBain(p) || Math.abs(p.transform[13] - p.height / 2 - o.transform[13] + o.height / 2) > 1) continue;
    const q = chez(p, centre(o));
    // L'écart entre les deux emprises, l'objet droit ou en travers.
    const tour = capDe(o) - capDe(p);
    const [c, s] = [Math.abs(Math.cos(tour)), Math.abs(Math.sin(tour))];
    const d = Math.max(Math.abs(q.x) - p.width / 2 - (o.width * c + o.depth * s) / 2, Math.abs(q.z) - p.depth / 2 - (o.width * s + o.depth * c) / 2);
    // De côté, son milieu reste devant elle : le tapis du lavabo voisin n'est pas à la baignoire.
    if (d > TOUCHE || (Math.abs(q.x) > p.width / 2 && Math.abs(q.z) > p.depth / 2)) continue;
    if (!mieux || d < mieux.d) mieux = { p, d };
  }
  return mieux?.p ?? null;
}

/** Tout un côté du bain ; une paroi ne se fait pas plus large. */
const duLong = (o: ObjectData, cote: number) => (o.modele === 'paroiDouche' ? Math.min(1.4, cote) : cote);
const borne = (v: number, max: number) => Math.max(-max, Math.min(max, v));

/** Là où son bain l'emmène : d'un bloc, du même côté, à la même distance de ses bords. */
export function suivreSonBain(o: ObjectData, avant: ObjectData, apres: ObjectData): ObjectData {
  const q = chez(avant, centre(o));
  // Agrandi, il pousse ce qui est devant lui ; ce qui le longe garde sa part de la largeur.
  const bord = (v: number, a: number, b: number) => (Math.abs(v) > a / 2 - 0.06 ? v + (Math.sign(v) * (b - a)) / 2 : (v * b) / a);
  const [x, z] = [bord(q.x, avant.width, apres.width), bord(q.z, avant.depth, apres.depth)];
  const tour = capDe(apres) - capDe(avant);
  const cap = capDe(o) + tour;
  const [c, s] = [Math.cos(capDe(apres)), Math.sin(capDe(apres))];
  const t = [...o.transform];
  [t[0], t[2], t[8], t[10]] = [Math.cos(cap), Math.sin(cap), -Math.sin(cap), Math.cos(cap)];
  t[12] = apres.transform[12] + x * c - z * s;
  t[14] = apres.transform[14] + x * s + z * c;
  // Le sol a changé (un autre étage), ou le bord de la baignoire où tient sa paroi.
  const dessous = (m: ObjectData) => m.transform[13] - m.height / 2;
  const surLeBord = dessous(o) - dessous(avant) > 0.2;
  t[13] += dessous(apres) - dessous(avant) + (surLeBord ? apres.height - avant.height : 0);
  // À sa largeur, le rideau y reste, sur le côté aussi ; plus large que son bain, il s'y réduit.
  const travers = Math.abs(Math.cos(capDe(o) - capDe(avant))) < 0.1;
  const droit = Math.abs(Math.sin(capDe(o) - capDe(avant))) < 0.1;
  const [a, b] = travers ? [avant.depth, apres.depth] : [avant.width, apres.width];
  let width = o.width;
  if (o.modele !== 'tapisBain' && (travers || droit) && Math.abs(a - b) > 1e-6) {
    const entier = Math.abs(o.width - duLong(o, a)) < 0.02;
    width = entier ? duLong(o, b) : Math.min(o.width, b);
    // Là où il tenait un bout de son bord, il le tient encore.
    const vu = travers ? z : x;
    const de = borne(entier ? Math.sign(vu) * (b - width) : vu, (b - width) / 2) - vu;
    t[12] += travers ? -de * s : de * c;
    t[14] += travers ? de * c : de * s;
  }
  return { ...o, width, transform: t, roomId: apres.roomId };
}

/**
 * À QUI EST CET ARTICLE, tant que personne n'y touche. Une deuxième baignoire posée
 * ou passée par-dessus un tapis le prenait à la première : le premier bain vu le
 * garde, tant qu'il le touche. `de` : là où la personne l'avait mis, quand un mur l'a
 * fait changer de côté ; la place revenue, il y retourne.
 */
interface Suivi { bain: string | null; geste: number; de?: { o: ObjectData; p: ObjectData } }
const suivis = new WeakMap<ObjectData, Suivi>();

/** Son bain, retenu d'un geste à l'autre. `geste` : sans bain, il n'en prend pas un au milieu d'un geste ; sans lui, on regarde sans rien retenir. */
export function bainDe(o: ObjectData, objets: readonly ObjectData[], geste?: number): ObjectData | null {
  if (!SUIT.test(o.modele ?? '')) return null;
  const s = suivis.get(o);
  if (s?.bain) {
    const p = objets.find((x) => x.id === s.bain);
    if (p && sonBain(o, [p])) return p;
  }
  if (s && s.bain === null && s.geste === geste) return null;
  const p = sonBain(o, objets);
  if (geste !== undefined) suivis.set(o, { bain: p?.id ?? null, geste });
  return p;
}

/** Ce qui suit ce bain. */
export const sesCompagnons = (p: ObjectData, objets: readonly ObjectData[], geste?: number): ObjectData[] =>
  estUnBain(p) ? objets.filter((o) => bainDe(o, objets, geste)?.id === p.id) : [];

/** La pièce où l'on assoit : ce qui cloche à une place (0 : rien), et la même place ramenée entre les murs. */
export interface LieuDuBain {
  gene: (o: ObjectData, bain: ObjectData, autres: readonly ObjectData[]) => number;
  rentrer: (o: ObjectData, bain: ObjectData) => ObjectData;
}
/** À partir de là, la place n'est pas bonne. */
export const MAL_MIS = 0.5;
/** Et de là, on le dit : un tapis passé sous un meuble ne se voit plus. */
export const A_DIRE = 0.25;

/**
 * LE TAPIS QU'ON NE VOIT PLUS : couvert à plus du tiers. L'app demande de le
 * glisser ailleurs ; le plan le montre donc par-dessus, et le doigt l'attrape.
 */
export function tapisCaches(objets: readonly ObjectData[]): Set<string> {
  const caches = new Set<string>();
  for (const o of objets) {
    if (o.modele !== 'tapisBain') continue;
    const bas = o.transform[13] - o.height / 2;
    const dessus = objets.filter((x) => x.id !== o.id && !SUIT.test(x.modele ?? '') && x.height > 0.05 && Math.abs(x.transform[13] - x.height / 2 - bas) < 0.6);
    let n = 0;
    for (let i = 0; i < 8; i++)
      for (let k = 0; k < 8; k++) {
        const [u, v] = [((i + 0.5) / 8 - 0.5) * o.width, ((k + 0.5) / 8 - 0.5) * o.depth];
        const [c, s] = [Math.cos(capDe(o)), Math.sin(capDe(o))];
        const p = { x: o.transform[12] + u * c - v * s, z: o.transform[14] + u * s + v * c };
        if (dessus.some((x) => { const q = chez(x, p); return Math.abs(q.x) < x.width / 2 && Math.abs(q.z) < x.depth / 2; })) n++;
      }
    if (n > 24) caches.add(o.id);
  }
  return caches;
}

/** Ses cotes devant ce bain : au catalogue, le rideau fait sa largeur, la paroi tient sur son bord. */
function aSaMesure(o: ObjectData, p: ObjectData): ObjectData {
  const item = o.modele === 'tapisBain' ? undefined : catalogItem(o.modele ?? '');
  if (!item) return o;
  const t = aLaTailleDuBain(item, [p]);
  const transform = [...o.transform];
  transform[13] = p.transform[13] - p.height / 2 + (t.base ?? 0) + t.h / 2;
  return { ...o, width: t.w, height: t.h, transform };
}

/** Autour de ce bain, d'un côté puis de l'autre : devant d'abord, le dos en dernier. */
function autour(o: ObjectData, p: ObjectData): ObjectData[] {
  const tapis = o.modele === 'tapisBain';
  const dessous = (m: ObjectData) => m.transform[13] - m.height / 2;
  const surLeBord = !tapis && dessous(o) - dessous(p) > 0.2;
  const ecart = surLeBord ? -o.depth - 0.01 : tapis ? 0.03 : 0.005;
  const entier = [p.width, p.depth].some((v) => Math.abs(o.width - duLong(o, v)) < 0.02);
  const out: ObjectData[] = [];
  // Le quart de tour du côté, la longueur de ce côté, et la distance du milieu.
  for (const [quart, long, loin] of surLeBord ? [[0, p.width, p.depth]] : [[0, p.width, p.depth], [1, p.depth, p.width], [3, p.depth, p.width], [2, p.width, p.depth]]) {
    const width = tapis ? o.width : entier ? duLong(o, long) : Math.min(o.width, long);
    const libre = (long - width) / 2;
    const cap = capDe(p) + (quart * Math.PI) / 2;
    const [c, s] = [Math.cos(cap), Math.sin(cap)];
    for (const x of Math.abs(libre) < 0.01 ? [0] : tapis ? [0, -Math.abs(libre), Math.abs(libre)] : [-libre, libre, 0]) {
      const z = -(loin / 2 + o.depth / 2 + ecart);
      // Sur le bord, à droite, elle tourne son montant vers son mur.
      const tour = surLeBord && x > 0 ? cap + Math.PI : cap;
      const t = [...o.transform];
      [t[0], t[2], t[8], t[10]] = [Math.cos(tour), Math.sin(tour), -Math.sin(tour), Math.cos(tour)];
      t[12] = p.transform[12] + x * c - z * s;
      t[14] = p.transform[14] + x * s + z * c;
      out.push({ ...o, width, transform: t, roomId: p.roomId });
    }
  }
  return out;
}

/** La moins mauvaise place autour de ce bain, `voulue` d'abord. Toutes le touchent : il reste à lui. */
function asseoir(voulue: ObjectData | null, o: ObjectData, p: ObjectData, autres: readonly ObjectData[], lieu: LieuDuBain): { objet: ObjectData; gene: number } {
  let mieux = { objet: voulue ?? o, gene: Infinity };
  const essayer = (objet: ObjectData) => {
    const gene = lieu.gene(objet, p, autres);
    if (gene < mieux.gene) mieux = { objet, gene };
    return gene === 0;
  };
  if (voulue && sonBain(voulue, [p]) && essayer(voulue)) return mieux;
  const places = autour(o, p);
  if (places.some(essayer)) return mieux;
  // Rien ne va tel quel : chacune de ces places, ramenée hors des murs.
  for (const c of voulue ? [voulue, ...places] : places) {
    const r = lieu.rentrer(c, p);
    if (sonBain(r, [p]) && essayer(r)) break;
  }
  return mieux;
}

/** Choisi pour ce bain, à l'appui ou lâché dessus : à ses cotes, du bon côté. `null` : pas de place pour lui là. */
export function poserSurSonBain(neuf: ObjectData, p: ObjectData, autres: readonly ObjectData[], lieu: LieuDuBain): ObjectData | null {
  const la = asseoir(null, aSaMesure(neuf, p), p, autres, lieu);
  return la.gene < MAL_MIS ? la.objet : null;
}

/**
 * LE BAIN QUI ATTEND CET ARTICLE : sans vitres, sans le sien déjà, le plus près. `vise` :
 * lâché au doigt, seulement celui qu'on vise. `null` : aucun, il va où vont les autres.
 */
export function bainQuiAttend(cle: string, duLieu: readonly ObjectData[], pres: Pt, vise: boolean): ObjectData | null {
  if (!SUIT.test(cle)) return null;
  const choix = duLieu
    .filter(estUnBain)
    .map((p) => {
      const q = chez(p, pres);
      const dehors = Math.max(Math.abs(q.x) - p.width / 2, Math.abs(q.z) - p.depth / 2);
      return { p, dehors, loin: Math.hypot(q.x, q.z), pris: sesCompagnons(p, duLieu).some((o) => o.modele === cle), ferme: cle !== 'tapisBain' && dejaFerme(p.modele) };
    })
    .filter((c) => (vise ? c.dehors < 0.3 : !(c.pris && cle === 'tapisBain')))
    .sort((a, b) => (vise ? 0 : Number(a.pris) - Number(b.pris) || Number(a.ferme) - Number(b.ferme)) || a.loin - b.loin);
  return choix[0]?.p ?? null;
}

const memePose = (a: ObjectData, b: ObjectData): boolean =>
  a === b || (a.transform.every((v, i) => Math.abs(v - b.transform[i]) < 1e-6) && [a.width - b.width, a.depth - b.depth, a.height - b.height].every((v) => Math.abs(v) < 1e-6) && a.roomId === b.roomId);
/** Une baignoire devenue douche, ou l'inverse : la paroi change de taille et de bord. */
const changeDeBord = (a: ObjectData, b: ObjectData) => a.height < 0.9 !== b.height < 0.9;

/** Où ce compagnon va quand son bain passe de `p` à `q`. */
function suite(o: ObjectData, p: ObjectData, q: ObjectData, autres: readonly ObjectData[], lieu: LieuDuBain): { objet: ObjectData; gene: number; de: { o: ObjectData; p: ObjectData } } {
  const de = suivis.get(o)?.de ?? { o, p };
  // Les cotes et la place qu'on avait choisies, la couleur d'aujourd'hui.
  const base = { ...o, width: de.o.width, depth: de.o.depth, height: de.o.height, transform: de.o.transform };
  const refait = o.modele !== 'tapisBain' && changeDeBord(de.p, q);
  const voulue = refait ? null : suivreSonBain(base, de.p, q);
  return { ...asseoir(voulue, voulue ?? aSaMesure(base, q), q, autres, lieu), de };
}

/** SOUS LE DOIGT, ce que le lâcher écrira : chacun du bon côté, hors des murs. */
export function compagnonsAvec(p: ObjectData, q: ObjectData, siens: readonly ObjectData[], autres: readonly ObjectData[], lieu: LieuDuBain): ObjectData[] {
  return siens.reduce<ObjectData[]>((deja, o) => [...deja, suite(o, p, q, [...autres, ...deja], lieu).objet], []);
}

/**
 * LE BAIN A BOUGÉ, ce qui va avec le suit, dans la même écriture : un seul
 * « Annuler ». Il garde son côté ; si un mur, une porte ou un meuble le prend, il
 * passe à un autre. Le bain retiré, il part avec lui. `murs` : c'est la pièce qui a
 * changé, tous se revoient. Rend `objects` tel quel si rien ne suit.
 */
export function emmenerLesCompagnons(avant: readonly ObjectData[], apres: ObjectData[], lieu: LieuDuBain, geste: number, murs = false): { objects: ObjectData[]; malMis: ObjectData[]; partis: ObjectData[] } {
  const rien = { objects: apres, malMis: [], partis: [] };
  const suivent = avant.filter((o) => SUIT.test(o.modele ?? ''));
  if (suivent.length === 0) return rien;
  const la = new Map(apres.map((o) => [o.id, o]));
  const neufs = new Map<string, ObjectData | null>();
  const malMis: ObjectData[] = [];
  const partis: ObjectData[] = [];
  /** Les autres, tels qu'ils sont déjà assis ; ceux qui attendent leur tour ne gênent pas. */
  const attend = new Set<string>();
  const aFaire: { o: ObjectData; moi: ObjectData; p: ObjectData; q: ObjectData }[] = [];
  for (const o of suivent) {
    const p = bainDe(o, avant, geste);
    const moi = la.get(o.id);
    if (!p || !moi) continue;
    const q = la.get(p.id);
    if (!q || !estUnBain(q)) {
      // Un autre bain l'a remplacé sous un autre nom (un relevé refait) : il reste.
      if (moi !== o || sonBain(o, apres.filter((x) => !avant.some((y) => y.id === x.id)))) continue;
      neufs.set(o.id, null);
      partis.push(o);
      continue;
    }
    const bouge = !memePose(p, q);
    if (!bouge && !murs) continue;
    // Le geste l'a déjà mené avec son bain : il est à sa place.
    if (!murs && moi !== o && memePose({ ...suivreSonBain(o, p, q), roomId: moi.roomId }, moi)) {
      suivis.set(moi, { ...suivis.get(o)!, bain: p.id });
      if (lieu.gene(moi, q, []) === 0) continue;
    }
    attend.add(o.id);
    aFaire.push({ o, moi, p, q });
  }
  for (const { o, moi, p, q } of aFaire) {
    attend.delete(o.id);
    const autres = apres.filter((x) => x.id !== o.id && !attend.has(x.id)).map((x) => neufs.get(x.id) ?? x);
    const r = suite(o, p, q, autres, lieu);
    const objet = memePose(r.objet, moi) ? moi : { ...moi, width: r.objet.width, depth: r.objet.depth, height: r.objet.height, transform: r.objet.transform, roomId: r.objet.roomId };
    const voulue = suivreSonBain({ ...o, width: r.de.o.width, depth: r.de.o.depth, height: r.de.o.height, transform: r.de.o.transform }, r.de.p, q);
    suivis.set(objet, { bain: q.id, geste, ...(memePose(voulue, objet) ? {} : { de: r.de }) });
    if (r.gene >= A_DIRE) malMis.push(objet);
    if (objet !== moi) neufs.set(o.id, objet);
  }
  return { objects: neufs.size === 0 ? apres : apres.flatMap((o) => (neufs.has(o.id) ? neufs.get(o.id) ?? [] : o)), malMis, partis };
}

/**
 * À LA TAILLE DE CE QUI L'ATTEND : le rideau prend la largeur de la baignoire, la
 * paroi se pose sur son bord.
 */
export function aLaTailleDuBain(item: CatalogItem, bains: readonly ObjectData[]): CatalogItem {
  const p = bains[0];
  if (!p || !/^(rideauDouche|paroiDouche)$/.test(item.key)) return item;
  if (item.key === 'rideauDouche') return { ...item, w: Math.max(0.6, Math.min(2.4, p.width)) };
  // Basse, c'est une baignoire : la paroi tient sur son bord, du côté du robinet.
  return p.height < 0.9 ? { ...item, w: Math.min(0.8, p.width), h: 1.4, base: p.height } : { ...item, w: Math.min(1.4, p.width) };
}

/**
 * CHOISIE POUR CE LIT, POUR CETTE CUISINE : qui s'habille, de quoi. `vise` : lâchée au
 * doigt, seulement sur ce qu'on vise. Celui qui n'en a pas encore passe devant.
 * `null` : rien à habiller ici, elle se pose au mur comme un objet.
 */
export function aHabiller(cle: string, duLieu: readonly ObjectData[], pres: Pt, vise: boolean): { id: string; cle: 'Tete' | 'Credence'; valeur: string | null } | null {
  const quoi = cle === 'teteLit' ? ('Tete' as const) : cle === 'credence' ? ('Credence' as const) : null;
  if (!quoi) return null;
  const choix = duLieu
    .filter((o) => (quoi === 'Tete' ? porteUneTete({ ...o, modele: modeleVu(o) }) : aUneCredence(o)))
    .map((o) => {
      const q = chez(o, pres);
      const a = precision(o.attributes, quoi);
      // « Sans » crédence : il l'attend encore.
      return { o, a: a !== 'sans' && a, loin: Math.hypot(q.x, q.z), dessus: Math.abs(q.x) < o.width / 2 + 0.3 && Math.abs(q.z) < o.depth / 2 + 0.3 };
    })
    .filter((c) => !vise || c.dessus)
    .sort((p, q) => Number(!!p.a) - Number(!!q.a) || p.loin - q.loin);
  const c = choix[0];
  return c ? { id: c.o.id, cle: quoi, valeur: c.a ? null : quoi === 'Tete' ? TETE_D_OFFICE : 'carreaux' } : null;
}
