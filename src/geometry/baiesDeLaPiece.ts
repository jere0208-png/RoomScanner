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
import { butees, estGardeCorps, insidePoly, pointOnSeg, segLength, solDesMurs, type Pt, type WallSeg } from './floorplan';
import { perceeDans } from './apresLeGeste';
import { estUnBalcon } from './gardecorps';
import { champsDuModele, ficheDe, type CleModele } from './modelesOuvertures';
import type { RoomUse } from './nfc15100';
import { quiSEcarte } from './degagerLaPorte';
import { battantsDesPortes, battantsSeCognent, battantSurUneBaie, dansLeBattant, meublesQuiBloquent, zonesDesBattants, type Battant } from './passage';
import { rangerLaPorte } from './placeDesOuvertures';
import { FACADE_LARGE, MONTANT, MUR_POUR_UNE_PORTE, peutDevenirPorteFenetre, placesLibres, PORTE_FENETRE_MIN, rectangleLibre, sePasse } from './placeDePiece';

/** Du nu de l'angle au bord de la porte : le montant, et de quoi ouvrir à angle droit. */
const DU_COIN = 0.1;
/** Un mur où il ne resterait que deux bouts pareils (m) : elle se met au milieu. */
const BOUT_PERDU = 0.45;
/** Déjà posée, elle ne se replace que si elle y gagne vraiment : cinquante centimètres, ou un meuble de moins. */
const GAIN_MINI = 1;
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
  /** Elle s'ouvre si ces meubles s'écartent d'un pas : les voici à leur nouvelle place. */
  ecartes?: ObjectData[];
}

