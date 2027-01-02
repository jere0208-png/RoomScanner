/**
 * « ÇA PASSE ? » — les portes, vues par celui qui déménage.
 *
 * Relevé du patron, point 6 de la réflexion « grand public » : « vérifier
 * qu'un canapé passe par les portes jusqu'à sa pièce, dessiner l'ouverture
 * des portes en 2D et prévenir si un meuble la bloque ».
 *
 * Deux questions qu'on se pose AVANT d'acheter, et que le plan sait trancher :
 *
 *   — LE BATTANT. Le plan dessinait déjà le quart de cercle de chaque porte
 *     (`FloorplanEditor`, en pixels). On le refait ici en mètres, par les
 *     mêmes règles — côté de la pièce qui porte la porte, sauf ouverture vers
 *     l'extérieur ; pivot rangé par `pivotsDesBattants` — et l'on cherche les
 *     meubles qui le heurtent : une porte qui ne s'ouvre plus qu'à moitié.
 *
 *   — LE CHEMIN. Depuis la porte d'entrée, de pièce en pièce, jusqu'à celle
 *     du meuble : chaque porte franchie doit le laisser passer. Un meuble
 *     passe une baie si ses DEUX plus petites dimensions y tiennent — porté
 *     debout ou sur le côté. On ne compte ni la manœuvre en biais, ni les
 *     couloirs étroits : le verdict le dit.
 */
import { estUnCaisson } from './caisson';
import type { ObjectData } from 'react-native-room-scan';
import { pointInPolygon } from './appearance';
import {
  murDeLOuverture,
  pivotsDesBattants,
  roomOf,
  piecesSansNom,
  roomParts,
  solDesMurs,
  type Pt,
  type RoomShape,
  type WallSeg,
  normaleVersLaPiece,
} from './floorplan';
import { avecArticle } from './catalogue';
import { nomDansLaPile } from './empiles';
import { aDeuxVantaux, bat } from './modelesOuvertures';

/** Le battant d'une porte, en mètres dans le repère du plan. */
export interface Battant {
  id: string;
  pivot: Pt;
  /** Le bout du vantail fermé : l'autre tableau de la baie. */
  ferme: Pt;
  /** Le bout du vantail ouvert à angle droit. */
  ouvert: Pt;
  r: number;
}

export function battantsDesPortes(
  openings: WallSeg[],
  walls: WallSeg[],
  rooms?: RoomShape[],
): Battant[] {
  // Garage, placard, coulissante, galandage : ce qui ne bat pas ne balaie rien.
  const portes = openings.filter(bat);
  if (portes.length === 0) return [];
  /*
    LA PLACE DU NOM N'EST QU'UN DERNIER RECOURS de `normaleVersLaPiece`, et la
    chercher était le tiers du lâcher d'un coin : on ne la cherche que si la porte
    la demande.
  */
  let noms: Map<string, Pt> | null = null;
  const partOf = new Map(
    piecesSansNom(walls, rooms).map((p) => [
      p.roomId,
      {
        ...p,
        get labelAt() {
          noms ??= new Map(roomParts(walls, rooms).map((q) => [q.roomId, q.labelAt]));
          return noms.get(p.roomId);
        },
      },
    ]),
  );
  const pivots = pivotsDesBattants(portes.map((o) => ({ id: o.id, a: o.a, b: o.b, pivot: o.pivot })));
  const out: Battant[] = [];
  for (const o of portes) {
    const r = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z);
    if (r < 0.2) continue;
    const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
    // La normale tournée vers la pièce qui porte la porte (`normaleVersLaPiece`)…
    const versPiece = normaleVersLaPiece(o, [...partOf.values()]);
    if (!versPiece) continue;
    let n = versPiece;
    // … ou vers l'autre, quand le vantail s'ouvre de ce côté-là.
    if (o.versExterieur) n = { x: -n.x, z: -n.z };
    // La porte à deux vantaux : chacun bat de son tableau jusqu'au milieu.
    if (aDeuxVantaux(o)) {
      for (const pivot of [o.a, o.b]) {
        out.push({ id: o.id, pivot, ferme: m, ouvert: { x: pivot.x + (n.x * r) / 2, z: pivot.z + (n.z * r) / 2 }, r: r / 2 });
      }
      continue;
    }
    const pivot = pivots.get(o.id) === 'b' ? o.b : o.a;
    const ferme = pivot === o.a ? o.b : o.a;
    out.push({ id: o.id, pivot, ferme, ouvert: { x: pivot.x + n.x * r, z: pivot.z + n.z * r }, r });
  }
  return out;
}

