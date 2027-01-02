/**
 * LE TABLEAU FINI — ce que porte chaque organe, et le tableau qu'on déduit du
 * plan quand rien n'a encore été constitué.
 *
 * Relevé du patron, photo d'un coffret à l'appui : « avoir un rendu visuel du
 * tableau fini réaliste, avec le tableau que l'on a constitué […] avec les
 * notes sous chaque disjoncteur selon ce que l'on a mis (des icônes Solar de
 * prises, lumières…), avec leur pièce si possible ».
 *
 * Ce module ne dessine rien : il dit, pour chaque organe du rail, son repère
 * (« IG », « ID1 », « Q3 »), l'icône de ce qu'il commande, son calibre et la
 * pièce qu'il dessert. Le rendu (`components/TableauRealiste`) et sa légende
 * (`components/TableauFiniSheet`) les lisent.
 */
import type { IconeSolaire } from '../ui/solaires';
import { MODULES_IG, type OrganeDuTableau } from './coffret';
import { implanter, largeurDe, PAR_RANGEE_DEFAUT, type DepartExistant, type TableauExistant } from './existant';
import { filtrerAuNiveau, niveauxPresents, nomsDansLaMaison, roomParts, type RoomShape, type WallSeg } from './floorplan';
import type { CeilingFixture } from './ceiling';
import type { Fixture } from './electrical';
import type { ObjectData } from 'react-native-room-scan';
import {
  fixturePlacement,
  marquerCuisines,
  nombreDePrincipales,
  planCircuits,
  planDifferentials,
  roomInputsOf,
  roomUse,
  type RoomUse,
  priseDeCuisine,
  type Circuit,
  type Differential,
  circuitsDuDifferentiel,
  coffretDuPlan,
} from './nfc15100';
import type { RoomKind } from './furniture';
import { suivreLesReperes, type Reperes } from './reperes';
import { circuitMarks, differentielMarks } from './schema';

/** L'icône Solar de chaque usage du tableau (`USAGES_DU_TABLEAU`). */
const ICONE_DE_L_USAGE: Record<string, IconeSolaire> = {
  Éclairage: 'lumiere',
  Prises: 'prise',
  'Prises cuisine': 'cuisine',
  'Plaque de cuisson': 'cuisson',
  Four: 'four',
  'Lave-linge': 'laveLinge',
  'Lave-vaisselle': 'laveVaisselle',
  'Chauffe-eau': 'chauffeEau',
  Chauffage: 'chauffage',
  'Volets roulants': 'volets',
  VMC: 'ventilateur',
  Extérieur: 'exterieur',
  Garage: 'garage',
};

/** L'icône d'un organe : celle de son usage, ou celle de ce qu'il est. */
export function iconeDeLOrgane(d: Pick<DepartExistant, 'organe' | 'usage'>): IconeSolaire {
  switch (d.organe) {
    case 'interrupteur':
    case 'agcp':
      return 'general';
    case 'differentiel':
      return 'bouclier';
    case 'parafoudre':
      return 'parafoudre';
    case 'repartiteur':
      return 'elec';
    default:
      return (d.usage && ICONE_DE_L_USAGE[d.usage]) || 'elec';
  }
}

/** Ce qui s'écrit sous un organe du rail. */
export interface EtiquetteDuModule {
  id: string;
  /** « IG », « ID1 », « Q3 » — l'ordre du rail, de haut en bas, de gauche à droite. */
  repere: string;
  icone: IconeSolaire;
  /** « 16 A », « 30 mA AC ». */
  calibre?: string;
  usage?: string;
  piece?: string;
}

/**
 * LES ÉTIQUETTES DU RAIL, dans l'ordre où on les lit : rangée après rangée,
 * de gauche à droite. Les disjoncteurs (et ce qui en tient lieu) se numérotent
 * Q1, Q2… ; les différentiels ID1, ID2… ; l'interrupteur général IG, le
 * parafoudre PF, le répartiteur R, le disjoncteur d'abonné AG. Un tableau
 * tiré du plan porte les repères du PLAN (C5, ID2) : le rail et l'étiquette
 * de la prise disent le même.
 */
