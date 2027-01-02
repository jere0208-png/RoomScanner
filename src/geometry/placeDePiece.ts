/**
 * OÙ VA UNE PIÈCE QU'ON AJOUTE — « à une cloison » de ce qui existe déjà.
 *
 * Essai au banc du 01/01/2027 : la chambre se posait à côté du séjour sans le
 * toucher, ou par-dessus ; il fallait la ramener au doigt, à l'aimant.
 *
 * Elle va contre un mur qui n'a personne de l'autre côté. Jamais sur une autre
 * pièce, ni sur un mur seul, ni devant une fenêtre ou la porte d'entrée : on
 * les murerait. Une porte qui attend derrière un mur est une invitation. À
 * mérite égal, le coin sur le coin, et le logement le plus ramassé.
 *
 * Rien de tout cela ne tient : `null`, et l'on pose à côté (`aCote`).
 */
import type { ObjectData } from 'react-native-room-scan';
import { pointInPolygon } from './appearance';
import { SUREPAISSEUR_FACADE } from './poche';
import { perceeDans } from './apresLeGeste';
import type { RoomKind } from './furniture';
import { roomUse } from './nfc15100';
import { demiFacesDe, epaisseurDe, faceDuCote, pointOnSeg, segLength, solDesMurs, WALL_T, type Pt, type RoomShape, type WallSeg } from './floorplan';

/** Entre axes de murs. */
export interface Boite {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}
export interface PlaceDePiece extends Boite {
  /** Le mur qu'elle partage. */
  mur: string;
  /** Combien elle en partage (m). */
  partage: number;
  /** La porte déjà là, qui y donnera. */
  porte?: string;
}

/** Une porte, et ses montants de chaque côté (m). */
export const MONTANT = 0.12;
const PORTE = 0.83;
/** De quoi mettre une porte et ses montants (m). */
export const MUR_POUR_UNE_PORTE = 1;
/** Le décrochement qu'on fait exprès, quand les coins ne peuvent pas tomber ensemble. */
const RETRAIT = 0.3;
/** Deux murs d'aplomb à cela près. */
const BIAIS = 0.02;
const JEU = 0.03;

const rentree = (b: Boite, k: number): Boite => ({ x0: b.x0 + k, x1: b.x1 - k, z0: b.z0 + k, z1: b.z1 - k });

const coinsDe = (b: Boite): Pt[] => [
  { x: b.x0, z: b.z0 },
  { x: b.x1, z: b.z0 },
  { x: b.x1, z: b.z1 },
  { x: b.x0, z: b.z1 },
];

/** Un segment passe-t-il dans ce rectangle, rentré de `k` de chaque côté ? Il peut être de biais. */
function traverse(a: Pt, b: Pt, coins: Pt[], k: number): boolean {
  const c = { x: (coins[0].x + coins[2].x) / 2, z: (coins[0].z + coins[2].z) / 2 };
  let [t0, t1] = [0, 1];
  for (let i = 0; i < 4; i++) {
    const [p, q] = [coins[i], coins[(i + 1) % 4]];
    const l = Math.hypot(q.x - p.x, q.z - p.z) || 1;
    let n = { x: -(q.z - p.z) / l, z: (q.x - p.x) / l };
    if ((c.x - p.x) * n.x + (c.z - p.z) * n.z < 0) n = { x: -n.x, z: -n.z };
    // Combien chaque bout est dedans, de ce côté.
    const da = (a.x - p.x) * n.x + (a.z - p.z) * n.z - k;
    const pente = (b.x - a.x) * n.x + (b.z - a.z) * n.z;
    if (Math.abs(pente) < 1e-9) {
      if (da < 0) return false;
    } else if (pente > 0) t0 = Math.max(t0, -da / pente);
    else t1 = Math.min(t1, -da / pente);
  }
  return t0 < t1;
}

/**
 * LA PLACE EST-ELLE LIBRE ? Sur TOUTE son étendue : aucun mur ne la traverse,
 * et elle n'est pas au milieu d'une pièce. `contours` : les pièces du niveau.
 */
export function rectangleLibre(coins: Pt[], murs: readonly WallSeg[], contours: readonly Pt[][]): boolean {
  const centre = { x: (coins[0].x + coins[2].x) / 2, z: (coins[0].z + coins[2].z) / 2 };
  // Le contour aussi : là où une pièce a perdu un mur, on se posait à moitié dedans.
  return !murs.some((w) => traverse(w.a, w.b, coins, JEU))
    && !contours.some((c) => pointInPolygon(centre, c) || c.some((p, i) => traverse(p, c[(i + 1) % c.length], coins, JEU)));
}

/** La même question, pour une boîte d'aplomb. */
export const estLibre = (b: Boite, murs: WallSeg[], contours: Pt[][]): boolean => rectangleLibre(coinsDe(b), murs, contours);

interface Plan {
  /** Ceux du niveau, et d'eux seuls. */
  walls: WallSeg[];
  rooms: (RoomShape & { name?: string; kind?: RoomKind | null; baiesPosees?: { id: string }[] })[];
  openings: WallSeg[];
  /** Le contour de chaque pièce, par identifiant. */
  contours: Map<string, Pt[]>;
  /** Les meubles : une porte ne s'ouvre pas sur eux. */
  objects?: readonly ObjectData[];
}

