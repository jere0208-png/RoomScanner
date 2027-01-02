/**
 * LES FORMES COURBES ET LES MATIÈRES CHOISIES — les outils des modèles variés
 * (`modelesAssises3d`, `modelesTables3d`, `modelesDeco3d`).
 *
 * Une planche et un tube ne font pas un canapé arrondi : `boudin` suit un chemin
 * au sol, aux arêtes et aux bouts ronds, en quelques centaines de triangles.
 */
import { attribut, tourner, composer, deplacer, type Atelier, type Commande, type Gabarit, type Matiere } from './modeles3d';
import { BOIS, HOUSSES, METAUX, PLATEAUX, matiereDe } from './matieresAuChoix';

export type V3 = [number, number, number];
export type P2 = [number, number];
export type Fabrique = (a: Atelier, g: Gabarit, c: Commande) => void;
export type Peau = [Matiere, string];

/** Le bois choisi, sinon celui de l'ambiance, sinon celui du modèle. */
export const boisDe = (c: Commande, defaut = 'chene', cle = 'Bois'): Peau => {
  const choisi = matiereDe(BOIS, attribut(c, cle));
  if (!choisi && c.bois) return ['bois', c.bois];
  const m = choisi ?? matiereDe(BOIS, defaut) ?? BOIS[0];
  return [m.mat, m.hex];
};

/** La housse choisie : sa matière, et sa couleur — celle du nuancier, sinon la sienne. */
export const housseDe = (c: Commande, defaut: string, matiere = 'tissu'): Peau => {
  const dite = attribut(c, 'Housse');
  const m = matiereDe(HOUSSES, dite) ?? matiereDe(HOUSSES, matiere) ?? HOUSSES[0];
  // Le tissu, ou la matière d'origine du modèle, garde la teinte du dessin.
  return [m.mat, c.teinte ?? (dite && dite !== matiere && m.hex ? m.hex : defaut)];
};

/** Le métal d'un piètement fin. */
export const metalDe = (c: Commande, defaut = 'noir'): Peau => {
  const m = matiereDe(METAUX, attribut(c, 'Metal')) ?? matiereDe(METAUX, defaut) ?? METAUX[0];
  return [m.mat, m.hex];
};

/** Le plateau : sa matière choisie ; la couleur relevée ou choisie passe devant. */
export const plateauDe = (c: Commande, defaut = 'chene'): Peau => {
  const m = matiereDe(PLATEAUX, attribut(c, 'Plateau')) ?? matiereDe(PLATEAUX, defaut) ?? PLATEAUX[0];
  const teinte = c.dessus ?? c.teinte;
  return teinte ? [m.mat === 'bois' || m.mat === 'verre' ? 'laque' : m.mat, teinte] : [m.mat, m.hex];
};

/** Un arc au sol, de l'angle t0 à t1 (0 : vers +x, π/2 : vers +z). */
export const cintre = (cx: number, cz: number, rx: number, rz: number, t0: number, t1: number, n: number): P2[] =>
  Array.from({ length: n + 1 }, (_, k): P2 => {
    const t = t0 + ((t1 - t0) * k) / n;
    return [cx + rx * Math.cos(t), cz + rz * Math.sin(t)];
  });

/**
 * UN BOUDIN — le dossier d'un canapé courbe, l'accoudoir qui tourne, un polochon.
 * `axe` : sa ligne au sol ; `demi` : sa demi-épaisseur ; `r` : l'arrondi de ses
 * arêtes ; `bout` : celui de ses deux bouts. `haut(t)` : sa hauteur le long du
 * chemin, quand un dossier meurt en accoudoir.
 */
