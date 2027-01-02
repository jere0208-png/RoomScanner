/**
 * LE COFFRE DE VOLET ROULANT, LU DANS LE MAILLAGE LIDAR.
 *
 * Relevé du patron : « les coffrages de volets roulants, au-dessus des baies
 * en général, ne sont pas détectés par le lidar. Vois pourquoi. Pourtant il
 * y a bien un coffrage, et donc une forme différente d'un mur plat. »
 *
 * POURQUOI ROOMPLAN NE LE VOIT PAS. Il rend des MURS PLANS : un plan par
 * paroi, ajusté sur ce que le LiDAR a vu, et tout relief de moins de vingt
 * ou trente centimètres y est lissé — le coffre, la niche, le retour court.
 * Sa liste d'objets (meubles, portes, fenêtres) n'a pas de case pour un
 * caisson de volet. Le maillage LiDAR brut, lui, a bien vu la saillie : il
 * était relevé à chaque scan (`RoomScanMaillage.swift`), mais on n'en lisait
 * que le sol et le plafond.
 *
 * CE QU'ON EN LIT. Le natif mesure, au-dessus de chaque baie, l'écart du
 * maillage au plan du mur, tranche de deux centimètres par tranche — la
 * médiane, côté pièce positif (`profilsAuDessus`). Un coffre, c'est une
 * SAILLIE FRANCHE ET RÉGULIÈRE (six à cinquante centimètres) qui part du
 * haut de la baie, haute d'au moins dix centimètres, et qui NE SE PROLONGE
 * PAS sur le mur voisin : là, ce serait une retombée de plafond. Le natif
 * mesure donc aussi une bande témoin, à côté de la baie.
 */
import type { HautDeBaie } from 'react-native-room-scan';
import type { WallSeg } from './floorplan';

/**
 * L'INTERRUPTEUR de tout coffre LU PAR LE SCAN. Éteint le 01/01/2027 : huit placards sur
 * dix au-dessus d'un passage large devenaient des coffres. Rallumé le 02/01/2027, sur le
 * premier relevé d'un vrai iPhone, pour UN SEUL lecteur : la boîte entière, lue devant
 * son mur (`coffreDuMur`). Chiffres : `docs/qualite/scan.md`.
 *
 * Les deux autres restent éteints, ils en inventent trop : le coffre d'une baie, lu dans
 * son seul profil (`parLaBaie`), et le caisson de la carte du plafond, à 25 cm le carreau
 * (`parLaCarte`). Leur calcul se fait et part au diagnostic.
 *
 * `poser` à faux éteint tout ; LE MUR REJOINT QUAND MÊME son plafond. Un coffre posé à la
 * main n'en dépend pas.
 */
export const COFFRES_LUS = { poser: true, parLaBaie: false, parLaCarte: false };

/** Ce que le natif mesure au-dessus d'une baie (voir `profilsAuDessus`). */
export interface ProfilDessus {
  /** Hauteur d'une tranche (m). */
  pas: number;
  /** Bas de la première tranche, compté depuis le HAUT de la baie (m). */
  depuis: number;
  /** Écart médian au plan du mur, par tranche (cm ; + vers la pièce). */
  ecarts: number[];
  /** Points du maillage par tranche. */
  nombres: number[];
  /** La même mesure sur le mur, à côté de la baie. */
  temoin?: number[];
  nombresTemoin?: number[];
  /** Le côté de la pièce était-il connu ? Sinon, l'écart vaut en absolu. */
  oriente?: boolean;
}

export interface CoffreLu {
  /** Hauteur du coffre (m). */
  hauteur: number;
  /** Ce qu'il avance dans la pièce (m). */
  saillie: number;
  /** Où il commence, au-dessus du haut de la baie (m). */
  bas: number;
  /**
   * Entre le haut de la baie et le coffre, le maillage est EN RETRAIT du
   * mur : c'est encore la baie (un tablier à demi descendu l'a rabotée).
   */
  baieDessous: boolean;
}

/** Points du maillage qu'il faut dans une tranche pour la croire. */
const POINTS_MIN = 6;
const POINTS_MIN_TEMOIN = 4;
/** Une saillie déjà lue se poursuit sur moins : à 350 points/m², une tranche sur deux en a moins de six. */
const POINTS_MIN_SUITE = 2;
/** La saillie d'un coffre (cm). */
const SAILLIE_MIN = 6;
const SAILLIE_MAX = 50;
/** Au-delà (cm), c'est un meuble haut plus souvent qu'un coffre : on ne pose pas. */
const SAILLIE_SURE = 30;
/** Sa hauteur (m) : un tunnel courant fait 20 à 35 cm ; dix, c'est un store enrouleur. */
const HAUTEUR_MIN = 0.14;
const HAUTEUR_MAX = 0.6;
/**
 * Où il peut commencer, au-dessus du haut que RoomPlan donne à la baie (m).
 * Jusqu'à 45 cm : un tablier à demi descendu fait cadrer la baie dessous.
 */
const BAS_MIN = -0.1;
const BAS_MAX = 0.45;

const mediane = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

