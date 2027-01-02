/**
 * DÉCALER UN MEUBLE QUI GÊNE — « décalez le meuble », disait le contrôle, sans
 * bouton (inventaire du 02/01/2027, n° 5).
 *
 * Le plus petit déplacement qui libère. Un meuble adossé glisse d'abord le
 * long de son mur : l'écarter de dix centimètres du mur coûte moins à la
 * mesure, et plus à l'œil. Il part avec ce qu'il porte et ses chaises, reste
 * dans sa pièce, et ne gêne ni une autre porte, ni un autre meuble, ni une
 * baie de plus. Verrouillé, ou tenu par l'eau ou le gaz, il ne bouge pas.
 */
import type { ObjectData } from 'react-native-room-scan';
import { estVerrouille } from './alignement';
import { pointInPolygon } from './appearance';
import { couvre, estFixe, horsDesMurs } from './cederLaPlace';
import { contreLeMur, lireLeMur } from './faitsDePiece';
import { meublesQuiSeChevauchent, roomParts, solDesMurs, toFootprint, type RoomShape, type WallSeg } from './floorplan';
import { battantsDesPortes, meublesQuiBloquent } from './passage';
import { porteurs, posesSur } from './posesSurMeubles';
import { avecSesChaises } from './tablee';

export interface PlanMeuble {
  walls: WallSeg[];
  openings: WallSeg[];
  rooms: RoomShape[];
  objects: ObjectData[];
}

/** Trois mètres : plus loin, ce n'est plus décaler. */
const PORTEE = 3;
/** Ce que coûte de quitter son mur, compté en mètres de déplacement. */
const QUITTER_SON_MUR = 0.6;

/** Les paires de meubles l'un dans l'autre ; l'objet posé sur un meuble n'en est pas une. */
export function chevauchementsDe(objects: readonly ObjectData[], sol: number): [string, string][] {
  const portesPar = porteurs(objects, sol);
  return meublesQuiSeChevauchent(
    objects.map((o) => {
      const f = toFootprint(o);
      return {
        id: o.id, cx: f.cx, cz: f.cz, width: f.width, depth: f.depth, yaw: f.yaw,
        y0: f.yCenter - f.height / 2, y1: f.yCenter + f.height / 2, category: o.category,
      };
    }),
  ).filter(([a, b]) => portesPar.get(a) !== b && portesPar.get(b) !== a);
}

const cle = ([a, b]: [string, string]) => [a, b].sort().join('|');

/**
 * Les meubles du plan, celui-ci décalé ; `null` s'il ne peut pas bouger ou si
 * aucune place ne libère. `porte` : la porte à dégager ; `autre` : le meuble
 * dans lequel il est entré.
 */
export function decalerLeMeuble(id: string, plan: PlanMeuble, gene: { porte?: string; autre?: string }): ObjectData[] | null {
  const { walls, openings, rooms, objects } = plan;
  const o = objects.find((x) => x.id === id);
  if (!o || estVerrouille(o) || estFixe(o)) return null;
  const sol = solDesMurs(walls);
  const avecLui = new Set(avecSesChaises(id, objects));
  for (const x of objects) if (avecLui.has(x.id)) for (const y of posesSur(x, objects, sol)) avecLui.add(y.id);
  // Le meuble dans lequel il est entré ne part pas avec lui.
  if (gene.autre) avecLui.delete(gene.autre);
  const groupe = objects.filter((x) => avecLui.has(x.id));
  const reste = objects.filter((x) => !avecLui.has(x.id));

  const centre = { x: o.transform[12], z: o.transform[14] };
  const contour = roomParts(walls, rooms).find((p) => p.surface && pointInPolygon(centre, p.surface.pts))?.surface?.pts;
  if (!contour) return null;
  const battants = battantsDesPortes(openings, walls, rooms);
  const genait = meublesQuiBloquent(battants, groupe, sol);
  const pairesAvant = new Set(chevauchementsDe(objects, sol).map(cle));
  const aLiberer = gene.autre ? cle([id, gene.autre]) : null;
  const tenaient = new Map(groupe.map((x) => [x.id, horsDesMurs(x, walls)]));
  // Un meuble bas sous une fenêtre ne la prive de rien : seules comptent les baies qu'il masque.
  const masque = (x: ObjectData) => openings.filter((b) => b.yCenter - b.height / 2 - sol < x.transform[13] + x.height / 2 - sol - 0.02);
  const bouger = (x: ObjectData, dx: number, dz: number): ObjectData => {
    const t = [...x.transform];
    t[12] += dx;
    t[14] += dz;
    return { ...x, transform: t };
  };

  const convient = (dx: number, dz: number): ObjectData[] | null => {
    if (!pointInPolygon({ x: centre.x + dx, z: centre.z + dz }, contour)) return null;
    const neufs = groupe.map((x) => bouger(x, dx, dz));
    for (const [porte, ids] of meublesQuiBloquent(battants, neufs, sol)) {
      if (porte === gene.porte || ids.some((x) => !genait.get(porte)?.includes(x))) return null;
    }
    if (neufs.some((x) => tenaient.get(x.id) && !horsDesMurs(x, walls))) return null;
    if (neufs.some((x, k) => masque(x).some((b) => couvre(x, b) > couvre(groupe[k], b) + 0.01))) return null;
    const paires = chevauchementsDe([...neufs, ...reste], sol).map(cle);
    if (paires.some((p) => p === aLiberer || !pairesAvant.has(p))) return null;
    return neufs;
  };

  const murs = walls.filter((w) => w.type === 'wall').map((w) => lireLeMur(w, centre)).filter((m) => contreLeMur(o, m, 0.15));
  const yaw = Math.atan2(o.transform[2], o.transform[0]);
  const u = murs[0]?.u ?? { x: Math.cos(yaw), z: Math.sin(yaw) };
  const essais: { dx: number; dz: number; cout: number }[] = [];
  for (const m of murs) for (let d = 0.05; d <= PORTEE; d += 0.05) for (const s of [1, -1]) essais.push({ dx: m.u.x * d * s, dz: m.u.z * d * s, cout: d });
  for (let i = -PORTEE; i <= PORTEE + 1e-9; i += 0.1) {
    for (let j = -PORTEE; j <= PORTEE + 1e-9; j += 0.1) {
      const d = Math.hypot(i, j);
      if (d < 0.05 || d > PORTEE) continue;
      essais.push({ dx: u.x * i - u.z * j, dz: u.z * i + u.x * j, cout: d + (murs.length > 0 ? QUITTER_SON_MUR : 0) });
    }
  }
  essais.sort((a, b) => a.cout - b.cout);
  for (const e of essais) {
    const neufs = convient(e.dx, e.dz);
    if (!neufs) continue;
    const par = new Map(neufs.map((x) => [x.id, x]));
    return objects.map((x) => par.get(x.id) ?? x);
  }
  return null;
}