export function boudin(
  a: Atelier,
  axe: P2[],
  demi: number,
  y0: number,
  y1: number,
  mat: Matiere,
  couleur: string,
  o: { r?: number; bout?: number; seg?: number; dessous?: boolean; haut?: (t: number) => number; jour?: number } = {},
) {
  const seg = o.seg ?? 2;
  const longs = [0];
  for (let k = 1; k < axe.length; k++) longs.push(longs[k - 1] + Math.hypot(axe[k][0] - axe[k - 1][0], axe[k][1] - axe[k - 1][1]));
  const L = longs[longs.length - 1];
  if (L < 1e-4) return;
  const bout = Math.min(o.bout ?? 0, L / 2 - 1e-4, demi * 0.96);
  const au = (s: number): { p: P2; d: P2 } => {
    let k = 1;
    while (k < longs.length - 1 && longs[k] < s) k++;
    const t = (s - longs[k - 1]) / (longs[k] - longs[k - 1] || 1);
    const [A, B] = [axe[k - 1], axe[k]];
    // La direction se lisse d'un brin à l'autre : une ligne brisée ferait des facettes.
    const dir = (i: number): P2 => {
      const [p, q] = [axe[Math.max(0, i - 1)], axe[Math.min(axe.length - 1, i + 1)]];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    };
    const [u, v] = [dir(k - 1), dir(k)];
    const d: P2 = [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t];
    const l = Math.hypot(d[0], d[1]) || 1;
    return { p: [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t], d: [d[0] / l, d[1] / l] };
  };
  // Les rangs : serrés aux bouts, où il s'arrondit ; au pas du chemin ailleurs.
  const rangs: { s: number; rentre: number; f: number }[] = [];
  const nb = bout > 0 ? 3 : 0;
  for (let k = 0; k < nb; k++) {
    const phi = ((nb - k) / nb) * (Math.PI / 2);
    rangs.push({ s: bout * (1 - Math.sin(phi)), rentre: bout * (1 - Math.cos(phi)), f: -phi });
  }
  const dedans = longs.filter((s) => s > bout + L * 0.02 && s < L - bout - L * 0.02);
  for (const s of [bout, ...dedans, L - bout]) rangs.push({ s, rentre: 0, f: 0 });
  for (let k = nb - 1; k >= 0; k--) rangs.push({ s: L - rangs[k].s, rentre: rangs[k].rentre, f: -rangs[k].f });
  const r0 = o.r ?? 0;
  const bouts: { p: V3[]; n: V3[] }[] = rangs.map(({ s, rentre, f }) => {
    const { p, d } = au(s);
    const n: P2 = [-d[1], d[0]];
    const h = o.haut ? o.haut(s / L) : y1;
    const dq = Math.max(0.0005, demi - rentre);
    // En hauteur, le bout ne rentre que de l'arrondi des arêtes : il tourne, il ne fond pas.
    const v = bout > 0 ? (rentre / bout) * Math.min(bout, r0) * 0.7 : 0;
    const [b, t] = [y0 + (o.dessous ? v : 0), Math.max(y0 + 0.002, h - v)];
    const r = Math.max(0, Math.min(r0 - v * 0.4, dq, (t - b) / (o.dessous ? 2 : 1)));
    const pts: [number, number, number, number][] = [];
    const coin = (q: number, y: number, a0: number) => {
      for (let k = 0; k <= (r > 0 ? seg : 0); k++) {
        const w = a0 + (k / seg) * (Math.PI / 2);
        pts.push([q + r * Math.cos(w), y + r * Math.sin(w), Math.cos(w + (r > 0 ? 0 : Math.PI / 4)), Math.sin(w + (r > 0 ? 0 : Math.PI / 4))]);
      }
    };
    if (o.dessous) coin(dq - r, b + r, -Math.PI / 2);
    else pts.push([dq, b, 1, 0]);
    coin(dq - r, t - r, 0);
    coin(-dq + r, t - r, Math.PI / 2);
    if (o.dessous) coin(-dq + r, b + r, Math.PI);
    else pts.push([-dq, b, -1, 0]);
    const [cf, sf] = [Math.cos(f), Math.sin(f)];
    return {
      p: pts.map(([q, y]): V3 => [p[0] + n[0] * q, y, p[1] + n[1] * q]),
      n: pts.map(([, , nq, ny]): V3 => [(n[0] * nq) * cf + d[0] * sf, ny * cf, (n[1] * nq) * cf + d[1] * sf]),
    };
  });
  const faire = () => {
    for (let k = 0; k + 1 < bouts.length; k++) a.bande(bouts[k].p, bouts[k + 1].p, bouts[k].n, bouts[k + 1].n, mat, couleur, !!o.dessous);
    for (const [k, s] of [[0, -1], [bouts.length - 1, 1]]) {
      const { d } = au(k === 0 ? 0 : L);
      a.polygone(bouts[k].p, [d[0] * s, 0, d[1] * s], mat, couleur);
    }
  };
  if (o.jour) a.dansLOmbre(o.jour, faire);
  else faire();
}