export function etiquettesDuTableau(t: TableauExistant): Map<string, EtiquetteDuModule> {
  const impl = implanter(t);
  const ordre = [...impl.modules].sort((a, b) => a.rangee - b.rangee || a.debut - b.debut);
  const compte = new Map<string, number>();
  const suivant = (prefixe: string, seul: boolean) => {
    const n = (compte.get(prefixe) ?? 0) + 1;
    compte.set(prefixe, n);
    return seul && n === 1 ? prefixe : `${prefixe}${n}`;
  };
  const out = new Map<string, EtiquetteDuModule>();
  for (const { depart: d } of ordre) {
    const repere =
      d.repere ??
      (d.organe === 'interrupteur'
        ? suivant('IG', true)
        : d.organe === 'agcp'
          ? suivant('AG', true)
          : d.organe === 'parafoudre'
            ? suivant('PF', true)
            : d.organe === 'repartiteur'
              ? suivant('R', true)
              : d.organe === 'differentiel'
                ? suivant('ID', false)
                : suivant('Q', false));
    const calibre =
      d.organe === 'differentiel'
        ? `${d.sensibilite ?? 30} mA${d.typeDiff ? ` ${d.typeDiff}` : ''}`
        : d.calibre
          ? `${d.calibre} A`
          : undefined;
    out.set(d.id, {
      id: d.id,
      repere,
      icone: iconeDeLOrgane(d),
      ...(calibre ? { calibre } : {}),
      ...(d.usage ? { usage: d.usage } : {}),
      ...(d.piece ? { piece: d.piece } : {}),
    });
  }
  return out;
}

/** L'usage du tableau d'un circuit du plan. */
function usageDuCircuit(c: Circuit): string | undefined {
  switch (c.nature) {
    case 'eclairage':
      return 'Éclairage';
    case 'prises':
      return /cuisine/i.test(c.label) ? 'Prises cuisine' : 'Prises';
    case 'cuisson':
      return 'Plaque de cuisson';
    case 'specialise':
      return 'Circuit spécialisé';
    case 'sortie':
      if (c.label === 'VMC') return 'VMC';
      return /volets/i.test(c.label) ? 'Volets roulants' : /^chauffage/i.test(c.label) ? 'Chauffage' : 'Sortie de câble';
    default:
      return undefined;
  }
}

/**
 * LE TABLEAU QUE LE PLAN APPELLE — tant que rien n'a été constitué, c'est
 * lui qu'on montre : l'interrupteur général en tête, puis chaque différentiel
 * suivi de ses départs, une rangée par différentiel (une de plus s'il en
 * déborde). Les courants faibles, sans disjoncteur, n'y sont pas.
 */
