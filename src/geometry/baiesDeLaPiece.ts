/**
 * LA PORTE ET LA FENÊTRE D'UNE PIÈCE QU'ON VIENT D'ACCROCHER — choix 50, voté.
 *
 * On posait la pièce en deux appuis, puis il en fallait dix pour y entrer et
 * l'éclairer. Elle arrive donc avec sa porte vers la voisine et sa fenêtre en
 * façade, là où un architecte les aurait mises ; et quand la place manque,
 * rien n'est percé, on le dit.
 *
 * Ce fichier CHOISIT seulement : c'est le magasin qui perce (`addOpening`), aux
 * cotes du catalogue (`modelesOuvertures`).
 */
import type { ObjectData } from 'react-native-room-scan';
import { insidePoly, segLength, type Pt, type WallSeg } from './floorplan';
import { perceeDans } from './apresLeGeste';
import { ficheDe, type CleModele } from './modelesOuvertures';
import type { RoomUse } from './nfc15100';
import { MUR_POUR_UNE_PORTE, rectangleLibre } from './placeDePiece';

/** Du coin du mur au bord de la porte : ses montants, et de quoi ouvrir à angle droit. */
const DU_COIN = 0.3;
const MONTANT = 0.12;
/** Ce qu'il faut de dehors derrière une fenêtre. */
const DEHORS = 1;

export interface Percement {
  mur: string;
  modele: CleModele;
  /** La part du mur où percer, en fractions : voir `addOpening`. */
  ici: [number, number];
  /** Une porte : la pièce où elle s'ouvre, et le bord de ses charnières. */
  dans?: string;
  pivot?: 'a' | 'b';
}

export interface BaiesAPoser {
  /** La cloison commune porte déjà de quoi passer. */
  dejaUnPassage: boolean;
  porte: Percement | null;
  fenetre: Percement | null;
  /** Une fenêtre était attendue là (une chambre, oui ; des toilettes, non). */
  veutUneFenetre: boolean;
}

interface Plan {
  /** Ceux du niveau, et d'eux seuls. */
  walls: WallSeg[];
  rooms: { id: string; name: string; wallIds?: string[] }[];
  openings: WallSeg[];
  objects: ObjectData[];
  fixtures: { wallId: string; along: number }[];
  /** Le contour de chaque pièce, par identifiant. */
  contours: Map<string, Pt[]>;
  usage: (id: string) => RoomUse;
}

/** On entre par le couloir plutôt que par le séjour, par le séjour plutôt que par une chambre. */
const ON_PASSE_PAR: Record<RoomUse, number> = { circulation: 0, sejour: 1, cuisine: 2, bureau: 4, chambre: 4, autre: 3, sdb: 6, wc: 7, exterieur: 5 };
export const passagePar = (u: RoomUse): number => ON_PASSE_PAR[u];

/** La fenêtre qui convient : aucune aux toilettes, ni dans une entrée ou un couloir. */
export function fenetresPour(u: RoomUse, nom: string): CleModele[] {
  if (u === 'wc' || u === 'circulation' || u === 'exterieur') return [];
  if (u === 'sdb') return ['un'];
  if (/buanderie|cellier|dressing|placard|local|garage|cave/i.test(nom)) return [];
  return ['deux', 'un'];
}

const unite = (w: WallSeg): Pt => {
  const l = segLength(w) || 1;
  return { x: (w.b.x - w.a.x) / l, z: (w.b.z - w.a.z) / l };
};
const le = (w: WallSeg, t: number, hors = 0): Pt => {
  const u = unite(w);
  return { x: w.a.x + u.x * t - u.z * hors, z: w.a.z + u.z * t + u.x * hors };
};

