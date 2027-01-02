/**
 * LA LISTE DU MATÉRIEL ET LES CONSTATS DU LOGEMENT ENTIER, étages compris.
 *
 * Rien n'est recompté ici : `materialList` lit le tracé réel du plan,
 * `pullSchedule` en tire les longueurs, `checkElectrical` contrôle. Ces
 * fonctions ne font que ranger chaque appareil dans la pièce de SON niveau
 * avant de les enchaîner.
 */
import { organesDuTableau, RANGEES_MAX } from './coffret';
import { pullSchedule } from './conduits';
import { planRoutes } from './elecplan';
import { implanter, type TableauExistant } from './existant';
import { filtrerAuNiveau, niveauxPresents, nomsDansLaMaison, roomParts, type RoomPart, type WallSeg } from './floorplan';
import {
  avecEauRelevee,
  checkElectrical,
  fixturePlacement,
  logementEntier,
  marquerCuisines,
  materialList,
  plansDeTravailParMur,
  regleDuTableau,
  roomInputsOf,
  volumesDesAppareils,
  wallToRooms,
  type ElecIssue,
  type RoomInput,
} from './nfc15100';
import { circuitsDuLogement, piecesComprises, surfaceDuLogement, tableauDeReference } from './tableauFini';
import type { CeilingFixture } from './ceiling';
import type { Fixture } from './electrical';
import type { ObjectData } from 'react-native-room-scan';
import type { RoomShape } from './floorplan';
import type { Reperes } from './reperes';

/** Une pièce, telle que le store la garde. */
type Piece = RoomShape & { name?: string; niveau?: number };

/**
 * CHAQUE APPAREIL DANS SA PIÈCE, SUR SON NIVEAU — revue « Mehdi ». Une maison
 * R+1 posait l'appareillage sur les contours des deux niveaux superposés :
 * 25 appareils de l'étage rangés dans les pièces du rez-de-chaussée,
 * « Chambre 2 : 0 socle sur 3 ». Les pièces se découpent et l'appareillage se place niveau par
 * niveau, comme pour le tableau (`circuitsDuLogement`) ; le reste du calcul
 * voit la maison entière.
 */
export function placerAuxNiveaux(
  walls: WallSeg[],
  rooms: Piece[],
  fixtures: Fixture[],
  /** Les meubles : ils disent quelle pièce est une cuisine ouverte. */
  objects: ObjectData[] = [],
): { parts: RoomPart[]; entrees: RoomInput[]; placement: Map<string, string> } {
  const niveaux = niveauxPresents(walls, rooms);
  if (niveaux.length <= 1) {
    const parts = roomParts(walls, rooms);
    const entrees = marquerCuisines(
      roomInputsOf(
        rooms.map((r) => ({ ...r, name: r.name ?? '' })),
        parts,
      ),
      parts,
      objects,
    );
    return { parts, entrees, placement: fixturePlacement(fixtures, walls, entrees) };
  }
  const noms = nomsDansLaMaison(rooms);
  const parts: RoomPart[] = [];
  const entrees: RoomInput[] = [];
  const placement = new Map<string, string>();
  for (const n of niveaux) {
    const x = filtrerAuNiveau(
      { walls, openings: [] as WallSeg[], rooms, fixtures, photos: [], objects, ceiling: [] },
      n,
    );
    const p = roomParts(x.walls, x.rooms);
    const e = marquerCuisines(
      roomInputsOf(
        x.rooms.map((r) => ({ ...r, name: r.name ?? '' })),
        p,
      ),
      p,
      x.objects,
      rooms,
    );
    parts.push(...p);
    entrees.push(...e.map((r) => ({ ...r, nomDeMaison: noms.get(r.id) })));
    for (const [k, v] of fixturePlacement(x.fixtures, x.walls, e)) placement.set(k, v);
  }
  return { parts, entrees, placement };
}

/**
 * LA LISTE DU MATÉRIEL DE TOUT LE LOGEMENT. Un
 * tableau dessert la maison entière : faite niveau par niveau, la liste
 * commandait un coffret et ses différentiels à chaque étage.
 */
