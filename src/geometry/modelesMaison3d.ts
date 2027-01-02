/**
 * TOUT L'ÉQUIPEMENT D'UN LOGEMENT — la suite des modèles de `modeles3d`.
 *
 * Demande du patron : « Mets un agent sur tout l'équipement normal d'un
 * appartement/maison. Ajoute des meubles aussi dans ce sens pour combler un
 * max de demandes. »
 *
 * Mêmes règles que là-bas : chaque pièce à sa vraie épaisseur, tout tient dans
 * la caisse W × D × H et la remplit, l'avant en z = −D/2, le mur en +D/2, un
 * millimètre au moins entre deux faces du même plan.
 *
 * ON EST APPELÉ PAR LA CLÉ EXACTE DU CATALOGUE (`MODELES_MAISON`), jamais par
 * la catégorie : un meuble relevé au scan n'a pas de clé, et garde donc
 * exactement le dessin qu'il avait.
 *
 * Ce fichier et `modeles3d` se citent l'un l'autre : rien ici ne lit
 * `modeles3d` au chargement, seulement quand un modèle se fabrique.
 */
import { housseDe } from './formes3d';
import { tonDe } from './teintes';
import { couronne } from './feuillages3d';
import { feu } from './flammes3d';
import { couvreLit } from './linges3d';
import {
  Atelier,
  ENCRE,
  SAILLIE_BOUTON,
  SAILLIE_POIGNEE,
  TEINTES,
  baignoire,
  bonde,
  bouton,
  caisseEncadree,
  canape,
  composer,
  coinsDeCuve,
  cuisineBas,
  deplacer,
  electromenager,
  evierDeCuisine,
  joint,
  livres,
  matiereDeFacade,
  meubleHaut,
  pieds,
  poignee,
  refrigerateur,
  portes,
  mitigeurDeBain,
  robinet,
  semerDesFeuilles,
  table,
  tiroirs,
  tourner,
  tuyau,
  couette,
  type Commande,
  type Gabarit,
  type Matiere,
} from './modeles3d';

type V3 = [number, number, number];
type Fabrique = (a: Atelier, g: Gabarit, c: Commande) => void;

const PLASTIQUE = '#E4E6E8';
const CORDE = '#CDB894';
const CARTON = CORDE;
/*
  LES TOUCHES DE COULEUR — les mêmes partout. Une teinte à soi, c'est un lot de
  dessin de plus dans la scène : une boule, un outil, un bouchon la partagent.
*/
const ROUGE = '#B4483C';
const JAUNE = '#E0B95A';
const VERT = '#4E8A5C';
const EAU = '#A9D3DD';

// ---------------------------------------------------------------- outils

/**
 * UNE PLANCHE DÉCOUPÉE : un contour convexe (x, z), tiré de y0 à y1. `rond` :
 * le flanc est lissé, comme un chant courbe.
 */
export function decoupe(a: Atelier, pts: [number, number][], y0: number, y1: number, mat: Matiere, couleur: string, o: { rond?: boolean; bas?: boolean; haut?: boolean } = {}) {
  const [cx, cz] = [0, 1].map((k) => pts.reduce((s, p) => s + p[k], 0) / pts.length);
  const n = pts.length;
  const face = (i: number): [number, number] => {
    const [p, q] = [pts[i], pts[(i + 1) % n]];
    let [x, z] = [q[1] - p[1], p[0] - q[0]];
    if (x * (p[0] - cx) + z * (p[1] - cz) < 0) [x, z] = [-x, -z];
    const l = Math.hypot(x, z) || 1;
    return [x / l, z / l];
  };
  for (let i = 0; i < n; i++) {
    const [p, q] = [pts[i], pts[(i + 1) % n]];
    const f = face(i);
    const lisse = (g: [number, number]): V3 => (o.rond && f[0] * g[0] + f[1] * g[1] > 0.7 ? [f[0] + g[0], 0, f[1] + g[1]] : [f[0], 0, f[1]]);
    const na = lisse(face((i + n - 1) % n));
    const nb = lisse(face((i + 1) % n));
    a.bande([[p[0], y0, p[1]], [q[0], y0, q[1]]], [[p[0], y1, p[1]], [q[0], y1, q[1]]], [na, nb], [na, nb], mat, couleur, false);
  }
  if (o.haut !== false) a.polygone(pts.map((p): V3 => [p[0], y1, p[1]]), [0, 1, 0], mat, couleur);
  if (o.bas) a.polygone(pts.map((p): V3 => [p[0], y0, p[1]]), [0, -1, 0], mat, couleur);
}

/** Les points d'un arc, du centre donné (x, z). */
export const arc = (cx: number, cz: number, rx: number, rz: number, t0: number, t1: number, n: number): [number, number][] =>
  Array.from({ length: n + 1 }, (_, k): [number, number] => {
    const t = t0 + ((t1 - t0) * k) / n;
    return [cx + rx * Math.cos(t), cz + rz * Math.sin(t)];
  });

/** Une roue debout, son axe le long de `axe` : un pneu creux, tourné puis dressé. */
function roue(a: Atelier, x: number, y: number, z: number, R: number, ep: number, axe: 'x' | 'z', o: { jante?: string; rayons?: number; plein?: boolean; seg?: number; pneu?: string } = {}) {
  const seg = o.seg ?? 24;
  const pneu = o.pneu ?? TEINTES.noir;
  const dresse = axe === 'z' ? tourner('x', Math.PI / 2) : tourner('z', Math.PI / 2);
  a.avec(composer(deplacer(x, y, z), dresse), () => {
    const e = ep / 2;
    if (o.plein) {
      a.tour([[0, -e], [R - 0.01, -e, true], [R, -e * 0.6], [R, e * 0.6], [R - 0.01, e, true], [0, e]], 0, 0, 'noir', pneu, { seg });
      return;
    }
    const r = R - Math.max(0.022, ep * 0.8);
    a.tour([[r, -e, true], [R - 0.004, -e], [R, 0], [R - 0.004, e], [r, e, true], [r, -e, true]], 0, 0, 'noir', pneu, { seg });
    for (let k = 0; k < (o.rayons ?? 0); k++) {
      const t = (k / (o.rayons ?? 1)) * Math.PI * 2;
      a.tube([0, 0, 0], [Math.cos(t) * r, 0, Math.sin(t) * r], 0.003, 0.003, 'inox', o.jante ?? TEINTES.inox, { seg: 3, bouts: 'aucun' });
    }
    a.tube([0, -e * 1.2, 0], [0, e * 1.2, 0], 0.02, 0.02, 'inox', o.jante ?? TEINTES.inox, { seg: 8 });
  });
}

/** Une roulette : sa chape et sa petite roue. */
export function roulette(a: Atelier, x: number, z: number, h = 0.07) {
  const r = h * 0.42;
  a.tube([x - 0.012, r, z], [x + 0.012, r, z], r, r, 'noir', TEINTES.noir, { seg: 10 });
  a.boite(x - 0.016, x + 0.016, r * 1.4, h, z - 0.012, z + 0.012, 'inox', TEINTES.inox, { sans: ['haut'] });
}

/** Un pot, un verre, une boule : ce qu'on pose sur une tablette. */
export const pot = (a: Atelier, x: number, y: number, z: number, r: number, h: number, mat: Matiere, couleur: string) =>
  a.tour([[0, y], [r * 0.85, y, true], [r, y + h, true], [0, y + h]], x, z, mat, couleur, { seg: 12 });
export const boule = (a: Atelier, x: number, y: number, z: number, r: number, mat: Matiere, couleur: string, seg = 12) =>
  a.tour([[0, y - r], [r * 0.7, y - r * 0.7], [r, y], [r * 0.7, y + r * 0.7], [0, y + r]], x, z, mat, couleur, { seg });

/** Un matelas de cinq centimètres de galbe, fait au carré, son oreiller au fond. */
function couchage(a: Atelier, x0: number, x1: number, y: number, z0: number, z1: number, drap: string, o: { ep?: number; oreiller?: 'z' | 'x' } = {}) {
  const ep = o.ep ?? 0.14;
  const enX = o.oreiller === 'x';
  // Sous une couette qui plisse, le matelas se tient en retrait : au même nu, ses flancs perçaient les creux.
  const e = 0.034;
  a.boite(x0 + e, x1 - e, y, y + ep, z0 + e, z1, 'linge', TEINTES.linge, { r: 0.035, seg: 2, sans: ['bas'] });
  if (enX) {
    // Le même lit fait, couché dans l'autre sens : la tête à gauche.
    const [L, P, zc] = [x1 - x0, z1 - z0, (z0 + z1) / 2];
    a.avec(composer(deplacer((x0 + x1) / 2, 0, zc), tourner('y', -Math.PI / 2)), () => {
      couette(a, P + 0.012, y + ep * 0.12, y + ep + 0.05, -L / 2, L / 2 - 0.5, 'tissu', drap);
      a.boite(-P / 2 - 0.006, P / 2 + 0.006, y + ep * 0.5, y + ep + 0.058, L / 2 - 0.62, L / 2 - 0.46, 'linge', TEINTES.linge, { r: 0.022, seg: 2, sans: ['bas'] });
    });
  }
  else {
    // La couette des grands lits : elle gonfle et retombe en plis ; son revers de drap, sous l'oreiller.
    const zc = z1 - (z1 - z0) * 0.3;
    a.avec(deplacer((x0 + x1) / 2, 0, 0), () => couette(a, x1 - x0 + 0.012, y + ep * 0.12, y + ep + 0.05, z0 - 0.006, zc, 'tissu', drap));
    a.boite(x0 - 0.008, x1 + 0.008, y + ep * 0.5, y + ep + 0.06, zc - 0.16, zc + 0.012, 'linge', TEINTES.linge, { r: 0.022, seg: 2, sans: ['bas'] });
  }
  const p = 0.07;
  if (enX) a.coussin(x0 + 0.04, x0 + 0.38, y + ep - 0.02, y + ep + 0.1, z0 + p, z1 - p, 'y', 'linge', TEINTES.linge, { pince: 0.06, n: 6, dos: true });
  else a.coussin(x0 + p, x1 - p, y + ep - 0.02, y + ep + 0.1, z1 - 0.38, z1 - 0.04, 'y', 'linge', TEINTES.linge, { pince: 0.06, n: 6, dos: true });
}

/** Quatre montants carrés aux coins, du sol à `h`. */
export function montants(a: Atelier, W: number, D: number, h: number, e: number, mat: Matiere, couleur: string, y0 = 0) {
  for (const x of [-W / 2, W / 2 - e]) for (const z of [-D / 2, D / 2 - e]) a.boite(x, x + e, y0, h, z, z + e, mat, couleur, { r: 0.005 });
}

/** Les bois et laques d'un meuble de cuisine : chêne d'origine, laque dès qu'on choisit une couleur. */
const facade = (c: Commande): [Matiere, string] => [c.teinte ? matiereDeFacade(c) : 'bois', c.teinte ?? TEINTES.chene];

// --------------------------------------------------------------- la chambre

/** L'ARMOIRE COULISSANTE : deux grands panneaux dans leurs rails, l'un en miroir. */
const armoireCoulissante: Fabrique = (a, { W, D, H }, c) => {
  const [mat, corps] = facade(c);
  const zF = -D / 2;
  a.boite(-W / 2, W / 2, 0, H, zF + 0.055, D / 2, mat, corps, { r: 0.003, sans: ['bas'] });
  const j = 0.022;
  for (const x of [-W / 2, W / 2 - j]) a.boite(x, x + j, 0, H, zF, zF + 0.056, mat, corps, { r: 0.003, sans: ['arriere'] });
  // Le bandeau qui cache le rail du haut ; en bas, le rail d'aluminium et ses deux gorges.
  a.boite(-W / 2 + j, W / 2 - j, H - 0.07, H, zF, zF + 0.056, mat, corps, { sans: ['arriere'] });
  const alu = TEINTES.inoxBrosse;
  a.boite(-W / 2 + j, W / 2 - j, 0, 0.04, zF + 0.002, zF + 0.056, 'inox', alu, { sans: ['arriere', 'bas'] });
  for (const z of [zF + 0.0035, zF + 0.0275]) a.dansLOmbre(0.18, () => a.polygone([[-W / 2 + j, 0.0405, z], [W / 2 - j, 0.0405, z], [W / 2 - j, 0.0405, z + 0.018], [-W / 2 + j, 0.0405, z + 0.018]], [0, 1, 0], 'inox', alu));
  const [y0, y1, m] = [0.046, H - 0.074, 0.034];
  const laque = c.teinte ?? TEINTES.laque;
  /*
    DEUX PLANS, ET CELA SE VOIT : le panneau de derrière reçoit l'ombre du bandeau et
    celle du vantail qui passe devant lui. Un profilé d'aluminium les borde, plus
    large là où l'on tire ; deux traverses fines partagent la laque, comme on les vend.
  */
  for (const [x0, x1, z, glace] of [[-W / 2 + j, m, zF + 0.03, false], [-m, W / 2 - j, zF + 0.006, true]] as [number, number, number, boolean][]) {
    const [p0, p1, q0, q1] = [x0 + m, x1 - m, y0 + 0.03, y1 - 0.03];
    a.boite(x0, x1, y0, y1, z, z + 0.022, 'inox', alu, { r: 0.004, sans: ['arriere', 'avant'] });
    const rect = (e: number, f: number, zz: number): V3[] => [[x0 + e, y0 + f, zz], [x1 - e, y0 + f, zz], [x1 - e, y1 - f, zz], [x0 + e, y1 - f, zz]];
    const av = [0, 1, 2, 3].map((): V3 => [0, 0, -1]);
    a.bande(rect(0, 0, z), rect(m, 0.03, z), av, av, 'inox', alu);
    a.bande(rect(m, 0.03, z), rect(m, 0.03, z + 0.008), av, av, 'inox', alu, true, [0.5, 0.2]);
    if (glace) a.polygone([[p0, q0, z + 0.006], [p1, q0, z + 0.006], [p1, q1, z + 0.006], [p0, q1, z + 0.006]], [0, 0, -1], 'miroir', TEINTES.chrome);
    else {
      const ligne: [number, number, number, number, number][] = [[p0, z + 0.006, 0, -1, 0.96], [p1 - 0.16, z + 0.006, 0, -1, 1], [p1, z + 0.006, 0, -1, 0.72]];
      const basse = ligne.map(([x, zz, nx, nz, l]): typeof ligne[0] => [x, zz, nx, nz, l * 0.78]);
      a.nappe(ligne, q0, q1 - 0.12, 'laque', laque);
      a.nappe(ligne, q1 - 0.12, q1, 'laque', laque, basse);
      for (const t of [0.36, 0.64]) a.boite(p0, p1, q0 + (q1 - q0) * t - 0.007, q0 + (q1 - q0) * t + 0.007, z, z + 0.006, 'inox', alu, { sans: ['gauche', 'droite', 'arriere'] });
    }
    // La gorge où passent les doigts, le long du montant.
    const g = glace ? x0 + 0.017 : x0 + 0.017;
    a.dansLOmbre(0.22, () => a.polygone([[g - 0.005, H * 0.3, z - 0.0008], [g + 0.005, H * 0.3, z - 0.0008], [g + 0.005, H * 0.62, z - 0.0008], [g - 0.005, H * 0.62, z - 0.0008]], [0, 0, -1], 'inox', alu));
  }
};

/** LA COMMODE LARGE : deux colonnes de tiroirs dans une caisse encadrée, sur pieds. */
const commodeLarge: Fabrique = (a, { W, D, H }, c) => {
  const bois = c.teinte ?? TEINTES.chene;
  const corps: Matiere = c.teinte ? matiereDeFacade(c) : 'bois';
  const h = Math.min(0.14, H * 0.18);
  pieds(a, [-W / 2 + 0.05, W / 2 - 0.05], [-D / 2 + 0.06, D / 2 - 0.05], 0, h, 0.018, 0.012, corps, bois);
  const zF = -D / 2 + SAILLIE_BOUTON - 0.003;
  const e = 0.018;
  caisseEncadree(a, W, h, H, zF, D / 2, corps, bois, [e, 0.022]);
  a.boite(-e / 2, e / 2, h + e, H - 0.022, zF, zF + 0.012, corps, bois, { sans: ['haut', 'bas', 'arriere'], debout: true });
  const n = Math.max(2, Math.round((H - h) / 0.22));
  for (const s of [-1, 1]) tiroirs(a, s < 0 ? -W / 2 + e - 0.001 : e / 2 - 0.001, s < 0 ? -e / 2 + 0.001 : W / 2 - e + 0.001, h + e - 0.001, H - 0.021, zF + 0.003, new Array(n).fill(1), c.teinte ?? TEINTES.laque, matiereDeFacade(c), true);
};

/** LE MIROIR SUR PIED : une glace arrondie en haut, penchée sur sa béquille. */
const miroirSurPied: Fabrique = (a, { W, D, H }, c) => {
  const bois = c.teinte ?? TEINTES.chene;
  const r = W / 2;
  // Fabriqué debout au nu de devant, puis penché vers le mur.
  const pente = Math.atan2(D * 0.45, H);
  const h = (H - 0.012) / Math.cos(pente) - 0.02;
  a.avec(composer(deplacer(0, 0.008, -D / 2 + 0.002), tourner('x', pente)), () => {
    const contour = (e: number): V3[] => [[-r + e, e, 0], [r - e, e, 0], ...arc(0, h - r, r - e, r - e, 0, Math.PI, 14).map((p): V3 => [p[0], p[1], 0])];
    const [dehors, dedans] = [contour(0), contour(0.022)];
    const av = dehors.map((): V3 => [0, 0, -1]);
    a.bande(dehors, dedans, av, av, 'bois', bois);
    const flanc = dehors.map((p): V3 => (p[1] < 0.03 ? [Math.sign(p[0]), -1, 0] : [p[0], p[1] > h - r ? p[1] - (h - r) : 0, 0]));
    a.bande(dehors, dehors.map((p): V3 => [p[0], p[1], 0.022]), flanc, flanc, 'bois', bois);
    a.polygone(dehors.map((p): V3 => [p[0], p[1], 0.022]), [0, 0, 1], 'bois', bois);
    a.polygone(dedans.map((p): V3 => [p[0], p[1], 0.002]), [0, 0, -1], 'miroir', TEINTES.chrome);
  });
  // La béquille : deux jambes qui rejoignent le dos.
  for (const s of [-1, 1]) a.tube([s * r * 0.62, 0.012, D / 2 - 0.02], [s * r * 0.35, H * 0.72, -D / 2 + 0.03 + D * 0.45 * 0.72], 0.012, 0.012, 'bois', bois, { seg: 8 });
};

/** LE LIT ESCAMOTABLE, ouvert : le coffre au mur, le lit rabattu, une étagère dedans. */
const litEscamotable: Fabrique = (a, { W, D, H }, c) => {
  const [mat, corps] = facade(c);
  const e = 0.03;
  const zC = D / 2 - Math.min(0.42, D * 0.22);
  for (const x of [-W / 2, W / 2 - e]) a.boite(x, x + e, 0, H, zC, D / 2, mat, corps, { r: 0.004 });
  a.boite(-W / 2 + e, W / 2 - e, H - e, H, zC, D / 2, mat, corps, { r: 0.003 });
  a.boite(-W / 2 + e, W / 2 - e, 0.05, H - e, D / 2 - 0.02, D / 2, mat, corps, { sans: ['arriere'] });
  const yE = Math.min(1.35, H * 0.63);
  a.boite(-W / 2 + e, W / 2 - e, yE, yE + 0.025, zC + 0.14, D / 2 - 0.02, mat, corps, { r: 0.003 });
  livres(a, { x0: -W / 2 + e, x1: W * 0.25, y: yE + 0.025, h: 0.32, zBord: zC + 0.14, zFond: D / 2 - 0.022 }, c.hasard, 0, corps);
  // Le sommier rabattu : sa face est la façade du coffre, dessous ; ses deux pieds, devant.
  a.boite(-W / 2 + e + 0.01, W / 2 - e - 0.01, 0.24, 0.3, -D / 2, zC + 0.1, mat, corps, { r: 0.006 });
  for (const s of [-1, 1]) a.boite(s * (W / 2 - 0.12) - 0.02, s * (W / 2 - 0.12) + 0.02, 0, 0.24, -D / 2 + 0.06, -D / 2 + 0.09, 'noir', TEINTES.anthracite);
  couchage(a, -W / 2 + e + 0.03, W / 2 - e - 0.03, 0.3, -D / 2 + 0.02, D / 2 - 0.06, TEINTES.ardoiseBleue, { ep: 0.17 });
};

// ------------------------------------------------------------- les enfants

/** LE LIT D'ENFANT : bas, deux chevets arrondis, une barrière de chaque côté. */
const litEnfant: Fabrique = (a, { W, D, H }, c) => {
  const [mat, corps] = facade(c);
  const e = 0.024;
  for (const [z, h] of [[-D / 2, H * 0.72], [D / 2 - e, H]]) a.boite(-W / 2, W / 2, 0, h, z, z + e, mat, corps, { r: [Math.min(0.12, h * 0.3), Math.min(0.12, h * 0.3), 0], seg: 5 });
  const y = Math.min(0.2, H * 0.34);
  for (const x of [-W / 2 + 0.008, W / 2 - e - 0.008]) {
    a.boite(x, x + e, y - 0.06, y + 0.09, -D / 2 + e, D / 2 - e, mat, corps, { r: 0.006 });
    // La barrière, du côté de la tête.
    a.boite(x, x + e, y + 0.2, y + 0.26, -0.02, D / 2 - e, mat, corps, { r: 0.008 });
    for (const z of [0.02, 0.24]) a.boite(x + 0.003, x + e - 0.003, y + 0.09, y + 0.2, z, z + 0.05, mat, corps);
  }
  couchage(a, -W / 2 + e + 0.012, W / 2 - e - 0.012, y - 0.02, -D / 2 + e + 0.004, D / 2 - e - 0.004, TEINTES.sauge, { ep: 0.11 });
};

/** LE LIT GIGOGNE : une banquette le long du mur, son second lit en tiroir. */
const litGigogne: Fabrique = (a, { W, D, H }, c) => {
  const [mat, corps] = facade(c);
  const e = 0.03;
  for (const x of [-W / 2, W / 2 - e]) a.boite(x, x + e, 0, H * 0.86, -D / 2, D / 2, mat, corps, { r: 0.006 });
  a.boite(-W / 2 + e, W / 2 - e, 0.05, H, D / 2 - e, D / 2, mat, corps, { r: 0.006 });
  const y = Math.min(0.34, H * 0.46);
  a.boite(-W / 2 + e, W / 2 - e, y - 0.02, y, -D / 2 + 0.03, D / 2 - e, mat, corps);
  // Le tiroir-lit : une façade d'un seul tenant, deux découpes pour la main.
  a.boite(-W / 2 + e + 0.006, W / 2 - e - 0.006, 0.03, y - 0.026, -D / 2 + 0.004, -D / 2 + 0.024, mat, corps, { r: 0.004 });
  for (const s of [-1, 1]) a.boite(s * W * 0.25 - 0.07, s * W * 0.25 + 0.07, y - 0.09, y - 0.06, -D / 2 + 0.0025, -D / 2 + 0.006, 'noir', TEINTES.anthracite, { sans: ['arriere'] });
a.boite(-W / 2 + e + 0.01, W / 2 - e - 0.01, y, y + 0.13, -D / 2 + 0.034, D / 2 - e - 0.004, 'linge', TEINTES.linge, { r: 0.03, seg: 2, sans: ['bas', 'arriere'] });
  couvreLit(a, -W / 2 + e + 0.003, W / 2 - e - 0.003, y + 0.032, y + 0.142, -D / 2 + 0.014, D / 2 - e - 0.004, TEINTES.ecru);
  const n = 3;
  const l = (W - 2 * e) / n;
  for (let k = 0; k < n; k++) {
    const x = -W / 2 + e + k * l;
    a.avec(tourner('x', 0.2, [0, y + 0.14, D / 2 - e - 0.12]), () => a.coussin(x + 0.03, x + l - 0.03, y + 0.13, Math.min(H - 0.005, y + 0.5), D / 2 - e - 0.16, D / 2 - e - 0.03, 'z', 'tissu', [TEINTES.sauge, TEINTES.linge, TEINTES.argile][k], { pince: 0.06, n: 6, dos: 'simple' }));
  }
};

