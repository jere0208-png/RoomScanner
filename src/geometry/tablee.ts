/**
 * LA TABLÉE — une table qu'on bouge emmène les chaises rangées autour d'elle.
 *
 * Accord du patron sur la fiche du meuble : « avec les chaises qui suivent
 * leur table ». Déplacer une table à manger, c'était un geste pour elle et un
 * par chaise ; et la table partie, les chaises gardaient la forme du vide.
 *
 * PERSONNE NE LES DÉCLARE : « autour » se devine. Une chaise est à une table
 * si elle est glissée dessous, ou près de son bord et tournée vers elle — et à
 * la plus proche quand il y en a deux. Celle qu'on a vraiment écartée ne suit
 * plus, sans rien avoir à défaire.
 */
import type { ObjectData } from 'react-native-room-scan';
import { estVerrouille } from './alignement';
import { castToWall, facesDesMurs, glisseDessous, roomOf, type DemiFaces, type Pt, type WallSeg } from './floorplan';
import { seGenent } from './niche';
import { poserLibre } from './poser';

/** Du bord de la chaise au bord de la table (m) : un peu tirée, on vient de se lever. Plus loin, on l'a rangée ailleurs. */
const TIREE = 0.35;
/** « Tournée vers elle » : à un huitième de tour près. */
const VERS_ELLE = Math.SQRT1_2 - 1e-6;
/** Ce qu'elle doit mordre sous le plateau pour être « dessous » : au ras du bord, elle est seulement à côté. */
const MORD = 0.05;

/** La table au départ d'un geste, et ses chaises. */
export interface Tablee {
  table: ObjectData;
  chaises: ObjectData[];
}

const centreDe = (o: ObjectData): Pt => ({ x: o.transform[12], z: o.transform[14] });
const capDe = (o: ObjectData) => Math.atan2(o.transform[2], o.transform[0]);

/** Un point dans le repère de la table : son centre à zéro, sa largeur en x. */
function chezElle(p: Pt, table: ObjectData): Pt {
  const c = centreDe(table);
  const [cos, sin] = [Math.cos(capDe(table)), Math.sin(capDe(table))];
  const [dx, dz] = [p.x - c.x, p.z - c.z];
  return { x: dx * cos + dz * sin, z: -dx * sin + dz * cos };
}

/** L'îlot est un « rangement » pour le relevé ; on s'y assoit comme à une table. */
const estIlot = (o: ObjectData) => /^ilot/.test(o.modele ?? '');
const sAssoitA = (chaise: ObjectData, table: ObjectData) =>
  chaise.category === 'chair' && glisseDessous(chaise, estIlot(table) ? { ...table, category: 'table' } : table);

/** À quelle distance du bord elle est, si elle est autour de cette table. Null sinon. */
function autourDe(chaise: ObjectData, table: ObjectData): number | null {
  if (chaise.id === table.id || !sAssoitA(chaise, table) || roomOf(chaise) !== roomOf(table)) return null;
  const p = chezElle(centreDe(chaise), table);
  // Du centre de la chaise au point du plateau le plus proche.
  const v = {
    x: Math.max(-table.width / 2, Math.min(table.width / 2, p.x)) - p.x,
    z: Math.max(-table.depth / 2, Math.min(table.depth / 2, p.z)) - p.z,
  };
  const loin = Math.hypot(v.x, v.z);
  if (loin < Math.min(chaise.width, chaise.depth) / 2 - MORD) return loin;
  if (loin - chaise.depth / 2 > TIREE) return null;
  // Un tabouret n'a pas de dos : il ne tourne le dos à personne.
  if (chaise.modele === 'tabouret') return loin;
  // L'avant d'un meuble est son côté −z (voir `sieges`), lu dans le repère de la table.
  const cap = capDe(chaise) - capDe(table);
  return (v.x * Math.sin(cap) - v.z * Math.cos(cap)) / loin >= VERS_ELLE ? loin : null;
}

/** Les chaises rangées autour de cette table : pas celles d'une autre, plus proche ; pas celles qu'on a verrouillées. */
export function siegesDeLaTable(table: ObjectData, objets: readonly ObjectData[]): ObjectData[] {
  return objets.filter((o) => {
    const ici = estVerrouille(o) ? null : autourDe(o, table);
    if (ici === null) return false;
    return !objets.some((t) => {
      const la = t.id === table.id ? null : autourDe(o, t);
      return la !== null && la < ici;
    });
  });
}

/** La table et ses chaises, lues UNE FOIS au début du geste. Null si rien ne la suit. */
export function tableeDe(table: ObjectData | undefined, objets: readonly ObjectData[]): Tablee | null {
  if (!table) return null;
  const chaises = siegesDeLaTable(table, objets);
  return chaises.length > 0 ? { table, chaises } : null;
}

