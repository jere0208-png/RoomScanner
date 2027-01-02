/**
 * CE QUI SE RÈGLE — les télévisions et les étagères.
 *
 * Demande du patron : « fournir différents meubles, télé, etc. […] créer des
 * étagères et voir le rendu en temps réel sur un mur en 3D ». Une télé se
 * choisit en POUCES, une étagère se compose : longueur, profondeur, épaisseur,
 * nombre de tablettes, écart, matière, équerres, garniture.
 *
 * LES COTES DU MEUBLE RESTENT LA VÉRITÉ. La caisse W × D × H est celle qu'on
 * voit sur le plan et qu'on étire au doigt ; le reste voyage dans ses précisions
 * (`Tablettes:3`, `Epaisseur:25`). Étirée, une étagère ne se déforme pas : sa
 * planche garde son épaisseur, l'écart suit la hauteur, et ce qu'on y a posé
 * reste où il est — ce qui vient en plus se pose au bout.
 *
 * Mêmes règles que `modeles3d` : l'avant en z = −D/2, le mur en +D/2, tout tient
 * dans la caisse, un millimètre au moins entre deux faces du même plan.
 */
import {
  Atelier,
  TEINTES,
  attribut,
  boiteRangee,
  borne,
  cadrePose,
  composer,
  deplacer,
  graineDe,
  pile,
  plantule,
  rangee,
  tourner,
  vasePose,
  vitre,
  type Commande,
  type Gabarit,
  type Matiere,
} from './modeles3d';
import { BOIS, METAUX, matiereDe } from './matieresAuChoix';
import { oeuvre } from './modelesDeco3d';
import { origineDuDecor, precision } from './precisions';

type V3 = [number, number, number];
export type Fabrique = (a: Atelier, g: Gabarit, c: Commande) => void;

// ------------------------------------------------------------ la télévision

export type PoseDeTele = 'mur' | 'pied' | 'bras' | 'cadre';

/** Les diagonales qu'on trouve en magasin, en pouces. */
export const POUCES = [43, 50, 55, 65, 75, 85] as const;

/** Ce qu'une barre de son ajoute sous une télé accrochée (m) : le jour, et la barre. */
export const SOUS_LA_TELE = 0.13;
/** La hauteur des pieds d'une télé posée (m). */
const PIED_DE_TELE = 0.07;
/** Ce que le cadre de bois ajoute tout autour (m). */
const BORD_DU_CADRE = 0.022;

/**
 * LA DALLE D'UNE DIAGONALE. Seize sur neuf, cinq millimètres de bord, et dix de
 * plus en bas : 123 × 71 cm en 55 pouces, comme sur la fiche du magasin.
 */
const dalle = (pouces: number) => ({ l: pouces * 0.0254 * 0.8716 + 0.012, h: pouces * 0.0254 * 0.4903 + 0.022 });

/** L'encombrement d'une télé : sa largeur, sa profondeur, sa hauteur, barre de son comprise. */
export function cotesDeLaTele(pouces: number, pose: PoseDeTele, barre = false): { w: number; d: number; h: number } {
  const e = dalle(pouces);
  const au = (v: number) => Math.round(v * 100) / 100;
  const b = pose === 'cadre' ? 2 * BORD_DU_CADRE : 0;
  const pied = pose === 'pied' ? PIED_DE_TELE : 0;
  return {
    w: au(e.l + b),
    d: pose === 'pied' ? (pouces >= 65 ? 0.34 : 0.27) : pose === 'bras' ? 0.42 : pose === 'cadre' ? 0.05 : 0.08,
    h: au(e.h + b + pied + (barre && pose !== 'pied' ? SOUS_LA_TELE : 0)),
  };
}

/** La diagonale d'une télé déjà posée, au pouce près : elle se lit sur sa largeur. */
export const poucesDeLaTele = (w: number, pose: PoseDeTele): number =>
  Math.round((w - 0.012 - (pose === 'cadre' ? 2 * BORD_DU_CADRE : 0)) / 0.0254 / 0.8716);

