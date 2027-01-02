/**
 * LE BANC DU LECTEUR DE RETOURS — un mur, ce qui en sort, ce qui se met devant.
 *
 * La caméra de `camera.ts` le longe deux fois ; ses points passent par la
 * mémoire de profondeur, puis par `devant` (`RoomScanAbords.swift`), refaits
 * ici. Le lecteur ne reçoit que ce que l'iPhone enverrait. La vérité reste au
 * juge.
 *
 * Repère : `u` le long du mur, `v` depuis le sol, `w` vers la pièce. Mètres.
 */
import type { CelluleDeMur } from '../../src/geometry/retours';
import { filmer, retenir, type Prise, type Reglages, type V3 } from './camera';
import type { hasard } from './scenesDuScan';

type Hasard = ReturnType<typeof hasard>;

interface Boite { u: [number, number]; v: [number, number]; w: [number, number] }
/** Un tissu pendu : sans épaisseur, plissé. */
interface Tissu { u: [number, number]; v: [number, number]; w: number; pli: number; onde: number }
/** Un tuyau vertical. */
interface Tuyau { u: number; w: number; r: number; v: [number, number] }

export type Retour = 'gaine' | 'saillie' | 'doublage' | 'refend' | 'niche';
export type Piege =
  | 'armoire' | 'placardToit' | 'colonneToit' | 'rideau' | 'rideauPousse' | 'radiateur' | 'porteOuverte' | 'plinthe' | 'conduit' | 'grosConduit'
  | 'bibliotheque' | 'meublesHauts' | 'corniche' | 'ecran' | 'baie' | 'murNu' | 'murBossu'
  | 'colonneEtroite' | 'meubleMince' | 'porteHaute' | 'coulissant' | 'voilage' | 'rideauLoin'
  | 'facade' | 'facadeMurAMur';
export const RETOURS: Retour[] = ['gaine', 'saillie', 'doublage', 'refend', 'niche'];
export const PIEGES_MUR: Piege[] = [
  'armoire', 'placardToit', 'colonneToit', 'rideau', 'rideauPousse', 'radiateur', 'porteOuverte', 'plinthe', 'conduit', 'grosConduit',
  'bibliotheque', 'meublesHauts', 'corniche', 'ecran', 'baie', 'murNu', 'murBossu',
];
/**
 * LES SIX QUI NOUS MANQUAIENT — la contre-expertise y trouvait 14 à 37 faux sur
 * 336. À part : les chiffres publiés sur les dix-sept premières familles
 * restent comparables. Les définitions sont les nôtres.
 */
export const PIEGES_DU_JUGE: Piege[] = ['colonneEtroite', 'meubleMince', 'porteHaute', 'coulissant', 'voilage', 'rideauLoin'];

/**
 * LA FAÇADE COULISSANTE COMME ON EN POSE : deux ou trois panneaux sur deux rails,
 * qui se croisent de 3 à 6 cm, de 3 à 5,5 cm d'un plan à l'autre ; le rail du
 * haut, un bandeau, et celui du bas courent d'un bout à l'autre. Un miroir ne
 * s'y simule pas : la profondeur y lit la pièce d'en face.
 */
export const FACADES: Piege[] = ['facade', 'facadeMurAMur'];

export interface SceneDeMur {
  famille: Retour | Piege;
  L: number;
  H: number;
  boites: Boite[];
  tissus: Tissu[];
  tuyaux: Tuyau[];
  /** Le trou d'une niche : le mur y recule. */
  creux?: Boite;
  /** Une baie vitrée toute hauteur : rien n'en revient. */
  vitre?: [number, number];
  /** Son bas et son haut depuis le sol ; absent : du sol à 2,30 m. */
  vitreEntre?: [number, number];
  /** Le vrai retour : ses bords et son avancée (négative : un creux). */
  vrai?: { de: number; a: number; avance: number; type: 'saillie' | 'refend' };
  /** Le mur tel que RoomPlan le pose : décalé (m), tourné (radians), à ses deux bouts (m). */
  cadre: { dw: number; angle: number; d0: number; d1: number };
}

