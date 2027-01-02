/**
 * LA MÊME PIÈCE, SCANNÉE UNE DEUXIÈME FOIS, après une cote tapée à la main.
 *
 * L'app la posait à côté, en double, ou remesurait le mur et disait
 * « Vérifiez-les ». La cote de la personne tient : le plan reste tel quel, et
 * l'app dit l'écart quand le scan lit autre chose, de plus de trois
 * centimètres. Ce que ce scan a vu de neuf (une fenêtre, un meuble) s'ajoute.
 */
import type { ObjectData } from 'react-native-room-scan';
import { niveauDe, pointOnSeg, segLength, type Pt, type WallSeg } from './floorplan';
import { memeBaie, mursCorriges, versLeBrut, versLePlan, type Cale, type PlanRendu } from './retouches';
import { contours, partage, perdues } from './reunionSure';

/** « Quelques centimètres » : au-delà, le scan et le mètre ne disent pas la même chose. */
export const ECART_A_DIRE = 0.03;

interface Releve {
  walls: WallSeg[];
  openings: WallSeg[];
}

const milieu = (w: { a: Pt; b: Pt }): Pt => ({ x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 });
const loin = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z);

/** Le plan rendu par le scan d'avant, à sa place d'aujourd'hui. */
const renduAuPlan = (rendu: PlanRendu, cale: Cale): Releve => {
  const d = <W extends WallSeg>(w: W): W => ({ ...w, a: versLePlan(versLeBrut(w.a, rendu), cale), b: versLePlan(versLeBrut(w.b, rendu), cale) });
  return { walls: rendu.walls.map(d), openings: rendu.openings.map(d) };
};

/** Ce que ce tour a de mur sur la droite de `w` (m) : 0 quand il n'y passe pas. */
function surSaDroite(tour: Pt[], w: WallSeg): number {
  const l = segLength(w) || 1;
  const u = { x: (w.b.x - w.a.x) / l, z: (w.b.z - w.a.z) / l };
  return tour.reduce((t, p, i) => {
    const q = tour[(i + 1) % tour.length];
    const d = loin(p, q);
    if (d < 0.05 || Math.abs(((q.x - p.x) * u.z - (q.z - p.z) * u.x) / d) > 0.06) return t;
    const m = milieu({ a: p, b: q });
    return Math.abs((m.x - w.a.x) * u.z - (m.z - w.a.z) * u.x) < 0.2 ? t + d : t;
  }, 0);
}

export interface MemePiece {
  /** Le contour de chaque pièce revue, tel que ce scan la voit, au plan. */
  tours: Pt[][];
  /** Le mur dont la cote s'écarte le plus du relevé : de combien il est plus long que lui (m). */
  ecart: { id: string; de: number } | null;
}

/**
 * CE SCAN NE MONTRE-T-IL QUE DES PIÈCES DÉJÀ AU PLAN, ET TOUJOURS LÀ ? `null`
 * sinon : une pièce neuve, ou pas une pièce fermée à comparer. `venu` : le
 * dernier scan, soudé, au plan. `cote` : ce que le plan écrit sur ce mur.
 */
