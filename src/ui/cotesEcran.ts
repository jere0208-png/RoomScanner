/**
 * OÙ SE POSENT LES COTES DE LA MAQUETTE, À L'ÉCRAN.
 *
 * Contrôles design du 30/12 : au faîte ou au sol selon un seuil d'angle, une
 * cote finissait toujours par tomber sur la maison à une inclinaison ou une
 * autre (noir sur le noir des murs, blanc sur la façade claire). On ne devine
 * plus : chaque façade essaie des places, de la plus naturelle à la plus
 * écartée, et garde la première dont la ligne et le chiffre sortent vraiment
 * du volume sans croiser une autre cote. Aucune ne convient : elle se tait.
 */
import {
  coteDeFacade,
  coteDeHauteur,
  type Cote3D,
  type FacadeACoter,
  type P3,
} from '../geometry/cotes3d';
import type { Pt, WallQuad, WallSeg } from '../geometry/floorplan';

interface Pe {
  x: number;
  y: number;
}

export interface CoteEcran {
  /** La ligne de cote. */
  a: Pe;
  b: Pe;
  rappels: [Pe, Pe][];
  texte: string;
  /** Le pied du chiffre, et son angle. */
  x: number;
  y: number;
  angle: number;
}

/** Un volume plein à l'écran : son contour convexe et sa boîte. */
export interface Plein {
  pts: Pe[];
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Un carré que rien d'autre ne doit couvrir. */
export interface Obstacle {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Les écarts essayés, du plus près au plus loin de la façade (m). */
const ECARTS = [0.45, 0.65, 0.9, 1.2, 1.55, 2];
/** La demi-hauteur du chiffre, et l'air qu'il garde avec la maison. */
const DEMI_CHIFFRE = 6;
/** Plus courte à l'écran, une cote ne porte pas son chiffre. */
const LIGNE_MIN = 24;
/** Et la hauteur, écrite le long d'une ligne qui fuit, moins encore. */
const HAUTEUR_MIN = 46;

export const largeurDuChiffre = (texte: string) => texte.length * 5.6;

const enveloppe = (pts: Pe[]): Pe[] => {
  const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  const tour = (o: Pe, a: Pe, b: Pe) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const moitie = (l: Pe[]) => {
    const out: Pe[] = [];
    for (const q of l) {
      while (out.length >= 2 && tour(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
      out.push(q);
    }
    return out.slice(0, -1);
  };
  return [...moitie(p), ...moitie([...p].reverse())];
};

const plein = (pts: Pe[]): Plein => ({
  pts,
  x0: Math.min(...pts.map((p) => p.x)),
  y0: Math.min(...pts.map((p) => p.y)),
  x1: Math.max(...pts.map((p) => p.x)),
  y1: Math.max(...pts.map((p) => p.y)),
});

const dans = (x: number, y: number, v: Plein) => {
  if (x < v.x0 || x > v.x1 || y < v.y0 || y > v.y1) return false;
  let oui = false;
  const c = v.pts;
  for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
    if (c[i].y > y !== c[j].y > y && x < ((c[j].x - c[i].x) * (y - c[i].y)) / (c[j].y - c[i].y) + c[i].x) oui = !oui;
  }
  return oui;
};

/**
 * Ce que la maison couvre à l'écran : chaque mur en bloc, et le sol des pièces.
 * Les murs TELS QU'ILS SONT DESSINÉS (`facadesEpaisses`) : mesurées sur le mur
 * relevé, dix centimètres plus mince, les cotes se collaient à la façade.
 */
export function pleinsDeLaMaison(
  walls: WallSeg[],
  quads: Map<string, WallQuad>,
  sols: Pt[][],
  project: (p: P3) => Pe,
): Plein[] {
  const out: Plein[] = [];
  for (const w of walls) {
    const q = quads.get(w.id);
    if (!q) continue;
    const coins = [q.a1, q.b1, q.b2, q.a2];
    out.push(plein(enveloppe([0, w.height].flatMap((y) => coins.map((p) => project({ x: p.x, y, z: p.z }))))));
  }
  for (const s of sols) if (s.length >= 3) out.push(plein(s.map((p) => project({ x: p.x, y: 0, z: p.z }))));
  return out;
}

/**
 * Deux lignes de cote se croisent-elles ? Dans un angle rentrant, elles se
 * coupent près de leurs bouts, comme sur un plan coté : `coin` le permet.
 */
const seCoupent = (a: Pe, b: Pe, c: Pe, d: Pe, coin: boolean) => {
  const det = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
  if (Math.abs(det) < 1e-6) return false;
  const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / det;
  const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / det;
  if (t <= 0 || t >= 1 || u <= 0 || u >= 1) return false;
  return !(coin && Math.min(t, 1 - t) < 0.3 && Math.min(u, 1 - u) < 0.3);
};

/** Le chiffre, en petits carrés le long de sa ligne : un obstacle qui tourne avec elle. */
const carresDuChiffre = (c: CoteEcran): Obstacle[] => {
  const r = (c.angle * Math.PI) / 180;
  const demi = largeurDuChiffre(c.texte) / 2 - DEMI_CHIFFRE;
  // Du pied de la ligne au milieu des chiffres.
  const cx = c.x + Math.sin(r) * 3.8;
  const cy = c.y - Math.cos(r) * 3.8;
  return [-1, -0.5, 0, 0.5, 1].map((t) => ({
    x: cx + Math.cos(r) * demi * t,
    y: cy + Math.sin(r) * demi * t,
    w: 2 * DEMI_CHIFFRE,
    h: 2 * DEMI_CHIFFRE,
  }));
};

/** Ce que les étiquettes de surface doivent laisser voir : les chiffres et les lignes. */
export function obstaclesDesCotes(cotes: CoteEcran[]): Obstacle[] {
  const out: Obstacle[] = [];
  for (const c of cotes) {
    out.push(...carresDuChiffre(c));
    const n = Math.max(1, Math.round(Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y) / 10));
    for (let i = 0; i <= n; i++) {
      out.push({ x: c.a.x + ((c.b.x - c.a.x) * i) / n, y: c.a.y + ((c.b.y - c.a.y) * i) / n, w: 2, h: 2 });
    }
  }
  return out;
}

export function rangerLesCotes(
  facades: FacadeACoter[],
  pleins: Plein[],
  vers: { x: number; z: number },
  project: (p: P3) => Pe,
  ecran: { w: number; h: number },
  /**
   * Vue du dessus : pas de hauteur (sa ligne filait vers le bord), et les
   * cotes au faîte d'abord, des quatre côtés. Une rangée au sol, sous le noir des murs, était plus
   * courte que celle d'en face et ses rappels traversaient le mur.
   */
  duDessus = false,
): CoteEcran[] {
  const surLaMaison = (x: number, y: number) => pleins.some((v) => dans(x, y, v));
  const horsEcran = (o: Obstacle) =>
    o.x - o.w / 2 < 0 || o.x + o.w / 2 > ecran.w || o.y - o.h / 2 < 0 || o.y + o.h / 2 > ecran.h;
  const posees: { cote: CoteEcran; carres: Obstacle[] }[] = [];

  /** La cote à l'écran, son chiffre du côté qui fuit la façade. */
  const poser = (k: Cote3D, fuite: Pe): CoteEcran | null => {
    const a = project(k.a);
    const b = project(k.b);
    const lx = b.x - a.x;
    const ly = b.y - a.y;
    if (Math.hypot(lx, ly) < (k.genre === 'hauteur' ? HAUTEUR_MIN : LIGNE_MIN)) return null;
    // Le chiffre suit la ligne, lisible de gauche à droite.
    let angle = (Math.atan2(ly, lx) * 180) / Math.PI;
    if (angle > 90) angle -= 180;
    if (angle <= -90) angle += 180;
    const r = (angle * Math.PI) / 180;
    // Le « haut » du texte à l'écran (l'axe y descend).
    const haut = { x: Math.sin(r), y: -Math.cos(r) };
    // Plus court que son chiffre, un trait met ses petits obliques dessous : on s'en écarte.
    const large = Math.hypot(lx, ly) < largeurDuChiffre(k.texte) + 9 ? 1.5 : 0;
    const decale = fuite.x * haut.x + fuite.y * haut.y >= 0 ? 3.5 + large : -12.5 - large;
    return {
      a,
      b,
      rappels: k.rappels.map(([p, q]) => [project(p), project(q)]),
      texte: k.texte,
      x: (a.x + b.x) / 2 + haut.x * decale,
      y: (a.y + b.y) / 2 + haut.y * decale,
      angle,
    };
  };

  /**
   * Les bouts d'une façade qui butent dans un angle rentrant : le mur voisin
   * s'y avance, et la ligne y touche forcément.
   */
  const rentrants = (f: FacadeACoter): [boolean, boolean] => {
    const bute = (p: Pt) =>
      facades.some((v) =>
        v !== f &&
        ([[v.a, v.b], [v.b, v.a]] as const).some(
          ([q, loin]) =>
            Math.hypot(q.x - p.x, q.z - p.z) < 0.05 && (loin.x - q.x) * f.dehors.x + (loin.z - q.z) * f.dehors.z > 0.3,
        ),
      );
    return [bute(f.a), bute(f.b)];
  };

  const convient = (c: CoteEcran, tenirDansLEcran: boolean, hauteur = false, coins: [boolean, boolean] = [false, false]): boolean => {
    // La ligne garde quatre points d'air : au ras du noir des murs, elle s'y confondait.
    const l = Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y);
    const air = { x: (-(c.b.y - c.a.y) / l) * 4, y: ((c.b.x - c.a.x) / l) * 4 };
    // Dans un angle rentrant, son bout touche le mur voisin : les bouts ne comptent pas.
    for (let i = hauteur ? 0 : coins[0] ? 2 : 1; i <= (hauteur ? 8 : coins[1] ? 6 : 7); i++) {
      const x = c.a.x + ((c.b.x - c.a.x) * i) / 8;
      const y = c.a.y + ((c.b.y - c.a.y) * i) / 8;
      if (surLaMaison(x + air.x, y + air.y) || surLaMaison(x - air.x, y - air.y)) return false;
    }
    const carres = carresDuChiffre(c);
    for (const o of carres) {
      for (const [sx, sy] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        if (surLaMaison(o.x + (sx * o.w) / 2, o.y + (sy * o.h) / 2)) return false;
      }
      if (tenirDansLEcran && horsEcran(o)) return false;
    }
    for (const p of posees) {
      if (seCoupent(c.a, c.b, p.cote.a, p.cote.b, !hauteur)) return false;
      for (const o of carres) {
        for (const q of p.carres) {
          if (Math.abs(o.x - q.x) < (o.w + q.w) / 2 && Math.abs(o.y - q.y) < (o.h + q.h) / 2) return false;
        }
        if (toucheLaLigne(o, p.cote)) return false;
      }
      for (const q of p.carres) if (toucheLaLigne(q, c)) return false;
    }
    return true;
  };

