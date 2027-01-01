/**
 * LA SALLE DE BAINS TELLE QU'ELLE EST POSÉE.
 *
 * D'un meuble vasque, RoomPlan rend deux boîtes : un rangement posé au sol, et
 * une cuve de vingt centimètres perchée dessus, au travers du plateau. Lues
 * l'une après l'autre, elles donnaient une commode sur pieds, à boutons, un
 * lavabo suspendu enfoncé dedans. C'est UN meuble : le rangement garde son
 * emprise et sa couleur, la cuve donne le bord, et l'écart entre les deux dit
 * si elle est moulée dans le plan ou posée dessus (`Vasque`).
 *
 * Rien ne s'invente : sans cuve vue au-dessus du rangement, rien ne change. La
 * cuisine passe avant (`rangerLaCuisine`), et garde ses éviers.
 */
import type { ObjectData } from 'react-native-room-scan';
import { rangerLaCuisine } from './cuisineRelevee';
import { solDesMurs, type WallSeg } from './floorplan';
import { reunirLesRangements } from './piecesDeVie';

/** L'écart, du plan au bord de la cuve (m) : « Vasque:0.05 » parmi les précisions du meuble. */
export const VASQUE = 'Vasque';

const RANGEMENT = /storage|cabinet/i;
const EN_CUISINE = /refrigerator|fridge|stove|cooktop|oven|dishwasher/i;
const SALLE_D_EAU = /toilet|bathtub|shower/i;

const dessous = (o: ObjectData) => o.transform[13] - o.height / 2;
const sommet = (o: ObjectData) => o.transform[13] + o.height / 2;
const memeEndroit = (a: ObjectData, b: ObjectData) => (a.roomId ?? '') === (b.roomId ?? '');

/** Le centre de `o` tombe-t-il dans l'emprise de `b` ? */
function dedans(b: ObjectData, o: ObjectData): boolean {
  const t = b.transform;
  const [lx, lz] = [Math.hypot(t[0], t[2]) || 1, Math.hypot(t[8], t[10]) || 1];
  const [dx, dz] = [o.transform[12] - t[12], o.transform[14] - t[14]];
  return Math.abs((dx * t[0] + dz * t[2]) / lx) < b.width / 2 && Math.abs((dx * t[8] + dz * t[10]) / lz) < b.depth / 2 + 0.05;
}

/** Une salle d'eau a un WC, une baignoire ou une douche ; à défaut, un meuble trop peu profond pour une cuisine. */
function enSalleDEau(b: ObjectData, objets: readonly ObjectData[]): boolean {
  const ici = objets.filter((o) => memeEndroit(o, b));
  if (ici.some((o) => EN_CUISINE.test(o.category))) return false;
  return ici.some((o) => SALLE_D_EAU.test(o.category)) || b.depth < 0.52;
}

export function rangerLaSalleDEau<O extends ObjectData>(objets: O[], walls: readonly WallSeg[]): O[] {
  if (!objets.some((o) => !o.modele && /sink/i.test(o.category) && o.height <= 0.45)) return objets;
  const sol = walls.length > 0 ? solDesMurs(walls as WallSeg[]) : Math.min(...objets.map(dessous));
  const pris = new Set<O>();
  const fait = new Map<O, O>();
  for (const b of objets) {
    if (b.modele || !RANGEMENT.test(b.category) || dessous(b) - sol > 0.5 || b.depth < 0.28) continue;
    const plan = sommet(b);
    if (plan - sol < 0.6 || plan - sol > 1.05 || !enSalleDEau(b, objets)) continue;
    const cuves = objets.filter(
      (o) => !pris.has(o) && !o.modele && /sink/i.test(o.category) && o.height <= 0.45 && memeEndroit(o, b)
        && sommet(o) - plan > -0.06 && sommet(o) - plan < 0.25 && dessous(o) < plan + 0.04 && dedans(b, o),
    );
    if (cuves.length === 0) continue;
    cuves.forEach((o) => pris.add(o));
    const bord = Math.max(plan, ...cuves.map(sommet));
    const t = [...b.transform];
    const h = bord - dessous(b);
    t[13] = dessous(b) + h / 2;
    fait.set(b, {
      ...b,
      id: cuves[0].id,
      category: 'sink',
      modele: cuves.length > 1 ? 'doubleVasque' : 'meubleVasque',
      height: h,
      transform: t,
      attributes: [`${VASQUE}:${(bord - plan).toFixed(2)}`],
    });
  }
  if (fait.size === 0) return objets;
  return objets.filter((o) => !pris.has(o)).map((o) => fait.get(o) ?? o);
}

/** Un relevé rangé : la cuisine en modules, le meuble vasque d'un seul tenant, l'armoire lue en deux boîtes (voir `piecesDeVie`). À passer AVANT `separerLeMobilier`. */
export const rangerLeReleve = <O extends ObjectData>(objets: O[], walls: WallSeg[]): O[] =>
  reunirLesRangements(rangerLaSalleDEau(rangerLaCuisine(objets, walls), walls));
