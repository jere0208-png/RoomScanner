/**
 * LES LAMPES, ET RIEN D'AUTRE — ce que voit un particulier.
 *
 * Décision du patron : hors du mode Électricité, les lampes se voient partout
 * (plan, 3D, visite, dossier). Pas les prises, ni l'interrupteur, ni les
 * bouches d'air. Le tri est écrit ICI, une fois : chaque écran demande « les
 * lampes de ce plan », aucun ne refait la liste.
 *
 * L'interrupteur né avec une idée d'éclairage existe toujours dans le plan. Il
 * ne se montre pas ; il attend le mode Électricité (voir `store/usage`), et il
 * part avec la dernière lampe qu'il allumait (voir `sansCesLampes`).
 */
import { CEILINGS, type CeilingFixture, type CeilingKind } from './ceiling';
import { COMMANDES_MURALES, facePoint, faceX, pieceDuCote, wallFace, type Fixture } from './electrical';
import type { ObjectData } from 'react-native-room-scan';
import type { Pt, WallSeg } from './floorplan';
import type { RoomKind } from './furniture';
import { contexteDuPoint } from './lumieres';
import { empriseDe, luminaireDe, modeleDe, type PointDeLumiere } from './luminaires';
import { PREFIXE } from './origineDesLampes';
import type { PoseDEclairage } from './pieceAEclairer';

/** Ce qui éclaire. Un ventilateur, une bouche d'air, un détecteur : non. */
export const estUneLampe = (kind: CeilingKind): boolean =>
  CEILINGS[kind].family === 'Éclairage' && kind !== 'ventilateur';

const AUCUNE_LAMPE: CeilingFixture[] = [];
const AUCUNE_APPLIQUE: Fixture[] = [];
const triPlafond = new WeakMap<readonly CeilingFixture[], CeilingFixture[]>();
const triMur = new WeakMap<readonly Fixture[], Fixture[]>();

/** Les lampes du plafond. La même liste rend le même tableau : aucune vue ne se rebâtit pour rien. */
export function lesLampes(ceiling: readonly CeilingFixture[] | undefined): CeilingFixture[] {
  if (!ceiling?.length) return AUCUNE_LAMPE;
  let l = triPlafond.get(ceiling);
  if (!l) {
    l = ceiling.filter((x) => estUneLampe(x.kind));
    triPlafond.set(ceiling, l.length ? l : (l = AUCUNE_LAMPE));
  }
  return l;
}

/** Les appliques du mur : elles éclairent, donc elles se voient. */
export function lesAppliques(fixtures: readonly Fixture[] | undefined): Fixture[] {
  if (!fixtures?.length) return AUCUNE_APPLIQUE;
  let l = triMur.get(fixtures);
  if (!l) {
    l = fixtures.filter((x) => x.kind === 'applique');
    triMur.set(fixtures, l.length ? l : (l = AUCUNE_APPLIQUE));
  }
  return l;
}

/** Combien de lampes éclairent cette pièce, au plafond et aux murs. */
export function lampesDeLaPiece(plan: { ceiling: readonly CeilingFixture[]; fixtures: readonly Fixture[]; walls: WallSeg[]; rooms: Parameters<typeof pieceDuCote>[3] }, roomId: string): number {
  const murs = new Map(plan.walls.map((w) => [w.id, w]));
  return (
    lesLampes(plan.ceiling).filter((c) => c.roomId === roomId).length +
    lesAppliques(plan.fixtures).filter((f) => murs.has(f.wallId) && pieceDuCote(murs.get(f.wallId)!, f.side, plan.walls, plan.rooms) === roomId).length
  );
}

type Pieces = readonly { id: string; name?: string; kind?: RoomKind | null }[];

/** Le point électrique d'un appareil de plafond, dans les mots du catalogue ; `null` s'il n'en a pas. */
const pointDe = (kind: CeilingKind): PointDeLumiere | null =>
  kind === 'dcl' || kind === 'spot' || kind === 'applique' || kind === 'led' ? kind : null;

const hauteurDe = (cl: CeilingFixture, murs: readonly WallSeg[]) => murs.reduce((m, w) => Math.max(m, w.height), 0) || 2.5;

/** Le luminaire d'une lampe du plafond, choisi ou deviné : celui que la 3D dessine. */
function luminaireDuPlafond(cl: CeilingFixture, rooms: Pieces, murs: readonly WallSeg[], objects?: readonly ObjectData[]) {
  const point = pointDe(cl.kind);
  return point ? luminaireDe(cl.luminaire, point, contexteDuPoint(cl.roomId, hauteurDe(cl, murs), rooms, cl.at, objects)) : null;
}

/** LE NOM D'UNE LAMPE, celui du magasin : « Carré plat », pas « Point lumineux DCL ». */
export function nomDeLaLampe(cl: CeilingFixture, rooms: Pieces = [], murs: readonly WallSeg[] = [], objects?: readonly ObjectData[]): string {
  const l = estUneLampe(cl.kind) ? luminaireDuPlafond(cl, rooms, murs, objects) : null;
  return (l && modeleDe(l.modele)?.nom) || CEILINGS[cl.kind].label;
}

export function nomDeLApplique(f: Fixture): string {
  return modeleDe(luminaireDe(f.luminaire, 'mural').modele)?.nom ?? 'Applique';
}

// ------------------------------------------------------------- son dessin, vu de haut

/** Une lampe vue de dessus, en mètres : l'écran et le dossier la dessinent d'après elle. */
export type DessinDeLampe =
  | { id: string; forme: 'rond'; at: Pt; r: number }
  | { id: string; forme: 'barre'; at: Pt; long: number; large: number; angle: number }
  | { id: string; forme: 'trait'; pts: Pt[]; ferme: boolean };

