/**
 * NORMES AUTO — l'installation qui se pose toute seule, aux normes.
 *
 * Relevé du chantier : « construis l'ensemble de notre scan avec des prises,
 * RJ, etc. pour que tout soit aux normes, avec un système intelligent qui
 * détecte chambres, garage, cuisine, salon… et place tout en dehors des
 * meubles ; si des éléments existent, compléter ; si tout est aux normes, le
 * dire ».
 *
 * Ce module ne réinvente aucune règle : il s'appuie sur `requirementFor`, qui
 * porte déjà les minima de la NF C 15-100 amendée A5, et sur la détection
 * d'usage tirée du mobilier (`roomKindFromObjects` → `roomUse`). Ce qu'il
 * ajoute, c'est le GESTE de l'électricien : où poser ce qui manque.
 *
 * Trois principes, dans cet ordre :
 *
 *   1. ON COMPLÈTE, ON NE REFAIT PAS. Ce qui est déjà posé compte ; on ne
 *      touche à rien de ce que l'électricien a placé lui-même.
 *   2. ON POSE OÙ L'ON POSERAIT. Jamais derrière un meuble, jamais dans une
 *      menuiserie, jamais à moins de trente centimètres d'un appareil
 *      existant ni de vingt d'un angle — et l'on répartit sur les murs les
 *      plus longs, ceux qui restent accessibles.
 *   3. ON DIT CE QU'ON A FAIT. Le rapport nomme chaque pose, pièce par pièce,
 *      et se tait pour dire que tout était déjà conforme.
 */
import { pointInPolygon } from './appearance';
import {
  COMMANDES_MURALES,
  FIXTURES,
  facePoint,
  faceX,
  rjOf,
  socketsOf,
  wallFace,
  type Fixture,
  type FixtureKind,
} from './electrical';
import type { CeilingFixture } from './ceiling';
import type { Pt, WallSeg } from './floorplan';
import { estGardeCorps, hauteurDeLaPiece, pointOnSeg, segLength, perpOf, solDesMurs } from './floorplan';
import { aDeuxVantaux, glisse } from './modelesOuvertures';
import { meublesDeLaPiece, volumeAt, volumeVerdict, wetZones, type WetZone } from './volumes';
import { battantsDesPortes } from './passage';
import { CEILINGS, estLuminaire } from './ceiling';
import {
  constatsDePose,
  equipeeEnCuisine,
  estCuisine,
  estSpecialise,
  exigencesDeLaPiece,
  fixturePlacement,
  roomUse,
  socleFaceAuPlan,
  USE_LABEL,
  worktopsOnWall,
  type ElecFix,
  type RoomInput,
  type Worktop,
} from './nfc15100';
import { estMicroOndes, type RoomKind } from './furniture';

/** Hauteurs d'axe, en mètres — celles qu'on relève sur un chantier. */
const H_PRISE = 0.25;
const H_RJ = 0.25;
const H_INTER = 1.1;
/** Écart minimal à un angle, à une menuiserie, à un appareil déjà posé. */
const BORD = 0.2;
const ECART = 0.3;
/** Au-delà de cet écart de hauteur, deux appareils ne se gênent pas : la plinthe et la crédence. */
const HAUTEUR_VOISINE = 0.5;

/** Un point lumineux DÉJÀ posé, à relier à une commande posée (ou déjà là). */
export interface LienAuto {
  ceilingId: string;
  commandeId: string;
}

export interface PoseAuto {
  fixtures: Fixture[];
  ceiling: CeilingFixture[];
  /** Les points lumineux déjà au plan qu'on relie à l'interrupteur posé. */
  liens: LienAuto[];
  /** Ce qu'on a posé, pièce par pièce, en clair. */
  rapport: string[];
  /** Rien à faire : tout était déjà conforme. */
  conforme: boolean;
}

interface MurLibre {
  wall: WallSeg;
  len: number;
  /** Les intervalles où l'on peut poser, en mètres depuis l'extrémité `a`. */
  libres: [number, number][];
  side: 1 | -1;
}

/** Retire un intervalle occupé d'une liste d'intervalles libres. */
function retirer(libres: [number, number][], a: number, b: number): [number, number][] {
  const out: [number, number][] = [];
  for (const [x0, x1] of libres) {
    if (b <= x0 || a >= x1) {
      out.push([x0, x1]);
      continue;
    }
    if (a > x0) out.push([x0, Math.min(a, x1)]);
    if (b < x1) out.push([Math.max(b, x0), x1]);
  }
  return out.filter(([x0, x1]) => x1 - x0 > 0.12);
}

/**
 * LES PLACES LIBRES D'UNE PIÈCE.
 *
 * Un mur n'est pas disponible sur toute sa longueur : ses angles ne se
 * câblent pas, ses menuiseries non plus, et ce qui est derrière un meuble ne
 * sert à personne — c'est même le premier reproche qu'on fait à une
 * installation posée au cordeau.
 */
export function placesLibres(
  murs: WallSeg[],
  openings: WallSeg[],
  objets: { width: number; depth: number; height: number; transform: number[]; category?: string }[],
  fixtures: Fixture[],
  interieur: Pt,
  /** La hauteur d'axe de ce qu'on pose : un meuble bas ne cache pas une prise haute. */
  hauteur = H_PRISE,
  /**
   * LE SOL DU RELEVÉ — revues « Gérard » et « Thomas » : la hauteur d'un
   * meuble se comparait à celle d'une prise sans retirer le sol du scan
   * (−1,30 m) ; tout meuble de moins de 1,55 m passait pour « trop bas
   * pour gêner », et neuf socles tombaient derrière le lit, le four, le
   * lave-linge. Sans sol donné, celui des murs.
   */
  sol = solDesMurs(murs),
  /** L'écart gardé avec ce qui est déjà posé. */
  ecart = ECART,
): MurLibre[] {
  return murs
    .map((wall) => {
      const len = segLength(wall);
      if (len < 0.6) return null;
      const u = { x: (wall.b.x - wall.a.x) / len, z: (wall.b.z - wall.a.z) / len };
      const n = perpOf(u);
      const mid = { x: (wall.a.x + wall.b.x) / 2, z: (wall.a.z + wall.b.z) / 2 };
      // La face qui regarde la pièce : c'est celle qu'on équipe.
      const side: 1 | -1 =
        (interieur.x - mid.x) * n.x + (interieur.z - mid.z) * n.z >= 0 ? 1 : -1;
      let libres: [number, number][] = [[BORD, len - BORD]];
      // Les menuiseries de ce mur : on ne pose pas dans un tableau.
      for (const o of openings) {
        const proj = (p: Pt) => (p.x - wall.a.x) * u.x + (p.z - wall.a.z) * u.z;
        const perp = (p: Pt) => Math.abs((p.x - wall.a.x) * n.x + (p.z - wall.a.z) * n.z);
        if (perp(o.a) > 0.25 || perp(o.b) > 0.25) continue;
        const t0 = Math.min(proj(o.a), proj(o.b));
        const t1 = Math.max(proj(o.a), proj(o.b));
        libres = retirer(libres, t0 - 0.1, t1 + 0.1);
      }
      // Le mobilier plaqué : sa projection sur le mur, plus un doigt de jeu.
      for (const o of objets) {
        const cx = o.transform[12];
        const cz = o.transform[14];
        const yaw = Math.atan2(o.transform[2], o.transform[0]);
        const cos = Math.cos(yaw);
        const sin = Math.sin(yaw);
        const demiN =
          Math.abs(cos * n.x + sin * n.z) * (o.width / 2) +
          Math.abs(-sin * n.x + cos * n.z) * (o.depth / 2);
        const d = Math.abs((cx - wall.a.x) * n.x + (cz - wall.a.z) * n.z);
        /*
          Trop loin du mur pour le masquer, ou trop bas pour gêner une prise.

          Soixante centimètres : c'est le passage qu'il faut pour atteindre une
          prise derrière un meuble. En deçà, elle est perdue — et une prise
          perdue ne compte pas, même si la norme la voit.
        */
        if (d - demiN > 0.6) continue;
        // Ce qui couvre la hauteur de pose cache la place ; au-dessus des
        // feux et de l'évier, on ne pose jamais, à aucune hauteur.
        const bas = o.transform[13] - o.height / 2 - sol;
        const haut = bas + o.height;
        const interdit = /stove|cooktop|sink/i.test(o.category ?? '');
        if (!interdit && (haut < hauteur - 0.05 || bas > hauteur + 0.05)) continue;
        const demiU =
          Math.abs(cos * u.x + sin * u.z) * (o.width / 2) +
          Math.abs(-sin * u.x + cos * u.z) * (o.depth / 2);
        const t = (cx - wall.a.x) * u.x + (cz - wall.a.z) * u.z;
        libres = retirer(libres, t - demiU - 0.05, t + demiU + 0.05);
      }
      // Et ce qui est déjà posé sur ce mur.
      for (const f of fixtures) {
        if (f.wallId !== wall.id) continue;
        /*
          AU PLAN DE TRAVAIL, SEUL CE QU'ON VOIT À CETTE HAUTEUR PREND LA
          PLACE : les prises de plinthe et celles de l'autre face vidaient la
          crédence, et « Poser PC 110 » répondait « Aucune place libre »
          devant un mur nu. Ailleurs la place ne manque pas : on garde
          l'écart, on ne perce pas dos à dos.
        */
        if (ecart < ECART && (f.side !== side || Math.abs(f.height - hauteur) > HAUTEUR_VOISINE)) continue;
        libres = retirer(libres, f.along - ecart, f.along + ecart);
      }
      return { wall, len, libres, side };
    })
    .filter((m): m is MurLibre => !!m && m.libres.length > 0)
    .sort((a, b) => {
      const dispo = (m: MurLibre) => m.libres.reduce((t, [x0, x1]) => t + (x1 - x0), 0);
      return dispo(b) - dispo(a);
    });
}