/** Plus étroite qu'un passage, une porte-fenêtre n'en est pas une. */
export const PORTE_FENETRE_MIN = 0.7;
/** On y passe : une porte, un passage libre, une porte-fenêtre ou une baie qui descend au sol. */
export const sePasse = (o: WallSeg, sol: number): boolean => o.type !== 'window' || o.yCenter - o.height / 2 - sol < 0.15;
/** Une fenêtre assez large pour qu'on y passe, une fois ouverte jusqu'au sol. */
export const peutDevenirPorteFenetre = (o: WallSeg): boolean => o.type === 'window' && o.modele !== 'hublot' && segLength(o) >= PORTE_FENETRE_MIN - 1e-9;

/** Les morceaux de mur où percer : ni sur ses menuiseries, ni où une cloison y bute, ni dans ses coins. */
export function placesLibres(w: WallSeg, plan: Pick<Plan, 'walls' | 'openings'>): [number, number][] {
  const L = segLength(w);
  const u = { x: (w.b.x - w.a.x) / (L || 1), z: (w.b.z - w.a.z) / (L || 1) };
  const t = (p: Pt) => (p.x - w.a.x) * u.x + (p.z - w.a.z) * u.z;
  const hors = (p: Pt) => Math.abs((p.x - w.a.x) * u.z - (p.z - w.a.z) * u.x);
  const pris: [number, number][] = [
    [-1, MONTANT],
    [L - MONTANT, L + 1],
  ];
  for (const o of plan.openings) {
    const [s, e] = [Math.min(t(o.a), t(o.b)), Math.max(t(o.a), t(o.b))];
    // Celle du morceau voisin compte aussi, si elle commence là où celui-ci finit.
    const aCote = hors(o.a) < 0.12 && hors(o.b) < 0.12 && e > -MONTANT && s < L + MONTANT;
    if (aCote || perceeDans(o, w, plan.walls)) pris.push([s - MONTANT, e + MONTANT]);
  }
  for (const v of plan.walls) {
    if (v.id === w.id || v.type !== 'wall') continue;
    for (const p of [v.a, v.b]) if (hors(p) < 0.1 && t(p) > 0.02 && t(p) < L - 0.02) pris.push([t(p) - MONTANT, t(p) + MONTANT]);
  }
  pris.sort((a, b) => a[0] - b[0]);
  const libres: [number, number][] = [];
  let debut = MONTANT;
  for (const [s, e] of pris) {
    if (s > debut) libres.push([debut, s]);
    debut = Math.max(debut, e);
  }
  return libres;
}

/** Ce que les meubles posés contre ce mur, à moins de `pres` (un battant de porte), en prennent : `n` regarde ailleurs. */
function derriereUnMeuble(w: WallSeg, u: Pt, n: Pt, objects: readonly ObjectData[], pres = PORTE): [number, number][] {
  return objects.flatMap(({ transform: m, width, depth }) => {
    const [lx, lz] = [Math.hypot(m[0], m[2]) || 1, Math.hypot(m[8], m[10]) || 1];
    const coins = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => ({
      x: m[12] + (i * m[0] * width) / 2 / lx + (j * m[8] * depth) / 2 / lz - w.a.x,
      z: m[14] + (i * m[2] * width) / 2 / lx + (j * m[10] * depth) / 2 / lz - w.a.z,
    }));
    const loin = coins.map((p) => -(p.x * n.x + p.z * n.z));
    const le = coins.map((p) => p.x * u.x + p.z * u.z);
    return Math.max(...loin) < 0 || Math.min(...loin) > pres ? [] : [[Math.min(...le), Math.max(...le)] as [number, number]];
  });
}

/** Percée dans ce mur ? Rend ses bords le long de `u`, depuis `w.a`. */
function dansLeMur(o: WallSeg, w: WallSeg, u: Pt): [number, number] | null {
  const le = (p: Pt) => (p.x - w.a.x) * u.x + (p.z - w.a.z) * u.z;
  const hors = (p: Pt) => Math.abs((p.x - w.a.x) * -u.z + (p.z - w.a.z) * u.x);
  if (hors(o.a) > 0.25 || hors(o.b) > 0.25) return null;
  const [s, t] = [Math.min(le(o.a), le(o.b)), Math.max(le(o.a), le(o.b))];
  return t < 0.02 || s > segLength(w) - 0.02 ? null : [s, t];
}

/** De l'axe d'un mur neuf à sa face ; et à celle de sa façade, qui gagne encore vers le dehors. */
const DEMI_MUR = WALL_T / 2;
const HORS_FACADE = DEMI_MUR + SUREPAISSEUR_FACADE;

/**
 * Une baie que borde cette boîte : en entier, ou à cheval sur un de ses coins, l'épaisseur des murs comprise.
 *
 * Contre une voisine, son côté est un mur DÉJÀ LÀ (`murs`), et n'y ajoute rien. On lui comptait l'épaisseur
 * d'une façade : les premiers WC ayant leur porte à l'angle, les seconds s'en écartaient de quarante centimètres.
 */