export type ReglagesDuMur = Partial<Reglages> & {
  images?: number;
  /** Combien de fois on repasse devant ce mur : chaque fois, le suivi a pu glisser. */
  passages?: number;
  viseHaut?: number; viseBas?: number;
  /** À combien du mur on marche (m). */
  recul?: [number, number];
  /** De combien on regarde de côté en marchant (m, le long du mur) ; sans lui, à peu près en face. */
  biais?: number;
};
/** Le flou des arêtes et la dérive décident de tout : chacun sa ligne. */
export const CONDITIONS_MUR: Record<string, ReglagesDuMur> = {
  'net': {},
  'flou 1 px': { flou: 1 },
  'flou 2 px': { flou: 2 },
  'dérive ±2 cm': { derive: 0.02 },
  'flou 1 px, dérive ±2 cm': { flou: 1, derive: 0.02 },
  'flou 2 px, dérive ±2 cm': { flou: 2, derive: 0.02 },
  'scan court': { images: 12, flou: 1 },
  'haut jamais visé': { viseHaut: 0.9 },
  /*
    LE PREMIER VRAI RELEVÉ, le 01/01/2027. Ses murs nus y tremblent trois fois plus
    que nos scènes « nettes », et au-dessus de la baie les points s'étalent comme
    après des passages qui ont glissé de quelques centimètres. Aucune mesure du flou.
  */
  'vrai relevé': { images: 56, passages: 4, flou: 1, bruitLent: 0.018, grain: 0.004, derive: 0.05, moyens: 0.25 },
  // Le bord du seuil : ce flou se mesure à peine plus que ce que le lecteur accepte.
  'vrai relevé, flou 1,2 px': { images: 56, passages: 4, flou: 1.2, bruitLent: 0.018, grain: 0.004, derive: 0.05, moyens: 0.25 },
  'vrai relevé, flou 2 px': { images: 56, passages: 4, flou: 2, bruitLent: 0.018, grain: 0.004, derive: 0.05, moyens: 0.25 },
};

