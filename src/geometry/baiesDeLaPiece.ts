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
import { estGardeCorps, insidePoly, segLength, solDesMurs, type Pt, type WallSeg } from './floorplan';
import { perceeDans } from './apresLeGeste';
import { estUnBalcon } from './gardecorps';
import { ficheDe, type CleModele } from './modelesOuvertures';
import type { RoomUse } from './nfc15100';
import { dansLeBattant, meublesQuiBloquent, type Battant } from './passage';
import { MONTANT, MUR_POUR_UNE_PORTE, placesLibres, rectangleLibre } from './placeDePiece';

/** Du coin du mur au bord de la porte : de quoi ouvrir à angle droit. */
const DU_COIN = 0.3;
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
  /** La porte d'entrée du logement, s'il n'en a pas encore : sa première vraie pièce la reçoit. */
  entree: Percement | null;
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
  /** La porte d'entrée est ailleurs, et elle serait mieux ici (choix 93) ; ou il n'y en a plus. */
  veutLEntree?: boolean;
}

/** On entre par le couloir plutôt que par le séjour, par le séjour plutôt que par une chambre. */
const ON_PASSE_PAR: Record<RoomUse, number> = { circulation: 0, sejour: 1, cuisine: 2, bureau: 4, chambre: 4, autre: 3, sdb: 6, wc: 7, exterieur: 8 };
/** Un balcon, lui, se prend depuis le séjour, puis une chambre : pas depuis un couloir. */
const ON_SORT_PAR: Record<RoomUse, number> = { sejour: 0, cuisine: 1, chambre: 2, bureau: 2, autre: 3, circulation: 4, exterieur: 5, sdb: 6, wc: 7 };
/** Un placard s'ouvre vers le logement : l'entrée, une chambre, le séjour ; jamais sur un balcon s'il y a autre chose. */
const ON_RANGE_PAR: Record<RoomUse, number> = { circulation: 0, chambre: 0.5, sejour: 1, bureau: 1.5, autre: 4, cuisine: 4, sdb: 6, wc: 7, exterieur: 20 };
export const rangePar = (u: RoomUse): number => ON_RANGE_PAR[u];
/** La façade de placard la plus étroite : un panneau. */
export const FACADE_MIN = 0.6;
export const passagePar = (u: RoomUse, versUnBalcon = false): number => (versUnBalcon ? ON_SORT_PAR : ON_PASSE_PAR)[u];

/** Plus étroite qu'un passage, une porte-fenêtre n'en est pas une. */
const PORTE_FENETRE_MIN = 0.7;
/** On y passe : une porte, un passage libre, une porte-fenêtre ou une baie qui descend au sol. */
export const sePasse = (o: WallSeg, sol: number): boolean => o.type !== 'window' || o.yCenter - o.height / 2 - sol < 0.15;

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

/** Un meuble est-il dans le passage, à `t` du mur, jusqu'où bat la porte, de chaque côté ? */
function meubleDevant(w: WallSeg, t0: number, t1: number, objets: ObjectData[]): boolean {
  return objets.some((o) => {
    const m = o.transform;
    const [lx, lz] = [Math.hypot(m[0], m[2]) || 1, Math.hypot(m[8], m[10]) || 1];
    return [-0.8, -0.6, -0.35, -0.12, 0.12, 0.35, 0.6, 0.8].some((h) =>
      [0, 0.25, 0.5, 0.75, 1].some((k) => {
        const p = le(w, t0 + (t1 - t0) * k, h);
        const d = { x: p.x - m[12], z: p.z - m[14] };
        return Math.abs(d.x * m[0] + d.z * m[2]) / lx < o.width / 2 && Math.abs(d.x * m[8] + d.z * m[10]) / lz < o.depth / 2;
      }),
    );
  });
}

/** Ce que coûte, en mètres de mur glissés, un sens qu'on n'aurait pas choisi : on l'essaie avant de changer de place. */
const AUTRES_CHARNIERES = 0.15;
const AUTRE_COTE = 0.3;
/** Des toilettes qui s'ouvrent vers elles : on y entre moins bien, mais on y entre. */
const AUTRE_COTE_DU_WC = 0.5;