function surUnCote(o: WallSeg, b: Boite, murs: readonly WallSeg[]): 'entiere' | 'a cheval' | null {
  for (const [k, l] of [['x', 'z'], ['z', 'x']] as const) {
    const [c0, c1, d0, d1] = k === 'x' ? [b.x0, b.x1, b.z0, b.z1] : [b.z0, b.z1, b.x0, b.x1];
    const [s, t] = [Math.min(o.a[l], o.b[l]), Math.max(o.a[l], o.b[l])];
    if (![c0, c1].some((c) => Math.abs(o.a[k] - c) < 0.25 && Math.abs(o.b[k] - c) < 0.25)) continue;
    const debord = (d: number) =>
      murs.some((w) => {
        const L = segLength(w);
        return L > 0.05 && Math.abs(w.b[l] - w.a[l]) < BIAIS * L && touche((w.a[l] + w.b[l]) / 2 - d, w) && (c1 - c0 < 0.01 || Math.min(Math.max(w.a[k], w.b[k]), c1) - Math.max(Math.min(w.a[k], w.b[k]), c0) > 0.05);
      }) ? DEMI_MUR : HORS_FACADE;
    if (Math.min(t, d1 + debord(d1)) - Math.max(s, d0 - debord(d0)) < 0.005) continue;
    return s > d0 + DEMI_MUR - 0.005 && t < d1 - DEMI_MUR + 0.005 ? 'entiere' : 'a cheval';
  }
  return null;
}

/**
 * LA PIÈCE POSÉE MORD-ELLE SUR UNE BAIE ? L'aimant la déplace après le choix de
 * sa place : sur le T3, des WC finissaient en travers de la porte d'entrée.
 */
export function mordUneBaie(siens: readonly WallSeg[], openings: readonly WallSeg[], dejaLa: readonly WallSeg[]): boolean {
  const souche = (w: WallSeg) => w.id.split('#')[0];
  const avant = new Set(dejaLa.map(souche));
  const partages = siens.filter((w) => avant.has(souche(w)));
  return openings.some((o) => {
    // Le long du côté qui la porte, pas de toute la pièce : d'équerre sur un relevé penché, son autre bout dérive de quelques millimètres.
    const pts = siens.flatMap((w) => {
      const l = segLength(w);
      const hors = (p: Pt) => Math.abs((p.x - w.a.x) * (w.b.z - w.a.z) - (p.z - w.a.z) * (w.b.x - w.a.x)) / l;
      return l > 0 && hors(o.a) < 0.25 && hors(o.b) < 0.25 ? [w.a, w.b] : [];
    });
    if (pts.length === 0) return false;
    return surUnCote(o, { x0: Math.min(...pts.map((p) => p.x)), x1: Math.max(...pts.map((p) => p.x)), z0: Math.min(...pts.map((p) => p.z)), z1: Math.max(...pts.map((p) => p.z)) }, partages) === 'a cheval';
  });
}

/**
 * PAR OÙ L'ON ENTRE DANS LE LOGEMENT : on ne met rien derrière. Sur l'exemple,
 * les WC se posaient devant la porte d'entrée, et l'appartement n'en avait plus.
 * C'est la seule porte qui donne dehors, celle d'une entrée ou d'un couloir s'il
 * y en a plusieurs, ou celle que la première pièce a reçue en se posant. Une
 * porte que le scan a vue mener à une pièce jamais relevée reste une invitation.
 */
function portesDEntree(plan: Plan): Set<string> {
  const dehors = plan.openings.flatMap((o) => {
    if (o.type !== 'door' || o.placard || o.versNonReleve) return [];
    const siens = plan.walls.filter((w) => w.type === 'wall' && perceeDans(o, w, plan.walls)).map((w) => w.id);
    const pieces = plan.rooms.filter((r) => r.wallIds?.some((id) => siens.includes(id)));
    return pieces.length === 1 ? [{ id: o.id, r: pieces[0] }] : [];
  });
  return new Set(
    dehors
      .filter(
        ({ id, r }) =>
          r.baiesPosees?.some((b) => b.id === id) || (plan.rooms.length > 1 && (dehors.length === 1 || roomUse(r.name ?? '', r.kind) === 'circulation')),
      )
      .map(({ id }) => id),
  );
}

/** Une fenêtre qu'on tient à moins de soixante centimètres ne donne plus dehors. */
const DEVANT = 0.6;
/** Regarde-t-elle la boîte ? Celle d'un mur voisin, de chant, ne la voit pas. */
const enFace = (o: WallSeg, b: Boite): boolean => {
  const k = Math.abs(o.b.x - o.a.x) > Math.abs(o.b.z - o.a.z) ? 'x' : 'z';
  const [d0, d1] = k === 'x' ? [b.x0, b.x1] : [b.z0, b.z1];
  return Math.min(Math.max(o.a[k], o.b[k]), d1) - Math.max(Math.min(o.a[k], o.b[k]), d0) > 0.05;
};

/**
 * LES FAÇADES QUI ARRIVENT SUR LA DROITE DE CE MUR, le sien ou celui qui le suit : où est leur face de dehors, le
 * long de `u` depuis `w.a`, et de quel côté est le dehors. Une pièce posée là
 * la prolonge, au lieu d'y laisser une marche d'une demi-épaisseur.
 */