/** `taille` : un mur donné, celui d'un logement ; sinon il se tire aussi. */
export function tirerMur(famille: Retour | Piege, h: Hasard, taille?: { L: number; H: number }): SceneDeMur {
  const L = taille?.L ?? h.entre(2.6, 4.6);
  const H = taille?.H ?? h.entre(2.4, 2.75);
  const s: SceneDeMur = {
    famille, L, H, boites: [], tissus: [], tuyaux: [],
    cadre: { dw: h.bruit(0.01), angle: h.bruit(0.004), d0: h.bruit(0.01), d1: h.bruit(0.01) },
  };
  const boite = (u0: number, u1: number, v0: number, v1: number, w0: number, w1: number) => s.boites.push({ u: [u0, u1], v: [v0, v1], w: [w0, w1] });
  const place = (large: number) => h.entre(0.35, L - large - 0.35);
  /** Dans un angle une fois sur deux, à gauche ou à droite. */
  const angle = (large: number): [number, number] => {
    const p = h.nu();
    if (p < 0.25) return [0, large];
    if (p < 0.5) return [L - large, L];
    const u = place(large);
    return [u, u + large];
  };
  switch (famille) {
    case 'gaine': {
      const [a, d] = [h.entre(0.2, 0.6), h.entre(0.12, 0.45)];
      const g = h.nu() < 0.5;
      boite(g ? 0 : L - a, g ? a : L, 0, H, 0, d);
      s.vrai = { de: g ? 0 : L - a, a: g ? a : L, avance: d, type: 'saillie' };
      break;
    }
    case 'saillie': {
      const [a, d] = [h.entre(0.2, 0.6), h.entre(0.08, 0.35)];
      const u = place(a);
      boite(u, u + a, 0, H, 0, d);
      s.vrai = { de: u, a: u + a, avance: d, type: 'saillie' };
      break;
    }
    case 'doublage': {
      const [u, d] = [h.entre(0.9, L - 0.9), h.entre(0.06, 0.2)];
      const g = h.nu() < 0.5;
      boite(g ? 0 : u, g ? u : L, 0, H, 0, d);
      s.vrai = { de: g ? 0 : u, a: g ? u : L, avance: d, type: 'saillie' };
      break;
    }
    case 'refend': {
      const [e, d] = [h.entre(0.07, 0.16), h.entre(0.2, 0.6)];
      const u = h.entre(0.5, L - 0.6);
      boite(u, u + e, 0, H, 0, d);
      s.vrai = { de: u, a: u + e, avance: d, type: 'refend' };
      break;
    }
    case 'niche': {
      const [a, d] = [h.entre(0.5, 1.2), h.entre(0.1, 0.35)];
      const u = place(a);
      s.creux = { u: [u, u + a], v: [0, H], w: [-d, 0] };
      s.vrai = { de: u, a: u + a, avance: -d, type: 'saillie' };
      break;
    }
    case 'armoire': {
      const a = h.entre(0.8, 1.8);
      const [u0, u1] = angle(a);
      boite(u0, u1, 0, h.entre(1.8, 2.25), 0, h.entre(0.35, 0.65));
      break;
    }
    // Un placard posé jusqu'au plafond : le pire, plan et droit comme un mur.
    case 'placardToit': {
      const a = h.entre(0.8, 2);
      const [u0, u1] = angle(a);
      boite(u0, u1, 0.08, H, 0, h.entre(0.35, 0.65));
      break;
    }
    case 'colonneToit': {
      const a = h.entre(0.4, 0.62);
      const [u0, u1] = angle(a);
      boite(u0, u1, 0.1, H, 0, h.entre(0.33, 0.62));
      break;
    }
    case 'rideau': {
      const a = h.entre(1, 2);
      const u = h.entre(0.2, L - a - 0.2);
      s.tissus.push({ u: [u, u + a], v: [0.03, H - h.entre(0.02, 0.2)], w: h.entre(0.08, 0.15), pli: h.entre(0.015, 0.035), onde: h.entre(35, 60) });
      break;
    }
    case 'rideauPousse': {
      const a = h.entre(0.2, 0.45);
      const [u0, u1] = angle(a);
      s.tissus.push({ u: [u0, u1], v: [0.03, H - h.entre(0.02, 0.15)], w: h.entre(0.09, 0.16), pli: h.entre(0.03, 0.05), onde: h.entre(60, 110) });
      break;
    }
    case 'radiateur': {
      const a = h.entre(0.5, 1.4);
      const u = place(a);
      if (h.nu() < 0.3) boite(u, u + 0.5, 0.2, h.entre(1.6, 1.9), 0.04, 0.1);
      else boite(u, u + a, 0.12, h.entre(0.6, 0.9), 0.04, h.entre(0.1, 0.18));
      break;
    }
    case 'porteOuverte': {
      const a = h.entre(0.73, 0.93);
      const [u0, u1] = angle(a);
      const w = h.entre(0.03, 0.12);
      boite(u0, u1, 0.01, h.entre(2.02, 2.12), w, w + 0.04);
      break;
    }
    case 'plinthe': boite(0, L, 0, h.entre(0.1, 0.25), 0, h.entre(0.03, 0.1)); break;
    case 'conduit': {
      const r = h.entre(0.03, 0.07);
      s.tuyaux.push({ u: place(0.2) + 0.1, w: r + 0.02, r, v: [0, H] });
      break;
    }
    case 'grosConduit': {
      const r = h.entre(0.1, 0.18);
      s.tuyaux.push({ u: place(0.4) + 0.2, w: r + 0.02, r, v: [0, H] });
      break;
    }
    // Encastrée ou non, ouverte : des montants, des tablettes, et des livres en retrait inégal.
    case 'bibliotheque': {
      const a = h.entre(0.8, 1.8);
      const [u0, u1] = angle(a);
      const d = h.entre(0.22, 0.35);
      const n = 6;
      for (let k = 0; k <= n; k++) boite(u0, u1, (k * (H - 0.04)) / n, (k * (H - 0.04)) / n + 0.03, 0, d);
      for (let u = u0; u <= u1 + 0.01; u += a / 2) boite(Math.min(u, u1 - 0.03), Math.min(u, u1 - 0.03) + 0.03, 0, H, 0, d);
      for (let k = 0; k < n; k++) for (let u = u0; u < u1 - 0.1; u += 0.22) {
        if (h.nu() < 0.8) boite(u, u + 0.22, (k * H) / n, (k * H) / n + h.entre(0.18, 0.32), 0, d - h.entre(0.015, 0.1));
      }
      break;
    }
    case 'meublesHauts': {
      const a = h.entre(1, 2.2);
      const [u0, u1] = angle(a);
      boite(u0, u1, 1.45, H, 0, h.entre(0.3, 0.38));
      boite(u0, u1, 0, 0.9, 0, 0.6);
      break;
    }
    case 'corniche': boite(0, L, H - h.entre(0.08, 0.3), H, 0, h.entre(0.06, 0.25)); break;
    case 'ecran': {
      const a = h.entre(0.7, 1.4);
      const u = place(a);
      boite(u, u + a, 0.9, 0.9 + a * 0.57, 0.02, 0.09);
      break;
    }
    case 'baie': {
      const u = place(1.6);
      s.vitre = [u, u + 1.6];
      break;
    }
    // Un vieux mur : il ondule de deux ou trois centimètres.
    case 'murBossu': {
      const u = place(1);
      boite(u, u + h.entre(0.5, 1), 0, H, 0, h.entre(0.02, 0.035));
      break;
    }
    // Un four, un balai, un ballon d'eau chaude habillé : large comme une gaine.
    case 'colonneEtroite': {
      const [u0, u1] = angle(h.entre(0.2, 0.31));
      boite(u0, u1, h.nu() < 0.5 ? 0 : 0.1, H, 0, h.entre(0.3, 0.6));
      break;
    }
    // Des rangements peu profonds, fermés, posés jusqu'au plafond.
    case 'meubleMince': {
      const [u0, u1] = angle(h.entre(0.4, 2));
      boite(u0, u1, h.nu() < 0.5 ? 0 : 0.08, H, 0, h.entre(0.28, 0.32));
      break;
    }
    case 'porteHaute': {
      const [u0, u1] = angle(h.entre(0.73, 0.93));
      const w = h.entre(0.03, 0.12);
      boite(u0, u1, 0.01, Math.min(2.4, H - 0.01), w, w + 0.04);
      break;
    }
    // Deux portes qui se croisent : celle de derrière au nu du mur, l'autre devant.
    case 'coulissant': {
      const a = h.entre(0.6, 1.2);
      const u = h.entre(0.05, L - 2 * a - 0.05);
      const d = h.entre(0.04, 0.09);
      const g = h.nu() < 0.5 ? 0 : a;
      boite(u + g, u + g + a, 0.01, H - 0.01, d - 0.03, d);
      break;
    }
    case 'facade':
    case 'facadeMurAMur': {
      const [croise, sort, epais, recule] = [h.entre(0.03, 0.06), h.entre(0.03, 0.055), h.entre(0.016, 0.028), h.entre(0, 0.03)];
      const mur = famille === 'facadeMurAMur';
      const n = mur ? Math.max(2, Math.round(L / 0.95)) : L > 3.4 && h.nu() < 0.3 ? 3 : 2;
      const total = mur ? L : Math.min(L - 0.4, n * h.entre(0.6, 1.1));
      const u = mur ? 0 : [0, L - total, h.entre(0.1, L - total - 0.1)][Math.floor(h.nu() * 3)];
      const a = (total + (n - 1) * croise) / n;
      const devant = h.nu() < 0.5 ? 0 : 1;
      const w1 = recule + epais + sort;
      const [bandeau, seuil] = [h.entre(0.04, 0.09), h.entre(0.01, 0.03)];
      for (let k = 0; k < n; k++) {
        const w = k % 2 === devant ? w1 : recule + epais;
        const u0 = u + k * (a - croise);
        boite(u0, Math.min(u0 + a, u + total), seuil, H - bandeau + 0.01, w - epais, w);
      }
      boite(u, u + total, H - bandeau, H, 0, w1 + h.entre(0.003, 0.015));
      boite(u, u + total, 0, seuil, 0, w1 + 0.003);
      break;
    }
    // Un tissu tendu, presque sans plis, du sol au plafond : RoomPlan n'a pas vu la fenêtre.
    case 'voilage': {
      const a = h.entre(0.8, 2.4);
      const [u0, u1] = angle(Math.min(a, L - 0.7));
      s.tissus.push({ u: [u0, u1], v: [0.02, H - h.entre(0.01, 0.06)], w: h.entre(0.06, 0.16), pli: h.entre(0.001, 0.006), onde: h.entre(15, 40) });
      break;
    }
    // Poussé au bout de sa tringle, hors de portée de la garde « à moins de 30 cm d'une baie ».
    case 'rideauLoin': {
      const a = h.entre(0.2, 0.45);
      const g = h.nu() < 0.5;
      s.tissus.push({ u: g ? [0.02, 0.02 + a] : [L - 0.02 - a, L - 0.02], v: [0.03, H - h.entre(0.02, 0.15)], w: h.entre(0.09, 0.16), pli: h.entre(0.03, 0.05), onde: h.entre(60, 110) });
      if (taille) break;
      const [ecart, large] = [h.entre(0.35, 0.8), h.entre(0.8, 1)];
      s.vitre = g ? [0.02 + a + ecart, 0.02 + a + ecart + large] : [L - 0.02 - a - ecart - large, L - 0.02 - a - ecart];
      s.vitreEntre = [0.9, 2.15];
      break;
    }
    case 'murNu': break;
  }
  return s;
}

