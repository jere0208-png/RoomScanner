/**
 * LES COTES DE LA PERSPECTIVE, À LA FAÇON D'UN ARCHITECTE.
 *
 * Relevé du patron : « rends les cotes 3D plus professionnelles, sans gêner
 * le plan avec les délimitations et sans gros bloc blanc arrière ; un rendu
 * clean et compréhensible ».
 *
 * La perspective posait un cartouche blanc « 3,00 m » au milieu du faîte de
 * CHAQUE mur, cloisons comprises : une vingtaine de pavés blancs sur le
 * modèle, qui cachaient ce qu'ils cotaient. Un dessinateur fait l'inverse :
 *
 *   — il ne cote que l'ENVELOPPE, à l'extérieur du volume — les cloisons se
 *     lisent sur le plan coté, qui est fait pour ça ;
 *   — la ligne de cote court PARALLÈLE à la façade, à quelques dizaines de
 *     centimètres d'elle ; deux lignes de rappel fines la relient au nu du
 *     mur ; le chiffre se pose sur la ligne, sans fond ;
 *   — les façades qui font face à l'œil se cotent AU SOL, devant elles ; les
 *     autres AU FAÎTE, derrière : les deux restent hors du volume à l'écran ;
 *   — la hauteur se cote une fois, sur l'angle extrême du volume à
 *     l'écran (à gauche ou à droite, au choix de l'appelant) : là, sa ligne
 *     verticale court hors du dessin.
 *
 * Ce module ne dessine rien : il rend des segments dans le repère de la
 * scène (sol à y = 0). Le dossier PDF et la 3D de l'app les tracent chacun
 * avec leurs moyens.
 */
import { pointInPolygon } from './appearance';
import { demiFacesDe, epaisseurDe, longueurCotee, segLength, type Pt, type RoomPart, type WallQuad, type WallSeg } from './floorplan';

export interface P3 {
  x: number;
  y: number;
  z: number;
}

export interface Cote3D {
  /** La ligne de cote, de bout en bout. */
  a: P3;
  b: P3;
  /** Les lignes de rappel, du nu du mur à un peu au-delà de la ligne de cote. */
  rappels: [P3, P3][];
  /** Le chiffre, en mètres, à la française. */
  texte: string;
  genre: 'longueur' | 'hauteur';
}

/** La ligne de cote se tient à cette distance du nu du mur (m). */
export const ECART_DE_COTE = 0.45;
/** Plus court, un mur ne se cote pas sur la perspective : le chiffre ne tiendrait pas. */
const COTE_MIN = 0.3;

const enMetres = (v: number) => `${v.toFixed(2).replace('.', ',')} m`;

/** Une façade de l'enveloppe, prête à coter. */
export interface FacadeACoter {
  a: Pt;
  b: Pt;
  /** Vers l'extérieur, unitaire. */
  dehors: Pt;
  /** Du trait du mur à son nu extérieur (m). */
  nu: number;
  hauteur: number;
  texte: string;
}

/** `quads` : les murs tels que la maquette les dessine, façades épaissies ; sans eux, leur épaisseur relevée. */
export function facadesACoter(
  walls: WallSeg[],
  parts: Pick<RoomPart, 'surface'>[],
  quads?: Map<string, WallQuad>,
): FacadeACoter[] {
  const contours = parts.map((p) => p.surface?.pts ?? []).filter((c) => c.length >= 3);
  if (contours.length === 0) return [];
  const dedans = (p: Pt) => contours.some((c) => pointInPolygon(p, c));
  const facades: FacadeACoter[] = [];
  for (const w of walls) {
    if (w.type && w.type !== 'wall') continue;
    const L = segLength(w);
    if (L < COTE_MIN) continue;
    const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
    const n = { x: -u.z, z: u.x };
    const m = { x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 };
    const sonde = epaisseurDe(w) / 2 + 0.2;
    const d1 = dedans({ x: m.x + n.x * sonde, z: m.z + n.z * sonde });
    const d2 = dedans({ x: m.x - n.x * sonde, z: m.z - n.z * sonde });
    // Une cloison (des pièces des deux côtés) ou un mur isolé : pas de cote ici.
    if (d1 === d2) continue;
    // Le nu extérieur : toute l'épaisseur dehors pour un mur relevé d'un côté.
    const f = demiFacesDe(walls, w);
    const dehors = d1 ? { x: -n.x, z: -n.z } : n;
    const q = quads?.get(w.id);
    facades.push({
      a: w.a,
      b: w.b,
      dehors,
      nu: q
        ? Math.max(...[q.a1, q.b1, q.a2, q.b2].map((p) => (p.x - w.a.x) * dehors.x + (p.z - w.a.z) * dehors.z))
        : d1
          ? f.moins
          : f.plus,
      hauteur: w.height,
      // La cote du plan, au nu pour un mur dessiné (revues « Sophie » et « Karim »).
      texte: enMetres(longueurCotee(walls, w, parts as RoomPart[])),
    });
  }
  return facades;
}