/** Ce que coûte un meuble dans la course du vantail ; un peu moins s'il n'est que derrière la porte. */
function geneDuVantail(b: Battant, objets: ObjectData[], sol: number): number {
  const heurtes = meublesQuiBloquent([b], objets, sol).get(b.id);
  if (!heurtes) return 0;
  return objets.some((o) => heurtes.includes(o.id) && dansLeBattant([b], b.id, o)) ? 60 : 40;
}

/** Son côté, ses charnières : les préférés d'abord, puis un seul des deux, puis ni l'un ni l'autre. */
const SENS: [cote: boolean, charnieres: boolean][] = [[true, true], [true, false], [false, true], [false, false]];

/** Le vantail d'une porte percée à `d` de ce mur : ses charnières, et le côté (`k`, sur la normale) où il bat. */
function vantailDe(w: WallSeg, d: number, l: number, pivot: 'a' | 'b', k: 1 | -1): Battant {
  const [g, f] = pivot === 'a' ? [d, d + l] : [d + l, d];
  return { id: '', pivot: le(w, g), ferme: le(w, f), ouvert: le(w, g, k * l), r: l };
}

/**
 * LA MÊME PORTE, À LA LARGEUR DE SON NOUVEAU MODÈLE : elle grandit sur place,
 * glisse si un coin, une cloison ou une autre ouverture l'arrête, et ne
 * rétrécit que si le mur n'offre pas plus.
 */
export function porteALaLargeur(plan: Pick<Plan, 'walls' | 'openings'>, porte: WallSeg, largeur: number): { a: Pt; b: Pt } | null {
  const sans = { walls: plan.walls, openings: plan.openings.filter((o) => o.id !== porte.id) };
  const c = milieu(porte);
  for (const w of plan.walls) {
    if (w.type !== 'wall' || !perceeDans(porte, w, plan.walls)) continue;
    const u = unite(w);
    const t = (c.x - w.a.x) * u.x + (c.z - w.a.z) * u.z;
    const place = placesLibres(w, sans).find(([s, e]) => t > s && t < e);
    if (!place) continue;
    const l = Math.min(largeur, place[1] - place[0]);
    const k = Math.min(Math.max(t, place[0] + l / 2), place[1] - l / 2) - t;
    const sens = (porte.b.x - porte.a.x) * u.x + (porte.b.z - porte.a.z) * u.z >= 0 ? 1 : -1;
    const bout = (s: number): Pt => ({ x: c.x + u.x * (k + (s * l) / 2), z: c.z + u.z * (k + (s * l) / 2) });
    return { a: bout(-sens), b: bout(sens) };
  }
  return null;
}

const bornes = (w: WallSeg, d: number, l: number): [number, number] => {
  const L = segLength(w);
  return [d / L, (d + l) / L];
};

