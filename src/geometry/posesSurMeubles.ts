/**
 * UN PETIT OBJET POSÉ SUR UN MEUBLE — la lampe sur son chevet, la télé sur son
 * meuble, la corbeille de fruits sur la table.
 *
 * Demande du patron : composer son appartement « comme si c'était un jeu de
 * décoration ». Une lampe choisie au catalogue restait en l'air au milieu de la
 * pièce, à cinquante-cinq centimètres du sol ; glissée sur un chevet, elle
 * était repoussée à côté.
 *
 * PERSONNE NE LE DÉCLARE, comme pour les chaises d'une table (voir `tablee`) :
 * un objet est posé sur un meuble si son dessous touche le plateau. Rien de
 * plus à enregistrer ; un plan d'hier se relit comme un plan d'aujourd'hui.
 *
 * LE PLATEAU SE LIT SUR LE MEUBLE TEL QU'IL SE DESSINE (`reliefDe`) : une table
 * ronde, un bureau d'angle, une coiffeuse sous son miroir ont leur vraie place
 * et leur vraie hauteur, et un meuble neuf au catalogue n'a rien à déclarer.
 */
import type { ObjectData } from 'react-native-room-scan';
import { estUnCaisson } from './caisson';
import { catalogItem } from './catalogue';
import type { Pt } from './floorplan';
import { modeleVu } from './furniture';
import { modeleDe, PAR_SOMMET, type ModeleLocal } from './modeles3d';
import { seGenent } from './niche';

/** Ce qui se pose sur un meuble, et ceux qui l'attendent, le meilleur d'abord. `dos` : contre le fond du meuble. */
interface Posable {
  chez: RegExp[];
  dos?: boolean;
  /** Il se fixe aussi au mur : le dos contre lui, à une hauteur choisie, il y reste. */
  auMur?: boolean;
  /** Ailleurs que chez eux, il n'a rien à faire : le sol vaut mieux que la table du repas. */
  chezEuxSeuls?: boolean;
  /** Il va aussi sur un lit, un canapé, un fauteuil : ce qui est mou porte ce qui est mou. */
  mou?: boolean;
  /** Ses tailles pour ce meuble, la meilleure d'abord : la table mise a autant de couverts que la table en tient. */
  tailles?: (m: ObjectData) => Pick<ObjectData, 'width' | 'depth' | 'height'>[];
}
const TABLE_A_MANGER = /^(table(Repas|Pliante|Ronde|Ovale|Extensible|Treteaux|Croisee|Metal|Cannelee|Marbre|Haute)|ilotRepas)/;
const TABLE_BASSE = /^(tableBasse|tablesGigognes)/;
const PLAN_DE_TRAVAIL = /^(meubleBas|meubleAngle|ilot)/;
/** Le plan de travail passe aussi au-dessus d'eux. */
const SOUS_PLAN = /^(fourBas|lv|frigoBas|caveVin|evier)/;
const BUFFET = /^(buffet|commode|console|casiers2)/;
const CHEVET = /^(chevet|boutCanape)/;
const BUREAU = /^(bureau|secretaire)/;
const MEUBLE_TV = /^meubleTv/;
const LIT = /^lit(?!Bebe|Superpose|Mezzanine|Escamotable)/;
const CANAPE = /^(canape(?!Lit)|convertible$|meridienne)/;
const FAUTEUIL = /^fauteuil(?!Bureau|Jeu|Suspendu)/;
const taille = (width: number, depth: number, height: number) => ({ width, depth, height });
const POSABLES: Record<string, Posable> = {
  lampeChevet: { chez: [CHEVET, /^commode/, BUFFET] },
  lampeBureau: { chez: [BUREAU, CHEVET, BUFFET], dos: true },
  ecran: { chez: [BUREAU], dos: true },
  ordinateur: { chez: [BUREAU, TABLE_A_MANGER, TABLE_BASSE] },
  imprimante: { chez: [BUREAU, /^(caisson|casiers2|commode|buffet)/], dos: true },
  microOndes: { chez: [PLAN_DE_TRAVAIL, SOUS_PLAN, /^desserte/, BUFFET], dos: true, auMur: true },
  machineCafe: { chez: [PLAN_DE_TRAVAIL, SOUS_PLAN, /^desserte/, BUFFET], dos: true },
  bouilloire: { chez: [PLAN_DE_TRAVAIL, SOUS_PLAN, /^desserte/, BUFFET], dos: true },
  grillePain: { chez: [PLAN_DE_TRAVAIL, SOUS_PLAN, /^desserte/, BUFFET], dos: true },
  // Au fond : au milieu, la télé ne laissait pas dix centimètres à sa barre de son.
  tvPied: { chez: [MEUBLE_TV, BUFFET], dos: true },
  barreDeSon: { chez: [MEUBLE_TV, BUFFET], auMur: true, chezEuxSeuls: true },
  enceinte: { chez: [/^(buffet|commode|casiers)/, MEUBLE_TV, BUREAU, BUFFET], dos: true },
  vaseFleurs: { chez: [TABLE_A_MANGER, BUFFET, TABLE_BASSE] },
  petitePlante: { chez: [BUFFET, MEUBLE_TV, BUREAU, TABLE_BASSE, CHEVET] },
  corbeilleFruits: { chez: [TABLE_A_MANGER, PLAN_DE_TRAVAIL, SOUS_PLAN] },
  livresPoses: { chez: [TABLE_BASSE, CHEVET, BUFFET, BUREAU] },
  bougies: { chez: [TABLE_BASSE, BUFFET, TABLE_A_MANGER, /^lavabo|Vasque$/] },
  cadrePose: { chez: [BUFFET, CHEVET, BUREAU], dos: true },
  serviettes: { chez: [/Vasque$|^lavabo/, /^(ll|sl)$/, /^commode/] },
  coussins: { chez: [CANAPE, LIT, FAUTEUIL, /^(banc|banquette)/], dos: true, mou: true, tailles: (m) => (m.width < 1.1 ? [taille(0.44, 0.22, 0.4)] : [taille(0.78, 0.24, 0.4), taille(0.44, 0.22, 0.4)]) },
  plaid: {
    chez: [LIT, CANAPE, FAUTEUIL], mou: true,
    tailles: (m) => [taille(/^bed$/i.test(m.category) ? 0.62 : 0.46, 0.36, 0.08), taille(0.36, 0.3, 0.08)],
  },
  panierTresse: { chez: [BUFFET, /^(biblio|etagere(?!Angle)|casiers|colonne|meubleTv)/, /^(chevet|commode)/, /^(ll|sl)$/] },
  boiteRangement: { chez: [/^(biblio|etagere|casiers|armoire|dressing|colonne)/, BUFFET, BUREAU, MEUBLE_TV] },
  vaisselle: {
    chez: [TABLE_A_MANGER, /^ilot/, TABLE_BASSE],
    // Un couvert de chaque côté par soixante centimètres, sans toucher les bouts ; sur une table ronde, deux ou quatre.
    tailles: (m) => [2.26, 1.66, 1.06, 0.46].filter((w) => w <= m.width - (/ronde|cannelee|marbre/i.test(m.modele ?? '') ? 0.34 : 0.12)).flatMap((w) => [taille(w, 0.72, 0.13), taille(w, 0.4, 0.13)]),
  },
};