  const rappelsSurLaMaison = (c: CoteEcran) =>
    c.rappels.some(([p, q]) => [0.4, 0.7, 1].some((t) => surLaMaison(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t)));

  const garder = (c: CoteEcran) => posees.push({ cote: c, carres: carresDuChiffre(c) });

  /*
    LES COTES D'UN MÊME CÔTÉ VONT ENSEMBLE : une chaîne ne se casse pas. Le
    groupe prend la première place qui convient à toutes ; à défaut, chacune
    cherche la sienne.
  */
  const groupes = new Map<string, FacadeACoter[]>();
  for (const f of facades) {
    const angle = Math.round((Math.atan2(f.dehors.z, f.dehors.x) * 180) / Math.PI / 5);
    const plan = Math.round(((f.a.x + f.b.x) / 2) * f.dehors.x * 5 + ((f.a.z + f.b.z) / 2) * f.dehors.z * 5);
    const cle = `${angle === -36 ? 36 : angle}:${plan}`;
    const g = groupes.get(cle);
    if (g) g.push(f);
    else groupes.set(cle, [f]);
  }
  for (const groupe of groupes.values()) {
    const essais = (f: FacadeACoter) => {
      const face = f.dehors.x * vers.x + f.dehors.z * vers.z > 0.02;
      const niveaux = face && !duDessus ? [0, f.hauteur] : [f.hauteur, 0];
      return ECARTS.flatMap((e) => niveaux.map((y) => coteDeFacade(f, y, e)));
    };
    const enPlace = (f: FacadeACoter, k: Cote3D) => {
      const m = { x: (k.a.x + k.b.x) / 2, y: k.a.y, z: (k.a.z + k.b.z) / 2 };
      const p = project(m);
      const q = project({ x: m.x + f.dehors.x * 0.2, y: m.y, z: m.z + f.dehors.z * 0.2 });
      return poser(k, { x: q.x - p.x, y: q.y - p.y });
    };
    // Trop courte pour son chiffre, une façade ne bloque pas ses voisines.
    const visibles = groupe
      .map((f) => ({ coins: rentrants(f), places: essais(f).map((k) => enPlace(f, k)) }))
      .filter((l) => l.places.some((c) => c));
    if (visibles.length === 0) continue;
    type Lot = typeof visibles;
    const chercher = (lot: Lot): (CoteEcran | null)[] | null => {
      // Dans l'écran d'abord ; un plan agrandi au doigt déborde, et c'est voulu.
      for (const tenir of [true, false]) {
        let faute: (CoteEcran | null)[] | null = null;
        for (let i = 0; i < lot[0].places.length; i++) {
          const essai = lot.map((l) => l.places[i]);
          if (!essai.some((c) => c) || !essai.every((c, j) => !c || convient(c, tenir, false, lot[j].coins))) continue;
          // Des rappels qui partent du mur, sans le traverser.
          if (essai.every((c) => !c || !rappelsSurLaMaison(c))) return essai;
          faute ??= essai;
        }
        if (faute) return faute;
      }
      return null;
    };
    const ensemble = chercher(visibles);
    if (ensemble) {
      // Les plus longues d'abord : entre deux chiffres qui se touchent, la petite cote cède.
      const longueur = (c: CoteEcran) => Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y);
      const rangees = ensemble.flatMap((c, j) => (c ? [{ c, coins: visibles[j].coins }] : []));
      for (const { c, coins } of rangees.sort((p, q) => longueur(q.c) - longueur(p.c))) if (convient(c, false, false, coins)) garder(c);
    } else
      for (const l of visibles) {
        const c = chercher([l])?.[0];
        if (c) garder(c);
      }
  }