function bordsDeFacade(w: WallSeg, u: Pt, n: Pt, plan: Pick<Plan, 'walls' | 'rooms' | 'contours'>): { t: number; s: 1 | -1 }[] {
  const le = (p: Pt) => (p.x - w.a.x) * u.x + (p.z - w.a.z) * u.z;
  const hors = (p: Pt) => (p.x - w.a.x) * n.x + (p.z - w.a.z) * n.z;
  return plan.walls.flatMap((f) => {
    const lf = segLength(f);
    if (f.id === w.id || f.type !== 'wall' || lf < 0.3) return [];
    const uf = { x: (f.b.x - f.a.x) / lf, z: (f.b.z - f.a.z) / lf };
    if (Math.abs(uf.x * u.x + uf.z * u.z) > 0.05) return [];
    const [p, q] = Math.abs(hors(f.a)) < Math.abs(hors(f.b)) ? [f.a, f.b] : [f.b, f.a];
    const siennes = plan.rooms.filter((r) => r.wallIds?.includes(f.id));
    const contour = siennes.length === 1 ? plan.contours.get(siennes[0].id) : undefined;
    // Elle s'arrête au mur et part du côté de la pièce d'en face : le long de l'autre, on ne s'aligne pas, on s'adosse.
    if (!contour || Math.abs(hors(p)) > 0.1 || hors(q) > 0) return [];
    const m = { x: (f.a.x + f.b.x) / 2, z: (f.a.z + f.b.z) / 2 };
    const s = pointInPolygon({ x: m.x + u.x * 0.2, z: m.z + u.z * 0.2 }, contour) ? -1 : 1;
    const dehors = s * (uf.x * u.z - uf.z * u.x) > 0 ? 1 : -1;
    return [{ t: le(p) + s * faceDuCote(demiFacesDe(plan.walls, f), dehors), s } as const];
  });
}

/** Plus près qu'un pas de large et sans se toucher : deux murs, et rien entre eux. */
export const FENTE = 0.4;
/** Le seuil du contrôle (`checkPlan`) : plus court, un bout de mur est un éclat. */
export const ECLAT_DE_MUR = 0.25;
/** Au doigt, ce que vaut de glisser (m) : pour qu'une porte s'ouvre ailleurs que dans le réfrigérateur, un placard ailleurs que dans un lit ; pour qu'un balcon ait la porte-fenêtre déjà là. */
const S_OUVRIR = 1.5;
/** … et ce que vaut, pour une pièce, de quitter l'endroit où le doigt la met : un pas, pas une autre façade. */
const D_UN_PAS = 0.6;
const A_PERCER = 0.6;
/** Deux panneaux de placard à l'aise (m) : en deçà, un bout de mur plus long vaut mieux. */
export const FACADE_LARGE = 1.2;
/** Un couloir perdu entre deux pièces : permis, s'il n'y a pas mieux. */
const PASSAGE_PERDU = 1;

/** Le trait du mur d'une pièce relevée est sa face, celui d'un mur dessiné son axe : ils se joignent à ce décalage-là. */
const decalageDe = (w: WallSeg): number => (w.auNu ? 0 : epaisseurDe(w) / 2);
const touche = (ecart: number, w: WallSeg): boolean => Math.abs(ecart) < 0.011 || Math.abs(Math.abs(ecart) - decalageDe(w)) < 0.011;

/**
 * COMMENT CETTE BOÎTE JOINT CE QUI EST DÉJÀ LÀ — la cause commune des
 * superpositions et des éclats (02/01/2027) : on ne regardait qu'UN mur, celui
 * qu'elle partage ; le balcon posé au coin de la cuisine s'arrêtait à dix
 * centimètres de la chambre. Ses QUATRE côtés comptent : chacun se colle à ce
 * qu'il a en face, ou s'en écarte vraiment.
 */
export function jointsDe(b: Boite, murs: readonly WallSeg[]): { fente: boolean; eclats: number; perdu: boolean } {
  const r = { fente: false, eclats: 0, perdu: false };
  // Un coin où arrive un mur relevé : sa face et l'axe du neuf ne tombent pas au même point.
  const releveLa = (p: Pt) => murs.some((w) => !w.auNu && Math.min(Math.hypot(w.a.x - p.x, w.a.z - p.z), Math.hypot(w.b.x - p.x, w.b.z - p.z)) < 0.011);
  const auCentimetre = (v: number) => Math.round(v * 1000) / 1000;
  for (const w of murs) {
    const L = segLength(w);
    if (L < 0.02) continue;
    const k = Math.abs(w.b.x - w.a.x) > Math.abs(w.b.z - w.a.z) ? 'x' : 'z';
    const l = k === 'x' ? 'z' : 'x';
    if (Math.abs(w.b[l] - w.a[l]) > BIAIS * L) continue;
    const [c0, c1, d0, d1] = k === 'x' ? [b.x0, b.x1, b.z0, b.z1] : [b.z0, b.z1, b.x0, b.x1];
    const [p, q] = w.a[k] < w.b[k] ? [w.a, w.b] : [w.b, w.a];
    const commun = Math.min(c1, q[k]) - Math.max(c0, p[k]);
    const ou = (w.a[l] + w.b[l]) / 2;
    for (const [d, dehors] of [[d0, -1], [d1, 1]] as const) {
      const ecart = (ou - d) * dehors;
      if (touche(ecart, w)) {
        if (commun < -ECLAT_DE_MUR) continue;
        for (const e of [p, q])
          for (const c of [c0, c1]) {
            const bout = auCentimetre(Math.abs(e[k] - c));
            if (bout > 0.011 && bout < ECLAT_DE_MUR && !(bout < 0.085 && releveLa(e))) r.eclats++;
          }
      } else if (commun > 0.05 && ecart > 0) {
        if (ecart < FENTE) r.fente = true;
        else if (ecart < PASSAGE_PERDU) r.perdu = true;
      }
    }
  }
  return r;
}

