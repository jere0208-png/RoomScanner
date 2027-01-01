/**
 * LA DÉCORATION — tapis, rideaux et stores, miroirs, cadres, plantes.
 *
 * C'est elle qui fait qu'une pièce est la sienne. Aucune image : un motif de
 * tapis, une affiche sont des aplats de couleur posés à leur place ; une plante
 * est faite de ses vraies feuilles, à la forme de son espèce.
 */
import { attribut, borne, tapisBerbere, etoffePlissee, deplacer, composer, tourner, type Atelier, type Commande, type Gabarit, type Matiere } from './modeles3d';
import { debout, galet, jonc, metalDe, boisDe, plateauLibre, type Fabrique, type P2, type Peau, type V3 } from './formes3d';
import { METAUX, matiereDe } from './matieresAuChoix';
import { couronne } from './feuillages3d';
import { ENCRE, TEINTES, tonDe } from './teintes';

// ---------------------------------------------------------------- les tapis

/** Une couleur, plus claire (k > 1) ou plus sombre : le second ton d'un motif suit la couleur choisie. */
export function nuance(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k).toString(16).padStart(2, '0');
  return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`.toUpperCase();
}
const estClair = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.3 * ((n >> 16) & 255) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255) > 140;
};

/** Les motifs, et la couleur de fond de chacun quand on n'en choisit pas. */
const FOND: Record<string, string> = { uni: TEINTES.lin, bordure: '#ECE5D8', rayures: '#ECE5D8', damier: '#ECE5D8', arches: TEINTES.beige, orient: '#8E5546', jute: '#C2A274' };

/** LE TAPIS À MOTIF : un champ de laine, son dessin en aplats, jamais deux à la même hauteur. */
const tapisAMotif: Fabrique = (a, { W, D, H }, c) => {
  const motif = attribut(c, 'Motif') ?? 'berbere';
  if (motif === 'berbere') return tapisBerbere(a, { W, D, H }, c);
  const fond = c.teinte ?? FOND[motif] ?? TEINTES.ecru;
  const trait = estClair(fond) ? tonDe(fond, 0.66) : nuance(fond, 1.55);
  const h = Math.min(H, 0.016);
  const y = h - 0.003;
  a.boite(-W / 2, W / 2, 0, y, -D / 2, D / 2, 'tissu', motif === 'bordure' ? trait : fond, { r: [0.012, 0.005, 0.012], sans: ['bas'] });
  const rect = (x0: number, x1: number, z0: number, z1: number, couleur: string, etage = 1) => a.polygone([[x0, y + 0.0009 * etage, z0], [x1, y + 0.0009 * etage, z0], [x1, y + 0.0009 * etage, z1], [x0, y + 0.0009 * etage, z1]], [0, 1, 0], 'tissu', couleur);
  const [X, Z] = [W / 2 - 0.008, D / 2 - 0.008];
  const cadre = (m: number, e: number, couleur: string, etage = 1) => {
    rect(-X + m, X - m, -Z + m, -Z + m + e, couleur, etage);
    rect(-X + m, X - m, Z - m - e, Z - m, couleur, etage);
    rect(-X + m, -X + m + e, -Z + m + e, Z - m - e, couleur, etage);
    rect(X - m - e, X - m, -Z + m + e, Z - m - e, couleur, etage);
  };
  const enLong = W >= D;
  const [L, l] = enLong ? [X, Z] : [Z, X];
  // (u le long du tapis, v en travers) : un motif se dessine une fois, le tapis se tourne.
  const pan = (u0: number, u1: number, v0: number, v1: number, couleur: string, etage = 1) => (enLong ? rect(u0, u1, v0, v1, couleur, etage) : rect(v0, v1, u0, u1, couleur, etage));
  const poly = (pts: P2[], couleur: string, etage: number) => a.polygone(pts.map(([u, v]): V3 => (enLong ? [u, y + 0.0009 * etage, v] : [v, y + 0.0009 * etage, u])), [0, 1, 0], 'tissu', couleur);
  // Uni ne veut pas dire nu : un galon cousu tout autour, et le champ d'un ton plus clair.
  if (motif === 'uni') cadre(0.014, 0.011, tonDe(fond, estClair(fond) ? 0.84 : 1.3));
  else if (motif === 'bordure') rect(-X + 0.1, X - 0.1, -Z + 0.1, Z - 0.1, fond);
  else if (motif === 'rayures') {
    const n = Math.max(5, Math.round((2 * L) / 0.16)) | 1;
    const p = (2 * L) / n;
    for (let k = 1; k < n; k += 2) pan(-L + k * p, -L + (k + 1) * p, -l, l, trait);
  } else if (motif === 'damier') {
    const nu = Math.max(3, Math.round((2 * L) / 0.25));
    const nv = Math.max(2, Math.round((2 * l) / 0.25));
    for (let i = 0; i < nu; i++) for (let j = i % 2; j < nv; j += 2) pan(-L + (i * 2 * L) / nu, -L + ((i + 1) * 2 * L) / nu, -l + (j * 2 * l) / nv, -l + ((j + 1) * 2 * l) / nv, trait);
  } else if (motif === 'arches') {
    // Trois grandes formes rondes qui se répondent, dans les tons de la terre.
    const arche = (u: number, v: number, r: number, t0: number, couleur: string, etage: number) => poly(Array.from({ length: 17 }, (_, k): P2 => [u + r * Math.cos(t0 + (k * Math.PI) / 16), v + r * Math.sin(t0 + (k * Math.PI) / 16)]), couleur, etage);
    const r = Math.min(l * 0.92, L * 0.5);
    arche(-L * 0.38, -l, r, 0, c.teinte ? trait : TEINTES.terreCuite, 1);
    arche(-L * 0.38, -l, r * 0.62, 0, fond, 2);
    arche(L * 0.42, l, r * 0.95, Math.PI, c.teinte ? (estClair(fond) ? tonDe(fond, 0.82) : nuance(trait, 1.25)) : tonDe(TEINTES.sauge, 0.88), 1);
    arche(L * 0.42, l, r * 0.3, Math.PI, c.teinte ? trait : tonDe(TEINTES.ardoiseBleue, 0.75), 2);
  } else if (motif === 'orient') {
    const [clair, bleu] = [c.teinte ? nuance(fond, 1.6) : '#DCC9A6', c.teinte ? tonDe(fond, 0.55) : tonDe(TEINTES.ardoiseBleue, 0.58)];
    cadre(0.03, 0.02, clair);
    cadre(0.07, 0.1, bleu);
    cadre(0.19, 0.014, clair);
    // La bordure : des carrés sur la pointe, tous les quinze centimètres.
    const losange = (u: number, v: number, ru: number, rv: number, couleur: string, etage: number) => poly([[u - ru, v], [u, v - rv], [u + ru, v], [u, v + rv]], couleur, etage);
    const nu = Math.round((2 * L - 0.24) / 0.16);
    const nv = Math.round((2 * l - 0.24) / 0.16);
    for (let k = 0; k <= nu; k++) for (const s of [-1, 1]) losange(-L + 0.12 + (k * (2 * L - 0.24)) / nu, s * (l - 0.12), 0.04, 0.032, clair, 2);
    for (let k = 1; k < nv; k++) for (const s of [-1, 1]) losange(s * (L - 0.12), -l + 0.12 + (k * (2 * l - 0.24)) / nv, 0.032, 0.04, clair, 2);
    // Le médaillon, et ses deux pendants.
    const [ru, rv] = [(L - 0.24) * 0.62, (l - 0.24) * 0.86];
    losange(0, 0, ru, rv, bleu, 1);
    losange(0, 0, ru * 0.74, rv * 0.74, clair, 2);
    losange(0, 0, ru * 0.64, rv * 0.64, fond, 3);
    losange(0, 0, ru * 0.3, rv * 0.3, clair, 4);
    for (const s of [-1, 1]) for (const t of [-1, 1]) losange(s * (L - 0.24) * 0.78, t * (l - 0.24) * 0.74, 0.07, 0.09, clair, 1);
  } else if (motif === 'jute') {
    // Des tresses cousues bord à bord : une sur deux plus claire, un fil d'ombre entre elles, un galon autour.
    const g = 0.035;
    const n = Math.round((2 * (l - g)) / 0.075);
    const p = (2 * (l - g)) / n;
    const [clair, ombre] = estClair(fond) ? [1.07, 0.84] : [1.25, 0.7];
    for (let k = 0; k < n; k++) pan(-L + g, L - g, -l + g + k * p + (k ? 0.003 : 0), -l + g + (k + 1) * p, tonDe(fond, k % 2 ? 1 : clair));
    for (let k = 1; k < n; k++) pan(-L + g, L - g, -l + g + k * p, -l + g + k * p + 0.003, tonDe(fond, ombre));
    cadre(g - 0.004, 0.004, tonDe(fond, ombre));
  }
};

/** LE TAPIS ROND À MOTIF : uni, en jute tressé, ou cerclé. */
const tapisRondAMotif: Fabrique = (a, { W, D, H }, c) => {
  const motif = attribut(c, 'Motif') ?? 'cercles';
  const fond = c.teinte ?? (motif === 'jute' ? FOND.jute : motif === 'uni' ? FOND.uni : TEINTES.ecru);
  const h = Math.min(H, 0.02);
  const R = W / 2;
  const sz = D / W;
  a.tour([[R - 0.006, 0, true], [R, h * 0.5], [R - 0.01, h - 0.002, true], [0, h - 0.002]], 0, 0, 'tissu', fond, { seg: 48, sz });
  const anneaux: [number, number, string][] = motif === 'jute'
    ? Array.from({ length: Math.round(R / 0.11) - 1 }, (_, k): [number, number, string] => { const r = ((k + 1) * 0.11) / R; return [r - 0.004 / R, r + 0.004 / R, tonDe(fond, 0.72)]; })
    : motif === 'uni'
      ? [[0.9, 0.915, tonDe(fond, 0.82)]]
      : [[0.88, 0.94, c.teinte ? estClair(fond) ? tonDe(fond, 0.64) : nuance(fond, 1.5) : TEINTES.laineGrise], [0.6, 0.63, c.teinte ? tonDe(fond, 0.8) : TEINTES.terreCuite], [0.28, 0.31, c.teinte ? tonDe(fond, 0.64) : TEINTES.laineGrise]];
  for (const [r0, r1, t] of anneaux) a.tour([[R * r1, h, true], [R * r0, h, true]], 0, 0, 'tissu', t, { seg: 48, sz });
};

/** LE TAPIS GALET : un contour libre, épais, d'une seule couleur, son ombre de relief. */
const tapisGalet: Fabrique = (a, { W, D, H }, c) => {
  const fond = c.teinte ?? TEINTES.lin2;
  const h = Math.min(H, 0.022);
  const pts = galet(W, D, 44, 0.9);
  plateauLibre(a, pts, 0, h - 0.002, ['tissu', fond], 0.006);
  const t = tonDe(fond, 0.82);
  for (const k of [0.8, 0.5]) {
    const rang = (q: number) => pts.map(([x, z]): V3 => [x * q + W * 0.03 * (1 - k), h, z * q]);
    const n = pts.map((): V3 => [0, 1, 0]);
    a.bande(rang(k), rang(k - 0.018), n, n, 'tissu', t);
  }
};

// --------------------------------------------------------- rideaux et stores

/** La part de la fenêtre que couvre chaque pan. */
const COUVRE: Record<string, number> = { ouverts: 0.17, mi: 0.32, fermes: 0.502 };

function tringle(a: Atelier, W: number, y: number, z: number, c: Commande) {
  const [m, h] = metalDe(c, 'noir');
  a.tube([-W / 2 + 0.014, y, z], [W / 2 - 0.014, y, z], 0.0095, 0.0095, m, h, { seg: 8 });
  for (const s of [-1, 1]) a.tour([[0, y - 0.017], [0.013, y - 0.009], [0.0155, y], [0.013, y + 0.009], [0, y + 0.017]], s * (W / 2 - 0.0155), z, m, h, { seg: 10 });
}

/** LES RIDEAUX : deux pans de lin ou de velours, qu'on tire ou qu'on ouvre ; un voilage derrière s'il en faut un. */
const rideauxAuChoix = (voilage: 'seul' | 'derriere' | 'sans'): Fabrique => (a, { W, D, H }, c) => {
  const seul = voilage === 'seul';
  const double = voilage === 'derriere';
  const matiere: Matiere = attribut(c, 'Etoffe') === 'velours' ? 'velours' : 'voile';
  const tissu = c.teinte ?? (seul ? TEINTES.linge : double ? '#B9AE9E' : TEINTES.ecru);
  const part = COUVRE[attribut(c, 'Ouverture') ?? (seul ? 'fermes' : 'mi')] ?? COUVRE.mi;
  const yT = H - 0.018;
  const zAv = double ? -D / 2 + D * 0.3 : 0;
  const amp = double ? D * 0.28 : (D - 0.004) / 2;
  const plis = seul ? 11 : 9;
  const bas = 0.008;
  for (const s of [-1, 1]) {
    // Ouvert, le tissu se serre : autant de plis, sur moins de largeur.
    const l = W * part;
    const n = Math.max(4, Math.round(W * 0.5 * plis * (part > 0.4 ? 1 : 0.72)));
    etoffePlissee(a, s < 0 ? -W / 2 : W / 2 - l, s < 0 ? -W / 2 + l : W / 2, bas, yT - 0.012, zAv, amp, n, matiere, tissu, c.hasard, seul ? 4 : 5);
  }
  tringle(a, W, yT, zAv, c);
  if (double) {
    etoffePlissee(a, -W / 2 + 0.02, W / 2 - 0.02, 0.012, yT - 0.02, D / 2 - D * 0.16, D * 0.13, W * 10, 'voile', TEINTES.linge, c.hasard, 4);
    a.tube([-W / 2 + 0.01, yT - 0.012, D / 2 - D * 0.16], [W / 2 - 0.01, yT - 0.012, D / 2 - D * 0.16], 0.006, 0.006, 'laque', TEINTES.laque, { seg: 6 });
  }
};

/** La part descendue d'un store. */
const descente = (c: Commande, defaut: number) => borne(Number(attribut(c, 'Descente') ?? defaut * 100) / 100, 0.1, 1);

/** LE STORE ENROULEUR : un coffret, une toile tendue, sa barre, sa chaînette. */
const storeEnrouleur: Fabrique = (a, { W, D, H }, c) => {
  const toile = c.teinte ?? TEINTES.ecru;
  const hC = Math.min(0.085, H * 0.2);
  a.boite(-W / 2, W / 2, H - hC, H, -D / 2, D / 2, 'laque', TEINTES.laque, { r: [0, 0.02, 0.02], seg: 2 });
  const y = (H - hC) * (1 - descente(c, 0.6));
  const z = D / 2 - 0.026;
  a.boite(-W / 2 + 0.014, W / 2 - 0.014, y, H - hC + 0.002, z - 0.0015, z + 0.0015, 'voile', toile, { sans: ['haut'] });
  a.boite(-W / 2 + 0.012, W / 2 - 0.012, y - 0.001, y + 0.026, z - 0.009, z + 0.009, 'laque', TEINTES.laque, { r: [0, 0.006, 0.006] });
  a.boite(-W / 2 + 0.004, -W / 2 + 0.008, 0, H - hC, z - 0.002, z + 0.002, 'laque', TEINTES.pierre);
};

/** LE STORE BATEAU : une toile qui se replie en grands plis plats. */
const storeBateau: Fabrique = (a, { W, D, H }, c) => {
  const toile = c.teinte ?? TEINTES.lin;
  const [x0, x1] = [-W / 2, W / 2];
  const zM = D / 2;
  a.boite(x0, x1, H - 0.03, H, zM - 0.03, zM, 'laque', TEINTES.laque, {});
  const long = H * descente(c, 0.62);
  const y0 = H - long;
  // La toile tendue, puis les plis ramassés en bas : chacun avance un peu plus que celui d'au-dessus.
  const n = 4;
  const hp = Math.min(0.1, long * 0.14);
  const yP = y0 + hp * (1 + (n - 1) * 0.42);
a.boite(x0, x1, yP, H - 0.004, zM - 0.036, zM - 0.031, 'tissu', toile, { sans: ['bas'] });
  const nb = Math.max(1, Math.round((H - yP) / 0.3));
  for (let k = 1; k < nb; k++) a.dansLOmbre(0.84, () => a.boite(x0, x1, yP + ((H - yP) * k) / nb - 0.004, yP + ((H - yP) * k) / nb + 0.004, zM - 0.039, zM - 0.035, 'tissu', toile, { sans: ['arriere'] }));
  /*
    LES PLIS RAMASSÉS TOMBENT : chacun fait un ventre, et son ourlet se creuse d'un rien entre deux
    cordons. Des planches superposées faisaient un store de bois.
  */
  const av = (D - 0.04) / n;
  const m = 8;
  const rang = (y: number, z: number, creux: number): V3[] => Array.from({ length: m + 1 }, (_, i) => {
    const u = (i / m) * 2;
    const v = 2 * (u % 1 || (i === m ? 1 : 0)) - 1;
    return [x0 + ((x1 - x0) * i) / m, y - creux * (1 - v * v), z];
  });
  const vers = (ny: number, nz: number): V3[] => Array.from({ length: m + 1 }, () => [0, ny, nz]);
  for (let k = 0; k < n; k++) {
    // k = 0 : le pli du haut, contre la toile ; le dernier, en bas, avance le plus.
    const y = y0 + 0.008 + (n - 1 - k) * hp * 0.42;
    const z1 = zM - 0.036 - k * av;
    const z0 = zM - 0.038 - (k + 1) * av;
    const s = 0.008 + 0.002 * k;
    const l: [V3[], V3[], number][] = [[rang(y + hp, z1, 0), vers(0.75, -0.66), 0.66], [rang(y + hp * 0.62, z0 + av * 0.16, s * 0.3), vers(0.3, -0.95), 0.94], [rang(y + hp * 0.24, z0, s * 0.8), vers(-0.1, -1), 1.04], [rang(y, z0 + av * 0.5, s), vers(-0.85, -0.5), 0.8], [rang(y + hp * 0.1, z1 + 0.004, s), vers(-1, 0), 0.5]];
    for (let j = 0; j + 1 < l.length; j++) a.bande(l[j][0], l[j + 1][0], l[j][1], l[j + 1][1], 'tissu', toile, false, [l[j][2], l[j + 1][2]]);
  }
};

/** LE STORE VÉNITIEN : des lames inclinées, leurs échelles, un coffret mince. */
const storeVenitien: Fabrique = (a, { W, D, H }, c) => {
  const [m, lame]: Peau = c.teinte ? ['laque', c.teinte] : boisDe(c, 'naturel');
  a.boite(-W / 2, W / 2, H - 0.045, H, -D / 2, D / 2, m, lame, { r: 0.004 });
  const haut = H - 0.05;
  const y0 = haut * (1 - descente(c, 1));
  const l = Math.min(0.048, D * 0.9);
  const n = Math.max(3, Math.round((haut - y0) / 0.046));
  const pente = 0.55;
  const [dy, dz] = [(l / 2) * Math.sin(pente), (l / 2) * Math.cos(pente)];
  const [xa, xb] = [-W / 2 + 0.006, W / 2 - 0.006];
  for (let k = 0; k < n; k++) {
    const y = y0 + 0.03 + ((k + 0.5) * (haut - y0 - 0.03)) / n;
    const [av, ar]: [P2, P2] = [[y - dy, -dz], [y + dy, dz]];
    a.veiner(0);
    for (const s of [1, -1]) a.polygone([[xa, av[0] + 0.0012 * s, av[1]], [xb, av[0] + 0.0012 * s, av[1]], [xb, ar[0] + 0.0012 * s, ar[1]], [xa, ar[0] + 0.0012 * s, ar[1]]], [0, s * Math.cos(pente), -s * Math.sin(pente)], m, lame);
    a.polygone([[xa, av[0] - 0.0012, av[1]], [xb, av[0] - 0.0012, av[1]], [xb, av[0] + 0.0012, av[1]], [xa, av[0] + 0.0012, av[1]]], [0, 0, -1], m, lame);
  }
  a.boite(xa, xb, y0, y0 + 0.022, -l / 2, l / 2, m, lame, { r: 0.004 });
  const nb = Math.max(2, Math.round(W / 0.6) + 1);
  for (let k = 0; k < nb; k++) {
    const x = -W / 2 + 0.12 + (k * (W - 0.24)) / (nb - 1);
    a.boite(x - 0.008, x + 0.008, y0 + 0.02, haut, -dz - 0.003, -dz - 0.002, 'tissu', tonDe(lame, 0.85), { sans: ['haut', 'bas', 'arriere', 'gauche', 'droite'] });
  }
};

// -------------------------------------------------------------- les miroirs

const cadreFin = (c: Commande, defaut: string): Peau => (c.teinte ? ['laque', c.teinte] : metalDe(c, defaut));

/** Une glace de contour libre, contre le mur : son cadre, puis elle, un peu en avant. */
function glace(a: Atelier, contour: (e: number) => P2[], D: number, peau: Peau, bord: number) {
  const ep = Math.min(D, 0.03);
  debout(a, 0, D / 2, () => {
    plateauLibre(a, contour(0), 0, ep - 0.002, peau, 0.004);
    const pts = contour(bord);
    a.polygone(pts.map(([x, z]): V3 => [x, ep, z]), [0, 1, 0], 'miroir', TEINTES.chrome);
    const n = pts.map((): V3 => [0, 1, 0]);
    a.bande(pts.map(([x, z]): V3 => [x, ep, z]), contour(bord - 0.002).map(([x, z]): V3 => [x, ep - 0.002, z]), n, n, peau[0], peau[1]);
  });
}

/** LE MIROIR EN ARCHE : droit en bas, rond en haut. */
const miroirArche: Fabrique = (a, { W, D, H }, c) => {
  const contour = (e: number): P2[] => {
    const R = W / 2 - e;
    const yc = Math.max(H * 0.3, H - W / 2);
    return [[-R, e], [R, e], ...Array.from({ length: 25 }, (_, k): P2 => [R * Math.cos((k * Math.PI) / 24), yc + (H - e - yc) * Math.sin((k * Math.PI) / 24)])];
  };
  glace(a, contour, D, cadreFin(c, 'noir'), 0.016);
};

/** LE MIROIR GALET : un contour libre, presque sans cadre. */
const miroirGalet: Fabrique = (a, { W, D, H }, c) => {
  const contour = (e: number) => galet(W - 2 * e, H - 2 * e, 40, 1).map(([x, z]): P2 => [x, z + H / 2]);
  glace(a, contour, D, cadreFin(c, 'laiton'), 0.009);
};

/** LE MIROIR OVALE. */
const miroirOvale: Fabrique = (a, { W, D, H }, c) => {
  const contour = (e: number) => Array.from({ length: 44 }, (_, k): P2 => [(W / 2 - e) * Math.cos((k * Math.PI) / 22), H / 2 + (H / 2 - e) * Math.sin((k * Math.PI) / 22)]);
  glace(a, contour, D, cadreFin(c, 'laiton'), 0.014);
};

/** LE MIROIR VERRIÈRE : des carreaux, des fers fins. */
const miroirVerriere: Fabrique = (a, { W, D, H }, c) => {
  const [m, h] = cadreFin(c, 'noir');
  const z1 = D / 2;
  const ep = Math.min(D, 0.03);
  a.boite(-W / 2 + 0.01, W / 2 - 0.01, 0.01, H - 0.01, z1 - ep * 0.5, z1, 'miroir', TEINTES.chrome, { sans: ['arriere'] });
  const e = 0.02;
  for (const x of [-W / 2, W / 2 - e]) a.boite(x, x + e, 0, H, z1 - ep, z1, m, h);
  for (const y of [0, H - e]) a.boite(-W / 2 + e, W / 2 - e, y, y + e, z1 - ep, z1, m, h, { sans: ['gauche', 'droite'] });
  const nx = Math.max(1, Math.round(W / 0.35));
  const ny = Math.max(1, Math.round(H / 0.4));
  for (let k = 1; k < nx; k++) a.boite(-W / 2 + (W * k) / nx - 0.007, -W / 2 + (W * k) / nx + 0.007, e, H - e, z1 - ep * 0.9, z1 - ep * 0.5, m, h, { sans: ['haut', 'bas', 'arriere'] });
  for (let k = 1; k < ny; k++) a.boite(-W / 2 + e, W / 2 - e, (H * k) / ny - 0.007, (H * k) / ny + 0.007, z1 - ep * 0.88, z1 - ep * 0.5, m, h, { sans: ['gauche', 'droite', 'arriere'] });
};

/** LE MIROIR SOLEIL : des brins de rotin tout autour. */
const miroirSoleil: Fabrique = (a, { W, D, H }, c) => {
  const R = Math.min(W, H) / 2;
  const rotin = c.teinte ?? '#C39A6B';
  const [e, rg] = [0.0055, R * 0.46];
  debout(a, H / 2, D / 2, () => {
    const n = 36;
    for (let k = 0; k < n; k++) {
      const t = (k / n) * Math.PI * 2;
      const r = (k % 2 ? 0.86 : 1) * R - 0.003;
      a.tube([Math.cos(t) * rg * 0.95, 0.008, Math.sin(t) * rg * 0.95], [Math.cos(t) * r, 0.008, Math.sin(t) * r], e, e * 0.8, 'bois', rotin, { seg: 4, bouts: 'haut' });
    }
    a.tour([[rg * 0.97, 0, true], [rg * 1.1, 0, true], [rg * 1.12, 0.012], [rg * 1.04, 0.024], [rg * 0.97, 0.018, true]], 0, 0, 'bois', rotin, { seg: 32 });
    a.tour([[rg, 0.016, true], [0, 0.016]], 0, 0, 'miroir', TEINTES.chrome, { seg: 32 });
  });
};

// --------------------------------------------------------------- les cadres

/** Les sujets : des aplats, jamais l'œuvre de quelqu'un. */
export const SUJETS = ['paysage', 'formes', 'botanique', 'aplats', 'lignes', 'photo', 'soleil'] as const;
export type Sujet = (typeof SUJETS)[number];

/** CE QUI SE MONTRE DANS UN CADRE, du fond vers l'avant, par demi-millimètres. */
export function oeuvre(a: Atelier, x0: number, x1: number, y0: number, y1: number, z: number, sorte: string) {
  const [l, h] = [x1 - x0, y1 - y0];
  let k = 0;
  const plan = (pts: P2[], couleur: string, memePlan = false) => {
    if (!memePlan) k++;
    a.polygone(pts.map(([u, v]): V3 => [x0 + u * l, y0 + v * h, z - 0.0006 * k]), [0, 0, -1], 'papier', couleur);
  };
  const fond = (couleur: string) => plan([[0, 0], [1, 0], [1, 1], [0, 1]], couleur);
  const m = Math.min(l, h);
  const rond = (cx: number, cy: number, r: number, t0 = 0, t1 = Math.PI * 2, n = 24): P2[] => Array.from({ length: n + 1 }, (_, i): P2 => { const t = t0 + ((t1 - t0) * i) / n; return [cx + ((r * m) / l) * Math.cos(t), cy + ((r * m) / h) * Math.sin(t)]; });
  // Une colline n'est pas convexe : elle se pose en tranches, toutes au même plan.
  const colline = (bas: number, haut: number, dec: number, couleur: string, vague = 4.4, n = 12) => {
    const y = (u: number) => bas + (haut - bas) * (0.5 + 0.5 * Math.sin(u * vague + dec));
    for (let i = 0; i < n; i++) plan([[i / n, 0], [(i + 1) / n, 0], [(i + 1) / n, y((i + 1) / n)], [i / n, y(i / n)]], couleur, i > 0);
  };
  const arc = (cx: number, cy: number, r: number, e: number, couleur: string, t0 = 0, t1 = Math.PI) => {
    const [A, B] = [rond(cx, cy, r, t0, t1), rond(cx, cy, r - e, t0, t1)];
    for (let i = 0; i + 1 < A.length; i++) plan([A[i], A[i + 1], B[i + 1], B[i]], couleur, i > 0);
  };
  if (sorte === 'formes') {
    fond(ENCRE.papier);
    plan(rond(0.34, 0.62, 0.3), ENCRE.terre);
    plan([[0.46, 0.08], [0.86, 0.08], [0.86, 0.56], [0.46, 0.56]], ENCRE.ardoise);
    plan(rond(0.72, 0.7, 0.15), ENCRE.ocre);
  } else if (sorte === 'botanique') {
    fond(ENCRE.papier);
    const tige = (u: number, dx: number, haut: number, vert: string) => {
      const P = (t: number): P2 => [u + dx * t * t, 0.1 + (haut - 0.1) * t];
      const e = (0.006 * m) / l;
      for (let i = 0; i < 6; i++) plan([[P(i / 6)[0] - e, P(i / 6)[1]], [P(i / 6)[0] + e, P(i / 6)[1]], [P((i + 1) / 6)[0] + e, P((i + 1) / 6)[1]], [P((i + 1) / 6)[0] - e, P((i + 1) / 6)[1]]], vert, i > 0);
      const n = 6;
      for (let i = 1; i <= n; i++) for (const s of [-1, 1]) {
        const [x, y] = P((i / n) * 0.96);
        const L = 0.2 * (1.15 - i / n * 0.6);
        const [du, dv] = [(s * L * 0.82 * m) / l, (L * 0.6 * m) / h];
        const [tu, tv] = [(-s * L * 0.15 * m) / l, (L * 0.2 * m) / h];
        plan([[x, y], [x + du * 0.5 - tu, y + dv * 0.5 - tv], [x + du, y + dv], [x + du * 0.5 + tu, y + dv * 0.5 + tv]], vert, i > 1 || s > 0);
      }
    };
    tige(0.42, 0.12, 0.9, ENCRE.sapin);
    tige(0.62, 0.1, 0.62, ENCRE.sauge);
  } else if (sorte === 'aplats') {
    fond(ENCRE.papier);
    plan([[0.1, 0.52], [0.9, 0.52], [0.9, 0.9], [0.1, 0.9]], ENCRE.terre);
    plan([[0.1, 0.1], [0.9, 0.1], [0.9, 0.46], [0.1, 0.46]], ENCRE.ocre);
  } else if (sorte === 'lignes') {
    fond(ENCRE.blanc);
    for (let i = 0; i < 4; i++) arc(0.5, 0.2, 0.42 - i * 0.095, 0.045, [ENCRE.noir, ENCRE.terre, ENCRE.ocre, ENCRE.noir][i]);
    plan(rond(0.5, 0.78, 0.1), ENCRE.terre);
  } else if (sorte === 'photo') {
    fond(ENCRE.papier);
    plan(rond(0.3, 0.76, 0.07), ENCRE.blanc);
    colline(0.3, 0.72, 0.2, ENCRE.gris, 7);
    colline(0.16, 0.5, 2.2, ENCRE.ardoise, 6);
    colline(0.04, 0.26, 4, ENCRE.noir, 5);
  } else if (sorte === 'soleil') {
    fond(ENCRE.papier);
    plan(rond(0.5, 0.56, 0.3), ENCRE.terre);
    for (let i = 0; i < 4; i++) plan([[0.1, 0.14 + i * 0.07], [0.9, 0.14 + i * 0.07], [0.9, 0.175 + i * 0.07], [0.1, 0.175 + i * 0.07]], i % 2 ? ENCRE.terre : ENCRE.noir, false);
  } else {
    fond(ENCRE.papier);
    plan(rond(0.68, 0.68, 0.13), ENCRE.terre);
    colline(0.34, 0.56, 0.4, ENCRE.bleu);
    colline(0.2, 0.42, 2.6, ENCRE.sauge);
    colline(0.06, 0.26, 4.6, ENCRE.sapin);
  }
}

/** Un cadre : sa baguette, sa marie-louise s'il en a une, et ce qu'il montre. */
function unCadre(a: Atelier, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, peau: Peau, sujet: string, marge: number, b = 0.016) {
  const zf = z0 + 0.006;
  for (const [p, q] of [[y0, y0 + b], [y1 - b, y1]]) a.boite(x0, x1, p, q, z0, z1, peau[0], peau[1], { sans: ['arriere'] });
  for (const [p, q] of [[x0, x0 + b], [x1 - b, x1]]) a.boite(p, q, y0 + b, y1 - b, z0, z1, peau[0], peau[1], { sans: ['arriere', 'haut', 'bas'] });
  a.polygone([[x0 + b, y0 + b, zf], [x1 - b, y0 + b, zf], [x1 - b, y1 - b, zf], [x0 + b, y1 - b, zf]], [0, 0, -1], 'papier', ENCRE.blanc);
  const m = b + marge;
  oeuvre(a, x0 + m, x1 - m, y0 + m, y1 - m, zf, sujet);
}

/** La baguette : un bois, ou un métal. */
const baguette = (c: Commande, defaut: string): Peau => {
  const dite = attribut(c, 'Cadre');
  const metal = dite === 'laiton' ? matiereDe(METAUX, 'laiton') : undefined;
  if (metal) return [metal.mat, metal.hex];
  return c.teinte ? ['laque', c.teinte] : boisDe({ ...c, attributs: dite ? [`Bois:${dite}`] : [] }, defaut);
};

/** LE TABLEAU : une toile nue, tendue sur son châssis, ou une affiche sous son cadre. */
const tableau = (sujet: Sujet, genre: 'toile' | 'cadre' | 'passe'): Fabrique => (a, { W, D, H }, c) => {
  const s = attribut(c, 'Sujet') ?? sujet;
  const [z0, z1] = [-D / 2, D / 2];
  if (genre === 'toile' && !attribut(c, 'Cadre')) {
    a.boite(-W / 2, W / 2, 0, H, z0 + 0.004, z1, 'papier', ENCRE.papier, { sans: ['arriere'] });
    oeuvre(a, -W / 2, W / 2, 0, H, z0 + 0.004, s);
    return;
  }
  unCadre(a, -W / 2, W / 2, 0, H, z0, z1, baguette(c, 'noir'), s, genre === 'passe' ? Math.min(W, H) * 0.12 : 0, Math.min(0.022, Math.min(W, H) * 0.05));
};

/** LE MUR DE CADRES : six formats qui se répondent, à deux doigts l'un de l'autre. */
const murDeCadres: Fabrique = (a, { W, D, H }, c) => {
  const bois = baguette(c, 'noir');
  const clair = attribut(c, 'Cadre') || c.teinte ? bois : boisDe({ ...c, attributs: [] }, 'naturel');
  const j = 0.035;
  const [x1, x2] = [W * 0.36, W * 0.68];
  const [A, B, C] = [H * 0.58, H * 0.36, H * 0.54];
  const poses: [number, number, number, number, Peau, string][] = [
    [0, x1 - j / 2, 0, A - j / 2, bois, 'botanique'],
    [0, x1 - j / 2, A + j / 2, H, clair, 'lignes'],
    [x1 + j / 2, x2 - j / 2, 0, B - j / 2, clair, 'photo'],
    [x1 + j / 2, x2 - j / 2, B + j / 2, H, bois, 'formes'],
    [x2 + j / 2, W, 0, C - j / 2, bois, 'soleil'],
    [x2 + j / 2, W, C + j / 2, H, clair, 'paysage'],
  ];
  for (const [u0, u1, y0, y1, peau, s] of poses) unCadre(a, W / 2 - u1, W / 2 - u0, y0, y1, -D / 2, D / 2, peau, s, Math.min(u1 - u0, y1 - y0) * 0.13, 0.014);
};

// -------------------------------------------------------------- les plantes

/** Ce dont est fait le pot. */
export const POTS: { valeur: string; nom: string; mat: Matiere; hex: string }[] = [
  { valeur: 'terre', nom: 'Terre cuite', mat: 'terre', hex: '#BA7150' },
  { valeur: 'blanc', nom: 'Blanc', mat: 'ceramique', hex: TEINTES.ceramique },
  { valeur: 'noir', nom: 'Noir', mat: 'pierre', hex: '#3B3D40' },
  { valeur: 'gres', nom: 'Grès', mat: 'pierre', hex: '#A79C8C' },
  { valeur: 'panier', nom: 'Panier', mat: 'bois', hex: '#C39A6B' },
];

/** Le pot, sa terre ; rend la hauteur de la terre. */
function enPot(a: Atelier, c: Commande, defaut: string, r: number, h: number, sur = 0): number {
  const p = POTS.find((q) => q.valeur === attribut(c, 'Pot')) ?? POTS.find((q) => q.valeur === defaut) ?? POTS[0];
  const teinte = c.teinte ?? p.hex;
  if (p.valeur === 'panier') {
    // Un panier : un galbe, trois cordons, deux anses.
    a.tour([[0, sur], [r * 0.86, sur, true], [r, sur + h * 0.42], [r * 0.95, sur + h, true], [r * 0.88, sur + h, true], [r * 0.88, sur + h - 0.05, true]], 0, 0, 'bois', teinte, { seg: 22 });
    for (const k of [0.24, 0.5, 0.76]) a.tour([[r * (0.86 + 0.14 * Math.sin(k * 2.6)) + 0.004, sur + h * k - 0.006], [r * (0.87 + 0.14 * Math.sin(k * 2.6)) + 0.009, sur + h * k], [r * (0.86 + 0.14 * Math.sin(k * 2.6)) + 0.004, sur + h * k + 0.006]], 0, 0, 'bois', tonDe(teinte, 0.84), { seg: 22 });
  } else {
    a.tour([[0, sur], [r * 0.74, sur, true], [r, sur + h - 0.004], [r, sur + h, true], [r - 0.012, sur + h, true], [r - 0.014, sur + h - 0.035, true]], 0, 0, p.mat, teinte, { seg: 26 });
  }
  const y = sur + h - 0.03;
  a.tour([[r - 0.012, y, true], [0, y + 0.004]], 0, 0, 'terre', TEINTES.terreau, { seg: 16 });
  return y;
}

/** Une tige souple, de `p` à `q`, qui part vers le haut puis retombe ; rend ses points. */
const courbe = (p: V3, sommet: V3, q: V3, n: number): V3[] =>
  Array.from({ length: n + 1 }, (_, k): V3 => {
    const t = k / n;
    const f = (i: number) => (1 - t) * (1 - t) * p[i] + 2 * t * (1 - t) * sommet[i] + t * t * q[i];
    return [f(0), f(1), f(2)];
  });

/**
 * UNE FEUILLE DE MONSTERA : un cœur bombé, fendu en lobes arrondis qui filent vers la pointe.
 * Chaque lobe part de la nervure et s'élargit ; la fente n'est qu'un coin de jour au bord.
 * En doigts carrés, treize feuilles faisaient treize scies.
 */
function feuilleDecoupee(a: Atelier, base: V3, dir: V3, long: number, couleur: string) {
  const l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const d: V3 = [dir[0] / l, dir[1] / l, dir[2] / l];
  const lh = Math.hypot(d[0], d[2]) || 1;
  const t: V3 = [-d[2] / lh, 0, d[0] / lh];
  const n: V3 = [t[1] * d[2] - t[2] * d[1], t[2] * d[0] - t[0] * d[2], t[0] * d[1] - t[1] * d[0]];
  const s = n[1] < 0 ? -1 : 1;
  const N: V3 = [n[0] * s, n[1] * s, n[2] * s];
  // u le long de la nervure, v en travers ; les bords retombent, la pointe aussi.
  const P = (u: number, v: number): V3 => [0, 1, 2].map((i) => base[i] + d[i] * u * long + t[i] * v * long + N[i] * (0.1 * Math.abs(v) - 0.5 * v * v - u * u * 0.16) * long) as V3;
  // Chaque lobe : son pied sur la nervure, puis trois points de bord (u, v).
  const lobes: [number, number, [number, number][]][] = [
    [0, 0.14, [[-0.17, 0.12], [-0.14, 0.33], [0.06, 0.47]]],
    [0.14, 0.34, [[0.12, 0.5], [0.24, 0.53], [0.35, 0.47]]],
    [0.34, 0.54, [[0.42, 0.48], [0.53, 0.45], [0.61, 0.37]]],
    [0.54, 1, [[0.68, 0.37], [0.82, 0.25], [1, 0]]],
  ];
  for (const c of [-1, 1]) {
    for (const [k, [u0, u1, bord]] of lobes.entries()) {
      const nn: V3 = [N[0] + t[0] * c * 0.35, N[1], N[2] + t[2] * c * 0.35];
      // Un demi-ton entre deux lobes : la nervure se lit sans qu'on la dessine.
      a.dansLOmbre(k % 2 ? 1 : 0.9, () => a.polygone([P(u0, 0), ...bord.map(([u, v]) => P(u, v * c)), ...(k < 3 ? [P(u1, 0)] : [])], nn, 'feuillage', couleur));
    }
  }
}

/** Une feuille ronde, pliée sur sa nervure : celle du ficus lyre. */
function feuilleRonde(a: Atelier, base: V3, dir: V3, long: number, large: number, couleur: string) {
  const l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const d: V3 = [dir[0] / l, dir[1] / l, dir[2] / l];
  const lh = Math.hypot(d[0], d[2]) || 1;
  const t: V3 = [-d[2] / lh, 0, d[0] / lh];
  const n: V3 = [t[1] * d[2] - t[2] * d[1], t[2] * d[0] - t[0] * d[2], t[0] * d[1] - t[1] * d[0]];
  const s = n[1] < 0 ? -1 : 1;
  const P = (u: number, v: number): V3 => [0, 1, 2].map((i) => base[i] + d[i] * u * long + t[i] * v * large + n[i] * s * Math.abs(v) * 0.24 * large) as V3;
  for (const c of [-1, 1]) a.polygone([P(0, 0), P(0.24, 0.3 * c), P(0.62, 0.5 * c), P(0.88, 0.36 * c), P(1, 0)], [n[0] * s - t[0] * c * 0.35, n[1] * s, n[2] * s - t[2] * c * 0.35], 'feuillage', couleur);
}

/** Une place dans la couronne : on rentre ce qui dépasserait de la caisse. */
const dansLaCaisse = ({ W, D, H }: Gabarit, p: V3, m: number): V3 => [borne(p[0], -W / 2 + m, W / 2 - m), Math.min(p[1], H - m), borne(p[2], -D / 2 + m, D / 2 - m)];

/** LE MONSTERA : de longues tiges, de grandes feuilles à doigts. */
const monstera: Fabrique = (a, g, c) => {
  const { W, D, H } = g;
  const r = Math.min(W, D) / 2;
  const y = enPot(a, c, 'blanc', r * 0.5, Math.min(0.3, H * 0.3));
  const n = 14;
  for (let k = 0; k < n; k++) {
    const t = k * 2.4 + c.hasard() * 0.3;
    const e = k / (n - 1);
    const long = borne(r * (0.62 + 0.14 * c.hasard()), 0.12, 0.3);
    const loin = r - long - 0.016;
    const ray = loin * (0.95 - 0.6 * e);
    const haut = y + (H - y) * (0.34 + 0.6 * e);
    const q: V3 = [Math.cos(t) * ray, haut, Math.sin(t) * ray];
    jonc(a, courbe([Math.cos(t) * 0.02, y, Math.sin(t) * 0.02], [q[0] * 0.4, haut * 0.85 + 0.15 * H, q[2] * 0.4], q, 4), 0.006, 'feuillage', TEINTES.vert[0], { seg: 4 });
    feuilleDecoupee(a, q, [Math.cos(t), -0.5 + 0.7 * e, Math.sin(t)], long, TEINTES.vert[k % 3]);
  }
};

/** LE PALMIER D'INTÉRIEUR : des palmes qui s'arquent, leurs folioles de part et d'autre. */
const palmier: Fabrique = (a, g, c) => {
  const { W, D, H } = g;
  const r = Math.min(W, D) / 2;
  const y = enPot(a, c, 'panier', Math.min(r * 0.46, 0.2), Math.min(0.34, H * 0.2));
  const n = 9;
  for (let k = 0; k < n; k++) {
    const t = k * 2.4 + c.hasard() * 0.25;
    const droit = k % 3 === 0 ? 0.35 : k % 3 === 1 ? 0.72 : 1;
    const ray = (r - 0.02) * droit;
    const sommet = H - 0.02 - droit * H * 0.05;
    const bout: V3 = [Math.cos(t) * ray, y + (sommet - y) * (1 - 0.42 * droit), Math.sin(t) * ray];
    const pts = courbe([Math.cos(t) * 0.03, y, Math.sin(t) * 0.03], [Math.cos(t) * ray * 0.25, sommet * 1.14, Math.sin(t) * ray * 0.25], bout, 7).map((p) => dansLaCaisse(g, p, 0.03));
    jonc(a, pts, 0.0055, 'feuillage', TEINTES.vert[2], { seg: 3 });
    const vert = TEINTES.vert[k % 3];
    for (let i = 2; i <= 7; i++) for (const s of [-1, 1]) for (const q of i < 7 ? [0, 0.5] : [0]) {
      const A = pts[i];
      const B = pts[Math.min(7, i + 1)];
      const C = pts[i - 1];
      const base: V3 = [A[0] + (B[0] - A[0]) * q, A[1] + (B[1] - A[1]) * q, A[2] + (B[2] - A[2]) * q];
      const le = Math.hypot(A[0] - C[0], A[1] - C[1], A[2] - C[2]) || 1;
      const dir: V3 = [(A[0] - C[0]) / le - Math.sin(t) * s * 1.05, (A[1] - C[1]) / le - 0.35, (A[2] - C[2]) / le + Math.cos(t) * s * 1.05];
      const long = Math.min(0.28, r * 0.6) * (i === 7 ? 0.8 : 1 - Math.abs(i - 4.6) * 0.1);
      const ld = Math.hypot(dir[0], dir[1], dir[2]);
      const f = [0, 2].reduce((m, j) => { const lim = (j ? D : W) / 2 - 0.012; const v = base[j] + (dir[j] / ld) * long; return Math.abs(v) > lim ? Math.min(m, Math.max(0.2, (lim - Math.abs(base[j])) / Math.abs((dir[j] / ld) * long))) : m; }, 1);
      a.feuille(base, dir, [0, 1, 0], long * f, 0.042, vert);
    }
  }
};

/** L'OLIVIER : un tronc tordu, une boule de petites feuilles argentées. */
const olivier: Fabrique = (a, g, c) => {
  const { W, D, H } = g;
  const r = Math.min(W, D) / 2;
  const y = enPot(a, c, 'gres', Math.min(r * 0.56, 0.22), Math.min(0.34, H * 0.24));
  const yB = y + (H - y) * 0.42;
  jonc(a, [[0, y - 0.01, 0], [0.018, y + (yB - y) * 0.35, 0.01], [-0.014, y + (yB - y) * 0.7, -0.008], [0.004, yB, 0]], 0.017, 'bois', '#8C7A66', { seg: 7 });
  const [cy, ry] = [(yB + H) / 2 + 0.03, (H - yB) / 2];
  for (let k = 0; k < 8; k++) {
    const t = k * 2.4;
    const v = 0.2 + 0.7 * ((k * 0.37) % 1);
    jonc(a, courbe([0.004, yB - 0.03, 0], [Math.cos(t) * r * 0.25, yB + ry * 0.5, Math.sin(t) * r * 0.25], [Math.cos(t) * r * 0.72, yB + ry * 2 * v, Math.sin(t) * r * 0.72], 3), 0.006, 'bois', '#8C7A66', { seg: 4 });
  }
  couronne(a, c, g, { centre: [0, cy, 0], rayons: [r - 0.004, ry, r - 0.004], feuilles: 560, long: 0.105, large: 0.3, couleur: '#93A283', bosses: 0.22 });
};

/** LE CACTUS : des colonnes à côtes, deux bras. */
const cactus: Fabrique = (a, { W, D, H }, c) => {
  const r = Math.min(W, D) / 2;
  const y = enPot(a, c, 'terre', Math.min(r * 0.9, 0.16), Math.min(0.22, H * 0.28));
  const vert = TEINTES.vert[0];
  const colonne = (x: number, z: number, y0: number, y1: number, R: number) => {
    // Le creux des côtes est à l'ombre, leur arête au jour : d'un seul ton, c'était un ballon vert.
    const n = 10;
    const e: [number, number][] = [[y0, 0.86], [y1 - R, 1], [y1 - R * 0.42, 0.84], [y1 - R * 0.08, 0.46], [y1, 0.05]];
    const rang = (j: number, decal: number) => Array.from({ length: n * 2 }, (_, k): V3 => {
      const t = ((k + decal) / (n * 2)) * Math.PI * 2;
      const q = (k % 2 ? 0.78 : 1) * e[j][1] * R;
      return [x + Math.cos(t) * q, e[j][0], z + Math.sin(t) * q];
    });
    const rangs = e.map((_, j) => rang(j, 0));
    a.drap(n * 2, e.length - 1, (i, j) => rangs[j][i % (n * 2)], 'feuillage', vert, (i, j) => (i % 2 ? 0.42 : 1.18) * (j === 0 ? 0.75 : 1));
    // Les aréoles : un point clair, à pas réguliers, sur chaque arête.
    for (let k = 0; k < n; k++) {
      const t = (k / n) * Math.PI * 2;
      const pas = Math.max(0.045, (y1 - y0) / 8);
      for (let y = y0 + pas * (k % 2 ? 0.5 : 0.9); y < y1 - R * 0.8; y += pas) a.brin([x + Math.cos(t) * (R * 1.0), y - 0.006, z + Math.sin(t) * (R * 1.0)], [Math.cos(t) * 0.1, 1, Math.sin(t) * 0.1], [Math.cos(t), 0.2, Math.sin(t)], 0.012, 0.009, tonDe(vert, 2.6), [1, 1]);
    }
  };
  const R = Math.min(r * 0.42, 0.075);
  colonne(-r * 0.06, 0, y, H, R);
  const bras = (s: number, yA: number, yH: number, Rb: number) => {
    const x = s * (r - Rb - 0.005);
    jonc(a, [[s * R * 0.5, yA, 0], [x * 0.75, yA + 0.005, 0], [x, yA + 0.05, 0]], Rb * 0.78, 'feuillage', vert, { seg: 8 });
    colonne(x, 0, yA + 0.03, yH, Rb);
  };
  bras(1, y + (H - y) * 0.34, y + (H - y) * 0.78, R * 0.66);
  bras(-1, y + (H - y) * 0.5, y + (H - y) * 0.88, R * 0.6);
};

/** LA SANSEVIERIA : des lames droites, serrées, leur liseré clair. */
const sansevieria: Fabrique = (a, g, c) => {
  const { W, D, H } = g;
  const r = Math.min(W, D) / 2;
  const y = enPot(a, c, 'noir', r * 0.78, Math.min(0.26, H * 0.32));
  const n = 15;
  for (let k = 0; k < n; k++) {
    const t = k * 2.4;
    const s = Math.sqrt(k / n);
    const b: V3 = [Math.cos(t) * r * 0.5 * s, y - 0.01, Math.sin(t) * r * 0.5 * s];
    const haut = (H - y) * (1 - 0.42 * s * c.hasard()) * (k === 0 ? 1 : 0.97);
    const penche = 0.42 * r * s;
    const l = Math.min(0.032, r * 0.2);
    const face = t + 0.6 + c.hasard();
    const [cx, sz] = [Math.cos(face), Math.sin(face)];
    const nn: V3 = [-sz, 0.1, cx];
    const pt = (q: number, w: number): V3 => [b[0] + Math.cos(t) * penche * q * q + cx * w * l, b[1] + haut * q, b[2] + Math.sin(t) * penche * q * q + sz * w * l];
    const bords: [number, number][] = [[0, 0.6], [0.3, 0.95], [0.65, 0.9], [0.9, 0.5], [1, 0.02]];
    for (let i = 0; i + 1 < bords.length; i++) {
      const [[q0, w0], [q1, w1]] = [bords[i], bords[i + 1]];
      a.polygone([pt(q0, -w0 * 0.72), pt(q0, w0 * 0.72), pt(q1, w1 * 0.72), pt(q1, -w1 * 0.72)], nn, 'feuillage', TEINTES.vert[k % 2]);
      for (const e of [-1, 1]) a.polygone([pt(q0, e * w0 * 0.72), pt(q0, e * w0), pt(q1, e * w1), pt(q1, e * w1 * 0.72)], nn, 'feuillage', '#B9BE7C');
    }
  }
};

/** LE FICUS LYRE : un tronc nu, de grandes feuilles rondes vers le haut. */
const ficusLyre: Fabrique = (a, g, c) => {
  const { W, D, H } = g;
  const r = Math.min(W, D) / 2;
  const y = enPot(a, c, 'panier', Math.min(r * 0.6, 0.2), Math.min(0.34, H * 0.22));
  jonc(a, [[0, y - 0.01, 0], [0.012, y + (H - y) * 0.3, 0.008], [-0.008, y + (H - y) * 0.65, 0], [0, H - 0.1, 0]], 0.012, 'bois', tonDe('#8C7A66', 0.9), { seg: 6 });
  const n = 30;
  for (let k = 0; k < n; k++) {
    const e = k / (n - 1);
    const t = k * 2.4 + c.hasard() * 0.2;
    const long = borne(r * (0.86 - 0.3 * e), 0.1, 0.28);
    const yy = y + (H - y) * (0.34 + 0.56 * e);
    const dir: V3 = [Math.cos(t), 0.1 + 0.9 * e, Math.sin(t)];
    const ld = Math.hypot(dir[0], dir[1], dir[2]);
    const pas = Math.max(0, r - 0.012 - (long * Math.hypot(dir[0], dir[2])) / ld);
    const base: V3 = [Math.cos(t) * pas, Math.min(yy, H - 0.012 - (long * Math.max(0, dir[1])) / ld), Math.sin(t) * pas];
    if (pas > 0.03) a.tube([0, yy - 0.02, 0], base, 0.004, 0.003, 'bois', tonDe('#8C7A66', 0.9), { seg: 3, bouts: 'aucun' });
    feuilleRonde(a, base, dir, long, long * 0.78, TEINTES.vert[k % 3]);
  }
};

/** LE BOUQUET SEC : un vase haut, des plumeaux de pampa. */
const bouquetSec: Fabrique = (a, g, c) => {
  const { W, D, H } = g;
  const r = Math.min(W, D) / 2;
  const hv = Math.min(0.46, H * 0.4);
  const rv = Math.min(r * 0.5, 0.11);
  const p = POTS.find((q) => q.valeur === attribut(c, 'Pot') && q.valeur !== 'panier') ?? POTS[3];
  a.tour([[0, 0], [rv * 0.72, 0, true], [rv, hv * 0.34], [rv * 0.9, hv * 0.62], [rv * 0.42, hv * 0.88], [rv * 0.5, hv, true], [rv * 0.4, hv, true], [rv * 0.34, hv * 0.9]], 0, 0, p.mat, c.teinte ?? p.hex, { seg: 24 });
  const tons = ['#DCC9A6', TEINTES.beige, tonDe('#DCC9A6', 0.9)];
  const n = 8;
  for (let k = 0; k < n; k++) {
    const t = k * 2.4 + 0.3;
    const e = k === 0 ? 0 : 0.72 + 0.28 * ((k * 0.37) % 1);
    const haut = H * (k === 0 ? 1 : 0.8 + 0.16 * c.hasard());
    const ray = (r - 0.004) * e;
    const bout: V3 = [Math.cos(t) * ray, haut, Math.sin(t) * ray];
    const bas: V3 = [0, hv * 0.9, 0];
    const mi: V3 = [bout[0] * 0.3, hv + (haut - hv) * 0.42, bout[2] * 0.3];
    a.tube(bas, mi, 0.0025, 0.0025, 'tissu', '#C2A274', { seg: 3, bouts: 'aucun' });
    const d = Math.hypot(bout[0] - mi[0], bout[1] - mi[1], bout[2] - mi[2]);
    const pente = Math.acos((bout[1] - mi[1]) / d);
    const cap = Math.atan2(bout[0] - mi[0], bout[2] - mi[2]);
    const g0 = Math.min(0.04, r * 0.2);
    a.avec(composer(deplacer(mi[0], mi[1], mi[2]), composer(tourner('y', cap), tourner('x', pente))), () =>
      a.tour([[0.002, 0], [g0 * 0.6, d * 0.14], [g0, d * 0.4], [g0 * 0.72, d * 0.7], [0, d * 0.985]], 0, 0, 'tissu', tons[k % 3], { seg: 8 }),
    );
  }
};

/** Par la clé exacte du catalogue, en minuscules. */
export const MODELES_DECO: Record<string, Fabrique | undefined> = {
  tapis: tapisAMotif,
  tapisuni: tapisAMotif,
  tapismotif: tapisAMotif,
  tapisorient: tapisAMotif,
  tapisjute: tapisAMotif,
  tapiscouloir: tapisAMotif,
  tapisrond: tapisRondAMotif,
  tapisgalet: tapisGalet,
  rideaux: rideauxAuChoix('sans'),
  voilage: rideauxAuChoix('seul'),
  rideauxdoubles: rideauxAuChoix('derriere'),
  storeenrouleur: storeEnrouleur,
  storebateau: storeBateau,
  storevenitien: storeVenitien,
  miroirarche: miroirArche,
  miroirgalet: miroirGalet,
  miroirovale: miroirOvale,
  miroirverriere: miroirVerriere,
  miroirsoleil: miroirSoleil,
  tableaumural: tableau('paysage', 'cadre'),
  tableauportrait: tableau('botanique', 'passe'),
  grandetoile: tableau('aplats', 'toile'),
  affiche: tableau('lignes', 'passe'),
  murdecadres: murDeCadres,
  monstera,
  palmier,
  olivier,
  cactus,
  sansevieria,
  ficuslyre: ficusLyre,
  bouquetsec: bouquetSec,
};