/**
 * UN JONC — un tube plié d'un trait : arceau, piètement luge, anneau de lampe.
 * Les sections se partagent aux coudes : ni jour ni bourrelet, et deux fois moins
 * de points qu'une file de tubes.
 */
export function jonc(a: Atelier, pts: V3[], r: number, mat: Matiere, couleur: string, o: { seg?: number; ferme?: boolean } = {}) {
  const seg = o.seg ?? 7;
  const n = pts.length;
  const brin = (i: number): V3 => {
    const [p, q] = [pts[(i + n) % n], pts[(i + 1 + n) % n]];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) || 1;
    return [(q[0] - p[0]) / l, (q[1] - p[1]) / l, (q[2] - p[2]) / l];
  };
  const point = (u: V3, v: V3) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const unite = (u: V3): V3 => {
    const l = Math.hypot(u[0], u[1], u[2]) || 1;
    return [u[0] / l, u[1] / l, u[2] / l];
  };
  let u: V3 | null = null;
  const rangs = pts.map((p, i) => {
    const av = o.ferme || i > 0 ? brin(i - 1) : brin(i);
    const ap = o.ferme || i < n - 1 ? brin(i) : brin(i - 1);
    const d = unite([av[0] + ap[0], av[1] + ap[1], av[2] + ap[2]]);
    // Le repère suit le tube sans vriller : on reprend celui d'avant, redressé.
    const aide: V3 = u ?? (Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
    const k = point(aide, d);
    u = unite([aide[0] - k * d[0], aide[1] - k * d[1], aide[2] - k * d[2]]);
    const w: V3 = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    // À l'onglet, la section s'allonge dans le plan du coude.
    const pli = unite([ap[0] - av[0], ap[1] - av[1], ap[2] - av[2]]);
    const onglet = Math.min(1.4, 1 / Math.max(0.5, point(d, av))) - 1;
    const nor = Array.from({ length: seg }, (_, j): V3 => {
      const t = (j / seg) * Math.PI * 2;
      const [c, s] = [Math.cos(t), Math.sin(t)];
      return [u![0] * c + w[0] * s, u![1] * c + w[1] * s, u![2] * c + w[2] * s];
    });
    return {
      d,
      n: nor,
      p: nor.map((m): V3 => {
        const e = onglet > 1e-4 ? point(m, pli) * onglet : 0;
        return [p[0] + r * (m[0] + pli[0] * e), p[1] + r * (m[1] + pli[1] * e), p[2] + r * (m[2] + pli[2] * e)];
      }),
    };
  });
  for (let i = 0; i + 1 < n; i++) a.bande(rangs[i].p, rangs[i + 1].p, rangs[i].n, rangs[i + 1].n, mat, couleur);
  if (o.ferme) a.bande(rangs[n - 1].p, rangs[0].p, rangs[n - 1].n, rangs[0].n, mat, couleur);
  else {
    const [d, f] = [rangs[0].d, rangs[n - 1].d];
    a.polygone(rangs[0].p, [-d[0], -d[1], -d[2]], mat, couleur);
    a.polygone(rangs[n - 1].p, f, mat, couleur);
  }
}

