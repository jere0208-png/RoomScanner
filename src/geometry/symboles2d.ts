/**
 * LE SYMBOLE 2D DE CHAQUE ARTICLE, vu de dessus.
 *
 * Demande du patron : « combler un max de demandes ». Un vélo, une voiture, un
 * évier double ou une douche d'angle qui sort en rectangle vide sur le plan
 * n'est pas un article du catalogue : c'est une boîte. Chacun a donc son
 * tracé, partagé par l'écran, le dossier PDF, le DXF et la vignette.
 *
 * Tout est en FRACTIONS de la demi-emprise (−1..1), le dos en +y comme dans
 * `furnitureStrokes`. Un tracé qui revient à son départ se remplit ; il cache
 * ce qui est dessiné avant lui. `corps` : l'emprise se cerne aussi.
 *
 * UN OBJET DU SCAN N'A PAS DE CLÉ : il garde le symbole de sa catégorie.
 */
type Pt = { x: number; y: number };
export interface Symbole {
  corps: boolean;
  traits: Pt[][];
}

/** Les outils de tracé, à la taille du meuble. */
function plume(w: number, d: number) {
  const [hw, hd] = [w / 2, d / 2];
  const m = Math.min(hw, hd);
  const pt = (x: number, y: number): Pt => ({ x: hw * x, y: hd * y });
  const ligne = (...v: number[]): Pt[] => {
    const l: Pt[] = [];
    for (let k = 0; k + 1 < v.length; k += 2) l.push(pt(v[k], v[k + 1]));
    return l;
  };
  return {
    /** Le rapport largeur sur profondeur, pour un tracé qui garde ses proportions. */
    m,
    hw,
    hd,
    ligne,
    /** Une forme fermée, par ses sommets. */
    forme: (...v: number[]) => ligne(...v, v[0], v[1]),
    rect: (x0: number, y0: number, x1: number, y1: number) => ligne(x0, y0, x1, y0, x1, y1, x0, y1, x0, y0),
    /** Un cercle vrai : son rayon se compte sur le petit côté. */
    rond: (x: number, y: number, r: number, n = 20): Pt[] =>
      Array.from({ length: n + 1 }, (_, k) => {
        const a = ((k % n) / n) * Math.PI * 2;
        return { x: hw * x + m * r * Math.cos(a), y: hd * y + m * r * Math.sin(a) };
      }),
    ovale: (x: number, y: number, rx: number, ry: number, n = 28): Pt[] =>
      Array.from({ length: n + 1 }, (_, k) => {
        const a = ((k % n) / n) * Math.PI * 2;
        return pt(x + rx * Math.cos(a), y + ry * Math.sin(a));
      }),
    arc: (x: number, y: number, rx: number, ry: number, a0: number, a1: number, n = 12): Pt[] =>
      Array.from({ length: n + 1 }, (_, k) => {
        const a = a0 + ((a1 - a0) * k) / n;
        return pt(x + rx * Math.cos(a), y + ry * Math.sin(a));
      }),
    /** Des traits parallèles, d'un bord à l'autre d'un cadre. */
    raies: (n: number, x0: number, y0: number, x1: number, y1: number, sens: 'x' | 'y'): Pt[][] =>
      Array.from({ length: n }, (_, k) => {
        const f = (k + 1) / (n + 1);
        return sens === 'x' ? ligne(x0 + (x1 - x0) * f, y0, x0 + (x1 - x0) * f, y1) : ligne(x0, y0 + (y1 - y0) * f, x1, y0 + (y1 - y0) * f);
      }),
  };
}
type Plume = ReturnType<typeof plume>;
type Dessin = (p: Plume) => Symbole;

const plein = (...traits: Pt[][]): Symbole => ({ corps: true, traits });
const libre = (...traits: Pt[][]): Symbole => ({ corps: false, traits });
const DEMI = Math.PI / 2;

/** Un meuble à une porte : sa façade et sa poignée, du côté de la pièce. */
const uneporte: Dessin = (p) => plein(p.ligne(-1, -0.86, 1, -0.86), p.ligne(0.35, -0.93, 0.7, -0.93));

/** Un lit : ses oreillers, sa couette, plus ce qui le distingue. */
const lit = (p: Plume, y0: number, y1: number, places: 1 | 2): Pt[][] => {
  const h = y1 - y0;
  const [a, b, r] = [y1 - h * 0.05, y1 - h * 0.24, y1 - h * 0.34];
  return [
    ...(places === 2 ? [p.rect(-0.82, b, -0.06, a), p.rect(0.06, b, 0.82, a)] : [p.rect(-0.7, b, 0.7, a)]),
    p.ligne(-1, r, 1, r),
  ];
};

const cadreMural: Dessin = (p) => plein(p.ligne(-1, 0, 1, 0));
const banc: Dessin = (p) => plein(...p.raies(3, -1, -0.8, 1, 0.8, 'x'));
/** Une colonne du sol au plafond : la croix du bâtiment. */
const colonne: Dessin = (p) => plein(p.ligne(-1, -1, 1, 1), p.ligne(-1, 1, 1, -1));
const etageres =
  (n: number): Dessin =>
  (p) =>
    plein(...p.raies(n, -1, -1, 1, 1, 'x'), p.ligne(-1, 0.72, 1, 0.72));
const tiroirsVus =
  (n: number): Dessin =>
  (p) =>
    plein(p.ligne(-1, -0.7, 1, -0.7), ...Array.from({ length: n }, (_, k) => p.rond(-1 + (2 * (k + 0.5)) / n, -0.84, 0.1, 10)), ...p.raies(n - 1, -1, -1, 1, -0.7, 'x'));
const plaqueAuMur =
  (n: number): Dessin =>
  (p) =>
    plein(...p.raies(n, -1, -1, 1, 1, 'x'));
/** Une douche : le receveur, ses diagonales de pente, sa bonde. */
const douche: Dessin = (p) => plein(p.ligne(-1, -1, 1, 1), p.ligne(-1, 1, 1, -1), p.rond(0, 0, 0.16));
const feuilles = (p: Plume, x: number, y: number, r: number): Pt[][] => [
  Array.from({ length: 25 }, (_, k) => {
    const a = ((k % 24) / 24) * Math.PI * 2;
    const q = p.m * r * (0.62 + 0.38 * Math.abs(Math.cos(3 * a)));
    return { x: p.hw * x + q * Math.cos(a), y: p.hd * y + q * Math.sin(a) };
  }),
];