/**
 * POURQUOI UN PROFIL N'EST PAS UN COFFRE. `nonVu` : pas assez de points pour
 * en dire quoi que ce soit ; `plat` : vu, et rien ne dépasse. Un coffre qui
 * affleure le doublage est plat lui aussi : « aucun coffre vu » ne veut jamais
 * dire « pas de coffre ».
 */
export type RaisonDuProfil =
  | 'nonVu'
  | 'plat'
  | 'place'
  | 'hauteur'
  | 'irregulier'
  | 'retombee'
  /*
    LES DOUTES : quelque chose avance, et rien ne dit que c'est un coffre. Un
    coffre naît AU HAUT de la baie. Ce qui descend devant elle est un rideau
    ou une cantonnière ; ce que le mur nu sépare d'elle, un climatiseur ou un
    meuble. Rien n'est posé, tout est compté.
  */
  | 'descend'
  | 'detache'
  | 'profond';

/** Ce qui avance sans être sûr : ni coffre au plan, ni bord de baie à en tirer. */
export const DOUTES: ReadonlySet<RaisonDuProfil> = new Set(['descend', 'detache', 'profond', 'irregulier']);

export const coffreDuProfil = (p: ProfilDessus): CoffreLu | null => lireLeProfil(p).coffre;

/** Ce qu'il faut de tranches vues pour dire « plat » plutôt que « pas vu ». */
const TRANCHES_VUES_MIN = 8;

export function lireLeProfil(p: ProfilDessus): { coffre: CoffreLu | null; raison: RaisonDuProfil | null } {
  const n = Math.min(p.ecarts.length, p.nombres.length);
  const ecart = (i: number) => (p.oriente === false ? Math.abs(p.ecarts[i]) : p.ecarts[i]);
  const mesure = (i: number) => (p.nombres[i] ?? 0) >= POINTS_MIN;
  const enSaillie = (i: number) => ecart(i) >= SAILLIE_MIN && ecart(i) <= SAILLIE_MAX;
  const saillant = (i: number) => mesure(i) && enSaillie(i);
  const suite = (i: number) => (p.nombres[i] ?? 0) >= POINTS_MIN_SUITE && enSaillie(i);
  /** Les points d'une bande de tranches : en saillie, en retrait du mur, à son nu. */
  const bande = (de: number, a: number) => {
    const b = { saillie: 0, retrait: 0, nu: 0 };
    for (let t = Math.max(0, de); t < Math.min(n, a); t++) {
      const k = p.nombres[t] ?? 0;
      if (enSaillie(t)) b.saillie += k;
      else if (ecart(t) <= -2) b.retrait += k;
      else b.nu += k;
    }
    return b;
  };
  /** La tranche qui commence au haut de la baie. */
  const haut = Math.round(-p.depuis / p.pas);

  let raison: RaisonDuProfil | null = null;
  let i = 0;
  while (i < n) {
    if (!saillant(i)) {
      i++;
      continue;
    }
    // La course de la saillie ; un trou d'une tranche ne la coupe pas.
    let fin = i;
    let k = i + 1;
    while (k < n) {
      if (suite(k)) {
        fin = k;
        k++;
      } else if (k + 1 < n && suite(k + 1)) {
        k++;
      } else break;
    }
    // Et vers le bas : ses premières tranches peuvent n'avoir que peu de points.
    let debut = i;
    while (debut > 0 && (suite(debut - 1) || (debut > 1 && suite(debut - 2)))) debut--;
    i = fin + 1;

    const bas = p.depuis + debut * p.pas;
    const hauteur = (fin - debut + 1) * p.pas;
    if (bas < BAS_MIN - 1e-9 || bas > BAS_MAX + 1e-9) {
      raison = 'place';
      continue;
    }
    if (hauteur < HAUTEUR_MIN - 1e-9 || hauteur > HAUTEUR_MAX + 1e-9) {
      raison = 'hauteur';
      continue;
    }

    // Une face régulière : la plupart des tranches tout près de la médiane.
    const vus: number[] = [];
    for (let t = debut; t <= fin; t++) if (suite(t)) vus.push(ecart(t));
    const saillie = mediane(vus);
    if (vus.filter((e) => Math.abs(e - saillie) <= 5).length < vus.length * 0.7) {
      raison = 'irregulier';
      continue;
    }

    // Le témoin : la même saillie le long du mur voisin, c'est une retombée.
    if (p.temoin && p.nombresTemoin) {
      let lus = 0;
      let saillants = 0;
      for (let t = debut; t <= fin; t++) {
        if ((p.nombresTemoin[t] ?? 0) < POINTS_MIN_TEMOIN) continue;
        lus++;
        const e = p.oriente === false ? Math.abs(p.temoin[t]) : p.temoin[t];
        if (e >= SAILLIE_MIN) saillants++;
      }
      if (lus >= 3 && saillants >= lus * 0.5) {
        raison = 'retombee';
        continue;
      }
    }

    // Il descend devant la baie : encore là, deux tranches sous son haut.
    const compte = (b: { saillie: number; retrait: number; nu: number }) => b.saillie + b.retrait + b.nu;
    let devant = bande(haut - 2, haut - 1);
    if (compte(devant) === 0) devant = bande(haut - 5, haut - 2);
    if (devant.saillie > compte(devant) * 0.6) {
      raison = 'descend';
      continue;
    }
    // Il ne touche pas la baie : plus d'une tranche de mur nu entre les deux,
    // ou six centimètres dont on ne sait rien.
    if (debut > haut + 1) {
      const entre = bande(haut, debut);
      const lus = compte(entre);
      if (lus > 0 ? entre.nu >= lus * 0.5 : bas >= 0.06) {
        raison = 'detache';
        continue;
      }
    }
    if (saillie > SAILLIE_SURE) {
      raison = 'profond';
      continue;
    }

    // Sous le coffre, jusqu'au haut de la baie : encore la baie, en retrait ?
    const dessous: number[] = [];
    for (let t = 0; t < debut; t++) {
      const v = p.depuis + (t + 0.5) * p.pas;
      if (v > 0 && mesure(t)) dessous.push(ecart(t));
    }
    const baieDessous =
      bas >= 0.08 && dessous.length >= 3 && dessous.filter((e) => e <= -2).length >= dessous.length * 0.7;

    return { coffre: { hauteur, saillie: saillie / 100, bas, baieDessous }, raison: null };
  }
  if (raison) return { coffre: null, raison };
  // Vu AU-DESSUS de la baie : la menuiserie, en dessous, ne dit rien du coffre.
  let lues = 0;
  for (let t = 0; t < n; t++) if (p.depuis + t * p.pas >= 0 && mesure(t)) lues++;
  return { coffre: null, raison: lues >= TRANCHES_VUES_MIN ? 'plat' : 'nonVu' };
}