/** Un contour de galet : convexe, jamais deux rayons égaux. */
export const galet = (W: number, D: number, n = 28, deforme = 0.5): P2[] => {
  const brut = Array.from({ length: n }, (_, k): P2 => {
    const t = (k / n) * Math.PI * 2;
    const r = 1 + 0.085 * deforme * Math.cos(2 * t + 0.7) + 0.07 * deforme * Math.sin(3 * t + 0.4);
    return [r * Math.cos(t), r * Math.sin(t)];
  });
  const [x0, x1, z0, z1] = [0, 1].flatMap((k) => [Math.min(...brut.map((p) => p[k])), Math.max(...brut.map((p) => p[k]))]);
  return brut.map(([x, z]): P2 => [((x - x0) / (x1 - x0) - 0.5) * W, ((z - z0) / (z1 - z0) - 0.5) * D]);
};

/** Un disque, un miroir, une horloge : se tourne couché, puis se redresse contre le mur, sa face vers la pièce. */
export const debout = (a: Atelier, y: number, zMur: number, faire: () => void) =>
  a.avec(composer(deplacer(0, y, zMur), tourner('x', -Math.PI / 2)), faire);

/** Un pied fuselé, incliné vers le dehors. */
export function piedFuseau(a: Atelier, x: number, z: number, h: number, ecart: number, [mat, couleur]: Peau, r = 0.016, seg = 8) {
  const l = Math.hypot(x, z) || 1;
  a.tube([x + (x / l) * ecart, 0.002, z + (z / l) * ecart], [x, h, z], r * 0.62, r, mat, couleur, { seg, bouts: 'bas' });
}

/** Un fût cannelé : des demi-rondes debout, serrées. Deux triangles par facette, rien de plus. */
export function cannele(a: Atelier, Rx: number, Rz: number, y0: number, y1: number, n: number, [mat, couleur]: Peau) {
  const creux = Math.min(0.012, (Math.PI * Rx) / n / 1.6);
  const pts: { p: P2; n: V3 }[] = [];
  for (let k = 0; k < n * 3; k++) {
    const u = (k % 3) / 3;
    const t = ((Math.floor(k / 3) + u) / n) * Math.PI * 2;
    const r = 1 - (creux / Rx) * (u === 0 ? 1 : 0.06);
    // La normale s'ouvre de part et d'autre du sommet : c'est elle qui fait la rondeur.
    const b = t + (u === 0 ? 0 : u < 0.5 ? -0.45 : 0.45);
    pts.push({ p: [Math.cos(t) * Rx * r, Math.sin(t) * Rz * r], n: [Math.cos(b), 0, Math.sin(b)] });
  }
  const rang = (y: number) => pts.map(({ p }): V3 => [p[0], y, p[1]]);
  const nn = pts.map((q) => q.n);
  a.veiner(1);
  a.bande(rang(y0), rang(y1), nn, nn, mat, couleur, true, [0.8, 1]);
}

/** Un plateau de contour libre, son chant adouci. */
export function plateauLibre(a: Atelier, pts: P2[], y0: number, y1: number, [mat, couleur]: Peau, r = 0.006) {
  const n = pts.length;
  const nor = pts.map((_, k): V3 => {
    const [p, q] = [pts[(k + n - 1) % n], pts[(k + 1) % n]];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [(q[1] - p[1]) / l, 0, -(q[0] - p[0]) / l];
  });
  const rang = (y: number, e: number) => pts.map((p, k): V3 => [p[0] - nor[k][0] * e, y, p[1] - nor[k][2] * e]);
  const mi = (s: number) => nor.map((v): V3 => [v[0] * 0.7, s * 0.7, v[2] * 0.7]);
  const [h0, h1, h2, h3] = [rang(y0, r), rang(y0 + r, 0), rang(y1 - r, 0), rang(y1, r)];
  a.veiner(0);
  a.bande(h0, h1, mi(-1), nor, mat, couleur);
  a.bande(h1, h2, nor, nor, mat, couleur);
  a.bande(h2, h3, nor, mi(1), mat, couleur);
  a.polygone(h3, [0, 1, 0], mat, couleur);
  a.polygone(h0, [0, -1, 0], mat, couleur);
}

