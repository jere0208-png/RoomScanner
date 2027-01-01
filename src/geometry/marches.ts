/**
 * LA MARCHE ENTRE DEUX PIÈCES.
 *
 * RoomPlan mesure chaque sol à sa hauteur (`sols[].y`) et fait partir les murs du
 * leur. Le plan mettait tout au même niveau : la salle de bains surélevée se
 * découvrait le jour de la pose.
 *
 * Une marche fausse coûte plus cher qu'une marche manquée. Une pièce n'a sa hauteur
 * que si son sol ET le pied de ses murs la disent ; et en dessous de dix centimètres,
 * c'est aussi bien la dérive du scan : rien ne se pose.
 *
 * UN SAUT DU SUIVI RESSEMBLE À UNE MARCHE : tout ce qui suit est relevé quinze
 * centimètres trop haut, le sol, le pied des murs et le plafond ensemble. Deux preuves
 * l'écartent, et il les faut toutes les deux. LE PLAFOND : une marche se prend sur la
 * hauteur de la pièce, il reste où il est. LA PORTE COMMUNE : son seuil est au sol du
 * haut ; relevée avant le saut, elle est restée en bas.
 *
 * LA HAUTEUR NE S'ÉCRIT PAS : à bruit fort, elle se trompe encore de plusieurs
 * centimètres, et aucun vrai relevé n'a eu de marche. On dit où elle est, et par où
 * l'on monte.
 */
import type { ScanResult, SurfaceData } from 'react-native-room-scan';
import { pointInPolygon } from './appearance';
import { couperParConvexe, triangles } from './fichePiece';
import type { Pt, WallSeg } from './floorplan';

/** Le sol d'une pièce au-dessus du plus bas du relevé (m), et ce relevé : deux scans ne se comparent pas. */
export interface NiveauDuSol { h: number; scan: string }

export const MARCHE = {
  /** Une marche ; plus bas, une barre de seuil, un tapis ou la dérive du scan. */
  min: 0.1,
  /**
   * En dessous, il faut aussi le plafond et la porte commune : un saut du suivi n'en
   * fait pas autant.
   */
  sure: 0.3,
  /** Au-dessus, c'est un étage. */
  max: 1.5,
  /** Le pied des murs et le sol d'une pièce, à quatre centimètres près. */
  accord: 0.04,
  /** Le même plafond des deux côtés. Plus large, un faux plafond de la taille du saut passerait plus souvent. */
  plafond: 0.03,
  /** Le seuil de la porte, au sol du haut. */
  seuil: 0.05,
  /** Des sols qu'aucune marche ne sépare, étalés de plus : le relevé a dérivé, on n'en croit aucun. */
  derive: 0.06,
};

const aire = (p: Pt[]) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a.x * b.z - b.x * a.z; }, 0)) / 2;

/** Le sol qui tient la pièce : plus de la moitié d'elle, et aucun autre à une autre hauteur. */
function solDeLaPiece(sols: NonNullable<ScanResult['sols']>, contour: Pt[]): number | null {
  const tris = triangles(contour);
  const parts = sols.map((s) => {
    const pts: Pt[] = [];
    for (let i = 0; i + 1 < s.coins.length; i += 2) pts.push({ x: s.coins[i], z: s.coins[i + 1] });
    return { y: s.y, part: pts.length < 3 ? 0 : tris.reduce((t, tri) => t + aire(couperParConvexe(pts, tri)), 0) / aire(contour) };
  }).sort((p, q) => q.part - p.part);
  const [un, ...autres] = parts;
  if (!un || !Number.isFinite(un.y) || un.part < 0.5) return null;
  return autres.some((s) => s.part > 0.1 && !(Math.abs(s.y - un.y) < MARCHE.accord)) ? null : un.y;
}

/** Le pied des murs, sur les deux tiers du tour qu'on a relevé, est à cette hauteur : le haut de ceux-là, sinon `null`. */
function hautDesMurs(murs: readonly SurfaceData[], contour: Pt[], y: number): number | null {
  let [vu, bon, haut] = [0, 0, 0];
  contour.forEach((a, i) => {
    const b = contour[(i + 1) % contour.length];
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    if (L < 0.3) return;
    const [ux, uz] = [(b.x - a.x) / L, (b.z - a.z) / L];
    const siens = murs.filter((m) => {
      const t = m.transform!;
      const [dx, dz] = [t[12] - a.x, t[14] - a.z];
      const le = dx * ux + dz * uz;
      return Math.abs(t[0] * ux + t[2] * uz) > 0.97 && Math.abs(dz * ux - dx * uz) < 0.3 && Math.min(L, le + m.length / 2) - Math.max(0, le - m.length / 2) > L / 2;
    });
    if (siens.length === 0) return;
    vu += L;
    const sien = siens.find((m) => Math.abs(m.transform![13] - m.height / 2 - y) < MARCHE.accord);
    if (!sien) return;
    bon += L;
    haut += L * (sien.transform![13] + sien.height / 2);
  });
  return vu > 0 && bon > vu * 0.66 ? haut / bon : null;
}