export function tableauDepuisLePlan(
  circuits: Circuit[],
  differentiels: Differential[],
  /** Contacteurs et télérupteurs (`organesDuTableau`) : ils prennent leur module, comme à la liste. */
  organes: readonly Pick<OrganeDuTableau, 'code' | 'quantity'>[] = [],
): TableauExistant {
  /*
    L'INTERRUPTEUR GÉNÉRAL OUVRE LA PREMIÈRE RANGÉE, AVEC LE PREMIER
    DIFFÉRENTIEL — relecture « tableaux chiffrés » : seul sur sa rangée, il
    portait le tableau projeté à quatre rangées quand le devis en commandait
    deux et la liste en dessinait trois. Le coffret suit la règle unique
    (`tailleDuCoffret`).
  */
  const departs: DepartExistant[] = [{ id: 'plan-ig', organe: 'interrupteur', calibre: 63, rangee: 0 }];
  const poses = new Set<string>();
  let rangee = 0;
  let enTete = MODULES_IG;
  const marques = circuitMarks(circuits);
  const marquesDesDiffs = differentielMarks(differentiels);
  const departDe = (c: Circuit, r: number): DepartExistant => {
    const usage = usageDuCircuit(c);
    return {
      id: `plan-${c.id}`,
      repere: marques.get(c.id),
      organe: 'disjoncteur',
      calibre: c.breaker,
      rangee: r,
      ...(usage ? { usage } : {}),
      ...(c.rooms.length > 0 ? { piece: c.rooms.join(', ') } : {}),
    };
  };
  differentiels.forEach((d, i) => {
    // Par identifiant : deux circuits du même libellé restent deux (revue « Nicolas »).
    const siens = circuitsDuDifferentiel(d, circuits).filter((c) => c.breaker !== null);
    let r = rangee;
    let rempli = 2 + enTete;
    enTete = 0;
    const idDiff = `plan-${marquesDesDiffs[i].toLowerCase()}`;
    departs.push({
      id: idDiff,
      repere: marquesDesDiffs[i],
      organe: 'differentiel',
      calibre: d.rating,
      sensibilite: 30,
      typeDiff: d.type,
      rangee: r,
    });
    for (const c of siens) {
      if (rempli + 1 > PAR_RANGEE_DEFAUT) {
        r += 1;
        rempli = 0;
      }
      // Chaque départ dit sous quel différentiel il est : la feuille du
      // tableau l'y range, en retrait.
      departs.push({ ...departDe(c, r), sousDifferentiel: idDiff });
      poses.add(c.id);
      rempli += 1;
    }
    rangee = r + 1;
  });
  // Ce qu'aucun différentiel ne reprend : une rangée de plus, à la suite.
  const restes = circuits.filter((c) => c.breaker !== null && !poses.has(c.id));
  if (restes.length > 0) {
    let r = rangee;
    let rempli = enTete;
    for (const c of restes) {
      if (rempli + 1 > PAR_RANGEE_DEFAUT) {
        r += 1;
        rempli = 0;
      }
      departs.push(departDe(c, r));
      rempli += 1;
    }
    rangee = r + 1;
  }
  // Les organes de commande : la première place libre, puis une rangée de plus.
  const occupe: number[] = Array.from({ length: rangee }, () => 0);
  for (const d of departs) occupe[d.rangee ?? 0] += largeurDe(d);
  for (const o of organes) {
    for (let k = 0; k < o.quantity; k++) {
      let r = occupe.findIndex((x) => x < PAR_RANGEE_DEFAUT);
      if (r < 0) r = occupe.push(0) - 1;
      occupe[r] += 1;
      departs.push({
        id: `plan-${o.code}-${k + 1}`,
        organe: o.code === 'telerupteur' ? 'telerupteur' : 'contacteur',
        calibre: o.code === 'telerupteur' ? 16 : o.code === 'contacteur-ig' ? 25 : 20,
        rangee: r,
        usage: o.code === 'contacteur-jn' ? 'Chauffe-eau' : 'Éclairage',
      });
    }
  }
  // La taille est celle du coffret qu'on commande : la liste et le dessin la lisent au même endroit.
  return { departs, rangees: coffretDuPlan(circuits, differentiels, organes).rangees, parRangee: PAR_RANGEE_DEFAUT };
}

/**
 * LES PIÈCES DE TOUT LE LOGEMENT, comprises niveau par niveau (`marquerCuisines`) :
 * le nombre de pièces principales, les RJ45 et les circuits se comptent sur elles.
 */
export function piecesComprises<T extends RoomShape & { id: string; name?: string; kind?: RoomKind | null; niveau?: number }>(
  walls: WallSeg[],
  rooms: T[],
  objects: ObjectData[],
) {
  return niveauxPresents(walls, rooms).flatMap((n) => {
    const x = filtrerAuNiveau({ walls, openings: [] as WallSeg[], rooms, fixtures: [] as Fixture[], photos: [], objects, ceiling: [] }, n);
    return marquerCuisines(
      x.rooms.map((r): typeof r & { name: string; equipeeCuisine?: boolean; usage?: RoomUse } => ({ ...r, name: r.name ?? '' })),
      roomParts(x.walls, x.rooms),
      x.objects,
      rooms,
    );
  });
}

/**
 * LES CIRCUITS DE TOUT LE LOGEMENT — tous niveaux confondus : un tableau
 * dessert la maison entière. Chaque appareil est rattaché à sa pièce sur
 * SON niveau, comme le fait l'écran du plan, puis les circuits se forment
 * sur l'ensemble.
 */
