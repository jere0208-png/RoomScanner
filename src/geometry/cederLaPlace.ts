/**
 * LES VOISINS CÈDENT LA PLACE — tranché par les superviseurs (1/01/2027). Un
 * lit de 1,40 m entre ses chevets, à qui on tape 1,66 m, s'arrêtait à 1,52 : il
 * fallait déplacer les chevets à la main pour dire la vraie mesure. La mesure
 * tapée passe, et ceux qu'elle touche s'écartent juste de ce qu'il faut, le
 * long du même mur. Jamais en chaîne, jamais devant une baie, jamais un meuble
 * verrouillé ni un appareil fixe : alors personne ne bouge.
 *
 * Les prises restent sur leur mur : un chevet poussé de douze centimètres ne
 * déménage pas le câble qui est derrière lui.
 */
import type { ObjectData } from 'react-native-room-scan';
import { estVerrouille } from './alignement';
import { seFixeAuMur, avecArticle } from './catalogue';
import { basDuMeuble, nomDansLaPile, quiArretent, surLaMemePlace, voisinsQuiArretent, type PiecesNommees } from './empiles';
import { contreLeMur, empriseAuMur, lireLeMur, type MurLu } from './faitsDePiece';
import { facesDesMurs, glisseDessous, solDesMurs, type RoomShape, type WallSeg } from './floorplan';
import { seGenent } from './niche';
import { battantsDesPortes, meublesQuiBloquent } from './passage';
import { poserLibre } from './poser';
import { tableeDe } from './tablee';

/** L'étage où l'on est : ce qu'un meuble poussé doit laisser libre. */
export interface Lieu {
  walls: WallSeg[];
  openings: WallSeg[];
  rooms?: RoomShape[];
}

/** Ce que l'eau, le gaz, un conduit, un câble dédié ou le mur tient en place. */
const APPAREIL_FIXE =
  /toilet|bathtub|sink|stove|cooktop|oven|dishwasher|washer|dryer|refrigerator|fireplace|stairs|chaudiere|chauffeEau|climatiseur|radiateur|pompeachaleur|poele|television/i;
export const estFixe = (o: ObjectData): boolean =>
  APPAREIL_FIXE.test(o.category) || /^hotte/.test(o.modele ?? '') || (seFixeAuMur(o.modele) && !/^meubleHaut/.test(o.modele ?? ''));

/** Devant une baie, on garde de quoi l'ouvrir et passer. */
const DEVANT_UNE_BAIE = 0.6;

/** Ce que le meuble couvre de cette baie, en mètres. */
export function couvre(o: ObjectData, baie: WallSeg): number {
  const m = lireLeMur(baie, { x: o.transform[12], z: o.transform[14] });
  const e = empriseAuMur(o, m);
  return e.jour > DEVANT_UNE_BAIE ? 0 : Math.max(0, Math.min(e.t1, m.len) - Math.max(e.t0, 0));
}

const glisse = (o: ObjectData, m: MurLu, de: number): ObjectData => {
  const t = [...o.transform];
  t[12] += m.u.x * de;
  t[14] += m.u.z * de;
  return { ...o, transform: t };
};

const sousLaTable = (a: ObjectData, b: ObjectData) =>
  (a.category === 'chair' && glisseDessous(a, b)) || (b.category === 'chair' && glisseDessous(b, a));

export const horsDesMurs = (o: ObjectData, walls: WallSeg[]): boolean =>
  poserLibre(
    { x: o.transform[12], z: o.transform[14] },
    { width: o.width, depth: o.depth, yaw: Math.atan2(o.transform[2], o.transform[0]) },
    walls,
    facesDesMurs(walls),
  ).valide;

/**
 * `m`, c'est `o` avec ses nouvelles mesures. Rend les voisins à leur nouvelle
 * place, une liste vide si personne ne gêne, `null` si l'un d'eux ne peut pas
 * céder : on ne pousse pas à moitié.
 */