export function listeDuLogement(
  walls: WallSeg[],
  rooms: Piece[],
  fixtures: Fixture[],
  ceiling: CeilingFixture[],
  openings: WallSeg[] = [],
  objects: ObjectData[] = [],
  reperes?: Reperes | null,
) {
  const { parts, entrees, placement } = placerAuxNiveaux(walls, rooms, fixtures, objects);
  // Sans tableau posé, `planRoutes` s'abstient — et le bordereau estime
  // alors au forfait, en le disant (voir `buyingList`).
  const chemins = planRoutes(
    walls,
    entrees,
    parts,
    fixtures,
    placement,
    ceiling,
    openings,
    reperes,
  );
  const liste = materialList(
    entrees,
    fixtures,
    wallToRooms(entrees),
    placement,
    chemins?.parCircuit,
    ceiling,
    { reperes },
  );
  const pull = pullSchedule(
    liste.circuits,
    chemins?.metre,
    chemins?.approx,
    fixtures,
  );
  return { liste, pull, chutes: chemins?.chutes, traces: chemins?.traces };
}

/**
 * COMBIEN DE RANGÉES A LE TABLEAU, pour juger la hauteur de ses manettes : le
 * même tableau que l'écran montre (`useTableauDeReference`). Rien quand la
 * hauteur convient à toutes les tailles : la liste des plans le demande pour
 * chaque vignette, et n'a pas à refaire les circuits de la maison pour ça.
 */
export function rangeesDuTableau(plan: {
  walls: WallSeg[];
  rooms: Piece[];
  fixtures: Fixture[];
  ceiling: CeilingFixture[];
  objects: ObjectData[];
  existant?: TableauExistant | null;
  reperes?: Reperes | null;
}): number | undefined {
  const { min, max } = regleDuTableau(RANGEES_MAX);
  if (plan.fixtures.every((f) => f.kind !== 'tableau' || (f.height >= min && f.height <= max))) return undefined;
  const tableau = tableauDeReference(
    plan.existant,
    circuitsDuLogement(plan.walls, plan.rooms, plan.fixtures, plan.ceiling, plan.objects, plan.reperes),
    surfaceDuLogement(plan.walls, plan.rooms) || undefined,
    organesDuTableau(plan.fixtures, plan.ceiling),
    plan.reperes,
  );
  return tableau ? implanter(tableau).rangees : undefined;
}

/**
 * LES CONSTATS DE TOUS LES NIVEAUX, chacun contrôlé chez lui : superposés,
 * les contours de l'étage rangeraient ses appareils dans les pièces du bas.
 * Un constat qui vaut pour le logement ne se dit qu'une fois, et les alertes
 * passent devant, comme sur un seul niveau.
 */
export function constatsDuLogement(tout: {
  walls: WallSeg[];
  openings: WallSeg[];
  rooms: Piece[];
  fixtures: Fixture[];
  objects: ObjectData[];
  ceiling: CeilingFixture[];
  /** Le tableau relevé, s'il y en a un : ses rangées disent où sont ses manettes. */
  existant?: TableauExistant | null;
  reperes?: Reperes | null;
}): ElecIssue[] {
  const { walls, openings, rooms, fixtures, objects, ceiling } = tout;
  // Rien de posé dans la maison : la norme n'a encore rien à en dire.
  if (fixtures.length + ceiling.length === 0) return [];
  const logement = { ...logementEntier(piecesComprises(walls, rooms, objects), fixtures, ceiling), rangees: rangeesDuTableau(tout) };
  // Deux « Salle de bains : liaison équipotentielle » à deux étages : chacune dit le sien.
  const noms = nomsDansLaMaison(rooms);
  const dits = new Set<string>();
  const constats = niveauxPresents(walls, rooms)
    .sort((a, b) => a - b)
    .flatMap((n) => {
      const x = filtrerAuNiveau({ walls, openings, rooms, fixtures, objects, ceiling, photos: [] }, n);
      const nommees = x.rooms.map((r) => ({ ...r, name: r.name ?? '' }));
      const entrees = avecEauRelevee(roomInputsOf(nommees, roomParts(x.walls, nommees), x.objects, rooms), x.objects);
      const placement = fixturePlacement(x.fixtures, x.walls, entrees);
      return checkElectrical(
        entrees.map((r) => ({ ...r, name: noms.get(r.id) ?? r.name })),
        x.fixtures,
        wallToRooms(entrees),
        placement,
        volumesDesAppareils(x.walls, nommees, x.fixtures, placement, x.objects, x.ceiling),
        plansDeTravailParMur(x.walls, entrees, x.objects),
        x.ceiling,
        { walls: x.walls, openings: x.openings },
        logement,
      );
    })
    .filter((i) => {
      if (i.roomId || i.fixtureId) return true;
      if (dits.has(i.message)) return false;
      dits.add(i.message);
      return true;
    });
  return [...constats.filter((i) => i.severity === 'alerte'), ...constats.filter((i) => i.severity !== 'alerte')];
}