/** LE LIT MEZZANINE : le couchage en l'air, son échelle, un bureau dessous. */
const litMezzanine: Fabrique = (a, { W, D, H }, c) => {
  const [mat, corps] = facade(c);
  const e = 0.055;
  montants(a, W, D, H, e, mat, corps);
  const y = H - 0.44;
  for (const z of [-D / 2 + 0.01, D / 2 - 0.035]) a.boite(-W / 2 + e, W / 2 - e, y, y + 0.12, z, z + 0.025, mat, corps, { r: 0.005 });
  for (const x of [-W / 2 + 0.01, W / 2 - 0.035]) a.boite(x, x + 0.025, y, y + 0.12, -D / 2 + e, D / 2 - e, mat, corps, { r: 0.005 });
  a.boite(-W / 2 + 0.036, W / 2 - 0.036, y + 0.03, y + 0.05, -D / 2 + 0.036, D / 2 - 0.036, mat, corps);
  couchage(a, -W / 2 + e + 0.005, W / 2 - e - 0.005, y + 0.05, -D / 2 + 0.06, D / 2 - 0.06, TEINTES.bleu, { ep: 0.12, oreiller: 'x' });
  // Les barrières, et l'échelle à droite.
  const xE = W / 2 - e - 0.4;
  for (const yy of [H - 0.08, H - 0.2]) {
    a.boite(-W / 2 + e, xE - 0.03, yy, yy + 0.06, -D / 2 + 0.014, -D / 2 + 0.034, mat, corps, { r: 0.004 });
    a.boite(-W / 2 + e, W / 2 - e, yy, yy + 0.06, D / 2 - 0.034, D / 2 - 0.014, mat, corps, { r: 0.004 });
  }
  a.boite(xE - 0.03, xE + 0.015, 0, H, -D / 2, -D / 2 + 0.045, mat, corps, { r: 0.005 });
  for (let k = 1; k * 0.27 < y; k++) a.boite(xE + 0.015, W / 2 - e, k * 0.27, k * 0.27 + 0.03, -D / 2 + 0.004, -D / 2 + 0.05, mat, corps, { r: 0.005 });
  // Le bureau, sous le lit, contre le mur.
  const yB = Math.min(0.72, y * 0.55);
  a.boite(-W / 2 + e, W / 2 - e, yB - 0.025, yB, D / 2 - 0.55, D / 2 - 0.012, 'laque', TEINTES.laque, { r: 0.004 });
  a.boite(-W / 2 + e, W / 2 - e, yB + 0.3, yB + 0.32, D / 2 - 0.22, D / 2 - 0.012, 'laque', TEINTES.laque);
  livres(a, { x0: -W / 2 + e, x1: 0.15, y: yB + 0.32, h: 0.27, zBord: D / 2 - 0.22, zFond: D / 2 - 0.014 }, c.hasard, 3, corps);
};

/** LA TABLE À LANGER : une commode, son plateau à rebord, son matelas. */
const tableLanger: Fabrique = (a, { W, D, H }, c) => {
  const corps = c.teinte ?? TEINTES.laque;
  const bois = c.teinte ?? TEINTES.chene;
  const hP = H - 0.13;
  // Le plateau déborde devant : la commode est moins profonde que lui.
  const zF = -D / 2 + Math.min(0.2, D * 0.28);
  pieds(a, [-W / 2 + 0.05, W / 2 - 0.05], [zF + 0.07, D / 2 - 0.05], 0, 0.12, 0.018, 0.012, 'bois', TEINTES.chene);
  a.boite(-W / 2 + 0.01, W / 2 - 0.01, 0.12, hP - 0.001, zF + 0.019, D / 2, 'laque', corps, { r: 0.004 });
  tiroirs(a, -W / 2 + 0.02, W / 2 - 0.02, 0.135, hP - 0.02, zF, [1, 1, 1], corps, 'laque', true);
  a.boite(-W / 2, W / 2, hP, hP + 0.018, -D / 2, D / 2, 'bois', bois, { r: 0.004 });
  const h = hP + 0.018;
  for (const x of [-W / 2, W / 2 - 0.018]) a.boite(x, x + 0.018, h, H, -D / 2 + 0.01, D / 2, 'bois', bois, { r: 0.006 });
  a.boite(-W / 2 + 0.018, W / 2 - 0.018, h, H, D / 2 - 0.018, D / 2, 'bois', bois, { r: 0.006 });
  // Le matelas à langer, ses deux bords relevés.
  const l = Math.min(0.5, W - 0.12);
  const x0 = -W / 2 + 0.05;
  a.boite(x0 + 0.06, x0 + l - 0.06, h, h + 0.045, -D / 2 + 0.02, D / 2 - 0.04, 'tissu', TEINTES.sauge, { r: 0.02, seg: 2, sans: ['bas'] });
  for (const x of [x0, x0 + l - 0.075]) a.boite(x, x + 0.075, h, h + 0.085, -D / 2 + 0.02, D / 2 - 0.04, 'tissu', TEINTES.sauge, { r: 0.034, seg: 2, sans: ['bas'] });
  if (W / 2 - 0.03 - (x0 + l) > 0.16) for (let k = 0; k < 3; k++) a.boite(x0 + l + 0.04, W / 2 - 0.05, h + k * 0.026, h + k * 0.026 + 0.025, D / 2 - 0.3, D / 2 - 0.05, 'linge', [TEINTES.linge, TEINTES.argile, TEINTES.ecru][k], { r: 0.01, sans: ['bas'] });
};

/** LE BUREAU D'ENFANT : un petit plateau, son tiroir, un casier et ses crayons. */
const bureauEnfant: Fabrique = (a, { W, D, H }, c) => {
  const [mat, corps] = facade(c);
  const yP = Math.min(0.6, H * 0.72);
  for (const x of [-W / 2 + 0.05, W / 2 - 0.05]) for (const z of [-D / 2 + 0.05, D / 2 - 0.05]) a.tube([x, 0, z], [x, yP - 0.1, z], 0.014, 0.022, 'bois', c.teinte ?? TEINTES.chene, { seg: 8, bouts: 'bas' });
  a.boite(-W / 2 + 0.02, W / 2 - 0.02, yP - 0.12, yP - 0.02, -D / 2 + 0.04, D / 2 - 0.01, 'laque', c.teinte ?? TEINTES.laque, { r: 0.004 });
  tiroirs(a, -W / 2 + 0.03, 0.02, yP - 0.115, yP - 0.025, -D / 2 + 0.03, [1], c.teinte ?? TEINTES.laque, 'laque', true);
  a.boite(-W / 2, W / 2, yP - 0.02, yP, -D / 2, D / 2, mat, corps, { r: [0.02, 0.004, 0.02], seg: 2 });
  // Le casier au fond, avec un livre et le pot à crayons.
  const z = D / 2 - 0.16;
  for (const x of [-W / 2 + 0.005, -0.007, W / 2 - 0.019]) a.boite(x, x + 0.014, yP, H - 0.014, z, D / 2 - 0.004, mat, corps);
  a.boite(-W / 2 + 0.003, W / 2 - 0.003, H - 0.014, H, z - 0.004, D / 2 - 0.002, mat, corps, { r: 0.004 });
  livres(a, { x0: 0.008, x1: W / 2 - 0.02, y: yP, h: H - yP - 0.02, zBord: z, zFond: D / 2 - 0.006 }, c.hasard, 3, corps);
  const [px, pz] = [-W * 0.3, z - 0.09];
  pot(a, px, yP, pz, 0.032, 0.085, 'laque', TEINTES.sauge);
  for (const [k, t] of [TEINTES.livres[4], TEINTES.livres[3], TEINTES.livres[2]].entries()) a.tube([px, yP + 0.05, pz], [px + (k - 1) * 0.026, yP + 0.15, pz + (k % 2 ? 0.014 : -0.01)], 0.005, 0.005, 'papier', t, { seg: 5, bouts: 'haut' });
  a.boite(0.04, 0.25, yP, yP + 0.003, -D / 2 + 0.06, -D / 2 + 0.2, 'papier', TEINTES.livres[0], { sans: ['bas'] });
};

/** LE COFFRE À JOUETS, couvercle levé : on voit ce qu'il garde. */
const coffreJouets: Fabrique = (a, { W, D, H }, c) => {
  const [mat, corps] = facade(c);
  const e = 0.018;
  const h = H * 0.56;
  a.boite(-W / 2, W / 2, 0, h, -D / 2, -D / 2 + e, mat, corps, { r: 0.004 });
  a.boite(-W / 2, W / 2, 0, h, D / 2 - 0.03 - e, D / 2 - 0.03, mat, corps, { r: 0.004 });
  for (const x of [-W / 2, W / 2 - e]) a.boite(x, x + e, 0, h, -D / 2 + e, D / 2 - 0.03 - e, mat, corps, { sans: ['avant', 'arriere'] });
  a.dansLOmbre(0.6, () => a.boite(-W / 2 + e, W / 2 - e, h * 0.55, h * 0.56, -D / 2 + e, D / 2 - 0.03 - e, mat, corps));
  a.boite(-W / 2, W / 2, h + 0.004, H, D / 2 - 0.024, D / 2 - 0.004, mat, corps, { r: 0.006 });
  // La poignée découpée, devant.
  a.boite(-0.07, 0.07, h - 0.09, h - 0.06, -D / 2 - 0.0006, -D / 2 + 0.004, 'noir', TEINTES.anthracite, { sans: ['arriere'] });
  const y = h * 0.56;
  boule(a, -W * 0.27, y + 0.11, -0.03, 0.115, 'laque', TEINTES.terreCuite, 18);
  boule(a, W * 0.05, y + 0.08, -D * 0.16, 0.085, 'laque', JAUNE, 16);
  a.avec(tourner('y', 0.4, [W * 0.3, 0, 0]), () => a.boite(W * 0.3 - 0.07, W * 0.3 + 0.07, y + 0.05, y + 0.19, -0.07, 0.07, 'laque', TEINTES.ardoiseBleue, { r: 0.01 }));
  // L'ours : une tête, deux oreilles, un museau.
  const [ox, oy, oz] = [W * 0.08, y + 0.2, 0.05];
  boule(a, ox, oy, oz, 0.085, 'tissu', TEINTES.terreCuite, 16);
  for (const s of [-1, 1]) boule(a, ox + s * 0.062, oy + 0.07, oz, 0.03, 'tissu', TEINTES.terreCuite, 10);
  boule(a, ox, oy - 0.018, oz - 0.066, 0.034, 'tissu', TEINTES.ecru, 10);
};

/** LA CHAISE HAUTE : quatre pieds écartés, un siège à dossier, sa tablette. */
const chaiseHaute: Fabrique = (a, { W, D, H }, c) => {
  const bois = TEINTES.chene;
  const yS = H * 0.56;
  for (const x of [-1, 1]) for (const z of [-1, 1]) a.tube([x * (W / 2 - 0.025), 0.004, z * (D / 2 - 0.025)], [x * W * 0.27, yS, z * D * 0.2], 0.013, 0.016, 'bois', bois, { seg: 8, bouts: 'bas' });
  a.tube([-W * 0.37, H * 0.26, -D * 0.34], [W * 0.37, H * 0.26, -D * 0.34], 0.01, 0.01, 'bois', bois, { seg: 6 });
  const coque = c.teinte ?? TEINTES.laque;
  a.boite(-W * 0.33, W * 0.33, yS, yS + 0.05, -D * 0.26, D * 0.3, 'laque', coque, { r: 0.02, seg: 2 });
  a.avec(tourner('x', 0.12, [0, yS, D * 0.26]), () => a.boite(-W * 0.31, W * 0.31, yS + 0.03, H, D * 0.24, D * 0.24 + 0.03, 'laque', coque, { r: [0.07, 0.07, 0], seg: 4 }));
  for (const s of [-1, 1]) a.boite(s * W * 0.33 - 0.012, s * W * 0.33 + 0.012, yS + 0.05, yS + 0.17, -D * 0.24, D * 0.26, 'laque', coque, { r: 0.01 });
  a.coussin(-W * 0.28, W * 0.28, yS + 0.045, yS + 0.09, -D * 0.2, D * 0.22, 'y', 'tissu', TEINTES.sauge, { n: 4, dos: true });
  a.boite(-W * 0.42, W * 0.42, yS + 0.172, yS + 0.195, -D / 2 + 0.01, -D * 0.06, 'laque', PLASTIQUE, { r: [0.06, 0.006, 0.06], seg: 3 });
};

// -------------------------------------------------------------- la cuisine

/** LE MEUBLE D'ANGLE : deux ailes de soixante, une porte pliante dans le creux. */
const meubleAngle: Fabrique = (a, { W, D, H }, c) => {
  const [mat, corps] = facade(c);
  const p = Math.min(0.6, W * 0.7);
  const q = Math.min(0.6, D * 0.7);
  const [xi, zi] = [W / 2 - p, D / 2 - q];
  const e = 0.038;
  const f = SAILLIE_POIGNEE;
  // L'aile du fond, tout le long du mur ; l'aile de droite, vers la pièce.
  a.boite(-W / 2, W / 2, 0, 0.1, zi + f + 0.05, D / 2 - 0.01, 'noir', TEINTES.anthracite);
  a.boite(xi + f + 0.05, W / 2 - 0.01, 0, 0.0999, -D / 2, zi + f + 0.05, 'noir', TEINTES.anthracite);
  a.boite(-W / 2, W / 2, 0.1, H - e, zi + f + 0.019, D / 2, mat, corps, { sans: ['haut'], debout: true });
  a.boite(xi + f + 0.019, W / 2 - 0.0005, 0.1, H - e, -D / 2, zi + f + 0.02, mat, corps, { sans: ['haut', 'arriere'], debout: true });
  a.boite(-W / 2, W / 2, H - e, H, zi, D / 2, 'pierre', c.dessus ?? TEINTES.quartz, { r: 0.003 });
  a.boite(xi, W / 2, H - e, H, -D / 2, zi + 0.004, 'pierre', c.dessus ?? TEINTES.quartz, { r: 0.003, sans: ['arriere'] });
  // Les deux moitiés de la porte se rejoignent dans l'angle.
  const z = zi + f;
  a.boite(-W / 2 + 0.003, xi + f - 0.003, 0.104, H - e - 0.004, z, z + 0.018, mat, corps, { r: 0.004, debout: true });
  a.boite(xi + f, xi + f + 0.018, 0.104, H - e - 0.004, -D / 2 + 0.003, z - 0.004, mat, corps, { r: 0.004, debout: true });
  poignee(a, -W / 2 + 0.05, H - 0.25, z, 0.2, true);
};

/** Une colonne de cuisine : des portes l'une sur l'autre, du socle au plafond. */
function colonne(a: Atelier, { W, D, H }: Gabarit, c: Commande, coupes: number[], long = 0.3) {
  const [mat, corps] = facade(c);
  const zF = -D / 2 + SAILLIE_POIGNEE;
  a.boite(-W / 2, W / 2, 0, 0.1, zF + 0.05, D / 2 - 0.01, 'noir', TEINTES.anthracite);
  a.boite(-W / 2, W / 2, 0.1, H, zF + 0.019, D / 2, mat, corps, { r: 0.002, sans: ['bas'] });
  const ys = [0.1, ...coupes, H];
  joint(a, -W / 2 + 0.001, W / 2 - 0.001, 0.101, H - 0.001, zF);
  for (let k = 0; k + 1 < ys.length; k++) {
    const [y0, y1] = [ys[k] + 0.003, ys[k + 1] - 0.003];
    a.boite(-W / 2 + 0.003, W / 2 - 0.003, y0, y1, zF, zF + 0.019, mat, corps, { r: 0.004, sans: ['arriere'] });
    // Les poignées se regardent, de part et d'autre de la coupe.
    const l = Math.min(long, (y1 - y0) * 0.5);
    poignee(a, W / 2 - 0.045, k === 0 ? y1 - 0.06 - l / 2 : y0 + 0.06 + l / 2, zF, l, true);
  }
}
const colonneCuisine: Fabrique = (a, g, c) => colonne(a, g, c, [Math.min(1.3, g.H * 0.62)]);

/** LE RÉFRIGÉRATEUR ENCASTRÉ : habillé comme la cuisine, ses grilles d'air le trahissent. */
const frigoEncastre: Fabrique = (a, g, c) => {
  const { W, D, H } = g;
  const h = H - 0.09;
  colonne(a, { W, D, H: h }, c, [Math.min(0.78, h * 0.38)], 0.5);
  const [mat, corps] = facade(c);
  const zF = -D / 2 + SAILLIE_POIGNEE;
  a.boite(-W / 2, W / 2, h + 0.0005, H, zF + 0.019, D / 2, mat, corps, { r: 0.002, sans: ['bas'] });
  // La grille du haut, la grille du socle : des lames d'inox sur du noir, d'une face chacune (leur épaisseur ne se voyait pas).
  for (const [y0, y1, z] of [[h + 0.012, H - 0.012, zF + 0.017], [0.02, 0.085, zF + 0.048]]) {
    a.boite(-W / 2 + 0.03, W / 2 - 0.03, y0, y1, z, z + 0.004, 'noir', TEINTES.noir, { sans: ['arriere'] });
    for (let k = 0; k < 4; k++) {
      const [b0, x, f] = [y0 + 0.006 + (k * (y1 - y0 - 0.006)) / 4, W / 2 - 0.035, z - 0.003];
      a.polygone([[-x, b0, f], [x, b0, f], [x, b0 + 0.006, f], [-x, b0 + 0.006, f]], [0, 0, -1], 'inox', TEINTES.inox);
    }
  }
};

/** LE CONGÉLATEUR ARMOIRE : une seule porte blanche, son afficheur et son flocon en haut. */
const congelateur: Fabrique = (a, { W, D, H }, c) => {
  refrigerateur(a, { W, D, H }, { ...c, teinte: c.teinte ?? TEINTES.laque, modele: 'congelateur' });
};

/** L'ÉVIER DOUBLE : deux cuves, un égouttoir, un seul mitigeur (voir `evierDeCuisine`). */
const evierDouble: Fabrique = (a, g, c) => evierDeCuisine(a, g, c, 2);

/** LA HOTTE INCLINÉE : une vitre noire penchée, son conduit d'acier au mur. */
const hotteInclinee: Fabrique = (a, { W, D, H }, c) => {
  const corps = c.teinte ?? TEINTES.anthracite;
  const h = Math.min(0.42, H * 0.5);
  // Le corps, un coin : profond en bas, et en haut assez pour porter son conduit, qui traversait la vitre.
  const zH = -D * 0.02;
  a.bloc([[-W / 2 + 0.01, 0.03, -D / 2 + 0.05], [W / 2 - 0.01, 0.03, -D / 2 + 0.05], [W / 2 - 0.01, 0.03, D / 2], [-W / 2 + 0.01, 0.03, D / 2], [-W / 2 + 0.01, h, zH], [W / 2 - 0.01, h, zH], [W / 2 - 0.01, h, D / 2], [-W / 2 + 0.01, h, D / 2]], 'noir', corps);
  a.boite(-W / 2 + 0.05, W / 2 - 0.05, 0, 0.03, -D / 2 + 0.08, D / 2 - 0.03, 'inox', TEINTES.inoxBrosse);
  // La vitre, décollée d'un doigt : l'air passe par ses bords. Un filet d'acier la borde en bas, ses touches luisent à peine.
  const [bz, bh] = [-D / 2 + 0.012, 0.005];
  const [tz, th] = [zH - 0.016, h + 0.012];
  const long = Math.hypot(tz - bz, th - bh);
  const n: V3 = [0, (tz - bz) / long, -(th - bh) / long];
  const v = (x: number, k: number, e: number): V3 => [x, bh + (th - bh) * k + e * n[1], bz + (tz - bz) * k + e * n[2]];
  const plaque = (x0: number, x1: number, k0: number, k1: number, e0: number, e1: number, mat: Matiere, teinte: string) =>
    a.bloc([v(x0, k0, e1), v(x1, k0, e1), v(x1, k0, e0), v(x0, k0, e0), v(x0, k1, e1), v(x1, k1, e1), v(x1, k1, e0), v(x0, k1, e0)], mat, teinte);
  plaque(-W / 2, W / 2, 0.035, 1, 0, 0.01, 'ecran', TEINTES.ecran);
  plaque(-W / 2, W / 2, 0, 0.03, 0, 0.01, 'inox', TEINTES.inox);
  for (const x of [-0.07, -0.035, 0, 0.035, 0.07]) a.polygone([v(x - 0.005, 0.1, 0.011), v(x + 0.005, 0.1, 0.011), v(x + 0.005, 0.125, 0.011), v(x - 0.005, 0.125, 0.011)], n, 'ecran', `${TEINTES.ecran}*6`);
  const l = Math.min(0.28, W * 0.42);
  a.boite(-l / 2, l / 2, h, H, zH + 0.03, D / 2, 'inox', TEINTES.inox, { r: 0.004, sans: ['bas', 'haut', 'arriere'] });
};

/** L'ÎLOT AVEC COIN REPAS : les tiroirs d'un côté, le plan qui déborde de l'autre. */
const ilotRepas: Fabrique = (a, { W, D, H }, c) => {
  const p = Math.min(0.62, D * 0.62);
  const e = 0.04;
  a.avec(deplacer(0, 0, -(D - p) / 2), () => cuisineBas(a, { W: W - 0.08, D: p, H: H - e + 0.038 }, c, true, 'tiroirs'));
  const quartz = c.dessus ?? TEINTES.quartz;
  a.boite(-W / 2, W / 2, H - e, H, -D / 2, D / 2, 'pierre', quartz, { r: 0.004 });
  // Les deux joues qui descendent au sol, et portent le débord.
  for (const x of [-W / 2, W / 2 - e]) a.boite(x, x + e, 0, H - e, -D / 2 + 0.002, D / 2 - 0.002, 'pierre', quartz, { r: 0.003, sans: ['haut'] });
  const [mat, corps] = facade(c);
  a.boite(-W / 2 + e, W / 2 - e, 0, H - e, -D / 2 + p, -D / 2 + p + 0.018, mat, corps, { sans: ['haut'], debout: true });
};

/** LA BANQUETTE D'ANGLE : deux ailes de bois, une galette, un dossier capitonné. */
const banquetteAngle: Fabrique = (a, { W, D, H }, c) => {
  const tissu = c.teinte ?? TEINTES.sauge;
  const p = Math.min(0.52, D * 0.5);
  const hS = Math.min(0.47, H * 0.56);
  const [xi, zi] = [W / 2 - p, D / 2 - p];
  const bois = TEINTES.chene;
  a.boite(-W / 2, W / 2, 0.05, hS - 0.07, zi + 0.02, D / 2, 'bois', bois, { r: 0.004 });
  a.boite(xi + 0.02, W / 2 - 0.0005, 0.05, hS - 0.0705, -D / 2, zi + 0.02, 'bois', bois, { r: 0.004, sans: ['arriere'] });
  a.boite(-W / 2 + 0.03, W / 2 - 0.03, 0, 0.05, zi + 0.06, D / 2 - 0.02, 'noir', TEINTES.anthracite);
  a.boite(xi + 0.06, W / 2 - 0.02, 0, 0.05, -D / 2 + 0.03, zi + 0.06, 'noir', TEINTES.anthracite);
  const ep = 0.09;
  // Les galettes : une par place le long du mur, une sur l'aile.
  const n = Math.max(1, Math.round((W - p) / 0.6));
  const l = (W - p) / n;
  for (let k = 0; k < n; k++) a.boite(-W / 2 + k * l + 0.002, -W / 2 + (k + 1) * l - 0.002, hS - 0.07, hS, zi, D / 2 - ep, 'tissu', tissu, { r: [0.02, 0.03, 0.02], seg: 2, sans: ['bas'] });
  a.boite(xi, W / 2 - ep, hS - 0.07, hS, zi, D / 2 - ep, 'tissu', tissu, { r: [0.02, 0.03, 0.02], seg: 2, sans: ['bas'] });
  a.boite(xi, W / 2 - ep, hS - 0.07, hS, -D / 2, zi - 0.004, 'tissu', tissu, { r: [0.02, 0.03, 0.02], seg: 2, sans: ['bas'] });
  for (let k = 0; k <= n; k++) a.boite(k < n ? -W / 2 + k * l + 0.002 : xi + 0.002, k < n ? -W / 2 + (k + 1) * l - 0.002 : W / 2 - 0.002, hS - 0.03, H, D / 2 - ep, D / 2, 'tissu', tissu, { r: [0.02, 0.03, 0.03], seg: 2 });
  a.boite(W / 2 - ep, W / 2, hS - 0.03, H, -D / 2, D / 2 - ep - 0.004, 'tissu', tissu, { r: [0.03, 0.03, 0.02], seg: 2 });
};

/** LA DESSERTE À ROULETTES : trois plateaux à rebord, deux poignées, ce qu'on y pose. */
const desserte: Fabrique = (a, { W, D, H }, c) => {
  const metal = c.teinte ?? TEINTES.noir;
  const r = 0.01;
  const [x, z] = [W / 2 - r - 0.015, D / 2 - r];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      a.tube([sx * x, 0.07, sz * z], [sx * x, H - r, sz * z], r, r, 'noir', metal, { seg: 6, bouts: 'aucun' });
      roulette(a, sx * x, sz * (z - 0.02));
    }
    a.tube([sx * x, H - r, -z], [sx * x, H - r, z], r, r, 'noir', metal, { seg: 8 });
  }
  const ys = [0.16, 0.16 + (H - 0.3) / 2, H - 0.14];
  ys.forEach((y, k) => {
    a.boite(-x, x, y, y + 0.014, -z, z, 'bois', TEINTES.chene, { r: 0.004 });
    for (const s of [-1, 1]) a.tube([-x, y + 0.05, s * z], [x, y + 0.05, s * z], 0.005, 0.005, 'noir', metal, { seg: 6, bouts: 'aucun' });
    const yy = y + 0.014;
    if (k === 0) for (const bx of [-0.12, -0.02, 0.09]) a.tour([[0, yy], [0.036, yy, true], [0.036, yy + 0.18], [0.013, yy + 0.24], [0.013, yy + 0.29, true], [0, yy + 0.29]], bx, 0, 'laque', [VERT, ROUGE, VERT][Math.round(bx * 9 + 1)] ?? '#4E6B52', { seg: 8 });
    if (k === 1) for (let j = 0; j < 3; j++) a.tour([[0, yy + j * 0.014], [0.09, yy + j * 0.014 + 0.012, true], [0, yy + j * 0.014 + 0.013]], -0.08, 0, 'ceramique', TEINTES.ceramique, { seg: 14 });
    if (k === 1) pot(a, 0.13, yy, 0, 0.05, 0.12, 'ceramique', TEINTES.sauge);
    if (k === 2) pot(a, -0.13, yy, 0, 0.055, 0.1, 'terre', TEINTES.terre);
  });
  semerDesFeuilles(a, c, { W, D, H }, 18, () => ({ base: [-0.13 + (c.hasard() - 0.5) * 0.06, H - 0.03, (c.hasard() - 0.5) * 0.06], dir: [(c.hasard() - 0.5) * 2, 0.35, (c.hasard() - 0.5) * 2], long: 0.05 }), H - 0.2);
};

