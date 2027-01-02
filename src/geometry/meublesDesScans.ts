/**
 * À QUEL SCAN EST CE MEUBLE, quand l'iPhone l'a rebaptisé en réunissant.
 *
 * Il relivre toutes les pièces à chaque scan, les refusées comprises, et peut
 * changer les noms. Trié par son seul nom, le lit d'une pièce refusée revenait
 * au plan, hors de toute pièce, alors qu'il attendait déjà à côté avec elle. On
 * se souvient donc de la nature, de la taille et de la place de chaque meuble,
 * dans le repère de l'iPhone. Ces boîtes ne quittent pas le téléphone.
 */
import type { ObjectData, ScanResult } from 'react-native-room-scan';
import { pointInPolygon } from './appearance';
import type { Pt } from './floorplan';

/** Un meuble tel que l'iPhone l'a livré : nature, taille, centre (m). */
export interface MeubleVu {
  quoi: string;
  l: number;
  p: number;
  h: number;
  x: number;
  y: number;
  z: number;
}
/** `refuses` : ceux des scans posés à côté ; `gardes` : ceux du plan. Absents : un plan d'avant cette mémoire. */
export interface MeublesConnus {
  refuses?: readonly MeubleVu[];
  gardes?: readonly MeubleVu[];
}

const mm = (x: number) => Math.round(x * 1000) / 1000;
export const meublesVus = (objets: readonly ObjectData[] | undefined): MeubleVu[] =>
  (objets ?? []).flatMap((o) => (o.transform
    ? [{ quoi: o.category, l: mm(o.width), p: mm(o.depth), h: mm(o.height), x: mm(o.transform[12]), y: mm(o.transform[13]), z: mm(o.transform[14]) }]
    : []));

/** Réuni, un meuble bouge de quelques centimètres ; au-delà, c'en est un autre (m). */
const PLACE = 0.35;
const proche = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.15, 0.25 * Math.max(a, b));
/** De combien ce meuble est à côté de cette boîte ; `null` : ce n'est pas lui. */
function ecart(o: ObjectData, m: MeubleVu): number | null {
  if (!o.transform || o.category !== m.quoi || !proche(o.height, m.h)) return null;
  // Rebaptisé, il peut aussi avoir échangé sa largeur et sa profondeur.
  if (!(proche(o.width, m.l) && proche(o.depth, m.p)) && !(proche(o.width, m.p) && proche(o.depth, m.l))) return null;
  const d = Math.hypot(o.transform[12] - m.x, o.transform[13] - m.y, o.transform[14] - m.z);
  return d <= PLACE ? d : null;
}

/** Chaque meuble à sa boîte, la plus proche d'abord, et jamais deux à la même : le jumeau d'à côté n'est pas pris pour lui. */
function apparier(objets: readonly ObjectData[], boites: readonly MeubleVu[]): Map<ObjectData, number> {
  const paires = objets.flatMap((o) => boites.flatMap((m, i) => {
    const d = ecart(o, m);
    return d === null ? [] : [{ o, i, d }];
  })).sort((a, b) => a.d - b.d);
  const [out, prises] = [new Map<ObjectData, number>(), new Set<number>()];
  for (const { o, i } of paires) {
    if (out.has(o) || prises.has(i)) continue;
    out.set(o, i);
    prises.add(i);
  }
  return out;
}

const dans = (o: ObjectData, tours: readonly Pt[][]) => !!o.transform && tours.some((c) => pointInPolygon({ x: o.transform[12], z: o.transform[14] }, c));

/**
 * LES MEUBLES DES SCANS REFUSÉS, à ne pas remettre au plan. Par leur nom s'ils
 * l'ont gardé ; sinon par leur boîte ; sinon, sans mémoire, parce qu'ils sont
 * dans une pièce refusée et dans aucune autre. Dans le doute, on garde.
 */
export function meublesRefuses(r: ScanResult, refuse: (lot: number) => boolean, tours: readonly Pt[][][], { refuses = [], gardes = [] }: MeublesConnus): Set<ObjectData> {
  const objets = r.objects ?? [];
  const lotDe = new Map((r.lots ?? []).flatMap((l, i) => l.map((id) => [id, i] as const)));
  const paires = apparier(objets, [...refuses, ...gardes]);
  const [dehors, dedans] = [tours.filter((_, i) => refuse(i)).flat(), tours.filter((_, i) => !refuse(i)).flat()];
  const partis = new Set(objets.filter((o) => {
    const lot = lotDe.get(o.id);
    if (lot !== undefined) return refuse(lot);
    const i = paires.get(o);
    if (i === undefined) return dans(o, dehors) && !dans(o, dedans);
    // Même si le dernier scan l'a revu : il attend déjà à côté, avec sa pièce.
    return i < refuses.length;
  }));
  /*
    LE MÊME MEUBLE, VU DES DEUX PIÈCES et fondu en un : il porte le nom ou la
    place de la pièce refusée, mais il est aussi du plan. Sans lui, le canapé du
    séjour partait avec la chambre.
  */
  const tenues = new Set(apparier(objets.filter((o) => !partis.has(o)), gardes).values());
  for (const o of apparier([...partis], gardes.filter((_, i) => !tenues.has(i))).keys()) partis.delete(o);
  return partis;
}

/** Les meubles du dernier scan, seul. `tour` : ses pièces ; `autres` : celles d'avant. */
export function meublesDuDernier(r: ScanResult, tour: readonly Pt[][], autres: readonly Pt[][], { refuses = [], gardes }: MeublesConnus): ObjectData[] {
  const objets = r.objects ?? [];
  const lots = r.lots ?? [];
  const [sien, tous] = [new Set(lots[lots.length - 1]), new Set(lots.flat())];
  const paires = apparier(objets, [...refuses, ...(gardes ?? [])]);
  return objets.filter((o) => {
    if (tous.has(o.id)) return sien.has(o.id);
    // Il est déjà au plan, ou à côté avec sa pièce.
    if (paires.has(o)) return false;
    // Sa pièce est restée ouverte : il n'est à personne d'autre, il est donc à elle.
    return dans(o, tour) || (!!gardes && !dans(o, autres));
  });
}