/** Le quart de cercle balayé, en polygone convexe. */
function quartDeCercle(b: Battant, pas = 8): Pt[] {
  const a0 = Math.atan2(b.ferme.z - b.pivot.z, b.ferme.x - b.pivot.x);
  const a1 = Math.atan2(b.ouvert.z - b.pivot.z, b.ouvert.x - b.pivot.x);
  let da = a1 - a0;
  while (da > Math.PI) da -= 2 * Math.PI;
  while (da < -Math.PI) da += 2 * Math.PI;
  const pts: Pt[] = [b.pivot];
  for (let i = 0; i <= pas; i++) {
    const a = a0 + (da * i) / pas;
    pts.push({ x: b.pivot.x + Math.cos(a) * b.r, z: b.pivot.z + Math.sin(a) * b.r });
  }
  return pts;
}

/** Deux vantaux qui se cognent : leurs quarts de cercle se chevauchent. */
export const battantsSeCognent = (x: Battant, y: Battant): boolean => chevauchent(quartDeCercle(x), quartDeCercle(y));
/** Ce vantail, ouvert, couvre-t-il cette autre ouverture ? `p`, `q` : ses deux bords. */
export const battantSurUneBaie = (x: Battant, p: Pt, q: Pt): boolean => chevauchent(quartDeCercle(x), [p, q]);

/** L'emprise au sol d'un meuble, rognée d'un jeu de deux centimètres. */
function emprise(o: ObjectData, jeu = 0.02): Pt[] {
  const t = o.transform;
  const c = { x: t[12], z: t[14] };
  const yaw = Math.atan2(t[2], t[0]);
  const hw = Math.max(0.01, o.width / 2 - jeu);
  const hd = Math.max(0.01, o.depth / 2 - jeu);
  const cs = Math.cos(yaw);
  const sn = Math.sin(yaw);
  return [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ].map(([x, z]) => ({ x: c.x + x * cs - z * sn, z: c.z + x * sn + z * cs }));
}

/** Deux polygones convexes se chevauchent-ils ? (axes séparateurs) */
function chevauchent(p: Pt[], q: Pt[]): boolean {
  for (const poly of [p, q]) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const ax = { x: -(b.z - a.z), z: b.x - a.x };
      if (Math.hypot(ax.x, ax.z) < 1e-9) continue;
      const proj = (pts: Pt[]) => pts.map((v) => v.x * ax.x + v.z * ax.z);
      const pp = proj(p);
      const qq = proj(q);
      if (Math.max(...pp) <= Math.min(...qq) || Math.max(...qq) <= Math.min(...pp)) return false;
    }
  }
  return true;
}

/** De l'autre côté du battant : ce qu'il faut de libre pour entrer. */
const RECUL_DERRIERE = 0.4;
/** Un meuble qui mord d'un doigt sur le tableau n'empêche pas de passer. */
const MORSURE = 0.1;

/** Le pas de la porte, du côté où le vantail ne bat pas. */
function derriereLaPorte(b: Battant): Pt[] | null {
  const L = Math.hypot(b.ferme.x - b.pivot.x, b.ferme.z - b.pivot.z);
  if (L <= 2 * MORSURE) return null;
  const u = { x: (b.ferme.x - b.pivot.x) / L, z: (b.ferme.z - b.pivot.z) / L };
  const n = { x: (b.pivot.x - b.ouvert.x) / b.r, z: (b.pivot.z - b.ouvert.z) / b.r };
  const en = (k: number, d: number): Pt => ({ x: b.pivot.x + u.x * k + n.x * d, z: b.pivot.z + u.z * k + n.z * d });
  return [en(MORSURE, 0), en(L - MORSURE, 0), en(L - MORSURE, RECUL_DERRIERE), en(MORSURE, RECUL_DERRIERE)];
}

/** Ce meuble est-il dans la course du vantail, ou seulement en travers du passage ? */
export function dansLeBattant(battants: Battant[], porteId: string, o: ObjectData): boolean {
  return battants.some((b) => b.id === porteId && chevauchent(quartDeCercle(b), emprise(o)));
}