/** La cote d'une façade, sa ligne à la hauteur `y`, à `ecart` du nu. */
export function coteDeFacade(f: FacadeACoter, y: number, ecart: number): Cote3D {
  const loin = f.nu + ecart;
  const ici = (p: Pt, k: number): P3 => ({ x: p.x + f.dehors.x * k, y, z: p.z + f.dehors.z * k });
  return {
    a: ici(f.a, loin),
    b: ici(f.b, loin),
    rappels: [
      [ici(f.a, f.nu + 0.06), ici(f.a, loin + 0.12)],
      [ici(f.b, f.nu + 0.06), ici(f.b, loin + 0.12)],
    ],
    texte: f.texte,
    genre: 'longueur',
  };
}

/**
 * Les cotes de l'enveloppe. `vers` est la direction de l'œil projetée au
 * sol (elle dit quelles façades nous font face) ; `ecart`, la distance de
 * la ligne de cote au nu du mur.
 */
export function cotesExterieures(
  walls: WallSeg[],
  parts: Pick<RoomPart, 'surface'>[],
  vers: { x: number; z: number },
  ecart = ECART_DE_COTE,
  /** De quel côté de l'écran coter la hauteur. */
  coteHauteur: 'gauche' | 'droite' = 'droite',
): Cote3D[] {
  const cotes: Cote3D[] = [];
  /** Les bouts des façades, pour l'angle de la hauteur. */
  const bouts: { p: Pt; dehors: Pt; nu: number; hauteur: number }[] = [];
  for (const f of facadesACoter(walls, parts)) {
    const face = f.dehors.x * vers.x + f.dehors.z * vers.z > 0;
    cotes.push(coteDeFacade(f, face ? 0 : f.hauteur, ecart));
    bouts.push({ p: f.a, dehors: f.dehors, nu: f.nu, hauteur: f.hauteur });
    bouts.push({ p: f.b, dehors: f.dehors, nu: f.nu, hauteur: f.hauteur });
  }

  const haute = coteDeHauteur(bouts, vers, coteHauteur, ecart);
  if (haute) cotes.push(haute);
  return cotes;
}

/*
  LA HAUTEUR, UNE FOIS, SUR L'ANGLE EXTRÊME DU VOLUME À L'ÉCRAN — à
  l'aplomb du coin, écartée selon la bissectrice des deux façades qui s'y
  rencontrent. Sur l'angle le plus proche de l'œil, sa ligne verticale
  tombait devant le volume ; sur le bord, elle court hors du dessin.
*/
export function coteDeHauteur(
  bouts: { p: Pt; dehors: Pt; nu: number; hauteur: number }[],
  vers: { x: number; z: number },
  cote: 'gauche' | 'droite',
  ecart: number,
): Cote3D | null {
  if (bouts.length === 0) return null;
  // La droite de l'écran, au sol : perpendiculaire à l'œil.
  const sens = cote === 'droite' ? 1 : -1;
  const ecran = (p: Pt) => sens * (p.x * vers.z - p.z * vers.x);
  const coin = bouts.reduce((best, x) => (ecran(x.p) > ecran(best.p) ? x : best));
  const voisins = bouts.filter((x) => Math.hypot(x.p.x - coin.p.x, x.p.z - coin.p.z) < 0.05);
  const somme = voisins.reduce((s, x) => ({ x: s.x + x.dehors.x, z: s.z + x.dehors.z }), { x: 0, z: 0 });
  const l = Math.hypot(somme.x, somme.z) || 1;
  const bis = { x: somme.x / l, z: somme.z / l };
  const h = Math.max(...voisins.map((x) => x.hauteur));
  const loin = coin.nu + ecart;
  const ici = (k: number, y: number): P3 => ({ x: coin.p.x + bis.x * k, y, z: coin.p.z + bis.z * k });
  return {
    a: ici(loin, 0),
    b: ici(loin, h),
    rappels: [
      [ici(coin.nu + 0.06, 0), ici(loin + 0.12, 0)],
      [ici(coin.nu + 0.06, h), ici(loin + 0.12, h)],
    ],
    texte: enMetres(h),
    genre: 'hauteur',
  };
}