const auCentimetre = (m: number) => Math.round(m * 100) / 100;

/**
 * LE COFFRE TROUVÉ SE POSE SUR SA BAIE — sa hauteur (`coffre`, la même que
 * celle qu'on déclare à la main : l'élévation, le dossier et le contrôle la
 * lisent déjà) et sa saillie (`coffreSaillie`, qui le dessine en volume).
 * Un coffre déjà déclaré garde sa hauteur. Si la baie avait été cadrée sous
 * un tablier, elle remonte jusque sous le coffre.
 *
 * `hauts` : les baies tranchées (`geometry/hautDeBaie`), et elles seules
 * comptent. `dessus` ne sert plus qu'aux relevés d'avant.
 */
export function avecCoffresDuLidar(
  segments: WallSeg[],
  dessus: Record<string, ProfilDessus> | undefined,
  hauts?: Record<string, HautDeBaie>,
): WallSeg[] {
  if (hauts) return segments.map((s) => (s.type === 'wall' || !hauts[s.id] ? s : avecSonHaut(s, hauts[s.id])));
  if (!dessus || !COFFRES_LUS.poser || !COFFRES_LUS.parLaBaie) return segments;
  return segments.map((s) => {
    if (s.type === 'wall') return s;
    const p = dessus[s.id];
    if (!p) return s;
    const c = coffreDuProfil(p);
    if (!c) return s;
    return poser(s, {
      hauteur: auCentimetre(c.hauteur),
      saillie: auCentimetre(c.saillie),
      remonte: c.baieDessous ? auCentimetre(c.bas) : 0,
    });
  });
}

const poser = (s: WallSeg, c: NonNullable<WallSeg['coffrePropose']>): WallSeg => ({
  ...s,
  height: s.height + c.remonte,
  yCenter: s.yCenter + c.remonte / 2,
  coffre: s.coffre ?? c.hauteur,
  coffreSaillie: c.saillie,
});

function avecSonHaut(s: WallSeg, h: HautDeBaie): WallSeg {
  const baie: WallSeg = { ...s, hautVu: h.etat };
  const c = h.coffre;
  // `hautVu` reste : il dit une baie vitrée d'une porte, il ne dessine rien.
  if (!c || !COFFRES_LUS.poser || !COFFRES_LUS.parLaBaie) return baie;
  // Le mur au-dessous de lui est encore la baie : un tablier l'avait rabotée.
  const remonte = h.preuves?.colle === 1 && c.bas >= 0.08 ? auCentimetre(c.bas) : 0;
  const mesure = { hauteur: auCentimetre(c.haut - c.bas), saillie: auCentimetre(c.avance), remonte };
  if (h.etat === 'coffre') return poser(baie, mesure);
  return h.raison === 'profond' && !s.coffre ? { ...baie, coffrePropose: mesure } : baie;
}

/** Les baies dont on attend encore la réponse. */
export const coffresADemander = (baies: readonly WallSeg[]): WallSeg[] =>
  baies.filter((o) => o.coffrePropose && !o.coffre && !o.coffreRefuse);

/** La baie, une fois la réponse donnée. */
export function repondreAuCoffre(o: WallSeg, oui: boolean): WallSeg {
  const { coffrePropose: p, ...baie } = o;
  if (!p) return o;
  return oui ? poser(baie, p) : { ...baie, coffreRefuse: true };
}