/** Sous ce seuil, un « meuble » est un tapis : le vantail passe dessus. */
const AU_RAS_DU_SOL = 0.05;
/** Au-dessus, il est plus haut qu'un vantail : la porte passe dessous. */
const AU_DESSUS_DE_LA_PORTE = 2.05;

/** Ce que chaque porte demande de libre au sol : sa course, et le pas de l'autre côté. */
export const zonesDesBattants = (battants: Battant[]): Pt[][] =>
  battants.flatMap((b) => [quartDeCercle(b), derriereLaPorte(b)]).filter((z): z is Pt[] => !!z);

/** Devant une baie sans battant (passage, coulissante, placard) : soixante centimètres de chaque côté. */
export function seuilDeLaBaie(o: WallSeg): Pt[] {
  const L = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z) || 1;
  const n = { x: (-(o.b.z - o.a.z) / L) * 0.6, z: ((o.b.x - o.a.x) / L) * 0.6 };
  return [
    { x: o.a.x + n.x, z: o.a.z + n.z },
    { x: o.b.x + n.x, z: o.b.z + n.z },
    { x: o.b.x - n.x, z: o.b.z - n.z },
    { x: o.a.x - n.x, z: o.a.z - n.z },
  ];
}

/**
 * Les meubles qui heurtent le battant de chaque porte, OU QUI SE DRESSENT
 * DERRIÈRE : identifiant de la porte → identifiants des meubles, dans l'ordre
 * du plan. Derrière aussi, parce qu'un lit poussé contre la porte de la
 * chambre, côté où elle ne bat pas, la condamne tout autant — et le plan
 * disait que tout allait bien (revue « novice »).
 */
export function meublesQuiBloquent(
  battants: Battant[],
  objects: ObjectData[],
  /**
   * LE SOL DU PLAN (`solDesMurs`) — RoomPlan ne le met pas à zéro : sur un
   * vrai relevé il est vers −1,30 m, et un caisson sous plafond (dessous à
   * 2,40 au-dessus du sol) passait pour un meuble à 1,10 qui bloque la porte.
   */
  sol = 0,
): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const pleins = objects.filter((o) => {
    const dessous = o.transform[13] - o.height / 2 - sol;
    return o.height >= AU_RAS_DU_SOL && dessous < AU_DESSUS_DE_LA_PORTE;
  });
  if (pleins.length === 0) return out;
  const poses = pleins.map((o) => ({ id: o.id, x: o.transform[12], z: o.transform[14], rayon: Math.hypot(o.width, o.depth) / 2 + 0.02, sol: emprise(o) }));
  for (const b of battants) {
    // Hors de portée du vantail et du pas de derrière : c'est presque toujours, et cela se sait d'une distance.
    const portee = Math.max(b.r, Math.hypot(b.ferme.x - b.pivot.x, b.ferme.z - b.pivot.z)) + RECUL_DERRIERE;
    const pres = poses.filter((o) => Math.hypot(o.x - b.pivot.x, o.z - b.pivot.z) <= portee + o.rayon);
    if (pres.length === 0) continue;
    const zones = [quartDeCercle(b), derriereLaPorte(b)];
    const heurtes = pres.filter((o) => zones.some((z) => z && chevauchent(z, o.sol))).map((o) => o.id);
    // Deux vantaux, une seule porte : le second ne doit pas effacer le premier.
    if (heurtes.length > 0) out.set(b.id, [...new Set([...(out.get(b.id) ?? []), ...heurtes])]);
  }
  return out;
}

/**
 * LE VANTAIL HEURTÉ N'EST PAS LE PASSAGE ENCOMBRÉ — vote 59 : on retournait la
 * porte pour la dégager, elle restait rouge, parce que le canapé dépassait
 * derrière elle. Chacun rougit pour lui : la porte que son battant heurte, et
 * le meuble qui dépasse devant une porte libre de battre.
 */
export function departagerLesGenes(battants: Battant[], bloquages: Map<string, string[]>, objects: readonly ObjectData[]): { heurtees: Set<string>; deTravers: Set<string> } {
  const heurtees = new Set<string>();
  const deTravers = new Set<string>();
  for (const [porte, ids] of bloquages) {
    if (objects.some((o) => ids.includes(o.id) && dansLeBattant(battants, porte, o))) heurtees.add(porte);
    else ids.forEach((id) => deTravers.add(id));
  }
  return { heurtees, deTravers };
}