/** Les éclats de ce plan : des bouts de mur trop courts pour en être un ; d'un mur relevé à un mur dessiné, la demi-épaisseur qui les sépare n'en est pas un. */
export function eclatsDe<W extends WallSeg>(murs: readonly W[]): W[] {
  const releve = (p: Pt) => murs.some((w) => !w.auNu && Math.min(Math.hypot(w.a.x - p.x, w.a.z - p.z), Math.hypot(w.b.x - p.x, w.b.z - p.z)) < 0.011);
  return murs.filter((w) => {
    const L = segLength(w);
    return w.type === 'wall' && L < ECLAT_DE_MUR && !(L > 0.05 && L < 0.085 && (releve(w.a) || releve(w.b)));
  });
}

/** Combien de murs cette pièce double, à moins d'une fente, sans les partager. */
export function mursDoubles(murs: readonly WallSeg[], siens: ReadonlySet<string>): number {
  let n = 0;
  for (const v of murs) {
    const L = segLength(v);
    if (!siens.has(v.id) || L < 1e-3) continue;
    const u = { x: (v.b.x - v.a.x) / L, z: (v.b.z - v.a.z) / L };
    for (const w of murs) {
      const l = segLength(w);
      if (w.id === v.id || l < 0.02 || Math.abs((w.b.x - w.a.x) * u.z - (w.b.z - w.a.z) * u.x) > 0.05 * l) continue;
      const t = (p: Pt) => (p.x - v.a.x) * u.x + (p.z - v.a.z) * u.z;
      const commun = Math.min(L, Math.max(t(w.a), t(w.b))) - Math.max(0, Math.min(t(w.a), t(w.b)));
      const m = { x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 };
      if (commun > 0.05 && Math.abs((m.x - v.a.x) * u.z - (m.z - v.a.z) * u.x) < FENTE - 0.05) n++;
    }
  }
  return n;
}

export interface Souhait {
  /** Ce mur-là, et lui seul : celui qu'on a touché. */
  mur?: string;
  /** La pièce est au bout du doigt : la place la plus proche de lui, où que ce soit le long des murs. */
  doigt?: Pt;
  /** Ce qu'on perd à entrer par cette pièce : on n'accole pas une chambre à des toilettes s'il y a mieux. */
  detour?: (roomId: string) => number;
  /** Contre ces pièces-là seulement : on passe par un séjour ou un couloir, pas par une chambre (choix 94, voté). */
  par?: (roomId: string) => boolean;
  /** Ne pas l'accrocher à une porte qui est déjà là : un placard murerait l'entrée du logement. */
  sansPorte?: boolean;
  /**
   * On doit pouvoir y entrer : ce qu'elle partage porte déjà une porte, ou de
   * quoi en percer une. Sur l'exemple, une pièce sur quatre arrivait sans :
   * accolée à un bout de mur, entre une fenêtre et un coin.
   */
  avecPorte?: boolean;
  /** La largeur qu'il faut pour cette porte (m) : une façade de placard peut être plus étroite qu'un passage. */
  passage?: number;
  /** Et que cette porte s'ouvre : aucun meuble contre le mur, là où on la percerait. */
  libre?: boolean;
  /** Ces places-là, essayées, ne convenaient pas. */
  sauf?: Boite[];
  /**
   * Sa largeur va le long du mur, quel que soit le mur. La tuile gardait son sens de feuille : contre une
   * façade verticale, un placard de 1,50 m présentait ses 65 cm, et aucune porte n'y tenait.
   */
  auLongDuMur?: boolean;
  /** Un balcon : on y sort, une fenêtre derrière lui regarde toujours dehors, et peut devenir sa porte-fenêtre. */
  balcon?: boolean;
}

/**
 * LA MEILLEURE PLACE CONTRE UN MUR LIBRE, `largeur` × `profondeur` entre axes.
 * `vers` : ce qu'on a sous les yeux, pour départager.
 */
