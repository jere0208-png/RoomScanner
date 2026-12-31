/**
 * ENTRE LE PLAN ET L'ÉCLAIRAGISTE — lire la pièce, puis poser ce qu'il propose.
 *
 * `propositionsLumiere` ne connaît ni murs numérotés, ni circuits : il rend des
 * points. Ici on lui donne la pièce telle que le plan la porte, et l'on traduit
 * sa proposition en appareils du plan, reliés à leur commande comme le fait
 * « Normes auto » : l'interrupteur de la pièce, ou celui qu'on pose à l'entrée.
 */
import type { ObjectData } from 'react-native-room-scan';
import { interrupteurDeLaPiece, sansPlaceALEntree, separerLesCommandes } from './auto';
import { estLuminaire, type CeilingFixture } from './ceiling';
import { COMMANDES_MURALES, facePoint, faceX, wallFace, type Fixture } from './electrical';
import { hauteurDeLaPiece, pointOnSeg, segLength, perpOf, solDesMurs, toFootprint, type Pt, type RoomPart, type WallSeg } from './floorplan';
import type { RoomKind } from './furniture';
import { equipeeEnCuisine, estCuisine, fixturePlacement, roomUse, type RoomUse } from './nfc15100';
import { battantsDesPortes } from './passage';
import { luminaireDe, modeleDe, type PointDeLumiere, type StyleDeLuminaire } from './luminaires';
import { contexteDuPoint } from './lumieres';
import { PREFIXE, SECONDE } from './origineDesLampes';
import { proposerEclairage, type PieceAEclairer, type PointPropose, type PropositionDEclairage } from './propositionsLumiere';
import { meublesDeLaPiece, wetZones } from './volumes';

export interface PlanAEclairer {
  walls: WallSeg[];
  openings: WallSeg[];
  rooms: { id: string; name: string; kind?: RoomKind | null; wallIds?: string[]; hauteur?: number }[];
  parts: RoomPart[];
  objects: ObjectData[];
  fixtures: Fixture[];
  ceiling: CeilingFixture[];
  trame: number;
  /** Le mode Électricité est allumé. Sans lui on choisit des lampes, et les commandes de la pièce n'y gagnent aucun mécanisme. */
  electricite?: boolean;
}

/** Ce que cette page a posé porte ce préfixe : une autre proposition le remplace. */
export { PREFIXE };

/** En dessous, une jambette : le plafond en part, et il monte. */
const JAMBETTE = 1.9;

/**
 * LE PLAFOND SOUS UNE PENTE. Le plan sait la hauteur de chaque mur : d'un mur
 * bas, le plafond monte vers le haut. On le suppose à 45°, la pente la plus
 * courante des combles : c'est prudent, le plat retenu est plutôt trop petit.
 */
function pente(murs: WallSeg[], hauteur: number): ((p: Pt) => number) | undefined {
  const bas = murs.filter((w) => w.height < JAMBETTE && w.height > 0.2 && segLength(w) > 1);
  if (bas.length === 0) return undefined;
  return (p) => Math.min(hauteur, ...bas.map((w) => w.height + pointOnSeg(p, w.a, w.b).dist));
}

/**
 * UNE PIÈCE SANS NOM QUI DISE SON USAGE (« Pièce 5 », « Suite », « Loft ») : ses
 * meubles le disent. Un lit, un canapé, une baignoire ne trompent pas.
 */
function usageDeLaPiece(use: RoomUse, nom: string, meubles: ObjectData[]): RoomUse {
  if (use !== 'autre' || /dressing|placard|garage|cellier|buanderie|local|cave|atelier|cabanon|technique/i.test(nom)) return use;
  if (/escalier|\bhall\b/i.test(nom)) return 'circulation';
  if (/patio|jardin|\bcour\b|pergola|carport/i.test(nom)) return 'exterieur';
  const a = (...c: string[]) => meubles.some((m) => c.includes(m.category));
  if (a('bed')) return 'chambre';
  if (a('sofa', 'television')) return 'sejour';
  if (a('bathtub', 'shower')) return 'sdb';
  if (a('stove') || (a('refrigerator') && a('sink'))) return 'cuisine';
  if (a('table')) return 'sejour';
  return use;
}