/** L'écart gardé entre deux prises d'un plan de travail. */
const ECART_AU_PLAN = 0.15;

/**
 * LES PRISES D'UN PLAN DE TRAVAIL, RÉPARTIES D'UN COUP. Prises une à une au
 * milieu de la place restante, il n'en tenait que trois sur un plan de 2,40 m :
 * « Normes auto » laissait la cuisine non conforme. Soixante centimètres entre
 * elles si le plan le permet, vingt au plus serré.
 */
function enSerie(places: MurLibre[], n: number): { wall: WallSeg; along: number; side: 1 | -1 }[] {
  const plages = places.flatMap((m) => m.libres.map(([a, b]) => ({ m, a, l: b - a, k: 0 })));
  const tient = (l: number, pas: number) => Math.max(1, Math.floor(l / pas + 1e-6));
  const total = (pas: number) => plages.reduce((t, p) => t + tient(p.l, pas), 0);
  const pas = [0.6, 0.45, 0.3].find((x) => total(x) >= n) ?? 0.2;
  for (let i = 0; i < n; i++) {
    const p = plages.filter((x) => x.k < tient(x.l, pas)).sort((x, y) => y.l / (y.k + 1) - x.l / (x.k + 1))[0];
    if (!p) break;
    p.k += 1;
  }
  return plages.flatMap(({ m, a, l, k }) =>
    Array.from({ length: k }, (_, i) => ({ wall: m.wall, along: a + ((i + 0.5) * l) / k, side: m.side })),
  );
}

/** Prend une place sur le mur le plus dégagé, et la retire du stock. */
function prendre(places: MurLibre[]): { wall: WallSeg; along: number; side: 1 | -1 } | null {
  for (const m of places) {
    // Le plus grand intervalle de ce mur, et son milieu.
    let meilleur: [number, number] | null = null;
    for (const seg of m.libres) {
      if (!meilleur || seg[1] - seg[0] > meilleur[1] - meilleur[0]) meilleur = seg;
    }
    if (!meilleur || meilleur[1] - meilleur[0] < 0.12) continue;
    const along = (meilleur[0] + meilleur[1]) / 2;
    m.libres = retirer(m.libres, along - ECART, along + ECART);
    // Le mur qui vient de servir passe en fin de file : on répartit.
    places.push(places.splice(places.indexOf(m), 1)[0]);
    return { wall: m.wall, along, side: m.side };
  }
  return null;
}

/**
 * L'INTERRUPTEUR À CÔTÉ DE LA PORTE, CÔTÉ POIGNÉE — peaufinage ÉLECTRICITÉ.
 *
 * « Normes auto » et « Corriger » posaient l'interrupteur au milieu du mur
 * le plus dégagé, souvent au fond de la pièce : on entrait dans le noir.
 * L'électricien le pose à l'entrée, à 1,10 m, à une main du chambranle, du
 * côté où l'on pousse la porte (la poignée) — jamais derrière le vantail
 * quand il s'ouvre dans la pièce. Rend la place, retirée du stock, ou null
 * (pas de porte, ou aucune place à côté d'elle : la règle d'avant reprend).
 */