/** LA DALLE : deux centimètres au bord, plus épaisse en bas, où est l'électronique ; son verre noir, son menton. */
function ecranPlat(a: Atelier, W: number, y0: number, H: number, z: number, dos = true) {
  const [x0, x1] = [-W / 2, W / 2];
  a.boite(x0, x1, y0, H, z, z + 0.022, 'noir', TEINTES.noir, { r: 0.005 });
  if (dos) a.boite(x0 * 0.8, x1 * 0.8, y0 + 0.03, y0 + (H - y0) * 0.62, z + 0.022, z + 0.045, 'noir', TEINTES.anthracite, { r: [0.02, 0.02, 0.012], sans: ['avant'] });
  a.verreSombre(x0 + 0.005, x1 - 0.005, y0 + 0.016, H - 0.005, z - 0.0016, TEINTES.ecran);
  // Le menton : un filet de métal, et le voyant au milieu.
  a.boite(x0 + 0.005, x1 - 0.005, y0 + 0.003, y0 + 0.0135, z - 0.0014, z, 'inox', TEINTES.anthracite, { sans: ['arriere', 'gauche', 'droite'] });
}

/** LA BARRE DE SON : un corps rond aux bouts, sa toile devant. */
function barreDeSonPosee(a: Atelier, L: number, y: number, h: number, z0: number, z1: number, corps: string = TEINTES.noir) {
  a.boite(-L / 2, L / 2, y, y + h, z0 + 0.004, z1, 'noir', corps, { r: [0.012, 0.018, 0.018], seg: 2 });
  // La toile, d'un ton plus clair que le capot : c'est à elle qu'on la reconnaît.
  a.boite(-L / 2 + 0.03, L / 2 - 0.03, y + 0.01, y + h - 0.012, z0, z0 + 0.006, 'tissu', corps === TEINTES.noir ? TEINTES.anthracite : TEINTES.laineGrise, { r: [0.004, 0.006, 0.006], sans: ['arriere'] });
}

const avecBarre = (c: Commande) => attribut(c, 'BarreDeSon') === 'oui';

/** AU MUR : la dalle à trois centimètres du mur, sa platine ; la barre dessous. */
const teleMurale: Fabrique = (a, { W, D, H }, c) => {
  const barre = avecBarre(c);
  const y0 = barre ? SOUS_LA_TELE : 0;
  const z = D / 2 - Math.min(D - 0.002, 0.075);
  ecranPlat(a, W, y0, H, z);
  a.boite(-W * 0.14, W * 0.14, y0 + (H - y0) * 0.3, y0 + (H - y0) * 0.66, z + 0.045, D / 2, 'noir', TEINTES.anthracite, { sans: ['avant', 'arriere'] });
  if (barre) barreDeSonPosee(a, Math.min(W * 0.84, 1.2), 0, 0.06, -D / 2, D / 2 - 0.004);
};

/** SUR PIED : deux pieds écartés, ou un seul au milieu ; la barre de son se pose devant. */
const telePosee: Fabrique = (a, { W, D, H }, c) => {
  const y0 = Math.min(PIED_DE_TELE, H * 0.14);
  const z = -0.012;
  ecranPlat(a, W, y0, H, z);
  if (attribut(c, 'Pied') === 'central') {
    a.boite(-W * 0.2, W * 0.2, 0, 0.012, -D / 2, D / 2, 'inox', TEINTES.anthracite, { r: [0.03, 0.004, 0.03], seg: 3, sans: ['bas'] });
    a.boite(-0.06, 0.06, 0.012, y0 + 0.06, z + 0.022, z + 0.045, 'inox', TEINTES.anthracite, { r: 0.006, sans: ['bas'] });
  } else {
    for (const s of [-1, 1]) {
      const x = s * W * 0.38;
      for (const t of [-1, 1]) a.tube([x + s * 0.015, 0.0055, t * (D / 2 - 0.007)], [x, y0 + 0.012, z + 0.012], 0.0055, 0.008, 'noir', TEINTES.noir, { seg: 6, bouts: 'bas' });
    }
  }
  if (avecBarre(c)) barreDeSonPosee(a, W * (attribut(c, 'Pied') === 'central' ? 0.84 : 0.66), 0.0005, Math.min(0.058, y0 - 0.006), -D / 2, -D / 2 + 0.1);
};

