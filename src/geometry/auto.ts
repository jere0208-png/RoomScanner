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
  ENTRAXE,
  FIXTURES,
  USAGES,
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
import { estGardeCorps, hauteurDeLaPiece, niveauDe, pointOnSeg, segLength, perpOf, solDesMurs } from './floorplan';
import { aDeuxVantaux, glisse } from './modelesOuvertures';
import { meublesDeLaPiece, volumeAt, volumeVerdict, wetZones, type WetZone } from './volumes';
import { basDuVide, creuxDepuisA, entames } from './murPlein';
import { battantsDesPortes } from './passage';
import { CEILINGS, estLuminaire } from './ceiling';
import { centreDe, derriereUnePorte, dessusDe, devantLeMur, empriseAuMur, lireLeMur, surLeMur, type MeublePose } from './faitsDePiece';
import { equiperLaPiece, interrupteurDuLit, type PieceAEquiper } from './placementElec';
import { placeDuFrigo, placeDuLaveLinge, placeDuTableau } from './pansDegages';
import { PREFIXE, SECONDE } from './origineDesLampes';
import { ACCES_ELOIGNES, H_PLUS_BAS, H_PLUS_HAUT, RECUL_VOLET } from './reperesPlacement';
import {
  constatsDePose,
  equipeeEnCuisine,
  estCuisine,
  estSpecialise,
  exigencesDeLaPiece,
  nombreDePrincipales,
  rj45DuLogement,
  fixturePlacement,
  usageDe,
  USE_LABEL,
  worktopsOnWall,
  type ElecFix,
  type RoomInput,
  type RoomUse,
  type Worktop,
} from './nfc15100';
import type { RoomKind } from './furniture';
import { alimentationDe, brancher, dessert, sousLEvier, type Appareil, type Branchement, type PlaceDePrise } from './branchements';

/** Hauteurs d'axe, en mètres — celles qu'on relève sur un chantier. */
const H_PRISE = 0.25;
const H_RJ = 0.25;
const H_INTER = 1.1;
/** Écart minimal à un angle, à une menuiserie, à un appareil déjà posé. */
const BORD = 0.2;
const ECART = 0.3;
/** Au-delà de cet écart de hauteur, deux appareils ne se gênent pas : la plinthe et la crédence. */
const HAUTEUR_VOISINE = 0.5;

/** Un point lumineux ou une applique DÉJÀ posé, à relier à une commande posée (ou déjà là). */
export interface LienAuto {
  ceilingId: string;
  commandeId: string;
  /** La commande qu'elle quitte : son groupe de lampes a maintenant la sienne. */
  aLaPlaceDe?: string;
}

/** Les liens d'un point, une fois la pose faite ; rien quand elle ne le touche pas. */
export function liensApres(x: { id: string; commands?: string[] }, liens: LienAuto[]): { commands?: string[] } {
  const siens = liens.filter((l) => l.ceilingId === x.id);
  if (siens.length === 0) return {};
  const quittees = siens.map((l) => l.aLaPlaceDe);
  return { commands: [...new Set([...(x.commands ?? []).filter((c) => !quittees.includes(c)), ...siens.map((l) => l.commandeId)])] };
}

export interface PoseAuto {
  fixtures: Fixture[];
  ceiling: CeilingFixture[];
  /** Les points lumineux déjà au plan qu'on relie à l'interrupteur posé. */
  liens: LienAuto[];
  /** Les interrupteurs déjà au plan, tels qu'ils deviennent : on vient de leur poser un va-et-vient. */
  changes: Fixture[];
  /** Ce qu'on a posé, pièce par pièce, en clair. */
  rapport: string[];
  /** Rien à faire : tout était déjà conforme. */
  conforme: boolean;
  /** À quoi sert chaque appareil posé, en un mot (« Lit », « Plan de travail ») : le plan l'écrit à côté. */
  pour: Map<string, string>;
}

interface MurLibre {
  wall: WallSeg;
  len: number;
  /** Les intervalles où l'on peut poser, en mètres depuis l'extrémité `a`. */
  libres: [number, number][];
  side: 1 | -1;
}

/** Retire un intervalle occupé d'une liste d'intervalles libres. */
function retirer(libres: [number, number][], a: number, b: number, mini = 0.12): [number, number][] {
  const out: [number, number][] = [];
  for (const [x0, x1] of libres) {
    if (b <= x0 || a >= x1) {
      out.push([x0, x1]);
      continue;
    }
    if (a > x0) out.push([x0, Math.min(a, x1)]);
    if (b < x1) out.push([Math.max(b, x0), x1]);
  }
  return out.filter(([x0, x1]) => x1 - x0 > mini);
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
  /** L'écart gardé avec les angles. */
  bord = BORD,
  /** Sous une fenêtre aussi, quand la plaque tient dans l'allège. Sans le dire, on garde la place du radiateur et des rideaux. */
  allege = false,
  /** Tous les murs du niveau : une porte à galandage percée dans le morceau d'à côté se range peut-être dans celui-ci. */
  walls: readonly WallSeg[] = murs,
): MurLibre[] {
  // Au plus serré, une bande de vingt-deux centimètres entre deux baies porte encore une boîte.
  const mini = bord < BORD ? 0.005 : undefined;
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
      let libres: [number, number][] = [[bord, len - bord]];
      // Les menuiseries de ce mur : on ne pose pas dans un tableau.
      for (const o of openings) {
        const proj = (p: Pt) => (p.x - wall.a.x) * u.x + (p.z - wall.a.z) * u.z;
        const perp = (p: Pt) => Math.abs((p.x - wall.a.x) * n.x + (p.z - wall.a.z) * n.z);
        if (perp(o.a) > 0.25 || perp(o.b) > 0.25) continue;
        const t0 = Math.min(proj(o.a), proj(o.b));
        const t1 = Math.max(proj(o.a), proj(o.b));
        if (allege && basDuVide(o, sol) >= hauteur + 0.08) continue;
        libres = retirer(libres, t0 - 0.1, t1 + 0.1, mini);
      }
      // Ni là où une porte à galandage se range, jusqu'à son linteau.
      for (const c of creuxDepuisA(wall, walls, openings)) {
        if (c.caisson && c.y1 > hauteur - 0.08) libres = retirer(libres, c.x0 - 0.1, c.x1 + 0.1, mini);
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
        libres = retirer(libres, t - demiU - 0.05, t + demiU + 0.05, mini);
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

/**
 * OÙ CHERCHER, DANS L'ORDRE, quand la hauteur d'office n'a plus de place : sous une
 * fenêtre, puis plus bas, puis plus haut, dans ce que la norme permet. Une commande,
 * un tableau, une prise d'appareil gardent leur hauteur : on les cherche à la main là.
 */
function hauteursPermises(kind: FixtureKind, office: number, plusHaut = true): { h: number; allege: boolean }[] {
  const ici = [false, true].map((allege) => ({ h: office, allege }));
  if (office > 0.5 || kind === 'prise20' || kind === 'prise32' || COMMANDES_MURALES.includes(kind) || !(socketsOf(kind) > 0 || rjOf(kind) > 0 || kind === 'tv')) return ici;
  return [...ici, ...[...H_PLUS_BAS, ...(plusHaut ? H_PLUS_HAUT : [])].map((h) => ({ h, allege: true }))];
}

/** L'écart gardé entre deux prises d'un plan de travail. */
const ECART_AU_PLAN = 0.15;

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
  /** Cette place se refuse : on essaie la suivante, et on ne réserve rien. */
  admis: (p: { wall: WallSeg; along: number; side: 1 | -1 }) => boolean = () => true,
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
    const cote = (apres: boolean, recul: number) => (apres ? t1 + recul : t0 - recul);
    const cotePoignee = cote(poigneeApres, RECUL);
    const coteGond = cote(!poigneeApres, RECUL);
    // Le vantail qui s'ouvre DANS la pièce cache le côté du gond.
    const ouvreIci =
      !!b &&
      (b.ouvert.x - b.pivot.x) * (room.interieur.x - b.pivot.x) +
        (b.ouvert.z - b.pivot.z) * (room.interieur.z - b.pivot.z) >
        0;
    // Deux panneaux s'écartent, un de chaque côté : l'interrupteur va au bout de leur course.
    const course = coulisse && aDeuxVantaux(o) ? (t1 - t0) / 2 : 0;
    const essais: number[] = course ? [t1 + course + RECUL, t0 - course - RECUL] : !coulisse && (aDeuxVantaux(o) || !ouvreIci) ? [cotePoignee, coteGond] : [cotePoignee];
    // Peu de mur après la porte : on le serre au chambranle avant d'aller ailleurs.
    if (!coulisse) essais.push(cote(poigneeApres, 0.15));
    for (const along of essais) {
      if (!m.libres.some(([x0, x1]) => along >= x0 && along <= x1) || !admis({ wall: m.wall, along, side: m.side })) continue;
      m.libres = retirer(m.libres, along - ECART, along + ECART);
      return { wall: m.wall, along, side: m.side };
    }
  }
  return null;
}

/** Cette baie est percée dans ce mur : sur sa ligne, dans sa longueur. */
function estPerceDans(o: WallSeg, wall: WallSeg): boolean {
  const L = segLength(wall) || 1;
  const p = pointOnSeg({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }, wall.a, wall.b);
  return p.dist < 0.25 && p.t * L > 0 && p.t * L < L;
}

type PlaceDeCommande = Pick<Fixture, 'kind' | 'wallId' | 'along' | 'height' | 'side'>;

type MeubleAuSol = { width: number; depth: number; transform: number[]; category?: string };
/** Ce point du sol est sous un meuble. */
const sousUnMeuble = (objets: MeubleAuSol[], p: Pt): boolean =>
  objets.some(({ width, depth, transform: t }) => {
    const [dx, dz] = [p.x - t[12], p.z - t[14]];
    const yaw = Math.atan2(t[2], t[0]);
    return Math.abs(dx * Math.cos(yaw) + dz * Math.sin(yaw)) < width / 2 + 0.02 && Math.abs(-dx * Math.sin(yaw) + dz * Math.cos(yaw)) < depth / 2 + 0.02;
  });