/** LA POUBELLE DE TRI : une caisse d'acier, deux couvercles, deux pédales. */
const poubelle: Fabrique = (a, { W, D, H }, c) => {
  const acier = c.teinte ?? TEINTES.inoxBrosse;
  const z0 = -D / 2 + 0.03;
  a.boite(-W / 2 + 0.005, W / 2 - 0.005, 0, 0.05, z0 + 0.01, D / 2 - 0.01, 'noir', TEINTES.anthracite);
  a.boite(-W / 2, W / 2, 0.05, H - 0.07, z0, D / 2, 'inox', acier, { r: [0.035, 0, 0.035], seg: 3 });
  a.boite(-W / 2 + 0.006, W / 2 - 0.006, H - 0.07, H - 0.055, z0 + 0.006, D / 2 - 0.006, 'noir', TEINTES.noir);
  for (const s of [-1, 1]) {
    a.boite(s < 0 ? -W / 2 : 0.002, s < 0 ? -0.002 : W / 2, H - 0.055, H, z0, D / 2, 'noir', TEINTES.anthracite, { r: [0.02, 0.02, 0.02], seg: 2 });
    a.boite(s * W * 0.25 - 0.045, s * W * 0.25 + 0.045, 0.02, 0.032, -D / 2, z0 + 0.02, 'inox', TEINTES.inox, { r: 0.005 });
  }
  a.boite(-0.001, 0.001, 0.06, H - 0.08, z0 - 0.001, z0 + 0.001, 'noir', TEINTES.anthracite, { sans: ['arriere'] });
};

// --------------------------------------------------------------- le séjour

/** LE CONVERTIBLE DÉPLIÉ : le canapé, et son lit tiré jusque dans la pièce. */
const convertibleOuvert: Fabrique = (a, { W, D, H }, c) => {
  const [mat, tissu] = housseDe(c, TEINTES.ardoiseBleue);
  const p = Math.min(0.95, D * 0.44);
  const zS = D / 2 - p;
  const bras = Math.min(0.17, W * 0.09);
  for (const s of [-1, 1]) a.boite(s < 0 ? -W / 2 : W / 2 - bras, s < 0 ? -W / 2 + bras : W / 2, 0.05, Math.min(0.62, H * 0.76), zS, D / 2, mat, tissu, { r: [0.045, 0.05, 0.045], seg: 3, sans: ['bas'] });
  const [x0, x1] = [-W / 2 + bras, W / 2 - bras];
  a.boite(x0, x1, 0.05, H - 0.05, D / 2 - 0.2, D / 2, mat, tissu, { r: [0.03, 0.05, 0.05], seg: 2, sans: ['bas'] });
  for (const s of [-1, 1]) a.avec(tourner('x', 0.16, [0, 0.45, D / 2 - 0.2]), () => a.coussin(s < 0 ? x0 + 0.01 : 0.005, s < 0 ? -0.005 : x1 - 0.01, 0.42, H - 0.02, D / 2 - 0.36, D / 2 - 0.18, 'z', mat, tissu, { bord: 0.07, coin: 0.05, dos: true }));
  // Le sommier déplié : un cadre d'acier fin sur ses pieds, et le lit fait.
  a.boite(x0 + 0.02, x1 - 0.02, 0.24, 0.27, -D / 2, D / 2 - 0.2, 'noir', TEINTES.anthracite, { r: 0.005 });
  for (const z of [-D / 2 + 0.05, -D / 2 + 0.75]) for (const s of [-1, 1]) a.boite(s * (x1 - 0.09) - 0.012, s * (x1 - 0.09) + 0.012, 0, 0.24, z, z + 0.024, 'noir', TEINTES.anthracite);
  const [yM, zA, zB] = [0.27, -D / 2 + 0.012, D / 2 - 0.36];
  a.boite(x0 + 0.02, x1 - 0.02, yM, yM + 0.13, zA, zB, 'linge', TEINTES.linge, { r: 0.035, seg: 2, sans: ['bas'] });
  a.boite(x0 + 0.012, x1 - 0.012, yM + 0.05, yM + 0.165, zA - 0.006, zB - 0.56, 'tissu', TEINTES.ecru, { r: 0.035, seg: 2, sans: ['bas'] });
  a.boite(x0 + 0.01, x1 - 0.01, yM + 0.09, yM + 0.172, zB - 0.68, zB - 0.5, 'linge', TEINTES.linge, { r: 0.03, seg: 2, sans: ['bas'] });
  for (const s of [-1, 1]) a.coussin(s < 0 ? x0 + 0.06 : 0.02, s < 0 ? -0.02 : x1 - 0.06, yM + 0.11, yM + 0.25, zB - 0.42, zB - 0.02, 'y', 'linge', TEINTES.linge, { pince: 0.06, n: 6, dos: true });
};

/** LE CANAPÉ CONVERTIBLE, fermé : un dossier plat, des galettes d'un seul tenant, ses bras fins. */
const canapeConvertible: Fabrique = (a, { W, D, H }, c) => {
  const [mat, tissu] = housseDe(c, TEINTES.laineGrise);
  const bois = TEINTES.chene;
  const hS = Math.min(0.42, H * 0.5);
  const b = 0.045;
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - b / 2);
    // Les bras : un cadre de bois ouvert.
    for (const z of [-D / 2 + 0.05, D / 2 - 0.13]) a.boite(x - b / 2, x + b / 2, 0, 0.56, z, z + b, 'bois', bois, { r: 0.006 });
    a.boite(x - b / 2, x + b / 2, 0.56, 0.6, -D / 2 + 0.03, D / 2 - 0.06, 'bois', bois, { r: 0.008 });
  }
  const [x0, x1] = [-W / 2 + b + 0.01, W / 2 - b - 0.01];
  a.boite(x0, x1, 0.16, 0.22, -D / 2 + 0.05, D / 2 - 0.08, 'bois', bois, { r: 0.005 });
  // Deux galettes, capitonnées : c'est le matelas plié.
  for (const s of [-1, 1]) {
    const [g0, g1] = s < 0 ? [x0, -0.004] : [0.004, x1];
    a.coussin(g0, g1, 0.22, hS + 0.02, -D / 2, D / 2 - 0.24, 'y', mat, tissu, { bord: 0.13, coin: 0.02, dos: true });
    a.avec(tourner('x', 0.16, [0, hS, D / 2 - 0.25]), () => a.coussin(g0, g1, hS - 0.04, H - 0.008, D / 2 - 0.36, D / 2 - 0.17, 'z', mat, tissu, { bord: 0.11, coin: 0.02, dos: 'simple' }));
  }
  a.boite(x0, x1, 0.22, H * 0.7, D / 2 - 0.05, D / 2 - 0.02, 'bois', bois, { r: 0.005 });
  for (const s of [-1, 1]) a.boite(s * W * 0.3 - 0.02, s * W * 0.3 + 0.02, 0.22, 0.4, D / 2 - 0.02, D / 2, 'noir', TEINTES.anthracite);
  a.avec(tourner('x', 0.35, [0, hS, D / 2 - 0.4]), () => a.coussin(x0 + 0.06, x0 + 0.46, hS + 0.01, hS + 0.39, D / 2 - 0.5, D / 2 - 0.36, 'z', 'tissu', TEINTES.terreCuite, { pince: 0.08, n: 6, dos: 'simple' }));
};

/** LA MÉRIDIENNE : une longue assise, un dossier qui s'enroule d'un seul côté. */
const meridienne: Fabrique = (a, { W, D, H }, c) => {
  const [mat, tissu] = housseDe(c, TEINTES.sauge);
  pieds(a, [-W / 2 + 0.1, W / 2 - 0.1], [-D / 2 + 0.09, D / 2 - 0.09], 0, 0.14, 0.02, 0.012, 'bois', TEINTES.noyer);
  const hS = Math.min(0.45, H * 0.56);
  a.boite(-W / 2 + 0.03, W / 2, 0.14, hS - 0.13, -D / 2, D / 2 - 0.02, mat, tissu, { r: [0.06, 0.03, 0.06], seg: 3 });
  a.coussin(-W / 2 + 0.16, W / 2 - 0.004, hS - 0.14, hS + 0.015, -D / 2 + 0.004, D / 2 - 0.12, 'y', mat, tissu, { bord: 0.1, coin: 0.05, dos: true, couture: true });
  // Le dossier au bout, haut ; celui du mur, plus bas, qui meurt vers les pieds.
  a.boite(-W / 2, -W / 2 + 0.17, 0.14, H, -D / 2, D / 2, mat, tissu, { r: [0.075, 0.08, 0.075], seg: 4, sans: ['bas'] });
  a.boite(-W / 2 + 0.1, W * 0.12, 0.2, H * 0.84, D / 2 - 0.15, D / 2, mat, tissu, { r: [0.07, 0.07, 0.065], seg: 4, sans: ['bas'] });
  a.avec(tourner('z', 0.35, [-W / 2 + 0.2, hS, 0]), () => a.coussin(-W / 2 + 0.17, -W / 2 + 0.3, hS + 0.01, hS + 0.36, -0.24, 0.16, 'z', 'tissu', TEINTES.ecru, { bord: 0.3, coin: 0.1, n: 5 }));
};

/** LE FAUTEUIL RELAX, allongé : dossier penché, repose-pieds levé. */
const fauteuilRelax: Fabrique = (a, { W, D, H }, c) => {
  const [mat, tissu] = housseDe(c, TEINTES.lin);
  const p = Math.min(0.85, D * 0.55);
  const z0 = D / 2 - p;
  const b = Math.min(0.17, W * 0.21);
  const hS = Math.min(0.47, H * 0.47);
  a.boite(-W / 2 + 0.06, W / 2 - 0.06, 0, 0.06, z0 + 0.08, D / 2 - 0.12, 'noir', TEINTES.anthracite);
  for (const s of [-1, 1]) a.boite(s < 0 ? -W / 2 : W / 2 - b, s < 0 ? -W / 2 + b : W / 2, 0.06, 0.62, z0, D / 2 - 0.08, mat, tissu, { r: [0.06, 0.07, 0.06], seg: 3, sans: ['bas'] });
  const [x0, x1] = [-W / 2 + b, W / 2 - b];
  a.boite(x0, x1, 0.06, hS - 0.12, z0 + 0.03, D / 2 - 0.12, mat, tissu, { r: 0.02, sans: ['bas'] });
  a.coussin(x0 + 0.003, x1 - 0.003, hS - 0.13, hS + 0.02, z0 + 0.004, D / 2 - 0.2, 'y', mat, tissu, { bord: 0.1, coin: 0.04, dos: true });
  // Le dossier en deux boudins, renversé ; la têtière au-dessus.
  const L = Math.hypot(H - hS, 0.26);
  a.avec(tourner('x', Math.atan2(0.26, H - hS), [0, hS, D / 2 - 0.36]), () => {
    a.coussin(x0 + 0.003, x1 - 0.003, hS - 0.06, hS + L * 0.62, D / 2 - 0.4, D / 2 - 0.24, 'z', mat, tissu, { bord: 0.09, coin: 0.05, dos: 'simple' });
    a.coussin(x0 + 0.02, x1 - 0.02, hS + L * 0.6, hS + L - 0.02, D / 2 - 0.42, D / 2 - 0.27, 'z', mat, tissu, { bord: 0.07, coin: 0.06, dos: 'simple' });
  });
  // Le repose-pieds, sur ses bras d'acier.
  a.coussin(x0 + 0.02, x1 - 0.02, hS - 0.13, hS - 0.01, -D / 2, z0 - 0.12, 'y', mat, tissu, { bord: 0.07, coin: 0.05 });
  for (const s of [-1, 1]) a.tube([s * (x1 - 0.08), hS - 0.16, z0 + 0.06], [s * (x1 - 0.08), hS - 0.12, -D / 2 + 0.2], 0.01, 0.01, 'noir', TEINTES.anthracite, { seg: 6 });
};

/** LA VITRINE : deux portes pleines en bas, la vaisselle derrière ses vitres en haut. */
const vitrine: Fabrique = (a, { W, D, H }, c) => {
  const [mat, corps] = facade(c);
  const h = Math.min(0.75, H * 0.4);
  const zF = -D / 2 + SAILLIE_POIGNEE;
  pieds(a, [-W / 2 + 0.05, W / 2 - 0.05], [zF + 0.06, D / 2 - 0.05], 0, 0.12, 0.018, 0.012, 'bois', corps);
  a.boite(-W / 2, W / 2, 0.12, h, zF + 0.019, D / 2, mat, corps, { r: 0.003 });
  portes(a, -W / 2, W / 2, 0.12, h, zF, W > 0.6 ? 2 : 1, corps, mat, h - 0.16);
  a.avec(deplacer(0, h + 0.001, (SAILLIE_POIGNEE - 0.004) / 2), () => meubleHaut(a, { W, D: D - SAILLIE_POIGNEE + 0.004, H: H - h - 0.001 }, { ...c, modele: 'meublehautvitre' }));
};

/** LA TABLE OVALE : un plateau en ellipse sur deux pieds croisés. */
const tableOvale: Fabrique = (a, { W, D, H }, c) => {
  const bois = c.dessus ?? c.teinte ?? TEINTES.chene;
  const R = W / 2;
  a.tour([[0, H - 0.035], [R - 0.02, H - 0.035, true], [R, H - 0.014], [R, H - 0.006], [R - 0.006, H, true], [0, H]], 0, 0, 'bois', bois, { seg: 48, sz: D / W });
  for (const s of [-1, 1]) {
    const x = s * W * 0.24;
    a.boite(x - 0.03, x + 0.03, 0.04, H - 0.035, -D * 0.1, D * 0.1, 'bois', bois, { r: 0.012, seg: 2 });
    a.boite(x - 0.035, x + 0.035, 0, 0.04, -D * 0.33, D * 0.33, 'bois', bois, { r: 0.01 });
    a.boite(x - 0.03, x + 0.03, H - 0.07, H - 0.036, -D * 0.3, D * 0.3, 'bois', bois, { r: 0.004 });
  }
  a.boite(-W * 0.24 + 0.03, W * 0.24 - 0.03, H * 0.3, H * 0.3 + 0.07, -0.014, 0.014, 'bois', bois, { r: 0.004 });
};

/** LA TABLE EXTENSIBLE, ouverte : la table, ses deux allonges et leurs joints. */
const tableExtensible: Fabrique = (a, g, c) => {
  const { W, D, H } = g;
  const l = W * 0.21;
  table(a, { W: W - 2 * l, D, H }, { ...c, modele: 'tablerepas' });
  const bois = c.dessus ?? c.teinte ?? TEINTES.chene;
  for (const s of [-1, 1]) {
    const [x0, x1] = s < 0 ? [-W / 2, -W / 2 + l - 0.004] : [W / 2 - l + 0.004, W / 2];
    a.boite(x0, x1, H - 0.035, H, -D / 2, D / 2, 'bois', bois, { r: 0.005 });
    // Les coulisses qui portent l'allonge.
    for (const z of [-D * 0.28, D * 0.28]) a.boite(s < 0 ? x0 + 0.08 : x0 - 0.1, s < 0 ? x1 + 0.1 : x1 - 0.08, H - 0.065, H - 0.0355, z - 0.02, z + 0.02, 'noir', TEINTES.anthracite);
  }
};

/** LE POÊLE À GRANULÉS : un fût d'acier, une vitre haute, sa trappe et son écran. */
const poeleGranules: Fabrique = (a, { W, D, H }, c) => {
  const corps = c.teinte ?? TEINTES.anthracite;
  const zF = -D / 2 + 0.036;
  a.boite(-W / 2 + 0.03, W / 2 - 0.03, 0, 0.05, zF + 0.03, D / 2 - 0.03, 'noir', TEINTES.noir);
  a.boite(-W / 2, W / 2, 0.05, H - 0.03, zF, D / 2, 'noir', corps, { r: [0.05, 0, 0.05], seg: 4 });
  a.boite(-W / 2, W / 2, H - 0.03, H, zF, D / 2, 'noir', TEINTES.anthracite, { r: [0.05, 0.006, 0.05], seg: 4 });
  // La porte : une grande vitre et le feu derrière.
  const [y0, y1, l] = [H * 0.33, H * 0.78, W * 0.33];
  a.boite(-l - 0.03, l + 0.03, y0 - 0.03, y1 + 0.03, zF - 0.02, zF, 'noir', TEINTES.noir, { r: 0.012, seg: 2, sans: ['arriere'] });
  a.verreSombre(-l, l, y0, y1, zF - 0.0215, TEINTES.ecran);
  feu(a, 0, y0 + 0.035, zF - 0.0215, l * 1.3, (y1 - y0) * 0.52);
  poignee(a, l + 0.012, (y0 + y1) / 2, zF - 0.002, 0.22, true);
  // Le tiroir à cendres, la grille d'air chaud, la trappe des granulés et sa commande.
  joint(a, -l - 0.03, l + 0.03, H * 0.1, H * 0.27, zF - 0.0055);
  a.boite(-l - 0.026, l + 0.026, H * 0.1 + 0.004, H * 0.27 - 0.004, zF - 0.008, zF + 0.001, 'noir', corps, { r: 0.004, sans: ['arriere'] });
  for (let k = 0; k < 4; k++) a.boite(-l, l, H * 0.85 + k * 0.022, H * 0.85 + k * 0.022 + 0.009, zF - 0.0015, zF, 'noir', TEINTES.noir, { sans: ['arriere'] });
  a.boite(-W * 0.3, W * 0.3, H, H + 0.0035, -0.02, D / 2 - 0.05, 'noir', TEINTES.noir, { sans: ['bas'] });
};

/** LE TAPIS ROND : un disque de laine, ses deux filets. */
const tapisRond: Fabrique = (a, { W, D, H }, c) => {
  const h = Math.min(H, 0.02);
  const R = W / 2;
  const sz = D / W;
  a.tour([[R - 0.006, 0, true], [R, h * 0.5], [R - 0.01, h - 0.002, true], [0, h - 0.002]], 0, 0, 'tissu', c.teinte ?? TEINTES.ecru, { seg: 48, sz });
  for (const [r0, r1, t] of [[0.88, 0.94, TEINTES.laineGrise], [0.6, 0.63, TEINTES.terreCuite], [0.28, 0.31, TEINTES.laineGrise]] as [number, number, string][]) {
    a.tour([[R * r1, h, true], [R * r0, h, true]], 0, 0, 'tissu', t, { seg: 48, sz });
  }
};

// ------------------------------------------------------------ la salle d'eau

/** LA BAIGNOIRE ÎLOT : une coque ovale posée au milieu, son bec sur colonne. */
const baignoireIlot: Fabrique = (a, { W, D, H }) => {
  const R = W / 2;
  const cer = TEINTES.ceramique;
  const fond = Math.max(0.1, H * 0.22);
  a.tour([[R * 0.8, 0, true], [R * 0.86, H * 0.25], [R * 0.95, H * 0.75], [R, H - 0.01], [R - 0.006, H], [R - 0.045, H], [R - 0.056, H - 0.012], [R * 0.86, H * 0.55], [R * 0.72, fond + 0.02], [R * 0.6, fond], [0, fond]], 0, 0, 'ceramique', cer, { seg: 40, sz: D / W });
  a.tour([[0, fond + 0.001], [0.032, fond + 0.001, true], [0.032, fond + 0.006], [0, fond + 0.007]], R * 0.4, 0, 'chrome', TEINTES.chrome, { seg: 16 });
  // La colonne de remplissage, au sol, du côté du mur.
  const [x, z] = [R * 0.55, D / 2 - 0.025];
  tuyau(a, [[x, 0, z], [x, H + 0.24, z], [x, H + 0.275, z - 0.03], [x, H + 0.28, z - 0.07], [x, H + 0.28, z - 0.25], [x, H + 0.25, z - 0.27]], 0.014, [1, 0, 0]);
};

/** LA BAIGNOIRE D'ANGLE : deux côtés au mur, le devant arrondi. */
const baignoireAngle: Fabrique = (a, { W, D, H }) => {
  // Le coin des murs est au fond à droite ; le tablier s'arrondit vers la pièce.
  const contour = (e: number): [number, number][] => [
    [W / 2 - e, D / 2 - e],
    [-W / 2 + e, D / 2 - e],
    [-W / 2 + e, D * 0.1 + e * 0.4],
    ...arc(W * 0.1 + e * 0.4, D * 0.1 + e * 0.4, W * 0.6 - e * 1.4, D * 0.6 - e * 1.4, Math.PI, Math.PI * 1.5, 10).slice(1, -1),
    [W * 0.1 + e * 0.4, -D / 2 + e],
    [W / 2 - e, -D / 2 + e],
  ];
  const [dehors, dedans] = [contour(0), contour(0.085)];
  const cer = TEINTES.ceramique;
  decoupe(a, dehors, 0, H, 'ceramique', cer, { rond: true, haut: false });
  const haut = (l: [number, number][], y: number) => l.map((p): V3 => [p[0], y, p[1]]);
  const ciel = dehors.map((): V3 => [0, 1, 0]);
  a.bande(haut(dehors, H), haut(dedans, H), ciel, ciel, 'ceramique', cer);
  // La cuve : elle se resserre vers le fond.
  const fond = Math.max(0.1, H - 0.42);
  const [cx, cz] = [W * 0.06, D * 0.06];
  const creux = dedans.map((p): [number, number] => [cx + (p[0] - cx) * 0.78, cz + (p[1] - cz) * 0.78]);
  const versDedans = dedans.map((p): V3 => [cx - p[0], 0.3, cz - p[1]]);
  a.bande(haut(dedans, H), haut(creux, fond), versDedans, versDedans, 'ceramique', cer);
  a.polygone(haut(creux, fond), [0, 1, 0], 'ceramique', cer);
  // Le mitigeur dans l'angle.
  a.avec(composer(deplacer(W / 2 - 0.085, 0, D / 2 - 0.085), tourner('y', -Math.PI / 4)), () => mitigeurDeBain(a, 0, H, 0, 0.2));
};

/** LA BAIGNOIRE-DOUCHE : la baignoire, sa paroi de verre et sa colonne. */
const baignoireDouche: Fabrique = (a, { W, D, H }, c) => {
  const h = Math.min(0.58, H * 0.3);
  baignoire(a, { W, D, H: h }, { ...c, modele: 'baignoire' });
  const l = Math.min(0.85, W * 0.5);
  const [x0, x1, z] = [W / 2 - l, W / 2 - 0.004, -D / 2 + 0.035];
  a.boite(x0 + 0.003, x1 - 0.021, h + 0.015, H - 0.004, z - 0.004, z + 0.004, 'verre', TEINTES.verre);
  a.boite(x1 - 0.02, x1, h, H, z - 0.012, z + 0.012, 'inox', TEINTES.inox);
  a.boite(x0, x1 - 0.02, h, h + 0.014, z - 0.01, z + 0.01, 'inox', TEINTES.inox);
  const [xc, zc] = [W / 2 - 0.03, D * 0.12];
  a.tube([xc, h + 0.3, zc], [xc, H - 0.05, zc], 0.011, 0.011, 'chrome', TEINTES.chrome, { seg: 10 });
  a.tube([xc, H - 0.05, zc], [xc - 0.3, H - 0.05, zc], 0.011, 0.011, 'chrome', TEINTES.chrome, { seg: 10 });
  a.tour([[0, H - 0.075], [0.1, H - 0.075, true], [0.1, H - 0.063], [0, H - 0.055]], xc - 0.3, zc, 'chrome', TEINTES.chrome, { seg: 22 });
  a.boite(xc - 0.03, xc + 0.02, h + 0.32, h + 0.37, zc - 0.09, zc + 0.09, 'chrome', TEINTES.chrome, { r: 0.01 });
};