/** Un contour aux angles arrondis, chacun de son rayon ; `n` : les brins d'un quart de tour. */
export function arrondir(pts: [number, number, number?][], n = 3): P2[] {
  const out: P2[] = [];
  pts.forEach(([x, y, r = 0], k) => {
    const [p, q] = [pts[(k + pts.length - 1) % pts.length], pts[(k + 1) % pts.length]];
    const [lp, lq] = [Math.hypot(p[0] - x, p[1] - y) || 1, Math.hypot(q[0] - x, q[1] - y) || 1];
    const [u, v]: P2[] = [[(p[0] - x) / lp, (p[1] - y) / lp], [(q[0] - x) / lq, (q[1] - y) / lq]];
    const e = Math.min(r, lp * 0.48, lq * 0.48);
    if (e < 1e-4) { out.push([x, y]); return; }
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      const [A, B, C] = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t];
      out.push([A * (x + u[0] * e) + B * x + C * (x + v[0] * e), A * (y + u[1] * e) + B * y + C * (y + v[1] * e)]);
    }
  });
  return out;
}

/**
 * UNE FLASQUE — un accoudoir, une coque de dossier, une joue : un profil vu de côté (z, y),
 * tiré de x0 à x1, ses deux bords arrondis. Le profil est convexe ; il dit la forme qu'une
 * boîte ne sait pas dire : un bras qui descend vers l'avant, un dos qui penche.
 */
export function flasque(a: Atelier, pts: P2[], x0: number, x1: number, [mat, couleur]: Peau, r = 0.03, o: { seg?: number; faces?: 'deux' | 'gauche' | 'droite' | 'aucune' } = {}) {
  const n = pts.length;
  const aire = pts.reduce((s, p, k) => s + p[0] * pts[(k + 1) % n][1] - pts[(k + 1) % n][0] * p[1], 0);
  const sens = aire > 0 ? 1 : -1;
  const nor = pts.map((_, k): P2 => {
    const [p, q] = [pts[(k + n - 1) % n], pts[(k + 1) % n]];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [(sens * (q[1] - p[1])) / l, (-sens * (q[0] - p[0])) / l];
  });
  const seg = o.seg ?? 2;
  const rr = Math.min(r, (x1 - x0) / 2);
  const rang = (x: number, e: number): V3[] => pts.map((p, k): V3 => [x, p[1] - nor[k][1] * e, p[0] - nor[k][0] * e]);
  const versDehors = (cx: number, c: number): V3[] => nor.map((v): V3 => [cx, v[1] * c, v[0] * c]);
  const anneaux: [V3[], V3[]][] = [];
  for (let j = 0; j <= seg; j++) { const t = (j / seg) * (Math.PI / 2); anneaux.push([rang(x0 + rr * (1 - Math.cos(t)), rr * (1 - Math.sin(t))), versDehors(-Math.cos(t), Math.sin(t))]); }
  for (let j = seg; j >= 0; j--) { const t = (j / seg) * (Math.PI / 2); anneaux.push([rang(x1 - rr * (1 - Math.cos(t)), rr * (1 - Math.sin(t))), versDehors(Math.cos(t), Math.sin(t))]); }
  a.veiner(1);
  const faces = o.faces ?? 'deux';
  const [de, a1] = [faces === 'droite' || faces === 'aucune' ? seg : 0, faces === 'gauche' || faces === 'aucune' ? seg + 1 : anneaux.length - 1];
  for (let k = de; k < a1; k++) a.bande(anneaux[k][0], anneaux[k + 1][0], anneaux[k][1], anneaux[k + 1][1], mat, couleur);
  if (de === 0) a.polygone(anneaux[0][0], [-1, 0, 0], mat, couleur);
  if (a1 === anneaux.length - 1) a.polygone(anneaux[a1][0], [1, 0, 0], mat, couleur);
}