/** Les portes et les passages entre deux pièces : leurs rangs, et leur seuil. */
function portesCommunes(surfaces: readonly SurfaceData[], contours: readonly Pt[][]) {
  const chez = (p: Pt) => contours.findIndex((c) => c.length > 2 && pointInPolygon(p, c));
  return surfaces.flatMap((s) => {
    const t = s.transform;
    if (!t || s.type === 'wall' || s.type === 'window') return [];
    const [p, q] = [0.3, -0.3].map((k) => chez({ x: t[12] - t[2] * k, z: t[14] + t[0] * k }));
    return p < 0 || q < 0 || p === q ? [] : [{ p, q, seuil: t[13] - s.height / 2 }];
  });
}

/**
 * LA HAUTEUR DU SOL DE CHAQUE PIÈCE, `undefined` quand on ne la sait pas. Rien du
 * tout s'il n'y a pas une marche dans le relevé. `contours` : dans le repère du scan.
 */
export function niveauxDesSols(r: ScanResult, contours: readonly Pt[][]): (NiveauDuSol | undefined)[] {
  const rien = contours.map(() => undefined);
  const sols = r.sols ?? [];
  if (sols.length < 2 || contours.length < 2) return rien;
  const surfaces = r.rooms?.length ? r.rooms.flatMap((x) => x.surfaces ?? []) : r.surfaces ?? [];
  const murs = surfaces.filter((s) => s.type === 'wall' && s.transform);
  const lus = contours.map((c) => {
    const y = c.length < 3 ? null : solDeLaPiece(sols, c);
    const haut = y === null ? null : hautDesMurs(murs, c, y);
    return y === null || haut === null ? null : { y, haut };
  });
  /* Les sols d'un même niveau ensemble ; une marche les sépare. */
  type Lu = NonNullable<(typeof lus)[number]>;
  const paliers: Lu[][] = [];
  for (const l of lus.filter((v): v is Lu => v !== null).sort((p, q) => p.y - q.y)) {
    const p = paliers[paliers.length - 1];
    if (p && l.y - p[p.length - 1].y < MARCHE.min) p.push(l); else paliers.push([l]);
  }
  if (paliers.length < 2 || paliers.some((p) => p[p.length - 1].y - p[0].y > MARCHE.derive)) return rien;
  const moyenne = (p: Lu[], de: (l: Lu) => number) => p.reduce((s, l) => s + de(l), 0) / p.length;
  const portes = portesCommunes(surfaces, contours);
  const hauteurs = [0];
  for (let i = 1; i < paliers.length; i++) {
    const [bas, haut] = [paliers[i - 1], paliers[i]];
    const sol = moyenne(haut, (l) => l.y);
    const h = sol - moyenne(bas, (l) => l.y);
    const plafond = moyenne(haut, (l) => l.haut) - moyenne(bas, (l) => l.haut);
    if (h < MARCHE.sure) {
      const communes = portes.filter(({ p, q }) => [[p, q], [q, p]].some(([a, b]) => bas.includes(lus[a]!) && haut.includes(lus[b]!)));
      const auSolDuHaut = communes.every((d) => Math.abs(d.seuil - sol) <= MARCHE.seuil);
      if (Math.abs(plafond) > MARCHE.plafond || communes.length === 0 || !auSolDuHaut) return rien;
    }
    // Quelques centimètres d'écart entre deux plafonds sont ceux du suivi, qui a emporté le sol avec : ils se retranchent.
    hauteurs.push(hauteurs[i - 1] + (Math.abs(plafond) <= MARCHE.derive ? h - plafond : h));
  }
  if (hauteurs[hauteurs.length - 1] > MARCHE.max) return rien;
  const scan = sols.map((s) => s.id).sort()[0];
  return lus.map((l) => (l === null ? undefined : { h: Math.round(hauteurs[paliers.findIndex((p) => p.includes(l))] * 100) / 100, scan }));
}

/** Ce que porte une pièce, quand le relevé l'a dit. */
export const niveauDuSol = (piece: unknown): NiveauDuSol | undefined => (piece as { releve?: { niveau?: NiveauDuSol } } | null | undefined)?.releve?.niveau;

/** Une baie sur une marche : elle mène de la pièce `bas` à la pièce `haut`, `h` mètres plus haut. */
export interface Marche { baie: WallSeg; haut: string; bas: string; h: number }

interface PieceVue { roomId: string; surface: { pts: Pt[] } | null }

/**
 * LES PORTES QU'UNE MARCHE COUPE : les deux pièces ont leur hauteur, lue dans le même
 * scan. Une seule des deux ne dit rien, et l'on n'en dit rien.
 */