/** LA DOUCHE D'ANGLE : un receveur en quart de rond, une paroi cintrée, une porte entrouverte. */
const doucheAngle: Fabrique = (a, g) => {
  // Les murs au fond et à droite, comme tous les meubles d'angle : dans un autre coin, elle tourne.
  const { W, D, H } = g;
  const h = 0.045;
  const f = 0.28;
  const cintre = (e: number, t0 = 0, t1 = 1, n = 12) => arc(W / 2 - W * f, D / 2 - D * f, W * (1 - f) - e, D * (1 - f) - e, Math.PI * (1 + t0 / 2), Math.PI * (1 + t1 / 2), n);
  decoupe(a, [[W / 2, D / 2], [-W / 2, D / 2], ...cintre(0), [W / 2, -D / 2]], 0, h, 'pierre', TEINTES.receveur, { rond: true });
  a.tour([[0, h + 0.0005], [0.055, h + 0.0005], [0.055, h + 0.0015], [0, h + 0.0015]], W * 0.1, D * 0.1, 'chrome', TEINTES.chrome, { seg: 18 });
  const vitre = (e: number, t0: number, t1: number) => {
    const l = cintre(e, t0, t1, 8);
    a.nappe(l.map((p) => [p[0], p[1], p[0] - W * 0.2, p[1] - D * 0.2]), h, H - 0.02, 'verre', TEINTES.verre);
    return l;
  };
  // Les deux pans fixes, la porte qui a glissé derrière l'un d'eux : on entre au milieu.
  for (const [e, t0, t1] of [[0.02, 0, 0.33], [0.02, 0.67, 1], [0.045, 0.02, 0.36]]) {
    const l = vitre(e, t0, t1);
    for (const p of [l[0], l[l.length - 1]]) a.tube([p[0], h, p[1]], [p[0], H - 0.02, p[1]], 0.007, 0.007, 'chrome', TEINTES.chrome, { seg: 6, bouts: 'aucun' });
  }
  a.boite(-W / 2 + 0.014, -W / 2 + 0.022, h, H - 0.02, D / 2 - D * f, D / 2 - 0.004, 'verre', TEINTES.verre);
  a.boite(W / 2 - W * f, W / 2 - 0.004, h, H - 0.02, -D / 2 + 0.014, -D / 2 + 0.022, 'verre', TEINTES.verre);
  // Le rail du haut, d'un mur à l'autre.
  const rail: V3[] = [[-W / 2 + 0.02, H - 0.012, D / 2 - 0.004], ...cintre(0.02).map((p): V3 => [p[0], H - 0.012, p[1]]), [W / 2 - 0.004, H - 0.012, -D / 2 + 0.02]];
  for (let k = 0; k + 1 < rail.length; k++) a.tube(rail[k], rail[k + 1], 0.012, 0.012, 'inox', TEINTES.inox, { seg: 6, bouts: 'aucun' });
  const [x, z] = [W * 0.18, D / 2 - 0.04];
  a.tube([x, 0.95, z], [x, H - 0.1, z], 0.011, 0.011, 'chrome', TEINTES.chrome, { seg: 10 });
  a.tube([x, H - 0.1, z], [x, H - 0.1, z - 0.26], 0.011, 0.011, 'chrome', TEINTES.chrome, { seg: 10 });
  a.tour([[0, H - 0.125], [0.11, H - 0.125, true], [0.11, H - 0.112], [0, H - 0.105]], x, z - 0.26, 'chrome', TEINTES.chrome, { seg: 22 });
  a.boite(x - 0.09, x + 0.09, 0.98, 1.04, z - 0.035, z + 0.03, 'chrome', TEINTES.chrome, { r: 0.012 });
};

/** LE LAVE-MAINS : un petit meuble au mur, sa cuve et son robinet sur le côté. */
const laveMains: Fabrique = (a, { W, D, H }, c) => {
  const [mat, corps] = facade(c);
  const hP = 0.07;
  const y0 = H - Math.min(0.5, H * 0.6);
  const zF = -D / 2 + SAILLIE_BOUTON;
  a.boite(-W / 2 + 0.005, W / 2 - 0.005, y0, H - hP, zF + 0.019, D / 2, mat, corps, { r: 0.003 });
  // Une porte sans poignée : on la prend par le haut, dans la gorge d'ombre sous la vasque.
  joint(a, -W / 2 + 0.006, W / 2 - 0.006, y0 + 0.001, H - hP - 0.001, zF + 0.008);
  a.boite(-W / 2 + 0.004, W / 2 - 0.004, y0 + 0.002, H - hP - 0.022, zF, zF + 0.019, mat, corps, { r: 0.004, sans: ['arriere'] });
  // La vasque : un bord mince, la cuve à gauche, la plage du robinet à droite.
  const cer = TEINTES.ceramique;
  const [x0, x1, z0, z1] = [-W / 2 + 0.02, W / 2 - 0.12, -D / 2 + 0.02, D / 2 - 0.025];
  a.boite(-W / 2, W / 2, H - hP, H - 0.001, -D / 2, D / 2, 'ceramique', cer, { r: [0.012, 0, 0.012], seg: 2, sans: ['haut'] });
  for (const [u0, u1, v0, v1] of [[-W / 2, W / 2, -D / 2, z0], [-W / 2, W / 2, z1, D / 2], [-W / 2, x0, z0, z1], [x1, W / 2, z0, z1]]) a.polygone([[u0, H, v0], [u1, H, v0], [u1, H, v1], [u0, H, v1]], [0, 1, 0], 'ceramique', cer);
  a.boite(x0, x1, H - hP + 0.008, H - 0.0005, z0, z1, 'ceramique', cer, { r: [0.02, 0.02, 0.02], seg: 2, dedans: true, sans: ['haut'] });
  coinsDeCuve(a, x0, x1, z0, z1, 0.02, 2, H - 0.0004, 'ceramique', cer);
  bonde(a, (x0 + x1) / 2, H - hP + 0.0095, (z0 + z1) / 2, 0.019);
  // Un mitigeur d'une pièce : sa rosace, son corps, le bec qui part du haut, la manette dessus.
  const xr = W / 2 - 0.055;
  a.tour([[0.022, H], [0.022, H + 0.004, true], [0.0145, H + 0.005], [0.0145, H + 0.118], [0.012, H + 0.122, true], [0, H + 0.122]], xr, 0, 'chrome', TEINTES.chrome, { seg: 14 });
  a.tube([xr, H + 0.094, 0], [xr - 0.115, H + 0.082, 0], 0.0095, 0.0085, 'chrome', TEINTES.chrome, { seg: 10 });
  a.boite(xr - 0.008, xr + 0.05, H + 0.124, H + 0.131, -0.006, 0.006, 'chrome', TEINTES.chrome, { r: 0.003 });
};

/** LAVE-LINGE ET SÈCHE-LINGE, l'un sur l'autre. */
const colonneLinge: Fabrique = (a, { W, D, H }, c) => {
  const h = (H - 0.02) / 2;
  electromenager(a, { W, D, H: h }, { ...c, categorie: 'washer', modele: 'll' });
  a.boite(-W / 2 + 0.01, W / 2 - 0.01, h, h + 0.02, -D / 2 + SAILLIE_POIGNEE + 0.01, D / 2 - 0.01, 'noir', TEINTES.anthracite);
  a.avec(deplacer(0, h + 0.02, 0), () => electromenager(a, { W, D, H: h }, { ...c, categorie: 'washer', modele: 'll' }));
};

/** Une pile de serviettes pliées. */
function serviettes(a: Atelier, x: number, y: number, z: number, l: number, p: number, n: number) {
  for (let k = 0; k < n; k++) a.boite(x - l / 2, x + l / 2, y + k * 0.045, y + k * 0.045 + 0.044, z - p / 2, z + p / 2, 'linge', [TEINTES.linge, TEINTES.sauge, TEINTES.ecru, TEINTES.argile][k % 4], { r: 0.018, seg: 1, sans: ['bas'] });
}

/** L'ÉTAGÈRE DE SALLE D'EAU : une échelle ouverte, ses serviettes et ses flacons. */
const etagereSdb: Fabrique = (a, { W, D, H }, c) => {
  const bois = c.teinte ?? TEINTES.chene;
  montants(a, W, D, H, 0.028, 'bois', bois);
  const n = Math.max(3, Math.round(H / 0.42));
  for (let k = 0; k < n; k++) {
    const y = 0.12 + (k * (H - 0.18)) / (n - 1);
    a.boite(-W / 2 + 0.006, W / 2 - 0.006, y, y + 0.02, -D / 2 + 0.006, D / 2 - 0.006, 'bois', bois, { r: 0.004 });
    if (k === n - 1) continue;
    if (k === 0) a.boite(-W / 2 + 0.05, W / 2 - 0.05, y + 0.02, y + 0.2, -D / 2 + 0.04, D / 2 - 0.04, 'papier', CORDE, { r: 0.02, seg: 2, sans: ['bas'] });
    else if (k % 2) serviettes(a, 0, y + 0.02, 0, W * 0.68, D * 0.7, 4);
    else [-0.1, 0, 0.09].forEach((x, i) => pot(a, x, y + 0.02, 0, 0.026, [0.16, 0.12, 0.19][i], 'ceramique', [TEINTES.ceramique, TEINTES.sauge, TEINTES.argile][i]));
  }
};

/** LE MEUBLE AU-DESSUS DES WC : deux montants qui l'enjambent, un placard en haut. */
const meubleWc: Fabrique = (a, { W, D, H }, c) => {
  const corps = c.teinte ?? TEINTES.laque;
  const e = 0.03;
  montants(a, W, D, H, e, 'laque', corps);
  const y0 = H * 0.67;
  const zF = -D / 2 + SAILLIE_BOUTON;
  a.boite(-W / 2 + 0.003, W / 2 - 0.003, y0, H - 0.001, zF + 0.019, D / 2 - 0.002, 'laque', corps, { r: 0.004 });
  joint(a, -W / 2 + e + 0.001, W / 2 - e - 0.001, y0 + 0.001, H - 0.002, zF);
  for (const s of [-1, 1]) {
    a.boite(s < 0 ? -W / 2 + e + 0.003 : 0.002, s < 0 ? -0.002 : W / 2 - e - 0.003, y0 + 0.004, H - 0.004, zF, zF + 0.019, 'laque', corps, { r: 0.004, sans: ['arriere'] });
    bouton(a, s * 0.035, y0 + 0.08, zF);
    a.boite(s < 0 ? -W / 2 + 0.006 : W / 2 - 0.024, s < 0 ? -W / 2 + 0.024 : W / 2 - 0.006, 0.12, 0.15, -D / 2 + e, D / 2 - e, 'laque', corps);
  }
  // La tablette ouverte, sous le placard.
  const yT = H * 0.52;
  a.boite(-W / 2 + 0.005, W / 2 - 0.005, yT, yT + 0.018, -D / 2 + 0.005, D / 2 - 0.005, 'bois', TEINTES.chene, { r: 0.003 });
  serviettes(a, -W * 0.2, yT + 0.018, 0, W * 0.36, D * 0.72, 3);
  pot(a, W * 0.2, yT + 0.018, 0, 0.045, 0.1, 'ceramique', TEINTES.sauge);
  a.boite(-W / 2 + e, W / 2 - e, 0.12, 0.15, D / 2 - 0.02, D / 2 - 0.004, 'laque', corps);
};

/** LE PANIER À LINGE : un corps tressé, sa doublure rabattue, du linge qui dépasse. */
const panierLinge: Fabrique = (a, { W, D, H }) => {
  // La chemise passe par-dessus le bord : le panier lui laisse un centimètre.
  const R = W / 2 - 0.011;
  const sz = (D / 2 - 0.011) / R;
  const h = H - 0.09;
  // La tresse : des rangs serrés, un clair, un à l'ombre. Cinq gros bourrelets faisaient un accordéon.
  const n = 13;
  const r = (t: number) => R * (0.82 + 0.16 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5));
  for (let k = 0; k < n; k++) {
    const [y0, y1] = [(k * h * 0.88) / n, ((k + 1) * h * 0.88) / n];
    a.tour([[r(k / n), y0], [r((k + 1) / n), y1]], 0, 0, 'papier', tonDe(CORDE, k % 2 ? 0.9 : 1.02), { seg: 18, sz });
  }
  a.tour([[R * 0.985, h * 0.8, true], [R, h * 0.82], [R, h - 0.004], [R * 0.97, h + 0.006], [R * 0.9, h, true], [R * 0.86, h - 0.05]], 0, 0, 'linge', TEINTES.linge, { seg: 20, sz });
  /*
    LE LINGE EN VRAC : une étoffe froissée qui déborde d'un côté. Deux galets de couleur, l'un
    contre l'autre, ne disaient pas du linge.
  */
  const plis = (t: number, q: number) => 0.5 + 0.5 * Math.sin(t * 3 + q * 5) * Math.cos(t * 5 - q * 3);
  a.drap(16, 4, (i, j) => {
    const [t, q] = [(i / 16) * Math.PI * 2, j / 4];
    const u = q * R * 0.89;
    return [Math.cos(t) * u, h - 0.035 + (H - h + 0.03) * (1 - q ** 2.4) * (0.62 + 0.38 * plis(t, q) * (j ? 1 : 0) + (j ? 0 : 0.3)), Math.sin(t) * u * sz];
  }, 'tissu', TEINTES.ardoiseBleue, (i, j) => 0.55 + 0.55 * plis((i / 16) * Math.PI * 2, j / 4));
  // Une chemise claire jetée par-dessus le bord.
  a.drap(4, 6, (i, j) => {
    const s = j / 6;
    const x = (i / 4 - 0.5) * (0.2 - 0.03 * Math.sin(s * 5)) - R * 0.1;
    const bord = Math.sqrt(Math.max(0.05, 1 - (x / (R * 1.03)) ** 2)) * R * 1.01 * sz;
    const onde = 0.006 * Math.sin(i * 2.4 + s * 4);
    return j < 3 ? [x, h + 0.072 - 0.02 * j + onde + (j === 0 ? 0.01 : 0), -bord * (0.35 + 0.3 * j)] : [x, h + 0.01 - (s - 0.5) * H * 0.42 + (i % 2) * 0.01, -bord - 0.003 - Math.abs(onde)];
  }, 'linge', TEINTES.linge, (i, j) => (i % 2 ? 1 : 0.84) * (j === 2 ? 0.92 : 1));
  for (const s of [-1, 1]) a.boite(s * (R + 0.003) - 0.007, s * (R + 0.003) + 0.007, h * 0.6, h * 0.68, -0.06, 0.06, 'noir', TEINTES.noyer, { r: 0.005 });
};

// --------------------------------------------------------------- le bureau

/** Un piétement d'acier : un montant et son patin, sous un plateau. */
function patin(a: Atelier, x: number, zc: number, p: number, h: number, couleur: string) {
  a.boite(x - 0.035, x + 0.035, 0, 0.03, zc - p / 2, zc + p / 2, 'noir', couleur, { r: 0.008 });
  a.boite(x - 0.04, x + 0.04, 0.03, h * 0.55, zc - 0.03, zc + 0.03, 'noir', couleur, { r: 0.005 });
  a.boite(x - 0.032, x + 0.032, h * 0.55, h, zc - 0.022, zc + 0.022, 'inox', TEINTES.inoxBrosse);
}

/** LE BUREAU D'ANGLE : deux plateaux en L, un caisson sous le retour. */
const bureauAngle: Fabrique = (a, { W, D, H }, c) => {
  const [mat, corps] = facade(c);
  const p = Math.min(0.65, D * 0.5);
  const q = Math.min(0.6, W * 0.42);
  const [xi, zi] = [W / 2 - q, D / 2 - p];
  a.boite(-W / 2, W / 2, H - 0.03, H, zi, D / 2, mat, corps, { r: 0.004 });
  a.boite(xi, W / 2, H - 0.03, H, -D / 2, zi - 0.002, mat, corps, { r: 0.004 });
  const e = 0.035;
  for (const z of [zi + 0.05, D / 2 - 0.05 - e]) a.boite(-W / 2 + 0.05, -W / 2 + 0.05 + e, 0, H - 0.03, z, z + e, 'noir', TEINTES.noir, { r: 0.004 });
  a.boite(-W / 2 + 0.05, -W / 2 + 0.05 + e, H - 0.07, H - 0.0305, zi + 0.05 + e, D / 2 - 0.05 - e, 'noir', TEINTES.noir);
  a.boite(W / 2 - 0.05 - e, W / 2 - 0.05, 0, H - 0.03, D / 2 - 0.05 - e, D / 2 - 0.05, 'noir', TEINTES.noir, { r: 0.004 });
  a.boite(-W / 2 + 0.1, W / 2 - 0.1, H - 0.3, H - 0.05, D / 2 - 0.05, D / 2 - 0.04, mat, corps);
  // Le caisson à tiroirs, au bout du retour, tourné vers celui qui travaille.
  a.avec(composer(deplacer(xi + q / 2, 0, -D / 2 + 0.24), tourner('y', Math.PI / 2)), () => {
    const [w, d, h] = [0.42, q - 0.06, H - 0.032];
    const zF = -d / 2 + SAILLIE_POIGNEE;
    a.boite(-w / 2, w / 2, 0, h, zF + 0.019, d / 2, 'laque', TEINTES.laque, { r: 0.003 });
    tiroirs(a, -w / 2, w / 2, 0.03, h - 0.01, zF, [1, 1, 1.7], TEINTES.laque);
  });
  // L'écran et le clavier disent le poste de travail.
  const xe = -W * 0.06;
  a.boite(xe - 0.27, xe + 0.27, H + 0.0, H + 0.002, D / 2 - p + 0.1, D / 2 - p + 0.24, 'noir', TEINTES.anthracite, { sans: ['bas'] });
};

/** LE BUREAU ASSIS-DEBOUT, levé : deux colonnes télescopiques, sa commande. */
const bureauDebout: Fabrique = (a, { W, D, H }, c) => {
  const [mat, corps] = facade(c);
  a.boite(-W / 2, W / 2, H - 0.028, H, -D / 2, D / 2, mat, corps, { r: [0.02, 0.004, 0.02], seg: 2 });
  const x = W * 0.36;
  for (const s of [-1, 1]) {
    patin(a, s * x, 0, D * 0.86, H - 0.07, TEINTES.noir);
    a.boite(s * x - 0.03, s * x + 0.03, H - 0.07, H - 0.0285, -D * 0.38, D * 0.38, 'noir', TEINTES.noir, { r: 0.004 });
  }
  a.boite(-x, x, H - 0.065, H - 0.03, -0.03, 0.03, 'noir', TEINTES.noir);
  // La commande, sous le bord avant : deux flèches sur un boîtier.
  a.boite(W * 0.24, W * 0.24 + 0.12, H - 0.052, H - 0.0285, -D / 2 + 0.004, -D / 2 + 0.05, 'ecran', TEINTES.ecran, { r: 0.004 });
};

/** L'ARMOIRE DE BUREAU : des classeurs en haut, deux portes de métal en bas. */
const armoireBureau: Fabrique = (a, { W, D, H }, c) => {
  const metal = c.teinte ?? PLASTIQUE;
  const zF = -D / 2 + SAILLIE_POIGNEE;
  const e = 0.02;
  const h = H * 0.46;
  a.boite(-W / 2 + 0.01, W / 2 - 0.01, 0, 0.06, zF + 0.03, D / 2 - 0.01, 'noir', TEINTES.anthracite);
  a.boite(-W / 2, W / 2, 0.06, h, zF + 0.019, D / 2, 'laque', metal, { r: 0.002, sans: ['haut'] });
  portes(a, -W / 2, W / 2, 0.06, h - 0.02, zF, 2, metal, 'laque', h - 0.2);
  for (const x of [-W / 2, W / 2 - e]) a.boite(x, x + e, h, H, zF, D / 2, 'laque', metal, { r: 0.003 });
  a.boite(-W / 2 + e, W / 2 - e, H - e, H, zF, D / 2, 'laque', metal);
  a.boite(-W / 2 + e, W / 2 - e, h, H - e, D / 2 - 0.012, D / 2, 'laque', metal, { sans: ['arriere'] });
  const n = Math.max(2, Math.round((H - h) / 0.36));
  const pas = (H - h - e) / n;
  for (let k = 0; k < n; k++) {
    const y = h + k * pas;
    a.boite(-W / 2 + (k ? e : 0), W / 2 - (k ? e : 0), y - (k ? 0.018 : 0.02), y, zF + (k ? 0.01 : 0.0), D / 2 - 0.012, 'laque', metal);
    // Les classeurs : larges, tous de même hauteur, une étiquette au dos.
    const ep = 0.062;
    const nb = Math.floor(((W - 2 * e) * (k === 1 ? 0.62 : 0.86)) / ep);
    const hC = Math.min(0.29, pas - 0.04);
    for (let j = 0; j < nb; j++) {
      const x = -W / 2 + e + 0.01 + j * ep;
      a.boite(x, x + ep - 0.003, y, y + hC, zF + 0.03, D / 2 - 0.03, 'papier', [TEINTES.livres[2], ENCRE.bleu, TEINTES.livres[4], ENCRE.sauge][Math.floor(((k * 7 + j) % 12) / 3)], { sans: ['bas', 'arriere'] });
      a.polygone([[x + 0.012, y + hC * 0.52, zF + 0.029], [x + ep - 0.015, y + hC * 0.52, zF + 0.029], [x + ep - 0.015, y + hC * 0.86, zF + 0.029], [x + 0.012, y + hC * 0.86, zF + 0.029]], [0, 0, -1], 'papier', TEINTES.linge);
    }
  }
};

/** L'IMPRIMANTE : son capot, sa feuille qui sort, son écran. */
const imprimante: Fabrique = (a, { W, D, H }, c) => {
  const corps = c.teinte ?? TEINTES.laque;
  const zF = -D / 2 + 0.09;
  a.boite(-W / 2, W / 2, 0, H * 0.36, zF, D / 2, 'laque', corps, { r: 0.012, seg: 2 });
  // La fente de sortie, sombre, entre les deux moitiés.
  a.boite(-W / 2 + 0.02, W / 2 - 0.02, H * 0.36, H * 0.56, zF + 0.04, D / 2 - 0.01, 'noir', TEINTES.noir);
  for (const x of [-W / 2, W / 2 - 0.05]) a.boite(x, x + 0.05, H * 0.355, H * 0.57, zF + 0.002, D / 2 - 0.002, 'laque', corps);
  a.boite(-W / 2, W / 2, H * 0.56, H * 0.92, zF, D / 2, 'laque', corps, { r: 0.012, seg: 2 });
  a.boite(-W / 2 + 0.012, W / 2 - 0.012, H * 0.92, H, zF + 0.02, D / 2 - 0.005, 'noir', TEINTES.anthracite, { r: 0.008, seg: 2 });
  // Le bac et la feuille imprimée.
  a.boite(-W * 0.3, W * 0.3, H * 0.3, H * 0.34, -D / 2, zF + 0.02, 'noir', TEINTES.anthracite, { r: 0.005 });
  a.boite(-0.105, 0.105, H * 0.34 + 0.001, H * 0.34 + 0.007, -D / 2 + 0.01, zF + 0.05, 'papier', TEINTES.linge, { sans: ['bas'] });
  for (let k = 0; k < 4; k++) a.boite(-0.08, k === 3 ? 0.01 : 0.08, H * 0.34 + 0.0075, H * 0.34 + 0.008, -D / 2 + 0.024 + k * 0.014, -D / 2 + 0.029 + k * 0.014, 'papier', ENCRE.bleu, { sans: ['bas'] });
  a.boite(-0.05, 0.05, H * 0.64, H * 0.84, zF - 0.002, zF + 0.002, 'ecran', TEINTES.ecran, { sans: ['arriere'] });
};

/** LE TABLEAU BLANC : une plaque émaillée, son cadre, l'auget et ses feutres. */
const tableauBlanc: Fabrique = (a, { W, D, H }, c) => {
  const z = D / 2;
  const alu = c.teinte ?? TEINTES.inoxBrosse;
  a.boite(-W / 2 + 0.004, W / 2 - 0.004, 0.034, H - 0.004, z - 0.014, z - 0.002, 'ceramique', TEINTES.ceramique, { sans: ['arriere'] });
  const b = 0.018;
  for (const [x0, x1, y0, y1] of [[-W / 2, W / 2, 0.03, 0.03 + b], [-W / 2, W / 2, H - b, H], [-W / 2, -W / 2 + b, 0.03 + b, H - b], [W / 2 - b, W / 2, 0.03 + b, H - b]]) a.boite(x0, x1, y0, y1, z - 0.02, z, 'inox', alu, { r: 0.004 });
  const l = Math.min(0.3, W * 0.25);
  a.boite(-l, l, 0, 0.01, -D / 2, z - 0.004, 'inox', alu, { r: 0.004 });
  a.boite(-l, l, 0.01, 0.03, z - 0.018, z - 0.004, 'inox', alu);
  [TEINTES.ardoiseBleue, TEINTES.terreCuite, VERT].forEach((t, k) => a.tube([-l + 0.05 + k * 0.15, 0.019, -D / 2 + 0.014], [-l + 0.16 + k * 0.15, 0.019, -D / 2 + 0.014], 0.008, 0.008, 'laque', t, { seg: 8 }));
  // Un croquis : trois cases et leurs flèches.
  const trait = (x0: number, y0: number, x1: number, y1: number, t: string) => {
    const [dx, dy] = [x1 - x0, y1 - y0];
    const n = Math.hypot(dx, dy) / 0.004;
    const zz = z - 0.0152;
    a.polygone([[x0 - dy / n, y0 + dx / n, zz], [x1 - dy / n, y1 + dx / n, zz], [x1 + dy / n, y1 - dx / n, zz], [x0 + dy / n, y0 - dx / n, zz]], [0, 0, -1], 'papier', t);
  };
  const [u, v] = [W * 0.1, H * 0.12];
  [[-0.28, 0.66], [0.02, 0.66], [0.02, 0.32]].forEach(([fx, fy]) => {
    const [x, y] = [fx * W, fy * H];
    for (const [p, q, r, s] of [[-u, -v, u, -v], [u, -v, u, v], [u, v, -u, v], [-u, v, -u, -v]]) trait(x + p, y + q, x + r, y + s, TEINTES.livres[2]);
  });
  trait(-0.17 * W, 0.66 * H, -0.09 * W, 0.66 * H, TEINTES.livres[4]);
  trait(0.02 * W, 0.53 * H, 0.02 * W, 0.45 * H, TEINTES.livres[4]);
  for (let k = 0; k < 4; k++) trait(0.22 * W, (0.72 - k * 0.09) * H, (0.38 - (k % 2) * 0.05) * W, (0.72 - k * 0.09) * H, TEINTES.livres[1]);
};

// --------------------------------------------------------------- l'entrée