function aCoteDeLaPorte(
  room: { id: string; wallIds: string[]; interieur: Pt },
  openings: WallSeg[],
  walls: WallSeg[],
  rooms: { id: string; wallIds: string[] }[],
  places: MurLibre[],
): { wall: WallSeg; along: number; side: 1 | -1 } | null {
  const portes = openings.filter((o) => o.type === 'door' && !o.garage && !o.placard);
  if (portes.length === 0) return null;
  const battants = battantsDesPortes(portes, walls, rooms);
  // Les portes de la pièce, la plus large d'abord : c'est l'entrée.
  const candidates = portes
    .map((o) => {
      for (const m of places) {
        if (!room.wallIds.includes(m.wall.id)) continue;
        const L = m.len;
        const u = { x: (m.wall.b.x - m.wall.a.x) / L, z: (m.wall.b.z - m.wall.a.z) / L };
        const n = perpOf(u);
        const perp = (p: Pt) => Math.abs((p.x - m.wall.a.x) * n.x + (p.z - m.wall.a.z) * n.z);
        if (perp(o.a) > 0.25 || perp(o.b) > 0.25) continue;
        const proj = (p: Pt) => (p.x - m.wall.a.x) * u.x + (p.z - m.wall.a.z) * u.z;
        const ta = proj(o.a);
        const tb = proj(o.b);
        if (Math.max(ta, tb) < 0 || Math.min(ta, tb) > L) continue;
        return { o, m, proj, largeur: Math.abs(tb - ta) };
      }
      return null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
    .sort((a, b) => b.largeur - a.largeur);
  /** À une main du chambranle : dix centimètres de tableau, quinze de plus. */
  const RECUL = 0.25;
  for (const { o, m, proj } of candidates) {
    const b = battants.find((x) => x.id === o.id);
    /*
      UNE PORTE QUI COULISSE se range d'un côté : le long du mur, elle
      cacherait l'interrupteur ; dans le mur, il n'y a pas de place pour sa
      boîte. Il va de l'autre côté, toujours.
    */
    const coulisse = glisse(o);
    const range = o.pivot === 'b' ? o.b : o.a;
    const tPivot = b ? proj(b.pivot) : proj(coulisse ? range : o.a);
    const tAutre = b && b.ferme ? proj(b.ferme) : proj(coulisse && range === o.b ? o.a : o.b);
    const t0 = Math.min(proj(o.a), proj(o.b));
    const t1 = Math.max(proj(o.a), proj(o.b));
    // Le côté poignée : le tableau opposé au gond (deux vantaux : les deux se valent).
    const poigneeApres = tAutre > tPivot;
    const cotePoignee = poigneeApres ? t1 + RECUL : t0 - RECUL;
    const coteGond = poigneeApres ? t0 - RECUL : t1 + RECUL;
    // Le vantail qui s'ouvre DANS la pièce cache le côté du gond.
    const ouvreIci =
      !!b &&
      (b.ouvert.x - b.pivot.x) * (room.interieur.x - b.pivot.x) +
        (b.ouvert.z - b.pivot.z) * (room.interieur.z - b.pivot.z) >
        0;
    // Deux panneaux s'écartent, un de chaque côté : l'interrupteur va au bout de leur course.
    const course = coulisse && aDeuxVantaux(o) ? (t1 - t0) / 2 : 0;
    const essais = course ? [t1 + course + RECUL, t0 - course - RECUL] : !coulisse && (aDeuxVantaux(o) || !ouvreIci) ? [cotePoignee, coteGond] : [cotePoignee];
    for (const along of essais) {
      if (!m.libres.some(([x0, x1]) => along >= x0 && along <= x1)) continue;
      m.libres = retirer(m.libres, along - ECART, along + ECART);
      return { wall: m.wall, along, side: m.side };
    }
  }
  return null;
}

/**
 * L'INTERRUPTEUR QUI MANQUE À UNE PIÈCE qu'on éclaire : à côté de sa porte, aux
 * mêmes règles que « Normes auto » ; à défaut, sur le mur le plus dégagé. `null`
 * quand rien ne va : on ne le pose pas dans un angle ni contre la douche.
 */
export function interrupteurDeLaPiece(
  plan: {
    walls: WallSeg[];
    openings: WallSeg[];
    rooms: { id: string; wallIds: string[]; outline?: Pt[] }[];
    objects: (Parameters<typeof placesLibres>[2][number] & { roomId?: string })[];
    fixtures: Fixture[];
  },
  roomId: string,
  interieur: Pt,
): Pick<Fixture, 'wallId' | 'along' | 'height' | 'side'> | null {
  const room = plan.rooms.find((r) => r.id === roomId);
  if (!room) return null;
  const sol = solDesMurs(plan.walls);
  const murs = plan.walls.filter((w) => room.wallIds.includes(w.id) && !estGardeCorps(w) && w.height >= H_INTER + 0.1);
  const objets = meublesDeLaPiece(plan.objects, room, plan.rooms);
  const zones = wetZones(objets, sol);
  const places = placesLibres(murs, plan.openings, objets, plan.fixtures, interieur, H_INTER, sol);
  const permis = (p: { wall: WallSeg; along: number; side: 1 | -1 } | null) => !!p && !interditParLEau('inter', p, H_INTER, zones);
  let place = aCoteDeLaPorte({ id: room.id, wallIds: room.wallIds, interieur }, plan.openings, plan.walls, plan.rooms, places);
  for (let i = 0; !permis(place) && i < 8; i++) place = prendre(places);
  return place && permis(place) ? { wallId: place.wall.id, along: place.along, height: H_INTER, side: place.side } : null;
}

/** Les plans de travail que longe ce mur, côté pièce, en abscisse depuis `a`. */
function plansDuMur(
  wall: WallSeg,
  interieur: Pt,
  objets: Parameters<typeof worktopsOnWall>[1],
  cuisine: boolean,
  sol: number,
): Worktop[] {
  const len = segLength(wall);
  if (len < 0.3) return [];
  const u = { x: (wall.b.x - wall.a.x) / len, z: (wall.b.z - wall.a.z) / len };
  const n = perpOf(u);
  const mid = { x: (wall.a.x + wall.b.x) / 2, z: (wall.a.z + wall.b.z) / 2 };
  const side = (interieur.x - mid.x) * n.x + (interieur.z - mid.z) * n.z >= 0 ? 1 : -1;
  return worktopsOnWall(
    { A: wall.a, ux: u.x, uz: u.z, nx: n.x * side, nz: n.z * side, len },
    objets,
    cuisine,
    sol,
  );
}

/** Ne garde, des places libres, que celles au droit d'un plan libre (ni feux, ni évier). */
function auDroitDesPlans(places: MurLibre[], plans: Map<string, Worktop[]>): MurLibre[] {
  const out: MurLibre[] = [];
  for (const m of places) {
    const p = plans.get(m.wall.id) ?? [];
    let dessus: [number, number][] = [];
    for (const w of p) if (!w.nature) dessus.push([w.from + 0.1, w.to - 0.1]);
    for (const w of p) if (w.nature) dessus = retirer(dessus, w.from - 0.05, w.to + 0.05);
    const libres: [number, number][] = [];
    for (const [a, b] of m.libres) {
      for (const [c, d] of dessus) {
        const x0 = Math.max(a, c);
        const x1 = Math.min(b, d);
        if (x1 - x0 > 0.12) libres.push([x0, x1]);
      }
    }
    if (libres.length > 0) out.push({ ...m, libres });
  }
  return out;
}

/**
 * TROP PRÈS DE LA DOUCHE OU DE LA BAIGNOIRE pour cet appareil : toute pose
 * automatique passe par ici, sinon le contrôle la déclare « interdite » aussitôt.
 * Jugé au nu du mur, comme lui, et à deux centimètres près : une prise pile sur
 * la limite, admise ici, était refusée là.
 */
export function interditParLEau(
  kind: FixtureKind,
  place: { wall: WallSeg; along: number; side: 1 | -1 },
  height: number,
  zones: WetZone[],
): boolean {
  if (zones.length === 0) return false;
  const face = wallFace(place.wall, undefined, place.side);
  return [-0.02, 0, 0.02].some((jeu) => {
    const v = volumeAt(facePoint(face, faceX(face, place.along) + jeu, 0.05), height, zones);
    return v !== null && !volumeVerdict(kind, v).allowed;
  });
}

/** L'emprise d'un meuble le long d'un mur : abscisses depuis `a`, et sa distance. */
function emprise(
  o: { width: number; depth: number; transform: number[] },
  wall: WallSeg,
): { t0: number; t1: number; ecart: number } {
  const len = segLength(wall) || 1;
  const u = { x: (wall.b.x - wall.a.x) / len, z: (wall.b.z - wall.a.z) / len };
  const n = perpOf(u);
  const yaw = Math.atan2(o.transform[2], o.transform[0]);
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const demiU = Math.abs(cos * u.x + sin * u.z) * (o.width / 2) + Math.abs(-sin * u.x + cos * u.z) * (o.depth / 2);
  const demiN = Math.abs(cos * n.x + sin * n.z) * (o.width / 2) + Math.abs(-sin * n.x + cos * n.z) * (o.depth / 2);
  const cx = o.transform[12];
  const cz = o.transform[14];
  const t = (cx - wall.a.x) * u.x + (cz - wall.a.z) * u.z;
  const d = Math.abs((cx - wall.a.x) * n.x + (cz - wall.a.z) * n.z);
  return { t0: t - demiU, t1: t + demiU, ecart: d - demiN };
}

/**
 * LA SECONDE RJ45 DU SÉJOUR VA CONTRE LA PREMIÈRE : la box et le téléviseur se
 * branchent au même endroit. Null si la première n'a pas la place à côté d'elle.
 */
function contreLaRj(
  murs: WallSeg[],
  openings: WallSeg[],
  objets: Parameters<typeof placesLibres>[2],
  fixtures: Fixture[],
  interieur: Pt,
  sol: number,
): { wall: WallSeg; along: number; side: 1 | -1; height: number } | null {
  for (const rj of fixtures.filter((f) => rjOf(f.kind) > 0)) {
    const pas = (FIXTURES[rj.kind].w + FIXTURES.rj45.w) / 2 + 0.005;
    // Sans elle : c'est justement contre elle qu'on pose.
    const places = placesLibres(murs, openings, objets, fixtures.filter((f) => f !== rj), interieur, rj.height, sol);
    const m = places.find((p) => p.wall.id === rj.wallId && p.side === rj.side);
    const along = [rj.along + pas, rj.along - pas].find((t) => m?.libres.some(([x0, x1]) => t >= x0 && t <= x1));
    if (m && along !== undefined) return { wall: m.wall, along, side: m.side, height: rj.height };
  }
  return null;
}

/**
 * POSE TOUT CE QUI MANQUE, PIÈCE PAR PIÈCE.
 *
 * Retourne les appareils À AJOUTER — jamais la liste complète : ce qui est
 * déjà posé n'est pas touché, et l'électricien reste maître de son travail.
 */
export function poserAuxNormes(input: {
  rooms: (RoomInput & { kind?: RoomKind | null; interieur: Pt })[];
  walls: WallSeg[];
  openings: WallSeg[];
  objects: { width: number; depth: number; height: number; transform: number[]; roomId?: string; category?: string }[];
  fixtures: Fixture[];
  ceiling: CeilingFixture[];
  /** Où tombe chaque appareil : `fixturePlacement` le sait déjà. */
  placement: Map<string, string | null>;
  /** Fabrique un identifiant : le store a le sien. */
  id: (prefixe: string) => string;
}): PoseAuto {
  const fixtures: Fixture[] = [];
  const ceiling: CeilingFixture[] = [];
  const liens: LienAuto[] = [];
  const rapport: string[] = [];
  const sol = solDesMurs(input.walls);

  for (const room of input.rooms) {
    const use = roomUse(room.name, room.kind);
    const dedans = input.fixtures.filter(
      (f) => input.placement.get(f.id) === room.id,
    );
    /*
      LES SOCLES, PAS LES PRISES SIMPLES — revue « Mehdi » : un séjour à
      12 socles sur 12 (en doubles et triples) recevait 4 prises de plus,
      chaque chambre à 3 sur 3 une de plus. On compte comme le contrôle
      (`socketsOf`), sans les prises d'appareil (hotte, réfrigérateur).
    */
    const socles = dedans.reduce((n, f) => n + (f.usage ? 0 : socketsOf(f.kind)), 0);
    /*
      TOUTE COMMANDE COMPTE — double, variateur, interrupteur général,
      poussoir — et le détecteur de présence au plafond en est une : le WC
      qui en avait un recevait un interrupteur.
    */
    const commandes =
      dedans.filter((f) => COMMANDES_MURALES.includes(f.kind)).length +
      input.ceiling.filter((c) => c.roomId === room.id && c.kind === 'detecteur').length;
    const murs = input.walls.filter((w) => room.wallIds.includes(w.id) && !estGardeCorps(w));
    if (murs.length === 0) continue;
    const objets = input.objects.filter((o) => !o.roomId || o.roomId === room.id);
    // Les places libres, hauteur par hauteur : un plan de travail cache une
    // prise à 25 cm, pas une prise à 1,10 m.
    const placesA = new Map<number, MurLibre[]>();
    const placesPour = (h: number) => {
      let p = placesA.get(h);
      if (!p) {
        p = placesLibres(murs, input.openings, objets, input.fixtures, room.interieur, h, sol);
        placesA.set(h, p);
      }
      return p;
    };
    /*
      LES VOLUMES DE LA SALLE D'EAU — revue « Thomas » : « Normes auto »
      posait un socle à 11 cm de la baignoire, en volume 2, que son propre
      contrôle classait « interdit ». Une place qui tombe dans un volume où
      l'appareil est interdit se refuse, et l'on prend la suivante.
    */
    const zones = wetZones(meublesDeLaPiece(input.objects, room, input.rooms), sol);
    const permis = (kind: FixtureKind, wall: WallSeg, along: number, side: 1 | -1, height: number) =>
      !interditParLEau(kind, { wall, along, side }, height, zones);
    const pose: string[] = [];
    /** Les plans de travail de chaque mur, en cuisine. */
    const plans = new Map<string, Worktop[]>();

    /** Pose `n` appareils d'une nature, et dit combien ont trouvé leur place. */
    const poser = (kind: FixtureKind, n: number, height: number, places = placesPour(height), serie = false) => {
      let fait = 0;
      const file = serie ? enSerie(places, n) : null;
      for (let i = 0, essais = 0; i < n && essais < n * 8; essais++) {
        const place = file ? file.shift() : prendre(places);
        if (!place) break;
        if (!permis(kind, place.wall, place.along, place.side, height)) continue;
        // Ni en plinthe au droit d'un plan de travail, même à 70 cm du mur : le
        // contrôle la juge « trop bas » (il regarde plus loin que le mobilier
        // plaqué écarté plus haut, voir `worktopsOnWall`).
        if (height < 0.8 && plans.get(place.wall.id)?.some((w) => place.along > w.from - 0.1 && place.along < w.to + 0.1)) continue;
        // Jamais sur un mur plus bas que la pose (revue « Nadia » : la jambette).
        if (place.wall.height < height + 0.1) continue;
        i++;
        fixtures.push({
          id: input.id(kind),
          kind,
          wallId: place.wall.id,
          along: place.along,
          height,
          side: place.side,
        });
        fait++;
      }
      return fait;
    };

    // Équipée d'une plaque, d'un évier ou d'un plan : une cuisine (revue « Gérard »).
    const cuisine = estCuisine(room.name, room.kind, !!room.equipeeCuisine || equipeeEnCuisine(room.outline, objets));
    // Les mêmes exigences que le contrôle : un séjour-cuisine compte ses six socles.
    const besoin = exigencesDeLaPiece(use, room.area, use !== 'cuisine' && cuisine);
    if (cuisine) {
      for (const w of murs) {
        const p = plansDuMur(w, room.interieur, objets, true, sol);
        if (p.length > 0) plans.set(w.id, p);
      }
    }
    const planConnu = [...plans.values()].some((p) => p.some((w) => !w.nature));

    const manqueSocles = Math.max(0, besoin.socles - socles);
    if (manqueSocles > 0) {
      /*
        LES SOCLES DE LA CUISINE, D'ABORD AU-DESSUS DU PLAN — revue
        « Gérard » : six socles posés à 25 cm, puis le contrôle en
        réclamait quatre au-dessus du plan de travail, et en ajoutait quatre
        de plus — dix au lieu de six. Les quatre du plan se posent à 1,10 m,
        les autres en bas.
      */
      /*
        AU DROIT DU PLAN RELEVÉ — revue « Nadia » : les quatre « prises plan
        de travail » tombaient sur les murs nus, aucune sur le mur de l'évier.
        Quand la pièce a des plans relevés, elles se posent au-dessus d'eux
        (20 cm plus haut que le dessus), jamais au droit des feux ni de
        l'évier ; sans plan relevé, à 1,10 m comme avant.
      */
      const hauts = dedans.reduce((t, f) => {
        if (f.usage || socketsOf(f.kind) === 0) return t;
        const p = plans.get(f.wallId);
        const ok = planConnu ? !!p && socleFaceAuPlan(f.along, f.height, p) === 'plan' : f.height >= 0.9;
        return t + (ok ? socketsOf(f.kind) : 0);
      }, 0);
      const surPlan = Math.min(manqueSocles, Math.max(0, besoin.surPlan - hauts));
      const hPlan = planConnu
        ? Math.round((Math.max(...[...plans.values()].flat().filter((w) => !w.nature).map((w) => w.height), 0.9) + 0.2) * 100) / 100
        : 1.1;
      const surLesPlans = planConnu ? auDroitDesPlans(placesPour(hPlan), plans) : placesPour(hPlan);
      // L'interrupteur viendra près de la porte : sa place lui reste, sinon
      // une prise du plan se posait dessous et l'on n'en touchait qu'une.
      const inter =
        planConnu && commandes === 0
          ? aCoteDeLaPorte(room, input.openings, input.walls, input.rooms, placesPour(H_INTER).map((m) => ({ ...m })))
          : null;
      if (inter) {
        for (const m of surLesPlans) {
          if (m.wall.id === inter.wall.id) m.libres = retirer(m.libres, inter.along - 0.1, inter.along + 0.1);
        }
      }
      const faitHaut = surPlan > 0 ? poser('prise', surPlan, hPlan, surLesPlans, planConnu) : 0;
      const fait = faitHaut + poser('prise', manqueSocles - faitHaut, H_PRISE);
      if (fait > 0) {
        pose.push(
          `${fait} socle${fait > 1 ? 's' : ''} 16 A${faitHaut > 0 ? ` dont ${faitHaut} au-dessus du plan` : ''}`,
        );
      }
      if (fait < manqueSocles) {
        const rate = manqueSocles - fait;
        pose.push(`${rate} socle${rate > 1 ? 's' : ''} sans place libre`);
      }
    }
    /*
      LE RÉFRIGÉRATEUR A SA PRISE — revue « Nadia ». Une prise dédiée (FRI),
      À CÔTÉ de lui et pas derrière une colonne de 1,80 m : on doit pouvoir
      le débrancher. Elle ne compte pas parmi les socles de la pièce.
    */
    if (cuisine) {
      for (const frigo of objets.filter((o) => /refrigerator/i.test(o.category ?? ''))) {
        const c = { x: frigo.transform[12], z: frigo.transform[14] };
        const dejaServi = [...dedans, ...fixtures].some((f) => {
          if (f.usage !== 'FRI') return false;
          const w = murs.find((m) => m.id === f.wallId);
          if (!w) return false;
          const L = segLength(w) || 1;
          const p = { x: w.a.x + ((w.b.x - w.a.x) * f.along) / L, z: w.a.z + ((w.b.z - w.a.z) * f.along) / L };
          return Math.hypot(p.x - c.x, p.z - c.z) < Math.max(frigo.width, frigo.depth) + 0.6;
        });
        if (dejaServi) continue;
        const places = placesPour(1.1);
        let pose1: { m: MurLibre; along: number } | null = null;
        for (const m of [...places].sort((a, b) => pointOnSeg(c, a.wall.a, a.wall.b).dist - pointOnSeg(c, b.wall.a, b.wall.b).dist)) {
          const e = emprise(frigo, m.wall);
          if (e.ecart > 0.4) continue;
          for (const along of [e.t1 + 0.15, e.t0 - 0.15]) {
            if (m.libres.some(([x0, x1]) => along >= x0 && along <= x1) && permis('prise', m.wall, along, m.side, 1.1)) {
              pose1 = { m, along };
              break;
            }
          }
          if (pose1) break;
        }
        if (!pose1) {
          pose.push('réfrigérateur : prise à placer sur place');
          continue;
        }
        pose1.m.libres = retirer(pose1.m.libres, pose1.along - ECART, pose1.along + ECART);
        fixtures.push({
          id: input.id('prise'),
          kind: 'prise',
          wallId: pose1.m.wall.id,
          along: pose1.along,
          height: 1.1,
          side: pose1.m.side,
          usage: 'FRI',
        });
        pose.push('1 prise réfrigérateur (circuit ou différentiel à part conseillé)');
      }
    }

    // Comme au contrôle (`rjOf`) : la RJ45 d'une plaque « RJ45 + prise » compte,
    // sinon l'exemple, déjà conforme, en recevait trois de trop.
    const manqueRj = Math.max(0, besoin.rj45 - dedans.reduce((n, f) => n + rjOf(f.kind), 0));
    if (manqueRj > 0) {
      // Le rapport annonce ce qui a ÉTÉ posé, pas ce qui manquait : une
      // RJ45 sur deux trouvée, le texte disait quand même « 2 prises ».
      // Au séjour les deux vont ensemble : sous une plaque double, ou contre celle qui y est.
      const contre = use === 'sejour' && manqueRj === 1 ? contreLaRj(murs, input.openings, objets, dedans, room.interieur, sol) : null;
      if (contre) {
        const { wall, ...place } = contre;
        fixtures.push({ id: input.id('rj45'), kind: 'rj45', wallId: wall.id, ...place });
      }
      const faitRj = contre
        ? 1
        : manqueRj === 2
          ? 2 * poser('rj2', 1, H_RJ)
          : poser('rj45', manqueRj, H_RJ);
      if (faitRj > 0) {
        pose.push(`${faitRj} prise${faitRj > 1 ? 's' : ''} RJ45`);
      }
    }
    /*
      RIEN AU PLAFOND D'UN BALCON : « Normes auto » y posait un DCL et un
      interrupteur, qui ne vont pas à la pluie et que rien n'exige dehors.
    */
    if (use === 'exterieur') {
      if (pose.length > 0) rapport.push(`${room.name || USE_LABEL[use]} : ${pose.join(', ')}`);
      continue;
    }
    // Une commande d'éclairage par pièce : sans elle, le point lumineux ne
    // s'allume pas, et c'est le premier réflexe d'un contrôle.
    const avantInter = fixtures.length;
    if (commandes === 0) {
      // À côté de la porte d'abord (voir `aCoteDeLaPorte`), sinon où il y a la place.
      const places = placesPour(H_INTER);
      const pres = aCoteDeLaPorte(room, input.openings, input.walls, input.rooms, places);
      if (pres && pres.wall.height >= H_INTER + 0.1 && permis('inter', pres.wall, pres.along, pres.side, H_INTER)) {
        fixtures.push({ id: input.id('inter'), kind: 'inter', wallId: pres.wall.id, along: pres.along, height: H_INTER, side: pres.side });
        pose.push('1 interrupteur à l’entrée');
      } else if (poser('inter', 1, H_INTER, places) > 0) {
        pose.push('1 interrupteur');
      }
      /*
        LES POINTS DÉJÀ LÀ S'ALLUMENT AUSSI — peaufinage ÉLECTRICITÉ : un
        plafonnier posé sans commande restait « sans commande » après
        « Normes auto », qui venait pourtant de poser l'interrupteur.
      */
      const inter = fixtures.slice(avantInter).find((f) => COMMANDES_MURALES.includes(f.kind));
      if (inter) {
        const avant = liens.length;
        for (const c of input.ceiling) {
          if (c.roomId === room.id && CEILINGS[c.kind].commandable && (c.commands ?? []).length === 0) {
            liens.push({ ceilingId: c.id, commandeId: inter.id });
          }
        }
        const n = liens.length - avant;
        if (n > 0) pose.push(`${n} point${n > 1 ? 's' : ''} lumineux relié${n > 1 ? 's' : ''} à l’interrupteur`);
      }
    }
    // Un point lumineux au centre, s'il n'y en a aucun.
    const dejaLumiere = input.ceiling.some((c) => c.roomId === room.id && estLuminaire(c.kind));
    const centre = dejaLumiere ? null : placeAuPlafond(room, input.ceiling, 'dcl', murs, zones);
    if (!dejaLumiere && !centre) pose.push('point lumineux à placer sur place, hors des volumes');
    if (centre) {
      /*
        RELIÉ À SA COMMANDE — revue « Nadia » : les points posés ici ne
        l'étaient à aucun interrupteur ; le schéma passait alors le circuit
        en va-et-vient, et le devis portait 89 m de navette pour sept
        interrupteurs simples. Le point se relie à la seule commande murale
        de la pièce, posée à l'instant ou déjà là.
      */
      const commandesIci = [
        ...dedans.filter((f) => COMMANDES_MURALES.includes(f.kind)),
        ...fixtures.slice(avantInter).filter((f) => COMMANDES_MURALES.includes(f.kind)),
      ];
      ceiling.push({
        id: input.id('dcl'),
        kind: 'dcl',
        roomId: room.id,
        // La bouche de VMC ou la caméra tient parfois déjà le centre.
        at: centre,
        ...(commandesIci.length === 1 ? { commands: [commandesIci[0].id] } : {}),
      });
      pose.push('1 point lumineux');
    }
    if (pose.length > 0) {
      rapport.push(`${room.name || USE_LABEL[use]} : ${pose.join(', ')}`);
    }
  }

  return {
    fixtures,
    ceiling,
    liens,
    rapport,
    conforme: fixtures.length === 0 && ceiling.length === 0 && liens.length === 0,
  };
}

/** Le plan tel qu'il est à l'écran : ce qu'il faut pour poser UNE fois. */
export interface ContexteCorrection {
  rooms: (RoomInput & { kind?: RoomKind | null; interieur: Pt })[];
  walls: WallSeg[];
  openings: WallSeg[];
  objects: {
    width: number;
    depth: number;
    height: number;
    transform: number[];
    roomId?: string;
    category?: string;
  }[];
  fixtures: Fixture[];
  /** Le plafond : pour relier ce qu'on pose à ce qui l'allume (ou qu'il allume). */
  ceiling?: CeilingFixture[];
  id: (prefixe: string) => string;
}

/** L'écart d'un appareil de plafond à celui qui tient déjà le centre (m). */
const ECART_AU_PLAFOND = 0.5;

/**
 * LE CENTRE, OU À CÔTÉ S'IL EST PRIS : le détecteur de fumée arrivait
 * exactement sur le point lumineux, et l'appui n'en prenait
 * qu'un des deux. Et jamais dans un volume qui l'interdit : sous un plafond
 * bas, le centre d'une petite salle d'eau est au-dessus de la douche. `null`
 * quand toute la pièce y est : on n'y pose rien.
 */
function placeAuPlafond(
  room: RoomInput & { interieur: Pt },
  ceiling: readonly CeilingFixture[],
  kind: CeilingFixture['kind'],
  walls: WallSeg[],
  zones: WetZone[],
): Pt | null {
  const h = zones.length > 0 ? hauteurDeLaPiece({ walls, hauteur: room.hauteur }) : 0;
  const admis = (p: Pt) => {
    const v = zones.length > 0 ? volumeAt(p, h, zones) : null;
    return v === null || volumeVerdict(kind, v).allowed;
  };
  const libre = (p: Pt) =>
    ceiling.every((c) => Math.hypot(c.at.x - p.x, c.at.z - p.z) > ECART_AU_PLAFOND - 0.05) && admis(p);
  const c = room.interieur;
  const autour = (zones.length > 0 ? [1, 2, 3] : [1]).flatMap((tour) =>
    [0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({
      x: c.x + tour * ECART_AU_PLAFOND * Math.cos((k * Math.PI) / 4),
      z: c.z + tour * ECART_AU_PLAFOND * Math.sin((k * Math.PI) / 4),
    })),
  );
  const dedans = (p: Pt) => (room.outline?.length ?? 0) < 3 || pointInPolygon(p, room.outline!);
  const place = [c, ...autour].find((p) => libre(p) && dedans(p)) ?? (admis(c) ? c : null);
  return place && { ...place };
}

/** Les commandes murales qui donnent dans la pièce : le contrôle les compte ainsi. */
function commandesDeLaPiece(roomId: string, ctx: ContexteCorrection): Fixture[] {
  const place = fixturePlacement(ctx.fixtures, ctx.walls, ctx.rooms);
  return ctx.fixtures.filter((f) => COMMANDES_MURALES.includes(f.kind) && place.get(f.id) === roomId);
}

/**
 * CORRIGE UN CONSTAT — un seul, celui que le doigt vient de désigner.
 *
 * « Normes auto » refait tout le logement d'un coup ; ici on guide : le
 * contrôle liste ce qui manque, et chaque ligne se règle d'un appui. Même
 * règles de pose que l'auto — hors meubles, hors menuiseries, loin des
 * angles — mais UNE pose à la fois, pour que l'électricien voie ce qui
 * vient d'arriver sur son plan.
 *
 * Retourne ce qu'il faut AJOUTER, ou `null` quand aucun mur n'offre de
 * place : mentir en posant dans un angle serait pire que d'avouer.
 */
export function corrigerConstat(
  fix: ElecFix,
  roomId: string | undefined,
  ctx: ContexteCorrection,
): { fixtures: Fixture[]; ceiling: CeilingFixture[]; liens?: LienAuto[] } | null {
  /*
    Deux gestes ne POSENT rien : la remise à hauteur d'un appareil et la
    remontée d'un linteau. Ils se règlent sur l'élément lui-même, et c'est
    l'écran qui les porte — lui seul tient le magasin.
  */
  if (fix.type === 'hauteur' || fix.type === 'linteau') return null;

  if (fix.type === 'plafond') {
    /*
      Où poser ce qui va au plafond ? Dans la pièce du constat quand il en
      vise une. Le DAAF du logement, lui, n'en vise aucune : la norme le
      met dans la circulation qui dessert les chambres — à défaut, la plus
      grande pièce qui ne soit ni cuisine ni salle d'eau, où les vapeurs
      le feraient hurler pour rien.
    */
    let room = roomId ? ctx.rooms.find((r) => r.id === roomId) : undefined;
    if (!room) {
      const usede = (r: RoomInput) => roomUse(r.name, r.kind);
      room =
        ctx.rooms.find((r) => usede(r) === 'circulation') ??
        [...ctx.rooms]
          .filter((r) => usede(r) !== 'cuisine' && usede(r) !== 'sdb')
          .sort((a, b) => b.area - a.area)[0];
    }
    if (!room) return null;
    /*
      LE POINT POSÉ S'ALLUME — peaufinage ÉLECTRICITÉ : « Poser le DCL » le
      laissait sans commande, et le contrôle enchaînait aussitôt sur « point
      lumineux sans commande ». Relié à la seule commande de la pièce, comme
      le fait « Normes auto ».
    */
    const commandes = CEILINGS[fix.kind].commandable ? commandesDeLaPiece(room.id, ctx) : [];
    const { wallIds } = room;
    const at = placeAuPlafond(
      room,
      ctx.ceiling ?? [],
      fix.kind,
      ctx.walls.filter((w) => wallIds.includes(w.id)),
      wetZones(meublesDeLaPiece(ctx.objects, room, ctx.rooms), solDesMurs(ctx.walls)),
    );
    if (!at) return null;
    return {
      fixtures: [],
      ceiling: [
        {
          id: ctx.id(fix.kind),
          kind: fix.kind,
          roomId: room.id,
          at,
          ...(commandes.length === 1 ? { commands: [commandes[0].id] } : {}),
        },
      ],
    };
  }

  /*
    LA PRISE D'UN APPAREIL SE POSE DERRIÈRE LUI — revue « Gérard » : les
    trois circuits spécialisés et la cuisson cherchaient une place « hors
    meubles », et une cuisine équipée n'en a aucune : « 0 sur 3 » restait
    après « Normes auto ». Le lave-vaisselle, le lave-linge, le four, la
    plaque relevés appellent leur prise derrière eux, sur le mur qui les
    porte — où qu'ils soient : le lave-linge est souvent en salle d'eau.
  */
  const kindAppareil = fix.kind === 'prise20' || fix.kind === 'prise32' ? fix.kind : null;
  const appareil = fix.type === 'poser' && kindAppareil !== null;
  if (appareil && kindAppareil) {
    const { pose: derriere, auBordDeLEau } = derriereUnAppareil(kindAppareil, fix.height, roomId, ctx);
    if (derriere) return { fixtures: [derriere], ceiling: [] };
    /*
      LA MACHINE COLLÉE À LA DOUCHE GARDE SON CONSTAT : une 20 A sans nom,
      posée ailleurs à sa place, le faisait taire alors que le lave-linge
      n'avait toujours rien pour se brancher.
    */
    // Le compte du contrôle : deux dans un studio, trois ailleurs.
    const exiges = (fix.type === 'poser' && fix.exiges) || 3;
    const attend = kindAppareil === 'prise32' ? exiges : ctx.fixtures.filter(estSpecialise).length + auBordDeLEau;
    if (auBordDeLEau > 0 && attend >= exiges) return null;
  }

  // Poser au mur : les pièces candidates, la visée d'abord, puis toutes —
  // le tableau du logement n'a pas de pièce attitrée, il va où il y a de
  // la place, de préférence en dégagement. Jamais dehors.
  // La RJ45, elle, va où l'on branche la box et le téléviseur : au séjour,
  // puis en chambre ou au bureau. Rangée comme le tableau, elle partait
  // dans l'entrée.
  const candidates = roomId
    ? ctx.rooms.filter((r) => r.id === roomId)
    : [...ctx.rooms]
        .filter((r) => {
          const use = roomUse(r.name, r.kind);
          // Le tableau ne va jamais dans une pièce d'eau, même s'il n'y a
          // qu'elle : le contrôle le déclarait interdit aussitôt posé.
          return use !== 'exterieur' && !(fix.kind === 'tableau' && (use === 'sdb' || use === 'wc'));
        })
        .sort((a, b) => {
          const rang = (r: RoomInput) => {
            const use = roomUse(r.name, r.kind);
            if (fix.kind !== 'rj45') return use === 'circulation' ? 0 : 1;
            return use === 'sejour' ? 0 : use === 'chambre' || use === 'bureau' ? 1 : 2;
          };
          return rang(a) - rang(b);
        });
  for (const room of candidates) {
    const murs = ctx.walls.filter((w) => room.wallIds.includes(w.id) && !estGardeCorps(w));
    if (murs.length === 0) continue;
    if (fix.kind === 'rj45' && roomUse(room.name, room.kind) === 'sejour') {
      const siens = ctx.objects.filter((o) => !o.roomId || o.roomId === room.id);
      const contre = contreLaRj(murs, ctx.openings, siens, ctx.fixtures, room.interieur, solDesMurs(ctx.walls));
      if (contre) {
        const { wall, ...place } = contre;
        return { fixtures: [{ id: ctx.id('rj45'), kind: 'rj45', wallId: wall.id, ...place }], ceiling: [] };
      }
    }
    /*
      Une prise d'appareil sans appareil relevé va au-dessus du meuble bas —
      mais jamais derrière un meuble haut (revue « Nadia » : une 20 A
      derrière le réfrigérateur de 1,80 m, inaccessible). À 1,10 m, seul ce
      qui monte plus haut cache la place : `placesLibres` le sait.
    */
    const objets = ctx.objects.filter((o) => !o.roomId || o.roomId === room.id);
    let hauteur = fix.height ?? FIXTURES[fix.kind].std;
    let places = placesLibres(
      murs,
      ctx.openings,
      objets,
      ctx.fixtures,
      room.interieur,
      hauteur,
      solDesMurs(ctx.walls),
    );
    // « Poser PC 110 » en cuisine : au-dessus du plan relevé, s'il y en a un.
    if (
      fix.kind === 'prise' &&
      hauteur >= 0.9 &&
      estCuisine(room.name, room.kind, !!room.equipeeCuisine || equipeeEnCuisine(room.outline, objets))
    ) {
      const plans = new Map<string, Worktop[]>();
      for (const w of murs) {
        const p = plansDuMur(w, room.interieur, objets, true, solDesMurs(ctx.walls));
        if (p.length > 0) plans.set(w.id, p);
      }
      const libres = [...plans.values()].flat().filter((w) => !w.nature);
      if (libres.length > 0) {
        hauteur = Math.round((Math.max(...libres.map((w) => w.height)) + 0.2) * 100) / 100;
        places = auDroitDesPlans(
          placesLibres(murs, ctx.openings, objets, ctx.fixtures, room.interieur, hauteur, solDesMurs(ctx.walls), ECART_AU_PLAN),
          plans,
        );
      }
    }
    /*
      LA PLACE DOIT ÊTRE PERMISE — revue « Nadia », électricienne : la passe
      qui complète posait une prise en volume 2 de la salle de bains, que le
      contrôle déclarait aussitôt « interdit ». Même refus que la première
      passe ; et jamais sur un mur plus bas que la pose (une jambette de
      1,00 m sous un interrupteur à 1,10 m).
    */
    const zones = wetZones(meublesDeLaPiece(ctx.objects, room, ctx.rooms), solDesMurs(ctx.walls));
    let place: ReturnType<typeof prendre> = null;
    const commande = COMMANDES_MURALES.includes(fix.kind);
    // Une commande se pose à l'entrée, côté poignée (voir `aCoteDeLaPorte`).
    if (commande) {
      const pres = aCoteDeLaPorte(room, ctx.openings, ctx.walls, ctx.rooms, places);
      if (pres && pres.wall.height >= hauteur + 0.1 && !interditParLEau(fix.kind, pres, hauteur, zones)) place = pres;
    }
    for (let essai = 0; essai < 24 && !place; essai++) {
      const p = prendre(places);
      if (!p) break;
      if (p.wall.height < hauteur + 0.1) continue;
      if (interditParLEau(fix.kind, p, hauteur, zones)) continue;
      place = p;
      break;
    }
    if (!place) continue;
    const id = ctx.id(fix.kind);
    /*
      L'INTERRUPTEUR POSÉ ALLUME LES POINTS QUI ATTENDAIENT — peaufinage
      ÉLECTRICITÉ : « point lumineux sans commande » se corrige d'un appui,
      et le point se relie à l'interrupteur qu'on vient de poser.
    */
    const liens: LienAuto[] = commande
      ? (ctx.ceiling ?? [])
          .filter((c) => c.roomId === room.id && CEILINGS[c.kind].commandable && (c.commands ?? []).length === 0)
          .map((c) => ({ ceilingId: c.id, commandeId: id }))
      : [];
    return {
      fixtures: [
        {
          id,
          kind: fix.kind,
          wallId: place.wall.id,
          along: place.along,
          height: hauteur,
          side: place.side,
        },
      ],
      ceiling: [],
      ...(liens.length > 0 ? { liens } : {}),
    };
  }
  return null;
}

/** Le sigle de l'appareil relevé, écrit dans le rond du symbole. */
export function sigleDe(categorie: string): string | undefined {
  if (/dishwasher/i.test(categorie)) return 'LV';
  if (/dryer/i.test(categorie)) return 'SL';
  if (/washer/i.test(categorie)) return 'LL';
  if (/oven/i.test(categorie)) return 'FO';
  if (/stove|cooktop/i.test(categorie)) return 'PL';
  return undefined;
}

/** Ce que chaque prise d'appareil dessert. */
const APPAREILS: Record<'prise20' | 'prise32', RegExp> = {
  prise20: /dishwasher|washer|dryer|oven/i,
  prise32: /stove|cooktop/i,
};

/**
 * Où se décaler derrière l'appareil quand son milieu est pris : une main de
 * côté, puis jusqu'à son flanc — à vingt centimètres, le lave-linge voisin
 * d'une douche était encore dans ses volumes.
 */
export const DECALAGES = [0, 0.2, -0.2, 0.3, -0.3, 0.4, -0.4];

/**
 * À QUELLE HAUTEUR POSER LA PRISE DE CET APPAREIL. Ce qui se glisse sous un
 * plan de travail se branche en plinthe, à la hauteur des autres prises : à
 * 1,10 m, la 20 A du lave-vaisselle tombait sur la crédence. Le lave-linge et
 * le sèche-linge gardent 1,10 m, au-dessus de la machine, comme le four en
 * colonne. La fiche de la pièce (`circuitsDesAppareils`) pose à la même.
 */
export function hauteurDerriere(
  kind: 'prise20' | 'prise32',
  o: { height: number; transform: number[]; category?: string },
  sol: number,
): number {
  const dessus = o.transform[13] + o.height / 2 - sol;
  const sousPlan = /dishwasher/i.test(o.category ?? '') || (/oven/i.test(o.category ?? '') && dessus <= 1.02);
  return kind === 'prise20' && sousPlan ? H_PRISE : FIXTURES[kind].std;
}

/**
 * Derrière quel appareil, encore sans sa prise, poser celle-ci : le mur de
 * sa pièce le plus proche de lui, au droit de son milieu — ou juste à côté,
 * ou sur le mur suivant, quand la place est prise par une baie ou un
 * appareil. `pose` nulle : aucun appareil relevé ne l'attend, ou n'a de
 * place ; `auBordDeLEau` compte ceux que seule la douche ou la baignoire prive
 * de leur prise.
 */
function derriereUnAppareil(
  kind: 'prise20' | 'prise32',
  hauteurVoulue: number | undefined,
  roomId: string | undefined,
  ctx: ContexteCorrection,
): { pose: Fixture | null; auBordDeLEau: number } {
  let auBordDeLEau = 0;
  const pieces = roomId ? [...ctx.rooms.filter((r) => r.id === roomId), ...ctx.rooms.filter((r) => r.id !== roomId)] : ctx.rooms;
  const sol = solDesMurs(ctx.walls);
  for (const room of pieces) {
    const murs = ctx.walls.filter((w) => room.wallIds.includes(w.id) && !estGardeCorps(w));
    if (murs.length === 0) continue;
    const zones = wetZones(meublesDeLaPiece(ctx.objects, room, ctx.rooms), sol);
    for (const o of ctx.objects) {
      if (o.roomId !== room.id || !APPAREILS[kind].test(o.category ?? '') || estMicroOndes(o)) continue;
      const c = { x: o.transform[12], z: o.transform[14] };
      const usage = sigleDe(o.category ?? '');
      const height = hauteurVoulue ?? hauteurDerriere(kind, o, sol);
      const proches = murs
        .map((wall) => ({ wall, L: segLength(wall), ...pointOnSeg(c, wall.a, wall.b) }))
        .filter((m) => m.L >= 0.3 && m.dist <= Math.max(o.width, o.depth) / 2 + 0.4)
        .sort((a, b) => a.dist - b.dist);
      const auMur = (m: (typeof proches)[number], decalage: number) =>
        Math.min(m.L - 0.15, Math.max(0.15, m.t * m.L + decalage));
      // Déjà servi : une prise de cette nature au droit de l'appareil — sauf
      // si son sigle la donne à la machine d'à côté.
      const servi = ctx.fixtures.some(
        (f) =>
          f.kind === kind &&
          (!f.usage || f.usage === usage) &&
          proches.some((m) => m.wall.id === f.wallId && Math.abs(f.along - auMur(m, 0)) < 0.6),
      );
      if (servi) continue;
      let mouille = false;
      for (const m of proches) {
        const u = { x: (m.wall.b.x - m.wall.a.x) / m.L, z: (m.wall.b.z - m.wall.a.z) / m.L };
        const nrm = perpOf(u);
        const mil = { x: (m.wall.a.x + m.wall.b.x) / 2, z: (m.wall.a.z + m.wall.b.z) / 2 };
        const side: 1 | -1 = (room.interieur.x - mil.x) * nrm.x + (room.interieur.z - mil.z) * nrm.z >= 0 ? 1 : -1;
        for (const decalage of DECALAGES) {
          const along = auMur(m, decalage);
          const occupee = ctx.fixtures.some(
            (f) =>
              f.wallId === m.wall.id &&
              f.side === side &&
              Math.abs(f.height - height) <= HAUTEUR_VOISINE &&
              Math.abs(f.along - along) < ECART_AU_PLAN,
          );
          if (occupee) continue;
          const pose: Fixture = { id: '', kind, wallId: m.wall.id, along, height, side, ...(usage ? { usage } : {}) };
          // La baie et le coffre du volet, jugés par le contrôle lui-même :
          // sans pièce donnée, il ne dit que ce qui tombe dans le vide.
          if (constatsDePose([m.wall], ctx.openings, [], [pose]).length > 0) continue;
          if (interditParLEau(kind, { wall: m.wall, along, side }, height, zones)) {
            mouille = true;
            continue;
          }
          return { pose: { ...pose, id: ctx.id(kind) }, auBordDeLEau };
        }
      }
      if (mouille) auBordDeLEau += 1;
    }
  }
  return { pose: null, auBordDeLEau };
}

/**
 * « NORMES AUTO » NE LAISSE PAS SES PROPRES ALERTES — revue « Nicolas » :
 * après l'appui restaient « cuisine 0/4 au-dessus du plan », « aucun
 * détecteur de fumée », « aucun tableau ». Ce que le contrôle sait corriger
 * d'un appui (une pose au mur, un appareil au plafond), on le corrige ici
 * aussi, constat après constat, jusqu'à ce que plus rien ne se règle.
 *
 * `verifier` rend les constats du plan tel qu'il serait : l'écran seul a de
 * quoi les calculer. Une pose qui ne fait pas bouger son constat est
 * reprise aussitôt, et le constat laissé à l'électricien : on ne sème pas
 * d'appareils inutiles.
 */
export function completerAuxNormes(
  ctx: ContexteCorrection & { ceiling: CeilingFixture[] },
  verifier: (
    fixtures: Fixture[],
    ceiling: CeilingFixture[],
  ) => { message: string; roomId?: string; fix?: ElecFix }[],
  max = 30,
): { fixtures: Fixture[]; ceiling: CeilingFixture[]; liens: LienAuto[]; poses: string[] } {
  let fixtures = ctx.fixtures;
  let ceiling = ctx.ceiling;
  const ajoutsF: Fixture[] = [];
  const ajoutsC: CeilingFixture[] = [];
  const liens: LienAuto[] = [];
  const poses: string[] = [];
  const laisses = new Set<string>();
  let dernier: { message: string; nf: number; nc: number; nl: number } | null = null;
  for (let k = 0; k < max; k++) {
    const c = verifier(fixtures, ceiling).find(
      (i) => i.fix && (i.fix.type === 'poser' || i.fix.type === 'plafond') && !laisses.has(i.message),
    );
    if (!c?.fix) break;
    if (dernier && c.message === dernier.message) {
      // La pose n'a rien changé : on la reprend, et l'on passe au suivant.
      ajoutsF.splice(ajoutsF.length - dernier.nf, dernier.nf);
      ajoutsC.splice(ajoutsC.length - dernier.nc, dernier.nc);
      fixtures = fixtures.slice(0, fixtures.length - dernier.nf);
      ceiling = ceiling.slice(0, ceiling.length - dernier.nc);
      liens.splice(liens.length - dernier.nl, dernier.nl);
      poses.pop();
      laisses.add(c.message);
      dernier = null;
      continue;
    }
    const res = corrigerConstat(c.fix, c.roomId, { ...ctx, fixtures, ceiling });
    if (!res || res.fixtures.length + res.ceiling.length === 0) {
      laisses.add(c.message);
      dernier = null;
      continue;
    }
    fixtures = [...fixtures, ...res.fixtures];
    const nouveauxLiens = res.liens ?? [];
    // Le contrôle suivant voit le point relié : il ne le redemande pas.
    ceiling = [...ceiling, ...res.ceiling].map((cl) => {
      const l = nouveauxLiens.filter((x) => x.ceilingId === cl.id);
      return l.length > 0 ? { ...cl, commands: [...(cl.commands ?? []), ...l.map((x) => x.commandeId)] } : cl;
    });
    ajoutsF.push(...res.fixtures);
    ajoutsC.push(...res.ceiling);
    liens.push(...nouveauxLiens);
    poses.push(c.fix.label);
    dernier = { message: c.message, nf: res.fixtures.length, nc: res.ceiling.length, nl: nouveauxLiens.length };
  }
  return { fixtures: ajoutsF, ceiling: ajoutsC, liens, poses };
}