/**
 * UNE GALETTE GARNIE — assise, dossier de chaise : un contour aux coins ronds, bombé, cintré.
 * Elle se fabrique debout, face à la pièce (−z), centrée ; `avec` la pose ou la couche.
 * `cintre` : ses côtés avancent ; `reins` : son milieu bombe en hauteur ; `dos` : son revers se voit.
 */
export function galette(a: Atelier, w: number, h: number, ep: number, [mat, couleur]: Peau, o: { n?: number; carre?: number; cintre?: number; reins?: number; dos?: boolean; haut?: number } = {}) {
  const n = o.n ?? 16;
  const q = 2 / (o.carre ?? 4.5);
  const tour = Array.from({ length: n }, (_, k) => {
    // À pente égale, pas à angle égal : les points vont aux coins ronds, les côtés droits s'en passent.
    const f = ((k + 0.5) / n) * Math.PI * 2;
    const [c, s] = (([p, r]) => [p / Math.hypot(p, r), r / Math.hypot(p, r)])([Math.cos(f), Math.sin(f)].map((v) => Math.sign(v) * Math.abs(v) ** (1 / (2 - q))));
    const [x, y] = [Math.sign(c) * Math.abs(c) ** q, Math.sign(s) * Math.abs(s) ** q];
    const e = 2 / q - 1;
    const [nx, ny] = [(Math.sign(x) * Math.abs(x) ** e) / w, (Math.sign(y) * Math.abs(y) ** e) / h];
    const l = Math.hypot(nx, ny) || 1;
    return { x, y, nx: nx / l, ny: ny / l };
  });
  const mx = Math.max(...tour.map((p) => p.x)), my = Math.max(...tour.map((p) => p.y));
  for (const p of tour) { p.x /= mx; p.y /= my; }
  // `haut` : le bord du haut est plus étroit que celui du bas (un dossier).
  const pos = (s: number, prof: number): V3[] => tour.map((p): V3 => {
    const y = p.y * s;
    const x = p.x * s * (1 - (o.haut ?? 0) * (0.5 + y / 2));
    return [(x * w) / 2, (y * h) / 2, prof - (o.cintre ?? 0) * x * x - (o.reins ?? 0) * (1 - Math.min(1, ((y + 0.35) / 0.75) ** 2))];
  });
  const nor = (radial: number, z: number): V3[] => tour.map((p): V3 => [p.nx * radial + ((o.cintre ?? 0) * 4 * p.x * (z < 0 ? -0.7 : 0.7)) / w, p.ny * radial, z]);
  const rangs: [V3[], V3[]][] = [[pos(0.5, -ep), nor(0.06, -1)], [pos(0.86, -ep * 0.9), nor(0.35, -1)], [pos(0.97, -ep * 0.66), nor(0.95, -0.8)], [pos(1, -ep * 0.36), nor(1, 0)], [pos(0.95, 0), nor(0.6, 0.8)]];
  a.polygone(rangs[0][0], [0, 0, -1], mat, couleur);
  for (let k = 0; k + 1 < rangs.length; k++) a.bande(rangs[k][0], rangs[k + 1][0], rangs[k][1], rangs[k + 1][1], mat, couleur, true, k === 3 ? [0.9, 0.8] : [1, k === 2 ? 0.9 : 1]);
  if (o.dos) a.polygone(rangs[4][0], [0, 0, 1], mat, couleur);
}
/** Coucher une galette : sa face vers le ciel, son haut vers le mur ; `y` est son dessous. */
export const couchee = (x: number, y: number, z: number, penche = 0) => composer(deplacer(x, y, z), tourner('x', Math.PI / 2 + penche));