/** Une patère : sa rosace et son crochet rond. */
function patere(a: Atelier, x: number, y: number, z: number, long: number, bois: string) {
  a.tube([x, y, z], [x, y + 0.012, z - long], 0.009, 0.013, 'bois', bois, { seg: 10, bouts: 'haut' });
}
/** Un manteau pendu : des épaules, un corps, deux manches. */
export function manteau(a: Atelier, x: number, y: number, z: number, h: number, couleur: string, l = 1) {
  a.boite(x - 0.13 * l, x + 0.13 * l, y - h, y, z - 0.11, z, 'tissu', couleur, { r: [0.07, 0.09, 0.05], seg: 3 });
  for (const s of [-1, 1]) a.avec(tourner('z', s * 0.09, [x + s * 0.1 * l, y - 0.05, 0]), () => a.boite(x + (s * 0.135 - 0.042) * l, x + (s * 0.135 + 0.042) * l, y - h * 0.82, y - 0.035, z - 0.095, z - 0.015, 'tissu', couleur, { r: [0.04, 0.05, 0.038] }));
}

/** LE VESTIAIRE D'ENTRÉE : panneau à patères, banc, chaussures dessous. */
const vestiaire: Fabrique = (a, { W, D, H }, c) => {
  const [mat, corps] = facade(c);
  const e = 0.02;
  // Le panneau : des lames debout, leurs joints à l'ombre.
  const n = Math.max(3, Math.round(W / 0.14));
  a.boite(-W / 2 + 0.004, W / 2 - 0.004, 0.02, H - e - 0.004, D / 2 - 0.008, D / 2, 'noir', TEINTES.anthracite);
  for (let k = 0; k < n; k++) a.boite(-W / 2 + (k * W) / n + 0.003, -W / 2 + ((k + 1) * W) / n - 0.003, 0.46, H - e, D / 2 - 0.022, D / 2 - 0.006, mat, corps, { r: 0.004, sans: ['arriere'] });
  a.boite(-W / 2, W / 2, H - e, H, D / 2 - 0.26, D / 2, mat, corps, { r: 0.004 });
  for (const x of [-W / 2, W / 2 - e]) {
    a.boite(x, x + e, 0, 0.42, -D / 2 + 0.006, D / 2 - 0.008, mat, corps, { r: 0.003 });
    a.boite(x, x + e, H - 0.2, H - e, D / 2 - 0.2, D / 2 - 0.022, mat, corps, { r: 0.004 });
  }
  a.boite(-W / 2, W / 2, 0.42, 0.44, -D / 2, D / 2 - 0.008, mat, corps, { r: 0.004 });
  a.boite(-W / 2 + e, W / 2 - e, 0.2, 0.215, -D / 2 + 0.02, D / 2 - 0.01, mat, corps);
  a.boite(-W / 2 + 0.01, W / 2 - 0.01, 0.44, 0.485, -D / 2 + 0.01, D / 2 - 0.03, 'tissu', TEINTES.laineGrise, { r: 0.018, seg: 2, sans: ['bas'] });
  const yP = H - 0.32;
  for (let k = 0; k < 4; k++) patere(a, -W / 2 + ((k + 0.5) * W) / 4, yP, D / 2 - 0.022, 0.07, TEINTES.noyer);
  manteau(a, -W * 0.125, yP + 0.01, D / 2 - 0.05, 0.78, TEINTES.ardoiseBleue);
  // Les chaussures : une semelle, une tige.
  for (const [x, y, t] of [[-0.28, 0.215, TEINTES.noyer], [0.12, 0.215, TEINTES.linge], [-0.1, 0.01, TEINTES.anthracite], [0.27, 0.01, TEINTES.terreCuite]] as [number, number, string][]) {
    for (const s of [-0.055, 0.055]) {
      a.boite(x * W + s - 0.042, x * W + s + 0.042, y, y + 0.055, -D / 2 + 0.05, -D / 2 + 0.31, 'tissu', t, { r: [0.03, 0.025, 0.035], sans: ['bas'] });
      a.boite(x * W + s - 0.036, x * W + s + 0.036, y + 0.03, y + 0.1, -D / 2 + 0.2, -D / 2 + 0.31, 'tissu', t, { r: 0.02, sans: ['bas'] });
    }
  }
};

/** LES PATÈRES : une planche au mur, cinq crochets, un chapeau. */
const pateres: Fabrique = (a, { W, D, H }, c) => {
  const [mat, corps] = facade(c);
  a.boite(-W / 2, W / 2, 0, H, D / 2 - 0.022, D / 2, mat, corps, { r: 0.006, seg: 2 });
  const n = Math.max(3, Math.round(W / 0.16));
  const y = H * 0.6;
  for (let k = 0; k < n; k++) {
    const x = -W / 2 + ((k + 0.5) * W) / n;
    a.tube([x, y, D / 2 - 0.022], [x, y, D / 2 - 0.028], 0.02, 0.02, 'noir', TEINTES.anthracite, { seg: 12, bouts: 'haut' });
    a.tube([x, y, D / 2 - 0.028], [x, y - 0.02, -D / 2 + 0.03], 0.007, 0.007, 'noir', TEINTES.anthracite, { seg: 8, bouts: 'aucun' });
    a.tube([x, y - 0.02, -D / 2 + 0.03], [x, y + 0.035, -D / 2 + 0.013], 0.007, 0.011, 'noir', TEINTES.anthracite, { seg: 8 });
  }
};

/** LE PORTE-PARAPLUIES : un fût d'acier ajouré, deux parapluies. */
const porteParapluies: Fabrique = (a, { W, D, H }, c) => {
  const R = Math.min(W, D) / 2;
  const metal = c.teinte ?? TEINTES.anthracite;
  const h = H * 0.62;
  a.tour([[0, 0], [R, 0, true], [R, 0.05], [R - 0.012, 0.05, true], [R - 0.012, 0.012, true], [0, 0.012]], 0, 0, 'noir', metal, { seg: 20 });
  for (let k = 0; k < 10; k++) {
    const t = (k / 10) * Math.PI * 2;
    a.tube([Math.cos(t) * (R - 0.006), 0.05, Math.sin(t) * (R - 0.006)], [Math.cos(t) * (R - 0.006), h - 0.02, Math.sin(t) * (R - 0.006)], 0.004, 0.004, 'noir', metal, { seg: 4, bouts: 'aucun' });
  }
  a.tour([[R - 0.012, h - 0.022, true], [R, h - 0.022, true], [R, h, true], [R - 0.012, h, true], [R - 0.012, h - 0.022, true]], 0, 0, 'noir', metal, { seg: 20 });
  for (const [s, haut, t] of [[-1, H - 0.03, TEINTES.ardoiseBleue], [1, H - 0.1, TEINTES.terreCuite]] as [number, number, string][]) {
    const [b, m]: V3[] = [[s * R * 0.25, 0.02, s * 0.02], [s * R * 0.62, haut - 0.09, -s * 0.03]];
    a.tube(b, [b[0] + (m[0] - b[0]) * 0.12, 0.07, b[2]], 0.004, 0.012, 'noir', TEINTES.noir, { seg: 6 });
    a.tube([b[0] + (m[0] - b[0]) * 0.12, 0.07, b[2]], m, 0.014, 0.03, 'tissu', t, { seg: 10 });
    // La crosse : une tige qui se recourbe.
    let q: V3 = m;
    for (let k = 1; k <= 5; k++) {
      const f = (k / 5) * Math.PI;
      const p: V3 = [m[0] - s * 0.032 * (1 - Math.cos(f)), m[1] + 0.055 + Math.sin(f) * 0.03, m[2]];
      a.tube(q, p, 0.008, 0.008, 'bois', TEINTES.noyer, { seg: 6, bouts: k === 5 ? 'haut' : 'aucun' });
      q = p;
    }
  }
};

// --------------------------------------------------------------- le confort

/** LE RADIATEUR BAIN D'HUILE : ses ailettes, sa commande, ses roulettes. */
const radiateurHuile: Fabrique = (a, { W, D, H }, c) => {
  const corps = c.teinte ?? TEINTES.laque;
  const n = Math.max(5, Math.round((W - 0.1) / 0.048));
  const x0 = -W / 2;
  const pas = (W - 0.09) / n;
  for (let k = 0; k < n; k++) a.boite(x0 + k * pas + 0.006, x0 + (k + 1) * pas - 0.006, 0.08, H, -D * 0.32, D * 0.32, 'laque', corps, { r: [0.012, 0.05, 0.05], seg: 2 });
  for (const y of [0.13, H - 0.07]) a.tube([x0 + 0.02, y, 0], [W / 2 - 0.09, y, 0], 0.03, 0.03, 'laque', corps, { seg: 10 });
  a.boite(W / 2 - 0.09, W / 2, 0.08, H - 0.01, -D * 0.34, D * 0.34, 'laque', corps, { r: 0.02, seg: 2 });
  a.tube([W / 2 - 0.045, H * 0.72, -D * 0.34], [W / 2 - 0.045, H * 0.72, -D * 0.34 - 0.02], 0.024, 0.022, 'noir', TEINTES.anthracite, { seg: 14 });
  for (const x of [x0 + 0.07, W / 2 - 0.05]) {
    a.boite(x - 0.018, x + 0.018, 0.05, 0.08, -D / 2 + 0.01, D / 2 - 0.01, 'noir', TEINTES.anthracite, { r: 0.006 });
    for (const s of [-1, 1]) a.tube([x - 0.014, 0.027, s * (D / 2 - 0.028)], [x + 0.014, 0.027, s * (D / 2 - 0.028)], 0.027, 0.027, 'noir', TEINTES.noir, { seg: 10 });
  }
};

/** LE VENTILATEUR SUR PIED : sa cage, ses trois pales, son socle rond. */
const ventilateur: Fabrique = (a, { W, D, H }, c) => {
  const corps = c.teinte ?? TEINTES.laque;
  const R = W / 2 - 0.004;
  const y = H - R - 0.004;
  a.tour([[0, 0], [R * 0.82, 0, true], [R * 0.82, 0.012], [R * 0.7, 0.028], [0.03, 0.04], [0, 0.04]], 0, 0, 'laque', corps, { seg: 22, sz: Math.min(1, (D / 2 - 0.002) / (R * 0.82)) });
  a.tube([0, 0.035, 0.03], [0, y, 0.03], 0.016, 0.012, 'laque', corps, { seg: 10 });
  a.avec(composer(deplacer(0, y, -0.02), tourner('x', -Math.PI / 2)), () => {
    // Couché : l'axe des pales monte. La cage est faite de cercles et de rayons.
    for (const [r, h, e] of [[R, 0, 0.006], [R * 0.72, 0.045, 0.0028], [R * 0.42, 0.058, 0.0028]]) a.tour(r === R ? [[r - e, h - e, true], [r, h], [r - e, h + e, true], [r - 2 * e, h], [r - e, h - e, true]] : [[r - 2 * e, h, true], [r, h - e, true], [r, h + e, true], [r - 2 * e, h, true]], 0, 0, 'laque', corps, { seg: 24 });
    for (let k = 0; k < 14; k++) {
      const t = (k / 14) * Math.PI * 2;
      const p = (r: number, h: number): V3 => [Math.cos(t) * r, h, Math.sin(t) * r];
      a.tube(p(R - 0.006, 0), p(R * 0.72, 0.045), 0.0018, 0.0018, 'laque', corps, { seg: 3, bouts: 'aucun' });
      a.tube(p(R * 0.72, 0.045), p(0.03, 0.062), 0.0018, 0.0018, 'laque', corps, { seg: 3, bouts: 'aucun' });
    }
    a.tour([[0, -0.1], [0.05, -0.1, true], [0.055, -0.03], [0.045, 0, true], [0.03, 0.02], [0, 0.024]], 0, 0, 'laque', corps, { seg: 16 });
    a.tour([[0.038, 0.058, true], [0.042, 0.066], [0, 0.072]], 0, 0, 'inox', TEINTES.inox, { seg: 16 });
    for (let k = 0; k < 3; k++) {
      a.avec(composer(tourner('y', (k * Math.PI * 2) / 3), tourner('x', 0.32)), () => a.boite(0.03, R * 0.86, 0, 0.004, -R * 0.24, R * 0.24, 'noir', TEINTES.grisAppareil, { r: [R * 0.2, 0, R * 0.2], seg: 3 }));
    }
  });
};

/** LE CLIMATISEUR MOBILE : une colonne sur roulettes, son volet d'air et sa gaine. */
const climMobile: Fabrique = (a, { W, D, H }, c) => {
  const corps = c.teinte ?? TEINTES.laque;
  const p = D * 0.72;
  const [z0, z1] = [-D / 2 + 0.002, -D / 2 + p];
  for (const x of [-W / 2 + 0.05, W / 2 - 0.05]) for (const z of [z0 + 0.05, z1 - 0.05]) roulette(a, x, z, 0.05);
  a.boite(-W / 2, W / 2, 0.05, H, z0, z1, 'laque', corps, { r: [0.05, 0.03, 0.05], seg: 3 });
  // Le volet du haut, ouvert vers l'avant ; la grille du bas.
  a.boite(-W / 2 + 0.05, W / 2 - 0.05, H * 0.8, H * 0.9, z0 - 0.0008, z0 + 0.004, 'noir', TEINTES.noir, { sans: ['arriere'] });
  for (let k = 0; k < 3; k++) a.boite(-W / 2 + 0.055, W / 2 - 0.055, H * 0.81 + k * 0.026, H * 0.81 + k * 0.026 + 0.006, z0 - 0.002, z0, 'laque', corps, { sans: ['arriere'] });
  for (let k = 0; k < 7; k++) a.boite(-W / 2 + 0.06, W / 2 - 0.06, H * 0.2 + k * 0.03, H * 0.2 + k * 0.03 + 0.012, z0 - 0.0008, z0 + 0.002, 'noir', TEINTES.grisAppareil, { sans: ['arriere'] });
  a.boite(-0.07, 0.07, H, H + 0.003, z0 + 0.06, z0 + 0.12, 'ecran', TEINTES.ecran, { sans: ['bas'] });
  // La gaine annelée, qui part vers la fenêtre.
  const y = H * 0.62;
  const zz = z1 - 0.01;
  for (let k = 0; k < 5; k++) {
    const l = (D / 2 - zz) / 5;
    a.tube([0, y, zz + k * l], [0, y, zz + (k + 0.6) * l], 0.055, 0.066, 'laque', PLASTIQUE, { seg: 14, bouts: 'aucun' });
    a.tube([0, y, zz + (k + 0.6) * l], [0, y, zz + (k + 1) * l - 0.001], 0.066, 0.055, 'laque', PLASTIQUE, { seg: 14, bouts: 'aucun' });
  }
};

/** LA CHAUDIÈRE MURALE : son capot, son bandeau, ses tuyaux dessous. */
const chaudiere: Fabrique = (a, { W, D, H }, c) => {
  const corps = c.teinte ?? TEINTES.laque;
  const y = Math.min(0.12, H * 0.16);
  a.boite(-W / 2, W / 2, y, H, -D / 2 + 0.004, D / 2, 'laque', corps, { r: [0.018, 0.014, 0.018], seg: 2 });
  joint(a, -W / 2 + 0.02, W / 2 - 0.02, y + H * 0.2, y + H * 0.2 + 0.004, -D / 2 - 0.0013);
  a.boite(-0.075, 0.075, y + 0.045, y + 0.105, -D / 2, -D / 2 + 0.006, 'ecran', TEINTES.ecran, { r: 0.004, sans: ['arriere'] });
  for (const s of [-1, 1]) a.tube([s * 0.12, y + 0.075, -D / 2 + 0.005], [s * 0.12, y + 0.075, -D / 2 - 0.0], 0.016, 0.016, 'inox', TEINTES.inoxBrosse, { seg: 14 });
  for (let k = 0; k < 5; k++) {
    const x = -W * 0.32 + (k * W * 0.64) / 4;
    a.tube([x, 0, D * 0.12], [x, y + 0.01, D * 0.12], 0.009, 0.009, 'noir', '#B77A55', { seg: 8, bouts: 'bas' });
    a.tube([x, y * 0.5, D * 0.12], [x, y * 0.5, D * 0.12 - 0.028], 0.006, 0.006, 'inox', TEINTES.inox, { seg: 6 });
  }
};

// ------------------------------------------------- la buanderie et le garage

/** LE BAC À LAVER : une cuve profonde sur son meuble, une planche à frotter. */
const bacLaver: Fabrique = (a, { W, D, H }, c) => {
  const corps = c.teinte ?? TEINTES.laque;
  const hB = 0.3;
  const zF = -D / 2 + SAILLIE_POIGNEE;
  a.boite(-W / 2 + 0.02, W / 2 - 0.02, 0, 0.08, zF + 0.05, D / 2 - 0.01, 'noir', TEINTES.anthracite);
  a.boite(-W / 2 + 0.01, W / 2 - 0.01, 0.08, H - hB, zF + 0.019, D / 2 - 0.005, 'laque', corps, { r: 0.003 });
  portes(a, -W / 2 + 0.01, W / 2 - 0.01, 0.08, H - hB, zF, W > 0.5 ? 2 : 1, corps, 'laque', H - hB - 0.13);
  const cer = TEINTES.ceramique;
  const b = 0.035;
  a.boite(-W / 2, W / 2, H - hB, H - 0.001, -D / 2, D / 2, 'ceramique', cer, { r: [0.03, 0, 0.03], seg: 3, sans: ['haut'] });
  const [x0, x1, z0, z1] = [-W / 2 + b, W / 2 - b, -D / 2 + b, D / 2 - 0.09];
  for (const [u0, u1, v0, v1] of [[-W / 2 + 0.01, W / 2 - 0.01, -D / 2, z0], [-W / 2 + 0.01, W / 2 - 0.01, z1, D / 2], [-W / 2, x0, z0, z1], [x1, W / 2, z0, z1]]) a.polygone([[u0, H, v0], [u1, H, v0], [u1, H, v1], [u0, H, v1]], [0, 1, 0], 'ceramique', cer);
  a.boite(x0, x1, H - hB + 0.02, H - 0.0005, z0, z1, 'ceramique', cer, { r: 0.04, seg: 2, dedans: true, sans: ['haut'] });
  coinsDeCuve(a, x0, x1, z0, z1, 0.04, 2, H - 0.0004, 'ceramique', cer);
  // La planche à frotter, penchée dans la cuve.
  a.avec(tourner('x', 0.42, [0, H - hB + 0.03, z0 + 0.05]), () => {
    a.boite(x0 + 0.05, x0 + 0.27, H - hB + 0.03, H + 0.004, z0 + 0.05, z0 + 0.066, 'bois', TEINTES.chene, { r: 0.005 });
    for (let k = 0; k < 6; k++) a.boite(x0 + 0.07, x0 + 0.25, H - hB + 0.09 + k * 0.03, H - hB + 0.1 + k * 0.03, z0 + 0.044, z0 + 0.05, 'bois', TEINTES.chene, { sans: ['arriere'] });
  });
  robinet(a, W * 0.12, H, D / 2 - 0.045, 0.2, 0.2);
};

/** L'ÉTENDOIR : deux ailes, ses fils, du linge qui sèche. */
const etendoir: Fabrique = (a, { W, D, H }) => {
  const acier = TEINTES.laque;
  const [z, y, r] = [D / 2 - 0.012, H - 0.02, 0.009];
  const xm = W * 0.27;
  // Le cadre du milieu, les deux ailes relevées, les pieds en croix.
  for (const s of [-1, 1]) {
    a.tube([-xm, y, s * z], [xm, y, s * z], r, r, 'laque', acier, { seg: 8 });
    for (const k of [-1, 1]) {
      a.tube([k * xm, y, s * z], [k * (W / 2 - 0.012), H - 0.011, s * z], r, r, 'laque', acier, { seg: 8 });
      a.tube([k * xm * 1.2, 0.012, s * z], [-k * xm * 0.92, y, s * (z - 0.02)], r, r, 'laque', acier, { seg: 8 });
    }
  }
  for (const x of [-W / 2 + 0.012, -xm, xm, W / 2 - 0.012]) a.tube([x, Math.abs(x) > xm + 0.01 ? H - 0.011 : y, -z], [x, Math.abs(x) > xm + 0.01 ? H - 0.011 : y, z], r, r, 'laque', acier, { seg: 8 });
  for (const s of [-1, 1]) a.tube([s * xm * 1.2, 0.012, -z], [s * xm * 1.2, 0.012, z], r, r, 'laque', acier, { seg: 8 });
  const n = Math.max(7, Math.round(W / 0.14));
  for (let k = 1; k < n; k++) {
    const x = -W / 2 + (k * W) / n;
    a.tube([x, y + 0.003, -z], [x, y + 0.003, z], 0.0022, 0.0022, 'inox', TEINTES.inox, { seg: 4, bouts: 'aucun' });
  }
  // Le linge : plié sur un fil, il retombe de part et d'autre.
  const linge = (k: number, t: string, z0: number, z1: number, chute: number) => {
    const x = -W / 2 + (k * W) / n;
    const l: [number, number][] = [[-0.03, y - chute], [-0.026, y - chute * 0.5], [-0.016, y - 0.01], [0, y + 0.01], [0.016, y - 0.01], [0.026, y - chute * 0.45], [0.03, y - chute * 0.86]];
    a.drap(6, 4, (i, j) => [x + l[i][0], l[i][1] + (i % 6 ? 0 : 0.012 * Math.sin(j * 2)), z0 + ((z1 - z0) * j) / 4], 'tissu', t);
  };
  linge(1, TEINTES.linge, -z + 0.06, z - 0.05, 0.5);
  linge(3, TEINTES.ardoiseBleue, -z + 0.05, 0.04, 0.42);
  linge(5, TEINTES.argile, -0.06, z - 0.05, 0.36);
  linge(n - 3, TEINTES.linge, -z + 0.05, z - 0.08, 0.34);
  linge(n - 1, TEINTES.sauge, -z + 0.06, z - 0.05, 0.55);
};

/** LA PLANCHE À REPASSER : son plateau en pointe, ses jambes croisées, le fer. */
const planche: Fabrique = (a, { W, D, H }, c) => {
  const y = H - 0.13;
  const R = D / 2;
  const contour: [number, number][] = [[W / 2 - 0.02, -R + 0.02], [W / 2, -R + 0.05], [W / 2, R - 0.05], [W / 2 - 0.02, R - 0.02], [0, R], [-W * 0.22, R * 0.92], [-W * 0.38, R * 0.62], [-W * 0.47, R * 0.3], [-W / 2, 0], [-W * 0.47, -R * 0.3], [-W * 0.38, -R * 0.62], [-W * 0.22, -R * 0.92], [0, -R]];
  decoupe(a, contour, y - 0.03, y, 'tissu', c.teinte ?? TEINTES.ardoiseBleue, { rond: true, bas: true });
  const r = 0.011;
  for (const s of [-1, 1]) {
    a.tube([s * W * 0.34, 0.013, -R + 0.03], [-s * W * 0.24, y - 0.03, -0.03], r, r, 'laque', TEINTES.laque, { seg: 8 });
    a.tube([s * W * 0.34, 0.013, R - 0.03], [-s * W * 0.24, y - 0.03, 0.03], r, r, 'laque', TEINTES.laque, { seg: 8 });
    a.tube([s * W * 0.34, 0.013, -R + 0.01], [s * W * 0.34, 0.013, R - 0.01], r, r, 'laque', TEINTES.laque, { seg: 8 });
  }
  // Le fer, à plat : semelle en pointe, corps, poignée.
  const f = (k: number): [number, number][] => [[0.1, -0.055], [0.1, 0.055], [-0.02, 0.055], [-0.1, 0.022], [-0.13, 0], [-0.1, -0.022], [-0.02, -0.055]].map(([x, z]) => [W * 0.26 + x * k, z * k]);
  decoupe(a, f(1), y + 0.001, y + 0.012, 'inox', TEINTES.inox);
  decoupe(a, f(0.92), y + 0.012, y + 0.055, 'laque', TEINTES.terreCuite, { rond: true });
  const [x0, x1] = [W * 0.26 - 0.06, W * 0.26 + 0.075];
  a.tube([x0, y + 0.05, 0], [x0 + 0.02, H - 0.014, 0], 0.012, 0.012, 'laque', TEINTES.terreCuite, { seg: 8 });
  a.tube([x0 + 0.015, H - 0.014, 0], [x1, H - 0.02, 0], 0.013, 0.013, 'noir', TEINTES.anthracite, { seg: 8 });
  a.tube([x1 - 0.01, y + 0.05, 0], [x1 - 0.005, H - 0.02, 0], 0.013, 0.012, 'laque', TEINTES.terreCuite, { seg: 8 });
};