/** L'article se pose sur un meuble : touché ou glissé dessus, il y va. */
export const sePose = (modele: string | undefined): boolean => !!modele && Object.hasOwn(POSABLES, modele);
/** Une barre de son, un micro-ondes se fixent aussi au mur. Une télé sur pied, jamais : elle a des pieds. */
export const seFixeAussi = (modele: string | undefined): boolean => !!POSABLES[modele ?? '']?.auMur;

/** Ce qui peut se TROUVER posé : les articles d'au-dessus, une télé relevée sur son meuble, une plante qu'on a mise en hauteur. */
const TROUVE = /^(television|lampe|plante|vase|objet|imprimante)$/i;
/** Le micro-ondes d'un relevé : RoomPlan n'y voit qu'un four. Un vrai four est plus haut. */
const MICRO_ONDES = 0.45;
export const microOndesReleve = (o: ObjectData): boolean => /^oven$/i.test(o.category) && !o.modele && o.height <= MICRO_ONDES;
const estPosable = (o: ObjectData): boolean => sePose(o.modele) || TROUVE.test(o.category) || microOndesReleve(o);

/** Ce qui porte. Ni un lit, ni un siège, ni des plaques de cuisson ; un relevé aussi. */
const PORTE = /^(table|desk|storage|cabinet|sink|refrigerator|dishwasher|washer(\/?dryer)?|dryer|oven|desserte|piano|etabli|fireplace)$/i;
export const peutPorter = (o: ObjectData): boolean =>
  PORTE.test(o.category) && !sePose(o.modele) && !estUnCaisson(o) && !/^(hotte|douche|fourEtPlaque)/.test(o.modele ?? '');

/** Ce meuble porte-t-il CET objet ? Un lit, un canapé ne portent qu'un coussin, un plaid. */
const MOELLEUX = /^(bed|sofa|chair)$/i;
const leMou = (o: ObjectData): boolean => !!POSABLES[o.modele ?? '']?.mou;
const porteCeci = (p: ObjectData, o: ObjectData): boolean => peutPorter(p) || (leMou(o) && MOELLEUX.test(p.category) && !estUnCaisson(p));
/** Une couette, une assise ne sont pas un plateau : elles cèdent (m). */
const CEDE = 0.045;

/** Les feux et la cuve : ce qui est à leur aplomb, sur le plan de travail, est à eux. */
const FEUX_OU_EAU = /^(stove|cooktop|sink)$/i;
/** Jusqu'où leur aplomb monte (m) : un plan de travail les dépasse, ou l'inverse, d'un rien. */
const APLOMB = 0.25;

/** Plus haut, on ne voit plus ce qu'on y pose ; plus bas, c'est un socle (m, depuis le sol). */
const HAUT = 1.75;
const BAS = 0.2;
/** Le maillage du relief (m). */
const PAS = 0.02;
/** Le plateau est plat à ceci près : un chanfrein, pas une marche. */
const PLAT = 0.008;
/** L'écart admis entre un objet et le plateau qui le porte : un relevé ne tombe pas juste, un micro-ondes d'hier attendait à un mètre. */
const JEU = 0.06;
const JEU_DU_CATALOGUE = 0.12;
/** La part de son emprise qui touche le plateau : une lampe, une télé tiennent sur leur pied. */
const CONTACT = 0.7;

const capDe = (o: ObjectData) => Math.atan2(o.transform[2], o.transform[0]);
const centreDe = (o: ObjectData): Pt => ({ x: o.transform[12], z: o.transform[14] });
const dessousDe = (o: ObjectData) => o.transform[13] - o.height / 2;

/** L'objet à cette place, ce cap, ce dessous. */
function poser(o: ObjectData, c: Pt, cap: number, dessous: number, roomId = o.roomId): ObjectData {
  const t = [...o.transform];
  [t[0], t[2], t[8], t[10]] = [Math.cos(cap), Math.sin(cap), -Math.sin(cap), Math.cos(cap)];
  [t[12], t[13], t[14]] = [c.x, dessous + o.height / 2, c.z];
  return { ...o, transform: t, roomId };
}

