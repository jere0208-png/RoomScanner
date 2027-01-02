/**
 * UNE SEULE LAMPE, CHOISIE PAR SON NOM — « lustre » ouvrait les idées du séjour,
 * six lampes d'un coup. Celle qu'on cherche se pose seule, sans toucher aux
 * autres : au-dessus de la table, sinon au milieu de la pièce ; une applique, au
 * plus long bout de mur libre ; un ruban, en corniche. Le reste (l'interrupteur
 * qui l'allume, ses numéros) est celui des idées (voir `poseDeLaProposition`).
 */
import { facePoint, faceX, wallFace } from './electrical';
import { pointInPolygon } from './appearance';
import { pointOnSeg, type Pt } from './floorplan';
import type { ModeleDeLuminaire } from './luminaires';
import { lirePieceAEclairer, poseDeLaProposition, seRemplace, type PlanAEclairer, type PoseDEclairage } from './pieceAEclairer';
import type { PieceAEclairer, PointPropose } from './propositionsLumiere';
import { rubanPeripherique } from './ruban';
import { volumeAt } from './volumes';

const loin = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
/** Deux lampes de plafond plus proches que cela se confondent (m). */
const ECART = 0.8;
/** L'axe d'une applique (m). */
const HAUTEUR = 1.8;

const bordDe = (piece: PieceAEclairer, p: Pt) => Math.min(...piece.contour.map((a, i) => pointOnSeg(p, a, piece.contour[(i + 1) % piece.contour.length]).dist));

function auPlafond(piece: PieceAEclairer, lampes: Pt[], centre: Pt, suspendue: boolean): Pt | null {
  // Un détecteur, une bouche d'air : un pas de côté suffit.
  const autres = (piece.plafond ?? []).map((l) => l.at);
  const libre = (p: Pt) => lampes.every((l) => loin(l, p) >= ECART) && autres.every((l) => loin(l, p) >= ECART / 2);
  const tables = suspendue ? (piece.meubles ?? []).filter((m) => m.category === 'table' && m.haut > 0.6 && m.bas < 0.2 && m.width * m.depth > 0.5).map((m) => ({ x: m.cx, z: m.cz })) : [];
  const vise = [...tables, centre].find(libre);
  if (vise) return vise;
  // La place la plus dégagée : loin des lampes en place, et pas au ras d'un mur.
  const [xs, zs] = [piece.contour.map((p) => p.x), piece.contour.map((p) => p.z)];
  let mieux: { p: Pt; note: number } | null = null;
  for (let x = Math.min(...xs) + 0.25; x < Math.max(...xs); x += 0.25)
    for (let z = Math.min(...zs) + 0.25; z < Math.max(...zs); z += 0.25) {
      const p = { x, z };
      if (!pointInPolygon(p, piece.contour)) continue;
      const note = Math.min(...lampes.map((l) => loin(l, p)), ...autres.map((l) => 2 * loin(l, p)), 2 * bordDe(piece, p));
      if (!mieux || note > mieux.note + 1e-6) mieux = { p, note };
    }
  return mieux && mieux.note >= ECART / 2 ? mieux.p : null;
}