/** L'ÉTAGÈRE MÉTALLIQUE : quatre cornières, cinq tablettes, des cartons et des bacs. */
const etagereMetal: Fabrique = (a, { W, D, H }, c) => {
  const acier = c.teinte ?? TEINTES.inoxBrosse;
  const e = 0.035;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const [x, z] = [sx * W / 2, sz * D / 2];
      // Une cornière : deux ailes de tôle, à angle droit.
      a.boite(x, x - sx * e, 0, H, z, z - sz * 0.003, 'inox', acier);
      a.boite(x, x - sx * 0.003, 0, H, z - sz * 0.003, z - sz * e, 'inox', acier);
    }
  }
  const n = Math.max(3, Math.round(H / 0.42) + 1);
  for (let k = 0; k < n; k++) {
    const y = 0.09 + (k * (H - 0.12)) / (n - 1);
    a.boite(-W / 2 + 0.004, W / 2 - 0.004, y - 0.03, y, -D / 2 + 0.004, D / 2 - 0.004, 'inox', acier, { r: 0.003 });
    if (k === n - 1) continue;
    const place = (H - 0.12) / (n - 1) - 0.07;
    if (k % 2 === 0) {
      a.boite(-W * 0.42, -W * 0.04, y, y + Math.min(0.28, place), -D * 0.4, D * 0.4, 'papier', CARTON, { r: 0.004, sans: ['bas'] });
      a.boite(-W * 0.42 - 0.0005, -W * 0.04 + 0.0005, y + 0.12, y + 0.16, -D * 0.4 - 0.0008, D * 0.4 + 0.0008, 'papier', TEINTES.livres[3], { sans: ['bas', 'haut'] });
      a.boite(W * 0.04, W * 0.34, y, y + Math.min(0.2, place), -D * 0.36, D * 0.36, 'papier', CARTON, { r: 0.004, sans: ['bas'] });
    } else {
      for (const [x, t] of [[-W * 0.22, TEINTES.ardoiseBleue], [W * 0.2, PLASTIQUE]] as [number, string][]) {
        a.boite(x - W * 0.17, x + W * 0.17, y, y + Math.min(0.22, place), -D * 0.4, D * 0.4, 'laque', t, { r: 0.02, seg: 2, sans: ['bas'] });
        a.boite(x - W * 0.18, x + W * 0.18, y + Math.min(0.22, place), y + Math.min(0.245, place + 0.025), -D * 0.42, D * 0.42, 'noir', TEINTES.anthracite, { r: 0.008 });
      }
    }
  }
};

/** L'ÉTABLI : un plateau épais, un étau, des tiroirs, un panneau à outils. */
const etabli: Fabrique = (a, { W, D, H }, c) => {
  const acier = c.teinte ?? TEINTES.ardoiseBleue;
  const y = Math.min(0.9, H * 0.64);
  const e = 0.05;
  for (const x of [-W / 2 + 0.03, W / 2 - 0.03 - e]) for (const z of [-D / 2 + 0.05, D / 2 - 0.02 - e]) a.boite(x, x + e, 0, y - 0.05, z, z + e, 'laque', acier, { r: 0.004 });
  a.boite(-W / 2, W / 2, y - 0.05, y, -D / 2 + 0.02, D / 2, 'bois', TEINTES.noyerClair, { r: 0.006 });
  a.boite(-W / 2 + 0.04, W / 2 - 0.04, 0.16, 0.19, -D / 2 + 0.06, D / 2 - 0.03, 'laque', acier, { r: 0.004 });
  a.boite(W * 0.12, W / 2 - 0.09, 0.42, y - 0.051, -D / 2 + 0.05 + 0.019, D / 2 - 0.08, 'laque', acier);
  tiroirs(a, W * 0.12, W / 2 - 0.09, 0.42, y - 0.055, -D / 2 + 0.05, [1, 1], acier);
  // La caisse à outils, dessous.
  a.boite(-W * 0.36, -W * 0.08, 0.19, 0.36, -D * 0.22, D * 0.2, 'laque', TEINTES.terreCuite, { r: 0.012, seg: 2 });
  a.tube([-W * 0.3, 0.4, 0], [-W * 0.14, 0.4, 0], 0.01, 0.01, 'noir', TEINTES.noir, { seg: 8 });
  for (const x of [-W * 0.3, -W * 0.14]) a.tube([x, 0.35, 0], [x, 0.4, 0], 0.007, 0.007, 'noir', TEINTES.noir, { seg: 6 });
  // L'étau, à gauche, au bord.
  const xe = -W * 0.36;
  a.boite(xe - 0.05, xe + 0.05, y, y + 0.03, -D / 2 + 0.05, -D / 2 + 0.2, 'noir', TEINTES.anthracite, { r: 0.006 });
  for (const [z, l] of [[-D / 2 + 0.05, 0.03], [-D / 2 + 0.115, 0.05]]) a.boite(xe - 0.06, xe + 0.06, y + 0.03, y + 0.11, z, z + l, 'noir', TEINTES.anthracite, { r: 0.008 });
  a.tube([xe, y + 0.065, -D / 2 + 0.05], [xe, y + 0.065, -D / 2 + 0.006], 0.01, 0.01, 'inox', TEINTES.inox, { seg: 8 });
  a.tube([xe - 0.06, y + 0.065, -D / 2 + 0.012], [xe + 0.06, y + 0.065, -D / 2 + 0.012], 0.005, 0.005, 'inox', TEINTES.inox, { seg: 6 });
  // Le panneau et ses outils pendus : marteau, scie, tournevis, clés.
  if (H - y < 0.2) return;
  a.boite(-W / 2 + 0.02, W / 2 - 0.02, y + 0.06, H, D / 2 - 0.018, D / 2, 'laque', TEINTES.pierre, { r: 0.004 });
  const zP = D / 2 - 0.02;
  const [yb, yh] = [y + 0.1, H - 0.05];
  a.tube([-W * 0.36, yb, zP - 0.012], [-W * 0.36, yh - 0.03, zP - 0.012], 0.011, 0.009, 'bois', TEINTES.noyer, { seg: 8 });
  a.boite(-W * 0.36 - 0.05, -W * 0.36 + 0.045, yh - 0.035, yh, zP - 0.026, zP, 'noir', TEINTES.anthracite, { r: 0.005 });
  a.bloc([[-W * 0.24, yb + 0.12, zP - 0.006], [W * 0.0, yb + 0.16, zP - 0.006], [W * 0.0, yb + 0.16, zP - 0.002], [-W * 0.24, yb + 0.12, zP - 0.002], [-W * 0.24, yb + 0.24, zP - 0.006], [W * 0.0, yb + 0.2, zP - 0.006], [W * 0.0, yb + 0.2, zP - 0.002], [-W * 0.24, yb + 0.24, zP - 0.002]], 'inox', TEINTES.inox);
  a.boite(-W * 0.24 - 0.1, -W * 0.24, yb + 0.11, yb + 0.25, zP - 0.02, zP - 0.001, 'bois', TEINTES.noyer, { r: 0.012, seg: 2 });
  for (let k = 0; k < 3; k++) {
    const x = W * 0.1 + k * 0.065;
    a.tube([x, yh - 0.1, zP - 0.014], [x, yh, zP - 0.014], 0.013, 0.011, 'laque', [TEINTES.terreCuite, JAUNE, VERT][k], { seg: 8 });
    a.tube([x, yh - 0.1, zP - 0.014], [x, yh - 0.22, zP - 0.014], 0.004, 0.004, 'inox', TEINTES.inox, { seg: 6 });
  }
  for (let k = 0; k < 4; k++) a.boite(W * 0.29 + k * 0.045, W * 0.29 + k * 0.045 + 0.016, yh - 0.12 - k * 0.03, yh, zP - 0.008, zP - 0.002, 'inox', TEINTES.inox, { sans: ['arriere'] });
};

/** LE BALLON THERMODYNAMIQUE : une cuve sur socle, son module d'air au-dessus. */
const ballonThermo: Fabrique = (a, { W, D, H }, c) => {
  const corps = c.teinte ?? TEINTES.laque;
  const R = Math.min(W, D) / 2;
  const h = H * 0.7;
  a.tour([[0, 0.012], [R * 0.86, 0.012, true], [R * 0.86, 0.06], [R - 0.012, 0.06, true], [R - 0.004, 0.08], [R - 0.004, h - 0.02], [R - 0.012, h, true], [0, h]], 0, 0, 'laque', corps, { seg: 32 });
  a.tour([[0, 0], [R * 0.7, 0, true], [R * 0.7, 0.012, true], [0, 0.012]], 0, 0, 'noir', TEINTES.anthracite, { seg: 20 });
  a.tour([[R - 0.02, h, true], [R - 0.02, h + 0.014, true]], 0, 0, 'noir', TEINTES.anthracite, { seg: 32 });
  a.tour([[R - 0.004, h + 0.014, true], [R, h + 0.03], [R, H - 0.09], [R - 0.02, H - 0.05], [R - 0.05, H - 0.045, true], [0, H - 0.045]], 0, 0, 'laque', TEINTES.grisAppareil, { seg: 32 });
  // Les deux bouches d'air, dessus ; la commande, devant.
  for (const s of [-1, 1]) {
    a.tour([[0.08, H - 0.05, true], [0.082, H, true], [0.07, H, true], [0.068, H - 0.03, true], [0, H - 0.03]], s * R * 0.45, 0, 'noir', TEINTES.noir, { seg: 18 });
  }
  a.boite(-0.075, 0.075, h + 0.06, h + 0.15, -R - 0.012, -R + 0.05, 'ecran', TEINTES.ecran, { r: 0.008 });
  for (const y of [0.35, 0.55]) a.tube([R * 0.55, y, R * 0.7], [R * 0.55, y, D / 2 - 0.002], 0.012, 0.012, 'noir', '#B77A55', { seg: 8 });
};

/** LA POMPE À CHALEUR, unité extérieure : son hélice derrière sa grille. */
const pompeAChaleur: Fabrique = (a, { W, D, H }, c) => {
  const corps = c.teinte ?? TEINTES.laque;
  const y0 = 0.09;
  const zF = -D / 2 + 0.02;
  for (const x of [-W * 0.34, W * 0.34]) a.boite(x - 0.05, x + 0.05, 0, y0, -D / 2 + 0.02, D / 2 - 0.02, 'noir', TEINTES.anthracite, { r: 0.008 });
  a.boite(-W / 2, W / 2, y0, H, zF, D / 2, 'laque', corps, { r: 0.018, seg: 2 });
  const R = Math.min((H - y0) * 0.42, W * 0.34);
  const [xc, yc] = [-W / 2 + R + 0.05, (H + y0) / 2];
  a.avec(composer(deplacer(xc, yc, zF - 0.0005), tourner('x', -Math.PI / 2)), () => {
    a.tour([[R, 0, true], [0, 0.0006]], 0, 0, 'noir', TEINTES.noir, { seg: 32 });
    for (let k = 0; k < 3; k++) a.avec(tourner('y', (k * Math.PI * 2) / 3), () => a.boite(0.04, R * 0.92, 0.0012, 0.003, -R * 0.26, R * 0.16, 'noir', TEINTES.grisAppareil, { r: [R * 0.18, 0, R * 0.18], seg: 3 }));
    for (let k = 0; k < 5; k++) {
      const r = R * (0.22 + k * 0.195);
      a.tour([[r - 0.004, 0.013, true], [r, 0.016], [r + 0.004, 0.013, true]].reverse() as [number, number, boolean?][], 0, 0, 'laque', TEINTES.pierre, { seg: 32 });
    }
    for (let k = 0; k < 4; k++) a.avec(tourner('y', (k * Math.PI) / 4), () => a.boite(-R, R, 0.0135, 0.0155, -0.003, 0.003, 'laque', TEINTES.pierre));
    a.tour([[0.045, 0.012, true], [0.045, 0.018], [0, 0.0195]], 0, 0, 'laque', corps, { seg: 16 });
  });
  joint(a, W * 0.27, W * 0.27 + 0.004, y0 + 0.02, H - 0.02, zF - 0.0055);
  for (let k = 0; k < 6; k++) a.boite(W * 0.33, W / 2 - 0.05, H - 0.12 - k * 0.032, H - 0.108 - k * 0.032, zF - 0.0008, zF + 0.002, 'noir', TEINTES.grisAppareil, { sans: ['arriere'] });
};

/** LE VÉLO : deux roues à rayons, un cadre, la selle, le guidon. */
const velo: Fabrique = (a, { W, D, H }, c) => {
  const cadre = c.teinte ?? TEINTES.sauge;
  const R = Math.min(0.345, W * 0.198);
  const [xa, xr] = [-W / 2 + R, W / 2 - R];
  roue(a, xa, R, 0, R, 0.032, 'z', { rayons: 8, seg: 22 });
  roue(a, xr, R, 0, R, 0.032, 'z', { rayons: 8, seg: 22 });
  const T = (p: V3, q: V3, r = 0.016, t = cadre) => a.tube(p, q, r, r, 'laque', t, { seg: 8 });
  const boitier: V3 = [W * 0.045, R * 0.82, 0];
  const selle: V3 = [W * 0.12, H * 0.75, 0];
  const direction: V3 = [xa + W * 0.115, H * 0.77, 0];
  const bas: V3 = [xa + W * 0.09, H * 0.62, 0];
  T(boitier, selle);
  T([selle[0] - 0.006, selle[1] - 0.05, 0], [direction[0], direction[1] - 0.03, 0]);
  T(boitier, bas, 0.02);
  T(bas, direction, 0.02);
  for (const s of [-1, 1]) {
    T([xr, R, s * 0.045], [boitier[0], boitier[1], s * 0.022], 0.009);
    T([xr, R, s * 0.045], [selle[0], selle[1] - 0.05, s * 0.012], 0.008);
    T([xa, R, s * 0.045], [bas[0], bas[1], s * 0.02], 0.01);
    // Les manivelles et leurs pédales.
    const bout: V3 = [boitier[0] + s * 0.1, boitier[1] - s * 0.13, s * 0.075];
    a.tube([boitier[0], boitier[1], s * 0.05], bout, 0.008, 0.008, 'inox', TEINTES.inox, { seg: 6 });
    a.boite(bout[0] - 0.045, bout[0] + 0.045, bout[1] - 0.012, bout[1] + 0.012, bout[2] - (s < 0 ? 0.09 : 0), bout[2] + (s < 0 ? 0 : 0.09), 'noir', TEINTES.noir, { r: 0.005 });
  }
  a.avec(composer(deplacer(boitier[0], boitier[1], -0.045), tourner('x', Math.PI / 2)), () => a.tour([[0.07, -0.002, true], [0.09, -0.002, true], [0.09, 0.002, true], [0.07, 0.002, true], [0.07, -0.002, true]], 0, 0, 'noir', TEINTES.anthracite, { seg: 20 }));
  a.tube(selle, [selle[0] + 0.012, H * 0.86, 0], 0.012, 0.012, 'inox', TEINTES.inox, { seg: 8 });
  decoupe(a, [[selle[0] + 0.13, -0.07], [selle[0] + 0.15, 0], [selle[0] + 0.13, 0.07], [selle[0] + 0.03, 0.05], [selle[0] - 0.12, 0.018], [selle[0] - 0.13, 0], [selle[0] - 0.12, -0.018], [selle[0] + 0.03, -0.05]], H * 0.86, H * 0.905, 'noir', TEINTES.noyer, { rond: true, bas: true });
  // Le guidon : potence, cintre, poignées tirées vers le cycliste.
  const g: V3 = [direction[0] + 0.02, H - 0.05, 0];
  a.tube(direction, g, 0.012, 0.012, 'inox', TEINTES.inox, { seg: 8 });
  for (const s of [-1, 1]) {
    const m: V3 = [g[0] - 0.02, H - 0.014, s * D * 0.28];
    a.tube([g[0], g[1], 0], m, 0.011, 0.011, 'inox', TEINTES.inox, { seg: 8 });
    a.tube(m, [g[0] + 0.12, H - 0.016, s * (D / 2 - 0.014)], 0.011, 0.014, 'noir', TEINTES.noyer, { seg: 8 });
  }
};

/** LA VOITURE : une compacte d'aujourd'hui, sa caisse galbée et ses vitres sombres. */
const voiture: Fabrique = (a, { W, D, H }, c) => {
  const teinte = c.teinte ?? PLASTIQUE;
  const vitre = (pts: V3[], n: V3) => a.polygone(pts, n, 'ecran', TEINTES.hublot);
  const b = W / 2 - 0.012;
  // La caisse : un avant court et haut, une ceinture qui monte un peu, un arrière droit.
  const profil: [number, number, number, number][] = [
    // z (part de la longueur), hauteur du dessus, bas de caisse, part de la largeur
    [-0.5, 0.52, 0.17, 0.83], [-0.493, 0.6, 0.155, 0.89], [-0.468, 0.635, 0.14, 0.95], [-0.38, 0.665, 0.13, 0.985], [-0.27, 0.69, 0.13, 1], [0.1, 0.69, 0.13, 1], [0.38, 0.7, 0.13, 0.985], [0.468, 0.69, 0.14, 0.95], [0.493, 0.65, 0.155, 0.9], [0.5, 0.56, 0.17, 0.84],
  ];
  const demi: [number, number][] = [[0.93, 0], [0.99, 0.25], [1, 0.6], [0.975, 0.85], [0.9, 0.965], [0.6, 1.0]];
  const travers = [...demi.map(([x, y]): [number, number] => [-x, y]), [0, 1.01] as [number, number], ...demi.slice().reverse()];
  const caisse = (i: number, j: number): V3 => {
    const [z, y1, y0, l] = profil[j];
    const [x, y] = travers[i];
    return [x * b * l, H * (y0 + (y1 - y0) * y), z * (D - 0.03)];
  };
  a.drap(travers.length - 1, profil.length - 1, caisse, 'laque', teinte);
  for (const [j, s] of [[0, -1], [profil.length - 1, 1]]) a.polygone(travers.map((_, i) => caisse(i, j)), [0, 0, s], 'laque', teinte);
  a.boite(-b * 0.9, b * 0.9, H * 0.12, H * 0.17, -D * 0.44, D * 0.44, 'noir', TEINTES.noir);

  // L'habitacle : peint, le pare-brise couché, le toit en arc, le hayon presque droit. Les vitres se posent dessus.
  const arc: [number, number][] = [[-0.3, 0.675], [-0.19, 0.84], [-0.095, 0.945], [0.02, 0.99], [0.19, 0.985], [0.36, 0.94], [0.435, 0.81], [0.475, 0.68]];
  const dessus = (z: number) => {
    const k = Math.max(1, arc.findIndex(([q]) => q >= z - 1e-9));
    const [[z0, y0], [z1, y1]] = [arc[k - 1], arc[k]];
    return y0 + ((y1 - y0) * (z - z0)) / (z1 - z0);
  };
  const ceinture = 0.665;
  /** Le flanc : un plan qui rentre en montant ; il ne dépend que de la hauteur. */
  const flanc = (y: number) => b * (0.93 - 0.62 * (y - ceinture));
  const coupe = (i: number, y: number): [number, number] => {
    const p = Math.min(0.05, (y - ceinture) * 0.8);
    return ([[flanc(ceinture), ceinture], [flanc(y - p), y - p], [flanc(y) - 0.035, y - 0.012], [flanc(y) * 0.5, y + 0.002], [0, y + 0.005]] as [number, number][])[i];
  };
  a.drap(8, arc.length - 1, (i, j) => {
    const [x, y] = coupe(i <= 4 ? i : 8 - i, arc[j][1]);
    return [(i <= 4 ? -1 : 1) * x, y * H, arc[j][0] * D];
  }, 'laque', teinte);
  for (const zs of [[-0.283, -0.19, -0.107], [0.378, 0.435, 0.466]]) {
    a.drap(2, 2, (i, j) => {
      const y = dessus(zs[j]);
      return [(i - 1) * flanc(y) * 0.87, H * (y + (i === 1 ? 0.012 : 0.009)), zs[j] * D + (zs[0] < 0 ? -0.004 : 0.008)];
    }, 'ecran', TEINTES.hublot);
  }
  for (const s of [-1, 1]) {
    for (const carreau of [[[-0.215, 0.7], [0.06, 0.7], [0.06, 0.93], [0.02, 0.93], [-0.075, 0.895]], [[0.078, 0.7], [0.345, 0.715], [0.31, 0.875], [0.25, 0.915], [0.078, 0.93]]]) {
      vitre(carreau.map(([z, y]): V3 => [s * (flanc(y) + 0.004), y * H, z * D]), [s, 0.4, 0]);
    }
  }

  // Les roues : grandes, cinq branches ; le passage et le bas de caisse sombres.
  const R = Math.min(0.35, H * 0.235);
  const [zAv, zAr] = [-D * 0.315, D * 0.305];
  for (const s of [-1, 1]) {
    for (const z of [zAv, zAr]) {
      a.tube([s * (b * 0.8), R + 0.045, z], [s * (b + 0.003), R + 0.045, z], R + 0.043, R + 0.043, 'noir', TEINTES.anthracite, { seg: 24, bouts: 'haut' });
      a.tube([s * (b - 0.02), R, z], [s * (W / 2 - 0.002), R, z], R, R - 0.012, 'noir', TEINTES.noir, { seg: 24, bouts: 'haut' });
      a.tube([s * (W / 2 - 0.006), R, z], [s * (W / 2 - 0.001), R, z], R * 0.76, R * 0.74, 'inox', TEINTES.inox, { seg: 20, bouts: 'haut' });
      for (let k = 0; k < 5; k++) {
        const t = (q: number, r: number): V3 => [s * (W / 2 - 0.0002), R + r * R * Math.sin((k + q) * Math.PI * 0.4), z + r * R * Math.cos((k + q) * Math.PI * 0.4)];
        a.polygone([t(0.5, 0.2), t(0.27, 0.65), t(0.5, 0.68), t(0.73, 0.65)], [s, 0, 0], 'noir', TEINTES.noir);
      }
    }
    a.boite(s < 0 ? -b - 0.001 : b * 0.93, s < 0 ? -b * 0.93 : b + 0.001, H * 0.12, H * 0.225, zAv + R, zAr - R, 'noir', TEINTES.anthracite, { r: 0.012 });
    // L'optique fine, son feu derrière, le rétroviseur, les poignées.
    a.boite(s < 0 ? -b * 0.8 : b * 0.46, s < 0 ? -b * 0.46 : b * 0.8, H * 0.535, H * 0.553, -D * 0.5, -D * 0.47, 'papier', TEINTES.linge, { sans: ['arriere'] });
    // Le joint du capot, qui suit sa courbe : sans lui, l'avant n'était qu'un savon.
    const capot = [1, 2, 3, 4].map((j) => profil[j]).map(([z, y, , l]): V3 => [s * 0.62 * b * l, H * y + 0.0025, z * (D - 0.03)]);
    const ciel = capot.map((): V3 => [0, 1, -0.2]);
    a.bande(capot.map(([x, y, z]): V3 => [x - 0.0045, y, z]), capot.map(([x, y, z]): V3 => [x + 0.0045, y, z]), ciel, ciel, 'noir', TEINTES.anthracite, false);
    a.boite(s < 0 ? -W / 2 : b * 0.88, s < 0 ? -b * 0.88 : W / 2, H * 0.7, H * 0.775, -D * 0.2, -D * 0.17, 'laque', teinte, { r: 0.02, seg: 2 });
    /*
      LES JOINTS DES PORTES, qui suivent le galbe du flanc : sans eux, la caisse était d'un seul bloc.
    */
    for (const [z, y0, y1] of [[-0.205, 0.25, 0.675], [0.068, 0.25, 0.675], [0.335, 0.5, 0.675]]) {
      const ligne = [0, 0.45, 0.8, 1].map((t): [number, number] => { const y = y0 + (y1 - y0) * t; const q = (y - 0.13) / 0.56; return [b * (q < 0.6 ? 1 : 1 - 0.025 * ((q - 0.6) / 0.25)) + 0.003, y * H]; });
      const bord = (dz: number): V3[] => ligne.map(([x, y]): V3 => [s * x, y, z * D + dz]);
      const n = ligne.map((): V3 => [s, 0, 0]);
      a.bande(bord(-0.004), bord(0.004), n, n, 'noir', TEINTES.anthracite, false);
    }
    for (const z of [0.0, 0.21]) a.boite(s < 0 ? -b - 0.006 : b * 0.98, s < 0 ? -b * 0.98 : b + 0.006, H * 0.585, H * 0.6, z * D, z * D + 0.15, 'laque', teinte, { sans: ['arriere'] });
  }
  // Le bandeau de verre fumé d'une voiture d'aujourd'hui, ses deux feux en trait ; dessous, la prise d'air et sa lame.
  a.boite(-b * 0.86, b * 0.86, H * 0.49, H * 0.566, -D * 0.4985, -D * 0.455, 'ecran', TEINTES.hublot, { r: 0.016, sans: ['arriere'] });
  a.boite(-b * 0.7, b * 0.7, H * 0.19, H * 0.345, -D * 0.4995, -D * 0.47, 'noir', TEINTES.noir, { r: 0.02, sans: ['arriere'] });
  a.boite(-b * 0.66, b * 0.66, H * 0.25, H * 0.262, -D * 0.5, -D * 0.49, 'noir', tonDe(TEINTES.anthracite, 1.5), { sans: ['arriere'] });
  a.boite(-b * 0.82, b * 0.82, H * 0.585, H * 0.612, D * 0.47, D * 0.4985, 'laque', ROUGE, { r: 0.008 });
  a.boite(-b * 0.75, b * 0.75, H * 0.2, H * 0.3, D * 0.47, D * 0.4995, 'noir', TEINTES.anthracite, { r: 0.02 });
  a.boite(-0.26, 0.26, H * 0.42, H * 0.49, D * 0.49, D * 0.4999, 'papier', TEINTES.linge, { r: 0.004 });
  a.boite(-0.26, 0.26, H * 0.375, H * 0.445, -D * 0.4999, -D * 0.49, 'papier', TEINTES.linge, { r: 0.004 });
};

// -------------------------------------------------------- le balcon, le jardin

