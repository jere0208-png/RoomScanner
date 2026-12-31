/**
 * LES PASSAGES DE L'IPHONE, MIS DE CÔTÉ PUIS REPRIS.
 *
 * L'iPhone ne tient en main que les passages d'UN relevé : c'est à eux que la
 * pièce suivante se raccorde. Refaire un étage, « Annuler », « Rétablir » : le
 * plan change de relevé, les passages changent avec lui. Chaque relevé qui
 * attend porte un numéro ; c'est ici qu'on le donne, qu'on le reprend, et
 * qu'on l'oublie quand plus personne n'y tient.
 */
import { RoomScan } from 'react-native-room-scan';

// Muets sur un binaire d'avant : rien n'est gardé, et `reprendreDeCote` le dit.
const iphone = () =>
  (RoomScan ?? {}) as {
    mettreDeCote?: (jeton: number) => boolean | void;
    reprendreDeCote?: (jeton: number) => void;
    garderDeCote?: (jetons: number[]) => void;
  };

/** Un logement entier pèse quelques mégaoctets : au-delà, le plus ancien s'oublie. */
const RELEVES_GARDES = 4;
let dernierJeton = 0;
let gardes: number[] = [];

type Tenus = () => (number | undefined)[];
const surs: Tenus[] = [];
const historique: Tenus[] = [];
/**
 * Qui tient à quels numéros. `dAbord` : le relevé qu'on refait, ou celui qui
 * attend qu'on choisisse ; il ne cède jamais sa place à l'historique.
 */
export function tenirDesPassages(tenus: Tenus, dAbord = false): void {
  (dAbord ? surs : historique).push(tenus);
}

/** Les passages du plan ouvert attendent. Rend leur numéro. */
export function mettreDeCote(): number {
  const jeton = ++dernierJeton;
  const { mettreDeCote: ranger } = iphone();
  if (ranger && ranger(jeton) !== false) gardes.push(jeton);
  return jeton;
}

/** L'iPhone les reprend en main. `false` : il ne les a plus. */
export function reprendreDeCote(jeton: number): boolean {
  if (!gardes.includes(jeton)) return false;
  gardes = gardes.filter((j) => j !== jeton);
  iphone().reprendreDeCote?.(jeton);
  return true;
}

/** Oublie ce que plus personne ne tient, et ce qui dépasse la mémoire permise. */
export function trierDeCote(): void {
  if (gardes.length === 0) return;
  const lire = (l: Tenus[]) => new Set(l.flatMap((f) => f()));
  const [aGarder, enPlus] = [lire(surs), lire(historique)];
  const dAbord = gardes.filter((j) => aGarder.has(j));
  const place = Math.max(0, RELEVES_GARDES - dAbord.length);
  const autres = gardes.filter((j) => !aGarder.has(j) && enPlus.has(j));
  const restent = [...dAbord, ...autres.slice(autres.length - Math.min(place, autres.length))].sort((a, b) => a - b);
  if (restent.length === gardes.length) return;
  gardes = restent;
  iphone().garderDeCote?.(restent);
}