/** Un point du plan dans le repère d'un meuble, et retour. */
function repere(p: ObjectData) {
  const [c, s, { x, z }] = [Math.cos(capDe(p)), Math.sin(capDe(p)), centreDe(p)];
  return {
    chezLui: (q: Pt): Pt => ({ x: (q.x - x) * c + (q.z - z) * s, z: (q.z - z) * c - (q.x - x) * s }),
    auPlan: (q: Pt): Pt => ({ x: x + q.x * c - q.z * s, z: z + q.x * s + q.z * c }),
  };
}

// ------------------------------------------------------------ le relief d'un meuble

/** Le plus haut point de la matière, vu du ciel, case par case. */
interface Relief {
  x0: number;
  z0: number;
  nx: number;
  nz: number;
  h: Float32Array;
}
const RELIEFS = new WeakMap<ModeleLocal, Relief>();

function relever(m: ModeleLocal, W: number, D: number): Relief {
  const [nx, nz] = [Math.ceil(W / PAS) + 2, Math.ceil(D / PAS) + 2];
  const r: Relief = { x0: -(nx * PAS) / 2, z0: -(nz * PAS) / 2, nx, nz, h: new Float32Array(nx * nz).fill(-Infinity) };
  // Les livres et la plante d'une étagère garnie : rien ne se pose sur eux, si plats qu'ils tombent.
  let garni = false;
  const marquer = (x: number, y0: number, z: number) => {
    const [i, j] = [Math.floor((x - r.x0) / PAS), Math.floor((z - r.z0) / PAS)];
    const y = garni && (i + j) % 2 ? y0 + 2 * PLAT : y0;
    if (i >= 0 && j >= 0 && i < nx && j < nz && y > r.h[j * nx + i]) r.h[j * nx + i] = y;
  };
  for (const { v, i, mat } of m.groupes) {
    if (mat === 'ombre') continue;
    garni = mat === 'feuillage' || mat === 'papier';
    for (let k = 0; k + 2 < i.length; k += 3) {
      const s = [0, 1, 2].map((n) => i[k + n] * PAR_SOMMET);
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = s.flatMap((n) => [v[n], v[n + 1], v[n + 2]]);
      // Ses arêtes d'abord : un miroir debout ne couvre aucune case, et il est là quand même.
      for (const [x0, y0, z0, x1, y1, z1] of [[ax, ay, az, bx, by, bz], [bx, by, bz, cx, cy, cz], [cx, cy, cz, ax, ay, az]]) {
        const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / PAS) + 1;
        for (let e = 0; e <= n; e++) marquer(x0 + ((x1 - x0) * e) / n, y0 + ((y1 - y0) * e) / n, z0 + ((z1 - z0) * e) / n);
      }
      const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(det) < 1e-9) continue;
      const [i0, i1] = [Math.floor((Math.min(ax, bx, cx) - r.x0) / PAS), Math.floor((Math.max(ax, bx, cx) - r.x0) / PAS)];
      const [j0, j1] = [Math.floor((Math.min(az, bz, cz) - r.z0) / PAS), Math.floor((Math.max(az, bz, cz) - r.z0) / PAS)];
      for (let j = j0; j <= j1; j++) {
        for (let q = i0; q <= i1; q++) {
          const [x, z] = [r.x0 + (q + 0.5) * PAS, r.z0 + (j + 0.5) * PAS];
          const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det;
          const l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
          if (l1 >= 0 && l2 >= 0 && l1 + l2 <= 1) marquer(x, l1 * ay + l2 * by + (1 - l1 - l2) * cy, z);
        }
      }
    }
  }
  return r;
}

/** Le relief de ce meuble, compté de son dessous. Gardé avec son modèle : il ne se lit qu'une fois. */
function reliefDe(p: ObjectData, sol: number): Relief {
  const m = modeleDe({
    id: p.id, category: p.category, modele: modeleVu(p), width: p.width, depth: p.depth, height: p.height,
    cx: 0, cz: 0, yaw: 0, yb: Math.max(0, dessousDe(p) - sol), attributes: p.attributes,
  });
  let r = RELIEFS.get(m);
  if (!r) RELIEFS.set(m, (r = relever(m, p.width, p.depth)));
  return r;
}

const hauteurEn = (r: Relief, x: number, z: number): number => {
  const [i, j] = [Math.floor((x - r.x0) / PAS), Math.floor((z - r.z0) / PAS)];
  return i >= 0 && j >= 0 && i < r.nx && j < r.nz ? r.h[j * r.nx + i] : -Infinity;
};

/**
 * LE PLATEAU SOUS CETTE EMPRISE, compté du dessous du meuble. `null` : il n'y
 * en a pas — le pied déborde, le dessus n'est pas plat, ou le meuble monte à
 * travers l'objet (le miroir d'une coiffeuse, le robinet d'un évier).
 */
function plateauSous(r: Relief, x: number, z: number, cap: number, w: number, d: number, contact: number, rienAuDessus = true, plat = PLAT): number | null {
  const [c, s] = [Math.cos(cap), Math.sin(cap)];
  const [nu, nv] = [Math.max(2, Math.ceil(w / PAS)), Math.max(2, Math.ceil(d / PAS))];
  let [bas, haut, partout] = [Infinity, -Infinity, -Infinity];
  for (let a = 0; a <= nu; a++) {
    for (let b = 0; b <= nv; b++) {
      const [ru, rv] = [(2 * a) / nu - 1, (2 * b) / nv - 1];
      const [u, v] = [(ru * w) / 2, (rv * d) / 2];
      const touche = Math.abs(ru) <= contact + 1e-6 && Math.abs(rv) <= contact + 1e-6;
      if (!touche && !rienAuDessus) continue;
      const h = hauteurEn(r, x + u * c - v * s, z + u * s + v * c);
      if (touche) {
        bas = Math.min(bas, h);
        haut = Math.max(haut, h);
        if (haut - bas > plat) return null;
      }
      partout = Math.max(partout, h);
    }
  }
  return bas > -Infinity && haut > -Infinity && partout <= haut + plat ? haut : null;
}