/** LE CANAPÉ DE JARDIN : un cadre d'aluminium, des accoudoirs de bois, gros coussins. */
const canapeJardin: Fabrique = (a, { W, D, H }, c) => {
  const alu = TEINTES.anthracite;
  const tissu = c.teinte ?? TEINTES.ecru;
  const e = 0.045;
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - e / 2);
    for (const z of [-D / 2, D / 2 - e]) a.boite(x - e / 2, x + e / 2, 0, 0.56, z, z + e, 'noir', alu, { r: 0.004 });
    a.boite(x - e / 2, x + e / 2, 0.24, 0.285, -D / 2 + e, D / 2 - e, 'noir', alu);
    a.boite(s < 0 ? -W / 2 : W / 2 - 0.075, s < 0 ? -W / 2 + 0.075 : W / 2, 0.56, 0.585, -D / 2, D / 2 - 0.02, 'bois', TEINTES.noyerClair, { r: 0.006 });
  }
  const [x0, x1] = [-W / 2 + e, W / 2 - e];
  for (const z of [-D / 2 + 0.002, D / 2 - e - 0.002]) a.boite(x0, x1, 0.24, 0.285, z, z + e - 0.002, 'noir', alu);
  a.boite(x0, x1, 0.255, 0.27, -D / 2 + e, D / 2 - e, 'noir', alu);
  a.boite(x0, x1, H - 0.14, H - 0.1, D / 2 - 0.04, D / 2, 'noir', alu, { r: 0.004 });
  for (const s of [-1, 1]) a.boite(s * (x1 - 0.02) - 0.02, s * (x1 - 0.02) + 0.02, 0.56, H - 0.1, D / 2 - 0.038, D / 2 - 0.002, 'noir', alu);
  const n = Math.max(1, Math.round((x1 - x0) / 0.72));
  const l = (x1 - x0) / n;
  for (let k = 0; k < n; k++) {
    const g = x0 + k * l;
    a.coussin(g + 0.004, g + l - 0.004, 0.27, 0.43, -D / 2 + 0.01, D / 2 - 0.1, 'y', 'tissu', tissu, { bord: 0.11, coin: 0.03, dos: true });
    a.avec(tourner('x', 0.14, [0, 0.43, D / 2 - 0.12]), () => a.coussin(g + 0.004, g + l - 0.004, 0.41, H - 0.012, D / 2 - 0.23, D / 2 - 0.06, 'z', 'tissu', tissu, { bord: 0.1, coin: 0.04, dos: 'simple' }));
  }
};

/** LA TABLE RONDE DE JARDIN : un plateau à lames, un piétement pliant. */
const tableJardinRonde: Fabrique = (a, { W, D, H }, c) => {
  const metal = c.teinte ?? TEINTES.sauge;
  const R = W / 2;
  const sz = D / W;
  a.tour([[R - 0.02, H - 0.03, true], [R, H - 0.03, true], [R, H - 0.003], [R - 0.004, H], [R - 0.02, H, true], [R - 0.02, H - 0.03, true]], 0, 0, 'laque', metal, { seg: 40, sz });
  // Les lames, coupées au cercle.
  const n = Math.max(5, Math.round((2 * R) / 0.075));
  const pas = (2 * (R - 0.02)) / n;
  for (let k = 0; k < n; k++) {
    const z = -(R - 0.02) + (k + 0.5) * pas;
    const zz = Math.abs(z) + pas * 0.44;
    const x = Math.sqrt(Math.max(0, (R - 0.018) ** 2 - zz * zz));
    if (x > 0.02) a.boite(-x, x, H - 0.014, H - 0.002, (z - pas * 0.42) * sz, (z + pas * 0.42) * sz, 'laque', metal);
  }
  const r = 0.011;
  for (const s of [-1, 1]) {
    const x = s * R * 0.5;
    a.tube([x, 0.013, -D * 0.36], [x, H - 0.03, D * 0.28], r, r, 'laque', metal, { seg: 8 });
    a.tube([x * 0.92, 0.013, D * 0.36], [x * 0.92, H - 0.03, -D * 0.28], r, r, 'laque', metal, { seg: 8 });
  }
  for (const z of [-0.36, 0.36]) a.tube([-R * 0.5, 0.013, z * D], [R * 0.5, 0.013, z * D], r, r, 'laque', metal, { seg: 8 });
};

/** LE BAIN DE SOLEIL : un cadre à lames, son matelas, le dossier relevé. */
const bainSoleil: Fabrique = (a, { W, D, H }, c) => {
  const bois = TEINTES.noyerClair;
  const tissu = c.teinte ?? TEINTES.ecru;
  const y = Math.min(0.32, H * 0.42);
  const zP = D * 0.14;
  for (const s of [-1, 1]) {
    a.boite(s < 0 ? -W / 2 : W / 2 - 0.035, s < 0 ? -W / 2 + 0.035 : W / 2, y - 0.08, y, -D / 2, D / 2, 'bois', bois, { r: 0.006 });
    for (const z of [-D / 2 + 0.12, D / 2 - 0.3]) a.boite(s * (W / 2 - 0.06) - 0.022, s * (W / 2 - 0.06) + 0.022, 0, y - 0.01, z, z + 0.055, 'bois', bois, { r: 0.005 });
  }
  for (const z of [-D / 2, D / 2 - 0.035]) a.boite(-W / 2 + 0.035, W / 2 - 0.035, y - 0.078, y - 0.002, z, z + 0.035, 'bois', bois, { r: 0.005 });
  for (let z = -D / 2 + 0.09; z < zP - 0.06; z += 0.1) a.boite(-W / 2 + 0.035, W / 2 - 0.035, y - 0.022, y - 0.004, z, z + 0.07, 'bois', bois);
  const m = W / 2 - 0.045;
  for (let k = 0; k < 2; k++) {
    const l = (zP + D / 2 - 0.02) / 2;
    a.coussin(-m, m, y - 0.002, y + 0.075, -D / 2 + 0.015 + k * l, -D / 2 + 0.01 + (k + 1) * l, 'y', 'tissu', tissu, { bord: 0.05, coin: 0.03, n: 5, dos: true });
  }
  // Le dossier : son cadre, son coussin, sa béquille.
  const L = Math.min(D / 2 - zP + 0.16, (H - y) / 0.62 - 0.06);
  const t = Math.asin(Math.min(0.95, (H - y - 0.055) / L));
  a.avec(tourner('x', -t, [0, y, zP]), () => {
    for (const s of [-1, 1]) a.boite(s * (m - 0.03) - 0.018, s * (m - 0.03) + 0.018, y - 0.03, y - 0.002, zP, zP + L, 'bois', bois, { r: 0.004 });
    for (let z = zP + 0.05; z < zP + L - 0.06; z += 0.11) a.boite(-m + 0.05, m - 0.05, y - 0.022, y - 0.003, z, z + 0.07, 'bois', bois);
    a.coussin(-m, m, y, y + 0.075, zP + 0.005, zP + L, 'y', 'tissu', tissu, { bord: 0.05, coin: 0.03, n: 5, dos: true });
    a.boite(-m * 0.8, m * 0.8, y + 0.05, y + 0.1, zP + L - 0.22, zP + L - 0.04, 'tissu', TEINTES.ardoiseBleue, { r: 0.024, seg: 2 });
  });
  for (const s of [-1, 1]) a.tube([s * (m - 0.04), y - 0.02, zP + L * Math.cos(t) * 0.98], [s * (m - 0.04), y + L * 0.6 * Math.sin(t), zP + L * 0.6 * Math.cos(t)], 0.011, 0.011, 'bois', bois, { seg: 6 });
};

/** LE SPA : une coque carrée habillée de lames, ses places creusées, l'eau. */
const spa: Fabrique = (a, { W, D, H }, c) => {
  const habillage = c.teinte ?? TEINTES.noyerClair;
  const e = 0.03;
  a.boite(-W / 2 + e, W / 2 - e, 0, H - 0.06, -D / 2 + e, D / 2 - e, c.teinte ? 'laque' : 'bois', habillage, { r: [0.12, 0, 0.12], seg: 3, sans: ['haut', 'bas'] });
  for (let k = 1; k < 5; k++) for (const s of [-1, 1]) {
    const y = (k * (H - 0.06)) / 5;
    a.boite(-W / 2 + 0.16, W / 2 - 0.16, y, y + 0.006, s < 0 ? -D / 2 + e - 0.001 : D / 2 - e - 0.002, s < 0 ? -D / 2 + e + 0.002 : D / 2 - e + 0.001, 'noir', TEINTES.anthracite);
    a.boite(s < 0 ? -W / 2 + e - 0.001 : W / 2 - e - 0.002, s < 0 ? -W / 2 + e + 0.002 : W / 2 - e + 0.001, y, y + 0.006, -D / 2 + 0.16, D / 2 - 0.16, 'noir', TEINTES.anthracite);
  }
  // Le bord d'acrylique : un anneau aux coins ronds, puis la cuve.
  const rond = (r: number, m: number): [number, number][] => [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].flatMap(([sx, sz, q]) => arc(sx * (W / 2 - m - r), sz * (D / 2 - m - r), r, r, (q * Math.PI) / 2, ((q + 1) * Math.PI) / 2, 4));
  const [bord, dedans] = [rond(0.14, 0), rond(0.26, 0.2)];
  const acryl = TEINTES.ceramique;
  decoupe(a, bord, H - 0.06, H - 0.012, 'ceramique', acryl, { rond: true, haut: false });
  const pl = (l: [number, number][], y: number) => l.map((p): V3 => [p[0], y, p[1]]);
  const ciel = bord.map((): V3 => [0, 1, 0]);
  const [r1] = [rond(0.13, 0.012)];
  a.bande(pl(bord, H - 0.012), pl(r1, H), bord.map((p): V3 => [p[0], 0.8, p[1]]), ciel, 'ceramique', acryl);
  a.bande(pl(r1, H), pl(dedans, H), ciel, ciel, 'ceramique', acryl);
  const [fond, vers] = [dedans.map((p): [number, number] => [p[0] * 0.86, p[1] * 0.86]), dedans.map((p): V3 => [-p[0], 0.5, -p[1]])];
  a.bande(pl(dedans, H), pl(fond, H - 0.2), vers, vers, 'ceramique', acryl);
  a.polygone(pl(dedans.map((p): [number, number] => [p[0] * 0.95, p[1] * 0.95]), H - 0.075), [0, 1, 0], 'ceramique', EAU);
  // Les appuie-tête, un par coin, et la commande.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) a.avec(composer(deplacer(sx * (W / 2 - 0.27), 0, sz * (D / 2 - 0.27)), tourner('y', (sx * sz > 0 ? 1 : -1) * Math.PI / 4)), () => a.boite(-0.13, 0.13, H - 0.05, H + 0.004, -0.035, 0.035, 'noir', TEINTES.anthracite, { r: 0.018, seg: 2 }));
  a.boite(-0.08, 0.08, H, H + 0.004, -D / 2 + 0.05, -D / 2 + 0.11, 'ecran', TEINTES.ecran, { sans: ['bas'] });
};

/** LA PISCINE HORS SOL : sa paroi de lames, sa margelle, l'eau, l'échelle. */
const piscine: Fabrique = (a, { W, D, H }, c) => {
  const R = W / 2;
  const sz = D / W;
  const paroi = c.teinte ?? TEINTES.noyerClair;
  const h = H * 0.92;
  const n = 32;
  a.tour([[R - 0.07, 0, true], [R - 0.07, h - 0.03, true]], 0, 0, c.teinte ? 'laque' : 'bois', paroi, { seg: n, sz });
  for (let k = 0; k < 12; k++) {
    const t = ((k + 0.5) / 12) * Math.PI * 2;
    a.avec(composer(deplacer(Math.cos(t) * (R - 0.05), 0, Math.sin(t) * (R - 0.05) * sz), tourner('y', -t)), () => a.boite(-0.03, 0.03, 0, h - 0.03, -0.045, 0.045, 'noir', TEINTES.anthracite, { sans: ['bas'] }));
  }
  a.tour([[R - 0.02, h - 0.03, true], [R - 0.006, h - 0.025], [R - 0.006, h - 0.004], [R - 0.02, h, true], [R - 0.2, h, true], [R - 0.2, h - 0.35, true]], 0, 0, 'laque', TEINTES.pierre, { seg: n, sz });
  a.tour([[R - 0.2, h - 0.12], [0, h - 0.12]], 0, 0, 'ceramique', EAU, { seg: n, sz });
  // L'échelle, devant : deux montants qui passent la margelle.
  const z = -D / 2;
  for (const s of [-0.25, 0.25]) {
    a.tube([s, 0.02, z + 0.02], [s, H - 0.02, z + 0.16], 0.017, 0.017, 'inox', TEINTES.inox, { seg: 8 });
    a.tube([s, H - 0.02, z + 0.16], [s, H - 0.02, z + 0.42], 0.017, 0.017, 'inox', TEINTES.inox, { seg: 8 });
    a.tube([s, H - 0.02, z + 0.42], [s, h - 0.13, z + 0.5], 0.017, 0.017, 'inox', TEINTES.inox, { seg: 8 });
  }
  for (let k = 1; k < 5; k++) a.boite(-0.25, 0.25, k * h * 0.2, k * h * 0.2 + 0.025, z + 0.004 + k * 0.026, z + 0.084 + k * 0.026, 'laque', TEINTES.pierre, { r: 0.006 });
};

/** LE BAC POTAGER : un carré de planches sur pieds, trois rangs de légumes. */
const potager: Fabrique = (a, { W, D, H }, c) => {
  const [mat, bois] = facade(c);
  const h = H * 0.74;
  const e = 0.05;
  for (const x of [-W / 2, W / 2 - e]) for (const z of [-D / 2, D / 2 - e]) a.boite(x, x + e, 0, h + 0.01, z, z + e, mat, bois, { r: 0.005 });
  const y0 = Math.max(0, h - 0.34);
  for (let k = 0; k < 2; k++) {
    const [b0, b1] = [y0 + (k * (h - y0)) / 2 + 0.002, y0 + ((k + 1) * (h - y0)) / 2 - 0.002];
    for (const z of [-D / 2 + 0.012, D / 2 - 0.034]) a.boite(-W / 2 + e, W / 2 - e, b0, b1, z, z + 0.022, mat, bois, { r: 0.004 });
    for (const x of [-W / 2 + 0.012, W / 2 - 0.034]) a.boite(x, x + 0.022, b0, b1, -D / 2 + e, D / 2 - e, mat, bois, { r: 0.004 });
  }
  a.boite(-W / 2 + 0.035, W / 2 - 0.035, h - 0.05, h - 0.03, -D / 2 + 0.035, D / 2 - 0.035, 'terre', TEINTES.terreau);
  const yT = h - 0.03;
  /*
    TROIS RANGS PLEINS : des salades pommées devant, des herbes au milieu, des tomates tuteurées
    derrière. Des étoiles de cinq feuilles sur la terre nue faisaient un semis.
  */
  const n = Math.max(3, Math.round(W / 0.26));
  for (let k = 0; k < n; k++) {
    const x = -W / 2 + 0.05 + ((k + 0.5) * (W - 0.1)) / n;
    const clair = tonDe(TEINTES.vert[0], k % 2 ? 1.85 : 1.35);
    for (let j = 0; j < 15; j++) {
      const q = j / 14;
      const t = j * 2.4 + k;
      const v: V3 = [Math.cos(t) * (1 - 0.72 * q), 0.28 + 1.3 * q, Math.sin(t) * (1 - 0.72 * q)];
      a.brin([x + Math.cos(t) * 0.014, yT + 0.004 + q * 0.03, -D * 0.27 + Math.sin(t) * 0.014], v, [-v[0] * 0.5, 1, -v[2] * 0.5 - 0.2], 0.105 - 0.035 * q, 0.085 - 0.02 * q, tonDe(clair, 1 - 0.18 * (j % 2)), [0.5 + 0.3 * q, 1]);
    }
    couronne(a, c, { W, D, H }, { centre: [x, yT + 0.035, -0.005], rayons: [Math.min(0.1, (W / n) * 0.45), 0.075, D * 0.1], feuilles: 38, long: 0.064, large: 0.55, couleur: TEINTES.vert[0], port: 1, coeur: 0 });
    const [pz, haut] = [D * 0.28, H - 0.012 - (k % 2) * 0.05];
    a.tube([x, yT, pz], [x, haut, pz], 0.005, 0.005, 'bois', TEINTES.chene, { seg: 4 });
    couronne(a, c, { W, D, H }, { centre: [x, (yT + haut) / 2 + 0.02, pz], rayons: [Math.min(0.085, (W / n) * 0.42), (haut - yT) / 2 - 0.022, Math.min(0.085, D / 2 - pz - 0.01)], feuilles: 44, long: 0.078, large: 0.55, couleur: TEINTES.vert[0], port: -0.2, bosses: 0.3, coeur: 0 });
    for (const [dx, f] of [[0.045, 0.3], [-0.04, 0.5], [0.02, 0.7]]) boule(a, x + dx, yT + (haut - yT) * f, pz - 0.055, 0.019, 'laque', ROUGE, 5);
  }
};

/** L'ABRI DE JARDIN : des murs de lames, un toit à deux pans, une double porte. */
const abri: Fabrique = (a, { W, D, H }, c) => {
  const [mat, bois] = facade(c);
  const [w, d] = [W / 2 - 0.1, D / 2 - 0.08];
  const h = H * 0.8;
  const e = 0.06;
  a.boite(-w, w, 0, h, -d, d, mat, bois, { sans: ['haut', 'bas'] });
  // Les joints des lames, en creux sombre, sur les quatre faces.
  const n = Math.max(4, Math.round(h / 0.2));
  for (let k = 1; k < n; k++) {
    const y = (k * h) / n;
    for (const s of [-1, 1]) {
      a.boite(-w + 0.004, w - 0.004, y, y + 0.008, s < 0 ? -d - 0.001 : d - 0.002, s < 0 ? -d + 0.002 : d + 0.001, 'noir', TEINTES.noyer);
      a.boite(s < 0 ? -w - 0.001 : w - 0.002, s < 0 ? -w + 0.002 : w + 0.001, y, y + 0.008, -d + 0.004, d - 0.004, 'noir', TEINTES.noyer);
    }
  }
  // Les pignons, puis le toit qui déborde.
  for (const s of [-1, 1]) a.polygone([[-w, h, s * d], [w, h, s * d], [0, H - 0.05, s * d]], [0, 0, s], mat, bois);
  for (const s of [-1, 1]) {
    const [y0, y1] = [h - ((H - 0.05 - h) * 0.1) / w - 0.002, H - 0.045];
    a.bloc(s > 0
      ? [[0, y1, -D / 2], [W / 2, y0, -D / 2], [W / 2, y0, D / 2], [0, y1, D / 2], [0, H, -D / 2], [W / 2, y0 + 0.045, -D / 2], [W / 2, y0 + 0.045, D / 2], [0, H, D / 2]]
      : [[-W / 2, y0, -D / 2], [0, y1, -D / 2], [0, y1, D / 2], [-W / 2, y0, D / 2], [-W / 2, y0 + 0.045, -D / 2], [0, H, -D / 2], [0, H, D / 2], [-W / 2, y0 + 0.045, D / 2]], 'noir', TEINTES.anthracite);
  }
  // La double porte, ses paumelles, sa fenêtre.
  const hp = Math.min(1.85, h - 0.08);
  const l = Math.min(0.72, w * 0.52);
  const x = -w * 0.18;
  for (const s of [-1, 1]) {
    const [x0, x1] = s < 0 ? [x - l, x - 0.003] : [x + 0.003, x + l];
    a.boite(x0, x1, 0.04, hp, -d - 0.022, -d - 0.002, mat, bois, { r: 0.004 });
    for (const y of [0.22, hp - 0.22]) a.boite(x0 + 0.02, x1 - 0.02, y, y + 0.07, -d - 0.034, -d - 0.022, mat, bois, { r: 0.003 });
  }
  a.boite(x - l - e, x + l + e, hp + 0.004, hp + e, -d - 0.026, -d, 'laque', TEINTES.laque, { sans: ['arriere'] });
  for (const s of [-1, 1]) a.boite(x + s * (l + e / 2) - e / 2, x + s * (l + e / 2) + e / 2, 0, hp + 0.0035, -d - 0.026, -d, 'laque', TEINTES.laque, { sans: ['arriere'] });
  poignee(a, x + 0.045, hp * 0.52, -d - 0.022, 0.16, true);
  const [fx, fy] = [w * 0.74, h * 0.62];
  if (w > 0.9) {
    a.boite(fx - 0.18, fx + 0.18, fy - 0.24, fy + 0.24, -d - 0.02, -d - 0.002, 'laque', TEINTES.laque, { r: 0.004 });
    a.boite(fx - 0.145, fx + 0.145, fy - 0.205, fy + 0.205, -d - 0.022, -d - 0.01, 'ecran', TEINTES.hublot);
    a.boite(fx - 0.01, fx + 0.01, fy - 0.2, fy + 0.2, -d - 0.026, -d - 0.02, 'laque', TEINTES.laque);
  }
};

// ----------------------------------------------------- les loisirs, les animaux

/** LE TAPIS DE COURSE : sa bande noire, ses deux montants, son écran. */
const tapisDeCourse: Fabrique = (a, { W, D, H }, c) => {
  const corps = c.teinte ?? TEINTES.anthracite;
  // On court face au mur : le tableau de bord est au fond.
  const zM = D / 2 - 0.3;
  a.boite(-W / 2 + 0.04, W / 2 - 0.04, 0.03, 0.12, -D / 2, zM + 0.05, 'noir', corps, { r: 0.012 });
  a.boite(-W / 2 + 0.13, W / 2 - 0.13, 0.12, 0.128, -D / 2 + 0.03, zM - 0.02, 'noir', TEINTES.noir, { sans: ['bas'] });
  for (const s of [-1, 1]) a.boite(s * (W / 2 - 0.087) - 0.034, s * (W / 2 - 0.087) + 0.034, 0.12, 0.137, -D / 2 + 0.02, zM, 'inox', TEINTES.inoxBrosse, { r: 0.005 });
  a.boite(-W / 2 + 0.05, W / 2 - 0.05, 0.03, 0.24, zM, D / 2, 'noir', TEINTES.noir, { r: [0.05, 0.06, 0.05], seg: 3 });
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.035);
    a.boite(x - 0.035, x + 0.035, 0, 0.05, -D * 0.3, D / 2 - 0.02, 'noir', TEINTES.noir, { r: 0.01 });
    a.bloc([[x - 0.022, 0.05, zM + 0.06], [x + 0.022, 0.05, zM + 0.06], [x + 0.022, 0.05, zM + 0.16], [x - 0.022, 0.05, zM + 0.16], [x - 0.022, H - 0.24, zM - 0.02], [x + 0.022, H - 0.24, zM - 0.02], [x + 0.022, H - 0.24, zM + 0.06], [x - 0.022, H - 0.24, zM + 0.06]], 'noir', corps);
    // La main courante, vers le coureur.
    a.tube([x, H - 0.27, zM + 0.02], [x, H - 0.33, zM - 0.4], 0.018, 0.018, 'noir', TEINTES.noir, { seg: 8 });
  }
  a.boite(-W / 2 + 0.013, W / 2 - 0.013, H - 0.28, H - 0.23, zM - 0.09, zM + 0.07, 'noir', corps, { r: 0.018, seg: 2 });
  a.avec(tourner('x', 0.3, [0, H - 0.23, zM]), () => {
    a.boite(-W * 0.3, W * 0.3, H - 0.23, H - 0.005, zM - 0.015, zM + 0.02, 'noir', TEINTES.noir, { r: 0.012, seg: 2 });
    a.verreSombre(-W * 0.27, W * 0.27, H - 0.205, H - 0.03, zM - 0.017, TEINTES.hublot);
  });
};

/** LE VÉLO D'APPARTEMENT : son volant caréné, sa selle, son guidon et son écran. */
const veloAppart: Fabrique = (a, { W, D, H }, c) => {
  const corps = c.teinte ?? TEINTES.anthracite;
  // Le guidon vers le mur (+z), la selle vers la pièce.
  const [zS, zG] = [-D * 0.2, D * 0.26];
  for (const [z, l] of [[-D / 2 + 0.035, W * 0.92], [D / 2 - 0.035, W]]) a.tube([-l / 2, 0.036, z], [l / 2, 0.036, z], 0.035, 0.035, 'noir', TEINTES.noir, { seg: 12 });
  a.boite(-0.035, 0.035, 0.04, 0.1, -D / 2 + 0.035, D / 2 - 0.035, 'noir', corps, { r: 0.01 });
  // Le volant, sous son carter.
  roue(a, 0, 0.33, zG - 0.02, 0.23, 0.12, 'x', { plein: true, pneu: corps, seg: 28 });
  a.tube([-0.064, 0.33, zG - 0.02], [0.064, 0.33, zG - 0.02], 0.13, 0.13, 'inox', TEINTES.inoxBrosse, { seg: 24 });
  a.boite(-0.03, 0.03, 0.1, H * 0.6, zG - 0.03, zG + 0.05, 'noir', corps, { r: 0.012 });
  a.tube([0, H * 0.58, zG + 0.01], [0, H - 0.2, zG - 0.02], 0.022, 0.02, 'inox', TEINTES.inox, { seg: 10 });
  // La selle et son tube.
  a.tube([0, 0.08, zS + 0.12], [0, H * 0.62, zS], 0.03, 0.026, 'noir', corps, { seg: 10 });
  a.tube([0, H * 0.6, zS], [0, H * 0.69, zS - 0.012], 0.018, 0.018, 'inox', TEINTES.inox, { seg: 8 });
  decoupe(a, [[-0.11, zS - 0.13], [0, zS - 0.15], [0.11, zS - 0.13], [0.09, zS - 0.02], [0.028, zS + 0.12], [0, zS + 0.135], [-0.028, zS + 0.12], [-0.09, zS - 0.02]], H * 0.69, H * 0.74, 'noir', TEINTES.noir, { rond: true, bas: true });
  // Pédales.
  for (const s of [-1, 1]) {
    a.tube([s * 0.03, 0.3, 0], [s * 0.12, 0.3, 0], 0.012, 0.012, 'inox', TEINTES.inox, { seg: 8 });
    a.tube([s * 0.11, 0.3, 0], [s * 0.11, 0.3 - s * 0.14, s * 0.09], 0.01, 0.01, 'inox', TEINTES.inox, { seg: 8 });
    a.boite(s * 0.115, s * 0.215, 0.285 - s * 0.14, 0.31 - s * 0.14, s * 0.09 - 0.05, s * 0.09 + 0.05, 'noir', TEINTES.noir, { r: 0.008 });
    // Le guidon : une branche de chaque côté, qui remonte vers le cycliste.
    a.tube([0, H - 0.2, zG - 0.02], [s * W * 0.4, H - 0.2, zG - 0.03], 0.013, 0.013, 'noir', TEINTES.noir, { seg: 8 });
    a.tube([s * W * 0.4, H - 0.2, zG - 0.03], [s * W * 0.36, H - 0.12, zG - 0.24], 0.015, 0.015, 'noir', TEINTES.noir, { seg: 8 });
  }
  a.avec(tourner('x', 0.4, [0, H - 0.18, zG - 0.03]), () => {
    a.boite(-0.12, 0.12, H - 0.18, H + 0.008, zG - 0.045, zG - 0.015, 'noir', TEINTES.noir, { r: 0.012, seg: 2 });
    a.verreSombre(-0.1, 0.1, H - 0.16, H - 0.012, zG - 0.047, TEINTES.hublot);
  });
};