export function lirePieceAEclairer(plan: PlanAEclairer, roomId: string): PieceAEclairer | null {
  const part = plan.parts.find((p) => p.roomId === roomId);
  const room = plan.rooms.find((r) => r.id === roomId);
  const contour = part?.surface ? part.surface.nu ?? part.surface.pts : null;
  if (!part || !room || !contour || contour.length < 3) return null;
  const sol = solDesMurs(part.walls);
  const releve = (room as { releve?: { plafond?: { rampant?: boolean; hMax?: number } | null } | null }).releve?.plafond;
  const murs = part.walls.filter((w) => w.type === 'wall');
  // Sous une pente, la hauteur de la pièce est celle de ses murs hauts.
  const plat = releve?.rampant === false || roomUse(room.name, room.kind) === 'exterieur';
  const plafond = plat ? undefined : pente(murs, Math.max(...murs.map((w) => w.height)));
  const hauteur = plafond ? Math.max(...murs.map((w) => w.height)) : hauteurDeLaPiece(part);
  // Le LiDAR dit « en pente » sans que les murs disent où : on ne devine pas.
  if (releve?.rampant && !plafond) return null;
  const pieces = plan.parts.map((p) => ({ id: p.roomId, outline: p.surface?.pts }));
  const meubles = meublesDeLaPiece(plan.objects, { id: roomId, outline: part.surface!.pts }, pieces);
  const usage = usageDeLaPiece(roomUse(room.name, room.kind), room.name, meubles);
  const auBord = (p: Pt) => contour.some((a, i) => pointOnSeg(p, a, contour[(i + 1) % contour.length]).dist < 0.35);
  const outlines = plan.rooms.map((r) => ({ id: r.id, name: r.name, area: 0, wallIds: r.wallIds ?? [], outline: pieces.find((p) => p.id === r.id)?.outline }));
  const place = fixturePlacement(plan.fixtures, plan.walls, outlines);
  const mur = new Map(plan.walls.map((w) => [w.id, w]));
  /*
    LES LAMPES EN PLACE. Dès qu'une seule a été choisie, on peut les garder :
    toutes comptent, même celle que « Normes auto » a posée. Aucune choisie, la
    proposition les remplace toutes, applique de la vasque comprise.
  */
  const auPlafond = plan.ceiling.filter((c) => c.roomId === roomId && seRemplace(c));
  const surLesMurs = plan.fixtures.filter((f) => f.kind === 'applique' && mur.has(f.wallId) && place.get(f.id) === roomId);
  const choisies = [...auPlafond, ...surLesMurs].some((x) => x.luminaire);
  const contexte = (at?: Pt) => contexteDuPoint(roomId, hauteur, plan.rooms, at, plan.objects);
  return {
    contour,
    trame: plan.trame,
    hauteur,
    usage,
    nom: room.name,
    cuisineOuverte: usage === 'sejour' && (estCuisine(room.name, room.kind) || equipeeEnCuisine(part.surface!.pts, meubles)),
    mursBas: murs.filter((w) => w.height < JAMBETTE).map((w) => ({ a: w.a, b: w.b })),
    ouvertures: plan.openings
      .filter((o) => auBord({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }))
      .map((o) => ({ a: o.a, b: o.b, type: o.type })),
    battants: battantsDesPortes(plan.openings, plan.walls, plan.rooms),
    meubles: meubles.map((o) => {
      const f = toFootprint(o);
      const bas = f.yCenter - f.height / 2 - sol;
      return { id: f.id, category: f.category, modele: f.modele, cx: f.cx, cz: f.cz, width: f.width, depth: f.depth, yaw: f.yaw, bas, haut: bas + f.height };
    }),
    plafond: plan.ceiling.filter((c) => c.roomId === roomId && !seRemplace(c)).map((c) => ({ kind: c.kind, at: c.at })),
    auMur: plan.fixtures.flatMap((f) => {
      const w = mur.get(f.wallId);
      if (!w || place.get(f.id) !== roomId || f.kind === 'applique') return [];
      const face = wallFace(w, undefined, f.side);
      return [{ at: facePoint(face, faceX(face, f.along), 0.05), hauteur: f.height }];
    }),
    zonesHumides: wetZones(meubles, sol),
    deja: !choisies ? [] : [
      ...auPlafond.map((c) => ({
        id: c.id, kind: c.kind as 'dcl' | 'spot' | 'led', at: c.at, luminaire: luminaireDe(c.luminaire, c.kind as PointDeLumiere, contexte(c.at)), couche: 'general' as const,
        ...(c.trace ? { trace: c.trace, ferme: c.ferme, retrait: c.retrait } : {}),
      })),
      ...surLesMurs.map((f) => {
        const face = wallFace(mur.get(f.wallId)!, undefined, f.side);
        return { id: f.id, kind: 'mural' as const, at: facePoint(face, faceX(face, f.along), 0), luminaire: luminaireDe(f.luminaire, 'mural', contexte()), couche: 'general' as const, mur: { hauteur: f.height, nx: face.nx, nz: face.nz } };
      }),
    ],
    ...styleDuReste(plan, roomId, place),
    ...(plafond ? { plafondEn: plafond } : {}),
  };
}