/** « Le canapé dépasse devant la porte », « Mon coffre dépasse… », « 2 meubles dépassent… ». */
export function direDeTravers(noms: string[]): string {
  const [nom] = noms;
  const sujet = noms.length > 1 ? `${noms.length} meubles` : /^(mon|ma|mes|notre|nos|le|la|les|un|une|des|l['’])(?= |$|(?<=['’]))/i.test(nom) ? nom : avecArticle(nom, 'le');
  const plusieurs = noms.length > 1 || /^(les|mes|nos|des) /i.test(sujet);
  return `${sujet.charAt(0).toUpperCase()}${sujet.slice(1)} ${plusieurs ? 'dépassent' : 'dépasse'} devant la porte`;
}

/** Le verdict, en deux longueurs : la puce, et l'explication. */
export interface VerdictDePassage {
  ok: boolean;
  court: string;
  detail: string;
  /** Le nombre de portes et de passages franchis, quand il passe monté. */
  portes?: number;
}

const DEHORS = '__dehors__';
/** Ce que le vantail ouvert et le dormant reprennent sur la largeur d'une porte. */
const REPRISE_PORTE = 0.06;
/** Ce qui se livre en kit : monté, il ne passe pas — on le monte sur place. */
const EN_KIT = /bed|storage|table/i;
/** Les meubles que le catalogue range avec leur cuve ou leur feu : le caisson se monte sur place, comme ses voisins. */
const MEUBLES_EN_KIT = /^(evier|plaque|fourBas|meubleVasque|doubleVasque)/;
/**
 * Ce qui se bâtit sur place, se livre en pièces ou plié, ou n'entre jamais
 * dans le logement : une voiture « ne passe pas par la porte » n'apprend rien.
 */
const SE_MONTE_OU_RESTE_DEHORS =
  /^(voiture|piscine|spa|abri|pompeAChaleur|parasol|potager|cheminee|billard|babyfoot|convertibleOuvert|fauteuilRelax|etendoir|velo|coffreJouets)$/;

const MASCULINS = /^(s[ée]jour|salon|bureau|dressing|cellier|garage|couloir|d[ée]gagement|wc|grenier|sous-sol|palier|hall|cabinet|balcon|placard)/i;
/** « de la chambre », « du séjour », « de l'entrée ». */
export function deLaPiece(nom: string): string {
  const n = nom.trim();
  // Un sigle garde ses capitales : « du WC », pas « du wC ».
  const bas = /^[A-Z]{2}/.test(n) ? n : n.charAt(0).toLowerCase() + n.slice(1);
  if (/^[aeiouyhàâéèêëîïôöùûü]/i.test(n)) return `de l’${bas}`;
  return MASCULINS.test(n) ? `du ${bas}` : `de la ${bas}`;
}
/** « à la chambre », « au séjour », « à l'entrée ». */
function aLaPiece(nom: string): string {
  const d = deLaPiece(nom);
  return d.startsWith('du ') ? `au ${d.slice(3)}` : `à ${d.slice(3)}`;
}
const cm = (v: number) => `${Math.round(v * 100)} cm`;

/**
 * « la porte entre la chambre et le séjour » — la porte, nommée par les deux
 * pièces qu'elle sépare (revue « Nadia » : toutes s'appelaient « la porte
 * du salon », faute de pièce à l'ouverture). Une seule pièce d'un côté :
 * « la porte de la chambre ». Sans les contours, la pièce qui la porte.
 */
export function nomDeLaPorte(
  o: WallSeg,
  rooms: { id: string; name?: string }[],
  parts?: { roomId: string; surface: { pts: Pt[] } | null }[],
): string {
  const nomDe = (id: string | undefined) => (id ? rooms.find((r) => r.id === id)?.name?.trim() : undefined) || undefined;
  if (parts && parts.length > 0) {
    const L = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z);
    if (L > 1e-6) {
      const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
      const n = { x: -(o.b.z - o.a.z) / L, z: (o.b.x - o.a.x) / L };
      const pieceA = (s: number) =>
        parts.find((p) => p.surface && p.surface.pts.length >= 3 && pointInPolygon({ x: m.x + n.x * s * 0.35, z: m.z + n.z * s * 0.35 }, p.surface.pts))?.roomId;
      const a = nomDe(pieceA(1));
      const b = nomDe(pieceA(-1));
      if (a && b && a !== b) {
        const [p1, p2] = [a, b].sort((x, y) => x.localeCompare(y, 'fr'));
        return `la porte entre ${articleDe(p1)} et ${articleDe(p2)}`;
      }
      if (a || b) return `la porte ${deLaPiece((a ?? b)!)}`;
    }
  }
  const nom = nomDe(roomOf(o));
  return nom ? `la porte ${deLaPiece(nom)}` : 'une porte';
}