/** Un fauteuil : son dossier, ses deux bras, son assise. */
const siege = (bras: number, dos: number): Dessin => (p) => plein(p.rect(-1, dos, 1, 1), p.rect(-1, -0.9, -1 + bras, dos), p.rect(1 - bras, -0.9, 1, dos));
const coque: Dessin = (p) => libre([...p.ligne(1, -1, -1, -1), ...p.arc(0, 0, 1, 1, 2 * DEMI, 0, 18), ...p.ligne(1, -1)], [...p.ligne(0.66, -0.9), ...p.arc(0, 0, 0.66, 0.66, 0, 2 * DEMI, 14), ...p.ligne(-0.66, -0.9)]);
/** Une chaise : son assise, et son dossier derrière. */
const assise: Dessin = (p) => libre(p.rect(-0.94, -1, 0.94, 0.72), p.rect(-1, 0.72, 1, 1));
const ovaleDeTable: Dessin = (p) => libre(p.ovale(0, 0, 1, 1, 36));
const plateau: Dessin = (p) => libre(p.rect(-1, -1, 1, 1));
const galetAuSol: Dessin = (p) => libre(Array.from({ length: 41 }, (_, k): Pt => {
  const a = (k / 40) * 4 * DEMI;
  const q = 0.94 + 0.06 * Math.cos(2 * a + 0.7);
  return { x: p.hw * q * Math.cos(a), y: p.hd * q * Math.sin(a) };
}));
const feuillage = (n: number): Dessin => (p) => libre(Array.from({ length: n * 8 + 1 }, (_, k): Pt => {
  const a = (k / (n * 8)) * 4 * DEMI;
  const q = p.m * (0.72 + 0.28 * Math.abs(Math.cos((n * a) / 2)));
  return { x: q * Math.cos(a), y: q * Math.sin(a) };
}), p.rond(0, 0, 0.3));
const ecranPose: Dessin = (p) => libre(p.rect(-0.9, -0.8, -0.66, 0.8), p.rect(0.66, -0.8, 0.9, 0.8), p.rect(-1, -0.12, 1, 0.2));
const vagues = (y: number, h: number, n: number): Dessin => (p) => libre(Array.from({ length: 49 }, (_, k): Pt => ({ x: p.hw * (-1 + k / 24), y: p.hd * (y + h * Math.sin((k / 48) * Math.PI * n)) })));