/** Les places d'un interrupteur : la voiture n'en cache aucune, elle s'en va. */
const placesDeCommande =
  (murs: WallSeg[], plan: { walls: WallSeg[]; openings: WallSeg[] }, objets: Parameters<typeof placesLibres>[2], fixtures: Fixture[], interieur: Pt, sol: number) => (bord: number) =>
    placesLibres(murs, plan.openings, objets.filter((o) => o.category !== 'voiture'), fixtures, interieur, H_INTER, sol, ECART, bord, false, plan.walls);

type Place = Pick<Fixture, 'wallId' | 'along' | 'height' | 'side'>;
/**
 * LA PLACE D'UN SECOND MÉCANISME à côté de chacune de ces commandes, sous la
 * même plaque. Il en faut à toutes : un va-et-vient a deux bouts. `null` sinon.
 */
function secondesCommandes(
  commandes: Place[],
  ici: {
    murs: WallSeg[];
    walls: WallSeg[];
    openings: WallSeg[];
    objets: Parameters<typeof placesLibres>[2];
    fixtures: Fixture[];
    interieur: Pt;
    sol: number;
    permis: (kind: FixtureKind, wall: WallSeg, along: number, side: 1 | -1, height: number) => boolean;
  },
): Place[] | null {
  const out = commandes.flatMap((c): Place[] => {
    const mur = placesLibres(ici.murs.filter((w) => w.id === c.wallId), ici.openings, ici.objets.filter((o) => o.category !== 'voiture'), [], ici.interieur, c.height, ici.sol, ECART, 0.1, false, ici.walls)[0];
    if (!mur || mur.side !== c.side) return [];
    const along = [c.along + ENTRAXE, c.along - ENTRAXE].find(
      (t) =>
        mur.libres.some(([x0, x1]) => t >= x0 - 1e-6 && t <= x1 + 1e-6) &&
        ici.permis('va', mur.wall, t, mur.side, c.height) &&
        !ici.fixtures.some((f) => f.wallId === c.wallId && f.side === c.side && Math.abs(f.along - t) < ENTRAXE - 0.001 && Math.abs(f.height - c.height) < ENTRAXE),
    );
    return along === undefined ? [] : [{ wallId: c.wallId, along, height: c.height, side: c.side }];
  });
  return out.length === commandes.length ? out : null;
}

/** Met chaque second mécanisme sous la plaque du premier, et les rend. */
function plaquesDoubles(commandes: Fixture[], voisines: Place[], id: (prefixe: string) => string): Fixture[] {
  return commandes.map((c, i) => {
    c.group ??= id('pl');
    return { id: id(SECONDE), kind: 'va', ...voisines[i], group: c.group };
  });
}

/**
 * LES COMMANDES D'UNE PIÈCE QUI N'EN A PAS : à l'entrée, côté poignée ; et à
 * l'autre accès quand il est loin. Un séjour ou un couloir se traverse : avec
 * une seule commande, on revenait éteindre dans le noir. Le contrôle le dit au
 * même seuil (« deux accès éloignés »).
 *
 * UNE SEULE RÈGLE pour « Normes auto », les idées d'éclairage et « Poser
 * l'interrupteur » : chacun avait la sienne, et la porte près d'un angle
 * envoyait l'interrupteur derrière la tête de lit, à quatre mètres.
 */
function commandesDEntree(
  room: RoomInput & { interieur: Pt },
  use: RoomUse,
  input: { openings: WallSeg[]; walls: WallSeg[]; rooms: (RoomInput & { kind?: RoomKind | null })[] },
  lesPlaces: (bord: number) => MurLibre[],
  permis: (kind: FixtureKind, wall: WallSeg, along: number, side: 1 | -1, height: number) => boolean,
  objets: MeubleAuSol[],
  bord = BORD,
): PlaceDeCommande[] & { acces?: number } {
  const places = lesPlaces(bord);
  const battants = battantsDesPortes(input.openings, input.walls, input.rooms);
  // À 1,10 m un lit, un canapé, une table ne cachent rien ; mais on ne passe pas le bras par-dessus pour allumer.
  const genants = objets.filter((o) => /bed|sofa|table/.test(o.category ?? ''));
  const bon = (p: { wall: WallSeg; along: number; side: 1 | -1 } | null): PlaceDeCommande | null => {
    if (!p || p.wall.height < H_INTER + 0.1 || !permis('inter', p.wall, p.along, p.side, H_INTER)) return null;
    const mur = lireLeMur(p.wall, room.interieur);
    // Entre la porte ouverte et le mur d'équerre, il faut de quoi passer le bras : un demi-mètre.
    if ([0.1, 0.25].some((k) => derriereUnePorte(battants, devantLeMur(mur, p.along, k))) || [0.1, 0.4].some((k) => sousUnMeuble(genants, devantLeMur(mur, p.along, k)))) return null;
    return { kind: 'inter', wallId: p.wall.id, along: p.along, height: H_INTER, side: p.side };
  };
  const milieu = (o: WallSeg): Pt => ({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 });
  const siennes = input.openings.filter(
    (o) =>
      ((o.type === 'door' && !o.garage && !o.placard) || o.type === 'opening') &&
      input.walls.some((w) => room.wallIds.includes(w.id) && estPerceDans(o, w)),
  );
  if (siennes.length === 0) {
    // Aucune porte au relevé : on ne sait pas par où l'on entre. Le mur le plus dégagé, près
    // d'un angle, comme à côté d'une porte : au milieu, il prenait la place de la télévision.
    const pans = places.flatMap((m) => m.libres.map(([x0, x1]) => ({ m, x0, x1 }))).sort((p, q) => q.x1 - q.x0 - (p.x1 - p.x0));
    for (const { m, x0, x1 } of pans) {
      for (const along of m.len - x1 < x0 ? [x1, x0] : [x0, x1]) {
        const p = bon({ wall: m.wall, along, side: m.side });
        if (p) return Object.assign([p], { acces: 0 });
      }
    }
    return [];
  }
  /** À défaut de la place juste à côté : la plus proche de la poignée, donc souvent le mur d'équerre. */
  const auPlusPres = (o: WallSeg) => {
    const c = milieu(o);
    const vantail = battants.find((b) => b.id === o.id);
    const main = vantail?.ferme ?? c;
    // Ouverte en grand, la porte se rabat contre son mur : ce qu'elle y couvre ne sert qu'à défaut.
    const sousLeVantail = (p: Pt) => {
      if (!vantail) return false;
      const vers = (u: Pt, v: Pt) => (u.x - vantail.pivot.x) * (v.x - vantail.pivot.x) + (u.z - vantail.pivot.z) * (v.z - vantail.pivot.z);
      const long = vers(p, vantail.ferme) / vantail.r;
      return vers(vantail.ouvert, room.interieur) > 0 && long < 0 && long > -vantail.r - 0.05 && Math.abs(vers(p, vantail.ouvert) / vantail.r) < 0.2;
    };
    // Un meuble entre la porte et la main : derrière la vasque, la place est proche et pourtant mal commode.
    const contourne = (de: Pt, p: Pt) => [0.3, 0.45, 0.6, 0.75, 0.9].some((k) => sousUnMeuble(objets, { x: de.x + (p.x - de.x) * k, z: de.z + (p.z - de.z) * k }));
    let mieux: { wall: WallSeg; along: number; side: 1 | -1; d: number } | null = null as { wall: WallSeg; along: number; side: 1 | -1; d: number } | null;
    for (const m of places) {
      const mur = lireLeMur(m.wall, room.interieur);
      for (const [x0, x1] of m.libres) {
        for (let t = x0; t <= x1 + 1e-6; t += 0.05) {
          const p = devantLeMur(mur, t, 0.1);
          const d = Math.hypot(p.x - main.x, p.z - main.z) + (sousLeVantail(p) ? 10 : 0) + (contourne(c, p) ? 1 : 0);
          if (Math.hypot(p.x - c.x, p.z - c.z) > 2 || (mieux && d >= mieux.d)) continue;
          if (bon({ wall: m.wall, along: t, side: m.side })) mieux = { wall: m.wall, along: t, side: m.side, d };
        }
      }
    }
    return mieux;
  };
  /*
    DU CÔTÉ DE LA POIGNÉE — la porte contre l'angle, l'interrupteur passait
    derrière les gonds, à un mètre de la main, quand le mur d'équerre l'attendait
    à vingt centimètres. C'est là qu'un électricien pose sa boîte.
  */
  const versLaMain = (p: PlaceDeCommande | null): PlaceDeCommande | null => {
    if (!p) return null;
    const ici = (q: PlaceDeCommande) => devantLeMur(lireLeMur(input.walls.find((w) => w.id === q.wallId)!, room.interieur), q.along, 0.1);
    const loin = (o: WallSeg, q: PlaceDeCommande) => { const [m, x] = [milieu(o), ici(q)]; return Math.hypot(m.x - x.x, m.z - x.z); };
    const porte = [...siennes].sort((x, y) => loin(x, p) - loin(y, p))[0];
    const main = battants.find((b) => b.id === porte.id)?.ferme;
    if (!main || porte.type !== 'door' || glisse(porte) || aDeuxVantaux(porte)) return p;
    const bras = (q: PlaceDeCommande) => { const x = ici(q); return Math.hypot(main.x - x.x, main.z - x.z); };
    const autre = bras(p) > 0.6 ? bon(auPlusPres(porte)) : null;
    return autre && bras(autre) < bras(p) - 0.4 ? autre : p;
  };
  const a = (o: WallSeg) => versLaMain(bon(o.type === 'door' ? aCoteDeLaPorte(room, [o], input.walls, input.rooms, places, (p) => !!bon(p)) : null)) ?? bon(auPlusPres(o));
  const derriere = (o: WallSeg) => {
    const c = milieu(o);
    const L = segLength(o) || 1;
    const n = perpOf({ x: (o.b.x - o.a.x) / L, z: (o.b.z - o.a.z) / L });
    return input.rooms.find(
      (r) => r.id !== room.id && (r.outline?.length ?? 0) > 2 && [1, -1].some((s) => pointInPolygon({ x: c.x + n.x * s * 0.35, z: c.z + n.z * s * 0.35 }, r.outline!)),
    );
  };
  /** Un séjour s'allume du côté de l'entrée ou du couloir : la première porte venue pouvait être celle d'une chambre. */
  const duPassage = () => {
    if (use !== 'sejour' && use !== 'cuisine') return undefined;
    const vers = (o: WallSeg) => { const r = derriere(o); return r ? (usageDe(r) === 'circulation' ? 1 : 2) : 0; };
    return siennes.filter((o) => o.type === 'door' && vers(o) < 2).sort((x, y) => vers(x) - vers(y) || segLength(y) - segLength(x))[0];
  };
  /*
    UNE ENTRÉE S'ALLUME À LA PORTE DU LOGEMENT, celle derrière laquelle il n'y a
    pas de pièce : dans une entrée étroite, l'interrupteur se mettait à la porte
    du séjour, deux mètres plus loin, faute de place contre le chambranle.
  */
  const palier = use === 'circulation' ? siennes.filter((o) => o.type === 'door' && !derriere(o)).sort((x, y) => segLength(y) - segLength(x))[0] : duPassage();
  const premiere = (palier ? a(palier) : null) ?? versLaMain(bon(aCoteDeLaPorte(room, input.openings, input.walls, input.rooms, places, (p) => !!bon(p))));
  const parLa = premiere ? null : siennes.map(a).find((p) => p) ?? null;
  let entree = premiere ?? parLa;
  // Rien : on le serre à dix centimètres de l'angle. Dans une bande de quarante, un électricien pose sa boîte.
  if (!entree) return bord === BORD ? commandesDEntree(room, use, input, lesPlaces, permis, objets, 0.1) : [];
  // Ou bien loin de la porte, au fond derrière la fenêtre : la bande étroite près du chambranle vaut mieux.
  const ecart = (p: PlaceDeCommande) => {
    const q = devantLeMur(lireLeMur(input.walls.find((w) => w.id === p.wallId)!, room.interieur), p.along);
    return Math.min(...siennes.flatMap((o) => [o.a, o.b]).map((j) => Math.hypot(j.x - q.x, j.z - q.z)));
  };
  const bras = (p: PlaceDeCommande) => {
    const q = devantLeMur(lireLeMur(input.walls.find((w) => w.id === p.wallId)!, room.interieur), p.along);
    return Math.min(...siennes.flatMap((o) => battants.find((b) => b.id === o.id)?.ferme ?? [o.a, o.b]).map((j) => Math.hypot(j.x - q.x, j.z - q.z)));
  };
  if (bord === BORD && (ecart(entree) > 1 || bras(entree) > 0.9)) {
    const [serree] = commandesDEntree(room, use, input, lesPlaces, permis, objets, 0.1);
    if (serree && (ecart(serree) < ecart(entree) - 0.5 || bras(serree) < bras(entree) - 0.5)) entree = serree;
  }
  if (!['sejour', 'cuisine', 'circulation'].includes(use)) return [entree];
  /** Un placard, un balcon, des toilettes : on n'y entre pas pour traverser. */
  const mene = (o: WallSeg) => {
    if (use === 'circulation') return true;
    const autre = derriere(o);
    return !autre || !['exterieur', 'wc', 'sdb', 'autre'].includes(usageDe(autre));
  };
  const acces = siennes.filter(mene);
  const mur = input.walls.find((w) => w.id === entree.wallId)!;
  const ici = facePoint(wallFace(mur, undefined, entree.side), faceX(wallFace(mur, undefined, entree.side), entree.along), 0);
  const loin = (o: WallSeg) => Math.hypot(milieu(o).x - ici.x, milieu(o).z - ici.z);
  const autre = acces.filter((o) => loin(o) > ACCES_ELOIGNES).sort((x, y) => loin(y) - loin(x))[0];
  const seconde = autre ? a(autre) : null;
  return seconde ? Object.assign([entree, seconde], { acces: acces.length }) : [entree];
}