/** Le premier point que touche le rayon, en `t` ; `null` : une vitre. */
export function toucher(s: SceneDeMur, o: V3, d: V3): number | null {
  let t = Infinity;
  const garder = (k: number) => { if (k > 1e-6 && k < t) t = k; };
  // Écrit à plat : un film passe ici deux millions de fois.
  for (const { u, v, w } of s.boites) {
    const [x0, x1] = [(u[0] - o[0]) / d[0], (u[1] - o[0]) / d[0]];
    const [y0, y1] = [(v[0] - o[1]) / d[1], (v[1] - o[1]) / d[1]];
    const [z0, z1] = [(w[0] - o[2]) / d[2], (w[1] - o[2]) / d[2]];
    const de = Math.max(0, Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1));
    const a = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1));
    if (de <= a && de > 0) garder(de);
  }
  for (const f of s.tissus) {
    let k = (f.w - o[2]) / d[2];
    for (let i = 0; i < 6; i++) k = (f.w + f.pli * Math.sin((o[0] + d[0] * k) * f.onde) - o[2]) / d[2];
    const [u, v] = [o[0] + d[0] * k, o[1] + d[1] * k];
    if (u > f.u[0] && u < f.u[1] && v > f.v[0] && v < f.v[1]) garder(k);
  }
  for (const c of s.tuyaux) {
    const [x, z] = [o[0] - c.u, o[2] - c.w];
    const [a, b, q] = [d[0] * d[0] + d[2] * d[2], x * d[0] + z * d[2], x * x + z * z - c.r * c.r];
    const delta = b * b - a * q;
    if (delta > 0) garder((-b - Math.sqrt(delta)) / a);
  }
  // La boîte de la pièce : sol, plafond, murs d'équerre, mur d'en face.
  const parois = [
    d[1] < 0 ? -o[1] / d[1] : (s.H - o[1]) / d[1],
    d[0] < 0 ? -o[0] / d[0] : (s.L - o[0]) / d[0],
    d[2] > 0 ? (4 - o[2]) / d[2] : Infinity,
  ];
  parois.forEach(garder);
  if (d[2] < 0) {
    const k = -o[2] / d[2];
    const [u, v] = [o[0] + d[0] * k, o[1] + d[1] * k];
    if (k <= t && s.vitre && u > s.vitre[0] && u < s.vitre[1] && v > (s.vitreEntre?.[0] ?? -1) && v < (s.vitreEntre?.[1] ?? 2.3)) return null;
    const c = s.creux;
    if (k <= t && c && u > c.u[0] && u < c.u[1]) {
      const fond = (c.w[0] - o[2]) / d[2];
      const cote = d[0] > 0 ? (c.u[1] - o[0]) / d[0] : (c.u[0] - o[0]) / d[0];
      return Math.min(fond, cote, parois[0]);
    }
    garder(k);
  }
  return t;
}