/** LE BABY-FOOT : son terrain, ses huit barres, ses joueurs. */
const babyfoot: Fabrique = (a, { W, D, H }, c) => {
  const [mat, bois] = facade(c);
  // Les barres traversent la largeur du terrain : elles dépassent devant et derrière.
  const d = D / 2 - 0.15;
  const y0 = H - 0.3;
  const e = 0.03;
  for (const s of [-1, 1]) {
    a.boite(-W / 2, W / 2, y0, H - 0.03, s < 0 ? -d : d - e, s < 0 ? -d + e : d, mat, bois, { r: 0.006 });
    a.boite(s < 0 ? -W / 2 : W / 2 - e, s < 0 ? -W / 2 + e : W / 2, y0, H - 0.03, -d + e, d - e, mat, bois, { r: 0.004 });
    for (const z of [-d + 0.05, d - 0.11]) a.boite(s * (W / 2 - 0.09) - 0.035, s * (W / 2 - 0.09) + 0.035, 0, y0, z, z + 0.06, mat, bois, { r: 0.008 });
    // Le but, au bout : une fente sombre.
    a.boite(s < 0 ? -W / 2 + e - 0.001 : W / 2 - e - 0.002, s < 0 ? -W / 2 + e + 0.002 : W / 2 - e + 0.001, y0 + 0.11, y0 + 0.19, -0.1, 0.1, 'noir', TEINTES.noir);
  }
  const yT = y0 + 0.1;
  a.boite(-W / 2 + e, W / 2 - e, y0 + 0.005, yT, -d + e, d - e, 'laque', VERT, { sans: ['bas'] });
  const ligne = (x0: number, x1: number, z0: number, z1: number) => a.polygone([[x0, yT + 0.001, z0], [x1, yT + 0.001, z0], [x1, yT + 0.001, z1], [x0, yT + 0.001, z1]], [0, 1, 0], 'papier', TEINTES.linge);
  ligne(-0.004, 0.004, -d + e, d - e);
  for (const s of [-1, 1]) ligne(s * W * 0.33 - 0.004, s * W * 0.33 + 0.004, -0.16, 0.16);
  // Huit barres : un camp sur deux ; la poignée du côté de son joueur.
  const joueurs = [1, 2, 3, 5, 5, 3, 2, 1];
  joueurs.forEach((n, k) => {
    const x = -W / 2 + e + ((k + 0.5) * (W - 2 * e)) / 8;
    const camp = [0, 0, 1, 0, 1, 0, 1, 1][k];
    const yB = H - 0.09;
    const s = camp ? 1 : -1;
    a.tube([x, yB, -s * (d + 0.05)], [x, yB, s * (D / 2 - 0.1)], 0.008, 0.008, 'inox', TEINTES.inox, { seg: 6, bouts: 'bas' });
    a.tube([x, yB, s * (D / 2 - 0.1)], [x, yB, s * (D / 2 - 0.002)], 0.015, 0.018, 'noir', TEINTES.noir, { seg: 8 });
    for (let j = 0; j < n; j++) {
      const z = (j - (n - 1) / 2) * ((2 * d - 0.14) / Math.max(n, 2.4));
      a.boite(x - 0.013, x + 0.013, yT + 0.015, yB + 0.04, z - 0.02, z + 0.02, 'laque', camp ? TEINTES.ardoiseBleue : ROUGE, { sans: ['bas'] });
    }
  });
  for (const s of [-1, 1]) a.boite(-W / 2, W / 2, H - 0.03, H, s < 0 ? -d - 0.01 : d - e - 0.01, s < 0 ? -d + e + 0.01 : d + 0.01, 'noir', TEINTES.anthracite, { r: 0.006 });
};

/** LE BILLARD : son drap, ses bandes, ses six poches, les billes et une queue. */
const billard: Fabrique = (a, { W, D, H }, c) => {
  const bois = c.teinte ?? TEINTES.noyer;
  const mat: Matiere = c.teinte ? 'laque' : 'bois';
  const drap = '#5E8F7A';
  const b = 0.1;
  const y = H - 0.058;
  for (const x of [-1, 1]) for (const z of [-1, 1]) a.boite(x * (W / 2 - 0.2) - 0.075, x * (W / 2 - 0.2) + 0.075, 0, H - 0.26, z * (D / 2 - 0.18) - 0.075, z * (D / 2 - 0.18) + 0.075, mat, bois, { r: 0.012 });
  a.boite(-W / 2 + 0.05, W / 2 - 0.05, H - 0.26, y - 0.015, -D / 2 + 0.05, D / 2 - 0.05, mat, bois, { r: 0.01 });
  a.boite(-W / 2 + 0.06, W / 2 - 0.06, y - 0.015, y, -D / 2 + 0.06, D / 2 - 0.06, 'tissu', drap, { sans: ['bas'] });
  // Les bandes : le bois au bord, le drap côté jeu.
  for (const s of [-1, 1]) {
    a.boite(-W / 2, W / 2, y - 0.05, H, s < 0 ? -D / 2 : D / 2 - b, s < 0 ? -D / 2 + b : D / 2, mat, bois, { r: 0.012 });
    a.boite(s < 0 ? -W / 2 : W / 2 - b, s < 0 ? -W / 2 + b : W / 2, y - 0.05, H - 0.001, -D / 2 + b - 0.01, D / 2 - b + 0.01, mat, bois, { r: 0.012 });
    for (const k of [-1, 1]) a.boite(k < 0 ? -W / 2 + b + 0.06 : 0.05, k < 0 ? -0.05 : W / 2 - b - 0.06, y, H - 0.006, s < 0 ? -D / 2 + b : D / 2 - b - 0.04, s < 0 ? -D / 2 + b + 0.04 : D / 2 - b, 'tissu', drap, { r: 0.008 });
    a.boite(s < 0 ? -W / 2 + b : W / 2 - b - 0.04, s < 0 ? -W / 2 + b + 0.04 : W / 2 - b, y, H - 0.006, -D / 2 + b + 0.06, D / 2 - b - 0.06, 'tissu', drap, { r: 0.008 });
  }
  for (const x of [-1, 0, 1]) for (const z of [-1, 1]) a.tour([[0.058, H + 0.0012], [0, H + 0.0016]], x * (W / 2 - b + 0.005), z * (D / 2 - b + (x ? 0.005 : -0.012)), 'noir', TEINTES.noir, { seg: 18 });
  const r = 0.028;
  const teintes = [JAUNE, ROUGE, TEINTES.ardoiseBleue, ROUGE, VERT, JAUNE];
  let k = 0;
  for (let rang = 0; rang < 3; rang++) for (let j = 0; j <= rang; j++) boule(a, W * 0.2 + rang * r * 1.75, y + r, (j - rang / 2) * r * 2.02, r, 'laque', teintes[k++], 8);
  boule(a, -W * 0.22, y + r, 0.03, r, 'ceramique', TEINTES.ceramique, 8);
  a.tube([-W * 0.36, y + 0.014, -D * 0.27], [W * 0.2, y + 0.009, -D * 0.18], 0.013, 0.006, 'bois', TEINTES.noyerClair, { seg: 8 });
};

/** LE PANIER DU CHIEN : un boudin ovale, ouvert devant, son coussin et un os. */
const panierChien: Fabrique = (a, { W, D, H }, c) => {
  const tissu = c.teinte ?? TEINTES.laineGrise;
  const R = W / 2;
  const sz = D / W;
  const b = Math.min(0.085, R * 0.25);
  // Le boudin : un tore ovale.
  const n = 6;
  const profil: [number, number][] = Array.from({ length: n + 1 }, (_, k): [number, number] => {
    const t = -Math.PI / 2 + (k / n) * Math.PI * 1.45;
    return [R - b + b * Math.cos(t), H / 2 + (H / 2) * Math.sin(t)];
  });
  a.tour(profil, 0, 0, 'tissu', tissu, { seg: 26, sz });
  a.tour([[R - b * 1.9, H * 0.3], [R * 0.5, H * 0.52], [0, H * 0.55]], 0, 0, 'linge', TEINTES.ecru, { seg: 26, sz });
  // L'os : un trait et quatre boules.
  const y = H * 0.55 + 0.02;
  a.tube([-0.07, y, -0.01], [0.07, y, 0.02], 0.014, 0.014, 'laque', TEINTES.linge, { seg: 8 });
  for (const s of [-1, 1]) for (const k of [-1, 1]) boule(a, s * 0.075, y, s * 0.015 + k * 0.016, 0.019, 'laque', TEINTES.linge, 6);
};

/** L'ARBRE À CHAT : des poteaux de corde, une niche, des plateaux moelleux. */
const arbreChat: Fabrique = (a, { W, D, H }, c) => {
  const peluche = c.teinte ?? TEINTES.ecru;
  const plat = (x0: number, x1: number, y: number, z0: number, z1: number, e = 0.045) => a.boite(x0, x1, y - e, y, z0, z1, 'tissu', peluche, { r: [0.03, 0.015, 0.03] });
  const poteau = (x: number, z: number, y0: number, y1: number) => {
    // La corde enroulée : des bagues serrées.
    const n = Math.max(3, Math.round((y1 - y0) / 0.12));
    const p: [number, number, boolean?][] = [];
    for (let k = 0; k < n; k++) p.push([0.034, y0 + (k * (y1 - y0)) / n], [0.041, y0 + ((k + 0.5) * (y1 - y0)) / n]);
    p.push([0.034, y1]);
    a.tour(p, x, z, 'papier', CORDE, { seg: 8 });
  };
  plat(-W / 2, W / 2, 0.045, -D / 2, D / 2);
  // La niche, son entrée ronde.
  const [n0, n1] = [H * 0.15, H * 0.36];
  poteau(-W * 0.36, -D * 0.33, 0.045, n0 - 0.045);
  a.boite(-W * 0.04, W / 2 - 0.02, 0.045, n1, -D * 0.4, D / 2 - 0.02, 'tissu', peluche, { r: 0.03, seg: 2, sans: ['bas'] });
  a.tube([W * 0.215, n1 * 0.55, -D * 0.4], [W * 0.215, n1 * 0.55, -D * 0.4 - 0.004], Math.min(0.1, W * 0.17), Math.min(0.1, W * 0.17), 'noir', TEINTES.anthracite, { seg: 20, bouts: 'haut' });
  plat(-W / 2 + 0.01, -W * 0.1, n0 + 0.02, -D / 2 + 0.02, 0.02);
  const xg = -W * 0.3;
  const xd = W * 0.3;
  poteau(xg, D * 0.3, 0.045, H - 0.18);
  poteau(xd, D * 0.24, n1, H * 0.66);
  plat(-W * 0.42, W * 0.1, H * 0.52, -D * 0.05, D / 2 - 0.01);
  plat(W * 0.02, W / 2 - 0.005, H * 0.7, -D * 0.2, D / 2 - 0.02);
  // Le nid, tout en haut : un panier rond.
  const r = Math.min(0.17, W * 0.3);
  a.tour([[0, H - 0.185], [r * 0.8, H - 0.18], [r, H - 0.12], [r, H - 0.02], [r - 0.02, H - 0.004], [r - 0.045, H - 0.03], [r - 0.06, H - 0.1], [0, H - 0.11]], -W / 2 + r + 0.002, D / 2 - r - 0.002, 'tissu', peluche, { seg: 16 });
  // La balle, au bout de son fil.
  a.tube([W * 0.42, H * 0.7 - 0.045, -D * 0.14], [W * 0.42, H * 0.7 - 0.2, -D * 0.14], 0.002, 0.002, 'noir', TEINTES.noyer, { seg: 4 });
  boule(a, W * 0.42, H * 0.7 - 0.22, -D * 0.14, 0.024, 'tissu', TEINTES.terreCuite, 10);
};

// ------------------------------------------------------------ l'accessibilité

/** LA BARRE D'APPUI : un tube d'acier, ses deux platines au mur. */
const barreAppui: Fabrique = (a, { W, D, H }, c) => {
  const [mat, acier]: [Matiere, string] = c.teinte ? ['laque', c.teinte] : ['inox', TEINTES.inox];
  const r = Math.min(0.016, D * 0.22);
  const R = Math.min(H / 2, 0.04);
  const [y, z] = [H / 2, -D / 2 + r];
  a.tube([-W / 2 + R, y, z], [W / 2 - R, y, z], r, r, mat, acier, { seg: 14 });
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - R);
    a.tube([x, y, z], [x, y, D / 2 - 0.006], r, r, mat, acier, { seg: 14, bouts: 'aucun' });
    // Le coude, arrondi.
    boule(a, x, y, z, r, mat, acier, 14);
    a.tube([x, y, D / 2], [x, y, D / 2 - 0.008], R, R, mat, acier, { seg: 20, bouts: 'haut' });
  }
};

/** LE SIÈGE DE DOUCHE : une assise à lattes rabattue du mur, son dossier. */
const siegeDouche: Fabrique = (a, { W, D, H }, c) => {
  const blanc = c.teinte ?? TEINTES.laque;
  const y = Math.min(0.1, H * 0.3);
  a.boite(-W / 2 + 0.03, W / 2 - 0.03, 0, H, D / 2 - 0.02, D / 2, 'inox', TEINTES.inoxBrosse, { r: 0.006 });
  const n = 5;
  const p = (D - 0.05) / n;
  for (let k = 0; k < n; k++) a.boite(-W / 2, W / 2, y, y + 0.025, -D / 2 + k * p, -D / 2 + (k + 1) * p - 0.012, 'laque', blanc, { r: 0.01, seg: 2 });
  for (const s of [-1, 1]) {
    a.boite(s * W * 0.33 - 0.013, s * W * 0.33 + 0.013, y - 0.026, y - 0.001, -D / 2 + 0.03, D / 2 - 0.02, 'inox', TEINTES.inox);
    a.tube([s * W * 0.33, 0.012, D / 2 - 0.02], [s * W * 0.33, y - 0.015, -D * 0.1], 0.01, 0.01, 'inox', TEINTES.inox, { seg: 8 });
  }
  for (let k = 0; k < 3; k++) a.boite(-W / 2 + 0.01, W / 2 - 0.01, H - 0.075 * (k + 1), H - 0.075 * k - 0.012, D / 2 - 0.044, D / 2 - 0.02, 'laque', blanc, { r: 0.01, seg: 2 });
};

/** LE LIT MÉDICALISÉ : tête relevée, barrières, roulettes, potence. */
const litMedical: Fabrique = (a, { W, D, H }, c) => {
  const [mat, corps] = facade(c);
  const e = 0.03;
  const y = Math.min(0.42, H * 0.42);
  for (const [z, h] of [[-D / 2 + 0.01, H * 0.72], [D / 2 - e - 0.01, H * 0.9]]) {
    a.boite(-W / 2 + 0.02, W / 2 - 0.02, 0.2, h, z, z + e, mat, corps, { r: [0.05, 0.05, 0.004], seg: 3 });
    const zR = Math.sign(z) * (D / 2 - 0.054);
    for (const s of [-1, 1]) roulette(a, s * (W / 2 - 0.08), zR, 0.12);
    for (const s of [-1, 1]) a.boite(s * (W / 2 - 0.08) - 0.02, s * (W / 2 - 0.08) + 0.02, 0.12, y - 0.07, zR - 0.015, zR + 0.015, 'inox', TEINTES.inox);
  }
  a.boite(-W / 2 + 0.07, W / 2 - 0.07, y - 0.07, y, -D / 2 + 0.04, D / 2 - 0.04, 'laque', PLASTIQUE, { r: 0.005 });
  a.boite(-W * 0.2, W * 0.2, 0.14, y - 0.07, -0.2, 0.25, 'noir', TEINTES.grisAppareil, { r: 0.01 });
  // Le matelas : à plat jusqu'aux hanches, puis le buste relevé.
  const [x, zP] = [W / 2 - 0.07, D * 0.12];
  a.boite(-x, x, y, y + 0.14, -D / 2 + 0.05, zP + 0.02, 'linge', TEINTES.linge, { r: 0.035, seg: 2, sans: ['bas'] });
  a.boite(-x - 0.006, x + 0.006, y + 0.05, y + 0.168, -D / 2 + 0.045, zP - 0.1, 'tissu', TEINTES.bleu, { r: 0.03, seg: 2, sans: ['bas'] });
  const L = D / 2 - 0.05 - zP;
  a.avec(tourner('x', -Math.min(0.5, Math.asin(Math.min(0.9, (H - y - 0.24) / L))), [0, y, zP]), () => {
    a.boite(-x, x, y, y + 0.14, zP, zP + L, 'linge', TEINTES.linge, { r: 0.035, seg: 2 });
    a.coussin(-x + 0.08, x - 0.08, y + 0.12, y + 0.24, zP + L - 0.4, zP + L - 0.03, 'y', 'linge', TEINTES.linge, { pince: 0.06, n: 6, dos: true });
  });
  // Les barrières : trois lisses de chaque côté.
  for (const s of [-1, 1]) {
    const xb = s * (W / 2 - 0.018);
    for (const h of [0.2, 0.3, 0.4]) a.tube([xb, y + h - 0.02, -D * 0.22], [xb, y + h - 0.02, D * 0.33], 0.011, 0.011, 'inox', TEINTES.inox, { seg: 8 });
    for (const z of [-D * 0.2, D * 0.05, D * 0.31]) a.boite(xb - 0.008, xb + 0.008, y - 0.03, y + 0.38, z - 0.014, z + 0.014, 'inox', TEINTES.inox);
  }
  // La télécommande, sur la barrière, et la potence.
  a.boite(W / 2 - 0.034, W / 2 - 0.002, y + 0.2, y + 0.36, -D * 0.13, -D * 0.09, 'noir', TEINTES.noir, { r: 0.008 });
  a.tube([-W / 2 + 0.08, 0.2, D / 2 - 0.012], [-W / 2 + 0.08, H - 0.01, D / 2 - 0.012], 0.011, 0.011, 'inox', TEINTES.inox, { seg: 8 });
};

/** LE FAUTEUIL ROULANT : ses deux grandes roues, ses repose-pieds, ses poignées. */
const fauteuilRoulant: Fabrique = (a, { W, D, H }, c) => {
  const toile = c.teinte ?? TEINTES.anthracite;
  const acier = TEINTES.inox;
  const R = 0.3;
  const zr = D / 2 - R - 0.02;
  const x = W / 2 - 0.09;
  const y = Math.min(0.5, H * 0.54);
  const T = (p: V3, q: V3, r = 0.012) => a.tube(p, q, r, r, 'inox', acier, { seg: 6 });
  const [zd, za] = [zr + 0.16, zr - 0.3];
  for (const s of [-1, 1]) {
    roue(a, s * (W / 2 - 0.045), R, zr, R, 0.03, 'x', { rayons: 8, seg: 22, pneu: TEINTES.noir });
    // La main courante, à l'extérieur de la roue.
    a.avec(composer(deplacer(s * (W / 2 - 0.008), R, zr), tourner('z', Math.PI / 2)), () => a.tour([[R - 0.046, -0.006, true], [R - 0.034, 0], [R - 0.046, 0.006, true], [R - 0.046, -0.006, true]], 0, 0, 'inox', acier, { seg: 22 }));
    // Le cadre : dossier, assise, accoudoir, jambe avant.
    T([s * x, 0.2, zd], [s * x, H - 0.06, zd]);
    T([s * x, H - 0.06, zd], [s * x, H - 0.03, zd + 0.1], 0.014);
    a.tube([s * x, H - 0.045, zd + 0.05], [s * x, H - 0.02, zd + 0.12], 0.017, 0.017, 'noir', TEINTES.noir, { seg: 8 });
    T([s * x, y - 0.02, zd], [s * x, y - 0.02, za]);
    T([s * x, 0.24, zd], [s * x, 0.24, za]);
    T([s * x, y + 0.2, zd], [s * x, y + 0.2, za + 0.06]);
    T([s * x, y + 0.2, za + 0.06], [s * x, 0.2, za + 0.02]);
    a.boite(s * x - 0.028, s * x + 0.028, y + 0.21, y + 0.24, za + 0.05, zd - 0.06, 'noir', TEINTES.noir, { r: 0.012 });
    T([s * x, y - 0.02, za], [s * (x - 0.06), 0.09, -D / 2 + 0.09]);
    // La palette, petite, au bout de sa potence.
    a.boite(s < 0 ? -x + 0.045 : x - 0.175, s < 0 ? -x + 0.175 : x - 0.045, 0.078, 0.094, -D / 2, -D / 2 + 0.14, 'noir', TEINTES.anthracite, { r: 0.006 });
    roue(a, s * x, 0.075, za + 0.05, 0.075, 0.028, 'x', { plein: true, seg: 12 });
    T([s * x, 0.13, za + 0.05], [s * x, 0.24, za + 0.05], 0.01);
  }
  T([-x, 0.24, zr - 0.1], [x, y - 0.03, zr - 0.1], 0.009);
  T([x, 0.24, zr - 0.08], [-x, y - 0.03, zr - 0.08], 0.009);
  a.boite(-x, x, y - 0.012, y, za, zd - 0.01, 'tissu', toile, { r: 0.004 });
  a.coussin(-x + 0.02, x - 0.02, y - 0.002, y + 0.065, za + 0.01, zd - 0.03, 'y', 'tissu', toile, { bord: 0.04, n: 5, dos: true });
  a.boite(-x, x, y + 0.08, H - 0.1, zd - 0.012, zd + 0.004, 'tissu', toile, { r: 0.004 });
};

// ------------------------------------------------------------ l'aiguillage

/** Chaque modèle, sous la clé de son article (en minuscules, comme `Commande.modele`). */
export const MODELES_MAISON: Record<string, Fabrique | undefined> = {
  armoirecoulissante: armoireCoulissante,
  commodelarge: commodeLarge,
  miroirsurpied: miroirSurPied,
  litescamotable: litEscamotable,
  litenfant: litEnfant,
  litgigogne: litGigogne,
  litmezzanine: litMezzanine,
  tablelanger: tableLanger,
  bureauenfant: bureauEnfant,
  coffrejouets: coffreJouets,
  chaisehaute: chaiseHaute,
  meubleangle: meubleAngle,
  colonnecuisine: colonneCuisine,
  frigoencastre: frigoEncastre,
  congelateur,
  evierdouble: evierDouble,
  hotteinclinee: hotteInclinee,
  ilotrepas: ilotRepas,
  banquetteangle: banquetteAngle,
  desserte,
  poubelle,
  canape4: (a, g, c) => canape(a, g, { ...c, modele: 'canape4' }),
  canapeconvertible: canapeConvertible,
  convertibleouvert: convertibleOuvert,
  meridienne,
  fauteuilrelax: fauteuilRelax,
  vitrine,
  tableovale: tableOvale,
  tableextensible: tableExtensible,
  poelegranules: poeleGranules,
  tapisrond: tapisRond,
  baignoireilot: baignoireIlot,
  baignoireangle: baignoireAngle,
  baignoiredouche: baignoireDouche,
  doucheangle: doucheAngle,
  lavemains: laveMains,
  colonnelinge: colonneLinge,
  etageresdb: etagereSdb,
  meublewc: meubleWc,
  panierlinge: panierLinge,
  bureauangle: bureauAngle,
  bureaudebout: bureauDebout,
  armoirebureau: armoireBureau,
  imprimante,
  tableaublanc: tableauBlanc,
  vestiaire,
  pateres,
  porteparapluies: porteParapluies,
  radiateurhuile: radiateurHuile,
  ventilateur,
  climmobile: climMobile,
  chaudiere,
  baclaver: bacLaver,
  etendoir,
  planche,
  etageremetal: etagereMetal,
  etabli,
  ballonthermo: ballonThermo,
  pompeachaleur: pompeAChaleur,
  velo,
  voiture,
  canapejardin: canapeJardin,
  tablejardinronde: tableJardinRonde,
  bainsoleil: bainSoleil,
  spa,
  piscine,
  potager,
  abri,
  coursemaison: tapisDeCourse,
  veloappart: veloAppart,
  babyfoot,
  billard,
  panierchien: panierChien,
  arbrechat: arbreChat,
  barreappui: barreAppui,
  siegedouche: siegeDouche,
  litmedical: litMedical,
  fauteuilroulant: fauteuilRoulant,
};