export function voisinsEcartes(o: ObjectData, m: ObjectData, objets: readonly ObjectData[], lieu: Lieu): ObjectData[] | null {
  const touches = voisinsQuiArretent(o, objets).filter((x) => seGenent(m, x));
  if (touches.length === 0) return [];
  const sol = solDesMurs(lieu.walls);
  // La lampe part avec son chevet : c'est lui qu'on pousse.
  const porteur = (x: ObjectData) =>
    objets.find((y) => y.id !== x.id && y.id !== o.id && Math.abs(basDuMeuble(x, sol) - basDuMeuble(y, sol) - y.height) < 0.03 && surLaMemePlace(x, y)) ?? x;
  const murs = lieu.walls.map((w) => lireLeMur(w, { x: o.transform[12], z: o.transform[14] })).filter((l) => contreLeMur(o, l));
  const bouges = new Map<string, ObjectData>();
  for (const pied of new Set(touches.map(porteur))) {
    const mur = murs.find((l) => contreLeMur(pied, l));
    // Une table garde ses chaises autour d'elle : elle ne part pas sans elles.
    if (!mur || tableeDe(pied, [...objets])) return null;
    const groupe = objets.filter((x) => x.id === pied.id || porteur(x).id === pied.id);
    if (groupe.some((x) => x.id === o.id || estVerrouille(x) || estFixe(x))) return null;
    const [avant, apres] = [empriseAuMur(o, mur), empriseAuMur(m, mur)];
    const sens = empriseAuMur(pied, mur).t >= avant.t ? 1 : -1;
    let de = 0;
    for (const x of groupe) {
      if (!seGenent(m, x)) continue;
      const e = empriseAuMur(x, mur);
      // À côté de lui, pas devant : sinon il traverserait toute la largeur pour se ranger.
      if (sens > 0 ? e.t0 < avant.t1 - 0.05 : e.t1 > avant.t0 + 0.05) return null;
      de = Math.max(de, sens > 0 ? apres.t1 - e.t0 : e.t1 - apres.t0);
    }
    for (const x of groupe) bouges.set(x.id, glisse(x, mur, sens * de));
  }
  const pieces = [...objets.filter((x) => x.id !== o.id && !bouges.has(x.id)), ...bouges.values()];
  for (const x of objets) {
    const y = bouges.get(x.id);
    if (!y) continue;
    if (seGenent(m, y) || (horsDesMurs(x, lieu.walls) && !horsDesMurs(y, lieu.walls))) return null;
    // Ce que le scan avait déjà mis l'un dans l'autre n'empêche rien.
    const dedans = (z: ObjectData) => z.id !== x.id && seGenent(y, z) && !sousLaTable(y, z) && !seGenent(x, objets.find((w) => w.id === z.id)!);
    if (pieces.some(dedans)) return null;
    if (lieu.openings.some((b) => couvre(y, b) > couvre(x, b) + 0.01)) return null;
  }
  const battants = battantsDesPortes(lieu.openings, lieu.walls, lieu.rooms);
  const genait = meublesQuiBloquent(battants, [...objets], sol);
  for (const [porte, ids] of meublesQuiBloquent(battants, [...bouges.values()], sol)) {
    if (ids.some((id) => !genait.get(porte)?.includes(id))) return null;
  }
  return [...bouges.values()];
}

/**
 * SA LARGEUR ET SA PROFONDEUR, entre ses voisins et ses murs. Il garde la
 * mesure tapée et grandit d'abord du côté libre ; sinon les voisins lui font
 * place ; sinon il prend toute celle qu'il y a, et personne ne bouge.
 */
