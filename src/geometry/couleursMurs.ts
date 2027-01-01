/**
 * LA COULEUR DE CHAQUE MUR, UNE FOIS ÉCARTÉ CE QUI PEND DEVANT.
 *
 * Relevé du patron, un soir de scan : le mur de la fenêtre sort brun presque
 * noir. Sur sa photo le mur est clair ; c'est le RIDEAU qui est brun, et la
 * pièce qui est peu éclairée. Trois causes se cumulaient :
 *  — la grille couvre tout le mur, baie comprise : la fenêtre et son rideau
 *    votaient pour la peinture ;
 *  — une case jamais vue reprend la teinte médiane du mur (voir `payload`,
 *    `RoomScanTexture.swift`) : le rideau votait donc aussi pour les cases que
 *    personne n'avait regardées. Et RoomPlan pose son mur au nu du rideau : le
 *    vrai mur, dix centimètres derrière, est refusé, faute de profondeur ;
 *  — rien ne compensait la pénombre : `equilibrerLaScene` s'arrête quand tout
 *    est sombre.
 *
 * Un mur presque noir par erreur choque plus qu'un mur blanc par défaut : ce
 * qui n'est pas sûr prend la teinte des autres murs de la pièce, sinon celle du
 * bâti. Un mur vraiment foncé, vu là où rien ne pend, garde la sienne.
 */
import type { SurfaceTexture } from 'react-native-room-scan';
import { appliquerGain, couleurMajoritaire, hexDe, rgbDe, versLab } from './appearance';

/** Une baie dans son mur : sa part de longueur, ses hauteurs en mètres. */
export interface Baie { t0: number; t1: number; y0: number; y1: number; vitree: boolean }
export interface MurReleve { id: string; piece: string; longueur: number; hauteur: number; color?: string; texture?: SurfaceTexture; baies: Baie[] }

/** Un rideau déborde de sa fenêtre, de chaque côté et au-dessus. */
const DEBORD_DU_RIDEAU = 0.45;
const AU_DESSUS = 0.35;
/** Il faut trois cases franches pour croire un mur. */
const CASES_SURES = 3;
/** La part de ce qui est hors de portée du rideau qu'il faut avoir vue pour croire un mur foncé. */
const VU_DE_BOUT_EN_BOUT = 0.75;
/** Sous cette clarté (L*), la surface la plus claire du logement dit une pièce mal éclairée. */
const PENOMBRE = 62;
/** Plus bas, ce n'est plus la pénombre : l'appareil photo aurait ouvert. C'est une peinture foncée, elle reste. */
const PEINTURE_FONCEE = 35;
/** Ce que devient, compensée, la plus claire : un mur est clair, un sol ou un meuble l'est moins. */
const CLARTE_D_UN_MUR = 88;
const CLARTE_D_UN_MEUBLE = 70;

/** Le blanc d'un mur le soir, canal par canal. */
const BLANC_CHAUD = [1.025, 1, 0.955];

const HEX = /^#[0-9a-f]{6}$/i;
const labDe = (hex: string) => versLab(...rgbDe(hex));
const force = ([, a, b]: [number, number, number]) => Math.hypot(a, b);

/** Une teinte vue sous k fois plus de lumière. */
function sousPlusDeJour(hex: string, k: number): string {
  const canal = (v: number) => {
    const c = v / 255;
    const l = Math.min(1, (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) * k);
    return 255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055);
  };
  return hexDe(rgbDe(hex).map(canal) as [number, number, number]);
}

/** Ce qu'un mur dit de lui-même, et s'il faut le croire. */
function lireLeMur(w: MurReleve): { hex?: string; sur: boolean; rien?: boolean } {
  const fenetre = w.baies.some((b) => b.vitree);
  const t = w.texture;
  if (!t || !t.texels?.length || !(t.cols > 0) || !(t.rows > 0)) return { hex: w.color, sur: !!w.color && !fenetre };
  const fois = new Map<string, number>();
  for (const x of t.texels) fois.set(x, (fois.get(x) ?? 0) + 1);
  /** Une case jamais vue porte la teinte du mur entier ; deux morceaux réunis portent chacun la leur. */
  const deviner = (x: string) => fois.size > 1 && (x === w.color || (fois.get(x) ?? 0) >= 4);
  // Le scan le dit, désormais (voir `RoomScanPeinture.swift`) ; pour les relevés d'avant, on devine.
  const dit = t.cases?.length === t.texels.length ? t.cases : null;
  const surLeMur: string[] = [];
  const mesurees: string[] = [];
  const franches: string[] = [];
  let zone = 0;
  t.texels.forEach((x, k) => {
    // Une baie, ou un rideau que la profondeur a vu devant le mur : rien à lire, rien à compter.
    if (!HEX.test(x) || (dit && dit[k] >= 2)) return;
    const u = ((k % t.cols) + 0.5) / t.cols;
    const y = w.hauteur * (1 - (Math.floor(k / t.cols) + 0.5) / t.rows);
    const dans = (b: Baie, cote: number, haut: number, bas: number) =>
      u > b.t0 - cote / w.longueur && u < b.t1 + cote / w.longueur && y < b.y1 + haut && y > b.y0 - bas;
    if (w.baies.some((b) => dans(b, 0.05, 0.05, 0.05))) return;
    surLeMur.push(x);
    const libre = !w.baies.some((b) => b.vitree && dans(b, DEBORD_DU_RIDEAU, AU_DESSUS, Infinity));
    if (libre) zone++;
    if (dit ? dit[k] === 0 : deviner(x)) return;
    mesurees.push(x);
    if (libre) franches.push(x);
  });
  // Le scan est formel : aucune case ne montre la peinture. Rien de ce qu'il a vu ne vaut.
  if (dit && mesurees.length === 0) return { hex: w.color, sur: false, rien: true };
  const lot = franches.length >= CASES_SURES ? franches : mesurees.length > 0 ? mesurees : surLeMur;
  if (lot.length === 0) return { hex: w.color, sur: false };
  const hex = couleurMajoritaire({ cols: lot.length, rows: 1, texels: lot }, w.color);
  /*
    FONCÉ, PERCÉ D'UNE FENÊTRE, ET VU À MOITIÉ : c'est le rideau. RoomPlan a posé
    son mur au nu du tissu, et la peinture, dix centimètres derrière, n'a donné
    aucune case. Un vrai mur foncé, lui, se voit de bout en bout.
  */
  const rideau = fenetre && !!hex && labDe(hex)[0] < 45 && franches.length < zone * VU_DE_BOUT_EN_BOUT;
  const sur = !rideau && (franches.length >= CASES_SURES || (!fenetre && lot.length >= CASES_SURES));
  return { hex, sur };
}