export interface BaiesAPoser {
  /** La cloison commune porte déjà de quoi passer. */
  dejaUnPassage: boolean;
  porte: Percement | null;
  /** La porte d'entrée du logement, s'il n'en a pas encore : sa première vraie pièce la reçoit. */
  entree: Percement | null;
  fenetre: Percement | null;
  /** Un balcon sans la place d'une porte-fenêtre entière : cette fenêtre, derrière lui, peut la devenir. */
  aOuvrir: string | null;
  /** Un meuble est dans la course de `porte`, ou en travers du passage. */
  bute: boolean;
  /** `porte` est celle qu'elle a déjà, à sa place : aucune autre n'est vraiment meilleure. */
  deja: boolean;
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

export { sePasse };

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
/** Une pièce d'eau s'ouvre vers le logement : on y entre, et l'on en sort quelqu'un. L'inverse se fait, un peu moins bien. */
const AUTRE_COTE_DE_L_EAU = 0.5;
const pieceDEau = (u: RoomUse): boolean => u === 'wc' || u === 'sdb';
/** Un vantail qui en cogne un autre, ou qui couvre une porte ; un vantail qui traverse la cloison d'en face. */
const COGNE = 25;
const TRAVERSE = 35;

/** Ce que coûte un meuble dans la course du vantail ; un peu moins s'il n'est que derrière la porte. */
function geneDuVantail(b: Battant, objets: ObjectData[], sol: number): number {
  const heurtes = meublesQuiBloquent([b], objets, sol).get(b.id);
  if (!heurtes) return 0;
  return objets.some((o) => heurtes.includes(o.id) && dansLeBattant([b], b.id, o)) ? 60 : 40;
}

/** Une porte de 73, courante au commerce, quand celle de 83 bute de quelques centimètres. */
const PLUS_ETROITE = 0.73;
/** Du plus discret au plus visible : elle coulisse ; un meuble s'écarte ; elle est plus étroite. */
const ELLE_COULISSE = 100;
const UN_MEUBLE_S_ECARTE = 200;
const ELLE_EST_ETROITE = 300;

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

/**
 * `deja` : on ne revoit que sa porte ; celle qu'elle a déjà, à garder si aucune place n'est vraiment
 * meilleure ; elle n'est pas dans `plan.openings`. `ecarter` : plutôt que de buter sur un meuble,
 * elle coulisse, ou le meuble s'écarte d'un pas.
 */
export function baiesDeLaPiece(plan: Plan, roomId: string, { deja, ecarter = false }: { deja?: WallSeg; ecarter?: boolean } = {}): BaiesAPoser {
  const moi = plan.rooms.find((r) => r.id === roomId);
  const contour = plan.contours.get(roomId);
  const rien: BaiesAPoser = { dejaUnPassage: false, aOuvrir: null, porte: null, entree: null, fenetre: null, bute: false, deja: false, veutUneFenetre: false };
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
  const battants = battantsDesPortes(plan.openings, plan.walls, plan.rooms);
  /** Ce que coûte ce vantail à ses voisins : une autre porte, la cloison d'en face. */
  const geneDesVoisins = (b: Battant, chez: string): number => {
    const la = plan.contours.get(chez);
    const mi = { x: b.pivot.x + (b.ferme.x + b.ouvert.x - 2 * b.pivot.x) * 0.69, z: b.pivot.z + (b.ferme.z + b.ouvert.z - 2 * b.pivot.z) * 0.69 };
    if (la && ![b.ouvert, mi].every((p) => insidePoly(p, la))) return TRAVERSE;
    return battants.some((v) => Math.hypot(v.pivot.x - b.pivot.x, v.pivot.z - b.pivot.z) < v.r + b.r && battantsSeCognent(b, v)) || plan.openings.some((o) => o.type !== 'window' && battantSurUneBaie(b, o.a, o.b)) ? COGNE : 0;
  };
  interface Essai {
    note: number;
    porte: Percement;
    bute: boolean;
  }
  /** Ce que coûte cette place, sans regarder les meubles : chez qui, de quelle largeur, loin de l'angle, devant une prise. */
  const laPlace = (w: WallSeg, d: number, laPorte: number, voulue: number): number => {
    const voisine = voisineDe(w);
    return (
      // Seule, elle s'ouvre au pied du plan.
      (voisine ? (placard ? rangePar(plan.usage(voisine.id)) : passagePar(plan.usage(voisine.id), balcon)) : enBas - milieu(w).z) * 10 +
      (voulue - laPorte) * 10 +
      Math.min(...placesJustes(w, laPorte).map((x) => Math.abs(x - d))) * 2 +
      (plan.fixtures.some((f) => f.wallId === w.id && f.along > d - 0.1 && f.along < d + laPorte + 0.1) ? 15 : 0)
    );
  };
  /** La meilleure façon de percer ici, à `d` du bout du mur ; `null` si elle ne fait pas mieux que `mieuxQue`. */
  const noter = (w: WallSeg, d: number, laPorte: number, mieuxQue: number, libre: number): Essai | null => {
    const L = segLength(w);
    const voisine = voisineDe(w);
    if (!voisine && !donneDehors(w, d, laPorte)) return null;
    // On va dehors par une porte-fenêtre, plus étroite si le mur n'offre pas plus ; jamais par une porte de chambre.
    const dehors = balcon || estUnBalcon(voisine?.name);
    const fiche = ficheDe(dehors ? 'portefenetre' : 'porte');
    const place =
      laPlace(w, d, laPorte, fiche.largeur) +
      // Un placard s'ouvre sur toute la place libre (`portesDuPlacard`) : un bout de mur étroit n'en ferait qu'un demi.
      (placard ? Math.max(0, FACADE_LARGE - libre) * 10 : 0);
    if (place >= mieuxQue - 1e-9) return null;
    const encombre = meubleDevant(w, d, d + laPorte, plan.objects);
    // Ses charnières du côté du coin, et chez elle — sauf une pièce d'eau, qui s'ouvre vers le logement.
    const coin = d < L - d - laPorte ? 'a' : 'b';
    const chezElle = !(pieceDEau(usage) && voisine);
    const dedans = insidePoly(le(w, d + laPorte / 2, 0.3), contour) ? 1 : -1;
    let mieux: Essai | null = null;
    /*
      ELLE NE BAT NI SUR UN MEUBLE, NI SUR UNE AUTRE PORTE : l'autre sens, l'autre
      côté, puis une autre place ; et seulement s'il n'y a rien de mieux, tant pis.
    */
    for (const [cote, charnieres] of SENS) {
      const chez = cote ? chezElle : !chezElle;
      if (!chez && !voisine) continue;
      const pivot = charnieres ? coin : coin === 'a' ? 'b' : 'a';
      const sens = (charnieres ? 0 : AUTRES_CHARNIERES) + (cote ? 0 : pieceDEau(usage) ? AUTRE_COTE_DE_L_EAU : AUTRE_COTE);
      // Sans gêne, elle ne ferait déjà pas mieux.
      if (place + sens * 2 + (encombre ? 3 : 0) >= (mieux?.note ?? mieuxQue) - 1e-9) continue;
      const vantail = vantailDe(w, d, laPorte, pivot, (chez ? dedans : -dedans) as 1 | -1);
      const meuble = encombre ? (dehors ? 5 : geneDuVantail(vantail, plan.objects, sol)) : 0;
      const gene = dehors
        ? meuble
        : meuble + (placard ? 0 : geneDesVoisins(vantail, chez ? roomId : voisine!.id));
      const note = place + sens * 2 + (encombre ? 3 : 0) + gene;
      if (note < (mieux?.note ?? mieuxQue) - 1e-9)
        mieux = { note, bute: meuble > 5, porte: { mur: w.id, modele: fiche.cle, ici: bornes(w, d, laPorte), ...(dehors ? {} : { dans: chez ? roomId : voisine!.id, pivot }) } };
      // Le sens qu'on préfère convient : les autres ne feraient pas mieux.
      if (!gene) break;
    }
    return mieux;
  };
  /*
    LÀ OÙ UN MENUISIER LA METTRAIT : à dix centimètres de l'angle, le mur reste
    libre pour les meubles ; au milieu, quand il n'en resterait que deux bouts.
  */
  const justes = new Map<string, number[]>();
  const placesJustes = (w: WallSeg, l: number): number[] => {
    const cle = `${w.id}/${l}`;
    if (!justes.has(cle)) justes.set(cle, chercherLesJustes(w, l));
    return justes.get(cle)!;
  };
  const chercherLesJustes = (w: WallSeg, l: number): number[] => {
    const L = segLength(w);
    const enTravers = butees(w, plan.walls);
    const nuA = Math.max(0, ...enTravers.filter((b) => b.de < 0.05).map((b) => b.a));
    const nuB = Math.min(L, ...enTravers.filter((b) => b.a > L - 0.05).map((b) => b.de));
    const jeu = nuB - nuA - l;
    return jeu < 2 * BOUT_PERDU ? [nuA + jeu / 2] : [nuA + DU_COIN, nuB - DU_COIN - l];
  };
  const percer = (hotes: WallSeg[], plafond = Infinity): Essai | null => {
    let porte: Essai | null = null;
    for (const w of hotes) {
      if (segLength(w) < (placard ? FACADE_MIN + 2 * MONTANT : MUR_POUR_UNE_PORTE)) continue;
      const fiche = ficheDe(balcon || estUnBalcon(voisineDe(w)?.name) ? 'portefenetre' : 'porte');
      for (const [s, e] of placesLibres(w, plan)) {
        const laPorte = fiche.cle === 'portefenetre' || placard ? Math.min(fiche.largeur, e - s) : fiche.largeur;
        if (laPorte < (placard ? FACADE_MIN : PORTE_FENETRE_MIN) - 1e-9) continue;
        const essais = placesJustes(w, laPorte).filter((d) => d >= s - 1e-9 && d <= e - laPorte + 1e-9);
        for (let d = s; d <= e - laPorte + 1e-9; d += 0.05) essais.push(d);
        for (const d of essais) {
          const essai: Essai | null = noter(w, d, laPorte, porte ? (porte as Essai).note : plafond, e - s);
          if (essai) porte = essai;
        }
      }
    }
    return porte;
  };
  /** Celle qu'elle a déjà, notée comme les autres, là où elle est. */
  const laSienne = ((): Essai | null => {
    const sonMur = deja && !dejaUnPassage ? (communs.length > 0 ? communs : facades).find((w) => perceeDans(deja, w, plan.walls)) : undefined;
    if (!deja || !sonMur) return null;
    const u = unite(sonMur);
    const t = (p: Pt) => (p.x - sonMur.a.x) * u.x + (p.z - sonMur.a.z) * u.z;
    const [t0, t1] = [Math.min(t(deja.a), t(deja.b)), Math.max(t(deja.a), t(deja.b))];
    const place = placesLibres(sonMur, plan).find(([s, e]) => t0 > s - 0.06 && t1 < e + 0.06);
    return place ? noter(sonMur, t0, t1 - t0, Infinity, place[1] - place[0]) : null;
  })();
  // Une autre place doit vraiment valoir mieux : on n'en cherche que de celles-là.
  const plafond = laSienne ? laSienne.note - GAIN_MINI : Infinity;
  // Elle garde les deux pièces qu'elle relie : retailler l'une ne change pas par où l'on passe.
  const chezQui = laSienne && voisineDe(plan.walls.find((w) => w.id === laSienne.porte.mur)!)?.id;
  const ouPercer = chezQui ? communs.filter((w) => voisineDe(w)?.id === chezQui) : laSienne ? [] : communs;
  const laMeilleure = dejaUnPassage ? null : (percer(ouPercer, plafond) ?? (laSienne || balcon || (placard && communs.length > 0) ? null : percer(facades)));
  const elleReste = !!laSienne && !laMeilleure;
  /*
    ELLE BUTE PARTOUT : avant de le dire, l'app s'arrange. Contre les mêmes murs, chez
    la même sorte de pièce : on n'entre pas par une chambre pour épargner un canapé.
  */
  const sArranger = (bute: Essai): Essai | null => {
    const chez = (w: WallSeg) => voisineDe(w)!;
    const rang = (w: WallSeg) => passagePar(plan.usage(chez(w).id));
    const sien = communs.find((w) => w.id === bute.porte.mur);
    if (!sien) return null;
    let mieux: Essai | null = null;
    const laNote = () => (mieux?.note ?? Infinity) - 1e-9;
    const garder = (note: number, porte: Percement) => {
      if (note < laNote()) mieux = { note, porte, bute: false };
    };
    const ecarts = new Map<string, ReturnType<typeof quiSEcarte>>();
    for (const w of communs) {
      if (rang(w) > rang(sien) || segLength(w) < MUR_POUR_UNE_PORTE) continue;
      const v = chez(w).id;
      if (!ecarts.has(v)) ecarts.set(v, quiSEcarte(plan, v));
      for (const laPorte of [ficheDe('porte').largeur, PLUS_ETROITE])
        for (const [s, e] of placesLibres(w, plan)) {
          // Jusqu'au bout : entre un meuble et la porte d'entrée, la seule place libre était dans les derniers centimètres.
          for (let d = s; d <= e - laPorte + 1e-9; d = d < e - laPorte - 1e-9 ? Math.min(d + 0.05, e - laPorte) : Infinity) {
            const etroite = laPorte === PLUS_ETROITE ? ELLE_EST_ETROITE : 0;
            const place = laPlace(w, d, laPorte, ficheDe('porte').largeur) + etroite;
            const dedans = insidePoly(le(w, d + laPorte / 2, 0.3), contour) ? 1 : -1;
            const ici = bornes(w, d, laPorte);
            // Vers elle, qui est vide, c'est là que le battant demande le moins : de l'autre côté, seulement s'il y cogne une porte ou un mur.
            const [coin, lAutre] = d < segLength(w) - d - laPorte ? (['a', 'b'] as const) : (['b', 'a'] as const);
            for (const [cote, pivot] of [[true, coin], [true, lAutre], [false, coin], [false, lAutre]] as const) {
              const sens = place + (cote ? 0 : 1);
              if (sens >= laNote()) break;
              const vantail = vantailDe(w, d, laPorte, pivot, (cote ? dedans : -dedans) as 1 | -1);
              if (geneDesVoisins(vantail, cote ? roomId : v) > 0) continue;
              // À un demi-centimètre près : écarté au ras, un meuble toucherait encore d'un cheveu, et la porte rougirait.
              const aLAise = vantailDe(w, d - 0.005, laPorte + 0.01, pivot, (cote ? dedans : -dedans) as 1 | -1);
              const genent = meublesQuiBloquent([aLAise], plan.objects, sol).get('') ?? [];
              const porte: Percement = { mur: w.id, modele: 'porte', ici, dans: cote ? roomId : v, pivot };
              if (genent.length === 0) garder(sens, porte);
              else if (sens + UN_MEUBLE_S_ECARTE < laNote()) {
                const ecart = ecarts.get(v)!(zonesDesBattants([aLAise]), genent);
                if (ecart) garder(sens + UN_MEUBLE_S_ECARTE + ecart.chemin * 20, { ...porte, ecartes: ecart.meubles });
              }
              break;
            }
            // Elle glisse de son côté à elle : rien n'y est encore posé. Le pas, de l'autre, doit être libre.
            if (place + ELLE_COULISSE >= laNote()) continue;
            if (meublesQuiBloquent([vantailDe(w, d, laPorte, 'a', dedans as 1 | -1)], plan.objects, sol).size > 0) continue;
            const o = { ...w, ...champsDuModele('coulissante'), id: '', type: 'door', roomId, a: le(w, d), b: le(w, d + laPorte), parentId: undefined } as WallSeg;
            const range = rangerLaPorte(o, plan.walls, plan.openings, plan.rooms, { bornes: [o.a, o.b], largeurFixe: true });
            if (range && !range.versExterieur) garder(place + ELLE_COULISSE, { mur: w.id, modele: 'coulissante', ici, dans: roomId, pivot: range.pivot ?? 'a' });
          }
        }
    }
    return mieux;
  };
  const retenue = laMeilleure?.bute && ecarter && !placard ? (sArranger(laMeilleure) ?? laMeilleure) : (laMeilleure ?? laSienne);
  const porte = retenue?.porte ?? null;
  /*
    LE PLAN COMMENCÉ PAR SON BALCON OU SON PLACARD : le séjour posé ensuite avait
    sa porte vers lui, et le logement n'avait pas d'entrée.
  */
  const annexe = (nom: string) => estUnBalcon(nom) || estUnPlacard(nom);
  const premiere = communs.length > 0 && !annexe(moi.name) && plan.rooms.every((r) => r.id === roomId || annexe(r.name));
  const entree = !deja && (premiere || plan.veutLEntree) && !facades.some((w) => w.id === porte?.mur || plan.openings.some((o) => sePasse(o, sol) && perceeDans(o, w, plan.walls))) ? (percer(facades)?.porte ?? null) : null;

  let fenetre: Percement | null = null;
  if (!deja && fenetres.length > 0 && !miens.some((w) => plan.openings.some((o) => o.type === 'window' && perceeDans(o, w, plan.walls)))) {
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
  /*
    LA FENÊTRE DEVIENT SA PORTE-FENÊTRE : entre deux fenêtres, il ne restait à percer que
    soixante centimètres, et le balcon arrivait sans porte. La plus proche de son milieu.
  */
  const entiere = porte && segLength(plan.walls.find((w) => w.id === porte.mur)!) * (porte.ici[1] - porte.ici[0]) > ficheDe('portefenetre').largeur - 0.01;
  const centre = { x: contour.reduce((s, p) => s + p.x, 0) / contour.length, z: contour.reduce((s, p) => s + p.z, 0) / contour.length };
  const auMilieu = (o: WallSeg) => Math.hypot(milieu(o).x - centre.x, milieu(o).z - centre.z);
  const aOuvrir = balcon && !deja && !dejaUnPassage && !entiere
    ? (plan.openings
        .filter((o) => peutDevenirPorteFenetre(o) && communs.some((w) => perceeDans(o, w, plan.walls) && pointOnSeg(o.a, w.a, w.b).dist < 0.15 && pointOnSeg(o.b, w.a, w.b).dist < 0.15))
        .sort((v, w) => auMilieu(v) - auMilieu(w))[0]?.id ?? null)
    : null;
  return { dejaUnPassage, aOuvrir, porte, entree, fenetre, bute: !!retenue?.bute, deja: elleReste, veutUneFenetre: fenetres.length > 0 };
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