/** Un bord plus haut de chaque côté : c'est le fond d'une cuve. */
const dansUneCuve = (r: Relief, x: number, z: number, h: number): boolean =>
  [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => {
    for (let d = PAS; d < Math.max(r.nx, r.nz) * PAS; d += PAS) if (hauteurEn(r, x + a * d, z + b * d) > h + 0.03) return true;
    return false;
  });

// ------------------------------------------------------------ qui porte qui

/** Le meuble sur lequel il est posé : son dessous touche le plateau. */
export function porteurDe(o: ObjectData, objets: readonly ObjectData[], sol: number, auDessus = JEU_DU_CATALOGUE): ObjectData | null {
  if (!estPosable(o) || dessousDe(o) - sol < BAS - JEU) return null;
  let mieux: { p: ObjectData; ecart: number } | null = null;
  const c = centreDe(o);
  for (const p of objets) {
    if (p.id === o.id || !porteCeci(p, o)) continue;
    const q = repere(p).chezLui(c);
    if (Math.abs(q.x) > p.width / 2 || Math.abs(q.z) > p.depth / 2) continue;
    const dessous = dessousDe(o) - dessousDe(p);
    if (dessous < 0.01 || dessous > p.height + auDessus) continue;
    const mou = leMou(o) && !peutPorter(p);
    const h = plateauSous(reliefDe(p, sol), q.x, q.z, capDe(o) - capDe(p), Math.min(o.width, 0.06), Math.min(o.depth, 0.04), 1, false, mou ? CEDE : PLAT);
    if (h === null) continue;
    const ecart = Math.abs(dessous - h);
    if (ecart <= (sePose(o.modele) && dessous > h ? auDessus + (mou ? CEDE : 0) : JEU) && (!mieux || ecart < mieux.ecart)) mieux = { p, ecart };
  }
  return mieux?.p ?? null;
}

/**
 * À LA HAUTEUR DU PLATEAU, PAS À CELLE DU CATALOGUE. Un micro-ondes y attend à un
 * mètre, une télé sur pied à quarante-cinq centimètres : sur un plan de travail à
 * quatre-vingt-dix, sur un meuble bas à quarante, ils restaient en l'air, sans
 * ombre. Seule la hauteur du catalogue, au millimètre, est reprise : celle qu'on
 * a réglée, ou mesurée, est à la personne. Rend `objets` tel quel si tout touche.
 */
export function aHauteurDuPlateau<T extends readonly ObjectData[]>(objets: T, solDe: (o: ObjectData) => number): T {
  let change = false;
  const out = objets.map((o) => {
    const base = sePose(o.modele) ? catalogItem(o.modele!)?.base : undefined;
    if (base === undefined || !Array.isArray(o.transform)) return o;
    const sol = solDe(o);
    if (Math.abs(dessousDe(o) - sol - base) > 1e-3) return o;
    const p = porteurDe(o, objets, sol, 0.25);
    if (!p) return o;
    const q = repere(p).chezLui(centreDe(o));
    const h = plateauSous(reliefDe(p, sol), q.x, q.z, capDe(o) - capDe(p), Math.min(o.width, 0.06), Math.min(o.depth, 0.04), 1, false)!;
    const dessous = dessousDe(p) + h;
    if (Math.abs(dessous - dessousDe(o)) < 1e-3) return o;
    change = true;
    return poser(o, centreDe(o), capDe(o), dessous);
  });
  return change ? (out as unknown as T) : objets;
}

/** Qui porte qui : l'objet posé, et son meuble. Le dessin montre l'objet par-dessus. */
export function porteurs(objets: readonly ObjectData[], sol: number): Map<string, string> {
  const out = new Map<string, string>();
  for (const o of objets) {
    const p = porteurDe(o, objets, sol);
    if (p) out.set(o.id, p.id);
  }
  return out;
}

/** Ce qui est posé sur ce meuble. */
export const posesSur = (p: ObjectData, objets: readonly ObjectData[], sol: number): ObjectData[] =>
  peutPorter(p) || MOELLEUX.test(p.category) ? objets.filter((o) => o.id !== p.id && estPosable(o) && porteCeci(p, o) && porteurDe(o, objets, sol)?.id === p.id) : [];

/**
 * SA PLACE SUR CE MEUBLE, au plus près du point demandé : entière sur le
 * plateau, sans traverser ce qui s'y trouve déjà ni ce qui pend au-dessus. Trop
 * grand pour lui, l'objet se centre et dépasse un peu, jamais du côté du mur.
 * `null` : il n'y a pas la place. `plusHaut` : le plateau le plus haut admis, du sol ;
 * ce qui est déjà là-haut y reste.
 */