/** LA COMMANDE D'UN VOLET ROULANT, À CÔTÉ DE SA BAIE, à portée de qui regarde dehors ; une par baie, là où rien ne la cache. */
function commandesDeVolet(p: PieceAEquiper): PlaceDeCommande[] {
  const out: PlaceDeCommande[] = [];
  for (const o of p.ouvertures.filter((x) => x.volet === 'roulant')) {
    for (const m of p.murs.filter((x) => estPerceDans(o, x.wall))) {
      const [t0, t1] = [surLeMur(m, o.a).t, surLeMur(m, o.b).t].sort((x, y) => x - y);
      const pres = (f: { kind: FixtureKind; wallId: string; along: number }) => f.kind === 'volet' && f.wallId === m.wall.id && f.along > t0 - 0.6 && f.along < t1 + 0.6;
      if (p.auxMurs.some(pres) || out.some(pres)) break;
      const libres = p.places(H_INTER, new Set()).find((x) => x.wall.id === m.wall.id)?.libres ?? [];
      // D'aplomb avec ce qui est déjà là, à dix centimètres près.
      const aplomb = (t: number) => p.auxMurs.find((f) => f.wallId === m.wall.id && f.side === m.side && Math.abs(f.along - t) < 0.1 && Math.abs(f.height - H_INTER) > 0.2)?.along ?? t;
      // L'aplomb d'abord ; pris, la place nue, puis dix centimètres plus loin : le volet restait sans commande.
      const along = [1, -1].flatMap((s) => { const t = (s > 0 ? t1 : t0) + s * RECUL_VOLET; return [aplomb(t), t, t + s * 0.1]; }).find(
        (t) =>
          libres.some(([x, y]) => t >= x - 1e-6 && t <= y + 1e-6) &&
          p.permis('volet', m.wall, t, m.side, H_INTER) &&
          !derriereUnePorte(p.battants, devantLeMur(m, t, 0.1)) &&
          ![...p.auxMurs, ...out].some((f) => f.wallId === m.wall.id && Math.abs(f.height - H_INTER) < 0.2 && Math.abs(f.along - t) < (FIXTURES[f.kind].w + FIXTURES.volet.w) / 2 + 0.04),
      );
      if (along !== undefined) out.push({ kind: 'volet', wallId: m.wall.id, along, height: H_INTER, side: m.side });
      break;
    }
  }
  return out;
}

/** Dans le vide d'une baie ou d'un caisson, l'axe ou un bord : la plaque mordait de deux centimètres sur la porte-fenêtre. */
const mordUneBaie = (wall: WallSeg, { walls, openings }: { walls: WallSeg[]; openings: WallSeg[] }, pose: Omit<Fixture, 'id'>): boolean =>
  entames(creuxDepuisA(wall, walls, openings), pose.along, pose.height, FIXTURES[pose.kind].w, FIXTURES[pose.kind].h).length > 0 ||
  constatsDePose([wall], openings, [], [-0.05, 0, 0.05].map((d) => ({ ...pose, id: '', along: pose.along + d }))).length > 0;

/**
 * LA PREMIÈRE PLACE PERMISE pour brancher un appareil, parmi celles que le métier
 * préfère (`brancher`) : rien d'autre dessous, pas de baie, hors des volumes d'eau.
 * `mouille` : c'est la douche ou la baignoire qui l'empêche.
 */
export function placeLibre(
  b: Branchement,
  c: { walls: WallSeg[]; openings: WallSeg[]; fixtures: readonly Pick<Fixture, 'wallId' | 'along' | 'height' | 'kind' | 'side'>[]; zones: ReturnType<typeof wetZones>; hauteur?: number },
): { pose: Omit<Fixture, 'id'> | null; ou?: PlaceDePrise['ou']; mouille: boolean } {
  let mouille = false;
  for (const { wall, along, side, height: h, ou } of b.places) {
    const height = c.hauteur ?? h;
    const occupee = c.fixtures.some(
      (f) =>
        f.wallId === wall.id &&
        f.side === side &&
        Math.abs(f.height - height) <= HAUTEUR_VOISINE &&
        Math.abs(f.along - along) < Math.max(ECART_AU_PLAN, (FIXTURES[f.kind].w + FIXTURES[b.kind].w) / 2 + 0.01),
    );
    if (occupee || wall.height < height + 0.1) continue;
    const pose = { kind: b.kind, wallId: wall.id, along, height, side, usage: b.usage };
    // La baie et le coffre du volet, jugés par le contrôle lui-même :
    // sans pièce donnée, il ne dit que ce qui tombe dans le vide.
    if (mordUneBaie(wall, c, pose)) continue;
    if (interditParLEau(b.kind, { wall, along, side }, height, c.zones)) {
      mouille = true;
      continue;
    }
    return { pose, ou, mouille };
  }
  return { pose: null, mouille };
}

/**
 * L'APPAREIL QU'ON DÉPLACE EMMÈNE SA PRISE, si « Normes auto » l'avait posée et
 * que personne n'y a touché : le réfrigérateur changé de mur laissait la sienne
 * au milieu d'un mur nu. Ce que l'électricien a posé ou déplacé reste chez lui.
 * `null` : rien ne bouge.
 *
 * `enRoute` : le doigt fait traverser la pièce au meuble, image par image, et loin
 * des murs il n'a plus de prise. On retient la sienne pour le mur d'arrivée.
 */