/**
 * LES CHAISES LÀ OÙ LA TABLE LES EMMÈNE — les mêmes écarts, le même tour.
 *
 * LE MUR ARRÊTE LA CHAISE, PAS LE GESTE. Celle qui buterait se pousse comme on
 * la pousse chez soi : sous la table, ou le long d'elle si c'est plus court,
 * juste assez pour tenir. On part toujours des places du départ : le mur
 * s'éloigne, l'écart revient.
 *
 * `objets` (au lâcher) : un meuble l'arrête aussi, sauf s'il la touchait déjà.
 */
export function emmenerLesChaises(
  { table, chaises }: Tablee,
  arrivee: ObjectData,
  murs: WallSeg[],
  faces: Map<string, DemiFaces> = facesDesMurs(murs),
  objets: readonly ObjectData[] = [],
): ObjectData[] {
  const de = centreDe(table);
  const vers = centreDe(arrivee);
  const tour = capDe(arrivee) - capDe(table);
  const [cos, sin] = [Math.cos(tour), Math.sin(tour)];
  if (Math.hypot(vers.x - de.x, vers.z - de.z) < 1e-6 && Math.abs(sin) < 1e-6 && cos > 0) return chaises;
  const deLaTablee = new Set([table.id, ...chaises.map((c) => c.id)]);
  const cap = capDe(arrivee);
  const long = { x: Math.cos(cap), z: Math.sin(cap) };
  const travers = { x: -long.z, z: long.x };

  return chaises.map((chaise) => {
    const c = centreDe(chaise);
    const [dx, dz] = [c.x - de.x, c.z - de.z];
    const visee = { x: vers.x + dx * cos - dz * sin, z: vers.z + dx * sin + dz * cos };
    const yaw = capDe(chaise) + tour;
    const a = (p: Pt): ObjectData => {
      const t = [...chaise.transform];
      t[0] = Math.cos(yaw);
      t[2] = Math.sin(yaw);
      t[8] = -t[2];
      t[10] = t[0];
      t[12] = p.x;
      t[14] = p.z;
      // La table change de pièce : ses chaises aussi.
      return { ...chaise, transform: t, roomId: arrivee.roomId };
    };
    const horsDesMurs = (p: Pt) => {
      if (!poserLibre(p, { width: chaise.width, depth: chaise.depth, yaw }, murs, faces).valide) return false;
      // Elle tiendrait derrière la cloison : c'est l'autre pièce, pas sa place.
      const loin = Math.hypot(p.x - vers.x, p.z - vers.z);
      const butee = loin < 1e-6 ? null : castToWall(vers, { x: (p.x - vers.x) / loin, z: (p.z - vers.z) / loin }, murs, faces);
      return butee === null || butee >= loin;
    };
    const voisins = objets.filter((o) => !deLaTablee.has(o.id) && !seGenent(chaise, o));
    const horsDesMeubles = (p: Pt) => !voisins.some((o) => seGenent(a(p), o));

    /** La place la plus proche de la visée où elle tient, en la poussant vers la table ou le long d'elle. */
    const pousser = (tient: (p: Pt) => boolean): Pt | null => {
      if (tient(visee)) return visee;
      const l = chezElle(visee, arrivee);
      let mieux: { p: Pt; d: number } | null = null;
      // Jusqu'au bord d'en face : la table à demi dans le mur, elle est encore dessous.
      const deZ = -l.z - (Math.sign(l.z) * arrivee.depth) / 2;
      const deX = -l.x - (Math.sign(l.x) * arrivee.width) / 2;
      for (const pas of [
        { x: travers.x * deZ, z: travers.z * deZ },
        { x: long.x * deX, z: long.z * deX },
        { x: vers.x - visee.x, z: vers.z - visee.z },
      ]) {
        const course = Math.hypot(pas.x, pas.z);
        const en = (d: number) => ({ x: visee.x + (pas.x * d) / course, z: visee.z + (pas.z * d) / course });
        // Cinq centimètres d'abord, puis un : ce calcul suit le doigt.
        for (let d = 0.05; course > 0.01 && d < course + 0.05 && (!mieux || d < mieux.d + 0.05); d += 0.05) {
          if (!tient(en(Math.min(d, course)))) continue;
          let fin = Math.min(d, course);
          while (fin > 0.01 && tient(en(fin - 0.01))) fin -= 0.01;
          if (!mieux || fin < mieux.d) mieux = { p: en(fin), d: fin };
          break;
        }
      }
      return mieux?.p ?? null;
    };
    // Nulle part où tenir (la table est encore dans un mur) : elle garde sa place à table.
    return a((voisins.length > 0 && pousser((p) => horsDesMurs(p) && horsDesMeubles(p))) || pousser(horsDesMurs) || visee);
  });
}