export function placeSur(p: ObjectData, o: ObjectData, vers: Pt, cap: number, objets: readonly ObjectData[], sol: number, plusHaut = HAUT): ObjectData | null {
  if (!porteCeci(p, o) || p.id === o.id) return null;
  const plat = peutPorter(p) ? PLAT : CEDE;
  const pied = dessousDe(p);
  if (pied + p.height - sol < BAS) return null;
  const r = reliefDe(p, sol);
  const { chezLui, auPlan } = repere(p);
  const tour = cap - capDe(p);
  const [c, s] = [Math.abs(Math.cos(tour)), Math.abs(Math.sin(tour))];
  const [ex, ez] = [(o.width * c + o.depth * s) / 2, (o.width * s + o.depth * c) / 2];
  const [W, D] = [p.width / 2, p.depth / 2];
  // Ce qui dépasse, et de combien on l'accepte.
  if (ex > W * 1.5 || ez > D * 1.3) return null;
  const contact = Math.min(CONTACT, (0.94 * W) / ex, (0.94 * D) / ez, ez > D ? (1.9 * D) / ez - 1 : 1);
  const libreX = Math.max(0, W - ex);
  const [z0, z1] = ez > D ? [D - ez, D - ez] : [ez - D, D - ez];
  const auMoins = BAS - Math.max(0, pied - sol);
  const portee = Math.hypot(p.width, p.depth, o.width, o.depth);
  const la = centreDe(p);
  // Une chaise rangée sous la table n'empêche rien ; ce qui est au ras du sol non plus.
  const autour = objets.filter(
    (x) => x.id !== p.id && x.id !== o.id && !/^(chair|tapis)$/.test(x.category) && dessousDe(x) + x.height > pied + BAS &&
      Math.hypot(x.transform[12] - la.x, x.transform[14] - la.z) < portee + Math.hypot(x.width, x.depth) / 2,
  // Les plaques affleurent : sans leur aplomb, le vase se posait sur les feux.
  ).map((x) => (FEUX_OU_EAU.test(x.category) ? { ...x, height: x.height + APLOMB, transform: x.transform.map((v, i) => (i === 13 ? v + APLOMB / 2 : v)) } : x));
  const essayer = (q: Pt): ObjectData | null => {
    const h = plateauSous(r, q.x, q.z, tour, o.width, o.depth, contact, true, plat);
    if (h === null || h < auMoins || pied + h - sol > plusHaut) return null;
    // Autour de la cuve, jamais dedans.
    if (/^sink$/i.test(p.category) && dansUneCuve(r, q.x, q.z, h)) return null;
    const pose = poser(o, auPlan(q), cap, pied + h, p.roomId);
    return autour.some((x) => seGenent(pose, x)) ? null : pose;
  };
  const q0 = chezLui(vers);
  const dans = (x: number, z: number): Pt => ({ x: Math.max(-libreX, Math.min(libreX, x)), z: Math.max(z0, Math.min(z1, z)) });
  const depart = dans(q0.x, q0.z);
  const pile = essayer(depart);
  if (pile) return pile;
  // De proche en proche, en carrés : le premier qui va, sur le carré qui le trouve, est le plus près.
  const maille = 0.03;
  const tours = Math.ceil(Math.max(W, D) * 2 / maille);
  for (let n = 1; n <= tours; n++) {
    let mieux: { pose: ObjectData; d: number } | null = null;
    for (let a = -n; a <= n; a++) {
      for (let b = -n; b <= n; b += Math.abs(a) === n ? 1 : 2 * n) {
        const [x, z] = [depart.x + a * maille, depart.z + b * maille];
        // Le dernier pas s'arrête au bord, sans le manquer.
        if (Math.abs(x) > libreX + maille || z < z0 - maille || z > z1 + maille) continue;
        const q = dans(x, z);
        const d = Math.hypot(q.x - depart.x, q.z - depart.z);
        if (mieux && d >= mieux.d) continue;
        const pose = essayer(q);
        if (pose) mieux = { pose, d };
      }
    }
    if (mieux) return mieux.pose;
  }
  return null;
}

/** À combien du bord le doigt est encore « au-dessus » (m). */
const AIMANT = 0.06;

/** Les meubles sous ce point, le plus haut d'abord ; celui qui le porte déjà passe devant. */
function sousLePoint(o: ObjectData, p: Pt, objets: readonly ObjectData[], dejaSur?: string): ObjectData[] {
  return objets
    .filter((m) => {
      if (!porteCeci(m, o)) return false;
      const q = repere(m).chezLui(p);
      return Math.abs(q.x) <= m.width / 2 + AIMANT && Math.abs(q.z) <= m.depth / 2 + AIMANT;
    })
    .sort((a, b) => Number(b.id === dejaSur) - Number(a.id === dejaSur) || dessousDe(b) + b.height - dessousDe(a) - a.height);
}

/**
 * LÂCHÉ OU GLISSÉ À CE POINT : posé sur le meuble qui s'y trouve, à sa hauteur.
 * Venu du sol, il prend le sens du meuble ; venu d'un autre meuble, il garde le
 * sien par rapport à lui. Sorti d'un meuble, il descend au sol. `null` : ce
 * n'est pas un objet qui se pose, ou rien n'y change sa hauteur.
 *
 * `leLongDuMur` : où il serait, fixé au mur qu'il a dans le dos, ou `null` s'il n'y
 * tient pas. Ce qu'on y a accroché soi-même y reste tant qu'on le glisse le long.
 */
