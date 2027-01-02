/**
 * CE QUE LES MIROIRS MONTRENT : la boîte de chaque meuble, telle qu'elle est posée. Le natif peint chaque meuble seul et le
 * tient dans sa boîte (`jour_reflet`, RoomScanJour.m) ; un lot par matière ne dit pas où finit l'un, où commence l'autre.
 *
 * Neuf nombres par boîte : centre (x, z), son côté (x, z), demi-largeur, demi-profondeur, bas, haut, et 1 pour une porte.
 * Une fenêtre n'y est pas : le miroir dessine déjà celles de la pièce. Une porte ouverte non plus : son vantail n'est pas
 * dans sa boîte.
 */
export const NOMBRES_PAR_EMPRISE = 9;

interface Pose { category: string; width: number; depth: number; height: number; cx: number; cz: number; yaw: number; yb: number; attributes?: string[] }

const entrouverte = (m: Pose) => (m.attributes ?? []).some((a) => /^Porte(Angle|Glisse)2?:-?(0*[1-9]|0?\.\d*[1-9])/.test(a));

export const emprisesDesReflets = (poses: readonly Pose[]): number[] =>
  poses
    .filter((m) => m.category !== 'fenetre3d' && !(m.category === 'porte3d' && entrouverte(m)))
    .flatMap((m) => [m.cx, m.cz, Math.cos(m.yaw), Math.sin(m.yaw), m.width / 2, m.depth / 2, m.yb, m.yb + m.height, m.category === 'porte3d' ? 1 : 0]);
