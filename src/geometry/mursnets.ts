/**
 * LA SURFACE MURALE NETTE — le tour d'une pièce, ses baies, ses murs.
 *
 * Ce que l'écran, la fiche de pièce, le métré du PDF et le tableur disent
 * d'un mur sort d'ici, et d'ici seulement. Une porte entre deux pièces se
 * retire des DEUX côtés : chacune a sa face de la cloison.
 *
 * Ce fichier portait aussi la liste d'achats (pots, paquets, plinthes) :
 * retirée à la demande du patron, l'app se concentre sur le scan et le plan.
 */
import type { Pt, RoomPart, WallSeg } from './floorplan';
import { estGardeCorps, hauteurDeLaPiece } from './floorplan';

/** Une baie est rattachée au mur qui la porte s'il passe à moins de ça. */
const PRES_DU_MUR = 0.3;

function distanceAuSegment(p: Pt, a: Pt, b: Pt): number {
  const vx = b.x - a.x;
  const vz = b.z - a.z;
  const l2 = vx * vx + vz * vz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.z - a.z) * vz) / l2)) : 0;
  return Math.hypot(p.x - (a.x + t * vx), p.z - (a.z + t * vz));
}

/** Le tour d'un contour fermé. */
export function perimetre(pts: Pt[]): number {
  let tour = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    tour += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return tour;
}

/** Le tour intérieur d'une pièce, et celui des pièces qu'elle entoure. */
export function perimetreDeLaPiece(part: Pick<RoomPart, 'surface' | 'ilots'>): number {
  return perimetre(part.surface?.nu ?? part.surface?.pts ?? []) + (part.ilots ?? []).reduce((t, w) => t + Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z), 0);
}

/** Les baies d'une pièce : celles posées sur l'un de SES murs. */
export function baiesDeLaPiece(part: Pick<RoomPart, 'walls' | 'ilots'>, baies: WallSeg[]): WallSeg[] {
  const murs = part.ilots ? [...part.walls, ...part.ilots] : part.walls;
  return baies.filter((o) => {
    const milieu = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
    return murs.some((w) => distanceAuSegment(milieu, w.a, w.b) < PRES_DU_MUR);
  });
}

/**
 * LA SURFACE MURALE NETTE D'UNE PIÈCE — UN SEUL CALCUL.
 *
 * Relevé du patron, point 5 de la réflexion « grand public » : le même plan
 * donnait trois surfaces de murs — le tableur ne déduisait pas les baies, le
 * PDF sommait les axes des murs, la fiche et « Travaux » le contour. Ce que
 * l'on peint, c'est le TOUR INTÉRIEUR de la pièce sur sa hauteur, moins
 * chaque baie à sa hauteur (jamais plus haute que le mur). L'écran, la
 * fiche, le PDF et le tableur passent tous par ici.
 */
export function mursNetsDe(
  contour: Pt[],
  hauteur: number,
  baies: WallSeg[],
  /**
   * LES MURS DE LA PIÈCE, CHACUN À SA HAUTEUR — revues « Léon » et
   * « Malik » : le tour de la pièce se multipliait par la hauteur de son
   * plus haut mur. Sous les toits, la jambette de 1,10 m comptait 2,55 m ;
   * dans le loft, la cloison de la chambre (2,60 m) comptait 5 m. Chaque
   * côté du contour prend la hauteur du mur qui le porte.
   */
  murs?: readonly WallSeg[],
  /** Les murs des pièces qu'elle entoure (voir `RoomPart.ilots`) : leur face est à elle. */
  ilots: readonly WallSeg[] = [],
): number {
  if (contour.length < 3 || !(hauteur > 0)) return 0;
  const trous = baies.reduce(
    (t, o) => t + Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z) * Math.min(o.height || 0, hauteur),
    0,
  );
  const autour = ilots.reduce((t, w) => t + Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) * (estGardeCorps(w) ? 0 : Math.min(w.height, hauteur)), 0);
  if (!murs || murs.length === 0) return Math.max(0, perimetre(contour) * hauteur + autour - trous);
  let aire = autour;
  for (let i = 0; i < contour.length; i++) {
    const a = contour[i];
    const b = contour[(i + 1) % contour.length];
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    if (L < 1e-9) continue;
    const u = { x: (b.x - a.x) / L, z: (b.z - a.z) / L };
    const m = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    let h = hauteur;
    let mieux = Infinity;
    for (const w of murs) {
      if (w.type !== undefined && w.type !== 'wall') continue;
      const lw = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
      if (lw < 1e-9) continue;
      if (Math.abs((u.x * (w.b.x - w.a.x) + u.z * (w.b.z - w.a.z)) / lw) < 0.95) continue;
      const t = ((m.x - w.a.x) * (w.b.x - w.a.x) + (m.z - w.a.z) * (w.b.z - w.a.z)) / (lw * lw);
      if (t < -0.05 || t > 1.05) continue;
      const d = Math.abs(((m.x - w.a.x) * -(w.b.z - w.a.z) + (m.z - w.a.z) * (w.b.x - w.a.x)) / lw);
      if (d <= 0.35 && d < mieux) {
        mieux = d;
        // Un garde-corps n'a pas de face : ni peinture ni papier peint.
        h = estGardeCorps(w) ? 0 : Math.min(w.height, hauteur);
      }
    }
    aire += L * h;
  }
  return Math.max(0, aire - trous);
}

/** Les murs nets d'une pièce relevée, au centième ; `null` sans contour. */
export function mursNetsDeLaPiece(part: RoomPart, baies: WallSeg[]): number | null {
  if (!part.surface || !(part.surface.area > 0)) return null;
  const contour = part.surface.nu ?? part.surface.pts;
  const nets = mursNetsDe(contour, hauteurDeLaPiece(part), baiesDeLaPiece(part, baies), part.walls, part.ilots);
  return Math.round(nets * 100) / 100;
}