export function auPointSurUnMeuble(
  o: ObjectData,
  p: Pt,
  objets: readonly ObjectData[],
  sol: number,
  leLongDuMur: (o: ObjectData, p: Pt) => ObjectData | null = () => null,
  /** Il arrive du catalogue : il prend la taille qui va à ce meuble. */
  neuf = false,
): { objet: ObjectData; sur: ObjectData | null; auMur?: boolean; plein?: ObjectData } | null {
  const avant = porteurDe(o, objets, sol);
  if (!sePose(o.modele) && !avant) return null;
  if (!avant && seFixeAussi(o.modele) && dessousDe(o) - sol > JEU) {
    const la = leLongDuMur(o, p);
    if (la) return { objet: la, sur: null, auMur: true };
  }
  const dessous = sousLePoint(o, p, objets, avant?.id);
  for (const m of dessous) {
    const cap = avant?.id === m.id ? capDe(o) : avant ? capDe(m) + capDe(o) - capDe(avant) : capDe(m);
    const pose = (neuf ? sesTailles(o, m) : [o]).reduce<ObjectData | null>((la, x) => la ?? placeSur(m, x, p, cap, objets, sol, avant?.id === m.id ? Infinity : HAUT), null);
    if (pose) return { objet: pose, sur: m };
  }
  /*
    L'ÉTAGÈRE MURALE N'A PAS SA PLACE (elle est garnie, ou trop haute) : lâché dessus,
    il passait au travers et finissait par terre, juste dessous. Vu du dessus, le plan
    le montrait pourtant sur l'étagère. Il reste sur le meuble d'où il vient, et `plein`
    dit laquelle n'en voulait pas. Un meuble posé au sol, lui, le repousse à côté : ça se voit.
  */
  const plein = avant && dessous.find((m) => m.id !== avant.id && dessousDe(m) - sol > BAS && !porteurDe(m, objets, sol));
  if (plein) return { objet: o, sur: avant, plein };
  return Math.abs(dessousDe(o) - sol) < 1e-4 ? null : { objet: poser(o, centreDe(o), capDe(o), sol), sur: null };
}

/** Son rang parmi les meubles qui attendent cet objet : 0 pour le meilleur, -1 pour les autres. */
function rangDe(quoi: Posable, m: ObjectData): number {
  const vu = modeleVu(m) ?? '';
  const k = quoi.chez.findIndex((r) => r.test(vu));
  if (k >= 0) return k;
  // Un relevé sans nom de modèle : sa hauteur et sa nature disent ce qu'il est.
  if (!vu && /^(table|desk)$/i.test(m.category)) return quoi.chez.findIndex((r) => r === (m.height < 0.55 ? TABLE_BASSE : TABLE_A_MANGER) || r === BUREAU);
  if (!vu && MOELLEUX.test(m.category)) return quoi.chez.findIndex((r) => r === (/^bed$/i.test(m.category) ? LIT : /^sofa$/i.test(m.category) ? CANAPE : FAUTEUIL));
  if (!vu && /^storage$/i.test(m.category)) return quoi.chez.findIndex((r) => r === BUFFET || r === PLAN_DE_TRAVAIL);
  return -1;
}

/** Ce meuble attend-il cet objet : une lampe, un chevet ? */
export const lAttend = (m: ObjectData, o: ObjectData): boolean => {
  const quoi = POSABLES[o.modele ?? ''];
  return !!quoi && porteCeci(m, o) && rangDe(quoi, m) >= 0;
};

/** Cette pièce a-t-elle un meuble qui attend cet article ? Le rang du meilleur, `Infinity` s'il n'y en a pas. */
export function attenduIci(modele: string, duLieu: readonly ObjectData[]): number {
  const quoi = POSABLES[modele];
  const rangs = quoi ? duLieu.filter((m) => peutPorter(m) || (quoi.mou && MOELLEUX.test(m.category))).map((m) => rangDe(quoi, m)).filter((k) => k >= 0) : [];
  return Math.min(Infinity, ...rangs);
}

/** Cet objet aux tailles que ce meuble appelle, la meilleure d'abord. */
const sesTailles = (o: ObjectData, m: ObjectData): ObjectData[] => {
  const t = POSABLES[o.modele ?? '']?.tailles?.(m) ?? [];
  return t.length > 0 ? t.map((x) => ({ ...o, ...x })) : [o];
};

/** Où il se met de lui-même sur ce meuble : au milieu, ou contre le fond pour ce qui a un dos ; un plaid, au pied du lit. */
export const saPlaceSur = (m: ObjectData, o: ObjectData): Pt =>
  o.modele === 'plaid' && !peutPorter(m)
    ? repere(m).auPlan(/^bed$/i.test(m.category) ? { x: 0, z: -m.depth / 2 + o.depth / 2 + 0.2 } : { x: -m.width / 2 + o.width, z: 0 })
    : repere(m).auPlan({ x: 0, z: POSABLES[o.modele ?? '']?.dos ? m.depth / 2 - o.depth / 2 - 0.03 : 0 });

/**
 * TOUCHÉ AU CATALOGUE, SANS VISER : le meuble de la pièce qui l'attend. La
 * lampe va au chevet qui n'en a pas, la machine à café au plan de travail, les
 * fruits à la table. À défaut, le premier meuble qui a la place. `vu` : ce qu'on a
 * sous les yeux passe devant ; le vase partait sur une table hors de l'écran.
 */
export function surLeMeubleQuiLAttend(o: ObjectData, pres: Pt, duLieu: readonly ObjectData[], sol: number, vu: (m: ObjectData) => boolean = () => true): { objet: ObjectData; sur: ObjectData } | null {
  const quoi = POSABLES[o.modele ?? ''];
  if (!quoi) return null;
  const choix = duLieu
    .filter((m) => porteCeci(m, o) && (!quoi.chezEuxSeuls || rangDe(quoi, m) >= 0))
    .map((m) => {
      const k = rangDe(quoi, m);
      const la = posesSur(m, duLieu, sol);
      return { m, cache: Number(!vu(m)), k: k < 0 ? quoi.chez.length : k, pareils: la.filter((x) => x.modele === o.modele).length, loin: Math.hypot(m.transform[12] - pres.x, m.transform[14] - pres.z) };
    })
    .sort((a, b) => a.cache - b.cache || a.k - b.k || a.pareils - b.pareils || a.loin - b.loin);
  for (const { m } of choix) {
    for (const x of sesTailles(o, m)) {
      const place = placeSur(m, x, saPlaceSur(m, x), capDe(m), duLieu, sol);
      if (place) return { objet: place, sur: m };
    }
  }
  return null;
}

// ------------------------------------------------------------ sa copie

