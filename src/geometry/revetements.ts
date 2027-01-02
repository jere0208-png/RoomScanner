/**
 * LA CRÉDENCE ET LA FAÏENCE — ce qui protège un mur de l'eau, et que presque
 * tout le monde a : au-dessus du plan de travail, autour de la douche et de la
 * baignoire. Personne ne les pose : elles suivent le meuble. Le déplacer les
 * déplace, l'enlever les enlève.
 *
 * LA DOUCHE EST CARRELÉE — des carreaux de soixante par trente couchés, joints alignés,
 * partis du sol et de l'angle. Une image, pas un relevé : aucun chiffre et
 * aucun document n'en parle.
 *
 * Pour la carte graphique seulement, comme les plinthes (voir `plinthes`).
 */
import { luminance, mixHex } from './appearance';
import type { Pt } from './floorplan';
import { credenceDite } from './modelesFinitions3d';
import { avance, dedans, entre, largeurDeLaBaie, lecteurDesNus, type Batis, type Intervalle, type Nu } from './plinthes';
import type { Face3D, P3 } from './scene3d';
import { TEINTES } from './teintes';

/** Huit millimètres : un carreau et sa colle, ou un panneau. */
export const REVETEMENT_EP = 0.008;
const EP = REVETEMENT_EP;
/** Du plan de travail aux meubles hauts. */
export const CREDENCE_H = 0.55;
/** Le carreau, et son joint. */
const LARGE = 0.6;
const HAUT = 0.3;
const JOINT = 0.003;
/** Le carreau d'une crédence, plus petit que celui d'une douche. */
export const PETIT: [number, number] = [0.2, 0.1];
/** La crédence assortie prend la matière du sol : ses carreaux de soixante, ou ses lames, couchées. */
const ASSORTIES: Record<'parquet' | 'carrelage', [number, number]> = { carrelage: [0.6, 0.6], parquet: [1.2, 0.135] };

/** La teinte d'un sol tel qu'on le voit : celui qu'on a choisi, sinon celui que le nom de la pièce suggère. */
export function teinteDuSolVu(fond: string, matiere: 'parquet' | 'carrelage' | undefined, choisi?: { hex: string } | null): string {
  if (choisi) return mixHex(fond, choisi.hex, 0.85);
  return matiere === 'parquet' ? mixHex(fond, '#C89A66', 0.55) : matiere === 'carrelage' ? mixHex(fond, '#E3E6E4', 0.6) : fond;
}

/** Une crédence : sa teinte, son carreau (rien pour un panneau uni), et si elle luit. */
export interface Credence { teinte: string; carreau: [number, number] | null; luit: boolean }
/** « Assortie au sol » : la même matière, de la même teinte ; un béton, une moquette ne donnent que la leur. */
export const credenceAssortie = (sol: { teinte: string; matiere?: 'parquet' | 'carrelage' }): Credence => ({
  teinte: sol.teinte,
  carreau: sol.matiere ? ASSORTIES[sol.matiere] : null,
  luit: sol.matiere === 'carrelage',
});
/**
 * LA CRÉDENCE D'OFFICE, quand personne n'a choisi : ce qu'un cuisiniste pose.
 * Sous des façades de bois ou claires, de petits carreaux clairs ; sous des
 * façades franches, un panneau uni qui prolonge le plan de travail. Assortie à
 * un parquet, elle mettait des lames de bois derrière la plaque.
 */
