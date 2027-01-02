/**
 * LES MEUBLES EN VRAI — des modèles, plus des caisses.
 *
 * Relevé du patron : « il faut avoir des modèles réalistes de meubles aux
 * mesures réelles, non pas des cubes codés ».
 *
 * Jusqu'ici un meuble était une poignée de boîtes en PROPORTIONS (0 à 1 sur
 * chaque axe, voir `furniture3d`) : la silhouette suivait la taille, et c'était
 * précisément le défaut. Une table de deux mètres recevait des pieds de seize
 * centimètres, un canapé de trois places des accoudoirs d'un tiers de mètre,
 * et rien n'avait d'arrondi — un coussin était un pavé.
 *
 * Ici chaque meuble est FABRIQUÉ à ses cotes, en mètres, comme le ferait un
 * menuisier : un pied de table fait quatre centimètres et demi qu'elle mesure
 * un mètre vingt ou deux mètres ; une assise est à quarante-cinq centimètres
 * du sol ; un oreiller a son galbe ; une vasque est creusée ; un livre a son
 * épaisseur. Ce qui dépend de la taille — le nombre de portes d'une armoire,
 * de places d'un canapé, de tablettes d'une bibliothèque, de marches d'un
 * escalier — se COMPTE, au lieu de s'étirer. Et tout tient dans la boîte
 * relevée : largeur, profondeur, hauteur, au millimètre (seule la
 * robinetterie dépasse d'un plan de vasque, comme dans la vraie vie).
 *
 * Les volumes portent des NORMALES LISSÉES (une arête arrondie accroche la
 * lumière au lieu de casser l'ombrage) et une MATIÈRE réelle — tissu, linge,
 * chêne, noyer, laque, inox, chrome, céramique, verre, écran, pierre,
 * feuillage — que SceneKit rend en matériaux physiques : le chêne a son fil,
 * le tissu sa trame, l'inox son reflet (voir `RoomScanVisite.swift`).
 *
 * LE STYLE RESTE CELUI DE LA MISE EN AMBIANCE : neutres chauds, bois clair,
 * linge blanc, lin, quelques notes douces (sauge, argile) sur un coussin ou
 * un plaid. Ces meubles servent à imaginer la pièce, pas à la décorer.
 *
 * Le repère local d'un meuble est celui de son emprise : `x` le long de la
 * largeur (centré), `y` la hauteur depuis son dessous, `z` la profondeur
 * (centrée), l'AVANT en `z = −profondeur/2` — la convention de `furniture3d`
 * et du plan.
 */

import { ENCRE, TEINTES, tonDe } from './teintes';
import { MODELES_MAISON } from './modelesMaison3d';
import { fauteuilDeSalon, MODELES_ASSISES } from './modelesAssises3d';
import { BOIS, matiereDe } from './matieresAuChoix';
import { boisDe, couchee, galette as garnie, housseDe, jonc } from './formes3d';
import { couronne } from './feuillages3d';
import { feu } from './flammes3d';
import { abatJour, PENDERIE, vetement } from './linges3d';
import { portesDuMeubleHaut, precisionsDe } from './precisions';
import { MODELES_DECO, PASSE_PARTOUT, oeuvre } from './modelesDeco3d';
import { MODELES_REGLABLES } from './modelesReglables3d';
import { MODELES_TABLES } from './modelesTables3d';
import { manteau } from './modelesMaison3d';
import { MODELES_POSES } from './modelesPoses3d';
import { MODELES_FINITIONS, teteChoisie, teteDeLit } from './modelesFinitions3d';
import { aLeMiroir } from './modelesOuvertures';
import { ombreSurUnMeuble } from './ombresPosees';
import { CHAMBRANLE } from './plinthes';
import { dunTrait, type ParEtapes } from './parEtapes';

/** Les matières réelles. */
export type Matiere =
  | 'tissu'
  /** Une housse choisie : le velours prend le jour de biais, le cuir luit sur ses arêtes. */
  | 'velours'
  | 'cuir'
  | 'linge'
  /** Un rideau devant sa fenêtre : le jour le traverse, il reste clair (voir `nuanceurTissu`, Swift). */
  | 'voile'
  | 'bois'
  | 'laque'
  | 'inox'
  | 'chrome'
  | 'noir'
  | 'ceramique'
  | 'verre'
  | 'ecran'
  | 'feuillage'
  | 'terre'
  | 'miroir'
  | 'pierre'
  | 'papier'
  /** Le voile d'une ombre (voir `ombreDe`, `ombresAuMur`). */
  | 'ombre'
  /**
   * CE QUI ÉCLAIRE — le diffuseur d'une applique, le verre d'un spot, une
   * ampoule. Il ne reçoit pas la lumière de la scène : il la DONNE, et se
   * peint donc de sa propre teinte, sans ombre (voir `appareils3d`).
   */
  | 'lumiere'
  /**
   * LE VITRAGE D'UNE MENUISERIE — le bleu du dehors. Il ne reçoit pas la
   * lumière de la pièce : il montre le jour, de sa propre teinte, et laisse
   * deviner ce qu'il y a derrière.
   */
  | 'vitrage';

/**
 * Comment la carte graphique rend chaque matière.
 *
 * `code` dit au natif ce qu'il ajoute à la teinte : 1 le fil du bois, 2 la
 * trame d'un tissu, 3 la transparence du verre, 4 les deux faces d'une
 * feuille, 5 la lumière propre d'un luminaire, 6 le jour d'un vitrage. `rugosite` et `metal` sont les deux réglages d'un matériau
 * physique : un chrome est lisse et métallique, un lin rugueux et mat.
 *
 * L'INOX EST BROSSÉ, SOUS 0,5 DE MÉTAL. Au-delà, le natif le laisse vivre de
 * ses reflets, sans plafond de couleur : une poignée face au jour sortait en
 * trait blanc pur, un tube lumineux. En deçà, aucune lampe ne la porte plus
 * haut que sa teinte et 15 % (`nuanceurPlafondDesMeubles`).
 */
export const RENDU: Record<Matiere, { code: number; rugosite: number; metal: number }> = {
  tissu: { code: 2, rugosite: 0.95, metal: 0 },
  velours: { code: 2, rugosite: 0.62, metal: 0 },
  cuir: { code: 0, rugosite: 0.44, metal: 0 },
  linge: { code: 2, rugosite: 0.88, metal: 0 },
  voile: { code: 2, rugosite: 1, metal: 0 },
  bois: { code: 1, rugosite: 0.58, metal: 0 },
  laque: { code: 0, rugosite: 0.32, metal: 0 },
  inox: { code: 0, rugosite: 0.5, metal: 0.45 },
  chrome: { code: 0, rugosite: 0.12, metal: 0.95 },
  noir: { code: 0, rugosite: 0.5, metal: 0 },
  ceramique: { code: 0, rugosite: 0.14, metal: 0 },
  verre: { code: 3, rugosite: 0.05, metal: 0 },
  ecran: { code: 0, rugosite: 0.18, metal: 0 },
  feuillage: { code: 4, rugosite: 0.65, metal: 0 },
  terre: { code: 0, rugosite: 0.85, metal: 0 },
  miroir: { code: 0, rugosite: 0.03, metal: 1 },
  pierre: { code: 0, rugosite: 0.42, metal: 0 },
  papier: { code: 0, rugosite: 0.8, metal: 0 },
  ombre: { code: 9, rugosite: 1, metal: 0 },
  lumiere: { code: 5, rugosite: 0.5, metal: 0 },
  vitrage: { code: 6, rugosite: 0.05, metal: 0 },
};

/** Le code de l'ombre de contact : un voile doux sous le meuble. */
export const CODE_OMBRE = 9;
/**
 * LE CODE DE L'APPAREILLAGE — prises, interrupteurs, plaques, tableaux.
 * Relevé du patron : « les éléments élec sont trop sous faible luminosité
 * sans lumière, ils sont trop gris ; ajoute-leur un peu de lumière même sans
 * lumière de pièce ». Le natif leur donne une part de leur propre teinte en
 * émission. Ils ne se mêlent donc plus aux meubles de même matière.
 */
export const CODE_APPAREIL = 7;
/**
 * LE CODE DES MENUISERIES BLANCHES, dans la visite — « sa façade est blanche, la
 * nôtre paraît grise ». Portes, fenêtres et placards sont du bâti : ils se
 * peignent comme la plinthe, qui a la même laque. En meubles, leur blanc était
 * tassé (`adoucirLeBlanc`), puis éclairé deux fois, par le jour de la pièce et
 * par les lampes fixes, faibles sur une face debout : 196 à côté d'un mur à 241.
 */
export const CODE_MENUISERIE = 8;
const EST_MENUISERIE = /^(porte|fenetre|placard)3d$/;
/**
 * CE QUI EST BLANC EST BLANC, MEUBLES COMPRIS. Une armoire de laque, une
 * baignoire, un lave-linge sortaient d'un gris de béton à côté d'un mur clair :
 * leur blanc était tassé, puis éclairé deux fois. Ils prennent la règle des
 * menuiseries, qui ne dépasse jamais la teinte : le blanc brûlé d'autrefois
 * ne peut pas revenir. À partir de cette clarté ; une teinte choisie plus
 * foncée garde sa matière.
 */
const CLAIR = 0.63;
const EST_LISSE: Partial<Record<Matiere, true>> = { laque: true, ceramique: true };
/** Nombres d'en-tête d'un groupe, puis huit par sommet, un par indice. */
export const ENTETE_GROUPE = 8;
export const PAR_SOMMET = 8;

export { ENCRE, TEINTES, tonDe };

type V3 = [number, number, number];
/** Une transformation affine : trois lignes de quatre (rotation | translation). */
export type Affine = number[];
const IDENTITE: Affine = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

export function composer(a: Affine, b: Affine): Affine {
  const o: number[] = new Array(12);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c];
    }
    o[r * 4 + 3] =
      a[r * 4] * b[3] + a[r * 4 + 1] * b[7] + a[r * 4 + 2] * b[11] + a[r * 4 + 3];
  }
  return o;
}

/** Une translation. */
export function deplacer(x: number, y: number, z: number): Affine {
  return [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
}

/** Une rotation autour d'un axe parallèle à x, y ou z, passant par `pivot`. */
export function tourner(axe: 'x' | 'y' | 'z', angle: number, pivot: V3 = [0, 0, 0]): Affine {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const r: Affine =
    axe === 'x'
      ? [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]
      : axe === 'y'
        ? [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]
        : [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0];
  return composer(deplacer(pivot[0], pivot[1], pivot[2]), composer(r, deplacer(-pivot[0], -pivot[1], -pivot[2])));
}

/** Les sommets et triangles d'une matière, dans le repère du meuble. */
export interface GroupeLocal {
  mat: Matiere;
  couleur: string;
  /**
   * Cette matière appartient à un LUMINAIRE (voir `lumieres`) : 100 s'ajoute
   * au code du groupe, et le calcul de la lumière ne lui fait pas faire
   * d'ombre à sa propre lampe.
   */
  lampe?: number;
  /** x, y, z, nx, ny, nz, u, v — huit nombres par sommet. */
  v: number[];
  i: number[];
}

export interface ModeleLocal {
  groupes: GroupeLocal[];
  triangles: number;
  /** Son ombre au sol (voir `ombreDe`) : calculée une fois, gardée avec le modèle. */
  ombre?: GroupeLocal;
  /** La force de son ombre, ce qui touche le sol, et les ailes d'un meuble en équerre (voir `enEquerre`). */
  assise?: { force: number; appuis: number[][]; ailes?: [number, number, number][] };
}

type Cote = 'gauche' | 'droite' | 'bas' | 'haut' | 'avant' | 'arriere';
const COTES: [Cote, Cote][] = [
  ['gauche', 'droite'],
  ['bas', 'haut'],
  ['avant', 'arriere'],
];

interface OptionsBoite {
  /** Rayon des arêtes : un nombre, ou un par axe. */
  r?: number | V3;
  /** Pas des arrondis : 1 donne un chanfrein aux normales lissées. */
  seg?: number;
  /** Les faces qu'on ne verra jamais. */
  sans?: Cote[];
  /** Une cuve vue de l'intérieur : normales et sens retournés. */
  dedans?: boolean;
  /** Le fil monte, quelle que soit la forme de la planche : une façade de cuisine se débite debout, large ou haute. */
  debout?: boolean;
  /** Le jour reçu selon la hauteur : le fond d'une cuve en voit moins que son bord. */
  jour?: (y: number) => number;
}

/**
 * L'ATELIER — on y fabrique un meuble pièce par pièce.
 *
 * Chaque pièce s'ajoute au groupe de sa matière et de sa teinte : un meuble
 * finit en quelques groupes, et toute la scène en une douzaine — autant
 * d'appels de dessin, pas un de plus.
 */
/** Le bord d'une feuille ovale et pointue, de la tige au bout : où l'on est le long de la nervure, et sa demi-largeur. */
const FEUILLE: [number, number][] = [[0.09, 0.23], [0.26, 0.42], [0.46, 0.48], [0.67, 0.4], [0.86, 0.2]];

export class Atelier {
  private groupes = new Map<string, GroupeLocal>();
  private m: Affine = IDENTITE;
  /** Ce que le sommet reçoit de jour : 1 à l'air libre, moins dans un creux (entre deux coussins). */
  private creux = 1;
  /** La part de jour que porte la teinte de la pièce en cours (voir `tonDe`). */
  private ton = 1;
  /** Les longueurs de la pièce de bois en cours, le long de x, de y et de z : le fil suit la plus grande. */
  private debit: V3 = [1, 0, 0];

  /**
   * LE FIL D'UNE FACE : le plus grand côté de la planche, sauf en bout — là où
   * la face regarde dans ce sens, le fil prend le côté suivant. Le dessus
   * d'une armoire a son fil en largeur, ses joues debout.
   */
  private fil(nx: number, ny: number, nz: number): number {
    const n = [Math.abs(nx), Math.abs(ny), Math.abs(nz)];
    let mieux = 0;
    for (let k = 1; k < 3; k++) if (this.debit[k] * (n[k] > 0.8 ? 0 : 1) > this.debit[mieux] * (n[mieux] > 0.8 ? 0 : 1)) mieux = k;
    return mieux;
  }

  /** Le fil des pièces faites d'une bande ou d'un polygone, qui n'ont pas de longueur à elles : 0 le long de x, 1 debout, 2 en profondeur. */
  veiner(axe: 0 | 1 | 2) {
    this.debit = [0, 0, 0];
    this.debit[axe] = 1;
  }

  /** Fabrique dans la pénombre : le fond d'une bibliothèque, le dessous d'une tablette (part de jour reçue). */
  dansLOmbre(jour: number, faire: () => void) {
    const avant = this.creux;
    this.creux = jour;
    try {
      faire();
    } finally {
      this.creux = avant;
    }
  }

  /**
   * Fabrique sous une transformation (une pièce inclinée, tournée).
   *
   * UN MIROIR RETOURNE LES FACES : les normales suivent la transformation,
   * mais l'ordre des sommets de chaque triangle, lui, s'inverse — et une
   * face dont l'ordre contredit la normale est une face qu'on ne voit pas.
   * Sous une transformation qui retourne l'espace (déterminant négatif), on
   * remet donc l'ordre des triangles posés pendant la fabrication.
   */
  avec(t: Affine, faire: () => void) {
    const avant = this.m;
    this.m = composer(avant, t);
    const miroir =
      t[0] * (t[5] * t[10] - t[6] * t[9]) - t[1] * (t[4] * t[10] - t[6] * t[8]) + t[2] * (t[4] * t[9] - t[5] * t[8]) < 0;
    const departs = miroir ? new Map([...this.groupes].map(([k, g]) => [k, g.i.length])) : null;
    try {
      faire();
    } finally {
      this.m = avant;
      if (departs) {
        for (const [k, g] of this.groupes) {
          for (let j = departs.get(k) ?? 0; j + 2 < g.i.length; j += 3) {
            const x = g.i[j + 1];
            g.i[j + 1] = g.i[j + 2];
            g.i[j + 2] = x;
          }
        }
      }
    }
  }

  private groupe(mat: Matiere, teinte: string): GroupeLocal {
    const ton = teinte.indexOf('*');
    const couleur = ton < 0 ? teinte : teinte.slice(0, ton);
    this.ton = ton < 0 ? 1 : Number(teinte.slice(ton + 1));
    const cle = `${mat}|${couleur}`;
    let g = this.groupes.get(cle);
    if (!g) {
      g = { mat, couleur, v: [], i: [] };
      this.groupes.set(cle, g);
    }
    return g;
  }

  /**
   * Un sommet. Les deux derniers nombres portaient les coordonnées d'une
   * texture que le patron a fait retirer. Le premier porte désormais le jour
   * que le sommet reçoit (voir `creux`) ; l'autre, sur du bois, dit où court
   * le fil (voir `sensDuFil`).
   */
  private sommet(g: GroupeLocal, x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
    const m = this.m;
    const X = m[0] * x + m[1] * y + m[2] * z + m[3];
    const Y = m[4] * x + m[5] * y + m[6] * z + m[7];
    const Z = m[8] * x + m[9] * y + m[10] * z + m[11];
    let NX = m[0] * nx + m[1] * ny + m[2] * nz;
    let NY = m[4] * nx + m[5] * ny + m[6] * nz;
    let NZ = m[8] * nx + m[9] * ny + m[10] * nz;
    const l = Math.hypot(NX, NY, NZ) || 1;
    NX /= l;
    NY /= l;
    NZ /= l;
    const k = g.v.length / PAR_SOMMET;
    /*
      LE CHROME RENVOIE LA PIÈCE PAR BANDES : le plafond sur ses dessus, une fenêtre sur un flanc,
      le sol sombre dessous. D'un seul ton, robinets et barres de douche sortaient en acier gris.
    */
    const eclat = g.mat === 'chrome' ? 1.3 + 0.6 * NY + 0.9 * Math.cos(Math.atan2(NZ, NX) * 1.5 + 0.9) ** 4 * (1 - Math.abs(NY)) : 1;
    g.v.push(X, Y, Z, NX, NY, NZ, this.creux * this.ton * eclat, g.mat === 'bois' ? this.fil(nx, ny, nz) : g.mat === 'ombre' ? 0.5 : 0);
    return k;
  }

  /**
   * UNE BOÎTE AUX ARÊTES ARRONDIES.
   *
   * Chaque face est une grille ; les sommets proches d'une arête sont
   * ramenés sur le quart de cylindre (ou le huitième de sphère, au coin) qui
   * l'arrondit, et prennent sa normale. Un rayon par axe permet un coussin
   * plus galbé que large. Rayon nul : une boîte franche, six faces, douze
   * triangles.
   */
  boite(
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    mat: Matiere,
    couleur: string,
    o: OptionsBoite = {},
  ) {
    const lo: V3 = [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)];
    const hi: V3 = [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)];
    if (hi[0] - lo[0] < 1e-5 || hi[1] - lo[1] < 1e-5 || hi[2] - lo[2] < 1e-5) return;
    // Une planche se débite dans sa longueur : le fil suit le plus grand côté.
    this.debit = [hi[0] - lo[0], o.debout ? 9 : hi[1] - lo[1], hi[2] - lo[2]];
    const jourAvant = this.creux;
    const rr: V3 = typeof o.r === 'number' ? [o.r, o.r, o.r] : o.r ?? [0, 0, 0];
    // Quatre millimètres font quatre points d’écran à deux mètres : l’arête se voit. En dessous, elle reste franche.
    const r = rr.map((x, k) => (x < 0.0035 ? 0 : Math.max(0, Math.min(x, (hi[k] - lo[k]) / 2 - 1e-6)))) as V3;
    // Un seul axe arrondi n'arrondit rien : arête franche.
    if (r.filter((x) => x > 0).length < 2) r[0] = r[1] = r[2] = 0;
    const seg = Math.max(1, o.seg ?? 1);
    const g = this.groupe(mat, couleur);
    // Une face absente n'a pas d'arrondi à rejoindre : le flanc file droit jusqu'au bord.
    const ote = (a: number, s: number) => !!o.sans?.includes(COTES[a][s < 0 ? 0 : 1]);
    const bas = lo.map((x, k) => (ote(k, -1) ? x : x + r[k])) as V3;
    const haut = hi.map((x, k) => (ote(k, 1) ? x : x - r[k])) as V3;
    // Quelques dizaines de sommets au plus : les relire coûte moins qu'une clé écrite en toutes lettres.
    const vus: { k: number; p: V3; m: V3 }[] = [];
    const pt = (p: V3, n: V3): [number, V3, V3] => {
      const l = (Math.hypot(n[0], n[1], n[2]) || 1) * (o.dedans ? -1 : 1);
      const m: V3 = [n[0] / l, n[1] / l, n[2] / l];
      const pres = (a: V3, b: V3) => Math.abs(a[0] - b[0]) < 1e-5 && Math.abs(a[1] - b[1]) < 1e-5 && Math.abs(a[2] - b[2]) < 1e-5;
      const deja = vus.find((q) => pres(q.p, p) && pres(q.m, m));
      if (deja) return [deja.k, p, m];
      if (o.jour) this.creux = jourAvant * o.jour(p[1]);
      const k = this.sommet(g, p[0], p[1], p[2], m[0], m[1], m[2]);
      this.creux = jourAvant;
      vus.push({ k, p, m });
      return [k, p, m];
    };
    const tri = (A: [number, V3, V3], B: [number, V3, V3], C: [number, V3, V3]) => {
      const n: V3 = [A[2][0] + B[2][0] + C[2][0], A[2][1] + B[2][1] + C[2][1], A[2][2] + B[2][2] + C[2][2]];
      this.triangle(g, [A[0], B[0], C[0]], [A[1], B[1], C[1]], n);
    };
    const bord = (k: number, s: number) => (s < 0 ? bas[k] : haut[k]);
    const S = [-1, 1];
    for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3;
      const c = (a + 2) % 3;
      // La face, plane, entre ses arrondis.
      for (const s of S) {
        if (ote(a, s)) continue;
        const n: V3 = [0, 0, 0];
        n[a] = s;
        const contour: V3[] = [];
        for (const [sb, sc] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const coinRond = r[a] === 0 && r[b] > 0 && r[c] > 0 && !ote(b, sb) && !ote(c, sc);
          for (let k = 0; k <= (coinRond ? seg : 0); k++) {
            const t = ((sb * sc > 0 ? k : seg - k) / seg) * (Math.PI / 2);
            const p: V3 = [0, 0, 0];
            p[a] = s < 0 ? lo[a] : hi[a];
            p[b] = bord(b, sb) + (coinRond ? sb * r[b] * Math.cos(t) : 0);
            p[c] = bord(c, sc) + (coinRond ? sc * r[c] * Math.sin(t) : 0);
            contour.push(p);
          }
        }
        const ids = contour.map((p) => pt(p, n));
        for (let k = 1; k + 1 < ids.length; k++) tri(ids[0], ids[k], ids[k + 1]);
      }
      // Les quatre arêtes parallèles à `c`.
      if (!(r[a] > 0 && r[b] > 0)) continue;
      for (const sa of S) {
        for (const sb of S) {
          if (ote(a, sa) || ote(b, sb)) continue;
          let avant: [number, V3, V3][] | null = null;
          for (let k = 0; k <= seg; k++) {
            const t = (k / seg) * (Math.PI / 2);
            const n: V3 = [0, 0, 0];
            n[a] = (sa * Math.cos(t)) / r[a];
            n[b] = (sb * Math.sin(t)) / r[b];
            const rang = [bas[c], haut[c]].map((z) => {
              const p: V3 = [0, 0, 0];
              p[a] = bord(a, sa) + sa * r[a] * Math.cos(t);
              p[b] = bord(b, sb) + sb * r[b] * Math.sin(t);
              p[c] = z;
              return pt(p, n);
            });
            if (avant) {
              tri(avant[0], rang[0], rang[1]);
              tri(avant[0], rang[1], avant[1]);
            }
            avant = rang;
          }
        }
      }
    }
    // Les huit coins.
    if (!(r[0] > 0 && r[1] > 0 && r[2] > 0)) return;
    for (const sx of S) for (const sy of S) for (const sz of S) {
      if (ote(0, sx) || ote(1, sy) || ote(2, sz)) continue;
      const q = (i: number, j: number) => {
        const d = [i, j, seg - i - j].map((x) => Math.sin((x / seg) * (Math.PI / 2)));
        const l = Math.hypot(d[0], d[1], d[2]);
        return pt(
          [bord(0, sx) + (sx * r[0] * d[0]) / l, bord(1, sy) + (sy * r[1] * d[1]) / l, bord(2, sz) + (sz * r[2] * d[2]) / l],
          [(sx * d[0]) / r[0], (sy * d[1]) / r[1], (sz * d[2]) / r[2]],
        );
      };
      for (let i = 0; i < seg; i++) {
        for (let j = 0; i + j < seg; j++) {
          tri(q(i, j), q(i + 1, j), q(i, j + 1));
          if (i + j + 1 < seg) tri(q(i + 1, j), q(i + 1, j + 1), q(i, j + 1));
        }
      }
    }
  }

  /**
   * UN COUSSIN — bombé au milieu, pincé au bord. `axe` : son épaisseur ;
   * `bord` : la hauteur de sa tranche ; `pince` : ses côtés rentrent et ses
   * coins pointent (oreiller) ; `coin` : ses coins s'effacent (assise). `couture` : le
   * passepoil qui court au bord de sa belle face, devant et sur les côtés vus.
   */
  coussin(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, axe: 'y' | 'z', mat: Matiere, couleur: string,
    o: { bord?: number; pince?: number; coin?: number; n?: number; dos?: boolean | 'simple'; creux?: number; couture?: boolean } = {}) {
    const g = this.groupe(mat, couleur);
    const n = o.n ?? 6;
    const A = (x1 - x0) / 2;
    const C = (axe === 'y' ? z1 - z0 : y1 - y0) / 2;
    const E = (axe === 'y' ? y1 - y0 : z1 - z0) / 2;
    const e = Math.min(E, (o.bord ?? 0) / 2);
    const c: V3 = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    const monde = (a: number, h: number, b: number): V3 => (axe === 'y' ? [a, h, b] : [a, b, h]);
    const f = (u: number, v: number, s: number): V3 => {
      const k = Math.sqrt(Math.max(0, (1 - u ** 4) * (1 - v ** 4)));
      const x = u * (1 - (o.pince ?? 0) * (1 - v * v)) * (1 - (o.coin ?? 0) * v * v * u * u);
      const z = v * (1 - (o.pince ?? 0) * (1 - u * u)) * (1 - (o.coin ?? 0) * v * v * u * u);
      return [A * x, s * (e + (E - e) * k), C * z];
    };
    const T = Array.from({ length: n + 1 }, (_, k) => Math.sin((Math.PI / 2) * ((2 * k) / n - 1)));
    const rang = (s: number) => T.map((v) => T.map((u): [number, V3, V3] => {
      const p = f(u, v, s);
      const bu = Math.abs(u) > 0.999;
      const bv = Math.abs(v) > 0.999;
      let m: V3;
      if (bu || bv) m = [bu ? u : 0, s * (e > 0 ? 0.8 : 0.45), bv ? v : 0];
      else {
        const d = 0.01;
        const [a1, a0, b1, b0] = [f(u + d, v, s), f(u - d, v, s), f(u, v + d, s), f(u, v - d, s)];
        const U = a1.map((x, k) => x - a0[k]);
        const V = b1.map((x, k) => x - b0[k]);
        m = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
        if (m[1] * s < 0) m = [-m[0], -m[1], -m[2]];
      }
      this.creux = bu || bv ? (o.creux ?? (o.pince ? 0.88 : 0.72)) : 1;
      const P = monde(p[0], p[1], p[2]);
      const M = monde(m[0], m[1], m[2]);
      const W: V3 = [P[0] + c[0], P[1] + c[1], P[2] + c[2]];
      const id = this.sommet(g, W[0], W[1], W[2], M[0], M[1], M[2]);
      this.creux = 1;
      return [id, W, M];
    }));
    const quad = (a: [number, V3, V3], b: [number, V3, V3], d: [number, V3, V3], h: [number, V3, V3]) => {
      const m: V3 = [0, 1, 2].map((k) => a[2][k] + b[2][k] + d[2][k] + h[2][k]) as V3;
      this.triangle(g, [a[0], b[0], d[0]], [a[1], b[1], d[1]], m);
      this.triangle(g, [a[0], d[0], h[0]], [a[1], d[1], h[1]], m);
    };
    /*
      `dos` : le dessous d'une assise n'est pas fabriqué. Le revers d'un
      dossier ou d'un oreiller, lui, se voit quand le mur de devant s'efface :
      il se ferme en éventail, trois fois moins cher qu'une vraie face.
    */
    const cache = axe === 'y' ? -1 : 1;
    const faces = [-1, 1].map((s) => {
      const r = rang(s);
      if (!(o.dos && s === cache)) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) quad(r[j][i], r[j][i + 1], r[j + 1][i + 1], r[j + 1][i]);
      return r;
    });
    const tour = (r: [number, V3, V3][][]) => [...r[0].slice(0, n), ...r.slice(0, n).map((q) => q[n]), ...r[n].slice(1).reverse(), ...r.slice(1).reverse().map((q) => q[0])];
    if (o.dos === 'simple') {
      const p = f(0, 0, cache);
      const P = monde(p[0], p[1] * 0.8, p[2]);
      const M = monde(0, cache, 0);
      const W: V3 = [P[0] + c[0], P[1] + c[1], P[2] + c[2]];
      const id = this.sommet(g, W[0], W[1], W[2], M[0], M[1], M[2]);
      const l = tour(faces[cache < 0 ? 0 : 1]);
      l.forEach((q, k) => {
        const s = l[(k + 1) % l.length];
        this.triangle(g, [id, q[0], s[0]], [W, q[1], s[1]], M);
      });
    }
    if (e > 0) {
      const [a, b] = faces.map(tour);
      for (let k = 0; k < a.length; k++) quad(a[k], a[(k + 1) % a.length], b[(k + 1) % a.length], b[k]);
    }
    if (o.couture) {
      // Une assise : son devant. Un dossier : son tour, sauf le bas que l'assise cache.
      const belle = faces[axe === 'y' ? 1 : 0];
      const bord = axe === 'y' ? belle[0] : [...belle.map((q) => q[0]), ...belle[n].slice(1), ...belle.slice(0, n).reverse().map((q) => q[n])];
      const plat = axe === 'y' ? 1 : 2;
      const arete = bord.map(([, p]): V3 => {
        const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
        d[plat] = 0;
        const l = Math.hypot(d[0], d[1], d[2]) || 1;
        return [(d[0] / l) * 0.35, (d[1] / l) * 0.35, (d[2] / l) * 0.35].map((x, k) => (k === plat ? (axe === 'y' ? 1 : -1) : x)) as V3;
      });
      const rang = (e: number, h: number) => bord.map(([, p], k): V3 => p.map((x, i) => x + (i === plat ? (axe === 'y' ? 1 : -1) * h : Math.sign(arete[k][i]) * (Math.abs(arete[k][i]) > 0.12 ? e : 0))) as V3);
      // Le filet, clair dessus, sombre dessous : il accroche le jour et creuse la couture.
      this.bande(rang(0.0015, -0.006), rang(0.0015, 0.0035), arete, arete, mat, couleur, false, [0.62, 0.72]);
      this.bande(rang(0.0015, 0.0035), rang(-0.011, 0.0045), arete, arete, mat, couleur, false, [1, 0.94]);
    }
  }

  /**
   * UN TISSU POSÉ — couette, plaid : une grille de points donnée par `f`, qui
   * regarde vers le haut. Les normales se lisent sur la grille elle-même : un
   * pli de deux centimètres accroche la lumière sans un triangle de plus.
   */
  drap(nu: number, nv: number, f: (i: number, j: number) => V3, mat: Matiere, couleur: string, jour?: (i: number, j: number) => number) {
    const g = this.groupe(mat, couleur);
    const P = Array.from({ length: nv + 1 }, (_, j) => Array.from({ length: nu + 1 }, (__, i) => f(i, j)));
    const N = P.map((rang, j) => rang.map((_, i) => {
      const [a, b] = [P[j][Math.max(0, i - 1)], P[j][Math.min(nu, i + 1)]];
      const [c, d] = [P[Math.max(0, j - 1)][i], P[Math.min(nv, j + 1)][i]];
      const [U, V] = [b.map((x, k) => x - a[k]), d.map((x, k) => x - c[k])];
      const n: V3 = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
      return Math.hypot(n[0], n[1], n[2]) < 1e-9 ? ([0, 1, 0] as V3) : n;
    }));
    // Le sens de la grille : celui qui met l'ensemble face au ciel.
    if (N.reduce((s, l) => s + l.reduce((t, n) => t + n[1], 0), 0) < 0) for (const l of N) for (const n of l) for (let k = 0; k < 3; k++) n[k] = -n[k];
    const K = P.map((rang, j) => rang.map((p, i) => {
      this.creux = jour ? jour(i, j) : 1;
      const k = this.sommet(g, p[0], p[1], p[2], N[j][i][0], N[j][i][1], N[j][i][2]);
      this.creux = 1;
      return k;
    }));
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const m: V3 = [0, 1, 2].map((k) => N[j][i][k] + N[j][i + 1][k] + N[j + 1][i + 1][k] + N[j + 1][i][k]) as V3;
        this.triangle(g, [K[j][i], K[j][i + 1], K[j + 1][i + 1]], [P[j][i], P[j][i + 1], P[j + 1][i + 1]], m);
        this.triangle(g, [K[j][i], K[j + 1][i + 1], K[j + 1][i]], [P[j][i], P[j + 1][i + 1], P[j + 1][i]], m);
      }
    }
  }

  /** UN LAVIS — une grille de points à plat, chacun avec sa part de jour : un ciel qui s'éclaircit, une brume, sans une image. */
  lavis(rangs: { p: V3; jour: number }[][], n: V3, mat: Matiere, couleur: string) {
    const g = this.groupe(mat, couleur);
    const avant = this.creux;
    const K = rangs.map((rang) => rang.map(({ p, jour }) => {
      this.creux = avant * jour;
      return this.sommet(g, p[0], p[1], p[2], n[0], n[1], n[2]);
    }));
    this.creux = avant;
    for (let j = 0; j + 1 < rangs.length; j++) for (let i = 0; i + 1 < rangs[j].length; i++) {
      const [q, r] = [rangs[j], rangs[j + 1]];
      this.triangle(g, [K[j][i], K[j][i + 1], K[j + 1][i + 1]], [q[i].p, q[i + 1].p, r[i + 1].p], n);
      this.triangle(g, [K[j][i], K[j + 1][i + 1], K[j + 1][i]], [q[i].p, r[i + 1].p, r[i].p], n);
    }
  }

  /** UNE NAPPE — un rideau, un bandeau cintré : une ligne de points (x, z, nx, nz, jour) tirée de y0 à y1, où elle peut être une autre (`haut`). */
  nappe(l: [number, number, number, number, number?][], y0: number, y1: number, mat: Matiere, couleur: string, haut = l) {
    const g = this.groupe(mat, couleur);
    const debut = g.v.length / PAR_SOMMET;
    this.bande(l.map((p) => [p[0], y0, p[1]] as V3), haut.map((p) => [p[0], y1, p[1]] as V3), l.map((p) => [p[2], 0, p[3]] as V3), haut.map((p) => [p[2], 0, p[3]] as V3), mat, couleur, false);
    [l, haut].forEach((rang, r) => rang.forEach((p, k) => (g.v[(debut + r * l.length + k) * PAR_SOMMET + 6] = p[4] ?? 1)));
  }

  /** UN VERRE SOMBRE — écran, four, plaque : une facette dont un coin haut s'éclaire, comme une vitre qui prend le jour. */
  verreSombre(x0: number, x1: number, y0: number, y1: number, z: number, couleur: string) {
    const g = this.groupe('ecran', couleur);
    const debut = g.v.length / PAR_SOMMET;
    this.polygone([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, -1], 'ecran', couleur);
    [1, 1, 1.5, 2.6].forEach((k, q) => (g.v[(debut + q) * PAR_SOMMET + 6] = k));
  }

  /**
   * UN TUBE — pied, montant, barre de poignée, bec de robinet. Deux rayons :
   * un pied fuselé s'affine vers le sol.
   */
  tube(
    p0: V3,
    p1: V3,
    r0: number,
    r1: number,
    mat: Matiere,
    couleur: string,
    o: { seg?: number; bouts?: 'deux' | 'haut' | 'bas' | 'aucun' } = {},
  ) {
    const seg = o.seg ?? 10;
    const bouts = o.bouts ?? 'deux';
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const dz = p1[2] - p0[2];
    const h = Math.hypot(dx, dy, dz);
    if (h < 1e-6) return;
    const w: V3 = [dx / h, dy / h, dz / h];
    this.debit = [Math.abs(w[0]), Math.abs(w[1]), Math.abs(w[2])];
    const aide: V3 = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let u: V3 = [
      aide[1] * w[2] - aide[2] * w[1],
      aide[2] * w[0] - aide[0] * w[2],
      aide[0] * w[1] - aide[1] * w[0],
    ];
    const lu = Math.hypot(u[0], u[1], u[2]);
    u = [u[0] / lu, u[1] / lu, u[2] / lu];
    const v: V3 = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    const g = this.groupe(mat, couleur);
    const bas: number[] = [];
    const haut: number[] = [];
    const pente = (r0 - r1) / h;
    for (let k = 0; k <= seg; k++) {
      const t = (k / seg) * Math.PI * 2;
      const ct = Math.cos(t);
      const st = Math.sin(t);
      const rho: V3 = [ct * u[0] + st * v[0], ct * u[1] + st * v[1], ct * u[2] + st * v[2]];
      let n: V3 = [rho[0] + w[0] * pente, rho[1] + w[1] * pente, rho[2] + w[2] * pente];
      const ln = Math.hypot(n[0], n[1], n[2]);
      n = [n[0] / ln, n[1] / ln, n[2] / ln];
      bas.push(this.sommet(g, p0[0] + rho[0] * r0, p0[1] + rho[1] * r0, p0[2] + rho[2] * r0, n[0], n[1], n[2]));
      haut.push(this.sommet(g, p1[0] + rho[0] * r1, p1[1] + rho[1] * r1, p1[2] + rho[2] * r1, n[0], n[1], n[2]));
    }
    for (let k = 0; k < seg; k++) {
      g.i.push(bas[k], bas[k + 1], haut[k + 1], bas[k], haut[k + 1], haut[k]);
    }
    const capuchon = (c: V3, r: number, sens: 1 | -1) => {
      if (r < 1e-6) return;
      const centre = this.sommet(g, c[0], c[1], c[2], w[0] * sens, w[1] * sens, w[2] * sens);
      const anneau: number[] = [];
      for (let k = 0; k <= seg; k++) {
        const t = (k / seg) * Math.PI * 2;
        const ct = Math.cos(t);
        const st = Math.sin(t);
        anneau.push(
          this.sommet(
            g,
            c[0] + (ct * u[0] + st * v[0]) * r,
            c[1] + (ct * u[1] + st * v[1]) * r,
            c[2] + (ct * u[2] + st * v[2]) * r,
            w[0] * sens,
            w[1] * sens,
            w[2] * sens,
          ),
        );
      }
      for (let k = 0; k < seg; k++) {
        if (sens > 0) g.i.push(centre, anneau[k], anneau[k + 1]);
        else g.i.push(centre, anneau[k + 1], anneau[k]);
      }
    };
    if (bouts === 'deux' || bouts === 'haut') capuchon(p1, r1, 1);
    if (bouts === 'deux' || bouts === 'bas') capuchon(p0, r0, -1);
  }

  /**
   * UNE PIÈCE TOURNÉE — vasque, cuvette, pot, pied de table, bouton.
   *
   * Le profil se donne du bas vers le haut, en (rayon, hauteur) : l'extérieur
   * en montant, puis l'intérieur en redescendant pour une pièce creuse. La
   * normale de chaque segment est (Δhauteur, −Δrayon) — elle regarde dehors
   * en montant, vers le haut en rentrant, et vers le creux en redescendant.
   * `sx`/`sz` étirent le tour en ellipse : une cuvette est ovale.
   * Un point marqué `true` est une ARÊTE vive : la lumière y casse.
   */
  tour(
    profil: [number, number, boolean?][],
    cx: number,
    cz: number,
    mat: Matiere,
    couleur: string,
    o: { seg?: number; sx?: number; sz?: number } = {},
  ) {
    const seg = o.seg ?? 24;
    const sx = o.sx ?? 1;
    const sz = o.sz ?? 1;
    const g = this.groupe(mat, couleur);
    // Un disque se débite à plat, un fuseau debout. Le tour gardait le fil de la pièce d'avant : sur un socle, le veinage changeait de sens à mi-pente, comme un autocollant posé au milieu.
    const [large, haut] = [2 * Math.max(...profil.map((p) => p[0])), Math.max(...profil.map((p) => p[1])) - Math.min(...profil.map((p) => p[1]))];
    this.debit = haut > large ? [0, 1, 0] : [1, 0, 0.9];
    const N2: [number, number][] = [];
    for (let k = 0; k + 1 < profil.length; k++) {
      const dr = profil[k + 1][0] - profil[k][0];
      const dy = profil[k + 1][1] - profil[k][1];
      const l = Math.hypot(dr, dy) || 1;
      N2.push([dy / l, -dr / l]);
    }
    const normaleAu = (j: number, k: number): [number, number] => {
      // j : le point ; k : le segment qui l'emploie.
      const vif = profil[j][2] === true;
      if (vif) return N2[k];
      const a = N2[j - 1];
      const b = N2[j];
      if (!a) return b;
      if (!b) return a;
      const n: [number, number] = [a[0] + b[0], a[1] + b[1]];
      const l = Math.hypot(n[0], n[1]) || 1;
      return [n[0] / l, n[1] / l];
    };
    const anneau = (j: number, k: number): number[] => {
      const [r, y] = profil[j];
      const n2 = normaleAu(j, k);
      const out: number[] = [];
      for (let s = 0; s <= seg; s++) {
        const t = (s / seg) * Math.PI * 2;
        const ct = Math.cos(t);
        const st = Math.sin(t);
        let nx = (n2[0] * ct) / sx;
        const ny = n2[1];
        let nz = (n2[0] * st) / sz;
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l;
        nz /= l;
        out.push(this.sommet(g, cx + r * ct * sx, y, cz + r * st * sz, nx, ny / l, nz));
      }
      return out;
    };
    for (let k = 0; k + 1 < profil.length; k++) {
      const A = anneau(k, k);
      const B = anneau(k + 1, k);
      for (let s = 0; s < seg; s++) {
        // Au centre, l'anneau n'est qu'un point : un des deux triangles n'a pas de surface.
        if (profil[k + 1][0] > 0) g.i.push(A[s], B[s], B[s + 1]);
        if (profil[k][0] > 0) g.i.push(A[s], B[s + 1], A[s + 1]);
      }
    }
  }

  /**
   * UN PIED CARRÉ AUX ARÊTES ABATTUES, qui s'affine : `bas` et `haut` donnent
   * le centre, la hauteur et la demi-section. Les pans coupés fondent d'une
   * face à l'autre : à deux mètres, l'œil lit une arête arrondie. Son bout
   * touche le sol, on ne l'y voit pas. Seize triangles.
   */
  poteau(bas: V3, haut: V3, rb: number, rh: number, mat: Matiere, couleur: string) {
    this.debit = [0, 1, 0];
    const pan = 0.72;
    const coins = [[-pan, -1], [pan, -1], [1, -pan], [1, pan], [pan, 1], [-pan, 1], [-1, pan], [-1, -pan]];
    const rang = (p: V3, r: number) => coins.map(([x, z]) => [p[0] + x * r, p[1], p[2] + z * r] as V3);
    const pente = (rb - rh) / (haut[1] - bas[1]);
    const n = coins.map(([x, z]) => [Math.abs(x) === 1 ? x : 0, pente, Math.abs(z) === 1 ? z : 0] as V3);
    this.bande(rang(bas, rb), rang(haut, rh), n, n, mat, couleur);
  }

  /** Un BLOC à huit coins quelconques (une hotte, un limon) : faces planes. */
  bloc(c: V3[], mat: Matiere, couleur: string) {
    // c : 0-3 le dessous (avant-gauche, avant-droit, arrière-droit, arrière-gauche), 4-7 le dessus.
    const g = this.groupe(mat, couleur);
    // Sans quoi le bloc gardait le fil de la pièce d'avant : les pieds d'une table, veinés en travers.
    this.debit = [0, 1, 2].map((k) => Math.max(...c.map((p) => p[k])) - Math.min(...c.map((p) => p[k]))) as V3;
    const faces: [number, number, number, number][] = [
      [0, 3, 2, 1],
      [4, 5, 6, 7],
      [0, 1, 5, 4],
      [1, 2, 6, 5],
      [2, 3, 7, 6],
      [3, 0, 4, 7],
    ];
    for (const f of faces) {
      const [a, b, cc, d] = f.map((k) => c[k]);
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      let n: V3 = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      // Sortante : le dessous regarde en bas, etc. — l'ordre des coins le garantit.
      const l = Math.hypot(n[0], n[1], n[2]);
      if (l < 1e-12) continue;
      n = [-n[0] / l, -n[1] / l, -n[2] / l];
      const ids = [a, b, cc, d].map((p) => this.sommet(g, p[0], p[1], p[2], n[0], n[1], n[2]));
      g.i.push(ids[0], ids[2], ids[1], ids[0], ids[3], ids[2]);
    }
  }

  /**
   * UNE FEUILLE, vue des deux côtés : pliée sur sa nervure, galbée, la pointe qui retombe.
   * Douze triangles ; une feuille étroite (olivier, palme) ou petite s'en tient à quatre, une `cachee` au cœur de la couronne à six.
   * Soixante feuilles font un ficus ; trois boules vertes faisaient un brocoli, et des
   * losanges, un feuillage découpé aux ciseaux. Sa base est à l'ombre de la couronne.
   * Ovale et pointue : la plus large au tiers, effilée au bout. À bords parallèles, c'était une
   * étiquette de carton. Aucune n'a tout à fait le ton de sa voisine : tirée de sa place, pas du hasard.
   */
  feuille(base: V3, dir: V3, plan: V3, long: number, large: number, couleur: string, cachee = false) {
    const g = this.groupe('feuillage', couleur);
    const l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const d: V3 = [dir[0] / l, dir[1] / l, dir[2] / l];
    // Le travers de la feuille : perpendiculaire à sa direction, dans `plan`.
    let t: V3 = [d[1] * plan[2] - d[2] * plan[1], d[2] * plan[0] - d[0] * plan[2], d[0] * plan[1] - d[1] * plan[0]];
    // Une feuille droite dans son plan n'a pas de travers : sans celui-ci elle était plate et sans normale, donc noire.
    if (Math.hypot(t[0], t[1], t[2]) < 1e-6) t = Math.abs(d[0]) < 0.9 ? [0, d[2], -d[1]] : [-d[2], 0, d[0]];
    const lt = Math.hypot(t[0], t[1], t[2]) || 1;
    t = [t[0] / lt, t[1] / lt, t[2] / lt];
    let n: V3 = [t[1] * d[2] - t[2] * d[1], t[2] * d[0] - t[0] * d[2], t[0] * d[1] - t[1] * d[0]];
    if (n[1] < 0) n = [-n[0], -n[1], -n[2]];
    const at = (a: number, b: number, h = 0): V3 => [
      base[0] + d[0] * a * long + t[0] * b * large + n[0] * h,
      base[1] + d[1] * a * long + t[1] * b * large + n[1] * h,
      base[2] + d[2] * a * long + t[2] * b * large + n[2] * h,
    ];
    const etroite = cachee || large < long * 0.46 || long < 0.125;
    const grain = Math.abs(Math.sin(base[0] * 91.7 + base[1] * 47.3 + base[2] * 73.1) * 43.7) % 1;
    const pose = (p: V3, pli: number, jour: number) => {
      this.creux = jour * (0.8 + 0.3 * grain);
      const k = this.sommet(g, p[0], p[1], p[2], n[0] + t[0] * pli, n[1] + t[1] * pli, n[2] + t[2] * pli);
      this.creux = 1;
      return k;
    };
    if (etroite) {
      // En éventail depuis la tige : pour le prix du losange, un bord courbe au lieu d'une pointe de flèche.
      for (const s of [-1, 1]) {
        const jour = s < 0 ? 0.86 : 1.04;
        const bord: [number, number][] = cachee ? [[0.17, 0.34], [0.46, 0.48], [0.78, 0.31]] : [[0.3, 0.43], [0.66, 0.38]];
        const tour = [pose(at(0, 0), -0.3 * s, 0.7 * jour), ...bord.map(([x, b]) => pose(at(x, b * s, large * 0.1), -0.3 * s, (0.84 + 0.2 * x) * jour)), pose(at(1, 0), -0.3 * s, 1.06 * jour)];
        for (let k = 1; k + 1 < tour.length; k++) g.i.push(...(s < 0 ? [tour[0], tour[k + 1], tour[k]] : [tour[0], tour[k], tour[k + 1]]));
      }
      return;
    }
    // Douze facettes autour de la nervure, un bord en sept points : à quatre, la feuille était un hexagone dès qu'on s'en approchait.
    const chute = (k: number) => -Math.min(long * 0.17, Math.max(0, at(1, 0)[1])) * k * k;
    const point = (x: number, b: number, h: number, pli: number, jour: number) => { const p = at(x, b, h); p[1] += chute(x); return pose(p, pli, jour); };
    // Pliée sur sa nervure : une moitié au jour, l'autre non, et le pli net entre les deux.
    for (const s of [-1, 1]) {
      const jour = s < 0 ? 0.8 : 1.1;
      const mi = point(0.48, 0, -large * 0.13, -0.45 * s, jour);
      const tour = [pose(at(0, 0), -0.3 * s, 0.62 * jour), ...FEUILLE.map(([x, b], k) => point(x, b * s, -large * 0.05 * k, -0.3 * s, jour * (0.84 + 0.05 * k))), point(1, 0, 0, -0.3 * s, 1.08 * jour)];
      for (let k = 0; k + 1 < tour.length; k++) g.i.push(...(s < 0 ? [tour[k], mi, tour[k + 1]] : [tour[k], tour[k + 1], mi]));
    }
  }

  /**
   * UNE FEUILLE D'UNE COURONNE : deux triangles pliés sur la nervure. Son jour est celui de la
   * couronne (`vers` : le dehors), pas le sien : chacune éclairée pour elle-même, cent feuilles
   * faisaient cent éclats ; ensemble, elles font un volume, clair dessus et sombre dessous.
   */
  brin(base: V3, dir: V3, vers: V3, long: number, large: number, couleur: string, jours: [number, number] = [0.7, 1], mat: Matiere = 'feuillage') {
    const g = this.groupe(mat, couleur);
    const unite = (q: V3): V3 => { const l = Math.hypot(q[0], q[1], q[2]) || 1; return [q[0] / l, q[1] / l, q[2] / l]; };
    const [d, o] = [unite(dir), unite(vers)];
    let t: V3 = [d[1] * o[2] - d[2] * o[1], d[2] * o[0] - d[0] * o[2], d[0] * o[1] - d[1] * o[0]];
    if (Math.hypot(t[0], t[1], t[2]) < 1e-3) t = Math.abs(d[1]) < 0.9 ? [d[2], 0, -d[0]] : [1, 0, 0];
    t = unite(t);
    const jour = this.creux;
    const pose = (a: number, b: number, h: number, j: number): [number, V3] => {
      const p = [0, 1, 2].map((k) => base[k] + d[k] * a * long + t[k] * b * large + o[k] * h * large) as V3;
      this.creux = jour * (jours[0] + (jours[1] - jours[0]) * j);
      const k = this.sommet(g, p[0], p[1], p[2], o[0] + t[0] * b * 0.7, o[1] + t[1] * b * 0.7, o[2] + t[2] * b * 0.7);
      this.creux = jour;
      return [k, p];
    };
    const [q0, q1, q2, q3] = [pose(0, 0, 0, 0), pose(0.45, -0.5, 0.22, 0.75), pose(0.45, 0.5, 0.22, 0.75), pose(1, 0, 0, 1)];
    this.triangle(g, [q0[0], q1[0], q3[0]], [q0[1], q1[1], q3[1]], o);
    this.triangle(g, [q0[0], q2[0], q3[0]], [q0[1], q2[1], q3[1]], o);
  }

  /**
   * Un triangle, tourné pour regarder du côté de `n` : la carte graphique
   * jette les faces vues de dos, et un sens se règle mieux sur la normale
   * voulue que de tête, contour par contour.
   */
  private triangle(g: GroupeLocal, ids: [number, number, number], pts: [V3, V3, V3], n: V3) {
    const [a, b, c] = pts;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const x = u[1] * v[2] - u[2] * v[1];
    const y = u[2] * v[0] - u[0] * v[2];
    const z = u[0] * v[1] - u[1] * v[0];
    // Deux coins au même endroit : rien à montrer, rien à envoyer.
    if (x * x + y * y + z * z < 1e-20) return;
    if (x * n[0] + y * n[1] + z * n[2] >= 0) g.i.push(ids[0], ids[1], ids[2]);
    else g.i.push(ids[0], ids[2], ids[1]);
  }

  /**
   * UNE FACETTE PLANE ET CONVEXE — l'avant d'une plaque autour de ses
   * fenêtres, le fond d'un puits de prise, le verre d'une porte de tableau.
   * Une boîte n'a que des faces pleines ; une plaque a des TROUS, et c'est
   * par eux qu'on reconnaît ce qu'elle porte.
   */
  polygone(pts: V3[], n: V3, mat: Matiere, couleur: string) {
    if (pts.length < 3) return;
    const g = this.groupe(mat, couleur);
    const ids = pts.map((p) => this.sommet(g, p[0], p[1], p[2], n[0], n[1], n[2]));
    for (let k = 1; k + 1 < pts.length; k++) {
      this.triangle(g, [ids[0], ids[k], ids[k + 1]], [pts[0], pts[k], pts[k + 1]], n);
    }
  }

  /**
   * UNE BANDE entre deux contours de même nombre de points — le flanc d'une
   * plaque, son biseau, la paroi d'un puits. Chaque point porte sa normale :
   * la lumière glisse le long d'un bord arrondi au lieu de s'y casser.
   * `jours` : la part de jour que reçoit chaque contour (l'ombre d'une lèvre).
   */
  bande(a: V3[], b: V3[], na: V3[], nb: V3[], mat: Matiere, couleur: string, ferme = true, jours: [number, number] = [1, 1]) {
    const n = Math.min(a.length, b.length);
    if (n < 2) return;
    const g = this.groupe(mat, couleur);
    const jour = this.creux;
    this.creux = jour * jours[0];
    const ia = a.slice(0, n).map((p, k) => this.sommet(g, p[0], p[1], p[2], na[k][0], na[k][1], na[k][2]));
    this.creux = jour * jours[1];
    const ib = b.slice(0, n).map((p, k) => this.sommet(g, p[0], p[1], p[2], nb[k][0], nb[k][1], nb[k][2]));
    this.creux = jour;
    const fin = ferme ? n : n - 1;
    for (let k = 0; k < fin; k++) {
      const k2 = (k + 1) % n;
      const m: V3 = [
        na[k][0] + na[k2][0] + nb[k][0] + nb[k2][0],
        na[k][1] + na[k2][1] + nb[k][1] + nb[k2][1],
        na[k][2] + na[k2][2] + nb[k][2] + nb[k2][2],
      ];
      this.triangle(g, [ia[k], ia[k2], ib[k2]], [a[k], a[k2], b[k2]], m);
      this.triangle(g, [ia[k], ib[k2], ib[k]], [a[k], b[k2], b[k]], m);
    }
  }

  finir(): ModeleLocal {
    const groupes = [...this.groupes.values()].filter((g) => g.i.length > 0);
    return { groupes, triangles: groupes.reduce((n, g) => n + g.i.length / 3, 0) };
  }
}

// ---------------------------------------------------------------- outils

export const borne = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/* eslint-disable no-bitwise -- un hachage et un générateur pseudo-aléatoire : du calcul sur 32 bits */
/** Un hasard REPRODUCTIBLE : le même meuble garde les mêmes livres. */
export function graineDe(texte: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* eslint-enable no-bitwise */

export interface Gabarit {
  W: number;
  D: number;
  H: number;
}

export interface Commande {
  categorie: string;
  modele: string;
  /** La teinte relevée au scan : elle habille le tissu, ou le corps. */
  teinte?: string;
  /**
   * LE DESSUS ET LES CÔTÉS RELEVÉS, chacun sa couleur : le plateau d'une
   * table, le dessus d'un buffet ont la leur ; façades et montants l'autre.
   */
  dessus?: string;
  cotes?: string;
  /** Les coussins, les plaids et les oreillers, quand une ambiance les accorde. */
  accent?: string;
  second?: string;
  /** Le bois d'une chaise ou d'un cadre de lit, sous leur tissu. */
  bois?: string;
  /** Les précisions de RoomPlan (iOS 17) : « SofaType:lShaped »… */
  attributs: string[];
  hasard: () => number;
  /** Posé en hauteur (son dessous à 30 cm du sol ou plus) : il tient au mur. */
  suspendu?: boolean;
  /**
   * Accroché au mur : son dessous à 90 cm du sol ou plus — aucun meuble ne
   * porte une télé si haut (voir `television`).
   */
  auMur?: boolean;
}

/** L'appareil glissé sous le plan de travail de ses voisins : « SousPlan:oui » parmi ses précisions. */
export const SOUS_PLAN = 'SousPlan';

export const attribut = (c: Commande, type: string): string | undefined => {
  const t = type.toLowerCase();
  for (const a of c.attributs) {
    const [k, v] = a.split(':');
    if ((k ?? '').toLowerCase() === t) return (v ?? '').toLowerCase();
  }
  return undefined;
};

/**
 * UNE PORTE — son huisserie, son vantail, ses deux poignées.
 *
 * Relevé du patron : « ajoute des portes 3D lors des ouvrants portes ; si
 * rien derrière, la porte doit être fermée ». Le gabarit est celui de la
 * baie : W sa largeur, D l'épaisseur du mur, H sa hauteur. Le vantail
 * pivote autour de son gond (`PorteGond` : gauche = −x, droite = +x), de
 * `PorteAngle` degrés, vers le côté `PorteSens` (+1 : +z local, la normale du
 * mur). Fermé, il se tient dans l'épaisseur du mur.
 *
 * À DEUX VANTAUX (`PorteVantaux:2`) : chacun de son tableau jusqu'au milieu,
 * comme sur le plan. `PorteAngle` est celui du vantail de `PorteGond`,
 * `PorteAngle2` celui d'en face.
 *
 * LE MODÈLE (`PorteModele`, voir `modelesOuvertures`) : `vitree` et `entree`
 * changent le vantail ; `galandage` et `coulissante` le font glisser de
 * `PorteGlisse` pour cent de sa largeur vers `PorteGond` ; `garage` et
 * `placard` ont leur propre façade. À deux vantaux, ce qui glisse s'écarte :
 * chacun sa moitié, `PorteGlisse` et `PorteGlisse2`, une poignée cuvette chacun.
 */
function porte3d(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const angleDe = (cle: string) => ((Number(attribut(c, cle) ?? 0) || 0) * Math.PI) / 180;
  const double = attribut(c, 'PorteVantaux') === '2';
  const premier: 1 | -1 = attribut(c, 'PorteGond') === 'droite' ? 1 : -1;
  const sens = attribut(c, 'PorteSens') === '-1' ? -1 : 1;
  const modele = attribut(c, 'PorteModele');
  if (modele === 'garage') return porteDeGarage3d(a, { W, D, H }, c);
  if (modele === 'placard') return placard3d(a, { W, D, H }, c);
  const coulisse = modele === 'coulissante' || modele === 'galandage';
  const teinte = c.teinte ?? TEINTES.laque;
  /*
    LA LARGEUR DEMANDÉE EST CELLE OÙ L'ON PASSE — relevé du patron : « beaucoup
    trop fine ». Cinq centimètres d'huisserie de chaque côté laissaient 73 à une
    porte de 83. Elle se pose dans le mur, comme un vrai bloc-porte : deux
    centimètres se voient dans la baie, le reste est sous le chambranle.
  */
  const cadre = 0.02;
  const prof = D + 0.012;
  // L'huisserie : deux montants et une traverse, un rien plus épais que le mur.
  for (const x of [-1, 1] as const) {
    const [m0, m1] = [x * (W / 2 - cadre), x * (W / 2)];
    if (modele === 'galandage' && (double || x === premier)) {
      // Là où le panneau rentre dans le mur, le montant se fend pour le laisser passer.
      for (const z of [-1, 1]) a.boite(m0, m1, 0, H, z * 0.028, (z * prof) / 2, 'laque', teinte);
      a.boite(x * (W / 2 - 0.003), m1, 0, H, -0.028, 0.028, 'noir', JOINT);
      // Ses joints brosse, de part et d'autre du vantail : la poussière reste dehors.
      for (const z of [-1, 1]) a.boite(x * (W / 2 - cadre - 0.002), x * (W / 2 - cadre + 0.006), 0, H - cadre, z * 0.0215, z * 0.0285, 'noir', BROSSE, { sans: ['bas', 'haut'] });
    } else a.boite(m0, m1, 0, H, -prof / 2, prof / 2, 'laque', teinte);
  }
  a.boite(-W / 2, W / 2, H - cadre, H, -prof / 2, prof / 2, 'laque', teinte);
  // Le chambranle, des deux côtés du mur : il couvre le joint de la maçonnerie, et laisse voir le chant de l'huisserie.
  const lCh = CHAMBRANLE;
  const dCh = 0.008;
  for (const z of [-1, 1]) {
    const z0 = z * (prof / 2 - 0.004);
    const z1 = z * (prof / 2 + 0.01);
    for (const x of [-1, 1]) a.boite(x * (W / 2 - dCh), x * (W / 2 + lCh), 0, H + lCh, z0, z1, 'laque', teinte, { r: 0.004, sans: ['bas', z < 0 ? 'arriere' : 'avant'] });
    a.boite(-W / 2 + dCh, W / 2 - dCh, H - dCh, H + lCh, z0, z1, 'laque', teinte, { r: [0, 0.004, 0.004], sans: ['gauche', 'droite', z < 0 ? 'arriere' : 'avant'] });
  }
  // La feuillure : l'ombre du jeu autour d'un vantail fermé, vue des deux côtés.
  if (Math.abs(angleDe('PorteAngle')) < 0.02 && !double && !coulisse) {
    const [xj, yj] = [W / 2 - cadre, H - cadre];
    for (const z of [-0.012, 0.012]) {
      for (const [x0, x1, y0, y1] of [[-xj, -xj + 0.005, 0, yj], [xj - 0.005, xj, 0, yj], [-xj, xj, yj - 0.006, yj]]) {
        a.polygone([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, Math.sign(z)], 'noir', JOINT);
      }
    }
  }
  // Chaque vantail, autour de son gond.
  const e = 0.04;
  const passage = W - 2 * cadre;
  const largeur = Math.max(0.2, (double ? passage / 2 : passage) - 0.009);
  const hV = Math.max(0.3, H - cadre - 0.01);
  if (coulisse) {
    // Le panneau, rangé d'autant qu'il est ouvert ; sa poignée cuvette des deux côtés.
    const surMur = modele === 'coulissante';
    const zP = surMur ? sens * (D / 2 + 0.045) : 0;
    const yR = H + 0.085;
    const jour = surMur ? W : passage;
    /** Le mur libre de ce côté (voir `buildScene`), et le débord du panneau sur le nu de la baie. */
    const place = (versT: 1 | -1): number => {
      const dit = attribut(c, 'PorteLogement')?.split('/')[versT < 0 ? 0 : 1];
      return dit === undefined ? Infinity : Number(dit) / 100 + (surMur ? 0.03 : 0);
    };
    /** Un panneau : le bord `versT` qu'il gagne en s'ouvrant, son centre fermé, sa largeur, sa course. */
    const panneau = (versT: 1 | -1, x0: number, l: number, course: number, cle: string) => {
      const part = borne((Number(attribut(c, cle) ?? 0) || 0) / 100, 0, 1);
      const x = x0 + versT * part * course;
      // Il s'arrête où le mur s'arrête, ou au premier meuble : rien ne ressort de l'autre côté de l'angle.
      const logement = place(versT);
      const [p0, p1] = [Math.max(x - l / 2, -W / 2 - logement), Math.min(x + l / 2, W / 2 + logement)];
      a.boite(p0, p1, 0.008, 0.008 + (surMur ? H + 0.02 : hV), zP - e / 2, zP + e / 2, 'laque', teinte, { r: 0.004 });
      const xp = x - versT * (l / 2 - 0.07);
      if (xp > p0 && xp < p1) for (const cote of [-1, 1]) {
        const zf = zP + cote * (e / 2);
        if (surMur) {
          a.boite(xp - 0.013, xp + 0.013, 0.94, 1.16, zf - cote * 0.001, zf + cote * 0.012, 'noir', TEINTES.noir, { r: 0.003 });
          continue;
        }
        // Dans le mur, rien ne dépasse : une cuvette, son bord d'acier à fleur et son creux.
        a.boite(xp - 0.025, xp + 0.025, 0.97, 1.13, zf - cote * 0.001, zf + cote * 0.0015, 'inox', TEINTES.inox, { r: 0.0008 });
        a.boite(xp - 0.018, xp + 0.018, 0.985, 1.115, zf + cote * 0.0012, zf + cote * 0.0022, 'noir', JOINT, { r: 0.0004 });
      }
      if (!surMur && p1 - p0 > 0.05) {
        // Le tirage de chant : rentrée, c'est par là qu'on la reprend.
        const xc = x - versT * (l / 2);
        a.boite(xc - versT * 0.0004, xc + versT * 0.002, 0.99, 1.11, -0.009, 0.009, 'inox', TEINTES.inox);
      }
      if (!surMur) return;
      // Ses deux galets sur le rail.
      for (const k of [-0.32, 0.32]) {
        if (x + k * l < p0 || x + k * l > p1) continue;
        a.boite(x + k * l - 0.014, x + k * l + 0.014, H - 0.06, yR + 0.02, zP + sens * 0.02, zP + sens * 0.028, 'noir', TEINTES.noir, { r: 0.003 });
        a.tube([x + k * l, yR + 0.03, zP + sens * 0.006], [x + k * l, yR + 0.03, zP + sens * 0.03], 0.034, 0.034, 'noir', TEINTES.noir, { seg: 16 });
      }
    };
    if (double) {
      // Chacun ferme sa moitié ; fermés, un filet d'ombre les sépare.
      const l = surMur ? W / 2 + 0.028 : passage / 2 + 0.008;
      for (const v of [premier, -premier as 1 | -1]) panneau(v, v * (l / 2 + 0.002), l, jour / 2, v === premier ? 'PorteGlisse' : 'PorteGlisse2');
    } else panneau(premier, 0, surMur ? W + 0.06 : passage + 0.02, jour, 'PorteGlisse');
    // Le rail apparent, du bord de la baie au bout de la course ; un seul pour deux panneaux.
    if (surMur) {
      const bout = (v: 1 | -1, course: number) => v * (W / 2 + Math.min(course + 0.05, Math.max(0.05, place(v))));
      const [r0, r1] = double ? [bout(-1, W / 2), bout(1, W / 2)] : [premier * -(W / 2 + 0.05), bout(premier, W)];
      a.boite(r0, r1, yR - 0.018, yR + 0.018, zP - 0.006, zP + 0.006, 'noir', TEINTES.noir, { r: 0.003 });
    }
    return;
  }
  const vantail = (gond: 1 | -1, angle: number) => {
    const xg = gond * (W / 2 - cadre);
    a.avec(tourner('y', gond * sens * angle, [xg, 0, 0]), () => {
      const x0 = xg - gond * 0.0045;
      const x1 = xg - gond * largeur;
      if (modele === 'vitree') verriere(a, Math.min(x0, x1), Math.max(x0, x1), 0.008, 0.008 + hV, e, teinte);
      else a.boite(x0, x1, 0.008, 0.008 + hV, -e / 2, e / 2, 'laque', teinte, { r: 0.004 });
      if (modele === 'entree') {
        // Vue des deux côtés : un jour vertical dépoli près du gond, trois joints creux.
        const xj = xg - gond * (largeur * 0.24);
        for (const cote of [-1, 1]) {
          const zf = cote * (e / 2);
          a.boite(xj - 0.055, xj + 0.055, 0.28, hV - 0.22, zf - cote * 0.002, zf + cote * 0.004, 'ecran', TEINTES.depoli, { r: 0.002 });
          for (const y of [0.25, 0.5, 0.75]) {
            const [j0, j1] = [xj - gond * 0.09, x1 + gond * 0.02];
            a.boite(j0, j1, hV * y - 0.003, hV * y + 0.003, zf - cote * 0.001, zf + cote * 0.001, 'noir', JOINT);
          }
        }
        // La barre de tirage, du côté où la porte ne s'ouvre pas : le dehors.
        const zb = -sens * (e / 2);
        const xb = xg - gond * (largeur - 0.09);
        for (const y of [0.75, 1.45]) a.tube([xb, y, zb], [xb, y, zb - sens * 0.05], 0.008, 0.008, 'inox', TEINTES.inox, { seg: 8 });
        a.tube([xb, 0.6, zb - sens * 0.055], [xb, 1.6, zb - sens * 0.055], 0.014, 0.014, 'inox', TEINTES.inox, { seg: 12 });
      }
      // Les poignées, une de chaque côté, à 1,05 m, à l'opposé du gond.
      const xp = xg - gond * (largeur - 0.065);
      const yp = Math.min(1.05, hV * 0.5);
      for (const cote of [-1, 1]) {
        // Dehors, la porte d'entrée a sa barre de tirage.
        if (modele === 'entree' && cote === -sens) continue;
        const zr = cote * (e / 2 + 0.002);
        a.boite(xp - 0.018, xp + 0.018, yp - 0.07, yp + 0.07, zr, zr + cote * 0.008, 'chrome', TEINTES.chrome, { r: 0.004 });
        a.tube([xp, yp + 0.03, zr], [xp, yp + 0.03, zr + cote * 0.05], 0.009, 0.009, 'chrome', TEINTES.chrome, { seg: 10 });
        a.tube([xp, yp + 0.03, zr + cote * 0.05], [xp + gond * 0.12, yp + 0.03, zr + cote * 0.05], 0.009, 0.009, 'chrome', TEINTES.chrome, { seg: 10 });
      }
    });
  };
  vantail(premier, angleDe('PorteAngle'));
  if (double) vantail(premier === 1 ? -1 : 1, angleDe('PorteAngle2'));
}

/** Un vantail vitré à petits bois : un cadre fin, une traverse à mi-jambe, huit carreaux. */
function verriere(a: Atelier, x0: number, x1: number, y0: number, y1: number, e: number, teinte: string) {
  const m = 0.055;
  const fin = 0.018;
  const z = e / 2;
  a.boite(x0, x0 + m, y0, y1, -z, z, 'laque', teinte, { r: 0.003 });
  a.boite(x1 - m, x1, y0, y1, -z, z, 'laque', teinte, { r: 0.003 });
  a.boite(x0 + m, x1 - m, y1 - m, y1, -z, z, 'laque', teinte, { r: 0.003 });
  a.boite(x0 + m, x1 - m, y0, y0 + 0.11, -z, z, 'laque', teinte, { r: 0.003 });
  const [xa, xb, ya, yb] = [x0 + m, x1 - m, y0 + 0.11, y1 - m];
  const xm = (xa + xb) / 2;
  a.boite(xm - fin / 2, xm + fin / 2, ya, yb, -z * 0.7, z * 0.7, 'laque', teinte);
  for (const k of [1, 2, 3]) {
    const y = ya + ((yb - ya) * k) / 4;
    a.boite(xa, xb, y - fin / 2, y + fin / 2, -z * 0.7, z * 0.7, 'laque', teinte);
  }
  a.boite(xa, xb, ya, yb, -0.004, 0.004, 'verre', TEINTES.vitreClaire);
}

/** La porte de garage sectionnelle : quatre panneaux, un rang de hublots en haut. */
function porteDeGarage3d(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const teinte = c.teinte ?? TEINTES.laque;
  const cadre = Math.min(0.06, W * 0.05);
  a.boite(-W / 2, -W / 2 + cadre, 0, H, -D / 2, D / 2, 'laque', teinte);
  a.boite(W / 2 - cadre, W / 2, 0, H, -D / 2, D / 2, 'laque', teinte);
  a.boite(-W / 2, W / 2, H - cadre, H, -D / 2, D / 2, 'laque', teinte);
  const [x0, x1, hP] = [-W / 2 + cadre, W / 2 - cadre, (H - cadre) / 4];
  for (let k = 0; k < 4; k++) {
    // Le jeu entre deux panneaux fait la ligne d'ombre qui les dit.
    a.boite(x0, x1, k * hP + 0.006, (k + 1) * hP - 0.006, -0.022, 0.022, 'laque', teinte, { r: 0.008 });
    if (k > 0) a.boite(x0, x1, k * hP - 0.006, k * hP + 0.006, -0.012, 0.012, 'noir', JOINT);
  }
  const n = Math.max(2, Math.round((x1 - x0) / 0.58));
  const pas = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const xm = x0 + (i + 0.5) * pas;
    const ym = 3.5 * hP;
    a.boite(xm - pas * 0.36, xm + pas * 0.36, ym - hP * 0.24, ym + hP * 0.24, -0.026, 0.026, 'ecran', TEINTES.depoli, { r: 0.004 });
  }
  for (const cote of [-1, 1]) a.boite(-0.07, 0.07, hP * 0.5 - 0.012, hP * 0.5 + 0.012, cote * 0.02, cote * 0.045, 'noir', TEINTES.noir, { r: 0.004 });
}

/**
 * LA FAÇADE DE PLACARD, comme sur la photo du patron : des panneaux pleins sur
 * deux rails, un fin profilé d'aluminium à chaque bord pour les tirer, un
 * bandeau contre le plafond qui cache le rail, et de chaque côté le jour
 * sombre d'un panneau qui ne ferme jamais tout à fait. Aucune poignée.
 * `PortePanneaux` : leur nombre ; `PorteMiroir` : l'un d'eux est un miroir.
 * `PorteBattant` : des portes qui battent, fermées, une barre fine chacune.
 */
function placard3d(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const teinte = c.teinte ?? TEINTES.laque;
  const miroir = attribut(c, 'PorteMiroir') === '1';
  const devant = attribut(c, 'PorteSens') === '-1' ? -1 : 1;
  const prof = Math.min(D, 0.09);
  /*
    TROIS HAUTEURS PAR PANNEAU. La visite pose le jour sommet par sommet : avec
    deux rangs seulement, l'ombre de l'angle du sol montait jusqu'au plafond.
  */
  const plein = (x0: number, x1: number, y0: number, y1: number, z: number, e: number, k: number, n: number, bords: ('gauche' | 'droite')[]) => {
    const glace = miroir && aLeMiroir(k, n);
    const rangs = y1 - y0 > 1 ? [y0, y0 + 0.3, y1 - 0.3, y1] : [y0, y1];
    for (let r = 0; r + 1 < rangs.length; r++) {
      const sans: ('bas' | 'haut' | 'gauche' | 'droite')[] = ['bas', ...bords, ...(r + 2 < rangs.length ? (['haut'] as const) : [])];
      a.boite(x0, x1, rangs[r], rangs[r + 1], z - e, z + e, glace ? 'miroir' : 'laque', glace ? TEINTES.chrome : teinte, { sans });
    }
  };
  if (attribut(c, 'PorteBattant') === '1') {
    const n = Math.max(1, Number(attribut(c, 'PortePanneaux')) || 2);
    const bord = Math.min(0.03, W * 0.04);
    const z = devant * (prof / 2 - 0.011);
    for (const x of [-1, 1]) a.boite(x * (W / 2 - bord), x * (W / 2), 0, H, -prof / 2, prof / 2, 'laque', teinte, { r: 0.003, sans: ['bas'] });
    a.boite(-W / 2 + bord, W / 2 - bord, H - bord, H, -prof / 2, prof / 2, 'laque', teinte, { sans: ['gauche', 'droite'] });
    // Le noir des joints, trois millimètres sous la face : de biais, ils se lisent tous pareil.
    a.boite(-W / 2 + bord, W / 2 - bord, 0.002, H - bord, z + devant * 0.007 - 0.0005, z + devant * 0.007 + 0.0005, 'noir', JOINT, { sans: ['bas', 'haut', 'gauche', 'droite'] });
    const l = (W - 2 * bord) / n;
    for (let k = 0; k < n; k++) {
      const x0 = -W / 2 + bord + k * l;
      plein(x0 + 0.002, x0 + l - 0.002, 0.012, H - bord - 0.003, z, 0.01, k, n, []);
      // Elles s'ouvrent dos à dos : les barres se font face.
      const x = k % 2 === 0 ? x0 + l - 0.045 : x0 + 0.045;
      const f = z + devant * 0.01;
      a.boite(x - 0.006, x + 0.006, 0.95, 1.15, f + devant * 0.018 - 0.005, f + devant * 0.018 + 0.005, 'inox', TEINTES.inoxBrosse, { r: 0.003 });
      for (const y of [0.98, 1.12]) a.boite(x - 0.004, x + 0.004, y - 0.004, y + 0.004, Math.min(f, f + devant * 0.015), Math.max(f, f + devant * 0.015), 'inox', TEINTES.inoxBrosse, { sans: ['avant', 'arriere'] });
    }
    return;
  }
  const n = Math.max(2, Number(attribut(c, 'PortePanneaux')) || 2);
  const cadre = 0.022;
  const jeu = Math.min(0.014, W * 0.02);
  const bandeau = 0.085;
  a.boite(-W / 2, W / 2, 0, 0.01, -prof / 2, prof / 2, 'inox', TEINTES.inoxBrosse, { sans: ['bas', 'gauche', 'droite'] });
  a.boite(-W / 2, W / 2, H - bandeau, H, -prof / 2, prof / 2, 'laque', teinte, { r: 0.003 });
  for (const x of [-1, 1]) a.boite(x * (W / 2 - 0.05), x * (W / 2), 0.01, H - bandeau, -0.002, 0.002, 'noir', JOINT, { sans: ['bas', 'haut', 'gauche', 'droite'] });
  const pas = W / n;
  for (let k = 0; k < n; k++) {
    const [x0, x1] = [k === 0 ? -W / 2 + jeu : -W / 2 + k * pas - 0.02, k === n - 1 ? W / 2 - jeu : -W / 2 + (k + 1) * pas + 0.02];
    // Le panneau de devant est du côté de la pièce.
    const z = (k % 2 === 0 ? devant : -devant) * prof * 0.24;
    const [y0, y1] = [0.014, H - bandeau - 0.004];
    for (const x of [x0, x1 - cadre]) a.boite(x, x + cadre, y0, y1, z - 0.013, z + 0.013, 'inox', TEINTES.inoxBrosse, { r: 0.004, sans: ['bas', 'haut'] });
    plein(x0 + cadre, x1 - cadre, y0, y1, z, 0.009, k, n, ['gauche', 'droite']);
  }
}

/** Un hublot : un anneau, son vitrage, et la lèvre qui couvre le joint des deux côtés. */
function hublot3d(a: Atelier, { W, D, H }: Gabarit, vitre: string, matVitre: Matiere) {
  const R = Math.min(W, H) / 2;
  const [sx, sz] = [W / 2 / R, H / 2 / R];
  // Tourné autour de la verticale, puis redressé : son axe devient celui du mur.
  a.avec(tourner('x', -Math.PI / 2, [0, H / 2, 0]), () => {
    const y = H / 2;
    const p = D / 2 + 0.012;
    a.tour(
      [
        [R - 0.055, y - p, true], [R + 0.03, y - p, true], [R + 0.03, y - D / 2, true], [R + 0.002, y - D / 2, true],
        [R + 0.002, y + D / 2, true], [R + 0.03, y + D / 2, true], [R + 0.03, y + p, true], [R - 0.055, y + p, true], [R - 0.055, y - p, true],
      ],
      0, 0, 'laque', TEINTES.laque, { seg: 40, sx, sz },
    );
    a.tour([[0, y - 0.01], [R - 0.05, y - 0.01, true], [R - 0.05, y + 0.01, true], [0, y + 0.01]], 0, 0, matVitre, vitre, { seg: 40, sx, sz });
  });
}

/** Un rectangle debout : gauche, droite, bas, haut. Et un nombre par côté, dans cet ordre. */
type Cadre = [number, number, number, number];
type Cotes4 = [number, number, number, number];
/**
 * L'ANNEAU D'UN CADRE, de `de` (à la profondeur `z`) à `vers` (à `zVers`) : huit triangles, coupés d'onglet. `vu` dit
 * de quel côté il regarde (+1 : +z) ; à zéro, c'est un flanc : il regarde le
 * milieu du cadre. `jours` : ce que chaque côté reçoit du jour ; l'ombre d'une traverse haute, d'un joint.
 */
function moulure(a: Atelier, de: Cadre, vers: Cadre, z: number, zVers: number, vu: number, jours: Cotes4, mat: Matiere, couleur: string) {
  const coins = ([x0, x1, y0, y1]: Cadre, zz: number): V3[] => [[x0, y0, zz], [x0, y1, zz], [x1, y1, zz], [x1, y0, zz]];
  const [A, B] = [coins(de, z), coins(vers, zVers)];
  const pente = Math.abs(zVers - z);
  // Gauche, haut, droite, bas : chacun vers le milieu du cadre.
  const dedans: V3[] = [[1, 0, 0], [0, -1, 0], [-1, 0, 0], [0, 1, 0]];
  for (const [k, cote] of [0, 3, 1, 2].entries()) {
    const k2 = (k + 1) % 4;
    const large = Math.abs(vers[cote] - de[cote]);
    if (large < 1e-6 && pente < 1e-6) continue;
    const l = Math.hypot(large, pente);
    const [nd, nz] = [pente / l, large / l];
    const n: V3 = [dedans[k][0] * nd, dedans[k][1] * nd, vu * nz];
    a.dansLOmbre(jours[cote], () => a.polygone([A[k], A[k2], B[k2], B[k]], n, mat, couleur));
  }
}

/**
 * UNE FENÊTRE, UNE PORTE-FENÊTRE, UNE BAIE COULISSANTE — son dormant, ses
 * vantaux, leurs vitrages au bleu du dehors, la crémone côté pièce.
 *
 * Relevé du patron : « fais aussi un 3D pour les ouvrants baie et fenêtres,
 * avec le bleu de dehors pour les espaces vitrés ». Le gabarit est celui de
 * la baie : W sa largeur, D l'épaisseur du mur, H sa hauteur. La menuiserie
 * se pose côté pièce dans l'épaisseur (`FenetreSens` : +1, la pièce est en
 * +z local), comme on la pose chez nous, et reste FERMÉE :
 *   — `fenetre` : un ou deux vantaux à la française, la crémone au milieu ;
 *   — `portefenetre` : la même, jusqu'au sol, un soubassement plus haut et
 *     un seuil plat ;
 *   — `coulissant` : deux vantaux sur deux rails qui se recouvrent, une
 *     poignée cuvette sur chaque montant extérieur.
 */
function fenetre3d(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const type = attribut(c, 'FenetreType') ?? 'fenetre';
  const sens = attribut(c, 'FenetreSens') === '-1' ? -1 : 1;
  const vantaux = Math.max(1, Math.min(4, Math.round(Number(attribut(c, 'Vantaux') ?? 1) || 1)));
  // Vu du dehors (la maquette), un verre clair qu'on traverse du regard ;
  // vu du dedans (la visite), le jour bleu.
  const clair = attribut(c, 'Vitrage') === 'clair';
  const vitre = clair ? TEINTES.vitreClaire : c.teinte ?? TEINTES.ciel;
  const matVitre: Matiere = clair ? 'verre' : 'vitrage';
  if (type === 'hublot') return hublot3d(a, { W, D, H }, vitre, matVitre);
  const blanc = TEINTES.laque;
  const auSol = type === 'portefenetre' || type === 'coulissant';
  // Le dormant : un cadre de cinq centimètres, côté pièce dans l'épaisseur.
  const dorm = Math.min(0.055, W * 0.08, H * 0.08);
  const pD = Math.min(0.07, Math.max(0.035, D * 0.7));
  const zc = sens * Math.max(0, D / 2 - pD / 2 - 0.015);
  const z0 = zc - pD / 2;
  const z1 = zc + pD / 2;
  const bas = auSol ? 0.02 : dorm;
  /*
    LE DORMANT ENTRE DANS LA MAÇONNERIE — relevé du patron : « il y a un
    espace sur les côtés des ouvrants, on voit l'intérieur depuis
    l'extérieur ». Bord à bord avec le tableau, l'arrondi de ses arêtes et le
    moindre écart d'arrondi des calculs laissaient passer le jour. Comme sur
    un chantier, il est scellé : ses montants filent d'un centimètre dans le
    tableau, sa traverse basse dans l'allège — là où personne ne les voit.
    Pas en haut : une baie montée jusqu'au plafond n'a pas de linteau, le
    dormant sortirait au-dessus du mur.
  */
  const scelle = 0.01;
  const pied = auSol ? 0 : -scelle;
  /** La face du dormant qui regarde la pièce, celle qui regarde la rue. */
  const [zDedans, zDehors] = [zc + sens * (pD / 2), zc - sens * (pD / 2)];
  const mur: Cadre = [-W / 2 - scelle, W / 2 + scelle, pied, H];
  const trou: Cadre = [-W / 2 + dorm, W / 2 - dorm, bas, H - dorm];
  const cadre = (de: Cadre, vers: Cadre, z: number, zVers: number, vu: number, jours: Cotes4 = [1, 1, 1, 1], mat: Matiere = 'laque', couleur = blanc) => moulure(a, de, vers, z, zVers, vu, jours, mat, couleur);
  cadre(mur, trou, zDedans, zDedans, sens);
  cadre(mur, trou, zDehors, zDehors, -sens);
  cadre(trou, trou, zDedans, zDehors, 0, [0.9, 0.9, 1, 0.8]);
  // Le seuil d'une porte-fenêtre : du métal, couché devant les vantaux.
  if (auSol) a.boite(-W / 2 + dorm, W / 2 - dorm, 0, bas, z0 - 0.002, z1 + 0.002, 'inox', TEINTES.inox);
  const xi0 = -W / 2 + dorm;
  const xi1 = W / 2 - dorm;
  const yi0 = bas;
  const yi1 = H - dorm;
  if (xi1 - xi0 < 0.1 || yi1 - yi0 < 0.1) return;

  /*
    UN VANTAIL SE LIT À SES LIGNES, pas à ses volumes : blanc sur blanc en plein jour, dormant et vantail ne
    faisaient qu'un aplat. Ce qu'on voit d'une vraie fenêtre : le joint d'ombre entre l'ouvrant et le dormant
    qu'il recouvre, la parclose en biais qui tient la vitre, et le joint gris tout autour du verre. Quatre
    anneaux d'une même matière, l'ombre dans leurs sommets : ni dessin, ni triangle de plus que les quatre
    planches d'avant. `joints` : l'épaisseur du joint d'ombre sur chaque côté (rien entre deux vantaux, sauf un).
  */
  const flanc = ([x0, x1, y0, y1]: Cadre, zA: number, zB: number) => {
    // Le chant de l'ouvrant, vu de biais depuis la pièce.
    const [lo, hi] = [Math.min(zA, zB), Math.max(zA, zB)];
    a.dansLOmbre(0.7, () => a.boite(x0, x1, y0, y1, lo, hi, 'laque', blanc, { sans: ['avant', 'arriere'] }));
  };
  const vantail = (x0: number, x1: number, y0: number, y1: number, zFace: number, zDos: number, soubassement: number, joints: Cotes4) => {
    const p = Math.min(0.06, (x1 - x0) * 0.16);
    const pb = Math.max(p, soubassement);
    const dans = (k: number): Cadre => [x0 + k, x1 - k, y0 + (pb - p) + k, y1 - k];
    const tour: Cadre = [x0, x1, y0, y1];
    const bord: Cadre = [x0 + joints[0], x1 - joints[1], y0 + joints[2], y1 - joints[3]];
    const biais = Math.min(0.016, p * 0.3);
    const zVerre = zFace - sens * 0.012;
    flanc(tour, zDedans, zFace);
    cadre(tour, bord, zFace, zFace, sens, [0.5, 0.5, 0.5, 0.5]);
    cadre(bord, dans(p - biais), zFace, zFace, sens);
    cadre(dans(p - biais), dans(p), zFace, zVerre, sens, [0.86, 0.9, 0.97, 0.78]);
    cadre(dans(p), dans(p + 0.006), zVerre, zVerre, sens, [0.3, 0.3, 0.3, 0.3]);
    // Du dehors : l'ouvrant, en retrait du dormant, et sa vitre au fond de sa feuillure.
    cadre(tour, dans(p), zDos, zDos, -sens);
    cadre(dans(p), dans(p), zDos, zVerre, 0, [0.9, 0.9, 1, 0.8]);
    const v = dans(p);
    a.boite(v[0], v[1], v[2], v[3], zVerre - sens * 0.02, zVerre - sens * 0.0006, matVitre, vitre, { sans: ['gauche', 'droite', 'bas', 'haut'] });
  };
  // La poignée, côté pièce, à hauteur de main.
  const yMain = auSol ? Math.min(1.05, (yi0 + yi1) / 2) : (yi0 + yi1) / 2;
  const cremone = (x: number, zFace: number) => {
    // Du métal satiné, comme les poignées de porte : blanche sur un cadre blanc, on ne la voyait pas.
    const [m, t]: [Matiere, string] = ['inox', TEINTES.inox];
    a.boite(x - 0.014, x + 0.014, yMain - 0.035, yMain + 0.035, zFace, zFace + sens * 0.009, m, t, { sans: [sens > 0 ? 'arriere' : 'avant'] });
    a.tube([x, yMain, zFace + sens * 0.009], [x, yMain, zFace + sens * 0.042], 0.008, 0.008, m, t, { seg: 6, bouts: 'aucun' });
    a.boite(x - 0.009, x + 0.009, yMain - 0.115, yMain + 0.01, zFace + sens * 0.036, zFace + sens * 0.05, m, t, { r: 0.004 });
  };

  if (type === 'coulissant') {
    // Deux rails ; les panneaux s'y rangent un sur deux et se recouvrent de quatre centimètres.
    const n = Math.max(2, vantaux);
    const recouvre = 0.04;
    const ep = 0.035;
    const pas = (xi1 - xi0) / n;
    const rail = (k: number) => zc + sens * (k % 2 === 0 ? -0.02 : 0.02);
    for (let k = 0; k < n; k++) {
      const zk = rail(k);
      vantail(xi0 + k * pas - (k > 0 ? recouvre / 2 : 0), xi0 + (k + 1) * pas + (k < n - 1 ? recouvre / 2 : 0), yi0, yi1, zk + sens * (ep / 2), zk - sens * (ep / 2), 0.08, [0.004, 0.004, 0.004, 0.004]);
    }
    // Les poignées cuvettes, sur les montants extérieurs, côté pièce.
    for (const [x, zv] of [
      [xi0 + 0.03, rail(0)],
      [xi1 - 0.03, rail(n - 1)],
    ] as const) {
      const zf = zv + sens * (ep / 2);
      a.boite(x - 0.011, x + 0.011, yMain - 0.13, yMain + 0.13, zf, zf + sens * 0.012, 'inox', TEINTES.inox, { r: 0.004 });
    }
    return;
  }

  // À la française : les vantaux côte à côte, la crémone sur le battement.
  // L'ouvrant recouvre le dormant de huit millimètres, et avance d'un centimètre sur lui.
  const zv = zDedans + sens * 0.01;
  const recouvre = 0.008;
  const pas = (xi1 - xi0 + 2 * recouvre) / vantaux;
  for (let k = 0; k < vantaux; k++) {
    const x = xi0 - recouvre + k * pas;
    vantail(x, x + pas, yi0 - (auSol ? 0 : recouvre), yi1 + recouvre, zv, zc - sens * pD * 0.33, auSol ? 0.13 : 0, [k > 0 ? 0 : 0.004, 0.004, 0.004, 0.004]);
  }
  const xc = vantaux >= 2 ? xi0 + Math.floor(vantaux / 2) * pas + 0.03 : xi1 - 0.035;
  cremone(xc, zv);
}

/** Des pieds ronds, fuselés vers le sol : un par x et par z (un seul z : la rangée de devant). */
export function pieds(
  a: Atelier,
  xs: number[],
  zs: number[],
  y0: number,
  y1: number,
  rHaut: number,
  rBas: number,
  mat: Matiere,
  couleur: string,
) {
  for (const x of xs) for (const z of zs) a.tube([x, y0, z], [x, y1, z], rBas, rHaut, mat, couleur, { seg: 8, bouts: 'bas' });
}

/**
 * CE QUI DÉPASSE D'UNE FAÇADE : une poignée étrier ou un
 * bouton. La façade recule d'autant dans l'emprise : la profondeur relevée
 * d'un meuble se mesure poignées comprises.
 */
export const SAILLIE_POIGNEE = 0.036;
export const SAILLIE_BOUTON = 0.024;

/**
 * UNE POIGNÉE ÉTRIER : une barre plate et ses deux retours, d'une pièce.
 *
 * La barre ronde sur deux plots en retrait coûtait cinquante-six triangles, et
 * ses plots se lisaient comme deux points flottants au-dessus d'elle. L'étrier
 * est ce que l'on pose aujourd'hui : une face plate qui prend le jour, des
 * bouts qui rejoignent la façade. Vingt-six triangles ; vingt sous le mètre
 * vingt-cinq, où son dessous, large d'un centimètre, ne se voit de nulle part :
 * ce qu'on y reprend paie l'ombre des meubles sur leur mur (`ombresAuMur`).
 */
export function poignee(a: Atelier, x: number, y: number, zFace: number, long: number, verticale: boolean, e = 0.005) {
  const d = long / 2;
  const [zAv, zAr] = [zFace - 0.034, zFace - 0.026];
  const [l, h] = verticale ? [e, d] : [d, e];
  const dessous: Cote[] = y < 1.25 ? ['bas'] : [];
  a.boite(x - l, x + l, y - h, y + h, zAv, zAr, 'inox', TEINTES.inox, { sans: ['arriere', ...dessous] });
  for (const s of [-1, 1]) {
    const [u0, u1] = [s * d, s * (d - 0.008)];
    if (verticale) a.boite(x - e, x + e, y + u0, y + u1, zAr, zFace, 'inox', TEINTES.inox, { sans: ['avant', 'arriere', ...dessous] });
    else a.boite(x + u0, x + u1, y - e, y + e, zAr, zFace, 'inox', TEINTES.inox, { sans: ['avant', 'arriere', ...dessous] });
  }
}

/** Un bouton de meuble, rond. */
export function bouton(a: Atelier, x: number, y: number, zFace: number, couleur = TEINTES.noyer, mat: Matiere = 'bois') {
  a.tube([x, y, zFace], [x, y, zFace - 0.022], 0.012, 0.016, mat, couleur, { seg: 10, bouts: 'haut' });
}

// ------------------------------------------------------------ ce qui se compte

/** Les places d'un canapé, d'après la largeur entre ses accoudoirs. */
export const placesDuCanape = (largeurUtile: number) => (largeurUtile > 1.75 ? 3 : 2);
/** Les portes d'une armoire : une par demi-mètre. */
export const portesDArmoire = (W: number) => Math.max(1, Math.round(W / 0.5));
/** Les marches d'un escalier : dix-huit centimètres de hauteur chacune. */
export const marchesDEscalier = (H: number) => borne(Math.round(H / 0.18), 3, 20);

// ------------------------------------------------------------ les modèles

/*
  LE LIT — cadre et pieds de bois, matelas, couette qui retombe, oreillers
  galbés, tête de lit capitonnée en lés, plaid au pied.
*/
function lit(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  if (c.modele.startsWith('litsuperpose')) return litSuperpose(a, { W, D, H }, c);
  if (c.modele.startsWith('litbebe') || (W < 0.8 && D < 1.45)) return berceau(a, { W, D, H }, c);
  const tete = H >= 0.7 ? borne(D * 0.045, 0.06, 0.09) : 0;
  const zT = D / 2 - tete;
  const dessusCouette = tete ? Math.min(0.6, H - 0.18) : H - Math.min(0.12, H * 0.2);
  const dessusMatelas = dessusCouette - 0.045;
  const hCadre = borne(dessusMatelas - 0.22, 0.1, 0.36);
  const hPied = Math.min(0.1, hCadre * 0.45);
  const tissuTete = c.teinte ?? TEINTES.sauge;
  // Le lit coffre : un caisson garni jusqu'au sol, la sangle qui lève le sommier ; pas de pieds.
  const coffre = c.modele === 'litcoffre';
  if (coffre) {
    a.boite(-W / 2 + 0.048, W / 2 - 0.048, 0.012, hCadre, -D / 2 + 0.035, zT, 'tissu', tissuTete, { r: 0.018, seg: 2, sans: ['bas'] });
    a.boite(-0.05, 0.05, hCadre - 0.13, hCadre - 0.03, -D / 2 + 0.028, -D / 2 + 0.036, 'noir', TEINTES.noyer, { r: 0.003 });
  } else {
    // Les pieds et le cadre.
    pieds(a, [-W / 2 + 0.07, W / 2 - 0.07], [-D / 2 + 0.07, zT - 0.07], 0, hPied, 0.024, 0.018, 'bois', c.bois ?? TEINTES.chene);
    // En retrait de près de cinq centimètres : les plis de la couette tombent devant lui, jamais au travers.
    a.boite(-W / 2 + 0.048, W / 2 - 0.048, hPied, hCadre, -D / 2 + 0.035, zT, 'bois', c.bois ?? TEINTES.chene, { r: 0.012 });
  }
  literie(a, { W, D, H }, c, { zT, hCadre, dessusMatelas, dessusCouette, tete: tete > 0, bas: coffre ? hCadre - 0.02 : Math.max(hPied + 0.04, hCadre - 0.1) });
  /*
    LA TÊTE DE LIT, GARNIE EN LÉS DEBOUT. Des boîtes côte à côte laissaient une encoche entre
    chaque lé sur le dessus, comme des touches de piano. Une seule étoffe les couvre, creusée à
    chaque couture et roulée par-dessus le bord.
  */
  const choisie = teteChoisie(c);
  if (tete && choisie) teteDeLit(a, [W, hPied, H, zT, D / 2], choisie, c);
  else if (tete) {
    const les = Math.max(2, Math.round(W / 0.28));
    const col: [number, number, number][] = [[-W / 2, 0.012, 0.9]];
    for (let k = 0; k < les; k++) {
      const [x0, x1] = [-W / 2 + (k * W) / les, -W / 2 + ((k + 1) * W) / les];
      col.push([x0 + 0.02, 0, 1], [x1 - 0.02, 0, 1], [x1, 0.012, k === les - 1 ? 0.9 : 0.62]);
    }
    const R = Math.min(0.034, tete * 0.45);
    const profil: [number, number][] = [[hPied, zT], [H - R, zT], [H - R * 0.3, zT + R * 0.3], [H, zT + R], [H, D / 2 - 0.014], [H - 0.014, D / 2]];
    a.drap(col.length - 1, profil.length - 1, (i, j) => {
      const [y, z] = profil[j];
      return [col[i][0], y - (j > 1 && j < 5 ? col[i][1] * 0.5 : 0), j < 4 ? z + col[i][1] : z];
    }, 'tissu', tissuTete, (i, j) => (j < 4 ? col[i][2] : 1));
    for (const s of [-1, 1]) a.polygone(profil.map(([y, z], j): V3 => [(s * W) / 2, y - (j > 1 && j < 5 ? 0.006 : 0), j < 4 ? z + 0.012 : z]).concat([[(s * W) / 2, hPied, D / 2]]), [s, 0, 0], 'tissu', tissuTete);
    // Le dos existe : dans la maquette, le mur de devant s'efface et l'on voit le lit par derrière.
    a.polygone([[-W / 2, hPied, D / 2], [W / 2, hPied, D / 2], [W / 2, H - 0.014, D / 2], [-W / 2, H - 0.014, D / 2]], [0, 0, 1], 'tissu', tissuTete);
  }
}

/** Le linge d'un lit fait : la couette, le rang d'oreillers du fond, le plaid et son coussin. */
export const LINGE_DE_LIT: Record<string, { nom: string; couette: string; fond: string; plaid: string }> = {
  ecru: { nom: 'Écru', couette: TEINTES.ecru, fond: TEINTES.ardoiseBleue, plaid: TEINTES.terreCuite },
  blanc: { nom: 'Blanc', couette: TEINTES.linge, fond: TEINTES.lin, plaid: TEINTES.lin },
  sauge: { nom: 'Vert sauge', couette: TEINTES.sauge, fond: '#7F8C76', plaid: TEINTES.ecru },
  bleu: { nom: 'Bleu', couette: '#A9B7C2', fond: TEINTES.ardoiseBleue, plaid: TEINTES.linge },
  terracotta: { nom: 'Terracotta', couette: '#C99A80', fond: TEINTES.ecru, plaid: TEINTES.ecru },
  anthracite: { nom: 'Anthracite', couette: '#63666A', fond: TEINTES.linge, plaid: TEINTES.lin },
};

/** LE LIT FAIT : matelas, couette, revers, plaid, oreillers ; son cadre est à part. */
export function literie(a: Atelier, { W, D, H }: Gabarit, c: Commande, o: { zT: number; hCadre: number; dessusMatelas: number; dessusCouette: number; tete: boolean; bas: number }) {
  const { zT, hCadre, dessusMatelas, dessusCouette, tete, bas } = o;
  const hOreiller = Math.min(0.15, H - dessusMatelas - 0.012);
  // Le linge choisi passe devant ; sans choix, l'ambiance accorde le plaid et le fond.
  const choisi = LINGE_DE_LIT[attribut(c, 'Linge') ?? ''];
  const ecru = LINGE_DE_LIT.ecru;
  const linge = choisi ?? { ...ecru, fond: c.second ?? ecru.fond, plaid: c.accent ?? ecru.plaid };
  // Le matelas : on n'en voit que la tête, sous les oreillers.
  a.boite(-W / 2 + 0.05, W / 2 - 0.05, hCadre, dessusMatelas, -D / 2 + 0.04, zT - 0.005, 'linge', TEINTES.linge, { r: 0.04, seg: 2, sans: ['bas'] });
  /*
    LE LIT DES IMAGES DU PATRON : une couette gonflante qui retombe en plis,
    son revers, un plaid jeté de biais au pied, deux rangs d'oreillers. Ce qui
    faisait jouet, c'étaient des bandes plates et droites.
  */
  const zCouv = zT - Math.min(0.62, D * 0.3);
  // Un centimètre et demi de chaque côté pour le plaid, qui passe par-dessus : au même nu, l'un perçait l'autre et son ourlet se dentelait.
  couette(a, W - 0.034, bas, dessusCouette, -D / 2, zCouv, 'tissu', linge.couette);
  // Le revers du drap, plié sur la couette.
  a.boite(-W / 2 + 0.008, W / 2 - 0.008, dessusCouette - 0.07, dessusCouette + 0.014, zCouv - 0.24, zCouv + 0.014, 'linge', TEINTES.linge, { r: 0.034, seg: 2, sans: ['bas'] });
  plaid(a, W, bas + 0.07, dessusCouette + 0.02, -D / 2 + 0.2, -D / 2 + 0.64, linge.plaid);
  // Les oreillers : bombés, pincés aux coins, appuyés contre la tête ; un second rang devant, plus couché.
  const n = W >= 1.25 ? 2 : 1;
  const largeO = Math.min(0.66, (W - 0.1) / n - 0.03);
  const dresse = tete ? 0.95 : 0.12;
  const longO = tete ? Math.min(0.46, (H - 0.02 - dessusMatelas) / Math.sin(dresse) - 0.06) : 0.44;
  const oreiller = (xc: number, large: number, long: number, angle: number, avance: number, ep: number, mat: Matiere, teinte: string) => {
    const zb = zT - 0.09 - avance - long * Math.cos(angle);
    a.avec(tourner('x', -angle, [0, dessusMatelas + 0.05, zb]), () => {
      a.coussin(xc - large / 2, xc + large / 2, dessusMatelas - 0.02, dessusMatelas - 0.02 + ep, zb - 0.02, zb + long, 'y', mat, teinte, { pince: 0.07, n: 7, dos: 'simple' });
    });
  };
  const epO = Math.min(0.17, hOreiller + 0.04);
  for (let k = 0; k < n; k++) {
    const xc = n === 1 ? 0 : (k === 0 ? -1 : 1) * (largeO / 2 + 0.012);
    // Sans tête de lit, un seul rang, à plat.
    oreiller(xc, largeO, longO, dresse, 0, epO, tete ? 'tissu' : 'linge', tete ? linge.fond : TEINTES.linge);
    if (tete) oreiller(xc * 0.97, largeO * 0.94, longO * 0.86, 0.72, 0.13, epO, 'linge', TEINTES.linge);
  }
  // Un coussin d'accent devant eux, sur un grand lit.
  if (W >= 1.35 && tete) oreiller(0, 0.48, Math.min(0.3, longO * 0.72), 0.8, 0.33, 0.13, 'tissu', linge.plaid);
}

/*
  LA COUETTE — un dessus gonflé qui ondule, un arrondi large, des flancs et un
  pied qui retombent en plis : du linge, pas un pavé. Les plis rentrent, jamais
  ils ne sortent : l'emprise relevée tient.
*/
export function couette(a: Atelier, W: number, y0: number, y1: number, z0: number, z1: number, mat: Matiere, couleur: string) {
  const h = W / 2;
  const R = Math.min(0.095, (y1 - y0) * 0.5);
  // Le profil en travers, de l'ourlet gauche à l'ourlet droit : [x, y, part de flanc].
  const demi: [number, number, number][] = [[h, y0, 1], [h - 0.004, y0 + (y1 - R - y0) * 0.55, 0.6], [h - 0.012, y1 - R, 0.2], [h - 0.012 - R * 0.3, y1 - R * 0.32, 0], [h - 0.012 - R, y1 - 0.016, 0], [h * 0.5, y1 - 0.006, 0]];
  const prof = [...demi.map(([x, y, f]) => [-x, y, f] as [number, number, number]), [0, y1 - 0.006, 0] as [number, number, number], ...demi.slice().reverse()];
  const nz = Math.max(3, Math.round((z1 - z0 - R) / 0.13));
  // Les trois premiers rangs descendent le pied du lit ; les autres courent vers la tête.
  const rangs: [number, number][] = [[0, 1], [0, 0.35], [R * 0.3, 0.1], ...Array.from({ length: nz + 1 }, (_, k): [number, number] => [R + ((z1 - z0 - R) * k) / nz, 0])];
  const pli = (t: number) => 0.5 + 0.5 * Math.sin(t);
  a.drap(prof.length - 1, rangs.length - 1, (i, j) => {
    const [x, y, flanc] = prof[i];
    const [dz, chute] = rangs[j];
    const z = z0 + dz;
    const auPied = j < 3;
    // Le dessus : deux ondes croisées, un centimètre au plus.
    const onde = flanc > 0 || auPied ? 0 : 0.006 * Math.sin(x * 9 + z * 6) + 0.004 * Math.sin(z * 17 - x * 5);
    const yy = auPied ? Math.min(y, j === 0 ? y0 + 0.012 * pli(i * 2.1) : j === 1 ? y1 - R : y1 - R * 0.32) : y + onde;
    // Au coin du pied, le flanc ne rentre pas : le dernier pan s'y retournait comme un gant.
    const creuse = auPied ? 0 : 0.028 * flanc * pli(z * 21);
    const recul = auPied ? 0.026 * chute * pli(x * 17) * (Math.abs(x) < h - 0.05 ? 1 : 0) : 0;
    return [x - Math.sign(x) * creuse, flanc === 1 && !auPied ? yy + 0.014 * pli(z * 9) : yy, z + recul];
  }, mat, couleur, (i, j) => {
    const flanc = prof[i][2];
    if (j < 3) return 1 - 0.2 * rangs[j][1] * pli(prof[i][0] * 17);
    return 1 - 0.24 * flanc * pli((z0 + rangs[j][0]) * 21);
  });
}

/** LE PLAID — jeté de biais sur la couette : il la suit, retombe avec elle, et plisse. */
function plaid(a: Atelier, W: number, y0: number, y1: number, z0: number, z1: number, couleur: string) {
  const h = W / 2;
  const R = 0.085;
  const demi: [number, number][] = [[h, y0], [h - 0.004, y1 - R], [h - 0.008 - R * 0.3, y1 - R * 0.32], [h - 0.008 - R, y1 - 0.012], [h * 0.6, y1], [h * 0.28, y1]];
  const prof = [...demi.map(([x, y]) => [-x, y] as [number, number]), [0, y1] as [number, number], ...demi.slice().reverse()];
  const n = prof.length - 1;
  const nz = 9;
  a.drap(n, nz, (i, j) => {
    const [x, y] = prof[i];
    const t = i / n;
    // Le biais : un bout remonte vers les oreillers, et le tissu se resserre au milieu.
    const biais = (t - 0.5) * 0.2;
    const serre = 1 - 0.2 * Math.sin(Math.PI * t);
    const zc = (z0 + z1) / 2 + biais + 0.018 * Math.sin(i * 1.7);
    const z = zc + ((z1 - z0) / 2) * serre * ((2 * j) / nz - 1);
    // Les plis courent dans sa longueur ; ses deux bords se posent sur la couette.
    const auBord = j === 0 || j === nz;
    const bord = auBord ? -0.008 : 0;
    // Sur les flancs aussi, les deux lisières rejoignent la couette : vue par la tranche, l'étoffe pendait à deux centimètres du lit.
    const colle = auBord ? 0.024 : 0;
    const pli = 0.011 * Math.sin(j * 2.2 + i * 0.35);
    const plat = y > y1 - 0.02;
    // L'ourlet n'est pas une règle : il ondule avec les plis, et un coin pend plus bas.
    const ourlet = i === 0 || i === n ? 0.014 * (1 + Math.sin(j * 1.25 + i)) + 0.02 * (j / nz) : 0;
    return [plat ? x : x - Math.sign(x) * (colle + 0.0065 * (1 + Math.sin(j * 2.2))), plat ? y + pli + bord : y + ourlet, z];
  }, 'tissu', couleur, (i, j) => (i < 3 || i > n - 3 ? 0.78 + 0.22 * Math.sin(j * 2.2) : 0.88 + 0.12 * Math.sin(j * 2.2 + i * 0.35)));
}

/* Le lit de bébé : barreaux, rails, matelas. */
function berceau(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const bois = c.teinte ?? TEINTES.laque;
  const e = 0.04;
  for (const x of [-W / 2 + e / 2, W / 2 - e / 2]) {
    for (const z of [-D / 2 + e / 2, D / 2 - e / 2]) a.boite(x - e / 2, x + e / 2, 0, H, z - e / 2, z + e / 2, 'laque', bois, { r: 0.008 });
  }
  const yMat = Math.min(0.3, H * 0.35);
  a.boite(-W / 2 + e, W / 2 - e, yMat - 0.03, yMat, -D / 2 + e, D / 2 - e, 'laque', bois);
  a.boite(-W / 2 + e + 0.01, W / 2 - e - 0.01, yMat, yMat + 0.1, -D / 2 + e + 0.01, D / 2 - e - 0.01, 'linge', TEINTES.linge, { r: 0.03, seg: 2 });
  for (const [y0, y1] of [
    [yMat - 0.06, yMat - 0.02],
    [H - 0.05, H],
  ]) {
    a.boite(-W / 2 + e, W / 2 - e, y0, y1, -D / 2 + 0.005, -D / 2 + e - 0.005, 'laque', bois, { r: 0.006 });
    a.boite(-W / 2 + e, W / 2 - e, y0, y1, D / 2 - e + 0.005, D / 2 - 0.005, 'laque', bois, { r: 0.006 });
    a.boite(-W / 2 + 0.005, -W / 2 + e - 0.005, y0, y1, -D / 2 + e, D / 2 - e, 'laque', bois, { r: 0.006 });
    a.boite(W / 2 - e + 0.005, W / 2 - 0.005, y0, y1, -D / 2 + e, D / 2 - e, 'laque', bois, { r: 0.006 });
  }
  const barreaux = (x0: number, x1: number, z: number, axeX: boolean) => {
    const n = Math.max(2, Math.floor(Math.abs(x1 - x0) / 0.075));
    for (let k = 1; k < n; k++) {
      const t = x0 + ((x1 - x0) * k) / n;
      const p0: V3 = axeX ? [t, yMat - 0.02, z] : [z, yMat - 0.02, t];
      const p1: V3 = axeX ? [t, H - 0.05, z] : [z, H - 0.05, t];
      a.tube(p0, p1, 0.011, 0.011, 'laque', bois, { seg: 8, bouts: 'aucun' });
    }
  };
  barreaux(-W / 2 + e, W / 2 - e, -D / 2 + e / 2, true);
  barreaux(-W / 2 + e, W / 2 - e, D / 2 - e / 2, true);
  barreaux(-D / 2 + e, D / 2 - e, -W / 2 + e / 2, false);
  barreaux(-D / 2 + e, D / 2 - e, W / 2 - e / 2, false);
}

/*
  LE CANAPÉ — et le fauteuil, qui en est un à une place. Les places se
  COMPTENT d'après la largeur ; l'assise est à quarante-cinq centimètres,
  les accoudoirs ont l'épaisseur d'un accoudoir, le dossier s'incline.
  En angle quand RoomPlan le dit — ou quand l'emprise ne laisse pas de doute.
*/
export function canape(a: Atelier, { W, D, H }: Gabarit, c: Commande, fauteuil = false) {
  /*
    LA MÉRIDIENNE À GAUCHE — un canapé d'angle réuni au scan dit de quel
    côté elle avance (`SofaAngle`, voir `canapeAngle`). Le dessin la pose à
    droite : on le fabrique dans un miroir.
  */
  if (attribut(c, 'SofaAngle') === 'gauche') {
    const droit = { ...c, attributs: c.attributs.filter((x) => !/^sofaangle:/i.test(x)) };
    a.avec([-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], () => canape(a, { W, D, H }, droit, fauteuil));
    return;
  }
  const type = attribut(c, 'SofaType');
  const unePlace = fauteuil || type === 'singleseat' || W < 1.15;
  if (unePlace && W > 0.5 && D > 0.5 && H > 0.55) return fauteuilDeSalon(a, { W, D, H }, c);
  const angle = !unePlace && (type === 'lshaped' || (type === undefined && D > 1.35 && W > 1.9));
  // Un canapé bleu ardoise, un fauteuil de terre cuite : la couleur de la pièce, sur le parquet clair.
  const [mat, tissu] = housseDe(c, unePlace ? TEINTES.terreCuite : TEINTES.ardoiseBleue);
  const coussin = tissu;
  const hPied = Math.min(0.1, H * 0.13);
  const hBase = Math.min(0.3, H * 0.38);
  const hAssise = Math.min(0.46, H * 0.57);
  const hBras = Math.min(0.64, H * 0.8);
  const bras = unePlace ? borne(W * 0.16, 0.1, 0.19) : borne(W * 0.075, 0.12, 0.2);
  const dDos = borne(D * 0.22, 0.14, 0.24);
  // La profondeur du corps principal : tout, ou le dossier long d'un angle.
  const dCorps = angle ? Math.min(1.0, D * 0.55) : D;
  const zAv = D / 2 - dCorps;
  const zDos = D / 2 - dDos;
  pieds(a, [-W / 2 + 0.06, W / 2 - 0.06], [zAv + 0.06, D / 2 - 0.06], 0, hPied, 0.022, 0.015, 'bois', TEINTES.noyer);
  // Accoudoirs : le gauche suit le corps ; le droit, en angle, toute la profondeur.
  a.boite(-W / 2, -W / 2 + bras, hPied, hBras, zAv, D / 2, mat, tissu, { r: [0.045, 0.05, 0.045], seg: 3, sans: ['bas'] });
  a.boite(W / 2 - bras, W / 2, hPied, hBras, angle ? -D / 2 : zAv, D / 2, mat, tissu, { r: [0.045, 0.05, 0.045], seg: 3, sans: ['bas'] });
  if (angle) {
    const xm = W / 2 - bras - Math.min(0.95, (W - 2 * bras) * 0.45) + 0.06;
    pieds(a, [xm, W / 2 - 0.06], [-D / 2 + 0.06], 0, hPied, 0.022, 0.015, 'bois', TEINTES.noyer);
  }
  // Le dossier et le socle.
  const xg = -W / 2 + bras;
  const xd = W / 2 - bras;
  a.boite(xg, xd, hPied, H - 0.09, zDos, D / 2, mat, tissu, { r: [0.03, 0.04, 0.035], sans: ['bas'] });
  // Un centimètre en retrait des accoudoirs : ceux-ci s'avancent, et le plaid y trouve sa place.
  const zAs = zAv + 0.012;
  a.boite(xg, xd, hPied, hBase, zAs, zDos, mat, tissu, { r: 0.02, sans: ['bas'] });
  // Les coussins d'assise.
  const n = unePlace ? 1 : c.modele === 'canape4' ? 4 : placesDuCanape(xd - xg);
  const jeu = 0.008;
  const lc = (xd - xg - jeu * (n + 1)) / n;
  for (let k = 0; k < n; k++) {
    const x0 = xg + jeu + k * (lc + jeu);
    a.coussin(x0, x0 + lc, hBase - 0.005, hAssise + 0.02, zAs, zDos + 0.02, 'y', mat, coussin, { bord: (hAssise - hBase) * 0.62, coin: 0.035, dos: true, couture: true });
  }
  // La méridienne d'un angle : socle et coussin jusqu'à l'avant.
  if (angle) {
    const largeM = Math.min(0.95, (xd - xg) * 0.45);
    a.boite(xd - largeM, xd, hPied, hBase, -D / 2, zAv, mat, tissu, { r: 0.02, sans: ['bas'] });
    a.coussin(xd - largeM + jeu, xd - jeu, hBase - 0.005, hAssise + 0.02, -D / 2, zAv + 0.01, 'y', mat, coussin, { bord: (hAssise - hBase) * 0.62, coin: 0.035, dos: true, couture: true });
  }
  // Les coussins de dossier, inclinés.
  for (let k = 0; k < n; k++) {
    const x0 = xg + jeu + k * (lc + jeu);
    a.avec(tourner('x', 0.13, [0, hAssise, zDos]), () => {
      a.coussin(x0, x0 + lc, hAssise - 0.02, H - 0.035, zDos - 0.19, zDos + 0.01, 'z', mat, coussin, { bord: 0.07, coin: 0.05, dos: 'simple', couture: true });
    });
  }
  // Les coussins déco, par paires aux extrémités, et un plaid sur l'assise : un vrai canapé.
  if (!unePlace && W > 1.5) {
    const grand = Math.min(0.44, (H - hAssise - 0.03 - 0.15 * Math.sin(0.45)) / Math.cos(0.45));
    for (const [sens, teinte, cote, x, avance, lacet] of [
      [-1, TEINTES.ecru, grand, 0.03, 0, 0.1],
      [-1, c.accent ?? TEINTES.terreCuite, grand * 0.84, 0.26, 0.09, -0.22],
      [1, TEINTES.ecru, grand, 0.03, 0, -0.12],
    ] as [number, string, number, number, number, number][]) {
      const xc = sens * (W / 2 - bras - cote / 2 - x);
      a.avec(composer(tourner('y', lacet, [xc, 0, zDos - 0.25 - avance]), tourner('x', 0.45, [xc, hAssise, zDos - 0.17 - avance])), () => {
        a.coussin(xc - cote / 2, xc + cote / 2, hAssise + 0.01, hAssise + cote, zDos - 0.33 - avance, zDos - 0.17 - avance, 'z', 'tissu', teinte, { pince: 0.08, n: 6, dos: 'simple' });
      });
    }
    /*
      LE PLAID, sur l'assise et par-dessus le bord : il retombe devant. En
      angle, la place est prise par la méridienne : il va de l'autre côté.
    */
    const demi = Math.min(0.18, lc * 0.28);
    const xp = angle ? xg + lc * 0.5 : xd - demi - 0.05;
    const yP = hAssise + 0.036;
    const zP = zAv + 0.001;
    const ligne: [number, number][] = [[zDos - 0.14, yP - 0.012], [zDos - 0.26, yP], [(zP + zDos) / 2, yP + 0.002], [zP + 0.13, yP], [zP + 0.05, yP - 0.006], [zP + 0.014, yP - 0.03], [zP, yP - 0.08], [zP, yP - 0.18], [zP, Math.max(hPied + 0.03, yP - 0.33)]];
    /*
      IL TOMBE EN PLIS : serrés au bord du coussin qui les pince, ouverts vers l'ourlet, et aucun n'a la largeur
      du voisin. L'ourlet n'est pas droit, un coin pend plus bas. À plat sur ses deux pans, c'était un set de table.
    */
    const nx = 12;
    const plis = (i: number, j: number) => Math.sin(i * 1.95 + 0.5 * Math.sin(i * 0.9) + j * 0.12);
    a.drap(nx, ligne.length - 1, (i, j) => {
      const u = (2 * i) / nx - 1;
      const [z, y] = ligne[j];
      const devant = j >= 6;
      const pince = 1 - 0.16 * Math.exp(-(((j - 5) / 2) ** 2)) + (j === 8 ? 0.05 : 0);
      const ourlet = j === 8 ? 0.022 * (1 + Math.sin(i * 0.8 + 1)) + 0.02 * u : 0;
      return [xp + u * demi * pince + 0.012 * Math.sin(j * 0.9) + (j / ligne.length) * 0.03, devant ? y + ourlet : y + 0.007 * plis(i, j) - (Math.abs(u) > 0.99 ? 0.008 : 0), devant ? z + 0.0045 * (1 + plis(i, j)) : z];
    }, 'tissu', TEINTES.ecru, (i, j) => (j >= 5 ? 0.8 : 0.9) - (j >= 5 ? 0.2 : 0.1) * plis(i, j));
  }
}

/*
  LA CHAISE — et ses cousins : tabouret, banc, fauteuil de bureau.
*/
function chaise(a: Atelier, g: Gabarit, c: Commande) {
  const { W, D, H } = g;
  const type = attribut(c, 'ChairType');
  if (c.modele.startsWith('fauteuilbureau') || type === 'swivel') return fauteuilDeBureau(a, g, c);
  if (c.modele.startsWith('fauteuil')) return canape(a, g, c, true);
  if (c.modele.startsWith('banc') || (W > 0.8 && H < 0.62)) return banc(a, g, c);
  if (type === 'stool' || attribut(c, 'ChairBackType') === 'missing' || H < 0.78) return tabouret(a, g, c);
  if (attribut(c, 'ChairArmType') === 'existing' && W > 0.62) return canape(a, g, c, true);
  const hS = Math.min(0.46, H * 0.52);
  const [mb, bois] = boisDe(c, 'chene');
  const [mat, galette] = housseDe(c, TEINTES.ardoiseBleue);
  const x0 = W / 2 - 0.035;
  /*
    LES MONTANTS ONT LE COUDE D'UNE VRAIE CHAISE : le pied arrière part du
    fond de l'emprise, avance de cinq centimètres sous l'assise, et repart en
    arrière avec le dossier. Droits, ils faisaient de la chaise une caisse.
  */
  const zG = D / 2 - 0.078;
  // Le bandeau est cintré : à l'aplomb des montants, son milieu est à trois centimètres du fond. Ils y entrent, sans jamais le percer.
  const zH = D / 2 - 0.0285;
  const pente = (zH - zG) / (H - hS + 0.02);
  const h0 = H - Math.min(0.17, (H - hS) * 0.45);
  pieds(a, [-x0, x0], [-D / 2 + 0.035], 0, hS - 0.05, 0.018, 0.012, mb, bois);
  for (const x of [-x0, x0]) {
    a.tube([x, 0.002, D / 2 - 0.022], [x, hS - 0.02, zG], 0.012, 0.018, mb, bois, { seg: 8, bouts: 'aucun' });
    a.tube([x, hS - 0.02, zG], [x, h0 + 0.04, zH - (H - h0 - 0.04) * pente], 0.018, 0.0085, mb, bois, { seg: 8, bouts: 'aucun' });
  }
  // La ceinture, aux coins ronds, un peu en retrait ; la galette la déborde, épaisse au milieu et fondue au bord.
  a.boite(-x0 - 0.012, x0 + 0.012, hS - 0.07, hS - 0.028, -D / 2 + 0.022, zG + 0.012, mb, bois, { r: [0.024, 0, 0.024], sans: ['haut'] });
  a.coussin(-W / 2 + 0.004, W / 2 - 0.004, hS - 0.046, hS + 0.026, -D / 2 + 0.004, zG + 0.004, 'y', mat, galette, { bord: 0.036, coin: 0.07, n: 6, dos: true, creux: 0.86 });
  /*
    LE DOSSIER QUI TIENT LE DOS — une planche cintrée faisait chaise d'école. Il est garni comme
    l'assise, arrondi, cintré, et s'appuie sur ses deux montants de bois, qu'on voit derrière lui.
  */
  const hD = H - h0 + 0.05;
  const penche = Math.atan(pente);
  const ep = 0.036;
  // Penché, son bourrelet monte de vingt millimètres fois le sinus : il finit pile à la hauteur relevée.
  a.avec(composer(deplacer(0, H - (hD / 2) * Math.cos(penche) - 0.02034 * Math.sin(penche), zH - (hD / 2) * Math.sin(penche) + 0.0062), tourner('x', penche)), () =>
    garnie(a, W - 0.008, hD, ep, [mat, galette], { n: 16, carre: 4, cintre: 0.024, dos: true, haut: 0.05 }));
}

function tabouret(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const r = Math.min(W, D) / 2;
  const assise = c.teinte ?? TEINTES.chene;
  a.tour(
    [
      [0, H - 0.04],
      [r - 0.012, H - 0.04, true],
      [r, H - 0.028],
      [r, H - 0.012],
      [r - 0.012, H],
      [0, H],
    ],
    0,
    0,
    c.teinte ? 'tissu' : 'bois',
    assise,
    { seg: 32 },
  );
  const e = r * 0.78;
  // Deux millimètres et demi au-dessus du sol : le bout d'un pied INCLINÉ est
  // un disque penché, qui passait sous le sol d'autant.
  const coins: V3[] = [
    [-e, 0.0025, -e],
    [e, 0.0025, -e],
    [e, 0.0025, e],
    [-e, 0.0025, e],
  ];
  for (const p of coins) {
    a.tube(p, [p[0] * 0.55, H - 0.04, p[2] * 0.55], 0.013, 0.016, 'bois', TEINTES.chene, { seg: 8, bouts: 'bas' });
  }
  const yR = H * 0.32;
  for (let k = 0; k < 4; k++) {
    const p = coins[k];
    const q = coins[(k + 1) % 4];
    const f = 1 - (1 - 0.55) * (yR / (H - 0.04));
    a.tube([p[0] * f, yR, p[2] * f], [q[0] * f, yR, q[2] * f], 0.008, 0.008, 'bois', TEINTES.chene, { seg: 6, bouts: 'aucun' });
  }
}

function banc(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const galette = W > 0.7 ? 0.04 : 0;
  const yP = H - galette;
  a.boite(-W / 2, W / 2, yP - 0.035, yP, -D / 2, D / 2, 'bois', TEINTES.chene, { r: 0.006 });
  for (const x of [-W / 2 + 0.04, W / 2 - 0.062]) {
    a.boite(x, x + 0.022, 0, yP - 0.035, -D / 2 + 0.02, D / 2 - 0.02, 'bois', TEINTES.chene, { r: 0.004 });
  }
  a.boite(-W / 2 + 0.06, W / 2 - 0.06, 0.12, 0.14, -D / 2 + 0.03, D / 2 - 0.03, 'bois', TEINTES.chene, { r: 0.003 });
  if (galette) {
    a.boite(-W / 2 + 0.015, W / 2 - 0.015, yP, H, -D / 2 + 0.015, D / 2 - 0.015, 'tissu', c.teinte ?? TEINTES.lin2, {
      r: [0.03, 0.018, 0.03],
      seg: 2,
      sans: ['bas'],
    });
  }
}

function fauteuilDeBureau(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const R = Math.min(W, D) / 2 - 0.03;
  const hS = Math.min(0.48, H * 0.45);
  const tissu = c.teinte ?? TEINTES.anthracite;
  // L'étoile à cinq branches et ses roulettes.
  for (let k = 0; k < 5; k++) {
    const ang = (k / 5) * Math.PI * 2;
    const x = Math.sin(ang) * R;
    const z = Math.cos(ang) * R;
    a.tube([0, 0.08, 0], [x, 0.065, z], 0.018, 0.014, 'noir', TEINTES.noir, { seg: 6, bouts: 'haut' });
    a.tube([x - 0.02, 0.028, z], [x + 0.02, 0.028, z], 0.028, 0.028, 'noir', TEINTES.noir, { seg: 6 });
  }
  a.tube([0, 0.06, 0], [0, 0.1, 0], 0.04, 0.03, 'noir', TEINTES.noir, { seg: 10, bouts: 'haut' });
  a.tube([0, 0.1, 0], [0, hS - 0.1, 0], 0.022, 0.022, 'chrome', TEINTES.chrome, { seg: 10, bouts: 'aucun' });
  // Le mécanisme, sous l'assise.
  a.boite(-0.07, 0.07, hS - 0.115, hS - 0.06, -0.1, 0.12, 'noir', TEINTES.noir, { r: [0.02, 0.012, 0.02], sans: ['haut'] });
  /*
    L'ASSISE ET LE DOSSIER GALBÉS. L'assise est épaisse, aux bords tombants ; le dossier suit le
    dos : il avance aux reins, ses côtés enveloppent, et sa nervure noire se voit de derrière.
    C'est le revers de ce siège qu'on voit en entrant dans un bureau.
  */
  const [lA, dA] = [W - 0.1, D - 0.13];
  a.avec(couchee(0, hS - 0.07, -D / 2 + 0.03 + dA / 2), () => garnie(a, lA, dA, 0.085, ['tissu', tissu], { n: 20, carre: 4.2, reins: -0.006 }));
  const hD = H - hS - 0.12;
  const zD = D / 2 - 0.06;
  a.avec(composer(deplacer(0, H - hD / 2 - 0.004, zD), tourner('x', 0.1)), () => garnie(a, W - 0.14, hD, 0.06, ['tissu', tissu], { n: 20, carre: 3.6, cintre: 0.045, reins: 0.03, haut: 0.12, dos: true }));
  a.tube([0, hS - 0.09, 0.08], [0, hS - 0.06, D / 2 - 0.05], 0.018, 0.018, 'noir', TEINTES.noir, { seg: 6, bouts: 'aucun' });
  a.tube([0, hS - 0.07, D / 2 - 0.05], [0, hS + 0.12 + hD * 0.62, D / 2 - 0.022], 0.02, 0.014, 'noir', TEINTES.noir, { seg: 6, bouts: 'deux' });
  // Les accoudoirs : un montant qui part de dessous l'assise, une manchette ronde.
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.032);
    a.tube([s * (W / 2 - 0.13), hS - 0.085, 0.03], [x, hS - 0.04, 0.03], 0.013, 0.013, 'noir', TEINTES.noir, { seg: 6, bouts: 'aucun' });
    a.boite(x - 0.011, x + 0.011, hS - 0.055, hS + 0.175, 0.005, 0.055, 'noir', TEINTES.noir, { r: 0.006 });
    a.boite(x - 0.032, x + 0.032, hS + 0.172, hS + 0.202, -0.13, 0.12, 'noir', TEINTES.noir, { r: [0.03, 0.014, 0.03], seg: 2, sans: ['bas'] });
  }
}

/*
  LA TABLE — à manger, ronde, basse, bout de canapé, bureau.
*/
export function table(a: Atelier, g: Gabarit, c: Commande) {
  const { W, D, H } = g;
  const m = c.modele;
  const forme = attribut(c, 'TableShapeType');
  const ronde = m.startsWith('tableronde') || m.startsWith('boutcanape') || forme === 'circularelliptic' || forme === 'elliptic';
  const basse = m.startsWith('tablebasse') || m.startsWith('boutcanape') || attribut(c, 'TableType') === 'coffee' || H < 0.56;
  const bureau = m.startsWith('bureau') || c.categorie.includes('desk');
  // Trois centimètres : le plateau de bois massif d'une table d'aujourd'hui.
  const ep = basse || !bureau ? 0.03 : 0.035;
  // Le plateau relevé au scan : une table n'est pas toujours en chêne.
  // Une table basse se pose sur un tapis clair : elle est de noyer, il la détache.
  const dit = matiereDe(BOIS, attribut(c, 'Bois'));
  const mat: Matiere = dit && !c.dessus && !c.teinte ? dit.mat : 'bois';
  const bois = c.dessus ?? c.teinte ?? dit?.hex ?? (basse ? TEINTES.noyerClair : TEINTES.chene);
  if (ronde) {
    const R = W / 2;
    a.tour(
      [
        [0, H - ep],
        [R - 0.006, H - ep, true],
        [R, H - ep + 0.006],
        [R, H - 0.006],
        [R - 0.006, H, true],
        [0, H],
      ],
      0,
      0,
      mat,
      bois,
      { seg: 48, sz: D / W },
    );
    if (basse) {
      // Trois pieds évasés.
      for (let k = 0; k < 3; k++) {
        const ang = (k / 3) * Math.PI * 2 + Math.PI / 6;
        const rx = (W / 2) * 0.72;
        const rz = (D / 2) * 0.72;
        a.tube([Math.cos(ang) * rx, 0.004, Math.sin(ang) * rz], [Math.cos(ang) * rx * 0.72, H - ep, Math.sin(ang) * rz * 0.72], 0.014, 0.019, 'bois', TEINTES.noyer, {
          seg: 10,
          bouts: 'bas',
        });
      }
    } else {
      // Le pied central et son empattement.
      a.tube([0, 0.03, 0], [0, H - ep, 0], 0.045, 0.055, mat, bois, { seg: 18, bouts: 'aucun' });
      const rb = Math.min(W, D) * 0.24;
      a.tour(
        [
          [0, 0],
          [rb, 0, true],
          [rb, 0.012],
          [rb * 0.55, 0.035],
          [0, 0.04],
        ],
        0,
        0,
        mat,
        bois,
        { seg: 32 },
      );
    }
    return;
  }
  // Le plateau.
  a.boite(-W / 2, W / 2, H - ep, H, -D / 2, D / 2, mat, bois, { r: bureau ? 0.005 : [0.02, 0.005, 0.02], seg: bureau ? 1 : 2 });
  if (bureau) {
    /*
      DEUX CADRES D'ACIER NOIR, et un tiroir plat sous le plateau. Quatre piquets de trois
      centimètres portaient un plateau nu : une table de camping. Le voile de fond cache le mur.
    */
    const e = 0.04;
    const [zA, zB] = [-D / 2 + 0.035, D / 2 - 0.035 - e];
    for (const x of [-W / 2 + 0.03, W / 2 - 0.03 - e]) {
      for (const z of [zA, zB]) a.boite(x, x + e, 0, H - ep, z, z + e, 'noir', TEINTES.noir, { r: 0.004, sans: ['haut'] });
      for (const [y0, y1] of [[H - ep - 0.05, H - ep], [0.006, 0.036]]) a.boite(x + 0.004, x + e - 0.004, y0, y1, zA + e, zB, 'noir', TEINTES.noir, { sans: ['avant', 'arriere'] });
    }
    a.boite(-W / 2 + 0.07, W / 2 - 0.07, H - ep - 0.28, H - ep - 0.001, D / 2 - 0.07, D / 2 - 0.055, mat, bois, { sans: ['haut', 'gauche', 'droite'] });
    // Les tiroirs : leur façade en retrait, un jour de trois millimètres, une gorge pour les doigts.
    const nT = W > 1.3 ? 2 : 1;
    const [xA, xB] = [-W / 2 + 0.075, nT > 1 ? W / 2 - 0.075 : Math.min(W / 2 - 0.075, -W / 2 + 0.075 + Math.max(0.5, W * 0.5))];
    a.dansLOmbre(0.6, () => a.boite(xA, xB, H - ep - 0.085, H - ep - 0.012, -D / 2 + 0.045, D / 2 - 0.1, mat, bois, { sans: ['haut', 'arriere'] }));
    for (let k = 0; k < nT; k++) {
      const [x0, x1] = [xA + ((xB - xA) * k) / nT + 0.002, xA + ((xB - xA) * (k + 1)) / nT - 0.002];
      a.boite(x0, x1, H - ep - 0.09, H - ep - 0.012, -D / 2 + 0.028, -D / 2 + 0.045, mat, bois, { r: 0.004, sans: ['arriere'] });
    }
    return;
  }
  if (basse) {
    // Table basse : pieds carrés et tablette.
    const e = 0.04;
    for (const x of [-W / 2 + 0.03, W / 2 - 0.03 - e]) {
      for (const z of [-D / 2 + 0.03, D / 2 - 0.03 - e]) a.boite(x, x + e, 0, H - ep, z, z + e, mat, bois, { r: 0.006 });
    }
    a.boite(-W / 2 + 0.07, W / 2 - 0.07, 0.1, 0.12, -D / 2 + 0.07, D / 2 - 0.07, mat, bois, { r: 0.003 });
    return;
  }
  /*
    TABLE À MANGER : quatre pieds carrés aux arêtes abattues, forts en haut,
    fins au sol, et qui s'écartent d'un rien ; la ceinture court de l'un à
    l'autre, en retrait de leur face, jamais au travers. L'ancien pied était un
    bloc aux arêtes vives, veiné en travers.
  */
  // Une console a sa tablette basse : on y pose un panier, et quatre pieds sous une planche ne disent pas une console.
  if (m.startsWith('console') && D > 0.2) a.boite(-W / 2 + 0.05, W / 2 - 0.05, 0.15, 0.17, -D / 2 + 0.05, D / 2 - 0.05, mat, bois, { r: 0.004 });
  const rh = 0.033;
  const [px, pz] = [W / 2 - 0.045 - rh, D / 2 - 0.045 - rh];
  const yC = H - ep - 0.07;
  for (const x of [-1, 1]) for (const z of [-1, 1]) a.poteau([x * (px + 0.02), 0, z * (pz + 0.02)], [x * px, H - ep + 0.004, z * pz], 0.018, rh, mat, bois);
  for (const s of [-1, 1]) {
    // Seules les faces qui se voient : dehors, dedans, dessous. Elle entre de quatre millimètres dans le plateau : bord à bord, le jour y perçait en pointillés.
    a.boite(-px + 0.02, px - 0.02, yC, H - ep + 0.004, s * pz - 0.011, s * pz + 0.011, mat, bois, { sans: ['haut', 'gauche', 'droite'] });
    a.boite(s * px - 0.011, s * px + 0.011, yC, H - ep + 0.004, -pz + 0.02, pz - 0.02, mat, bois, { sans: ['haut', 'avant', 'arriere'] });
    // À hauteur de bar, on pose les pieds : une traverse de chaque long côté.
    if (H > 0.95 && !m.startsWith('console')) a.boite(-px, px, 0.24, 0.275, s * (pz + 0.012) - 0.01, s * (pz + 0.012) + 0.01, mat, bois, { sans: ['gauche', 'droite'] });
  }
}

/*
  LA TÉLÉVISION — une dalle fine et son verre noir ; au mur, ou sur un pied
  quand l'emprise a la profondeur d'un pied.
*/
function television(a: Atelier, { W, D, H }: Gabarit, c?: Commande) {
  const ep = Math.min(D, 0.045);
  /*
    ACCROCHÉE AU MUR, ELLE N'A PAS DE PIED — agent testeur PLAN 3D : RoomPlan
    donne souvent vingt centimètres de profondeur à une télé murale (la dalle
    et sa platine), et la télé à 1,20 m du sol recevait le pied d'une télé
    posée, pendu dans le vide. Au-dessus de 90 cm, aucun meuble ne la porte.
  */
  const surPied = D > 0.14 && !c?.auMur && !(c && attribut(c, 'AuMur'));
  const y0 = surPied ? Math.min(0.08, H * 0.12) : 0;
  // Au mur, la dalle en est à quatre centimètres, l'épaisseur d'une platine : les vingt que donne RoomPlan la laissaient en l'air.
  const z0 = surPied ? -ep / 2 : Math.max(-D / 2, D / 2 - ep - 0.04);
  const z1 = z0 + ep;
  a.boite(-W / 2, W / 2, y0, H, z0, z1, 'noir', TEINTES.noir, { r: 0.004 });
  // La platine murale : elle tient la dalle à quelques centimètres du mur.
  if (!surPied && D / 2 - z1 > 0.005) a.boite(-W * 0.15, W * 0.15, H * 0.3, H * 0.7, z1, D / 2, 'noir', TEINTES.anthracite);
  /*
    L'ÉCRAN DEVANT LA DALLE, AU MUR AUSSI — relevé « bug-3d » : l'écran de la
    télé murale clignotait. Seule la télé sur pied avançait son verre d'un
    millimètre et demi ; au mur, sa face avant tombait dans le plan même de
    la dalle noire, et les deux se disputaient l'écran.
  */
  a.verreSombre(-W / 2 + 0.006, W / 2 - 0.006, y0 + 0.006, H - 0.006, z0 - 0.0015, TEINTES.ecran);
  if (!surPied) a.boite(-W / 2 + 0.004, W / 2 - 0.004, y0 + 0.004, H - 0.004, z0 + 0.0012, z0 + 0.003, 'noir', TEINTES.noir);
  if (surPied) {
    a.boite(-W * 0.18, W * 0.18, 0, 0.012, -D / 2, D / 2, 'noir', TEINTES.anthracite, { r: [0.02, 0.004, 0.02], seg: 2 });
    a.boite(-0.03, 0.03, 0.012, y0 + 0.1, -0.01, 0.01, 'noir', TEINTES.anthracite, { r: 0.005 });
  }
}

/*
  LES RANGEMENTS — armoire, cuisine, bibliothèque, casiers, commode, buffet,
  chevet, meuble TV, hotte. RoomPlan ne dit que « storage » : l'emprise
  décide, à moins que le modèle du catalogue ou un attribut ne tranche.
*/
function rangement(a: Atelier, g: Gabarit, c: Commande) {
  const { W, D, H } = g;
  const m = c.modele;
  const sorte = attribut(c, 'StorageType');
  /*
    EN HAUTEUR, PAS DE PIEDS — relevé du patron : « les meubles hauts ont des
    pieds… ce ne sont pas des meubles hauts s'il y a des pieds ». RoomPlan ne
    dit que « storage » : l'emprise d'un meuble haut de cuisine (1,20 × 0,37)
    tombait sur le buffet, ou la commode, montés sur pieds, et suspendus à
    1,50 m. Ce qui est posé en hauteur tient au mur : le meuble haut de la
    cuisine, sauf modèle qui sait déjà se suspendre.
  */
  if (c.suspendu) {
    if (m.startsWith('casiers') || m.startsWith('kallax')) return casiers(a, g, c);
    if (m.startsWith('biblio') || m.startsWith('billy')) return bibliotheque(a, g, c);
    if (m.startsWith('etagere')) return etagereMurale(a, g, c);
    if (m.startsWith('hotte')) return hotte(a, g);
    if (m.startsWith('armoiretoilette')) return armoireDeToilette(a, g, c);
    if (m.startsWith('meubletv')) return meubleTv(a, g, c);
    return meubleHaut(a, g, c);
  }
  if (m.startsWith('casiers') || m.startsWith('kallax')) return casiers(a, g, c);
  if (m.startsWith('biblio') || m.startsWith('billy') || sorte === 'shelf' || (!m && H >= 1.3 && D <= 0.42)) return bibliotheque(a, g, c);
  if (m.startsWith('etagere')) return etagereMurale(a, g, c);
  if (m.startsWith('hotte')) return hotte(a, g);
  if (m.startsWith('meublehaut')) return meubleHaut(a, g, c);
  if (m.startsWith('colonnesdb')) return armoire(a, g, c, 1);
  // Avant « armoire » : l'armoire de toilette n'est pas une penderie.
  if (m.startsWith('armoiretoilette')) return armoireDeToilette(a, g, c);
  if (m.startsWith('armoire') || m.startsWith('dressing') || m.startsWith('pax') || H >= 1.5) return armoire(a, g, c);
  if (m.startsWith('meublebas') || m.startsWith('ilot') || (!m && H >= 0.78 && H <= 1.0 && D >= 0.5)) return cuisineBas(a, g, c);
  if (m.startsWith('meubletv')) return meubleTv(a, g, c);
  if (m.startsWith('chevet') || (!m && W <= 0.6 && H <= 0.72)) return chevet(a, g, c);
  if (m.startsWith('caisson')) return caisson(a, g, c);
  if (m.startsWith('meublechaussures')) return meubleChaussures(a, g, c);
  if (m.startsWith('commode') || (!m && W <= 1.1 && H > 0.7)) return commode(a, g, c);
  return buffet(a, g, c);
}

/**
 * L'INTÉRIEUR D'UNE NICHE : fond, joues, plancher et plafond, d'une seule face chacun, que le
 * jour gagne de moins en moins vers le fond. Faite de planches du même ton dedans et dehors,
 * une niche ouverte se lisait comme un panneau. Dix triangles, moins que son seul fond d'avant.
 * `zFond` absent : un casier sans dos, le mur se voit au travers.
 */
export function niche(a: Atelier, x0: number, x1: number, y0: number, y1: number, zA: number, zB: number, mat: Matiere, couleur: string, creux = 0.5, dos = true) {
  const [av, co, fo] = [0.96, creux + 0.1, creux];
  const l: [number, number, number, number, number][] = [[x0, zA, 1, 0, av], [x0, zB, 1, 0, co], [x0, zB, 0, -1, fo], [x1, zB, 0, -1, fo], [x1, zB, -1, 0, co], [x1, zA, -1, 0, av]];
  // Le fil : debout sur les joues, en long au fond et sur les planches.
  for (const [r, sens] of [[l.slice(0, 2), 1], [l.slice(4), 1], [dos ? l.slice(2, 4) : [], 0]] as [typeof l, 0 | 1][]) {
    a.veiner(sens);
    if (r.length) a.nappe(r, y0, y1, mat, couleur, r.map(([x, z, nx, nz, j]) => [x, z, nx, nz, j * 0.82]));
  }
  for (const [y, n, ja, jb] of [[y0, 1, av, co], [y1, -1, 0.7, creux * 0.8]]) {
    a.bande([[x0, y, zA], [x1, y, zA]], [[x0, y, zB], [x1, y, zB]], [[0, n, 0], [0, n, 0]], [[0, n, 0], [0, n, 0]], mat, couleur, false, [ja, jb]);
  }
}

/**
 * UN CAISSON ENCADRÉ : ses planches font un cadre autour des façades, qui y rentrent de
 * quelques millimètres. Des tiroirs plaqués sur un bloc se lisaient comme une boîte peinte ;
 * un vrai meuble montre l'épaisseur de sa caisse. Vingt-quatre triangles.
 */
export function caisseEncadree(a: Atelier, W: number, y0: number, y1: number, zF: number, zB: number, mat: Matiere, couleur: string, [e, haut]: [number, number], ouverte = false) {
  a.boite(-W / 2, W / 2, y0, y1, zF, zB, mat, couleur, { r: 0.004, sans: ['bas', 'avant'] });
  const rect = (ex: number, eb: number, eh: number, z: number): V3[] => [[-W / 2 + ex, y0 + eb, z], [W / 2 - ex, y0 + eb, z], [W / 2 - ex, y1 - eh, z], [-W / 2 + ex, y1 - eh, z]];
  const av = [0, 1, 2, 3].map((): V3 => [0, 0, -1]);
  a.bande(rect(0, 0, 0, zF), rect(e, e, haut, zF), av, av, mat, couleur);
  if (ouverte) return;
  const dedans: V3[] = [[1, 1, 0], [-1, 1, 0], [-1, -1, 0], [1, -1, 0]];
  a.bande(rect(e, e, haut, zF), rect(e, e, haut, zF + 0.012), dedans, dedans, mat, couleur, true, [0.7, 0.4]);
}

/** Deux planches ne sortent jamais du même arbre : d'une porte de bois à l'autre, la teinte bouge d'un rien, et on les compte d'un coup d'œil. */
const planche = (mat: Matiere, couleur: string, x: number) => (mat === 'bois' ? tonDe(couleur, [1, 0.95, 1.025, 0.97][Math.abs(Math.round(x * 41)) % 4]) : couleur);

/** L'OMBRE DES JOINTS : un voile foncé derrière les façades, vu par leurs jeux de quatre millimètres. */
const JOINT = '#6E6B67';
/** Les poils d'un joint brosse. */
const BROSSE = '#4A4844';
export function joint(a: Atelier, x0: number, x1: number, y0: number, y1: number, zFace: number) {
  const z = zFace + 0.0045;
  a.polygone([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, -1], 'noir', JOINT);
}

/** Les façades d'une rangée de portes, avec leurs poignées appariées. */
export function portes(a: Atelier, x0: number, x1: number, y0: number, y1: number, zFace: number, n: number, couleur: string, mat: Matiere = 'laque', hPoignee?: number) {
  const jeu = 0.004;
  joint(a, x0 + 0.001, x1 - 0.001, y0 + 0.001, y1 - 0.001, zFace);
  const lp = (x1 - x0 - jeu * (n + 1)) / n;
  const yP = hPoignee ?? (y0 + y1) / 2;
  for (let k = 0; k < n; k++) {
    const a0 = x0 + jeu + k * (lp + jeu);
    a.boite(a0, a0 + lp, y0 + jeu, y1 - jeu, zFace, zFace + 0.019, mat, planche(mat, couleur, a0), { r: 0.004, sans: ['arriere'], debout: true });
    // Les portes vont par paires : la poignée est du côté où elles se rejoignent.
    const versDroite = k % 2 === 0 && k + 1 < n;
    const xP = versDroite ? a0 + lp - 0.035 : a0 + 0.035;
    poignee(a, xP, yP, zFace, Math.min(0.32, (y1 - y0) * 0.22), true);
  }
}

/** Une colonne de tiroirs. */
export function tiroirs(a: Atelier, x0: number, x1: number, y0: number, y1: number, zFace: number, hauteurs: number[], couleur: string, mat: Matiere = 'laque', boutons = false, debout = false) {
  const jeu = 0.004;
  joint(a, x0 + 0.001, x1 - 0.001, y0 + 0.001, y1 - 0.001, zFace);
  const total = hauteurs.reduce((s, h) => s + h, 0);
  let y = y1;
  for (const h of hauteurs) {
    const hh = ((y1 - y0) * h) / total;
    a.boite(x0 + jeu, x1 - jeu, y - hh + jeu, y - jeu, zFace, zFace + 0.019, mat, planche(mat, couleur, x0 + jeu), { r: 0.004, sans: ['arriere'], debout });
    const yP = y - Math.min(0.05, hh * 0.3);
    if (boutons) {
      bouton(a, x0 + (x1 - x0) * 0.25, yP, zFace);
      bouton(a, x0 + (x1 - x0) * 0.75, yP, zFace);
    } else {
      poignee(a, (x0 + x1) / 2, yP, zFace, Math.min(0.3, (x1 - x0) * 0.5), false);
    }
    y -= hh;
  }
}

export function armoire(a: Atelier, { W, D, H }: Gabarit, c: Commande, nForce?: number) {
  // Une caisse de chêne clair, des portes de laque blanche ; la couleur choisie habille le tout.
  const corps = c.teinte ?? TEINTES.laque;
  const caisse = c.teinte ?? TEINTES.chene;
  const matC: Matiere = c.teinte ? matiereDeFacade(c) : 'bois';
  const zF = -D / 2 + SAILLIE_POIGNEE;
  // Le socle, en retrait et à l'ombre : blanc et presque au nu, on ne le voyait pas, et l'armoire flottait.
  a.boite(-W / 2 + 0.025, W / 2 - 0.025, 0, 0.07, zF + 0.055, D / 2 - 0.01, 'noir', tonDe(JOINT, 0.55), { sans: ['haut', 'bas', 'arriere'] });
  if (c.modele.startsWith('dressing') && W >= 1.5) return dressing(a, { W, D, H }, c, { corps, caisse, matC, zF });
  a.boite(-W / 2, W / 2, 0.07, H, zF + 0.019, D / 2, matC, caisse, { r: 0.003, sans: ['bas'] });
  // Les joues et le chapeau du caisson encadrent les portes : une armoire est une boîte OUVERTE qu'on ferme.
  const j = 0.018;
  for (const x of [-W / 2, W / 2 - j]) a.boite(x, x + j, 0.07, H, zF - 0.002, zF + 0.02, matC, caisse, { r: 0.003, sans: ['arriere'] });
  a.boite(-W / 2 + j, W / 2 - j, H - 0.03, H, zF - 0.002, zF + 0.02, matC, caisse, { r: 0.003, sans: ['arriere'] });
  const n = nForce ?? portesDArmoire(W);
  vantauxACadre(a, -W / 2 + j, W / 2 - j, 0.07, H - 0.03, zF, n, corps, Math.min(1.05, H * 0.5), c.teinte ? matC : 'laque');
}

/**
 * LE DRESSING : des portes de chaque côté, et au milieu la penderie ouverte, ses vêtements, ses
 * tiroirs. Fermé de bout en bout, il était une armoire de plus.
 */
function dressing(a: Atelier, { W, D, H }: Gabarit, c: Commande, { corps, caisse, matC, zF }: { corps: string; caisse: string; matC: Matiere; zF: number }) {
  const j = 0.018;
  const m = borne(W * 0.34, 0.5, 0.95) / 2;
  const [y0, y1] = [0.07, H];
  const zD = D / 2 - 0.02;
  for (const s of [-1, 1]) {
    const [x0, x1] = s < 0 ? [-W / 2, -m] : [m, W / 2];
    a.boite(x0, x1, y0, y1, zF + 0.019, D / 2, matC, caisse, { sans: ['bas'] });
    for (const x of [x0, x1 - j]) a.boite(x, x + j, y0, y1, zF - 0.002, zF + 0.02, matC, caisse, { r: 0.003, sans: ['arriere'] });
    vantauxACadre(a, x0 + j, x1 - j, y0, y1 - 0.03, zF, Math.max(1, Math.round((x1 - x0) / 0.5)), corps, Math.min(1.05, H * 0.5), c.teinte ? matC : 'laque');
  }
  a.boite(-W / 2 + j, W / 2 - j, H - 0.03, H, zF - 0.002, zF + 0.02, matC, caisse, { r: 0.003, sans: ['arriere'] });
  a.boite(-m, m, H - 0.03, H, zF + 0.02, D / 2, matC, caisse, { sans: ['gauche', 'droite', 'avant'] });
  // Le fond et le plancher : la pénombre d'une niche de soixante centimètres.
  a.dansLOmbre(0.5, () => {
    a.polygone([[-m, y0, zD], [m, y0, zD], [m, H - 0.03, zD], [-m, H - 0.03, zD]], [0, 0, -1], matC, caisse);
    a.polygone([[-m, H - 0.03, zF], [m, H - 0.03, zF], [m, H - 0.03, zD], [-m, H - 0.03, zD]], [0, -1, 0], matC, caisse);
  });
  const yT = y0 + Math.min(0.6, H * 0.28);
  a.boite(-m, m, y0, yT - 0.02, zF + 0.02, zD, matC, caisse, { sans: ['gauche', 'droite', 'arriere', 'bas', 'haut'] });
  tiroirs(a, -m, m, y0, yT - 0.02, zF, [1, 1, 1], corps, c.teinte ? matC : 'laque');
  a.boite(-m, m, yT - 0.02, yT, zF, zD, matC, caisse, { sans: ['gauche', 'droite', 'arriere'] });
  const yE = H - 0.36;
  a.boite(-m, m, yE, yE + 0.02, zF + 0.01, zD, matC, caisse, { sans: ['gauche', 'droite', 'arriere'] });
  const yB = yE - 0.06;
  a.tube([-m, yB, 0.01], [m, yB, 0.01], 0.011, 0.011, 'inox', TEINTES.inox, { seg: 6, bouts: 'aucun' });
  const n = Math.max(4, Math.round((2 * m - 0.1) / 0.075));
  for (let k = 0; k < n; k++) vetement(a, -m + 0.06 + (k * (2 * m - 0.14)) / (n - 1), yB + 0.012, zF + 0.05, zD - 0.03, (yB - yT) * (k % 3 === 1 ? 0.84 : 0.62) + c.hasard() * 0.05, PENDERIE[(k + 1) % PENDERIE.length], c.hasard);
  // Deux boîtes de rangement sur la tablette du haut.
  for (const s of [-1, 1]) a.boite(s < 0 ? -m + 0.03 : 0.015, s < 0 ? -0.015 : m - 0.03, yE + 0.02, yE + 0.21, zF + 0.05, zD - 0.02, 'tissu', s < 0 ? TEINTES.ecru : tonDe(TEINTES.ecru, 0.78), { r: 0.012, sans: ['bas', 'arriere'] });
}

/**
 * DES VANTAUX À CADRE FIN. Une porte lisse, haute de deux mètres, vue de près,
 * n'est qu'une plaque : rien n'y dit où elle commence. Un cadre de sept
 * centimètres, son panneau en retrait de quatorze millimètres, l'ombre qu'il
 * reçoit en haut : on compte les portes d'un coup d'œil. Vingt-six triangles
 * par porte, quatre de moins que la plaque aux arêtes chanfreinées.
 */
function vantauxACadre(a: Atelier, x0: number, x1: number, y0: number, y1: number, zFace: number, n: number, couleur: string, yPoignee: number, mat: Matiere = 'laque') {
  // Le fil d'une porte d'armoire monte.
  a.veiner(1);
  const [jeu, creux, b, pan] = [0.006, 0.014, 0.07, 0.011];
  joint(a, x0 + 0.001, x1 - 0.001, y0 + 0.001, y1 - 0.001, zFace + creux);
  const lp = (x1 - x0 - jeu * (n + 1)) / n;
  type Cadre = [number, number, number, number, number];
  /** Un tour de porte : du contour `u` au contour `v`, un quart par côté (bas, droite, haut, gauche), chacun sa part de jour. */
  const tour = (u: Cadre, v: Cadre, normales: V3[], jours: number[]) => {
    const coins = ([p0, p1, q0, q1, z]: Cadre): V3[] => [[p0, q0, z], [p1, q0, z], [p1, q1, z], [p0, q1, z]];
    const [A, B] = [coins(u), coins(v)];
    for (let k = 0; k < 4; k++) a.dansLOmbre(jours[k], () => a.polygone([A[k], A[(k + 1) % 4], B[(k + 1) % 4], B[k]], normales[k], mat, couleur));
  };
  const face: V3 = [0, 0, -1];
  const dehors: V3[] = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]];
  const dedans = dehors.map((q): V3 => [-q[0], -q[1], 0]);
  for (let k = 0; k < n; k++) {
    const [p0, p1] = [x0 + jeu + k * (lp + jeu), x0 + jeu + k * (lp + jeu) + lp];
    const [q0, q1] = [y0 + jeu, y1 - jeu];
    const [i0, i1, h0, h1] = [p0 + b, p1 - b, q0 + b, q1 - b];
    tour([p0, p1, q0, q1, zFace], [p0, p1, q0, q1, zFace + 0.019], dehors, [0.8, 0.8, 1, 0.8]);
    tour([p0, p1, q0, q1, zFace], [i0, i1, h0, h1, zFace], [face, face, face, face], [1, 1, 1, 1]);
    // La moulure, biaise : clair en bas, où tombe le jour, sombre en haut. D'aplomb, son tranchant ne se voyait pas de face.
    const [v0, v1, w0, w1] = [i0 + pan, i1 - pan, h0 + pan, h1 - pan];
    tour([i0, i1, h0, h1, zFace], [v0, v1, w0, w1, zFace + creux], dedans, [1, 0.6, 0.42, 0.66]);
    a.dansLOmbre(0.9, () => a.polygone([[v0, w0, zFace + creux], [v1, w0, zFace + creux], [v1, w1, zFace + creux], [v0, w1, zFace + creux]], face, mat, couleur));
    const versDroite = k % 2 === 0 && k + 1 < n;
    poignee(a, versDroite ? p1 - b / 2 : p0 + b / 2, yPoignee, zFace, Math.min(0.32, (y1 - y0) * 0.22), true, 0.006);
  }
}

/** L'arête d'un plan de travail, adoucie devant et derrière : c'est elle qui prend le jour. Les bouts restent francs, un module joint l'autre. */
const ARETE_DU_PLAN: V3 = [0, 0.005, 0.005];

/**
 * Un meuble bas de cuisine. `facade` : tiroirs et portes mêlés, des tiroirs
 * seuls (le casserolier, sous une plaque), un four encastré, ou une façade
 * d'un seul tenant (le lave-vaisselle intégré).
 */
export function cuisineBas(a: Atelier, { W, D, H }: Gabarit, c: Commande, sansPlan = false, facade: 'mixte' | 'tiroirs' | 'four' | 'pleine' = 'mixte') {
  /*
    LE FIL MONTE, D'UNE FAÇADE À L'AUTRE. Chaque planche prenait le sens de sa
    longueur : une porte de soixante, plus large que haute, se veinait en
    travers à côté d'un lave-vaisselle veiné debout. Un cuisiniste débite
    toute la ligne dans le même sens : tiroirs, portes et joues se suivent.
  */
  // Des façades de chêne clair sous un plan de quartz ; la couleur choisie, elle, est une laque.
  const corps = c.teinte ?? TEINTES.chene;
  const matF: Matiere = c.teinte ? matiereDeFacade(c) : 'bois';
  const hPlinthe = 0.1;
  const ePlan = 0.038;
  const zF = -D / 2 + SAILLIE_POIGNEE;
  a.boite(-W / 2, W / 2, 0, hPlinthe, zF + 0.05, D / 2 - 0.01, 'noir', TEINTES.anthracite);
  // Un îlot, une presqu'île se voient de dos : le plan y déborde, au lieu de finir au ras du panneau.
  a.boite(-W / 2, W / 2, hPlinthe, H - ePlan, zF + 0.019, D / 2 - (c.modele.startsWith('ilot') || attribut(c, 'Dos') ? 0.015 : 0), matF, corps, { sans: ['bas', 'haut'], debout: true });
  // Le plan de quartz clair, chant droit : c'est lui qu'on voit de dessus, et il se détache du parquet.
  if (!sansPlan) a.boite(-W / 2, W / 2, H - ePlan, H, -D / 2, D / 2, 'pierre', c.dessus ?? TEINTES.quartz, { r: ARETE_DU_PLAN });
  // Les façades, par modules de soixante : tiroirs à gauche, portes ensuite.
  const [g, d] = (attribut(c, 'Coin') ?? '0,0').split(',').map(Number);
  const x0 = -W / 2 + g;
  // Un reste d'angle trop étroit pour une porte : du panneau, et pas une poignée de dix centimètres.
  const lV = g + d > 0 && W - g - d < 0.25 ? 0 : W - g - d;
  // Dans un angle, une bande lisse jusqu'à la façade d'en face : c'est elle qui laisse s'ouvrir les portes.
  for (const [b0, b1] of (lV > 0 ? [[Math.max(-W / 2, x0 - 0.045), x0], [x0 + lV, Math.min(W / 2, x0 + lV + 0.045)]] : [[g > 0.1 ? x0 - 0.045 : -W / 2, d > 0.1 ? W / 2 - d + 0.045 : W / 2]])) if (b1 - b0 > 0.01) a.boite(b0, b1, hPlinthe, H - ePlan, zF, zF + 0.019, matF, corps, { sans: ['bas', 'haut', 'arriere'], debout: true });
  if (lV < 0.1) return;
  const nCol = Math.max(1, Math.round(lV / 0.6));
  const lc = lV / nCol;
  if (facade === 'pleine') return tiroirs(a, -W / 2, W / 2, hPlinthe, H - ePlan, zF, [1], corps, matF, false, true);
  if (facade === 'four') {
    // Le four, juste sous le plan ; dessous, le tiroir qui reste.
    const lF = Math.min(W, 0.6);
    const f0 = Math.max(hPlinthe, H - ePlan - 0.6);
    facadeDeFour(a, -lF / 2 + 0.003, lF / 2 - 0.003, f0 + 0.003, H - ePlan - 0.003, zF);
    if (f0 - hPlinthe > 0.08) tiroirs(a, -W / 2, W / 2, hPlinthe, f0, zF, [1], corps, matF, false, true);
    return;
  }
  for (let k = 0; k < nCol; k++) {
    const xk = x0 + k * lc;
    if (facade === 'tiroirs' || (k === 0 && nCol > 1)) tiroirs(a, xk, xk + lc, hPlinthe, H - ePlan, zF, [1, 1.4, 1.6], corps, matF, false, true);
    else {
      tiroirs(a, xk, xk + lc, H - ePlan - 0.17, H - ePlan, zF, [1], corps, matF, false, true);
      portes(a, xk, xk + lc, hPlinthe, H - ePlan - 0.17, zF, lc > 0.75 ? 2 : 1, corps, matF, H - ePlan - 0.24);
    }
  }
}

export function meubleHaut(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  // Il se repeint, comme les autres meubles (voir « Décorer »).
  const corps = c.teinte ?? TEINTES.chene;
  const matF: Matiere = c.teinte ? matiereDeFacade(c) : 'bois';
  const n = portesDuMeubleHaut(W, c.attributs).nombre;
  if (c.modele.startsWith('meublehautvitre')) {
    /*
      LE MEUBLE HAUT VITRÉ — un caisson ouvert, une étagère, ce qu'on y
      range, et des portes de verre à cadre : on voit au travers.
    */
    const e = 0.016;
    const zF = -D / 2 + 0.004;
    const zA = zF + 0.02;
    a.boite(-W / 2, W / 2, 0, H, zA, D / 2, matF, corps, { r: 0.002, sans: ['avant'] });
    const cadre = (q: number): V3[] => [[-W / 2 + q, q, zA], [W / 2 - q, q, zA], [W / 2 - q, H - q, zA], [-W / 2 + q, H - q, zA]];
    const av = [0, 1, 2, 3].map((): V3 => [0, 0, -1]);
    a.bande(cadre(0), cadre(e), av, av, matF, corps);
    const [x0, x1, yE] = [-W / 2 + e, W / 2 - e, H / 2];
    for (const [y0, y1] of [[e, yE - e / 2], [yE + e / 2, H - e]]) niche(a, x0, x1, y0, y1, zA, D / 2 - e, matF, corps, 0.62);
    a.polygone([[x0, yE - e / 2, zA], [x1, yE - e / 2, zA], [x1, yE + e / 2, zA], [x0, yE + e / 2, zA]], [0, 0, -1], matF, corps);
    /*
      UNE VRAIE VAISSELLE : des piles d'assiettes, des bols emboîtés, des verres, des tasses. Quatorze
      gobelets identiques en deux rangs faisaient une vitrine de magasin. Chaque pile est d'une seule pièce.
    */
    const hE = H / 2 - 1.5 * e;
    const pile = (x: number, y: number, r: number, h: number, pied: number, seg = 11) =>
      a.tour([[r * pied, y], [r, y + h * (pied > 0.6 ? 0.18 : 0.55), true], [r, y + h, true], [0, y + h * 0.8]], x, 0.01, 'ceramique', TEINTES.ceramique, { seg });
    const nb = Math.max(2, Math.floor((x1 - x0) / 0.19));
    [e, yE + e / 2].forEach((y, rang) => {
      for (let k = 0; k < nb; k++) {
        const x = x0 + ((k + 0.5) * (x1 - x0)) / nb;
        const sorte = (k + rang * 2) % 4;
        if (sorte === 0) pile(x, y, Math.min(0.068, D * 0.26), Math.min(0.075, hE * 0.4), 0.62, 13);
        else if (sorte === 1) pile(x, y, 0.05, Math.min(0.1, hE * 0.5), 0.5);
        else for (const s of [-1, 1]) pile(x + s * 0.034, y, 0.028, Math.min(sorte === 2 ? 0.12 : 0.085, hE * 0.6), 0.8, 8);
      }
    });
    // Les portes : un cadre, et le verre.
    const jeu = 0.004;
    const lp = (W - jeu * (n + 1)) / n;
    const b = 0.045;
    for (let k = 0; k < n; k++) {
      const x0 = -W / 2 + jeu + k * (lp + jeu);
      const x1 = x0 + lp;
      a.boite(x0, x1, jeu, jeu + b, zF, zF + 0.019, matF, corps, { r: 0.002 });
      a.boite(x0, x1, H - jeu - b, H - jeu, zF, zF + 0.019, matF, corps, { r: 0.002 });
      a.boite(x0, x0 + b, jeu + b, H - jeu - b, zF, zF + 0.019, matF, corps, { r: 0.002 });
      a.boite(x1 - b, x1, jeu + b, H - jeu - b, zF, zF + 0.019, matF, corps, { r: 0.002 });
      vitre(a, [x0 + b, x1 - b, jeu + b, H - jeu - b, zF + 0.007, zF + 0.011]);
    }
    return;
  }
  const zF = -D / 2 + SAILLIE_POIGNEE;
  /*
    SES JOUES DESCENDENT, son fond remonte de deux centimètres : vu d'en bas, c'est un caisson, pas
    un pavé. Un profil d'aluminium y cache la réglette qui éclaire le plan de travail.
  */
  const [j, r] = [0.018, Math.min(0.022, H * 0.1)];
  a.boite(-W / 2 + j, W / 2 - j, r, H, zF + 0.019, D / 2, matF, corps, { sans: ['gauche', 'droite', 'avant'] });
  for (const x of [-W / 2, W / 2 - j]) a.boite(x, x + j, 0, H, zF + 0.002, D / 2, matF, corps, { r: 0.0035 });
  if (W > 0.3) a.boite(-W / 2 + 0.06, W / 2 - 0.06, r - 0.012, r, zF + 0.05, zF + 0.075, 'inox', TEINTES.inox, { sans: ['haut'] });
  portes(a, -W / 2 + 0.002, W / 2 - 0.002, 0.004, H, zF, n, corps, matF, Math.min(0.16, H * 0.25));
}

/**
 * L'ARMOIRE DE TOILETTE — un caisson peu profond, accroché au-dessus du
 * lavabo, ses portes en miroir.
 */
function armoireDeToilette(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const corps = c.teinte ?? TEINTES.laque;
  a.boite(-W / 2, W / 2, 0, H, -D / 2 + 0.02, D / 2, 'laque', corps, { r: 0.004, seg: 1 });
  const n = W > 0.5 ? 2 : 1;
  const jeu = 0.004;
  const lp = (W - jeu * (n + 1)) / n;
  for (let k = 0; k < n; k++) {
    const x0 = -W / 2 + jeu + k * (lp + jeu);
    a.boite(x0, x0 + lp, jeu, H - jeu, -D / 2 + 0.003, -D / 2 + 0.02, 'laque', corps, { r: 0.002, sans: ['arriere'] });
    a.boite(x0 + 0.008, x0 + lp - 0.008, jeu + 0.008, H - jeu - 0.008, -D / 2, -D / 2 + 0.003, 'miroir', TEINTES.chrome, {
      sans: ['arriere'],
    });
  }
}

/** La hotte : une caisse plate et sa cheminée droite, sans pyramide. */
function hotte(a: Atelier, { W, D, H }: Gabarit) {
  const hc = Math.min(0.06, H * 0.3);
  const cl = Math.min(0.28, W * 0.5);
  const cd = Math.min(0.26, D * 0.55);
  a.boite(-W / 2, W / 2, 0.0002, hc, -D / 2, D / 2, 'inox', TEINTES.inox, { r: 0.004 });
  // Le bandeau de commande, tactile, au nu de la face.
  a.boite(-0.09, 0.09, hc * 0.3, hc * 0.7, -D / 2 - 0.0005, -D / 2 + 0.002, 'ecran', TEINTES.ecran, { sans: ['arriere'] });
  a.boite(-cl / 2, cl / 2, hc, H, D / 2 - cd, D / 2, 'inox', TEINTES.inox, { sans: ['bas'] });
  a.boite(-W / 2 + 0.03, W / 2 - 0.03, 0.0, 0.0001, -D / 2 + 0.03, D / 2 - 0.03, 'noir', TEINTES.anthracite, { sans: ['haut'] });
  // Dessous, ce que voit la personne debout : des filtres à lames, un jeu entre eux.
  const filtres = Math.max(2, Math.round((W - 0.1) / 0.28));
  const pas = (W - 0.1) / filtres;
  for (let k = 0; k < filtres; k++) {
    const [u0, u1] = [-W / 2 + 0.05 + k * pas + 0.004, -W / 2 + 0.05 + (k + 1) * pas - 0.004];
    for (let q = 0; q < 6; q++) {
      const [v0, v1] = [q, q + 0.72].map((t) => -D / 2 + 0.06 + (t * (D - 0.12)) / 5.72);
      a.polygone([[u0, -0.0008, v0], [u1, -0.0008, v0], [u1, -0.0008, v1], [u0, -0.0008, v1]], [0, -1, 0], 'inox', TEINTES.inox);
    }
  }
}

/*
  LA COULEUR CHOISIE VAUT POUR TOUS — testeur 3D, tour 5 : « Décorer »
  proposait ses couleurs à la commode, au caisson, au meuble à chaussures, aux
  étagères, aux casiers, au portemanteau, au portant, au miroir et au lit
  bébé, qui ne lisaient pas `c.teinte` : ils restaient blancs ou de bois
  clair. Comme au chevet, elle habille tout le meuble ; ce qu'on y pose
  (livres, linge, vêtements) et le métal des poignées gardent la leur.
*/
/** Une façade franchement brune est de bois, et son fil se voit ; grise, blanche ou d'une autre couleur, c'est une laque. */
export function matiereDeFacade(c: Commande): Matiere {
  const [r, b] = [1, 5].map((i) => parseInt((c.teinte ?? '#000000').slice(i, i + 2), 16));
  return c.teinte && estUnBois(c.teinte) && r - b >= r * 0.16 ? 'bois' : 'laque';
}

function commode(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const bois = c.teinte ?? c.cotes ?? TEINTES.chene;
  const corps: Matiere = c.teinte ? matiereDeFacade(c) : 'bois';
  const hPied = Math.min(0.14, H * 0.15);
  pieds(a, [-W / 2 + 0.04, W / 2 - 0.04], [-D / 2 + 0.05, D / 2 - 0.05], 0, hPied, 0.018, 0.012, corps, bois);
  const zF = -D / 2 + SAILLIE_BOUTON - 0.003;
  const e = 0.018;
  caisseEncadree(a, W, hPied, H, zF, D / 2, corps, bois, [e, 0.022]);
  const n = Math.max(2, Math.round((H - hPied) / 0.22));
  tiroirs(a, -W / 2 + e - 0.001, W / 2 - e + 0.001, hPied + e - 0.001, H - 0.021, zF + 0.003, new Array(n).fill(1), c.teinte ?? TEINTES.laque, matiereDeFacade(c), true);
}

// La couleur choisie habille tout le meuble, pas seulement ses côtés (revue « Théo »).
function chevet(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const hPied = Math.min(0.16, H * 0.28);
  const bois = c.teinte ?? c.cotes ?? TEINTES.chene;
  pieds(a, [-W / 2 + 0.03, W / 2 - 0.03], [-D / 2 + 0.05, D / 2 - 0.03], 0, hPied, 0.016, 0.01, 'bois', bois);
  const e = 0.018;
  const zF = -D / 2 + SAILLIE_BOUTON - 0.003;
  const hT = Math.min(0.15, (H - hPied) * 0.4);
  const yT = H - e - hT;
  caisseEncadree(a, W, hPied, H, zF, D / 2, 'bois', bois, [e, e], true);
  niche(a, -W / 2 + e, W / 2 - e, hPied + e, yT, zF, D / 2 - e, 'bois', bois);
  // La traverse sous le tiroir, puis sa façade, qui rentre dans le cadre.
  a.boite(-W / 2 + e, W / 2 - e, yT, yT + 0.014, zF, zF + 0.03, 'bois', bois, { sans: ['gauche', 'droite', 'arriere', 'haut', 'bas'] });
  // Le jour autour du tiroir est du bois dans l'ombre : pas une matière de plus.
  const [b0, b1] = [yT + 0.014, H - e];
  a.dansLOmbre(0.12, () => a.polygone([[-W / 2 + e, b0, zF + 0.012], [W / 2 - e, b0, zF + 0.012], [W / 2 - e, b1, zF + 0.012], [-W / 2 + e, b1, zF + 0.012]], [0, 0, -1], 'bois', bois));
  a.boite(-W / 2 + e + 0.003, W / 2 - e - 0.003, b0 + 0.003, b1 - 0.003, zF + 0.003, zF + 0.02, 'laque', c.teinte ?? TEINTES.laque, { r: 0.004, sans: ['arriere'] });
  bouton(a, 0, (b0 + b1) / 2, zF + 0.003);
  // Le plateau relevé à part garde sa couleur : une feuille sur le dessus.
  if (c.dessus && c.dessus !== bois) a.boite(-W / 2, W / 2, H - e, H + 0.0006, -D / 2 + 0.02, D / 2, 'bois', c.dessus, { sans: ['bas'] });
}

function caisson(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const corps = c.teinte ?? TEINTES.laque;
  for (const x of [-W / 2 + 0.04, W / 2 - 0.04]) {
    for (const z of [-D / 2 + 0.04, D / 2 - 0.04]) a.tube([x - 0.012, 0.022, z], [x + 0.012, 0.022, z], 0.022, 0.022, 'noir', TEINTES.noir, { seg: 10 });
  }
  const zF = -D / 2 + SAILLIE_POIGNEE;
  a.boite(-W / 2, W / 2, 0.045, H, zF + 0.019, D / 2, 'laque', corps, { r: 0.004 });
  tiroirs(a, -W / 2, W / 2, 0.045, H, zF, [1, 1, 1.8], corps);
}

function meubleChaussures(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const corps = c.teinte ?? TEINTES.laque;
  const zF = -D / 2 + SAILLIE_POIGNEE;
  a.boite(-W / 2, W / 2, 0, 0.05, zF + 0.04, D / 2, 'noir', TEINTES.anthracite);
  // Le caisson s'arrête sous le plateau : leurs dessus confondus se
  // disputaient l'écran, et le haut clignotait d'une matière à l'autre
  // (diagnostic du patron, version 746).
  a.boite(-W / 2, W / 2, 0.05, H - 0.022, zF + 0.019, D / 2, 'laque', corps, { r: 0.003 });
  a.boite(-W / 2, W / 2, H - 0.022, H, -D / 2, D / 2, 'bois', c.dessus ?? c.teinte ?? c.cotes ?? TEINTES.chene, { r: 0.003 });
  tiroirs(a, -W / 2, W / 2, 0.05, H - 0.022, zF, [1, 1, 1].slice(0, Math.max(2, Math.round((H - 0.07) / 0.38))), corps);
}

function meubleTv(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const corps: Matiere = c.teinte ? matiereDeFacade(c) : 'bois';
  const bois = c.teinte ?? c.cotes ?? TEINTES.chene;
  // Suspendu, il n'a pas de pieds : il tient au mur.
  const suspendu = c.suspendu || c.modele.startsWith('meubletvsuspendu');
  const hPied = suspendu ? 0 : Math.min(0.12, H * 0.3);
  if (!suspendu) pieds(a, [-W / 2 + 0.05, W / 2 - 0.05], [-D / 2 + 0.05, D / 2 - 0.05], 0, hPied, 0.017, 0.012, corps, bois);
  const [zF, e] = [-D / 2, 0.02];
  const [y0, y1] = [hPied + e, H - e];
  caisseEncadree(a, W, hPied, H, zF, D / 2, corps, bois, [e, e], true);
  /*
    DEUX ABATTANTS SANS BOUTON, une niche au milieu. Les quatre boutons de noyer
    en faisaient une commode couchée ; on ouvre ces portes-là du bout des doigts,
    par le jour d'un centimètre et demi laissé sous le plateau.
  */
  const tiers = (W - 2 * e) * 0.34;
  const [n0, n1] = [-W / 2 + e + tiers, W / 2 - e - tiers];
  const facadeMat = matiereDeFacade(c);
  for (const s of [-1, 1]) {
    const [x0, x1] = s < 0 ? [-W / 2 + e, n0 - 0.001] : [n1 + 0.001, W / 2 - e];
    a.dansLOmbre(0.55, () => joint(a, x0, x1, y0, y1, zF + 0.0155));
    a.boite(x0 + 0.003, x1 - 0.003, y0 + 0.003, y1 - 0.015, zF + 0.002, zF + 0.021, facadeMat, c.teinte ?? TEINTES.laque, { r: 0.004, sans: ['arriere', 'bas'] });
  }
  niche(a, n0 + e, n1 - e, y0, y1, zF, D / 2 - e, corps, bois, 0.42);
  for (const x of [n0, n1 - e]) a.polygone([[x, y0, zF], [x + e, y0, zF], [x + e, y1, zF], [x, y1, zF]], [0, 0, -1], corps, bois);
  // La tablette de la niche, et le boîtier qu'on y glisse : sans rien, on ne voyait qu'un trou.
  const yM = y0 + (y1 - y0) * 0.56;
  if (y1 - y0 > 0.2) a.boite(n0 + e, n1 - e, yM, yM + 0.014, zF + 0.03, D / 2 - e, corps, bois, { sans: ['gauche', 'droite', 'arriere'] });
  const xB = n0 + e + (n1 - n0 - 2 * e) * 0.36;
  const lB = Math.min(0.13, (n1 - n0 - 2 * e) * 0.3);
  if (D > 0.14) a.boite(xB - lB, xB + lB, y0 + 0.004, y0 + 0.048, zF + Math.min(0.07, D * 0.25), Math.min(zF + 0.25, D / 2 - 0.03), 'noir', JOINT + '*0.16', { r: 0.004, sans: ['bas', 'arriere'] });
}

function buffet(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const corps: Matiere = c.teinte ? matiereDeFacade(c) : 'bois';
  const hPied = Math.min(0.16, H * 0.2);
  pieds(a, [-W / 2 + 0.05, W / 2 - 0.05], [-D / 2 + 0.06, D / 2 - 0.05], 0, hPied, 0.018, 0.012, corps, c.teinte ?? c.cotes ?? TEINTES.chene);
  const zF = -D / 2 + SAILLIE_POIGNEE - 0.003;
  const e = 0.02;
  caisseEncadree(a, W, hPied, H, zF, D / 2, corps, c.teinte ?? TEINTES.chene, [e, 0.026]);
  const n = Math.max(1, Math.round(W / 0.45));
  portes(a, -W / 2 + e - 0.001, W / 2 - e + 0.001, hPied + e - 0.001, H - 0.025, zF + 0.003, n, c.teinte ?? TEINTES.laque, matiereDeFacade(c), H - 0.2);
}

/** Une tablette à garnir : de x0 à x1, posée en y, haute de h, son bord avant en zBord, son fond en zFond. */
export interface Tablette { x0: number; x1: number; y: number; h: number; zBord: number; zFond: number }

/** Où s'alignent les dos : à deux centimètres du bord, comme on les range à la main. */
const RETRAIT_DES_DOS = 0.02;

/**
 * UNE RANGÉE DE LIVRES, debout, dos au jour.
 *
 * Relevé du patron : « les livres sont beaucoup trop enfoncés à l'intérieur des
 * étagères ». Ils partaient du FOND ; ils partent du bord, et le vide est
 * derrière eux, où personne ne le voit. La tranche du haut montre ses pages. Un
 * flanc que le voisin cache ne se fabrique pas. Rend où elle s'arrête.
 */
export function rangee(a: Atelier, t: Tablette, hasard: () => number, serre = false): number {
  const [pages, ...couvertures] = TEINTES.livres;
  const fin = t.x1 - 0.006;
  const grand = Math.min(t.h - 0.025, 0.2 + hasard() * 0.075);
  if (grand < 0.08) return t.x0;
  let x = t.x0 + 0.004;
  let derniere = -1;
  let haut = grand;
  const lots: { x0: number; x1: number; h: number; z: number; teinte: number; jour: number }[] = [];
  while (x + 0.016 < fin) {
    const x0 = x;
    const h = grand * (0.72 + hasard() * 0.28);
    // Le plus grand vient un peu plus au bord : de deux voisins, un seul montre alors son flanc.
    const z = t.zBord + RETRAIT_DES_DOS + (1 - h / grand) * 0.045;
    // Jamais deux séries voisines de la même couleur.
    let teinte = Math.floor(hasard() * TEINTES.livres.length);
    if (teinte === derniere) teinte = (teinte + 1) % TEINTES.livres.length;
    derniere = teinte;
    const jour = 0.88 + hasard() * 0.16;
    const moyenne = 0.016 + hasard() * hasard() * 0.032;
    // Un seul livre le plus souvent, deux ou trois tomes parfois : au-delà, ils se lisent comme un bloc rayé.
    const tirage = hasard();
    const n = tirage < 0.5 ? 1 : tirage < 0.82 ? 2 : 3;
    for (let k = 0; k < n; k++) {
      // D'un tome à l'autre, l'épaisseur change, et un peu la lumière.
      const ep = moyenne * (n > 1 ? 0.72 + hasard() * 0.62 : 1);
      if (x + ep > fin) break;
      const j = jour * (n > 1 ? 0.94 + hasard() * 0.12 : 1);
      // Le dos est rond : une arête au jour, l'autre dans l'ombre. C'est ce trait sombre qui sépare deux livres.
      const rond: [number, number, number, number, number][] = [[x, z, -0.35, -1, j * 1.06], [x + ep, z, 0.35, -1, j * 0.68]];
      if (ep > 0.034) rond.splice(1, 0, [x + ep * 0.72, z, 0, -1, j]);
      a.nappe(rond, t.y, t.y + h, 'papier', TEINTES.livres[teinte]);
      x += ep;
    }
    if (x === x0) break;
    lots.push({ x0, x1: x, h, z, teinte, jour });
    // Le titre : un trait clair sur les dos foncés, foncé sur les clairs.
    if (x - x0 > 0.02 && hasard() < 0.45) {
      const yt = t.y + h * (0.62 + hasard() * 0.18);
      const encre = teinte === 0 || teinte === 3 ? couvertures[Math.floor(hasard() * 2) * 2 + 1] : pages;
      a.boite(x0 + 0.002, x - 0.002, yt, yt + h * 0.055, z - 0.0012, z, 'papier', encre, { sans: ['bas', 'haut', 'gauche', 'droite', 'arriere'] });
    }
    haut = h;
    x += 0.0008;
  }
  lots.forEach((l, k) => {
    const p = Math.min(t.zFond - l.z, l.h * 0.72);
    const cache = (v?: { h: number }) => !!v && v.h >= l.h;
    const sans: OptionsBoite['sans'] = ['bas', 'haut', 'avant', 'arriere'];
    if (cache(lots[k - 1])) sans.push('gauche');
    if (cache(lots[k + 1])) sans.push('droite');
    if (sans.length < 6) a.dansLOmbre(l.jour * 0.86, () => a.boite(l.x0, l.x1, t.y, t.y + l.h, l.z, l.z + p, 'papier', TEINTES.livres[l.teinte], { sans }));
    a.dansLOmbre(0.86, () => a.boite(l.x0, l.x1, t.y, t.y + l.h, l.z, l.z + p, 'papier', pages, { sans: ['bas', 'gauche', 'droite', 'avant', 'arriere'] }));
  });
  // La rangée ne va pas jusqu'au bout : le dernier s'y appuie, son pied un peu plus loin.
  if (!serre) {
    const h = Math.min(grand, haut) * 0.96;
    const pente = 0.17;
    const pied = x + h * Math.sin(pente);
    const z = t.zBord + RETRAIT_DES_DOS + 0.004;
    a.avec(tourner('z', pente, [pied, t.y, 0]), () =>
      a.boite(pied, pied + 0.022, t.y, t.y + h, z, Math.min(t.zFond, z + h * 0.7), 'papier', TEINTES.livres[(Math.max(0, derniere) + 2) % TEINTES.livres.length], { sans: ['bas', 'arriere'] }),
    );
    x = pied + 0.024;
  }
  return x;
}

/** Des livres couchés, en pile, du plus grand au plus petit. */
export function pile(a: Atelier, t: Tablette, n: number, hasard: () => number): number {
  let y = t.y;
  const l = Math.min(0.24, t.x1 - t.x0);
  const de = Math.floor(hasard() * TEINTES.livres.length);
  for (let k = 0; k < n; k++) {
    const ep = 0.02 + hasard() * 0.016;
    if (y + ep > t.y + t.h - 0.02) break;
    const w = l * (1 - k * 0.07);
    const x = t.x0 + (l - w) * hasard();
    const z = t.zBord + RETRAIT_DES_DOS + 0.004 + hasard() * 0.012;
    a.boite(x, x + w, y, y + ep, z, Math.min(t.zFond, z + 0.17 - k * 0.01), 'papier', TEINTES.livres[(de + k) % TEINTES.livres.length], { sans: ['bas', 'arriere'] });
    y += ep;
  }
  return y;
}

/** Un vase à col, ou une coupe évasée. */
export function vasePose(a: Atelier, x: number, y: number, z: number, r: number, h: number, coupe: boolean, seg = 11) {
  const profil: [number, number, boolean?][] = coupe
    ? [[r * 0.5, y, true], [r * 0.95, y + h * 0.3], [r * 1.12, y + h * 0.6, true], [r * 1.02, y + h * 0.6, true], [0, y + h * 0.16]]
    : [[r * 0.72, y, true], [r, y + h * 0.4], [r * 0.5, y + h * 0.86], [r * 0.58, y + h, true], [r * 0.4, y + h * 0.9]];
  a.tour(profil, x, z, 'ceramique', TEINTES.ceramique, { seg });
}

/** Un serre-livres : une tôle d'acier noir contre le dernier livre. En quart de rond, du bois du meuble, il faisait une bosse sombre derrière les livres. */
function serreLivres(a: Atelier, x: number, y: number, z0: number, z1: number) {
  a.boite(x, x + 0.004, y, y + 0.14, z0, z1, 'noir', TEINTES.noir, { sans: ['bas', 'arriere'] });
}

/** Une petite plante en pot : elle retombe un peu devant la tablette. */
export function plantule(a: Atelier, x: number, y: number, z: number, r: number, h: number, seg = 11, feuilles = 9) {
  // De loin, l'épaisseur du bord ne se voit pas.
  a.tour([[r * 0.76, y, true], [r, y + r * 1.7, true], ...(seg > 8 ? [[r - 0.006, y + r * 1.7, true] as [number, number, boolean]] : []), [0, y + r * 1.5]], x, z, 'ceramique', TEINTES.ceramique, { seg });
  for (let k = 0; k < feuilles; k++) {
    const ang = k * 2.4;
    const ouvert = 0.35 + (k % 3) * 0.3;
    a.feuille([x, y + r * 1.4, z], [Math.cos(ang) * ouvert, 0.8, Math.sin(ang) * ouvert], [0, 1, 0], Math.min(0.12, h - r * 1.7) * (0.75 + (k % 3) * 0.12), 0.036, TEINTES.vert[k % 2]);
  }
}

/** Un cadre photo, appuyé en arrière. */
export function cadrePose(a: Atelier, x: number, y: number, z: number, w: number, h: number, bois: string, mat: Matiere = 'bois') {
  a.avec(tourner('x', 0.13, [0, y, z]), () => {
    const face: OptionsBoite = { sans: ['bas', 'haut', 'gauche', 'droite', 'arriere'] };
    a.boite(x, x + w, y, y + h, z, z + 0.014, mat, bois, { sans: ['bas', 'arriere'] });
    a.boite(x + 0.012, x + w - 0.012, y + 0.012, y + h - 0.012, z - 0.001, z, 'papier', TEINTES.livres[0], face);
    a.boite(x + w * 0.24, x + w * 0.76, y + h * 0.22, y + h * 0.52, z - 0.002, z, 'papier', TEINTES.livres[1], face);
    a.boite(x + w * 0.24, x + w * 0.76, y + h * 0.52, y + h * 0.78, z - 0.002, z, 'papier', TEINTES.livres[3], face);
  });
}

/** Une boîte de rangement, son couvercle et son étiquette. */
export function boiteRangee(a: Atelier, t: Tablette, h: number, teinte: string) {
  const [z, zf] = [t.zBord + 0.022, Math.min(t.zFond, t.zBord + 0.3)];
  a.boite(t.x0 + 0.004, t.x1 - 0.004, t.y, t.y + h * 0.76, z + 0.004, zf, 'papier', teinte, { sans: ['bas', 'haut', 'arriere'] });
  a.dansLOmbre(0.93, () => a.boite(t.x0, t.x1, t.y + h * 0.76, t.y + h, z, zf, 'papier', teinte, { sans: ['arriere'] }));
  const m = (t.x0 + t.x1) / 2;
  a.boite(m - 0.03, m + 0.03, t.y + h * 0.3, t.y + h * 0.52, z + 0.0025, z + 0.004, 'papier', TEINTES.livres[0], { sans: ['bas', 'haut', 'gauche', 'droite', 'arriere'] });
}

/**
 * CE QU'ON POSE SUR UNE TABLETTE. Des livres surtout, et ce qui vit avec eux.
 * `rang` tourne sur des compositions différentes, une sur deux retournée :
 * d'une tablette à la suivante, on ne retrouve jamais la même.
 */
export function livres(a: Atelier, t: Tablette, hasard: () => number, rang = Math.floor(hasard() * 12), bois: string = TEINTES.chene) {
  const L = t.x1 - t.x0;
  if (L < 0.06 || t.h < 0.1) return;
  const miroir: Affine = [-1, 0, 0, t.x0 + t.x1, 0, 1, 0, 0, 0, 0, 1, 0];
  const garnir = () => {
    const sur = (de: number, a1: number): Tablette => ({ ...t, x0: t.x0 + de, x1: t.x0 + a1 });
    const zObjet = Math.min(t.zBord + 0.1, (t.zBord + t.zFond) / 2);
    const r = Math.min(0.052, (t.zFond - t.zBord) / 2 - 0.012);
    // Trop court pour composer : des livres, et de l'air au bout.
    if (L < 0.5) {
      const cas = rang % 4;
      if (cas === 1 && L > 0.2) {
        const y = pile(a, sur(0.02, Math.min(L - 0.02, 0.24)), 4, hasard);
        if (t.y + t.h - y > 0.12) vasePose(a, t.x0 + 0.13, y, zObjet, r * 0.8, 0.09, true);
      } else rangee(a, sur(0, L * (cas === 0 ? 0.92 : 0.62)), hasard, cas === 0);
      return;
    }
    const droite = L - 0.03;
    switch (rang % 6) {
      case 0: // Des livres, puis une pile et ce qu'on a posé dessus.
        rangee(a, sur(0, L - 0.36), hasard);
        {
          const y = pile(a, sur(droite - 0.235, droite), 3, hasard);
          if (t.y + t.h - y > 0.13) vasePose(a, t.x0 + droite - 0.12, y, zObjet, r * 0.85, Math.min(0.11, t.y + t.h - y - 0.03), hasard() < 0.5);
        }
        break;
      case 1: // Deux boîtes, et des livres serrés contre elles.
        {
          const l = Math.min(0.27, L * 0.3);
          const h = Math.min(t.h - 0.05, 0.17);
          boiteRangee(a, sur(0.02, 0.02 + l), h, TEINTES.livres[3]);
          rangee(a, sur(0.035 + l, L), hasard, true);
        }
        break;
      case 2: // Un cadre, une plante, et quelques livres.
        rangee(a, sur(0, L - 0.42), hasard);
        cadrePose(a, t.x0 + droite - 0.31, t.y, t.zBord + 0.075, 0.155, Math.min(t.h - 0.04, 0.21), bois);
        plantule(a, t.x0 + droite - 0.065, t.y, zObjet, r, Math.min(0.24, t.h - 0.03));
        break;
      case 3: // La rangée pleine.
        rangee(a, sur(0, L), hasard, true);
        break;
      case 4: // Un serre-livres, un vase.
        {
          const x = rangee(a, sur(0, L - 0.28), hasard, true);
          serreLivres(a, x + 0.002, t.y, t.zBord + 0.03, Math.min(t.zFond, t.zBord + 0.13));
          vasePose(a, t.x0 + droite - 0.065, t.y, zObjet, r, Math.min(0.2, t.h - 0.04), false);
        }
        break;
      default: // Une pile au milieu, entre deux rangées.
        {
          const m = Math.max(0.2, L * 0.36);
          rangee(a, sur(0, m), hasard, true);
          pile(a, sur(m + 0.02, m + 0.25), 5, hasard);
          rangee(a, sur(m + 0.27, L), hasard, true);
        }
    }
  };
  if (Math.floor(rang / 6 + rang) % 2) a.avec(miroir, garnir);
  else garnir();
}

function bibliotheque(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const bois = c.teinte ?? TEINTES.chene;
  const mat: Matiere = 'bois';
  const e = 0.018;
  const hSocle = 0.06;
  a.boite(-W / 2, -W / 2 + e, 0, H, -D / 2, D / 2, mat, bois, { r: 0.002 });
  a.boite(W / 2 - e, W / 2, 0, H, -D / 2, D / 2, mat, bois, { r: 0.002 });
  a.boite(-W / 2 + e, W / 2 - e, H - e, H, -D / 2, D / 2, mat, bois);
  // La plinthe, presque au nu : trois centimètres en retrait, la tablette du bas la cachait, et le meuble flottait.
  a.dansLOmbre(0.9, () => a.boite(-W / 2 + e, W / 2 - e, 0, hSocle - e, -D / 2 + 0.01, D / 2, mat, bois, { sans: ['haut', 'bas', 'gauche', 'droite', 'arriere'] }));
  // Le fond, au creux des tablettes : le jour n'y entre qu'à moitié.
  // Il passe devant la plinthe du mur (12 mm) : elle traversait le bas du meuble d'un trait blanc.
  const zFond = D / 2 - 0.018;
  a.dansLOmbre(0.62, () => a.boite(-W / 2 + e, W / 2 - e, hSocle, H - e, zFond, D / 2, mat, bois, { sans: ['haut', 'bas', 'gauche', 'droite'] }));
  // Une tablette de plus d'un mètre plie sous les livres : un montant la porte.
  const travees = Math.max(1, Math.round(W / 0.85));
  const l = (W - e * (travees + 1)) / travees;
  const n = Math.max(2, Math.round((H - hSocle) / 0.34));
  const pas = (H - hSocle - e) / n;
  const depart = Math.floor(c.hasard() * 6);
  for (let v = 0; v < travees; v++) {
    const x0 = -W / 2 + e + v * (l + e);
    if (v > 0) a.boite(x0 - e, x0, hSocle, H - e, -D / 2 + 0.002, zFond, mat, bois, { sans: ['haut', 'bas', 'arriere'] });
    for (let k = 0; k < n; k++) {
      const y = hSocle + k * pas;
      a.boite(x0, x0 + l, y - (k > 0 ? e / 2 : e), y + (k > 0 ? e / 2 : 0), -D / 2 + 0.005, zFond, mat, bois, { sans: ['gauche', 'droite', 'arriere'] });
      livres(a, { x0, x1: x0 + l, y: y + (k > 0 ? e / 2 : 0), h: pas - e, zBord: -D / 2 + 0.005, zFond }, c.hasard, depart + k * 5 + v * 2, bois);
    }
  }
}

function etagereMurale(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  if (c.modele.startsWith('etagerecuisine')) {
    // L'ÉTAGÈRE DE CUISINE : la planche, et des bocaux de verre, pleins.
    a.boite(-W / 2, W / 2, 0, 0.025, -D / 2, D / 2, 'bois', c.teinte ?? TEINTES.chene, { r: 0.003 });
    const n = Math.max(3, Math.floor((W - 0.06) / 0.13));
    const contenus = ['#E9D9A6', tonDe('#B4743F', 0.5), '#B4743F', tonDe('#E9D9A6', 0.86), tonDe('#B4743F', 0.75)];
    for (let k = 0; k < n; k++) {
      const x = -W / 2 + 0.065 + (k * (W - 0.13)) / (n - 1);
      const r = Math.min(D / 2 - 0.015, 0.04 + c.hasard() * 0.015);
      const h = k === 0 ? H - 0.04 : (H - 0.04) * (0.55 + c.hasard() * 0.45);
      const y0 = 0.025;
      a.tour([[0, y0], [r, y0, true], [r, y0 + h * 0.86], [r * 0.8, y0 + h * 0.9], [r * 0.82, y0 + h, true], [0, y0 + h]], x, 0, 'verre', TEINTES.verre, { seg: 9 });
      a.tour([[0, y0 + 0.004], [r - 0.006, y0 + 0.004, true], [r - 0.006, y0 + h * 0.6, true], [0, y0 + h * 0.6]], x, 0, 'linge', contenus[k % contenus.length], { seg: 8 });
      a.tour([[0, y0 + h], [r * 0.86, y0 + h, true], [r * 0.86, y0 + h + 0.012, true], [0, y0 + h + 0.012]], x, 0, 'bois', TEINTES.chene, { seg: 9 });
    }
    return;
  }
  a.boite(-W / 2, W / 2, 0, 0.025, -D / 2, D / 2, 'bois', c.teinte ?? TEINTES.chene, { r: 0.003 });
  livres(a, { x0: -W / 2 + 0.03, x1: W / 2 - 0.02, y: 0.025, h: H - 0.03, zBord: -D / 2, zFond: D / 2 - 0.002 }, c.hasard, 2, c.teinte ?? TEINTES.chene);
}

function casiers(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const n = c.modele.includes('4') || W > 1.1 ? 4 : 2;
  const cadre = 0.04;
  const sep = 0.016;
  const mat: Matiere = 'laque';
  const t = c.teinte ?? TEINTES.laque;
  a.boite(-W / 2, -W / 2 + cadre, 0, H, -D / 2, D / 2, mat, t, { r: 0.003 });
  a.boite(W / 2 - cadre, W / 2, 0, H, -D / 2, D / 2, mat, t, { r: 0.003 });
  a.boite(-W / 2 + cadre, W / 2 - cadre, H - cadre, H, -D / 2, D / 2, mat, t, { r: 0.003 });
  a.boite(-W / 2 + cadre, W / 2 - cadre, 0, cadre, -D / 2, D / 2, mat, t, { r: 0.003 });
  const lx = (W - 2 * cadre - (n - 1) * sep) / n;
  const ly = (H - 2 * cadre - (n - 1) * sep) / n;
  // Les montants et les tablettes : leurs chants, devant et derrière ; l'intérieur des cases, plus bas, s'assombrit vers le mur.
  for (let k = 1; k < n; k++) {
    const x = -W / 2 + cadre + k * lx + (k - 1) * sep;
    const y = cadre + k * ly + (k - 1) * sep;
    const sans: Cote[] = ['gauche', 'droite', 'bas', 'haut'];
    a.boite(x, x + sep, cadre, H - cadre, -D / 2, D / 2, mat, t, { sans });
    a.boite(-W / 2 + cadre, W / 2 - cadre, y, y + sep, -D / 2 + 0.0005, D / 2 - 0.0005, mat, t, { sans });
  }
  // Ce qu'il y a dans les cases : des paniers de tissu, des livres, du vide.
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x0 = -W / 2 + cadre + i * (lx + sep);
      const y0 = cadre + j * (ly + sep);
      const tirage = c.hasard();
      // Derrière un panier, il n'y a rien à voir.
      if (tirage >= 0.3) niche(a, x0, x0 + lx, y0, y0 + ly, -D / 2, D / 2, mat, t, 0.5, false);
      if (tirage < 0.3) {
        const tt = [TEINTES.lin, TEINTES.sauge, TEINTES.argile][Math.floor(c.hasard() * 3)];
        a.boite(x0 + 0.012, x0 + lx - 0.012, y0, y0 + ly - 0.012, -D / 2 + 0.01, D / 2 - 0.01, 'tissu', tt, { r: 0.012, seg: 1 });
        // La poignée du panier : une ouverture, sans matière de plus.
        a.dansLOmbre(0.45, () => a.boite(x0 + lx / 2 - 0.045, x0 + lx / 2 + 0.045, y0 + ly * 0.72, y0 + ly * 0.72 + 0.026, -D / 2 + 0.0085, -D / 2 + 0.01, 'tissu', tt, { sans: ['bas', 'haut', 'gauche', 'droite', 'arriere'] }));
      } else if (tirage < 0.8) {
        livres(a, { x0, x1: x0 + lx, y: y0, h: ly, zBord: -D / 2, zFond: D / 2 - 0.005 }, c.hasard, i + j * 3);
      }
    }
  }
}

/**
 * UNE PORTE D'ACIER. Ce qui dit « acier », ce n'est pas un dégradé peint : c'est
 * le reflet de la pièce, qui glisse quand on passe devant. La tôle est bombée
 * de quelques degrés, comme une vraie : ses normales s'ouvrent d'un bord à
 * l'autre, et `nuanceurMetal` y étire la fenêtre debout. Le bas, qui voit le
 * sol, est un peu plus sombre. Les deux arêtes debout sont rondes ; la face
 * regarde vers −z.
 */
function porteAcier(a: Atelier, x0: number, x1: number, y0: number, y1: number, zF: number, ep: number, mat: Matiere, couleur: string, jours: [number, number]) {
  const [r, l, bombe] = [0.014, x1 - x0, 0.2];
  type Point = [number, number, number, number, number];
  const rond = (cx: number, s: number): Point[] => [0, 1, 2].map((k) => {
    const t = ((k + 0.25) * Math.PI) / 4.5;
    return [cx + s * r * Math.cos((k * Math.PI) / 4), zF + r - r * Math.sin((k * Math.PI) / 4), s * Math.cos(t), -Math.sin(t), 0.86];
  });
  const profil: Point[] = [[x0, zF + ep, -1, 0, 0.6], ...rond(x0 + r, -1), [x0 + l * 0.1, zF, -bombe, -1, 1], [x1 - l * 0.1, zF, bombe, -1, 1], ...rond(x1 - r, 1).reverse(), [x1, zF + ep, 1, 0, 0.6]];
  const au = (jour: number) => profil.map(([x, z, nx, nz, j]): Point => [x, z, nx, nz, j * jour]);
  a.nappe(au(jours[0]), y0, y1, mat, couleur, au(jours[1]));
  // Ses tranches, dans l'ombre du joint.
  for (const [y, n] of [[y0, -1], [y1, 1]]) a.dansLOmbre(0.35, () => a.polygone(profil.map(([x, z]): V3 => [x, y, z]), [0, n, 0], mat, couleur));
}

/** LA BARRE D'UNE PORTE DE FROID : ronde, pleine main, sur deux plots. Noire, elle se lit sur l'acier ; du lot du joint. */
function barreDeFroid(a: Atelier, x: number, y0: number, y1: number, zF: number) {
  const z = zF - 0.025;
  const noir = tonDe(TEINTES.anthracite, 0.62);
  a.tube([x, y0, z], [x, y1, z], 0.0095, 0.0095, 'noir', noir, { seg: 8, bouts: y1 > 1.5 ? 'bas' : 'haut' });
  for (const y of [y0 + 0.04, y1 - 0.06]) a.boite(x - 0.005, x + 0.005, y, y + 0.014, z, zF, 'noir', noir, { sans: ['avant', 'arriere'] });
}

/*
  LE RÉFRIGÉRATEUR — la caisse, son joint noir, puis les portes : c'est le
  retrait du joint qui détache une porte. Congélateur en bas, et deux barres
  qui se font face de part et d'autre de la séparation.
*/
export function refrigerateur(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  /*
    DES PORTES D'ACIER SUR UNE CAISSE PEINTE. Portes et flancs du même gris, d'un
    seul dégradé : un bloc. Les flancs d'un vrai combiné sont peints, d'un gris
    soutenu ; ils partent dans le lot du joint et du socle. La couleur choisie,
    elle, habille tout, en laque.
  */
  const [mat, corps]: [Matiere, string] = c.teinte ? ['laque', c.teinte] : ['inox', TEINTES.inoxBrosse];
  const jours: [number, number] = c.teinte ? [0.92, 1] : [1.28, 1.5];
  const zF = -D / 2 + 0.035;
  const [ep, joints] = [0.05, 0.014];
  const zC = zF + ep + joints;
  const [mC, tC]: [Matiere, string] = c.teinte ? ['laque', c.teinte] : ['noir', tonDe(TEINTES.anthracite, 1.45)];
  a.boite(-W / 2, W / 2, 0.045, H, zC, D / 2, mC, tC, { r: 0.006, seg: 1, sans: ['bas'] });
  // Le joint, en retrait d'un doigt ; le socle, ses lames d'air et ses deux pieds réglables.
  const nuit = tonDe(TEINTES.anthracite, 0.55);
  a.boite(-W / 2 + 0.014, W / 2 - 0.014, 0.06, H - 0.014, zF + 0.01, zC, 'noir', nuit, { sans: ['arriere'] });
  a.boite(-W / 2 + 0.015, W / 2 - 0.015, 0.006, 0.06, zF + 0.055, D / 2 - 0.02, 'noir', nuit, { sans: ['bas', 'haut', 'arriere'] });
  const porte = (x0: number, x1: number, y0: number, y1: number, j = jours) => porteAcier(a, x0, x1, y0, y1, zF, ep, mat, corps, j);
  /** Une plaque noire à fleur de porte : un afficheur, un distributeur. */
  const plaque = (x0: number, x1: number, y0: number, y1: number, z: number, ton: number) =>
    a.polygone([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, -1], 'noir', tonDe(TEINTES.anthracite, ton));
  if (W > 0.8) {
    // L'AMÉRICAIN : deux portes pleine hauteur, le distributeur sur la gauche.
    porte(-W / 2, -0.005, 0.07, H);
    porte(0.005, W / 2, 0.07, H);
    // Le distributeur : sa vitre et ses touches, puis la niche, son fond à l'ombre, la grille où l'on pose le verre.
    const [xd, y0, y1] = [-W / 4 - 0.01, H * 0.52, H * 0.73];
    plaque(xd - 0.1, xd + 0.1, y0, y1, zF - 0.0012, 0.5);
    plaque(xd - 0.088, xd + 0.088, y0 + 0.022, y1 - 0.1, zF - 0.002, 0.86);
    plaque(xd - 0.088, xd + 0.088, y1 - 0.14, y1 - 0.1, zF - 0.0028, 0.3);
    plaque(xd - 0.02, xd + 0.02, y1 - 0.175, y1 - 0.14, zF - 0.0034, 1.7);
    plaque(xd - 0.088, xd + 0.088, y0 + 0.012, y0 + 0.022, zF - 0.002, 2);
    for (let k = -1; k < 2; k++) plaque(xd + k * 0.05 - 0.009, xd + k * 0.05 + 0.009, y1 - 0.056, y1 - 0.046, zF - 0.002, 2.4);
    for (const x of [-0.05, 0.05]) barreDeFroid(a, x, H * 0.33, H * 0.33 + Math.min(0.9, H * 0.5), zF);
    return;
  }
  /*
    LE FRIGO TOP — agent testeur PLAN 3D : un réfrigérateur de 50 cm sous
    un plan de travail recevait les deux poignées d'un combiné, à 30 cm
    au-dessus et 20 cm au-dessous de sa séparation : la poignée basse
    perçait le sol, la haute dépassait de seize centimètres son dessus. Sous
    un mètre, c'est une seule porte et une seule poignée, dans sa hauteur.
  */
  const xP = W / 2 - 0.055;
  if (H < 1) {
    // Vue d'en haut, sa porte ne renvoie que le sol : plus claire, elle reste de l'acier.
    porte(-W / 2, W / 2, 0.07, H, c.teinte ? jours : [1.6, 1.9]);
    const h = Math.min(0.36, (H - 0.06) * 0.5);
    barreDeFroid(a, xP, H - 0.09 - h, H - 0.09, zF);
    return;
  }
  /** L'afficheur, en haut de la porte : une vitre noire et ses deux températures. */
  const afficheur = (yA: number) => {
    plaque(-0.075, 0.075, yA - 0.019, yA + 0.019, zF - 0.0012, 0.5);
    for (const s of [-1, 1]) plaque(s * 0.035 - 0.012, s * 0.035 + 0.012, yA - 0.005, yA + 0.005, zF - 0.002, 2.6);
  };
  if (c.modele === 'congelateur') {
    porte(-W / 2, W / 2, 0.07, H);
    barreDeFroid(a, xP, H * 0.42, H * 0.42 + Math.min(0.5, H * 0.3), zF);
    return afficheur(H - 0.13);
  }
  const hb = Math.min(0.75, H * 0.38);
  porte(-W / 2, W / 2, 0.07, hb - 0.008, [jours[0], (jours[0] + jours[1]) / 2]);
  porte(-W / 2, W / 2, hb + 0.008, H);
  const [basse, haute] = [Math.min(0.3, (hb - 0.06) * 0.6), Math.min(0.5, (H - hb) * 0.5)];
  barreDeFroid(a, xP, hb + 0.07, hb + 0.07 + haute, zF);
  barreDeFroid(a, xP, hb - 0.07 - basse, hb - 0.07, zF);
  afficheur(H - 0.13);
}

/*
  LA CUISSON — plaque à induction, four encastré, micro-ondes.
*/
export function plaqueInduction(a: Atelier, x0: number, x1: number, y: number, z0: number, z1: number) {
  a.boite(x0, x1, y, y + 0.005, z0, z1, 'ecran', TEINTES.ecran, { sans: ['bas'] });
  /*
    SANS FOYER ROND NI MANETTE — relevé du patron : « le modèle de la plaque
    de cuisson est très ancien […] on ne met rien qui ne se vend plus
    aujourd'hui ». Un verre noir, deux grandes zones finement tracées, une
    ligne de commandes tactiles devant.
  */
  const yT = y + 0.0056;
  const trait = 0.0025;
  const plat = (a0: number, a1: number, b0: number, b1: number) =>
    a.polygone([[a0, yT, b0], [a0, yT, b1], [a1, yT, b1], [a1, yT, b0]], [0, 1, 0], 'noir', JOINT);
  const cadre = (a0: number, a1: number, b0: number, b1: number) => {
    plat(a0, a1, b0, b0 + trait);
    plat(a0, a1, b1 - trait, b1);
    plat(a0, a0 + trait, b0 + trait, b1 - trait);
    plat(a1 - trait, a1, b0 + trait, b1 - trait);
  };
  const l = x1 - x0;
  const p = z1 - z0;
  const zones = l > 0.68 ? 3 : 2;
  const pas = (l - 0.06) / zones;
  for (let k = 0; k < zones; k++) cadre(x0 + 0.03 + k * pas + 0.012, x0 + 0.03 + (k + 1) * pas - 0.012, z0 + p * 0.2, z1 - 0.04);
  plat(-0.07 + (x0 + x1) / 2, 0.07 + (x0 + x1) / 2, z0 + p * 0.09, z0 + p * 0.09 + 0.004);
}

/**
 * LA FACE D'UN FOUR ENCASTRÉ : tout en verre noir, un bandeau et son
 * afficheur, un jeu, la porte et sa barre. Ni cadre large, ni manette.
 */
function facadeDeFour(a: Atelier, x0: number, x1: number, y0: number, y1: number, zF: number, barre = true) {
  const hB = Math.min(0.1, (y1 - y0) * 0.2);
  const e = 0.02;
  for (const [b0, b1] of [[y0, y1 - hB - 0.0015], [y1 - hB + 0.0015, y1]]) {
    a.boite(x0, x1, b0, b1, zF, zF + e, 'ecran', TEINTES.ecran, { sans: ['arriere', 'avant'] });
    a.verreSombre(x0, x1, b0, b1, zF, TEINTES.ecran);
  }
  joint(a, x0, x1, y0, y1, zF);
  const xc = (x0 + x1) / 2;
  a.polygone([[xc - 0.03, y1 - hB * 0.6, zF - 0.0008], [xc + 0.03, y1 - hB * 0.6, zF - 0.0008], [xc + 0.03, y1 - hB * 0.4, zF - 0.0008], [xc - 0.03, y1 - hB * 0.4, zF - 0.0008]], [0, 0, -1], 'noir', JOINT);
  if (barre) poignee(a, xc, y1 - hB - 0.045, zF, (x1 - x0) * 0.8, false);
  // La fenêtre de la porte, et les deux grilles qu'on devine derrière : sans elles, un aplat noir.
  const [mx, f0, f1] = [(x1 - x0) * 0.12, y0 + (y1 - y0) * 0.13, y1 - hB - 0.1];
  if (f1 - f0 < 0.12) return;
  const pan = (u0: number, u1: number, v0: number, v1: number, z: number, ton: number) =>
    a.polygone([[u0, v0, z], [u1, v0, z], [u1, v1, z], [u0, v1, z]], [0, 0, -1], 'ecran', `${TEINTES.ecran}*${ton}`);
  pan(x0 + mx, x1 - mx, f0, f1, zF - 0.0008, 1.8);
  for (const t of [0.34, 0.68]) pan(x0 + mx + 0.012, x1 - mx - 0.012, f0 + (f1 - f0) * t, f0 + (f1 - f0) * t + 0.005, zF - 0.0016, 3.4);
}

/** Le micro-ondes : un verre noir d'un bloc, la porte et son bandeau tactile. */
function facadeDeMicroOndes(a: Atelier, x0: number, x1: number, y0: number, y1: number, zF: number) {
  const xb = x0 + Math.min(0.1, (x1 - x0) * 0.22);
  for (const [b0, b1] of [[x0, xb - 0.0015], [xb + 0.0015, x1]]) {
    a.boite(b0, b1, y0, y1, zF, zF + 0.01, 'ecran', TEINTES.ecran, { sans: ['arriere', 'avant'] });
    a.verreSombre(b0, b1, y0, y1, zF, TEINTES.ecran);
  }
  joint(a, x0, x1, y0, y1, zF);
  // La fenêtre de la porte, grise derrière son verre ; au-dessus du bandeau, rien que l'heure.
  const [mx, my] = [0.032, (y1 - y0) * 0.17];
  a.polygone([[xb + mx, y0 + my, zF - 0.0008], [x1 - mx, y0 + my, zF - 0.0008], [x1 - mx, y1 - my, zF - 0.0008], [xb + mx, y1 - my, zF - 0.0008]], [0, 0, -1], 'ecran', `${TEINTES.ecran}*1.9`);
  const y = y1 - (y1 - y0) * 0.2;
  a.polygone([[x0 + 0.02, y - 0.008, zF - 0.0008], [xb - 0.02, y - 0.008, zF - 0.0008], [xb - 0.02, y + 0.008, zF - 0.0008], [x0 + 0.02, y + 0.008, zF - 0.0008]], [0, 0, -1], 'noir', JOINT);
}

/*
  LA CUISSON D'AUJOURD'HUI est encastrée : une plaque au nu du plan de
  travail, sur un casserolier ; un four sous le plan ou en colonne. Un
  appareil relevé par le scan se dessine de même : la cuisinière d'un bloc, à
  manettes, a quitté l'app.
*/
function cuisson(a: Atelier, g: Gabarit, c: Commande) {
  const { W, D, H } = g;
  const m = c.modele;
  if (H < 0.2) {
    plaqueInduction(a, -W / 2, W / 2, Math.max(0, H - 0.006), -D / 2, D / 2);
    return;
  }
  const encastre = c.categorie.includes('oven') || (m.startsWith('four') && !m.startsWith('fouretplaque'));
  if (m.startsWith('microondes') || (encastre && H < 0.42)) {
    const zF = -D / 2 + 0.005;
    a.boite(-W / 2, W / 2, 0, H, zF + 0.01, D / 2, 'noir', TEINTES.anthracite, { r: 0.006 });
    facadeDeMicroOndes(a, -W / 2 + 0.002, W / 2 - 0.002, 0.002, H - 0.002, zF);
    return;
  }
  // Un four seul, sorti de son meuble (l'ancien « Four » du catalogue, un four relevé en colonne).
  if (encastre && !m.startsWith('fourbas') && (H < 0.75 || c.suspendu)) {
    const zF = -D / 2 + SAILLIE_POIGNEE;
    a.boite(-W / 2, W / 2, 0, H, zF + 0.02, D / 2, 'noir', TEINTES.anthracite, { r: 0.004 });
    facadeDeFour(a, -W / 2 + 0.002, W / 2 - 0.002, 0.002, H - 0.002, zF);
    return;
  }
  const four = encastre || m.startsWith('fouretplaque');
  cuisineBas(a, g, c, false, four ? 'four' : 'tiroirs');
  if (encastre) return;
  const lP = Math.min(W - 0.04, W > 0.75 ? 0.78 : 0.58);
  const zP = -D / 2 + 0.045;
  plaqueInduction(a, -lP / 2, lP / 2, H - 0.002, zP, Math.min(D / 2 - 0.03, zP + 0.51));
}

/*
  LE LAVE-LINGE ET SES FRÈRES — hublot chromé, bandeau, bac à produits ;
  le lave-vaisselle, lui, s'intègre sous le plan de travail.
*/
export function electromenager(a: Atelier, g: Gabarit, c: Commande): void {
  const { W, D, H } = g;
  if (c.categorie.includes('dishwasher') || c.modele === 'lv') return cuisineBas(a, g, c, false, 'pleine');
  // Glissé sous le plan de travail (voir `cuisineRelevee`) : le plan de ses voisins court au-dessus de lui.
  if (attribut(c, SOUS_PLAN) && H > 0.6) {
    const ePlan = 0.038;
    a.boite(-W / 2, W / 2, H - ePlan, H, -D / 2, D / 2, 'pierre', c.dessus ?? TEINTES.quartz, { r: ARETE_DU_PLAN });
    return electromenager(a, { W: W - 0.008, D, H: H - ePlan - 0.006 }, { ...c, attributs: [] });
  }
  // Un mètre soixante-dix : le sèche-linge est posé sur le lave-linge, et non une machine étirée.
  if (H >= 1.5) {
    electromenager(a, { W, D, H: H / 2 }, c);
    return a.avec(deplacer(0, H / 2, 0), () => electromenager(a, { W, D, H: H / 2 }, c));
  }
  const corps = c.teinte ?? TEINTES.laque;
  const zF = -D / 2 + SAILLIE_POIGNEE;
  a.boite(-W / 2, W / 2, 0, H, zF, D / 2, 'laque', corps, { r: [0.015, 0.012, 0.015], seg: 1 });
  /** Un trait d'ombre dans la façade : la fente entre deux pièces, à fleur de tôle. */
  const fente = (x0: number, x1: number, y0: number, y1: number) =>
    a.polygone([[x0, y0, zF - 0.0008], [x1, y0, zF - 0.0008], [x1, y1, zF - 0.0008], [x0, y1, zF - 0.0008]], [0, 0, -1], 'noir', JOINT);
  /*
    LA FAÇADE EN TROIS PIÈCES : le bandeau, la porte, le socle. Sans leurs
    fentes, la machine était un cube à hublot. Le bac à produits se détache de
    même, d'un filet autour de lui.
  */
  const yB = H - 0.13;
  const seche = c.modele.startsWith('sl') || /dryer/.test(c.categorie) && !/washer/.test(c.categorie);
  fente(-W / 2 + 0.012, W / 2 - 0.012, yB - 0.005, yB);
  fente(-W / 2 + 0.012, W / 2 - 0.012, 0.084, 0.089);
  if (!seche) {
    fente(-W / 2 + 0.022, -W / 2 + 0.188, H - 0.117, H - 0.023);
    a.boite(-W / 2 + 0.025, -W / 2 + 0.185, H - 0.114, H - 0.026, zF - 0.004, zF, 'laque', corps, { r: 0.004, sans: ['arriere'] });
    // La prise du bac, creusée sous son bord.
    a.dansLOmbre(0.55, () => a.boite(-W / 2 + 0.055, -W / 2 + 0.155, H - 0.113, H - 0.098, zF - 0.0046, zF - 0.003, 'laque', corps, { sans: ['arriere'] }));
  }
  // La trappe du filtre, au pied.
  fente(W / 2 - 0.15, W / 2 - 0.06, 0.022, 0.0245);
  fente(W / 2 - 0.15, W / 2 - 0.06, 0.066, 0.0685);
  /*
    LE BANDEAU : une seule vitre noire, le bouton au milieu, l'heure et trois touches allumées.
    Un rectangle noir et un filet vide ne disaient pas une machine d'aujourd'hui.
  */
  const xV = seche ? -W / 2 + 0.03 : -W / 2 + 0.205;
  const yV = H - 0.07;
  a.boite(xV, W / 2 - 0.022, yV - 0.038, yV + 0.038, zF - 0.003, zF, 'ecran', TEINTES.ecran, { sans: ['arriere'] });
  const xB = xV + (W / 2 - 0.022 - xV) * 0.3;
  a.tube([xB, yV, zF - 0.002], [xB, yV, zF - 0.024], 0.031, 0.028, 'inox', TEINTES.inox, { seg: 18, bouts: 'haut' });
  a.boite(xB - 0.0018, xB + 0.0018, yV + 0.012, yV + 0.026, zF - 0.0246, zF - 0.024, 'ecran', TEINTES.ecran, { sans: ['arriere'] });
  const trait = (x: number, y: number, l: number, h: number) => a.polygone([[x, y, zF - 0.0036], [x + l, y, zF - 0.0036], [x + l, y + h, zF - 0.0036], [x, y + h, zF - 0.0036]], [0, 0, -1], 'laque', corps);
  const x3 = xB + 0.065;
  for (let k = 0; k < 4; k++) trait(x3 + k * 0.0135 + (k > 1 ? 0.006 : 0), yV + 0.002, 0.0085, 0.017);
  for (let k = 0; k < 4; k++) trait(x3 + k * 0.03, yV - 0.02, 0.016, 0.0035);
  // Le hublot : un jonc d'acier, un large verre fumé et bombé, la cuve qu'on devine au fond, la prise à droite.
  const R = Math.min(W, H) * 0.33;
  const yc = Math.max(0.1 + R, (yB + 0.09) / 2);
  a.avec(composer(deplacer(0, yc, zF), tourner('x', -Math.PI / 2)), () => {
    const [mc, tc]: [Matiere, string] = seche ? ['laque', corps] : ['chrome', TEINTES.chrome];
    a.tour([[R, 0, true], [R * 0.995, 0.014], [R * 0.95, 0.026], [R * 0.84, 0.03], [R * 0.8, 0.024, true]], 0, 0, mc, tc, { seg: 28 });
    const verre = tonDe(TEINTES.hublot, 1.35);
    a.tour([[R * 0.8, 0.024, true], [R * 0.7, 0.03], [R * 0.6, 0.02, true]], 0, 0, 'ecran', verre, { seg: 24 });
    a.tour([[R * 0.6, 0.02, true], [R * 0.52, 0.012, true]], 0, 0, 'ecran', tonDe(TEINTES.hublot, 0.5), { seg: 24 });
    a.tour([[R * 0.52, 0.012, true], [R * 0.3, 0.024], [0, 0.03]], 0, 0, 'ecran', tonDe(TEINTES.hublot, 0.78), { seg: 24 });
  });
  a.boite(R * 0.84, R * 0.97, yc - 0.045, yc + 0.045, zF - 0.031, zF - 0.024, 'noir', JOINT, { r: 0.004, sans: ['arriere'] });
}

/**
 * UN TUYAU CINTRÉ D'UN SEUL TENANT. Le col de cygne était fait de tronçons bout
 * à bout : à chaque coude, un jour ouvert sur le dehors, qu'on voyait à un mètre.
 * Les contours se partagent : pas de jour, et moins de triangles. Le tuyau reste
 * dans un plan vertical : `cote` est l'horizontale qui lui est perpendiculaire.
 */
export function tuyau(a: Atelier, p: V3[], r: number, cote: V3, seg = 8) {
  const anneaux = p.map((c, k) => {
    const [q0, q1] = [p[Math.max(0, k - 1)], p[Math.min(p.length - 1, k + 1)]];
    const l = Math.hypot(q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]) || 1;
    const t: V3 = [(q1[0] - q0[0]) / l, (q1[1] - q0[1]) / l, (q1[2] - q0[2]) / l];
    const w: V3 = [cote[1] * t[2] - cote[2] * t[1], cote[2] * t[0] - cote[0] * t[2], cote[0] * t[1] - cote[1] * t[0]];
    const n = Array.from({ length: seg }, (_, i): V3 => {
      const [cs, sn] = [Math.cos((i * 2 * Math.PI) / seg), Math.sin((i * 2 * Math.PI) / seg)];
      return [cs * cote[0] + sn * w[0], cs * cote[1] + sn * w[1], cs * cote[2] + sn * w[2]];
    });
    return { n, t, v: n.map((m): V3 => [c[0] + m[0] * r, c[1] + m[1] * r, c[2] + m[2] * r]) };
  });
  for (let k = 0; k + 1 < p.length; k++) a.bande(anneaux[k].v, anneaux[k + 1].v, anneaux[k].n, anneaux[k + 1].n, 'chrome', TEINTES.chrome);
  const bout = anneaux[p.length - 1];
  a.polygone(bout.v, bout.t, 'chrome', TEINTES.chrome);
}

/*
  L'ÉVIER ET LA VASQUE — une cuve creusée, un plan, un robinet.
*/
export function robinet(a: Atelier, x: number, y: number, z: number, haut: number, portee: number, versAvant = true) {
  const sens = versAvant ? -1 : 1;
  a.tube([x, y, z], [x, y + 0.04, z], 0.024, 0.022, 'chrome', TEINTES.chrome, { seg: 12, bouts: 'haut' });
  // Le col de cygne : il monte, tourne et redescend.
  const n = 6;
  const col = Array.from({ length: n + 1 }, (_, k): V3 => {
    const t = (k / n) * Math.PI;
    return [x, y + haut + Math.sin(t) * portee * 0.35, z + sens * (1 - Math.cos(t)) * (portee / 2)];
  });
  tuyau(a, [[x, y + 0.04, z], ...col], 0.012, [1, 0, 0]);
  a.tube([x + 0.024, y + 0.03, z], [x + 0.07, y + 0.05, z], 0.006, 0.006, 'chrome', TEINTES.chrome, { seg: 6, bouts: 'haut' });
}

/** La bonde, au fond d'une cuve : un disque chromé, vu du dessus. */
export function bonde(a: Atelier, x: number, y: number, z: number, r: number) {
  a.polygone(Array.from({ length: 10 }, (_, k): V3 => [x + r * Math.cos((k * Math.PI) / 5), y, z + r * Math.sin((k * Math.PI) / 5)]), [0, 1, 0], 'chrome', TEINTES.chrome);
}

/** Un contour de cuve : un rectangle aux coins arrondis, à sa hauteur. `jour` : ce qu'il en reçoit. */
export interface Anneau {
  x: [number, number];
  z: [number, number];
  r: number;
  y: number;
  jour?: number;
  /** L'avant en demi-ovale, de cette profondeur (m) : une cuvette. L'arrière garde ses coins `r`. */
  nez?: number;
}

/**
 * UNE CÉRAMIQUE D'UNE SEULE PEAU — baignoire, lavabo.
 *
 * Le rebord était fait de quatre barres aux arêtes chanfreinées, posées en
 * cadre : à chaque rencontre, deux chanfreins ouvraient une entaille, et les
 * coins rapportés, un demi-millimètre plus bas, y sortaient en dents de scie.
 * Une céramique est coulée : ici aussi. Des contours, du bas du tablier au
 * fond de la cuve en passant par le bord, et une bande entre deux contours ;
 * la normale suit la pente, et glisse d'une bande à l'autre.
 *
 * Les contours se donnent dehors en montant, dedans en redescendant. Seize
 * points chacun : trente-deux triangles par bande. Rend le dernier contour.
 */
export function peauCoulee(a: Atelier, anneaux: Anneau[], mat: Matiere, couleur: string, seg = 3): V3[] {
  const dirs = Array.from({ length: 4 * (seg + 1) }, (_, i): [number, number] => {
    const t = (Math.floor(i / (seg + 1)) + (i % (seg + 1)) / seg) * (Math.PI / 2);
    return [Math.cos(t), Math.sin(t)];
  });
  const points = anneaux.map(({ x, z, r: voulu, y, nez }) => {
    const r = Math.max(0.001, Math.min(voulu, (x[1] - x[0]) / 2, (z[1] - z[0]) / 2));
    return dirs.map(([c, s], i): V3 => {
      const q = Math.floor(i / (seg + 1));
      if (nez && q >= 2) return [(x[0] + x[1]) / 2 + ((x[1] - x[0]) / 2) * c, y, z[0] + nez * (1 + s)];
      return [(q === 0 || q === 3 ? x[1] - r : x[0] + r) + r * c, y, (q < 2 ? z[1] - r : z[0] + r) + r * s];
    });
  });
  /** La normale de la bande `i` au point `k` : vers le dehors, vers le haut. */
  const pente = (i: number, k: number): [number, number] => {
    const [p, q] = [points[i][k], points[i + 1][k]];
    const dr = (q[0] - p[0]) * dirs[k][0] + (q[2] - p[2]) * dirs[k][1];
    const l = Math.hypot(dr, q[1] - p[1]) || 1;
    return [(q[1] - p[1]) / l, -dr / l];
  };
  const normales = (j: number, i: number) => dirs.map(([c, s], k): V3 => {
    let [h, v] = pente(i, k);
    const autre = j === i ? i - 1 : i + 1;
    if (autre >= 0 && autre + 1 < points.length) {
      const [h2, v2] = pente(autre, k);
      h += h2;
      v += v2;
    }
    const l = Math.hypot(h, v) || 1;
    return [(h * c) / l, v / l, (h * s) / l];
  });
  for (let i = 0; i + 1 < points.length; i++) {
    a.bande(points[i], points[i + 1], normales(i, i), normales(i + 1, i), mat, couleur, true, [anneaux[i].jour ?? 1, anneaux[i + 1].jour ?? 1]);
  }
  return points[points.length - 1];
}

function vasqueAPoser(a: Atelier, x: number, y: number, z: number, R: number, sz: number, h: number) {
  a.tour(
    [
      [0, y],
      [R * 0.55, y, true],
      [R * 0.86, y + h * 0.3],
      [R, y + h * 0.85],
      [R, y + h, true],
      [R - 0.01, y + h, true],
      [R - 0.012, y + h * 0.85],
      [R * 0.82, y + h * 0.35],
      [R * 0.35, y + 0.014],
      [0, y + 0.012],
    ],
    x,
    z,
    'ceramique',
    TEINTES.ceramique,
    { seg: 22, sz },
  );
  // Son ombre sur le plan : franche sous le galbe, éteinte juste après le bord.
  const rond = (r: number) => Array.from({ length: 12 }, (_, k): V3 => [x + r * Math.cos((k * Math.PI) / 6), y + 0.002, z + r * sz * Math.sin((k * Math.PI) / 6)]);
  const ciel = Array.from({ length: 12 }, (): V3 => [0, 1, 0]);
  a.bande(rond(R * 0.54), rond(R * 1.12), ciel, ciel, 'ombre', '#000000', true, [0.89, 1]);
  bonde(a, x, y + 0.0135, z, 0.02);
}

/*
  L'ÉVIER DE CUISINE — vrai scan du patron : « l'évier semble être mal fait ».
  Une cuve peu profonde, du blanc du plan de travail, sans bonde : un creux dans
  du plastique. Voici celui qui se vend : une feuille d'inox posée sur le plan,
  une cuve de dix-huit centimètres aux angles ronds, sa bonde à panier, la plage
  du mitigeur derrière elle, et l'égouttoir rainuré dès que le meuble a la
  largeur. Le fond reçoit moins de jour que le bord : c'est ce qui le creuse.
*/
export function evierDeCuisine(a: Atelier, g: Gabarit, c: Commande, cuves: 1 | 2) {
  const { W, D, H } = g;
  cuisineBas(a, g, c, true);
  const ePlan = 0.038;
  const quartz = c.dessus ?? TEINTES.quartz;
  // La feuille d'inox : un tour de plan visible devant, derrière et sur les côtés.
  const [z0, z1] = [-D / 2 + 0.055, D / 2 - 0.035];
  const large = Math.min(W - 0.08, cuves === 2 ? 1.16 : 1);
  const egouttoir = large - cuves * 0.4 >= 0.26;
  const x0 = -large / 2;
  // Ce que prend une cuve et son bord ; l'égouttoir a le reste.
  const pas = egouttoir ? Math.min(0.44, (large - 0.26) / cuves) : large / cuves;
  // La cuve s'arrête sept centimètres avant le bord du fond : c'est la plage du mitigeur.
  const [c0, c1] = [z0 + 0.03, z1 - 0.07];
  const prof = Math.min(0.18, H * 0.4);
  const y = H + 0.0025;
  for (let k = 0; k < cuves; k++) {
    const [f0, f1] = [x0 + k * pas, k === cuves - 1 ? x0 + large : x0 + (k + 1) * pas];
    const [b0, b1] = [x0 + k * pas + 0.03, x0 + (k + 1) * pas - 0.03];
    const feuille = (e: number, h: number, r: number): Anneau => ({ x: [f0 + e, f1 - e], z: [z0 + e, z1 - e], r, y: h });
    const cuve = (e: number, h: number, r: number, jour: number): Anneau => ({ x: [b0 + e, b1 - e], z: [c0 + e, c1 - e], r, y: h, jour });
    // Deux feuilles côte à côte se touchent : leurs coins restent vifs, sans encoche.
    const coin = cuves === 2 ? 0.004 : 0.02;
    // Un contour serré de part et d'autre de chaque pli : la feuille reste plate, le pli net.
    const fond = peauCoulee(a, [
      feuille(0, H + 0.0003, coin),
      feuille(0.003, y, coin),
      feuille(0.007, y, coin),
      cuve(-0.006, y, 0.036, 1),
      cuve(-0.002, y - 0.0006, 0.032, 1),
      cuve(0.001, y - 0.006, 0.03, 0.8),
      cuve(0.012, H - prof + 0.022, 0.03, 0.5),
      cuve(0.032, H - prof, 0.02, 0.58),
    ], 'inox', TEINTES.inoxBrosse);
    const [xc, zc] = [(b0 + b1) / 2, (c0 + c1) / 2 + 0.03];
    a.dansLOmbre(0.62, () => a.polygone(fond, [0, 1, 0], 'inox', TEINTES.inoxBrosse));
    bonde(a, xc, H - prof + 0.001, zc, 0.042);
    a.polygone(Array.from({ length: 10 }, (_, i): V3 => [xc + 0.026 * Math.cos((i * Math.PI) / 5), H - prof + 0.002, zc + 0.026 * Math.sin((i * Math.PI) / 5)]), [0, 1, 0], 'noir', TEINTES.noir);
  }
  // Le plan, découpé au droit des cuves : l'inox couvre la découpe, ses chants ne se fabriquent pas.
  const [t0, t1] = [x0 + 0.018, x0 + cuves * pas - 0.018];
  const y0 = H - ePlan;
  a.boite(-W / 2, W / 2, y0, H, -D / 2, c0 - 0.012, 'pierre', quartz, { r: ARETE_DU_PLAN, sans: ['arriere'] });
  a.boite(-W / 2, W / 2, y0, H, c1 + 0.012, D / 2, 'pierre', quartz, { sans: ['avant', 'bas'] });
  a.boite(-W / 2, t0, y0, H, c0 - 0.012, c1 + 0.012, 'pierre', quartz, { sans: ['avant', 'arriere', 'droite', 'bas'] });
  a.boite(t1, W / 2, y0, H, c0 - 0.012, c1 + 0.012, 'pierre', quartz, { sans: ['avant', 'arriere', 'gauche', 'bas'] });
  if (egouttoir) {
    // Les rainures courent vers la cuve, comme l'eau.
    const [e0, e1] = [x0 + cuves * pas + 0.01, x0 + large - 0.035];
    a.dansLOmbre(0.66, () => {
      for (let k = 0; k < 7; k++) {
        const z = c0 + 0.03 + ((c1 - c0 - 0.06) * k) / 6;
        a.polygone([[e0, y + 0.001, z - 0.0045], [e1, y + 0.001, z - 0.0045], [e1, y + 0.001, z + 0.0045], [e0, y + 0.001, z + 0.0045]], [0, 1, 0], 'inox', TEINTES.inoxBrosse);
      }
    });
  }
  // Le mitigeur, sur sa plage, le bec au-dessus de la bonde.
  robinet(a, x0 + (cuves * pas) / 2, y, z1 - 0.036, 0.24, 0.19);
}

/** Un brun lu au scan : rouge, puis vert, puis bleu, sans être clair. Un bois, pas une laque. */
function estUnBois(hex: string): boolean {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r >= g && g >= b && r - b >= 12 && r < 205;
}

function evier(a: Atelier, g: Gabarit, c: Commande) {
  const { W, D, H } = g;
  const m = c.modele;
  const cuisine = m.startsWith('evier') || (!m && D >= 0.55 && H >= 0.82 && W >= 0.7);
  /** RoomPlan n'a vu que la cuve, à sa hauteur : 16 à 25 cm de haut, rien dessous. */
  const perche = !m && (!!c.suspendu || H < 0.45);
  if (cuisine) {
    evierDeCuisine(a, g, c, 1);
    return;
  }
  // Relevé jusqu'au sol et large de cinquante : il y a un meuble dessous. Plus étroit, c'est un lave-mains.
  if (m.startsWith('lavabo') || perche || (!m && (W < 0.5 || D < 0.35))) {
    /*
      LE LAVABO SUSPENDU — celui sur colonne ne se vend plus guère. Une vasque
      coulée d'une pièce (`peauCoulee`) : le dessous qui rentre, un bord
      arrondi, la cuve à l'avant, la plage du robinet au mur, le siphon chromé
      dessous. Le dos reste droit : il touche le mur.

      Perché, il prend la hauteur relevée : au tiers de seize centimètres, sa
      cuve n'en faisait que cinq — une assiette, sans fond.
    */
    const hB = perche ? borne(H, 0.1, 0.14) : Math.min(0.14, H * 0.3);
    // Peu profond, la plage du robinet se resserre : il reste une cuve.
    const plage = borne(D * 0.27, 0.06, 0.12);
    const cer = TEINTES.ceramique;
    const dehors = (e: number, y: number, r: number): Anneau => ({ x: [-W / 2 + e, W / 2 - e], z: [-D / 2 + e, D / 2 - Math.min(e, 0.006)], r, y });
    // Peu profond, ses parois penchent moins : il reste un fond.
    const p = borne((D - 0.15) / 0.3, 0.3, 1);
    const dedans = (retrait: number, y: number, r: number, e = retrait * p): Anneau => ({ x: [-W / 2 + 0.03 + e, W / 2 - 0.03 - e], z: [-D / 2 + 0.03 + e, D / 2 - plage - e], r, y });
    // Ouverte dessous, à soixante-dix centimètres du sol : personne ne l'y voit.
    const fond = peauCoulee(a, [
      dehors(0.045, H - hB, 0.05),
      dehors(0.006, H - hB * 0.55, 0.04),
      dehors(0, H - 0.02, 0.035),
      dehors(0, H - 0.006, 0.035),
      dehors(0.006, H, 0.029),
      dedans(0, H, 0.06),
      dedans(0.008, H - 0.008, 0.055),
      dedans(0.03, H - hB + 0.045, 0.055),
      dedans(0.08, H - hB + 0.022, 0.04),
    ], 'ceramique', cer);
    a.polygone(fond, [0, 1, 0], 'ceramique', cer);
    const zS = (0.03 - plage) / 2;
    bonde(a, 0, H - hB + 0.024, zS, 0.022);
    // Le trop-plein, sur la paroi du robinet.
    if (hB > 0.11) a.avec(composer(deplacer(0, H - 0.04, D / 2 - plage - 0.014 * p), tourner('x', -Math.PI / 2)), () => bonde(a, 0, 0.002, 0, 0.011));
    a.tube([0, H - hB, zS], [0, H - hB - 0.14, zS], 0.016, 0.022, 'chrome', TEINTES.chrome, { seg: 8, bouts: 'haut' });
    a.tube([0, H - hB - 0.12, zS], [0, H - hB - 0.12, D / 2], 0.014, 0.014, 'chrome', TEINTES.chrome, { seg: 8, bouts: 'aucun' });
    robinet(a, 0, H, D / 2 - plage / 2, Math.min(0.12, D * 0.34), Math.min(0.13, D * 0.36));
    return;
  }
  /*
    LE MEUBLE VASQUE : caisson suspendu, deux tiroirs, plan de bois, vasques à
    poser. RELEVÉ, le scan dit de combien la cuve dépasse du meuble (`Vasque`,
    voir `salleDeBainsRelevee`) : presque rien, c'est un plan moulé, la cuve
    dans l'épaisseur ; dix centimètres, une vasque posée dessus.
  */
  const lue = Number(attribut(c, 'Vasque') ?? NaN);
  const releve = Number.isFinite(lue);
  const moulee = releve && lue < 0.09;
  // Un brun lu au scan est un bois : il garde son fil. Une couleur choisie, elle, est une laque.
  const corps = c.teinte ?? TEINTES.chene;
  const matF: Matiere = !c.teinte || (releve && estUnBois(c.teinte)) ? 'bois' : 'laque';
  const double = m.startsWith('doublevasque') || (!releve && W >= 1.1);
  const ePlan = moulee ? 0.06 : 0.03;
  const hV = moulee ? 0 : releve ? Math.min(lue, 0.16) : 0.13;
  // La hauteur relevée est celle du bord des vasques : le plan est dessous.
  const hPlan = H - hV;
  const hCaisson = c.suspendu ? hPlan - ePlan : Math.min(0.5, hPlan * 0.62);
  const zF = -D / 2 + SAILLIE_POIGNEE;
  const yC = hPlan - ePlan - hCaisson;
  // Tenu au mur, sans pieds : le sol reste dégagé, comme les meubles de bains d'aujourd'hui.
  // La cuve moulée descend dans le caisson : il n'a pas de dessus.
  a.boite(-W / 2, W / 2, yC, hPlan - ePlan, zF + 0.019, D / 2, matF, corps, moulee ? { sans: ['haut'] } : { r: 0.003 });
  const nCol = double ? 2 : 1;
  for (let k = 0; k < nCol; k++) {
    const x0 = -W / 2 + (k * W) / nCol;
    tiroirs(a, x0, x0 + W / nCol, hPlan - ePlan - hCaisson, hPlan - ePlan, zF, [1, 1], corps, matF);
  }
  if (moulee) {
    const cer = TEINTES.ceramique;
    a.boite(-W / 2, W / 2, hPlan - ePlan, hPlan, -D / 2, D / 2, 'ceramique', cer, { sans: ['haut', 'arriere'] });
    for (let k = 0; k < nCol; k++) {
      const [x0, x1] = [-W / 2 + (k * W) / nCol, -W / 2 + ((k + 1) * W) / nCol];
      const xm = (x0 + x1) / 2;
      const l = Math.min((x1 - x0) / 2 - 0.05, 0.3);
      const cuve = (e: number, y: number, r: number, jour = 1): Anneau => ({ x: [xm - l + e, xm + l - e], z: [-D / 2 + 0.045 + e, D / 2 - 0.12 - e], r, y, jour });
      const fond = peauCoulee(a, [{ x: [x0, x1], z: [-D / 2, D / 2], r: 0.001, y: hPlan }, cuve(0, hPlan, 0.05), cuve(0.006, hPlan - 0.008, 0.045), cuve(0.016, hPlan - 0.085, 0.04, 0.9), cuve(0.05, hPlan - 0.105, 0.03, 0.85)], 'ceramique', cer);
      a.dansLOmbre(0.85, () => a.polygone(fond, [0, 1, 0], 'ceramique', cer));
      bonde(a, xm, hPlan - 0.104, -0.0375, 0.022);
      robinet(a, xm, hPlan, D / 2 - 0.06, 0.13, Math.min(0.14, D * 0.32));
    }
    return;
  }
  a.boite(-W / 2, W / 2, hPlan - ePlan, hPlan, -D / 2, D / 2, 'bois', TEINTES.chene, { r: 0.004 });
  const R = Math.min(0.2, (W / nCol) * 0.36, D * 0.42);
  for (let k = 0; k < nCol; k++) {
    const x = -W / 2 + ((k + 0.5) * W) / nCol;
    vasqueAPoser(a, x, hPlan, -0.03, R, 0.85, hV);
    robinet(a, x, hPlan, D / 2 - 0.05, hV + 0.1, R * 1.3);
  }
}

/*
  LE WC — une cuvette carénée : ses flancs filent jusqu'au mur, son avant est
  ovale, son arrière droit. Elle était tournée au tour, sur un pied de tulipe :
  une forme qui ne se vend plus, et qu'un bloc reliait au réservoir.

  CE QUE ROOMPLAN REND : une boîte de 42 cm de haut, c'est une cuvette
  suspendue, le réservoir est dans la cloison. Lue comme un WC entier, elle
  donnait un WC de poupée, l'assise à 22 cm. Elle garde maintenant la hauteur
  relevée ; sa plaque se pose au mur, s'il y en a un derrière (`MurDerriere`).
*/
function wc(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const cer = TEINTES.ceramique;
  const seule = !c.modele && H < 0.6;
  const suspendu = seule || c.modele.startsWith('wcsuspendu');
  // Le mur, derrière une cuvette relevée seule : elle le touche, la boîte s'arrête souvent deux centimètres avant.
  const jeu = seule ? Number(attribut(c, 'MurDerriere') ?? NaN) : NaN;
  const zR = seule ? D / 2 + (jeu > 0 ? jeu : 0) : D / 2 - Math.min(0.2, D * 0.28);
  const hB = seule ? H - 0.03 : Math.min(0.41, H * (suspendu ? 0.38 : 0.52));
  const plaque = (yP: number, z: number) => {
    a.boite(-0.12, 0.12, yP - 0.08, yP + 0.08, z - 0.008, z, 'inox', TEINTES.inox, { r: 0.004, sans: ['arriere'] });
    for (const x of [-0.055, 0.055]) a.boite(x - 0.045, x + 0.045, yP - 0.055, yP + 0.055, z - 0.011, z - 0.008, 'chrome', TEINTES.chrome, { sans: ['arriere'] });
  };
  if (seule) {
    if (Number.isFinite(jeu)) plaque(1, D / 2 + jeu);
  } else if (suspendu) {
    // Le coffrage du bâti-support, et sa plaque à deux touches.
    a.boite(-W / 2, W / 2, 0, H, zR, D / 2, 'laque', TEINTES.laque, { r: 0.003, sans: ['bas'] });
    plaque(H - 0.14, zR);
  } else {
    // Le réservoir.
    a.boite(-W / 2 + 0.005, W / 2 - 0.005, hB - 0.02, H - 0.028, zR + 0.006, D / 2 - 0.003, 'ceramique', cer, { r: [0.03, 0.02, 0.03], seg: 2, sans: ['haut'] });
    // Son couvercle, qui déborde de six millimètres.
    a.boite(-W / 2, W / 2, H - 0.033, H, zR, D / 2, 'ceramique', cer, { r: [0.03, 0.01, 0.03], seg: 2 });
    a.tube([0, H - 0.001, (zR + D / 2) / 2], [0, H + 0.004, (zR + D / 2) / 2], 0.03, 0.03, 'chrome', TEINTES.chrome, { seg: 18 });
  }
  const Rx = Math.min(W / 2 - 0.01, 0.19);
  const zA = -D / 2 + 0.006;
  const long = zR - zA;
  /** Un contour : sa part de la largeur, son recul à l'avant, son arrière. */
  const tour = (k: number, recul: number, y: number, zB: number, jour = 1): Anneau => ({ x: [-Rx * k, Rx * k], z: [zA + recul, zB], r: 0.03, nez: Math.min(long * 0.6, Rx * 1.35) * k, y, jour });
  // Posée, elle passe sous le réservoir ; suspendue, elle s'arrête au mur, à dix centimètres du sol.
  const zB = suspendu ? zR : D / 2 - 0.02;
  const bord = peauCoulee(a, suspendu
    ? [tour(0.62, long * 0.34, 0.1, zB, 0.6), tour(0.76, long * 0.2, hB * 0.42, zB), tour(0.93, long * 0.06, hB * 0.78, zB), tour(1, 0, hB - 0.02, zB), tour(0.99, 0.004, hB, zB, 0.7)]
    : [tour(0.7, long * 0.2, 0, zB), tour(0.74, long * 0.17, hB * 0.42, zB), tour(0.92, long * 0.05, hB * 0.8, zB), tour(1, 0, hB - 0.02, zB), tour(0.99, 0.004, hB, zB, 0.7)], 'ceramique', cer, 6);
  // Fermée sous l'abattant : par la fente, on voyait le noir du dedans.
  a.dansLOmbre(0.6, () => a.polygone(bord, [0, 1, 0], 'ceramique', cer));
  // L'abattant fermé : deux lames, l'ombre d'un joint entre la cuvette et lui.
  const zC = zR - 0.03;
  const dessus = peauCoulee(a, [tour(0.96, 0.01, hB + 0.004, zC, 0.6), tour(0.99, 0.003, hB + 0.008, zC), tour(0.99, 0.003, hB + 0.022, zC), tour(0.94, 0.014, hB + 0.03, zC - 0.01)], 'laque', TEINTES.laque, 6);
  a.polygone(dessus, [0, 1, 0], 'laque', TEINTES.laque);
}

/**
 * LES COINS D'UNE CUVE. Le rebord est un cadre à angles droits, la cuve a les
 * siens arrondis : entre les deux restait un petit triangle vide, par où l'on
 * voyait le sol. Le rebord suit maintenant l'arrondi.
 */
export function coinsDeCuve(a: Atelier, x0: number, x1: number, z0: number, z1: number, r: number, seg: number, y: number, mat: Matiere, couleur: string) {
  for (const [x, sx] of [[x0, -1], [x1, 1]]) {
    for (const [z, sz] of [[z0, -1], [z1, 1]]) {
      const pts: V3[] = [[x, y, z]];
      for (let k = 0; k <= seg; k++) {
        const t = ((sx * sz > 0 ? k : seg - k) / seg) * (Math.PI / 2);
        pts.push([x - sx * r * (1 - Math.cos(t)), y, z - sz * r * (1 - Math.sin(t))]);
      }
      a.polygone(pts, [0, 1, 0], mat, couleur);
    }
  }
}

/**
 * UNE VITRE : ses deux faces, et sa tranche polie, verte comme celle de tout verre épais. Sans elle, une
 * paroi claire n'avait pas de bord : on ne savait pas où elle finissait. `libres` : les chants qu'aucun
 * profilé ne cache. La tranche est la teinte du verre, plus sombre : elle part dans le même dessin.
 */
export function vitre(a: Atelier, [x0, x1, y0, y1, z0, z1]: [number, number, number, number, number, number], libres: ('gauche' | 'droite' | 'bas' | 'haut' | 'avant' | 'arriere')[] = [], filet = 0.006) {
  const l = [x1 - x0, y1 - y0, z1 - z0];
  const mince = l.indexOf(Math.min(...l));
  const chants = COTES.flatMap((c, k) => (k === mince ? [] : c));
  a.boite(x0, x1, y0, y1, z0, z1, 'verre', TEINTES.verre, { sans: chants });
  const d = 0.0004;
  for (const c of libres) {
    const axe = COTES.findIndex((q) => q.includes(c));
    const fin = COTES[axe][1] === c;
    const b: [number, number][] = [[x0, x1], [y0, y1], [z0, z1]];
    b[mince] = [b[mince][0] - d, b[mince][1] + d];
    b[axe] = fin ? [b[axe][1] - filet, b[axe][1] + d] : [b[axe][0] - d, b[axe][0] + filet];
    a.boite(b[0][0], b[0][1], b[1][0], b[1][1], b[2][0], b[2][1], 'verre', TRANCHE, { sans: [...chants.filter((q) => q !== c)] });
  }
}
/** La tranche d'un verre (voir `vitre`, et `nuanceurVerreTeinte`, Swift). */
export const TRANCHE = tonDe(TEINTES.verre, 0.56);

/**
 * LA COLONNE DE DOUCHE : la barre et son bras cintré, la pomme de tête, le mitigeur thermostatique en barre
 * et ses deux boutons, la douchette sur son curseur et son flexible. Une barre nue, une brique de chrome
 * au milieu : on n'y lisait pas une douche. `z` : l'axe de la barre ; le mur est derrière (+z).
 */
export function colonneDeDouche(a: Atelier, x: number, z: number, yM: number, yH: number, portee: number, R: number) {
  const c = TEINTES.chrome;
  tuyau(a, [[x, yM, z], [x, yH - 0.06, z], [x, yH - 0.018, z - 0.018], [x, yH, z - 0.06], [x, yH, z - portee]], 0.011, [1, 0, 0], 7);
  a.tour([[0, yH - 0.024], [R, yH - 0.024, true], [R, yH - 0.014, true], [0, yH - 0.008]], x, z - portee, 'chrome', c, { seg: 20 });
  // Le mitigeur : un fût couché, un bouton à chaque bout, l'ombre d'un joint entre les deux.
  a.tube([x - 0.1, yM, z], [x + 0.1, yM, z], 0.02, 0.02, 'chrome', c, { seg: 8, bouts: 'aucun' });
  for (const s of [-1, 1]) {
    a.tube([x + s * 0.1, yM, z], [x + s * 0.103, yM, z], 0.018, 0.018, 'chrome', tonDe(c, 0.45), { seg: 8, bouts: 'aucun' });
    a.tube([x + s * 0.103, yM, z], [x + s * 0.145, yM, z], 0.022, 0.021, 'chrome', c, { seg: 8, bouts: 'haut' });
  }
  // La douchette, sur son curseur ; son flexible pend en boucle jusqu'au mitigeur.
  const yD = yM + (yH - yM) * 0.56;
  const zD = z - 0.045;
  a.tube([x, yD - 0.02, z], [x, yD - 0.02, zD], 0.014, 0.014, 'chrome', c, { seg: 6, bouts: 'aucun' });
  a.tube([x, yD - 0.13, zD + 0.012], [x, yD + 0.03, zD - 0.022], 0.01, 0.013, 'chrome', c, { seg: 6, bouts: 'aucun' });
  a.avec(composer(deplacer(x, yD + 0.055, zD - 0.032), tourner('x', -1.25)), () => a.tour([[0, -0.006, true], [0.043, -0.006, true], [0.046, 0.004, true], [0, 0.01]], 0, 0, 'chrome', c, { seg: 12 }));
  tuyau(a, [[x, yD - 0.13, zD + 0.012], [x + 0.03, yD - 0.3, zD], [x + 0.085, yM - 0.05, zD], [x + 0.1, yM - 0.26, zD + 0.005], [x + 0.06, yM - 0.33, z], [x + 0.02, yM - 0.24, z], [x, yM - 0.02, z]], 0.007, [0, 0, 1], 5);
}

/**
 * LE DESSUS D'UN RECEVEUR : quatre pans qui descendent vers la grille. Plat, avec une pastille claire au
 * milieu, il se lisait comme une plaque de plastique. `grille` : carrée au centre, ou un caniveau.
 */
export function pansDuReceveur(a: Atelier, [x0, x1, z0, z1]: [number, number, number, number], [g0, g1, h0, h1]: [number, number, number, number], y: number, pente = 0.006) {
  const P = TEINTES.receveur;
  const yG = y - pente;
  const q: [V3[], number][] = [
    [[[x0, y, z0], [x1, y, z0], [g1, yG, h0], [g0, yG, h0]], 1],
    [[[x1, y, z0], [x1, y, z1], [g1, yG, h1], [g1, yG, h0]], 0.95],
    [[[x1, y, z1], [x0, y, z1], [g0, yG, h1], [g1, yG, h1]], 0.9],
    [[[x0, y, z1], [x0, y, z0], [g0, yG, h0], [g0, yG, h1]], 0.97],
  ];
  for (const [pts, k] of q) a.polygone(pts, [0, 1, 0], 'pierre', tonDe(P, k));
  grilleDeDouche(a, [g0, g1, h0, h1], yG);
}
/** La grille : une plaque de métal, et le jour noir qui la cerne. */
export function grilleDeDouche(a: Atelier, [g0, g1, h0, h1]: [number, number, number, number], y: number) {
  const plat = (e: number, yy: number, mat: Matiere, couleur: string) => a.polygone([[g0 + e, yy, h0 + e], [g1 - e, yy, h0 + e], [g1 - e, yy, h1 - e], [g0 + e, yy, h1 - e]], [0, 1, 0], mat, couleur);
  plat(0, y + 0.0004, 'pierre', tonDe(TEINTES.receveur, 0.45));
  plat(0.006, y + 0.001, 'chrome', tonDe(TEINTES.chrome, 0.62));
}

/**
 * LE MITIGEUR DE BAIN, au milieu du bout de la cuve, le bec au-dessus de l'eau.
 * Il tenait dans l'angle du bord, et son bec courait le long du rebord : l'eau
 * serait tombée par terre. `x` est l'axe du bord, le bec part vers −x.
 */
export function mitigeurDeBain(a: Atelier, x: number, y: number, z: number, portee = 0.17) {
  for (const s of [-1, 1]) a.tube([x, y, z + s * 0.06], [x, y + 0.07, z + s * 0.06], 0.013, 0.013, 'chrome', TEINTES.chrome, { seg: 5, bouts: 'aucun' });
  a.tube([x, y + 0.075, z - 0.1], [x, y + 0.075, z + 0.1], 0.021, 0.021, 'chrome', TEINTES.chrome, { seg: 8 });
  tuyau(a, [[x, y + 0.08, z], [x - portee * 0.7, y + 0.08, z], [x - portee * 0.95, y + 0.07, z], [x - portee, y + 0.045, z]], 0.013, [0, 0, 1], 6);
}

/*
  LA BAIGNOIRE — coque, rebord, cuve galbée, robinetterie ; la douche :
  receveur, parois de verre, colonne.
*/
export function baignoire(a: Atelier, g: Gabarit, c: Commande) {
  const { W, D, H } = g;
  if (c.modele.startsWith('douche') || H > 1.2) return douche(a, g, c);
  /*
    RELEVÉE EN LONG — RoomPlan dit une boîte, pas son grand côté : 0,72 de
    large, 1,69 de profond. Dessinée telle quelle, le dossier penchait sur
    toute la longueur et la bonde tombait contre le flanc. On la tourne.
  */
  if (D > W * 1.15) return a.avec([0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0], () => baignoire(a, { W: D, D: W, H }, c));
  // Le robinet au bout qui touche un mur, quand la scène le sait (`BaignoireMur`).
  if (attribut(c, 'BaignoireMur') === 'gauche') {
    const attributs = c.attributs.filter((x) => !/^baignoiremur:/i.test(x));
    return a.avec([-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], () => baignoire(a, g, { ...c, attributs }));
  }
  const m = 0.07;
  const cer = TEINTES.ceramique;
  // Petite, ses parois penchent moins : il reste un fond.
  const k = Math.min(1, W / 1.4, D / 0.65);
  const yF = Math.max(0.05, H - 0.45);
  const yL = H - 0.035;
  const autour = (e: number, y: number, r: number, jour = 1): Anneau => ({ x: [-W / 2 + e, W / 2 - e], z: [-D / 2 + e, D / 2 - e], r, y, jour });
  // Le tablier, huit millimètres sous la lèvre, qui lui fait son ombre.
  peauCoulee(a, [autour(0.008, 0, 0.022), autour(0.008, yL - 0.05, 0.022), autour(0.008, yL, 0.022, 0.72)], 'ceramique', cer);
  // Le bord, puis la cuve : un dossier qui penche d'un côté, le pied plus droit de l'autre.
  const fond = peauCoulee(a, [
    autour(0, yL, 0.03),
    autour(0, H - 0.01, 0.03),
    autour(0.01, H, 0.02),
    autour(m - 0.012, H, 0.11),
    autour(m, H - 0.012, 0.1),
    { x: [-W / 2 + m + 0.17 * k, W / 2 - m - 0.05 * k], z: [-D / 2 + m + 0.04 * k, D / 2 - m - 0.04 * k], r: 0.09 * k, y: yF + 0.07 },
    { x: [-W / 2 + m + 0.26 * k, W / 2 - m - 0.11 * k], z: [-D / 2 + m + 0.1 * k, D / 2 - m - 0.1 * k], r: 0.06 * k, y: yF },
  ], 'ceramique', cer);
  a.polygone(fond, [0, 1, 0], 'ceramique', cer);
  bonde(a, W / 2 - m - 0.2 * k, yF + 0.002, 0, 0.026);
  mitigeurDeBain(a, W / 2 - m / 2, H, 0);
}

/*
  ON Y ENTRE, ET LA VITRE EST DU CÔTÉ OUVERT — testeur 3D, tour 5. La vitre ne
  laissait que 25 cm : personne n'y passe. L'entrée en prend cinquante, et la
  colonne passe derrière le verre, sans quoi elle arroserait le passage.

  La paroi du flanc était toujours à gauche, donc collée au mur dans un angle
  sur deux. La scène, qui connaît les murs, dit lequel des flancs en touche un
  (`DoucheMur`) : la douche se fabrique alors dans un miroir, comme la
  méridienne d'un canapé. Entre deux murs, le flanc n'a pas de verre du tout.
*/
function douche(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  // À l'italienne : de plain-pied, une seule paroi, rien à enjamber.
  const plainPied = c.modele.startsWith('doucheitalienne');
  const mur = attribut(c, 'DoucheMur');
  // Le verre du flanc va du côté libre ; celui, seul, de l'italienne part du mur.
  if (mur === (plainPied ? 'droite' : 'gauche')) {
    const attributs = c.attributs.filter((x) => !/^douchemur:/i.test(x));
    a.avec([-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], () => douche(a, { W, D, H }, { ...c, attributs }));
    return;
  }
  const flanc = !plainPied && mur !== 'deux';
  const hR = plainPied ? 0.006 : 0.045;
  // Le receveur extra-plat, en pierre grise : sur un carrelage clair, un receveur blanc ne se voyait pas.
  a.boite(-W / 2, W / 2, 0, hR, -D / 2, D / 2, 'pierre', TEINTES.receveur, { sans: ['haut', 'bas'] });
  // De plain-pied, l'eau part dans un caniveau, au pied du mur ; sinon, dans une grille carrée.
  pansDuReceveur(a, [-W / 2, W / 2, -D / 2, D / 2], plainPied ? [-W * 0.32, W * 0.32, D / 2 - 0.15, D / 2 - 0.08] : [-0.06, 0.06, -0.06, 0.06], hR, plainPied ? 0.0006 : 0.006);
  /*
    LES PAROIS. Plus de cadre tout autour : un profilé au mur, le chant poli, et la barre qui tient le haut du
    verre, du mur du fond à son bout libre — ce qui se pose aujourd'hui. Sur un receveur, deux vitres se
    rejoignent à l'angle sur un profilé ; à l'italienne, l'avant seul.
  */
  const hV = H - 0.05;
  const xV = W / 2 - Math.min(0.5, W * 0.45);
  const c1 = TEINTES.chrome;
  vitre(a, [-W / 2 + 0.01, xV, hR, hV, -D / 2 + 0.005, -D / 2 + 0.013], ['droite', 'haut']);
  if (flanc) vitre(a, [-W / 2 + 0.005, -W / 2 + 0.013, hR, hV, -D / 2 + 0.013, D / 2 - 0.01], ['haut']);
  a.boite(-W / 2, -W / 2 + 0.018, hR, hV + 0.003, -D / 2, -D / 2 + 0.018, 'chrome', c1, { sans: ['bas'] });
  if (flanc) a.boite(-W / 2, -W / 2 + 0.018, hR, hV + 0.003, D / 2 - 0.016, D / 2, 'chrome', c1, { sans: ['bas', 'arriere'] });
  a.tube([xV - 0.05, hV - 0.006, -D / 2], [xV - 0.05, hV - 0.006, D / 2], 0.009, 0.009, 'chrome', c1, { seg: 7, bouts: 'bas' });
  colonneDeDouche(a, (xV - W / 2) / 2, D / 2 - 0.045, 1.02, H - 0.11, 0.32, 0.12);
}

/*
  L'ESCALIER — marches à nez, contremarches, limons : les marches se
  comptent sur la hauteur, à dix-huit centimètres.
*/
function escalier(a: Atelier, { W, D, H }: Gabarit) {
  const n = marchesDEscalier(H);
  const hM = H / n;
  const giron = D / n;
  const eL = 0.04;
  for (let k = 0; k < n; k++) {
    const y = (k + 1) * hM;
    const z0 = -D / 2 + k * giron;
    a.boite(-W / 2 + eL, W / 2 - eL, y - 0.035, y, Math.max(-D / 2, z0 - 0.02), z0 + giron, 'bois', TEINTES.chene, { r: 0.004 });
    a.boite(-W / 2 + eL, W / 2 - eL, k * hM, y - 0.035, z0, z0 + 0.015, 'laque', TEINTES.laque);
  }
  for (const x0 of [-W / 2, W / 2 - eL]) {
    a.bloc(
      [
        [x0, 0, -D / 2],
        [x0 + eL, 0, -D / 2],
        [x0 + eL, H - 0.25, D / 2],
        [x0, H - 0.25, D / 2],
        [x0, 0.25, -D / 2],
        [x0 + eL, 0.25, -D / 2],
        [x0 + eL, H, D / 2],
        [x0, H, D / 2],
      ],
      'laque',
      TEINTES.laque,
    );
  }
}

/*
  LA CHEMINÉE — âtre de pierre sombre, foyer creusé et ses bûches,
  tablette de bois, manteau jusqu'en haut.
*/
function cheminee(a: Atelier, { W, D, H }: Gabarit) {
  const pA = Math.min(0.35, D * 0.4);
  a.boite(-W / 2, W / 2, 0, 0.05, -D / 2, -D / 2 + pA, 'pierre', TEINTES.ardoise, { r: 0.004 });
  // Relevée peu profonde (un faux manteau, un foyer électrique), elle garde la place de sa poignée : rien ne sort de la cote.
  const zC = -D / 2 + Math.max(0.05, pA - 0.12);
  const lF = Math.min(0.8, W * 0.55);
  const hF = Math.min(0.65, H * 0.42);
  const lJ = (W - lF) / 2;
  // Les jambages et le linteau.
  a.boite(-W / 2, -W / 2 + lJ, 0.05, hF + 0.056, zC, D / 2, 'laque', TEINTES.laque, { r: 0.004, sans: ['droite', 'bas', 'haut'] });
  a.boite(W / 2 - lJ, W / 2, 0.05, hF + 0.056, zC, D / 2, 'laque', TEINTES.laque, { r: 0.004, sans: ['gauche', 'bas', 'haut'] });
  const hT = Math.min(H, hF + 0.2);
  a.boite(-W / 2, W / 2, hF + 0.05, hT - 0.05, zC, D / 2, 'laque', TEINTES.laque, { r: 0.004 });
  // Le foyer creusé.
  const zFond = Math.min(D / 2 - 0.02, zC + 0.38);
  /** Ce que le foyer a de profond, à côté d'un foyer entier : les bûches et les flammes s'y serrent. */
  const serre = (zFond - zC) / 0.38;
  const gros = 0.4 + 0.6 * serre;
  a.boite(-lF / 2 + 0.001, lF / 2 - 0.001, 0.051, hF + 0.049, zC + 0.001, zFond, 'noir', TEINTES.noir, { dedans: true, sans: ['avant'], jour: (y) => (y < 0.1 ? 3 : 0.7) });
  /*
    LES BÛCHES DEVANT LES FLAMMES, du bois de la tablette : noires sur un foyer noir, on ne
    les voyait pas, et le feu flottait. Leur bout scié, clair, dit que c'est du bois.
  */
  const buche = tonDe(TEINTES.chene, 0.86);
  // Derrière le foyer, du noir : entre ses deux tôles, le mur clair tirait un trait debout.
  a.polygone([[-lF / 2 - 0.02, 0.06, zFond + 0.002], [lF / 2 + 0.02, 0.06, zFond + 0.002], [lF / 2 + 0.02, hF + 0.04, zFond + 0.002], [-lF / 2 - 0.02, hF + 0.04, zFond + 0.002]], [0, 0, -1], 'noir', TEINTES.noir);
  feu(a, 0, 0.13, zC + 0.24 * serre, lF * 0.68, hF * 0.62);
  for (const [dx, y, z, t] of [[-0.03, 0.1, 0.1, 0.035], [0.04, 0.1, 0.19, -0.03], [0, 0.175, 0.145, -0.06]]) {
    const [p, q]: V3[] = [[(dx - 0.33) * lF, y - t * 0.3, zC + (z + t) * serre], [(dx + 0.33) * lF, y + t * 0.3, zC + (z - t) * serre]];
    a.tube(p, q, 0.045 * gros, 0.04 * gros, 'bois', buche, { seg: 8, bouts: 'aucun' });
    for (const [b, s, r] of [[p, -1, 0.045 * gros], [q, 1, 0.04 * gros]] as [V3, number, number][]) a.polygone(Array.from({ length: 8 }, (_, k): V3 => [b[0], b[1] + r * Math.sin((k * Math.PI) / 4), b[2] + r * Math.cos((k * Math.PI) / 4)]), [s, 0, 0], 'bois', tonDe(TEINTES.chene, 1.35));
  }
  // L'INSERT : on ne vend plus de foyer ouvert. Un cadre d'acier noir, une vitre devant les bûches.
  const cI = 0.045;
  const zI = zC - 0.012;
  for (const [x0, x1, y0, y1] of [[-lF / 2, -lF / 2 + cI, 0.05, hF + 0.05], [lF / 2 - cI, lF / 2, 0.05, hF + 0.05], [-lF / 2 + cI, lF / 2 - cI, 0.05, 0.05 + cI], [-lF / 2 + cI, lF / 2 - cI, hF + 0.05 - cI, hF + 0.05]]) {
    a.boite(x0, x1, y0, y1, zI, zC + 0.012, 'noir', TEINTES.anthracite);
  }
  a.polygone([[-lF / 2 + cI, 0.05 + cI, zC], [lF / 2 - cI, 0.05 + cI, zC], [lF / 2 - cI, hF + 0.05 - cI, zC], [-lF / 2 + cI, hF + 0.05 - cI, zC]], [0, 0, -1], 'verre', TEINTES.verre);
  poignee(a, 0, hF + 0.05 - cI / 2, zI, lF * 0.3, false);
  // La tablette, et le manteau qui monte.
  a.boite(-W / 2, W / 2, hT - 0.05, hT, Math.max(-D / 2, zC - 0.06), D / 2, 'bois', TEINTES.chene, { r: 0.006 });
  if (H > hT + 0.05) a.boite(-W / 2 + 0.06, W / 2 - 0.06, hT, H, zC + 0.04, D / 2, 'laque', TEINTES.laque, { sans: ['bas'] });
}

/*
  LA PLANTE — un pot, sa terre, une tige, et un feuillage fait de feuilles.
*/
function plante(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const r = Math.min(W, D) / 2;
  const rp = r * 0.55;
  const hp = Math.min(0.36, H * 0.26);
  const pot = c.hasard() < 0.5 ? TEINTES.terre : TEINTES.ceramique;
  const matPot: Matiere = pot === TEINTES.terre ? 'terre' : 'ceramique';
  a.tour(
    [
      [rp * 0.78, 0, true],
      [rp, hp - 0.02],
      [rp + 0.008, hp - 0.02, true],
      [rp + 0.008, hp, true],
      [rp - 0.008, hp, true],
      [rp - 0.01, hp - 0.03, true],
    ],
    0,
    0,
    matPot,
    pot,
    { seg: 24 },
  );
  a.tour([[rp - 0.011, hp - 0.03], [0, hp - 0.026]], 0, 0, 'terre', TEINTES.terreau, { seg: 14 });
  const hTige = hp + (H - hp) * 0.35;
  a.tube([0, hp - 0.03, 0], [0.01, hTige, -0.01], 0.012, 0.009, 'bois', TEINTES.noyer, { seg: 8 });
  // Le feuillage : des feuilles sur une ellipsoïde, plus serrées en haut.
  const cy = hp + (H - hp) * 0.58;
  const ry = (H - hp) * 0.42;
  const rx = W / 2 - 0.02;
  const rz = D / 2 - 0.02;
  // De grandes feuilles larges, moins nombreuses : de loin, cent petites pointes faisaient une étoile, pas un feuillage.
  const nb = Math.round(80 + 48 * Math.min(1, (W * D) / 0.3));
  // Quelques tiges qui partent du tronc vers la couronne.
  for (let k = 0; k < 5; k++) {
    const ang = (k / 5) * Math.PI * 2 + c.hasard();
    a.tube([0.01, hTige - 0.02, -0.01], [Math.cos(ang) * rx * 0.45, cy + (c.hasard() - 0.3) * ry * 0.6, Math.sin(ang) * rz * 0.45], 0.006, 0.004, 'bois', TEINTES.noyer, { seg: 4, bouts: 'aucun' });
  }
  for (let k = 0; k < nb; k++) {
    const u = c.hasard() * Math.PI * 2;
    const v = Math.acos(1 - 2 * Math.pow(c.hasard(), 0.85));
    const dir: V3 = [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)];
    const s0 = 0.35 + c.hasard() * 0.65;
    const long = Math.min(0.13 + c.hasard() * 0.1, r * 0.8);
    const vert = TEINTES.vert[Math.floor(c.hasard() * 3)];
    const brut: V3 = [dir[0], dir[1] * 0.6 - 0.25, dir[2]];
    const lb = Math.hypot(brut[0], brut[1], brut[2]) || 1;
    const sortie: V3 = [brut[0] / lb, brut[1] / lb, brut[2] / lb];
    // Le demi-travers de la feuille, à plat : sa pointe va loin, ses deux coins sont en retrait.
    const lh = Math.hypot(sortie[0], sortie[2]) || 1;
    const tx = Math.abs(sortie[2] / lh) * long * 0.3;
    const tz = Math.abs(sortie[0] / lh) * long * 0.3;
    // Une feuille qui sortirait de l'emprise se rapproche du tronc, au lieu de manquer au feuillage.
    for (const s of [s0, s0 * 0.7, s0 * 0.4]) {
      const base: V3 = [dir[0] * rx * s * 0.8, cy + dir[1] * ry * s * 0.8, dir[2] * rz * s * 0.8];
      const bout: V3 = [base[0] + sortie[0] * long, base[1] + sortie[1] * long, base[2] + sortie[2] * long];
      const dehors = [0, 2].some((k) => {
        const lim = (k === 0 ? W : D) / 2 - 0.003;
        const milieu = Math.abs(base[k] + sortie[k] * long * 0.42) + (k === 0 ? tx : tz);
        return Math.abs(bout[k]) > lim || Math.abs(base[k]) > lim || milieu > lim;
      });
      if (dehors || Math.max(bout[1], base[1]) + long * 0.24 > H || bout[1] < hp) continue;
      // Chacune roule un peu sur sa tige : toutes à plat, on ne voyait que leurs tranches.
      a.feuille(base, sortie, [(c.hasard() - 0.5) * 1.3, 1, (c.hasard() - 0.5) * 1.3], long, long * 0.58, vert, s < 0.62);
      break;
    }
  }
}

/*
  LE TAPIS — images de référence du patron : un champ de laine écrue, un
  losange berbère tracé en gris, des franges aux deux bouts. Le dessin est
  tissé en rubans plats, deux triangles chacun : ni image, ni relief à payer.
*/
export function tapisBerbere(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const h = Math.min(H, EPAISSEUR_TAPIS);
  // Les franges prolongent la longueur ; sous un petit tapis, il n'y en a pas.
  const enLong = W >= D;
  const [L, l] = enLong ? [W, D] : [D, W];
  const frange = L > 1 ? 0.05 : 0;
  const [A, B] = [L / 2 - frange, l / 2];
  // Tout se dessine dans le sens de la longueur, puis se tourne avec le tapis.
  const pt = (u: number, y: number, v: number): V3 => (enLong ? [u, y, v] : [v, y, u]);
  const p0 = pt(-A, 0, -B);
  const p1 = pt(A, h - 0.002, B);
  a.boite(p0[0], p1[0], 0, h - 0.002, p0[2], p1[2], 'tissu', c.teinte ?? TEINTES.ecru, { r: [0.008, 0.003, 0.008], sans: ['bas'] });
  const ruban = (u0: number, v0: number, u1: number, v1: number, e: number, couleur: string, y = h) => {
    const n = Math.hypot(u1 - u0, v1 - v0);
    if (n < 0.02) return;
    const [x, z] = [(-(v1 - v0) / n) * (e / 2), ((u1 - u0) / n) * (e / 2)];
    a.polygone([pt(u0 + x, y, v0 + z), pt(u1 + x, y, v1 + z), pt(u1 - x, y, v1 - z), pt(u0 - x, y, v0 - z)], [0, 1, 0], 'tissu', couleur);
  };
  // Le filet du bord, puis les diagonales, coupées au filet.
  const m = 0.075;
  const [a1, b1] = [A - m, B - m];
  const trait = TEINTES.laineGrise;
  if (a1 > 0.15 && b1 > 0.15) {
    ruban(-a1, -b1, a1, -b1, 0.014, trait);
    ruban(-a1, b1, a1, b1, 0.014, trait);
    ruban(-a1, -b1, -a1, b1, 0.014, trait);
    ruban(a1, -b1, a1, b1, 0.014, trait);
    const nl = Math.max(1, Math.round((2 * b1) / 0.6));
    const pasV = (2 * b1) / nl;
    const nL = Math.max(1, Math.round((2 * a1) / (pasV * 0.8)));
    const pasU = (2 * a1) / nL;
    // En losanges comptés, chaque diagonale file d'un bord à l'autre.
    for (let k = -nl; k < nL; k++) {
      for (const s of [1, -1]) {
        const d0 = Math.max(0, -k);
        const d1 = Math.min(nl, nL - k);
        if (d1 <= d0) continue;
        ruban(-a1 + (k + d0) * pasU, s * (-b1 + d0 * pasV), -a1 + (k + d1) * pasU, s * (-b1 + d1 * pasV), 0.016, trait, h - 0.0004);
      }
    }
  }
  if (frange) {
    /*
      DES MÈCHES QUI SE TOUCHENT : une lisière nouée, puis des brins larges, coupés droit, à peine écartés au bout et
      tombés de travers. En rectangles espacés, la frange se lisait comme un peigne ; en pointes, comme une scie.
    */
    const laine = c.teinte ?? TEINTES.ecru;
    const nf = Math.round((2 * B) / 0.04);
    const demi = B / nf;
    for (const s of [-1, 1]) {
      a.dansLOmbre(0.82, () => ruban(s * (A + 0.005), -B, s * (A + 0.005), B, 0.01, laine, 0.0045));
      for (let k = 0; k < nf; k++) {
        const v = -B + ((k + 0.5) * 2 * B) / nf;
        const dv = ((k * 7) % 5) * 0.002 - 0.004;
        const u = L / 2 - 0.002 - ((k * 3) % 4) * 0.003;
        a.dansLOmbre(0.84 + ((k * 5) % 4) * 0.04, () => a.polygone([pt(s * (A + 0.01), 0.004, v - demi), pt(s * (A + 0.01), 0.004, v + demi), pt(s * u, 0.002, v + demi * 0.84 + dv), pt(s * (u - 0.003), 0.002, v - demi * 0.84 + dv)], [0, 1, 0], 'tissu', laine));
      }
    }
  }
}

function portemanteau(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const bois = c.teinte ?? TEINTES.chene;
  const r = Math.min(W, D) / 2;
  a.tour([[0, 0], [r * 0.6, 0, true], [r * 0.6, 0.015], [r * 0.45, 0.03], [0, 0.032]], 0, 0, 'noir', TEINTES.noir, { seg: 28 });
  a.tube([0, 0.03, 0], [0, H - 0.03, 0], 0.016, 0.016, 'bois', bois, { seg: 12 });
  a.tour([[0, H - 0.04], [0.025, H - 0.03], [0.022, H - 0.01], [0, H]], 0, 0, 'bois', bois, { seg: 14 });
  // Six bras cintrés, une boule au bout : on y pend un manteau, pas une allumette.
  for (let k = 0; k < 6; k++) {
    const ang = (k / 6) * Math.PI * 2 + 0.3;
    const y = H - 0.14 - (k % 2) * 0.13;
    const au = (q: number, h: number): V3 => [Math.cos(ang) * q, y + h, Math.sin(ang) * q];
    const bout = r - 0.022;
    a.tube(au(0, 0), au(bout * 0.72, 0.012), 0.009, 0.0085, 'bois', bois, { seg: 6, bouts: 'aucun' });
    a.tube(au(bout * 0.7, 0.008), au(bout, 0.085), 0.0085, 0.0125, 'bois', bois, { seg: 6, bouts: 'haut' });
  }
  // Un manteau à l'un d'eux : un mât nu ne disait pas ce qu'il porte.
  const am = 0.3 + Math.PI;
  if (r > 0.17) a.avec(composer(deplacer(Math.cos(am) * r * 0.45, 0, Math.sin(am) * r * 0.45), tourner('y', -am + Math.PI / 2)), () => manteau(a, 0, H - 0.27, 0.05, Math.min(0.95, H * 0.52), TEINTES.ardoiseBleue, Math.min(1, r * 3.5)));
}

/** Une glace n'a que sa face : ses chants, de deux millimètres, renvoyaient la pièce de travers, en pointillé au bord. */
const CHANTS_DE_GLACE: Cote[] = ['arriere', 'gauche', 'droite', 'bas', 'haut'];

function miroir(a: Atelier, { W, D, H }: Gabarit, c?: Commande) {
  const ep = Math.min(D, 0.03);
  const z1 = D / 2;
  if (c?.modele.startsWith('miroirrond')) {
    // LE MIROIR ROND : un disque se tourne autour de la verticale ; on le
    // fabrique couché, puis on le redresse contre le mur.
    const R = Math.min(W, H) / 2;
    a.avec(tourner('x', -Math.PI / 2, [0, H / 2, z1]), () => {
      a.tour([[0, H / 2], [R, H / 2, true], [R, H / 2 + ep - 0.006, true], [0, H / 2 + ep - 0.006]], 0, z1, 'bois', c.teinte ?? TEINTES.chene, { seg: 48 });
      a.tour([[0, H / 2 + ep - 0.006], [R - 0.03, H / 2 + ep - 0.006, true], [R - 0.03, H / 2 + ep - 0.002, true], [0, H / 2 + ep - 0.002]], 0, z1, 'miroir', TEINTES.chrome, { seg: 48 });
    });
    return;
  }
  if (c?.modele.startsWith('miroirled')) {
    // LE MIROIR ÉCLAIRÉ : la glace bord à bord, un ruban de lumière tout
    // autour, en retrait du bord — celui des salles d'eau d'aujourd'hui.
    a.boite(-W / 2, W / 2, 0, H, z1 - ep, z1, 'noir', TEINTES.anthracite, { r: 0.012, seg: 1, sans: ['avant'] });
    a.boite(-W / 2 + 0.004, W / 2 - 0.004, 0.004, H - 0.004, z1 - ep - 0.002, z1 - ep + 0.001, 'miroir', TEINTES.chrome, { sans: CHANTS_DE_GLACE });
    const b = Math.min(0.05, W * 0.08, H * 0.08);
    const l = 0.012;
    const zl = z1 - ep - 0.004;
    a.boite(-W / 2 + b, W / 2 - b, b, b + l, zl, zl + 0.002, 'lumiere', LUEUR);
    a.boite(-W / 2 + b, W / 2 - b, H - b - l, H - b, zl, zl + 0.002, 'lumiere', LUEUR);
    a.boite(-W / 2 + b, -W / 2 + b + l, b, H - b, zl, zl + 0.002, 'lumiere', LUEUR);
    a.boite(W / 2 - b - l, W / 2 - b, b, H - b, zl, zl + 0.002, 'lumiere', LUEUR);
    return;
  }
  a.boite(-W / 2, W / 2, 0, H, z1 - ep, z1, 'bois', c?.teinte ?? TEINTES.chene, { r: 0.008, seg: 1 });
  a.boite(-W / 2 + 0.03, W / 2 - 0.03, 0.03, H - 0.03, z1 - ep - 0.002, z1 - ep + 0.001, 'miroir', TEINTES.chrome, { sans: CHANTS_DE_GLACE });
}

/** Ce qui éclaire, dans un meuble : l'abat-jour allumé, le ruban d'un miroir. */
const LUEUR = '#FFF2D6';

/*
  LES MEUBLES D'AUJOURD'HUI — relevé du patron : « ajoute de nouveaux
  meubles, miroirs éclairés, etc., tout ce qu'on peut trouver aujourd'hui
  dans un appartement ». Chacun a sa silhouette, à ses cotes, dans les
  matières de la mise en ambiance ; ce qui éclaire (l'abat-jour d'une lampe,
  le ruban d'un miroir) est de la matière `lumiere`.
*/

/** Une lampe : lampadaire, lampe de chevet, lampe de bureau. */
function lampe(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const R = Math.min(W, D) / 2;
  const abat = c.teinte ?? TEINTES.linge;
  if (c.modele.startsWith('lampebureau')) {
    // Le pied, le bras en deux temps, la tête orientée vers le plan.
    a.tour([[0, 0], [R * 0.9, 0, true], [R * 0.9, 0.018], [R * 0.72, 0.026], [0, 0.028]], 0, 0, 'noir', TEINTES.anthracite, { seg: 24 });
    const coude: V3 = [0, H * 0.6, D * 0.3];
    const tete: V3 = [0, H * 0.93, -D * 0.06];
    a.tube([0, 0.026, D * 0.05], coude, 0.0055, 0.0055, 'noir', TEINTES.anthracite, { seg: 8 });
    a.tube(coude, tete, 0.0055, 0.0055, 'noir', TEINTES.anthracite, { seg: 8 });
    a.tube([-0.011, coude[1], coude[2]], [0.011, coude[1], coude[2]], 0.011, 0.011, 'noir', tonDe(TEINTES.anthracite, 1.5), { seg: 12 });
    // La tête, penchée vers le plan de travail : sa coque, son dedans clair, sa lampe.
    const Rt = Math.min(R * 0.55, 0.075);
    a.avec(composer(deplacer(tete[0], tete[1], tete[2]), tourner('x', 0.5)), () => {
      const y = (k: number) => 0.012 - k * H * 0.17;
      a.tour([[Rt, y(1)], [Rt * 0.94, y(0.78)], [Rt * 0.72, y(0.42)], [Rt * 0.36, y(0.12)], [Rt * 0.24, y(0)], [0, y(-0.04)]], 0, 0, 'noir', TEINTES.anthracite, { seg: 22 });
      a.tour([[0, y(0.45)], [Rt * 0.66, y(0.5)], [Rt * 0.96, y(1)]], 0, 0, 'lumiere', LUEUR, { seg: 22 });
    });
    return;
  }
  if (c.modele.startsWith('lampechevet')) {
    // Un pied de céramique galbé, un abat-jour droit.
    const hp = H * 0.52;
    a.tour(
      Array.from({ length: 11 }, (_, k): [number, number] => { const t = k / 10; return [R * (0.13 + 0.25 * (1 - t) ** 2 + 0.4 * Math.sin(Math.min(1, t * 1.05) ** 0.8 * Math.PI)), hp * t]; }),
      0,
      0,
      'ceramique',
      TEINTES.argile,
      { seg: 24 },
    );
    a.tube([0, hp, 0], [0, H * 0.62, 0], 0.006, 0.006, 'chrome', TEINTES.chrome, { seg: 8 });
    abatJour(a, R, R * 0.74, H * 0.5, H, abat, 22);
    a.tour([[0, H * 0.58], [R * 0.2, H * 0.6], [0, H * 0.68]], 0, 0, 'lumiere', LUEUR, { seg: 14 });
    return;
  }
  // Le lampadaire : un socle lourd, une tige, un abat-jour.
  a.tour([[R * 0.7, 0], [R * 0.7, 0.016], [R * 0.68, 0.022, true], [0, 0.026]], 0, 0, 'noir', TEINTES.anthracite, { seg: 24 });
  a.tube([0, 0.03, 0], [0, H - 0.3, 0], 0.011, 0.011, 'noir', TEINTES.anthracite, { seg: 10 });
  abatJour(a, R, R * 0.8, H - Math.min(0.32, R * 1.5), H, abat, 26);
  a.tour([[0, H - 0.27], [R * 0.16, H - 0.24], [0, H - 0.17]], 0, 0, 'lumiere', LUEUR, { seg: 10 });
}

/** Le pouf : un tambour de tissu, aux bords adoucis. */
function pouf(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const R = Math.min(W, D) / 2;
  const t = c.teinte ?? TEINTES.lin;
  const o = { seg: 26, sx: W / (2 * R), sz: D / (2 * R) };
  // Un garnissage se voit : le flanc bombe, le dessus aussi, et un passepoil court entre les deux, dans son creux.
  const y = H - 0.055;
  a.tour([[R * 0.965, 0], [R * 0.99, 0.06], [R, H * 0.46], [R * 0.972, y - 0.012]], 0, 0, 'tissu', t, o);
  a.dansLOmbre(0.66, () => a.tour([[R * 0.972, y - 0.012], [R * 0.955, y - 0.004]], 0, 0, 'tissu', t, o));
  a.tour([[R * 0.965, y - 0.004], [R * 0.99, y + 0.002], [R * 0.965, y + 0.009, true], [R * 0.95, y + 0.03], [R * 0.8, H - 0.008], [0, H]], 0, 0, 'tissu', t, o);
}

/** La cave à vin : un caisson sombre, une porte vitrée, les clayettes derrière. */
function caveVin(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const corps = c.teinte ?? TEINTES.noir;
  // La poignée dépasse de la porte : la façade se pose en retrait d'autant.
  const zF = -D / 2 + 0.06;
  a.boite(-W / 2, W / 2, 0, H, zF, D / 2, 'laque', corps, { r: 0.008, seg: 1 });
  // La porte : un cadre d'acier autour de son verre.
  a.boite(-W / 2, W / 2, 0.02, H - 0.02, zF - 0.02, zF, 'inox', TEINTES.inox, { r: 0.006, sans: ['arriere', 'avant'] });
  const [x0, x1, y0, y1, z] = [-W / 2 + 0.032, W / 2 - 0.032, 0.055, H - 0.052, zF - 0.02];
  const rect = (a0: number, a1: number, b0: number, b1: number): V3[] => [[a0, b0, z], [a1, b0, z], [a1, b1, z], [a0, b1, z]];
  const av = [0, 1, 2, 3].map((): V3 => [0, 0, -1]);
  a.bande(rect(-W / 2, W / 2, 0.02, H - 0.02), rect(x0, x1, y0, y1), av, av, 'inox', TEINTES.inox);
  /*
    LES BOUTEILLES, vues par le cul sur leurs clayettes, à contre-jour de la lueur du fond. Un
    verre noir et vide se prenait pour un coffre-fort. Le fond est du lot de la caisse,
    les clayettes de celui du cadre, les bouteilles de celui de la vitre : pas une matière de plus.
  */
  const fond = c.teinte ? 0.2 : 1.7;
  a.nappe([[x0, z, 0, -1, fond], [x1, z, 0, -1, fond]], y0, y1, 'laque', corps, [[x0, z, 0, -1, fond * 2.1], [x1, z, 0, -1, fond * 2.1]]);
  const rangs = Math.max(2, Math.round((y1 - y0) / 0.13));
  const pas = (y1 - y0 - 0.02) / rangs;
  const n = Math.max(3, Math.floor((x1 - x0) / 0.095));
  const r = Math.min(0.041, pas * 0.38);
  for (let k = 0; k < rangs; k++) {
    const y = y0 + k * pas;
    a.dansLOmbre(0.3 + (0.45 * k) / rangs, () => a.polygone([[x0, y, z - 0.001], [x1, y, z - 0.001], [x1, y + 0.013, z - 0.001], [x0, y + 0.013, z - 0.001]], [0, 0, -1], 'inox', TEINTES.inox));
    for (let b = 0; b < n; b++) {
      const xb = x0 + ((b + 0.5) * (x1 - x0)) / n;
      a.polygone(Array.from({ length: 9 }, (_, i): V3 => [xb + r * Math.cos((i * Math.PI) / 4.5), y + 0.014 + r + r * Math.sin((i * Math.PI) / 4.5), z - 0.0016]), [0, 0, -1], 'ecran', tonDe(TEINTES.ecran, (b + k) % 3 ? 0.7 : 1.6));
    }
  }
  poignee(a, W / 2 - 0.05, H * 0.6, zF - 0.02, Math.min(0.4, H * 0.4), true);
}

/** La colonne four : le four, le micro-ondes au-dessus, un placard en tête. */
function colonneFour(a: Atelier, g: Gabarit, c: Commande) {
  const { W, D, H } = g;
  // Les mêmes façades que le reste de la ligne : une colonne de laque blanche au bout d'une cuisine de chêne n'était d'aucune cuisine.
  const corps = c.teinte ?? TEINTES.chene;
  const matF: Matiere = c.teinte ? matiereDeFacade(c) : 'bois';
  const zF = -D / 2 + 0.055;
  // Le caisson s'arrête sur la plinthe, en retrait et à l'aplomb de celle des meubles bas : sa joue descendait au sol, un trait clair au bout de la ligne sombre.
  a.boite(-W / 2, W / 2, 0.1, H, zF, D / 2, matF, corps, { sans: ['bas'], debout: true });
  a.boite(-W / 2, W / 2, 0, 0.1, -D / 2 + SAILLIE_POIGNEE + 0.05, D / 2 - 0.01, 'noir', TEINTES.anthracite, { sans: ['bas', 'haut', 'arriere'] });
  // Le four, à hauteur d'yeux baissés.
  // Relevée, le scan dit à quelle hauteur il est, et n'a pas vu de micro-ondes (voir `cuisineRelevee`).
  const vu = Number(attribut(c, 'Four'));
  const f0 = vu > 0 ? Math.max(0.3, Math.min(vu, H - 0.72)) : Math.min(0.78, H * 0.37);
  const f1 = f0 + 0.6;
  facadeDeFour(a, -W / 2 + 0.003, W / 2 - 0.003, f0, f1, zF - 0.02);
  // Le micro-ondes, juste au-dessus.
  const m0 = f1 + 0.02;
  const m1 = vu > 0 ? f1 : Math.min(H - 0.25, m0 + 0.38);
  if (m1 - m0 > 0.2) {
    facadeDeMicroOndes(a, -W / 2 + 0.003, W / 2 - 0.003, m0, m1, zF - 0.02);
  }
  // Les portes de placard, en bas et en haut.
  tiroirs(a, -W / 2, W / 2, 0.1, f0 - 0.003, zF - 0.019, [1], corps, matF, false, true);
  if (H - m1 > 0.12) portes(a, -W / 2, W / 2, m1 + 0.003, H, zF - 0.019, 1, corps, matF, m1 + 0.12);
}

/** Le radiateur à façade lisse, ou le sèche-serviettes à barreaux. */
export function radiateur(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const blanc = c.teinte ?? TEINTES.laque;
  const z1 = D / 2;
  if (c.modele.startsWith('secheserviettes')) {
    // Deux montants, des barreaux serrés en groupes.
    const r = Math.min(0.016, D / 3);
    const zc = z1 - Math.max(r * 2, D * 0.7);
    for (const x of [-W / 2 + r, W / 2 - r]) a.tube([x, 0, zc], [x, H, zc], r, r, 'laque', blanc, { seg: 10 });
    // Les pattes qui le tiennent au mur, en haut et en bas.
    for (const x of [-W / 2 + r, W / 2 - r]) {
      for (const y of [0.12, H - 0.12]) a.boite(x - 0.01, x + 0.01, y - 0.015, y + 0.015, zc, z1, 'laque', blanc, { r: 0.004 });
    }
    let y = 0.05;
    while (y < H - 0.03) {
      a.tube([-W / 2 + r, y, zc], [W / 2 - r, y, zc], r * 0.6, r * 0.6, 'laque', blanc, { seg: 6, bouts: 'aucun' });
      y += y < H * 0.45 ? 0.05 : 0.075;
    }
    // Une serviette pliée sur un barreau : c'est elle qui dit à quoi il sert. Le blanc du radiateur, donc pas un dessin de plus.
    if (H > 0.7 && W > 0.35) {
      const blancDuLinge = c.teinte ? TEINTES.laque : blanc;
      const l = W * 0.28;
      const yS = H * 0.86;
      const e = r * 0.6 + 0.002;
      a.boite(-l, l, yS - 0.42, yS + 0.014, zc - e - 0.016, zc - e, 'laque', blancDuLinge, { r: [0.006, 0.012, 0.007], sans: ['bas'] });
      a.boite(-l + 0.004, l - 0.004, yS - 0.34, yS - 0.3, zc - e - 0.0172, zc - e - 0.01, 'laque', tonDe(blancDuLinge, 0.9), { sans: ['haut', 'bas', 'arriere'] });
      a.boite(-l, l, yS - 0.3, yS + 0.012, zc - e, zc + e + 0.012, 'laque', tonDe(blancDuLinge, 0.9), { sans: ['bas', 'avant'] });
    }
    return;
  }
  /*
    UN PANNEAU LISSE — les radiateurs d'aujourd'hui, à inertie ou à eau, ont
    une façade pleine : elle se détache du corps par un joint creux, et porte
    son boîtier de commande en haut à droite.
  */
  if (H > W * 1.5) return radiateurVertical(a, W, D, H, blanc);
  const zAv = -D / 2 + 0.02;
  const zAr = D / 2 - 0.025;
  a.boite(-W / 2 + 0.012, W / 2 - 0.012, 0.012, H, zAv, zAr, 'laque', blanc, { sans: ['avant'] });
  a.boite(-W / 2, W / 2, 0, H - 0.012, -D / 2, zAv, 'laque', blanc, { r: [0.016, 0.014, 0.01], seg: 3 });
  a.boite(W / 2 - 0.125, W / 2 - 0.045, H - 0.07, H - 0.043, -D / 2 - 0.0005, -D / 2 + 0.002, 'ecran', TEINTES.ecran, { sans: ['arriere'] });
  /*
    LA GRILLE AU-DESSUS DU PANNEAU — relevé « bug-3d » : le dessus du
    radiateur clignotait. La grille finissait à la hauteur exacte du panneau
    laqué : leurs deux dessus se disputaient l'écran. Elle dépasse d'un
    demi-millimètre.
  */
  a.boite(-W / 2 + 0.02, W / 2 - 0.02, H - 0.0035, H + 0.0005, zAv + 0.01, zAr - 0.01, 'noir', TEINTES.anthracite, { sans: ['bas'] });
  // Ses lamelles, d'où sort l'air chaud : vu debout, c'est le dessus qu'on regarde.
  const nL = Math.max(4, Math.round(W / 0.045));
  for (let k = 0; k < nL; k++) {
    const x = -W / 2 + 0.035 + (k * (W - 0.07)) / (nL - 1);
    a.polygone([[x - 0.007, H + 0.0012, zAv + 0.012], [x + 0.007, H + 0.0012, zAv + 0.012], [x + 0.007, H + 0.0012, zAr - 0.012], [x - 0.007, H + 0.0012, zAr - 0.012]], [0, 1, 0], 'laque', blanc);
  }
  for (const x of [-W / 2 + 0.08, W / 2 - 0.08]) a.boite(x - 0.015, x + 0.015, H * 0.4, H * 0.6, zAr, z1, 'noir', TEINTES.anthracite);
}

/** Le climatiseur mural : un caisson blanc, sa grille de soufflage. */
function climatiseur(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const blanc = c.teinte ?? TEINTES.laque;
  const zF = -D / 2 + 0.008;
  a.boite(-W / 2, W / 2, 0, H, zF, D / 2, 'laque', blanc, { r: [0.03, 0.05, 0.05], seg: 3 });
  a.boite(-W / 2 + 0.05, W / 2 - 0.05, 0.03, 0.075, zF - 0.004, zF + 0.03, 'noir', TEINTES.anthracite);
  a.boite(-W / 2 + 0.06, W / 2 - 0.06, 0.05, 0.056, -D / 2, zF + 0.01, 'laque', blanc);
  a.boite(W / 2 - 0.1, W / 2 - 0.07, H * 0.6, H * 0.6 + 0.012, zF - 0.004, zF + 0.01, 'lumiere', '#7BE0A6');
}

/** Le chauffe-eau : une cuve blanche, son boîtier, ses deux tubes. */
/**
 * LE RADIATEUR VERTICAL : des lames plates côte à côte sur deux collecteurs, et sa tête
 * thermostatique au pied. Un panneau nu d'un mètre quatre-vingts se lisait comme une planche.
 */
function radiateurVertical(a: Atelier, W: number, D: number, H: number, blanc: string) {
  const [zAv, z1] = [-D / 2, D / 2];
  const n = Math.max(3, Math.round(W / 0.075));
  const pas = W / n;
  for (let k = 0; k < n; k++) a.boite(-W / 2 + k * pas + 0.004, -W / 2 + (k + 1) * pas - 0.004, 0.02, H, zAv, zAv + 0.022, 'laque', blanc, { r: [0.005, 0.004, 0.006], seg: 1 });
  a.dansLOmbre(0.72, () => {
    for (const y of [0.09, H * 0.5, H - 0.13]) a.boite(-W / 2 + 0.012, W / 2 - 0.012, y, y + 0.04, zAv + 0.022, zAv + 0.05, 'laque', blanc);
  });
  for (const x of [-W / 2 + 0.07, W / 2 - 0.07]) for (const y of [0.1, H - 0.12]) a.boite(x - 0.012, x + 0.012, y, y + 0.02, zAv + 0.05, z1, 'laque', blanc);
  const x = W / 2 - 0.045;
  a.tube([x, 0.022, zAv + 0.036], [x, 0, zAv + 0.036], 0.014, 0.014, 'inox', TEINTES.inox, { seg: 8, bouts: 'aucun' });
  a.tube([x - 0.02, 0.012, zAv + 0.036], [x - 0.085, 0.012, zAv + 0.036], 0.012, 0.011, 'laque', blanc, { seg: 10 });
}
function chauffeEau(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const R = Math.min(W, D) / 2;
  const Rc = R * 0.9;
  const blanc = c.teinte ?? TEINTES.laque;
  const bas = Math.min(0.2, H * 0.12);
  a.tour(
    [[0, bas], [Rc * 0.8, bas], [Rc * 0.97, bas + 0.04], [Rc, bas + 0.1], [Rc, H - 0.1], [Rc * 0.97, H - 0.04], [Rc * 0.8, H], [0, H]],
    0,
    0,
    'laque',
    blanc,
    { seg: 20 },
  );
  // Les deux fonds sertis : un jonc à l'ombre, là où la virole s'emboîte.
  for (const y of [bas + 0.115, H - 0.115]) a.tour([[Rc + 0.0006, y - 0.004], [Rc + 0.0025, y], [Rc + 0.0006, y + 0.004]], 0, 0, 'laque', tonDe(blanc, 0.72), { seg: 20 });
  // Le boîtier du thermostat, en saillie : sa molette et son voyant.
  const yB = bas + 0.16;
  a.boite(-R * 0.36, R * 0.36, yB, yB + 0.11, -R + 0.012, -Rc * 0.6, 'laque', tonDe(blanc, 0.9), { r: [0.02, 0.012, 0.02], seg: 2, sans: ['arriere'] });
  a.tube([0, yB + 0.055, -R + 0.013], [0, yB + 0.055, -R + 0.001], 0.021, 0.019, 'noir', TEINTES.anthracite, { seg: 14, bouts: 'haut' });
  a.boite(R * 0.2, R * 0.2 + 0.007, yB + 0.05, yB + 0.057, -R + 0.0108, -R + 0.012, 'noir', tonDe(TEINTES.anthracite, 2.6), { sans: ['arriere'] });
  // Les étriers au mur, et le groupe de sécurité sous l'eau froide.
  for (const y of [bas + 0.25, H - 0.25]) if (D / 2 > Rc + 0.004) a.boite(-R * 0.55, R * 0.55, y - 0.03, y + 0.03, Rc * 0.8, D / 2, 'laque', tonDe(blanc, 0.72));
  for (const x of [-R * 0.34, R * 0.34]) {
    a.tube([x, bas + 0.03, 0], [x, 0, 0], 0.011, 0.011, 'chrome', TEINTES.chrome, { seg: 8, bouts: 'aucun' });
    a.tube([x, bas * 0.72, 0], [x, bas * 0.5, 0], 0.019, 0.019, 'chrome', TEINTES.chrome, { seg: 6 });
  }
  a.tube([R * 0.34, bas * 0.35, 0], [R * 0.34, bas * 0.35, -0.06], 0.012, 0.012, 'chrome', TEINTES.chrome, { seg: 6, bouts: 'haut' });
  a.boite(R * 0.34 - 0.006, R * 0.34 + 0.006, bas * 0.35 - 0.028, bas * 0.35 + 0.028, -0.072, -0.06, 'noir', TEINTES.anthracite, { r: 0.004 });
}

/** La coiffeuse : une table à tiroir, et son miroir posé dessus. */
function coiffeuse(a: Atelier, g: Gabarit, c: Commande) {
  const { W, D, H } = g;
  const ht = Math.min(0.76, H * 0.6);
  table(a, { W, D, H: ht }, { ...c, modele: 'bureau' });
  const mx = Math.min(W * 0.32, 0.35);
  const z1 = D / 2 - 0.02;
  a.boite(-mx - 0.02, mx + 0.02, ht + 0.02, H, z1 - 0.025, z1, 'bois', TEINTES.chene, { r: 0.01, seg: 1 });
  a.boite(-mx, mx, ht + 0.04, H - 0.02, z1 - 0.027, z1 - 0.024, 'miroir', TEINTES.chrome, { sans: ['arriere'] });
}

/** L'écran d'ordinateur : un pied plat, un col, la dalle et son cadre fin. */
function ecranPc(a: Atelier, { W, D, H }: Gabarit) {
  const pied = Math.min(0.22, W * 0.4);
  // Un arrondi égal sur les trois axes : inégal, il retournait les faces des coins.
  a.boite(-pied / 2, pied / 2, 0, 0.012, -D / 2, D / 2, 'noir', TEINTES.anthracite, { r: 0.004 });
  a.boite(-0.025, 0.025, 0.012, H * 0.45, D / 2 - 0.06, D / 2 - 0.03, 'noir', TEINTES.anthracite, { r: 0.006 });
  const zd = -0.01;
  a.boite(-W / 2, W / 2, H * 0.22, H, zd, zd + 0.025, 'noir', TEINTES.noir, { r: 0.006 });
  a.boite(-W / 2 + 0.008, W / 2 - 0.008, H * 0.22 + 0.02, H - 0.008, zd - 0.002, zd, 'ecran', TEINTES.ecran);
}

/** Le caisson sous plafond : du bâti, à arêtes vives, à la teinte des murs. */
function caissonDePlafond(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  a.boite(-W / 2, W / 2, 0, H, -D / 2, D / 2, 'laque', c.teinte ?? '#F1EFEA', { r: 0.002, seg: 1 });
}

/** Ce qu'on ne sait pas nommer : un volume net, sans prétendre à rien. */
function objet(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  a.boite(-W / 2, W / 2, 0, H, -D / 2, D / 2, 'laque', c.teinte ?? '#D8D4CC', { r: Math.min(0.02, W / 4, D / 4, H / 4), seg: 1 });
}

// ------------------------------------------------------------ l'aiguillage

/** Le modèle d'un meuble, d'après sa catégorie et sa référence. */
/*
  POUR PLAIRE À CHACUN — relevé du patron : « complète le catalogue par des
  variétés de décorations, meubles, pour plaire à chacun ». La décoration
  (tableaux, miroir rond, horloge, vase, plantes, rideaux), quelques meubles
  qui font une maison (piano, aquarium, poêle, lits superposés, portant) et
  le dehors (transat, jardinière, parasol, barbecue). Mêmes règles que le
  reste du mobilier : tout tient dans la caisse et la remplit, le mur est
  derrière (+z), la pièce devant (−z).
*/

/** Des feuilles semées dans une zone, toutes gardées dans l'emprise. */
export function semerDesFeuilles(
  a: Atelier,
  c: Commande,
  { W, D, H }: Gabarit,
  n: number,
  semer: () => { base: V3; dir: V3; long: number },
  plancher = 0,
) {
  for (let k = 0; k < n; k++) {
    const { base, dir, long } = semer();
    const l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const bout: V3 = [base[0] + (dir[0] / l) * long, base[1] + (dir[1] / l) * long, base[2] + (dir[2] / l) * long];
    const marge = long * 0.32 + 0.008;
    if (
      Math.max(Math.abs(bout[0]), Math.abs(base[0])) > W / 2 - marge ||
      Math.max(Math.abs(bout[2]), Math.abs(base[2])) > D / 2 - marge ||
      Math.max(bout[1], base[1]) > H - marge ||
      Math.min(bout[1], base[1]) < plancher + marge
    )
      continue;
    a.feuille(base, dir, [0, 1, 0], long, long * 0.42, TEINTES.vert[Math.floor(c.hasard() * 3)]);
  }
}

/** Le tableau, et le trio de cadres photo : un cadre, un fond, ce qu'il montre. */
function cadre(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const z0 = -D / 2;
  const z1 = D / 2;
  const zf = z0 + Math.min(0.01, D * 0.3);
  const unCadre = (x0: number, x1: number, y0: number, y1: number, bord: string, sujet: string, marge: number) => {
    const b = Math.min(0.02, (x1 - x0) * 0.06, (y1 - y0) * 0.06);
    // Noir, c'est celui des poignées et des piètements : un bois noir à lui faisait un dessin de plus.
    const mat: Matiere = bord === TEINTES.noir ? 'noir' : 'bois';
    a.boite(x0, x1, y0, y0 + b, z0, z1, mat, bord, { r: 0.003, seg: 1 });
    a.boite(x0, x1, y1 - b, y1, z0, z1, mat, bord, { r: 0.003, seg: 1 });
    a.boite(x0, x0 + b, y0 + b, y1 - b, z0, z1, mat, bord, { r: 0.003, seg: 1 });
    a.boite(x1 - b, x1, y0 + b, y1 - b, z0, z1, mat, bord, { r: 0.003, seg: 1 });
    a.boite(x0 + b, x1 - b, y0 + b, y1 - b, zf, z1, 'papier', PASSE_PARTOUT, { sans: ['arriere'] });
    // La marie-louise : le blanc autour de l'image, et c'est lui qui en fait un cadre accroché.
    const m = marge * Math.min(x1 - x0, y1 - y0) + b;
    oeuvre(a, x0 + m, x1 - m, y0 + m, y1 - m, zf, sujet);
  };
  if (c.modele.startsWith('triptyque')) {
    // TROIS CADRES, UN SEUL PAYSAGE : les crêtes passent de l'un à l'autre.
    const jeu = W * 0.04;
    const lw = (W - 2 * jeu) / 3;
    for (let k = 0; k < 3; k++) unCadre(-W / 2 + k * (lw + jeu), -W / 2 + k * (lw + jeu) + lw, 0, H, c.teinte ?? TEINTES.noir, `cretes${2 - k}`, 0.1);
    return;
  }
  if (c.modele.startsWith('cadresphotos')) {
    unCadre(-W / 2, -W / 2 + W * 0.28, H * 0.18, H * 0.82, TEINTES.chene, 'dunes', 0.15);
    unCadre(-W / 2 + W * 0.34, W / 2 - W * 0.34, 0, H, TEINTES.noir, 'photo', 0.14);
    unCadre(W / 2 - W * 0.28, W / 2, H * 0.08, H * 0.62, TEINTES.chene, 'arbre', 0.15);
    return;
  }
  unCadre(-W / 2, W / 2, 0, H, c.teinte ?? TEINTES.chene, 'aplats', 0);
}

/** L'horloge murale : un boîtier rond, son cadran, ses aiguilles. */
function horloge(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const R = Math.min(W, H) / 2;
  const ep = Math.min(D, 0.05);
  const yc = H / 2;
  const z1 = D / 2;
  // Un disque se tourne autour de la verticale : on le fabrique couché, puis
  // on le redresse contre le mur.
  a.avec(tourner('x', -Math.PI / 2, [0, yc, z1]), () => {
    a.tour([[0, yc], [R, yc, true], [R, yc + ep - 0.006, true], [0, yc + ep - 0.006]], 0, z1, 'noir', c.teinte ?? TEINTES.noir, { seg: 48 });
    a.tour([[0, yc + ep - 0.006], [R - 0.014, yc + ep - 0.006, true], [R - 0.014, yc + ep - 0.004, true], [0, yc + ep - 0.004]], 0, z1, 'laque', TEINTES.laque, { seg: 48 });
  });
  const zh0 = z1 - ep + 0.0005;
  const zh1 = z1 - ep + 0.003;
  // Les douze heures.
  for (let k = 0; k < 12; k++) {
    a.avec(tourner('z', (k * Math.PI) / 6, [0, yc, 0]), () => {
      a.boite(-0.003, 0.003, yc + R * 0.72, yc + R * (k % 3 === 0 ? 0.86 : 0.8), zh0, zh1, 'noir', TEINTES.noir);
    });
  }
  // Dix heures dix : l'heure des vitrines.
  a.avec(tourner('z', Math.PI / 3, [0, yc, 0]), () => {
    a.boite(-0.006, 0.006, yc - R * 0.08, yc + R * 0.48, zh0, zh1, 'noir', TEINTES.noir, { r: 0.002 });
  });
  a.avec(tourner('z', -Math.PI / 3, [0, yc, 0]), () => {
    a.boite(-0.004, 0.004, yc - R * 0.1, yc + R * 0.68, zh0, zh1, 'noir', TEINTES.noir, { r: 0.0015 });
  });
}

/** Le grand vase et sa gerbe de branches. */
function vase(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const R = Math.min(W, D) / 2;
  const hv = H * 0.55;
  // Le galbe, lissé : à neuf points, la panse faisait des facettes.
  const panse = Array.from({ length: 11 }, (_, k): [number, number] => { const t = k / 10; return [R * (0.4 + 0.1 * (1 - t) ** 3 + 0.585 * Math.sin(Math.min(1, t * 1.06) ** 0.86 * Math.PI) ** 0.9), hv * 0.95 * t]; });
  a.tour([...panse, [R * 0.46, hv], [R * 0.44, hv + 0.004], [R * 0.37, hv], [R * 0.33, hv * 0.93, true], [0, hv * 0.9]], 0, 0, 'ceramique', c.teinte ?? TEINTES.argile, { seg: 22, sx: W / (2 * R), sz: D / (2 * R) });
  /*
    DES RAMEAUX D'EUCALYPTUS : chaque tige se courbe sous son poids, et porte ses feuilles par
    paires, de plus en plus petites. Semées au hasard, elles flottaient autour de bâtons.
  */
  const n = 8;
  for (let k = 0; k < n; k++) {
    const ang = k * 2.4 + c.hasard() * 0.4;
    const ouvre = k === 0 ? 0.25 : 0.62 + c.hasard() * 0.38;
    const haut = k === 0 ? H - 0.035 : hv + (H - hv) * (0.55 + c.hasard() * 0.38);
    const [bx, bz] = [Math.cos(ang) * (W / 2 - 0.05) * ouvre, Math.sin(ang) * (D / 2 - 0.05) * ouvre];
    const tige = (t: number): V3 => [bx * t * (0.35 + 0.65 * t), hv * 0.9 + (haut - hv * 0.9) * (1.18 * t - 0.18 * t * t), bz * t * (0.35 + 0.65 * t)];
    jonc(a, [0, 0.4, 0.75, 1].map(tige), 0.003, 'feuillage', tonDe(TEINTES.vert[1], 0.8), { seg: 3 });
    const paires = 8;
    for (let j = 0; j < paires; j++) {
      const t = 0.3 + (0.7 * j) / (paires - 1);
      const [p, q] = [tige(t), tige(Math.max(0, t - 0.08))];
      const d: V3 = [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
      const long = 0.062 - 0.03 * t;
      for (const s of j === paires - 1 ? [0] : [-1, 1]) {
        const v = ang + Math.PI / 2 + j * 1.3;
        const l = Math.hypot(...d) || 1;
        const dir: V3 = [d[0] / l + s * Math.cos(v) * 1.3, d[1] / l, d[2] / l + s * Math.sin(v) * 1.3];
        a.brin(p, dir, [Math.cos(ang) * 0.4, 0.7, Math.sin(ang) * 0.4 - 0.4], long, long * 0.72, tonDe(TEINTES.vert[0], [1.25, 1, 1.45][(j + k) % 3]), [0.72, 1]);
      }
    }
  }
}

/** La plante suspendue : un pot à cordes, un feuillage qui retombe. */
function planteSuspendue(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const r = Math.min(W, D) / 2;
  const rp = r * 0.5;
  const yp0 = H * 0.42;
  const yp1 = H * 0.62;
  a.tour(
    [
      [0, yp0],
      [rp * 0.72, yp0, true],
      [rp, yp1 - 0.01],
      [rp + 0.006, yp1, true],
      [0, yp1 - 0.02],
    ],
    0,
    0,
    'ceramique',
    c.teinte ?? TEINTES.ceramique,
    { seg: 28 },
  );
  // Trois cordes jusqu'au crochet.
  for (let k = 0; k < 3; k++) {
    const ang = (k * Math.PI * 2) / 3;
    a.tube([Math.cos(ang) * rp * 0.95, yp1, Math.sin(ang) * rp * 0.95], [0, H - 0.03, 0], 0.003, 0.003, 'tissu', TEINTES.beige, { seg: 6 });
  }
  a.tube([0, H - 0.035, 0], [0, H - 0.004, 0], 0.006, 0.006, 'noir', TEINTES.noir, { seg: 8 });
  /*
    UN COUSSIN DE FEUILLES DANS LE POT, puis des lianes qui retombent, habillées de feuilles en
    cœur serrées sur la tige. Cent quarante losanges semés autour faisaient un mobile.
  */
  couronne(a, c, { W, D, H }, { centre: [0, yp1 + 0.01, 0], rayons: [rp * 1.35, (H - yp1) * 0.2, rp * 1.35], feuilles: 90, long: 0.075, large: 0.72, couleur: TEINTES.vert[0], port: 0, bosses: 0.1, coeur: 0.82 });
  const tiges = 11;
  for (let k = 0; k < tiges; k++) {
    const ang = (k / tiges) * Math.PI * 2 + c.hasard() * 0.3;
    const loin = (r - 0.04) * (0.84 + 0.16 * c.hasard());
    const bas = k === 0 ? 0.03 : 0.045 + (yp1 - 0.1) * [0.05, 0.5, 0.25, 0.62][k % 4] * (0.6 + 0.6 * c.hasard());
    const point = (t: number): V3 => {
      const q = rp * 0.9 + (loin - rp * 0.9) * Math.sin(Math.min(1, t * 1.7) * Math.PI * 0.5);
      const v = ang + 0.12 * Math.sin(t * 5 + k);
      return [Math.cos(v) * q, yp1 + 0.03 * Math.sin(Math.min(1, t * 3) * Math.PI) - (yp1 - bas) * Math.pow(t, 1.35), Math.sin(v) * q];
    };
    jonc(a, [0, 0.16, 0.4, 0.7, 1].map(point), 0.0025, 'feuillage', TEINTES.vert[1], { seg: 3 });
    const n = Math.round((yp1 - bas) / 0.032);
    for (let j = 0; j < n; j++) {
      const t = (j + 0.6) / n;
      const p = point(t);
      const s = j % 2 ? 1 : -1;
      const long = 0.068 - 0.026 * t;
      const dir: V3 = [Math.cos(ang) * 0.45 - Math.sin(ang) * s * 0.8, -0.75, Math.sin(ang) * 0.45 + Math.cos(ang) * s * 0.8];
      p[1] = Math.max(p[1], long * 0.75 + 0.003);
      a.brin(p, dir, [Math.cos(ang), 0.45, Math.sin(ang)], long, long * 0.78, tonDe(TEINTES.vert[0], [1, 1.2, 0.86][(j + k) % 3] * (1 + 0.15 * t)), [0.7, 1]);
    }
  }
}

/**
 * UN PAN D'ÉTOFFE PLISSÉ, des deux côtés. Serré à la tête, il s'ouvre vers l'ourlet, et
 * pas un pli n'a la largeur du voisin : des ondes toutes égales faisaient une tôle. `amp` :
 * la profondeur des plis ; `pas` : les points d'un pli.
 */
export function etoffePlissee(a: Atelier, x0: number, x1: number, y0: number, y1: number, z: number, amp: number, plis: number, mat: Matiere, couleur: string, hasard: () => number, pas = 5) {
  const n = Math.max(2, Math.round(plis));
  const N = n * pas;
  const large = (x1 - x0) / n;
  // Le jour de la fenêtre traverse une étoffe claire : elle en reçoit plus que le mur d'à côté.
  const clair = mat === 'voile' ? 1.4 : 1;
  const tirs = Array.from({ length: n + 1 }, () => [hasard(), hasard(), hasard()]);
  const rang = (tete: boolean) => {
    const force = (k: number) => amp * (tete ? 0.62 : 0.66 + 0.34 * tirs[k][0]);
    const pts = Array.from({ length: N + 1 }, (_, k): [number, number, number] => {
      const q = Math.min(n - 1, Math.floor(k / pas));
      const u = k / pas - q;
      const c = Math.cos(u * Math.PI * 2);
      // Le bord de chaque pli glisse un peu : serré ici, large là. Les deux lisières restent à leur place.
      const bord = (j: number) => (j === 0 || j === n ? 0 : (tirs[j][1] - 0.5) * large * (tete ? 0.16 : 0.5));
      return [x0 + (q + u) * large + bord(q) * (1 - u) + bord(q + 1) * u, z + c * (force(q) * (1 - u) + force(q + 1) * u), c];
    });
    return pts.map(([x, zz, c], k): [number, number, number, number, number] => {
      const [p, s] = [pts[Math.max(0, k - 1)], pts[Math.min(N, k + 1)]];
      return [x, zz, (s[1] - p[1]) / Math.max(1e-4, s[0] - p[0]), -1, clair * ((tete ? 0.84 : 0.9) - 0.14 * c)];
    });
  };
  const [bas, haut] = [rang(false), rang(true)];
  const envers = (l: typeof bas) => l.map(([x, zz, nx, nz]): (typeof bas)[number] => [x, zz + 0.002, -nx, -nz, clair]);
  a.nappe(bas, y0, y1, mat, couleur, haut);
  a.nappe(envers(bas), y0, y1, mat, couleur, envers(haut));
}

/** Les rideaux : une tringle, deux pans plissés qui tombent au sol. */
function rideaux(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const tissu = c.teinte ?? TEINTES.ecru;
  const zt = D / 2 - 0.03;
  a.tube([-W / 2 + 0.012, H - 0.03, zt], [W / 2 - 0.012, H - 0.03, zt], 0.012, 0.012, 'noir', TEINTES.anthracite, { seg: 10 });
  const pan = W * 0.32;
  // Des plis profonds : ils occupent toute l'épaisseur relevée, et leur creux est à l'ombre.
  for (const x of [-W / 2, W / 2 - pan]) etoffePlissee(a, x, x + pan, 0.01, H - 0.045, 0, (D - 0.02) / 2, 6, 'voile', tissu, c.hasard, 6);
}

/** Le piano droit : le coffre, les joues, le clavier, le pupitre. */
function piano(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const corps = c.teinte ?? TEINTES.noir;
  const zDos = D / 2 - Math.min(0.32, D * 0.55);
  a.boite(-W / 2, W / 2, 0.06, H, zDos, D / 2, 'laque', corps, { r: 0.01, seg: 1 });
  a.boite(-W / 2, W / 2, 0, 0.06, zDos - 0.03, D / 2, 'laque', corps, { r: 0.004 });
  const yK = Math.min(0.72, H * 0.58);
  const joue = 0.06;
  a.boite(-W / 2, -W / 2 + joue, 0, yK + 0.06, -D / 2, zDos, 'laque', corps, { r: 0.008, seg: 1 });
  a.boite(W / 2 - joue, W / 2, 0, yK + 0.06, -D / 2, zDos, 'laque', corps, { r: 0.008, seg: 1 });
  const xg = -W / 2 + joue;
  const xd = W / 2 - joue;
  const zK = -D / 2 + 0.02;
  // Le lit du clavier, les blanches, les noires.
  a.boite(xg, xd, yK - 0.05, yK, zK, zDos, 'laque', corps, { r: 0.004 });
  a.boite(xg + 0.01, xd - 0.01, yK, yK + 0.02, zK + 0.005, zK + 0.15, 'ceramique', TEINTES.ceramique, { r: 0.002 });
  const pas = 0.0235;
  const nb = Math.floor((xd - xg - 0.02) / pas);
  for (let k = 0; k < nb - 1; k++) {
    const note = k % 7;
    // Pas de noire entre mi et fa, ni entre si et do.
    if (note === 2 || note === 6) continue;
    const x = xg + 0.01 + (k + 1) * pas;
    a.boite(x - 0.006, x + 0.006, yK + 0.02, yK + 0.032, zK + 0.06, zK + 0.15, 'noir', TEINTES.ecran, { r: 0.002 });
  }
  // Le pupitre, contre le coffre.
  a.boite(xg, xd, yK + 0.02, yK + 0.34, zDos - 0.05, zDos, 'laque', corps, { r: 0.006 });
  // Les pédales.
  for (const x of [-0.08, 0, 0.08]) {
    a.boite(x - 0.015, x + 0.015, 0.03, 0.05, zDos - 0.13, zDos - 0.03, 'inox', TEINTES.inox, { r: 0.004 });
  }
}

/** L'aquarium sur son meuble : le bac, l'eau, le sable, les plantes. */
function aquarium(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const corps = c.teinte ?? TEINTES.noir;
  const hM = Math.min(0.75, H * 0.58);
  const yT = H - 0.06;
  a.boite(-W / 2, W / 2, 0, hM, -D / 2, D / 2, 'laque', corps, { r: 0.006, seg: 1 });
  a.boite(-W / 2 + 0.005, W / 2 - 0.005, hM, yT, -D / 2 + 0.005, D / 2 - 0.005, 'verre', TEINTES.verre);
  a.boite(-W / 2 + 0.015, W / 2 - 0.015, hM + 0.004, hM + 0.035, -D / 2 + 0.015, D / 2 - 0.015, 'pierre', '#D9C9A3');
  const sable = hM + 0.035;
  const eau = yT - 0.04;
  a.polygone([[-W / 2 + 0.006, eau, -D / 2 + 0.006], [W / 2 - 0.006, eau, -D / 2 + 0.006], [W / 2 - 0.006, eau, D / 2 - 0.006], [-W / 2 + 0.006, eau, D / 2 - 0.006]], [0, 1, 0], 'verre', TEINTES.verre);
  /*
    UN FOND PLANTÉ : des touffes de rubans qui ondulent vers la surface, plus hautes derrière,
    quatre galets, et des poissons. Des losanges suspendus entre deux eaux ne disaient rien.
  */
  const touffes = Math.max(4, Math.round(W / 0.13));
  for (let t = 0; t < touffes; t++) {
    const fond = t % 3 !== 1;
    const x = -W / 2 + 0.07 + ((W - 0.14) * (t + 0.2 + c.hasard() * 0.6)) / touffes;
    const z = fond ? D * (0.12 + c.hasard() * 0.18) : -D * (0.05 + c.hasard() * 0.15);
    const h = (eau - sable) * (fond ? 0.68 + c.hasard() * 0.24 : 0.28);
    for (let k = 0; k < 7; k++) {
      const v = k * 2.4 + t;
      const [l, e] = [h * (0.7 + 0.3 * c.hasard()), fond ? 0.16 : 0.4];
      const mi: V3 = [x + Math.cos(v) * l * e * 0.35, sable + l * 0.5, z + Math.sin(v) * 0.02];
      a.brin([x + Math.cos(v) * 0.008, sable - 0.004, z + Math.sin(v) * 0.008], [mi[0] - x, l * 0.55, mi[2] - z], [0.2, 0.5, -1], l * 0.62, 0.022, TEINTES.vert[t % 2 ? 2 : 0], [0.5, 0.85]);
      a.brin(mi, [Math.cos(v + 0.8) * e, 1, Math.sin(v) * 0.1], [0.2, 0.5, -1], l * 0.5, 0.02, TEINTES.vert[t % 2 ? 2 : 0], [0.85, 1.15]);
    }
  }
  for (const [u, v, r] of [[-0.3, -0.1, 0.05], [-0.2, -0.16, 0.032], [0.24, -0.08, 0.06], [0.33, -0.14, 0.03]]) a.tour([[r, sable - 0.006], [r * 0.92, sable + r * 0.4], [r * 0.5, sable + r * 0.72], [0, sable + r * 0.76]], u * W, v * D, 'pierre', tonDe('#D9C9A3', 0.55), { seg: 9, sx: 1.25 });
  // Les poissons : un corps en amande et sa queue, tournés d'un même côté.
  const nP = Math.max(4, Math.round(W / 0.16));
  for (let k = 0; k < nP; k++) {
    const [x, y, z] = [(c.hasard() - 0.5) * (W - 0.24), sable + (eau - sable) * (0.35 + 0.45 * ((k * 0.62) % 1)), -D * (0.1 + 0.2 * c.hasard())];
    const s = k % 4 === 3 ? -1 : 1;
    a.brin([x, y, z], [s, 0.06, 0], [0, 0.25, -1], 0.052, 0.022, TEINTES.livres[4], [0.9, 1.5], 'papier');
    a.brin([x - s * 0.018, y - 0.001, z], [s, 0, 0], [0, 0.25, -1], 0.024, 0.02, TEINTES.livres[4], [1.3, 0.9], 'papier');
  }
  a.boite(-W / 2, W / 2, yT, H, -D / 2, D / 2, 'laque', corps, { r: 0.006 });
}

/** Le poêle à bois : le corps de fonte, la vitre et son feu, le conduit. */
function poele(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const fonte = c.teinte ?? TEINTES.anthracite;
  const hC = Math.min(0.78, H * 0.68);
  // La porte avance de sept millimètres, la poignée de deux centimètres : tout tient dans la cote.
  const zF = -D / 2 + 0.03;
  const zP = zF - 0.007;
  a.boite(-W / 2 + 0.03, W / 2 - 0.03, 0, 0.08, zF + 0.03, D / 2 - 0.03, 'noir', TEINTES.noir);
  a.boite(-W / 2, W / 2, 0.08, hC, zF, D / 2, 'noir', fonte, { r: 0.025, seg: 2 });
  /*
    LA PORTE : une grande vitre, un cadre fin, une poignée droite, et le feu. Petite, noire et
    vide, elle faisait un four posé par terre.
  */
  const wx = (W / 2) * 0.74;
  const y0 = 0.08 + (hC - 0.08) * 0.3;
  const y1 = hC - 0.06;
  const b = 0.016;
  joint(a, -wx - 0.006, wx + 0.006, y0 - 0.006, y1 + 0.006, zF - 0.0006);
  a.boite(-wx, wx, y0, y1, zP, zF, 'noir', TEINTES.noir, { r: 0.004, sans: ['arriere'] });
  a.verreSombre(-wx + b, wx - b, y0 + b, y1 - b, zP - 0.0005, TEINTES.ecran);
  feu(a, 0, y0 + b + 0.03, zP - 0.0005, wx * 1.3, (y1 - y0) * 0.6);
  a.boite(wx - 0.011, wx - 0.003, (y0 + y1) / 2 - 0.1, (y0 + y1) / 2 + 0.1, -D / 2, -D / 2 + 0.014, 'noir', tonDe(fonte, 1.7), { r: 0.003 });
  // Le tiroir à cendres, sous la porte.
  joint(a, -wx, wx, 0.08 + (y0 - 0.08) * 0.3, 0.08 + (y0 - 0.08) * 0.3 + 0.004, zF - 0.0006);
  // Le dessus déborde, et le conduit y entre par sa bague.
  a.boite(-W / 2, W / 2, hC - 0.022, hC, zP - 0.004, D / 2, 'noir', tonDe(fonte, 0.86), { r: 0.008, sans: ['bas'] });
  a.tour([[0.075, hC], [0.075, hC + 0.02], [0.06, hC + 0.024]], 0, 0.04, 'noir', tonDe(fonte, 0.86), { seg: 18 });
  a.tube([0, hC - 0.01, 0.04], [0, H - 0.004, 0.04], 0.055, 0.055, 'noir', fonte, { seg: 18 });
}

/** Les lits superposés : quatre montants, deux couchages, la barrière, l'échelle. */
function litSuperpose(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const bois = TEINTES.chene;
  const p = 0.05;
  for (const gauche of [true, false]) {
    for (const tete of [true, false]) {
      a.boite(gauche ? -W / 2 : W / 2 - p, gauche ? -W / 2 + p : W / 2, 0, H, tete ? D / 2 - p : -D / 2, tete ? D / 2 : -D / 2 + p, 'bois', bois, {
        r: 0.008,
        seg: 1,
      });
    }
  }
  const yH = Math.min(1.12, H * 0.68);
  for (const y of [0.18, yH]) {
    a.boite(-W / 2 + p, W / 2 - p, y, y + 0.1, -D / 2 + p, D / 2 - p, 'bois', bois, { r: 0.006, seg: 1 });
    // Un matelas en retrait, la couette qui retombe, son revers, l'oreiller : un lit fait, pas un sandwich.
    a.boite(-W / 2 + p + 0.03, W / 2 - p - 0.03, y + 0.1, y + 0.24, -D / 2 + p + 0.03, D / 2 - p - 0.01, 'linge', TEINTES.linge, { r: 0.03, seg: 2, sans: ['bas'] });
    couette(a, W - 2 * p - 0.004, y + 0.112, y + 0.29, -D / 2 + p + 0.002, D / 2 - p - 0.5, 'tissu', c.teinte ?? TEINTES.sauge);
    a.boite(-W / 2 + p + 0.012, W / 2 - p - 0.012, y + 0.15, y + 0.283, D / 2 - p - 0.62, D / 2 - p - 0.44, 'linge', TEINTES.linge, { r: [0.03, 0.03, 0.02], seg: 2, sans: ['bas'] });
    a.coussin(-W / 2 + p + 0.09, W / 2 - p - 0.09, y + 0.22, y + 0.34, D / 2 - p - 0.42, D / 2 - p - 0.04, 'y', 'linge', TEINTES.linge, { pince: 0.06, n: 6, dos: true });
  }
  // La barrière du haut, côté pièce, sur la longueur que l'échelle laisse.
  const zE0 = -D / 2 + p + 0.06;
  const zE1 = zE0 + 0.4;
  a.boite(-W / 2, -W / 2 + 0.03, yH + 0.3, yH + 0.4, zE1 + 0.04, D / 2 - p, 'bois', bois, { r: 0.006 });
  a.boite(-W / 2, -W / 2 + 0.03, yH + 0.3, Math.min(H, yH + 0.4), -D / 2 + p, zE0 - 0.02, 'bois', bois, { r: 0.006 });
  // L'échelle : deux montants, des barreaux.
  for (const z of [zE0, zE1]) a.boite(-W / 2, -W / 2 + 0.03, 0, yH + 0.4, z - 0.02, z + 0.02, 'bois', bois, { r: 0.006 });
  for (let y = 0.3; y < yH + 0.2; y += 0.26) {
    a.tube([-W / 2 + 0.015, y, zE0 + 0.02], [-W / 2 + 0.015, y, zE1 - 0.02], 0.014, 0.014, 'bois', bois, { seg: 8, bouts: 'aucun' });
  }
}

/** Le portant : deux pieds, une barre, des vêtements sur leurs cintres. */
function portant(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const metal = c.teinte ?? TEINTES.noir;
  const xm = W / 2 - 0.02;
  for (const s of [-1, 1]) {
    a.boite(s * xm - 0.02, s * xm + 0.02, 0, 0.03, -D / 2, D / 2, 'noir', metal, { r: 0.008 });
    a.tube([s * xm, 0.03, 0], [s * xm, H - 0.012, 0], 0.012, 0.012, 'noir', metal, { seg: 10 });
  }
  a.tube([-xm, H - 0.03, 0], [xm, H - 0.03, 0], 0.012, 0.012, 'noir', metal, { seg: 10 });
  // La grille du bas, où l'on pose les chaussures : sans elle, deux perches et des chiffons.
  a.boite(-xm, xm, 0.1, 0.115, -D / 2 + 0.05, -D / 2 + 0.065, 'noir', metal, { sans: ['gauche', 'droite'] });
  a.boite(-xm, xm, 0.1, 0.115, D / 2 - 0.065, D / 2 - 0.05, 'noir', metal, { sans: ['gauche', 'droite'] });
  a.boite(-xm, xm, 0.113, 0.118, -D / 2 + 0.065, D / 2 - 0.065, 'noir', tonDe(metal, 1.5), { sans: ['gauche', 'droite', 'avant', 'arriere'] });
  const n = Math.max(4, Math.floor((2 * xm - 0.12) / 0.085));
  for (let k = 0; k < n; k++) {
    // Serrés par groupes, avec un jour entre deux : une penderie n'est pas un peigne.
    const x = -xm + 0.07 + (k * (2 * xm - 0.14)) / (n - 1) + (k > 0 && k < n - 1 ? (c.hasard() - 0.5) * 0.03 : 0);
    vetement(a, x, H - 0.018, -D / 2 + 0.01, D / 2 - 0.01, H * (k % 3 === 1 ? 0.6 : 0.4) + c.hasard() * 0.08, PENDERIE[k % PENDERIE.length], c.hasard);
  }
}

/** Le transat : un piétement de bois, une toile tendue qui remonte en dossier. */
function transat(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const toile = c.teinte ?? TEINTES.bleu;
  const bois = TEINTES.chene;
  const yS = Math.min(0.33, H * 0.38);
  const zPli = -D / 2 + D * 0.42;
  // L'assise, à plat, jusqu'au pli.
  a.boite(-W / 2 + 0.03, W / 2 - 0.03, yS - 0.03, yS, -D / 2 + 0.02, zPli, 'tissu', toile, { r: 0.008 });
  // Le dossier : la même toile, relevée jusqu'en haut.
  const dy = H - yS - 0.03;
  const dz = D / 2 - 0.08 - zPli;
  const L = Math.hypot(dy, dz);
  const angle = Math.atan2(dy, dz);
  a.avec(tourner('x', -angle, [0, yS, zPli]), () => {
    a.boite(-W / 2 + 0.03, W / 2 - 0.03, yS - 0.03, yS, zPli, zPli + L, 'tissu', toile, { r: 0.008 });
  });
  // Les longerons de bois, de chaque côté, sous la toile.
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.016);
    a.tube([x, yS - 0.015, -D / 2 + 0.016], [x, yS - 0.015, zPli], 0.014, 0.014, 'bois', bois, { seg: 8 });
    a.tube([x, yS - 0.015, zPli], [x, H - 0.02, D / 2 - 0.09], 0.014, 0.014, 'bois', bois, { seg: 8 });
    // Les pieds : devant, et la béquille du dossier.
    a.tube([x, 0.0, -D / 2 + 0.05], [x, yS - 0.03, -D / 2 + 0.05], 0.014, 0.014, 'bois', bois, { seg: 8 });
    // Incliné, son bout s'enfonce d'un rayon : on le pose un centimètre plus haut.
    a.tube([x, 0.01, D / 2 - 0.016], [x, (yS + H) * 0.5, (zPli + D / 2) * 0.5], 0.014, 0.014, 'bois', bois, { seg: 8 });
  }
}

/** La jardinière : un bac de bois, sa terre, des touffes qui montent. */
function jardiniere(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const hB = Math.min(0.35, H * 0.45);
  a.boite(-W / 2, W / 2, 0, hB, -D / 2, D / 2, 'bois', c.teinte ?? TEINTES.chene, { r: 0.01, seg: 1 });
  a.boite(-W / 2 + 0.025, W / 2 - 0.025, hB - 0.03, hB + 0.002, -D / 2 + 0.025, D / 2 - 0.025, 'terre', TEINTES.terreau);
  /*
    DES TOUFFES QUI SE TOUCHENT : une haie basse, deux plumets plus hauts. Cinq brindilles
    sur un mètre de terre nue faisaient une jardinière oubliée.
  */
  const touffes = Math.max(2, Math.round(W / 0.26));
  const pas = (W - 0.05) / touffes;
  for (let t = 0; t < touffes; t++) {
    const xc = -W / 2 + 0.025 + (t + 0.5) * pas;
    const haute = t % 2 === 0;
    const y1 = hB + (H - hB) * (haute ? 1 : 0.66);
    const rayon = Math.min(pas * 0.62, W / 2 - Math.abs(xc) - 0.004);
    couronne(a, c, { W, D, H }, { centre: [xc, (hB + y1) / 2 - 0.02, 0], rayons: [rayon, (y1 - hB) / 2 + 0.018, D / 2 - 0.012], feuilles: 88, long: 0.11, large: haute ? 0.2 : 0.42, couleur: haute ? TEINTES.vert[0] : TEINTES.vert[2], port: haute ? 1.6 : 0.5, bosses: 0.16, coeur: 0.7 });
  }
}

/** Le parasol : un pied lesté, un mât, une toile à huit pans. */
function parasol(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  a.tour([[0, 0], [0.24, 0, true], [0.24, 0.05], [0.06, 0.08], [0, 0.085]], 0, 0, 'noir', TEINTES.anthracite, { seg: 28 });
  a.tube([0, 0.08, 0], [0, H - 0.06, 0], 0.018, 0.018, 'bois', TEINTES.chene, { seg: 10 });
  /*
    LA TOILE EST TENDUE ENTRE HUIT BALEINES : elle se creuse d'une baleine à l'autre, retombe en
    lambrequin, et le soleil la traverse (`voile`). Un cône gris dessous faisait un toit.
  */
  const [sx, sz] = [W / 2 - 0.002, D / 2 - 0.002];
  const m = 32;
  const toile = c.teinte ?? TEINTES.linge;
  const rang = (q: number, y: number, creux: number, dessus: boolean) => Array.from({ length: m + 1 }, (_, k): { p: V3; n: V3 } => {
    const t = (k / m) * Math.PI * 2;
    const e = Math.abs(Math.sin(t * 4));
    const r = q * (1 - creux * 0.085 * e);
    const s = dessus ? 1 : -1;
    const u = Math.cos(t * 4) * Math.sin(t * 4) > 0 ? 1 : -1;
    return { p: [Math.cos(t) * sx * r, y - creux * 0.035 * e, Math.sin(t) * sz * r], n: [s * (Math.cos(t) * 0.42 + Math.sin(t) * u * 0.4 * creux), s, s * (Math.sin(t) * 0.42 - Math.cos(t) * u * 0.4 * creux)] };
  });
  const [yS, yB] = [H - 0.05, H - 0.4];
  for (const dessus of [true, false]) {
    const e = dessus ? 0 : 0.003;
    const rs = [rang(0.02, yS - e, 0, dessus), rang(0.5, yS + (yB - yS) * 0.46 - e, 0.5, dessus), rang(1, yB - e, 1, dessus)];
    for (let k = 0; k < 2; k++) a.bande(rs[k].map((q) => q.p), rs[k + 1].map((q) => q.p), rs[k].map((q) => q.n), rs[k + 1].map((q) => q.n), 'voile', toile, false, dessus ? [1, 1] : [[1.5, 1.6][k], [1.6, 1.75][k]]);
  }
  const bord = rang(1, yB, 1, true);
  const flanc = bord.map(({ p }): V3 => [p[0], 0, p[2]]);
  a.bande(bord.map((q) => q.p), bord.map(({ p }): V3 => [p[0], p[1] - 0.07, p[2]]), flanc, flanc, 'voile', toile, false, [0.94, 1]);
  const dos = flanc.map(([x, , z]): V3 => [-x, 0, -z]);
  a.bande(bord.map(({ p }): V3 => [p[0] * 0.997, p[1], p[2] * 0.997]), bord.map(({ p }): V3 => [p[0] * 0.997, p[1] - 0.07, p[2] * 0.997]), dos, dos, 'voile', toile, false, [1, 1]);
  for (let k = 0; k < 8; k++) {
    const t = (k / 8) * Math.PI * 2;
    const [cx, cz] = [Math.cos(t) * sx, Math.sin(t) * sz];
    a.tube([cx * 0.03, yS - 0.03, cz * 0.03], [cx * 0.985, yB - 0.008, cz * 0.985], 0.008, 0.006, 'bois', TEINTES.chene, { seg: 4, bouts: 'aucun' });
    a.tube([0, yB - 0.12, 0], [cx * 0.5, yS + (yB - yS) * 0.46 - 0.02, cz * 0.5], 0.006, 0.006, 'bois', TEINTES.chene, { seg: 4, bouts: 'aucun' });
  }
  a.tour([[0.034, yB - 0.15, true], [0.034, yB - 0.09, true], [0.018, yB - 0.09]], 0, 0, 'bois', TEINTES.chene, { seg: 10 });
  a.tour([[0, H - 0.06], [0.025, H - 0.05], [0.02, H - 0.006], [0, H - 0.002]], 0, 0, 'bois', TEINTES.chene, { seg: 12 });
}

/** Le barbecue : la cuve, le couvercle bombé, ses pieds et sa tablette. */
function barbecue(a: Atelier, { W, D, H }: Gabarit, c: Commande) {
  const fonte = c.teinte ?? TEINTES.noir;
  const xb0 = -W / 2 + Math.min(0.24, W * 0.28);
  for (const x of [xb0 + 0.03, W / 2 - 0.03]) {
    for (const z of [-D / 2 + 0.03, D / 2 - 0.03]) {
      a.tube([x, 0, z], [x, 0.62, z], 0.015, 0.015, 'noir', TEINTES.anthracite, { seg: 8 });
    }
  }
  a.boite(xb0 + 0.01, W / 2 - 0.01, 0.22, 0.24, -D / 2 + 0.02, D / 2 - 0.02, 'bois', TEINTES.chene);
  a.boite(xb0, W / 2, 0.6, 0.82, -D / 2 + 0.02, D / 2, 'noir', fonte, { r: 0.03, seg: 2 });
  a.boite(xb0, W / 2, 0.82, H, -D / 2 + 0.02, D / 2, 'noir', fonte, { r: [0.05, 0.08, 0.1], seg: 3 });
  // La poignée du couvercle, devant.
  const xm = (xb0 + W / 2) / 2;
  a.boite(xm - 0.12, xm + 0.12, 0.9, 0.925, -D / 2, -D / 2 + 0.02, 'inox', TEINTES.inox, { r: 0.008 });
  // La tablette latérale.
  a.boite(-W / 2, xb0, 0.76, 0.79, -D / 2 + 0.04, D / 2 - 0.04, 'bois', TEINTES.chene, { r: 0.004 });
}

export function fabriquer(categorie: string, g: Gabarit, c: Omit<Commande, 'categorie'>): ModeleLocal {
  const a = new Atelier();
  const cat = (categorie || '').toLowerCase();
  // Sur mesure : la forme que dit son nom, ou rien — et l'emprise décide.
  const m = (c.modele || '').toLowerCase().replace(/^sur-mesure:?/, '');
  const cmd: Commande = { ...c, categorie: cat, modele: m };
  const gab: Gabarit = { W: Math.max(0.02, g.W), D: Math.max(0.02, g.D), H: Math.max(0.005, g.H) };
  // L'équipement du logement se reconnaît à sa clé exacte (voir `modelesMaison3d`) : un meuble relevé n'en a pas.
  const maison = MODELES_DECO[m] ?? MODELES_MAISON[m] ?? MODELES_REGLABLES[m] ?? MODELES_ASSISES[m] ?? MODELES_TABLES[m] ?? MODELES_POSES[m] ?? MODELES_FINITIONS[m];
  if (maison) maison(a, gab, cmd);
  else if (cat === 'porte3d') porte3d(a, gab, cmd);
  else if (cat === 'fenetre3d') fenetre3d(a, gab, cmd);
  else if (m.startsWith('tapis') || cat.includes('tapis') || cat.includes('rug')) tapisBerbere(a, gab, cmd);
  else if (m.startsWith('portemanteau') || cat.includes('portemanteau')) portemanteau(a, gab, cmd);
  else if (m.startsWith('miroir') || cat.includes('miroir') || cat.includes('mirror')) miroir(a, gab, cmd);
  else if (m.startsWith('lampe') || m.startsWith('lampadaire') || cat.includes('lampe') || cat.includes('lamp')) lampe(a, gab, cmd);
  else if (m.startsWith('pouf') || cat.includes('pouf')) pouf(a, gab, cmd);
  else if (m.startsWith('cavevin')) caveVin(a, gab, cmd);
  else if (m.startsWith('colonnefour')) colonneFour(a, gab, cmd);
  else if (m.startsWith('coiffeuse')) coiffeuse(a, gab, cmd);
  else if (m.startsWith('radiateur') || m.startsWith('secheserviettes') || cat.includes('radiateur')) radiateur(a, gab, cmd);
  else if (m.startsWith('clim') || cat.includes('climatiseur')) climatiseur(a, gab, cmd);
  else if (m.startsWith('ecran')) ecranPc(a, gab);
  else if (m.startsWith('cumulus') || cat.includes('chauffeeau')) chauffeEau(a, gab, cmd);
  else if (m.startsWith('plantesuspendue')) planteSuspendue(a, gab, cmd);
  else if (m.startsWith('jardiniere')) jardiniere(a, gab, cmd);
  else if (m.startsWith('plante') || cat.includes('plant')) plante(a, gab, cmd);
  // La décoration et le dehors (voir « Pour plaire à chacun »).
  else if (cat.includes('cadre')) cadre(a, gab, cmd);
  else if (cat.includes('horloge')) horloge(a, gab, cmd);
  else if (cat.includes('vase')) vase(a, gab, cmd);
  else if (cat.includes('rideau')) rideaux(a, gab, cmd);
  else if (cat.includes('piano')) piano(a, gab, cmd);
  else if (cat.includes('aquarium')) aquarium(a, gab, cmd);
  else if (cat.includes('poele')) poele(a, gab, cmd);
  else if (cat.includes('portant')) portant(a, gab, cmd);
  else if (cat.includes('transat')) transat(a, gab, cmd);
  else if (cat.includes('parasol')) parasol(a, gab, cmd);
  else if (cat.includes('barbecue')) barbecue(a, gab, cmd);
  else if (cat.includes('bed')) lit(a, gab, cmd);
  else if (cat.includes('sofa') || cat.includes('couch')) canape(a, gab, cmd);
  else if (cat.includes('chair') || cat.includes('stool')) chaise(a, gab, cmd);
  else if (cat.includes('table') || cat.includes('desk')) table(a, gab, cmd);
  else if (cat.includes('television') || cat === 'tv') television(a, gab, cmd);
  else if (cat.includes('refrigerator') || cat.includes('fridge')) refrigerateur(a, gab, cmd);
  else if (cat.includes('stove') || cat.includes('oven') || cat.includes('cooktop')) cuisson(a, gab, cmd);
  else if (cat.includes('dishwasher') || cat.includes('washer') || cat.includes('dryer')) electromenager(a, gab, cmd);
  else if (cat.includes('sink')) evier(a, gab, cmd);
  else if (cat.includes('toilet')) wc(a, gab, cmd);
  else if (cat.includes('bathtub') || cat.includes('shower')) baignoire(a, gab, cmd);
  else if (cat.includes('stair')) escalier(a, gab);
  else if (cat.includes('fireplace')) cheminee(a, gab);
  else if (cat.includes('storage') || cat.includes('cabinet') || cat.includes('wardrobe') || cat.includes('shelf')) rangement(a, gab, cmd);
  else if (cat === 'caisson') caissonDePlafond(a, gab, cmd);
  else objet(a, gab, cmd);
  return a.finir();
}

// ------------------------------------------------------------ dans la scène

/** Un meuble à sa place : ce que la scène a décidé (voir `buildScene`). */
export interface PoseDeMeuble {
  id: string;
  category: string;
  modele?: string;
  width: number;
  depth: number;
  height: number;
  /** Centre de l'emprise, au sol. */
  cx: number;
  cz: number;
  /** Rotation autour de la verticale (radians), comme les faces. */
  yaw: number;
  /** Hauteur du dessous du meuble. */
  yb: number;
  /** Teinte relevée au scan, quand on la demande. */
  color?: string;
  /** Le dessus et les côtés relevés, chacun sa couleur. */
  couleurs?: { dessus?: string; cotes?: string };
  /** Les tissus accordés par une ambiance : coussins et plaids, oreillers. */
  accent?: string;
  second?: string;
  bois?: string;
  attributes?: string[];
  /** Le mur qui porte une porte en volume : un mur isolé ne garde que les siennes. */
  murId?: string;
}

/*
  LE CACHE DES MODÈLES GARDE CE QUI SERT — relevé « bug-3d » : au-delà de
  240 meubles, il ne gardait plus rien. Chaque scène redemande les meubles
  dans le même ordre ; un cache plus petit que le logement, qui jette le
  plus ANCIEN, jetait justement celui qu'on allait redemander, et tout se
  refabriquait à chaque fois. Il tient désormais 600 modèles, et un modèle
  resservi repasse en tête : ce qui part, c'est ce qu'aucune scène n'a
  redemandé depuis longtemps (l'ancienne forme d'un meuble retouché).
*/
/** Au-dessus, un meuble est posé en hauteur : il tient au mur, sans pieds (m). */
export const EN_HAUTEUR = 0.3;
/** Au-dessus, un écran est accroché au mur : aucun meuble ne le porte si haut (m). */
export const AU_MUR = 0.9;

const ATELIER_CACHE = new Map<string, ModeleLocal>();
export const CACHE_DES_MODELES = 600;

/** Le modèle d'un meuble posé — fabriqué une fois, gardé tant qu'il ne change pas. */
export function modeleDe(p: PoseDeMeuble): ModeleLocal {
  const cle = [
    p.id,
    p.category,
    p.modele ?? '',
    p.width.toFixed(3),
    p.depth.toFixed(3),
    p.height.toFixed(3),
    p.color ?? '',
    p.couleurs?.dessus ?? '',
    p.couleurs?.cotes ?? '',
    p.accent ?? '',
    p.second ?? '',
    p.bois ?? '',
    (p.attributes ?? []).join(','),
    p.yb >= EN_HAUTEUR ? 'suspendu' : '',
    p.yb >= AU_MUR ? 'au-mur' : '',
  ].join('|');
  const deja = ATELIER_CACHE.get(cle);
  if (deja) {
    ATELIER_CACHE.delete(cle);
    ATELIER_CACHE.set(cle, deja);
    return deja;
  }
  const modele = fabriquer(
    p.category,
    { W: p.width, D: p.depth, H: p.height },
    {
      modele: p.modele ?? '',
      teinte: p.color,
      dessus: p.couleurs?.dessus,
      cotes: p.couleurs?.cotes,
      accent: p.accent,
      second: p.second,
      bois: p.bois,
      attributs: precisionsDe(p.modele, p.attributes),
      hasard: graineDe(p.id || cle),
      suspendu: p.yb >= EN_HAUTEUR,
      auMur: p.yb >= AU_MUR,
    },
  );
  if (ATELIER_CACHE.size >= CACHE_DES_MODELES) {
    const premiere = ATELIER_CACHE.keys().next().value;
    if (premiere !== undefined) ATELIER_CACHE.delete(premiere);
  }
  ATELIER_CACHE.set(cle, modele);
  return modele;
}

/** Une couleur qu'aucun modèle n'emploie : si elle ressort, la teinte se voit. */
const TEINTE_TEMOIN = '#010203';

/**
 * LA COULEUR CHOISIE SE VERRAIT-ELLE ? « Décorer » en proposait au WC, à la
 * baignoire, à la télévision, dont le modèle garde la sienne : on touchait, et
 * rien ne changeait. La réponse se lit sur le modèle, jamais dans une liste à
 * tenir à jour — celui qui apprendra à se teinter retrouvera ses couleurs.
 */
export function laTeinteSeVoit(o: Pick<PoseDeMeuble, 'id' | 'category' | 'modele' | 'width' | 'depth' | 'height' | 'attributes'>): boolean {
  return modeleDe({ ...o, cx: 0, cz: 0, yaw: 0, yb: 0, color: TEINTE_TEMOIN }).groupes.some((g) => g.couleur === TEINTE_TEMOIN);
}

/** Ce que porte chaque couleur d'un modèle (m²), et sa part de jour : un ton est une teinte déjà là, plus sombre (voir `tonDe`). */
function surfacesParCouleur(m: ModeleLocal): Map<string, { aire: number; jour: number }> {
  const out = new Map<string, { aire: number; jour: number }>();
  for (const { couleur, mat, v, i } of m.groupes) {
    if (mat === 'ombre') continue;
    const s = out.get(couleur) ?? { aire: 0, jour: 0 };
    for (let k = 0; k < i.length; k += 3) {
      const [a, b, c] = [i[k] * PAR_SOMMET, i[k + 1] * PAR_SOMMET, i[k + 2] * PAR_SOMMET];
      const [ux, uy, uz, wx, wy, wz] = [v[b] - v[a], v[b + 1] - v[a + 1], v[b + 2] - v[a + 2], v[c] - v[a], v[c + 1] - v[a + 1], v[c + 2] - v[a + 2]];
      const aire = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2;
      s.aire += aire;
      s.jour += (aire * (v[a + 6] + v[b + 6] + v[c + 6])) / 3;
    }
    out.set(couleur, s);
  }
  return out;
}

/** La grille où l'on regarde un modèle : vingt-quatre cases de côté séparent une façade de ses flancs. */
const GRILLE = 24;
/**
 * CE QU'ON VOIT DE CHAQUE COULEUR, de face et d'un peu haut, comme on le regarde dans la
 * pièce, en cases. Peser toutes les surfaces donnait les flancs et le dedans : un réfrigérateur
 * aux portes d'inox se disait anthracite, une commode à façade blanche, en chêne (superviseur,
 * 02/01/2027). Sans rien allouer par triangle : « Décorer » le demande pour toute une pièce.
 */
function vuParCouleur(m: ModeleLocal): Map<string, number> {
  // Quarante degrés au-dessus : la façade d'abord, et le plateau d'une table.
  const [cos, sin] = [0.77, 0.64];
  const groupes = m.groupes.filter((g) => g.mat !== 'ombre');
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { v } of groupes) {
    for (let j = 0; j < v.length; j += PAR_SOMMET) {
      const y = v[j + 1] * cos + v[j + 2] * sin;
      if (v[j] < x0) x0 = v[j];
      if (v[j] > x1) x1 = v[j];
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  const k = GRILLE / Math.max(x1 - x0, y1 - y0, 1e-6);
  const loin = new Float32Array(GRILLE * GRILLE).fill(Infinity);
  const qui = new Int16Array(GRILLE * GRILLE).fill(-1);
  groupes.forEach(({ v, i }, g) => {
    for (let t = 0; t < i.length; t += 3) {
      const [a, b, c] = [i[t] * PAR_SOMMET, i[t + 1] * PAR_SOMMET, i[t + 2] * PAR_SOMMET];
      const ax = (v[a] - x0) * k, bx = (v[b] - x0) * k, cx = (v[c] - x0) * k;
      const xa = Math.ceil(Math.min(ax, bx, cx) - 0.5), xb = Math.min(GRILLE - 1, Math.floor(Math.max(ax, bx, cx) - 0.5));
      if (xa > xb) continue;
      const ay = (v[a + 1] * cos + v[a + 2] * sin - y0) * k, by = (v[b + 1] * cos + v[b + 2] * sin - y0) * k, cy = (v[c + 1] * cos + v[c + 2] * sin - y0) * k;
      const ya = Math.ceil(Math.min(ay, by, cy) - 0.5), yb = Math.min(GRILLE - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
      const det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (ya > yb || Math.abs(det) < 1e-9) continue;
      const az = v[a + 2] * cos - v[a + 1] * sin, bz = v[b + 2] * cos - v[b + 1] * sin, cz = v[c + 2] * cos - v[c + 1] * sin;
      for (let x = xa; x <= xb; x++) {
        for (let y = ya; y <= yb; y++) {
          const [dx, dy] = [x + 0.5 - ax, y + 0.5 - ay];
          const p = (dx * (cy - ay) - (cx - ax) * dy) / det;
          const q = ((bx - ax) * dy - dx * (by - ay)) / det;
          if (p < 0 || q < 0 || p + q > 1) continue;
          const z = az + p * (bz - az) + q * (cz - az);
          const n = x * GRILLE + y;
          if (z >= loin[n]) continue;
          loin[n] = z;
          qui[n] = g;
        }
      }
    }
  });
  const out = new Map<string, number>();
  for (const g of qui) if (g >= 0) out.set(groupes[g].couleur, (out.get(groupes[g].couleur) ?? 0) + 1);
  return out;
}

const ORIGINES = new WeakMap<ModeleLocal, string>();
/**
 * SA COULEUR À LUI : celle qu'une couleur choisie remplacerait. « D'origine » montrait
 * le même gris pour tous, un canapé bleu compris. Comme `laTeinteSeVoit`, elle se lit
 * sur le modèle : celle qui perd le plus de ce qu'on voit quand on le peint. `null` : il
 * ne se peint pas.
 */
export function couleurDOrigine(o: Parameters<typeof laTeinteSeVoit>[0]): string | null {
  // `color` : ce que le scan a lu, que l'appelant porte parfois ; ici, c'est le modèle seul.
  const pose = { ...o, color: undefined, cx: 0, cz: 0, yaw: 0, yb: 0 };
  const nu = modeleDe(pose);
  const deja = ORIGINES.get(nu);
  if (deja) return deja;
  const teint = modeleDe({ ...pose, color: TEINTE_TEMOIN });
  const [sien, peint] = [nu, teint].map(surfacesParCouleur);
  const [deFace, dePeint] = [nu, teint].map(vuParCouleur);
  let mieux: { hex: string; vu: number; part: number; jour: number } | null = null;
  for (const [hex, s] of sien) {
    const part = s.aire - (peint.get(hex)?.aire ?? 0);
    // La façade d'abord ; ce qui tient dans un liseré (le cadre d'une télé) se pèse en surface.
    const vu = (deFace.get(hex) ?? 0) - (dePeint.get(hex) ?? 0);
    if (part > 1e-4 && (!mieux || vu > mieux.vu || (vu === mieux.vu && part > mieux.part))) mieux = { hex, vu, part, jour: s.jour / s.aire };
  }
  if (!mieux || !peint.has(TEINTE_TEMOIN)) return null;
  // Le jour se multiplie en lumière ; un creux ordinaire ne change pas une couleur, un ton franc si.
  const k = mieux.jour < 0.8 ? Math.pow(mieux.jour, 1 / 2.2) : 1;
  const hex = `#${[1, 3, 5].map((j) => Math.round(parseInt(mieux!.hex.slice(j, j + 2), 16) * k).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  ORIGINES.set(nu, hex);
  return hex;
}

const composantesDe = (hex: string): [number, number, number] => {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return [0.8, 0.8, 0.8];
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
};

/**
 * LE BLANC QUI NE FAIT PLUS MAL AUX YEUX — relevé du patron : « les meubles
 * et portes blancs sont trop blancs et font mal aux yeux ; réduis le blanc ».
 *
 * Sous la lumière de la scène, un blanc pur — et les laques, céramiques et
 * linges, entre 94 et 97 % — sortait à l'écran en blanc brûlé : plus aucun
 * détail, un éclat qui fatigue l'œil. Les teintes très claires se tassent
 * vers un blanc cassé : au-delà de 76 % de clarté, la part qui dépasse est
 * réduite des deux tiers. Un blanc pur finit à 84 %, une laque à 82 % ; la
 * nuance se garde (les trois composantes baissent ensemble), et rien de plus
 * sombre ne bouge.
 */
export const SEUIL_DU_BLANC = 0.76;
export function adoucirLeBlanc([r, g, b]: [number, number, number]): [number, number, number] {
  const m = Math.max(r, g, b);
  if (m <= SEUIL_DU_BLANC) return [r, g, b];
  const k = (SEUIL_DU_BLANC + (m - SEUIL_DU_BLANC) / 3) / m;
  return [r * k, g * k, b * k];
}

/** Les meubles qui ne POSENT pas une ombre : ce qui est à plat, ou au mur. */
const SANS_OMBRE = /tapis|rug|vaisselle|miroir|mirror|rideau|porte3d|fenetre3d/i;

/**
 * UN MEUBLE EN ÉQUERRE (canapé d'angle, meuble de coin) ne couvre pas son rectangle : son
 * ombre bouchait le vide du « L » d'une grande tache noire. Rend les ailes qui avancent, d'un
 * bord à l'autre, et la profondeur où elles quittent le corps ; rien si le meuble est plein.
 */
function enEquerre(m: ModeleLocal, W: number, D: number): { ailes?: [number, number, number][] } {
  const bas = (faire: (x: number, z: number) => void) => m.groupes.forEach((g) => { for (let k = 0; k < g.v.length; k += PAR_SOMMET) if (g.v[k + 1] < 0.35) faire(g.v[k], g.v[k + 2]); });
  if (D < 0.9 || W < 0.9) return {};
  // Ce qui avance, à gauche et à droite du milieu : un « L » n'a qu'un bras, un « U » en a deux.
  const ailes: [number, number, number][] = [];
  const bras: [number, number][] = [];
  for (const { v, i } of m.groupes) for (let k = 0; k < i.length; k += 3) {
    const q = [i[k] * PAR_SOMMET, i[k + 1] * PAR_SOMMET, i[k + 2] * PAR_SOMMET];
    if (!q.every((j) => v[j + 1] < 0.35 && v[j + 2] < -D * 0.2)) continue;
    const [x0, x1] = [Math.min(...q.map((j) => v[j])), Math.max(...q.map((j) => v[j]))];
    const touche = bras.filter((t) => t[0] < x1 + 0.25 && t[1] > x0 - 0.25);
    for (const t of touche) bras.splice(bras.indexOf(t), 1);
    bras.push([Math.min(x0, ...touche.map((t) => t[0])), Math.max(x1, ...touche.map((t) => t[1]))]);
  }
  if (bras.length === 0 || bras.length > 2 || bras.some(([x0, x1]) => x1 - x0 > W * 0.72)) return {};
  let z = Infinity;
  bas((x, zz) => { if (bras.every(([x0, x1]) => x < x0 - 0.05 || x > x1 + 0.05)) z = Math.min(z, zz); });
  if (!(z > -D * 0.2 && z < D * 0.35)) return {};
  // Un bras au bord va jusqu'au bord : ses pieds sont en retrait, pas son ombre.
  for (const [x0, x1] of bras) ailes.push([x0 < 0.12 - W / 2 ? -W / 2 : x0, x1 > W / 2 - 0.12 ? W / 2 : x1, z]);
  return { ailes };
}

/**
 * LA VRAIE EMPRISE D'UN MEUBLE PLEIN : son pied, rond ou carré (un pot, un socle de lampe ne
 * couvrent pas leur caisse), et sa ligne quand il est courbe. L'ombre la suit.
 */
function empriseAuSol(m: ModeleLocal, W: number, D: number): { pied: [number, number, number, number]; rond?: boolean; ligne?: [number, number, number][] } {
  const pts: [number, number][] = [];
  for (const g of m.groupes) if (g.mat !== 'ombre') for (let k = 0; k < g.v.length; k += PAR_SOMMET) if (g.v[k + 1] < 0.24) pts.push([g.v[k], g.v[k + 2]]);
  if (pts.length === 0) return { pied: [-W / 2, W / 2, -D / 2, D / 2] };
  const bornes = (i: 0 | 1): [number, number] => pts.reduce((b, p): [number, number] => [Math.min(b[0], p[i]), Math.max(b[1], p[i])], [Infinity, -Infinity]);
  const [[x0, x1], [z0, z1]] = [bornes(0), bornes(1)];
  const pied: [number, number, number, number] = [x0, x1, z0, z1];
  const [l, p] = [x1 - x0, z1 - z0];
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  if (Math.abs(l - p) < 0.12 * l && pts.every(([x, z]) => Math.hypot((x - cx) / l, (z - cz) / p) < 0.53)) return { pied, rond: true };
  if (W < 1.5 || D > W * 0.7) return { pied };
  // Douze tranches : le devant et le dos de chacune.
  const n = 12;
  const tr = Array.from({ length: n }, (): [number, number] => [Infinity, -Infinity]);
  for (const [x, z] of pts) { const t = tr[Math.min(n - 1, Math.floor(((x - x0) / l) * n))]; t[0] = Math.min(t[0], z); t[1] = Math.max(t[1], z); }
  if (tr.some((t) => !(t[1] > t[0]))) return { pied };
  const fleche = Math.max(...tr.map((t) => t[0])) - z0;
  const marche = Math.max(...tr.slice(1).map((t, k) => Math.abs(t[0] - tr[k][0])));
  if (fleche < 0.1 || marche > fleche * 0.6) return { pied };
  return { pied, ligne: [1, 3, 5, 7, 9, 11].map((k): [number, number, number] => [x0 + (l * k) / n, Math.min(tr[k - 1][0], tr[k][0]), Math.max(tr[k - 1][1], tr[k][1])]) };
}

/** Ce qui touche le sol, et la force de l'ombre d'après le vide sous le meuble. */
function assiseDe(m: ModeleLocal, W: number, D: number): NonNullable<ModeleLocal['assise']> {
  if (m.assise) return m.assise;
  const appuis: (number[] | null)[] = [null, null, null, null];
  /*
    Le vide : la hauteur du dessous, relevée en douze points de l'emprise ; c'est la moitié la plus
    basse qui compte. Le plus bas des points suffisait : un gros pied, une traverse au ras du sol,
    et toute une table posait la tache noire d'un buffet.
  */
  let vide = Infinity;
  const sondes = [-0.36, -0.13, 0.13, 0.36].flatMap((a) => [-0.3, 0, 0.3].map((b) => [a * W, b * D]));
  const dessous = sondes.map(() => Infinity);
  for (const g of m.groupes) {
    for (let k = 0; k < g.v.length; k += PAR_SOMMET) {
      if (g.v[k + 1] > 0.012) continue;
      const [x, z] = [g.v[k], g.v[k + 2]];
      const q = (x > 0 ? 1 : 0) + (z > 0 ? 2 : 0);
      const b = (appuis[q] ??= [x, x, z, z]);
      b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], z);
    }
    for (let k = 0; k < g.i.length; k += 3) {
      const [a, b, c] = [g.i[k] * PAR_SOMMET, g.i[k + 1] * PAR_SOMMET, g.i[k + 2] * PAR_SOMMET];
      const [ax, az, bx, bz, cx, cz] = [g.v[a], g.v[a + 2], g.v[b], g.v[b + 2], g.v[c], g.v[c + 2]];
      // Une façade, une ceinture, un flanc : large, haut de dix centimètres au moins, et PLEIN. Un pied en croix est large aussi, mais ce n'est qu'une barre : il ne remplit pas sa boîte.
      const [ya, yb, yc] = [g.v[a + 1], g.v[b + 1], g.v[c + 1]];
      const bas = Math.min(ya, yb, yc);
      const haut = Math.max(ya, yb, yc) - bas;
      const [lx, lz] = [Math.max(ax, bx, cx) - Math.min(ax, bx, cx), Math.max(az, bz, cz) - Math.min(az, bz, cz)];
      if (haut > 0.1 && bas < vide && (lx > W * 0.4 || lz > D * 0.4)) {
        const [u, v] = [[bx - ax, yb - ya, bz - az], [cx - ax, yc - ya, cz - az]];
        const aire = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
        if (aire > 0.3 * haut * Math.hypot(lx, lz)) vide = bas;
      }
      const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(det) < 1e-9) continue;
      for (let q = 0; q < sondes.length; q++) {
        const [x, z] = sondes[q];
        const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det;
        const l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
        if (l1 >= 0 && l2 >= 0 && l1 + l2 <= 1) dessous[q] = Math.min(dessous[q], l1 * g.v[a + 1] + l2 * g.v[b + 1] + (1 - l1 - l2) * g.v[c + 1]);
      }
    }
  }
  vide = Math.min(vide, dessous.sort((p, q) => p - q)[sondes.length / 2 - 1]);
  return (m.assise = {
    ...enEquerre(m, W, D),
    force: Number.isFinite(vide) ? borne(1.2 - vide * 1.9, 0.2, 1) : 0.22,
    appuis: appuis.filter((b): b is number[] => !!b),
  });
}

type Joints = [number | null, number | null];
const SEUL: Joints = [null, null];
/** Une ombre franche, d'un seul tenant : un buffet, un meuble bas. */
const OMBRE_FRANCHE = 0.95;
const poseUneOmbre = (p: PoseDeMeuble) => p.yb < 0.05 && !SANS_OMBRE.test(`${p.category} ${p.modele ?? ''}`);

/**
 * DES MEUBLES CÔTE À CÔTE, UNE SEULE OMBRE. Chaque module d'une cuisine posait
 * la sienne, arrondie aux deux bouts : sous le plan de travail courait un
 * feston de taches, plus noires là où deux ombres se couvraient. Un bout qui
 * touche un voisin de même alignement se coupe droit, au milieu du joint.
 * Rend, à gauche puis à droite, où couper ; `null` : le bout est libre.
 */
function jonctions(p: PoseDeMeuble, poses: PoseDeMeuble[]): Joints {
  if (assiseDe(modeleDe(p), p.width, p.depth).force <= OMBRE_FRANCHE) return SEUL;
  const [c, s] = [Math.cos(p.yaw), Math.sin(p.yaw)];
  const joints: Joints = [null, null];
  for (const q of poses) {
    if (q === p || !(q.width > 0) || !(q.depth > 0) || !(q.height > 0) || Math.abs(q.yb - p.yb) > 0.02 || !poseUneOmbre(q)) continue;
    const [dx, dz] = [q.cx - p.cx, q.cz - p.cz];
    const x = dx * c + dz * s;
    const jeu = Math.abs(x) - (p.width + q.width) / 2;
    if (Math.abs(jeu) > 0.03) continue;
    // Les façades et les dos, alignés à huit centimètres près.
    if (Math.abs(dz * c - dx * s) + Math.abs(q.depth - p.depth) / 2 > 0.08 || Math.abs(Math.sin(q.yaw - p.yaw)) > 0.03) continue;
    if (assiseDe(modeleDe(q), q.width, q.depth).force > OMBRE_FRANCHE) joints[x < 0 ? 0 : 1] = (p.width + jeu) / 2;
  }
  return joints;
}

/**
 * L'OMBRE D'UN MEUBLE SUIT CE QUI LE PORTE. Un même disque sombre s'étalait
 * sous une table comme sous un buffet. Un meuble plein garde son ombre
 * franche ; un plateau haut n'en laisse qu'un voile, et chaque pied la
 * sienne, petite et nette. L'image d'ombre du natif ne change pas : on choisit
 * seulement où on la lit (`u` : 0,5 au cœur, 1 au bord, éteint).
 */
function ombreDe(m: ModeleLocal, W: number, D: number, [gauche, droite]: Joints = SEUL): GroupeLocal {
  const seul = gauche === null && droite === null;
  if (seul && m.ombre) return m.ombre;
  const { force, appuis, ailes } = assiseDe(m, W, D);
  const v: number[] = [];
  const i: number[] = [];
  const pose = (x: number, z: number, u: number, w: number) => {
    v.push(x, 0, z, 0, 1, 0, u, w);
    return v.length / PAR_SOMMET - 1;
  };
  const quad = (a: number, b: number, d: number, e: number) => i.push(a, d, b, a, e, d);
  const marge = Math.min(0.12, 0.06 + Math.min(W, D) * 0.06);
  const [ex, ez] = [W / 2 + marge, D / 2 + marge];
  /*
    UN BORD QUI FOND. Étirée d'un seul tenant, l'ombre était encore noire au ras du meuble et
    s'arrêtait dix centimètres plus loin : une tache dure sous un canapé bas. Elle est pleine
    sous le meuble, à moitié à son bord, et s'éteint sur quinze centimètres.
  */
  const [fond, rentre] = [Math.min(0.15, 0.07 + Math.min(W, D) * 0.1), Math.min(0.09, Math.min(W, D) * 0.2)];
  /*
    Où l'on lit le dégradé : 0 éteint, 0,125 déjà plein, 0,26 au cœur. Ce dernier, loin dedans, ne
    change rien à voir : il fait que chaque triangle traverse l'image, et c'est à cela que le jour
    de la visite reconnaît une ombre déjà peinte (`lireLOmbrePeinte`, RoomScanJour.m).
  */
  const COEUR = 0.26;
  const dedans = (demi: number) => Math.min((fond + rentre) * 2.08 - fond, demi * 0.9);
  const tri = (p: number, q: number, r: number) => {
    // Le sommet qui lit ailleurs passe au milieu (même raison).
    const w = (k: number) => v[k * PAR_SOMMET + 7];
    const tours = [[p, q, r], [q, r, p], [r, p, q]];
    i.push(...tours.reduce((m, t) => (Math.abs(w(t[0]) - w(t[1])) + Math.abs(w(t[1]) - w(t[2])) > Math.abs(w(m[0]) - w(m[1])) + Math.abs(w(m[1]) - w(m[2])) + 1e-9 ? t : m)));
  };
  const pan = (p: number, q: number, r: number, t: number) => { tri(p, r, q); tri(p, t, r); };
  const grille = (rangs: number[][]) => { for (let j = 1; j < rangs.length; j++) for (let k = 1; k < rangs[j].length; k++) pan(rangs[j - 1][k - 1], rangs[j - 1][k], rangs[j][k], rangs[j][k - 1]); };
  const bords = (x0: number, x1: number): [number, number][] => { const e = dedans((x1 - x0) / 2); return [[x0 - fond, 0], [x0 + e, COEUR], [x1 - e, 1 - COEUR], [x1 + fond, 1]]; };
  const carree = (xs: [number, number][], zs: [number, number][]) => grille(zs.map(([z, w]) => xs.map(([x, u]) => pose(x, z, u, w))));
  if (force > OMBRE_FRANCHE && seul) {
    if (ailes) {
      const coupe = ailes[0][2];
      carree(bords(-W / 2, W / 2), bords(coupe, D / 2));
      // L'aile s'éteint là où l'ombre du corps s'allume : bout à bout, ni jour ni tache.
      const plein = coupe - fond - 1.08 * (fond + rentre);
      for (const [x0, x1] of ailes) carree(bords(x0, x1), [[-D / 2 - fond, 0], [Math.min(-D / 2 + dedans(1), plein - 0.02), COEUR], [plein, 1 - COEUR], [coupe + rentre, 1]]);
    } else {
      const { pied: [x0, x1, z0, z1], rond, ligne } = empriseAuSol(m, W, D);
      if (rond) {
        const [cx, cz, rx, rz] = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2];
        const n = 14;
        const e = dedans(rx);
        const anneau = (d: number, w: number) => Array.from({ length: n }, (_, k) => { const t = (k / n) * Math.PI * 2; return pose(cx + Math.cos(t) * (rx + d), cz + Math.sin(t) * (rz + d), 0.5, w); });
        const [I, E] = [anneau(-e, COEUR), anneau(fond, 0)];
        const coeur = pose(cx, cz, 0.5, 1 - COEUR);
        for (let k = 0; k < n; k++) { const q = (k + 1) % n; tri(coeur, I[q], I[k]); pan(E[k], E[q], I[q], I[k]); }
      } else if (ligne) {
        const e = dedans((x1 - x0) / 2);
        const [g, d] = [ligne[0], ligne[5]];
        const bouts: [number, number, number, number][] = [[x0 - fond, g[1], g[2], 0], [x0 + e, g[1], g[2], COEUR], ...ligne.filter(([x]) => x > x0 + e + 0.03 && x < x1 - e - 0.03).map(([x, a, b]): [number, number, number, number] => [x, a, b, 0.5]), [x1 - e, d[1], d[2], 1 - COEUR], [x1 + fond, d[1], d[2], 1]];
        const rangs = bouts.map(([x, a, b, u]) => bords(a, b).map(([z, w]) => pose(x, z, u, w)));
        for (let k = 1; k < rangs.length; k++) for (let j = 1; j < 4; j++) pan(rangs[k - 1][j - 1], rangs[k][j - 1], rangs[k][j], rangs[k - 1][j]);
      } else carree(bords(x0, x1), bords(z0, z1));
    }
  } else if (force > OMBRE_FRANCHE) {
    // Du bout gauche au bout droit ; contre un voisin, le bout reste au cœur de l'image (u = 0,5) et s'arrête au joint.
    // Un bout libre s'arrondit sur la profondeur du meuble, pas sur sa largeur : étirée sous un meuble
    // long, l'ombre faisait un ventre au milieu, rien aux angles, et le meuble flottait.
    const arrondi = Math.min(ex, ez);
    const bouts: [number, number][] = gauche === null ? [[-ex, 0]] : [[-gauche, 0.5]];
    if (gauche === null && !(seul && ex - arrondi < 0.02)) bouts.push([-ex + arrondi, 0.5]);
    if (droite === null) {
      if (ex - arrondi >= 0.02 || gauche !== null) bouts.push([ex - arrondi, 0.5]);
      bouts.push([ex, 1]);
    } else bouts.push([droite, 0.5]);
    for (let k = 1; k < bouts.length; k++) {
      const [[xa, ua], [xb, ub]] = [bouts[k - 1], bouts[k]];
      if (xb - xa < 1e-6) continue;
      quad(pose(xa, -ez, ua, 0), pose(xb, -ez, ub, 0), pose(xb, ez, ub, 1), pose(xa, ez, ua, 1));
    }
  } else {
    // Le dégradé du natif vaut ((1 − d) / 0,25)^1,6 : on le remonte pour lire la force voulue.
    const u = 1 - (0.25 * Math.pow(force, 1 / 1.6)) / 2;
    /*
      Plus le meuble est haut, plus son ombre s'étale ; et ses angles s'arrondissent. Quatre coins
      vifs, éteints en biais, faisaient une étoile sous un lave-mains.
    */
    const etale = 0.14 * (1 - force);
    const n = 12;
    const anneau = (rx: number, rz: number, ou: number) => Array.from({ length: n }, (_, k) => {
      const t = ((k + 0.5) / n) * Math.PI * 2;
      const [x, z] = [Math.cos(t), Math.sin(t)];
      const r = (x ** 4 + z ** 4) ** -0.25;
      return pose(x * r * rx, z * r * rz, ou, 0.5);
    });
    const [I, E] = [anneau(W * 0.3, D * 0.3, u), anneau(ex + etale, ez + etale, 1)];
    const c0 = pose(0, 0, u, 0.5);
    for (let k = 0; k < n; k++) {
      const q = (k + 1) % n;
      i.push(c0, I[q], I[k]);
      quad(E[k], E[q], I[q], I[k]);
    }
    // Sous chaque pied : quatre triangles, sombres au centre, éteints au bord.
    const b = 0.03;
    for (const [x0, x1, z0, z1] of appuis) {
      const e = [[x0 - b, z0 - b], [x1 + b, z0 - b], [x1 + b, z1 + b], [x0 - b, z1 + b]].map(([x, z]) => pose(x, z, 1, 0.5));
      const c = pose((x0 + x1) / 2, (z0 + z1) / 2, 1 - 0.25 * 0.42, 0.5);
      for (let q = 0; q < 4; q++) i.push(c, e[(q + 1) % 4], e[q]);
    }
  }
  const ombre: GroupeLocal = { mat: 'noir', couleur: '#000000', v, i };
  if (seul) m.ombre = ombre;
  return ombre;
}

/**
 * LE BAS D'UN MEUBLE EST PLUS SOMBRE QUE SON HAUT — images de référence du
 * patron : ce qui fait qu'un meuble y pèse sur le sol, c'est que le jour
 * faiblit vers le bas de ses flancs et sous ses plateaux. Cela part dans le
 * jour du sommet (voir `Atelier.creux`) : pas un triangle, pas une lampe.
 */
export function jourDuBas(y: number, ny: number): number {
  if (ny > 0.5) return 1;
  if (ny < -0.5) return 0.7;
  return 0.78 + 0.22 * Math.min(1, Math.max(0, y) / 0.5);
}

/** Le fil d'un bois debout, dans l'envoi : hors des angles, qui vont de 0 à π. */
export const FIL_DEBOUT = 9;
/**
 * OÙ COURT LE FIL, UNE FOIS LE MEUBLE POSÉ : l'angle au sol de la planche
 * (0 à π, un fil n'a pas de sens), ou `FIL_DEBOUT`. Le natif en tire les
 * coordonnées de son image de bois.
 */
export function sensDuFil(yaw: number, axe: number): number {
  if (axe === 1) return FIL_DEBOUT;
  const t = (yaw + (axe === 2 ? Math.PI / 2 : 0)) % Math.PI;
  return t < 0 ? t + Math.PI : t;
}

const estUnTapis = (p: PoseDeMeuble) => /tapis|rug/i.test(`${p.category} ${p.modele ?? ''}`);
/** L'épaisseur d'un tapis (m) — voir `tapis`. */
const EPAISSEUR_TAPIS = 0.015;

/** Deux emprises posées de biais se touchent-elles, vues de dessus ? */
function seTouchent(a: PoseDeMeuble, b: PoseDeMeuble): boolean {
  const dx = b.cx - a.cx;
  const dz = b.cz - a.cz;
  const axes = [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2];
  return axes.every((t) => {
    const demi = (p: PoseDeMeuble) =>
      (p.width / 2) * Math.abs(Math.cos(p.yaw - t)) + (p.depth / 2) * Math.abs(Math.sin(p.yaw - t));
    return Math.abs(dx * Math.cos(t) + dz * Math.sin(t)) < demi(a) + demi(b);
  });
}

/**
 * L'OMBRE SE POSE SUR LE TAPIS, PAS DESSOUS. Elle est à trois millimètres du
 * sol, le tapis en fait quinze : sous une table basse ou un canapé, là où
 * l'on regarde le plus, l'ombre disparaissait et le meuble flottait.
 */
function hauteurDeLOmbre(p: PoseDeMeuble, tapisPoses: PoseDeMeuble[]): number {
  let y = p.yb;
  for (const t of tapisPoses) {
    const dessus = t.yb + Math.min(t.height, EPAISSEUR_TAPIS);
    if (dessus > y && dessus - p.yb < 0.05 && seTouchent(p, t)) y = dessus;
  }
  return y + 0.003;
}

/**
 * TOUS LES MEUBLES DE LA SCÈNE, POUR LA CARTE GRAPHIQUE.
 *
 * Chaque groupe (une matière, une teinte) part en un bloc :
 *   [code, r, g, b, rugosité, métal, nSommets, nIndices]
 *   puis nSommets × (x, y, z, nx, ny, nz, u, v), puis les indices.
 * Les mêmes matières de tous les meubles sont réunies : un appel de dessin
 * par matière, quel que soit le nombre de meubles.
 *
 * Sous chaque meuble posé au sol, un VOILE D'OMBRE (code 9), un peu plus
 * grand que l'emprise, que le natif dégrade du centre vers le bord (`ombreDe`).
 * C'est ce qui fait qu'un meuble POSE au lieu de flotter.
 */
export const maillageDesMeubles = (...args: Parameters<typeof meublesParEtapes>): number[] => dunTrait(meublesParEtapes(...args));

/** Le même envoi, en rendant la main entre deux meubles : c'est leur première fabrication qui coûte. */
export function* meublesParEtapes(
  poses: PoseDeMeuble[],
  /**
   * Des groupes DÉJÀ POSÉS dans la scène — l'appareillage, fabriqué à part
   * (voir `appareils3d`). Ils rejoignent les groupes de même matière : une
   * prise blanche et une table laquée partent dans le même appel de dessin.
   */
  dejaPoses: GroupeLocal[] = [],
  /** La visite donne aux menuiseries blanches la lumière des murs (voir `CODE_MENUISERIE`). */
  visite = false,
  /** Des meubles qui portent ceux-ci sans se dessiner ici : l'ombre d'un objet tenu à part (voir `useObjetsTenus`). */
  porteurs: readonly PoseDeMeuble[] = [],
): ParEtapes<number[]> {
  /*
    ON COMPTE, PUIS ON ÉCRIT UNE FOIS. Chaque nombre était poussé dans un
    tableau de groupe, puis recopié dans l'envoi : un demi-million de nombres
    écrits deux fois, à chaque meuble déplacé. Les tailles se connaissent
    d'avance ; l'envoi se remplit d'un trait, trois fois plus vite.
  */
  interface Groupe {
    code: number;
    rgb: [number, number, number];
    rug: number;
    met: number;
    nV: number;
    nI: number;
    /** Un maillage et sa pose (`y` : sa hauteur) ; sans pose, il est déjà à sa place. */
    parts: { gl: GroupeLocal; p?: PoseDeMeuble; y: number }[];
  }
  const groupes = new Map<string, Groupe>();
  const groupe = (cle: string, code: number, couleur: string, rug: number, met: number) => {
    let g = groupes.get(cle);
    if (!g) {
      const rgb = composantesDe(couleur);
      // Ce qui éclaire garde sa clarté : c'est la lampe qui la règle (voir `luminaires3d`).
      g = { code, rgb: code === CODE_MENUISERIE || code % 100 === RENDU.lumiere.code ? rgb : adoucirLeBlanc(rgb), rug, met, nV: 0, nI: 0, parts: [] };
      groupes.set(cle, g);
    }
    return g;
  };
  const tapisPoses = poses.filter((p) => estUnTapis(p) && p.width > 0 && p.depth > 0);
  for (const [rang, p] of poses.entries()) {
    yield;
    if (!(p.width > 0) || !(p.depth > 0) || !(p.height > 0)) continue;
    const modele = modeleDe(p);
    for (const gl of modele.groupes) {
      const r = RENDU[gl.mat];
      const blanche = visite && EST_LISSE[gl.mat] && Math.max(...composantesDe(gl.couleur)) > (EST_MENUISERIE.test(p.category) ? SEUIL_DU_BLANC : CLAIR);
      // Un miroir montre SA pièce (voir `laVraiePiece`, Swift) : chacun son groupe dans la visite.
      // L'ombre qu'un modèle porte en lui (sous une vasque posée) part avec les autres.
      const g = groupe(gl.mat === 'ombre' ? 'ombre' : `${blanche ? 'menuiserie|' : ''}${gl.mat}|${gl.couleur}${visite && gl.mat === 'miroir' ? `|${rang}` : ''}`, blanche ? CODE_MENUISERIE : r.code, gl.couleur, r.rugosite, r.metal);
      g.parts.push({ gl, p, y: p.yb });
      g.nV += gl.v.length;
      g.nI += gl.i.length;
    }
    // L'ombre de contact.
    if (poseUneOmbre(p)) {
      const g = groupe('ombre', CODE_OMBRE, '#000000', 1, 0);
      const gl = ombreDe(modele, p.width, p.depth, jonctions(p, poses));
      g.parts.push({ gl, p, y: hauteurDeLOmbre(p, tapisPoses) });
      g.nV += gl.v.length;
      g.nI += gl.i.length;
    } else {
      // Posé sur un meuble : la sienne est au plateau.
      const posee = ombreSurUnMeuble(p, porteurs.length > 0 ? [...poses, ...porteurs] : poses, modeleDe, (q) => assiseDe(modeleDe(q), q.width, q.depth).appuis);
      if (posee) {
        const g = groupe('ombre', CODE_OMBRE, '#000000', 1, 0);
        g.parts.push({ gl: posee.gl, p, y: posee.y });
        g.nV += posee.gl.v.length;
        g.nI += posee.gl.i.length;
      }
    }
  }
  for (const gl of dejaPoses) {
    if (gl.i.length === 0) continue;
    const r = RENDU[gl.mat];
    const lampe = gl.lampe !== undefined && gl.lampe >= 0 ? gl.lampe : null;
    // Une matière « pleine » de l'appareillage prend le code de l'appareil ;
    // le verre, la lumière et la feuille gardent le leur.
    const code = r.code === 0 ? CODE_APPAREIL : r.code;
    const g = groupe(
      r.code === CODE_OMBRE ? 'ombre' : lampe === null ? `app|${gl.mat}|${gl.couleur}` : `${gl.mat}|${gl.couleur}|L${lampe}`,
      lampe === null ? code : code + 100 * (lampe + 1),
      gl.couleur,
      r.rugosite,
      r.metal,
    );
    g.parts.push({ gl, y: 0 });
    g.nV += gl.v.length;
    g.nI += gl.i.length;
  }
  // L'ombre d'abord : elle se pose sur le sol, sous tout le reste.
  const ordre = [...groupes.values()].sort((a, b) => (a.code === CODE_OMBRE ? -1 : b.code === CODE_OMBRE ? 1 : 0));
  const out = new Array<number>(ordre.reduce((n, g) => n + ENTETE_GROUPE + g.nV + g.nI, 0));
  let k = 0;
  for (const g of ordre) {
    yield;
    out[k++] = g.code;
    out[k++] = g.rgb[0];
    out[k++] = g.rgb[1];
    out[k++] = g.rgb[2];
    out[k++] = g.rug;
    out[k++] = g.met;
    out[k++] = g.nV / PAR_SOMMET;
    out[k++] = g.nI;
    // Les sommets, puis les indices : deux curseurs avancent ensemble.
    let q = k + g.nV;
    let base = 0;
    for (const { gl, p, y } of g.parts) {
      const v = gl.v;
      if (p) {
        const c = Math.cos(p.yaw);
        const s = Math.sin(p.yaw);
        const bois = gl.mat === 'bois';
        const ombree = (g.code < 3 || (g.code === CODE_MENUISERIE && !EST_MENUISERIE.test(p.category))) && p.yb < EN_HAUTEUR && !SANS_OMBRE.test(`${p.category} ${p.modele ?? ''}`);
        for (let j = 0; j < v.length; j += PAR_SOMMET) {
          const x = v[j];
          const z = v[j + 2];
          const nx = v[j + 3];
          const nz = v[j + 5];
          out[k++] = p.cx + x * c - z * s;
          out[k++] = y + v[j + 1];
          out[k++] = p.cz + x * s + z * c;
          out[k++] = nx * c - nz * s;
          out[k++] = v[j + 4];
          out[k++] = nx * s + nz * c;
          out[k++] = ombree ? v[j + 6] * jourDuBas(v[j + 1], v[j + 4]) : v[j + 6];
          out[k++] = bois ? sensDuFil(p.yaw, v[j + 7]) : v[j + 7];
        }
      } else {
        for (let j = 0; j < v.length; j++) out[k++] = v[j];
      }
      const idx = gl.i;
      for (let j = 0; j < idx.length; j++) out[q++] = base + idx[j];
      base += v.length / PAR_SOMMET;
    }
    k = q;
  }
  return out;
}