/** SUR BRAS : une platine au mur, un bras en deux temps, et l'écran tourné vers le canapé. */
const teleSurBras: Fabrique = (a, { W, D, H }, c) => {
  const barre = avecBarre(c);
  const y0 = barre ? SOUS_LA_TELE : 0;
  const m = (y0 + H) / 2;
  const gris = TEINTES.anthracite;
  // L'angle que la profondeur permet, quinze degrés au plus : l'écran reste dans sa caisse.
  const lacet = borne(Math.asin(borne((D - 0.2) / W, 0, 0.5)), 0, 0.26);
  const L = (W - 0.06 * Math.sin(lacet)) / Math.cos(lacet) - 0.002;
  const zc = -D / 2 + (L / 2) * Math.sin(lacet) + 0.004;
  a.avec(composer(deplacer(0, 0, zc), tourner('y', lacet)), () => {
    ecranPlat(a, Math.min(W, L), y0, H, 0);
    a.boite(-0.12, 0.12, m - 0.1, m + 0.1, 0.045, 0.055, 'noir', gris, { r: 0.006 });
    if (barre) barreDeSonPosee(a, Math.min(W * 0.84, 1.2), 0, 0.06, -0.01, 0.07);
  });
  const fixe: V3 = [0.16, m, D / 2 - 0.05];
  const coude: V3 = [-0.17, m, (zc + D / 2) / 2 + 0.03];
  const tete: V3 = [0.02, m, zc + 0.06];
  a.boite(0.1, 0.22, m - 0.13, m + 0.13, D / 2 - 0.02, D / 2, 'noir', gris, { r: 0.006, sans: ['arriere'] });
  a.boite(fixe[0] - 0.02, fixe[0] + 0.02, m - 0.05, m + 0.05, D / 2 - 0.06, D / 2 - 0.02, 'noir', gris, { r: 0.006 });
  for (const [p, q] of [[fixe, coude], [coude, tete]] as [V3, V3][]) for (const dy of [-0.025, 0.025]) a.tube([p[0], p[1] + dy, p[2]], [q[0], q[1] + dy, q[2]], 0.012, 0.012, 'noir', gris, { seg: 6, bouts: 'aucun' });
  for (const p of [fixe, coude, tete]) a.tube([p[0], m - 0.045, p[2]], [p[0], m + 0.045, p[2]], 0.017, 0.017, 'noir', TEINTES.noir, { seg: 8 });
};

/** FAÇON CADRE : au ras du mur, un cadre de bois, une œuvre sur son passe-partout. */
const teleCadre: Fabrique = (a, { W, D, H }, c) => {
  const barre = avecBarre(c);
  const y0 = barre ? SOUS_LA_TELE : 0;
  const choix = matiereDe(BOIS, attribut(c, 'Bois')) ?? BOIS[0];
  const [mat, couleur]: [Matiere, string] = [c.teinte ? 'laque' : choix.mat, c.teinte ?? choix.hex];
  const b = BORD_DU_CADRE;
  const z0 = Math.max(-D / 2, D / 2 - 0.046);
  const r = { r: 0.003, sans: ['arriere' as const] };
  a.boite(-W / 2, W / 2, H - b, H, z0, D / 2, mat, couleur, r);
  a.boite(-W / 2, W / 2, y0, y0 + b, z0, D / 2, mat, couleur, r);
  for (const s of [-1, 1]) a.boite(s < 0 ? -W / 2 : W / 2 - b, s < 0 ? -W / 2 + b : W / 2, y0 + b, H - b, z0, D / 2, mat, couleur, { r: 0.003, sans: ['arriere', 'haut', 'bas'] });
  const [x0, x1, b0, h1, zE] = [-W / 2 + b, W / 2 - b, y0 + b, H - b, z0 + 0.008];
  const image = attribut(c, 'Ecran') ?? 'paysage';
  if (image === 'eteint') a.verreSombre(x0, x1, b0, h1, zE, TEINTES.ecran);
  else {
    a.polygone([[x0, b0, zE], [x1, b0, zE], [x1, h1, zE], [x0, h1, zE]], [0, 0, -1], 'papier', TEINTES.linge);
    const p = (h1 - b0) * 0.12;
    oeuvre(a, x0 + p * 1.4, x1 - p * 1.4, b0 + p, h1 - p, zE, image);
  }
  if (barre) barreDeSonPosee(a, Math.min(W * 0.84, 1.2), 0, 0.06, -D / 2, D / 2 - 0.002, TEINTES.ecru);
};

/** LA BARRE DE SON seule, à poser sur le meuble ou à fixer sous une télé déjà là. */
const barreDeSon: Fabrique = (a, { W, D, H }, c) => barreDeSonPosee(a, W, 0, H, -D / 2, D / 2, c.teinte ?? TEINTES.noir);