  // La hauteur, une fois : à gauche, sinon à droite, sinon rien.
  const bouts = facades.flatMap((f) => [f.a, f.b].map((p) => ({ p, dehors: f.dehors, nu: f.nu, hauteur: f.hauteur })));
  for (const cote of duDessus ? [] : (['gauche', 'droite'] as const)) {
    // Près de son angle, ou pas du tout : au loin, on ne sait plus ce qu'elle cote.
    const trouvee = ECARTS.slice(0, 4).map((e) => coteDeHauteur(bouts, vers, cote, e))
      .map((k) => k && poser(k, { x: cote === 'gauche' ? -1 : 1, y: 0 }))
      .find(
        (c) =>
          c &&
          convient(c, true, true) &&
          // Ses rappels non plus ne traversent pas la maison.
          !rappelsSurLaMaison(c),
      );
    if (trouvee) {
      garder(trouvee);
      break;
    }
  }
  return posees.map((p) => p.cote);
}

/** Un carré touche-t-il la ligne d'une cote ? */
function toucheLaLigne(o: Obstacle, c: CoteEcran): boolean {
  const lx = c.b.x - c.a.x;
  const ly = c.b.y - c.a.y;
  const l2 = lx * lx + ly * ly || 1;
  const t = Math.max(0, Math.min(1, ((o.x - c.a.x) * lx + (o.y - c.a.y) * ly) / l2));
  return Math.hypot(o.x - (c.a.x + lx * t), o.y - (c.a.y + ly * t)) < o.w / 2;
}