export function placeALaCloison(
  plan: Plan,
  largeur: number,
  profondeur: number,
  vers: Pt,
  { mur, doigt, detour, par, avecPorte = false, passage = PORTE, sansPorte = false, libre = false, sauf = [], auLongDuMur = false, balcon = false }: Souhait = {},
): PlaceDePiece | null {
  const contours = [...plan.contours.values()];
  const cloisons = plan.walls.filter((w) => w.type === 'wall');
  const entrees = portesDEntree(plan);
  /** Ce qui donne dehors, ou doit y donner : on ne met rien derrière. */
  const veutLeDehors = (o: WallSeg) => (o.type === 'window' && !balcon) || o.modele === 'entree' || entrees.has(o.id);
  const fenetres = plan.openings.filter(veutLeDehors);
  const pts = cloisons.flatMap((w) => [w.a, w.b]);
  if (pts.length === 0) return null;
  const sol = solDesMurs(plan.walls);
  const tout: Boite = {
    x0: Math.min(...pts.map((p) => p.x)),
    x1: Math.max(...pts.map((p) => p.x)),
    z0: Math.min(...pts.map((p) => p.z)),
    z1: Math.max(...pts.map((p) => p.z)),
  };
  const aire = (b: Boite) => (b.x1 - b.x0) * (b.z1 - b.z0);
  /** Sa plus grande dimension : un logement ramassé, pas un train de dix wagons. */
  const etendue = (b: Boite) => Math.max(b.x1 - b.x0, b.z1 - b.z0);
  let mieux: PlaceDePiece | null = null;
  let laNote = Infinity;

  for (const w of cloisons) {
    if (mur && w.id !== mur) continue;
    const siennes = plan.rooms.filter((r) => r.wallIds?.includes(w.id) || (!r.wallIds && w.roomId === r.id));
    // Un mur tracé seul, qui n'est encore à aucune pièce : on ne s'y accole que si on le montre, d'un côté ou de l'autre.
    const seul = siennes.length === 0 && (!!mur || !!doigt);
    if (siennes.length !== 1 && !seul) continue;
    if (par && !siennes.some((r) => par(r.id))) continue;
    const L = segLength(w);
    if (L < 0.5) continue;
    const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
    // Un mur de biais : une pièce d'aplomb n'y fait pas cloison.
    if (Math.min(Math.abs(u.x), Math.abs(u.z)) > BIAIS) continue;
    const contour = seul ? null : plan.contours.get(siennes[0].id);
    if (!contour && !seul) continue;
    const m = { x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 };
    for (const k of contour ? [pointInPolygon({ x: m.x - u.z * 0.2, z: m.z + u.x * 0.2 }, contour) ? -1 : 1] : [1, -1]) {
    const n = { x: -u.z * k, z: u.x * k };
    // Le trait d'un mur relevé est sa face ; celui d'un mur dessiné, son axe.
    const axe = w.auNu ? 0 : epaisseurDe(w) / 2;
    const couche = Math.abs(u.x) > 0.5;
    const [long, creux] = auLongDuMur ? [Math.max(largeur, profondeur), Math.min(largeur, profondeur)] : couche ? [largeur, profondeur] : [profondeur, largeur];
    const baies = plan.openings.flatMap((o) => {
      const ou = dansLeMur(o, w, u);
      return ou ? [{ o, s: ou[0], t: ou[1] }] : [];
    });
    const facades = bordsDeFacade(w, u, n, plan);
    // Au droit des façades qui le bordent, d'un coin à l'autre du mur, de part et d'autre de ses baies, et entre les deux.
    const departs = [...facades.map(({ t, s }) => (s > 0 ? t - DEMI_MUR - long : t + DEMI_MUR)), 0, L - long, (L - long) / 2];
    /** Une marche de quelques centimètres avec la façade d'à côté : ni alignée, ni en retrait. */
    const enMarche = (d: number) => facades.some(({ t, s }) => {
      const ecart = Math.abs((s > 0 ? d + long + DEMI_MUR : d - DEMI_MUR) - t);
      return ecart > 0.01 && ecart < 0.2;
    });
    // Contre ce qui se dresse à côté : elle s'y colle, et les deux murs n'en font qu'un.
    for (const v of cloisons) {
      const [na, nb] = [v.a, v.b].map((p) => (p.x - w.a.x) * n.x + (p.z - w.a.z) * n.z);
      const [ta, tb] = [v.a, v.b].map((p) => (p.x - w.a.x) * u.x + (p.z - w.a.z) * u.z);
      if (v.id === w.id || Math.abs(ta - tb) > BIAIS * segLength(v) || Math.min(Math.max(na, nb), axe + creux) - Math.max(Math.min(na, nb), axe) < 0.05) continue;
      const t = (ta + tb) / 2;
      departs.push(t + decalageDe(v), t - decalageDe(v) - long);
    }
    // Presque aussi longue que lui, d'un coin à l'autre elle laisserait un éclat : un vrai retrait, ou rien.
    const coin0 = departs.length;
    departs.push(RETRAIT, -RETRAIT, L - long - RETRAIT, L - long + RETRAIT);
    // Une chaise à soixante centimètres se contourne ; une plante contre le mur barre la porte.
    const [devant, contre] = [PORTE, 0.45].map((pres) => (avecPorte ? derriereUnMeuble(w, u, n, plan.objects ?? [], pres) : []));
    // À côté de ce qui barre le mur, ou au droit des façades s'il ne gêne pas.
    departs.push(...contre.flatMap(([s, t]) => [t, s - long]));
    const finRetraits = departs.length;
    for (const { o, s, t } of baies) departs.push(...(veutLeDehors(o) ? [t + HORS_FACADE, s - HORS_FACADE - long] : [(s + t - long) / 2, ...(balcon ? [s - MONTANT - DEMI_MUR, t + MONTANT + DEMI_MUR - long, t + HORS_FACADE, s - HORS_FACADE - long] : [])]));
    if (doigt) {
      const sous = (doigt.x - w.a.x) * u.x + (doigt.z - w.a.z) * u.z - long / 2;
      // Un coin tout près : elle s'y aligne. Sinon, pile sous le doigt.
      const coin = [0, L - long].find((d) => Math.abs(d - sous) < 0.25);
      departs.push(coin ?? Math.min(L - 0.5, Math.max(0.5 - long, sous)));
    }
    const libres = avecPorte ? placesLibres(w, plan) : [];
    for (const [rang, d] of departs.entries()) {
      const partage = Math.min(L, d + long) - Math.max(0, d);
      if (partage < 0.5) continue;
      const [p, q] = [
        { x: w.a.x + u.x * d + n.x * axe, z: w.a.z + u.z * d + n.z * axe },
        { x: w.a.x + u.x * (d + long) + n.x * (axe + creux), z: w.a.z + u.z * (d + long) + n.z * (axe + creux) },
      ];
      // Ses cotes, autour de son milieu : d'un coin à l'autre d'un mur penché de 0,4°, un garage perdait 3 cm.
      const [milieu, dx, dz] = [{ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }, (couche ? long : creux) / 2, (couche ? creux : long) / 2];
      const b: Boite = { x0: milieu.x - dx, x1: milieu.x + dx, z0: milieu.z - dz, z1: milieu.z + dz };
      if (!estLibre(b, cloisons, contours)) continue;
      if (sauf.some((v) => Math.abs(v.x0 - b.x0) + Math.abs(v.z0 - b.z0) < 0.05)) continue;
      const joints = jointsDe(b, cloisons);
      if (joints.fente) continue;
      // Soudée, elle vient jusqu'au trait du mur relevé : ces sept centimètres sont libres aussi.
      const jusquAuTrait = axe > 0 && coinsDe(b).map((c) => ((c.x - w.a.x) * n.x + (c.z - w.a.z) * n.z < axe + creux / 2 ? { x: c.x - n.x * axe, z: c.z - n.z * axe } : c));
      if (jusquAuTrait && !rectangleLibre(jusquAuTrait, cloisons, contours)) continue;
      // Ni devant une fenêtre : la pièce d'à côté la boucherait à trente centimètres.
      if (fenetres.some((o) => traverse(o.a, o.b, coinsDe(rentree(b, -DEVANT)), 0) && !traverse(o.a, o.b, coinsDe(rentree(b, -0.25)), 0) && enFace(o, b))) continue;
      // Aucune baie murée, sur aucun de ses quatre côtés ; aucune à cheval sur un coin.
      const touchees = plan.openings.flatMap((o) => {
        const sur = surUnCote(o, b, cloisons);
        return sur === null ? [] : [{ o, sur }];
      });
      if (touchees.some(({ o, sur }) => veutLeDehors(o) || sur === 'a cheval')) continue;
      // Derrière un balcon, une fenêtre n'est pas une porte ; elle le devient s'il n'y a pas la place d'en percer une.
      const porte = touchees.find(({ o }) => sePasse(o, sol))?.o;
      const aOuvrir = balcon && !porte && touchees.some(({ o }) => peutDevenirPorteFenetre(o) && dansLeMur(o, w, u));
      if (sansPorte && porte) continue;
      const passages = libres.map(([s, t]) => [Math.max(s, d + MONTANT), Math.min(t, d + long - MONTANT)]).filter(([s, t]) => t - s >= passage - 1e-9);
      if (avecPorte && !porte && !aOuvrir && passages.length === 0) continue;
      // Sa porte s'ouvrirait sur un meuble : ailleurs s'il y a mieux, sans contrarier le doigt.
      const ouvre = (meubles: [number, number][]) => !avecPorte || !!porte || aOuvrir || passages.some(([s, t]) => {
        const bords = [s, ...meubles.map(([, f]) => f).filter((f) => f > s)];
        return bords.some((b0) => b0 + passage <= t + 1e-9 && !meubles.some(([e, f]) => e < b0 + passage - 0.01 && f > b0 + 0.01));
      });
      const genee = !ouvre(devant);
      const barree = genee && !ouvre(contre);
      if (libre && barree) continue;
      // Gênée, c'est sa porte qui s'arrange : la pièce reste où le doigt la met. Barrée, elle fait un pas. Un placard derrière un lit, une porte-fenêtre derrière un meuble ne servent à rien.
      const gene = sansPorte ? S_OUVRIR : barree ? (balcon ? S_OUVRIR : D_UN_PAS) : balcon ? 0.3 : 0;
      const c = { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 };
      const apres: Boite = { x0: Math.min(tout.x0, b.x0), x1: Math.max(tout.x1, b.x1), z0: Math.min(tout.z0, b.z0), z1: Math.max(tout.z1, b.z1) };
      const coins = pts.filter((v) => [b.x0, b.x1].some((x) => Math.abs(x - v.x) < JEU) && [b.z0, b.z1].some((z) => Math.abs(z - v.z) < JEU)).length;
      // Un placard s'ouvre sur toute la place libre : un bout de mur étroit n'en ferait qu'un demi.
      const demi = avecPorte && sansPorte ? Math.max(0, FACADE_LARGE - Math.max(0, ...passages.map(([s, t]) => t - s))) * 4 : 0;
      // Un balcon court le long de sa façade, même en plusieurs morceaux ; il ne dépasse de l'angle que faute de place.
      const longe = !balcon || doigt || mur ? long : cloisons.reduce((somme, v) => {
        const [s, t] = [v.a, v.b].map((q) => (q.x - w.a.x) * u.x + (q.z - w.a.z) * u.z).sort((x, y) => x - y);
        return v.nature !== 'gardecorps' && [v.a, v.b].every((q) => Math.abs((q.z - w.a.z) * u.x - (q.x - w.a.x) * u.z) < 0.03) ? somme + Math.max(0, Math.min(t, d + long) - Math.max(s, d)) : somme;
      }, 0);
      const deborde = Math.max(0, long - 2 * DEMI_MUR - longe) * 3;
      const mauvais = demi + deborde + (joints.eclats > 0 ? 6 : 0) + (joints.perdu ? 4 : 0) + (rang >= coin0 && rang < finRetraits ? 0.6 : 0);
      const note = doigt
        ? Math.hypot(c.x - doigt.x, c.z - doigt.z) + (genee ? gene : 0) + (balcon && avecPorte && !porte ? A_PERCER : 0) + mauvais / 4
        : (siennes[0] ? detour?.(siennes[0].id) ?? 0 : 0) +
        (porte ? -4 : 0) +
        (genee ? 3 : 0) +
        (barree ? 3 : 0) +
        (partage < MUR_POUR_UNE_PORTE && partage < long - 0.01 ? 3 : 0) +
        (coins > 0 ? -0.5 : 0) +
        (enMarche(d) ? 2 : 0) +
        mauvais +
        (aire(apres) - aire(tout)) * 0.04 +
        (etendue(apres) - etendue(tout)) * 0.3 +
        Math.hypot(c.x - vers.x, c.z - vers.z) * 0.15;
      if (note >= laNote - 1e-9) continue;
      laNote = note;
      mieux = { ...b, mur: w.id, partage, ...(porte ? { porte: porte.id } : {}) };
    }
    }
  }
  return mieux;
}