// --------------------------------------------------------------- l'étagère

/** Ce qu'une étagère peut porter, et ce qui la tient. */
export type Garniture = 'vide' | 'livres' | 'plantes' | 'objets' | 'melange';
export type Support = 'cache' | 'equerres' | 'equerresbois' | 'cremaillere';

/** Le choix d'une étagère ; ce qui manque prend sa valeur courante. */
export interface ReglagesDEtagere {
  tablettes: number;
  /** L'épaisseur d'une planche (m). */
  epaisseur: number;
  support: Support;
  garniture: Garniture;
  /** D'où part le décor, depuis le bord gauche vu de la pièce (m). */
  origine: number;
}

/** Où tombe chaque planche : la hauteur de son DESSUS, depuis le bas de l'étagère (m). */
export interface PlanDEtagere extends ReglagesDEtagere {
  /** Le jour entre deux planches (m) ; zéro pour une seule. */
  ecart: number;
  /** Ce qui dépasse sous la première planche : une équerre (m). */
  bas: number;
  /** Ce qu'on garde au-dessus de la dernière, pour ce qu'on y pose (m). */
  dessus: number;
  dessusDesPlanches: number[];
}

const EQUERRE = 0.15;
const SUR_LA_DERNIERE = 0.24;
export const BORNES_ETAGERE = {
  longueur: { min: 0.2, max: 3, pas: 0.1 },
  profondeur: { min: 0.1, max: 0.5, pas: 0.02 },
  epaisseur: { min: 0.015, max: 0.08, pas: 0.005 },
  tablettes: { min: 1, max: 7, pas: 1 },
  ecart: { min: 0.15, max: 0.6, pas: 0.02 },
} as const;
/**
 * UNE TABLETTE DE VERRE se vend en six, huit, dix ou douze millimètres, jamais en vingt-cinq. Passée du bois au
 * verre, une étagère prend donc huit millimètres ; revenue au bois, elle retrouve l'épaisseur qu'on lui avait dite.
 */
export const EPAISSEUR_DU_VERRE = { min: 0.006, max: 0.012, pas: 0.002 } as const;
const VERRE_COURANT = 0.008;
export const estEnVerre = (attributs: readonly string[] | undefined) => precision(attributs, 'Matiere') === 'verre';

/** Les réglages d'une étagère posée, lus dans ses précisions. */
export function reglagesDeLEtagere(attributs: readonly string[] | undefined): ReglagesDEtagere {
  const nombre = (cle: string, defaut: number, b: { min: number; max: number }) => {
    const v = Number(precision(attributs, cle));
    return Number.isFinite(v) && v > 0 ? borne(v, b.min, b.max) : defaut;
  };
  const mot = <T extends string>(cle: string, permis: readonly T[], defaut: T): T => {
    const v = precision(attributs, cle) as T | undefined;
    return v && permis.includes(v) ? v : defaut;
  };
  // Une valeur de verre ne se lit que pour du verre, une valeur de bois que pour du bois.
  const dite = Number(precision(attributs, 'Epaisseur')) / 1000;
  const mince = dite > 0 && dite <= EPAISSEUR_DU_VERRE.max;
  return {
    tablettes: Math.round(nombre('Tablettes', 1, BORNES_ETAGERE.tablettes)),
    epaisseur: estEnVerre(attributs) ? (mince ? Math.max(dite, EPAISSEUR_DU_VERRE.min) : VERRE_COURANT) : mince ? 0.025 : nombre('Epaisseur', 25, { min: 15, max: 80 }) / 1000,
    support: mot('Support', ['cache', 'equerres', 'equerresbois', 'cremaillere'] as const, 'cache'),
    garniture: mot('Garniture', ['vide', 'livres', 'plantes', 'objets', 'melange'] as const, 'melange'),
    origine: origineDuDecor(attributs),
  };
}

const basDe = (r: ReglagesDEtagere, D: number) =>
  r.support === 'cache' ? 0 : r.support === 'cremaillere' ? 0.08 : Math.min(EQUERRE, D * 0.72);
const dessusDe = (r: ReglagesDEtagere) => (r.garniture === 'vide' ? (r.support === 'cremaillere' ? 0.1 : 0) : SUR_LA_DERNIERE);