/** « la chambre », « le séjour », « l'entrée ». */
function articleDe(nom: string): string {
  const d = deLaPiece(nom);
  if (d.startsWith('du ')) return `le ${d.slice(3)}`;
  if (d.startsWith('de l’')) return `l’${d.slice(5)}`;
  return `la ${d.slice(6)}`;
}

interface Arete {
  o: WallSeg;
  cotes: [string, string];
  libre: number;
  haut: number;
}

/**
 * Le meuble passe-t-il, depuis la porte d'entrée, jusqu'à sa pièce ?
 * `null` quand on ne peut rien dire : meuble hors des pièces, pièce sans
 * porte.
 */
export function passageDuMeuble(
  objet: ObjectData,
  plan: { walls: WallSeg[]; openings: WallSeg[]; rooms: (RoomShape & { name?: string })[]; /** Ses voisins, pour lui donner le même nom que sa fiche. */ objects?: readonly ObjectData[] },
): VerdictDePassage | null {
  // Le caisson sous plafond est bâti sur place : il ne passe aucune porte.
  if (estUnCaisson(objet)) return null;
  // La douche non plus : receveur et parois se livrent à plat. RoomPlan la
  // range avec les baignoires, et l'app disait « La baignoire ne passe pas ».
  if (objet.category === 'shower' || /^douche/i.test(objet.modele ?? '')) return null;
  if (SE_MONTE_OU_RESTE_DEHORS.test(objet.modele ?? '')) return null;
  const parts = roomParts(plan.walls, plan.rooms).filter((p) => p.surface && p.surface.pts.length >= 3);
  const ici = { x: objet.transform[12], z: objet.transform[14] };
  const cible =
    parts.find((p) => p.roomId === objet.roomId)?.roomId ??
    parts.find((p) => pointInPolygon(ici, p.surface!.pts))?.roomId;
  if (!cible) return null;
  const nomDe = (id: string) => plan.rooms.find((r) => r.id === id)?.name || 'la pièce';
  const pieceEn = (q: Pt) => parts.find((p) => pointInPolygon(q, p.surface!.pts))?.roomId ?? DEHORS;

  /*
    LES BAIES QU'ON FRANCHIT AVEC UN MEUBLE : les portes et les passages. Pas
    les portes-fenêtres — en appartement, on ne livre pas un canapé par le
    balcon, et le premier essai le faisait entrer par là.
  */
  const aretes: Arete[] = [];
  for (const o of plan.openings) {
    if (o.type !== 'door' && o.type !== 'opening') continue;
    const largeur = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z);
    if (largeur < 0.3) continue;
    const mur = murDeLOuverture(o, plan.walls) ?? o;
    const lm = Math.hypot(mur.b.x - mur.a.x, mur.b.z - mur.a.z) || 1;
    const n = { x: -(mur.b.z - mur.a.z) / lm, z: (mur.b.x - mur.a.x) / lm };
    const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
    const a = pieceEn({ x: m.x + n.x * 0.4, z: m.z + n.z * 0.4 });
    const b = pieceEn({ x: m.x - n.x * 0.4, z: m.z - n.z * 0.4 });
    if (a === b) continue;
    aretes.push({ o, cotes: [a, b], libre: largeur - (o.type === 'door' ? REPRISE_PORTE : 0), haut: o.height });
  }
  if (!aretes.some((e) => e.cotes.includes(cible))) return null;

  // Le meuble, porté debout ou sur le côté : ses deux plus petites cotes.
  const [s1, s2] = [objet.width, objet.depth, objet.height].sort((x, y) => x - y);
  const tient = (e: Arete) => s1 <= Math.min(e.libre, e.haut) + 1e-6 && s2 <= Math.max(e.libre, e.haut) + 1e-6;

  const nomDeLArete = (e: Arete): string => {
    const [a, b] = e.cotes;
    if (a === DEHORS || b === DEHORS) {
      return e.o.type === 'door' ? 'la porte d’entrée' : `l’entrée ${deLaPiece(nomDe(a === DEHORS ? b : a))}`;
    }
    const mot = e.o.type === 'opening' ? 'le passage' : 'la porte';
    if (a === cible || b === cible) return `${mot} ${deLaPiece(nomDe(cible))}`;
    return `${mot} entre ${nomDe(a)} et ${nomDe(b)}`;
  };

  // D'où l'on part : la porte d'entrée. Sans elle, les portes de la pièce.
  const entrees = aretes.some((e) => e.cotes.includes(DEHORS));
  const chemin = (filtre: (e: Arete) => boolean): Arete[] | null => {
    const depart = entrees ? [DEHORS] : aretes.filter((e) => e.cotes.includes(cible)).map((e) => (e.cotes[0] === cible ? e.cotes[1] : e.cotes[0]));
    if (!entrees) {
      // Pas d'entrée relevée : il suffit de franchir une porte de la pièce.
      const e = aretes.find((x) => x.cotes.includes(cible) && filtre(x));
      return e ? [e] : null;
    }
    const vu = new Map<string, Arete | null>(depart.map((d) => [d, null]));
    const file = [...depart];
    while (file.length > 0) {
      const ici2 = file.shift()!;
      if (ici2 === cible) break;
      for (const e of aretes) {
        if (!filtre(e) || !e.cotes.includes(ici2)) continue;
        const la = e.cotes[0] === ici2 ? e.cotes[1] : e.cotes[0];
        if (vu.has(la)) continue;
        vu.set(la, e);
        file.push(la);
      }
    }
    if (!vu.has(cible)) return null;
    const out: Arete[] = [];
    let p = cible;
    while (vu.get(p)) {
      const e = vu.get(p)!;
      out.unshift(e);
      p = e.cotes[0] === p ? e.cotes[1] : e.cotes[0];
    }
    return out;
  };

  const nom = nomDansLaPile(objet, plan.objects ?? [objet], solDesMurs(plan.walls), plan.rooms);
  const taille = `${Math.round(objet.width * 100)} × ${Math.round(objet.depth * 100)} × ${Math.round(objet.height * 100)} cm`;
  const reserve = 'Porté debout ou sur le côté, sans compter la manœuvre en biais ni les couloirs étroits.';
  const bon = chemin(tient);
  if (bon) {
    const etapes = bon.map((e) => `${nomDeLArete(e)} (${cm(e.libre)})`);
    return {
      ok: true,
      court: 'Passe par les portes',
      portes: bon.length,
      detail:
        `${nom} (${taille}) : il passe jusqu’${aLaPiece(nomDe(cible))}` +
        (etapes.length > 0 ? ` — ${etapes.join(', ')}.` : '.') +
        ` ${reserve}`,
    };
  }
  const tout = chemin(() => true) ?? aretes.filter((e) => e.cotes.includes(cible));
  const coince = tout.find((e) => !tient(e)) ?? tout[0];
  /*
    EN KIT, ÇA PASSE — revue « Chloé » : son lit de 160 s'annonçait « Ne
    passe pas par la porte d'entrée » en orange, et la phrase disait plus
    bas qu'il se monte sur place ; elle ne lisait que la pastille. Un
    meuble livré en kit, ou un canapé d'angle livré en modules, passe : on
    le dit en premier.
  */
  const modele = (objet as { modele?: string }).modele ?? '';
  const modulaire = /angle|meridienne/i.test(modele) || (/sofa/i.test(objet.category ?? '') && objet.width > 2.4 && objet.depth > 1.2);
  const kit = EN_KIT.test(objet.category ?? '') || MEUBLES_EN_KIT.test(modele) || modulaire;
  if (kit) {
    return {
      ok: true,
      court: modulaire ? 'Passe en modules' : 'Passe en kit',
      detail:
        `${nom} (${taille}) : monté, il ne passe pas par ${nomDeLArete(coince)} (${cm(coince.libre)} de passage) ; ` +
        (modulaire ? 'livré en modules, il s’assemble dans la pièce.' : 'livré en kit, il se monte sur place.'),
    };
  }
  return {
    ok: false,
    court: `Ne passe pas par ${nomDeLArete(coince)}`,
    detail:
      `${nom} (${taille}) : ${nomDeLArete(coince)} laisse ${cm(coince.libre)} de passage ` +
      `sur ${cm(coince.haut)} de haut ; il faudrait au moins ${cm(s1)} sur ${cm(s2)}. ${reserve}`,
  };
}
