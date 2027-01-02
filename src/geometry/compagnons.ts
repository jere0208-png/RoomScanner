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
 * garde, tant qu'il le touche.
 */
interface Suivi { bain: string | null; geste: number }
const suivis = new WeakMap<ObjectData, Suivi>();

/**
 * LÀ OÙ LA PERSONNE L'AVAIT MIS, quand la place manque et qu'il a changé de côté : la
 * place revenue, il y retourne. Écrit SUR l'objet, donc enregistré avec le plan (vote 91).
 * Tout se lit depuis son bain, en mètres : le plan tourné, la douche copiée n'y changent
 * rien. `ici` dit la place où on l'a laissé : bougé à la main depuis, le souvenir ne vaut plus.
 */
type AvecSouvenir = ObjectData & { voulu?: { la: number[]; bain: number[]; ici: number[] } };
const dessousDe = (o: ObjectData) => o.transform[13] - o.height / 2;
const vuDe = (p: ObjectData, o: ObjectData): number[] => {
  const q = chez(p, centre(o));
  return [q.x, q.z, Math.cos(capDe(o) - capDe(p)), Math.sin(capDe(o) - capDe(p)), dessousDe(o) - dessousDe(p), o.width, o.depth, o.height];
};
const memesNombres = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1.5e-3);
const nombres = (l: unknown, n: number): l is number[] => Array.isArray(l) && l.length === n && l.every((v) => Number.isFinite(v));

/** Le souvenir de cet article, s'il vaut encore : sa place d'alors, et son bain tel qu'il était. */
export function saPlaceVoulue(o: ObjectData, p: ObjectData): { o: ObjectData; p: ObjectData } | null {
  const v = (o as AvecSouvenir).voulu;
  if (!v || !nombres(v.la, 8) || !nombres(v.bain, 3) || !nombres(v.ici, 8) || !memesNombres(v.ici, vuDe(p, o))) return null;
  const [x, z, cos, sin, haut, width, depth, height] = v.la;
  const bain = { ...p, width: v.bain[0], depth: v.bain[1], height: v.bain[2], transform: p.transform.map((w, i) => (i === 13 ? dessousDe(p) + v.bain[2] / 2 : w)) };
  const [c, s] = [Math.cos(capDe(p)), Math.sin(capDe(p))];
  const cap = capDe(p) + Math.atan2(sin, cos);
  const t = [...o.transform];
  [t[0], t[2], t[8], t[10]] = [Math.cos(cap), Math.sin(cap), -Math.sin(cap), Math.cos(cap)];
  [t[12], t[13], t[14]] = [p.transform[12] + x * c - z * s, dessousDe(p) + haut + height / 2, p.transform[14] + x * s + z * c];
  return { o: { ...o, width, depth, height, transform: t }, p: bain };
}
/** L'article assis en `ici`, avec ou sans souvenir de la place qu'on lui voulait. */
function souvenir(ici: ObjectData, q: ObjectData, de: { o: ObjectData; p: ObjectData } | null): ObjectData {
  const { voulu, ...nu } = ici as AvecSouvenir;
  if (!de) return voulu ? nu : ici;
  return { ...nu, voulu: { la: vuDe(de.p, de.o), bain: [de.p.width, de.p.depth, de.p.height], ici: vuDe(q, ici) } } as ObjectData;
}