/**
 * LA COULEUR DE CHAQUE MUR ; un mur absent du résultat garde celle du bâti.
 * `autres` : les teintes du sol et des meubles. Un meuble bien plus clair que
 * les murs dit que la lumière y était, et que ce sont les murs qui sont foncés.
 */
export const couleursDesMurs = (murs: MurReleve[], autres: (string | undefined)[] = []): Map<string, string> => eclairerLeReleve(murs, autres).murs;

/**
 * LES MURS, ET LA LUMIÈRE QUI LEUR A ÉTÉ RENDUE. Un logement scanné de nuit se
 * lit brun en entier : les murs étaient compensés, les meubles non, et une
 * armoire blanche restait un placard gris foncé contre un mur redevenu clair.
 * `jour` applique à toute autre teinte relevée le gain des murs ; en plein
 * jour, il ne change rien.
 */
export function eclairerLeReleve(murs: MurReleve[], autres: (string | undefined)[] = []): { murs: Map<string, string>; jour: (hex: string) => string } {
  const lus = murs.flatMap((w) => {
    const { hex, sur, rien } = lireLeMur(w);
    return hex && HEX.test(hex) ? [{ w, hex, sur, rien, lab: labDe(hex) }] : [];
  });
  const plusClair = <T extends { lab: [number, number, number] }>(l: T[]) => l.reduce<T | null>((m, x) => (!m || x.lab[0] > m.lab[0] ? x : m), null);
  const mur = plusClair(lus.filter((x) => x.sur));
  const autre = plusClair(autres.flatMap((hex) => (hex && HEX.test(hex) ? [{ hex, lab: labDe(hex) }] : [])));

  // LA PÉNOMBRE : un seul gain pour tout le logement, celui qui rend sa clarté à la surface la plus claire.
  let jour = (hex: string) => hex;
  const phare = mur && (!autre || autre.lab[0] < mur.lab[0] + 15) ? mur : autre;
  // Une couleur franche (un vert, un bleu nuit) n'est pas un blanc à l'ombre : elle ne dit rien de la lumière.
  if (phare && phare.lab[0] < PENOMBRE && phare.lab[0] >= PEINTURE_FONCEE && force(phare.lab) < 20) {
    const y = (L: number) => ((L + 16) / 116) ** 3;
    const k = y(phare === mur ? CLARTE_D_UN_MUR : CLARTE_D_UN_MEUBLE) / y(phare.lab[0]);
    // Le soir, l'ampoule est chaude : un mur blanc y sort jaune. On le ramène vers le blanc du bâti, à peine chaud, et tout suit.
    const p = rgbDe(sousPlusDeJour(phare.hex, k));
    const gris = (p[0] + p[1] + p[2]) / 3;
    const blanc = (phare === mur ? p.map((v, c) => ((gris * BLANC_CHAUD[c]) / Math.max(1, v)) ** 0.85) : [1, 1, 1]) as [number, number, number];
    jour = (hex) => appliquerGain(sousPlusDeJour(hex, k), blanc);
  }

  const rendu = new Map<string, string>();
  const surs = lus.filter((x) => x.sur);
  for (const x of surs) rendu.set(x.w.id, jour(x.hex));
  for (const x of lus) {
    if (x.sur) continue;
    const hex = jour(x.hex);
    const lab = labDe(hex);
    // Pas sûr, mais clair ou d'une couleur franche : rien ne choque, on garde.
    if (!x.rien && (lab[0] >= PENOMBRE || force(lab) >= 25)) {
      rendu.set(x.w.id, hex);
      continue;
    }
    const voisins = surs.filter((v) => v.w.piece === x.w.piece);
    const long = voisins.reduce<(typeof voisins)[0] | null>((m, v) => (!m || v.w.longueur > m.w.longueur ? v : m), null);
    if (long) rendu.set(x.w.id, rendu.get(long.w.id)!);
  }
  return { murs: rendu, jour };
}