/** LE STYLE DU LOGEMENT : celui des luminaires choisis dans les autres pièces, s'il est net. */
function styleDuReste(plan: PlanAEclairer, roomId: string, place: Map<string, string | null>): { styleDuLogement?: StyleDeLuminaire } {
  const voix = new Map<StyleDeLuminaire, number>();
  const lampes = [...plan.ceiling.filter((c) => c.roomId !== roomId), ...plan.fixtures.filter((f) => f.kind === 'applique' && place.get(f.id) !== roomId)];
  let n = 0;
  for (const { luminaire } of lampes) {
    const m = modeleDe(luminaire?.modele);
    // Un spot rond va partout : il ne dit pas un style.
    if (!m || m.styles.length > 3) continue;
    n += 1;
    for (const s of m.styles) voix.set(s, (voix.get(s) ?? 0) + 1);
  }
  const [premier, second] = [...voix].sort((a, b) => b[1] - a[1]);
  return premier && premier[1] >= Math.max(1, n * 0.6) && premier[1] > (second?.[1] ?? 0) ? { styleDuLogement: premier[0] } : {};
}

/**
 * CE QU'UNE PROPOSITION REMPLACE : les lampes du plafond. Un ventilateur, un
 * spot de sol, une bouche, un détecteur restent où ils sont.
 */
export const seRemplace = (c: { kind: CeilingFixture['kind'] }): boolean =>
  estLuminaire(c.kind) && c.kind !== 'ventilateur' && c.kind !== 'spotSol';

export interface PoseDEclairage {
  /** Ce qu'on retire : l'ancien éclairage de la pièce, au plafond et aux murs. */
  retirer: string[];
  /** Les pièces où aucun interrupteur n'a sa place à l'entrée : il se pose dehors (voir `sansPlaceALEntree`). */
  sansInterrupteur?: string[];
  ceiling: CeilingFixture[];
  fixtures: Fixture[];
}

/** Le plafond et les murs, une fois la proposition posée : ce que montre l'aperçu, ce qu'écrit le magasin. */
export function avecLaPose(plan: { ceiling: CeilingFixture[]; fixtures: Fixture[] }, pose: PoseDEclairage) {
  const partis = new Set(pose.retirer);
  const reste = <T extends { id: string }>(x: T) => !partis.has(x.id);
  return {
    ceiling: [...plan.ceiling.filter(reste), ...pose.ceiling],
    fixtures: [...plan.fixtures.filter(reste), ...pose.fixtures],
  };
}

const desNoms = () => {
  let n = 0;
  const lot = Date.now().toString(36);
  return (prefixe: string) => `${PREFIXE}${prefixe}-${lot}-${n++}`;
};

/**
 * LES AUTRES PIÈCES À ÉCLAIRER du même geste : celles qui se lisent, et où
 * l'on n'a encore choisi aucun luminaire. Ce qui est choisi ne se touche pas.
 */
export function autresPieces(plan: PlanAEclairer, roomId: string): string[] {
  return plan.rooms.filter((r) => {
    if (r.id === roomId) return false;
    const p = lirePieceAEclairer(plan, r.id);
    return !!p && p.usage !== 'exterieur' && !p.deja?.length;
  }).map((r) => r.id);
}

/** TOUT LE LOGEMENT D'UN COUP, dans le style de la pièce choisie : une seule pose, un seul « Annuler ». */
export function poseDuLogement(plan: PlanAEclairer, roomId: string, choisie: PropositionDEclairage, style?: StyleDeLuminaire): PoseDEclairage {
  const id = desNoms();
  const tout: PoseDEclairage = poseDeLaProposition(plan, roomId, choisie, id);
  let vu = { ...plan, ...avecLaPose(plan, tout) };
  // Sans style choisi, la première pièce donne le ton.
  const autres = autresPieces(plan, roomId);
  const ton = style ?? (autres[0] ? lirePieceAEclairer(vu, autres[0])?.styleDuLogement : undefined) ?? 'epure';
  for (const r of autres) {
    const piece = lirePieceAEclairer(plan, r)!;
    const p = proposerEclairage(piece, { style: ton, max: 1 })[0];
    if (!p) continue;
    const pose = poseDeLaProposition(vu, r, p, id);
    vu = { ...vu, ...avecLaPose(vu, pose) };
    tout.retirer.push(...pose.retirer);
    tout.ceiling.push(...pose.ceiling);
    tout.fixtures.push(...pose.fixtures);
    if (pose.sansInterrupteur) tout.sansInterrupteur = [...(tout.sansInterrupteur ?? []), ...pose.sansInterrupteur];
  }
  return tout;
}