const DESSINS: Record<string, Dessin> = {
  // ------------------------------------------------------- les formes variées
  canapeCourbe: (p) => libre([...p.arc(0, -1, 1, 2, 0, 2 * DEMI, 24), ...p.arc(0, -1, 0.34, 0.5, 2 * DEMI, 0, 14), ...p.ligne(1, -1)], p.arc(0, -1, 0.82, 1.5, 0, 2 * DEMI, 20)),
  canapeScandinave: (p) => plein(p.rect(-1, 0.6, 1, 1), p.ligne(-0.94, -1, -0.94, 0.6), p.ligne(0.94, -1, 0.94, 0.6), p.ligne(0, -1, 0, 0.6)),
  canapeModulable: (p) => plein(p.rect(-1, 0.42, 1, 1), ...p.raies(2, -1, -1, 1, 1, 'x')),
  canapePanoramique: (p) => libre(p.forme(-1, -1, -0.46, -1, -0.46, 0.05, 0.46, 0.05, 0.46, -1, 1, -1, 1, 1, -1, 1), p.ligne(-0.86, -1, -0.86, 0.72, 0.86, 0.72, 0.86, -1)),
  canapeCannele: (p) => libre([...p.ligne(-1, -1, 1, -1, 1, 0.4), ...p.arc(0.8, 0.4, 0.2, 0.6, 0, DEMI, 6), ...p.arc(-0.8, 0.4, 0.2, 0.6, DEMI, 2 * DEMI, 6), ...p.ligne(-1, -1)], p.ligne(-0.86, -1, -0.86, 0.4, 0.86, 0.4, 0.86, -1), ...p.raies(9, -0.86, 0.4, 0.86, 0.96, 'x')),
  banquetteLit: (p) => plein(p.rect(-0.96, 0.55, 0.96, 1), p.ligne(0, -1, 0, 1), p.ligne(-0.96, -0.9, 0.96, -0.9)),
  fauteuilScandinave: siege(0.14, 0.6),
  fauteuilCannele: coque,
  fauteuilCoque: coque,
  fauteuilOreilles: siege(0.28, 0.5),
  fauteuilBascule: (p) => libre(p.ligne(-0.86, -1, -0.86, 1), p.ligne(0.86, -1, 0.86, 1), p.rect(-0.76, -0.8, 0.76, 0.5), p.rect(-0.76, 0.5, 0.76, 0.86)),
  fauteuilSuspendu: (p) => libre(p.rond(0, 0, 1, 32), p.ovale(0, 0, 0.66, 0.62), p.rond(0, 0.1, 0.1, 10)),
  fauteuilJeu: (p) => libre(p.rond(0, 0, 1, 5), p.rect(-0.66, -0.7, 0.66, 0.56), p.rect(-0.7, 0.56, 0.7, 0.86), p.rect(-0.94, -0.4, -0.72, 0.3), p.rect(0.72, -0.4, 0.94, 0.3)),
  chaiseCoque: assise,
  chaiseCannee: assise,
  chaiseMetal: assise,
  chaiseBarreaux: assise,
  chaiseHoussee: assise,
  chaiseLuge: assise,
  chaisePliante: assise,
  tabouretDossier: assise,
  tabouretMetal: plateau,
  bancTable: plateau,
  tableCannelee: (p) => libre(p.rond(0, 0, 1, 36), p.rond(0, 0, 0.42)),
  tableMarbre: (p) => libre(p.rond(0, 0, 1, 36), p.rond(0, 0, 0.08, 10)),
  tableBasseGalet: galetAuSol,
  tableBasseTambour: ovaleDeTable,
  tableBasseVerre: (p) => libre(p.rect(-1, -1, 1, 1), p.ligne(-0.7, -0.2, -0.3, -0.7), p.ligne(-0.5, 0.2, 0.1, -0.6)),
  tableBasseBloc: (p) => libre(p.rect(-1, -1, 0.3, 0.4), p.rect(-0.2, -0.2, 1, 1)),
  tablesGigognes: (p) => libre(p.rond(0.3, 0.2, 0.86, 30), p.rond(-0.5, -0.4, 0.6, 26)),
  tvPied: ecranPose,
  tvBras: (p) => libre(p.rect(-0.1, 0.9, 0.3, 1), p.ligne(0.1, 0.9, -0.24, 0.3, 0, -0.5), p.forme(-1, -0.56, -0.97, -0.7, 1, -1, 1, -0.86)),
  barreDeSon: plateau,
  tapisUni: (p) => plein(p.rect(-0.95, -0.93, 0.95, 0.93)),
  tapisMotif: (p) => plein([...p.ligne(0.2, -1), ...p.arc(0.55, -1, 0.35, 1, 2 * DEMI, 0, 12)], [...p.ligne(-0.8, 1), ...p.arc(-0.5, 1, 0.3, 0.9, 2 * DEMI, 4 * DEMI, 12)]),
  tapisOrient: (p) => plein(p.rect(-0.94, -0.91, 0.94, 0.91), p.rect(-0.84, -0.78, 0.84, 0.78), p.forme(-0.46, 0, 0, -0.56, 0.46, 0, 0, 0.56)),
  tapisJute: (p) => plein(...p.raies(5, -1, -1, 1, 1, 'y')),
  tapisGalet: galetAuSol,
  tapisCouloir: (p) => plein(...p.raies(9, -1, -1, 1, 1, 'y')),
  etagereFlottante: etageres(0),
  etagereEquerres: etageres(2),
  etagereTablettes: etageres(0),
  etagereCremaillere: etageres(2),
  litBois: (p) => plein(...lit(p, -0.96, 0.94, 2), p.rect(-1, 0.94, 1, 1), ...p.raies(9, -1, 0.94, 1, 1, 'x')),
  litPlateforme: (p) => plein(p.rect(-0.9, -0.95, 0.9, 0.92), ...lit(p, -0.95, 0.92, 2)),
  litCapitonne: (p) => plein(...lit(p, -1, 0.88, 2), p.rect(-1, 0.88, 1, 1), ...p.raies(5, -1, 0.88, 1, 1, 'x')),
  litMetal: (p) => plein(...lit(p, -0.96, 0.96, 2), p.ligne(-1, 0.96, 1, 0.96), p.ligne(-1, -0.96, 1, -0.96)),
  litBaldaquin: (p) => plein(...lit(p, -1, 1, 2), ...[-1, 1].flatMap((x) => [-1, 1].map((y) => p.rect(x, y, x * 0.92, y * 0.94)))),
  bureauTreteaux: (p) => libre(p.rect(-1, -1, 1, 1), p.ligne(-0.7, -0.9, -0.7, 0.9), p.ligne(0.7, -0.9, 0.7, 0.9)),
  bureauMetal: plateau,
  bureauTiroirs: (p) => libre(p.rect(-1, -1, 1, 1), p.ligne(-1, -0.84, 1, -0.84), p.ligne(-0.6, -0.92, -0.4, -0.92), p.ligne(0.4, -0.92, 0.6, -0.92)),
  bureauMural: (p) => libre(p.rect(-1, -1, 1, 1), p.rect(-1, 0.45, 1, 1)),
  secretaire: (p) => libre(p.rect(-1, -1, 1, 1), p.ligne(-1, 0.3, 1, 0.3), ...p.raies(3, -1, 0.3, 1, 1, 'x')),
  bureauJeu: (p) => libre(p.forme(-1, -0.8, -0.5, -0.8, -0.3, -1, 0.3, -1, 0.5, -0.8, 1, -0.8, 1, 1, -1, 1), p.rect(-0.45, 0.5, 0.45, 0.68)),
  rideauxDoubles: (p) => libre(...vagues(-0.4, 0.5, 14)(p).traits, p.ligne(-1, 0.7, 1, 0.7)),
  voilage: vagues(0, 0.6, 20),
  storeEnrouleur: plateau,
  storeBateau: cadreMural,
  storeVenitien: cadreMural,
  miroirArche: cadreMural,
  miroirGalet: cadreMural,
  miroirOvale: cadreMural,
  miroirVerriere: cadreMural,
  miroirSoleil: cadreMural,
  murDeCadres: plaqueAuMur(2),
  monstera: feuillage(7),
  palmier: feuillage(10),
  olivier: feuillage(12),
  ficusLyre: feuillage(6),
  sansevieria: (p) => libre(p.rond(0, 0, 1), p.forme(-0.5, 0.1, 0, -0.14, 0.5, 0.1), p.forme(-0.2, 0.5, 0.05, 0, 0.25, 0.5)),
  cactus: (p) => libre(p.rond(0, 0, 1), p.rond(0, 0, 0.42, 12), p.rond(-0.6, 0, 0.24, 10), p.rond(0.6, 0, 0.24, 10)),
  bouquetSec: (p) => libre(p.rond(0, 0, 0.5), ...Array.from({ length: 7 }, (_, k) => p.ligne(0, 0, Math.cos(k * 0.9), Math.sin(k * 0.9)))),
  // ------------------------------------------------------------ la chambre
  litCoffre: (p) => plein(p.rect(-1, 0.86, 1, 1), ...lit(p, -1, 0.86, 2), p.rect(-0.14, -0.98, 0.14, -0.86)),
  litEscamotable: (p) => plein(p.rect(-1, 0.62, 1, 1), p.ligne(-1, 1, 1, 0.62), p.ligne(-1, 0.62, 1, 1), ...lit(p, -1, 0.62, 2)),
  // Une seule porte, comme en 3D.
  meubleBas: uneporte,
  meubleBas40: uneporte,
  commodeLarge: tiroirsVus(2),
  commode: tiroirsVus(1),
  armoireCoulissante: (p) => plein(p.rect(-0.97, -0.82, 0.08, -0.62), p.rect(-0.08, -0.6, 0.97, -0.4), p.ligne(-1, 0.3, 1, 0.3), ...p.raies(9, -0.95, 0.12, 0.95, 0.48, 'x')),
  dressing: (p) => plein(p.ligne(-1, 0.1, 1, 0.1), ...p.raies(11, -0.95, -0.35, 0.95, 0.55, 'x')),
  portant: (p) => plein(p.ligne(-0.95, 0, 0.95, 0), ...p.raies(8, -0.9, -0.7, 0.9, 0.7, 'x')),
  miroirSurPied: (p) => libre(p.ligne(-0.7, -0.75, -0.45, 1), p.ligne(0.7, -0.75, 0.45, 1), p.rect(-1, -1, 1, -0.72)),
  bancLit: banc,
  bancEntree: banc,
  coiffeuse: (p) => plein(p.rect(-0.5, 0.7, 0.5, 0.92), p.ligne(-0.25, -0.8, 0.25, -0.8)),
  // -------------------------------------------------------------- l'enfant
  litEnfant: (p) => plein(p.rect(-1, 0.94, 1, 1), ...lit(p, -1, 0.94, 1), p.rect(-1, 0.02, -0.86, 0.94), p.rect(0.86, 0.02, 1, 0.94)),
  litBebe: (p) => plein(p.rect(-0.82, -0.9, 0.82, 0.9), ...p.raies(7, -1, -0.9, -0.82, 0.9, 'y'), ...p.raies(7, 0.82, -0.9, 1, 0.9, 'y'), p.ovale(0, 0.55, 0.42, 0.2)),
  litSuperpose: (p) => plein(...lit(p, -1, 0.96, 1), p.ligne(-0.9, -0.94, 0.9, 0.9), p.rect(0.62, -0.98, 0.94, -0.42), ...p.raies(2, 0.62, -0.98, 0.94, -0.42, 'y')),
  litGigogne: (p) => plein(p.rect(-1, 0.78, 1, 1), p.rect(-0.92, 0.36, -0.36, 0.76), p.rect(-0.28, 0.36, 0.28, 0.76), p.rect(0.36, 0.36, 0.92, 0.76), p.ligne(-1, -0.7, 1, -0.7), p.ligne(-0.45, -0.85, -0.25, -0.85), p.ligne(0.25, -0.85, 0.45, -0.85)),
  litMezzanine: (p) => plein(p.rect(-0.92, -0.72, -0.64, 0.72), p.ligne(-0.5, -1, -0.5, 1), p.rect(0.56, -1, 0.94, -0.62), ...p.raies(3, 0.56, -1, 0.94, -0.62, 'y'), p.ligne(-0.5, -0.62, 0.56, 1)),
  bureauEnfant: (p) => plein(p.rect(-1, 0.5, 1, 1), ...p.raies(3, 0.05, 0.55, 0.9, 0.95, 'x'), p.rect(-0.22, -0.75, 0.3, 0.1), p.rond(-0.62, 0.1, 0.18, 12)),
  tableLanger: (p) => plein(p.rect(-0.9, -0.9, 0.24, 0.84), p.ligne(-0.66, -0.9, -0.66, 0.84), p.ligne(0, -0.9, 0, 0.84), p.rect(0.42, 0.2, 0.88, 0.84)),
  coffreJouets: (p) => plein(p.rect(-0.94, -0.88, 0.94, 0.7), p.rond(-0.52, -0.1, 0.44), p.rect(-0.08, -0.5, 0.3, 0.3), p.rond(0.64, 0, 0.32)),
  chaiseHaute: (p) => libre(p.ligne(-0.98, -0.98, 0.98, 0.98), p.ligne(-0.98, 0.98, 0.98, -0.98), p.rect(-0.66, -0.6, 0.66, 0.7), p.rect(-0.62, 0.56, 0.62, 0.74), p.forme(-0.84, -0.3, -0.84, -0.8, -0.6, -0.98, 0.6, -0.98, 0.84, -0.8, 0.84, -0.3)),
  // ------------------------------------------------------------ la cuisine
  meubleAngle: (p) => libre(p.forme(-1, 1, 1, 1, 1, -1, -0.26, -1, -0.26, -0.26, -1, -0.26), p.ligne(-0.26, -0.26, 1, 1)),
  colonneCuisine: colonne,
  colonneSdb: colonne,
  frigoEncastre: (p) => plein(p.ligne(-1, -0.7, 1, -0.7), p.ligne(-1, -0.7, 1, 1), p.ligne(-1, 1, 1, -0.7), p.ligne(0.4, -0.86, 0.8, -0.86)),
  congelateur: (p) => plein(p.ligne(-1, -0.72, 1, -0.72), p.ligne(-0.5, 0.12, 0.5, 0.12), p.ligne(-0.26, -0.36, 0.26, 0.6), p.ligne(-0.26, 0.6, 0.26, -0.36)),
  evierDouble: (p) => plein(p.rect(-0.9, -0.76, -0.22, 0.56), p.rect(-0.15, -0.76, 0.53, 0.56), p.rond(-0.56, -0.1, 0.09, 10), p.rond(0.19, -0.1, 0.09, 10), p.rond(-0.185, 0.78, 0.12, 12), ...p.raies(4, 0.58, -0.7, 0.98, 0.5, 'x')),
  ilotRepas: (p) => plein(p.ligne(-1, 0.3, 1, 0.3), ...p.raies(2, -1, -1, 1, 0.3, 'x'), p.rond(-0.62, 0.68, 0.26), p.rond(0, 0.68, 0.26), p.rond(0.62, 0.68, 0.26)),
  ilot: (p) => plein(p.rect(-0.9, -0.86, 0.9, 0.86), p.ligne(0, -0.86, 0, 0.86)),
  hotte: (p) => plein(p.rect(-0.4, 0.2, 0.4, 1), p.ligne(-1, -1, -0.4, 0.2), p.ligne(1, -1, 0.4, 0.2)),
  hotteInclinee: (p) => plein(p.rect(-0.34, 0.1, 0.34, 1), p.ligne(-1, 0.1, 1, 0.1), p.ligne(-0.6, -0.75, 0.6, -0.75)),
  banquetteAngle: (p) => libre(p.forme(-1, 1, 1, 1, 1, -1, 0.35, -1, 0.35, 0.2, -1, 0.2), p.ligne(-1, 0.84, 0.88, 0.84, 0.88, -1), p.ligne(-0.33, 0.2, -0.33, 0.84), p.ligne(0.35, 0.2, 0.35, 0.84), p.ligne(0.35, 0.2, 0.88, 0.2)),
  desserte: (p) => plein(p.rect(-0.8, -0.8, 0.8, 0.8), p.ligne(-0.92, -0.9, -0.92, 0.9), p.ligne(0.92, -0.9, 0.92, 0.9), p.rond(-0.35, 0, 0.36), p.rond(0.38, 0.15, 0.22)),
  poubelle: (p) => plein(p.ligne(0, -0.8, 0, 1), p.ligne(-1, -0.8, 1, -0.8), p.ligne(-0.62, -0.92, -0.36, -0.92), p.ligne(0.36, -0.92, 0.62, -0.92), p.rond(-0.5, 0.1, 0.26), p.rond(0.5, 0.1, 0.26)),
  // -------------------------------------------------------------- le séjour
  canape4: (p) => plein(p.rect(-1, 0.45, 1, 1), p.rect(-1, -1, -0.84, 0.45), p.rect(0.84, -1, 1, 0.45), ...p.raies(3, -0.84, -1, 0.84, 0.45, 'x')),
  canapeConvertible: (p) => plein(p.rect(-1, 0.5, 1, 1), p.rect(-1, -1, -0.92, 0.5), p.rect(0.92, -1, 1, 0.5), p.ligne(0, -1, 0, 0.5), p.ligne(-0.92, -0.5, 0.92, -0.5)),
  convertibleOuvert: (p) => libre(p.rect(-0.84, -1, 0.84, 0.72), p.rect(-1, 0.72, 1, 1), p.rect(-1, 0.14, -0.84, 0.72), p.rect(0.84, 0.14, 1, 0.72), p.rect(-0.74, 0.32, -0.04, 0.66), p.rect(0.04, 0.32, 0.74, 0.66), p.ligne(-0.84, 0.16, 0.84, 0.16)),
  meridienne: (p) => plein(p.rect(-0.8, 0.62, 0.12, 1), p.rect(-1, -1, -0.8, 1), p.rect(-0.76, -0.5, -0.52, 0.4)),
  fauteuilRelax: (p) => libre(p.rect(-0.55, -1, 0.55, -0.52), p.rect(-0.55, -0.44, 0.55, 0.5), p.rect(-1, -0.4, -0.55, 0.66), p.rect(0.55, -0.4, 1, 0.66), p.rect(-0.62, 0.5, 0.62, 1), p.ligne(-0.35, 0.82, 0.35, 0.82)),
  vitrine: (p) => plein(p.ligne(-1, -0.8, 1, -0.8), p.ligne(0, -1, 0, -0.8), p.rond(-0.6, 0.1, 0.3), p.rond(0, 0.1, 0.3), p.rond(0.6, 0.1, 0.3)),
  tableOvale: (p) => libre(p.ovale(0, 0, 1, 1, 36)),
  tableExtensible: (p) => libre(p.rect(-1, -1, 1, 1), p.ligne(-0.58, -1, -0.58, 1), p.ligne(0.58, -1, 0.58, 1), p.ligne(-0.68, 0, -0.9, 0), p.ligne(-0.82, -0.12, -0.9, 0, -0.82, 0.12), p.ligne(0.68, 0, 0.9, 0), p.ligne(0.82, -0.12, 0.9, 0, 0.82, 0.12)),
  cheminee: (p) => plein(p.ligne(-1, 0.1, 1, 0.1), p.rect(-0.55, -0.6, 0.55, 0.1), p.ligne(-0.4, -0.35, 0.4, -0.2), p.ligne(-0.4, -0.2, 0.4, -0.35)),
  poeleGranules: (p) => plein(p.rect(-0.55, 0, 0.55, 0.84), p.ligne(-0.6, -0.72, 0.6, -0.72), p.ligne(-0.6, -0.86, 0.6, -0.86)),
  tapisRond: (p) => libre(p.rond(0, 0, 1, 36), p.rond(0, 0, 0.88, 36)),
  tapis: (p) => plein(p.rect(-0.9, -0.86, 0.9, 0.86)),
  piano: (p) => plein(p.ligne(-1, -0.2, 1, -0.2), p.rect(-0.94, -0.9, 0.94, -0.3), ...p.raies(14, -0.94, -0.9, 0.94, -0.3, 'x')),
  aquarium: (p) => plein(p.rect(-0.92, -0.8, 0.92, 0.8), p.ovale(-0.1, 0, 0.24, 0.34), p.forme(0.12, 0, 0.3, -0.28, 0.3, 0.28)),
  biblio: etageres(5),
  casiers2: etageres(1),
  casiers4: etageres(3),
  // ---------------------------------------------------------- la décoration
  tableauMural: cadreMural,
  cadresPhotos: plaqueAuMur(2),
  miroirRond: cadreMural,
  tableauPortrait: cadreMural,
  grandeToile: cadreMural,
  affiche: cadreMural,
  triptyque: plaqueAuMur(2),
  horloge: cadreMural,
  miroir: cadreMural,
  miroirLed: cadreMural,
  rideaux: (p) => libre([...Array.from({ length: 49 }, (_, k): Pt => ({ x: p.hw * (-1 + k / 24), y: p.hd * 0.8 * Math.sin((k / 48) * Math.PI * 14) }))]),
  // ---------------------------------------------------------- la salle d'eau
  douche,
  doucheItalienne: douche,
  doucheAngle: (p) => {
    const bord = [...p.ligne(1, 1, -1, 1), ...p.arc(0.44, 0.44, 1.44, 1.44, 2 * DEMI, 3 * DEMI, 14), ...p.ligne(1, -1, 1, 1)];
    return libre(bord, p.ligne(1, 1, -0.55, -0.55), p.rond(0.3, 0.3, 0.14), p.arc(0.44, 0.44, 1.32, 1.32, 2.15 * DEMI, 2.85 * DEMI));
  },
  baignoireDouche: (p) => plein(p.rect(-0.9, -0.78, 0.9, 0.78), p.rond(0.68, 0, 0.12, 12), p.rect(0, -0.96, 0.98, -0.86), p.rond(0.62, 0.34, 0.26)),
  baignoireIlot: (p) => libre(p.ovale(0, 0, 1, 1, 36), p.ovale(0, 0, 0.88, 0.8, 32), p.rond(0.4, 0, 0.1, 12), p.rond(0.55, 0.92, 0.09, 10)),
  baignoireAngle: (p) => libre(
    [...p.ligne(1, 1, -1, 1, -1, 0.2), ...p.arc(0.2, 0.2, 1.2, 1.2, 2 * DEMI, 3 * DEMI, 14), ...p.ligne(1, -1, 1, 1)],
    [...p.ligne(0.86, 0.86, -0.86, 0.86, -0.86, 0.24), ...p.arc(0.24, 0.24, 1.1, 1.1, 2 * DEMI, 3 * DEMI, 14), ...p.ligne(0.86, -0.86, 0.86, 0.86)],
    p.rond(0.3, 0.3, 0.09, 12),
  ),
  laveMains: (p) => plein(p.rect(-0.88, -0.78, 0.4, 0.74), p.rond(-0.24, 0, 0.12, 10), p.rond(0.7, 0, 0.22, 12)),
  doubleVasque: (p) => plein(p.rect(-0.88, -0.72, -0.1, 0.5), p.rect(0.1, -0.72, 0.88, 0.5), p.rond(-0.49, 0.74, 0.12, 12), p.rond(0.49, 0.74, 0.12, 12)),
  colonneLinge: (p) => plein(p.rond(0, 0, 0.62), p.rond(0, 0, 0.34), p.ligne(-1, -1, 1, 1)),
  sl: (p) => plein(p.rond(0, 0, 0.62), p.ligne(-0.3, 0.12, -0.1, -0.12, 0.1, 0.12, 0.3, -0.12)),
  etagereSdb: (p) => plein(p.ligne(-0.8, -1, -0.8, 1), p.ligne(0.8, -1, 0.8, 1), p.rect(-0.55, -0.6, 0.55, 0.6), p.ligne(-0.55, 0, 0.55, 0)),
  meubleWc: (p) => plein(p.ligne(0, -1, 0, 1), p.ligne(-0.84, -1, -0.84, 1), p.ligne(0.84, -1, 0.84, 1), p.rond(-0.14, -0.6, 0.1, 10), p.rond(0.14, -0.6, 0.1, 10)),
  panierLinge: (p) => libre(p.ovale(0, 0, 1, 1), p.ovale(0, 0, 0.8, 0.78), p.ligne(-0.5, 0.1, -0.2, -0.3, 0.1, 0.2, 0.5, -0.15)),
  secheServiettes: plaqueAuMur(5),
  // -------------------------------------------------------------- le bureau
  bureauAngle: (p) => libre(p.forme(-1, 1, 1, 1, 1, -1, 0.25, -1, 0.25, 0.07, -1, 0.07), p.rect(-0.5, 0.72, 0.1, 0.84), p.rect(0.34, -0.94, 0.92, -0.36)),
  bureau: (p) => libre(p.rect(-1, -1, 1, 1), p.rect(-0.35, 0.5, 0.35, 0.68), p.rect(-0.3, -0.45, 0.3, -0.1)),
  bureau160: (p) => libre(p.rect(-1, -1, 1, 1), p.rect(-0.3, 0.5, 0.3, 0.68), p.rect(-0.25, -0.45, 0.25, -0.1)),
  bureauDebout: (p) => libre(p.rect(-1, -1, 1, 1), p.rect(-0.76, -0.8, -0.68, 0.8), p.rect(0.68, -0.8, 0.76, 0.8), p.ligne(-0.68, 0, 0.68, 0), p.ligne(0, -0.45, 0, 0.45), p.ligne(-0.08, 0.25, 0, 0.45, 0.08, 0.25), p.ligne(-0.08, -0.25, 0, -0.45, 0.08, -0.25)),
  armoireBureau: (p) => plein(p.ligne(-1, -0.8, 1, -0.8), ...p.raies(11, -0.95, -0.4, 0.95, 0.8, 'x')),
  imprimante: (p) => libre(p.rect(-0.55, -1, 0.55, -0.3), p.ligne(-0.35, -0.8, 0.35, -0.8), p.rect(-1, -0.55, 1, 1), p.rect(-0.78, -0.2, 0.78, 0.78)),
  tableauBlanc: (p) => libre(p.rect(-1, 0.2, 1, 1), p.rect(-0.3, -1, 0.3, 0.2)),
  ordinateur: (p) => libre(p.rect(-1, -1, 1, 0.3), p.rect(-0.84, -0.28, 0.84, 0.18), p.rect(-0.3, -0.88, 0.3, -0.42), p.rect(-1, 0.3, 1, 1)),
  // ------------------------------------------------- posé sur un meuble
  livresPoses: (p) => libre(p.rect(-1, -1, 1, 1), p.forme(-0.86, -0.74, 0.72, -0.94, 0.86, 0.7, -0.7, 0.9), p.ligne(-0.86, -0.4, 0.74, -0.6)),
  vaseFleurs: (p) => libre(...feuilles(p, 0, 0, 1), p.rond(0, 0, 0.44), ...[0, 1, 2].map((k) => p.rond(0.62 * Math.cos(k * 2.1 + 0.5), 0.62 * Math.sin(k * 2.1 + 0.5), 0.2, 10))),
  corbeilleFruits: (p) => libre(p.rond(0, 0, 1, 28), p.rond(0, 0, 0.86), p.rond(-0.3, 0.26, 0.3, 14), p.rond(0.34, 0.22, 0.3, 14), p.rond(0, -0.32, 0.3, 14)),
  machineCafe: (p) => libre(p.rect(-1, -1, 1, 1), p.rect(-0.7, 0.05, 0.7, 0.84), p.rond(0, -0.62, 0.3, 14)),
  bouilloire: (p) => libre(p.rect(0.4, -0.16, 1, 0.16), p.rond(-0.2, 0, 1), p.rond(-0.2, 0, 0.62), p.forme(-0.86, -0.24, -1, 0, -0.86, 0.24)),
  grillePain: (p) => libre(p.rect(-1, -1, 0.92, 1), p.rect(-0.7, 0.2, 0.62, 0.52), p.rect(-0.7, -0.52, 0.62, -0.2), p.rect(0.92, -0.22, 1, 0.22)),
  bougies: (p) => libre(p.rect(-1, -1, 1, 1), ...[-0.6, 0.04, 0.64].map((x) => p.rond(x, 0, 0.5, 14)), ...[-0.6, 0.04, 0.64].map((x) => p.rond(x, 0, 0.1, 8))),
  cadrePose: (p) => libre(p.rect(-0.16, -0.2, 0.16, 1), p.rect(-1, -1, 1, -0.2), p.ligne(-1, -0.66, 1, -0.66)),
  enceinte: (p) => libre(p.rond(0, 0, 1), p.rond(0, 0, 0.8), p.ligne(-0.5, 0, -0.3, 0), p.ligne(0.3, 0, 0.5, 0)),
  serviettes: (p) => libre(p.rect(-1, -1, 1, 1), p.ligne(-1, -0.72, 1, -0.72), p.ligne(-0.5, -0.72, -0.5, 1)),
  // -------------------------------------------------------------- l'entrée
  portemanteau: (p) => libre(p.ligne(-0.7, -0.7, 0.7, 0.7), p.ligne(-0.7, 0.7, 0.7, -0.7), p.ligne(-1, 0, 1, 0), p.ligne(0, -1, 0, 1), p.rond(0, 0, 0.3)),
  pateres: (p) => libre(p.rect(-1, 0.4, 1, 1), ...[-0.8, -0.4, 0, 0.4, 0.8].map((x) => p.ligne(x, 0.4, x, -0.9))),
  vestiaire: (p) => plein(p.rect(-1, 0.74, 1, 1), ...[-0.72, -0.24, 0.24, 0.72].map((x) => p.ligne(x, 0.74, x, 0.42)), p.rect(-0.94, -0.9, 0.94, 0.2)),
  porteParapluies: (p) => libre(p.rond(0, 0, 1), p.rond(0, 0, 0.82), p.rond(-0.28, 0.1, 0.24, 12), p.rond(0.3, -0.12, 0.24, 12)),
  // -------------------------------------------------------------- le confort
  radiateur: plaqueAuMur(9),
  radiateurVertical: plaqueAuMur(5),
  radiateurHuile: (p) => plein(...p.raies(8, -1, -1, 0.8, 1, 'x'), p.ligne(-1, 0, 0.6, 0)),
  clim: (p) => plein(p.ligne(-0.92, -0.6, 0.92, -0.6), p.ligne(-0.92, -0.2, 0.92, -0.2), p.ligne(-1, 0.55, 1, 0.55)),
  climMobile: (p) => libre(p.rect(-0.28, 0.4, 0.28, 1), p.ligne(-0.28, 0.62, 0.28, 0.62), p.ligne(-0.28, 0.8, 0.28, 0.8), p.rect(-1, -1, 1, 0.42), p.ligne(-0.75, -0.74, 0.75, -0.74), p.ligne(-0.75, -0.52, 0.75, -0.52)),
  ventilateur: (p) => libre(p.rond(0, 0, 1, 24), ...[0, 1, 2].map((k) => {
    const [c, s] = [Math.cos((k * 4 * DEMI) / 3 - DEMI), Math.sin((k * 4 * DEMI) / 3 - DEMI)];
    const q = (u: number, v: number): Pt => ({ x: p.m * (u * c - v * s), y: p.m * (u * s + v * c) });
    return [q(0.1, 0), q(0.5, 0.3), q(0.82, 0.2), q(0.8, -0.06), q(0.1, 0)];
  }), p.rond(0, 0, 0.14, 12)),
  cumulus: (p) => libre(p.rond(0, 0, 1, 28), p.ligne(-0.4, -0.15, -0.13, 0.15, 0.13, -0.15, 0.4, 0.15)),
  chaudiere: (p) => plein(p.forme(0, 0.62, 0.3, 0.05, 0.2, -0.5, -0.2, -0.5, -0.3, 0.05), p.ligne(-0.8, -0.8, 0.8, -0.8)),
  // ----------------------------------------------- la buanderie, le garage
  bacLaver: (p) => plein(p.rect(-0.88, -0.86, 0.88, 0.62), p.rect(-0.7, -0.7, -0.1, 0.4), ...p.raies(4, -0.7, -0.7, -0.1, 0.4, 'y'), p.rond(0.45, -0.1, 0.1, 10), p.rond(0.2, 0.82, 0.12, 12)),
  etendoir: (p) => plein(...p.raies(11, -1, -1, 1, 1, 'x'), p.ligne(-0.54, -1, -0.54, 1), p.ligne(0.54, -1, 0.54, 1), p.ligne(-0.54, -0.9, 0.54, 0.9), p.ligne(-0.54, 0.9, 0.54, -0.9)),
  planche: (p) => libre([...p.ligne(1, -1, 1, 1, 0, 1), ...p.arc(-0.3, 0, 0.7, 1, DEMI, 3 * DEMI, 14), ...p.ligne(0, -1, 1, -1)], p.forme(0.8, -0.32, 0.8, 0.32, 0.5, 0.32, 0.3, 0, 0.5, -0.32)),
  etagereMetal: (p) => plein(p.rect(-0.9, -0.76, -0.1, 0.76), p.rect(0.1, -0.76, 0.9, 0.76), p.ligne(-0.9, 0, -0.1, 0), p.ligne(0.1, 0, 0.9, 0)),
  etabli: (p) => plein(p.ligne(-1, 0.8, 1, 0.8), p.rect(-0.84, -0.86, -0.56, -0.3), p.ligne(-0.84, -0.6, -0.56, -0.6), p.ligne(-0.86, -0.98, -0.54, -0.98), p.ligne(0, 0.1, 0.5, 0.1), p.rect(0.5, -0.12, 0.62, 0.32)),
  ballonThermo: (p) => libre(p.rond(0, 0, 1, 28), p.rond(-0.42, 0, 0.28), p.rond(0.42, 0, 0.28)),
  pompeAChaleur: (p) => plein(p.rond(-0.4, 0, 0.8), p.ligne(-0.4, 0, -0.4, -0.72), p.ligne(-0.4, 0, -0.12, 0.4), p.ligne(-0.4, 0, -0.68, 0.4), ...p.raies(3, 0.4, -0.7, 0.9, 0.7, 'y')),
  velo: (p) => libre(p.rect(-1, -0.08, -0.34, 0.08), p.rect(0.34, -0.08, 1, 0.08), p.ligne(-0.62, 0, 0.66, 0), p.forme(-0.02, 0, 0.12, -0.12, 0.34, -0.34, 0.4, 0, 0.34, 0.34, 0.12, 0.12), p.ligne(-0.24, -1, -0.42, -0.6, -0.46, 0, -0.42, 0.6, -0.24, 1), p.ligne(0.05, -0.4, 0.05, 0.4)),
  voiture: (p) => libre(
    p.rect(-1, -0.74, -0.8, -0.48), p.rect(0.8, -0.74, 1, -0.48), p.rect(-1, 0.46, -0.8, 0.72), p.rect(0.8, 0.46, 1, 0.72),
    p.forme(-0.6, -1, 0.6, -1, 0.86, -0.94, 0.92, -0.6, 0.92, 0.8, 0.84, 0.96, 0.6, 1, -0.6, 1, -0.84, 0.96, -0.92, 0.8, -0.92, -0.6, -0.86, -0.94),
    p.forme(-0.76, -0.4, 0, -0.48, 0.76, -0.4, 0.64, -0.16, -0.64, -0.16),
    p.forme(-0.64, 0.54, 0.64, 0.54, 0.74, 0.8, -0.74, 0.8),
    p.ligne(-0.8, -0.3, -0.7, -0.08, -0.7, 0.48, -0.8, 0.7), p.ligne(0.8, -0.3, 0.7, -0.08, 0.7, 0.48, 0.8, 0.7),
  ),
  // ------------------------------------------------------ le balcon, le jardin
  tableJardin: (p) => libre(p.rect(-1, -1, 1, 1), ...p.raies(5, -1, -1, 1, 1, 'y')),
  tableJardinRonde: (p) => libre(p.rond(0, 0, 1, 28), ...[-0.6, -0.3, 0, 0.3, 0.6].map((y) => p.ligne(-Math.sqrt(1 - y * y) * 0.96, y, Math.sqrt(1 - y * y) * 0.96, y))),
  canapeJardin: (p) => plein(p.rect(-1, 0.55, 1, 1), p.rect(-1, -1, -0.9, 1), p.rect(0.9, -1, 1, 1), p.ligne(0, -1, 0, 0.55), p.ligne(-0.9, -0.88, 0.9, -0.88)),
  transat: (p) => plein(p.ligne(-0.8, -1, -0.8, 1), p.ligne(0.8, -1, 0.8, 1), p.ligne(-0.8, 0.1, 0.8, 0.1), p.rect(-0.6, 0.62, 0.6, 0.9)),
  bainSoleil: (p) => plein(p.rect(-0.84, -0.98, 0.84, 0.98), p.ligne(-0.84, -0.42, 0.84, -0.42), p.ligne(-0.84, 0.14, 0.84, 0.14), p.rect(-0.6, 0.66, 0.6, 0.9)),
  jardiniere: (p) => plein(p.rect(-0.94, -0.82, 0.94, 0.82), ...[-0.66, -0.22, 0.22, 0.66].flatMap((x) => feuilles(p, x, 0, 0.7))),
  potager: (p) => plein(p.rect(-0.92, -0.88, 0.92, 0.88), ...[-0.5, 0, 0.5].flatMap((y) => [-0.66, -0.22, 0.22, 0.66].flatMap((x) => feuilles(p, x, y, 0.22)))),
  parasol: (p) => libre(p.rond(0, 0, 1, 8), ...Array.from({ length: 4 }, (_, k) => {
    const a = (k * Math.PI) / 4;
    const [x, y] = [p.m * Math.cos(a), p.m * Math.sin(a)];
    return [{ x: -x, y: -y }, { x, y }];
  }), p.rond(0, 0, 0.06, 10)),
  barbecue: (p) => plein(p.rect(-0.5, -0.8, 0.5, 0.8), ...p.raies(6, -0.5, -0.8, 0.5, 0.8, 'x'), p.ligne(-0.4, -0.94, 0.4, -0.94)),
  spa: (p) => plein(p.forme(-0.6, -0.8, 0.6, -0.8, 0.8, -0.6, 0.8, 0.6, 0.6, 0.8, -0.6, 0.8, -0.8, 0.6, -0.8, -0.6), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => p.rond(x * 0.58, y * 0.58, 0.12, 12)), ...[-0.22, 0.1].map((y) => Array.from({ length: 13 }, (_, k): Pt => ({ x: p.hw * (-0.4 + k / 15), y: p.hd * (y + 0.06 * Math.sin((k / 12) * Math.PI * 4)) })))),
  piscine: (p) => libre(p.rond(0, 0, 1, 40), p.rond(0, 0, 0.9, 40), ...[-0.28, 0.02, 0.32].map((y) => Array.from({ length: 17 }, (_, k): Pt => ({ x: p.hw * (-0.5 + k / 16), y: p.hd * (y + 0.045 * Math.sin((k / 16) * Math.PI * 6)) }))), p.rect(-0.11, -1, 0.11, -0.8), p.ligne(-0.11, -0.93, 0.11, -0.93), p.ligne(-0.11, -0.86, 0.11, -0.86)),
  abri: (p) => plein(p.ligne(0, -1, 0, 1), ...p.raies(6, -1, -1, 0, 1, 'y'), ...p.raies(6, 0, -1, 1, 1, 'y'), p.rect(-0.62, -1, 0.3, -0.94)),
  // --------------------------------------------------- le sport, les animaux
  courseMaison: (p) => plein(p.rect(-0.7, -0.96, 0.7, 0.5), ...p.raies(5, -0.7, -0.96, 0.7, 0.5, 'y'), p.rect(-0.9, 0.56, 0.9, 0.94), p.rect(-0.96, 0.1, -0.82, 0.6), p.rect(0.82, 0.1, 0.96, 0.6)),
  veloAppart: (p) => libre(p.rect(-0.9, -1, 0.9, -0.9), p.rect(-1, 0.9, 1, 1), p.rect(-0.1, -0.9, 0.1, 0.9), p.ovale(0, 0.45, 0.3, 0.36), p.forme(-0.4, -0.62, 0.4, -0.62, 0.32, -0.38, 0.1, -0.1, -0.1, -0.1, -0.32, -0.38), p.ligne(-0.64, 0.04, -0.72, 0.42, 0.72, 0.42, 0.64, 0.04), p.rect(-0.3, 0.44, 0.3, 0.58)),
  babyfoot: (p) => libre(p.rect(-1, -0.72, 1, 0.72), p.rect(-0.94, -0.64, 0.94, 0.64), p.rond(0, 0, 0.2), ...[-0.82, -0.585, -0.35, -0.117, 0.117, 0.35, 0.585, 0.82].map((x, k) => {
    const s = [0, 0, 1, 0, 1, 0, 1, 1][k] ? 1 : -1;
    return p.ligne(x, -0.78 * s, x, s);
  })),
  billard: (p) => plein(p.rect(-0.9, -0.82, 0.9, 0.82), ...[-0.9, 0, 0.9].flatMap((x) => [-0.84, 0.84].map((y) => p.rond(x, y, 0.1, 12))), ...[[0.4, 0], [0.5, -0.09], [0.5, 0.09], [0.6, -0.18], [0.6, 0], [0.6, 0.18]].map(([x, y]) => p.rond(x, y, 0.07, 8)), p.rond(-0.44, 0.05, 0.07, 8), p.ligne(-0.8, -0.5, -0.5, -0.05)),
  panierChien: (p) => libre(p.ovale(0, 0, 1, 1), p.ovale(0, 0, 0.72, 0.64), p.ligne(-0.22, 0, 0.22, 0), p.rond(-0.26, -0.09, 0.1, 10), p.rond(-0.26, 0.09, 0.1, 10), p.rond(0.26, -0.09, 0.1, 10), p.rond(0.26, 0.09, 0.1, 10)),
  arbreChat: (p) => plein(p.rect(0, -0.7, 0.92, 0.9), p.rond(0.44, -0.2, 0.3), p.rect(-0.94, -0.92, -0.2, 0.05), p.rond(-0.46, 0.44, 0.5), p.rond(-0.46, 0.44, 0.34)),
  // ------------------------------------------------------- ce qui finit une pièce
  // Tracés en pixels sur le plan, en mètres au PDF : tout s'y compte au rapport de la largeur sur la profondeur.
  teteLit: (p) => plein(...p.raies(5, -1, -1, 1, 1, 'x')),
  credence: cadreMural,
  paroiDouche: (p) => libre(p.rect(-1, -1, -0.94, 1), p.rect(-0.94, -0.3, 1, 0.3)),
  rideauDouche: (p) => libre(p.ligne(-1, -0.9, -1, 0.9), p.ligne(1, -0.9, 1, 0.9), p.ligne(-1, 0, 1, 0), ...vagues(0, 0.72, 20)(p).traits),
  tapisBain: (p) => plein(p.rect(-0.86, -0.78, 0.86, 0.78)),
  porteServiettes: (p) => plein(p.ligne(-1, -0.3, 1, -0.3), p.rect(-0.8, -0.96, 0.3, 0.3)),
  portePapier: (p) => libre(p.rect(-1, 0.7, 1, 1), p.rect(-0.8, -1, 0.8, 0.5)),
  claustra: (p) => plein(...p.raies(Math.max(4, Math.min(16, Math.round(p.hw / p.hd / 2.2))), -1, -1, 1, 1, 'x')),
  paravent: (p) => {
    const n = Math.max(2, Math.round(p.hw / p.hd / 1.43));
    return libre(p.ligne(...Array.from({ length: n + 1 }, (_, k) => [-1 + (2 * k) / n, k % 2 ? -0.96 : 0.96]).flat()), ...Array.from({ length: n + 1 }, (_, k) => p.rond(-0.97 + (1.94 * k) / n, k % 2 ? -0.9 : 0.9, 0.08, 8)));
  },
  tablePliante: (p) => {
    const k = Math.min(0.86, (0.325 * p.hd) / p.hw);
    // Un seul abattant levé : le corps est à droite.
    const seul = k < 0.8 && p.hw / p.hd < 1.3;
    return plein(...(seul ? [1 - 2 * k] : [-k, k]).map((x) => p.ligne(x, -1, x, 1)));
  },
  etagereAngle: (p) => libre([...p.ligne(1, 1, 1, -1), ...p.arc(1, 1, 2, 2, 2 * DEMI + DEMI, 2 * DEMI, 14), ...p.ligne(1, 1)], p.ligne(0.86, 0.86, -0.34, -0.34)),
  panierTresse: (p) => libre(p.ovale(0, 0, 1, 1), p.ovale(0, 0, 0.84, 0.8), p.ligne(-0.5, -0.66, 0.5, 0.66), p.ligne(-0.5, 0.66, 0.5, -0.66)),
  boiteRangement: (p) => plein(p.rect(-0.88, -0.84, 0.88, 0.84), p.rect(-0.2, -1, 0.2, -0.84)),
  coussins: (p) => {
    const n = Math.max(1, Math.round(p.hw / p.hd / 1.6));
    return libre(...Array.from({ length: n }, (_, k) => p.rect(-1 + (2 * k) / n + 0.02, k % 2 ? -1 : -0.7, -1 + (2 * (k + 1)) / n - 0.02, k % 2 ? 0.7 : 1)));
  },
  plaid: (p) => libre(p.rect(-1, -0.7, 1, 1), p.ligne(-1, 0.72, 1, 0.72), ...p.raies(11, -1, -1, 1, -0.7, 'x')),
  vaisselle: (p) => {
    // Un, deux, trois couverts de front, sur un rang ou deux (voir ses tailles).
    const [, n, deux] = ([[0.64, 1, 1], [1.47, 2, 1], [2.31, 3, 1], [3.14, 4, 1], [1.15, 1, 0], [2.65, 2, 0], [4.15, 3, 0], [5.65, 4, 0]] as const).reduce((a, b) => (Math.abs(b[0] - p.hw / p.hd) < Math.abs(a[0] - p.hw / p.hd) ? b : a));
    const rangs = deux ? [-1, 1] : [-1];
    const r = ((deux ? 0.36 : 0.62) * p.hd) / p.m;
    const y = rangs.length > 1 ? 1 - (r * p.m) / p.hd - 0.02 : 0;
    return libre(...rangs.flatMap((s) => Array.from({ length: n }, (_, k) => -1 + (2 * (k + 0.5)) / n).flatMap((x) => [p.rond(x, s * y, r), p.rond(x, s * y, r * 0.62, 14)])));
  },
  // -------------------------------------------------------- l'accessibilité
  barreAppui: (p) => libre(p.rect(-1, 0.6, -0.72, 1), p.rect(0.72, 0.6, 1, 1), p.ligne(-0.86, 0.6, -0.86, -0.6, 0.86, -0.6, 0.86, 0.6), p.ligne(-0.86, -1, 0.86, -1)),
  siegeDouche: (p) => plein(...p.raies(4, -1, -1, 1, 0.8, 'y'), p.rect(-0.9, 0.84, 0.9, 1)),
  litMedical: (p) => plein(...lit(p, -0.94, 0.94, 1), p.rect(-1, -0.4, -0.88, 0.66), p.rect(0.88, -0.4, 1, 0.66), p.ligne(-0.88, 0.1, 0.88, 0.1), p.ligne(0, -0.62, 0, -0.18), p.ligne(-0.22, -0.4, 0.22, -0.4)),
  fauteuilRoulant: (p) => libre(p.rect(-0.6, -1, -0.06, -0.66), p.rect(0.06, -1, 0.6, -0.66), p.ligne(-0.5, -0.66, -0.62, -0.3), p.ligne(0.5, -0.66, 0.62, -0.3), p.rect(-0.7, -0.34, 0.7, 0.6), p.rect(-0.7, 0.6, 0.7, 0.72), p.rect(-1, -0.2, -0.82, 0.94), p.rect(0.82, -0.2, 1, 0.94)),
};

/** Le symbole d'un article du catalogue, ou `null` : sa catégorie en a déjà un. */
export function symboleDuModele(modele: string | undefined, w: number, d: number): Symbole | null {
  const dessin = modele ? DESSINS[modele.replace(/^sur-mesure:/, '')] : undefined;
  return dessin ? dessin(plume(w, d)) : null;
}