/** Cette copie est à ce bain-là, même posée plus près d'un autre. */
export const tenirASonBain = (o: ObjectData, bain: ObjectData): void => void suivis.set(o, { bain: bain.id, geste: NaN });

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
function suite(o: ObjectData, p: ObjectData, q: ObjectData, autres: readonly ObjectData[], lieu: LieuDuBain): { objet: ObjectData; gene: number } {
  const de = saPlaceVoulue(o, p) ?? { o, p };
  // Les cotes et la place qu'on avait choisies, la couleur d'aujourd'hui.
  const base = { ...o, width: de.o.width, depth: de.o.depth, height: de.o.height, transform: de.o.transform };
  const refait = o.modele !== 'tapisBain' && changeDeBord(de.p, q);
  const voulue = refait ? null : suivreSonBain(base, de.p, q);
  const la = asseoir(voulue, voulue ?? aSaMesure(base, q), q, autres, lieu);
  const tenue = memePose(suivreSonBain(base, de.p, q), la.objet);
  return { ...la, objet: souvenir(la.objet, q, tenue ? null : de) };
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
    if (!bouge && !murs) {
      // Écarté faute de place : le meuble ou la porte qui le gênait est parti, il revient. Sinon, il ne bouge pas.
      if (moi !== o || !saPlaceVoulue(o, p)) continue;
      const { objet: revenu, gene } = suite(o, p, q, apres.filter((x) => x.id !== o.id), lieu);
      if (gene > 0 || (revenu as AvecSouvenir).voulu) continue;
      suivis.set(revenu, { bain: p.id, geste });
      neufs.set(o.id, revenu);
      continue;
    }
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
    const { voulu } = r.objet as AvecSouvenir;
    const assis = memePose(r.objet, moi) ? moi : { ...moi, width: r.objet.width, depth: r.objet.depth, height: r.objet.height, transform: r.objet.transform, roomId: r.objet.roomId };
    const objet = JSON.stringify((assis as AvecSouvenir).voulu) === JSON.stringify(voulu) ? assis : ({ ...souvenir(assis, q, null), ...(voulu ? { voulu } : {}) } as ObjectData);
    suivis.set(objet, { bain: q.id, geste });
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

/**
 * LA DOUCHE COPIÉE EMMÈNE LES SIENS (vote 90) : chacun du bon côté de SA copie, comme au
 * déplacement. Plus près d'un autre bain, rouvert demain il serait à lui : cette place ne
 * va pas. `sans` : ceux qui n'en ont trouvé aucune bonne.
 */
export function copierLesCompagnons(p: ObjectData, q: ObjectData, siens: readonly ObjectData[], objets: readonly ObjectData[], lieu: LieuDuBain, double: (o: ObjectData) => ObjectData): { poses: ObjectData[]; sans: ObjectData[] } {
  const poses: ObjectData[] = [];
  const sans: ObjectData[] = [];
  const aElle: LieuDuBain = { ...lieu, gene: (o, bain, autres) => lieu.gene(o, bain, autres) + (sonBain(o, [...objets.filter((x) => x.id !== q.id && estUnBain(x)), q])?.id === q.id ? 0 : 4) };
  for (const o of siens) {
    const r = suite(o, p, q, [...objets.filter((x) => x.id !== q.id), ...poses], aElle);
    if (r.gene >= A_DIRE) { sans.push(o); continue; }
    const copie = double(r.objet);
    tenirASonBain(copie, q);
    poses.push(copie);
  }
  return { poses, sans };
}

/** Du bord du lit au bord du chevet (m) : on y tend la main. */
const A_COTE = 0.35;
const estUnLit = (o: ObjectData) => /^bed$/i.test(o.category);
/** L'écart entre ce chevet et ce lit, s'il est à côté de lui. Au pied, ce n'est plus un chevet. */
function duLit(o: ObjectData, lit: ObjectData): number | null {
  if (o.roomId !== lit.roomId || Math.abs(dessousDe(o) - dessousDe(lit)) > 1) return null;
  const q = chez(lit, centre(o));
  const tour = capDe(o) - capDe(lit);
  const [c, s] = [Math.abs(Math.cos(tour)), Math.abs(Math.sin(tour))];
  const [dx, dz] = [Math.abs(q.x) - lit.width / 2 - (o.width * c + o.depth * s) / 2, Math.abs(q.z) - (lit.depth + o.width * s + o.depth * c) / 2];
  if (o.modele === 'teteLit') return Math.abs(Math.abs(q.z) - lit.depth / 2) < 0.15 && Math.abs(q.x) < lit.width / 4 && c > 0.95 ? Math.max(0, dz) : null;
  return modeleVu(o) === 'chevet' && dx > -0.1 && dx < A_COTE && dz < -0.05 ? Math.max(0, dx) : null;
}
/** SA TÊTE ET SES CHEVETS : posés contre lui, pas contre un autre lit plus près. */
export const autourDuLit = (lit: ObjectData, objets: readonly ObjectData[]): ObjectData[] =>
  !estUnLit(lit)
    ? []
    : objets.filter((o) => {
        const ici = o.id === lit.id || estUnLit(o) ? null : duLit(o, lit);
        return ici !== null && !objets.some((l) => l.id !== lit.id && estUnLit(l) && (duLit(o, l) ?? Infinity) < ici);
      });

/** Le même, renversé d'un côté à l'autre de ce meuble : le chevet de gauche passe à droite. */
export function enFace(o: ObjectData, p: ObjectData): ObjectData {
  const q = chez(p, centre(o));
  const [c, s] = [Math.cos(capDe(p)), Math.sin(capDe(p))];
  const cap = 2 * capDe(p) - capDe(o);
  const t = [...o.transform];
  [t[0], t[2], t[8], t[10]] = [Math.cos(cap), Math.sin(cap), -Math.sin(cap), Math.cos(cap)];
  [t[12], t[14]] = [p.transform[12] - q.x * c - q.z * s, p.transform[14] - q.x * s + q.z * c];
  return { ...o, transform: t };
}

/** De `a` à `b` le long du mur de cet article, mesuré depuis son milieu. */
const surSaLigne = (o: ObjectData, m: ObjectData): [number, number] => {
  const q = chez(o, centre(m));
  return [q.x - m.width / 2, q.x + m.width / 2];
};
const raccourcie = (o: ObjectData, [a, b]: [number, number]): ObjectData => {
  const k = (a + b) / 2;
  return { ...o, width: b - a, transform: o.transform.map((v, i) => (i === 12 ? v + k * o.transform[0] : i === 14 ? v + k * o.transform[2] : v)) };
};
/**
 * LA CRÉDENCE DE CE PLAN DE CUISINE : au mur, derrière lui, au ras de son dessus. Plus
 * longue que les meubles choisis, elle est à toute la rangée : ils n'en emportent que
 * leur bout.
 */
export function saCredence(meubles: readonly ObjectData[], objets: readonly ObjectData[]): ObjectData[] {
  return objets.filter((o) => o.modele === 'credence').flatMap((o) => {
    const dessous = meubles.filter((m) => {
      const q = chez(o, centre(m));
      const ecart = dessousDe(o) - dessousDe(m) - m.height;
      return m.roomId === o.roomId && m.height > 0.7 && Math.cos(capDe(m) - capDe(o)) > 0.99 && ecart > -0.12 && ecart < 0.3 &&
        Math.abs(q.z + m.depth / 2 - o.depth / 2) < 0.1 && Math.abs(q.x) < (o.width + m.width) / 2 - 0.1;
    });
    if (dessous.length === 0) return [];
    const bouts = dessous.map((m) => surSaLigne(o, m));
    const [a, b] = [Math.max(-o.width / 2, Math.min(...bouts.map((l) => l[0]))), Math.min(o.width / 2, Math.max(...bouts.map((l) => l[1])))];
    return [o.width - (b - a) < 0.05 ? o : raccourcie(o, [a, b])];
  });
}
/** Ce qui lui manque là où une crédence court déjà : `null`, le mur est couvert. */
export function credenceQuiManque(o: ObjectData, objets: readonly ObjectData[]): ObjectData | null {
  let [a, b] = [-o.width / 2, o.width / 2];
  for (const c of objets) {
    const q = c.modele === 'credence' && Math.cos(capDe(c) - capDe(o)) > 0.99 ? chez(o, centre(c)) : null;
    if (!q || Math.abs(q.z) > 0.1 || Math.abs(c.transform[13] - o.transform[13]) > 0.3) continue;
    const [de, a2] = surSaLigne(o, c);
    if (de <= a + 0.01) a = Math.max(a, a2);
    else if (a2 >= b - 0.01) b = Math.min(b, de);
  }
  return b - a < 0.05 ? null : b - a > o.width - 0.01 ? o : raccourcie(o, [a, b]);
}