/**
 * LE PLAN D'UNE ÉTAGÈRE, pour qui la dessine et pour qui la cote.
 *
 * Plusieurs planches se partagent la hauteur : `H` est ce qu'on a tiré au doigt,
 * l'écart s'en déduit. Une seule planche garde son épaisseur, et laisse le reste
 * à ce qu'elle porte.
 */
export function planDeLEtagere(D: number, H: number, attributs?: readonly string[]): PlanDEtagere {
  const r = reglagesDeLEtagere(attributs);
  const n = r.tablettes;
  let bas = Math.min(basDe(r, D), H * 0.5);
  const ep = Math.min(r.epaisseur, (H - bas) / n);
  if (n === 1) {
    return { ...r, epaisseur: ep, ecart: 0, bas, dessus: Math.max(0, H - bas - ep), dessusDesPlanches: [bas + ep] };
  }
  // Trop basse pour tout loger, elle rend d'abord l'air du dessus, puis celui du dessous ; jamais deux planches collées.
  const libre = H - n * ep;
  const dessus = borne(dessusDe(r), 0, Math.max(0, libre - bas - (n - 1) * 0.12));
  bas = borne(bas, 0, Math.max(0, libre - dessus - (n - 1) * 0.08));
  const ecart = Math.max(0, (libre - bas - dessus) / (n - 1));
  return { ...r, epaisseur: ep, ecart, bas, dessus, dessusDesPlanches: Array.from({ length: n }, (_, k) => bas + ep + k * (ep + ecart)) };
}

/** La hauteur de caisse qui donne cet écart : ce qu'un réglage écrit dans le meuble. */
export function hauteurDeLEtagere(D: number, attributs: readonly string[] | undefined, ecart: number): number {
  const r = reglagesDeLEtagere(attributs);
  const h = basDe(r, D) + r.tablettes * r.epaisseur + (r.tablettes - 1) * ecart + dessusDe(r);
  return Math.round(h * 1000) / 1000;
}

/** La matière des planches : un bois, une laque, du métal ou du verre ; une couleur choisie passe devant. */
export const PLANCHES = [
  ...BOIS,
  { valeur: 'metal', nom: 'Métal', mat: 'noir' as Matiere, hex: '#4A4D52' },
  { valeur: 'verre', nom: 'Verre', mat: 'verre' as Matiere, hex: '#D0E4DD' },
];

/** Ce que pèse un mètre de chaque décor, planche pleine, de près puis de loin (triangles) : mesuré sur trente tirages. */
const POIDS: Record<Garniture, [number, number]> = { vide: [1, 1], livres: [215, 210], plantes: [495, 280], objets: [290, 245], melange: [300, 235] };
/** Ce que pèse une planche de trois mètres et ce qui la tient (triangles). */
const TENUE: Record<Support, number> = { cache: 44, equerres: 164, equerresbois: 124, cremaillere: 118 };
/** Ce qu'une étagère de trois mètres ne dépasse pas, quel que soit le réglage (triangles). */
const BUDGET = 2520;
/** La longueur d'une étagère courante : c'est elle qu'on garnit le mieux (m). */
const COURANTE = 1.3;

/**
 * LA PART DES OBJETS QU'ON POSE — sur une longueur courante, puis au-delà. Le
 * budget se partage entre les planches ; celles qu'on voit partout, d'un mètre
 * vingt, en prennent la moitié de plus, et l'étagère de trois mètres s'aère vers son bout.
 */
function partsGarnies(sorte: Garniture, planches: number, support: Support, loin: boolean): [number, number] {
  const poids = POIDS[sorte][loin ? 1 : 0];
  const planche = BUDGET / planches - TENUE[support];
  const pres = Math.min(poids, planche / 2);
  return [pres / poids, Math.min(1, (planche - pres * COURANTE) / (3 - COURANTE) / poids)];
}

/**
 * CE QU'ON POSE, ET QUI NE BOUGE PLUS. Chaque chose a sa graine, son rang et sa
 * largeur ; elle se range depuis l'ORIGINE du décor, vers la droite puis vers la
 * gauche. Tirer un bout en ajoute ou en retire de ce côté-là, sans changer ni
 * déplacer un livre des autres. Rien ici ne dépend de la longueur de l'étagère.
 *
 * PLUS IL Y A DE PLANCHES, PLUS IL Y A D'AIR : sept planches de plantes sur trois
 * mètres pesaient comme un appartement. Chaque objet a son tour (`rangDOr`) ; une
 * planche de plus en retire, toujours les mêmes, et ne déplace aucun de ceux qui
 * restent. À partir de trois, on les regarde de plus loin : moins de pans au pot.
 */
