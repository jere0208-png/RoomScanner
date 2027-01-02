/**
 * LES LUMINAIRES EN VRAI — les modèles du catalogue (`luminaires.ts`), et d'où part leur lumière.
 *
 * Demande du patron (31/12/2026) : « refais le modélisme 3D de l'éclairage […]
 * tout doit être personnalisable et réaliste. Plus d'ampoules qui tombent ».
 *
 * Même atelier, même repère, même unité (le CENTIMÈTRE) que `appareils3d` : au
 * plafond, l'origine est au nu du plafond et le luminaire descend ; au mur, `z`
 * sort vers la pièce. Chaque pièce a son épaisseur, son intérieur se voit par
 * dessous, et son câble va jusqu'à la vraie hauteur demandée.
 *
 * CE QUI BRILLE A DU VOLUME. Un diffuseur peint d'une seule teinte est une tache
 * blanche. Chaque sommet lumineux porte donc sa clarté (le septième nombre, voir
 * `moduler`) : un globe est plus doux à ses bords, un tissu plus vif à hauteur de
 * sa lampe.
 */
import { Atelier, PAR_SOMMET, deplacer, tourner, type Matiere, type ModeleLocal } from './modeles3d';
import { tonDe } from './teintes';
import {
  TEINTE_DU_BLANC,
  hauteurDuCorps,
  modeleDe,
  spotsDuRail,
  teinteDe,
  type LuminaireComplet,
} from './luminaires';

type V3 = [number, number, number];
type Profil = [number, number, boolean?][];
interface P { x: number; z: number }

