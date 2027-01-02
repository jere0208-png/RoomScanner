/**
 * LA CRÉDENCE D'UN MUR VU DE FACE — superviseur design, 02/01/2027 : on la
 * voyait en 3D, ni face au mur ni dans le dossier. La même règle que
 * `revetements` : elle suit les éléments de cuisine contre ce mur, dès qu'il y
 * a un évier, une plaque ou un four, et prend la matière choisie.
 */
import type { ObjectData } from 'react-native-room-scan';
import { solsDesPieces } from '../ui/habillage';
import { MAQUETTE, matieresDesSols } from '../ui/maquette';
import { roomOf, type Pt } from './floorplan';
import { modeleVu } from './furniture';
import { credenceDite } from './modelesFinitions3d';
import { wallFurniture } from './nfc15100';
import { precision } from './precisions';
import { CONTRE, CREDENCE_H, PETIT, colonnes, credenceAssortie, teinteDuSolVu } from './revetements';
import { genreAuMur } from './scene3d';

/** Ce qu'une pièce dit de son sol : son nom, son usage, et ce qu'on a choisi dans « Décorer ». */
type PieceAuSol = { id: string; name?: string | null; kind?: string | null; sol?: string; solTeinte?: string };
/** Le sol sous cet élément, tel que la 3D le montre (voir `solDe`, scene3d). */
function solSous(o: ObjectData, pieces: readonly PieceAuSol[]) {
  const p = pieces.find((r) => r.id === roomOf(o)) ?? (pieces.length === 1 ? pieces[0] : undefined);
  const choisi = p && solsDesPieces([p])[p.id];
  const matiere = choisi && choisi.motif !== undefined ? choisi.motif ?? undefined : p && matieresDesSols([p])[p.id];
  return { matiere, teinte: teinteDuSolVu(MAQUETTE.floor, matiere, choisi) };
}

interface PointDeFace { x: number; y: number }
export interface CredenceDeFace {
  /** Sur la face, en mètres, comme `wallFurniture`. */
  from: number;
  to: number;
  base: number;
  top: number;
  teinte: string;
  /** Les joints de ses carreaux ; vide pour un panneau uni. */
  joints: [PointDeFace, PointDeFace][];
}

export function credencesDeFace(
  face: { A: Pt; ux: number; uz: number; nx: number; nz: number; len: number },
  objets: readonly ObjectData[],
  sol: number,
  hautDuMur: number,
  pieces: readonly PieceAuSol[],
): CredenceDeFace[] {
  const contre = objets.flatMap((o) => {
    const genre = genreAuMur({ category: o.category, modele: modeleVu(o), height: o.height, yb: o.transform[13] - o.height / 2 - sol, attributes: o.attributes });
    if (!genre || genre === 'eau') return [];
    return wallFurniture(face, [o], sol).filter((m) => m.ecart <= CONTRE).map((m) => ({ ...m, o, genre, dite: precision(o.attributes, 'Credence') }));
  });
  contre.sort((p, q) => p.from - q.from);
  const suites: (typeof contre)[] = [];
  let fin = -1;
  for (const m of contre) {
    if (suites.length > 0 && m.from - fin < 0.05) suites[suites.length - 1].push(m);
    else suites.push([m]);
    fin = suites[suites.length - 1].length > 1 ? Math.max(fin, m.to) : m.to;
  }
  return suites.flatMap((ms) => {
    if (!ms.some((m) => m.genre === 'cuisson')) return [];
    const dite = ms.find((m) => m.dite === 'sans' || credenceDite(m.dite))?.dite;
    if (dite === 'sans') return [];
    const matiere = credenceDite(dite);
    const { teinte, carreau } = matiere ? { teinte: matiere.hex, carreau: matiere.carreaux ? PETIT : null } : credenceAssortie(solSous(ms[0].o, pieces));
    // À moins de dix centimètres d'un angle, elle va jusqu'au bout.
    const [a, b] = [ms[0].from, Math.max(...ms.map((m) => m.to))];
    const [from, to] = [a < CONTRE ? 0 : a, b > face.len - CONTRE ? face.len : b];
    const base = Math.min(...ms.map((m) => m.top));
    const top = Math.min(base + CREDENCE_H, hautDuMur);
    if (top - base < 0.05) return [];
    const joints: CredenceDeFace['joints'] = [];
    if (carreau) {
      for (const [, x] of colonnes(to - from, carreau[0])) if (from + x < to - 0.01) joints.push([{ x: from + x, y: base }, { x: from + x, y: top }]);
      for (let y = base + carreau[1]; y < top - 0.01; y += carreau[1]) joints.push([{ x: from, y }, { x: to, y }]);
    }
    return [{ from, to, base, top, teinte, joints }];
  });
}