/** Ce que l'iPhone rendrait de ce mur : on le longe à l'aller, puis au retour, en balayant de haut en bas. */
export function filmerLeMur(s: SceneDeMur, h: Hasard, reglages: ReglagesDuMur = {}): CelluleDeMur[] {
  const { images = 28, viseHaut = 2.2, viseBas = 0.4, recul = [1.4, 2.4] } = reglages;
  const prises: Prise[] = [];
  const sens = h.nu() < 0.5 ? 1 : -1;
  for (let n = 0; n < images; n++) {
    const passage = n < images / 2 ? 0 : 1;
    const k = ((n % (images / 2)) + h.nu()) / (images / 2);
    const oeil: V3 = [s.L / 2 + (passage ? -sens : sens) * (k - 0.5) * (s.L - 0.8), h.entre(1.35, 1.55), h.entre(recul[0], recul[1])];
    prises.push({ oeil, vise: [oeil[0] + h.entre(-0.9, 0.9), viseBas + (viseHaut - viseBas) * (0.5 + 0.5 * Math.sin(n * 1.9 + sens)), 0], passage });
  }
  const points = retenir(filmer((o, d) => toucher(s, o, d), prises, h, reglages), h);
  return ranger(s, points);
}

/** Puis `devant` (`RoomScanAbords.swift`) : rangé le long du mur TEL QUE ROOMPLAN LE POSE. */
function ranger(s: SceneDeMur, points: ReturnType<typeof retenir>): CelluleDeMur[] {
  const { dw, angle, d0, d1 } = s.cadre;
  const compte = new Map<number, number>();
  const long = s.L + d1 - d0;
  for (const { p, n, sur, deux } of points) {
    if (Math.abs(n[1]) > Math.SQRT1_2) continue;
    const [px, pz] = [p[0] - s.L / 2, p[2] - dw];
    const u = px * Math.cos(angle) + pz * Math.sin(angle) + s.L / 2 - d0;
    const w = pz * Math.cos(angle) - px * Math.sin(angle);
    if (u < 0 || u >= long || p[1] < 0 || p[1] >= 3.2 || w < -0.4 || w >= 0.88) continue;
    const q = Math.atan2(n[2], n[0]) - angle;
    const face = Math.abs(Math.sin(q)) >= Math.SQRT1_2 ? (Math.sin(q) > 0 ? 0 : 1) : Math.cos(q) > 0 ? 2 : 3;
    const cle = Math.floor(u / 0.02) + 1024 * (Math.floor(p[1] / 0.1) + 32 * (Math.floor((w + 0.4) / 0.01) + 128 * (face + 4 * ((deux ? 0 : 1) + 2 * (sur ? 0 : 1)))));
    compte.set(cle, (compte.get(cle) ?? 0) + 1);
  }
  return [...compte].map(([cle, n]) => {
    const [bas, haut] = [cle % 32768, Math.floor(cle / 32768)];
    return {
      u: ((bas % 1024) + 0.5) * 0.02, v: (Math.floor(bas / 1024) + 0.5) * 0.1, w: ((haut % 128) + 0.5) * 0.01 - 0.4,
      face: (Math.floor(haut / 128) % 4) as 0 | 1 | 2 | 3, n: Math.min(7, n),
      seul: Math.floor(haut / 512) % 2 === 1, moyen: Math.floor(haut / 1024) === 1,
    };
  });
}

/** Quatre octets par case, comme `devant` (`RoomScanAbords.swift`). */
export const plier = (cs: CelluleDeMur[]) => Buffer.from(cs.flatMap((c) => {
  const k = Math.floor(c.u / 0.02) + 2 ** 10 * Math.floor(c.v * 10) + 2 ** 15 * Math.floor((c.w + 0.4) * 100 + 1e-6)
    + 2 ** 22 * c.face + 2 ** 24 * c.n + (c.seul ? 2 ** 27 : 0) + (c.moyen ? 2 ** 28 : 0);
  return [k % 256, Math.floor(k / 256) % 256, Math.floor(k / 65536) % 256, Math.floor(k / 16777216)];
})).toString('base64');