/**
 * LES MEUBLES LIBRES QUI ATTENDENT CET OBJET : l'autre chevet pour la copie d'une
 * lampe. Libres : rien de pareil n'y est posé. Le meilleur d'abord, puis le plus
 * près. Face au mur et sur le plan, la même règle.
 */
export function quiAttendentSaCopie(o: ObjectData, parmi: readonly ObjectData[], objets: readonly ObjectData[], sol: number): ObjectData[] {
  const quoi = POSABLES[o.modele ?? ''];
  if (!quoi) return [];
  const loin = (m: ObjectData) => Math.hypot(m.transform[12] - o.transform[12], m.transform[14] - o.transform[14]);
  return parmi
    .filter((m) => m.id !== o.id && lAttend(m, o) && !posesSur(m, objets, sol).some((x) => x.modele === o.modele))
    .sort((a, b) => rangDe(quoi, a) - rangDe(quoi, b) || loin(a) - loin(b));
}

/** De combien la copie s'écarte de ce qu'elle copie (m). */
const A_COTE = 0.04;

/**
 * LA COPIE D'UN OBJET POSÉ, sur le plan : au meuble libre qui l'attend ; sinon juste
 * à côté, sur le même meuble, ou par terre. Jamais en l'air, jamais sur un autre.
 * `vu` : ce qu'on a sous les yeux. Copiée hors de l'écran, on la croirait perdue.
 * `null` : la pièce n'a plus de place pour elle.
 */
export function copieDUnObjetPose(
  o: ObjectData,
  copie: ObjectData,
  duLieu: readonly ObjectData[],
  sol: number,
  tient: (o: ObjectData) => boolean,
  vu: (o: ObjectData) => boolean = () => true,
): ObjectData | null {
  const sous = porteurDe(o, duLieu, sol);
  const surLui = (m: ObjectData) => placeSur(m, copie, saPlaceSur(m, copie), capDe(m), duLieu, sol);
  const lAutre = quiAttendentSaCopie(o, duLieu.filter((m) => m.id !== sous?.id && vu(m)), duLieu, sol);
  for (const m of lAutre) {
    const la = surLui(m);
    if (la) return la;
  }
  const [cap, c, pas] = [capDe(o), centreDe(o), o.width + A_COTE];
  const a = (sens: 1 | -1): Pt => ({ x: c.x + sens * Math.cos(cap) * pas, z: c.z + sens * Math.sin(cap) * pas });
  const loin = (m: ObjectData) => Math.hypot(m.transform[12] - c.x, m.transform[14] - c.z);
  // À droite ; à gauche si elle y est plus près, ou si la droite est hors de l'écran.
  const duCote = (place: (p: Pt) => ObjectData | null) => (): ObjectData | null => {
    const [d, g] = ([1, -1] as const).map((sens) => place(a(sens)));
    if (!d || !g) return d ?? g;
    return vu(d) !== vu(g) ? (vu(d) ? d : g) : loin(g) < loin(d) - 0.01 ? g : d;
  };
  const essais = [
    duCote((p) => sous && placeSur(sous, copie, p, cap, duLieu, sol, Infinity)),
    duCote((p) => parTerre(copie, p, cap, o.roomId, duLieu, sol, tient)),
    () => surLeMeubleQuiLAttend(copie, c, duLieu, sol, vu)?.objet ?? null,
  ];
  let cachee: ObjectData | null = null;
  for (const essai of essais) {
    const la = essai();
    if (la && vu(la)) return la;
    cachee ??= la;
  }
  return cachee;
}

/** Ce qu'il porte, et ce qui est posé dessus encore. */
export function toutCeQuIlPorte(p: ObjectData, objets: readonly ObjectData[], sol: number): ObjectData[] {
  return posesSur(p, objets, sol).flatMap((o) => [o, ...toutCeQuIlPorte(o, objets, sol)]);
}

/**
 * LA COPIE D'UN MEUBLE GARNI : ce qu'il porte, à la même place sur elle. Un
 * objet qui s'y heurterait à un voisin se pousse, s'il a la place.
 */
export function copiesDeCeQuIlPorte(
  de: ObjectData,
  a: ObjectData,
  objets: readonly ObjectData[],
  sol: number,
  numero: () => string,
): ObjectData[] {
  const neufs: ObjectData[] = [];
  const copier = (p: ObjectData, q: ObjectData) => {
    for (const o of posesSur(p, objets, sol)) {
      const autour = [...objets, ...neufs];
      const la = { ...suivreSonMeuble(o, p, q, autour, sol), id: numero() };
      const place = autour.some((x) => x.id !== q.id && seGenent(la, x)) ? placeSur(q, la, centreDe(la), capDe(la), autour, sol, Infinity) ?? la : la;
      neufs.push(place);
      copier(o, place);
    }
  };
  copier(de, a);
  return neufs;
}

// ------------------------------------------------------------ il suit son meuble

const memeForme = (a: ObjectData, b: ObjectData): boolean =>
  a.modele === b.modele && a.devine === b.devine && a.category === b.category && Math.abs(a.width - b.width) < 1e-6 && Math.abs(a.depth - b.depth) < 1e-6 &&
  Math.abs(a.height - b.height) < 1e-6 && (a.attributes ?? []).join() === (b.attributes ?? []).join();