export function emporterLesPrises(
  p: { walls: WallSeg[]; openings: WallSeg[]; rooms: { id: string; niveau?: number }[]; fixtures: Fixture[] },
  avant: (Appareil & { id: string })[],
  apres: (Appareil & { id: string; roomId?: string })[],
  enRoute: Map<string, Fixture> = new Map(),
): Fixture[] | null {
  const parId = new Map(avant.map((o) => [o.id, o]));
  let fixtures = p.fixtures;
  for (const o of apres) {
    const vieux = parId.get(o.id);
    if (!vieux || vieux === o) continue;
    // Les murs de son étage : deux cuisines l'une sur l'autre ont le même plan.
    const etage = niveauDe(p.rooms.find((r) => r.id === o.roomId));
    const murs = p.walls.filter((w) => niveauDe(w) === etage);
    const sol = solDesMurs(murs);
    if (!alimentationDe(o, sol)) continue;
    const places = brancher(vieux, murs, avant, sol)?.places ?? [];
    // Les ids de l'automatique portent la nature de l'appareil ; ceux de la main commencent par « el- ».
    const f = fixtures.find(
      (x) =>
        x === enRoute.get(o.id) ||
        (x.id.startsWith(`${x.kind}-`) &&
          dessert(x, vieux, murs, sol) &&
          places.some((q) => q.wall.id === x.wallId && Math.abs(q.along - x.along) < 0.02 && Math.abs(q.height - x.height) < 0.02)),
    );
    if (!f) continue;
    const b = brancher(o, murs, apres, sol);
    const pose =
      b &&
      placeLibre(b, {
        walls: murs,
        openings: p.openings.filter((w) => niveauDe(w) === etage),
        fixtures: fixtures.filter((x) => x !== f),
        zones: wetZones(apres.filter((x) => niveauDe(p.rooms.find((r) => r.id === x.roomId)) === etage), sol),
      }).pose;
    if (!pose) {
      enRoute.set(o.id, f);
      continue;
    }
    enRoute.delete(o.id);
    if (pose.wallId !== f.wallId || Math.abs(pose.along - f.along) > 1e-6 || pose.side !== f.side || pose.height !== f.height) {
      fixtures = fixtures.map((x) => (x === f ? { ...f, ...pose } : x));
    }
  }
  return fixtures === p.fixtures ? null : fixtures;
}

/** Ce que le rapport dit de chaque prise dédiée que cette passe pose. */
const EN_CLAIR: Record<string, string> = {
  FRI: 'la prise du réfrigérateur derrière lui (circuit à part conseillé)',
  H: 'la prise de la hotte dans sa cheminée',
  MI: 'la prise du micro-ondes derrière lui',
  CU: 'l’alimentation du chauffe-eau',
  SS: 'l’alimentation du sèche-serviettes',
  CH: 'l’alimentation du radiateur',
  CL: 'l’alimentation du climatiseur',
};

/**
 * L'INTERRUPTEUR QUI MANQUE À UNE PIÈCE qu'on éclaire, aux mêmes règles que
 * « Normes auto » (voir `commandesDEntree`). `null` quand rien ne va : on ne le
 * pose ni contre la douche, ni au fond de la pièce.
 */