function garnir(a: Atelier, t: { x0: number; x1: number; y: number; h: number; zBord: number; zFond: number }, sorte: Garniture, origine: number, graine: string, bois: string, cadres: [Matiere, string], planches: number, support: Support) {
  if (sorte === 'vide' || t.h < 0.07 || t.zFond - t.zBord < 0.07) return;
  const [MELANGE, LIVRES, PLANTES, OBJETS] = [
    ['livres', 'vase', 'pile', 'plante', 'livres', 'cadre', 'boite', 'bougies', 'livres', 'coupe'],
    ['livres', 'livres', 'pile', 'livres', 'livres', 'livres', 'serre'],
    ['plante', 'retombe', 'plante', 'vase', 'retombe', 'plante', 'bougies'],
    ['vase', 'cadre', 'coupe', 'boite', 'bougies', 'vase', 'arche', 'cadre'],
  ];
  const suite = sorte === 'livres' ? LIVRES : sorte === 'plantes' ? PLANTES : sorte === 'objets' ? OBJETS : MELANGE;
  const sort = graineDe(graine);
  const de = Math.floor(sort() * suite.length);
  const phase = sort();
  const loin = planches > 2;
  const [pres, ailleurs] = partsGarnies(sorte, planches, support, loin);
  const [seg, feuilles] = loin ? [8, 6] : [11, 9];
  const r = Math.min(0.05, (t.zFond - t.zBord) / 2 - 0.012);
  const zO = Math.min(t.zBord + 0.1, (t.zBord + t.zFond) / 2);
  const long = t.x1 - t.x0;
  // Le rang k, à sa place depuis le bord gauche vu de la pièce ; rend la place du suivant, ou rien passé le bout.
  const poser = (k: number, u: number): number | null => {
    const g = graineDe(`${graine}|${k}`);
    const quoi = suite[(((de + k) % suite.length) + suite.length) % suite.length];
    const l = quoi === 'livres' ? 0.15 + g() * 0.17 : quoi === 'pile' || quoi === 'boite' ? 0.23 : quoi === 'cadre' ? 0.15 : quoi === 'bougies' ? 0.14 : quoi === 'coupe' ? 0.13 : quoi === 'retombe' ? 0.17 : 0.13;
    const jour = 0.012 + g() * 0.035;
    const u0 = k >= 0 ? u : u - l;
    const suivant = k >= 0 ? u0 + l + jour : u0 - jour;
    // Il ne tient pas en entier sur la planche : on ne le pose pas ; passé le bout, on s'arrête.
    if (u0 + l > long - 0.015) return k >= 0 ? null : suivant;
    if (u0 < 0.015) return k >= 0 ? suivant : null;
    // Vu de la pièce, la gauche est du côté des x croissants.
    const x = t.x1 - u0 - l;
    const s = { ...t, x0: x, x1: x + l };
    const m = x + l / 2;
    const h = t.h - 0.02;
    // Son tour : le nombre d'or répartit ceux qui restent, sans paire ni trou.
    const rangDOr = (((phase + k * 0.618034) % 1) + 1) % 1;
    if (rangDOr >= (k >= 0 && u0 - origine < COURANTE ? pres : ailleurs)) return suivant;
    if (quoi === 'livres' || quoi === 'serre') rangee(a, s, g, true);
    else if (quoi === 'pile') {
      const y = pile(a, s, 3 + Math.floor(g() * 2), g);
      if (t.y + t.h - y > 0.1) vasePose(a, m, y, zO, r * 0.75, Math.min(0.08, t.y + t.h - y - 0.02), true, seg);
    } else if (quoi === 'boite') boiteRangee(a, s, Math.min(h, 0.15), [TEINTES.livres[3], TEINTES.livres[1], TEINTES.livres[0]][Math.floor(g() * 3)]);
    else if (quoi === 'cadre') cadrePose(a, x, t.y, t.zBord + 0.07, l, Math.min(h, 0.2), ...(g() < 0.5 ? ([bois, 'bois'] as const) : ([cadres[1], cadres[0]] as const)));
    else if (quoi === 'plante') plantule(a, m, t.y, zO, r, Math.min(0.24, h), seg, feuilles);
    else if (quoi === 'retombe') plantule(a, m, t.y, zO, r * 1.1, Math.min(0.2, h), seg, feuilles);
    else if (quoi === 'vase') vasePose(a, m, t.y, zO, r * 0.9, Math.min(h, 0.13 + g() * 0.08), false, seg);
    else if (quoi === 'coupe') vasePose(a, m, t.y, zO, r, Math.min(h, 0.07), true, seg);
    else if (quoi === 'bougies') {
      for (const [dx, hb, rb] of [[-0.035, 0.13, 0.028], [0.03, 0.09, 0.032]]) a.tour([[rb, t.y, true], [rb, t.y + Math.min(h, hb), true], [0, t.y + Math.min(h, hb) - 0.004]], m + dx, zO, 'ceramique', TEINTES.ceramique, { seg });
    } else if (quoi === 'arche') {
      // Une arche de bois clair : l'objet de ces années-ci, un demi-anneau debout.
      const [R, e, ya] = [Math.min(0.055, h * 0.5), 0.02, t.y];
      const pts = Array.from({ length: 9 }, (_, i): [number, number] => [Math.cos((Math.PI * i) / 8), Math.sin((Math.PI * i) / 8)]);
      const arc = (q: number, z: number) => pts.map(([u, v]): V3 => [m + u * q, ya + v * q, z]);
      const n = (s: number) => pts.map(([u, v]): V3 => [s * u, s * v, 0]);
      const [z0, z1] = [zO - 0.018, zO + 0.018];
      a.bande(arc(R, z0), arc(R, z1), n(1), n(1), 'bois', bois, false);
      a.bande(arc(R - e, z0), arc(R - e, z1), n(-1), n(-1), 'bois', bois, false);
      a.bande(arc(R, z0), arc(R - e, z0), pts.map((): V3 => [0, 0, -1]), pts.map((): V3 => [0, 0, -1]), 'bois', bois, false);
    }
    return suivant;
  };
  let u: number | null = origine + 0.025;
  for (let k = 0; k < 80 && u !== null; k++) u = poser(k, u);
  u = origine + 0.005;
  for (let k = -1; k > -80 && u !== null; k--) u = poser(k, u);
}