export function credenceDOffice(facade: string | undefined): Credence {
  const claire = !facade || luminance(facade) > 0.55;
  return { teinte: mixHex(TEINTES.quartz, facade ?? TEINTES.chene, claire ? 0.04 : 0.08), carreau: claire ? PETIT : null, luit: true };
}
/** Celle d'un élément de cuisine, pour la 3D, le mur vu de face et le dossier : son choix, sinon le carrelage du sol, sinon celle d'office. */
export function credencePour(valeur: string | undefined, sol: { teinte: string; matiere?: 'parquet' | 'carrelage' } | undefined, facade: string | undefined): Credence | 'sans' {
  if (valeur === 'sans') return 'sans';
  const dite = credenceDite(valeur);
  if (dite) return { teinte: dite.hex, carreau: dite.carreaux ? PETIT : null, luit: true };
  return sol && (valeur === 'assortie' || sol.matiere === 'carrelage') ? credenceAssortie(sol) : credenceDOffice(facade);
}
/** L'élément qui la décide pour toute la ligne : celui où l'on a choisi, puis l'évier, la plaque ou le four ; le même d'où qu'on la lise. */
export const celuiQuiDecide = <T extends { id: string; genre: string; choisie: boolean }>(ms: readonly T[]): T =>
  [...ms].sort((a, b) => Number(b.choisie) - Number(a.choisie) || Number(b.genre === 'cuisson') - Number(a.genre === 'cuisson') || (a.id < b.id ? -1 : 1))[0];
/** Sept rangs entiers, deux mètres dix : aucun carreau coupé en haut. */
const FAIENCE_H = 7 * (HAUT + JOINT);
/** Au-delà, le meuble n'est pas contre ce mur. */
export const CONTRE = 0.1;

export interface MeubleRevetu {
  id: string;
  emprise: Pt[];
  /** `eau` : douche ou baignoire. `plan` : élément de cuisine. `cuisson` : évier ou plaque, sans quoi pas de crédence. */
  genre: 'eau' | 'plan' | 'cuisson';
  /** Le dessus du plan de travail. */
  haut: number;
  /** De sa faïence. */
  teinte: string;
  /** La crédence derrière cet élément (voir `credencePour`) ; `sans` : aucune. */
  credence: Credence | 'sans';
  /** On l'a choisie dans la fiche (« Crédence au mur ») : elle vaut pour toute la ligne. */
  choisie: boolean;
}

/**
 * LES CARREAUX LE LONG DU MUR, en mètres depuis `a` : pleins depuis l'angle,
 * le dernier coupé. S'il n'en restait qu'un filet, on coupe pareil aux deux
 * bouts, comme un carreleur.
 */
export function colonnes(L: number, large = LARGE): Intervalle[] {
  const pas = large + JOINT;
  const reste = L % pas;
  const debut = L > pas && reste > 0 && reste < 0.1 ? (pas + reste) / 2 - pas : 0;
  const out: Intervalle[] = [];
  for (let x = debut; x < L - JOINT; x += pas) out.push([Math.max(0, x), Math.min(L, x + large)]);
  return out;
}