export function interrupteurDeLaPiece(
  plan: {
    walls: WallSeg[];
    openings: WallSeg[];
    rooms: { id: string; name?: string; kind?: RoomKind | null; wallIds: string[]; outline?: Pt[] }[];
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
  const [place] = commandesDEntree(
    { ...room, name: room.name ?? '', area: 0, interieur },
    usageDe(room),
    { ...plan, rooms: plan.rooms.map((r) => ({ ...r, name: r.name ?? '', area: 0 })) },
    placesDeCommande(murs, plan, objets, plan.fixtures, interieur, sol),
    (kind, wall, along, side, height) => !interditParLEau(kind, { wall, along, side }, height, zones),
    objets,
  );
  return place ? { wallId: place.wallId, along: place.along, height: place.height, side: place.side } : null;
}

/**
 * DEUX GROUPES DE LAMPES DANS UNE PIÈCE DÉJÀ ÉQUIPÉE par « Normes auto » : les
 * commandes telles qu'il les aurait posées après coup. Un interrupteur devient
 * double ; un va-et-vient reçoit son jumeau à chaque accès. `null` dès qu'une
 * commande a été posée ou déplacée à la main : on n'y touche pas.
 */
export function separerLesCommandes(
  plan: { walls: WallSeg[]; openings: WallSeg[]; rooms: RoomInput[]; objects: (MeublePose & { roomId?: string })[]; fixtures: Fixture[]; placement: Map<string, string | null> },
  roomId: string,
  interieur: Pt,
  commandes: Fixture[],
  id: (prefixe: string) => string,
): { changes: Fixture[]; secondes: Fixture[] } | null {
  const aLaMain = (f: Fixture) => f.id.startsWith('el-');
  const attendu = commandes.length === 1 ? /^inter2?$/ : /^va$/;
  if (commandes.length === 0 || commandes.some((c) => aLaMain(c) || !attendu.test(c.kind))) return null;
  // La même règle, sur la pièce telle qu'elle était avant : une commande en place est restée où l'app l'a mise.
  const rooms = plan.rooms.map((r) => ({ ...r, interieur }));
  const regle = poserAuxNormes({ ...plan, rooms, fixtures: plan.fixtures.filter(aLaMain), ceiling: [], id, seulement: roomId }).fixtures;
  const enPlace = (c: Fixture) =>
    regle.some((f) => /^(inter|va)$/.test(f.kind) && f.wallId === c.wallId && f.side === c.side && Math.abs(f.along - c.along) < 0.01 && Math.abs(f.height - c.height) < 0.01);
  if (!commandes.every(enPlace)) return null;
  if (commandes.length === 1) return { changes: [{ ...commandes[0], kind: 'inter2' }], secondes: [] };
  const room = plan.rooms.find((r) => r.id === roomId)!;
  const objets = meublesDeLaPiece(plan.objects, room, plan.rooms);
  const sol = solDesMurs(plan.walls);
  const zones = wetZones(objets, sol);
  const voisines = secondesCommandes(commandes, {
    murs: plan.walls.filter((w) => room.wallIds.includes(w.id)),
    walls: plan.walls,
    openings: plan.openings,
    objets,
    fixtures: plan.fixtures,
    interieur,
    sol,
    permis: (kind, wall, along, side, height) => !interditParLEau(kind, { wall, along, side }, height, zones),
  });
  if (!voisines) return null;
  const changes = commandes.map((c) => ({ ...c }));
  return { changes, secondes: plaquesDoubles(changes, voisines, id) };
}

/**
 * AUCUNE PLACE À L'ENTRÉE : l'interrupteur se pose dehors, à côté de la porte.
 * `interrupteurDeLaPiece` ne rend alors rien, et celui qui l'appelle doit le
 * dire, comme « Normes auto ». À demander pour une pièce encore sans commande.
 */
export const sansPlaceALEntree = (...[plan, roomId, interieur]: Parameters<typeof interrupteurDeLaPiece>): boolean =>
  plan.rooms.some((r) => r.id === roomId) && interrupteurDeLaPiece(plan, roomId, interieur) === null;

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

/**
 * LA SECONDE RJ45 DU SÉJOUR VA CONTRE LA PREMIÈRE : la box et le téléviseur se
 * branchent au même endroit. Null si la première n'a pas la place à côté d'elle.
 */
function contreLaRj(
  murs: WallSeg[],
  { walls, openings }: { walls: WallSeg[]; openings: WallSeg[] },
  objets: Parameters<typeof placesLibres>[2],
  fixtures: Fixture[],
  interieur: Pt,
  sol: number,
): { wall: WallSeg; along: number; side: 1 | -1; height: number } | null {
  for (const rj of fixtures.filter((f) => rjOf(f.kind) > 0)) {
    const pas = (FIXTURES[rj.kind].w + FIXTURES.rj45.w) / 2 + 0.005;
    // Sans elle ni sa plaque : c'est justement contre elles qu'on pose, sans les recouvrir.
    const plaque = fixtures.filter((f) => f === rj || (!!rj.group && f.group === rj.group));
    const places = placesLibres(murs, openings, objets, fixtures.filter((f) => !plaque.includes(f)), interieur, rj.height, sol, ECART, BORD, true, walls);
    const m = places.find((p) => p.wall.id === rj.wallId && p.side === rj.side);
    const couvre = (t: number) => plaque.some((f) => f !== rj && Math.abs(f.along - t) < (FIXTURES[f.kind].w + FIXTURES.rj45.w) / 2);
    const along = [rj.along + pas, rj.along - pas].find((t) => !couvre(t) && m?.libres.some(([x0, x1]) => t >= x0 && t <= x1));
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
  objects: (MeublePose & { roomId?: string })[];
  fixtures: Fixture[];
  ceiling: CeilingFixture[];
  /** Où tombe chaque appareil : `fixturePlacement` le sait déjà. */
  placement: Map<string, string | null>;
  /** Fabrique un identifiant : le store a le sien. */
  id: (prefixe: string) => string;
  /** Cette pièce seulement. */
  seulement?: string;
}): PoseAuto {
  const fixtures: Fixture[] = [];
  const ceiling: CeilingFixture[] = [];
  const liens: LienAuto[] = [];
  const changes: Fixture[] = [];
  const rapport: string[] = [];
  const pour = new Map<string, string>();
  const sol = solDesMurs(input.walls);
  // Une chaudière ou une pompe à chaleur : les radiateurs sont à eau, rien à leur tirer.
  const aEau = input.objects.some((o) => /^(chaudiere|pompeachaleur)$/i.test((o as Appareil).category ?? ''));

  // Un étage à une chambre n'est pas un studio : il faut aussi la cuisine.
  const studio = nombreDePrincipales(input.rooms) === 1 && input.rooms.some((r) => usageDe(r) === 'cuisine');

  for (const room of input.rooms) {
    if (input.seulement && room.id !== input.seulement) continue;
    const use = usageDe(room);
    const dedans = input.fixtures.filter(
      (f) => input.placement.get(f.id) === room.id,
    );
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
    const placesPour = (h: number, allege: boolean) => placesLibres(murs, input.openings, objets, input.fixtures, room.interieur, h, sol, ECART, BORD, allege, input.walls);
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
    /** Les plans de travail de chaque mur. */
    const plans = new Map<string, Worktop[]>();

    /** Pose `n` appareils d'une nature, et dit combien ont trouvé leur place. */
    const poser = (kind: FixtureKind, n: number, height: number, allege = false) => {
      const places = placesPour(height, allege);
      let fait = 0;
      for (let essais = 0; fait < n && essais < n * 8; essais++) {
        const place = prendre(places);
        if (!place) break;
        if (!permis(kind, place.wall, place.along, place.side, height)) continue;
        // Les prises qu'on vient de poser ne sont pas dans ces places-là.
        if (fixtures.some((f) => f.wallId === place.wall.id && Math.abs(f.height - height) < 0.2 && Math.abs(f.along - place.along) < 0.2)) continue;
        // Ni en plinthe au droit d'un plan de travail, même à 70 cm du mur : le
        // contrôle la juge « trop bas » (il regarde plus loin que le mobilier
        // plaqué écarté plus haut, voir `worktopsOnWall`).
        if (height < 0.8 && plans.get(place.wall.id)?.some((w) => place.along > w.from - 0.1 && place.along < w.to + 0.1)) continue;
        // Jamais sur un mur plus bas que la pose (revue « Nadia » : la jambette).
        if (place.wall.height < height + 0.1) continue;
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
    const cuisine = estCuisine(room.name, room.kind, !!room.equipeeCuisine || equipeeEnCuisine(room.outline, objets), room.usage);
    // Les mêmes exigences que le contrôle : un séjour-cuisine compte ses six socles.
    const exiges = exigencesDeLaPiece(use, room.area, use !== 'cuisine' && cuisine);
    // La seule pièce à vivre, nommée « Chambre » : elle porte les deux RJ45 du logement, sous une plaque.
    const besoin = studio && exiges.rj45 === 1 ? { ...exiges, rj45: rj45DuLogement(1) } : exiges;
    // En buanderie aussi : le contrôle juge « trop bas » ce qui est en plinthe sous un plan.
    for (const w of murs) {
      const p = plansDuMur(w, room.interieur, objets, cuisine, sol);
      if (p.length > 0) plans.set(w.id, p);
    }

    /*
      OÙ IRA L'INTERRUPTEUR, d'abord : la prise de l'aspirateur se pose sous lui,
      et rien d'autre ne prend sa place à côté de la porte.
    */
    const battants = battantsDesPortes(input.openings, input.walls, input.rooms);
    /*
      LES LAMPES CHOISIES D'ABORD : les idées d'éclairage n'ont posé qu'un
      interrupteur, à l'entrée. S'il y est toujours, on le complète comme s'il
      venait d'ici ; déplacé, changé ou posé à la main, on n'y touche pas.
    */
    const meubles = meublesDeLaPiece(objets, room, input.rooms);
    const placesALEntree = (deja: Fixture[]) => placesDeCommande(murs, input, meubles, deja, room.interieur, sol);
    const seule = commandes === 1 ? dedans.find((f) => /^inter2?$/.test(f.kind) && f.id.startsWith(PREFIXE)) : undefined;
    const reprise = seule
      ? commandesDEntree(room, use, input, placesALEntree(input.fixtures.filter((f) => f !== seule)), permis, meubles)
      : [];
    const enPlace = seule && reprise[0]?.wallId === seule.wallId && Math.abs(reprise[0].along - seule.along) < 0.01 && Math.abs(H_INTER - seule.height) < 0.01;
    const aCompleter = enPlace ? seule : undefined;
    const entrees = aCompleter ? reprise : commandes === 0 && use !== 'exterieur' ? commandesDEntree(room, use, input, placesALEntree(input.fixtures), permis, meubles) : [];
    const dejaLa = dedans.find((f) => COMMANDES_MURALES.includes(f.kind));

    /*
      LES PRISES ET LES RJ45, OÙ L'ON S'EN SERT (voir `placementElec`). Au séjour,
      la seconde RJ45 va d'abord contre la première : la box et la télévision se
      branchent au même endroit.
    */
    const manqueRj = Math.max(0, besoin.rj45 - dedans.reduce((n, f) => n + rjOf(f.kind), 0));
    const contre = besoin.rj45 > 1 && manqueRj === 1 ? contreLaRj(murs, input, objets, dedans, room.interieur, sol) : null;
    const seconde: Fixture[] = [];
    if (contre) {
      const { wall, ...place } = contre;
      seconde.push({ id: input.id('rj45'), kind: 'rj45', wallId: wall.id, ...place });
      fixtures.push(...seconde);
    }
    const piece: PieceAEquiper = {
      use,
      cuisine,
      exiges: besoin,
      garage: /garage|atelier/i.test(room.name),
      murs: murs.map((w) => lireLeMur(w, room.interieur)),
      ouvertures: input.openings.filter((o) => murs.some((w) => estPerceDans(o, w))),
      battants,
      objets: meublesDeLaPiece(objets, room, input.rooms),
      sol,
      plans,
      deja: [...dedans, ...seconde],
      auxMurs: [...input.fixtures, ...fixtures, ...entrees],
      commande: entrees[0] ?? dejaLa ?? null,
      places: (h, sauf) =>
        placesLibres(
          murs,
          input.openings,
          sauf.size > 0 ? objets.filter((o) => !sauf.has(o)) : objets,
          [],
          room.interieur,
          h,
          sol,
          ECART,
          BORD,
          // Une fenêtre dont l'appui est plus haut que la plaque ne barre rien : on passe dessous.
          true,
          input.walls,
        ),
      permis,
    };
    let equipement = equiperLaPiece(piece);
    /*
      CE QU'UN SECOND APPUI TROUVERAIT, on le trouve ici : un besoin entier n'avait
      pas la place, ses socles seuls l'ont.
    */
    const rjDe = (l: { kind: FixtureKind }[]) => l.reduce((n, f) => n + rjOf(f.kind), 0);
    if (equipement.manque > 0 || seconde.length + rjDe(equipement.appareils) < manqueRj) {
      const la = equipement.appareils.map(({ plaque: _, pour: __, ...f }, i) => ({ id: `tour1-${i}`, ...f }));
      const encore = equiperLaPiece({ ...piece, deja: [...piece.deja, ...la], auxMurs: [...piece.auxMurs, ...la] });
      const rang = 1 + Math.max(0, ...equipement.appareils.map((f) => f.plaque));
      equipement = {
        ...encore,
        appareils: [...equipement.appareils, ...encore.appareils.map((f) => ({ ...f, plaque: f.plaque + rang }))],
        mots: [...equipement.mots, ...encore.mots],
      };
    }
    const plaques = new Map<number, Fixture[]>();
    for (const { plaque, pour: usage, ...f } of equipement.appareils) {
      const neuve: Fixture = { id: input.id(f.kind), ...f };
      if (usage) pour.set(neuve.id, usage);
      fixtures.push(neuve);
      plaques.set(plaque, [...(plaques.get(plaque) ?? []), neuve]);
    }
    for (const lot of plaques.values()) {
      if (lot.length < 2) continue;
      const group = input.id('pl');
      for (const f of lot) f.group = group;
    }
    pose.push(...equipement.mots);
    if (contre) pose.push('la seconde RJ45 contre la première');
    if (equipement.manque > 0) pose.push(`${equipement.manque} socle${equipement.manque > 1 ? 's' : ''} sans place libre`);
    const rjFaites = seconde.length + rjDe(equipement.appareils);
    // Aucune place où elle servirait : ailleurs vaut mieux que nulle part, elle est exigée.
    const rjAPoser = Math.max(0, manqueRj - rjFaites);
    const [rj, parPlaque]: [FixtureKind, number] = rjAPoser === 2 ? ['rj2', 2] : ['rj45', 1];
    let rjAilleurs = 0;
    for (const { h, allege } of hauteursPermises(rj, H_RJ)) {
      if (rjAilleurs < rjAPoser) rjAilleurs += parPlaque * poser(rj, (rjAPoser - rjAilleurs) / parPlaque, h, allege);
    }
    if (rjAilleurs > 0) pose.push(rjAilleurs > 1 ? 'deux RJ45' : 'une RJ45');
    /*
      CHAQUE APPAREIL A SA PRISE — revue « Nadia » pour le réfrigérateur, règle du
      patron pour tous : là où on le branche vraiment (`brancher`). Elle ne compte
      pas parmi les socles de la pièce. Les 20 et 32 A viennent à la seconde passe,
      qui sait lesquels le contrôle attend.
    */
    for (const o of objets) {
      const b = brancher(o, murs, objets, sol);
      if (!b || !EN_CLAIR[b.usage] || (b.usage === 'CH' && aEau)) continue;
      // Une sortie de câble sans nom, posée là par l'électricien, est la sienne.
      if ([...input.fixtures, ...fixtures].some((f) => dessert(f.kind === 'sortieCable' && !f.usage ? { ...f, usage: b.usage } : f, o, murs, sol))) continue;
      const { pose: sienne, ou } = placeLibre(b, { walls: input.walls, openings: input.openings, fixtures: [...input.fixtures, ...fixtures, ...entrees], zones });
      if (!sienne) {
        pose.push(`${motDeLUsage(b)!.toLowerCase()} : prise à placer sur place`);
        continue;
      }
      fixtures.push({ id: input.id(b.kind), ...sienne });
      pose.push(b.usage === 'FRI' && ou === 'cote' ? 'la prise du réfrigérateur à côté de lui (circuit à part conseillé)' : EN_CLAIR[b.usage]);
    }
    /*
      UNE CUISINE A TOUJOURS UN RÉFRIGÉRATEUR, même vide : sa place se réserve au
      bout du plan, sa prise en bas, derrière lui. Une cuisine où l'électricien a
      déjà mis une prise basse a peut-être la sienne : on n'en rajoute pas.
    */
    const aSonFrigo = objets.some((o) => /refrigerator/i.test(o.category ?? '')) || [...dedans, ...fixtures].some((f) => f.usage === 'FRI');
    if (cuisine && !aSonFrigo && !dedans.some((f) => f.height < 0.8 && socketsOf(f.kind) > 0)) {
      const meubles = objets.filter((o) => /sink|stove|cooktop|cabinet|storage/i.test(o.category ?? '') && dessusDe(o, sol) < 1.1 && dessusDe(o, sol) > 0.7);
      const auPlan = [
        // Celles de cette cuisine : `fixtures` porte tout le logement.
        ...fixtures.flatMap((f) => { const w = pour.get(f.id) === 'Plan de travail' && murs.find((x) => x.id === f.wallId); return w ? [devantLeMur(lireLeMur(w, room.interieur), f.along)] : []; }),
        ...meubles.map(centreDe),
      ];
      const pan = placeDuFrigo(room, { ...input, fixtures: [...input.fixtures, ...fixtures, ...entrees.map((e) => ({ id: '', ...e }))] }, auPlan, meubles.length === 0);
      if (pan) fixtures.push({ id: input.id('prise'), kind: 'prise', wallId: pan.wall.id, along: pan.along, height: H_PRISE, side: pan.side, usage: 'FRI' });
      pose.push(pan ? 'la place du réfrigérateur réservée, sa prise en bas derrière lui' : 'pas de place pour un réfrigérateur');
    }
    const volets = commandesDeVolet({ ...piece, auxMurs: [...piece.auxMurs, ...fixtures] });
    for (const v of volets) fixtures.push({ id: input.id('volet'), ...v });
    if (volets.length > 0) pose.push(volets.length > 1 ? 'la commande de chaque volet à côté de sa baie' : 'la commande du volet à côté de sa baie');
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
    if (commandes === 0 || aCompleter) {
      // Au lit aussi : on ne traverse pas la chambre dans le noir.
      const auLit = entrees.length === 1 && entrees.acces !== 0 ? interrupteurDuLit(piece) : null;
      const lesCommandes = auLit ? [...entrees, auLit] : entrees;
      const kind: FixtureKind = lesCommandes.length > 1 ? 'va' : 'inter';
      /*
        UN DOUBLE ALLUMAGE TIENT DEUX GROUPES DE LAMPES SÉPARÉS : un seul
        va-et-vient les allumerait ensemble. Il en faut un par groupe, deux
        mécanismes sous la même plaque à chaque accès ; sans la place, ou sans
        savoir quelle touche allume quoi, le double reste tel quel, et on le dit.
      */
      const siennes = aCompleter ? [...input.ceiling, ...input.fixtures].filter((x) => x.commands?.includes(aCompleter.id)) : [];
      const double = aCompleter?.kind === 'inter2' && lesCommandes.length > 1;
      const voisines =
        double && siennes.some((x) => x.touche === 2) && siennes.some((x) => x.touche !== 2)
          ? secondesCommandes([aCompleter, ...lesCommandes.slice(1)], { murs, walls: input.walls, openings: input.openings, objets: meubles, fixtures: dedans, interieur: room.interieur, sol, permis })
          : null;
      const garde = double && !voisines;
      for (const c of garde ? [] : aCompleter ? lesCommandes.slice(1) : lesCommandes) {
        fixtures.push({ id: input.id(kind), kind, wallId: c.wallId, along: c.along, height: c.height, side: c.side });
      }
      const ou = auLit ? 'à l’entrée et au lit' : (entrees.acces ?? 2) > 2 ? 'à l’entrée et à l’accès le plus éloigné' : 'aux deux accès';
      if (aCompleter && lesCommandes.length === 1) {
        // Elle suffit : rien à ajouter, rien à dire.
      } else if (garde) pose.push(`double allumage gardé, il sépare deux groupes de lampes : va-et-vient ${auLit ? 'au lit' : 'au second accès'} à poser à la main`);
      else if (lesCommandes.length > 1) pose.push(`va-et-vient ${ou}${voisines ? ', un par groupe de lampes' : ''}`);
      else if (entrees.length === 1) pose.push(entrees.acces === 0 ? '1 interrupteur' : 'interrupteur à l’entrée');
      else pose.push('interrupteur à poser à l’extérieur de la pièce : aucune place permise dedans');
      /*
        LES POINTS DÉJÀ LÀ S'ALLUMENT AUSSI — peaufinage ÉLECTRICITÉ : un
        plafonnier posé sans commande restait « sans commande » après
        « Normes auto », qui venait pourtant de poser l'interrupteur.
      */
      const neuves = fixtures.slice(avantInter).filter((f) => COMMANDES_MURALES.includes(f.kind));
      if (neuves.length > 0) {
        const attendent = input.ceiling.filter(
          (c) => c.roomId === room.id && CEILINGS[c.kind].commandable && (c.commands ?? []).length === 0,
        );
        liens.push(...attendent.flatMap((c) => [...(aCompleter ? [aCompleter] : []), ...neuves].map((f) => ({ ceilingId: c.id, commandeId: f.id }))));
        if (aCompleter) {
          // Un va-et-vient et un simple ne marchent pas ensemble ; et les deux allument les mêmes lampes.
          const devenue: Fixture = { ...aCompleter, kind: 'va' };
          changes.push(devenue);
          const secondes = voisines ? plaquesDoubles([devenue, ...neuves], voisines, input.id) : [];
          fixtures.push(...secondes);
          liens.push(
            ...siennes.flatMap((x): LienAuto[] =>
              secondes.length > 0 && x.touche === 2
                ? secondes.map((f) => ({ ceilingId: x.id, commandeId: f.id, aLaPlaceDe: aCompleter.id }))
                : neuves.map((f) => ({ ceilingId: x.id, commandeId: f.id })),
            ),
          );
        }
        const n = attendent.length;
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
        // Le second groupe de lampes garde ses commandes pour lui.
        ...fixtures.slice(avantInter).filter((f) => COMMANDES_MURALES.includes(f.kind) && !f.id.startsWith(SECONDE)),
      ];
      ceiling.push({
        id: input.id('dcl'),
        kind: 'dcl',
        roomId: room.id,
        // La bouche de VMC ou la caméra tient parfois déjà le centre.
        at: centre,
        // Les deux va-et-vient qu'on vient de poser l'allument tous les deux.
        ...(commandesIci.length === 1 || commandes === 0 || aCompleter ? { commands: commandesIci.map((f) => f.id) } : {}),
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
    changes,
    rapport,
    pour,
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
  /** `false` : pas au-dessus d'un meuble bas. On la met derrière lui d'abord, s'il se pousse. */
  plusHaut = true,
): { fixtures: Fixture[]; ceiling: CeilingFixture[]; liens?: LienAuto[] } | null {
  /*
    Deux gestes ne POSENT rien : la remise à hauteur d'un appareil et la
    remontée d'un linteau. Ils se règlent sur l'élément lui-même, et c'est
    l'écran qui les porte — lui seul tient le magasin.
  */
  if (fix.type === 'hauteur' || fix.type === 'linteau' || fix.type === 'remettre') return null;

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
      const usede = (r: RoomInput) => usageDe(r);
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
      n'avait toujours rien pour se brancher. Le four ou le lave-vaisselle à
      venir, lui, a sa prise à son nom : il ne se fait pas passer pour elle.
    */
    // Aucun appareil relevé : là où il viendra, plutôt que sur un mur nu.
    const aVenir = fix.height === undefined ? prisePourPlusTard(kindAppareil, roomId, ctx) : null;
    if (aVenir) return { fixtures: [aVenir], ceiling: [] };
    // Le compte du contrôle : deux dans un studio, trois ailleurs.
    const exiges = (fix.type === 'poser' && fix.exiges) || 3;
    const attend = kindAppareil === 'prise32' ? exiges : ctx.fixtures.filter(estSpecialise).length + auBordDeLEau;
    if (auBordDeLEau > 0 && attend >= exiges) return null;
  }

  // Le tableau veut un pan de mur entier : voir `placeDuTableau`. Pas de pan, pas de tableau.
  if (fix.kind === 'tableau') {
    const { pan } = placeDuTableau(ctx, roomId);
    if (!pan) return null;
    const { wall, along, side } = pan;
    return { fixtures: [{ id: ctx.id('tableau'), kind: 'tableau', wallId: wall.id, along, height: FIXTURES.tableau.std, side }], ceiling: [] };
  }

  // Poser au mur : les pièces candidates, la visée d'abord, puis toutes. Jamais dehors.
  // La RJ45, elle, va où l'on branche la box et le téléviseur : au séjour,
  // puis en chambre ou au bureau. Rangée comme le reste, elle partait
  // dans l'entrée.
  const candidates = roomId
    ? ctx.rooms.filter((r) => r.id === roomId)
    : [...ctx.rooms]
        .filter((r) => usageDe(r) !== 'exterieur')
        // Une RJ45 en salle de bains ne sert personne : plutôt dire qu'elle manque que la semer.
        .filter((r) => fix.kind !== 'rj45' || !['sdb', 'wc'].includes(usageDe(r)))
        .sort((a, b) => {
          const rang = (r: RoomInput) => {
            const use = usageDe(r);
            if (fix.kind !== 'rj45') return use === 'circulation' ? 0 : 1;
            return use === 'sejour' ? 0 : use === 'chambre' || use === 'bureau' ? 1 : 2;
          };
          return rang(a) - rang(b);
        });
  for (const room of candidates) {
    const murs = ctx.walls.filter((w) => room.wallIds.includes(w.id) && !estGardeCorps(w));
    if (murs.length === 0) continue;
    // Au séjour ou en chambre : contre celle qui y est, pas seule au milieu d'un mur.
    if (fix.kind === 'rj45') {
      const siens = ctx.objects.filter((o) => !o.roomId || o.roomId === room.id);
      const contre = contreLaRj(murs, ctx, siens, ctx.fixtures, room.interieur, solDesMurs(ctx.walls));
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
    // Une hauteur demandée se garde ; sinon l'allège, puis une autre hauteur permise.
    const libresA = ({ h, allege }: { h: number; allege: boolean }) => ({
      h,
      places: placesLibres(murs, ctx.openings, objets, ctx.fixtures, room.interieur, h, solDesMurs(ctx.walls), ECART, BORD, allege, ctx.walls),
    });
    const essais = hauteursPermises(fix.kind, hauteur, plusHaut && fix.height === undefined).filter(({ h }) => fix.height === undefined || h === hauteur);
    let tours = essais.map((e) => () => libresA(e));
    // « Poser PC 110 » en cuisine : au-dessus du plan relevé, s'il y en a un.
    if (
      fix.kind === 'prise' &&
      hauteur >= 0.9 &&
      estCuisine(room.name, room.kind, !!room.equipeeCuisine || equipeeEnCuisine(room.outline, objets), room.usage)
    ) {
      const plans = new Map<string, Worktop[]>();
      for (const w of murs) {
        const p = plansDuMur(w, room.interieur, objets, true, solDesMurs(ctx.walls));
        if (p.length > 0) plans.set(w.id, p);
      }
      const libres = [...plans.values()].flat().filter((w) => !w.nature);
      if (libres.length > 0) {
        hauteur = Math.round((Math.max(...libres.map((w) => w.height)) + 0.2) * 100) / 100;
        const h = hauteur;
        tours = [false, true].map((allege) => () => ({
          h,
          places: auDroitDesPlans(placesLibres(murs, ctx.openings, objets, ctx.fixtures, room.interieur, h, solDesMurs(ctx.walls), ECART_AU_PLAN, BORD, allege, ctx.walls), plans),
        }));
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
    // Une commande se pose à l'entrée, ou pas du tout (voir `interrupteurDeLaPiece`).
    if (commande) {
      const pres = interrupteurDeLaPiece(ctx, room.id, room.interieur);
      if (!pres) continue;
      place = { wall: murs.find((w) => w.id === pres.wallId)!, along: pres.along, side: pres.side };
    }
    let tour: { h: number; places: MurLibre[] } | undefined;
    for (let essai = 0; !place; essai++) {
      const p = tour && essai < 24 ? prendre(tour.places) : null;
      if (!tour || !p) {
        const suivant = tours.shift();
        if (!suivant) break;
        tour = suivant();
        hauteur = tour.h;
        essai = -1;
        continue;
      }
      if (p.wall.height < hauteur + 0.1) continue;
      // En plinthe au droit d'un plan de travail, le contrôle dirait « trop bas » aussitôt.
      if (
        hauteur < 0.8 &&
        plansDuMur(p.wall, room.interieur, objets, estCuisine(room.name, room.kind, !!room.equipeeCuisine, room.usage), solDesMurs(ctx.walls)).some(
          (w) => p.along > w.from - 0.1 && p.along < w.to + 0.1,
        )
      ) continue;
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
  // « washerDryer », le seul mot de l'iPhone pour les deux, est un lave-linge (même lecture que `frCategory`).
  if (/washer/i.test(categorie)) return 'LL';
  if (/dryer/i.test(categorie)) return 'SL';
  if (/oven/i.test(categorie)) return 'FO';
  if (/stove|cooktop/i.test(categorie)) return 'PL';
  return undefined;
}

/**
 * Quel appareil relevé attend encore cette prise, et où la lui poser
 * (`brancher`). `pose` nulle : aucun ne l'attend, ou n'a de place ;
 * `auBordDeLEau` compte ceux que seule la douche ou la baignoire prive de leur
 * prise.
 */
function derriereUnAppareil(
  kind: 'prise20' | 'prise32',
  hauteur: number | undefined,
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
    const siens = ctx.objects.filter((o) => o.roomId === room.id);
    for (const o of siens) {
      const b = brancher(o, murs, siens, sol);
      if (b?.kind !== kind) continue;
      // Déjà servi : par sa prise, ou par une prise de cette nature restée sans nom.
      const servi = ctx.fixtures.some(
        (f) => dessert(f, o, murs, sol) || (f.kind === kind && !f.usage && b.places.some((p) => p.wall.id === f.wallId && Math.abs(p.along - f.along) < 0.35)),
      );
      if (servi) continue;
      const { pose, mouille } = placeLibre(b, { walls: ctx.walls, openings: ctx.openings, fixtures: ctx.fixtures, zones, hauteur });
      if (pose) return { pose: { ...pose, id: ctx.id(kind) }, auBordDeLEau };
      if (mouille) auBordDeLEau += 1;
    }
  }
  return { pose: null, auBordDeLEau };
}

/**
 * L'APPAREIL QUI N'EST PAS ENCORE LÀ. Le logement doit ses circuits
 * spécialisés même vide ; on les semait sur les murs libres de la cuisine, à
 * 1,10 m, parfois derrière la porte. On les pose où l'appareil viendra : le four
 * sous les feux, le lave-vaisselle et le lave-linge sous le plan, de part et
 * d'autre de l'évier — l'arrivée d'eau y est. Sans meuble relevé, à l'aplomb de
 * la crédence : c'est là que sera le plan de travail. La prise porte le sigle de
 * l'appareil attendu : « 20A » seul ne disait pas à quoi elle sert.
 *
 * Les meubles relevés, elle va là où l'on y accédera une fois l'appareil venu :
 * sous l'évier, ou dans le meuble voisin des feux (`branchements`).
 */
function prisePourPlusTard(kind: 'prise20' | 'prise32', roomId: string | undefined, ctx: ContexteCorrection): Fixture | null {
  const sigles = new Set([...ctx.fixtures.map((f) => f.usage), ...ctx.objects.map((o) => sigleDe(o.category ?? ''))]);
  // Le four n'a pas sa place ? Le lave-vaisselle l'a peut-être : on ne sème pas une 20 A sans nom.
  for (const usage of (kind === 'prise32' ? ['PL'] : ['FO', 'LV', 'LL']).filter((u) => !sigles.has(u))) {
    const pose = prisePourCetAppareil(kind, usage, roomId, ctx);
    if (pose) return pose;
  }
  return null;
}

function prisePourCetAppareil(kind: 'prise20' | 'prise32', usage: string, roomId: string | undefined, ctx: ContexteCorrection): Fixture | null {
  const sol = solDesMurs(ctx.walls);
  const height = kind === 'prise32' ? FIXTURES.prise32.std : H_PRISE;
  /*
    LE LAVE-LINGE N'EST EN CUISINE QUE FAUTE DE MIEUX : sa prise attendait sous
    l'évier alors que le logement avait une buanderie ou une salle d'eau pour lui.
  */
  if (usage === 'LL') {
    const haut = FIXTURES.prise20.std;
    const pan = placeDuLaveLinge(ctx, haut, (room, p) => !interditParLEau('prise20', p, haut, wetZones(meublesDeLaPiece(ctx.objects, room, ctx.rooms), sol)));
    if (pan) return { id: ctx.id(kind), kind, wallId: pan.wall.id, along: pan.along, height: haut, side: pan.side, usage };
  }
  for (const room of ctx.rooms.filter((r) => !roomId || r.id === roomId)) {
    const objets = meublesDeLaPiece(ctx.objects, room, ctx.rooms);
    if (!estCuisine(room.name, room.kind, !!room.equipeeCuisine || equipeeEnCuisine(room.outline, objets), room.usage)) continue;
    const murs = ctx.walls.filter((w) => room.wallIds.includes(w.id) && !estGardeCorps(w));
    const lus = murs.map((wall) => ({ m: lireLeMur(wall, room.interieur), plans: plansDuMur(wall, room.interieur, objets, true, sol) }));
    const plaque = objets.find((o) => /stove|cooktop/i.test(o.category ?? ''));
    // Une machine occupe le dessous des feux : le four ira ailleurs, dans un autre meuble.
    const sousLesFeux = plaque && objets.some((o) => /washer|dryer/i.test(o.category ?? '') && sousUnMeuble([o], centreDe(plaque)));
    const attendue =
      usage === 'FO' ? !sousLesFeux && plaque && brancher({ ...plaque, category: 'oven', modele: undefined }, murs, objets.filter((o) => o !== plaque), sol)
      : usage === 'PL' ? null
      : sousLEvier(usage, murs, objets, sol);
    const libre = attendue && placeLibre(attendue, { walls: ctx.walls, openings: ctx.openings, fixtures: ctx.fixtures, zones: wetZones(objets, sol) }).pose;
    if (libre) return { ...libre, id: ctx.id(kind) };
    const place = fixturePlacement(ctx.fixtures, ctx.walls, ctx.rooms);
    const siennes = ctx.fixtures.filter((f) => place.get(f.id) === room.id);
    const natures = lus.flatMap(({ m, plans }) =>
      plans.filter((w) => w.nature).map((w) => ({ nature: w.nature, p: devantLeMur(m, (w.from + w.to) / 2) })),
    );
    const feux = natures.find((w) => w.nature === 'cuisson');
    // Pas encore de feux : la plaque ira au-dessus du four qu'on vient de prévoir, et l'inverse.
    const leFour = siennes.find((f) => f.usage === (usage === 'PL' ? 'FO' : 'PL'));
    const auDessus = lus.flatMap(({ m }) => (leFour && leFour.height < 0.8 && leFour.wallId === m.wall.id ? [{ p: devantLeMur(m, leFour.along) }] : []))[0];
    const repere = usage === 'FO' || usage === 'PL' ? feux ?? auDessus : natures.find((w) => w.nature === 'evier') ?? feux;
    let mieux: { note: number; pose: Fixture } | null = null as { note: number; pose: Fixture } | null;
    for (const { m, plans } of lus) {
      const surCeMur = siennes.filter((f) => f.wallId === m.wall.id && f.side === m.side);
      const credence = surCeMur.filter((f) => f.height >= 0.9 && !f.usage && socketsOf(f.kind) > 0);
      // Là où une machine est déjà, aucun autre appareil ne viendra.
      const machines = kind === 'prise20' ? objets.filter((o) => /washer|dryer/i.test(o.category ?? '')).map((o) => empriseAuMur(o, m)) : [];
      // Un meuble bas relevé, sinon l'aplomb des prises de la crédence.
      const zones: [number, number][] =
        plans.length > 0
          ? // Le bout d'un meuble contre le mur d'à côté : on n'y encastre rien.
            plans
              .filter((w) => w.nature !== 'evier' && !objets.some((o) => {
                const e = empriseAuMur(o, m);
                return (e.t1 - e.t0 < e.prof - 0.06 || /refrigerator/i.test(o.category ?? '')) && e.t0 < w.from + 0.03 && e.t1 > w.to - 0.03;
              }))
              .map((w) => [w.from, w.to])
          : lus.some((l) => l.plans.length > 0)
            ? []
            : credence.map((f) => [f.along - 0.9, f.along + 0.9]);
      for (const [x0, x1] of zones) {
        for (let along = Math.max(0.35, x0 + 0.1); along <= Math.min(m.len - 0.35, x1 - 0.1); along += 0.05) {
          // Une machine fait 45 à 60 cm : chacune la sienne ; le four se branche sous les feux, à côté d'eux.
          const jeu = (f: Fixture) =>
            f.usage === 'FRI' ? 0.62 : f.kind !== 'prise32' && kind !== 'prise32' ? 0.5 : usage === 'FO' || f.usage === 'FO' ? 0.15 : 0.35;
          if (surCeMur.some((f) => f.height < 0.8 && Math.abs(f.along - along) < (f.usage ? jeu(f) : 0.2))) continue;
          if (machines.some((e) => e.jour < 0.3 && along > e.t0 && along < e.t1)) continue;
          const p = devantLeMur(m, along);
          // Rien pour se repérer : au milieu du plus long morceau de plan.
          const la = repere ? -Math.hypot(repere.p.x - p.x, repere.p.z - p.z) : (x1 - x0) / 2 - Math.abs(along - (x0 + x1) / 2);
          // Les feux ne sont pas encore là : on leur garde leur place entre les prises du plan, jamais dessous.
          const sousUnePrise = feux || (usage !== 'FO' && usage !== 'PL') ? 0 : Math.max(0, ...credence.map((f) => 0.4 + FIXTURES[f.kind].w / 2 - Math.abs(f.along - along)));
          const note = la - 10 * sousUnePrise;
          if (mieux && note <= mieux.note + 1e-9) continue;
          const pose: Fixture = { id: '', kind, wallId: m.wall.id, along, height, side: m.side, usage };
          if (mordUneBaie(m.wall, ctx, pose)) continue;
          mieux = { note, pose };
        }
      }
    }
    if (mieux) return { ...mieux.pose, id: ctx.id(kind) };
  }
  return null;
}

/** Le mot d'un appareil dédié : « Four », « Lave-linge ». Il se lit au plan à côté de sa prise. */
export const motDeLUsage = (f: { usage?: string }): string | undefined => USAGES.find((u) => u.sigle === f.usage)?.label;

/**
 * CE QUE LA SECONDE PASSE A POSÉ, EN UNE PHRASE. Le rapport écrivait « Poser une
 * 20 A × 3, Poser une 32 A » : le nom du bouton du contrôle, pas ce qui est au
 * mur ni à quoi cela sert.
 */
export function direLaSuite(
  suite: { fixtures: Fixture[]; ceiling: CeilingFixture[]; enAttente?: ReadonlySet<string>; manques?: string[]; lieux?: ReadonlyMap<string, string | null> },
  rooms: { id: string; name: string; wallIds?: string[] }[],
): string[] {
  const liste = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l[l.length - 1]}` : l[0] ?? '');
  // Une cloison a deux pièces : le tableau de l'entrée se disait dans la salle d'eau.
  const ou = (f: Fixture) => (rooms.find((r) => r.id === suite.lieux?.get(f.id)) ?? rooms.find((r) => r.wallIds?.includes(f.wallId)))?.name;
  const lignes: string[] = [];
  const nom = (f: Fixture) => motDeLUsage(f)?.toLowerCase();
  const gros = suite.fixtures.filter((f) => (f.kind === 'prise20' || f.kind === 'prise32') && nom(f));
  const attend = (f: Fixture) => !!suite.enAttente?.has(f.id);
  const la = gros.filter((f) => !attend(f));
  if (la.length > 0) lignes.push(`Une prise à elle seule pour : ${liste([...new Set(la.map((f) => nom(f)!))])}`);
  // Pas au plan : on dit que sa prise l'attend, et où, sinon « lave-linge » se lit comme un appareil oublié.
  const aVenir = gros.filter(attend);
  if (aVenir.length > 0) lignes.push(`Prise prête pour un appareil à venir : ${liste(aVenir.map((f) => `${nom(f)}${ou(f) ? ` (${ou(f)})` : ''}`))}`);
  const reste = new Map<string, { n: number; lieux: Set<string> }>();
  const ajouter = (label: string, lieu?: string) => {
    const r = reste.get(label) ?? { n: 0, lieux: new Set<string>() };
    r.n += 1;
    if (lieu) r.lieux.add(lieu);
    reste.set(label, r);
  };
  // Une prise dédiée sans appareil au plan : on dit ce qu'elle attend, « 20 A × 2 » ne dit rien.
  const enAttente = (f: Fixture) => (f.kind === 'prise20' ? 'Prise en attente d’un gros appareil' : f.kind === 'prise32' ? 'Prise en attente de la plaque de cuisson' : FIXTURES[f.kind].label);
  for (const f of suite.fixtures.filter((x) => !gros.includes(x))) ajouter(enAttente(f), ou(f));
  for (const c of suite.ceiling) ajouter(CEILINGS[c.kind].label, rooms.find((r) => r.id === c.roomId)?.name);
  for (const [label, { n, lieux }] of reste) lignes.push(`${label}${n > 1 ? ` × ${n}` : ''}${lieux.size > 0 ? ` : ${[...lieux].join(', ')}` : ''}`);
  lignes.push(...(suite.manques ?? []));
  return lignes;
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
): { fixtures: Fixture[]; ceiling: CeilingFixture[]; liens: LienAuto[]; poses: string[]; enAttente: ReadonlySet<string>; manques: string[]; lieux: ReadonlyMap<string, string | null> } {
  const manques: string[] = [];
  let fixtures = ctx.fixtures;
  let ceiling = ctx.ceiling;
  const ajoutsF: Fixture[] = [];
  const ajoutsC: CeilingFixture[] = [];
  const liens: LienAuto[] = [];
  const poses: string[] = [];
  const laisses = new Set<string>();
  /*
    CHAQUE GROS APPAREIL RELEVÉ A SA PRISE, même quand le compte exigé y est :
    un sèche-linge à côté du lave-linge restait sans rien, le contrôle ayant déjà
    ses trois circuits.
  */
  for (const kind of ['prise20', 'prise32'] as const) {
    for (let k = 0; k < 12; k++) {
      const { pose } = derriereUnAppareil(kind, undefined, undefined, { ...ctx, fixtures });
      if (!pose) break;
      fixtures = [...fixtures, pose];
      ajoutsF.push(pose);
      poses.push(kind === 'prise20' ? 'Poser une 20 A' : 'Poser une 32 A');
    }
  }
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
      if (c.fix.type === 'poser' && c.fix.kind === 'tableau') {
        const { pan, ...r } = placeDuTableau({ ...ctx, fixtures });
        // Rien que des chambres au plan : l'entrée n'est pas relevée, le contrôle le rappelle déjà.
        if (!pan && 'pourquoi' in r && r.pourquoi) manques.push(`Tableau électrique : ${r.pourquoi}, à placer sur place, près de l’entrée`);
      }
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
  // Un gros appareil resté sans prise se dit : la douche trop près, ou plus un pan de mur.
  const sol = solDesMurs(ctx.walls);
  for (const o of ctx.objects) {
    const quoi = alimentationDe(o, sol);
    if (!quoi || EN_CLAIR[quoi.usage] || fixtures.some((f) => dessert(f, o, ctx.walls, sol))) continue;
    const b = brancher(o, ctx.walls, ctx.objects, sol);
    if (!b || b.places.length === 0) continue;
    const { mouille } = placeLibre(b, { walls: ctx.walls, openings: ctx.openings, fixtures, zones: wetZones(ctx.objects.filter((x) => x.roomId === o.roomId), sol) });
    manques.push(`${motDeLUsage(b)} : ${mouille ? 'trop près de la douche ou de la baignoire' : 'pas de place derrière'}, prise à placer sur place`);
  }
  // « Plaque et four » : un seul meuble au plan, les deux appareils y sont.
  const presents = new Set(ctx.objects.flatMap((o) => [sigleDe(o.category ?? ''), /four/i.test((o as Appareil).modele ?? '') ? 'FO' : undefined]));
  const enAttente = new Set(ajoutsF.filter((f) => (f.kind === 'prise20' || f.kind === 'prise32') && f.usage && !presents.has(f.usage)).map((f) => f.id));
  return { fixtures: ajoutsF, ceiling: ajoutsC, liens, poses, enAttente, manques, lieux: fixturePlacement(ajoutsF, ctx.walls, ctx.rooms) };
}