/** L'ÉTAGÈRE RÉGLABLE : des planches, ce qui les tient, et ce qu'on y pose. */
export const etagereReglable: Fabrique = (a, { W, D, H }, c) => {
  const p = planDeLEtagere(D, H, c.attributs);
  const choix = matiereDe(PLANCHES, attribut(c, 'Matiere')) ?? PLANCHES[0];
  const [mat, couleur]: [Matiere, string] = [c.teinte && choix.mat !== 'verre' ? (choix.mat === 'bois' ? 'laque' : choix.mat) : choix.mat, c.teinte ?? choix.hex];
  const metal = matiereDe(METAUX, attribut(c, 'Metal')) ?? METAUX[0];
  const cremaillere = p.support === 'cremaillere';
  // La planche ne touche pas le mur de la crémaillère : ses rails passent derrière.
  const zMur = D / 2;
  const zFond = cremaillere ? zMur - 0.014 : zMur;
  const s = String(Math.floor(c.hasard() * 1e9));
  // Ce qui porte : un appui tous les soixante centimètres, à un huitième des bouts.
  const n = p.support === 'cache' ? 0 : Math.max(2, Math.ceil(W / 0.85) + 1);
  const bord = Math.min(0.14, W * 0.16);
  const appuis = Array.from({ length: n }, (_, k) => -W / 2 + bord + (k * (W - 2 * bord)) / (n - 1));
  if (cremaillere) for (const x of appuis) a.boite(x - 0.0125, x + 0.0125, 0, H, zMur - 0.012, zMur, metal.mat, metal.hex, { r: [0.004, 0, 0.004], sans: ['arriere'] });
  p.dessusDesPlanches.forEach((y, k) => {
    const y0 = y - p.epaisseur;
    if (mat === 'verre') vitre(a, [-W / 2, W / 2, y0, y, -D / 2, zFond], ['gauche', 'droite', 'avant'], 0.004);
    else a.boite(-W / 2, W / 2, y0, y, -D / 2, zFond, mat, couleur, { r: Math.min(0.004, p.epaisseur * 0.2) });
    for (const x of appuis) {
      const hE = Math.min(cremaillere ? 0.055 : p.bas || EQUERRE, k === 0 ? Math.max(0.03, p.bas) : p.ecart * 0.6);
      const long = D * 0.86;
      if (p.support === 'equerresbois') {
        // Un gousset de bois, chantourné : plein contre le mur, fin au bout.
        const e = 0.011;
        const pts: [number, number][] = [[zMur, y0 - hE], [zMur - 0.03, y0 - hE], [zMur - long * 0.5, y0 - hE * 0.42], [zMur - long, y0 - 0.022], [zMur - long, y0], [zMur, y0]];
        for (const u of [-1, 1]) {
          // Le galbe rentre : il se pose en deux morceaux convexes.
          a.polygone([pts[0], pts[1], pts[2], pts[5]].map(([z, yy]): V3 => [x + u * e, yy, z]), [u, 0, 0], choix.mat === 'verre' ? 'bois' : mat, mat === 'verre' ? BOIS[0].hex : couleur);
          a.polygone([pts[2], pts[3], pts[4], pts[5]].map(([z, yy]): V3 => [x + u * e, yy, z]), [u, 0, 0], choix.mat === 'verre' ? 'bois' : mat, mat === 'verre' ? BOIS[0].hex : couleur);
        }
        for (let i = 0; i < 4; i++) {
          const [q, r] = [pts[i], pts[i + 1]];
          const nn: V3 = [0, -(q[0] - r[0]), q[1] - r[1] || -0.0001];
          const no: V3 = i === 0 || i === 1 || i === 2 ? [0, -Math.abs(nn[1]) - 1e-6, -Math.abs(r[1] - q[1])] : [0, 0, -1];
          a.polygone([[x - e, q[1], q[0]], [x + e, q[1], q[0]], [x + e, r[1], r[0]], [x - e, r[1], r[0]]], no, mat === 'verre' ? 'bois' : mat, mat === 'verre' ? BOIS[0].hex : couleur);
        }
      } else if (cremaillere) {
        // La console, glissée dans son rail : haute au mur, fine au bout.
        const e = 0.006;
        a.bloc([[x - e, y0 - 0.016, zMur - long], [x + e, y0 - 0.016, zMur - long], [x + e, y0 - hE, zMur - 0.012], [x - e, y0 - hE, zMur - 0.012], [x - e, y0, zMur - long], [x + e, y0, zMur - long], [x + e, y0, zMur - 0.012], [x - e, y0, zMur - 0.012]], metal.mat, metal.hex);
      } else {
        // L'équerre de métal plat : contre le mur, sous la planche, et sa jambe de force.
        const [l, e] = [0.014, 0.005];
        a.boite(x - l, x + l, y0 - hE, y0, zMur - e, zMur, metal.mat, metal.hex, { sans: ['arriere', 'haut'] });
        a.boite(x - l, x + l, y0 - e, y0, zMur - long, zMur - e, metal.mat, metal.hex, { sans: ['haut', 'arriere'] });
        if (hE > 0.07) a.tube([x, y0 - hE + 0.022, zMur - e], [x, y0 - e, zMur - long * 0.72], 0.005, 0.005, metal.mat, metal.hex, { seg: 4, bouts: 'aucun' });
      }
    }
    const h = k + 1 < p.tablettes ? p.ecart : p.dessus;
    garnir(a, { x0: -W / 2, x1: W / 2, y, h, zBord: -D / 2, zFond: zFond - 0.004 }, p.garniture, p.origine, `${s}|${k}`, mat === 'bois' ? couleur : TEINTES.chene, p.support === 'equerres' || cremaillere ? [metal.mat, metal.hex] : ['noir', TEINTES.noir], p.tablettes, p.support);
  });
};

/** Les modèles réglables, par la clé exacte du catalogue, en minuscules. */
export const MODELES_REGLABLES: Record<string, Fabrique | undefined> = {
  tv: teleMurale,
  tvpied: telePosee,
  tvbras: teleSurBras,
  tvcadre: teleCadre,
  barredeson: barreDeSon,
  etagereflottante: etagereReglable,
  etagereequerres: etagereReglable,
  etageretablettes: etagereReglable,
  etagerecremaillere: etagereReglable,
  etagerebureau: etagereReglable,
};