export function cotesEntreVoisins(
  o: ObjectData,
  width: number,
  depth: number,
  objets: readonly ObjectData[],
  lieu: Lieu,
): { objet: ObjectData; voisins: ObjectData[] } {
  const cap = Math.atan2(o.transform[2], o.transform[0]);
  const [cos, sin] = [Math.cos(cap), Math.sin(cap)];
  const voisins = voisinsQuiArretent(o, objets);
  const tenait = horsDesMurs(o, lieu.walls);
  // Au centimètre : un quart de la mesure sautait par-dessus la seule place qui allait.
  const parts = (de: number) => {
    const n = Math.min(40, Math.ceil(Math.abs(de) / 0.02));
    return n === 0 ? [0] : Array.from({ length: 2 * n + 1 }, (_, i) => (((i % 2 ? 1 : -1) * Math.ceil(i / 2)) / n) * (de / 2));
  };
  /** Ses places possibles à `k` de la mesure, de la plus centrée à la plus décalée. */
  const places = (k: number): ObjectData[] => {
    const [w, d] = [o.width + (width - o.width) * k, o.depth + (depth - o.depth) * k];
    return parts(w - o.width)
      .flatMap((u) => parts(d - o.depth).map((v) => [u, v]))
      .sort((p, q) => Math.abs(p[0]) + Math.abs(p[1]) - Math.abs(q[0]) - Math.abs(q[1]))
      .map(([u, v]) => {
        const t = [...o.transform];
        t[12] += u * cos - v * sin;
        t[14] += u * sin + v * cos;
        return { ...o, width: w, depth: d, baseWidth: w, baseDepth: d, transform: t };
      });
  };
  const tient = (m: ObjectData) => !tenait || horsDesMurs(m, lieu.walls);
  const libre = (k: number) => places(k).find((m) => !voisins.some((x) => seGenent(m, x)) && tient(m)) ?? null;
  const entier = libre(1);
  if (entier) return { objet: entier, voisins: [] };
  for (const m of places(1)) {
    const pousses = tient(m) ? voisinsEcartes(o, m, objets, lieu) : null;
    if (pousses) return { objet: m, voisins: pousses };
  }
  let mieux = o;
  for (let bon = 0, pas = 0.5; pas > 0.001; pas /= 2) {
    const m = libre(bon + pas);
    if (!m) continue;
    bon += pas;
    mieux = m;
  }
  return { objet: mieux, voisins: [] };
}

const enMetres = (n: number) => `${n.toFixed(2).replace('.', ',')} m`;

/** La phrase, les meubles qu'elle nomme (le plan les cerne de rouge), et s'ils se glissent sous le doigt. */
export interface Retenu {
  par: string;
  ids: string[];
  glisser: boolean;
}

/**
 * LA MESURE QU'IL A PU PRENDRE, ET QUOI FAIRE : « 1,52 m au plus : faites
 * glisser la table de chevet. » Le chiffre changeait sans un mot, et
 * « déplacez » ne disait pas comment. `null` : la mesure tapée est passée, ou
 * ce n'est pas un voisin qui l'a retenue.
 */
export function phraseDuRetenu(
  avant: ObjectData,
  apres: ObjectData,
  voulu: { width?: number; depth?: number; height?: number; base?: number },
  objets: readonly ObjectData[],
  sol: number,
  rooms: PiecesNommees,
): Retenu | null {
  const obtenu = { width: apres.width, depth: apres.depth, height: apres.height, base: basDuMeuble(apres, sol) };
  const cle = (['width', 'depth', 'height', 'base'] as const).find((k) => voulu[k] !== undefined && Math.abs(voulu[k]! - obtenu[k]) > 0.005);
  if (!cle) return null;
  const gens = quiArretent(avant, voulu, objets, sol);
  // Personne : c'est le mur.
  if (gens.length === 0) return cle !== 'height' && cle !== 'base' && obtenu[cle] < voulu[cle]! ? { par: `${enMetres(obtenu[cle])} au plus : le mur est juste à côté.`, ids: [], glisser: false } : null;
  const trop = obtenu[cle] > voulu[cle]!;
  const tete = `${enMetres(obtenu[cle])} au ${trop ? 'moins' : 'plus'} : `;
  const enHauteur = cle === 'height' || cle === 'base';
  // Celui qu'on peut bouger d'abord : c'est lui qui débloque.
  const rang = (x: ObjectData) => (!enHauteur && estFixe(x) ? 2 : estVerrouille(x) ? 1 : 0);
  const x = [...gens].sort((a, b) => rang(a) - rang(b))[0];
  const nom = nomDansLaPile(x, objets, sol, rooms);
  const ids = gens.filter((y) => rang(y) === rang(x) && nomDansLaPile(y, objets, sol, rooms) === nom).map((y) => y.id);
  const lui = x.nom ? `« ${x.nom} »` : avecArticle(nom, ids.length > 1 ? 'un' : 'le');
  const est = /^les /.test(lui) ? 'sont' : 'est';
  const dire = (quoi: string, glisser = false): Retenu => ({ par: `${tete}${quoi}.`, ids, glisser });
  if (trop) return dire(`${lui} ${est} juste dessous`);
  if (rang(x) === 2) return dire(`${lui} ${est} juste à côté`);
  if (rang(x) === 1) return dire(`libérez ${lui}`);
  return enHauteur ? dire(`remontez ${lui}`) : dire(`faites glisser ${lui}`, true);
}