/** Ce qui occupe le mur : ses menuiseries, et les cloisons qui y butent. */
function placesLibres(w: WallSeg, plan: Plan): [number, number][] {
  const L = segLength(w);
  const u = unite(w);
  const t = (p: Pt) => (p.x - w.a.x) * u.x + (p.z - w.a.z) * u.z;
  const hors = (p: Pt) => Math.abs((p.x - w.a.x) * u.z - (p.z - w.a.z) * u.x);
  const pris: [number, number][] = [
    [-1, MONTANT],
    [L - MONTANT, L + 1],
  ];
  for (const o of plan.openings) {
    if (!perceeDans(o, w, plan.walls)) continue;
    pris.push([Math.min(t(o.a), t(o.b)) - MONTANT, Math.max(t(o.a), t(o.b)) + MONTANT]);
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

/** Un meuble est-il dans le passage, à `t` du mur, jusqu'à soixante centimètres de chaque côté ? */
function meubleDevant(w: WallSeg, t0: number, t1: number, objets: ObjectData[]): boolean {
  return objets.some((o) => {
    const m = o.transform;
    const [lx, lz] = [Math.hypot(m[0], m[2]) || 1, Math.hypot(m[8], m[10]) || 1];
    return [-0.6, -0.35, -0.12, 0.12, 0.35, 0.6].some((h) =>
      [0, 0.25, 0.5, 0.75, 1].some((k) => {
        const p = le(w, t0 + (t1 - t0) * k, h);
        const d = { x: p.x - m[12], z: p.z - m[14] };
        return Math.abs(d.x * m[0] + d.z * m[2]) / lx < o.width / 2 && Math.abs(d.x * m[8] + d.z * m[10]) / lz < o.depth / 2;
      }),
    );
  });
}

const bornes = (w: WallSeg, d: number, l: number): [number, number] => {
  const L = segLength(w);
  return [d / L, (d + l) / L];
};

export function baiesDeLaPiece(plan: Plan, roomId: string): BaiesAPoser {
  const moi = plan.rooms.find((r) => r.id === roomId);
  const contour = plan.contours.get(roomId);
  const rien: BaiesAPoser = { dejaUnPassage: false, porte: null, fenetre: null, veutUneFenetre: false };
  if (!moi?.wallIds || !contour || contour.length < 3) return rien;
  const miens = plan.walls.filter((w) => w.type === 'wall' && moi.wallIds!.includes(w.id) && w.nature !== 'gardecorps');
  const voisineDe = (w: WallSeg) => plan.rooms.find((r) => r.id !== roomId && r.wallIds?.includes(w.id));
  const communs = miens.filter(voisineDe);
  const usage = plan.usage(roomId);
  const fenetres = fenetresPour(usage, moi.name);
  // Rien ne la touche : ni porte ni fenêtre, elles viendront quand on l'accrochera.
  if (communs.length === 0) return { ...rien, veutUneFenetre: fenetres.length > 0 };

  const dejaUnPassage = communs.some((w) => plan.openings.some((o) => o.type !== 'window' && perceeDans(o, w, plan.walls)));
  let porte: Percement | null = null;
  const laPorte = ficheDe('porte').largeur;
  if (!dejaUnPassage) {
    let laNote = Infinity;
    for (const w of communs) {
      const L = segLength(w);
      if (L < MUR_POUR_UNE_PORTE) continue;
      const voisine = voisineDe(w)!;
      for (const [s, e] of placesLibres(w, plan)) {
        const prises = plan.fixtures.filter((f) => f.wallId === w.id);
        for (let d = s; d <= e - laPorte + 1e-9; d += 0.05) {
          const note =
            passagePar(plan.usage(voisine.id)) * 10 +
            // Près d'un coin, le mur reste libre pour les meubles ; collée, elle n'ouvre pas à angle droit.
            Math.abs(Math.min(d, L - d - laPorte) - DU_COIN) * 2 +
            (prises.some((f) => f.along > d - 0.1 && f.along < d + laPorte + 0.1) ? 15 : 0) +
            (meubleDevant(w, d, d + laPorte, plan.objects) ? 60 : 0);
          if (note >= laNote - 1e-9) continue;
          laNote = note;
          // Ses charnières du côté du coin, et chez elle — sauf aux toilettes, où l'on n'aurait plus la place d'entrer.
          porte = {
            mur: w.id,
            modele: 'porte',
            ici: bornes(w, d, laPorte),
            dans: usage === 'wc' ? voisine.id : roomId,
            pivot: d < L - d - laPorte ? 'a' : 'b',
          };
        }
      }
    }
  }

  let fenetre: Percement | null = null;
  if (fenetres.length > 0 && !miens.some((w) => plan.openings.some((o) => o.type === 'window' && perceeDans(o, w, plan.walls)))) {
    const autres = [...plan.contours].filter(([id]) => id !== roomId).map(([, c]) => c);
    const cloisons = plan.walls.filter((w) => w.type === 'wall');
    const entree = milieu(communs[0]);
    for (const modele of fenetres) {
      const l = ficheDe(modele).largeur;
      let laNote = -Infinity;
      for (const w of miens) {
        if (communs.includes(w)) continue;
        for (const [s, e] of placesLibres(w, plan)) {
          if (e - s < l) continue;
          const d = (s + e - l) / 2;
          // Le dehors, de ce côté : un mètre de ciel, sans mur ni pièce.
          const k = insidePoly(le(w, d + l / 2, 0.3), contour) ? -1 : 1;
          const dehors = [le(w, d, 0.1 * k), le(w, d + l, 0.1 * k), le(w, d + l, (0.1 + DEHORS) * k), le(w, d, (0.1 + DEHORS) * k)];
          if (!rectangleLibre(dehors, cloisons, autres)) continue;
          const m = milieu(w);
          const note = Math.hypot(m.x - entree.x, m.z - entree.z) + segLength(w) * 0.3 - (meubleDevant(w, d, d + l, plan.objects) ? 1 : 0);
          if (note <= laNote + 1e-9) continue;
          laNote = note;
          fenetre = { mur: w.id, modele, ici: bornes(w, d, l) };
        }
      }
      if (fenetre) break;
    }
  }
  return { dejaUnPassage, porte, fenetre, veutUneFenetre: fenetres.length > 0 };
}

const milieu = (w: WallSeg): Pt => ({ x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 });