/**
 * D'ÉQUERRE SUR SON MUR, pas sur la feuille. Un relevé est toujours tourné d'un
 * rien : posée d'aplomb, la pièce y faisait un angle de quelques centièmes de
 * degré, ses murs filaient à quelques millimètres de ceux qu'ils prolongent.
 *
 * Ses coins posés sur ce qui existait ne bougent pas ; ceux qui sont dehors
 * viennent au croisement de deux droites : un côté prolonge le mur qui arrive
 * à son pied, ou se dresse d'équerre ; le fond est parallèle au mur partagé.
 * `siens` : ses murs, les partagés compris ; `neufs` : ceux qu'elle apporte.
 */
export function dEquerreSurSonMur<W extends WallSeg>(walls: W[], siens: ReadonlySet<string>, neufs: ReadonlySet<string>): W[] {
  const vecteur = (w: WallSeg): Pt => {
    const l = segLength(w) || 1;
    return { x: (w.b.x - w.a.x) / l, z: (w.b.z - w.a.z) / l };
  };
  const scal = (u: Pt, v: Pt) => u.x * v.x + u.z * v.z;
  const croix = (u: Pt, v: Pt) => u.x * v.z - u.z * v.x;
  const ajoutes = walls.filter((w) => neufs.has(w.id));
  const deja = walls.filter((w) => w.type === 'wall' && !neufs.has(w.id) && segLength(w) > 0.05);
  const partage = deja.filter((w) => siens.has(w.id)).sort((v, w) => segLength(w) - segLength(v))[0];
  if (!partage) return walls;
  const tenu = (p: Pt) => deja.filter((w) => pointOnSeg(p, w.a, w.b).dist < 1e-3);
  const droites = new Map<string, { p: Pt; u: Pt }>();
  for (const w of ajoutes) {
    const u = vecteur(w);
    const pied = [w.a, w.b].find((p) => tenu(p).length > 0);
    const memeSens = (v: Pt) => (scal(u, v) < 0 ? { x: -v.x, z: -v.z } : v);
    const presque = (v: Pt) => Math.abs(croix(u, v)) < 0.03;
    if (pied) {
      const la = tenu(pied).map(vecteur);
      const sens = la.find(presque) ?? la.map((v) => ({ x: -v.z, z: v.x })).find(presque);
      if (!sens) return walls;
      droites.set(w.id, { p: pied, u: memeSens(sens) });
    } else {
      const v = vecteur(partage);
      const loin = (q: Pt) => croix(v, { x: q.x - partage.a.x, z: q.z - partage.a.z });
      // Plus large que le mur partagé : ce côté-ci tombe au-delà de son bout, d'équerre aussi.
      const equerre = { x: -v.z, z: v.x };
      if (presque(equerre)) {
        droites.set(w.id, { p: Math.abs(loin(w.a)) < Math.abs(loin(w.b)) ? w.a : w.b, u: memeSens(equerre) });
        continue;
      }
      if (!presque(v)) return walls;
      const d = (loin(w.a) + loin(w.b)) / 2;
      droites.set(w.id, { p: { x: partage.a.x - v.z * d, z: partage.a.z + v.x * d }, u: memeSens(v) });
    }
  }
  const pose = (p: Pt): Pt => {
    if (tenu(p).length > 0) return p;
    const [e, f] = ajoutes.filter((w) => [w.a, w.b].some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1e-3)).map((w) => droites.get(w.id)!);
    const d = e && f ? croix(e.u, f.u) : 0;
    if (Math.abs(d) < 0.5) return p;
    const t = croix({ x: f.p.x - e.p.x, z: f.p.z - e.p.z }, f.u) / d;
    const q = { x: e.p.x + e.u.x * t, z: e.p.z + e.u.z * t };
    const k = Math.hypot(q.x - p.x, q.z - p.z);
    return k < 1e-9 || k > 0.1 ? p : q;
  };
  return walls.map((w) => {
    if (!neufs.has(w.id)) return w;
    const [a, b] = [pose(w.a), pose(w.b)];
    return a === w.a && b === w.b ? w : { ...w, a, b };
  });
}

/** À CÔTÉ : le plus près possible de ce qu'on regarde, sans rien toucher. */
export function aCote(plan: Plan, largeur: number, profondeur: number, vers: Pt): Boite {
  const contours = [...plan.contours.values()];
  const boite = (x: number, z: number): Boite => ({ x0: x - largeur / 2, x1: x + largeur / 2, z0: z - profondeur / 2, z1: z + profondeur / 2 });
  const pas = Math.max(0.8, Math.max(largeur, profondeur) * 0.6);
  for (let anneau = 0; anneau <= 6; anneau++)
    for (const [ux, uz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const b = boite(vers.x + ux * anneau * pas, vers.z + uz * anneau * pas);
      if (estLibre(rentree(b, -0.1), plan.walls, contours)) return b;
    }
  // Un très grand plateau : à droite de tout, jamais dessus.
  const droite = Math.max(vers.x, ...plan.walls.flatMap((w) => [w.a.x, w.b.x]));
  return boite(droite + 0.5 + largeur / 2, vers.z);
}