export function circuitsDuLogement(
  walls: WallSeg[],
  rooms: (RoomShape & { id: string; name?: string; kind?: RoomKind | null; niveau?: number })[],
  fixtures: Fixture[],
  ceiling: CeilingFixture[],
  /** Les meubles : ils disent quelle pièce est une cuisine ouverte. */
  objects: ObjectData[] = [],
  /** Les numéros gardés avec le plan. */
  reperes?: Reperes | null,
): Circuit[] {
  if (fixtures.length === 0 && ceiling.length === 0) return [];
  const placement = new Map<string, string>();
  const comprises = piecesComprises(walls, rooms, objects);
  const pieces = new Map(comprises.map((r) => [r.id, r]));
  for (const n of niveauxPresents(walls, rooms)) {
    const x = filtrerAuNiveau(
      { walls, openings: [], rooms, fixtures, photos: [], objects, ceiling },
      n,
    );
    if (x.fixtures.length === 0) continue;
    const parts = roomParts(x.walls, x.rooms);
    const p = fixturePlacement(x.fixtures, x.walls, roomInputsOf(x.rooms.map((r) => ({ ...r, name: r.name ?? '' })), parts));
    for (const [k, v] of p) placement.set(k, v);
  }
  const pieceDe = (f: Fixture) => pieces.get(placement.get(f.id) ?? '');
  const noms = nomsDansLaMaison(rooms);
  return planCircuits(
    fixtures,
    (f) => noms.get(pieceDe(f)?.id ?? '') ?? '',
    (f) => priseDeCuisine(f, pieceDe(f)),
    (f) => pieceDe(f)?.id,
    ceiling,
    (id) => noms.get(id),
    nombreDePrincipales(comprises),
    surfaceDuLogement(walls, rooms),
    reperes,
  );
}

/**
 * LES REPÈRES QUE LE PLAN DOIT GARDER, vus sur le logement entier : voir
 * `suivreLesReperes`.
 */
export function reperesDuPlan(
  plan: {
    walls: WallSeg[];
    rooms: (RoomShape & { id: string; name?: string; kind?: RoomKind | null; niveau?: number })[];
    fixtures?: Fixture[];
    ceiling?: CeilingFixture[];
    objects?: ObjectData[];
  },
  avant: Reperes | null,
  ecrire: boolean,
): Reperes | null {
  if (!avant && !ecrire) return null;
  const circuits = circuitsDuLogement(plan.walls, plan.rooms, plan.fixtures ?? [], plan.ceiling ?? [], plan.objects ?? [], avant);
  // Rien de posé : pas de surface à mesurer pour un tableau qui n'existe pas.
  const diffs = circuits.length > 0 ? planDifferentials(circuits, surfaceDuLogement(plan.walls, plan.rooms) || undefined, avant) : [];
  return suivreLesReperes(circuits, diffs, avant, ecrire);
}

/**
 * LE TABLEAU DE RÉFÉRENCE — relevé du patron : la 3D, le rendu réaliste et
 * la feuille d'édition doivent « correspondre en toute circonstance ».
 * Celui qu'on a constitué s'il existe (même vide : c'est un choix) ; sinon
 * celui que le plan appelle ; sinon rien.
 */
export function tableauDeReference(
  existant: TableauExistant | null | undefined,
  circuits: Circuit[],
  /** La surface du logement : elle fixe le nombre de différentiels. */
  surface?: number,
  organes: readonly OrganeDuTableau[] = [],
  reperes?: Reperes | null,
): TableauExistant | null {
  if (existant) return existant;
  if (!circuits.some((c) => c.breaker !== null)) return null;
  return tableauDepuisLePlan(circuits, planDifferentials(circuits, surface, reperes), organes);
}

/** La surface au sol du logement, tous niveaux : chaque niveau découpé chez lui. */
export function surfaceDuLogement(
  walls: WallSeg[],
  rooms: (RoomShape & { id: string; niveau?: number; name?: string; kind?: RoomKind | null })[],
): number {
  // Le balcon, la loggia, la terrasse ne sont pas du logement : ils ne
  // comptent pas dans la surface qui fixe le nombre de différentiels.
  const dehors = new Set(rooms.filter((r) => roomUse(r.name ?? '', r.kind) === 'exterieur').map((r) => r.id));
  let total = 0;
  for (const n of niveauxPresents(walls, rooms)) {
    const x = filtrerAuNiveau({ walls, openings: [], rooms, fixtures: [], photos: [], objects: [], ceiling: [] }, n);
    for (const p of roomParts(x.walls, x.rooms)) if (!dehors.has(p.roomId)) total += p.surface?.area ?? 0;
  }
  return total;
}