export function facesDesRevetements(o: Batis & { meubles: MeubleRevetu[] }): Face3D[] {
  if (!o.meubles.some((m) => m.genre !== 'plan')) return [];
  const lire = lecteurDesNus(o);
  const faces: Face3D[] = [];
  /** Un panneau sur une face de mur, percé de ses baies. */
  const panneau = (nu: Nu, [t0, t1]: Intervalle, y0: number, y1: number, baies: { t: Intervalle; y0: number; y1: number }[], teinte: string, carrele: [number, number] | null, luit: boolean) => {
    const [LARGEUR, RANG] = carrele ?? [LARGE, HAUT];
    const u = { x: (nu.q.x - nu.p.x) / nu.L, z: (nu.q.z - nu.p.z) / nu.L };
    // `plinthe` : sans arêtes à elle. Sinon, déplacer une douche referait celles de tout le bâti.
    const poser = (pts: P3[], normal: P3, fill = teinte, luisant = false) =>
      faces.push({ pts, fill, ...(luisant ? { luisant } : {}), stroke: null, shade: true, normal, plinthe: true, wallId: nu.wallId, roomSide: { x: nu.n.x, y: 0, z: nu.n.z } });
    const en = (t: number, y: number, d: number): P3 => ({ ...avance(entre(nu.p, nu.q, t), nu.n, d), y });
    /*
      LES JOINTS SONT TAILLÉS DANS LE PANNEAU, pas posés dessus : rien ne se
      dispute un pixel, tout part dans le maillage du bâti (aucun lot de dessin
      de plus), et les morceaux se touchent, ce qui en fait une seule face pour
      le jour de la visite.
    */
    const joint = mixHex(teinte, '#5A5854', 0.34);
    /** Aucun carreau du même ton que son voisin, comme au sortir du four : d'un seul aplat, le mur se lisait comme du papier. */
    const tons = [0, 0.055, 0.02, 0.085, 0.035].map((k) => mixHex(teinte, '#8E867A', k));
    const devant = (a: number, b: number, x: number, y: number, fill?: string) =>
      poser([en(a, x, EP), en(b, x, EP), en(b, y, EP), en(a, y, EP)], { x: nu.n.x, y: 0, z: nu.n.z }, fill, luit && fill !== joint);
    /** Les carreaux partent de l'angle : le bout du panneau le plus près d'un bout du mur. */
    const [w0, w1] = [nu.libre[0][0], nu.libre[nu.libre.length - 1][1]];
    const depuisLaFin = w1 - t1 < t0 - w0 - 1e-6;
    /** Dans un angle, le carreau de l'autre mur couvre le début de celui-ci, puis vient le joint de l'angle. */
    const coin = (depuisLaFin ? 1 - t1 : t0) * nu.L < 0.02 ? EP + JOINT : 0;
    const cols = carrele
      ? colonnes((t1 - t0) * nu.L - coin, LARGEUR)
          .map(([x, y]) => [(x + coin) / nu.L, (y + coin) / nu.L])
          .map(([x, y]): Intervalle => (depuisLaFin ? [t1 - y, t1 - x] : [t0 + x, t0 + y]))
          .sort((p, r) => p[0] - r[0])
      : [];
    const carreler = (a: number, b: number, x: number, y: number) => {
      for (let r = Math.floor((x - y0) / (RANG + JOINT) + 1e-6); y0 + r * (RANG + JOINT) < y - 1e-6; r++) {
        const bas = y0 + r * (RANG + JOINT);
        const [c0, c1] = [Math.max(x, bas), Math.min(y, bas + RANG)];
        if (c1 > c0) {
          let fin = a;
          for (const [k, [t, u]] of cols.entries()) {
            const [d, f] = [Math.max(a, t), Math.min(b, u)];
            if (f <= d) continue;
            if (d > fin + 1e-9) devant(fin, d, c0, c1, joint);
            devant(d, f, c0, c1, tons[(k * 2 + r) % tons.length]);
            fin = f;
          }
          if (b > fin + 1e-9) devant(fin, b, c0, c1, joint);
        }
        const [j0, j1] = [Math.max(x, bas + RANG), Math.min(y, bas + RANG + JOINT)];
        if (j1 > j0 + 1e-6) devant(a, b, j0, j1, joint);
      }
    };
    const bords = [t0, t1, ...baies.flatMap((b) => b.t)].filter((t) => t >= t0 && t <= t1).sort((a, b) => a - b);
    for (let i = 1; i < bords.length; i++) {
      const [a, b] = [bords[i - 1], bords[i]];
      if ((b - a) * nu.L < 0.005) continue;
      const tm = (a + b) / 2;
      let hauteurs: Intervalle[] = [[y0, y1]];
      for (const h of baies) {
        if (tm > h.t[0] && tm < h.t[1]) hauteurs = hauteurs.flatMap(([x, y]): Intervalle[] => [[x, Math.min(y, h.y0)], [Math.max(x, h.y1), y]]);
      }
      for (const [x, y] of hauteurs) {
        if (y - x < 0.03) continue;
        if (carrele) carreler(a, b, x, y);
        else devant(a, b, x, y);
        poser([en(a, y, EP), en(b, y, EP), en(b, y, 0), en(a, y, 0)], { x: 0, y: 1, z: 0 });
      }
    }
    for (const [t, s] of [[t0, -1], [t1, 1]] as const) {
      if (baies.some((h) => t > h.t[0] - 1e-6 && t < h.t[1] + 1e-6 && h.y0 < y1 && h.y1 > y0)) continue;
      poser([en(t, y0, 0), en(t, y0, EP), en(t, y1, EP), en(t, y1, 0)], { x: u.x * s, y: 0, z: u.z * s });
    }
  };
  for (const w of o.walls) {
    const q = o.quads.get(w.id);
    if (w.type !== 'wall' || !q) continue;
    for (const [A, B] of [[q.a1, q.b1], [q.b2, q.a2]] as const) {
      const nu = lire(w.id, A, B);
      if (!nu || nu.libre.length === 0) continue;
      const [p, r] = [avance(A, nu.n, CONTRE), avance(B, nu.n, CONTRE)];
      /** Ce que ces meubles couvrent du mur, les voisins réunis. */
      const couvert = (ms: MeubleRevetu[]) => {
        const parts = ms.flatMap((m) => dedans(p, r, m.emprise).map((t) => ({ t: [...t] as Intervalle, ms: [m] })));
        parts.sort((a, b) => a.t[0] - b.t[0]);
        const out: typeof parts = [];
        for (const c of parts) {
          const avant = out[out.length - 1];
          if (avant && (c.t[0] - avant.t[1]) * nu.L < 0.05) {
            avant.t[1] = Math.max(avant.t[1], c.t[1]);
            avant.ms.push(...c.ms);
          } else out.push(c);
        }
        return out;
      };
      const baies = (o.holes.get(w.id) ?? []).map((h) => ({ t: largeurDeLaBaie(o, w, A, B, h, 0), y0: h.y0, y1: h.y1 }));
      const poser = (t: Intervalle, y0: number, y1: number, teinte: string, carrele: [number, number] | null, luit: boolean) => {
        // À moins de dix centimètres d'un angle ou d'une porte, on va jusqu'au bout : pas de bande de peinture oubliée.
        const pres = CONTRE / nu.L;
        for (const [a, b] of nu.libre) {
          const c: Intervalle = [t[0] < a + pres ? a : t[0], t[1] > b - pres ? b : t[1]];
          if ((c[1] - c[0]) * nu.L > 0.2) panneau(nu, c, y0, Math.min(y1, w.height - 0.002), baies, teinte, carrele, luit);
        }
      };
      for (const c of couvert(o.meubles.filter((m) => m.genre === 'eau'))) poser(c.t, 0, FAIENCE_H, c.ms[0].teinte, [LARGE, HAUT], true);
      for (const c of couvert(o.meubles.filter((m) => m.genre !== 'eau'))) {
        if (!c.ms.some((m) => m.genre === 'cuisson')) continue;
        const haut = Math.min(...c.ms.map((m) => m.haut));
        const k = celuiQuiDecide(c.ms).credence;
        if (k !== 'sans') poser(c.t, haut, haut + CREDENCE_H, k.teinte, k.carreau, k.luit);
      }
    }
  }
  return faces;
}

/**
 * UNE PRISE SE POSE SUR LA CRÉDENCE, PAS DESSOUS : le fond de son puits est à
 * un millimètre et demi du mur, le carreau l'aurait bouchée. Rend la pose
 * avancée de l'épaisseur du panneau quand il y en a un derrière elle.
 */
export function surLeRevetement<T extends { x: number; y: number; z: number; wallId?: string; nx?: number; nz?: number }>(pose: T, panneaux: Face3D[]): T {
  const { nx = 0, nz = 0 } = pose;
  const dessous = panneaux.some((f) => {
    const [a, b, c] = f.pts;
    if (f.wallId !== pose.wallId || !f.normal || f.normal.x * nx + f.normal.z * nz < 0.99) return false;
    const l2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2;
    const t = ((pose.x - a.x) * (b.x - a.x) + (pose.z - a.z) * (b.z - a.z)) / l2;
    return t >= 0 && t <= 1 && pose.y >= a.y && pose.y <= c.y;
  });
  return dessous ? { ...pose, x: pose.x + nx * REVETEMENT_EP, z: pose.z + nz * REVETEMENT_EP } : pose;
}