function auMur(piece: PieceAEclairer, appliques: { at: Pt; hauteur: number }[], large: number): Pick<PointPropose, 'at' | 'mur'> | null {
  const hauteur = Math.max(1.6, Math.min(HAUTEUR, piece.hauteur - 0.36));
  const prises = [...(piece.auMur ?? []), ...appliques].filter((f) => Math.abs(f.hauteur - hauteur) < 0.3);
  let mieux: { at: Pt; mur: NonNullable<PointPropose['mur']>; note: number } | null = null;
  piece.contour.forEach((a, i) => {
    const b = piece.contour[(i + 1) % piece.contour.length];
    const L = loin(a, b);
    if (L < large + 0.2) return;
    const u = { x: (b.x - a.x) / L, z: (b.z - a.z) / L };
    const ici = (t: number, d = 0): Pt => ({ x: a.x + u.x * t + n.x * d, z: a.z + u.z * t + n.z * d });
    let n = { x: -u.z, z: u.x };
    if (!pointInPolygon({ x: a.x + (u.x * L) / 2 + n.x * 0.05, z: a.z + (u.z * L) / 2 + n.z * 0.05 }, piece.contour)) n = { x: -n.x, z: -n.z };
    /** Le mur pris à cette hauteur : une baie, un meuble haut, un autre appareil. */
    const pris = (t: number) => {
      const p = ici(t, 0.1);
      const demi = large / 2 + 0.1;
      if (piece.ouvertures.some((o) => pointOnSeg(p, o.a, o.b).dist < demi + 0.1)) return true;
      if (prises.some((f) => loin(f.at, p) < demi + 0.15)) return true;
      if ((piece.mursBas ?? []).some((w) => pointOnSeg(p, w.a, w.b).dist < 0.3)) return true;
      const eau = volumeAt(p, hauteur, piece.zonesHumides ?? []);
      if (eau !== null && eau !== 2) return true;
      return (piece.meubles ?? []).some((m) => {
        if (m.haut < hauteur - 0.2 || m.bas > hauteur + 0.2) return false;
        const [dx, dz] = [p.x - m.cx, p.z - m.cz];
        const [c, s] = [Math.cos(m.yaw), Math.sin(m.yaw)];
        return Math.abs(dx * c + dz * s) < m.width / 2 + demi && Math.abs(dz * c - dx * s) < m.depth / 2 + 0.15;
      });
    };
    // Chaque bout de mur libre, par son milieu : le plus long l'emporte.
    let debut: number | null = null;
    for (let t = large / 2 + 0.05; ; t += 0.05) {
      const fini = t > L - large / 2 - 0.05;
      if (!fini && !pris(t)) debut ??= t;
      else if (debut !== null) {
        const [milieu, note] = [(debut + t - 0.05) / 2, t - debut];
        if (!mieux || note > mieux.note + 1e-6) mieux = { at: ici(milieu), mur: { hauteur, nx: n.x, nz: n.z }, note };
        debut = null;
      }
      if (fini) break;
    }
  });
  return mieux;
}

/** La pose d'une lampe de l'un de ces modèles, le premier qui convient à la pièce. `null` : aucune place. */
export function poseDUneLampe(plan: PlanAEclairer, roomId: string, modeles: readonly ModeleDeLuminaire[]): PoseDEclairage | null {
  const piece = lirePieceAEclairer(plan, roomId);
  const centre = plan.parts.find((p) => p.roomId === roomId)?.labelAt;
  if (!piece || !centre) return null;
  const mouille = piece.usage === 'sdb' || piece.usage === 'exterieur';
  const m = (mouille && modeles.find((x) => x.humide)) || modeles[0];
  if (!m) return null;
  const luminaire = { modele: m.id };
  const point = ((): PointPropose | null => {
    if (m.pose === 'mural') {
      const appliques = plan.fixtures.flatMap((f) => {
        const w = f.kind === 'applique' && plan.walls.find((x) => x.id === f.wallId);
        if (!w) return [];
        const face = wallFace(w, undefined, f.side);
        const at = facePoint(face, faceX(face, f.along), 0.05);
        return pointInPolygon(at, piece.contour) ? [{ at, hauteur: f.height }] : [];
      });
      const ou = auMur(piece, appliques, m.long ? m.taille.defaut : Math.min(0.4, m.taille.defaut));
      return ou && { kind: 'mural', luminaire, couche: 'general', at: ou.at, mur: ou.mur };
    }
    if (m.pose === 'ruban') {
      const trace = rubanPeripherique(piece.contour, 0.1);
      return trace && { kind: 'led', luminaire, couche: 'general', at: trace[0], trace, ferme: true, retrait: 0.1 };
    }
    const lampes = plan.ceiling.filter((c) => c.roomId === roomId && seRemplace(c) && !c.trace).map((c) => c.at);
    const at = auPlafond(piece, lampes, centre, m.pose === 'suspendu');
    return at && { kind: m.points.includes('dcl') ? 'dcl' : 'spot', luminaire, couche: 'general', at };
  })();
  if (!point) return null;
  return poseDeLaProposition(plan, roomId, { points: [point], complete: true });
}