export function memePieceScannee(rendu: PlanRendu, ici: Releve, venu: Releve, cale: Cale, cote: (w: WallSeg) => number = segLength): MemePiece | null {
  const tours = contours(venu);
  if (tours.length === 0) return null;
  const avant = renduAuPlan(rendu, cale);
  const connus = contours(avant);
  if (perdues(tours, connus, false) > 0) return null;
  const auPlan = contours(ici);
  const paires = tours.map((c) => ({ c, r: [...connus].sort((p, q) => partage(c, q).union - partage(c, p).union)[0] }));
  // Retirée, ou refaite autrement depuis : elle n'est plus au plan, ce scan la ramène.
  if (!paires.every(({ r }) => auPlan.some((p) => partage(r, p).union > 0.5))) return null;
  const ecarts = mursCorriges(rendu, ici.walls, cale).flatMap((w) => {
    const o = avant.walls.find((x) => x.id === w.id)!;
    return paires.flatMap(({ c, r }) => {
      const [lu, su] = [surSaDroite(c, o), surSaDroite(r, o)];
      // Ce mur, rescanné : sa longueur d'alors, et ce que le scan neuf y change.
      return lu > 0 && su > 0 ? [{ id: w.id, de: segLength(w) - (segLength(o) + lu - su) }] : [];
    });
  });
  // Celui qu'on a tapé d'abord, tant qu'il mesure encore cela : son vis-à-vis n'a fait que suivre.
  const tape = ({ id }: { id: string }) => {
    const w = ici.walls.find((x) => x.id === id)!;
    return w.coteTapee !== undefined && Math.abs(cote(w) - w.coteTapee) < 0.011 ? 0 : 1;
  };
  const pire = ecarts.filter((e) => Math.abs(e.de) > ECART_A_DIRE).sort((p, q) => tape(p) - tape(q) || Math.abs(q.de) - Math.abs(p.de))[0];
  return { tours, ecart: pire ?? null };
}

/** Les baies que les scans d'avant n'avaient pas vues, chacune sur le mur du plan le plus proche. */
export function baiesNeuves(rendu: PlanRendu, ici: Releve, venues: readonly WallSeg[], cale: Cale): WallSeg[] {
  const avant = renduAuPlan(rendu, cale).openings;
  const posees: WallSeg[] = [...ici.openings];
  return venues.flatMap((v) => {
    // Connue, même retirée ou changée depuis par la personne : elle n'y revient pas.
    if ([...avant, ...posees].some((o) => o.id === v.id || memeBaie(v, o))) return [];
    const m = milieu(v);
    const l = segLength(v) || 1;
    const mur = ici.walls
      .filter((w) => w.type === 'wall' && niveauDe(w) === niveauDe(v) && segLength(w) > l + 0.1)
      .filter((w) => Math.abs(((v.b.x - v.a.x) * (w.b.z - w.a.z) - (v.b.z - v.a.z) * (w.b.x - w.a.x)) / (l * segLength(w))) < 0.1)
      .map((w) => ({ w, ...pointOnSeg(m, w.a, w.b) }))
      .filter((x) => x.dist < 0.6)
      .sort((p, q) => p.dist - q.dist)[0];
    if (!mur) return [];
    const { w } = mur;
    const L = segLength(w);
    const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
    const t = Math.min(L - l / 2 - 0.05, Math.max(l / 2 + 0.05, mur.t * L));
    const sens = (v.b.x - v.a.x) * u.x + (v.b.z - v.a.z) * u.z < 0 ? -1 : 1;
    const au = (d: number): Pt => ({ x: w.a.x + u.x * d, z: w.a.z + u.z * d });
    const neuve = { ...v, a: au(t - (sens * l) / 2), b: au(t + (sens * l) / 2) };
    // Là où la personne a déjà mis une baie, la sienne reste.
    if (posees.some((o) => pointOnSeg(milieu(o), w.a, w.b).dist < 0.2 && loin(milieu(o), milieu(neuve)) < (segLength(o) + l) / 2)) return [];
    posees.push(neuve);
    return [neuve];
  });
}

/** Les meubles que les scans d'avant n'avaient pas vus, et qu'aucun meuble du plan n'occupe. */
export function meublesNeufs(rendu: PlanRendu, ici: readonly ObjectData[], venus: readonly ObjectData[], cale: Cale): ObjectData[] {
  const place = (o: ObjectData): Pt => ({ x: o.transform[12], z: o.transform[14] });
  return venus.filter((v) => {
    const p = place(v);
    const su = rendu.objects.some((o) => o.id === v.id || (o.category === v.category && loin(versLePlan(versLeBrut(place(o), rendu), cale), p) < 0.5));
    return !su && !ici.some((o) => o.id === v.id || loin(place(o), p) < Math.max(0.3, Math.min(o.width, o.depth, v.width, v.depth) / 2 + 0.1));
  });
}