export function marchesDuPlan(baies: readonly WallSeg[], rooms: readonly { id: string }[], parts: readonly PieceVue[]): Marche[] {
  const niveaux = new Map(rooms.flatMap((r) => { const n = niveauDuSol(r); return n ? [[r.id, n] as const] : []; }));
  if (niveaux.size < 2) return [];
  return baies.flatMap((baie) => {
    if (baie.type === 'window' || baie.placard) return [];
    const L = Math.hypot(baie.b.x - baie.a.x, baie.b.z - baie.a.z) || 1;
    const chez = (s: number) => {
      const p = { x: (baie.a.x + baie.b.x) / 2 - ((baie.b.z - baie.a.z) / L) * s, z: (baie.a.z + baie.b.z) / 2 + ((baie.b.x - baie.a.x) / L) * s };
      return parts.find((q) => q.surface && pointInPolygon(p, q.surface.pts))?.roomId;
    };
    const [p, q] = [chez(0.3), chez(-0.3)];
    const [np, nq] = [p && niveaux.get(p), q && niveaux.get(q)];
    if (!p || !q || p === q || !np || !nq || np.scan !== nq.scan) return [];
    const h = Math.abs(np.h - nq.h);
    return h < MARCHE.min - 0.005 ? [] : [{ baie, haut: np.h > nq.h ? p : q, bas: np.h > nq.h ? q : p, h }];
  });
}

/** Une baie dans l'épaisseur de son mur (voir `pocheDesMurs`). */
interface BaieDansLeMur { a: Pt; b: Pt; n: Pt; plus: number; moins: number }

/** LE DESSIN D'UNE MARCHE : son nez en travers de la baie, côté bas, et la flèche qui monte. */
export function traitsDeMarche(m: Marche, baie: BaieDansLeMur, parts: readonly PieceVue[]): Pt[][] {
  const mid = { x: (baie.a.x + baie.b.x) / 2, z: (baie.a.z + baie.b.z) / 2 };
  const au = (p: Pt, k: number): Pt => ({ x: p.x + baie.n.x * k, z: p.z + baie.n.z * k });
  const haut = parts.find((p) => p.roomId === m.haut)?.surface?.pts ?? [];
  const s = pointInPolygon(au(mid, 0.3), haut) ? 1 : -1;
  const [bas, sommet] = s > 0 ? [-baie.moins, baie.plus + 0.18] : [baie.plus, -baie.moins - 0.18];
  const L = Math.hypot(baie.b.x - baie.a.x, baie.b.z - baie.a.z) || 1;
  const aile = (k: number): Pt => { const p = au(mid, sommet - s * 0.08); return { x: p.x + ((baie.b.x - baie.a.x) / L) * k, z: p.z + ((baie.b.z - baie.a.z) / L) * k }; };
  return [[au(baie.a, bas), au(baie.b, bas)], [au(mid, bas - s * 0.12), au(mid, sommet)], [aile(0.06), au(mid, sommet), aile(-0.06)]];
}

/**
 * LES PIÈCES MONTÉES À LEUR HAUTEUR, pour la 3D qui compte tout depuis un seul sol :
 * les murs descendent jusqu'à lui, ce qui se mesure depuis le sol d'une pièce s'ajoute
 * à sa hauteur. `null` : tout est de plain-pied, rien ne change.
 */
export function pieceALeurHauteur(walls: WallSeg[], rooms: readonly { id: string; hauteur?: number }[] | undefined) {
  const de = new Map((rooms ?? []).map((r) => [r.id, niveauDuSol(r)?.h ?? 0]));
  // Une pièce montrée seule est son propre sol.
  const bas = Math.min(...de.values());
  if (![...de.values()].some((h) => h - bas > 0.005)) return null;
  const h = (roomId: string | null | undefined) => (de.get(roomId ?? '') ?? bas) - bas;
  const sol = Math.min(...walls.map((w) => w.yCenter - w.height / 2));
  return {
    h,
    walls: walls.map((w) => {
      const pied = w.yCenter - w.height / 2 - sol;
      return w.type !== 'wall' || w.nature === 'gardecorps' || pied < 0.005 ? w : { ...w, height: w.height + pied, yCenter: w.yCenter - pied / 2 };
    }),
  };
}

/** Le sol sous un point, adouci au passage d'une porte : on monte la marche, on ne saute pas. */
export function solSousLesPieds(p: Pt, rooms: readonly { id: string }[], parts: readonly PieceVue[]): number {
  const h = pieceALeurHauteur([], rooms)?.h;
  if (!h) return 0;
  const vus = [[0, 0], [0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]].flatMap(([dx, dz]) => {
    const part = parts.find((q) => q.surface && pointInPolygon({ x: p.x + dx, z: p.z + dz }, q.surface.pts));
    return part ? [h(part.roomId)] : [];
  });
  return vus.length ? vus.reduce((s, y) => s + y, 0) / vus.length : 0;
}