/**
 * LA PROPOSITION, TRADUITE EN APPAREILS. Un seul geste pour le magasin, donc un
 * seul « Annuler ». Les commandes : celles qui allumaient déjà la pièce ;
 * sinon ses interrupteurs ; sinon un interrupteur posé à l'entrée, double
 * quand il y a deux couches à allumer.
 */
export function poseDeLaProposition(
  plan: PlanAEclairer,
  roomId: string,
  p: PropositionDEclairage,
  id: (prefixe: string) => string = desNoms(),
): PoseDEclairage {
  const part = plan.parts.find((x) => x.roomId === roomId);
  const murs = part?.walls ?? [];
  const outlines = plan.rooms.map((r) => ({ id: r.id, name: r.name, kind: r.kind, area: 0, wallIds: r.wallIds ?? [], outline: plan.parts.find((x) => x.roomId === r.id)?.surface?.pts }));
  const place = fixturePlacement(plan.fixtures, plan.walls, outlines);
  const dedans = plan.fixtures.filter((f) => place.get(f.id) === roomId);
  const anciens = plan.ceiling.filter((c) => c.roomId === roomId && seRemplace(c));
  const appliques = dedans.filter((f) => f.kind === 'applique');
  if (p.deplace) {
    // On recentre : les mêmes lampes, à leur nouvelle place, avec leurs liens et leur numéro.
    const ou = new Map(p.deplace.map((x) => [x.id, x]));
    const elles = anciens.filter((c) => ou.has(c.id));
    return {
      retirer: elles.map((c) => c.id),
      ceiling: elles.map((c) => {
        const { at, angle } = ou.get(c.id)!;
        return { ...c, at, ...(angle !== undefined && c.luminaire ? { luminaire: { ...c.luminaire, angle } } : {}) };
      }),
      fixtures: [],
    };
  }
  const retirer = p.complete ? [] : [...anciens, ...appliques].map((x) => x.id);

  const commandes = dedans.filter((f) => COMMANDES_MURALES.includes(f.kind));
  const allumaient = [...new Set([...anciens, ...appliques].flatMap((c) => c.commands ?? []))].filter((c) => plan.fixtures.some((f) => f.id === c));
  const deuxCouches = new Set(p.points.map((q) => q.couche)).size > 1;
  const fixtures: Fixture[] = [];
  let dehors = false;
  let liens = allumaient.length ? allumaient : commandes.length === 1 ? [commandes[0].id] : [];
  if (liens.length === 0 && commandes.length === 0) {
    const ou = [
      { walls: plan.walls, openings: plan.openings, rooms: outlines, objects: plan.objects, fixtures: plan.fixtures },
      roomId,
      part?.labelAt ?? part?.centroid ?? { x: 0, z: 0 },
    ] as const;
    const pose = interrupteurDeLaPiece(...ou);
    dehors = !pose && sansPlaceALEntree(...ou);
    if (pose) {
      const f: Fixture = { id: id('inter'), kind: deuxCouches ? 'inter2' : 'inter', ...pose };
      fixtures.push(f);
      liens = [f.id];
    }
  }
  /*
    CHAQUE GROUPE DE LAMPES S'ALLUME À PART : la lumière de la pièce d'un côté,
    le reste de l'autre. Sur un double allumage, chacun a sa touche ; avec des
    va-et-vient, chacun a les siens, sous la même plaque.
  */
  const premiere = p.points.some((q) => q.couche === 'general') ? 'general' : p.points[0]?.couche;
  const second = (q: PointPropose) => q.couche !== premiere;
  let duSecond = liens.filter((c) => c.startsWith(SECONDE));
  if (duSecond.length > 0) {
    liens = liens.filter((c) => !duSecond.includes(c));
    if (!deuxCouches && !p.complete) {
      // Un seul groupe maintenant : les seconds mécanismes n'allumeraient plus rien.
      retirer.push(...duSecond, ...liens);
      const seules = (f: Fixture) => plan.fixtures.filter((x) => x.group === f.group && !duSecond.includes(x.id)).length < 2;
      fixtures.push(...commandes.filter((f) => liens.includes(f.id)).map((f) => (seules(f) ? { ...f, group: undefined } : f)));
      duSecond = [];
    }
  } else if (plan.electricite && deuxCouches && !p.complete && fixtures.length === 0 && liens.length === commandes.length && commandes.every((f) => liens.includes(f.id))) {
    const deux = separerLesCommandes({ ...plan, rooms: outlines, placement: place }, roomId, part?.labelAt ?? { x: 0, z: 0 }, commandes, (k) => (k === SECONDE ? id('bis') : id(k)));
    if (deux) {
      retirer.push(...deux.changes.map((f) => f.id));
      fixtures.push(...deux.changes, ...deux.secondes);
      duSecond = deux.secondes.map((f) => f.id);
    }
  }
  const doubleAllumage = liens.length === 1 && [...fixtures, ...commandes].find((f) => f.id === liens[0])?.kind === 'inter2';
  const allumage = (q: PointPropose) => ({
    ...(liens.length ? { commands: duSecond.length && second(q) ? duSecond : liens } : {}),
    ...(doubleAllumage && second(q) ? { touche: 2 as const } : {}),
  });
  const rangs = new Map<number, string>();
  const row = (r: number | undefined) => {
    if (r === undefined) return {};
    if (!rangs.has(r)) rangs.set(r, id('ln'));
    return { row: rangs.get(r)! };
  };
  /*
    LE POINT REMPLACÉ GARDE SON IDENTITÉ : c'est à ses appareils qu'un circuit
    se reconnaît (voir `reperes`). Le nouveau point le plus proche, de même sorte
    d'abord, reprend celle de l'ancien ; un circuit fait de cette seule pièce garde ainsi son numéro.
  */
  const muraux = p.complete ? [] : [...appliques];
  const reprises = new Map<PointPropose, string>();
  const paires = (p.complete ? [] : anciens).flatMap((c) => p.points.filter((q) => q.kind !== 'mural').map((q) => ({ c, q, d: Math.hypot(c.at.x - q.at.x, c.at.z - q.at.z) + (c.kind === q.kind ? 0 : 1000) })));
  for (const { c, q } of paires.sort((a, b) => a.d - b.d)) {
    if (!reprises.has(q) && ![...reprises.values()].includes(c.id)) reprises.set(q, c.id);
  }
  const ceiling: CeilingFixture[] = [];
  for (const q of p.points) {
    if (q.kind === 'mural') {
      const w = q.mur && murLePlusProche(murs, q.at);
      if (!w || !q.mur) continue;
      const u = { x: (w.wall.b.x - w.wall.a.x) / w.L, z: (w.wall.b.z - w.wall.a.z) / w.L };
      const n = perpOf(u);
      const k = muraux.shift();
      fixtures.push({
        // Même raison qu'au plafond : l'applique remplacée garde son identité, donc son circuit.
        id: k?.id ?? id('applique'),
        kind: 'applique',
        wallId: w.wall.id,
        along: w.t * w.L,
        height: q.mur.hauteur,
        side: q.mur.nx * n.x + q.mur.nz * n.z >= 0 ? 1 : -1,
        luminaire: q.luminaire,
        ...allumage(q),
      });
      continue;
    }
    ceiling.push({
      id: reprises.get(q) ?? id('pl'),
      kind: q.kind,
      roomId,
      at: q.at,
      luminaire: q.luminaire,
      ...row(q.rang),
      ...(q.axe ? { axe: q.axe } : {}),
      ...(q.trace ? { trace: q.trace, ferme: q.ferme, retrait: q.retrait } : {}),
      ...allumage(q),
    });
  }
  return { retirer, ceiling, fixtures, ...(dehors ? { sansInterrupteur: [roomId] } : {}) };
}

function murLePlusProche(murs: WallSeg[], p: Pt): { wall: WallSeg; t: number; L: number } | null {
  let out: { wall: WallSeg; t: number; L: number; d: number } | null = null;
  for (const wall of murs) {
    if (wall.type !== 'wall') continue;
    const { dist, t } = pointOnSeg(p, wall.a, wall.b);
    if (dist < 0.35 && (!out || dist < out.d)) out = { wall, t, L: segLength(wall), d: dist };
  }
  return out;
}

/** Ce que la pose laisse à faire, en une phrase ; `null` si chaque pièce a sa commande. À dire en mode Électricité seulement. */
export function interrupteurAPoser(pose: PoseDEclairage, roomId: string, rooms: readonly { id: string; name?: string | null }[]): string | null {
  const ou = pose.sansInterrupteur ?? [];
  if (!ou.length) return null;
  if (ou.length > 1) return `Interrupteur à poser à l’extérieur de ${ou.length} pièces.`;
  const nom = ou[0] === roomId ? null : rooms.find((r) => r.id === ou[0])?.name;
  return `Interrupteur à poser à l’extérieur de la pièce${nom ? ` : ${nom}` : ''}.`;
}