/** Par terre, à la place libre la plus proche de ce point. `tient` : dans la pièce, hors des murs. `null` : il n'y en a pas. */
function parTerre(o: ObjectData, c: Pt, tour: number, roomId: string | undefined, objets: readonly ObjectData[], sol: number, tient: (o: ObjectData) => boolean): ObjectData | null {
  const autour = objets.filter((x) => x.id !== o.id && x.category !== 'tapis');
  for (let r = 0; r < 2.5; r += 0.08) {
    for (let k = 0; k < (r ? 16 : 1); k++) {
      const a = (k * Math.PI) / 8 - tour;
      const la = poser(o, { x: c.x + r * Math.cos(a), z: c.z + r * Math.sin(a) }, capDe(o), sol, roomId);
      if (tient(la) && !autour.some((x) => seGenent(la, x))) return la;
    }
  }
  return null;
}
/** Au pied du meuble qui ne le porte plus. */
const auPied = (o: ObjectData, p: ObjectData, objets: readonly ObjectData[], sol: number, tient: (o: ObjectData) => boolean): ObjectData =>
  parTerre(o, centreDe(o), capDe(p), p.roomId, objets, sol, tient) ?? poser(o, centreDe(o), capDe(o), sol, p.roomId);

/** Cet objet, là où son meuble l'emmène. `objets` : les autres, à leur place d'arrivée. */
export function suivreSonMeuble(
  o: ObjectData,
  avant: ObjectData,
  apres: ObjectData,
  objets: readonly ObjectData[],
  sol: number,
  tient: (o: ObjectData) => boolean = () => true,
  /** Le plafond, du sol : plus bas, rien n'empêche ce qui était là-haut d'y rester. */
  plafond = Infinity,
): ObjectData {
  const q = repere(avant).chezLui(centreDe(o));
  const cap = capDe(o) + capDe(apres) - capDe(avant);
  const { auPlan } = repere(apres);
  if (memeForme(avant, apres)) {
    if (apres.transform.every((v, i) => Math.abs(v - avant.transform[i]) < 1e-9) && apres.roomId === avant.roomId) return o;
    return poser(o, auPlan(q), cap, dessousDe(o) + dessousDe(apres) - dessousDe(avant), apres.roomId);
  }
  // Une autre taille, un autre modèle : la même part du plateau, à sa hauteur à lui.
  const vers = auPlan({ x: (q.x * apres.width) / avant.width, z: (q.z * apres.depth) / avant.depth });
  return placeSur(apres, o, vers, cap, objets, sol, plafond - o.height) ?? auPied(o, apres, objets, sol, tient);
}

/**
 * CE QUI EST POSÉ SUIT SON MEUBLE — déplacé, tourné, étiré, remplacé ; et part
 * avec lui quand on le retire, sous le même « Annuler ». Une télé relevée, elle,
 * est une vraie télé : son meuble parti, elle ne s'efface pas, elle descend au sol.
 * Sauf si `accrochee` la dit au mur : il la tient encore.
 * Rend `apres` tel quel si rien ne suit. `solDe` : le sol de son étage.
 */
export function emporterCeQuiEstPose(
  avant: readonly ObjectData[],
  apres: ObjectData[],
  solDe: (o: ObjectData) => number,
  tient: (o: ObjectData) => boolean = () => true,
  plafondDe: (o: ObjectData) => number = () => Infinity,
  accrochee: (o: ObjectData) => boolean = () => false,
): ObjectData[] {
  const la = new Map(apres.map((o) => [o.id, o]));
  const restes = avant.filter((o) => estPosable(o) && la.get(o.id) === o);
  if (restes.length === 0) return apres;
  const bouges = new Set(avant.filter((p) => (peutPorter(p) || MOELLEUX.test(p.category)) && la.get(p.id) !== p).map((p) => p.id));
  if (bouges.size === 0) return apres;
  const posees = new Map<string, ObjectData | null>();
  // À leur place d'arrivée : ceux qui suivent encore ne comptent pas, ils n'y sont plus.
  const arrives = () => apres.flatMap((x) => (posees.has(x.id) ? posees.get(x.id) ?? [] : aSuivre.has(x.id) ? [] : x));
  const aSuivre = new Map<string, ObjectData>();
  for (const o of restes) {
    const p = porteurDe(o, avant, solDe(o));
    if (p && bouges.has(p.id)) aSuivre.set(o.id, p);
  }
  for (const [id, p] of aSuivre) {
    const o = la.get(id)!;
    const neuf = la.get(p.id);
    // Mesuré entre deux meubles de cuisine, le micro-ondes relevé ne bouge que s'il ne tient plus.
    if (neuf && microOndesReleve(o) && !memeForme(p, neuf) && porteurDe(o, apres, solDe(o))) posees.set(id, o);
    else if (neuf) posees.set(id, suivreSonMeuble(o, p, neuf, arrives(), solDe(neuf), tient, plafondDe(neuf)));
    // Parti : un autre a pris sa place sous l'objet (une idée de meubles), ou l'objet part avec lui.
    else if (porteurDe(o, apres, solDe(o)) || (!sePose(o.modele) && accrochee(o))) posees.set(id, o);
    else posees.set(id, sePose(o.modele) ? null : auPied(o, p, arrives(), solDe(o), tient));
  }
  if ([...posees].every(([id, o]) => la.get(id) === o)) return apres;
  // Et ce qui était posé sur eux, à son tour : un vase sur le micro-ondes.
  return emporterCeQuiEstPose(avant, apres.flatMap((o) => (posees.has(o.id) ? posees.get(o.id) ?? [] : o)), solDe, tient, plafondDe, accrochee);
}

/** Ce qu'un geste a mis par terre : son meuble l'emmenait, et il n'y avait plus sa place. `tous` : les meubles d'avant. */
export const tombes = (avant: readonly ObjectData[], apres: readonly ObjectData[], solDe: (o: ObjectData) => number, tous = avant): ObjectData[] => {
  const la = new Map(avant.map((o) => [o.id, o]));
  return apres.filter((o) => {
    const a = la.get(o.id);
    return !!a && a !== o && estPosable(o) && Math.abs(dessousDe(o) - solDe(o)) < 1e-4 && !!porteurDe(a, tous, solDe(a));
  });
};