const BLANC = '#F3F2EE';
const NOIR = '#2C2D30';
const METAL = '#C6CACE';
const BAS: V3 = [0, -1, 0];

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c: number[]) => `#${c.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
/** Une matière traversée par la lumière : sa teinte, sous celle de la lampe. */
const eclaire = (matiere: string, lampe: string, force = 1) => {
  const [m, l] = [rgb(matiere), rgb(lampe)];
  return hex(m.map((x, k) => (x * l[k] * force) / 255));
};
const versLeBlanc = (h: string, k: number) => hex(rgb(h).map((x) => x + (255 - x) * k));
/** Un tissu, un papier que la lampe traverse : il pâlit, sans perdre sa couleur. */
const traverse = (matiere: string, lampe: string) => eclaire(versLeBlanc(matiere, 0.6), lampe);

/** La finition, et la matière qui la rend : un laiton et un acier sont du métal. */
interface Fini { mat: Matiere; c: string }
function finiDe(l: LuminaireComplet): Fini {
  const mat: Matiere =
    l.finition === 'laiton' || l.finition === 'acier' ? 'inox'
    : l.finition === 'chene' || l.finition === 'noyer' ? 'bois'
    : 'laque';
  return { mat, c: teinteDe(l) };
}

/**
 * COMBIEN DE CÔTÉS POUR UN ROND — relevé du patron : dans la chambre, la boule en
 * papier se voyait en polygone. Un contour se regarde de près, à hauteur d'œil :
 * ses côtés suivent son rayon (cm), et ne s'écartent pas du vrai cercle de plus
 * de quatre dixièmes de millimètre. Une petite lampe n'en paie pas le prix.
 */
const cotes = (r: number, maximum = 64) => Math.max(14, Math.min(maximum, 2 * Math.ceil(Math.PI / Math.acos(1 - 0.04 / Math.max(1, r)) / 2)));

/** La même silhouette, deux fois plus de points : la courbe passe par les anciens. Le bord, droit, reste droit. */
const adoucir = (s: [number, number][]): [number, number][] => s.flatMap((p, i): [number, number][] => {
  if (i === 0 || i + 1 >= s.length) return [p];
  const [a, d, q] = [s[i - 1], s[Math.min(s.length - 1, i + 2)], s[i + 1]];
  return [p, [0, 1].map((k) => (9 * (p[k] + q[k]) - a[k] - d[k]) / 16) as [number, number]];
});

const disque = (a: Atelier, r: number, y: number, mat: Matiere, c: string, seg: number, dessus = false) =>
  a.tour(dessus ? [[r, y], [0, y]] : [[0, y], [r, y]], 0, 0, mat, c, { seg });

/** Une calotte : du rayon `r` au pôle, entre deux angles (0 : le bas, π : le haut). */
const arc = (r: number, yc: number, t0: number, t1: number, n: number, k = 1): Profil =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = t0 + ((t1 - t0) * i) / n;
    return [Math.sin(t) * r, yc - Math.cos(t) * r * k];
  });

/** Le pavillon : la petite cuvette vissée au plafond, qui cache le raccordement. */
function pavillon(a: Atelier, f: Fini, r = 5) {
  a.tour([[0, -2.4], [r - 0.6, -2.4, true], [r, 0]], 0, 0, f.mat, f.c, { seg: 20 });
}
const fil = (a: Atelier, p: V3, q: V3, r = 0.22, c: string = NOIR) => a.tube(p, q, r, r, 'noir', c, { seg: 5, bouts: 'aucun' });

/** Une coque ouverte dessous : le dehors en montant, le dedans éclairé en redescendant, et son bord. */
function coque(a: Atelier, dehors: Profil, dedans: Profil, f: Fini, lampe: string, seg: number, segIn = seg) {
  a.tour(dehors, 0, 0, f.mat, f.c, { seg });
  a.tour([dedans[0], dehors[0]], 0, 0, f.mat, f.c, { seg });
  a.tour([...dedans].reverse(), 0, 0, 'lumiere', eclaire('#F6EEE0', lampe), { seg: segIn });
}

/** La lampe d'une coque : une petite sphère opaline, jamais un filament. */
const ampoule = (a: Atelier, r: number, y: number, lampe: string, seg = 12, n = 5) =>
  a.tour(arc(r, y, 0, Math.PI, n), 0, 0, 'lumiere', lampe, { seg });

/** Un tambour de tissu : le tissu traversé, ses deux joncs, et l'opaline qui ferme le bas. */
function tambour(a: Atelier, rb: number, rh: number, yb: number, yh: number, l: LuminaireComplet, lampe: string, seg: number, auPlafond = false) {
  const opaque = l.finition === 'noir';
  const c = teinteDe(l);
  const tissu = opaque ? c : traverse(c, lampe);
  const r = (y: number) => rb + ((rh - rb) * (y - yb)) / (yh - yb);
  const rang = (auPlafond ? [0, 0.45, 1] : [0, 0.3, 0.6, 1]).map((k): [number, number] => [r(yb + (yh - yb) * k), yb + (yh - yb) * k]);
  a.tour(opaque ? [rang[0], rang[rang.length - 1]] : rang, 0, 0, opaque ? 'tissu' : 'lumiere', tissu, { seg });
  // Le bas : le jonc, le retour du tissu, l'opaline.
  // Le jonc est cousu dans l'étoffe, que la lampe traverse : en tissu mat, vu d'en dessous, il cernait l'abat-jour d'un trait noir.
  a.tour([[rb - 0.5, yb, true], [rb, yb]], 0, 0, opaque ? 'tissu' : 'lumiere', opaque ? c : tonDe(tissu, 0.86), { seg });
  /*
    Au ras du plafond, on ne voit ni l'intérieur du jonc ni le dessus de l'étoffe : une opaline
    presque au bord, et un couvercle que seule la maquette regarde.
  */
  if (auPlafond) {
    disque(a, rb - 0.5, yb + 0.3, 'lumiere', lampe, seg);
    disque(a, rh, yh, 'lumiere', eclaire(opaque ? '#D9B878' : '#EDE4D3', lampe, 0.8), seg, true);
    return;
  }
  a.tour([[rb - 0.5, yb + 1.6], [rb - 0.5, yb]], 0, 0, 'lumiere', opaque ? eclaire('#D9B878', lampe) : traverse(c, lampe), { seg });
  a.tour([[0, yb + 1.6], [rb * 0.55, yb + 1.6], [rb - 0.5, yb + 1.6]], 0, 0, 'lumiere', lampe, { seg });
  a.tour([[rh, yh, true], [rh - 0.5, yh, true], [rh - 0.5, yh - 1.2, true], [0, yh - 1.2]], 0, 0, 'lumiere', eclaire(opaque ? '#D9B878' : '#EDE4D3', lampe, 0.8), { seg });
}

/** Une tête de spot, qui regarde vers le bas : son corps, son bord, sa lentille en retrait. */
function tete(a: Atelier, r: number, h: number, f: Fini, lampe: string, seg = 14) {
  a.tour([[r - 0.35, -h, true], [r, -h, true], [r, 0, true], [0, 0]], 0, 0, f.mat, f.c, { seg });
  a.tour([[r * 0.62, -h + 0.9], [r - 0.35, -h]], 0, 0, 'noir', '#1E1F22', { seg });
  disque(a, r * 0.66, -h + 0.85, 'lumiere', lampe, seg);
}

/** Un cadre et son verre, au nu du plafond : la profondeur du puits se peint, elle ne se creuse pas. */
function encastreRond(a: Atelier, R: number, f: Fini, lampe: string) {
  a.tour([[R * 0.76, -0.12, true], [R * 0.8, -0.55, true], [R * 0.97, -0.55], [R, 0]], 0, 0, f.mat, f.c, { seg: 24 });
  a.tour([[0, -0.14], [R * 0.44, -0.14], [R * 0.6, -0.13], [R * 0.76, -0.12]], 0, 0, 'lumiere', lampe, { seg: 24 });
}

function encastreCarre(a: Atelier, R: number, f: Fini, lampe: string) {
  const c = R * 0.78;
  a.boite(-R, R, -0.55, 0, -R, -c, f.mat, f.c, { sans: ['haut'] });
  a.boite(-R, R, -0.55, 0, c, R, f.mat, f.c, { sans: ['haut'] });
  a.boite(-R, -c, -0.55, 0, -c, c, f.mat, f.c, { sans: ['haut'] });
  a.boite(c, R, -0.55, 0, -c, c, f.mat, f.c, { sans: ['haut'] });
  const anneau = (r: number): V3[] => [[-r, -0.13, -r], [r, -0.13, -r], [r, -0.13, r], [-r, -0.13, r]];
  a.polygone(anneau(c * 0.6), BAS, 'lumiere', lampe);
  a.bande(anneau(c), anneau(c * 0.6), Array(4).fill(BAS), Array(4).fill(BAS), 'lumiere', lampe);
}

/** Le profilé d'un ruban, tronçon par tronçon : ses poutres, en travers du tracé (cm). */
function poutres(a: Atelier, chemin: P[], ferme: boolean, large: number, pieces: [number, number, number, number, Matiere, string][]) {
  for (let i = 0; i + 1 < chemin.length; i++) {
    const [p, q] = [chemin[i], chemin[i + 1]];
    const L = Math.hypot(q.x - p.x, q.z - p.z);
    if (L < 1e-6) continue;
    const u = { x: (q.x - p.x) / L, z: (q.z - p.z) / L };
    const w = { x: -u.z, z: u.x };
    // Aux angles, chaque tronçon va jusqu'au nu extérieur de l'autre.
    const g = ferme || i > 0 ? large / 2 : 0;
    const d = ferme || i + 2 < chemin.length ? large / 2 : 0;
    for (const [w0, w1, y0, y1, mat, c] of pieces) {
      const coin = (bout: 0 | 1, t: number, y: number): V3 => {
        const o = bout ? q : p;
        const s = bout ? d : -g;
        return [o.x * 100 + u.x * s + w.x * t, y, o.z * 100 + u.z * s + w.z * t];
      };
      a.bloc([y0, y1].flatMap((y) => [coin(0, w0, y), coin(1, w0, y), coin(1, w1, y), coin(0, w1, y)]), mat, c);
    }
  }
}

const versLeMur = tourner('x', Math.PI / 2);
/** La platine d'une applique : une pastille contre le mur. */
function platine(a: Atelier, r: number, f: Fini, e = 1.6) {
  a.avec(versLeMur, () => a.tour([[r, 0, true], [r, e - 0.4], [r - 0.4, e, true], [0, e]], 0, 0, f.mat, f.c, { seg: 20 }));
}

/** La clarté des sommets lumineux, modèle par modèle (`y` en cm, du bas au haut du corps). */
function moduler(m: ModeleLocal, f: (x: number, y: number, z: number, ny: number) => number) {
  for (const g of m.groupes) {
    if (g.mat !== 'lumiere') continue;
    for (let k = 0; k < g.v.length; k += PAR_SOMMET) g.v[k + 6] = f(g.v[k], g.v[k + 1], g.v[k + 2], g.v[k + 4]);
  }
}

/**
 * UN NOIR N'EST PAS UN TROU. Une laque sombre ne renvoie presque rien du jour
 * diffus : le dôme se lisait comme une silhouette découpée. Ce qu'elle a, en
 * vrai, c'est un reflet : les clartés de la pièce qui glissent sur son épaule,
 * et un dessus plus clair que ses flancs. Trois reflets au tour : d'où qu'on
 * regarde, on en voit un.
 */
const sombre = (c: string) => Math.max(...rgb(c)) <= 90;
function satiner(m: ModeleLocal) {
  for (const g of m.groupes) {
    if ((g.mat !== 'laque' && g.mat !== 'noir') || !sombre(g.couleur)) continue;
    for (let k = 0; k < g.v.length; k += PAR_SOMMET) {
      const [nx, ny, nz] = [g.v[k + 3], g.v[k + 4], g.v[k + 5]];
      const epaule = Math.exp(-(((ny - 0.5) / 0.26) ** 2));
      const cote = (0.5 + 0.5 * Math.cos(3 * Math.atan2(nz, nx) - 1)) ** 2;
      g.v[k + 6] = 1 + 0.7 * Math.max(0, ny) + epaule * (0.3 + 1.7 * cote);
    }
  }
}

/** Le modèle d'un luminaire, en centimètres. `trace` : celui d'un ruban, relatif à son premier point (m). */
export function fabriquerLuminaire(l: LuminaireComplet, trace?: { points: P[]; ferme: boolean }): ModeleLocal {
  const a = new Atelier();
  const m = modeleDe(l.modele);
  const T = l.taille * 100;
  const R = T / 2;
  const D = (l.descente ?? 0) * 100;
  const corps = m ? hauteurDuCorps(m, l.taille) * 100 : 0;
  /** Le bas, et le haut du corps d'une suspension. */
  const yb = -D;
  const yh = -D + corps;
  // L'œil se fait à une lampe : son diffuseur paraît plus blanc que sa lumière sur un mur.
  const lampe = versLeBlanc(TEINTE_DU_BLANC[l.blanc], 0.4);
  const f = finiDe(l);
  const monture: Fini = f.mat === 'inox' ? f : { mat: 'laque', c: f.c === NOIR ? NOIR : BLANC };
  let clarte: ((x: number, y: number, z: number, ny: number) => number) | null = null;
  /** Le bord d'une sphère est plus doux que son cœur. */
  const boule = (r: number, yc: number) => (x: number, y: number) => 0.86 + 0.14 * Math.max(0, 1 - Math.abs(y - yc) / r);

  const faire = () => {
    switch (l.modele) {
      case 'abat-jour':
        pavillon(a, monture);
        fil(a, [0, -2.4, 0], [0, yh - 1.2, 0]);
        tambour(a, R, R * 0.84, yb, yh, l, lampe, cotes(R));
        clarte = (_x, y, _z, ny) => (Math.abs(ny) > 0.7 ? 1 : 0.86 + 0.2 * Math.exp(-(((y - yb) / corps - 0.42) ** 2) / 0.07));
        break;
      case 'globe-opalin': {
        const yc = yb + R;
        pavillon(a, f);
        fil(a, [0, -2.4, 0], [0, yh, 0]);
        a.tour([[R * 0.34, yh - 5.6], [R * 0.34, yh - 3, true], [1.2, yh - 1.6], [0.8, yh]], 0, 0, f.mat, f.c, { seg: 18 });
        a.tour(arc(R, yc, 0, Math.PI * 0.94, 20), 0, 0, 'lumiere', lampe, { seg: cotes(R) });
        clarte = boule(R, yc);
        break;
      }
      case 'dome':
      case 'cloche':
      case 'cone-ceramique': {
        // Trois silhouettes, une même construction : (rayon, hauteur) du bord au col, de 0 à 1.
        const s: [number, number][] =
          l.modele === 'dome' ? [[1, 0], [1, 0.05], [0.96, 0.29], [0.9, 0.44], [0.81, 0.59], [0.69, 0.72], [0.54, 0.84], [0.35, 0.94], [0.13, 1]]
          : l.modele === 'cloche' ? [[1, 0], [0.86, 0.1], [0.72, 0.26], [0.62, 0.46], [0.54, 0.66], [0.4, 0.84], [0.14, 1]]
          : [[1, 0], [0.97, 0.05], [0.72, 0.36], [0.45, 0.7], [0.26, 0.92], [0.12, 1]];
        const col = l.modele === 'cone-ceramique' ? 3 : 5;
        const h = corps - col;
        const e = l.modele === 'cone-ceramique' ? 0.7 : 0.35;
        pavillon(a, monture);
        fil(a, [0, -2.4, 0], [0, yh, 0]);
        a.tour([[R * 0.13, yb + h, true], [Math.max(1.3, R * 0.13), yb + h + 0.3], [Math.max(1.1, R * 0.11), yh - 0.5], [0.3, yh]], 0, 0, l.modele === 'cone-ceramique' ? 'bois' : 'laque', l.modele === 'cone-ceramique' ? '#D2B48C' : f.mat === 'inox' ? NOIR : f.c, { seg: 14 });
        const n = cotes(R);
        const dehors = (l.modele === 'cone-ceramique' ? s : adoucir(s)).map(([r, y]): [number, number] => [r * R, yb + y * h]);
        const dedans = s.filter((_, k) => k % 2 === 0 || k === s.length - 1).map(([r, y]): [number, number] => [Math.max(0.2, r * R - e), yb + (k0(y) * h)]);
        coque(a, dehors, dedans, l.modele === 'cone-ceramique' ? { mat: 'ceramique', c: f.c } : f, lampe, n);
        ampoule(a, Math.min(4.5, R * 0.3), yb + h * 0.5, lampe);
        // Sur une coque sombre, le bord prend la lumière du dedans : un filet doré.
        if (sombre(f.c)) a.tour([[R + 0.04, yb], [R + 0.04, yb + 0.5]], 0, 0, 'lumiere', '#A08A66', { seg: n });
        clarte = (x, y, z, ny) => (Math.hypot(x, z) < R * 0.31 && ny !== 0 && Math.abs(y - yb - h * 0.5) < R * 0.31 ? 1 : 0.78 + 0.24 * ((y - yb) / h));
        break;
      }
      case 'cylindre':
        pavillon(a, f, 4.5);
        fil(a, [0, -2.4, 0], [0, yh, 0]);
        a.avec(deplacer(0, yh, 0), () => tete(a, R, corps, f, lampe, 24));
        break;
      case 'disque-suspendu':
        pavillon(a, f, 6);
        fil(a, [0, -2.4, 0], [0, yh, 0]);
        a.tour([[2.6, yb + 1.8, true], [2.4, yh - 1], [0.5, yh]], 0, 0, f.mat, f.c, { seg: 16 });
        a.tour([[R - 0.8, yb, true], [R, yb + 0.3], [R, yb + 1.5], [R - 0.6, yb + 1.8, true], [0, yb + 1.8]], 0, 0, f.mat, f.c, { seg: cotes(R) });
        a.tour([[0, yb + 0.12], [R * 0.6, yb + 0.12], [R - 0.8, yb + 0.12]], 0, 0, 'lumiere', lampe, { seg: cotes(R) });
        clarte = (x, _y, z) => 1 - 0.1 * (Math.hypot(x, z) / R) ** 2;
        break;
      case 'anneau': {
        const e = 1.6;
        const h = 3.6;
        pavillon(a, f, 7);
        for (let k = 0; k < 3; k++) {
          const t = (k / 3) * Math.PI * 2;
          const [c, s] = [Math.cos(t), Math.sin(t)];
          fil(a, [c * 4, -2.4, s * 4], [c * (R - e / 2), yb + h, s * (R - e / 2)], 0.12, METAL);
        }
        a.tour([[R - e, yb, true], [R, yb, true], [R, yb + h, true], [R - e, yb + h, true], [R - e, yb]], 0, 0, f.mat, f.c, { seg: cotes(R, 84) });
        a.tour([[R - e + 0.25, yb - 0.12], [R - 0.25, yb - 0.12]], 0, 0, 'lumiere', lampe, { seg: cotes(R, 84) });
        // Il éclaire aussi vers l'intérieur : une bande, sur la face qui regarde le centre.
        a.tour([[R - e - 0.06, yb + h - 0.9], [R - e - 0.06, yb + 0.5]], 0, 0, 'lumiere', lampe, { seg: cotes(R, 84) });
        break;
      }
      case 'tressee': {
        pavillon(a, { mat: 'laque', c: f.c === NOIR ? NOIR : BLANC });
        fil(a, [0, -2.4, 0], [0, yh, 0]);
        // Un ventre large, resserré en haut, ouvert en bas.
        const r = (k: number) => R * (0.62 + 0.38 * Math.sin(Math.min(1, k * 1.45 + 0.12) * Math.PI * 0.5)) * (k < 0.55 ? 1 : Math.sqrt(Math.max(0.03, 1 - ((k - 0.55) / 0.46) ** 2)));
        const brin = (t0: number, sens: number) => {
          const n = 8;
          const [g, d, ng]: [V3[], V3[], V3[]] = [[], [], []];
          for (let i = 0; i <= n; i++) {
            const k = i / n;
            const t = t0 + sens * k * 1.15;
            const w = 0.42 / Math.max(6, r(k));
            g.push([Math.cos(t - w * 1.6) * r(k), yb + k * corps, Math.sin(t - w * 1.6) * r(k)]);
            d.push([Math.cos(t + w * 1.6) * r(k), yb + k * corps, Math.sin(t + w * 1.6) * r(k)]);
            ng.push([Math.cos(t), k > 0.6 ? 0.5 : 0, Math.sin(t)]);
          }
          a.bande(g, d, ng, ng, 'feuillage', f.c, false);
        };
        for (let i = 0; i < 14; i++) for (const s of [1, -1]) brin((i / 14) * Math.PI * 2, s);
        for (const k of [0, 0.28, 0.55, 0.8]) a.tour([[r(k) + 0.15, yb + k * corps - 0.45], [r(k) + 0.15, yb + k * corps + 0.45]], 0, 0, 'feuillage', f.c, { seg: 24 });
        const rl = Math.min(8, R * 0.32);
        ampoule(a, rl, yb + corps * 0.52, lampe, 16, 8);
        clarte = boule(rl, yb + corps * 0.52);
        break;
      }
      case 'papier': {
        const yc = yb + corps / 2;
        const n = 24;
        pavillon(a, { mat: 'laque', c: BLANC });
        fil(a, [0, -2.4, 0], [0, yh, 0]);
        const teinte = traverse(f.c, lampe);
        // Entre deux cerceaux, le papier rentre d'un rien : c'est ce pli qu'on reconnaît.
        const p = arc(R, yc, 0.16, Math.PI - 0.16, n, corps / T).map(([r, y], k): [number, number, boolean] => [r * (k % 2 ? 0.985 : 1), y, k % 2 === 0]);
        a.tour(p, 0, 0, 'lumiere', teinte, { seg: cotes(R) });
        for (const s of [0, n]) a.tour([[p[s][0] - 0.4, p[s][1] - 0.2], [p[s][0] + 0.2, p[s][1] + 0.2]], 0, 0, 'noir', '#6B655C', { seg: 16 });
        ampoule(a, Math.min(3.4, R * 0.2), yb + corps * 0.3, lampe, 8, 4);
        // Le cerceau se devine en ombre, du haut en bas : chaque pli à son angle.
        const pli = (y: number) => Math.round(((Math.acos(Math.max(-1, Math.min(1, (yc - y) / (corps / 2)))) - 0.16) / (Math.PI - 0.32)) * n);
        clarte = (_x, y) => (0.9 + 0.12 * Math.max(0, 1 - Math.abs(y - yc) / R)) * (pli(y) % 2 ? 1 : 0.95);
        break;
      }
      case 'lamelles': {
        pavillon(a, { mat: 'laque', c: BLANC });
        fil(a, [0, -2.4, 0], [0, yh - 1, 0]);
        const n = 26;
        for (let k = 0; k < n; k++) {
          a.avec(tourner('y', (k / n) * Math.PI * 2), () => a.boite(-1.3, 1.3, yb, yh, R - 0.6, R, 'bois', f.c));
        }
        for (const y of [yb + corps * 0.14, yh - corps * 0.14]) {
          a.tour([[R - 0.65, y + 0.9], [R - 0.65, y - 0.9]], 0, 0, 'bois', f.c, { seg: 26 });
        }
        const ri = R * 0.72;
        a.tour([[0, yb + 1.5], [ri * 0.6, yb + 1.5], [ri, yb + 1.5, true], [ri, yb + corps / 2], [ri, yh - 1.5, true], [0, yh - 1.5]], 0, 0, 'lumiere', lampe, { seg: 24 });
        clarte = (_x, y, _z, ny) => (Math.abs(ny) > 0.7 ? 1 : 0.8 + 0.2 * (1 - Math.abs((y - yb) / corps - 0.5) * 2));
        break;
      }
      case 'verre-souffle': {
        const laiton: Fini = { mat: 'inox', c: '#B8935A' };
        const h = corps - 5;
        pavillon(a, laiton);
        fil(a, [0, -2.4, 0], [0, yh, 0]);
        a.tour([[2.6, yh - 5.4, true], [2.6, yh - 1, true], [0.6, yh]], 0, 0, laiton.mat, laiton.c, { seg: 16 });
        const s: [number, number][] = [[0.6, 0], [0.8, 0.05], [0.95, 0.16], [1, 0.32], [0.96, 0.5], [0.8, 0.7], [0.52, 0.87], [0.22, 1]];
        a.tour(adoucir(s).map(([r, y]): [number, number] => [r * R, yb + y * h]), 0, 0, 'verre', f.c, { seg: cotes(R) });
        a.tour([[s[0][0] * R - 0.5, yb + 0.1], [s[0][0] * R, yb]], 0, 0, 'verre', f.c, { seg: cotes(R) });
        const rl = Math.min(4.6, R * 0.38);
        ampoule(a, rl, yh - 6.5 - rl, lampe, 18, 9);
        a.tube([0, yh - 7.5, 0], [0, yh - 5.4, 0], 1.6, 1.6, laiton.mat, laiton.c, { seg: 12, bouts: 'aucun' });
        clarte = boule(rl, yh - 6.5 - rl);
        break;
      }
      case 'trois-globes': {
        const r = T * 0.2;
        pavillon(a, f, 8);
        for (let k = 0; k < 3; k++) {
          const t = (k / 3) * Math.PI * 2 + 0.4;
          const [x, z] = [Math.cos(t) * T * 0.3, Math.sin(t) * T * 0.3];
          const y = yb + k * T * 0.45;
          a.avec(deplacer(x, 0, z), () => {
            a.tour(arc(r, y + r, 0, Math.PI * 0.92, 13), 0, 0, 'lumiere', lampe, { seg: cotes(r) });
            a.tour([[r * 0.4, y + 2 * r - r * 0.12], [r * 0.3, y + 2 * r + 2.4, true], [0.3, y + 2 * r + 3.6]], 0, 0, f.mat, f.c, { seg: 12 });
          });
          fil(a, [Math.cos(t) * 5, -2.3, Math.sin(t) * 5], [x, y + 2 * r + 3.5, z], 0.16);
        }
        clarte = (_x, y) => {
          const k = Math.max(0, Math.min(2, Math.floor((y - yb) / (T * 0.45) + 1e-6)));
          return 0.86 + 0.14 * Math.max(0, 1 - Math.abs(y - yb - k * T * 0.45 - r) / r);
        };
        break;
      }
      case 'barre':
        a.boite(-15, 15, -2.2, 0, -2.2, 2.2, f.mat === 'bois' ? 'laque' : f.mat, f.mat === 'bois' ? BLANC : f.c, { r: [0.4, 0.4, 0.4], seg: 1, sans: ['haut'] });
        for (const s of [-1, 1]) fil(a, [s * 12, -2.2, 0], [s * R * 0.72, yh, 0], 0.12, METAL);
        a.boite(-R, R, yb + 0.7, yh, -1.8, 1.8, f.mat, f.c, { r: [0.5, 0.5, 0.5], seg: 2 });
        a.boite(-R + 0.6, R - 0.6, yb, yb + 0.8, -1.4, 1.4, 'lumiere', lampe, { sans: ['haut'] });
        clarte = (x) => 1 - 0.08 * Math.abs(x / R);
        break;
      case 'trois-alignes':
        a.boite(-R, R, -2.4, 0, -2.6, 2.6, monture.mat, monture.c, { r: [0.4, 0.4, 0.4], seg: 1, sans: ['haut'] });
        for (const s of [-1, 0, 1]) {
          a.avec(deplacer(s * (R - 9), 0, 0), () => {
            fil(a, [0, -2.4, 0], [0, yh, 0]);
            const h = corps - 4;
            const d: [number, number][] = [[9, yb], [8.7, yb + h * 0.3], [7, yb + h * 0.68], [3.6, yb + h * 0.94], [1.6, yb + h]];
            coque(a, [...adoucir(d), [1.5, yh - 0.6], [0.3, yh]], [[8.6, yb + 0.1], [8, yb + h * 0.36], [6.6, yb + h * 0.64], [1, yb + h * 0.92]], f, lampe, cotes(9));
            disque(a, 5.6, yb + h * 0.42, 'lumiere', lampe, 24);
          });
        }
        clarte = (_x, y, _z, ny) => (ny < -0.99 ? 1 : 0.8 + 0.2 * ((y - yb) / corps));
        break;

      case 'plafonnier-disque':
        a.tour([[R - 1, -4.5, true], [R, -4.1], [R, 0]], 0, 0, f.mat, f.c, { seg: cotes(R) });
        disque(a, R - 1, -4.4, 'lumiere', lampe, cotes(R));
        clarte = (x, _y, z) => 1 - 0.1 * (Math.hypot(x, z) / R) ** 2;
        break;
      case 'plafonnier-dome': {
        const h = corps - 2;
        a.tour([[R - 0.8, -2.2, true], [R, -2], [R, 0]], 0, 0, f.mat, f.c, { seg: cotes(R) });
        a.tour(Array.from({ length: 10 }, (_, k): [number, number] => {
          const t = (k / 9) * (Math.PI / 2);
          return [Math.sin(t) * (R - 0.8), -2.1 - Math.cos(t) * h];
        }), 0, 0, 'lumiere', lampe, { seg: cotes(R) });
        clarte = (x, _y, z) => 1 - 0.18 * (Math.hypot(x, z) / R) ** 2;
        break;
      }
      case 'plafonnier-carre':
        a.boite(-R, R, -5, 0, -R, R, f.mat, f.c, { r: [1.2, 0, 1.2], seg: 3, sans: ['haut'] });
        a.boite(-R + 1.1, R - 1.1, -5.25, -4.8, -R + 1.1, R - 1.1, 'lumiere', lampe, { sans: ['haut'] });
        break;
      case 'plafonnier-tissu':
        a.tour([[0, -0.6], [R * 0.5, -0.6, true], [R * 0.5, 0]], 0, 0, 'laque', BLANC, { seg: 20 });
        tambour(a, R, R, -15, -1, l, lampe, cotes(R), true);
        clarte = (_x, y, _z, ny) => (Math.abs(ny) > 0.7 ? 1 : 0.86 + 0.2 * Math.exp(-(((y + 15) / 14 - 0.45) ** 2) / 0.08));
        break;
      case 'plafonnier-globe':
        a.tour([[0, -2], [R * 0.62, -2, true], [R * 0.66, 0]], 0, 0, f.mat, f.c, { seg: 24 });
        a.tour([[R * 0.4, -8], [R * 0.36, -2]], 0, 0, f.mat, f.c, { seg: 20 });
        a.tour(arc(R, -6 - R, 0, Math.PI * 0.9, 18), 0, 0, 'lumiere', lampe, { seg: cotes(R) });
        clarte = boule(R, -6 - R);
        break;

      case 'spot-rond':
        encastreRond(a, R, f, lampe);
        clarte = (x, _y, z) => puits(Math.hypot(x, z) / R);
        break;
      case 'spot-carre':
        encastreCarre(a, R, f, lampe);
        clarte = (x, _y, z) => puits(Math.max(Math.abs(x), Math.abs(z)) / R);
        break;
      case 'spot-orientable':
        a.tour([[R * 0.74, -0.1, true], [R * 0.78, -0.6, true], [R * 0.97, -0.6], [R, 0]], 0, 0, f.mat, f.c, { seg: 24 });
        disque(a, R * 0.76, -0.08, 'noir', '#1E1F22', 24);
        // Penchée, la tête descend de ce que son bord remonte : elle reste sous le plafond.
        a.avec(deplacer(0, -R * 0.6 * Math.sin(0.35), 0), () => a.avec(tourner('z', 0.35), () => tete(a, R * 0.6, 1.9 - R * 0.2 > 0.9 ? 1.9 - R * 0.2 : 0.9, f, lampe, 20)));
        break;
      case 'spot-double':
        a.boite(-R, R, -0.6, 0, -R / 2, R / 2, f.mat, f.c, { r: [0.6, 0, 0.6], seg: 2, sans: ['haut'] });
        a.polygone([[-R + 0.8, -0.65, -R / 2 + 0.8], [R - 0.8, -0.65, -R / 2 + 0.8], [R - 0.8, -0.65, R / 2 - 0.8], [-R + 0.8, -0.65, R / 2 - 0.8]], BAS, 'noir', '#1E1F22');
        for (const s of [-1, 1]) a.avec(deplacer(s * R * 0.47, -R * 0.36 * Math.sin(0.12), 0), () => a.avec(tourner('z', s * 0.12), () => tete(a, R * 0.36, 1.7, f, lampe, 18)));
        break;
      case 'spot-saillie':
        tete(a, R, corps, f, lampe, 28);
        break;
      case 'rail': {
        a.boite(-R, R, -2, 0, -1.7, 1.7, f.mat, f.c, { sans: ['haut'] });
        const n = spotsDuRail(l.taille);
        for (let k = 0; k < n; k++) {
          const x = -R + ((k + 0.5) / n) * T;
          a.avec(deplacer(x, -3.6, 0), () => {
            a.tube([0, 1.6, 0], [0, -1.6, 0], 0.7, 0.7, f.mat, f.c, { seg: 6, bouts: 'aucun' });
            a.avec(composerTete(k), () => tete(a, 2.9, 9.5, f, lampe, 12));
          });
        }
        break;
      }

      case 'applique-haut-bas': {
        // Un coin étroit contre le mur, large devant : deux lames de lumière, dessus et dessous.
        const [zM, zA, hM, hA] = [0.6, 8.4, 1.9, 3.6];
        a.boite(-2.2, 2.2, -2.2, 2.2, 0, zM, f.mat, f.c, { r: [0.5, 0.5, 0.2], seg: 1, sans: ['avant'] });
        a.boite(-R, R, -hA, hA, zA - 0.5, zA, f.mat, f.c, { r: [0.35, 0.35, 0], seg: 1 });
        for (const sx of [-1, 1]) {
          a.polygone([[sx * R, -hM, zM], [sx * R, -hA, zA - 0.5], [sx * R, hA, zA - 0.5], [sx * R, hM, zM]], [sx, 0, 0], f.mat, f.c);
        }
        const pente = Math.hypot(zA - zM, hA - hM);
        for (const sy of [1, -1]) {
          a.polygone([[-R, sy * hM, zM], [R, sy * hM, zM], [R, sy * (hA - 0.35), zA - 0.5], [-R, sy * (hA - 0.35), zA - 0.5]],
            [0, (sy * (zA - zM)) / pente, -(hA - hM) / pente], 'lumiere', lampe);
        }
        break;
      }
      case 'applique-globe': {
        platine(a, Math.max(3.4, R * 0.55), f);
        a.tube([0, 0, 1.4], [0, 0, 4.4], 1, 1, f.mat, f.c, { seg: 10, bouts: 'aucun' });
        a.avec(versLeMur, () => {
          a.tour([[R * 0.42, 5.8], [R * 0.34, 4.2, true], [0.6, 4]].reverse() as Profil, 0, 0, f.mat, f.c, { seg: 16 });
          a.tour(arc(R, 4.6 + R, 0.36, Math.PI, 11), 0, 0, 'lumiere', lampe, { seg: cotes(R) });
        });
        clarte = (_x, _y, z) => 0.88 + 0.12 * Math.max(0, 1 - Math.abs(z - 4.6 - R) / R);
        break;
      }
      case 'applique-abat-jour': {
        const metal: Fini = { mat: 'inox', c: '#B8935A' };
        const h = corps - 2;
        const z = R + 2.5;
        platine(a, 3.6, metal);
        a.tube([0, -h * 0.5 - 1, 1.2], [0, -h * 0.5 - 1, z], 0.45, 0.45, metal.mat, metal.c, { seg: 6 });
        a.tube([0, -h * 0.5 - 1.4, z], [0, -h * 0.2, z], 0.7, 0.7, metal.mat, metal.c, { seg: 6 });
        a.tube([0, 0, 1.2], [0, -h * 0.5 - 1, 1.2], 0.45, 0.45, metal.mat, metal.c, { seg: 6 });
        a.avec(deplacer(0, 0, z), () => tambour(a, R, R * 0.7, -h * 0.5 + 1, h * 0.5 + 1, l, lampe, cotes(R)));
        clarte = (_x, y, _z, ny) => (Math.abs(ny) > 0.7 ? 1 : 0.86 + 0.2 * Math.exp(-((y / h - 0.05) ** 2) / 0.06));
        break;
      }
      case 'liseuse': {
        platine(a, 3.8, f, 1.8);
        const z = T - 4;
        a.tube([0, 0, 1.6], [0, 3.4, z * 0.62], 0.4, 0.4, f.mat, f.c, { seg: 8, bouts: 'aucun' });
        a.tube([0, 3.4, z * 0.62], [0, 1.6, z], 0.4, 0.4, f.mat, f.c, { seg: 8 });
        a.avec(deplacer(0, 1.8, z), () => a.avec(tourner('x', -0.42), () => {
          a.tour([[3.6, -7, true], [3.4, -5.2], [2.2, -1.2], [1.4, 0, true], [0, 0.2]], 0, 0, f.mat, f.c, { seg: 20 });
          a.tour([[2.2, -5.4], [3.6, -7]], 0, 0, 'laque', BLANC, { seg: 20 });
          disque(a, 2.5, -5.4, 'lumiere', lampe, 18);
        }));
        break;
      }
      case 'applique-disque':
        a.avec(versLeMur, () => {
          a.tour([[R * 0.5, 0], [R * 0.5, 2.8]], 0, 0, 'laque', BLANC, { seg: 24 });
          // La lumière sort derrière le disque, tout autour : on n'en voit que le liseré.
          a.tour([[R * 0.82, 2.4], [R * 0.82, 3.2]], 0, 0, 'lumiere', lampe, { seg: 40 });
          a.tour([[R - 0.3, 3.2, true], [R, 3.5], [R, 4.6], [R - 0.4, 5, true], [0, 5]], 0, 0, f.mat, f.c, { seg: cotes(R) });
        });
        break;
      case 'barre-de-miroir':
        a.boite(-5, 5, -2, 2, 0, 1.6, f.mat, f.c, { r: [0.5, 0.5, 0.3], seg: 1, sans: ['avant'] });
        a.boite(-1.2, 1.2, -1, 1, 1.4, 4.4, f.mat, f.c, { sans: ['avant', 'arriere'] });
        a.boite(-R, R, -1, 2.25, 4, 6.4, f.mat, f.c, { r: [0.4, 0.4, 0.4], seg: 1 });
        a.boite(-R + 0.8, R - 0.8, -2.25, 1.4, 4.4, 7.2, 'lumiere', lampe, { r: [0.9, 0.9, 0.9], seg: 2 });
        clarte = (x) => 1 - 0.06 * Math.abs(x / R);
        break;
    }
  };

  if (m?.pose === 'ruban') {
    const pts = trace?.points ?? [];
    const ferme = !!trace?.ferme && pts.length > 2;
    const chemin = ferme ? [...pts, pts[0]] : pts;
    if (l.modele === 'ruban-encastre') {
      const j = 0.25;
      poutres(a, chemin, ferme, T, [[-R, -R + j, -0.2, -0.02, f.mat, f.c], [R - j, R, -0.2, -0.02, f.mat, f.c], [-R + j, R - j, -0.14, -0.02, 'lumiere', lampe]]);
    } else if (l.modele === 'ruban-corniche') {
      // Une moulure décollée du plafond : la lumière est posée dessus, et part vers le haut.
      poutres(a, chemin, ferme, T, [[-R, R, -8, -4, 'laque', f.c], [-R + 1.2, R - 1.2, -4, -3.7, 'lumiere', lampe]]);
    } else {
      const j = Math.max(0.2, T * 0.14);
      poutres(a, chemin, ferme, T, [[-R, -R + j, -1.3, -0.05, f.mat, f.c], [R - j, R, -1.3, -0.05, f.mat, f.c], [-R + j, R - j, -1.05, -0.05, 'lumiere', lampe]]);
    }
  } else if (l.angle && m?.pose !== 'mural') a.avec(tourner('y', -l.angle), faire);
  else faire();

  const modele = a.finir();
  // Baissé, un diffuseur s'éteint un peu, sans jamais virer au gris.
  const force = 0.72 + 0.28 * l.intensite;
  const c = clarte as ((x: number, y: number, z: number, ny: number) => number) | null;
  moduler(modele, (x, y, z, ny) => force * (c ? c(x, y, z, ny) : 1));
  satiner(modele);
  // Un bois tourné ou debout a son fil debout ; une barre, le sien en long (voir `sensDuFil`).
  for (const g of modele.groupes) if (g.mat === 'bois') for (let k = 7; k < g.v.length; k += PAR_SOMMET) g.v[k] = l.modele === 'barre' ? ((l.angle % Math.PI) + Math.PI) % Math.PI : 9;
  return modele;
}

const k0 = (y: number) => 0.015 + 0.93 * y;
/** Le puits d'un spot encastré : vif au centre, sombre au bord du réflecteur. */
const puits = (r: number) => (r < 0.5 ? 1 : 1 - Math.min(1, (r - 0.5) / 0.3) * 0.42);
/** Les têtes d'un rail regardent alternativement d'un côté et de l'autre. */
const composerTete = (k: number) => tourner('x', k % 2 ? 0.45 : -0.45, [0, -1, 0]);