export function baiesDeLaPiece(plan: Plan, roomId: string): BaiesAPoser {
  const moi = plan.rooms.find((r) => r.id === roomId);
  const contour = plan.contours.get(roomId);
  const rien: BaiesAPoser = { dejaUnPassage: false, porte: null, entree: null, fenetre: null, veutUneFenetre: false };
  if (!moi?.wallIds || !contour || contour.length < 3) return rien;
  const miens = plan.walls.filter((w) => w.type === 'wall' && moi.wallIds!.includes(w.id) && !estGardeCorps(w));
  const voisineDe = (w: WallSeg) => plan.rooms.find((r) => r.id !== roomId && r.wallIds?.includes(w.id));
  const communs = miens.filter(voisineDe);
  const usage = plan.usage(roomId);
  const fenetres = fenetresPour(usage, moi.name);
  const balcon = estUnBalcon(moi.name);
  const placard = estUnPlacard(moi.name);
  /*
    TOUTE PIÈCE ARRIVE AVEC SA PORTE (patron, 01/01/2027) — la première aussi, et
    celle qu'on pose à l'écart : sur un mur qui donne dehors. La pièce suivante
    s'accole de préférence à cette porte ; celle-ci, accrochée ensuite, refait la sienne.
  */
  const cloisons = plan.walls.filter((w) => w.type === 'wall');
  const autres = [...plan.contours].filter(([id]) => id !== roomId).map(([, c]) => c);
  /** Un mètre de dehors devant ce morceau de mur, sans mur ni pièce. */
  const donneDehors = (w: WallSeg, d: number, l: number): boolean => {
    const k = insidePoly(le(w, d + l / 2, 0.3), contour) ? -1 : 1;
    const dehors = [le(w, d, 0.1 * k), le(w, d + l, 0.1 * k), le(w, d + l, (0.1 + DEHORS) * k), le(w, d, (0.1 + DEHORS) * k)];
    return rectangleLibre(dehors, cloisons, autres);
  };

  const sol = solDesMurs(plan.walls);
  const dejaUnPassage = communs.some((w) => plan.openings.some((o) => sePasse(o, sol) && perceeDans(o, w, plan.walls)));
  const enBas = Math.max(...miens.map((w) => milieu(w).z));
  // Sur la cloison commune ; pas la place d'y percer, sur un mur qui donne dehors : une pièce où l'on n'entre pas n'en est pas une.
  // Un balcon, si : sans logement contre lui, sa porte donnerait dans le vide ; il l'aura en s'y accrochant.
  // Un placard accolé non plus ne s'ouvre pas dehors : ce qu'on y range se prend du logement.
  const facades = miens.filter((w) => !communs.includes(w));
  const percer = (hotes: WallSeg[]): Percement | null => {
    let porte: Percement | null = null;
    let laNote = Infinity;
    for (const w of hotes) {
      const L = segLength(w);
      if (L < (placard ? FACADE_MIN + 2 * MONTANT : MUR_POUR_UNE_PORTE)) continue;
      const voisine = voisineDe(w);
      // On va dehors par une porte-fenêtre, plus étroite si le mur n'offre pas plus ; jamais par une porte de chambre.
      const dehors = balcon || estUnBalcon(voisine?.name);
      const fiche = ficheDe(dehors ? 'portefenetre' : 'porte');
      for (const [s, e] of placesLibres(w, plan)) {
        const laPorte = dehors || placard ? Math.min(fiche.largeur, e - s) : fiche.largeur;
        if (laPorte < (placard ? FACADE_MIN : PORTE_FENETRE_MIN) - 1e-9) continue;
        const prises = plan.fixtures.filter((f) => f.wallId === w.id);
        for (let d = s; d <= e - laPorte + 1e-9; d += 0.05) {
          if (!voisine && !donneDehors(w, d, laPorte)) continue;
          const place =
            // Seule, elle s'ouvre au pied du plan.
            (voisine ? (placard ? rangePar(plan.usage(voisine.id)) : passagePar(plan.usage(voisine.id), balcon)) : enBas - milieu(w).z) * 10 +
            (fiche.largeur - laPorte) * 10 +
            // Près d'un coin, le mur reste libre pour les meubles ; collée, elle n'ouvre pas à angle droit.
            Math.abs(Math.min(d, L - d - laPorte) - DU_COIN) * 2 +
            (prises.some((f) => f.along > d - 0.1 && f.along < d + laPorte + 0.1) ? 15 : 0);
          if (place >= laNote - 1e-9) continue;
          const encombre = meubleDevant(w, d, d + laPorte, plan.objects);
          // Ses charnières du côté du coin, et chez elle — sauf aux toilettes, où l'on n'aurait plus la place d'entrer.
          const coin = d < L - d - laPorte ? 'a' : 'b';
          const chezElle = !(usage === 'wc' && voisine);
          const dedans = insidePoly(le(w, d + laPorte / 2, 0.3), contour) ? 1 : -1;
          /*
            ELLE NE BAT PAS SUR UN MEUBLE : l'autre sens, l'autre côté, puis une
            autre place ; et seulement s'il n'y a rien de mieux, tant pis.
          */
          for (const [cote, charnieres] of SENS) {
            const chez = cote ? chezElle : !chezElle;
            if (!chez && !voisine) continue;
            const pivot = charnieres ? coin : coin === 'a' ? 'b' : 'a';
            const sens = (charnieres ? 0 : AUTRES_CHARNIERES) + (cote ? 0 : usage === 'wc' ? AUTRE_COTE_DU_WC : AUTRE_COTE);
            const gene = dehors ? (encombre ? 5 : 0) : encombre ? geneDuVantail(vantailDe(w, d, laPorte, pivot, (chez ? dedans : -dedans) as 1 | -1), plan.objects, sol) : 0;
            const note = place + sens * 2 + (encombre ? 3 : 0) + gene;
            if (note < laNote - 1e-9) {
              laNote = note;
              porte = { mur: w.id, modele: fiche.cle, ici: bornes(w, d, laPorte), ...(dehors ? {} : { dans: chez ? roomId : voisine!.id, pivot }) };
            }
            // Le sens qu'on préfère convient : les autres ne feraient pas mieux.
            if (!gene) break;
          }
        }
      }
    }
    return porte;
  };
  const porte = dejaUnPassage ? null : (percer(communs) ?? (balcon || (placard && communs.length > 0) ? null : percer(facades)));
  /*
    LE PLAN COMMENCÉ PAR SON BALCON OU SON PLACARD : le séjour posé ensuite avait
    sa porte vers lui, et le logement n'avait pas d'entrée.
  */
  const annexe = (nom: string) => estUnBalcon(nom) || estUnPlacard(nom);
  const premiere = communs.length > 0 && !annexe(moi.name) && plan.rooms.every((r) => r.id === roomId || annexe(r.name));
  const entree = (premiere || plan.veutLEntree) && !facades.some((w) => w.id === porte?.mur || plan.openings.some((o) => sePasse(o, sol) && perceeDans(o, w, plan.walls))) ? percer(facades) : null;

  let fenetre: Percement | null = null;
  if (fenetres.length > 0 && !miens.some((w) => plan.openings.some((o) => o.type === 'window' && perceeDans(o, w, plan.walls)))) {
    const aLaPorte = plan.walls.find((w) => w.id === porte?.mur);
    const dou = milieu(communs[0] ?? aLaPorte ?? miens[0]);
    for (const modele of fenetres) {
      const l = ficheDe(modele).largeur;
      let laNote = -Infinity;
      for (const w of miens) {
        if (communs.includes(w) || w === aLaPorte || w.id === entree?.mur) continue;
        for (const [s, e] of placesLibres(w, plan)) {
          if (e - s < l) continue;
          const d = (s + e - l) / 2;
          if (!donneDehors(w, d, l)) continue;
          const m = milieu(w);
          const note = Math.hypot(m.x - dou.x, m.z - dou.z) + segLength(w) * 0.3 - (meubleDevant(w, d, d + l, plan.objects) ? 1 : 0);
          if (note <= laNote + 1e-9) continue;
          laNote = note;
          fenetre = { mur: w.id, modele, ici: bornes(w, d, l) };
        }
      }
      if (fenetre) break;
    }
  }
  return { dejaUnPassage, porte, entree, fenetre, veutUneFenetre: fenetres.length > 0 };
}

const milieu = (w: WallSeg): Pt => ({ x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 });

/** La pièce par où l'on entre ; un couloir n'en est une que s'il n'y a pas mieux. */
export const estUneEntree = (nom: string | undefined): boolean => /^\s*(entr[ée]e|hall|vestibule)/i.test(nom ?? '');

/** Un placard : on l'ouvre, on n'y passe pas. */
export const estUnPlacard = (nom: string | undefined): boolean => /^\s*placard/i.test(nom ?? '');

/**
 * UN PLACARD S'OUVRE SUR TOUTE SA LARGEUR : ses panneaux glissent d'un bout à
 * l'autre de la cloison. Une porte de chambre y battait, et le remplissait.
 */
export function portesDuPlacard(plan: Plan, porte: Percement): Percement {
  const w = plan.walls.find((x) => x.id === porte.mur);
  if (!w) return porte;
  const L = segLength(w);
  const au = ((porte.ici[0] + porte.ici[1]) / 2) * L;
  const place = placesLibres(w, plan).find(([s, e]) => au > s && au < e);
  return place ? { mur: porte.mur, modele: 'placard', ici: [place[0] / L, place[1] / L] } : porte;
}