/** Un grand anneau ne couvre pas la table : le plan dit où est la lampe, la 3D dit sa taille. */
const RAYON_MAX = 0.28;

/**
 * LES LAMPES QUI CACHENT UN PETIT OBJET — le vase posé sur la table passait
 * tout entier sous la pastille de la lampe du dessus. Celles-là se dessinent en
 * anneau : on voit la lampe, et le vase dedans. Un meuble, lui, dépasse toujours.
 */
export function lampesSurUnObjet(
  dessins: readonly DessinDeLampe[],
  objets: readonly { cx: number; cz: number; width: number; depth: number }[],
): Set<string> {
  const petits = objets.filter((o) => Math.max(o.width, o.depth) <= 2 * RAYON_MAX);
  const out = new Set<string>();
  for (const d of dessins) {
    if (d.forme === 'trait') continue;
    const [u, w] = d.forme === 'rond' ? [0, d.r] : [Math.max(0, (d.long - d.large) / 2), d.large / 2];
    const angle = d.forme === 'rond' ? 0 : d.angle;
    const cache = petits.some((o) => {
      const [dx, dz] = [o.cx - d.at.x, o.cz - d.at.z];
      const long = Math.max(0, Math.abs(dx * Math.cos(angle) + dz * Math.sin(angle)) - u);
      const travers = -dx * Math.sin(angle) + dz * Math.cos(angle);
      // Son milieu sous la lampe ; à demi caché, il se voit encore.
      return Math.hypot(long, travers) < w + 0.05;
    });
    if (cache) out.add(d.id);
  }
  return out;
}

export function dessinDuPlafond(cl: CeilingFixture, rooms: Pieces, murs: readonly WallSeg[], objects?: readonly ObjectData[]): DessinDeLampe {
  if (cl.trace && cl.trace.length >= 2) return { id: cl.id, forme: 'trait', pts: cl.trace, ferme: !!cl.ferme };
  const l = luminaireDuPlafond(cl, rooms, murs, objects);
  if (!l) return { id: cl.id, forme: 'rond', at: cl.at, r: 0.06 };
  const e = empriseDe(l);
  if (modeleDe(l.modele)?.long || e.long > e.large * 1.5) {
    return { id: cl.id, forme: 'barre', at: cl.at, long: e.long, large: e.large, angle: l.angle };
  }
  return { id: cl.id, forme: 'rond', at: cl.at, r: Math.min(RAYON_MAX, e.long / 2) };
}

/** Une applique : une petite barre au nu du mur, du côté de la pièce qu'elle éclaire. */
export function dessinDeLApplique(f: Fixture, wall: WallSeg, quad?: Parameters<typeof wallFace>[1]): DessinDeLampe {
  const face = wallFace(wall, quad, f.side);
  const e = empriseDe(luminaireDe(f.luminaire, 'mural'));
  const p = facePoint(face, faceX(face, f.along), 0.06);
  return {
    id: f.id, forme: 'barre', at: { x: p.x, z: p.z }, long: Math.max(0.18, e.long), large: 0.11,
    angle: Math.atan2(wall.b.z - wall.a.z, wall.b.x - wall.a.x),
  };
}

/** La boîte qu'une lampe occupe : un nom de pièce, une cote s'en écartent. */
export function boiteDeLaLampe(d: DessinDeLampe): { x: number; z: number; rx: number; rz: number }[] {
  if (d.forme === 'trait') return [];
  if (d.forme === 'rond') return [{ x: d.at.x, z: d.at.z, rx: d.r, rz: d.r }];
  const [co, si] = [Math.abs(Math.cos(d.angle)), Math.abs(Math.sin(d.angle))];
  return [{ x: d.at.x, z: d.at.z, rx: (d.long * co + d.large * si) / 2, rz: (d.long * si + d.large * co) / 2 }];
}

// ------------------------------------------------------------- retirer

/**
 * RETIRER DES LAMPES, HORS DU MODE ÉLECTRICITÉ — et, dans le même « Annuler »,
 * l'interrupteur que l'idée avait posé s'il n'allume plus rien. Personne ne le
 * voit : resté seul, il aurait surgi au premier passage en mode Électricité.
 * Celui de l'électricien, lui, ne part jamais tout seul.
 */
export function sansCesLampes(plan: { ceiling: readonly CeilingFixture[]; fixtures: readonly Fixture[] }, ids: readonly string[]): PoseDEclairage {
  const partis = new Set(ids);
  const restent = [...plan.ceiling, ...plan.fixtures].filter((x) => !partis.has(x.id));
  const liens = [...plan.ceiling, ...plan.fixtures].filter((x) => partis.has(x.id)).flatMap((x) => x.commands ?? []);
  const orphelins = plan.fixtures.filter(
    (f) =>
      liens.includes(f.id) && f.id.startsWith(PREFIXE) && COMMANDES_MURALES.includes(f.kind) &&
      !(f.commands?.length) && !restent.some((x) => x.commands?.includes(f.id)),
  );
  // Un spot seul n'est plus une ligne (même règle que `removeCeiling`).
  const rangs = new Set(plan.ceiling.filter((c) => partis.has(c.id) && c.row).map((c) => c.row!));
  const seuls = plan.ceiling.filter((c) => c.row && rangs.has(c.row) && !partis.has(c.id) && plan.ceiling.filter((x) => x.row === c.row && !partis.has(x.id)).length === 1);
  return {
    retirer: [...partis, ...orphelins.map((f) => f.id), ...seuls.map((c) => c.id)],
    ceiling: seuls.map((c) => ({ ...c, row: undefined, axe: undefined })),
    fixtures: [],
  };
}
